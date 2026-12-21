// ==UserScript==
// @name         Phiếu công khai mở rộng (VNPT HIS - BVĐK Lạng Giang)
// @namespace    anhdung.bvlg
// @version      1.6.0
// @description  2 nút bên phải nút QLBA ở trang hành chính nội trú: lấy Phiếu công khai dịch vụ KCB nội trú từ HIS, dựng phiếu mở rộng A4 ngang (13 cột ngày, chỉ điền ngày đầu) để in, tải Excel, xuất PDF và in một chạm.
// @match        https://bvbacgiang.vncare.vn/vnpthis/*
// @noframes
// @run-at       document-idle
// @grant        unsafeWindow
// @updateURL    https://raw.githubusercontent.com/anhdungbvlg-dot/ANHDUNG/main/Phieu-Cong-Khai-Mo-Rong.user.js
// @downloadURL  https://raw.githubusercontent.com/anhdungbvlg-dot/ANHDUNG/main/Phieu-Cong-Khai-Mo-Rong.user.js
// @require      https://cdn.jsdelivr.net/npm/pdfjs-dist@2.16.105/legacy/build/pdf.min.js#sha256=6c339beabbb74a9705608284b97155113bbefe1ce0011dc0bf3d25b8dc6b32ee
// @require      https://cdn.jsdelivr.net/npm/pdfjs-dist@2.16.105/legacy/build/pdf.worker.min.js#sha256=19bf7ed5cdfdbe980a68e5096bb20ab9862be8e65d9ae4f82ac18d2bcfacbb40
// @require      https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js#sha256=98ccf17aa10c20bb1301762618fcc9b6ab3a4e7f26b6071d64d0b41154df3875
// @require      https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js#sha256=e87e550794322e574a1fda0c1549a3c70dae5a93d9113417a429016838eab8cb
// ==/UserScript==

/*
  Cách chạy:
  1. Ở trang hành chính nội trú, chọn 1 BN trên lưới, bấm "📋 Phiếu công khai mở rộng" (cạnh nút In ấn).
  2. Script lấy khoảng ngày (NTU01H039_965), rồi lấy Phiếu công khai dịch vụ KCB nội trú (PHIEU_CKHAI_DICHVU_KCB)
     qua /vnpthis/report/DirectReport. Thử lần lượt dạng html → xlsx → pdf, dạng nào HIS trả được thì đọc dạng đó.
  3. So họ tên, ngày sinh trên phiếu với BN đang chọn. Lệch thì dừng.
  4. Mở tab mới: phiếu mở rộng A4 (13 cột ngày từ ngày vào viện). Người dùng tự bấm In, hoặc bấm Tải Excel.
  5. (1.1.0) Nút "📄 Xuất PDF": bấm là tải thẳng file PDF của BN đang chọn, không mở tab.
  6. (1.2.0) PDF luôn là A4 ngang (bảng dựng theo khổ ngang). 2 nút nằm ngay bên phải nút QLBA, nền xanh ngọc.
  7. (1.3.0) PDF: cỡ chữ 10 toàn phiếu, bảng giãn đủ chiều ngang A4; hết chỗ thì sang trang sau,
     lặp dòng tiêu đề cột, không cắt đôi một dòng.
  8. (1.4.0) Nhóm con xét nghiệm của HIS (Huyết học, Sinh hóa, Nước tiểu, Vi sinh, Miễn dịch, Đông máu…)
     vào chung mục "1. Xét nghiệm." thành dòng con theo thứ tự HIS, không tạo ô mới cuối bảng.
  9. (1.5.0) So tên nhóm HIS chuẩn hoá chữ (bỏ số thứ tự, dấu chấm, dấu tách rời) để vào đúng mục 1–4;
     thêm mục 5 "Dịch vụ kỹ thuật"; chỉ điền số lượng ngày bắt đầu phiếu (dịch vụ chỉ có từ ngày 2 trở đi thì bỏ),
     12 cột ngày sau để trống; trang in, Excel, PDF luôn A4 ngang chữ 10; nút Xuất PDF tải file và mở hộp thoại in.
  10. (1.6.0) Thứ tự mục: 1 Thuốc, dịch truyền; 2 Xét nghiệm; 3 Chẩn đoán hình ảnh; 4 Vật tư y tế; 5 Dịch vụ kỹ thuật.
  Không lưu dữ liệu BN, phiếu HIS hay mã phiên (uuid) lên máy. Không tự bấm In.
*/

