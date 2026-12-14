/* ==========================================================================
   PM Dashboard V44/V45 — Interactive Micro-Interactions & Live Checklist HUD
   Enhances Login 3D tilt, button ripples, KPI counters, and live form HUD.
   ========================================================================== */
(function () {
  "use strict";

  const prefersReducedMotion = () =>
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* 1. Interactive 3D Tilt & Cursor Spotlight on Login Card & Preview Card */
  function initLoginTilt() {
    if (prefersReducedMotion()) return;
    const card = document.getElementById("login-container");
    const preview = document.querySelector("#login-screen .login-preview-card");

    if (card) {
      let rafId = null;
      card.addEventListener("mousemove", (e) => {
        if (rafId) cancelAnimationFrame(rafId);
        rafId = requestAnimationFrame(() => {
          const rect = card.getBoundingClientRect();
          if (!rect.width || !rect.height) return;
          const x = e.clientX - rect.left;
          const y = e.clientY - rect.top;
          const px = x / rect.width;
          const py = y / rect.height;
          const rotY = (px - 0.5) * 5.5;
          const rotX = (0.5 - py) * 5.5;
          card.style.setProperty("--mx", `${x.toFixed(1)}px`);
          card.style.setProperty("--my", `${y.toFixed(1)}px`);
          card.style.transform = `perspective(1200px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg)`;
        });
      });
      card.addEventListener("mouseleave", () => {
        if (rafId) cancelAnimationFrame(rafId);
        card.style.transform = "";
      });
    }

    if (preview) {
      let pRaf = null;
      preview.addEventListener("mousemove", (e) => {
        if (pRaf) cancelAnimationFrame(pRaf);
        pRaf = requestAnimationFrame(() => {
          const rect = preview.getBoundingClientRect();
          if (!rect.width || !rect.height) return;
          const px = (e.clientX - rect.left) / rect.width;
          const py = (e.clientY - rect.top) / rect.height;
          const rotY = (px - 0.5) * 8;
          const rotX = (0.5 - py) * 8;
          preview.style.transform = `perspective(1000px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) translateY(-3px)`;
        });
      });
      preview.addEventListener("mouseleave", () => {
        if (pRaf) cancelAnimationFrame(pRaf);
        preview.style.transform = "";
      });
    }
  }

  /* 2. Tactile Click Ripple on Primary Buttons & Sidebar Links */
  function initButtonRipples() {
    if (prefersReducedMotion()) return;
    const selector = ".btn-login, .progress-refresh-btn, .pm-v23-refresh, .result-note-refresh, .adm-btn, .sidebar-link, .pm-dept-toggle, .v44-hud-btn, .v45-cmd-trigger";
    document.addEventListener("pointerdown", (e) => {
      const btn = e.target.closest(selector);
      if (!btn || btn.disabled) return;
      const rect = btn.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      btn.classList.add("v44-ripple-host");
      const size = Math.max(rect.width, rect.height);
      const wave = document.createElement("span");
      wave.className = "v44-ripple-wave";
      wave.style.width = `${size}px`;
      wave.style.height = `${size}px`;
      wave.style.left = `${e.clientX - rect.left - size / 2}px`;
      wave.style.top = `${e.clientY - rect.top - size / 2}px`;
      btn.appendChild(wave);
      setTimeout(() => wave.remove(), 600);
    }, { passive: true });
  }

  /* 3. Smooth Count-Up Animation for Dashboard Summary KPI Numbers (Loop-Safe) */
  const animFrames = new WeakMap();

  function animateNumberText(el) {
    if (!el || el.dataset.v44Animating === "1") return;
    const raw = el.textContent.trim();
    if (!raw || /\d[-/:]\d/.test(raw)) return;
    const match = raw.match(/^([^\d\-]*)([\d,]+(?:\.\d+)?)(%|\s*(?:รายการ|ถัง|ครั้ง|คน|ฟอร์ม|นาที|อุปกรณ์)?)?$/);
    if (!match) return;
    if (el.dataset.v44LastRaw === raw) return;

    const prefix = match[1] || "";
    const numStr = match[2].replace(/,/g, "");
    const suffix = match[3] || "";
    const target = parseFloat(numStr);
    if (isNaN(target) || target === 0) {
      el.dataset.v44LastRaw = raw;
      return;
    }

    const prevRaf = animFrames.get(el);
    if (prevRaf) cancelAnimationFrame(prevRaf);

    el.dataset.v44LastRaw = raw;
    el.dataset.v44Animating = "1";
    const isFloat = numStr.includes(".");
    const decimals = isFloat ? (numStr.split(".")[1] || "").length : 0;
    const hasComma = match[2].includes(",");
    const duration = 420;
    const start = performance.now();

    function step(now) {
      const t = Math.min(1, (now - start) / duration);
      const ease = 1 - Math.pow(1 - t, 3);
      const val = target * ease;
      const formatted = isFloat
        ? val.toFixed(decimals)
        : (hasComma ? Math.round(val).toLocaleString("en-US") : String(Math.round(val)));
      el.textContent = prefix + formatted + suffix;
      if (t < 1) {
        animFrames.set(el, requestAnimationFrame(step));
      } else {
        el.textContent = raw;
        delete el.dataset.v44Animating;
        animFrames.delete(el);
      }
    }
    animFrames.set(el, requestAnimationFrame(step));
  }

  function initSummaryCounters() {
    if (prefersReducedMotion()) return;
    const containers = [
      "#progress-summary",
      "#pm-result-donut",
      "#pmV23Summary",
      "#resultNoteSummary",
      "#history-summary",
      "#nextdue-summary",
      ".adm-stats"
    ];
    containers.forEach((sel) => {
      const box = document.querySelector(sel);
      if (!box) return;
      let queued = false;
      const obs = new MutationObserver(() => {
        if (queued) return;
        queued = true;
        requestAnimationFrame(() => {
          queued = false;
          box.querySelectorAll("b, strong, .summary-value, .pm-v23-stat-val, .progress-card-value, .pm-visual-donut-total").forEach(animateNumberText);
        });
      });
      obs.observe(box, { childList: true, subtree: true });
    });
  }

  /* 4. Live Floating Checklist HUD on PM Form Page (V45 Upgraded) */
  function initFormLiveHud() {
    const formPage = document.getElementById("pm-form-page");
    const checklist = document.getElementById("checklist-container");
    if (!formPage || !checklist) return;

    const hud = document.createElement("aside");
    hud.id = "v44FormHud";
    hud.className = "v44-hud-hidden";
    hud.setAttribute("aria-label", "สรุปความคืบหน้าฟอร์มปัจจุบัน");
    hud.innerHTML = `
      <div class="v44-hud-stats">
        <span class="v44-hud-pill ok" id="v44HudOk"><i class="fa-solid fa-check"></i> 0</span>
        <span class="v44-hud-pill no" id="v44HudNo"><i class="fa-solid fa-xmark"></i> 0</span>
        <span class="v44-hud-pill left" id="v44HudLeft">เหลือ 0</span>
      </div>
      <div class="v44-hud-bar-wrap" aria-hidden="true"><div class="v44-hud-bar-fill" id="v44HudBar"></div></div>
      <span class="v44-hud-pct" id="v44HudPct">0%</span>
      <button type="button" class="v44-hud-btn" id="v44HudNextBtn" title="เลื่อนไปยังรายการที่ยังไม่ตรวจถัดไป">
        <i class="fa-solid fa-arrow-down"></i><span>ข้อถัดไป</span>
      </button>
      <button type="button" class="v44-hud-btn no-jump" id="v44HudNoBtn" title="เลื่อนไปยังรายการที่เป็น NO" hidden>
        <i class="fa-solid fa-triangle-exclamation"></i><span>ดู NO</span>
      </button>
      <button type="button" class="v44-hud-btn v45-hud-okall" id="v45HudOkAllBtn" title="ติ๊ก OK ให้รายการที่ยังไม่ตรวจทั้งหมด" hidden>
        <i class="fa-solid fa-check-double"></i><span>OK ที่เหลือ</span>
      </button>
      <button type="button" class="v44-hud-btn v45-hud-pdf" id="v45HudPdfBtn" title="ส่งออก PDF ทั้งกรุ๊ปปัจจุบัน">
        <i class="fa-solid fa-file-pdf"></i><span>PDF</span>
      </button>
    `;
    document.body.appendChild(hud);

    const okEl = document.getElementById("v44HudOk");
    const noEl = document.getElementById("v44HudNo");
    const leftEl = document.getElementById("v44HudLeft");
    const barEl = document.getElementById("v44HudBar");
    const pctEl = document.getElementById("v44HudPct");
    const nextBtn = document.getElementById("v44HudNextBtn");
    const noBtn = document.getElementById("v44HudNoBtn");
    const okAllBtn = document.getElementById("v45HudOkAllBtn");
    const pdfBtn = document.getElementById("v45HudPdfBtn");

    let noCursor = 0;
    let lastTankKey = "";
    let lastPct = -1;

    function getActiveRows() {
      return Array.from(checklist.querySelectorAll('tr[data-pm-check="1"]:not(.pm-template-hidden-row)'));
    }

    function updateHud() {
      const appHidden = document.getElementById("app-container")?.classList.contains("hidden");
      const formHidden = formPage.classList.contains("hidden");
      const rows = getActiveRows();
      if (appHidden || formHidden || rows.length === 0) {
        hud.classList.add("v44-hud-hidden");
        return;
      }

      const tankKey = `${typeof activeTankType !== "undefined" ? activeTankType : ""}:${typeof activeTankName !== "undefined" ? activeTankName : ""}:${rows.length}`;
      const switchedTank = tankKey !== lastTankKey;
      if (switchedTank) {
        noCursor = 0;
        lastTankKey = tankKey;
      }

      const total = rows.length;
      const ok = checklist.querySelectorAll('tr[data-pm-check="1"]:not(.pm-template-hidden-row) input.radio-ok:checked').length;
      const no = checklist.querySelectorAll('tr[data-pm-check="1"]:not(.pm-template-hidden-row) input.radio-no:checked').length;
      const done = Math.min(total, ok + no);
      const left = Math.max(0, total - done);
      const pct = total > 0 ? Math.round((done / total) * 100) : 0;

      const sig = `${ok}:${no}:${left}:${pct}`;
      if (hud.dataset.v51Sig !== sig) {
        hud.dataset.v51Sig = sig;
        okEl.innerHTML = `<i class="fa-solid fa-check"></i> ${ok}`;
        noEl.innerHTML = `<i class="fa-solid fa-xmark"></i> ${no}`;
        leftEl.textContent = left === 0 ? "ครบแล้ว!" : `เหลือ ${left}`;
        barEl.style.width = `${pct}%`;
        pctEl.textContent = `${pct}%`;
      }

      const canEdit = typeof currentRole !== "undefined" && currentRole !== "view";
      const inTemplateEdit = typeof pmTemplateEditMode !== "undefined" && pmTemplateEditMode;
      nextBtn.hidden = left === 0;
      noBtn.hidden = no === 0;
      okAllBtn.hidden = !canEdit || inTemplateEdit || left === 0;
      pdfBtn.hidden = inTemplateEdit;

      hud.classList.toggle("v45-hud-complete", pct === 100);
      hud.classList.remove("v44-hud-hidden");

      if (!switchedTank && lastPct >= 0 && lastPct < 100 && pct === 100) {
        if (typeof window.v45CelebrateCompletion === "function") {
          window.v45CelebrateCompletion(hud);
        }
      }
      lastPct = pct;
    }

    nextBtn.addEventListener("click", () => {
      const target = getActiveRows().find(
        (tr) => !tr.querySelector(".radio-ok:checked") && !tr.querySelector(".radio-no:checked")
      );
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "center" });
        target.style.outline = "2px solid #08b7a8";
        setTimeout(() => { target.style.outline = ""; }, 1200);
      }
    });

    noBtn.addEventListener("click", () => {
      const noRows = getActiveRows().filter((tr) => tr.querySelector(".radio-no:checked"));
      if (!noRows.length) return;
      const target = noRows[noCursor % noRows.length];
      noCursor++;
      target.scrollIntoView({ behavior: "smooth", block: "center" });
      target.style.outline = "2px solid #e5484d";
      setTimeout(() => { target.style.outline = ""; }, 1200);
    });

    okAllBtn.addEventListener("click", async () => {
      if (typeof currentRole === "undefined" || currentRole === "view") return;
      const unchecked = getActiveRows().filter(
        (tr) => !tr.querySelector(".radio-ok:checked") && !tr.querySelector(".radio-no:checked")
      );
      if (!unchecked.length) return;
      if (!confirm(`ยืนยันติ๊ก "OK" ให้รายการที่ยังไม่ตรวจทั้งหมด ${unchecked.length} ข้อใช่หรือไม่?`)) return;

      const batch = [];
      const applied = [];
      unchecked.forEach((tr) => {
        const okRadio = tr.querySelector(".radio-ok");
        const noRadio = tr.querySelector(".radio-no");
        if (!okRadio || okRadio.disabled) return;
        const rKey = okRadio.name && okRadio.name.startsWith("grp_") ? okRadio.name.slice(4) : "";
        if (!rKey) return;
        applied.push({ okRadio, noRadio });
        okRadio.checked = true;
        okRadio.setAttribute("data-checked", "true");
        if (noRadio) {
          noRadio.checked = false;
          noRadio.setAttribute("data-checked", "false");
        }
        batch.push({ key: rKey, value: "OK" });
      });
      if (!batch.length) return;

      okAllBtn.disabled = true;
      updateHud();
      try {
        await saveMany(batch);
        if (typeof showPmToast === "function") {
          showPmToast(`บันทึก OK สำเร็จ ${batch.length} รายการ`, "success");
        }
      } catch (err) {
        applied.forEach(({ okRadio }) => {
          okRadio.checked = false;
          okRadio.setAttribute("data-checked", "false");
        });
        updateHud();
      } finally {
        okAllBtn.disabled = false;
      }
    });

    pdfBtn.addEventListener("click", () => {
      if (typeof exportCurrentGroupPDF === "function") exportCurrentGroupPDF();
    });

    let hudRaf = 0;
    function scheduleHud() {
      if (hudRaf) return;
      hudRaf = requestAnimationFrame(() => {
        hudRaf = 0;
        updateHud();
      });
    }
    window.v44RefreshFormHud = scheduleHud;

    // Shallow childList observer (renderForm replaces direct children) — avoids subtree mutation storm
    const obs = new MutationObserver(scheduleHud);
    obs.observe(checklist, { childList: true });
    obs.observe(formPage, { attributes: true, attributeFilter: ["class"] });
    const appContainer = document.getElementById("app-container");
    if (appContainer) {
      obs.observe(appContainer, { attributes: true, attributeFilter: ["class"] });
    }
    checklist.addEventListener("change", (e) => {
      if (e.target.matches?.("input.radio-ok, input.radio-no")) scheduleHud();
    });
    updateHud();
  }

  window.addEventListener("DOMContentLoaded", () => {
    initLoginTilt();
    initButtonRipples();
    initSummaryCounters();
    initFormLiveHud();
  });
})();
