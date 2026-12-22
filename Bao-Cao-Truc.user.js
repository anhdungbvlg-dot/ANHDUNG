// ==UserScript==
// @name         Báo Cáo Trực
// @namespace    https://bvbacgiang.vncare.vn/bao-cao-truc
// @version      1.1.2
// @description  BVĐK Lạng Giang – Báo Cáo Trực Ngoài Giờ: thành phần trực, BN hiện có các khoa (lấy từ HIS), BN nhập viện đọc từ lưới HIS, tử vong & chuyển viện, xuất PowerPoint giao ban. Dữ liệu lưu trên máy này.
// @match        https://bvbacgiang.vncare.vn/vnpthis/main/manager.jsp*
// @run-at       document-idle
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_xmlhttpRequest
// @grant        unsafeWindow
// @connect      onehealth2.vncare.vn
// @connect      bvbacgiang.vncare.vn
// @require      https://cdn.jsdelivr.net/npm/pptxgenjs@3.12.0/dist/pptxgen.bundle.js
// @require      https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js
// @require      https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js
// ==/UserScript==
// 1.1.2 (2026-12-22) – "Viêm phổi, tác nhân không xác định" → "Viêm phổi" (bỏ cả ", tác nhân" đứng trước "không xác định";
//  BN đã đọc với chẩn đoán "Viêm phổi, tác nhân" cũng tự thành "Viêm phổi").
// 1.1.1 (2026-12-22) – làm gọn chẩn đoán (slide từng BN, bảng Tổng hợp, danh sách BN trong bảng; BN đã đọc phiếu tự theo, không cần đọc lại):
//  • Bỏ "Bệnh" / "Bệnh lý" ở ĐẦU tên chẩn đoán, riêng "Bệnh phổi tắc nghẽn mạn (mãn) tính" giữ nguyên. Chữ "bệnh" ở giữa tên giữ.
//  • Bỏ ở mọi chỗ: "vô căn", "nguyên phát", "không rõ nguyên nhân" (kèm ngoặc còn trống). Vẫn bỏ mã ICD, "không xác định", "khác".
//  • Bỏ xong không còn chữ nào → giữ tên gốc.
// 1.1.0 (2026-12-22) – lấy phần Báo Cáo Trực của KHOA KHÁM BỆNH LẠNG GIANG (kbblg.user.js 0.1.8), cài đè bản 1.0.2:
//  • Dòng Ca trực chữ đậm, bấm vào sửa giờ/ngày bắt đầu – kết thúc ngay tại chỗ (↺ về phiên gần nhất, ✓/Enter lưu, Esc bỏ).
//  • 📅 Nhập lịch trực (PDF) tháng → điền sẵn Thành phần trực theo ngày bắt đầu ca; ô sửa tay không bị điền đè; gợi ý tên theo lịch.
//  • PowerPoint: bảng Tổng hợp BN 7 cột (thêm Lý do vào viện, Triệu chứng), ghi đủ chữ, tự chia trang theo chiều cao.
//  • Esc = thu gọn bảng. Vẫn chỉ lưu trên máy này (không Google Sheet), không tự cập nhật từ GitHub.
//  • Dùng chung khoá lưu với 1.0.2 (bct.*) → giữ tên đã gõ và báo cáo các ca đã lưu. Không đọc dữ liệu của kbblg.

