// ==UserScript==
// @name         Xuất Excel KSK
// @namespace    https://bvbacgiang.vncare.vn/
// @version      0.9.1
// @updateURL    https://github.com/anhdungbvlg-dot/ANHDUNG/blob/main/Xuat-EXCEL-Auto.user.js
// @downloadURL  https://github.com/anhdungbvlg-dot/ANHDUNG/blob/main/Xuat-EXCEL-Auto.user.js 
// @description  Xuất kết quả KSK trên 18 tuổi ra file Excel riêng. Hỗ trợ 2 chế độ: ⚡ Cách mới (API nội bộ HIS: KSK.LOAD.DATA, NGT02K001.EV002, NTU01H020.EV001 – nhanh, không cần mở phiếu, tự dự phòng cách cũ nếu lỗi) và 🖱 Cách cũ (mở phiếu giao diện như bản 0.8.5). Giữ nguyên kiểm tra số liệu vô lý, tô vàng dòng có vấn đề, bảng kết quả ở cuối file, khoá mật khẩu theo ngày và nút thu nhỏ/mở rộng panel.
// @author       sosadsonar
// @match        https://bvbacgiang.vncare.vn/vnpthis/*
// @run-at       document-idle
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        unsafeWindow
// @require      https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js
// ==/UserScript==

/* =============================================================================
 *  CÁCH DÙNG (bản 0.9.1)
 *  0. Mỗi ngày lần đầu dùng: nhập mật khẩu trên thanh "⠿ Xuất Excel KSK" (dùng đến 24:00 theo giờ máy tính).
 *     📁 Tên file: gõ tên file kết quả (để trống = KETQUA.xlsx), file nằm trong thư mục đã chọn.
 *     ⚙ Chế độ: chọn "⚡ Cách mới (API)" (mặc định – đọc ngầm siêu tốc, tự lùi về cách cũ nếu ca nào thiếu ID/lỗi API)
 *               hoặc "🖱 Cách cũ (mở phiếu)" (chạy nguyên bản 0.8.5).
 *  1. 📝 Mở phiếu KSK → File riêng: chọn người trong danh sách Khám bệnh → script mở phiếu KSK trên 18 tuổi,
 *     chờ phiếu tải xong, ghi vào file kết quả rồi đóng phiếu. ☐ Tự dán: copy tên trong Excel → tự dán, tự tìm.
 *  2. 🆕 File riêng: ghi tay người đang chọn (ở chế độ API) hoặc đang mở phiếu (có bảng xem trước). Chuột phải: chọn lại thư mục.
 *  3. 📑 Chạy danh sách: dán danh sách Họ tên + CCCD / Ngày sinh → XOÁ dữ liệu cũ trong file (hỏi lại trước)
 *     → tự tìm, đối chiếu, ghi. Chạy xong: bảng kết quả ghi ở cuối file, sau người cuối cùng.
 *     Người có vấn đề (cảnh báo số liệu, cần đối chiếu…) → cả dòng tô vàng, ô sai số liệu tô đỏ nhạt.
 *  4. 🧪 Kiểm tra file: dò số liệu vô lý cả file. 🩺 Kiểm tra ID: HIS đổi giao diện. 🔎 Dò ID: liệt kê ô trên phiếu.
 *  LƯU Ý: lúc ghi, file kết quả KHÔNG được đang mở trong Excel (Excel khoá file → báo lỗi).
 * ============================================================================= */
