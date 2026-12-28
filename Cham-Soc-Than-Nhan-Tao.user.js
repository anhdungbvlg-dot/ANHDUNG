// ==UserScript==
// @name         Chăm Sóc Thận Nhân Tạo
// @namespace    https://bvbacgiang.vncare.vn/cham-soc-than-nhan-tao
// @version      0.2.1
// @description  VNPT HIS – trang Điều trị ngoại trú (loaitiepnhan=3): bảng làm việc kiểu Thận Nhân Tạo. Cột đỏ = BN trên lưới HIS; cột xanh = phiếu theo BN; khung giữa = nội dung phiếu "Theo dõi bệnh nhân lọc máu". ▶ = sao chép phiếu sang giờ mới (giờ HIS), ghi số liệu trước lọc từ tờ điều trị, giờ lọc từ phiếu PTTT và các ô đã sửa. Không ký số.
// @author       ANHDUNG
// @match        https://bvbacgiang.vncare.vn/vnpthis/main/manager.jsp*
// @run-at       document-idle
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        unsafeWindow
// @updateURL    https://raw.githubusercontent.com/anhdungbvlg-dot/ANHDUNG/main/Cham-Soc-Than-Nhan-Tao.user.js
// @downloadURL  https://raw.githubusercontent.com/anhdungbvlg-dot/ANHDUNG/main/Cham-Soc-Than-Nhan-Tao.user.js
// ==/UserScript==

