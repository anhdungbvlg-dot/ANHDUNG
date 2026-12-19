// ==UserScript==
// @name         Nội Trú – Nhập Một Lần
// @namespace    https://bvbacgiang.vncare.vn/noitru-nhap-1-lan
// @version      0.1.0
// @description  Nhập dữ liệu bệnh nhân 1 lần (hoặc đọc từ trang chủ HIS) rồi tự đẩy vào các tab làm việc ẩn của phần Nội trú VNPT HIS (tự mở tab, tự điền). Xuất báo cáo giao ban ra file PowerPoint.
// @author       ANHDUNG
// @match        https://bvbacgiang.vncare.vn/vnpthis/main/manager.jsp*
// @run-at       document-idle
// @require      https://cdn.jsdelivr.net/npm/pptxgenjs@3.12.0/dist/pptxgen.bundle.js
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        unsafeWindow
// @updateURL    https://raw.githubusercontent.com/anhdungbvlg-dot/ANHDUNG/main/Noi-Tru-Nhap-1-Lan.user.js
// @downloadURL  https://raw.githubusercontent.com/anhdungbvlg-dot/ANHDUNG/main/Noi-Tru-Nhap-1-Lan.user.js
// ==/UserScript==

/* CÁCH DÙNG (xem thêm Noi-Tru-Nhap-1-Lan.md)
 *  Nút nổi "📝 Nhập 1 lần" (kéo thả được) mở bảng gồm 4 thẻ:
 *   1. Nhập liệu : chọn / tạo bệnh nhân, nhập 1 lần các trường (lý do vào viện, bệnh sử, sinh hiệu, chẩn đoán…).
 *                  Hoặc bấm "📥 Đọc từ trang HIS" để lấy sẵn từ trang chủ HIS (cần gán ô nguồn ở Cài đặt → Nguồn).
 *   2. Đẩy vào HIS: với mỗi "đích" (mặc định 3 nơi), script tự bấm các bước mở tab ẩn đã ghi, rồi điền từng ô.
 *   3. Giao ban  : số liệu khoa + danh sách bệnh nhân → 📊 Xuất PowerPoint (.pptx).
 *   4. Cài đặt   : gán ô bằng 🎯 (bấm vào ô trên HIS), ghi bước mở tab bằng ⏺, sửa danh sách trường, sao lưu cấu hình.
 *  Mặc định KHÔNG tự bấm Lưu trên HIS: điền xong để người dùng kiểm tra rồi tự lưu
 *  (muốn tự lưu: ghi "Bước sau khi điền" và tick "Chạy bước sau").
 *  Dữ liệu chỉ lưu trong trình duyệt (GM storage), không gửi đi đâu.
 *
 * LỊCH SỬ
 * 0.1.0 (2026-12-19) – bản đầu.
 */

