// ==UserScript==
// @name         BVĐK Lạng Giang
// @namespace    https://bvbacgiang.vncare.vn/
// @version      1.5.9
// @description  BVĐK Lạng Giang – VNPT HIS: nhập viện nội trú 3 bước (Phiếu Khám → Bệnh Án → Điều trị) theo mẫu bệnh, Báo Cáo Trực Ngoài Giờ (lấy số BN hiện có các khoa từ HIS), xuất PowerPoint giao ban, đồng bộ nhiều máy qua Google Sheet.
// @match        https://bvbacgiang.vncare.vn/vnpthis/main/manager.jsp*
// @match        https://bvbacgiang.vncare.vn/vnpthis/*
// @run-at       document-idle
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_xmlhttpRequest
// @grant        unsafeWindow
// @connect      script.google.com
// @connect      script.googleusercontent.com
// @connect      onehealth2.vncare.vn
// @require      https://cdn.jsdelivr.net/npm/pptxgenjs@3.12.0/dist/pptxgen.bundle.js
// @require      https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js
// @require      https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js
// @updateURL    https://raw.githubusercontent.com/anhdungbvlg-dot/ANHDUNG/main/Mau-Kham-Benh.user.js
// @downloadURL  https://raw.githubusercontent.com/anhdungbvlg-dot/ANHDUNG/main/Mau-Kham-Benh.user.js
// ==/UserScript==

