/* ==========================================================================
   PM Dashboard V49 — Mobile Drawer Backdrop, Scroll Hint & Zero-:has() Row Engine
   ========================================================================== */
(function () {
  "use strict";

  /* 1. Mobile Sidebar Drawer Backdrop (Tap outside or press Escape to close) */
  function initMobileSidebarBackdrop() {
    if (document.getElementById("v49SidebarBackdrop")) return;
    const backdrop = document.createElement("div");
    backdrop.id = "v49SidebarBackdrop";
    backdrop.setAttribute("aria-hidden", "true");
    document.body.appendChild(backdrop);

    backdrop.addEventListener("click", () => {
      document.body.classList.remove("sidebar-open");
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && document.body.classList.contains("sidebar-open")) {
        document.body.classList.remove("sidebar-open");
      }
    });

    const sidebar = document.getElementById("sidebar");
    if (sidebar) {
      sidebar.addEventListener("click", (e) => {
        if (window.innerWidth > 720) return;
        const navItem = e.target.closest(".page-nav, .pm-side-form-option, .result-note-side-form-option");
        if (navItem && navItem.id !== "navPMResultNote") {
          setTimeout(() => document.body.classList.remove("sidebar-open"), 60);
        }
      });
    }
  }

  /* 2. Mobile Horizontal Scroll Hint for PM Checklist Form */
  function ensureMobileFormScrollHint() {
    const checklist = document.getElementById("checklist-container");
    if (!checklist || document.getElementById("v49FormScrollHint")) return;
    const hint = document.createElement("div");
    hint.id = "v49FormScrollHint";
    hint.className = "v49-mobile-scroll-hint";
    hint.innerHTML = '<i class="fa-solid fa-arrows-left-right"></i><span>เลื่อนตารางซ้าย–ขวาได้เพื่อดูช่อง OK / NO และ Result Note</span>';
    checklist.insertAdjacentElement("beforebegin", hint);
  }

  /* 3. Fast Class-Based Row Highlighting (replaces slow CSS :has() on 100+ rows) */
  function syncFormRowState(tr) {
    if (!tr) return;
    const ok = tr.querySelector("input.radio-ok")?.checked;
    const no = tr.querySelector("input.radio-no")?.checked;
    tr.classList.toggle("v49-row-ok", Boolean(ok));
    tr.classList.toggle("v49-row-no", Boolean(no));
  }

  function syncAllFormRows() {
    const root = document.getElementById("checklist-container");
    if (!root) return;
    root.querySelectorAll("tr").forEach((tr) => {
      if (tr.querySelector("input.radio-ok, input.radio-no")) syncFormRowState(tr);
    });
  }

  function syncResultNoteCardClasses() {
    const root = document.getElementById("resultNoteGroups");
    if (!root) return;
    root.querySelectorAll(".result-note-card").forEach((card) => {
      const hasNo = Boolean(card.querySelector(".is-no"));
      const hasOk = Boolean(card.querySelector(".is-ok"));
      card.classList.toggle("v49-rn-no", hasNo);
      card.classList.toggle("v49-rn-ok", !hasNo && hasOk);
    });
  }

  function hookFastSync() {
    const formPage = document.getElementById("pm-form-page");
    if (formPage) {
      formPage.addEventListener("click", (e) => {
        if (e.target.matches?.("input.radio-ok, input.radio-no")) {
          const tr = e.target.closest("tr");
          requestAnimationFrame(() => syncFormRowState(tr));
        }
      });
    }

    const wrap = (name, after) => {
      const orig = window[name];
      if (typeof orig !== "function" || orig.__v49Wrapped) return;
      const fn = function (...args) {
        const res = orig.apply(this, args);
        if (res && typeof res.then === "function") res.then(() => requestAnimationFrame(after)).catch(() => {});
        else requestAnimationFrame(after);
        return res;
      };
      fn.__v49Wrapped = true;
      window[name] = fn;
    };

    // form-render.js now pre-applies v49-row-ok/no directly in HTML; only syncAllFormRows on bulk ops
    wrap("renderForm", () => { ensureMobileFormScrollHint(); updateHudResultNoteBadge(); });
    wrap("clearCurrentTankData", () => { syncAllFormRows(); updateHudResultNoteBadge(); });
    wrap("clearCurrentGroupData", () => { syncAllFormRows(); updateHudResultNoteBadge(); });
    wrap("loadDbData", () => { syncAllFormRows(); updateHudResultNoteBadge(); });
    wrap("renderResultNotes", syncResultNoteCardClasses);

    // Also sync rows after bulk "OK ที่เหลือ" button completes
    const okAllBtn = document.getElementById("v45HudOkAllBtn");
    if (okAllBtn) {
      okAllBtn.addEventListener("click", () => setTimeout(syncAllFormRows, 60));
    }
  }


  /* 4. Precision Mouse-Targeted Scroll Isolation (V49.1)
     - Cursor inside #sidebar: ONLY sidebar (or hovered sidebar sub-list) scrolls, NEVER main form/page.
     - Cursor inside open modals (#v45CmdBackdrop / #pmCatalogDialog / v46 dialog): NEVER leaks to page.
     - Cursor inside .app-main (Form / Dashboards): 100% native 60fps scroll, NEVER scrolls sidebar.
     - Clicking sidebar links releases button focus on mouse click so keyboard PageDown/Space scrolls main page. */
  function normalizeWheelY(e, container) {
    let dy = e.deltaY || 0;
    if (e.deltaMode === 1) dy *= 32;
    else if (e.deltaMode === 2) dy *= (container ? container.clientHeight : window.innerHeight) * 0.85;
    return dy;
  }

  const INNER_SB_SCROLLER_SEL = ".pm-side-form-list, .pm-quick-find-results, #pmHiddenFormList, .result-note-side-form-buttons, .result-note-side-form-list";

  function canScrollInDir(el, dy) {
    if (!el || el.scrollHeight <= el.clientHeight + 1) return false;
    if (dy < 0) return el.scrollTop > 0.5;
    if (dy > 0) return el.scrollTop + el.clientHeight < el.scrollHeight - 0.5;
    return false;
  }

  function initScrollIsolation() {
    const sidebar = document.getElementById("sidebar");
    const sidebarScroll = sidebar?.querySelector(".sidebar-scroll");

    // Scope wheel isolation strictly to #sidebar (NEVER attach non-passive wheel listener to document!)
    // This keeps main page scrolling 100% on the browser GPU compositor thread at locked 60fps.
    if (sidebar && sidebarScroll) {
      sidebar.addEventListener("wheel", (e) => {
        if (e.ctrlKey) return;
        const dy = normalizeWheelY(e, sidebarScroll);
        if (Math.abs(dy) < 0.01) return;

        // Instant selector check (zero getComputedStyle / zero style recalc!)
        const innerScroller = e.target.closest?.(INNER_SB_SCROLLER_SEL);
        if (innerScroller && innerScroller.scrollHeight > innerScroller.clientHeight + 1) {
          if (canScrollInDir(innerScroller, dy)) return;
          e.preventDefault();
          if (canScrollInDir(sidebarScroll, dy)) sidebarScroll.scrollTop += dy;
          return;
        }

        if (sidebarScroll.contains(e.target)) {
          if (canScrollInDir(sidebarScroll, dy)) return;
          e.preventDefault();
          return;
        }

        e.preventDefault();
        if (canScrollInDir(sidebarScroll, dy)) sidebarScroll.scrollTop += dy;
      }, { passive: false });

      sidebar.addEventListener("click", (e) => {
        if (e.detail === 0) return;
        const btn = e.target.closest(".page-nav, .pm-side-form-option, .result-note-side-form-option");
        if (btn && typeof btn.blur === "function") {
          setTimeout(() => btn.blur(), 20);
        }
      });
    }

    // Isolate #pmV23List only when its content actually overflows
    const v23List = document.getElementById("pmV23List");
    if (v23List) {
      v23List.addEventListener("wheel", (e) => {
        if (e.ctrlKey) return;
        if (v23List.scrollHeight <= v23List.clientHeight + 1) return;
        const dy = normalizeWheelY(e, v23List);
        if (Math.abs(dy) < 0.01) return;
        if (!canScrollInDir(v23List, dy)) e.preventDefault();
      }, { passive: false });
    }
  }

  /* 5. Form HUD "Result Note" Direct-Scroll Button (Works like "ดู NO" button — V49.4) */
  let v49NoteCursor = 0;
  let v49LastNoteTankKey = "";

  function getActiveNoteRows() {
    const checklist = document.getElementById("checklist-container");
    if (!checklist) return [];
    const rows = [];
    checklist.querySelectorAll('tr[data-pm-check="1"]:not(.pm-template-hidden-row)').forEach((tr) => {
      const input = tr.querySelector("input.borderless-input, textarea");
      if (input && input.value.trim().length > 0) {
        rows.push({ tr, input });
      }
    });
    return rows;
  }

  function updateHudResultNoteBadge() {
    const btn = document.getElementById("v49HudNoteBtn");
    const badge = document.getElementById("v49HudNoteBadge");
    if (!btn || !badge) return;

    const inEdit = typeof pmTemplateEditMode !== "undefined" && pmTemplateEditMode;
    btn.hidden = Boolean(inEdit);

    const tankKey = `${typeof activeTankType !== "undefined" ? activeTankType : ""}:${typeof activeTankName !== "undefined" ? activeTankName : ""}`;
    if (tankKey !== v49LastNoteTankKey) {
      v49NoteCursor = 0;
      v49LastNoteTankKey = tankKey;
    }

    const count = getActiveNoteRows().length;
    badge.textContent = String(count);
    badge.hidden = count === 0;
    btn.classList.toggle("is-empty", count === 0);
    btn.title = count > 0
      ? `เลื่อนไปยังรายการที่มี Result Note (${count} รายการ)`
      : "ยังไม่มีข้อความในช่อง Result Note ของฟอร์มนี้";
  }

  function jumpToNextResultNote() {
    const noteRows = getActiveNoteRows();
    if (!noteRows.length) {
      if (typeof window.showPmToast === "function") {
        window.showPmToast("ยังไม่มีข้อความในช่อง Result Note ของฟอร์มนี้", "info", 2000);
      }
      return;
    }

    const idx = v49NoteCursor % noteRows.length;
    const { tr } = noteRows[idx];
    v49NoteCursor = (idx + 1) % noteRows.length;

    tr.scrollIntoView({ behavior: "smooth", block: "center" });
    tr.style.outline = "2px solid #8b5cf6";
    setTimeout(() => { tr.style.outline = ""; }, 1200);

    if (typeof window.showPmToast === "function" && noteRows.length > 1) {
      window.showPmToast(`Result Note รายการที่ ${idx + 1} / ${noteRows.length}`, "info", 1400);
    }
  }

  function initHudResultNoteButton() {
    const hud = document.getElementById("v44FormHud");
    if (!hud || document.getElementById("v49HudNoteBtn")) return;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.id = "v49HudNoteBtn";
    btn.className = "v44-hud-btn v49-hud-note";
    btn.title = "เลื่อนไปยังรายการที่มี Result Note";
    btn.innerHTML = '<i class="fa-solid fa-note-sticky"></i><span>Result Note</span><span class="v49-hud-note-badge" id="v49HudNoteBadge" hidden>0</span>';
    btn.addEventListener("click", jumpToNextResultNote);

    // Place cleanly right beside NO / OK All / PDF buttons
    const pdfBtn = document.getElementById("v45HudPdfBtn");
    if (pdfBtn && pdfBtn.parentNode === hud) {
      pdfBtn.insertAdjacentElement("beforebegin", btn);
    } else {
      hud.appendChild(btn);
    }

    const formPage = document.getElementById("pm-form-page");
    if (formPage) {
      let noteBadgeTimer = 0;
      const scheduleNoteBadge = (ms) => {
        clearTimeout(noteBadgeTimer);
        noteBadgeTimer = setTimeout(updateHudResultNoteBadge, ms);
      };
      formPage.addEventListener("input", (e) => {
        if (e.target.matches?.("#checklist-container input.borderless-input, #checklist-container textarea")) {
          scheduleNoteBadge(220);
        }
      });
      formPage.addEventListener("change", (e) => {
        if (e.target.matches?.("#checklist-container input.borderless-input, #checklist-container textarea")) {
          scheduleNoteBadge(30);
        }
      });
    }

    updateHudResultNoteBadge();
  }

  window.addEventListener("DOMContentLoaded", () => {
    setTimeout(() => {
      initMobileSidebarBackdrop();
      ensureMobileFormScrollHint();
      syncAllFormRows();
      syncResultNoteCardClasses();
      hookFastSync();
      initScrollIsolation();
      initHudResultNoteButton();
    }, 110);
  });
})();
