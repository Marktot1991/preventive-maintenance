/* ==========================================================================
   PM Dashboard V45-v2 — Smooth 60fps Interactive Flair & Command Center
   - Global Command Palette (Ctrl+K) across all pages, forms & quick actions
   - Topbar Live Network Status Pill + Shift Clock (High-contrast on dark nav)
   - GPU-composited Scroll Progress Bar (scaleX) + Back-to-Top Floating Button
   - Active Filter Glow (zero layout thrash)
   - 100% Form Completion Micro-Confetti + Click-to-Copy FL
   ========================================================================== */
(function () {
  "use strict";

  const prefersReducedMotion = () =>
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (typeof window.showPmToast !== "function") {
    window.showPmToast = function (message, type = "info", duration = 3200) {
      let stack = document.getElementById("v45ToastStack");
      if (!stack) {
        stack = document.createElement("div");
        stack.id = "v45ToastStack";
        stack.setAttribute("role", "status");
        stack.setAttribute("aria-live", "polite");
        document.body.appendChild(stack);
      }
      const icons = {
        success: "fa-circle-check",
        error: "fa-circle-exclamation",
        warn: "fa-triangle-exclamation",
        info: "fa-circle-info",
      };
      const toast = document.createElement("div");
      toast.className = `v45-toast is-${type}`;
      toast.innerHTML = `<i class="fa-solid ${icons[type] || icons.info}" aria-hidden="true"></i>`;
      const span = document.createElement("span");
      span.textContent = String(message ?? "");
      toast.appendChild(span);
      stack.appendChild(toast);
      requestAnimationFrame(() => toast.classList.add("is-visible"));
      const close = () => {
        toast.classList.remove("is-visible");
        setTimeout(() => toast.remove(), 220);
      };
      const timer = setTimeout(close, duration);
      toast.addEventListener("click", () => { clearTimeout(timer); close(); });
    };
  }

  /* 1. Topbar Tools: Command Trigger + Network Status + Live Shift Clock */
  function initTopbarTools(openCmdPalette) {
    const topbar = document.querySelector(".app-topbar");
    if (!topbar || document.getElementById("v45TopbarTools")) return;

    const wrap = document.createElement("div");
    wrap.id = "v45TopbarTools";
    wrap.className = "v45-topbar-tools";
    wrap.innerHTML = `
      <button type="button" class="v45-cmd-trigger" id="v45CmdBtn" title="เปิด Command Palette ค้นหาหน้าและฟอร์มด่วน (Ctrl+K)">
        <i class="fa-solid fa-magnifying-glass"></i>
        <span>ค้นหาด่วน</span>
        <kbd>Ctrl+K</kbd>
      </button>
      <span class="v45-net-pill" id="v45NetPill" title="สถานะการเชื่อมต่อเครือข่าย">
        <span class="v45-net-dot" aria-hidden="true"></span>
        <span id="v45NetText">Online</span>
      </span>
      <span class="v45-clock-pill" id="v45ClockPill" title="เวลาปัจจุบัน">
        <i class="fa-regular fa-clock" aria-hidden="true"></i>
        <span id="v45ClockText">--:--:--</span>
      </span>
    `;
    topbar.appendChild(wrap);

    document.getElementById("v45CmdBtn").addEventListener("click", openCmdPalette);

    const netPill = document.getElementById("v45NetPill");
    const netText = document.getElementById("v45NetText");
    function syncNetwork(notify) {
      const online = navigator.onLine !== false;
      netPill.classList.toggle("is-offline", !online);
      netText.textContent = online ? "Online" : "Offline";
      if (notify) {
        window.showPmToast(
          online ? "เชื่อมต่อเครือข่ายกลับมาแล้ว พร้อมบันทึกข้อมูล" : "สัญญาณเน็ตขาดหาย — ระวังข้อมูลที่แก้ไขจะยังไม่ถูกส่งขึ้นเซิร์ฟเวอร์",
          online ? "success" : "warn",
          online ? 3000 : 6000
        );
      }
    }
    syncNetwork(false);
    window.addEventListener("online", () => syncNetwork(true));
    window.addEventListener("offline", () => syncNetwork(true));

    const clockText = document.getElementById("v45ClockText");
    let lastTimeStr = "";
    function tickClock() {
      if (document.hidden) return;
      const now = new Date();
      const str = now.toLocaleTimeString("th-TH", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      });
      if (str !== lastTimeStr) {
        lastTimeStr = str;
        clockText.textContent = str;
      }
    }
    tickClock();
    setInterval(tickClock, 1000);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) tickClock(); });
  }

  /* 2. Global Command Palette Modal (Ctrl+K) */
  function initCommandPalette() {
    const backdrop = document.createElement("div");
    backdrop.id = "v45CmdBackdrop";
    backdrop.setAttribute("role", "dialog");
    backdrop.setAttribute("aria-modal", "true");
    backdrop.setAttribute("aria-label", "Command Palette ค้นหาหน้าและฟอร์ม PM");
    backdrop.innerHTML = `
      <div class="v45-cmd-modal">
        <div class="v45-cmd-head">
          <i class="fa-solid fa-wand-magic-sparkles" aria-hidden="true"></i>
          <input id="v45CmdInput" type="text" autocomplete="off" placeholder="พิมพ์ชื่อหน้า, รหัสอุปกรณ์ (เช่น T5110) หรือคำสั่ง...">
          <span class="v45-cmd-esc">ESC</span>
        </div>
        <div id="v45CmdList" role="listbox"></div>
      </div>
    `;
    document.body.appendChild(backdrop);

    const input = document.getElementById("v45CmdInput");
    const list = document.getElementById("v45CmdList");
    let currentItems = [];
    let activeIdx = 0;

    function buildBaseCommands() {
      const cmds = [
        { title: "PM Progress Dashboard", sub: "สรุปความคืบหน้า PM แยกแผนกและกราฟแนวโน้ม", tag: "หน้า", icon: "fa-chart-column", run: () => typeof showPMProgress === "function" && showPMProgress() },
        { title: "PM Pending / งานค้างตรวจ", sub: "รายการฟอร์มที่ยังไม่เสร็จสิ้นใน Work Center", tag: "Work Center", icon: "fa-list-check", run: () => typeof showPmV23Page === "function" && showPmV23Page("pending") },
        { title: "Abnormal / รายการผิดปกติ (NO)", sub: "รวมจุดที่ตรวจพบ NO ทั้งโรงงาน", tag: "Work Center", icon: "fa-triangle-exclamation", run: () => typeof showPmV23Page === "function" && showPmV23Page("abnormal") },
        { title: "PM Calendar / ปฏิทินรอบตรวจ", sub: "ตารางรอบ PM รายเดือนทั้งปี", tag: "Work Center", icon: "fa-calendar-days", run: () => typeof showPmV23Page === "function" && showPmV23Page("calendar") },
        { title: "PM Result Notes / หมายเหตุผลตรวจ", sub: "ดูหมายเหตุที่บันทึกไว้แยกตามแผนก", tag: "หน้า", icon: "fa-note-sticky", run: () => typeof showResultNotes === "function" && showResultNotes("all") },
        { title: "PM History / ประวัติและ Snapshot", sub: "ดูประวัติการทำ PM และบันทึก Snapshot", tag: "หน้า", icon: "fa-clock-rotate-left", run: () => typeof showPMHistory === "function" && showPMHistory() },
        { title: "PM Next Due Date", sub: "ตรวจสอบวันครบกำหนดรอบถัดไป", tag: "หน้า", icon: "fa-calendar-check", run: () => typeof showPMNextDue === "function" && showPMNextDue() },
        { title: "Activity Log", sub: "ประวัติการแก้ไขข้อมูลล่าสุด", tag: "หน้า", icon: "fa-user-pen", run: () => typeof showPMActivityLog === "function" && showPMActivityLog() },
        { title: "สลับโหมดสว่าง / โหมดมืด", sub: "เปลี่ยนธีมสีหน้าจอทันที", tag: "คำสั่ง", icon: "fa-circle-half-stroke", run: () => typeof toggleTheme === "function" && toggleTheme() },
        { title: "ส่งออก PDF กรุ๊ปปัจจุบัน", sub: "พิมพ์ A4 / Export PDF ฟอร์มที่เปิดอยู่", tag: "คำสั่ง", icon: "fa-file-pdf", run: () => typeof exportCurrentGroupPDF === "function" && exportCurrentGroupPDF() },
      ];
      if (typeof isAdministrator === "function" && isAdministrator()) {
        cmds.push(
          { title: "จัดการแผนกและสร้างฟอร์ม PM (Catalog)", sub: "เพิ่ม/แก้ไขแผนก กลุ่มฟอร์ม และไอคอน", tag: "Admin", icon: "fa-folder-plus", run: () => typeof openPmCatalog === "function" && openPmCatalog() },
          { title: "จัดการผู้ใช้ (Admin Users)", sub: "เพิ่ม/ปรับสิทธิ์บัญชีผู้ใช้งาน", tag: "Admin", icon: "fa-users-gear", run: () => typeof showAdminUsers === "function" && showAdminUsers() },
          { title: "Login & Export Log", sub: "ตรวจสอบประวัติเข้าใช้งานและการส่งออก PDF", tag: "Admin", icon: "fa-clipboard-user", run: () => typeof showAdminLogs === "function" && showAdminLogs() }
        );
      }
      return cmds;
    }

    function renderItems(query) {
      const q = (query || "").trim().toLowerCase();
      const base = buildBaseCommands().filter(
        (c) => !q || `${c.title} ${c.sub} ${c.tag}`.toLowerCase().includes(q)
      );

      let forms = [];
      if (typeof getPmQuickFindIndex === "function") {
        const allForms = getPmQuickFindIndex() || [];
        const matched = q ? allForms.filter((r) => r.hay.includes(q)) : allForms.slice(0, 6);
        forms = matched.slice(0, 18).map((r) => ({
          title: r.label,
          sub: `${typeof getDeptLabel === "function" ? getDeptLabel(r.dept) : r.dept} · ${r.group}${r.subtitle && r.subtitle !== r.label ? " · " + r.subtitle : ""}`,
          tag: "ฟอร์ม PM",
          icon: "fa-clipboard-list",
          run: () => {
            if (typeof openEquipmentForm === "function") openEquipmentForm(r.dept, r.type, r.tank);
          },
        }));
      }

      currentItems = [...base, ...forms];
      activeIdx = 0;
      list.replaceChildren();

      if (!currentItems.length) {
        const empty = document.createElement("div");
        empty.className = "v45-cmd-empty";
        empty.textContent = "ไม่พบหน้า คำสั่ง หรือฟอร์มอุปกรณ์ที่ตรงกับคำค้น";
        list.appendChild(empty);
        return;
      }

      const frag = document.createDocumentFragment();
      currentItems.forEach((item, idx) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "v45-cmd-item" + (idx === 0 ? " is-active" : "");
        btn.setAttribute("role", "option");
        btn.innerHTML = `<i class="fa-solid ${item.icon}" aria-hidden="true"></i>`;
        const meta = document.createElement("span");
        meta.className = "v45-cmd-meta";
        const strong = document.createElement("strong");
        strong.textContent = item.title;
        const small = document.createElement("small");
        small.textContent = item.sub;
        meta.append(strong, small);
        const tag = document.createElement("span");
        tag.className = "v45-cmd-tag";
        tag.textContent = item.tag;
        btn.append(meta, tag);
        btn.addEventListener("mouseenter", () => setActive(idx));
        btn.addEventListener("click", () => {
          closePalette();
          item.run();
        });
        frag.appendChild(btn);
      });
      list.appendChild(frag);
    }

    function setActive(idx) {
      if (!currentItems.length) return;
      activeIdx = (idx + currentItems.length) % currentItems.length;
      const nodes = list.querySelectorAll(".v45-cmd-item");
      nodes.forEach((n, i) => n.classList.toggle("is-active", i === activeIdx));
      nodes[activeIdx]?.scrollIntoView({ block: "nearest" });
    }

    function openPalette() {
      const app = document.getElementById("app-container");
      if (!app || app.classList.contains("hidden")) return;
      input.value = "";
      renderItems("");
      backdrop.classList.add("is-open");
      requestAnimationFrame(() => input.focus());
    }

    function closePalette() {
      backdrop.classList.remove("is-open");
    }

    input.addEventListener("input", () => renderItems(input.value));
    input.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") { e.preventDefault(); setActive(activeIdx + 1); }
      else if (e.key === "ArrowUp") { e.preventDefault(); setActive(activeIdx - 1); }
      else if (e.key === "Enter" && currentItems[activeIdx]) {
        e.preventDefault();
        const chosen = currentItems[activeIdx];
        closePalette();
        chosen.run();
      } else if (e.key === "Escape") {
        e.preventDefault();
        closePalette();
      }
    });

    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) closePalette();
    });

    window.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        const app = document.getElementById("app-container");
        if (app && !app.classList.contains("hidden")) {
          e.preventDefault();
          e.stopImmediatePropagation();
          if (backdrop.classList.contains("is-open")) closePalette();
          else openPalette();
        }
      }
    }, true);

    return openPalette;
  }

  /* 3. GPU-Only Scroll Progress Bar (transform: scaleX) + Back-to-Top Button */
  function initScrollEnhancements() {
    const bar = document.createElement("div");
    bar.id = "v45ScrollBar";
    bar.innerHTML = "<i></i>";
    document.body.appendChild(bar);
    const fill = bar.firstElementChild;

    const btn = document.createElement("button");
    btn.id = "v45BackToTop";
    btn.type = "button";
    btn.title = "เลื่อนขึ้นด้านบนสุด";
    btn.setAttribute("aria-label", "เลื่อนขึ้นด้านบนสุด");
    btn.innerHTML = '<i class="fa-solid fa-chevron-up"></i>';
    document.body.appendChild(btn);

    btn.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
    });

    const appEl = document.getElementById("app-container");
    const doc = document.documentElement;
    let raf = null;
    let btnShown = false;
    let cachedMax = 0;
    let lastMaxAt = 0;

    function onScroll() {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = null;
        const appHidden = appEl ? appEl.classList.contains("hidden") : false;
        const now = performance.now();
        if (now - lastMaxAt > 350 || cachedMax === 0) {
          cachedMax = Math.max(0, doc.scrollHeight - window.innerHeight);
          lastMaxAt = now;
        }
        const y = window.scrollY || doc.scrollTop || 0;
        const ratio = cachedMax > 40 && !appHidden ? Math.min(1, y / cachedMax) : 0;
        fill.style.transform = `scaleX(${ratio.toFixed(4)})`;
        const shouldShow = !appHidden && y > 280;
        if (shouldShow !== btnShown) {
          btnShown = shouldShow;
          btn.classList.toggle("is-visible", shouldShow);
        }
      });
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", () => { cachedMax = 0; onScroll(); }, { passive: true });
  }

  /* 4. Lightweight Active Filter Glow (Zero MutationObserver / Zero Reflow) */
  function initFilterGlow() {
    const filterSelector = "select[id*='Filter'], select[id^='pmV23'], select[id^='admLog'], input[id*='Search'], input[id^='pmV23Search']";
    function syncFilterState(el) {
      if (!el) return;
      const val = String(el.value || "").trim();
      const active = val !== "" && val !== "all";
      el.classList.toggle("v45-filter-active", active);
    }
    document.querySelectorAll(filterSelector).forEach(syncFilterState);
    document.addEventListener("input", (e) => { if (e.target.matches?.(filterSelector)) syncFilterState(e.target); });
    document.addEventListener("change", (e) => { if (e.target.matches?.(filterSelector)) syncFilterState(e.target); });
  }

  /* 5. 100% Completion Micro-Confetti + Click-to-Copy FL */
  window.v45CelebrateCompletion = function (anchorEl) {
    window.showPmToast("ตรวจครบ 100% แล้ว! เยี่ยมมาก", "success", 3200);
    if (prefersReducedMotion() || !anchorEl) return;
    const rect = anchorEl.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + 8;
    const colors = ["#08b7a8", "#10b981", "#3b82f6", "#f59e0b", "#ec4899"];
    for (let i = 0; i < 18; i++) {
      const dot = document.createElement("span");
      dot.className = "v45-confetti-dot";
      dot.style.left = `${cx}px`;
      dot.style.top = `${cy}px`;
      dot.style.background = colors[i % colors.length];
      document.body.appendChild(dot);
      const angle = (Math.PI * 2 * i) / 18 + (Math.random() - 0.5) * 0.35;
      const dist = 48 + Math.random() * 54;
      const dx = Math.cos(angle) * dist;
      const dy = Math.sin(angle) * dist - 32;
      const rot = (Math.random() - 0.5) * 300;
      dot.animate(
        [
          { transform: "translate(0, 0) scale(1) rotate(0deg)", opacity: 1 },
          { transform: `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(0.4) rotate(${rot.toFixed(0)}deg)`, opacity: 0 }
        ],
        { duration: 680 + Math.random() * 200, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "forwards" }
      ).onfinish = () => dot.remove();
    }
  };

  function initClickToCopy() {
    const fl = document.getElementById("fl-display");
    if (fl) {
      fl.classList.add("v45-copyable");
      fl.title = "คลิกเพื่อคัดลอก Functional Location";
      fl.addEventListener("click", () => {
        const text = (fl.textContent || "").replace(/^Functional Location\s*:\s*/i, "").trim();
        if (!text) return;
        navigator.clipboard?.writeText(text).then(() => {
          window.showPmToast(`คัดลอก FL: ${text}`, "info", 2200);
        }).catch(() => {});
      });
    }
  }


  /* 6. Login Screen Interactive Particle Network & Micro-FX (Auto-Pauses When Logged In) */
  function initLoginScreenEffects() {
    const loginScreen = document.getElementById("login-screen");
    const loginCard = document.getElementById("login-container");
    if (!loginScreen) return;

    // Ambient drifting aura orbs (unaffected by legacy ::before/::after resets)
    if (!loginScreen.querySelector(".v45-login-orbs")) {
      const orbs = document.createElement("div");
      orbs.className = "v45-login-orbs";
      orbs.setAttribute("aria-hidden", "true");
      orbs.innerHTML = '<span class="v45-login-orb orb-a"></span><span class="v45-login-orb orb-b"></span>';
      loginScreen.prepend(orbs);
    }

    // Blueprint dot grid layer
    if (!loginScreen.querySelector(".v45-login-grid-bg")) {
      const grid = document.createElement("div");
      grid.className = "v45-login-grid-bg";
      grid.setAttribute("aria-hidden", "true");
      loginScreen.prepend(grid);
    }

    // Animated gradient accent rail on top of Login Card
    if (loginCard && !loginCard.querySelector(".v45-card-accent-rail")) {
      const rail = document.createElement("div");
      rail.className = "v45-card-accent-rail";
      rail.setAttribute("aria-hidden", "true");
      loginCard.prepend(rail);
    }

    // Typing pulse feedback on SECURE ACCESS badge
    const securePill = loginScreen.querySelector(".login-secure-pill");
    if (securePill) {
      let pulseTimer = null;
      ["username", "password"].forEach((id) => {
        const inp = document.getElementById(id);
        if (!inp) return;
        inp.addEventListener("input", () => {
          securePill.classList.add("v45-typing-pulse");
          clearTimeout(pulseTimer);
          pulseTimer = setTimeout(() => securePill.classList.remove("v45-typing-pulse"), 420);
        });
      });
    }

    // Crisp horizontal shake on Login Card when error banner appears
    const errEl = document.getElementById("login-error");
    if (errEl && loginCard && !prefersReducedMotion()) {
      const errObs = new MutationObserver(() => {
        if (errEl.style.display && errEl.style.display !== "none" && errEl.textContent.trim()) {
          loginCard.classList.remove("v45-shake");
          requestAnimationFrame(() => loginCard.classList.add("v45-shake"));
        }
      });
      errObs.observe(errEl, { attributes: true, childList: true, characterData: true, subtree: true });
      loginCard.addEventListener("animationend", (e) => {
        if (e.animationName === "v45ErrorShake") loginCard.classList.remove("v45-shake");
      });
    }

    // Interactive Tech Constellation Canvas (zero work when reduced-motion or after login)
    if (prefersReducedMotion()) return;

    const canvas = document.createElement("canvas");
    canvas.id = "v45LoginCanvas";
    canvas.setAttribute("aria-hidden", "true");
    loginScreen.prepend(canvas);

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let particles = [];
    let rafId = null;
    const pointer = { x: -9999, y: -9999, active: false };

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const targetCount = width < 760 ? 22 : 44;
      if (particles.length !== targetCount) {
        particles = Array.from({ length: targetCount }, () => ({
          x: Math.random() * width,
          y: Math.random() * height,
          vx: (Math.random() - 0.5) * 0.48,
          vy: (Math.random() - 0.5) * 0.48,
          r: 2.0 + Math.random() * 2.0,
          hue: Math.random() > 0.42 ? "teal" : "blue",
        }));
      }
    }

    function isLoginActive() {
      return !document.hidden && !loginScreen.classList.contains("hidden");
    }

    function drawFrame() {
      if (!isLoginActive()) {
        rafId = null;
        return;
      }
      const dark = document.documentElement.getAttribute("data-theme") === "dark";
      ctx.clearRect(0, 0, width, height);

      // Soft cursor aurora on canvas (higher contrast in light mode so it stands out on pastel bg)
      if (pointer.active) {
        const radius = dark ? 175 : 210;
        const g = ctx.createRadialGradient(pointer.x, pointer.y, 0, pointer.x, pointer.y, radius);
        if (dark) {
          g.addColorStop(0, "rgba(20, 212, 195, 0.14)");
          g.addColorStop(1, "rgba(8, 183, 168, 0)");
        } else {
          g.addColorStop(0, "rgba(8, 183, 168, 0.24)");
          g.addColorStop(0.5, "rgba(59, 130, 246, 0.11)");
          g.addColorStop(1, "rgba(59, 130, 246, 0)");
        }
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(pointer.x, pointer.y, radius, 0, Math.PI * 2);
        ctx.fill();
      }

      const maxDist = width < 760 ? 115 : (dark ? 145 : 165);
      const mouseDist = dark ? 160 : 195;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < -20) p.x = width + 20;
        else if (p.x > width + 20) p.x = -20;
        if (p.y < -20) p.y = height + 20;
        else if (p.y > height + 20) p.y = -20;

        // Cursor-to-node interactive connection lines
        if (pointer.active) {
          const dxm = pointer.x - p.x;
          const dym = pointer.y - p.y;
          const dm = Math.hypot(dxm, dym);
          if (dm < mouseDist && dm > 10) {
            const alpha = (1 - dm / mouseDist) * (dark ? 0.36 : 0.62);
            ctx.strokeStyle = dark
              ? `rgba(94, 234, 212, ${alpha.toFixed(3)})`
              : `rgba(6, 132, 152, ${alpha.toFixed(3)})`;
            ctx.lineWidth = dark ? 1.05 : 1.5;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(pointer.x, pointer.y);
            ctx.stroke();
          }
        }

        // Connect nearby nodes
        for (let j = i + 1; j < particles.length; j++) {
          const q = particles[j];
          const dx = p.x - q.x;
          const dy = p.y - q.y;
          const d = Math.hypot(dx, dy);
          if (d < maxDist) {
            const alpha = (1 - d / maxDist) * (dark ? 0.22 : 0.42);
            ctx.strokeStyle = dark
              ? `rgba(56, 189, 248, ${alpha.toFixed(3)})`
              : `rgba(14, 116, 144, ${alpha.toFixed(3)})`;
            ctx.lineWidth = dark ? 0.9 : 1.25;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(q.x, q.y);
            ctx.stroke();
          }
        }

        // Subtle outer halo in light mode so nodes read clearly against bright pastel bg
        if (!dark) {
          ctx.fillStyle = p.hue === "teal"
            ? "rgba(8, 183, 168, 0.20)"
            : "rgba(37, 99, 235, 0.18)";
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * 2.2, 0, Math.PI * 2);
          ctx.fill();
        }

        // Draw crisp node dot
        ctx.fillStyle = p.hue === "teal"
          ? (dark ? "rgba(94, 234, 212, 0.66)" : "rgba(13, 148, 136, 0.82)")
          : (dark ? "rgba(96, 165, 250, 0.62)" : "rgba(37, 99, 235, 0.76)");
        ctx.beginPath();
        ctx.arc(p.x, p.y, dark ? p.r * 0.9 : p.r * 1.08, 0, Math.PI * 2);
        ctx.fill();
      }

      rafId = requestAnimationFrame(drawFrame);
    }

    function syncAnimationState() {
      if (isLoginActive()) {
        if (!rafId) {
          resize();
          rafId = requestAnimationFrame(drawFrame);
        }
      } else if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    }

    loginScreen.addEventListener("mousemove", (e) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;
    }, { passive: true });
    loginScreen.addEventListener("mouseleave", () => {
      pointer.active = false;
    });
    window.addEventListener("resize", () => { if (isLoginActive()) resize(); }, { passive: true });
    document.addEventListener("visibilitychange", syncAnimationState);

    const visObs = new MutationObserver(syncAnimationState);
    visObs.observe(loginScreen, { attributes: true, attributeFilter: ["class"] });

    syncAnimationState();
  }


  /* 7. Sidebar Silky Spring Hover Glider, Brand Accent Rail & Collapsed Tooltip (60-120fps) */
  function initSidebarFlair() {
    const sidebar = document.getElementById("sidebar");
    const scrollBox = sidebar?.querySelector(".sidebar-scroll");
    const brand = sidebar?.querySelector(".sidebar-brand");
    if (!sidebar || !scrollBox) return;

    // Animated neon accent rail along bottom of sidebar brand header
    if (brand && !brand.querySelector(".v45-sb-brand-rail")) {
      const rail = document.createElement("div");
      rail.className = "v45-sb-brand-rail";
      rail.setAttribute("aria-hidden", "true");
      brand.appendChild(rail);
    }

    const isCoarse = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
    const itemSelector = ".pm-dept-toggle, .sidebar-link, .pm-side-form-option, .result-note-dept-link, .result-note-side-group-toggle, .result-note-side-form-option";

    // A) Velocity-continuous rAF Spring Glider with nested scroll clipping & zero layout thrash
    if (!prefersReducedMotion() && !isCoarse) {
      let glider = document.getElementById("v45SbGlider");
      if (!glider) {
        glider = document.createElement("div");
        glider.id = "v45SbGlider";
        glider.setAttribute("aria-hidden", "true");
        scrollBox.prepend(glider);
      }
      sidebar.classList.add("v45-glider-ready");

      let activeTarget = null;
      let visible = false;
      let rafId = null;
      let lastTs = 0;

      const cur = { x: 0, y: 0, w: 0, h: 0 };
      const dst = { x: 0, y: 0, w: 0, h: 0 };
      let paintedW = -1;
      let paintedH = -1;
      let lastClip = "";

      function computeTargetBox(el) {
        if (
          !el ||
          !el.isConnected ||
          document.body.classList.contains("sidebar-collapsed") ||
          document.body.classList.contains("pm-order-mode")
        ) {
          return null;
        }
        const scrollRect = scrollBox.getBoundingClientRect();
        const elRect = el.getBoundingClientRect();
        if (!elRect.width || !elRect.height) return null;

        // Check if inside a nested scrollable list (.pm-side-form-list / .result-note-side-form-buttons)
        const innerScroller = el.closest?.(".pm-side-form-list, .result-note-side-form-buttons");
        let clipTop = 0;
        let clipBottom = 0;
        if (innerScroller) {
          const sr = innerScroller.getBoundingClientRect();
          if (elRect.bottom <= sr.top + 2 || elRect.top >= sr.bottom - 2) {
            return null;
          }
          clipTop = Math.max(0, sr.top - elRect.top);
          clipBottom = Math.max(0, elRect.bottom - sr.bottom);
        }

        return {
          x: elRect.left - scrollRect.left,
          y: elRect.top - scrollRect.top + scrollBox.scrollTop,
          w: elRect.width,
          h: elRect.height,
          clipTop,
          clipBottom,
        };
      }

      function applyGlider(boxClipTop, boxClipBottom) {
        const rw = Math.round(cur.w * 2) / 2;
        const rh = Math.round(cur.h * 2) / 2;
        if (rw !== paintedW) {
          glider.style.width = `${rw}px`;
          paintedW = rw;
        }
        if (rh !== paintedH) {
          glider.style.height = `${rh}px`;
          paintedH = rh;
        }
        glider.style.transform = `translate3d(${cur.x.toFixed(2)}px, ${cur.y.toFixed(2)}px, 0)`;

        const clipVal = (boxClipTop > 0.5 || boxClipBottom > 0.5)
          ? `inset(${boxClipTop.toFixed(1)}px 0 ${boxClipBottom.toFixed(1)}px 0 round 9px)`
          : "none";
        if (clipVal !== lastClip) {
          glider.style.clipPath = clipVal;
          lastClip = clipVal;
        }
      }

      function hideGlider() {
        activeTarget = null;
        visible = false;
        glider.classList.remove("is-visible");
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
      }

      function step(ts) {
        if (!visible || !activeTarget) {
          rafId = null;
          return;
        }
        const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
        lastTs = ts;

        const box = computeTargetBox(activeTarget);
        if (!box) {
          hideGlider();
          return;
        }
        dst.x = box.x;
        dst.y = box.y;
        dst.w = box.w;
        dst.h = box.h;

        // Smooth frame-rate-independent exponential glide (silky at 60Hz, 120Hz, 144Hz)
        const ease = 1 - Math.exp(-24 * dt);
        cur.x += (dst.x - cur.x) * ease;
        cur.y += (dst.y - cur.y) * ease;
        cur.w += (dst.w - cur.w) * ease;
        cur.h += (dst.h - cur.h) * ease;

        const done =
          Math.abs(dst.x - cur.x) < 0.15 &&
          Math.abs(dst.y - cur.y) < 0.15 &&
          Math.abs(dst.w - cur.w) < 0.15 &&
          Math.abs(dst.h - cur.h) < 0.15;

        if (done) {
          cur.x = dst.x;
          cur.y = dst.y;
          cur.w = dst.w;
          cur.h = dst.h;
          applyGlider(box.clipTop, box.clipBottom);
          rafId = null;
          return;
        }

        applyGlider(box.clipTop, box.clipBottom);
        rafId = requestAnimationFrame(step);
      }

      function focusGliderOn(el) {
        const box = computeTargetBox(el);
        if (!box) {
          hideGlider();
          return;
        }
        activeTarget = el;
        dst.x = box.x;
        dst.y = box.y;
        dst.w = box.w;
        dst.h = box.h;

        // If previously hidden, snap immediately into place & fade in (no flying from stale coords)
        if (!visible) {
          cur.x = dst.x;
          cur.y = dst.y;
          cur.w = dst.w;
          cur.h = dst.h;
          applyGlider(box.clipTop, box.clipBottom);
          visible = true;
          glider.classList.add("is-visible");
          return;
        }

        if (!rafId) {
          lastTs = 0;
          rafId = requestAnimationFrame(step);
        }
      }

      scrollBox.addEventListener("pointerover", (e) => {
        const target = e.target.closest?.(itemSelector);
        if (!target || target === activeTarget) return;
        if (target.classList.contains("sidebar-action-danger")) {
          hideGlider();
          return;
        }
        focusGliderOn(target);
      }, { passive: true });

      scrollBox.addEventListener("pointerleave", hideGlider);

      // Capture-phase scroll tracks BOTH .sidebar-scroll AND nested .pm-side-form-list (rAF-throttled)
      let sbScrollRaf = 0;
      scrollBox.addEventListener("scroll", () => {
        if (!visible || !activeTarget || sbScrollRaf) return;
        sbScrollRaf = requestAnimationFrame(() => {
          sbScrollRaf = 0;
          if (!visible || !activeTarget) return;
          const box = computeTargetBox(activeTarget);
          if (!box) {
            hideGlider();
            return;
          }
          cur.x = dst.x = box.x;
          cur.y = dst.y = box.y;
          cur.w = dst.w = box.w;
          cur.h = dst.h = box.h;
          applyGlider(box.clipTop, box.clipBottom);
        });
      }, { capture: true, passive: true });
    }

    // B) Floating Glass Tooltip when Sidebar is collapsed on Desktop
    if (!isCoarse) {
      let tip = document.getElementById("v45SbTooltip");
      if (!tip) {
        tip = document.createElement("div");
        tip.id = "v45SbTooltip";
        tip.setAttribute("role", "tooltip");
        document.body.appendChild(tip);
      }

      function getTooltipLabel(el) {
        const labelEl = el.querySelector(".menu-label, .pm-dept-label");
        const txt = labelEl ? labelEl.textContent.trim() : "";
        return txt || el.getAttribute("title") || el.getAttribute("aria-label") || "";
      }

      sidebar.addEventListener("pointerover", (e) => {
        if (!document.body.classList.contains("sidebar-collapsed")) return;
        const btn = e.target.closest?.(".sidebar-link, .pm-dept-toggle, .sidebar-collapse");
        if (!btn) {
          tip.classList.remove("is-visible");
          return;
        }
        const label = getTooltipLabel(btn);
        if (!label) {
          tip.classList.remove("is-visible");
          return;
        }
        const rect = btn.getBoundingClientRect();
        tip.textContent = label;
        tip.style.top = `${(rect.top + rect.height / 2).toFixed(1)}px`;
        tip.classList.add("is-visible");
      }, { passive: true });

      sidebar.addEventListener("pointerleave", () => {
        tip.classList.remove("is-visible");
      });
      sidebar.addEventListener("click", () => {
        tip.classList.remove("is-visible");
      });
    }
  }


  /* 8. PM Progress Dashboard Visual Flair & Instant SVG Chart Tooltip (Zero Scroll Cost) */
  function initProgressFlair() {
    const progPage = document.getElementById("pm-progress-page");
    if (!progPage) return;

    // Animated neon top rail on Hero Banner
    const hero = progPage.querySelector(".progress-dashboard-hero");
    if (hero && !hero.querySelector(".v45-hero-rail")) {
      const rail = document.createElement("div");
      rail.className = "v45-hero-rail";
      rail.setAttribute("aria-hidden", "true");
      hero.prepend(rail);
    }

    // Pulsing green live dot inside Hero Badge
    const badge = progPage.querySelector(".progress-hero-badge");
    if (badge && !badge.querySelector(".v45-live-dot")) {
      const dot = document.createElement("span");
      dot.className = "v45-live-dot";
      dot.setAttribute("aria-hidden", "true");
      badge.prepend(dot);
    }

    // Instant Floating Tooltip for SVG 3D Bars, Avg Line & Trend Points (desktop pointer only)
    const isCoarse = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
    if (isCoarse) return;

    let tip = document.getElementById("v45ChartTip");
    if (!tip) {
      tip = document.createElement("div");
      tip.id = "v45ChartTip";
      tip.setAttribute("role", "tooltip");
      tip.innerHTML = '<div class="v45-ct-title"></div><div class="v45-ct-val"></div>';
      document.body.appendChild(tip);
    }
    const tipTitleEl = tip.querySelector(".v45-ct-title");
    const tipValEl = tip.querySelector(".v45-ct-val");

    const svgTargetSel = ".pm-3d-column, .pm-percent-column, .pm-percent-average, .pm-trend-hit, .pm-trend-marker";
    let activeSvgEl = null;
    let savedTitleEl = null;
    let savedTitleText = "";

    function clearTip() {
      if (savedTitleEl && savedTitleText) {
        savedTitleEl.textContent = savedTitleText;
      }
      savedTitleEl = null;
      savedTitleText = "";
      activeSvgEl = null;
      tip.classList.remove("is-visible");
    }

    let tipW = 170, tipH = 48, tipRaf = 0, tipMx = 0, tipMy = 0;
    function measureTip() {
      tipW = tip.offsetWidth || 170;
      tipH = tip.offsetHeight || 48;
    }
    function positionTip(clientX, clientY) {
      tipMx = clientX;
      tipMy = clientY;
      if (tipRaf) return;
      tipRaf = requestAnimationFrame(() => {
        tipRaf = 0;
        const pad = 14;
        let x = tipMx + pad;
        let y = tipMy - tipH - 10;
        if (x + tipW > window.innerWidth - 10) x = tipMx - tipW - pad;
        if (y < 10) y = tipMy + pad;
        tip.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;
      });
    }

    progPage.addEventListener("pointerover", (e) => {
      const el = e.target.closest?.(svgTargetSel);
      if (!el || el === activeSvgEl) return;

      const titleNode = el.querySelector("title") || el.parentElement?.querySelector("title");
      const raw = (titleNode?.textContent || el.getAttribute("aria-label") || "").trim();
      if (!raw) return;

      clearTip();
      activeSvgEl = el;
      // Temporarily silence native SVG <title> so user sees only our instant sleek tooltip
      if (titleNode) {
        savedTitleEl = titleNode;
        savedTitleText = raw;
        titleNode.textContent = "";
      }

      const sepIdx = raw.indexOf(":");
      if (sepIdx > 0) {
        tipTitleEl.textContent = raw.slice(0, sepIdx).trim();
        tipValEl.textContent = raw.slice(sepIdx + 1).trim();
        tipValEl.style.display = "block";
      } else {
        tipTitleEl.textContent = raw;
        tipValEl.textContent = "";
        tipValEl.style.display = "none";
      }

      tip.classList.add("is-visible");
      measureTip();
      positionTip(e.clientX, e.clientY);
    }, { passive: true });

    progPage.addEventListener("pointermove", (e) => {
      if (!activeSvgEl) return;
      positionTip(e.clientX, e.clientY);
    }, { passive: true });

    progPage.addEventListener("pointerout", (e) => {
      if (!activeSvgEl) return;
      if (!e.relatedTarget || !activeSvgEl.contains(e.relatedTarget)) {
        clearTip();
      }
    }, { passive: true });

    window.addEventListener("scroll", () => {
      if (activeSvgEl) clearTip();
    }, { passive: true });
  }

  window.addEventListener("DOMContentLoaded", () => {
    const openPalette = initCommandPalette();
    initTopbarTools(openPalette);
    initScrollEnhancements();
    initFilterGlow();
    initClickToCopy();
    initLoginScreenEffects();
    initSidebarFlair();
    initProgressFlair();
  });
})();