(function () {
  'use strict';
  if (window.top !== window.self) return;
  if (/\/login\//i.test(location.pathname)) return;

  const isKskDoc = (d) => { try { return /KSK_TREN18TUOI/i.test(d.location.href) || !!d.getElementById('tabKhamLamSang') || !!d.getElementById('txtTUANHOAN'); } catch (_) { return false; } };
  const frameShown = (f) => { try { const cs = f.ownerDocument.defaultView.getComputedStyle(f); return f.getClientRects().length > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; } catch (_) { return false; } };
  function kskDocs(root = document, shown = true, acc = []) {
    if (isKskDoc(root)) acc.push({ d: root, shown });
    for (const f of root.querySelectorAll('iframe, frame')) {
      try { const d = f.contentDocument; if (d) kskDocs(d, shown && frameShown(f), acc); } catch (_) { /* khác nguồn */ }
    }
    return acc;
  }
  const docName = (d) => { const el = d.getElementById('txtTENBENHNHAN') || d.getElementById('labelTENBENHNHAN'); return el ? norm(el.value != null && el.tagName !== 'LABEL' && el.tagName !== 'SPAN' ? el.value : el.textContent) : ''; };
  function findKskDoc(expect) {
    const all = kskDocs(); if (!all.length) return null;
    const want = expect ? norm(expect) : '';
    const pick = (f) => { const x = all.filter(f); return x.length ? x[x.length - 1].d : null; };
    return (want && (pick((o) => o.shown && nameEq(docName(o.d), want)) || pick((o) => nameEq(docName(o.d), want))))
      || pick((o) => o.shown) || all[all.length - 1].d;
  }
  let KD = document;
  const needKsk = (expect) => { const d = findKskDoc(expect); if (!d) throw new Error('Chưa mở phiếu KSK trên 18 tuổi – mở phiếu của người cần xuất rồi bấm lại'); KD = d; return d; };

  /* ===== CHẾ ĐỘ LẤY DỮ LIỆU (bản 0.9.0): api = ⚡ Cách mới (API) | old = 🖱 Cách cũ (mở phiếu) ===== */
  const MODE_FETCH_KEY = 'xek.fetchMode';
  const getFetchMode = () => (GM_getValue(MODE_FETCH_KEY, 'api') === 'old' ? 'old' : 'api');
  const setFetchMode = (m) => GM_setValue(MODE_FETCH_KEY, m === 'old' ? 'old' : 'api');

  /* ===== NGƯỜI ĐANG KHÁM trên phiếu KSK ===== */
  const WHO = {
    cccd: { ids: ['txtCMND', 'labelCMND'] },
    name: { ids: ['txtTENBENHNHAN', 'labelTENBENHNHAN'] },
    dob:  { ids: ['txtNGAYSINH', 'labelNGAYSINH'] },
  };

  /* ===== CÁC MỤC LẤY TỪ PHIẾU KSK ===== */
  const NOIKHOA = [['Tuần hoàn', 'txtTUANHOAN'], ['Hô hấp', 'txtHOHAP'], ['Tiêu hóa', 'txtTIEUHOA'],
    ['Thận - tiết niệu', 'txtTHANTIETNIEU'], ['Nội tiết', 'txtNOITIET'], ['Cơ xương khớp', 'txtCOXUONGKHOP'],
    ['Thần kinh', 'txtTHANKINH'], ['Tâm thần', 'txtTAMTHAN']];
  const ALIAS_KEY = 'xek.alias';
  let ALIAS = (() => { try { return JSON.parse(GM_getValue(ALIAS_KEY, '') || '{}') || {}; } catch (_) { return {}; } })();
  const setAlias = (a) => { ALIAS = a; GM_setValue(ALIAS_KEY, JSON.stringify(a)); };
  const elById = (id) => KD.getElementById(id) || (ALIAS[id] ? KD.getElementById(ALIAS[id]) : null);
  const v = (id) => valOf(elById(id));
  const numFromStr = (str) => { const m = /-?\d+(?:[.,]\d+)?/.exec(String(str || '')); return m ? Number(m[0].replace(',', '.')) : ''; };
  const n = (id) => numFromStr(v(id));
  const normal = (x) => !x || /^(không|bình thường|bt|bình thường\.?)$/i.test(norm(x));
  const fromKhacStr = (str, re) => { const m = re.exec(String(str || '')); return m ? Number(m[1].replace(',', '.')) : ''; };
  const fromKhac = (re) => fromKhacStr(v('txtKHAC'), re);
  const benhStr = (x) => (normal(x) ? 'Bình thường' : x);
  const benh = (id) => benhStr(v(id));
  const plskFromCode = (code) => {
    const x = String(code || '').trim();
    const map = { '1': 'Loại I', '2': 'Loại II', '3': 'Loại III', '4': 'Loại IV', '5': 'Loại V' };
    if (map[x]) return map[x];
    const m = /loại\s*[IVX]+/i.exec(x);
    return m ? m[0].replace(/\s+/, ' ') : x;
  };

  const COLS = [
    { col: 'AC', name: 'Chiều cao',   get: () => n('txtCHIEUCAO'), src: '#txtCHIEUCAO' },
    { col: 'AD', name: 'Cân nặng',    get: () => n('txtCANNANG'), src: '#txtCANNANG' },
    { col: 'AE', name: 'BMI',         get: () => n('txtBMI'), src: '#txtBMI' },
    { col: 'AF', name: 'Mạch',        get: () => n('txtMACH'), src: '#txtMACH' },
    { col: 'AG', name: 'Huyết áp',    get: () => (v('txtHUYETAP1') && v('txtHUYETAP2') ? v('txtHUYETAP1') + '/' + v('txtHUYETAP2') : ''), src: '#txtHUYETAP1 / #txtHUYETAP2' },
    { col: 'AH', name: 'Nội khoa',    get: () => {
        const filled = NOIKHOA.filter(([, id]) => v(id));
        if (!filled.length) return '';
        const bad = filled.filter(([, id]) => !normal(v(id)));
        return bad.length ? bad.map(([lb, id]) => lb + ': ' + v(id)).join('; ') : 'Bình thường';
      }, src: '8 mục Nội khoa' },
    { col: 'AI', name: 'Ngoại khoa',  get: () => v('txtNGOAIKHOA'), src: '#txtNGOAIKHOA' },
    { col: 'AJ', name: 'Da liễu',     get: () => v('txtDALIEU'), src: '#txtDALIEU' },
    { col: 'AK', name: 'Phụ khoa',    get: () => v('txtSANPHUKHOA'), src: '#txtSANPHUKHOA' },
    { col: 'AL', name: 'Mắt',         get: () => {
        const tl = [];
        if (v('txtKHONGKINH_MATPHAI') || v('txtKHONGKINH_MATTRAI')) tl.push('MP ' + (v('txtKHONGKINH_MATPHAI') || '-') + ', MT ' + (v('txtKHONGKINH_MATTRAI') || '-'));
        if (v('txtCOKINH_MATPHAI') || v('txtCOKINH_MATTRAI')) tl.push('Có kính: MP ' + (v('txtCOKINH_MATPHAI') || '-') + ', MT ' + (v('txtCOKINH_MATTRAI') || '-'));
        const b = v('txtCACBENHVEMAT');
        if (b && !normal(b)) tl.push(b);
        return tl.join('; ');
      }, src: 'thị lực + #txtCACBENHVEMAT' },
    { col: 'AM', name: 'Tai-Mũi-Họng', get: () => benh('txtCACBENHVETMH'), src: '#txtCACBENHVETMH' },
    { col: 'AN', name: 'Răng Hàm Mặt', get: () => benh('txtCACBENHVERHM'), src: '#txtCACBENHVERHM' },
    { col: 'AO', name: 'WBC',         get: () => n('txtSOLUONGBC'), src: '#txtSOLUONGBC' },
    { col: 'AP', name: 'RBC',         get: () => n('txtSOLUONGHC'), src: '#txtSOLUONGHC' },
    { col: 'AQ', name: 'PLT',         get: () => n('txtSOLUONGTC'), src: '#txtSOLUONGTC' },
    { col: 'AR', name: 'AST',         get: () => n('txtASAT'), src: '#txtASAT' },
    { col: 'AS', name: 'ALT',         get: () => n('txtALAT'), src: '#txtALAT' },
    { col: 'AT', name: 'Creatinin',   get: () => n('txtCREATININ'), src: '#txtCREATININ' },
    { col: 'AU', name: 'Glucose',     get: () => n('txtDUONGMAU'), src: '#txtDUONGMAU' },
    { col: 'AV', name: 'Cholesterol', get: () => fromKhac(/cholesterol[^;]*?(\d+(?:[.,]\d+)?)\s*mmol/i), src: '#txtKHAC (Cholesterol)' },
    { col: 'AW', name: 'Triglycerid', get: () => fromKhac(/triglycerid[^;]*?(\d+(?:[.,]\d+)?)\s*mmol/i), src: '#txtKHAC (Triglycerid)' },
    { col: 'AX', name: 'Tổng phân tích nước tiểu', get: () => {
        const p = [];
        if (v('txtDUONG')) p.push('Đường: ' + v('txtDUONG'));
        if (v('txtPROTEIN')) p.push('Protein: ' + v('txtPROTEIN'));
        if (v('txtNUOCTIEU_KHAC')) p.push(v('txtNUOCTIEU_KHAC'));
        return p.join('; ');
      }, src: '#txtDUONG, #txtPROTEIN, #txtNUOCTIEU_KHAC' },
    { col: 'AY', name: 'PLSK',        get: () => plskFromCode(v('cboPHANLOAISUCKHOE_CHON')), src: '#cboPHANLOAISUCKHOE_CHON' },
    { col: 'AZ', name: 'Nhóm bệnh',   get: () => v('txtTINHTRANGBENH'), src: '#txtTINHTRANGBENH' },
  ];

  /* =============================== TIỆN ÍCH =============================== */
  const PW = (typeof unsafeWindow !== 'undefined' ? unsafeWindow : window);
  const say = (m) => console.log('[Xuất Excel KSK]', m);
  const norm = (s) => String(s == null ? '' : s).normalize('NFC').replace(/\s+/g, ' ').trim();
  const low = (s) => norm(s).toLowerCase();
  const digits = (s) => String(s || '').replace(/\D/g, '');
  const TONES = /[\u0300\u0301\u0303\u0309\u0323]/g;
  const nameKey = (s) => low(s).split(' ').map((w) => { const d = w.normalize('NFD'); const t = (d.match(TONES) || []).join(''); return d.replace(TONES, '').normalize('NFC') + t; }).join(' ');
  const nameEq = (a, b) => !!norm(a) && nameKey(a) === nameKey(b);
  const h = (tag, attrs = {}, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'style') e.style.cssText = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v);
    }
    kids.flat().forEach((c) => e.append(c && c.nodeType ? c : document.createTextNode(String(c))));
    return e;
  };
  const FIELD = 'input:not([type=hidden]):not([type=button]):not([type=submit]):not([type=checkbox]):not([type=radio]), select, textarea';
  const valOf = (el) => {
    if (!el) return '';
    if (el.tagName === 'SELECT') {
      const o = el.options[el.selectedIndex];
      if (!o || o.value === '' || o.value === '-1') return '';
      return norm(o.textContent);
    }
    if ('value' in el && el.tagName !== 'LABEL' && el.tagName !== 'SPAN' && el.tagName !== 'DIV' && el.tagName !== 'TD') return norm(el.value);
    return norm(el.textContent);
  };
  const byIds = (ids) => {
    for (const id of ids || []) {
      const el = elById(id);
      const v = valOf(el);
      if (v) return { v, src: '#' + id };
    }
    return null;
  };
  function byLabel(re) {
    if (!re) return null;
    const cands = [...KD.querySelectorAll('label, td, th, span, b, strong, div, p')]
      .filter((n) => n.children.length <= 2 && norm(n.textContent).length <= 60 && re.test(norm(n.textContent)) && !n.closest('#xekBar, #xekModal'));
    for (const n of cands) {
      if (n.tagName === 'LABEL' && n.htmlFor) { const t = KD.getElementById(n.htmlFor); if (valOf(t)) return { v: valOf(t), src: 'nhãn "' + norm(n.textContent) + '" → #' + n.htmlFor }; }
      const inner = n.querySelector(FIELD);
      if (inner && valOf(inner)) return { v: valOf(inner), src: 'nhãn "' + norm(n.textContent) + '"' };
      const w = KD.createTreeWalker(KD.body, NodeFilter.SHOW_ELEMENT);
      w.currentNode = n; let k = 0, x;
      while ((x = w.nextNode()) && k++ < 40) {
        if (n.contains(x)) continue;
        if (x.matches(FIELD)) { const v = valOf(x); if (v) return { v, src: 'nhãn "' + norm(n.textContent) + '"' + (x.id ? ' → #' + x.id : '') }; break; }
      }
    }
    return null;
  }
  const pick = (spec) => byIds(spec.ids) || byLabel(spec.label);

  /* =====================================================================
   *  ⚡ API NỘI BỘ VNPT HIS (kế thừa từ Quản Lý Bệnh Án 2.8.11 + KSK.LOAD.DATA)
   * ===================================================================== */
  const API_ALLOWED = ['NGT02K001.EV002', 'NTU01H020.EV001', 'KSK.LOAD.DATA'];
  const oAPI = (x, k) => (x && x[k] != null ? String(x[k]).replace(/\s+/g, ' ').trim() : '');
  const maPhien = () => {
    for (const f of [() => PW.RestInfo && PW.RestInfo.uuid, () => PW.ajaxSvc && PW.ajaxSvc.uuid, () => PW.jsonrpc && PW.jsonrpc.AjaxJson && PW.jsonrpc.AjaxJson.uuid]) {
      try { const v = f(); if (v) return String(v); } catch (_) {}
    }
    throw new Error('không thấy mã phiên đăng nhập HIS (RestInfo.uuid)');
  };
  const diaChiAPI = () => {
    let u = '';
    try { u = PW.jsonrpc && PW.jsonrpc.AjaxJson && PW.jsonrpc.AjaxJson.serviceURL; } catch (_) {}
    try { return new URL(u || '/vnpthis/RestService', location.href).href.split('?')[0]; } catch (_) { return location.origin + '/vnpthis/RestService'; }
  };
  async function goiAPI(url, opt) {
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), 20000);
    try {
      const r = await fetch(url, Object.assign({ credentials: 'same-origin', signal: ac.signal }, opt));
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return JSON.parse(await r.text());
    } catch (e) { throw new Error(e && e.name === 'AbortError' ? 'HIS không trả lời (20 giây)' : (e && e.message || String(e))); }
    finally { clearTimeout(t); }
  }
  async function goiSP(ten, thamSo) {
    if (!API_ALLOWED.includes(ten)) throw new Error('lệnh ' + ten + ' không nằm trong danh sách cho phép');
    const kq = await goiAPI(diaChiAPI(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
      body: JSON.stringify({ func: 'ajaxCALL_SP_O', params: [ten, thamSo, 0], uuid: maPhien() }),
    });
    if (!kq || (kq.error_code && kq.error_code !== 0 && kq.error_code !== '0')) throw new Error(ten + ': ' + ((kq && kq.error_msg) || 'HIS báo lỗi'));
    let res = kq.result;
    if (typeof res === 'string') { try { res = res.trim() ? JSON.parse(res) : []; } catch (_) { throw new Error(ten + ': kết quả không đọc được'); } }
    return Array.isArray(res) ? res : res ? [res] : [];
  }
  function cellGrid(tr, gridId, colName) {
    let td = tr.querySelector('td[aria-describedby="' + gridId + '_' + colName + '"]');
    if (!td) { const th = tr.ownerDocument.getElementById(gridId + '_' + colName); if (th) td = tr.children[Array.from(th.parentElement.children).indexOf(th)]; }
    return td ? norm(td.textContent) : '';
  }
  function idsRow(tr) {
    const c = (k) => cellGrid(tr, 'grdDSBenhNhan', k);
    return {
      kb: c('KHAMBENHID'),
      bn: c('BENHNHANID'),
      hsba: c('HOSOBENHANID'),
      phong: c('PHONGID'),
      pk: c('PHONGKHAMDANGKYID'),
      tn: c('TIEPNHANID'),
      ten: c('TENBENHNHAN'),
    };
  }
  // Đọc hành chính & CCCD nhanh qua API (dùng để đối chiếu trên lưới trước khi đọc phiếu)
  async function readWhoAPI(ids) {
    const who = { cccd: '', name: ids.ten || '', dob: '', gender: '', workplace: '' };
    if (ids.tn) {
      try {
        const a = (await goiSP('NTU01H020.EV001', ids.tn))[0];
        if (a) {
          who.cccd = digits(oAPI(a, 'SOCMTND'));
          if (oAPI(a, 'TENBENHNHAN')) who.name = oAPI(a, 'TENBENHNHAN');
          if (oAPI(a, 'NGAYSINH')) who.dob = oAPI(a, 'NGAYSINH');
        }
      } catch (e) { say('NTU01H020.EV001 lỗi: ' + e.message); }
    }
    if (ids.kb && ids.phong) {
      try {
        const ev = (await goiSP('NGT02K001.EV002', ids.kb + '$' + ids.phong))[0];
        if (ev) {
          if (!who.name) who.name = oAPI(ev, 'TENBENHNHAN');
          if (!who.dob) who.dob = oAPI(ev, 'NGAYSINH');
          const gt = oAPI(ev, 'GIOITINH');
          who.gender = gt === '01' || /^nam/i.test(gt) ? 'Nam' : gt === '02' || /^nữ|^nu/i.test(gt) ? 'Nữ' : gt;
          who.workplace = oAPI(ev, 'NOILAMVIEC');
        }
      } catch (e) { say('NGT02K001.EV002 lỗi: ' + e.message); }
    }
    return who;
  }
  // Đọc trọn 33 cột KSK >18 tuổi từ KSK.LOAD.DATA
  async function readKskAPI(ids, whoPre) {
    if (!ids.hsba) throw new Error('dòng trên lưới không có HOSOBENHANID');
    const payload = JSON.stringify({
      HOSOBENHANID: String(ids.hsba),
      LOAIKSKID: '4',
      MALOAIKSK: 'KSKT18',
      RPT_CODE: 'KSK_TREN_18T_TOANDAN',
    });
    const list = await goiSP('KSK.LOAD.DATA', payload);
    if (!list.length) throw new Error('KSK.LOAD.DATA không có dữ liệu cho HSBA ' + ids.hsba);
    const m = {};
    for (const it of list) {
      if (it && it.MA_TIEUDE) m[String(it.MA_TIEUDE).trim()] = it.NOIDUNG == null ? '' : norm(it.NOIDUNG);
    }
    const g = (k) => (m[k] != null ? m[k] : '');
    const who = whoPre || await readWhoAPI(ids);

    const noiKeys = [
      ['Tuần hoàn', 'KSKT18_TUANHOAN'], ['Hô hấp', 'KSKT18_HOHAP'], ['Tiêu hóa', 'KSKT18_TIEUHOA'],
      ['Thận - tiết niệu', 'KSKT18_THANTIETNIEU'], ['Nội tiết', 'KSKT18_NOITIET'], ['Cơ xương khớp', 'KSKT18_COXUONGKHOP'],
      ['Thần kinh', 'KSKT18_THANKINH'], ['Tâm thần', 'KSKT18_TAMTHAN'],
    ];
    const noiFilled = noiKeys.filter(([, k]) => g(k));
    const noiBad = noiFilled.filter(([, k]) => !normal(g(k)));
    const noiVal = !noiFilled.length ? '' : (noiBad.length ? noiBad.map(([lb, k]) => lb + ': ' + g(k)).join('; ') : 'Bình thường');

    const tl = [];
    if (g('KSKT18_KHONGKINH_MATPHAI') || g('KSKT18_KHONGKINH_MATTRAI')) tl.push('MP ' + (g('KSKT18_KHONGKINH_MATPHAI') || '-') + ', MT ' + (g('KSKT18_KHONGKINH_MATTRAI') || '-'));
    if (g('KSKT18_COKINH_MATPHAI') || g('KSKT18_COKINH_MATTRAI')) tl.push('Có kính: MP ' + (g('KSKT18_COKINH_MATPHAI') || '-') + ', MT ' + (g('KSKT18_COKINH_MATTRAI') || '-'));
    const bMat = g('KSKT18_CACBENHVEMAT');
    if (bMat && !normal(bMat)) tl.push(bMat);

    const nt = [];
    if (g('KSKT18_DUONG')) nt.push('Đường: ' + g('KSKT18_DUONG'));
    if (g('KSKT18_PROTEIN')) nt.push('Protein: ' + g('KSKT18_PROTEIN'));
    if (g('KSKT18_NUOCTIEU_KHAC')) nt.push(g('KSKT18_NUOCTIEU_KHAC'));

    const byCol = {
      AC: numFromStr(g('KSKT18_CHIEUCAO')),
      AD: numFromStr(g('KSKT18_CANNANG')),
      AE: numFromStr(g('KSKT18_BMI')),
      AF: numFromStr(g('KSKT18_MACH')),
      AG: (g('KSKT18_HUYETAP1') && g('KSKT18_HUYETAP2') ? g('KSKT18_HUYETAP1') + '/' + g('KSKT18_HUYETAP2') : ''),
      AH: noiVal,
      AI: g('KSKT18_NGOAIKHOA'),
      AJ: g('KSKT18_DALIEU'),
      AK: g('KSKT18_SANPHUKHOA'),
      AL: tl.join('; '),
      AM: benhStr(g('KSKT18_CACBENHVETMH')),
      AN: benhStr(g('KSKT18_CACBENHVERHM')),
      AO: numFromStr(g('KSKT18_SOLUONGBC')),
      AP: numFromStr(g('KSKT18_SOLUONGHC')),
      AQ: numFromStr(g('KSKT18_SOLUONGTC')),
      AR: numFromStr(g('KSKT18_ASAT')),
      AS: numFromStr(g('KSKT18_ALAT')),
      AT: numFromStr(g('KSKT18_CREATININ')),
      AU: numFromStr(g('KSKT18_DUONGMAU')),
      AV: fromKhacStr(g('KSKT18_KHAC'), /cholesterol[^;]*?(\d+(?:[.,]\d+)?)\s*mmol/i),
      AW: fromKhacStr(g('KSKT18_KHAC'), /triglycerid[^;]*?(\d+(?:[.,]\d+)?)\s*mmol/i),
      AX: nt.join('; '),
      AY: plskFromCode(g('KSKT18_PHANLOAISUCKHOE_CHON')),
      AZ: g('KSKT18_TINHTRANGBENH'),
    };
    const extra = {
      gender: who.gender || '',
      ngayKham: g('KSKT18_NGAYVAOKSK'),
      workplace: who.workplace || '',
      ure: numFromStr(g('KSKT18_URE')),
      cdha: g('KSKT18_CDHA'),
    };
    return { who, byCol, extra };
  }

  /* ====================== ĐỌC DỮ LIỆU TRÊN PHIẾU KSK (CÁCH CŨ) ====================== */
  function readWho() {
    const o = {};
    for (const k of Object.keys(WHO)) { const r = pick(WHO[k]); o[k] = r ? r.v : ''; o[k + 'Src'] = r ? r.src : ''; }
    return o;
  }
  function readCols() {
    return COLS.map((c) => {
      let val = '';
      try { val = c.get(); } catch (e) { say(c.col + ' lỗi: ' + e.message); }
      if (val == null || (typeof val === 'number' && isNaN(val))) val = '';
      return { col: c.col, name: c.name, v: val, src: val === '' ? '' : c.src };
    });
  }

  /* ====================== FILE EXCEL (IndexedDB) ====================== */
  const DB = 'xuatExcelKSK', STORE = 'h';
  const MEM = {};
  const idb = () => new Promise((res, rej) => {
    const q = PW.indexedDB.open(DB, 1);
    q.onupgradeneeded = () => q.result.createObjectStore(STORE);
    q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error);
  });
  const idbGet = async (k) => { const d = await idb(); return new Promise((res) => { const t = d.transaction(STORE).objectStore(STORE).get(k); t.onsuccess = () => res(t.result); t.onerror = () => res(null); }); };
  const idbSet = async (k, v) => { const d = await idb(); return new Promise((res) => { const t = d.transaction(STORE, 'readwrite'); t.objectStore(STORE).put(v, k); t.oncomplete = () => res(); }); };

  const isDate = (x) => Object.prototype.toString.call(x) === '[object Date]' && !isNaN(x.getTime());
  const fmtDate = (d) => String(d.getUTCDate()).padStart(2, '0') + '.' + String(d.getUTCMonth() + 1).padStart(2, '0') + '.' + d.getUTCFullYear();
  const cellText = (c) => {
    const v = c.value;
    if (v == null) return '';
    if (typeof v === 'object') {
      if (isDate(v)) return fmtDate(v);
      if (v.richText) return v.richText.map((t) => t.text).join(''); if (v.text) return v.text;
      if (v.result != null) return isDate(v.result) ? fmtDate(v.result) : String(v.result);
    }
    return String(v);
  };

  /* =============================== GIAO DIỆN =============================== */
  const btnCss = 'margin:2px;padding:3px 8px;cursor:pointer;border:1px solid #2e7d32;background:#e8f5e9;color:#1b5e20;font:bold 12px Arial;border-radius:4px';
  function modal(title, body, actions) {
    const old = document.getElementById('xekModal'); if (old) old.remove();
    const close = () => { const m = document.getElementById('xekModal'); if (m) m.remove(); };
    const box = h('div', { style: 'background:#fff;width:min(760px,95vw);max-height:90vh;overflow:auto;margin:auto;border-radius:6px;padding:14px;font:13px Arial;color:#222' },
      h('h4', { style: 'margin:0 0 8px' }, title), body,
      h('div', { style: 'margin-top:12px;display:flex;gap:8px;justify-content:flex-end' },
        ...actions.map(([t, fn, primary]) => h('button', { type: 'button', style: btnCss + (primary ? ';background:#2e7d32;color:#fff' : ''), onclick: () => fn(close) }, t))));
    document.body.appendChild(h('div', { id: 'xekModal', style: 'position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:2147483600;display:flex;padding:20px 0' }, box));
  }

  /* =====================================================================
   *  XUẤT FILE RIÊNG (33 cột)
   * ===================================================================== */
  const OWN_SHEET = 'KSK';
  const OWN_COLS = [
    ['STT', 6, null],
    ['CCCD', 16, (w) => w.cccd],
    ['Họ và tên', 24, (w) => w.name],
    ['Ngày sinh', 12, (w) => w.dob],
    ['Giới tính', 9, (w, ex) => (ex ? ex.gender : v('txtGIOITINH'))],
    ['Ngày khám', 17, (w, ex) => (ex ? ex.ngayKham : v('txtNGAYVAOKSK'))],
    ['Nơi làm việc', 20, (w, ex) => (ex ? ex.workplace : v('txtNOILAMVIEC'))],
    ['Chiều cao', 9, 'AC'], ['Cân nặng', 9, 'AD'], ['BMI', 7, 'AE'], ['Mạch', 7, 'AF'], ['Huyết áp', 10, 'AG'],
    ['Nội khoa', 28, 'AH'], ['Ngoại khoa', 18, 'AI'], ['Da liễu', 14, 'AJ'], ['Phụ khoa', 14, 'AK'],
    ['Mắt', 18, 'AL'], ['Tai-Mũi-Họng', 14, 'AM'], ['Răng Hàm Mặt', 14, 'AN'],
    ['WBC', 7, 'AO'], ['RBC', 7, 'AP'], ['PLT', 7, 'AQ'], ['AST', 7, 'AR'], ['ALT', 7, 'AS'],
    ['Ure', 7, (w, ex) => (ex ? ex.ure : n('txtURE'))],
    ['Creatinin', 9, 'AT'], ['Glucose', 8, 'AU'], ['Cholesterol', 10, 'AV'], ['Triglycerid', 10, 'AW'],
    ['Nước tiểu', 22, 'AX'],
    ['CĐHA', 26, (w, ex) => (ex ? ex.cdha : v('txtCDHA'))],
    ['PLSK', 8, 'AY'], ['Nhóm bệnh', 30, 'AZ'],
  ];
  const colIdx = (t) => OWN_COLS.findIndex(([x]) => x === t);
  const NAME_KEY = 'xek.fileName', DEFAULT_NAME = 'KETQUA';
  const cleanName = (s) => norm(s).replace(/\.xlsx$/i, '').replace(/[\\/:*?"<>|]/g, '').replace(/[. ]+$/, '').trim();
  const ownName = () => (cleanName(GM_getValue(NAME_KEY, '')) || DEFAULT_NAME) + '.xlsx';
  const getOwnDir = async () => MEM.ownDir || (await idbGet('ownDir').catch(() => null));
  const pickOwnDir = () => new Promise((res, rej) => {
    modal('🆕 Chọn thư mục lưu kết quả', h('div', {},
      h('div', {}, 'Chọn THƯ MỤC chứa file ', h('b', {}, ownName()), ' (ví dụ thư mục KHAM SUC KHOE 28.11.2026).'),
      h('div', { style: 'margin-top:4px' }, '• Đã có file → ghi tiếp vào file đó (giữ nguyên định dạng mẫu).'),
      h('div', {}, '• Chưa có file, hoặc file bị xoá / đổi tên → script tự tạo lại file ', h('b', {}, ownName()), ' mới đúng mẫu.'),
      h('div', { style: 'margin-top:4px;color:#555' }, 'Trình duyệt sẽ hỏi quyền sửa thư mục → bấm "Cho phép"/"Sửa tệp".')), [
      ['Huỷ', (close) => { close(); rej(new DOMException('Huỷ chọn thư mục', 'AbortError')); }],
      ['Chọn thư mục', async (close) => { close(); try { res(await PW.showDirectoryPicker({ id: 'xekOwnDir', mode: 'readwrite' })); } catch (e) { rej(e); } }, true],
    ]);
  });
  async function ownFile(change) {
    if (!PW.showDirectoryPicker) throw new Error('Trình duyệt chưa hỗ trợ ghi file trực tiếp – dùng Chrome hoặc Edge bản mới');
    let dir = change ? null : await getOwnDir();
    if (!dir) {
      dir = await pickOwnDir();
      MEM.ownDir = dir;
      try { await idbSet('ownDir', dir); } catch (e) { say('Không nhớ được thư mục cho lần sau: ' + e.message); }
      say('Thư mục file riêng: ' + dir.name);
    }
    const opt = { mode: 'readwrite' };
    if ((await dir.queryPermission(opt)) !== 'granted' && (await dir.requestPermission(opt)) !== 'granted') throw new Error('Chưa được cấp quyền sửa thư mục ' + dir.name);
    const name = ownName();
    let existed = true;
    try { await dir.getFileHandle(name); } catch (e) { if (e && e.name === 'NotFoundError') existed = false; else throw e; }
    let fh;
    try { fh = await dir.getFileHandle(name, { create: true }); }
    catch (e) {
      if (e && e.name === 'NotFoundError') { MEM.ownDir = null; try { await idbSet('ownDir', null); } catch (_) {} throw new Error('Không thấy thư mục "' + dir.name + '" (bị xoá / đổi tên?) – bấm lại 🆕 File riêng để chọn thư mục mới'); }
      throw e;
    }
    if (!existed) status('⚠ Không thấy ' + name + ' trong thư mục ' + dir.name + ' → tự tạo file mới theo mẫu', '#e65100');
    return fh;
  }
  async function ownBook(fh) {
    if (typeof ExcelJS === 'undefined') throw new Error('Chưa tải được thư viện ExcelJS (kiểm tra mạng / @require)');
    const f = await fh.getFile();
    const wb = new ExcelJS.Workbook();
    let ws = null;
    if (f.size > 0) { await wb.xlsx.load(await f.arrayBuffer()); ws = wb.getWorksheet(OWN_SHEET) || wb.worksheets[0]; }
    if (!ws) {
      ws = wb.addWorksheet(OWN_SHEET, { views: [{ state: 'frozen', ySplit: 1, xSplit: 3 }] });
      OWN_COLS.forEach(([t, w], i) => {
        const c = ws.getRow(1).getCell(i + 1);
        c.value = t; c.font = { bold: true }; c.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
        c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2EFDA' } };
        c.border = { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } };
        ws.getColumn(i + 1).width = w;
      });
      ws.getRow(1).height = 30;
    }
    const hkey = (t) => low(t).replace(/[\s\-–_.:]/g, '');
    const head = ws.getRow(1), map = {};
    const lastHead = Math.min(16384, Math.max(head.cellCount || 0, OWN_COLS.length + 20));
    for (let c = 1; c <= lastHead; c++) {
      const k = hkey(cellText(head.getCell(c)));
      if (k && !(k in map)) map[k] = c;
    }
    const colOf = OWN_COLS.map(([t]) => map[hkey(t)] || 0);
    const missing = OWN_COLS.filter((_, i) => !colOf[i]).map(([t]) => t);
    if (!colOf.some(Boolean)) throw new Error('File ' + fh.name + ' (sheet "' + ws.name + '") không có dòng tiêu đề theo mẫu (STT, CCCD, Họ và tên …) ở dòng 1');
    return { wb, ws, isNew: f.size === 0, colOf, missing };
  }
  const delRowsFrom = (ws, start) => { for (let r = ws.rowCount; r >= start; r--) ws.spliceRows(r, 1); };
  const saveBook = async (fh, wb) => { const w = await fh.createWritable(); await w.write(await wb.xlsx.writeBuffer()); await w.close(); };

  const REPORT_TAG = '▼ KẾT QUẢ CHẠY DANH SÁCH';
  const reportStart = (ws) => { for (let r = 2; r <= ws.rowCount; r++) if (cellText(ws.getRow(r).getCell(1)).startsWith(REPORT_TAG)) return r; return 0; };
  function lastDataRow(ws, colOf) {
    const idC = colOf[colIdx('CCCD')], nC = colOf[colIdx('Họ và tên')];
    const stop = reportStart(ws) || ws.rowCount + 1;
    let last = 1;
    for (let r = 2; r < stop; r++) { const row = ws.getRow(r); if ((idC && digits(cellText(row.getCell(idC)))) || (nC && norm(cellText(row.getCell(nC))))) last = r; }
    return last;
  }

  async function closeKsk() {
    await sleepMs(500);
    const b = (KD && KD.getElementById('btn_Close')) || findEl('#btn_Close');
    if (!b) { say('Không thấy nút #btn_Close để đóng phiếu KSK'); return; }
    b.click();
    say('Đã bấm #btn_Close (đóng phiếu KSK)');
  }

  // exportOwn hỗ trợ cả dữ liệu đọc từ API (auto.apiData) lẫn đọc từ DOM phiếu KSK
  async function exportOwn(change, auto) {
    try {
      let who, byCol, extra = null;
      if (auto && auto.apiData) {
        who = auto.apiData.who;
        byCol = auto.apiData.byCol;
        extra = auto.apiData.extra;
      } else if (!auto && getFetchMode() === 'api' && !findKskDoc()) {
        // Bấm tay "🆕 File riêng" khi chưa mở phiếu → thử đọc qua API của dòng đang chọn
        const selTr = selectedRowEl();
        if (!selTr) throw new Error('Chưa chọn bệnh nhân trên lưới HIS (hoặc mở phiếu KSK trên 18 tuổi) rồi bấm lại');
        const ids = idsRow(selTr);
        const apiData = await readKskAPI(ids);
        who = apiData.who; byCol = apiData.byCol; extra = apiData.extra;
      } else {
        if (auto && auto.doc) KD = auto.doc; else needKsk(auto && auto.expect);
        who = readWho();
        byCol = Object.fromEntries(readCols().map((c) => [c.col, c.v]));
      }

      const vals = OWN_COLS.map(([, , g]) => { if (!g) return ''; const x = typeof g === 'string' ? byCol[g] : g(who, extra); return x == null ? '' : x; });
      const issues = validateRec(Object.fromEntries(OWN_COLS.map(([t], i) => [t, vals[i]])));
      lastIssues = issues;
      const bad = badMap(issues);
      let fh, why = '';
      if (auto && !auto.gesture) {
        const dir = await getOwnDir();
        const ok = dir && (await dir.queryPermission({ mode: 'readwrite' })) === 'granted';
        if (!ok) {
          modal('🆕 Xuất file riêng', h('div', {}, dir ? 'Trình duyệt cần anh cho phép ghi vào thư mục ' + dir.name + ' (1 lần mỗi phiên làm việc).' : 'Chưa chọn thư mục lưu ' + ownName() + ' – bấm để chọn.'),
            [['Huỷ', (close) => close()], ['Cho phép và ghi', (close) => { close(); exportOwn(false, Object.assign({}, auto, { gesture: true })); }, true]]);
          return;
        }
        fh = await ownFile(false);
      } else {
        fh = await ownFile(change);
      }
      const nameBad = !!(auto && auto.expect && !nameEq(auto.expect, who.name));
      if (nameBad) status('⚠ Tên trên phiếu khác tên vừa dán – hiện bảng kiểm tra', '#c62828');
      if (nameBad) why = 'Tên trên phiếu (' + who.name + ') KHÁC tên vừa dán (' + auto.expect + ') → kiểm tra trước khi ghi';
      const nErr = issues.filter((x) => x.lv === 'err').length;
      if (nErr && !(auto && (auto.doc || auto.apiData))) why = (why ? why + ' • ' : '') + nErr + ' số liệu nghi sai → kiểm tra trước khi ghi';
      const { wb, ws, isNew, colOf, missing } = await ownBook(fh);
      const idCol = colOf[colIdx('CCCD')], nameCol = colOf[colIdx('Họ và tên')];
      const sttCol = colOf[0];
      const dobCol = colOf[colIdx('Ngày sinh')];
      const zone = reportStart(ws), stop = zone || ws.rowCount + 1;
      let last = 1, hit = 0, soft = 0, how = '';
      const sameName = [], clashRows = [];
      for (let r = 2; r < stop; r++) {
        const row = ws.getRow(r);
        const rid = idCol ? cellText(row.getCell(idCol)) : '', rn = nameCol ? cellText(row.getCell(nameCol)) : '', rdob = dobCol ? cellText(row.getCell(dobCol)) : '';
        if (digits(rid) || rn) last = r;
        if (who.cccd && rid && idEq(rid, who.cccd)) { hit = r; how = 'CCCD'; }
        const sn = who.name && rn && nameEq(rn, who.name);
        if (sn) sameName.push(r + (rdob ? ' (' + rdob + ')' : ''));
        if (sn && who.dob && rdob && dobEq(rdob, who.dob) && digits(who.cccd).length >= 8 && digits(rid).length >= 8 && !idEq(rid, who.cccd)) clashRows.push(r + ' (CCCD ' + rid + ')');
        if (sn && !soft && who.dob && rdob && dobEq(rdob, who.dob) && !(who.cccd && rid)) soft = r;
      }
      if (!hit && soft) { hit = soft; how = 'Họ tên + Ngày sinh (một bên chưa có CCCD)'; }
      const r = hit || last + 1;
      const otherSame = sameName.filter((x) => parseInt(x, 10) !== hit);
      const problem = issues.some((x) => x.lv !== 'info') || clashRows.length > 0 || nameBad;
      let inserted = false;
      const write = async () => {
        if (!hit && zone && !inserted) { ws.spliceRows(r, 0, []); inserted = true; }
        const row = ws.getRow(r);
        vals.forEach((x, i) => {
          if (!colOf[i]) return;
          const c = row.getCell(colOf[i]);
          c.value = i === 0 ? (hit ? c.value : r - 1) : (x === '' ? null : x);
          c.border = { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } };
          c.alignment = { vertical: 'top', wrapText: true };
        });
        paintRow(row, colOf, bad, problem);
        row.commit();
        try {
          await saveBook(fh, wb);
        } catch (e) {
          alert('Không ghi được file ' + fh.name + ': ' + e.message + '\n\nNếu file đang mở trong Excel, hãy đóng Excel rồi bấm 🆕 File riêng để ghi lại.');
          return false;
        }
        const nIss = issues.filter((x) => x.lv !== 'info').length;
        const clashTxt = clashRows.length ? ' ⚠ Trong file có dòng ' + clashRows.join(', ') + ' cùng tên + ngày sinh nhưng CCCD khác – tự đối chiếu' : '';
        const srcTag = extra ? '⚡ API' : '🖱 phiếu';
        status('✔ [' + srcTag + '] ' + (isNew ? 'Đã tạo ' + fh.name + ' – ' : '') + (hit ? 'Cập nhật' : 'Thêm') + ' dòng ' + r + ': ' + who.name + (nIss ? ' ⚠ ' + nIss + ' cảnh báo số liệu (dòng tô vàng)' : '') + clashTxt + (extra ? '' : ' → đóng phiếu.'), nIss || clashTxt ? '#e65100' : '#2e7d32');
        setPasted('');
        toast('✔ [' + srcTag + '] ' + (hit ? 'Cập nhật' : 'Thêm') + ' dòng ' + r + ' – ' + (who.name || '') + ' (' + fh.name + ')');
        if (!extra) closeKsk();
        return r;
      };
      if (auto && !why) return await write();
      const table = h('table', { style: 'border-collapse:collapse;width:100%;margin-top:8px' },
        ...OWN_COLS.map(([t], i) => h('tr', {},
          h('td', { style: 'border:1px solid #ccc;padding:2px 4px;width:30%' }, t),
          h('td', { style: 'border:1px solid #ccc;padding:2px 4px;' + (bad[OWN_COLS[i][0]] === 'err' ? 'background:#ffccbc' : bad[OWN_COLS[i][0]] === 'warn' ? 'background:#fff9c4' : vals[i] === '' && i ? 'background:#fff3e0' : '') }, i === 0 ? (hit && sttCol ? cellText(ws.getRow(r).getCell(sttCol)) : String(r - 1)) : String(vals[i])))));
      const body = h('div', {},
        why ? h('div', { style: 'color:#c62828;font-weight:bold;margin-bottom:4px' }, '⚠ ' + why) : '',
        h('div', {}, 'Nguồn: ', h('b', {}, extra ? '⚡ API nội bộ (KSK.LOAD.DATA)' : '🖱 Phiếu KSK đang mở'), ' • File: ', h('b', {}, fh.name), isNew ? ' (file mới – sẽ tạo dòng tiêu đề)' : ' – sheet "' + ws.name + '"'),
        missing.length ? h('div', { style: 'color:#e65100' }, '⚠ File mẫu không có cột: ' + missing.join(', ') + ' → bỏ qua các mục này') : '',
        h('div', { style: 'margin-top:4px;font-weight:bold;color:' + (hit ? '#e65100' : '#2e7d32') }, hit ? '⚠ ' + who.name + ' đã có ở dòng ' + r + ' (trùng ' + how + ') → CẬP NHẬT dòng này' : '➕ Thêm vào dòng ' + r + (zone ? ' (trên bảng kết quả)' : '')),
        problem ? h('div', { style: 'color:#e65100;font-size:12px' }, '🟨 Người này có vấn đề → cả dòng sẽ tô vàng trong file') : '',
        clashRows.length ? h('div', { style: 'color:#e65100;font-weight:bold' }, '⚠ Trong file có dòng ' + clashRows.join(', ') + ' cùng tên + ngày sinh nhưng CCCD khác (' + who.cccd + ') – coi là người khác, thêm dòng mới. Tự đối chiếu.') : '',
        otherSame.length ? h('div', { style: 'color:#6a1b9a;font-size:12px' }, 'ℹ Trong file còn ' + otherSame.length + ' người cùng tên khác CCCD / ngày sinh: dòng ' + otherSame.join(', ') + ' – đã coi là người khác') : '',
        issueBox(issues),
        table);
      modal('🆕 Xuất file riêng – kiểm tra trước khi ghi', body, [
        ['Huỷ', (close) => close()],
        ['Ghi vào file riêng', async (close) => { if (await write()) close(); }, true],
      ]);
    } catch (e) {
      if (e && e.name === 'AbortError') return;
      say('Lỗi: ' + e.message); alert('Xuất file riêng: ' + e.message);
    }
  }

  /* ===== TIỆN ÍCH TRANG CHỦ ===== */
  function findEl(sel, root = document) {
    const e = root.querySelector(sel); if (e) return e;
    for (const f of root.querySelectorAll('iframe, frame')) { try { const d = f.contentDocument; if (d) { const x = findEl(sel, d); if (x) return x; } } catch (_) {} }
    return null;
  }
  const sleepMs = (ms) => new Promise((r) => setTimeout(r, ms));
  const clipHash = (str) => {
    let h1 = 0xdeadbeef, h2 = 0x41c6ce57; const t = String(str == null ? '' : str);
    for (let i = 0; i < t.length; i++) { const ch = t.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return 'h:' + (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
  };
  let lastPasted = GM_getValue('xek.lastPasted', ''), lastClip = GM_getValue('xek.lastClip', null);
  if (lastClip != null && !/^h:[0-9a-z]+$/.test(String(lastClip))) { lastClip = clipHash(lastClip); GM_setValue('xek.lastClip', lastClip); }
  const setPasted = (x) => { lastPasted = x; GM_setValue('xek.lastPasted', x); };
  const setClip = (x) => { lastClip = clipHash(x); GM_setValue('xek.lastClip', lastClip); };
  function status(msg, color) {
    say(msg);
    const m = document.getElementById('xekMsg');
    const line = new Date().toLocaleTimeString('vi-VN') + ' ' + msg;
    GM_setValue('xek.status', JSON.stringify([line, color || '#333']));
    if (m) { m.textContent = line; m.style.color = color || '#333'; }
  }
  const looksName = (t) => { const x = norm(t); return x.length >= 3 && x.length <= 60 && !/\d/.test(x) && /\S+\s+\S+/.test(x) && !/[\t;:=<>{}]/.test(x); };
  async function pasteName(ev, given) {
    const box = findEl('#gs_TENBENHNHAN');
    if (!box) { if (!given) alert('Không thấy ô tìm tên bệnh nhân (#gs_TENBENHNHAN) – mở trang danh sách Khám bệnh trước'); return; }
    let txt = given || '';
    if (!given) {
      try { txt = await PW.navigator.clipboard.readText(); }
      catch (e) { say('Không đọc được clipboard: ' + e.message); txt = prompt('Trình duyệt chưa cho đọc clipboard – dán tên vào đây (Ctrl+V):') || ''; }
      setClip(txt);
    }
    const name = norm(String(txt).split(/\r?\n/).find((l) => norm(l)) || '');
    if (!name) { toast('Clipboard đang trống'); return; }
    if (name.length > 60) { alert('Nội dung clipboard quá dài, không giống tên bệnh nhân:\n' + name.slice(0, 80) + '…'); return; }
    const w = box.ownerDocument.defaultView;
    box.focus();
    Object.getOwnPropertyDescriptor(w.HTMLInputElement.prototype, 'value').set.call(box, name);
    ['input', 'change'].forEach((t) => box.dispatchEvent(new w.Event(t, { bubbles: true })));
    let done = false;
    try { const gd = box.ownerDocument === document ? PW.document : box.ownerDocument; const g = gd.getElementById('grdDSBenhNhan'); if (g && typeof g.triggerToolbar === 'function') { g.triggerToolbar(); done = true; } } catch (_) {}
    if (!done) ['keydown', 'keypress', 'keyup'].forEach((t) => box.dispatchEvent(new w.KeyboardEvent(t, { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true })));
    setPasted(name);
    status('📋 Đã dán "' + name + '" vào ô tìm tên → chọn người rồi bấm 📝', '#1565c0');
    toast('📋 Tìm: ' + name);
  }
  const autoPasteOn = () => GM_getValue('xek.autoPaste', true);
  let clipErrAt = 0;
  async function clipWatch() {
    if (!UNLOCKED || bRunning || !autoPasteOn() || !document.hasFocus() || !findEl('#gs_TENBENHNHAN')) return;
    if (GM_getValue(AUTO_KEY, '')) return;
    let t;
    try { t = await PW.navigator.clipboard.readText(); }
    catch (e) {
      if (Date.now() - clipErrAt > 15000) { clipErrAt = Date.now(); status('⚠ Chưa đọc được clipboard (' + e.message + ') – bấm vào trang HIS rồi copy tên lại', '#e65100'); }
      return;
    }
    if (lastClip === null) { setClip(t); return; }
    if (clipHash(t) === lastClip) return;
    setClip(t);
    const line = norm(String(t).split(/\r?\n/).find((l) => norm(l)) || '');
    if (looksName(line)) pasteName(null, line);
  }
  window.addEventListener('focus', () => setTimeout(clipWatch, 200));
  setInterval(clipWatch, 1500);

  const AUTO_KEY = 'xek.autoOwn';
  let autoBusy = false;
  async function autoAfterOpen() {
    let job; try { job = JSON.parse(GM_getValue(AUTO_KEY, '') || 'null'); } catch (_) { job = null; }
    if (!job || autoBusy) return;
    if (Date.now() - job.t > 90000) { GM_setValue(AUTO_KEY, ''); return; }
    autoBusy = true;
    try {
      const t0 = Date.now(); let prev = '', since = 0, ready = false, sawOld = false;
      const isTarget = (d, who) => {
        if (job.expect) return nameEq(who.name, job.expect);
        if (d !== MEM.oldDoc) return true;
        if (job.oldId && digits(who.cccd) !== job.oldId) return true;
        return Date.now() - t0 > 10000;
      };
      while (Date.now() - t0 < 45000) {
        await sleepMs(500);
        const d = findKskDoc(job.expect); if (!d) { prev = ''; continue; }
        KD = d;
        const who = readWho(); if (!who.name) { prev = ''; continue; }
        if (!isTarget(d, who)) { if (!sawOld) { sawOld = true; status('⏳ Chờ phiếu của ' + (job.expect || 'người mới') + '…', '#6a1b9a'); } prev = ''; continue; }
        const snap = JSON.stringify([who, readCols().map((c) => c.v)]);
        if (snap !== prev) { prev = snap; since = Date.now(); continue; }
        if (Date.now() - since >= 1500) { ready = true; break; }
      }
      GM_setValue(AUTO_KEY, '');
      if (ready) status('✍ Phiếu ' + readWho().name + ' đã tải xong → ghi file riêng…', '#6a1b9a');
      if (!ready) {
        status('⚠ Quá 45 giây chưa thấy phiếu của ' + (job.expect || 'người mới'), '#c62828');
        if (findKskDoc(job.expect)) { await exportOwn(false, { expect: job.expect || '', gesture: false }); return; }
        toast('⚠ Phiếu KSK chưa tải xong sau 45 giây – bấm 🆕 File riêng để ghi tay'); return;
      }
      await exportOwn(false, { expect: job.expect || '' });
    } finally { autoBusy = false; }
  }

  function selectedRowEl() {
    const g = findEl('#grdDSBenhNhan'); if (!g) return null;
    return g.querySelector('tr.jqgrow[aria-selected="true"]') || g.querySelector('tr.jqgrow.ui-state-highlight');
  }
  function selectedName() {
    const g = findEl('#grdDSBenhNhan'); if (!g) return '';
    const row = selectedRowEl(); if (!row) return '';
    const view = g.closest('.ui-jqgrid');
    const ths = view ? [...view.querySelectorAll('tr.ui-jqgrid-labels th')] : [];
    if (ths.length === row.cells.length) {
      const i = ths.findIndex((th) => /họ.*tên|ho ten|tên bệnh nhân|ten benh nhan/i.test(norm(th.textContent)));
      if (i >= 0 && row.cells[i]) return norm(row.cells[i].textContent);
    }
    const t = [...row.cells].map((c) => norm(c.textContent)).filter(looksName);
    return t.sort((a, b) => b.length - a.length)[0] || '';
  }
  function matchRow(name) {
    const g = findEl('#grdDSBenhNhan'); if (!g) return null;
    const rows = [...g.querySelectorAll('tr.jqgrow')].filter((r) => r.getClientRects().length && [...r.cells].some((c) => nameEq(c.textContent, name)));
    return rows.length === 1 ? rows[0] : null;
  }

  async function openKsk() {
    const khac = findEl('#toolbarIdbtnKHAC');
    const item = findEl('#toolbarIdbtnKSKTREN18TUOI > a');
    if (!khac || !item) { alert('Không thấy menu Khác → Nhập KSK trên 18 tuổi (đang ở trang Khám bệnh và đã chọn bệnh nhân chưa?)'); return; }
    const li = item.parentElement;
    if (li && (li.classList.contains('disabled') || li.getAttribute('disabled') != null)) { alert('Mục "Nhập KSK trên 18 tuổi" đang bị khoá – hãy click chọn bệnh nhân trong danh sách trước'); return; }
    if (lastPasted && !selectedName()) {
      const row = matchRow(lastPasted);
      if (row) { row.click(); (row.cells[1] || row).click(); await sleepMs(500); }
    }
    const sel = selectedName();
    if (!sel) { if (!confirm('Chưa thấy dòng bệnh nhân nào đang được chọn trong danh sách.\nHIS có thể mở phiếu của người chọn trước đó.\n\nVẫn mở phiếu?')) return; }
    if (lastPasted && sel && !nameEq(sel, lastPasted)) {
      if (!confirm('Đang chọn "' + sel + '" nhưng tên vừa dán là "' + lastPasted + '".\n\nBấm OK để mở phiếu của "' + sel + '" (và ghi theo người này), Huỷ để chọn lại.')) return;
      setPasted(sel);
    }
    const expect = lastPasted || sel || '';
    const oldDoc = findKskDoc(); MEM.oldDoc = oldDoc;
    let oldId = '';
    if (oldDoc) { const k = KD; KD = oldDoc; oldId = digits(readWho().cccd); KD = k; }
    GM_setValue(AUTO_KEY, JSON.stringify({ t: Date.now(), expect, oldId }));
    khac.click();
    await sleepMs(300);
    item.click();
    status('📝 Đã bấm Khác → Nhập KSK cho ' + (expect || '(không rõ tên)') + ' – chờ phiếu…', '#6a1b9a');
    toast('📝 Đang mở phiếu KSK…');
  }

  /* =====================================================================
   *  CHẠY DANH SÁCH (hỗ trợ cả ⚡ Cách mới API và 🖱 Cách cũ mở phiếu)
   * ===================================================================== */
  const BATCH_KEY = 'xek.batch';
  const bLoad = () => { try { return JSON.parse(GM_getValue(BATCH_KEY, '') || 'null'); } catch (_) { return null; } };
  const bSave = (b) => GM_setValue(BATCH_KEY, b ? JSON.stringify(b) : '');
  let bRunning = false, bStop = false, bResumed = false;
  const bCheck = () => { if (bStop) throw new Error('đã bấm Dừng'); };
  const bWait = async (ms) => { const t = Date.now(); while (Date.now() - t < ms) { bCheck(); await sleepMs(Math.min(200, ms)); } };
  const idEq = (a, b) => { a = digits(a).replace(/^0+/, ''); b = digits(b).replace(/^0+/, ''); return a.length >= 8 && a === b; };

  const dobParts = (s) => {
    const t = String(s || '');
    const m = /(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})/.exec(t);
    if (m) return [Number(m[1]), Number(m[2]), m[3]];
    const iso = /(\d{4})-(\d{2})-(\d{2})/.exec(t);
    if (iso) return [Number(iso[3]), Number(iso[2]), iso[1]];
    const d8 = digits(t); if (d8.length === 8) return [Number(d8.slice(0, 2)), Number(d8.slice(2, 4)), d8.slice(4)];
    const y = /\b(19|20)\d{2}\b/.exec(t); return y ? [0, 0, y[0]] : '';
  };
  const dobEq = (a, b) => {
    const x = dobParts(a), y = dobParts(b); if (!x || !y || x[2] !== y[2]) return false;
    if (!x[0] || !y[0]) return true;
    return (x[0] === y[0] && x[1] === y[1]) || (x[0] === y[1] && x[1] === y[0]);
  };
  const MODES = { either: 'Họ tên + (CCCD hoặc Ngày sinh)', id: 'Họ tên + CCCD', dob: 'Họ tên + Ngày sinh' };
  const getMode = () => (MODES[GM_getValue('xek.batchMode', 'either')] ? GM_getValue('xek.batchMode', 'either') : 'either');
  function verdict(mode, p, id, dob) {
    if (p.id && digits(id).length >= 8 && !idEq(id, p.id)) return false;
    const res = [];
    if (mode !== 'dob' && p.id) res.push(id ? idEq(id, p.id) : null);
    if (mode !== 'id' && p.dob) res.push(dob ? dobEq(dob, p.dob) : null);
    if (res.includes(true)) return true;
    return res.length && res.every((r) => r === false) ? false : null;
  }

  /* ===== KIỂM TRA SỐ LIỆU ===== */
  const LIM = {
    'Chiều cao': [100, 220, 140, 195, 'cm'], 'Cân nặng': [20, 250, 35, 120, 'kg'], 'BMI': [10, 60, 14, 40, ''],
    'Mạch': [30, 200, 50, 110, 'lần/phút'],
    'WBC': [0.5, 100, 2, 20, 'G/L'], 'RBC': [1, 9, 3, 6.5, 'T/L'], 'PLT': [5, 1500, 80, 600, 'G/L'],
    'AST': [1, 3000, 1, 150, 'U/L'], 'ALT': [1, 3000, 1, 150, 'U/L'], 'Ure': [0.5, 60, 1.5, 15, 'mmol/L'],
    'Creatinin': [10, 2000, 40, 200, 'µmol/L'], 'Glucose': [0.5, 50, 3, 15, 'mmol/L'],
    'Cholesterol': [0.5, 20, 2, 10, 'mmol/L'], 'Triglycerid': [0.05, 50, 0.3, 10, 'mmol/L'],
  };
  const numOf = (x) => {
    if (x === '' || x == null) return null;
    if (typeof x === 'number') return x;
    const s = String(x).replace(',', '.').trim();
    return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : NaN;
  };
  function validateRec(rec, today) {
    const out = [], T = today || new Date();
    const add = (lv, f, msg, also) => out.push({ lv, f, msg, also: also || [] });
    const g = (k) => (rec[k] == null ? '' : rec[k]);
    const empty = (k) => rec[k] === '';
    for (const k of ['Họ và tên', 'Ngày sinh', 'Giới tính', 'Chiều cao', 'Cân nặng', 'BMI', 'Huyết áp', 'PLSK']) if (empty(k)) add('warn', k, 'Thiếu ' + k);

    if (empty('CCCD')) add('warn', 'CCCD', 'Thiếu CCCD');
    else if (g('CCCD') !== '') {
      const raw = String(g('CCCD')).trim(), d = digits(raw);
      if (/\D/.test(raw)) add('warn', 'CCCD', 'CCCD có ký tự không phải số: "' + raw + '"');
      else if (d.length === 11) add('warn', 'CCCD', 'CCCD chỉ có 11 số – mất số 0 đầu?');
      else if (d.length === 9) add('warn', 'CCCD', 'CCCD 9 số (CMND cũ?)');
      else if (d.length !== 12) add('err', 'CCCD', 'CCCD phải 12 số, đang có ' + d.length + ' số (' + raw + ')');
    }

    const dobRaw = String(g('Ngày sinh')).trim();
    if (dobRaw) {
      let d, mo, y, yearOnly = false, m;
      if ((m = /^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})$/.exec(dobRaw))) { d = +m[1]; mo = +m[2]; y = +m[3]; }
      else if ((m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ].*)?$/.exec(dobRaw))) { y = +m[1]; mo = +m[2]; d = +m[3]; }
      else if (/^(19|20)\d{2}$/.test(dobRaw)) { y = +dobRaw; yearOnly = true; }
      else add('err', 'Ngày sinh', 'Sai định dạng "' + dobRaw + '" (cần dd.mm.yyyy)');
      if (y && !yearOnly) {
        const dt = new Date(y, mo - 1, d);
        if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) { add('err', 'Ngày sinh', 'Ngày sinh không có thật: ' + dobRaw); y = 0; }
        else if (dt > T) { add('err', 'Ngày sinh', 'Ngày sinh ở tương lai: ' + dobRaw); y = 0; }
      } else if (y && yearOnly && y > T.getFullYear()) { add('err', 'Ngày sinh', 'Năm sinh ở tương lai: ' + y); y = 0; }
      if (y) {
        let age = T.getFullYear() - y;
        if (!yearOnly && (T.getMonth() + 1 < mo || (T.getMonth() + 1 === mo && T.getDate() < d))) age--;
        if (age < (yearOnly ? 17 : 18)) add('warn', 'Ngày sinh', 'Mới ' + age + ' tuổi – phiếu KSK trên 18 tuổi');
        else if (age > 100) add('warn', 'Ngày sinh', age + ' tuổi – kiểm tra lại năm sinh');
      }
    }

    let hgt = numOf(g('Chiều cao')); const skip = new Set();
    if (hgt != null && hgt > 0 && hgt < 3) { add('warn', 'Chiều cao', 'Chiều cao ' + hgt + ' có vẻ tính bằng mét (cần cm)'); hgt *= 100; skip.add('Chiều cao'); }
    const wgt = numOf(g('Cân nặng')), bmi = numOf(g('BMI'));
    const shift = (x, c, d2) => ([x / 10, x * 10].some((y) => y >= c && y <= d2) ? ' – nhầm dấu phẩy?' : '');
    for (const [k, [a, b, c, d2, unit]] of Object.entries(LIM)) {
      if (skip.has(k)) continue;
      const raw = g(k); if (raw === '') continue;
      const x = numOf(raw);
      if (Number.isNaN(x)) { add('err', k, k + ' = "' + raw + '" không phải số'); continue; }
      if (x < a || x > b) add('err', k, k + ' = ' + x + ' ' + unit + ' (không thể có, ngoài ' + a + '–' + b + ')' + shift(x, c, d2));
      else if (x < c || x > d2) add('warn', k, k + ' = ' + x + ' ' + unit + ' (ngoài khoảng thường gặp ' + c + '–' + d2 + ')' + shift(x, c, d2));
    }
    if (hgt > 0 && wgt > 0 && bmi > 0) {
      const exp = wgt / ((hgt / 100) * (hgt / 100)), diff = Math.abs(bmi - exp);
      const why = 'BMI ghi ' + bmi + ' nhưng cao ' + hgt + ' cm, nặng ' + wgt + ' kg → tính ra ' + exp.toFixed(1);
      if (diff > 1) add('err', 'BMI', why, ['Chiều cao', 'Cân nặng']);
      else if (diff > 0.3) add('warn', 'BMI', why, ['Chiều cao', 'Cân nặng']);
    }

    const ha = String(g('Huyết áp')).trim();
    if (ha) {
      const m = /^(\d{2,3})\s*\/\s*(\d{2,3})$/.exec(ha);
      if (!m) add('err', 'Huyết áp', 'Huyết áp sai dạng "' + ha + '" (cần 120/80)');
      else {
        const s = +m[1], d = +m[2];
        if (s <= d) add('err', 'Huyết áp', 'Tâm thu ' + s + ' không lớn hơn tâm trương ' + d + ' (nhập ngược?)');
        else if (s < 60 || s > 260 || d < 30 || d > 160) add('err', 'Huyết áp', 'Huyết áp ' + ha + ' không thể có');
        else if (s < 90 || s > 180 || d < 50 || d > 110) add('warn', 'Huyết áp', 'Huyết áp ' + ha + ' ngoài khoảng thường gặp – xem lại');
        else if (s - d < 20) add('warn', 'Huyết áp', 'Hiệu số huyết áp ' + (s - d) + ' quá thấp – xem lại');
      }
    }

    const sex = low(g('Giới tính')), pk = norm(g('Phụ khoa'));
    if (sex) {
      if (/\bnam\b/.test(sex) && pk) add('warn', 'Phụ khoa', 'Giới tính Nam nhưng có kết quả Phụ khoa: ' + pk);
      if (/nữ/.test(sex) && empty('Phụ khoa')) add('warn', 'Phụ khoa', 'Giới tính Nữ nhưng thiếu Phụ khoa');
    }

    const pl = norm(g('PLSK'));
    if (pl) {
      if (!/^loại\s*(I{1,3}|IV|V)$/i.test(pl)) add('warn', 'PLSK', 'PLSK "' + pl + '" không đúng dạng Loại I–V');
      else if (/loại\s*(III|IV|V)$/i.test(pl) && empty('Nhóm bệnh')) add('warn', 'Nhóm bệnh', pl + ' nhưng chưa có Nhóm bệnh');
    }
    return out;
  }
  const issueSummary = (iss, k) => iss.filter((x) => x.lv !== 'info').slice(0, k || 3).map((x) => x.f + ': ' + x.msg).join('; ');
  const MARK = { err: 'FFF8CBAD', warn: 'FFFFF2CC', row: 'FFFFFF99' };
  const MARK_ALL = Object.values(MARK);
  const setMark = (c, lv) => {
    const cur = c.fill && c.fill.fgColor && c.fill.fgColor.argb;
    if (MARK[lv]) c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: MARK[lv] } };
    else if (MARK_ALL.includes(cur)) c.fill = { type: 'pattern', pattern: 'none' };
  };
  const paintRow = (row, colOf, bad, problem) => {
    const lvByCol = {};
    OWN_COLS.forEach(([t], i) => { if (colOf[i]) lvByCol[colOf[i]] = bad[t]; });
    const maxCol = Math.max(0, ...colOf);
    for (let c = 1; c <= maxCol; c++) setMark(row.getCell(c), lvByCol[c] === 'err' ? 'err' : problem ? 'row' : '');
  };
  const badMap = (iss) => {
    const m = {};
    for (const x of iss) for (const f of [x.f, ...(x.also || [])]) { if (x.lv === 'info') continue; const lv = f === x.f ? x.lv : (x.lv === 'err' ? 'warn' : x.lv); if (m[f] !== 'err') m[f] = lv; }
    return m;
  };
  const issueBox = (iss) => {
    const shown = iss.filter((x) => x.lv !== 'info');
    if (!shown.length) return h('div', { style: 'color:#2e7d32;margin-top:4px' }, '✔ Số liệu hợp lý, không có cảnh báo');
    const ne = shown.filter((x) => x.lv === 'err').length;
    return h('div', { style: 'margin-top:6px;padding:6px;border:1px solid ' + (ne ? '#c62828' : '#f9a825') + ';border-radius:4px;background:' + (ne ? '#ffebee' : '#fffde7') },
      h('div', { style: 'font-weight:bold;color:' + (ne ? '#c62828' : '#e65100') }, '🧪 Kiểm tra số liệu: ' + ne + ' lỗi, ' + (shown.length - ne) + ' cảnh báo'),
      ...shown.map((x) => h('div', { style: 'font-size:12px;color:' + (x.lv === 'err' ? '#c62828' : '#555') }, (x.lv === 'err' ? '✖ ' : '⚠ ') + x.msg)));
  };
  let lastIssues = [];

  function parseList(txt, mode) {
    const list = [], bad = [], seen = new Set();
    for (const raw of String(txt || '').split(/\r?\n/)) {
      let line = norm(raw); if (!line) continue;
      let dob = '';
      const dm = /(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})/.exec(line);
      if (dm) { dob = dm[0]; line = line.replace(dm[0], ' '); }
      const im = /(?:^|\D)(\d{9,12})(?!\d)/.exec(line);
      const id = im ? im[1] : '';
      if (id) line = line.replace(id, ' ');
      if (!dob) { const y = /(?:^|\D)((?:19|20)\d{2})(?!\d)/.exec(line); if (y) { dob = y[1]; line = line.replace(y[1], ' '); } }
      const name = norm(line.replace(/\d+/g, ' ').replace(/[\t;,|.]+/g, ' '));
      const okKey = mode === 'id' ? !!id : mode === 'dob' ? !!dob : !!(id || dob);
      if (!okKey || !/\p{L}{2,}/u.test(name)) { bad.push(raw.trim()); continue; }
      const key = id || low(name) + '|' + dob;
      if (seen.has(key)) continue; seen.add(key);
      list.push({ name, id, dob, st: '', note: '' });
    }
    return { list, bad };
  }

  const gridEl = () => findEl('#grdDSBenhNhan');
  const gridSig = () => { const g = gridEl(); return g ? [...g.querySelectorAll('tr.jqgrow')].map((r) => r.id).join(',') : ''; };
  const gridBusy = () => { const l = findEl('#load_grdDSBenhNhan'); return !!(l && l.getClientRects().length); };
  async function waitGrid() {
    await bWait(700);
    const t0 = Date.now(); let last = null, since = Date.now();
    while (Date.now() - t0 < 12000) {
      bCheck();
      const s = gridSig();
      if (gridBusy() || s !== last) { last = s; since = Date.now(); } else if (Date.now() - since >= 900) return;
      await sleepMs(200);
    }
  }
  function nameRows(name) {
    const g = gridEl(); if (!g) return [];
    return [...g.querySelectorAll('tr.jqgrow')].filter((r) => r.getClientRects().length && [...r.cells].some((c) => nameEq(c.textContent, name)));
  }
  function gridInfo(row) {
    const g = gridEl(), view = g && g.closest('.ui-jqgrid');
    const ths = view ? [...view.querySelectorAll('tr.ui-jqgrid-labels th')] : [];
    if (ths.length !== row.cells.length) return { id: '', dob: '' };
    const col = (re) => { const i = ths.findIndex((th) => re.test(norm(th.textContent))); return i >= 0 ? norm(row.cells[i].textContent) : ''; };
    return { id: digits(col(/cccd|cmnd|căn cước|can cuoc|giấy tờ|giay to/i)), dob: col(/ngày sinh|ngay sinh|năm sinh|nam sinh/i) };
  }
  async function openRowKsk(row, name) {
    row.click(); (row.cells[1] || row).click();
    await bWait(700);
    const sel = selectedName();
    if (sel && !nameEq(sel, name)) throw new Error('chọn dòng không được (đang chọn ' + sel + ')');
    const khac = findEl('#toolbarIdbtnKHAC'), item = findEl('#toolbarIdbtnKSKTREN18TUOI > a');
    if (!khac || !item) throw new Error('không thấy menu Khác → Nhập KSK trên 18 tuổi');
    const li = item.parentElement;
    if (li && (li.classList.contains('disabled') || li.getAttribute('disabled') != null)) throw new Error('mục Nhập KSK trên 18 tuổi đang bị khoá');
    khac.click(); await bWait(300); item.click();
  }
  async function waitPhieu(name, old) {
    const t0 = Date.now(); let prev = '', cur = null, since = 0;
    while (Date.now() - t0 < 45000) {
      await bWait(500);
      const docs = kskDocs().filter((o) => o.shown && (!old.has(o.d) || Date.now() - t0 > 10000));
      const same = docs.filter((o) => nameEq(docName(o.d), name));
      const pickD = (same.length ? same : docs);
      const d = pickD.length ? pickD[pickD.length - 1].d : null;
      if (!d) { prev = ''; continue; }
      KD = d;
      const who = readWho(); if (!who.name) { prev = ''; continue; }
      const snap = JSON.stringify([who, readCols().map((c) => c.v)]);
      if (snap !== prev || d !== cur) { prev = snap; cur = d; since = Date.now(); continue; }
      if (Date.now() - since >= 1500) return { d, who };
    }
    return null;
  }
  async function closePhieu(d, click) {
    if (click) { const b = d.getElementById('btn_Close') || findEl('#btn_Close'); if (b) b.click(); else say('Không thấy nút #btn_Close'); }
    const t0 = Date.now();
    while (Date.now() - t0 < 8000) { await bWait(300); if (!kskDocs().some((o) => o.d === d && o.shown)) break; }
    await bWait(800);
  }

  async function batchOne(b) {
    const p = b.list[b.i];
    const mode = b.mode || 'id';
    const useAPI = getFetchMode() === 'api';
    const tag = (b.i + 1) + '/' + b.list.length + ' ' + p.name;
    const want = [mode !== 'dob' && p.id ? 'CCCD ' + p.id : '', mode !== 'id' && p.dob ? 'NS ' + p.dob : ''].filter(Boolean).join(' hoặc ');
    const seen = (id, dob) => [mode !== 'dob' && p.id ? 'CCCD ' + (id || '(trống)') : '', mode !== 'id' && p.dob ? 'NS ' + (dob || '(trống)') : ''].filter(Boolean).join(', ');
    const search = async () => {
      if (!findEl('#gs_TENBENHNHAN')) throw new Error('không thấy ô tìm tên – mở trang danh sách Khám bệnh');
      await pasteName(null, p.name);
      await waitGrid();
    };
    status('📑 ' + tag + ' – tìm tên…', '#1565c0');
    await search();
    const tried = new Set(b.tried || []);
    let total = 0, wrong = [];
    const clashes = [];
    const isClash = (id, dob) => !!(p.id && p.dob && digits(id).length >= 8 && !idEq(id, p.id) && dob && dobEq(dob, p.dob));
    for (let guard = 0; guard < 30; guard++) {
      const rows = nameRows(p.name); total = Math.max(total, rows.length);
      const row = rows.find((r) => !tried.has(r.id));
      if (!row) break;
      const mark = () => { tried.add(row.id); b.tried = [...tried]; bSave(b); };
      const gi = gridInfo(row);
      if (isClash(gi.id, gi.dob)) clashes.push('phiếu CCCD ' + gi.id + ', NS ' + gi.dob);
      if (verdict(mode, p, gi.id, gi.dob) === false) { wrong.push(seen(gi.id, gi.dob)); mark(); continue; }

      // ⚡ CÁCH MỚI: đối chiếu + đọc KSK hoàn toàn qua API nội bộ (dự phòng cách cũ nếu lỗi)
      if (useAPI) {
        try {
          const ids = idsRow(row);
          if (ids.hsba && (ids.tn || (ids.kb && ids.phong))) {
            status('⚡ ' + tag + ' – đối chiếu API dòng ' + (tried.size + 1) + (rows.length > 1 ? '/' + rows.length : '') + '…', '#6a1b9a');
            const whoAPI = await readWhoAPI(ids);
            const okNameA = nameEq(whoAPI.name, p.name);
            const vA = verdict(mode, p, whoAPI.cccd, whoAPI.dob);
            if (okNameA && isClash(whoAPI.cccd, whoAPI.dob)) clashes.push('phiếu CCCD ' + whoAPI.cccd + ', NS ' + whoAPI.dob);
            if (okNameA && vA === true) {
              const byId = mode !== 'dob' && p.id && idEq(whoAPI.cccd, p.id);
              const byDob = mode !== 'id' && p.dob && dobEq(whoAPI.dob, p.dob);
              const how = byId && byDob ? 'CCCD + Ngày sinh' : byId ? 'CCCD' : 'Ngày sinh';
              status('⚡ ' + tag + ' – khớp ' + how + ' → tải KSK.LOAD.DATA…', '#2e7d32');
              const apiData = await readKskAPI(ids, whoAPI);
              const w = await exportOwn(false, { expect: p.name, apiData });
              if (!w) throw new Error('không ghi được file cho ' + p.name + ' (file đang mở trong Excel / chưa cho phép thư mục?)');
              b.tried = []; bSave(b);
              await bWait(120);
              const nw = lastIssues.filter((x) => x.lv !== 'info').length;
              return { st: 'ok', warn: nw, row: w, note: 'Đã ghi [API] – khớp ' + how + (total > 1 ? ' (thử ' + (tried.size + 1) + '/' + total + ' người cùng tên)' : '') + (nw ? ' ⚠ ' + nw + ' cảnh báo số liệu: ' + issueSummary(lastIssues, 3) : '') };
            }
            if (vA === false) {
              wrong.push(seen(whoAPI.cccd, whoAPI.dob));
              mark();
              continue;
            }
          }
        } catch (apiErr) {
          bCheck();
          if (/không ghi được file/.test(apiErr.message)) throw apiErr;
          say('⚡ API lỗi ở ' + tag + ' (' + apiErr.message + ') → dự phòng mở phiếu cũ');
        }
      }

      // 🖱 CÁCH CŨ (hoặc dự phòng khi API lỗi / thiếu ID)
      status('📑 ' + tag + ' – mở phiếu người cùng tên thứ ' + (tried.size + 1) + (rows.length > 1 ? '/' + rows.length : '') + '…', '#6a1b9a');
      const old = new Set(kskDocs().map((o) => o.d));
      let res = null;
      try { await openRowKsk(row, p.name); res = await waitPhieu(p.name, old); }
      catch (e) { bCheck(); say(tag + ': ' + e.message); }
      if (!res) { mark(); status('⚠ ' + tag + ' – không mở được phiếu, thử dòng khác', '#e65100'); await search(); continue; }
      const okName = nameEq(res.who.name, p.name);
      const byId = mode !== 'dob' && p.id && idEq(res.who.cccd, p.id), byDob = mode !== 'id' && p.dob && dobEq(res.who.dob, p.dob);
      const idClash = p.id && digits(res.who.cccd).length >= 8 && !idEq(res.who.cccd, p.id);
      if (okName && !idClash && (byId || byDob)) {
        const how = byId && byDob ? 'CCCD + Ngày sinh' : byId ? 'CCCD' : 'Ngày sinh';
        status('✔ ' + tag + ' – khớp Họ tên + ' + how + ' → ghi file kết quả…', '#2e7d32');
        const w = await exportOwn(false, { expect: p.name, doc: res.d });
        if (!w) throw new Error('không ghi được file cho ' + p.name + ' (file đang mở trong Excel / chưa cho phép thư mục?)');
        b.tried = []; bSave(b);
        await closePhieu(res.d, false);
        const nw = lastIssues.filter((x) => x.lv !== 'info').length;
        return { st: 'ok', warn: nw, row: w, note: 'Đã ghi – khớp ' + how + (total > 1 ? ' (thử ' + (tried.size + 1) + '/' + total + ' người cùng tên)' : '') + (nw ? ' ⚠ ' + nw + ' cảnh báo số liệu: ' + issueSummary(lastIssues, 3) : '') };
      }
      if (okName && isClash(res.who.cccd, res.who.dob)) clashes.push('phiếu CCCD ' + res.who.cccd + ', NS ' + res.who.dob);
      wrong.push(seen(res.who.cccd, res.who.dob));
      mark();
      status('↷ ' + tag + ' – phiếu ' + (okName ? '' : 'tên ' + res.who.name + ', ') + seen(res.who.cccd, res.who.dob) + ' ≠ ' + want + ' → đóng, thử người cùng tên khác', '#e65100');
      await closePhieu(res.d, true);
      await search();
    }
    b.tried = []; bSave(b);
    if (!total) return { st: 'fail', note: 'Không thấy tên trong danh sách Khám bệnh' };
    if (clashes.length) return { st: 'check', note: 'Cùng Họ tên + Ngày sinh nhưng CCCD khác: danh sách ' + p.id + ', ' + [...new Set(clashes)].join('; ') + ' – không ghi, tự đối chiếu' };
    return { st: 'fail', note: 'Có ' + total + ' người cùng tên, không ai khớp ' + want + (wrong.length ? ' (thấy: ' + wrong.join('; ') + ')' : '') };
  }

  const resText = (p) => (p.st === 'ok' ? '✔ ' + p.note : p.st === 'check' ? '⚠ Cần đối chiếu: ' + p.note : p.st === 'fail' ? '✖ ' + p.note : 'Chưa chạy');
  const pBad = (p) => p.st === 'check' || p.st === 'fail' || (p.st === 'ok' && p.warn);
  const nowTxt = () => { const d = new Date(), p2 = (x) => String(x).padStart(2, '0'); return p2(d.getDate()) + '.' + p2(d.getMonth() + 1) + '.' + d.getFullYear() + ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes()); };
  function batchSummary(b) {
    const n = b.list.length, ok = b.list.filter((p) => p.st === 'ok').length;
    const nWarn = b.list.filter((p) => p.st === 'ok' && p.warn).length;
    const nChk = b.list.filter((p) => p.st === 'check').length, nFail = b.list.filter((p) => p.st === 'fail').length;
    return 'ghi được ' + ok + '/' + n + ' người' + (nWarn ? ' (' + nWarn + ' có cảnh báo số liệu)' : '') + (nChk ? ' – ' + nChk + ' cần đối chiếu' : '') + (nFail ? ' – ' + nFail + ' không khớp / không thấy' : '') + (b.i < n ? ' – ⏹ DỪNG ở người ' + (b.i + 1) + '/' + n : '');
  }

  async function writeReport(b) {
    try {
      const fh = await ownFile(false);
      const { wb, ws, colOf } = await ownBook(fh);
      const st = reportStart(ws);
      if (st) delRowsFrom(ws, st);
      let r = lastDataRow(ws, colOf) + 2;
      const W = 6, GREEN = 'FF2E7D32', RED = 'FFC62828', GREY = 'FF757575';
      const put = (vals, font, fillArgb) => {
        const row = ws.getRow(r++);
        for (let i = 0; i < W; i++) {
          const c = row.getCell(i + 1);
          c.value = vals[i] === '' || vals[i] == null ? null : vals[i];
          c.font = font; c.alignment = { vertical: 'top', wrapText: false }; c.border = {};
          c.fill = fillArgb ? { type: 'pattern', pattern: 'solid', fgColor: { argb: fillArgb } } : { type: 'pattern', pattern: 'none' };
        }
        row.commit();
      };
      put([REPORT_TAG + ' – ' + (b.startedAt || nowTxt()) + ' – Đối chiếu: ' + MODES[b.mode || 'id'] + ' – ' + batchSummary(b)], { bold: true }, 'FFD9D9D9');
      put(['STT', 'CCCD', 'Họ và tên', 'Ngày sinh', 'Dòng KSK', 'Kết quả'], { bold: true }, 'FFF2F2F2');
      b.list.forEach((p, k) => put([k + 1, p.id || '', p.name, p.dob || '', p.row || '', resText(p)], { color: { argb: !p.st ? GREY : pBad(p) ? RED : GREEN }, bold: !!pBad(p) }, ''));
      await saveBook(fh, wb);
      status('📋 Đã ghi bảng kết quả vào cuối ' + fh.name + ' (từ dòng ' + (r - b.list.length - 2) + ')', '#2e7d32');
      return true;
    } catch (e) {
      if (e && e.name === 'AbortError') return false;
      status('⚠ Không ghi được bảng kết quả vào file: ' + e.message + ' – đóng Excel rồi bấm "💾 Ghi báo cáo vào file"', '#c62828');
      return false;
    }
  }

  async function runBatch() {
    if (bRunning) return;
    const b = bLoad(); if (!b || !b.on) return;
    bRunning = true; bStop = false; bUI();
    try {
      const dir = await getOwnDir();
      if (!dir || (await dir.queryPermission({ mode: 'readwrite' })) !== 'granted') {
        b.on = false; bSave(b);
        modal('📑 Chạy tiếp danh sách', h('div', {}, 'Danh sách đang chạy dở (' + b.i + '/' + b.list.length + '). Trình duyệt cần anh cho phép lại thư mục lưu kết quả.'),
          [['Để sau', (close) => close()], ['Cho phép và chạy tiếp', (close) => { close(); startBatch(b); }, true]]);
        return;
      }
      while (b.i < b.list.length) {
        bCheck();
        const r = await batchOne(b);
        Object.assign(b.list[b.i], r);
        b.i++; b.tried = []; b.reloads = 0; bSave(b);
      }
      b.on = false; bSave(b);
      const ok = b.list.filter((p) => p.st === 'ok').length;
      const wrote = await writeReport(b);
      status('🏁 Xong danh sách: ' + batchSummary(b) + (wrote ? ' – bảng kết quả ở cuối file' : ' – ⚠ CHƯA ghi được bảng kết quả vào file'), ok === b.list.length && wrote ? '#2e7d32' : '#e65100');
      showReport(b);
    } catch (e) {
      b.on = false; bSave(b);
      const wrote = b.i > 0 ? await writeReport(b) : false;
      status('⏹ Dừng danh sách ở người ' + (b.i + 1) + '/' + b.list.length + ': ' + e.message + (wrote ? ' (đã ghi bảng kết quả phần đã chạy)' : '') + ' – bấm 📑 → "Chạy tiếp"', '#c62828');
      if (!bStop) alert('Chạy danh sách dừng ở ' + (b.list[b.i] ? b.list[b.i].name : '') + ':\n' + e.message + '\n\nBấm 📑 Chạy danh sách → "Chạy tiếp" để làm tiếp.');
    } finally { bRunning = false; bStop = false; bUI(); }
  }
  async function startBatch(b, fresh) {
    let fh;
    try { fh = await ownFile(false); }
    catch (e) { if (!e || e.name !== 'AbortError') alert('Chạy danh sách: ' + (e && e.message)); return; }
    const begin = () => { b.on = true; b.reloads = 0; if (!b.startedAt) b.startedAt = nowTxt(); bSave(b); runBatch(); };
    if (!fresh) { begin(); return; }
    let book;
    try { book = await ownBook(fh); } catch (e) { alert('Chạy danh sách: ' + e.message); return; }
    const { wb, ws, colOf, isNew } = book;
    if (isNew || ws.rowCount < 2) { begin(); return; }
    const idC = colOf[colIdx('CCCD')], nC = colOf[colIdx('Họ và tên')];
    const zone = reportStart(ws), stop = zone || ws.rowCount + 1;
    let nPeople = 0;
    for (let r = 2; r < stop; r++) { const row = ws.getRow(r); if ((idC && digits(cellText(row.getCell(idC)))) || (nC && norm(cellText(row.getCell(nC))))) nPeople++; }
    const wipe = async () => {
      delRowsFrom(ws, 2);
      try { await saveBook(fh, wb); }
      catch (e) { alert('Không xoá được dữ liệu cũ trong ' + fh.name + ': ' + e.message + '\n\nNếu file đang mở trong Excel, hãy đóng Excel rồi bấm Bắt đầu lại.'); return; }
      status('🗑 Đã xoá dữ liệu cũ trong ' + fh.name + ' → bắt đầu danh sách mới', '#6a1b9a');
      begin();
    };
    modal('🗑 Xoá dữ liệu cũ trong ' + fh.name + '?', h('div', {},
      h('div', { style: 'font-weight:bold;color:#c62828' }, 'Xoá toàn bộ ' + nPeople + ' người' + (zone ? ' và bảng kết quả cũ' : '') + ' trong ' + fh.name + ' để chạy danh sách mới (' + b.list.length + ' người)?'),
      h('div', { style: 'margin-top:4px' }, 'Dòng tiêu đề và định dạng cột giữ nguyên. Dữ liệu đã xoá KHÔNG khôi phục được.'),
      h('div', { style: 'margin-top:4px;color:#555' }, 'Muốn giữ dữ liệu cũ: bấm Huỷ, đổi "📁 Tên file" trên thanh sang tên khác rồi bấm Bắt đầu lại.')), [
      ['Huỷ', (close) => close()],
      ['Xoá và chạy', async (close) => { close(); await wipe(); }, true],
    ]);
  }
  function resumeBatch() {
    const b = bLoad(); if (!b || !b.on || bRunning) return;
    b.reloads = (b.reloads || 0) + 1;
    if (b.reloads > 3 && b.list[b.i]) { Object.assign(b.list[b.i], { st: 'fail', note: 'Trang tải lại nhiều lần, bỏ qua' }); b.i++; b.tried = []; b.reloads = 0; }
    bSave(b);
    status('📑 Trang vừa tải lại → chạy tiếp danh sách (' + (b.i + 1) + '/' + b.list.length + ')', '#1565c0');
    runBatch();
  }
  function bUI() {
    const x = document.getElementById('xekBatchBtn'); if (!x) return;
    x.textContent = bRunning ? '⏹ Dừng danh sách' : '📑 Chạy danh sách';
    x.style.background = bRunning ? '#ffccbc' : '';
  }
  function showReport(b) {
    const ok = b.list.filter((p) => p.st === 'ok').length;
    const nChk = b.list.filter((p) => p.st === 'check').length;
    const tsv = 'STT\tHọ và tên\tNgày sinh\tCCCD\tDòng KSK\tKết quả\n' + b.list.map((p, k) => [k + 1, p.name, p.dob || '', p.id || '', p.row || '', resText(p)].join('\t')).join('\n');
    const td = 'border:1px solid #ccc;padding:2px 4px';
    const table = h('table', { style: 'border-collapse:collapse;width:100%;margin-top:8px' },
      h('tr', {}, ...['STT', 'Họ và tên', 'Ngày sinh', 'CCCD', 'Dòng KSK', 'Kết quả'].map((t) => h('th', { style: td + ';background:#f1f8e9;text-align:left' }, t))),
      ...b.list.map((p, k) => h('tr', {}, h('td', { style: td }, String(k + 1)), h('td', { style: td }, p.name), h('td', { style: td }, p.dob || ''), h('td', { style: td }, p.id || ''), h('td', { style: td }, p.row ? String(p.row) : ''),
        h('td', { style: td + ';color:' + (!p.st ? '#777' : pBad(p) ? '#c62828;font-weight:bold' : '#2e7d32') }, resText(p)))));
    modal('📑 Kết quả chạy danh sách: ghi được ' + ok + '/' + b.list.length + ' người' + (nChk ? ' – ' + nChk + ' người cần đối chiếu' : ''), h('div', {}, h('div', {}, 'Đối chiếu: ', h('b', {}, MODES[b.mode || 'id']), ' • Chế độ: ', h('b', {}, getFetchMode() === 'api' ? '⚡ API' : '🖱 Cách cũ'), ' • File: ', h('b', {}, ownName())), table), [
      ['Đóng', (close) => close()],
      ['💾 Ghi báo cáo vào file', async () => { if (await writeReport(b)) toast('✔ Đã ghi bảng kết quả vào cuối ' + ownName()); else alert('Chưa ghi được bảng kết quả – xem dòng trạng thái trên thanh (file đang mở trong Excel?)'); }],
      ['Copy kết quả', () => { try { PW.navigator.clipboard.writeText(tsv); toast('Đã copy – dán vào Excel được'); } catch (_) { prompt('Copy:', tsv); } }, true],
    ]);
  }
  function openBatchModal() {
    if (bRunning) { bStop = true; status('⏹ Đang dừng danh sách…', '#c62828'); return; }
    const old = bLoad();
    const ta = h('textarea', { style: 'width:100%;height:34vh;font:12px monospace', placeholder: 'Mỗi dòng 1 người: Họ và tên + CCCD và/hoặc Ngày sinh\nVí dụ:\nNguyễn Văn An\t16/03/1989\t024189001234\nTrần Thị Bình\t024195005678\nLê Văn Cường\t02.05.1990' });
    const info = h('div', { style: 'margin-top:4px;font-weight:bold' }, 'Chưa có dòng nào');
    const sel = h('select', { style: 'padding:2px 4px;font-weight:bold' }, ...Object.entries(MODES).map(([k, t]) => h('option', { value: k }, t)));
    sel.value = getMode();
    const need = () => (sel.value === 'id' ? 'CCCD' : sel.value === 'dob' ? 'Ngày sinh' : 'CCCD / Ngày sinh');
    const upd = () => {
      const { list, bad } = parseList(ta.value, sel.value);
      const nId = list.filter((p) => p.id).length, nDob = list.filter((p) => p.dob).length;
      info.textContent = ta.value.trim() ? 'Đọc được ' + list.length + ' người (' + nId + ' có CCCD, ' + nDob + ' có ngày sinh)' + (bad.length ? ' • bỏ qua ' + bad.length + ' dòng thiếu Họ tên / ' + need() : '') : 'Chưa có dòng nào';
    };
    ta.addEventListener('input', upd);
    sel.addEventListener('change', () => { GM_setValue('xek.batchMode', sel.value); upd(); });
    const acts = [['Huỷ', (close) => close()]];
    if (old && old.list && old.i > 0) acts.push(['Xem kết quả lần trước', (close) => { close(); showReport(old); }]);
    if (old && old.list && old.i < old.list.length) acts.push(['Chạy tiếp danh sách cũ (' + old.i + '/' + old.list.length + ')', (close) => { close(); startBatch(old); }]);
    acts.push(['Bắt đầu', (close) => {
      const { list } = parseList(ta.value, sel.value);
      if (!list.length) { alert('Chưa có dòng nào có đủ Họ tên + ' + need()); return; }
      GM_setValue('xek.batchMode', sel.value);
      close(); startBatch({ list, i: 0, tried: [], mode: sel.value }, true);
    }, true]);
    modal('📑 Chạy danh sách – ' + (getFetchMode() === 'api' ? '⚡ Cách mới (API)' : '🖱 Cách cũ (mở phiếu)'), h('div', {},
      h('div', {}, 'Chế độ đang chọn: ', h('b', {}, getFetchMode() === 'api' ? '⚡ Cách mới (API nội bộ HIS – tự lùi về cách cũ nếu lỗi)' : '🖱 Cách cũ (mở từng phiếu KSK)')),
      h('div', { style: 'color:#c62828;margin-top:2px' }, '🗑 Bấm "Bắt đầu" = XOÁ dữ liệu cũ trong ' + ownName() + ' (có hỏi lại trước khi xoá).'),
      h('div', { style: 'margin:6px 0' }, 'Đối chiếu: ', sel),
      ta, info), acts);
  }

  function toast(msg) {
    const t = h('div', { style: 'position:fixed;right:16px;bottom:16px;z-index:2147483601;background:#2e7d32;color:#fff;padding:8px 12px;border-radius:6px;font:bold 13px Arial;box-shadow:0 2px 8px rgba(0,0,0,.3)' }, msg);
    document.body.appendChild(t); setTimeout(() => t.remove(), 5000);
  }

  function dumpIds() {
    try { needKsk(); } catch (e) { alert(e.message); return; }
    const near = (el) => {
      if (el.id) { const l = KD.querySelector('label[for="' + el.id + '"]'); if (l) return norm(l.textContent); }
      let p = el.previousElementSibling, k = 0;
      while (p && k++ < 3) { const t = norm(p.textContent); if (t && t.length < 50) return t; p = p.previousElementSibling; }
      const td = el.closest('td'); if (td && td.previousElementSibling) { const t = norm(td.previousElementSibling.textContent); if (t.length < 50) return t; }
      const par = el.parentElement; if (par) { const t = norm([...par.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(' ')); if (t && t.length < 50) return t; }
      return '';
    };
    const lines = [...KD.querySelectorAll(FIELD)].filter((el) => !el.closest('#xekBar, #xekModal'))
      .map((el) => (el.id || '(không ID:' + (el.name || el.className || el.tagName) + ')') + ' | ' + near(el) + ' | ' + (valOf(el) || ''));
    const txt = 'Dò ID phiếu KSK – ' + lines.length + ' ô (ID | nhãn | giá trị)\n' + lines.join('\n');
    console.log(txt);
    const ta = h('textarea', { style: 'width:100%;height:55vh;font:11px monospace' }); ta.value = txt;
    modal('🔎 Dò ID – ' + lines.length + ' ô trên phiếu', h('div', {}, h('div', {}, 'Bấm "Copy" rồi gửi nội dung này để gắn đúng ID cho từng cột.'), ta), [
      ['Đóng', (close) => close()],
      ['Copy', () => { ta.select(); try { navigator.clipboard.writeText(txt); toast('Đã copy'); } catch (_) { document.execCommand('copy'); } }, true],
    ]);
  }

  async function scanFile() {
    try {
      const fh = await ownFile(false);
      const { wb, ws, colOf, isNew } = await ownBook(fh);
      if (isNew) { alert('File ' + fh.name + ' chưa có dữ liệu để kiểm tra'); return; }
      const rows = [];
      const stop = reportStart(ws) || ws.rowCount + 1;
      for (let r = 2; r < stop; r++) {
        const row = ws.getRow(r), rec = {};
        OWN_COLS.forEach(([t], i) => { rec[t] = colOf[i] ? cellText(row.getCell(colOf[i])) : null; });
        if (!digits(rec['CCCD']) && !norm(rec['Họ và tên'])) continue;
        rows.push({ r, rec, issues: validateRec(rec) });
      }
      const idKey = (s) => digits(s).replace(/^0+/, '');
      const byId = new Map(), byName = new Map();
      const push = (m, k, x) => { if (!m.has(k)) m.set(k, []); m.get(k).push(x); };
      for (const x of rows) { const k = idKey(x.rec['CCCD']); if (k.length >= 8) push(byId, k, x); const nk = nameKey(x.rec['Họ và tên']); if (nk) push(byName, nk, x); }
      for (const grp of byId.values()) if (grp.length > 1) grp.forEach((x) => x.issues.push({ lv: 'err', f: 'CCCD', msg: 'Trùng CCCD với dòng ' + grp.filter((y) => y !== x).map((y) => y.r).join(', '), also: [] }));
      for (const grp of byName.values()) if (grp.length > 1) grp.forEach((x) => {
        const others = grp.filter((y) => y !== x);
        const dupSame = others.filter((y) => dobEq(y.rec['Ngày sinh'], x.rec['Ngày sinh']) && (!idKey(y.rec['CCCD']) || !idKey(x.rec['CCCD'])));
        if (dupSame.length) x.issues.push({ lv: 'warn', f: 'Họ và tên', msg: 'Nghi cùng một người với dòng ' + dupSame.map((y) => y.r).join(', ') + ' (cùng họ tên + ngày sinh, thiếu CCCD)', also: [] });
        const rest = others.filter((y) => !dupSame.includes(y));
        if (rest.length) x.issues.push({ lv: 'info', f: 'Họ và tên', msg: 'Trùng tên với dòng ' + rest.map((y) => y.r).join(', ') + ' (khác CCCD / ngày sinh)', also: [] });
      });
      const flagged = rows.filter((x) => x.issues.some((i) => i.lv !== 'info'));
      const nErr = rows.reduce((s, x) => s + x.issues.filter((i) => i.lv === 'err').length, 0);
      const nWarn = rows.reduce((s, x) => s + x.issues.filter((i) => i.lv === 'warn').length, 0);
      const nInfo = rows.reduce((s, x) => s + x.issues.filter((i) => i.lv === 'info').length, 0);
      const td = 'border:1px solid #ccc;padding:2px 4px;vertical-align:top';
      const lvTxt = { err: '✖ Lỗi', warn: '⚠ Cảnh báo', info: 'ℹ' }, lvCol = { err: '#c62828', warn: '#e65100', info: '#6a1b9a' };
      const flat = [];
      rows.forEach((x) => x.issues.forEach((i) => flat.push({ r: x.r, name: x.rec['Họ và tên'] || '', ...i })));
      flat.sort((a, b) => ({ err: 0, warn: 1, info: 2 }[a.lv] - { err: 0, warn: 1, info: 2 }[b.lv]) || a.r - b.r);
      const table = h('table', { style: 'border-collapse:collapse;width:100%;margin-top:8px' },
        h('tr', {}, ...['Dòng', 'Họ và tên', 'Mức', 'Cột', 'Vấn đề'].map((t) => h('th', { style: td + ';background:#f1f8e9;text-align:left' }, t))),
        ...flat.map((x) => h('tr', {}, h('td', { style: td }, String(x.r)), h('td', { style: td }, x.name), h('td', { style: td + ';color:' + lvCol[x.lv] + ';font-weight:bold' }, lvTxt[x.lv]), h('td', { style: td }, x.f), h('td', { style: td }, x.msg))));
      const tsv = 'Dòng\tHọ và tên\tMức\tCột\tVấn đề\n' + flat.map((x) => [x.r, x.name, lvTxt[x.lv], x.f, x.msg].join('\t')).join('\n');
      modal('🧪 Kiểm tra file – ' + rows.length + ' người: ' + nErr + ' lỗi, ' + nWarn + ' cảnh báo' + (nInfo ? ', ' + nInfo + ' ghi chú' : ''),
        h('div', {}, h('div', {}, 'File ', h('b', {}, fh.name), ' – sheet "' + ws.name + '" • ' + flagged.length + '/' + rows.length + ' người có vấn đề'),
          flat.length ? table : h('div', { style: 'color:#2e7d32;font-weight:bold;margin-top:8px' }, '✔ Không thấy số liệu vô lý – có thể nộp')), [
          ['Đóng', (close) => close()],
          ['Copy báo cáo', () => { try { PW.navigator.clipboard.writeText(tsv); toast('Đã copy – dán vào Excel được'); } catch (_) { prompt('Copy:', tsv); } }],
          ['Tô vàng dòng có vấn đề trong file', async (close) => {
            try {
              for (const x of rows) {
                const row = ws.getRow(x.r);
                paintRow(row, colOf, badMap(x.issues), x.issues.some((i) => i.lv !== 'info'));
                row.commit();
              }
              await saveBook(fh, wb);
              close(); toast('✔ Đã tô vàng ' + flagged.length + ' dòng trong ' + fh.name);
            } catch (e) { alert('Không ghi được file ' + fh.name + ': ' + e.message + '\n\nNếu file đang mở trong Excel, hãy đóng Excel rồi thử lại.'); }
          }, true],
        ]);
    } catch (e) {
      if (e && e.name === 'AbortError') return;
      say('Lỗi: ' + e.message); alert('Kiểm tra file: ' + e.message);
    }
  }

  function usedIds() {
    const s = new Set();
    COLS.forEach((c) => String(c.src).replace(/#(\w+)/g, (_, id) => s.add(id)));
    NOIKHOA.forEach(([, id]) => s.add(id));
    ['txtHUYETAP2', 'txtKHONGKINH_MATPHAI', 'txtKHONGKINH_MATTRAI', 'txtCOKINH_MATPHAI', 'txtCOKINH_MATTRAI', 'txtGIOITINH', 'txtNGAYVAOKSK', 'txtNOILAMVIEC', 'txtURE', 'txtCDHA', 'btn_Close'].forEach((id) => s.add(id));
    return [...s];
  }
  function healthCheck() {
    let phieu = true;
    try { needKsk(); } catch (_) { phieu = false; }
    const rows = [];
    if (phieu) {
      const allIds = [...KD.querySelectorAll('[id]')].map((e) => e.id);
      const core = (id) => id.replace(/^(txt|cbo|lbl|label|btn|chk|rad)_?/i, '').toLowerCase();
      for (const id of usedIds()) {
        const el = elById(id);
        if (el) { rows.push({ id, ok: true, empty: !valOf(el), via: ALIAS[id] && !KD.getElementById(id) ? ALIAS[id] : '' }); continue; }
        const k = core(id);
        const cand = k.length >= 4 ? allIds.filter((x) => { const c = core(x); return c === k || (c.length >= 4 && (c.includes(k) || k.includes(c))); }).slice(0, 4) : [];
        rows.push({ id, ok: false, cand });
      }
      for (const [k, s] of Object.entries(WHO)) if (!s.ids.some((id) => elById(id))) rows.push({ id: s.ids[0], ok: false, cand: [], note: 'Người khám – ' + k });
    }
    const pageChecks = [['#gs_TENBENHNHAN', 'ô tìm tên'], ['#grdDSBenhNhan', 'bảng danh sách bệnh nhân'], ['#toolbarIdbtnKHAC', 'nút Khác'], ['#toolbarIdbtnKSKTREN18TUOI > a', 'mục Nhập KSK trên 18 tuổi']]
      .map(([sel, lb]) => ({ sel, lb, ok: !!findEl(sel) }));
    const miss = rows.filter((x) => !x.ok), withCand = miss.filter((x) => x.cand && x.cand.length === 1);
    const td = 'border:1px solid #ccc;padding:2px 4px';
    const table = h('table', { style: 'border-collapse:collapse;width:100%;margin-top:6px' },
      h('tr', {}, ...['ID', 'Tình trạng', 'Gợi ý thay thế'].map((t) => h('th', { style: td + ';background:#f1f8e9;text-align:left' }, t))),
      ...miss.map((x) => h('tr', {}, h('td', { style: td }, '#' + x.id + (x.note ? ' (' + x.note + ')' : '')), h('td', { style: td + ';color:#c62828' }, '✖ không thấy'), h('td', { style: td }, x.cand && x.cand.length ? x.cand.map((c) => '#' + c).join(', ') : '—'))));
    const body = h('div', {},
      phieu ? h('div', {}, 'Phiếu KSK đang mở: ' + rows.filter((x) => x.ok).length + '/' + rows.length + ' ID đọc được.', miss.length ? '' : h('b', { style: 'color:#2e7d32' }, ' ✔ Đủ cả')) : h('div', { style: 'color:#e65100' }, '⚠ Chưa mở phiếu KSK – mở phiếu của 1 người rồi bấm lại để kiểm tra các ô trên phiếu.'),
      miss.length ? table : '',
      h('div', { style: 'margin-top:8px;font-weight:bold' }, 'Trang danh sách Khám bệnh:'),
      ...pageChecks.map((x) => h('div', { style: 'color:' + (x.ok ? '#2e7d32' : '#e65100') }, (x.ok ? '✔ ' : '✖ ') + x.lb + ' (' + x.sel + ')')));
    const acts = [['Đóng', (close) => close()]];
    if (Object.keys(ALIAS).length) acts.push(['Xoá bảng đổi ID', (close) => { setAlias({}); close(); toast('Đã xoá bảng đổi ID'); }]);
    if (withCand.length) acts.push(['Dùng gợi ý (' + withCand.length + ')', (close) => { const a = Object.assign({}, ALIAS); withCand.forEach((x) => { a[x.id] = x.cand[0]; }); setAlias(a); close(); toast('Đã lưu ' + withCand.length + ' ID thay thế'); }, true]);
    modal('🩺 Kiểm tra ID – ' + (miss.length ? miss.length + ' ID không còn thấy' : 'tất cả ID còn nguyên'), body, acts);
  }

  function bar() {
    if (document.getElementById('xekBar')) return;
    const pos = (() => { try { return JSON.parse(GM_getValue('xek.pos', '')) || null; } catch (_) { return null; } })();
    const selMode = h('select', { style: 'padding:1px 4px;font:11px Arial;border:1px solid #2e7d32;border-radius:3px;background:#fff;color:#1b5e20;font-weight:bold;margin-left:4px', title: 'Chọn cách lấy dữ liệu KSK' },
      h('option', { value: 'api' }, '⚡ Cách mới (API)'),
      h('option', { value: 'old' }, '🖱 Cách cũ (mở phiếu)'));
    selMode.value = getFetchMode();
    selMode.addEventListener('change', () => {
      setFetchMode(selMode.value);
      const lb = selMode.value === 'api' ? '⚡ Cách mới (API nội bộ)' : '🖱 Cách cũ (mở phiếu)';
      status('⚙ Đã chuyển sang ' + lb, '#1565c0');
      toast('⚙ ' + lb);
    });

    const MIN_KEY = 'xek.minimized';
    let isMin = !!GM_getValue(MIN_KEY, false);
    const tglBtn = h('span', { style: 'cursor:pointer;padding:0 6px;margin-left:8px;font-weight:bold;color:#1b5e20;border:1px solid #81c784;border-radius:3px;background:#e8f5e9;font-size:11px;line-height:1.4', title: 'Thu nhỏ / mở rộng panel' }, isMin ? '▸' : '▾');
    const head = h('div', { style: 'cursor:move;font-weight:bold;color:#2e7d32;user-select:none;display:flex;align-items:center;justify-content:space-between;gap:6px', title: 'Kéo để di chuyển' },
      h('span', {}, '⠿ Xuất Excel KSK 0.9.1 ', h('span', { id: 'xekStat', style: 'font-weight:normal;font-size:11px' }, '')),
      tglBtn);
    const bodyWrap = h('div', { style: isMin ? 'display:none' : '' },
      (() => { let st = ['Sẵn sàng', '#333']; try { st = JSON.parse(GM_getValue('xek.status', '')) || st; } catch (_) {} return h('div', { id: 'xekMsg', style: 'font-size:11px;max-width:360px;margin:2px 0;color:' + st[1] }, st[0]); })(),
      (() => {
        const inp = h('input', { type: 'text', placeholder: DEFAULT_NAME, title: 'Tên file kết quả trong thư mục đã chọn. Để trống = ' + DEFAULT_NAME + '.xlsx', style: 'width:120px;padding:1px 4px;font:12px Arial;border:1px solid #9e9e9e;border-radius:3px' });
        inp.value = cleanName(GM_getValue(NAME_KEY, ''));
        const save = () => { const c = cleanName(inp.value); GM_setValue(NAME_KEY, c); inp.value = c; status('📁 File kết quả: ' + ownName(), '#1565c0'); toast('📁 File kết quả: ' + ownName()); };
        inp.addEventListener('change', save);
        ['keydown', 'keypress', 'keyup'].forEach((t) => inp.addEventListener(t, (e) => { e.stopPropagation(); if (t === 'keydown' && e.key === 'Enter') inp.blur(); }));
        return h('div', { style: 'font-size:11px;margin:2px 0;display:flex;align-items:center;flex-wrap:wrap;gap:2px' }, '📁 ', inp, '.xlsx', selMode);
      })(),
      h('button', { type: 'button', style: btnCss, onclick: openKsk, title: 'Khác → Nhập KSK trên 18 tuổi → phiếu tải xong tự ghi vào file kết quả' }, '📝 Mở phiếu KSK → File riêng'),
      (() => { const cb = h('input', { type: 'checkbox' }); cb.checked = autoPasteOn(); cb.addEventListener('change', () => { GM_setValue('xek.autoPaste', cb.checked); lastClip = null; toast('Tự dán tên: ' + (cb.checked ? 'BẬT' : 'TẮT')); });
        return h('label', { style: 'font-size:11px;cursor:pointer;margin-left:4px', title: 'Copy tên trong Excel rồi quay lại trình duyệt → tự dán vào ô tìm tên' }, cb, ' Tự dán'); })(),
      h('br'),
      h('button', { type: 'button', style: btnCss, onclick: () => exportOwn(false), title: 'Ghi vào file kết quả (API nếu chọn Cách mới & chưa mở phiếu). Chuột phải: chọn lại thư mục' }, '🆕 File riêng'),
      h('button', { type: 'button', id: 'xekBatchBtn', style: btnCss, onclick: openBatchModal, title: 'Chạy danh sách theo chế độ đã chọn (API hoặc Cách cũ)' }, '📑 Chạy danh sách'),
      h('br'),
      h('button', { type: 'button', style: btnCss, onclick: scanFile, title: 'Quét toàn bộ file kết quả trước khi nộp' }, '🧪 Kiểm tra file'),
      h('button', { type: 'button', style: btnCss, onclick: healthCheck, title: 'HIS đổi giao diện? Báo ID ô nào không còn đọc được' }, '🩺 Kiểm tra ID'),
      h('button', { type: 'button', style: btnCss, onclick: dumpIds, title: 'Liệt kê ID các ô trên phiếu' }, '🔎 Dò ID'));
    const applyMin = (m) => {
      isMin = m;
      bodyWrap.style.display = isMin ? 'none' : '';
      tglBtn.textContent = isMin ? '▸' : '▾';
      GM_setValue(MIN_KEY, isMin);
    };
    tglBtn.addEventListener('mousedown', (e) => e.stopPropagation());
    tglBtn.addEventListener('click', (e) => { e.stopPropagation(); applyMin(!isMin); });
    const el = h('div', { id: 'xekBar', style: 'position:fixed;z-index:2147483500;background:rgba(255,255,255,.96);border:1px solid #2e7d32;border-radius:6px;padding:4px 6px;box-shadow:0 2px 8px rgba(0,0,0,.3);font:12px Arial;' + (pos ? 'left:' + pos.x + 'px;top:' + pos.y + 'px' : 'right:16px;top:80px') }, head, bodyWrap);
    const ownBtn = [...el.querySelectorAll('button')].find((b) => b.textContent === '🆕 File riêng');
    ownBtn.addEventListener('contextmenu', (e) => { e.preventDefault(); exportOwn(true); });
    head.addEventListener('mousedown', (e) => {
      if (e.target === tglBtn) return;
      const r = el.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
      const mv = (ev) => { el.style.left = Math.max(0, ev.clientX - dx) + 'px'; el.style.top = Math.max(0, ev.clientY - dy) + 'px'; el.style.right = 'auto'; };
      const up = () => { document.removeEventListener('mousemove', mv); document.removeEventListener('mouseup', up); const r2 = el.getBoundingClientRect(); GM_setValue('xek.pos', JSON.stringify({ x: Math.round(r2.left), y: Math.round(r2.top) })); };
      document.addEventListener('mousemove', mv); document.addEventListener('mouseup', up); e.preventDefault();
    });
    document.body.appendChild(el);
  }

  /* ===== MẬT KHẨU THEO NGÀY ===== */
  const PASS_SHA256 = 'de863771537d9bbccadb3e24357c0947a8e1a36c708acefc72af7911136d5370';
  const UNLOCK_GM = 'xek.unlockDay', UNLOCK_LS = 'xek_unlock_day_v1';
  let UNLOCKED = false, lockChecking = false, lockChecked = false, lockDay = '';
  const serverNow = async () => Date.now();
  const vnDay = (ms) => new Date(ms + 7 * 3600000).toISOString().slice(0, 10);
  const lsGetDay = () => { try { return PW.localStorage.getItem(UNLOCK_LS) || ''; } catch (_) { return ''; } };
  const lsSetDay = (d) => { try { PW.localStorage.setItem(UNLOCK_LS, d); } catch (_) {} };
  async function sha256Hex(txt) { const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(txt)); return [...new Uint8Array(buf)].map((x) => x.toString(16).padStart(2, '0')).join(''); }
  async function checkLock() {
    if (UNLOCKED || lockChecking || lockChecked) return;
    lockChecking = true; lockChecked = true;
    try {
      lockDay = vnDay(await serverNow());
      if (GM_getValue(UNLOCK_GM, '') === lockDay || lsGetDay() === lockDay) { UNLOCKED = true; GM_setValue(UNLOCK_GM, lockDay); lsSetDay(lockDay); say('Đã mở khoá cho ngày ' + lockDay); }
      else lockBar();
    } finally { lockChecking = false; }
  }
  function lockBar() {
    if (document.getElementById('xekLock') || !document.body) return;
    const pos = (() => { try { return JSON.parse(GM_getValue('xek.pos', '')) || null; } catch (_) { return null; } })();
    const inp = h('input', { type: 'password', placeholder: 'Mật khẩu', style: 'width:150px;padding:2px 6px;margin-right:4px' });
    const err = h('div', { style: 'color:#c62828;font-size:11px;min-height:14px' }, '');
    const go = async () => {
      if ((await sha256Hex(inp.value.trim())) !== PASS_SHA256) { err.textContent = 'Sai mật khẩu'; inp.value = ''; inp.focus(); return; }
      const d = vnDay(await serverNow()); GM_setValue(UNLOCK_GM, d); lsSetDay(d); UNLOCKED = true;
      const lb = document.getElementById('xekLock'); if (lb) lb.remove();
      say('Mở khoá đến hết ngày ' + d); tick();
    };
    inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') go(); });
    document.body.appendChild(h('div', { id: 'xekLock', style: 'position:fixed;z-index:2147483500;background:rgba(255,255,255,.97);border:1px solid #c62828;border-radius:6px;padding:6px 8px;box-shadow:0 2px 8px rgba(0,0,0,.3);font:12px Arial;' + (pos ? 'left:' + pos.x + 'px;top:' + pos.y + 'px' : 'right:16px;top:80px') },
      h('div', { style: 'font-weight:bold;color:#c62828;margin-bottom:4px' }, '⠿ Xuất Excel KSK 🔒 – nhập mật khẩu hôm nay'),
      inp, h('button', { type: 'button', style: btnCss, onclick: go }, 'Mở khoá'), err));
  }

  const tick = () => {
    if (!document.body) return;
    if (!UNLOCKED) { checkLock(); return; }
    if (!document.getElementById('xekBar')) bar();
    if (GM_getValue(AUTO_KEY, '')) autoAfterOpen();
    if (!bResumed && !bRunning && document.getElementById('xekBatchBtn')) {
      bResumed = true;
      const b = bLoad(); if (b && b.on) setTimeout(resumeBatch, 3000);
    }
    const st = document.getElementById('xekStat');
    if (st) { const on = !!findKskDoc(); st.textContent = on ? '● phiếu KSK đang mở' : '○ chưa mở phiếu KSK'; st.style.color = on ? '#2e7d32' : '#9e9e9e'; }
  };
  say('Sẵn sàng (bản 0.9.1) – chế độ: ' + getFetchMode());
  tick();
  setInterval(tick, 1000);
})();
