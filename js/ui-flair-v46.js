/* ==========================================================================
   PM Dashboard V46 — Enterprise Field Features & Multi-Page Consistency
   - Offline Queue Sync Badge on Topbar
   - Pure-JS ISO/IEC 18004 QR Code Encoder (V1-V10, EC M, Mask 2) + QR Sticker Modal
   - Excel-Compatible CSV Export (UTF-8 BOM) for Progress, Work Center, Result Notes, History, Next Due
   - One-Click "ล้างตัวกรอง" (Reset Filters) across all 7 filter bars
   - Hero Accent Rails across all 9 pages + Click-to-Copy Admin Emails
   ========================================================================== */
(function () {
  "use strict";

  /* =========================================================
     1. PURE-JS QR CODE ENCODER (ISO/IEC 18004, Byte Mode, EC M, V1..V10)
     ========================================================= */
  const QR_M_TABLE = [
    null,
    [1,  26, 10, 1, 16, 0,  0, []],
    [2,  44, 16, 1, 28, 0,  0, [6, 18]],
    [3,  70, 26, 1, 44, 0,  0, [6, 22]],
    [4, 100, 18, 2, 32, 0,  0, [6, 26]],
    [5, 134, 24, 2, 43, 0,  0, [6, 30]],
    [6, 172, 16, 4, 27, 0,  0, [6, 34]],
    [7, 196, 18, 4, 31, 0,  0, [6, 22, 38]],
    [8, 242, 22, 2, 38, 2, 39, [6, 24, 42]],
    [9, 292, 22, 3, 36, 2, 37, [6, 26, 46]],
    [10,346, 26, 4, 43, 1, 44, [6, 28, 50]],
  ];

  const GF_EXP = new Uint8Array(512);
  const GF_LOG = new Uint8Array(256);
  (function initGF() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      GF_EXP[i] = x;
      GF_LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
  })();

  function gfMul(a, b) {
    return a === 0 || b === 0 ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]];
  }
  function rsRemainder(data, ecLen) {
    let poly = [1];
    for (let i = 0; i < ecLen; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const a = GF_EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], a);
      }
      poly = next;
    }
    const res = data.concat(new Array(ecLen).fill(0));
    for (let i = 0; i < data.length; i++) {
      const coef = res[i];
      if (coef !== 0) {
        for (let j = 1; j < poly.length; j++) res[i + j] ^= gfMul(poly[j], coef);
      }
    }
    return res.slice(data.length);
  }

  function encodeQrMatrix(text) {
    const raw = Array.from(new TextEncoder().encode(text));
    let ver = 0;
    for (let v = 1; v < QR_M_TABLE.length; v++) {
      const row = QR_M_TABLE[v];
      const cap = row[3] * row[4] + row[5] * row[6];
      const ccBits = v <= 9 ? 8 : 16;
      if (4 + ccBits + raw.length * 8 <= cap * 8) { ver = v; break; }
    }
    if (!ver) throw new Error("URL ยาวเกินขนาด QR สูงสุด");

    const [, , ecpb, b1, d1, b2, d2, align] = QR_M_TABLE[ver];
    const capCw = b1 * d1 + b2 * d2;
    const ccBits = ver <= 9 ? 8 : 16;
    const bits = [];
    const pushBits = (val, n) => { for (let k = n - 1; k >= 0; k--) bits.push((val >> k) & 1); };
    pushBits(0b0100, 4);
    pushBits(raw.length, ccBits);
    raw.forEach((b) => pushBits(b, 8));
    pushBits(0, Math.min(4, capCw * 8 - bits.length));
    while (bits.length % 8 !== 0) bits.push(0);

    const dataCw = [];
    for (let i = 0; i < bits.length; i += 8) {
      let v = 0;
      for (let j = 0; j < 8; j++) v = (v << 1) | bits[i + j];
      dataCw.push(v);
    }
    const pad = [0xec, 0x11];
    let pi = 0;
    while (dataCw.length < capCw) dataCw.push(pad[pi++ & 1]);

    const blocks = [], ecBlocks = [];
    let idx = 0;
    for (let i = 0; i < b1; i++) {
      const blk = dataCw.slice(idx, idx + d1); idx += d1;
      blocks.push(blk); ecBlocks.push(rsRemainder(blk, ecpb));
    }
    for (let i = 0; i < b2; i++) {
      const blk = dataCw.slice(idx, idx + d2); idx += d2;
      blocks.push(blk); ecBlocks.push(rsRemainder(blk, ecpb));
    }
    const codewords = [];
    const maxD = Math.max(...blocks.map((b) => b.length));
    for (let i = 0; i < maxD; i++) blocks.forEach((b) => { if (i < b.length) codewords.push(b[i]); });
    for (let i = 0; i < ecpb; i++) ecBlocks.forEach((eb) => codewords.push(eb[i]));

    const size = ver * 4 + 17;
    const mat = Array.from({ length: size }, () => new Uint8Array(size));
    const func = Array.from({ length: size }, () => new Uint8Array(size));
    const setFunc = (r, c, val) => { mat[r][c] = val ? 1 : 0; func[r][c] = 1; };

    const drawFinder = (r0, c0) => {
      for (let dr = -1; dr <= 7; dr++) {
        for (let dc = -1; dc <= 7; dc++) {
          const r = r0 + dr, c = c0 + dc;
          if (r >= 0 && r < size && c >= 0 && c < size) {
            const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
            const onBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
            const inCenter = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
            setFunc(r, c, inOuter && (onBorder || inCenter));
          }
        }
      }
    };
    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    for (let i = 8; i < size - 8; i++) {
      setFunc(6, i, i % 2 === 0);
      setFunc(i, 6, i % 2 === 0);
    }
    for (let ri = 0; ri < align.length; ri++) {
      for (let ci = 0; ci < align.length; ci++) {
        if ((ri === 0 && ci === 0) || (ri === 0 && ci === align.length - 1) || (ri === align.length - 1 && ci === 0)) continue;
        const ar = align[ri], ac = align[ci];
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            setFunc(ar + dr, ac + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
          }
        }
      }
    }
    for (let i = 0; i < 9; i++) {
      if (!func[8][i]) setFunc(8, i, 0);
      if (!func[i][8]) setFunc(i, 8, 0);
    }
    for (let i = 0; i < 8; i++) {
      setFunc(8, size - 1 - i, 0);
      setFunc(size - 1 - i, 8, 0);
    }
    setFunc(size - 8, 8, 1);

    if (ver >= 7) {
      let remV = ver << 12;
      for (let bit = 17; bit >= 12; bit--) if (remV & (1 << bit)) remV ^= 0x1f25 << (bit - 12);
      const vbits = (ver << 12) | remV;
      for (let i = 0; i < 18; i++) {
        const b = (vbits >> i) & 1;
        const a = size - 11 + (i % 3), k = Math.floor(i / 3);
        setFunc(a, k, b);
        setFunc(k, a, b);
      }
    }

    // Format info: EC M (00) + Mask 2 (010)
    const fmtData = (0b00 << 3) | 2;
    let remF = fmtData << 10;
    for (let bit = 14; bit >= 10; bit--) if (remF & (1 << bit)) remF ^= 0x537 << (bit - 10);
    const fmtBits = ((fmtData << 10) | remF) ^ 0x5412;

    for (let i = 0; i < 6; i++) setFunc(8, i, (fmtBits >> (14 - i)) & 1);
    setFunc(8, 7, (fmtBits >> 8) & 1);
    setFunc(8, 8, (fmtBits >> 7) & 1);
    setFunc(7, 8, (fmtBits >> 6) & 1);
    for (let i = 0; i < 6; i++) setFunc(5 - i, 8, (fmtBits >> (5 - i)) & 1);
    for (let i = 0; i < 7; i++) setFunc(size - 1 - i, 8, (fmtBits >> (14 - i)) & 1);
    for (let i = 0; i < 8; i++) setFunc(8, size - 8 + i, (fmtBits >> (7 - i)) & 1);

    let bitIdx = 0, up = true, col = size - 1;
    const totalBits = codewords.length * 8;
    while (col > 0) {
      if (col === 6) col--;
      for (let step = 0; step < size; step++) {
        const r = up ? size - 1 - step : step;
        for (let dc = 0; dc >= -1; dc--) {
          const c = col + dc;
          if (!func[r][c]) {
            let bit = bitIdx < totalBits ? (codewords[bitIdx >> 3] >> (7 - (bitIdx & 7))) & 1 : 0;
            bitIdx++;
            if (c % 3 === 0) bit ^= 1; // Mask 2
            mat[r][c] = bit;
          }
        }
      }
      up = !up;
      col -= 2;
    }
    return mat;
  }

  function renderQrToCanvas(canvas, text, targetPx = 220) {
    const mat = encodeQrMatrix(text);
    const sz = mat.length;
    const quiet = 4;
    const scale = Math.max(3, Math.floor(targetPx / (sz + quiet * 2)));
    const dim = (sz + quiet * 2) * scale;
    canvas.width = dim;
    canvas.height = dim;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, dim, dim);
    ctx.fillStyle = "#0f172a";
    for (let r = 0; r < sz; r++) {
      for (let c = 0; c < sz; c++) {
        if (mat[r][c]) ctx.fillRect((c + quiet) * scale, (r + quiet) * scale, scale, scale);
      }
    }
  }

  function openCurrentEquipmentQrModal() {
    if (!activeDepartment || !activeTankType || !activeTankName) {
      showPmToast("กรุณาเลือกฟอร์มอุปกรณ์ก่อนสร้าง QR Code", "warn");
      return;
    }
    const baseUrl = window.location.origin + window.location.pathname;
    const url = `${baseUrl}?dept=${encodeURIComponent(activeDepartment)}&type=${encodeURIComponent(activeTankType)}&tank=${encodeURIComponent(activeTankName)}`;
    const codeLabel = typeof getTankDisplayLabel === "function"
      ? getTankDisplayLabel(activeTankType, activeTankName)
      : activeTankName;
    const deptLabel = typeof getDeptLabel === "function" ? getDeptLabel(activeDepartment) : activeDepartment;
    const groupLabel = (typeof pmProgressGroupLabels !== "undefined" && pmProgressGroupLabels[activeTankType]) || activeTankType;

    const dlg = document.createElement("dialog");
    dlg.className = "v46-modal-dialog";
    dlg.innerHTML = `
      <div class="v46-modal-box">
        <div class="v46-modal-head">
          <h3><i class="fa-solid fa-qrcode" aria-hidden="true"></i> QR Code ประจำอุปกรณ์</h3>
          <button type="button" class="v46-modal-close" aria-label="ปิด">&times;</button>
        </div>
        <div class="v46-modal-body">
          <div class="v46-qr-stage">
            <div class="v46-qr-card">
              <canvas id="v46QrCanvas"></canvas>
              <div class="v46-qr-code-title">${esc(codeLabel)}</div>
              <div class="v46-qr-code-sub">${esc(deptLabel)} · ${esc(groupLabel)}</div>
            </div>
            <div class="v46-qr-url">${esc(url)}</div>
          </div>
        </div>
        <div class="v46-modal-foot">
          <button type="button" class="v46-btn secondary" id="v46QrCopy"><i class="fa-regular fa-copy"></i> คัดลอกลิงก์</button>
          <button type="button" class="v46-btn primary" id="v46QrPrint"><i class="fa-solid fa-print"></i> พิมพ์สติกเกอร์</button>
        </div>
      </div>`;
    document.body.appendChild(dlg);

    const canvas = dlg.querySelector("#v46QrCanvas");
    try {
      renderQrToCanvas(canvas, url, 224);
    } catch (e) {
      showPmToast("สร้าง QR Code ไม่สำเร็จ: " + e.message, "error");
      dlg.remove();
      return;
    }

    const close = () => { try { dlg.close(); } catch {} dlg.remove(); };
    dlg.querySelector(".v46-modal-close").onclick = close;
    dlg.addEventListener("click", (e) => { if (e.target === dlg) close(); });
    dlg.addEventListener("cancel", (e) => { e.preventDefault(); close(); });

    dlg.querySelector("#v46QrCopy").onclick = () => {
      navigator.clipboard?.writeText(url)
        .then(() => showPmToast("คัดลอกลิงก์อุปกรณ์แล้ว", "success", 2400))
        .catch(() => showPmToast("คัดลอกลิงก์ไม่สำเร็จ", "warn"));
    };

    dlg.querySelector("#v46QrPrint").onclick = () => {
      const dataUrl = canvas.toDataURL("image/png");
      const w = window.open("", "_blank", "width=420,height=520");
      if (!w) { showPmToast("เบราว์เซอร์บล็อกหน้าต่างพิมพ์", "warn"); return; }
      w.document.write(`<!DOCTYPE html><html lang="th"><head><meta charset="utf-8"><title>QR ${esc(codeLabel)}</title>
        <style>body{margin:0;padding:24px;font-family:sans-serif;display:flex;justify-content:center;background:#fff}
        .sticker{border:2px solid #0f2942;border-radius:14px;padding:18px 22px;text-align:center;max-width:300px}
        img{width:210px;height:210px;display:block;margin:0 auto 10px;image-rendering:pixelated}
        h2{margin:0;font-size:20px;color:#0f2942}p{margin:5px 0 0;font-size:13px;color:#334155}
        small{display:block;margin-top:8px;font-size:10px;color:#64748b}</style></head>
        <body><div class="sticker"><img src="${dataUrl}" alt="QR"><h2>${esc(codeLabel)}</h2>
        <p>${esc(deptLabel)} · ${esc(groupLabel)}</p><small>Scan to open PM Checklist</small></div>
        <script>window.onload=function(){window.print();}</script></body></html>`);
      w.document.close();
    };

    dlg.showModal();
  }
  window.openCurrentEquipmentQrModal = openCurrentEquipmentQrModal;

  /* =========================================================
     2. EXCEL-COMPATIBLE CSV EXPORT (UTF-8 BOM)
     ========================================================= */
  function csvCell(val) {
    let s = String(val ?? "").replace(/\r?\n/g, " ");
    if(typeof val==="string"&&/^\s*[=+@-]/.test(s))s="'"+s;
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }
  function downloadPmCsv(filename, headers, rows, logDetail) {
    if (!rows.length) {
      showPmToast("ไม่มีข้อมูลสำหรับส่งออกตามตัวกรองปัจจุบัน", "warn");
      return;
    }
    // Keep the original identifier column and append an optional display name.
    const codeIndex=headers.indexOf("รหัสฟอร์ม");
    if(codeIndex>=0&&rows.some(row=>pmFormNames.has(row[codeIndex]))){
      headers.push("ชื่อฟอร์มที่แสดง");
      rows.forEach(row=>row.push(pmFormNames.get(row[codeIndex])||""));
    }
    const lines = [headers.map(csvCell).join(",")].concat(
      rows.map((r) => r.map(csvCell).join(","))
    );
    const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 1000);
    showPmToast(`ส่งออก Excel (.csv) สำเร็จ ${rows.length} รายการ`, "success");
    if (typeof logExport === "function") {
      logExport({ type: "Excel / CSV", department: "All", groupType: "csv", groupLabel: filename, tanks: [], detail: logDetail || filename });
    }
  }

  function dateStamp() {
    const d = new Date();
    return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  }

  function exportProgressCsv() {
    if (typeof getProgressRows !== "function") return;
    const onlyNo = document.getElementById("progressOnlyNo")?.checked;
    const list = getProgressRows().filter((r) => !onlyNo || r.no > 0);
    const headers = ["แผนก", "กลุ่มอุปกรณ์", "รหัสฟอร์ม", "ตรวจแล้ว", "ทั้งหมด", "OK", "NO", "ความคืบหน้า (%)"];
    const rows = list.map((r) => [
      typeof getDeptLabel === "function" ? getDeptLabel(r.dept) : r.dept,
      (typeof pmProgressGroupLabels !== "undefined" && pmProgressGroupLabels[r.groupType]) || r.groupType,
      r.tank, r.done, r.total, r.ok, r.no, r.percent
    ]);
    downloadPmCsv(`PM-Progress-${dateStamp()}.csv`, headers, rows, `ส่งออก PM Progress (${rows.length} ฟอร์ม)`);
  }

  function exportResultNotesCsv() {
    if (typeof collectResultNoteRecords !== "function") return;
    const dept = document.getElementById("resultNoteDeptFilter")?.value || "all";
    const form = document.getElementById("resultNoteFormFilter")?.value || "all";
    const records = collectResultNoteRecords().filter((f) => {
      if (dept !== "all" && f.dept !== dept) return false;
      if (form !== "all" && f.key !== form && f.tank !== form) return false;
      return true;
    });
    const headers = ["แผนก", "กลุ่มอุปกรณ์", "รหัสฟอร์ม", "รายการตรวจ", "ผลตรวจ", "หมายเหตุ (Result Note)"];
    const rows = [];
    records.forEach((f) => {
      (f.notes || f.items || []).forEach((n) => {
        rows.push([
          f.deptLabel || f.dept, f.groupLabel || f.groupType, f.code || f.tank,
          n.taskName || n.task || "", n.result || n.status || "", n.note || n.text || ""
        ]);
      });
    });
    downloadPmCsv(`PM-Result-Notes-${dateStamp()}.csv`, headers, rows, `ส่งออก Result Notes (${rows.length} รายการ)`);
  }

  function exportHistoryCsv() {
    if (typeof collectAllEquipmentRecords !== "function") return;
    const dept = document.getElementById("historyDeptFilter")?.value || "all";
    const group = document.getElementById("historyGroupFilter")?.value || "all";
    const status = document.getElementById("historyStatusFilter")?.value || "all";
    const month = (document.getElementById("historyMonthFilter")?.value || "").trim();
    const q = (document.getElementById("historySearch")?.value || "").trim().toLowerCase();
    const list = collectAllEquipmentRecords().filter((r) => {
      if (dept !== "all" && r.dept !== dept) return false;
      if (group !== "all" && r.groupType !== group) return false;
      if (month && r.pmDate !== month) return false;
      if (status === "done" && !(r.total > 0 && r.done === r.total)) return false;
      if (status === "partial" && !(r.done > 0 && r.done < r.total)) return false;
      if (status === "zero" && r.done !== 0) return false;
      if (status === "has_no" && r.no <= 0) return false;
      if (q && !`${r.tank} ${r.displayTank} ${pmOriginalFormName(r.groupType,r.tank)} ${r.groupLabel} ${r.deptLabel} ${r.orderNo} ${r.pmUser}`.toLowerCase().includes(q)) return false;
      return true;
    });
    const headers = ["แผนก", "กลุ่มอุปกรณ์", "รหัสฟอร์ม", "Order No", "วันที่ทำ PM", "Next Due", "ผู้ทำ PM", "ตรวจแล้ว", "ทั้งหมด", "OK", "NO", "%"];
    const rows = list.map((r) => [r.deptLabel, r.groupLabel, r.tank, r.orderNo, r.pmDate, r.pmNextDate, r.pmUser, r.done, r.total, r.ok, r.no, r.percent]);
    downloadPmCsv(`PM-History-${dateStamp()}.csv`, headers, rows, `ส่งออก PM History (${rows.length} ฟอร์ม)`);
  }

  function exportNextDueCsv() {
    if (typeof collectAllEquipmentRecords !== "function") return;
    const dept = document.getElementById("nextDueDeptFilter")?.value || "all";
    const group = document.getElementById("nextDueGroupFilter")?.value || "all";
    const month = (document.getElementById("nextDueMonthFilter")?.value || "").trim();
    const q = (document.getElementById("nextDueSearch")?.value || "").trim().toLowerCase();
    const list = collectAllEquipmentRecords().filter((r) => {
      if (dept !== "all" && r.dept !== dept) return false;
      if (group !== "all" && r.groupType !== group) return false;
      if (month && r.pmNextDate !== month) return false;
      if (q && !`${r.tank} ${r.displayTank} ${pmOriginalFormName(r.groupType,r.tank)} ${r.groupLabel} ${r.deptLabel} ${r.pmNextDate}`.toLowerCase().includes(q)) return false;
      return true;
    });
    const headers = ["แผนก", "กลุ่มอุปกรณ์", "รหัสฟอร์ม", "PM ล่าสุด", "Next Due Date", "ความคืบหน้า (%)", "NO"];
    const rows = list.map((r) => [r.deptLabel, r.groupLabel, r.tank, r.pmDate, r.pmNextDate || "ยังไม่กำหนด", r.percent, r.no]);
    downloadPmCsv(`PM-Next-Due-${dateStamp()}.csv`, headers, rows, `ส่งออก Next Due (${rows.length} ฟอร์ม)`);
  }

  function exportWorkCenterCsv() {
    const view = typeof pmV23View !== "undefined" ? pmV23View : "pending";
    if (view === "abnormal" && typeof collectPmV23AbnormalRows === "function") {
      const filters = typeof pmV23Filters === "function" ? pmV23Filters() : { dept: "all", group: "all", q: "" };
      const list = collectPmV23AbnormalRows().filter((item) =>
        typeof pmV23Matches === "function" ? pmV23Matches(item.record, filters, `${item.taskName} ${item.note}`) : true
      );
      const headers = ["แผนก", "กลุ่มอุปกรณ์", "รหัสฟอร์ม", "รายการผิดปกติ (NO)", "หมายเหตุ", "PM ล่าสุด"];
      const rows = list.map((x) => [x.record.deptLabel, x.record.groupLabel, x.record.tank, x.taskName, x.note, x.record.pmDate]);
      downloadPmCsv(`PM-Abnormal-NO-${dateStamp()}.csv`, headers, rows, `ส่งออก Abnormal NO (${rows.length} จุด)`);
      return;
    }
    if (typeof collectAllEquipmentRecords !== "function") return;
    const filters = typeof pmV23Filters === "function" ? pmV23Filters() : { dept: "all", group: "all", q: "" };
    const list = collectAllEquipmentRecords().filter((r) =>
      typeof pmV23Matches === "function" ? pmV23Matches(r, filters) : true
    );
    const headers = ["แผนก", "กลุ่มอุปกรณ์", "รหัสฟอร์ม", "PM ล่าสุด", "Next Due", "ตรวจแล้ว", "ทั้งหมด", "OK", "NO", "%"];
    const rows = list.map((r) => [r.deptLabel, r.groupLabel, r.tank, r.pmDate, r.pmNextDate, r.done, r.total, r.ok, r.no, r.percent]);
    downloadPmCsv(`PM-WorkCenter-${view}-${dateStamp()}.csv`, headers, rows, `ส่งออก Work Center (${rows.length} ฟอร์ม)`);
  }

  /* =========================================================
     3. TOPBAR OFFLINE SYNC PILL + HUD QR BUTTON + FILTER BAR TOOLS
     ========================================================= */
  function initOfflineSyncPill() {
    const tools = document.getElementById("v45TopbarTools");
    if (!tools || document.getElementById("v46SyncPill")) return;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.id = "v46SyncPill";
    btn.className = "v46-sync-pill";
    btn.hidden = true;
    btn.title = "มีข้อมูลออฟไลน์รอส่งขึ้น Supabase — คลิกเพื่อซิงค์ตอนนี้";
    btn.innerHTML = '<i class="fa-solid fa-cloud-arrow-up" aria-hidden="true"></i><span id="v46SyncText">รอซิงค์ 0</span>';
    btn.addEventListener("click", () => {
      if (typeof flushPmOfflineQueue === "function") flushPmOfflineQueue(false);
    });
    const netPill = document.getElementById("v45NetPill");
    if (netPill) netPill.after(btn);
    else tools.appendChild(btn);

    window.v46UpdateOfflineBadge = function (count) {
      const n = Number(count) || 0;
      btn.hidden = n <= 0;
      const txt = document.getElementById("v46SyncText");
      if (txt) txt.textContent = `รอซิงค์ ${n}`;
    };

    if (typeof readPmOfflineQueue === "function") {
      window.v46UpdateOfflineBadge(readPmOfflineQueue().length);
    }
  }

  function initHudQrButton() {
    const hud = document.getElementById("v44FormHud");
    if (!hud || document.getElementById("v46HudQrBtn")) return;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.id = "v46HudQrBtn";
    btn.className = "v44-hud-btn v46-hud-qr";
    btn.title = "สร้าง QR Code ประจำอุปกรณ์นี้";
    btn.innerHTML = '<i class="fa-solid fa-qrcode"></i><span>QR</span>';
    btn.addEventListener("click", openCurrentEquipmentQrModal);
    hud.appendChild(btn);
  }

  function addFilterBarTools() {
    const bars = [
      {
        sel: "#pm-progress-page .progress-filter-bar",
        reset: () => {
          ["progressDeptFilter", "progressGroupFilter"].forEach((id) => { const e = document.getElementById(id); if (e) e.value = "all"; });
          const s = document.getElementById("progressSearch"); if (s) s.value = "";
          const c = document.getElementById("progressOnlyNo"); if (c) c.checked = false;
          if (typeof renderPMProgress === "function") renderPMProgress();
        },
        csv: exportProgressCsv,
      },
      {
        sel: "#pm-result-note-page .result-note-filter-bar",
        reset: () => {
          const d = document.getElementById("resultNoteDeptFilter"); if (d) d.value = "all";
          const f = document.getElementById("resultNoteFormFilter"); if (f) f.value = "all";
          if (typeof showResultNotes === "function") showResultNotes("all");
        },
        csv: exportResultNotesCsv,
      },
      {
        sel: "#pm-history-page .progress-filter-bar",
        reset: () => {
          ["historyDeptFilter", "historyGroupFilter", "historyStatusFilter"].forEach((id) => { const e = document.getElementById(id); if (e) e.value = "all"; });
          ["historyMonthFilter", "historySearch"].forEach((id) => { const e = document.getElementById(id); if (e) e.value = ""; });
          if (typeof renderPMHistory === "function") renderPMHistory();
        },
        csv: exportHistoryCsv,
      },
      {
        sel: "#pm-activity-page .progress-filter-bar",
        reset: () => {
          ["activityDeptFilter", "activityGroupFilter", "activityTypeFilter", "activityPeriodFilter"].forEach((id) => { const e = document.getElementById(id); if (e) e.value = "all"; });
          const s = document.getElementById("activitySearch"); if (s) s.value = "";
          if (typeof renderActivityLog === "function") renderActivityLog(true);
        },
        csv: null,
      },
      {
        sel: "#pm-next-due-page .progress-filter-bar",
        reset: () => {
          ["nextDueDeptFilter", "nextDueGroupFilter", "nextDueStatusFilter"].forEach((id) => { const e = document.getElementById(id); if (e) e.value = "all"; });
          ["nextDueMonthFilter", "nextDueSearch"].forEach((id) => { const e = document.getElementById(id); if (e) e.value = ""; });
          if (typeof renderPMNextDue === "function") renderPMNextDue();
        },
        csv: exportNextDueCsv,
      },
      {
        sel: "#pm-v23-page .pm-v23-filters",
        reset: () => {
          ["pmV23Dept", "pmV23Group", "pmV23PendingStatus"].forEach((id) => { const e = document.getElementById(id); if (e) e.value = "all"; });
          const s = document.getElementById("pmV23Search"); if (s) s.value = "";
          if (typeof renderPmV23Page === "function") renderPmV23Page();
        },
        csv: exportWorkCenterCsv,
      },
      {
        sel: "#pm-logs-page .adm-filters",
        reset: () => {
          ["admLogUser", "admLogPeriod"].forEach((id) => { const e = document.getElementById(id); if (e) e.value = "all"; });
          const s = document.getElementById("admLogSearch"); if (s) s.value = "";
          if (typeof renderAdminLogs === "function") renderAdminLogs();
        },
        csv: null,
      },
    ];

    bars.forEach((cfg) => {
      const bar = document.querySelector(cfg.sel);
      if (!bar || bar.dataset.v46Tools === "1") return;
      bar.dataset.v46Tools = "1";

      const resetBtn = document.createElement("button");
      resetBtn.type = "button";
      resetBtn.className = "v46-bar-btn reset";
      resetBtn.title = "ล้างตัวกรองทั้งหมดกลับเป็นค่าเริ่มต้น";
      resetBtn.innerHTML = '<i class="fa-solid fa-filter-circle-xmark"></i><span>ล้างตัวกรอง</span>';
      resetBtn.addEventListener("click", () => {
        cfg.reset();
        bar.querySelectorAll(".v45-filter-active").forEach((el) => el.classList.remove("v45-filter-active"));
        showPmToast("ล้างตัวกรองทั้งหมดแล้ว", "info", 1800);
      });
      bar.appendChild(resetBtn);

      if (cfg.csv) {
        const csvBtn = document.createElement("button");
        csvBtn.type = "button";
        csvBtn.className = "v46-bar-btn csv";
        csvBtn.title = "ส่งออกข้อมูลตารางเป็นไฟล์ Excel (.csv)";
        csvBtn.innerHTML = '<i class="fa-solid fa-file-excel"></i><span>Excel</span>';
        csvBtn.addEventListener("click", cfg.csv);
        bar.appendChild(csvBtn);
      }
    });
  }

  /* =========================================================
     4. MULTI-PAGE HERO RAILS & CLICK-TO-COPY ADMIN EMAILS
     ========================================================= */
  function initMultiPagePolish() {
    const heroes = document.querySelectorAll(
      "#pm-history-page .progress-dashboard-hero, #pm-activity-page .progress-dashboard-hero, " +
      "#pm-next-due-page .progress-dashboard-hero, #pm-users-page .progress-dashboard-hero, " +
      "#pm-logs-page .progress-dashboard-hero, #pm-result-note-page .result-note-hero, #pm-v23-page .pm-v23-hero"
    );
    heroes.forEach((h) => {
      if (!h.querySelector(".v46-page-hero-rail")) {
        const rail = document.createElement("div");
        rail.className = "v46-page-hero-rail";
        rail.setAttribute("aria-hidden", "true");
        h.prepend(rail);
      }
    });

    // Click-to-copy email in Admin Users & Admin Logs tables
    document.addEventListener("click", (e) => {
      const td = e.target.closest?.("#adm-users-body td:nth-child(2), #adm-login-body .adm-sub, #adm-export-body .adm-sub");
      if (!td) return;
      const email = td.textContent.trim();
      if (!email || !email.includes("@")) return;
      navigator.clipboard?.writeText(email)
        .then(() => showPmToast(`คัดลอกอีเมล: ${email}`, "info", 2000))
        .catch(() => {});
    });
  }

  window.addEventListener("DOMContentLoaded", () => {
    // Run right after v44/v45 DOMContentLoaded handlers finish injecting HUD & Topbar
    setTimeout(() => {
      initOfflineSyncPill();
      initHudQrButton();
      addFilterBarTools();
      initMultiPagePolish();
    }, 0);
  });
})();