(function () {
  'use strict';
  if (window.top !== window.self) return;

  const SCRIPT_NAME = 'Báo Cáo Trực';
  const SCRIPT_VER = '1.1.2';
  const URL_FULL = location.href;
  const IS_NGOAITRU = /func=\.\.\/ngoaitru\/NGT02K001_KB_MHC_vs2/i.test(URL_FULL);

  // Mã khoa Nội trú (4 khoa tính BN nhập viện)
  const KHOA_CODES = { k_hscc: '139537', k_noi: '139538', k_nhi: '139541', k_ngoai: '139539' };
  const RP_KHOA_LIST = [
    { id: 'k_hscc',  tenKhoa: 'Khoa Hồi Sức cấp cứu - chống độc', maKhoa: KHOA_CODES.k_hscc },
    { id: 'k_noi',   tenKhoa: 'Khoa Nội', maKhoa: KHOA_CODES.k_noi },
    { id: 'k_nhi',   tenKhoa: 'Khoa Nhi', maKhoa: KHOA_CODES.k_nhi },
    { id: 'k_ngoai', tenKhoa: 'Khoa Truyền Nhiễm', maKhoa: KHOA_CODES.k_ngoai }
  ];
  const getCurrentAuthorLabel = () => ''; // không có đăng nhập riêng
  // Đối chiếu tên khoa (không dấu, không phân biệt hoa thường)
  function khoaNameMatches(optText, expected) {
    const a = String(optText || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').replace(/\s+/g, ' ').trim().toLowerCase();
    const b = String(expected || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').replace(/\s+/g, ' ').trim().toLowerCase();
    if (!a || !b) return false;
    return a === b || a.startsWith(b + ' ') || b.startsWith(a + ' ');
  }

  const readJSON = (k, def) => {
    try { const v = GM_getValue(k, ''); return v ? JSON.parse(v) : def; }
    catch (_) { return def; }
  };
  const writeJSON = (k, v) => GM_setValue(k, JSON.stringify(v));
  const uid = () => 'id_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);

  // ===== TIỆN ÍCH CHUNG =====
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim().toLowerCase();
  const stripVN = (s) => String(s || '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd').replace(/Đ/g, 'D')
    .replace(/\s+/g, ' ').trim().toLowerCase();
  const extractBirthYear = (val) => {
    const m = /(\d{4})/.exec(String(val || ''));
    return m ? m[1] : '';
  };

  const logLines = [];
  function log(msg) {
    const t = new Date().toLocaleTimeString('vi-VN');
    const line = `[${t}] ${msg}`;
    logLines.push(line);
    if (logLines.length > 2000) logLines.splice(0, 500);
    console.log(`[${SCRIPT_NAME}]`, msg);
    const st = document.getElementById('bct-mini-status');
    if (st) st.textContent = msg;
    const lg = document.getElementById('bct-log-line');
    if (lg) lg.textContent = line;
  }

  function allDocs(root = document, acc = []) {
    acc.push(root);
    root.querySelectorAll('iframe, frame').forEach((f) => {
      try { if (f.contentDocument) allDocs(f.contentDocument, acc); } catch (_) {}
    });
    return acc;
  }

  function visible(el) {
    if (!el || !el.ownerDocument) return false;
    try {
      const w = el.ownerDocument.defaultView;
      const s = w.getComputedStyle(el);
      return s.display !== 'none' && s.visibility !== 'hidden' && s.opacity !== '0' &&
             (el.offsetWidth > 0 || el.offsetHeight > 0 || el.getClientRects().length > 0);
    } catch (_) { return false; }
  }

  function qs(sel, scope) {
    if (scope) return scope.querySelector(sel);
    for (const d of allDocs()) {
      const el = d.querySelector(sel);
      if (el) return el;
    }
    return null;
  }

  function qsVisible(sel, scope) {
    const docs = scope ? [scope] : allDocs();
    for (const d of docs) {
      for (const el of d.querySelectorAll(sel)) {
        if (visible(el)) return el;
      }
    }
    return null;
  }

  function clickEl(el) {
    if (!el) return;
    try { el.scrollIntoView({ block: 'center', behavior: 'instant' }); } catch (_) {}
    const w = el.ownerDocument.defaultView;
    ['mousedown', 'mouseup', 'click'].forEach((t) =>
      el.dispatchEvent(new w.MouseEvent(t, { bubbles: true, cancelable: true, view: w })));
  }

  function setValue(el, value) {
    if (!el) return;
    const w = el.ownerDocument.defaultView;
    const proto = el instanceof w.HTMLTextAreaElement ? w.HTMLTextAreaElement.prototype
                : el instanceof w.HTMLSelectElement   ? w.HTMLSelectElement.prototype
                : w.HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, String(value ?? ''));
    ['input', 'change', 'blur'].forEach((t) => el.dispatchEvent(new w.Event(t, { bubbles: true })));
    try { if (w.jQuery) w.jQuery(el).trigger('change'); } catch (_) {}
  }

  function typeInto(el, value) {
    const w = el.ownerDocument.defaultView;
    el.focus();
    Object.getOwnPropertyDescriptor(w.HTMLInputElement.prototype, 'value').set.call(el, value);
    el.dispatchEvent(new w.Event('input', { bubbles: true }));
    const last = String(value).slice(-1);
    ['keydown', 'keypress', 'keyup'].forEach((t) =>
      el.dispatchEvent(new w.KeyboardEvent(t, { key: last, bubbles: true, cancelable: true })));
  }

  function pressKey(el, key, keyCode) {
    const w = el.ownerDocument.defaultView;
    ['keydown', 'keypress', 'keyup'].forEach((t) =>
      el.dispatchEvent(new w.KeyboardEvent(t, { key, code: key, keyCode, which: keyCode, bubbles: true, cancelable: true })));
  }

  function byText(texts, scope, selector = 'button, a, input[type=button], input[type=submit], span, div, li') {
    const list = (Array.isArray(texts) ? texts : [texts]).map(stripVN);
    const docs = scope ? [scope] : allDocs();
    for (const d of docs) {
      let best = null;
      for (const n of d.querySelectorAll(selector)) {
        if (!visible(n)) continue;
        const t = stripVN(n.value || n.textContent);
        if (!t) continue;
        if (list.some((x) => t === x || (t.includes(x) && t.length <= x.length + 12))) {
          if (!best || (n.textContent || '').length < (best.textContent || '').length) best = n;
        }
      }
      if (best) return best;
    }
    return null;
  }

  let running = false, stopFlag = false;
  function notifyBusy() {
    log('⏳ Đang đọc phiếu — chờ chạy xong.');
    alert('⏳ Báo Cáo Trực đang đọc phiếu.\nChờ chạy xong rồi bấm lại.');
  }
  async function waitUntil(fn, timeout = 12000, label = '') {
    const t0 = Date.now();
    while (Date.now() - t0 < timeout) {
      if (stopFlag) throw new Error('Đã dừng theo yêu cầu');
      const v = fn();
      if (v) return v;
      await sleep(80);
    }
    throw new Error('Hết thời gian chờ ' + label);
  }

  function visibleConfirm(sel = '#alertify-ok') {
    for (const d of allDocs()) {
      for (const b of d.querySelectorAll(sel)) {
        if (visible(b) && !b.closest('.alertify-hidden')) return b;
      }
    }
    return null;
  }

  let confirmTimer = null;
  function startAutoConfirm() {
    if (confirmTimer) return;
    confirmTimer = setInterval(() => {
      const b = visibleConfirm();
      if (!b) return;
      const m = b.ownerDocument.querySelector('.alertify-message');
      const txt = norm(m ? m.textContent : '');
      if (txt.includes('trùng') || txt.includes('đã được chỉ định')) return;
      log('Tự bấm OK hộp thoại: ' + (txt.slice(0, 60) || '(trống)'));
      clickEl(b);
    }, 150);
  }
  function stopAutoConfirm() {
    if (confirmTimer) { clearInterval(confirmTimer); confirmTimer = null; }
  }


  // Tùy chọn hợp lệ (bỏ dòng "-- Chọn --", rỗng, -1)
  const isRealOption = (o) => {
    const v = String(o.value || '').trim(), t = stripVN(o.textContent);
    return !o.disabled && v !== '' && v !== '-1' && t !== '' && !/^-*\s*(chon|tat ca)/.test(t);
  };
  // ===== TÌM POPUP (IFRAME) GIỐNG P104 =====
  const KHAM_SPEC = { id: 'dlgKhamifmView', srcMatch: 'NGT02K002_KhamBenhHoiBenh' };
  const PHIEU_KB_SPEC = { id: 'dlgPhieuKBifmView', srcMatch: 'NGT02K005_phieukhambenh' };
  const BENH_AN_SPEC  = { id: 'divDlgBenhAnDetailifmView', srcMatch: 'BAN01NK01_NoiKhoa' };
  const CA_LOGIN_SPEC = { id: 'divCALOGINifmView', srcMatch: 'CA_LOGIN_FORM_KYCAP' };
  const PHIEU_DT_SPEC = { id: 'divDlgPhieuDieuTriifmView', srcMatch: 'NGT02K015_PhieuDT' };

  // ===== CHỈ NHẬN POPUP ĐANG HIỂN THỊ & CÓ NỘI DUNG MỚI (v1.0) =====
  // HIS chỉ ẩn iframe khi đóng popup → phải bỏ qua khung cũ đã ẩn / tài liệu cũ
  const frameDoc = (f) => { try { return f ? f.contentDocument : null; } catch (_) { return null; } };
  function snapshotPopupDocs(spec) {
    return findPopups(spec).map(frameDoc).filter(Boolean);
  }
  // Chờ popup đang hiển thị có tài liệu MỚI (khác prevDocs). Sau graceMs vẫn cùng tài liệu cũ
  // nhưng popup đang hiện thì chấp nhận (HIS có thể dùng lại khung mà không tải lại).
  async function waitFreshPopupDoc(spec, extraSel, prevDocs, ready, timeout, label, graceMs = 5000) {
    const t0 = Date.now();
    return waitUntil(() => {
      const f = findPopup(spec) || (extraSel ? qsVisible(extraSel) : null);
      const d = frameDoc(f);
      if (!d || d.readyState !== 'complete' || !d.body) return null;
      if (prevDocs && prevDocs.includes(d) && Date.now() - t0 < graceMs) return null;
      return ready(d) ? d : null;
    }, timeout, label);
  }

  function findPopups(spec) {
    const out = [];
    for (const d of allDocs()) {
      if (spec.id) d.querySelectorAll(`[id="${spec.id}"]`).forEach((n) => out.push(n));
      if (spec.srcMatch) {
        d.querySelectorAll(`iframe[src*="${spec.srcMatch}"]`).forEach((n) => {
          if (!out.includes(n)) out.push(n);
        });
      }
    }
    return out;
  }
  const findPopup = (spec) => findPopups(spec).filter(visible).pop() || null;

  // ===== ĐỌC THÔNG TIN BỆNH NHÂN ĐANG CHỌN TRÊN LƯỚI NGOẠI TRÚ / NỘI TRÚ =====
  function readSelectedPatientFromGrid() {
    const res = { maBN: '', maBA: '', hoTen: '', ngaySinh: '', namSinh: '', tuoi: null, donViTuoi: 'Tuổi' };
    try {
      let row = null;
      for (const d of allDocs()) {
        row = d.querySelector('tr.jqgrow.ui-state-highlight, tr.jqgrow[aria-selected="true"]');
        if (row && visible(row)) break;
      }
      if (!row) return res;
      const getByDesc = (pats) => {
        for (const td of row.querySelectorAll('td[aria-describedby]')) {
          const ad = (td.getAttribute('aria-describedby') || '').toUpperCase();
          if (pats.some((p) => ad.endsWith('_' + p) || ad.includes(p))) {
            const v = (td.textContent || '').replace(/\s+/g, ' ').trim();
            if (v) return v;
          }
        }
        return '';
      };
      const getExact = (name) => {
        for (const td of row.querySelectorAll('td[aria-describedby]')) {
          const ad = (td.getAttribute('aria-describedby') || '').toUpperCase();
          if (ad.endsWith('_' + name)) { const v = (td.textContent || '').trim(); if (v) return v; }
        }
        return '';
      };
      res.khamBenhId = getExact('KHAMBENHID');
      res.hoSoBenhAnId = getExact('HOSOBENHANID');
      res.maBN = getByDesc(['MABENHNHAN', 'MABN']);
      res.maBA = getByDesc(['MABENHAN', 'SOBA']);
      res.hoTen = getByDesc(['TENBENHNHAN', 'HOTEN', 'TENNGUOIBENH']);
      res.ngaySinh = getByDesc(['NGAYSINH']);
      res.namSinh = getByDesc(['NAMSINH', 'NS']);
      const tuoiRaw = getByDesc(['TUOI']);
      const dvtRaw = getByDesc(['DONVITUOI', 'DVTUOI']);

      if (dvtRaw) res.donViTuoi = dvtRaw;
      if (tuoiRaw) {
        const m = /(\d+)/.exec(tuoiRaw);
        if (m) res.tuoi = parseInt(m[1], 10);
        if (/tháng|thang/i.test(tuoiRaw)) res.donViTuoi = 'Tháng';
        else if (/ngày|ngay/i.test(tuoiRaw)) res.donViTuoi = 'Ngày';
      }
      if (res.tuoi === null) {
        const yr = extractBirthYear(res.namSinh || res.ngaySinh);
        if (yr) res.tuoi = Math.max(0, new Date().getFullYear() - parseInt(yr, 10));
      }
    } catch (_) {}
    return res;
  }

  function calcEffectiveAgeYears(tuoiVal, donVi) {
    if (tuoiVal === '' || tuoiVal === null || tuoiVal === undefined || isNaN(Number(tuoiVal))) return null;
    const n = Number(tuoiVal);
    const u = stripVN(donVi || 'tuoi');
    if (u.includes('thang')) return n / 12;
    if (u.includes('ngay')) return n / 365;
    return n;
  }

  // =====================================================================
  // ===== BÁO CÁO TRỰC NGOÀI GIỜ & XUẤT POWERPOINT GIAO BAN (v1.0.2) =====
  // =====================================================================
  const RP_COLORS = {
    primary: '0F4C5C', accent: 'E36414', ink: '1B2A30', muted: '5F8D96',
    light: 'EEF4F5', border: 'DBE4E6', peach: 'F9C9A8', red: '9A031E', pink: 'FBE3D3', white: 'FFFFFF'
  };
  const RP_HEAD_FONT = 'Cambria';
  const RP_BODY_FONT = 'Calibri';

  // --- Chuẩn hoá chuỗi để so khớp (không dấu, bỏ hết ký tự không phải chữ/số) ---
  const rpPlain = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
  const rpKey = (s) => rpPlain(s).replace(/[^a-z0-9]/g, '');
  const rpClean = (s) => String(s || '').normalize('NFC').replace(/\s+/g, ' ').trim();
  const rpEsc = (s) => String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const rpCap = (s) => { const t = rpClean(s); return t ? t.charAt(0).toUpperCase() + t.slice(1) : ''; };
  const pad2 = (n) => String(n).padStart(2, '0');
  const fmtDMY = (d) => `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}`;
  const fmtHM = (d) => `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;

  // --- Ca trực ngoài giờ ---
  // • Ngày thường: mùa hè 15/04 → hết 14/10 bắt đầu 17h00; mùa đông bắt đầu 16h30; kết thúc 07h00 hôm sau
  // • Ngày nghỉ (Thứ 7, Chủ nhật, ngày lễ — v1.0.5): trực 24 giờ 07h00 → 06h59 hôm sau, hai mùa cùng giờ
  function rpIsSummer(d) {
    const md = (d.getMonth() + 1) * 100 + d.getDate();
    return md >= 415 && md <= 1014;
  }
  // Danh sách ngày lễ — gắn cứng năm 2027 (năm sau cập nhật thêm vào đây). Khoảng ngày tính cả 2 đầu.
  const RP_HOLIDAYS = [
    ['2027-01-01', '2027-01-03', 'Tết Dương lịch'],
    ['2027-02-04', '2027-02-10', 'Tết Nguyên đán'],
    ['2027-04-16', '2027-04-18', 'Giỗ Tổ Hùng Vương'],
    ['2027-04-30', '2027-05-03', 'Lễ 30/4 & 1/5'],
    ['2027-07-27', '2027-07-27', 'Ngày Tri ân 27/7'],
    ['2027-09-02', '2027-09-05', 'Quốc khánh 2/9'],
    ['2027-11-24', '2027-11-24', 'Ngày Văn hóa 24/11']
  ];
  const rpYMD = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  function rpHolidayName(d) {
    const k = rpYMD(d);
    const h = RP_HOLIDAYS.find(([a, b]) => k >= a && k <= b);
    return h ? h[2] : '';
  }
  // Loại ngày: '' = ngày thường; còn lại là tên ngày nghỉ (ưu tiên tên ngày lễ)
  function rpOffDayName(d) {
    const hol = rpHolidayName(d);
    if (hol) return hol;
    const wd = d.getDay();
    if (wd === 6) return 'Thứ 7';
    if (wd === 0) return 'Chủ nhật';
    return '';
  }
  function rpShiftStartOn(day) {
    const d = new Date(day.getFullYear(), day.getMonth(), day.getDate());
    if (rpOffDayName(d)) d.setHours(7, 0, 0, 0);
    else if (rpIsSummer(d)) d.setHours(17, 0, 0, 0);
    else d.setHours(16, 30, 0, 0);
    return d;
  }
  // Trước giờ bắt đầu ca hôm nay (kể cả giờ hành chính) → ca trực đêm vừa qua; sau giờ bắt đầu → ca đang diễn ra
  function autoReportShift(now = new Date()) {
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startToday = rpShiftStartOn(today);
    let start;
    if (now >= startToday) start = startToday;
    else {
      const y = new Date(today); y.setDate(y.getDate() - 1);
      start = rpShiftStartOn(y);
    }
    const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 1, 7, 0, 0, 0);
    const summer = rpIsSummer(start);
    const offName = rpOffDayName(start);
    const endShow = offName ? new Date(end.getTime() - 60 * 1000) : end; // ngày nghỉ hiển thị 06:59
    return {
      start, end, summer, offDay: !!offName, dayType: offName,
      key: `${start.getFullYear()}${pad2(start.getMonth() + 1)}${pad2(start.getDate())}`,
      label: `${fmtHM(start)} ${fmtDMY(start)} → ${fmtHM(endShow)} ${fmtDMY(endShow)} (${offName || (summer ? 'giờ mùa hè' : 'giờ mùa đông')})`
    };
  }
  // v1.5.6: phiên trực tự chọn (Bắt đầu, Kết thúc). Mã ca = ngày bắt đầu (như cũ) nên dữ liệu ca đã lưu vẫn đọc được.
  // Giữ phiên tự chọn đến khi sang phiên trực mới theo quy tắc cũ, khi đó tự về phiên gần nhất.
  const K_RP_SESSION = 'bct.report.session.v1'; // { start, end, autoKey }
  function makeReportShift(start, end) {
    const offName = rpOffDayName(start);
    return {
      start, end, summer: rpIsSummer(start), offDay: !!offName, dayType: offName, custom: true,
      key: `${start.getFullYear()}${pad2(start.getMonth() + 1)}${pad2(start.getDate())}`,
      label: `${fmtHM(start)} ${fmtDMY(start)} → ${fmtHM(end)} ${fmtDMY(end)}`
    };
  }
  function getReportShift(now) {
    if (now) return autoReportShift(now);
    const a = autoReportShift();
    const s = readJSON(K_RP_SESSION, null);
    if (s && s.autoKey === a.key && Number(s.start) && Number(s.end) > Number(s.start)) return makeReportShift(new Date(Number(s.start)), new Date(Number(s.end)));
    return a;
  }
  const caseTime = (c) => Number(c && (c.createdAt || c.updatedAt)) || 0;
  const caseInShift = (c, sh) => { const t = caseTime(c); return t >= sh.start.getTime() && t < sh.end.getTime(); };

  // --- Chẩn đoán: bỏ mã ICD, bỏ chữ "khác", bỏ ", không xác định" ---
  // 1.1.1: quy tắc làm gọn chẩn đoán (user 2026-12-22)
  const DX_KEEP_BENH = /^bệnh\s+phổi\s+tắc\s+nghẽn\s+m[ạã]n\s+tính/iu;   // giữ chữ "Bệnh"
  function cleanDxName(s) {
    let x = rpClean(s);
    if (!x) return '';
    x = x.replace(/^[A-Z]\d{2}(?:\.\d{1,3})?\s*[*†]?\s*[-–:]?\s*/i, '');
    const goc = x.replace(/[\s,.;:–-]+$/g, '').trim();
    x = x.replace(/[,;]?\s*không\s+rõ\s+nguyên\s+nhân(?=$|[\s,.;)])/giu, '');
    x = x.replace(/[,;]?\s*tác\s+nhân\s+không\s+xác\s+định(?=$|[\s,.;)])/giu, '');   // 1.1.2
    x = x.replace(/[,;]?\s*không\s+xác\s+định(?=$|[\s,.;)])/giu, '');
    x = x.replace(/(^|[\s(,;])(?:vô\s+căn|nguyên\s+phát)(?=$|[\s,.;)])/giu, '$1');
    x = x.replace(/(^|\s)khác(?=$|[\s,.;)])/giu, '$1');
    const tidy = (t) => t.replace(/\(\s*[,;]?\s*\)/g, '').replace(/\s+/g, ' ').replace(/\s+([,.;)])/g, '$1').replace(/\(\s+/g, '(')
      .replace(/[\s,.;:–-]+$/g, '').replace(/^[\s,.;:–-]+/g, '').trim();
    x = tidy(x);
    x = tidy(x.replace(/[,;]\s*tác\s+nhân$/iu, ''));   // 1.1.2: chẩn đoán đã lưu từ bản trước
    if (!DX_KEEP_BENH.test(x)) x = tidy(x.replace(/^bệnh(?:\s+lý)?(?=\s|$)/iu, ''));
    if (!x) x = goc;
    return rpCap(x);
  }
  const cleanDxList = (dx) => uniqList((dx || []).map(cleanDxName).filter(Boolean));
  function splitDxList(raw) {
    return String(raw || '').split(/[;\n]+/).map(cleanDxName).filter(Boolean);
  }
  function uniqList(arr) {
    const out = [], seen = new Set();
    arr.forEach((x) => { const k = rpKey(x); if (k && !seen.has(k)) { seen.add(k); out.push(x); } });
    return out;
  }

  // --- Lọc bỏ kết quả khám bình thường (bổ sung cụm vào danh sách này nếu cần) ---
  const NORMAL_PHRASES = [
    'benh nhan tinh tiep xuc tot', 'tinh tiep xuc tot', 'tiep xuc tot',
    'da niem mac hong', 'niem mac hong', 'da hong',
    'khong phu khong xuat huyet duoi da', 'khong phu', 'khong xuat huyet duoi da', 'khong xuat huyet',
    'tuyen giap khong to', 'hach ngoai vi khong to', 'hach ngoai vi khong so thay', 'hach ngoai vi khong so thay to',
    'tim t1 t2 ro', 't1 t2 ro', 'tim deu', 'tim nhip deu', 'tim nhip deu ro', 'nhip tim deu', 'tim deu ro',
    'phoi thong khi ro', 'phoi thong khi tot', 'phoi thong khi duoc', 'phoi thong khi ro 2 ben', 'phoi thong khi deu 2 ben',
    'phoi ri rao phe nang em', 'ri rao phe nang em', 'ri rao phe nang em diu',
    'khong co rale', 'khong rale', 'khong co ral', 'khong ral', 'khong co ran', 'khong ran', 'khong nghe ran',
    'phoi khong rale', 'phoi khong ral', 'phoi khong ran', 'phoi khong co rale', 'phoi khong co ran',
    'bung mem khong chuong', 'bung mem', 'khong chuong', 'bung khong chuong',
    'gan lach khong to', 'gan lach khong so thay', 'gan lach khong so thay to',
    'mach quay bat ro', 'mach ngoai vi bat ro'
  ].map(rpKey).sort((a, b) => b.length - a.length);
  function isNormalSegment(seg) {
    let k = rpKey(seg);
    if (!k) return true;
    for (const p of NORMAL_PHRASES) {
      if (!p) continue;
      while (k.includes(p)) k = k.replace(p, '');
      if (!k) return true;
    }
    return !k;
  }
  function filterAbnormal(text) {
    const src = String(text || '').normalize('NFC')
      .replace(/\bT1\s*,\s*T2\b/gi, 'T1 T2');
    const segs = src.split(/[,.;\n]+/).map(rpClean).filter(Boolean);
    const keep = segs.filter((s) => !isNormalSegment(s));
    return keep.length ? rpCap(keep.join(', ')) : 'Không ghi nhận bất thường';
  }

  // --- Tuổi hiển thị: < 72 tháng ghi "tháng", còn lại ghi "tuổi" ---
  function parseDMY(s) {
    const m = /(\d{1,2})\s*[\/.-]\s*(\d{1,2})\s*[\/.-]\s*(\d{4})/.exec(String(s || ''));
    if (!m) return null;
    const d = new Date(+m[3], +m[2] - 1, +m[1]);
    return isNaN(d) ? null : d;
  }
  function ageLabel(dob, at, fallback) {
    if (dob instanceof Date && !isNaN(dob)) {
      const ref = at instanceof Date && !isNaN(at) ? at : new Date();
      let months = (ref.getFullYear() - dob.getFullYear()) * 12 + (ref.getMonth() - dob.getMonth());
      if (ref.getDate() < dob.getDate()) months -= 1;
      if (months < 0) months = 0;
      // Quy ước bệnh án: dưới 72 tháng ghi tháng, còn lại tuổi = năm vào viện − năm sinh
      return months < 72 ? `${months} tháng` : `${ref.getFullYear() - dob.getFullYear()} tuổi`;
    }
    const f = rpClean(fallback);
    if (!f) return '';
    return /^\d+$/.test(f) ? `${f} tuổi` : f;
  }
  const normGender = (g) => {
    const k = rpPlain(g);
    if (/\bnu\b/.test(k)) return 'Nữ';
    if (/\bnam\b/.test(k)) return 'Nam';
    return rpCap(g);
  };

  // =====================================================================
  // ===== v1.0.7: LẤY BN NHẬP VIỆN TỪ LƯỚI DANH SÁCH TRANG CHỦ (KHÁM BỆNH) =====
  // Quét lưới → lọc dòng có "Nhập viện" trong ca trực → mở từng popup Khám bệnh để ĐỌC (không sửa, không lưu)
  // =====================================================================
  function parseDMYHM(s) {
    const m = /(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/.exec(String(s || ''));
    if (!m) return null;
    const d = new Date(+m[3], +m[2] - 1, +m[1], m[4] ? +m[4] : 0, m[5] ? +m[5] : 0);
    return isNaN(d) ? null : { d, hasTime: !!m[4] };
  }
  const cellText = (td) => (td.textContent || '').replace(/\s+/g, ' ').trim();
  function rowCellsByDesc(row) {
    return [...row.querySelectorAll('td[aria-describedby]')].map((td) => ({
      key: (td.getAttribute('aria-describedby') || '').toUpperCase(), text: cellText(td), td
    }));
  }
  const pickCell = (cells, pats) => {
    for (const p of pats) { const c = cells.find((x) => p.test(x.key) && x.text); if (c) return c.text; }
    return '';
  };
  // Lưới danh sách BN trang chủ: tài liệu có nhiều dòng jqGrid kèm cột Mã BN
  function mainGridRows() {
    let best = [];
    for (const d of allDocs()) {
      const fe = d.defaultView && d.defaultView.frameElement;
      if (fe && !visible(fe)) continue;
      const rows = [...d.querySelectorAll('tr.jqgrow')].filter((r) => visible(r) &&
        r.querySelector('td[aria-describedby$="_MABENHNHAN" i], td[aria-describedby$="_MABN" i]'));
      if (rows.length > best.length) best = rows;
    }
    return best;
  }
  // HIS (grdDSBenhNhan): THOIGIANBD = giờ bắt đầu khám, NGAYTIEPNHAN = giờ tiếp nhận
  const RE_TIME_PREF = [/_THOIGIANBD$/, /RAVIEN|KETTHUC|NHAPVIEN/, /_NGAYTIEPNHAN$|TIEPNHAN|VAOVIEN|THOIGIANKHAM|NGAYKHAM/, /NGAY|THOIGIAN|TG/];
  function rowAdmitTime(cells) {
    for (const re of RE_TIME_PREF) {
      for (const c of cells) {
        if (!re.test(c.key)) continue;
        const t = parseDMYHM(c.text);
        if (t && t.hasTime) return t.d;
      }
    }
    for (const c of cells) { const t = parseDMYHM(c.text); if (t && t.hasTime) return t.d; }
    return null;
  }
  // Danh sách BN có xử trí Nhập viện trong ca trực (đọc trên lưới đang hiện)
  function scanGridAdmissions(sh) {
    const rows = mainGridRows();
    const out = { rows: rows.length, items: [], outShift: 0, noTime: 0, hasXuTriCol: false };
    const seen = new Set();
    for (const r of rows) {
      const cells = rowCellsByDesc(r);
      // HIS: XUTRIKHAMBENHID / HINHTHUCXUTRIID = 6 là "6 - Nhập viện"
      const xtId = cells.find((c) => /_XUTRIKHAMBENHID$/.test(c.key)) || cells.find((c) => /_HINHTHUCXUTRIID$/.test(c.key));
      let isAdmit;
      if (xtId) { out.hasXuTriCol = true; isAdmit = xtId.text === '6'; }
      else {
        const xt = cells.filter((c) => /XUTRI|HUONGXULY|KETQUAKHAM|KETLUAN/.test(c.key));
        if (xt.length) out.hasXuTriCol = true;
        isAdmit = (xt.length ? xt : cells).some((c) => /nhap vien|vao vien dieu tri|chuyen noi tru/.test(stripVN(c.text)));
      }
      if (!isAdmit) continue;
      const maBN = pickCell(cells, [/_MABENHNHAN$/, /_MABN$/]);
      if (!maBN || seen.has(maBN)) continue;
      const t = rowAdmitTime(cells);
      if (t && (t < sh.start || t >= sh.end)) { out.outShift++; continue; }
      if (!t) out.noTime++;
      seen.add(maBN);
      out.items.push({
        maBN, rowId: r.id,
        hoTen: pickCell(cells, [/TENBENHNHAN|HOTEN|TENNGUOIBENH/]),
        gioiTinh: pickCell(cells, [/GIOITINH/]),
        ngaySinh: pickCell(cells, [/NGAYSINH/]) || pickCell(cells, [/NAMSINH/]),
        tuoi: pickCell(cells, [/_TUOI$/]),
        diaChi: pickCell(cells, [/DIACHI/]),
        khoa: '', // lưới trang chủ không có cột Khoa → đọc trên phiếu khi Đọc phiếu
        khamBenhId: rowHiddenId(r, cells, 'KHAMBENHID'), hoSoBenhAnId: rowHiddenId(r, cells, 'HOSOBENHANID'),
        vaoVien: t ? t.getTime() : null
      });
    }
    return out;
  }
  // Chọn đúng dòng BN trên lưới trang chủ
  async function selectMainGridRow(item) {
    const row = mainGridRows().find((r) => rowCellsByDesc(r).some((c) => /_MABENHNHAN$|_MABN$/.test(c.key) && c.text === item.maBN));
    if (!row) throw new Error(`Không thấy dòng BN ${item.maBN} trên lưới`);
    const td = [...row.querySelectorAll('td')].find((c) => visible(c) && cellText(c) && !c.querySelector('input')) || row.querySelector('td');
    clickEl(td);
    try {
      const w = row.ownerDocument.defaultView;
      const $p = w.jQuery || w.$;
      const tbl = row.closest('table.ui-jqgrid-btable');
      if ($p && tbl && row.id && row.getAttribute('aria-selected') !== 'true') $p(tbl).jqGrid('setSelection', row.id, true);
    } catch (_) {}
    await waitUntil(() => String(readSelectedPatientFromGrid().maBN || '').trim() === item.maBN, 5000, `chọn dòng BN ${item.maBN}`);
    await sleep(500);
  }
  // Đóng popup Khám bệnh KHÔNG lưu (nếu HIS hỏi lưu → chọn Không/Hủy)
  async function closeKhamPopupNoSave(doc) {
    const fe = doc.defaultView && doc.defaultView.frameElement;
    const box = fe && fe.closest('.jBox-wrapper, [id^="jBoxID"], .ui-dialog');
    const btn = (box && box.querySelector('.jBox-closeButton, .ui-dialog-titlebar-close')) ||
      doc.querySelector('#btnDong, #btnClose, #btn_Close') || byText(['đóng'], doc, 'button, a');
    if (btn) clickEl(btn);
    for (let k = 0; k < 20; k++) {
      await sleep(200);
      for (const d of allDocs()) {
        const cancel = [...d.querySelectorAll('#alertify-cancel, .alertify-button-cancel')].find(visible);
        if (cancel) { log('  ↩ HIS hỏi khi đóng → chọn Không/Hủy (không lưu)'); clickEl(cancel); }
      }
      if (!fe || !fe.isConnected || !visible(fe)) return true;
    }
    return false;
  }
  // Mở popup Khám bệnh của BN đang chọn và ĐỌC nội dung phiếu (không điền, không lưu)
  // Tên khoa đang chọn trong ô Khoa (bỏ Lãnh đạo khoa, Xử trí, Đối tượng...)
  // Nhận theo mã khoa (KHOA_CODES) hoặc tên khoa Cấp 1; ô có thể là <select> hoặc ô ẩn chứa mã
  function khoaByCodeOrName(val, text) {
    const khoas = RP_KHOA_LIST;
    const v = String(val || '').trim(), t = stripVN(text || '');
    const byCode = khoas.find((k) => (KHOA_CODES[k.id] || k.maKhoa) && String(KHOA_CODES[k.id] || k.maKhoa) === v);
    if (byCode) return byCode.tenKhoa;
    if (t) {
      const byName = khoas.find((k) => { const n = stripVN(k.tenKhoa); return t === n || t.includes(n) || khoaNameMatches(text, k.tenKhoa); });
      if (byName) return byName.tenKhoa;
    }
    return '';
  }
  // v1.2.0: chỉ đọc ô Khoa nhập viện #cboKHOA trong popup Xử trí (bỏ dò mọi ô có chữ KHOA)
  function khoaFromDoc(d) {
    if (!d) return '';
    const sel = d.querySelector('#cboKHOA');
    if (!sel || sel.tagName !== 'SELECT') return '';
    const o = sel.options[sel.selectedIndex];
    if (!o || !isRealOption(o)) return '';
    const k = khoaByCodeOrName(o.value, o.textContent);
    if (k) return k;
    // Khoa ngoài 4 khoa Cấp 1 (Ngoại, Sản...) → lấy đúng tên HIS đang chọn
    const raw = rpClean(o.textContent).replace(/^\s*\d+\s*[-–:]\s*/, '');
    return raw && !/kham benh/.test(stripVN(raw)) ? rpCap(raw) : '';
  }
  // v1.0.1: trong lúc chờ popup Khám bệnh / Xử trí mở, tự bấm Đồng ý MỌI hộp thông báo/xác nhận HIS (vd BN còn thuốc), ghi nội dung vào log.
  // Chỉ chạy giữa lúc bấm nút và lúc popup mở xong; tắt trước khi đóng popup (đóng vẫn chọn Không lưu).
  function startAcceptAllDialogs(tag) {
    const okWords = ['đồng ý', 'ok', 'có', 'yes', 'tiếp tục', 'xác nhận', 'chấp nhận'];
    const findOk = () => {
      for (const d of allDocs()) {
        for (const b of d.querySelectorAll('#alertify-ok, .alertify-button-ok, .jBox-Confirm-button-submit, .bootbox .modal-footer .btn-primary')) {
          if (visible(b) && !b.closest('.alertify-hidden')) return b;
        }
        for (const b of d.querySelectorAll('.ui-dialog .ui-dialog-buttonpane button')) {
          if (!visible(b)) continue;
          const t = norm(b.textContent);
          if (okWords.includes(t)) return b;
        }
      }
      return null;
    };
    const msgOf = (b) => {
      const box = b.closest('.alertify, .jBox-container, .bootbox, .ui-dialog') || b.ownerDocument;
      const m = box.querySelector('.alertify-message, .jBox-content, .bootbox-body, .ui-dialog-content') || box;
      return String(m.textContent || '').replace(/\s+/g, ' ').trim();
    };
    let last = 0;
    const timer = setInterval(() => {
      if (Date.now() - last < 300) return;
      const b = findOk();
      if (!b) return;
      last = Date.now();
      log(`  ☑ ${tag}: HIS hỏi «${msgOf(b).slice(0, 200) || '(trống)'}» → bấm Đồng ý`);
      clickEl(b);
    }, 150);
    return () => clearInterval(timer);
  }
  async function readPhieuFromKhamPopup(item) {
    await selectMainGridRow(item);
    const lbl = (sel) => { const n = qs(sel); return n ? String(n.textContent || n.value || '').replace(/\s+/g, ' ').trim() : ''; };
    const gioiTinh = item.gioiTinh || lbl('#lblMSG_GIOITINH');
    const diaChi = item.diaChi || lbl('#lblMSG_DIACHI');
    const prev = snapshotPopupDocs(KHAM_SPEC);
    const btnExam = await waitUntil(() => qs('#toolbarIdbtnExam'), 8000, 'nút Khám bệnh (#toolbarIdbtnExam)');
    const stopAcc = startAcceptAllDialogs('Mở Khám bệnh');
    let doc;
    try {
      clickEl(btnExam);
      doc = await waitFreshPopupDoc(KHAM_SPEC, null, prev,
        (d) => String((d.querySelector('#txtMABENHNHAN') || {}).value || '').trim() === item.maBN && d.querySelector('#txtCHANDOANBANDAU'),
        20000, `popup Khám bệnh của BN ${item.maBN}`, 8000);
    } finally { stopAcc(); }
    await sleep(700);
    const v = (sel) => { const n = doc.querySelector(sel); return n ? String(n.value || n.textContent || '').trim() : ''; };
    const vAny = (sels) => { for (const s2 of sels) { const x = v(s2); if (x) return x; } return ''; };
    let lyDo = v('#txtLYDOVAOVIEN'), quaTrinh = v('#txtQUATRINHBENHLY');
    if (!lyDo && !quaTrinh) {
      const tab = doc.querySelector('#liHoiBenh > a');
      if (tab) { clickEl(tab); await sleep(600); lyDo = v('#txtLYDOVAOVIEN'); quaTrinh = v('#txtQUATRINHBENHLY'); }
    }
    const data = {
      hoTen: v('#txtTENBENHNHAN') || v('#txtHOTEN') || item.hoTen,
      ngaySinh: v('#txtNGAYSINH') || item.ngaySinh,
      tuoi: v('#txtTUOI') || item.tuoi,
      lyDo, quaTrinh,
      tsBanThan: vAny(['#txtTIENSUBENH_BANTHAN', '#txtTIENSUBANTHAN', '#txtTIENSU_BANTHAN', '#txtTIENSUBENHBANTHAN']),
      tsGiaDinh: vAny(['#txtTIENSUBENH_GIADINH', '#txtTIENSUGIADINH', '#txtTIENSU_GIADINH', '#txtTIENSUBENHGIADINH']),
      toanThan: v('#txtKHAMBENH_TOANTHAN'), boPhan: v('#txtKHAMBENH_BOPHAN'),
      cdBanDau: v('#txtCHANDOANBANDAU'),
      dxChinh: v('#txtCHANDOANRAVIEN'), dxKem: v('#txtCHANDOANRAVIEN_KEMTHEO') || v('#txtCHANDOANRAVIEN_KHAC'),
      mach: v('#txtKHAMBENH_MACH'), nhiet: v('#txtKHAMBENH_NHIETDO'), haH: v('#txtKHAMBENH_HUYETAP_HIGH'), haL: v('#txtKHAMBENH_HUYETAP_LOW'),
      nhipTho: v('#txtKHAMBENH_NHIPTHO'), canNang: v('#txtKHAMBENH_CANNANG')
    };
    // Khoa nhập viện: lưới trang chủ không có cột Khoa → luôn mở popup Xử trí để đọc #cboKHOA (chỉ đọc, đóng không lưu)
    let khoa = item.khoa || '';
    if (!khoa) {
      try {
        const prevKb = snapshotPopupDocs(PHIEU_KB_SPEC);
        const bx = doc.querySelector('#btnXutri');
        if (bx) {
          let kbDoc;
          const stopAcc2 = startAcceptAllDialogs('Mở Xử trí');
          try {
            clickEl(bx);
            kbDoc = await waitFreshPopupDoc(PHIEU_KB_SPEC, null, prevKb, (d) => d.querySelector('#cboXUTRIKHAMBENHID'), 15000, 'popup Xử trí (đọc Khoa)', 6000);
            try { khoa = await waitUntil(() => khoaFromDoc(kbDoc), 5000, 'ô Khoa nhập viện'); } catch (e) { if (stopFlag) throw e; }
          } finally { stopAcc2(); }
          if (khoa) {
            const inC1 = RP_KHOA_LIST.some((k) => rpKey(k.tenKhoa) === rpKey(khoa));
            log(`  🏥 Khoa nhập viện: ${khoa}${inC1 ? '' : ' (ngoài 4 khoa Cấp 1)'}`);
          }
          if (!khoa) {
            log('  ⚠ Không đọc được Khoa ở ô #cboKHOA trong popup Xử trí — bạn chọn khoa tay ở danh sách BN.');
          }
          const c2 = await closeKhamPopupNoSave(kbDoc);
          if (!c2) log('  ⚠ Chưa tự đóng được popup Xử trí — bạn bấm Đóng (không lưu) giúp');
          await sleep(400);
        }
      } catch (e) { if (stopFlag) throw e; log('  ⚠ Không đọc được Khoa ở Xử trí: ' + e.message); }
    }
    const closed = await closeKhamPopupNoSave(doc);
    if (!closed) log(`  ⚠ Chưa tự đóng được popup Khám bệnh của ${item.maBN} — bạn bấm Đóng (không lưu) giúp`);
    const vao = item.vaoVien ? new Date(item.vaoVien) : null;
    const dob = parseDMY(data.ngaySinh);
    let dx = [];
    if (data.dxChinh) dx.push(cleanDxName(data.dxChinh));
    dx = uniqList(dx.concat(splitDxList(data.dxKem)).filter(Boolean));
    if (!dx.length) dx = splitDxList(data.cdBanDau);
    return {
      id: 'grid_' + item.maBN + '_' + (item.vaoVien || 'x'),
      fromGrid: true, maBN: item.maBN,
      hoTen: rpClean(data.hoTen).toUpperCase(),
      gioiTinh: normGender(gioiTinh),
      tuoi: ageLabel(dob, vao, data.tuoi),
      ngaySinh: dob ? fmtDMY(dob) : rpClean(data.ngaySinh),
      diaChi: rpClean(diaChi),
      vaoVien: item.vaoVien,
      khoa: khoa || '—',
      lyDo: rpCap(data.lyDo), quaTrinh: rpCap(data.quaTrinh),
      tsBanThan: rpClean(data.tsBanThan), tsGiaDinh: rpClean(data.tsGiaDinh),
      toanThan: filterAbnormal(data.toanThan), boPhan: filterAbnormal(data.boPhan),
      vitals: { mach: data.mach, nhiet: data.nhiet, haH: data.haH, haL: data.haL, nhipTho: data.nhipTho, canNang: data.canNang },
      dx, chuyenTuyen: false
    };
  }

  // v1.5.0: chỉ tính BN nhập viện vào 4 khoa nội trú (HSCC, Nội, Nhi, Truyền nhiễm)
  function inpatientKhoaKey(name) {
    const t = stripVN(name).replace(/^khoa\s+/, '').trim();
    if (!t || t === '—' || t === '-') return '';
    if (/^(hoi suc|hscc)/.test(t)) return 'hscc';
    if (/^truyen nhiem/.test(t)) return 'tn';
    if (/^nhi(\b|$)/.test(t)) return 'nhi';
    if (/^noi(\s+khoa|\s+tong hop)?$/.test(t) || /^noi\s*[-–(]/.test(t)) return 'noi';
    return '';
  }
  const khoaUnknown = (k) => { const t = String(k || '').trim(); return !t || t === '—' || t === '-'; };

  // --- Ca Phiếu Khám (lưu trên máy) → dữ liệu báo cáo ---
  function caseToReportPatient(c) {
    const d = c.data || {};
    const vao = new Date(caseTime(c));
    const dob = parseDMY(c.ngaySinh);
    let dx = [];
    if (c.chanDoanChinhTen) dx.push(cleanDxName(c.chanDoanChinhTen));
    dx = dx.concat(splitDxList(c.chanDoanKemTheo));
    dx = uniqList(dx.filter(Boolean));
    if (!dx.length) dx = splitDxList(d.chanDoanBanDau);
    return {
      hoTen: rpClean(c.hoTen).toUpperCase(),
      gioiTinh: normGender(c.gioiTinh),
      tuoi: ageLabel(dob, vao, c.tuoi),
      ngaySinh: dob ? fmtDMY(dob) : rpClean(c.ngaySinh),
      diaChi: rpClean(c.diaChi),
      vaoVien: vao,
      khoa: rpClean(c.tenKhoa),
      lyDo: rpCap(d.lyDoVaoVien),
      quaTrinh: rpCap(d.quaTrinhBenhLy),
      tsBanThan: rpClean(d.tienSuBanThan),
      tsGiaDinh: rpClean(d.tienSuGiaDinh),
      toanThan: filterAbnormal(d.khamToanThan),
      boPhan: filterAbnormal(d.khamBoPhan),
      vitals: { mach: d.mach, nhiet: d.nhietDo, haH: d.haHigh, haL: d.haLow, nhipTho: d.nhipTho, canNang: d.canNang },
      dx,
      chuyenTuyen: false
    };
  }

  // --- Sinh hiệu bất thường (tô đỏ trên slide) ---
  function vitalAbnormal(kind, v, p) {
    const n = Number(String(v ?? '').replace(',', '.'));
    if (!isFinite(n) || !String(v ?? '').trim()) return false;
    const isChild = /tháng/.test(p.tuoi || '') || (parseInt(p.tuoi, 10) < 16);
    if (kind === 'nhiet') return n >= 37.5 || n < 35.5;
    if (isChild) return false;
    if (kind === 'mach') return n > 100 || n < 60;
    if (kind === 'nhipTho') return n > 24 || n < 12;
    return false;
  }
  function haAbnormal(p) {
    const h = Number(p.vitals.haH), l = Number(p.vitals.haL);
    if (!h || !l) return false;
    const isChild = /tháng/.test(p.tuoi || '') || (parseInt(p.tuoi, 10) < 16);
    if (isChild) return false;
    return h >= 140 || l >= 90 || h < 90 || l < 60;
  }

  // --- v1.3.0: Dựng file Excel (.xlsx) tối giản bằng JSZip có sẵn trong thư viện PowerPoint ---
  async function buildXlsxBlob(sheets) {
    const Z = (typeof JSZip !== 'undefined') ? JSZip : (window.JSZip || null);
    if (!Z) throw new Error('Chưa nạp được thư viện nén (JSZip, đi kèm PptxGenJS).');
    const x = (v) => String(v ?? '').replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch])).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
    const col = (i) => { let s = ''; i++; while (i) { const r = (i - 1) % 26; s = String.fromCharCode(65 + r) + s; i = Math.floor((i - 1) / 26); } return s; };
    const sheetXml = (rows) => {
      const body = rows.map((r, ri) => `<row r="${ri + 1}">` + (r || []).map((v, ci) => {
        const ref = col(ci) + (ri + 1);
        if (typeof v === 'number' && isFinite(v)) return `<c r="${ref}"><v>${v}</v></c>`;
        if (v === '' || v == null) return '';
        return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${x(v)}</t></is></c>`;
      }).join('') + '</row>').join('');
      return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${body}</sheetData></worksheet>`;
    };
    const zip = new Z();
    zip.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`);
    zip.file('_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
    zip.file('xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map(([name], i) => `<sheet name="${x(String(name).slice(0, 31))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`);
    zip.file('xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}</Relationships>`);
    sheets.forEach(([, rows], i) => zip.file(`xl/worksheets/sheet${i + 1}.xml`, sheetXml(rows)));
    return zip.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }

  // --- Dựng file PowerPoint ---
  function buildGiaoBanPptx(rp) {
    const Lib = (typeof PptxGenJS !== 'undefined') ? PptxGenJS : (window.PptxGenJS || null);
    if (!Lib) throw new Error('Chưa nạp được thư viện PowerPoint (PptxGenJS). Kiểm tra mạng tới cdn.jsdelivr.net.');
    const C = RP_COLORS;
    const pptx = new Lib();
    pptx.layout = 'LAYOUT_WIDE'; // 13.33 x 7.5 in
    pptx.title = 'Giao ban khối Nội';
    pptx.defineSlideMaster({
      title: 'BCT_CONTENT',
      background: { color: C.white },
      slideNumber: { x: 12.3, y: 7.0, w: 0.6, h: 0.3, fontFace: RP_BODY_FONT, fontSize: 9, color: C.muted, align: 'right' }
    });
    const W = 13.333;
    const title = (s, text, sub) => {
      s.addText(text, { x: 0.5, y: 0.35, w: sub ? 9.3 : 12.3, h: 0.75, fontFace: RP_HEAD_FONT, fontSize: 30, bold: true, color: C.primary, fit: 'shrink', margin: 0 });
      if (sub) s.addText(sub, { x: 9.8, y: 0.35, w: 3.0, h: 0.75, fontFace: RP_BODY_FONT, fontSize: 13, color: C.muted, align: 'right', valign: 'middle', margin: 0 });
    };
    const sh = rp.shift;

    // 1. Bìa
    {
      const s = pptx.addSlide();
      s.background = { color: C.primary };
      s.addShape(pptx.ShapeType.roundRect, { x: 0.8, y: 1.0, w: 0.8, h: 0.8, fill: { color: C.accent }, line: { color: C.accent }, rectRadius: 0.15 });
      s.addText('+', { x: 0.8, y: 1.0, w: 0.8, h: 0.8, fontFace: RP_BODY_FONT, fontSize: 36, bold: true, color: C.white, align: 'center', valign: 'middle', margin: 0 });
      s.addText('GIAO BAN KHỐI NỘI', { x: 0.8, y: 2.0, w: 11.7, h: 1.6, fontFace: RP_HEAD_FONT, fontSize: 44, bold: true, color: C.white, valign: 'middle', margin: 0 });
      const d = sh.start;
      s.addText(`Ngày ${pad2(d.getDate())} tháng ${pad2(d.getMonth() + 1)} năm ${d.getFullYear()}`, { x: 0.8, y: 3.8, w: 11.7, h: 0.6, fontFace: RP_BODY_FONT, fontSize: 20, color: C.white, margin: 0 });
      s.addText(`Ca trực: ${sh.label}`, { x: 0.8, y: 4.4, w: 11.7, h: 0.5, fontFace: RP_BODY_FONT, fontSize: 14, color: C.peach, margin: 0 });
    }

    // 2. Thành phần trực
    {
      const s = pptx.addSlide({ masterName: 'BCT_CONTENT' });
      title(s, 'I. Thành phần trực');
      const roles = [
        ['TRỰC LÃNH ĐẠO', 'lanhDao'], ['TRỰC KHỐI NỘI', 'khoiNoi'],
        ['TRỰC CÁC KHOA', 'cacKhoa'], ['ĐIỀU DƯỠNG CHUNG', 'dieuDuong'],
        ['X-QUANG', 'xQuang'], ['SIÊU ÂM', 'sieuAm'],
        ['XÉT NGHIỆM', 'xetNghiem'], ['KẾ TOÁN', 'keToan']
      ];
      roles.forEach(([label, key], i) => {
        const col = i % 2, row = Math.floor(i / 2);
        const x = 0.5 + col * 6.2, y = 1.35 + row * 1.38, w = 6.0, h = 1.18;
        const dark = i < 2;
        s.addShape(pptx.ShapeType.roundRect, { x, y, w, h, fill: { color: dark ? C.primary : C.light }, line: { color: dark ? C.primary : C.light }, rectRadius: 0.08 });
        s.addShape(pptx.ShapeType.ellipse, { x: x + 0.3, y: y + 0.29, w: 0.6, h: 0.6, fill: { color: dark ? C.accent : C.primary }, line: { color: dark ? C.accent : C.primary } });
        s.addText(String(i + 1), { x: x + 0.3, y: y + 0.29, w: 0.6, h: 0.6, fontFace: RP_BODY_FONT, fontSize: 16, bold: true, color: C.white, align: 'center', valign: 'middle', margin: 0 });
        s.addText([
          { text: label, options: { fontSize: 11, bold: true, color: dark ? C.peach : C.muted, breakLine: true } },
          { text: rpClean(rp.thanhPhan[key]) || ' ', options: { fontSize: 17, bold: true, color: dark ? C.white : C.ink } }
        ], { x: x + 1.15, y, w: w - 1.35, h, fontFace: RP_BODY_FONT, valign: 'middle', margin: 0, fit: 'shrink' });
      });
    }

    // 3. Tình hình bệnh nhân
    {
      const s = pptx.addSlide({ masterName: 'BCT_CONTENT' });
      title(s, 'II. Tình hình bệnh nhân');
      const stats = [
        [String(rp.soTuVong || 0), 'Tử vong', false],
        [String(rp.soChuyenTuyen || 0), 'Chuyển viện', false],
        ['0', 'Xin về', false],
        [String(rp.patients.length), 'Bệnh nhân vào', true]
      ];
      stats.forEach(([n, label, hi], i) => {
        const y = 1.35 + i * 1.15;
        s.addShape(pptx.ShapeType.roundRect, { x: 0.5, y, w: 3.9, h: 0.98, fill: { color: hi ? C.accent : C.light }, line: { color: hi ? C.accent : C.light }, rectRadius: 0.08 });
        s.addText(n, { x: 0.75, y, w: 1.1, h: 0.98, fontFace: RP_HEAD_FONT, fontSize: 34, bold: true, color: hi ? C.white : C.primary, valign: 'middle', margin: 0 });
        s.addText(label, { x: 1.9, y, w: 2.4, h: 0.98, fontFace: RP_BODY_FONT, fontSize: 18, bold: true, color: hi ? C.white : C.ink, valign: 'middle', margin: 0 });
      });
      const hc = rp.hienCo;
      const cats = [['Nội', hc.noi], ['Truyền nhiễm', hc.tn], ['Đông Y', hc.dongy], ['Nhi', hc.nhi], ['HSCC', hc.hscc]]
        .map(([k, v]) => [k, Number(v) || 0]).sort((a, b) => b[1] - a[1]);
      const total = cats.reduce((a, b) => a + b[1], 0);
      s.addShape(pptx.ShapeType.roundRect, { x: 4.7, y: 1.35, w: 8.13, h: 5.43, fill: { color: C.white }, line: { color: C.border, width: 1 }, rectRadius: 0.08 });
      s.addText([
        { text: 'Bệnh nhân hiện có – toàn khối Nội: ', options: { color: C.ink } },
        { text: String(total), options: { color: C.accent, fontSize: 22 } }
      ], { x: 5.0, y: 1.5, w: 7.6, h: 0.6, fontFace: RP_BODY_FONT, fontSize: 18, bold: true, valign: 'middle', margin: 0 });
      s.addChart(pptx.ChartType.bar, [{ name: 'Bệnh nhân hiện có', labels: cats.map((c) => c[0]), values: cats.map((c) => c[1]) }], {
        x: 5.0, y: 2.2, w: 7.6, h: 4.4, barDir: 'bar', chartColors: [C.primary],
        catAxisOrientation: 'maxMin', valAxisHidden: true, valGridLine: { style: 'none' },
        catAxisLabelFontFace: RP_BODY_FONT, catAxisLabelFontSize: 12, catAxisLabelColor: C.ink,
        showValue: true, dataLabelFontSize: 11, dataLabelColor: C.ink, dataLabelPosition: 'outEnd',
        barGapWidthPct: 60, showLegend: false
      });
    }

    // 4. Tổng hợp bệnh nhân — v1.5.6: 7 cột, ghi đủ nội dung không cắt chữ; dòng dài thì cao lên, chia trang theo chiều cao thực
    const all = rp.patients.slice().sort((a, b) => (a.vaoVien ? a.vaoVien.getTime() : 0) - (b.vaoVien ? b.vaoVien.getTime() : 0));
    {
      const byKhoa = new Map();
      all.forEach((p) => { const k = p.khoa || '—'; byKhoa.set(k, (byKhoa.get(k) || 0) + 1); });
      const statList = [...byKhoa.entries()].sort((a, b) => b[1] - a[1]);
      const COLS = ['Họ tên', 'Giới · Tuổi', 'Vào viện', 'Lý do vào viện', 'Triệu chứng', 'Chẩn đoán', 'Nhập khoa'];
      const colW = [1.75, 1.15, 1.45, 2.05, 2.6, 2.13, 1.2]; // tổng 12.33 in
      const FS = 11, MARGIN = 0.06;
      const LINE_H = FS * 1.25 / 72; // in
      // Ước độ rộng chữ (in) để biết dòng xuống mấy lần — ước rộng hơn thực tế một chút cho chắc không tràn trang
      const chW = (ch) => (/\s/.test(ch) ? 0.26 : /[0-9]/.test(ch) ? 0.52 : /[il.,;:'|!()\-–\/]/.test(ch) ? 0.3 : ch !== ch.toLowerCase() ? 0.66 : 0.53) * FS / 72;
      const textW = (t) => [...String(t)].reduce((s2, ch) => s2 + chW(ch), 0) * 1.06;
      const linesFor = (text, w) => {
        const avail = w - 2 * MARGIN - 0.03;
        let n = 0;
        String(text || '').split('\n').forEach((par) => {
          n++;
          let cur = 0;
          par.split(/\s+/).filter(Boolean).forEach((word) => {
            const ww = textW(word), sp = textW(' ');
            if (cur && cur + sp + ww > avail) { n++; cur = ww; } else cur = cur ? cur + sp + ww : ww;
            while (cur > avail) { n++; cur -= avail; }
          });
        });
        return Math.max(1, n);
      };
      const rowHeight = (cells) => Math.max(0.4, Math.max(...cells.map((t, i) => linesFor(t, colW[i]))) * LINE_H + 2 * MARGIN + 0.06);
      const rowsData = all.map((p) => [
        p.hoTen, [p.gioiTinh, p.tuoi].filter(Boolean).join(' · '),
        p.vaoVien ? `${fmtHM(p.vaoVien)} – ${fmtDMY(p.vaoVien)}` : '',
        rpClean(p.lyDo), rpClean(p.boPhan), (p.dx || []).join('; '), p.khoa
      ].map((t) => String(t || '')));
      const hdrH = rowHeight(COLS);
      const BOTTOM = 6.95, TOP_NEXT = 1.35;
      const firstY = statList.length ? 2.55 : 1.35;
      const pages = [];
      let cur = [], y = firstY + hdrH;
      rowsData.forEach((cells, i) => {
        const h = rowHeight(cells);
        if (cur.length && y + h > BOTTOM) { pages.push(cur); cur = []; y = TOP_NEXT + hdrH; }
        cur.push({ cells, h, i });
        y += h;
      });
      if (cur.length || !pages.length) pages.push(cur);
      pages.forEach((rows, pi) => {
        const s = pptx.addSlide({ masterName: 'BCT_CONTENT' });
        title(s, `Tổng hợp ${all.length} bệnh nhân${pi ? ' (tiếp)' : ''}`);
        let tableY = TOP_NEXT;
        if (pi === 0 && statList.length) {
          const per = Math.min(statList.length, 4);
          const cw = (12.33 - (per - 1) * 0.25) / per;
          statList.slice(0, 4).forEach(([k, n], i) => {
            const x = 0.5 + i * (cw + 0.25);
            s.addShape(pptx.ShapeType.roundRect, { x, y: 1.3, w: cw, h: 1.0, fill: { color: C.light }, line: { color: C.light }, rectRadius: 0.08 });
            s.addText(String(n), { x: x + 0.2, y: 1.3, w: 0.9, h: 1.0, fontFace: RP_HEAD_FONT, fontSize: 38, bold: true, color: C.accent, valign: 'middle', margin: 0 });
            s.addText(k, { x: x + 1.1, y: 1.3, w: cw - 1.25, h: 1.0, fontFace: RP_BODY_FONT, fontSize: 15, color: C.ink, valign: 'middle', margin: 0, fit: 'shrink' });
          });
          tableY = firstY;
        }
        if (!all.length) {
          s.addText('Không có bệnh nhân nhập viện trong ca trực.', { x: 0.5, y: 2.6, w: 12.3, h: 0.8, fontFace: RP_BODY_FONT, fontSize: 18, color: C.muted, align: 'center' });
          return;
        }
        const hdr = COLS.map((t) => ({ text: t, options: { bold: true, color: C.white, fill: { color: C.primary } } }));
        const body = rows.map((r) => r.cells.map((t) => ({ text: t, options: { fill: { color: r.i % 2 ? 'F3F7F8' : C.white }, color: C.ink } })));
        s.addTable([hdr].concat(body), {
          x: 0.5, y: tableY, w: 12.33, colW,
          fontFace: RP_BODY_FONT, fontSize: FS, border: { type: 'solid', pt: 0.75, color: C.border },
          valign: 'top', rowH: [hdrH].concat(rows.map((r) => r.h)), margin: MARGIN, autoPage: false
        });
      });
    }

    // 5. Mỗi bệnh nhân 1 trang — v1.2.0: slide khung trống Tử Vong → Chuyển Viện trước, rồi BN nhập viện
    // kind: 'tv' (tử vong, khung trống) | 'cv' (chuyển viện, khung trống) | '' (BN nhập viện)
    const blankP = () => ({ hoTen: '', gioiTinh: '', tuoi: '', ngaySinh: '', diaChi: '', vaoVien: null, khoa: '', lyDo: '', quaTrinh: '', tsBanThan: '', tsGiaDinh: '', toanThan: '', boPhan: '', vitals: {}, dx: [] });
    const patientSlide = (p, kind, idx, cnt) => {
      const blank = !!kind;
      const D = blank ? ' ' : '—';
      const s = pptx.addSlide({ masterName: 'BCT_CONTENT' });
      if (blank) title(s, kind === 'tv' ? 'Bệnh Nhân Tử Vong' : 'Bệnh Nhân Chuyển Viện', cnt > 1 ? `${idx}/${cnt}` : '');
      else title(s, p.hoTen || '(Chưa có tên)', [p.gioiTinh, p.tuoi].filter(Boolean).join(' · '));
      // Thẻ hành chính bên trái
      s.addShape(pptx.ShapeType.roundRect, { x: 0.5, y: 1.3, w: 3.9, h: 5.6, fill: { color: C.light }, line: { color: C.light }, rectRadius: 0.08 });
      const info = [['Ngày sinh', p.ngaySinh], ['Địa chỉ', p.diaChi], ['Vào viện lúc', p.vaoVien ? `${fmtHM(p.vaoVien)} – ${fmtDMY(p.vaoVien)}` : '']];
      info.forEach(([lb, v], i) => {
        const y = 1.5 + i * 1.3;
        s.addShape(pptx.ShapeType.ellipse, { x: 0.75, y: y + 0.12, w: 0.42, h: 0.42, fill: { color: C.primary }, line: { color: C.primary } });
        s.addText([
          { text: lb, options: { fontSize: 11, bold: true, color: C.muted, breakLine: true } },
          { text: v || D, options: { fontSize: 14, color: C.ink } }
        ], { x: 1.35, y, w: 2.9, h: 1.15, fontFace: RP_BODY_FONT, valign: 'top', margin: 0, fit: 'shrink' });
      });
      const badgeRed = blank || p.chuyenTuyen;
      const badgeTop = kind === 'tv' ? 'TỬ VONG' : kind === 'cv' ? 'CHUYỂN VIỆN' : (p.chuyenTuyen ? 'CHUYỂN TUYẾN' : 'NHẬP KHOA');
      const badgeVal = blank ? ' ' : (p.chuyenTuyen ? 'Chuyển tuyến trên' : (p.khoa || '—'));
      s.addShape(pptx.ShapeType.roundRect, { x: 0.75, y: 5.45, w: 3.4, h: 1.2, fill: { color: badgeRed ? C.red : C.accent }, line: { color: badgeRed ? C.red : C.accent }, rectRadius: 0.06 });
      s.addText([
        { text: badgeTop, options: { fontSize: 11, bold: true, color: C.white, breakLine: true } },
        { text: badgeVal, options: { fontSize: 16, bold: true, color: C.white } }
      ], { x: 0.95, y: 5.45, w: 3.1, h: 1.2, fontFace: RP_BODY_FONT, valign: 'middle', margin: 0, fit: 'shrink' });

      // Cột phải
      const X = 4.7, RW = 8.13;
      s.addText([
        { text: 'Lý do vào viện: ', options: { bold: true, color: C.primary } },
        { text: p.lyDo || D, options: { color: C.ink } }
      ], { x: X, y: 1.3, w: RW, h: 0.45, fontFace: RP_BODY_FONT, fontSize: 16, valign: 'middle', margin: 0, fit: 'shrink' });
      const ts = [];
      if (p.tsBanThan) ts.push(`Bản thân: ${p.tsBanThan}`);
      if (p.tsGiaDinh) ts.push(`Gia đình: ${p.tsGiaDinh}`);
      const bsRuns = [
        { text: 'Bệnh sử: ', options: { bold: true, color: C.primary } },
        { text: (p.quaTrinh || D) + ' ', options: { color: C.ink } }
      ];
      if (ts.length) bsRuns.push({ text: `Tiền sử – ${ts.join('. ')}.`, options: { italic: true, color: C.muted } });
      s.addText(bsRuns, { x: X, y: 1.8, w: RW, h: 1.25, fontFace: RP_BODY_FONT, fontSize: 13, valign: 'top', margin: 0, fit: 'shrink' });

      s.addText('Triệu chứng lúc vào', { x: X, y: 3.1, w: RW, h: 0.35, fontFace: RP_BODY_FONT, fontSize: 15, bold: true, color: C.primary, margin: 0 });
      const v = p.vitals || {};
      const NA = blank ? ' ' : '–';
      const show = (x) => { const t = String(x ?? '').trim(); return t || NA; };
      const ha = (String(v.haH || '').trim() && String(v.haL || '').trim()) ? `${v.haH}/${v.haL}` : NA;
      const boxes = [
        [show(v.mach), 'Mạch (l/ph)', vitalAbnormal('mach', v.mach, p)],
        [show(v.nhiet), 'Nhiệt độ (°C)', vitalAbnormal('nhiet', v.nhiet, p)],
        [ha, ha === '–' ? 'Huyết áp' : 'Huyết áp (mmHg)', !blank && haAbnormal(p)],
        [show(v.nhipTho), 'Nhịp thở (l/ph)', vitalAbnormal('nhipTho', v.nhipTho, p)],
        [show(v.canNang), 'Cân nặng (kg)', false]
      ];
      const bw = (RW - 4 * 0.15) / 5;
      boxes.forEach(([val, lb, bad], i) => {
        const x = X + i * (bw + 0.15);
        s.addShape(pptx.ShapeType.roundRect, { x, y: 3.5, w: bw, h: 0.85, fill: { color: bad ? C.pink : C.light }, line: { color: bad ? C.pink : C.light }, rectRadius: 0.06 });
        s.addText([
          { text: val, options: { fontSize: 20, bold: true, color: bad ? C.red : C.primary, breakLine: true } },
          { text: lb, options: { fontSize: 10, color: C.muted } }
        ], { x, y: 3.5, w: bw, h: 0.85, fontFace: RP_BODY_FONT, align: 'center', valign: 'middle', margin: 0 });
      });

      s.addText([
        { text: 'Toàn thân: ', options: { bold: true, color: C.ink } },
        { text: p.toanThan || ' ', options: { color: C.ink, breakLine: true } },
        { text: 'Các bộ phận: ', options: { bold: true, color: C.ink } },
        { text: p.boPhan || ' ', options: { color: C.ink } }
      ], { x: X, y: 4.5, w: RW, h: 1.15, fontFace: RP_BODY_FONT, fontSize: 13, valign: 'top', margin: 0, fit: 'shrink', paraSpaceAfter: 3 });

      s.addShape(pptx.ShapeType.roundRect, { x: X, y: 5.75, w: RW, h: 1.15, fill: { color: C.primary }, line: { color: C.primary }, rectRadius: 0.08 });
      s.addText([
        { text: 'CHẨN ĐOÁN VÀO VIỆN', options: { fontSize: 11, bold: true, color: C.peach, breakLine: true } },
        { text: p.dx.length ? p.dx.join('; ') : D, options: { fontSize: 15, bold: true, color: C.white } }
      ], { x: X + 0.25, y: 5.75, w: RW - 0.5, h: 1.15, fontFace: RP_BODY_FONT, valign: 'middle', margin: 0, fit: 'shrink' });
    };
    for (let i = 1; i <= (rp.soTuVong || 0); i++) patientSlide(blankP(), 'tv', i, rp.soTuVong);
    for (let i = 1; i <= (rp.soChuyenTuyen || 0); i++) patientSlide(blankP(), 'cv', i, rp.soChuyenTuyen);
    all.forEach((p) => patientSlide(p, '', 0, 0));

    return pptx;
  }

  async function exportGiaoBanPptx(rp) {
    const pptx = buildGiaoBanPptx(rp);
    const d = rp.shift.start;
    const fileName = `Giao-ban-khoi-Noi__${pad2(d.getDate())}-${pad2(d.getMonth() + 1)}-${d.getFullYear()}.pptx`;
    await pptx.writeFile({ fileName });
    return fileName;
  }

  // ===== v1.5.6: ĐỌC LỊCH TRỰC CẤP CỨU THÁNG (PDF) =====
  // Chia cột theo toạ độ x của chữ so với tiêu đề cột (tên có khoảng trắng như "N. Thị Hiếu" vẫn đúng cột).
  // Trang sau không lặp tiêu đề → dùng lại vị trí cột của trang trước.
  const LICH_COLS = [
    ['ngay', 'Ngày', /^ngay$/], ['thu', 'Thứ', /^thu$/],
    ['lanhDao', 'Lãnh đạo', /^lanh(?: dao)?$/], ['truongPhien', 'Trưởng phiên trực', /^truong phien/],
    ['ngoai', 'Khối ngoại – Cọc 1', /^ngoai$|^khoi ngoai/], ['noi', 'Khối nội – Cọc 1', /^khoi noi/],
    ['coc2', 'Cọc 2', /^coc 2/], ['dieuDuong', 'Trực chung ĐD', /chung dd/], ['hc', 'Trực HC', /^hc$|^truc hc$/],
    ['xetNghiem', 'Trực Xét nghiệm', /^(?:truc )?xet(?: nghiem)?$/], ['bs', 'CĐHA Bác sĩ', /^bac si$/], ['kty', 'CĐHA KTY', /^kty$/],
    ['baoVe', 'Bảo vệ', /^bao ve$/], ['laiXe', 'Lái xe', /^lai xe$/]
  ];
  function parseLichPages(pages, fileName) {
    const rowsOf = (items) => {
      const its = items.filter((it) => String(it.s || '').trim()).sort((a, b) => b.y - a.y || a.x - b.x);
      const rows = [];
      for (const it of its) {
        const r = rows.find((rw) => Math.abs(rw.y - it.y) <= 3);
        if (r) r.items.push(it); else rows.push({ y: it.y, items: [it] });
      }
      rows.forEach((r) => r.items.sort((a, b) => a.x - b.x));
      return rows.sort((a, b) => b.y - a.y);
    };
    const joinItems = (its) => {
      let out = '', prevEnd = null;
      for (const it of its) {
        const t = String(it.s || '');
        if (prevEnd !== null && it.x > prevEnd + 1.5 && !/\s$/.test(out) && !/^\s/.test(t)) out += ' ';
        out += t;
        prevEnd = it.x + (it.w || 0);
      }
      return out.replace(/\s+/g, ' ').trim();
    };
    const isDayRow = (r) => {
      const f = String(r.items[0].s || '').trim();
      return r.items.length >= 4 && /^\d{1,2}$/.test(f) && +f >= 1 && +f <= 31;
    };
    let month = 0, year = 0;
    const allRows = pages.map(rowsOf);
    // Tháng, năm: ưu tiên dòng tiêu đề "LỊCH TRỰC ... THÁNG 12 NĂM 2026"
    const texts = allRows.flat().map((r) => stripVN(joinItems(r.items)));
    const mm = texts.map((t) => /lich truc[^]*?thang\s*(\d{1,2})\s*nam\s*(\d{4})/.exec(t)).find(Boolean) ||
      texts.map((t) => /thang\s*(\d{1,2})\s*nam\s*(\d{4})/.exec(t)).find(Boolean) ||
      /(?:thang|_|-|\s)(\d{1,2})[\s_-]*(?:nam[\s_-]*)?(20\d{2})/.exec(stripVN(fileName || ''));
    if (mm && +mm[1] >= 1 && +mm[1] <= 12) { month = +mm[1]; year = +mm[2]; }
    let centers = null;
    const days = {};
    const warn = [];
    allRows.forEach((rows, pi) => {
      const dayRows = rows.filter(isDayRow);
      if (!dayRows.length) return;
      // Tiêu đề cột: các chữ nằm ngay trên dòng ngày đầu tiên của trang
      const topY = dayRows[0].y;
      const head = rows.filter((r) => r.y > topY && r.y <= topY + 95).flatMap((r) => r.items);
      const found = LICH_COLS.map(([, , re]) => {
        const it = head.find((h) => re.test(stripVN(h.s)));
        return it ? it.x + (it.w || 0) / 2 : null;
      });
      if (found.every((v) => v !== null)) centers = found;
      if (!centers) {
        // Không thấy đủ tiêu đề: lấy vị trí cột từ các dòng đủ ô nhất
        const groups = (r) => {
          const g = [];
          r.items.forEach((it) => {
            const last = g[g.length - 1];
            if (last && it.x <= last.end + 3) { last.end = it.x + (it.w || 0); } else g.push({ x: it.x, end: it.x + (it.w || 0) });
          });
          return g.map((x) => (x.x + x.end) / 2);
        };
        const gs = dayRows.map(groups);
        const full = gs.filter((g) => g.length === LICH_COLS.length);
        if (full.length) centers = LICH_COLS.map((_, i) => full.reduce((s, g) => s + g[i], 0) / full.length);
      }
      if (!centers) { warn.push(`Trang ${pi + 1}: không xác định được vị trí các cột`); return; }
      const colOf = (it) => {
        const c = it.x + (it.w || 0) / 2;
        let best = 0;
        centers.forEach((v, i) => { if (Math.abs(v - c) < Math.abs(centers[best] - c)) best = i; });
        return best;
      };
      dayRows.forEach((r) => {
        const cells = LICH_COLS.map(() => []);
        r.items.forEach((it) => cells[colOf(it)].push(it));
        const vals = cells.map(joinItems);
        const d = parseInt(vals[0], 10);
        if (!(d >= 1 && d <= 31)) return;
        const rec = {};
        LICH_COLS.forEach(([k], i) => { if (i >= 1) rec[k] = vals[i]; });
        if (days[d]) warn.push(`Ngày ${d} xuất hiện 2 lần, lấy dòng sau`);
        days[d] = rec;
      });
    });
    return { month, year, days, warn, fileName: fileName || '' };
  }
  // Thành phần trực ← cột lịch trực (user chốt 2026-12-21). Trực các khoa: không lấy, tự điền.
  const LICH_TO_ROLE = { lanhDao: 'lanhDao', khoiNoi: 'noi', dieuDuong: 'dieuDuong', sieuAm: 'bs', xQuang: 'kty', xetNghiem: 'xetNghiem', keToan: 'hc' };
  const K_RP_LICH = 'bct.report.lich.v1'; // { 'YYYY-MM': { month, year, fileName, importedAt, days: { [ngày]: { cột: tên } }, warn } }
  function lichRowForShift(sh) {
    const all = readJSON(K_RP_LICH, {}) || {};
    const m = all[`${sh.start.getFullYear()}-${pad2(sh.start.getMonth() + 1)}`];
    return m && m.days ? (m.days[sh.start.getDate()] || null) : null;
  }
  function lichNamesForShift(sh, col) {
    const all = readJSON(K_RP_LICH, {}) || {};
    const m = all[`${sh.start.getFullYear()}-${pad2(sh.start.getMonth() + 1)}`];
    if (!m || !m.days) return [];
    const out = [], seen = new Set();
    Object.keys(m.days).sort((a, b) => a - b).forEach((d) => {
      const v = rpClean(m.days[d][col]);
      if (v && !seen.has(rpKey(v))) { seen.add(rpKey(v)); out.push(v); }
    });
    return out;
  }
  const PDFJS_WORKER_URL = "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js";
  async function readLichPdf(file) {
    const lib = (typeof pdfjsLib !== 'undefined' && pdfjsLib) || globalThis.pdfjsLib || window.pdfjsLib || null;
    if (!lib || !lib.getDocument) throw new Error('chưa nạp được thư viện đọc PDF (pdf.js), kiểm tra mạng tới cdn.jsdelivr.net');
    // pdf.worker được nạp sẵn (@require) nên pdf.js đọc ngay trên trang, không cần tải thêm
    try { if (lib.GlobalWorkerOptions && !lib.GlobalWorkerOptions.workerSrc) lib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_URL; } catch (_) {}
    // Phòng khi thư viện khác thay Promise bằng bản thiếu allSettled (pdf.js cần)
    if (typeof Promise.allSettled !== 'function') {
      Promise.allSettled = (arr) => Promise.all([...arr].map((p) => Promise.resolve(p).then((value) => ({ status: 'fulfilled', value }), (reason) => ({ status: 'rejected', reason }))));
    }
    const data = new Uint8Array(await file.arrayBuffer());
    const doc = await lib.getDocument({ data, isEvalSupported: false, disableFontFace: true, verbosity: 0 }).promise;
    const pages = [];
    for (let p = 1; p <= doc.numPages; p++) {
      const tc = await (await doc.getPage(p)).getTextContent();
      pages.push(tc.items.filter((it) => it && typeof it.str === 'string').map((it) => ({ s: it.str, x: it.transform[4], y: it.transform[5], w: it.width || 0 })));
    }
    // không gọi doc.destroy(): tệp nhỏ, để trình duyệt tự dọn
    return parseLichPages(pages, file.name);
  }

  // ===== LƯU BÁO CÁO THEO CA TRỰC (TRÊN MÁY NÀY) =====
  const K_RP_EXPORTED = 'bct.report.exported.v1'; // { [shiftKey]: ts đã xuất PowerPoint | 'skip' }
  const K_RP_NAMES    = 'bct.report.names.v1';    // { [roleKey]: [tên đã nhập, mới nhất trước] }
  const K_REPORT_SHIFT = 'bct.report.shift.v1';   // { [shiftKey]: { key, updatedAt, thanhPhan, hienCo, soChuyenTuyen, soTuVong, pkItems } }
  const K_PANEL = 'bct.panel.v1';                 // vị trí & thu gọn panel
  function getShiftReport(key) {
    const all = readJSON(K_REPORT_SHIFT, {});
    return all && all[key] ? all[key] : null;
  }
  function ensureShiftReport(sh) {
    const cur = getShiftReport(sh.key);
    if (cur) return Object.assign({ thanhPhan: {}, hienCo: {}, soChuyenTuyen: '', soTuVong: '', coChuyenTuyen: false, pkItems: [], ctItems: [] }, cur);
    const rep = { key: sh.key, updatedAt: 0, thanhPhan: {}, hienCo: {}, soChuyenTuyen: '', soTuVong: '', coChuyenTuyen: false, pkItems: [], ctItems: [] };
    return rep;
  }
  function saveShiftReport(rep, dirty = true, keepTime = false) {
    const all = readJSON(K_REPORT_SHIFT, {}) || {};
    if (!keepTime) rep.updatedAt = Date.now();
    all[rep.key] = rep;
    // Chỉ giữ 4 ca trực gần nhất trên máy
    Object.keys(all).sort().reverse().slice(4).forEach((k) => { delete all[k]; });
    writeJSON(K_REPORT_SHIFT, all);
  }



  const RP_ROLES = [
    ['Trực lãnh đạo', 'lanhDao'], ['Trực khối Nội', 'khoiNoi'], ['Trực các khoa', 'cacKhoa'], ['Điều dưỡng chung', 'dieuDuong'],
    ['X-quang', 'xQuang'], ['Siêu âm', 'sieuAm'], ['Xét nghiệm', 'xetNghiem'], ['Kế toán', 'keToan']
  ];
  const RP_HIENCO = [['HSCC', 'hscc'], ['Truyền nhiễm', 'tn'], ['Nhi', 'nhi'], ['Nội', 'noi'], ['Đông Y', 'dongy']];

  // ===== v1.4.0: LẤY SỐ BN HIỆN CÓ CÁC KHOA QUA API HIS (CHỈ ĐỌC) =====
  // Dùng đúng lời gọi của lưới Buồng điều trị (NTU02D021.EV001), chỉ đổi KHOAID.
  // uuid lấy từ phiên đăng nhập đang mở trên trang, không lưu lại.
  const RP_HC_KHOAID = { hscc: '139537', tn: '139539', nhi: '139541', noi: '139538', dongy: '139555' };
  const HC_QUERY = 'NTU02D021.EV001';
  const HC_ROWS = 200, HC_MAX_PAGES = 50, HC_TIMEOUT = 20000;
  function hcPageWins() {
    const out = [];
    const add = (w) => {
      if (!w || out.includes(w)) return;
      try { void w.document; } catch (_) { return; } // khác nguồn → bỏ
      out.push(w);
      try { for (let i = 0; i < w.frames.length; i++) add(w.frames[i]); } catch (_) {}
    };
    try { add(typeof unsafeWindow !== 'undefined' ? unsafeWindow : null); } catch (_) {}
    add(window);
    try { add(window.top); } catch (_) {}
    return out;
  }
  function hcSession() {
    for (const w of hcPageWins()) {
      for (const f of [() => w.RestInfo && w.RestInfo.uuid, () => w.ajaxSvc && w.ajaxSvc.uuid, () => w.jsonrpc && w.jsonrpc.AjaxJson && w.jsonrpc.AjaxJson.uuid]) {
        try {
          const v = f();
          if (v) {
            let u = '';
            try { u = w.jsonrpc && w.jsonrpc.AjaxJson && w.jsonrpc.AjaxJson.serviceURL; } catch (_) {}
            let url;
            try { url = new URL(u || '/vnpthis/RestService', w.location.href).href.split('?')[0]; } catch (_) { url = location.origin + '/vnpthis/RestService'; }
            return { uuid: String(v), url };
          }
        } catch (_) {}
      }
    }
    throw new Error('không thấy phiên đăng nhập HIS trên trang (hãy mở HIS đã đăng nhập rồi thử lại)');
  }
  async function hcFetchJson(url, opt) {
    const ac = new AbortController();
    const t = setTimeout(() => ac.abort(), HC_TIMEOUT);
    try {
      const r = await fetch(url, Object.assign({ credentials: 'same-origin', signal: ac.signal }, opt));
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const txt = await r.text();
      try { return JSON.parse(txt); } catch (_) { throw new Error('HIS trả về dữ liệu không đọc được'); }
    } catch (e) {
      throw new Error(e && e.name === 'AbortError' ? `HIS không trả lời sau ${HC_TIMEOUT / 1000} giây` : (e && e.message) || String(e));
    } finally { clearTimeout(t); }
  }
  function hcOptions(khoaId) {
    return {
      TG_NHAPVIEN_TU: '-1', TG_NHAPVIEN_DEN: '-1', TRANGTHAIKHAMBENH: '4', KHOAID: String(khoaId), PHONGID: '-1',
      LOAITIEPNHANID: '0', BACSYDIEUTRIID: '0', DIEUDUONGID: '0', LOAINGAY: '-1', TRANGTHAITIEPNHAN: '-1',
      DIEUTRIKETHOP: '-1', NGUOINHA: '2', MABENHAN: '-1', MABENHNHAN: '-1', TENBENHNHAN: '-1', MABHYT: '-1',
      CHUATAOPDT: '-1', CHUATAOTHUOC: '-1', LOAI_DTRI_NTU: '-1'
    };
  }
  // Gọi 1 trang: thử GET (như thư viện HIS-API) rồi POST dạng form nếu GET không được
  async function hcFetchPage(sess, khoaId, page) {
    const pd = JSON.stringify({ func: 'ajaxExecuteQueryPaging', uuid: sess.uuid, params: [HC_QUERY], options: [{ name: '[0]', value: JSON.stringify(hcOptions(khoaId)) }] });
    const qs = 'postData=' + encodeURIComponent(pd) + '&_search=false&nd=' + Date.now() + '&rows=' + HC_ROWS + '&page=' + page + '&sidx=&sord=asc';
    const ok = (kq) => kq && Array.isArray(kq.rows);
    let err1 = null;
    try {
      const kq = await hcFetchJson(sess.url + '?' + qs, { method: 'GET' });
      if (ok(kq)) return kq;
      err1 = new Error((kq && (kq.error_msg || kq.msg)) || 'kết quả không đúng dạng');
    } catch (e) { err1 = e; }
    if (/HTTP 40[13]/.test(err1.message)) throw new Error('phiên HIS hết hạn hoặc không có quyền (' + err1.message + ')');
    const kq2 = await hcFetchJson(sess.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
      body: qs
    });
    if (ok(kq2)) return kq2;
    throw new Error((kq2 && (kq2.error_msg || kq2.msg)) || err1.message || 'kết quả không đúng dạng');
  }
  // v1.4.2: BN đã xử trí ra viện (còn trên lưới) → không tính.
  // Chỉ dựa vào cột XUTRI = "Ra viện". Không dùng THOIGIANRAVIEN: BN còn nằm khoa HIS ghi sẵn ngày giả 01/01/2000.
  const HC_XUTRI_RE = /^(TEN_?)?XU_?TRI$/i;
  function hcDischargeInfo(row) {
    let hasCol = false, out = false;
    if (!row || typeof row !== 'object' || Array.isArray(row)) return { hasCol, out };
    for (const k of Object.keys(row)) {
      if (!HC_XUTRI_RE.test(k)) continue;
      hasCol = true;
      if (stripVN(row[k]) === 'ra vien') out = true;
    }
    return { hasCol, out };
  }
  // Đếm BN hiện có của 1 khoa: gọi lần lượt hết các trang, bỏ BN đã xử trí ra viện
  async function countKhoaPatients(khoaId) {
    const sess = hcSession();
    let count = 0, raw = 0, excluded = 0, colFound = false, records = null;
    for (let page = 1; page <= HC_MAX_PAGES; page++) {
      const kq = await hcFetchPage(sess, khoaId, page);
      hcRemember(khoaId, kq.rows, page === 1); // để Đọc phiếu đối chiếu khoa theo Mã BN
      for (const row of kq.rows) {
        raw++;
        const d = hcDischargeInfo(row);
        if (d.hasCol) colFound = true;
        if (d.out) excluded++; else count++;
      }
      if (page === 1 && kq.records != null && kq.records !== '' && !isNaN(Number(kq.records))) records = Number(kq.records);
      const totalPages = Number(kq.total);
      if (!kq.rows.length || !(totalPages > page)) {
        // Chốt an toàn: bộ lọc loại hết BN của khoa → bỏ lọc, điền tổng trên lưới
        const allOut = raw > 0 && excluded === raw;
        if (allOut) count = raw;
        return { count, raw, excluded, colFound, allOut, records, pages: page };
      }
    }
    throw new Error(`quá ${HC_MAX_PAGES} trang, dừng để tránh đếm sai`);
  }

  // ===== v1.0.2 (chép từ BVĐK Lạng Giang): ĐỌC "PHIẾU KHÁM BỆNH VÀO VIỆN" TỪ HIS (chỉ đọc, không mở cửa sổ in, không lưu lại) =====
  // Cách HIS làm: GET.HSBAID (KHAMBENHID → HOSOBENHANID) → /vnpthis/rptrender → link trang .html trên onehealth2
  const PKVV_RPT_CODE = 'NGT005_PHIEUKBVAOVIENCHUNG_42BV01_QD4069_A4';
  async function hisPostJson(url, bodyObj, contentType) {
    const ac = new AbortController();
    const t = setTimeout(() => ac.abort(), HC_TIMEOUT);
    try {
      const r = await fetch(url, {
        method: 'POST', credentials: 'same-origin', signal: ac.signal,
        headers: { 'Content-Type': contentType || 'application/json; charset=UTF-8' },
        body: JSON.stringify(bodyObj)
      });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const txt = await r.text();
      try { return JSON.parse(txt); } catch (_) { throw new Error('HIS trả về dữ liệu không đọc được'); }
    } catch (e) {
      throw new Error(e && e.name === 'AbortError' ? `HIS không trả lời sau ${HC_TIMEOUT / 1000} giây` : (e && e.message) || String(e));
    } finally { clearTimeout(t); }
  }
  async function hisGetHsbaId(sess, khamBenhId) {
    const kq = await hisPostJson(sess.url, { func: 'ajaxCALL_SP_S', params: ['GET.HSBAID', JSON.stringify({ KHAMBENHID: String(khamBenhId) })], uuid: sess.uuid },
      'application/x-www-form-urlencoded; charset=UTF-8');
    if (kq && kq.error_code && String(kq.error_code) !== '0') throw new Error('GET.HSBAID: ' + (kq.error_msg || 'HIS báo lỗi'));
    let v = kq ? kq.result : null;
    if (typeof v === 'number') return String(v);
    if (typeof v === 'string') {
      const t = v.trim();
      if (/^\d+$/.test(t)) return t;
      try { v = JSON.parse(t); } catch (_) {}
    }
    if (Array.isArray(v)) v = v[0];
    if (typeof v === 'number' || (typeof v === 'string' && /^\d+$/.test(v.trim()))) return String(v).trim();
    if (v && typeof v === 'object') {
      const k = Object.keys(v).find((x) => /HOSOBENHANID|HSBAID/i.test(x));
      if (k && /^\d+$/.test(String(v[k]).trim())) return String(v[k]).trim();
    }
    throw new Error('HIS không trả về mã hồ sơ bệnh án (GET.HSBAID)');
  }
  function pkvvUrlOk(u) {
    try {
      const x = new URL(String(u));
      return x.protocol === 'https:' && x.hostname === 'onehealth2.vncare.vn' && x.pathname.startsWith('/api/dreport-his/') && /\.html$/i.test(x.pathname);
    } catch (_) { return false; }
  }
  async function hisRenderPhieuVaoVien(sess, khamBenhId, hsbaId) {
    const url = new URL('/vnpthis/rptrender', sess.url).href;
    const body = {
      params: [
        { name: 'khambenhid', type: 'String', value: String(khamBenhId) },
        { name: 'khambenhid', type: 'String', value: String(khamBenhId) },
        { name: 'HOSOBENHANID', type: 'String', value: String(hsbaId) },
        { name: 'RPT_CODE', type: 'String', value: PKVV_RPT_CODE }
      ],
      merge: '0', type: '3'
    };
    const pick = (kq) => {
      if (!kq || String(kq.code) !== '0') return '';
      const r = Array.isArray(kq.result) ? kq.result[0] : kq.result;
      return pkvvUrlOk(r) ? String(r) : '';
    };
    let err = null;
    try { const u = pick(await hisPostJson(url, body)); if (u) return u; } catch (e) { err = e; }
    if (err && /HTTP 40[13]/.test(err.message)) throw new Error('phiên HIS hết hạn hoặc không có quyền (' + err.message + ')');
    // Thử lần 2 kèm mã phiên (một số trang HIS gửi kèm uuid)
    const kq2 = await hisPostJson(url, Object.assign({ uuid: sess.uuid }, body));
    const u2 = pick(kq2);
    if (u2) return u2;
    throw new Error('HIS không tạo được phiếu khám vào viện' + (kq2 && kq2.message && kq2.message !== 'success' ? ` (${kq2.message})` : (err ? ` (${err.message})` : '')));
  }
  function gmGetText(url) {
    return new Promise((resolve, reject) => {
      if (typeof GM_xmlhttpRequest !== 'function') { reject(new Error('Tampermonkey chưa cho phép đọc trang phiếu')); return; }
      GM_xmlhttpRequest({
        method: 'GET', url, timeout: HC_TIMEOUT,
        onload: (r) => (r.status >= 200 && r.status < 300 ? resolve(r.responseText || '') : reject(new Error('Tải phiếu lỗi HTTP ' + r.status))),
        onerror: () => reject(new Error('Không tải được trang phiếu (kiểm tra quyền onehealth2.vncare.vn trong Tampermonkey)')),
        ontimeout: () => reject(new Error('Tải trang phiếu quá lâu'))
      });
    });
  }
  // HTML phiếu → chữ theo dòng
  function pkvvHtmlToText(html) {
    const doc = new DOMParser().parseFromString(String(html || ''), 'text/html');
    doc.querySelectorAll('script, style, noscript, head').forEach((e) => e.remove());
    const out = [];
    const BLOCK = /^(P|DIV|TR|LI|H[1-6]|TABLE|TBODY|THEAD|SECTION|ARTICLE|UL|OL|HEADER|FOOTER)$/;
    const walk = (n) => {
      if (n.nodeType === 3) { out.push(n.nodeValue); return; }
      if (n.nodeType !== 1) return;
      const tag = n.tagName.toUpperCase();
      if (tag === 'BR') { out.push('\n'); return; }
      if (tag === 'INPUT' || tag === 'TEXTAREA') { out.push(' ' + (n.getAttribute('value') || n.textContent || '') + ' '); return; }
      const blk = BLOCK.test(tag);
      if (blk) out.push('\n');
      for (const c of n.childNodes) walk(c);
      if (tag === 'TD' || tag === 'TH' || tag === 'SPAN') out.push(' ');
      if (blk) out.push('\n');
    };
    walk(doc.body || doc.documentElement);
    return out.join('').normalize('NFC').replace(/\u00a0/g, ' ').replace(/[ \t\f\v]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{2,}/g, '\n').trim();
  }
  // Đọc các mục theo nhãn. Tìm trên bản không dấu (cùng độ dài), cắt giá trị từ bản có dấu.
  function parsePhieuVaoVien(html) {
    const T = pkvvHtmlToText(html);
    let K = '';
    for (let i = 0; i < T.length; i++) {
      const c = T[i].normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
      K += c.length ? c[0] : ' ';
    }
    const clean1 = (v) => String(v || '').replace(/\s*[.…_]{2,}\s*/g, ' ').replace(/^[\s:：.\-–]+/, '').replace(/[\s:：\-–;,]+$/, '').replace(/\s+/g, ' ').trim();
    const BOUND = /\n\s*(?:(?:[ivx]+|\d+)\s*[.)]\s*|[a-z]\)\s*|[-•+]\s*)?(?:(?:ly do vao vien|qua trinh benh ly|benh su|hoi benh|tien su(?: benh)?|ban than|gia dinh|kham xet|kham benh|toan than|cac bo phan|bo phan|tom tat|ket qua|can lam sang|chan doan|da xu ly|xu ly|xu tri|cho vao|huong dieu tri|dieu tri tai|chu y|ho (?:va )?ten|sinh ngay|ngay sinh|gioi|nghe nghiep|dan toc|dia chi|doi tuong)[^\n:：]{0,40}[:：]|(?:mach|nhiet do|huyet ap|nhip tho|can nang|chieu cao|bmi)\b|ngay \d{1,2} thang|bac si)|\n\s*(?:i|ii|iii|iv|v|vi|vii|viii|ix|x)\s*[.)]/g;
    const bounds = [];
    let m;
    while ((m = BOUND.exec(K))) { bounds.push(m.index); if (BOUND.lastIndex === m.index) BOUND.lastIndex++; }
    const BOUND2 = /[\s\d.)](?:mach|nhiet do|huyet ap|nhip tho|can nang|chieu cao|bmi|sinh ngay|ngay sinh|gioi tinh)\s*[:：]/g; // nhãn nằm cùng dòng
    while ((m = BOUND2.exec(K))) bounds.push(m.index);
    // v1.5.2: tiêu đề mục có số thứ tự ("2. Tiền sử bệnh", "IV.Khám xét"), có hoặc không có dấu hai chấm, kể cả nằm giữa dòng
    const BOUND3 = /(?:^|[^a-z0-9])(?:\d{1,2}|i|ii|iii|iv|v|vi|vii|viii|ix|x)\s*[.)]\s*(?:hanh chinh|ly do vao vien|hoi benh|qua trinh benh ly|benh su|tien su benh|tien su|ban than|gia dinh|kham xet|kham benh|toan than|cac bo phan|bo phan|tom tat ket qua|ket qua can lam sang|can lam sang|chan doan|da xu ly|xu ly|xu tri|cho vao dieu tri|cho vao|huong dieu tri|chu y)/g;
    while ((m = BOUND3.exec(K))) bounds.push(m.index + (/[a-z0-9]/.test(K[m.index]) ? 0 : 1));
    bounds.sort((a, b) => a - b);
    const section = (labelRe, from = 0) => {
      const re = new RegExp(labelRe.source, 'g');
      re.lastIndex = from;
      const mm = re.exec(K);
      if (!mm) return { text: '', at: -1 };
      const st = mm.index + mm[0].length;
      const nb = bounds.find((b) => b > st);
      return { text: T.slice(st, nb === undefined ? T.length : nb), at: mm.index };
    };
    const num = (re, lo, hi) => {
      const g = new RegExp(re.source, 'g');
      let mm;
      while ((mm = g.exec(K))) {
        const v = Number(String(mm[1]).replace(',', '.'));
        if (isFinite(v) && v >= lo && v <= hi) return String(mm[1]).replace(',', '.');
      }
      return '';
    };
    const out = {};
    // Hành chính
    const ht = section(/(?:^|\n|\s|\.)ho (?:va )?ten(?: nguoi benh| benh nhan)?\s*(?:\([^)\n]{0,20}\))?\s*[:：]/);
    if (ht.at >= 0) out.hoTen = clean1(ht.text.split('\n').map((x) => x.trim()).find(Boolean) || '');
    if (out.hoTen) {
      const k2 = stripVN(out.hoTen);
      const cutAt = k2.search(/[\s\d.)]+(sinh ngay|ngay sinh|tuoi|gioi tinh|gioi)\b/);
      if (cutAt > 0) out.hoTen = out.hoTen.slice(0, cutAt).trim();
      out.hoTen = out.hoTen.replace(/\s+\d+\s*[.)]?$/, '').trim();
    }
    const sn = /(?:sinh ngay|ngay sinh)\s*[:：]?\s*/g.exec(K);
    if (sn) {
      const tail = K.slice(sn.index + sn[0].length, sn.index + sn[0].length + 40);
      const d = /(\d{1,2})\D{1,10}?(\d{1,2})\D{1,10}?(\d{4})/.exec(tail);
      if (d) out.ngaySinh = `${d[1].padStart(2, '0')}/${d[2].padStart(2, '0')}/${d[3]}`;
      else {
        // v1.5.1: ngày sinh in từng ô, mỗi ô 1 chữ số (d d m m y y y y)
        const li = tail.search(/[a-z]/);
        const digits = (li >= 0 ? tail.slice(0, li) : tail).replace(/\D/g, '');
        if (digits.length >= 8) {
          const dd = +digits.slice(0, 2), mo = +digits.slice(2, 4), yy = +digits.slice(4, 8);
          if (dd >= 1 && dd <= 31 && mo >= 1 && mo <= 12 && yy >= 1900 && yy <= 2100) out.ngaySinh = `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4, 8)}`;
        }
      }
    }
    // Hỏi bệnh
    out.lyDoVaoVien = clean1(section(/ly do vao vien\s*[:：]?/).text);
    out.quaTrinhBenhLy = (clean1(section(/qua trinh benh ly[^:：\n]{0,40}[:：]/).text) || clean1(section(/qua trinh benh ly/).text)).replace(/^\([^)]{0,80}\)\s*/, '');
    const ts = section(/tien su(?: benh)?[^:：\n]{0,20}[:：]?/);
    const tsFrom = ts.at >= 0 ? ts.at : 0;
    out.tienSuBanThan = clean1(section(/ban than\s*[:：]/, tsFrom).text);
    out.tienSuGiaDinh = clean1(section(/gia dinh\s*[:：]/, tsFrom).text);
    out.khamToanThan = clean1(section(/toan than\s*[:：]/).text);
    out.khamBoPhan = clean1(section(/(?:cac )?bo phan\s*[:：]/).text);
    // Sinh hiệu (để trống nếu phiếu không có)
    out.mach = num(/(?:^|[^a-z])mach\s*[:：.…]*\s*(\d{2,3})/, 20, 250);
    out.nhietDo = num(/nhiet do\s*[:：.…]*\s*(\d{2}(?:[.,]\d{1,2})?)/, 33, 43);
    const ha = /huyet ap\s*[:：.…]*\s*(\d{2,3})\s*\/\s*(\d{2,3})/.exec(K);
    out.haHigh = ha ? ha[1] : ''; out.haLow = ha ? ha[2] : '';
    out.nhipTho = num(/nhip tho\s*[:：.…]*\s*(\d{1,3})/, 5, 90);
    out.canNang = num(/can nang\s*[:：.…]*\s*(\d{1,3}(?:[.,]\d{1,2})?)/, 1, 250);
    // Chẩn đoán vào viện: "ICD - tên; ICD - tên"
    let cd = section(/chan doan (?:khi |luc )?vao vien[^:：\n]{0,30}[:：]/);
    if (cd.at < 0) cd = section(/chan doan[^:：\n]{0,30}[:：]/);
    const cdText = clean1(cd.text);
    const items = cdText.split(/\s*;\s*/).map((x) => x.trim()).filter(Boolean);
    const parsed = items.map((x) => { const mm = /^([A-Z]\d{2}(?:\.\d{1,2})?)\s*[-–:]\s*(.+)$/i.exec(x); return mm ? { icd: mm[1].toUpperCase(), ten: mm[2].trim() } : { icd: '', ten: x }; });
    out.chanDoanBanDau = cdText;
    out.icdChinh = (parsed[0] && parsed[0].icd) || '';
    out.tenBenh = (parsed[0] && parsed[0].ten) || '';
    out.icdPhu = parsed.slice(1).map((x) => x.icd).filter(Boolean).join(';');
    // v1.5.5: khoa nhập viện ("6.Cho vào điều trị tại khoa: Khoa Ngoại"), giờ vào viện ("12. Vào viện lúc: 05 giờ 17 phút, ngày 21 tháng 12 năm 2026"),
    // giới tính (ô đánh X) và địa chỉ — dùng cho Đọc phiếu nhanh ở Báo Cáo Trực
    let kv = section(/cho vao (?:dieu tri )?(?:tai )?khoa\s*[:：]/);
    if (kv.at < 0) kv = section(/dieu tri tai khoa\s*[:：]/);
    out.khoaVaoVien = kv.at >= 0 ? clean1(kv.text.split('\n').map((x) => x.trim()).find(Boolean) || '') : '';
    if (/^\d+\s*[.)]/.test(out.khoaVaoVien) || /^chu y/.test(stripVN(out.khoaVaoVien))) out.khoaVaoVien = '';
    // Khám toàn thân / bộ phận giữ ngắt dòng thành dấu phẩy (để lọc ý bình thường theo từng ý)
    const lines1 = (re) => { const x = section(re); return x.at >= 0 ? clean1(x.text.replace(/\s*\n\s*/g, ', ')) : ''; };
    out._toanThanY = lines1(/toan than\s*[:：]/);
    out._boPhanY = lines1(/(?:cac )?bo phan\s*[:：]/);
    out.vaoVienLuc = '';
    const vv = /vao vien luc\s*[:：]?\s*(\d{1,2})\s*(?:gio|h|:)\s*(\d{1,2})(?:\s*phut)?[^\n\d]{0,15}?(?:ngay\s*)?(\d{1,2})\s*(?:thang|\/)\s*(\d{1,2})\s*(?:nam|\/)\s*(\d{4})/.exec(K);
    if (vv && +vv[1] <= 23 && +vv[2] <= 59 && +vv[3] >= 1 && +vv[3] <= 31 && +vv[4] >= 1 && +vv[4] <= 12) {
      out.vaoVienLuc = `${vv[3].padStart(2, '0')}/${vv[4].padStart(2, '0')}/${vv[5]} ${vv[1].padStart(2, '0')}:${vv[2].padStart(2, '0')}`;
    }
    const gt = /gioi tinh\s*[:：]?\s*(?:1\s*[.)]\s*)?nam\s*(x)?\s*(?:2\s*[.)]\s*)?nu\s*(x)?(?![a-z])/.exec(K);
    out.gioiTinh = gt ? (gt[1] && !gt[2] ? 'Nam' : gt[2] && !gt[1] ? 'Nữ' : '') : '';
    out.diaChi = '';
    const dcm = /dia chi\s*[:：]/.exec(K);
    if (dcm) {
      const a = dcm.index + dcm[0].length;
      const endRe = /(?:\d{1,2}\s*[.)]\s*)?(?:noi lam viec|doi tuong|bhyt)/g;
      endRe.lastIndex = a;
      const em = endRe.exec(K);
      const b = em ? em.index : Math.min(T.length, a + 200);
      const ks = K.slice(a, b), ts = T.slice(a, b);
      const labRe = /(?:so nha|thon\s*\/\s*pho|xa\s*,\s*phuong|huyen\s*(?:\([^)\n]{0,12}\))?|tinh\s*,\s*thanh pho)\s*[:：]/g;
      const cuts = [];
      let lm;
      while ((lm = labRe.exec(ks))) cuts.push([lm.index, lm.index + lm[0].length]);
      const parts = [];
      let p0 = 0;
      for (const [s, e] of cuts) { parts.push(ts.slice(p0, s)); p0 = e; }
      parts.push(ts.slice(p0));
      out.diaChi = parts.map((x) => x.replace(/(?:^|\s)\d{1,3}(?=\s|$)/g, ' ').replace(/\s+/g, ' ').replace(/^[\s,;:.\-]+|[\s,;:.\-]+$/g, '').trim())
        .filter((x) => x && /[A-Za-zÀ-ỹ]/.test(x)).join(', ');
    }
    // v1.5.1: nhãn nào tìm thấy / đọc được (chỉ tên nhãn, không có giá trị) để báo trên màn
    const LB = [['Họ tên', /ho (?:va )?ten/, 'hoTen'], ['Sinh ngày', /sinh ngay|ngay sinh/, 'ngaySinh'], ['Lý do vào viện', /ly do vao vien/, 'lyDoVaoVien'],
      ['Quá trình bệnh lý', /qua trinh benh ly/, 'quaTrinhBenhLy'], ['Chẩn đoán', /chan doan/, 'chanDoanBanDau'], ['Mạch', /(?:^|[^a-z])mach(?:[^a-z]|$)/, 'mach'],
      ['Nhiệt độ', /nhiet do/, 'nhietDo'], ['Huyết áp', /huyet ap/, 'haHigh'], ['Nhịp thở', /nhip tho/, 'nhipTho'], ['Cân nặng', /can nang/, 'canNang']];
    out._labels = LB.map(([name, re, key]) => ({ name, label: re.test(K), value: !!String(out[key] || '').trim() }));
    out._textLen = T.length;
    return out;
  }

  // =====================================================================
  // ===== v1.0.2: ĐỌC PHIẾU NHANH QUA HIS, KHÔNG MỞ POPUP (chỉ đọc, không lưu gì lên HIS) =====
  // Thứ tự: mã khám bệnh (KHAMBENHID, cột ẩn trên lưới Khám bệnh) → Phiếu khám bệnh vào viện (GET.HSBAID + rptrender)
  // → khoa ghi trên phiếu; phiếu không ghi khoa thì đối chiếu Mã BN ở lưới Buồng điều trị (NTU02D021.EV001).
  // Chỉ khi các cách trên không ra mới mở popup Khám bệnh → Xử trí như trước.
  // =====================================================================
  const FR_PARALLEL = 3; // số BN đọc cùng lúc
  const FR_KHOA_DEFAULT = { hscc: 'Khoa Hồi Sức cấp cứu - chống độc', noi: 'Khoa Nội', nhi: 'Khoa Nhi', tn: 'Khoa Truyền Nhiễm' };
  const frKhoaList = () => { try { return (RP_KHOA_LIST) || []; } catch (_) { return []; } };
  function khoaNameByKey(key) {
    const k = frKhoaList().find((x) => x && inpatientKhoaKey(x.tenKhoa) === key);
    return (k && k.tenKhoa) || FR_KHOA_DEFAULT[key] || '';
  }
  // Tên khoa trên phiếu → tên khoa trong danh sách 4 khoa; khoa khác giữ nguyên tên (sẽ không tính)
  function khoaFromPhieuText(raw) {
    const t = rpClean(raw).replace(/[.;,]+$/, '').trim();
    if (!t) return '';
    const key = inpatientKhoaKey(t);
    if (key) return khoaNameByKey(key);
    return rpCap(/^khoa\s/.test(stripVN(t)) ? t : 'Khoa ' + t);
  }
  // Giá trị cột ẩn trên dòng lưới (td aria-describedby kết thúc _TÊNCỘT); không có thì hỏi jqGrid
  function rowHiddenId(r, cells, name) {
    const re = new RegExp('_' + name + '$');
    const c = cells.find((x) => re.test(x.key));
    let v = c ? c.text : '';
    if (!v) {
      try {
        const w = r.ownerDocument.defaultView;
        const $p = w.jQuery || w.$;
        const tbl = r.closest('table.ui-jqgrid-btable');
        if ($p && tbl && r.id) { const d = $p(tbl).jqGrid('getRowData', r.id); v = String((d && d[name]) || '').trim(); }
      } catch (_) {}
    }
    v = String(v || '').trim();
    return /^\d+$/.test(v) && v !== '0' ? v : '';
  }
  // Mã BN đang nằm từng khoa, ghi lại mỗi lần tải lưới Buồng điều trị (nút Lấy số BN hiện có)
  const HC_BN_CACHE = {};
  const HC_MABN_RE = /^MA_?BENH_?NHAN$|^MA_?BN$/i;
  const hcKeyOfId = (id) => Object.keys(RP_HC_KHOAID).find((k) => String(RP_HC_KHOAID[k]) === String(id)) || '';
  function hcRemember(khoaId, rows, reset) {
    const key = hcKeyOfId(khoaId);
    if (!key) return;
    if (reset || !HC_BN_CACHE[key]) HC_BN_CACHE[key] = { at: Date.now(), ma: new Set() };
    for (const row of rows || []) {
      if (!row || typeof row !== 'object' || Array.isArray(row)) continue;
      for (const k of Object.keys(row)) {
        if (HC_MABN_RE.test(k) && String(row[k] ?? '').trim()) HC_BN_CACHE[key].ma.add(String(row[k]).trim());
      }
    }
  }
  const FR_HC_KEYS = ['hscc', 'noi', 'nhi', 'tn'];
  async function hcFindKhoaOfBN(maBN, ctx) {
    const find = () => FR_HC_KEYS.find((k) => HC_BN_CACHE[k] && HC_BN_CACHE[k].ma.has(maBN)) || '';
    let k = find();
    if (k) return k;
    // Chưa có trong dữ liệu đã tải → tải lại lưới Buồng điều trị 4 khoa (1 lần cho mỗi lượt Đọc phiếu)
    if (!ctx.hcLoad) {
      ctx.hcLoad = (async () => {
        const errs = [];
        for (const kk of FR_HC_KEYS) {
          try { await countKhoaPatients(RP_HC_KHOAID[kk]); } catch (e) { errs.push(`${khoaNameByKey(kk)}: ${e.message}`); }
        }
        log('  🛏 Đã tải lưới Buồng điều trị 4 khoa để đối chiếu Mã BN' + (errs.length ? ` (lỗi: ${errs.join('; ')})` : ''));
      })();
    }
    await ctx.hcLoad;
    return find();
  }
  // So BN trên phiếu với dòng lưới: lệch hoặc không đối chiếu được thì không dùng phiếu
  function checkPhieuItem(pk, item) {
    const nP = stripVN(pk.hoTen), nG = stripVN(item.hoTen);
    if (!nP) return 'không đọc được họ tên trên phiếu';
    if (!nG) return 'dòng lưới không có họ tên để đối chiếu';
    if (nP !== nG) return 'họ tên trên phiếu khác dòng lưới';
    const g = String(item.ngaySinh || '').trim();
    if (pk.ngaySinh && g) {
      const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(g);
      if (m) {
        if (`${m[1].padStart(2, '0')}/${m[2].padStart(2, '0')}/${m[3]}` !== pk.ngaySinh) return 'ngày sinh trên phiếu khác dòng lưới';
      } else {
        const y = extractBirthYear(g);
        if (y && y !== pk.ngaySinh.slice(-4)) return 'năm sinh trên phiếu khác dòng lưới';
      }
    }
    return '';
  }
  const frFail = (msg) => Object.assign(new Error(msg), { frFallback: true });
  // Đọc 1 BN qua Phiếu khám vào viện. Lỗi nào cũng báo để chuyển sang mở popup.
  async function readPhieuViaApi(item, ctx) {
    const kbId = String(item.khamBenhId || '').trim();
    if (!/^\d+$/.test(kbId) || kbId === '0') throw frFail('dòng lưới không có mã khám bệnh (KHAMBENHID)');
    let pk;
    try {
      const sess = hcSession();
      let hsId = '';
      try { hsId = await hisGetHsbaId(sess, kbId); } catch (e) {
        hsId = String(item.hoSoBenhAnId || '').trim();
        if (!/^\d+$/.test(hsId)) throw e;
      }
      const url = await hisRenderPhieuVaoVien(sess, kbId, hsId);
      pk = parsePhieuVaoVien(await gmGetText(url));
    } catch (e) {
      if (stopFlag) throw e;
      throw frFail('không lấy được phiếu (' + e.message + ')');
    }
    const bad = checkPhieuItem(pk, item);
    if (bad) throw frFail(bad + ', không dùng phiếu này');
    let khoa = '', khoaSrc = '';
    if (pk.khoaVaoVien) { khoa = khoaFromPhieuText(pk.khoaVaoVien); khoaSrc = 'theo phiếu'; }
    if (!khoa) {
      let key = '';
      try { key = await hcFindKhoaOfBN(item.maBN, ctx); } catch (e) { log('  ⚠ Không đối chiếu được lưới Buồng điều trị: ' + e.message); }
      if (key) { khoa = khoaNameByKey(key); khoaSrc = 'phiếu không ghi khoa, lấy theo lưới Buồng điều trị'; }
    }
    if (!khoa) throw frFail('phiếu không ghi khoa và không thấy Mã BN trong lưới Buồng điều trị 4 khoa');
    const notes = [];
    const tv = parseDMYHM(pk.vaoVienLuc);
    if (tv && tv.hasTime && ctx.sh && (tv.d < ctx.sh.start || tv.d >= ctx.sh.end)) {
      notes.push(`phiếu ghi vào viện lúc ${pk.vaoVienLuc}, ngoài giờ ca trực. Vẫn giữ vì lưới cho là trong ca, bạn xem lại giúp`);
    }
    const vaoMs = item.vaoVien || (tv ? tv.d.getTime() : null);
    const vao = vaoMs ? new Date(vaoMs) : null;
    const dob = parseDMY(pk.ngaySinh) || parseDMY(item.ngaySinh);
    const dx = uniqList(splitDxList(pk.chanDoanBanDau));
    const p = {
      id: 'grid_' + item.maBN + '_' + (item.vaoVien || 'x'),
      fromGrid: true, maBN: item.maBN, readVia: 'phieu',
      hoTen: rpClean(pk.hoTen || item.hoTen).toUpperCase(),
      gioiTinh: normGender(item.gioiTinh || pk.gioiTinh),
      tuoi: ageLabel(dob, vao, item.tuoi),
      ngaySinh: dob ? fmtDMY(dob) : rpClean(pk.ngaySinh || item.ngaySinh),
      diaChi: rpClean(item.diaChi || pk.diaChi),
      vaoVien: vaoMs,
      khoa,
      lyDo: rpCap(pk.lyDoVaoVien), quaTrinh: rpCap(pk.quaTrinhBenhLy),
      tsBanThan: rpClean(pk.tienSuBanThan), tsGiaDinh: rpClean(pk.tienSuGiaDinh),
      toanThan: filterAbnormal(pk._toanThanY || pk.khamToanThan), boPhan: filterAbnormal(pk._boPhanY || pk.khamBoPhan),
      vitals: { mach: pk.mach, nhiet: pk.nhietDo, haH: pk.haHigh, haL: pk.haLow, nhipTho: pk.nhipTho, canNang: pk.canNang },
      dx, chuyenTuyen: false
    };
    return { p, khoaSrc, notes };
  }
  // Chạy tối đa `limit` việc cùng lúc
  async function frPool(items, limit, fn) {
    let idx = 0;
    const worker = async () => { while (idx < items.length && !stopFlag) { const i = idx++; await fn(items[i], i); } };
    await Promise.all(Array.from({ length: Math.max(1, Math.min(limit, items.length)) }, worker));
  }

  // ===== GIAO DIỆN CHUNG (CSS) =====
  function injectStyles() {
    if (document.getElementById('bct-style')) return;
    const css = `
      #bct-fab { position:fixed; z-index:2147482500; background:#0d47a1; color:#fff; border:2px solid #fff;
        border-radius:8px; padding:6px 10px; font:bold 13px/1.3 Arial,sans-serif; box-shadow:0 3px 10px rgba(0,0,0,.35);
        user-select:none; max-width:340px; }
      #bct-fab-head { display:flex; align-items:center; justify-content:space-between; gap:8px; cursor:move; }
      #bct-fab-body { margin-top:6px; display:flex; flex-wrap:wrap; gap:4px; }
      .bct-btn { border:none; border-radius:4px; padding:5px 9px; font:bold 12px Arial,sans-serif; cursor:pointer; color:#fff; background:#1976d2; }
      .bct-btn:hover { filter:brightness(1.08); }
      .bct-btn-green { background:#2e7d32; }
      .bct-btn-orange { background:#ef6c00; }
      .bct-btn-red { background:#c62828; }
      .bct-btn-gray { background:#546e7a; }
      .bct-btn-light { background:#eceff1; color:#263238; border:1px solid #b0bec5; }
      .bct-btn-sm { padding:3px 7px; font-size:11px; }

      #bct-overlay { position:fixed; inset:0; z-index:2147482600; background:rgba(0,0,0,.45);
        display:none; align-items:center; justify-content:center; padding:10px; box-sizing:border-box; }
      #bct-modal { background:#f5f7fa; width:min(1320px, 98vw); height:min(760px, 95vh); border-radius:8px;
        display:flex; flex-direction:column; overflow:hidden; box-shadow:0 8px 28px rgba(0,0,0,.4);
        font:13px/1.35 Arial,sans-serif; color:#222; }
      #bct-mhead { background:#0d47a1; color:#fff; padding:8px 12px; display:flex; align-items:center; justify-content:space-between; gap:10px; }
      #bct-mbody { flex:1; display:grid; grid-template-columns: 210px 220px 1fr; min-height:0; overflow:hidden; }
      .bct-col { display:flex; flex-direction:column; border-right:1px solid #cfd8dc; background:#fff; min-height:0; }
      .bct-col:last-child { border-right:none; background:#f8fafc; }
      .bct-col-head { padding:7px 9px; background:#e3f2fd; border-bottom:1px solid #bbdefb; font-weight:bold; color:#0d47a1;
        display:flex; align-items:center; justify-content:space-between; gap:4px; }
      .bct-list { flex:1; overflow-y:auto; padding:6px; }
      .bct-item { padding:6px 8px; border:1px solid #e0e0e0; border-radius:5px; margin-bottom:5px; cursor:pointer; background:#fff; }
      .bct-item:hover { background:#f1f8e9; }
      .bct-item.active { background:#e3f2fd; border-color:#1565c0; box-shadow:inset 3px 0 0 #1565c0; }
      .bct-item-sub { font-size:11px; color:#546e7a; margin-top:2px; }
      .bct-item-acts { display:flex; gap:4px; margin-top:4px; }

      .bct-pbar { background:#fffde7; border-bottom:1px solid #ffe082; padding:6px 10px;
        display:flex; flex-wrap:wrap; align-items:center; gap:8px; font-size:12px; }
      .bct-badge { padding:2px 7px; border-radius:12px; font-weight:bold; font-size:11px; }
      .bct-b-ok { background:#e8f5e9; color:#1b5e20; border:1px solid #a5d6a7; }
      .bct-b-warn { background:#fff3e0; color:#e65100; border:1px solid #ffcc80; }
      .bct-b-req { background:#ffebee; color:#b71c1c; border:1px solid #ef9a9a; }

      .bct-tabs { display:flex; gap:4px; padding:6px 10px 0; border-bottom:1px solid #cfd8dc; background:#eef2f7; }
      .bct-tab { padding:6px 14px; border:1px solid #cfd8dc; border-bottom:none; border-radius:5px 5px 0 0;
        background:#e0e7ef; cursor:pointer; font-weight:bold; color:#37474f; }
      .bct-tab.active { background:#fff; color:#0d47a1; border-color:#90caf9; }

      .bct-form-wrap { flex:1; overflow-y:auto; padding:10px 12px; background:#fff; }
      .bct-fld { margin-bottom:8px; }
      .bct-fld label { display:block; font-weight:bold; font-size:12px; margin-bottom:3px; color:#263238; }
      .bct-fld label .req, .bct-lbl .req { color:#d32f2f; }
      .bct-fld input, .bct-fld textarea, .bct-fld select,
      .bct-his-table input, .bct-his-table textarea {
        width:100%; box-sizing:border-box; padding:4px 7px; border:1px solid #b0bec5; border-radius:3px;
        font:13px/1.3 Arial,sans-serif; color:#222; background:#fff; }
      .bct-fld textarea, .bct-his-table textarea { resize:vertical; min-height:46px; }
      .bct-his-table { display:flex; flex-direction:column; gap:7px; }
      .bct-his-split { display:grid; grid-template-columns: minmax(0, 1fr) 265px; gap:12px; align-items:start; }
      .bct-his-left { display:flex; flex-direction:column; gap:7px; min-width:0; }
      .bct-his-right { display:flex; flex-direction:column; gap:6px; min-width:0; }
      .bct-his-row { display:grid; grid-template-columns: 122px minmax(0, 1fr); align-items:center; gap:8px; }
      .bct-his-row.align-top { align-items:start; }
      .bct-his-row.align-top .bct-lbl { padding-top:5px; }
      .bct-lbl { font-size:12px; font-weight:bold; color:#263238; text-align:left; line-height:1.25; }
      .bct-vital-row { display:grid; grid-template-columns: 108px minmax(0, 1fr); align-items:center; gap:6px; min-width:0; }
      .bct-vital-row .bct-lbl { margin:0; font-size:12px; font-weight:bold; }
      .bct-vital-row input { width:100%; min-width:0; box-sizing:border-box; }
      .bct-manual { border:2px solid #ef6c00 !important; background:#fff8e1 !important; }
      .bct-ha-wrap { display:grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); align-items:center; gap:4px; }
      .bct-icd-main { display:grid; grid-template-columns: 105px minmax(0, 1fr); gap:6px; }
      .bct-icd-sub { display:grid; grid-template-columns: minmax(0, 1fr) 150px; gap:6px; align-items:center; }
      .bct-note-box { font-size:11px; color:#bf360c; margin-top:4px; line-height:1.35; background:#fff3e0;
        border:1px solid #ffe0b2; padding:5px 8px; border-radius:4px; }

      #bct-ctx-menu { position:fixed; z-index:2147482800; background:#fff; border:1px solid #90a4ae;
        border-radius:6px; box-shadow:0 6px 20px rgba(0,0,0,.28); min-width:225px; padding:4px 0;
        font:12.5px/1.35 Arial,sans-serif; color:#222; }
      .bct-ctx-hdr { padding:5px 10px; font-weight:bold; color:#0d47a1; background:#e3f2fd;
        border-bottom:1px solid #bbdefb; font-size:12px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:260px; }
      .bct-ctx-sec { padding:4px 10px 2px; font-size:11px; font-weight:bold; color:#607d8b; text-transform:uppercase; }
      .bct-ctx-item { padding:6px 12px; cursor:pointer; display:flex; align-items:center; gap:6px; }
      .bct-ctx-item:hover { background:#e3f2fd; color:#0d47a1; }
      .bct-ctx-item.danger { color:#c62828; }
      .bct-ctx-item.danger:hover { background:#ffebee; }
      .bct-ctx-item.disabled { color:#90a4ae; cursor:not-allowed; }
      .bct-ctx-item.disabled:hover { background:transparent; color:#90a4ae; }
      .bct-ctx-div { height:1px; background:#e0e0e0; margin:4px 0; }

      #bct-mfoot { padding:8px 10px; background:#eceff1; border-top:1px solid #cfd8dc;
        display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px; }
      #bct-log-line { font-size:11px; color:#37474f; background:#fff; border-top:1px solid #e0e0e0;
        padding:3px 10px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
      #bct-rp-panel { display:none; flex:1; min-height:0; overflow:auto; padding:10px 14px; background:#f5f7fa; box-sizing:border-box; }
      #bct-rp-panel * { box-sizing:border-box; }
      .bct-rp-top { position:sticky; top:-10px; z-index:2; display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:8px;
        background:#e3f2fd; border:1px solid #bbdefb; border-radius:6px; padding:7px 10px; margin-bottom:8px; }
      .bct-rp-title { font-weight:bold; font-size:15px; color:#0d47a1; }
      .bct-rp-shift { font-size:12px; color:#263238; margin-top:2px; }
      /* v1.5.8: ô sửa giờ ca trực nằm ngay trên dòng Ca trực; ép CSS (kể cả của HIS) để không bị kéo giãn */
      #bctrp-s-row { display:block !important; line-height:24px; }
      #bctrp-s-view { font-weight:bold; cursor:pointer; border-bottom:1px dashed #90a4ae; }
      #bctrp-s-view:hover { color:#0d47a1; border-bottom-color:#0d47a1; }
      #bctrp-s-edit { display:none; white-space:nowrap; }
      #bct-rp-panel #bctrp-s-row input.bct-sx, #bctrp-s-row input.bct-sx.form-control, #bctrp-s-row input.bct-sx[type=text] {
        display:inline-block !important; float:none !important; flex:none !important; position:static !important;
        width:5.6ch !important; min-width:0 !important; max-width:none !important; height:20px !important; min-height:0 !important;
        margin:0 2px !important; padding:0 3px !important; box-sizing:content-box !important; vertical-align:middle !important;
        font:bold 12px/18px Arial,sans-serif !important; text-align:center !important; color:#263238 !important;
        background:#fff !important; border:1px solid #90a4ae !important; border-radius:3px !important; box-shadow:none !important; }
      #bct-rp-panel #bctrp-s-row input.bct-sx.bct-sd { width:10.6ch !important; }
      #bct-rp-panel #bctrp-s-row input.bct-sx.bct-bad { border-color:#c62828 !important; box-shadow:0 0 0 1px #c62828 !important; }
      #bct-rp-panel #bctrp-s-row .bct-btn { display:inline-block !important; float:none !important; width:auto !important; margin:0 1px !important; padding:0 7px !important; height:22px !important; line-height:20px !important; vertical-align:middle !important; }
      .bct-rp-actions { display:flex; flex-wrap:wrap; align-items:center; gap:6px; }
      .bct-rp-sync { font-size:11px; color:#37474f; max-width:420px; }
      .bct-rp-stats { font-size:12px; margin:0 2px 8px; }
      .bct-rp-card { border:1px solid #cfd8dc; border-radius:6px; padding:8px 10px; margin-bottom:8px; background:#fff; }
      .bct-rp-h { font-weight:bold; color:#0d47a1; margin-bottom:6px; }
      .bct-rp-note { font-size:11px; font-weight:normal; color:#607d8b; }
      .bct-rp-grid2 { display:grid; grid-template-columns:repeat(auto-fit, minmax(280px, 1fr)); gap:6px 16px; }
      .bct-rp-row { display:grid; grid-template-columns:125px minmax(0, 1fr); align-items:center; gap:6px; font-size:12px; }
      .bct-rp-grid6 { display:grid; grid-template-columns:repeat(auto-fit, minmax(110px, 1fr)); gap:6px 10px; }
      .bct-rp-num { display:flex; flex-direction:column; gap:2px; font-size:11px; font-weight:bold; min-width:0; }
      #bct-rp-panel input:not([type=checkbox]):not([type=file]) { width:100%; min-width:0; padding:4px 7px; border:1px solid #b0bec5; border-radius:3px; font:12px Arial,sans-serif; }
      #bct-rp-panel input[type=file] { font-size:12px; max-width:100%; }
      .bct-rp-list { margin-top:5px; font-size:12px; }
      .bct-rp-li { display:flex; justify-content:space-between; align-items:center; gap:6px; padding:4px 7px; border:1px solid #e0e0e0; border-radius:4px; margin-bottom:4px; background:#fafafa; }
      @media (max-width: 900px) {
        #bct-mbody { grid-template-columns: 165px 175px 1fr; }
        .bct-his-split { grid-template-columns: 1fr; }
      }
    
      #bct-root { position:fixed; z-index:2147482400; width:min(920px, 96vw); max-height:88vh; display:flex; flex-direction:column;
        background:#f5f7fa; border:2px solid #0f4c5c; border-radius:8px; box-shadow:0 6px 22px rgba(0,0,0,.35); font:13px/1.4 Arial,sans-serif; color:#222; }
      #bct-head { display:flex; align-items:center; justify-content:space-between; gap:8px; cursor:move; background:#0f4c5c; color:#fff;
        padding:6px 10px; border-radius:6px 6px 0 0; font-weight:bold; user-select:none; }
      #bct-body { overflow:auto; min-height:0; display:flex; flex-direction:column; }
      #bct-root #bct-rp-panel { display:block; }
      #bct-log-line { font:11px Arial,sans-serif; color:#37474f; background:#eceff1; padding:4px 10px; border-top:1px solid #cfd8dc; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
`;
    const st = document.createElement('style');
    st.id = 'bct-style';
    st.textContent = css;
    document.head.appendChild(st);
  }

  function makeDraggable(el, handle, saveKey) {
    const pos = readJSON(saveKey, null);
    if (pos && typeof pos.x === 'number' && typeof pos.y === 'number') {
      el.style.left = Math.min(Math.max(0, pos.x), Math.max(0, window.innerWidth - 100)) + 'px';
      el.style.top  = Math.min(Math.max(0, pos.y), Math.max(0, window.innerHeight - 40)) + 'px';
    } else {
      el.style.right = '14px';
      el.style.bottom = '48px';
    }
    handle.addEventListener('mousedown', (e) => {
      if (e.button !== 0 || e.target.tagName === 'BUTTON') return;
      const r = el.getBoundingClientRect();
      const dx = e.clientX - r.left, dy = e.clientY - r.top;
      const mv = (ev) => {
        el.style.left = Math.min(Math.max(0, ev.clientX - dx), window.innerWidth - 60) + 'px';
        el.style.top  = Math.min(Math.max(0, ev.clientY - dy), window.innerHeight - 36) + 'px';
        el.style.right = 'auto'; el.style.bottom = 'auto';
      };
      const up = () => {
        document.removeEventListener('mousemove', mv);
        document.removeEventListener('mouseup', up);
        const r2 = el.getBoundingClientRect();
        writeJSON(saveKey, { x: Math.round(r2.left), y: Math.round(r2.top) });
      };
      document.addEventListener('mousemove', mv);
      document.addEventListener('mouseup', up);
      e.preventDefault();
    });
  }

  // ===== PANEL BÁO CÁO TRỰC (MỞ SẴN, THU GỌN ĐƯỢC) =====
  function initReportUI() {
    injectStyles();
    const st0 = readJSON(K_PANEL, {}) || {};
    const root = document.createElement('div');
    root.id = 'bct-root';
    root.innerHTML = `
      <div id="bct-head">
        <span>📋 ${SCRIPT_NAME} v${SCRIPT_VER} · <b id="bct-cnt">0</b> BN nhập viện<span id="bct-badge" style="display:none;margin-left:4px;" title="Ca trực trước chưa xuất PowerPoint">⚠</span></span>
        <button id="bct-tgl" class="bct-btn bct-btn-sm bct-btn-light" title="Thu gọn / Mở rộng">▾</button>
      </div>
      <div id="bct-body">
        <div id="bct-rp-panel">
          <div class="bct-rp-top">
            <div>
              <div class="bct-rp-title">📋 Báo Cáo Trực Ngoài Giờ</div>
              <div class="bct-rp-shift" id="bctrp-s-row">
                📅 Ca trực: <b id="bct-rp-shift" style="display:none;"></b><span id="bctrp-s-view" title="Bấm để sửa giờ, ngày của ca trực"></span>
                <span id="bctrp-s-edit"><input id="bctrp-s-start-t" class="bct-sx" type="text" inputmode="numeric" maxlength="5" placeholder="17:00" autocomplete="off" title="Giờ bắt đầu (24 giờ, vd 17:00)"><input id="bctrp-s-start-d" class="bct-sx bct-sd" type="text" maxlength="10" placeholder="20/12/2026" autocomplete="off" title="Ngày bắt đầu (dd/mm/yyyy)"> → <input id="bctrp-s-end-t" class="bct-sx" type="text" inputmode="numeric" maxlength="5" placeholder="07:00" autocomplete="off" title="Giờ kết thúc (24 giờ, vd 07:00)"><input id="bctrp-s-end-d" class="bct-sx bct-sd" type="text" maxlength="10" placeholder="21/12/2026" autocomplete="off" title="Ngày kết thúc (dd/mm/yyyy)">
                  <button id="bctrp-s-auto" class="bct-btn bct-btn-sm bct-btn-light" title="Về phiên trực gần nhất">↺</button><button id="bctrp-s-ok" class="bct-btn bct-btn-sm bct-btn-green" title="Lưu (Enter). Esc để bỏ sửa">✓</button>
                </span>
                <span id="bctrp-s-msg" class="bct-rp-note"></span>
              </div>
            </div>
            <div class="bct-rp-actions">
              <button id="bctrp-export" class="bct-btn bct-btn-green">📊 Xuất PowerPoint</button>
            </div>
          </div>
          <div id="bctrp-prev-warn" class="bct-rp-card" style="display:none;border-color:#ef6c00;background:#fff3e0;">
            <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;">
              <span id="bctrp-prev-text" style="flex:1;min-width:200px;color:#bf360c;font-size:12px;"></span>
              <button id="bctrp-prev-export" class="bct-btn bct-btn-sm bct-btn-green">📊 Xuất ca trước</button>
              <button id="bctrp-prev-skip" class="bct-btn bct-btn-sm bct-btn-light" title="Không nhắc nữa cho ca này">Bỏ qua</button>
            </div>
          </div>
          <div id="bct-rp-stats" class="bct-rp-stats"></div>

          <div class="bct-rp-card">
            <div class="bct-rp-h">I. Thành phần trực <span class="bct-rp-note">(làm mới mỗi ca trực)</span></div>
            <div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-bottom:6px;">
              <button id="bctrp-lich-btn" class="bct-btn bct-btn-sm" title="Chọn file PDF lịch trực cấp cứu của tháng. Tên trực được điền sẵn theo ngày của giờ Bắt đầu phiên trực, vẫn sửa tay được.">📅 Nhập lịch trực (PDF)</button>
              <button id="bctrp-lich-view" class="bct-btn bct-btn-sm bct-btn-light" style="display:none;">👁 Xem lịch đã nhập</button>
              <input id="bctrp-lich-file" type="file" accept="application/pdf,.pdf" style="display:none;">
              <span id="bctrp-lich-info" class="bct-rp-note"></span>
            </div>
            <div class="bct-rp-grid2">
              ${RP_ROLES.map(([lb, key]) => `
                <label class="bct-rp-row"><b>${lb}</b><input id="bctrp-tp-${key}" list="bctrp-dl-${key}" autocomplete="off"><datalist id="bctrp-dl-${key}"></datalist></label>`).join('')}
            </div>
          </div>

          <div class="bct-rp-card">
            <div class="bct-rp-h">II. Bệnh nhân hiện có các khoa <span class="bct-rp-note">(làm mới mỗi ca trực)</span></div>
            <div class="bct-rp-grid6">
              ${RP_HIENCO.map(([lb, key]) => `
                <label class="bct-rp-num">${lb}<input id="bctrp-hc-${key}" type="number" min="0"></label>`).join('')}
            </div>
            <div class="bct-rp-hcapi" style="display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;margin-top:6px;font-size:12px;">
              <button id="bctrp-hc-api" class="bct-btn bct-btn-sm bct-btn-green" title="Gọi lưới Buồng điều trị của HIS cho từng khoa đã tick (chỉ đọc), điền tổng số vào ô. Vẫn sửa tay được.">🔄 Lấy số BN hiện có từ HIS</button>
              <label style="cursor:pointer;"><input type="checkbox" id="bctrp-hc-all" checked> <b>Cả 5 khoa</b></label>
              ${RP_HIENCO.map(([lb, key]) => `<label style="cursor:pointer;"><input type="checkbox" class="bctrp-hc-pick" data-k="${key}" checked> ${lb}</label>`).join('')}
            </div>
            <div id="bctrp-hc-api-info" class="bct-rp-note" style="margin-top:2px;"></div>
            <div id="bctrp-hc-total" style="margin-top:6px;font-size:13px;color:#0d47a1;"></div>
          </div>

          <div class="bct-rp-card">
            <div class="bct-rp-h">🖥 Lấy BN nhập viện từ lưới HIS</div>
            <div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;">
              <button id="bctrp-grid-scan" class="bct-btn bct-btn-sm">🔎 Quét lưới</button>
              <button id="bctrp-grid-read" class="bct-btn bct-btn-sm bct-btn-green" style="display:none;">📥 Đọc phiếu các BN đã tick</button>
              <span id="bctrp-grid-info" class="bct-rp-note">Lọc lưới HIS hiện đủ BN của ca trực (ngày, số dòng/trang) rồi bấm Quét lưới.</span>
            </div>
            <div id="bctrp-grid-list" class="bct-rp-list"></div>
          </div>

          <div class="bct-rp-card">
            <div class="bct-rp-h" style="color:#9a031e;">🕯 Tử vong &amp; 🚑 Chuyển viện</div>
            <div style="display:flex;flex-wrap:wrap;align-items:center;gap:12px;">
              <label class="bct-rp-num" style="width:150px;color:#9a031e;">Số BN tử vong<input id="bctrp-tv-count" type="number" min="0" placeholder="0"></label>
              <label class="bct-rp-num" style="width:150px;color:#9a031e;">Số BN chuyển tuyến<input id="bctrp-ct-count" type="number" min="0" placeholder="0"></label>
            </div>
          </div>

          <div class="bct-rp-card">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">
              <div class="bct-rp-h" style="margin:0;">Bệnh nhân nhập viện trong ca trực</div>
              <button id="bct-clear-cases" class="bct-btn bct-btn-sm bct-btn-red" title="Xóa toàn bộ BN nhập viện đã đọc của ca trực này (trên máy này)">Xóa</button>
            </div>
            <div id="bct-cases-list"></div>
          </div>
        </div>
        <div id="bct-log-line">[Sẵn sàng]</div>
      </div>
    `;
    document.body.appendChild(root);
    makeDraggable(root, root.querySelector('#bct-head'), 'bct.pos.v1');
    if (!readJSON('bct.pos.v1', null)) { root.style.top = '60px'; root.style.right = '14px'; root.style.bottom = 'auto'; } // không đè thanh nổi của script khác
    const el = (id) => root.querySelector('#' + id);
    function setCollapsed(c) {
      el('bct-body').style.display = c ? 'none' : '';
      el('bct-tgl').textContent = c ? '▸' : '▾';
      const st = readJSON(K_PANEL, {}) || {};
      st.collapsed = !!c;
      writeJSON(K_PANEL, st);
    }
    el('bct-tgl').onclick = () => setCollapsed(el('bct-body').style.display !== 'none');
    // Ngăn phím gõ trong panel kích hoạt phím tắt HIS
    root.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Escape') { e.preventDefault(); setCollapsed(true); }   // 1.1.0: Esc = thu gọn bảng
    });
    // Esc khi con trỏ không nằm trong ô nào (bấm vào chỗ trống của trang): đóng bảng lịch nếu đang mở, không thì thu gọn
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      const dlg = document.getElementById('bct-lich-dlg');
      if (dlg) { e.preventDefault(); dlg.remove(); return; }
      const t = e.target;
      if (t !== document.body && t !== document.documentElement) return;   // hộp thoại khác đang mở → để nó tự đóng
      if (el('bct-body').style.display === 'none') return;
      e.preventDefault(); setCollapsed(true);
    });

    // ===== KHUNG BÁO CÁO TRỰC NGOÀI GIỜ =====
    const rpIsOpen = () => true;
    function openReportPanel(opts = {}) {
      setCollapsed(false);
      renderCases();
      // v1.3.0: tự quét lưới HIS khi mở (nếu trang có lưới danh sách BN)
      if (!opts.noScan && !running) {
        try { if (mainGridRows().length) el('bctrp-grid-scan').onclick(); } catch (e) { log('⚠ Tự quét lưới chưa được: ' + e.message); }
      }
    }
    // v1.5.0: BN nhập viện = BN đọc từ lưới HIS, chỉ 4 khoa nội trú (khoa khác bỏ qua)
    function shiftAdmitItems(rep) {
      return (rep.pkItems || []).filter((p) => inpatientKhoaKey(p.khoa));
    }
    function shiftUnknownKhoaItems(rep) {
      return (rep.pkItems || []).filter((p) => khoaUnknown(p.khoa));
    }


    function renderCases() {
      const sh = getReportShift();
      const rep = ensureShiftReport(sh);
      const pk = shiftAdmitItems(rep);
      const unk = shiftUnknownKhoaItems(rep);
      const total = pk.length;
      el('bct-cnt').textContent = String(total);
      el('bct-rp-shift').textContent = sh.label;
      el('bctrp-s-view').textContent = sh.label;
      fillSessionInputs(sh);
      // Thống kê theo khoa
      const byKhoa = new Map();
      const addK = (name) => { const k = rpClean(name) || '—'; const key = rpKey(k); const cur = byKhoa.get(key) || { name: k, n: 0 }; cur.n++; byKhoa.set(key, cur); };
      pk.forEach((p) => addK(p.khoa));
      checkPrevShiftExport();
      el('bct-rp-stats').innerHTML = (total
        ? `<b>Tổng: ${total} BN nhập viện</b> · ` + [...byKhoa.values()].map((x) => `${x.name} <b style="color:#e36414;">${x.n}</b>`).join(' · ')
        : '<span style="color:#78909c;">Chưa có bệnh nhân nhập viện trong ca trực này.</span>')
        + (unk.length ? ` · <span style="color:#c62828;">⚠ ${unk.length} BN chưa rõ khoa (chưa tính, chọn khoa bên dưới)</span>` : '');
      if (!rpIsOpen()) return;
      renderReportForm(sh, rep);
      const box = el('bct-cases-list');
      box.innerHTML = '';
      if (!total && !unk.length) { box.innerHTML = '<div style="color:#78909c;font-size:12px;">Chưa có ca nào.</div>'; return; }
      pk.concat(unk).forEach((p) => {
        const div = document.createElement('div');
        div.className = 'bct-item';
        div.innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <div><b>${p.hoTen}</b> · ${[p.gioiTinh, p.tuoi].filter(Boolean).join(' · ')} • <span style="color:#0d47a1;">${p.khoa || '—'}</span>${p.readBy ? ` <span style="color:#6a1b9a;font-size:11px;" title="Tài khoản đọc phiếu từ lưới HIS">👤 đọc bởi ${rpEsc(p.readBy)}</span>` : ''}</div>
            <span style="display:flex;align-items:center;gap:6px;">
              ${p.fromGrid ? `<select class="act-khoa" title="Chọn Khoa nhập viện" style="font-size:11px;padding:1px 3px;border:1px solid ${p.khoa && p.khoa !== '—' ? '#b0bec5' : '#ef6c00'};border-radius:3px;">
                <option value="">— Chọn khoa —</option>
                ${RP_KHOA_LIST.filter((k) => inpatientKhoaKey(k.tenKhoa)).map((k) => `<option ${rpKey(k.tenKhoa) === rpKey(p.khoa) ? 'selected' : ''}>${k.tenKhoa}</option>`).join('')}
                ${p.khoa && p.khoa !== '—' && !RP_KHOA_LIST.some((k) => rpKey(k.tenKhoa) === rpKey(p.khoa)) ? `<option selected>${p.khoa}</option>` : ''}
                <option value="__other">✎ Khoa khác (không tính)...</option>
              </select>` : ''}
              <span class="bct-badge bct-b-warn">${p.fromGrid ? '🖥 Từ lưới HIS' : '📄 Từ Phiếu vào viện'}</span>
            </span>
          </div>
          <div class="bct-item-sub">CĐ: ${rpEsc(cleanDxList(p.dx).join('; ')) || '—'} • Vào viện: ${p.vaoVien ? new Date(p.vaoVien).toLocaleString('vi-VN') : '?'}</div>
          <div class="bct-item-acts">
            <button class="bct-btn bct-btn-sm bct-btn-light act-del" title="Bỏ phiếu này khỏi báo cáo">🗑 Xóa</button>
          </div>`;
        const selK = div.querySelector('.act-khoa');
        if (selK) selK.onchange = () => {
          const r2 = ensureShiftReport(getReportShift());
          const it = (r2.pkItems || []).find((x) => x.id === p.id);
          let val = selK.value;
          if (val === '__other') { val = (prompt('Nhập tên khoa nhập viện:', p.khoa && p.khoa !== '—' ? p.khoa : 'Khoa ') || '').trim(); if (!val) { renderCases(); return; } }
          if (it) { it.khoa = rpCap(val) || '—'; saveShiftReport(r2); renderCases(); log(`✔ ${p.hoTen}: Khoa nhập viện = ${it.khoa}`); }
        };
        div.querySelector('.act-del').onclick = () => {
          if (!confirm(`Bỏ ${p.hoTen || '(không đọc được tên)'} khỏi báo cáo ca này?`)) return;
          const r2 = ensureShiftReport(getReportShift());
          r2.pkItems = (r2.pkItems || []).filter((x) => x.id !== p.id);
          saveShiftReport(r2);
          renderCases();
          log(`🗑 Đã bỏ phiếu vào viện của ${p.hoTen || '(không tên)'} khỏi báo cáo.`);
        };
        box.appendChild(div);
      });
    }

    // --- Form Báo Cáo: lưu theo từng ca trực (sang ca mới thì để trống) ---
    let rpPending = false; // đang có thay đổi chưa lưu → không ghi đè ô đang nhập khi đồng bộ về
    function renderReportForm(sh, rep) {
      if (!rpPending) {
        // v1.5.6: điền sẵn từ lịch trực (dòng ngày của giờ Bắt đầu); không đè ô đã sửa tay cho phiên này
        const lrow = lichRowForShift(sh);
        let changed = false;
        RP_ROLES.forEach(([, key]) => {
          const i = el('bctrp-tp-' + key);
          let v = rep.thanhPhan[key] || '';
          const col = LICH_TO_ROLE[key];
          const lv = lrow && col ? rpClean(lrow[col]) : '';
          const edited = !!(rep.tpEdited && rep.tpEdited[key]);
          if (lv && !edited && (!v || v === (rep.tpLich || {})[key]) && v !== lv) {
            v = lv;
            rep.thanhPhan[key] = lv;
            rep.tpLich = Object.assign({}, rep.tpLich, { [key]: lv });
            changed = true;
          }
          if (i && document.activeElement !== i) i.value = v;
        });
        if (changed) saveShiftReport(rep);
      }
      if (!rpPending) RP_HIENCO.forEach(([, key]) => { const i = el('bctrp-hc-' + key); if (i && document.activeElement !== i) i.value = rep.hienCo[key] ?? ''; });
      if (!rpPending && document.activeElement !== el('bctrp-ct-count')) el('bctrp-ct-count').value = rep.soChuyenTuyen ?? '';
      if (!rpPending && document.activeElement !== el('bctrp-tv-count')) el('bctrp-tv-count').value = rep.soTuVong ?? '';
      fillNameLists();
      updateHcTotal();
    }
    // v1.5.0: Tổng BN hiện có của cả 5 khoa (tự cộng khi số thay đổi)
    function updateHcTotal() {
      const box = el('bctrp-hc-total');
      if (!box) return;
      let sum = 0, filled = 0;
      RP_HIENCO.forEach(([, key]) => {
        const v = parseInt((el('bctrp-hc-' + key) || {}).value, 10);
        if (!isNaN(v) && v >= 0) { sum += v; filled++; }
      });
      box.innerHTML = `Tổng BN hiện có 5 khoa: <b style="font-size:15px;">${sum}</b>` + (filled < RP_HIENCO.length ? ` <span class="bct-rp-note">(còn ${RP_HIENCO.length - filled} khoa chưa có số)</span>` : '');
    }
    let rpSaveTimer = null;
    const rpTpEdited = new Set(); // v1.5.6: ô Thành phần trực sửa tay → không điền đè từ lịch trực
    function flushReportFields() {
      clearTimeout(rpSaveTimer);
      rpPending = false;
      const rep = ensureShiftReport(getReportShift());
      RP_ROLES.forEach(([, key]) => { rep.thanhPhan[key] = el('bctrp-tp-' + key).value.trim(); });
      if (rpTpEdited.size) {
        rep.tpEdited = Object.assign({}, rep.tpEdited);
        rpTpEdited.forEach((k) => { rep.tpEdited[k] = true; });
        rpTpEdited.clear();
      }
      RP_HIENCO.forEach(([, key]) => { rep.hienCo[key] = el('bctrp-hc-' + key).value.trim(); });
      rep.soChuyenTuyen = el('bctrp-ct-count').value.trim();
      rep.soTuVong = el('bctrp-tv-count').value.trim();
      saveShiftReport(rep);
    }
    const saveReportFields = () => {
      clearTimeout(rpSaveTimer);
      rpPending = true;
      rpSaveTimer = setTimeout(flushReportFields, 400);
    };
    RP_ROLES.forEach(([, key]) => {
      el('bctrp-tp-' + key).oninput = () => { rpTpEdited.add(key); saveReportFields(); };
      el('bctrp-tp-' + key).onchange = () => { rememberRoleName(key, el('bctrp-tp-' + key).value); fillNameLists(); };
    });
    RP_HIENCO.forEach(([, key]) => { el('bctrp-hc-' + key).oninput = () => { saveReportFields(); updateHcTotal(); }; });

    // --- v1.4.0: Lấy số BN hiện có từ HIS (tick 1 khoa hoặc cả 5) ---
    const hcPicks = () => [...document.querySelectorAll('.bctrp-hc-pick')];
    el('bctrp-hc-all').onchange = () => { const v = el('bctrp-hc-all').checked; hcPicks().forEach((c) => { c.checked = v; }); };
    hcPicks().forEach((c) => { c.onchange = () => { el('bctrp-hc-all').checked = hcPicks().every((x) => x.checked); }; });
    el('bctrp-hc-api').onclick = async () => {
      const btn = el('bctrp-hc-api'), info = el('bctrp-hc-api-info');
      const keys = hcPicks().filter((c) => c.checked).map((c) => c.dataset.k);
      if (!keys.length) { info.textContent = 'Chưa tick khoa nào.'; return; }
      btn.disabled = true;
      const okParts = [], errParts = [], noColParts = [];
      try {
        for (const key of keys) {
          const lb = (RP_HIENCO.find((x) => x[1] === key) || [key])[0];
          info.textContent = `Đang lấy ${lb}…`;
          info.style.color = '';
          try {
            const r = await countKhoaPatients(RP_HC_KHOAID[key]);
            const inp = el('bctrp-hc-' + key);
            if (inp) inp.value = String(r.count);
            let note = '';
            if (r.records != null && r.records !== r.raw) note = ` (HIS báo tổng ${r.records})`;
            if (r.raw && !r.colFound) {
              note += ' (chưa loại được BN ra viện: không thấy cột Xử trí)';
              noColParts.push(lb);
            } else if (r.allOut) {
              note += ' (mọi BN đều là Ra viện nên chưa lọc khoa này, kiểm tra lại lưới)';
              noColParts.push(lb);
            }
            okParts.push(`${lb} ${r.count}${note}`);
            log(`🔄 BN hiện có ${lb}: ${r.count} (lưới ${r.raw}, bỏ ${r.allOut ? 0 : r.excluded} đã xử trí ra viện, ${r.pages} trang)${note}`);
          } catch (e) {
            errParts.push(`${lb}: ${e.message}`);
            log(`⚠ Không lấy được BN hiện có ${lb}: ${e.message}`);
          }
        }
        if (okParts.length) { saveReportFields(); updateHcTotal(); }
        const t = new Date();
        const hhmm = String(t.getHours()).padStart(2, '0') + ':' + String(t.getMinutes()).padStart(2, '0');
        info.textContent = (okParts.length ? `✔ ${hhmm} đã điền: ${okParts.join(', ')}.` : '')
          + (errParts.length ? ` ✖ Lỗi, nhập tay: ${errParts.join('; ')}.` : '');
        info.style.color = (errParts.length || noColParts.length) ? '#c62828' : '';
      } finally { btn.disabled = false; }
    };
    el('bctrp-ct-count').oninput = saveReportFields;
    el('bctrp-tv-count').oninput = saveReportFields;

    // --- v1.0.7: Lấy BN nhập viện từ lưới HIS ---
    let gridCands = [];
    el('bctrp-grid-scan').onclick = () => {
      const sh = getReportShift();
      const r = scanGridAdmissions(sh);
      const rep0 = ensureShiftReport(sh);
      // Khoa đã biết: phiếu đã đọc trước đó trong ca này
      const caseBy = new Map();
      const caseMa = new Set();
      const gotBy = new Map((rep0.pkItems || []).filter((p) => p.maBN).map((p) => [p.maBN, p]));
      gridCands = r.items.map((it) => {
        const c = caseBy.get(it.maBN), g = gotBy.get(it.maBN);
        const khoa = it.khoa || (g && g.khoa !== '—' ? g.khoa : '') || (c && c.tenKhoa) || '';
        return Object.assign(it, { khoa, status: gotBy.has(it.maBN) ? 'done' : caseMa.has(it.maBN) ? 'script' : 'new' });
      }).filter((it) => !it.khoa || inpatientKhoaKey(it.khoa)); // v1.5.0: khoa khác không tính
      const info = el('bctrp-grid-info');
      if (!r.rows) { info.textContent = '✖ Không thấy lưới danh sách BN (cần cột Mã BN) trên trang này.'; el('bctrp-grid-list').innerHTML = ''; el('bctrp-grid-read').style.display = 'none'; return; }
      info.textContent = `Lưới có ${r.rows} dòng → ${gridCands.length} BN nhập viện trong ca` +
        (r.outShift ? ` · bỏ ${r.outShift} BN ngoài giờ ca trực` : '') +
        (r.noTime ? ` · ${r.noTime} BN không đọc được giờ (vẫn liệt kê)` : '') +
        (r.hasXuTriCol ? '' : ' · ⚠ không thấy cột Xử trí, đang dò chữ "Nhập viện" trên cả dòng') +
        (gridCands.some((x) => !x.khoa) ? ' · Khoa của BN chưa rõ sẽ được đọc trên phiếu khi Đọc phiếu' : '');
      const box = el('bctrp-grid-list');
      box.innerHTML = '';
      gridCands.forEach((it, i) => {
        const row = document.createElement('label');
        row.className = 'bct-rp-li';
        row.style.cursor = 'pointer';
        const tag = it.status === 'script' ? '<span class="bct-badge bct-b-warn" title="Lấy dữ liệu từ ca chạy qua script, không cần mở phiếu">mới · có ca script</span>'
          : it.status === 'done' ? '<span class="bct-badge bct-b-ok">đã đọc</span>' : '<span class="bct-badge bct-b-warn">mới</span>';
        row.innerHTML = `<span><input type="checkbox" data-i="${i}" ${it.status !== 'done' ? 'checked' : ''}> <b>${it.hoTen || it.maBN}</b> (${it.maBN}) · ${it.vaoVien ? new Date(it.vaoVien).toLocaleString('vi-VN') : 'không rõ giờ'} · <i>${it.khoa || 'chưa rõ khoa'}</i></span>${tag}`;
        box.appendChild(row);
      });
      el('bctrp-grid-read').style.display = gridCands.length ? '' : 'none';
      log(`🔎 Quét lưới: ${gridCands.length} BN nhập viện trong ca (${gridCands.filter((x) => x.status !== 'done').length} chưa đọc).`);
    };
    el('bctrp-grid-read').onclick = async () => {
      if (running) { notifyBusy(); return; }
      const picks = [...el('bctrp-grid-list').querySelectorAll('input[type=checkbox]:checked')].map((c) => gridCands[+c.dataset.i]).filter(Boolean);
      if (!picks.length) { alert('Chưa tick bệnh nhân nào.'); return; }
      running = true; stopFlag = false;
      const ctx = { sh: getReportShift() };
      let ok = 0, nApi = 0, nPop = 0, nScript = 0, hidden = false;
      const nameOf = (it) => `${it.hoTen || ''} (${it.maBN})`.trim();
      const savePk = (p, it) => {
        if (!inpatientKhoaKey(p.khoa) && !khoaUnknown(p.khoa)) log(`  ℹ ${p.hoTen || it.maBN} vào ${p.khoa} — không thuộc 4 khoa nội trú, không tính`);
        const rep1 = ensureShiftReport(getReportShift());
        rep1.pkItems = (rep1.pkItems || []).filter((x) => x.maBN !== p.maBN && x.id !== p.id);
        rep1.pkItems.push(p);
        saveShiftReport(rep1);
        it.status = 'done'; ok++;
      };
      try {
        const apiItems = [];
        for (const it of picks) {
          if (stopFlag) break;
          apiItems.push(it);
        }
        // 1) Đọc nhanh qua Phiếu khám vào viện, 3 BN cùng lúc, không mở popup
        const popupQ = [];
        if (apiItems.length && !stopFlag) {
          log(`⚡ Đọc nhanh ${apiItems.length} phiếu qua HIS (${FR_PARALLEL} BN cùng lúc, không mở popup)...`);
          await frPool(apiItems, FR_PARALLEL, async (it, i) => {
            const tag = `[${i + 1}/${apiItems.length}]`;
            try {
              const r = await readPhieuViaApi(it, ctx);
              savePk(r.p, it); nApi++;
              log(`  ✔ ${tag} ${r.p.hoTen} (${it.maBN}) · lấy qua Phiếu khám vào viện · ${r.p.khoa} (${r.khoaSrc}) · ${r.p.dx.join('; ') || 'chưa có chẩn đoán'}`);
              r.notes.forEach((n) => log(`  ⚠ ${r.p.hoTen}: ${n}`));
            } catch (e) {
              if (stopFlag) return;
              popupQ.push(it);
              log(`  ↪ ${tag} ${nameOf(it)}: ${e.message} → dự phòng: mở popup Khám bệnh/Xử trí`);
            }
          });
        }
        // 2) Dự phòng: mở popup Khám bệnh → Xử trí (như bản trước) cho BN không đọc nhanh được
        if (popupQ.length && !stopFlag) {
          log(`🪟 Mở popup cho ${popupQ.length} BN không đọc nhanh được...`);
          root.style.display = 'none'; hidden = true;
          for (const [i, it] of popupQ.entries()) {
            if (stopFlag) break;
            log(`📥 [${i + 1}/${popupQ.length}] Mở popup ${nameOf(it)}...`);
            try {
              const p = await readPhieuFromKhamPopup(it);
              p.readVia = 'popup';
              savePk(p, it); nPop++;
              log(`  ✔ ${p.hoTen} · lấy qua popup Khám bệnh/Xử trí · ${p.dx.join('; ') || 'chưa có chẩn đoán'}`);
            } catch (e) {
              if (stopFlag) break;
              log(`  ✖ ${it.maBN}: ${e.message}`);
            }
            await sleep(600);
          }
        }
      } finally {
        running = false;
        if (hidden) root.style.display = '';
        openReportPanel({ noScan: true });
        el('bctrp-grid-scan').onclick();
        log(`✔ Đã đọc ${ok}/${picks.length} phiếu vào báo cáo: ${nApi} đọc nhanh qua HIS, ${nPop} qua popup${nScript ? `, ${nScript} từ ca chạy qua script` : ''}.`);
      }
    };

    // ===== v1.5.6: PHIÊN TRỰC TỰ CHỌN =====
    // v1.5.8: chữ đậm khoảng ca; bấm vào thì sửa ngay tại chỗ (4 ô nhỏ gõ chữ), ✓/Enter lưu, Esc bỏ
    const SESS_IDS = ['bctrp-s-start-t', 'bctrp-s-start-d', 'bctrp-s-end-t', 'bctrp-s-end-d'];
    const sessEditing = () => !!el('bctrp-s-edit') && el('bctrp-s-edit').style.display === 'inline';
    function fillSessionInputs(sh) {
      if (!el('bctrp-s-start-t') || sessEditing()) return;
      el('bctrp-s-start-t').value = fmtHM(sh.start); el('bctrp-s-start-d').value = fmtDMY(sh.start);
      el('bctrp-s-end-t').value = fmtHM(sh.end); el('bctrp-s-end-d').value = fmtDMY(sh.end);
    }
    // giờ 24 giờ: 17:00, 17h00, 1700, 17
    function parseHM(v) {
      const m = /^\s*(\d{1,2})\s*[:hH.]?\s*(\d{2})?\s*$/.exec(String(v || ''));
      if (!m) return null;
      const h = +m[1], mi = m[2] === undefined ? 0 : +m[2];
      return h <= 23 && mi <= 59 ? { h, mi } : null;
    }
    // ngày: 20/12/2026, 20-12-2026, 20.12.2026, 20122026
    function parseDMYText(v) {
      const t = String(v || '').trim();
      const m = /^(\d{1,2})\s*[\/.\-]\s*(\d{1,2})\s*[\/.\-]\s*(\d{4})$/.exec(t) || /^(\d{2})(\d{2})(\d{4})$/.exec(t);
      if (!m) return null;
      const d = new Date(+m[3], +m[2] - 1, +m[1]);
      return d.getFullYear() === +m[3] && d.getMonth() === +m[2] - 1 && d.getDate() === +m[1] ? d : null;
    }
    const markBad = (id, bad) => { const n = el(id); if (n) n.classList.toggle('bct-bad', !!bad); };
    const sessMsg = (t) => { const msg = el('bctrp-s-msg'); msg.textContent = t || ''; msg.style.color = t ? '#c62828' : ''; };
    const readSessInput = (dId, tId) => {
      const d = parseDMYText(el(dId).value), t = parseHM(el(tId).value);
      markBad(tId, !t); markBad(dId, !d);
      if (!d || !t) return null;
      el(tId).value = `${pad2(t.h)}:${pad2(t.mi)}`;
      el(dId).value = fmtDMY(d);
      return new Date(d.getFullYear(), d.getMonth(), d.getDate(), t.h, t.mi, 0, 0);
    };
    function openSessEdit() {
      fillSessionInputs(getReportShift());
      SESS_IDS.forEach((id) => markBad(id, false));
      sessMsg('');
      el('bctrp-s-view').style.display = 'none';
      el('bctrp-s-edit').style.display = 'inline';
      el('bctrp-s-start-t').focus();
      try { el('bctrp-s-start-t').select(); } catch (_) {}
    }
    function closeSessEdit() {
      el('bctrp-s-edit').style.display = 'none';
      el('bctrp-s-view').style.display = '';
      SESS_IDS.forEach((id) => markBad(id, false));
      fillSessionInputs(getReportShift());
    }
    function applySession(startD, endD, auto) {
      if (rpPending) flushReportFields(); // lưu ô đang nhập vào phiên cũ trước khi đổi
      if (!auto) {
        if (!startD || !endD) { sessMsg('⚠ Giờ dạng 17:00, ngày dạng 20/12/2026.'); return false; }
        if (endD <= startD) { markBad('bctrp-s-end-t', true); markBad('bctrp-s-end-d', true); sessMsg('⚠ Kết thúc phải sau bắt đầu.'); return false; }
        if (endD - startD > 72 * 3600 * 1000) { markBad('bctrp-s-end-d', true); sessMsg('⚠ Phiên trực dài quá 3 ngày.'); return false; }
        writeJSON(K_RP_SESSION, { start: startD.getTime(), end: endD.getTime(), autoKey: autoReportShift().key });
      } else writeJSON(K_RP_SESSION, null);
      sessMsg('');
      closeSessEdit();
      const sh = getReportShift();
      gridCands = [];
      el('bctrp-grid-list').innerHTML = '';
      el('bctrp-grid-read').style.display = 'none';
      renderCases();
      log(`📅 Phiên trực: ${sh.label}`);
      try { if (!running && mainGridRows().length) el('bctrp-grid-scan').onclick(); } catch (_) {}
      return true;
    }
    const commitSess = () => applySession(readSessInput('bctrp-s-start-d', 'bctrp-s-start-t'), readSessInput('bctrp-s-end-d', 'bctrp-s-end-t'), false);
    el('bctrp-s-view').onclick = openSessEdit;
    el('bctrp-s-ok').onclick = commitSess;
    el('bctrp-s-auto').onclick = () => applySession(null, null, true);
    SESS_IDS.forEach((id) => {
      el(id).onkeydown = (e) => {
        if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); commitSess(); }
        else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); sessMsg(''); closeSessEdit(); }
      };
    });
    // đổi ngày bắt đầu → ngày kết thúc tự thành hôm sau (vẫn sửa được)
    el('bctrp-s-start-d').onchange = () => {
      const d = parseDMYText(el('bctrp-s-start-d').value);
      markBad('bctrp-s-start-d', !d);
      if (d) { el('bctrp-s-start-d').value = fmtDMY(d); el('bctrp-s-end-d').value = fmtDMY(new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)); markBad('bctrp-s-end-d', false); }
    };
    ['bctrp-s-start-t', 'bctrp-s-end-t'].forEach((id) => { el(id).onchange = () => { const t = parseHM(el(id).value); markBad(id, !t); if (t) el(id).value = `${pad2(t.h)}:${pad2(t.mi)}`; }; });

    // ===== v1.5.6: NHẬP LỊCH TRỰC (PDF) → ĐIỀN SẴN THÀNH PHẦN TRỰC =====
    function lichMonthKey(d) { return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`; }
    function renderLichStatus() {
      if (!el('bctrp-lich-info')) return;
      const sh = getReportShift();
      const all = readJSON(K_RP_LICH, {}) || {};
      const m = all[lichMonthKey(sh.start)];
      const box = el('bctrp-lich-info');
      el('bctrp-lich-view').style.display = m ? '' : 'none';
      if (!m) { box.textContent = `Chưa nhập lịch trực tháng ${pad2(sh.start.getMonth() + 1)}/${sh.start.getFullYear()}.`; box.style.color = ''; return; }
      const row = m.days[sh.start.getDate()];
      box.textContent = `Lịch tháng ${pad2(m.month)}/${m.year} (${Object.keys(m.days).length} ngày) · ` +
        (row ? `điền theo dòng ngày ${pad2(sh.start.getDate())}` : `⚠ lịch không có dòng ngày ${pad2(sh.start.getDate())}`);
      box.style.color = row ? '' : '#c62828';
    }
    function showLichSummary(mk) {
      const all = readJSON(K_RP_LICH, {}) || {};
      const m = all[mk];
      if (!m) return;
      const old = document.getElementById('bct-lich-dlg');
      if (old) old.remove();
      const used = {};
      Object.entries(LICH_TO_ROLE).forEach(([role, col]) => { used[col] = (RP_ROLES.find((r) => r[1] === role) || [''])[0]; });
      const cols = LICH_COLS.slice(1);
      const nDays = new Date(m.year, m.month, 0).getDate();
      const sh = getReportShift();
      const curDay = lichMonthKey(sh.start) === mk ? sh.start.getDate() : 0;
      const dlg = document.createElement('div');
      dlg.id = 'bct-lich-dlg';
      dlg.style.cssText = 'position:fixed;inset:0;z-index:2147482900;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;padding:10px;box-sizing:border-box;';
      const head = cols.map(([k, lb]) => `<th style="padding:3px 5px;border:1px solid #90a4ae;background:${used[k] ? '#0d47a1' : '#eceff1'};color:${used[k] ? '#fff' : '#263238'};font-size:11px;">${rpEsc(lb)}${used[k] ? `<div style="font-weight:normal;color:#ffe082;">→ ${rpEsc(used[k])}</div>` : ''}</th>`).join('');
      let body = '';
      for (let d = 1; d <= nDays; d++) {
        const r = m.days[d];
        const bg = d === curDay ? '#fff8e1' : (d % 2 ? '#fff' : '#f5f7f8');
        body += `<tr style="background:${bg};"><td style="padding:2px 5px;border:1px solid #cfd8dc;font-weight:bold;">${d}</td>` +
          (r ? cols.map(([k]) => `<td style="padding:2px 5px;border:1px solid #cfd8dc;white-space:nowrap;">${rpEsc(r[k] || '')}</td>`).join('')
            : `<td colspan="${cols.length}" style="padding:2px 5px;border:1px solid #cfd8dc;color:#c62828;">không đọc được dòng ngày này</td>`) + '</tr>';
      }
      dlg.innerHTML = `
        <div style="background:#fff;max-width:98vw;max-height:94vh;border-radius:8px;display:flex;flex-direction:column;overflow:hidden;font:12px Arial,sans-serif;color:#222;box-shadow:0 8px 28px rgba(0,0,0,.4);">
          <div style="background:#0d47a1;color:#fff;padding:8px 12px;display:flex;justify-content:space-between;align-items:center;gap:12px;">
            <b>📅 Lịch trực tháng ${pad2(m.month)}/${m.year} — kiểm tra tên đã vào đúng cột chưa</b>
            <button id="bct-lich-close" class="bct-btn bct-btn-sm bct-btn-light">✖ Đóng</button>
          </div>
          <div style="padding:6px 12px;font-size:11px;color:#546e7a;">Cột xanh đậm là cột dùng để điền sẵn Thành phần trực. Trực các khoa không lấy từ lịch.${(m.warn || []).length ? ` <span style="color:#c62828;">⚠ ${rpEsc(m.warn.join('; '))}</span>` : ''}${curDay ? ' Dòng vàng là ngày của phiên trực đang chọn.' : ''}</div>
          <div style="overflow:auto;padding:0 12px 12px;"><table style="border-collapse:collapse;">
            <thead><tr><th style="padding:3px 5px;border:1px solid #90a4ae;background:#eceff1;font-size:11px;">Ngày</th>${head}</tr></thead><tbody>${body}</tbody></table></div>
        </div>`;
      document.body.appendChild(dlg);
      dlg.querySelector('#bct-lich-close').onclick = () => dlg.remove();
      dlg.onclick = (e) => { if (e.target === dlg) dlg.remove(); };
    }
    el('bctrp-lich-btn').onclick = () => { el('bctrp-lich-file').value = ''; el('bctrp-lich-file').click(); };
    el('bctrp-lich-view').onclick = () => showLichSummary(lichMonthKey(getReportShift().start));
    el('bctrp-lich-file').onchange = async () => {
      const f = el('bctrp-lich-file').files && el('bctrp-lich-file').files[0];
      if (!f) return;
      const info = el('bctrp-lich-info');
      info.textContent = '⏳ Đang đọc lịch trực...'; info.style.color = '';
      try {
        const r = await readLichPdf(f);
        const nDays = Object.keys(r.days).length;
        if (!nDays) throw new Error('không thấy bảng lịch trực (dòng ngày 1–31) trong file');
        if (!r.month || !r.year) {
          const sh = getReportShift();
          const ans = prompt('Không đọc được tháng, năm trên lịch. Nhập tháng/năm của lịch (vd 12/2026):', `${pad2(sh.start.getMonth() + 1)}/${sh.start.getFullYear()}`);
          const mm = /^\s*(\d{1,2})\s*\/\s*(\d{4})\s*$/.exec(ans || '');
          if (!mm || +mm[1] < 1 || +mm[1] > 12) throw new Error('chưa có tháng/năm của lịch');
          r.month = +mm[1]; r.year = +mm[2];
        }
        const all = readJSON(K_RP_LICH, {}) || {};
        const mk = `${r.year}-${pad2(r.month)}`;
        all[mk] = { month: r.month, year: r.year, fileName: f.name, importedAt: Date.now(), days: r.days, warn: r.warn };
        Object.keys(all).sort().reverse().slice(3).forEach((k) => { delete all[k]; }); // giữ 3 tháng gần nhất
        writeJSON(K_RP_LICH, all);
        log(`📅 Đã nhập lịch trực tháng ${pad2(r.month)}/${r.year}: ${nDays} ngày${r.warn.length ? ' · ⚠ ' + r.warn.join('; ') : ''}`);
        renderCases();
        showLichSummary(mk);
      } catch (e) {
        info.textContent = '✖ Không đọc được lịch trực: ' + e.message; info.style.color = '#c62828';
        log('✖ Không đọc được lịch trực: ' + e.message);
      }
    };

    // v1.3.0: xuất PowerPoint cho 1 ca trực (ca hiện tại, hoặc ca trước khi được nhắc)
    async function exportShiftPptx(sh, isCurrent) {
      try {
        clearTimeout(rpSaveTimer);
        if (isCurrent) {
          // Lưu ngay các ô đang nhập
          const rep0 = ensureShiftReport(sh);
          RP_ROLES.forEach(([, key]) => { rep0.thanhPhan[key] = el('bctrp-tp-' + key).value.trim(); rememberRoleName(key, rep0.thanhPhan[key]); });
          RP_HIENCO.forEach(([, key]) => { rep0.hienCo[key] = el('bctrp-hc-' + key).value.trim(); });
          rep0.soChuyenTuyen = el('bctrp-ct-count').value.trim();
          rep0.soTuVong = el('bctrp-tv-count').value.trim();
          saveShiftReport(rep0);
        }
        const rep = ensureShiftReport(sh);
        const pk = shiftAdmitItems(rep).map((p) => Object.assign({ dx: [], vitals: {} }, p, { dx: cleanDxList(p.dx), vaoVien: p.vaoVien ? new Date(p.vaoVien) : null }));
        const nUnk = shiftUnknownKhoaItems(rep).length;
        if (nUnk && !confirm(`Còn ${nUnk} BN nhập viện chưa rõ khoa nên chưa được tính.\nVẫn xuất PowerPoint?`)) return false;
        const num = (v) => { const n = parseInt(v, 10); return isNaN(n) || n < 0 ? 0 : n; };
        const rp = {
          shift: sh,
          thanhPhan: rep.thanhPhan,
          hienCo: { hscc: num(rep.hienCo.hscc), tn: num(rep.hienCo.tn), nhi: num(rep.hienCo.nhi), noi: num(rep.hienCo.noi), dongy: num(rep.hienCo.dongy) },
          soChuyenTuyen: Math.min(num(rep.soChuyenTuyen), 50),
          soTuVong: Math.min(num(rep.soTuVong), 50),
          patients: pk
        };
        log(`📊 Đang tạo file PowerPoint giao ban (ca ${sh.label})...`);
        const name = await exportGiaoBanPptx(rp);
        markShiftExported(sh.key, Date.now());
        log(`✔ Đã xuất ${name} (${rp.patients.length} BN nhập viện${rp.soTuVong ? `, ${rp.soTuVong} slide tử vong` : ''}${rp.soChuyenTuyen ? `, ${rp.soChuyenTuyen} slide chuyển viện` : ''}).`);
        renderCases();
        return true;
      } catch (e) {
        log('✖ Lỗi xuất PowerPoint: ' + e.message);
        alert('✖ Lỗi xuất PowerPoint:\n' + e.message);
        return false;
      }
    }
    el('bctrp-export').onclick = () => exportShiftPptx(getReportShift(), true);

    // --- v1.3.0: Nhắc xuất PowerPoint ca trực trước ---
    function prevShiftOf(sh) { return getReportShift(new Date(sh.start.getTime() - 60 * 1000)); }
    function markShiftExported(key, val) {
      const all = readJSON(K_RP_EXPORTED, {}) || {};
      all[key] = val;
      Object.keys(all).sort().reverse().slice(40).forEach((k) => { delete all[k]; });
      writeJSON(K_RP_EXPORTED, all);
    }
    function checkPrevShiftExport() {
      const prev = prevShiftOf(getReportShift());
      const done = (readJSON(K_RP_EXPORTED, {}) || {})[prev.key];
      const repP = ensureShiftReport(prev);
      const n = shiftAdmitItems(repP).length;
      const show = !done && n > 0;
      el('bctrp-prev-warn').style.display = show ? 'block' : 'none';
      el('bct-badge').style.display = show ? '' : 'none';
      if (show) el('bctrp-prev-text').textContent = `⚠ Ca trực trước (${prev.label}) có ${n} BN nhập viện nhưng máy này chưa xuất PowerPoint.`;
    }
    el('bctrp-prev-export').onclick = () => exportShiftPptx(prevShiftOf(getReportShift()), false);
    el('bctrp-prev-skip').onclick = () => { markShiftExported(prevShiftOf(getReportShift()).key, 'skip'); checkPrevShiftExport(); };

    // --- v1.3.0: Gợi ý tên ở Thành phần trực ---
    function rememberRoleName(key, val) {
      const v = rpClean(val);
      if (!v) return;
      const all = readJSON(K_RP_NAMES, {}) || {};
      const cur = (all[key] || []).filter((x) => rpKey(x) !== rpKey(v));
      cur.unshift(v);
      all[key] = cur.slice(0, 15);
      writeJSON(K_RP_NAMES, all);
    }
    function fillNameLists() {
      const all = readJSON(K_RP_NAMES, {}) || {};
      const sh = getReportShift();
      RP_ROLES.forEach(([, key]) => {
        const dl = el('bctrp-dl-' + key);
        if (!dl) return;
        // tên của cột đó trong lịch trực cả tháng, rồi tới tên đã nhập trước đây
        const col = LICH_TO_ROLE[key];
        const names = uniqList((col ? lichNamesForShift(sh, col) : []).concat(all[key] || []));
        dl.innerHTML = names.map((v) => `<option value="${rpEsc(v)}"></option>`).join('');
      });
      renderLichStatus();
    }


    el('bct-clear-cases').onclick = () => {
      const sh = getReportShift();
      const rep = ensureShiftReport(sh);
      const n = (rep.pkItems || []).length;
      if (!n) { alert('Ca trực này chưa có BN nào để xóa.'); return; }
      if (!confirm(`Xóa toàn bộ ${n} BN nhập viện đã đọc của ca trực ${sh.label} trên máy này?`)) return;
      rep.pkItems = [];
      saveShiftReport(rep);
      renderCases();
      log('🗑 Đã xóa danh sách BN nhập viện của ca trực này.');
    };

    // Mở sẵn panel (giữ trạng thái thu gọn lần trước), tự quét lưới nếu panel đang mở
    if (st0.collapsed) { renderCases(); setCollapsed(true); }
    else openReportPanel();
    // Sang ca trực mới thì làm mới
    let lastKey = getReportShift().key;
    setInterval(() => {
      const k = getReportShift().key;
      if (k !== lastKey) { lastKey = k; renderCases(); }
    }, 60 * 1000);
  }

  if (IS_NGOAITRU) initReportUI();
})();
