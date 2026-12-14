/* ==========================================================================
   PM Dashboard V47 — Dynamic Page Color Engine, Accent Switcher,
   Card Spotlight & Form Micro-Sparks (60fps, Zero Layout Reflow)
   ========================================================================== */
(function () {
  "use strict";

  const PRESET_KEY = "pmV47AccentPreset";
  const PRESETS = [
    { id: "auto",    label: "Auto (ตามแต่ละหน้า)" },
    { id: "aurora",  label: "Aurora Teal" },
    { id: "sunset",  label: "Sunset Coral" },
    { id: "cyber",   label: "Cyber Violet" },
    { id: "emerald", label: "Emerald Neon" },
    { id: "gold",    label: "Royal Gold" }
  ];

  let lastDetectedPage = "";

  function detectActivePage() {
    const pages = [
      ["pm-form-page",        "form"],
      ["pm-progress-page",    "progress"],
      ["pm-result-note-page", "result-note"],
      ["pm-history-page",     "history"],
      ["pm-activity-page",    "activity"],
      ["pm-next-due-page",    "next-due"],
      ["pm-users-page",       "users"],
      ["pm-logs-page",        "logs"],
      ["pm-v23-page",         "v23"]
    ];
    for (const [id, key] of pages) {
      const el = document.getElementById(id);
      if (el && !el.classList.contains("hidden")) {
        if (key === "v23") {
          const mode = (typeof currentPage === "string" && currentPage.startsWith("v23-"))
            ? currentPage
            : (typeof pmV23View === "string" ? "v23-" + pmV23View : "v23-pending");
          return { key: mode, el };
        }
        return { key, el };
      }
    }
    return { key: "progress", el: null };
  }

  function syncPageIdentity(animate = false) {
    const { key, el } = detectActivePage();
    if (!key) return;
    document.body.dataset.v47Page = key;
    if (animate && el && key !== lastDetectedPage) {
      window.scrollTo({ top: 0, behavior: "instant" });
      el.classList.remove("v47-page-enter");
      requestAnimationFrame(() => el.classList.add("v47-page-enter"));
    }
    lastDetectedPage = key;
  }

  function hookPageSwitchers() {
    const fnNames = [
      "showPMForm", "showPMProgress", "showPMHistory", "showPMActivityLog",
      "showAdminUsers", "showAdminLogs", "showPMNextDue", "showPmV23Page", "showResultNotes"
    ];
    fnNames.forEach((name) => {
      const orig = window[name];
      if (typeof orig !== "function" || orig.__v47Wrapped) return;
      const wrapped = function (...args) {
        const res = orig.apply(this, args);
        syncPageIdentity(true);
        bindSpotlightCards();
        return res;
      };
      wrapped.__v47Wrapped = true;
      window[name] = wrapped;
    });

    document.addEventListener("click", (e) => {
      if (e.target.closest?.("#sidebar .sidebar-link, .pm-v23-open, .pm-open-form-btn, .result-note-open-form")) {
        setTimeout(() => {
          syncPageIdentity(true);
          bindSpotlightCards();
        }, 30);
      }
    });
  }

  function applyAccentPreset(presetId, notify = false) {
    const valid = PRESETS.some((p) => p.id === presetId) ? presetId : "auto";
    if (valid === "auto") {
      document.documentElement.removeAttribute("data-v47-preset");
    } else {
      document.documentElement.dataset.v47Preset = valid;
    }
    try { localStorage.setItem(PRESET_KEY, valid); } catch {}
    const menu = document.getElementById("v47PaletteMenu");
    if (menu) {
      menu.querySelectorAll(".v47-palette-item").forEach((btn) => {
        btn.classList.toggle("is-active", btn.dataset.preset === valid);
      });
    }
    if (notify && typeof window.showPmToast === "function") {
      const found = PRESETS.find((p) => p.id === valid);
      window.showPmToast(`เปลี่ยนโทนสี: ${found ? found.label : valid}`, "info", 1800);
    }
  }

  function initPaletteSwitcher() {
    if (document.getElementById("v47PaletteWrap")) return;
    const topbar = document.querySelector(".app-topbar");
    if (!topbar) return;
    const host = topbar.querySelector(".v45-topbar-tools") || topbar;
    const wrap = document.createElement("div");
    wrap.id = "v47PaletteWrap";
    wrap.className = "v47-palette-wrap";
    wrap.innerHTML = `
      <button type="button" class="v47-palette-btn" id="v47PaletteBtn" title="เปลี่ยนโทนสีหน้าเว็บ">
        <span class="v47-palette-dot" aria-hidden="true"></span>
        <span>สีสัน</span>
      </button>
      <div class="v47-palette-menu" id="v47PaletteMenu" role="menu">
        ${PRESETS.map((p) => `
          <button type="button" class="v47-palette-item" data-preset="${p.id}" role="menuitem">
            <span class="v47-swatch ${p.id}" aria-hidden="true"></span>
            <span>${p.label}</span>
          </button>
        `).join("")}
      </div>
    `;
    host.prepend(wrap);

    const btn = wrap.querySelector("#v47PaletteBtn");
    const menu = wrap.querySelector("#v47PaletteMenu");
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      menu.classList.toggle("is-open");
    });
    menu.addEventListener("click", (e) => {
      const item = e.target.closest(".v47-palette-item");
      if (!item) return;
      applyAccentPreset(item.dataset.preset, true);
      menu.classList.remove("is-open");
    });
    document.addEventListener("click", (e) => {
      if (!wrap.contains(e.target)) menu.classList.remove("is-open");
    });

    let saved = "auto";
    try { saved = localStorage.getItem(PRESET_KEY) || "auto"; } catch {}
    applyAccentPreset(saved, false);
  }

  const SPOT_SELECTOR = [
    ".result-note-hero", ".pm-v23-hero",
    "#progress-summary > *", "#history-summary > *", "#nextdue-summary > *",
    "#pmV23Summary > *", "#resultNoteSummary > *", ".adm-stats > *",
    ".pm-snapshot-card", ".pm-schedule-card", ".result-note-card"
  ].join(", ");

  function bindSpotlightCards() {
    document.querySelectorAll(SPOT_SELECTOR).forEach((card) => {
      if (!card.classList.contains("v47-spot-card")) card.classList.add("v47-spot-card");
    });
  }

  function initDelegatedSpotlight() {
    if (window.matchMedia("(pointer: coarse), (hover: none)").matches) return;
    let rafId = 0;
    let activeCard = null;
    let activeRect = null;
    let px = 0, py = 0;

    document.addEventListener("pointerover", (e) => {
      const card = e.target.closest?.(".v47-spot-card");
      if (card && card !== activeCard) {
        activeCard = card;
        activeRect = card.getBoundingClientRect();
      } else if (!card) {
        activeCard = null;
        activeRect = null;
      }
    }, { passive: true });

    document.addEventListener("pointermove", (e) => {
      if (!activeCard || !activeRect) return;
      px = e.clientX;
      py = e.clientY;
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        if (!activeCard || !activeRect) return;
        activeCard.style.setProperty("--v47-mx", (px - activeRect.left) + "px");
        activeCard.style.setProperty("--v47-my", (py - activeRect.top) + "px");
      });
    }, { passive: true });

    window.addEventListener("scroll", () => { activeRect = null; activeCard = null; }, { passive: true });
  }

  function spawnCheckSparks(targetEl, isOk) {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const rect = targetEl.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const colors = isOk
      ? ["#10b981", "#34d399", "#06b6d4", "#a7f3d0"]
      : ["#f43f5e", "#fb7185", "#f97316", "#fda4af"];
    for (let i = 0; i < 8; i++) {
      const dot = document.createElement("span");
      dot.className = "v47-spark";
      const angle = (Math.PI * 2 * i) / 8 + (Math.random() * 0.35 - 0.17);
      const dist = 16 + Math.random() * 18;
      dot.style.left = (cx - 3.5) + "px";
      dot.style.top = (cy - 3.5) + "px";
      dot.style.backgroundColor = colors[i % colors.length];
      dot.style.setProperty("--tx", Math.cos(angle) * dist + "px");
      dot.style.setProperty("--ty", Math.sin(angle) * dist + "px");
      document.body.appendChild(dot);
      setTimeout(() => dot.remove(), 540);
    }
  }

  function initFormSparks() {
    document.addEventListener("change", (e) => {
      const el = e.target;
      if (!el || !el.checked) return;
      if (el.classList.contains("radio-ok")) spawnCheckSparks(el, true);
      else if (el.classList.contains("radio-no")) spawnCheckSparks(el, false);
    });
  }

  window.addEventListener("DOMContentLoaded", () => {
    setTimeout(() => {
      initPaletteSwitcher();
      hookPageSwitchers();
      syncPageIdentity(false);
      bindSpotlightCards();
      initDelegatedSpotlight();
      initFormSparks();
    }, 40);
  });
})();