(function () {
  'use strict';

  const VER = '1.6.0';
  const TAG = '[PCK-MR ' + VER + ']';
  const REPORT_CODE = 'PHIEU_CKHAI_DICHVU_KCB';
  const SP_KHOANGNGAY = 'NTU01H039_965';
  const PRINT_BTN = '#toolbarIdbtnPrint';
  const ANCHOR_BTN = '#toolbarIdbtnQLBA'; // 1.2.0: 2 nút đặt ngay bên phải nút QLBA (không có QLBA thì cạnh In ấn)
  const BTN_ID = 'pckmr-btn';
  const PDF_BTN_ID = 'pckmr-pdf-btn';
  const SO_COT_NGAY = 13;
  const TIMEOUT = 30000;
  const THU_DINH_DANG = ['html', 'xlsx', 'pdf']; // thứ tự thử lấy phiếu từ HIS
  const PDF_WORKER_URL = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@2.16.105/legacy/build/pdf.worker.min.js';

  const XN_RE = /xet nghiem|huyet hoc|sinh hoa|hoa sinh|nuoc tieu|vi sinh|vi khuan|mien dich|dong mau|khi mau|te bao|giai phau benh|ky sinh trung|sinh hoc phan tu|di truyen hoc|nhom mau|dich choc/;
  // 4 nhóm của mẫu mở rộng, số dòng cố định (nhóm nhiều dịch vụ hơn thì tự thêm dòng)
  const NHOM = [
    // 1.4.0: nhóm con xét nghiệm của HIS cũng về mục Xét nghiệm
    { key: 'xn', label: 'Xét nghiệm.', rows: 15, re: XN_RE },
    { key: 'cdha', label: 'Chẩn đoán hình ảnh.', rows: 5, re: /chan doan hinh anh|tham do chuc nang|hinh anh/ },
    { key: 'thuoc', label: 'Thuốc, dịch truyền.', rows: 13, re: /thuoc|dich truyen/ },
    { key: 'vt', label: 'Vật tư y tế.', rows: 6, re: /vat tu/ },
    // 1.5.0: mục 5 riêng cho dịch vụ kỹ thuật (vd khí dung, thủ thuật)
    { key: 'dvkt', label: 'Dịch vụ kỹ thuật.', rows: 4, re: /dich vu ky thuat|ky thuat|thu thuat|phau thuat|khi dung|vat ly tri lieu|phuc hoi chuc nang|cham cuu|xoa bop|bam huyet/ }
  ];
  // 1.6.0: thứ tự in các mục (thứ tự dò tên nhóm vẫn theo NHOM ở trên)
  const THU_TU_MUC = ['thuoc', 'xn', 'cdha', 'vt', 'dvkt'];
  const TXT = {
    title: 'PHIẾU CÔNG KHAI DỊCH VỤ KHÁM, CHỮA BỆNH NỘI TRÚ',
    tt: 'TT', ten: 'Tên Dịch vụ khám bệnh, chữa bệnh', dv: 'Đơn vị', sl: 'Số lượng', gc: 'Ghi chú',
    nguoiLap: 'Người lập phiếu (hàng ngày ghi tên vào ô)',
    kyXacNhan: 'Ký xác nhận của người bệnh / người nhà',
    note: 'Ghi chú: Phiếu được lập hàng ngày, treo ở đầu hoặc cuối giường bệnh. Khi bệnh nhân ra viện: Phiếu được dán sau phiếu Chăm sóc, lưu trong Hồ sơ bệnh án'
  };

  const log = (...a) => { try { console.log(TAG, ...a); } catch (_) {} };
  class UserErr extends Error {}

  // ===== Chữ: bỏ dấu, giữ nguyên độ dài (để cắt chuỗi gốc theo vị trí) =====
  function fold(s) {
    s = String(s == null ? '' : s);
    let o = '';
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (ch === '\u00a0') { o += ' '; continue; }
      let b = ch.normalize('NFD')[0] || ch;
      if (b === 'đ' || b === 'Đ') b = 'd';
      const l = b.toLowerCase();
      o += l.length === 1 ? l : b;
    }
    return o;
  }
  // 1.5.0: chuẩn hoá NFC (phiếu HIS có thể ghi dấu tách rời, vd "e" + dấu sắc) và bỏ ký tự vô hình
  const nfc = (s) => { s = String(s == null ? '' : s); try { s = s.normalize('NFC'); } catch (_) {} return s.replace(/[\u200b-\u200d\ufeff\u00ad]/g, ''); };
  const ns = (s) => fold(nfc(s)).replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
  const clean = (s) => nfc(s).replace(/[\u00a0\s]+/g, ' ').trim();
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ===== Ngày: số ngày (UTC) để không lệch múi giờ =====
  const dayNum = (y, m, d) => Math.round(Date.UTC(y, m - 1, d) / 86400000);
  function dayParts(n) { const t = new Date(n * 86400000); return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() }; }
  const p2 = (x) => String(x).padStart(2, '0');
  const dm = (n) => { const p = dayParts(n); return p2(p.d) + '/' + p2(p.m); };
  const dmy = (n) => { const p = dayParts(n); return p2(p.d) + '/' + p2(p.m) + '/' + p.y; };
  function todayNum() { const t = new Date(); return dayNum(t.getFullYear(), t.getMonth() + 1, t.getDate()); }
  function pickDate(v) {
    const m = /(\d{1,2})\s*[/\-.]\s*(\d{1,2})\s*[/\-.]\s*(\d{4})/.exec(String(v == null ? '' : v));
    if (!m) return null;
    const d = +m[1], mo = +m[2], y = +m[3];
    if (mo < 1 || mo > 12 || d < 1 || d > 31 || y < 1900) return null;
    const n = dayNum(y, mo, d);
    const p = dayParts(n);
    return p.d === d && p.m === mo ? n : null;
  }

  // ===== Cửa sổ / tài liệu của trang =====
  function domDocs() {
    const out = [];
    const add = (w) => {
      let d;
      try { d = w.document; if (!d || !d.documentElement) return; } catch (_) { return; }
      if (out.includes(d)) return;
      out.push(d);
      try { for (let i = 0; i < w.frames.length; i++) add(w.frames[i]); } catch (_) {}
    };
    add(window);
    return out;
  }
  function pageWins() {
    const out = [];
    const add = (w) => {
      if (!w || out.includes(w)) return;
      try { void w.document; } catch (_) { return; }
      out.push(w);
      try { for (let i = 0; i < w.frames.length; i++) add(w.frames[i]); } catch (_) {}
    };
    try { add(typeof unsafeWindow !== 'undefined' ? unsafeWindow : null); } catch (_) {}
    add(window);
    return out;
  }
  // Phiên HIS đang mở (không lưu lại)
  function session() {
    for (const w of pageWins()) {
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
    throw new UserErr('Không thấy phiên đăng nhập HIS trên trang. Hãy tải lại trang HIS đã đăng nhập rồi thử lại.');
  }

  // ===== BN đang chọn trên lưới =====
  function visible(el) { try { return !!(el && (el.offsetParent || el.getClientRects().length)); } catch (_) { return false; } }
  function readSelected(prefDoc) {
    const docs = domDocs();
    if (prefDoc) { const i = docs.indexOf(prefDoc); if (i > 0) docs.splice(i, 1); if (i !== 0) docs.unshift(prefDoc); }
    const cand = [];
    for (const d of docs) {
      let rows = [];
      try { rows = [...d.querySelectorAll('tr.jqgrow.ui-state-highlight, tr.jqgrow[aria-selected="true"]')]; } catch (_) {}
      for (const r of rows) if (visible(r) && !cand.includes(r)) cand.push(r);
    }
    const exact = (row, name) => {
      for (const td of row.querySelectorAll('td[aria-describedby]')) {
        const ad = (td.getAttribute('aria-describedby') || '').toUpperCase();
        if (ad.endsWith('_' + name)) { const v = clean(td.textContent); if (v) return v; }
      }
      return '';
    };
    const first = (row, names) => { for (const n of names) { const v = exact(row, n); if (v) return v; } return ''; };
    const fromRow = (row) => ({
      khamBenhId: exact(row, 'KHAMBENHID'),
      hoTen: first(row, ['TENBENHNHAN', 'HOTEN', 'TENNGUOIBENH', 'HOTENBENHNHAN']),
      ngaySinh: first(row, ['NGAYSINH']),
      namSinh: first(row, ['NAMSINH']),
      ngayVao: first(row, ['NGAYVAOVIEN', 'NGAYNHAPVIEN', 'THOIGIANVAOVIEN', 'NGAYTIEPNHAN', 'THOIGIANTIEPNHAN', 'NGAYVAOKHOA', 'THOIGIANVAOKHOA'])
    });
    let res = null;
    for (const r of cand) { const x = fromRow(r); if (/^\d+$/.test(x.khamBenhId)) { res = x; break; } }
    if (!res) res = jqGridSelected();
    if (!res && cand.length) res = fromRow(cand[0]);
    return res || { khamBenhId: '', hoTen: '', ngaySinh: '', namSinh: '', ngayVao: '' };
  }
  // Dự phòng: đọc dòng đang chọn qua jqGrid của trang (kể cả cột ẩn)
  function jqGridSelected() {
    for (const w of pageWins()) {
      try {
        const $ = w.jQuery;
        if (!$ || !$.fn || !$.fn.jqGrid) continue;
        const tables = $('table.ui-jqgrid-btable');
        for (let i = 0; i < tables.length; i++) {
          const t = $(tables[i]);
          if (!t.is(':visible')) continue;
          const id = t.jqGrid('getGridParam', 'selrow');
          if (!id) continue;
          const d = t.jqGrid('getRowData', id) || {};
          const g = (...ks) => { for (const k of ks) { const v = clean(String(d[k] == null ? '' : d[k]).replace(/<[^>]*>/g, ' ')); if (v) return v; } return ''; };
          const kb = g('KHAMBENHID');
          if (/^\d+$/.test(kb)) {
            return {
              khamBenhId: kb, hoTen: g('TENBENHNHAN', 'HOTEN', 'TENNGUOIBENH', 'HOTENBENHNHAN'), ngaySinh: g('NGAYSINH'), namSinh: g('NAMSINH'),
              ngayVao: g('NGAYVAOVIEN', 'NGAYNHAPVIEN', 'THOIGIANVAOVIEN', 'NGAYTIEPNHAN', 'THOIGIANTIEPNHAN', 'NGAYVAOKHOA', 'THOIGIANVAOKHOA')
            };
          }
        }
      } catch (_) {}
    }
    return null;
  }

  // ===== Gọi HIS =====
  async function fetchT(url, opt) {
    const ac = new AbortController();
    const t = setTimeout(() => ac.abort(), TIMEOUT);
    try {
      const r = await fetch(url, Object.assign({ credentials: 'same-origin', signal: ac.signal }, opt));
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r;
    } catch (e) {
      throw new Error(e && e.name === 'AbortError' ? `HIS không trả lời sau ${TIMEOUT / 1000} giây` : (e && e.message) || String(e));
    } finally { clearTimeout(t); }
  }
  async function postRest(sess, body) {
    let err = null;
    for (const ct of ['application/x-www-form-urlencoded; charset=UTF-8', 'application/json; charset=UTF-8']) {
      try {
        const r = await fetchT(sess.url, { method: 'POST', headers: { 'Content-Type': ct }, body: JSON.stringify(body) });
        const txt = await r.text();
        try { return JSON.parse(txt); } catch (_) { throw new Error('HIS trả về dữ liệu không đọc được'); }
      } catch (e) {
        err = e;
        if (/HTTP 40[13]/.test(e.message)) throw new UserErr('Phiên HIS hết hạn hoặc không có quyền (' + e.message + '). Tải lại trang HIS rồi thử lại.');
      }
    }
    throw err;
  }
  function restRows(kq) {
    if (kq && kq.error_code && String(kq.error_code) !== '0') throw new Error(kq.error_msg || 'HIS báo lỗi');
    let v = kq ? kq.result : null;
    if (typeof v === 'string') { try { v = JSON.parse(v); } catch (_) { return []; } }
    if (Array.isArray(v)) return v;
    if (v && typeof v === 'object') return Array.isArray(v.rows) ? v.rows : [v];
    return [];
  }
  // Khoảng ngày in phiếu như HIS: ngày tiếp nhận → ngày ra viện (BN còn nằm: đến hôm nay)
  async function getRange(sess, sel) {
    let tu = null, den = null, nguon = 'HIS';
    try {
      const rows = restRows(await postRest(sess, { func: 'ajaxCALL_SP_O', params: [SP_KHOANGNGAY, String(sel.khamBenhId), 0], uuid: sess.uuid }));
      const r = rows[0] || {};
      const get = (k) => { const kk = Object.keys(r).find((x) => x.toUpperCase() === k); return kk ? r[kk] : ''; };
      tu = pickDate(get('NGAYTIEPNHAN'));
      den = pickDate(get('NGAYRAVIEN'));
    } catch (e) {
      if (e instanceof UserErr) throw e;
      log('NTU01H039_965 lỗi:', e.message);
    }
    if (tu == null) { tu = pickDate(sel.ngayVao); nguon = 'lưới'; }
    if (tu == null) throw new UserErr('Không lấy được ngày vào viện của BN (HIS không trả khoảng ngày, lưới không có cột ngày vào viện).');
    const today = todayNum();
    if (den == null || den < tu) den = Math.max(tu, today); // HIS ghi ngày ra viện giả (vd 01/01/2000) cho BN còn nằm
    return { tu, den, nguon };
  }
  function b64Utf8(s) {
    const bytes = new TextEncoder().encode(s);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }
  async function fetchReport(sess, kb, range, ft) {
    const par = [
      { name: 'khambenhid', type: 'String', value: String(kb) },
      { name: 'tungay', type: 'Date', value: dmy(range.tu) },
      { name: 'denngay', type: 'Date', value: dmy(range.den) },
      { name: 'in_ngt', type: 'String', value: '0' }
    ];
    const base = new URL('/vnpthis/report/DirectReport', sess.url).href;
    const url = base + '?code=' + encodeURIComponent(REPORT_CODE) + '&filetype=' + encodeURIComponent(ft) +
      '&reportParam=' + encodeURIComponent(b64Utf8(JSON.stringify(par))) + '&uuid=' + encodeURIComponent(sess.uuid);
    const r = await fetchT(url, { method: 'GET' });
    return new Uint8Array(await r.arrayBuffer());
  }
  function sniff(b) {
    if (!b || !b.length) return '';
    if (b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46) return 'pdf';
    if (b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04) return 'zip';
    let i = 0;
    if (b[0] === 0xef && b[1] === 0xbb && b[2] === 0xbf) i = 3;
    while (i < b.length && i < 512 && (b[i] === 0x20 || b[i] === 0x0a || b[i] === 0x0d || b[i] === 0x09)) i++;
    if (b[i] === 0x3c) return 'html';
    return '';
  }

  // ===== Đọc phiếu HIS → các dòng ô (rows) =====
  // row = { seg, ncol, cells: [{ t, lines, c0, c1, span }] }; span = ô gộp dọc chép xuống dòng dưới
  function nodeText(n) {
    let s = '';
    const walk = (x) => {
      if (x.nodeType === 3) { s += x.nodeValue; return; }
      if (x.nodeType !== 1) return;
      const tg = x.tagName;
      if (tg === 'SCRIPT' || tg === 'STYLE') return;
      if (tg === 'BR') { s += ' '; return; }
      for (const c of x.childNodes) walk(c);
      if (/^(P|DIV|LI)$/.test(tg)) s += ' ';
    };
    walk(n);
    return clean(s);
  }
  function tableToRows(tbl, seg) {
    const grid = [];
    const occ = [];
    let ncol = 0;
    const trs = [...tbl.rows];
    trs.forEach((tr, ri) => {
      occ[ri] = occ[ri] || [];
      grid[ri] = grid[ri] || [];
      let c = 0;
      for (const td of tr.cells) {
        while (occ[ri][c]) c++;
        const cs = Math.max(1, parseInt(td.getAttribute('colspan') || '1', 10) || 1);
        const rs = Math.max(1, parseInt(td.getAttribute('rowspan') || '1', 10) || 1);
        for (let r = 0; r < rs; r++) { occ[ri + r] = occ[ri + r] || []; for (let k = 0; k < cs; k++) occ[ri + r][c + k] = true; }
        const t = nodeText(td);
        if (t) {
          const cell = { t, lines: [t], c0: c, c1: c + cs - 1, span: false };
          grid[ri].push(cell);
          for (let r = 1; r < rs; r++) (grid[ri + r] = grid[ri + r] || []).push(Object.assign({}, cell, { span: true }));
        }
        c += cs;
        ncol = Math.max(ncol, c);
      }
    });
    const out = [];
    for (let i = 0; i < grid.length; i++) out.push({ seg, ncol, cells: (grid[i] || []).sort((a, b) => a.c0 - b.c0) });
    return out;
  }
  function htmlToRows(bytes) {
    const text = new TextDecoder('utf-8').decode(bytes);
    const doc = new DOMParser().parseFromString(text, 'text/html');
    const tables = [...doc.querySelectorAll('table')].filter((t) => !t.querySelector('table'));
    const rows = [];
    tables.forEach((t, i) => rows.push(...tableToRows(t, 'h' + i)));
    return rows;
  }

  // --- xlsx (giải nén bằng DecompressionStream của trình duyệt) ---
  async function inflateRaw(u8) {
    if (typeof DecompressionStream === 'undefined') throw new Error('trình duyệt không giải nén được file Excel');
    const ds = new DecompressionStream('deflate-raw');
    const out = new Response(new Blob([u8]).stream().pipeThrough(ds));
    return new Uint8Array(await out.arrayBuffer());
  }
  async function unzip(u8) {
    const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    let eocd = -1;
    for (let i = u8.length - 22; i >= Math.max(0, u8.length - 70000); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) throw new Error('file Excel hỏng');
    const n = dv.getUint16(eocd + 10, true);
    let p = dv.getUint32(eocd + 16, true);
    const files = {};
    const dec = new TextDecoder();
    for (let k = 0; k < n; k++) {
      if (dv.getUint32(p, true) !== 0x02014b50) break;
      const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true);
      const nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true);
      const lho = dv.getUint32(p + 42, true);
      const name = dec.decode(u8.subarray(p + 46, p + 46 + nl));
      p += 46 + nl + el + cl;
      const lnl = dv.getUint16(lho + 26, true), lel = dv.getUint16(lho + 28, true);
      const data = u8.subarray(lho + 30 + lnl + lel, lho + 30 + lnl + lel + csize);
      files[name] = { method, data };
    }
    return {
      has: (name) => !!files[name],
      text: async (name) => {
        const f = files[name];
        if (!f) return '';
        const raw = f.method === 0 ? f.data : f.method === 8 ? await inflateRaw(f.data) : null;
        if (!raw) throw new Error('file Excel nén kiểu lạ');
        return dec.decode(raw);
      }
    };
  }
  function colIdx(ref) { const m = /^([A-Z]+)(\d+)$/.exec(ref); if (!m) return null; let c = 0; for (const ch of m[1]) c = c * 26 + ch.charCodeAt(0) - 64; return { c: c - 1, r: +m[2] - 1 }; }
  async function xlsxToRows(u8) {
    const z = await unzip(u8);
    if (!z.has('xl/workbook.xml')) throw new Error('không phải file Excel (xlsx)');
    const P = (s) => new DOMParser().parseFromString(s, 'application/xml');
    const ssDoc = z.has('xl/sharedStrings.xml') ? P(await z.text('xl/sharedStrings.xml')) : null;
    const ss = ssDoc ? [...ssDoc.getElementsByTagName('si')].map((si) => [...si.getElementsByTagName('t')].map((t) => t.textContent).join('')) : [];
    const wb = P(await z.text('xl/workbook.xml'));
    const rels = P(await z.text('xl/_rels/workbook.xml.rels'));
    const relMap = {};
    for (const r of rels.getElementsByTagName('Relationship')) relMap[r.getAttribute('Id')] = r.getAttribute('Target');
    const rows = [];
    let si = 0;
    for (const sh of wb.getElementsByTagName('sheet')) {
      const rid = sh.getAttribute('r:id') || sh.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
      let target = relMap[rid] || '';
      if (!target) continue;
      target = target.replace(/^\//, '');
      const path = target.startsWith('xl/') ? target : 'xl/' + target;
      const doc = P(await z.text(path));
      const merges = [...doc.getElementsByTagName('mergeCell')].map((m) => {
        const [a, b] = (m.getAttribute('ref') || '').split(':');
        const A = colIdx(a), B = colIdx(b || a);
        return A && B ? { r0: A.r, c0: A.c, r1: B.r, c1: B.c } : null;
      }).filter(Boolean);
      const grid = [];
      let ncol = 0;
      for (const c of doc.getElementsByTagName('c')) {
        const pos = colIdx(c.getAttribute('r') || '');
        if (!pos) continue;
        const t = c.getAttribute('t');
        let v = '';
        if (t === 's') { const vv = c.getElementsByTagName('v')[0]; v = vv ? ss[+vv.textContent] || '' : ''; }
        else if (t === 'inlineStr') v = [...c.getElementsByTagName('t')].map((x) => x.textContent).join('');
        else { const vv = c.getElementsByTagName('v')[0]; v = vv ? vv.textContent : ''; }
        v = clean(v);
        if (!v) continue;
        const mg = merges.find((m) => m.r0 === pos.r && m.c0 === pos.c);
        const cell = { t: v, lines: [v], c0: pos.c, c1: mg ? mg.c1 : pos.c, span: false };
        (grid[pos.r] = grid[pos.r] || []).push(cell);
        if (mg) for (let r = mg.r0 + 1; r <= mg.r1; r++) (grid[r] = grid[r] || []).push(Object.assign({}, cell, { span: true }));
        ncol = Math.max(ncol, cell.c1 + 1);
      }
      for (let i = 0; i < grid.length; i++) rows.push({ seg: 'x' + si, ncol, cells: (grid[i] || []).sort((a, b) => a.c0 - b.c0) });
      si++;
    }
    return rows;
  }

  // --- pdf (pdf.js): dựng ô từ đường kẻ bảng ---
  function pdfLib() {
    let lib = null;
    try { lib = typeof pdfjsLib !== 'undefined' ? pdfjsLib : null; } catch (_) {}
    if (!lib) { try { lib = globalThis.pdfjsLib || globalThis['pdfjs-dist/build/pdf'] || null; } catch (_) {} }
    if (!lib) throw new Error('chưa nạp được thư viện đọc PDF (pdf.js)');
    try {
      const hasMain = !!(globalThis.pdfjsWorker && globalThis.pdfjsWorker.WorkerMessageHandler);
      if (!hasMain && !lib.GlobalWorkerOptions.workerSrc) lib.GlobalWorkerOptions.workerSrc = PDF_WORKER_URL;
    } catch (_) {}
    return lib;
  }
  const mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
  function pathSegments(opl, OPS) {
    const segs = [];
    let ctm = [1, 0, 0, 1, 0, 0];
    const st = [];
    const pt = (x, y) => [ctm[0] * x + ctm[2] * y + ctm[4], ctm[1] * x + ctm[3] * y + ctm[5]];
    for (let i = 0; i < opl.fnArray.length; i++) {
      const fn = opl.fnArray[i], args = opl.argsArray[i];
      if (fn === OPS.save) st.push(ctm.slice());
      else if (fn === OPS.restore) ctm = st.pop() || [1, 0, 0, 1, 0, 0];
      else if (fn === OPS.transform) ctm = mul(ctm, args);
      else if (fn === OPS.paintFormXObjectBegin) { st.push(ctm.slice()); if (args && Array.isArray(args[0]) && args[0].length === 6) ctm = mul(ctm, args[0]); }
      else if (fn === OPS.paintFormXObjectEnd) ctm = st.pop() || [1, 0, 0, 1, 0, 0];
      else if (fn === OPS.constructPath) {
        const ops = args[0], co = args[1];
        let k = 0, cur = null, start = null;
        for (const op of ops) {
          if (op === OPS.moveTo) { cur = pt(co[k], co[k + 1]); start = cur; k += 2; }
          else if (op === OPS.lineTo) { const p = pt(co[k], co[k + 1]); if (cur) segs.push([cur, p]); cur = p; k += 2; }
          else if (op === OPS.curveTo) { cur = pt(co[k + 4], co[k + 5]); k += 6; }
          else if (op === OPS.curveTo2 || op === OPS.curveTo3) { cur = pt(co[k + 2], co[k + 3]); k += 4; }
          else if (op === OPS.rectangle) {
            const x = co[k], y = co[k + 1], w = co[k + 2], h = co[k + 3];
            k += 4;
            const a = pt(x, y), b = pt(x + w, y), c = pt(x + w, y + h), d = pt(x, y + h);
            if (Math.abs(h) < 1.2) segs.push([a, b]);
            else if (Math.abs(w) < 1.2) segs.push([a, d]);
            else segs.push([a, b], [b, c], [c, d], [d, a]);
            cur = a; start = a;
          } else if (op === OPS.closePath) { if (cur && start) segs.push([cur, start]); cur = start; }
        }
      }
    }
    const H = [], V = [];
    for (const [a, b] of segs) {
      if (Math.abs(a[1] - b[1]) < 0.8 && Math.abs(a[0] - b[0]) > 3) H.push({ y: (a[1] + b[1]) / 2, x0: Math.min(a[0], b[0]), x1: Math.max(a[0], b[0]) });
      else if (Math.abs(a[0] - b[0]) < 0.8 && Math.abs(a[1] - b[1]) > 3) V.push({ x: (a[0] + b[0]) / 2, y0: Math.min(a[1], b[1]), y1: Math.max(a[1], b[1]) });
    }
    return { H, V };
  }
  function uniqSorted(vals, tol) {
    const s = vals.slice().sort((a, b) => a - b);
    const out = [];
    for (const v of s) { if (!out.length || v - out[out.length - 1] > tol) out.push(v); }
    return out;
  }
  function intervalOf(bounds, v) { for (let i = 0; i + 1 < bounds.length; i++) if (v >= bounds[i] - 0.5 && v <= bounds[i + 1] + 0.5) return i; return -1; }
  // Ghép các mẩu chữ trong 1 ô/1 dòng theo vị trí
  function joinItems(items) {
    const lines = [];
    const srt = items.slice().sort((a, b) => b.cy - a.cy || a.x0 - b.x0);
    for (const it of srt) {
      const ln = lines.find((l) => Math.abs(l.cy - it.cy) < Math.max(2, it.h * 0.45));
      if (ln) ln.items.push(it); else lines.push({ cy: it.cy, items: [it] });
    }
    lines.sort((a, b) => b.cy - a.cy);
    return lines.map((l) => {
      const its = l.items.sort((a, b) => a.x0 - b.x0);
      let s = '';
      let prevEnd = null;
      for (const it of its) {
        if (prevEnd != null && it.x0 - prevEnd > it.h * 0.12 && !/\s$/.test(s) && !/^\s/.test(it.t)) s += ' ';
        s += it.t;
        prevEnd = it.x0 + it.w;
      }
      return clean(s);
    }).filter(Boolean);
  }
  async function pdfToRows(u8) {
    const lib = pdfLib();
    const doc = await lib.getDocument({ data: u8.slice(), isEvalSupported: false, disableFontFace: true, useSystemFonts: false, verbosity: 0 }).promise;
    const rows = [];
    try {
      for (let pn = 1; pn <= doc.numPages; pn++) {
        const page = await doc.getPage(pn);
        const tc = await page.getTextContent();
        const opl = await page.getOperatorList();
        const items = tc.items.filter((it) => it.str && it.str.trim()).map((it) => {
          const h = Math.abs(it.transform[3]) || it.height || 8;
          return { t: it.str, x0: it.transform[4], w: it.width || 0, h, cy: it.transform[5] + h * 0.3, cx: it.transform[4] + (it.width || 0) / 2 };
        });
        const { H, V } = pathSegments(opl, lib.OPS);
        const seg = 'p' + pn;
        const hdr = items.find((it) => /ten dich vu/.test(ns(it.t))) || items.find((it) => /^don vi$/.test(ns(it.t)));
        let xs = [], ys = [];
        let refY = null;
        if (hdr) {
          const dItems = items.filter((it) => /^\d{1,2}\/\d{1,2}(\/\d{2,4})?$/.test(clean(it.t)) && it.cy <= hdr.cy + 2 && it.cy >= hdr.cy - 40);
          refY = dItems.length ? dItems[0].cy : hdr.cy;
          xs = uniqSorted(V.filter((v) => v.y0 - 1 <= refY && v.y1 + 1 >= refY).map((v) => v.x), 1.5);
        }
        let nameCx = null, ttCx = null;
        if (xs.length >= 4) {
          const ci = intervalOf(xs, hdr.cx);
          nameCx = ci >= 0 ? (xs[ci] + xs[ci + 1]) / 2 : hdr.cx;
          ttCx = (xs[0] + xs[1]) / 2;
          ys = uniqSorted(H.filter((h) => h.x0 - 1 <= nameCx && h.x1 + 1 >= nameCx).map((h) => h.y), 1.5).reverse(); // trên → dưới
        }
        if (xs.length < 4 || ys.length < 3) {
          // Không thấy đường kẻ bảng: đưa cả trang thành dòng chữ (bảng sẽ không đọc được)
          const groups = [];
          for (const it of items.sort((a, b) => b.cy - a.cy)) {
            const g = groups.find((x) => Math.abs(x.cy - it.cy) < Math.max(2, it.h * 0.45));
            if (g) g.items.push(it); else groups.push({ cy: it.cy, items: [it] });
          }
          for (const g of groups) rows.push({ seg, ncol: 0, cells: preCells(g.items) });
          continue;
        }
        const top = ys[0], bot = ys[ys.length - 1];
        const ttYs = uniqSorted(H.filter((h) => h.x0 - 1 <= ttCx && h.x1 + 1 >= ttCx).map((h) => h.y), 1.5).reverse();
        const nb = ys.length - 1, nc = xs.length - 1;
        const cellItems = Array.from({ length: nb }, () => Array.from({ length: nc }, () => []));
        const pre = [];
        for (const it of items) {
          if (it.cy > top + 0.5) { pre.push(it); continue; }
          if (it.cy < bot - 0.5) continue; // chữ dưới bảng (ghi chú cuối)
          if (it.cx < xs[0] - 1 || it.cx > xs[nc] + 1) continue;
          let b = -1;
          for (let i = 0; i < nb; i++) if (it.cy <= ys[i] + 0.5 && it.cy >= ys[i + 1] - 0.5) { b = i; break; }
          const c = intervalOf(xs, it.cx);
          if (b >= 0 && c >= 0) cellItems[b][c].push(it);
        }
        // Dòng chữ phía trên bảng (hành chính)
        const pg = [];
        for (const it of pre.sort((a, b) => b.cy - a.cy)) {
          const g = pg.find((x) => Math.abs(x.cy - it.cy) < Math.max(2, it.h * 0.45));
          if (g) g.items.push(it); else pg.push({ cy: it.cy, items: [it] });
        }
        pg.sort((a, b) => b.cy - a.cy);
        for (const g of pg) rows.push({ seg, ncol: 0, cells: preCells(g.items) });
        // Ô gộp dọc ở cột TT (tên nhóm): chép xuống mọi dòng trong khối
        const bandRows = [];
        for (let b = 0; b < nb; b++) {
          const cells = [];
          for (let c = 0; c < nc; c++) {
            const its = cellItems[b][c];
            if (!its.length) continue;
            const lines = joinItems(its);
            if (lines.length) cells.push({ t: lines.join(' '), lines, c0: c, c1: c, span: false });
          }
          bandRows.push({ seg, ncol: nc, cells, _cy: (ys[b] + ys[b + 1]) / 2 });
        }
        for (let b = 0; b < nb; b++) {
          const ttCell = bandRows[b].cells.find((c) => c.c0 === 0 && !c.span);
          if (!ttCell || !GROUP_RE.test(ns(ttCell.t))) continue;
          const cy = bandRows[b]._cy;
          let blkTop = top, blkBot = bot;
          for (let i = 0; i + 1 < ttYs.length; i++) if (cy <= ttYs[i] + 0.5 && cy >= ttYs[i + 1] - 0.5) { blkTop = ttYs[i]; blkBot = ttYs[i + 1]; break; }
          for (let k = 0; k < nb; k++) {
            if (k === b) continue;
            const y = bandRows[k]._cy;
            if (y <= blkTop && y >= blkBot && !bandRows[k].cells.some((c) => c.c0 === 0)) bandRows[k].cells.unshift(Object.assign({}, ttCell, { span: true }));
          }
        }
        for (const br of bandRows) { delete br._cy; br.cells.sort((a, b) => a.c0 - b.c0); rows.push(br); }
      }
    } finally {
      try { await doc.destroy(); } catch (_) {}
    }
    return rows;
  }
  // Dòng ngoài bảng: tách thành đoạn khi khoảng cách xa
  function preCells(items) {
    const its = items.slice().sort((a, b) => a.x0 - b.x0);
    const parts = [];
    let cur = null;
    for (const it of its) {
      if (cur && it.x0 - cur.end <= it.h * 2.2) { cur.items.push(it); cur.end = Math.max(cur.end, it.x0 + it.w); }
      else { cur = { items: [it], end: it.x0 + it.w, x: it.x0 }; parts.push(cur); }
    }
    return parts.map((p, i) => { const t = joinItems(p.items).join(' '); return { t, lines: [t], c0: i, c1: i, span: false }; }).filter((c) => c.t);
  }

  // ===== Hiểu phiếu: hành chính + bảng dịch vụ =====
  const GROUP_RE = /^\s*(?:\d{1,2}|[ivx]{1,4})\s*[.)/-]\s*[a-z]/;
  const GROUP_WORDS = /xet nghiem|chan doan|hinh anh|tham do|thuoc|dich truyen|mau|vat tu|thu thuat|phau thuat|giuong|kham|dich vu|van chuyen|khac/;
  const DATE_RE = /^\s*(\d{1,2})\s*\/\s*(\d{1,2})(?:\s*\/\s*(\d{2,4}))?\s*$/;
  function isHeaderRow(r) { return r.cells.some((c) => !c.span && /ten dich vu/.test(ns(c.t))); }
  function buildMap(rows, i, range) {
    const r = rows[i];
    const map = { seg: r.seg, ncol: r.ncol, dates: [] };
    const rg = (c) => ({ c0: c.c0, c1: c.c1 });
    for (const c of r.cells) {
      if (c.span) continue;
      const f = ns(c.t);
      if (/ten dich vu/.test(f)) map.ten = rg(c);
      else if (/^s?tt$/.test(f)) map.tt = rg(c);
      else if (/^(don vi( tinh)?|dvt)$/.test(f)) map.dv = rg(c);
      else if (/^ghi chu$/.test(f)) map.gc = rg(c);
      else if (/^(tong|tong so|tong cong|tong so luong|thanh tien)$/.test(f)) map.tong = rg(c);
    }
    let last = i;
    for (let k = i; k < Math.min(rows.length, i + 3); k++) {
      if (rows[k].seg !== r.seg) break;
      let found = false;
      for (const c of rows[k].cells) {
        if (c.span) continue;
        for (const ln of (c.lines && c.lines.length ? c.lines : [c.t])) {
          const m = DATE_RE.exec(ln);
          if (!m) continue;
          const day = resolveDate(+m[1], +m[2], m[3] ? +m[3] : 0, range);
          if (day != null && !map.dates.some((d) => d.c0 === c.c0)) { map.dates.push({ c0: c.c0, c1: c.c1, day }); found = true; }
        }
      }
      if (found) { last = k; break; }
    }
    map.dates.sort((a, b) => a.c0 - b.c0);
    return { map, last };
  }
  function resolveDate(d, m, y, range) {
    if (m < 1 || m > 12 || d < 1 || d > 31) return null;
    if (y) { if (y < 100) y += 2000; return dayNum(y, m, d); }
    const ty = dayParts(range.tu).y;
    let n = dayNum(ty, m, d);
    if (n < range.tu - 1) n = dayNum(ty + 1, m, d);
    return n;
  }
  function cellsIn(row, rg) { return rg ? row.cells.filter((c) => { const m = (c.c0 + c.c1) / 2; return m >= rg.c0 - 0.01 && m <= rg.c1 + 0.01; }) : []; }
  const joinTxt = (cells) => clean(cells.filter((c) => !c.span).map((c) => c.t).join(' '));
  function groupLabelClean(t) { return clean(String(t).replace(/^\s*(?:\d{1,2}(?:\.\d{1,2})?|[IVXivx]{1,4})\s*[.)/:-]?\s*/, '').replace(/[\s.:;,]+$/, '')); }

  function parseCongKhai(rows, range) {
    const info = [];
    const groups = []; // {key, hisLabel, items:[]}
    const byKey = new Map();
    const itemsIdx = new Map();
    let map = null, inTable = false, cur = null, segOcc = new Map();
    let skipped = 0, headers = 0;
    const groupFor = (label) => {
      const lb = groupLabelClean(clean(label)) || 'Khác';
      const f = ns(lb);
      const nh = NHOM.find((g) => g.re.test(f));
      const key = nh ? nh.key : 'x:' + f;
      if (!byKey.has(key)) { const g = { key, hisLabel: lb, items: [] }; byKey.set(key, g); groups.push(g); }
      return byKey.get(key);
    };
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      if (isHeaderRow(r)) {
        const b = buildMap(rows, i, range);
        if (b.map.ten) { map = b.map; inTable = true; segOcc = new Map(); headers++; i = b.last; continue; }
      }
      if (!map) { info.push(r); continue; }
      if (!inTable) continue;
      const all = r.cells.filter((c) => !c.span);
      const fAll = all.map((c) => ns(c.t));
      if (fAll.some((f) => /^(nguoi lap phieu|ky xac nhan|ghi chu\s*:|tong cong)/.test(f))) { inTable = false; continue; }
      if (r.seg !== map.seg && r.ncol !== map.ncol) { if (all.length) skipped++; continue; }
      const ttCells = map.tt ? cellsIn(r, map.tt) : r.cells.filter((c) => c.c1 < map.ten.c0);
      const hasData = () => !!(joinTxt(cellsIn(r, map.dv)) || map.dates.some((d) => joinTxt(cellsIn(r, d))));
      const isSubXn = (c) => { const f = ns(c.t); return XN_RE.test(f) && f.length <= 40 && !/\d/.test(f); };
      const gCell = ttCells.find((c) => GROUP_RE.test(ns(c.t))) || ttCells.find((c) => isSubXn(c));
      if (gCell) cur = groupFor(gCell.t);
      const tenCells = cellsIn(r, map.ten).filter((c) => !c.span && c !== gCell);
      const ten = joinTxt(tenCells);
      // Dòng tên nhóm trải ngang cả bảng
      if (!gCell && all.length === 1 && GROUP_RE.test(fAll[0]) && GROUP_WORDS.test(fAll[0])) { cur = groupFor(all[0].t); continue; }
      // Dòng tiêu đề nhóm con xét nghiệm không đánh số (vd "Huyết học"): chỉ đổi nhóm, không thành dịch vụ
      if (!gCell && all.length === 1 && isSubXn(all[0]) && !hasData()) { cur = groupFor(all[0].t); continue; }
      if (!ten) continue;
      if (!cur) cur = groupFor('Khác');
      const dv = joinTxt(cellsIn(r, map.dv));
      const qty = {};
      for (const d of map.dates) { const v = joinTxt(cellsIn(r, d)); if (v) qty[d.day] = v; }
      const gc = joinTxt(cellsIn(r, map.gc));
      const base = cur.key + '|' + ns(ten) + '|' + ns(dv);
      const n = segOcc.get(base) || 0;
      segOcc.set(base, n + 1);
      const k = base + '#' + n;
      const ex = itemsIdx.get(k);
      if (ex) {
        for (const d of Object.keys(qty)) if (!(d in ex.qty)) ex.qty[d] = qty[d];
        if (!ex.gc && gc) ex.gc = gc;
      } else {
        const it = { ten, dv, qty, gc };
        itemsIdx.set(k, it);
        cur.items.push(it);
      }
    }
    return { info: parseInfo(info), groups, headers, skipped };
  }

  const INFO_LB = [
    ['boYTe', /bo y te(?:\s*\(\s*so y te\s*\))?\s*:/g],
    ['bv', /(?:^|[^a-z])(?:bv|benh vien)\s*:/g],
    ['khoa', /(?:^|[^a-z])khoa\s*:/g],
    ['hoTen', /ho (?:va )?ten(?: nguoi benh| benh nhan)?\s*:/g],
    ['ngaySinh', /ngay sinh\s*:/g],
    ['gioiTinh', /gioi tinh\s*:/g],
    ['soGiuong', /so giuong\s*:/g],
    ['soBuong', /so buong\s*:/g],
    ['ngayVaoVien', /ngay vao vien\s*:/g],
    ['chanDoan', /chan doan\s*:/g]
  ];
  const INFO_STOP = [/phieu cong khai/, /^noi tru$/, /^ms\s*:/];
  function labelHits(s) {
    const f = fold(s);
    const hits = [];
    for (const [k, re] of INFO_LB) {
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(f))) {
        const lead = (k === 'bv' || k === 'khoa') && m[0].length && /[^a-z]/.test(m[0][0]) ? 1 : 0;
        hits.push({ k, a: m.index + lead, b: m.index + m[0].length });
        if (m[0].length === 0) re.lastIndex++;
      }
    }
    hits.sort((x, y) => x.a - y.a);
    return hits.filter((h, i) => !hits.slice(0, i).some((o) => h.a < o.b));
  }
  const isLabelSeg = (s) => labelHits(s).length > 0 || INFO_STOP.some((re) => re.test(ns(s)));
  function parseGender(txt) {
    const toks = fold(txt).replace(/[[\](){}|]/g, ' ').split(/\s+/).filter(Boolean);
    const xi = toks.lastIndexOf('x'), nam = toks.indexOf('nam'), nu = toks.indexOf('nu');
    if (xi >= 0) { if (nu >= 0 && xi > nu) return 'Nữ'; if (nam >= 0 && xi > nam) return 'Nam'; }
    if (toks[0] === 'nam' && nu < 0) return 'Nam';
    if (toks[0] === 'nu' && nam < 0) return 'Nữ';
    return '';
  }
  function parseInfo(infoRows) {
    const rows = infoRows.map((r) => r.cells.filter((c) => !c.span && clean(c.t)).sort((a, b) => a.c0 - b.c0).map((c) => clean(c.t)));
    const out = {};
    rows.forEach((segs, ri) => {
      segs.forEach((s, si) => {
        const hits = labelHits(s);
        hits.forEach((h, hi) => {
          if (out[h.k] !== undefined && out[h.k] !== '') return;
          const end = hi + 1 < hits.length ? hits[hi + 1].a : s.length;
          let v = clean(s.slice(h.b, end));
          const lastInSeg = hi + 1 >= hits.length;
          if (h.k === 'gioiTinh') {
            const parts = [v];
            if (lastInSeg) for (let j = si + 1; j < segs.length && j < si + 6 && !isLabelSeg(segs[j]); j++) parts.push(segs[j]);
            v = parseGender(parts.join(' '));
          } else if (h.k === 'chanDoan') {
            if (lastInSeg) {
              const parts = [v];
              let stop = false;
              for (let j = si + 1; j < segs.length; j++) { if (isLabelSeg(segs[j])) { stop = true; break; } parts.push(segs[j]); }
              if (!stop) for (let rj = ri + 1; rj < rows.length; rj++) { if (!rows[rj].length || rows[rj].some(isLabelSeg)) break; parts.push(...rows[rj]); }
              v = clean(parts.join(' '));
            }
          } else if (!v && lastInSeg && si + 1 < segs.length && !isLabelSeg(segs[si + 1])) v = segs[si + 1];
          out[h.k] = clean(v);
        });
      });
    });
    if (out.ngaySinh) { const n = pickDate(out.ngaySinh); if (n != null) out.ngaySinh = dmy(n); }
    if (out.ngayVaoVien) { const n = pickDate(out.ngayVaoVien); if (n != null) out.ngayVaoVien = dmy(n); }
    return out;
  }
  function checkPatient(info, sel) {
    if (!info.hoTen) return 'Không đọc được họ tên trên phiếu HIS, nên dừng.';
    if (!sel.hoTen) return 'Không đọc được họ tên BN đang chọn trên lưới, nên dừng.';
    if (ns(info.hoTen) !== ns(sel.hoTen)) return `Họ tên trên phiếu HIS (${info.hoTen}) khác BN đang chọn (${sel.hoTen}), nên dừng.`;
    const pk = pickDate(info.ngaySinh);
    const gs = pickDate(sel.ngaySinh);
    const yS = (/(\d{4})/.exec(sel.namSinh || sel.ngaySinh || '') || [])[1];
    if (pk != null && gs != null && pk !== gs) return `Ngày sinh trên phiếu HIS (${info.ngaySinh}) khác BN đang chọn (${sel.ngaySinh}), nên dừng.`;
    if (pk != null && gs == null && yS && String(dayParts(pk).y) !== yS) return `Năm sinh trên phiếu HIS (${info.ngaySinh}) khác BN đang chọn (${yS}), nên dừng.`;
    if (pk == null && /\d{4}/.test(info.ngaySinh || '') && yS && !String(info.ngaySinh).includes(yS)) return `Năm sinh trên phiếu HIS (${info.ngaySinh}) khác BN đang chọn (${yS}), nên dừng.`;
    return '';
  }

  // ===== Dựng phiếu mở rộng =====
  function buildModel(parsed, range) {
    const warn = [];
    const out = [];
    THU_TU_MUC.map((k) => NHOM.find((n) => n.key === k)).forEach((nh) => {
      const g = parsed.groups.find((x) => x.key === nh.key);
      out.push({ label: nh.label, fixed: nh.rows, items: g ? g.items : [] });
    });
    parsed.groups.filter((g) => !NHOM.some((n) => n.key === g.key)).forEach((g) => {
      out.push({ label: g.hisLabel.replace(/\.?$/, '.'), fixed: 0, items: g.items, extra: true });
      warn.push(`Nhóm "${g.hisLabel}" không có trong mẫu, đã thêm ở cuối bảng.`);
    });
    // 1.5.0: chỉ giữ số lượng của ngày bắt đầu phiếu; 12 cột ngày sau để trống ghi tay.
    // Dịch vụ chỉ có số lượng từ ngày thứ 2 trở đi thì bỏ hẳn (dịch vụ HIS không ghi số lượng ngày nào thì vẫn giữ).
    let minD = null;
    for (const g of out) for (const it of g.items) for (const d of Object.keys(it.qty)) { const n = +d; if (minD == null || n < minD) minD = n; }
    const start = minD != null ? Math.min(range.tu, minD) : range.tu;
    let dropped = 0;
    for (const g of out) {
      g.items = g.items.filter((it) => {
        const ks = Object.keys(it.qty);
        if (ks.length && !(start in it.qty)) { dropped++; return false; }
        it.qty = start in it.qty ? { [start]: it.qty[start] } : {};
        return true;
      });
    }
    const headerEnd = start;
    const days = [];
    for (let i = 0; i < SO_COT_NGAY; i++) days.push({ day: start + i, show: i === 0 });
    const pages = [{ days }];
    if (dropped) log(`bỏ ${dropped} dịch vụ chỉ có từ ngày thứ 2 trở đi`);
    if (parsed.skipped) warn.push(`Có ${parsed.skipped} dòng trên phiếu HIS không khớp cột, đã bỏ qua.`);
    const nItems = out.reduce((s, g) => s + g.items.length, 0);
    return { info: parsed.info, groups: out, pages, start, headerEnd, nItems, warn };
  }
  function genderText(g) { return 'Giới tính:  Nam [' + (g === 'Nam' ? ' X ' : '  ') + ']   Nữ [' + (g === 'Nữ' ? ' X ' : '  ') + ']'; }
  function groupRows(g) { return g.extra ? Math.max(1, g.items.length) : Math.max(g.fixed, g.items.length); }

  // --- Trang in A4 ---
  const ORIENT = {
    doc: { page: 'A4 portrait', w: { tt: 19, ten: 60, dv: 11, day: 6.6, gc: 13 }, font: 9, rowH: 4.8, pad: 0.6, dayFont: 7 },
    ngang: { page: 'A4 landscape', w: { tt: 26, ten: 88, dv: 14, day: 10, gc: 17 }, font: 8, rowH: 3.6, pad: 0.25, dayFont: 8 },
    // 1.3.0: riêng cho PDF — chữ 10, rộng đủ 281 mm (A4 ngang trừ lề 8 mm)
    pdf: { page: 'A4 landscape', w: { tt: 26, ten: 90, dv: 15, day: 132 / 13, gc: 18 }, font: 10, rowH: 5, pad: 0.5, dayFont: 10, noteFont: 10, titleFont: 12 }
  };
  function printCss(o) {
    const O = ORIENT[o];
    const tw = O.w.tt + O.w.ten + O.w.dv + O.w.day * SO_COT_NGAY + O.w.gc;
    return `@page{size:${O.page};margin:8mm}
*{box-sizing:border-box}
body{font-family:'Times New Roman',Times,serif;font-size:${O.font}pt;margin:0;background:#e9e9e9;color:#000}
.bar{position:sticky;top:0;z-index:2;background:#1f4e79;color:#fff;padding:6px 10px;font-family:Arial,sans-serif;font-size:13px;display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.bar button{font-size:13px;padding:4px 10px;cursor:pointer}
.bar .msg{flex:1 1 300px}
.warn{color:#ffd966}
.page{background:#fff;width:${tw + 4}mm;margin:10px auto;padding:2mm;box-shadow:0 0 4px #999}
table.pk{border-collapse:collapse;table-layout:fixed;width:${tw}mm}
table.pk td{padding:${O.pad}mm 0.8mm;vertical-align:middle;overflow-wrap:anywhere;word-break:normal;line-height:1.1}
td.dd{font-size:${O.dayFont}pt;white-space:nowrap;padding-left:0;padding-right:0}
td.b{border:0.6pt solid #000}
td.c{text-align:center}
td.h{font-weight:bold;text-align:center}
td.t{font-weight:bold;text-align:center;font-size:${O.titleFont || O.font + 2.5}pt}
td.n{font-style:italic;font-size:${O.noteFont || O.font - 0.5}pt;padding-top:1.2mm}
tr.r td{height:${O.rowH}mm}
td.to{text-align:right;font-style:italic}
@media print{body{background:#fff}.bar{display:none}.page{margin:0;box-shadow:none;padding:0;width:auto;page-break-after:always}.page:last-child{page-break-after:auto}}`;
  }
  function allRows(model) {
    const out = [];
    model.groups.forEach((g, gi) => { const n = groupRows(g); for (let k = 0; k < n; k++) out.push({ gi, k }); });
    return out;
  }
  // part: { info, items: [{gi,k}] (null = tất cả), footer } — để chia 1 tờ thành nhiều trang PDF
  function pageHtml(model, pi, o, part) {
    part = part || { info: true, items: null, footer: true };
    const O = ORIENT[o];
    const I = model.info;
    const pg = model.pages[pi];
    const cols = `<colgroup><col style="width:${O.w.tt}mm"><col style="width:${O.w.ten}mm"><col style="width:${O.w.dv}mm">` +
      pg.days.map(() => `<col style="width:${O.w.day}mm">`).join('') + `<col style="width:${O.w.gc}mm"></colgroup>`;
    const F = (lb, v) => esc(lb + (v || ''));
    let h = `<div class="page"><table class="pk">${cols}`;
    if (part.info) {
    h += `<tr><td colspan="2">${F('Bộ Y tế (Sở Y tế): ', I.boYTe)}</td><td colspan="5" rowspan="3" class="t">${esc(TXT.title)}</td><td colspan="10">${F('Họ tên người bệnh: ', I.hoTen)}</td></tr>`;
    h += `<tr><td colspan="2">${F('BV: ', I.bv)}</td><td colspan="5">${F('Ngày sinh: ', I.ngaySinh)}</td><td colspan="5">${esc(genderText(I.gioiTinh))}</td></tr>`;
    h += `<tr><td colspan="2">${F('Khoa: ', I.khoa)}</td><td colspan="4">${F('Số giường: ', I.soGiuong)}</td><td colspan="3">${F('Số buồng: ', I.soBuong)}</td><td colspan="3">${F('Ngày vào viện: ', I.ngayVaoVien)}</td></tr>`;
    h += `<tr><td colspan="17">${F('Chẩn đoán: ', I.chanDoan)}</td></tr>`;
    h += `<tr><td colspan="17" class="to">${model.pages.length > 1 ? esc(`Tờ ${pi + 1}/${model.pages.length}`) : '&nbsp;'}</td></tr>`;
    }
    h += `<tr><td rowspan="2" class="b h">${esc(TXT.tt)}</td><td rowspan="2" class="b h">${esc(TXT.ten)}</td><td rowspan="2" class="b h">${esc(TXT.dv)}</td><td colspan="${SO_COT_NGAY}" class="b h">${esc(TXT.sl)}</td><td rowspan="2" class="b h">${esc(TXT.gc)}</td></tr>`;
    h += '<tr>' + pg.days.map((d) => `<td class="b h dd">${d.show ? esc(dm(d.day)) : '&nbsp;'}</td>`).join('') + '</tr>';
    const rows = part.items || allRows(model);
    rows.forEach((rw, idx) => {
      const g = model.groups[rw.gi];
      const it = g.items[rw.k];
      h += '<tr class="r">';
      if (idx === 0 || rows[idx - 1].gi !== rw.gi) {
        let n = 1;
        while (idx + n < rows.length && rows[idx + n].gi === rw.gi) n++;
        h += `<td rowspan="${n}" class="b">${esc(rw.gi + 1 + '. ' + g.label)}</td>`;
      }
      h += `<td class="b">${it ? esc(it.ten) : ''}</td><td class="b c">${it ? esc(it.dv) : ''}</td>`;
      h += pg.days.map((d) => `<td class="b c">${it && it.qty[d.day] ? esc(it.qty[d.day]) : ''}</td>`).join('');
      h += `<td class="b c">${it ? esc(it.gc) : ''}</td></tr>`;
    });
    if (part.footer) {
      for (const lb of [TXT.nguoiLap, TXT.kyXacNhan]) {
        h += `<tr class="r"><td colspan="3" class="b">${esc(lb)}</td>` + pg.days.map(() => '<td class="b"></td>').join('') + '<td class="b"></td></tr>';
      }
      h += `<tr><td colspan="17" class="n">${esc(TXT.note)}</td></tr>`;
    }
    h += '</table></div>';
    return h;
  }
  function bodyHtml(model, o, meta) {
    const nIt = model.groups.reduce((n, g) => n + g.items.length, 0);
    const msg = `${esc(model.info.hoTen || '')}: ${nIt} dịch vụ ngày ${esc(dm(model.start))}. Đọc từ HIS (${esc(meta.fmt)}).`;
    const warn = model.warn.length ? ` <span class="warn">${esc(model.warn.join(' '))}</span>` : '';
    let h = `<div class="bar"><button id="pck-print">🖨 In</button><button id="pck-xlsx">⬇ Tải Excel</button>` +
      `<span class="msg">${msg}${warn}</span></div>`;
    h += meta.physHtml || '';
    return h;
  }
  function writeShell(w, title, inner) {
    const d = w.document;
    d.open();
    d.write(`<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><title>${esc(title)}</title><style id="pck-css"></style></head><body>${inner || ''}</body></html>`);
    d.close();
  }
  function writeWaiting(w) {
    writeShell(w, 'Phiếu công khai mở rộng', '<p style="font:15px Arial;margin:30px">⏳ Đang lấy Phiếu công khai dịch vụ từ HIS…</p>');
  }
  // Dự phòng khi trình duyệt chặn tab mới: xem phiếu ngay trên trang HIS (khung phủ)
  function openOverlay() {
    const d = document;
    const old = d.getElementById('pckmr-ov');
    if (old) old.remove();
    const ov = d.createElement('div');
    ov.id = 'pckmr-ov';
    ov.style.cssText = 'position:fixed;inset:0;z-index:2147483645;background:rgba(0,0,0,.45);display:flex;flex-direction:column;padding:12px';
    const close = d.createElement('button');
    close.textContent = '✖ Đóng phiếu';
    close.style.cssText = 'align-self:flex-end;margin-bottom:6px;padding:4px 12px;cursor:pointer;font:13px Arial';
    close.addEventListener('click', () => ov.remove());
    const fr = d.createElement('iframe');
    fr.style.cssText = 'flex:1;border:0;background:#fff;width:100%';
    ov.append(close, fr);
    (d.body || d.documentElement).appendChild(ov);
    return fr.contentWindow;
  }
  function writeError(w, msg) {
    try {
      writeShell(w, 'Phiếu công khai mở rộng - lỗi', `<p style="font:15px Arial;margin:30px;color:#b00000">⚠ ${esc(msg)}</p><p style="font:13px Arial;margin:30px">Có thể đóng tab này.</p>`);
    } catch (_) {}
  }
  // 1.5.0: trang in luôn A4 ngang, chữ 10, chia trang giống file PDF
  const PRINT_EXTRA = '\nbody{background:#fff}.page{margin:0 0 6mm 0;box-shadow:none;padding:0;width:auto}' +
    '\n@media screen{body{background:#e9e9e9}.page{background:#fff;width:285mm;margin:10px auto;padding:2mm;box-shadow:0 0 4px #999}}' +
    '\n@media print{.page{margin:0;padding:0;width:auto;box-shadow:none;page-break-after:always;break-after:page}.page:last-child{page-break-after:auto;break-after:auto}}';
  async function renderTab(w, model, meta) {
    const title = 'Phiếu công khai mở rộng - ' + (model.info.hoTen || '');
    writeShell(w, title, '');
    const d = w.document;
    d.getElementById('pck-css').textContent = printCss('pdf') + PRINT_EXTRA;
    const phys = await paginate(d, model, 'pdf');
    meta.physHtml = phys.map((p) => pageHtml(model, p.pi, 'pdf', p.part)).join('');
    d.body.innerHTML = bodyHtml(model, 'pdf', meta);
    d.getElementById('pck-print').addEventListener('click', () => { try { w.focus(); w.print(); } catch (_) {} });
    d.getElementById('pck-xlsx').addEventListener('click', () => downloadXlsx(model, 'ngang', meta.fname));
    try { w.focus(); } catch (_) {}
  }


  // --- Excel (.xlsx) tự viết, có kẻ ô, gộp ô, khổ A4 ---
  const CRC_T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(u8) { let c = 0xffffffff; for (let i = 0; i < u8.length; i++) c = CRC_T[(c ^ u8[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
  function zipStore(files) {
    const enc = new TextEncoder();
    const parts = [], central = [];
    let off = 0;
    for (const f of files) {
      const name = enc.encode(f.name), data = typeof f.data === 'string' ? enc.encode(f.data) : f.data;
      const crc = crc32(data);
      const lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true);
      lh.setUint16(10, 0, true); lh.setUint16(12, 0x21, true); lh.setUint32(14, crc, true); lh.setUint32(18, data.length, true);
      lh.setUint32(22, data.length, true); lh.setUint16(26, name.length, true); lh.setUint16(28, 0, true);
      parts.push(new Uint8Array(lh.buffer), name, data);
      const ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true);
      ch.setUint16(10, 0, true); ch.setUint16(12, 0, true); ch.setUint16(14, 0x21, true); ch.setUint32(16, crc, true);
      ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true); ch.setUint16(28, name.length, true);
      ch.setUint32(42, off, true);
      central.push(new Uint8Array(ch.buffer), name);
      off += 30 + name.length + data.length;
    }
    const csize = central.reduce((s, x) => s + x.length, 0);
    const e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true);
    e.setUint32(12, csize, true); e.setUint32(16, off, true);
    const all = [...parts, ...central, new Uint8Array(e.buffer)];
    const out = new Uint8Array(all.reduce((s, x) => s + x.length, 0));
    let p = 0;
    for (const x of all) { out.set(x, p); p += x.length; }
    return out;
  }
  const xesc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
  const colL = (c) => { let s = ''; c++; while (c > 0) { const m = (c - 1) % 26; s = String.fromCharCode(65 + m) + s; c = Math.floor((c - 1) / 26); } return s; };
  // Kiểu ô: 0 thường, 1 chữ đầu phiếu, 2 tiêu đề, 3 tiêu đề cột, 4 tên nhóm, 5 tên dịch vụ, 6 ô giữa, 7 ghi chú cuối, 8 nhãn dòng cuối, 9 chữ "Tờ", 10 ngày
  const XL_STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<fonts count="5"><font><sz val="10"/><name val="Times New Roman"/><family val="1"/></font><font><b/><sz val="10"/><name val="Times New Roman"/><family val="1"/></font><font><b/><sz val="12"/><name val="Times New Roman"/><family val="1"/></font><font><i/><sz val="9"/><name val="Times New Roman"/><family val="1"/></font><font><b/><sz val="8"/><name val="Times New Roman"/><family val="1"/></font></fonts>