(function () {
  'use strict';
  if (window.top !== window.self) return;
  if (!/func=\.\.\/noitru\/NTU02D021_BuongDieuTri/i.test(location.search)) return;
  if (!/[?&]loaitiepnhan=3(&|$)/i.test(location.search)) return;
  if (document.getElementById('cs-overlay') || document.getElementById('cstnt-panel')) return;

  const VER = (typeof GM_info !== 'undefined' && GM_info.script && GM_info.script.version) || '0.2.1';
  const UW = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;
  const K_LINES = 'cstnt.lines.v1', K_UI = 'cstnt.ui.v1';
  const docJSON = (k, d) => { try { const v = GM_getValue(k, ''); return v ? JSON.parse(v) : d; } catch (_) { return d; } };
  const luuJSON = (k, v) => GM_setValue(k, JSON.stringify(v));

  /* ===== ID trên HIS ===== */
  const TEN_PHIEU = 'Theo dõi bệnh nhân lọc máu';
  const NUT_DIEU_TRI = '#toolbarIdbtnTreat';
  const MUC_THEM_PHIEU = '#toolbarIdtreat_themphieu';
  const KHUNG_DS = { id: 'divDlgThemPhieuifmView', src: 'NTU02D204_ThemPhieu' };
  const KHUNG_COPY = { id: 'divDlgNTU02D208ifmView', src: 'NTU02D208_ThemPhieuCopy' };
  const LUOI = 'grdDanhSach';

  /* ===== Tiện ích ===== */
  let dung = false;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const p2 = (n) => String(n).padStart(2, '0');
  const gon = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  const soSach = (v) => gon(String(v == null ? '' : v).replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' '));
  const boDau = (s) => gon(String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')).toLowerCase();
  const TEN_KD = boDau(TEN_PHIEU);
  const fmt = (d) => p2(d.getHours()) + ':' + p2(d.getMinutes()) + ' ngày ' + p2(d.getDate()) + '/' + p2(d.getMonth() + 1) + '/' + d.getFullYear();
  const hien = (e) => {
    if (!e || !e.isConnected) return false;
    try {
      const s = e.ownerDocument.defaultView.getComputedStyle(e);
      return s.display !== 'none' && s.visibility !== 'hidden' && s.opacity !== '0' && (e.offsetWidth > 0 || e.offsetHeight > 0 || e.getClientRects().length > 0);
    } catch (_) { return false; }
  };
  const jqOf = (w) => { try { return w.jQuery || null; } catch (_) { return null; } };
  const jqDoc = (d) => (d === document ? jqOf(UW) : jqOf(d.defaultView));
  function bam(el) {
    const w = el.ownerDocument.defaultView;
    try { el.scrollIntoView({ block: 'nearest' }); } catch (_) {}
    ['mousedown', 'mouseup', 'click'].forEach((t) => el.dispatchEvent(new w.MouseEvent(t, { bubbles: true, cancelable: true, view: w })));
  }
  function ghi(el, v) {
    const w = el.ownerDocument.defaultView;
    const P = el.tagName === 'TEXTAREA' ? w.HTMLTextAreaElement : el.tagName === 'SELECT' ? w.HTMLSelectElement : w.HTMLInputElement;
    Object.getOwnPropertyDescriptor(P.prototype, 'value').set.call(el, v);
    ['input', 'change', 'blur'].forEach((t) => el.dispatchEvent(new w.Event(t, { bubbles: true })));
  }
  async function cho(fn, ms, ten) {
    const t0 = Date.now();
    for (;;) {
      if (dung) throw new Error('Đã dừng theo yêu cầu');
      const v = fn();
      if (v) return v;
      if (Date.now() - t0 >= ms) { if (ten) throw new Error('chờ quá ' + Math.round(ms / 1000) + ' giây không thấy ' + ten); return null; }
      await sleep(60);
    }
  }
  async function choMang(d, ms) {
    const $ = jqDoc(d); await sleep(80);
    if ($) await cho(() => !$.active, ms || 4000);
  }

  /* ===== Giờ HIS (giờ máy chủ, chỉ đọc) ===== */
  let LECH = null, LECH_LUC = 0, LECH_DOI = null;
  const nowHIS = () => new Date(Date.now() + (LECH || 0));
  function layGioHIS(moi) {
    if (!moi && LECH != null && Math.abs(Date.now() - LECH_LUC) < 300000) return Promise.resolve(true);
    if (LECH_DOI) return LECH_DOI;
    LECH_DOI = (async () => {
      let ok = false;
      for (const u of ['/vnpthis/', '/favicon.ico']) {
        const c = new AbortController(), t = setTimeout(() => c.abort(), 5000), a = Date.now();
        try {
          const r = await fetch(location.origin + u + '?_t=' + a, { method: 'HEAD', cache: 'no-store', credentials: 'omit', signal: c.signal });
          const b = Date.now(), d = Date.parse(r.headers.get('Date') || '');
          if (!isNaN(d) && !(Number(r.headers.get('Age')) > 0) && b >= a) { LECH = d + 500 - (a + b) / 2; LECH_LUC = b; ok = true; }
        } catch (_) {} finally { clearTimeout(t); }
        if (ok) break;
      }
      if (!ok && Math.abs(Date.now() - LECH_LUC) > 300000) LECH = null;
      LECH_DOI = null; return ok;
    })();
    return LECH_DOI;
  }
  function chuGioHIS() {
    if (LECH == null) return '⚠ Chưa lấy được giờ HIS';
    const d = nowHIS(), g = Math.round(Math.abs(LECH) / 1000), p = (n) => String(n).padStart(2, '0');
    return 'Giờ HIS ' + p(d.getHours()) + ':' + p(d.getMinutes()) + (g < 30 ? '' : ' · máy tính ' + (LECH < 0 ? 'nhanh ' : 'chậm ') + (g < 90 ? g + ' giây' : Math.round(g / 60) + ' phút'));
  }

  /* ===== Khung popup (kể cả popup lồng nhau) ===== */
  function moiTrang(d, ds) {
    ds.push(d);
    d.querySelectorAll('iframe').forEach((f) => { try { if (f.contentDocument) moiTrang(f.contentDocument, ds); } catch (_) {} });
    return ds;
  }
  function timKhung(k) {
    let r = null;
    moiTrang(document, []).forEach((d) => d.querySelectorAll('iframe').forEach((f) => { if ((f.id === k.id || (f.getAttribute('src') || '').includes(k.src)) && hien(f)) r = f; }));
    return r;
  }
  function trangKhung(k) {
    const f = timKhung(k);
    try { const d = f && f.contentDocument; return d && d.body && d.readyState === 'complete' ? d : null; } catch (_) { return null; }
  }
  const trangDS = () => { const d = trangKhung(KHUNG_DS); return d && d.getElementById(LUOI) && d.getElementById('btnCopy') ? d : null; };
  const trangCopy = () => { const d = trangKhung(KHUNG_COPY); return d && d.getElementById('txtTime') && d.getElementById('btnLuu') ? d : null; };

  /* ===== Thông báo của HIS ===== */
  const laLoi = (k) => /khong thanh cong|that bai|\bloi\b|khong (the|duoc|hop le|cho phep|ton tai)|chua (nhap|chon|co)|da ton tai|bi trung|phai (nhap|chon|lon|nho)|bat buoc|error/.test(k);
  const laXong = (k) => !laLoi(k) && /thanh cong/.test(k);
  function thongBao() {
    const ra = [];
    moiTrang(document, []).forEach((d) => {
      const fe = d === document ? null : d.defaultView && d.defaultView.frameElement;
      if (fe && !hien(fe)) return;
      d.querySelectorAll('.alertify-message, .alertify-log, .jBox-Notice .jBox-content, .toast-message').forEach((n) => { if (hien(n)) { const t = gon(n.textContent); if (t) ra.push({ n, t, k: boDau(t), d }); } });
    });
    return ra;
  }
  function ngheThongBao(ds) {
    const co = new Set(thongBao().map((m) => m.t + '|' + (m.n.id || ''))), moi = [];
    const doc = () => thongBao().forEach((m) => { const k = m.t + '|' + (m.n.id || ''); if (!co.has(k)) { co.add(k); moi.push(m); log('  HIS báo: "' + m.t.slice(0, 120) + '"'); } });
    const obs = ds.filter(Boolean).map((d) => { const o = new d.defaultView.MutationObserver(doc); o.observe(d.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style'], characterData: true }); return o; });
    return { moi, doc, tat: () => obs.forEach((o) => o.disconnect()) };
  }
  function bamDongY(d) { const b = [...d.querySelectorAll('#alertify-ok')].find(hien); if (b) bam(b); return !!b; }

  /* ===== BN trên lưới HIS (theo Thận Nhân Tạo) ===== */
  const jqLuoi = () => { const $ = jqOf(UW); return $ && $.fn && $.fn.jqGrid ? $ : null; };
  function bangBN() {
    const g = document.getElementById('grdBenhNhan');
    if (g && g.tagName === 'TABLE') return g;
    const moi = [...document.querySelectorAll('table.ui-jqgrid-btable')].filter((t) => !/^tc[A-Z]/.test(t.id)), ds = moi.filter(hien);
    const coTen = (t) => t.querySelector('td[aria-describedby$="_TENBENHNHAN"]');
    return ds.find(coTen) || moi.find(coTen) || null;
  }
  function docDong(t, tr) {
    const o = {}, $ = jqLuoi();
    if ($ && t.id) { try { Object.assign(o, $(t).jqGrid('getRowData', tr.id) || {}); } catch (_) {} }
    tr.querySelectorAll('td[aria-describedby]').forEach((td) => { const k = td.getAttribute('aria-describedby').replace(t.id + '_', ''); if (k && !soSach(o[k])) o[k] = td.textContent; });
    const g = (...ks) => { for (const k of ks) { const v = soSach(o[k]); if (v) return v; } return ''; };
    return {
      rowId: tr.id, gridId: t.id, maBN: g('MABENHNHAN', 'MABN', 'MA_BENHNHAN'), hoTen: g('TENBENHNHAN', 'HOTEN', 'HOTENBENHNHAN'),
      namSinh: g('NAMSINH') || (g('NGAYSINH').match(/\d{4}/) || [''])[0], gioiTinh: g('GIOITINH', 'TENGIOITINH', 'GIOI'), maBA: g('MABENHAN', 'SOBENHAN'),
      buong: g('TENBUONG', 'BUONG', 'TENGIUONG', 'GIUONG'), id: g('BENHNHANID'), key: g('KHAMBENHID') || g('MABENHNHAN', 'MABN') || tr.id,
    };
  }
  function docLuoi() {
    const t = bangBN(); if (!t) return { t: null, ds: [] };
    return { t, ds: [...t.querySelectorAll('tr.jqgrow')].filter((tr) => tr.style.display !== 'none').map((tr) => docDong(t, tr)).filter((x) => x.hoTen) };
  }
  function bnDangChon() {
    const t = bangBN(); if (!t) return null;
    const tr = t.querySelector('tr.jqgrow[aria-selected="true"], tr.jqgrow.ui-state-highlight');
    return tr ? docDong(t, tr) : null;
  }
  const cungBN = (a, b) => !!a && !!b && (a.key && b.key ? a.key === b.key : a.id && b.id ? a.id === b.id : (a.maBN || '') === (b.maBN || '') && boDau(a.hoTen) === boDau(b.hoTen));
  async function hienLuoiBN(t) {
    for (let p = t.parentElement; p && !hien(t); p = p.parentElement) {
      if (!p.id || hien(p) || !/^[\w-]+$/.test(p.id)) continue;
      const a = document.querySelector('a[href$="#' + p.id + '"], [data-target="#' + p.id + '"], [aria-controls="' + p.id + '"]');
      if (!a || !hien(a)) continue;
      a.click(); await cho(() => hien(t), 1500); return;
    }
  }
  async function chonTrenHIS(x) {
    const t = bangBN(); if (!t) throw new Error('không thấy lưới bệnh nhân trên trang');
    const moi = [...t.querySelectorAll('tr.jqgrow')].map((r) => docDong(t, r)).find((y) => cungBN(y, x));
    if (!moi) throw new Error(x.hoTen + ' không còn trên lưới HIS – lọc lại lưới rồi bấm 🔄');
    if (cungBN(bnDangChon(), x)) return;
    if (!hien(t)) await hienLuoiBN(t);
    const $ = jqLuoi(); let ok = false;
    if ($) { try { $(t).jqGrid('setSelection', moi.rowId, true); ok = true; } catch (_) {} }
    if (!ok) { const tr = [...t.querySelectorAll('tr.jqgrow')].find((r) => r.id === moi.rowId); bam(tr.querySelector('td[aria-describedby$="_TENBENHNHAN"]') || tr); }
    await sleep(500);
    if (!cungBN(bnDangChon(), x)) throw new Error('HIS chưa chọn đúng dòng ' + x.hoTen);
  }
  function saiBN(d, bn) {
    const w = d.createTreeWalker(d.body, 4), o = [];
    while (w.nextNode()) { const e = w.currentNode.parentElement; if (e && !e.closest('.ui-jqgrid, select, script, style, #alertify')) o.push(w.currentNode.data); }
    const chu = ' ' + boDau(o.join(' ')).replace(/[^a-z0-9]+/g, ' ') + ' ';
    if (chu.includes(' ' + boDau(bn.hoTen) + ' ')) return false;
    return docLuoi().ds.some((y) => y.hoTen.includes(' ') && boDau(y.hoTen) !== boDau(bn.hoTen) && chu.includes(' ' + boDau(y.hoTen) + ' '));
  }

  /* ===== Lưới danh sách phiếu ===== */
  const cacDong = (d) => [...d.querySelectorAll('#' + LUOI + ' tr.jqgrow')];
  const cacO = (tr) => [...tr.children].map((td) => gon(td.textContent));
  const chuDong = (tr) => cacO(tr).join(' | ');
  const dongPhieu = (d) => cacDong(d).filter((tr) => cacO(tr).some((o) => boDau(o) === TEN_KD));
  function gioDong(tr) {
    return cacO(tr).flatMap((o) => [...o.matchAll(/(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/g)].map((m) => ({ t: new Date(+m[3], +m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0)).getTime(), coGio: m[4] != null })));
  }
  const dungGio = (tr, khi) => gioDong(tr).some((g) => g.coGio && g.t === khi.getTime());
  function gioPhieu(tr, khi) {
    const g = gioDong(tr), co = g.some((x) => x.coGio) ? g.filter((x) => x.coGio) : g;
    if (!co.length) return null;
    const truoc = co.filter((x) => x.t <= khi.getTime());
    return truoc.length ? Math.max(...truoc.map((x) => x.t)) : Math.min(...co.map((x) => x.t));
  }
  function dongDangTich(d) {
    const $ = jqDoc(d);
    if ($ && $.fn && $.fn.jqGrid) {
      try {
        const g = $(d.getElementById(LUOI)), nhieu = g.jqGrid('getGridParam', 'multiselect'), v = g.jqGrid('getGridParam', nhieu ? 'selarrrow' : 'selrow');
        const ids = (Array.isArray(v) ? v : v ? [v] : []).map(String);
        return cacDong(d).filter((r) => ids.includes(r.id));
      } catch (_) {}
    }
    return cacDong(d).filter((r) => { const c = r.querySelector('input[type=checkbox]'); return c ? c.checked : r.getAttribute('aria-selected') === 'true'; });
  }
  async function tichMotDong(d, tr) {
    const chu = chuDong(tr), tim = () => cacDong(d).find((r) => chuDong(r) === chu);
    const dat = () => { const s = dongDangTich(d); return s.length === 1 && chuDong(s[0]) === chu; };
    const $ = jqDoc(d);
    for (let i = 0; i < 3; i++) {
      if ($ && $.fn && $.fn.jqGrid) {
        try { const g = $(d.getElementById(LUOI)); g.jqGrid('resetSelection'); const r = tim(); if (r) g.jqGrid('setSelection', r.id, true); } catch (_) {}
        if (await cho(dat, 900)) return true;
      }
      dongDangTich(d).forEach((r) => { if (chuDong(r) !== chu) bam(r.children[r.children.length - 1]); });
      if (!dat()) { const r = tim(); if (r) bam([...r.children].find((o) => hien(o) && !o.querySelector('input')) || r); }
      if (await cho(dat, 900)) return true;
    }
    return false;
  }
  async function choLuoiYen(d) {
    await choMang(d, 8000);
    let cu = null, tu = Date.now();
    await cho(() => { const s = cacDong(d).map((r) => r.id + r.textContent.length).join(','); if (s !== cu) { cu = s; tu = Date.now(); } return Date.now() - tu >= 400; }, 8000);
  }

  /* ===== Các bước ===== */
  async function moThemPhieu() {
    const nut = await cho(() => { const b = document.querySelector(NUT_DIEU_TRI); return hien(b) && b; }, 5000, 'nút Điều trị (' + NUT_DIEU_TRI + ')');
    const li = document.querySelector(MUC_THEM_PHIEU), a = document.querySelector(MUC_THEM_PHIEU + ' > a');
    if (!li || !a) throw new Error('không thấy mục "Thêm phiếu" (' + MUC_THEM_PHIEU + ')');
    log('  B1. Bấm Điều trị');
    if (!hien(a)) { bam(nut); await cho(() => hien(a), 1200); }
    const $ = jqOf(UW);
    const coTap = (e) => { try { return !!($._data(e, 'events') || {}).tap; } catch (_) { return false; } };
    log('  B2. Chọn Thêm phiếu');
    const oTap = $ ? [a, li].find(coTap) : null;
    if (oTap) $(oTap).trigger('tap'); else bam(a);
    const daMo = () => timKhung(KHUNG_DS);
    const nghe = ngheThongBao([document]);
    try {
      const loiHIS = () => { nghe.doc(); const m = nghe.moi.find((x) => laLoi(x.k)); if (m) throw new Error('HIS báo khi mở Thêm phiếu: "' + m.t + '"'); };
      if (!(await cho(() => { loiHIS(); return daMo(); }, 10000))) {
        log('  chưa thấy popup → bấm lại một lần');
        if ($) { try { $(li).trigger('tap'); } catch (_) {} }
        await cho(() => { loiHIS(); return daMo(); }, 15000, 'popup "HIS-Thêm phiếu"');
      }
    } finally { nghe.tat(); }
  }

  async function chonLoai(d) {
    const cbo = await cho(() => { const c = d.getElementById('cboDANHSACH'); return c && c.options.length > 1 && c; }, 10000, 'danh sách loại phiếu (#cboDANHSACH)');
    const op = [...cbo.options].find((o) => boDau(o.textContent.replace(/^\s*\(\s*\d+\s*\)/, '')) === TEN_KD);
    if (!op) throw new Error('danh sách loại phiếu không có "' + TEN_PHIEU + '"');
    const so = (op.textContent.match(/^\s*\(\s*(\d+)\s*\)/) || [])[1];
    if (so === '0') { const e = new Error('BN chưa có phiếu "' + TEN_PHIEU + '" nào để sao chép – tạo phiếu đầu tiên bằng tay'); e.trong = true; throw e; }
    log('  B4. Chọn loại phiếu "' + gon(op.textContent) + '"');
    if (cbo.value !== op.value) {
      const $ = jqDoc(d);
      if ($) {
        $(cbo).val(op.value).trigger('input').trigger('change');
        if ($(cbo).data('select2')) $(cbo).trigger({ type: 'select2:select', params: { data: { id: op.value, text: op.textContent } } });
      } else { cbo.value = op.value; cbo.dispatchEvent(new d.defaultView.Event('change', { bubbles: true })); }
    }
    if (cbo.value !== op.value) throw new Error('HIS không nhận loại phiếu vừa chọn');
    await choLuoiYen(d);
  }

  const mauGio = (v) => {
    const s = String(v || ''), ngay = /\d{1,2}\/\d{1,2}\/\d{4}/.test(s), gio = /\d{1,2}:\d{2}/.test(s);
    if (!ngay && !gio) return { ngay: true, gio: true, giay: true };
    return { ngay, gio, giay: /\d{1,2}:\d{2}:\d{2}/.test(s), gioTruoc: ngay && gio && s.search(/\d{1,2}:\d{2}/) < s.search(/\d{1,2}\/\d{1,2}\/\d{4}/) };
  };
  const theoMau = (d, m) => {
    const a = p2(d.getDate()) + '/' + p2(d.getMonth() + 1) + '/' + d.getFullYear(), b = p2(d.getHours()) + ':' + p2(d.getMinutes()) + (m.giay ? ':00' : '');
    return m.ngay && m.gio ? (m.gioTruoc ? b + ' ' + a : a + ' ' + b) : m.ngay ? a : b;
  };
  const khopMau = (v, d, m) => {
    const s = String(v || '');
    return (!m.ngay || s.includes(p2(d.getDate()) + '/' + p2(d.getMonth() + 1) + '/' + d.getFullYear())) && (!m.gio || new RegExp('(^|\\D)' + p2(d.getHours()) + ':' + p2(d.getMinutes()) + '(\\D|$)').test(s));
  };

  /* ===== Thẻ chi tiết phiếu (#tcctp) ===== */
  const theCT = (d) => d.getElementById('tcctp');
  const maThe = (d) => { const t = theCT(d), m = t && gon(t.textContent).match(/\(\s*([A-Z][A-Z0-9_]*-?\d{3,})\s*\)/i); return m ? m[1] : ''; };
  const soMa = (m) => (String(m || '').match(/\d+$/) || [''])[0];
  const dongCoMa = (tr, ma) => { const n = soMa(ma); return !!n && cacO(tr).some((o) => new RegExp('(^|\\D)' + n + '(\\D|$)').test(o)); };
  const BO_O = '#divDanhSach, .ui-jqgrid, #alertify, .select2-container, .select2-dropdown, .chosen-container, .ui-datepicker, .jBox-wrapper';
  const LOAI_BO = /^(hidden|button|submit|reset|image|file|password)$/i;
  const anSau = (e) => e.tagName === 'SELECT' && (e.classList.contains('select2-hidden-accessible') || (e.nextElementSibling && /chosen-container|select2/.test(e.nextElementSibling.className || '')));
  const laO = (e) => !LOAI_BO.test(e.type || '') && e.id !== 'cboDANHSACH' && !/^gs_/i.test(e.id) && !e.closest(BO_O) && (hien(e) || anSau(e));
  function timGoc(d) {
    const the = theCT(d), a = the && (the.matches('a') ? the : the.querySelector('a') || the), co = (g) => g && [...g.querySelectorAll('input, textarea, select')].some(laO);
    if (a) for (const v of [a.getAttribute('href'), a.dataset.target, a.getAttribute('aria-controls'), the.getAttribute('aria-controls')]) {
      const m = String(v || '').match(/#?([\w-]+)$/), g = m && d.getElementById(m[1]);
      if (g && g !== the && hien(g) && co(g)) return g;
    }
    let tot = null;
    moiTrang(d, []).forEach((x) => {
      const fe = x === d ? null : x.defaultView.frameElement; if (fe && (!hien(fe) || fe.id === KHUNG_COPY.id)) return;
      const o = [...x.querySelectorAll('input, textarea, select')].filter(laO); if (o.length && (!tot || o.length > tot.o.length)) tot = { x, o };
    });
    if (!tot) return null;
    let g = tot.o[0].parentElement; while (g !== tot.x.body && !tot.o.every((e) => g.contains(e))) g = g.parentElement;
    return g;
  }
  function chuLC(e) {
    const l = [...e.ownerDocument.querySelectorAll('label')].find((x) => e.id && x.htmlFor === e.id) || e.closest('label');
    return l ? gon(l.textContent).replace(/\(\s*\*\s*\)|[:*]+\s*$/g, '').trim().slice(0, 60) : '';
  }
  function nhanO(e) {
    const d = e.ownerDocument, sach = (n) => gon(n && n.textContent).replace(/\(\s*\*\s*\)|[:*]+\s*$/g, '').trim().slice(0, 60);
    let n = chuLC(e); if (e.type !== 'radio' && n) return n;
    const td = e.closest('td, th');
    if (td) {
      const tr = td.parentElement, bang = td.closest('table'), cot = bang && [...bang.querySelectorAll('tr')].map((r) => r.children[td.cellIndex]).find((c) => c && c !== td && !c.querySelector('input, select, textarea') && sach(c));
      const dau = [...tr.children].slice(0, td.cellIndex).reverse().find((c) => !c.querySelector('input, select, textarea') && sach(c));
      const s = [sach(dau), sach(cot)].filter(Boolean).join(' – '); if (s) return s;
    }
    for (let p = (e.type === 'radio' && e.closest('label')) || e, i = 0; p && i < 3; p = p.parentElement, i++) for (let q = p.previousSibling; q; q = q.previousSibling) { const s = sach(q); if (s && !(q.querySelector && q.querySelector('input, select, textarea'))) return s; }
    return n || e.placeholder || e.id || e.name || 'ô không tên';
  }
  function cacTruong(goc, ma, nhanh) {
    const so = soMa(ma), dem = {}, ra = [], nhom = {};
    [...goc.querySelectorAll('input, textarea, select')].forEach((e, i) => {
      if (!laO(e)) return;
      const k0 = (so ? (x) => x.split(so).join('#') : (x) => x);
      if (e.type === 'radio') {
        const k = 'r:' + k0(e.name || e.id); let f = nhom[k];
        if (!f) { f = nhom[k] = { key: k, loai: 'radio', els: [], idx: [], khoa: true }; ra.push(f); }
        f.els.push(e); f.idx.push(i); if (!e.disabled) f.khoa = false; return;
      }
      const goc0 = k0(e.id || e.name || ''), n = dem[goc0] = (dem[goc0] || 0) + 1;
      ra.push({ key: goc0 && n === 1 ? goc0 : goc0 + '@' + n, loai: e.type === 'checkbox' ? 'check' : e.tagName === 'SELECT' ? 'select' : 'chu', els: [e], idx: [i], khoa: e.disabled || (e.readOnly && !/date|ngay|TG/i.test(e.id + e.className)) });
    });
    if (!nhanh) ra.forEach((f) => { f.nhan = tenOTo(f.key) || nhanO(f.els[0]); });
    return ra;
  }
  const giaTri = (f, els) => { const e = (els || f.els); return f.loai === 'radio' ? ((e.find((x) => x.checked) || {}).value || '') : f.loai === 'check' ? (e[0].checked ? '1' : '') : String(e[0].value == null ? '' : e[0].value); };
  function datGiaTri(f, v, els) {
    const e = els || f.els;
    if (f.loai === 'radio') { e.forEach((x) => { x.checked = x.value === v; }); return; }
    if (f.loai === 'check') { e[0].checked = v === '1'; return; }
    e[0].value = v;
  }
  function ghiTruong(f, v) {
    const e = f.els;
    if (f.loai === 'radio') { const x = e.find((y) => y.value === v); if (x && !x.checked) x.click(); else if (!v) { e.forEach((y) => { if (y.checked) { y.checked = false; y.dispatchEvent(new y.ownerDocument.defaultView.Event('change', { bubbles: true })); } }); } return; }
    if (f.loai === 'check') { if (e[0].checked !== (v === '1')) e[0].click(); return; }
    if (f.loai === 'chu') e[0].focus();
    ghi(e[0], v);
  }
  const khopGT = (a, b) => gon(a) === gon(b) || (/^-?\d+([.,]\d+)?$/.test(gon(a)) && /^-?\d+([.,]\d+)?$/.test(gon(b)) && Number(gon(a).replace(',', '.')) === Number(gon(b).replace(',', '.')));

  async function moChiTiet(d, chu, ten) {
    const ds = d.getElementById('tabdsp'); if (ds && !hien(d.getElementById(LUOI))) { bam(ds.querySelector('a') || ds); await cho(() => hien(d.getElementById(LUOI)), 4000); }
    const tr = cacDong(d).find((r) => chuDong(r) === chu); if (!tr) throw new Error('không còn thấy ' + ten + ' trên lưới');
    if (!(await tichMotDong(d, tr))) throw new Error('không chọn được ' + ten + ' trên lưới');
    await choMang(d, 6000);
    const the = theCT(d); if (!the) throw new Error('không thấy thẻ chi tiết phiếu (#tcctp)');
    const oTr = cacDong(d).find((r) => chuDong(r) === chu) || tr;
    log('  mở thẻ chi tiết của ' + ten);
    bam(the.querySelector('a') || the); await sleep(300);
    let cu = null, tu = Date.now();
    await cho(() => {
      const g = timGoc(d), s = g ? maThe(d) + '|' + cacTruong(g, maThe(d), true).map((f) => f.key + '=' + giaTri(f)).join('|') : null;
      if (s !== cu) { cu = s; tu = Date.now(); }
      const $ = jqDoc(d), im = Date.now() - tu;
      return s && im >= 700 && (!$ || !$.active || im >= 4000) && (dongCoMa(oTr, maThe(d)) || im >= 2500);
    }, 25000, 'nội dung thẻ chi tiết phiếu');
    const ma = maThe(d), goc = timGoc(d);
    return { goc, ma, chac: dongCoMa(oTr, ma), truong: cacTruong(goc, ma) };
  }

  /* bản sao thẻ chi tiết để hiện ở khung giữa: bỏ mã lệnh, nút bấm, ô ẩn */
  function chupPhieu(ct) {
    const g = ct.goc, w = g.ownerDocument.defaultView, c = g.cloneNode(true);
    const a = [...g.querySelectorAll('*')], b = [...c.querySelectorAll('*')], bo = [];
    const oC = [...c.querySelectorAll('input, textarea, select')];
    a.forEach((e, i) => { if (w.getComputedStyle(e).display === 'none' && !anSau(e) && e.tagName !== 'OPTION' && e.tagName !== 'OPTGROUP') bo.push(b[i]); });
    const truong = ct.truong.map((f) => ({ key: f.key, loai: f.loai, nhan: f.nhan, khoa: f.khoa, goc: giaTri(f), chu: f.loai === 'radio' ? f.els.map((e) => [e.value, chuLC(e) || e.value]) : null, els: f.idx.map((i) => oC[i]) }));
    b.concat(c).forEach((e) => { [...e.attributes].forEach((x) => { if (/^on/i.test(x.name) || (/^(href|src|action)$/i.test(x.name) && /^\s*javascript:/i.test(x.value))) e.removeAttribute(x.name); }); if (e.tagName === 'A') e.removeAttribute('href'); });
    bo.forEach((e) => e.remove());
    const giu = new Set(truong.flatMap((f) => f.els));
    c.querySelectorAll('script, noscript, link, style, iframe, button, input[type=button], input[type=submit], input[type=image], input[type=file], input[type=hidden], .select2-container, .chosen-container, .ui-datepicker').forEach((e) => { if (!giu.has(e)) e.remove(); });
    c.querySelectorAll('input, textarea, select').forEach((e) => { if (!giu.has(e)) e.disabled = true; });
    truong.forEach((f) => { f.els.forEach((e) => { e.classList.remove('select2-hidden-accessible'); if (e.tagName === 'SELECT') { e.style.display = ''; e.removeAttribute('aria-hidden'); e.tabIndex = 0; } }); datGiaTri(f, f.goc, f.els); });
    c.style.display = 'block'; c.style.position = 'static'; c.style.height = 'auto'; c.style.maxHeight = 'none';
    const css = [...g.ownerDocument.querySelectorAll('link[rel~="stylesheet"], style')].map((e) => { const n = document.createElement(e.tagName === 'STYLE' ? 'style' : 'link'); if (e.tagName === 'STYLE') n.textContent = e.textContent; else { n.rel = 'stylesheet'; n.href = e.href; } return n; });
    return { cay: document.adoptNode(c), css, truong };
  }

  const popMo = () => [...document.querySelectorAll('.jBox-wrapper iframe, .ui-dialog iframe, [id^="jBoxID"] iframe')].some(hien);
  /* ===== Đóng popup Thêm phiếu ===== */
  let popCua = null;
  const chuPop = () => { try { const d = trangDS(), g = d && !hien(d.getElementById(LUOI)) && timGoc(d); return g ? cacTruong(g, maThe(d), true).map((f) => f.key + '=' + giaTri(f)).join('|') : ''; } catch (_) { return ''; } };
  async function dongPop() {
    const f = timKhung(KHUNG_DS); if (!f) { popCua = null; return; }
    const minh = popCua && popCua.f === f && (popCua.chu == null || popCua.chu === chuPop());
    if (!minh && !confirm('Popup "Thêm phiếu" đang mở trên HIS' + (popCua && popCua.f === f ? ' và có ô bạn vừa sửa' : '') + '.\n\nOK = đóng popup, phần chưa lưu sẽ mất\nHuỷ = giữ popup, để bạn làm xong')) throw new Error('popup Thêm phiếu còn mở trên HIS');
    const box = f.closest('.jBox-wrapper, [id^="jBoxID"], .ui-dialog, .modal');
    const x = box && [...box.querySelectorAll('.jBox-closeButton, .ui-dialog-titlebar-close, [data-dismiss="modal"], .modal-header .close')].find(hien);
    if (!x) throw new Error('không thấy nút đóng popup Thêm phiếu – bạn đóng giúp rồi làm lại');
    bam(x);
    const t0 = Date.now(); while (f.isConnected && hien(f)) { if (Date.now() - t0 > 6000) throw new Error('popup Thêm phiếu chưa đóng – bạn đóng giúp rồi làm lại'); await sleep(80); }
    popCua = null;
  }

  /* ===== Mở danh sách phiếu của BN, chọn phiếu nguồn ===== */
  const khopChon = (bn) => { if (!cungBN(bnDangChon(), bn)) throw new Error('bệnh nhân đang chọn trên lưới HIS đã đổi'); };
  async function moDanhSach(bn) {
    await dongPop(); await chonTrenHIS(bn); await choMang(document, 6000); khopChon(bn);
    await moThemPhieu();
    popCua = { f: timKhung(KHUNG_DS), chu: null };
    const d = await cho(trangDS, 25000, 'nội dung popup "HIS-Thêm phiếu"');
    log('  B3. Mở thẻ Danh sách phiếu');
    const the = d.getElementById('tabdsp'); if (the) bam(the.querySelector('a') || the);
    await choLuoiYen(d);
    if (saiBN(d, bn)) throw new Error('popup Thêm phiếu đang là của bệnh nhân khác, không phải người đang chọn');
    khopChon(bn);
    await chonLoai(d);
    const ds = await cho(() => { const x = dongPhieu(d); return x.length && x; }, 8000);
    if (!ds) { const e = new Error('BN chưa có phiếu "' + TEN_PHIEU + '" nào để sao chép – tạo phiếu đầu tiên bằng tay'); e.trong = true; throw e; }
    try { const $ = jqDoc(d), tong = Number($(d.getElementById(LUOI)).jqGrid('getGridParam', 'records')) || 0; if (tong > cacDong(d).length) log('  ⚠ lưới có ' + tong + ' phiếu, script chỉ xét ' + cacDong(d).length + ' phiếu ở trang đang hiện'); } catch (_) {}
    return { d, ds };
  }
  function xepNguon(ds, khi) {
    const m = khi.getTime(), so = (t) => (t == null ? -Infinity : t <= m ? t : -t);
    return ds.map((r) => ({ chu: chuDong(r), t: gioPhieu(r, khi) })).sort((a, b) => so(b.t) - so(a.t));
  }
  const tenNguon = (x) => (x.t == null ? 'phiếu nguồn' : 'phiếu ' + fmt(new Date(x.t)));

  /* ===== Lấy số liệu từ tờ điều trị và phiếu PTTT (chỉ đọc) ===== */
  const PHUT_LOC = 240;
  const O_TO = [
    { key: 'textfield_1420', nhan: 'Cân trước lọc', khung: 'required_1420', chu: 'can truoc loc', tu: 'Cân nặng' },
    { key: 'textfield_1428_1', nhan: 'Mạch trước lọc', khung: 'required_1428', chu: 'mach', hang: 'truoc loc', tu: 'Mạch' },
    { key: 'textfield_1429_1', nhan: 'Huyết áp trước lọc', khung: 'required_1429', chu: 'huyet ap', hang: 'truoc loc', tu: 'Huyết áp' },
    { key: 'textfield_1430_1', nhan: 'Nhiệt độ trước lọc', khung: 'required_1430', chu: 'nhiet do', hang: 'truoc loc', tu: 'Nhiệt độ' },
    { key: 'textfield_1417', nhan: 'Giờ bắt đầu lọc', khung: 'required_1417', chu: 'gio bat dau loc', tu: 'Giờ bắt đầu PTTT' },
    { key: 'textfield_1418', nhan: 'Giờ kết thúc', khung: 'required_1418', chu: 'gio ket thuc', tu: 'Giờ kết thúc PTTT' },
  ];
  const tenOTo = (k) => (O_TO.find((x) => x.key === k) || {}).nhan || '';
  /* so ID với tên ô trên phiếu; trả về các ô không khớp */
  function mauLech(d) {
    return O_TO.filter((x) => {
      const e = d.getElementById(x.key), k = d.getElementById(x.khung), nh = k && (k.querySelector('label') || k);
      if (!e || !nh || !boDau(nh.textContent).includes(x.chu)) return true;
      if (!x.hang) return false;
      let p = e; const g = d.getElementById('content_CTPhieu'); while (p.parentElement && p.parentElement !== g && p.parentElement !== d.body) p = p.parentElement;
      return !boDau(p.textContent).includes(x.hang);
    });
  }
  const loiMau = (ds) => 'mẫu phiếu trên HIS đã đổi, không khớp ô: ' + ds.map((x) => x.nhan + ' (#' + x.key + ')').join(', ');

  const oCot = (tr, ten) => { const td = [...tr.children].find((c) => new RegExp('_' + ten + '$', 'i').test(c.getAttribute('aria-describedby') || '')); return td ? gon(td.textContent) : ''; };
  const docTG = (s) => { const m = String(s || '').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})/); return m ? new Date(+m[3], +m[2] - 1, +m[1], +m[4], +m[5]) : null; };
  const cungNgay = (a, b) => a.toDateString() === b.toDateString();
  const gioPhut = (d) => p2(d.getHours()) + ':' + p2(d.getMinutes()), gioH = (d) => p2(d.getHours()) + 'h' + p2(d.getMinutes());
  const dongLuoi = (id) => [...document.querySelectorAll('#' + id + ' tr.jqgrow, #' + id + ' tr[id]')].filter((r, i, a) => a.indexOf(r) === i && !r.classList.contains('jqgfirstrow') && hien(r));
  const dongPT = (r) => { const chu = cacO(r); return { chu: chu.join(' | '), gio: docTG(oCot(r, 'NGAYMAUBENHPHAM')) || docTG(chu.join(' | ')), so: Number(oCot(r, 'MAUBENHPHAMID').match(/\d+$/) || 0) || Number((chu.join(' ').match(/(?:^|\s)[A-Z]{1,4}(\d{6,})(?!\d)/) || [])[1] || 0), soTo: oCot(r, 'SOPHIEU') || (chu.join(' ').match(/(?:^|\s)([A-Z]{1,4}\d{6,})(?!\d)/) || [])[1] || '', id: oCot(r, 'MAUBENHPHAMID'), to: oCot(r, 'PHIEUDIEUTRIID') }; };
  const cuaBNnay = (r, bn) => { const a = oCot(r, 'BENHNHANID'), b = oCot(r, 'KHAMBENHID'); return a && bn.id ? a === bn.id : !(b && /^\d+$/.test(bn.key || '') && b !== bn.key); };
  async function moThe(sel, luoi, ten, bn) {
    const t = document.querySelector(sel); if (!t) throw new Error('không thấy thẻ ' + ten + ' (' + sel + ')');
    log('  mở thẻ ' + ten + ' (' + sel + ')');
    bam(t.tagName === 'A' ? t : t.querySelector('a') || t);
    const $ = jqOf(UW); let cu = null, tu = Date.now(); const t0 = tu;
    await cho(() => {
      const ds = dongLuoi(luoi), s = ds.map((r) => r.textContent.length + r.id).join(','); if (s !== cu) { cu = s; tu = Date.now(); }
      const im = Date.now() - tu, nghi = !$ || !$.active || im > 4000;
      if (Date.now() - t0 < 500 || !nghi) return false;
      return ds.length ? im >= 500 && ds.every((r) => cuaBNnay(r, bn)) : im >= 3000;
    }, 20000, 'danh sách ở thẻ ' + ten + ' của bệnh nhân này');
    return dongLuoi(luoi);
  }
  const nutHop = (d) => { const ok = [...d.querySelectorAll('#alertify-ok, .alertify-button-ok')].find(hien), khong = [...d.querySelectorAll('[id^="alertify-cancel"], .alertify-button-cancel')].find(hien), t = [...d.querySelectorAll('.alertify-message')].find(hien); return ok ? { ok, khong, t: gon(t && t.textContent) } : null; };
  function hopHIS() { for (const d of moiTrang(document, [])) { const fe = d === document ? null : d.defaultView.frameElement; if (fe && !hien(fe)) continue; const h1 = nutHop(d); if (h1) return h1; } return null; }
  async function choKhungDoc(id, ten) {
    let tbLuc = 0;
    const d = await cho(() => {
      const f = timKhung({ id, src: '\u0000' });
      if (f) { try { const x = f.contentDocument; if (x && x.readyState === 'complete' && x.body && x.body.querySelector('input')) return x; } catch (_) {} }
      const b = hopHIS();
      if (b && b.khong) throw new Error('HIS hỏi khi mở ' + ten + ': "' + b.t + '" – bạn trả lời giúp rồi bấm 📥 Đọc lại');
      if (b && Date.now() - tbLuc > 800) { tbLuc = Date.now(); log('  HIS báo: "' + b.t.slice(0, 120) + '" → bấm OK'); bam(b.ok); }
      return null;
    }, 25000, ten);
    await choMang(d, 8000); return d;
  }
  async function dongDoc(id, sel, ten) {
    const f = timKhung({ id, src: '\u0000' }); if (!f) return;
    const con = () => f.isConnected && hien(f), box = f.closest('.jBox-wrapper, [id^="jBoxID"], .ui-dialog, .modal');
    let n = null; try { n = sel && [...f.contentDocument.querySelectorAll(sel)].find(hien); } catch (_) {}
    n = n || (box && [...box.querySelectorAll('.jBox-closeButton, .ui-dialog-titlebar-close, [data-dismiss="modal"], .modal-header .close')].find(hien));
    if (!n) throw new Error('không thấy nút đóng ' + ten + ' – bạn đóng giúp');
    log('  đóng ' + ten + ', không lưu'); bam(n);
    const t0 = Date.now(); let traLoi = 0;
    while (con()) {
      const b = hopHIS();
      if (b && Date.now() - traLoi > 600) {
        const k = boDau(b.t); traLoi = Date.now();
        if (!b.khong) bam(b.ok); else if (/(muon|co) luu/.test(k)) bam(b.khong); else if (/dong|thoat|roi khoi/.test(k)) bam(b.ok); else throw new Error('HIS hỏi khi đóng ' + ten + ': "' + b.t + '" – bạn trả lời giúp');
        log('  HIS hỏi: "' + b.t.slice(0, 100) + '"');
      }
      if (Date.now() - t0 > 8000) throw new Error(ten + ' chưa đóng – bạn đóng giúp rồi làm lại');
      await sleep(80);
    }
  }
  function dungNguoi(d, bn, ten) {
    const o = d.querySelector('#txtTENBENHNHAN, #txtTENBN, #txtHOTEN'), t = o ? gon(o.value || o.textContent) : '';
    const chuan = (x) => ' ' + boDau(x).replace(/[^a-z0-9]+/g, ' ').trim() + ' ';
    if ((t && !chuan(t).includes(chuan(bn.hoTen))) || (!t && saiBN(d, bn))) throw new Error(ten + ' là của bệnh nhân khác, không phải người đang chọn');
  }
  function nhayDup(tr) {
    const o = [...tr.children].find((td) => hien(td) && !td.querySelector('input')) || tr, w = document.defaultView;
    bam(o); o.dispatchEvent(new w.MouseEvent('dblclick', { bubbles: true, cancelable: true, detail: 2, view: w }));
  }
  const laPTTT1613 = (r) => { const o = cacO(r), ma = o.map((x) => (x.match(/(?:^|[^A-Za-z0-9])(PTTT\d+)/i) || [])[1]).filter(Boolean); return ma.length ? ma.some((x) => x.toUpperCase() === 'PTTT1613') : boDau(o.join(' ')).includes('than nhan tao chu ky'); };
  const oNhap = (e) => e && (e.tagName === 'INPUT' ? !/^(hidden|button|submit|checkbox|radio|image|file|reset)$/i.test(e.type) : e.tagName === 'TEXTAREA' || e.tagName === 'SELECT') && hien(e);
  function oTheoNhan(d, sel, nhan, thu) {
    for (const s of sel.split(',')) { const e = d.querySelector(s.trim()); if (!e) continue; const x = oNhap(e) ? e : [...e.querySelectorAll('input, textarea, select')].find(oNhap); if (x) return x; }
    const o = [...d.querySelectorAll('input, textarea, select')].filter(oNhap);
    const lb = [...d.querySelectorAll('label, td, th, span, div, b')].find((n) => { if (!hien(n) || n.querySelector('input, textarea, select')) return false; const t = boDau(n.textContent).replace(/\(\*\)|[:*]/g, '').trim(); return t.length <= 40 && t.startsWith(nhan); });
    return lb ? o.filter((c) => lb.compareDocumentPosition(c) & 4)[thu || 0] || null : null;
  }
  const soDuong = (v) => { const s = gon(v).replace(',', '.'); return /^\d+(\.\d+)?$/.test(s) && Number(s) > 0 ? s : ''; };
  const xepTo = (ds, khi) => { const m = khi.getTime(), h1 = (x) => (x.gio.getTime() <= m ? [0, m - x.gio.getTime()] : [1, x.gio.getTime() - m]); return ds.slice().sort((a, b) => { const x = h1(a), y = h1(b); return x[0] - y[0] || x[1] - y[1] || b.so - a.so; }); };

  async function docTo(bn, khi, tay) {
    await dongPop(); await chonTrenHIS(bn); await choMang(document, 6000); khopChon(bn);
    const kq = { luc: Date.now(), khi, tay: tay || '', to: null, ds: [], cacGio: [], gt: {}, thieu: [], ghiChu: [], pttt: null }, vi = {};
    const them = (k, v) => { kq.gt[k] = { v, nhan: tenOTo(k), to: 1 }; };
    try {
      let pt = null;
      const ngay = (await moThe('#idTabChuyenKhoa', 'tcChuyenKhoagrdCK', 'PTTT', bn)).map(dongPT).filter((x) => x.gio && cungNgay(x.gio, khi) && (!tay || gioPhut(x.gio) === tay.split('|')[0]));
      kq.cacGio = ngay.map((x) => x.gio.getTime());
      for (const x of xepTo(ngay, khi).slice(0, 15)) {
        const tr = dongLuoi('tcChuyenKhoagrdCK').find((r) => cacO(r).join(' | ') === x.chu); if (!tr) continue;
        const chuCT = () => dongLuoi('tcChuyenKhoagrdCKChitiet').map((r) => r.textContent).join('|'), truoc = chuCT(), t0 = Date.now(), $ = jqOf(UW); let s = null, tu = t0;
        bam([...tr.children].find((td) => hien(td) && !td.querySelector('input')) || tr);
        await cho(() => { const y = chuCT(); if (y !== s) { s = y; tu = Date.now(); } const im = Date.now() - tu, qua = Date.now() - t0; return (y && im >= 450 && (!$ || !$.active || im > 3000) && (y !== truoc || qua > 1300)) || qua > 9000; }, 10000);
        const ct = dongLuoi('tcChuyenKhoagrdCKChitiet').filter(laPTTT1613);
        if (ct.length) { pt = x; pt.ct = ct[0]; break; }
      }
      if (!pt) {
        const ly = ngay.length ? 'phiếu PTTT ngày này không có PTTT1613' : 'chưa có phiếu PTTT' + (tay ? ' giờ ' + tay.split('|')[0] : ' ngày này');
        vi.gio = ly; if (!tay) { kq.loi = 'Không thấy tờ điều trị có PTTT1613 ngày ' + p2(khi.getDate()) + '/' + p2(khi.getMonth() + 1); vi.sinh = ly; }
      } else {
        log('  phiếu PTTT1613 giờ ' + gioPhut(pt.gio) + ', nháy đúp để đọc giờ'); nhayDup(pt.ct);
        try {
          const d = await choKhungDoc('dlgPTTTifmView', 'popup phiếu PTTT'); let cu = null, tu = Date.now();
          await cho(() => { const e = d.getElementById('txtNGAYPHAUTHUATTHUTHUAT'), v = e ? e.value : ''; if (v !== cu) { cu = v; tu = Date.now(); } return e && Date.now() - tu >= (v ? 600 : 4000); }, 12000, 'ô Giờ bắt đầu PTTT');
          dungNguoi(d, bn, 'popup phiếu PTTT'); khopChon(bn);
          const bd = docTG(d.getElementById('txtNGAYPHAUTHUATTHUTHUAT').value), tg = d.getElementById('cboTHOIGIAN_PTTT_CBO'), ph = tg ? Number((String(tg.value).match(/^\d+$/) || String((tg.selectedOptions && tg.selectedOptions[0] || {}).text || '').match(/\d+/) || [0])[0]) : 0;
          const lech = bd ? (bd - pt.gio) / 60000 : 0;
          if (!bd) vi.gio = 'phiếu PTTT chưa có giờ bắt đầu';
          else if (lech < -120 || lech > 360) vi.gio = 'giờ bắt đầu PTTT (' + fmt(bd) + ') lệch xa giờ tờ';
          else if (Math.abs(nowHIS() - bd) < 90000 && Math.abs(lech - 2) > 1) vi.gio = 'phiếu PTTT chưa lưu giờ, HIS đang hiện giờ hiện tại';
          else { const kt = new Date(bd.getTime() + PHUT_LOC * 60000); kq.pttt = { bd, kt }; them('textfield_1417', gioH(bd)); them('textfield_1418', gioH(kt)); if (ph && ph !== PHUT_LOC) kq.ghiChu.push('Thời gian PTTT trên HIS là ' + ph + ' phút, script vẫn tính ' + PHUT_LOC + ' phút'); }
        } finally { await dongDoc('dlgPTTTifmView', '', 'popup phiếu PTTT'); }
      }
      khopChon(bn);
      const cacTo = (await moThe('#idTabDieuTri', 'tcDieuTrigrdDieuTri', 'Điều trị', bn)).map(dongPT).filter((x) => x.gio && cungNgay(x.gio, khi));
      kq.ds = cacTo.slice().sort((a, b) => a.gio - b.gio || a.so - b.so).map((x) => ({ gio: x.gio, so: x.soTo, ma: gioPhut(x.gio) + '|' + x.soTo }));
      let to = null;
      if (tay) to = cacTo.find((x) => gioPhut(x.gio) + '|' + x.soTo === tay);
      else if (pt) { const c = cacTo.filter((x) => x.gio.getTime() === pt.gio.getTime()); to = (pt.to && cacTo.find((x) => x.id === pt.to)) || c.sort((a, b) => b.so - a.so)[0]; if (c.length > 1 && to && to.id !== pt.to) kq.ghiChu.push('Có ' + c.length + ' tờ cùng giờ ' + gioPhut(pt.gio) + ', lấy tờ mới nhất'); }
      if (!to) vi.sinh = vi.sinh || (tay ? 'không còn thấy tờ đã chọn' : 'không thấy tờ giờ ' + gioPhut(pt.gio) + ' ở thẻ Điều trị');
      else {
        kq.to = { gio: to.gio, so: to.soTo, ma: gioPhut(to.gio) + '|' + to.soTo };
        if (to.gio > khi) kq.ghiChu.push('Tờ ' + gioPhut(to.gio) + ' muộn hơn giờ phiếu mới ' + gioPhut(khi));
        const tr = dongLuoi('tcDieuTrigrdDieuTri').find((r) => cacO(r).join(' | ') === to.chu); if (!tr) throw new Error('tờ điều trị vừa chọn không còn trên lưới');
        log('  tờ điều trị giờ ' + gioPhut(to.gio) + (to.soTo ? ' ' + to.soTo : '') + ', nháy đúp để đọc'); nhayDup(tr);
        try {
          const d = await choKhungDoc('divDlgPhieuDieuTriifmView', 'popup tờ điều trị'), oTG = () => oTheoNhan(d, '#spTHOIGIANCHIDINH, #txtTHOIGIANCHIDINH, #txtTGCHIDINH, #txtNGAYCHIDINH, #txtTHOIGIAN_CHIDINH', 'tg chi dinh');
          const O = { can: ['#txtCANNANG, #txtKHAMBENH_CANNANG', 'can nang'], mach: ['#txtMACH, #txtKHAMBENH_MACH', 'mach'], nhiet: ['#txtNHIETDO, #txtKHAMBENH_NHIETDO', 'nhiet do'], hi: ['#txtHUYETAP_HI, #txtHUYETAP_HIGH, #txtHUYETAP1, #txtKHAMBENH_HUYETAP_HIGH', 'huyet ap'], lo: ['#txtHUYETAP_LOW, #txtHUYETAP2, #txtKHAMBENH_HUYETAP_LOW', 'huyet ap', 1] };
          const doc = () => { const r = {}; Object.keys(O).forEach((k) => { const e = oTheoNhan(d, ...O[k]); r[k] = e ? gon(e.value) : null; }); return r; };
          let cu = null, tu = Date.now();
          await cho(() => { const e = oTG(), g = docTG(e && e.value), s = JSON.stringify(doc()); if (s !== cu) { cu = s; tu = Date.now(); } return g && g.getTime() === to.gio.getTime() && Date.now() - tu >= 700; }, 15000, 'đúng tờ giờ ' + gioPhut(to.gio) + ' trong popup');
          dungNguoi(d, bn, 'popup tờ điều trị'); khopChon(bn);
          const r = doc(), can = soDuong(r.can), mach = soDuong(r.mach), nhiet = soDuong(r.nhiet), hi = soDuong(r.hi), lo = soDuong(r.lo);
          if (can) them('textfield_1420', can); if (mach) them('textfield_1428_1', mach); if (nhiet) them('textfield_1430_1', nhiet); if (hi && lo) them('textfield_1429_1', hi + '/' + lo);
          vi.sinh = 'tờ để trống';
        } finally { await dongDoc('divDlgPhieuDieuTriifmView', '#btnDong', 'popup tờ điều trị'); }
      }
      kq.thieu = O_TO.filter((x) => !kq.gt[x.key]).map((x) => ({ key: x.key, nhan: x.nhan, ly: /^textfield_141[78]$/.test(x.key) ? vi.gio : vi.sinh }));
      log('  đọc được ' + Object.keys(kq.gt).length + '/6 ô' + (kq.thieu.length ? ', thiếu ' + kq.thieu.map((x) => x.nhan).join(', ') : ''));
      return kq;
    } finally { const t = bangBN(); if (t && !hien(t)) { try { await hienLuoiBN(t); } catch (_) {} } }
  }
  /* số liệu đã đọc còn dùng được cho giờ phiếu mới này không */
  function toConDung(k, khi) {
    if (!k || k.loi || Date.now() - k.luc > 900000 || !cungNgay(k.khi, khi)) return false;
    if (k.tay) return true;
    const m = khi.getTime(), g = k.to && k.to.gio.getTime(); if (!g) return false;
    return g <= m ? !k.cacGio.some((x) => x > g && x <= m) : !k.cacGio.some((x) => x <= m);
  }

  /* ===== Đọc phiếu cho khung giữa (không ghi gì) ===== */
  async function docPhieu(bn, khi, chonTay) {
    const { d, ds } = await moDanhSach(bn), xep = xepNguon(ds, khi);
    const ng = chonTay ? xep.find((x) => x.chu === chonTay) : xep[0]; if (!ng) throw new Error('không còn thấy phiếu nguồn đã chọn');
    log('  B5. Chọn ' + tenNguon(ng) + (ds.length > 1 && !chonTay ? ' (gần nhất trong ' + ds.length + ' phiếu)' : ''));
    const ct = await moChiTiet(d, ng.chu, tenNguon(ng)); khopChon(bn);
    log('  mã phiếu ' + (ct.ma || '(không đọc được)') + (ct.chac ? ', khớp dòng trên lưới' : ', chưa đối chiếu được với dòng trên lưới'));
    nhatKy.push('  cấu trúc ' + ct.truong.length + ' ô: ' + ct.truong.map((f) => f.key + '(' + f.loai + (f.khoa ? ',khoá' : '') + ')').join(' '));
    const p = Object.assign(chupPhieu(ct), { mau: mauLech(ct.goc.ownerDocument), ma: ct.ma, chac: ct.chac, nguon: ng, tatCa: xep, chonTay: !!chonTay });
    await dongPop();
    return p;
  }

  /* ===== Chạy: Sao chép phiếu + ghi các ô đã sửa ===== */
  const nutLuuCT = (d) => {
    const dc = (n) => n && hien(n) && !n.closest('#divDanhSach') && !/\b(ky|in)\b/.test(boDau(n.value || n.textContent).replace(/[^a-z ]/g, ' '));
    for (const id of ['btnLuu', 'btnLuuPhieu', 'btnSave', 'btnLUU']) { const b = d.getElementById(id); if (dc(b)) return b; }
    return [...d.querySelectorAll('button, input[type=button], input[type=submit], a.btn')].find((n) => dc(n) && /^luu( phieu)?$/.test(boDau(n.value || n.textContent).replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim())) || null;
  };
  async function luuCT(d) {
    const b = nutLuuCT(d.ownerDocument || d); if (!b) return { ok: false, t: 'không thấy nút Lưu (không ký) trong thẻ chi tiết' };
    const dd = b.ownerDocument, $ = jqDoc(dd); let gui = 0, ve = 0;
    const s = () => { gui++; }, v = () => { ve++; }; if ($) $(dd).on('ajaxSend', s).on('ajaxComplete', v);
    const nghe = ngheThongBao([document, dd]); let kq = null;
    try {
      bam(b);
      const t0 = Date.now(); let xongLuc = 0;
      while (!kq && Date.now() - t0 < 20000) {
        await sleep(80); nghe.doc();
        const l = nghe.moi.find((x) => laLoi(x.k)), t = nghe.moi.find((x) => laXong(x.k));
        if (l) kq = { ok: false, t: 'HIS báo: "' + l.t + '"' }; else if (t) kq = { ok: true };
        else if (gui && ve >= gui) { xongLuc = xongLuc || Date.now(); if (Date.now() - xongLuc > 1500) kq = { ok: true }; }
      }
      await sleep(300); if (kq && kq.ok) [dd, document].some((x) => bamDongY(x));
    } finally { nghe.tat(); if ($) $(dd).off('ajaxSend', s).off('ajaxComplete', v); }
    return kq || { ok: false, t: 'sau 20 giây HIS chưa báo kết quả lưu' };
  }

  async function chayPhieu(v, KQ) {
    const { bn, khi, phieu, suaNgay } = v; let sua = v.sua; const bao = (a, t) => { KQ.push([a, t]); log('  ' + a + ' ' + t); };
    log('▶ Bắt đầu, phiếu mới lúc ' + fmt(khi));
    let to = null, tenTo = '';
    if (v.layTo) {
      to = v.to;
      if (!toConDung(to, khi)) {
        log('  Đọc số liệu từ tờ điều trị');
        try { to = await docTo(bn, khi, to && to.tay && cungNgay(to.khi, khi) ? to.tay : ''); }
        catch (e) { if (dung) throw e; const s = String((e && e.message) || e); log('  ⚠ ' + s); await dongPop(); if (popMo()) throw e; to = { loi: 'Chưa đọc được tờ điều trị: ' + s, gt: {}, ghiChu: [], thieu: O_TO.map((x) => ({ key: x.key, nhan: x.nhan, ly: 'chưa đọc được' })) }; }
        v.coTo(to);
      }
      const thieu = to.thieu.filter((x) => !sua[x.key]);
      if (thieu.length && !confirm((to.loi ? to.loi + '.' : 'Tờ điều trị ' + (to.to ? gioPhut(to.to.gio) + ' ' : '') + 'chưa đủ số liệu.') + '\n\nChưa có:\n' + thieu.map((x) => '- ' + x.nhan + (x.ly ? ' (' + x.ly + ')' : '')).join('\n') + '\n\nOK = vẫn sao chép, các ô này giữ số liệu của buổi trước\nHuỷ = dừng để bổ sung')) throw new Error('bạn chọn dừng để bổ sung số liệu');
      if (dung) throw new Error('Đã dừng theo yêu cầu');
      if (thieu.length) bao('⚠', 'Còn giữ số liệu buổi trước ở ô: ' + thieu.map((x) => x.nhan).join(', '));
      to.ghiChu.forEach((x) => bao('⚠', x));
      tenTo = to.to ? 'tờ ' + gioPhut(to.to.gio) + (to.to.so ? ' ' + to.to.so : '') : 'phiếu PTTT';
      sua = Object.assign({}, to.gt, sua);
    }
    const { d, ds } = await moDanhSach(bn);
    if (ds.some((r) => dungGio(r, khi))) throw new Error('đã có phiếu lúc ' + fmt(khi) + ' – dừng để không tạo trùng');
    const xep = xepNguon(ds, khi); let ng = xep[0];
    if (phieu) {
      const x = xep.find((y) => y.chu === phieu.nguon.chu);
      if (!x) throw new Error('phiếu nguồn ở khung giữa đã thay đổi trên HIS – bấm 📥 Đọc lại rồi chạy');
      if (!phieu.chonTay && ng.chu !== x.chu && ng.t != null && x.t != null && ng.t > x.t) throw new Error('HIS đã có ' + tenNguon(ng) + ' mới hơn phiếu ở khung giữa – bấm 📥 Đọc lại rồi chạy');
      ng = x;
    }
    log('  B5. Chọn ' + tenNguon(ng) + (ds.length > 1 ? ' (trong ' + ds.length + ' phiếu)' : ''));
    const chuCu = new Set(ds.map(chuDong)); let maNguon = phieu && phieu.ma;
    if (O_TO.some((x) => sua[x.key])) {
      let l = phieu && phieu.mau;
      if (!l) { const c0 = await moChiTiet(d, ng.chu, tenNguon(ng)); maNguon = c0.ma; l = mauLech(d); const t = d.getElementById('tabdsp'); if (t) bam(t.querySelector('a') || t); await choLuoiYen(d); }
      l = l.filter((x) => sua[x.key]); if (l.length) throw new Error(loiMau(l));
    }
    if (!(await tichMotDong(d, cacDong(d).find((r) => chuDong(r) === ng.chu)))) throw new Error('không chọn được đúng một dòng phiếu nguồn trên lưới');
    await choMang(d, 4000); khopChon(bn);

    log('  B6. Bấm Sao chép');
    const nghe1 = ngheThongBao([document, d]); let c;
    try {
      bam(d.getElementById('btnCopy'));
      c = await cho(() => { nghe1.doc(); const m = nghe1.moi.find((x) => laLoi(x.k)); if (m) throw new Error('HIS báo khi Sao chép: "' + m.t + '"'); return trangCopy(); }, 20000, 'popup "Copy phiếu"');
    } finally { nghe1.tat(); }
    const oGio = c.getElementById('txtTime'), oNgay = ['txtTG_BATDAU', 'txtTG_KETTHUC'].map((id) => c.getElementById(id)).filter(Boolean);
    if (oNgay.length) await cho(() => oNgay.every((e) => e.value), 2000);
    await choMang(c, 3000);
    const o = [[oGio, { ngay: false, gio: true, giay: false }]].concat(oNgay.map((e) => [e, mauGio(e.value)]));
    const xongGio = () => o.every(([e, m]) => khopMau(e.value, khi, m));
    for (let i = 0; i < 3 && !xongGio(); i++) { o.forEach(([e, m]) => { if (!khopMau(e.value, khi, m)) { e.focus(); ghi(e, theoMau(khi, m)); } }); await sleep(250); }
    if (!xongGio()) throw new Error('HIS không nhận giờ ' + fmt(khi) + ' (đang là ' + o.map(([e]) => '"' + e.value + '"').join(', ') + ')');
    log('  B7. Điền giờ ' + oGio.value + (oNgay.length ? ', ngày ' + oNgay.map((e) => e.value).join(' – ') : ''));
    khopChon(bn); if (dung) throw new Error('Đã dừng theo yêu cầu');

    log('  B8. Bấm Lưu');
    const nghe2 = ngheThongBao([document, d, c]); let kq = '';
    try {
      v.daLuu = true; bam(c.getElementById('btnLuu'));
      const t0 = Date.now(); let matLuc = 0;
      while (!kq && Date.now() - t0 < 30000) {
        await sleep(80); nghe2.doc();
        const l = nghe2.moi.find((x) => laLoi(x.k)), t = nghe2.moi.find((x) => laXong(x.k));
        if (l) { v.daLuu = false; throw new Error('HIS báo khi Lưu: "' + l.t + '"'); }
        if (t) kq = 'bao'; else if (!timKhung(KHUNG_COPY)) { matLuc = matLuc || Date.now(); if (Date.now() - matLuc > 3000) kq = 'dong'; }
      }
      if (kq === 'bao') { await sleep(400); [d, document, c].some((x) => { try { return bamDongY(x); } catch (_) { return false; } }); }
    } finally { nghe2.tat(); }
    if (!kq) throw new Error('sau 30 giây HIS chưa báo kết quả lưu');
    await choLuoiYen(d);
    const moi = await cho(() => dongPhieu(d).find((r) => dungGio(r, khi) && !chuCu.has(chuDong(r))), 8000);
    if (!moi) {
      if (kq !== 'bao') throw new Error('popup Copy phiếu đã đóng mà HIS không báo thành công, lưới cũng chưa có phiếu mới');
      bao('⚠', 'HIS báo sao chép thành công nhưng lưới chưa hiện phiếu ' + fmt(khi) + ' – xem lại lưới trước khi chạy lại'); v.daCopy = true;
      if (Object.keys(sua).length) bao('✖', 'Chưa ghi ' + Object.keys(sua).length + ' ô vì chưa thấy phiếu mới');
      return;
    }
    v.daCopy = true; const chuMoi = chuDong(moi), tenMoi = 'phiếu mới ' + fmt(khi);
    bao('✔', 'Đã sao chép ' + tenNguon(ng) + ' → ' + fmt(khi));

    let ct;
    try {
      log('  B9. Mở chi tiết phiếu mới');
      ct = await moChiTiet(d, chuMoi, tenMoi);
      let chac = ct.chac;
      if (!chac && ct.ma) {
        let maCu = maNguon;
        if (!maCu) { maCu = (await moChiTiet(d, ng.chu, tenNguon(ng))).ma; ct = await moChiTiet(d, chuMoi, tenMoi); }
        chac = !!maCu && Number(soMa(ct.ma)) > Number(soMa(maCu));
      }
      const oTG = ['datepicker_TGTP', 'datepicker_TGTH'].map((id) => ct.truong.find((f) => f.els[0].id === id)).filter(Boolean), can = {};
      const TG = { datepicker_TGTP: 'Ngày tạo', datepicker_TGTH: 'Ngày thực hiện' }, lech = oTG.filter((f) => !khopMau(giaTri(f), khi, mauGio(giaTri(f))));
      if (suaNgay) lech.forEach((f) => { can[f.key] = { v: theoMau(khi, mauGio(giaTri(f))), nhan: TG[f.els[0].id], tg: 1 }; });
      Object.entries(sua).forEach(([k, x]) => { if (!(can[k] && can[k].tg)) can[k] = x; });
      if (!suaNgay && lech.length && !lech.every((f) => can[f.key])) bao('⚠', lech.map((f) => TG[f.els[0].id] + ' vẫn là ' + (giaTri(f) || '(trống)')).join(', ') + ' – tick "Sửa Ngày tạo, Ngày thực hiện" ở khung giữa nếu muốn script sửa');
      const san = Object.keys(can).filter((k) => { const f = ct.truong.find((x) => x.key === k); return f && khopGT(giaTri(f), can[k].v); });
      const ke = (ks2) => { const a = O_TO.map((x) => x.key).filter((k) => ks2.includes(k) && can[k].to), b = ks2.filter((k) => !can[k].to); if (a.length) bao('✔', 'Đã ghi từ ' + tenTo + ': ' + a.map((k) => can[k].nhan).join(', ')); if (b.length) bao('✔', 'Đã ghi ' + b.length + ' ô: ' + b.map((k) => can[k].nhan).join(', ')); };
      const ks = Object.keys(can).filter((k) => !san.includes(k));
      if (ks.length) { const l = mauLech(ct.goc.ownerDocument).filter((x) => ks.includes(x.key)); if (l.length) { bao('✖', 'Chưa ghi ô nào: ' + loiMau(l)); return; } }
      if (ks.length && !chac) { bao('✖', 'Chưa ghi ' + ks.length + ' ô: không chắc phiếu đang mở là phiếu mới nên script không ghi – bạn nhập tay'); return; }
      if (ks.length) {
        const thieu = ks.filter((k) => { const f = ct.truong.find((x) => x.key === k); return !f || f.khoa; });
        if (thieu.length) bao('✖', 'Phiếu mới không có hoặc khoá ô: ' + thieu.map((k) => can[k].nhan).join(', '));
        const lam = ks.filter((k) => !thieu.includes(k)); let sai = lam;
        for (let i = 0; i < 2 && sai.length; i++) {
          log('  B10. Ghi ' + sai.length + ' ô vào ' + (ct.ma || 'phiếu mới') + (i ? ' (lần 2)' : ''));
          for (const k of sai) { if (dung) throw new Error('Đã dừng theo yêu cầu'); ghiTruong(ct.truong.find((f) => f.key === k), can[k].v); await sleep(40); }
          await choMang(d, 4000);
          const lai = cacTruong(ct.goc, ct.ma, true), chua = sai.filter((k) => { const f = lai.find((x) => x.key === k); return !f || !khopGT(giaTri(f), can[k].v); });
          if (chua.length) log('  ⚠ ô chưa nhận: ' + chua.map((k) => can[k].nhan).join(', '));
          khopChon(bn); if (maThe(d) !== ct.ma) throw new Error('thẻ chi tiết đã chuyển sang phiếu khác');
          log('  B11. Lưu phiếu mới (không ký)');
          const r = await luuCT(ct.goc); if (!r.ok) { bao('✖', 'Chưa lưu được ' + sai.length + ' ô: ' + r.t); return; }
          log('  B12. Tải lại phiếu để đối chiếu');
          const ma = ct.ma; bam(d.getElementById('tabdsp').querySelector('a') || d.getElementById('tabdsp')); await choLuoiYen(d);
          const tr = dongPhieu(d).find((x) => dungGio(x, khi) && !chuCu.has(chuDong(x))); if (!tr) throw new Error('lưu xong không thấy lại phiếu mới trên lưới');
          ct = await moChiTiet(d, chuDong(tr), tenMoi); if (ct.ma !== ma) throw new Error('mở lại ra phiếu khác (' + ct.ma + ')');
          sai = sai.filter((k) => { const f = ct.truong.find((x) => x.key === k); return !f || !khopGT(giaTri(f), can[k].v); });
        }
        const dat = lam.filter((k) => !sai.includes(k));
        ke(san.concat(dat));
        if (sai.length) bao('✖', 'HIS không giữ ô: ' + sai.map((k) => can[k].nhan).join(', ') + ' – bạn nhập tay');
      }
      else if (san.length && chac) ke(san);
      KQ.push(['•', 'Các ô khác vẫn là số liệu của ' + tenNguon(ng) + '. Script không ký, bạn xem lại rồi ký.']);
    } catch (e) { bao('✖', 'Phiếu mới đã có nhưng chưa xong phần chi tiết: ' + ((e && e.message) || e)); }
    finally { const f = timKhung(KHUNG_DS); popCua = f ? { f, chu: chuPop() } : null; }
  }

  /* ===== Giao diện (theo bảng Thận Nhân Tạo) ===== */
  const nhatKy = [];
  const $i = (id) => document.getElementById(id);
  function h(tag, attrs, ...kids) {
    const e = document.createElement(tag);
    Object.entries(attrs || {}).forEach(([k, v]) => {
      if (v == null || v === false) return;
      if (k === 'style') e.style.cssText = v; else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : v);
    });
    kids.flat().forEach((c) => { if (c == null || c === false || c === '') return; e.append(c.nodeType ? c : document.createTextNode(String(c))); });
    return e;
  }
  const cheTen = (m) => { try { return [HC, ...bnDS, ...lines.map((l) => l.bn)].reduce((t, x) => (x && x.hoTen ? t.split(x.hoTen).join('(BN)') : t), String(m)); } catch (_) { return String(m); } };
  function log(m) {
    nhatKy.push(new Date().toLocaleTimeString('vi-VN') + ' ' + cheTen(m)); if (nhatKy.length > 500) nhatKy.shift();
    console.log('[Chăm Sóc TNT] ' + m);
    const e = $i('cs-log'); if (e) e.textContent = m.trim();
  }
  function chuanGio(v) {
    const t = gon(v).toLowerCase().replace(/\s+/g, ''); if (!t) return '';
    let m = t.match(/^(\d{1,2})[:h.](\d{2})?$/) || t.match(/^(\d{1,2})(\d{2})$/); if (!m && /^\d{1,2}$/.test(t)) m = [t, t, '00'];
    return m && +m[1] < 24 && +(m[2] || 0) < 60 ? p2(+m[1]) + ':' + p2(+(m[2] || 0)) : null;
  }
  function chuanNgay(v) {
    const t = gon(v), n = nowHIS(); if (!t) return '';
    const m = t.match(/^(\d{1,2})[\/.\-](\d{1,2})(?:[\/.\-](\d{4}))?$/) || t.match(/^(\d{2})(\d{2})(\d{4})?$/); if (!m) return null;
    const y = +(m[3] || n.getFullYear()), d = new Date(y, +m[2] - 1, +m[1]);
    return d.getMonth() === +m[2] - 1 && d.getDate() === +m[1] ? p2(+m[1]) + '/' + p2(+m[2]) + '/' + y : null;
  }
  const homNay = () => { const d = nowHIS(); return p2(d.getDate()) + '/' + p2(d.getMonth() + 1) + '/' + d.getFullYear(); };

  const css = `
    #cs-fab{position:fixed;z-index:2147482500;right:14px;bottom:62px;background:#1565c0;color:#fff;border:2px solid #fff;border-radius:8px;padding:7px 12px;font:bold 13px/1.3 Arial,sans-serif;box-shadow:0 3px 10px rgba(0,0,0,.35);cursor:pointer;user-select:none}
    #cs-overlay{position:fixed;inset:0;z-index:2147482600;background:rgba(0,0,0,.45);display:none;align-items:center;justify-content:center;padding:10px;box-sizing:border-box}
    #cs-modal{background:#f5f7fa;width:min(1720px,99vw);height:min(900px,97vh);border-radius:8px;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 8px 28px rgba(0,0,0,.4);font:13px/1.35 Arial,sans-serif;color:#222}
    #cs-modal *{box-sizing:border-box}
    #cs-dau{background:#1565c0;color:#fff;padding:8px 12px;display:flex;align-items:center;justify-content:space-between;gap:10px}
    #cs-than{flex:1;display:grid;grid-template-columns:210px 230px minmax(0,1fr);grid-template-rows:minmax(0,1fr);min-height:0;overflow:hidden}
    .cs-cot{display:flex;flex-direction:column;border-right:1px solid #cfd8dc;background:#fff;min-height:0;min-width:0}
    .cs-do{border-top:3px solid #e53935}.cs-xanh{border-top:3px solid #43a047}
    .cs-cot-dau{padding:7px 9px;background:#e3f2fd;border-bottom:1px solid #bbdefb;font-weight:bold;color:#0d47a1;display:flex;align-items:center;justify-content:space-between;gap:4px}
    .cs-ds{flex:1;overflow-y:auto;padding:6px}
    .cs-muc{padding:6px 8px;border:1px solid #e0e0e0;border-radius:5px;margin-bottom:5px;cursor:pointer;background:#fff}
    .cs-muc:hover{background:#f1f8e9}.cs-muc.chon{background:#e3f2fd;border-color:#1565c0;box-shadow:inset 3px 0 0 #1565c0}.cs-muc.loi{border-color:#c62828;background:#ffebee}
    .cs-phu{font-size:11px;color:#546e7a;margin-top:2px;overflow-wrap:anywhere}
    .cs-gio{display:inline-block;margin-top:3px;padding:1px 6px;border:1px dashed #90caf9;border-radius:4px;font-size:11px;cursor:pointer;background:#f5faff;color:#1565c0}
    .cs-gio:hover{background:#e3f2fd;border-style:solid}
    .cs-gios{display:flex;gap:3px;align-items:center;margin-top:3px}
    .cs-tt{margin-top:5px;padding:5px 0 0;border-top:1px dashed #90caf9;font-size:11px;color:#37474f;line-height:1.5;overflow-wrap:anywhere}
    .cs-nut{border:none;border-radius:4px;padding:5px 9px;font:bold 12px Arial,sans-serif;cursor:pointer;color:#fff;background:#1976d2}
    .cs-nut:hover{filter:brightness(1.08)}.cs-nut:disabled{opacity:.5;cursor:not-allowed}
    .cs-nho{padding:3px 7px;font-size:11px}.cs-nl{background:#2e7d32}.cs-nd{background:#c62828}.cs-nt{background:#eceff1;color:#263238;border:1px solid #b0bec5}
    #cs-modal .cs-in,#cs-modal select.cs-in{padding:4px 7px;border:1px solid #b0bec5;border-radius:3px;font:13px/1.3 Arial,sans-serif;background:#fff;color:#222;height:auto;margin:0}
    #cs-modal .cs-in.sai{outline:2px solid #d50000}
    #cs-bn{background:#fffde7;border-bottom:1px solid #ffe082;padding:6px 10px;display:flex;flex-wrap:wrap;gap:4px 14px;font-size:12px}
    #cs-dk{display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center;padding:7px 10px;border-bottom:1px solid #cfd8dc;background:#eef2f7;font-size:12px}
    #cs-dk label{display:flex;align-items:center;gap:5px;margin:0;font-weight:normal;font-size:12px}#cs-dk input[type=checkbox]{margin:0;width:auto;height:auto}
    #cs-dk select:disabled{opacity:.6}
    #cs-tobar{display:flex;flex-wrap:wrap;gap:4px 12px;align-items:center;padding:6px 10px;border-bottom:1px solid #c8e6c9;background:#f1f8e9;font-size:12px}#cs-tobar label{display:flex;align-items:center;gap:5px;margin:0;font-weight:bold;font-size:12px}#cs-tobar input[type=checkbox]{margin:0;width:auto;height:auto}
    #cs-totin{overflow-wrap:anywhere;color:#1b5e20}#cs-totin .do{color:#c62828;font-weight:bold}#cs-totin .cam{color:#bf360c}
    #cs-giohis{font-size:12px;opacity:.95;margin-left:12px}#cs-giohis.do{background:#fff;color:#c62828;padding:2px 8px;border-radius:4px;font-weight:bold}
    #cs-nhac{padding:5px 10px;font-size:12px;background:#fff;border-bottom:1px solid #eee;color:#455a64}#cs-nhac.canh{background:#fff3e0;color:#bf360c}
    #cs-phieu{flex:1;min-height:0;overflow:auto;background:#fff;padding:10px 12px}
    #cs-chan{padding:8px 10px;background:#eceff1;border-top:1px solid #cfd8dc;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px}
    #cs-log{font-size:11px;color:#37474f;background:#fff;border-top:1px solid #e0e0e0;padding:3px 10px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    #cs-menu{position:fixed;z-index:2147482800;background:#fff;border:1px solid #90a4ae;border-radius:6px;box-shadow:0 6px 20px rgba(0,0,0,.28);min-width:210px;padding:4px 0;font:12.5px/1.35 Arial,sans-serif;color:#222}
    .cs-menu-dau{padding:5px 10px;font-weight:bold;color:#0d47a1;background:#e3f2fd;border-bottom:1px solid #bbdefb;font-size:12px}
    .cs-menu-muc{padding:6px 12px;cursor:pointer}.cs-menu-muc:hover{background:#e3f2fd;color:#0d47a1}.cs-menu-muc.do{color:#c62828}
    #cs-noi{position:fixed;z-index:2147482700;right:16px;bottom:16px;display:none;max-width:420px;padding:10px 16px;border-radius:10px;cursor:pointer;font:bold 13px/1.35 Arial,sans-serif;color:#fff;box-shadow:0 5px 0 rgba(0,0,0,.35),0 8px 18px rgba(0,0,0,.35)}
    #cs-kq{display:none;position:fixed;right:14px;bottom:74px;z-index:2147482750;background:#fff;border:2px solid #1565c0;border-radius:8px;box-shadow:0 4px 18px rgba(0,0,0,.3);padding:10px 12px;max-width:460px;font:13px/1.45 Arial;color:#263238}`;
  document.head.append(h('style', { id: 'cs-style' }, css));
  const nut = (id, chu, them, title) => h('button', { type: 'button', id, class: 'cs-nut ' + (them || ''), title }, chu);

  const fab = h('div', { id: 'cs-fab', title: 'Mở bảng Chăm Sóc Thận Nhân Tạo' }, '🧾 Chăm Sóc TNT');
  const noi = h('div', { id: 'cs-noi' }), kqBox = h('div', { id: 'cs-kq' });
  const overlay = h('div', { id: 'cs-overlay' }, h('div', { id: 'cs-modal' },
    h('div', { id: 'cs-dau' },
      h('div', {}, h('b', {}, '🧾 Chăm Sóc Thận Nhân Tạo'), h('span', { style: 'opacity:.85;font-size:11px;margin-left:8px' }, 'bản ' + VER + ' · ' + TEN_PHIEU), h('span', { id: 'cs-giohis', title: 'Giờ máy chủ HIS. Ô giờ, ngày để trống thì lấy theo giờ này' })),
      h('div', { style: 'display:flex;gap:6px' }, nut('cs-dung', '⛔ Dừng', 'cs-nd', 'Dừng việc đang chạy'), nut('cs-copy', 'Copy log', 'cs-nt', 'Chép nhật ký để gửi khi có lỗi (không có số liệu của BN)'), nut('cs-dong', '✖', 'cs-nt', 'Đóng bảng (Esc)'))),
    h('div', { id: 'cs-than' },
      h('div', { class: 'cs-cot cs-do' },
        h('div', { class: 'cs-cot-dau' }, h('span', {}, '🛏 BN trên lưới HIS'), nut('cs-bn-lai', '🔄', 'cs-nho cs-nt', 'Đọc lại lưới HIS đang hiện')),
        h('div', { style: 'padding:5px 6px;border-bottom:1px solid #eee' }, h('input', { id: 'cs-bn-tim', class: 'cs-in', placeholder: 'Tìm tên / mã…', style: 'width:100%', autocomplete: 'off' })),
        h('div', { id: 'cs-bn-src', style: 'font-size:10px;color:#78909c;padding:2px 8px' }),
        h('div', { id: 'cs-bn-ds', class: 'cs-ds' })),
      h('div', { class: 'cs-cot cs-xanh' },
        h('div', { class: 'cs-cot-dau' }, h('span', {}, '📋 Phiếu Theo Dõi'), nut('cs-ln-them', '+ Thêm', 'cs-nho cs-nl', 'Thêm phiếu cho BN đang chọn ở cột đỏ')),
        h('div', { style: 'padding:5px 6px;border-bottom:1px solid #eee;display:flex;gap:4px' }, h('input', { id: 'cs-ln-tim', class: 'cs-in', placeholder: 'Tìm tên BN…', style: 'flex:1;min-width:0', autocomplete: 'off' }), nut('cs-ln-all', 'Hiện tất cả', 'cs-nho cs-nt', 'Xem mọi phiếu, không bỏ BN đang chọn')),
        h('div', { style: 'font-size:10px;color:#78909c;padding:3px 8px' }, 'Bấm dòng = chọn BN và hiện phiếu · ▶ = sao chép phiếu · 🕘 = sửa giờ · chuột phải = sửa dòng'),
        h('div', { id: 'cs-ln-ds', class: 'cs-ds' })),
      h('div', { class: 'cs-cot', style: 'border-right:0' },
        h('div', { id: 'cs-bn' }),
        h('div', { id: 'cs-dk' },
          h('label', {}, h('b', {}, 'Giờ phiếu mới'), h('input', { id: 'cs-ngay', class: 'cs-in', style: 'width:96px', placeholder: 'hôm nay', title: 'Ngày – để trống = hôm nay, hoặc gõ 2812', autocomplete: 'off' }), h('input', { id: 'cs-gio', class: 'cs-in', style: 'width:84px', placeholder: 'giờ HIS', title: 'Giờ – gõ 0730 hoặc 07:30; để trống = giờ HIS lúc bấm chạy', autocomplete: 'off' })),
          h('label', {}, h('b', {}, 'Phiếu nguồn'), h('select', { id: 'cs-nguon', class: 'cs-in', style: 'max-width:240px' })),
          nut('cs-doc', '📥 Đọc phiếu', 'cs-nho', 'Mở phiếu gần nhất và tờ điều trị của BN trên HIS rồi hiện ở đây (chỉ đọc)'),
          h('label', { title: 'Chọn BN là script đọc phiếu gần nhất luôn' }, h('input', { type: 'checkbox', id: 'cs-tudoc' }), 'Tự đọc khi chọn BN'),
          h('label', { title: 'Sau khi sao chép, đặt Ngày tạo và Ngày thực hiện trong phiếu mới bằng giờ phiếu mới' }, h('input', { type: 'checkbox', id: 'cs-suangay' }), 'Sửa Ngày tạo, Ngày thực hiện')),
        h('div', { id: 'cs-tobar' }, h('label', { title: 'Cân, mạch, huyết áp, nhiệt độ trước lọc lấy từ tờ điều trị; giờ bắt đầu, kết thúc lấy từ phiếu PTTT1613' }, h('input', { type: 'checkbox', id: 'cs-layto' }), 'Lấy số liệu từ tờ điều trị'), h('select', { id: 'cs-to', class: 'cs-in', style: 'max-width:230px', title: 'Chọn tờ khác nếu script lấy chưa đúng' }), h('span', { id: 'cs-totin' })),
        h('div', { id: 'cs-nhac' }), h('div', { id: 'cs-phieu' }),
        h('div', { id: 'cs-chan' },
          h('div', { style: 'display:flex;gap:6px' }, nut('cs-luu', '💾 Lưu vào dòng', 'cs-nt', 'Lưu giờ và các ô đã sửa vào dòng đang chọn'), nut('cs-xoa', '↩ Bỏ các ô đã sửa', 'cs-nt', 'Trả các ô về số liệu của phiếu nguồn')),
          h('div', { style: 'display:flex;gap:8px;align-items:center' }, h('span', { id: 'cs-ten', style: 'font-size:12px;color:#37474f' }), (() => { const b = nut('cs-chay', '▶ Sao chép phiếu', 'cs-nl', 'Sao chép phiếu nguồn sang giờ mới rồi ghi các ô đã sửa'); b.style.cssText = 'font-size:13px;padding:6px 16px'; return b; })())),
        h('div', { id: 'cs-log' }, 'Sẵn sàng.')))));
  document.body.append(fab, overlay, noi, kqBox);
  [overlay, noi, kqBox, fab].forEach((x) => ['mousedown', 'mouseup', 'click', 'dblclick', 'contextmenu', 'pointerdown', 'touchstart', 'keyup', 'keypress'].forEach((t) => x.addEventListener(t, (e) => e.stopPropagation())));
  overlay.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') { if ($i('cs-menu')) $i('cs-menu').remove(); else if (!e.target.closest('.cs-gios')) dongBang(); } });

  /* ===== Trạng thái ===== */
  let bnDS = [], HC = null, selNo = 0, tatCa = false, sua = {}, ban = false, viec = null, luot = 0;
  let lines = docJSON(K_LINES, []); if (!Array.isArray(lines)) lines = [];
  const luuLines = () => luuJSON(K_LINES, lines);
  const ui = Object.assign({ tuDoc: true, suaNgay: false, layTo: true }, docJSON(K_UI, {}));
  const phieuBN = new Map(), toBN = new Map();
  const toCh = () => (ui.layTo && HC && toBN.get(HC.key)) || null;
  const nenO = (f) => { const t = toCh(), x = t && t.gt[f.key]; return x ? x.v : f.goc; };
  const dongCh = () => lines.find((l) => l.no === selNo) || null;
  const phieuCh = () => (HC && phieuBN.get(HC.key)) || null;
  const dangChayPhieu = () => !!viec && viec.loai === 'chay';
  const soMoi = () => lines.reduce((m, l) => Math.max(m, l.no || 0), 0) + 1;
  const anhBN = (x) => ({ id: x.id || '', hoTen: x.hoTen, maBN: x.maBN || '', namSinh: x.namSinh || '', gioiTinh: x.gioiTinh || '' });
  const cuaBN = (l, x) => !!l.bn && !!x && (l.bn.id && x.id ? l.bn.id === x.id : boDau(l.bn.hoTen) === boDau(x.hoTen) && (!l.bn.namSinh || !x.namSinh || l.bn.namSinh === x.namSinh));
  const suaHomNay = (l) => (l && l.data && l.ngayData === homNay() ? l.data : {});

  /* ===== Cột đỏ ===== */
  function taiBN() {
    const { t, ds } = docLuoi(); bnDS = ds;
    $i('cs-bn-src').textContent = t ? ds.length + ' BN trên lưới · đọc lúc ' + new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : 'Không thấy lưới bệnh nhân trên trang.';
    if (HC) { const k = ds.find((x) => cungBN(x, HC)); if (k) HC = k; }
    veDo();
  }
  function veDo() {
    const box = $i('cs-bn-ds'), q = boDau($i('cs-bn-tim').value); box.innerHTML = '';
    const ds = bnDS.filter((x) => !q || boDau(x.hoTen + ' ' + x.maBN + ' ' + x.maBA).includes(q));
    if (!ds.length) box.append(h('div', { class: 'cs-phu', style: 'padding:6px' }, bnDS.length ? 'Không có BN khớp ô tìm.' : 'Lưới HIS đang trống – lọc lưới trên HIS rồi bấm 🔄.'));
    ds.forEach((x) => box.append(h('div', { class: 'cs-muc' + (cungBN(HC, x) ? ' chon' : ''), onclick: () => chonBN(x) }, h('div', { style: 'font-weight:bold' }, x.hoTen), h('div', { class: 'cs-phu' }, [x.maBN || x.maBA, x.namSinh, x.gioiTinh].filter(Boolean).join(' · ')), x.buong && h('div', { class: 'cs-phu' }, x.buong))));
  }
  function hoiLuu() {
    const l = dongCh(); if (!ban || !l) return true;
    if (confirm('Khung giữa có chữ chưa lưu vào dòng "' + (l.bn ? l.bn.hoTen : l.name) + '".\n\nOK = lưu vào dòng rồi đổi\nHuỷ = không lưu')) return luuDong();
    return confirm('Bỏ các chữ chưa lưu và đổi?');
  }
  async function huyDoc() { if (viec && viec.loai === 'doc') { dung = true; try { await viec.p; } catch (_) {} dung = false; } }
  async function chonBN(x, no) {
    if (dangChayPhieu()) { log('⚠ Đang chạy phiếu – chờ xong hoặc bấm ⛔ Dừng'); return false; }
    if (no == null && !hoiLuu()) return false;
    const toi = ++luot; await huyDoc(); if (toi !== luot) return false;
    HC = x; tatCa = false;
    if (no != null) selNo = no;
    else { const cua = lines.filter((l) => cuaBN(l, x)), l = dongCh(); selNo = l && cuaBN(l, x) ? l.no : cua.length === 1 ? cua[0].no : 0; }
    napDong(); veHet();
    try {
      await dongPop(); if (toi !== luot) return false;
      await chonTrenHIS(x); if (toi !== luot) return false;
      log('✔ Đã chọn ' + 'BN trên lưới HIS');
      if (ui.tuDoc && !phieuBN.has(x.key)) doc();
      return true;
    } catch (e) { if (toi === luot) log('⚠ ' + (e.message || e)); return false; }
  }

  /* ===== Cột xanh ===== */
  function veXanh() {
    const box = $i('cs-ln-ds'), q = boDau($i('cs-ln-tim').value); box.innerHTML = '';
    const ds = lines.filter((l) => (!HC || tatCa || cuaBN(l, HC)) && (!q || boDau(l.name + ' ' + (l.bn ? l.bn.hoTen + ' ' + l.bn.maBN : '')).includes(q)));
    const b = $i('cs-ln-all'); b.textContent = tatCa ? 'Chỉ BN đang chọn' : 'Hiện tất cả'; b.style.display = HC ? '' : 'none';
    if (!ds.length) box.append(h('div', { class: 'cs-phu', style: 'padding:6px' }, !lines.length ? 'Chưa có dòng nào – chọn BN ở cột đỏ rồi bấm + Thêm.' : HC && !tatCa && !q ? 'Chưa có dòng cho ' + HC.hoTen + ' – bấm + Thêm.' : 'Không có dòng khớp ô tìm.'));
    ds.forEach((l) => {
      const gio = h('span', { class: 'cs-gio', title: 'Bấm để sửa giờ phiếu mới của dòng này' }, l.tg ? '🕘 ' + l.tg : '🕘 giờ HIS');
      gio.addEventListener('click', (e) => { e.stopPropagation(); suaGio(l, gio); });
      const it = h('div', { class: 'cs-muc' + (l.no === selNo ? ' chon' : '') + (l.loi ? ' loi' : '') },
        h('button', { type: 'button', class: 'cs-nut cs-nho cs-nl', style: 'float:right;padding:1px 7px', title: 'Sao chép phiếu cho BN này', onclick: (e) => { e.stopPropagation(); chayDongNo(l.no); } }, '▶'),
        h('div', { style: 'font-weight:bold' }, l.bn ? l.bn.hoTen : l.name), h('div', { class: 'cs-phu' }, l.bn ? [l.bn.maBN, l.bn.namSinh, l.name].filter(Boolean).join(' · ') : '⚠ chưa gắn BN (chuột phải → Gắn BN)'), gio,
        l.xong && h('div', { class: 'cs-phu', style: 'color:#2e7d32' }, '✔ đã sao chép ' + l.xong), l.no === selNo && tomTat(l));
      it.addEventListener('click', () => chonDong(l.no));
      it.addEventListener('contextmenu', (e) => { e.preventDefault(); menuDong(e, l); });
      box.append(it);
    });
  }
  function tomTat(l) {
    const d = Object.values(l.no === selNo ? sua : suaHomNay(l)), cu = l.data && l.ngayData !== homNay() ? Object.keys(l.data).length : 0;
    const t = l.no === selNo && cuaBN(l, HC) ? toCh() : null, gt = t ? O_TO.filter((x) => t.gt[x.key] && !sua[x.key]) : [];
    return h('div', { class: 'cs-tt' }, gt.length ? h('div', { style: 'color:#1b5e20' }, '📄 Từ tờ' + (t.to ? ' ' + gioPhut(t.to.gio) : '') + ': ' + gt.map((x) => x.nhan + ' ' + t.gt[x.key].v).join(' · ')) : '', h('div', {}, '✎ Ô đã sửa' + (ban ? ' (chưa lưu)' : '') + ': ' + (d.length ? d.map((x) => x.nhan + ' = ' + (x.chu != null ? x.chu : x.v || '(trống)')).join(' · ') : '(không, giữ số liệu phiếu nguồn)')), cu ? h('div', { style: 'color:#bf360c' }, cu + ' ô nhập ngày ' + l.ngayData + ' không dùng cho hôm nay') : '');
  }
  function suaGio(l, cho) {
    if (dangChayPhieu()) return;
    const o = h('input', { class: 'cs-in', value: l.tg || '', placeholder: '0730', style: 'width:58px;font-size:11px;padding:2px 4px', maxlength: '5' });
    const xong = (v) => { l.tg = v; luuLines(); if (l.no === selNo) $i('cs-gio').value = v; veXanh(); };
    const ok = () => { const g = chuanGio(o.value); if (g == null) { o.classList.add('sai'); o.focus(); return; } xong(g); };
    const w = h('div', { class: 'cs-gios', onclick: (e) => e.stopPropagation() }, o, h('button', { type: 'button', title: 'Lưu giờ', onclick: ok }, '✓'), h('button', { type: 'button', title: 'Dùng giờ HIS lúc chạy', onclick: () => xong('') }, '↺'), h('button', { type: 'button', title: 'Thôi', onclick: veXanh }, '✕'));
    o.addEventListener('keydown', (e) => { if (e.key === 'Enter') ok(); if (e.key === 'Escape') { e.stopPropagation(); veXanh(); } });
    cho.replaceWith(w); o.focus(); o.select();
  }
  function timBN(b) {
    taiBN();
    const ten = bnDS.filter((x) => boDau(x.hoTen) === boDau(b.hoTen)), nam = (x) => !b.namSinh || !x.namSinh || x.namSinh === b.namSinh;
    let ds = b.id ? bnDS.filter((x) => x.id === b.id) : b.maBN ? bnDS.filter((x) => x.maBN === b.maBN) : ten.filter(nam);
    if (ds.some((x) => boDau(x.hoTen) !== boDau(b.hoTen))) return { loi: 'Mã BN của dòng này trên lưới là người khác, không phải ' + b.hoTen };
    if (!ds.length) return { loi: ten.length ? 'Trên lưới HIS chỉ có người trùng tên ' + b.hoTen + ', mã hoặc năm sinh khác – chọn đúng người ở cột đỏ rồi chuột phải dòng → Gắn BN' : 'Không thấy ' + b.hoTen + ' trên lưới HIS – lọc lưới trên HIS rồi bấm 🔄' };
    if (ds.length > 1) { const k = ds.find((x) => cungBN(x, HC)); if (!k) return { loi: b.hoTen + ' có ' + ds.length + ' dòng trên lưới HIS – bấm đúng dòng ở cột đỏ trước' }; ds = [k]; }
    return { x: ds[0] };
  }
  async function chonDong(no) {
    if (dangChayPhieu()) { log('⚠ Đang chạy phiếu – chờ xong hoặc bấm ⛔ Dừng'); return false; }
    if (no !== selNo && !hoiLuu()) return false;
    const l = lines.find((x) => x.no === no); if (!l) return false;
    if (no === selNo && cuaBN(l, HC) && cungBN(bnDangChon(), HC)) { if (ui.tuDoc && !viec && !phieuBN.has(HC.key)) doc(); return true; }
    if (!l.bn) { selNo = no; napDong(); veHet(); return true; }
    const r = timBN(l.bn);
    if (!r.x) { await huyDoc(); selNo = no; if (!cuaBN(l, HC)) HC = null; napDong(); veHet(); log('⚠ ' + r.loi); return false; }
    return chonBN(r.x, no);
  }
  function menuDong(e, l) {
    if ($i('cs-menu')) $i('cs-menu').remove();
    const m = h('div', { id: 'cs-menu', style: 'left:' + Math.min(e.clientX, innerWidth - 240) + 'px;top:' + Math.min(e.clientY, innerHeight - 270) + 'px' }, h('div', { class: 'cs-menu-dau' }, (l.bn ? l.bn.hoTen + ' · ' : '') + l.name));
    const muc = (t, f, c) => m.append(h('div', { class: 'cs-menu-muc' + (c ? ' ' + c : ''), onclick: () => { m.remove(); if (dangChayPhieu()) { log('⚠ Đang chạy phiếu – chưa sửa dòng được'); return; } f(); } }, t));
    const doi = (k) => { const i = lines.indexOf(l), j = i + k; if (j < 0 || j >= lines.length) return; lines.splice(i, 1); lines.splice(j, 0, l); luuLines(); veXanh(); };
    muc('✏ Đổi tên', () => { const v = prompt('Tên dòng:', l.name); if (gon(v)) { l.name = gon(v); luuLines(); veHet(); } });
    muc(HC ? '👤 Gắn BN đang chọn: ' + HC.hoTen : '👤 Gắn BN (chọn BN ở cột đỏ trước)', () => {
      if (!HC) { alert('Chọn BN ở cột đỏ trước.'); return; }
      if (!cuaBN(l, HC)) { l.data = {}; l.ngayData = ''; l.xong = ''; }
      l.bn = anhBN(HC); luuLines(); selNo = l.no; napDong(); veHet();
    });
    if (HC && !cuaBN(l, HC)) muc('⧉ Nhân bản cho ' + HC.hoTen, () => { const c = { no: soMoi(), name: l.name, tg: l.tg, bn: anhBN(HC), data: {}, ngayData: '' }; lines.splice(lines.indexOf(l) + 1, 0, c); luuLines(); chonDong(c.no); });
    muc('⧉ Nhân bản', () => { const c = JSON.parse(JSON.stringify(l)); c.no = soMoi(); c.name += ' (bản sao)'; c.loi = false; c.xong = ''; lines.splice(lines.indexOf(l) + 1, 0, c); luuLines(); veXanh(); });
    muc('⬆ Lên', () => doi(-1)); muc('⬇ Xuống', () => doi(1));
    muc('🗑 Xoá dòng', () => { if (!confirm('Xoá dòng "' + (l.bn ? l.bn.hoTen + ' · ' : '') + l.name + '"?\nPhiếu trên HIS không bị ảnh hưởng.')) return; lines = lines.filter((x) => x !== l); luuLines(); if (selNo === l.no) { selNo = 0; napDong(); } veHet(); }, 'do');
    document.body.append(m); m.addEventListener('click', (ev) => ev.stopPropagation());
    setTimeout(() => window.addEventListener('mousedown', (ev) => { if (!m.contains(ev.target)) m.remove(); }, { once: true, capture: true }), 0);
  }

  /* ===== Khung giữa ===== */
  function napDong() {
    const l = dongCh(); sua = JSON.parse(JSON.stringify(suaHomNay(l))); ban = false;
    $i('cs-gio').value = (l && l.tg) || ''; $i('cs-ngay').value = ''; kiemGio();
  }
  function luuDong() {
    const l = dongCh(); if (!l) { alert('Chọn 1 dòng ở cột xanh trước.'); return false; }
    const g = chuanGio($i('cs-gio').value); if (g == null) { alert('Giờ không đúng – gõ 0730 hoặc 07:30.'); return false; }
    l.tg = g; l.data = JSON.parse(JSON.stringify(sua)); l.ngayData = Object.keys(sua).length ? homNay() : ''; ban = false; luuLines(); veXanh(); veNhac();
    log('💾 Đã lưu giờ và ' + Object.keys(sua).length + ' ô vào dòng'); return true;
  }
  const kiemGio = () => { const a = chuanGio($i('cs-gio').value) != null, b = chuanNgay($i('cs-ngay').value) != null; $i('cs-gio').classList.toggle('sai', !a); $i('cs-ngay').classList.toggle('sai', !b); return a && b; };
  function tinhGio() {
    if (!kiemGio()) return null;
    const g = chuanGio($i('cs-gio').value), n = (chuanNgay($i('cs-ngay').value) || homNay()).split('/').map(Number), x = nowHIS();
    const [a, b] = g ? g.split(':').map(Number) : [x.getHours(), x.getMinutes()];
    return new Date(n[2], n[1] - 1, n[0], a, b, 0, 0);
  }
  function veBNc() {
    const b = $i('cs-bn'), o = (t, v) => v && h('span', {}, h('b', {}, t + ': '), v); b.innerHTML = '';
    b.append(...(HC ? [o('Mã BN', HC.maBN || '(lưới không có)'), h('b', {}, HC.hoTen), o('Năm sinh', HC.namSinh), o('Giới tính', HC.gioiTinh), o('Mã BA', HC.maBA)].filter(Boolean) : ['Chưa chọn bệnh nhân.']));
  }
  function veNhac() {
    const e = $i('cs-nhac'), p = phieuCh(), l = dongCh(), n = Object.keys(sua).length; let t, canh = false;
    if (viec && viec.loai === 'doc') t = viec.to ? '⏳ Đang đọc tờ điều trị và phiếu PTTT trên HIS…' : '⏳ Đang đọc phiếu trên HIS…';
    else if (p && !p.trong) {
      t = 'Đang hiện ' + tenNguon(p.nguon) + (p.ma ? ' (' + p.ma + ')' : '') + '. ' + (!l ? 'Bấm + Thêm ở cột xanh để sửa và chạy.' : (ui.layTo ? 'Nền xanh lấy từ tờ điều trị, nền vàng là ô bạn sửa' + (n ? ' (' + n + ' ô)' : '') + ', nền đỏ còn thiếu. Ô không màu giữ số liệu phiếu này.' : n ? 'Đã sửa ' + n + ' ô (nền vàng), sẽ ghi vào phiếu mới. Ô khác giữ nguyên số liệu này.' : 'Chưa sửa ô nào: phiếu mới sẽ giữ nguyên số liệu này.'));
      canh = !!l && !n && !ui.layTo;
    } else if (n) { t = 'Dòng này có ' + n + ' ô đã sửa, sẽ ghi vào phiếu mới.'; } else t = '';
    e.textContent = t; e.className = canh ? 'canh' : ''; e.style.display = t ? '' : 'none';
    $i('cs-ten').textContent = l ? (l.bn ? l.bn.hoTen : l.name) : '';
    $i('cs-chay').disabled = !l || dangChayPhieu(); $i('cs-luu').disabled = !l || dangChayPhieu(); $i('cs-xoa').disabled = !n || dangChayPhieu();
    $i('cs-doc').disabled = !HC || !!viec; $i('cs-doc').textContent = p ? '📥 Đọc lại' : '📥 Đọc phiếu'; $i('cs-dung').disabled = !viec;
  }
  function veNguon() {
    const s = $i('cs-nguon'), p = phieuCh(); s.innerHTML = '';
    s.append(h('option', { value: '' }, 'gần nhất' + (p && !p.trong && !p.chonTay && p.nguon.t != null ? ' (' + fmt(new Date(p.nguon.t)) + ')' : '')));
    if (p && !p.trong) p.tatCa.forEach((x, i) => s.append(h('option', { value: String(i + 1) }, x.t == null ? 'dòng ' + (i + 1) : fmt(new Date(x.t)))));
    s.value = p && p.chonTay ? String(p.tatCa.findIndex((x) => x.chu === p.nguon.chu) + 1) : ''; s.disabled = !p || p.trong || !!viec;
  }
  function veTo() {
    const s = $i('cs-to'), t = $i('cs-totin'), k = toCh(), them = (c, x) => t.append(h('span', { class: c }, x)); s.innerHTML = ''; t.innerHTML = '';
    s.append(h('option', { value: '' }, 'tờ: tự chọn' + (k && k.to && !k.tay ? ' (' + gioPhut(k.to.gio) + ')' : ''))); if (k) k.ds.forEach((x) => s.append(h('option', { value: x.ma }, gioPhut(x.gio) + (x.so ? ' · ' + x.so : ''))));
    s.value = (k && k.tay) || ''; if (s.selectedIndex < 0) s.value = ''; s.style.display = ui.layTo ? '' : 'none'; s.disabled = !k || !!viec;
    if (!ui.layTo) { them('cam', 'Đang tắt: phiếu mới giữ số liệu buổi trước, trừ ô bạn sửa.'); return; }
    if (!k) { them('', viec && viec.to ? 'đang đọc…' : HC ? 'chưa đọc, script sẽ đọc lúc chạy' : ''); return; }
    if (k.loi) { them('do', k.loi); return; }
    if (k.to) them('', 'Tờ ' + fmt(k.to.gio) + (k.to.so ? ' · ' + k.to.so : '')); if (k.pttt) them('', ' · lọc ' + gioH(k.pttt.bd) + ' → ' + gioH(k.pttt.kt));
    if (k.thieu.length) them('do', ' · Thiếu: ' + k.thieu.map((x) => x.nhan).join(', ') + ' (' + [...new Set(k.thieu.map((x) => x.ly).filter(Boolean))].join('; ') + ')');
    k.ghiChu.forEach((x) => them('cam', ' · ⚠ ' + x));
    const g = tinhGio(); if (g && !toConDung(k, g)) them('cam', ' · sẽ đọc lại lúc chạy');
  }
  function mauO(p, f) { const k = toCh(), co = !!(k && k.gt[f.key]); f.els.forEach((x) => { x.classList.toggle('cs-sua', !!sua[f.key]); x.classList.toggle('cs-to', co && !sua[f.key]); x.classList.toggle('cs-thieu', !!k && !co && !sua[f.key] && O_TO.some((y) => y.key === f.key)); }); }
  function apTo() { const p = phieuCh(); if (!p || p.trong) return; O_TO.forEach((x) => { const f = p.truong.find((y) => y.key === x.key); if (!f) return; const nen = nenO(f); if (sua[f.key] && khopGT(sua[f.key].v, nen)) delete sua[f.key]; if (!sua[f.key]) datGiaTri(f, nen, f.els); mauO(p, f); }); }
  let vung = null;
  function vePhieu() {
    const cu = $i('cs-phieu'), moi = h('div', { id: 'cs-phieu' }), p = phieuCh(), l = dongCh(); vung = null;
    if (!p || p.trong) {
      moi.append(h('div', { style: 'padding:24px 12px;text-align:center;color:#546e7a' }, !HC ? 'Chọn bệnh nhân ở cột đỏ, hoặc một dòng ở cột xanh.' : p ? 'Bệnh nhân này chưa có phiếu "' + TEN_PHIEU + '". Tạo phiếu đầu tiên bằng tay trên HIS rồi bấm 📥 Đọc lại.' : viec && viec.loai === 'doc' ? 'Đang mở phiếu gần nhất của bệnh nhân trên HIS…' : 'Chưa đọc phiếu của bệnh nhân này. Bấm 📥 Đọc phiếu để xem và sửa số liệu trước khi sao chép.'));
      cu.replaceWith(moi); return;
    }
    const goc = moi.attachShadow({ mode: 'open' }); vung = goc;
    goc.append(...p.css.map((x) => x.cloneNode(true)), h('style', {}, ':host{font:13px/1.4 Arial,sans-serif;color:#222}.cs-goc{pointer-events:auto}.cs-goc input:not([type=checkbox]):not([type=radio]),.cs-goc select,.cs-goc textarea{max-width:100%;color:#222;background:#fff}.cs-goc input:disabled,.cs-goc select:disabled,.cs-goc textarea:disabled{background:#f3f5f6!important;color:#455a64!important}.cs-goc .cs-sua{background:#fff176!important;outline:2px solid #f9a825!important}.cs-goc .cs-to{background:#c8e6c9!important;outline:2px solid #43a047!important}.cs-goc .cs-thieu{background:#ffcdd2!important;outline:2px solid #c62828!important}.cs-goc input[type=radio].cs-sua,.cs-goc input[type=checkbox].cs-sua{outline-offset:2px}'), h('div', { class: 'cs-goc' }, p.cay));
    p.truong.forEach((f) => {
      const s = sua[f.key]; datGiaTri(f, s ? s.v : nenO(f), f.els);
      if (s && khopGT(giaTri(f), nenO(f)) && (!ui.layTo || toCh() || !O_TO.some((y) => y.key === f.key))) delete sua[f.key];
      f.els.forEach((e) => { e.disabled = f.khoa || !l; e.readOnly = false; e.title = f.nhan; }); mauO(p, f);
    });
    const doi = (e) => {
      const f = p.truong.find((x) => x.els.includes(e.target)); if (!f) return;
      const v = giaTri(f); if (khopGT(v, nenO(f)) && (!ui.layTo || toCh() || !O_TO.some((y) => y.key === f.key))) delete sua[f.key]; else { sua[f.key] = { v, nhan: f.nhan }; if (f.loai === 'select') sua[f.key].chu = gon((f.els[0].selectedOptions[0] || {}).textContent); if (f.loai === 'check') sua[f.key].chu = v ? 'có' : 'không'; if (f.chu) sua[f.key].chu = (f.chu.find((x) => x[0] === v) || [])[1] || v; }
      mauO(p, f); ban = true; veNhac(); veXanh();
    };
    goc.addEventListener('input', doi); goc.addEventListener('change', doi);
    cu.replaceWith(moi);
  }
  function veHet() { veDo(); veXanh(); veBNc(); veNguon(); veTo(); vePhieu(); veNhac(); }

  /* ===== Việc: đọc, chạy ===== */
  const tntBan = () => { const x = $i('hisad-runbox'); return !!x && hien(x) && /^\s*(⏳|⏸)/.test(x.textContent); };
  const popKhac = () => [...document.querySelectorAll('.jBox-wrapper iframe, .ui-dialog iframe, [id^="jBoxID"] iframe')].filter((f) => hien(f) && f !== timKhung(KHUNG_DS)).length > 0;
  function doc(chonTay, chiTo, tayTo) {
    if (viec || !HC) return;
    if (tntBan()) { log('⚠ Script Thận Nhân Tạo đang chạy – chờ xong rồi đọc phiếu'); return; }
    if (popKhac()) { log('⚠ Đang có popup khác mở trên HIS – đóng popup đó rồi bấm 📥 Đọc phiếu'); return; }
    const bn = HC, khi = tinhGio() || nowHIS(), v = { loai: 'doc' }; dung = false; viec = v; v.to = !!chiTo;
    log(chiTo ? '📥 Đọc tờ điều trị của BN đang chọn' : '📥 Đọc phiếu của BN đang chọn');
    v.p = (async () => {
      try {
        await layGioHIS(); const khi = tinhGio() || nowHIS();
        if (!chiTo) { const p = await docPhieu(bn, khi, chonTay); phieuBN.set(bn.key, p); toBN.delete(bn.key); log('✔ Đã đọc ' + tenNguon(p.nguon) + ', ' + p.truong.length + ' ô'); }
        if (ui.layTo) {
          if (!chiTo) { v.to = true; veNguon(); vePhieu(); veTo(); veNhac(); }
          const t = await docTo(bn, khi, tayTo); toBN.set(bn.key, t); log(t.loi ? '⚠ ' + t.loi : t.thieu.length ? '⚠ Tờ điều trị còn thiếu ' + t.thieu.length + ' ô' : '✔ Đã lấy đủ 6 ô từ tờ điều trị và phiếu PTTT');
        }
      }
      catch (e) {
        if (e && e.trong) phieuBN.set(bn.key, { trong: true });
        const huy = dung; dung = false; try { await dongPop(); } catch (e2) { log('⚠ ' + e2.message); }
        if (!huy) log('✖ Chưa đọc được ' + (v.to ? 'tờ điều trị: ' : 'phiếu: ') + ((e && e.message) || e));
      } finally { viec = null; veNguon(); if (v.to) apTo(); else vePhieu(); veTo(); veNhac(); veXanh(); }
    })();
    veNguon(); veTo(); if (!phieuCh()) vePhieu(); veNhac();
  }
  async function chayDongNo(no) {
    if (viec && viec.loai === 'chay') { log('⚠ Đang chạy phiếu – chờ xong hoặc bấm ⛔ Dừng'); return; }
    if (no !== selNo || !cuaBN(dongCh() || {}, HC)) { const tu = ui.tuDoc; ui.tuDoc = false; let ok; try { ok = await chonDong(no); } finally { ui.tuDoc = tu; } if (!ok || selNo !== no) return; }
    await chay();
  }
  let sapChay = false;
  async function chay() { if (sapChay || (viec && viec.loai === 'chay')) return; sapChay = true; try { await chay2(); } finally { sapChay = false; } }
  async function chay2() {
    const l = dongCh(); if (!l) { alert('Chọn 1 dòng ở cột xanh trước.'); return; }
    if (!l.bn) { alert('Dòng chưa gắn BN – chọn BN ở cột đỏ, chuột phải dòng → Gắn BN.'); return; }
    if (tntBan()) { alert('Script Thận Nhân Tạo đang chạy. Chờ xong rồi bấm lại.'); return; }
    await huyDoc();
    const r = timBN(l.bn); if (!r.x) { alert('✖ ' + r.loi + '.'); return; }
    if (!cungBN(HC, r.x)) { HC = r.x; veHet(); }
    if (!(await layGioHIS(true)) && !gon($i('cs-gio').value)) { veGioHIS(); alert('Chưa lấy được giờ HIS nên script không tự đặt giờ phiếu mới.\n\nGõ giờ vào ô Giờ phiếu mới, hoặc thử lại sau.'); return; }
    veGioHIS();
    const khi = tinhGio(); if (!khi) { alert('Giờ hoặc ngày phiếu mới không đúng – gõ giờ 0730, ngày 2812.'); return; }
    if (popKhac()) { alert('Đang có popup khác mở trên HIS – lưu hoặc đóng popup đó rồi bấm lại.'); return; }
    const p = phieuCh(), KQ = [], v = { loai: 'chay', bn: HC, khi, sua: JSON.parse(JSON.stringify(sua)), phieu: p && !p.trong ? p : null, suaNgay: ui.suaNgay, layTo: ui.layTo, to: toBN.get(HC.key) || null, coTo: (t) => toBN.set(HC.key, t) };
    const ten = HC.hoTen, key = HC.key; dung = false; viec = v; luot++; l.loi = false; kqBox.style.display = 'none';
    veNhac(); overlay.style.display = 'none'; veNoi('chay', ten);
    let loi = '';
    try { await chayPhieu(v, KQ); }
    catch (e) { const s = String((e && e.message) || e); loi = s.charAt(0).toUpperCase() + s.slice(1) + (v.daCopy ? '' : v.daLuu ? '. Đã bấm Lưu nên xem lại lưới phiếu trước khi chạy lại.' : '. Chưa lưu gì lên HIS.'); KQ.push(['✖', loi]); }
    finally {
      viec = null; dung = false; if (v.daCopy) { l.xong = fmt(khi); ban = false; if (Object.keys(v.sua).length) { l.data = v.sua; l.ngayData = homNay(); } }
      if (v.daCopy) phieuBN.delete(key); l.loi = KQ.some((x) => x[0] === '✖'); luuLines();
      log((l.loi ? '✖ Chưa xong: ' : '✔ Xong: ') + KQ.filter((x) => x[0] === (l.loi ? '✖' : '✔')).map((x) => x[1]).join('; '));
      veNoi(l.loi ? 'loi' : KQ.some((x) => x[0] === '⚠') ? 'canh' : 'xong', ten); veKQ(KQ, ten); veHet();
    }
  }
  function veNoi(st, ten) {
    noi.style.background = { chay: '#43a047', loi: '#c62828', canh: '#e65100', xong: '#1565c0' }[st];
    noi.textContent = { chay: '⏳ Đang sao chép phiếu: ' + ten + '  (bấm ô này = dừng)', loi: '✖ Chưa xong – bấm để về bảng: ' + ten, canh: '⚠ Xong, có cảnh báo – bấm để về bảng: ' + ten, xong: '✔ Xong – bấm để về bảng: ' + ten }[st];
    noi.style.display = 'block'; fab.style.display = 'none';
  }
  function veKQ(KQ, ten) {
    const mau = { '✖': '#c62828', '⚠': '#e65100', '✔': '#2e7d32' }; kqBox.innerHTML = '';
    kqBox.style.borderColor = KQ.some((x) => x[0] === '✖') ? '#c62828' : KQ.some((x) => x[0] === '⚠') ? '#e65100' : '#2e7d32';
    kqBox.append(h('button', { type: 'button', class: 'cs-nut cs-nho cs-nt', style: 'float:right;margin-left:8px', onclick: () => { kqBox.style.display = 'none'; } }, 'Đóng'), h('div', { style: 'font-weight:bold;margin-bottom:6px' }, ten), ...KQ.map(([a, t]) => h('div', { style: 'margin:3px 0;color:' + (mau[a] || '#455a64') }, a + ' ' + t)));
    kqBox.style.display = 'block';
  }
  function moBang() {
    noi.style.display = 'none'; kqBox.style.display = 'none'; fab.style.display = ''; overlay.style.display = 'flex'; taiBN(); layGioHIS().then(veGioHIS);
    const s = bnDangChon();
    if (!viec && s && s.hoTen && !cungBN(s, HC) && !ban) { HC = s; const c = lines.filter((l) => cuaBN(l, s)); selNo = c.length === 1 ? c[0].no : 0; napDong(); veHet(); } else veNhac();
    $i('cs-modal').tabIndex = -1; $i('cs-modal').focus({ preventScroll: true });
  }
  function dongBang() { overlay.style.display = 'none'; }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && overlay.style.display === 'flex' && !overlay.contains(e.target)) { if ($i('cs-menu')) $i('cs-menu').remove(); else dongBang(); } });

  fab.addEventListener('click', moBang);
  noi.addEventListener('click', () => { if (dangChayPhieu()) { if (confirm('Dừng việc đang chạy?')) dung = true; return; } moBang(); });
  $i('cs-dong').addEventListener('click', dongBang);
  $i('cs-dung').addEventListener('click', () => { if (viec) { dung = true; log('⛔ Đang dừng…'); } });
  $i('cs-bn-lai').addEventListener('click', taiBN); $i('cs-bn-tim').addEventListener('input', veDo); $i('cs-ln-tim').addEventListener('input', veXanh);
  $i('cs-ln-all').addEventListener('click', () => { tatCa = !tatCa; veXanh(); });
  $i('cs-ln-them').addEventListener('click', () => {
    if (dangChayPhieu()) return;
    if (!HC) { alert('Chọn BN ở cột đỏ trước.'); return; }
    if (!hoiLuu()) return;
    const l = { no: soMoi(), name: 'Phiếu theo dõi', tg: '', bn: anhBN(HC), data: {}, ngayData: '' }; lines.push(l); luuLines(); selNo = l.no; napDong(); veHet(); $i('cs-gio').focus();
  });
  ['cs-gio', 'cs-ngay'].forEach((id) => { const e = $i(id); e.addEventListener('input', () => { ban = !!dongCh(); kiemGio(); }); e.addEventListener('blur', () => { const v = (id === 'cs-gio' ? chuanGio : chuanNgay)(e.value); if (v) e.value = v; kiemGio(); veTo(); }); });
  $i('cs-luu').addEventListener('click', luuDong);
  $i('cs-xoa').addEventListener('click', () => { sua = {}; ban = true; vePhieu(); veNhac(); veXanh(); });
  $i('cs-doc').addEventListener('click', () => { const p = phieuCh(); doc(p && p.chonTay ? p.nguon.chu : ''); });
  $i('cs-nguon').addEventListener('change', (e) => { const p = phieuCh(); if (!p) return; doc(e.target.value ? p.tatCa[+e.target.value - 1].chu : ''); });
  $i('cs-to').addEventListener('change', (e) => doc('', true, e.target.value));
  $i('cs-layto').checked = !!ui.layTo; $i('cs-layto').addEventListener('change', (e) => { ui.layTo = e.target.checked; luuJSON(K_UI, ui); vePhieu(); veTo(); veNhac(); veXanh(); if (ui.layTo && !toCh() && phieuCh() && !phieuCh().trong) doc('', true); });
  function veGioHIS() { const e = $i('cs-giohis'); e.textContent = chuGioHIS(); e.className = LECH == null ? 'do' : ''; }
  setInterval(() => { if (tntBan()) toBN.clear(); if (overlay.style.display === 'flex') { layGioHIS().then(veGioHIS); } }, 5000);
  layGioHIS().then(() => { veGioHIS(); veXanh(); });
  $i('cs-chay').addEventListener('click', chay);
  [['cs-tudoc', 'tuDoc'], ['cs-suangay', 'suaNgay']].forEach(([id, k]) => { $i(id).checked = !!ui[k]; $i(id).addEventListener('change', (e) => { ui[k] = e.target.checked; luuJSON(K_UI, ui); }); });
  $i('cs-copy').addEventListener('click', async () => {
    const t = 'Chăm Sóc Thận Nhân Tạo ' + VER + '\n' + nhatKy.join('\n'), b = $i('cs-copy'); let ok = false;
    try { await navigator.clipboard.writeText(t); ok = true; } catch (_) { const a = h('textarea'); a.value = t; $i('cs-modal').append(a); a.select(); try { ok = document.execCommand('copy'); } catch (_) {} a.remove(); }
    b.textContent = ok ? 'Đã copy' : 'Không copy được'; setTimeout(() => { b.textContent = 'Copy log'; }, 1500);
  });
  napDong(); veHet();
})();
