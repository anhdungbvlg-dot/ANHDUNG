// ==UserScript==
// @name         Chăm Sóc Thận Nhân Tạo
// @namespace    https://bvbacgiang.vncare.vn/cham-soc-than-nhan-tao
// @version      0.4.2
// @description  VNPT HIS – trang Điều trị ngoại trú (loaitiepnhan=3): cột đỏ = BN trên lưới HIS, đếm ai xong, thiếu số, chưa làm, ai vừa lọc hôm qua thì thu gọn; cột xanh = Phiếu Mẫu dùng chung và 3 phiếu của mỗi BN; khung giữa = phiếu "Theo dõi bệnh nhân lọc máu". Chọn BN thì tự đọc tờ điều trị lên bảng; một nút để tạo, điền tiếp, cập nhật phiếu theo Phiếu Mẫu, mẫu thuốc HIS và tờ điều trị, tự tính siêu lọc từ cân khô. Không ký số. Khoá theo tháng.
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

  const SCRIPT_VERSION = '0.4.2', THANG_PHAT_HANH = '2027-01';
  const VER = (typeof GM_info !== 'undefined' && GM_info.script && GM_info.script.version) || SCRIPT_VERSION;
  const UW = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;
  const K_MAU = 'cstnt.mau.v1', K_PH = 'cstnt.phieu.v2', K_M3 = 'cstnt.mau3.v1', K_DSM = 'cstnt.dsmau.v1', K_CK = 'cstnt.cankho.v1', K_ND = 'cstnt.ndmau.v1';
  const docJSON = (k, d) => { try { const v = GM_getValue(k, ''); return v ? JSON.parse(v) : d; } catch (_) { return d; } };
  const luuJSON = (k, v) => GM_setValue(k, JSON.stringify(v));

  const TEN_PHIEU = 'Theo dõi bệnh nhân lọc máu';
  const NUT_DIEU_TRI = '#toolbarIdbtnTreat';
  const MUC_THEM_PHIEU = '#toolbarIdtreat_themphieu';
  const KHUNG_DS = { id: 'divDlgThemPhieuifmView', src: 'NTU02D204_ThemPhieu' };
  const LUOI = 'grdDanhSach';
  const SO_PHIEU = 3;
  const PHUT_LOC = 240;
  const ML_MOI_KG = 1000, ML_CONG_THEM = 500, SO_GIO_LOC = 4;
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
  const trangDS = () => { const d = trangKhung(KHUNG_DS); return d && d.getElementById(LUOI) && d.getElementById('btnTaoMoi') ? d : null; };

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
      buong: g('TENBUONG', 'BUONG', 'TENGIUONG', 'GIUONG'), id: g('BENHNHANID'), kb: g('KHAMBENHID'), hsba: g('HOSOBENHANID'), key: g('KHAMBENHID') || g('MABENHNHAN', 'MABN') || tr.id,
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
  function chuTrang(d) {
    const w = d.createTreeWalker(d.body, 4), o = [];
    while (w.nextNode()) { const e = w.currentNode.parentElement; if (e && !e.closest('.ui-jqgrid, select, script, style, #alertify')) o.push(w.currentNode.data); }
    return gon(o.join(' '));
  }
  const chuanTen = (x) => ' ' + boDau(x).replace(/[^a-z0-9]+/g, ' ').trim() + ' ';
  function saiBN(d, bn) {
    const chu = chuanTen(chuTrang(d));
    if (chu.includes(chuanTen(bn.hoTen))) return false;
    return docLuoi().ds.some((y) => y.hoTen.includes(' ') && boDau(y.hoTen) !== boDau(bn.hoTen) && chu.includes(chuanTen(y.hoTen)));
  }
  const O_MA = '#txtMABENHNHAN, #txtMABN, #txtMA_BENHNHAN, #lblMABENHNHAN, #lblMABN';
  function maTrang(d) {
    const e = d.querySelector(O_MA), v = e ? gon(e.value || e.textContent).replace(/^.*:\s*/, '') : '';
    if (/^[A-Z]{0,4}\d{5,}$/i.test(v)) return v;
    const m = boDau(chuTrang(d)).match(/\bma (?:bn|benh nhan)\s*:?\s*([a-z]{0,4}\d{5,})\b/);
    return m ? m[1].toUpperCase() : '';
  }
  function namTrang(d) {
    const e = d.querySelector('#txtNAMSINH, #txtNGAYSINH, #lblNAMSINH'), v = e ? gon(e.value || e.textContent) : '', a = (v.match(/(19|20)\d{2}/) || [''])[0];
    if (a) return a;
    const m = boDau(chuTrang(d)).match(/\b(?:nam sinh|ngay sinh)\s*:?\s*(?:\d{1,2}\/\d{1,2}\/)?((?:19|20)\d{2})\b/);
    return m ? m[1] : '';
  }
  const idAn = (d, ten) => { const e = [...d.querySelectorAll('input')].find((x) => new RegExp('(^|[^A-Z])' + ten + '$').test(x.id || x.name || '')); return e && /^\d+$/.test(gon(e.value)) ? gon(e.value) : ''; };
  function lechMa(ma, bn) {
    const sach = (x) => String(x || '').replace(/[^0-9A-Za-z]/g, '').toUpperCase(), so = (x) => sach(x).replace(/^[A-Z]+/, '').replace(/^0+/, '');
    if ([bn.maBN, bn.maBA, bn.id, bn.kb, bn.hsba].some((x) => !!x && (sach(x) === sach(ma) || (so(x).length >= 5 && so(x) === so(ma))))) return false;
    return bn.maBN ? true : null;
  }
  let tu = null, choTu = null;
  const hoiDoc = (m, ngan) => { if (tu && !viec) throw Object.assign(new Error(ngan), { nhac: 1 }); return confirm(m); };
  let daHoiTrung = '';
  async function kiemBN(d, bn, ten) {
    let ma = '', cu = ''; await cho(() => { ma = maTrang(d); return ma; }, 1200);
    if (ma) {
      const l = lechMa(ma, bn);
      if (l) throw new Error(ten + ' là của Mã BN khác, không phải ' + bn.hoTen + ' (' + (bn.maBN || bn.id) + ')');
      if (l === false) cu = 'Mã BN';
    }
    const id = idAn(d, 'BENHNHANID');
    if (id && bn.id) { if (id !== bn.id) throw new Error(ten + ' là của bệnh nhân khác, không phải ' + bn.hoTen); cu = cu || 'mã bệnh nhân ẩn'; }
    const o = d.querySelector('#txtTENBENHNHAN, #txtTENBN, #txtHOTEN'), t = o ? gon(o.value || o.textContent) : '';
    if ((t && !chuanTen(t).includes(chuanTen(bn.hoTen))) || (!t && saiBN(d, bn))) throw new Error(ten + ' là của bệnh nhân khác, không phải người đang chọn');
    if (!cu) {
      const nam = namTrang(d);
      if (nam && bn.namSinh && nam !== bn.namSinh) throw new Error(ten + ' ghi năm sinh khác với ' + bn.hoTen + ' trên lưới');
      const trung = docLuoi().ds.filter((y) => !cungBN(y, bn) && boDau(y.hoTen) === boDau(bn.hoTen)), ro = nam && bn.namSinh && trung.every((y) => y.namSinh && y.namSinh !== bn.namSinh);
      if (trung.length && !ro && daHoiTrung !== bnKhoa(bn)) {
        if (!confirm('Trên lưới có ' + (trung.length + 1) + ' người cùng tên ' + bn.hoTen + ', mà ' + ten + ' không hiện Mã BN.\n\nScript đang chọn Mã BN ' + (bn.maBN || '(không có)') + (bn.namSinh ? ', năm sinh ' + bn.namSinh : '') + '.\n\nOK = đúng người này, chạy tiếp\nHuỷ = dừng')) throw new Error('bạn chọn dừng vì có người trùng tên');
        daHoiTrung = bnKhoa(bn);
      }
      cu = 'tên' + (nam ? ', năm sinh' : '') + ' và dòng trên lưới (popup không có Mã BN)';
    }
    khopChon(bn);
    log('  ' + ten + ': đúng BN theo ' + cu);
  }

  const cacDong = (d) => [...d.querySelectorAll('#' + LUOI + ' tr.jqgrow')];
  const cacO = (tr) => [...tr.children].filter((td) => !td.classList.contains('jqgrid-rownum') && !/_(cb|rn|stt|rownum)$/i.test(td.getAttribute('aria-describedby') || '') && !td.querySelector('input[type=checkbox]')).map((td) => gon(td.textContent));
  const chuDong = (tr) => cacO(tr).join(' | ');
  const tenLoai = (o) => boDau(String(o.textContent).replace(/^\s*\(\s*\d+\s*\)/, ''));
  function dongPhieu(d) {
    const ds = cacDong(d), loc = ds.filter((tr) => cacO(tr).some((o) => boDau(o) === TEN_KD));
    if (loc.length || !ds.length) return loc;
    const c = d.getElementById('cboDANHSACH'), op = c && c.selectedOptions && c.selectedOptions[0];
    if (!op || tenLoai(op) !== TEN_KD) return [];
    const khac = new Set([...c.options].map(tenLoai).filter((x) => x && x !== TEN_KD));
    return ds.some((tr) => cacO(tr).some((o) => khac.has(boDau(o)))) ? [] : ds;
  }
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
  function xepNguon(ds, khi) {
    const m = khi.getTime(), so = (t) => (t == null ? -Infinity : t <= m ? t : -t);
    return ds.map((r) => ({ chu: chuDong(r), t: gioPhieu(r, khi) })).sort((a, b) => so(b.t) - so(a.t));
  }
  const tenNguon = (x) => (x.t == null ? 'phiếu đã chọn' : 'phiếu ' + fmt(new Date(x.t)));
  const bamChu = (s) => { let a = 5381, b = 52711; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = (a * 33) ^ c; b = (b * 33) ^ c; } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
  const maSo = (tr) => cacO(tr).flatMap((o) => o.replace(/\d{1,2}\/\d{1,2}\/\d{4}(\s+\d{1,2}:\d{2}(:\d{2})?)?/g, ' ').match(/\d{4,}/g) || []);
  const chupLuoi = (d) => { const ds = cacDong(d); return { dau: ds.map((r) => bamChu(chuDong(r))), ma: [...new Set(ds.flatMap(maSo))] }; };
  function dongMoi(d, truoc, boMa) {
    const ma = new Set(truoc.ma), tat = cacDong(d), dau = new Map(tat.map((r) => [r, bamChu(chuDong(r))])), dem = (x) => tat.filter((r) => dau.get(r) === x).length, cu = (x) => truoc.dau.filter((y) => y === x).length;
    const ds = tat.filter((r) => !(boMa || []).some((m) => m && dongCoMa(r, m)));
    const a = ds.filter((r) => dem(dau.get(r)) > cu(dau.get(r)));
    const b = ds.filter((r) => maSo(r).some((x) => !ma.has(x)));
    if (a.length === 1 && (b.length !== 1 || b[0] === a[0])) return a;
    if (a.length !== 1 && b.length === 1) return b;
    return a.length ? a : b;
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
    const chu = chuDong(tr), id = tr.id, tim = () => { const x = cacDong(d).filter((r) => chuDong(r) === chu); return x.length < 2 ? x[0] : x.find((r) => r.id === id); };
    const dat = () => { const s = dongDangTich(d), r = tim(); return s.length === 1 && s[0] === r; };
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
    await choMang(d, 15000);
    let cu = null, tu = Date.now();
    await cho(() => { const s = cacDong(d).map((r) => r.id + r.textContent.length).join(','); if (s !== cu) { cu = s; tu = Date.now(); } return Date.now() - tu >= 400; }, 8000);
  }
  async function hienHet(d, id) {
    const $ = jqDoc(d), e = d.getElementById(id); if (!$ || !$.fn || !$.fn.jqGrid || !e) return true;
    const gp = (k) => { try { return $(e).jqGrid('getGridParam', k); } catch (_) { return null; } };
    const dem = () => e.querySelectorAll('tr.jqgrow').length, tong = () => Number(gp('records')) || 0, du = () => tong() <= dem();
    if (du()) return true;
    const co = tong(), pg = String(gp('pager') || '').replace(/^#/, ''), sel = d.querySelector('#pager_' + id + '_center select, #pager_' + id + ' select.ui-pg-selbox') || (pg && d.getElementById(pg) && d.getElementById(pg).querySelector('select'));
    log('  lưới #' + id + ' có ' + co + ' dòng, đang hiện ' + dem() + ' → hiện hết');
    const yen = async () => { await choMang(d, 15000); await cho(du, 8000); await sleep(200); };
    if (sel && sel.options.length) {
      const so = [...sel.options].map((o) => o.value).filter((v) => /^\d+$/.test(v)).sort((a, b) => a - b), v = so.find((x) => +x >= co) || so[so.length - 1];
      if (v && v !== sel.value) { ghi(sel, v); await yen(); }
    }
    if (!du()) { try { $(e).jqGrid('setGridParam', { rowNum: co + 50, page: 1 }).trigger('reloadGrid'); } catch (_) {} await yen(); }
    log('  lưới #' + id + ': ' + dem() + '/' + tong() + ' dòng');
    return du();
  }

  async function moThemPhieu() {
    const nut = await cho(() => { const b = document.querySelector(NUT_DIEU_TRI); return hien(b) && b; }, 5000, 'nút Điều trị (' + NUT_DIEU_TRI + ')');
    const li = document.querySelector(MUC_THEM_PHIEU), a = document.querySelector(MUC_THEM_PHIEU + ' > a');
    if (!li || !a) throw new Error('không thấy mục "Thêm phiếu" (' + MUC_THEM_PHIEU + ')');
    log('  Bấm Điều trị → Thêm phiếu');
    if (!hien(a)) { bam(nut); await cho(() => hien(a), 1200); }
    const $ = jqOf(UW);
    const coTap = (e) => { try { return !!($._data(e, 'events') || {}).tap; } catch (_) { return false; } };
    const oTap = $ ? [a, li].find(coTap) : null;
    if (oTap) $(oTap).trigger('tap'); else bam(a);
    const daMo = () => timKhung(KHUNG_DS);
    const nghe = ngheThongBao([document]);
    try {
      const loiHIS = () => { nghe.doc(); const m = nghe.moi.find((x) => laLoi(x.k)); if (m) throw new Error('HIS báo khi mở Thêm phiếu: "' + m.t + '"'); };
      if (!(await cho(() => { loiHIS(); return daMo(); }, 10000))) {
        log('  chưa thấy popup → bấm lại một lần');
        if ($) { try { $(li).trigger('tap'); } catch (_) {} }
        await cho(() => { loiHIS(); return daMo(); }, 20000, 'popup "HIS-Thêm phiếu"');
      }
    } finally { nghe.tat(); }
  }

  function datChon(sel, op) {
    const d = sel.ownerDocument, $ = jqDoc(d);
    if ($) {
      $(sel).val(op.value).trigger('input').trigger('change');
      if ($(sel).data('select2')) $(sel).trigger({ type: 'select2:select', params: { data: { id: op.value, text: op.textContent } } });
    } else { sel.value = op.value; sel.dispatchEvent(new d.defaultView.Event('change', { bubbles: true })); }
  }
  async function chonLoai(d) {
    const cbo = await cho(() => { const c = d.getElementById('cboDANHSACH'); return c && c.options.length > 1 && c; }, 20000, 'danh sách loại phiếu (#cboDANHSACH)');
    const op = [...cbo.options].find((o) => tenLoai(o) === TEN_KD);
    if (!op) throw new Error('danh sách loại phiếu không có "' + TEN_PHIEU + '"');
    const so = (op.textContent.match(/^\s*\(\s*(\d+)\s*\)/) || [])[1];
    log('  Chọn loại phiếu "' + gon(op.textContent) + '"');
    if (cbo.value !== op.value) datChon(cbo, op);
    if (cbo.value !== op.value) throw new Error('HIS không nhận loại phiếu vừa chọn');
    await choLuoiYen(d);
    return so == null ? null : Number(so);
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
    return (!m.ngay || s.includes(p2(d.getDate()) + '/' + p2(d.getMonth() + 1) + '/' + d.getFullYear())) && (!m.gio || new RegExp('(^|[^\\d:])' + p2(d.getHours()) + ':' + p2(d.getMinutes()) + '(\\D|$)').test(s));
  };

  const TEN_NGAY = { datepicker_TGTP: 'Ngày tạo', datepicker_TGTH: 'Ngày thực hiện' };
  const ganLuc = (t, luc) => !!luc && t > luc - 3 * 60000 && t < luc + 5 * 60000;
  const theCT = (d) => d.getElementById('tcctp');
  const maThe = (d) => { const t = theCT(d), m = t && gon(t.textContent).match(/\(\s*([A-Z][A-Z0-9_]*-?\d{3,})\s*\)/i); return m ? m[1] : ''; };
  const soMa = (m) => (String(m || '').match(/\d+$/) || [''])[0];
  const dongCoMa = (tr, ma) => { const n = soMa(ma); return !!n && cacO(tr).some((o) => new RegExp('(^|\\D)' + n + '(\\D|$)').test(o)); };
  const BO_O = '#divDanhSach, .ui-jqgrid, #alertify, .select2-container, .select2-dropdown, .chosen-container, .ui-datepicker, .jBox-wrapper';
  const LOAI_BO = /^(hidden|button|submit|reset|image|file|password)$/i;
  const anSau = (e) => e.tagName === 'SELECT' && (e.classList.contains('select2-hidden-accessible') || (e.nextElementSibling && /chosen-container|select2/.test(e.nextElementSibling.className || '')));
  const laO = (e) => !LOAI_BO.test(e.type || '') && e.id !== 'cboDANHSACH' && e.id !== 'cboTEMPLATE' && !/^gs_/i.test(e.id) && !e.closest(BO_O) && (hien(e) || anSau(e));
  function timGoc(d) {
    const the = theCT(d), a = the && (the.matches('a') ? the : the.querySelector('a') || the), co = (g) => g && [...g.querySelectorAll('input, textarea, select')].some(laO);
    if (a) for (const v of [a.getAttribute('href'), a.dataset.target, a.getAttribute('aria-controls'), the.getAttribute('aria-controls')]) {
      const m = String(v || '').match(/#?([\w-]+)$/), g = m && d.getElementById(m[1]);
      if (g && g !== the && hien(g) && co(g)) return g;
    }
    let tot = null;
    moiTrang(d, []).forEach((x) => {
      const fe = x === d ? null : x.defaultView.frameElement; if (fe && !hien(fe)) return;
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
  const sachNhan = (s) => gon(s).replace(/\(\s*\*\s*\)/g, '').replace(/[:*\s]+$/, '').trim().slice(0, 80);
  const soO = (k) => { const m = String(k || '').match(/_(\d{2,})(?:_(\d+))?$/); return m ? { n: m[1], cot: m[2] || '' } : null; };
  const chuKhung = (k) => { const l = k && (k.querySelector('label') || k); return l ? sachNhan(l.textContent) : ''; };
  function nhanKhung(e) {
    const d = e.ownerDocument, s = soO(e.id), k = (s && d.getElementById('required_' + s.n)) || e.closest('[id^="required_"]');
    return chuKhung(k);
  }
  const TEN_COT = { 1: 'trước lọc', 2: '1h', 3: '2h', 4: '3h', 5: '4h' };
  const RE_NAP = /^(vat tu|thuoc|dich truyen|truyen dich)\b/, tenCap = (nk, cot) => nk.replace(/\s*\(.*$/, '') + (cot === '1' ? ' – tên' : ' – số lượng');
  function tenO(e, nk) {
    const s = soO(e.id); if (!nk) return nhanO(e);
    if (!s || !s.cot) return nk;
    if (RE_NAP.test(boDau(nk))) return tenCap(nk, s.cot);
    return nk + ' – ' + (TEN_COT[s.cot] || 'cột ' + s.cot);
  }
  function nhanO(e) {
    const sach = (n) => gon(n && n.textContent).replace(/\(\s*\*\s*\)|[:*]+\s*$/g, '').trim().slice(0, 60);
    const n = chuLC(e); if (e.type !== 'radio' && n) return n;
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
      ra.push({ key: goc0 && n === 1 ? goc0 : goc0 + '@' + n, loai: e.type === 'checkbox' ? 'check' : e.tagName === 'SELECT' ? 'select' : 'chu', els: [e], idx: [i], khoa: !TEN_NGAY[e.id] && (e.disabled || (e.readOnly && !/date|ngay|TG/i.test(e.id + e.className))) });
    });
    if (!nhanh) ra.forEach((f) => { f.nk = nhanKhung(f.els[0]); f.nhan = tenO(f.els[0], f.nk); });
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

  const veDS = async (d) => { const t = d.getElementById('tabdsp'); if (t && !hien(d.getElementById(LUOI))) { bam(t.querySelector('a') || t); await cho(() => hien(d.getElementById(LUOI)), 6000); } };
  async function moChiTiet(d, tr0, ten) {
    const chu = chuDong(tr0), id = tr0.id;
    await veDS(d);
    const tim = () => { const x = cacDong(d).filter((r) => chuDong(r) === chu); return x.length < 2 ? x[0] : x.find((r) => r.id === id); };
    const tr = tim(); if (!tr) throw new Error('không còn thấy ' + ten + ' trên lưới');
    if (!(await tichMotDong(d, tr))) throw new Error('không chọn được ' + ten + ' trên lưới');
    await choMang(d, 15000);
    const the = theCT(d); if (!the) throw new Error('không thấy thẻ chi tiết phiếu (#tcctp)');
    const oTr = tim() || tr;
    log('  mở thẻ chi tiết của ' + ten);
    bam(the.querySelector('a') || the); await sleep(300);
    let cu = null, tu = Date.now();
    await cho(() => {
      const g = timGoc(d), s = g ? maThe(d) + '|' + cacTruong(g, maThe(d), true).map((f) => f.key + '=' + giaTri(f)).join('|') : null;
      if (s !== cu) { cu = s; tu = Date.now(); }
      const $ = jqDoc(d), im = Date.now() - tu;
      return s && im >= 700 && (!$ || !$.active || im >= 6000) && (dongCoMa(oTr, maThe(d)) || im >= 2500);
    }, 40000, 'nội dung thẻ chi tiết phiếu');
    const ma = maThe(d), goc = timGoc(d);
    return { goc, ma, chac: dongCoMa(oTr, ma), truong: cacTruong(goc, ma), tr: oTr };
  }
  async function xacNhan(d, ct, ten) {
    if (ct.chac) return ct;
    const chu = chuDong(ct.tr), id = ct.tr.id, minh = (r) => chuDong(r) === chu && r.id === id, ds = dongPhieu(d);
    if (ds.length === 1 && minh(ds[0])) { ct.chac = true; return ct; }
    const o = ct.truong.find((f) => f.els[0].id === 'datepicker_TGTP'), t = o && docTG(giaTri(o)), cung = t ? ds.filter((r) => dungGio(r, t)) : [];
    if (cung.length === 1 && minh(cung[0])) { ct.chac = true; return ct; }
    const khac = ds.find((r) => !minh(r)), tr = ct.tr; if (!khac || !ct.ma) return ct;
    log('  lưới không hiện mã phiếu → mở thêm một phiếu khác để đối chiếu');
    const c2 = await moChiTiet(d, khac, 'phiếu đối chiếu'), c3 = await moChiTiet(d, tr, ten);
    c3.chac = c3.ma === ct.ma && !!c2.ma && c2.ma !== ct.ma;
    return c3;
  }

  const RE_KHONG_TO = /chưa có tờ|không có tờ/, dauHoa = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  const TO_KEY = { can: 'textfield_1420', mach: 'textfield_1428_1', ha: 'textfield_1429_1', nhiet: 'textfield_1430_1', bd: 'textfield_1417', kt: 'textfield_1418' };
  const O_TO = [
    { key: TO_KEY.can, nhan: 'Cân trước lọc', khung: 'required_1420', chu: 'can truoc loc' },
    { key: TO_KEY.mach, nhan: 'Mạch trước lọc', khung: 'required_1428', chu: 'mach', hang: 'truoc loc' },
    { key: TO_KEY.ha, nhan: 'Huyết áp trước lọc', khung: 'required_1429', chu: 'huyet ap', hang: 'truoc loc' },
    { key: TO_KEY.nhiet, nhan: 'Nhiệt độ trước lọc', khung: 'required_1430', chu: 'nhiet do', hang: 'truoc loc' },
    { key: TO_KEY.bd, nhan: 'Giờ bắt đầu lọc', khung: 'required_1417', chu: 'gio bat dau loc' },
    { key: TO_KEY.kt, nhan: 'Giờ kết thúc', khung: 'required_1418', chu: 'gio ket thuc' },
  ];
  const UFR = [2, 3, 4, 5].map((k) => 'textfield_1433_' + k), UF = [2, 3, 4, 5].map((k) => 'textfield_1434_' + k), O_UF = UFR.concat(UF);
  const HANG_UF = [{ khung: 'required_1433', chu: /ufr|toc do sieu loc/, nhan: 'Tốc độ siêu lọc UFR' }, { khung: 'required_1434', chu: /luong sieu loc|\buf\b/, nhan: 'Lượng siêu lọc UF' }];
  const O_NAP = [1438, 1439, 1440, 1442, 1443, 1444, 1445].flatMap((n) => ['textfield_' + n + '_1', 'textfield_' + n + '_2']);
  function cotDau(goc, e, chu) {
    const t = [...goc.querySelectorAll('*')].filter((n) => (n.compareDocumentPosition(e) & 4) && gon(n.textContent).length < 40), tim = (c) => t.findIndex((n) => boDau(n.textContent).replace(/[:*]/g, '').trim() === c), i = tim(chu), j = tim('1h');
    return i >= 0 && (j < 0 || i < j);
  }
  function mauLech(d) {
    return O_TO.filter((x) => {
      const e = d.getElementById(x.key), k = d.getElementById(x.khung), nh = k && (k.querySelector('label') || k);
      if (!e || !nh || !boDau(nh.textContent).includes(x.chu)) return true;
      if (!x.hang) return false;
      let p = e; const g = d.getElementById('content_CTPhieu'); while (p.parentElement && p.parentElement !== g && p.parentElement !== d.body) p = p.parentElement;
      return !boDau(p.textContent).includes(x.hang) && !cotDau(g || d.body, e, x.hang);
    }).map((x) => x.nhan + ' (#' + x.key + ')').concat(HANG_UF.filter((x) => { const k = d.getElementById(x.khung); return !k || !x.chu.test(boDau(chuKhung(k))); }).map((x) => x.nhan + ' (#' + x.khung + ')'), O_UF.filter((k) => !d.getElementById(k)).map((k) => '#' + k));
  }

  const RE_DD = /\b(ho (va )?ten|ten (bn|benh nhan|nguoi benh)|ma (bn|benh nhan|nguoi benh|ba|benh an|ho so|y te|dieu tri|luu tru)|so (benh an|ho so|vao vien|luu tru|the|bhyt|cccd|cmnd|dien thoai|dt)|nam sinh|ngay sinh|tuoi|gioi tinh|dia chi|bhyt|cccd|cmnd|dien thoai|nguoi nha|than nhan)\b/;
  const RE_RIENG = /nhom mau|hbsag|\bhcv\b|\bhiv\b|viem gan|di ung|chan doan|tien su/;
  const RE_NV = /dieu duong|bac si|bac sy|ktv|ky thuat vien|nguoi thuc hien|nhan vien|nguoi lap|truong khoa|quan ly/;
  const RE_DO = /\b(can (nang|truoc|sau|thuc|rut)|mach(?! mau)|huyet ap|nhiet do|nhip tho|spo2|sieu loc|nuoc tieu)\b/;
  const trongBang = (k) => { const s = soO(k); return !!s && !!s.cot && +s.n >= 1428 && +s.n <= 1437; };
  const RE_KHO = /^(can|trong luong|can nang) kho\b/, RE_SAU = /^(can|trong luong|can nang) sau\b/;
  const laTG = (f) => boDau(f.nk || f.nhan) === 'thoi gian loc' || /^textfield_1459(_\d+)?$/.test(f.key);
  const docND = () => { const x = docJSON(K_ND, null); return x && x.m && typeof x.m === 'object' ? { m: x.m, hoc: Array.isArray(x.hoc) ? x.hoc : [] } : { m: {}, hoc: [] }; };
  let ND = docND(), napHoc = new Set(ND.hoc);
  const taiND = () => { ND = docND(); napHoc = new Set(ND.hoc); };
  const ndMau = (ten) => (gon(ten) && Object.prototype.hasOwnProperty.call(ND.m, gon(ten)) && ND.m[gon(ten)]) || null;
  const RE_NAP_TEN = /^(vat tu|thuoc|dich truyen|truyen dich)\s*\d+\s*\(ten/, hangO = (k) => { const x = soO(k); return x && x.cot ? x.n : k; };
  const giongThuoc = (f, ds) => { const k = boDau(f.nk || f.nhan), x = soO(f.key); return RE_NAP.test(k) || /dich truyen|truyen dich/.test(k) || (!!x && /^[12]$/.test(x.cot) && +x.n > 1437 && !ds.some((y) => { const z = soO(y.key); return z && z.n === x.n && +z.cot > 2; })); };
  function apHoc(m) {
    if (m) m.truong.forEach((f) => { if (f.nhom || !(napHoc.has(f.key) || RE_NAP_TEN.test(boDau(f.nk)))) return; f.nhom = 'nap'; f.do = f.rieng = false; if (gon(f.v)) f.cu = f.v; f.v = ''; const x = soO(f.key); if (x && x.cot && f.nk) f.nhan = tenCap(f.nk, x.cot); });
    return m;
  }
  function hocMau(ten, n, truoc) {
    taiND(); const cu = ndMau(ten), nay = {}, moi = n.truong.filter((f) => !f.nhom && !f.rieng && !trongBang(f.key) && /^(chu|select)$/.test(f.loai) && gon(giaTri(f)) && giaTri(f) !== truoc[f.key]);
    moi.filter((f) => giongThuoc(f, n.truong)).forEach((f) => n.truong.forEach((x) => { if (!x.nhom && hangO(x.key) === hangO(f.key)) napHoc.add(x.key); }));
    chiaNhom(n.truong); n.truong.forEach((f) => { nay[f.key] = giaTri(f); });
    const x = { luc: nowHIS().getTime(), gt: {}, khac: {} };
    n.truong.forEach((f) => { if (f.nhom === 'nap' && gon(nay[f.key])) x.gt[f.key] = nay[f.key]; });
    moi.forEach((f) => { if (!f.nhom && !f.do) x.khac[f.key] = nay[f.key]; });
    if (cu) Object.keys(cu.khac).forEach((k) => { if (!(k in x.khac) && !napHoc.has(k) && gon(nay[k]) && khopGT(nay[k], cu.khac[k])) x.khac[k] = cu.khac[k]; });
    ND.m[gon(ten)] = x; ND.hoc = [...napHoc]; luuJSON(K_ND, ND); apHoc(MAU); return x;
  }
  function chiaNhom(truong) {
    const napTheoNhan = truong.filter((f) => RE_NAP_TEN.test(boDau(f.nk))).map((f) => f.key), nap = new Set(O_NAP.concat(napTheoNhan)), to = new Set(O_TO.map((x) => x.key));
    truong.forEach((f) => {
      const k = boDau(f.nk || f.nhan), id = String(f.key).replace(/^r:/, '');
      f.nhom = /^datepicker_TG(TP|TH)$/.test(id) ? 'ngayphieu' : nap.has(f.key) ? 'nap' : O_UF.includes(f.key) ? 'uf' : RE_KHO.test(k) || /\bcan kho\b/.test(k) ? 'cankho' : to.has(f.key) || laTG(f) || RE_SAU.test(k) ? 'to' : RE_DD.test(k) && !RE_NV.test(k) ? 'dd' : napHoc.has(f.key) ? 'nap' : f.khoa ? 'khoa' : '';
      f.do = f.nhom === 'to' || (!f.nhom && f.loai === 'chu' && (trongBang(f.key) || RE_DO.test(k)));
      f.rieng = !f.nhom && RE_RIENG.test(k);
    });
    const mot = (ds) => (ds.length === 1 ? ds[0] : null), kho = truong.filter((f) => f.nhom === 'cankho'), dung = kho.filter((f) => /^(can|trong luong|can nang) kho( \(?kg\)?)?$/.test(boDau(f.nk || f.nhan)));
    const tg = truong.filter(laTG);
    return { truong, nap: truong.filter((f) => f.nhom === 'nap'), kho: mot(dung) || mot(kho), soKho: kho.length, tg: mot(tg), soTg: tg.length };
  }

  function chupPhieu(ct) {
    const g = ct.goc, w = g.ownerDocument.defaultView, c = g.cloneNode(true);
    const a = [...g.querySelectorAll('*')], b = [...c.querySelectorAll('*')], bo = [];
    const oC = [...c.querySelectorAll('input, textarea, select')];
    a.forEach((e, i) => { if (w.getComputedStyle(e).display === 'none' && !anSau(e) && e.tagName !== 'OPTION' && e.tagName !== 'OPTGROUP') bo.push(b[i]); });
    const truong = ct.truong.map((f) => ({ key: f.key, loai: f.loai, nhan: f.nhan, nk: f.nk, khoa: f.khoa, goc: giaTri(f), chu: f.loai === 'radio' ? f.els.map((e) => [e.value, chuLC(e) || e.value]) : null, els: f.idx.map((i) => oC[i]) }));
    b.concat(c).forEach((e) => { [...e.attributes].forEach((x) => { if (/^on/i.test(x.name) || (/^(href|src|action)$/i.test(x.name) && /^\s*javascript:/i.test(x.value))) e.removeAttribute(x.name); }); if (e.tagName === 'A') e.removeAttribute('href'); });
    bo.forEach((e) => e.remove());
    const giu = new Set(truong.flatMap((f) => f.els));
    c.querySelectorAll('script, noscript, link, style, iframe, button, input[type=button], input[type=submit], input[type=image], input[type=file], input[type=hidden], #cboTEMPLATE, .select2-container, .chosen-container, .ui-datepicker').forEach((e) => { if (!giu.has(e)) e.remove(); });
    c.querySelectorAll('input, textarea, select').forEach((e) => { if (!giu.has(e)) e.disabled = true; });
    truong.forEach((f) => { f.els.forEach((e) => { e.classList.remove('select2-hidden-accessible'); if (e.tagName === 'SELECT') { e.style.display = ''; e.removeAttribute('aria-hidden'); e.tabIndex = 0; } }); datGiaTri(f, f.goc, f.els); });
    c.style.display = 'block'; c.style.position = 'static'; c.style.height = 'auto'; c.style.maxHeight = 'none';
    const css = [...g.ownerDocument.querySelectorAll('link[rel~="stylesheet"], style')].map((e) => (e.tagName === 'STYLE' ? { chu: e.textContent } : { href: e.href }));
    chiaNhom(truong);
    return { cay: document.adoptNode(c), css, truong };
  }
  const oCot = (tr, ten) => { const td = [...tr.children].find((c) => new RegExp('_' + ten + '$', 'i').test(c.getAttribute('aria-describedby') || '')); return td ? gon(td.textContent) : ''; };
  const docTG = (s) => { const m = String(s || '').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})/); return m ? new Date(+m[3], +m[2] - 1, +m[1], +m[4], +m[5]) : null; };
  const cungNgay = (a, b) => a.toDateString() === b.toDateString();
  const gioPhut = (d) => p2(d.getHours()) + ':' + p2(d.getMinutes()), gioH = (d) => p2(d.getHours()) + 'h' + p2(d.getMinutes());
  const dongLuoi = (id) => [...document.querySelectorAll('#' + id + ' tr.jqgrow, #' + id + ' tr[id]')].filter((r, i, a) => a.indexOf(r) === i && !r.classList.contains('jqgfirstrow') && hien(r));
  const dongPT = (r) => { const chu = cacO(r); return { chu: chu.join(' | '), gio: docTG(oCot(r, 'NGAYMAUBENHPHAM')) || docTG(chu.join(' | ')), so: Number(oCot(r, 'MAUBENHPHAMID').match(/\d+$/) || 0) || Number((chu.join(' ').match(/(?:^|\s)[A-Z]{1,4}(\d{6,})(?!\d)/) || [])[1] || 0), soTo: oCot(r, 'SOPHIEU') || (chu.join(' ').match(/(?:^|\s)([A-Z]{1,4}\d{6,})(?!\d)/) || [])[1] || '', id: oCot(r, 'MAUBENHPHAMID'), to: oCot(r, 'PHIEUDIEUTRIID') }; };
  const cuaBNnay = (r, bn) => { const a = oCot(r, 'BENHNHANID'), b = oCot(r, 'KHAMBENHID'); return a && bn.id ? a === bn.id : !(b && /^\d+$/.test(bn.key || '') && b !== bn.key); };
  const coMaBN = (r, bn) => !!((oCot(r, 'BENHNHANID') && bn.id) || (oCot(r, 'KHAMBENHID') && /^\d+$/.test(bn.key || ''))), dongCu = (r) => r.hasAttribute('data-cs-cu');
  async function moThe(sel, luoi, ten, bn) {
    const t = document.querySelector(sel); if (!t) throw new Error('không thấy thẻ ' + ten + ' (' + sel + ')');
    log('  mở thẻ ' + ten + ' (' + sel + ')');
    document.querySelectorAll('#' + luoi + ' tr').forEach((r) => r.setAttribute('data-cs-cu', '1'));
    bam(t.tagName === 'A' ? t : t.querySelector('a') || t);
    const $ = jqOf(UW); let cu = null, tu = Date.now(); const t0 = tu;
    await cho(() => {
      const ds = dongLuoi(luoi), s = ds.map((r) => r.textContent.length + r.id).join(','); if (s !== cu) { cu = s; tu = Date.now(); }
      const im = Date.now() - tu, nghi = !$ || !$.active || im > 4000;
      if (Date.now() - t0 < 500 || !nghi) return false;
      return ds.length ? im >= 500 && ds.every((r) => cuaBNnay(r, bn)) && (ds.some((r) => coMaBN(r, bn)) || !ds.some(dongCu) || Date.now() - t0 >= 6000) : im >= 3000;
    }, 20000, 'danh sách ở thẻ ' + ten + ' của bệnh nhân này');
    return dongLuoi(luoi);
  }
  const nutHop = (d) => { const ok = [...d.querySelectorAll('#alertify-ok, .alertify-button-ok')].find(hien), khong = [...d.querySelectorAll('[id^="alertify-cancel"], .alertify-button-cancel')].find(hien), t = [...d.querySelectorAll('.alertify-message')].find(hien); return ok ? { ok, khong, t: gon(t && t.textContent) } : null; };
  function hopHIS() { for (const d of moiTrang(document, [])) { const fe = d === document ? null : d.defaultView.frameElement; if (fe && !hien(fe)) continue; const h1 = nutHop(d); if (h1) return h1; } return null; }
  const canHopLe = (v) => { const x = soDuong(v); return x && Number(x) >= 15 && Number(x) <= 250 ? x : ''; };
  const soDuong = (v) => { const s = gon(v).replace(',', '.'); return /^\d+(\.\d+)?$/.test(s) && Number(s) > 0 ? s : ''; };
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
      while (!kq && Date.now() - t0 < 45000) {
        await sleep(80); nghe.doc();
        const l = nghe.moi.find((x) => laLoi(x.k)), t = nghe.moi.find((x) => laXong(x.k));
        if (l) kq = { ok: false, t: 'HIS báo: "' + l.t + '"' }; else if (t) kq = { ok: true };
        else if (gui && ve >= gui) { xongLuc = xongLuc || Date.now(); if (Date.now() - xongLuc > 1500) kq = { ok: true }; }
      }
      await sleep(300); if (kq && kq.ok) [dd, document].some((x) => bamDongY(x));
    } finally { nghe.tat(); if ($) $(dd).off('ajaxSend', s).off('ajaxComplete', v); }
    return kq || { ok: false, t: 'sau 45 giây HIS chưa báo kết quả lưu' };
  }

  const popMo = () => [...document.querySelectorAll('.jBox-wrapper iframe, .ui-dialog iframe, [id^="jBoxID"] iframe')].some(hien);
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

  const khopChon = (bn) => { if (!cungBN(bnDangChon(), bn)) throw new Error('bệnh nhân đang chọn trên lưới HIS đã đổi'); };
  const bnKhoa = (x) => (x.maBN ? 'M' + x.maBN : x.id ? 'I' + x.id : 'K' + x.key);
  async function moDanhSach(bn) {
    await dongPop(); await chonTrenHIS(bn); await choMang(document, 6000); khopChon(bn);
    await moThemPhieu();
    popCua = { f: timKhung(KHUNG_DS), chu: null };
    const d = await cho(trangDS, 40000, 'nội dung popup "HIS-Thêm phiếu"');
    const the = d.getElementById('tabdsp'); if (the) bam(the.querySelector('a') || the);
    await choLuoiYen(d);
    await kiemBN(d, bn, 'popup Thêm phiếu');
    const so = await chonLoai(d);
    const ds = (await cho(() => { const x = dongPhieu(d); return x.length && x; }, so === 0 ? 800 : so == null ? 5000 : 15000)) || [];
    if (so && !ds.length) throw new Error('HIS ghi có ' + so + ' phiếu "' + TEN_PHIEU + '" nhưng lưới đang trống – thử lại sau ít phút');
    const du = ds.length ? await hienHet(d, LUOI) : true;
    layDsMau(d);
    const het = dongPhieu(d);
    log('  Danh sách có ' + het.length + ' phiếu loại này' + (so == null ? '' : ', HIS ghi (' + so + ')'));
    return { d, ds: het, du };
  }

  const cacMau = (d) => { const c = d.getElementById('cboTEMPLATE'); return c ? [...c.options].filter((o) => gon(o.textContent) && !/^\s*--/.test(o.textContent) && !/^(|-1)$/.test(o.value)) : []; };
  function layDsMau(d) {
    const ten = cacMau(d).map((o) => gon(o.textContent)); if (!ten.length) return ten;
    if (JSON.stringify(ten) !== JSON.stringify(dsMau.ten)) log('  Ô Chọn mẫu của HIS có ' + ten.length + ' mẫu');
    dsMau = { luc: nowHIS().getTime(), ten }; luuJSON(K_DSM, dsMau); veDsMau(); return ten;
  }
  const khopTen = (ds, ten, lay) => { const a = ds.filter((x) => gon(lay(x)) === gon(ten)); return a.length ? a : ds.filter((x) => boDau(lay(x)) === boDau(ten)); };
  async function kiemMau(d, ten, ds) {
    const xet = (a) => { const n = khopTen(a, ten, (x) => x).length; if (n > 1) throw new Error('danh sách mẫu của HIS có ' + n + ' mẫu cùng tên "' + ten + '" – đổi tên một mẫu trên HIS rồi làm lại'); return n === 1; };
    const song = cacMau(d).map((o) => gon(o.textContent));
    if (xet(song)) return;
    if (!song.length && dsMau.ten && xet(dsMau.ten)) { log('  Popup chưa hiện danh sách mẫu, tên mẫu khớp danh sách đọc lần trước'); return; }
    if (ds.length) {
      const nay = nowHIS(), x = xepNguon(ds, nay)[0], tr = ds.find((r) => chuDong(r) === x.chu);
      log('  Mở một phiếu cũ để xem danh sách mẫu của HIS'); await moChiTiet(d, tr, tenNguon(x));
      const co = await cho(() => { const a = cacMau(d); return a.length && a; }, 4000), a = layDsMau(d); await veDS(d); await choLuoiYen(d);
      if (co && xet(a)) return;
      if (co) throw new Error('danh sách mẫu của HIS không có "' + ten + '" – bấm ⚙ Mẫu thuốc để sửa cho đúng tên');
    } else if (song.length) throw new Error('danh sách mẫu của HIS không có "' + ten + '" – bấm ⚙ Mẫu thuốc để sửa cho đúng tên');
    throw new Error('chưa đọc được danh sách mẫu của HIS để kiểm tên "' + ten + '" – chọn một BN đã có phiếu, bấm ⚙ Mẫu thuốc rồi 📥 Tải nội dung 3 mẫu');
  }
  async function napMau(d, ten, chiDoc) {
    const cbo = await cho(() => cacMau(d).length && d.getElementById('cboTEMPLATE'), 8000, 'ô Chọn mẫu (#cboTEMPLATE)');
    layDsMau(d);
    const op = khopTen(cacMau(d), ten, (o) => o.textContent); if (op.length !== 1) throw new Error(op.length ? 'có ' + op.length + ' mẫu cùng tên "' + ten + '"' : 'ô Chọn mẫu không có "' + ten + '"');
    const doc = () => { const g = timGoc(d); return g ? chiaNhom(cacTruong(g, maThe(d))) : null; };
    const n0 = doc(); if (!n0 || !n0.nap.length) throw new Error((chiDoc ? 'phiếu' : 'phiếu mới') + ' không có ô Vật tư, Thuốc nào – mẫu phiếu trên HIS đã đổi');
    if (chiDoc) { const co = new Set(((MAU && MAU.truong) || []).filter((f) => !gon(f.v)).map((f) => f.key)); n0.truong.forEach((f) => { if (f.nhom === 'nap' || (!f.nhom && !f.do && !f.rieng && /^(chu|select)$/.test(f.loai) && (co.has(f.key) || giongThuoc(f, n0.truong)))) datGiaTri(f, ''); }); } else n0.nap.forEach((f) => { if (!f.khoa && giaTri(f)) ghiTruong(f, ''); });
    const truoc = {}; n0.truong.forEach((f) => { truoc[f.key] = giaTri(f); });
    log('  Chọn mẫu HIS' + (chiDoc ? ' "' + ten + '"' : '') + ', chờ HIS tự điền ' + n0.nap.length + ' ô thuốc, vật tư');
    const nghe = ngheThongBao([document, d]), t0 = Date.now(); let n = null, cu = null, tu = Date.now(), tl = 0;
    try {
      if (cbo.value === op[0].value) cbo.selectedIndex = 0;
      datChon(cbo, op[0]);
      const $ = jqDoc(d);
      const xong = await cho(() => {
        nghe.doc(); const l = nghe.moi.find((x) => laLoi(x.k)); if (l) throw new Error('HIS báo khi chọn mẫu: "' + l.t + '"');
        const h1 = hopHIS();
        if (h1 && Date.now() - tl > 800) {
          tl = Date.now();
          if (!h1.khong || (/mau|ghi de|thay the|noi dung/.test(boDau(h1.t)) && !/xoa phieu|huy phieu/.test(boDau(h1.t)))) { log('  HIS hỏi khi chọn mẫu: "' + h1.t.slice(0, 100) + '" → OK'); bam(h1.ok); }
          else throw new Error('HIS hỏi khi chọn mẫu: "' + h1.t + '" – bạn trả lời giúp rồi bấm lại');
        }
        n = doc(); if (!n) return false;
        const s = n.truong.map((f) => giaTri(f)).join('|'); if (s !== cu) { cu = s; tu = Date.now(); }
        return n.truong.some((f) => gon(giaTri(f)) && (f.nhom === 'nap' || (!f.nhom && giaTri(f) !== truoc[f.key] && !trongBang(f.key) && giongThuoc(f, n.truong)))) && Date.now() - tu >= 900 && (!$ || !$.active || Date.now() - tu > 6000);
      }, 30000);
      if (!xong) throw new Error('đã chọn mẫu "' + ten + '" nhưng sau 30 giây HIS chưa điền ô thuốc, vật tư nào');
    } finally { nghe.tat(); }
    hocMau(ten, n, truoc); n.nap = n.truong.filter((f) => f.nhom === 'nap');
    const vt = {}; n.nap.forEach((f) => { vt[f.key] = giaTri(f); });
    const ngoai = n.truong.filter((f) => f.nhom !== 'nap' && truoc[f.key] !== giaTri(f)).map((f) => f.key);
    log('  ✔ mẫu HIS điền ' + Object.values(vt).filter((x) => gon(x)).length + '/' + n.nap.length + ' ô sau ' + ((Date.now() - t0) / 1000).toFixed(1) + ' giây' + (ngoai.length ? '; mẫu HIS cũng đổi ô khác: ' + ngoai.join(' ') : '; không đổi ô nào khác'));
    return vt;
  }

  const LUOI_TO = 'tcDieuTrigrdDieuTri', KHUNG_TO = 'tcDieuTriformOri';
  const O_KHUNG_TO = { can: ['tcDieuTritxtCANNANG', 'Cân nặng'], mach: ['tcDieuTritxtMACH', 'Mạch'], nhiet: ['tcDieuTritxtNHIETDO', 'Nhiệt độ'], hi: ['tcDieuTritxtHUYETAP1', 'Huyết áp'], lo: ['tcDieuTritxtHUYETAP2', 'Huyết áp'] };
  const oKhungTo = () => Object.keys(O_KHUNG_TO).map((k) => [k, document.getElementById(O_KHUNG_TO[k][0])]);
  const gioKhungTo = () => { const k = document.getElementById(KHUNG_TO), e = k && [...k.querySelectorAll('input')].find((x) => /(THOIGIAN_?CHIDINH|TGCHIDINH|NGAYCHIDINH|NGAYMAUBENHPHAM)$/i.test(x.id) && docTG(x.value)); return e ? docTG(e.value) : null; };
  function toDangChon() {
    const t = document.getElementById(LUOI_TO), $ = jqOf(UW); let id = '';
    if ($ && $.fn && $.fn.jqGrid) { try { id = String($(t).jqGrid('getGridParam', 'selrow') || ''); } catch (_) {} }
    return dongLuoi(LUOI_TO).find((r) => (id ? r.id === id : r.getAttribute('aria-selected') === 'true' || r.classList.contains('ui-state-highlight'))) || null;
  }
  const oBamTo = (tr) => [...tr.children].find((td) => /_NGAYMAUBENHPHAM$/i.test(td.getAttribute('aria-describedby') || '') && hien(td)) || [...tr.children].find((td) => hien(td) && !td.querySelector('input')) || tr;
  const xoaKhungTo = () => oKhungTo().forEach(([, e]) => { if (e) e.value = ''; });
  async function roiTo(laTo) {
    const khac = dongLuoi(LUOI_TO).find((r) => !laTo(r)), $ = jqOf(UW);
    if (!khac) { if ($ && $.fn && $.fn.jqGrid) { try { $(document.getElementById(LUOI_TO)).jqGrid('resetSelection'); } catch (_) {} } return; }
    log('  bấm sang tờ khác rồi quay lại, để HIS nạp lại số liệu'); xoaKhungTo(); bam(oBamTo(khac));
    await cho(() => !laTo(toDangChon()) && oKhungTo().some(([, e]) => e && gon(e.value)), 5000); await choMang(document, 8000);
  }
  async function docKhungTo(bn, to) {
    const laTo = (r) => !!r && cacO(r).join(' | ') === to.chu, chuO = (e) => (e ? gon(e.value) : ''), ten = 'tờ điều trị ' + fmt(to.gio);
    for (let lan = 1; ; lan++) {
      const tr = await cho(() => dongLuoi(LUOI_TO).find(laTo), 8000); if (!tr) throw new Error(ten + ' không còn trên lưới');
      await choMang(document, 8000); if (lan > 1 || laTo(toDangChon())) await roiTo(laTo);
      xoaKhungTo();
      const o = () => oBamTo(dongLuoi(LUOI_TO).find(laTo) || tr); let bamLai = false;
      log('  bấm một lần vào ' + ten + (lan > 1 ? ' (lần ' + lan + ')' : '')); bam(o());
      const t0 = Date.now(); let nho = null, tu = t0, hop = 0, xong = false;
      for (;;) {
        await sleep(60); if (dung) throw new Error('Đã dừng theo yêu cầu');
        const b = hopHIS();
        if (b && b.khong) throw new Error('HIS hỏi khi chọn ' + ten + ': "' + b.t + '" – bạn trả lời giúp rồi bấm lại');
        if (b && Date.now() - hop > 800) { hop = Date.now(); log('  HIS báo: "' + b.t.slice(0, 120) + '" → bấm OK'); bam(b.ok); }
        const ds = oKhungTo(), g = gioKhungTo(), $ = jqOf(UW), moi = ds.map(([, e]) => chuO(e)).join('|') + '#' + (g ? g.getTime() : '');
        if (moi !== nho) { nho = moi; tu = Date.now(); }
        const im = Date.now() - tu, qua = Date.now() - t0, ban = !!$ && !!$.active;
        if (laTo(toDangChon()) && (!g || g.getTime() === to.gio.getTime()) && ds.some(([, e]) => chuO(e)) && im >= 700 && (!ban || im >= 6000)) { xong = true; break; }
        if (!bamLai && qua > 1500 && !ban && !b && !toDangChon()) { bamLai = true; bam(o()); }
        if (qua > (lan === 1 ? 10000 : 15000) && !(ban && qua < 30000)) break;
      }
      if (xong) {
        const mat = oKhungTo().filter(([, e]) => !e).map(([k]) => O_KHUNG_TO[k][1] + ' (#' + O_KHUNG_TO[k][0] + ')');
        if (mat.length) throw new Error('khung dưới lưới Điều trị không có ô ' + mat.join(', ') + ' – HIS đã đổi, gửi lại ID');
        khopChon(bn); log('  số liệu trong khung là của đúng tờ đang chọn' + (gioKhungTo() ? ', khớp giờ' : ''));
        const r = {}; oKhungTo().forEach(([k, e]) => { r[k] = chuO(e); }); return r;
      }
      const g = gioKhungTo(), ly = !laTo(toDangChon()) ? 'HIS chưa chọn đúng dòng này' : g && g.getTime() !== to.gio.getTime() ? 'khung đang hiện tờ ' + fmt(g) : 'khung bên dưới không hiện số liệu nào';
      if (lan === 2) throw new Error('đã chọn ' + ten + ' hai lần mà chưa đọc được: ' + ly + '. Tờ có thể đang để trống cả cân nặng, mạch, huyết áp, nhiệt độ – bạn bấm vào tờ này trên HIS để xem');
      log('  ⚠ ' + ly + ' → mở lại thẻ Điều trị, chọn lại'); await moThe('#idTabDieuTri', LUOI_TO, 'Điều trị', bn);
    }
  }

  async function docTo(bn, khi, tay, coDS, lay, cu) {
    await dongPop(); await chonTrenHIS(bn); await choMang(document, 6000); khopChon(bn);
    try {
      const luoi = await moThe('#idTabDieuTri', LUOI_TO, 'Điều trị', bn);
      if (luoi.some(dongCu) && !luoi.some((r) => coMaBN(r, bn)) && !hoiDoc('Lưới tờ điều trị không hiện mã bệnh nhân và HIS chưa nạp lại lưới.\n\nOK = các tờ đang hiện đúng là của ' + bn.hoTen + '\nHuỷ = dừng, không ghi gì', 'Lưới tờ điều trị chưa nạp lại nên chưa chắc là của người này')) throw new Error('bạn chọn dừng vì chưa chắc lưới tờ điều trị là của bệnh nhân này');
      if (!(await hienHet(document, LUOI_TO))) log('  ⚠ thẻ Điều trị chưa hiện hết tờ');
      const maTo = (x) => fmt(x.gio) + '|' + x.soTo, cacTo = dongLuoi(LUOI_TO).filter((r) => cuaBNnay(r, bn)).map(dongPT).filter((x) => x.gio).sort((a, b) => b.gio - a.gio || b.so - a.so);
      const ds = cacTo.slice(0, 30).map((x) => ({ gio: x.gio.getTime(), so: x.soTo, ma: maTo(x) })); coDS(ds);
      if (!cacTo.length) throw new Error('bệnh nhân chưa có tờ điều trị nào ở thẻ Điều trị');
      const truoc = cacTo.filter((x) => x.gio <= khi), sau = cacTo.filter((x) => x.gio > khi && cungNgay(x.gio, khi)).pop();
      const dung0 = !tay && cu && (cacTo.find((x) => x.gio.getTime() === cu.gio && x.soTo === cu.so) || (cu.so && cacTo.find((x) => x.soTo === cu.so))), to = tay ? cacTo.find((x) => maTo(x) === tay) : dung0 || truoc[0];
      const goi = sau ? ' Cùng ngày có tờ lúc ' + gioPhut(sau.gio) + ', sau ' + (lay ? 'mốc này' : 'giờ phiếu') + ': muốn dùng thì chọn ở ô Tờ điều trị' + ' rồi bấm lại.' : '';
      if (!to) throw new Error(tay ? 'không còn thấy tờ điều trị đã chọn' : 'không có tờ điều trị nào tính tới ' + (lay ? '' : 'giờ phiếu ') + fmt(khi) + '.' + goi);
      if (!dung0 && !cungNgay(to.gio, khi) && !hoiDoc('Tờ điều trị ' + (tay ? 'đã chọn' : lay ? 'gần nhất' : 'gần nhất tính tới giờ phiếu') + ' là ' + fmt(to.gio) + ',\n' + (lay ? 'không phải ngày ' + fmt(khi).split(' ').pop() + '. Phiếu sẽ mang giờ của tờ này.' : 'khác ngày với phiếu ' + fmt(khi) + '.') + (tay ? '' : goi && '\n\n' + goi.trim()) + '\n\nOK = vẫn lấy số liệu của tờ này\nHuỷ = dừng, không ghi gì', 'Tờ ' + (tay ? 'đã chọn' : 'gần nhất') + ' là ' + fmt(to.gio) + ', không phải ngày ' + (lay && chuNgay(khi) === homNay() ? 'hôm nay' : chuNgay(khi) + (lay ? '' : ' của phiếu')) + (sau ? '. Cùng ngày có tờ lúc ' + gioPhut(sau.gio) : ''))) throw new Error('bạn chọn dừng vì tờ điều trị ' + (lay ? 'không phải của ngày này' : 'khác ngày với phiếu'));
      log('  Đọc tờ điều trị ' + fmt(to.gio) + (to.soTo ? ' ' + to.soTo : ''));
      const gt = {}, them = (k, v) => { if (v) gt[k] = v; }, r = await docKhungTo(bn, to), hi = soDuong(r.hi), lo = soDuong(r.lo), bd = to.gio;
      them(TO_KEY.can, soDuong(r.can)); them(TO_KEY.mach, soDuong(r.mach)); them(TO_KEY.nhiet, soDuong(r.nhiet)); them(TO_KEY.ha, hi && lo ? hi + '/' + lo : '');
      them(TO_KEY.bd, gioH(bd)); them(TO_KEY.kt, gioH(new Date(bd.getTime() + PHUT_LOC * 60000)));
      const thieu = O_TO.filter((x) => !gt[x.key]).map((x) => x.nhan);
      log('  đọc được ' + Object.keys(gt).length + '/6 ô' + (thieu.length ? ', tờ để trống ' + thieu.join(', ') : ''));
      return { luc: nowHIS().getTime(), to: { gio: to.gio.getTime(), so: to.soTo }, gt, thieu };
    } finally { const t = bangBN(); if (t && !hien(t)) { try { await hienLuoiBN(t); } catch (_) {} } }
  }

  async function docPhieu(bn, khi, chonTay) {
    const { d, ds } = await moDanhSach(bn);
    if (!ds.length) throw new Error('bệnh nhân này chưa có phiếu "' + TEN_PHIEU + '" nào trên HIS – chọn BN đã có phiếu');
    const xep = xepNguon(ds, khi), ng = chonTay ? xep.find((x) => x.chu === chonTay) : xep[0]; if (!ng) throw new Error('không còn thấy phiếu đã chọn');
    log('  Đọc ' + tenNguon(ng) + (ds.length > 1 && !chonTay ? ' (gần nhất trong ' + ds.length + ' phiếu)' : ''));
    const ct = await xacNhan(d, await moChiTiet(d, ds.find((r) => chuDong(r) === ng.chu), tenNguon(ng)), tenNguon(ng)); khopChon(bn);
    layDsMau(d); ghiCauTruc(ct);
    const p = Object.assign(chupPhieu(ct), { lech: mauLech(ct.goc.ownerDocument), ma: ct.ma, chac: ct.chac, nguon: ng, tatCa: xep, chonTay: !!chonTay, luc: nowHIS().getTime() });
    await dongPop();
    return p;
  }
  function ghiCauTruc(ct) {
    const n = chiaNhom(ct.truong), tg = n.tg ? n.tg.key + '(' + n.tg.loai + ', kiểu "' + gon(giaTri(n.tg)).replace(/\d/g, '0').slice(0, 20) + '")' : 'thấy ' + n.soTg + ' ô';
    log('  mã phiếu ' + (ct.ma || '(không đọc được)') + (ct.chac ? ', khớp dòng trên lưới' : ', chưa đối chiếu được với dòng trên lưới'));
    nhatKy.push('  cấu trúc ' + ct.truong.length + ' ô: ' + ct.truong.map((f) => f.key + '(' + f.loai + (f.nhom ? ',' + f.nhom : '') + ')').join(' '));
    nhatKy.push('  ô Cân khô: ' + (n.kho ? n.kho.key : 'thấy ' + n.soKho + ' ô') + '; ô Thời gian lọc: ' + tg);
  }

  const khopCan = (f, c) => (c.khi ? !!gon(giaTri(f)) && khopMau(giaTri(f), c.khi, mauGio(giaTri(f))) : khopGT(giaTri(f), c.v));
  function timPhieu(d, tao, bn, khac) {
    const ds = dongPhieu(d), mot = (a) => (a.length === 1 ? a[0] : null), khi = new Date(tao.khi);
    return (tao.ma && mot(ds.filter((r) => dongCoMa(r, tao.ma)))) || (tao.tt !== 'cho' && mot(ds.filter((r) => dungGio(r, khi)))) || (tao.truoc && mot(dongMoi(d, tao.truoc, khac))) || (tao.ma && tao.khiCu && mot(ds.filter((r) => dungGio(r, new Date(tao.khiCu))))) || null;
  }
  async function moDung(v, d, ten) {
    const { bn, s } = v, tr = timPhieu(d, s.tao, bn, v.khac), dung1 = (c) => c.chac && (!s.tao.ma || c.ma === s.tao.ma), hop = (c) => { const m = maTrang(d); if (m && lechMa(m, bn)) throw new Error('phiếu đang mở là của Mã BN khác, script không ghi gì'); return c; };
    if (tr) { const c = await xacNhan(d, await moChiTiet(d, tr, ten), ten); if (dung1(c)) return hop(c); if (!s.tao.ma || !c.ma) throw new Error('không chắc thẻ chi tiết đang mở là ' + ten + ' nên script không ghi gì'); }
    if (!s.tao.ma) return null;
    const khi = new Date(s.tao.khi), chu = new Set(tr ? [chuDong(tr) + tr.id] : []);
    const thu = dongPhieu(d).filter((r) => !chu.has(chuDong(r) + r.id) && gioDong(r).some((g) => (g.coGio ? ganLuc(g.t, s.tao.luc) : cungNgay(new Date(g.t), khi)))).slice(0, 6).map((r) => ({ id: r.id, chu: chuDong(r) }));
    for (const x of thu) {
      await veDS(d); const r = cacDong(d).find((y) => y.id === x.id && chuDong(y) === x.chu); if (!r) continue;
      const c = await moChiTiet(d, r, 'phiếu cùng ngày để tìm đúng mã'); if (c.ma === s.tao.ma) { c.chac = true; return hop(c); }
    }
    return null;
  }
  async function ghiVaLuu(v, d, ct, can, ten, luon) {
    const { bn } = v, co = (k) => ct.truong.find((f) => f.key === k), ma = ct.ma, kq = { thieu: [], khoa: [], lech: [], dat: [], sai: [], tuTra: [], con: {} }, lam = [];
    Object.keys(can).forEach((k) => {
      const f = co(k), c = can[k];
      if (!f) { if (gon(c.v) || c.khi) kq.thieu.push(k); } else if (c.nk && f.nk && boDau(c.nk) !== boDau(f.nk)) kq.lech.push(k); else if (f.khoa) { if (!khopCan(f, c)) kq.khoa.push(k); } else lam.push(k);
    });
    const chua = () => lam.filter((k) => { const f = co(k); return !f || !khopCan(f, can[k]); });
    const ngay = () => chua().filter((k) => can[k].khi && co(k)), dien = (k) => { const f = co(k), c = can[k]; if (f) ghiTruong(f, c.khi ? theoMau(c.khi, mauGio(giaTri(f))) : c.v); };
    const ghiSo = (luc) => lam.filter((k) => can[k].khi).forEach((k) => { const f = co(k), e = f && f.els[0]; nhatKy.push('  ' + luc + ' #' + k + ' = "' + (f ? giaTri(f) : '(không thấy ô)') + '"' + (e && e.disabled ? ', HIS khoá ô' : '') + (e && e.readOnly ? ', chỉ đọc' : '')); });
    ghiSo('trước khi ghi');
    for (let i = 0; i < 2; i++) {
      let ds = chua(); if (!ds.length && (i || !luon)) break;
      log('  Ghi ' + ds.length + ' ô vào ' + ten + (i ? ' (lần 2, HIS chưa giữ: ' + ds.join(' ') + ')' : ''));
      for (let j = 0; j < 2 && ds.length; j++) {
        for (const k of ds) { if (dung) throw new Error('Đã dừng theo yêu cầu'); dien(k); await sleep(15); }
        await choMang(d, 15000);
        ct.truong = cacTruong(timGoc(d), ma); ds = chua();
      }
      for (let j = 0; j < 3 && ngay().length; j++) { if (dung) throw new Error('Đã dừng theo yêu cầu'); ngay().forEach(dien); await sleep(j ? 400 : 200); ct.truong = cacTruong(timGoc(d), ma); }
      ds = chua(); kq.tuTra = ngay();
      if (ds.length) log('  ⚠ ô chưa nhận giá trị: ' + ds.join(' '));
      khopChon(bn); if (maThe(d) !== ma) throw new Error('thẻ chi tiết đã chuyển sang phiếu khác, script chưa bấm Lưu');
      log('  Bấm Lưu (không ký)');
      const r = await luuCT(d); if (!r.ok) throw new Error('chưa lưu được nội dung: ' + r.t);
      v.daGhi = true;
      log('  Mở lại phiếu để đối chiếu');
      if (lam.some((k) => can[k].khi)) d = (await moDanhSach(bn)).d; else { await veDS(d); await choLuoiYen(d); await hienHet(d, LUOI); }
      const c2 = await moDung(v, d, ten); if (!c2) throw new Error('lưu xong không thấy lại đúng phiếu này trên lưới');
      ct = c2; ghiSo('sau khi lưu');
    }
    kq.sai = chua(); kq.sai.filter((k) => can[k].khi).forEach((k) => { const f = co(k); kq.con[k] = f ? gon(giaTri(f)) : ''; }); kq.dat = lam.filter((k) => !kq.sai.includes(k)); kq.ct = ct;
    return kq;
  }
  const tenKhoa = (can, ds, n) => ds.slice(0, n || 8).map((k) => (can[k] && can[k].nhan) || k).join(', ') + (ds.length > (n || 8) ? ' và ' + (ds.length - (n || 8)) + ' ô khác' : '');
  function baoGhi(kq, can, bao) {
    const tg = kq.sai.concat(kq.thieu, kq.khoa).filter((k) => can[k].khi), bo = (ds) => ds.filter((k) => !can[k].khi);
    if (tg.length) {
      const k = tg[0], con = kq.con[k], ly = !kq.sai.includes(k) ? 'không thấy ô này trên phiếu' : (kq.tuTra.includes(k) ? 'HIS không nhận giờ script ghi' : 'HIS lưu xong lại trả về giờ khác') + (con ? ', đang là ' + con : ', ô đang trống');
      bao('✖', 'Chưa đặt được ' + tenKhoa(can, tg) + ' (' + ly + ') – bạn chọn lại ' + fmt(can[k].khi) + ' bằng bảng lịch trên HIS');
    }
    if (bo(kq.sai).length) bao('✖', 'HIS không giữ ô: ' + tenKhoa(can, bo(kq.sai)) + ' – bạn nhập tay');
    if (bo(kq.thieu).length) bao('⚠', 'Phiếu trên HIS không có ô: ' + tenKhoa(can, bo(kq.thieu)));
    if (bo(kq.khoa).length) bao('⚠', 'HIS khoá, không ghi được ô: ' + tenKhoa(can, bo(kq.khoa)));
    if (kq.lech.length) bao('✖', 'Tên ô trên HIS khác Phiếu Mẫu nên không ghi: ' + tenKhoa(can, kq.lech) + ' – đặt lại Phiếu Mẫu');
  }

  const taiLuoi = (d) => { const $ = jqDoc(d); try { $(d.getElementById(LUOI)).trigger('reloadGrid'); } catch (_) {} };
  async function taoPhieu(v, bao) {
    const { bn, s, khi } = v;
    const { d, ds, du } = await moDanhSach(bn);
    if (ds.some((r) => dungGio(r, khi))) throw new Error('đã có phiếu lúc ' + fmt(khi) + ' – dừng để không tạo trùng');
    if (!du && !confirm('Lưới phiếu của HIS không hiện hết được các trang, script chỉ kiểm trùng giờ trong ' + ds.length + ' phiếu đang hiện.\n\nOK = vẫn tạo phiếu ' + fmt(khi) + '\nHuỷ = dừng')) throw new Error('bạn chọn dừng vì lưới chưa hiện hết phiếu');
    if (ds.some((r) => { const g = gioDong(r); return g.length && !g.some((x) => x.coGio) && g.some((x) => cungNgay(new Date(x.t), khi)); }) && !confirm('Bệnh nhân đã có phiếu ngày này, lưới HIS không hiện giờ nên script không biết có trùng không.\n\nOK = vẫn tạo phiếu ' + fmt(khi) + '\nHuỷ = dừng')) throw new Error('bạn chọn dừng vì đã có phiếu cùng ngày');
    await kiemMau(d, v.tenMau, ds);
    const nutTao = d.getElementById('btnTaoMoi'); if (!nutTao || !hien(nutTao) || nutTao.disabled) throw new Error('không thấy nút Tạo mới (#btnTaoMoi), hoặc nút đang bị khoá');
    const cbo = d.getElementById('cboDANHSACH'); if (tenLoai(cbo.selectedOptions[0]) !== TEN_KD) throw new Error('HIS đã đổi loại phiếu đang chọn');
    [d, document].forEach((x) => { if (thongBao().some((m) => m.d === x && laXong(m.k))) bamDongY(x); }); await sleep(150);
    khopChon(bn); if (dung) throw new Error('Đã dừng theo yêu cầu');
    s.tao = { tt: 'cho', luc: nowHIS().getTime(), khi: khi.getTime(), truoc: chupLuoi(d), ma: '', mau: v.tenMau, tay: s.gio ? 1 : 0, to: v.san ? v.san.to : null }; s.tai = null; s.hs = {}; v.luu();
    log('  Bấm Tạo mới (một lần duy nhất)');
    const nghe = ngheThongBao([document, d]); let ok = false, loi = '', daTai = false;
    try {
      v.daBam = true; bam(nutTao);
      const t0 = Date.now();
      while (!ok && !loi && Date.now() - t0 < 60000) {
        await sleep(80); nghe.doc();
        const l = nghe.moi.find((x) => laLoi(x.k)), t = nghe.moi.find((x) => laXong(x.k)), h1 = hopHIS();
        if (l) loi = 'HIS báo khi Tạo mới: "' + l.t + '"'; else if (t) ok = true;
        else if (h1 && h1.khong) loi = 'HIS hỏi khi Tạo mới: "' + h1.t + '" – bạn trả lời giúp trên HIS';
        else if (Date.now() - t0 > 6000 && dongMoi(d, s.tao.truoc, v.khac).length === 1) ok = true;
        else if (!daTai && Date.now() - t0 > 20000) { daTai = true; log('  HIS chưa báo gì → tải lại lưới để xem'); taiLuoi(d); }
        if (dung) break;
      }
      if (ok) { await sleep(400); [d, document].some((x) => bamDongY(x)); }
    } finally { nghe.tat(); }
    if (dung) throw new Error('Đã dừng theo yêu cầu');
    await choLuoiYen(d);
    if (loi) {
      if (!/HIS hỏi/.test(loi) && !dongMoi(d, s.tao.truoc, v.khac).length) { s.tao = null; v.daBam = false; v.luu(); }
      throw new Error(loi);
    }
    if (!ok) throw new Error('sau 60 giây HIS chưa báo kết quả Tạo mới');
    let moi = await cho(() => { const m = dongMoi(d, s.tao.truoc, v.khac); return m.length && m; }, 8000);
    if (!moi) {
      log('  lưới chưa hiện phiếu mới → tải lại lưới');
      taiLuoi(d); await choLuoiYen(d); await hienHet(d, LUOI);
      moi = await cho(() => { const m = dongMoi(d, s.tao.truoc, v.khac); return m.length && m; }, 12000) || [];
    }
    if (moi.length !== 1) throw new Error(moi.length ? 'sau khi Tạo mới, lưới có ' + moi.length + ' dòng mới hoặc giống hệt nhau nên script không biết dòng nào là phiếu vừa tạo' : 'HIS báo đã tạo phiếu nhưng lưới chưa hiện phiếu mới');
    if (!dongPhieu(d).includes(moi[0])) throw new Error('phiếu HIS vừa tạo không phải loại "' + TEN_PHIEU + '"');
    const chon = dongDangTich(d); log('  Có đúng 1 dòng mới' + (chon.length === 1 && chon[0] === moi[0] ? ', HIS đã tự chọn dòng này' : ', HIS chưa chọn sẵn dòng này'));
    s.tao.tt = 'thieu'; v.luu();
    await ghiNoiDung(v, d, moi[0], bao);
  }
  async function ghiTiep(v, bao) {
    const { bn, s } = v;
    const { d } = await moDanhSach(bn), tr = timPhieu(d, s.tao, bn, v.khac), c0 = tr ? null : await moDung(v, d, 'phiếu đã tạo');
    if (!tr && !c0) {
      const n = s.tao.truoc ? dongMoi(d, s.tao.truoc, v.khac).length : 0;
      if (s.tao.tt === 'cho' && !n && confirm('Lần trước script đã bấm Tạo mới lúc ' + fmt(new Date(s.tao.luc)) + ', nhưng lưới HIS không có phiếu mới nào.\n\nOK = coi như chưa tạo, tạo lại phiếu ' + fmt(v.khi) + '\nHuỷ = dừng')) { s.tao = null; v.tiep = false; v.luu(); return taoPhieu(v, bao); }
      throw new Error(n > 1 ? 'có ' + n + ' phiếu mới trên lưới, script không biết phiếu nào là của mình – kiểm tra trên HIS, xong bấm ↺ để làm lại' : 'không thấy phiếu đã tạo trên lưới HIS – nếu bạn đã xoá phiếu đó thì bấm ↺ để làm lại');
    }
    log('  Ghi tiếp vào phiếu đã tạo, không tạo thêm');
    if (s.tao.tt === 'cho') { s.tao.tt = 'thieu'; v.luu(); }
    return ghiNoiDung(v, d, tr || c0.tr, bao);
  }
  function soVoiTruoc(s, tai, bao) {
    if (!s.san) return; const cu = s.san, ten = (k) => (O_TO.find((x) => x.key === k) || {}).nhan, khac = Object.keys(Object.assign({}, cu.gt, tai.gt)).filter((k) => ten(k) && !s.sua[k] && !(cu.to.gio === tai.to.gio && (k === TO_KEY.bd || k === TO_KEY.kt)) && !khopGT(cu.gt[k] || '', tai.gt[k] || ''));
    if (khac.length) bao('⚠', 'Tờ điều trị đã đổi sau khi bạn tải trước, script lấy số mới: ' + khac.map((k) => ten(k) + ' ' + (cu.gt[k] || 'trống') + ' → ' + (tai.gt[k] || 'trống')).join(', '));
  }
  function soMauCu(s, cu, vt, song, bao) {
    const hang = new Set(song.nap.filter((f) => s.sua[f.key]).map((f) => hangO(f.key))), doi = [], giu = [], ghiDoi1 = (f, a, b) => doi.push(f.nhan + ' ' + (gon(a) || 'trống') + ' → ' + (gon(b) || 'trống'));
    song.nap.forEach((f) => {
      const a = cu.gt[f.key] || '', b = vt[f.key] || ''; if (s.sua[f.key] || khopGT(a, b)) return;
      if (hang.has(hangO(f.key))) { vt[f.key] = a; s.sua[f.key] = { v: a, nhan: f.nhan }; giu.push(f.nhan); } else ghiDoi1(f, a, b);
    });
    const moi = ndMau(s.tao.mau) || { khac: {} };
    MAU.truong.forEach((f) => { if (f.nhom || f.do || gon(f.v) || s.sua[f.key]) return; const a = cu.khac[f.key] || '', b = moi.khac[f.key] || ''; if (!khopGT(a, b)) ghiDoi1(f, a, b); });
    if (doi.length) bao('⚠', 'Mẫu "' + s.tao.mau + '" trên HIS đã đổi so với bản trên bảng, phiếu lấy nội dung mới: ' + doi.join(', '));
    if (giu.length) bao('⚠', 'Mẫu "' + s.tao.mau + '" trên HIS đã đổi ở hàng bạn đã sửa, phiếu giữ như trên bảng: ' + giu.join(', ') + ' – xem lại trước khi ký');
  }
  async function ghiNoiDung(v, d, tr, bao) {
    const { bn, s, rec, khi } = v, ten = 'phiếu vừa tạo';
    let ct = await xacNhan(d, await moChiTiet(d, tr, ten), ten);
    ghiCauTruc(ct); khopChon(bn);
    if (!ct.chac) throw new Error('không chắc thẻ chi tiết đang mở là phiếu vừa tạo nên script không ghi gì');
    const mb = maTrang(d); if (mb && lechMa(mb, bn)) throw new Error('phiếu đang mở là của Mã BN khác, script không ghi gì');
    if (s.tao.ma && ct.ma && s.tao.ma !== ct.ma) throw new Error('thẻ chi tiết đang là phiếu ' + ct.ma + ', không phải ' + s.tao.ma);
    s.tao.ma = ct.ma || s.tao.ma; v.luu();
    const san = ct.truong.filter((f) => gon(giaTri(f)) && f.loai === 'chu').map((f) => f.key); log('  phiếu mới có sẵn nội dung ở ' + san.length + ' ô' + (san.length ? ': ' + san.join(' ') : ''));
    const l = mauLech(d); let tai = v.san || null;
    if (l.length) { log('  ⚠ ô không khớp tên trên HIS: ' + l.join(', ')); if (tai) bao('✖', 'Mẫu phiếu trên HIS đã đổi, không khớp ô: ' + l.join(', ') + ' – script không ghi số của tờ điều trị'); tai = null; }
    const coSan = {}, giua = []; if (v.tiep) ct.truong.forEach((f) => { const x = gon(giaTri(f)); if (x) coSan[f.key] = x; });
    const ndCu = ndMau(v.tenMau), vt = await napMau(d, v.tenMau);
    khopChon(bn);
    ct = { goc: timGoc(d), ma: ct.ma, truong: cacTruong(timGoc(d), ct.ma), tr: ct.tr };
    const song = chiaNhom(ct.truong), can = {};
    if (ndCu) soMauCu(s, ndCu, vt, song, bao);
    if (tai) ghiTG(song, tai, bao);
    song.truong.filter((f) => f.nhom === 'to' && coSan[f.key] && !s.sua[f.key] && !(tai && tai.gt[f.key])).forEach((f) => { s.sua[f.key] = { v: coSan[f.key], nhan: f.nhan }; giua.push('Giữ số đang có trên phiếu HIS: ' + f.nhan + ' ' + coSan[f.key]); });
    if (song.kho && !ckCua(rec) && !s.sua[song.kho.key]) { const x = canHopLe(coSan[song.kho.key]); if (x) { ghiCK(rec.k, x); giua.push('Dùng cân khô ' + x + ' kg bạn gõ trên HIS'); } }
    s.tai = tai; s.san = null;
    const t = tinhO(s, rec, song.kho && song.kho.key), { r } = t, tuTo = (x) => (x.ng === 'to' ? { to: 1 } : x.ng === 'tinh' ? { tinh: 1 } : null);
    MAU.truong.forEach((f) => {
      const x = r[f.key], y = l.length ? null : tuTo(x);
      if (f.nhom === 'ngayphieu' || f.nhom === 'khoa' || f.nhom === 'dd') return;
      if (f.nhom === 'ngay' && x.ng !== 'sua') return;
      if (f.nhom === 'nap') { if (x.ng === 'sua') can[f.key] = { v: x.v, nhan: f.nhan, nk: f.nk }; return; }
      can[f.key] = Object.assign({ v: x.v, nhan: f.nhan, nk: y ? '' : f.nk }, y, x.ng === 'nap' ? { nap: 1 } : null);
    });
    song.nap.forEach((f) => { if (!can[f.key]) can[f.key] = { v: vt[f.key] || '', nhan: f.nhan, nap: 1 }; });
    song.truong.filter((f) => (f.nhom === 'uf' || f.nhom === 'cankho' || f.nhom === 'to') && !can[f.key]).forEach((f) => { const x = r[f.key] || { v: '' }; can[f.key] = Object.assign({ v: x.v, nhan: f.nhan }, tuTo(x)); });
    Object.keys(TEN_NGAY).forEach((id) => { const f = ct.truong.find((x) => x.els[0].id === id); can[f ? f.key : id] = { khi, nhan: TEN_NGAY[id] }; });
    let kq;
    try { kq = await ghiVaLuu(v, d, ct, can, ten, true); } catch (e) { s.tai = null; s.san = tai; throw e; }
    s.tao.vt = {}; Object.keys(can).forEach((k) => { if (can[k].nap) s.tao.vt[k] = can[k].v; }); song.nap.forEach((f) => { s.tao.vt[f.key] = can[f.key].v; });
    s.tao.tt = 'du'; s.tao.tr = 1; s.tao.mauLuc = MAU.luc; delete s.tao.truoc; s.toTay = ''; s.hs = {};
    kq.dat.forEach((k) => { const c = can[k], f = MAU.truong.find((x) => x.key === k); if (c.khi || c.nap || (f && f.nhom ? !gon(c.v) : f && khopGT(c.v, f.v || ''))) return; s.hs[k] = c.v; });
    v.luu();
    bao('✔', 'Đã tạo phiếu lúc ' + fmt(khi) + (s.tao.ma ? ' (' + s.tao.ma + ')' : '') + ' theo Phiếu Mẫu, ghi và đối chiếu ' + kq.dat.length + ' ô');
    bao('✔', 'Thuốc, vật tư theo mẫu HIS "' + v.tenMau + '": ' + Object.values(vt).filter((x) => gon(x)).length + ' ô');
    baoSo(v, bao, kq, can, t, song, giua, 0);
  }
  function ghiTG(song, tai, bao) {
    if (!song.tg) bao('⚠', 'Phiếu có ' + song.soTg + ' ô tên "Thời gian lọc" nên script không ghi ô này');
    const x = song.tg ? giaTriTG(song.tg, (MAU && MAU.tg) || giaTri(song.tg) || PHUT_LOC / 60 + 'h') : null;
    if (x != null) tai.gt[song.tg.key] = x; else tai.thieu.push('Thời gian lọc');
  }
  function baoSo(v, bao, kq, can, t, song, giua, tuNhap) {
    const { s, rec } = v, tu = kq.dat.filter((k) => can[k].to).map((k) => can[k].nhan);
    if (s.tai) bao('✔', 'Đã lấy từ tờ điều trị ' + fmt(new Date(s.tai.to.gio)) + ': ' + (tu.join(', ') || '(không ô nào)'));
    giua.forEach((x) => bao('✔', x));
    const trong = chiaNhom(kq.ct.truong).truong.filter((f) => (f.nhom === 'to' || (song.kho && f.key === song.kho.key)) && !gon(giaTri(f))).map((f) => f.nhan);
    if (trong.length) bao('⚠', 'Còn trống, bạn nhập tay: ' + trong.join(', '));
    if (t.kq) bao('✔', 'Siêu lọc: UFR ' + t.kq.ufr + ' ml/giờ, UF 4h ' + t.kq.uf[3] + ' ml'); else bao('⚠', 'Chưa tính được 8 ô UFR, UF: ' + t.loi + (tuNhap ? '. Giữ ' + tuNhap + ' ô bạn đã nhập trên HIS' : ', để trống'));
    if (t.canh) bao('⚠', t.canh);
    if (t.kho && !song.kho) bao('⚠', 'Phiếu có ' + song.soKho + ' ô tên "Cân khô" nên script chưa ghi cân khô vào phiếu, vẫn dùng để tính');
    baoGhi(kq, can, bao);
    const n = demMacDinh(s, rec); if (n.length) bao('⚠', 'Số lấy từ Phiếu Mẫu, xem lại trước khi ký: ' + [...new Set(n.map((f) => String(f.nk || f.nhan).replace(/[:\s]+$/, '')))].join(', '));
    bao('•', 'Script không ký, bạn xem lại phiếu rồi ký.');
  }

  function chuThoiGian(mau) {
    const t = gon(mau), k = boDau(t); let m = k.match(/^(\d+)\s*(h|gio|:)\s*(\d{1,2})(\D*)$/); const so = (n) => (/^0\d/.test(t) ? p2(n) : String(n));
    if (m) return t.replace(/^\d+/, so(PHUT_LOC / 60)).replace(/\d{1,2}(\D*)$/, '00$1');
    m = k.match(/^(\d+([.,]\d+)?)\s*(\D*)$/); if (!m) return PHUT_LOC + ' phút';
    const gio = /^(h|gio|tieng)/.test(m[3]) || (!m[3] && Number(m[1].replace(',', '.')) <= 24);
    return t.replace(/^\d+([.,]\d+)?/, so(gio ? PHUT_LOC / 60 : PHUT_LOC));
  }
  function giaTriTG(f, mau) {
    if (f.loai !== 'select') return f.loai === 'chu' ? chuThoiGian(mau) : null;
    const op = [...f.els[0].options].filter((o) => { const n = Number((gon(o.textContent).match(/^\d+/) || [])[0]), k = boDau(o.textContent); return n === PHUT_LOC || (n === PHUT_LOC / 60 && !/phut/.test(k)); });
    return op.length === 1 ? op[0].value : null;
  }

  async function taiThongTin(v, bao) {
    const { bn, s, rec } = v, khi = new Date(s.tao.khi);
    let tai;
    try { tai = await docTo(bn, khi, v.toTay, v.coDS, false, toDung(s)); soVoiTruoc(s, tai, bao); } catch (e) {
      if (!RE_KHONG_TO.test(e.message) || !canGhi(s, rec).length) throw e;
      bao('⚠', dauHoa(e.message).replace(/\.?$/, '') + ' – chỉ ghi các ô bạn đã đổi'); return ghiDoi(v, bao);
    }
    if (dung) throw new Error('Đã dừng theo yêu cầu');
    const { d, ds } = await moDanhSach(bn), ten = 'phiếu ' + fmt(khi), gioTo = new Date(tai.to.gio), tay = s.tao.tay === undefined ? !!s.gio : !!s.tao.tay, minh = timPhieu(d, s.tao, bn, v.khac);
    let doiGio = !tay && gioTo.getTime() !== khi.getTime();
    if (doiGio && (ds.some((r) => r !== minh && dungGio(r, gioTo)) || rec.p.some((x) => x.n !== s.n && x.tao && x.tao.khi === gioTo.getTime()))) { doiGio = false; bao('⚠', 'Đã có phiếu khác lúc ' + fmt(gioTo) + ' nên giữ giờ phiếu này là ' + fmt(khi)); }
    const ct = await moDung(v, d, ten);
    if (!ct) throw new Error('không thấy phiếu ' + fmt(khi) + (s.tao.ma ? ' (' + s.tao.ma + ')' : '') + ' trên HIS – nếu bạn đã xoá phiếu này thì bấm ↺ để làm phiếu mới');
    ghiCauTruc(ct); khopChon(bn);
    const lech = mauLech(d); if (lech.length) throw new Error('mẫu phiếu trên HIS đã đổi, không khớp ô: ' + lech.join(', ') + ' – script không ghi gì');
    const song = chiaNhom(ct.truong), can = {}, mauF = (k) => MAU && MAU.truong.find((f) => f.key === k), nh = (k) => { const f = ct.truong.find((x) => x.key === k); return (f && f.nhan) || k; };
    ghiTG(song, tai, bao);
    const nay = (k) => { const f = ct.truong.find((x) => x.key === k); return f ? gon(giaTri(f)) : ''; }, boCu = [], giuTay = [];
    Object.keys(s.sua).forEach((k) => { const x = nay(k), b = s.hs[k]; if (b === undefined || !khopGT(b, s.sua[k].v) || khopGT(x, b) || !ct.truong.some((f) => f.key === k)) return; s.sua[k].v = s.hs[k] = x; giuTay.push(k); });
    song.truong.filter((f) => f.nhom === 'to').forEach(({ key: k }) => {
      const x = nay(k), biet = s.hs[k], co = tai.gt[k], cuMau = gon((mauF(k) || {}).cu); if (!x || s.sua[k] || (biet !== undefined && khopGT(x, biet)) || (co && khopGT(x, co))) return;
      if (!s.tao.tr && biet === undefined) { if (co) return; if (cuMau && khopGT(x, cuMau)) { boCu.push(k); return; } }
      giuTay.push(k); s.hs[k] = x; if (s.tao.tr) s.sua[k] = { v: x, nhan: nh(k) };
    });
    if (song.kho && s.tao.tr && !s.sua[song.kho.key]) {
      const k = song.kho.key, x = canHopLe(nay(k)), bang = ckCua(rec);
      if (x && !khopGT(x, s.hs[k] || '') && !khopGT(x, bang) && (!bang || confirm('Cân khô bạn gõ trên phiếu HIS là ' + x + ' kg, trên bảng của script là ' + bang + ' kg.\n\nOK = dùng ' + x + ' kg\nHuỷ = dùng ' + bang + ' kg'))) { ghiCK(rec.k, x); s.hs[k] = x; bao('✔', 'Dùng cân khô ' + x + ' kg bạn gõ trên HIS'); }
    }
    const cu = { tai: s.tai, san: s.san }; s.tai = tai; s.san = null;
    const t = tinhO(s, rec, song.kho && song.kho.key);
    boCu.forEach((k) => { can[k] = { v: '', nhan: nh(k), xoa: 1 }; });
    Object.keys(tai.gt).forEach((k) => { if (!s.sua[k]) can[k] = { v: tai.gt[k], nhan: nh(k), to: 1 }; });
    Object.keys(s.sua).forEach((k) => { can[k] = { v: s.sua[k].v, nhan: s.sua[k].nhan }; });
    const tuNhap = [];
    Object.keys(t.dan).forEach((k) => {
      if (s.sua[k]) return;
      const f = ct.truong.find((x) => x.key === k), nay = f ? gon(giaTri(f)) : '';
      if (!t.dan[k] && nay && !(s.hs[k] && khopGT(nay, s.hs[k]))) { tuNhap.push(k); return; }
      can[k] = { v: t.dan[k], nhan: nh(k), tinh: 1 };
    });
    const oNgay = (c, id) => c.truong.find((x) => x.els[0].id === id), khiCu = s.tao.khi;
    const gioO = Object.keys(TEN_NGAY).map((id) => { const f = oNgay(ct, id), g = f && docTG(giaTri(f)); return g ? g.getTime() : 0; }), lechO = doiGio ? [] : gioO.filter((g) => g && g !== khiCu), suaGio = lechO.length > 0 && lechO.every((g) => ganLuc(g, s.tao.luc)) && !ds.some((r) => dungGio(r, khi) && !(r.id === ct.tr.id && chuDong(r) === chuDong(ct.tr)));
    if (lechO.length && !suaGio) bao('⚠', 'Ngày giờ trên phiếu HIS là ' + fmt(new Date(lechO[0])) + ', khác ' + fmt(khi) + ' – script giữ nguyên' + (ganLuc(lechO[0], s.tao.luc) ? ' vì đã có phiếu khác giờ đó' : ' vì có thể bạn đã sửa tay'));
    const gioDat = doiGio ? gioTo : khi, gioCu = suaGio ? lechO[0] : khiCu;
    if (doiGio || suaGio) { Object.keys(TEN_NGAY).forEach((id) => { const f = oNgay(ct, id); can[f ? f.key : id] = { khi: gioDat, nhan: TEN_NGAY[id] }; }); s.tao.khi = gioDat.getTime(); s.tao.khiCu = gioCu; }
    let kq;
    try { kq = await ghiVaLuu(v, d, ct, can, ten, false); } catch (e) { s.tai = cu.tai; s.san = cu.san; if ((doiGio || suaGio) && !v.daGhi) { s.tao.khi = khiCu; delete s.tao.khiCu; } throw e; }
    if (doiGio || suaGio) {
      const f = oNgay(kq.ct, 'datepicker_TGTP'), g = f && docTG(giaTri(f)); if (g) s.tao.khi = g.getTime(); delete s.tao.khiCu;
      const x = kq.dat.filter((k) => can[k].khi); if (x.length) bao('✔', x.map((k) => can[k].nhan).join(', ') + ' đổi từ ' + fmt(new Date(gioCu)) + ' sang ' + (gioDat.getTime() === gioTo.getTime() ? 'giờ tờ ' : '') + fmt(gioDat));
    }
    kq.dat.filter((k) => !can[k].khi).forEach((k) => { s.hs[k] = can[k].v; }); s.toTay = ''; v.luu();
    const dat = (dk) => kq.dat.filter((k) => dk(can[k])), giua = [];
    const sua = dat((c) => !c.to && !c.tinh && !c.xoa && !c.khi).filter((k) => !giuTay.includes(k)); if (sua.length) giua.push('Ghi theo ô bạn sửa: ' + tenKhoa(can, sua));
    if (giuTay.length) giua.push('Giữ số đang có trên phiếu HIS: ' + giuTay.map((k) => nh(k) + ' ' + (gon(s.hs[k]) || '(để trống)')).join(', '));
    const xoa = dat((c) => c.xoa); if (xoa.length) giua.push('Đã xoá số cũ của Phiếu Mẫu: ' + xoa.map(nh).join(', '));
    baoSo(v, bao, kq, can, t, song, giua, tuNhap.length);
  }
  async function ghiDoi(v, bao) {
    const { bn, s, rec } = v, khi = new Date(s.tao.khi), can = {}, ds = canGhi(s, rec);
    const { d } = await moDanhSach(bn), ten = 'phiếu ' + fmt(khi), ct = await moDung(v, d, ten);
    if (!ct) throw new Error('không thấy phiếu ' + fmt(khi) + ' trên HIS');
    khopChon(bn);
    ds.forEach((x) => { can[x.key] = { v: x.v, nhan: x.nhan, nk: x.nk }; });
    const kq = await ghiVaLuu(v, d, ct, can, ten, false);
    kq.dat.forEach((k) => { s.hs[k] = can[k].v; }); v.luu();
    if (kq.dat.length) bao('✔', 'Đã ghi ' + kq.dat.length + ' ô: ' + tenKhoa(can, kq.dat));
    baoGhi(kq, can, bao); bao('•', 'Script không ký, bạn xem lại phiếu rồi ký.');
  }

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
  const cheTen = (m) => { try { return [HC, ...bnDS, ...Object.values(PH).map((r) => r.bn)].reduce((t, x) => { if (x && x.hoTen) t = t.split(x.hoTen).join('(BN)').split(x.hoTen.toUpperCase()).join('(BN)'); if (x && x.maBN) t = t.split(x.maBN).join('(mã BN)'); return t; }, Object.values(PH).flatMap((r) => Object.values(r.ten || {})).filter((x) => x.length > 2).sort((a, b) => b.length - a.length).reduce((t, x) => t.split(x).join('(tên phiếu)'), String(m))); } catch (_) { return String(m); } };
  function log(m) {
    nhatKy.push(new Date().toLocaleTimeString('vi-VN') + ' ' + cheTen(m)); if (nhatKy.length > 800) nhatKy.shift();
    console.log('[Chăm Sóc TNT] ' + cheTen(m));
    const e = $i('cs-log'); if (e) e.textContent = m.trim();
  }
  function chuanGio(v) {
    const t = gon(v).toLowerCase().replace(/\s+/g, ''); if (!t) return '';
    let m = t.match(/^(\d{1,2})[:h.](\d{2})?$/) || t.match(/^(\d{1,2})(\d{2})$/); if (!m && /^\d{1,2}$/.test(t)) m = [t, t, '00'];
    return m && +m[1] < 24 && +(m[2] || 0) < 60 ? p2(+m[1]) + ':' + p2(+(m[2] || 0)) : null;
  }
  const chuNgay = (d) => p2(d.getDate()) + '/' + p2(d.getMonth() + 1) + '/' + d.getFullYear();
  function chuanNgay(v) {
    const t = gon(v), n = nowHIS(); if (!t) return '';
    const m = t.match(/^(\d{1,2})[\/.\-](\d{1,2})(?:[\/.\-](\d{4}))?$/) || t.match(/^(\d{2})(\d{2})(\d{4})?$/); if (!m) return null;
    const lap = (y) => { const d = new Date(y, +m[2] - 1, +m[1]); return d.getMonth() === +m[2] - 1 && d.getDate() === +m[1] ? d : null; };
    if (m[3]) { const d = lap(+m[3]); return d ? chuNgay(d) : null; }
    const nay = new Date(n.getFullYear(), n.getMonth(), n.getDate()), ds = [-1, 0, 1].map((k) => lap(n.getFullYear() + k)).filter(Boolean);
    if (!ds.length) return null;
    return chuNgay(ds.sort((a, b) => Math.abs(a - nay) - Math.abs(b - nay))[0]);
  }
  const homNay = () => chuNgay(nowHIS());
  const tuNgay = (s) => { const n = String(s || '').split('/').map(Number); return n.length === 3 && n[2] ? new Date(n[2], n[1] - 1, n[0]) : null; };

  let bnDS = [], HC = null, xem = 0, viec = null, luot = 0;
  function docMau() {
    const m = docJSON(K_MAU, null); if (!m || !Array.isArray(m.truong)) return null;
    m.truong.forEach((f) => { if (!f.nhom && RE_SAU.test(boDau(f.nk || f.nhan))) f.nhom = 'to'; if (f.nhom !== 'to' || !gon(f.v)) return; if (laTG(f) && !m.tg) m.tg = f.v; f.cu = f.v; f.v = ''; });
    return apHoc(m);
  }
  let MAU = docMau(), PH = docJSON(K_PH, {}), mau3 = docJSON(K_M3, ['', '', '']), dsMau = docJSON(K_DSM, { luc: 0, ten: [] }), CK = docJSON(K_CK, {});
  if (!PH || typeof PH !== 'object' || Array.isArray(PH)) PH = {};
  if (!Array.isArray(mau3)) mau3 = ['', '', '']; if (!dsMau || !Array.isArray(dsMau.ten)) dsMau = { luc: 0, ten: [] }; if (!CK || typeof CK !== 'object') CK = {};
  const phieuHIS = new Map(), dsTo = new Map();
  const anhBN = (x) => ({ id: x.id || '', kb: x.kb || '', hoTen: x.hoTen, maBN: x.maBN || '', namSinh: x.namSinh || '', gioiTinh: x.gioiTinh || '' });
  const oMoi = (n) => ({ n, gio: '', ngay: '', mau: 0, sua: {}, ngayLam: '', tao: null, tai: null, san: null, hs: {}, loi: '', toTay: '', truocDo: '' });
  const recMoi = (x) => ({ k: bnKhoa(x), bn: anhBN(x), p: Array.from({ length: SO_PHIEU }, (_, i) => oMoi(i + 1)), luc: 0 });
  const chuPhieuCu = (s) => fmt(new Date(s.tao.khi)) + ' · ' + s.tao.mau;
  const anhLan = (s) => ({ khi: s.tao.khi, mau: s.tao.mau, vt: s.tao.vt || null, o: Object.assign({}, s.sua) });
  const ghiLan = (r, s) => { if ((s.tao.tt === 'du' || Object.keys(s.sua).length) && !(r.lan && r.lan.khi > s.tao.khi)) { const t = s.tao.tt === 'du' ? conTrong(s, r) : []; r.lan = anhLan(s); if (t.length) r.lan.trong = t; } };
  const mauCua = (s, rec) => { const x = gon(rec && rec.mau && (rec.mau[s.n] || rec.mau[1])); return s.mau || (x ? mau3.findIndex((y) => gon(y) === x) + 1 : 0); };
  const suaTheoMau = (s) => (s.tao ? [] : Object.keys(s.sua).filter((k) => s.sua[k].m));
  function lamMoi(r) {
    const nay = tuNgay(homNay()).getTime(); let doi = false;
    r.p = r.p.map((s) => {
      if (s.tao) {
        if (s.tao.tt !== 'du' || !s.tai || s.tao.khi >= nay || s.tao.luc >= nay) return s;
        const m = oMoi(s.n); m.truocDo = chuPhieuCu(s); ghiLan(r, s); if (!r.mau || !r.mau[s.n]) r.mau = Object.assign({}, r.mau, { [s.n]: s.tao.mau }); doi = true; return m;
      }
      if (s.ngayLam ? s.ngayLam !== homNay() : s.gio) { const m = oMoi(s.n); m.truocDo = s.truocDo; doi = true; return m; }
      suaTheoMau(s).forEach((k) => { if (s.sua[k].m !== gon(mau3[mauCua(s, r) - 1])) { delete s.sua[k]; doi = true; } });
      return s;
    });
    return doi;
  }
  function recCua(x) { if (!x) return null; const r = PH[bnKhoa(x)] || recMoi(x); lamMoi(r); return r; }
  function suaRec(x, fn) {
    PH = docJSON(K_PH, {}) || {}; const k = bnKhoa(x), r = PH[k] || recMoi(x); lamMoi(r); r.bn = anhBN(x); fn(r); r.luc = Date.now(); PH[k] = r;
    const cu = Date.now() - 45 * 86400000; Object.keys(PH).forEach((y) => { if (y !== k && PH[y].luc < cu && !Object.keys(PH[y].ten || {}).length && !PH[y].p.some((s) => s.tao && !(s.tao.tt === 'du' && s.tai))) delete PH[y]; });
    luuJSON(K_PH, PH); return r;
  }
  const tenGoc = (x, n) => x.hoTen + ' ·\u00a0' + n;
  const tenPhieu = (n, x) => { const b = x || HC, r = b && PH[bnKhoa(b)]; return (r && r.ten && r.ten[n]) || (b ? tenGoc(b, n) : ''); };
  const oCua = (n) => { const r = recCua(HC); return r && n ? r.p[n - 1] : null; };
  function ghiCK(k, v) { CK = docJSON(K_CK, {}) || {}; if (v) CK[k] = { v, ngay: homNay() }; else delete CK[k]; luuJSON(K_CK, CK); }
  const ckCua = (r) => { const x = r && CK[r.k]; return x ? x.v : ''; };
  const toDung = (s) => (s.san || s.tai || {}).to || (s.tao && s.tao.to) || null;
  const coGi = (s) => !!s.tao || Object.keys(s.sua).length > 0;

  function tinhSieuLoc(truoc, kho) {
    const thua = Math.round((Number(truoc) - Number(kho)) * ML_MOI_KG); if (!(thua >= 0)) return null;
    const tong = thua + ML_CONG_THEM, sauGio = (i) => Math.round((tong * i) / SO_GIO_LOC);
    return { thua, tong, ufr: sauGio(1), uf: [1, 2, 3, 4].map(sauGio) };
  }
  function tinhO(s, rec, khoKey) {
    const r = {}, dan = {}, T = MAU ? MAU.truong : [], kk = khoKey || (MAU && MAU.kho) || '', du = !!s.tao && s.tao.tt === 'du';
    T.forEach((f) => { r[f.key] = { v: f.v || '', ng: f.nhom && f.nhom !== 'to' ? 'trong' : 'mau' }; });
    if (du && !s.tao.tr) T.forEach((f) => { if (f.nhom === 'to' && gon(f.cu)) r[f.key].v = f.cu; });
    const nd = du ? null : ndMau(s.tao ? s.tao.mau : mau3[mauCua(s, rec) - 1]);
    if (nd) T.forEach((f) => { const x = f.nhom === 'nap' ? nd.gt[f.key] : !f.nhom && !f.do && !gon(f.v) ? nd.khac[f.key] : ''; if (gon(x)) r[f.key] = { v: x, ng: 'nap' }; });
    if (du) T.forEach((f) => { if (f.nhom === 'nap' && gon(f.cu) && s.tao.vt && !(f.key in s.tao.vt)) r[f.key] = { v: f.cu, ng: 'mau' }; });
    if (du) { Object.keys(s.tao.vt || {}).forEach((k) => { r[k] = { v: s.tao.vt[k], ng: 'nap' }; }); Object.keys(s.hs).forEach((k) => { r[k] = { v: s.hs[k], ng: 'his' }; }); }
    const to = s.san || s.tai; if (to) Object.keys(to.gt).forEach((k) => { r[k] = { v: to.gt[k], ng: 'to' }; });
    Object.keys(s.sua).forEach((k) => { r[k] = { v: s.sua[k].v, ng: 'sua' }; });
    const c = s.sua[TO_KEY.can] ? s.sua[TO_KEY.can].v : (to && to.gt[TO_KEY.can]) || '', truoc = soDuong(c), khoTho = kk && s.sua[kk] ? s.sua[kk].v : ckCua(rec), kho = canHopLe(khoTho), bat = !!(to || s.sua[TO_KEY.can]);
    let kq = null, loi = '', canh = '';
    if (!kho) loi = gon(khoTho) ? 'số cân khô không đúng' : 'chưa nhập cân khô'; else if (!truoc) loi = 'chưa có cân trước lọc'; else if (Number(truoc) < Number(kho)) loi = 'cân trước lọc ' + truoc + ' kg thấp hơn cân khô ' + kho + ' kg'; else kq = tinhSieuLoc(truoc, kho);
    if (kq && kq.thua > 8000) canh = 'Cân trước lọc hơn cân khô tới ' + kq.thua / 1000 + ' kg – xem lại hai số cân';
    if (kho && kk) dan[kk] = kho;
    if (bat) {
      UFR.forEach((k) => { dan[k] = kq ? String(kq.ufr) : ''; }); UF.forEach((k, i) => { dan[k] = kq ? String(kq.uf[i]) : ''; });
    }
    Object.keys(dan).forEach((k) => { if (!s.sua[k]) r[k] = { v: dan[k], ng: dan[k] ? 'tinh' : 'thieu' }; });
    if (du || s.san) T.forEach((f) => { if ((f.nhom === 'to' || f.key === kk) && r[f.key] && !gon(r[f.key].v)) r[f.key] = { v: '', ng: 'thieu' }; });
    return { r, dan, kq, loi, canh, truoc, kho, bat };
  }
  const lanTruoc = (s, rec) => rec.p.filter((x) => x.n !== s.n && x.tao && x.tao.tt === 'du').map(anhLan).concat(rec.lan || []).sort((a, b) => b.khi - a.khi)[0] || null;
  function tinhLayLai(s, rec) {
    const l = !s.tao && MAU ? lanTruoc(s, rec) : null; if (!l) return null;
    const tenM = gon(mau3[mauCua(s, rec) - 1]), nd = ndMau(tenM), ndCu = ndMau(l.mau), { r } = tinhO(s, rec), nap = MAU.truong.filter((f) => f.nhom === 'nap'), hangSua = new Set(nap.filter((f) => s.sua[f.key]).map((f) => hangO(f.key))), lay = [], bo = [];
    const doiHang = (k) => nap.some((f) => hangO(f.key) === hangO(k) && !l.o[f.key] && (!l.vt || !khopGT(l.vt[f.key] || '', nd.gt[f.key] || '')));
    Object.keys(l.o).forEach((k) => {
      const f = MAU.truong.find((x) => x.key === k), v = l.o[k].v; if (!f || (f.nhom && f.nhom !== 'nap') || f.do || trongBang(k) || s.sua[k]) return;
      const theoMau = f.nhom === 'nap' || !!l.o[k].m || !!(ndCu && gon(ndCu.khac[k])); if (f.nhom === 'nap' && hangSua.has(hangO(k))) return;
      const vi = /\d{1,2}\/\d{1,2}\/\d{4}/.test(v) ? 'có ngày tháng cũ' : !theoMau ? '' : tenM !== gon(l.mau) ? 'lần trước dùng mẫu "' + l.mau + '"' : !nd ? 'chưa tải nội dung mẫu' : f.nhom === 'nap' && doiHang(k) ? 'mẫu đã đổi ở hàng này' : '';
      if (vi) bo.push({ nhan: f.nhan, vi }); else if (!khopGT(v, r[k].v)) lay.push({ k, v, nhan: f.nhan, m: theoMau ? tenM : '' });
    });
    return { khi: l.khi, lay, bo, coSua: Object.keys(l.o).length > 0, daLay: Object.keys(l.o).some((k) => s.sua[k]) };
  }
  const conTrong = (s, rec) => { if (!MAU) return []; const { r } = tinhO(s, rec); return MAU.truong.filter((f) => (f.nhom === 'to' || f.key === MAU.kho) && !gon(r[f.key].v)).map((f) => f.nhan); };
  function canGhi(s, rec) {
    if (!s || !s.tao || s.tao.tt !== 'du') return [];
    const t = tinhO(s, rec), cung = !!MAU && s.tao.mauLuc === MAU.luc, F = (k) => MAU && MAU.truong.find((f) => f.key === k);
    const biet = (k) => { if (s.hs[k] !== undefined) return s.hs[k]; if (s.tao.vt && s.tao.vt[k] !== undefined) return s.tao.vt[k]; const f = F(k); return f && (f.nhom === 'uf' || f.nhom === 'cankho') ? '' : f && f.nhom === 'to' ? (s.tao.tr ? '' : undefined) : cung && f ? f.v || '' : undefined; };
    const gt = s.san ? s.san.gt : {}; return [...new Set(Object.keys(s.sua).concat(Object.keys(t.dan), Object.keys(gt)))].map((k) => ({ key: k, v: s.sua[k] ? s.sua[k].v : k in t.dan ? t.dan[k] : gt[k] })).filter((x) => { const b = biet(x.key); return b === undefined || !khopGT(b, x.v); }).map((x) => { const f = F(x.key); return Object.assign(x, { nhan: (f && f.nhan) || (s.sua[x.key] && s.sua[x.key].nhan) || x.key, nk: f ? f.nk : '' }); });
  }
  function demMacDinh(s, rec) { if (!MAU) return []; const { r } = tinhO(s, rec); return MAU.truong.filter((f) => f.do && r[f.key].ng === 'mau' && gon(r[f.key].v)); }
  function tinhTrang(x) {
    if (!PH[bnKhoa(x)]) return { loai: 'chua', co: [] };
    const r = recCua(x), nay = tuNgay(homNay()), qua = new Date(nay.getFullYear(), nay.getMonth(), nay.getDate() - 1), dau = (t) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
    const co = r.p.filter((s) => s.tao), cuoi = Math.max(0, ...co.map((s) => s.tao.khi), r.lan ? r.lan.khi : 0), do1 = co.some((s) => s.tao.tt !== 'du' || !s.tai);
    if (!do1 && cuoi && dau(cuoi) === qua.getTime()) return { loai: 'nghi', co, cuoi, trong: co.length ? [...new Set(co.flatMap((s) => conTrong(s, r)))] : (r.lan && r.lan.trong) || [] };
    if (!co.length) return { loai: 'chua', co, san: r.p.map((s) => s.san).find(Boolean) || null };
    return { loai: do1 || co.some((s) => conTrong(s, r).length || canGhi(s, r).length) ? 'thieu' : 'xong', co, r, nay: nay.getTime() };
  }

  const thoatRE = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  function xoaDanhTinh(goc, bn) {
    const tim = [bn.hoTen, bn.maBN, bn.maBA].filter((x) => gon(x).length >= 4).map((x) => new RegExp(thoatRE(gon(x)).replace(/ /g, '\\s+'), 'gi'));
    const NHAN = /((?:họ (?:và )?tên|tên (?:bn|bệnh nhân|người bệnh)|mã (?:bn|bệnh nhân|ba|bệnh án|hồ sơ|y tế)|năm sinh|ngày sinh|tuổi|giới tính|địa chỉ|số thẻ|thẻ bhyt|bhyt|cccd|cmnd|điện thoại)[^:]{0,20}:)\s*\S[^]*?(?=(?:họ|tên|mã|năm|ngày|tuổi|giới|địa|số|thẻ|bhyt|cccd|cmnd|điện)[^:]{0,24}:|$)/gi;
    const CHI = /^(họ (và )?tên|tên (bn|bệnh nhân|người bệnh)|mã (bn|bệnh nhân|ba|bệnh án|hồ sơ|y tế)|năm sinh|ngày sinh|tuổi|giới tính|địa chỉ|số thẻ( bhyt)?|thẻ bhyt|bhyt|cccd|cmnd|(số )?điện thoại)\s*:?$/i;
    const w = goc.ownerDocument.createTreeWalker(goc, 4), ds = []; while (w.nextNode()) ds.push(w.currentNode);
    ds.forEach((n) => {
      if (n.parentElement && n.parentElement.closest('option')) return;
      let t = n.data.normalize('NFC'); if (!t.trim()) return;
      if (CHI.test(gon(t))) { let e = n.parentElement, q = n.nextSibling || (e && e !== goc && e.nextElementSibling); if (q && !(q.querySelector && (q.matches('input, select, textarea') || q.querySelector('input, select, textarea'))) && gon(q.textContent) && !/:\s*$/.test(q.textContent)) q.textContent = ' …'; return; }
      t = t.replace(NHAN, '$1 … '); tim.forEach((re) => { t = t.replace(re, '…'); }); if (t !== n.data) n.data = t;
    });
    goc.querySelectorAll('*').forEach((e) => [...e.attributes].forEach((a) => { if (tim.some((re) => { re.lastIndex = 0; return re.test(a.value); })) e.removeAttribute(a.name); }));
  }
  function dungMau(p, bn) {
    const n = chiaNhom(p.truong), khoaTen = [bn.hoTen, bn.maBN, bn.maBA].filter((x) => gon(x).length >= 4).map(boDau), bo = { nap: 0, uf: 0, cankho: 0, to: 0, dd: 0, khoa: 0, ngay: 0 };
    const c = p.cay.cloneNode(true), a = [...p.cay.querySelectorAll('input, textarea, select')], b = [...c.querySelectorAll('input, textarea, select')];
    const truong = p.truong.map((f, i) => {
      const v = giaTri(f); let nhom = f.nhom;
      if (!nhom && khoaTen.some((x) => boDau(v).includes(x))) nhom = 'dd';
      if (!nhom && /\d{1,2}\/\d{1,2}\/\d{4}/.test(v)) nhom = 'ngay';
      f.els.forEach((e) => { const x = b[a.indexOf(e)]; if (x) x.setAttribute('data-cs-o', String(i)); });
      const giu = !nhom; if (!giu && gon(v) && nhom in bo) bo[nhom]++;
      return { key: f.key, loai: f.loai, nhan: f.nhan, nk: f.nk, nhom, do: f.do && giu, rieng: f.rieng && giu, chu: f.chu, v: giu ? v : '' };
    });
    b.forEach((e) => { if (!/^(radio|checkbox)$/i.test(e.type || '')) e.removeAttribute('value'); e.removeAttribute('checked'); if (e.tagName === 'TEXTAREA') e.textContent = ''; e.querySelectorAll('option').forEach((o) => o.removeAttribute('selected')); });
    xoaDanhTinh(c, bn);
    if (c.outerHTML.length > 2500000) c.querySelectorAll('select').forEach((e) => { const f = truong[+e.getAttribute('data-cs-o')]; if (e.options.length > 300) [...e.options].forEach((o) => { if (!f || o.value !== f.v) o.remove(); }); });
    let html = c.outerHTML; [bn.hoTen, bn.maBN].filter((x) => gon(x).length >= 4).forEach((x) => { html = html.replace(new RegExp(thoatRE(x), 'gi'), '…'); });
    const css = p.css.filter((x) => (x.href ? /^https?:/.test(x.href) : gon(x.chu)));
    return { mau: { luc: nowHIS().getTime(), kho: n.kho ? n.kho.key : '', tg: n.tg && n.tg.loai === 'chu' ? gon(giaTri(n.tg)) : '', truong, html, css }, bo, giu: truong.filter((f) => !f.nhom && gon(f.v)).length };
  }

  const css = `
    #cs-fab{position:fixed;z-index:2147482500;right:14px;bottom:62px;background:#1565c0;color:#fff;border:2px solid #fff;border-radius:8px;padding:7px 12px;font:bold 13px/1.3 Arial,sans-serif;box-shadow:0 3px 10px rgba(0,0,0,.35);cursor:pointer;user-select:none}
    #cs-khoa{display:none;position:fixed;z-index:2147482500;right:14px;bottom:62px;font:13px/1.4 Arial,sans-serif;color:#222}#cs-khoa-nho{background:#b71c1c;color:#fff;border:2px solid #fff;border-radius:8px;padding:7px 12px;font:bold 13px/1.3 Arial,sans-serif;cursor:pointer;box-shadow:0 3px 10px rgba(0,0,0,.35);user-select:none}#cs-khoa-to{display:none;width:300px;box-sizing:border-box;background:#fff;border:2px solid #b71c1c;border-radius:8px;padding:10px 12px;box-shadow:0 4px 18px rgba(0,0,0,.35)}
    html.cs-dang-khoa #cs-fab,html.cs-dang-khoa #cs-overlay,html.cs-dang-khoa #cs-noi,html.cs-dang-khoa #cs-kq{display:none!important}html.cs-dang-khoa #cs-khoa{display:block}
    #cs-overlay{position:fixed;inset:0;z-index:2147482600;background:rgba(15,30,45,.5);display:none;align-items:center;justify-content:center;padding:10px;box-sizing:border-box}
    #cs-modal{background:#f4f6f8;width:min(1720px,99vw);height:min(900px,97vh);border-radius:10px;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 10px 34px rgba(0,0,0,.4);font:13px/1.4 Arial,sans-serif;color:#1f2d3a}
    #cs-modal *{box-sizing:border-box}
    #cs-dau{background:#0f4c81;color:#fff;padding:9px 14px;display:flex;align-items:center;gap:10px 18px;flex-wrap:wrap}
    #cs-dau .cs-ten0{font-size:15px;font-weight:bold;white-space:nowrap}#cs-dau .cs-ban{font-size:12px;opacity:.8;margin-left:8px;font-weight:normal}
    #cs-tong{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
    .cs-chip{border:1px solid rgba(255,255,255,.35);background:rgba(255,255,255,.1);color:#fff;border-radius:14px;padding:3px 11px;font:12px/1.4 Arial,sans-serif;cursor:pointer;white-space:nowrap}
    .cs-chip b{font-size:14px;margin-right:3px}.cs-chip:hover{background:rgba(255,255,255,.22)}
    .cs-chip i{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:6px}
    .cs-chip.chon{background:#fff;color:#0f4c81;border-color:#fff}
    #cs-vach{height:4px;display:flex;background:#cfd8dc}#cs-vach span{height:4px}
    #cs-phai{margin-left:auto;display:flex;gap:6px;align-items:center}
    #cs-cai{padding:10px 14px;background:#fff;border-bottom:1px solid #d5dde3;font-size:12px;color:#37474f}
    #cs-m3{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center}
    #cs-m3 label{display:flex;white-space:nowrap;align-items:center;gap:6px;margin:0;font-weight:bold;font-size:12px}
    #cs-m3 .cs-in{width:210px}
    .cs-hd{display:flex;flex-wrap:wrap;gap:5px 16px;margin-top:9px;padding-top:8px;border-top:1px solid #eceff1;align-items:center}
    #cs-than{flex:1;display:grid;grid-template-columns:222px 276px minmax(0,1fr);grid-template-rows:minmax(0,1fr);min-height:0;overflow:hidden}
    .cs-cot{display:flex;flex-direction:column;border-right:1px solid #d5dde3;background:#fff;min-height:0;min-width:0}
    .cs-do{border-top:3px solid #e53935}.cs-xanh{border-top:3px solid #43a047;background:#f8fafb}
    .cs-cot-dau{padding:8px 10px;font-weight:bold;color:#0f4c81;display:flex;align-items:center;justify-content:space-between;gap:4px}
    .cs-ds{flex:1;overflow-y:auto;padding:6px 8px;min-height:0}
    .cs-muc{padding:7px 9px;border:1px solid #dfe5ea;border-radius:7px;margin-bottom:6px;cursor:pointer;background:#fff}
    .cs-muc:hover{border-color:#90a4ae}.cs-muc.chon{background:#e8f2fb;border-color:#1565c0;box-shadow:inset 3px 0 0 #1565c0}.cs-muc.loi{border-color:#c62828;background:#fff5f5}
    .cs-bnt{font-weight:bold;display:flex;gap:7px;align-items:baseline}.cs-bnt i{flex:none;width:9px;height:9px;border-radius:50%;background:#b0bec5}
    .cs-nghi{display:flex;width:100%;align-items:center;gap:6px;margin:8px 0 6px;padding:7px 9px;border:1px dashed #b0bec5;border-radius:7px;background:#f4f6f8;color:#455a64;font:bold 12px/1.4 Arial,sans-serif;cursor:pointer;text-align:left}
    .cs-nghi:hover{background:#eceff1}.cs-muc.cs-mo{background:#fafbfc}.cs-muc.cs-mo:not(.chon) .cs-bnt{color:#607d8b}
    .cs-ghim{border-color:#b39ddb;background:#f6f2fc}.cs-ghim.chon{background:#e9e0f7;border-color:#4527a0;box-shadow:inset 3px 0 0 #4527a0}
    .cs-hang{display:flex;align-items:center;justify-content:space-between;gap:6px}
    .cs-phu{font-size:12px;color:#546e7a;margin-top:2px;overflow-wrap:anywhere}
    .cs-tenp{font-weight:bold;cursor:text;min-width:0;overflow-wrap:anywhere;border-bottom:1px dashed #90a4ae}.cs-tenp:hover{color:#1565c0;border-bottom-color:#1565c0}#cs-modal .cs-tensua{flex:1;min-width:0;width:100%;font-weight:bold;padding:2px 5px}.cs-hang>.cs-nut{flex:none}
    .cs-gio{display:inline-block;margin-top:4px;padding:1px 6px;border:1px dashed #90caf9;border-radius:4px;font-size:12px;cursor:pointer;background:#f5faff;color:#1565c0}
    .cs-gio:hover{background:#e3f2fd;border-style:solid}.cs-gio.co{border-style:solid;cursor:default;color:#37474f;border-color:#cfd8dc;background:#fafafa}
    .cs-gios{display:flex;gap:3px;align-items:center;margin-top:4px}
    .cs-gios button{padding:2px 6px;border:1px solid #b0bec5;border-radius:3px;background:#fff;color:#263238;font:12px Arial,sans-serif;cursor:pointer}
    .cs-nut{border:1px solid transparent;border-radius:6px;padding:5px 10px;font:bold 12px/1.3 Arial,sans-serif;cursor:pointer;color:#fff;background:#1565c0;white-space:nowrap}
    .cs-nut:hover{filter:brightness(1.07)}.cs-nut:disabled{opacity:.5;cursor:not-allowed}
    .cs-nho{padding:3px 8px}.cs-nl{background:#2e7d32}.cs-nd{background:#c62828}.cs-nt{background:#fff;color:#37474f;border-color:#b0bec5}.cs-cam{background:#d84f00}.cs-timm{background:#5e35b1}.cs-xong{background:#e8f5e9;color:#1b5e20;border-color:#81c784}
    #cs-modal .cs-in,#cs-modal select.cs-in{padding:4px 7px;border:1px solid #b0bec5;border-radius:4px;font:13px/1.3 Arial,sans-serif;background:#fff;color:#1f2d3a;height:auto;margin:0;max-width:100%}
    #cs-modal .cs-in.sai{outline:2px solid #d50000}
    #cs-modal select.cs-chonmau{width:100%;margin-top:5px;font-size:12px;padding:3px 5px}#cs-modal select.cs-chonmau.thieu{border-color:#d84f00;background:#fff3e0}
    .cs-laylai{display:block;width:100%;margin-top:6px;background:#fffde7;border-color:#f9a825}
    #cs-bn{padding:9px 14px 0;display:flex;flex-wrap:wrap;gap:3px 14px;font-size:12px;align-items:baseline;color:#546e7a}#cs-bn .cs-lon{font-size:16px;color:#1f2d3a}
    #cs-dk{display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center;padding:6px 14px 8px;font-size:12px}
    #cs-dk .cs-tde{font-weight:bold;font-size:14px;color:#0f4c81}
    #cs-tobar{display:flex;flex-wrap:wrap;gap:4px 12px;align-items:center;padding:6px 14px;border-top:1px solid #e3e9ed;font-size:12px}#cs-tobar label{display:flex;white-space:nowrap;align-items:center;gap:6px;margin:0;font-weight:bold;font-size:12px}
    #cs-totin{overflow-wrap:anywhere;color:#1b5e20}#cs-totin .do{color:#c62828;font-weight:bold}#cs-totin .cam{color:#a83c00}#cs-totin .xam{color:#546e7a}
    #cs-giohis{font-size:12px;opacity:.9;margin-left:10px;font-weight:normal}#cs-giohis.do{background:#fff;color:#c62828;padding:2px 8px;border-radius:4px;font-weight:bold;opacity:1}
    #cs-nhac{padding:6px 14px;font-size:12px;border-top:1px solid #e3e9ed;color:#455a64}#cs-nhac.canh{background:#fff3e0;color:#a83c00}
    #cs-phieu{flex:1;min-height:0;overflow:auto;background:#fff;padding:12px 14px;border-top:1px solid #e3e9ed}
    #cs-chan{padding:8px 14px;background:#f4f6f8;border-top:1px solid #d5dde3;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px}
    #cs-log{font-size:12px;color:#546e7a;background:#fff;border-top:1px solid #e3e9ed;padding:3px 14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    #cs-noi{position:fixed;z-index:2147482700;right:16px;bottom:16px;display:none;max-width:420px;padding:10px 16px;border-radius:10px;cursor:pointer;font:bold 13px/1.35 Arial,sans-serif;color:#fff;box-shadow:0 5px 0 rgba(0,0,0,.35),0 8px 18px rgba(0,0,0,.35)}
    #cs-kq{display:none;position:fixed;right:14px;bottom:74px;z-index:2147482750;background:#fff;border:2px solid #1565c0;border-radius:8px;box-shadow:0 4px 18px rgba(0,0,0,.3);padding:10px 12px;max-width:460px;font:13px/1.45 Arial,sans-serif;color:#263238}`;
  const CSS_PHIEU = ':host{font:13px/1.4 Arial,sans-serif;color:#222}.cs-goc{pointer-events:auto}.cs-goc input:not([type=checkbox]):not([type=radio]),.cs-goc select,.cs-goc textarea{max-width:100%;color:#222}.cs-goc input:not([type=checkbox]):not([type=radio]):not(:disabled):not([readonly]):not(.cs-noi),.cs-goc select:not(:disabled):not(.cs-noi),.cs-goc textarea:not(:disabled):not([readonly]):not(.cs-noi){background:#fff!important}.cs-goc input:disabled,.cs-goc select:disabled,.cs-goc textarea:disabled{background:#f3f5f6!important;color:#455a64!important}.cs-goc .cs-noi{background:#fff59d!important;outline:2px solid #f57f17!important;font-weight:bold}.cs-goc .cs-noi:disabled{background:#f3f5f6!important;font-weight:normal}.cs-goc .cs-an{display:none!important}.cs-loio{color:#c62828;font-weight:bold;margin-left:8px}';
  document.head.append(h('style', { id: 'cs-style' }, css));
  const nut = (id, chu, them, title, bam1) => h('button', { type: 'button', id, class: 'cs-nut ' + (them || ''), title, onclick: bam1 }, chu);

  const fab = h('div', { id: 'cs-fab', title: 'Mở bảng Chăm Sóc Thận Nhân Tạo' }, '🧾 Chăm Sóc TNT');
  const noi = h('div', { id: 'cs-noi' }), kqBox = h('div', { id: 'cs-kq' });
  const oMau3 = (i) => h('label', {}, 'Mẫu ' + (i + 1), h('input', { id: 'cs-m3-' + i, class: 'cs-in', list: 'cs-dsmau', placeholder: 'tên mẫu trên HIS', autocomplete: 'off', title: 'Tên một mục trong ô "-- Chọn mẫu --" của popup Thêm phiếu. HIS tự điền thuốc và vật tư theo mẫu này' }));
  const overlay = h('div', { id: 'cs-overlay' }, h('div', { id: 'cs-modal' },
    h('div', { id: 'cs-dau' },
      h('div', { class: 'cs-ten0' }, '🧾 Chăm Sóc Thận Nhân Tạo', h('span', { class: 'cs-ban' }, 'bản ' + VER), h('span', { id: 'cs-giohis', title: 'Giờ máy chủ HIS' })),
      h('div', { id: 'cs-tong' }),
      h('div', { id: 'cs-phai' }, nut('cs-mocai', '⚙ Mẫu thuốc', 'cs-nt', 'Mở hoặc thu gọn: tên 3 mẫu thuốc, tải nội dung mẫu, cách làm', () => { moCai = !moCai; dongCai = !moCai; tuMo = false; veDsMau(); }), nut('cs-dung', '⛔ Dừng', 'cs-nd', 'Dừng việc đang chạy'), nut('cs-copy', 'Copy log', 'cs-nt', 'Chép nhật ký để gửi khi có lỗi (đã che tên và Mã BN, không có số liệu trong phiếu)'), nut('cs-dong', '✖', 'cs-nt', 'Đóng bảng (Esc)'))),
    h('div', { id: 'cs-vach' }),
    h('div', { id: 'cs-cai', style: 'display:none' },
      h('div', { id: 'cs-m3' }, h('b', {}, '💊 Thuốc, vật tư, dịch truyền theo mẫu HIS:'), oMau3(0), oMau3(1), oMau3(2), nut('cs-laymau', '📥 Tải nội dung 3 mẫu', 'cs-timm', 'Mở một phiếu cũ của BN đang chọn, đọc tên và nội dung các mẫu rồi đóng lại, không bấm Lưu. Mẫu trên HIS thay đổi thì bấm lại'), h('span', { id: 'cs-m3-tin' }), h('datalist', { id: 'cs-dsmau' })),
      h('div', { class: 'cs-hd' }, h('b', {}, 'Cách làm:'), h('span', {}, '1. Chọn bệnh nhân, script tự đọc tờ.'), h('span', {}, '2. Nhập Cân khô, Cân sau lọc, xem lại các số đo.'), h('span', {}, '3. Bấm Tạo phiếu. Script không ký.'))),
    h('div', { id: 'cs-than' },
      h('div', { class: 'cs-cot cs-do' },
        h('div', { class: 'cs-cot-dau' }, h('span', {}, '🛏 Bệnh nhân'), nut('cs-bn-lai', '🔄', 'cs-nho cs-nt', 'Đọc lại lưới HIS đang hiện')),
        h('div', { style: 'padding:0 8px 4px' }, h('input', { id: 'cs-bn-tim', class: 'cs-in', placeholder: 'Tìm tên / mã…', style: 'width:100%', autocomplete: 'off' })),
        h('div', { id: 'cs-bn-src', style: 'font-size:12px;color:#607d8b;padding:3px 10px' }),
        h('div', { id: 'cs-bn-ds', class: 'cs-ds' })),
      h('div', { class: 'cs-cot cs-xanh' },
        h('div', { class: 'cs-cot-dau' }, h('span', {}, '📋 Phiếu theo dõi')),
        h('div', { id: 'cs-ghim', style: 'padding:0 8px' }),
        h('div', { id: 'cs-ln-ds', class: 'cs-ds' })),
      h('div', { class: 'cs-cot', style: 'border-right:0' },
        h('div', { id: 'cs-bn' }), h('div', { id: 'cs-dk' }), h('div', { id: 'cs-tobar' }), h('div', { id: 'cs-nhac' }), h('div', { id: 'cs-phieu' }), h('div', { id: 'cs-chan' }),
        h('div', { id: 'cs-log' }, 'Sẵn sàng.')))));
  document.body.append(fab, overlay, noi, kqBox);
  [overlay, noi, kqBox, fab].forEach((x) => ['mousedown', 'mouseup', 'click', 'dblclick', 'contextmenu', 'pointerdown', 'touchstart', 'keyup', 'keypress'].forEach((t) => x.addEventListener(t, (e) => e.stopPropagation())));
  const cuonDuoc = (e, dx, dy) => { const c = getComputedStyle(e), ok = (o) => /auto|scroll|overlay/.test(o); return (dy !== 0 && ok(c.overflowY) && (dy > 0 ? e.scrollTop + e.clientHeight < e.scrollHeight - 1 : e.scrollTop > 0)) || (dx !== 0 && ok(c.overflowX) && (dx > 0 ? e.scrollLeft + e.clientWidth < e.scrollWidth - 1 : e.scrollLeft > 0)); };
  let ghiLan1 = false;
  window.addEventListener('wheel', (e) => {
    if (e.ctrlKey || e.metaKey || overlay.style.display !== 'flex') return;
    const d = e.composedPath(), i = d.indexOf(overlay); if (i < 0) return;
    const chan = e.defaultPrevented; e.preventDefault(); e.stopImmediatePropagation();
    const he = e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1; let dx = e.deltaX * he, dy = e.deltaY * he; if (e.shiftKey && !dx) { dx = dy; dy = 0; }
    const o = d.slice(0, i).find((x) => x.nodeType === 1 && cuonDuoc(x, dx, dy)), cu = o ? [o.scrollTop, o.scrollLeft] : null; if (!o) return;
    if (dy) o.scrollTop += dy; if (dx) o.scrollLeft += dx;
    if (!ghiLan1) { ghiLan1 = true; nhatKy.push(new Date().toLocaleTimeString('vi-VN') + ' lăn chuột: ' + (o.id || o.className || o.tagName) + ' ' + Math.round(cu[0]) + ' → ' + Math.round(o.scrollTop) + (chan ? ', trang HIS có chặn' : '')); }
  }, { capture: true, passive: false });
  overlay.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape' && !e.target.closest('.cs-gios')) dongBang(); });

  let suaMau = {}, dangSuaGio = 0, dangSuaTen = 0, tenNhap = null;
  const dangChay = () => !!viec;
  const banMau = () => Object.keys(suaMau).length > 0;
  const saiTen = (t) => !!gon(t) && dsMau.ten.length > 0 && khopTen(dsMau.ten, t, (x) => x).length !== 1;
  const thuCai = () => { if (tuMo && mau3.some((t) => gon(t)) && !mau3.some(saiTen)) moCai = tuMo = false; };
  function veDsMau() {
    const l = $i('cs-dsmau'); if (!l) return; l.innerHTML = ''; dsMau.ten.forEach((t) => l.append(h('option', { value: t })));
    const co = [0, 1, 2].filter((i) => gon(mau3[i])), da = co.filter((i) => ndMau(mau3[i])), so1 = (ds) => ds.map((i) => 'Mẫu ' + (i + 1)).join(', ');
    $i('cs-m3-tin').textContent = !co.length ? (dsMau.ten.length ? 'HIS có ' + dsMau.ten.length + ' mẫu, chọn tên cho Mẫu 1, 2, 3' : 'Chưa đọc danh sách mẫu của HIS') : (da.length ? 'Đã có nội dung ' + so1(da) + ' · tải ' + fmt(new Date(Math.min(...da.map((i) => ndMau(mau3[i]).luc)))) : '') + (da.length < co.length ? (da.length ? ' · ' : '') + 'chưa tải ' + so1(co.filter((i) => !da.includes(i))) : '');
    mau3.forEach((t, i) => { const e = $i('cs-m3-' + i), sai = saiTen(t); e.classList.toggle('sai', sai); e.title = sai ? 'Danh sách mẫu của HIS không có đúng một mẫu tên này' : 'Tên một mục trong ô "-- Chọn mẫu --" của popup Thêm phiếu. HIS tự điền thuốc và vật tư theo mẫu này'; });
    const hong = !co.length || mau3.some(saiTen); if (!hong) dongCai = false; else if (!dongCai && !moCai) moCai = tuMo = true;
    $i('cs-cai').style.display = moCai ? '' : 'none'; const b = $i('cs-mocai'); b.textContent = '⚙ Mẫu thuốc' + (hong ? ' ⚠' : ''); b.classList.toggle('cs-nd', hong && !moCai); b.classList.toggle('cs-nt', !(hong && !moCai)); b.setAttribute('aria-expanded', String(moCai));
  }
  function taiBN() {
    const { t, ds } = docLuoi(); bnDS = ds;
    $i('cs-bn-src').textContent = t ? ds.length + ' người trên lưới HIS · ' + new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : 'Không thấy lưới bệnh nhân trên trang.';
    if (HC) { const k = ds.find((x) => cungBN(x, HC)); if (k) HC = k; }
    veDo();
  }
  let loc = '', moNghi = false, moCai = false, dongCai = false, tuMo = false;
  const MAU_TT = { xong: '#2e7d32', thieu: '#d84f00', chua: '#b0bec5', nghi: '#cfd8dc' }, CHU_TT = { xong: 'xong', thieu: 'thiếu số', chua: 'chưa làm' };
  function tomTatBN(x, tt) {
    const the = (c, t, n) => h('span', { title: n ? tenPhieu(n, x) : '', style: 'color:' + c + ';font-weight:bold;margin-right:8px' }, t);
    if (tt.loai === 'nghi') return h('div', { class: 'cs-phu' }, 'Lọc ' + fmt(new Date(tt.cuoi)).replace(' ngày ', ' · ').slice(0, 13), tt.trong.length > 0 && h('div', { style: 'color:#a83c00' }, 'Còn trống: ' + tt.trong.join(', ')));
    if (!tt.co.length) return tt.san ? h('div', { class: 'cs-phu' }, 'Đã đọc tờ ' + gioPhut(new Date(tt.san.to.gio))) : null;
    return h('div', { class: 'cs-phu' }, tt.co.map((s) => {
      const cu = s.tao.khi < tt.nay ? ' (' + chuNgay(new Date(s.tao.khi)).slice(0, 5) + ')' : '', p = 'P' + s.n + cu + ' ', tr = conTrong(s, tt.r).length, g = canGhi(s, tt.r).length;
      return s.tao.tt !== 'du' ? the('#c62828', p + 'thiếu nội dung', s.n) : !s.tai ? the('#d84f00', p + 'chưa có số của tờ', s.n) : tr ? the('#d84f00', p + 'còn trống ' + tr + ' ô', s.n) : g ? the('#d84f00', p + g + ' ô chưa ghi', s.n) : the('#2e7d32', p + '✔', s.n);
    }));
  }
  function veTong(n, dem, nghi) {
    const b = $i('cs-tong'), v = $i('cs-vach'); b.innerHTML = ''; v.innerHTML = '';
    if (!bnDS.length) return;
    const chip = (k, so, chu, title) => h('button', { type: 'button', class: 'cs-chip' + (loc === k ? ' chon' : ''), 'data-loc': k || 'tat', title, onclick: () => { loc = loc === k ? '' : k; veDo(); } }, k && h('i', { style: 'background:' + MAU_TT[k] }), h('b', {}, String(so)), chu);
    b.append(chip('', n, 'bệnh nhân', 'Hiện tất cả người tới ngày' + (nghi ? '. Không tính ' + nghi + ' người chưa tới ngày' : '')), ...['xong', 'thieu', 'chua'].map((k) => chip(k, dem[k], CHU_TT[k], { xong: 'Phiếu hôm nay đã đủ số', thieu: 'Có phiếu nhưng còn ô trống, còn ô chưa ghi, hoặc phiếu cũ đang dở', chua: 'Chưa có phiếu hôm nay trên máy này' }[k] + '. Bấm để lọc, bấm lần nữa để bỏ lọc')));
    if (n) ['xong', 'thieu'].forEach((k) => { if (dem[k]) v.append(h('span', { style: 'width:' + (dem[k] / n) * 100 + '%;background:' + { xong: '#43a047', thieu: '#fb8c00' }[k] })); });
  }
  function veDo() {
    const box = $i('cs-bn-ds'), q = boDau($i('cs-bn-tim').value), cuon = box.scrollTop; box.innerHTML = '';
    const tt = new Map(bnDS.map((x) => [x, tinhTrang(x)])), chinh = bnDS.filter((x) => tt.get(x).loai !== 'nghi'), nghi = bnDS.filter((x) => tt.get(x).loai === 'nghi'), dem = { xong: 0, thieu: 0, chua: 0 };
    chinh.forEach((x) => { dem[tt.get(x).loai]++; }); veTong(chinh.length, dem, nghi.length);
    const khop = (x) => !q || boDau(x.hoTen + ' ' + x.maBN + ' ' + x.maBA).includes(q), laHC = (x) => cungBN(HC, x);
    const the = (x) => { const t = tt.get(x); return h('div', { class: 'cs-muc' + (laHC(x) ? ' chon' : '') + (t.loai === 'nghi' ? ' cs-mo' : ''), 'data-tt': t.loai, onclick: () => chonBN(x) }, h('div', { class: 'cs-bnt' }, h('i', { style: 'background:' + MAU_TT[t.loai] }), h('span', {}, x.hoTen)), h('div', { class: 'cs-phu' }, [x.maBN || x.maBA, x.namSinh, x.gioiTinh].filter(Boolean).join(' · ')), x.buong && h('div', { class: 'cs-phu' }, x.buong), tomTatBN(x, t)); };
    const a = chinh.filter((x) => (q ? khop(x) : !loc || tt.get(x).loai === loc || laHC(x))), b = q || !loc ? nghi.filter(khop) : [], dong = !q && !moNghi, thay = (t) => box.append(h('div', { class: 'cs-phu', style: 'padding:6px' }, t));
    a.forEach((x) => box.append(the(x)));
    if (!bnDS.length) thay('Lưới HIS đang trống – lọc lưới trên HIS rồi bấm 🔄.'); else if (q && !a.length && !b.length) thay('Không có BN khớp ô tìm.'); else if (!q && !a.length) thay(loc ? 'Không có ai ở mục "' + CHU_TT[loc] + '".' : 'Hôm nay chưa có ai tới ngày.');
    if (b.length) {
      const sot = b.filter((x) => tt.get(x).trong.length).length;
      box.append(h('button', { type: 'button', id: 'cs-nghi', class: 'cs-nghi', title: 'Người đã có phiếu hôm qua, hôm nay chưa tới ngày lọc. Ngày mai tự về danh sách trên. Script chỉ biết phiếu làm trên máy này', onclick: () => { moNghi = !moNghi; veDo(); } }, dong ? '▸' : '▾', 'Chưa tới ngày (' + b.length + ')', sot > 0 && h('span', { style: 'color:#a83c00;font-weight:normal' }, sot + ' người còn ô trống')));
      (dong ? b.filter(laHC) : b).forEach((x) => box.append(the(x)));
    }
    box.scrollTop = cuon;
  }
  function boSuaMau() {
    if (!banMau()) return true;
    if (!confirm('Phiếu Mẫu có ' + Object.keys(suaMau).length + ' ô sửa chưa lưu.\n\nOK = bỏ các ô đó và đi tiếp\nHuỷ = ở lại để lưu')) return false;
    suaMau = {}; return true;
  }
  let chuoiChon = Promise.resolve();
  async function chonBN(x) {
    if (ktChan()) return false;
    if (dangChay()) { log('⚠ Đang chạy – chờ xong hoặc bấm ⛔ Dừng'); return false; }
    if (tu && cungBN(tu.bn, x) && cungBN(HC, x) && tu.n === xem) return true;
    if (!boSuaMau()) return false;
    const toi = ++luot, truoc = chuoiChon; let xong; chuoiChon = new Promise((r) => { xong = r; });
    thuCai();
    HC = x; kqBox.style.display = 'none'; dangSuaGio = dangSuaTen = 0; if (!xem || xem === 'his' || xem === 'mau') xem = MAU ? 1 : 0;
    choTu = typeof xem === 'number' && xem && canDoc(recCua(x).p[xem - 1]) ? { bn: x, n: xem } : null; veHet();
    try {
      await huyTu(); await truoc; if (toi !== luot) return false;
      await dongPop(); if (toi !== luot) return false; await chonTrenHIS(x); if (toi !== luot) return false; log('✔ Đã chọn BN trên lưới HIS');
    } catch (e) { if (toi === luot) { log('⚠ ' + (e.message || e)); hetCho(x); } return false; } finally { xong(); }
    tuDoc(x); return true;
  }
  function chonXem(n) {
    if (n !== 'mau' && !boSuaMau()) return;
    if (dangChay()) return; xem = n; kqBox.style.display = 'none'; veHet();
  }

  const chuGioO = (s) => (s.gio || s.ngay ? (s.gio || 'giờ tờ điều trị') + (s.ngay ? ' ' + s.ngay : ' hôm nay') : 'giờ tờ điều trị');
  function veXanh() {
    const g = $i('cs-ghim'), box = $i('cs-ln-ds'); g.innerHTML = ''; box.innerHTML = '';
    g.append(h('div', { id: 'cs-the-mau', class: 'cs-muc cs-ghim' + (xem === 'mau' ? ' chon' : ''), onclick: () => chonXem('mau') }, h('div', { class: 'cs-hang' }, h('b', {}, '📌 Phiếu Mẫu'), h('span', { class: 'cs-phu' }, 'dùng chung')),
      h('div', { class: 'cs-phu' }, MAU ? 'Đặt lúc ' + fmt(new Date(MAU.luc)) + ' · ' + MAU.truong.filter((f) => gon(f.v)).length + ' ô có nội dung' : 'Chưa có. Đọc một phiếu đúng ý trên HIS rồi bấm "Đặt làm phiếu mẫu".')));
    if (!HC) { box.append(h('div', { class: 'cs-phu', style: 'padding:6px' }, 'Chọn bệnh nhân ở cột đỏ để hiện 3 phiếu.')); return; }
    const rec = recCua(HC);
    box.append(h('div', { class: 'cs-phu', style: 'padding:0 2px 5px;font-weight:bold' }, '3 phiếu của ' + HC.hoTen));
    rec.p.forEach((s) => box.append(theP(s, rec)));
  }
  function moTaChay(s, rec) {
    if (!s.tao) return ['cs-nl', 'Tạo phiếu', 'Tạo phiếu và điền hết', 'Đọc tờ điều trị, tạo phiếu trên HIS rồi điền theo Phiếu Mẫu, tờ điều trị và các ô bạn sửa. Không ký'];
    if (s.tao.tt !== 'du') return ['cs-nd', 'Điền tiếp', 'Điền tiếp phiếu đang dở', 'Điền tiếp vào đúng phiếu đã tạo, không tạo thêm. Không ký'];
    const g = canGhi(s, rec).length, tip = 'Đọc lại tờ điều trị, ghi các ô đã đổi vào phiếu này, giữ số bạn nhập tay. Không tạo thêm, không ký';
    if (g) return ['cs-cam', 'Cập nhật ' + g + ' ô', 'Đọc lại tờ, ghi ' + g + ' ô đã đổi', tip];
    if (!s.tai || s.toTay || conTrong(s, rec).length) return ['', 'Cập nhật từ tờ', !s.tai ? 'Lấy số của tờ điều trị vào phiếu' : 'Đọc lại tờ điều trị', tip];
    return ['cs-xong', '✔ Xong', 'Đã đủ số. Bấm để đọc lại tờ và cập nhật', tip];
  }
  function nutChay(s, rec, lop, boc) { const m = moTaChay(s, rec); return h('button', { type: 'button', class: 'cs-nut ' + lop + ' ' + m[0], disabled: dangChay(), title: m[2] + '. ' + m[3], onclick: boc(() => chay(s.n)) }, m[1]); }
  function theP(s, rec) {
    const t = s.tao, du = t && t.tt === 'du', khoa = dangChay(), dung1 = (f) => (e) => { e.stopPropagation(); f(e); };
    const hd = nutChay(s, rec, 'cs-nho cs-chayp', dung1);
    const taiT = h('button', { type: 'button', class: 'cs-nut cs-nho cs-nt cs-taitruoc', disabled: khoa, title: 'Đọc tờ điều trị rồi hiện số liệu lên bảng để xem và bổ sung. Chưa ghi gì lên HIS', onclick: dung1(() => taiTruoc(s.n)) }, '📥 Tải tờ');
    let gio;
    if (t) gio = h('span', { class: 'cs-gio co' }, '🕘 ' + fmt(new Date(t.khi)));
    else if (dangSuaGio === s.n) gio = suaGio(s);
    else gio = h('span', { class: 'cs-gio', title: 'Phiếu lấy giờ của tờ điều trị. Bấm để gõ giờ, ngày khác', onclick: dung1(() => { if (khoa) return; dangSuaTen = 0; dangSuaGio = s.n; veXanh(); }) }, '🕘 ' + (s.san && !s.gio && !s.ngay ? fmt(new Date(s.san.to.gio)) : chuGioO(s)));
    const soMauP = mauCua(s, rec), chon = h('select', { class: 'cs-in cs-chonmau' + (!t && !soMauP ? ' thieu' : ''), disabled: !!t || khoa, title: 'Mẫu HIS dùng để điền thuốc, vật tư cho phiếu này', onclick: (e) => e.stopPropagation(), onchange: (e) => { const v = +e.target.value, bo = suaTheoMau(oCua(s.n)).length; if (bo && !confirm('Đổi mẫu thì bỏ ' + bo + ' ô thuốc, vật tư bạn đã sửa ở phiếu này.\n\nOK = đổi mẫu\nHuỷ = giữ mẫu cũ')) { veHet(); return; } suaRec(HC, (r) => { r.p[s.n - 1].mau = v; r.p[s.n - 1].ngayLam = homNay(); }); veHet(); } },
      t ? h('option', { value: '0' }, t.mau) : [h('option', { value: '0' }, '– chọn mẫu thuốc, vật tư –')].concat(mau3.map((x, i) => h('option', { value: String(i + 1), disabled: !gon(x) }, 'Mẫu ' + (i + 1) + ': ' + (gon(x) || '(chưa nhập tên)')))));
    chon.value = t ? '0' : String(soMauP);
    const lai = tinhLayLai(s, rec), ngayLai = lai && chuNgay(new Date(lai.khi)).slice(0, 5), boLai = lai && lai.bo.length ? 'Không lấy: ' + lai.bo.map((x) => x.nhan + ' (' + x.vi + ')').join(', ') : '';
    const n = canGhi(s, rec).length, sua = Object.keys(s.sua).length, trong = conTrong(s, rec), nhoMau = !t && !s.mau && soMauP ? ' · mẫu thuốc như lần trước' : '';
    const tt = dangTu(s.n) ? ['#1565c0', '⏳ Đang đọc tờ điều trị…'] : s.san ? ['#1565c0', '📥 Đã đọc tờ ' + fmt(new Date(s.san.to.gio)) + ', chưa ghi lên HIS' + (trong.length ? ' · còn trống ' + trong.join(', ') : '') + nhoMau] : !t ? (sua ? ['#546e7a', 'Chưa tạo · ' + sua + ' ô bạn sửa sẵn' + nhoMau] : ['#546e7a', 'Chưa tạo' + nhoMau]) : !du ? ['#c62828', 'Phiếu còn thiếu nội dung' + (t.ma ? ' · ' + t.ma : '')] : s.tai ? ['#2e7d32', '✔ Đã điền theo tờ ' + fmt(new Date(s.tai.to.gio)) + (trong.length ? ' · còn trống ' + trong.join(', ') : '')] : ['#e65100', 'Đã tạo' + (t.ma ? ' ' + t.ma : '') + ' · chưa có số của tờ điều trị'];
    return h('div', { class: 'cs-muc cs-phieu-the' + (xem === s.n ? ' chon' : '') + (s.loi || (t && !du) ? ' loi' : ''), 'data-n': String(s.n), onclick: () => chonXem(s.n) },
      h('div', { class: 'cs-hang' }, dangSuaTen === s.n && !khoa ? oSuaTen(s.n) : oTen(s.n), hd), h('div', { class: 'cs-hang', style: 'margin:7px 0 5px' }, gio, taiT), chon,
      h('div', { class: 'cs-phu', style: 'color:' + tt[0] }, tt[1]),
      n > 0 && h('div', { class: 'cs-phu', style: 'color:#a83c00' }, n + ' ô đã đổi, chưa ghi lên HIS'),
      !dangTu(s.n) && nhacCua(s.n) && h('div', { class: 'cs-phu cs-nhactu', style: 'color:#a83c00' }, nhacCua(s.n)),
      s.loi && h('div', { class: 'cs-phu', style: 'color:#c62828' }, s.loi),
      lai && lai.lay.length > 0 && h('button', { type: 'button', class: 'cs-nut cs-nho cs-nt cs-laylai', disabled: khoa, title: ('Đưa lại các ô bạn đã sửa ở phiếu ' + fmt(new Date(lai.khi)) + ': ' + lai.lay.map((x) => x.nhan).join(', ') + '. Chỉ hiện lên bảng để bạn xem, chưa ghi HIS. ') + (boLai && boLai + '. ') + 'Không lấy số đo, giờ, cân, UFR, UF của lần trước', onclick: dung1(() => layLai(s.n)) }, '⏪ Lấy như lần trước ' + ngayLai + ' (' + lai.lay.length + ' ô)'),
      lai && !lai.lay.length && !lai.daLay && boLai && h('div', { class: 'cs-phu' }, 'Ô bạn sửa lần trước ' + ngayLai + ' – ' + boLai.charAt(0).toLowerCase() + boLai.slice(1)),
      !t && s.truocDo && h('div', { class: 'cs-phu' }, 'Lần trước: ' + s.truocDo + (lai && !lai.coSua ? ' · không sửa ô nào' : '')),
      t && h('div', { class: 'cs-phu' }, h('span', { style: 'cursor:pointer;text-decoration:underline', title: 'Bỏ liên kết với phiếu này để làm phiếu mới. Phiếu trên HIS vẫn còn', onclick: dung1(() => lamLai(s.n)) }, '↺ Làm phiếu mới')));
  }
  function oTen(n) {
    return h('span', { class: 'cs-tenp', title: 'Bấm để sửa tên phiếu. Tên chỉ hiện trên bảng này, không ghi lên HIS', onclick: (e) => {
      e.stopPropagation(); if (dangChay()) return; if (xem !== n) { chonXem(n); if (xem !== n) return; }
      dangSuaTen = n; tenNhap = null; dangSuaGio = 0; veXanh();
    } }, tenPhieu(n));
  }
  function oSuaTen(n) {
    const x = HC, o = h('input', { class: 'cs-in cs-tensua', value: tenNhap == null ? gon(tenPhieu(n)) : tenNhap, maxlength: '60', placeholder: gon(tenGoc(x, n)), title: 'Enter để lưu, Esc để thôi. Xoá trống thì về tên bệnh nhân', autocomplete: 'off', onclick: (e) => e.stopPropagation(), oninput: () => { tenNhap = o.value; } });
    const thoi = (luu) => {
      if (dangSuaTen !== n || !o.isConnected) return; dangSuaTen = 0; tenNhap = null;
      const v = gon(o.value), md = gon(tenGoc(x, n));
      if (luu && v !== gon(tenPhieu(n, x))) suaRec(x, (r) => { r.ten = Object.assign({}, r.ten); if (!v || v === md) delete r.ten[n]; else r.ten[n] = v; });
      o.replaceWith(oTen(n)); veTen();
    };
    o.addEventListener('keydown', (e) => { if (e.isComposing) return; if (e.key === 'Enter') { e.preventDefault(); thoi(true); } if (e.key === 'Escape') { e.stopPropagation(); thoi(false); } });
    o.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== o) thoi(true); }, 0));
    setTimeout(() => { if (o.isConnected) { o.focus(); if (tenNhap == null) o.select(); } }, 0);
    return o;
  }
  function veTen() {
    if (typeof xem !== 'number' || !xem || !HC) return; const a = document.querySelector('#cs-dk .cs-tde'), b = $i('cs-ten');
    if (a) a.textContent = tenPhieu(xem); if (b) b.textContent = tenPhieu(xem);
  }
  function suaGio(s) {
    const g = h('input', { class: 'cs-in', value: s.gio, placeholder: '0730', title: 'Giờ, gõ 0730. Để trống = lấy giờ của tờ điều trị', style: 'width:54px;font-size:12px;padding:2px 4px', maxlength: '5' }), n = h('input', { class: 'cs-in', value: s.ngay, placeholder: 'hôm nay', title: 'Ngày, gõ 2912. Không ghi năm thì lấy ngày gần nhất', style: 'width:84px;font-size:12px;padding:2px 4px', maxlength: '10' });
    const xong = (a, b) => { suaRec(HC, (r) => { const x = r.p[s.n - 1]; x.gio = a; x.ngay = b === homNay() ? '' : b; x.ngayLam = a || b || Object.keys(x.sua).length || x.mau ? homNay() : x.ngayLam; if (x.san && x.san.tu) x.san = null; }); dangSuaGio = 0; veHet(); huyTu().then(() => tuDoc(HC)); };
    const ok = () => { const a = chuanGio(g.value), b = chuanNgay(n.value); g.classList.toggle('sai', a == null); n.classList.toggle('sai', b == null); if (a != null && b != null) xong(a, b); };
    const thoi = () => { dangSuaGio = 0; veXanh(); };
    const w = h('div', { class: 'cs-gios', onclick: (e) => e.stopPropagation() }, g, n, h('button', { type: 'button', title: 'Lưu giờ', onclick: ok }, '✓'), h('button', { type: 'button', title: 'Lấy giờ của tờ điều trị', onclick: () => xong('', '') }, '↺'), h('button', { type: 'button', title: 'Thôi', onclick: thoi }, '✕'));
    w.addEventListener('keydown', (e) => { if (e.key === 'Enter') ok(); if (e.key === 'Escape') { e.stopPropagation(); thoi(); } });
    setTimeout(() => { if (g.isConnected) { g.focus(); g.select(); } }, 0);
    return w;
  }
  function layLai(n) {
    if (dangChay() || !HC || !boSuaMau()) return; let kq = null;
    suaRec(HC, (r) => { const o = r.p[n - 1]; kq = tinhLayLai(o, r); if (!kq || !kq.lay.length) return; kq.lay.forEach((x) => { o.sua[x.k] = Object.assign({ v: x.v, nhan: x.nhan }, x.m ? { m: x.m } : null); }); o.ngayLam = homNay(); });
    xem = n; veHet(); if (!kq || !kq.lay.length) return;
    const KQ = [['✔', 'Đã lấy ' + kq.lay.length + ' ô bạn sửa ở phiếu ' + fmt(new Date(kq.khi)) + ': ' + kq.lay.map((x) => x.nhan).join(', ')]].concat(kq.bo.map((x) => ['⚠', 'Không lấy ' + x.nhan + ': ' + x.vi]), [['•', 'Xem lại các ô này trước khi bấm Tạo phiếu. Không đúng thì bấm "Bỏ các ô đã sửa".']]);
    KQ.slice(0, -1).reverse().forEach((x) => log(x[0] + ' ' + x[1])); veKQ(KQ, tenPhieu(n));
  }
  function lamLai(n) {
    if (dangChay()) return; const s = oCua(n); if (!s || !s.tao) return;
    if (!confirm('Làm phiếu mới ở ô "' + tenPhieu(n) + '"?\n\nPhiếu ' + fmt(new Date(s.tao.khi)) + (s.tao.ma ? ' (' + s.tao.ma + ')' : '') + ' vẫn còn trên HIS, script không xoá.' + (s.tao.tt !== 'du' ? '\nPhiếu đó đang thiếu nội dung, bạn tự xoá hoặc điền trên HIS.' : !s.tai ? '\nPhiếu đó chưa tải số liệu từ tờ điều trị.' : ''))) return;
    suaRec(HC, (r) => { const m = oMoi(n); m.truocDo = chuPhieuCu(s); ghiLan(r, s); r.p[n - 1] = m; }); xem = n; veHet();
  }
  function tinhKhi(s) {
    const x = nowHIS(), n = tuNgay(s.ngay) || x, [a, b] = s.gio ? s.gio.split(':').map(Number) : [x.getHours(), x.getMinutes()];
    return new Date(n.getFullYear(), n.getMonth(), n.getDate(), a, b, 0, 0);
  }

  function veBNc() {
    const b = $i('cs-bn'), o = (t, v) => v && h('span', {}, h('b', {}, t + ': '), v); b.innerHTML = '';
    if (!HC) { b.append('Chưa chọn bệnh nhân.'); return; }
    b.append(...[h('b', { class: 'cs-lon' }, HC.hoTen), o('Mã BN', HC.maBN || '(lưới không có)'), o('Năm sinh', HC.namSinh), o('Giới tính', HC.gioiTinh), o('Mã BA', HC.maBA)].filter(Boolean));
  }
  function datKho(tho) {
    const v = canHopLe(tho), k = bnKhoa(HC), kk = MAU && MAU.kho; if (gon(tho) && !v) return '"' + gon(tho).slice(0, 12) + '" không đúng, gõ dạng 54.5 (15 đến 250 kg)';
    CK = docJSON(K_CK, {}) || {}; const cu = CK[k] ? CK[k].v : '';
    if (v && cu && Math.abs(v - cu) >= 5 && !confirm('Cân khô của ' + HC.hoTen + ' đổi từ ' + cu + ' kg sang ' + v + ' kg.\n\nOK = đúng\nHuỷ = giữ ' + cu + ' kg')) return 'giữ ' + cu + ' kg';
    ghiCK(k, v); if (kk && recCua(HC).p.some((o) => o.sua[kk])) suaRec(HC, (r) => r.p.forEach((o) => { delete o.sua[kk]; }));
    log(v ? '✔ Đã nhớ cân khô của BN đang chọn' : 'Đã bỏ cân khô của BN đang chọn'); return '';
  }
  let nhanLuc = 0, choVe = null;
  const veCho = () => { const f = choVe; choVe = null; if (f) f(); };
  window.addEventListener('pointerdown', () => { nhanLuc = Date.now(); }, true);
  ['pointerup', 'pointercancel'].forEach((t) => window.addEventListener(t, () => { nhanLuc = 0; if (choVe) setTimeout(veCho, 40); }, true));
  function veSau(f) { if (nhanLuc && Date.now() - nhanLuc < 3000) { const g = choVe; choVe = g ? () => { g(); f(); } : f; setTimeout(veCho, 1500); } else f(); }
  function veDK() {
    const b = $i('cs-dk'), p = HC && phieuHIS.get(bnKhoa(HC)), khoa = dangChay(); b.innerHTML = '';
    b.append(h('span', { class: 'cs-tde' }, xem === 'mau' ? '📌 Phiếu Mẫu' : xem === 'his' ? '📖 Phiếu trên HIS' : xem && HC ? tenPhieu(xem) : 'Chưa chọn phiếu'));
    if (xem === 'his' && p) {
      const s = h('select', { id: 'cs-nguon', class: 'cs-in', style: 'max-width:250px', disabled: khoa, title: 'Chọn phiếu khác của bệnh nhân này', onchange: (e) => doc(p.tatCa[+e.target.value].chu) }, p.tatCa.map((x, i) => h('option', { value: String(i) }, x.t == null ? 'dòng ' + (i + 1) : fmt(new Date(x.t)))));
      s.value = String(p.tatCa.findIndex((x) => x.chu === p.nguon.chu)); b.append(s);
      const n = nut('cs-datmau', '📌 Đặt làm phiếu mẫu', 'cs-timm', 'Lưu nội dung phiếu đang hiện làm Phiếu Mẫu dùng chung', datMau); n.disabled = khoa; b.append(n);
    }
    b.append(h('span', { style: 'margin-left:auto' }));
    const n = nut('cs-doc', p ? '📖 Đọc lại phiếu trên HIS' : '📖 Đọc phiếu trên HIS', 'cs-nt', 'Mở phiếu gần nhất của bệnh nhân trên HIS rồi hiện ở đây, chỉ đọc', () => doc('')); n.disabled = !HC || khoa; b.append(n);
  }
  function veTo() {
    const b = $i('cs-tobar'), s = typeof xem === 'number' && xem && HC ? oCua(xem) : null; b.innerHTML = '';
    if (!s || (s.tao && s.tao.tt !== 'du')) { b.style.display = 'none'; return; }
    b.style.display = ''; const ds = dsTo.get(bnKhoa(HC)) || [];
    const sel = h('select', { id: 'cs-to', class: 'cs-in', style: 'max-width:270px', disabled: dangChay() || !ds.length, title: !ds.length ? 'Bấm 📥 Tải tờ thì có danh sách tờ để chọn' : s.tao ? 'Chọn tờ khác nếu script lấy chưa đúng, chọn xong script tự chạy lại' : 'Chọn tờ để lấy giờ phiếu và số liệu, rồi bấm Tạo phiếu', onchange: (e) => { const v = e.target.value; suaRec(HC, (r) => { r.p[s.n - 1].toTay = v; if (!r.p[s.n - 1].tao) r.p[s.n - 1].ngayLam = homNay(); }); veHet(); if (s.tao) chay(s.n); else if (v) taiTruoc(s.n); } }, h('option', { value: '' }, s.san || s.tai ? 'tờ đang dùng: ' + fmt(new Date((s.san || s.tai).to.gio)) : 'tự chọn: gần nhất tính tới ' + (s.tao || s.gio ? 'giờ phiếu' : 'lúc tạo')), ds.map((x) => h('option', { value: x.ma }, fmt(new Date(x.gio)) + (x.so ? ' · ' + x.so : ''))));
    sel.value = s.toTay || ''; if (sel.selectedIndex < 0) sel.value = '';
    b.append(h('label', {}, '📄 Tờ điều trị', sel), tinTo(s));
  }
  function tinTo(s) {
    const tin = h('span', { id: 'cs-totin' }), them = (c, x) => tin.append(h('span', { class: c }, x));
    if (dangTu(s.n)) them('xam', '⏳ Đang đọc tờ điều trị, bạn cứ nhập các ô khác'); else if (s.san) { them('cam', 'Đã đọc tờ ' + fmt(new Date(s.san.to.gio)) + (s.san.to.so ? ' · ' + s.san.to.so : '') + ', chưa ghi lên HIS'); const tr = conTrong(s, recCua(HC)); if (tr.length) them('do', ' · Còn trống: ' + tr.join(', ')); } else if (s.tai) { them('', 'Đã điền theo tờ ' + fmt(new Date(s.tai.to.gio)) + (s.tai.to.so ? ' · ' + s.tai.to.so : '')); const tr = conTrong(s, recCua(HC)); if (tr.length) them('do', ' · Còn trống: ' + tr.join(', ')); } else if (s.tao) them('cam', 'Phiếu này chưa có số của tờ điều trị'); else them('', s.gio ? 'Giờ phiếu do bạn gõ, số liệu lấy từ tờ này' : 'Giờ phiếu và số liệu lấy từ tờ này');
    if (!dangTu(s.n) && nhacCua(s.n)) them('cam', ' · ' + nhacCua(s.n));
    if (s.tao && s.toTay) them('cam', ' · bấm Cập nhật từ tờ để lấy số của tờ vừa chọn');
    return tin;
  }
  function veTin() { const c = $i('cs-totin'), s = typeof xem === 'number' && xem && HC ? oCua(xem) : null; if (c && s) c.replaceWith(tinTo(s)); }
  function veNhac() {
    const e = $i('cs-nhac'), khoa = dangChay(); e.innerHTML = ''; e.className = ''; const them = (...x) => e.append(...x);
    if (viec) them('⏳ ' + viec.chu + '…');
    else if (xem === 'mau' && MAU) {
      const r = MAU.truong.filter((f) => f.rieng && gon(suaMau[f.key] !== undefined ? suaMau[f.key] : f.v));
      them('Nội dung này dùng cho mọi bệnh nhân. Thuốc, vật tư, dịch truyền, thời gian lọc, giờ lọc, cân nặng, sinh hiệu trước lọc, UFR, UF và thông tin bệnh nhân không lưu ở đây.');
      if (r.length) { them(h('b', {}, ' Ô riêng từng người đang có trong mẫu: ' + r.map((f) => f.nhan).join(', ') + ' – xoá đi nếu không dùng chung được.')); e.className = 'canh'; }
    } else if (xem === 'his' && HC && phieuHIS.get(bnKhoa(HC))) {
      const p = phieuHIS.get(bnKhoa(HC)); them('Đang hiện ' + tenNguon(p.nguon) + (p.ma ? ' (' + p.ma + ')' : '') + ', chỉ để xem. Đúng nội dung muốn dùng chung thì bấm "Đặt làm phiếu mẫu".');
      if (p.lech.length) { them(h('b', {}, ' Ô khác tên trên HIS: ' + p.lech.join(', ') + '.')); e.className = 'canh'; }
    } else if (typeof xem === 'number' && xem && HC && MAU) {
      const rec = recCua(HC), s = rec.p[xem - 1], t = tinhO(s, rec), n = demMacDinh(s, rec).length, r = MAU.truong.filter((f) => f.rieng && t.r[f.key].ng === 'mau' && gon(t.r[f.key].v));
      if ((s.san || s.tai) && t.loi) { them(h('b', {}, 'Chưa tính UFR, UF: ' + t.loi + '. ')); e.className = 'canh'; }
      if (t.canh) { them(h('b', {}, t.canh + '. ')); e.className = 'canh'; }
      const m = !s.tao && mauCua(s, rec); if (m && gon(mau3[m - 1]) && !ndMau(mau3[m - 1])) them('Chưa có nội dung Mẫu ' + m + ' trên bảng: bấm ⚙ Mẫu thuốc rồi 📥 Tải nội dung 3 mẫu để xem trước. ');
      if (!MAU.kho) { them(h('b', {}, 'Phiếu Mẫu không có đúng một ô "Cân khô" nên chưa có chỗ nhập cân khô. ')); e.className = 'canh'; }
      if (r.length) them('Ô riêng từng người lấy theo mẫu: ' + r.map((f) => f.nhan).join(', ') + '. ');
      if (s.tao && s.tao.tt === 'du' && s.tao.mauLuc !== MAU.luc) them('Phiếu Mẫu đã đổi sau khi tạo phiếu này, xem nội dung thật bằng "Đọc phiếu trên HIS". ');
      if (s.tao && s.tao.tt === 'du' && n) them('Còn số đo lấy từ Phiếu Mẫu, xem lại trước khi ký.');
    }
    e.style.display = e.childNodes.length ? '' : 'none';
    const c = $i('cs-chan'), trai = h('div', { style: 'display:flex;gap:6px;flex-wrap:wrap' }), phai = h('div', { style: 'display:flex;gap:8px;align-items:center;flex-wrap:wrap' }); c.innerHTML = ''; c.append(trai, phai);
    const lon = (id, chu, them1, title, f, tat) => { const b = nut(id, chu, them1, title, f); b.style.fontSize = '13px'; b.style.padding = '7px 16px'; b.disabled = khoa || !!tat; return b; };
    if (xem === 'mau' && MAU) { const n = Object.keys(suaMau).length; const b = nut('cs-bosua', '↩ Bỏ các ô đã sửa', 'cs-nt', 'Trả Phiếu Mẫu về bản đã lưu', () => { suaMau = {}; veHet(); }); b.disabled = khoa || !n; trai.append(b); phai.append(lon('cs-luumau', '💾 Lưu Phiếu Mẫu' + (n ? ' (' + n + ' ô sửa)' : ''), 'cs-timm', 'Lưu các ô đã sửa vào Phiếu Mẫu', luuMau, !n)); }
    if (typeof xem === 'number' && xem && HC) {
      const rec = recCua(HC), s = rec.p[xem - 1], n = Object.keys(s.sua).length, b = nut('cs-bosua', '↩ Bỏ các ô đã sửa', 'cs-nt', 'Bỏ các ô bạn sửa ở phiếu này', () => { suaRec(HC, (r) => { r.p[s.n - 1].sua = {}; }); kqBox.style.display = 'none'; veHet(); }); b.disabled = khoa || !n; trai.append(b);
      phai.append(h('span', { id: 'cs-ten', style: 'font-size:12px;color:#37474f' }, tenPhieu(xem)));
      const m = nutChay(s, rec, '', (x) => x); m.id = 'cs-chay'; m.style.fontSize = '14px'; m.style.padding = '8px 26px';
      phai.append(h('span', { id: 'cs-viec', class: 'cs-phu', style: 'font-size:12px' }, moTaChay(s, rec)[2]), m);
    }
    $i('cs-dung').disabled = !viec && !tu; $i('cs-laymau').disabled = khoa || !HC; [0, 1, 2].forEach((i) => { $i('cs-m3-' + i).disabled = khoa; });
  }

  let MAU_CAY = null, MAU_CAY_LUC = 0;
  function dungLayout() {
    if (!MAU_CAY || MAU_CAY_LUC !== MAU.luc) { MAU_CAY = document.adoptNode(new DOMParser().parseFromString(MAU.html, 'text/html').body.firstElementChild); MAU_CAY_LUC = MAU.luc; }
    const c = MAU_CAY.cloneNode(true); return { cay: c, css: MAU.css, truong: MAU.truong.map((f, i) => Object.assign({}, f, { els: [...c.querySelectorAll('[data-cs-o="' + i + '"]')] })) };
  }
  function anNgay(goc, truong) {
    const o = truong.filter((f) => /^datepicker_TG(TP|TH)$/.test(f.key)).flatMap((f) => f.els).filter((e) => !e.classList.contains('cs-an')), khac = truong.flatMap((f) => f.els).filter((e) => !/^datepicker_TG(TP|TH)$/.test(e.id)), truocO = (a, b) => !!(a.compareDocumentPosition(b) & 4), g = goc.querySelector('.cs-goc'); if (!g) return;
    o.forEach((e) => {
      const w = document.createTreeWalker(g, 4), chu = []; while (w.nextNode()) { const n = w.currentNode; if (!truocO(n, e)) break; if (gon(n.data)) chu.push(n); }
      const n = chu.reverse().slice(0, 4).find((x) => /^ngay (tao|thuc hien)( phieu)?$/.test(boDau(x.data).replace(/[:*()]/g, ' ').replace(/\s+/g, ' ').trim()) && !khac.some((y) => truocO(x, y) && truocO(y, e)));
      const an = [e]; if (n) { const b = h('span', {}); n.replaceWith(b); b.append(n); an.push(b); }
      an.forEach((x) => {
        x.classList.add('cs-an');
        for (let q = x.parentElement; q && q !== g && q.parentElement !== g; q = q.parentElement) { const c = q.cloneNode(true); c.querySelectorAll('.cs-an').forEach((y) => y.remove()); if (gon(c.textContent.replace(/[:*()]/g, '')) || khac.some((y) => q.contains(y)) || [...c.querySelectorAll('input, select, textarea')].length) break; q.classList.add('cs-an'); }
      });
    });
  }
  let veLai = null;
  const oNoi = (f) => f.key === MAU.kho || RE_SAU.test(boDau(f.nk || f.nhan));
  function vePhieu() {
    veLai = null; const cu = $i('cs-phieu'), cuon = [cu.scrollTop, cu.scrollLeft], cuKhoa = cu.dataset.k || '', moi = h('div', { id: 'cs-phieu' }), so = typeof xem === 'number' && xem, p = xem === 'his' ? HC && phieuHIS.get(bnKhoa(HC)) : (xem === 'mau' || (so && HC)) && MAU ? dungLayout() : null;
    if (!p) {
      const buoc = (...x) => h('div', { style: 'margin:6px 0' }, ...x);
      moi.append(h('div', { style: 'max-width:640px;margin:0 auto;padding:24px 12px;color:#455a64;font-size:13px' }, !MAU ? [h('b', {}, 'Chưa có Phiếu Mẫu. Đặt một lần rồi dùng cho mọi bệnh nhân:'), buoc('1. Chọn ở cột đỏ một bệnh nhân đã có phiếu đúng nội dung bạn muốn dùng chung.'), buoc('2. Bấm ', h('b', {}, '📖 Đọc phiếu trên HIS'), '. Script chỉ đọc, không ghi gì.'), buoc('3. Xem lại phiếu hiện ở đây rồi bấm ', h('b', {}, '📌 Đặt làm phiếu mẫu'), '.')] : !HC ? 'Chọn bệnh nhân ở cột đỏ, hoặc bấm 📌 Phiếu Mẫu để xem và sửa mẫu.' : 'Chọn một phiếu ở cột xanh.'));
      cu.replaceWith(moi); return;
    }
    const goc = moi.attachShadow({ mode: 'open' }); moi.dataset.k = String(xem) + (HC ? bnKhoa(HC) : '');
    goc.append(...p.css.map((x) => { if (x.href) { const n = document.createElement('link'); n.rel = 'stylesheet'; n.href = x.href; return n; } return h('style', {}, x.chu); }), h('style', {}, CSS_PHIEU), h('div', { class: 'cs-goc' }, p.cay));
    const rec = so ? recCua(HC) : null, s = so ? rec.p[so - 1] : null, khoa = dangChay();
    anNgay(goc, p.truong);
    if (so) p.truong.filter(oNoi).forEach((f) => f.els.forEach((e) => e.classList.add('cs-noi')));
    const ve = (chi) => {
      const t = s ? tinhO(s, rec) : null, ck = rec && CK[rec.k];
      p.truong.forEach((f) => {
        if (chi === f.key) return;
        let v, tat = false;
        if (xem === 'his') { v = f.goc; tat = true; if (f.v0 === undefined) f.v0 = f.goc; } else if (xem === 'mau') { v = suaMau[f.key] !== undefined ? suaMau[f.key] : f.v; tat = !!f.nhom; } else {
          const x = t.r[f.key]; v = x.v; tat = ['dd', 'khoa', 'ngayphieu'].includes(f.nhom) || (!!s.tao && s.tao.tt !== 'du' && f.key !== MAU.kho);
        }
        if (xem !== 'his') datGiaTri(f, v, f.els);
        f.els.forEach((e) => { e.disabled = tat || khoa; e.readOnly = false; e.title = f.nhan + (f.nhom === 'nap' && xem === 'mau' ? ' (do mẫu HIS điền)' : f.nhom === 'cankho' && xem === 'mau' ? ' (nhập ở phiếu của từng bệnh nhân)' : f.nhom === 'cankho' && ck ? ' (nhập ngày ' + ck.ngay + ')' : f.nhom === 'to' && xem === 'mau' ? ' (lấy từ tờ điều trị hoặc nhập tay, không lưu trong mẫu)' : f.nhom === 'uf' && xem === 'mau' ? ' (script tự tính)' : ''); });
      });
    };
    ve();
    if (so) veLai = () => {
      if (!moi.isConnected) return; const r1 = recCua(HC), a = goc.activeElement, f = a && p.truong.find((x) => x.els.includes(a));
      Object.assign(s, r1.p[so - 1]); Object.assign(rec, r1); rec.p[so - 1] = s; ve(f ? f.key : undefined);
    };
    const baoKho = (f, l) => { goc.querySelectorAll('.cs-loio').forEach((x) => x.remove()); if (l) f.els[0].insertAdjacentElement('afterend', h('span', { class: 'cs-loio' }, l)); };
    const doi = (e) => {
      const f = p.truong.find((x) => x.els.includes(e.target)); if (!f || xem === 'his') return;
      const v = giaTri(f);
      if (xem === 'mau') { if (khopGT(v, f.v)) delete suaMau[f.key]; else suaMau[f.key] = v; veNhac(); return; }
      if (f.key === MAU.kho && e.type === 'change') {
        const l = datKho(v); if (l) suaRec(HC, (r1) => { delete r1.p[so - 1].sua[f.key]; });
        const r1 = recCua(HC); Object.assign(s, r1.p[so - 1]); rec.p[so - 1] = s; ve(); baoKho(f, l);
        veSau(() => { veDo(); veXanh(); veTin(); veNhac(); }); return;
      }
      const r = suaRec(HC, (r1) => { const o = r1.p[so - 1], t0 = (() => { const c = Object.assign({}, o, { sua: Object.assign({}, o.sua) }); delete c.sua[f.key]; return tinhO(c, r1).r[f.key]; })(), goc1 = t0.v; if (khopGT(v, goc1)) delete o.sua[f.key]; else { o.sua[f.key] = { v, nhan: f.nhan }; const m = !o.tao && (f.nhom === 'nap' || t0.ng === 'nap') && gon(mau3[mauCua(o, r1) - 1]); if (m) o.sua[f.key].m = m; } o.ngayLam = homNay(); });
      Object.assign(s, r.p[so - 1]); rec.p[so - 1] = s; ve(f.key);
      veSau(() => { veDo(); veXanh(); veTin(); veNhac(); });
    };
    goc.addEventListener('input', doi); goc.addEventListener('change', doi);
    cu.replaceWith(moi); if (cuKhoa === moi.dataset.k) { moi.scrollTop = cuon[0]; moi.scrollLeft = cuon[1]; }
  }
  let ngayVe = '';
  function doiNgay() { if (!ktDuoc()) return; if (ngayVe && homNay() !== ngayVe && !viec && !tu && !banMau() && !dangSuaGio && !dangSuaTen) { PH = docJSON(K_PH, {}) || {}; veHet(); } }
  function veHet() { ngayVe = homNay(); veDo(); veXanh(); veBNc(); veDK(); veTo(); vePhieu(); veNhac(); veDsMau(); }

  function datMau() {
    const p = HC && phieuHIS.get(bnKhoa(HC)); if (!p) return;
    if (MAU && !confirm('Thay Phiếu Mẫu đang có (đặt lúc ' + fmt(new Date(MAU.luc)) + ') bằng phiếu đang hiện?\n\nCác phiếu đã tạo trên HIS không đổi.')) return;
    const kq = dungMau(p, HC), b = kq.bo; if (!kq.giu) { alert('Phiếu đang hiện không có nội dung nào để làm mẫu.'); return; }
    try { luuJSON(K_MAU, kq.mau); } catch (e) { alert('Không lưu được Phiếu Mẫu trên máy: ' + (e.message || e)); return; }
    MAU = kq.mau; suaMau = {}; xem = 'mau'; veHet();
    const bo = [[b.nap, 'thuốc, vật tư'], [b.cankho, 'cân khô'], [b.to, 'cân, giờ lọc, sinh hiệu trước lọc'], [b.uf, 'UFR, UF'], [b.dd, 'thông tin bệnh nhân'], [b.ngay, 'ngày tháng'], [b.khoa, 'HIS khoá']].filter((x) => x[0]).map((x) => x[0] + ' ô ' + x[1]);
    log('✔ Đã đặt Phiếu Mẫu: giữ ' + kq.giu + ' ô' + (bo.length ? ', không lưu ' + bo.join(', ') : ''));
  }
  function luuMau() {
    const n = Object.keys(suaMau).length; if (!n || !MAU) return;
    MAU.truong.forEach((f) => { if (suaMau[f.key] !== undefined) f.v = suaMau[f.key]; }); MAU.luc = nowHIS().getTime(); suaMau = {}; luuJSON(K_MAU, MAU); veHet(); log('💾 Đã lưu ' + n + ' ô vào Phiếu Mẫu');
  }

  const tntBan = () => { const x = $i('hisad-runbox'); return !!x && hien(x) && /^\s*(⏳|⏸)/.test(x.textContent); };
  const popKhac = () => [...document.querySelectorAll('.jBox-wrapper iframe, .ui-dialog iframe, [id^="jBoxID"] iframe')].filter((f) => hien(f) && f !== timKhung(KHUNG_DS)).length > 0;
  function banRon() {
    if (viec) return 'Đang chạy việc khác – chờ xong hoặc bấm ⛔ Dừng';
    if (tntBan()) return 'Script Thận Nhân Tạo đang chạy – chờ xong rồi làm tiếp';
    if (popKhac()) return 'Đang có popup khác mở trên HIS – lưu hoặc đóng popup đó rồi làm lại';
    return '';
  }
  async function vietDoc(chu, fn) {
    if (ktChan()) return;
    if (!(await nhuongTu())) return;
    const b = banRon(); if (b) { log('⚠ ' + b); return; } if (!HC) { log('⚠ Chọn bệnh nhân ở cột đỏ trước'); return; }
    if (!boSuaMau()) return;
    dung = false; daHoiTrung = ''; viec = { loai: 'doc', chu }; log('📖 ' + chu); veHet();
    try { await layGioHIS(); await fn(HC); } catch (e) { const huy = dung; dung = false; try { await dongPop(); } catch (e2) { log('⚠ ' + e2.message); } log(huy ? '⛔ Đã dừng' : '✖ ' + String((e && e.message) || e)); } finally { viec = null; dung = false; veHet(); }
  }
  const doc = (chon) => vietDoc('Đang đọc phiếu trên HIS', async (bn) => { const p = await docPhieu(bn, nowHIS(), chon); phieuHIS.set(bnKhoa(bn), p); xem = 'his'; log('✔ Đã đọc ' + tenNguon(p.nguon) + ', ' + p.truong.length + ' ô'); });
  const taiMau = () => vietDoc('Đang tải nội dung mẫu từ HIS', async (bn) => {
    const { d, ds } = await moDanhSach(bn), tenM = [...new Set(mau3.map(gon).filter(Boolean))]; let ct = null, ng = '';
    if (!ds.length) throw new Error('bệnh nhân này chưa có phiếu nào để mở mẫu ra xem – chọn BN đã có phiếu chưa ký rồi bấm lại');
    for (const x of xepNguon(ds, nowHIS()).slice(0, 4)) {
      const c = await moChiTiet(d, ds.find((r) => chuDong(r) === x.chu), tenNguon(x)); await cho(() => cacMau(d).length, 4000);
      const cbo = d.getElementById('cboTEMPLATE');
      if (cacMau(d).length && !cbo.disabled && chiaNhom(c.truong).nap.some((f) => !f.khoa)) { ct = c; ng = tenNguon(x); break; }
      log('  ' + dauHoa(tenNguon(x)) + ' bị khoá hoặc không có ô Chọn mẫu, thử phiếu khác');
    }
    const so = layDsMau(d).length; if (!ct) throw new Error('các phiếu gần nhất của bệnh nhân này đều bị khoá (có thể đã ký) nên không mở được mẫu – chọn BN có phiếu chưa ký rồi bấm lại');
    if (!tenM.length) { await dongPop(); log('✔ Đã lấy ' + so + ' tên mẫu. Chọn tên cho Mẫu 1, 2, 3 ở ⚙ Mẫu thuốc rồi bấm lại để tải nội dung'); return; }
    const goc = new Map(ct.truong.map((f) => [f.key, giaTri(f)])), chu = chuDong(ct.tr), id = ct.tr.id, xong = [], hong = [];
    try {
      for (const t of tenM) {
        if (dung) throw new Error('Đã dừng theo yêu cầu');
        viec.chu = 'Đang đọc mẫu "' + t + '"'; veNhac();
        try { await napMau(d, t, true); xong.push(t); } catch (e) { if (dung) throw e; hong.push('Mẫu "' + t + '": ' + e.message); }
        if (maThe(d) !== ct.ma) throw new Error('thẻ chi tiết đã chuyển sang phiếu khác, script dừng đọc mẫu');
      }
    } finally { const g = timGoc(d); if (g && maThe(d) === ct.ma) cacTruong(g, ct.ma).forEach((f) => { if (goc.has(f.key)) datGiaTri(f, goc.get(f.key)); }); }
    await dongPop(); viec.chu = 'Đang mở lại ' + ng + ' để đối chiếu'; veNhac();
    let lech = null;
    try { const r = await moDanhSach(bn), a = r.ds.filter((x) => chuDong(x) === chu), tr = a.length < 2 ? a[0] : a.find((x) => x.id === id), c = tr && await moChiTiet(r.d, tr, ng); if (c && c.ma === ct.ma) lech = c.truong.filter((f) => goc.has(f.key) && !khopGT(giaTri(f), goc.get(f.key))).map((f) => f.nhan + ': trước là "' + gon(goc.get(f.key)) + '", đang là "' + gon(giaTri(f)) + '"'); await dongPop(); } catch (e) { if (dung) throw e; lech = null; }
    if (lech && !lech.length) log('  Đã đối chiếu ' + ng + ': giữ nguyên, không đổi ô nào');
    const da = xong.map((t) => '"' + t + '" ' + (Object.keys(ndMau(t).gt).length + Object.keys(ndMau(t).khac).length) + ' ô').join(', ');
    log(hong.length ? (da ? '⚠ Đã tải nội dung ' + da + '. ' : '✖ ') + 'Chưa tải được: ' + hong.join('; ') : '✔ Đã tải nội dung ' + xong.length + ' mẫu: ' + da);
    if (!lech) throw new Error('chưa mở lại được ' + ng + ' để đối chiếu – script không bấm Lưu, nhưng bạn nên mở phiếu đó trên HIS xem lại');
    if (lech.length) { alert('HIS đã tự lưu khi script mở mẫu ra xem, ' + ng + ' của ' + bn.hoTen + ' bị đổi ' + lech.length + ' ô. Bạn sửa lại trên HIS:\n\n' + lech.slice(0, 25).join('\n')); throw new Error(ng + ' bị HIS tự lưu đổi ' + lech.length + ' ô – bạn sửa lại phiếu đó trên HIS, và đừng bấm tải mẫu nữa'); }
  });

  const nhacTu = new Map(), khoaTu = (bn, n) => bnKhoa(bn) + '#' + n, nhacCua = (n) => (HC && nhacTu.get(khoaTu(HC, n))) || '', dangTu = (n) => { const x = tu || choTu; return !!x && !!HC && x.n === n && cungBN(x.bn, HC); };
  const hetCho = (bn) => { if (choTu && cungBN(choTu.bn, bn)) { choTu = null; veTu(); } };
  const canDoc = (s) => !!MAU && (!s.tao || (s.tao.tt === 'du' && !s.tai)) && !(s.san && Math.abs(nowHIS().getTime() - s.san.luc) < 600000);
  function veTu() { veSau(() => { if (viec) return; veDo(); if (!dangSuaGio) veXanh(); veTo(); if (veLai) veLai(); veNhac(); }); }
  async function huyTu() { const x = tu; if (!x) return; x.huy = true; dung = true; try { await x.xong; } finally { if (!tu && !viec) dung = false; } }
  async function docTruoc(bn, n, tuDong) {
    const s = recCua(bn).p[n - 1], khi = s.tao ? new Date(s.tao.khi) : s.gio ? tinhKhi(s) : null, m = khi || tinhKhi(s), dau = tuNgay(homNay()); if (!khi && m < dau) m.setHours(23, 59, 0, 0);
    const vet = (o) => [o.gio, o.ngay, o.toTay, o.tao && o.tao.khi].join('|'), cu = vet(s), tuChon = tuDong && !s.tao && !(s.san && !s.san.tu); let doi = false;
    const tai = await docTo(bn, m, s.toTay, (ds) => dsTo.set(bnKhoa(bn), ds), !khi, tuChon ? null : toDung(s)); if (tuChon) tai.tu = 1;
    if (dung) throw new Error('Đã dừng theo yêu cầu');
    const f = MAU.truong.find((x) => laTG(x)); if (f && f.loai === 'chu') tai.gt[f.key] = chuThoiGian(MAU.tg || PHUT_LOC / 60 + 'h');
    const r = suaRec(bn, (x) => { const o = x.p[n - 1]; if (vet(o) !== cu) { doi = true; return; } o.san = tai; if (!tuDong || /^Chưa tải được tờ/.test(o.loi)) o.loi = ''; if (!o.tao) o.ngayLam = homNay(); });
    if (doi) throw Object.assign(new Error('Giờ hoặc tờ của phiếu vừa đổi'), { nhac: 1 });
    nhacTu.delete(khoaTu(bn, n)); return { tai, trong: conTrong(r.p[n - 1], r) };
  }
  async function tuDoc(bn) {
    if (ktChan()) { hetCho(bn); return; }
    if (LECH == null) { const l = luot; await layGioHIS(); veGioHIS(); doiNgay(); if (l !== luot || !cungBN(bn, HC)) { hetCho(bn); return; } }
    const n = typeof xem === 'number' ? xem : 0; if (!n || !bn || viec || tu || overlay.style.display !== 'flex' || !canDoc(recCua(bn).p[n - 1])) { hetCho(bn); return; }
    const x = { bn, n, huy: false }, k = khoaTu(bn, n), nhac = (t) => { throw Object.assign(new Error(t), { nhac: 1 }); }; let xong; x.xong = new Promise((r) => { xong = r; }); nhacTu.delete(k); tu = x; choTu = null; veTu();
    try {
      if (!(await layGioHIS()) && LECH == null) nhac('Chưa lấy được giờ HIS nên chưa biết đọc tờ nào');
      const $ = jqOf(UW); if ($ && !(await cho(() => !$.active, 8000))) nhac('HIS đang bận');
      if (tntBan()) nhac('Script Thận Nhân Tạo đang chạy'); if (popKhac() || timKhung(KHUNG_DS) || hopHIS()) nhac('Trên HIS đang có hộp hoặc popup mở');
      log('📥 Tự đọc tờ điều trị, chỉ đọc'); const { tai, trong } = await docTruoc(bn, n, true);
      log('✔ Đã đọc tờ ' + fmt(new Date(tai.to.gio)) + ', chưa ghi lên HIS' + (trong.length ? '. Còn trống: ' + trong.join(', ') : ''));
    } catch (e) {
      if (!x.huy) { const t = String((e && e.message) || e).replace(/\.?$/, ''), khongTo = !e.nhac && RE_KHONG_TO.test(t); nhacTu.set(k, dauHoa(t) + (khongTo ? '.' : '. Bấm 📥 Tải tờ nếu ' + (/không phải ngày/.test(t) ? 'vẫn muốn lấy' : 'muốn đọc lại'))); log('⚠ Chưa tự đọc tờ: ' + t); }
    } finally { tu = null; xong(); veTu(); }
  }
  const taiTruoc = (n) => { xem = n; return vietDoc('Đang đọc tờ điều trị', async (bn) => {
    if (!MAU) throw new Error('Chưa có Phiếu Mẫu nên chưa hiện được số liệu – đặt Phiếu Mẫu trước');
    let kq; try { kq = await docTruoc(bn, n, false); } catch (e) {
      if (!dung) suaRec(bn, (x) => { const o = x.p[n - 1]; o.loi = 'Chưa tải được tờ: ' + e.message; if (!o.tao) o.ngayLam = homNay(); }); nhacTu.delete(khoaTu(bn, n)); throw e;
    }
    log('✔ Đã tải trước tờ ' + fmt(new Date(kq.tai.to.gio)) + ', chưa ghi lên HIS' + (kq.trong.length ? '. Còn trống: ' + kq.trong.join(', ') : ''));
  }); };
  let dangNhuong = false;
  async function nhuongTu() {
    if (!tu) return true; if (dangNhuong) return false;
    const bn = HC, l = luot; dangNhuong = true; try { await huyTu(); } finally { dangNhuong = false; }
    return l === luot && !!bn && cungBN(bn, HC) && !viec;
  }
  async function chay(n) {
    if (ktChan()) return;
    if (!(await nhuongTu())) return;
    const b = banRon(); if (b) { alert(b + '.'); return; } if (!HC) return; if (!boSuaMau()) return;
    taiND(); MAU = apHoc(MAU || docMau()); PH = docJSON(K_PH, {}) || {}; CK = docJSON(K_CK, {}) || {};
    taiBN(); const bn = HC, rec = recCua(bn); xem = n; const s = JSON.parse(JSON.stringify(rec.p[n - 1])), viec1 = !s.tao ? 'tao' : s.tao.tt !== 'du' ? 'tiep' : 'tai', soMauP = mauCua(s, rec);
    if (viec1 !== 'tai' && !MAU) { veHet(); alert('Chưa có Phiếu Mẫu.\n\n1. Chọn một bệnh nhân đã có phiếu đúng nội dung.\n2. Bấm 📖 Đọc phiếu trên HIS.\n3. Bấm 📌 Đặt làm phiếu mẫu.'); return; }
    if (viec1 === 'tao' && !soMauP) { veHet(); alert('Chọn Mẫu 1, 2 hay 3 cho phiếu "' + tenPhieu(n) + '" trước, để HIS điền thuốc và vật tư.'); return; }
    if (viec1 === 'tao' && !gon(mau3[soMauP - 1])) { moCai = true; veHet(); alert('Mẫu ' + soMauP + ' chưa có tên. Nhập tên mẫu ở phần ⚙ Mẫu thuốc trên đầu bảng.'); return; }
    viec = { loai: 'chay', chu: 'Đang kiểm tra giờ HIS' }; veHet();
    const coGio = await layGioHIS(true); viec = null; veGioHIS();
    let khi = s.tao ? new Date(s.tao.khi) : null;
    const xetGio = (g) => {
      const x = rec.p.find((y) => y.n !== n && y.tao && y.tao.khi === g.getTime()); if (x) return 'phiếu "' + tenPhieu(x.n, bn) + '" cũng lúc ' + fmt(g) + '. Chọn tờ khác ở ô Tờ điều trị, hoặc gõ giờ khác ở ô 🕘';
      return g.getTime() > nowHIS().getTime() + 60000 && !confirm('Giờ phiếu ' + fmt(g) + ' ở tương lai, giờ HIS đang là ' + fmt(nowHIS()) + '.\n\nOK = vẫn tạo phiếu giờ này\nHuỷ = dừng') ? 'bạn chọn dừng vì giờ phiếu ở tương lai' : '';
    };
    if (viec1 === 'tao') {
      if (!coGio && !(s.gio && s.ngay)) { veHet(); alert('Chưa lấy được giờ HIS nên script không biết lấy tờ điều trị nào.\n\nBấm vào ô 🕘 để gõ cả giờ và ngày, hoặc thử lại sau.'); return; }
      if (s.gio) { const l = xetGio(tinhKhi(s)); if (l) { veHet(); alert(dauHoa(l) + '.'); return; } khi = tinhKhi(s); }
    }
    const KQ = [], bao = (a, t) => { if (KQ.some((x) => x[0] === a && x[1] === t)) return; KQ.push([a, t]); log('  ' + a + ' ' + t); };
    rec.p[n - 1] = s; s.loi = '';
    const v = { bn, s, rec, khi, tenMau: s.tao ? s.tao.mau : gon(mau3[soMauP - 1]), tiep: viec1 === 'tiep', toTay: s.toTay, khac: rec.p.filter((x) => x.n !== n && x.tao && x.tao.ma).map((x) => x.tao.ma), coDS: (ds) => dsTo.set(bnKhoa(bn), ds), luu: () => suaRec(bn, (r) => { r.p[n - 1] = JSON.parse(JSON.stringify(s)); if (s.tao) r.mau = Object.assign({}, r.mau, { [n]: s.tao.mau }); }) };
    const chu = { tao: 'Đang tạo và điền phiếu', tiep: 'Đang điền tiếp phiếu', tai: 'Đang cập nhật phiếu' }[viec1], ten = tenPhieu(n, bn), chuHien = chu + ' "' + ten + '"';
    dung = false; daHoiTrung = ''; viec = { loai: 'chay', chu: chuHien }; luot++; kqBox.style.display = 'none'; veHet(); overlay.style.display = 'none'; veNoi('chay', chuHien);
    log('▶ ' + chu + ' ' + n + ', giờ phiếu ' + (khi ? fmt(khi) : 'theo tờ điều trị')); let hong = false;
    try {
      if (viec1 !== 'tai') {
        const lay = !khi, m = khi || tinhKhi(s), dau = tuNgay(homNay()); if (lay && m < dau) m.setHours(23, 59, 0, 0);
        try { v.san = await docTo(bn, m, v.toTay, v.coDS, lay, toDung(s)); soVoiTruoc(s, v.san, bao); } catch (e) {
          if (!RE_KHONG_TO.test(e.message)) throw e; const l = e.message.replace(/\.?$/, '');
          if (lay) throw new Error(l + '. Muốn tạo khi chưa có tờ thì gõ giờ ở ô 🕘');
          bao('⚠', dauHoa(l) + ' – các ô lấy từ tờ để trống, có tờ rồi bấm Cập nhật từ tờ');
        }
        if (lay) { khi = v.khi = new Date(v.san.to.gio); const l = xetGio(khi); if (l) throw new Error(l); log('  Giờ phiếu theo tờ điều trị: ' + fmt(khi)); }
        if (dung) throw new Error('Đã dừng theo yêu cầu');
      }
      await { tao: taoPhieu, tiep: ghiTiep, tai: taiThongTin }[viec1](v, bao);
    } catch (e) {
      const t = String((e && e.message) || e); hong = true;
      const sau = s.tao && s.tao.tt === 'cho' ? '. Đã bấm Tạo mới nhưng chưa chắc phiếu nào là phiếu mới: xem lưới phiếu trên HIS, rồi bấm Điền tiếp, script không tạo thêm.' : s.tao && s.tao.tt === 'thieu' ? '. Phiếu đã có trên HIS nhưng còn thiếu nội dung: bấm Điền tiếp, script điền vào đúng phiếu đó, không tạo thêm.' : v.daGhi ? '. Đã bấm Lưu nên xem lại phiếu trên HIS.' : viec1 === 'tao' ? '. Chưa tạo phiếu nào trên HIS.' : '. Chưa ghi gì lên HIS.';
      KQ.push(['✖', dauHoa(t) + (/[.!?]$/.test(t) ? sau.slice(1) : sau)]);
    } finally {
      viec = null; dung = false; const f = timKhung(KHUNG_DS); popCua = f ? { f, chu: chuPop() } : null; nhacTu.delete(khoaTu(bn, n));
      hong = hong || KQ.some((x) => x[0] === '✖'); s.loi = hong ? KQ.filter((x) => x[0] === '✖').map((x) => x[1]).join(' ') : ''; v.luu();
      log((hong ? '✖ Chưa xong: ' : '✔ Xong: ') + KQ.filter((x) => x[0] === (hong ? '✖' : '✔')).map((x) => x[1]).join('; '));
      veNoi(hong ? 'loi' : KQ.some((x) => x[0] === '⚠') ? 'canh' : 'xong', { loi: '✖ Chưa xong – bấm để về bảng: ', canh: '⚠ Xong, có chỗ cần xem – bấm để về bảng: ', xong: '✔ Xong – bấm để về bảng: ' }[hong ? 'loi' : KQ.some((x) => x[0] === '⚠') ? 'canh' : 'xong'] + ten); veKQ(KQ, ten); veHet();
    }
  }
  function veNoi(st, chu) {
    noi.style.background = { chay: '#43a047', loi: '#c62828', canh: '#e65100', xong: '#1565c0' }[st];
    noi.textContent = st === 'chay' ? '⏳ ' + chu + '  (bấm ô này = dừng)' : chu; noi.style.display = 'block'; fab.style.display = 'none';
  }
  function veKQ(KQ, ten) {
    const mau = { '✖': '#c62828', '⚠': '#e65100', '✔': '#2e7d32' }; kqBox.innerHTML = '';
    kqBox.style.borderColor = KQ.some((x) => x[0] === '✖') ? '#c62828' : KQ.some((x) => x[0] === '⚠') ? '#e65100' : '#2e7d32';
    kqBox.append(h('button', { type: 'button', class: 'cs-nut cs-nho cs-nt', style: 'float:right;margin-left:8px', onclick: () => { kqBox.style.display = 'none'; } }, 'Đóng'), h('div', { style: 'font-weight:bold;margin-bottom:6px' }, ten), ...KQ.map(([a, t]) => h('div', { style: 'margin:3px 0;color:' + (mau[a] || '#455a64') }, a + ' ' + t)));
    kqBox.style.display = 'block';
  }
  function moBang() {
    if (ktChan()) return;
    noi.style.display = 'none'; kqBox.style.display = 'none'; fab.style.display = ''; overlay.style.display = 'flex'; PH = docJSON(K_PH, {}) || {}; CK = docJSON(K_CK, {}) || {}; taiBN(); layGioHIS().then(() => { veGioHIS(); doiNgay(); });
    const s = bnDangChon(), cu = HC;
    if (!viec && s && s.hoTen && !cungBN(s, HC) && !banMau()) { HC = s; dangSuaGio = dangSuaTen = 0; if (xem !== 'mau') xem = MAU ? 1 : 0; }
    thuCai(); veHet(); $i('cs-modal').tabIndex = -1; $i('cs-modal').focus({ preventScroll: true }); layGioHIS().then(() => { doiNgay(); return huyTu(); }).then(() => { if (HC && !nhacCua(xem)) tuDoc(HC); });
  }
  function dongBang() { overlay.style.display = 'none'; huyTu(); }
  const KT_TEN = 'Chăm Sóc TNT', KT_LINK = 'https://raw.githubusercontent.com/anhdungbvlg-dot/ANHDUNG/main/Cham-Soc-Than-Nhan-Tao.user.js', K_KT = 'cstnt.khoathang.v1';
  const KT_MA = 'de863771537d9bbccadb3e24357c0947a8e1a36c708acefc72af7911136d5370';
  const ktChuan = (v) => { const m = /^(\d{4})\D(\d{1,2})$/.exec(gon(v)); return m && +m[2] >= 1 && +m[2] <= 12 ? m[1] + '-' + p2(+m[2]) : ''; }, ktChu = (k) => (k ? k.slice(5) + '/' + k.slice(0, 4) : '?'), ktCua = (t) => { const d = new Date(t); return d.getFullYear() + '-' + p2(d.getMonth() + 1); };
  const KT_BAN = ktChuan(THANG_PHAT_HANH);
  let ktLech = null, ktDang = false, ktTruoc = null, ktNhip = Date.now(), ktHoi = Date.now();
  const ktNay = () => { if (LECH != null) ktLech = LECH; return Date.now() + (ktLech || 0); }, ktThang = () => ktCua(ktNay());
  const ktDaMo = () => { const v = docJSON(K_KT, []); return Array.isArray(v) ? v : []; };
  const ktDuoc = () => { const t = ktThang(); return KT_BAN >= t || ktDaMo().includes(t); };
  const ktBam = async (s) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map((x) => x.toString(16).padStart(2, '0')).join('');
  const ktO = (id, css, chu, tag) => h(tag || 'div', { id, style: css }, chu), KT_NUT = 'border:0;border-radius:5px;padding:7px 11px;font:bold 12px Arial,sans-serif;cursor:pointer;color:#fff;background:';
  const ktNho = ktO('cs-khoa-nho', '', '🔒 ' + KT_TEN + ' – bấm để mở khoá'), ktNhac = ktO('cs-khoa-nhac', 'margin:7px 0 8px;line-height:1.45'), ktBao = ktO('cs-khoa-bao', 'min-height:17px;margin-top:7px;line-height:1.45;font-size:12px');
  const ktMk = h('input', { id: 'cs-khoa-mk', type: 'password', placeholder: 'Mật khẩu', autocomplete: 'new-password', style: 'flex:1;min-width:0;box-sizing:border-box;border:1px solid #90a4ae;border-radius:5px;padding:6px 8px;font:13px Arial,sans-serif;color:#222;background:#fff' });
  const ktMo = h('button', { type: 'button', id: 'cs-khoa-mo', style: KT_NUT + '#2e7d32' }, 'Mở khoá'), ktCn = h('button', { type: 'button', id: 'cs-khoa-cn', style: KT_NUT + '#1565c0;width:100%' }, '🔄 Cập nhật bản mới'), ktThu = h('button', { type: 'button', id: 'cs-khoa-thu', title: 'Thu gọn', style: KT_NUT + '#eceff1;color:#263238;padding:2px 9px' }, '–');
  const ktTo = h('div', { id: 'cs-khoa-to' }, h('div', { style: 'display:flex;justify-content:space-between;align-items:center;font-weight:bold;color:#b71c1c' }, '🔒 ' + KT_TEN, ktThu), ktNhac, h('div', { style: 'display:flex;gap:6px;margin-bottom:8px' }, ktMk, ktMo), ktCn, ktBao, ktO('cs-khoa-ban', 'margin-top:4px;font-size:12px;color:#607d8b', 'Bản ' + VER + ' · phát hành tháng ' + ktChu(KT_BAN)));
  const ktKhung = h('div', { id: 'cs-khoa' }, ktNho, ktTo);
  document.body.append(ktKhung); ['mousedown', 'mouseup', 'click', 'dblclick', 'contextmenu', 'pointerdown', 'touchstart', 'keydown', 'keyup', 'keypress'].forEach((t) => ktKhung.addEventListener(t, (e) => e.stopPropagation()));
  const ktNoi = (s, mau) => { ktBao.textContent = s; ktBao.style.color = mau || '#c62828'; };
  const ktGon = (gon1) => { ktNho.style.display = gon1 ? 'block' : 'none'; ktTo.style.display = gon1 ? 'none' : 'block'; };
  const ktCho = () => { const x = !!document.getElementById('hisad-khoa'); ktKhung.style.right = x ? '328px' : '14px'; ktKhung.style.bottom = x ? '14px' : '62px'; };
  function ktKhoa() {
    ktDang = true; ktTruoc = { luc: Date.now(), ngay: ngayVe }; ktMk.value = ''; ktNoi(''); ktGon(true); ktCho();
    document.documentElement.classList.add('cs-dang-khoa'); nhatKy.push(new Date().toLocaleTimeString('vi-VN') + ' 🔒 khoá tháng ' + ktChu(ktThang()));
  }
  function ktGiuNhap() {
    const x = ktTruoc, nay = homNay(); ktTruoc = null; if (!x || !x.ngay || x.ngay === nay || Date.now() - x.luc > 7200000) return;
    PH = docJSON(K_PH, {}) || {}; let co = false;
    Object.values(PH).forEach((r) => ((r && r.p) || []).forEach((s) => { if (s.tao || s.ngayLam !== x.ngay || !Object.keys(s.sua || {}).length) return; if (s.gio && !s.ngay) s.ngay = x.ngay; s.ngayLam = nay; co = true; }));
    if (co) luuJSON(K_PH, PH);
  }
  function ktMoRa() {
    ktDang = false; ktGiuNhap(); document.documentElement.classList.remove('cs-dang-khoa'); nhatKy.push(new Date().toLocaleTimeString('vi-VN') + ' 🔓 mở khoá tháng ' + ktChu(ktThang()));
    if (overlay.style.display === 'flex' && !dangSuaGio && !dangSuaTen) moBang();
  }
  function ktXet() { if (ktDuoc()) { if (ktDang) ktMoRa(); } else if (!ktDang && !viec && !tu && !choTu) ktKhoa(); if (ktDang) ktCho(); }
  function ktChan() { if (ktDuoc()) return false; ktXet(); return true; }
  const ktThu1 = async () => {
    const v = ktMk.value.trim(); if (!v) { ktNoi('Chưa nhập mật khẩu.'); ktMk.focus(); return; }
    if (await ktBam(v) !== KT_MA) { ktNoi('Sai mật khẩu.'); ktMk.value = ''; ktMk.focus(); return; }
    ktMk.value = ''; luuJSON(K_KT, [...new Set(ktDaMo().concat(ktThang()))].sort().slice(-24)); ktXet();
  };
  async function ktBanMoi() {
    const c = new AbortController(), t = setTimeout(() => c.abort(), 6000);
    try {
      const r = await fetch(KT_LINK, { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal: c.signal }); if (!r.ok) return null;
      const s = (await r.text()).slice(0, 6000), v = /@version\s+([\d.]+)/.exec(s), p = /THANG_PHAT_HANH\s*=\s*['"]([^'"]*)['"]/.exec(s); return v ? { ver: v[1], thang: p ? ktChuan(p[1]) : '' } : null;
    } catch (_) { return null; } finally { clearTimeout(t); }
  }
  const ktSo = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d; } return 0; };
  ktNho.addEventListener('click', () => { ktGon(false); ktNoi(''); ktNhac.textContent = 'Tháng ' + ktChu(ktThang()) + ': nhập mật khẩu để dùng đến hết tháng, hoặc cập nhật bản mới của tháng này.'; ktMk.focus(); });
  ktThu.addEventListener('click', () => ktGon(true)); ktMo.addEventListener('click', ktThu1); ktMk.addEventListener('keydown', (e) => { if (e.key === 'Enter') ktThu1(); });
  ktCn.addEventListener('click', async () => {
    ktCn.disabled = true; ktCn.style.opacity = '.6'; ktNoi('Đang xem bản mới…', '#1565c0'); const b = await ktBanMoi(); ktCn.disabled = false; ktCn.style.opacity = '1';
    if (b && ktSo(b.ver, VER) <= 0) { ktNoi('Chưa có bản mới hơn ' + VER + '. Nhập mật khẩu, hoặc thử lại khi có bản mới.'); return; }
    window.open(KT_LINK, '_blank');
    if (b && !(b.thang >= ktThang())) ktNoi('Bản ' + b.ver + ' phát hành tháng ' + ktChu(b.thang) + ' nên cập nhật xong vẫn phải nhập mật khẩu.', '#bf360c'); else ktNoi('Bấm Cập nhật ở trang Tampermonkey vừa mở, rồi quay lại đây bấm F5.', '#2e7d32');
  });
  setInterval(() => {
    const d = Date.now(), nhay = Math.abs(d - ktNhip) > 600000; ktNhip = d;
    if (nhay || (Math.abs(d - ktHoi) > 300000 && ktCua(ktNay() + 86400000) > KT_BAN)) { ktHoi = d; layGioHIS(nhay).then(() => { veGioHIS(); ktXet(); }); if (nhay) return; }
    ktXet();
  }, 1000);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !ktDang && overlay.style.display === 'flex' && !overlay.contains(e.target)) dongBang(); });

  fab.addEventListener('click', moBang);
  noi.addEventListener('click', () => { if (viec) { if (confirm('Dừng việc đang chạy?')) dung = true; return; } moBang(); });
  $i('cs-dong').addEventListener('click', dongBang);
  $i('cs-dung').addEventListener('click', () => { if (viec) { dung = true; log('⛔ Đang dừng…'); } else if (tu) { huyTu(); log('⛔ Đã dừng đọc tờ'); } });
  $i('cs-bn-lai').addEventListener('click', () => { if (!viec) { taiBN(); veHet(); } }); $i('cs-bn-tim').addEventListener('input', veDo);
  $i('cs-laymau').addEventListener('click', taiMau);
  [0, 1, 2].forEach((i) => { const e = $i('cs-m3-' + i); e.value = mau3[i] || ''; e.addEventListener('change', () => { mau3[i] = gon(e.value); e.value = mau3[i]; luuJSON(K_M3, mau3); veDsMau(); veXanh(); veNhac(); }); });
  function veGioHIS() { const e = $i('cs-giohis'); e.textContent = chuGioHIS(); e.className = LECH == null ? 'do' : ''; }
  setInterval(() => { if (overlay.style.display === 'flex') layGioHIS().then(() => { veGioHIS(); doiNgay(); }); }, 5000);
  layGioHIS().then(() => { veGioHIS(); ktXet(); });
  $i('cs-copy').addEventListener('click', async () => {
    const t = 'Chăm Sóc Thận Nhân Tạo ' + VER + '\n' + nhatKy.join('\n'), b = $i('cs-copy'); let ok = false;
    try { await navigator.clipboard.writeText(t); ok = true; } catch (_) { const a = h('textarea'); a.value = t; $i('cs-modal').append(a); a.select(); try { ok = document.execCommand('copy'); } catch (_) {} a.remove(); }
    b.textContent = ok ? 'Đã copy' : 'Không copy được'; setTimeout(() => { b.textContent = 'Copy log'; }, 1500);
  });
  veHet(); ktXet();
})();
