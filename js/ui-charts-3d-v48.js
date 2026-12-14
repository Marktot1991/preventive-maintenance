/* ==========================================================================
   PM Dashboard V48 — Live 3D Glowing SVG Charts on EVERY Page
   Pages: Login, PM Form, PM Progress (Glow Boost), Result Notes, PM History,
          Activity Log, Next Due, Work Center (4 Modes), Admin Users, Admin Logs.
   Zero external dependencies · 60fps · Light & Dark Crisp · Print/PDF Safe.
   ========================================================================== */
(function () {
  "use strict";

  const PALETTE = [
    { front: "#06b6d4", front2: "#0284c7", top: "#67e8f9", side: "#0e7490", glow: "rgba(6, 182, 212, 0.70)" },
    { front: "#8b5cf6", front2: "#6366f1", top: "#c4b5fd", side: "#5b21b6", glow: "rgba(139, 92, 246, 0.72)" },
    { front: "#10b981", front2: "#059669", top: "#6ee7b7", side: "#047857", glow: "rgba(16, 185, 129, 0.70)" },
    { front: "#f59e0b", front2: "#ea580c", top: "#fde68a", side: "#b45309", glow: "rgba(245, 158, 11, 0.72)" },
    { front: "#f43f5e", front2: "#e11d48", top: "#fda4af", side: "#9f1239", glow: "rgba(244, 63, 94, 0.74)" },
    { front: "#ec4899", front2: "#db2777", top: "#f9a8d4", side: "#9d174d", glow: "rgba(236, 72, 153, 0.72)" },
    { front: "#3b82f6", front2: "#2563eb", top: "#93c5fd", side: "#1d4ed8", glow: "rgba(59, 130, 246, 0.72)" },
    { front: "#14b8a6", front2: "#0d9488", top: "#5eead4", side: "#115e59", glow: "rgba(20, 184, 166, 0.70)" }
  ];

  const SEMANTIC = {
    ok:       PALETTE[2], // Emerald
    no:       PALETTE[4], // Rose
    warn:     PALETTE[3], // Amber
    cyan:     PALETTE[0], // Cyan
    violet:   PALETTE[1], // Violet
    pink:     PALETTE[5], // Pink
    blue:     PALETTE[6], // Blue
    teal:     PALETTE[7], // Teal
    slate:    { front: "#64748b", front2: "#475569", top: "#cbd5e1", side: "#334155", glow: "rgba(148, 163, 184, 0.55)" }
  };

  let uidCounter = 1;
  function uid(prefix) { return `${prefix}_${uidCounter++}`; }
  function escHtml(s) {
    return String(s ?? "").replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
  }
  function shortLabel(str, maxLen = 10) {
    const s = String(str || "").trim();
    return s.length > maxLen ? s.slice(0, maxLen - 1) + "…" : s;
  }

  /* =========================================================
     1. FLOATING INTERACTIVE 3D TOOLTIP
     ========================================================= */
  let tipEl = null;
  function ensureTooltip() {
    if (tipEl) return tipEl;
    if (window.matchMedia("(pointer: coarse), (hover: none)").matches) return null;
    tipEl = document.createElement("div");
    tipEl.id = "v48ChartTip";
    document.body.appendChild(tipEl);

    let lastTarget = null;
    let tipW = 160, tipH = 56;
    let rafId = 0, mx = 0, my = 0;

    document.addEventListener("pointermove", (e) => {
      const target = e.target.closest?.("[data-v48-tip]");
      if (!target) {
        if (lastTarget) {
          lastTarget = null;
          tipEl.classList.remove("is-visible");
        }
        return;
      }
      if (target !== lastTarget) {
        lastTarget = target;
        const label = target.dataset.v48Label || "";
        const val = target.dataset.v48Val || "";
        const sub = target.dataset.v48Sub || "";
        tipEl.innerHTML = `
          <div class="v48-tip-label">${escHtml(label)}</div>
          <div class="v48-tip-val">${escHtml(val)}</div>
          ${sub ? `<div class="v48-tip-sub">${escHtml(sub)}</div>` : ""}
        `;
        tipEl.classList.add("is-visible");
        tipW = tipEl.offsetWidth || 160;
        tipH = tipEl.offsetHeight || 56;
      }
      mx = e.clientX;
      my = e.clientY;
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        if (!lastTarget) return;
        const pad = 14;
        const x = Math.min(window.innerWidth - tipW - 10, mx + pad);
        const y = Math.max(10, my - tipH - 10);
        tipEl.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;
      });
    }, { passive: true });

    window.addEventListener("scroll", () => {
      if (lastTarget) {
        lastTarget = null;
        tipEl.classList.remove("is-visible");
      }
    }, { passive: true });
    return tipEl;
  }

  /* =========================================================
     2. 3D GLOWING SVG RENDERERS (ISOMETRIC BARS, DONUT, WAVE)
     ========================================================= */
  function render3DGlowBars(items, opts = {}) {
    const width = opts.width || 460;
    const height = opts.height || 178;
    const padL = 34, padR = 16, padT = 26, padB = 34;
    const plotW = width - padL - padR;
    const plotH = height - padT - padB;
    const baseY = padT + plotH;

    const list = (items && items.length)
      ? items.slice(0, opts.maxBars || 8)
      : [{ label: "ยังไม่มีข้อมูล", value: 0, color: SEMANTIC.slate }];

    const totalSum = list.reduce((a, b) => a + (Number(b.value) || 0), 0);
    const maxVal = Math.max(opts.minMax || 4, ...list.map((d) => Number(d.value) || 0));
    const niceMax = maxVal <= 5 ? Math.max(4, Math.ceil(maxVal)) : Math.ceil(maxVal / 5) * 5;

    const defs = [];
    const filterId = uid("v48Glow");
    defs.push(`
      
    `);

    // Grid lines
    let gridSvg = "";
    for (let i = 0; i <= 3; i++) {
      const val = Math.round((niceMax * i) / 3);
      const y = baseY - (i / 3) * plotH;
      gridSvg += `<line class="v48-grid-line" x1="${padL}" y1="${y.toFixed(1)}" x2="${width - padR}" y2="${y.toFixed(1)}" stroke-width="1"/>`;
      gridSvg += `<text class="v48-axis-label" x="${padL - 6}" y="${(y + 3.5).toFixed(1)}" text-anchor="end">${val}</text>`;
    }

    // 3D Floor Perspective Base
    const floorSvg = `
      <polygon points="${padL - 4},${baseY + 2} ${width - padR + 8},${baseY + 2} ${width - padR + 14},${baseY - 4} ${padL + 4},${baseY - 4}"
        fill="rgba(56, 189, 248, 0.10)" stroke="rgba(56, 189, 248, 0.25)" stroke-width="0.8"/>
    `;

    const slot = plotW / list.length;
    const barW = Math.max(18, Math.min(42, slot * 0.48));
    const dx = Math.min(10, barW * 0.28);
    const dy = Math.min(7, dx * 0.72);

    let barsSvg = "";
    list.forEach((d, idx) => {
      const val = Number(d.value) || 0;
      const pal = d.color || PALETTE[idx % PALETTE.length];
      const gradId = uid("v48BarG");
      const floorG = uid("v48FlrG");
      defs.push(`
        <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${pal.top}"/>
          <stop offset="28%" stop-color="${pal.front}"/>
          <stop offset="100%" stop-color="${pal.front2}"/>
        </linearGradient>
        <radialGradient id="${floorG}" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="${pal.front}" stop-opacity="0.55"/>
          <stop offset="100%" stop-color="${pal.front}" stop-opacity="0"/>
        </radialGradient>
      `);

      const cx = padL + slot * (idx + 0.5);
      const x = cx - barW / 2 - dx * 0.35;
      const h = val > 0 ? Math.max(6, (val / niceMax) * plotH) : 3;
      const y = baseY - h;
      const pct = totalSum > 0 ? Math.round((val / totalSum) * 100) : 0;
      const unit = opts.unit || "รายการ";
      const subText = d.sub || (totalSum > 0 ? `สัดส่วน ${pct}% จากทั้งหมด ${totalSum.toLocaleString("th-TH")}` : "");

      barsSvg += `
        <g class="v48-bar-group" style="--bar-glow:${pal.glow}; animation-delay:${(idx * 0.055).toFixed(2)}s"
           data-v48-tip="1" data-v48-label="${escHtml(d.label)}"
           data-v48-val="${val.toLocaleString("th-TH")} ${escHtml(unit)}"
           data-v48-sub="${escHtml(subText)}">
          <ellipse cx="${(x + barW / 2 + dx * 0.35).toFixed(1)}" cy="${(baseY + 3).toFixed(1)}" rx="${(barW * 0.72).toFixed(1)}" ry="5.5" fill="url(#${floorG})"/>
          <polygon points="${(x + barW).toFixed(1)},${y.toFixed(1)} ${(x + barW + dx).toFixed(1)},${(y - dy).toFixed(1)} ${(x + barW + dx).toFixed(1)},${(baseY - dy).toFixed(1)} ${(x + barW).toFixed(1)},${baseY.toFixed(1)}" fill="${pal.side}"/>
          <polygon points="${x.toFixed(1)},${y.toFixed(1)} ${(x + dx).toFixed(1)},${(y - dy).toFixed(1)} ${(x + barW + dx).toFixed(1)},${(y - dy).toFixed(1)} ${(x + barW).toFixed(1)},${y.toFixed(1)}" fill="${pal.top}"/>
          <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${h.toFixed(1)}" rx="2" fill="url(#${gradId})"/>
          <rect x="${(x + 2).toFixed(1)}" y="${(y + 1).toFixed(1)}" width="${Math.max(2, barW * 0.18).toFixed(1)}" height="${Math.max(0, h - 2).toFixed(1)}" rx="1" fill="rgba(255,255,255,0.26)"/>
          <text class="v48-val-label" x="${(x + barW / 2 + dx * 0.25).toFixed(1)}" y="${(y - dy - 5).toFixed(1)}" text-anchor="middle">${val.toLocaleString("th-TH")}</text>
          <text class="v48-axis-label" x="${(x + barW / 2 + dx * 0.2).toFixed(1)}" y="${(baseY + 17).toFixed(1)}" text-anchor="middle">${escHtml(shortLabel(d.label, opts.labelLen || 13))}</text>
        </g>
      `;
    });

    return `
      <svg class="v48-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escHtml(opts.aria || "3D Glowing Bar Chart")}">
        <defs>${defs.join("")}</defs>
        ${gridSvg}
        ${floorSvg}
        ${barsSvg}
      </svg>
    `;
  }

  function render3DGlowDonut(segments, opts = {}) {
    const clean = (segments || []).filter((s) => (Number(s.value) || 0) > 0);
    const total = clean.reduce((a, b) => a + Number(b.value), 0);
    const cx = 88, cy = 80, r = 50, strokeW = 19, depth = 9;
    const circ = 2 * Math.PI * r;
    const filterId = uid("v48DonutGlow");

    let backArcs = "";
    let frontArcs = "";
    let offset = 0;

    if (total === 0) {
      backArcs = `<circle cx="${cx}" cy="${cy + depth}" r="${r}" fill="none" stroke="rgba(100,116,139,0.28)" stroke-width="${strokeW}"/>`;
      frontArcs = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="rgba(148,163,184,0.38)" stroke-width="${strokeW}"/>`;
    } else {
      clean.forEach((seg, idx) => {
        const pal = seg.color || PALETTE[idx % PALETTE.length];
        const frac = seg.value / total;
        const len = clean.length === 1 ? circ : Math.max(2, frac * circ - 2.2);
        const dash = `${len.toFixed(2)} ${(Math.max(0, circ - len)).toFixed(2)}`;
        const dashOff = (-offset).toFixed(2);
        const pct = Math.round(frac * 100);
        const unit = opts.unit || "รายการ";

        backArcs += `
          <circle cx="${cx}" cy="${cy + depth}" r="${r}" fill="none"
            stroke="${pal.side}" stroke-width="${strokeW}"
            stroke-dasharray="${dash}" stroke-dashoffset="${dashOff}" opacity="0.90"/>
        `;
        frontArcs += `
          <circle class="v48-donut-arc" style="--seg-glow:${pal.glow}"
            cx="${cx}" cy="${cy}" r="${r}" fill="none"
            stroke="${pal.front}" stroke-width="${strokeW}"
            stroke-dasharray="${dash}" stroke-dashoffset="${dashOff}"
           
            data-v48-tip="1"
            data-v48-label="${escHtml(seg.label)}"
            data-v48-val="${Number(seg.value).toLocaleString("th-TH")} ${escHtml(unit)} (${pct}%)"
            data-v48-sub="${escHtml(opts.centerSub || "ภาพรวมทั้งหมด")}"/>
        `;
        offset += frac * circ;
      });
    }

    const centerVal = opts.centerVal !== undefined ? opts.centerVal : total.toLocaleString("th-TH");
    const centerSub = opts.centerSub || "ทั้งหมด";
    const legendItems = (segments || []).slice(0, 5);

    const legendHtml = legendItems.map((seg, idx) => {
      const pal = seg.color || PALETTE[idx % PALETTE.length];
      const val = Number(seg.value) || 0;
      const pct = total > 0 ? Math.round((val / total) * 100) : 0;
      return `
        <div class="v48-leg-row">
          <span class="v48-leg-left">
            <span class="v48-leg-dot" style="background:${pal.front}; color:${pal.front}"></span>
            <span>${escHtml(seg.label)}</span>
          </span>
          <span class="v48-leg-val">${val.toLocaleString("th-TH")} <small style="opacity:.72">(${pct}%)</small></span>
        </div>
      `;
    }).join("");

    return `
      <div class="v48-donut-wrap">
        <svg class="v48-donut-svg" viewBox="0 0 176 174" role="img" aria-label="${escHtml(opts.aria || "3D Glowing Donut")}">
          <defs>
            
          </defs>
          <ellipse cx="${cx}" cy="${cy + r + depth + 10}" rx="46" ry="7.5" fill="rgba(6, 182, 212, 0.16)"/>
          <g transform="rotate(-90 ${cx} ${cy + depth})">${backArcs}</g>
          <g transform="rotate(-90 ${cx} ${cy})">${frontArcs}</g>
          <circle cx="${cx}" cy="${cy}" r="${r - strokeW / 2 - 4}" fill="none" stroke="rgba(148,163,184,0.20)" stroke-dasharray="3 3"/>
          <text class="v48-donut-center-num" x="${cx}" y="${cy + 3}" text-anchor="middle">${escHtml(centerVal)}</text>
          <text class="v48-donut-center-sub" x="${cx}" y="${cy + 19}" text-anchor="middle">${escHtml(centerSub)}</text>
        </svg>
        <div class="v48-donut-legend">${legendHtml}</div>
      </div>
    `;
  }

  function render3DGlowWave(items, opts = {}) {
    const width = opts.width || 420;
    const height = opts.height || 176;
    const padL = 32, padR = 18, padT = 26, padB = 34;
    const plotW = width - padL - padR;
    const plotH = height - padT - padB;
    const baseY = padT + plotH;

    const list = (items && items.length)
      ? items.slice(0, 8)
      : [{ label: "ยังไม่มีข้อมูล", value: 0 }];

    const maxVal = Math.max(4, ...list.map((d) => Number(d.value) || 0));
    const niceMax = maxVal <= 5 ? Math.ceil(maxVal) : Math.ceil(maxVal / 5) * 5;
    const pal = opts.color || PALETTE[0];
    const gradId = uid("v48WaveFill");
    const lineGrad = uid("v48WaveLine");
    const glowId = uid("v48WaveGlow");

    const pts = list.map((d, i) => {
      const x = list.length === 1
        ? padL + plotW / 2
        : padL + (i / (list.length - 1)) * plotW;
      const y = baseY - ((Number(d.value) || 0) / niceMax) * plotH;
      return { x, y, ...d };
    });

    const linePath = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
    const depthPath = pts.map((p, i) => `${i === 0 ? "M" : "L"}${(p.x + 5).toFixed(1)},${(p.y + 6).toFixed(1)}`).join(" ");
    const areaPath = pts.length > 1
      ? `${linePath} L${pts[pts.length - 1].x.toFixed(1)},${baseY} L${pts[0].x.toFixed(1)},${baseY} Z`
      : "";

    let gridSvg = "";
    for (let i = 0; i <= 3; i++) {
      const val = Math.round((niceMax * i) / 3);
      const y = baseY - (i / 3) * plotH;
      gridSvg += `<line class="v48-grid-line" x1="${padL}" y1="${y.toFixed(1)}" x2="${width - padR}" y2="${y.toFixed(1)}" stroke-width="1"/>`;
      gridSvg += `<text class="v48-axis-label" x="${padL - 6}" y="${(y + 3.5).toFixed(1)}" text-anchor="end">${val}</text>`;
    }

    const dotsSvg = pts.map((p) => `
      <g class="v48-wave-dot"
         data-v48-tip="1"
         data-v48-label="${escHtml(p.label)}"
         data-v48-val="${(Number(p.value) || 0).toLocaleString("th-TH")} ${escHtml(opts.unit || "ครั้ง")}"
         data-v48-sub="${escHtml(p.sub || "")}">
        <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="8.5" fill="${pal.front}" opacity="0.22"/>
        <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4.6" fill="${pal.top}" stroke="${pal.front2}" stroke-width="2"/>
      </g>
      <text class="v48-val-label" x="${p.x.toFixed(1)}" y="${(p.y - 10).toFixed(1)}" text-anchor="middle">${(Number(p.value) || 0).toLocaleString("th-TH")}</text>
      <text class="v48-axis-label" x="${p.x.toFixed(1)}" y="${(baseY + 17).toFixed(1)}" text-anchor="middle">${escHtml(shortLabel(p.label, 9))}</text>
    `).join("");

    return `
      <svg class="v48-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escHtml(opts.aria || "3D Glowing Wave Chart")}">
        <defs>
          <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${pal.front}" stop-opacity="0.44"/>
            <stop offset="100%" stop-color="${pal.front2}" stop-opacity="0.02"/>
          </linearGradient>
          <linearGradient id="${lineGrad}" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="${pal.top}"/>
            <stop offset="50%" stop-color="${pal.front}"/>
            <stop offset="100%" stop-color="${PALETTE[5].front}"/>
          </linearGradient>
          
        </defs>
        ${gridSvg}
        ${areaPath ? `<path d="${areaPath}" fill="url(#${gradId})"/>` : ""}
        ${pts.length > 1 ? `<path d="${depthPath}" fill="none" stroke="${pal.side}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" opacity="0.45"/>` : ""}
        ${pts.length > 1 ? `<path d="${linePath}" fill="none" stroke="url(#${lineGrad})" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>` : ""}
        ${dotsSvg}
      </svg>
    `;
  }

  /* =========================================================
     3. DECK MOUNT HELPER (COLLAPSIBLE & RE-RENDER SAFE)
     ========================================================= */
  function ensureDeck(deckId, mountFn, cfg) {
    let deck = document.getElementById(deckId);
    if (!deck) {
      deck = document.createElement("section");
      deck.id = deckId;
      deck.className = "v48-deck" + (cfg.compact ? " v48-deck-form" : "");
      deck.innerHTML = `
        <div class="v48-deck-head">
          <div class="v48-deck-title-wrap">
            <div class="v48-deck-badge"><i class="fa-solid ${cfg.icon || "fa-cubes"}"></i></div>
            <div>
              <h3 class="v48-deck-title">
                <span class="v48-title-text">${escHtml(cfg.title)}</span>
                <span class="v48-live-pill"><span class="v48-live-dot"></span>LIVE</span>
              </h3>
              <div class="v48-deck-sub">${escHtml(cfg.sub || "")}</div>
            </div>
          </div>
          <button type="button" class="v48-deck-toggle" aria-expanded="true">
            <i class="fa-solid fa-chevron-up"></i><span>ซ่อนกราฟ</span>
          </button>
        </div>
        <div class="v48-deck-grid">
          <div class="v48-chart-card" data-slot="left"></div>
          <div class="v48-chart-card" data-slot="right"></div>
        </div>
      `;
      const btn = deck.querySelector(".v48-deck-toggle");
      btn.addEventListener("click", () => {
        const collapsed = deck.classList.toggle("is-collapsed");
        btn.setAttribute("aria-expanded", String(!collapsed));
        btn.innerHTML = collapsed
          ? '<i class="fa-solid fa-chevron-down"></i><span>แสดงกราฟ</span>'
          : '<i class="fa-solid fa-chevron-up"></i><span>ซ่อนกราฟ</span>';
      });
      mountFn(deck);
    }
    if (cfg.title) {
      const t = deck.querySelector(".v48-title-text");
      if (t) t.textContent = cfg.title;
    }
    if (cfg.sub !== undefined) {
      const s = deck.querySelector(".v48-deck-sub");
      if (s) s.textContent = cfg.sub;
    }
    return deck;
  }

  function fillCard(cardEl, title, icon, meta, bodyHtml) {
    if (!cardEl) return;
    cardEl.innerHTML = `
      <div class="v48-card-head">
        <div class="v48-card-title"><i class="fa-solid ${icon}"></i><span>${escHtml(title)}</span></div>
        <div class="v48-card-meta">${escHtml(meta || "")}</div>
      </div>
      ${bodyHtml}
    `;
  }

  /* =========================================================
     4. PAGE 1: LOGIN SCREEN 3D GLOWING SHOWCASE CHART
     ========================================================= */
  function renderLogin3DChart() {
    const barsWrap = document.querySelector("#login-screen .login-preview-bars");
    if (!barsWrap || barsWrap.querySelector(".v48-login-chart-box")) return;
    const box = document.createElement("div");
    box.className = "v48-login-chart-box";
    box.innerHTML = `
      <div class="v48-login-chart-head">
        <span><i class="fa-solid fa-cube"></i> PM TELEMETRY</span>
        <span>LIVE READY</span>
      </div>
      ${render3DGlowBars([
        { label: "EM1",   value: 92, color: PALETTE[0], sub: "ความพร้อมแผนก EM1" },
        { label: "EM2",   value: 86, color: PALETTE[1], sub: "ความพร้อมแผนก EM2" },
        { label: "Resin", value: 95, color: PALETTE[3], sub: "ความพร้อมแผนก Resin" },
        { label: "WWT",   value: 89, color: PALETTE[2], sub: "ความพร้อมแผนก WWT" }
      ], { width: 320, height: 118, minMax: 100, unit: "%", aria: "Login 3D PM Telemetry" })}
    `;
    barsWrap.prepend(box);
  }

  /* =========================================================
     5. PAGE 2: PM CHECKLIST FORM (#pm-form-page) LIVE 3D CHART
     ========================================================= */
  let formTimer = 0;
  let lastFormChartSig = "";
  function renderForm3DCharts() {
    const page = document.getElementById("pm-form-page");
    if (!page || page.classList.contains("hidden")) return;
    const container = page.querySelector(".page-container");
    if (!container) return;

    const checklistRoot = document.getElementById("checklist-container") || container;
    const total = checklistRoot.querySelectorAll('tr[data-pm-check="1"]:not(.pm-template-hidden-row)').length;
    const okCount = checklistRoot.querySelectorAll('tr[data-pm-check="1"]:not(.pm-template-hidden-row) input.radio-ok:checked').length;
    const noCount = checklistRoot.querySelectorAll('tr[data-pm-check="1"]:not(.pm-template-hidden-row) input.radio-no:checked').length;
    const done = Math.min(total, okCount + noCount);
    const pending = Math.max(0, total - done);

    let noteCount = 0;
    checklistRoot.querySelectorAll('tr[data-pm-check="1"]:not(.pm-template-hidden-row) input.borderless-input, tr[data-pm-check="1"]:not(.pm-template-hidden-row) textarea').forEach((inp) => {
      if (inp.value && inp.value.trim().length > 0) noteCount++;
    });

    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    const equipTitle = document.getElementById("topbarPageTitle")?.textContent?.trim() || "แบบฟอร์ม PM ปัจจุบัน";
    const theme = document.documentElement.dataset.theme || "light";
    const sig = `${equipTitle}|${total}|${okCount}|${noCount}|${noteCount}|${theme}`;
    if (sig === lastFormChartSig && document.getElementById("v48-form-deck")) return;
    lastFormChartSig = sig;
    const deck = ensureDeck("v48-form-deck", (el) => {
      const toolbar = document.getElementById("pm-template-edit-toolbar");
      if (toolbar && toolbar.parentNode === container) {
        toolbar.insertAdjacentElement("afterend", el);
      } else {
        container.prepend(el);
      }
    }, {
      title: "สรุปสถานะฟอร์ม PM แบบเรียลไทม์",
      sub: `${equipTitle} · อัปเดตทันทีเมื่อติ๊ก OK / NO (ไม่ติดไปในเอกสารพิมพ์/PDF)`,
      icon: "fa-chart-column",
      compact: true
    });

    fillCard(
      deck.querySelector('[data-slot="left"]'),
      "สรุปผลการตรวจรายการในฟอร์ม",
      "fa-cubes",
      `ทั้งหมด ${total} ข้อ`,
      render3DGlowBars([
        { label: "ปกติ (OK)",   value: okCount,   color: SEMANTIC.ok },
        { label: "ผิดปกติ (NO)", value: noCount,   color: SEMANTIC.no },
        { label: "รอตรวจ",      value: pending,   color: SEMANTIC.cyan },
        { label: "มี Note",     value: noteCount, color: SEMANTIC.violet }
      ], { width: 420, height: 152, unit: "ข้อ" })
    );

    fillCard(
      deck.querySelector('[data-slot="right"]'),
      "ความคืบหน้าการตรวจฟอร์มนี้",
      "fa-chart-pie",
      `${done}/${total} ข้อ`,
      render3DGlowDonut([
        { label: "ผ่าน (OK)",    value: okCount, color: SEMANTIC.ok },
        { label: "พบปัญหา (NO)", value: noCount, color: SEMANTIC.no },
        { label: "ยังไม่ตรวจ",   value: pending, color: SEMANTIC.slate }
      ], { centerVal: `${pct}%`, centerSub: "ตรวจแล้ว", unit: "ข้อ" })
    );
  }

  function scheduleForm3D(delay = 90) {
    clearTimeout(formTimer);
    formTimer = setTimeout(() => {
      formTimer = 0;
      requestAnimationFrame(renderForm3DCharts);
    }, typeof delay === "number" ? delay : 90);
  }

  /* =========================================================
     6. PAGE 4: RESULT NOTES (#pm-result-note-page) 3D CHARTS
     ========================================================= */
  function renderResultNotes3DCharts() {
    const page = document.getElementById("pm-result-note-page");
    const summary = document.getElementById("resultNoteSummary");
    if (!page || !summary) return;

    const deptCounts = new Map();
    let okNotes = 0, noNotes = 0, neutralNotes = 0;

    page.querySelectorAll(".result-note-dept-section, .result-note-department").forEach((sec) => {
      const heading = sec.querySelector(".result-note-department-head h2, .result-note-department-head h3, .result-note-dept-link")?.textContent?.trim() || "แผนก";
      const cleanName = heading.replace(/\d+\s*รายการ.*$/i, "").trim() || heading;
      const cards = sec.querySelectorAll(".result-note-card");
      if (cards.length) deptCounts.set(cleanName, (deptCounts.get(cleanName) || 0) + cards.length);
    });

    page.querySelectorAll(".result-note-card").forEach((card) => {
      if (card.querySelector(".is-no")) noNotes++;
      else if (card.querySelector(".is-ok")) okNotes++;
      else neutralNotes++;
    });

    // Fallback to live JS data if available
    if (deptCounts.size === 0 && typeof window.collectResultNoteRecords === "function") {
      try {
        const recs = window.collectResultNoteRecords() || [];
        recs.forEach((r) => {
          const d = typeof window.getDeptLabel === "function" ? window.getDeptLabel(r.dept) : (r.dept || "อื่นๆ").toUpperCase();
          deptCounts.set(d, (deptCounts.get(d) || 0) + 1);
        });
      } catch {}
    }

    const barItems = Array.from(deptCounts.entries()).map(([label, value], i) => ({
      label, value, color: PALETTE[i % PALETTE.length]
    }));

    const deck = ensureDeck("v48-resultnote-deck", (el) => {
      summary.insertAdjacentElement("afterend", el);
    }, {
      title: "สรุปบันทึก Result Note",
      sub: "วิเคราะห์จำนวนฟอร์มที่มีบันทึกหมายเหตุแยกตามแผนก และสัดส่วนสถานะ OK / NO",
      icon: "fa-note-sticky"
    });

    fillCard(
      deck.querySelector('[data-slot="left"]'),
      "จำนวนฟอร์มที่มี Result Note แยกตามแผนก",
      "fa-chart-column",
      `${barItems.reduce((a, b) => a + b.value, 0)} ฟอร์ม`,
      render3DGlowBars(barItems, { unit: "ฟอร์ม" })
    );

    fillCard(
      deck.querySelector('[data-slot="right"]'),
      "สัดส่วนผลตรวจในหน้า Result Note",
      "fa-chart-pie",
      `${okNotes + noNotes + neutralNotes} รายการ`,
      render3DGlowDonut([
        { label: "พบจุดผิดปกติ (NO)", value: noNotes, color: SEMANTIC.no },
        { label: "ตรวจผ่าน (OK)",     value: okNotes, color: SEMANTIC.ok },
        { label: "บันทึกทั่วไป",      value: neutralNotes, color: SEMANTIC.violet }
      ], { centerSub: "Result Note", unit: "ฟอร์ม" })
    );
  }

  /* =========================================================
     7. PAGE 5: PM HISTORY (#pm-history-page) 3D CHARTS
     ========================================================= */
  function renderHistory3DCharts() {
    const page = document.getElementById("pm-history-page");
    const summary = document.getElementById("history-summary");
    const rowsEl = document.getElementById("history-rows");
    if (!page || !summary || !rowsEl) return;

    const rows = Array.from(rowsEl.querySelectorAll(".pm-custom-row"));
    let done = 0, partial = 0, zero = 0;
    const deptMap = new Map();

    rows.forEach((row) => {
      if (row.classList.contains("row-done")) done++;
      else if (row.classList.contains("row-partial")) partial++;
      else zero++;

      const txt = row.textContent || "";
      let dept = "อื่นๆ";
      if (/\bEM1\b/i.test(txt)) dept = "EM1";
      else if (/\bEM2\b/i.test(txt)) dept = "EM2";
      else if (/Resin/i.test(txt)) dept = "Resin PD1";
      else if (/\bWWT\b/i.test(txt)) dept = "WWT";
      deptMap.set(dept, (deptMap.get(dept) || 0) + 1);
    });

    const barItems = Array.from(deptMap.entries()).map(([label, value], i) => ({
      label, value, color: PALETTE[i % PALETTE.length]
    }));

    const deck = ensureDeck("v48-history-deck", (el) => {
      summary.insertAdjacentElement("afterend", el);
    }, {
      title: "ภาพรวมประวัติการทำ PM",
      sub: "สรุปปริมาณใบงานประวัติ PM ตามแผนกและสัดส่วนความสมบูรณ์ตามตัวกรองปัจจุบัน",
      icon: "fa-clock-rotate-left"
    });

    fillCard(
      deck.querySelector('[data-slot="left"]'),
      "จำนวนประวัติงาน PM แยกตามแผนก",
      "fa-chart-column",
      `${rows.length} ฟอร์ม`,
      render3DGlowBars(barItems, { unit: "ฟอร์ม" })
    );

    const pctDone = rows.length ? Math.round((done / rows.length) * 100) : 0;
    fillCard(
      deck.querySelector('[data-slot="right"]'),
      "สัดส่วนความสมบูรณ์ประวัติ PM",
      "fa-chart-pie",
      `ครบ ${pctDone}%`,
      render3DGlowDonut([
        { label: "ตรวจครบ 100%", value: done,    color: SEMANTIC.ok },
        { label: "ทำบางส่วน",    value: partial, color: SEMANTIC.cyan },
        { label: "ยังไม่เริ่ม",  value: zero,    color: SEMANTIC.slate }
      ], { centerVal: `${pctDone}%`, centerSub: "ครบสมบูรณ์", unit: "ฟอร์ม" })
    );
  }

  /* =========================================================
     8. PAGE 6: ACTIVITY LOG (#pm-activity-page) 3D CHARTS
     ========================================================= */
  function renderActivity3DCharts() {
    const page = document.getElementById("pm-activity-page");
    const rowsEl = document.getElementById("activity-log-rows");
    if (!page || !rowsEl) return;

    const counts = { ok: 0, no: 0, note: 0, date: 0, uncheck: 0 };
    const userMap = new Map();

    // Prefer full filtered rows if global function exists
    let entries = [];
    if (typeof window.getActivityRows === "function") {
      try { entries = window.getActivityRows() || []; } catch {}
    }

    if (entries.length) {
      entries.forEach((e) => {
        if (counts[e.type] !== undefined) counts[e.type]++;
        const u = (e.userName || e.user || "ผู้ใช้งาน").split("@")[0].trim();
        userMap.set(u, (userMap.get(u) || 0) + 1);
      });
    } else {
      rowsEl.querySelectorAll(".pm-activity-row").forEach((r) => {
        if (r.querySelector(".act-ok")) counts.ok++;
        else if (r.querySelector(".act-no")) counts.no++;
        else if (r.querySelector(".act-note")) counts.note++;
        else if (r.querySelector(".act-date")) counts.date++;
        else if (r.querySelector(".act-uncheck")) counts.uncheck++;
        const u = r.querySelector(".pm-col-user")?.textContent?.trim() || "ผู้ใช้งาน";
        userMap.set(u, (userMap.get(u) || 0) + 1);
      });
    }

    const totalEvents = Object.values(counts).reduce((a, b) => a + b, 0);
    const topUsers = Array.from(userMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([label, value]) => ({ label, value, sub: "จำนวนครั้งที่แก้ไขข้อมูล PM" }));

    const deck = ensureDeck("v48-activity-deck", (el) => {
      const hero = page.querySelector(".progress-dashboard-hero");
      if (hero) hero.insertAdjacentElement("afterend", el);
    }, {
      title: "สถิติกิจกรรมการแก้ไข (Activity Log)",
      sub: "แจกแจงประเภทการบันทึกข้อมูลและผู้ใช้งานที่อัปเดตงาน PM มากที่สุด",
      icon: "fa-user-pen"
    });

    fillCard(
      deck.querySelector('[data-slot="left"]'),
      "ประเภทการแก้ไขข้อมูล PM",
      "fa-chart-column",
      `${totalEvents.toLocaleString("th-TH")} รายการ`,
      render3DGlowBars([
        { label: "ติ๊ก OK",   value: counts.ok,      color: SEMANTIC.ok },
        { label: "ติ๊ก NO",   value: counts.no,      color: SEMANTIC.no },
        { label: "จด Note",   value: counts.note,    color: SEMANTIC.violet },
        { label: "ตั้งวันที่", value: counts.date,    color: SEMANTIC.blue },
        { label: "ยกเลิก",    value: counts.uncheck, color: SEMANTIC.warn }
      ], { unit: "ครั้ง" })
    );

    fillCard(
      deck.querySelector('[data-slot="right"]'),
      "ผู้บันทึกข้อมูลสูงสุด",
      "fa-wave-square",
      `Top ${topUsers.length} ผู้ใช้`,
      render3DGlowWave(topUsers, { color: SEMANTIC.warn, unit: "ครั้ง" })
    );
  }

  /* =========================================================
     9. PAGE 7: NEXT DUE DATE (#pm-next-due-page) 3D CHARTS
     ========================================================= */
  function renderNextDue3DCharts() {
    const page = document.getElementById("pm-next-due-page");
    const summary = document.getElementById("nextdue-summary");
    if (!page || !summary) return;

    // Extract monthly counts from timeline cards
    const timelineCards = Array.from(page.querySelectorAll("#nextdue-timeline-grid .pm-schedule-card"));
    const monthBars = timelineCards.slice(0, 8).map((card, i) => {
      const mLabel = card.querySelector(".pm-schedule-month")?.textContent?.trim() || `เดือน ${i + 1}`;
      const numMatch = (card.querySelector(".pm-schedule-count")?.textContent || "").match(/\d+/);
      const val = numMatch ? parseInt(numMatch[0], 10) : 0;
      let color = PALETTE[i % PALETTE.length];
      if (card.classList.contains("status-overdue") || card.classList.contains("due-overdue") || card.classList.contains("danger")) color = SEMANTIC.no;
      else if (card.classList.contains("status-duenow") || card.classList.contains("status-soon") || card.classList.contains("due-soon") || card.classList.contains("warn")) color = SEMANTIC.warn;
      else if (card.classList.contains("status-ontrack") || card.classList.contains("due-ok") || card.classList.contains("good")) color = SEMANTIC.ok;
      return { label: mLabel, value: val, color };
    });

    // Extract status distribution from rows (matches real getDueStatusInfo badgeClass values)
    let overdue = 0, soon = 0, ok = 0, unset = 0;
    page.querySelectorAll("#nextdue-rows .pm-due-badge").forEach((b) => {
      const cls = b.className;
      if (/overdue|danger/i.test(cls)) overdue++;
      else if (/duenow|soon|warn|this-month/i.test(cls)) soon++;
      else if (/ontrack|ok|future|good|scheduled/i.test(cls)) ok++;
      else unset++;
    });

    const deck = ensureDeck("v48-nextdue-deck", (el) => {
      summary.insertAdjacentElement("afterend", el);
    }, {
      title: "แผนกำหนดการ PM รอบถัดไป",
      sub: "ปริมาณงานที่จะครบกำหนดรายเดือนและสัดส่วนความเร่งด่วนของกำหนดการทั้งหมด",
      icon: "fa-calendar-check"
    });

    fillCard(
      deck.querySelector('[data-slot="left"]'),
      "ปริมาณงาน PM ครบกำหนดรายเดือน",
      "fa-chart-column",
      `${monthBars.length} ช่วงเดือน`,
      render3DGlowBars(monthBars, { unit: "ฟอร์ม", labelLen: 10 })
    );

    fillCard(
      deck.querySelector('[data-slot="right"]'),
      "สัดส่วนสถานะวันครบกำหนด",
      "fa-chart-pie",
      `${overdue + soon + ok + unset} อุปกรณ์`,
      render3DGlowDonut([
        { label: "เกินกำหนด",    value: overdue, color: SEMANTIC.no },
        { label: "ใกล้ครบกำหนด", value: soon,    color: SEMANTIC.warn },
        { label: "ตามกำหนดแผน",  value: ok,      color: SEMANTIC.ok },
        { label: "ยังไม่ตั้งวัน", value: unset,   color: SEMANTIC.slate }
      ], { centerSub: "กำหนดการ", unit: "ฟอร์ม" })
    );
  }

  /* =========================================================
     10. PAGE 8: WORK CENTER (#pm-v23-page — 4 MODES) 3D CHARTS
     ========================================================= */
  function renderWorkCenter3DCharts() {
    const page = document.getElementById("pm-v23-page");
    const summary = document.getElementById("pmV23Summary");
    if (!page || !summary) return;

    const mode = typeof window.pmV23View === "string" ? window.pmV23View : "pending";
    const metaByMode = {
      pending:  { title: "สรุปงาน PM ค้างตรวจ",       icon: "fa-hourglass-half", color: SEMANTIC.warn },
      overdue:  { title: "สรุปงาน PM เกินกำหนด",      icon: "fa-triangle-exclamation", color: SEMANTIC.no },
      abnormal: { title: "สรุปรายการผิดปกติ (NO)",    icon: "fa-screwdriver-wrench", color: SEMANTIC.warn },
      calendar: { title: "ปริมาณงานปฏิทิน PM รายเดือน", icon: "fa-calendar-days", color: SEMANTIC.violet }
    };
    const meta = metaByMode[mode] || metaByMode.pending;

    let barItems = [];
    if (mode === "calendar") {
      const tiles = Array.from(page.querySelectorAll("#pmV23CalendarGrid .pm-v23-month"));
      const monthCounts = new Array(12).fill(0);
      const yr = typeof window.pmV23Year === "number" ? window.pmV23Year : new Date().getFullYear();
      if (typeof window.collectAllEquipmentRecords === "function" && typeof window.pmV23Filters === "function" && typeof window.pmV23Matches === "function") {
        try {
          const flt = window.pmV23Filters();
          const recs = window.collectAllEquipmentRecords().filter((r) => window.pmV23Matches(r, flt));
          recs.forEach((r) => {
            if (!r.pmNextDate) return;
            const parts = String(r.pmNextDate).split("-");
            if (parseInt(parts[0], 10) === yr) {
              const mIdx = parseInt(parts[1], 10) - 1;
              if (mIdx >= 0 && mIdx < 12) monthCounts[mIdx]++;
            }
          });
        } catch {}
      }
      const allBars = tiles.slice(0, 12).map((t, idx) => {
        const name = t.querySelector("span:first-child")?.textContent?.trim() || `M${idx + 1}`;
        const groupBadges = t.querySelectorAll(".pm-calendar-group").length;
        const val = monthCounts[idx] > 0 ? monthCounts[idx] : groupBadges;
        const col = t.classList.contains("past") ? SEMANTIC.no : (t.classList.contains("current") ? SEMANTIC.cyan : PALETTE[idx % PALETTE.length]);
        return {
          label: name,
          value: val,
          color: col,
          sub: groupBadges > 0 ? `${groupBadges} กลุ่มอุปกรณ์ในเดือน${name}` : `ไม่มีรายการในเดือน${name}`
        };
      });
      const nonZero = allBars.filter((x) => x.value > 0);
      barItems = (nonZero.length ? nonZero : allBars).slice(0, 8);
    } else {
      const deptCounts = new Map();
      page.querySelectorAll("#pmV23List .pm-v23-row").forEach((r) => {
        const txt = r.textContent || "";
        let d = "อื่นๆ";
        if (/\bEM1\b/i.test(txt)) d = "EM1";
        else if (/\bEM2\b/i.test(txt)) d = "EM2";
        else if (/Resin/i.test(txt)) d = "Resin PD1";
        else if (/\bWWT\b/i.test(txt)) d = "WWT";
        deptCounts.set(d, (deptCounts.get(d) || 0) + 1);
      });
      barItems = Array.from(deptCounts.entries()).map(([label, value], i) => ({
        label, value, color: PALETTE[i % PALETTE.length]
      }));
    }

    // Read KPI summary cards for Donut segments
    const stats = Array.from(summary.querySelectorAll(".pm-v23-stat")).map((st, idx) => {
      const lbl = st.querySelector(".pm-v23-stat-label")?.textContent?.trim() || `รายการ ${idx + 1}`;
      const numText = st.querySelector("strong, b")?.textContent?.replace(/[^\d]/g, "") || "0";
      const val = parseInt(numText, 10) || 0;
      let col = PALETTE[idx % PALETTE.length];
      if (st.classList.contains("danger")) col = SEMANTIC.no;
      else if (st.classList.contains("warn")) col = SEMANTIC.warn;
      else if (st.classList.contains("good")) col = SEMANTIC.ok;
      return { label: lbl, value: val, color: col };
    });

    const donutSegs = stats.length > 1 ? stats.slice(1) : stats;
    const totalTop = stats[0] ? stats[0].value : barItems.reduce((a, b) => a + b.value, 0);

    const deck = ensureDeck("v48-v23-deck", (el) => {
      summary.insertAdjacentElement("afterend", el);
    }, {
      title: meta.title,
      sub: "วิเคราะห์ข้อมูลเรียลไทม์ตามแผนกและตัวกรองที่เลือกใน Work Center",
      icon: meta.icon
    });

    fillCard(
      deck.querySelector('[data-slot="left"]'),
      mode === "calendar" ? "ปริมาณงานรายเดือนตามปฏิทิน" : "จำนวนรายการแยกตามแผนก",
      "fa-chart-column",
      `${totalTop.toLocaleString("th-TH")} รายการ`,
      render3DGlowBars(barItems, { unit: "รายการ" })
    );

    fillCard(
      deck.querySelector('[data-slot="right"]'),
      "สัดส่วนสถานะสรุป",
      "fa-chart-pie",
      `โหมด ${mode.toUpperCase()}`,
      render3DGlowDonut(donutSegs, { centerVal: totalTop.toLocaleString("th-TH"), centerSub: "รายการรวม", unit: "รายการ" })
    );
  }

  /* =========================================================
     11. PAGE 9: ADMIN USERS (#pm-users-page) 3D CHARTS
     ========================================================= */
  function renderAdminUsers3DCharts() {
    const page = document.getElementById("pm-users-page");
    const tbody = document.getElementById("adm-users-body");
    if (!page || !tbody) return;

    const rows = Array.from(tbody.querySelectorAll("tr")).filter((tr) => !tr.querySelector(".adm-empty"));
    let rAdminMaster = 0, rAdmin = 0, rView = 0, online = 0, offline = 0;

    rows.forEach((tr) => {
      const sel = tr.querySelector("select");
      const roleVal = (sel ? sel.value : tr.textContent).toLowerCase();
      if (roleVal.includes("administrator")) rAdminMaster++;
      else if (roleVal.includes("admin")) rAdmin++;
      else rView++;

      if (tr.querySelector(".adm-badge.online")) online++;
      else offline++;
    });

    const deck = ensureDeck("v48-users-deck", (el) => {
      const hero = page.querySelector(".progress-dashboard-hero");
      if (hero) hero.insertAdjacentElement("afterend", el);
    }, {
      title: "โครงสร้างสิทธิ์ผู้ใช้งานระบบ",
      sub: "สรุปจำนวนบัญชีแยกตามระดับสิทธิ์และสถานะออนไลน์ปัจจุบัน",
      icon: "fa-users-gear"
    });

    fillCard(
      deck.querySelector('[data-slot="left"]'),
      "จำนวนผู้ใช้งานแยกตามสิทธิ์",
      "fa-user-shield",
      `${rows.length} บัญชี`,
      render3DGlowBars([
        { label: "Administrator", value: rAdminMaster, color: SEMANTIC.pink },
        { label: "Admin",         value: rAdmin,       color: SEMANTIC.cyan },
        { label: "View",          value: rView,        color: SEMANTIC.violet }
      ], { unit: "คน", labelLen: 13 })
    );

    fillCard(
      deck.querySelector('[data-slot="right"]'),
      "สถานะการใช้งานออนไลน์",
      "fa-signal",
      `ออนไลน์ ${online} คน`,
      render3DGlowDonut([
        { label: "ออนไลน์ (Online)", value: online,  color: SEMANTIC.ok },
        { label: "ออฟไลน์ (Offline)", value: offline, color: SEMANTIC.slate }
      ], { centerVal: `${online}/${rows.length}`, centerSub: "ออนไลน์", unit: "คน" })
    );
  }

  /* =========================================================
     12. PAGE 10: ADMIN LOGS (#pm-logs-page) 3D CHARTS
     ========================================================= */
  function renderAdminLogs3DCharts() {
    const page = document.getElementById("pm-logs-page");
    const statsWrap = page?.querySelector(".adm-stats");
    if (!page || !statsWrap) return;

    const getNum = (id) => parseInt((document.getElementById(id)?.textContent || "0").replace(/[^\d]/g, ""), 10) || 0;
    const logins = getNum("adm-stat-logins");
    const online = getNum("adm-stat-online");
    const minutes = getNum("adm-stat-minutes");
    const exportsCount = getNum("adm-stat-exports");

    // Aggregate top active users from visible table rows
    const userFreq = new Map();
    page.querySelectorAll("#adm-login-body tr, #adm-export-body tr").forEach((tr) => {
      if (tr.querySelector(".adm-empty")) return;
      const cell = tr.querySelector("td");
      if (!cell) return;
      const name = (cell.childNodes[0]?.textContent || cell.textContent || "").trim().split("\n")[0];
      if (name) userFreq.set(name, (userFreq.get(name) || 0) + 1);
    });
    const topUsers = Array.from(userFreq.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([label, value]) => ({ label, value, sub: "จำนวนรายการใน Log" }));

    const deck = ensureDeck("v48-logs-deck", (el) => {
      statsWrap.insertAdjacentElement("afterend", el);
    }, {
      title: "สถิติการเข้าใช้งานและการส่งออกเอกสาร",
      sub: "ภาพรวม Audit Log ของระบบแบบเรียลไทม์",
      icon: "fa-clipboard-user"
    });

    fillCard(
      deck.querySelector('[data-slot="left"]'),
      "สรุปตัวเลข Audit Log",
      "fa-chart-column",
      `${minutes.toLocaleString("th-TH")} นาทีรวม`,
      render3DGlowBars([
        { label: "เข้าใช้งาน", value: logins,       color: SEMANTIC.cyan },
        { label: "ออนไลน์",   value: online,       color: SEMANTIC.ok },
        { label: "ส่งออก PDF", value: exportsCount, color: SEMANTIC.violet },
        { label: "ชั่วโมงรวม", value: Math.round(minutes / 60), color: SEMANTIC.warn, sub: `${minutes.toLocaleString("th-TH")} นาที` }
      ], { unit: "หน่วย" })
    );

    fillCard(
      deck.querySelector('[data-slot="right"]'),
      "ผู้ใช้งานที่มีกิจกรรมสูงสุด",
      "fa-wave-square",
      `Top ${topUsers.length} บัญชี`,
      render3DGlowWave(topUsers, { color: SEMANTIC.cyan, unit: "รายการ" })
    );
  }

  /* =========================================================
     13. HOOK ALL PAGE RENDERERS & LIVE FORM EVENTS
     ========================================================= */
  function wrapRenderer(fnName, afterFn) {
    const orig = window[fnName];
    if (typeof orig !== "function" || orig.__v48Wrapped) return;
    const wrapped = function (...args) {
      const res = orig.apply(this, args);
      if (res && typeof res.then === "function") {
        res.then(() => setTimeout(afterFn, 40)).catch(() => {});
      } else {
        setTimeout(afterFn, 30);
      }
      return res;
    };
    wrapped.__v48Wrapped = true;
    window[fnName] = wrapped;
  }

  function initHooks() {
    wrapRenderer("renderResultNotes", renderResultNotes3DCharts);
    wrapRenderer("renderPMHistory",   renderHistory3DCharts);
    wrapRenderer("renderActivityLog", renderActivity3DCharts);
    wrapRenderer("renderPMNextDue",   renderNextDue3DCharts);
    wrapRenderer("renderPmV23Page",   renderWorkCenter3DCharts);
    wrapRenderer("renderAdminUsers",  renderAdminUsers3DCharts);
    wrapRenderer("renderAdminLogs",   renderAdminLogs3DCharts);
    wrapRenderer("renderForm",             scheduleForm3D);
    wrapRenderer("showPMForm",             scheduleForm3D);
    wrapRenderer("toggleRadio",            scheduleForm3D);
    wrapRenderer("clearCurrentTankData",   scheduleForm3D);
    wrapRenderer("clearCurrentGroupData",  scheduleForm3D);
    wrapRenderer("loadDbData",             refreshVisiblePageDeck);

    // Live updates on PM checklist radio/note edits
    const formPage = document.getElementById("pm-form-page");
    if (formPage) {
      formPage.addEventListener("change", (e) => {
        if (e.target.matches("input.radio-ok, input.radio-no, input.borderless-input, textarea")) {
          scheduleForm3D(90);
        }
      });
      formPage.addEventListener("input", (e) => {
        if (e.target.matches("input.borderless-input, textarea")) {
          scheduleForm3D(300);
        }
      });
    }

    // Re-render current active page deck on theme toggle or sidebar jump
    document.addEventListener("click", (e) => {
      if (e.target.closest?.(".theme-toggle, #sidebar .sidebar-link")) {
        setTimeout(refreshVisiblePageDeck, 80);
      }
    });
  }

  function refreshVisiblePageDeck() {
    renderLogin3DChart();
    const checks = [
      ["pm-form-page",        renderForm3DCharts],
      ["pm-result-note-page", renderResultNotes3DCharts],
      ["pm-history-page",     renderHistory3DCharts],
      ["pm-activity-page",    renderActivity3DCharts],
      ["pm-next-due-page",    renderNextDue3DCharts],
      ["pm-v23-page",         renderWorkCenter3DCharts],
      ["pm-users-page",       renderAdminUsers3DCharts],
      ["pm-logs-page",        renderAdminLogs3DCharts]
    ];
    for (const [id, fn] of checks) {
      const el = document.getElementById(id);
      if (el && !el.classList.contains("hidden")) {
        try { fn(); } catch {}
      }
    }
  }

  window.addEventListener("DOMContentLoaded", () => {
    setTimeout(() => {
      ensureTooltip();
      renderLogin3DChart();
      initHooks();
      refreshVisiblePageDeck();
    }, 90);
  });
})();