(function () {
  'use strict';
  if (window.top !== window.self) return;

  const SCRIPT_NAME = 'BVĐK Lạng Giang';
  const SCRIPT_VER = '1.5.9';
  const ORIGIN_BASE = location.origin + '/vnpthis/main/manager.jsp';

  const URL_FULL = location.href;
  const IS_NGOAITRU = /func=\.\.\/ngoaitru\/NGT02K001_KB_MHC_vs2/i.test(URL_FULL);
  const IS_SELDEPT  = /func=\.\.\/admin\/SelDept/i.test(URL_FULL);
  const IS_FRMMAIN  = /func=\.\.\/main\/frmMain/i.test(URL_FULL);
  const IS_PHC      = /func=\.\.\/noitru\/NTU01H001_PhongHanhChinh/i.test(URL_FULL);
  const IS_DTNT     = /func=\.\.\/noitru\/NTU02D021_BuongDieuTri/i.test(URL_FULL);
  const IS_NOITRU   = /func=\.\.\/noitru\//i.test(URL_FULL);
  const DTNT_URL    = ORIGIN_BASE + '?func=../noitru/NTU02D021_BuongDieuTri&loaitiepnhan=0';
  const PHC_URL     = ORIGIN_BASE + '?func=../noitru/NTU01H001_PhongHanhChinh&loaitiepnhan=0';
  const KB2_URL     = ORIGIN_BASE + '?func=../ngoaitru/NGT02K001_KB_MHC_vs2';
  const SELDEPT_URL = ORIGIN_BASE + '?func=../admin/SelDept';

  function khoaNameMatches(optText, expected) {
    const a = String(optText || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').replace(/\s+/g, ' ').trim().toLowerCase();
    const b = String(expected || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').replace(/\s+/g, ' ').trim().toLowerCase();
    if (!a || !b) return false;
    return a === b || a.startsWith(b + ' ') || b.startsWith(a + ' ');
  }

  const SD_KHOA_SEL  = '#divSelectcboDEPT_ID';
  const SD_KHOA_TXT  = '#divSelecttxtDEPT_ID';
  const SD_PHONG_SEL = '#divSelectcboSUBDEPT_ID';
  const SD_PHONG_TXT = '#divSelecttxtSUBDEPT_ID';
  const SD_BTN_OK    = '#divSelectbtnOK';
  const N1_PRINT_BTN = '#btnINPHIEU';
  const ORIGIN_DEPT_CODE    = '139535';
  const ORIGIN_SUBDEPT_CODE = '139984';
  const KHOA_CODES = {
    k_hscc:  '139537',
    k_noi:   '139538',
    k_nhi:   '139541',
    k_ngoai: '139539'
  };

  const K_KHOA     = 'nt3n.khoa.v1';
  const K_MAU      = 'nt3n.mau.v1';
  const K_CASES    = 'nt3n.cases.v1';
  const K_ORIGIN   = 'nt3n.origin.v1';
  const K_NAV      = 'nt3n.nav.v1';
  const K_UI       = 'nt3n.ui.v1';
  const K_TEST_CFG = 'nt3n.testcfg.v1';
  const K_REPORT   = 'nt3n.report.v1';
  const K_REPORT_CT = 'nt3n.report.ct.v1';
  const K_MAU_DEL  = 'nt3n.mau.deleted.v1';
  const K_ACCOUNTS = 'nt3n.accounts.v1';
  const K_AUTH     = 'nt3n.auth.v1';
  const K_GS_CFG   = 'nt3n.gsheet.v1';
  const FIXED_GS_URL = 'https://script.google.com/macros/s/AKfycbyXgzngTX3719Jto9ViYhEkakyV1rCSvheKpcbcQv_mjLEZ16R-o44_tPQT1aea2E0B/exec';
  const K_CA_AUTO1 = 'nt3n.ca.autosign1.v1';
  const SS_CA_USER = 'nt3n.ca.user.session';
  const SS_CA_PWD  = 'nt3n.ca.pwd.session';

  const getCaUsername = () => {
    try { return sessionStorage.getItem(SS_CA_USER) || ''; } catch (_) { return ''; }
  };
  const setCaUsername = (u) => {
    try {
      const v = String(u || '').trim();
      if (v) sessionStorage.setItem(SS_CA_USER, v);
      else sessionStorage.removeItem(SS_CA_USER);
    } catch (_) {}
  };
  const getCaPassword = () => {
    try { return sessionStorage.getItem(SS_CA_PWD) || ''; } catch (_) { return ''; }
  };
  const setCaPassword = (pwd) => {
    try {
      if (pwd) sessionStorage.setItem(SS_CA_PWD, String(pwd));
      else sessionStorage.removeItem(SS_CA_PWD);
    } catch (_) {}
  };
  const getAutoSignN1 = () => !!readJSON(K_CA_AUTO1, false);
  const setAutoSignN1 = (v) => writeJSON(K_CA_AUTO1, !!v);

  const getCurrentUser = () => {
    const a = readJSON(K_AUTH, null);
    return (a && a.username) ? String(a.username).trim() : '';
  };
  const getCurrentAccountObj = () => {
    const u = getCurrentUser();
    if (!u) return null;
    const accs = readJSON(K_ACCOUNTS, []);
    return accs.find((a) => String(a.username || '').toLowerCase() === u.toLowerCase()) || null;
  };
  const getCurrentWriteCode = () => {
    const acc = getCurrentAccountObj();
    return (acc && acc.writeCode) ? String(acc.writeCode).trim() : '';
  };
  const setCurrentWriteCode = (code) => {
    const u = getCurrentUser();
    if (!u) return false;
    const accs = readJSON(K_ACCOUNTS, []);
    const idx = accs.findIndex((a) => String(a.username || '').toLowerCase() === u.toLowerCase());
    if (idx < 0) return false;
    accs[idx].writeCode = String(code || '').trim();
    writeJSON(K_ACCOUNTS, accs);
    return true;
  };
  const hasWriteCode = () => !!(getCurrentUser() && getCurrentWriteCode());
  const getGSheetCfg = () => ({ url: FIXED_GS_URL });
  const setGSheetCfg = (patch) => {
    const next = Object.assign(getGSheetCfg(), patch);
    writeJSON(K_GS_CFG, next);
    return next;
  };
  function callGoogleSheetAPI(url, payload) {
    return new Promise((resolve, reject) => {
      if (!url || !/^https:\/\/script\.google\.com\//i.test(url.trim())) {
        reject(new Error('URL Google Apps Script không hợp lệ (phải bắt đầu bằng https://script.google.com/...).'));
        return;
      }
      if (typeof GM_xmlhttpRequest !== 'function') {
        reject(new Error('Thiếu quyền GM_xmlhttpRequest trong Tampermonkey.'));
        return;
      }
      GM_xmlhttpRequest({
        method: 'POST',
        url: url.trim(),
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        data: JSON.stringify(payload),
        timeout: 25000,
        onload: (res) => {
          try {
            const data = JSON.parse(res.responseText || '{}');
            resolve(data);
          } catch (_) {
            reject(new Error('Phản hồi từ Google Sheet không phải JSON hợp lệ (kiểm tra quyền triển khai "Bất kỳ ai").'));
          }
        },
        onerror: () => reject(new Error('Lỗi kết nối mạng tới Google Apps Script.')),
        ontimeout: () => reject(new Error('Hết thời gian chờ Google Apps Script (25 giây).'))
      });
    });
  }
  const getCurrentAuthorLabel = () => getCurrentUser() || 'Khách';
  const getMauAuthor = (m) => (m && m.createdBy && String(m.createdBy).trim()) ? String(m.createdBy).trim() : 'Khách';
  const isGuestMau = (m) => getMauAuthor(m) === 'Khách';
  const canDeleteMau = (m) => {
    const user = getCurrentUser();
    if (!user) return isGuestMau(m);
    return isGuestMau(m) || getMauAuthor(m) === user;
  };
  const canEditMau = (m) => canDeleteMau(m);

  const DEFAULT_TEST_CFG = {
    enabled: false,
    n1MaBN: '',
    n1Ten:  '',
    n2MaBN: '',
    n2Ten:  ''
  };

  const NOI2_DEFAULT_TEXT = 'hiện tại chưa phát hiện bất thường';
  const NOI2_EXTRA_FIELDS = [
    { key: 'n2_tuanHoan',   id: '#txtTUANHOAN',           label: 'Tuần hoàn',              def: 'Tim nhịp đều, T1T2 rõ, nghe không có tiếng tim bệnh lý' },
    { key: 'n2_hoHap',      id: '#txtHOHAP',              label: 'Hô hấp',                 def: 'Phổi rì rào phế nang êm, thông khí tốt,' },
    { key: 'n2_tieuHoa',    id: '#txtTIEUHOA',            label: 'Tiêu hóa',               def: 'Bụng mềm không chướng, gan lách không sờ thấy' },
    { key: 'n2_daVaMoDuoi', id: '#txtDAVAMODUOI',         label: 'Da và mô dưới da',       def: 'Da mềm, không khô, không bong' },
    { key: 'n2_thanTietNieu', id: '#txtTHANTIETNIEUSINHDUC', label: 'Thận - Tiết niệu - Sinh dục', def: 'hố thận 2 bên không sưng nóng' },
    { key: 'n2_thanKinh',   id: '#txtTHANKINH',           label: 'Thần kinh',              def: 'Không liệt thần kinh khu trú, ' },
    { key: 'n2_coXuongKhop',id: '#txtCOSUONGKHOP',        label: 'Cơ - Xương - Khớp',      def: 'Trương lực cơ tốt' },
    { key: 'n2_taiMuiHong', id: '#txtTAIMUIHONG',         label: 'Tai - Mũi - Họng',       def: 'hiện tại chưa phát hiện bất thường' },
    { key: 'n2_rangHamMat', id: '#txtRANGHAMMAT',         label: 'Răng - Hàm - Mặt',       def: 'hiện tại chưa phát hiện bất thường' },
    { key: 'n2_mat',        id: '#txtMAT',                label: 'Mắt',                    def: 'hiện tại chưa phát hiện bất thường' },
    { key: 'n2_ntddKhac',   id: '#txtNTDDKHAC',           label: 'Nội tiết, dinh dưỡng & khác', def: 'hiện tại chưa phát hiện bất thường' },
    { key: 'n2_cls',        id: '#txtXETNGHIEMCLS',       label: 'Xét nghiệm CLS cần làm', def: 'Tổng phân tích tế bào máu, Tổng phân tích nước tiểu, Creatinim, Glucose, GOT, GPT' },
    { key: 'n2_tienLuong',  id: '#txtTIENLUONG',          label: 'Tiên lượng',             def: 'Dè Dặt' },
    { key: 'n2_hdDieuTri',  id: '#txtHDDIEUTRI',          label: 'Hướng điều trị',         def: 'Nội Khoa' }
  ];
  function pickN2Fields(data) {
    const out = {};
    NOI2_EXTRA_FIELDS.forEach((f) => { const v = String((data || {})[f.key] || '').trim(); if (v) out[f.key] = v; });
    return out;
  }
  const getTestCfg = () => Object.assign({}, DEFAULT_TEST_CFG, { enabled: false });
  function mapTargetForNoi2(maBN, hoTen) {
    return { maBN: maBN || '', hoTen: hoTen || '', aliased: false };
  }
  function findCaseForNoi2(selectedMaBN, selectedHoTen, selectedNamSinh) {
    const cases = readJSON(K_CASES, []);
    if (!cases.length) return null;
    const m = String(selectedMaBN || '').trim().toUpperCase();
    const t = stripVN(selectedHoTen || '');
    const y = extractBirthYear(selectedNamSinh);

    if (m && !m.startsWith('TEMP_')) {
      const exact = cases.find((c) => String(c.maBN || '').trim().toUpperCase() === m);
      if (exact) return exact;
    }
    if (t) {
      const byName = cases.filter((c) => stripVN(c.hoTen || '') === t);
      if (byName.length === 1) return byName[0];
      if (byName.length > 1 && y) {
        const byYear = byName.filter((c) => extractBirthYear(c.ngaySinh || c.namSinh) === y);
        if (byYear.length === 1) return byYear[0];
      }
    }
    const localLast = typeof getLastLocalCase === 'function' ? getLastLocalCase() : null;
    if (localLast && (!m || m.startsWith('TEMP_')) && !t) return localLast;
    return null;
  }
  function assertGridPatientMatches(caseRec, stepLabel) {
    const sel = readSelectedPatientFromGrid();
    if (!sel.maBN && !sel.hoTen && !sel.maBA) {
      throw new Error(`[${stepLabel}] Chưa chọn bệnh nhân trên lưới — đã dừng.`);
    }
    const cm = String(caseRec.maBN || '').trim().toUpperCase();
    const sm = String(sel.maBN || '').trim().toUpperCase();
    if (cm && sm && !cm.startsWith('TEMP_') && !sm.startsWith('TEMP_')) {
      if (cm !== sm) {
        throw new Error(`[${stepLabel}] BN đang chọn (${sel.maBN} - ${sel.hoTen}) KHÁC ca dữ liệu (${caseRec.maBN} - ${caseRec.hoTen}) — đã dừng, không điền/ký.`);
      }
      return;
    }
    const cn = stripVN(caseRec.hoTen || ''), sn = stripVN(sel.hoTen || '');
    if (cn && sn && cn === sn) {
      const cy = extractBirthYear(caseRec.ngaySinh || caseRec.namSinh);
      const sy = extractBirthYear(sel.ngaySinh || sel.namSinh);
      if (!cy || !sy || cy === sy) return;
    }
    throw new Error(`[${stepLabel}] Không xác nhận được BN đang chọn (${sel.hoTen || sel.maBN || sel.maBA || '?'}) trùng ca dữ liệu (${caseRec.hoTen || caseRec.maBN || '?'}) — đã dừng.`);
  }

  const readJSON = (k, def) => {
    try { const v = GM_getValue(k, ''); return v ? JSON.parse(v) : def; }
    catch (_) { return def; }
  };
  const writeJSON = (k, v) => GM_setValue(k, JSON.stringify(v));
  const uid = () => 'id_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);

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
    const st = document.getElementById('nt3n-mini-status');
    if (st) st.textContent = msg;
    const lg = document.getElementById('nt3n-log-line');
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
    log('⏳ Script đang chạy — bấm "⛔ Stop" nếu bị kẹt.');
    alert('⏳ Script đang chạy một tác vụ khác.\nChờ chạy xong, hoặc bấm "⛔ Stop" nếu bị kẹt rồi chạy lại.');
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

  let printBlockBackups = [];
  function blockPrintTabs(extraWins = []) {
    restorePrintTabs();
    const wins = [window];
    try { if (typeof unsafeWindow !== 'undefined' && unsafeWindow && !wins.includes(unsafeWindow)) wins.push(unsafeWindow); } catch (_) {}
    (Array.isArray(extraWins) ? extraWins : [extraWins]).forEach((w) => {
      if (w && !wins.includes(w)) wins.push(w);
    });
    wins.forEach((w) => {
      try {
        const origOpen = w.open;
        w.open = function () {
          log('🚫 [Bệnh Án] Đã chặn tự mở tab in sau khi ký số.');
          return null;
        };
        printBlockBackups.push({ win: w, origOpen });
      } catch (_) {}
    });
  }
  function restorePrintTabs() {
    while (printBlockBackups.length) {
      const item = printBlockBackups.pop();
      try { item.win.open = item.origOpen; } catch (_) {}
    }
  }

  function cancelAllWorkflow(showAlert = false) {
    stopFlag = true;
    running = false;
    stopAutoConfirm();
    restorePrintTabs();
    clearNav();
    log('⛔ Đã Stop toàn bộ quá trình!');
    if (showAlert) alert('⛔ Đã Stop toàn bộ quá trình tự động!');
  }

  function readCurrentDeptRoom() {
    const bodyText = (document.body ? document.body.innerText : '') || '';
    const m = /Khoa\s*:\s*([^\n\r-]+?(?:\s*-\s*[^\n\r]+?)?)\s*-\s*Phòng\s*:\s*([^\n\r]+)/i.exec(bodyText);
    if (m) {
      return { khoa: m[1].trim(), phong: m[2].replace(/Nhấn F2.*$/i, '').trim() };
    }
    const nodes = [...document.querySelectorAll('footer, .footer, #footer, span, div')];
    for (const n of nodes) {
      const t = (n.textContent || '').replace(/\s+/g, ' ').trim();
      if (t.length < 180 && /Khoa\s*:/i.test(t) && /Phòng\s*:/i.test(t)) {
        const km = /Khoa\s*:\s*(.+?)\s*-\s*Phòng\s*:\s*(.+)$/i.exec(t);
        if (km) return { khoa: km[1].trim(), phong: km[2].replace(/Nhấn F2.*$/i, '').trim() };
      }
    }
    return { khoa: '', phong: '' };
  }

  function ensureSeedData() {
    let khoas = readJSON(K_KHOA, null);
    if (!Array.isArray(khoas) || !khoas.length) {
      khoas = [
        { id: 'k_hscc',  tenKhoa: 'Khoa Hồi Sức cấp cứu - chống độc', maKhoa: KHOA_CODES.k_hscc },
        { id: 'k_noi',   tenKhoa: 'Khoa Nội', maKhoa: KHOA_CODES.k_noi },
        { id: 'k_nhi',   tenKhoa: 'Khoa Nhi', maKhoa: KHOA_CODES.k_nhi },
        { id: 'k_ngoai', tenKhoa: 'Khoa Truyền Nhiễm', maKhoa: KHOA_CODES.k_ngoai }
      ];
      writeJSON(K_KHOA, khoas);
    } else {
      let changed = false;
      khoas.forEach((k) => {
        if (k.id === 'k_ngoai' || stripVN(k.tenKhoa) === 'khoa ngoai tong hop') {
          if (k.tenKhoa !== 'Khoa Truyền Nhiễm') {
            k.tenKhoa = 'Khoa Truyền Nhiễm';
            changed = true;
          }
        }
        if (KHOA_CODES[k.id] && k.maKhoa !== KHOA_CODES[k.id]) {
          k.maKhoa = KHOA_CODES[k.id];
          changed = true;
        }
      });
      if (changed) writeJSON(K_KHOA, khoas);
    }
    let maus = readJSON(K_MAU, null);
    if (!Array.isArray(maus)) {
      maus = [];
      writeJSON(K_MAU, maus);
    }
  }
  ensureSeedData();

  function findFieldBySelectorsOrLabel(doc, selectors, labelKeywords, tagFilter = 'input, textarea, select', exclude = null) {
    const ok = (el) => el && !(exclude && exclude.has(el));
    for (const sel of selectors) {
      const el = [...doc.querySelectorAll(sel)].find((e) => ok(e) && visible(e));
      if (el) return el;
    }
    for (const sel of selectors) {
      const el = [...doc.querySelectorAll(sel)].find(ok);
      if (el) return el;
    }
    const keys = labelKeywords.map(stripVN);
    const allLabels = [...doc.querySelectorAll('label, td, th, span, div')];
    for (const lb of allLabels) {
      if (lb.children.length > 2) continue;
      const t = stripVN(lb.textContent);
      if (!t || t.length > 60) continue;
      if (!keys.some((k) => t.includes(k))) continue;
      const row = lb.closest('tr, .form-group, .row') || lb.parentElement;
      if (!row) continue;
      const candidates = [...row.querySelectorAll(tagFilter)].filter((e) =>
        e.type !== 'hidden' && !e.readOnly && !e.disabled && ok(e) &&
        (lb.compareDocumentPosition(e) & Node.DOCUMENT_POSITION_FOLLOWING || lb.contains(e)));
      const vis = candidates.find(visible);
      if (vis) return vis;
      if (candidates[0]) return candidates[0];
    }
    return null;
  }

  function matchSelectOption(sel, targetValue, targetTexts = []) {
    if (!sel || sel.tagName !== 'SELECT') return null;
    const realOpts = [...sel.options].filter((o) => {
      const v = String(o.value || '').trim();
      const t = stripVN(o.textContent);
      return !o.disabled && v !== '' && v !== '-1' && t !== '' && !/^-*\s*(chon|tat ca)/.test(t);
    });
    if (!realOpts.length) return null;

    if (targetValue) {
      const tv = String(targetValue).trim().toLowerCase();
      const byVal = realOpts.find((o) => String(o.value).trim().toLowerCase() === tv);
      if (byVal) return byVal;
      const byTextCode = realOpts.find((o) => stripVN(o.textContent).includes(tv));
      if (byTextCode) return byTextCode;
    }

    const wants = (Array.isArray(targetTexts) ? targetTexts : [targetTexts])
      .filter(Boolean).map(stripVN);
    for (const w of wants) {
      let f = realOpts.find((o) => stripVN(o.textContent) === w);
      if (f) return f;
      f = realOpts.find((o) => stripVN(o.textContent).startsWith(w));
      if (f) return f;
      f = realOpts.find((o) => stripVN(o.textContent).includes(w));
      if (f) return f;
      f = realOpts.find((o) => w.includes(stripVN(o.textContent)) && stripVN(o.textContent).length >= 4);
      if (f) return f;
    }
    return null;
  }

  async function pickSelect(doc, selOrFn, targetValue, targetTexts, fallbackFirst = false, timeout = 10000, label = '') {
    const getSel = typeof selOrFn === 'function' ? selOrFn : () => doc.querySelector(selOrFn);
    const sel = await waitUntil(() => {
      const x = getSel();
      if (!x || x.tagName !== 'SELECT') return null;
      const hasReal = [...x.options].some((o) => {
        const v = String(o.value || '').trim(), t = stripVN(o.textContent);
        return !o.disabled && v !== '' && v !== '-1' && t !== '' && !/^-*\s*(chon|tat ca)/.test(t);
      });
      return hasReal ? x : null;
    }, timeout, label || 'ô chọn');

    let opt = matchSelectOption(sel, targetValue, targetTexts);
    if (!opt && fallbackFirst) {
      opt = [...sel.options].find((o) => {
        const v = String(o.value || '').trim(), t = stripVN(o.textContent);
        return !o.disabled && v !== '' && v !== '-1' && t !== '' && !/^-*\s*(chon|tat ca)/.test(t);
      });
    }
    if (!opt) throw new Error(`Không tìm thấy lựa chọn "${targetTexts || targetValue}" trong ${label || sel.id}`);
    if (sel.value !== opt.value) {
      sel.focus();
      setValue(sel, opt.value);
      await sleep(150);
      if (sel.value !== opt.value) setValue(sel, opt.value);
    }
    log(`  ✔ chọn ${label || sel.id}: "${opt.textContent.trim()}"`);
    return opt;
  }

  const KHAM_SPEC = { id: 'dlgKhamifmView', srcMatch: 'NGT02K002_KhamBenhHoiBenh' };
  const PHIEU_KB_SPEC = { id: 'dlgPhieuKBifmView', srcMatch: 'NGT02K005_phieukhambenh' };
  const BENH_AN_SPEC  = { id: 'divDlgBenhAnDetailifmView', srcMatch: 'BAN01NK01_NoiKhoa' };
  const CA_LOGIN_SPEC = { id: 'divCALOGINifmView', srcMatch: 'CA_LOGIN_FORM_KYCAP' };
  const PHIEU_DT_SPEC = { id: 'divDlgPhieuDieuTriifmView', srcMatch: 'NGT02K015_PhieuDT' };

  const frameDoc = (f) => { try { return f ? f.contentDocument : null; } catch (_) { return null; } };
  function snapshotPopupDocs(spec) {
    return findPopups(spec).map(frameDoc).filter(Boolean);
  }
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

  async function handleSmartCASign(contextLabel = 'Ký số CA', prevCaDocs = []) {
    const pwd = getCaPassword();
    if (!pwd) {
      throw new Error(`Chưa nhập Mật khẩu CA (${contextLabel}). Hãy nhập Mật khẩu CA trước khi chạy.`);
    }
    log(`🔐 [${contextLabel}] Đang chờ hộp thoại Smart CA mới...`);
    const caDoc = await waitFreshPopupDoc(
      CA_LOGIN_SPEC,
      'iframe[src*="CA_LOGIN_FORM_KYCAP" i]',
      prevCaDocs,
      (d) => d.querySelector('#password') && d.querySelector('#btnConfirm'),
      20000,
      'hộp thoại Smart CA (ô #password & nút #btnConfirm)'
    );
    const caFrameEl = (caDoc.defaultView && caDoc.defaultView.frameElement) || null;

    await sleep(300);
    const userVal = getCaUsername();
    const userEl = caDoc.querySelector('#username');
    if (userEl && userVal) {
      userEl.focus();
      setValue(userEl, userVal);
      await sleep(150);
    }
    const pwdEl = caDoc.querySelector('#password');
    const btnOk = caDoc.querySelector('#btnConfirm');
    pwdEl.focus();
    setValue(pwdEl, pwd);
    await sleep(200);

    log(`✍ [${contextLabel}] Đã điền ${userVal ? 'Tài khoản & ' : ''}Mật khẩu CA → Bấm "Xác nhận" (#btnConfirm)...`);
    if (typeof btnOk.click === 'function') btnOk.click();
    else clickEl(btnOk);

    await waitUntil(() => {
      if (!caFrameEl || !caFrameEl.isConnected) return true;
      if (!visible(caFrameEl)) return true;
      return frameDoc(caFrameEl) !== caDoc;
    }, 25000, 'đóng hộp thoại Smart CA sau khi ký');
    await sleep(500);
    log(`✔ [${contextLabel}] Đã hoàn tất ký số Smart CA!`);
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

  function findSuggestionExact(el, code) {
    const r = el.getBoundingClientRect();
    const re = new RegExp('^\\s*' + code.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![.\\d])', 'i');
    const near = (n) => {
      const nr = n.getBoundingClientRect();
      return (nr.top >= r.bottom - 6 && nr.top - r.bottom < 400) ||
             (nr.bottom <= r.top + 6 && r.top - nr.bottom < 400);
    };
    for (const sel of ['li', 'tr', 'a, td, div, span']) {
      for (const n of el.ownerDocument.querySelectorAll(sel)) {
        if (n === el || n.contains(el) || !visible(n)) continue;
        const t = (n.textContent || '').trim();
        if (!t || t.length > 300 || !re.test(t)) continue;
        if (near(n)) return n;
      }
    }
    return null;
  }

  async function fillIcdMain(doc, code) {
    const want = String(code || '').trim().toUpperCase();
    if (!want) return;
    const el = await waitUntil(() => doc.querySelector('#txtMACHANDOANRAVIEN'), 10000, '#txtMACHANDOANRAVIEN');
    const nameEl = doc.querySelector('#txtCHANDOANRAVIEN');
    const hidEl = doc.querySelector('#hidICD_RAVIEN');
    const oldCode = el.value, oldName = nameEl ? nameEl.value : '';

    if (oldCode.trim().toUpperCase() === want && (!nameEl || oldName.trim())) {
      log(`  Bệnh chính đã là ${want}, giữ nguyên`);
      return;
    }

    const ok = () => {
      const c = String(el.value || '').trim().toUpperCase();
      const hidOk = hidEl && hidEl.value.trim().toUpperCase() === want;
      const nameOk = nameEl && nameEl.value.trim() && (nameEl.value !== oldName || oldCode.trim().toUpperCase() === want);
      return (c === want || hidOk) && (nameEl ? nameOk : true);
    };

    const methods = [
      ['Enter', async () => pressKey(el, 'Enter', 13)],
      ['↓ + Enter', async () => { pressKey(el, 'ArrowDown', 40); await sleep(250); pressKey(el, 'Enter', 13); }],
      ['Click gợi ý', async (sug) => { clickEl(sug); const a = sug.querySelector('a, td'); if (a) clickEl(a); }]
    ];

    for (let attempt = 1; attempt <= 2; attempt++) {
      for (const [mName, act] of methods) {
        if (attempt > 1 || mName !== 'Enter') { setValue(el, ''); await sleep(250); }
        typeInto(el, want);
        let sug = null;
        try { sug = await waitUntil(() => findSuggestionExact(el, want), 9000, 'gợi ý ICD ' + want); }
        catch (e) { if (stopFlag) throw e; sug = null; }
        if (!sug) { log(`  ⚠ lần ${attempt}: không thấy gợi ý ICD ${want}`); break; }
        await act(sug);
        try { await waitUntil(ok, 3000, 'tên bệnh chính'); }
        catch (e) { if (stopFlag) throw e; continue; }
        el.style.outline = '2px solid #ff9800';
        if (nameEl) nameEl.style.outline = '2px solid #ff9800';
        log(`  ✔ Bệnh chính: ${el.value} - ${nameEl ? nameEl.value : ''}`);
        return;
      }
    }
    el.style.outline = '3px solid #d50000';
    throw new Error(`Không nhập được mã bệnh chính ${want} – kiểm tra lại mã ICD`);
  }

  async function fillIcdSecondary(doc, rawCodes) {
    const codes = String(rawCodes || '').split(/[,;\s]+/).map((s) => s.trim().toUpperCase()).filter(Boolean);
    if (!codes.length) return;
    const el = await waitUntil(() => doc.querySelector('#txtMACHANDOANRAVIEN_KEMTHEO'), 8000, '#txtMACHANDOANRAVIEN_KEMTHEO');
    const listText = () => {
      const l = doc.querySelector('#txtCHANDOANRAVIEN_KEMTHEO, #txtCHANDOANRAVIEN_KHAC');
      return l ? String(l.value || l.textContent || '').toUpperCase() : '';
    };
    for (const code of codes) {
      if (stopFlag) throw new Error('Đã dừng');
      if (listText().includes(code)) { log(`  Bệnh phụ ${code} đã có`); continue; }
      const got = () => el.value.trim().toUpperCase() !== code || listText().includes(code);
      let done = false;
      const methods = [
        async () => pressKey(el, 'Enter', 13),
        async () => { pressKey(el, 'ArrowDown', 40); await sleep(250); pressKey(el, 'Enter', 13); },
        async (sug) => { clickEl(sug); const a = sug.querySelector('a, td'); if (a) clickEl(a); }
      ];
      for (let k = 0; k < 2 && !done; k++) {
        for (const act of methods) {
          setValue(el, ''); await sleep(200);
          typeInto(el, code);
          let sug = null;
          try { sug = await waitUntil(() => findSuggestionExact(el, code), 7000, 'gợi ý ' + code); }
          catch (e) { if (stopFlag) throw e; sug = null; }
          if (!sug) break;
          await act(sug);
          try { await waitUntil(got, 2500, 'nhận ' + code); done = true; log(`  ✔ Bệnh phụ: ${code}`); break; }
          catch (e) { if (stopFlag) throw e; }
        }
      }
      if (!done) { setValue(el, ''); log(`  ⚠ Bỏ qua bệnh phụ lỗi: ${code}`); }
      await sleep(300);
    }
  }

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

  function validateBeforeRun(formData, ageYears) {
    const isNum = (v) => /^\d+(\.\d+)?$/.test(String(v || '').trim());
    const reqNum = [
      ['Mạch', formData.mach, 20, 260],
      ['Nhịp thở', formData.nhipTho, 5, 100],
      ['SpO2', formData.spo2, 40, 100],
      ['Nhiệt độ', formData.nhietDo, 33, 43],
      ['Cân nặng', formData.canNang, 0.5, 300],
    ];
    for (const [label, raw, min, max] of reqNum) {
      const v = String(raw || '').trim().replace(',', '.');
      if (!v) return { ok: false, msg: `Bắt buộc phải có "${label}" trước khi chạy!` };
      if (!isNum(v) || Number(v) < min || Number(v) > max) {
        return { ok: false, msg: `"${label}" không hợp lệ (cần số từ ${min} đến ${max}).` };
      }
    }

    if (!String(formData.chanDoanBanDau || '').trim()) return { ok: false, msg: 'Chưa nhập "Chẩn đoán ban đầu".' };
    if (!String(formData.icdChinh || '').trim()) return { ok: false, msg: 'Chưa nhập mã "Bệnh chính (ICD)".' };
    if (!String(formData.lyDoVaoVien || '').trim()) return { ok: false, msg: 'Chưa nhập "Lý do vào viện".' };
    if (!String(formData.quaTrinhBenhLy || '').trim()) return { ok: false, msg: 'Chưa nhập "Quá trình bệnh lý".' };

    const hh = String(formData.haHigh || '').trim();
    const hl = String(formData.haLow || '').trim();
    const hasHH = hh !== '', hasHL = hl !== '';

    if (hasHH !== hasHL) {
      return { ok: false, msg: 'Huyết áp phải nhập đủ cả Tâm thu (trên) và Tâm trương (dưới), hoặc để trống cả hai (nếu tuổi cho phép).' };
    }
    if (hasHH && hasHL) {
      if (!isNum(hh) || !isNum(hl)) return { ok: false, msg: 'Huyết áp phải là số.' };
      if (Number(hh) < 40 || Number(hh) > 300 || Number(hl) < 20 || Number(hl) > 200) {
        return { ok: false, msg: 'Huyết áp ngoài khoảng hợp lý (Trên 40–300, Dưới 20–200).' };
      }
      if (Number(hh) <= Number(hl)) return { ok: false, msg: 'Huyết áp trên phải lớn hơn huyết áp dưới.' };
      return { ok: true };
    }

    if (ageYears === null) {
      return { ok: false, msg: 'Chưa xác định được tuổi bệnh nhân để kiểm tra quy tắc Huyết áp. Hãy bấm "Đọc lại BN" hoặc nhập Tuổi ở thanh trên.' };
    }
    if (ageYears < 15) {
      return { ok: true, note: 'BN < 15 tuổi: cho phép bỏ qua Huyết áp.' };
    }
    if (ageYears >= 15 && ageYears <= 18) {
      const go = window.confirm(
        `⚠ CẢNH BÁO HUYẾT ÁP (BN ${Math.floor(ageYears)} tuổi, nhóm 15–18 tuổi):\n` +
        `Bạn chưa nhập Huyết áp.\n\n• Bấm OK để BỎ QUA huyết áp và tiếp tục chạy.\n• Bấm Hủy (Cancel) để quay lại nhập Huyết áp.`
      );
      if (!go) return { ok: false, msg: 'Đã hủy để bổ sung Huyết áp.' };
      return { ok: true, note: 'BN 15–18 tuổi: bác sĩ xác nhận bỏ qua Huyết áp.' };
    }
    return { ok: false, msg: `Bệnh nhân ${Math.floor(ageYears)} tuổi (> 18 tuổi): BẮT BUỘC phải nhập Huyết áp!` };
  }

  async function runNoi1Workflow(khoaObj, formData, patientHint) {
    if (running) { notifyBusy(); return; }
    running = true;
    stopFlag = false;

    const curOrigin = readCurrentDeptRoom();
    if (curOrigin.khoa && curOrigin.phong) {
      writeJSON(K_ORIGIN, { khoa: curOrigin.khoa, phong: curOrigin.phong, url: location.href, savedAt: Date.now() });
      log(`Đã ghi nhận phòng xuất phát: ${curOrigin.khoa} - ${curOrigin.phong}`);
    } else {
      log('⚠ Không đọc được tên phòng ở thanh đáy HIS (vẫn tiếp tục chạy Phiếu Khám)');
    }

    startAutoConfirm();
    try {
      let prevDoc = null, prevMa = '';
      try {
        const old = findPopups(KHAM_SPEC).pop();
        if (old && old.contentDocument) {
          prevDoc = old.contentDocument;
          prevMa = ((prevDoc.querySelector('#txtMABENHNHAN') || {}).value || '').trim();
        }
      } catch (_) {}

      let khamFrame = findPopup(KHAM_SPEC);
      if (!khamFrame) {
        const btnExam = await waitUntil(() => qs('#toolbarIdbtnExam'), 10000, 'nút Khám bệnh (#toolbarIdbtnExam)');
        log('▶ Bấm mở popup Khám hỏi bệnh...');
        clickEl(btnExam);
        khamFrame = await waitUntil(() => findPopup(KHAM_SPEC), 15000, 'popup Khám hỏi bệnh (NGT02K002)');
      } else {
        log('▶ Popup Khám hỏi bệnh đang mở sẵn');
      }

      const tWait = Date.now();
      const khamDoc = await waitUntil(() => {
        const f = findPopup(KHAM_SPEC) || khamFrame;
        const d = f && f.contentDocument;
        if (!d || d.readyState !== 'complete' || !d.body) return null;
        const ma = ((d.querySelector('#txtMABENHNHAN') || {}).value || '').trim();
        if (!ma) return null;
        if (d !== prevDoc || ma !== prevMa || Date.now() - tWait > 5000) {
          if (d.querySelector('#txtCHANDOANBANDAU') || d.querySelector('#btnXutri')) return d;
        }
        return null;
      }, 20000, 'nội dung popup Khám hỏi bệnh');

      await sleep(450);

      const realMaBN = ((khamDoc.querySelector('#txtMABENHNHAN') || {}).value || patientHint.maBN || '').trim();
      const realHoTen = ((khamDoc.querySelector('#txtTENBENHNHAN, #txtHOTEN') || {}).value || patientHint.hoTen || '').trim();
      const realNgaySinh = ((khamDoc.querySelector('#txtNGAYSINH') || {}).value || patientHint.ngaySinh || '').trim();
      const realTuoi = ((khamDoc.querySelector('#txtTUOI') || {}).value || patientHint.tuoi || '').trim();
      log(`Đang xử lý BN: ${realMaBN} - ${realHoTen} (${realTuoi})`);
      const lblText = (sel) => { const n = qs(sel); return n ? String(n.textContent || n.value || '').replace(/\s+/g, ' ').trim() : ''; };
      const realGioiTinh = lblText('#lblMSG_GIOITINH');
      const realDiaChi = lblText('#lblMSG_DIACHI');

      const fillPairs = [
        ['#txtKHAMBENH_TOANTHAN', formData.khamToanThan],
        ['#txtKHAMBENH_BOPHAN', formData.khamBoPhan],
        ['#txtCHANDOANBANDAU', formData.chanDoanBanDau],
        ['#txtKHAMBENH_MACH', formData.mach],
        ['#txtKHAMBENH_NHIETDO', formData.nhietDo],
        ['#txtKHAMBENH_NHIPTHO', formData.nhipTho],
        ['#txtKHAMBENH_SPO2', formData.spo2],
        ['#txtKHAMBENH_CANNANG', formData.canNang],
      ];
      if (String(formData.haHigh || '').trim() && String(formData.haLow || '').trim()) {
        fillPairs.push(['#txtKHAMBENH_HUYETAP_HIGH', formData.haHigh]);
        fillPairs.push(['#txtKHAMBENH_HUYETAP_LOW', formData.haLow]);
      }

      for (const [sel, val] of fillPairs) {
        if (stopFlag) throw new Error('Đã dừng');
        const el = khamDoc.querySelector(sel);
        if (!el) { log(`  ⚠ Không thấy ô ${sel}`); continue; }
        el.focus();
        setValue(el, String(val).replace(',', '.'));
        el.style.outline = '2px solid #ff9800';
      }

      await fillIcdMain(khamDoc, formData.icdChinh);
      if (String(formData.icdPhu || '').trim()) {
        await fillIcdSecondary(khamDoc, formData.icdPhu);
      }
      const fieldText = (sel) => { const n = khamDoc.querySelector(sel); return n ? String(n.value || n.textContent || '').trim() : ''; };
      const dxChinhTen = fieldText('#txtCHANDOANRAVIEN'), dxChinhMa = fieldText('#txtMACHANDOANRAVIEN');
      const dxKemTheo = fieldText('#txtCHANDOANRAVIEN_KEMTHEO') || fieldText('#txtCHANDOANRAVIEN_KHAC');

      await sleep(600);
      for (const [sel, val] of fillPairs) {
        const el = khamDoc.querySelector(sel);
        const want = String(val).replace(',', '.');
        if (el && el.value !== want) {
          log(`  ↻ ${sel} bị HIS đổi thành "${el.value}", điền lại`);
          setValue(el, want);
        }
      }

      const tabHB = await waitUntil(() => khamDoc.querySelector('#liHoiBenh > a') || byText(['hỏi bệnh'], khamDoc, 'a, li'), 8000, 'tab Hỏi bệnh');
      clickEl(tabHB);
      await sleep(300);

      const elLyDo = await waitUntil(() => khamDoc.querySelector('#txtLYDOVAOVIEN'), 8000, '#txtLYDOVAOVIEN');
      setValue(elLyDo, formData.lyDoVaoVien);
      elLyDo.style.outline = '2px solid #ff9800';

      const elQT = await waitUntil(() => khamDoc.querySelector('#txtQUATRINHBENHLY'), 8000, '#txtQUATRINHBENHLY');
      setValue(elQT, formData.quaTrinhBenhLy);
      elQT.style.outline = '2px solid #ff9800';

      if (String(formData.tienSuBanThan || '').trim()) {
        const elTSBT = findFieldBySelectorsOrLabel(
          khamDoc,
          ['#txtTIENSUBENH_BANTHAN', '#txtTIENSUBANTHAN', '#txtTIENSU_BANTHAN', '#txtTIENSUBENHBANTHAN', 'textarea[id*="BANTHAN" i]'],
          ['bản thân', '+bản thân'],
          'textarea, input'
        );
        if (elTSBT) {
          setValue(elTSBT, formData.tienSuBanThan);
          elTSBT.style.outline = '2px solid #ff9800';
          log('  ✔ Đã điền Tiền sử bản thân (' + (elTSBT.id || 'theo nhãn') + ')');
        } else {
          log('  ⚠ Không thấy ô Tiền sử bản thân trong tab Hỏi bệnh');
        }
      }

      if (String(formData.tienSuGiaDinh || '').trim()) {
        const elTSGD = findFieldBySelectorsOrLabel(
          khamDoc,
          ['#txtTIENSUBENH_GIADINH', '#txtTIENSUGIADINH', '#txtTIENSU_GIADINH', '#txtTIENSUBENHGIADINH', 'textarea[id*="GIADINH" i]'],
          ['gia đình', '+gia đình'],
          'textarea, input'
        );
        if (elTSGD) {
          setValue(elTSGD, formData.tienSuGiaDinh);
          elTSGD.style.outline = '2px solid #ff9800';
          log('  ✔ Đã điền Tiền sử gia đình (' + (elTSGD.id || 'theo nhãn') + ')');
        } else {
          log('  ⚠ Không thấy ô Tiền sử gia đình trong tab Hỏi bệnh');
        }
      }

      await sleep(300);

      const btnXutri = await waitUntil(() => khamDoc.querySelector('#btnXutri') || byText(['xử trí'], khamDoc, 'button, a'), 10000, 'nút Xử trí (#btnXutri)');
      log('▶ Chuyển sang Xử trí (#btnXutri)...');
      clickEl(btnXutri);

      const kbFrame = await waitUntil(() => findPopup(PHIEU_KB_SPEC), 25000, 'popup Phiếu khám bệnh (NGT02K005)');
      const kbDoc = await waitUntil(() => {
        const f = findPopup(PHIEU_KB_SPEC) || kbFrame;
        const d = f && f.contentDocument;
        return d && d.readyState === 'complete' && d.body && d.querySelector('#cboXUTRIKHAMBENHID') ? d : null;
      }, 20000, 'nội dung Phiếu khám bệnh');

      await sleep(500);
      log('▶ Đang điền Phiếu Xử trí Nhập viện...');

      const elPP = kbDoc.querySelector('#txtKHAMBENH_PPDIEUTRI');
      if (elPP) { setValue(elPP, 'Nhập viện'); elPP.style.outline = '2px solid #ff9800'; }

      const elLyDoNT = findFieldBySelectorsOrLabel(
        kbDoc,
        ['#txtLYDOVAONOITRU', '#txtLYDOVAOVIEN', '#txtLYDO_VAONOITRU', 'textarea[id*="LYDO" i]'],
        ['lý do vào nội trú'],
        'textarea, input'
      );
      if (elLyDoNT) {
        setValue(elLyDoNT, formData.lyDoVaoVien);
        elLyDoNT.style.outline = '2px solid #ff9800';
      }

      try {
        await pickSelect(
          kbDoc,
          () => findFieldBySelectorsOrLabel(kbDoc, ['#cboKETQUADIEUTRIID', '#cboKETQUADIEUTRI', 'select[id*="KETQUA" i]'], ['kết quả điều trị'], 'select'),
          '3',
          ['không thay đổi', '3 - không thay đổi', '3-không thay đổi'],
          false,
          8000,
          'Kết quả điều trị'
        );
      } catch (e) { log('  ⚠ ' + e.message); }

      await pickSelect(
        kbDoc,
        '#cboXUTRIKHAMBENHID',
        '6',
        ['6-nhập viện', '6 - nhập viện', 'nhập viện'],
        false,
        10000,
        'Xử trí (Nhập viện)'
      );

      await sleep(700);

      const findKhoaSelect = () => {
        const directIds = ['#cboKHOA', '#cboKHOACHUYENDENID', '#cboKHOANHAPVIENID', '#cboKHOADIEUTRIID', '#cboKHOANOITRUID', '#cboKHOAID', '#cboPHONGKHOAID'];
        for (const id of directIds) {
          const s = kbDoc.querySelector(id);
          if (s && visible(s)) return s;
        }
        const cands = [...kbDoc.querySelectorAll('select')].filter((s) => {
          if (!visible(s)) return false;
          const id = (s.id || '').toUpperCase();
          if (id.includes('LANHDAO') || id.includes('XUTRI') || id.includes('DOITUONG') || id.includes('TUYEN') || id.includes('KETQUA')) return false;
          return id.includes('KHOA') || [...s.options].some((o) => stripVN(o.textContent).includes('khoa '));
        });
        return cands[0] || null;
      };

      const khoaOpt = await pickSelect(
        kbDoc,
        findKhoaSelect,
        KHOA_CODES[khoaObj.id] || khoaObj.maKhoa || '',
        [khoaObj.tenKhoa],
        false,
        10000,
        `Khoa nhập viện (${khoaObj.tenKhoa})`
      );
      if (!khoaNameMatches(khoaOpt.textContent, khoaObj.tenKhoa)) {
        throw new Error(`Ô Khoa nhập viện chọn ra "${khoaOpt.textContent.trim()}" (mã ${khoaOpt.value}) — không khớp "${khoaObj.tenKhoa}". Đã dừng, bạn kiểm tra lại ô Khoa.`);
      }

      try { await pickSelect(kbDoc, '#cboLANHDAOKHOAID', '', [], true, 6000, 'Lãnh đạo khoa'); } catch (_) {}
      try { await pickSelect(kbDoc, '#cboLANHDAOVIENID', '', [], true, 6000, 'Lãnh đạo viện'); } catch (_) {}

      await sleep(300);

      const caseRecord = {
        maBN: realMaBN || ('TEMP_' + Date.now()),
        hoTen: realHoTen,
        ngaySinh: realNgaySinh,
        gioiTinh: realGioiTinh,
        diaChi: realDiaChi,
        chanDoanChinhTen: dxChinhTen, chanDoanChinhMa: dxChinhMa,
        chanDoanKemTheo: dxKemTheo,
        createdAt: Date.now(),
        tuoi: realTuoi,
        khoaId: khoaObj.id,
        tenKhoa: khoaObj.tenKhoa,
        maKhoa: khoaObj.maKhoa || '',
        tenPhong: khoaObj.tenPhong || '',
        createdBy: getCurrentAuthorLabel(),
        data: Object.assign({}, formData),
        status: { n1: true, n2: false, n3: false },
        updatedAt: Date.now()
      };
      saveCaseRecord(caseRecord);
      log(`💾 Đã lưu hồ sơ ${caseRecord.maBN} (${caseRecord.khoaId}) sẵn sàng cho Bệnh Án & Điều trị`);

      stopAutoConfirm();
      await sleep(250);

      const btnKyLuu = findFieldBySelectorsOrLabel(
        kbDoc,
        ['#btnKySoLuu', '#btnKyLuu', '#btnLuuKySo', '#btnKySoVaLuu', '#btnLuuVaKySo', '#btnSaveCA', '#btnKyCa'],
        [],
        'button, a'
      ) || byText(['ký số & lưu', 'ký số và lưu', 'ký & lưu'], kbDoc, 'button, a');

      if (!btnKyLuu) {
        throw new Error('Đã điền xong Phiếu Xử trí nhưng không thấy nút "Ký số & lưu" – bạn bấm tay hoặc dùng "Quét ID" để bổ sung.');
      }

      if (getAutoSignN1()) {
        if (!getCaPassword()) {
          log('⚠ Đang bật Tự ký Phiếu Khám nhưng chưa nhập Mật khẩu CA → Dừng để bạn tự xác nhận.');
          clickEl(btnKyLuu);
        } else {
          log('✍ Bấm "Ký số & lưu" → Đang tự động ký Smart CA tại Phiếu Khám...');
          startAutoConfirm();
          const prevCa1 = snapshotPopupDocs(CA_LOGIN_SPEC);
          clickEl(btnKyLuu);
          await handleSmartCASign('Phiếu Khám', prevCa1);
          stopAutoConfirm();
          await openPrintAfterSignN1();
        }
      } else {
        log('✍ Bấm "Ký số & lưu" → DỪNG TẠI ĐÂY để bạn tự xác nhận!');
        clickEl(btnKyLuu);
      }

      return caseRecord;
    } finally {
      stopAutoConfirm();
      running = false;
    }
  }

  async function openPrintAfterSignN1() {
    try {
      const docsToSearch = () => [findPopup(PHIEU_KB_SPEC), findPopup(KHAM_SPEC)].map(frameDoc).filter(Boolean);
      const findBtn = () => {
        for (const d of docsToSearch()) {
          const b = [...d.querySelectorAll(N1_PRINT_BTN)].find(visible);
          if (b) return b;
        }
        return null;
      };
      let btn = null;
      try { btn = await waitUntil(findBtn, 8000, 'nút In phiếu'); } catch (e) { if (stopFlag) throw e; }
      if (!btn) {
        const msg = `Đã ký CA xong nhưng không thấy nút In (${N1_PRINT_BTN}) trong popup Phiếu khám bệnh / Khám bệnh. Gửi ID nút In để sửa hằng N1_PRINT_BTN ở đầu script.`;
        log('⚠ [Phiếu Khám] ' + msg);
        alert('⚠ ' + msg);
        return;
      }
      log(`🖨 [Phiếu Khám] Mở lại phiếu in (${btn.id ? '#' + btn.id : N1_PRINT_BTN}) — bạn tự bấm in.`);
      if (typeof btn.click === 'function') btn.click(); else clickEl(btn);
    } catch (e) {
      if (stopFlag) throw e;
      log('⚠ [Phiếu Khám] Không mở được phiếu in: ' + e.message);
    }
  }

  function saveCaseRecord(rec) {
    const list = readJSON(K_CASES, []);
    const idx = list.findIndex((x) => x.maBN === rec.maBN);
    if (idx >= 0) {
      const old = list[idx];
      const oldT = Number(old.createdAt || old.updatedAt) || 0;
      if (oldT && Date.now() - oldT < 24 * 3600 * 1000) rec.createdAt = oldT;
      list.splice(idx, 1);
    }
    list.unshift(rec);
    writeJSON(K_LAST_LOCAL, rec.maBN);
    setTimeout(() => markCaseDirty(rec.maBN), 0);
    writeJSON(K_CASES, list.slice(0, 150));
  }

  const NAV_TTL = 5 * 60 * 1000;

  function getActiveNav() {
    const nav = readJSON(K_NAV, null);
    if (!nav || !nav.ts || Date.now() - nav.ts > NAV_TTL) return null;
    return nav;
  }
  function clearNav() { writeJSON(K_NAV, null); }

  function startNavToNoiTru(khoaObj, maBN, hoTen, target = 'PHC') {
    if (!khoaObj || !khoaObj.tenKhoa) {
      alert('Chưa có Khoa Nội trú đích (Cấp 1).');
      return;
    }
    const code = KHOA_CODES[khoaObj.id] || String(khoaObj.maKhoa || '').trim();
    if (!code) {
      alert(`Khoa "${khoaObj.tenKhoa}" chưa có mã khoa (DEPT_ID) — không thể tự chuyển phòng.`);
      return;
    }
    if (IS_NGOAITRU) {
      const cur = readCurrentDeptRoom();
      if (cur.khoa && cur.phong) {
        writeJSON(K_ORIGIN, { khoa: cur.khoa, phong: cur.phong, url: location.href, savedAt: Date.now() });
      }
    }
    writeJSON(K_NAV, {
      mode: 'TO_NOITRU',
      step: 'SELDEPT',
      label: khoaObj.tenKhoa,
      deptCode: code,
      subdeptCode: '',
      maBN: maBN || '',
      hoTen: hoTen || '',
      target: target === 'DTNT' ? 'DTNT' : 'PHC',
      retryCount: 0,
      ts: Date.now()
    });
    log(`➡ Chuyển sang Thiết lập phòng: ${khoaObj.tenKhoa} (mã ${code}) → ${target === 'DTNT' ? 'Điều Trị Nội Trú' : 'Hành Chính Nội Trú'}`);
    location.href = SELDEPT_URL;
  }

  const BACK_KHOA_FIXED  = 'Khoa khám bệnh';
  const BACK_PHONG_FIXED = 'Đơn nguyên cấp cứu ban đầu';

  function startNavBackOrigin() {
    writeJSON(K_NAV, {
      mode: 'BACK_ORIGIN',
      step: 'SELDEPT',
      label: 'Phòng khám xuất phát',
      deptCode: ORIGIN_DEPT_CODE,
      subdeptCode: ORIGIN_SUBDEPT_CODE,
      returnUrl: KB2_URL,
      retryCount: 0,
      ts: Date.now()
    });
    log(`⬅ Quay về phòng khám: Khoa ${ORIGIN_DEPT_CODE} / Phòng ${ORIGIN_SUBDEPT_CODE}`);
    location.href = SELDEPT_URL;
  }

  const isRealOption = (o) => {
    const v = String(o.value || '').trim(), t = stripVN(o.textContent);
    return !o.disabled && v !== '' && v !== '-1' && t !== '' && !/^-*\s*(chon|tat ca)/.test(t);
  };
  const optionsSig = (sel) => sel ? [...sel.options].map((o) => o.value).join('|') : '';

  async function pickSelDeptCode(selId, txtId, code, label) {
    const sel = document.querySelector(selId);
    if (!sel) throw new Error(`Không thấy ô ${label} (${selId}) trên trang Thiết lập phòng.`);
    const opt = [...sel.options].find((o) => String(o.value).trim() === String(code));
    if (!opt) throw new Error(`Không thấy ${label} mã ${code} trong danh sách — đã dừng, không tự chọn dòng khác.`);
    const pw = (typeof unsafeWindow !== 'undefined' ? unsafeWindow : window);
    const $p = pw.jQuery || pw.$;
    if ($p) { try { $p(sel).val(opt.value).trigger('change'); } catch (_) { setValue(sel, opt.value); } }
    else setValue(sel, opt.value);
    await sleep(200);
    if (sel.value !== opt.value) setValue(sel, opt.value);
    const txt = document.querySelector(txtId);
    if (txt && String(txt.value || '').trim() !== String(code)) txt.value = String(code);
    log(`  ✔ ${label}: ${code} - ${opt.textContent.trim()}`);
    return opt;
  }

  async function handleSelDeptPage() {
    const nav = getActiveNav();
    if (!nav || nav.step !== 'SELDEPT') return;
    if (window.__nt3nSelDeptBusy) return;
    window.__nt3nSelDeptBusy = true;

    log(`⚙ [Thiết lập phòng] ${nav.label || ''}: Khoa ${nav.deptCode} → Phòng ${nav.subdeptCode || '(dòng đầu tiên)'}`);
    try {
      if (!nav.deptCode) throw new Error('Lệnh chuyển không có mã khoa.');
      await sleep(400);

      try {
        await waitUntil(() => {
          const s = document.querySelector(SD_KHOA_SEL);
          return s && [...s.options].some(isRealOption);
        }, 12000, 'ô Khoa');
      } catch (e) {
        if (stopFlag) throw e;
        throw new Error(`Không thấy ô Khoa (${SD_KHOA_SEL}) hoặc danh sách Khoa trống.`);
      }

      const selKhoa = document.querySelector(SD_KHOA_SEL);
      const khoaWasSame = String(selKhoa.value) === String(nav.deptCode);
      const prevPhongSig = optionsSig(document.querySelector(SD_PHONG_SEL));

      const sdKhoaOpt = await pickSelDeptCode(SD_KHOA_SEL, SD_KHOA_TXT, nav.deptCode, 'Khoa');
      const expectKhoa = nav.mode === 'BACK_ORIGIN' ? '' : (nav.label || '');
      const sdTxt = sdKhoaOpt.textContent.trim();
      if (nav.mode === 'BACK_ORIGIN') {
        if (!/kham benh/.test(stripVN(sdTxt))) {
          throw new Error(`Khoa mã ${nav.deptCode} là "${sdTxt}" — không phải Khoa khám bệnh. Đã dừng, chưa bấm Thiết lập phòng.`);
        }
      } else if (expectKhoa && !khoaNameMatches(sdTxt, expectKhoa)) {
        throw new Error(`Khoa mã ${nav.deptCode} là "${sdTxt}" — không khớp "${expectKhoa}". Đã dừng, chưa bấm Thiết lập phòng.`);
      }

      if (nav.subdeptCode) {
        try {
          await waitUntil(() => {
            const s = document.querySelector(SD_PHONG_SEL);
            return s && [...s.options].some((o) => String(o.value).trim() === String(nav.subdeptCode));
          }, 8000, 'danh sách Phòng');
        } catch (e) {
          if (stopFlag) throw e;
          throw new Error(`Không thấy Phòng mã ${nav.subdeptCode} trong Khoa ${nav.deptCode} — đã dừng.`);
        }
        await sleep(200);
        await pickSelDeptCode(SD_PHONG_SEL, SD_PHONG_TXT, nav.subdeptCode, 'Phòng');
      } else {
        try {
          await waitUntil(() => {
            const s = document.querySelector(SD_PHONG_SEL);
            if (!s || ![...s.options].some(isRealOption)) return false;
            return khoaWasSame || optionsSig(s) !== prevPhongSig;
          }, 8000, 'danh sách Phòng');
        } catch (e) {
          if (stopFlag) throw e;
          throw new Error(`Danh sách Phòng của Khoa ${nav.deptCode} không tải được — đã dừng.`);
        }
        await sleep(200);
        const selPhong = document.querySelector(SD_PHONG_SEL);
        const first = [...selPhong.options].find(isRealOption);
        await pickSelDeptCode(SD_PHONG_SEL, SD_PHONG_TXT, String(first.value).trim(), 'Phòng');
      }

      await sleep(300);

      const btnOk = document.querySelector(SD_BTN_OK);
      if (!btnOk) throw new Error(`Không thấy nút "Thiết lập phòng" (${SD_BTN_OK}).`);
      writeJSON(K_NAV, Object.assign({}, nav, { step: 'WAIT_MAIN', ts: Date.now() }));
      log('✔ Bấm "Thiết lập phòng" (#divSelectbtnOK)...');
      if (typeof btnOk.click === 'function') btnOk.click();
      else clickEl(btnOk);

      await sleep(4000);
      const after = getActiveNav();
      if (after && after.step === 'WAIT_MAIN' && /func=\.\.\/admin\/SelDept/i.test(location.href)) {
        const retries = nav.retryCount || 0;
        if (retries < 2) {
          log(`  ↻ Vẫn ở Thiết lập phòng, thử lại lần ${retries + 1}/2...`);
          writeJSON(K_NAV, Object.assign({}, nav, { step: 'SELDEPT', retryCount: retries + 1, ts: Date.now() }));
          window.__nt3nSelDeptBusy = false;
          handleSelDeptPage();
          return;
        }
        throw new Error('Đã bấm "Thiết lập phòng" 3 lần nhưng HIS không chuyển trang.');
      }
    } catch (e) {
      log('✖ Lỗi Thiết lập phòng: ' + e.message);
      clearNav();
      if (!stopFlag) alert('✖ Lỗi Thiết lập phòng:\n' + e.message + '\n\nBạn chọn Khoa/Phòng bằng tay giúp.');
    } finally {
      window.__nt3nSelDeptBusy = false;
    }
  }

  function handleAfterSelDept() {
    const nav = getActiveNav();
    if (!nav || nav.step !== 'WAIT_MAIN' || IS_SELDEPT) return false;
    if (nav.mode === 'TO_NOITRU' && nav.target === 'DTNT') {
      writeJSON(K_NAV, { mode: 'TO_DTNT', step: 'FILTER_DTNT', maBN: nav.maBN || '', hoTen: nav.hoTen || '', ts: Date.now() });
      if (IS_DTNT) return false;
      log('➡ Đã thiết lập phòng → Nội trú → Điều trị nội trú...');
      setTimeout(() => { location.href = DTNT_URL; }, 500);
      return true;
    }
    if (nav.mode === 'TO_NOITRU') {
      writeJSON(K_NAV, Object.assign({}, nav, { step: 'FILTER_PHC', ts: Date.now() }));
      if (IS_PHC) return false;
      log('➡ Đã thiết lập phòng → mở thẳng Phòng Hành Chính Nội trú...');
      setTimeout(() => { location.href = PHC_URL; }, 500);
      return true;
    }
    if (nav.mode === 'BACK_ORIGIN') {
      clearNav();
      if (IS_NGOAITRU) return false;
      log('⬅ Đã thiết lập phòng → mở thẳng Khám Bệnh 2...');
      setTimeout(() => { location.href = nav.returnUrl || KB2_URL; }, 500);
      return true;
    }
    return false;
  }

  async function filterPatientInPHC(maBN) {
    if (!maBN) { log('⚠ Không có Mã BN để lọc'); return; }
    log(`🔎 Đang lọc Mã BN "${maBN}" tại Phòng Hành Chính...`);
    try {
      const inp = await waitUntil(() => {
        return qsVisible('input[id*="MABENHNHAN" i], input[name*="MABENHNHAN" i], input[id="gs_MABENHNHAN"], input[id="gs_MABN"]');
      }, 10000, 'ô lọc Mã BN');
      inp.focus();
      setValue(inp, maBN);
      pressKey(inp, 'Enter', 13);
      await sleep(500);
      const btnSearch = byText(['tìm kiếm'], document, 'button, a');
      if (btnSearch) clickEl(btnSearch);
      await sleep(900);
      const rows = [...document.querySelectorAll('tr.jqgrow')].filter(visible);
      const matchRow = findRowInGridByPatient(maBN, '') || null;
      if (matchRow) {
        clickEl(matchRow);
        log(`✔ Đã chọn BN ${maBN}. Mời bạn thao tác: Nhập BN → Kê giường → Lưu giường.`);
      } else {
        log(`⚠ Không thấy đúng BN ${maBN} — không tự chọn dòng khác (kiểm tra trạng thái "Chờ nhập khoa" / ngày lọc).`);
      }
    } catch (e) {
      log('⚠ Lọc Mã BN tự động chưa thành công: ' + e.message);
    }
  }

  async function handlePhcPage() {
    const nav = getActiveNav();
    if (nav && nav.mode === 'TO_NOITRU' && nav.step === 'FILTER_PHC') {
      const ma = nav.maBN;
      clearNav();
      await sleep(1000);
      log(`✔ Đã vào Phòng Hành Chính Nội trú${ma ? ' (BN ' + ma + ' — bạn tự tìm/chọn)' : ''}.`);
    }
  }

  async function navigateToDieuTriNoiTru(maBN = '', hoTen = '') {
    if (maBN || hoTen) {
      writeJSON(K_NAV, { mode: 'TO_DTNT', step: 'FILTER_DTNT', maBN, hoTen, ts: Date.now() });
    }
    log('➡ Mở thẳng Bệnh Án (Buồng điều trị nội trú)...');
    location.href = DTNT_URL;
  }

  function findRowInGridByPatient(maBN, hoTen) {
    const rows = [...document.querySelectorAll('tr.jqgrow')].filter(visible);
    const m = String(maBN || '').trim().toUpperCase();
    const t = stripVN(hoTen || '');
    const cellTexts = (r) => [...r.querySelectorAll('td')].map((td) => (td.textContent || '').replace(/\s+/g, ' ').trim());
    if (m) {
      const byMa = rows.find((r) => cellTexts(r).some((x) => x.toUpperCase() === m));
      if (byMa) return byMa;
    }
    if (t) {
      const byTen = rows.filter((r) => cellTexts(r).some((x) => stripVN(x) === t));
      if (byTen.length === 1) return byTen[0];
      if (byTen.length > 1) log(`⚠ Có ${byTen.length} BN cùng tên "${hoTen}" trên lưới — không tự chọn.`);
    }
    return null;
  }

  async function filterPatientInDTNT(maBN, hoTen = '') {
    const mapped = mapTargetForNoi2(maBN, hoTen);
    const targetMa = mapped.maBN;
    const targetTen = mapped.hoTen;
    if (!targetMa && !targetTen) return false;

    if (mapped.aliased) {
      log(`🧪 [Chế độ Test] Ánh xạ ${maBN || 'Phiếu Khám'} → ${targetTen} (${targetMa})`);
    }

    const selectGridRow = (tr) => {
      if (!tr) return;
      const td = [...tr.querySelectorAll('td')].find((c) => visible(c) && (c.textContent || '').trim()) || tr.querySelector('td') || tr;
      clickEl(td);
      try {
        const pw = (typeof unsafeWindow !== 'undefined' ? unsafeWindow : window);
        const $p = pw.jQuery || pw.$;
        const tbl = tr.closest('table.ui-jqgrid-btable');
        if ($p && tbl && tr.id && tr.getAttribute('aria-selected') !== 'true') {
          $p(tbl).jqGrid('setSelection', tr.id, true);
        }
      } catch (_) {}
    };

    const existing = findRowInGridByPatient(targetMa, targetTen);
    if (existing) {
      selectGridRow(existing);
      log(`✔ Đã chọn sẵn BN ${targetTen || targetMa} (${targetMa}) trên lưới Bệnh Án.`);
      return true;
    }

    log(`🔎 [Bệnh Án] Đang lọc "${targetTen || targetMa}" tại Buồng điều trị...`);
    try {
      const inpTen = qsVisible('#gs_TENBENHNHAN');
      const inpMa  = qsVisible('input[id*="MABENHNHAN" i], input[id="gs_MABN"], #gs_MABENHAN');
      const useTen = !!(inpTen && targetTen);
      const inp = useTen ? inpTen : (inpMa || inpTen);
      if (!inp) throw new Error('Không thấy ô lọc #gs_TENBENHNHAN / #gs_MABENHAN');

      inp.focus();
      setValue(inp, useTen ? targetTen : targetMa);
      pressKey(inp, 'Enter', 13);
      await sleep(400);
      const btn = qsVisible('#btnTIMKIEM');
      if (btn) clickEl(btn);
      await sleep(900);

      const match = findRowInGridByPatient(targetMa, targetTen);
      if (match) {
        selectGridRow(match);
        log(`✔ Đã chọn BN ${targetTen || targetMa} (${targetMa}) tại Bệnh Án.`);
        return true;
      } else {
        log(`⚠ Chưa thấy BN ${targetTen || targetMa} trong danh sách hiện tại (kiểm tra ngày lọc / trạng thái).`);
        return false;
      }
    } catch (e) {
      log('⚠ Lọc Bệnh Án chưa thành công: ' + e.message);
      return false;
    }
  }

  async function handleDtntPage() {
    const nav = getActiveNav();
    if (nav && nav.mode === 'TO_DTNT' && nav.step === 'FILTER_DTNT') {
      const ma = nav.maBN || '';
      const ht = nav.hoTen || '';
      clearNav();
      await sleep(1000);
      if (ma || ht) await filterPatientInDTNT(ma, ht);
    }
  }

  const numVal = (v) => String(v ?? '').trim().replace(',', '.');
  function fillHuyetAp(doc, d, highSels, lowSels, tag, pairs, exclude = null) {
    const hh = numVal(d.haHigh), hl = numVal(d.haLow);
    if (!hh || !hl) { log(`  ℹ [${tag}] Nơi 1 không có Huyết áp → bỏ qua`); return false; }
    const elH = findFieldBySelectorsOrLabel(doc, highSels, [], 'input', exclude);
    const elL = findFieldBySelectorsOrLabel(doc, lowSels, [], 'input', exclude);
    const put = (el, v) => {
      el.focus(); setValue(el, v); el.style.outline = '2px solid #2e7d32';
      pairs.push([el, v]); if (exclude) exclude.add(el);
    };
    if (elH && elL && elH !== elL) {
      put(elH, hh); put(elL, hl);
      log(`  ✔ [${tag}] Huyết áp ${hh}/${hl} (ô ${elH.id || '?'} / ${elL.id || '?'})`);
      return true;
    }
    const isPart = (e) => /HIGH|LOW|TREN|DUOI|TAMTHU|TAMTRUONG|HUYETAP[12]$|HUYETAP_HI$/i.test(e.id || '');
    const single = [...doc.querySelectorAll('input[id*="HUYETAP" i], input[id*="HA_" i]')]
      .filter((e) => e.type !== 'hidden' && !isPart(e) && !(exclude && exclude.has(e)))
      .sort((a, b) => visible(b) - visible(a))[0]
      || findFieldBySelectorsOrLabel(doc, [], ['huyết áp'], 'input', exclude);
    if (single) {
      put(single, `${hh}/${hl}`);
      log(`  ✔ [${tag}] Huyết áp ${hh}/${hl} (1 ô ${single.id || '?'})`);
      return true;
    }
    log(`  ⚠ [${tag}] KHÔNG tìm thấy ô Huyết áp — bấm "🔎 Quét ID" và gửi ID ô huyết áp để bổ sung`);
    return false;
  }
  async function recheckFilled(pairs, tag, rounds = 2, waitMs = 800) {
    for (let r = 0; r < rounds; r++) {
      await sleep(waitMs);
      for (const [el, want] of pairs) {
        if (el && el.isConnected && String(el.value).trim() !== String(want).trim()) {
          log(`  ↻ [${tag}] ${el.id || 'ô'} bị HIS đổi thành "${el.value}" → điền lại "${want}"`);
          setValue(el, want);
        }
      }
    }
  }

  async function runNoi2BenhAnWorkflow(caseRec, opts = {}) {
    if (running) { notifyBusy(); return; }
    if (!caseRec || !caseRec.data) {
      alert('Chưa có dữ liệu ca bệnh từ Phiếu Khám để đẩy vào Bệnh án.');
      return;
    }
    running = true;
    stopFlag = false;
    const d = caseRec.data;

    try {
      assertGridPatientMatches(caseRec, 'Bệnh Án');
      const getBaFrame = () =>
        findPopup(BENH_AN_SPEC) ||
        qsVisible('iframe[src*="BAN01" i]');

      let baFrame = getBaFrame();
      const baAlreadyOpen = !!baFrame;
      const prevBaDocs = baAlreadyOpen ? [] : snapshotPopupDocs(BENH_AN_SPEC);
      if (!baFrame) {
        const pw = (typeof unsafeWindow !== 'undefined' ? unsafeWindow : window);
        const $p = pw.jQuery || pw.$;

        const btnBan = await waitUntil(() => qsVisible('#toolbarIdbtnBan'), 10000, 'nút Bệnh án (#toolbarIdbtnBan)');

        if (!qsVisible('#toolbarIdban_2 > a') && !qsVisible('#toolbarIdban_2')) {
          log('▶ [Bệnh Án] Bấm mở menu "Bệnh án" (#toolbarIdbtnBan)...');
          clickEl(btnBan);
          await sleep(450);
          if (!qsVisible('#toolbarIdban_2 > a') && !qsVisible('#toolbarIdban_2')) {
            const grp = btnBan.closest('.btn-group, .dropdown, li');
            if (grp) grp.classList.add('open');
            try { if ($p) $p(btnBan).dropdown && $p(btnBan).dropdown('toggle'); } catch (_) {}
            await sleep(300);
          }
        }

        const aEl  = qsVisible('#toolbarIdban_2 > a') || qs('#toolbarIdban_2 > a') || byText(['bệnh án chi tiết'], document, 'a');
        const liEl = qsVisible('#toolbarIdban_2') || qs('#toolbarIdban_2');
        if (!aEl && !liEl) {
          throw new Error('Đã bấm "Bệnh án" nhưng không tìm thấy mục #toolbarIdban_2 ("Bệnh án chi tiết") trong DOM.');
        }

        log('▶ [Bệnh Án] Kích hoạt sự kiện "tap" trên #toolbarIdban_2 ("Bệnh án chi tiết")...');

        if (liEl && $p) {
          try { $p(liEl).trigger('tap'); } catch (_) {}
        }
        await sleep(700);
        baFrame = getBaFrame();

        if (!baFrame && liEl) {
          log('  ↻ Dự phòng: kích hoạt tap trên <a> + clickEl trên #toolbarIdban_2...');
          if (aEl && $p) { try { $p(aEl).trigger('tap'); } catch (_) {} }
          clickEl(liEl);
          if (aEl) clickEl(aEl);
          await sleep(700);
          baFrame = getBaFrame();
        }

        if (!baFrame) {
          const warnEl = document.querySelector('.alertify-message, .alertify-log-show, .jBox-Notice');
          if (warnEl && visible(warnEl)) {
            log('⚠ Thông báo từ HIS: ' + (warnEl.textContent || '').trim());
          }
          baFrame = await waitUntil(getBaFrame, 15000, 'popup Bệnh án nội khoa (BAN01NK01_NoiKhoa)');
        }
      } else {
        log('▶ [Bệnh Án] Popup Bệnh án nội khoa đang mở sẵn');
      }

      const baDoc = await waitFreshPopupDoc(
        BENH_AN_SPEC,
        'iframe[src*="BAN01" i]',
        prevBaDocs,
        (doc) => doc.querySelector('#tabs') || doc.querySelector('#btnLuu'),
        20000,
        'nội dung mới của popup Bệnh án nội khoa'
      );

      await sleep(500);

      const tabA = baDoc.querySelector('#tabs > li:nth-of-type(1) > a') || byText(['a.bệnh án hỏi khám bệnh', 'bệnh án hỏi khám bệnh'], baDoc, 'a, li');
      if (tabA) {
        clickEl(tabA);
        await sleep(350);
      }

      const filled = [];
      const missed = [];
      const usedEls = new Set();
      const n2Pairs = [];

      const fillOne = (label, val, selectors, keywords) => {
        if (val === undefined || val === null || String(val).trim() === '') return null;
        const el = findFieldBySelectorsOrLabel(baDoc, selectors, keywords, 'textarea, input', usedEls);
        if (el) {
          el.focus();
          setValue(el, String(val).trim());
          el.style.outline = '2px solid #2e7d32';
          usedEls.add(el);
          n2Pairs.push([el, String(val).trim()]);
          filled.push(label);
          return el;
        }
        missed.push(label);
        return null;
      };

      const elLyDoN2 = fillOne('Lý do vào viện', d.lyDoVaoVien,
        ['#txtLYDOVAOVIEN', '#txtLYDOVAONOITRU', 'textarea[id*="LYDOVAO" i]', 'input[id*="LYDOVAO" i]'],
        ['lý do vào viện']);
      fillOne('Quá trình bệnh lý', d.quaTrinhBenhLy,
        ['#txtQTBENHLY', '#txtQUATRINHBENHLY', 'textarea[id*="QTBENHLY" i]', 'textarea[id*="QUATRINH" i]'],
        ['quá trình bệnh lý']);
      fillOne('Tiền sử bản thân', d.tienSuBanThan,
        ['#txtTIENSUBENH_BANTHAN', '#txtTIENSUBANTHAN', '#txtTIENSU_BANTHAN', '#txtTIENSUBENHBANTHAN', 'textarea[id*="BANTHAN" i]'],
        ['bản thân', 'tiền sử bản thân']);
      fillOne('Tiền sử gia đình', d.tienSuGiaDinh,
        ['#txtTIENSUBENH_GIADINH', '#txtTIENSUGIADINH', '#txtTIENSU_GIADINH', '#txtTIENSUBENHGIADINH', 'textarea[id*="GIADINH" i]'],
        ['gia đình', 'tiền sử gia đình']);

      fillOne('Khám toàn thân', d.khamToanThan,
        ['#txtKHAMBENH_TOANTHAN', '#txtTOANTHAN', 'textarea[id*="TOANTHAN" i]'],
        ['toàn thân']);
      fillOne('Chẩn đoán ban đầu', d.chanDoanBanDau,
        ['#txtCHANDOANBANDAU', '#txtCHANDOANVAOKHOA', '#txtCHANDOAN_BANDAU', 'textarea[id*="CHANDOANBANDAU" i]', 'textarea[id*="CHANDOANVAOKHOA" i]'],
        ['chẩn đoán ban đầu', 'chẩn đoán vào khoa', 'chẩn đoán lúc vào']);

      fillOne('Mạch', d.mach, ['#txtKHAMBENH_MACH', '#txtMACH', 'input[id*="MACH" i]'], ['mạch']);
      fillOne('Nhiệt độ', d.nhietDo, ['#txtKHAMBENH_NHIETDO', '#txtNHIETDO', 'input[id*="NHIETDO" i]'], ['nhiệt độ']);
      if (fillHuyetAp(baDoc, d,
        ['#txtHUYETAP1', '#txtKHAMBENH_HUYETAP_HIGH', '#txtHUYETAP_HIGH', 'input[id*="HUYETAP_HIGH" i]', 'input[id*="HUYETAPTREN" i]'],
        ['#txtHUYETAP2', '#txtKHAMBENH_HUYETAP_LOW', '#txtHUYETAP_LOW', 'input[id*="HUYETAP_LOW" i]', 'input[id*="HUYETAPDUOI" i]'],
        'Bệnh Án', n2Pairs, usedEls)) filled.push('Huyết áp');
      else if (numVal(d.haHigh)) missed.push('Huyết áp');
      fillOne('Nhịp thở', d.nhipTho, ['#txtKHAMBENH_NHIPTHO', '#txtNHIPTHO', 'input[id*="NHIPTHO" i]'], ['nhịp thở']);
      fillOne('SpO2', d.spo2, ['#txtKHAMBENH_SPO2', '#txtSPO2', 'input[id*="SPO2" i]'], ['spo2']);
      fillOne('Cân nặng', d.canNang, ['#txtKHAMBENH_CANNANG', '#txtCANNANG', 'input[id*="CANNANG" i]'], ['cân nặng']);

      for (const f of NOI2_EXTRA_FIELDS) {
        const customVal = String(d[f.key] || '').trim();
        const finalVal = customVal || f.def || NOI2_DEFAULT_TEXT;
        fillOne(f.label, finalVal, [f.id], []);
      }

      const lyDoN1 = String(d.lyDoVaoVien || '').trim();
      if (elLyDoN2 && lyDoN1 && String(elLyDoN2.value || '').trim() !== lyDoN1) {
        log(`⚠ [Bệnh Án] Lý do vào viện bị đổi thành "${elLyDoN2.value}" → điền lại theo Nơi 1: "${lyDoN1}"`);
        setValue(elLyDoN2, lyDoN1);
      }
      await recheckFilled(n2Pairs, 'Bệnh Án');

      const cases = readJSON(K_CASES, []);
      const idx = cases.findIndex((x) => x.maBN === caseRec.maBN);
      if (idx >= 0) {
        cases[idx].status = Object.assign({}, cases[idx].status, { n2: true });
        cases[idx].updatedAt = Date.now();
        writeJSON(K_CASES, cases);
        markCaseDirty(caseRec.maBN);
      }

      log(`✔ [Bệnh Án] Đã điền ${filled.length} mục: ${filled.join(', ')}`);
      if (missed.length) {
        log(`⚠ [Bệnh Án] Chưa khớp ID (${missed.length} mục): ${missed.join(', ')} — bấm "🔎 Quét ID" để lấy ID chính xác bên trong iframe.`);
      }

      const autoSignN2 = opts.autoSignN2 !== false;
      const continueToNoi3 = opts.continueToNoi3 !== false;

      if (autoSignN2) {
        if (!getCaPassword()) {
          log('⚠ [Bệnh Án] Chưa nhập Mật khẩu CA → Dừng ở màn hình Bệnh án để bạn tự bấm Lưu/Ký.');
          return;
        }
        assertGridPatientMatches(caseRec, 'Bệnh Án - trước khi ký CA');
        await recheckFilled(n2Pairs, 'Bệnh Án - trước khi ký', 1, 200);
        const btnKyCa = baDoc.querySelector('#btnKyCa') || byText(['ký & in', 'ký số'], baDoc, 'button, a');
        if (!btnKyCa) throw new Error('Không thấy nút "Ký & In" (#btnKyCa) trong Bệnh án nội khoa.');

        blockPrintTabs([baDoc.defaultView]);
        startAutoConfirm();
        try {
          log('✍ [Bệnh Án] Bật chặn tab in → Bấm "Ký & In" (#btnKyCa)...');
          const prevCa2 = snapshotPopupDocs(CA_LOGIN_SPEC);
          if (typeof btnKyCa.click === 'function') btnKyCa.click();
          else clickEl(btnKyCa);

          await handleSmartCASign('Bệnh Án', prevCa2);
          await sleep(1200);
        } finally {
          stopAutoConfirm();
          restorePrintTabs();
        }

        if (stopFlag) throw new Error('Đã dừng theo yêu cầu');

        const btnCloseBA = baDoc.querySelector('#btn_Close') || byText(['đóng'], baDoc, 'button, a');
        if (btnCloseBA) {
          log('▶ [Bệnh Án] Đóng popup Bệnh án (#btn_Close) về Buồng điều trị...');
          if (typeof btnCloseBA.click === 'function') btnCloseBA.click();
          else clickEl(btnCloseBA);
          try {
            await waitUntil(() => !findPopup(BENH_AN_SPEC), 8000, 'đóng popup Bệnh án nội khoa');
          } catch (_) {}
          await sleep(450);
        }

        if (continueToNoi3 && !stopFlag) {
          running = false;
          await runNoi3PhieuDieuTriWorkflow(caseRec);
          return;
        }
      } else {
        log('ℹ Đã dừng ở màn hình Bệnh án (tắt tự ký Bệnh Án) để bạn kiểm tra lại trước khi bấm #btnLuu.');
      }
    } finally {
      stopAutoConfirm();
      restorePrintTabs();
      running = false;
    }
  }

  async function runNoi3PhieuDieuTriWorkflow(caseRec) {
    if (running) { notifyBusy(); return; }
    if (!caseRec || !caseRec.data) {
      alert('Chưa có dữ liệu ca bệnh từ Phiếu Khám để đẩy vào Điều trị.');
      return;
    }
    running = true;
    stopFlag = false;
    const d = caseRec.data;

    try {
      assertGridPatientMatches(caseRec, 'Điều trị');
      const getPdtFrame = () =>
        findPopup(PHIEU_DT_SPEC) ||
        qsVisible('iframe[src*="NGT02K015_PhieuDT" i]');

      let pdtFrame = getPdtFrame();
      const pdtAlreadyOpen = !!pdtFrame;
      const prevPdtDocs = pdtAlreadyOpen ? [] : snapshotPopupDocs(PHIEU_DT_SPEC);
      if (!pdtFrame) {
        const pw = (typeof unsafeWindow !== 'undefined' ? unsafeWindow : window);
        const $p = pw.jQuery || pw.$;

        const btnTreat = await waitUntil(() => qsVisible('#toolbarIdbtnTreat'), 10000, 'nút Điều trị (#toolbarIdbtnTreat)');
        if (!qsVisible('#toolbarIdtreat_1 > a') && !qsVisible('#toolbarIdtreat_1')) {
          log('▶ [Điều trị] Bấm menu "Điều trị" (#toolbarIdbtnTreat)...');
          clickEl(btnTreat);
          await sleep(450);
          if (!qsVisible('#toolbarIdtreat_1 > a') && !qsVisible('#toolbarIdtreat_1')) {
            const grp = btnTreat.closest('.btn-group, .dropdown, li');
            if (grp) grp.classList.add('open');
            try { if ($p) $p(btnTreat).dropdown && $p(btnTreat).dropdown('toggle'); } catch (_) {}
            await sleep(300);
          }
        }

        const liTreat = qsVisible('#toolbarIdtreat_1') || qs('#toolbarIdtreat_1');
        const aTreat  = qsVisible('#toolbarIdtreat_1 > a') || qs('#toolbarIdtreat_1 > a') || byText(['tạo phiếu điều trị'], document, 'a');
        if (!liTreat && !aTreat) {
          throw new Error('Không tìm thấy mục "Tạo phiếu điều trị" (#toolbarIdtreat_1).');
        }

        log('▶ [Điều trị] Kích hoạt "tap" trên #toolbarIdtreat_1 ("Tạo phiếu điều trị")...');
        if (liTreat && $p) {
          try { $p(liTreat).trigger('tap'); } catch (_) {}
        }
        await sleep(700);
        pdtFrame = getPdtFrame();

        if (!pdtFrame) {
          if (aTreat && $p) { try { $p(aTreat).trigger('tap'); } catch (_) {} }
          if (liTreat) clickEl(liTreat);
          if (aTreat) clickEl(aTreat);
          pdtFrame = await waitUntil(getPdtFrame, 15000, 'popup Tạo phiếu điều trị (NGT02K015_PhieuDT)');
        }
      } else {
        log('▶ [Điều trị] Popup Tạo phiếu điều trị đang mở sẵn');
      }

      const pdtDoc = await waitFreshPopupDoc(
        PHIEU_DT_SPEC,
        'iframe[src*="NGT02K015_PhieuDT" i]',
        prevPdtDocs,
        (doc) => doc.querySelector('#txtDIENBIENBENH') || doc.querySelector('#txtKHAMTOANTHAN') || doc.querySelector('#btnLuu'),
        20000,
        'nội dung mới của popup Tạo phiếu điều trị'
      );

      await sleep(450);

      const vitalPdt = [
        ['Mạch',            ['#txtMACH', '#txtKHAMBENH_MACH', 'input[id*="MACH" i]'], ['mạch'], d.mach],
        ['Nhiệt độ',        ['#txtNHIETDO', '#txtKHAMBENH_NHIETDO', 'input[id*="NHIETDO" i]'], ['nhiệt độ'], d.nhietDo],
        ['Nhịp thở',        ['#txtNHIPTHO', '#txtKHAMBENH_NHIPTHO', 'input[id*="NHIPTHO" i]'], ['nhịp thở'], d.nhipTho],
        ['Cân nặng',        ['#txtCANNANG', '#txtKHAMBENH_CANNANG', 'input[id*="CANNANG" i]'], ['cân nặng'], d.canNang],
        ['SpO2',            ['#txtSPO2', '#txtKHAMBENH_SPO2', 'input[id*="SPO2" i]'], ['spo2'], d.spo2],
      ];
      const vitalOk = [];
      const n3Pairs = [];
      const n3Used = new Set();
      if (fillHuyetAp(pdtDoc, d,
        ['#txtHUYETAP_HI', '#txtHUYETAP_HIGH', '#txtKHAMBENH_HUYETAP_HIGH', 'input[id*="HUYETAP_HIGH" i]', 'input[id*="HUYETAPTREN" i]'],
        ['#txtHUYETAP_LOW', '#txtKHAMBENH_HUYETAP_LOW', 'input[id*="HUYETAP_LOW" i]', 'input[id*="HUYETAPDUOI" i]'],
        'Điều trị', n3Pairs, n3Used)) vitalOk.push('Huyết áp');
      for (const [label, sels, kws, rawVal] of vitalPdt) {
        if (stopFlag) throw new Error('Đã dừng theo yêu cầu');
        const val = String(rawVal ?? '').trim().replace(',', '.');
        if (!val) continue;
        const el = findFieldBySelectorsOrLabel(pdtDoc, sels, kws, 'input', n3Used);
        if (el) {
          el.focus();
          setValue(el, val);
          el.style.outline = '2px solid #2e7d32';
          n3Used.add(el);
          n3Pairs.push([el, val]);
          vitalOk.push(label);
        } else {
          log(`  ⚠ [Điều trị] Không thấy ô sinh tồn ${label}`);
        }
      }

      const fillPdt = [
        ['Diễn biến bệnh', '#txtDIENBIENBENH', d.quaTrinhBenhLy],
        ['Khám toàn thân', '#txtKHAMTOANTHAN', d.khamToanThan],
        ['Khám bộ phận',   '#txtKHAMBOPHAN',   d.khamBoPhan],
      ];
      const okList = [];
      for (const [label, sel, val] of fillPdt) {
        if (stopFlag) throw new Error('Đã dừng theo yêu cầu');
        if (!String(val || '').trim()) continue;
        const el = pdtDoc.querySelector(sel);
        if (el) {
          el.focus();
          setValue(el, String(val).trim());
          el.style.outline = '2px solid #2e7d32';
          okList.push(label);
        } else {
          log(`  ⚠ [Điều trị] Không thấy ô ${sel} (${label})`);
        }
      }

      await recheckFilled(n3Pairs, 'Điều trị');

      const cases = readJSON(K_CASES, []);
      const idx = cases.findIndex((x) => x.maBN === caseRec.maBN);
      if (idx >= 0) {
        cases[idx].status = Object.assign({}, cases[idx].status, { n3: true });
        cases[idx].updatedAt = Date.now();
        writeJSON(K_CASES, cases);
        markCaseDirty(caseRec.maBN);
      }

      log(`✔ [Điều trị] Đã ghi đè sinh tồn (${vitalOk.join(', ') || 'không có'}) & điền ${okList.join(', ')} (giữ nguyên hành chính) → Kết thúc script (KHÔNG ký CA).`);
    } finally {
      running = false;
    }
  }

  function scanCurrentPageAndPopups() {
    const out = [`=== QUÉT TRANG: ${location.href} ===`];
    const cur = readCurrentDeptRoom();
    out.push(`Khoa/Phòng đáy: ${cur.khoa} | ${cur.phong}`);
    allDocs().forEach((d, idx) => {
      const tag = idx === 0 ? 'TOP' : ('IFRAME #' + (d.defaultView?.frameElement?.id || idx) + ' src=' + (d.defaultView?.frameElement?.getAttribute('src') || ''));
      const els = [...d.querySelectorAll('input[id]:not([type=hidden]), textarea[id], select[id], button[id], a[id]')].filter(visible);
      if (!els.length) return;
      out.push(`\n--- ${tag} (${els.length} phần tử đang hiện) ---`);
      els.slice(0, 100).forEach((e) => {
        const extra = e.tagName === 'SELECT'
          ? ` [opts: ${[...e.options].slice(0, 6).map((o) => o.value + ':' + o.textContent.trim()).join('; ')}]`
          : (/^(BUTTON|A)$/.test(e.tagName) ? ` "${norm(e.textContent).slice(0, 35)}"` : '');
        out.push(`  #${e.id} <${e.tagName.toLowerCase()}>${extra}`);
      });
    });
    const txt = out.join('\n') + '\n\n=== LOG GẦN NHẤT ===\n' + logLines.slice(-40).join('\n');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(() => alert('Đã copy kết quả Quét ID + Log vào Clipboard!\nBạn chỉ cần dán gửi lại nếu cần chỉnh ID.'), () => prompt('Copy kết quả:', txt));
    } else {
      prompt('Copy kết quả:', txt);
    }
  }

  const RP_COLORS = {
    primary: '0F4C5C', accent: 'E36414', ink: '1B2A30', muted: '5F8D96',
    light: 'EEF4F5', border: 'DBE4E6', peach: 'F9C9A8', red: '9A031E', pink: 'FBE3D3', white: 'FFFFFF'
  };
  const RP_HEAD_FONT = 'Cambria';
  const RP_BODY_FONT = 'Calibri';

  const rpPlain = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
  const rpKey = (s) => rpPlain(s).replace(/[^a-z0-9]/g, '');
  const rpClean = (s) => String(s || '').normalize('NFC').replace(/\s+/g, ' ').trim();
  const rpEsc = (s) => String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const rpCap = (s) => { const t = rpClean(s); return t ? t.charAt(0).toUpperCase() + t.slice(1) : ''; };
  const pad2 = (n) => String(n).padStart(2, '0');
  const fmtDMY = (d) => `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}`;
  const fmtHM = (d) => `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;

  function rpIsSummer(d) {
    const md = (d.getMonth() + 1) * 100 + d.getDate();
    return md >= 415 && md <= 1014;
  }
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
    const endShow = offName ? new Date(end.getTime() - 60 * 1000) : end;
    return {
      start, end, summer, offDay: !!offName, dayType: offName,
      key: `${start.getFullYear()}${pad2(start.getMonth() + 1)}${pad2(start.getDate())}`,
      label: `${fmtHM(start)} ${fmtDMY(start)} → ${fmtHM(endShow)} ${fmtDMY(endShow)} (${offName || (summer ? 'giờ mùa hè' : 'giờ mùa đông')})`
    };
  }
  const K_RP_SESSION = 'nt3n.report.session.v1';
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

  function cleanDxName(s) {
    let x = rpClean(s);
    if (!x) return '';
    x = x.replace(/^[A-Z]\d{2}(?:\.\d{1,3})?\s*[*†]?\s*[-–:]?\s*/i, '');
    x = x.replace(/[,;]?\s*không\s+xác\s+định(?=$|[\s,.;)])/gi, '');
    x = x.replace(/(^|\s)khác(?=$|[\s,.;)])/gi, '$1');
    x = x.replace(/\(\s*\)/g, '').replace(/\s+([,.;])/g, '$1').replace(/[\s,.;:–-]+$/g, '').replace(/^[\s,.;:–-]+/g, '');
    return rpCap(x);
  }
  function splitDxList(raw) {
    return String(raw || '').split(/[;\n]+/).map(cleanDxName).filter(Boolean);
  }
  // dx chỉ giữ tên bệnh; dxMa giữ mã ICD theo tên để in ra PowerPoint
  function rpMaBenh(dx, raw, maChinh) {
    const out = {}, co = new Set(dx.map(rpKey));
    String(raw || '').split(/[;\n]+/).forEach((x) => {
      const m = /^\s*([A-Z]\d{2}(?:\.\d{1,3})?)(?=[\s*†:–-])/i.exec(x);
      const k = rpKey(cleanDxName(x));
      if (m && co.has(k) && !out[k]) out[k] = m[1].toUpperCase();
    });
    const ma = String(maChinh || '').trim().toUpperCase();
    if (dx.length && /^[A-Z]\d{2}(?:\.\d{1,3})?$/.test(ma) && !out[rpKey(dx[0])]) out[rpKey(dx[0])] = ma;
    return out;
  }
  function uniqList(arr) {
    const out = [], seen = new Set();
    arr.forEach((x) => { const k = rpKey(x); if (k && !seen.has(k)) { seen.add(k); out.push(x); } });
    return out;
  }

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
  function scanGridAdmissions(sh) {
    const rows = mainGridRows();
    const out = { rows: rows.length, items: [], outShift: 0, noTime: 0, hasXuTriCol: false };
    const seen = new Set();
    for (const r of rows) {
      const cells = rowCellsByDesc(r);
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
        khoa: '',
        khamBenhId: rowHiddenId(r, cells, 'KHAMBENHID'), hoSoBenhAnId: rowHiddenId(r, cells, 'HOSOBENHANID'),
        vaoVien: t ? t.getTime() : null
      });
    }
    return out;
  }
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
  function khoaByCodeOrName(val, text) {
    const khoas = readJSON(K_KHOA, []);
    const v = String(val || '').trim(), t = stripVN(text || '');
    const byCode = khoas.find((k) => (KHOA_CODES[k.id] || k.maKhoa) && String(KHOA_CODES[k.id] || k.maKhoa) === v);
    if (byCode) return byCode.tenKhoa;
    if (t) {
      const byName = khoas.find((k) => { const n = stripVN(k.tenKhoa); return t === n || t.includes(n) || khoaNameMatches(text, k.tenKhoa); });
      if (byName) return byName.tenKhoa;
    }
    return '';
  }
  function khoaFromDoc(d) {
    if (!d) return '';
    const sel = d.querySelector('#cboKHOA');
    if (!sel || sel.tagName !== 'SELECT') return '';
    const o = sel.options[sel.selectedIndex];
    if (!o || !isRealOption(o)) return '';
    const k = khoaByCodeOrName(o.value, o.textContent);
    if (k) return k;
    const raw = rpClean(o.textContent).replace(/^\s*\d+\s*[-–:]\s*/, '');
    return raw && !/kham benh/.test(stripVN(raw)) ? rpCap(raw) : '';
  }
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
      dxChinh: v('#txtCHANDOANRAVIEN'), maChinh: v('#txtMACHANDOANRAVIEN'), dxKem: v('#txtCHANDOANRAVIEN_KEMTHEO') || v('#txtCHANDOANRAVIEN_KHAC'),
      mach: v('#txtKHAMBENH_MACH'), nhiet: v('#txtKHAMBENH_NHIETDO'), haH: v('#txtKHAMBENH_HUYETAP_HIGH'), haL: v('#txtKHAMBENH_HUYETAP_LOW'),
      nhipTho: v('#txtKHAMBENH_NHIPTHO'), canNang: v('#txtKHAMBENH_CANNANG')
    };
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
            const inC1 = readJSON(K_KHOA, []).some((k) => rpKey(k.tenKhoa) === rpKey(khoa));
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
    const dxMa = rpMaBenh(dx, [data.dxChinh, data.dxKem, data.cdBanDau].join(';'), data.dxChinh ? data.maChinh : '');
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
      dx, dxMa, chuyenTuyen: false
    };
  }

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

  function caseToReportPatient(c) {
    const d = c.data || {};
    const vao = new Date(caseTime(c));
    const dob = parseDMY(c.ngaySinh);
    let dx = [];
    if (c.chanDoanChinhTen) dx.push(cleanDxName(c.chanDoanChinhTen));
    dx = dx.concat(splitDxList(c.chanDoanKemTheo));
    dx = uniqList(dx.filter(Boolean));
    if (!dx.length) dx = splitDxList(d.chanDoanBanDau);
    const dxMa = rpMaBenh(dx, [c.chanDoanChinhTen, c.chanDoanKemTheo, d.chanDoanBanDau].join(';'), c.chanDoanChinhTen ? c.chanDoanChinhMa : '');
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
      dx, dxMa,
      chuyenTuyen: false
    };
  }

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

  // ===== PowerPoint giao ban: theo file mẫu Mau-giao-ban-khoi-Noi.pptx (khổ 960 x 540 pt, toạ độ dưới đây tính bằng pt) =====
  const RP_ICON = {
    tim: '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',
    lanhDao: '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',
    khoiNoi: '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',
    cacKhoa: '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',
    dieuDuong: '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',
    xQuang: 'iVBORw0KGgoAAAANSUhEUgAAAIAAAACACAYAAADDPmHLAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAAeiSURBVHhe7Z1LjBRVGIUHJDGKoiALMK7BiUaMMRoJr7jRjQt0ZdDEjQ9Qg4+VJr52RljIw8fOxbjRhdEgEt3AIGDiI7rTBUg0YIgCgxJMVB5+p+bvcZqusrum63ZX3ft/yUl11711z/37Hmqmu6eKEcdxHMdxHMdxHMdxHMdxHMdx0uD8+fNL0Cq00hW1tMZLbNlHRi5cuHA1O8bQGXTOlYS01mNae/3L38oDJ0FY+y0KwBF77iQGa39UAZiw5056nFIATtgTJzFY+5MegITxACSOByBxWgE4ac+dxGDtJ/wMkDDZGYDtnsmnTmoQgHEFYAUPjk3uclLB1nxF9n0AT0Z58jLbN9FbtnXFp9bavoJGs8V3HMdxHMdxnK7wbmEOmu+qpebYMoWDtw93oN/QCVetdBwtt2UKByarSZpTT9bYMoWDAOgvS8+ZoVMTWBOxypYpHJh4AGpItvwegHTJlt8DkC7Z8nsAeoP570Ib0QaTHu+y5kbC/IUHoBvM/RCaa+VMQdPl7D842at5MHfhAeiBPVZKB9S12/o0Dq0+eAC6wdz3splt5UzBvlm0jWedGghzFx6AbjB3D0A/YNL0AHzFpigAX2adGghzF3EFAJ8f0TjaW5H2o+0MPcvKmUL7aNuGDljfKqS5H8qKCQw+Ip4A4PEJm4VodoW6RFsrpYPpfaoSdVxjtQQFDxFVANabZeOhlketrGDgITwAdYRaHrOygoGH8ADUEWrxAJQFD/8RUAI8RFy/BKIFPJxVofQLXsc7gBbT+1Ql1YB28jgoeIh4AiDwOYj08ewetnpL1a/2oW2MV/Q2cKv1yTu2lGzOu9FAvl/AR8QVgEB8jfyDoJmCSaMDwNz9o+B+wMQDUEOYu/AAdIO5ewD6AZOmB+A7NkUB+Dbr1ECYu2heABhLF5m8g7aji69nr1q6Pv5ZbIveBTxjffKOrVKqVTX/mr0IFcBYolkBYJy/0d02dHJQ+116Dezl6AvGEY0LgO5QdoUNnRzUPxdVcpMuxhGNDMB8Gzo5qF236k86ACr+Khs6Oah/Hjo++Wr0B+OIxgXgD7TAhk4OXoL51P/75KvRH4wjmhUAwVib2SxCede7Vy78rrRSOlBb3jGBtAi/TWwrgbFE8wJgnGLMvGveQ+hj/Io+B9hxUd9gUs0qvCoYUzQ2AAODuX/BpigAB7JODYS5Cw9AN5i7fxTcD5h4AGoIcxcegG4w98/ZFAVA4WgkzF14ALrB3L9hUxQAXTXUSJi7iCcAeJxGm1DrGv4qpPsArGX4oi+D1lqfvGNnKtVwOisqIHiIqAKwySwbD7W8ZmUFAw8R1Y+AR8yy8fB6PWw1BUOrD1GdATaYZeOhlvVWVjDwEH4GqCOqZbKkcGTLH9kZ4HmzbDzU8pyVFQw8RFQB+Bk9iJbzVP+vkXz71Wp0E+PlXh2kNuuTd2wp2ZyXowfQT6opJHiIqH4EZOB1Vn4V6TxD6n9JK/ocQFfyiLxjZ6KzqmEQ4CXiC0DVMPf9bIoCsC/r1ECYu/AAdIO5+3cB/YCJB6CGMHfhAegGc/cfAf2ASa0CoLmo8hLoX3luAJAu6S5DnV4HEX8A8NalXa+yXYfuRKt6FcetYbuMbdGXQWpTn9zjC6Q5rLM5aW5DAW8RbwDw/B7djy61qdQOzc3m+INNe2DgKeIMAH470bU2hdqjuaIdNv2BgJ+ILwB4fYY6bu9ed5jzZehTKyM4eIm4AoDPUXSdWTcOzR39YuUEBR8RXQCeMtvGohqsnKDgI+IJAB7H2Cw02w5oX4z0ZZG02HbnQvsN6Em0vkep7412eC609+SvGmhXLUHBQ0R1BnjfLDvAX9/YHbZ+Kv6w9llzB7RttK49wzGFZx95ydO69uL/nnUNBh4iqjPAi2bZBvt1TX3H2yztU5t1a4P9pf8ih2Ny/yJJHvKyblNon9qsWxvsf8G6BQMPEVUAnjDLNth/m3XpgLbbrVsb7C99r16OKQrATPwfty7BwENEFYCnzbIN9i9F/1i3Kdin796vt25t0Fb6F7GK/Uv/CCoLHiKqAGw2yzZo0ke2Y5O9/sP2Ff2lT+nLsIftXxY8RFQB2GuWHdCsW6tsQUdMW7TPmjvQWNmgJdAxdngHNAf3LwseIqoA/MXmZrPNhT66xco8e5oL7ctsrFIM278seIh4AiDwGTPbGaMxbLjSDNu/DPiI6AKg7/rvM+vScOy9/cx12P5lwEfEFQCBl26pUvghSxF6MVDfd+Aatn+v4CXCBwAv/b37wAIg8NP9BB+yKXRFfe2YShi2fy/gJ1baFMKByS1ooAFoga9u4nQPDzvuLqp9alOfrHMAhu3/f+ArbrXplIMDR9FL6I0ueh19gHSBxdDAXp+9f4TeNn2ofdYcHHmhofnngb/Q2miN8tZuurTWo9nic6xO6cG/rXLqha35CgVAl0o5CUIIxnX6r+RmxU7zYO1PKgAD/W3VqQ+s/YSfARKmdQbwACSKByBxPACJ0wrAhD130uOUAnDEnjiJwdofVQC22nMnMbT2+iRQ/43KGPoTOWlwBr2rtc++DxDs0F+76oIHafr176541FrfpbbsjuM4juM4juM4juM4juM4juNEzcjIv5yS+sLpAInlAAAAAElFTkSuQmCC',
    sieuAm: 'iVBORw0KGgoAAAANSUhEUgAAAIAAAACACAYAAADDPmHLAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAAQgSURBVHhe7d2/ThRRFMdxXEtsNAG1xgp8B7TTRAtpSIhooSJ/YpTIa4iPoImJMVGfQCjAlsrEaEFPIgEtpAEC/u7uobIZZg4zd/Z8P8nJZk3uvWfP/HCX3WQZAAAAAAAAAAAAAAAAAABfx8fHHdW5mqtjx6NuR0dHQ7oAM7p9o/qiWlet1VzpzBX18dZ6GbL2cJY06CnVpoaeldST6r61ibOgAT+3eWdLPS5au/CkwY6rDmzO2VKPh7q5YW3Dgwba0WDT820rqNdV3fAi0YsGOqra7403f+r1QDVm7aMqDXPSZtsa6nna2kdVGuaszbU11POCtY+qNMx5m2trpJ6tfVSlYc7ZXFuDADgiAMERgODKBEBr9lS7TrVn2xamNQTAi4ZZJgBLqktOtWTbFqY1BMCLhlnmKWDGllem85/YnoURAEdlAuB5AZo+PzwCEBwBCI4ABEcAgiMAwRGA4AhAcAQgOAIQHAEIjgAERwCCIwDBEYDgCEBwBCA4AhAcAQiOAARHAIIjAMFpmA9sroURgBrpwQ6q7qkW0rCc66nqvc21MK3p6wBo/2HVLdWj1F+Nla5xutaDJ42M6PFu9B52PtRXXwZAW1/R3q9UW72TGrOhHkbScD7aP2TF8wJorywCoD3HVN/siMapl8+pqV92PyueF0B7NR4A7Zf+y/9h22dB/Wynxn7b/ax4XgDtlUMAlm3rnPxJje3YnayoL7fv6Gk6ANprSLVtW2dDPe3mHIA5m19laS/btjCt8QzAbds2K+or6wDctflVpr2aDsBj2zYr6ivPAKinbZXbt3drr6YDkOW3pKmvbgCyexGonl7b7Fxov6YDcOrza9J9EZjVr4Hq56fqss3ORZkLoDV9HwD11f018JPdb5x6+a66bnNzU+YCaE2EAHTfCGr8rWD1sKVaVl21mbnSvgTgf+mt4GsnDaYPgyZUz1Tpw4L5Gurkg6c7quFuI2cknWMPujCtaTQAWvMhrUt9OFaaebrGEzrigrXX//SA2xiAh7YcVbU0AG7nh0cAgiMAwRGA4AhAcAQgOAIQHAEIjgAERwCCIwDBEYDgCEBwBCA4AhAcAQiOAARHAIIjAMERgOAIQHAEILgyF0D449X9ouRPYPqT8xc9Snu91O2pEABHJQOwp9pxqr+2bWFaQwC8aJhlngIaRQAcEYDgCEBwaZg219YgAI40zFmba2uoZ7evyQtPw5y0ubaGep629lGVhjmq2rfZZk+9HqjGrH1UpZl2NNCV3njzp15XddOx9uFBQx1XHfZGnK/Uo+qmtQ1PGuwLm3O21OOitYuzoAFPqTZt3tlIPal44VcHDTp9e3f6UzbvVGuqr6r1miudmc5OPaRe3L4aF6egH76O6rzd1lndM60NAAAAAAAAAAAAAAAAAKhsYOAfTBZoi6njTj8AAAAASUVORK5CYII=',
    xetNghiem: 'iVBORw0KGgoAAAANSUhEUgAAAIAAAACACAYAAADDPmHLAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAAgaSURBVHhe7Z1pqFVlFIYdy5yHMhPJKRuwoIQwKwgEIcLoRwRSCYFZVGZGmhBGQVEQUVFIEBjNUhkEkVCg0agWlRUWWVY4YZoDWmqW2rPufg1/WN6z1z5n732+9cDi0x/7/dZ619J77j7nfLtLVTh8+HCvQ4cO3UYsIzYR29ssrCar7Q5q7a2yAwNDRmHMx6xJQK2fEKNVftrgR1/MWJFZkw7UvIqlr2xIF4y4PbMkPah9tmxIEzzojgkfZHakh2rvLjvSAwP6EZsyO9KD2jcT/WVHeuDBIAzYkdmRHtS+kxgsO9IDD2wAtmd2pIcNfwxADEDyAxA/AlKF4u1F4Gb5kRxWO5H0i8D4NTDlXwMNTIgbQSmDD3ErOHUwYzSR1JtBLGNUfmBgiL0dPIuwt0ztxZH9imSvkg91uJYDuxZMw7QaDiR2sbr2ZzEN07OalhNziD4qOzgWmDYAkwazjmHN/Wsi124j7H+XwTnjTGR2ZWqNw/U2fGNNi78OILqqxKAzYFwfIveNIq7dwpL7wxdcOxCNnR1iOeBaG974OZ8XzHPdKeTaX1kGSq5huH6odwCIdG/0eMHDGICUwcMYgJTBwxiAlMHDGICUwcMYgJTBwxiAlMHDGICUwcMYgJTBwxiAlMHDGICUwcMYgJTBwxiAlMHDGICUwcMYgJTBwxiAlMHDGICUwcMYgJTBwxiAlMHDGICUwcMYgJTBwxiAlMHDGICUwcMYgJTBwxiAlMHDGICUwcMYgJTBwxiAlMHDGICUwcMYgJTBwxiAlMHDGICUwcMYgJTBwxiAlMFDOyvot8zOxuHasgfAhjf3/smDgXZQk6cBpQ4A2AlhQyQXNArmzSM8x7SV/T+AMV9yQSNgnOuINgONrSyuAeB6bw67Wc6WZNBZMO7NzML8oLGe6CfJhkHCXoTmfg1yBDTekmTQGfDsmsw6Hxi/kqWHZBuGa09A4+sOMSfoTJNs8H/glf2rW5fZ5gOdxyWbGzSelpwLdH5mOVmywX+BUU9klvlA5wAxQbK5QeNi4m/JukDnSckGxwKDJhF/yi8X6CyUrBu0npWsC3RsKC+RbHA0+GM/b+0YdTfo2Iu/oZJ2g9YIopBH26CzkjhR0sERMGWOPHKD1nTJFgaaMyXvBq27JBsYeGLHwue+53806CxlKfxYdjTt+UbLOzbxY3cIz5B0gBmvyhgX6Owhxku2cNCeQOzVdi7QeV2yaYMRV8kTN2jdK9mmwR4PaTs3aF0t2TTBgP7E9/LDBTqrWXI/HKKzsI896/C7bFcf6PzAMkjS6YEBj2RW+EDnIDFFsk2HvaZqazdoPSrZtKDwC4l98sEFOosk2zLYc7G2d4HOfmKiZNOAuntQ9PuZBT7QsadxDZd0y2DrUey7LcvCBzofsfSUdPtDwbdkpftBa4ZkWw57F/bUU7RmSba9odbTKdY+qOEGnWUspT17l717ksOHHck4QccecTdS0u0LRb6oml2gs5e4QLKlQQ4Tif1KywU6r0i2PaHAK1SrG7QelGzpkMtjSssNWldKtr2gNntI9JqsTB/ofEvk/qRP0ZCSfYbhxyw7H6qtv6TbB4p6QDW6QWuqZCsDaRXyKSaD+h6WbHtATedT1B9ZeT7QeVmylYPc3lCaLtDZR7g/zFIJqKcbxbybleYDnUq/Uia3cYTnewT/gk6pv+EUBoXMyEryg9ZMyVYWcizs3gDcJNl6ghnDiU0qxgU69kmaU/jjQGJQRcNyG0aeX7C6QWcLMUJ21g+SX6Ra3KC1m9hKbK94WI57lHYRPCc76wUmTCEOqoggJ3hoXC5b6wF59ybpr7ISAi94aV9O6St7qw8JL8hSD4oCT++TvdWGRMcT9oXIoEDw9HfiPNlcXUjybeUcFAzevsNS+CeeC4MEp2epBk3kBtldLWi+HaawXkkGTQKPN7AMk+3VgcQK+RZtcHzw+hnZXg1I6DKikG/QBsfHvCYmy/5yIZ9eJPNZllrQKvD8c+IktaE8SOJu5RS0GLy/R20oBxI4izxchygF+cF/e3/kHLWj9bC5+yCnwAc9KOcAKjaephyCkqEX16otrYENhxB26FFQAejFLyytO4CKDQs5yCkoDnrylNrTXNjIDnI6oH2DikBP/mK5VG1qDmxgBzmt6NgxqBz0ZhXRvAOoEL9TewUVhR7NVbuKBeGxRCEHOQVNxQ6gGqe2FQeiL2mDoOLQq8VqWzEgeBERb/bUBOsVMUnt84PYC9IOaoL1TO3zgdBpxA7pBjXBekb4j85B5HppBjXDeqc25geRhdILaob1Tm3MBxpdEXkvkwvqBr2zs427qZ2Nw8X2DR87zTKoIfRuLUv+01O52B7caE/eCmqIepf/wZV2MSLup2YF5UDv7M5t/rOIEbCDkeOz/jWF3m2wHqqdjYOGHen6aSYX1A16t4ol92PzOkDk+UwuqBv0zn83EJG50gtqBr2bpzbmBx074s0+bRLUCHpmbwj5j5pDy455s0ewBjWCntnP/2KOmUPsxkw2qAv07Ga1zw9ifQi7qxTUAHq1jij2LGUE44sgNYFeXae2FQvar2VbBFWF5i9Ru4oHcTsF5BvtFVQMerOGOFXtag5sYKeAbdSeQUWgJ/bA7NacIsZ+dm+gkIcnBn7oxVriXLWnNbDhSCKOhCsZerCUGK22tB42v5X4SfkELQLP7Z2+2WpDuZCPHZE+n7AzbYMmYh4TC4jqHSNPfnZg1GTW+1mXEF8SGwk7Rt0+phzR+TDPzLvVxBJ5at72kt0F0KXLP9jmeSaEcBSDAAAAAElFTkSuQmCC',
    keToan: 'iVBORw0KGgoAAAANSUhEUgAAAIAAAACACAYAAADDPmHLAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAATjSURBVHhe7Z1BThRREIZZ4kbEkBg36NKVXkE8gx4D76ExxrV6ATF4G9CFHgAUMVGjK/Cr6SIhhIDd1cPrmvq/pPJmwfurU/8/JMx0P5YiHB0d3aE2qXfUDrVHHajmWjbjnePj4y3WTda7bsfVQeNb1HPqKxcgGoIHFopX1G23Z77QaIP66P3FRMCTT9Qjt2k+0OAx9ct7iomBN79Znrhd44K4vfOtgZgw5pF55baNA7priH7pWoip416tuX1xEHzRSYssmGduXwy01hE77GRFFtyzdbdxOAg97SRFNsw7t3E4iGy7nkgG3n1wG4eBxjIiu52cyIZ5R11zO/uDxgoCe52cyAbe7bOsup39sc2IfJ+piXTg3SF10+3sDxoWgINOTmTD3rwKQGEmFQB0/voFqS6vvz62EK7VPgBovKEe2MWo/qtsVm98fINBo30A2P/W5URPoiFoHgD22q+yey4nemKzY4Z/ZsMcwBQCYH9Crric6Anzu05966bZH5s/1TYAoQsoDiNsO380FICGMEIFoDKMUAGoDCNUACrDCBWAyjBCBaAyjFABqAwjVAAqwwgVgMowQgWgMoxQAagMI1QAKsMIFYDKMEIFoDKMUAGoDCNUACrDCBWAyjBCBaAyjFABqAwjVAAqwwgVgMowQgWgMoxQAagMI8wfABY9GDIQ5mcPhqQOgB4NC2CzY4Z5Hw0z2K+HQwfC7HI/HHoCGq+p+7xcVV1eNiubGa9DoDGNABjo2AERZ8++V51fi3VAhGiDAlAcBaA4CkBxFIDiKADFUQCKowAURwEojgJQHAWgOApAcRSA4igAxZlUANDp8/8CRvk69DSmeabHRbUQ/V2rfQDQ6Pv/AkY5L/8E03LN83qdVwvRH432AWD/4FvCRhpC2f7sbxsA9oZuCrW9aERuiqzev3kAQreFsz98Xj5L6f5U2wBELgAJ9W/YXwYoADKgcn8ZoADIgMr9ZYACIAMq95cBCkD8AliiH4Sk7k+VDoA+iq0cAIP9+jJmIEjkD4CBRq/zAexnbQ+vR6FVfzQUgBPQ6XM+gP3qHhXTPNPjohqlPzoKQGWiBiChAGQmagASCkBmogYgoQBkJmoAEgpAZqIGIKEAZCZqABIKQGaiBiChAGQmagASCkBmogYgoQBkJmoAEgpAZqIGIKEAZCZqABIKQGaiBiChAGQmagASixMAdPR8fk+QWIwAoKHn8weARP4AsF+3hA0EidwBYG/rmzJb9y8fAD2fXz0AkQtAQv0VAPXv1PoT7S8DFAAZULm/DFAAZEDl/jJAAZABlfuPcgEspc8HYEl7PsEYAaj+UXDqj6LDATDYX/bLIKNlf/a3D4CBRsnzAU5o1R+NaQTAQKfc+QCnMc0zPS6qUfqjM50AiKtHASjOWAGwP2VEQvDuMBqAGwjsdXIiG3i3z7LqdvaHzcuI7MzURDrwbpdl2e0cBiLbnZzIhnnnNg4HkaeuJ5Jh3rmNw0FnnfoxUxSZMM/W3cYYJOlFpymyYJ65fXHQW0Pwcyctpg5efWFZc/vGAcGHCP+edRCTxTyiNty2cUH4MfXTe4mJ4W/QJ27XfLB0UR+7lmIqmCfmjds0X2h0i3pGffX+ohF4YN8evjRP3J6rg/53aWyfE2yx7lL7lH0BoZpf2Yxt1u+pTfPA7RjA0tI/ZRJPn7gwsAYAAAAASUVORK5CYII='
  };
  const RP_KHOA_TEN = { hscc: 'Hồi sức cấp cứu – Chống độc', tn: 'Truyền nhiễm', nhi: 'Nhi', noi: 'Nội' };
  const rpKhoaDep = (k) => RP_KHOA_TEN[inpatientKhoaKey(k)] || rpClean(k).replace(/^khoa\s+/i, '') || '—';
  const rpKhoaNgan = (k) => (inpatientKhoaKey(k) === 'hscc' ? 'HSCC' : rpKhoaDep(k));

  // PowerPoint không tự co chữ khi mở file mới tạo, nên phải đo chữ và tính cỡ ngay lúc xuất
  let rpCtx = null;
  function rpDoRong(text, size, bold, italic) {
    if (!rpCtx) rpCtx = document.createElement('canvas').getContext('2d');
    rpCtx.font = `${italic ? 'italic ' : ''}${bold ? 'bold ' : ''}100px Calibri, Carlito, Arial`;
    return rpCtx.measureText(text).width * size / 100 * 1.015;
  }
  function rpSoDong(runs, width, size) {
    let n = 1, x = 0, w = 0, sp = 0;
    const chotTu = () => {
      if (!w) return;
      if (x && x + sp + w > width) { n++; x = w; } else x += (x ? sp : 0) + w;
      while (x > width) { n++; x -= width; }
      w = 0;
    };
    runs.forEach((r) => {
      const o = r.options || {};
      String(r.text || '').split(/( +)/).forEach((t) => {
        if (!t) return;
        if (t[0] === ' ') { chotTu(); sp = rpDoRong(' ', size, o.bold, o.italic); } else w += rpDoRong(t, size, o.bold, o.italic);
      });
    });
    chotTu();
    return n;
  }
  const RP_LINE = 1.2207;
  function rpCoChu(paras, width, height, max, min, sauDoan) {
    for (let z = max; z > min; z -= 0.5) {
      const cao = paras.reduce((t, p) => t + rpSoDong(p, width, z) * z * RP_LINE, 0) + (paras.length - 1) * (sauDoan || 0);
      if (cao <= height) return z;
    }
    return min;
  }

  function buildGiaoBanPptx(rp) {
    const Lib = (typeof PptxGenJS !== 'undefined') ? PptxGenJS : (window.PptxGenJS || null);
    if (!Lib) throw new Error('Chưa nạp được thư viện PowerPoint (PptxGenJS). Kiểm tra mạng tới cdn.jsdelivr.net.');
    const C = RP_COLORS;
    const NB = '\u00a0';
    const pptx = new Lib();
    pptx.layout = 'LAYOUT_WIDE';
    pptx.title = 'Giao ban khối Nội';
    pptx.theme = { headFontFace: RP_HEAD_FONT, bodyFontFace: RP_BODY_FONT };
    const at = (x, y, w, h) => ({ x: x / 72, y: y / 72, w: w / 72, h: h / 72 });
    pptx.defineSlideMaster({
      title: 'GIAOBAN_CONTENT',
      background: { color: C.white },
      slideNumber: Object.assign(at(885.6, 504, 43.2, 21.6), { fontFace: RP_BODY_FONT, fontSize: 10, color: C.muted, align: 'right' })
    });
    const chu = (s, text, x, y, w, h, opt) => s.addText(text, Object.assign(at(x, y, w, h), { fontFace: RP_BODY_FONT, margin: 0, valign: 'middle', lang: 'vi-VN' }, opt));
    const the = (s, x, y, w, h, color, r, vien) => s.addShape(pptx.ShapeType.roundRect, Object.assign(at(x, y, w, h), { fill: { color }, line: { color: vien || color, width: 1 }, rectRadius: r / 72 }));
    const anh = (s, key, x, y, size) => s.addImage(Object.assign(at(x, y, size, size), { data: 'image/png;base64,' + RP_ICON[key] }));
    const title = (s, text, sub) => {
      const z = rpCoChu([[{ text, options: { bold: true } }]], (sub ? 640 : 860) / 1.06, 50, 32, 18);
      chu(s, text, 36, 25.2, sub ? 660 : 888, 54, { fontFace: RP_HEAD_FONT, fontSize: z, bold: true, color: C.primary });
      if (sub) chu(s, sub, 705.6, 25.2, 218.4, 54, { fontSize: 14, color: C.muted, align: 'right' });
    };
    const noiDoan = (paras) => paras.reduce((out, p, i) => {
      p.forEach((r, j) => out.push({ text: r.text, options: Object.assign({}, r.options, (j === p.length - 1 && i < paras.length - 1) ? { breakLine: true } : {}) }));
      return out;
    }, []);
    const sh = rp.shift;
    const all = rp.patients.slice().sort((a, b) => (a.vaoVien ? a.vaoVien.getTime() : 0) - (b.vaoVien ? b.vaoVien.getTime() : 0));

    // Bìa
    {
      const s = pptx.addSlide();
      s.background = { color: C.primary };
      anh(s, 'tim', 57.6, 72, 57.6);
      chu(s, 'GIAO BAN KHỐI NỘI', 65, 176, 835, 114, { fontFace: RP_HEAD_FONT, fontSize: 40, bold: true, color: C.white });
      const d = sh.start;
      chu(s, `Ngày ${pad2(d.getDate())} tháng ${pad2(d.getMonth() + 1)} năm ${d.getFullYear()}`, 65, 277, 835, 26, { fontSize: 20, color: C.white });
    }

    // I. Thành phần trực
    {
      const s = pptx.addSlide({ masterName: 'GIAOBAN_CONTENT' });
      title(s, 'I. Thành phần trực');
      const roles = [
        ['TRỰC LÃNH ĐẠO', 'lanhDao'], ['TRỰC KHỐI NỘI', 'khoiNoi'],
        ['TRỰC CÁC KHOA', 'cacKhoa'], ['ĐIỀU DƯỠNG CHUNG', 'dieuDuong'],
        ['X-QUANG', 'xQuang'], ['SIÊU ÂM', 'sieuAm'],
        ['XÉT NGHIỆM', 'xetNghiem'], ['KẾ TOÁN', 'keToan']
      ];
      roles.forEach(([label, key], i) => {
        const x = i % 2 ? 487.7 : 36, y = 90 + Math.floor(i / 2) * 105, w = 436.3, h = 92;
        const dark = i < 2;
        const ten = rpClean(rp.thanhPhan[key]) || ' ';
        const doan = [[{ text: ten, options: { bold: true } }]];
        let z = 32;
        while (z > 24 && rpSoDong(doan[0], 330, z) > 1) z--;
        z = rpCoChu(doan, 330, h - 26, z, 11);
        the(s, x, y, w, h, dark ? C.primary : C.light, 9.4);
        s.addShape(pptx.ShapeType.ellipse, Object.assign(at(x + 20, y + 18, 56, 56), { fill: { color: dark ? C.accent : C.primary }, line: { color: dark ? C.accent : C.primary, width: 1 } }));
        anh(s, key, x + 33, y + 31, 30);
        chu(s, [
          { text: label, options: { fontSize: 16, bold: true, color: dark ? C.peach : C.muted, breakLine: true } },
          { text: ten, options: { fontSize: z, bold: true, color: dark ? C.white : C.ink } }
        ], x + 94, y, 330.3, h, { fit: 'shrink' });
      });
    }

    // II. Tình hình bệnh nhân
    {
      const s = pptx.addSlide({ masterName: 'GIAOBAN_CONTENT' });
      title(s, 'II. Tình hình bệnh nhân');
      const stats = [
        [String(rp.soTuVong || 0), 'Tử vong', false],
        [String(rp.soChuyenTuyen || 0), 'Chuyển viện', false],
        ['0', 'Xin về', false],
        [String(all.length), 'Bệnh nhân vào', true]
      ];
      stats.forEach(([n, label, hi], i) => {
        const y = 92 + i * 104;
        the(s, 36, y, 226, 93, hi ? C.accent : C.light, 11.4);
        chu(s, n, 46, y, 52, 93, { fontFace: RP_HEAD_FONT, fontSize: n.length > 2 ? 26 : 36, bold: true, color: hi ? C.white : C.primary });
        chu(s, label, 103, y, 156, 93, { fontSize: 32, bold: true, color: hi ? C.white : C.ink, lineSpacingMultiple: 0.85 });
      });
      const vao = {};
      all.forEach((p) => { const k = inpatientKhoaKey(p.khoa); if (k) vao[k] = (vao[k] || 0) + 1; });
      const hc = rp.hienCo;
      const cats = [['Nội', 'noi'], ['Truyền nhiễm', 'tn'], ['Đông Y', 'dongy'], ['Nhi', 'nhi'], ['HSCC', 'hscc']]
        .map(([ten, k]) => [ten, Number(hc[k]) || 0, vao[k] || 0]).sort((a, b) => b[1] - a[1]);
      const total = cats.reduce((a, b) => a + b[1], 0);
      the(s, 276, 92, 648, 405, C.white, 9, 'C9D6D9');
      chu(s, [
        { text: 'Bệnh nhân hiện có – toàn khối Nội: ', options: { color: C.ink } },
        { text: String(total), options: { color: C.accent } }
      ], 292, 98, 616, 44, { fontSize: 32, bold: true });
      // Chú thích nằm ở góc dưới phải: trục phải đủ dài để cột của 2 khoa cuối không chạm vào
      const truc = Math.max(1, Math.ceil(cats[0][1] * 1.1), 2 * Math.max(cats[3][1], cats[4][1], ...cats.map((c) => c[2])));
      s.addChart(pptx.ChartType.bar, [
        { name: 'Hiện có', labels: cats.map((c) => c[0]), values: cats.map((c) => c[1]) },
        { name: 'Vừa vào', labels: cats.map((c) => c[0]), values: cats.map((c) => c[2]) }
      ], Object.assign(at(288, 144, 624, 347), {
        barDir: 'bar', barGrouping: 'clustered', barGapWidthPct: 22, chartColors: [C.primary, C.accent],
        layout: { x: 0.0064, y: 0.0115, w: 0.9167, h: 0.9885 },
        catAxisOrientation: 'maxMin', catAxisLabelFontFace: RP_BODY_FONT, catAxisLabelFontSize: 32, catAxisLabelColor: C.ink, catAxisMajorTickMark: 'none',
        valAxisHidden: true, valAxisMinVal: 0, valAxisMaxVal: truc, valGridLine: { style: 'none' },
        showValue: true, dataLabelFontFace: RP_BODY_FONT, dataLabelFontSize: 32, dataLabelFontBold: true, dataLabelColor: C.ink, dataLabelPosition: 'outEnd', dataLabelFormatCode: '0',
        showLegend: true, legendPos: 'r', legendFontFace: RP_BODY_FONT, legendFontSize: 32, legendColor: C.ink
      }));
    }

    // Tổng hợp bệnh nhân
    {
      const byKhoa = new Map();
      all.forEach((p) => { const k = rpKhoaDep(p.khoa); byKhoa.set(k, (byKhoa.get(k) || 0) + 1); });
      const statList = [...byKhoa.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
      const maCua = (p) => (p.dx || []).map((t) => (p.dxMa || {})[rpKey(t)] || '');
      const duMa = all.length > 0 && all.every((p) => maCua(p).every(Boolean));
      const coSo = all.some((p) => p.soVV);
      const COLS = (coSo ? ['Số VV'] : []).concat(['Họ tên', 'Giới · Tuổi', 'Vào viện', duMa ? 'Chẩn đoán (mã)' : 'Chẩn đoán', 'Nhập khoa']);
      const CD = COLS.length - 2, LE = 7, BW = 878, HDR = 36, ROW = 37.3, DAY = 497;
      const rows = all.map((p) => (coSo ? [p.soVV] : []).concat([
        p.hoTen, [p.gioiTinh, p.tuoi].filter(Boolean).join(' · '),
        p.vaoVien ? `${fmtHM(p.vaoVien)} – ${fmtDMY(p.vaoVien)}` : '',
        maCua(p).some(Boolean) ? maCua(p).map((m, i) => m || p.dx[i]).join(', ') : (p.dx || []).join('; '), rpKhoaNgan(p.khoa)
      ]).map((t) => String(t || '')));
      const dauTrang = (pi) => (pi === 0 && statList.length ? 156 : 92);
      const chia = (z) => {
        // Tên quá dài thì xuống dòng (tối đa 190 pt), không lấn cột chẩn đoán
        const colW = COLS.map((c, i) => (i === CD ? 0 : Math.min(c === 'Họ tên' ? 190 : 999, Math.max(rpDoRong(c, z, true), ...rows.map((r) => rpDoRong(r[i], z)))) + 2 * LE + 2));
        colW[CD] = BW - colW.reduce((a, b) => a + b, 0);
        const pages = [[]];
        let y = dauTrang(0) + HDR;
        rows.forEach((cells) => {
          const h = Math.max(ROW, ...cells.map((t, i) => rpSoDong([{ text: t }], Math.max(60, colW[i] - 2 * LE), z) * z * RP_LINE + 6));
          if (pages[pages.length - 1].length && y + h > DAY + 1) { pages.push([]); y = dauTrang(1) + HDR; }
          pages[pages.length - 1].push({ cells, h });
          y += h;
        });
        return { z, colW, pages };
      };
      // Chữ to nhất (20 → 15) mà không làm tăng số trang
      const cach = [20, 19, 18, 17, 16, 15].map(chia).filter((c) => c.colW[CD] >= 150);
      if (!cach.length) cach.push(chia(14));
      const itNhat = Math.min(...cach.map((c) => c.pages.length));
      const { z, colW, pages } = cach.find((c) => c.pages.length === itNhat);
      pages.forEach((trang, pi) => {
        const s = pptx.addSlide({ masterName: 'GIAOBAN_CONTENT' });
        title(s, `Tổng hợp ${all.length} bệnh nhân${pi ? ' (tiếp)' : ''}`);
        if (!all.length) {
          chu(s, 'Không có bệnh nhân nhập viện trong ca trực.', 36, 187, 888, 58, { fontSize: 24, color: C.muted, align: 'center' });
          return;
        }
        if (pi === 0) {
          const cw = (888 - (statList.length - 1) * 14) / statList.length;
          statList.forEach(([k, n], i) => {
            const x = 36 + i * (cw + 14);
            const zk = rpCoChu([[{ text: k }]], cw - 58, 50, 18, 11);
            the(s, x, 88, cw, 54, C.light, 5.6);
            chu(s, String(n), x + 14, 88, 34, 54, { fontFace: RP_HEAD_FONT, fontSize: n > 9 ? 26 : 36, bold: true, color: C.accent });
            chu(s, k, x + 50, 88, cw - 56, 54, { fontSize: zk, color: C.ink, fit: 'shrink' });
          });
        }
        const top = dauTrang(pi);
        the(s, 36, top, 888, HDR, C.primary, 3.8);
        const le = [3 / 72, LE / 72, 3 / 72, LE / 72];
        s.addTable([
          COLS.map((t) => ({ text: t, options: { bold: true, color: C.white } }))
        ].concat(trang.map((r) => r.cells.map((t) => ({ text: t, options: { color: C.ink } })))), {
          x: 41 / 72, y: top / 72, w: BW / 72, colW: colW.map((w) => w / 72), rowH: [HDR / 72].concat(trang.map((r) => r.h / 72)),
          fontFace: RP_BODY_FONT, fontSize: z, valign: 'middle', margin: le, border: { type: 'none' }, autoPage: false, lang: 'vi-VN'
        });
      });
    }

    // Từng bệnh nhân (kind = 'tv' tử vong, 'cv' chuyển viện: slide trống để điền tay)
    const patientSlide = (p, kind, idx, cnt) => {
      const blank = !!kind;
      const D = blank ? ' ' : '—';
      const nhan = () => ({ bold: true, color: C.primary });
      const dam = () => ({ bold: true, color: C.ink });
      const thuong = () => ({ color: C.ink });
      const s = pptx.addSlide({ masterName: 'GIAOBAN_CONTENT' });
      if (blank) title(s, kind === 'tv' ? 'Bệnh Nhân Tử Vong' : 'Bệnh Nhân Chuyển Viện', cnt > 1 ? `${idx}/${cnt}` : '');
      else title(s, p.hoTen || '(Chưa có tên)', [p.soVV ? `Số VV ${p.soVV}` : '', p.gioiTinh, p.tuoi].filter(Boolean).join(' · '));

      the(s, 36, 94, 178, 403, C.light, 5.5);
      const info = [
        ['Ngày sinh', p.ngaySinh, 108, 60], ['Địa chỉ', p.diaChi, 178, 102],
        ['Vào viện lúc', p.vaoVien ? `${fmtHM(p.vaoVien)} – ${fmtDMY(p.vaoVien)}` : '', 290, 60]
      ];
      info.forEach(([lb, v, y, h]) => {
        chu(s, [
          { text: lb, options: { fontSize: 12, bold: true, color: C.muted, breakLine: true } },
          { text: v || D, options: { fontSize: rpCoChu([[{ text: v || D }]], 156, h - 15, 16, 9), color: C.ink } }
        ], 48, y, 156, h, { valign: 'top', fit: 'shrink' });
      });
      const badgeRed = blank || p.chuyenTuyen;
      const badgeTop = kind === 'tv' ? 'TỬ VONG' : kind === 'cv' ? 'CHUYỂN VIỆN' : (p.chuyenTuyen ? 'CHUYỂN TUYẾN' : 'NHẬP KHOA');
      const badgeVal = blank ? ' ' : (p.chuyenTuyen ? 'Chuyển tuyến trên' : rpKhoaDep(p.khoa));
      the(s, 46, 396, 158, 91, badgeRed ? C.red : C.accent, 7.6);
      chu(s, [
        { text: badgeTop, options: { fontSize: 12, bold: true, color: C.white, breakLine: true } },
        { text: badgeVal, options: { fontSize: rpCoChu([[{ text: badgeVal, options: { bold: true } }]], 138, 66, 16, 10), bold: true, color: C.white } }
      ], 56, 396, 138, 91, { fit: 'shrink' });

      const paras = [
        [{ text: 'Lý do vào viện: ', options: nhan() }, { text: p.lyDo || D, options: thuong() }],
        [{ text: 'Bệnh sử: ', options: nhan() }, { text: p.quaTrinh || D, options: thuong() }]
      ];
      const ts = [];
      if (p.tsBanThan) ts.push(`Bản thân: ${p.tsBanThan}`);
      if (p.tsGiaDinh) ts.push(`Gia đình: ${p.tsGiaDinh}`);
      if (blank) paras.push([{ text: 'Tiền sử: ', options: { italic: true, color: C.muted } }]);
      else if (ts.length) paras.push([{ text: `Tiền sử – ${ts.map((t) => t.replace(/[\s.]+$/, '')).join('. ')}.`, options: { italic: true, color: C.muted } }]);
      const v = p.vitals || {};
      const so = (x) => String(x ?? '').trim();
      const sinhHieu = [
        ['Mạch', so(v.mach), 'l/ph', vitalAbnormal('mach', v.mach, p)],
        ['Nhiệt độ', so(v.nhiet), '°C', vitalAbnormal('nhiet', v.nhiet, p)],
        ['Huyết áp', so(v.haH) && so(v.haL) ? `${so(v.haH)}/${so(v.haL)}` : '', 'mmHg', !blank && haAbnormal(p)],
        ['Nhịp thở', so(v.nhipTho), 'l/ph', vitalAbnormal('nhipTho', v.nhipTho, p)],
        ['Cân nặng', so(v.canNang), 'kg', false]
      ];
      const dongSH = [{ text: 'Triệu chứng lúc vào: ', options: nhan() }];
      sinhHieu.forEach(([ten, gt, dv, bad], i) => {
        dongSH.push({ text: ten.replace(/ /g, NB) + NB, options: thuong() });
        dongSH.push({ text: gt ? gt + NB + dv : (blank ? '…' + NB + dv : '–'), options: bad ? { bold: true, color: C.red } : thuong() });
        dongSH.push({ text: i < sinhHieu.length - 1 ? '; ' : '.', options: thuong() });
      });
      paras.push(dongSH);
      paras.push([{ text: 'Toàn thân: ', options: dam() }, { text: p.toanThan || ' ', options: thuong() }]);
      paras.push([{ text: 'Các bộ phận: ', options: dam() }, { text: p.boPhan || ' ', options: thuong() }]);
      if (!blank && Array.isArray(p.clsTxt) && p.clsTxt.length) {
        const cls = [{ text: 'CLS: ', options: nhan() }];
        p.clsTxt.forEach((c, i) => {
          if (i) cls.push({ text: '; ', options: thuong() });
          cls.push({ text: rpClean(c.t), options: c.red ? { bold: true, color: C.red } : thuong() });
        });
        paras.push(cls);
      }
      const SAU = 7;
      chu(s, noiDoan(paras), 230, 94, 694, 318, { fontSize: rpCoChu(paras, 694, 316, 21, 9, SAU), valign: 'top', paraSpaceAfter: SAU, fit: 'shrink' });

      const cd = p.dx.length ? p.dx.map((t) => { const m = (p.dxMa || {})[rpKey(t)]; return m ? `${m} – ${t}` : t; }).join('; ') : D;
      the(s, 230, 424, 694, 73, C.primary, 6.3);
      chu(s, [
        { text: 'CHẨN ĐOÁN VÀO VIỆN', options: { fontSize: 12, bold: true, color: C.peach, breakLine: true } },
        { text: cd, options: { fontSize: rpCoChu([[{ text: cd, options: { bold: true } }]], 662, 54, 18, 9), bold: true, color: C.white } }
      ], 246, 424, 662, 73, { fit: 'shrink' });
    };
    const blankP = () => ({ hoTen: '', gioiTinh: '', tuoi: '', ngaySinh: '', diaChi: '', vaoVien: null, khoa: '', lyDo: '', quaTrinh: '', tsBanThan: '', tsGiaDinh: '', toanThan: '', boPhan: '', vitals: {}, dx: [] });
    for (let i = 1; i <= (rp.soTuVong || 0); i++) patientSlide(blankP(), 'tv', i, rp.soTuVong);
    for (let i = 1; i <= (rp.soChuyenTuyen || 0); i++) patientSlide(blankP(), 'cv', i, rp.soChuyenTuyen);
    all.forEach((p) => patientSlide(p, '', 0, 0));

    return pptx;
  }

  // PptxGenJS chỉ cho một kiểu nhãn chung cả biểu đồ và không đặt được chỗ chú thích → sửa thẳng XML biểu đồ sau khi tạo
  function rpSuaBieuDo(xml) {
    const i2 = xml.indexOf('<c:ser>', xml.indexOf('<c:ser>') + 1);
    const het2 = xml.indexOf('</c:ser>', i2);
    if (i2 < 0 || het2 < 0) return xml;
    const cot2 = xml.slice(i2, het2).replace(/<c:dLbls>[\s\S]*?<\/c:dLbls>/, (d) => d
      .replace(/formatCode="[^"]*"/, 'formatCode="\\+0;\\-0;0"')
      .replace(/<a:srgbClr val="[0-9A-Fa-f]{6}"\s*\/>/g, `<a:srgbClr val="${RP_COLORS.accent}"/>`));
    let out = (xml.slice(0, i2) + cot2 + xml.slice(het2)).replace(/<c:layoutTarget val="inner"\s*\/>/, '');
    out = out.replace(/<c:legend>([\s\S]*?)<\/c:legend>/, (_, trong) => '<c:legend>' + trong
      .replace(/<c:layout\s*\/>|<c:layout>[\s\S]*?<\/c:layout>/, '')
      .replace(/(<c:legendPos val="[a-z]+"\s*\/>)/, '$1<c:layout><c:manualLayout><c:xMode val="edge"/><c:yMode val="edge"/><c:x val="0.718"/><c:y val="0.689"/><c:w val="0.2445"/><c:h val="0.265"/></c:manualLayout></c:layout>')
      .replace(/<c:overlay val="0"\s*\/>/, '<c:overlay val="1"/>') + '</c:legend>');
    return out;
  }
  async function rpTaoFile(pptx) {
    const blob = await pptx.write({ outputType: 'blob' });
    try {
      const Z = (typeof JSZip !== 'undefined') ? JSZip : (window.JSZip || null);
      if (!Z) return blob;
      const zip = await Z.loadAsync(blob);
      for (const ten of Object.keys(zip.files).filter((n) => /^ppt\/charts\/chart\d+\.xml$/.test(n))) {
        zip.file(ten, rpSuaBieuDo(await zip.file(ten).async('string')));
      }
      return await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' });
    } catch (e) {
      log('⚠ Không chỉnh được màu nhãn biểu đồ, vẫn xuất file: ' + e.message);
      return blob;
    }
  }

  async function exportGiaoBanPptx(rp) {
    const pptx = buildGiaoBanPptx(rp);
    const d = rp.shift.start;
    const fileName = `Giao-ban-khoi-Noi__${pad2(d.getDate())}-${pad2(d.getMonth() + 1)}-${d.getFullYear()}.pptx`;
    const url = URL.createObjectURL(await rpTaoFile(pptx));
    const a = document.createElement('a');
    a.href = url; a.download = fileName; a.style.display = 'none';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    return fileName;
  }

  const K_SYNC       = 'nt3n.sync.v1';
  const K_CASE_HIDE  = 'nt3n.cases.hidden.v1';
  const K_LAST_LOCAL = 'nt3n.cases.lastlocal.v1';
  const K_RP_EXPORTED = 'nt3n.report.exported.v1';
  const K_RP_NAMES    = 'nt3n.report.names.v1';
  const K_REPORT_SHIFT = 'nt3n.report.shift.v1';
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
      const topY = dayRows[0].y;
      const head = rows.filter((r) => r.y > topY && r.y <= topY + 95).flatMap((r) => r.items);
      const found = LICH_COLS.map(([, , re]) => {
        const it = head.find((h) => re.test(stripVN(h.s)));
        return it ? it.x + (it.w || 0) / 2 : null;
      });
      if (found.every((v) => v !== null)) centers = found;
      if (!centers) {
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
  const LICH_TO_ROLE = { lanhDao: 'lanhDao', khoiNoi: 'noi', dieuDuong: 'dieuDuong', sieuAm: 'bs', xQuang: 'kty', xetNghiem: 'xetNghiem', keToan: 'hc' };
  const K_RP_LICH = 'nt3n.report.lich.v1';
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
    try { if (lib.GlobalWorkerOptions && !lib.GlobalWorkerOptions.workerSrc) lib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_URL; } catch (_) {}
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
    return parseLichPages(pages, file.name);
  }

  const caseIdOf = (c) => `${String(c && c.maBN || '').trim()}|${caseTime(c)}`;
  const canSync = () => !!(getCurrentUser() && getCurrentWriteCode());
  const readSync = () => Object.assign({ mauRev: 0, mauSentRev: 0, dirtyCases: {}, dirtyReports: {}, lastSyncAt: 0, lastMsg: '', lastOk: null }, readJSON(K_SYNC, {}));
  const writeSync = (s) => writeJSON(K_SYNC, s);

  let syncTimer = null, syncBusy = false, syncLastAttempt = 0;
  function scheduleSync(delay = 3000) {
    if (!canSync()) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => { syncNow('auto').catch(() => {}); }, delay);
  }
  function markMauDirty() {
    const s = readSync(); s.mauRev = (s.mauRev || 0) + 1; writeSync(s); scheduleSync(3000);
  }
  function markCaseDirty(maBN) { }
  function markReportDirty(key) {
    if (!key) return;
    const s = readSync(); s.dirtyReports[key] = Date.now(); writeSync(s); scheduleSync(2500);
  }
  const hasDirty = (s) => s.mauRev !== s.mauSentRev || Object.keys(s.dirtyReports).length > 0;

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
    Object.keys(all).sort().reverse().slice(4).forEach((k) => { delete all[k]; });
    writeJSON(K_REPORT_SHIFT, all);
    if (dirty) markReportDirty(rep.key);
  }

  function getLastLocalCase() {
    const ma = readJSON(K_LAST_LOCAL, '');
    if (!ma) return null;
    return readJSON(K_CASES, []).find((c) => c.maBN === ma) || null;
  }

  function mergePulledMaus(remote, deletedIds) {
    if (!Array.isArray(remote)) return 0;
    const local = readJSON(K_MAU, []);
    const map = new Map(local.map((x) => [x.id, x]));
    remote.forEach((m) => { if (m && m.id) map.set(m.id, m); });
    (Array.isArray(deletedIds) ? deletedIds : []).forEach((id) => map.delete(String(id)));
    writeJSON(K_MAU, Array.from(map.values()));
    return remote.length;
  }
  function mergePulledCases(remote) {
    if (!Array.isArray(remote) || !remote.length) return 0;
    const hidden = new Set(readJSON(K_CASE_HIDE, []));
    const s = readSync();
    const list = readJSON(K_CASES, []);
    let changed = 0;
    remote.forEach((r) => {
      const c = r && r.data;
      if (!c || !c.maBN || hidden.has(r.caseId)) return;
      const idx = list.findIndex((x) => x.maBN === c.maBN);
      if (idx < 0) { list.push(c); changed++; return; }
      const loc = list[idx];
      if (s.dirtyCases[c.maBN]) return;
      const lu = Number(loc.updatedAt) || 0, ru = Number(c.updatedAt) || 0;
      const st = {
        n1: !!(loc.status?.n1 || c.status?.n1),
        n2: !!(loc.status?.n2 || c.status?.n2),
        n3: !!(loc.status?.n3 || c.status?.n3)
      };
      if (ru > lu) list[idx] = Object.assign({}, c, { status: st });
      else list[idx] = Object.assign({}, loc, { status: st });
      changed++;
    });
    list.sort((a, b) => caseTime(b) - caseTime(a));
    writeJSON(K_CASES, list.slice(0, 200));
    return changed;
  }
  function mergePulledReport(r) {
    if (!r || !r.shiftKey || !r.data) return;
    const s = readSync();
    if (s.dirtyReports[r.shiftKey]) return;
    const loc = getShiftReport(r.shiftKey);
    if (!loc || (Number(r.data.updatedAt) || 0) > (Number(loc.updatedAt) || 0)) {
      saveShiftReport(Object.assign({}, r.data, { key: r.shiftKey }), false, true);
    }
  }

  async function syncNow(reason = 'manual') {
    if (!canSync()) return { ok: false, skipped: true, msg: 'Khách — chỉ dùng dữ liệu trên máy này.' };
    if (syncBusy) return { ok: false, busy: true };
    syncBusy = true;
    syncLastAttempt = Date.now();
    const sentAt = Date.now();
    try {
      const s = readSync();
      const sh = getReportShift();
      const payload = {
        action: 'sync',
        username: getCurrentUser(),
        writeCode: getCurrentWriteCode(),
        since: sh.start.getTime() - 24 * 3600 * 1000,
        pullReportKey: sh.key
      };
      const sentMauRev = s.mauRev;
      if (s.mauRev !== s.mauSentRev) {
        payload.maus = readJSON(K_MAU, []).filter((m) => getMauAuthor(m) !== 'Khách');
        payload.khoas = readJSON(K_KHOA, []);
        payload.deletedIds = readJSON(K_MAU_DEL, []);
      }
      const dirtyMa = [];
      const dirtyKeys = Object.keys(s.dirtyReports);
      if (dirtyKeys.length) {
        payload.reports = dirtyKeys.map((k) => getShiftReport(k)).filter(Boolean)
          .map((rep) => ({ shiftKey: rep.key, updatedAt: Number(rep.updatedAt) || Date.now(), data: rep }));
      }

      const res = await callGoogleSheetAPI(FIXED_GS_URL, payload);
      if (!res || !res.ok) throw new Error((res && res.msg) || 'Google Sheet từ chối đồng bộ');

      const s2 = readSync();
      if (payload.maus && s2.mauRev === sentMauRev) {
        s2.mauSentRev = sentMauRev;
        writeJSON(K_MAU_DEL, []);
      }
      dirtyMa.forEach((ma) => { if ((s2.dirtyCases[ma] || 0) <= sentAt) delete s2.dirtyCases[ma]; });
      dirtyKeys.forEach((k) => { if ((s2.dirtyReports[k] || 0) <= sentAt) delete s2.dirtyReports[k]; });
      s2.dirtyCases = {};
      writeSync(s2);

      mergePulledMaus(res.maus, res.deletedIds);
      mergePulledReport(res.report);

      const s3 = readSync();
      s3.lastSyncAt = Date.now();
      s3.lastOk = true;
      s3.lastMsg = `Đồng bộ lúc ${fmtHM(new Date())}`;
      writeSync(s3);
      if (reason !== 'auto-silent') log('☁ ' + s3.lastMsg);
      try { if (typeof window.__nt3nOnSynced === 'function') window.__nt3nOnSynced(); } catch (_) {}
      return { ok: true };
    } catch (e) {
      const s4 = readSync();
      s4.lastOk = false;
      s4.lastMsg = `Chưa đồng bộ được (${fmtHM(new Date())}): ${e.message} — sẽ tự thử lại`;
      writeSync(s4);
      log('⚠ ' + s4.lastMsg);
      try { if (typeof window.__nt3nOnSynced === 'function') window.__nt3nOnSynced(); } catch (_) {}
      return { ok: false, msg: e.message };
    } finally {
      syncBusy = false;
    }
  }

  function markShiftCasesDirty() {
    const sh = getReportShift();
    const s = readSync();
    const rep = getShiftReport(sh.key);
    if (rep && rep.updatedAt) s.dirtyReports[sh.key] = Date.now();
    s.mauRev = (s.mauRev || 0) + 1;
    writeSync(s);
  }

  function startSyncLoop() {
    if (window.__nt3nSyncLoop) return;
    window.__nt3nSyncLoop = true;
    setTimeout(() => {
      if (!canSync()) return;
      if (!readJSON('nt3n.sync.firstrun.v1', false)) { markShiftCasesDirty(); writeJSON('nt3n.sync.firstrun.v1', true); }
      syncNow('auto-silent').catch(() => {});
    }, 2500);
    setInterval(() => {
      if (!canSync() || syncBusy) return;
      const s = readSync();
      const now = Date.now();
      if (hasDirty(s) && now - syncLastAttempt >= 2 * 60 * 1000) syncNow('auto-silent').catch(() => {});
      else if (now - (s.lastSyncAt || 0) >= 5 * 60 * 1000 && now - syncLastAttempt >= 60 * 1000) syncNow('auto-silent').catch(() => {});
    }, 30 * 1000);
  }

  const RP_ROLES = [
    ['Trực lãnh đạo', 'lanhDao'], ['Trực khối Nội', 'khoiNoi'], ['Trực các khoa', 'cacKhoa'], ['Điều dưỡng chung', 'dieuDuong'],
    ['X-quang', 'xQuang'], ['Siêu âm', 'sieuAm'], ['Xét nghiệm', 'xetNghiem'], ['Kế toán', 'keToan']
  ];
  const RP_HIENCO = [['HSCC', 'hscc'], ['Truyền nhiễm', 'tn'], ['Nhi', 'nhi'], ['Nội', 'noi'], ['Đông Y', 'dongy']];

  const RP_HC_KHOAID = { hscc: '139537', tn: '139539', nhi: '139541', noi: '139538', dongy: '139555' };
  const HC_QUERY = 'NTU02D021.EV001';
  const HC_ROWS = 200, HC_MAX_PAGES = 50, HC_TIMEOUT = 20000;
  function hcPageWins() {
    const out = [];
    const add = (w) => {
      if (!w || out.includes(w)) return;
      try { void w.document; } catch (_) { return; }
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
  async function countKhoaPatients(khoaId) {
    const sess = hcSession();
    let count = 0, raw = 0, excluded = 0, colFound = false, records = null;
    for (let page = 1; page <= HC_MAX_PAGES; page++) {
      const kq = await hcFetchPage(sess, khoaId, page);
      hcRemember(khoaId, kq.rows, page === 1);
      for (const row of kq.rows) {
        raw++;
        const d = hcDischargeInfo(row);
        if (d.hasCol) colFound = true;
        if (d.out) excluded++; else count++;
      }
      if (page === 1 && kq.records != null && kq.records !== '' && !isNaN(Number(kq.records))) records = Number(kq.records);
      const totalPages = Number(kq.total);
      if (!kq.rows.length || !(totalPages > page)) {
        const allOut = raw > 0 && excluded === raw;
        if (allOut) count = raw;
        return { count, raw, excluded, colFound, allOut, records, pages: page };
      }
    }
    throw new Error(`quá ${HC_MAX_PAGES} trang, dừng để tránh đếm sai`);
  }

  function injectStyles() {
    if (document.getElementById('nt3n-style')) return;
    const css = `
      #nt3n-fab { position:fixed; z-index:2147482500; background:#0d47a1; color:#fff; border:2px solid #fff;
        border-radius:8px; padding:6px 10px; font:bold 13px/1.3 Arial,sans-serif; box-shadow:0 3px 10px rgba(0,0,0,.35);
        user-select:none; max-width:340px; }
      #nt3n-fab-head { display:flex; align-items:center; justify-content:space-between; gap:8px; cursor:move; }
      #nt3n-fab-body { margin-top:6px; display:flex; flex-wrap:wrap; gap:4px; }
      .nt3n-btn { border:none; border-radius:4px; padding:5px 9px; font:bold 12px Arial,sans-serif; cursor:pointer; color:#fff; background:#1976d2; }
      .nt3n-btn:hover { filter:brightness(1.08); }
      .nt3n-btn-green { background:#2e7d32; }
      .nt3n-btn-orange { background:#ef6c00; }
      .nt3n-btn-red { background:#c62828; }
      .nt3n-btn-gray { background:#546e7a; }
      .nt3n-btn-light { background:#eceff1; color:#263238; border:1px solid #b0bec5; }
      .nt3n-btn-sm { padding:3px 7px; font-size:11px; }

      #nt3n-overlay { position:fixed; inset:0; z-index:2147482600; background:rgba(0,0,0,.45);
        display:none; align-items:center; justify-content:center; padding:10px; box-sizing:border-box; }
      #nt3n-modal { background:#f5f7fa; width:min(1320px, 98vw); height:min(760px, 95vh); border-radius:8px;
        display:flex; flex-direction:column; overflow:hidden; box-shadow:0 8px 28px rgba(0,0,0,.4);
        font:13px/1.35 Arial,sans-serif; color:#222; }
      #nt3n-mhead { background:#0d47a1; color:#fff; padding:8px 12px; display:flex; align-items:center; justify-content:space-between; gap:10px; }
      #nt3n-mbody { flex:1; display:grid; grid-template-columns: 210px 220px 1fr; min-height:0; overflow:hidden; }
      .nt3n-col { display:flex; flex-direction:column; border-right:1px solid #cfd8dc; background:#fff; min-height:0; }
      .nt3n-col:last-child { border-right:none; background:#f8fafc; }
      .nt3n-col-head { padding:7px 9px; background:#e3f2fd; border-bottom:1px solid #bbdefb; font-weight:bold; color:#0d47a1;
        display:flex; align-items:center; justify-content:space-between; gap:4px; }
      .nt3n-list { flex:1; overflow-y:auto; padding:6px; }
      .nt3n-item { padding:6px 8px; border:1px solid #e0e0e0; border-radius:5px; margin-bottom:5px; cursor:pointer; background:#fff; }
      .nt3n-item:hover { background:#f1f8e9; }
      .nt3n-item.active { background:#e3f2fd; border-color:#1565c0; box-shadow:inset 3px 0 0 #1565c0; }
      .nt3n-item-sub { font-size:11px; color:#546e7a; margin-top:2px; }
      .nt3n-item-acts { display:flex; gap:4px; margin-top:4px; }

      .nt3n-pbar { background:#fffde7; border-bottom:1px solid #ffe082; padding:6px 10px;
        display:flex; flex-wrap:wrap; align-items:center; gap:8px; font-size:12px; }
      .nt3n-badge { padding:2px 7px; border-radius:12px; font-weight:bold; font-size:11px; }
      .nt3n-b-ok { background:#e8f5e9; color:#1b5e20; border:1px solid #a5d6a7; }
      .nt3n-b-warn { background:#fff3e0; color:#e65100; border:1px solid #ffcc80; }
      .nt3n-b-req { background:#ffebee; color:#b71c1c; border:1px solid #ef9a9a; }

      .nt3n-tabs { display:flex; gap:4px; padding:6px 10px 0; border-bottom:1px solid #cfd8dc; background:#eef2f7; }
      .nt3n-tab { padding:6px 14px; border:1px solid #cfd8dc; border-bottom:none; border-radius:5px 5px 0 0;
        background:#e0e7ef; cursor:pointer; font-weight:bold; color:#37474f; }
      .nt3n-tab.active { background:#fff; color:#0d47a1; border-color:#90caf9; }

      .nt3n-form-wrap { flex:1; overflow-y:auto; padding:10px 12px; background:#fff; }
      .nt3n-fld { margin-bottom:8px; }
      .nt3n-fld label { display:block; font-weight:bold; font-size:12px; margin-bottom:3px; color:#263238; }
      .nt3n-fld label .req, .nt3n-lbl .req { color:#d32f2f; }
      .nt3n-fld input, .nt3n-fld textarea, .nt3n-fld select,
      .nt3n-his-table input, .nt3n-his-table textarea {
        width:100%; box-sizing:border-box; padding:4px 7px; border:1px solid #b0bec5; border-radius:3px;
        font:13px/1.3 Arial,sans-serif; color:#222; background:#fff; }
      .nt3n-fld textarea, .nt3n-his-table textarea { resize:vertical; min-height:46px; }
      .nt3n-his-table { display:flex; flex-direction:column; gap:7px; }
      .nt3n-his-split { display:grid; grid-template-columns: minmax(0, 1fr) 265px; gap:12px; align-items:start; }
      .nt3n-his-left { display:flex; flex-direction:column; gap:7px; min-width:0; }
      .nt3n-his-right { display:flex; flex-direction:column; gap:6px; min-width:0; }
      .nt3n-his-row { display:grid; grid-template-columns: 122px minmax(0, 1fr); align-items:center; gap:8px; }
      .nt3n-his-row.align-top { align-items:start; }
      .nt3n-his-row.align-top .nt3n-lbl { padding-top:5px; }
      .nt3n-lbl { font-size:12px; font-weight:bold; color:#263238; text-align:left; line-height:1.25; }
      .nt3n-vital-row { display:grid; grid-template-columns: 108px minmax(0, 1fr); align-items:center; gap:6px; min-width:0; }
      .nt3n-vital-row .nt3n-lbl { margin:0; font-size:12px; font-weight:bold; }
      .nt3n-vital-row input { width:100%; min-width:0; box-sizing:border-box; }
      .nt3n-manual { border:2px solid #ef6c00 !important; background:#fff8e1 !important; }
      .nt3n-ha-wrap { display:grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); align-items:center; gap:4px; }
      .nt3n-icd-main { display:grid; grid-template-columns: 105px minmax(0, 1fr); gap:6px; }
      .nt3n-icd-sub { display:grid; grid-template-columns: minmax(0, 1fr) 150px; gap:6px; align-items:center; }
      .nt3n-note-box { font-size:11px; color:#bf360c; margin-top:4px; line-height:1.35; background:#fff3e0;
        border:1px solid #ffe0b2; padding:5px 8px; border-radius:4px; }

      #nt3n-ctx-menu { position:fixed; z-index:2147482800; background:#fff; border:1px solid #90a4ae;
        border-radius:6px; box-shadow:0 6px 20px rgba(0,0,0,.28); min-width:225px; padding:4px 0;
        font:12.5px/1.35 Arial,sans-serif; color:#222; }
      .nt3n-ctx-hdr { padding:5px 10px; font-weight:bold; color:#0d47a1; background:#e3f2fd;
        border-bottom:1px solid #bbdefb; font-size:12px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:260px; }
      .nt3n-ctx-sec { padding:4px 10px 2px; font-size:11px; font-weight:bold; color:#607d8b; text-transform:uppercase; }
      .nt3n-ctx-item { padding:6px 12px; cursor:pointer; display:flex; align-items:center; gap:6px; }
      .nt3n-ctx-item:hover { background:#e3f2fd; color:#0d47a1; }
      .nt3n-ctx-item.danger { color:#c62828; }
      .nt3n-ctx-item.danger:hover { background:#ffebee; }
      .nt3n-ctx-item.disabled { color:#90a4ae; cursor:not-allowed; }
      .nt3n-ctx-item.disabled:hover { background:transparent; color:#90a4ae; }
      .nt3n-ctx-div { height:1px; background:#e0e0e0; margin:4px 0; }

      #nt3n-mfoot { padding:8px 10px; background:#eceff1; border-top:1px solid #cfd8dc;
        display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px; }
      #nt3n-log-line { font-size:11px; color:#37474f; background:#fff; border-top:1px solid #e0e0e0;
        padding:3px 10px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
      #nt3n-rp-panel { display:none; flex:1; min-height:0; overflow:auto; padding:10px 14px; background:#f5f7fa; box-sizing:border-box; }
      #nt3n-rp-panel * { box-sizing:border-box; }
      .nt3n-rp-top { position:sticky; top:-10px; z-index:2; display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:8px;
        background:#e3f2fd; border:1px solid #bbdefb; border-radius:6px; padding:7px 10px; margin-bottom:8px; }
      .nt3n-rp-title { font-weight:bold; font-size:15px; color:#0d47a1; }
      .nt3n-rp-shift { font-size:12px; color:#263238; margin-top:2px; }
      #rp-s-row { display:block !important; line-height:24px; }
      #rp-s-view { font-weight:bold; cursor:pointer; border-bottom:1px dashed #90a4ae; }
      #rp-s-view:hover { color:#0d47a1; border-bottom-color:#0d47a1; }
      #rp-s-edit { display:none; white-space:nowrap; }
      #nt3n-rp-panel #rp-s-row input.nt3n-sx, #rp-s-row input.nt3n-sx.form-control, #rp-s-row input.nt3n-sx[type=text] {
        display:inline-block !important; float:none !important; flex:none !important; position:static !important;
        width:5.6ch !important; min-width:0 !important; max-width:none !important; height:20px !important; min-height:0 !important;
        margin:0 2px !important; padding:0 3px !important; box-sizing:content-box !important; vertical-align:middle !important;
        font:bold 12px/18px Arial,sans-serif !important; text-align:center !important; color:#263238 !important;
        background:#fff !important; border:1px solid #90a4ae !important; border-radius:3px !important; box-shadow:none !important; }
      #nt3n-rp-panel #rp-s-row input.nt3n-sx.nt3n-sd { width:10.6ch !important; }
      #nt3n-rp-panel #rp-s-row input.nt3n-sx.nt3n-bad { border-color:#c62828 !important; box-shadow:0 0 0 1px #c62828 !important; }
      #nt3n-rp-panel #rp-s-row .nt3n-btn { display:inline-block !important; float:none !important; width:auto !important; margin:0 1px !important; padding:0 7px !important; height:22px !important; line-height:20px !important; vertical-align:middle !important; }
      .nt3n-rp-actions { display:flex; flex-wrap:wrap; align-items:center; gap:6px; }
      .nt3n-rp-sync { font-size:11px; color:#37474f; max-width:420px; }
      .nt3n-rp-stats { font-size:12px; margin:0 2px 8px; }
      .nt3n-rp-card { border:1px solid #cfd8dc; border-radius:6px; padding:8px 10px; margin-bottom:8px; background:#fff; }
      .nt3n-rp-h { font-weight:bold; color:#0d47a1; margin-bottom:6px; }
      .nt3n-rp-note { font-size:11px; font-weight:normal; color:#607d8b; }
      .nt3n-rp-grid2 { display:grid; grid-template-columns:repeat(auto-fit, minmax(280px, 1fr)); gap:6px 16px; }
      .nt3n-rp-row { display:grid; grid-template-columns:125px minmax(0, 1fr); align-items:center; gap:6px; font-size:12px; }
      .nt3n-rp-grid6 { display:grid; grid-template-columns:repeat(auto-fit, minmax(110px, 1fr)); gap:6px 10px; }
      .nt3n-rp-num { display:flex; flex-direction:column; gap:2px; font-size:11px; font-weight:bold; min-width:0; }
      #nt3n-rp-panel input:not([type=checkbox]):not([type=file]) { width:100%; min-width:0; padding:4px 7px; border:1px solid #b0bec5; border-radius:3px; font:12px Arial,sans-serif; }
      #nt3n-rp-panel input[type=file] { font-size:12px; max-width:100%; }
      .nt3n-rp-list { margin-top:5px; font-size:12px; }
      .nt3n-rp-li { display:flex; justify-content:space-between; align-items:center; gap:6px; padding:4px 7px; border:1px solid #e0e0e0; border-radius:4px; margin-bottom:4px; background:#fafafa; }
      @media (max-width: 900px) {
        #nt3n-mbody { grid-template-columns: 165px 175px 1fr; }
        .nt3n-his-split { grid-template-columns: 1fr; }
      }
    `;
    const st = document.createElement('style');
    st.id = 'nt3n-style';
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

  function initNgoaiTruUI() {
    injectStyles();
    const uiState = readJSON(K_UI, { khoaId: '', mauId: '' });
    let selKhoaId = uiState.khoaId || (readJSON(K_KHOA, [])[0]?.id || '');
    let selMauId = uiState.mauId || '';
    let activeTab = 'kb';
    let curPatient = { maBN: '', hoTen: '', ngaySinh: '', tuoi: '', donViTuoi: 'Tuổi' };

    const fab = document.createElement('div');
    fab.id = 'nt3n-fab';
    fab.innerHTML = `
      <div id="nt3n-fab-head">
        <span>🏥 ${SCRIPT_NAME} v${SCRIPT_VER}</span>
        <button id="nt3n-fab-tgl" class="nt3n-btn nt3n-btn-sm nt3n-btn-light" title="Thu gọn/Mở rộng">▾</button>
      </div>
      <div id="nt3n-fab-body">
        <button id="nt3n-open-ws" class="nt3n-btn nt3n-btn-green">📋 Tạo Phiếu Khám Bệnh</button>
        <button id="nt3n-fab-abort" class="nt3n-btn nt3n-btn-red" title="Dừng toàn bộ quá trình đang chạy & chuyển trang">⛔ Stop</button>
      </div>
      <div id="nt3n-mini-status" style="font:11px Arial,sans-serif;color:#bbdefb;margin-top:4px;max-width:320px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Sẵn sàng</div>
    `;
    document.body.appendChild(fab);
    makeDraggable(fab, fab.querySelector('#nt3n-fab-head'), 'nt3n.fabpos.nt');

    fab.querySelector('#nt3n-fab-tgl').onclick = () => {
      const b = fab.querySelector('#nt3n-fab-body');
      const hidden = b.style.display === 'none';
      b.style.display = hidden ? 'flex' : 'none';
      fab.querySelector('#nt3n-fab-tgl').textContent = hidden ? '▾' : '▸';
    };
    fab.querySelector('#nt3n-fab-abort').onclick = () => cancelAllWorkflow(true);

    const overlay = document.createElement('div');
    overlay.id = 'nt3n-overlay';
    overlay.innerHTML = `
      <div id="nt3n-modal">
        <div id="nt3n-mhead">
          <div style="font-weight:bold;font-size:14px;">🏥 Nhập Viện Nội Trú <span style="font-weight:normal;font-size:12px;color:#ffe082;">v${SCRIPT_VER}</span> <span id="nt3n-origin-tag" style="font-weight:normal;font-size:12px;color:#bbdefb;margin-left:8px;">Design by BS Dũng</span></div>
          <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
            <span id="nt3n-auth-badge" style="background:rgba(255,255,255,.16);padding:3px 8px;border-radius:12px;font-size:12px;">👤 Khách</span>
            <button id="nt3n-btn-report" class="nt3n-btn nt3n-btn-sm nt3n-btn-orange" title="Báo Cáo Trực Ngoài Giờ & xuất PowerPoint giao ban">📋 Báo Cáo Trực (<span id="nt3n-case-cnt">0</span>)<span id="nt3n-rp-badge" style="display:none;margin-left:3px;" title="Ca trực trước chưa xuất PowerPoint">⚠</span></button>
            <button id="nt3n-btn-gsheet" class="nt3n-btn nt3n-btn-sm nt3n-btn-green" title="Đẩy mẫu lên / Tải mẫu từ Google Sheet">☁ Google Sheet</button>
            <button id="nt3n-btn-auth" class="nt3n-btn nt3n-btn-sm nt3n-btn-orange">🔐 Đăng nhập</button>
            <button id="nt3n-close-ws" class="nt3n-btn nt3n-btn-sm nt3n-btn-red">✖ Đóng (Esc)</button>
          </div>
        </div>

        <div id="nt3n-mbody">
          <div class="nt3n-col">
            <div class="nt3n-col-head">
              <span>Khoa Nội trú</span>
            </div>
            <div id="nt3n-list-khoa" class="nt3n-list"></div>
          </div>

          <div class="nt3n-col">
            <div class="nt3n-col-head">
              <span>Mẫu bệnh</span>
              <button id="nt3n-new-mau" class="nt3n-btn nt3n-btn-sm nt3n-btn-green">+ Mẫu mới</button>
            </div>
            <div id="nt3n-list-mau" class="nt3n-list"></div>
          </div>

          <div class="nt3n-col">
            <div class="nt3n-pbar">
              <span><b>BN:</b> <span id="nt3n-p-mabn" style="color:#0d47a1;font-weight:bold;">(chưa chọn)</span></span>
              <span id="nt3n-p-hoten" style="font-weight:bold;"></span>
              <span>Tuổi:
                <input id="nt3n-p-tuoi" type="number" min="0" max="150" style="width:52px;padding:2px 4px;border:1px solid #90a4ae;border-radius:3px;">
                <select id="nt3n-p-dvt" style="padding:2px;border:1px solid #90a4ae;border-radius:3px;">
                  <option value="Tuổi">Tuổi</option>
                  <option value="Tháng">Tháng</option>
                  <option value="Ngày">Ngày</option>
                </select>
              </span>
              <span id="nt3n-ha-badge" class="nt3n-badge nt3n-b-warn">Chưa rõ tuổi</span>
              <button id="nt3n-refresh-bn" class="nt3n-btn nt3n-btn-sm nt3n-btn-light" style="margin-left:auto;">🔄 Đọc lại BN trên lưới</button>
            </div>

            <div class="nt3n-tabs">
              <div class="nt3n-tab active" data-tab="kb">Khám bệnh</div>
            </div>

            <div id="nt3n-pane-kb" class="nt3n-form-wrap">
              <div class="nt3n-his-table">
                <div class="nt3n-his-split">
                  <div class="nt3n-his-left">
                    <div class="nt3n-his-row align-top">
                      <label class="nt3n-lbl" for="f-toanthan">Khám toàn thân</label>
                      <textarea id="f-toanthan" rows="3" placeholder="Tỉnh, tiếp xúc tốt, da niêm mạc hồng..."></textarea>
                    </div>
                    <div class="nt3n-his-row align-top">
                      <label class="nt3n-lbl" for="f-bophan">Khám bộ phận</label>
                      <textarea id="f-bophan" rows="3" placeholder="Tim đều, phổi thông khí rõ..."></textarea>
                    </div>
                    <div class="nt3n-his-row align-top">
                      <label class="nt3n-lbl" for="f-cdbandau">Chẩn đoán ban đầu <span class="req">(*)</span></label>
                      <textarea id="f-cdbandau" rows="2" placeholder="Nhập chẩn đoán ban đầu..."></textarea>
                    </div>
                  </div>

                  <div class="nt3n-his-right">
                    <div class="nt3n-vital-row">
                      <label class="nt3n-lbl" for="f-mach">Mạch (l/p) <span class="req">*</span></label>
                      <input id="f-mach" inputmode="numeric" placeholder="Lưu trong mẫu">
                    </div>
                    <div class="nt3n-vital-row">
                      <label class="nt3n-lbl" for="f-nhietdo">Nhiệt độ (°C) <span class="req">*</span></label>
                      <input id="f-nhietdo" class="nt3n-manual" inputmode="decimal" placeholder="Nhập tay bắt buộc">
                    </div>
                    <div class="nt3n-vital-row">
                      <label class="nt3n-lbl">Huyết áp <span id="nt3n-ha-star" class="req"></span></label>
                      <div class="nt3n-ha-wrap">
                        <input id="f-hah" class="nt3n-manual" inputmode="numeric" placeholder="Trên">
                        <b>/</b>
                        <input id="f-hal" class="nt3n-manual" inputmode="numeric" placeholder="Dưới">
                      </div>
                    </div>
                    <div class="nt3n-vital-row">
                      <label class="nt3n-lbl" for="f-spo2">SpO2 (%) <span class="req">*</span></label>
                      <input id="f-spo2" inputmode="numeric" placeholder="Lưu trong mẫu">
                    </div>
                    <div class="nt3n-vital-row">
                      <label class="nt3n-lbl" for="f-nhiptho">Nhịp thở (l/p) <span class="req">*</span></label>
                      <input id="f-nhiptho" inputmode="numeric" placeholder="Lưu trong mẫu">
                    </div>
                    <div class="nt3n-vital-row">
                      <label class="nt3n-lbl" for="f-cannang">Cân nặng (kg) <span class="req">*</span></label>
                      <input id="f-cannang" class="nt3n-manual" inputmode="decimal" placeholder="Nhập tay bắt buộc">
                    </div>
                  </div>
                </div>

                <div class="nt3n-his-row">
                  <label class="nt3n-lbl" for="f-icdchinh">Bệnh chính <span class="req">(*)</span></label>
                  <div class="nt3n-icd-main">
                    <input id="f-icdchinh" placeholder="VD: I10" style="text-transform:uppercase;font-weight:bold;">
                    <input id="f-tenbenh" placeholder="Ghi chú tên bệnh (tùy chọn – HIS tự lấy theo mã ICD)">
                  </div>
                </div>

                <div class="nt3n-his-row">
                  <label class="nt3n-lbl" for="f-icdphu">Bệnh kèm theo</label>
                  <div class="nt3n-icd-sub">
                    <input id="f-icdphu" placeholder="VD: E11.9, K76.9 (cách nhau dấu phẩy, để trống nếu không có)" style="text-transform:uppercase;">
                    <button id="f-clear-icdphu" type="button" class="nt3n-btn nt3n-btn-sm nt3n-btn-light" style="height:28px;">Xóa trắng Bệnh kèm theo</button>
                  </div>
                </div>

                <hr style="border:none;border-top:2px solid #cfd8dc;margin:10px 0 6px;">
                <div style="font-weight:bold;color:#0d47a1;font-size:13px;margin-bottom:4px;">Hỏi bệnh &amp; Tiền sử</div>

                <div class="nt3n-his-row align-top">
                  <label class="nt3n-lbl" for="f-lydo">Lý do vào viện <span class="req">(*)</span></label>
                  <textarea id="f-lydo" rows="2" placeholder="Nhập lý do vào viện (đồng bộ sang Lý do vào nội trú)..."></textarea>
                </div>
                <div class="nt3n-his-row align-top">
                  <label class="nt3n-lbl" for="f-quatrinh">Quá trình bệnh lý <span class="req">(*)</span></label>
                  <textarea id="f-quatrinh" rows="3" placeholder="Nhập quá trình bệnh lý..."></textarea>
                </div>
                <div class="nt3n-his-row align-top">
                  <label class="nt3n-lbl" for="f-tsbt">Tiền sử bản thân</label>
                  <textarea id="f-tsbt" rows="2" placeholder="VD: Khỏe mạnh / Tăng huyết áp..."></textarea>
                </div>
                <div class="nt3n-his-row align-top">
                  <label class="nt3n-lbl" for="f-tsgd">Tiền sử gia đình</label>
                  <textarea id="f-tsgd" rows="2" placeholder="VD: Khỏe mạnh..."></textarea>
                </div>
              </div>
            </div>

            <div style="padding:6px 10px;background:#e8eaf6;border-top:1px solid #c5cae9;display:flex;flex-wrap:wrap;align-items:center;gap:8px;font-size:12px;">
              <b>🔐 Tài khoản CA:</b>
              <input id="nt3n-ca-user" type="text" autocomplete="off" placeholder="VD: LGG.123456 (trống = giữ mặc định HIS)" style="width:165px;padding:4px 7px;border:1px solid #7986cb;border-radius:4px;font-size:12px;background:#fff;">
              <b>Mật khẩu CA:</b>
              <div style="display:flex;align-items:center;gap:4px;">
                <input id="nt3n-ca-pwd" type="password" autocomplete="off" placeholder="Nhập mật khẩu Smart CA..." style="width:155px;padding:4px 7px;border:1px solid #7986cb;border-radius:4px;font-size:12px;background:#fff;">
                <button id="nt3n-ca-eye" type="button" class="nt3n-btn nt3n-btn-sm nt3n-btn-light" title="Hiện/Ẩn mật khẩu">👁</button>
                <button id="nt3n-ca-clr" type="button" class="nt3n-btn nt3n-btn-sm nt3n-btn-light" title="Xóa Tài khoản & Mật khẩu CA trong phiên">✖</button>
              </div>
              <label style="display:flex;align-items:center;gap:5px;cursor:pointer;font-weight:bold;color:#1a237e;">
                <input id="nt3n-ca-auto1" type="checkbox">
                <span>Tự ký số ở Phiếu Khám</span>
              </label>
            </div>

            <div id="nt3n-mfoot">
              <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">
                <input id="f-tenmau" placeholder="Tên mẫu bệnh..." style="width:175px;padding:5px 7px;border:1px solid #90a4ae;border-radius:4px;font-size:12px;">
                <button id="nt3n-save-mau" class="nt3n-btn nt3n-btn-sm">💾 Cập nhật mẫu</button>
                <button id="nt3n-save-as-mau" class="nt3n-btn nt3n-btn-sm nt3n-btn-light">➕ Lưu mẫu mới</button>
              </div>
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                <button id="nt3n-run-n1" class="nt3n-btn nt3n-btn-green">▶ Nhập Viện</button>
                <button id="nt3n-go-noitru" class="nt3n-btn nt3n-btn-orange" title="Thiết lập phòng Khoa Nội trú → Phòng Hành Chính Nội trú">➡ Hành Chính Nội Trú</button>
                <button id="nt3n-go-dtnt-n1" class="nt3n-btn nt3n-btn-orange" title="Thiết lập phòng Khoa Nội trú → Nội trú → Điều trị nội trú → lọc BN">➡ Điều Trị Nội Trú</button>
              </div>
            </div>
          </div>
        </div>
        <div id="nt3n-rp-panel">
          <div class="nt3n-rp-top">
            <div>
              <div class="nt3n-rp-title">📋 Báo Cáo Trực Ngoài Giờ</div>
              <div class="nt3n-rp-shift" id="rp-s-row">
                📅 Ca trực: <b id="nt3n-rp-shift" style="display:none;"></b><span id="rp-s-view" title="Bấm để sửa giờ, ngày của ca trực"></span>
                <span id="rp-s-edit"><input id="rp-s-start-t" class="nt3n-sx" type="text" inputmode="numeric" maxlength="5" placeholder="17:00" autocomplete="off" title="Giờ bắt đầu (24 giờ, vd 17:00)"><input id="rp-s-start-d" class="nt3n-sx nt3n-sd" type="text" maxlength="10" placeholder="20/12/2026" autocomplete="off" title="Ngày bắt đầu (dd/mm/yyyy)"> → <input id="rp-s-end-t" class="nt3n-sx" type="text" inputmode="numeric" maxlength="5" placeholder="07:00" autocomplete="off" title="Giờ kết thúc (24 giờ, vd 07:00)"><input id="rp-s-end-d" class="nt3n-sx nt3n-sd" type="text" maxlength="10" placeholder="21/12/2026" autocomplete="off" title="Ngày kết thúc (dd/mm/yyyy)">
                  <button id="rp-s-auto" class="nt3n-btn nt3n-btn-sm nt3n-btn-light" title="Về phiên trực gần nhất">↺</button><button id="rp-s-ok" class="nt3n-btn nt3n-btn-sm nt3n-btn-green" title="Lưu (Enter). Esc để bỏ sửa">✓</button>
                </span>
                <span id="rp-s-msg" class="nt3n-rp-note"></span>
              </div>
            </div>
            <div class="nt3n-rp-actions">
              <span id="nt3n-rp-sync" class="nt3n-rp-sync"></span>
              <button id="rp-sync-now" class="nt3n-btn nt3n-btn-sm nt3n-btn-light" title="Đẩy dữ liệu mới lên & tải dữ liệu các máy khác về">↻ Đồng bộ ngay</button>
              <button id="rp-export" class="nt3n-btn nt3n-btn-green">📊 Xuất PowerPoint</button>
              <button id="rp-close" class="nt3n-btn nt3n-btn-sm nt3n-btn-red" title="Đóng (Esc)">✖ Đóng</button>
            </div>
          </div>
          <div id="rp-prev-warn" class="nt3n-rp-card" style="display:none;border-color:#ef6c00;background:#fff3e0;">
            <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;">
              <span id="rp-prev-text" style="flex:1;min-width:200px;color:#bf360c;font-size:12px;"></span>
              <button id="rp-prev-export" class="nt3n-btn nt3n-btn-sm nt3n-btn-green">📊 Xuất ca trước</button>
              <button id="rp-prev-skip" class="nt3n-btn nt3n-btn-sm nt3n-btn-light" title="Không nhắc nữa cho ca này (VD đã xuất ở máy khác)">Bỏ qua</button>
            </div>
          </div>
          <div id="nt3n-rp-stats" class="nt3n-rp-stats"></div>

          <div class="nt3n-rp-card">
            <div class="nt3n-rp-h">I. Thành phần trực <span class="nt3n-rp-note">(làm mới mỗi ca trực)</span></div>
            <div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-bottom:6px;">
              <button id="rp-lich-btn" class="nt3n-btn nt3n-btn-sm" title="Chọn file PDF lịch trực cấp cứu của tháng. Tên trực được điền sẵn theo ngày của giờ Bắt đầu phiên trực, vẫn sửa tay được.">📅 Nhập lịch trực (PDF)</button>
              <button id="rp-lich-view" class="nt3n-btn nt3n-btn-sm nt3n-btn-light" style="display:none;">👁 Xem lịch đã nhập</button>
              <input id="rp-lich-file" type="file" accept="application/pdf,.pdf" style="display:none;">
              <span id="rp-lich-info" class="nt3n-rp-note"></span>
            </div>
            <div class="nt3n-rp-grid2">
              ${RP_ROLES.map(([lb, key]) => `
                <label class="nt3n-rp-row"><b>${lb}</b><input id="rp-tp-${key}" list="rp-dl-${key}" autocomplete="off"><datalist id="rp-dl-${key}"></datalist></label>`).join('')}
            </div>
          </div>

          <div class="nt3n-rp-card">
            <div class="nt3n-rp-h">II. Bệnh nhân hiện có các khoa <span class="nt3n-rp-note">(làm mới mỗi ca trực)</span></div>
            <div class="nt3n-rp-grid6">
              ${RP_HIENCO.map(([lb, key]) => `
                <label class="nt3n-rp-num">${lb}<input id="rp-hc-${key}" type="number" min="0"></label>`).join('')}
            </div>
            <div class="nt3n-rp-hcapi" style="display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;margin-top:6px;font-size:12px;">
              <button id="rp-hc-api" class="nt3n-btn nt3n-btn-sm nt3n-btn-green" title="Gọi lưới Buồng điều trị của HIS cho từng khoa đã tick (chỉ đọc), điền tổng số vào ô. Vẫn sửa tay được.">🔄 Lấy số BN hiện có từ HIS</button>
              <label style="cursor:pointer;"><input type="checkbox" id="rp-hc-all" checked> <b>Cả 5 khoa</b></label>
              ${RP_HIENCO.map(([lb, key]) => `<label style="cursor:pointer;"><input type="checkbox" class="rp-hc-pick" data-k="${key}" checked> ${lb}</label>`).join('')}
            </div>
            <div id="rp-hc-api-info" class="nt3n-rp-note" style="margin-top:2px;"></div>
            <div id="rp-hc-total" style="margin-top:6px;font-size:13px;color:#0d47a1;"></div>
          </div>

          <div class="nt3n-rp-card">
            <div class="nt3n-rp-h">🖥 Lấy BN nhập viện từ lưới HIS</div>
            <div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;">
              <button id="rp-grid-scan" class="nt3n-btn nt3n-btn-sm">🔎 Quét lưới</button>
              <button id="rp-grid-read" class="nt3n-btn nt3n-btn-sm nt3n-btn-green" style="display:none;">📥 Đọc phiếu các BN đã tick</button>
              <span id="rp-grid-info" class="nt3n-rp-note">Lọc lưới HIS hiện đủ BN của ca trực (ngày, số dòng/trang) rồi bấm Quét lưới.</span>
            </div>
            <div id="rp-grid-list" class="nt3n-rp-list"></div>
          </div>

          <div class="nt3n-rp-card">
            <div class="nt3n-rp-h" style="color:#9a031e;">🕯 Tử vong &amp; 🚑 Chuyển viện</div>
            <div style="display:flex;flex-wrap:wrap;align-items:center;gap:12px;">
              <label class="nt3n-rp-num" style="width:150px;color:#9a031e;">Số BN tử vong<input id="rp-tv-count" type="number" min="0" placeholder="0"></label>
              <label class="nt3n-rp-num" style="width:150px;color:#9a031e;">Số BN chuyển tuyến<input id="rp-ct-count" type="number" min="0" placeholder="0"></label>
            </div>
          </div>

          <div class="nt3n-rp-card">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">
              <div class="nt3n-rp-h" style="margin:0;">Bệnh nhân nhập viện trong ca trực</div>
              <button id="nt3n-clear-cases" class="nt3n-btn nt3n-btn-sm nt3n-btn-red" title="Chỉ xóa trên máy này, không xóa trên Google Sheet">Xóa</button>
            </div>
            <div id="nt3n-cases-list"></div>
          </div>
        </div>
        <div id="nt3n-log-line">[Sẵn sàng] Chọn Khoa (Cấp 1) → Mẫu bệnh (Cấp 2) → Nhập Nhiệt độ, Cân nặng, HA rồi bấm ▶ Nhập Viện.</div>
      </div>
    `;
    document.body.appendChild(overlay);

    overlay.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Escape') {
        const pnl = overlay.querySelector('#nt3n-rp-panel');
        if (pnl && pnl.style.display === 'block') { pnl.style.display = 'none'; overlay.querySelector('#nt3n-mbody').style.display = ''; }
        else overlay.style.display = 'none';
      }
    });

    const el = (id) => overlay.querySelector('#' + id);

    function getFormData() {
      const out = {
        khamToanThan: el('f-toanthan').value,
        khamBoPhan: el('f-bophan').value,
        chanDoanBanDau: el('f-cdbandau').value,
        icdChinh: el('f-icdchinh').value.trim().toUpperCase(),
        tenBenh: el('f-tenbenh').value,
        icdPhu: el('f-icdphu').value.trim().toUpperCase(),
        mach: el('f-mach').value.trim(),
        nhietDo: el('f-nhietdo').value.trim(),
        haHigh: el('f-hah').value.trim(),
        haLow: el('f-hal').value.trim(),
        spo2: el('f-spo2').value.trim(),
        nhipTho: el('f-nhiptho').value.trim(),
        canNang: el('f-cannang').value.trim(),
        lyDoVaoVien: el('f-lydo').value,
        quaTrinhBenhLy: el('f-quatrinh').value,
        tienSuBanThan: el('f-tsbt').value,
        tienSuGiaDinh: el('f-tsgd').value
      };
      return out;
    }

    function extractTemplateData() {
      const f = getFormData();
      const out = {
        khamToanThan: f.khamToanThan,
        khamBoPhan: f.khamBoPhan,
        chanDoanBanDau: f.chanDoanBanDau,
        icdChinh: f.icdChinh,
        tenBenh: f.tenBenh,
        icdPhu: f.icdPhu,
        mach: f.mach,
        spo2: f.spo2,
        nhipTho: f.nhipTho,
        lyDoVaoVien: f.lyDoVaoVien,
        quaTrinhBenhLy: f.quaTrinhBenhLy,
        tienSuBanThan: f.tienSuBanThan,
        tienSuGiaDinh: f.tienSuGiaDinh
      };
      return out;
    }

    function clearManualVitals() {
      el('f-nhietdo').value = '';
      el('f-hah').value = '';
      el('f-hal').value = '';
      el('f-cannang').value = '';
    }

    function loadTemplateToForm(mauObj) {
      const d = (mauObj && mauObj.data) || {};
      el('f-tenmau').value = (mauObj && mauObj.tenMau) || '';
      el('f-toanthan').value = d.khamToanThan || '';
      el('f-bophan').value = d.khamBoPhan || '';
      el('f-cdbandau').value = d.chanDoanBanDau || '';
      el('f-icdchinh').value = d.icdChinh || '';
      el('f-tenbenh').value = d.tenBenh || '';
      el('f-icdphu').value = d.icdPhu || '';
      el('f-mach').value = d.mach || '';
      el('f-spo2').value = d.spo2 || '';
      el('f-nhiptho').value = d.nhipTho || '';
      el('f-lydo').value = d.lyDoVaoVien || '';
      el('f-quatrinh').value = d.quaTrinhBenhLy || '';
      el('f-tsbt').value = d.tienSuBanThan || '';
      el('f-tsgd').value = d.tienSuGiaDinh || '';
      clearManualVitals();
    }

    function updateHaBadge() {
      const age = calcEffectiveAgeYears(el('nt3n-p-tuoi').value, el('nt3n-p-dvt').value);
      const b = el('nt3n-ha-badge');
      const star = el('nt3n-ha-star');
      if (age === null) {
        b.className = 'nt3n-badge nt3n-b-warn';
        b.textContent = 'Chưa rõ tuổi (HA chưa xác định)';
        star.textContent = '?';
      } else if (age < 15) {
        b.className = 'nt3n-badge nt3n-b-ok';
        b.textContent = '< 15 tuổi: HA tùy chọn (có thể bỏ qua)';
        star.textContent = '';
      } else if (age <= 18) {
        b.className = 'nt3n-badge nt3n-b-warn';
        b.textContent = '15–18 tuổi: Cảnh báo nếu trống HA';
        star.textContent = '(?)';
      } else {
        b.className = 'nt3n-badge nt3n-b-req';
        b.textContent = '> 18 tuổi: BẮT BUỘC nhập HA';
        star.textContent = '*';
      }
    }

    function refreshPatientInfo() {
      curPatient = readSelectedPatientFromGrid();
      el('nt3n-p-mabn').textContent = curPatient.maBN || '(chưa chọn dòng trên lưới)';
      el('nt3n-p-hoten').textContent = curPatient.hoTen ? ('— ' + curPatient.hoTen) : '';
      el('nt3n-p-tuoi').value = curPatient.tuoi !== null ? curPatient.tuoi : '';
      el('nt3n-p-dvt').value = ['Tuổi', 'Tháng', 'Ngày'].includes(curPatient.donViTuoi) ? curPatient.donViTuoi : 'Tuổi';
      updateHaBadge();
    }

    el('nt3n-p-tuoi').oninput = updateHaBadge;
    el('nt3n-p-dvt').onchange = updateHaBadge;
    el('nt3n-refresh-bn').onclick = refreshPatientInfo;
    el('f-clear-icdphu').onclick = () => { el('f-icdphu').value = ''; };
    el('f-clear-icdphu').title = 'Xóa trắng bệnh kèm theo';

    function switchTab(t) {
      activeTab = t;
      overlay.querySelectorAll('.nt3n-tab').forEach((x) => x.classList.toggle('active', x.dataset.tab === t));
      el('nt3n-pane-kb').style.display = t === 'kb' ? 'block' : 'none';
    }
    overlay.querySelectorAll('.nt3n-tab').forEach((t) => { t.onclick = () => switchTab(t.dataset.tab); });

    function renderKhoa() {
      const khoas = readJSON(K_KHOA, []);
      const maus = readJSON(K_MAU, []);
      if (!khoas.some((k) => k.id === selKhoaId)) selKhoaId = khoas[0]?.id || '';
      writeJSON(K_UI, { khoaId: selKhoaId, mauId: selMauId });

      const box = el('nt3n-list-khoa');
      box.innerHTML = '';
      if (!khoas.length) {
        box.innerHTML = '<div style="color:#78909c;font-size:12px;">Chưa có khoa nào. Bấm "+ Khoa" để thêm.</div>';
        return;
      }
      khoas.forEach((k) => {
        const cnt = maus.filter((m) => m.khoaId === k.id).length;
        const div = document.createElement('div');
        div.className = 'nt3n-item' + (k.id === selKhoaId ? ' active' : '');
        div.innerHTML = `
          <div style="font-weight:bold;">${k.tenKhoa} <span style="color:#1565c0;">(${cnt})</span></div>
        `;
        div.onclick = () => {
          selKhoaId = k.id;
          selMauId = '';
          renderKhoa();
          renderMau();
        };
        box.appendChild(div);
      });
    }

    function closeMauContextMenu() {
      const old = document.getElementById('nt3n-ctx-menu');
      if (old) old.remove();
    }
    document.addEventListener('click', closeMauContextMenu);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMauContextMenu(); });

    function openMauContextMenu(ev, m) {
      closeMauContextMenu();
      const khoas = readJSON(K_KHOA, []);
      const otherKhoas = khoas.filter((k) => k.id !== m.khoaId);
      const author = getMauAuthor(m);
      const allowDel = canDeleteMau(m);

      const menu = document.createElement('div');
      menu.id = 'nt3n-ctx-menu';
      menu.innerHTML = `
        <div class="nt3n-ctx-hdr" title="${m.tenMau}">📄 ${m.tenMau}</div>
        <div class="nt3n-ctx-item act-copy-same">📑 Copy tại cùng khoa</div>
        <div class="nt3n-ctx-div"></div>
        <div class="nt3n-ctx-sec">📋 Copy sang khoa khác</div>
        ${otherKhoas.length
          ? otherKhoas.map((k) => `<div class="nt3n-ctx-item act-copy-to" data-kid="${k.id}">➡ ${k.tenKhoa}</div>`).join('')
          : '<div class="nt3n-ctx-item disabled">(Không có khoa khác)</div>'}
        <div class="nt3n-ctx-div"></div>
        ${allowDel
          ? '<div class="nt3n-ctx-item danger act-ctx-del">🗑 Xóa mẫu này</div>'
          : `<div class="nt3n-ctx-item disabled" title="Cần đăng nhập tài khoản tạo mẫu để xóa">🔒 Không thể xóa (TK: ${author})</div>`}
      `;
      document.body.appendChild(menu);

      const mw = menu.offsetWidth || 230;
      const mh = menu.offsetHeight || 180;
      const left = Math.min(ev.clientX, Math.max(6, window.innerWidth - mw - 8));
      const top  = Math.min(ev.clientY, Math.max(6, window.innerHeight - mh - 8));
      menu.style.left = left + 'px';
      menu.style.top  = top + 'px';

      menu.onclick = (e) => e.stopPropagation();

      const sameItem = menu.querySelector('.act-copy-same');
      if (sameItem) {
        sameItem.onclick = () => {
          const allMaus = readJSON(K_MAU, []);
          const copied = {
            id: uid(),
            khoaId: m.khoaId,
            tenMau: m.tenMau + ' (bản sao)',
            createdBy: getCurrentAuthorLabel(),
            data: JSON.parse(JSON.stringify(m.data || {}))
          };
          allMaus.push(copied);
          writeJSON(K_MAU, allMaus); markMauDirty();
          closeMauContextMenu();
          selMauId = copied.id;
          loadTemplateToForm(copied);
          renderKhoa();
          renderMau();
          log(`📑 Đã copy mẫu "${m.tenMau}" tại cùng khoa.`);
        };
      }

      menu.querySelectorAll('.act-copy-to').forEach((item) => {
        item.onclick = () => {
          const targetKid = item.dataset.kid;
          const targetKhoa = khoas.find((k) => k.id === targetKid);
          if (!targetKhoa) return;
          const allMaus = readJSON(K_MAU, []);
          const copied = {
            id: uid(),
            khoaId: targetKhoa.id,
            tenMau: m.tenMau,
            createdBy: getCurrentAuthorLabel(),
            data: JSON.parse(JSON.stringify(m.data || {}))
          };
          allMaus.push(copied);
          writeJSON(K_MAU, allMaus); markMauDirty();
          closeMauContextMenu();
          renderKhoa();
          renderMau();
          log(`📋 Đã copy mẫu "${m.tenMau}" sang ${targetKhoa.tenKhoa} (Tạo bởi: ${copied.createdBy})`);
        };
      });

      const delItem = menu.querySelector('.act-ctx-del');
      if (delItem) {
        delItem.onclick = () => {
          closeMauContextMenu();
          if (!canDeleteMau(m)) {
            alert('Bạn không có quyền xóa mẫu do tài khoản khác tạo!');
            return;
          }
          if (!confirm(`Xóa mẫu "${m.tenMau}" (Tạo bởi: ${author})?`)) return;
          const allMaus = readJSON(K_MAU, []);
          writeJSON(K_MAU, allMaus.filter((x) => x.id !== m.id)); markMauDirty();
          const dels = readJSON(K_MAU_DEL, []);
          if (!dels.includes(m.id)) { dels.push(m.id); writeJSON(K_MAU_DEL, dels); }
          if (selMauId === m.id) selMauId = '';
          renderKhoa();
          renderMau();
          log(`🗑 Đã xóa mẫu "${m.tenMau}".`);
        };
      }
    }

    function renderMau() {
      const allMaus = readJSON(K_MAU, []);
      const list = allMaus.filter((m) => m.khoaId === selKhoaId);
      const box = el('nt3n-list-mau');
      box.innerHTML = '';
      if (!selKhoaId) {
        box.innerHTML = '<div style="color:#78909c;font-size:12px;">Chọn 1 Khoa Nội trú trước.</div>';
        return;
      }
      if (!list.length) {
        box.innerHTML = '<div style="color:#78909c;font-size:12px;">Chưa có mẫu bệnh cho khoa này.<br>Hãy nhập bên Cấp 3 rồi bấm <b>"Lưu mẫu mới"</b>.</div>';
        return;
      }

      list.forEach((m) => {
        const author = getMauAuthor(m);
        const allowDel = canDeleteMau(m);
        const div = document.createElement('div');
        div.className = 'nt3n-item' + (m.id === selMauId ? ' active' : '');
        div.title = 'Chuột trái: nạp mẫu | Chuột phải: Copy sang khoa khác / Xóa';
        div.innerHTML = `
          <div style="font-weight:bold;display:flex;justify-content:space-between;align-items:center;gap:4px;">
            <span>${m.tenMau}</span>
            ${allowDel ? '' : '<span style="font-size:11px;color:#90a4ae;" title="Mẫu do tài khoản tạo">🔒</span>'}
          </div>
          <div class="nt3n-item-sub">ICD: <b style="color:#d50000;">${m.data?.icdChinh || '—'}</b> • Mạch ${m.data?.mach || '?'} • SpO2 ${m.data?.spo2 || '?'}</div>
          <div class="nt3n-item-sub" style="color:${author === 'Khách' ? '#78909c' : '#1565c0'};">👤 Tạo bởi: <b>${author}</b></div>
        `;
        div.onclick = () => {
          closeMauContextMenu();
          selMauId = m.id;
          writeJSON(K_UI, { khoaId: selKhoaId, mauId: selMauId });
          loadTemplateToForm(m);
          renderMau();
          log(`Đã nạp mẫu "${m.tenMau}" (Tạo bởi: ${author})`);
        };
        div.oncontextmenu = (e) => {
          e.preventDefault();
          e.stopPropagation();
          openMauContextMenu(e, m);
        };
        box.appendChild(div);
      });
    }

    const rpPanel = el('nt3n-rp-panel');
    const rpIsOpen = () => rpPanel.style.display === 'block';
    function openReportPanel(opts = {}) {
      el('nt3n-mbody').style.display = 'none';
      rpPanel.style.display = 'block';
      renderCases();
      if (canSync()) syncNow('manual').catch(() => {});
      if (!opts.noScan && !running) {
        try { if (mainGridRows().length) el('rp-grid-scan').onclick(); } catch (e) { log('⚠ Tự quét lưới chưa được: ' + e.message); }
      }
    }
    function closeReportPanel() {
      rpPanel.style.display = 'none';
      el('nt3n-mbody').style.display = '';
    }
    el('nt3n-btn-report').onclick = () => (rpIsOpen() ? closeReportPanel() : openReportPanel());
    el('rp-close').onclick = closeReportPanel;
    el('rp-sync-now').onclick = async () => {
      if (!canSync()) { alert('Máy đang ở chế độ Khách (hoặc tài khoản chưa có Mã ghi) — chỉ dùng dữ liệu trên máy này.\nĐăng nhập tài khoản có Mã ghi để đồng bộ nhiều máy.'); return; }
      el('nt3n-rp-sync').textContent = '⏳ Đang đồng bộ...';
      await syncNow('manual');
      renderCases();
    };

    const hiddenSet = () => new Set(readJSON(K_CASE_HIDE, []));
    function shiftCases(sh) {
      const hid = hiddenSet();
      return readJSON(K_CASES, []).filter((c) => caseInShift(c, sh) && !hid.has(caseIdOf(c))).sort((a, b) => caseTime(a) - caseTime(b));
    }
    function shiftAdmitItems(rep) {
      return (rep.pkItems || []).filter((p) => inpatientKhoaKey(p.khoa));
    }
    function shiftUnknownKhoaItems(rep) {
      return (rep.pkItems || []).filter((p) => khoaUnknown(p.khoa));
    }

    function renderSyncStatus() {
      const box = el('nt3n-rp-sync');
      if (!canSync()) { box.textContent = '💻 Khách — chỉ dùng dữ liệu trên máy này'; box.style.color = '#607d8b'; return; }
      const s = readSync();
      const pending = hasDirty(s) ? ' · còn dữ liệu chờ gửi' : '';
      box.textContent = '☁ ' + (s.lastMsg || 'Chưa đồng bộ') + pending;
      box.style.color = s.lastOk === false ? '#c62828' : '#1b5e20';
    }

    function renderCases() {
      const sh = getReportShift();
      const rep = ensureShiftReport(sh);
      const list = shiftCases(sh);
      const pk = shiftAdmitItems(rep);
      const unk = shiftUnknownKhoaItems(rep);
      const total = pk.length;
      el('nt3n-case-cnt').textContent = String(total);
      el('nt3n-rp-shift').textContent = sh.label;
      el('rp-s-view').textContent = sh.label;
      fillSessionInputs(sh);
      renderSyncStatus();
      const byKhoa = new Map();
      const addK = (name) => { const k = rpClean(name) || '—'; const key = rpKey(k); const cur = byKhoa.get(key) || { name: k, n: 0 }; cur.n++; byKhoa.set(key, cur); };
      pk.forEach((p) => addK(p.khoa));
      checkPrevShiftExport();
      el('nt3n-rp-stats').innerHTML = (total
        ? `<b>Tổng: ${total} BN nhập viện</b> · ` + [...byKhoa.values()].map((x) => `${x.name} <b style="color:#e36414;">${x.n}</b>`).join(' · ')
        : '<span style="color:#78909c;">Chưa có bệnh nhân nhập viện trong ca trực này.</span>')
        + (unk.length ? ` · <span style="color:#c62828;">⚠ ${unk.length} BN chưa rõ khoa (chưa tính, chọn khoa bên dưới)</span>` : '');
      if (!rpIsOpen()) return;
      renderReportForm(sh, rep, list);
      const box = el('nt3n-cases-list');
      box.innerHTML = '';
      if (!total && !unk.length && !list.length) { box.innerHTML = '<div style="color:#78909c;font-size:12px;">Chưa có ca nào.</div>'; return; }
      const renderRefCase = (c) => {
        const div = document.createElement('div');
        div.className = 'nt3n-item';
        const timeStr = new Date(caseTime(c)).toLocaleString('vi-VN');
        div.innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <div><b>${c.maBN}</b> — ${c.hoTen || '(chưa có tên)'} • <span style="color:#0d47a1;">${c.tenKhoa}</span> <span style="color:#6a1b9a;font-size:11px;" title="Tài khoản làm Phiếu Khám">👤 ${rpEsc(c.createdBy || '—')}</span></div>
            <div style="font-size:11px;">
              <span class="nt3n-badge nt3n-b-ok">Phiếu Khám ✔</span>
              <span class="nt3n-badge ${c.status?.n2 ? 'nt3n-b-ok' : 'nt3n-b-warn'}">Bệnh Án ${c.status?.n2 ? '✔' : '⬜'}</span>
              <span class="nt3n-badge ${c.status?.n3 ? 'nt3n-b-ok' : 'nt3n-b-warn'}">Điều trị ${c.status?.n3 ? '✔' : '⬜'}</span>
            </div>
          </div>
          <div class="nt3n-item-sub">CĐ: ${c.data?.chanDoanBanDau || ''} (<b style="color:#d50000;">${c.data?.icdChinh || ''}</b>) • Vào viện: ${timeStr}</div>
          <div class="nt3n-item-acts">
            <button class="nt3n-btn nt3n-btn-sm nt3n-btn-orange act-go">➡ Sang Nội trú ca này</button>
            <button class="nt3n-btn nt3n-btn-sm nt3n-btn-light act-del" title="Bỏ bệnh nhân này khỏi báo cáo (chỉ trên máy này)">🗑 Xóa</button>
          </div>
        `;
        div.querySelector('.act-del').onclick = () => removeOneCase(c);
        div.querySelector('.act-go').onclick = () => {
          const khoas = readJSON(K_KHOA, []);
          const k = khoas.find((x) => x.id === c.khoaId) || { id: c.khoaId, tenKhoa: c.tenKhoa, maKhoa: c.maKhoa, tenPhong: c.tenPhong };
          startNavToNoiTru(k, c.maBN, c.hoTen);
        };
        box.appendChild(div);
      };
      pk.concat(unk).forEach((p) => {
        const div = document.createElement('div');
        div.className = 'nt3n-item';
        div.innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <div><b>${p.hoTen}</b> · ${[p.gioiTinh, p.tuoi].filter(Boolean).join(' · ')} • <span style="color:#0d47a1;">${p.khoa || '—'}</span>${p.readBy ? ` <span style="color:#6a1b9a;font-size:11px;" title="Tài khoản đọc phiếu từ lưới HIS">👤 đọc bởi ${rpEsc(p.readBy)}</span>` : ''}</div>
            <span style="display:flex;align-items:center;gap:6px;">
              ${p.fromGrid ? `<select class="act-khoa" title="Chọn Khoa nhập viện" style="font-size:11px;padding:1px 3px;border:1px solid ${p.khoa && p.khoa !== '—' ? '#b0bec5' : '#ef6c00'};border-radius:3px;">
                <option value="">— Chọn khoa —</option>
                ${readJSON(K_KHOA, []).filter((k) => inpatientKhoaKey(k.tenKhoa)).map((k) => `<option ${rpKey(k.tenKhoa) === rpKey(p.khoa) ? 'selected' : ''}>${k.tenKhoa}</option>`).join('')}
                ${p.khoa && p.khoa !== '—' && !readJSON(K_KHOA, []).some((k) => rpKey(k.tenKhoa) === rpKey(p.khoa)) ? `<option selected>${p.khoa}</option>` : ''}
                <option value="__other">✎ Khoa khác (không tính)...</option>
              </select>` : ''}
              <span class="nt3n-badge nt3n-b-warn">${p.fromGrid ? '🖥 Từ lưới HIS' : '📄 Từ Phiếu vào viện'}</span>
            </span>
          </div>
          <div class="nt3n-item-sub">CĐ: ${(p.dx || []).join('; ') || '—'} • Vào viện: ${p.vaoVien ? new Date(p.vaoVien).toLocaleString('vi-VN') : '?'}</div>
          <div class="nt3n-item-acts">
            <button class="nt3n-btn nt3n-btn-sm nt3n-btn-light act-del" title="Bỏ phiếu này khỏi báo cáo">🗑 Xóa</button>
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
      if (list.length) {
        const hd = document.createElement('div');
        hd.style.cssText = 'margin:10px 0 4px;font-size:12px;font-weight:bold;color:#546e7a;border-top:1px dashed #b0bec5;padding-top:6px;';
        hd.textContent = `Ca chạy qua script (tham khảo, không tính vào báo cáo): ${list.length}`;
        box.appendChild(hd);
        list.forEach(renderRefCase);
      }
    }
    function removeOneCase(c) {
      if (!confirm(`Bỏ ${c.hoTen || c.maBN} khỏi báo cáo ca này?\n\n• Chỉ xóa trên MÁY NÀY (máy khác và Google Sheet vẫn còn).\n• Ca này sẽ không tải lại về máy này nữa.`)) return;
      const id = caseIdOf(c);
      const hid = readJSON(K_CASE_HIDE, []);
      if (!hid.includes(id)) hid.push(id);
      writeJSON(K_CASE_HIDE, hid.slice(-1000));
      writeJSON(K_CASES, readJSON(K_CASES, []).filter((x) => caseIdOf(x) !== id));
      if (readJSON(K_LAST_LOCAL, '') === c.maBN) writeJSON(K_LAST_LOCAL, '');
      const s = readSync(); if (s.dirtyCases) delete s.dirtyCases[c.maBN]; writeSync(s);
      renderCases();
      log(`🗑 Đã bỏ ${c.hoTen || c.maBN} khỏi báo cáo (trên máy này).`);
    }

    let rpPending = false;
    function renderReportForm(sh, rep, cases) {
      if (!rpPending) {
        const lrow = lichRowForShift(sh);
        let changed = false;
        RP_ROLES.forEach(([, key]) => {
          const i = el('rp-tp-' + key);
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
      if (!rpPending) RP_HIENCO.forEach(([, key]) => { const i = el('rp-hc-' + key); if (i && document.activeElement !== i) i.value = rep.hienCo[key] ?? ''; });
      if (!rpPending && document.activeElement !== el('rp-ct-count')) el('rp-ct-count').value = rep.soChuyenTuyen ?? '';
      if (!rpPending && document.activeElement !== el('rp-tv-count')) el('rp-tv-count').value = rep.soTuVong ?? '';
      fillNameLists();
      updateHcTotal();
    }
    function updateHcTotal() {
      const box = el('rp-hc-total');
      if (!box) return;
      let sum = 0, filled = 0;
      RP_HIENCO.forEach(([, key]) => {
        const v = parseInt((el('rp-hc-' + key) || {}).value, 10);
        if (!isNaN(v) && v >= 0) { sum += v; filled++; }
      });
      box.innerHTML = `Tổng BN hiện có 5 khoa: <b style="font-size:15px;">${sum}</b>` + (filled < RP_HIENCO.length ? ` <span class="nt3n-rp-note">(còn ${RP_HIENCO.length - filled} khoa chưa có số)</span>` : '');
    }
    let rpSaveTimer = null;
    const rpTpEdited = new Set();
    function flushReportFields() {
      clearTimeout(rpSaveTimer);
      rpPending = false;
      const rep = ensureShiftReport(getReportShift());
      RP_ROLES.forEach(([, key]) => { rep.thanhPhan[key] = el('rp-tp-' + key).value.trim(); });
      if (rpTpEdited.size) {
        rep.tpEdited = Object.assign({}, rep.tpEdited);
        rpTpEdited.forEach((k) => { rep.tpEdited[k] = true; });
        rpTpEdited.clear();
      }
      RP_HIENCO.forEach(([, key]) => { rep.hienCo[key] = el('rp-hc-' + key).value.trim(); });
      rep.soChuyenTuyen = el('rp-ct-count').value.trim();
      rep.soTuVong = el('rp-tv-count').value.trim();
      saveShiftReport(rep);
    }
    const saveReportFields = () => {
      clearTimeout(rpSaveTimer);
      rpPending = true;
      rpSaveTimer = setTimeout(flushReportFields, 400);
    };
    RP_ROLES.forEach(([, key]) => {
      el('rp-tp-' + key).oninput = () => { rpTpEdited.add(key); saveReportFields(); };
      el('rp-tp-' + key).onchange = () => { rememberRoleName(key, el('rp-tp-' + key).value); fillNameLists(); };
    });
    RP_HIENCO.forEach(([, key]) => { el('rp-hc-' + key).oninput = () => { saveReportFields(); updateHcTotal(); }; });

    const hcPicks = () => [...document.querySelectorAll('.rp-hc-pick')];
    el('rp-hc-all').onchange = () => { const v = el('rp-hc-all').checked; hcPicks().forEach((c) => { c.checked = v; }); };
    hcPicks().forEach((c) => { c.onchange = () => { el('rp-hc-all').checked = hcPicks().every((x) => x.checked); }; });
    el('rp-hc-api').onclick = async () => {
      const btn = el('rp-hc-api'), info = el('rp-hc-api-info');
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
            const inp = el('rp-hc-' + key);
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
    el('rp-ct-count').oninput = saveReportFields;
    el('rp-tv-count').oninput = saveReportFields;

    let gridCands = [];
    el('rp-grid-scan').onclick = () => {
      const sh = getReportShift();
      const r = scanGridAdmissions(sh);
      const rep0 = ensureShiftReport(sh);
      const cases = shiftCases(sh);
      const caseBy = new Map(readJSON(K_CASES, []).map((c) => [String(c.maBN || '').trim(), c]));
      const caseMa = new Set(cases.map((c) => String(c.maBN || '').trim()));
      const gotBy = new Map((rep0.pkItems || []).filter((p) => p.maBN).map((p) => [p.maBN, p]));
      gridCands = r.items.map((it) => {
        const c = caseBy.get(it.maBN), g = gotBy.get(it.maBN);
        const khoa = it.khoa || (g && g.khoa !== '—' ? g.khoa : '') || (c && c.tenKhoa) || '';
        return Object.assign(it, { khoa, status: gotBy.has(it.maBN) ? 'done' : caseMa.has(it.maBN) ? 'script' : 'new' });
      }).filter((it) => !it.khoa || inpatientKhoaKey(it.khoa));
      const info = el('rp-grid-info');
      if (!r.rows) { info.textContent = '✖ Không thấy lưới danh sách BN (cần cột Mã BN) trên trang này.'; el('rp-grid-list').innerHTML = ''; el('rp-grid-read').style.display = 'none'; return; }
      info.textContent = `Lưới có ${r.rows} dòng → ${gridCands.length} BN nhập viện trong ca` +
        (r.outShift ? ` · bỏ ${r.outShift} BN ngoài giờ ca trực` : '') +
        (r.noTime ? ` · ${r.noTime} BN không đọc được giờ (vẫn liệt kê)` : '') +
        (r.hasXuTriCol ? '' : ' · ⚠ không thấy cột Xử trí, đang dò chữ "Nhập viện" trên cả dòng') +
        (gridCands.some((x) => !x.khoa) ? ' · Khoa của BN chưa rõ sẽ được đọc trên phiếu khi Đọc phiếu' : '');
      const box = el('rp-grid-list');
      box.innerHTML = '';
      gridCands.forEach((it, i) => {
        const row = document.createElement('label');
        row.className = 'nt3n-rp-li';
        row.style.cursor = 'pointer';
        const tag = it.status === 'script' ? '<span class="nt3n-badge nt3n-b-warn" title="Lấy dữ liệu từ ca chạy qua script, không cần mở phiếu">mới · có ca script</span>'
          : it.status === 'done' ? '<span class="nt3n-badge nt3n-b-ok">đã đọc</span>' : '<span class="nt3n-badge nt3n-b-warn">mới</span>';
        row.innerHTML = `<span><input type="checkbox" data-i="${i}" ${it.status !== 'done' ? 'checked' : ''}> <b>${it.hoTen || it.maBN}</b> (${it.maBN}) · ${it.vaoVien ? new Date(it.vaoVien).toLocaleString('vi-VN') : 'không rõ giờ'} · <i>${it.khoa || 'chưa rõ khoa'}</i></span>${tag}`;
        box.appendChild(row);
      });
      el('rp-grid-read').style.display = gridCands.length ? '' : 'none';
      log(`🔎 Quét lưới: ${gridCands.length} BN nhập viện trong ca (${gridCands.filter((x) => x.status !== 'done').length} chưa đọc).`);
    };
    el('rp-grid-read').onclick = async () => {
      if (running) { notifyBusy(); return; }
      const picks = [...el('rp-grid-list').querySelectorAll('input[type=checkbox]:checked')].map((c) => gridCands[+c.dataset.i]).filter(Boolean);
      if (!picks.length) { alert('Chưa tick bệnh nhân nào.'); return; }
      running = true; stopFlag = false;
      const ctx = { sh: getReportShift() };
      let ok = 0, nApi = 0, nPop = 0, nScript = 0, hidden = false;
      const nameOf = (it) => `${it.hoTen || ''} (${it.maBN})`.trim();
      const savePk = (p, it) => {
        if (!inpatientKhoaKey(p.khoa) && !khoaUnknown(p.khoa)) log(`  ℹ ${p.hoTen || it.maBN} vào ${p.khoa} — không thuộc 4 khoa nội trú, không tính`);
        const rep1 = ensureShiftReport(getReportShift());
        rep1.pkItems = (rep1.pkItems || []).filter((x) => x.maBN !== p.maBN && x.id !== p.id);
        if (!p.readBy) p.readBy = getCurrentAuthorLabel();
        rep1.pkItems.push(p);
        saveShiftReport(rep1);
        it.status = 'done'; ok++;
      };
      try {
        const apiItems = [];
        for (const it of picks) {
          if (stopFlag) break;
          const cRef = it.status === 'script' ? shiftCases(getReportShift()).find((c) => String(c.maBN || '').trim() === it.maBN) : null;
          if (cRef) {
            const p = Object.assign(caseToReportPatient(cRef), { id: 'grid_' + it.maBN + '_' + (it.vaoVien || 'x'), fromGrid: true, maBN: it.maBN, vaoVien: it.vaoVien || caseTime(cRef), khoa: rpClean(cRef.tenKhoa) || '—', readVia: 'script' });
            p.readBy = cRef.createdBy || '';
            savePk(p, it); nScript++;
            log(`  ✔ ${p.hoTen} (${it.maBN}) · lấy từ ca chạy qua script · ${p.dx.join('; ') || 'chưa có chẩn đoán'}`);
            continue;
          }
          apiItems.push(it);
        }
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
        if (popupQ.length && !stopFlag) {
          log(`🪟 Mở popup cho ${popupQ.length} BN không đọc nhanh được...`);
          overlay.style.display = 'none'; hidden = true;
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
        if (hidden) overlay.style.display = 'flex';
        openReportPanel({ noScan: true });
        el('rp-grid-scan').onclick();
        log(`✔ Đã đọc ${ok}/${picks.length} phiếu vào báo cáo: ${nApi} đọc nhanh qua HIS, ${nPop} qua popup${nScript ? `, ${nScript} từ ca chạy qua script` : ''}.`);
      }
    };

    const SESS_IDS = ['rp-s-start-t', 'rp-s-start-d', 'rp-s-end-t', 'rp-s-end-d'];
    const sessEditing = () => !!el('rp-s-edit') && el('rp-s-edit').style.display === 'inline';
    function fillSessionInputs(sh) {
      if (!el('rp-s-start-t') || sessEditing()) return;
      el('rp-s-start-t').value = fmtHM(sh.start); el('rp-s-start-d').value = fmtDMY(sh.start);
      el('rp-s-end-t').value = fmtHM(sh.end); el('rp-s-end-d').value = fmtDMY(sh.end);
    }
    function parseHM(v) {
      const m = /^\s*(\d{1,2})\s*[:hH.]?\s*(\d{2})?\s*$/.exec(String(v || ''));
      if (!m) return null;
      const h = +m[1], mi = m[2] === undefined ? 0 : +m[2];
      return h <= 23 && mi <= 59 ? { h, mi } : null;
    }
    function parseDMYText(v) {
      const t = String(v || '').trim();
      const m = /^(\d{1,2})\s*[\/.\-]\s*(\d{1,2})\s*[\/.\-]\s*(\d{4})$/.exec(t) || /^(\d{2})(\d{2})(\d{4})$/.exec(t);
      if (!m) return null;
      const d = new Date(+m[3], +m[2] - 1, +m[1]);
      return d.getFullYear() === +m[3] && d.getMonth() === +m[2] - 1 && d.getDate() === +m[1] ? d : null;
    }
    const markBad = (id, bad) => { const n = el(id); if (n) n.classList.toggle('nt3n-bad', !!bad); };
    const sessMsg = (t) => { const msg = el('rp-s-msg'); msg.textContent = t || ''; msg.style.color = t ? '#c62828' : ''; };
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
      el('rp-s-view').style.display = 'none';
      el('rp-s-edit').style.display = 'inline';
      el('rp-s-start-t').focus();
      try { el('rp-s-start-t').select(); } catch (_) {}
    }
    function closeSessEdit() {
      el('rp-s-edit').style.display = 'none';
      el('rp-s-view').style.display = '';
      SESS_IDS.forEach((id) => markBad(id, false));
      fillSessionInputs(getReportShift());
    }
    function applySession(startD, endD, auto) {
      if (rpPending) flushReportFields();
      if (!auto) {
        if (!startD || !endD) { sessMsg('⚠ Giờ dạng 17:00, ngày dạng 20/12/2026.'); return false; }
        if (endD <= startD) { markBad('rp-s-end-t', true); markBad('rp-s-end-d', true); sessMsg('⚠ Kết thúc phải sau bắt đầu.'); return false; }
        if (endD - startD > 72 * 3600 * 1000) { markBad('rp-s-end-d', true); sessMsg('⚠ Phiên trực dài quá 3 ngày.'); return false; }
        writeJSON(K_RP_SESSION, { start: startD.getTime(), end: endD.getTime(), autoKey: autoReportShift().key });
      } else writeJSON(K_RP_SESSION, null);
      sessMsg('');
      closeSessEdit();
      const sh = getReportShift();
      gridCands = [];
      el('rp-grid-list').innerHTML = '';
      el('rp-grid-read').style.display = 'none';
      renderCases();
      log(`📅 Phiên trực: ${sh.label}`);
      try { if (!running && mainGridRows().length) el('rp-grid-scan').onclick(); } catch (_) {}
      return true;
    }
    const commitSess = () => applySession(readSessInput('rp-s-start-d', 'rp-s-start-t'), readSessInput('rp-s-end-d', 'rp-s-end-t'), false);
    el('rp-s-view').onclick = openSessEdit;
    el('rp-s-ok').onclick = commitSess;
    el('rp-s-auto').onclick = () => applySession(null, null, true);
    SESS_IDS.forEach((id) => {
      el(id).onkeydown = (e) => {
        if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); commitSess(); }
        else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); sessMsg(''); closeSessEdit(); }
      };
    });
    el('rp-s-start-d').onchange = () => {
      const d = parseDMYText(el('rp-s-start-d').value);
      markBad('rp-s-start-d', !d);
      if (d) { el('rp-s-start-d').value = fmtDMY(d); el('rp-s-end-d').value = fmtDMY(new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)); markBad('rp-s-end-d', false); }
    };
    ['rp-s-start-t', 'rp-s-end-t'].forEach((id) => { el(id).onchange = () => { const t = parseHM(el(id).value); markBad(id, !t); if (t) el(id).value = `${pad2(t.h)}:${pad2(t.mi)}`; }; });

    function lichMonthKey(d) { return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`; }
    function renderLichStatus() {
      if (!el('rp-lich-info')) return;
      const sh = getReportShift();
      const all = readJSON(K_RP_LICH, {}) || {};
      const m = all[lichMonthKey(sh.start)];
      const box = el('rp-lich-info');
      el('rp-lich-view').style.display = m ? '' : 'none';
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
      const old = document.getElementById('nt3n-lich-dlg');
      if (old) old.remove();
      const used = {};
      Object.entries(LICH_TO_ROLE).forEach(([role, col]) => { used[col] = (RP_ROLES.find((r) => r[1] === role) || [''])[0]; });
      const cols = LICH_COLS.slice(1);
      const nDays = new Date(m.year, m.month, 0).getDate();
      const sh = getReportShift();
      const curDay = lichMonthKey(sh.start) === mk ? sh.start.getDate() : 0;
      const dlg = document.createElement('div');
      dlg.id = 'nt3n-lich-dlg';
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
            <button id="nt3n-lich-close" class="nt3n-btn nt3n-btn-sm nt3n-btn-light">✖ Đóng</button>
          </div>
          <div style="padding:6px 12px;font-size:11px;color:#546e7a;">Cột xanh đậm là cột dùng để điền sẵn Thành phần trực. Trực các khoa không lấy từ lịch.${(m.warn || []).length ? ` <span style="color:#c62828;">⚠ ${rpEsc(m.warn.join('; '))}</span>` : ''}${curDay ? ' Dòng vàng là ngày của phiên trực đang chọn.' : ''}</div>
          <div style="overflow:auto;padding:0 12px 12px;"><table style="border-collapse:collapse;">
            <thead><tr><th style="padding:3px 5px;border:1px solid #90a4ae;background:#eceff1;font-size:11px;">Ngày</th>${head}</tr></thead><tbody>${body}</tbody></table></div>
        </div>`;
      document.body.appendChild(dlg);
      dlg.querySelector('#nt3n-lich-close').onclick = () => dlg.remove();
      dlg.onclick = (e) => { if (e.target === dlg) dlg.remove(); };
    }
    el('rp-lich-btn').onclick = () => { el('rp-lich-file').value = ''; el('rp-lich-file').click(); };
    el('rp-lich-view').onclick = () => showLichSummary(lichMonthKey(getReportShift().start));
    el('rp-lich-file').onchange = async () => {
      const f = el('rp-lich-file').files && el('rp-lich-file').files[0];
      if (!f) return;
      const info = el('rp-lich-info');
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
        Object.keys(all).sort().reverse().slice(3).forEach((k) => { delete all[k]; });
        writeJSON(K_RP_LICH, all);
        log(`📅 Đã nhập lịch trực tháng ${pad2(r.month)}/${r.year}: ${nDays} ngày${r.warn.length ? ' · ⚠ ' + r.warn.join('; ') : ''}`);
        renderCases();
        showLichSummary(mk);
      } catch (e) {
        info.textContent = '✖ Không đọc được lịch trực: ' + e.message; info.style.color = '#c62828';
        log('✖ Không đọc được lịch trực: ' + e.message);
      }
    };

    async function exportShiftPptx(sh, isCurrent) {
      try {
        clearTimeout(rpSaveTimer);
        if (isCurrent) {
          const rep0 = ensureShiftReport(sh);
          RP_ROLES.forEach(([, key]) => { rep0.thanhPhan[key] = el('rp-tp-' + key).value.trim(); rememberRoleName(key, rep0.thanhPhan[key]); });
          RP_HIENCO.forEach(([, key]) => { rep0.hienCo[key] = el('rp-hc-' + key).value.trim(); });
          rep0.soChuyenTuyen = el('rp-ct-count').value.trim();
          rep0.soTuVong = el('rp-tv-count').value.trim();
          saveShiftReport(rep0);
        }
        if (canSync()) {
          log('☁ Đồng bộ dữ liệu các máy trước khi xuất...');
          const sr = await syncNow('manual');
          if (!sr.ok && !confirm(`Chưa đồng bộ được với Google Sheet (${sr.msg || 'lỗi mạng'}).\nVẫn xuất báo cáo bằng dữ liệu đang có trên máy này?`)) return false;
        }
        const rep = ensureShiftReport(sh);
        const pk = shiftAdmitItems(rep).map((p) => Object.assign({ dx: [], vitals: {} }, p, { vaoVien: p.vaoVien ? new Date(p.vaoVien) : null }));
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
    el('rp-export').onclick = () => exportShiftPptx(getReportShift(), true);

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
      el('rp-prev-warn').style.display = show ? 'block' : 'none';
      el('nt3n-rp-badge').style.display = show ? '' : 'none';
      if (show) el('rp-prev-text').textContent = `⚠ Ca trực trước (${prev.label}) có ${n} BN nhập viện nhưng máy này chưa xuất PowerPoint.`;
    }
    el('rp-prev-export').onclick = () => exportShiftPptx(prevShiftOf(getReportShift()), false);
    el('rp-prev-skip').onclick = () => { markShiftExported(prevShiftOf(getReportShift()).key, 'skip'); checkPrevShiftExport(); };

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
        const dl = el('rp-dl-' + key);
        if (!dl) return;
        const col = LICH_TO_ROLE[key];
        const names = uniqList((col ? lichNamesForShift(sh, col) : []).concat(all[key] || []));
        dl.innerHTML = names.map((v) => `<option value="${rpEsc(v)}"></option>`).join('');
      });
      renderLichStatus();
    }

    window.__nt3nOnSynced = () => { try { renderKhoa(); renderMau(); renderCases(); } catch (_) {} };

    el('nt3n-new-mau').onclick = () => {
      if (!selKhoaId) { alert('Chọn 1 Khoa Nội trú trước khi tạo mẫu mới.'); return; }
      selMauId = '';
      loadTemplateToForm(null);
      switchTab('kb');
      el('f-tenmau').focus();
      renderMau();
      log('Đã mở form trống để soạn mẫu bệnh mới.');
    };

    el('nt3n-save-mau').onclick = () => {
      if (!selKhoaId) { alert('Chưa chọn Khoa Nội trú.'); return; }
      const ten = el('f-tenmau').value.trim();
      if (!ten) { alert('Hãy nhập "Tên mẫu bệnh" ở ô dưới trước khi lưu.'); el('f-tenmau').focus(); return; }
      const maus = readJSON(K_MAU, []);
      const tplData = extractTemplateData();
      const idx = selMauId ? maus.findIndex((m) => m.id === selMauId && m.khoaId === selKhoaId) : -1;
      if (idx >= 0) {
        if (!canEditMau(maus[idx])) {
          alert(`Mẫu "${maus[idx].tenMau}" do tài khoản "${getMauAuthor(maus[idx])}" tạo.\nBạn không có quyền sửa đè — hãy bấm "➕ Lưu mẫu mới" để tạo bản riêng.`);
          return;
        }
        maus[idx].tenMau = ten;
        maus[idx].data = Object.assign(pickN2Fields(maus[idx].data), tplData);
        if (!maus[idx].createdBy) maus[idx].createdBy = getCurrentAuthorLabel();
        log(`💾 Đã cập nhật mẫu "${ten}" (${getMauAuthor(maus[idx])}).`);
      } else {
        const obj = { id: uid(), khoaId: selKhoaId, tenMau: ten, createdBy: getCurrentAuthorLabel(), data: tplData };
        maus.push(obj);
        selMauId = obj.id;
        log(`💾 Đã lưu mẫu mới "${ten}" (Tạo bởi: ${obj.createdBy}).`);
      }
      writeJSON(K_MAU, maus); markMauDirty();
      renderKhoa();
      renderMau();
    };

    el('nt3n-save-as-mau').onclick = () => {
      if (!selKhoaId) { alert('Chưa chọn Khoa Nội trú.'); return; }
      const ten = prompt('Nhập tên cho Mẫu bệnh mới:', el('f-tenmau').value.trim() || '');
      if (!ten || !ten.trim()) return;
      const maus = readJSON(K_MAU, []);
      const src = selMauId ? maus.find((m) => m.id === selMauId) : null;
      const obj = { id: uid(), khoaId: selKhoaId, tenMau: ten.trim(), createdBy: getCurrentAuthorLabel(), data: Object.assign(pickN2Fields(src && src.data), extractTemplateData()) };
      maus.push(obj);
      writeJSON(K_MAU, maus); markMauDirty();
      selMauId = obj.id;
      el('f-tenmau').value = obj.tenMau;
      renderKhoa();
      renderMau();
      log(`➕ Đã tạo mẫu mới "${obj.tenMau}" (Tạo bởi: ${obj.createdBy}).`);
    };

    el('nt3n-clear-cases').onclick = () => {
      if (!confirm('Xóa TOÀN BỘ danh sách ca đã lưu trên MÁY NÀY?\n\n• Không xóa trên Google Sheet (các máy khác vẫn còn).\n• Các ca này sẽ không tải lại về máy này nữa.')) return;
      const all = readJSON(K_CASES, []);
      const hid = readJSON(K_CASE_HIDE, []);
      all.forEach((c) => { const id = caseIdOf(c); if (!hid.includes(id)) hid.push(id); });
      writeJSON(K_CASE_HIDE, hid.slice(-1000));
      writeJSON(K_CASES, []);
      writeJSON(K_LAST_LOCAL, '');
      const s = readSync(); s.dirtyCases = {}; writeSync(s);
      renderCases();
      log('🗑 Đã xóa danh sách ca trên máy này.');
    };

    el('nt3n-run-n1').onclick = async () => {
      const khoas = readJSON(K_KHOA, []);
      const khoaObj = khoas.find((k) => k.id === selKhoaId);
      if (!khoaObj) { alert('Hãy chọn 1 Khoa Nội trú đích ở Cấp 1.'); return; }

      const formData = getFormData();
      const ageYears = calcEffectiveAgeYears(el('nt3n-p-tuoi').value, el('nt3n-p-dvt').value);
      const check = validateBeforeRun(formData, ageYears);
      if (!check.ok) {
        alert('✖ Chưa thể chạy:\n' + check.msg);
        return;
      }
      if (check.note) log(check.note);

      overlay.style.display = 'none';
      try {
        const rec = await runNoi1Workflow(khoaObj, formData, curPatient);
        clearManualVitals();
        renderCases();
        log(`✔ Xong Phiếu Khám (${rec.maBN}). Tự xác nhận Ký & Lưu xong thì bấm "➡ Sang Nội trú"!`);
      } catch (e) {
        log('✖ Lỗi Phiếu Khám: ' + e.message);
        alert('✖ Dừng / Lỗi Phiếu Khám:\n' + e.message);
      }
    };

    const syncCaUI = () => {
      el('nt3n-ca-user').value = getCaUsername();
      el('nt3n-ca-pwd').value = getCaPassword();
      el('nt3n-ca-auto1').checked = getAutoSignN1();
    };
    el('nt3n-ca-user').oninput = () => setCaUsername(el('nt3n-ca-user').value);
    el('nt3n-ca-pwd').oninput = () => setCaPassword(el('nt3n-ca-pwd').value);
    el('nt3n-ca-eye').onclick = () => {
      const inp = el('nt3n-ca-pwd');
      inp.type = inp.type === 'password' ? 'text' : 'password';
    };
    el('nt3n-ca-clr').onclick = () => {
      setCaUsername('');
      setCaPassword('');
      el('nt3n-ca-user').value = '';
      el('nt3n-ca-pwd').value = '';
      log('🧹 Đã xóa Tài khoản & Mật khẩu CA khỏi phiên hiện tại.');
    };
    el('nt3n-ca-auto1').onchange = () => {
      setAutoSignN1(el('nt3n-ca-auto1').checked);
      log(el('nt3n-ca-auto1').checked ? '✔ Đã BẬT tự ký số Smart CA ở Phiếu Khám' : 'ℹ Đã TẮT tự ký số ở Phiếu Khám (dừng để tự xác nhận)');
    };

    const updateAuthUI = () => {
      const u = getCurrentUser();
      const wc = getCurrentWriteCode();
      el('nt3n-auth-badge').textContent = u
        ? `👤 ${u}${wc ? ' (✔ Mã ghi)' : ' (chưa có Mã ghi)'}`
        : '👤 Khách';
      el('nt3n-btn-auth').textContent = u ? '🚪 Đăng xuất' : '🔐 Đăng nhập';
      el('nt3n-btn-auth').className = 'nt3n-btn nt3n-btn-sm ' + (u ? 'nt3n-btn-light' : 'nt3n-btn-orange');
    };

    const openAuthDialog = () => {
      let dlg = document.getElementById('nt3n-auth-ov');
      if (dlg) dlg.remove();
      const accs = readJSON(K_ACCOUNTS, []);
      dlg = document.createElement('div');
      dlg.id = 'nt3n-auth-ov';
      dlg.style.cssText = 'position:fixed;inset:0;z-index:2147482700;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;';
      dlg.innerHTML = `
        <div style="background:#fff;width:min(410px,94vw);border-radius:8px;overflow:hidden;box-shadow:0 8px 24px rgba(0,0,0,.4);font:13px/1.4 Arial,sans-serif;color:#222;">
          <div style="background:#0d47a1;color:#fff;padding:8px 12px;display:flex;justify-content:space-between;align-items:center;">
            <b>🔐 Đăng nhập / Tạo tài khoản quản lý Mẫu</b>
            <button id="auth-x" class="nt3n-btn nt3n-btn-sm nt3n-btn-red">✖</button>
          </div>
          <div style="padding:12px;display:flex;flex-direction:column;gap:8px;">
            <div style="font-size:12px;color:#455a64;">
- <b>Tài khoản đã đăng nhập</b> được xóa mẫu của chính mình tạo &amp; mẫu do <b>Khách</b> tạo.<br>
- <b>Khách</b> dùng được mọi mẫu nhưng chỉ xóa được mẫu do Khách tạo.<br>
- <b>Chỉ tài khoản có Mã ghi</b> mới tải được mẫu từ Google Sheet về máy.
            </div>
            <div>
              <label style="display:block;font-weight:bold;font-size:12px;margin-bottom:2px;">Tên tài khoản</label>
              <input id="auth-u" placeholder="VD: BS_DUNG" style="width:100%;box-sizing:border-box;padding:6px;border:1px solid #b0bec5;border-radius:4px;">
            </div>
            <div>
              <label style="display:block;font-weight:bold;font-size:12px;margin-bottom:2px;">Mật khẩu</label>
              <input id="auth-p" type="password" placeholder="Nhập mật khẩu..." style="width:100%;box-sizing:border-box;padding:6px;border:1px solid #b0bec5;border-radius:4px;">
            </div>
            <div>
              <label style="display:block;font-weight:bold;font-size:12px;margin-bottom:2px;">Mã ghi Google Sheet <span style="font-weight:normal;color:#78909c;">(tùy chọn – cần có để tải mẫu về máy)</span></label>
              <input id="auth-wc" type="password" placeholder="Nhập Mã ghi khớp với Google Sheet..." style="width:100%;box-sizing:border-box;padding:6px;border:1px solid #b0bec5;border-radius:4px;">
            </div>
            ${accs.length ? `<div style="font-size:11px;color:#607d8b;">Tài khoản đã tạo trên máy này: <b>${accs.map(a => a.username + (a.writeCode ? '🔑' : '')).join(', ')}</b></div>` : ''}
            <div style="display:flex;gap:6px;justify-content:flex-end;margin-top:4px;">
              <button id="auth-reg" class="nt3n-btn nt3n-btn-light">➕ Đăng ký mới</button>
              <button id="auth-login" class="nt3n-btn nt3n-btn-green">🔓 Đăng nhập</button>
            </div>
          </div>
        </div>
      `;
      document.body.appendChild(dlg);
      dlg.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') dlg.remove(); });
      const aq = (s) => dlg.querySelector(s);
      aq('#auth-x').onclick = () => dlg.remove();
      aq('#auth-login').onclick = () => {
        const u = aq('#auth-u').value.trim();
        const p = aq('#auth-p').value;
        const wc = aq('#auth-wc').value.trim();
        if (!u || !p) { alert('Hãy nhập đủ Tên tài khoản và Mật khẩu.'); return; }
        const list = readJSON(K_ACCOUNTS, []);
        const found = list.find((a) => a.username.toLowerCase() === u.toLowerCase());
        if (!found) { alert(`Tài khoản "${u}" chưa tồn tại. Bấm "➕ Đăng ký mới" để tạo.`); return; }
        if (found.password !== p) { alert('Sai mật khẩu!'); return; }
        if (wc) {
          found.writeCode = wc;
          writeJSON(K_ACCOUNTS, list);
        }
        writeJSON(K_AUTH, { username: found.username });
        setTimeout(() => { if (canSync()) { markShiftCasesDirty(); syncNow('manual').catch(() => {}); } }, 300);
        dlg.remove();
        updateAuthUI();
        renderMau();
        log(`🔓 Đã đăng nhập tài khoản: ${found.username}${found.writeCode ? ' (có Mã ghi)' : ''}`);
      };
      aq('#auth-reg').onclick = () => {
        const u = aq('#auth-u').value.trim();
        const p = aq('#auth-p').value;
        const wc = aq('#auth-wc').value.trim();
        if (!u || !p) { alert('Hãy nhập Tên tài khoản và Mật khẩu để đăng ký.'); return; }
        if (stripVN(u) === 'khach') { alert('Không được đặt tên tài khoản là "Khách".'); return; }
        const list = readJSON(K_ACCOUNTS, []);
        if (list.some((a) => a.username.toLowerCase() === u.toLowerCase())) {
          alert(`Tài khoản "${u}" đã tồn tại. Hãy bấm "🔓 Đăng nhập".`);
          return;
        }
        list.push({ username: u, password: p, writeCode: wc });
        writeJSON(K_ACCOUNTS, list);
        writeJSON(K_AUTH, { username: u });
        setTimeout(() => { if (canSync()) { markShiftCasesDirty(); syncNow('manual').catch(() => {}); } }, 300);
        dlg.remove();
        updateAuthUI();
        renderMau();
        log(`✔ Đã đăng ký & đăng nhập tài khoản: ${u}${wc ? ' (có Mã ghi)' : ''}`);
      };
      aq('#auth-u').focus();
    };

    const openGoogleSheetModal = () => {
      let dlg = document.getElementById('nt3n-gs-ov');
      if (dlg) dlg.remove();
      const cfg = getGSheetCfg();
      const user = getCurrentUser();
      const wc = getCurrentWriteCode();
      const mausCnt = readJSON(K_MAU, []).length;

      dlg = document.createElement('div');
      dlg.id = 'nt3n-gs-ov';
      dlg.style.cssText = 'position:fixed;inset:0;z-index:2147482700;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;padding:10px;box-sizing:border-box;';
      dlg.innerHTML = `
        <div style="background:#fff;width:min(560px,96vw);border-radius:8px;overflow:hidden;box-shadow:0 8px 28px rgba(0,0,0,.4);font:13px/1.4 Arial,sans-serif;color:#222;">
          <div style="background:#1b5e20;color:#fff;padding:9px 12px;display:flex;justify-content:space-between;align-items:center;">
            <b>☁ Kết nối Google Sheet — Đồng bộ Mẫu bệnh</b>
            <button id="gs-x" class="nt3n-btn nt3n-btn-sm nt3n-btn-red">✖ Đóng</button>
          </div>

          <div style="padding:12px;display:flex;flex-direction:column;gap:10px;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;background:#e3f2fd;border:1px solid #bbdefb;border-radius:6px;padding:6px 10px;font-size:12px;">
              <span><b>🔗 Kết nối Google Sheet:</b> <span style="color:#0d47a1;">Đã gắn cố định (chỉ cần nhập Mã ghi)</span></span>
              <button id="gs-ping" class="nt3n-btn nt3n-btn-sm nt3n-btn-light">🔌 Kiểm tra</button>
            </div>

            <div style="background:${user && wc ? '#e8f5e9' : '#fff3e0'};border:1px solid ${user && wc ? '#a5d6a7' : '#ffcc80'};border-radius:6px;padding:8px 10px;font-size:12px;">
              <div>
                <b>Trạng thái tài khoản:</b>
                ${user
                  ? `<span style="color:#0d47a1;font-weight:bold;">${user}</span> — ${wc ? '<span style="color:#1b5e20;font-weight:bold;">✔ Đã có Mã ghi (được phép Tải về)</span>' : '<span style="color:#e65100;font-weight:bold;">🔒 Chưa có Mã ghi (không tải được về máy)</span>'}`
                  : '<span style="color:#c62828;font-weight:bold;">Khách (chưa đăng nhập) — 🔒 Chỉ tài khoản có Mã ghi mới tải được về máy</span>'}
              </div>
              ${user ? `
              <div style="display:flex;align-items:center;gap:6px;margin-top:6px;">
                <input id="gs-wc" type="password" value="${wc.replace(/"/g, '&quot;')}" placeholder="Nhập/cập nhật Mã ghi cho tài khoản ${user}..." style="flex:1;padding:4px 7px;border:1px solid #90a4ae;border-radius:4px;font-size:12px;">
                <button id="gs-save-wc" class="nt3n-btn nt3n-btn-sm nt3n-btn-orange">🔑 Lưu Mã ghi</button>
              </div>` : `
              <div style="margin-top:6px;">
                <button id="gs-open-login" class="nt3n-btn nt3n-btn-sm nt3n-btn-orange">🔐 Đăng nhập tài khoản có Mã ghi</button>
              </div>`}
            </div>

            <div style="border:1px solid #cfd8dc;border-radius:6px;padding:9px 10px;background:#f8fafc;display:flex;flex-direction:column;gap:8px;">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                <div><b>1. Đẩy dữ liệu mẫu lên Google Sheet</b> <span style="color:#546e7a;font-size:12px;">(hiện có ${mausCnt} mẫu trên máy)</span></div>
                <button id="gs-push" class="nt3n-btn nt3n-btn-green">⬆ Đẩy mẫu lên Sheet</button>
              </div>
              <hr style="border:none;border-top:1px solid #e0e0e0;margin:2px 0;">
              <div>
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                  <div><b>2. Tải mẫu từ Google Sheet về máy</b></div>
                  <button id="gs-pull" class="nt3n-btn ${user && wc ? '' : 'nt3n-btn-gray'}" ${user && wc ? '' : 'disabled title="Chỉ tài khoản đã đăng nhập và có Mã ghi mới tải được"'}>⬇ Tải mẫu về máy</button>
                </div>
                <div style="margin-top:5px;display:flex;gap:14px;font-size:12px;color:#37474f;">
                  <label style="cursor:pointer;"><input type="radio" name="gs-mode" value="merge" checked> Gộp thêm (giữ mẫu hiện có)</label>
                  <label style="cursor:pointer;"><input type="radio" name="gs-mode" value="replace"> Ghi đè toàn bộ mẫu trên máy</label>
                </div>
              </div>
            </div>

            <div id="gs-status" style="font-size:12px;color:#37474f;background:#eceff1;padding:6px 9px;border-radius:4px;">
              Sẵn sàng kết nối Google Sheet.
            </div>
          </div>
        </div>
      `;
      document.body.appendChild(dlg);
      dlg.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') dlg.remove(); });
      const gq = (s) => dlg.querySelector(s);
      const setSt = (msg, isErr = false) => {
        const s = gq('#gs-status');
        if (s) { s.textContent = msg; s.style.color = isErr ? '#c62828' : '#1b5e20'; }
        log('[Google Sheet] ' + msg);
      };

      gq('#gs-x').onclick = () => dlg.remove();
      const btnLogin = gq('#gs-open-login');
      if (btnLogin) btnLogin.onclick = () => { dlg.remove(); openAuthDialog(); };

      const btnSaveWc = gq('#gs-save-wc');
      if (btnSaveWc) {
        btnSaveWc.onclick = () => {
          const code = gq('#gs-wc').value.trim();
          setCurrentWriteCode(code);
          setTimeout(() => { if (canSync()) { markShiftCasesDirty(); syncNow('manual').catch(() => {}); } }, 300);
          updateAuthUI();
          dlg.remove();
          openGoogleSheetModal();
        };
      }

      gq('#gs-ping').onclick = async () => {
        const url = FIXED_GS_URL;
        setSt('⏳ Đang kiểm tra kết nối tới Google Sheet...');
        try {
          const res = await callGoogleSheetAPI(url, { action: 'ping' });
          if (res && res.ok) setSt(`✔ Kết nối thành công! Trên Sheet hiện có ${res.count ?? '?'} mẫu.`);
          else setSt('✖ ' + (res?.msg || 'Không kết nối được'), true);
        } catch (e) { setSt('✖ ' + e.message, true); }
      };

      gq('#gs-push').onclick = async () => {
        const url = FIXED_GS_URL;
        const curUser = getCurrentUser();
        const curWc = getCurrentWriteCode();
        if (!curUser || !curWc) {
          alert('🔒 Cần đăng nhập tài khoản có Mã ghi để đẩy mẫu lên Google Sheet!');
          return;
        }
        const maus = readJSON(K_MAU, []).filter((m) => getMauAuthor(m) !== 'Khách');
        const khoas = readJSON(K_KHOA, []);
        if (!maus.length && !confirm('Trên máy không có mẫu nào do tài khoản tạo (mẫu của Khách không được đẩy lên). Vẫn tiếp tục?')) return;
        setSt(`⏳ Đang đẩy ${maus.length} mẫu lên Google Sheet...`);
        try {
          const res = await callGoogleSheetAPI(url, {
            action: 'push',
            username: curUser,
            writeCode: curWc,
            khoas,
            maus,
            deletedIds: readJSON(K_MAU_DEL, [])
          });
          if (res && res.ok) {
            writeJSON(K_MAU_DEL, []);
            setSt(`✔ Đã đẩy thành công ${res.count ?? maus.length} mẫu lên Google Sheet!${res.deleted ? ` (đánh dấu xóa ${res.deleted} mẫu)` : ''}`);
          }
          else setSt('✖ ' + (res?.msg || 'Đẩy dữ liệu thất bại (kiểm tra Mã ghi)'), true);
        } catch (e) { setSt('✖ ' + e.message, true); }
      };

      gq('#gs-pull').onclick = async () => {
        const url = FIXED_GS_URL;
        const curUser = getCurrentUser();
        const curWc = getCurrentWriteCode();
        if (!curUser || !curWc) {
          alert('🔒 Chỉ tài khoản đã đăng nhập và có Mã ghi mới được tải mẫu từ Google Sheet về máy!');
          return;
        }
        const mode = (gq('input[name="gs-mode"]:checked') || {}).value || 'merge';
        if (mode === 'replace' && !confirm('Bạn chọn GHI ĐÈ toàn bộ mẫu hiện có trên máy bằng dữ liệu từ Google Sheet. Tiếp tục?')) return;
        setSt('⏳ Đang xác thực Mã ghi & tải mẫu từ Google Sheet...');
        try {
          const res = await callGoogleSheetAPI(url, {
            action: 'pull',
            username: curUser,
            writeCode: curWc
          });
          if (!res || !res.ok || !Array.isArray(res.maus)) {
            setSt('✖ ' + (res?.msg || 'Sai Mã ghi hoặc dữ liệu Sheet trống.'), true);
            return;
          }
          const delSet = new Set(Array.isArray(res.deletedIds) ? res.deletedIds.map(String) : []);
          if (mode === 'replace') {
            writeJSON(K_MAU, res.maus.filter((m) => m && !delSet.has(String(m.id))));
          } else {
            const local = readJSON(K_MAU, []);
            const map = new Map(local.map((x) => [x.id, x]));
            res.maus.forEach((m) => { if (m && m.id) map.set(m.id, m); });
            delSet.forEach((id) => map.delete(id));
            writeJSON(K_MAU, Array.from(map.values()));
          }
          renderKhoa();
          renderMau();
          setSt(`✔ Đã tải ${res.maus.length} mẫu từ Google Sheet về máy (${mode === 'replace' ? 'Ghi đè' : 'Gộp thêm'})!`);
        } catch (e) { setSt('✖ ' + e.message, true); }
      };
    };

    el('nt3n-btn-gsheet').onclick = openGoogleSheetModal;

    el('nt3n-btn-auth').onclick = () => {
      if (getCurrentUser()) {
        if (!confirm(`Đăng xuất khỏi tài khoản "${getCurrentUser()}" về chế độ Khách?`)) return;
        writeJSON(K_AUTH, null);
        updateAuthUI();
        renderMau();
        log('🚪 Đã đăng xuất về chế độ Khách.');
      } else {
        openAuthDialog();
      }
    };
    updateAuthUI();
    syncCaUI();

    const triggerGoNoiTru = (target = 'PHC') => {
      const khoas = readJSON(K_KHOA, []);
      const cases = readJSON(K_CASES, []);
      const latest = getLastLocalCase();
      const selKhoa = khoas.find((k) => k.id === selKhoaId) || null;
      let khoaObj = selKhoa;
      if (latest) {
        const caseKhoa = khoas.find((k) => k.id === latest.khoaId) ||
          { id: latest.khoaId, tenKhoa: latest.tenKhoa, maKhoa: latest.maKhoa, tenPhong: latest.tenPhong };
        if (selKhoa && selKhoa.id !== caseKhoa.id) {
          const ok = confirm(
            `Ca vừa nhập viện ${latest.maBN}${latest.hoTen ? ' - ' + latest.hoTen : ''} thuộc: ${caseKhoa.tenKhoa}\n` +
            `Khoa đang chọn trong bảng: ${selKhoa.tenKhoa}\n\n` +
            `• OK = vào ${caseKhoa.tenKhoa} (theo ca vừa nhập viện)\n• Hủy = dừng lại, không chuyển`
          );
          if (!ok) { log('ℹ Đã hủy chuyển sang Nội Trú (khoa ca ≠ khoa đang chọn).'); return; }
        }
        khoaObj = caseKhoa;
      }
      const ma = (latest && latest.maBN) || curPatient.maBN || '';
      const ht = (latest && latest.hoTen) || curPatient.hoTen || '';
      startNavToNoiTru(khoaObj, ma, ht, target);
    };

    el('nt3n-go-noitru').onclick = () => triggerGoNoiTru('PHC');
    el('nt3n-go-dtnt-n1').onclick = () => triggerGoNoiTru('DTNT');

    let lastAutoMaBN = '';
    const bindRowAutoSync = (doc) => {
      if (!doc || doc.__nt3nRowBound) return;
      doc.__nt3nRowBound = true;
      doc.addEventListener('click', (ev) => {
        if (overlay.contains(ev.target) || fab.contains(ev.target)) return;
        const row = ev.target && ev.target.closest ? ev.target.closest('tr.jqgrow') : null;
        if (!row) return;
        setTimeout(() => {
          const p = readSelectedPatientFromGrid();
          if (p.maBN && p.maBN !== lastAutoMaBN) {
            lastAutoMaBN = p.maBN;
            refreshPatientInfo();
            log(`👤 Tự nhận BN từ lưới HIS: ${p.maBN}${p.hoTen ? ' - ' + p.hoTen : ''}`);
          } else if (p.maBN) {
            refreshPatientInfo();
          }
        }, 120);
      }, true);
    };
    bindRowAutoSync(document);
    setInterval(() => { allDocs().forEach(bindRowAutoSync); }, 1500);

    fab.querySelector('#nt3n-open-ws').onclick = () => {
      refreshPatientInfo();
      updateAuthUI();
      syncCaUI();
      renderKhoa();
      renderMau();
      renderCases();
      overlay.style.display = 'flex';
      if (canSync()) syncNow('auto-silent').catch(() => {});
    };
    el('nt3n-close-ws').onclick = () => { overlay.style.display = 'none'; };

    renderKhoa();
    renderMau();
    renderCases();
  }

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
    const BOUND2 = /[\s\d.)](?:mach|nhiet do|huyet ap|nhip tho|can nang|chieu cao|bmi|sinh ngay|ngay sinh|gioi tinh)\s*[:：]/g;
    while ((m = BOUND2.exec(K))) bounds.push(m.index);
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
    const so = /so vao vien\s*[:：.…]*\s*(\d[\d./-]{2,14})/.exec(K);
    out.soVV = so ? so[1].replace(/[./-]+$/, '') : '';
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
        const li = tail.search(/[a-z]/);
        const digits = (li >= 0 ? tail.slice(0, li) : tail).replace(/\D/g, '');
        if (digits.length >= 8) {
          const dd = +digits.slice(0, 2), mo = +digits.slice(2, 4), yy = +digits.slice(4, 8);
          if (dd >= 1 && dd <= 31 && mo >= 1 && mo <= 12 && yy >= 1900 && yy <= 2100) out.ngaySinh = `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4, 8)}`;
        }
      }
    }
    out.lyDoVaoVien = clean1(section(/ly do vao vien\s*[:：]?/).text);
    out.quaTrinhBenhLy = (clean1(section(/qua trinh benh ly[^:：\n]{0,40}[:：]/).text) || clean1(section(/qua trinh benh ly/).text)).replace(/^\([^)]{0,80}\)\s*/, '');
    const ts = section(/tien su(?: benh)?[^:：\n]{0,20}[:：]?/);
    const tsFrom = ts.at >= 0 ? ts.at : 0;
    out.tienSuBanThan = clean1(section(/ban than\s*[:：]/, tsFrom).text);
    out.tienSuGiaDinh = clean1(section(/gia dinh\s*[:：]/, tsFrom).text);
    out.khamToanThan = clean1(section(/toan than\s*[:：]/).text);
    out.khamBoPhan = clean1(section(/(?:cac )?bo phan\s*[:：]/).text);
    out.mach = num(/(?:^|[^a-z])mach\s*[:：.…]*\s*(\d{2,3})/, 20, 250);
    out.nhietDo = num(/nhiet do\s*[:：.…]*\s*(\d{2}(?:[.,]\d{1,2})?)/, 33, 43);
    const ha = /huyet ap\s*[:：.…]*\s*(\d{2,3})\s*\/\s*(\d{2,3})/.exec(K);
    out.haHigh = ha ? ha[1] : ''; out.haLow = ha ? ha[2] : '';
    out.nhipTho = num(/nhip tho\s*[:：.…]*\s*(\d{1,3})/, 5, 90);
    out.canNang = num(/can nang\s*[:：.…]*\s*(\d{1,3}(?:[.,]\d{1,2})?)/, 1, 250);
    let cd = section(/chan doan (?:khi |luc )?vao vien[^:：\n]{0,30}[:：]/);
    if (cd.at < 0) cd = section(/chan doan[^:：\n]{0,30}[:：]/);
    const cdText = clean1(cd.text);
    const items = cdText.split(/\s*;\s*/).map((x) => x.trim()).filter(Boolean);
    const parsed = items.map((x) => { const mm = /^([A-Z]\d{2}(?:\.\d{1,2})?)\s*[-–:]\s*(.+)$/i.exec(x); return mm ? { icd: mm[1].toUpperCase(), ten: mm[2].trim() } : { icd: '', ten: x }; });
    out.chanDoanBanDau = cdText;
    out.icdChinh = (parsed[0] && parsed[0].icd) || '';
    out.tenBenh = (parsed[0] && parsed[0].ten) || '';
    out.icdPhu = parsed.slice(1).map((x) => x.icd).filter(Boolean).join(';');
    let kv = section(/cho vao (?:dieu tri )?(?:tai )?khoa\s*[:：]/);
    if (kv.at < 0) kv = section(/dieu tri tai khoa\s*[:：]/);
    out.khoaVaoVien = kv.at >= 0 ? clean1(kv.text.split('\n').map((x) => x.trim()).find(Boolean) || '') : '';
    if (/^\d+\s*[.)]/.test(out.khoaVaoVien) || /^chu y/.test(stripVN(out.khoaVaoVien))) out.khoaVaoVien = '';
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
    const LB = [['Họ tên', /ho (?:va )?ten/, 'hoTen'], ['Sinh ngày', /sinh ngay|ngay sinh/, 'ngaySinh'], ['Lý do vào viện', /ly do vao vien/, 'lyDoVaoVien'],
      ['Quá trình bệnh lý', /qua trinh benh ly/, 'quaTrinhBenhLy'], ['Chẩn đoán', /chan doan/, 'chanDoanBanDau'], ['Mạch', /(?:^|[^a-z])mach(?:[^a-z]|$)/, 'mach'],
      ['Nhiệt độ', /nhiet do/, 'nhietDo'], ['Huyết áp', /huyet ap/, 'haHigh'], ['Nhịp thở', /nhip tho/, 'nhipTho'], ['Cân nặng', /can nang/, 'canNang']];
    out._labels = LB.map(([name, re, key]) => ({ name, label: re.test(K), value: !!String(out[key] || '').trim() }));
    out._textLen = T.length;
    return out;
  }
  async function readPhieuVaoVienFromHis(sel) {
    const kbId = String((sel && sel.khamBenhId) || '').trim();
    if (!/^\d+$/.test(kbId)) throw new Error('không thấy mã khám bệnh (KHAMBENHID) của BN đang chọn trên lưới Buồng điều trị');
    const sess = hcSession();
    let hsId = String((sel && sel.hoSoBenhAnId) || '').trim();
    if (!/^\d+$/.test(hsId)) hsId = await hisGetHsbaId(sess, kbId);
    const url = await hisRenderPhieuVaoVien(sess, kbId, hsId);
    const html = await gmGetText(url);
    return parsePhieuVaoVien(html);
  }
  function checkPhieuPatient(pk, sel) {
    const nP = stripVN(pk.hoTen || ''), nS = stripVN(sel.hoTen || '');
    if (!nP) return 'không đọc được họ tên trên phiếu';
    if (!nS) return 'chưa đọc được họ tên BN đang chọn trên lưới';
    if (nP !== nS) return `họ tên trên phiếu khác BN đang chọn`;
    const dS = String(sel.ngaySinh || '').trim(), yS = extractBirthYear(sel.namSinh || sel.ngaySinh);
    if (pk.ngaySinh) {
      if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(dS)) {
        const norm = (x) => x.split('/').map((p, i) => (i < 2 ? p.padStart(2, '0') : p)).join('/');
        if (norm(dS) !== pk.ngaySinh) return 'ngày sinh trên phiếu khác BN đang chọn';
      } else if (yS && String(yS) !== pk.ngaySinh.slice(-4)) return 'năm sinh trên phiếu khác BN đang chọn';
    }
    return '';
  }

  const FR_PARALLEL = 3;
  const FR_KHOA_DEFAULT = { hscc: 'Khoa Hồi Sức cấp cứu - chống độc', noi: 'Khoa Nội', nhi: 'Khoa Nhi', tn: 'Khoa Truyền Nhiễm' };
  const frKhoaList = () => { try { return (readJSON(K_KHOA, [])) || []; } catch (_) { return []; } };
  function khoaNameByKey(key) {
    const k = frKhoaList().find((x) => x && inpatientKhoaKey(x.tenKhoa) === key);
    return (k && k.tenKhoa) || FR_KHOA_DEFAULT[key] || '';
  }
  function khoaFromPhieuText(raw) {
    const t = rpClean(raw).replace(/[.;,]+$/, '').trim();
    if (!t) return '';
    const key = inpatientKhoaKey(t);
    if (key) return khoaNameByKey(key);
    return rpCap(/^khoa\s/.test(stripVN(t)) ? t : 'Khoa ' + t);
  }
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
      dx, dxMa: rpMaBenh(dx, pk.chanDoanBanDau), soVV: pk.soVV, chuyenTuyen: false
    };
    return { p, khoaSrc, notes };
  }
  async function frPool(items, limit, fn) {
    let idx = 0;
    const worker = async () => { while (idx < items.length && !stopFlag) { const i = idx++; await fn(items[i], i); } };
    await Promise.all(Array.from({ length: Math.max(1, Math.min(limit, items.length)) }, worker));
  }

  function openStartAtNoi2Modal() {
    let ov = document.getElementById('nt3n-n2-overlay');
    if (ov) ov.remove();

    const khoas = readJSON(K_KHOA, []);
    const maus = readJSON(K_MAU, []);
    let sel = readSelectedPatientFromGrid();
    const hasSel = () => !!(sel.maBN || sel.hoTen);
    const matchedCase = hasSel() ? findCaseForNoi2(sel.maBN, sel.hoTen, sel.namSinh || sel.ngaySinh) : null;
    const uiState = readJSON(K_UI, { khoaId: '', mauId: '' });
    const defMauId = maus.some((m) => m.id === uiState.mauId) ? uiState.mauId : '';
    const inStyle = 'width:100%;box-sizing:border-box;padding:4px 6px;border:1px solid #b0bec5;border-radius:3px;font:12px Arial,sans-serif;';
    const vStyle = 'width:100%;box-sizing:border-box;padding:4px 6px;border:1px solid #ef6c00;border-radius:3px;';

    ov = document.createElement('div');
    ov.id = 'nt3n-n2-overlay';
    ov.style.cssText = 'position:fixed;inset:0;z-index:2147482650;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:12px;box-sizing:border-box;';
    ov.innerHTML = `
      <div style="background:#fff;width:min(820px,97vw);max-height:94vh;border-radius:8px;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 8px 28px rgba(0,0,0,.4);font:13px/1.4 Arial,sans-serif;color:#222;">
        <div style="background:#0d47a1;color:#fff;padding:9px 12px;display:flex;justify-content:space-between;align-items:center;">
          <b>📝 Làm Bệnh Án</b>
          <button id="n2-close" class="nt3n-btn nt3n-btn-sm nt3n-btn-red">✖ Đóng</button>
        </div>

        <div style="padding:12px;overflow-y:auto;display:flex;flex-direction:column;gap:10px;">
          <div style="background:#fffde7;border:1px solid #ffe082;border-radius:6px;padding:8px 10px;">
            <b>Bệnh nhân:</b> <span id="n2-target-label" style="color:#0d47a1;font-weight:bold;"></span>
            <div id="n2-case-note" style="font-size:11px;color:#607d8b;margin-top:2px;"></div>
          </div>

          <div style="border:1px solid #90caf9;border-radius:6px;padding:9px 10px;background:#f5faff;">
            <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-bottom:6px;">
              <b style="color:#0d47a1;">📄 Phiếu khám bệnh vào viện (HIS)</b>
              <button id="n2-pk-read" class="nt3n-btn nt3n-btn-sm nt3n-btn-light">🔄 Đọc lại phiếu</button>
              <span id="n2-pk-status" style="font-size:12px;"></span>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px 10px;font-size:12px;">
              <label style="grid-column:1 / -1;">Lý do vào viện<textarea id="n2-lydo" rows="2" style="${inStyle}"></textarea></label>
              <label style="grid-column:1 / -1;">Quá trình bệnh lý<textarea id="n2-quatrinh" rows="3" style="${inStyle}"></textarea></label>
              <label>Chẩn đoán vào viện<input id="n2-cd" style="${inStyle}"></label>
              <label>ICD bệnh chính<input id="n2-icd" style="${inStyle}"></label>
            </div>
            <div style="display:grid;grid-template-columns:repeat(6,1fr);gap:6px;margin-top:6px;font-size:11px;">
              <label>Mạch<input id="n2-mach" inputmode="decimal" style="${vStyle}"></label>
              <label>Nhiệt độ<input id="n2-nd" inputmode="decimal" style="${vStyle}"></label>
              <label>HA trên<input id="n2-hah" inputmode="decimal" style="${vStyle}"></label>
              <label>HA dưới<input id="n2-hal" inputmode="decimal" style="${vStyle}"></label>
              <label>Nhịp thở<input id="n2-nt" inputmode="decimal" style="${vStyle}"></label>
              <label>Cân nặng<input id="n2-cn" inputmode="decimal" style="${vStyle}"></label>
            </div>
          </div>

          <div style="border:1px solid #a5d6a7;border-radius:6px;padding:9px 10px;background:#f1f8e9;">
            <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-bottom:6px;">
              <b style="color:#1b5e20;">Bệnh Án Chi Tiết</b>
              <select id="n2-sel-tpl" style="flex:1;min-width:200px;padding:4px;border:1px solid #b0bec5;border-radius:4px;">
                <option value="">— Mặc định —</option>
                ${maus.map((m) => {
                  const k = khoas.find((x) => x.id === m.khoaId);
                  return `<option value="${rpEsc(m.id)}" ${m.id === defMauId ? 'selected' : ''}>[${rpEsc(k ? k.tenKhoa : 'Khoa')}] ${rpEsc(m.tenMau)}</option>`;
                }).join('')}
              </select>
              <button id="n2-n2-def" class="nt3n-btn nt3n-btn-sm nt3n-btn-light">🧹 Về mặc định</button>
              <button id="n2-n2-save" class="nt3n-btn nt3n-btn-sm" title="Lưu 14 ô này vào mẫu đang chọn">💾 Lưu vào mẫu</button>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px 12px;font-size:12px;">
              ${NOI2_EXTRA_FIELDS.map((f) => `<label>${rpEsc(f.label)}<input id="n2-f-${f.key}" style="${inStyle}"></label>`).join('')}
            </div>
          </div>

          <div style="background:#e8eaf6;border:1px solid #c5cae9;border-radius:6px;padding:8px 10px;display:flex;flex-direction:column;gap:6px;font-size:12px;">
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
              <div>
                <b style="display:block;margin-bottom:2px;">🔐 Tài khoản CA:</b>
                <input id="n2-ca-user" type="text" autocomplete="off" value="${getCaUsername().replace(/"/g, '&quot;')}" placeholder="Trống = giữ mặc định HIS" style="width:100%;box-sizing:border-box;padding:4px 7px;border:1px solid #7986cb;border-radius:4px;">
              </div>
              <div>
                <b style="display:block;margin-bottom:2px;">Mật khẩu CA:</b>
                <input id="n2-ca-pwd" type="password" autocomplete="off" value="${getCaPassword().replace(/"/g, '&quot;')}" placeholder="Nhập mật khẩu Smart CA..." style="width:100%;box-sizing:border-box;padding:4px 7px;border:1px solid #7986cb;border-radius:4px;">
              </div>
            </div>
            <label style="display:flex;align-items:center;gap:6px;cursor:pointer;">
              <input id="n2-chk-autosign" type="checkbox" checked>
              <span><b>Tự ký Smart CA ở Bệnh Án</b> (chỉ chặn tab in Bệnh Án) → tự bấm <b>Đóng</b> (#btn_Close)</span>
            </label>
            <label style="display:flex;align-items:center;gap:6px;cursor:pointer;">
              <input id="n2-chk-noi3" type="checkbox" checked>
              <span><b>Tự nối sang Điều trị</b> (Tạo phiếu điều trị → điền Diễn biến, Toàn thân, Bộ phận → <b>KHÔNG ký CA</b>)</span>
            </label>
          </div>
        </div>

        <div style="padding:9px 12px;background:#eceff1;border-top:1px solid #cfd8dc;display:flex;justify-content:flex-end;align-items:center;gap:8px;">
          <button id="n2-btn-run" class="nt3n-btn nt3n-btn-green">▶ Làm Bệnh Án Nội Trú</button>
        </div>
      </div>
    `;
    document.body.appendChild(ov);

    const q = (s) => ov.querySelector(s);
    const v = (s) => String((q(s) || {}).value || '').trim();
    const pkState = { ok: false, extra: {}, reading: false };
    const PK_MAP = [['#n2-lydo', 'lyDoVaoVien'], ['#n2-quatrinh', 'quaTrinhBenhLy'], ['#n2-cd', 'chanDoanBanDau'], ['#n2-icd', 'icdChinh'],
      ['#n2-mach', 'mach'], ['#n2-nd', 'nhietDo'], ['#n2-hah', 'haHigh'], ['#n2-hal', 'haLow'], ['#n2-nt', 'nhipTho'], ['#n2-cn', 'canNang']];

    const renderTarget = () => {
      q('#n2-target-label').textContent = hasSel() ? `${sel.hoTen || ''} ${sel.maBN ? '(' + sel.maBN + ')' : ''}`.trim() : '(chưa chọn dòng trên lưới Buồng điều trị)';
      q('#n2-case-note').textContent = matchedCase
        ? 'Có ca chạy qua script cho BN này: chỉ dùng tham khảo cho Tiền sử và Khám toàn thân, bộ phận khi phiếu không có.'
        : 'Không có ca chạy qua script cho BN này.';
    };
    const setStatus = (txt, color) => { const s = q('#n2-pk-status'); s.textContent = txt; s.style.color = color || '#37474f'; };
    const curMau = () => maus.find((m) => m.id === v('#n2-sel-tpl')) || null;
    const loadN2 = (useDefaults) => {
      const d = useDefaults ? {} : ((curMau() || {}).data || {});
      NOI2_EXTRA_FIELDS.forEach((f) => { q('#n2-f-' + f.key).value = String(d[f.key] || '').trim() || f.def || NOI2_DEFAULT_TEXT; });
    };

    async function readPhieu() {
      if (pkState.reading) return;
      pkState.ok = false; pkState.extra = {};
      sel = readSelectedPatientFromGrid();
      renderTarget();
      if (!hasSel()) { setStatus('Chọn BN trên lưới Buồng điều trị rồi bấm Đọc lại phiếu.', '#c62828'); return; }
      pkState.reading = true;
      q('#n2-pk-read').disabled = true;
      setStatus('⏳ Đang đọc phiếu khám vào viện trên HIS...');
      try {
        const pk = await readPhieuVaoVienFromHis(sel);
        const labels = pk._labels || [];
        const noLb = labels.filter((x) => !x.label).map((x) => x.name);
        const noVal = labels.filter((x) => x.label && !x.value).map((x) => x.name);
        const lbReport = (noLb.length ? ` Không thấy nhãn: ${noLb.join(', ')}.` : '') + (noVal.length ? ` Có nhãn nhưng chưa đọc được: ${noVal.join(', ')}.` : '');
        if (labels.length && noLb.length === labels.length) {
          setStatus(`✖ Trang nhận về không giống Phiếu khám bệnh vào viện (${pk._textLen || 0} ký tự, không thấy nhãn nào). Các ô để trống, bạn tự nhập.`, '#c62828');
          log('✖ [Làm Bệnh Án] Trang phiếu nhận về không có nhãn nào quen thuộc');
          return;
        }
        const bad = checkPhieuPatient(pk, sel);
        if (bad) {
          setStatus(`✖ Không dùng phiếu: ${bad}. Các ô để trống, bạn tự nhập.${lbReport}`, '#c62828');
          log(`✖ [Làm Bệnh Án] Không dùng phiếu khám vào viện: ${bad}`);
          return;
        }
        PK_MAP.forEach(([id, key]) => { q(id).value = String(pk[key] || '').trim(); });
        pkState.extra = {
          tienSuBanThan: pk.tienSuBanThan || '', tienSuGiaDinh: pk.tienSuGiaDinh || '',
          khamToanThan: pk.khamToanThan || '', khamBoPhan: pk.khamBoPhan || '',
          tenBenh: pk.tenBenh || '', icdPhu: pk.icdPhu || ''
        };
        pkState.ok = true;
        const got = PK_MAP.filter(([, key]) => String(pk[key] || '').trim()).length;
        setStatus(`✔ Đã đọc ${got}/${PK_MAP.length} mục, đúng BN.` + lbReport, lbReport ? '#e65100' : '#1b5e20');
        log(`✔ [Làm Bệnh Án] Đọc phiếu khám vào viện: ${got}/${PK_MAP.length} mục`);
      } catch (e) {
        setStatus(`✖ Chưa đọc được phiếu: ${e.message}. Bạn có thể tự nhập.`, '#c62828');
        log('✖ [Làm Bệnh Án] Đọc phiếu khám vào viện: ' + e.message);
      } finally {
        pkState.reading = false;
        q('#n2-pk-read').disabled = false;
      }
    }

    q('#n2-pk-read').onclick = readPhieu;
    q('#n2-sel-tpl').onchange = () => loadN2(false);
    q('#n2-n2-def').onclick = () => loadN2(true);
    q('#n2-n2-save').onclick = () => {
      const m = curMau();
      if (!m) { alert('Chọn một mẫu bệnh trong danh sách trước khi lưu.'); return; }
      const all = readJSON(K_MAU, []);
      const idx = all.findIndex((x) => x.id === m.id);
      if (idx < 0) { alert('Không thấy mẫu này nữa (có thể đã bị xoá).'); return; }
      if (!canEditMau(all[idx])) { alert(`Mẫu "${all[idx].tenMau}" do tài khoản "${getMauAuthor(all[idx])}" tạo, bạn không sửa được.`); return; }
      all[idx].data = Object.assign({}, all[idx].data);
      NOI2_EXTRA_FIELDS.forEach((f) => { all[idx].data[f.key] = v('#n2-f-' + f.key); });
      writeJSON(K_MAU, all); markMauDirty();
      m.data = all[idx].data;
      log(`💾 Đã lưu 14 ô Bệnh Án Chi Tiết vào mẫu "${all[idx].tenMau}".`);
      alert(`Đã lưu 14 ô vào mẫu "${all[idx].tenMau}".`);
    };

    q('#n2-btn-run').onclick = async () => {
      sel = readSelectedPatientFromGrid();
      if (!hasSel()) { alert('Hãy chọn bệnh nhân trên lưới Buồng điều trị trước.'); return; }
      if (pkState.reading) { alert('Đang đọc phiếu, chờ một chút.'); return; }
      const hah = v('#n2-hah'), hal = v('#n2-hal');
      if (!!hah !== !!hal) { alert('Huyết áp cần đủ cả số trên và số dưới (hoặc để trống cả hai).'); return; }
      const empties = [['#n2-lydo', 'Lý do vào viện'], ['#n2-quatrinh', 'Quá trình bệnh lý'], ['#n2-cd', 'Chẩn đoán vào viện']].filter(([id]) => !v(id)).map(([, lb]) => lb);
      if (empties.length && !confirm(`${empties.join(', ')} đang trống.\nVẫn làm Bệnh Án?`)) return;
      const TEXT_KEYS = ['khamToanThan', 'khamBoPhan', 'tienSuBanThan', 'tienSuGiaDinh', 'tenBenh', 'icdPhu'];
      const pickText = (src) => { const o = {}; TEXT_KEYS.forEach((k) => { const x = String((src || {})[k] || '').trim(); if (x) o[k] = x; }); return o; };
      const m = curMau();
      const data = Object.assign({}, pickText(m && m.data), pickText(matchedCase && matchedCase.data), pickText(pkState.extra), {
        lyDoVaoVien: v('#n2-lydo'),
        quaTrinhBenhLy: v('#n2-quatrinh'),
        chanDoanBanDau: v('#n2-cd'),
        icdChinh: v('#n2-icd').toUpperCase(),
        mach: v('#n2-mach'), nhietDo: v('#n2-nd'), haHigh: hah, haLow: hal, nhipTho: v('#n2-nt'), canNang: v('#n2-cn'), spo2: ''
      });
      NOI2_EXTRA_FIELDS.forEach((f) => { data[f.key] = v('#n2-f-' + f.key); });
      const rec = {
        maBN: sel.maBN || (matchedCase && matchedCase.maBN) || '',
        hoTen: sel.hoTen || (matchedCase && matchedCase.hoTen) || '',
        tenKhoa: (matchedCase && matchedCase.tenKhoa) || ((m && khoas.find((k) => k.id === m.khoaId)) || {}).tenKhoa || '',
        data
      };
      const enteredUser = v('#n2-ca-user');
      const enteredPwd = q('#n2-ca-pwd').value;
      if (enteredUser) setCaUsername(enteredUser);
      if (enteredPwd) setCaPassword(enteredPwd);
      const autoSignN2 = q('#n2-chk-autosign').checked;
      const continueToNoi3 = q('#n2-chk-noi3').checked;
      ov.remove();
      try {
        await runNoi2BenhAnWorkflow(rec, { autoSignN2, continueToNoi3 });
      } catch (e) {
        log('✖ Lỗi Làm Bệnh Án: ' + e.message);
        alert('✖ Lỗi Làm Bệnh Án:\n' + e.message);
      }
    };

    q('#n2-close').onclick = () => ov.remove();
    ov.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') ov.remove(); });
    renderTarget();
    loadN2(false);
    readPhieu();
  }

  function initNoiTruMiniBar() {
    injectStyles();
    const cases = readJSON(K_CASES, []);
    const latest = cases[0] || null;
    const curDept = readCurrentDeptRoom();
    const curKhoaLabel = curDept.khoa || (IS_PHC ? 'Phòng Hành Chính' : 'Nội Trú');

    const fab = document.createElement('div');
    fab.id = 'nt3n-fab';
    fab.innerHTML = `
      <div id="nt3n-fab-head">
        <span>🏥 ${curKhoaLabel}</span>
        <button id="nt3n-fab-tgl" class="nt3n-btn nt3n-btn-sm nt3n-btn-light">▾</button>
      </div>
      <div id="nt3n-fab-body">
        ${IS_PHC ? `<button id="nt3n-go-dtnt" class="nt3n-btn nt3n-btn-green">➡ Điều trị nội trú</button>` : ''}
        ${IS_DTNT ? `<button id="nt3n-start-n2" class="nt3n-btn nt3n-btn-green" title="Mở màn Làm Bệnh Án: đọc phiếu khám vào viện, sửa Bệnh Án Chi Tiết rồi chạy">📝 Làm Bệnh Án</button>` : ''}
        <button id="nt3n-back-orig" class="nt3n-btn nt3n-btn-orange" title="${BACK_KHOA_FIXED} - ${BACK_PHONG_FIXED}">⬅ Đơn nguyên cấp cứu ban đầu</button>
        <button id="nt3n-nt-abort" class="nt3n-btn nt3n-btn-red" title="Dừng toàn bộ quá trình đang chạy & chuyển trang">⛔ Stop</button>
      </div>
      <div id="nt3n-mini-status" style="font:11px Arial,sans-serif;color:#bbdefb;margin-top:4px;max-width:320px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
        ${IS_PHC ? 'Tạm dừng: Nhập BN → Kê giường → Lưu giường' : 'Sẵn sàng Bắt đầu ở Bệnh Án'}
      </div>
    `;
    document.body.appendChild(fab);
    makeDraggable(fab, fab.querySelector('#nt3n-fab-head'), 'nt3n.fabpos.nt2');

    fab.querySelector('#nt3n-fab-tgl').onclick = () => {
      const b = fab.querySelector('#nt3n-fab-body');
      const hidden = b.style.display === 'none';
      b.style.display = hidden ? 'flex' : 'none';
      fab.querySelector('#nt3n-fab-tgl').textContent = hidden ? '▾' : '▸';
    };

    const btnDT = fab.querySelector('#nt3n-go-dtnt');
    if (btnDT) btnDT.onclick = () => { const lc = getLastLocalCase(); navigateToDieuTriNoiTru(lc ? lc.maBN : '', lc ? lc.hoTen : ''); };
    const btnStartN2 = fab.querySelector('#nt3n-start-n2');
    if (btnStartN2) {
      btnStartN2.onclick = async () => {
        const curSel = readSelectedPatientFromGrid();
        if (!curSel.maBN && !curSel.hoTen) {
          const lc = getLastLocalCase();
          if (lc && (lc.maBN || lc.hoTen)) {
            const ok = await filterPatientInDTNT(lc.maBN, lc.hoTen);
            if (ok) await sleep(400);
          }
        }
        openStartAtNoi2Modal();
      };
      btnStartN2.oncontextmenu = (e) => {
        e.preventDefault();
        e.stopPropagation();
        openStartAtNoi2Modal();
      };
    }
    fab.querySelector('#nt3n-back-orig').onclick = startNavBackOrigin;
    fab.querySelector('#nt3n-nt-abort').onclick = () => cancelAllWorkflow(true);
  }

  function initNavAbortMiniBar(stageLabel) {
    if (!getActiveNav()) return;
    injectStyles();
    const fab = document.createElement('div');
    fab.id = 'nt3n-fab';
    fab.innerHTML = `
      <div id="nt3n-fab-head"><span>🏥 ${SCRIPT_NAME} — ${stageLabel}</span></div>
      <div id="nt3n-fab-body">
        <button id="nt3n-nav-abort" class="nt3n-btn nt3n-btn-red">⛔ Stop</button>
      </div>
      <div id="nt3n-mini-status" style="font:11px Arial,sans-serif;color:#bbdefb;margin-top:4px;">Đang tự chuyển tiếp...</div>
    `;
    document.body.appendChild(fab);
    fab.style.right = '14px';
    fab.style.bottom = '48px';
    fab.querySelector('#nt3n-nav-abort').onclick = () => cancelAllWorkflow(true);
  }

  const _navRedirecting = handleAfterSelDept();

  if (_navRedirecting) {
    initNavAbortMiniBar('Chuyển trang');
  } else if (IS_NGOAITRU) {
    const _curDept = readCurrentDeptRoom();
    if (_curDept.khoa && _curDept.phong) {
      writeJSON(K_ORIGIN, { khoa: _curDept.khoa, phong: _curDept.phong, url: location.href, savedAt: Date.now() });
    }
    initNgoaiTruUI();
    startSyncLoop();
  } else if (IS_SELDEPT) {
    const _nav = getActiveNav();
    injectStyles();
    const fab = document.createElement('div');
    fab.id = 'nt3n-fab';
    fab.innerHTML = `
      <div id="nt3n-fab-head"><span>🏥 ${SCRIPT_NAME} — Thiết lập phòng</span></div>
      <div id="nt3n-fab-body">
        <button id="nt3n-retry-sel" class="nt3n-btn nt3n-btn-green" title="Khoa ${ORIGIN_DEPT_CODE} / Phòng ${ORIGIN_SUBDEPT_CODE}">⬅ Về phòng khám</button>
        ${_nav ? '<button id="nt3n-nav-abort" class="nt3n-btn nt3n-btn-red">⛔ Stop</button>' : ''}
      </div>
      <div id="nt3n-mini-status" style="font:11px Arial,sans-serif;color:#bbdefb;margin-top:4px;">${_nav ? 'Đang tự chọn: ' + (_nav.label || '') : 'Chờ bạn tự chọn phòng (script không tự thao tác)'}</div>
    `;
    document.body.appendChild(fab);
    fab.style.right = '14px';
    fab.style.bottom = '48px';
    fab.querySelector('#nt3n-retry-sel').onclick = () => startNavBackOrigin();
    const _ab = fab.querySelector('#nt3n-nav-abort');
    if (_ab) _ab.onclick = () => cancelAllWorkflow(true);
    handleSelDeptPage();
  } else if (IS_NOITRU) {
    initNoiTruMiniBar();
    startSyncLoop();
    if (IS_PHC) handlePhcPage();
    if (IS_DTNT) handleDtntPage();
  }

  unsafeWindow.NT3N = {
    version: SCRIPT_VER,
    scan: scanCurrentPageAndPopups,
    clearNav,
    getCases: () => readJSON(K_CASES, []),
    getOrigin: () => readJSON(K_ORIGIN, null),
    getTestCfg,
    openStartAtNoi2Modal,
    cancelAllWorkflow,
    logLines
  };
})();