(function () {
  'use strict';
  if (window.top !== window.self) return;

  const VER = '0.1.0';
  const K = { cfg: 'nt1l_cfg', db: 'nt1l_db', cur: 'nt1l_cur', pos: 'nt1l_pos', gb: 'nt1l_giaoban' };
  const UW = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;

  /* =====================================================================
   * LƯU TRỮ
   * ===================================================================== */
  function doc(k, mac) {
    try {
      const v = typeof GM_getValue === 'function' ? GM_getValue(k) : localStorage.getItem(k);
      if (v == null || v === '') return mac;
      return typeof v === 'string' ? JSON.parse(v) : v;
    } catch (_) { return mac; }
  }
  function ghi(k, v) {
    const s = JSON.stringify(v);
    try { if (typeof GM_setValue === 'function') GM_setValue(k, s); else localStorage.setItem(k, s); } catch (e) { console.warn('[NT1L] lưu lỗi', e); }
  }

  /* =====================================================================
   * CẤU HÌNH MẶC ĐỊNH – các trường dữ liệu và 3 đích
   * ===================================================================== */
  const INFO = [
    { key: 'maBN', label: 'Mã BN' },
    { key: 'maBA', label: 'Mã BA / Số vào viện' },
    { key: 'hoTen', label: 'Họ tên' },
    { key: 'tuoi', label: 'Tuổi / Năm sinh' },
    { key: 'gioiTinh', label: 'Giới' },
    { key: 'giuong', label: 'Buồng – Giường' },
    { key: 'ngayVao', label: 'Ngày vào viện' },
  ];
  const DEF_FIELDS = [
    { key: 'lyDoVaoVien', label: 'Lý do vào viện', type: 'text', nhom: 'Hỏi bệnh' },
    { key: 'benhSu', label: 'Quá trình bệnh lý', type: 'textarea', nhom: 'Hỏi bệnh' },
    { key: 'tienSuBanThan', label: 'Tiền sử bản thân', type: 'textarea', nhom: 'Hỏi bệnh' },
    { key: 'tienSuGiaDinh', label: 'Tiền sử gia đình', type: 'text', nhom: 'Hỏi bệnh' },
    { key: 'mach', label: 'Mạch (lần/phút)', type: 'text', nhom: 'Sinh hiệu' },
    { key: 'nhietDo', label: 'Nhiệt độ (°C)', type: 'text', nhom: 'Sinh hiệu' },
    { key: 'huyetAp', label: 'Huyết áp (mmHg)', type: 'text', nhom: 'Sinh hiệu', goiY: '120/80' },
    { key: 'nhipTho', label: 'Nhịp thở (lần/phút)', type: 'text', nhom: 'Sinh hiệu' },
    { key: 'spo2', label: 'SpO2 (%)', type: 'text', nhom: 'Sinh hiệu' },
    { key: 'canNang', label: 'Cân nặng (kg)', type: 'text', nhom: 'Sinh hiệu' },
    { key: 'chieuCao', label: 'Chiều cao (cm)', type: 'text', nhom: 'Sinh hiệu' },
    { key: 'khamToanThan', label: 'Khám toàn thân', type: 'textarea', nhom: 'Khám bệnh' },
    { key: 'khamCacCoQuan', label: 'Khám các cơ quan', type: 'textarea', nhom: 'Khám bệnh' },
    { key: 'tomTat', label: 'Tóm tắt bệnh án', type: 'textarea', nhom: 'Khám bệnh' },
    { key: 'chanDoan', label: 'Chẩn đoán', type: 'text', nhom: 'Chẩn đoán' },
    { key: 'maICD', label: 'Mã ICD', type: 'text', nhom: 'Chẩn đoán' },
    { key: 'benhKem', label: 'Bệnh kèm theo', type: 'text', nhom: 'Chẩn đoán' },
    { key: 'huongDieuTri', label: 'Hướng điều trị', type: 'textarea', nhom: 'Điều trị' },
    { key: 'dienBien', label: 'Diễn biến / Ghi chú giao ban', type: 'textarea', nhom: 'Giao ban' },
    { key: 'tinhTrang', label: 'Tình trạng', type: 'select', options: ['Ổn định', 'Theo dõi', 'Nặng', 'Rất nặng'], nhom: 'Giao ban' },
  ];
  const mkDich = (id, ten) => ({ id, ten, chon: true, buocMo: [], map: [], kiemTra: [], buocSau: [], chaySau: false });
  const DEF_CFG = {
    ver: 1,
    fields: DEF_FIELDS,
    nguon: {},                    // key -> selector trên trang chủ HIS
    dich: [
      mkDich('d1', 'Đích 1 – Bệnh án (Hỏi bệnh / Khám bệnh)'),
      mkDich('d2', 'Đích 2 – Tờ điều trị / Khám vào khoa'),
      mkDich('d3', 'Đích 3 – Phiếu chăm sóc / Sinh hiệu'),
    ],
    baoCao: { khoa: '', truong: ['lyDoVaoVien', 'tomTat', 'chanDoan', 'huongDieuTri', 'dienBien'] },
    hoiTruocKhiDay: true,
  };
  let cfg = Object.assign(JSON.parse(JSON.stringify(DEF_CFG)), doc(K.cfg, {}));
  let db = doc(K.db, {});        // id -> { id, info, values, capNhat, giaoBan, daDay }
  let curId = doc(K.cur, '');
  const luuCfg = () => ghi(K.cfg, cfg);
  const luuDb = () => ghi(K.db, db);
  let _hen = 0;
  const luuDbTre = () => { clearTimeout(_hen); _hen = setTimeout(luuDb, 400); };

  /* =====================================================================
   * TIỆN ÍCH CHUNG
   * ===================================================================== */
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const boDau = (s) => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/\s+/g, ' ').trim();
  const pad = (n) => String(n).padStart(2, '0');
  const ngayVN = (d = new Date()) => pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear();
  const isoNgay = (d = new Date()) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const gioPhut = (d = new Date()) => pad(d.getHours()) + ':' + pad(d.getMinutes());
  const thoiGian = (ts) => (ts ? ngayVN(new Date(ts)) + ' ' + gioPhut(new Date(ts)) : '');
  const taoKey = (label) => {
    const b = boDau(label).replace(/[^a-z0-9 ]/g, ' ').trim().split(/\s+/).filter(Boolean);
    return (b.map((w, i) => (i ? w[0].toUpperCase() + w.slice(1) : w)).join('') || 'truong') + '_' + Date.now().toString(36).slice(-3);
  };

  function h(tag, attrs, ...kids) {
    const e = document.createElement(tag);
    if (attrs) for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === 'style') e.style.cssText = v;
      else if (k === 'class') e.className = v;
      else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
      else if (k === 'value' || k === 'checked' || k === 'selected') e[k] = v;
      else e.setAttribute(k, v === true ? '' : v);
    }
    for (const c of kids.flat(Infinity)) { if (c == null || c === false) continue; e.append(c.nodeType ? c : String(c)); }
    return e;
  }

  function allDocs(root = document, acc = []) {
    acc.push(root);
    root.querySelectorAll('iframe, frame').forEach((f) => { try { if (f.contentDocument && f.contentDocument.documentElement) allDocs(f.contentDocument, acc); } catch (_) {} });
    return acc;
  }
  const vis = (el) => {
    if (!el || !el.ownerDocument || !el.isConnected) return false;
    const w = el.ownerDocument.defaultView; if (!w) return false;
    const s = w.getComputedStyle(el);
    if (s.display === 'none' || s.visibility === 'hidden') return false;
    if (!(el.offsetWidth > 0 || el.offsetHeight > 0 || el.getClientRects().length > 0)) return false;
    const fe = w.frameElement; return fe ? vis(fe) : true;
  };
  const laO = (el) => /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) && !/^(button|submit|reset|image)$/i.test(el.type || '');
  const chuCua = (el) => {
    if (!el) return '';
    if (el.tagName === 'INPUT' && /^(button|submit|reset)$/i.test(el.type)) return String(el.value || '').replace(/\s+/g, ' ').trim();
    return String(el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim();
  };
  function clickEl(el) {
    try { el.scrollIntoView({ block: 'nearest' }); } catch (_) {}
    const w = el.ownerDocument.defaultView;
    ['mousedown', 'mouseup', 'click'].forEach((t) => el.dispatchEvent(new w.MouseEvent(t, { bubbles: true, cancelable: true, view: w })));
  }
  const winTrang = (w) => (w === window ? UW : (w && w.wrappedJSObject) || w);
  const inRoot = (el) => !!(el && el.closest && el.closest('#nt1l-root, #nt1l-banner'));

  /* =====================================================================
   * BỘ CHỌN (selector) – mô tả 1 phần tử để tìm lại được, kể cả trong iframe
   *   { css, frame, text, tag }
   * ===================================================================== */
  const idDong = (id) => !id || /^\d|jqg|ui-id-|^gview_|^gbox_|_\d{6,}/.test(id);
  const escA = (v) => String(v).replace(/["\\]/g, '\\$&');
  function frameKey(d) {
    if (d === document) return 'top';
    try {
      const f = new URLSearchParams(d.location.search).get('func');
      return f || d.location.pathname.split('/').pop() || '';
    } catch (_) { return ''; }
  }
  function cssFor(el) {
    const d = el.ownerDocument, tag = el.tagName.toLowerCase();
    const mot = (s) => { try { return d.querySelectorAll(s).length === 1; } catch (_) { return false; } };
    if (el.id && !idDong(el.id)) { const s = tag + '[id="' + escA(el.id) + '"]'; if (mot(s)) return s; }
    const nm = el.getAttribute('name');
    if (nm) { const s = tag + '[name="' + escA(nm) + '"]'; if (mot(s)) return s; }
    if (tag === 'body') return 'body';
    const parts = []; let cur = el;
    while (cur && cur.nodeType === 1 && cur !== d.documentElement) {
      const t = cur.tagName.toLowerCase();
      if (cur !== el && cur.id && !idDong(cur.id)) { parts.unshift(t + '[id="' + escA(cur.id) + '"]'); break; }
      const p = cur.parentElement; if (!p) { parts.unshift(t); break; }
      const cung = Array.from(p.children).filter((c) => c.tagName === cur.tagName);
      parts.unshift(cung.length > 1 ? t + ':nth-of-type(' + (cung.indexOf(cur) + 1) + ')' : t);
      cur = p;
    }
    return parts.join(' > ');
  }
  function moTaPT(el) {
    return { css: cssFor(el), frame: frameKey(el.ownerDocument), text: laO(el) || el.tagName === 'BODY' ? '' : chuCua(el).slice(0, 60), tag: el.tagName.toLowerCase() };
  }
  const chuanBam = (el) => (el.closest && el.closest('a, button, [role=tab], li.ui-state-default, input[type=button], input[type=submit], input[type=checkbox], input[type=radio], label, .btn, .l-btn')) || el;
  const chuanO = (el) => {
    if (laO(el) || el.isContentEditable || el.tagName === 'BODY') return el;
    if (el.tagName === 'LABEL' && el.control) return el.control;
    return el;
  };
  function timTrong(docs, s, canHien) {
    const tx = s.text ? boDau(s.text) : '';
    const cands = [];
    for (const d of docs) { try { cands.push(...d.querySelectorAll(s.css)); } catch (_) {} }
    const hien = cands.filter(vis);
    if (tx) {
      const m = hien.find((e) => boDau(chuCua(e)) === tx); if (m) return m;
      if (!hien.length) for (const d of docs) for (const e of d.querySelectorAll(s.tag || 'a')) if (boDau(chuCua(e)) === tx && vis(e)) return e;
    }
    if (hien.length) return hien[0];
    if (!canHien && cands.length) return cands[0];
    return null;
  }
  function timPT(s, canHien = true) {
    if (!s || !s.css) return null;
    const docs = allDocs();
    const loc = s.frame ? docs.filter((d) => frameKey(d) === s.frame) : [];
    return (loc.length && timTrong(loc, s, canHien)) || timTrong(docs, s, canHien);
  }
  async function choPT(s, ms, canHien = true) {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) {
      if (dung) throw new Error('Đã dừng');
      const e = timPT(s, true); if (e) return e;
      await sleep(150);
    }
    return canHien ? null : timPT(s, false);
  }
  const moTaNgan = (s) => (s ? (s.frame && s.frame !== 'top' ? '[' + s.frame.split('/').pop().slice(-22) + '] ' : '') + (s.text ? '"' + s.text.slice(0, 28) + '" ' : '') + (s.css.length > 60 ? '…' + s.css.slice(-58) : s.css) : '');
  function nhay(el, mau = '#e53935') {
    const cu = el.style.outline, cuB = el.style.backgroundColor;
    el.style.outline = '3px solid ' + mau;
    if (laO(el)) el.style.backgroundColor = '#fff59d';
    try { el.scrollIntoView({ block: 'center' }); } catch (_) {}
    setTimeout(() => { el.style.outline = cu; el.style.backgroundColor = cuB; }, 1800);
  }

  /* =====================================================================
   * ĐỌC / GHI GIÁ TRỊ VÀO Ô TRÊN HIS
   * ===================================================================== */
  function docGiaTri(el) {
    if (!el) return '';
    if (el.tagName === 'SELECT') { const o = el.options[el.selectedIndex]; return o && o.value !== '' && o.value !== '-1' ? o.text.trim() : ''; }
    if (el.type === 'checkbox' || el.type === 'radio') return el.checked ? 'có' : '';
    if (laO(el)) return String(el.value || '').trim();
    return String(el.innerText || el.textContent || '').trim();
  }
  function datNative(el, v) {
    const w = el.ownerDocument.defaultView;
    const proto = el.tagName === 'TEXTAREA' ? w.HTMLTextAreaElement.prototype : el.tagName === 'SELECT' ? w.HTMLSelectElement.prototype : w.HTMLInputElement.prototype;
    const d = Object.getOwnPropertyDescriptor(proto, 'value');
    if (d && d.set) d.set.call(el, v); else el.value = v;
  }
  function phat(el, types) {
    const w = el.ownerDocument.defaultView;
    for (const t of types) el.dispatchEvent(new w.Event(t, { bubbles: true }));
  }
  function phim(el, key, code) {
    const w = el.ownerDocument.defaultView;
    for (const t of ['keydown', 'keypress', 'keyup']) el.dispatchEvent(new w.KeyboardEvent(t, { key, code: key === 'Enter' ? 'Enter' : '', keyCode: code, which: code, bubbles: true, cancelable: true }));
    const $ = winTrang(w).jQuery;
    if ($ && key === 'Enter') { try { $(el).trigger($.Event('keydown', { keyCode: 13, which: 13 })); $(el).trigger($.Event('keyup', { keyCode: 13, which: 13 })); } catch (_) {} }
  }
  const coNghia = (v) => !/^(|0|khong|không|no|false|-)$/i.test(String(v).trim()) && !/^khong/.test(boDau(v));
  async function ganGiaTri(el, v, cach) {
    const w = el.ownerDocument.defaultView, pw = winTrang(w), $ = pw.jQuery;
    const jqChange = () => { if ($) { try { $(el).trigger('change'); } catch (_) {} } };
    // CKEditor
    if (el.tagName === 'TEXTAREA' && el.id && pw.CKEDITOR && pw.CKEDITOR.instances && pw.CKEDITOR.instances[el.id]) {
      pw.CKEDITOR.instances[el.id].setData(String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\n/g, '<br>')); return;
    }
    if (el.isContentEditable || el.tagName === 'BODY' || !laO(el)) {
      el.innerHTML = String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\n/g, '<br>');
      phat(el, ['input', 'change', 'keyup']); return;
    }
    if (el.tagName === 'SELECT') {
      const n = boDau(v), ops = Array.from(el.options);
      const o = ops.find((x) => x.value === String(v)) || ops.find((x) => boDau(x.text) === n) || (n && ops.find((x) => boDau(x.text).includes(n))) || (n && ops.find((x) => n.includes(boDau(x.text)) && boDau(x.text)));
      if (!o) throw new Error('danh sách không có "' + v + '"');
      datNative(el, o.value); phat(el, ['input', 'change']); jqChange();
      if ($) { try { $(el).trigger('chosen:updated'); } catch (_) {} }
      return;
    }
    if (el.type === 'checkbox' || el.type === 'radio') { if (el.checked !== coNghia(v)) clickEl(el); return; }
    try { el.focus(); } catch (_) {}
    if (cach === 'go' || cach === 'goEnter') {
      datNative(el, ''); phat(el, ['input']);
      for (const ch of String(v)) {
        if (dung) throw new Error('Đã dừng');
        const c = ch.toUpperCase().charCodeAt(0);
        const wv = el.ownerDocument.defaultView;
        el.dispatchEvent(new wv.KeyboardEvent('keydown', { key: ch, keyCode: c, which: c, bubbles: true }));
        datNative(el, el.value + ch); phat(el, ['input']);
        el.dispatchEvent(new wv.KeyboardEvent('keyup', { key: ch, keyCode: c, which: c, bubbles: true }));
        if ($) { try { $(el).trigger($.Event('keyup', { keyCode: c, which: c })); } catch (_) {} }
        await sleep(70);
      }
      if (cach === 'goEnter') { await sleep(900); phim(el, 'Enter', 13); await sleep(400); }
    } else {
      datNative(el, String(v));
    }
    phat(el, ['input', 'change', 'blur']); jqChange();
  }
  // Mẫu: {key}  |  {huyetAp|0} = phần trước "/"  |  {homNay} {gio}  |  chữ tuỳ ý
  function dungMau(tpl, bn) {
    const d = Object.assign({ homNay: ngayVN(), gio: gioPhut() }, bn.info || {}, bn.values || {});
    return String(tpl || '').replace(/\{(\w+)(?:\|(\d+))?\}/g, (_, k, i) => {
      let v = d[k] == null ? '' : String(d[k]);
      if (i != null) v = (v.split(/\s*[/\-]\s*/)[+i] || '').trim();
      return v;
    }).trim();
  }

  /* =====================================================================
   * CHỌN PHẦN TỬ (🎯) và GHI BƯỚC (⏺)
   * ===================================================================== */
  let banner = null;
  function hienBanner(noiDung, nut) {
    anBanner();
    banner = h('div', { id: 'nt1l-banner' }, h('span', { class: 'nt-bn-txt' }, noiDung), (nut || []).map(([t, f]) => h('button', { onclick: f }, t)));
    document.body.append(banner);
    return banner;
  }
  function anBanner() { if (banner) banner.remove(); banner = null; }
  function ganNghe(nghe) {
    const da = new Set();
    const gan = () => { for (const d of allDocs()) if (!da.has(d)) { da.add(d); for (const [t, f] of nghe) d.addEventListener(t, f, true); } };
    gan();
    const iv = setInterval(gan, 700);
    return () => { clearInterval(iv); for (const d of da) for (const [t, f] of nghe) { try { d.removeEventListener(t, f, true); } catch (_) {} } };
  }
  function chonPhanTu(loiNhac, chuan = chuanO) {
    return new Promise((res) => {
      anPanel(true);
      let cur = null, cuOutline = '';
      const bo = () => { if (cur) cur.style.outline = cuOutline; cur = null; };
      const over = (e) => { const t = e.target; if (!t || !t.style || inRoot(t)) return; bo(); cur = t; cuOutline = t.style.outline; t.style.outline = '2px dashed #e53935'; };
      const chan = (e) => { if (inRoot(e.target)) return; e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation(); };
      const click = (e) => { if (inRoot(e.target)) return; chan(e); xong(moTaPT(chuan(e.target))); };
      const key = (e) => { if (e.key === 'Escape') { chan(e); xong(null); } };
      const go = ganNghe([['mouseover', over], ['mousedown', chan], ['mouseup', chan], ['click', click], ['keydown', key]]);
      hienBanner('🎯 ' + loiNhac + ' (Esc = huỷ)', [['Huỷ', () => xong(null)]]);
      function xong(r) { go(); bo(); anBanner(); anPanel(false); res(r); }
    });
  }
  function ghiBuoc(ten) {
    return new Promise((res) => {
      anPanel(true);
      const ds = [];
      const capNhat = () => { const t = banner && banner.querySelector('.nt-bn-txt'); if (t) t.textContent = '⏺ Đang ghi bước cho "' + ten + '": hãy bấm lần lượt các tab / nút trên HIS để mở tới chỗ cần nhập — đã ghi ' + ds.length + ' bước'; };
      const click = (e) => {
        if (inRoot(e.target) || !e.isTrusted) return;
        const el = chuanBam(e.target);
        if (laO(el) && !/^(checkbox|radio)$/i.test(el.type || '')) return;    // bấm vào ô nhập thì không ghi
        ds.push(Object.assign({ loai: 'bam' }, moTaPT(el))); capNhat();
      };
      const go = ganNghe([['click', click]]);
      hienBanner('', [['⏹ Dừng ghi', () => xong(ds)], ['↶ Bỏ bước cuối', () => { ds.pop(); capNhat(); }], ['Huỷ', () => xong(null)]]);
      capNhat();
      function xong(r) { go(); anBanner(); anPanel(false); res(r); }
    });
  }

  /* =====================================================================
   * CHẠY: mở tab ẩn → kiểm tra BN → điền → bước sau
   * ===================================================================== */
  let dung = false, dangChay = false, nhatKy = [];
  function log(s, mau) {
    nhatKy.push({ s: gioPhut() + ' ' + s, mau }); if (nhatKy.length > 300) nhatKy.shift();
    const b = document.getElementById('nt1l-log');
    if (b) { b.append(h('div', { style: mau ? 'color:' + mau : '' }, nhatKy[nhatKy.length - 1].s)); b.scrollTop = b.scrollHeight; }
  }
  async function chayBuoc(b, i) {
    if (dung) throw new Error('Đã dừng');
    if (b.loai === 'nghi') { await sleep(+b.ms || 1000); return; }
    if (b.loai === 'cho') {
      const e = await choPT(b, +b.ms || 15000);
      if (!e) throw new Error('bước ' + (i + 1) + ': chờ mãi không thấy ' + moTaNgan(b));
      return;
    }
    const e = await choPT(b, 10000);
    if (!e) throw new Error('bước ' + (i + 1) + ': không thấy ' + moTaNgan(b));
    clickEl(e);
    await sleep(+b.ms || 700);
  }
  async function chayDanhSach(ds) { for (let i = 0; i < ds.length; i++) await chayBuoc(ds[i], i); }
  async function dayDich(d, bn) {
    log('▶ ' + d.ten, '#0b5394');
    if (d.buocMo.length) { log('  mở ' + d.buocMo.length + ' bước…'); await chayDanhSach(d.buocMo); }
    for (const kt of d.kiemTra || []) {
      if (!kt.sel) continue;
      const el = await choPT(kt.sel, 8000, false);
      const can = (bn.info || {})[kt.key] || '';
      const thay = docGiaTri(el);
      if (!el) throw new Error('không thấy ô kiểm tra ' + (INFO.find((x) => x.key === kt.key) || {}).label);
      if (can && !boDau(thay).includes(boDau(can))) throw new Error('SAI BỆNH NHÂN? Trên HIS là "' + thay.slice(0, 60) + '", đang đẩy cho "' + can + '". Đã dừng, không điền.');
      log('  ✔ đúng bệnh nhân (' + (INFO.find((x) => x.key === kt.key) || {}).label + ': ' + can + ')', '#2e7d32');
    }
    let ok = 0, bo = 0, loi = 0;
    for (const m of d.map) {
      if (dung) throw new Error('Đã dừng');
      if (!m.sel) continue;
      const v = dungMau(m.tpl, bn);
      if (v === '') { bo++; continue; }
      const el = await choPT(m.sel, 6000, false);
      if (!el) { loi++; log('  ✖ không thấy ô cho ' + m.tpl + ' – ' + moTaNgan(m.sel), '#c62828'); continue; }
      try { await ganGiaTri(el, v, m.cach); ok++; nhay(el, '#2e7d32'); } catch (e) { loi++; log('  ✖ ' + m.tpl + ': ' + (e.message || e), '#c62828'); }
      await sleep(150);
    }
    log('  điền ' + ok + ' ô' + (bo ? ', bỏ ' + bo + ' ô trống' : '') + (loi ? ', lỗi ' + loi : ''), loi ? '#e65100' : '#2e7d32');
    if (d.chaySau && d.buocSau.length) { log('  chạy ' + d.buocSau.length + ' bước sau (lưu/đóng)…'); await chayDanhSach(d.buocSau); }
    bn.daDay = bn.daDay || {}; bn.daDay[d.id] = Date.now(); luuDb();
    return loi === 0;
  }
  async function dayNhieu(dsDich) {
    const bn = db[curId];
    if (!bn) { alert('Chưa chọn bệnh nhân.'); return; }
    if (!dsDich.length) { alert('Chưa chọn đích nào.'); return; }
    if (cfg.hoiTruocKhiDay && !confirm('Đẩy dữ liệu của:\n  ' + tenBN(bn) + '\nvào: ' + dsDich.map((d) => '\n  • ' + d.ten).join('') + '\n\nHãy chắc chắn HIS đang mở ĐÚNG bệnh nhân này.')) return;
    dangChay = true; dung = false; render();
    let loi = 0;
    try {
      for (const d of dsDich) {
        try { if (!(await dayDich(d, bn))) loi++; } catch (e) {
          loi++;
          log('✖ ' + d.ten + ': ' + (e.message || e), '#c62828');
          if (dung || /SAI BỆNH NHÂN/.test(e.message || '')) break;
        }
      }
      if (dung) log('⏹ Đã dừng.', '#e65100');
      else if (loi) log('⚠ Xong nhưng có lỗi ở ' + loi + ' đích – xem các dòng đỏ ở trên.', '#e65100');
      else log('✔ Xong. Kiểm tra lại trên HIS rồi bấm Lưu.', '#2e7d32');
    } finally { dangChay = false; dung = false; render(); }
  }
  async function docTuTrang() {
    const n = cfg.nguon || {};
    const keys = Object.keys(n).filter((k) => n[k]);
    if (!keys.length) { alert('Chưa gán ô nguồn nào. Vào Cài đặt → Nguồn (trang chủ HIS) để gán bằng 🎯.'); return; }
    const info = {}, values = {}, thieu = [];
    for (const k of keys) {
      const el = timPT(n[k], false);
      if (!el) { thieu.push(k); continue; }
      const v = docGiaTri(el);
      if (!v) continue;
      if (INFO.some((x) => x.key === k)) info[k] = v; else values[k] = v;
    }
    let bn = (info.maBN && Object.values(db).find((x) => x.info.maBN === info.maBN)) || (info.maBA && Object.values(db).find((x) => x.info.maBA === info.maBA));
    if (!bn) bn = (info.maBN || info.hoTen) ? taoBN() : db[curId] || taoBN();
    Object.assign(bn.info, info); Object.assign(bn.values, values);
    bn.capNhat = Date.now(); curId = bn.id; ghi(K.cur, curId); luuDb();
    ui.tab = 'nhap'; render();
    toast('Đã đọc ' + (Object.keys(info).length + Object.keys(values).length) + ' ô' + (thieu.length ? ' – không thấy ' + thieu.length + ' ô (trang đang mở không có?)' : ''));
  }

  /* =====================================================================
   * BỆNH NHÂN
   * ===================================================================== */
  function taoBN() {
    const id = 'bn' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    db[id] = { id, info: { ngayVao: ngayVN() }, values: {}, capNhat: Date.now(), giaoBan: true, daDay: {} };
    return db[id];
  }
  const tenBN = (bn) => [bn.info.giuong, bn.info.hoTen || '(chưa có tên)', bn.info.maBN && '(' + bn.info.maBN + ')'].filter(Boolean).join(' – ');
  const dsBN = () => Object.values(db).sort((a, b) => (b.capNhat || 0) - (a.capNhat || 0));
  const theoGiuong = (a, b) => String(a.info.giuong || '').localeCompare(String(b.info.giuong || ''), 'vi', { numeric: true });

  /* =====================================================================
   * BÁO CÁO GIAO BAN – POWERPOINT
   * ===================================================================== */
  const CENSUS = [
    ['cu', 'BN cũ'], ['vao', 'Vào viện'], ['chuyenDen', 'Chuyển đến'], ['ra', 'Ra viện'],
    ['chuyenKhoa', 'Chuyển khoa'], ['chuyenVien', 'Chuyển viện'], ['tuVong', 'Tử vong / nặng xin về'], ['hienCo', 'Hiện có'],
    ['nang', 'BN nặng'], ['ptTt', 'Phẫu thuật / Thủ thuật'],
  ];
  const docGB = (ngay) => Object.assign({ ngay, so: {}, nguoiBC: '', bsTruc: '', dieuDuongTruc: '', kienNghi: '' }, (doc(K.gb, {}) || {})[ngay] || {});
  const luuGB = (g) => { const all = doc(K.gb, {}) || {}; all[g.ngay] = g; const ks = Object.keys(all).sort(); while (ks.length > 60) delete all[ks.shift()]; ghi(K.gb, all); };
  const tinhHienCo = (so) => {
    const n = (k) => parseInt(so[k], 10) || 0;
    if (!['cu', 'vao', 'chuyenDen', 'ra', 'chuyenKhoa', 'chuyenVien', 'tuVong'].some((k) => so[k] !== undefined && so[k] !== '')) return '';
    return String(n('cu') + n('vao') + n('chuyenDen') - n('ra') - n('chuyenKhoa') - n('chuyenVien') - n('tuVong'));
  };
  const laMoiVao = (bn, ngayIso) => {
    const m = String(bn.info.ngayVao || '').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (!m) return false;
    const d = new Date(+m[3], +m[2] - 1, +m[1]), r = new Date(ngayIso + 'T00:00:00');
    const lech = (r - d) / 864e5; return lech >= 0 && lech <= 1;
  };
  const laNang = (bn) => /nang/.test(boDau(bn.values.tinhTrang));
  function sapXepGB(ds, ngayIso) {
    const hang = (b) => (laMoiVao(b, ngayIso) ? 0 : laNang(b) ? 1 : 2);
    return ds.slice().sort((a, b) => hang(a) - hang(b) || theoGiuong(a, b));
  }

  function xuatPPT(g) {
    const PPT = (typeof PptxGenJS !== 'undefined' && PptxGenJS) || UW.PptxGenJS || window.PptxGenJS;
    if (!PPT) { alert('Chưa tải được thư viện PowerPoint (pptxgenjs). Kiểm tra mạng / dòng @require rồi tải lại trang.'); return; }
    const khoa = cfg.baoCao.khoa || 'Khoa ………';
    const ngayD = new Date(g.ngay + 'T00:00:00');
    const FONT = 'Arial', XANH = '0B5394', XAM = '595959';
    const pptx = new PPT();
    pptx.layout = 'LAYOUT_WIDE';      // 13.33 x 7.5 in
    pptx.author = g.nguoiBC || 'Nội Trú – Nhập Một Lần';
    pptx.title = 'Giao ban ' + khoa + ' ' + ngayVN(ngayD);
    pptx.defineSlideMaster({
      title: 'NT',
      background: { color: 'FFFFFF' },
      objects: [
        { rect: { x: 0, y: 0, w: 13.333, h: 0.85, fill: { color: XANH } } },
        { line: { x: 0.4, y: 7.0, w: 12.53, h: 0, line: { color: 'BFBFBF', width: 0.75 } } },
        { text: { text: khoa + '  •  Giao ban ngày ' + ngayVN(ngayD), options: { x: 0.4, y: 7.03, w: 10, h: 0.35, fontFace: FONT, fontSize: 11, color: XAM } } },
      ],
      slideNumber: { x: 12.3, y: 7.03, w: 0.7, h: 0.35, fontFace: FONT, fontSize: 11, color: XAM, align: 'right' },
    });
    const tieuDe = (s, t) => s.addText(t, { x: 0.4, y: 0.1, w: 12.5, h: 0.65, fontFace: FONT, fontSize: 24, bold: true, color: 'FFFFFF', valign: 'middle', fit: 'shrink' });

    // 1. Trang bìa
    const bia = pptx.addSlide();
    bia.background = { color: XANH };
    bia.addText('BÁO CÁO GIAO BAN', { x: 0.6, y: 1.9, w: 12.1, h: 1.1, fontFace: FONT, fontSize: 44, bold: true, color: 'FFFFFF', align: 'center' });
    bia.addText(khoa.toUpperCase(), { x: 0.6, y: 3.0, w: 12.1, h: 0.8, fontFace: FONT, fontSize: 30, color: 'FFFFFF', align: 'center' });
    const thu = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'][ngayD.getDay()];
    bia.addText(thu + ', ngày ' + ngayVN(ngayD), { x: 0.6, y: 3.9, w: 12.1, h: 0.6, fontFace: FONT, fontSize: 22, color: 'DDEBF7', align: 'center' });
    const truc = [g.bsTruc && 'Bác sĩ trực: ' + g.bsTruc, g.dieuDuongTruc && 'Điều dưỡng trực: ' + g.dieuDuongTruc, g.nguoiBC && 'Người báo cáo: ' + g.nguoiBC].filter(Boolean);
    if (truc.length) bia.addText(truc.join('\n'), { x: 0.6, y: 5.0, w: 12.1, h: 1.4, fontFace: FONT, fontSize: 18, color: 'FFFFFF', align: 'center' });

    // 2. Số liệu khoa
    const so = Object.assign({}, g.so); if (so.hienCo === undefined || so.hienCo === '') so.hienCo = tinhHienCo(so);
    const s2 = pptx.addSlide({ masterName: 'NT' }); tieuDe(s2, 'TÌNH HÌNH BỆNH NHÂN TRONG 24 GIỜ');
    const o = CENSUS.map(([k, l]) => ({ l, v: so[k] === undefined || so[k] === '' ? '–' : String(so[k]), k }));
    o.forEach((c, i) => {
      const col = i % 5, row = Math.floor(i / 5);
      const x = 0.55 + col * 2.5, y = 1.3 + row * 2.45, nhan = c.k === 'hienCo' || c.k === 'nang';
      s2.addShape(pptx.ShapeType.roundRect, { x, y, w: 2.25, h: 2.1, rectRadius: 0.12, fill: { color: c.k === 'nang' ? 'FDECEA' : nhan ? 'DDEBF7' : 'F2F2F2' }, line: { color: c.k === 'nang' ? 'E06666' : nhan ? XANH : 'D9D9D9', width: 1 } });
      s2.addText(c.v, { x, y: y + 0.2, w: 2.25, h: 1.1, fontFace: FONT, fontSize: 44, bold: true, align: 'center', color: c.k === 'nang' ? 'C00000' : XANH });
      s2.addText(c.l, { x: x + 0.1, y: y + 1.3, w: 2.05, h: 0.65, fontFace: FONT, fontSize: 15, align: 'center', color: '404040', fit: 'shrink' });
    });

    // 3. Danh sách BN
    const ds = sapXepGB(Object.values(db).filter((b) => b.giaoBan), g.ngay);
    if (ds.length) {
      const dong = ds.map((b, i) => {
        const nhan = laMoiVao(b, g.ngay) ? 'Mới vào' : '';
        const tt = b.values.tinhTrang || '';
        const mauTT = laNang(b) ? 'C00000' : '000000';
        return [String(i + 1), b.info.giuong || '', b.info.hoTen || '', b.info.tuoi || '', [b.values.chanDoan, b.values.maICD && '(' + b.values.maICD + ')'].filter(Boolean).join(' '), { text: [tt, nhan].filter(Boolean).join(' • '), options: { color: mauTT, bold: laNang(b) } }]
          .map((c) => (typeof c === 'string' ? { text: c } : c));
      });
      const head = ['STT', 'Giường', 'Họ tên', 'Tuổi', 'Chẩn đoán', 'Tình trạng'].map((t) => ({ text: t, options: { bold: true, color: 'FFFFFF', fill: { color: XANH } } }));
      const MOI = 12;
      for (let p = 0; p < dong.length; p += MOI) {
        const s = pptx.addSlide({ masterName: 'NT' });
        tieuDe(s, 'DANH SÁCH BỆNH NHÂN BÁO CÁO' + (dong.length > MOI ? ' (' + (p / MOI + 1) + '/' + Math.ceil(dong.length / MOI) + ')' : ''));
        s.addTable([head, ...dong.slice(p, p + MOI)], { x: 0.4, y: 1.1, w: 12.53, colW: [0.7, 1.2, 2.9, 0.9, 4.73, 2.1], fontFace: FONT, fontSize: 13, border: { type: 'solid', color: 'BFBFBF', pt: 0.75 }, valign: 'middle', rowH: 0.42, autoPage: false });
      }
    }

    // 4. Mỗi BN một (hoặc vài) slide
    const sinhHieu = cfg.fields.filter((f) => f.nhom === 'Sinh hiệu');
    const truong = cfg.baoCao.truong.map((k) => cfg.fields.find((f) => f.key === k)).filter((f) => f && f.nhom !== 'Sinh hiệu');
    for (const b of ds) {
      const sh = sinhHieu.filter((f) => b.values[f.key]);
      const muc = truong.filter((f) => b.values[f.key]).map((f) => ({ l: f.label, v: String(b.values[f.key]) }));
      const tieu = [b.info.giuong, (b.info.hoTen || '').toUpperCase(), b.info.tuoi && b.info.tuoi + (/^\d{4}$/.test(b.info.tuoi) ? '' : ' tuổi'), b.info.gioiTinh].filter(Boolean).join('  –  ');
      const phu = [b.info.maBN && 'Mã BN: ' + b.info.maBN, b.info.ngayVao && 'Vào viện: ' + b.info.ngayVao, laMoiVao(b, g.ngay) && 'BN MỚI VÀO', b.values.tinhTrang && 'Tình trạng: ' + b.values.tinhTrang].filter(Boolean).join('     ');
      // chia trang theo số ký tự
      const trang = [[]]; let dem = 0; const NGAN = sh.length ? 1100 : 1500;
      for (const m of muc) { const n = m.l.length + m.v.length + 60; if (dem + n > NGAN && trang[trang.length - 1].length) { trang.push([]); dem = 0; } trang[trang.length - 1].push(m); dem += n; }
      trang.forEach((tp, pi) => {
        const s = pptx.addSlide({ masterName: 'NT' });
        tieuDe(s, tieu + (trang.length > 1 ? '  (' + (pi + 1) + '/' + trang.length + ')' : ''));
        s.addText(phu, { x: 0.4, y: 0.95, w: 12.5, h: 0.4, fontFace: FONT, fontSize: 14, color: laNang(b) ? 'C00000' : XAM, bold: laNang(b) });
        let xT = 0.4, wT = 12.53;
        if (sh.length && pi === 0) {
          s.addShape(pptx.ShapeType.roundRect, { x: 0.4, y: 1.45, w: 3.0, h: 5.35, rectRadius: 0.1, fill: { color: 'F3F8FC' }, line: { color: 'BDD7EE', width: 1 } });
          s.addText([{ text: 'SINH HIỆU', options: { bold: true, color: XANH, fontSize: 15, breakLine: true } }]
            .concat(sh.map((f) => ({ text: f.label.replace(/\s*\(.*\)/, '') + ': ', options: { color: XAM, fontSize: 14 } })).flatMap((t, i) => [t, { text: String(b.values[sh[i].key]) + (sh[i].label.match(/\((.*)\)/) ? ' ' + sh[i].label.match(/\((.*)\)/)[1] : ''), options: { bold: true, color: '000000', fontSize: 15, breakLine: true } }])),
          { x: 0.55, y: 1.55, w: 2.75, h: 5.15, fontFace: FONT, valign: 'top', paraSpaceAfter: 6 });
          xT = 3.6; wT = 9.33;
        }
        const tong = tp.reduce((a, m) => a + m.l.length + m.v.length, 0);
        const co = tong < 500 ? 18 : tong < 800 ? 16 : tong < 1100 ? 14 : 13;
        const runs = [];
        tp.forEach((m) => {
          runs.push({ text: m.l + ': ', options: { bold: true, color: XANH, fontSize: co } });
          const dongs = m.v.split(/\n+/);
          dongs.forEach((dg, j) => runs.push({ text: dg, options: { color: '000000', fontSize: co, breakLine: j === dongs.length - 1 ? true : true } }));
        });
        if (!runs.length) runs.push({ text: '(Chưa có nội dung – chọn các trường ở thẻ Giao ban)', options: { color: '999999', italic: true, fontSize: 16 } });
        s.addText(runs, { x: xT, y: 1.45, w: wT, h: 5.4, fontFace: FONT, valign: 'top', paraSpaceAfter: 8, fit: 'shrink' });
      });
    }

    // 5. Kiến nghị
    if (String(g.kienNghi || '').trim()) {
      const s = pptx.addSlide({ masterName: 'NT' }); tieuDe(s, 'TỒN TẠI – KIẾN NGHỊ');
      s.addText(g.kienNghi.split(/\n+/).filter(Boolean).map((t) => ({ text: t, options: { bullet: true, breakLine: true } })), { x: 0.6, y: 1.3, w: 12.1, h: 5.5, fontFace: FONT, fontSize: 20, valign: 'top', paraSpaceAfter: 10, fit: 'shrink' });
    }
    const ten = 'GiaoBan_' + (boDau(khoa).replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'khoa') + '_' + g.ngay + '.pptx';
    return pptx.writeFile({ fileName: ten }).then(() => { toast('Đã xuất ' + ten); return ten; });
  }

  /* =====================================================================
   * GIAO DIỆN
   * ===================================================================== */
  const CSS = `
#nt1l-root{position:fixed;z-index:2147483000;font:13px/1.35 Arial,Helvetica,sans-serif;color:#222}
#nt1l-root *{box-sizing:border-box;font-family:inherit}
#nt1l-btn{background:#0b5394;color:#fff;border:2px solid #fff;border-radius:18px;padding:6px 12px;font-weight:bold;cursor:pointer;box-shadow:0 2px 8px #0005;user-select:none;white-space:nowrap}
#nt1l-panel{position:absolute;top:40px;width:600px;max-width:96vw;max-height:80vh;display:flex;flex-direction:column;background:#fff;border:1px solid #9fb6cd;border-radius:8px;box-shadow:0 6px 24px #0006;overflow:hidden}
#nt1l-panel.an{display:none}
.nt-head{display:flex;align-items:center;gap:4px;background:#0b5394;color:#fff;padding:4px 6px}
.nt-head b{flex:1}
.nt-tabs{display:flex;gap:2px;background:#dfe9f3;padding:4px 4px 0}
.nt-tabs button{border:1px solid #9fb6cd;border-bottom:none;background:#eef3f8;border-radius:6px 6px 0 0;padding:5px 10px;cursor:pointer}
.nt-tabs button.on{background:#fff;font-weight:bold;color:#0b5394}
.nt-body{overflow:auto;padding:8px;flex:1}
.nt-body h4{margin:10px 0 4px;color:#0b5394;font-size:13px;border-bottom:1px solid #dfe9f3}
.nt-grid{display:grid;grid-template-columns:150px 1fr;gap:3px 6px;align-items:center}
.nt-grid label{color:#444}
#nt1l-root input[type=text],#nt1l-root input[type=number],#nt1l-root input[type=date],#nt1l-root select,#nt1l-root textarea{width:100%;border:1px solid #b7c4d1;border-radius:4px;padding:3px 5px;font-size:13px;background:#fff;color:#222}
#nt1l-root textarea{min-height:46px;resize:vertical}
#nt1l-root button{font-size:12px}
.nt-bar{display:flex;flex-wrap:wrap;gap:4px;margin:6px 0;align-items:center}
.nt-b{border:1px solid #9fb6cd;background:#f4f8fb;border-radius:4px;padding:4px 8px;cursor:pointer}
.nt-b:hover{background:#e3edf6}
.nt-b.chinh{background:#0b5394;color:#fff;border-color:#0b5394}
.nt-b.do{color:#c62828}
.nt-b:disabled{opacity:.5;cursor:default}
.nt-row{display:flex;gap:4px;align-items:center;padding:2px 0;border-bottom:1px dotted #e3e3e3}
.nt-row .nt-lb{width:150px;flex:none;color:#444}
.nt-sel{flex:1;font:11px monospace;color:#555;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;background:#f7f7f7;padding:2px 4px;border-radius:3px}
.nt-sel.chua{color:#e65100;font-family:Arial}
.nt-i{border:1px solid #ccc;background:#fff;border-radius:3px;padding:1px 5px;cursor:pointer}
.nt-card{border:1px solid #dfe9f3;border-radius:6px;padding:6px;margin:6px 0;background:#fbfdff}
.nt-mut{color:#777;font-size:12px}
#nt1l-log{height:170px;overflow:auto;background:#1e1e1e;color:#ddd;font:12px monospace;padding:4px;border-radius:4px}
#nt1l-banner{position:fixed;left:50%;top:6px;transform:translateX(-50%);z-index:2147483001;background:#fff3e0;border:2px solid #e65100;border-radius:8px;padding:6px 10px;font:13px Arial;box-shadow:0 4px 16px #0005;display:flex;gap:6px;align-items:center;max-width:90vw}
#nt1l-banner button{border:1px solid #e65100;background:#fff;border-radius:4px;padding:3px 8px;cursor:pointer}
#nt1l-toast{position:fixed;right:16px;bottom:16px;z-index:2147483002;background:#323232;color:#fff;padding:8px 12px;border-radius:6px;font:13px Arial;box-shadow:0 2px 8px #0006}
`;
  const ui = { mo: false, tab: 'nhap', caiDat: 'nguon', gbNgay: isoNgay() };
  let root, panel, body;

  function toast(s) {
    const t = h('div', { id: 'nt1l-toast' }, s);
    const cu = document.getElementById('nt1l-toast'); if (cu) cu.remove();
    document.body.append(t); setTimeout(() => t.remove(), 3500);
  }
  function anPanel(an) { if (root) root.style.display = an ? 'none' : ''; }
  function taiFile(ten, noiDung, mime = 'application/json') {
    const a = h('a', { href: URL.createObjectURL(new Blob([noiDung], { type: mime })), download: ten });
    document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  function moFile(cb) {
    const i = h('input', { type: 'file', accept: '.json,application/json', style: 'display:none' });
    i.addEventListener('change', () => { const f = i.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { try { cb(JSON.parse(r.result)); } catch (e) { alert('File không hợp lệ: ' + e.message); } }; r.readAsText(f); i.remove(); });
    document.body.append(i); i.click();
  }
  const nut = (t, f, cls, ex) => h('button', Object.assign({ class: 'nt-b ' + (cls || ''), onclick: f }, ex || {}), t);

  function dung_giaoDien() {
    document.head.append(h('style', {}, CSS));
    const pos = doc(K.pos, { right: 18, top: 120 });
    root = h('div', { id: 'nt1l-root', style: 'top:' + pos.top + 'px;' + (pos.left != null ? 'left:' + pos.left + 'px' : 'right:' + pos.right + 'px') });
    const btn = h('div', { id: 'nt1l-btn', title: 'Nội Trú – Nhập Một Lần ' + VER + ' (kéo để dời chỗ)' }, '📝 Nhập 1 lần');
    panel = h('div', { id: 'nt1l-panel', class: 'an' });
    root.append(btn, panel); document.body.append(root);
    // kéo thả
    let keo = null;
    btn.addEventListener('mousedown', (e) => { keo = { x: e.clientX, y: e.clientY, r: root.getBoundingClientRect(), dd: false }; e.preventDefault(); });
    document.addEventListener('mousemove', (e) => {
      if (!keo) return;
      const dx = e.clientX - keo.x, dy = e.clientY - keo.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) keo.dd = true;
      if (keo.dd) { root.style.left = Math.max(0, Math.min(innerWidth - 60, keo.r.left + dx)) + 'px'; root.style.right = ''; root.style.top = Math.max(0, Math.min(innerHeight - 30, keo.r.top + dy)) + 'px'; }
    });
    document.addEventListener('mouseup', () => {
      if (!keo) return;
      if (keo.dd) { const r = root.getBoundingClientRect(); ghi(K.pos, { left: Math.round(r.left), top: Math.round(r.top) }); }
      else { ui.mo = !ui.mo; render(); }
      keo = null;
    });
    render();
  }

  function render() {
    if (!panel) return;
    panel.classList.toggle('an', !ui.mo);
    if (!ui.mo) return;
    // đặt panel về phía còn chỗ
    const r = root.getBoundingClientRect();
    panel.style.left = r.left > innerWidth / 2 ? 'auto' : '0'; panel.style.right = r.left > innerWidth / 2 ? '0' : 'auto';
    const cuon = body ? body.scrollTop : 0;
    panel.innerHTML = '';
    const tabs = [['nhap', '✏ Nhập liệu'], ['day', '▶ Đẩy vào HIS'], ['gb', '📊 Giao ban'], ['cd', '⚙ Cài đặt']];
    panel.append(
      h('div', { class: 'nt-head' }, h('b', {}, '📝 Nội Trú – Nhập Một Lần'), h('span', { class: 'nt-mut', style: 'color:#cfe2f3' }, 'v' + VER), h('button', { class: 'nt-i', onclick: () => { ui.mo = false; render(); } }, '✕')),
      h('div', { class: 'nt-tabs' }, tabs.map(([k, t]) => h('button', { class: ui.tab === k ? 'on' : '', onclick: () => { ui.tab = k; body = null; render(); } }, t))),
    );
    const daCuon = body && body.dataset.tab === ui.tab;
    body = h('div', { class: 'nt-body' }); body.dataset.tab = ui.tab;
    panel.append(body);
    ({ nhap: veNhap, day: veDay, gb: veGB, cd: veCaiDat })[ui.tab]();
    if (daCuon) body.scrollTop = cuon;
  }

  function oNhap(f, obj, onDoi) {
    const v = obj[f.key] == null ? '' : obj[f.key];
    const cb = (e) => { obj[f.key] = e.target.value; onDoi && onDoi(); };
    if (f.type === 'textarea') return h('textarea', { value: v, placeholder: f.goiY || '', oninput: cb, rows: 2 });
    if (f.type === 'select') return h('select', { onchange: cb }, h('option', { value: '' }, '—'), (f.options || []).map((o) => h('option', { value: o, selected: o === v }, o)));
    return h('input', { type: 'text', value: v, placeholder: f.goiY || '', oninput: cb });
  }

  /* ---------- Thẻ 1: Nhập liệu ---------- */
  function veNhap() {
    const ds = dsBN();
    let bn = db[curId];
    const doi = () => { if (bn) { bn.capNhat = Date.now(); luuDbTre(); } };
    body.append(h('div', { class: 'nt-bar' },
      h('select', { style: 'flex:1;width:auto', onchange: (e) => { curId = e.target.value; ghi(K.cur, curId); render(); } },
        h('option', { value: '' }, ds.length ? '— chọn bệnh nhân (' + ds.length + ') —' : '— chưa có bệnh nhân —'),
        ds.map((b) => h('option', { value: b.id, selected: b.id === curId }, tenBN(b)))),
      nut('＋ BN mới', () => { const b = taoBN(); curId = b.id; ghi(K.cur, curId); luuDb(); render(); }),
      nut('📥 Đọc từ trang HIS', docTuTrang, '', { title: 'Đọc các ô đã gán ở Cài đặt → Nguồn trên trang HIS đang mở' }),
    ));
    if (!bn) { body.append(h('p', { class: 'nt-mut' }, 'Bấm "＋ BN mới" để nhập tay, hoặc "📥 Đọc từ trang HIS" để lấy dữ liệu từ trang chủ HIS.')); return; }
    body.append(h('h4', {}, 'Hành chính'), h('div', { class: 'nt-grid' }, INFO.map((f) => [h('label', {}, f.label), oNhap(f, bn.info, doi)])));
    const nhom = [];
    for (const f of cfg.fields) { let g = nhom.find((x) => x.ten === (f.nhom || 'Khác')); if (!g) nhom.push(g = { ten: f.nhom || 'Khác', ds: [] }); g.ds.push(f); }
    for (const g of nhom) {
      body.append(h('h4', {}, g.ten));
      if (g.ten === 'Sinh hiệu') body.append(h('div', { style: 'display:grid;grid-template-columns:repeat(4,1fr);gap:4px' }, g.ds.map((f) => h('label', { style: 'font-size:12px;color:#444' }, f.label, oNhap(f, bn.values, doi)))));
      else body.append(h('div', { class: 'nt-grid' }, g.ds.map((f) => [h('label', {}, f.label), oNhap(f, bn.values, doi)])));
    }
    body.append(h('div', { class: 'nt-bar', style: 'margin-top:10px' },
      nut('💾 Lưu', () => { bn.capNhat = Date.now(); luuDb(); toast('Đã lưu ' + tenBN(bn)); render(); }, 'chinh'),
      nut('▶ Sang Đẩy vào HIS', () => { bn.capNhat = Date.now(); luuDb(); ui.tab = 'day'; render(); }),
      h('label', {}, h('input', { type: 'checkbox', checked: bn.giaoBan !== false, onchange: (e) => { bn.giaoBan = e.target.checked; luuDb(); } }), ' Đưa vào giao ban'),
      h('span', { style: 'flex:1' }),
      nut('🗑 Xoá BN', () => { if (confirm('Xoá dữ liệu của ' + tenBN(bn) + '?')) { delete db[bn.id]; curId = ''; ghi(K.cur, ''); luuDb(); render(); } }, 'do'),
    ), h('div', { class: 'nt-mut' }, 'Tự lưu khi gõ. Cập nhật: ' + thoiGian(bn.capNhat)));
  }

  /* ---------- Thẻ 2: Đẩy ---------- */
  function veDay() {
    const bn = db[curId];
    body.append(h('div', { class: 'nt-card' }, bn ? ['Bệnh nhân: ', h('b', {}, tenBN(bn))] : h('span', { style: 'color:#c62828' }, 'Chưa chọn bệnh nhân – sang thẻ Nhập liệu.')));
    for (const d of cfg.dich) {
      const chuaCD = !d.map.some((m) => m.sel);
      body.append(h('div', { class: 'nt-card' },
        h('div', { class: 'nt-bar', style: 'margin:0' },
          h('label', { style: 'flex:1' }, h('input', { type: 'checkbox', checked: d.chon, onchange: (e) => { d.chon = e.target.checked; luuCfg(); } }), ' ', h('b', {}, d.ten)),
          nut('▶ Đẩy', () => dayNhieu([d]), '', { disabled: dangChay || !bn || chuaCD })),
        h('div', { class: 'nt-mut' }, chuaCD ? '⚠ Chưa gán ô nào – vào Cài đặt → ' + d.ten
          : d.buocMo.length + ' bước mở tab • ' + d.map.filter((m) => m.sel).length + ' ô • ' + (d.kiemTra.some((k) => k.sel) ? 'có kiểm tra BN' : 'không kiểm tra BN') + ' • ' + (d.chaySau ? 'tự bấm ' + d.buocSau.length + ' bước sau' : 'không tự lưu')
            + (bn && bn.daDay && bn.daDay[d.id] ? ' • đã đẩy ' + thoiGian(bn.daDay[d.id]) : '')),
      ));
    }
    body.append(h('div', { class: 'nt-bar' },
      nut('▶▶ Đẩy các đích đã chọn', () => dayNhieu(cfg.dich.filter((d) => d.chon && d.map.some((m) => m.sel))), 'chinh', { disabled: dangChay || !bn }),
      nut('⏹ Dừng', () => { dung = true; log('… đang dừng'); }, 'do', { disabled: !dangChay }),
      nut('Xoá log', () => { nhatKy = []; render(); }),
    ));
    const lg = h('div', { id: 'nt1l-log' }, nhatKy.map((x) => h('div', { style: x.mau ? 'color:' + x.mau : '' }, x.s)));
    body.append(lg); setTimeout(() => { lg.scrollTop = lg.scrollHeight; }, 0);
  }

  /* ---------- Thẻ 3: Giao ban ---------- */
  function veGB() {
    const g = docGB(ui.gbNgay);
    const luu = () => luuGB(g);
    body.append(h('div', { class: 'nt-grid' },
      h('label', {}, 'Ngày giao ban'), h('input', { type: 'date', value: ui.gbNgay, onchange: (e) => { ui.gbNgay = e.target.value || isoNgay(); render(); } }),
      h('label', {}, 'Khoa'), h('input', { type: 'text', value: cfg.baoCao.khoa, placeholder: 'VD: Khoa Nội tổng hợp', oninput: (e) => { cfg.baoCao.khoa = e.target.value; luuCfg(); } }),
      h('label', {}, 'Bác sĩ trực'), h('input', { type: 'text', value: g.bsTruc, oninput: (e) => { g.bsTruc = e.target.value; luu(); } }),
      h('label', {}, 'Điều dưỡng trực'), h('input', { type: 'text', value: g.dieuDuongTruc, oninput: (e) => { g.dieuDuongTruc = e.target.value; luu(); } }),
      h('label', {}, 'Người báo cáo'), h('input', { type: 'text', value: g.nguoiBC, oninput: (e) => { g.nguoiBC = e.target.value; luu(); } }),
    ));
    body.append(h('h4', {}, 'Tình hình bệnh nhân 24 giờ'));
    const oHienCo = h('input', { type: 'number', value: g.so.hienCo || '', placeholder: tinhHienCo(g.so), oninput: (e) => { g.so.hienCo = e.target.value; luu(); } });
    body.append(h('div', { style: 'display:grid;grid-template-columns:repeat(5,1fr);gap:4px' }, CENSUS.map(([k, l]) => h('label', { style: 'font-size:12px;color:#444' }, l,
      k === 'hienCo' ? oHienCo : h('input', { type: 'number', min: 0, value: g.so[k] == null ? '' : g.so[k], oninput: (e) => { g.so[k] = e.target.value; luu(); oHienCo.placeholder = tinhHienCo(g.so); } })))));
    body.append(h('div', { class: 'nt-mut' }, 'Để trống "Hiện có" thì tự tính = cũ + vào + chuyển đến − ra − chuyển khoa − chuyển viện − tử vong.'));
    // danh sách BN
    const ds = sapXepGB(Object.values(db), ui.gbNgay);
    body.append(h('h4', {}, 'Bệnh nhân đưa vào báo cáo (' + ds.filter((b) => b.giaoBan).length + '/' + ds.length + ')'));
    if (!ds.length) body.append(h('div', { class: 'nt-mut' }, 'Chưa có bệnh nhân nào.'));
    body.append(h('div', { style: 'max-height:180px;overflow:auto' }, ds.map((b) => h('div', { class: 'nt-row' },
      h('input', { type: 'checkbox', checked: b.giaoBan !== false, onchange: (e) => { b.giaoBan = e.target.checked; luuDb(); render(); } }),
      h('span', { style: 'flex:1;cursor:pointer', onclick: () => { curId = b.id; ghi(K.cur, curId); ui.tab = 'nhap'; render(); }, title: 'Mở để sửa' }, tenBN(b)),
      laMoiVao(b, ui.gbNgay) && h('span', { style: 'color:#2e7d32;font-size:11px' }, 'MỚI VÀO'),
      laNang(b) && h('span', { style: 'color:#c62828;font-size:11px;font-weight:bold' }, b.values.tinhTrang),
      h('span', { class: 'nt-mut' }, thoiGian(b.capNhat)),
    ))));
    body.append(h('div', { class: 'nt-bar' },
      nut('Chọn tất', () => { ds.forEach((b) => { b.giaoBan = true; }); luuDb(); render(); }),
      nut('Bỏ chọn tất', () => { ds.forEach((b) => { b.giaoBan = false; }); luuDb(); render(); }),
      nut('Chỉ BN mới vào + nặng', () => { ds.forEach((b) => { b.giaoBan = laMoiVao(b, ui.gbNgay) || laNang(b); }); luuDb(); render(); }),
      nut('🗑 Xoá BN đã bỏ chọn', () => { const x = ds.filter((b) => !b.giaoBan); if (x.length && confirm('Xoá hẳn ' + x.length + ' bệnh nhân không đưa vào báo cáo (VD: đã ra viện)?')) { x.forEach((b) => delete db[b.id]); luuDb(); render(); } }, 'do'),
    ));
    body.append(h('h4', {}, 'Nội dung mỗi slide bệnh nhân'), h('div', { class: 'nt-mut' }, 'Sinh hiệu luôn hiện ở khung bên trái. Tick các trường muốn đưa lên slide:'));
    body.append(h('div', { style: 'display:grid;grid-template-columns:repeat(3,1fr);gap:2px' }, cfg.fields.filter((f) => f.nhom !== 'Sinh hiệu').map((f) => h('label', { style: 'font-size:12px' },
      h('input', { type: 'checkbox', checked: cfg.baoCao.truong.includes(f.key), onchange: (e) => { const t = cfg.baoCao.truong.filter((k) => k !== f.key); if (e.target.checked) { const thuTu = cfg.fields.map((x) => x.key); t.push(f.key); t.sort((a, b) => thuTu.indexOf(a) - thuTu.indexOf(b)); } cfg.baoCao.truong = t; luuCfg(); } }), ' ', f.label))));
    body.append(h('h4', {}, 'Tồn tại – kiến nghị (mỗi dòng 1 ý)'), h('textarea', { value: g.kienNghi, rows: 3, oninput: (e) => { g.kienNghi = e.target.value; luu(); } }));
    body.append(h('div', { class: 'nt-bar', style: 'margin-top:8px' },
      nut('📊 Xuất PowerPoint', () => { luu(); try { xuatPPT(g); } catch (e) { alert('Lỗi xuất PowerPoint: ' + (e.message || e)); console.error(e); } }, 'chinh'),
      nut('⬇ Sao lưu dữ liệu BN', () => taiFile('NoiTru_DuLieu_' + isoNgay() + '.json', JSON.stringify({ loai: 'nt1l-db', db, giaoBan: doc(K.gb, {}) }, null, 1))),
      nut('⬆ Nhập dữ liệu BN', () => moFile((j) => {
        if (j.loai !== 'nt1l-db') { alert('Không phải file dữ liệu của script này.'); return; }
        if (!confirm('Gộp ' + Object.keys(j.db || {}).length + ' bệnh nhân từ file vào dữ liệu hiện có?')) return;
        Object.assign(db, j.db || {}); luuDb(); if (j.giaoBan) ghi(K.gb, Object.assign(doc(K.gb, {}), j.giaoBan)); render();
      })),
    ));
  }

  /* ---------- Thẻ 4: Cài đặt ---------- */
  function hangSel(nhan, s, datSel, them) {
    return h('div', { class: 'nt-row' },
      h('span', { class: 'nt-lb' }, nhan),
      h('span', { class: 'nt-sel' + (s ? '' : ' chua'), title: s ? JSON.stringify(s) : '' }, s ? moTaNgan(s) : '— chưa gán —'),
      them || '',
      h('button', { class: 'nt-i', title: 'Bấm rồi chọn ô trên HIS', onclick: async () => { const r = await chonPhanTu('Bấm vào ô "' + nhan + '" trên HIS'); if (r) { datSel(r); luuCfg(); render(); } } }, '🎯'),
      s && h('button', { class: 'nt-i', title: 'Tìm thử trên trang đang mở', onclick: () => { const e = timPT(s, false); if (e) nhay(e); else toast('Không thấy trên trang đang mở (có thể tab chưa mở).'); } }, '👁'),
      s && h('button', { class: 'nt-i', title: 'Bỏ gán', onclick: () => { datSel(null); luuCfg(); render(); } }, '✖'),
    );
  }
  const tatCaTruong = () => INFO.concat(cfg.fields);
  function veBuoc(d, ten, nhan) {
    const ds = d[ten];
    const box = h('div', { class: 'nt-card' }, h('b', {}, nhan + ' (' + ds.length + ')'));
    ds.forEach((b, i) => box.append(h('div', { class: 'nt-row' },
      h('span', { style: 'width:22px;color:#888' }, i + 1 + '.'),
      h('span', { style: 'width:22px' }, b.loai === 'cho' ? '⏳' : b.loai === 'nghi' ? '💤' : '🖱'),
      h('span', { class: 'nt-sel', title: JSON.stringify(b) }, b.loai === 'nghi' ? 'nghỉ' : (b.loai === 'cho' ? 'chờ hiện: ' : 'bấm: ') + moTaNgan(b)),
      h('input', { type: 'number', title: b.loai === 'bam' ? 'chờ sau khi bấm (ms)' : b.loai === 'cho' ? 'chờ tối đa (ms)' : 'nghỉ (ms)', value: b.ms || (b.loai === 'bam' ? 700 : b.loai === 'cho' ? 15000 : 1000), style: 'width:70px', onchange: (e) => { b.ms = +e.target.value; luuCfg(); } }),
      b.loai !== 'nghi' && h('button', { class: 'nt-i', title: 'Tìm thử', onclick: () => { const e = timPT(b); if (e) nhay(e); else toast('Không thấy (bước trước chưa chạy?)'); } }, '👁'),
      h('button', { class: 'nt-i', disabled: i === 0, onclick: () => { ds.splice(i - 1, 0, ds.splice(i, 1)[0]); luuCfg(); render(); } }, '▲'),
      h('button', { class: 'nt-i', onclick: () => { ds.splice(i, 1); luuCfg(); render(); } }, '✖'),
    )));
    box.append(h('div', { class: 'nt-bar' },
      nut('⏺ Ghi bước bấm', async () => { const r = await ghiBuoc(d.ten); if (r && r.length) { ds.push(...r); luuCfg(); } render(); }),
      nut('＋ Chờ 1 phần tử hiện', async () => { const r = await chonPhanTu('Bấm vào phần tử cần CHỜ hiện ra', (e) => e); if (r) { ds.push(Object.assign({ loai: 'cho', ms: 15000 }, r)); luuCfg(); render(); } }),
      nut('＋ Nghỉ 1 giây', () => { ds.push({ loai: 'nghi', ms: 1000 }); luuCfg(); render(); }),
      nut('▶ Chạy thử', async () => { dung = false; try { await chayDanhSach(ds); toast('Chạy xong ' + ds.length + ' bước'); } catch (e) { alert(e.message || e); } }, '', { disabled: !ds.length }),
      ds.length && nut('Xoá hết', () => { if (confirm('Xoá hết ' + ds.length + ' bước?')) { ds.length = 0; luuCfg(); render(); } }, 'do'),
    ));
    return box;
  }
  function veDichCD(d) {
    body.append(h('div', { class: 'nt-grid' }, h('label', {}, 'Tên đích'), h('input', { type: 'text', value: d.ten, onchange: (e) => { d.ten = e.target.value; luuCfg(); render(); } })));
    body.append(h('div', { class: 'nt-mut', style: 'margin:4px 0' }, 'Trình tự: ① bấm ⏺ rồi bấm lần lượt các tab / nút trên HIS để mở tới chỗ nhập (tab ẩn, popup…) → ⏹. ② Khi chỗ nhập đang mở, bấm 🎯 ở từng dòng rồi bấm vào ô tương ứng trên HIS. ③ (Tuỳ chọn) gán ô hiện Mã BN / Họ tên để script kiểm tra đúng bệnh nhân trước khi điền.'));
    body.append(veBuoc(d, 'buocMo', '① Bước mở tab / popup'));
    // ánh xạ
    const box = h('div', { class: 'nt-card' }, h('b', {}, '② Ô cần điền (' + d.map.filter((m) => m.sel).length + ')'));
    const tr = tatCaTruong();
    d.map.forEach((m, i) => {
      const k = (String(m.tpl).match(/^\{(\w+)\}$/) || [])[1];
      const laMau = !!m.mau || !k || !tr.some((f) => f.key === k);
      const chon = h('select', { style: 'width:150px;flex:none', onchange: (e) => { m.mau = e.target.value === '__tpl'; if (!m.mau) m.tpl = '{' + e.target.value + '}'; luuCfg(); render(); } },
        tr.map((f) => h('option', { value: f.key, selected: !laMau && f.key === k }, f.label)), h('option', { value: '__tpl', selected: laMau }, '✎ Mẫu tuỳ ý…'));
      const cach = h('select', { style: 'width:78px;flex:none', title: 'Gán: đặt thẳng giá trị. Gõ: gõ từng ký tự (ô có gợi ý). Gõ+Enter: gõ rồi Enter (VD ô mã ICD).', onchange: (e) => { m.cach = e.target.value; luuCfg(); } },
        [['gan', 'Gán'], ['go', 'Gõ'], ['goEnter', 'Gõ+Enter']].map(([v, t]) => h('option', { value: v, selected: (m.cach || 'gan') === v }, t)));
      const row = hangSel('', m.sel, (s) => { m.sel = s; }, [cach, h('button', { class: 'nt-i', title: 'Xoá dòng', onclick: () => { d.map.splice(i, 1); luuCfg(); render(); } }, '🗑')]);
      row.querySelector('.nt-lb').replaceWith(chon);
      box.append(row);
      if (laMau) box.append(h('div', { style: 'padding:0 0 4px 30px' }, h('input', { type: 'text', value: m.tpl, placeholder: 'VD: {huyetAp|0}  hoặc  {chanDoan} ({maICD})  hoặc  {homNay}', onchange: (e) => { m.tpl = e.target.value; luuCfg(); } })));
    });
    box.append(h('div', { class: 'nt-bar' },
      nut('＋ Thêm 1 ô', () => { d.map.push({ tpl: '{' + (cfg.fields[0] || INFO[0]).key + '}', sel: null, cach: 'gan' }); luuCfg(); render(); }),
      nut('＋ Thêm tất cả trường', () => { const co = new Set(d.map.map((m) => m.tpl)); cfg.fields.forEach((f) => { if (!co.has('{' + f.key + '}')) d.map.push({ tpl: '{' + f.key + '}', sel: null, cach: 'gan' }); }); luuCfg(); render(); }, '', { title: 'Thêm mỗi trường 1 dòng, rồi bấm 🎯 những dòng cần dùng (dòng chưa gán sẽ bỏ qua)' }),
      nut('▶ Điền thử BN đang chọn', async () => { const bn = db[curId]; if (!bn) { alert('Chưa chọn bệnh nhân'); return; } dung = false; const dd = Object.assign({}, d, { buocMo: [], buocSau: [], chaySau: false, kiemTra: [] }); try { await dayDich(dd, bn); toast('Điền thử xong – xem nhật ký ở thẻ Đẩy'); } catch (e) { alert(e.message || e); } }),
    ), h('div', { class: 'nt-mut' }, 'Mẫu: {tenTruong}; {huyetAp|0} = số trước dấu "/", {huyetAp|1} = số sau; {homNay} = ngày hôm nay, {gio} = giờ:phút. Dòng chưa gán 🎯 hoặc giá trị trống sẽ bỏ qua.'));
    body.append(box);
    // kiểm tra BN
    const kt = h('div', { class: 'nt-card' }, h('b', {}, '③ Kiểm tra đúng bệnh nhân trước khi điền'));
    d.kiemTra.forEach((x, i) => {
      const chon = h('select', { style: 'width:150px;flex:none', onchange: (e) => { x.key = e.target.value; luuCfg(); } }, INFO.filter((f) => /maBN|maBA|hoTen/.test(f.key)).map((f) => h('option', { value: f.key, selected: f.key === x.key }, f.label)));
      const row = hangSel('', x.sel, (s) => { x.sel = s; }, h('button', { class: 'nt-i', onclick: () => { d.kiemTra.splice(i, 1); luuCfg(); render(); } }, '🗑'));
      row.querySelector('.nt-lb').replaceWith(chon); kt.append(row);
    });
    kt.append(h('div', { class: 'nt-bar' }, nut('＋ Thêm ô kiểm tra', () => { d.kiemTra.push({ key: 'maBN', sel: null }); luuCfg(); render(); }), h('span', { class: 'nt-mut' }, 'Chữ trên HIS phải CHỨA giá trị của BN, nếu không sẽ dừng.')));
    body.append(kt);
    body.append(veBuoc(d, 'buocSau', '④ Bước sau khi điền (Lưu, Đóng…)'));
    body.append(h('label', {}, h('input', { type: 'checkbox', checked: d.chaySau, onchange: (e) => { d.chaySau = e.target.checked; luuCfg(); } }), ' Chạy bước sau khi điền (tự bấm Lưu). Nên để tắt cho tới khi đã chạy thử ổn.'));
    body.append(h('div', { class: 'nt-bar', style: 'margin-top:10px' },
      nut('⧉ Nhân bản đích', () => { const c = JSON.parse(JSON.stringify(d)); c.id = 'd' + Date.now().toString(36); c.ten += ' (bản sao)'; cfg.dich.push(c); ui.caiDat = c.id; luuCfg(); render(); }),
      nut('🗑 Xoá đích này', () => { if (confirm('Xoá "' + d.ten + '"?')) { cfg.dich = cfg.dich.filter((x) => x !== d); ui.caiDat = 'nguon'; luuCfg(); render(); } }, 'do'),
    ));
  }
  function veTruongCD() {
    body.append(h('div', { class: 'nt-mut' }, 'Danh sách trường nhập 1 lần. Kiểu "chọn": các lựa chọn cách nhau dấu ;. Nhóm "Sinh hiệu" hiện thành ô nhỏ và khung riêng trên slide.'));
    cfg.fields.forEach((f, i) => body.append(h('div', { class: 'nt-row' },
      h('input', { type: 'text', value: f.label, style: 'flex:2', onchange: (e) => { f.label = e.target.value; luuCfg(); } }),
      h('input', { type: 'text', value: f.nhom || '', style: 'flex:1', placeholder: 'nhóm', onchange: (e) => { f.nhom = e.target.value; luuCfg(); } }),
      h('select', { style: 'width:80px', onchange: (e) => { f.type = e.target.value; luuCfg(); render(); } }, [['text', 'dòng'], ['textarea', 'đoạn'], ['select', 'chọn']].map(([v, t]) => h('option', { value: v, selected: f.type === v }, t))),
      f.type === 'select' && h('input', { type: 'text', value: (f.options || []).join('; '), style: 'flex:1.5', onchange: (e) => { f.options = e.target.value.split(';').map((x) => x.trim()).filter(Boolean); luuCfg(); } }),
      h('span', { class: 'nt-mut', style: 'font:10px monospace;width:90px;overflow:hidden', title: 'mã dùng trong mẫu' }, '{' + f.key + '}'),
      h('button', { class: 'nt-i', disabled: i === 0, onclick: () => { cfg.fields.splice(i - 1, 0, cfg.fields.splice(i, 1)[0]); luuCfg(); render(); } }, '▲'),
      h('button', { class: 'nt-i', onclick: () => { if (confirm('Xoá trường "' + f.label + '"?')) { cfg.fields.splice(i, 1); luuCfg(); render(); } } }, '✖'),
    )));
    body.append(h('div', { class: 'nt-bar' }, nut('＋ Thêm trường', () => { const l = prompt('Tên trường mới:'); if (l) { cfg.fields.push({ key: taoKey(l), label: l, type: 'text', nhom: 'Khác' }); luuCfg(); render(); } })));
  }
  function veSaoLuuCD() {
    body.append(h('div', { class: 'nt-card' },
      h('b', {}, 'Cấu hình (trường, ô đã gán, bước mở tab)'),
      h('div', { class: 'nt-mut' }, 'Gán xong trên 1 máy → Xuất → gửi file cho máy khác → Nhập. Không chứa dữ liệu bệnh nhân.'),
      h('div', { class: 'nt-bar' },
        nut('⬇ Xuất cấu hình', () => taiFile('NoiTru_CauHinh_' + isoNgay() + '.json', JSON.stringify(Object.assign({ loai: 'nt1l-cfg' }, cfg), null, 1))),
        nut('⬆ Nhập cấu hình', () => moFile((j) => { if (j.loai !== 'nt1l-cfg') { alert('Không phải file cấu hình của script này.'); return; } if (confirm('Thay toàn bộ cấu hình hiện tại?')) { delete j.loai; cfg = Object.assign(JSON.parse(JSON.stringify(DEF_CFG)), j); luuCfg(); render(); } })),
        nut('↺ Về mặc định', () => { if (confirm('Xoá mọi ô đã gán, bước đã ghi, trường đã sửa?')) { cfg = JSON.parse(JSON.stringify(DEF_CFG)); luuCfg(); render(); } }, 'do'),
      )),
      h('label', {}, h('input', { type: 'checkbox', checked: cfg.hoiTruocKhiDay, onchange: (e) => { cfg.hoiTruocKhiDay = e.target.checked; luuCfg(); } }), ' Hỏi xác nhận tên bệnh nhân trước khi đẩy'));
  }
  function veCaiDat() {
    const muc = [['nguon', 'Nguồn (trang chủ)']].concat(cfg.dich.map((d) => [d.id, d.ten.split('–')[0].trim()]), [['truong', 'Trường dữ liệu'], ['saoluu', 'Sao lưu']]);
    body.append(h('div', { class: 'nt-bar' }, muc.map(([k, t]) => nut(t, () => { ui.caiDat = k; render(); }, ui.caiDat === k ? 'chinh' : '')),
      nut('＋ Đích', () => { const d = mkDich('d' + Date.now().toString(36), 'Đích ' + (cfg.dich.length + 1) + ' – …'); cfg.dich.push(d); ui.caiDat = d.id; luuCfg(); render(); })));
    if (ui.caiDat === 'nguon') {
      body.append(h('div', { class: 'nt-mut', style: 'margin-bottom:4px' }, 'Mở trang chủ HIS (màn hình có sẵn thông tin BN), bấm 🎯 ở từng dòng rồi bấm vào ô / chữ tương ứng. Sau đó thẻ Nhập liệu → "📥 Đọc từ trang HIS" sẽ tự lấy. Dòng nào không cần thì để trống.'));
      body.append(h('h4', {}, 'Hành chính'));
      INFO.forEach((f) => body.append(hangSel(f.label, cfg.nguon[f.key], (s) => { if (s) cfg.nguon[f.key] = s; else delete cfg.nguon[f.key]; })));
      body.append(h('h4', {}, 'Dữ liệu'));
      cfg.fields.forEach((f) => body.append(hangSel(f.label, cfg.nguon[f.key], (s) => { if (s) cfg.nguon[f.key] = s; else delete cfg.nguon[f.key]; })));
    } else if (ui.caiDat === 'truong') veTruongCD();
    else if (ui.caiDat === 'saoluu') veSaoLuuCD();
    else { const d = cfg.dich.find((x) => x.id === ui.caiDat); if (d) veDichCD(d); else { ui.caiDat = 'nguon'; render(); } }
  }

  /* =====================================================================
   * KHỞI ĐỘNG
   * ===================================================================== */
  function batDau() {
    if (document.getElementById('nt1l-root')) return;
    dung_giaoDien();
    UW.__NT1L__ = { ver: VER, cfg: () => cfg, db: () => db, xuatPPT: (ngay) => xuatPPT(docGB(ngay || isoNgay())), timPT, dungMau };
  }
  if (document.body) batDau(); else window.addEventListener('DOMContentLoaded', batDau);
})();