<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>
<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color auto="1"/></left><right style="thin"><color auto="1"/></right><top style="thin"><color auto="1"/></top><bottom style="thin"><color auto="1"/></bottom><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="11">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
<xf numFmtId="0" fontId="1" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
<xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
<xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
<xf numFmtId="0" fontId="4" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" shrinkToFit="1"/></xf>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;
  const XL_W = {
    doc: { tt: 12, ten: 36, dv: 6.5, day: 5, gc: 8 },
    ngang: { tt: 15, ten: 50, dv: 8, day: 6.5, gc: 10 }
  };
  function estLines(text, widthChars) {
    const cpl = Math.max(4, Math.floor(widthChars * 1.15));
    return String(text || '').split('\n').reduce((s, part) => s + Math.max(1, Math.ceil(part.length / cpl)), 0);
  }
  function sheetXml(model, pi, o, sheetName) {
    const W = XL_W[o];
    const I = model.info;
    const pg = model.pages[pi];
    const NC = 3 + SO_COT_NGAY + 1; // 17 cột A..Q
    const LAST = NC - 1;
    const cells = new Map(); // r -> Map(c -> {v, s})
    const heights = {};
    const merges = [];
    const set = (r, c, v, s) => { if (!cells.has(r)) cells.set(r, new Map()); cells.get(r).set(c, { v, s }); };
    const box = (r0, c0, r1, c1, v, s) => { for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) set(r, c, r === r0 && c === c0 ? v : '', s); if (r1 > r0 || c1 > c0) merges.push(colL(c0) + (r0 + 1) + ':' + colL(c1) + (r1 + 1)); };
    const dayCol = (i) => 3 + i;
    box(0, 0, 0, 1, 'Bộ Y tế (Sở Y tế): ' + (I.boYTe || ''), 1);
    box(0, 2, 2, 6, TXT.title, 2);
    box(0, 7, 0, LAST, 'Họ tên người bệnh: ' + (I.hoTen || ''), 1);
    box(1, 0, 1, 1, 'BV: ' + (I.bv || ''), 1);
    box(1, 7, 1, 11, 'Ngày sinh: ' + (I.ngaySinh || ''), 1);
    box(1, 12, 1, LAST, genderText(I.gioiTinh), 1);
    box(2, 0, 2, 1, 'Khoa: ' + (I.khoa || ''), 1);
    box(2, 7, 2, 10, 'Số giường: ' + (I.soGiuong || ''), 1);
    box(2, 11, 2, 13, 'Số buồng: ' + (I.soBuong || ''), 1);
    box(2, 14, 2, LAST, 'Ngày vào viện: ' + (I.ngayVaoVien || ''), 1);
    const cd = 'Chẩn đoán: ' + (I.chanDoan || '');
    box(3, 0, 3, LAST, cd, 1);
    const totalW = W.tt + W.ten + W.dv + W.day * SO_COT_NGAY + W.gc;
    heights[0] = 20; heights[1] = 20; heights[2] = 26;
    heights[3] = Math.max(15, estLines(cd, totalW) * 13 + 2);
    if (model.pages.length > 1) box(4, 0, 4, LAST, `Tờ ${pi + 1}/${model.pages.length}`, 9);
    box(5, 0, 6, 0, TXT.tt, 3);
    box(5, 1, 6, 1, TXT.ten, 3);
    box(5, 2, 6, 2, TXT.dv, 3);
    box(5, 3, 5, 3 + SO_COT_NGAY - 1, TXT.sl, 3);
    box(5, LAST, 6, LAST, TXT.gc, 3);
    pg.days.forEach((d, i) => set(6, dayCol(i), d.show ? dm(d.day) : '', 10));
    let r = 7;
    model.groups.forEach((g, gi) => {
      const n = groupRows(g);
      const label = gi + 1 + '. ' + g.label;
      box(r, 0, r + n - 1, 0, label, 4);
      for (let k = 0; k < n; k++) {
        const it = g.items[k];
        set(r + k, 1, it ? it.ten : '', 5);
        set(r + k, 2, it ? it.dv : '', 6);
        pg.days.forEach((d, i) => { const v = it ? it.qty[d.day] : ''; set(r + k, dayCol(i), v == null ? '' : v, 6); });
        set(r + k, LAST, it ? it.gc : '', 6);
        heights[r + k] = Math.max(15, Math.max(estLines(it ? it.ten : '', W.ten), Math.ceil(estLines(label, W.tt) / n)) * 13 + 2);
      }
      r += n;
    });
    for (const lb of [TXT.nguoiLap, TXT.kyXacNhan]) {
      box(r, 0, r, 2, lb, 8);
      for (let c = 3; c <= LAST; c++) set(r, c, '', 6);
      heights[r] = 18;
      r++;
    }
    box(r, 0, r, LAST, TXT.note, 7);
    heights[r] = Math.max(15, estLines(TXT.note, totalW) * 12 + 2);
    const lastRow = r;
    const widths = [W.tt, W.ten, W.dv, ...Array(SO_COT_NGAY).fill(W.day), W.gc];
    let x = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">';
    x += '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>';
    x += `<dimension ref="A1:${colL(LAST)}${lastRow + 1}"/>`;
    x += '<sheetViews><sheetView workbookViewId="0" zoomScale="100"/></sheetViews><sheetFormatPr defaultRowHeight="15"/>';
    x += '<cols>' + widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('') + '</cols><sheetData>';
    for (let rr = 0; rr <= lastRow; rr++) {
      const row = cells.get(rr);
      const ht = heights[rr];
      x += `<row r="${rr + 1}"${ht ? ` ht="${ht}" customHeight="1"` : ''}>`;
      if (row) {
        for (const c of [...row.keys()].sort((a, b) => a - b)) {
          const { v, s } = row.get(c);
          const ref = colL(c) + (rr + 1);
          const sv = v == null ? '' : String(v);
          if (sv === '') x += `<c r="${ref}" s="${s}"/>`;
          else if (/^\d{1,9}$/.test(sv)) x += `<c r="${ref}" s="${s}"><v>${sv}</v></c>`;
          else x += `<c r="${ref}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${xesc(sv)}</t></is></c>`;
        }
      }
      x += '</row>';
    }
    x += '</sheetData>';
    if (merges.length) x += `<mergeCells count="${merges.length}">` + merges.map((m) => `<mergeCell ref="${m}"/>`).join('') + '</mergeCells>';
    x += '<printOptions horizontalCentered="1"/><pageMargins left="0.3" right="0.3" top="0.35" bottom="0.35" header="0.2" footer="0.2"/>';
    x += `<pageSetup paperSize="9" orientation="${o === 'doc' ? 'portrait' : 'landscape'}" fitToWidth="1" fitToHeight="0"/>`;
    x += '</worksheet>';
    return { xml: x, lastRow, name: sheetName };
  }
  function buildXlsx(model, o) {
    const sheets = model.pages.map((_, i) => sheetXml(model, i, o, i === 0 ? 'PHIEU_CONG_KHAI_A4' : 'TO_' + (i + 1)));
    const files = [];
    files.push({ name: '[Content_Types].xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' + sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('') + '</Types>' });
    files.push({ name: '_rels/.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' });
    files.push({ name: 'xl/workbook.xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView/></bookViews><sheets>' + sheets.map((s, i) => `<sheet name="${s.name}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('') + '</sheets><definedNames>' + sheets.map((s, i) => `<definedName name="_xlnm.Print_Area" localSheetId="${i}">'${s.name}'!$A$1:$${colL(3 + SO_COT_NGAY)}$${s.lastRow + 1}</definedName>`).join('') + '</definedNames></workbook>' });
    files.push({ name: 'xl/_rels/workbook.xml.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('') + `<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>` });
    files.push({ name: 'xl/styles.xml', data: XL_STYLES });
    sheets.forEach((s, i) => files.push({ name: `xl/worksheets/sheet${i + 1}.xml`, data: s.xml }));
    return zipStore(files);
  }
  function fileName(model) {
    const t = fold(model.info.hoTen || 'BN').toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'BN';
    return `PHIEU_CONG_KHAI_${t}_MO_RONG.xlsx`;
  }
  function downloadXlsx(model, o, fname) {
    const bytes = buildXlsx(model, o);
    const blob = new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fname;
    a.style.display = 'none';
    (document.body || document.documentElement).appendChild(a);
    a.click();
    setTimeout(() => { try { a.remove(); URL.revokeObjectURL(url); } catch (_) {} }, 30000);
  }

  // ===== Lấy phiếu HIS (thử từng dạng) =====
  async function fetchPhieu(sess, kb, range) {
    const tried = new Set();
    const errs = [];
    for (const ft of THU_DINH_DANG) {
      let bytes;
      try { bytes = await fetchReport(sess, kb, range, ft); } catch (e) {
        if (/HTTP 40[13]/.test(e.message)) throw new UserErr('Phiên HIS hết hạn hoặc không có quyền (' + e.message + '). Tải lại trang HIS rồi thử lại.');
        errs.push(ft + ': ' + e.message);
        continue;
      }
      const kind = sniff(bytes);
      if (!kind) { errs.push(ft + ': HIS trả về dữ liệu lạ'); continue; }
      if (tried.has(kind)) continue;
      tried.add(kind);
      try {
        const rows = kind === 'pdf' ? await pdfToRows(bytes) : kind === 'zip' ? await xlsxToRows(bytes) : htmlToRows(bytes);
        if (rows.some(isHeaderRow)) { log('đọc phiếu dạng', kind, '(yêu cầu', ft + ')'); return { rows, fmt: kind }; }
        errs.push(ft + ': không thấy bảng dịch vụ (' + kind + ')');
      } catch (e) { errs.push(ft + ': ' + (e && e.message)); }
    }
    throw new UserErr('Không đọc được Phiếu công khai từ HIS. ' + errs.join('; '));
  }

  // ===== Giao diện trên trang HIS =====
  function toast(doc, msg, kind, action) {
    const d = doc || document;
    let box = d.getElementById('pckmr-toast');
    if (!box) {
      box = d.createElement('div');
      box.id = 'pckmr-toast';
      box.style.cssText = 'position:fixed;right:14px;bottom:14px;z-index:2147483646;max-width:460px;padding:10px 14px;border-radius:6px;font:13px Arial,sans-serif;box-shadow:0 2px 8px rgba(0,0,0,.35);cursor:pointer;white-space:pre-wrap';
      box.addEventListener('click', (e) => { if (e.target === box) box.remove(); });
      (d.body || d.documentElement).appendChild(box);
    }
    box.style.background = kind === 'err' ? '#fde2e2' : kind === 'ok' ? '#e2f5e4' : '#fff8d6';
    box.style.color = kind === 'err' ? '#8b0000' : '#123';
    box.style.border = '1px solid ' + (kind === 'err' ? '#d33' : kind === 'ok' ? '#3a3' : '#cc0');
    box.textContent = msg;
    if (action) {
      const b = d.createElement('button');
      b.textContent = action.label;
      b.style.cssText = 'margin-left:10px;padding:3px 10px;cursor:pointer';
      b.addEventListener('click', (e) => { e.stopPropagation(); action.fn(); box.remove(); });
      box.appendChild(b);
    }
    clearTimeout(box._t);
    if (kind === 'ok') box._t = setTimeout(() => { try { box.remove(); } catch (_) {} }, 9000);
  }

  // Lấy phiếu HIS của BN đang chọn → mẫu phiếu mở rộng (dùng chung cho tab và PDF)
  async function buildFromHis(doc) {
    const sel = readSelected(doc);
    if (!/^\d+$/.test(sel.khamBenhId || '')) throw new UserErr('Chưa chọn BN trên lưới, hoặc dòng đang chọn không có mã khám bệnh (KHAMBENHID).');
    const sess = session();
    const range = await getRange(sess, sel);
    log('khoảng ngày', dmy(range.tu), '→', dmy(range.den), '(' + range.nguon + ')');
    const got = await fetchPhieu(sess, sel.khamBenhId, range);
    const parsed = parseCongKhai(got.rows, range);
    const bad = checkPatient(parsed.info, sel);
    if (bad) throw new UserErr(bad);
    const model = buildModel(parsed, range);
    const meta = { fmt: { pdf: 'PDF', zip: 'Excel', html: 'HTML' }[got.fmt] || got.fmt, fname: fileName(model) };
    return { model, meta };
  }

  let busy = false;
  async function runBusy(doc, btn, label, fn) {
    if (busy) { toast(doc, 'Đang lấy phiếu, chờ xong rồi bấm lại.', 'info'); return; }
    busy = true;
    const old = btn.textContent;
    btn.disabled = true;
    btn.textContent = label;
    try { await fn(); } finally {
      busy = false;
      btn.disabled = false;
      btn.textContent = old;
    }
  }
  const errMsg = (e) => (e instanceof UserErr ? e.message : 'Lỗi: ' + ((e && e.message) || e));

  function onClick(doc, btn) {
    // Mở tab ngay lúc bấm để trình duyệt không chặn
    let w = null;
    if (!busy) {
      try { w = window.open('', '_blank'); } catch (_) { w = null; }
      if (w) { try { writeWaiting(w); } catch (_) { try { w.close(); } catch (_) {} w = null; } }
    }
    return runBusy(doc, btn, '⏳ Đang lấy phiếu…', async () => {
      try {
        const { model, meta } = await buildFromHis(doc);
        if (w && !w.closed) {
          await renderTab(w, model, meta);
          toast(doc, `Đã mở phiếu công khai mở rộng của ${model.info.hoTen} (${model.nItems} dịch vụ) ở tab mới.`, 'ok');
        } else {
          await renderTab(openOverlay(), model, meta);
          toast(doc, 'Trình duyệt chặn mở tab mới nên phiếu hiện ngay trên trang này (bấm "Đóng phiếu" để tắt).', 'info');
        }
      } catch (e) {
        const msg = errMsg(e);
        log(msg, e);
        if (w && !w.closed) writeError(w, msg);
        toast(doc, '⚠ ' + msg, 'err');
      }
    });
  }

  // ===== Xuất PDF một chạm: dựng phiếu khổ ngang trong khung ẩn, chụp từng tờ, ghép thành PDF A4 ngang =====
  function pdfLibs() {
    let J = null, H2C = null;
    try { J = typeof jspdf !== 'undefined' ? jspdf : globalThis.jspdf; } catch (_) { J = globalThis.jspdf; }
    try { H2C = typeof html2canvas !== 'undefined' ? html2canvas : globalThis.html2canvas; } catch (_) { H2C = globalThis.html2canvas; }
    if (!J || !J.jsPDF || typeof H2C !== 'function') throw new Error('chưa nạp được thư viện tạo PDF (jsPDF / html2canvas)');
    return { jsPDF: J.jsPDF, html2canvas: H2C };
  }
  // Chia phiếu thành các trang A4 ngang theo chiều cao thật của từng dòng (đo trong tài liệu d)
  async function paginate(d, model, O) {
    const settle = async () => { try { if (d.fonts && d.fonts.ready) await d.fonts.ready; } catch (_) {} await new Promise((r) => setTimeout(r, 60)); };
    const keep = d.body.innerHTML;
    // Chiều cao dùng được của 1 trang A4 ngang (210 − 2×8 mm), trừ dư 1 mm cho đường kẻ
    d.body.innerHTML = '<div id="pck-h" style="height:193mm"></div>';
    const avail = d.getElementById('pck-h').getBoundingClientRect().height;
    const phys = [];
    const rowsAll = allRows(model);
    for (let pi = 0; pi < model.pages.length; pi++) {
      d.body.innerHTML = '<div style="position:absolute;left:0;top:0;width:290mm">' + pageHtml(model, pi, O) + '</div>';
      await settle();
      const tr = [...d.querySelector('table.pk').rows];
      const top = (i) => tr[i].getBoundingClientRect().top;
      const bottom = (i) => tr[i].getBoundingClientRect().bottom;
      const nData = rowsAll.length;
      const infoH = top(5) - top(0), hdrH = top(7) - top(5);
      const dataH = rowsAll.map((_, j) => bottom(7 + j) - top(7 + j));
      const footH = bottom(tr.length - 1) - top(7 + nData);
      let cur = { info: true, items: [], footer: false };
      let used = infoH + hdrH;
      for (let j = 0; j < nData; j++) {
        if (used + dataH[j] > avail && cur.items.length) { phys.push({ pi, part: cur }); cur = { info: false, items: [], footer: false }; used = hdrH; }
        cur.items.push(rowsAll[j]);
        used += dataH[j];
      }
      if (used + footH > avail && cur.items.length) { phys.push({ pi, part: cur }); cur = { info: false, items: [], footer: false }; }
      cur.footer = true;
      phys.push({ pi, part: cur });
    }
    d.body.innerHTML = keep;
    return phys;
  }
  // Tải PDF A4 ngang rồi mở hộp thoại in (cùng nội dung, khổ ngang) — người dùng tự bấm In
  async function exportPdf(model, fname, alsoPrint) {
    const { jsPDF, html2canvas: h2c } = pdfLibs();
    const O = 'pdf';
    const fr = document.createElement('iframe');
    fr.setAttribute('aria-hidden', 'true');
    fr.style.cssText = 'position:fixed;left:-14000px;top:0;width:1250px;height:1000px;border:0;opacity:1;pointer-events:none';
    (document.body || document.documentElement).appendChild(fr);
    let keepFrame = false;
    try {
      const w = fr.contentWindow;
      writeShell(w, 'Phiếu công khai mở rộng - ' + (model.info.hoTen || ''), '');
      const d = w.document;
      d.getElementById('pck-css').textContent = printCss(O) + '\nbody{background:#fff}.page{margin:0 0 6mm 0;box-shadow:none;padding:0;width:auto}' +
        '\n@media print{.page{margin:0;page-break-after:always;break-after:page}.page:last-child{page-break-after:auto;break-after:auto}}';
      const settle = async () => { try { if (d.fonts && d.fonts.ready) await d.fonts.ready; } catch (_) {} await new Promise((r) => setTimeout(r, 60)); };
      const phys = await paginate(d, model, O);
      const pdf = new jsPDF({ orientation: 'l', unit: 'mm', format: 'a4', compress: true });
      const PW = 297, PH = 210, M = 8;
      for (let i = 0; i < phys.length; i++) {
        d.body.innerHTML = pageHtml(model, phys[i].pi, O, phys[i].part);
        await settle();
        const el = d.querySelector('table.pk'); // đúng 281 mm ngang → in ra đúng cỡ chữ 10
        const cv = await h2c(el, { scale: 2.5, backgroundColor: '#ffffff', logging: false, useCORS: false, windowWidth: 1250 });
        const img = cv.toDataURL('image/jpeg', 0.95);
        let wmm = PW - 2 * M;
        let hmm = (cv.height / cv.width) * wmm;
        if (hmm > PH - 2 * M) { hmm = PH - 2 * M; wmm = (cv.width / cv.height) * hmm; } // phòng hờ, bình thường không xảy ra
        if (i > 0) pdf.addPage('a4', 'l');
        pdf.addImage(img, 'JPEG', (PW - wmm) / 2, M, wmm, hmm, undefined, 'FAST');
        cv.width = cv.height = 0;
      }
      pdf.save(fname);
      if (alsoPrint) {
        d.body.innerHTML = phys.map((p) => pageHtml(model, p.pi, O, p.part)).join('');
        await settle();
        keepFrame = true;
        const done = () => { setTimeout(() => { try { fr.remove(); } catch (_) {} }, 1000); };
        try { w.addEventListener('afterprint', done, { once: true }); } catch (_) {}
        setTimeout(() => { try { w.focus(); w.print(); } catch (e) { log('không mở được hộp thoại in', e); } done(); }, 300);
      }
      return phys.length;
    } finally {
      if (!keepFrame) fr.remove();
    }
  }
  function onPdfClick(doc, btn) {
    return runBusy(doc, btn, '⏳ Đang tạo PDF…', async () => {
      try {
        const { model, meta } = await buildFromHis(doc);
        const fname = meta.fname.replace(/\.xlsx$/i, '.pdf');
        const nTrang = await exportPdf(model, fname, true);
        toast(doc, `Đã tải ${fname} (${model.nItems} dịch vụ, ${nTrang} trang) và mở hộp thoại in khổ ngang.`, 'ok');
      } catch (e) {
        const msg = errMsg(e);
        log(msg, e);
        toast(doc, '⚠ ' + msg, 'err');
      }
    });
  }

  function makeBtn(d, pb, id, text, title, handler) {
    const b = d.createElement('button');
    b.type = 'button';
    b.id = id;
    b.className = (pb.tagName === 'BUTTON' ? String(pb.className || '').replace(/\bdropdown-toggle\b/g, '').trim() : '') || 'btn btn-default btn-sm';
    b.style.marginLeft = '4px';
    // 1.2.0: nền xanh ngọc, chữ trắng đậm cho nổi bật
    for (const [k, v] of [['background', '#0fb5a6'], ['background-image', 'none'], ['border', '1px solid #0a8f84'], ['color', '#fff'], ['font-weight', 'bold'], ['text-shadow', 'none']]) b.style.setProperty(k, v, 'important');
    b.title = title;
    b.textContent = text;
    b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); handler(d, b); });
    return b;
  }
  // Chèn nút ngay sau mốc (nút In ấn hoặc nút trước đó); trả về phần tử vừa chèn để làm mốc tiếp
  function placeAfter(d, anchor, b, inLi) {
    if (inLi) { const li = d.createElement('li'); li.appendChild(b); anchor.insertAdjacentElement('afterend', li); return li; }
    anchor.insertAdjacentElement('afterend', b);
    return b;
  }
  function ensureButton() {
    for (const d of domDocs()) {
      let pb = null;
      try { pb = d.querySelector(ANCHOR_BTN) || d.querySelector(PRINT_BTN); } catch (_) {}
      if (!pb) continue;
      const par = pb.parentElement;
      const inLi = !!(par && par.tagName === 'LI');
      const anchor = inLi ? par : (par && /\b(btn-group|dropdown)\b/.test(par.className || '') && par.children.length > 1 ? par : pb);
      let b1 = d.getElementById(BTN_ID);
      let b2 = d.getElementById(PDF_BTN_ID);
      // Nút đã có nhưng không nằm ngay sau mốc (vd QLBA hiện ra sau) → gỡ để đặt lại
      const unit1 = b1 && (b1.parentElement && b1.parentElement.tagName === 'LI' && b1.parentElement.children.length === 1 ? b1.parentElement : b1);
      if (unit1 && anchor.nextElementSibling !== unit1) {
        const unit2 = b2 && (b2.parentElement && b2.parentElement.tagName === 'LI' && b2.parentElement.children.length === 1 ? b2.parentElement : b2);
        unit1.remove(); if (unit2) unit2.remove();
        b1 = b2 = null;
      }
      if (!b1) {
        b1 = makeBtn(d, pb, BTN_ID, '📋 Phiếu công khai mở rộng', 'Lấy Phiếu công khai dịch vụ KCB nội trú của BN đang chọn, dựng phiếu mở rộng 13 ngày để in A4 / tải Excel', onClick);
        placeAfter(d, anchor, b1, inLi);
      }
      if (!b2) {
        b2 = makeBtn(d, pb, PDF_BTN_ID, '📄 Xuất PDF', 'Tải thẳng file PDF phiếu công khai mở rộng (A4 ngang) của BN đang chọn', onPdfClick);
        placeAfter(d, inLi ? b1.parentElement : b1, b2, inLi);
      }
    }
  }

  // Cho phép thử bằng dữ liệu giả (không gọi HIS)
  const api = { fold, parseCongKhai, parseInfo, buildModel, buildXlsx, pageHtml, bodyHtml, printCss, htmlToRows, xlsxToRows, pdfToRows, checkPatient, readSelected, fileName, pickDate, dmy, dayNum, VER };
  try { if (typeof globalThis !== 'undefined' && globalThis.__PCKMR_TEST__) globalThis.__PCKMR_API__ = api; } catch (_) {}

  ensureButton();
  setInterval(ensureButton, 1500);
  log('đã nạp');
})();
