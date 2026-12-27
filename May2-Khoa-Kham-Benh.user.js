// ==UserScript==
// @name         KHOA KHÁM BỆNH LẠNG GIANG
// @namespace    https://bvbacgiang.vncare.vn/his-anhdung
// @version      0.1.22.2
// @updateURL    https://raw.githubusercontent.com/anhdungbvlg-dot/ANHDUNG/main/May2-Khoa-Kham-Benh.user.js
// @downloadURL  https://raw.githubusercontent.com/anhdungbvlg-dot/ANHDUNG/main/May2-Khoa-Kham-Benh.user.js
// @description  KHOA KHÁM BỆNH LẠNG GIANG – VNPT HIS, trang Khám bệnh ngoại trú: 1 bảng gộp danh sách BN (lưới Khám bệnh), dòng việc chạy tự động (bộ máy Phòng Khám 105), khung Khám bệnh + tick CLS, Tóm tắt Quản Lý Bệnh Án, CLS hôm nay, bước Xử trí (nhập viện / chuyển tuyến), Báo Cáo Trực Ngoài Giờ.
// @author       ANHDUNG
// @match        https://bvbacgiang.vncare.vn/vnpthis/main/manager.jsp*
// @run-at       document-idle
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_deleteValue
// @grant        GM_listValues
// @grant        GM_xmlhttpRequest
// @grant        unsafeWindow
// @connect      script.google.com
// @connect      script.googleusercontent.com
// @connect      onehealth2.vncare.vn
// @connect      bvbacgiang.vncare.vn
// @require      https://cdn.jsdelivr.net/npm/pptxgenjs@3.12.0/dist/pptxgen.bundle.js
// @require      https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js
// @require      https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js
// @require      https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js
// ==/UserScript==
const THANG_PHAT_HANH = '2026-12';
const TEN_MAY = 'Máy 2';

(function () {
  'use strict';
  if (window.top !== window.self) return;
  if (!/func=\.\.\/ngoaitru\/NGT02K001_KB_MHC_vs2/i.test(location.search)) return;
  if (document.getElementById('hisad-overlay') || document.getElementById('hisad-khoa')) return;

  const HAD = {
    version: (typeof GM_info !== 'undefined' && GM_info.script && GM_info.script.version) || '0.1.22.2',
    may: typeof TEN_MAY === 'undefined' ? '' : TEN_MAY,
    cur: null,
    engine: null,
    ui: null,
    _ev: {},
    on(e, fn) { (this._ev[e] = this._ev[e] || []).push(fn); },
    emit(e, d) { (this._ev[e] || []).forEach((fn) => { try { fn(d); } catch (err) { console.error('[KHOA KHÁM BỆNH LẠNG GIANG] sự kiện ' + e + ':', err); } }); },
    host(name) { return document.getElementById('hisad-host-' + name); },
    viecKhac: [],
  };

  const KHOA = (() => {
    const TEN = 'KHOA KHÁM BỆNH LẠNG GIANG', LINK = 'https://raw.githubusercontent.com/anhdungbvlg-dot/ANHDUNG/main/May2-Khoa-Kham-Benh.user.js', K_MO = 'khoathang.mo.v1';
    const PASS_SHA256 = 'de863771537d9bbccadb3e24357c0947a8e1a36c708acefc72af7911136d5370';
    const pad = (n) => String(n).padStart(2, '0');
    const thangNay = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1); };
    const chuThang = (k) => (k ? k.slice(5) + '/' + k.slice(0, 4) : '?');
    const chuan = (v) => {
      const s = String(v || '').trim(); let m = /^(\d{4})\D(\d{1,2})$/.exec(s), y, t;
      if (m) { y = m[1]; t = +m[2]; } else if ((m = /^(\d{1,2})\D(\d{4})$/.exec(s))) { y = m[2]; t = +m[1]; } else return '';
      return t >= 1 && t <= 12 ? y + '-' + pad(t) : '';
    };
    const PHAT_HANH = chuan(typeof THANG_PHAT_HANH === 'undefined' ? '' : THANG_PHAT_HANH);
    const dsMo = () => { try { const v = JSON.parse(GM_getValue(K_MO, '[]')); return Array.isArray(v) ? v : []; } catch (_) { return []; } };
    const duocDung = () => { const t = thangNay(); return PHAT_HANH >= t || dsMo().includes(t); };
    const bam = async (s) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map((x) => x.toString(16).padStart(2, '0')).join('');
    const dangBan = () => {
      const E = HAD.engine;
      try { if (E && (E.isRunning() || E.isPaused())) return true; } catch (_) {}
      return HAD.viecKhac.some((f) => { try { return !!f(); } catch (_) { return false; } });
    };
    const soSanh = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d; } return 0; };
    async function docBanMoi() {
      const c = new AbortController(), t = setTimeout(() => c.abort(), 6000);
      try {
        const r = await fetch(LINK, { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal: c.signal });
        if (!r.ok) return null;
        const rd = r.body.getReader(), giai = new TextDecoder(); let s = '';
        while (s.length < 6000) { const { done, value } = await rd.read(); if (done) break; s += giai.decode(value, { stream: true }); }
        rd.cancel().catch(() => {});
        const v = /@version\s+([\d.]+)/.exec(s), p = /THANG_PHAT_HANH\s*=\s*['"]([^'"]*)['"]/.exec(s);
        return v ? { ver: v[1], thang: p ? chuan(p[1]) : '' } : null;
      } catch (_) { return null; } finally { clearTimeout(t); }
    }

    let khung = null, dangKhoa = false, khiMo = null;
    const el = (tag, css, chu) => { const e = document.createElement(tag); if (css) e.style.cssText = css; if (chu != null) e.textContent = chu; return e; };
    const NUT = 'border:none;border-radius:4px;padding:6px 10px;font:bold 12px Arial,sans-serif;cursor:pointer;color:#fff;';
    function dungKhung() {
      khung = el('div', 'position:fixed;z-index:2147483647;right:14px;bottom:14px;font:13px Arial,sans-serif;color:#222');
      khung.id = 'hisad-khoa';
      const nho = el('div', 'background:#b71c1c;color:#fff;border:2px solid #fff;border-radius:8px;padding:7px 12px;font-weight:bold;cursor:pointer;box-shadow:0 3px 10px rgba(0,0,0,.35);user-select:none', '🔒 ' + TEN + (HAD.may ? ' · ' + HAD.may : '') + ' – bấm để mở khoá');
      nho.id = 'hisad-khoa-nho';
      const to = el('div', 'display:none;width:300px;box-sizing:border-box;background:#fff;border:2px solid #b71c1c;border-radius:8px;padding:10px 12px;box-shadow:0 4px 18px rgba(0,0,0,.35)');
      to.id = 'hisad-khoa-to';
      const dau = el('div', 'display:flex;justify-content:space-between;align-items:center;font-weight:bold;color:#b71c1c;margin-bottom:6px');
      const thu = el('button', NUT + 'background:#eceff1;color:#263238;padding:2px 9px', '–'); thu.type = 'button'; thu.title = 'Thu gọn';
      dau.append(el('span', '', '🔒 ' + TEN), thu);
      const nhac = el('div', 'margin-bottom:8px;line-height:1.4'); nhac.id = 'hisad-khoa-nhac';
      const hang = el('div', 'display:flex;gap:6px;margin-bottom:8px');
      const mk = el('input', 'flex:1;min-width:0;box-sizing:border-box;border:1px solid #90a4ae;border-radius:4px;padding:6px 8px;font:13px Arial,sans-serif;color:#222;background:#fff');
      mk.type = 'password'; mk.placeholder = 'Mật khẩu'; mk.autocomplete = 'new-password'; mk.id = 'hisad-khoa-mk';
      const moNut = el('button', NUT + 'background:#2e7d32', 'Mở khoá'); moNut.type = 'button'; moNut.id = 'hisad-khoa-mo';
      hang.append(mk, moNut);
      const cn = el('button', NUT + 'background:#1565c0;width:100%', '🔄 Cập nhật bản mới'); cn.type = 'button'; cn.id = 'hisad-khoa-cn';
      const bao = el('div', 'min-height:16px;margin-top:7px;line-height:1.4;font-size:12px'); bao.id = 'hisad-khoa-bao';
      const chan = el('div', 'margin-top:4px;font-size:11px;color:#607d8b', (HAD.may ? HAD.may + ' · ' : '') + 'Bản ' + HAD.version + ' · phát hành tháng ' + chuThang(PHAT_HANH));
      to.append(dau, nhac, hang, cn, bao, chan);
      khung.append(nho, to);
      const noi = (s, mau) => { bao.textContent = s; bao.style.color = mau || '#c62828'; };
      const veNhac = () => { nhac.textContent = 'Tháng ' + chuThang(thangNay()) + ': nhập mật khẩu để dùng đến hết tháng, hoặc cập nhật bản mới của tháng này.'; };
      nho.addEventListener('click', () => { nho.style.display = 'none'; to.style.display = 'block'; veNhac(); noi(''); mk.focus(); });
      thu.addEventListener('click', () => { to.style.display = 'none'; nho.style.display = 'block'; });
      ['keydown', 'keyup', 'keypress'].forEach((k) => to.addEventListener(k, (e) => e.stopPropagation()));
      const thu1 = async () => {
        const v = mk.value.trim(); if (!v) { noi('Chưa nhập mật khẩu.'); mk.focus(); return; }
        if (await bam(v) !== PASS_SHA256) { noi('Sai mật khẩu.'); mk.value = ''; mk.focus(); return; }
        GM_setValue(K_MO, JSON.stringify([...new Set(dsMo().concat(thangNay()))].sort().slice(-24)));
        moRa();
      };
      moNut.addEventListener('click', thu1);
      mk.addEventListener('keydown', (e) => { if (e.key === 'Enter') thu1(); });
      cn.addEventListener('click', async () => {
        cn.disabled = true; cn.style.opacity = '.6'; noi('Đang xem bản mới…', '#1565c0');
        const b = await docBanMoi();
        cn.disabled = false; cn.style.opacity = '1';
        if (b && soSanh(b.ver, HAD.version) <= 0) { noi('Chưa có bản mới hơn ' + HAD.version + '. Nhập mật khẩu, hoặc thử lại khi có bản mới.'); return; }
        window.open(LINK, '_blank');
        if (b && !(b.thang >= thangNay())) noi('Bản ' + b.ver + ' phát hành tháng ' + chuThang(b.thang) + ' nên cập nhật xong vẫn phải nhập mật khẩu.', '#e65100');
        else noi('Bấm Cập nhật ở trang Tampermonkey vừa mở, rồi quay lại đây bấm F5.', '#2e7d32');
      });
      const st = el('style'); st.id = 'hisad-khoa-css';
      st.textContent = '#hisad-fab,#hisad-overlay,#hisad-engine,#hisadQlbaBar,[data-hisad-qlba-modal]'.split(',').map((s) => 'html.hisad-dang-khoa ' + s.trim()).join(',') + '{display:none!important}';
      (document.head || document.documentElement).append(st);
    }
    function khoaLai() {
      dangKhoa = true;
      if (!khung) dungKhung();
      khung.querySelector('#hisad-khoa-to').style.display = 'none'; khung.querySelector('#hisad-khoa-nho').style.display = 'block';
      khung.querySelector('#hisad-khoa-mk').value = '';
      document.documentElement.classList.add('hisad-dang-khoa');
      document.body.append(khung);
      console.log('[' + TEN + '] 🔒 tháng ' + chuThang(thangNay()) + ' – chờ mật khẩu hoặc bản mới');
    }
    function moRa() {
      dangKhoa = false;
      document.documentElement.classList.remove('hisad-dang-khoa');
      if (khung) khung.remove();
      if (khiMo) { const f = khiMo; khiMo = null; f(); }
    }
    return {
      batDau(chay) {
        if (duocDung()) chay(); else { khiMo = chay; khoaLai(); }
        setInterval(() => {
          if (dangKhoa) { if (duocDung()) moRa(); }
          else if (!duocDung() && !dangBan()) khoaLai();
        }, 5000);
      },
    };
  })();

  KHOA.batDau(function chayCacPhan() {
  try {
(function () {
  'use strict';

  const SCRIPT_ID = 'HISAD';
  const SCRIPT_VERSION = '1.1.7';
  const SCRIPT_NS = 'hisad';

  const ATTR = { print: 'data-' + SCRIPT_NS + '-print', hosts: 'data-' + SCRIPT_NS + '-hosts',
                 hooked: 'data-' + SCRIPT_NS + '-hooked', ok: 'data-' + SCRIPT_NS + '-ok',
                 blob: 'data-' + SCRIPT_NS + '-blobblock' };
  const EVT = { print: SCRIPT_NS + '-print', fallback: SCRIPT_NS + '-fallback' };

  const PHIEU_KB = { id: 'dlgPhieuKBifmView', srcMatch: 'NGT02K005_phieukhambenh', timeout: 30000 };

  const CONFIG = {
    timeout: 12000,
    resumeKey: 'F9',
    stepDelay: 100,
    popupDelay: 200,

    saveCloseTexts: ['lưu & đóng', 'lưu và đóng', 'lưu&đóng'],

    autoConfirmAll: true,
    confirmSelector: '#alertify-ok',
    confirmBlock: ['đã được chỉ định', 'trùng'],

    print: { enabled: false, hosts: ['onehealth2.vncare.vn'] },

    sign: {
      buttonSelector: '#btnKy',
      buttonText: 'ký số',
      doneTexts: ['ký thành công', 'đã ký'],
      signPopupSelector: '',
      timeout: 60000,
    },

    popups: [],
  };

  const KHAM = { id: 'dlgKhamifmView', srcMatch: 'NGT02K002_KhamBenhHoiBenh',
                 open: { selector: '#toolbarIdbtnExam' }, openConfirm: { selector: '#alertify-ok' } };
  const TPL = [];

  const TG_CD = 'Bệnh lý tuyến giáp';
  const TG_QT1 = 'Bệnh nhân đang điều trị ngoại trú Bệnh lý tuyến giáp, nay tiếp tục khám và điều trị';
  const TG_QT2 = 'Bệnh nhân đang điều trị ngoại trú bệnh tuyến giáp, nay tiếp tục khám và điều trị';
  const COPD_CD = 'Bệnh phổi tắc nghẽn mạn tính';
  const COPD_QT = 'Bệnh nhân đang điều trị ngoại trú Bệnh phổi tắc nghẽn mạn tính, nay tiếp tục khám và điều trị';
  const TIME_INPUT = '#ui-datepicker-div > div.ui-timepicker-div > dl > dd.ui_tpicker_time > input';
  const TIME_INPUT_THUOC = '#ui-datepicker-div > div:nth-of-type(2) > dl > dd:nth-of-type(1) > input';
  const COPD_KT_OPEN = '#txtTHOIGIANRAVIEN ~ span, #khambenh > div:nth-child(45) > div:nth-child(1) > div.col-md-4.low-padding > div > span';

  const SINH_TON = [
    {"type":"input","selector":"#txtKHAMBENH_MACH","value":"80","mark":true},
    {"type":"input","selector":"#txtKHAMBENH_NHIETDO","value":"37","mark":true},
    {"type":"input","selector":"#txtKHAMBENH_HUYETAP_HIGH","value":"110","mark":true,"panel":"hah"},
    {"type":"input","selector":"#txtKHAMBENH_HUYETAP_LOW","value":"70","mark":true,"panel":"hal"},
    {"type":"input","selector":"#txtKHAMBENH_NHIPTHO","value":"20","mark":true},
    {"type":"input","selector":"#txtKHAMBENH_SPO2","value":"98","mark":true},
    {"type":"input","selector":"#txtKHAMBENH_CANNANG","value":"50","mark":true,"panel":"cannang"},
    {"type":"input","selector":"#txtKHAMBENH_CHIEUCAO","value":"160","mark":true},
    {"type":"input","selector":"#txtKHAMBENH_TOANTHAN","value":"bệnh nhân tỉnh, da niêm mạc hồng, không phù không xuất huyết, hạch ngoại vi không to, tuyến giáp không sờ thấy","mark":true,"overwrite":true},
    {"type":"input","selector":"#txtKHAMBENH_BOPHAN","value":"tim nhịp đều rõ, phổi rì rào phế nang rõ, không rales, không khó thở","mark":true,"overwrite":true},
  ];
  const BENH_PHU = () => ({"type":"comboMulti","label":"B3","bp":true,"selector":"#txtMACHANDOANRAVIEN_KEMTHEO","listSelector":"#txtCHANDOANRAVIEN_KEMTHEO, #txtCHANDOANRAVIEN_KHAC","values":[]});
  const KY_CLS = {"type":"saveSign","label":"B13","selector":"#btnKyCa","maxConfirm":1,"doneAlert":["thành công"],"exclude":["NGT02K002_KhamBenhHoiBenh","NGT02K018_DonThuocMau"],"loginMatch":["ausca.vnpt.vn"],"timeout":300000,"confirmSelector":"#btnConfirm","confirmIn":{"id":"divCALOGINifmView","srcMatch":"CA_LOGIN_FORM"},"confirmNeeds":"input[type=password]"};
  const KY_THUOC = {"type":"saveSign","label":"B13","selector":"#btnSaveCA","maxConfirm":1,"exclude":["NGT02K002_KhamBenhHoiBenh","NGT02K018_DonThuocMau"],"loginMatch":["ausca.vnpt.vn"],"timeout":300000,"confirmSelector":"#btnConfirm","confirmIn":{"id":"divCALOGINifmView","srcMatch":"CA_LOGIN_FORM"},"confirmNeeds":"input[type=password]"};
  const GIO_CLS = {"type":"timeShift","label":"B11","open":"#spTGCHIDINH","timeInput":TIME_INPUT_THUOC,"base":"his","learn":true,"addMinutes":1,"addSeconds":15,"noSecMinutes":2,
                   "doneSelector":"#ui-datepicker-div .ui-datepicker-close","verify":"#txtTGCHIDINH","fallbackPause":"chỉnh giờ chỉ định CLS"};
  const CHAN_TAB_BAT = {"type":"blockTabs","label":"Chặn tab","on":true};
  const CHAN_TAB_TAT = {"type":"blockTabs","label":"Chặn tab","on":false};
  const CLS = (mau) => [
    {"type":"click","label":"B8","selector":"#btnCDDV","discover":true,"discoverWait":8000,"discoverDump":true},
    {"type":"click","label":"B9","selector":"#btnPhieuMau","global":true,"discover":true,"discoverWait":8000,"discoverDump":true},
    {"type":"click","label":"B10","double":true,"selector":"#\\3" + mau + " > td.jqgrid-rownum","in":{"discovered":true}},
    {"type":"waitClosed","discovered":true,"timeout":60000},
    {"type":"wait","ms":1000},
  ];
  const CLS_B9 = {"type":"cls","label":"B9"};
  const CLS_CD = () => [
    {"type":"click","label":"B8","selector":"#btnCDDV","discover":true,"discoverWait":8000,"discoverDump":true},
    CLS_B9,
    {"type":"wait","ms":1000},
  ];
  const HOI_BENH = (qt, lydo) => [
    {"type":"click","selector":"#liHoiBenh > a","expectActive":"#liHoiBenh"},
    {"type":"input","selector":"#txtLYDOVAOVIEN","value":lydo || "Khám bệnh ngoại trú","mark":true},
    {"type":"input","selector":"#txtQUATRINHBENHLY","value":qt,"mark":true,"overwrite":true},
  ];
  const IN_CHI_DINH = [
    {"type":"click","label":"B15","selector":"#toolbarIdbtnPrint","global":true},
    {"type":"click","label":"B16","selector":"#toolbarIdgroup_2_1 > a","global":true},
  ];
  const ICD = (code) => ({"type":"combo","selector":"#txtMACHANDOANRAVIEN","value":code,"nameSelector":"#txtCHANDOANRAVIEN","hidSelector":"#hidICD_RAVIEN","overwrite":true,"mark":true});
  const ICD_CHAC = (code, label) => ({"type":"combo","label":label,"selector":"#txtMACHANDOANRAVIEN","value":code,"nameSelector":"#txtCHANDOANRAVIEN","hidSelector":"#hidICD_RAVIEN","overwrite":true,"mark":true,
                                      "robust":true,"suggestTimeout":10000,"retry":1,"required":true});
  const CD_BD = (txt) => ({"type":"input","selector":"#txtCHANDOANBANDAU","value":txt,"overwrite":true});
  const VONG2 = () => Object.assign({}, KHAM, {
    steps: [ BENH_PHU() ],
    afterSteps: [],
    finalClick: "#btnLuuDong",
    endSteps: [ CHAN_TAB_TAT, ...IN_CHI_DINH ],
    sign: false });
  const KHAM_CLS = (cd, icd, qt, lydo, mau) => [
    Object.assign({}, KHAM, {
      steps: [ CD_BD(cd), ...SINH_TON, ICD(icd), BENH_PHU() ],
      afterSteps: [ ...HOI_BENH(qt, lydo), ...CLS_CD(), GIO_CLS, KY_CLS ],
      sign: false }),
  ];

  TPL[1] = { name: "Tuyến Giáp 3 chỉ số", print: false, popups: [
    Object.assign({}, KHAM, {
      steps: [ CD_BD(TG_CD), ...SINH_TON, ICD("E03.9"), BENH_PHU() ],
      afterSteps: [ ...HOI_BENH(TG_QT1, ""), ...CLS_CD(), GIO_CLS,
        CHAN_TAB_BAT, KY_CLS,
        {"type":"wait","label":"Chờ tab ký CA","ms":3000},
        CHAN_TAB_TAT, ...IN_CHI_DINH,
      ],
      sign: false }),
  ] };

  TPL[2] = { name: "Tuyến Giáp Full - Time", print: false, popups: [
    Object.assign({}, KHAM, {
      steps: [ CD_BD(TG_CD), ...SINH_TON, ICD("E03.9") ],
      afterSteps: [ ...HOI_BENH(TG_QT2), ...CLS_CD(), GIO_CLS,
        {"type":"pause","label":"B11.1","message":"kiểm tra giờ chỉ định / xét nghiệm"},
        CHAN_TAB_BAT, KY_CLS ],
      sign: false }),
    VONG2(),
  ] };

  TPL[3] = { name: "Tuyến Giáp Full - Auto", print: false, popups: [
    Object.assign({}, KHAM, {
      steps: [ CD_BD(TG_CD), ...SINH_TON, ICD("E03.9") ],
      afterSteps: [ ...HOI_BENH(TG_QT1), ...CLS_CD(), GIO_CLS, CHAN_TAB_BAT, KY_CLS ],
      sign: false }),
    VONG2(),
  ] };

  TPL[4] = { name: "COPD", print: false, popups: [
    Object.assign({}, KHAM, {
      steps: [ CD_BD(COPD_CD), ...SINH_TON, ICD_CHAC("J44.9", "Bệnh chính"), BENH_PHU() ],
      afterSteps: [
        ...HOI_BENH(COPD_QT),
        ICD_CHAC("J44.9", "Kiểm tra bệnh chính"),
        {"type":"click","label":"B8","selector":"#btnThuoc","discover":true},
        {"type":"click","label":"B9","selector":"#btnDTMau","global":true,"discover":true,"discoverWait":8000},
        {"type":"click","label":"B10-DT","double":true,"selector":"#\\32 > td.jqgrid-rownum","in":{"discovered":true}},
        {"type":"waitClosed","discovered":true,"timeout":60000},
        {"type":"waitStable","label":"B10.9","in":{"srcMatch":"NTU02D010_CapThuoc"},"min":3000,"stable":1500,"timeout":20000},
        {"type":"timeShift","label":"B11","open":"#spTHOI_GIAN","timeTab":"#ui-datepicker-div > div:nth-of-type(2) > dl > dt:nth-of-type(1)","timeInput":TIME_INPUT_THUOC,"addMinutes":3,
         "base":"max","verify":"#txtTHOI_GIAN","verifySel":"#txtTHOI_GIAN",
         "doneSelector":"#ui-datepicker-div .ui-datepicker-close","verifyNear":true,"fallbackPause":"chỉnh ô Thời gian (+3 phút)"},
        {"type":"recheckTime","label":"B12.9"},
        KY_THUOC,
        {"type":"print","label":"B14","timeout":20000,"settle":1500},
        {"type":"input","label":"B15.1","selector":"#txtKHAMBENH_PPDIEUTRI","value":"Cấp toa cho về","overwrite":true,"mark":true,"in":PHIEU_KB},
        {"type":"pick","label":"B15.2","selector":"#cboXUTRIKHAMBENHID","match":["1-cấp toa cho về","1 - cấp toa cho về","cấp toa cho về"],"mark":true,"in":PHIEU_KB},
        {"type":"pick","label":"B15.3","selector":"#cboLANHDAOKHOAID","mark":true,"in":PHIEU_KB},
        {"type":"pick","label":"B15.4","selector":"#cboLANHDAOVIENID","mark":true,"in":PHIEU_KB},
        {"type":"timeShift","label":"B16","open":COPD_KT_OPEN,"timeInput":TIME_INPUT_THUOC,"base":"hisClock","in":PHIEU_KB,
         "random":{"minAdd":6,"maxAdd":90,"caps":[{"before":"11:30","cap":"11:30"},{"cap":"16:30"}]},
         "doneSelector":"#ui-datepicker-div .ui-datepicker-close","verify":"#txtTHOIGIANRAVIEN",
         "findTimeout":5000,"fallbackPause":"chỉnh thời gian kết thúc Phiếu Khám Bệnh"},
        {"type":"autoConfirm","label":"B17.0","on":false},
        {"type":"click","label":"B17","selector":"#btnLuu","in":PHIEU_KB},
        {"type":"confirm","label":"B17.1","selector":"#alertify-ok","timeout":20000,"noClick":true,"askClick":true,"errPause":true},
      ],
      noWaitClose: true,
      sign: false }),
  ] };

  const KHAM_POPUP = { id: 'dlgKhamifmView', srcMatch: 'NGT02K002_KhamBenhHoiBenh', timeout: 15000 };
  const B19_DONG = [
    { type: 'wait', label: 'B19 (chờ 2 giây)', ms: 2000 },
    { type: 'click', label: 'B19', selector: '#btnDong', in: PHIEU_KB },
    { type: 'wait', label: 'B19.1 (chờ 2 giây)', ms: 2000 },
    { type: 'closePopup', label: 'B19.1', popup: PHIEU_KB,
      fallback: '#jBoxID10 > div > div.jBox-title.jBox-draggable > div.jBox-closeButton.jBox-noDrag' },
  ];
  const KTK_B2 = [
    { type: 'click', label: 'B2', selector: '#btnXutri', in: KHAM_POPUP },
  ];
  const KTK_KB = [
    { type: 'wait', label: 'B15', ms: 500, in: PHIEU_KB },
    { type: 'input', label: 'B15.1', selector: '#txtKHAMBENH_PPDIEUTRI', value: 'Khác', overwrite: true, mark: true, in: PHIEU_KB },
    { type: 'pick', label: 'B15.2', selector: '#cboXUTRIKHAMBENHID', match: ['9-khác', '9 - khác', 'khác'], mark: true, in: PHIEU_KB },
    { type: 'pick', label: 'B15.3', selector: '#cboLANHDAOKHOAID', mark: true, in: PHIEU_KB },
    { type: 'pick', label: 'B15.4', selector: '#cboLANHDAOVIENID', mark: true, in: PHIEU_KB },
    { type: 'click', label: 'B17', selector: '#btnLuu', in: PHIEU_KB },
    { type: 'confirm', label: 'B17.1', selector: '#alertify-ok', timeout: 15000, noClick: true },
  ];
  TPL[5] = { name: "Kết Thúc Khám", print: false,
    smart: { kb: KTK_KB, b2: KTK_B2 },
    popups: [ Object.assign({}, KHAM, { steps: [], afterSteps: [].concat(KTK_B2, KTK_KB), sign: false }) ] };

  TPL[6] = { name: "Cấp thuốc sau CLS", print: false, popups: [
    Object.assign({}, KHAM, {
      steps: [],
      afterSteps: [
        {"type":"click","label":"B8","selector":"#btnThuoc","discover":true},
        {"type":"pause","label":"B11","message":"kê thuốc và chỉnh Ngày dùng (giờ dùng thuốc)"},
        KY_THUOC,
        {"type":"print","label":"B14","timeout":20000,"settle":1500},
        {"type":"input","label":"B15.1","selector":"#txtKHAMBENH_PPDIEUTRI","value":"Cấp toa cho về","overwrite":true,"mark":true,"in":PHIEU_KB},
        {"type":"pick","label":"B15.2","selector":"#cboXUTRIKHAMBENHID","match":["1-cấp toa cho về","1 - cấp toa cho về","cấp toa cho về"],"mark":true,"in":PHIEU_KB},
        {"type":"pick","label":"B15.3","selector":"#cboLANHDAOKHOAID","mark":true,"in":PHIEU_KB},
        {"type":"pick","label":"B15.4","selector":"#cboLANHDAOVIENID","mark":true,"in":PHIEU_KB},
        {"type":"click","label":"B17","selector":"#btnLuu","in":PHIEU_KB},
        {"type":"confirm","label":"B17.1","selector":"#alertify-ok","timeout":8000},
        {"type":"print","label":"B18","timeout":20000,"settle":1500},
        ...B19_DONG,
      ],
      sign: false }),
  ] };

  TPL[7] = { name: "Ký tờ điều trị", print: false, popups: [], home: [
    {"type":"click","label":"B0","selector":"#toolbarIdbtnKySO","global":true},
    {"type":"wait","label":"B0","ms":1000},
    {"type":"click","label":"B1","selector":"#toolbarIdbtnKySO","global":true},
    {"type":"click","label":"B2","selector":"#toolbarIdgroup_2_6_CA > a","global":true,"hoverMenu":true},
    {"type":"caSign","label":"B3","selector":"#btnKyCa","timeout":300000},
    {"type":"confirm","label":"B4","selector":"#alertify-ok","timeout":3000},
    {"type":"closeCa","label":"B5","selector":"#btnKyCa","timeout":3000},
  ] };

  TPL[8] = { name: "CĐ Khám Sức Khỏe", print: false, popups: [
    Object.assign({}, KHAM, {
      steps: [
        CD_BD("Khám sức khỏe"),
        {"type":"input","selector":"#txtKHAMBENH_HUYETAP_HIGH","value":"","panel":"hah"},
        {"type":"input","selector":"#txtKHAMBENH_HUYETAP_LOW","value":"","panel":"hal"},
        {"type":"input","selector":"#txtKHAMBENH_CANNANG","value":"55","mark":true,"panel":"cannang"},
        ICD("Z00.0"),
      ],
      afterSteps: [
        {"type":"click","selector":"#liHoiBenh > a","expectActive":"#liHoiBenh"},
        {"type":"input","selector":"#txtLYDOVAOVIEN","value":"Khám sức khỏe","mark":true},
        {"type":"input","selector":"#txtQUATRINHBENHLY","value":"Khám sức khỏe","mark":true,"overwrite":true},
        ...CLS_CD(), KY_CLS,
      ],
      sign: false }),
  ] };

  TPL[9] = { name: "Khám Bệnh Tổng Thể", print: false, popups: [
    Object.assign({}, KHAM, {
      steps: [ CD_BD("Mệt mỏi, khó chịu"), ...SINH_TON, ICD_CHAC("E88.9", "Bệnh chính") ],
      afterSteps: [
        ...HOI_BENH("Bệnh nhân ở nhà mệt mỏi, chán ăn, đau đầu, vào viện khám và điều trị", "Mệt mỏi, chán ăn, đau đầu"),
        ICD_CHAC("E88.9", "Kiểm tra bệnh chính"),
        ...CLS_CD(), GIO_CLS, CHAN_TAB_BAT, KY_CLS,
        {"type":"wait","label":"Chờ tab ký CA","ms":3000},
        CHAN_TAB_TAT, ...IN_CHI_DINH,
      ],
      sign: false }),
    Object.assign({}, KHAM, {
      steps: [
        {"type":"comboMulti","label":"B3","bp":true,"selector":"#txtMACHANDOANRAVIEN_KEMTHEO","listSelector":"#txtCHANDOANRAVIEN_KEMTHEO, #txtCHANDOANRAVIEN_KHAC","values":["K76.9","R73.9","E78.9","N39.9","M13.00","R10.1","I20.9","H81.1","J20.9"]},
      ],
      afterSteps: [],
      finalClick: "#btnLuuDong",
      sign: false }),
  ] };

  TPL[10] = { name: "Viêm Phế quản", print: false, popups: KHAM_CLS("viêm phế quản", "J20.9",
    "Bệnh nhân ở nhà ho nhiều kèm theo tức ngực, vào viện khám và điều trị", "Viêm phế quản", 5) };
  TPL[11] = { name: "Hội chứng tiền đình", print: false, popups: KHAM_CLS("Hội chứng tiền đình", "H81.1",
    "Bệnh nhân ở nhà đau đầu kèm theo chóng mặt, vào viện khám và điều trị", "đau đầu", 6) };
  TPL[12] = { name: "Đau Bụng", print: false, popups: KHAM_CLS("đau bụng", "R10.1",
    "Bệnh nhân ở nhà đau bụng, vào viện khám và điều trị", "đau bụng", 7) };
  TPL[13] = { name: "Siêu Âm Tuyến Giáp", print: false, popups: KHAM_CLS(TG_CD, "E03.9", TG_QT1, "", 8) };

  TPL[15] = { name: "Khám → Quá trình bệnh lý", print: false, canQT: true, popups: [
    Object.assign({}, KHAM, {
      steps: [ CD_BD(""), ...SINH_TON.map((x) => Object.assign({}, x, { value: "", optional: 3000 })), ICD(""), BENH_PHU() ],
      afterSteps: [
        {"type":"click","selector":"#liHoiBenh > a","expectActive":"#liHoiBenh"},
        {"type":"input","selector":"#txtLYDOVAOVIEN","value":"","mark":true,"overwrite":true},
        {"type":"input","selector":"#txtQUATRINHBENHLY","value":"","mark":true,"overwrite":true},
      ],
      sign: false,
      noWaitClose: true }),
  ] };

  TPL[16] = { name: "Khám → Quá trình bệnh lý + Kết thúc khám", print: false, canQT: true,
    smart: { kb: KTK_KB, b2: KTK_B2 },
    popups: [ Object.assign({}, KHAM, {
      steps: TPL[15].popups[0].steps,
      afterSteps: [].concat(TPL[15].popups[0].afterSteps, KTK_B2, KTK_KB),
      sign: false }) ] };

  TPL[14] = { name: "Cấp Thuốc Tuyến Giáp", print: false, popups: [
    Object.assign({}, KHAM, {
      steps: [ CD_BD(TG_CD), ...SINH_TON, ICD("E03.9"), BENH_PHU() ],
      afterSteps: [
        ...HOI_BENH("Bệnh nhân đang điều trị bệnh lý tuyến giáp, nay tiếp tục khám và điều trị", "Khám Bệnh ngoại trú"),
        {"type":"click","label":"B8","selector":"#btnThuoc","discover":true},
        {"type":"pause","label":"B11.1","message":"kê thuốc, xong bấm F9 / Ctrl → script chỉnh ô Thời gian +3 phút rồi Lưu & ký CA"},
        {"type":"timeShift","label":"B11","open":"#spTHOI_GIAN","timeTab":"#ui-datepicker-div > div:nth-of-type(2) > dl > dt:nth-of-type(1)","timeInput":TIME_INPUT_THUOC,"addMinutes":3,
         "base":"max","verify":"#txtTHOI_GIAN","verifySel":"#txtTHOI_GIAN",
         "doneSelector":"#ui-datepicker-div .ui-datepicker-close","verifyNear":true,"fallbackPause":"chỉnh ô Thời gian (+3 phút)"},
        {"type":"recheckTime","label":"B12.9"},
        KY_THUOC,
        {"type":"print","label":"B14","timeout":20000,"settle":1500},
        {"type":"input","label":"B15.1","selector":"#txtKHAMBENH_PPDIEUTRI","value":"Cấp toa cho về","overwrite":true,"mark":true,"in":PHIEU_KB},
        {"type":"pick","label":"B15.2","selector":"#cboXUTRIKHAMBENHID","match":["1-cấp toa cho về","1 - cấp toa cho về","cấp toa cho về"],"mark":true,"in":PHIEU_KB},
        {"type":"pick","label":"B15.3","selector":"#cboLANHDAOKHOAID","mark":true,"in":PHIEU_KB},
        {"type":"pick","label":"B15.4","selector":"#cboLANHDAOVIENID","mark":true,"in":PHIEU_KB},
        {"type":"timeShift","label":"B16","open":COPD_KT_OPEN,"timeInput":TIME_INPUT_THUOC,"base":"hisClock","in":PHIEU_KB,
         "random":{"minAdd":6,"caps":[{"before":"11:30","cap":"11:30"},{"cap":"16:30"}]},
         "doneSelector":"#ui-datepicker-div .ui-datepicker-close","verify":"#txtTHOIGIANRAVIEN",
         "findTimeout":5000,"fallbackPause":"chỉnh thời gian kết thúc Phiếu Khám Bệnh"},
        {"type":"click","label":"B17","selector":"#btnLuu","in":PHIEU_KB},
        {"type":"confirm","label":"B17.1","selector":"#alertify-ok","timeout":8000},
        {"type":"print","label":"B18","timeout":20000,"settle":1500},
        {"type":"closePopup","label":"B19","popup":PHIEU_KB,"fallback":"#jBoxID10 > div > div.jBox-title.jBox-draggable > div.jBox-closeButton.jBox-noDrag"},
      ],
      sign: false }),
  ] };

  const KIEU_LOCK = [1, 2, 3, 9, 10, 11, 12, 13];
  let LOCK_NOS = new Set();
  const LOCK_MS = 75000;
  const XLOCK_KEY = 'hisad.crosslock.v1';

  CONFIG.popups = TPL[1].popups;
  const PROFILES = [];
  let RUN_CLS = [];

  if (window.top !== window.self) return;

  let running = false, stopFlag = false;
  let userPause = false;
  const rawSleep = (ms) => new Promise((r) => setTimeout(r, ms));
  async function holdUser() {
    if (!userPause) return 0;
    const p = Date.now();
    pauseKey = 'Ctrl'; setState('pause');
    log('  ⏸ TẠM DỪNG (Ctrl) → bấm nhanh Ctrl lần nữa (hoặc F9 / bấm lại tên dòng) để chạy tiếp');
    while (userPause && !stopFlag) await rawSleep(100);
    userPause = false; pauseKey = '';
    if (stopFlag) throw new Error('Đã dừng');
    setState('run'); log('  ▶ chạy tiếp');
    return Date.now() - p;
  }
  const sleep = async (ms) => { await rawSleep(ms); if (userPause && running) await holdUser(); };
  async function waitMs(ms) {
    let left = ms;
    while (left > 0) {
      if (stopFlag) throw new Error('Đã dừng');
      if (userPause) { await holdUser(); continue; }
      const d = Math.min(100, left);
      await rawSleep(d); left -= d;
    }
  }
  const norm = (s) => (s || '').replace(/\s+/g, ' ').trim().toLowerCase();

  function allDocs(root = document, acc = []) {
    acc.push(root);
    root.querySelectorAll('iframe, frame').forEach((f) => {
      try { if (f.contentDocument) allDocs(f.contentDocument, acc); } catch (_) { }
    });
    return acc;
  }

  function visible(el) {
    if (!el) return false;
    const w = el.ownerDocument.defaultView;
    const s = w.getComputedStyle(el);
    return s.display !== 'none' && s.visibility !== 'hidden' && s.opacity !== '0' &&
           (el.offsetWidth > 0 || el.offsetHeight > 0 || el.getClientRects().length > 0);
  }

  function qs(selector, scope) {
    if (scope) return scope.querySelector(selector);
    for (const d of allDocs()) {
      const el = d.querySelector(selector);
      if (el) return el;
    }
    return null;
  }

  function visibleConfirm(sel = CONFIG.confirmSelector) {
    for (const d of allDocs()) {
      for (const b of d.querySelectorAll(sel)) {
        if (visible(b) && !b.closest('.alertify-hidden')) return b;
      }
    }
    return null;
  }
  let lastAutoConfirmAt = 0;
  let lastShift = null;
  const CA_USER_KEY = 'hisad.ca.user.v1', CA_PWD_SS = 'hisad.ca.pwd.session';
  const CA_USER_SEL = '#username, #txtUsername, #txtUserName, #userName, #user, input[name="username" i], input[name="userName"], input[name*="user" i]:not([type=password]):not([type=hidden])';
  const caPwd = () => { try { return sessionStorage.getItem(CA_PWD_SS) || ''; } catch (_) { return ''; } };
  function fillCaUser(doc) {
    try {
      if (!doc || !doc.querySelector('input[type=password]')) return false;
      let did = false;
      const v = String(GM_getValue(CA_USER_KEY, '') || '').trim();
      const u = v ? [...doc.querySelectorAll(CA_USER_SEL)].find((e) => visible(e) && !e.disabled && !e.readOnly) : null;
      if (u && !String(u.value || '').trim()) { u.focus(); setValue(u, v); log('  🔐 đã điền Tài khoản CA "' + v + '"'); did = true; }
      const pw = caPwd();
      const pEl = pw ? [...doc.querySelectorAll('input[type=password]')].find((e) => visible(e) && !e.disabled && !e.readOnly) : null;
      if (pEl && !String(pEl.value || '').trim()) { pEl.focus(); setValue(pEl, pw); log('  🔐 đã điền Mật khẩu CA'); did = true; }
      return did;
    } catch (_) { return false; }
  }
  let lastAlert = { text: '', at: 0 };

  function alertText() {
    try {
      const b = visibleConfirm();
      const d = b ? b.ownerDocument : document;
      const m = d.querySelector('.alertify-message');
      return m ? norm(m.textContent).slice(0, 80) : '';
    } catch (_) { return ''; }
  }

  const CLICKABLE = 'button, a, input[type=button], input[type=submit], span, div, li, td';
  function byText(texts, scope) {
    const list = (Array.isArray(texts) ? texts : [texts]).map(norm);
    const docs = scope ? [scope.ownerDocument || scope] : allDocs();
    for (const d of docs) {
      const root = scope && scope.querySelectorAll ? scope : d;
      const nodes = root.querySelectorAll(CLICKABLE);
      let best = null;
      for (const n of nodes) {
        const t = norm(n.value || n.textContent);
        if (!t || !visible(n)) continue;
        if (list.some((x) => t === x || (t.includes(x) && t.length <= x.length + 6))) {
          if (!best || n.textContent.length < best.textContent.length) best = n;
        }
      }
      if (best) return best;
    }
    return null;
  }

  async function waitUntil(fn, timeout = CONFIG.timeout, label = '') {
    let t0 = Date.now();
    while (Date.now() - t0 < timeout) {
      if (stopFlag) throw new Error('Đã dừng');
      if (userPause && running) { t0 += await holdUser(); continue; }
      const v = fn();
      if (v) return v;
      await rawSleep(70);
    }
    throw new Error('Hết thời gian chờ ' + label);
  }

  function clickEl(el) {
    el.scrollIntoView({ block: 'center' });
    ['mousedown', 'mouseup', 'click'].forEach((t) =>
      el.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, view: el.ownerDocument.defaultView })));
  }

  function setValue(el, value) {
    const w = el.ownerDocument.defaultView;
    const proto = el instanceof w.HTMLTextAreaElement ? w.HTMLTextAreaElement.prototype
                : el instanceof w.HTMLSelectElement   ? w.HTMLSelectElement.prototype
                : w.HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value);
    ['input', 'change', 'blur'].forEach((t) => el.dispatchEvent(new w.Event(t, { bubbles: true })));
  }

  const HIS_OFF_KEY = 'his_offset_v1', HIS_OFF_TTL = 6 * 3600 * 1000;
  function hisOffsetSaved() {
    try { const r = JSON.parse(GM_getValue(HIS_OFF_KEY, 'null')); if (r && Date.now() - r.at < HIS_OFF_TTL) return r; } catch (_) { }
    return null;
  }
  function hisOffsetLearn(h, mi, sec) {
    const n = new Date(), t = new Date(n);
    t.setHours(h, mi, sec == null ? 0 : sec, 0);
    let off = t - n;
    if (off > 12 * 3600e3) off -= 86400e3; else if (off < -12 * 3600e3) off += 86400e3;
    if (Math.abs(off) > 3 * 3600e3) return;
    try { GM_setValue(HIS_OFF_KEY, JSON.stringify({ off, at: Date.now(), withSec: sec != null })); } catch (_) { }
    log('  (giờ HIS ' + (off >= 0 ? 'nhanh' : 'chậm') + ' hơn máy tính ' + Math.round(Math.abs(off) / 1000) + ' giây – đã ghi nhớ)');
  }
  async function hisClockNow() {
    const s = hisOffsetSaved();
    if (s) { log('  dùng giờ HIS (độ lệch đã ghi nhớ ' + Math.round(s.off / 1000) + ' giây)'); return new Date(Date.now() + s.off); }
    log('  (chưa ghi nhớ độ lệch giờ HIS → tạm dùng giờ máy tính; không gửi gì lên máy chủ)');
    return new Date();
  }

  const PANEL_TITLE = 'KHOA KHÁM BỆNH LẠNG GIANG – bộ máy nhiệm vụ';
  let PANEL_LABEL = PANEL_TITLE;
  let activeIdx = -1;
  const PANEL_POS_DEFAULT = { left: 463, top: 560 };
  const savedPos = GM_getValue('copd_pos', PANEL_POS_DEFAULT);

  const panel = document.createElement('div');
  panel.style.cssText = 'position:fixed;z-index:2147483647;left:0;top:0;width:0;height:0';
  panel.id = 'hisad-engine';
  panel.innerHTML = `
    <div id="hisad-e-btn" title="Bấm 1 nút để chạy • Kéo tiêu đề/khung để dời • Chuột phải: cài đặt" style="position:fixed;left:${savedPos.left}px;top:${savedPos.top}px;
      box-sizing:border-box;padding:4px;white-space:nowrap;display:flex;flex-direction:column;gap:3px;
      background:#ffeb3b;color:#d50000;border:2px solid #d50000;font:bold 14px/1.2 Arial,sans-serif;user-select:none;
      box-shadow:0 2px 6px rgba(0,0,0,.35)">
      <div id="hisad-e-head" style="text-align:center;cursor:move;padding:2px 6px;border-bottom:1px solid #d50000">${PANEL_TITLE}</div>
    </div>
    <div id="hisad-e-menu" style="display:none;position:fixed;left:0;top:0;width:300px;
      box-sizing:border-box;padding:6px 8px;background:#ffeb3b;color:#d50000;border:2px solid #d50000;font:12px/1.4 Arial,sans-serif;
      box-shadow:0 2px 8px rgba(0,0,0,.4)">
      <div style="font-weight:bold;margin-bottom:4px">${PANEL_TITLE} – cài đặt (bộ máy P105 v${SCRIPT_VERSION})</div>
      <label style="display:block;font-weight:bold;cursor:pointer"><input type="checkbox" id="hisad-e-autosign"> Tự xác nhận ký CA (#btnConfirm)</label>
      <label style="display:none"><input type="checkbox" id="hisad-e-autoprint"> Tự in PDF (đã tắt)</label>
      <div style="margin-top:2px">Tự in PDF: TẮT (in bằng tay)</div>
      <label style="display:block;font-weight:bold;cursor:pointer;margin-top:2px" title="Dòng 2, 3, 9: từ ngay trước khi ký CA (B13) tới ngay trước B15, không cho mở tab onehealth2 (/api/dreport-his/) bật ra khi ký CA. Tới B15 thì tắt chặn để in phiếu chỉ định (tab blob:)."><input type="checkbox" id="hisad-e-blobblock"> Chặn tab onehealth2 khi ký CA (dòng 2, 3, 9)</label>
      <div style="margin-top:6px">🔐 Tài khoản / Mật khẩu CA: nhập ở chân khung xanh (Nhiệm Vụ).</div>
      <div id="hisad-e-bp" style="margin-top:6px;display:none"></div>
      <div id="hisad-e-cls" style="margin-top:6px;display:none"></div>
      <div style="margin-top:6px">
        <button id="hisad-e-stop" style="${btnCss()}" title="Huỷ bỏ lượt đang chạy (khoá chéo vẫn giữ; bấm lại dòng = chạy lại từ đầu)">■ Dừng</button>
        <button id="hisad-e-copy" style="${btnCss()}">⧉ Copy log</button>
      </div>
    </div>`;
  function inCss() {
    return 'width:30%;min-width:0;box-sizing:border-box;background:#fffde7;color:#d50000;border:1px solid #d50000;padding:2px 4px;font-weight:bold';
  }
  function btnCss() {
    return 'background:#ffeb3b;color:#d50000;border:1px solid #d50000;padding:2px 10px;margin-right:4px;cursor:pointer;font-weight:bold';
  }
  document.body.appendChild(panel);
  panel.querySelector('#hisad-e-btn').style.display = 'none';

  const runBtn = panel.querySelector('#hisad-e-btn');
  const menu = panel.querySelector('#hisad-e-menu');

  const BP_KEY = 'p104.benhphu.v1';
  const ICD_NAME = { 'I10': 'Tăng huyết áp', 'K76.9': 'Bệnh gan', 'E78.9': 'Rối loạn chuyển hóa lipid', 'N39.9': 'Rối loạn hệ tiết niệu',
    'M13.00': 'Viêm đa khớp', 'R10.1': 'Đau bụng trên', 'I20.9': 'Cơn đau thắt ngực', 'H81.1': 'Chóng mặt kịch phát lành tính',
    'J20.9': 'Viêm phế quản cấp', 'R73.9': 'Tăng đường huyết', 'E11.9': 'Đái tháo đường type 2',
    'E03.9': 'Suy giáp', 'J44.9': 'Bệnh phổi tắc nghẽn mạn tính' };
  const BP_DEF = {};
  PROFILES.forEach((p, n) => (p && p.popups || []).forEach((po) => ['steps', 'afterSteps'].forEach((k) => (po[k] || []).forEach((st) => {
    if (st.type === 'comboMulti' && st.bp && !BP_DEF[n]) BP_DEF[n] = (st.values || []).slice();
  }))));
  const bpAll = () => { try { return JSON.parse(GM_getValue(BP_KEY, '') || '{}') || {}; } catch (_) { return {}; } };
  function bpGet(n) {
    const v = bpAll()[n];
    if (v && Array.isArray(v.codes)) return { codes: v.codes, off: !!v.off };
    return { codes: (BP_DEF[n] || []).map((c) => ({ c, on: true })), off: false };
  }
  function bpSave(n, v) { const a = bpAll(); a[n] = v; GM_setValue(BP_KEY, JSON.stringify(a)); bpBadges(); }
  function bpReset(n) { const a = bpAll(); delete a[n]; GM_setValue(BP_KEY, JSON.stringify(a)); bpBadges(); }
  function bpValues(n) { const v = bpGet(n); return v.off ? [] : v.codes.filter((x) => x.on).map((x) => x.c); }
  function bpBadges() {
    const b = window.__bpBadges || {};
    Object.keys(b).forEach((n) => { if (!(n in BP_DEF)) return; const k = bpValues(+n).length; b[n].textContent = k ? 'B3: ' + k + ' mã' : ''; });
  }
  let menuIdx = -1;
  function renderBp(n) {
    const box = menu.querySelector('#hisad-e-bp');
    box.innerHTML = '';
    if (!(n in BP_DEF)) { box.style.display = 'none'; return; }
    box.style.display = 'block';
    const v = bpGet(n);
    const el = (tag, css, txt) => { const e = document.createElement(tag); if (css) e.style.cssText = css; if (txt != null) e.textContent = txt; return e; };
    box.appendChild(el('div', 'font-weight:bold', '🩺 Bệnh phụ (B3) – ' + PROFILES[n].name));
    const offL = el('label', 'display:block;cursor:pointer'); const off = el('input'); off.type = 'checkbox'; off.checked = v.off;
    off.onchange = () => { v.off = off.checked; bpSave(n, v); renderBp(n); };
    offL.append(off, ' Không nhập bệnh phụ'); box.appendChild(offL);
    const list = el('div', 'max-height:170px;overflow-y:auto;border:1px solid #d50000;background:#fffde7;padding:2px 4px;margin:2px 0;' + (v.off ? 'opacity:.45' : ''));
    if (!v.codes.length) list.appendChild(el('div', 'color:#795548', '(trống – bước bệnh phụ bỏ qua, chạy như cũ)'));
    v.codes.forEach((x, i) => {
      const row = el('div', 'display:flex;align-items:center;gap:4px');
      const cb = el('input'); cb.type = 'checkbox'; cb.checked = x.on; cb.disabled = v.off;
      cb.onchange = () => { x.on = cb.checked; bpSave(n, v); };
      const lb = el('span', 'flex:1;cursor:pointer', x.c + (ICD_NAME[x.c] ? ' – ' + ICD_NAME[x.c] : ''));
      lb.onclick = () => { if (!cb.disabled) { cb.checked = !cb.checked; cb.onchange(); } };
      const del = el('span', 'cursor:pointer;font-weight:bold;padding:0 4px', '✖'); del.title = 'Xoá mã ' + x.c;
      del.onclick = () => { v.codes.splice(i, 1); bpSave(n, v); renderBp(n); log('Bệnh phụ ' + PROFILES[n].name + ': xoá ' + x.c); };
      row.append(cb, lb, del); list.appendChild(row);
    });
    box.appendChild(list);
    const add = el('div', 'display:flex;gap:4px');
    const inp = el('input', 'flex:1;min-width:0;box-sizing:border-box;background:#fffde7;color:#d50000;border:1px solid #d50000;padding:2px 4px;font-weight:bold');
    inp.placeholder = 'Mã ICD, ví dụ I10, E78.9';
    const go = () => {
      const have = new Set(v.codes.map((x) => x.c.toUpperCase()));
      const neu = inp.value.split(/[,;\s]+/).map((c) => c.trim().toUpperCase()).filter((c) => c && /^[A-Z]\d{2}(\.\d{1,2})?$/.test(c));
      const bad = inp.value.split(/[,;\s]+/).map((c) => c.trim()).filter((c) => c && !/^[A-Za-z]\d{2}(\.\d{1,2})?$/.test(c));
      neu.forEach((c) => { if (!have.has(c)) { v.codes.push({ c, on: true }); have.add(c); } });
      bpSave(n, v); renderBp(n);
      if (bad.length) log('⚠ Bệnh phụ: bỏ qua mã không đúng dạng ICD: ' + bad.join(', '));
      if (neu.length) log('Bệnh phụ ' + PROFILES[n].name + ': thêm ' + neu.join(', '));
    };
    inp.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); go(); } };
    const bAdd = el('button', btnCss(), 'Thêm'); bAdd.onclick = go;
    add.append(inp, bAdd); box.appendChild(add);
  }
  const CLS_LIST = [
    ['XETNGHIEM100', 'Đo hoạt độ AST (GOT) [Máu]'],
    ['XETNGHIEM98',  'Đo hoạt độ ALT (GPT) [Máu]'],
    ['XETNGHIEM88',  'Định lượng Glucose [Máu]'],
    ['XETNGHIEM96',  'Định lượng Urê máu [Máu]'],
    ['XETNGHIEM75',  'Định lượng Acid Uric [Máu]'],
    ['XETNGHIEM82',  'Định lượng Cholesterol toàn phần (máu)'],
    ['XETNGHIEM90',  'Định lượng HDL-C [Máu]'],
    ['XETNGHIEM95',  'Định lượng Triglycerid (máu) [Máu]'],
    ['XETNGHIEM83',  'Định lượng Creatinin (máu)'],
    ['XETNGHIEM91',  'Định lượng LDL-C [Máu]'],
    ['XETNGHIEM108', 'Điện giải đồ (Na, K, Cl) [Máu]'],
    ['XETNGHIEM89',  'Định lượng HbA1c [Máu]'],
    ['XETNGHIEM114', 'Định lượng FT3 (Free Triiodothyronine) [Máu]'],
    ['XETNGHIEM60',  'Định lượng FT4 (Free Thyroxine) [Máu]'],
    ['XETNGHIEM58',  'Định lượng TSH (Thyroid Stimulating hormone) [Máu]'],
    ['XETNGHIEM33',  'Tổng phân tích tế bào máu ngoại vi (bằng máy đếm laser)'],
    ['XETNGHIEM55',  'Tổng phân tích nước tiểu (Bằng máy tự động)'],
    ['XETNGHIEM49',  'Tổng phân tích tế bào máu ngoại vi (bằng máy đếm laser) (Theo Hợp Đồng)', 'Xét nghiệm theo hợp đồng'],
    ['XETNGHIEM53',  'Tổng phân tích nước tiểu (Bằng máy tự động) (Theo Hợp Đồng)', 'Xét nghiệm theo hợp đồng'],
    ['XETNGHIEM71',  'Đo hoạt độ AST (GOT) [Máu] (Theo hợp đồng)', 'Xét nghiệm theo hợp đồng'],
    ['XETNGHIEM67',  'Đo hoạt độ ALT (GPT) [Máu] (Theo hợp đồng)', 'Xét nghiệm theo hợp đồng'],
    ['XETNGHIEM72',  'Định lượng Triglycerid (máu) [Máu] (Theo hợp đồng)', 'Xét nghiệm theo hợp đồng'],
    ['XETNGHIEM68',  'Định lượng Cholesterol toàn phần (máu) (Theo hợp đồng)', 'Xét nghiệm theo hợp đồng'],
    ['XETNGHIEM900', 'Định lượng HDL-C (High density lipoprotein Cholesterol) [Máu](Theo HĐ)', 'Xét nghiệm theo hợp đồng'],
    ['XETNGHIEM901', 'Định lượng LDL-C (Low density lipoprotein Cholesterol) [Máu](TheoHĐ)', 'Xét nghiệm theo hợp đồng'],
    ['XETNGHIEM74',  'Định lượng Glucose [Máu] (Theo hợp dồng)', 'Xét nghiệm theo hợp đồng'],
    ['XETNGHIEM69',  'Đo hoạt độ GGT (Gama Glutamyl Transferase) [Máu] (Theo hợp đồng', 'Xét nghiệm theo hợp đồng'],
    ['XETNGHIEM64',  'Định lượng Creatinin (máu) (Theo hợp đồng)', 'Xét nghiệm theo hợp đồng'],
    ['XETNGHIEM65',  'Định lượng Urê máu [Máu] (Theo hợp đồng)', 'Xét nghiệm theo hợp đồng'],
    ['XETNGHIEM70',  'Định lượng Acid Uric [Máu] (Theo hợp đồng)', 'Xét nghiệm theo hợp đồng'],
    ['XETNGHIEM184', 'Định tính codein (test nhanh)[theo hợp đồng]', 'Xét Nghiệm Lái Xe'],
    ['XETNGHIEM195', 'Định tính Amphetamin (test nhanh) [niệu](hợp đồng)', 'Xét Nghiệm Lái Xe'],
    ['XETNGHIEM266', 'Định tính Heroin (test nhanh) (niệu) theo hợp đồng', 'Xét Nghiệm Lái Xe'],
    ['XETNGHIEM144', 'Định tính Morphin (test nhanh) [niệu][theo hợp đồng]', 'Xét Nghiệm Lái Xe'],
    ['XETNGHIEM265', 'Định tính Marijuana (THC) (test nhanh)(hợp đồng)', 'Xét Nghiệm Lái Xe'],
    ['XETNGHIEM157', 'Định tính Marijuana (THC) (test nhanh)', 'Nhóm Chất Gây Nghiện'],
    ['XETNGHIEM156', 'Định tính Amphetamin (test nhanh) [niệu]', 'Nhóm Chất Gây Nghiện'],
    ['XETNGHIEM197', 'Định tính Morphin (test nhanh) [niệu]', 'Nhóm Chất Gây Nghiện'],
    ['XETNGHIEM158', 'Định tính codein (test nhanh)', 'Nhóm Chất Gây Nghiện'],
    ['XETNGHIEM500', 'Định tính Heroin (test nhanh) (niệu)', 'Nhóm Chất Gây Nghiện'],
    ['CDHA188',      'Siêu âm Doppler tim'],
    ['CDHA239',      'Siêu âm ổ bụng (gan mật, tụy, lách, thận, bàng quang)'],
    ['CDHA253',      'Điện tim thường'],
    ['CDHA263',      'Đo lưu huyết não'],
    ['CDHA9901',     '[NQ07] Chụp X-quang ngực thẳng [số hóa 2 phim] (không in phim)'],
    ['CDHA228',      'Siêu âm tuyến giáp'],
    ['PTTT1428',     'Test giãn phế quản (broncho modilator test)'],
  ];
  const CLS_NAME = Object.fromEntries(CLS_LIST);
  const CLS_KEY = 'pk105.cls.v1';
  const CLS_COMMON = ['XETNGHIEM100', 'XETNGHIEM98', 'XETNGHIEM88', 'XETNGHIEM96', 'XETNGHIEM75', 'XETNGHIEM82', 'XETNGHIEM90', 'XETNGHIEM95', 'XETNGHIEM83', 'XETNGHIEM91'];
  const CLS_396K = ['XETNGHIEM33', 'XETNGHIEM96', 'XETNGHIEM83', 'XETNGHIEM88', 'XETNGHIEM55', 'XETNGHIEM100', 'XETNGHIEM98', 'CDHA9901'];
  const clsGroup = (x) => x[2] || (/^CDHA/i.test(x[0]) ? 'CĐHA và TDCN' : /^PTTT/i.test(x[0]) ? 'Thủ thuật – TDCN' : 'Xét nghiệm');
  const CLS_FIRST = {};
  const CLS_ROWS = new Set();
  PROFILES.forEach((p, n) => (p && p.popups || []).forEach((po) => (po.afterSteps || []).forEach((st) => { if (st.type === 'cls') CLS_ROWS.add(n); })));
  const clsAll = () => { try { return JSON.parse(GM_getValue(CLS_KEY, '') || '{}') || {}; } catch (_) { return {}; } };
  function clsValues(n) {
    const on = RUN_CLS || [];
    return CLS_LIST.map((x) => x[0]).filter((c) => on.includes(c)).concat(on.filter((c) => !CLS_NAME[c]));
  }
  function clsSave(n, codes) { const a = clsAll(); a[n] = codes; GM_setValue(CLS_KEY, JSON.stringify(a)); }
  function renderCls(n) {
    const box = menu.querySelector('#hisad-e-cls');
    box.innerHTML = '';
    if (!CLS_ROWS.has(n)) { box.style.display = 'none'; return; }
    box.style.display = 'block';
    const el = (tag, css, txt) => { const e = document.createElement(tag); if (css) e.style.cssText = css; if (txt != null) e.textContent = txt; return e; };
    box.appendChild(el('div', 'font-weight:bold', '🧪 Chỉ định CLS (B9) – ' + PROFILES[n].name));
    const list = el('div', 'max-height:260px;overflow-y:auto;border:1px solid #d50000;background:#fffde7;padding:2px 4px;margin:2px 0');
    const cur = new Set(clsValues(n));
    const boxes = [];
    const save = () => { const codes = boxes.filter((b) => b.cb.checked).map((b) => b.c); clsSave(n, codes); };
    let lastGroup = '';
    CLS_LIST.forEach((x) => {
      const [c, name] = x, g = clsGroup(x);
      if (g !== lastGroup) { list.appendChild(el('div', 'font-weight:bold;border-bottom:1px solid #d50000;margin-top:3px', g)); lastGroup = g; }
      const row = el('label', 'display:flex;align-items:flex-start;gap:4px;cursor:pointer;font-weight:normal');
      const cb = el('input'); cb.type = 'checkbox'; cb.checked = cur.has(c); cb.style.marginTop = '2px';
      cb.onchange = save;
      row.append(cb, el('span', 'flex:1', name)); list.appendChild(row);
      boxes.push({ c, cb, g });
    });
    box.appendChild(list);
    const bar = el('div', '');
    const mk = (txt, fn) => { const b = el('button', btnCss() + ';margin-top:3px', txt); b.onclick = () => { fn(); save(); }; return b; };
    bar.append(mk('Chọn hết XN', () => boxes.forEach((b) => { if (b.g === 'Xét nghiệm') b.cb.checked = true; })),
               mk('Bỏ hết', () => boxes.forEach((b) => { b.cb.checked = false; })));
    box.appendChild(bar);
  }
  function findClsRow(doc, code) {
    const want = code.toUpperCase();
    for (const tr of doc.querySelectorAll('table.ui-jqgrid-btable tr.jqgrow, table[id^="grd"] > tbody > tr[id]')) {
      if (!visible(tr)) continue;
      for (const td of tr.children) if ((td.textContent || '').trim().toUpperCase() === want) return tr;
    }
    return null;
  }
  function gridFilterInput(doc, gridId) {
    const g = doc.getElementById(gridId);
    const box = g && (g.closest('.ui-jqgrid') || doc.getElementById('gbox_' + gridId));
    return box ? box.querySelector('input[id="gs_MADICHVU"], input[name="MADICHVU"]') : null;
  }
  async function filterGrid(doc, gridId, text) {
    const inp = gridFilterInput(doc, gridId);
    if (!inp) return false;
    if (inp.value === text) return true;
    inp.focus();
    setValue(inp, text);
    const w = inp.ownerDocument.defaultView;
    ['keydown', 'keypress', 'keyup'].forEach((ty) =>
      inp.dispatchEvent(new w.KeyboardEvent(ty, { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true })));
    log('  🔎 lọc #' + gridId + ' theo mã: "' + text + '"');
    await sleep(600);
    return true;
  }
  async function gridPageSize(doc, gridId, want) {
    const sel = doc.querySelector('#pager_' + gridId + '_center select') || doc.querySelector('#pager_' + gridId + ' select.ui-pg-selbox');
    if (!sel) { log('  ⚠ không thấy ô chọn số dòng/trang của lưới #' + gridId); return; }
    const opts = [...sel.options].map((o) => o.value);
    let v = opts.includes(String(want)) ? String(want) : opts.slice().sort((a, b) => Number(b) - Number(a))[0];
    if (!v) return;
    if (sel.value === v) { log('  lưới #' + gridId + ': đã là ' + v + ' dòng/trang'); return; }
    const before = doc.querySelectorAll('#' + gridId + ' tr.jqgrow').length;
    setValue(sel, v);
    log('  lưới #' + gridId + ': chọn ' + v + ' dòng/trang' + (v !== String(want) ? ' (không có ' + want + ', lấy số lớn nhất)' : ''));
    try { await waitUntil(() => doc.querySelectorAll('#' + gridId + ' tr.jqgrow').length > before, 5000, 'lưới tải lại'); }
    catch (e) { if (stopFlag) throw e; }
    await sleep(300);
    log('  lưới #' + gridId + ': ' + doc.querySelectorAll('#' + gridId + ' tr.jqgrow').length + ' dòng');
  }
  async function clickMenuItem(step) {
    const sel = step.selector;
    const el = await waitUntil(() => qsVisible(sel) || document.querySelector(sel), CONFIG.timeout * 2, sel);
    const w = el.ownerDocument.defaultView;
    const hover = (x) => ['pointerover', 'mouseover', 'mouseenter', 'pointermove', 'mousemove'].forEach((ty) =>
      x.dispatchEvent(new w.MouseEvent(ty, { bubbles: ty !== 'mouseenter', cancelable: true, view: w })));
    if (!qsVisible(sel)) {
      const chain = [];
      for (let p = el.parentElement; p && p !== el.ownerDocument.body; p = p.parentElement) {
        if (p.matches('li, .dropdown, .dropdown-submenu, .btn-group')) chain.unshift(p);
      }
      for (const p of chain) {
        hover(p);
        const a = p.querySelector(':scope > a, :scope > button');
        if (a) hover(a);
        if (p.classList.contains('dropdown-submenu') || p.classList.contains('dropdown')) p.classList.add('open');
        await sleep(150);
      }
      hover(el);
      try { await waitUntil(() => qsVisible(sel), 2000, sel + ' hiện ra'); } catch (e) { if (stopFlag) throw e; }
    }
    const vis = !!qsVisible(sel);
    const tgt = qsVisible(sel) || el;
    hover(tgt);
    clickEl(tgt);
    if (!vis) {
      try { const $ = w.jQuery; if ($) $(tgt).trigger('click'); else tgt.click(); } catch (e) {}
    }
    log('  ✔ bấm ' + sel + (vis ? ' (đã mở menu con)' : ' (mục đang ẩn – bấm thẳng)') + ': "' + norm(tgt.textContent).slice(0, 40) + '"');
  }
  function gridPageInfo(doc, gridId) {
    const inp = doc.querySelector('#pager_' + gridId + '_center input.ui-pg-input, #pager_' + gridId + ' input.ui-pg-input');
    const tot = doc.getElementById('sp_1_pager_' + gridId);
    return (inp ? inp.value : '?') + '/' + (tot ? tot.textContent.trim() : '?');
  }
  async function gridGoPage(doc, gridId, which) {
    const icon = which === 'first' ? 'ui-icon-seek-first' : 'ui-icon-seek-next';
    let b = doc.getElementById(which + '_pager_' + gridId);
    if (!b) { const s = doc.querySelector('#pager_' + gridId + ' .' + icon); b = s ? (s.closest('td') || s) : null; }
    if (!b || b.classList.contains('ui-state-disabled')) return false;
    const sig = () => { const r = doc.querySelector('#' + gridId + ' tr.jqgrow'); return r ? r.id + '|' + (r.textContent || '').slice(0, 60) : ''; };
    const before = sig();
    clickEl(b);
    try { await waitUntil(() => sig() !== '' && sig() !== before, 6000, 'lưới #' + gridId + ' sang trang'); }
    catch (e) { if (stopFlag) throw e; log('  ⚠ lưới #' + gridId + ': bấm ' + (which === 'first' ? 'trang đầu' : 'trang sau') + ' nhưng lưới không đổi'); return false; }
    await sleep(300);
    return true;
  }
  async function findClsPaged(doc, gridId, code) {
    let tr = null;
    if (await gridGoPage(doc, gridId, 'first')) {
      log('  lưới #' + gridId + ': về trang đầu ' + gridPageInfo(doc, gridId));
      tr = findClsRow(doc, code); if (tr) return tr;
    }
    for (let k = 0; k < 30; k++) {
      if (!(await gridGoPage(doc, gridId, 'next'))) break;
      log('  lưới #' + gridId + ': sang trang ' + gridPageInfo(doc, gridId));
      tr = findClsRow(doc, code); if (tr) return tr;
    }
    return null;
  }
  function PTTT_TAB(doc) {
    for (const s of ['#liPTTT > a', '#liPhauThuatThuThuat > a', '#liPhauThuat > a', '#liThuThuat > a', '#liChuyenKhoa > a']) {
      const e = doc.querySelector(s); if (e && visible(e)) return e;
    }
    const vn = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();
    return [...doc.querySelectorAll('li > a, .nav a, [role=tab]')].find((a) => visible(a) && /pttt|phau thuat|thu thuat|chuyen khoa/.test(vn(a.textContent))) || null;
  }
  function pttGridId(doc) {
    const gs = [...doc.querySelectorAll('table.ui-jqgrid-btable[id]')].filter((t) => visible(t) && !/^(grdXetNghiem|grdCDHA)$/.test(t.id));
    const g = gs.find((t) => /PTTT|PHAUTHUAT|THUTHUAT|CHUYENKHOA/i.test(t.id)) || gs.find((t) => doc.getElementById('pager_' + t.id));
    return g ? g.id : null;
  }
  async function runCls(step) {    const n = activeIdx;
    const codes = clsValues(n);
    if (!codes.length) throw new Error('chưa tick dịch vụ CLS nào – tick ở mục 🧪 Chỉ định CLS của khung giữa rồi chạy lại');
    const doc = await popupDoc({ discovered: true });
    const groups = [['Xét nghiệm', '#liXetNghiem > a', codes.filter((c) => !/^(CDHA|PTTT)/i.test(c)), 'grdXetNghiem'],
                    ['CĐHA', '#liCDHA > a', codes.filter((c) => /^CDHA/i.test(c)), 'grdCDHA'],
                    ['PTTT', PTTT_TAB, codes.filter((c) => /^PTTT/i.test(c)), null]];
    let ticked = 0, had = 0;
    for (let [gname, tabSel, list, gridId] of groups) {
      if (!list.length) continue;
      const tab = await waitUntil(() => (typeof tabSel === 'function' ? tabSel(doc) : qs(tabSel, doc)), CONFIG.timeout,
        'tab ' + gname + (typeof tabSel === 'function' ? ' (thẻ có chữ PTTT / Phẫu thuật / Thủ thuật / Chuyên khoa)' : ''));
      clickEl(tab);
      log('  tab ' + gname + ': chọn ' + list.length + ' dịch vụ' + (typeof tabSel === 'function' ? ' [thẻ "' + norm(tab.textContent).slice(0, 30) + '"' + (tab.closest('li') && tab.closest('li').id ? ' #' + tab.closest('li').id : '') + ']' : ''));
      await sleep(800);
      if (!gridId) { gridId = pttGridId(doc); log('  lưới ' + gname + ': ' + (gridId ? '#' + gridId : '(chưa nhận ra – tìm trên lưới đang hiện)')); }
      if (gridId) await gridPageSize(doc, gridId, 300);
      for (const code of list) {
        const name = CLS_NAME[code] || code;
        let tr = findClsRow(doc, code);
        if (!tr) { try { tr = await waitUntil(() => findClsRow(doc, code), 3000, name); } catch (e) { if (stopFlag) throw e; } }
        if (!tr && gridId) tr = await findClsPaged(doc, gridId, code);
        if (!tr) {
          {
            const sel = gridId === 'grdCDHA' ? doc.getElementById('cboNHOMCDHAID') : gridId === 'grdXetNghiem' ? doc.getElementById('cboNHOMXETNGHIEMID') : null;
            if (sel) log('  [dò] nhóm đang chọn: "' + (sel.selectedIndex >= 0 ? norm(sel.options[sel.selectedIndex].text) : '') + '" – các nhóm: ' + [...sel.options].map((o) => norm(o.text)).filter(Boolean).slice(0, 15).join(' | '));
            const rows = [...doc.querySelectorAll('#' + gridId + ' tr.jqgrow')].length;
            const ps = doc.querySelector('#pager_' + gridId + '_center select');
            throw new Error('không thấy "' + name + '" (' + code + ') trong lưới ' + gname + ' (lưới có ' + rows + ' dòng, ' + (ps ? ps.value : '?') + ' dòng/trang, đã tìm hết các trang)');
          }
        }
        const cb = tr.querySelector('input[type=checkbox]');
        const isSel = () => (cb && cb.checked) || tr.classList.contains('ui-state-highlight') || tr.getAttribute('aria-selected') === 'true';
        if (isSel()) { had++; log('  · đã có: ' + name); continue; }
        const codeCell = [...tr.children].find((td) => (td.textContent || '').trim().toUpperCase() === code.toUpperCase()) || tr;
        clickEl(codeCell);
        await sleep(800);
        if (!isSel()) { log('  ⚠ đã bấm "' + name + '", chưa thấy dấu chọn – kiểm tra lại trên lưới'); ticked++; continue; }
        ticked++;
        log('  ☑ ' + name + '  [dòng ' + tr.id + ' – lưới #' + (tr.closest('table') || {}).id + ']');
      }

    }
    log('  ✔ B9 chỉ định CLS: đã bấm ' + ticked + (had ? ', đã có sẵn ' + had : '') + ' / ' + codes.length + ' dịch vụ');
  }
  let paused = false, pauseKey = '';
  const keyDocs = new WeakSet();
  function onResumeKey(e) {
    if (!paused && !userPause) return;
    const k = CONFIG.resumeKey;
    const own = pauseKey && pauseKey !== 'Ctrl' && (e.key === pauseKey || e.code === pauseKey);
    if (!own && e.key !== k && e.code !== k) return;
    e.preventDefault(); e.stopPropagation();
    const wasUser = userPause && !paused;
    paused = false; userPause = false;
    if (wasUser && running) setState('run');
  }
  const CTRL_TAP_MS = 400;
  let ctrlTap = null;
  function ctrlToggle() {
    if (paused) { paused = false; log('  (Ctrl) chạy tiếp'); return; }
    if (userPause) { userPause = false; if (running) setState('run'); return; }
    if (running) { userPause = true; pauseKey = 'Ctrl'; setState('pause'); log('⏸ Ctrl: tạm dừng – bấm nhanh Ctrl lần nữa để chạy tiếp'); }
  }
  function onKeyDown(e) {
    onResumeKey(e);
    if (e.key === 'Control') { if (!e.repeat) ctrlTap = { t: Date.now(), ok: true }; }
    else if (ctrlTap) ctrlTap.ok = false;
  }
  function onKeyUp(e) {
    if (e.key !== 'Control') return;
    const c = ctrlTap; ctrlTap = null;
    if (c && c.ok && Date.now() - c.t <= CTRL_TAP_MS) ctrlToggle();
  }
  function onMouseKey() { if (ctrlTap) ctrlTap.ok = false; }
  function attachKeys() {
    for (const d of allDocs()) {
      if (keyDocs.has(d)) continue;
      keyDocs.add(d);
      try {
        d.addEventListener('keydown', onKeyDown, true);
        d.addEventListener('keyup', onKeyUp, true);
        d.addEventListener('mousedown', onMouseKey, true);
      } catch (_) { }
    }
  }
  attachKeys();
  setInterval(attachKeys, 500);

  const logLines = [];
  let lastLogLine = '';

  let stateTimer = null;
  function pauseLabel() { const k = pauseKey || CONFIG.resumeKey; return k === 'Ctrl' ? 'Ctrl' : k + '/Ctrl'; }
  function setState(st) {
    clearTimeout(stateTimer);
    const map = { idle: ['', '#ffeb3b'], run: [' ⏳', '#c8e6c9'], ok: [' ✔', '#a5d6a7'],
                  err: [' ✖', '#ef9a9a'], pause: [' ⏸ ' + pauseLabel(), '#ffcc80'] };
    const [suf, bg] = map[st] || map.idle;
    panel.querySelectorAll('.hisad-e-pbtn').forEach((el) => {
      const i = Number(el.dataset.i);
      const on = i === activeIdx && st !== 'idle';
      el.textContent = PROFILES[i].name + (on ? suf : '');
      el.style.background = on ? bg : '#ffeb3b';
      el.style.opacity = running && i !== activeIdx ? '0.5' : '1';
      el.style.cursor = running ? (i === activeIdx ? (st === 'pause' ? 'pointer' : 'progress') : 'not-allowed') : 'pointer';
    });
    try { HAD.emit('engine', { idx: activeIdx, st, key: pauseLabel(), running, name: PANEL_LABEL }); } catch (_) { }
    if (st === 'ok' || st === 'err') stateTimer = setTimeout(() => setState('idle'), st === 'ok' ? 3000 : 8000);
  }

  function clampBtn() {
    const maxL = Math.max(0, window.innerWidth - runBtn.offsetWidth);
    const maxT = Math.max(0, window.innerHeight - runBtn.offsetHeight);
    runBtn.style.left = Math.min(Math.max(0, runBtn.offsetLeft), maxL) + 'px';
    runBtn.style.top = Math.min(Math.max(0, runBtn.offsetTop), maxT) + 'px';
  }
  clampBtn();
  window.addEventListener('resize', () => { clampBtn(); if (menu.style.display !== 'none') placeMenu(); });

  function placeMenu() {
    const r = runBtn.getBoundingClientRect();
    const h = menu.offsetHeight || 180, w = menu.offsetWidth || 300;
    const top = r.bottom + 4 + h > window.innerHeight ? Math.max(0, r.top - 4 - h) : r.bottom + 4;
    menu.style.left = Math.max(0, Math.min(r.left, window.innerWidth - w)) + 'px';
    menu.style.top = top + 'px';
  }

  let drag = null, suppressClick = false;
  runBtn.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    drag = { x: e.clientX, y: e.clientY, l: runBtn.offsetLeft, t: runBtn.offsetTop, moved: false };
    e.preventDefault();
  });
  document.addEventListener('mousemove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.abs(dx) + Math.abs(dy) < 5) return;
    drag.moved = true;
    runBtn.style.left = (drag.l + dx) + 'px';
    runBtn.style.top = (drag.t + dy) + 'px';
    runBtn.style.cursor = 'move';
    if (menu.style.display !== 'none') placeMenu();
  });
  document.addEventListener('mouseup', () => {
    if (!drag) return;
    if (drag.moved) {
      clampBtn();
      GM_setValue('copd_pos', { left: runBtn.offsetLeft, top: runBtn.offsetTop });
      suppressClick = true;
      runBtn.style.cursor = running ? 'progress' : 'pointer';
    }
    drag = null;
  });

  runBtn.addEventListener('click', (e) => {
    e.preventDefault(); e.stopPropagation();
    if (suppressClick) { suppressClick = false; return; }
    menu.style.display = 'none';
    const btn = e.target.closest && e.target.closest('.hisad-e-pbtn');
    if (!btn) return;
    const i = Number(btn.dataset.i);
    if (paused) {
      if (i === activeIdx) paused = false;
      else log('⚠ Đang tạm dừng ở "' + PROFILES[activeIdx].name + '" → bấm nút đó hoặc ' + (pauseKey || CONFIG.resumeKey) + ' để chạy tiếp');
      return;
    }
    if (running) { log('⚠ Đang chạy "' + PROFILES[activeIdx].name + '" – chờ xong hoặc bấm Dừng'); return; }
    activeIdx = i;
    PANEL_LABEL = PROFILES[i].name;
    CONFIG.popups = PROFILES[i].popups;
    CONFIG.print.enabled = !!PROFILES[i].print;
    syncPrintAttr();
    log('▶ Chạy: ' + PROFILES[i].name + (PROFILES[i].print ? ' (tự in PDF: theo ô tick)' : ''));
    runAll().finally(() => { CONFIG.print.enabled = false; syncPrintAttr(); });
  });
  runBtn.addEventListener('contextmenu', (e) => {
    e.preventDefault(); e.stopPropagation();
    if (menu.style.display === 'none') { menu.style.display = 'block'; placeMenu(); }
    else menu.style.display = 'none';
  });
  document.addEventListener('mousedown', (e) => {
    if (menu.style.display !== 'none' && !panel.contains(e.target)) menu.style.display = 'none';
  }, true);

  panel.addEventListener('keydown', (e) => e.stopPropagation());

  const autoPrintBox = panel.querySelector('#hisad-e-autoprint');
  autoPrintBox.checked = !!GM_getValue('autoprint_v1', true);
  autoPrintBox.onchange = () => {
    GM_setValue('autoprint_v1', autoPrintBox.checked);
    syncPrintAttr();
    log('Tự in PDF: ' + (autoPrintBox.checked ? 'BẬT' : 'TẮT'));
  };

  const autoSignBox = panel.querySelector('#hisad-e-autosign');
  autoSignBox.checked = !!GM_getValue('autosign_v2', true);
  autoSignBox.onchange = () => {
    GM_setValue('autosign_v2', autoSignBox.checked);
    log('Tự xác nhận ký CA: ' + (autoSignBox.checked ? 'BẬT' : 'TẮT'));
  };

  const blobBlockBox = panel.querySelector('#hisad-e-blobblock');
  blobBlockBox.checked = blobBlockAllowed();
  blobBlockBox.onchange = () => {
    GM_setValue('blobblock_v1', blobBlockBox.checked);
    if (!blobBlockBox.checked && blobBlockOn()) setBlobBlock(false);
    log('Chặn tab onehealth2 khi ký CA: ' + (blobBlockBox.checked ? 'BẬT' : 'TẮT'));
  };

  function panelVal(key) { return ''; }
  function effective(step) {
    if (step.panel) {
      const v = panelVal(step.panel);
      if (v) return { value: v, forced: true };
    }
    return { value: step.value, forced: false };
  }
  function validatePanel() {
    const cn = panelVal('cannang'), hh = panelVal('hah'), hl = panelVal('hal');
    const isNum = (v) => /^\d+(\.\d+)?$/.test(v);
    const rules = [['Cân nặng', cn, 2, 300], ['HA trên', hh, 50, 300], ['HA dưới', hl, 30, 200]];
    for (const [name, v, min, max] of rules) {
      if (!v) continue;
      if (!isNum(v)) return name + ' phải là số';
      if (Number(v) < min || Number(v) > max) return name + ' ngoài khoảng hợp lý (' + min + '–' + max + ')';
    }
    if (hh && hl && Number(hh) <= Number(hl)) return 'HA trên phải lớn hơn HA dưới';
    return '';
  }
  function clearPanelInputs() {
    let had = false;
    ['cannang', 'hah', 'hal'].forEach((k) => {
      const e = panel.querySelector('#hisad-e-p-' + k);
      if (e && e.value) { had = true; e.value = ''; }
    });
    if (had) log('  đã xoá 3 ô nhập tay (tránh dùng nhầm cho bệnh nhân sau)');
  }
  function log(msg) {
    const t = new Date().toLocaleTimeString('vi-VN');
    lastLogLine = `[${t}] ${msg}`;
    logLines.push(lastLogLine);
    if (logLines.length > 3000) logLines.splice(0, 1000);
    runBtn.title = lastLogLine + '\n(Chuột trái: chạy • Chuột phải: cài đặt)';
    console.log('[' + SCRIPT_ID + ']', msg);
    try { HAD.emit('elog', msg); } catch (_) {}
  }

  function typeInto(el, value) {
    const w = el.ownerDocument.defaultView;
    el.focus();
    Object.getOwnPropertyDescriptor(w.HTMLInputElement.prototype, 'value').set.call(el, value);
    el.dispatchEvent(new w.Event('input', { bubbles: true }));
    const last = value.slice(-1);
    ['keydown', 'keypress', 'keyup'].forEach((t) =>
      el.dispatchEvent(new w.KeyboardEvent(t, { key: last, bubbles: true, cancelable: true })));
  }
  function pressEnter(el) {
    const w = el.ownerDocument.defaultView;
    ['keydown', 'keypress', 'keyup'].forEach((t) =>
      el.dispatchEvent(new w.KeyboardEvent(t, { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true })));
  }
  function findSuggestion(el, code) {
    const r = el.getBoundingClientRect();
    const needle = code.toLowerCase();
    for (const n of el.ownerDocument.querySelectorAll('li, tr, td, a, div, span')) {
      if (n === el || n.contains(el) || !visible(n)) continue;
      const t = (n.textContent || '').trim();
      if (!t || t.length > 300 || !t.toLowerCase().includes(needle)) continue;
      const nr = n.getBoundingClientRect();
      if (nr.top >= r.bottom - 6 && nr.top - r.bottom < 400) return n;
    }
    return null;
  }

  function findSuggestionExact(el, code) {
    const r = el.getBoundingClientRect();
    const re = new RegExp('^\\s*' + code.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![.\\d])', 'i');
    const near = (n) => { const nr = n.getBoundingClientRect(); return (nr.top >= r.bottom - 6 && nr.top - r.bottom < 400) || (nr.bottom <= r.top + 6 && r.top - nr.bottom < 400); };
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
  function pressKey(el, key, keyCode) {
    const w = el.ownerDocument.defaultView;
    ['keydown', 'keypress', 'keyup'].forEach((t) =>
      el.dispatchEvent(new w.KeyboardEvent(t, { key, code: key, keyCode, which: keyCode, bubbles: true, cancelable: true })));
  }
  async function runComboRobust(step, el, nameEl, hidEl, oldCode, oldName, want) {
    const ok = () => {
      const code = String(el.value || '').trim().toLowerCase(), w = want.toLowerCase();
      const hidOk = hidEl && hidEl.value.trim().toLowerCase() === w;
      const nameOk = nameEl && nameEl.value.trim() && (nameEl.value !== oldName || oldCode.trim().toLowerCase() === w);
      return (code === w || hidOk) && (nameEl ? nameOk : true);
    };
    const tries = 1 + (step.retry == null ? 1 : step.retry);
    const methods = [
      ['Enter', async () => { pressEnter(el); }],
      ['↓ rồi Enter', async () => { pressKey(el, 'ArrowDown', 40); await sleep(250); pressEnter(el); }],
      ['bấm chuột vào gợi ý', async (sug) => { clickEl(sug); const a = sug.querySelector('a, td'); if (a) clickEl(a); }],
    ];
    for (let k = 1; k <= tries; k++) {
      for (const [mname, act] of methods) {
        if (k > 1 || mname !== 'Enter') { setValue(el, ''); await sleep(300); }
        typeInto(el, want);
        let sug = null;
        try { sug = await waitUntil(() => findSuggestionExact(el, want), step.suggestTimeout || 10000, 'gợi ý ' + want); }
        catch (e) { if (stopFlag) throw e; sug = null; }
        if (!sug) { log('  ⚠ lần ' + k + ': không thấy gợi ý đúng mã ' + want + ' (đã chờ ' + Math.round((step.suggestTimeout || 10000) / 1000) + ' giây)'); break; }
        log('  lần ' + k + ': thấy gợi ý "' + norm(sug.textContent).slice(0, 70) + '" → ' + mname);
        await act(sug);
        try { await waitUntil(ok, 3000, 'tên bệnh'); }
        catch (e) { if (stopFlag) throw e; log('  ⚠ ' + mname + ': tên bệnh chưa đổi'); continue; }
        log('  ✔ ' + step.selector + ': "' + oldCode + '" → "' + el.value + '"' +
            (nameEl ? ' | tên: "' + nameEl.value + '"' : '') + (hidEl ? ' | ' + step.hidSelector + '="' + hidEl.value + '"' : ''));
        if (step.mark) { el.style.outline = '2px solid #ff9800'; if (nameEl) nameEl.style.outline = '2px solid #ff9800'; }
        return;
      }
    }
    if (step.required) {
      el.style.outline = '3px solid #d50000';
      throw new Error('không nhập được ' + want + ' vào ' + (step.label ? step.label + ' ' : '') + step.selector + ' – nhập tay rồi chạy lại');
    }
    log('  ⚠ không nhập được ' + want + ' → khôi phục mã cũ "' + oldCode + '"');
    setValue(el, oldCode);
  }

  async function runCombo(step, scope) {
    const el = await waitUntil(() => qs(step.selector, scope), CONFIG.timeout, step.selector);
    if (el.ownerDocument === document) throw new Error('Ô ' + step.selector + ' nằm ở trang chủ, không phải popup');
    const nameEl = step.nameSelector ? qs(step.nameSelector, scope) : null;
    const hidEl = step.hidSelector ? qs(step.hidSelector, scope) : null;
    const oldCode = el.value, oldName = nameEl ? nameEl.value : '';
    const want = String(step.value).trim();

    if (oldCode.trim().toLowerCase() === want.toLowerCase() && (!nameEl || oldName.trim())) {
      log('  ' + step.selector + ' đã là ' + want + ', bỏ qua');
      return;
    }
    if (step.overwrite !== true && oldCode.trim() !== '') {
      log('  bỏ qua (đã có mã): ' + step.selector + ' = "' + oldCode + '"');
      return;
    }
    if (step.robust) return runComboRobust(step, el, nameEl, hidEl, oldCode, oldName, want);

    typeInto(el, want);
    log('  đã gõ mã ' + want + ', chờ tên bệnh xuất hiện…');
    let sug = null;
    try { sug = await waitUntil(() => findSuggestion(el, want), step.suggestTimeout || 5000, 'gợi ý ' + want); }
    catch (_) { sug = null; }
    if (!sug) {
      log('  ⚠ không thấy gợi ý cho ' + want + ' → khôi phục mã cũ "' + oldCode + '" (tránh lệch mã/tên)');
      setValue(el, oldCode);
      return;
    }
    log('  thấy gợi ý: "' + norm(sug.textContent).slice(0, 70) + '" → bấm Enter');
    pressEnter(el);

    try {
      await waitUntil(() =>
        (nameEl && nameEl.value.trim() && nameEl.value !== oldName) ||
        (hidEl && hidEl.value.trim().toLowerCase() === want.toLowerCase()), 3000, 'tên bệnh');
    } catch (_) {
      log('  ⚠ đã Enter nhưng tên bệnh chưa đổi → khôi phục mã cũ "' + oldCode + '"');
      setValue(el, oldCode);
      return;
    }
    log('  ✔ ' + step.selector + ': "' + oldCode + '" → "' + el.value + '"' +
        (nameEl ? ' | tên: "' + nameEl.value + '"' : '') +
        (hidEl ? ' | ' + step.hidSelector + '="' + hidEl.value + '"' : ''));
    if (step.mark) { el.style.outline = '2px solid #ff9800'; if (nameEl) nameEl.style.outline = '2px solid #ff9800'; }
  }

  let lastDiscovered = null;
  const discoveredAlive = () => (lastDiscovered && lastDiscovered.isConnected && visible(lastDiscovered) ? lastDiscovered : null);

  async function popupDoc(spec) {
    const name = spec.discovered ? 'vừa mở (bước dò trước)' : (spec.id || spec.srcMatch);
    const f = await waitUntil(() => (spec.discovered ? discoveredAlive() : findPopup(spec)), spec.timeout || CONFIG.timeout * 2, 'popup ' + name);
    if (f.tagName !== 'IFRAME') return f;
    return waitUntil(() => {
      const x = f.contentDocument;
      return x && x.readyState === 'complete' && x.body && x.body.querySelector('table, input, button') ? x : null;
    }, CONFIG.timeout * 2, 'nội dung popup ' + name);
  }

  let diagHen = 0;
  function setDiag(on) {
    clearTimeout(diagHen);
    try { const r = document.documentElement; if (on) r.setAttribute('data-' + SCRIPT_NS + '-diag', '1'); else r.removeAttribute('data-' + SCRIPT_NS + '-diag'); } catch (_) {}
    if (on) { log('  🐞 bật ghi lỗi HIS (90 giây)'); diagHen = setTimeout(() => setDiag(false), 90000); }
  }
  async function runStep(step, popup) {
    if (step.in) popup = await popupDoc(step.in);
    switch (step.type) {
      case 'click': {
        if (step.hoverMenu) { await clickMenuItem(step); break; }
        const el = step.selector ? await waitUntil(() => (step.global ? qsVisible(step.selector) : qs(step.selector, popup)), CONFIG.timeout * (step.global ? 2 : 1), step.selector)
                                 : await waitUntil(() => byText(step.text, popup), CONFIG.timeout, step.text);
        clickEl(el);
        if (step.double) {
          if (step.double === 'legacy') clickEl(el);
          const w = el.ownerDocument.defaultView;
          el.dispatchEvent(new w.MouseEvent('dblclick', { bubbles: true, cancelable: true, detail: 2, view: w }));
          log('  nhấp đúp ' + (step.selector || step.text));
        }
        break;
      }
      case 'input':
      case 'select': {
        const el = step.optional
          ? await waitUntil(() => qs(step.selector, popup), step.optional, step.label || step.selector).catch((e) => { if (stopFlag) throw e; return null; })
          : await waitUntil(() => qs(step.selector, popup), CONFIG.timeout, step.selector);
        if (!el) { log('  (không thấy ô ' + (step.label || step.selector) + ' trên popup → bỏ qua)'); break; }
        const eff = effective(step);
        if (!eff.forced && String(eff.value) === '') break;
        if (!eff.forced && step.overwrite !== true && String(el.value || '').trim() !== '') { log('  bỏ qua (đã có dữ liệu): ' + step.selector); break; }
        if (el.ownerDocument === document) throw new Error('Ô ' + step.selector + ' nằm ở trang chủ, không phải popup');
        const before = el.value;
        el.focus(); setValue(el, eff.value);
        await sleep(50);
        if (el.value !== String(eff.value)) {
          log('  ' + step.selector + ' bị ghi đè thành "' + el.value + '", điền lại');
          setValue(el, eff.value);
        }
        log('  ' + step.selector + ': "' + before + '" → "' + el.value + '"');
        if (step.mark) el.style.outline = '2px solid #ff9800';
        break;
      }
      case 'check': {
        const el = await waitUntil(() => qs(step.selector, popup), CONFIG.timeout, step.selector);
        if (el.checked !== !!step.value) clickEl(el); break;
      }
      case 'combo':    await runCombo(step, popup); break;
      case 'cls':      await runCls(step); break;
      case 'comboMulti': {
        const vals = step.bp ? bpValues(activeIdx) : (step.values || []);
        if (!vals.length) { log('  bệnh phụ: ' + (step.bp && bpGet(activeIdx).off ? 'đang tắt' : 'danh sách trống') + ' → bỏ qua'); break; }
        const el = await waitUntil(() => qs(step.selector, popup), CONFIG.timeout, step.selector);
        if (el.ownerDocument === document) throw new Error('Ô ' + step.selector + ' nằm ở trang chủ, không phải popup');
        const listText = () => {
          const l = step.listSelector ? qs(step.listSelector, popup) : null;
          return l ? String(l.value || l.textContent || '').toLowerCase() : '';
        };
        let ok = 0, skip = 0, fail = 0;
        for (const raw of vals) {
          if (stopFlag) throw new Error('Đã dừng');
          const code = String(raw).trim();
          if (listText().includes(code.toLowerCase())) { skip++; log('  ' + code + ': đã có trong danh sách, bỏ qua'); continue; }
          const got = () => el.value.trim().toLowerCase() !== code.toLowerCase() || listText().includes(code.toLowerCase());
          const methods = [
            ['Enter', async () => { pressEnter(el); }],
            ['↓ rồi Enter', async () => { pressKey(el, 'ArrowDown', 40); await sleep(250); pressEnter(el); }],
            ['bấm chuột vào gợi ý', async (sug) => { clickEl(sug); const a = sug.querySelector('a, td'); if (a) clickEl(a); }],
          ];
          let done = false;
          for (let k = 1; k <= 2 && !done; k++) {
            for (const [mname, act] of methods) {
              if (stopFlag) throw new Error('Đã dừng');
              setValue(el, ''); await sleep(250);
              typeInto(el, code);
              let sug = null;
              try { sug = await waitUntil(() => findSuggestionExact(el, code), step.suggestTimeout || 10000, 'gợi ý ' + code); }
              catch (e) { if (stopFlag) throw e; sug = null; }
              if (!sug) { log('  ⚠ ' + code + ' lần ' + k + ': không thấy gợi ý đúng mã'); break; }
              await act(sug);
              try { await waitUntil(got, 3000, 'nhận mã ' + code); }
              catch (e) { if (stopFlag) throw e; log('  ⚠ ' + code + ' lần ' + k + ': ' + mname + ' – ô chưa nhận'); continue; }
              ok++; done = true;
              log('  ✔ ' + code + ' (' + mname + '): "' + norm(sug.textContent).slice(0, 60) + '"');
              break;
            }
          }
          if (!done) {
            fail++;
            log('  ⚠ ' + code + ': không nhập được sau 2 lượt → xoá ô, bỏ qua mã này');
            setValue(el, '');
          }          await sleep(step.gap || 400);
        }
        log('  bệnh kèm theo: ' + ok + ' mã đã nhập, ' + skip + ' mã có sẵn, ' + fail + ' mã lỗi');
        break;
      }
      case 'pick': {
        const real = (o) => {
          const v = String(o.value).trim(), t = norm(o.textContent);
          return !o.disabled && v !== '' && v !== '-1' && t !== '' && !/^-*\s*(chọn|tất cả)/.test(t);
        };
        const el = await waitUntil(() => {
          const x = qs(step.selector, popup);
          return x && x.tagName === 'SELECT' && [...x.options].some(real) ? x : null;
        }, step.timeout || 10000, step.selector + ' có danh sách lựa chọn');
        if (el.ownerDocument === document) throw new Error('Ô ' + step.selector + ' nằm ở trang chủ, không phải popup');
        const opts = [...el.options].filter(real);
        const wants = (step.match || []).map(norm);
        let target = null;
        for (const w of wants) {
          target = opts.find((o) => norm(o.textContent) === w) || opts.find((o) => norm(o.textContent).startsWith(w));
          if (target) break;
        }
        if (!target && wants.length) log('  (không thấy lựa chọn khớp "' + step.match[0] + '" → lấy lựa chọn đầu tiên)');
        target = target || opts[0];
        const cur = el.options[el.selectedIndex];
        if (cur === target) { log('  ' + step.selector + ' đã là "' + norm(target.textContent) + '", bỏ qua'); break; }
        const before = cur ? norm(cur.textContent) : '';
        el.focus();
        setValue(el, target.value);
        await sleep(150);
        if (el.value !== target.value) { log('  ' + step.selector + ' bị đổi lại, chọn lần nữa'); setValue(el, target.value); }
        log('  ' + step.selector + ': "' + before + '" → "' + norm(el.options[el.selectedIndex].textContent) + '"');
        if (step.mark) el.style.outline = '2px solid #ff9800';
        break;
      }
      case 'timeShift': {
        const step0 = step;
        const findVis = (sel) => {
          if (!step.in) return qsVisible(sel);
          for (const x of popup.querySelectorAll(sel)) if (visible(x)) return x;
          return null;
        };
        let opener = null;
        if (step.open) {
          try { opener = await waitUntil(() => findVis(step.open), step.findTimeout || CONFIG.timeout * 2, step.open); }
          catch (e) { if (stopFlag || !step.fallbackPause) throw e; }
        }
        if (!opener) {
          if (!step.fallbackPause) throw new Error('bước timeShift chưa khai báo ô mở bảng giờ');
          log('  ⚠ ' + (step.open ? 'không thấy ' + step.open : 'chưa có mã ô giờ') + ' → tạm dừng để bạn chỉnh tay');
          await runStep({ type: 'pause', message: step.fallbackPause }, popup);
          break;
        }
        log('  bấm ' + step.open + ' (mở bảng chọn thời gian)');
        clickEl(opener);
        if (step.timeTab) {
          try {
            const tab = await waitUntil(() => findVis(step.timeTab) || qsVisible(step.timeTab), 4000, 'mục "Thời gian" trong bảng lịch');
            await sleep(200);
            if (!(findVis(step.timeInput) || qsVisible(step.timeInput))) { log('  bấm mục "Thời gian" của bảng lịch'); clickEl(tab); await sleep(300); }
          } catch (e) { if (stopFlag) throw e; log('  (không thấy mục "Thời gian" – tìm thẳng ô giờ)'); }
        }
        const timeInput = await waitUntil(() => findVis(step.timeInput) || qsVisible(step.timeInput), 5000, 'ô giờ trong bảng chọn thời gian');
        const old = String(timeInput.value || '').trim();
        const m = /^(\d{1,2}):(\d{2})(?::(\d{2}))?/.exec(old);
        let h, mi, sec = null;
        let hisNow = null;
        if (step.base === 'max') {
          hisNow = await hisClockNow();
          const sClock = hisNow.getHours() * 3600 + hisNow.getMinutes() * 60 + hisNow.getSeconds();
          const sO = m ? (+m[1]) * 3600 + (+m[2]) * 60 + (m[3] != null ? +m[3] : 0) : -1;
          if (m && !hisOffsetSaved()) hisOffsetLearn(+m[1], +m[2], m[3] != null ? +m[3] : null);
          if (sO >= sClock) { h = +m[1]; mi = +m[2]; sec = m[3] != null ? +m[3] : null; log('  mốc = giờ trong ô ' + old + ' (muộn hơn giờ HIS tính được)'); }
          else {
            h = hisNow.getHours(); mi = hisNow.getMinutes(); sec = m && m[3] == null ? null : hisNow.getSeconds();
            log('  mốc = giờ HIS ' + String(h).padStart(2, '0') + ':' + String(mi).padStart(2, '0') + ':' + String(hisNow.getSeconds()).padStart(2, '0') + (m ? ' (muộn hơn giờ trong ô ' + old + ')' : ' (không đọc được giờ trong ô)'));
          }
        } else if (step.base === 'hisClock' || (step.base === 'his' && !m)) {
          hisNow = await hisClockNow();
          h = hisNow.getHours(); mi = hisNow.getMinutes();
          sec = m && m[3] != null ? hisNow.getSeconds() : (m ? null : hisNow.getSeconds());
        } else if (m) {
          h = +m[1]; mi = +m[2]; sec = m[3] != null ? +m[3] : null;
          if (step.base === 'his') { log('  dùng giờ HIS trong bảng chọn: ' + old); if (step.learn) hisOffsetLearn(h, mi, sec); }
        } else {
          hisNow = await hisClockNow(); h = hisNow.getHours(); mi = hisNow.getMinutes(); sec = hisNow.getSeconds();
          log('  (không đọc được giờ trong ô → dùng giờ HIS)');
        }
        const p2 = (x) => String(x).padStart(2, '0');
        let out, addTxt;
        if (step.random) {
          const R = step.random, n = hisNow || await hisClockNow();
          const nowS = n.getHours() * 3600 + n.getMinutes() * 60 + n.getSeconds();
          const toS = (x) => { const a = String(x).split(':'); return (+a[0]) * 3600 + (+a[1] || 0) * 60; };
          const capT = ((R.caps || []).find((c) => !c.before || nowS < toS(c.before)) || {}).cap;
          const withSec = m ? m[3] != null : true;
          let hi = capT ? toS(capT) - (withSec ? 1 : 60) : -1;
          if (capT && R.maxAdd != null) hi = Math.min(hi, nowS + R.maxAdd * 60);
          let lo = nowS + (R.minAdd || 0) * 60;
          if (!withSec) lo = Math.ceil(lo / 60) * 60;
          if (!capT || lo > hi) {
            log('  ⚠ giờ hiện tại +' + (R.minAdd || 0) + ' phút đã chạm mốc ' + (capT || '?') + ' → KHÔNG đổi giờ, tạm dừng để bạn chỉnh tay');
            await runStep({ type: 'pause', message: step.fallbackPause || 'chỉnh giờ tay' }, popup);
            break;
          }
          const pick = withSec ? lo + Math.floor(Math.random() * (hi - lo + 1))
                               : (lo / 60 + Math.floor(Math.random() * (Math.floor(hi / 60) - lo / 60 + 1))) * 60;
          out = p2(Math.floor(pick / 3600)) + ':' + p2(Math.floor(pick / 60) % 60) + (withSec ? ':' + p2(pick % 60) : '');
          addTxt = 'random ' + p2(n.getHours()) + ':' + p2(n.getMinutes()) + ' +' + (R.minAdd || 0) +
                   (R.maxAdd != null ? '…+' + R.maxAdd : '') + ' phút, trước ' + capT;
        } else if (sec != null) {
          const tot = h * 3600 + mi * 60 + sec + (step.addMinutes || 0) * 60 + (step.addSeconds || 0);
          addTxt = (step.addMinutes || 0) + ' phút' + (step.addSeconds ? ' ' + step.addSeconds + ' giây' : '');
          if (tot >= 86400) { log('  ⚠ cộng ' + addTxt + ' sẽ qua nửa đêm → KHÔNG đổi giờ, bạn chỉnh tay'); break; }
          out = p2(Math.floor(tot / 3600)) + ':' + p2(Math.floor(tot / 60) % 60) + ':' + p2(tot % 60);
        } else {
          const addM = step.addSeconds && step.noSecMinutes != null ? step.noSecMinutes : (step.addMinutes || 0);
          addTxt = addM + ' phút' + (step.addSeconds && step.noSecMinutes != null ? ' (ô không có giây)' : '');
          const total = h * 60 + mi + addM;
          if (total >= 24 * 60) { log('  ⚠ cộng ' + addTxt + ' sẽ qua nửa đêm → KHÔNG đổi giờ, bạn chỉnh tay'); break; }
          out = p2(Math.floor(total / 60)) + ':' + p2(total % 60);
        }
        timeInput.focus();
        setValue(timeInput, out);
        timeInput.dispatchEvent(new (timeInput.ownerDocument.defaultView.KeyboardEvent)('keyup', { key: '0', bubbles: true }));
        await sleep(150);
        log('  giờ: "' + old + '" → "' + timeInput.value + '" (+' + addTxt + ')');
        const done = step.doneSelector ? qsVisible(step.doneSelector) : null;
        if (done) { clickEl(done); log('  bấm nút Xong của bảng chọn thời gian'); await sleep(200); }
        else if (step.doneSelector) { log('  (không thấy nút Xong; bảng chọn thời gian vẫn mở)'); }
        const nearEl = step.verifyNear ? (() => {
          if (step.verifySel) {
            const c = [...opener.ownerDocument.querySelectorAll(step.verifySel)].filter((e) => e.tagName === 'INPUT');
            const v = c.find((e) => visible(e)) || c[0];
            if (v) return v;
          }
          const box = opener.closest('.input-group, .input-append, td, div');
          const ins = box ? [...box.querySelectorAll('input:not([type=hidden]):not([type=checkbox])')] : [];
          let prev = opener.previousElementSibling;
          while (prev && prev.tagName !== 'INPUT') prev = prev.previousElementSibling;
          return prev || ins[0] || null;
        })() : null;
        if (step.verifyNear && !nearEl) log('  ⚠ không thấy ô giờ cạnh ' + step.open + ' để kiểm tra');
        if (step.verify || nearEl) {
          await sleep(300);
          const vEl = nearEl || (step.in ? qs(step.verify, popup) : qs(step.verify));
          step = Object.assign({}, step, { verify: step.verify || ('ô cạnh ' + step.open + (vEl && vEl.id ? ' (#' + vEl.id + ')' : '')) });
          const got = vEl ? String(vEl.value || '').trim() : '';
          if (vEl) lastShift = { el: vEl, out, label: step.verify, at: Date.now(), step: step0 };
          if (vEl && got.includes(out.slice(0, 5))) log('  ✔ ' + step.verify + ' = "' + got + '"');
          else if (vEl && !vEl.disabled) {
            log('  ⚠ ' + step.verify + ' chưa nhận giờ mới (đang "' + got + '", cần ' + out + ') → ghi thẳng vào ô');
            const tRe = /\d{1,2}:\d{2}(?::\d{2})?/;
            const keepSec = (tRe.exec(got) || [''])[0].split(':').length === 3;
            const t = keepSec ? (out.length === 5 ? out + ':00' : out) : out.slice(0, 5);
            let nv;
            if (tRe.test(got)) nv = got.replace(tRe, t);
            else { const d = hisNow || new Date(); nv = p2(d.getDate()) + '/' + p2(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + t; }
            setValue(vEl, nv);
            try { const jq = vEl.ownerDocument.defaultView.jQuery; if (jq) jq(vEl).trigger('change'); } catch (_) { }
            await sleep(300);
            const got2 = String(vEl.value || '').trim();
            if (got2.includes(out.slice(0, 5))) log('  ✔ ghi thẳng: ' + step.verify + ' = "' + got2 + '"');
            else {
              log('  ⚠ ghi thẳng không được (đang "' + got2 + '") → tạm dừng để bạn chỉnh tay');
              await runStep({ type: 'pause', message: step.fallbackPause || ('kiểm tra ' + step.verify) }, popup);
            }
          } else {
            log('  ⚠ ' + step.verify + (vEl ? ' đang bị khoá' : ' không thấy') + ' → tạm dừng để bạn chỉnh tay');
            await runStep({ type: 'pause', message: step.fallbackPause || ('kiểm tra ' + step.verify) }, popup);
          }
        }
        break;
      }
      case 'saveSign': {
        const btn = await waitUntil(() => qsVisible(step.selector), CONFIG.timeout * 2, step.selector);
        const frame = lastVisibleIframe(step.exclude);
        const isLogin = () => {
          const m = step.loginMatch || [];
          return [...snapPopups()].some((n) => n.tagName === 'IFRAME' && m.some((x) => (n.getAttribute('src') || '').includes(x)));
        };
        log('  bấm ' + step.selector + ' (Lưu & Ký CA)');
        const before = snapPopups();
        log('  tự xác nhận ký CA: ' + (GM_getValue('autosign_v2', true) ? 'BẬT' : 'TẮT (bạn xác nhận tay)'));
        setDiag(true);
        clickEl(btn);
        const t0 = Date.now();
        let waitingLogin = false, lastConfirm = 0, confirms = 0, reported = false, warned = false;
        let caSeen = false, caGoneAt = 0, caGoneLogged = false, hisImAt = 0, dungMs = 0;
        while (Date.now() - t0 - dungMs < (step.timeout || 300000)) {
          if (stopFlag) throw new Error('Đã dừng');
          await sleep(500);
          if (thieuThuoc.at > t0 && !caSeen) {
            if (userPause || paused) continue;
            log('  ↻ đơn đã sửa → chỉnh lại giờ dùng thuốc rồi bấm lại ' + step.selector);
            if (lastShift && lastShift.step && Date.now() - lastShift.at < 30 * 60 * 1000) await runStep(lastShift.step, popup);
            return await runStep(step, popup);
          }
          if (!reported && Date.now() - t0 > 1800) {
            reported = true;
            const fresh = [...snapPopups()].filter((n) => !before.has(n));
            log('  🔎 popup mới sau khi bấm (' + fresh.length + '):');
            fresh.forEach((n) => log('     • ' + descPopup(n)));
          }
          if (!warned && step.confirmIn && Date.now() - t0 > 5000) {
            const f = findPopup(step.confirmIn);
            const d = f && f.contentDocument;
            if (d && d.readyState === 'complete') {
              const el = d.querySelector(step.confirmSelector);
              if (!el || !visible(el)) {
                warned = true;
                log('  ⚠ popup CA đang hiện nhưng chưa thấy ' + step.confirmSelector + ' đang hiện; các ID trong popup CA:');
                [...d.querySelectorAll('input[id], button[id], a[id], select[id]')].slice(0, 60).forEach((e) =>
                  log('     ' + e.id + ' <' + e.tagName.toLowerCase() + '>' + (visible(e) ? '' : ' (ẩn)') +
                      ((e.tagName === 'BUTTON' || e.tagName === 'A') ? ' "' + norm(e.textContent).slice(0, 25) + '"' : '')));
              }
            }
          }
          if (step.confirmIn) { const fCa = findPopup(step.confirmIn); const dCa = fCa && fCa.contentDocument; if (dCa && dCa.readyState === 'complete') fillCaUser(dCa); }
          if (GM_getValue('autosign_v2', true) && step.confirmSelector && confirms < (step.maxConfirm || 3) &&
              Date.now() - lastConfirm > 2500 && !isLogin()) {
            let c = null;
            if (step.confirmIn) {
              const f = findPopup(step.confirmIn);
              const d = f && f.contentDocument;
              const el = d && d.readyState === 'complete' ? d.querySelector(step.confirmSelector) : null;
              c = el && visible(el) ? el : null;
              if (c && step.confirmNeeds) {
                const need = d.querySelector(step.confirmNeeds);
                if (need && !String(need.value || '').trim()) c = null;
              }
            } else {
              c = qsVisible(step.confirmSelector);
            }
            if (c) {
              log('  bấm ' + step.confirmSelector + ' (xác nhận ký)');
              clickEl(c);
              lastConfirm = Date.now(); confirms++;
              continue;
            }
          }
          if (isLogin()) {
            if (!waitingLogin) { waitingLogin = true; log('  ⏳ Chưa đăng nhập CA → chờ bạn đăng nhập (script không tự nhập mật khẩu/PIN)…'); }
            continue;
          }
          if (waitingLogin) { waitingLogin = false; log('  đã đăng nhập CA, chờ hoàn tất ký… (nếu hệ thống không tự ký, bạn bấm lại Lưu & Ký)'); }
          const caNow = !!(step.confirmIn && findPopup(step.confirmIn));
          if (caNow && !caSeen) { caSeen = true; log('  popup CA đã hiện'); }
          if (!caNow && caSeen && !caGoneLogged) { caGoneLogged = true; caGoneAt = Date.now(); log('  popup CA đã đóng'); }
          const dialogClosed = (frame && !visible(frame)) || !qsVisible(step.selector);
          let finishNote = '';
          if (step.doneAlert && lastAlert.at > t0 && step.doneAlert.some((x) => lastAlert.text.includes(norm(x)))) {
            await sleep(1000);
            finishNote = 'HIS báo "' + lastAlert.text + '" → lưu & ký xong';
          } else if (caSeen && !caNow && Date.now() - caGoneAt > 1500 && dialogClosed) {
            finishNote = 'popup CA và popup Chỉ Định Thuốc đã đóng (lưu & ký xong)';
          } else if (!caSeen && Date.now() - t0 > 6000 && dialogClosed) {
            finishNote = 'popup Chỉ Định Thuốc đã đóng nhưng KHÔNG thấy popup CA → hãy kiểm tra đơn đã ký chưa';
          } else if (!caSeen && !dialogClosed && !hisImAt && Date.now() - t0 > (step.noCaAfter || 15000) && !(lastAlert.at > t0)) {
            try {
              log('  🔎 nút ' + step.selector + ': ' + (btn.disabled || btn.classList.contains('disabled') ? 'ĐANG BỊ KHOÁ' : 'không khoá') + ' · chữ "' + String(btn.textContent || btn.value || '').trim().slice(0, 30) + '"');
              const hien = [];
              allDocs().forEach((d) => d.querySelectorAll('.jBox-wrapper, .modal, .ui-dialog, .alertify, .ajs-modal, .blockUI, .blockMsg, .loading, [id^="load_"], .bootbox, .swal2-container, [role=dialog]').forEach((x) => {
                if (visible(x)) hien.push((x.id ? '#' + x.id : x.className.toString().split(' ')[0]) + ': "' + String(x.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80) + '"');
              }));
              log('  🔎 đang hiện ' + hien.length + ' hộp / lớp che' + (hien.length ? ':' : ''));
              hien.slice(0, 12).forEach((t) => log('     • ' + t));
            } catch (_) {}
            log('  ⚠ HIS chưa trả lời sau ' + Math.round((step.noCaAfter || 15000) / 1000) + ' giây khi bấm ' + step.selector + ' (không thông báo, không popup CA, popup thuốc vẫn mở) → tạm dừng');
            log('  ⏸ kiểm tra đơn (HIS còn xử lý? cần bấm lại Lưu & Ký?) rồi bấm F9 / Ctrl để chạy tiếp');
            userPause = true; pauseKey = 'Ctrl'; setState('pause');
            const dungLuc = Date.now();
            await sleep(100);
            hisImAt = Date.now(); dungMs += hisImAt - dungLuc;
            continue;
          } else if (hisImAt && !caSeen && Date.now() - hisImAt > 4000) {
            finishNote = 'đã chạy tiếp sau khi bạn kiểm tra' + (dialogClosed ? ' (popup thuốc đã đóng)' : ' (popup thuốc vẫn mở – hãy chắc đơn đã lưu)');
          } else if (!caSeen && !hisImAt && Date.now() - t0 > (step.noCaAfter || 15000)) {
            finishNote = 'không thấy popup CA sau ' + Math.round((step.noCaAfter || 15000) / 1000) + ' giây → hãy kiểm tra phiếu đã ký chưa';
          } else if (caSeen && !caNow && Date.now() - caGoneAt > 6000) {
            finishNote = 'popup CA đã đóng nhưng popup Chỉ Định Thuốc vẫn mở → hãy kiểm tra đã ký chưa';
          }
          if (finishNote) {
            log('  ✔ ' + step.selector + ': ' + finishNote);
            return;
          }
        }
        throw new Error('Hết thời gian chờ Lưu & Ký (kiểm tra bằng mắt đã ký xong chưa)');
      }
      case 'print': {
        if (!printOn()) { log('  tự in PDF đang TẮT (ô tick trên panel) → bỏ qua'); break; }
        if (!heldPrints.length) {
          log('  chờ HIS mở phiếu in (tối đa ' + Math.round((step.timeout || 20000) / 1000) + ' giây)…');
          try { await waitUntil(() => heldPrints.length > 0, step.timeout || 20000, 'phiếu in'); }
          catch (e) {
            if (stopFlag) throw e;
            log('  ⚠ không thấy phiếu in nào → bỏ qua B14 (kiểm tra HIS có mở phiếu sau khi ký không)');
            checkHooks(true);
            break;
          }
        }
        await sleep(step.settle || 1500);
        const n = heldPrints.length;
        log('  in ' + n + ' phiếu');
        while (heldPrints.length) enqueuePrint(heldPrints.shift());
        try {
          await waitUntil(() => !printBusy && !printQueue.length, 60000, 'in xong');
          log('  ✔ đã gửi lệnh in ' + n + ' phiếu');
        } catch (e) {
          if (stopFlag) throw e;
          log('  ⚠ in quá 60 giây chưa xong, đi tiếp');
        }
        break;
      }
      case 'settleWait': {
        for (const d of allDocs()) {
          try {
            const dp = d.getElementById('ui-datepicker-div');
            if (dp && visible(dp)) { const c = dp.querySelector('.ui-datepicker-close'); if (c) clickEl(c); }
            const a = d.activeElement;
            if (a && a !== d.body && /INPUT|TEXTAREA/.test(a.tagName)) { a.dispatchEvent(new d.defaultView.Event('change', { bubbles: true })); a.blur(); }
          } catch (_) {}
        }
        log('  đã đóng bảng chọn giờ · ⏳ chờ ' + Math.round((step.ms || 5000) / 1000) + ' giây trước khi Lưu & Ký');
        await waitMs(step.ms || 5000);
        break;
      }
      case 'recheckTime': {
        const L = lastShift;
        if (!L || !L.el || Date.now() - L.at > 30 * 60 * 1000) { log('  (chưa có giờ đã chỉnh ở B11 để kiểm tra)'); break; }
        if (!L.el.isConnected) { log('  ⚠ ô giờ dùng thuốc không còn trên trang – kiểm tra bằng mắt'); break; }
        const got = String(L.el.value || '').trim();
        if (got.includes(L.out.slice(0, 5))) { log('  ✔ giờ dùng thuốc vẫn đúng: "' + got + '"'); break; }
        const tRe = /\d{1,2}:\d{2}(?::\d{2})?/;
        const keepSec = (tRe.exec(got) || [''])[0].split(':').length === 3;
        const t = keepSec ? (L.out.length === 5 ? L.out + ':00' : L.out) : L.out.slice(0, 5);
        log('  ⚠ HIS đã đổi giờ dùng thuốc thành "' + got + '" → ghi lại ' + t);
        if (tRe.test(got)) {
          setValue(L.el, got.replace(tRe, t));
          try { const jq = L.el.ownerDocument.defaultView.jQuery; if (jq) jq(L.el).trigger('change'); } catch (_) { }
          await sleep(300);
        }
        const got2 = String(L.el.value || '').trim();
        if (got2.includes(L.out.slice(0, 5))) log('  ✔ giờ dùng thuốc = "' + got2 + '"');
        else { log('  ⚠ chưa ghi lại được (đang "' + got2 + '") → tạm dừng'); await runStep({ type: 'pause', message: 'chỉnh giờ dùng thuốc rồi bấm F9 / Ctrl để Lưu & Ký' }, popup); }
        break;
      }
      case 'autoConfirm': {
        if (step.on) { startAutoConfirm(); log('  bật tự bấm OK'); }
        else { stopAutoConfirm(); log('  ⛔ tắt tự bấm OK (từ đây script không tự bấm OK thông báo của HIS)'); }
        break;
      }
      case 'confirm': {
        if (step.noClick && step.askClick) {
          const tEnd = Date.now() + (step.timeout || 20000);
          let lastAsk = '';
          while (Date.now() < tEnd) {
            if (stopFlag) throw new Error('Đã dừng');
            const b = visibleConfirm(step.selector || CONFIG.confirmSelector);
            if (!b) { await sleep(200); continue; }
            const t = alertText();
            if (/thanh cong|thành công|đã lưu|da luu/.test(t)) {
              log('  ✔ HIS báo: "' + t + '" – đã lưu. Bạn tự bấm OK và đóng phiếu.');
              return;
            }
            if (/có muốn|co muon|chắc chắn|chac chan|xác nhận|xac nhan|đồng ý|dong y|tiếp tục|tiep tuc|\?/.test(t)) {
              if (t !== lastAsk) { lastAsk = t; log('  HIS hỏi: "' + t + '" → bấm OK'); clickEl(b); await sleep(600); }
              else await sleep(300);
              continue;
            }
            log('  ⚠ HIS báo: "' + (t || '(không đọc được chữ)') + '" – CHƯA thấy lưu thành công');
            if (step.errPause) {
              await runStep({ type: 'pause', message: 'đọc thông báo HIS, sửa phiếu rồi tự bấm Lưu – xong bấm F9 / Ctrl (script không bấm gì thêm)' }, popup);
            }
            return;
          }
          log('  ⚠ ' + Math.round((step.timeout || 20000) / 1000) + ' giây chưa thấy HIS báo lưu – kiểm tra lại Phiếu Khám Bệnh (chưa lưu thì tự bấm Lưu)');
          return;
        }
        const t0 = Date.now();
        let b = null;
        try {
          await waitUntil(() => {
            if (lastAutoConfirmAt >= t0) return true;
            b = visibleConfirm(step.selector || CONFIG.confirmSelector);
            return !!b;
          }, step.timeout || 8000, 'hộp thoại xác nhận');
        } catch (e) {
          if (stopFlag) throw e;
          log('  ' + (step.noClick ? '⚠ chưa thấy thông báo lưu trong ' + Math.round((step.timeout || 8000) / 1000) + ' giây – kiểm tra lại phiếu' : 'không thấy hộp thoại xác nhận trong ' + Math.round((step.timeout || 8000) / 1000) + ' giây → đi tiếp'));
          break;
        }
        if (step.noClick) {
          if (!b) log('  ✔ đã có thông báo lưu (bộ tự xác nhận đã bấm OK)');
          else log('  ✔ HIS đã hiện thông báo lưu: "' + norm((b.closest('.alertify, .ajs-dialog, .ajs-modal, [role=dialog]') || b.parentElement || b).textContent).slice(0, 80) + '" – bạn tự bấm OK và đóng phiếu');
          break;
        }
        if (b && visible(b)) {
          log('  bấm ' + (step.selector || CONFIG.confirmSelector) + (alertText() ? ': "' + alertText() + '"' : ''));
          clickEl(b);
          lastAutoConfirmAt = Date.now();
        } else {
          log('  ✔ hộp thoại xác nhận đã được tự bấm OK');
        }
        await sleep(300);
        break;
      }
      case 'closePopup': {
        const spec = step.popup;
        const f = findPopup(spec);
        if (!f) { log('  popup ' + (spec.id || spec.srcMatch) + ' đã đóng sẵn, bỏ qua'); break; }
        const box = f.closest('.jBox-wrapper, [id^="jBoxID"]');
        let btn = box ? box.querySelector('.jBox-closeButton') : null;
        if (btn && !visible(btn)) btn = null;
        if (!btn && step.fallback) { btn = qsVisible(step.fallback); if (btn) log('  (dùng selector dự phòng ' + step.fallback + ')'); }
        if (!btn) throw new Error('không thấy nút đóng (X) của popup ' + (spec.id || spec.srcMatch));
        log('  bấm nút X đóng popup' + (box && box.id ? ' #' + box.id : ''));
        clickEl(btn);
        try {
          await waitUntil(() => !findPopup(spec), step.timeout || 6000, 'popup đóng');
          log('  ✔ popup ' + (spec.id || spec.srcMatch) + ' đã đóng');
        } catch (e) {
          if (stopFlag) throw e;
          log('  ⚠ đã bấm X nhưng popup chưa đóng (có thể đang có hộp thoại hỏi) → kiểm tra bằng mắt');
        }
        break;
      }
      case 'closeCa': {
        const closeOf = (n) => {
          for (let el = n; el; ) {
            const box = el.closest && el.closest('.jBox-wrapper, [id^="jBoxID"], .ui-dialog, .modal');
            if (box) {
              const b = [...box.querySelectorAll('.jBox-closeButton, .ui-dialog-titlebar-close, [data-dismiss="modal"], .modal-header .close')].find(visible);
              if (b) return b;
            }
            let fe = null; try { fe = el.ownerDocument.defaultView.frameElement; } catch (_) {}
            el = fe;
          }
          return null;
        };
        const find = () => {
          for (const d of allDocs()) {
            const k = d.querySelector(step.selector || '#btnKyCa');
            if (k) { const b = closeOf(k); if (b) return b; }
          }
          const f = findPopup({ id: 'divCALOGINifmView', srcMatch: 'CA_LOGIN_FORM' });
          return f ? closeOf(f) : null;
        };
        let btn = null;
        try { btn = await waitUntil(find, step.timeout || 3000, 'khung CA'); } catch (e) { if (stopFlag) throw e; }
        if (!btn) { log('  khung CA đã đóng sẵn (hoặc không thấy nút X) → bỏ qua'); break; }
        log('  bấm nút X đóng khung CA');
        clickEl(btn);
        await sleep(800);
        if (find()) log('  ⚠ đã bấm X nhưng khung CA vẫn còn → kiểm tra bằng mắt');
        else log('  ✔ đã đóng khung CA');
        break;
      }
      case 'caSign': {
        const t0 = Date.now(), lim = step.timeout || 300000;
        let told = false;
        while (true) {
          if (stopFlag) throw new Error('Đã dừng');
          if (Date.now() - t0 > lim) throw new Error('quá ' + Math.round(lim / 1000) + ' giây chưa ký được (' + step.selector + ')');
          const btn = qsVisible(step.selector);
          if (btn) {
            const d = btn.ownerDocument;
            fillCaUser(d);
            const emptyPwd = [...d.querySelectorAll('input[type=password]')].some((p) => visible(p) && !String(p.value || '').trim());
            if (!emptyPwd) {
              log('  bấm ' + step.selector + ' (xác nhận ký CA)');
              clickEl(btn);
              break;
            }
            if (!told) { told = true; log('  ⏳ popup CA cần mật khẩu/PIN → anh nhập tay, script sẽ tự bấm ' + step.selector + ' khi ô đã có nội dung'); }
          }
          await sleep(200);
        }
        await sleep(500);
        break;
      }
      case 'pause': {
        const key = step.key || CONFIG.resumeKey;
        pauseKey = key; paused = true;
        setState('pause');
        log('  ⏸ TẠM DỪNG' + (step.message ? ': ' + step.message : '') + ' → bấm phím ' + key + ' hoặc bấm nhanh Ctrl (hoặc bấm nút ' + PANEL_LABEL + ') để chạy tiếp');
        try {
          while (paused) {
            if (stopFlag) throw new Error('Đã dừng');
            await sleep(100);
          }
        } finally { paused = false; }
        setState('run');
        log('  ▶ chạy tiếp');
        break;
      }
      case 'waitClosed':
        if (step.discovered) {
          await waitUntil(() => !discoveredAlive(), step.timeout || 10000, 'popup vừa mở đóng lại (nhấp đúp có thể chưa được nhận)');
          log('  ✔ popup vừa mở đã đóng');
          break;
        }
        await waitUntil(() => !findPopup({ id: step.id || '', srcMatch: step.srcMatch }), step.timeout || 10000,
          'popup ' + (step.id || step.srcMatch) + ' đóng (nhấp đúp có thể chưa được nhận)');
        log('  ✔ popup ' + (step.id || step.srcMatch) + ' đã đóng');
        break;
      case 'dump': {
        const f = await waitUntil(() => (step.last ? lastVisibleIframe(step.exclude) : findPopup({ id: step.id || '', srcMatch: step.srcMatch })),
          step.timeout || CONFIG.timeout * 2, 'popup ' + (step.id || step.srcMatch || 'để dò ID'));
        if (step.label) {
          log('  ✔ thấy popup ' + descPopup(f));
          await sleep(800);
          await dumpPopup(f);
          break;
        }
        const d = f.tagName === 'IFRAME'
          ? await waitUntil(() => {
              const x = f.contentDocument;
              return x && x.readyState === 'complete' && x.body && x.body.querySelector('input, button, select, textarea, table') ? x : null;
            }, CONFIG.timeout * 2, 'nội dung popup')
          : f;
        await sleep(500);
        const rows = [...d.querySelectorAll('input[id], select[id], textarea[id], button[id], a[id], table[id]')].map((e) =>
          e.id + ' <' + e.tagName.toLowerCase() + (e.type ? ':' + e.type : '') + '>' +
          (e.tagName === 'BUTTON' || e.tagName === 'A' ? ' "' + norm(e.textContent).slice(0, 25) + '"' : ''));
        log('  [dò ID] ' + rows.length + ' phần tử trong popup ' + (f.id || step.srcMatch) + ':');
        rows.slice(0, 120).forEach((r) => log('     ' + r));
        break;
      }
      case 'wait':     await waitMs(step.ms || 500); break;
      case 'waitStable': {
        const d = popup, t0 = Date.now(), min = step.min || 3000, yen = step.stable || 1500, het = step.timeout || 20000;
        const ban = () => [...d.querySelectorAll('.loading, [id^="load_"], .blockUI, .blockOverlay, .ui-widget-overlay.loading')].some((x) => { try { return visible(x); } catch (_) { return false; } });
        const chup = () => { const r = d.querySelectorAll('tr.jqgrow'); return r.length + ':' + [...r].map((x) => x.textContent.length).join(','); };
        let cu = chup(), luc = Date.now(), soDong = 0;
        while (true) {
          await waitMs(250);
          const m = chup(); soDong = +m.split(':')[0];
          if (m !== cu || ban()) { cu = m; luc = Date.now(); }
          const qua = Date.now() - t0;
          if (qua >= min && Date.now() - luc >= yen && soDong > 0) { log('  ✔ lưới thuốc đã tải xong (' + soDong + ' dòng, sau ' + (qua / 1000).toFixed(1) + ' giây)'); break; }
          if (qua >= het) {
            log('  ⚠ sau ' + Math.round(het / 1000) + ' giây lưới thuốc ' + (soDong ? 'vẫn còn thay đổi' : 'chưa có dòng nào') + ' → tạm dừng');
            await runStep({ type: 'pause', message: 'kiểm tra đơn thuốc đã tải đủ chưa' }, popup);
            break;
          }
        }
        break;
      }
      case 'blockTabs': {
        if (step.on && !blobBlockAllowed()) { log('  (ô "Chặn tab onehealth2 khi ký CA" đang tắt → không chặn)'); break; }
        setBlobBlock(!!step.on);
        log(step.on ? '  🚫 BẬT chặn tab onehealth2 (/api/dreport-his/) khi ký CA – sẽ tắt trước B15 để in phiếu chỉ định'
                    : '  🚫 TẮT chặn tab onehealth2');
        break;
      }
      case 'waitText': await waitUntil(() => byText(step.text), step.timeout || CONFIG.timeout, step.text); break;
      case 'custom':   await step.fn(popup); break;
      default: throw new Error('Loại bước lạ: ' + step.type);
    }
  }

  async function signAndClose(popup) {
    const S = CONFIG.sign;
    const btn = await waitUntil(
      () => (S.buttonSelector && (qs(S.buttonSelector, popup) || qs(S.buttonSelector))) || byText(S.buttonText),
      CONFIG.timeout, 'nút Ký');
    log('Bấm Ký…');
    clickEl(btn);

    log('Chờ ký xong…');
    await waitUntil(() => {
      if (S.doneTexts && S.doneTexts.length && byText(S.doneTexts)) return true;
      if (S.signPopupSelector) {
        const p = qs(S.signPopupSelector);
        if (!p || !visible(p)) return true;
      }
      if (!(S.doneTexts && S.doneTexts.length) && !S.signPopupSelector) return !visible(btn);
      return false;
    }, S.timeout, 'ký xong');
    log('Ký xong.');
    await sleep(CONFIG.stepDelay);

    const save = await waitUntil(() => qs('#btnLuuDong') || byText(CONFIG.saveCloseTexts), CONFIG.timeout, 'nút Lưu & Đóng');
    log('Bấm Lưu & Đóng.');
    clickEl(save);
  }

  function findPopups(cfg) {
    const out = [];
    for (const d of allDocs()) {
      if (cfg.id) d.querySelectorAll('[id="' + cfg.id + '"]').forEach((n) => out.push(n));
      if (cfg.srcMatch) {
        d.querySelectorAll('iframe[src*="' + cfg.srcMatch + '"]').forEach((n) => { if (!out.includes(n)) out.push(n); });
      }
    }
    return out;
  }
  const findPopup = (cfg) => findPopups(cfg).filter(visible).pop() || null;

  async function runPopup(cfg) {
    log('▶ Popup ' + cfg.id);

    let prevDoc = null, prevMabn = '';
    try {
      const old = findPopups(cfg).pop();
      if (old && old.tagName === 'IFRAME' && old.contentDocument) {
        prevDoc = old.contentDocument;
        prevMabn = ((prevDoc.querySelector('#txtMABENHNHAN') || {}).value || '').trim();
      }
    } catch (_) { }

    if (cfg.open) {
      const opener = await waitUntil(
        () => cfg.open.selector ? qs(cfg.open.selector) : byText(cfg.open.text),
        CONFIG.timeout, 'nút mở ' + cfg.id);
      log('  bấm mở popup: ' + (cfg.open.selector || cfg.open.text) +
          ' [class="' + (opener.className || '') + '", disabled=' +
          !!(opener.disabled || opener.classList.contains('disabled') || opener.getAttribute('disabled')) + ']');
      clickEl(opener);

      if (cfg.openConfirm) {
        try {
          const c = await waitUntil(
            () => {
              if (!cfg.openConfirm.selector) return byText(cfg.openConfirm.text);
              return visibleConfirm(cfg.openConfirm.selector);
            },
            1200, 'nút xác nhận');
          log('  bấm xác nhận' + (alertText() ? ': "' + alertText() + '"' : ''));
          clickEl(c);
        } catch (_) { log('  không có hộp xác nhận, đi tiếp'); }
      }
    }

    const popup = await waitUntil(() => {
      return findPopup(cfg);
    }, CONFIG.timeout, 'popup #' + cfg.id + ' (popup không mở: kiểm tra đã chọn bệnh nhân chưa / popup cũ đã đóng chưa / có hộp thoại cảnh báo không)');
    log('  thấy popup #' + cfg.id);
    const waitStart = Date.now();
    const isFresh = (d) => {
      const mabn = ((d.querySelector('#txtMABENHNHAN') || {}).value || '').trim();
      if (!mabn) return false;
      if (d !== prevDoc || mabn !== prevMabn) return true;
      return Date.now() - waitStart > 8000;
    };
    let scope = popup;
    if (popup.tagName === 'IFRAME') {
      scope = await waitUntil(() => {
        const f = findPopup(cfg) || popup;
        const d = f && f.contentDocument;
        if (d && d.readyState === 'complete' && d.body && !isFresh(d)) return null;
        return d && d.readyState === 'complete' && d.body &&
               (d.querySelector(cfg.readySelector || '#btnLuuDong') || d.querySelector('#txtLYDOVAOVIEN')) ? d : null;
      }, CONFIG.timeout * 2, 'nội dung popup (iframe) tải xong');
      log('  iframe đã tải: ' + (popup.getAttribute('src') || '(không có src)'));
      log('  nội dung: ' + (scope !== prevDoc ? 'MỚI (bệnh nhân hiện tại)' : 'cùng trang lần trước (đã chờ đủ 8 giây)'));
      await sleep(500);
      log('  popup có ' + scope.querySelectorAll('input,textarea,select').length + ' ô nhập');
    }
    await sleep(CONFIG.stepDelay);

    for (let i = 0; i < (cfg.steps || []).length; i++) {
      if (stopFlag) throw new Error('Đã dừng');
      const s = cfg.steps[i];
      log(`  bước ${i + 1}/${cfg.steps.length}: ${s.type} ${s.selector || s.text || ''}`);
      await runStep(s, scope);
      await sleep(CONFIG.stepDelay);
    }

    await sleep(700);
    for (const s of cfg.steps || []) {
      if (s.type !== 'input' || !s.selector) continue;
      const el = qs(s.selector, scope);
      if (!el) continue;
      const eff = effective(s);
      if (!eff.forced && String(eff.value) === '') continue;
      if (!eff.forced && s.overwrite !== true && String(el.value || '').trim() !== '') continue;
      if (el.value !== String(eff.value)) {
        log('  ⚠ ' + s.selector + ' bị đổi thành "' + el.value + '", điền lại');
        setValue(el, eff.value);
        if (s.mark) el.style.outline = '2px solid #ff9800';
      }
    }
    log('  kiểm tra lại xong');
    clearPanelInputs();

    for (const s of cfg.afterSteps || []) {
      if (stopFlag) throw new Error('Đã dừng');
      if (s.disabled) { log('  (đang tắt) bỏ qua bước ' + s.type + ' ' + (s.selector || '')); continue; }
      log('  ' + (s.label ? '[' + s.label + '] ' : 'tiếp theo: ') + s.type + ' ' + (s.selector || s.text || ''));
      const before = s.discover ? snapPopups() : null;
      await runStep(s, scope);
      if (before) {
        let fresh = [];
        const t0 = Date.now(), wait = s.discoverWait || 4000;
        if (wait > 4000) log('  🔎 chờ popup mới (tối đa ' + Math.round(wait / 1000) + ' giây)…');
        while (Date.now() - t0 < wait) {
          if (stopFlag) throw new Error('Đã dừng');
          await sleep(500);
          fresh = [...snapPopups()].filter((n) => !before.has(n));
          if (fresh.length && Date.now() - t0 >= 1500) break;
        }
        if (fresh.length) {
          log('  🔎 POPUP MỚI (' + fresh.length + ' phần tử):');
          fresh.forEach((n) => log('     • ' + descPopup(n)));
          const ifr = fresh.filter((n) => n.tagName === 'IFRAME').pop();
          if (ifr) lastDiscovered = ifr;
          if (s.discoverDump) for (const n of fresh) await dumpPopup(n);
        } else {
          log('  🔎 không thấy popup mới sau ' + Math.round(wait / 1000) + ' giây (kiểm tra có hộp thoại cảnh báo không)');
        }
      }
      if (s.expectActive) {
        try {
          await waitUntil(() => {
            const t = scope.querySelector(s.expectActive);
            return t && t.classList.contains('active');
          }, 1500, 'thẻ chuyển sang active');
          log('  ✔ đã sang thẻ ' + s.expectActive);
        } catch (_) {
          log('  ⚠ chưa thấy ' + s.expectActive + ' có class active (trang có thể dùng class khác, kiểm tra bằng mắt)');
        }
      }
      await sleep(CONFIG.stepDelay);
    }

    if (cfg.sign) {
      await signAndClose(scope);
    } else if (cfg.finalClick) {
      const b = await waitUntil(() => qs(cfg.finalClick, scope), CONFIG.timeout, cfg.finalClick);
      log('Bấm ' + cfg.finalClick);
      clickEl(b);
    } else if (cfg.closeText) {
      clickEl(await waitUntil(() => byText(cfg.closeText), CONFIG.timeout, cfg.closeText));
    }

    if (!cfg.noWaitClose) await waitUntil(() => !findPopup(cfg), 8000, 'đóng popup')
      .catch(() => log('  (popup chưa đóng hẳn, bỏ qua)'));
    log('✔ Xong ' + cfg.id);
    for (const st of cfg.endSteps || []) {
      if (stopFlag) throw new Error('Đã dừng');
      if (st.disabled) { log('  (đang tắt) bỏ qua bước ' + (st.label || st.type)); continue; }
      log('  ' + (st.label ? '[' + st.label + '] ' : 'cuối: ') + st.type + ' ' + (st.selector || st.text || ''));
      await runStep(st, document);
      await sleep(CONFIG.stepDelay);
    }
  }

  let confirmTimer = null;
  const THIEU_THUOC = /không (còn )?đủ|khong (con )?du|hết tồn|het ton|hết thuốc|het thuoc|vượt quá tồn|vuot qua ton/;
  let thieuThuoc = { text: '', at: 0 };
  function startAutoConfirm() {
    if (!CONFIG.autoConfirmAll || confirmTimer) return;
    let blockedShown = '', thieuShown = '';
    confirmTimer = setInterval(() => {
      const b = visibleConfirm();
      if (!b) { blockedShown = ''; thieuShown = ''; return; }
      const txt = alertText();
      if (THIEU_THUOC.test(txt)) {
        if (thieuShown !== txt) {
          thieuShown = txt;
          thieuThuoc = { text: txt, at: Date.now() };
          log('⚠ Thuốc không đủ trong kho: "' + txt + '" → KHÔNG tự bấm OK. Bạn bấm OK, sửa đơn (đổi thuốc / số lượng) rồi bấm F9 / Ctrl để chạy tiếp');
          if (running && !userPause && !paused) { userPause = true; pauseKey = 'Ctrl'; setState('pause'); }
        }
        return;
      }
      if ((CONFIG.confirmBlock || []).some((x) => txt.includes(norm(x)))) {
        if (blockedShown !== txt) {
          blockedShown = txt;
          log('⚠ KHÔNG tự bấm OK: "' + txt + '" → bạn tự chọn OK hoặc Huỷ');
        }
        return;
      }
      lastAutoConfirmAt = Date.now();
      lastAlert = { text: txt, at: Date.now() };
      log('Tự bấm ' + CONFIG.confirmSelector + (txt ? ': "' + txt + '"' : ''));
      clickEl(b);
    }, 150);
  }
  function stopAutoConfirm() { clearInterval(confirmTimer); confirmTimer = null; }

  function lastVisibleIframe(excludes) {
    let last = null;
    for (const d of allDocs()) {
      d.querySelectorAll('iframe').forEach((f) => {
        const src = f.getAttribute('src') || '';
        if (visible(f) && !(excludes || []).some((x) => src.includes(x))) last = f;
      });
    }
    return last;
  }

  function qsVisible(selector) {
    for (const d of allDocs()) {
      for (const n of d.querySelectorAll(selector)) if (visible(n)) return n;
    }
    return null;
  }

  async function dumpPopup(n) {
    let d = n;
    if (n.tagName === 'IFRAME') {
      try {
        d = await waitUntil(() => {
          const x = n.contentDocument;
          return x && x.readyState === 'complete' && x.body && x.body.querySelector('input, button, select, textarea, table, a') ? x : null;
        }, 8000, 'nội dung popup');
      } catch (e) {
        if (stopFlag) throw e;
        log('     (không đọc được nội dung ' + descPopup(n).slice(0, 60) + ')');
        return;
      }
    }
    const title = d.querySelector && d.querySelector('.ui-dialog-title, .modal-title, h1, h2, h3, legend');
    const rows = [...d.querySelectorAll('input[id], select[id], textarea[id], button[id], a[id], table[id], li[id]')]
      .filter((e) => e.type !== 'hidden')
      .map((e) => e.id + ' <' + e.tagName.toLowerCase() + (e.type ? ':' + e.type : '') + '>' + (visible(e) ? '' : ' (ẩn)') +
        (/^(BUTTON|A|LI)$/.test(e.tagName) || e.type === 'button' ? ' "' + norm(e.value || e.textContent).slice(0, 25) + '"' : ''));
    log('  [dò ID] ' + (n.id || n.tagName.toLowerCase()) + (title ? ' – "' + norm(title.textContent).slice(0, 40) + '"' : '') +
        ': ' + rows.length + ' phần tử');
    rows.slice(0, 100).forEach((r) => log('     ' + r));
  }

  function snapPopups() {
    const s = new Set();
    for (const d of allDocs()) {
      d.querySelectorAll('iframe, [id^="dlg"], .ui-dialog, [role="dialog"], .modal').forEach((n) => { if (visible(n)) s.add(n); });
    }
    return s;
  }
  function descPopup(n) {
    const title = n.querySelector && n.querySelector('.ui-dialog-title, .modal-title');
    const cls = typeof n.className === 'string' ? n.className.trim().split(/\s+/).slice(0, 2).join('.') : '';
    return n.tagName.toLowerCase() + (n.id ? '#' + n.id : '') + (cls ? '.' + cls : '') +
      (n.getAttribute('aria-describedby') ? ' mô tả→#' + n.getAttribute('aria-describedby') : '') +
      (n.tagName === 'IFRAME' ? ' src=' + (n.getAttribute('src') || '') : '') +
      (title ? ' tiêu đề="' + norm(title.textContent) + '"' : '');
  }

  function diagnose() {
    try {
      const seen = [];
      for (const d of allDocs()) {
        d.querySelectorAll('[id^="dlg"], .ui-dialog, #alertify').forEach((n) => {
          if (visible(n)) seen.push(n.id || String(n.className).slice(0, 30));
        });
      }
      log('  [chẩn đoán] hộp thoại đang hiện: ' + (seen.length ? seen.join(', ') : 'không có'));
      const ps = findPopups(CONFIG.popups[0]);
      log('  [chẩn đoán] phần tử popup khớp: ' + ps.length + ' (đang hiện: ' + ps.filter(visible).length + ')');
      const row = qs('tr.ui-state-highlight, tr[aria-selected="true"], .jqgrow.ui-state-highlight');
      log('  [chẩn đoán] dòng bệnh nhân đang chọn: ' + (row ? 'có' : 'KHÔNG thấy'));
    } catch (_) { }
  }

  let RUN_BN = null, RUN_VK = false;
  const B0_TAB_DANG = '#tabDSKham', B0_TAB_CHO = '#tabChoKham', B0_GRID = 'grdDSBenhNhan';
  const b0vn = (x) => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toUpperCase();
  function b0Grid() {
    let any = null;
    for (const d of allDocs()) { const g = d.getElementById(B0_GRID); if (g) { if (visible(g)) return g; any = any || g; } }
    return any;
  }
  function b0Load() { for (const d of allDocs()) { const x = d.getElementById('load_' + B0_GRID); if (x) return x; } return null; }
  function b0Cell(tr, n) { const td = tr.querySelector('td[aria-describedby$="_' + n + '"]'); return td ? (td.getAttribute('title') || td.textContent || '').trim() : ''; }
  function b0Row(bn) {
    const g = b0Grid(); if (!g) return null;
    return [...g.querySelectorAll('tr.jqgrow')].find((tr) =>
      (bn.khamBenhId && b0Cell(tr, 'KHAMBENHID') === bn.khamBenhId) ||
      (bn.tiepNhanId && b0Cell(tr, 'TIEPNHANID') === bn.tiepNhanId) ||
      (!bn.khamBenhId && !bn.tiepNhanId && bn.maBN && (b0Cell(tr, 'MABENHNHAN') === bn.maBN || b0Cell(tr, 'MABN') === bn.maBN))) ||
      (bn.maBN ? [...g.querySelectorAll('tr.jqgrow')].find((tr) => b0Cell(tr, 'MABENHNHAN') === bn.maBN || b0Cell(tr, 'MABN') === bn.maBN) : null) || null;
  }
  function b0Chon(tr) {
    const td = [...tr.querySelectorAll('td')].find((c) => visible(c) && (c.textContent || '').trim() && !c.querySelector('input')) || tr.querySelector('td');
    if (td) clickEl(td);
    try {
      const w = tr.ownerDocument.defaultView, $ = w.jQuery || w.$, g = tr.closest('table');
      if ($ && g && tr.id && tr.getAttribute('aria-selected') !== 'true') $(g).jqGrid('setSelection', tr.id, true);
    } catch (_) { }
    return td;
  }
  async function b0Tab(sel, ten) {
    const g0 = b0Grid(), first = g0 && g0.querySelector('tr.jqgrow');
    let tab;
    try { tab = await waitUntil(() => qsVisible(sel) || qs(sel), 5000, 'thẻ ' + ten); }
    catch (e) { if (stopFlag) throw e; throw new Error('B0: không thấy thẻ "' + ten + '" (' + sel + ') trên trang'); }
    log('  B0: bấm thẻ ' + ten);
    clickEl(tab);
    const t0 = Date.now();
    await waitUntil(() => { const ld = b0Load(); return !(ld && visible(ld)) && ((first && !first.isConnected) || Date.now() - t0 > 2500); }, 15000, 'lưới tải lại');
    await sleep(300);
  }
  async function runVaoKham(bn) {
    log('[B0] Vào khám (thẻ Đang khám): ' + (bn.hoTen || bn.maBN || ''));
    const thDS = qsVisible('#tabHanhChinhTab') || qs('#tabHanhChinhTab');
    if (thDS) { log('  B0: bấm thẻ Danh sách bệnh nhân'); clickEl(thDS.matches('a') ? thDS : (thDS.querySelector('a') || thDS)); await sleep(600); }
    else log('  ⚠ B0: không thấy thẻ "Danh sách bệnh nhân" (#tabHanhChinhTab)');
    try { await b0Tab('#tabDSTatCa', 'Tất cả'); } catch (e) { if (stopFlag) throw e; log('  ⚠ ' + e.message); }
    await b0Tab(B0_TAB_DANG, 'Đang khám');
    let tr = b0Row(bn);
    if (!tr) { try { tr = await waitUntil(() => b0Row(bn), 2500, 'BN ở thẻ Đang khám'); } catch (e) { if (stopFlag) throw e; } }
    if (!tr) {
      log('  B0: BN chưa có ở thẻ Đang khám → tìm ở thẻ Chờ khám');
      await b0Tab(B0_TAB_CHO, 'Chờ khám');
      try { tr = await waitUntil(() => b0Row(bn), 5000, 'BN ở thẻ Chờ khám'); }
      catch (e) { if (stopFlag) throw e; throw new Error('B0: không thấy BN ở thẻ Đang khám và Chờ khám (BN đã kết thúc khám?) → dừng'); }
      const td = b0Chon(tr);
      await sleep(400);
      const t = td || tr, w = t.ownerDocument.defaultView;
      t.dispatchEvent(new w.MouseEvent('dblclick', { bubbles: true, cancelable: true, detail: 2, view: w }));
      log('  B0: đã nhấp đúp BN ở Chờ khám (vào khám)');
      await sleep(1500);
      await b0Tab(B0_TAB_DANG, 'Đang khám');
      try { tr = await waitUntil(() => b0Row(bn), 15000, 'BN ở thẻ Đang khám'); }
      catch (e) { if (stopFlag) throw e; throw new Error('B0: sau 15 giây chưa thấy BN ở thẻ Đang khám → dừng'); }
    }
    b0Chon(tr);
    await sleep(600);
    log('  ✔ B0: đã chọn BN ở thẻ Đang khám');
    try { HAD.emit('vaoKham', bn); } catch (_) {}
  }

  async function runSmart(p) {
    if (running) return;
    running = true; stopFlag = false; cancelFlag = false;
    let hadError = false;
    setState('run');
    holdPrint = true; heldPrints.length = 0;
    startAutoConfirm();
    const runList = async (list) => {
      for (const st of list) {
        if (stopFlag) throw new Error('Đã dừng');
        log('  [' + (st.label || st.type) + '] ' + st.type + ' ' + (st.selector || ''));
        await runStep(st, null);
        await sleep(CONFIG.stepDelay);
      }
    };
    try {
      if (p.home) { log('  chạy từ trang chủ'); await runList(p.home); }
      else if (findPopup(PHIEU_KB)) { log('  Phiếu Khám Bệnh đang mở → chạy từ B15'); await runList(p.smart.kb); }
      else if (findPopup(KHAM_POPUP)) { log('  popup Khám đang mở → chạy từ B2'); await runList(p.smart.b2.concat(p.smart.kb)); }
      else {
        log('  chưa mở popup Khám → chạy từ B1');
        if (RUN_VK && RUN_BN) await runVaoKham(RUN_BN);
        await runPopup(p.popups[0]);
      }
      log(stopFlag ? '■ Đã dừng.' : '=== Hoàn tất ===');
    } catch (e) {
      hadError = true; if (!cancelFlag) { log('✖ ' + e.message); diagnose(); }
    } finally {
      running = false; stopAutoConfirm();
      userPause = false; if (blobBlockOn()) { setBlobBlock(false); log('🚫 TẮT chặn tab onehealth2 (nhiệm vụ kết thúc)'); }
      setState(cancelFlag ? 'idle' : stopFlag || hadError ? 'err' : 'ok');
      if (cancelFlag) { log('■ Đã huỷ bỏ. Bấm lại nhiệm vụ này = chạy lại từ đầu (khoá chéo vẫn tính từ lần bấm đầu).'); heldPrints.length = 0; paused = false; userPause = false; }
      holdPrint = false;
    }
  }

  async function runAll() {
    if (running) return;
    const bad = validatePanel();
    if (bad) { log('✖ ' + bad + ' → chưa chạy'); setState('err'); menu.style.display = 'block'; placeMenu(); return; }
    running = true; stopFlag = false; cancelFlag = false;
    let hadError = false;
    setState('run');
    holdPrint = true; heldPrints.length = 0;
    startAutoConfirm();
    try {
      if (RUN_VK && RUN_BN) {
        if (findPopup(KHAM_POPUP) || findPopup(PHIEU_KB)) log('  B0: popup khám đang mở → bỏ qua B0');
        else {
          try { await runVaoKham(RUN_BN); }
          catch (e) { hadError = true; stopFlag = true; if (!cancelFlag) log('✖ ' + e.message); }
        }
      }
      for (const cfg of CONFIG.popups) {
        if (stopFlag) break;
        try { await runPopup(cfg); }
        catch (e) { hadError = true; if (!cancelFlag) { log('✖ ' + cfg.id + ': ' + e.message); diagnose(); } if (stopFlag) break; }
        await sleep(CONFIG.popupDelay);
      }
      log(stopFlag ? '■ Đã dừng.' : '=== Hoàn tất ===');
    } finally {
      running = false; stopAutoConfirm();
      userPause = false; if (blobBlockOn()) { setBlobBlock(false); log('🚫 TẮT chặn tab onehealth2 (nhiệm vụ kết thúc / lỗi / dừng)'); }
      setState(cancelFlag ? 'idle' : stopFlag || hadError ? 'err' : 'ok');
      if (cancelFlag) { log('■ Đã huỷ bỏ. Bấm lại nhiệm vụ này = chạy lại từ đầu (khoá chéo vẫn tính từ lần bấm đầu).'); heldPrints.length = 0; paused = false; userPause = false; }
      holdPrint = false;
      if (heldPrints.length) {
        log('🖨 còn ' + heldPrints.length + ' phiếu chưa in (B14 không chạy) → in luôn');
        while (heldPrints.length) enqueuePrint(heldPrints.shift());
      }
    }
  }

  let cancelFlag = false;
  function cancelRun() {
    if (!running) { setState('idle'); log('⏹ Không có lượt nào đang chạy'); return; }
    cancelFlag = true; stopFlag = true;
    heldPrints.length = 0;
    log('⏹ Huỷ bỏ – đang dừng…');
  }
  panel.querySelector('#hisad-e-stop').onclick = cancelRun;
  panel.querySelector('#hisad-e-copy').onclick = () => {
    const txt = logLines.join('\n');
    const done = () => log('(đã copy log vào clipboard)');
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, () => prompt('Copy log:', txt));
    else prompt('Copy log:', txt);
  };

  const printOn = () => !!CONFIG.print.enabled && !!GM_getValue('autoprint_v1', true);
  function syncPrintAttr() {
    document.documentElement.setAttribute(ATTR.print, printOn() ? '1' : '0');
    document.documentElement.setAttribute(ATTR.hosts, CONFIG.print.hosts.join(','));
  }
  syncPrintAttr();
  function blobBlockAllowed() { return !!GM_getValue('blobblock_v1', true); }
  function blobBlockOn() { return document.documentElement.getAttribute(ATTR.blob) === '1'; }
  function setBlobBlock(on) { document.documentElement.setAttribute(ATTR.blob, on ? '1' : '0'); }
  setBlobBlock(false);

  function pageHook(NS) {
    var FLAG = '__' + NS + 'PageHooked';
    if (window[FLAG]) return;
    window[FLAG] = true;
    var topDoc;
    try { topDoc = window.top.document; } catch (e) { return; }
    var isTop = window === window.top;
    var fidPrefix = Math.random().toString(36).slice(2) + '-';
    var forms = {}, seq = 0;
    var cfg = function () {
      var d = topDoc.documentElement;
      return { on: d.getAttribute('data-' + NS + '-print') === '1', hosts: (d.getAttribute('data-' + NS + '-hosts') || '').split(',') };
    };
    var abs = function (u) { try { return new URL(String(u), location.href).href; } catch (e) { return ''; } };
    var host = function (u) { try { return new URL(u).hostname; } catch (e) { return ''; } };
    var printable = function (a) { var c = cfg(); return !!a && c.on && c.hosts.indexOf(host(a)) >= 0; };
    var send = function (o) { topDoc.dispatchEvent(new CustomEvent(NS + '-print', { detail: JSON.stringify(o) })); };
    var origOpen = window.open;
    var blobOn = function () { return topDoc.documentElement.getAttribute('data-' + NS + '-blobblock') === '1'; };
    var isBlob = function (u) { return /^blob:/i.test(String(u || '')); };
    var isOH = function (u) { return /^https?:\/\/onehealth2\.vncare\.vn\/api\/dreport-his\//i.test(String(u || '')); };
    var blocked = function (u) { return isOH(u) && blobOn(); };
    var tellBlock = function (how) { send({ log: '🚫 chặn tab onehealth2 khi ký CA (' + how + ')' }); };
    try {
      var diagOn = function () { return topDoc.documentElement.getAttribute('data-' + NS + '-diag') === '1'; };
      var khung = function () { var m = /func=([^&]+)/.exec(location.href); return m ? decodeURIComponent(m[1]).split('/').pop() : (isTop ? 'trang chính' : location.pathname.split('/').pop()); };
      var ngan = function (x, n) { x = String(x == null ? '' : x).replace(/\s+/g, ' '); return x.length > n ? x.slice(0, n) + '…' : x; };
      window.addEventListener('error', function (e) {
        if (!diagOn()) return;
        send({ log: '  🐞 LỖI JS HIS [' + khung() + ']: ' + ngan(e.message || (e.target && e.target.src ? 'không tải được ' + e.target.src : '?'), 220) + (e.filename ? ' @ ' + String(e.filename).split('/').pop().split('?')[0] + ':' + e.lineno : '') });
      }, true);
      window.addEventListener('unhandledrejection', function (e) {
        if (!diagOn()) return;
        var r = e.reason; send({ log: '  🐞 LỖI (promise) HIS [' + khung() + ']: ' + ngan(r && (r.stack || r.message) || r, 220) });
      });
      var cErr = console.error;
      console.error = function () {
        try { if (diagOn()) send({ log: '  🐞 console.error [' + khung() + ']: ' + ngan([].slice.call(arguments).map(function (a) { return a && a.message ? a.message : typeof a === 'object' ? JSON.stringify(a) : String(a); }).join(' '), 220) }); } catch (_) {}
        return cErr.apply(this, arguments);
      };
      var tenLenh = function (u, b) {
        var t = ''; try { t = decodeURIComponent(String(u || '')) + ' ' + decodeURIComponent(String(typeof b === 'string' ? b : '')); } catch (_) { t = String(u || '') + ' ' + String(b || ''); }
        var f = /"func"\s*:\s*"([^"]+)"/.exec(t), p = /"params"\s*:\s*\[\s*"([^"]+)"/.exec(t);
        return (f ? f[1] : String(u || '').split('?')[0].split('/').pop()) + (p ? ' ' + p[1] : '');
      };
      var XO = XMLHttpRequest.prototype.open, XS = XMLHttpRequest.prototype.send;
      XMLHttpRequest.prototype.open = function (m, u) { this.__hadU = u; this.__hadM = m; return XO.apply(this, arguments); };
      XMLHttpRequest.prototype.send = function (b) {
        if (diagOn()) {
          var x = this, ten = tenLenh(x.__hadU, b), t0 = Date.now();
          send({ log: '  📡 [' + khung() + '] gửi ' + (x.__hadM || '') + ' ' + ten });
          x.addEventListener('loadend', function () {
            var tl = ''; try { tl = ngan(x.responseText, 140); } catch (_) {}
            send({ log: '  📡 [' + khung() + '] ' + ten + ' → ' + (x.status || 'KHÔNG trả lời / bị huỷ') + ' sau ' + ((Date.now() - t0) / 1000).toFixed(1) + 's' + (tl ? ': ' + tl : '') });
          });
        }
        return XS.apply(this, arguments);
      };
    } catch (_) {}
    function deadWin() {
      var noop = function () {};
      var loc = { assign: noop, replace: noop, reload: noop, toString: function () { return ''; } };
      Object.defineProperty(loc, 'href', { get: function () { return ''; }, set: noop });
      var w = { closed: false, opener: window, focus: noop, blur: noop, close: function () { w.closed = true; }, postMessage: noop, print: noop,
                addEventListener: noop, removeEventListener: noop,
                document: { open: noop, write: noop, writeln: noop, close: noop, body: null } };
      Object.defineProperty(w, 'location', { get: function () { return loc; }, set: noop });
      return w;
    }

    function stub(name, feat) {
      var real = null;
      var getReal = function (u) { if (!real) real = origOpen.call(window, u || '', name || '_blank', feat); return real; };
      var go = function (u) {
        var a = abs(u);
        if (blocked(a)) { tellBlock('mở tab trống rồi gán địa chỉ'); if (real) { try { real.close(); } catch (e) {} } return; }
        if (printable(a)) send({ url: a, log: 'window.open(\'\') rồi gán địa chỉ → ' + host(a) });
        else if (real) real.location.href = a; else getReal(a);
      };
      var loc = { assign: go, replace: go, toString: function () { return ''; } };
      Object.defineProperty(loc, 'href', { get: function () { return ''; }, set: go });
      var w = {
        closed: false, opener: window,
        focus: function () { if (real) real.focus(); }, blur: function () {},
        close: function () { if (real) real.close(); }, postMessage: function () {},
        print: function () { if (real) real.print(); },
        document: {
          open: function () { return getReal().document.open(); },
          write: function (s) { getReal().document.write(s); },
          writeln: function (s) { getReal().document.writeln(s); },
          close: function () { if (real) real.document.close(); },
        },
      };
      Object.defineProperty(w, 'location', { get: function () { return loc; }, set: go });
      return w;
    }

    window.open = function (url, name, feat) {
      var a = url ? abs(url) : '';
      if (blocked(a)) { tellBlock('window.open'); return deadWin(); }
      send({ log: 'window.open → ' + (a ? (isBlob(a) ? 'blob:' : host(a)) : '(trống)') });
      if (printable(a)) { send({ url: a }); return stub(name, feat); }
      if (!a && (cfg().on || blobOn())) return stub(name, feat);
      return origOpen.apply(window, arguments);
    };

    var origAClick = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () {
      var a = abs(this.getAttribute('href'));
      if (blocked(a) && (this.target === '_blank' || !this.hasAttribute('download'))) { tellBlock('liên kết'); return; }
      return origAClick.apply(this, arguments);
    };

    document.addEventListener('click', function (e) {
      var el = e.target && e.target.closest ? e.target.closest('a[href]') : null;
      if (!el) return;
      var a = abs(el.getAttribute('href'));
      if (blocked(a) && (el.target === '_blank' || !el.hasAttribute('download'))) {
        e.preventDefault(); e.stopPropagation(); tellBlock('liên kết'); return;
      }
      if (printable(a) && (el.target === '_blank' || /\.pdf/i.test(a))) {
        e.preventDefault(); e.stopPropagation();
        send({ url: a, log: 'chặn liên kết mở tab PDF' });
      }
    }, true);

    function formReq(f) {
      var t = (f.getAttribute('target') || '').trim();
      if (!t || /^_(self|parent|top)$/i.test(t)) return null;
      if (t !== '_blank' && document.querySelector('iframe[name="' + t + '"], frame[name="' + t + '"]')) return null;
      var a = abs(f.getAttribute('action') || location.href);
      if (!printable(a)) return null;
      var params = new URLSearchParams();
      new FormData(f).forEach(function (v, k) { if (typeof v === 'string') params.append(k, v); });
      var fid = fidPrefix + (++seq);
      forms[fid] = f;
      if ((f.getAttribute('method') || 'get').toLowerCase() === 'post') return { url: a, method: 'POST', body: params.toString(), fid: fid };
      var u = new URL(a);
      params.forEach(function (v, k) { u.searchParams.append(k, v); });
      return { url: u.href, fid: fid };
    }
    var formBlocked = function (f) {
      var t = (f.getAttribute('target') || '').trim();
      if (!t || /^_(self|parent|top)$/i.test(t)) return false;
      if (t !== '_blank' && document.querySelector('iframe[name="' + t + '"], frame[name="' + t + '"]')) return false;
      return blocked(abs(f.getAttribute('action') || location.href));
    };
    var origSubmit = HTMLFormElement.prototype.submit;
    HTMLFormElement.prototype.submit = function () {
      if (formBlocked(this)) { tellBlock('form'); return; }
      var r = formReq(this);
      if (r) { r.log = 'chặn form mở tab → ' + host(r.url); send(r); return; }
      return origSubmit.apply(this, arguments);
    };
    document.addEventListener('submit', function (e) {
      if (formBlocked(e.target)) { e.preventDefault(); e.stopPropagation(); tellBlock('form'); return; }
      var r = formReq(e.target);
      if (r) { e.preventDefault(); r.log = 'chặn form mở tab → ' + host(r.url); send(r); }
    }, true);

    topDoc.addEventListener(NS + '-fallback', function (e) {
      var o; try { o = JSON.parse(e.detail); } catch (x) { return; }
      if (o.fid) {
        var f = forms[o.fid];
        if (f) { delete forms[o.fid]; origSubmit.call(f); }
      } else if (isTop && o.url) {
        origOpen.call(window, o.url, '_blank');
      }
    });
    document.documentElement.setAttribute('data-' + NS + '-ok', '1');
  }
  const PAGE_HOOK = '(' + pageHook.toString() + ')(' + JSON.stringify(SCRIPT_NS) + ');';

  function injectHook(doc) {
    try {
      const root = doc.documentElement;
      if (!root || root.hasAttribute(ATTR.hooked)) return;
      root.setAttribute(ATTR.hooked, '1');
      const s = doc.createElement('script');
      s.textContent = PAGE_HOOK;
      (doc.head || root).appendChild(s);
      s.remove();
    } catch (_) { }
  }
  const scanFrames = () => allDocs().forEach(injectHook);
  scanFrames();
  setInterval(scanFrames, 300);
  document.addEventListener('load', (e) => {
    if (e.target && /^i?frame$/i.test(e.target.tagName)) { try { injectHook(e.target.contentDocument); } catch (_) {} }
  }, true);

  let holdPrint = false;
  const heldPrints = [];
  let hookWarned = false;
  document.addEventListener(EVT.print, (e) => {
    let o; try { o = JSON.parse(e.detail); } catch (_) { return; }
    if (o.log) log(o.log);
    if (!o.url) return;
    if (holdPrint) { heldPrints.push(o); log('🖨 đã bắt phiếu in → giữ lại, B14 sẽ in'); }
    else enqueuePrint(o);
  });
  function checkHooks(report) {
    const docs = allDocs().filter((d) => d.documentElement && d.documentElement.hasAttribute(ATTR.hooked));
    const bad = docs.filter((d) => !d.documentElement.hasAttribute(ATTR.ok));
    if (report) log('🖨 móc in: ' + (docs.length - bad.length) + '/' + docs.length + ' khung OK');
    return bad.length;
  }
  setTimeout(() => {
    if (checkHooks(false) && !hookWarned) {
      hookWarned = true;
      log('⚠ có khung chưa chèn được đoạn móc in (trang chặn script chèn) → tự in có thể không chạy ở khung đó');
    }
  }, 3000);

  function fetchBlob(req) {
    return new Promise((resolve, reject) => {
      GM_xmlhttpRequest({
        method: req.method || 'GET', url: req.url, responseType: 'blob', timeout: 30000,
        data: req.body,
        headers: req.body ? { 'Content-Type': 'application/x-www-form-urlencoded' } : undefined,
        onload: (r) => (r.status >= 200 && r.status < 300 ? resolve(r.response) : reject(new Error('HTTP ' + r.status))),
        onerror: () => reject(new Error('lỗi mạng khi tải PDF')),
        ontimeout: () => reject(new Error('hết thời gian tải PDF')),
      });
    });
  }

  function printBlobUrl(burl) {
    return new Promise((resolve) => {
      const f = document.createElement('iframe');
      f.style.cssText = 'position:fixed;right:0;bottom:0;width:4px;height:4px;opacity:0;border:0;pointer-events:none';
      let done = false;
      const go = () => {
        if (done) return; done = true;
        try { f.contentWindow.focus(); f.contentWindow.print(); }
        catch (e) { log('✖ gọi in lỗi: ' + e.message); }
        resolve();
        setTimeout(() => { f.remove(); URL.revokeObjectURL(burl); }, 60000);
      };
      f.onload = () => setTimeout(go, 600);
      setTimeout(go, 5000);
      f.src = burl;
      document.body.appendChild(f);
    });
  }

  const printQueue = [], printedAt = new Map();
  let printBusy = false;
  function enqueuePrint(req) {
    const key = req.url + '|' + (req.body || '');
    const last = printedAt.get(key);
    if (last && Date.now() - last < 15000) { log('🖨 bỏ qua (vừa in file này)'); return; }
    printedAt.set(key, Date.now());
    printQueue.push(req);
    pumpPrint();
  }
  async function pumpPrint() {
    if (printBusy) return;
    printBusy = true;
    while (printQueue.length) {
      const req = printQueue.shift();
      try {
        log('🖨 tải PDF… ' + (req.method === 'POST' ? '(POST) ' : '') + req.url.slice(-20));
        const blob = await fetchBlob(req);
        const type = (blob.type || '').toLowerCase();
        if (!type.includes('pdf')) throw new Error('không phải PDF (' + (type || 'không rõ loại') + ')');
        const burl = URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }));
        log('🖨 mở hộp thoại in (' + Math.round(blob.size / 1024) + ' KB)');
        await printBlobUrl(burl);
      } catch (e) {
        log('✖ ' + e.message + ' → mở tab như bình thường');
        document.dispatchEvent(new CustomEvent(EVT.fallback, { detail: JSON.stringify({ url: req.url, fid: req.fid }) }));
      }
    }
    printBusy = false;
  }

  function xlockRec() { try { return JSON.parse(GM_getValue(XLOCK_KEY, '') || 'null'); } catch (_) { return null; } }
  function lockLeft(i) {
    if (!LOCK_NOS.has(i)) return 0;
    const r = xlockRec();
    if (!r || !LOCK_NOS.has(r.idx) || r.idx === i || typeof r.at !== 'number') return 0;
    const left = r.at + LOCK_MS - Date.now();
    return left > 0 && left <= LOCK_MS ? left : 0;
  }

  const FIELD_SEL = {
    '#txtCHANDOANBANDAU': 'chanDoanBanDau',
    '#txtKHAMBENH_MACH': 'mach', '#txtKHAMBENH_NHIETDO': 'nhietDo',
    '#txtKHAMBENH_HUYETAP_HIGH': 'haHigh', '#txtKHAMBENH_HUYETAP_LOW': 'haLow',
    '#txtKHAMBENH_NHIPTHO': 'nhipTho', '#txtKHAMBENH_SPO2': 'spo2',
    '#txtKHAMBENH_CANNANG': 'canNang', '#txtKHAMBENH_CHIEUCAO': 'chieuCao',
    '#txtKHAMBENH_TOANTHAN': 'khamToanThan', '#txtKHAMBENH_BOPHAN': 'khamBoPhan',
    '#txtLYDOVAOVIEN': 'lyDoVaoVien', '#txtQUATRINHBENHLY': 'quaTrinhBenhLy',
  };
  const TIENSU = [
    ['tienSuBanThan', '#txtTIENSUBANTHAN, #txtTIENSU_BANTHAN, #txtTIENSUBENHBANTHAN, #txtTIENSUBENH_BANTHAN', 'Tiền sử bản thân'],
    ['tienSuGiaDinh', '#txtTIENSUGIADINH, #txtTIENSU_GIADINH, #txtTIENSUBENHGIADINH, #txtTIENSUBENH_GIADINH', 'Tiền sử gia đình'],
  ];
  const KIEU = [
    { n: 1, ten: 'Khám → CLS → ký CA → in phiếu chỉ định (như Tuyến Giáp 3 chỉ số)' },
    { n: 2, ten: 'Khám → CLS → dừng kiểm tra giờ → ký CA; vòng 2 bệnh phụ → in chỉ định (như TG Full - Time)' },
    { n: 3, ten: 'Khám → CLS → ký CA; vòng 2 bệnh phụ → in chỉ định (như TG Full - Auto)' },
    { n: 4, ten: 'Khám → đơn thuốc mẫu 02 → ký → cấp toa, giờ kết thúc, Lưu (như COPD)' },
    { n: 14, ten: 'Khám → dừng để kê thuốc → ký → cấp toa, giờ kết thúc, Lưu (như Cấp Thuốc Tuyến Giáp)' },
    { n: 5, ten: 'Kết thúc khám – xử trí Khác, Lưu (như Kết Thúc Khám)' },
    { n: 6, ten: 'Cấp thuốc sau CLS – dừng để kê thuốc → ký → cấp toa, Lưu, đóng' },
    { n: 7, ten: 'Ký tờ điều trị (từ trang chủ)' },
    { n: 8, ten: 'Khám → CLS theo tick → ký CA, không khoá chéo (như CĐ Khám Sức Khỏe)' },
    { n: 9, ten: 'Khám → CLS → ký CA → in chỉ định; vòng 2 bệnh phụ (như Khám Bệnh Tổng Thể)' },
    { n: 10, ten: 'Khám → CLS → ký CA (như Viêm Phế quản, Tiền đình, Đau Bụng, SA Tuyến Giáp)' },
    { n: 15, ten: 'Khám → dừng ở Quá trình bệnh lý (không Lưu, không ký, popup để mở)' },
  ];
  const MO_KHAM = 'Mở popup Khám (bấm Khám bệnh, có hộp xác nhận thì bấm OK)';
  const KIEU_BUOC = {
    15: { tag: '⏸', b: [MO_KHAM + ' → điền chẩn đoán ban đầu, sinh hiệu, khám toàn thân / bộ phận, ICD bệnh chính, bệnh phụ (ô trống thì bỏ qua)',
      'Thẻ Hỏi bệnh: lý do vào viện, quá trình bệnh lý, tiền sử', 'DỪNG: không Lưu, không CLS, không ký – popup Khám để mở cho bạn làm tiếp',
      '(Muốn đi tiếp nhập viện / chuyển tuyến: bấm 1 nút ở bước Xử trí – popup đang mở đúng BN thì giữ nguyên phần bạn sửa tay)'] },
    1: { tag: '🔒 ⏱ ✍ 🖨', b: [MO_KHAM + ' → điền chẩn đoán ban đầu, sinh hiệu, khám toàn thân / bộ phận, ICD bệnh chính, bệnh phụ (B3)',
      'Thẻ Hỏi bệnh: lý do vào viện, quá trình bệnh lý, tiền sử', 'B8 Chỉ định DV → B9 tick CLS theo khung giữa',
      'B11 giờ chỉ định CLS = giờ HIS + 1 phút 15 giây', 'Bật chặn tab ký CA → B13 Lưu & Ký CA → chờ 3 giây → tắt chặn',
      'B15–B16 mở menu In → in phiếu chỉ định'] },
    2: { tag: '🔒 ⏱ ⏸ ✍ 🖨', b: [MO_KHAM + ' → điền chẩn đoán, sinh hiệu, khám, ICD (chưa nhập bệnh phụ)',
      'Hỏi bệnh → B8–B9 CLS → B11 giờ CLS + 1 phút 15 giây', '⏸ B11.1 tạm dừng để kiểm tra giờ chỉ định (Ctrl / F9 chạy tiếp)',
      'Bật chặn tab → B13 Lưu & Ký CA', 'Vòng 2: mở lại popup Khám → nhập bệnh phụ → Lưu & Đóng', 'Tắt chặn tab → B15–B16 in phiếu chỉ định'] },
    3: { tag: '🔒 ⏱ ✍ 🖨', b: [MO_KHAM + ' → điền chẩn đoán, sinh hiệu, khám, ICD (chưa nhập bệnh phụ)',
      'Hỏi bệnh → B8–B9 CLS → B11 giờ CLS + 1 phút 15 giây', 'Bật chặn tab → B13 Lưu & Ký CA',
      'Vòng 2: mở lại popup Khám → nhập bệnh phụ → Lưu & Đóng', 'Tắt chặn tab → B15–B16 in phiếu chỉ định'] },
    4: { tag: '⏱ ✍ 🖨', b: [MO_KHAM + ' → chẩn đoán, sinh hiệu, khám, ICD nhập chắc chắn (không được thì dừng ✖), bệnh phụ',
      'Hỏi bệnh → kiểm tra lại ICD (bị xoá thì nhập lại)', 'B8 Chỉ định thuốc → B9 Đơn thuốc mẫu → B10 nhấp đúp mẫu 02 → chờ popup đóng',
      'B11 giờ dùng thuốc = giờ trong ô + 3 phút', 'B13 Lưu & Ký CA đơn thuốc → B14 in đơn thuốc',
      'B15 Phiếu Khám Bệnh: PP điều trị "Cấp toa cho về", xử trí "1-Cấp toa cho về", lãnh đạo khoa / viện đầu tiên',
      'B16 giờ kết thúc = random giờ HIS + 6 → + 90 phút, trước 11:30 / 16:30 (sau 16:30: ⏸ chỉnh tay)',
      'B17 Lưu → chờ HIS báo lưu xong (không bấm OK, không đóng phiếu)'] },
    14: { tag: '⏱ ⏸ ✍ 🖨', b: [MO_KHAM + ' → chẩn đoán, sinh hiệu, khám, ICD, bệnh phụ → Hỏi bệnh',
      'B8 Chỉ định thuốc → B11 giờ dùng thuốc + 3 phút', '⏸ B11.1 tạm dừng để tự kê thuốc',
      'B13 Lưu & Ký CA → B14 in đơn', 'B15 cấp toa (như kiểu 4)', 'B16 giờ kết thúc random giờ HIS + 6 phút, trước 11:30 / 16:30',
      'B17 Lưu → bấm OK → B18 in phiếu khám → B19 đóng phiếu'] },
    5: { tag: '', b: ['Không điền nội dung khám. Tự chọn điểm bắt đầu: Phiếu Khám Bệnh đang mở → từ B15; popup Khám đang mở → từ B2; chưa mở gì → mở popup Khám',
      'B2 bấm Xử trí → mở Phiếu Khám Bệnh', 'B15: PP điều trị "Khác", xử trí "9-Khác", lãnh đạo khoa / viện',
      'B17 Lưu → chờ HIS báo lưu xong (không bấm OK)', 'Không chỉnh giờ kết thúc'] },
    6: { tag: '⏸ ✍ 🖨', b: ['Không điền nội dung khám. ' + MO_KHAM + ' → B8 Chỉ định thuốc',
      '⏸ B11 tạm dừng để kê thuốc và chỉnh ngày giờ dùng', 'B13 Lưu & Ký CA → B14 in đơn',
      'B15 cấp toa (như kiểu 4) → B17 Lưu → bấm OK → B18 in phiếu khám', 'B19 chờ 2 giây → bấm Đóng → chờ 2 giây → đóng phiếu', 'Không chỉnh giờ kết thúc'] },
    7: { tag: '✍', b: ['Chạy từ trang chủ, không cần chọn BN (không chạy B0)', 'Bấm Ký số (2 lần) → rê chuột mở menu → chọn mục Ký tờ điều trị',
      'B3 bấm Ký CA – chờ tối đa 5 phút; có ô mật khẩu / PIN thì tự nhập', 'B4 bấm OK → B5 đóng khung CA'] },
    8: { tag: '✍ · không khoá chéo – luôn chạy được', b: [MO_KHAM + ' → chẩn đoán ban đầu "Khám sức khỏe", HA để trống, cân nặng 55, ICD Z00.0',
      'Hỏi bệnh: lý do vào viện và quá trình bệnh lý "Khám sức khỏe"', 'B8 Chỉ định DV → B9 tick CLS theo khung giữa (chưa tick thì không chạy)',
      'B13 Lưu & Ký CA', 'Không chỉnh giờ CLS'] },
    9: { tag: '🔒 ⏱ ✍ 🖨', b: [MO_KHAM + ' → chẩn đoán, sinh hiệu, khám, ICD nhập chắc chắn',
      'Hỏi bệnh → kiểm tra lại ICD → B8–B9 CLS → B11 giờ CLS + 1 phút 15 giây',
      'Bật chặn tab → B13 Lưu & Ký CA → chờ 3 giây → tắt chặn → B15–B16 in phiếu chỉ định',
      'Vòng 2: mở lại popup Khám → bệnh phụ (mặc định 9 mã) → Lưu & Đóng'] },
    10: { tag: '🔒 ⏱ ✍', b: [MO_KHAM + ' → chẩn đoán, sinh hiệu, khám, ICD, bệnh phụ → Hỏi bệnh',
      'B8–B9 CLS → B11 giờ CLS + 1 phút 15 giây → B13 Lưu & Ký CA', 'Kết thúc tại đây, không in'] },
  };
  const cloneJ = (o) => JSON.parse(JSON.stringify(o));
  function stepLists(p) {
    const out = [];
    (p.popups || []).forEach((po) => ['steps', 'afterSteps', 'endSteps'].forEach((k) => { if (Array.isArray(po[k])) out.push([po, k]); }));
    if (p.smart) ['kb', 'b2'].forEach((k) => { if (Array.isArray(p.smart[k])) out.push([p.smart, k]); });
    if (Array.isArray(p.home)) out.push([p, 'home']);
    return out;
  }
  function kieuInfo(n) {
    const p = TPL[n];
    const info = { kham: false, cls: false, icd: false, icdBatBuoc: false, ha: false, bp: false, hoiBenh: false, mau: '', canQT: false };
    if (!p) return info;
    info.canQT = !!p.canQT;
    stepLists(p).forEach(([o, k]) => o[k].forEach((s) => {
      if (s.type === 'input' && FIELD_SEL[s.selector] && !s.in) info.kham = true;
      if (s.type === 'input' && /HUYETAP/.test(s.selector || '')) info.ha = true;
      if (s.type === 'input' && s.selector === '#txtQUATRINHBENHLY') info.hoiBenh = true;
      if (s.type === 'cls') info.cls = true;
      if (s.type === 'combo' && s.selector === '#txtMACHANDOANRAVIEN') { info.icd = true; if (s.required) info.icdBatBuoc = true; }
      if (s.type === 'comboMulti' && s.bp) info.bp = true;
      if (s.label === 'B10') { const m = /^#\\3(\d)\s/.exec(s.selector || ''); if (m) info.mau = 'M' + m[1]; }
    }));
    return info;
  }
  function tplData(n) {
    const d = {};
    const p = TPL[n];
    if (!p) return d;
    stepLists(p).forEach(([o, k]) => o[k].forEach((s) => {
      const f = s.type === 'input' && !s.in ? FIELD_SEL[s.selector] : '';
      if (f && !(f in d)) d[f] = String(s.value == null ? '' : s.value);
      if (s.type === 'combo' && s.selector === '#txtMACHANDOANRAVIEN' && !d.icdChinh) d.icdChinh = s.value;
      if (s.type === 'comboMulti' && s.bp && (s.values || []).length && !d.icdPhu) d.icdPhu = s.values.join(', ');
    }));
    return d;
  }
  function seeds() {
    const out = [];
    for (let n = 1; n <= 15; n++) {
      if (!TPL[n]) continue;
      out.push({ no: n, name: TPL[n].name, kieu: n >= 11 && n <= 13 ? 10 : n, data: tplData(n), cls: [] });
    }
    return out;
  }
  function buildProfile(line, f) {
    const base = TPL[line.kieu];
    if (!base) throw new Error('không có kiểu chạy số ' + line.kieu);
    const p = cloneJ(base);
    p.name = line.name || base.name;
    p.vaoKham = !p.home;
    const icd = String(f.icdChinh || '').trim().toUpperCase();
    const phu = String(f.icdPhu || '').split(/[,;\s]+/).map((s) => s.trim().toUpperCase()).filter(Boolean);
    stepLists(p).forEach(([o, k]) => {
      const out = [];
      o[k].forEach((s) => {
        if (s.type === 'input' && !s.in && FIELD_SEL[s.selector]) { s.value = String(f[FIELD_SEL[s.selector]] == null ? '' : f[FIELD_SEL[s.selector]]).trim(); delete s.panel; }
        if (s.type === 'combo' && s.selector === '#txtMACHANDOANRAVIEN') { if (!icd) return; s.value = icd; }
        if (s.type === 'comboMulti' && s.bp) { s.bp = false; s.values = phu; }
        out.push(s);
        if (s.type === 'input' && s.selector === '#txtQUATRINHBENHLY') {
          TIENSU.forEach(([key, sel, label]) => {
            const v = String(f[key] || '').trim();
            if (v) out.push({ type: 'input', label, selector: sel, value: v, overwrite: true, mark: true, optional: 3000 });
          });
        }
      });
      o[k] = out;
    });
    return p;
  }

  HAD.engine = {
    KIEU, KIEU_LOCK, KIEU_BUOC, CLS_LIST, CLS_COMMON, CLS_396K, clsGroup, TPL,
    kieuInfo, seeds, build: buildProfile, tplData, ICD_NAME,
    setLockNos(arr) { LOCK_NOS = new Set((arr || []).map(Number)); },
    isRunning: () => running,
    isPaused: () => paused || userPause,
    activeIdx: () => activeIdx,
    lockLeft,
    run(i, prof, cls) {
      if (paused || userPause) {
        if (i === activeIdx) { paused = false; userPause = false; log('  ▶ chạy tiếp (nút ▶)'); return 'resume'; }
        log('⚠ Đang tạm dừng ở "' + PANEL_LABEL + '" → bấm ▶ ở dòng đó, ' + CONFIG.resumeKey + ' hoặc bấm nhanh Ctrl để chạy tiếp');
        return 'paused-other';
      }
      if (running) { log('⚠ Đang chạy "' + PANEL_LABEL + '" – chờ xong hoặc bấm ⏹'); return 'busy'; }
      const left = lockLeft(i);
      if (left > 0) {
        const r = xlockRec();
        log('🔒 "' + prof.name + '" đang bị khoá chéo, còn ' + Math.ceil(left / 1000) + ' giây' + (r && PROFILES[r.idx] ? ' (vừa chạy "' + PROFILES[r.idx].name + '")' : ''));
        return 'lock';
      }
      if (LOCK_NOS.has(i)) {
        const r = xlockRec();
        const keep = r && r.idx === i && typeof r.at === 'number' && Date.now() - r.at < LOCK_MS && Date.now() >= r.at;
        if (keep) log('  (khoá chéo vẫn tính từ lần bấm đầu, còn ' + Math.ceil((r.at + LOCK_MS - Date.now()) / 1000) + ' giây)');
        else GM_setValue(XLOCK_KEY, JSON.stringify({ idx: i, at: Date.now() }));
      }
      PROFILES[i] = prof;
      RUN_CLS = (cls || []).slice();
      RUN_BN = prof.bn || null; RUN_VK = !!prof.vaoKham;
      activeIdx = i;
      PANEL_LABEL = prof.name;
      CONFIG.popups = prof.popups;
      CONFIG.print.enabled = false;
      syncPrintAttr();
      log('▶ Chạy: ' + prof.name);
      ((prof.smart || prof.home) ? runSmart(prof) : runAll()).finally(() => { CONFIG.print.enabled = false; syncPrintAttr(); });
      return 'run';
    },
    stop() { cancelRun(); },
    resume() { if (paused || userPause) { paused = false; userPause = false; log('  ▶ chạy tiếp'); } },
    onKeyDown, onKeyUp, onMouseKey,
    openMenu(anchor) {
      if (menu.style.display !== 'none') { menu.style.display = 'none'; return; }
      menuIdx = -1; renderBp(-1); renderCls(-1);
      menu.style.display = 'block';
      const r = anchor ? anchor.getBoundingClientRect() : { left: 20, top: 20, bottom: 20 };
      const h = menu.offsetHeight || 180, w = menu.offsetWidth || 300;
      const top = r.bottom + 4 + h > window.innerHeight ? Math.max(0, r.top - 4 - h) : r.bottom + 4;
      menu.style.left = Math.max(0, Math.min(r.left - w + 40, window.innerWidth - w)) + 'px';
      menu.style.top = top + 'px';
    },
    logText: () => logLines.join('\n'),
  };
  try { unsafeWindow.HISAD_ENGINE = { PROFILES, TPL, CONFIG, checkHooks: () => checkHooks(true) }; } catch (_) {}
  log('Bộ máy nhiệm vụ sẵn sàng.');
})();

  } catch (e) { console.error('[KHOA KHÁM BỆNH LẠNG GIANG] MODULE B – BỘ MÁY DÒNG VIỆC (P105) lỗi:', e); }

  try {
(function () {
  'use strict';
  if (window.top !== window.self) return;

  const SCRIPT_NAME = 'KHOA KHÁM BỆNH LẠNG GIANG';
  const SCRIPT_VER = HAD.version;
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

  const K_KHOA     = 'hisad.khoa.v1';
  const K_MAU      = 'hisad.mau.v1';
  const K_CASES    = 'hisad.cases.v1';
  const K_ORIGIN   = 'hisad.origin.v1';
  const K_NAV      = 'hisad.nav.v1';
  const K_UI       = 'hisad.ui.v1';
  const K_TEST_CFG = 'hisad.testcfg.v1';
  const K_REPORT   = 'hisad.report.v1';
  const K_REPORT_CT = 'hisad.report.ct.v1';
  const K_MAU_DEL  = 'hisad.mau.deleted.v1';
  const K_ACCOUNTS = 'hisad.accounts.v1';
  const K_AUTH     = 'hisad.auth.v1';
  const K_GS_CFG   = 'hisad.gsheet.v1';
  const FIXED_GS_URL = 'https://script.google.com/macros/s/AKfycbyXgzngTX3719Jto9ViYhEkakyV1rCSvheKpcbcQv_mjLEZ16R-o44_tPQT1aea2E0B/exec';
  const K_CA_AUTO1 = 'hisad.ca.autosign1.v1';
  const SS_CA_USER = 'hisad.ca.user.session';
  const SS_CA_PWD  = 'hisad.ca.pwd.session';

  const getCaUsername = () => {
    try { return sessionStorage.getItem(SS_CA_USER) || String(GM_getValue('hisad.ca.user.v1', '') || ''); } catch (_) { return ''; }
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
    const st = document.getElementById('hisad-mini-status');
    if (st) st.textContent = msg;
    const lg = document.getElementById('hisad-log-line');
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
  HAD.viecKhac.push(() => running);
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
    log('⛔ Đã Stop toàn bộ quá trình!');
    if (showAlert) alert('⛔ Đã Stop toàn bộ quá trình tự động!');
  }

  const isRealOption = (o) => {
    const v = String(o.value || '').trim(), t = stripVN(o.textContent);
    return !o.disabled && v !== '' && v !== '-1' && t !== '' && !/^-*\s*(chon|tat ca)/.test(t);
  };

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
  const K_RP_SESSION = 'hisad.report.session.v1';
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
        benhNhanId: rowHiddenId(r, cells, 'BENHNHANID'),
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
      dxChinh: v('#txtCHANDOANRAVIEN'), dxKem: v('#txtCHANDOANRAVIEN_KEMTHEO') || v('#txtCHANDOANRAVIEN_KHAC'),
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

  function buildGiaoBanPptx(rp) {
    const Lib = (typeof PptxGenJS !== 'undefined') ? PptxGenJS : (window.PptxGenJS || null);
    if (!Lib) throw new Error('Chưa nạp được thư viện PowerPoint (PptxGenJS). Kiểm tra mạng tới cdn.jsdelivr.net.');
    const C = RP_COLORS;
    const pptx = new Lib();
    pptx.layout = 'LAYOUT_WIDE';
    pptx.title = 'Giao ban khối Nội';
    pptx.defineSlideMaster({
      title: 'HISAD_CONTENT',
      background: { color: C.white },
      slideNumber: { x: 12.3, y: 7.0, w: 0.6, h: 0.3, fontFace: RP_BODY_FONT, fontSize: 9, color: C.muted, align: 'right' }
    });
    const W = 13.333;
    const title = (s, text, sub) => {
      s.addText(text, { x: 0.5, y: 0.35, w: sub ? 9.3 : 12.3, h: 0.75, fontFace: RP_HEAD_FONT, fontSize: 30, bold: true, color: C.primary, fit: 'shrink', margin: 0 });
      if (sub) s.addText(sub, { x: 9.8, y: 0.35, w: 3.0, h: 0.75, fontFace: RP_BODY_FONT, fontSize: 13, color: C.muted, align: 'right', valign: 'middle', margin: 0 });
    };
    const sh = rp.shift;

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

    {
      const s = pptx.addSlide({ masterName: 'HISAD_CONTENT' });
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

    {
      const s = pptx.addSlide({ masterName: 'HISAD_CONTENT' });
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

    const all = rp.patients.slice().sort((a, b) => (a.vaoVien ? a.vaoVien.getTime() : 0) - (b.vaoVien ? b.vaoVien.getTime() : 0));
    {
      const byKhoa = new Map();
      all.forEach((p) => { const k = p.khoa || '—'; byKhoa.set(k, (byKhoa.get(k) || 0) + 1); });
      const statList = [...byKhoa.entries()].sort((a, b) => b[1] - a[1]);
      const COLS = ['Họ tên', 'Giới · Tuổi', 'Vào viện', 'Lý do vào viện', 'Triệu chứng', 'Chẩn đoán', 'Nhập khoa'];
      const colW = [1.75, 1.15, 1.45, 2.05, 2.6, 2.13, 1.2];
      const FS = 11, MARGIN = 0.06;
      const LINE_H = FS * 1.25 / 72;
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
        const s = pptx.addSlide({ masterName: 'HISAD_CONTENT' });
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

    const blankP = () => ({ hoTen: '', gioiTinh: '', tuoi: '', ngaySinh: '', diaChi: '', vaoVien: null, khoa: '', lyDo: '', quaTrinh: '', tsBanThan: '', tsGiaDinh: '', toanThan: '', boPhan: '', vitals: {}, dx: [] });
    const patientSlide = (p, kind, idx, cnt) => {
      const blank = !!kind;
      const D = blank ? ' ' : '—';
      const s = pptx.addSlide({ masterName: 'HISAD_CONTENT' });
      if (blank) title(s, kind === 'tv' ? 'Bệnh Nhân Tử Vong' : 'Bệnh Nhân Chuyển Viện', cnt > 1 ? `${idx}/${cnt}` : '');
      else title(s, p.hoTen || '(Chưa có tên)', [p.gioiTinh, p.tuoi].filter(Boolean).join(' · '));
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

      const clsT = !blank && Array.isArray(p.clsTxt) && p.clsTxt.length ? p.clsTxt : null;
      s.addText([
        { text: 'Toàn thân: ', options: { bold: true, color: C.ink } },
        { text: p.toanThan || ' ', options: { color: C.ink, breakLine: true } },
        { text: 'Các bộ phận: ', options: { bold: true, color: C.ink } },
        { text: p.boPhan || ' ', options: { color: C.ink } }
      ], { x: X, y: 4.5, w: RW, h: clsT ? 0.55 : 1.15, fontFace: RP_BODY_FONT, fontSize: clsT ? 11 : 13, valign: 'top', margin: 0, fit: 'shrink', paraSpaceAfter: clsT ? 1 : 3 });
      if (clsT) {
        s.addShape(pptx.ShapeType.roundRect, { x: X, y: 5.08, w: RW, h: 0.6, fill: { color: C.light }, line: { color: C.light }, rectRadius: 0.06 });
        const runs = [{ text: 'CLS: ', options: { bold: true, color: C.primary } }];
        clsT.forEach((c, i) => runs.push({ text: (i ? ' · ' : '') + c.t, options: { color: c.red ? C.red : C.ink, bold: !!c.red } }));
        s.addText(runs, { x: X + 0.12, y: 5.08, w: RW - 0.24, h: 0.6, fontFace: RP_BODY_FONT, fontSize: 12, valign: 'middle', margin: 0, fit: 'shrink' });
      }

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

  const K_SYNC       = 'hisad.sync.v1';
  const K_CASE_HIDE  = 'hisad.cases.hidden.v1';
  const K_LAST_LOCAL = 'hisad.cases.lastlocal.v1';
  const K_RP_EXPORTED = 'hisad.report.exported.v1';
  const K_RP_NAMES    = 'hisad.report.names.v1';
  const K_REPORT_SHIFT = 'hisad.report.shift.v1';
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
  const K_RP_LICH = 'hisad.report.lich.v1';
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
  const canSync = () => false;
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
      try { if (typeof window.__hisadOnSynced === 'function') window.__hisadOnSynced(); } catch (_) {}
      return { ok: true };
    } catch (e) {
      const s4 = readSync();
      s4.lastOk = false;
      s4.lastMsg = `Chưa đồng bộ được (${fmtHM(new Date())}): ${e.message} — sẽ tự thử lại`;
      writeSync(s4);
      log('⚠ ' + s4.lastMsg);
      try { if (typeof window.__hisadOnSynced === 'function') window.__hisadOnSynced(); } catch (_) {}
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
    if (window.__hisadSyncLoop) return;
    window.__hisadSyncLoop = true;
    setTimeout(() => {
      if (!canSync()) return;
      if (!readJSON('hisad.sync.firstrun.v1', false)) { markShiftCasesDirty(); writeJSON('hisad.sync.firstrun.v1', true); }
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
    if (document.getElementById('hisad-style')) return;
    const css = `
      #hisad-fab { position:fixed; z-index:2147482500; background:#0d47a1; color:#fff; border:2px solid #fff;
        border-radius:8px; padding:6px 10px; font:bold 13px/1.3 Arial,sans-serif; box-shadow:0 3px 10px rgba(0,0,0,.35);
        user-select:none; max-width:340px; }
      #hisad-fab-head { display:flex; align-items:center; justify-content:space-between; gap:8px; cursor:move; }
      #hisad-fab-body { margin-top:6px; display:flex; flex-wrap:wrap; gap:4px; }
      .hisad-btn { border:none; border-radius:4px; padding:5px 9px; font:bold 12px Arial,sans-serif; cursor:pointer; color:#fff; background:#1976d2; }
      .hisad-btn:hover { filter:brightness(1.08); }
      .hisad-btn-green { background:#2e7d32; }
      .hisad-btn-orange { background:#ef6c00; }
      .hisad-btn-red { background:#c62828; }
      .hisad-btn-gray { background:#546e7a; }
      .hisad-btn-light { background:#eceff1; color:#263238; border:1px solid #b0bec5; }
      .hisad-btn-sm { padding:3px 7px; font-size:11px; }

      #hisad-overlay { position:fixed; inset:0; z-index:2147482600; background:rgba(0,0,0,.45);
        display:none; align-items:center; justify-content:center; padding:10px; box-sizing:border-box; }
      #hisad-modal { background:#f5f7fa; width:min(1720px, 99vw); height:min(900px, 97vh); border-radius:8px;
        display:flex; flex-direction:column; overflow:hidden; box-shadow:0 8px 28px rgba(0,0,0,.4);
        font:13px/1.35 Arial,sans-serif; color:#222; }
      #hisad-mhead { background:#0d47a1; color:#fff; padding:8px 12px; display:flex; align-items:center; justify-content:space-between; gap:10px; }
      #hisad-mbody { flex:1; display:grid; grid-template-columns: 200px 215px minmax(0, 1fr) 178px; min-height:0; overflow:hidden; }
      .hisad-col { display:flex; flex-direction:column; border-right:1px solid #cfd8dc; background:#fff; min-height:0; }
      .hisad-col:last-child { border-right:none; background:#f8fafc; }
      .hisad-col { min-width:0; }
      .hisad-c-red { border-top:3px solid #e53935; }
      .hisad-c-green { border-top:3px solid #43a047; }
      .hisad-c-black { border-top:3px solid #212121; background:#fff !important; }
      #hisad-host-black { flex:1; min-height:0; display:flex; flex-direction:column; overflow:hidden; }
      #hisad-bottom { display:grid; grid-template-columns:minmax(0, 1fr) minmax(0, 1fr); gap:6px; padding:6px; height:215px; flex:none; background:#eef2f7; border-top:1px solid #cfd8dc; }
      .hisad-box { background:#fff; border:1px solid #cfd8dc; border-radius:5px; display:flex; flex-direction:column; min-height:0; min-width:0; overflow:hidden; }
      .hisad-box-y { border-top:3px solid #fbc02d; }
      .hisad-box-n { border-top:3px solid #8d6e63; }
      .hisad-box-h { display:flex; justify-content:space-between; align-items:center; gap:6px; padding:3px 7px; background:#fafafa; border-bottom:1px solid #eee; font:bold 12px Arial,sans-serif; color:#37474f; flex:none; }
      .hisad-box-b { flex:1; overflow:auto; padding:5px 7px; font:12px/1.4 Arial,sans-serif; color:#222; min-height:0; }
      #hisad-modal input.hisad-inp, #hisad-modal select.hisad-inp { width:100%; box-sizing:border-box; padding:4px 7px; border:1px solid #90a4ae; border-radius:4px; font:12px Arial,sans-serif; height:auto; }
      #hisad-mfoot input.hisad-inp, #hisad-mfoot select.hisad-inp { display:inline-block; }
      .hisad-ticks { display:grid; grid-template-columns:repeat(auto-fill, minmax(250px, 1fr)); gap:2px 12px; margin-top:4px; }
      .hisad-ticks label { display:flex; align-items:flex-start; gap:6px; font-size:12px; cursor:pointer; line-height:1.3; margin:0; font-weight:normal; }
      #hisad-modal .hisad-ticks input[type=checkbox] { width:auto !important; min-width:0 !important; height:auto !important; margin:2px 0 0 !important; padding:0 !important; flex:none; box-shadow:none !important; }
      .hisad-col-head { padding:7px 9px; background:#e3f2fd; border-bottom:1px solid #bbdefb; font-weight:bold; color:#0d47a1;
        display:flex; align-items:center; justify-content:space-between; gap:4px; }
      .hisad-list { flex:1; overflow-y:auto; padding:6px; }
      .hisad-item { padding:6px 8px; border:1px solid #e0e0e0; border-radius:5px; margin-bottom:5px; cursor:pointer; background:#fff; }
      .hisad-item:hover { background:#f1f8e9; }
      .hisad-item.active { background:#e3f2fd; border-color:#1565c0; box-shadow:inset 3px 0 0 #1565c0; }
      .hisad-item-sub { font-size:11px; color:#546e7a; margin-top:2px; }
      .hisad-item-acts { display:flex; gap:4px; margin-top:4px; }

      .hisad-pbar { background:#fffde7; border-bottom:1px solid #ffe082; padding:6px 10px;
        display:flex; flex-wrap:wrap; align-items:center; gap:8px; font-size:12px; }
      .hisad-badge { padding:2px 7px; border-radius:12px; font-weight:bold; font-size:11px; }
      .hisad-b-ok { background:#e8f5e9; color:#1b5e20; border:1px solid #a5d6a7; }
      .hisad-b-warn { background:#fff3e0; color:#e65100; border:1px solid #ffcc80; }
      .hisad-b-req { background:#ffebee; color:#b71c1c; border:1px solid #ef9a9a; }

      .hisad-tabs { display:flex; gap:4px; padding:6px 10px 0; border-bottom:1px solid #cfd8dc; background:#eef2f7; }
      .hisad-tab { padding:6px 14px; border:1px solid #cfd8dc; border-bottom:none; border-radius:5px 5px 0 0;
        background:#e0e7ef; cursor:pointer; font-weight:bold; color:#37474f; }
      .hisad-tab.active { background:#fff; color:#0d47a1; border-color:#90caf9; }

      .hisad-form-wrap { flex:1; overflow-y:auto; padding:10px 12px; background:#fff; }
      .hisad-fld { margin-bottom:8px; }
      .hisad-fld label { display:block; font-weight:bold; font-size:12px; margin-bottom:3px; color:#263238; }
      .hisad-fld label .req, .hisad-lbl .req { color:#d32f2f; }
      .hisad-fld input, .hisad-fld textarea, .hisad-fld select,
      .hisad-his-table input, .hisad-his-table textarea {
        width:100%; box-sizing:border-box; padding:4px 7px; border:1px solid #b0bec5; border-radius:3px;
        font:13px/1.3 Arial,sans-serif; color:#222; background:#fff; }
      .hisad-fld textarea, .hisad-his-table textarea { resize:vertical; min-height:46px; }
      .hisad-his-table { display:flex; flex-direction:column; gap:7px; }
      .hisad-his-split { display:grid; grid-template-columns: minmax(0, 1fr) 265px; gap:12px; align-items:start; }
      .hisad-his-left { display:flex; flex-direction:column; gap:7px; min-width:0; }
      .hisad-his-right { display:flex; flex-direction:column; gap:6px; min-width:0; }
      .hisad-his-row { display:grid; grid-template-columns: 122px minmax(0, 1fr); align-items:center; gap:8px; }
      .hisad-his-row.align-top { align-items:start; }
      .hisad-his-row.align-top .hisad-lbl { padding-top:5px; }
      .hisad-lbl { font-size:12px; font-weight:bold; color:#263238; text-align:left; line-height:1.25; }
      .hisad-vital-row { display:grid; grid-template-columns: 108px minmax(0, 1fr); align-items:center; gap:6px; min-width:0; }
      .hisad-vital-row .hisad-lbl { margin:0; font-size:12px; font-weight:bold; }
      .hisad-vital-row input { width:100%; min-width:0; box-sizing:border-box; }
      .hisad-manual { border:2px solid #ef6c00 !important; background:#fff8e1 !important; }
      #hisad-modal input.hisad-typed, input.hisad-typed { background:#fff59d !important; font-weight:bold; }   /* 0.1.1: sinh hiệu nhập tay */
      .hisad-icd-name { font-size:11px; color:#1b5e20; margin-top:2px; } .hisad-icd-name.unk { color:#8d6e63; }
      .hisad-icd-chips { display:flex; flex-wrap:wrap; gap:4px; margin-top:3px; }
      .hisad-icd-chip { background:#fffde7; border:1px solid #d50000; color:#b71c1c; border-radius:10px; padding:1px 6px; font-size:11px; }
      .hisad-icd-chip b { cursor:pointer; margin-left:4px; }
      .hisad-cls-g { grid-column:1/-1; display:flex; justify-content:space-between; align-items:center; font-weight:bold; color:#0d47a1; border-bottom:1px solid #90caf9; margin-top:4px; font-size:12px; }
      .hisad-cls-g label { font-weight:normal; font-size:11px; color:#455a64; }
      .hisad-hd-tag { font-size:10px; color:#6a1b9a; font-weight:bold; }
      .hisad-ha-wrap { display:grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); align-items:center; gap:4px; }
      .hisad-icd-main { display:grid; grid-template-columns: 105px minmax(0, 1fr); gap:6px; }
      .hisad-icd-sub { display:grid; grid-template-columns: minmax(0, 1fr) 150px; gap:6px; align-items:center; }
      .hisad-note-box { font-size:11px; color:#bf360c; margin-top:4px; line-height:1.35; background:#fff3e0;
        border:1px solid #ffe0b2; padding:5px 8px; border-radius:4px; }

      #hisad-ctx-menu { position:fixed; z-index:2147482800; background:#fff; border:1px solid #90a4ae;
        border-radius:6px; box-shadow:0 6px 20px rgba(0,0,0,.28); min-width:225px; padding:4px 0;
        font:12.5px/1.35 Arial,sans-serif; color:#222; }
      .hisad-ctx-hdr { padding:5px 10px; font-weight:bold; color:#0d47a1; background:#e3f2fd;
        border-bottom:1px solid #bbdefb; font-size:12px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:260px; }
      .hisad-ctx-sec { padding:4px 10px 2px; font-size:11px; font-weight:bold; color:#607d8b; text-transform:uppercase; }
      .hisad-ctx-item { padding:6px 12px; cursor:pointer; display:flex; align-items:center; gap:6px; }
      .hisad-ctx-item:hover { background:#e3f2fd; color:#0d47a1; }
      .hisad-ctx-item.danger { color:#c62828; }
      .hisad-ctx-item.danger:hover { background:#ffebee; }
      .hisad-ctx-item.disabled { color:#90a4ae; cursor:not-allowed; }
      .hisad-ctx-item.disabled:hover { background:transparent; color:#90a4ae; }
      .hisad-ctx-div { height:1px; background:#e0e0e0; margin:4px 0; }

      #hisad-mfoot { padding:8px 10px; background:#eceff1; border-top:1px solid #cfd8dc;
        display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px; }
      #hisad-log-line { font-size:11px; color:#37474f; background:#fff; border-top:1px solid #e0e0e0;
        padding:3px 10px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
      #hisad-rp-panel { display:none; flex:1; min-height:0; overflow:auto; padding:10px 14px; background:#f5f7fa; box-sizing:border-box; }
      #hisad-rp-panel * { box-sizing:border-box; }
      .hisad-rp-top { position:sticky; top:-10px; z-index:2; display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:8px;
        background:#e3f2fd; border:1px solid #bbdefb; border-radius:6px; padding:7px 10px; margin-bottom:8px; }
      .hisad-rp-title { font-weight:bold; font-size:15px; color:#0d47a1; }
      .hisad-rp-shift { font-size:12px; color:#263238; margin-top:2px; }
      /* v1.5.8: ô sửa giờ ca trực nằm ngay trên dòng Ca trực; ép CSS (kể cả của HIS) để không bị kéo giãn */
      #rp-s-row { display:block !important; line-height:24px; }
      #rp-s-view { font-weight:bold; cursor:pointer; border-bottom:1px dashed #90a4ae; }
      #rp-s-view:hover { color:#0d47a1; border-bottom-color:#0d47a1; }
      #rp-s-edit { display:none; white-space:nowrap; }
      #hisad-rp-panel #rp-s-row input.hisad-sx, #rp-s-row input.hisad-sx.form-control, #rp-s-row input.hisad-sx[type=text] {
        display:inline-block !important; float:none !important; flex:none !important; position:static !important;
        width:5.6ch !important; min-width:0 !important; max-width:none !important; height:20px !important; min-height:0 !important;
        margin:0 2px !important; padding:0 3px !important; box-sizing:content-box !important; vertical-align:middle !important;
        font:bold 12px/18px Arial,sans-serif !important; text-align:center !important; color:#263238 !important;
        background:#fff !important; border:1px solid #90a4ae !important; border-radius:3px !important; box-shadow:none !important; }
      #hisad-rp-panel #rp-s-row input.hisad-sx.hisad-sd { width:10.6ch !important; }
      #hisad-rp-panel #rp-s-row input.hisad-sx.hisad-bad { border-color:#c62828 !important; box-shadow:0 0 0 1px #c62828 !important; }
      #hisad-rp-panel #rp-s-row .hisad-btn { display:inline-block !important; float:none !important; width:auto !important; margin:0 1px !important; padding:0 7px !important; height:22px !important; line-height:20px !important; vertical-align:middle !important; }
      .hisad-rp-actions { display:flex; flex-wrap:wrap; align-items:center; gap:6px; }
      .hisad-rp-sync { font-size:11px; color:#37474f; max-width:420px; }
      .hisad-rp-stats { font-size:12px; margin:0 2px 8px; }
      .hisad-rp-card { border:1px solid #cfd8dc; border-radius:6px; padding:8px 10px; margin-bottom:8px; background:#fff; }
      .hisad-rp-h { font-weight:bold; color:#0d47a1; margin-bottom:6px; }
      .hisad-rp-note { font-size:11px; font-weight:normal; color:#607d8b; }
      .hisad-rp-grid2 { display:grid; grid-template-columns:repeat(auto-fit, minmax(280px, 1fr)); gap:6px 16px; }
      .hisad-rp-row { display:grid; grid-template-columns:125px minmax(0, 1fr); align-items:center; gap:6px; font-size:12px; }
      .hisad-rp-grid6 { display:grid; grid-template-columns:repeat(auto-fit, minmax(110px, 1fr)); gap:6px 10px; }
      .hisad-rp-num { display:flex; flex-direction:column; gap:2px; font-size:11px; font-weight:bold; min-width:0; }
      #hisad-rp-panel input:not([type=checkbox]):not([type=file]) { width:100%; min-width:0; padding:4px 7px; border:1px solid #b0bec5; border-radius:3px; font:12px Arial,sans-serif; }
      #hisad-rp-panel input[type=file] { font-size:12px; max-width:100%; }
      .hisad-rp-list { margin-top:5px; font-size:12px; }
      .hisad-rp-li { display:flex; justify-content:space-between; align-items:center; gap:6px; padding:4px 7px; border:1px solid #e0e0e0; border-radius:4px; margin-bottom:4px; background:#fafafa; }
      /* 0.1.17: nút 3D */
      .hisad-3d { border:none; border-radius:8px; padding:6px 12px; font:bold 12px Arial,sans-serif; cursor:pointer; position:relative; top:0;
        transition:top .08s, box-shadow .08s, filter .1s; box-shadow:0 4px 0 var(--d3, #555), 0 6px 12px rgba(0,0,0,.28);
        text-shadow:0 1px 0 rgba(0,0,0,.25); white-space:nowrap; }
      .hisad-3d:hover:not(:disabled) { top:-2px; box-shadow:0 6px 0 var(--d3, #555), 0 9px 16px rgba(0,0,0,.32); filter:brightness(1.07); }
      .hisad-3d:active:not(:disabled) { top:3px; box-shadow:0 1px 0 var(--d3, #555), 0 2px 5px rgba(0,0,0,.3); }
      .hisad-3d:disabled { opacity:.45; cursor:not-allowed; filter:grayscale(.45); }
      .hisad-3d-red { background:linear-gradient(180deg, #ff5252, #c62828); color:#fff; --d3:#8e0000; }
      .hisad-3d-yel { background:linear-gradient(180deg, #ffe259, #ffa000); color:#4e342e; text-shadow:0 1px 0 rgba(255,255,255,.55); --d3:#c67c00; }
      .hisad-3d-blue { background:linear-gradient(180deg, #42a5f5, #1565c0); color:#fff; --d3:#0d3c7a; }
      .hisad-3d-bv { color:#fff; background-color:var(--bv); background-image:linear-gradient(180deg, rgba(255,255,255,.28), rgba(0,0,0,.14)); --d3:rgba(0,0,0,.5); }
      .hisad-qbar { display:flex; gap:8px; align-items:center; margin-left:auto; padding:0 2px 9px; flex-wrap:wrap; }
      .hisad-qbar .hisad-qsep { width:1px; align-self:stretch; background:#b0bec5; margin:0 2px; }
      #hisad-ca-box input.hisad-inp { width:auto !important; padding:2px 6px !important; }
      #hisad-blk-bar { display:flex; align-items:center; justify-content:space-between; gap:4px; padding:2px 6px; background:#263238; color:#eceff1; font:bold 11px Arial,sans-serif; flex:none; }
      #hisad-blk-bar .hisad-btn { padding:0 7px; }
      #hisad-xt { display:block; flex:1; overflow-y:auto; padding:4px 9px 10px; }   /* 0.1.22: cột Xử trí cố định */
      #hisad-xt .hisad-xt-g { font:bold 11px Arial,sans-serif; color:#37474f; margin:9px 0 6px; text-transform:uppercase; letter-spacing:.3px; }
      #hisad-xt .hisad-3d { display:block; width:100%; margin:0 0 10px; text-align:left; overflow:hidden; text-overflow:ellipsis; }
      /* 0.1.18: chế độ xem */
      #hisad-modal.che-xem #hisad-pane-kb, #hisad-modal.che-xem #hisad-mfoot { display:none !important; }
      #hisad-modal.che-xem #hisad-bottom { flex:1; height:auto; min-height:0; grid-template-columns:minmax(0, 1fr); grid-template-rows:minmax(0, 1fr) minmax(0, 1fr); }
      #hisad-modal.che-xem #hisad-bottom .hisad-box-h { font-size:13px; padding:5px 9px; }
      #hisad-modal.che-xem #hisad-bottom .hisad-box-b { font-size:13px; }
      #hisad-xem-tgl { align-self:center; margin-left:6px; }
      @media (max-width: 900px) {
        #hisad-mbody { grid-template-columns: 165px 175px minmax(0, 1fr) 260px; }
        .hisad-his-split { grid-template-columns: 1fr; }
      }
    `;
    const st = document.createElement('style');
    st.id = 'hisad-style';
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
    const uiState = readJSON(K_UI, { lineNo: 0 }) || {};
    let activeTab = 'kb';
    let curPatient = { maBN: '', hoTen: '', ngaySinh: '', tuoi: '', donViTuoi: 'Tuổi' };

    const fab = document.createElement('div');
    fab.id = 'hisad-fab';
    fab.innerHTML = `
      <div id="hisad-fab-head">
        <span>🏥 ${SCRIPT_NAME} v${SCRIPT_VER}${HAD.may ? ' · ' + HAD.may : ''}</span>
        <button id="hisad-fab-tgl" class="hisad-btn hisad-btn-sm hisad-btn-light" title="Thu gọn/Mở rộng">▾</button>
      </div>
      <div id="hisad-fab-body">
        <button id="hisad-open-ws" class="hisad-btn hisad-btn-green">🏥 Mở bảng KHOA KHÁM BỆNH LẠNG GIANG</button>
        <button id="hisad-fab-abort" class="hisad-btn hisad-btn-red" title="Huỷ nhiệm vụ đang chạy và mọi tác vụ đang chạy của bảng">⏹ Dừng</button>
      </div>
      <div id="hisad-fab-state" style="font:bold 11px Arial,sans-serif;color:#ffe082;margin-top:3px;max-width:320px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;"></div>
      <div id="hisad-mini-status" style="font:11px Arial,sans-serif;color:#bbdefb;margin-top:4px;max-width:320px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Sẵn sàng</div>
    `;
    document.body.appendChild(fab);
    makeDraggable(fab, fab.querySelector('#hisad-fab-head'), 'hisad.fabpos.nt');

    fab.querySelector('#hisad-fab-tgl').onclick = () => {
      const b = fab.querySelector('#hisad-fab-body');
      const hidden = b.style.display === 'none';
      b.style.display = hidden ? 'flex' : 'none';
      fab.querySelector('#hisad-fab-tgl').textContent = hidden ? '▾' : '▸';
    };
    fab.querySelector('#hisad-fab-abort').onclick = () => { if (HAD.engine && HAD.engine.isRunning()) HAD.engine.stop(); if (running) cancelAllWorkflow(false); };

    const runbox = document.createElement('div');
    runbox.id = 'hisad-runbox';
    runbox.style.cssText = 'position:fixed;z-index:2147483647;display:none;min-width:230px;max-width:380px;border-radius:10px;padding:8px 12px;' +
      'box-shadow:0 10px 22px rgba(0,0,0,.45),inset 0 1px 0 rgba(255,255,255,.55);font:12px Arial,sans-serif;cursor:pointer;user-select:none;' +
      'border:2px solid rgba(255,255,255,.45);border-bottom:6px solid rgba(0,0,0,.32);';
    runbox.innerHTML = '<div id="hisad-rb-title" style="font-weight:bold;font-size:13px;"></div>' +
      '<div id="hisad-rb-bn" style="margin-top:1px;"></div>' +
      '<div id="hisad-rb-step" style="margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:356px;"></div>' +
      '<div id="hisad-rb-hint" style="margin-top:3px;font-size:10px;opacity:.85;"></div>';
    document.body.appendChild(runbox);
    const rb = { mode: '', name: '', bn: '', step: '', err: '', no: 0, tTitle: '', hint: '', a: false };
    let rbErrNo = 0;
    (function () {
      const pos = readJSON('hisad.runbox.pos', null);
      if (pos && typeof pos.x === 'number') { runbox.style.left = Math.max(0, Math.min(pos.x, window.innerWidth - 120)) + 'px'; runbox.style.top = Math.max(0, Math.min(pos.y, window.innerHeight - 40)) + 'px'; }
      else { runbox.style.right = '14px'; runbox.style.top = '70px'; }
      let d = null;
      runbox.addEventListener('mousedown', (e) => {
        if (e.button !== 0) return;
        const r = runbox.getBoundingClientRect();
        d = { x: e.clientX, y: e.clientY, dx: e.clientX - r.left, dy: e.clientY - r.top, moved: false };
        const mv = (ev) => {
          if (!d) return;
          if (!d.moved && Math.abs(ev.clientX - d.x) + Math.abs(ev.clientY - d.y) < 5) return;
          d.moved = true;
          runbox.style.left = Math.min(Math.max(0, ev.clientX - d.dx), window.innerWidth - 60) + 'px';
          runbox.style.top = Math.min(Math.max(0, ev.clientY - d.dy), window.innerHeight - 30) + 'px';
          runbox.style.right = 'auto';
        };
        const up = () => {
          document.removeEventListener('mousemove', mv); document.removeEventListener('mouseup', up);
          if (d && d.moved) { const r2 = runbox.getBoundingClientRect(); writeJSON('hisad.runbox.pos', { x: Math.round(r2.left), y: Math.round(r2.top) }); runbox.__keo = true; setTimeout(() => { runbox.__keo = false; }, 0); }
          d = null;
        };
        document.addEventListener('mousemove', mv); document.addEventListener('mouseup', up);
        e.preventDefault();
      });
    })();
    function rbVe() {
      if (!rb.mode) { runbox.style.display = 'none'; fab.style.display = ''; return; }
      const M = { run: ['#c8e6c9', '#1b5e20', '⏳ Đang chạy', 'Ctrl: tạm dừng · bấm vào ô: HUỶ lệnh & về bảng'],
                  pause: ['#ffb74d', '#3e2723', '⏸ Đang dừng', 'Ctrl / F9: chạy tiếp · bấm vào ô: HUỶ lệnh & về bảng'],
                  err: ['#e53935', '#ffffff', '✖ Lỗi', 'Bấm vào ô để về bảng (khoá chéo vẫn giữ)'],
                  ok: ['#2e7d32', '#ffffff', '✔ Xong', 'In trên HIS xong thì bấm vào ô để về bảng'],
                  tool: ['linear-gradient(180deg,#ffe259,#ffa000)', '#4e342e', rb.tTitle || '🛠 Đang làm trên HIS', 'Làm xong trên HIS thì bấm vào ô để về bảng'] }[rb.mode];
      runbox.style.background = M[0]; runbox.style.color = M[1];
      runbox.querySelector('#hisad-rb-title').textContent = M[2] + (rb.name ? ': ' + rb.name : '');
      runbox.querySelector('#hisad-rb-bn').textContent = rb.bn ? '👤 ' + rb.bn : '';
      runbox.querySelector('#hisad-rb-step').textContent = rb.mode === 'err' && rb.err ? rb.err : rb.step;
      runbox.querySelector('#hisad-rb-step').title = rb.mode === 'err' && rb.err ? rb.err : rb.step;
      runbox.querySelector('#hisad-rb-hint').textContent = rb.hint || M[3];
      runbox.style.display = 'block'; fab.style.display = 'none';
    }
    function rbStart(name, bn, no) { rb.mode = 'run'; rb.name = name || ''; rb.bn = bn || ''; rb.step = 'Bắt đầu…'; rb.err = ''; rb.no = no || 0; rb.hint = ''; rb.a = false; rbErrNo = 0; rbVe(); }
    function rbEngine(s, prev) {
      if (s.st === 'run' || s.st === 'pause') { if (!rb.mode || rb.mode === 'ok' || rb.mode === 'err') { rb.err = ''; rbErrNo = 0; } rb.mode = s.st; if (s.name) rb.name = s.name; }
      else if (s.st === 'ok') rb.mode = 'ok';
      else if (s.st === 'err') { rb.mode = 'err'; rbErrNo = s.idx || rb.no; }
      else if (s.st === 'idle' && (rb.mode === 'run' || rb.mode === 'pause')) rb.mode = '';
      rbVe();
    }
    function rbLog(m) {
      const t = String(m || '').replace(/^\[[^\]]*\]\s*/, '');
      if (/^✖/.test(t.trim())) rb.err = t.trim();
      rb.step = t.trim();
      if (rb.mode) rbVe();
    }
    runbox.addEventListener('click', () => {
      if (runbox.__keo) return;
      const E = HAD.engine;
      if ((rb.mode === 'run' || rb.mode === 'pause') && E && (E.isRunning() || E.isPaused())) E.stop();
      if (rb.mode === 'run' && rb.a && running) { HAD._xtHuy = true; cancelAllWorkflow(false); }
      rb.mode = ''; rb.a = false; rbErrNo = 0; rbVe();
      const open = fab.querySelector('#hisad-open-ws'); if (open) open.click();
    });

    const overlay = document.createElement('div');
    overlay.id = 'hisad-overlay';
    overlay.innerHTML = `
      <div id="hisad-modal">
        <div id="hisad-mhead">
          <div style="font-weight:bold;font-size:14px;">🏥 KHOA KHÁM BỆNH LẠNG GIANG <span style="font-weight:normal;font-size:12px;color:#ffe082;">v${SCRIPT_VER}${HAD.may ? ' · ' + HAD.may : ''}</span> <span style="font-weight:normal;font-size:12px;color:#bbdefb;margin-left:8px;">Design by BS Dũng</span></div>
          <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
            <button id="hisad-btn-report" class="hisad-btn hisad-btn-sm hisad-btn-orange" title="Báo Cáo Trực Ngoài Giờ & xuất PowerPoint giao ban">📋 Báo Cáo Trực (<span id="hisad-case-cnt">0</span>)<span id="hisad-rp-badge" style="display:none;margin-left:3px;" title="Ca trực trước chưa xuất PowerPoint">⚠</span></button>
            <button id="hisad-close-ws" class="hisad-btn hisad-btn-sm hisad-btn-red">✖ Đóng (Esc)</button>
          </div>
        </div>

        <div id="hisad-mbody">
          <!-- KHUNG ĐỎ: DANH SÁCH BỆNH NHÂN TRÊN LƯỚI KHÁM BỆNH -->
          <div class="hisad-col hisad-c-red">
            <div class="hisad-col-head">
              <span>Bệnh nhân <span id="hisad-bn-cnt" style="color:#1565c0;"></span></span>
              <span style="display:flex;gap:3px;">
                <button id="hisad-bn-am" class="hisad-btn hisad-btn-sm hisad-btn-light" title="Âm báo khi BN đủ kết quả CLS: bấm để bật / tắt">🔔</button>
                <button id="hisad-bn-reload" class="hisad-btn hisad-btn-sm" title="Bấm thẻ &quot;Tất cả&quot; của HIS rồi tải lại danh sách BN">🔄</button>
              </span>
            </div>
            <div style="padding:5px 6px 2px;"><input id="hisad-bn-q" class="hisad-inp" placeholder="Tìm tên / mã BN..." autocomplete="off"></div>
            <div id="hisad-bn-info" class="hisad-item-sub" style="padding:0 8px 3px;"></div>
            <div id="hisad-bn-legend" style="padding:0 6px 2px;font-size:11px;"></div>
            <div id="hisad-bn-list" class="hisad-list"></div>
          </div>

          <!-- KHUNG XANH: DÒNG VIỆC (BỘ MÁY P105 DÙNG CHUNG) -->
          <div class="hisad-col hisad-c-green">
            <div class="hisad-col-head">
              <span>Nhiệm Vụ</span>
              <span style="display:flex;gap:3px;">
                <button id="hisad-ln-new" class="hisad-btn hisad-btn-sm hisad-btn-green" title="Tạo nhiệm vụ mới (kiểu chạy theo ô Kiểu ở chân bảng)">+ Nhiệm vụ mới</button>
                <button id="hisad-eng-cfg" class="hisad-btn hisad-btn-sm hisad-btn-light" title="Cài đặt bộ máy: tự xác nhận ký CA, chặn tab onehealth2, Copy log">⚙</button>
              </span>
            </div>
            <div id="hisad-ln-list" class="hisad-list"></div>
          </div>

          <!-- CẤP 3: BẢNG NHẬP LIỆU CHI TIẾT (MÔ PHỎNG KHÁM HỎI BỆNH) -->
          <div class="hisad-col">
            <div class="hisad-pbar">
              <span><b>BN:</b> <span id="hisad-p-mabn" style="color:#0d47a1;font-weight:bold;">(chưa chọn)</span></span>
              <span id="hisad-p-hoten" style="font-weight:bold;"></span>
              <span>Tuổi:
                <input id="hisad-p-tuoi" type="number" min="0" max="150" style="width:52px;padding:2px 4px;border:1px solid #90a4ae;border-radius:3px;">
                <select id="hisad-p-dvt" style="padding:2px;border:1px solid #90a4ae;border-radius:3px;">
                  <option value="Tuổi">Tuổi</option>
                  <option value="Tháng">Tháng</option>
                  <option value="Ngày">Ngày</option>
                </select>
              </span>
              <!-- 0.1.17: TÀI KHOẢN & MẬT KHẨU CA (thay nút Đọc lại BN) -->
              <div id="hisad-ca-box" title="Tự điền vào hộp ký CA khi ô còn trống. Mật khẩu chỉ giữ tới khi đóng trình duyệt." style="margin-left:auto;display:flex;align-items:center;gap:4px;flex-wrap:wrap;background:#f1f8e9;border:1px solid #a5d6a7;border-radius:5px;padding:3px 6px;">
                <span style="font-weight:bold;color:#1b5e20;">🔐 Ký số CA</span>
                <input id="hisad-ca-user" class="hisad-inp" type="text" autocomplete="off" spellcheck="false" placeholder="Tài khoản CA" style="width:125px;">
                <input id="hisad-ca-pwd" class="hisad-inp" type="password" autocomplete="new-password" placeholder="Mật khẩu CA" style="width:110px;">
                <button id="hisad-ca-eye" class="hisad-btn hisad-btn-sm hisad-btn-light" type="button" title="Hiện / ẩn mật khẩu">👁</button>
                <button id="hisad-ca-clr" class="hisad-btn hisad-btn-sm hisad-btn-light" type="button" title="Xoá tài khoản và mật khẩu CA">✖</button>
                <span id="hisad-ca-st" style="font-size:11px;"></span>
              </div>
            </div>

            <div class="hisad-tabs">
              <div class="hisad-tab active" data-tab="kb">Khám bệnh</div>
              <button type="button" id="hisad-xem-tgl" class="hisad-btn hisad-btn-sm hisad-btn-light"></button>
              <span id="hisad-kieu-hint" style="align-self:center;margin-left:8px;font-size:11px;color:#e65100;font-weight:bold;"></span>
              <div class="hisad-qbar">
                <button type="button" class="hisad-3d hisad-3d-red" data-qk="6">💊 Cấp thuốc sau CLS</button>
                <button type="button" class="hisad-3d hisad-3d-red" data-qk="7">✍ Ký tờ điều trị</button>
                <button type="button" class="hisad-3d hisad-3d-red" data-qk="5">✔ Kết thúc khám</button>
                <span class="hisad-qsep"></span>
                <button type="button" id="hisad-q-thuoc" class="hisad-3d hisad-3d-yel" title="Mở Thuốc → Tạo đơn thuốc từ kho trên HIS (bảng thu thành ô nổi)">💊 Thuốc</button>
                <button type="button" id="hisad-q-dv" class="hisad-3d hisad-3d-yel" title="Mở Dịch vụ (chỉ định CLS) trên HIS (bảng thu thành ô nổi)">🧪 Dịch vụ</button>
              </div>
            </div>

            <!-- TAB KHÁM BỆNH (BỐ CỤC GIỐNG VNPT HIS) -->
            <div id="hisad-pane-kb" class="hisad-form-wrap">
              <div class="hisad-his-table">
                <div class="hisad-his-split">
                  <div class="hisad-his-left">
                    <div class="hisad-his-row align-top">
                      <label class="hisad-lbl" for="f-toanthan">Khám toàn thân</label>
                      <textarea id="f-toanthan" rows="3" placeholder="Tỉnh, tiếp xúc tốt, da niêm mạc hồng..."></textarea>
                    </div>
                    <div class="hisad-his-row align-top">
                      <label class="hisad-lbl" for="f-bophan">Khám bộ phận</label>
                      <textarea id="f-bophan" rows="3" placeholder="Tim đều, phổi thông khí rõ..."></textarea>
                    </div>
                    <div class="hisad-his-row align-top">
                      <label class="hisad-lbl" for="f-cdbandau">Chẩn đoán ban đầu <span class="req">(*)</span></label>
                      <textarea id="f-cdbandau" rows="2" placeholder="Nhập chẩn đoán ban đầu..."></textarea>
                    </div>
                  </div>

                  <div class="hisad-his-right">
                    <div class="hisad-vital-row">
                      <label class="hisad-lbl" for="f-mach">Mạch (l/p) <span class="req">*</span></label>
                      <input id="f-mach" inputmode="numeric" placeholder="Theo nhiệm vụ">
                    </div>
                    <div class="hisad-vital-row">
                      <label class="hisad-lbl" for="f-nhietdo">Nhiệt độ (°C) <span class="req">*</span></label>
                      <input id="f-nhietdo" class="hisad-manual" inputmode="decimal" placeholder="Kiểm tra cho BN">
                    </div>
                    <div class="hisad-vital-row">
                      <label class="hisad-lbl">Huyết áp</label>
                      <div class="hisad-ha-wrap">
                        <input id="f-hah" class="hisad-manual" inputmode="numeric" placeholder="Trên">
                        <b>/</b>
                        <input id="f-hal" class="hisad-manual" inputmode="numeric" placeholder="Dưới">
                      </div>
                    </div>
                    <div class="hisad-vital-row">
                      <label class="hisad-lbl" for="f-spo2">SpO2 (%) <span class="req">*</span></label>
                      <input id="f-spo2" inputmode="numeric" placeholder="Theo nhiệm vụ">
                    </div>
                    <div class="hisad-vital-row">
                      <label class="hisad-lbl" for="f-nhiptho">Nhịp thở (l/p) <span class="req">*</span></label>
                      <input id="f-nhiptho" inputmode="numeric" placeholder="Theo nhiệm vụ">
                    </div>
                    <div class="hisad-vital-row">
                      <label class="hisad-lbl" for="f-cannang">Cân nặng (kg) <span class="req">*</span></label>
                      <input id="f-cannang" class="hisad-manual" inputmode="decimal" placeholder="Kiểm tra cho BN">
                    </div>
                    <div class="hisad-vital-row">
                      <label class="hisad-lbl" for="f-chieucao">Chiều cao (cm)</label>
                      <input id="f-chieucao" inputmode="decimal" placeholder="Theo nhiệm vụ">
                    </div>
                  </div>
                </div>

                <div class="hisad-his-row">
                  <label class="hisad-lbl" for="f-icdchinh">Bệnh chính <span class="req">(*)</span></label>
                  <div class="hisad-icd-main">
                    <input id="f-icdchinh" placeholder="VD: I10" style="text-transform:uppercase;font-weight:bold;">
                    <input id="f-tenbenh" placeholder="Tên bệnh (tự hiện theo mã ICD)">
                  </div>
                  <div id="hisad-icd-name" class="hisad-icd-name"></div>
                </div>

                <div class="hisad-his-row">
                  <label class="hisad-lbl" for="f-icdphu">Bệnh kèm theo</label>
                  <div class="hisad-icd-sub">
                    <input id="f-icdphu" placeholder="VD: E11.9, K76.9 (cách nhau dấu phẩy, để trống nếu không có)" style="text-transform:uppercase;">
                    <button id="f-clear-icdphu" type="button" class="hisad-btn hisad-btn-sm hisad-btn-light" style="height:28px;">Xóa trắng Bệnh kèm theo</button>
                  </div>
                  <div id="hisad-icd-chips" class="hisad-icd-chips"></div>
                </div>

                <hr style="border:none;border-top:2px solid #cfd8dc;margin:10px 0 6px;">
                <div style="font-weight:bold;color:#0d47a1;font-size:13px;margin-bottom:4px;">Hỏi bệnh &amp; Tiền sử</div>

                <div class="hisad-his-row align-top">
                  <label class="hisad-lbl" for="f-lydo">Lý do vào viện <span class="req">(*)</span></label>
                  <textarea id="f-lydo" rows="2" placeholder="Nhập lý do vào viện..."></textarea>
                </div>
                <div class="hisad-his-row align-top">
                  <label class="hisad-lbl" for="f-quatrinh">Quá trình bệnh lý <span class="req">(*)</span></label>
                  <textarea id="f-quatrinh" rows="3" placeholder="Nhập quá trình bệnh lý..."></textarea>
                </div>
                <div class="hisad-his-row align-top">
                  <label class="hisad-lbl" for="f-tsbt">Tiền sử bản thân</label>
                  <textarea id="f-tsbt" rows="2" placeholder="VD: Khỏe mạnh / Tăng huyết áp..."></textarea>
                </div>
                <div class="hisad-his-row align-top">
                  <label class="hisad-lbl" for="f-tsgd">Tiền sử gia đình</label>
                  <textarea id="f-tsgd" rows="2" placeholder="VD: Khỏe mạnh..."></textarea>
                </div>

                <hr style="border:none;border-top:2px solid #cfd8dc;margin:10px 0 6px;">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
                  <div style="font-weight:bold;color:#0d47a1;font-size:13px;">🧪 Chỉ định CLS (tick chọn) <span id="hisad-cls-note" class="hisad-rp-note"></span></div>
                  <span style="display:flex;gap:4px;">
                    <button id="hisad-cls-common" type="button" class="hisad-btn hisad-btn-sm hisad-btn-light" title="Tick thêm 10 xét nghiệm máu thường quy">+ Bộ thường quy</button>
                    <button id="hisad-cls-396k" type="button" class="hisad-btn hisad-btn-sm hisad-btn-light" title="Tick thêm bộ 396K: tế bào máu, Urê, Creatinin, Glucose, nước tiểu, AST, ALT, X-quang ngực">+ 396K</button>
                    <button id="hisad-cls-none" type="button" class="hisad-btn hisad-btn-sm hisad-btn-light">Bỏ tick hết</button>
                  </span>
                </div>
                <div id="hisad-cls-ticks" class="hisad-ticks"></div>
              </div>
            </div>

            <!-- KHUNG VÀNG (QLBA tóm tắt) & KHUNG NÂU (CLS hôm nay) -->
            <div id="hisad-bottom">
              <div id="hisad-host-yellow" class="hisad-box hisad-box-y"></div>
              <div id="hisad-host-brown" class="hisad-box hisad-box-n"></div>
            </div>

            <!-- CHÂN BẢNG: LƯU DÒNG VIỆC & CHẠY -->
            <div id="hisad-mfoot">
              <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">
                <input id="f-tenmau" class="hisad-inp" placeholder="Tên nhiệm vụ..." style="width:160px;">
                <select id="hisad-f-kieu" class="hisad-inp" title="Kiểu chạy: các bước bộ máy sẽ làm trên HIS" style="width:250px;"></select>
                <button id="hisad-save-mau" class="hisad-btn hisad-btn-sm" title="Lưu nội dung khung giữa, tick CLS và kiểu chạy vào nhiệm vụ đang chọn">💾 Lưu vào nhiệm vụ</button>
                <button id="hisad-save-as-mau" class="hisad-btn hisad-btn-sm hisad-btn-light">➕ Lưu thành nhiệm vụ mới</button>
              </div>
              <details id="hisad-kieu-steps" style="flex-basis:100%;order:3;background:#fff;border:1px solid #cfd8dc;border-radius:4px;padding:2px 8px;font-size:12px;">
                <summary style="cursor:pointer;font-weight:bold;color:#0d47a1;">📋 Các bước của kiểu này <span id="hisad-kieu-tag" style="font-weight:normal;color:#6d4c41;margin-left:6px;"></span></summary>
                <ol id="hisad-kieu-list" style="margin:4px 0 4px 18px;padding:0;max-height:180px;overflow-y:auto;line-height:1.45;"></ol>
              </details>
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                <span id="hisad-run-state" style="font-size:12px;font-weight:bold;max-width:330px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"></span>
                <button id="hisad-run" class="hisad-btn hisad-btn-green" title="Bắt đầu nhiệm vụ đang chọn cho BN đang chọn (Ctrl bấm nhanh = tạm dừng, F9 = chạy tiếp)">▶ Bắt Đầu</button>
                <button id="hisad-stop" class="hisad-btn hisad-btn-red" title="Huỷ lượt đang chạy (khoá chéo vẫn giữ)">⏹ Dừng</button>
              </div>
            </div>
          </div>

          <!-- 0.1.22: CỘT XỬ TRÍ (thay khung đen Kiểm tra lỗi đã bỏ) -->
          <div class="hisad-col hisad-c-black">
            <div id="hisad-blk-bar"><span id="hisad-blk-ttl">🩺 Xử trí</span></div>
            <div id="hisad-xt">
              <div class="hisad-xt-g">🏥 Nhập viện</div>
              <button type="button" class="hisad-3d hisad-3d-blue" data-nv="k_hscc" title="Điền khung giữa → Xử trí nhập viện HSCC → dừng trước Ký số &amp; lưu">🏥 HSCC</button>
              <button type="button" class="hisad-3d hisad-3d-blue" data-nv="k_noi" title="Điền khung giữa → Xử trí nhập viện Nội → dừng trước Ký số &amp; lưu">🏥 Nội</button>
              <button type="button" class="hisad-3d hisad-3d-blue" data-nv="k_nhi" title="Điền khung giữa → Xử trí nhập viện Nhi → dừng trước Ký số &amp; lưu">🏥 Nhi</button>
              <button type="button" class="hisad-3d hisad-3d-blue" data-nv="k_ngoai" title="Điền khung giữa → Xử trí nhập viện Truyền nhiễm → dừng trước Ký số &amp; lưu">🏥 Truyền nhiễm</button>
              <div class="hisad-xt-g">🚑 Chuyển tuyến</div>
              <button type="button" class="hisad-3d hisad-3d-bv" data-ct="0" style="--bv:#1565c0;" title="24011 – Bệnh viện Đa khoa Bắc Ninh số 1 · điền khung giữa → Xử trí chuyển tuyến → dừng trước Ký số &amp; lưu">🚑 BV Đa Khoa</button>
              <button type="button" class="hisad-3d hisad-3d-bv" data-ct="1" style="--bv:#6a1b9a;" title="24279 – Bệnh viện Ung Bướu Bắc Ninh · điền khung giữa → Xử trí chuyển tuyến → dừng trước Ký số &amp; lưu">🚑 BV Ung Bướu</button>
              <button type="button" class="hisad-3d hisad-3d-bv" data-ct="2" style="--bv:#2e7d32;" title="24023 – Bệnh viện Nội tiết Bắc Ninh · điền khung giữa → Xử trí chuyển tuyến → dừng trước Ký số &amp; lưu">🚑 BV Nội Tiết</button>
              <button type="button" class="hisad-3d hisad-3d-bv" data-ct="3" style="--bv:#c2185b;" title="24022 – Bệnh viện Sản - Nhi Bắc Ninh số 1 · điền khung giữa → Xử trí chuyển tuyến → dừng trước Ký số &amp; lưu">🚑 BV Sản Nhi</button>
              <button type="button" class="hisad-3d hisad-3d-bv" data-ct="4" style="--bv:#e65100;" title="24254 – Bệnh viện Phổi Bắc Ninh số 1 · điền khung giữa → Xử trí chuyển tuyến → dừng trước Ký số &amp; lưu">🚑 BV Phổi</button>
              <button type="button" class="hisad-3d hisad-3d-bv" data-ct="khac" style="--bv:#616161;" title="Viện Khác · điền khung giữa → Xử trí chuyển tuyến → dừng ở ô mã bệnh viện để bạn tự chọn, rồi tự Ký số &amp; lưu">🚑 Viện Khác</button>
            </div>
          </div>
        </div>
        <!-- KHUNG BÁO CÁO TRỰC NGOÀI GIỜ (phủ kín thân bảng, tách riêng khỏi Mẫu bệnh) -->
        <div id="hisad-rp-panel">
          <div class="hisad-rp-top">
            <div>
              <div class="hisad-rp-title">📋 Báo Cáo Trực Ngoài Giờ</div>
              <div class="hisad-rp-shift" id="rp-s-row">
                📅 Ca trực: <b id="hisad-rp-shift" style="display:none;"></b><span id="rp-s-view" title="Bấm để sửa giờ, ngày của ca trực"></span>
                <span id="rp-s-edit"><input id="rp-s-start-t" class="hisad-sx" type="text" inputmode="numeric" maxlength="5" placeholder="17:00" autocomplete="off" title="Giờ bắt đầu (24 giờ, vd 17:00)"><input id="rp-s-start-d" class="hisad-sx hisad-sd" type="text" maxlength="10" placeholder="20/12/2026" autocomplete="off" title="Ngày bắt đầu (dd/mm/yyyy)"> → <input id="rp-s-end-t" class="hisad-sx" type="text" inputmode="numeric" maxlength="5" placeholder="07:00" autocomplete="off" title="Giờ kết thúc (24 giờ, vd 07:00)"><input id="rp-s-end-d" class="hisad-sx hisad-sd" type="text" maxlength="10" placeholder="21/12/2026" autocomplete="off" title="Ngày kết thúc (dd/mm/yyyy)">
                  <button id="rp-s-auto" class="hisad-btn hisad-btn-sm hisad-btn-light" title="Về phiên trực gần nhất">↺</button><button id="rp-s-ok" class="hisad-btn hisad-btn-sm hisad-btn-green" title="Lưu (Enter). Esc để bỏ sửa">✓</button>
                </span>
                <span id="rp-s-msg" class="hisad-rp-note"></span>
              </div>
            </div>
            <div class="hisad-rp-actions">
              <span id="hisad-rp-sync" class="hisad-rp-sync"></span>
              <button id="rp-sync-now" class="hisad-btn hisad-btn-sm hisad-btn-light" style="display:none;">↻ Đồng bộ ngay</button>
              <button id="rp-export" class="hisad-btn hisad-btn-green">📊 Xuất PowerPoint</button>
              <button id="rp-close" class="hisad-btn hisad-btn-sm hisad-btn-red" title="Đóng (Esc)">✖ Đóng</button>
            </div>
          </div>
          <div id="rp-prev-warn" class="hisad-rp-card" style="display:none;border-color:#ef6c00;background:#fff3e0;">
            <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;">
              <span id="rp-prev-text" style="flex:1;min-width:200px;color:#bf360c;font-size:12px;"></span>
              <button id="rp-prev-export" class="hisad-btn hisad-btn-sm hisad-btn-green">📊 Xuất ca trước</button>
              <button id="rp-prev-skip" class="hisad-btn hisad-btn-sm hisad-btn-light" title="Không nhắc nữa cho ca này (VD đã xuất ở máy khác)">Bỏ qua</button>
            </div>
          </div>
          <div id="hisad-rp-stats" class="hisad-rp-stats"></div>

          <div class="hisad-rp-card">
            <div class="hisad-rp-h">I. Thành phần trực <span class="hisad-rp-note">(làm mới mỗi ca trực)</span></div>
            <div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-bottom:6px;">
              <button id="rp-lich-btn" class="hisad-btn hisad-btn-sm" title="Chọn file PDF lịch trực cấp cứu của tháng. Tên trực được điền sẵn theo ngày của giờ Bắt đầu phiên trực, vẫn sửa tay được.">📅 Nhập lịch trực (PDF)</button>
              <button id="rp-lich-view" class="hisad-btn hisad-btn-sm hisad-btn-light" style="display:none;">👁 Xem lịch đã nhập</button>
              <input id="rp-lich-file" type="file" accept="application/pdf,.pdf" style="display:none;">
              <span id="rp-lich-info" class="hisad-rp-note"></span>
            </div>
            <div class="hisad-rp-grid2">
              ${RP_ROLES.map(([lb, key]) => `
                <label class="hisad-rp-row"><b>${lb}</b><input id="rp-tp-${key}" list="rp-dl-${key}" autocomplete="off"><datalist id="rp-dl-${key}"></datalist></label>`).join('')}
            </div>
          </div>

          <div class="hisad-rp-card">
            <div class="hisad-rp-h">II. Bệnh nhân hiện có các khoa <span class="hisad-rp-note">(làm mới mỗi ca trực)</span></div>
            <div class="hisad-rp-grid6">
              ${RP_HIENCO.map(([lb, key]) => `
                <label class="hisad-rp-num">${lb}<input id="rp-hc-${key}" type="number" min="0"></label>`).join('')}
            </div>
            <div class="hisad-rp-hcapi" style="display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;margin-top:6px;font-size:12px;">
              <button id="rp-hc-api" class="hisad-btn hisad-btn-sm hisad-btn-green" title="Gọi lưới Buồng điều trị của HIS cho từng khoa đã tick (chỉ đọc), điền tổng số vào ô. Vẫn sửa tay được.">🔄 Lấy số BN hiện có từ HIS</button>
              <label style="cursor:pointer;"><input type="checkbox" id="rp-hc-all" checked> <b>Cả 5 khoa</b></label>
              ${RP_HIENCO.map(([lb, key]) => `<label style="cursor:pointer;"><input type="checkbox" class="rp-hc-pick" data-k="${key}" checked> ${lb}</label>`).join('')}
            </div>
            <div id="rp-hc-api-info" class="hisad-rp-note" style="margin-top:2px;"></div>
            <div id="rp-hc-total" style="margin-top:6px;font-size:13px;color:#0d47a1;"></div>
          </div>

          <div class="hisad-rp-card">
            <div class="hisad-rp-h">🖥 Lấy BN nhập viện từ lưới HIS</div>
            <div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;">
              <button id="rp-grid-scan" class="hisad-btn hisad-btn-sm">🔎 Quét lưới</button>
              <button id="rp-grid-read" class="hisad-btn hisad-btn-sm hisad-btn-green" style="display:none;">📥 Đọc phiếu các BN đã tick</button>
              <span id="rp-grid-info" class="hisad-rp-note">Lọc lưới HIS hiện đủ BN của ca trực (ngày, số dòng/trang) rồi bấm Quét lưới.</span>
            </div>
            <div id="rp-grid-list" class="hisad-rp-list"></div>
          </div>

          <div class="hisad-rp-card">
            <div class="hisad-rp-h" style="color:#9a031e;">🕯 Tử vong &amp; 🚑 Chuyển viện</div>
            <div style="display:flex;flex-wrap:wrap;align-items:center;gap:12px;">
              <label class="hisad-rp-num" style="width:150px;color:#9a031e;">Số BN tử vong<input id="rp-tv-count" type="number" min="0" placeholder="0"></label>
              <label class="hisad-rp-num" style="width:150px;color:#9a031e;">Số BN chuyển tuyến<input id="rp-ct-count" type="number" min="0" placeholder="0"></label>
            </div>
          </div>

          <div class="hisad-rp-card">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">
              <div class="hisad-rp-h" style="margin:0;">Bệnh nhân nhập viện trong ca trực</div>
              <button id="hisad-clear-cases" class="hisad-btn hisad-btn-sm hisad-btn-red" title="Xóa danh sách ca trên máy này">Xóa</button>
            </div>
            <div id="hisad-cases-list"></div>
          </div>
        </div>
        <div id="hisad-log-line">[Sẵn sàng] Chọn bệnh nhân (cột đỏ) → chọn nhiệm vụ (cột xanh) → xem, sửa nội dung khung giữa → ▶ Bắt Đầu.</div>
      </div>
    `;
    document.body.appendChild(overlay);

    function thuGonPanel() {
      const pnl = overlay.querySelector('#hisad-rp-panel');
      if (pnl && pnl.style.display === 'block') { pnl.style.display = 'none'; overlay.querySelector('#hisad-mbody').style.display = ''; }
      overlay.style.display = 'none';
      const em = document.getElementById('hisad-e-menu'); if (em) em.style.display = 'none';
      try { HAD.emit('thuGon'); } catch (_) {}
    }
    overlay.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Escape') { e.preventDefault(); thuGonPanel(); }
    });
    const escDocs = new WeakSet();
    const onEscDoc = (e) => {
      if (e.key !== 'Escape' || overlay.style.display !== 'flex') return;
      const t = e.target, d = t && t.ownerDocument;
      if (d === document && t !== document.body && t !== document.documentElement && !overlay.contains(t)) return;
      e.preventDefault(); thuGonPanel();
    };
    const ganEsc = () => allDocs().forEach((d) => { if (escDocs.has(d)) return; escDocs.add(d); try { d.addEventListener('keydown', onEscDoc); } catch (_) {} });
    ganEsc(); setInterval(ganEsc, 1500);

    const el = (id) => overlay.querySelector('#' + id);

    const VITAL = [['mach', 'f-mach'], ['nhietDo', 'f-nhietdo'], ['haHigh', 'f-hah'], ['haLow', 'f-hal'],
                   ['spo2', 'f-spo2'], ['nhipTho', 'f-nhiptho'], ['canNang', 'f-cannang'], ['chieuCao', 'f-chieucao']];
    const curKieu = () => Number(el('hisad-f-kieu') && el('hisad-f-kieu').value) || 10;
    function vitalDefaults(kieu) {
      try { return (HAD.engine && HAD.engine.tplData) ? (HAD.engine.tplData(kieu) || {}) : {}; } catch (_) { return {}; }
    }
    function markVital(inp) { inp.classList.toggle('hisad-typed', !!String(inp.value || '').trim()); }
    function setVitalPlaceholders() {
      const d = vitalDefaults(curKieu());
      VITAL.forEach(([k, id]) => {
        const inp = el(id); if (!inp) return;
        const v = String(d[k] == null ? '' : d[k]).trim();
        inp.placeholder = v ? v + ' (mặc định)' : '(để trống)';
        inp.title = 'Để trống = dùng mặc định của kiểu chạy' + (v ? ' (' + v + ')' : ' (không điền)') + ' · nhập tay = dùng số này cho lần chạy này, chạy xong / đổi BN tự xoá';
        markVital(inp);
      });
    }
    function clearVitals() {
      let had = false;
      VITAL.forEach(([, id]) => { const inp = el(id); if (inp && inp.value) { had = true; inp.value = ''; } if (inp) markVital(inp); });
      return had;
    }
    VITAL.forEach(([, id]) => { const inp = el(id); if (inp) inp.addEventListener('input', () => markVital(inp)); });
    let vitalBN = '';
    HAD.on('bn', (x) => {
      const k = (x && (x.key || x.maBN)) || '';
      if (k && k !== vitalBN) { if (vitalBN && clearVitals()) log('  đã xoá sinh hiệu nhập tay (đổi bệnh nhân)'); vitalBN = k; }
    });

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
        chieuCao: el('f-chieucao').value.trim(),
        lyDoVaoVien: el('f-lydo').value,
        quaTrinhBenhLy: el('f-quatrinh').value,
        tienSuBanThan: el('f-tsbt').value,
        tienSuGiaDinh: el('f-tsgd').value
      };
      const d = vitalDefaults(curKieu());
      VITAL.forEach(([k]) => { if (!String(out[k] || '').trim()) out[k] = String(d[k] == null ? '' : d[k]).trim(); });
      return out;
    }

    function extractTemplateData() {
      const f = getFormData();
      const out = Object.assign({}, f, { icdChinh: f.icdChinh, icdPhu: f.icdPhu });
      VITAL.forEach(([k]) => { delete out[k]; });
      return out;
    }

    function loadTemplateToForm(line) {
      const d = (line && line.data) || {};
      el('f-tenmau').value = (line && line.name) || '';
      el('f-toanthan').value = d.khamToanThan || '';
      el('f-bophan').value = d.khamBoPhan || '';
      el('f-cdbandau').value = d.chanDoanBanDau || '';
      el('f-icdchinh').value = d.icdChinh || '';
      el('f-tenbenh').value = d.tenBenh || '';
      el('f-icdphu').value = d.icdPhu || '';
      clearVitals();
      el('f-lydo').value = d.lyDoVaoVien || '';
      el('f-quatrinh').value = d.quaTrinhBenhLy || '';
      el('f-tsbt').value = d.tienSuBanThan || '';
      el('f-tsgd').value = d.tienSuGiaDinh || '';
      renderClsTicks((line && line.cls) || []);
      fillKieuSelect(line ? line.kieu : 10);
      setVitalPlaceholders();
      icdRender();
    }

    function updateHaBadge() { }

    function refreshPatientInfo() {
      curPatient = readSelectedPatientFromGrid();
      el('hisad-p-mabn').textContent = curPatient.maBN || '(chưa chọn dòng trên lưới)';
      el('hisad-p-hoten').textContent = curPatient.hoTen ? ('— ' + curPatient.hoTen) : '';
      el('hisad-p-tuoi').value = curPatient.tuoi !== null ? curPatient.tuoi : '';
      el('hisad-p-dvt').value = ['Tuổi', 'Tháng', 'Ngày'].includes(curPatient.donViTuoi) ? curPatient.donViTuoi : 'Tuổi';
      updateHaBadge();
    }

    el('hisad-p-tuoi').oninput = updateHaBadge;
    el('hisad-p-dvt').onchange = updateHaBadge;
    el('f-clear-icdphu').onclick = () => { el('f-icdphu').value = ''; icdRender(); };
    const icdTen = (c) => { const t = HAD.engine && HAD.engine.ICD_NAME; return (t && t[String(c || '').trim().toUpperCase()]) || ''; };
    const icdPhuList = () => el('f-icdphu').value.split(/[,;\s]+/).map((x) => x.trim().toUpperCase()).filter(Boolean);
    function icdRender() {
      const c = el('f-icdchinh').value.trim().toUpperCase();
      const nm = el('hisad-icd-name'), tb = el('f-tenbenh');
      const t = icdTen(c);
      if (nm) {
        nm.className = 'hisad-icd-name' + (c && !t ? ' unk' : '');
        nm.textContent = !c ? '' : t ? '✔ ' + c + ' – ' + t : c + ': (chưa rõ tên – HIS tự lấy khi chạy)';
      }
      if (tb && t && (!tb.value.trim() || tb.dataset.auto === '1')) { tb.value = t; tb.dataset.auto = '1'; }
      const box = el('hisad-icd-chips');
      if (box) {
        box.innerHTML = '';
        icdPhuList().forEach((m, i) => {
          const chip = document.createElement('span');
          chip.className = 'hisad-icd-chip';
          chip.textContent = m + ' – ' + (icdTen(m) || '(chưa rõ tên)');
          const x = document.createElement('b'); x.textContent = '✖'; x.title = 'Xoá mã ' + m;
          x.onclick = () => { const a = icdPhuList(); a.splice(i, 1); el('f-icdphu').value = a.join(', '); icdRender(); };
          chip.appendChild(x); box.appendChild(chip);
        });
      }
    }
    el('f-icdchinh').addEventListener('input', icdRender);
    el('f-icdphu').addEventListener('input', icdRender);
    el('f-tenbenh').addEventListener('input', () => { el('f-tenbenh').dataset.auto = ''; });
    el('f-clear-icdphu').title = 'Xóa trắng bệnh kèm theo';

    function switchTab(t) {
      activeTab = t;
      overlay.querySelectorAll('.hisad-tab').forEach((x) => x.classList.toggle('active', x.dataset.tab === t));
      el('hisad-pane-kb').style.display = t === 'kb' ? '' : 'none';
    }
    overlay.querySelectorAll('.hisad-tab').forEach((t) => { t.onclick = () => switchTab(t.dataset.tab); });

    const BN_GRID = 'grdDSBenhNhan';
    let bnList = [], bnSrc = '', bnApi = false, bnLoading = false, bnBan = '';
    const curKey = () => (HAD.cur && HAD.cur.key) || '';
    const upK = (k) => String(k || '').toUpperCase();
    function gridEl() {
      for (const d of allDocs()) { const g = d.getElementById(BN_GRID); if (g && g.querySelector) return g; }
      return null;
    }
    function gridJq(g) {
      const w = g && g.ownerDocument.defaultView;
      let $ = w && (w.jQuery || w.$);
      if (!$ && g && g.ownerDocument === document) { try { $ = unsafeWindow.jQuery || unsafeWindow.$; } catch (_) {} }
      return typeof $ === 'function' ? $ : null;
    }
    function normRow(o, prefix) {
      const r = {};
      for (const [k, v] of Object.entries(o || {})) {
        let K = upK(k);
        if (prefix && K.startsWith(prefix)) K = K.slice(prefix.length);
        if (v == null || typeof v === 'object') continue;
        r[K] = String(v).replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
      }
      return r;
    }
    const pickF = (r, pats) => {
      for (const p of pats) for (const k of Object.keys(r)) if (p.test(k) && r[k] && r[k] !== '-') return r[k];
      return '';
    };
    function toItem(r) {
      const maBN = pickF(r, [/^MABENHNHAN$/, /^MABN$/]);
      const kb = pickF(r, [/^KHAMBENHID$/]), tn = pickF(r, [/^TIEPNHANID$/]);
      let tt = pickF(r, [/^TEN_?TRANGTHAI/, /^TRANGTHAI(KHAMBENH)?_?TEN/, /^TRANGTHAI(KHAMBENH)?$/]);
      if (!tt || /^-?\d+$/.test(tt)) {
        const x = pickF(r, [/^TEN_?XUTRI/, /^XUTRI$/]);
        tt = x && !/^-?\d+$/.test(x) ? x : '';
      }
      return {
        key: kb || tn || maBN, maBN, khamBenhId: kb, tiepNhanId: tn,
        benhNhanId: pickF(r, [/^BENHNHANID$/]), hoSoBenhAnId: pickF(r, [/^HOSOBENHANID$/]),
        hoTen: pickF(r, [/^TENBENHNHAN$/, /^HOTEN$/, /TENNGUOIBENH/]),
        gio: pickF(r, [/^THOIGIANBD$/, /^NGAYTIEPNHAN$/, /THOIGIANKHAM|NGAYKHAM|TIEPNHAN/]),
        ngaySinh: pickF(r, [/^NGAYSINH$/, /^NAMSINH$/]), trangThai: tt,
        st: phanLoaiTT(r, tt)
      };
    }
    function phanLoaiTT(r, tt) {
      const v = stripVN(tt).toUpperCase();
      if (/CHO KHAM/.test(v)) return 'cho';
      if (/DANG KHAM/.test(v)) return 'dang';
      if (/KET THUC|DA KHAM|HOAN THANH|XU TRI|CAP TOA|CHUYEN|NHAP VIEN|TRON VIEN|TU VONG|HEN|KHAC/.test(v)) return 'xong';
      const ma = pickF(r, [/^TRANGTHAIKHAMBENH$/, /^TRANGTHAI_?KB$/, /^TRANGTHAIID$/]);
      if (ma === '1') return 'cho';
      if (ma === '4') return 'dang';
      if (ma === '9') return 'xong';
      const xt = pickF(r, [/^XUTRIKHAMBENHID$/, /^XUTRIID$/]);
      if (xt && xt !== '0' && xt !== '-1') return 'xong';
      return '';
    }
    const TT_MAU = {
      cho:  { ten: 'Chờ khám',     icon: '⏳', bg: '#fff8e1', bd: '#ff8f00', fg: '#e65100' },
      dang: { ten: 'Đang khám',    icon: '🩺', bg: '#e8f5e9', bd: '#2e7d32', fg: '#1b5e20' },
      xong: { ten: 'Đã kết thúc',  icon: '✔',  bg: '#eceff1', bd: '#90a4ae', fg: '#546e7a' },
    };
    let bnLoc = '';
    const K_XONG_MO = 'hisad.bn.xongMo.v1';
    const clsSt = new Map();
    const clsKey = (x) => (x && (x.khamBenhId || x.key)) || '';
    const clsTip = (c) => (c.co >= c.tong ? '✅ Đã đủ kết quả CLS (' + c.co + '/' + c.tong + ')' : '⏳ Đã có ' + c.co + '/' + c.tong + ' kết quả CLS') + '\n' +
      c.ds.map((d) => (d.co ? '✔ ' : '⏳ ') + d.ten).join('\n');
    const K_CLS_BAO = 'hisad.cls.baoDu.v2', K_CLS_AM = 'hisad.cls.amBao.v1';
    const ngayNay = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
    function daBao() { const o = readJSON(K_CLS_BAO, {}) || {}; return o.ngay === ngayNay() ? o : { ngay: ngayNay(), ds: {} }; }
    function amBao() {
      if (!GM_getValue(K_CLS_AM, true)) return;
      try {
        const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
        const ac = new AC(), o = ac.createOscillator(), g = ac.createGain();
        o.type = 'sine'; o.frequency.value = 880; g.gain.setValueAtTime(0.0001, ac.currentTime);
        g.gain.exponentialRampToValueAtTime(0.25, ac.currentTime + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.6);
        o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + 0.65); setTimeout(() => { try { ac.close(); } catch (_) {} }, 1000);
      } catch (_) {}
    }
    let toastBox = null;
    function baoDuCLS(x, c) {
      if (!toastBox) {
        toastBox = document.createElement('div');
        toastBox.id = 'hisad-cls-toasts';
        toastBox.style.cssText = 'position:fixed;right:14px;bottom:14px;z-index:2147483647;display:flex;flex-direction:column;gap:6px;align-items:flex-end;';
        document.body.appendChild(toastBox);
      }
      while (toastBox.children.length >= 5) toastBox.firstChild.remove();
      const t = document.createElement('div');
      t.style.cssText = 'background:#2e7d32;color:#fff;border-radius:8px;padding:9px 14px;font:bold 13px Arial,sans-serif;box-shadow:0 6px 18px rgba(0,0,0,.35);cursor:pointer;max-width:360px;';
      t.title = 'Bấm để mở bảng và chọn BN này\n' + clsTip(c);
      t.innerHTML = '✅ ' + rpEsc(x.hoTen || x.maBN) + ' – đã đủ kết quả CLS (' + c.co + '/' + c.tong + ')<div style="font-weight:normal;font-size:11px;opacity:.9;margin-top:2px;">Bấm để mở bảng và chọn BN</div>';
      t.onclick = () => {
        t.remove();
        if (overlay.style.display !== 'flex') { const o = fab.querySelector('#hisad-open-ws'); if (o) o.click(); }
        const it = bnList.find((y) => clsKey(y) === clsKey(x)) || x;
        setTimeout(() => pickBN(it), 600);
      };
      toastBox.appendChild(t);
      setTimeout(() => { try { t.remove(); } catch (_) {} }, 10000);
      amBao();
      log('✅ ' + (x.hoTen || x.maBN) + ': đã đủ kết quả CLS (' + c.co + '/' + c.tong + ')');
    }
    let clsDangTra = false;
    async function traCLSDanhSach() {
      if (clsDangTra || typeof HAD.clsTomTat !== 'function') return;
      const ds = bnList.filter((x) => x.st === 'dang' && x.khamBenhId && x.benhNhanId);
      if (!ds.length) return;
      clsDangTra = true;
      try {
        for (const x of ds) {
          let c;
          try { c = await HAD.clsTomTat({ kb: x.khamBenhId, bn: x.benhNhanId, ten: x.hoTen }); } catch (e) { continue; }
          if (!c) continue;
          c.at = Date.now();
          clsSt.set(clsKey(x), c);
          if (c.tong && c.co >= c.tong) {
            const b = daBao();
            if (!(Number(b.ds[clsKey(x)]) >= c.tong)) { b.ds[clsKey(x)] = c.tong; writeJSON(K_CLS_BAO, b); baoDuCLS(x, c); }
          }
          await sleep(250);
        }
      } finally { clsDangTra = false; renderBN(); }
    }
    setInterval(() => { traCLSDanhSach().catch(() => {}); }, 2 * 60 * 1000);
    function khoaGio(g) {
      const m = /(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/.exec(String(g || ''));
      if (!m) { const t = /(\d{1,2}):(\d{2})(?::(\d{2}))?/.exec(String(g || '')); return t ? (+t[1]) * 3600 + (+t[2]) * 60 + (+t[3] || 0) : 9e15; }
      return Date.UTC(+m[3], +m[2] - 1, +m[1], +m[4] || 0, +m[5] || 0, +m[6] || 0) / 1000;
    }
    const K_TATCA_PD = 'hisad.bn.tatcaPD.v1';
    const ngayPD = () => new Date().toDateString();
    function ghiTatCaPD(g, $) {
      try {
        const p = $(g).jqGrid('getGridParam') || {};
        if (!p.url) return;
        const pd = {};
        for (const [k, v] of Object.entries(p.postData || {})) { const x = typeof v === 'function' ? v() : v; if (x == null || ['string', 'number', 'boolean'].includes(typeof x)) pd[k] = x; }
        writeJSON(K_TATCA_PD, { ngay: ngayPD(), url: p.url, mtype: p.mtype || 'GET', postData: pd, prmNames: p.prmNames || {},
          jsonReader: { root: p.jsonReader && typeof p.jsonReader.root === 'string' ? p.jsonReader.root : 'rows' }, sortname: p.sortname || '', sortorder: p.sortorder || 'asc' });
      } catch (_) {}
    }
    function docTatCaPD() { const o = readJSON(K_TATCA_PD, null); return o && o.ngay === ngayPD() && o.url ? o : null; }
    async function fetchGridApi(g, $, layMoi, nho) {
      const p = nho || $(g).jqGrid('getGridParam') || {};
      const recs = Number(p.records) || 0;
      const coSan = !nho && Array.isArray(p.data) && p.data.length && (String(p.datatype) === 'local' || p.data.length >= recs);
      if (coSan && !(layMoi && p.url)) return { rows: p.data, how: 'dữ liệu lưới' };
      if (!p.url || (!layMoi && String(p.datatype) === 'local')) return null;
      const pn = Object.assign({ page: 'page', rows: 'rows', sort: 'sidx', order: 'sord', search: '_search', nd: 'nd' }, p.prmNames || {});
      const data = {};
      for (const [k, v] of Object.entries(p.postData || {})) data[k] = typeof v === 'function' ? v() : v;
      data[pn.search] = false; data[pn.rows] = 1000; data[pn.sort] = p.sortname || ''; data[pn.order] = p.sortorder || 'asc';
      const all = [];
      let total = 1;
      for (let page = 1; page <= Math.min(total, 10); page++) {
        data[pn.page] = page; data[pn.nd] = Date.now();
        const res = await new Promise((ok, no) => $.ajax({
          url: p.url, type: p.mtype || 'GET', data, dataType: 'json', timeout: 20000,
          success: ok, error: (x, s, e) => no(new Error('HTTP ' + (x && x.status) + ' ' + (e || s || '')))
        }));
        const root = (p.jsonReader && typeof p.jsonReader.root === 'string') ? p.jsonReader.root : 'rows';
        const rows = res && (res[root] || res.rows);
        if (!Array.isArray(rows)) throw new Error('kết quả không đúng dạng');
        if (rows.length && Array.isArray(rows[0].cell)) return null;
        all.push(...rows);
        total = Number(res.total) || 1;
      }
      return { rows: all, how: 'API lưới' };
    }
    function domRows(g) {
      const $ = gridJq(g);
      const out = [];
      g.querySelectorAll('tr.jqgrow').forEach((tr) => {
        const o0 = {};
        tr.querySelectorAll('td[aria-describedby]').forEach((td) => { o0[td.getAttribute('aria-describedby')] = td.getAttribute('title') || td.textContent || ''; });
        const o = normRow(o0, upK(BN_GRID) + '_');
        try {
          if ($ && tr.id) {
            [$(g).jqGrid('getLocalRow', tr.id), $(g).jqGrid('getRowData', tr.id)].forEach((src) => {
              for (const [k, v] of Object.entries(normRow(src))) if (!o[k] && v) o[k] = v;
            });
          }
        } catch (_) {}
        out.push(o);
      });
      return out;
    }
    const coPopupKham = () => allDocs().some((d) => [...d.querySelectorAll('[id="dlgKhamifmView"], [id="dlgPhieuKBifmView"], iframe[src*="NGT02K002_KhamBenhHoiBenh"], iframe[src*="NGT02K005_phieukhambenh"]')].some(visible));
    const theMo = (t) => { if (!t) return false; const li = t.closest('li') || t; return [t, li].some((x) => x.classList.contains('active') || x.classList.contains('ui-tabs-active') || x.classList.contains('ui-state-active') || x.getAttribute('aria-selected') === 'true'); };
    const timThe = (sel) => { let tab = null; for (const d of allDocs()) { const t = d.querySelector(sel); if (t) { tab = t; if (visible(t)) break; } } return tab; };
    async function veDanhSachBN() {
      const t = timThe('#tabHanhChinhTab');
      if (!t) { log('⚠ Không thấy thẻ "Danh sách bệnh nhân" (#tabHanhChinhTab)'); return false; }
      if (theMo(t) && visible(gridEl() || t)) return true;
      clickEl(t.matches('a') ? t : (t.querySelector('a') || t));
      log('🗂 Bấm thẻ "Danh sách bệnh nhân" (#tabHanhChinhTab)');
      await sleep(600);
      return true;
    }
    let tatCaBan = '', tatCaMoi = false;
    async function veLuoiTatCa(tatCaLai) {
      tatCaBan = ''; tatCaMoi = false;
      if (HAD.engine && HAD.engine.isRunning()) { tatCaBan = 'đang chạy nhiệm vụ'; return false; }
      if (coPopupKham()) { tatCaBan = 'popup Khám / Phiếu KB đang mở'; log('ℹ Popup khám đang mở → không chuyển thẻ HIS, đọc lưới đang có'); return false; }
      await veDanhSachBN();
      if (!tatCaLai && theMo(timThe('#tabDSTatCa'))) return true;
      return bamTatCa();
    }
    async function bamTatCa() {
      if (HAD.engine && HAD.engine.isRunning()) return false;
      if (coPopupKham()) { log('ℹ Popup khám đang mở → không bấm thẻ "Tất cả", đọc lưới đang có'); return false; }
      let tab = null;
      for (const d of allDocs()) { const t = d.querySelector('#tabDSTatCa'); if (t) { tab = t; if (visible(t)) break; } }
      if (!tab) { log('⚠ Không thấy thẻ "Tất cả" (#tabDSTatCa) trên trang – đọc lưới đang có'); return false; }
      const daMo = theMo(tab);
      const a = tab.matches('a') ? tab : (tab.querySelector('a') || tab);
      let moi = await choLuoiTai(() => clickEl(a), daMo ? 1500 : 2500);
      log('🗂 Bấm thẻ "Tất cả" (#tabDSTatCa) – ' + (moi ? 'lưới đã tải lại' : daMo ? 'thẻ đang mở sẵn, lưới chưa tải lại' : 'tải lưới bệnh nhân'));
      if (!moi) moi = await epLuoiTaiLai(a);
      tatCaMoi = moi;
      await sleep(300);
      return true;
    }
    const loadEl = () => { for (const d of allDocs()) { const x = d.getElementById('load_' + BN_GRID); if (x) return x; } return null; };
    async function choLuoiTai(lam, choiMs) {
      const g0 = gridEl(), first = g0 && g0.querySelector('tr.jqgrow');
      lam();
      const t0 = Date.now();
      let thay = false;
      while (Date.now() - t0 < 15000) {
        await sleep(150);
        const l = loadEl(), ban = !!(l && visible(l));
        if (ban || (first && !first.isConnected)) thay = true;
        if (thay && !ban) break;
        if (!thay && Date.now() - t0 > choiMs) break;
      }
      return thay;
    }
    async function epLuoiTaiLai(aTatCa) {
      const g = gridEl(), $ = gridJq(g);
      let p = null; try { p = $ ? $(g).jqGrid('getGridParam') : null; } catch (_) { p = null; }
      if ($ && p && p.url && String(p.datatype) !== 'local') {
        const moi = await choLuoiTai(() => { try { $(g).trigger('reloadGrid'); } catch (_) {} }, 2500);
        log('🗂 ' + (moi ? 'Đã ra lệnh tải lại lưới "Tất cả"' : 'Lệnh tải lại lưới chưa thấy tác dụng'));
        if (moi) return true;
      }
      const cho = timThe('#tabChoKham');
      if (!cho) { log('⚠ Không thấy thẻ "Chờ khám" (#tabChoKham) để tải lại – đọc dữ liệu lưới đang có'); return false; }
      await choLuoiTai(() => clickEl(cho.matches('a') ? cho : (cho.querySelector('a') || cho)), 2500);
      if (coPopupKham() || (HAD.engine && HAD.engine.isRunning())) return false;
      const moi = await choLuoiTai(() => clickEl(aTatCa), 2500);
      log('🗂 Sang thẻ "Chờ khám" rồi về "Tất cả" – ' + (moi ? 'lưới đã tải lại' : 'chưa thấy lưới tải lại'));
      return moi;
    }
    async function loadBN() {
      if (bnLoading) return;
      bnLoading = true; renderBN();
      try { await veLuoiTatCa(true); } catch (e) { log('⚠ Chuyển về lưới "Tất cả" lỗi: ' + e.message); }
      bnLoading = false;
      const g = gridEl();
      if (!g) { bnList = []; bnSrc = '⚠ Không thấy lưới Khám bệnh (grdDSBenhNhan) trên trang.'; renderBN(); return; }
      bnLoading = true; renderBN();
      let rows = null, how = '', daNhoTC = false;
      const $ = gridJq(g);
      try {
        if ($) {
          const laTatCa = theMo(timThe('#tabDSTatCa')), nho = laTatCa ? null : docTatCaPD();
          let r = null;
          if (nho) { try { r = await fetchGridApi(g, $, true, nho); if (r) { r.how = 'API thẻ Tất cả (đã nhớ)'; daNhoTC = true; } } catch (e) { log('⚠ Đọc danh sách Tất cả đã nhớ chưa được (' + e.message + ')'); r = null; } }
          if (!r) { r = await fetchGridApi(g, $, !tatCaMoi && !tatCaBan); if (r && laTatCa) ghiTatCaPD(g, $); }
          if (r) { rows = r.rows.map((x) => normRow(x)); how = r.how; }
        }
      } catch (e) { log('⚠ Gọi API lưới Khám bệnh chưa được (' + e.message + ') → đọc lưới đang hiện'); }
      const dom = domRows(g);
      if (!rows) { rows = dom; how = 'lưới đang hiện'; }
      else {
        const byK = new Map(dom.map((d) => [d.KHAMBENHID || d.MABENHNHAN, d]));
        rows = rows.map((r) => Object.assign({}, r, byK.get(r.KHAMBENHID || r.MABENHNHAN) || {}));
      }
      const seen = new Set();
      bnList = rows.map(toItem).filter((x) => x.key && !seen.has(x.key) && seen.add(x.key));
      bnApi = how !== 'lưới đang hiện';
      bnSrc = `${bnList.length} BN · ${how}` + (bnApi ? '' : ' (chỉ trang lưới đang mở)') + ' · tải lúc ' + new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', hour12: false });
      bnBan = daNhoTC ? '' : tatCaBan;
      bnLoading = false;
      if (HAD.cur) { const k = bnList.find((x) => x.key === HAD.cur.key); if (k) HAD.cur = k; }
      renderBN();
      kiemTraKetThuc();
      setTimeout(() => { traCLSDanhSach().catch(() => {}); }, 300);
    }
    function renderBN() {
      const box = el('hisad-bn-list');
      if (!box) return;
      const q = stripVN(el('hisad-bn-q').value);
      el('hisad-bn-cnt').textContent = bnList.length ? '(' + bnList.length + ')' : '';
      {
        const inf = el('hisad-bn-info'), vang = !bnLoading && !!bnBan;
        inf.textContent = bnLoading ? '⏳ Đang tải…' : (vang ? '⚠ Chưa về thẻ Tất cả của HIS (' + bnBan + ') – danh sách có thể chưa mới, xong thì bấm 🔄 · ' : '') + bnSrc;
        inf.style.background = vang ? '#fff59d' : '';
        inf.style.color = vang ? '#e65100' : '';
        inf.style.fontWeight = vang ? 'bold' : '';
      }
      const lg = el('hisad-bn-legend');
      if (lg) {
        const dem = { cho: 0, dang: 0, xong: 0, '': 0 };
        bnList.forEach((x) => { dem[x.st || ''] = (dem[x.st || ''] || 0) + 1; });
        lg.innerHTML = ['cho', 'dang', 'xong'].map((k) => { const m = TT_MAU[k];
          return `<span data-st="${k}" title="Bấm để chỉ hiện ${m.ten} (bấm lại = hiện tất cả)" style="cursor:pointer;display:inline-block;margin:0 3px 3px 0;padding:1px 6px;border-radius:10px;border:1px solid ${m.bd};background:${bnLoc === k ? m.bd : m.bg};color:${bnLoc === k ? '#fff' : m.fg};font-weight:bold;">${m.icon} ${m.ten} ${dem[k]}</span>`; }).join('') +
          (dem[''] ? `<span title="Không đọc được trạng thái" style="color:#78909c;">? ${dem['']}</span>` : '');
        lg.querySelectorAll('[data-st]').forEach((sp) => { sp.style.cursor = 'default'; sp.title = 'Số BN ' + (TT_MAU[sp.dataset.st] ? TT_MAU[sp.dataset.st].ten : ''); });
        bnLoc = '';
      }
      const THU_TU = { cho: 0, dang: 1, '': 2, xong: 3 };
      let list = bnList.map((x, i) => ({ x, i }));
      if (q) list = list.filter(({ x }) => stripVN(x.hoTen + ' ' + x.maBN).includes(q));
      if (bnLoc) list = list.filter(({ x }) => x.st === bnLoc);
      list.sort((a, b) => (THU_TU[a.x.st || ''] - THU_TU[b.x.st || '']) || (khoaGio(a.x.gio) - khoaGio(b.x.gio)) || (a.i - b.i));
      list = list.map(({ x }) => x);
      box.innerHTML = '';
      if (!list.length) {
        box.innerHTML = `<div style="color:#78909c;font-size:12px;">${bnLoading ? '⏳ Đang tải…' : bnList.length ? 'Không có BN khớp ô tìm / bộ lọc.' : 'Chưa có BN. Lọc lưới Khám bệnh của HIS (ngày, phòng) rồi bấm 🔄.'}</div>`;
        return;
      }
      const xongMo = !!bnLoc || !!q || !!GM_getValue(K_XONG_MO, false);
      let daKe = false;
      list.forEach((x) => {
        if (x.st === 'xong' && !daKe) {
          daKe = true;
          const nXong = list.filter((y) => y.st === 'xong').length, mx = TT_MAU.xong;
          const hd = document.createElement('div');
          hd.style.cssText = `margin:8px 0 5px;padding:3px 6px;border-top:2px solid ${mx.bd};color:${mx.fg};font-weight:bold;font-size:12px;cursor:pointer;user-select:none;`;
          hd.title = 'Bấm để mở / thu gọn nhóm Đã kết thúc khám';
          hd.textContent = (xongMo ? '▾ ' : '▸ ') + mx.icon + ' Đã kết thúc khám (' + nXong + ')';
          hd.onclick = () => { GM_setValue(K_XONG_MO, !GM_getValue(K_XONG_MO, false)); renderBN(); };
          box.appendChild(hd);
        }
        if (x.st === 'xong' && !xongMo && x.key !== curKey()) return;
        const div = document.createElement('div');
        const m = TT_MAU[x.st] || null, act = x.key === curKey();
        div.className = 'hisad-item' + (act ? ' active' : '');
        div.title = 'Bấm để chọn BN này trên lưới HIS' + (m ? ' · ' + m.ten : '');
        if (m && !act) { div.style.background = m.bg; div.style.borderColor = m.bd; div.style.boxShadow = 'inset 4px 0 0 ' + m.bd; }
        else if (m) div.style.boxShadow = 'inset 4px 0 0 ' + m.bd + ', 0 0 0 2px #1565c0';
        const c = clsSt.get(clsKey(x));
        const huy = !c || !c.tong ? '' : c.co >= c.tong
          ? `<span class="hisad-cls-badge" title="${rpEsc(clsTip(c))}" style="margin-left:5px;color:#2e7d32;font-size:14px;">✅</span>`
          : `<span class="hisad-cls-badge" title="${rpEsc(clsTip(c))}" style="margin-left:5px;color:#e65100;font-size:11px;font-weight:bold;white-space:nowrap;">⏳ ${c.co}/${c.tong}</span>`;
        div.innerHTML = `<div style="font-weight:bold;${x.st === 'xong' ? 'color:#546e7a;' : ''}">${rpEsc(x.hoTen || '(không tên)')}${huy}</div>
          <div class="hisad-item-sub">${rpEsc(x.maBN || '—')}${x.gio ? ' · ' + rpEsc(x.gio) : ''}</div>
          ${m || x.trangThai ? `<div class="hisad-item-sub" style="color:${m ? m.fg : '#6a1b9a'};font-weight:bold;">${m ? m.icon + ' ' : ''}${rpEsc(x.trangThai || (m ? m.ten : ''))}</div>` : ''}`;
        div.onclick = () => pickBN(x);
        box.appendChild(div);
      });
      const act = box.querySelector('.hisad-item.active');
      if (act) try { act.scrollIntoView({ block: 'nearest' }); } catch (_) {}
    }
    function gridRowFor(g, x) {
      const cellOf = (tr, n) => { const td = tr.querySelector(`td[aria-describedby="${BN_GRID}_${n}"]`); return td ? (td.getAttribute('title') || td.textContent || '').trim() : ''; };
      return [...g.querySelectorAll('tr.jqgrow')].find((tr) => (x.khamBenhId && cellOf(tr, 'KHAMBENHID') === x.khamBenhId) ||
        (!x.khamBenhId && x.maBN && (cellOf(tr, 'MABENHNHAN') === x.maBN || cellOf(tr, 'MABN') === x.maBN))) || null;
    }
    async function selectGridRowFor(x) {
      const g = gridEl();
      if (!g) throw new Error('Không thấy lưới Khám bệnh trên trang HIS.');
      let tr = gridRowFor(g, x);
      if (!tr && bnApi) {
        const $ = gridJq(g);
        const p = $ ? $(g).jqGrid('getGridParam') : null;
        const idx = bnList.indexOf(x);
        if ($ && p && idx >= 0) {
          const page = Math.floor(idx / (Number(p.rowNum) || 20)) + 1;
          if (page !== Number(p.page)) {
            log(`↪ Chuyển lưới HIS sang trang ${page} để chọn ${x.hoTen}`);
            $(g).jqGrid('setGridParam', { page }).trigger('reloadGrid');
            try { tr = await waitUntil(() => gridRowFor(g, x), 8000, 'dòng BN trên lưới'); } catch (_) { tr = null; }
          }
        }
      }
      if (!tr) throw new Error(`Không thấy ${x.hoTen || x.maBN} ở trang lưới HIS đang hiện – chuyển trang / lọc lưới HIS tới BN này rồi bấm lại.`);
      const td = [...tr.querySelectorAll('td')].find((c) => visible(c) && (c.textContent || '').trim() && !c.querySelector('input')) || tr.querySelector('td');
      clickEl(td);
      try {
        const $ = gridJq(g);
        if ($ && tr.id && tr.getAttribute('aria-selected') !== 'true') $(g).jqGrid('setSelection', tr.id, true);
      } catch (_) {}
      try { await waitUntil(() => tr.getAttribute('aria-selected') === 'true' || tr.classList.contains('ui-state-highlight'), 4000, 'chọn dòng'); } catch (_) {}
      await sleep(250);
    }
    function kiemTraKetThuc() {
      if (!HAD.cur || (HAD.engine && HAD.engine.isRunning())) return false;
      const k = bnList.find((x) => x.key === HAD.cur.key);
      if (!k || k.st !== 'xong') return false;
      log(`✔ ${k.hoTen || k.maBN} đã Kết thúc khám → bỏ chọn bệnh nhân và nhiệm vụ`);
      HAD.cur = null;
      renderBN();
      try { boChonNhiemVu(); } catch (e) { console.error(e); }
      try { HAD.emit('bnClear', k); } catch (_) {}
      return true;
    }
    let choKT = null;
    setInterval(async () => {
      if (!choKT) return;
      if (Date.now() > choKT.until) { choKT = null; return; }
      if ((HAD.engine && (HAD.engine.isRunning() || HAD.engine.isPaused())) || coPopupKham() || bnLoading) return;
      const keep = HAD.cur; choKT = null;
      await loadBN();
      if (HAD.cur && keep && HAD.cur.key === keep.key) {
        try { await selectGridRowFor(HAD.cur); refreshPatientInfo(); } catch (e) { log('⚠ ' + e.message); }
      }
    }, 2000);
    async function pickBN(x) {
      if (HAD.engine && HAD.engine.isRunning()) { alert('Đang chạy một nhiệm vụ – chờ xong hoặc bấm ⏹ Dừng rồi mới đổi bệnh nhân.'); return; }
      const doiBN = !HAD.cur || HAD.cur.key !== x.key;
      HAD.cur = x;
      if (doiBN && !(HAD.engine && HAD.engine.isPaused())) { try { boChonNhiemVu(); } catch (e) { console.error(e); } }
      renderBN();
      try { await veLuoiTatCa(false); } catch (e) { log('⚠ Chuyển về lưới "Tất cả" lỗi: ' + e.message); }
      try { await selectGridRowFor(x); log(`👤 Đã chọn trên lưới HIS: ${x.hoTen} (${x.maBN})`); }
      catch (e) { log('⚠ ' + e.message); alert('⚠ ' + e.message); }
      refreshPatientInfo();
      HAD.emit('bn', x);
    }
    function onHisRowPicked() {
      const p = readSelectedPatientFromGrid();
      if (!p.maBN) return;
      const k = bnList.find((x) => (p.khamBenhId && x.khamBenhId === p.khamBenhId) || (!p.khamBenhId && x.maBN === p.maBN));
      const it = k || { key: p.khamBenhId || p.maBN, maBN: p.maBN, hoTen: p.hoTen, khamBenhId: p.khamBenhId || '', hoSoBenhAnId: p.hoSoBenhAnId || '', tiepNhanId: '', benhNhanId: '', gio: '', trangThai: '' };
      if (HAD.cur && HAD.cur.key === it.key) return;
      HAD.cur = it;
      if (!running && !(HAD.engine && (HAD.engine.isRunning() || HAD.engine.isPaused()))) { try { boChonNhiemVu(); } catch (e) { console.error(e); } }
      renderBN();
      HAD.emit('bn', it);
    }
    el('hisad-bn-reload').onclick = () => loadBN();
    const veNutAm = () => { const b = el('hisad-bn-am'); if (b) { const on = !!GM_getValue(K_CLS_AM, true); b.textContent = on ? '🔔' : '🔕'; b.title = 'Âm báo khi BN đủ kết quả CLS: ' + (on ? 'BẬT' : 'TẮT') + ' (bấm để đổi)'; } };
    el('hisad-bn-am').onclick = () => { GM_setValue(K_CLS_AM, !GM_getValue(K_CLS_AM, true)); veNutAm(); if (GM_getValue(K_CLS_AM, true)) amBao(); };
    veNutAm();
    el('hisad-bn-q').oninput = () => renderBN();

    const K_LINES = 'hisad.lines.v1', K_LINE_SEQ = 'hisad.lines.seq.v1';
    let selLineNo = Number(uiState.lineNo) || 0;
    let engState = { idx: -1, st: 'idle', key: '', running: false, name: '' };
    function getLines() {
      let a = readJSON(K_LINES, null);
      if (!Array.isArray(a) || !a.length) {
        if (!HAD.engine) return [];
        a = HAD.engine.seeds();
        writeJSON(K_LINES, a);
        log('ℹ Đã tạo ' + a.length + ' nhiệm vụ mẫu từ Phòng Khám 105.');
        GM_setValue('hisad.lines.k15.v1', 1);
      }
      if (!GM_getValue('hisad.lines.k15.v1', 0) && HAD.engine && HAD.engine.TPL[15]) {
        GM_setValue('hisad.lines.k15.v1', 1);
        if (!a.some((l) => Number(l.kieu) === 15)) {
          const sd = HAD.engine.seeds().find((x) => x.kieu === 15);
          if (sd) { sd.no = nextNo(a); a.push(sd); writeJSON(K_LINES, a); log('ℹ Đã thêm nhiệm vụ «' + sd.name + '» vào cuối cột xanh.'); }
        }
      }
      return a;
    }
    function syncLockNos(a) {
      if (!HAD.engine) return;
      HAD.engine.setLockNos((a || getLines()).filter((l) => HAD.engine.KIEU_LOCK.includes(Number(l.kieu))).map((l) => l.no));
    }
    function saveLines(a) { writeJSON(K_LINES, a); syncLockNos(a); }
    function nextNo(a) {
      const n = Math.max(Number(readJSON(K_LINE_SEQ, 100)) || 100, ...a.map((l) => Number(l.no) || 0)) + 1;
      writeJSON(K_LINE_SEQ, n);
      return n;
    }
    const kieuOf = (n) => ((HAD.engine && HAD.engine.KIEU.find((k) => k.n === Number(n))) || { n, ten: 'Kiểu ' + n });
    const curLine = () => getLines().find((l) => l.no === selLineNo) || null;
    let lockSig = '';
    let tipCLS = null, tipHen = 0, tipXY = { x: 0, y: 0 };
    function veTipCLS(l, info) {
      const E = HAD.engine, cls = Array.isArray(l.cls) ? l.cls : [];
      const ten = Object.fromEntries((E.CLS_LIST || []).map((x) => [x[0], x]));
      let h = `<div style="font-weight:bold;color:#1b5e20;margin-bottom:3px;">🧪 ${rpEsc(l.name)}`;
      if (!info.cls) {
        h += '</div><div style="color:#546e7a;">' + (info.mau ? 'Chỉ định CLS theo phiếu mẫu ' + rpEsc(info.mau) : 'Nhiệm vụ này không chỉ định CLS') + '</div>';
      } else if (!cls.length) {
        h += '</div><div style="color:#e65100;font-weight:bold;">⚠ Chưa tick CLS nào</div>';
      } else {
        h += ` – ${cls.length} dịch vụ CLS</div>`;
        const nhom = [];
        cls.forEach((c) => { const x = ten[c] || [c, c]; const g = E.clsGroup ? E.clsGroup(x) : ''; let o = nhom.find((n) => n.g === g); if (!o) nhom.push(o = { g, ds: [] }); o.ds.push(x[1]); });
        const thuTu = [...new Set((E.CLS_LIST || []).map((x) => (E.clsGroup ? E.clsGroup(x) : '')))];
        nhom.sort((a, b) => thuTu.indexOf(a.g) - thuTu.indexOf(b.g));
        nhom.forEach((n) => { h += `<div style="font-weight:bold;color:#0d47a1;margin-top:3px;">${rpEsc(n.g)}</div>` + n.ds.map((t) => `<div style="padding-left:8px;">• ${rpEsc(t)}</div>`).join(''); });
      }
      h += '<div style="margin-top:5px;padding-top:3px;border-top:1px solid #c8e6c9;font-size:10px;color:#78909c;">Chuột trái: chọn nhiệm vụ · Chuột phải: đổi tên, nhân bản, lên/xuống, xoá</div>';
      return h;
    }
    function datViTriTip() {
      if (!tipCLS) return;
      const r = tipCLS.getBoundingClientRect();
      let x = tipXY.x + 16, y = tipXY.y + 14;
      if (x + r.width > window.innerWidth - 6) x = Math.max(6, tipXY.x - r.width - 12);
      if (y + r.height > window.innerHeight - 6) y = Math.max(6, window.innerHeight - r.height - 6);
      tipCLS.style.left = x + 'px'; tipCLS.style.top = y + 'px';
    }
    function hienTipCLS(l, info, e) {
      clearTimeout(tipHen);
      tipXY = { x: e.clientX, y: e.clientY };
      tipHen = setTimeout(() => {
        if (!tipCLS) {
          tipCLS = document.createElement('div');
          tipCLS.id = 'hisad-tip-cls';
          tipCLS.style.cssText = 'position:fixed;z-index:2147483647;max-width:380px;background:#fff;border:2px solid #2e7d32;border-radius:7px;padding:7px 10px;font:12px/1.45 Arial,sans-serif;color:#263238;box-shadow:0 6px 18px rgba(0,0,0,.3);pointer-events:none;';
          document.body.appendChild(tipCLS);
        }
        tipCLS.innerHTML = veTipCLS(l, info);
        tipCLS.style.display = 'block';
        datViTriTip();
      }, 450);
    }
    function diTipCLS(e) { tipXY = { x: e.clientX, y: e.clientY }; if (tipCLS && tipCLS.style.display === 'block') datViTriTip(); }
    function anTipCLS() { clearTimeout(tipHen); if (tipCLS) tipCLS.style.display = 'none'; }
    function renderLines() {
      anTipCLS();
      const box = el('hisad-ln-list');
      if (!box) return;
      const lines = getLines();
      box.innerHTML = '';
      if (!lines.length) { box.innerHTML = '<div style="color:#78909c;font-size:12px;">Bộ máy nhiệm vụ chưa sẵn sàng – tải lại trang.</div>'; return; }
      const E = HAD.engine;
      const sig = [];
      lines.forEach((l, i) => {
        const info = E.kieuInfo(l.kieu);
        const on = engState.idx === l.no && engState.st !== 'idle';
        const suf = on ? ({ run: ' ⏳', ok: ' ✔', err: ' ✖', pause: ' ⏸ ' + engState.key }[engState.st] || '') : '';
        const left = E.lockLeft(l.no);
        sig.push(left > 0 ? Math.ceil(left / 1000) : 0);
        const d = l.data || {};
        const div = document.createElement('div');
        div.className = 'hisad-item' + (l.no === selLineNo ? ' active' : '');
        div.onmouseenter = (e) => hienTipCLS(l, info, e);
        div.onmousemove = (e) => diTipCLS(e);
        div.onmouseleave = anTipCLS;
        if (on) div.style.background = { run: '#c8e6c9', ok: '#81c784', err: '#ef9a9a', pause: '#ffcc80' }[engState.st] || '';
        else if (rbErrNo === l.no) div.style.background = '#ef9a9a';
        const clsTxt = info.cls ? (l.cls && l.cls.length ? `CLS: ${l.cls.length} dịch vụ` : '<span style="color:#e65100;">CLS: chưa tick</span>')
          : info.mau ? `CLS: phiếu mẫu ${info.mau}` : '';
        div.innerHTML = `
          <div style="font-weight:bold;display:flex;justify-content:space-between;gap:4px;"><span>${rpEsc(l.name)}${suf}</span>${left > 0 ? `<span style="color:#c62828;font-size:11px;white-space:nowrap;" title="Khoá chéo 75 giây">🔒 ${Math.ceil(left / 1000)}s</span>` : ''}</div>
          <div class="hisad-item-sub">${info.icd ? `ICD: <b style="color:#d50000;">${rpEsc(d.icdChinh || '—')}</b>` : ''}${info.icd && clsTxt ? ' • ' : ''}${clsTxt}</div>
          <div class="hisad-item-sub" style="color:#1565c0;" title="${rpEsc(kieuOf(l.kieu).ten)}">⚙ Kiểu ${l.kieu}${E.KIEU_LOCK.includes(Number(l.kieu)) ? ' · khoá chéo' : ''}</div>`;
        div.onclick = () => { anTipCLS(); closeLineMenu(); selectLine(l.no); };
        div.oncontextmenu = (e) => { anTipCLS(); e.preventDefault(); e.stopPropagation(); openLineMenu(e, l, i); };
        box.appendChild(div);
      });
      lockSig = sig.join(',');
      capNhatNutBatDau();
    }
    setInterval(() => {
      if (overlay.style.display !== 'flex' || !HAD.engine) return;
      const s = getLines().map((l) => { const x = HAD.engine.lockLeft(l.no); return x > 0 ? Math.ceil(x / 1000) : 0; }).join(',');
      if (s !== lockSig) renderLines();
    }, 1000);

    function boChonNhiemVu() {
      selLineNo = 0;
      writeJSON(K_UI, { lineNo: 0 });
      loadTemplateToForm(null);
      renderLines();
      refreshPatientInfo();
      const lg = document.getElementById('hisad-log-line'); if (lg) lg.textContent = 'Chọn bệnh nhân (cột đỏ) và nhiệm vụ (cột xanh) → ▶ Bắt Đầu.';
    }
    function capNhatNutBatDau() {
      const b = el('hisad-run'); if (!b) return;
      const E = HAD.engine, ok = !!curLine() || !!(E && (E.isPaused() || E.isRunning()));
      b.disabled = !ok; b.style.opacity = ok ? '' : '0.45'; b.style.cursor = ok ? '' : 'not-allowed';
      b.title = ok ? 'Bắt đầu nhiệm vụ đang chọn cho BN đang chọn (Ctrl bấm nhanh = tạm dừng, F9 = chạy tiếp)' : 'Chọn 1 nhiệm vụ ở cột xanh trước';
    }
    function selectLine(no) {
      const l = getLines().find((x) => x.no === no);
      if (!l) return;
      if (rbErrNo && rbErrNo !== no) rbErrNo = 0;
      selLineNo = no;
      writeJSON(K_UI, { lineNo: selLineNo });
      loadTemplateToForm(l);
      renderLines();
      log(`Đã chọn nhiệm vụ "${l.name}" – xem, sửa nội dung rồi bấm ▶ Bắt Đầu.`);
    }

    function closeLineMenu() {
      const old = document.getElementById('hisad-ctx-menu');
      if (old) old.remove();
    }
    document.addEventListener('click', closeLineMenu);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeLineMenu(); });
    function openLineMenu(ev, l, idx) {
      closeLineMenu();
      const menu = document.createElement('div');
      menu.id = 'hisad-ctx-menu';
      const lines = getLines();
      menu.innerHTML = `
        <div class="hisad-ctx-hdr">⚙ ${rpEsc(l.name)}</div>
        <div class="hisad-ctx-item" data-act="ren">✎ Đổi tên</div>
        <div class="hisad-ctx-item" data-act="dup">⧉ Nhân bản</div>
        <div class="hisad-ctx-item ${idx > 0 ? '' : 'disabled'}" data-act="up">▲ Lên</div>
        <div class="hisad-ctx-item ${idx < lines.length - 1 ? '' : 'disabled'}" data-act="down">▼ Xuống</div>
        <div class="hisad-ctx-div"></div>
        <div class="hisad-ctx-item" data-act="seed">↺ Thêm lại 14 nhiệm vụ mẫu P105</div>
        <div class="hisad-ctx-div"></div>
        <div class="hisad-ctx-item danger" data-act="del">🗑 Xoá nhiệm vụ</div>`;
      document.body.appendChild(menu);
      const w = menu.offsetWidth || 230, h = menu.offsetHeight || 200;
      menu.style.left = Math.min(ev.clientX, window.innerWidth - w - 6) + 'px';
      menu.style.top = Math.min(ev.clientY, window.innerHeight - h - 6) + 'px';
      menu.addEventListener('click', (e) => e.stopPropagation());
      menu.querySelectorAll('.hisad-ctx-item').forEach((it) => {
        it.onclick = () => {
          if (it.classList.contains('disabled')) return;
          const act = it.dataset.act;
          closeLineMenu();
          const a = getLines();
          const i = a.findIndex((x) => x.no === l.no);
          if (i < 0) return;
          if (act === 'ren') {
            const ten = (prompt('Tên mới cho nhiệm vụ:', a[i].name) || '').trim();
            if (!ten) return;
            a[i].name = ten; saveLines(a);
            if (selLineNo === l.no) el('f-tenmau').value = ten;
            log(`✎ Đổi tên dòng thành "${ten}"`);
          } else if (act === 'dup') {
            const c = JSON.parse(JSON.stringify(a[i]));
            c.no = nextNo(a); c.name = a[i].name + ' (bản sao)';
            a.splice(i + 1, 0, c); saveLines(a);
            log(`⧉ Đã nhân bản "${a[i].name}"`);
          } else if (act === 'up' || act === 'down') {
            const j = act === 'up' ? i - 1 : i + 1;
            if (j < 0 || j >= a.length) return;
            [a[i], a[j]] = [a[j], a[i]]; saveLines(a);
          } else if (act === 'seed') {
            if (!confirm('Thêm lại 14 nhiệm vụ mẫu của Phòng Khám 105 vào cuối danh sách?\n(Các nhiệm vụ đang có giữ nguyên.)')) return;
            HAD.engine.seeds().forEach((s) => { s.no = nextNo(a); a.push(s); });
            saveLines(a);
            log('↺ Đã thêm lại 14 nhiệm vụ mẫu P105.');
          } else if (act === 'del') {
            if (!confirm(`Xoá nhiệm vụ "${a[i].name}"?`)) return;
            a.splice(i, 1); saveLines(a);
            if (selLineNo === l.no) selLineNo = 0;
            log(`🗑 Đã xoá dòng "${l.name}"`);
          }
          renderLines();
        };
      });
    }

    function renderClsTicks(sel) {
      const box = el('hisad-cls-ticks');
      if (!box || !HAD.engine) return;
      const on = new Set(sel || []);
      const E = HAD.engine, groups = [];
      E.CLS_LIST.forEach((x) => { const g = E.clsGroup(x); let o = groups.find((y) => y.g === g); if (!o) groups.push(o = { g, items: [] }); o.items.push(x); });
      box.innerHTML = groups.map((o, gi) => `<div class="hisad-cls-g"><span>${rpEsc(o.g)}</span><label><input type="checkbox" data-gall="${gi}"> Chọn cả nhóm</label></div>`
        + o.items.map(([c, t, g]) => `<label title="${rpEsc(c)}"><input type="checkbox" data-g="${gi}" value="${rpEsc(c)}" ${on.has(c) ? 'checked' : ''}><span>${rpEsc(t)}${g && g !== 'Nhóm Chất Gây Nghiện' ? ' <span class="hisad-hd-tag">(HĐ)</span>' : ''}</span></label>`).join('')).join('');
      const syncAll = () => box.querySelectorAll('[data-gall]').forEach((a) => {
        const cs = [...box.querySelectorAll(`input[data-g="${a.dataset.gall}"]`)];
        a.checked = cs.length > 0 && cs.every((c) => c.checked);
      });
      box.querySelectorAll('[data-gall]').forEach((a) => { a.onchange = () => { box.querySelectorAll(`input[data-g="${a.dataset.gall}"]`).forEach((c) => { c.checked = a.checked; }); }; });
      box.querySelectorAll('input[data-g]').forEach((c) => { c.addEventListener('change', syncAll); });
      syncAll();
    }
    const getClsTicks = () => [...el('hisad-cls-ticks').querySelectorAll('input[type=checkbox][data-g]:checked')].map((x) => x.value);
    el('hisad-cls-common').onclick = () => renderClsTicks(Array.from(new Set(getClsTicks().concat(HAD.engine ? HAD.engine.CLS_COMMON : []))));
    el('hisad-cls-none').onclick = () => renderClsTicks([]);
    el('hisad-cls-396k').onclick = () => renderClsTicks(Array.from(new Set(getClsTicks().concat(HAD.engine ? HAD.engine.CLS_396K : []))));

    function fillKieuSelect(n) {
      const s = el('hisad-f-kieu');
      if (!s || !HAD.engine) return;
      s.innerHTML = HAD.engine.KIEU.map((k) => `<option value="${k.n}">${k.n}. ${rpEsc(k.ten)}</option>`).join('');
      s.value = String(n || 10);
      updateKieuHint();
    }
    function updateKieuSteps(n) {
      const kb = HAD.engine && HAD.engine.KIEU_BUOC && HAD.engine.KIEU_BUOC[n];
      const ol = el('hisad-kieu-list'), tg = el('hisad-kieu-tag');
      if (!ol) return;
      const b = kb ? kb.b.slice() : ['(chưa có mô tả cho kiểu ' + n + ')'];
      if (Number(n) !== 7) b.unshift('B0 – Vào khám: Danh sách bệnh nhân → Tất cả → thẻ Đang khám → chọn BN (chưa có thì thẻ Chờ khám → nhấp đúp → về Đang khám)');
      ol.innerHTML = b.map((x) => `<li>${rpEsc(x)}</li>`).join('');
      if (tg) tg.textContent = kb && kb.tag ? kb.tag : '';
    }
    function updateKieuHint() {
      if (!HAD.engine) return;
      const n = Number(el('hisad-f-kieu').value) || 10;
      updateKieuSteps(n);
      const info = HAD.engine.kieuInfo(n);
      el('hisad-kieu-hint').textContent = info.kham ? '' : '⚠ Kiểu chạy này không điền nội dung khám – các ô dưới chỉ để tham khảo.';
      el('hisad-cls-note').textContent = info.cls ? '' : info.mau ? `(kiểu này chỉ định theo phiếu mẫu ${info.mau}, không dùng ô tick)` : '(kiểu này không có bước chỉ định CLS)';
      el('hisad-cls-ticks').style.opacity = info.cls ? '1' : '.45';
    }
    el('hisad-f-kieu').onchange = () => { updateKieuHint(); setVitalPlaceholders(); };

    const rpPanel = el('hisad-rp-panel');
    const rpIsOpen = () => rpPanel.style.display === 'block';
    function openReportPanel(opts = {}) {
      el('hisad-mbody').style.display = 'none';
      rpPanel.style.display = 'block';
      renderCases();
      if (canSync()) syncNow('manual').catch(() => {});
      if (!opts.noScan && !running) {
        try { if (mainGridRows().length) el('rp-grid-scan').onclick(); } catch (e) { log('⚠ Tự quét lưới chưa được: ' + e.message); }
      }
    }
    function closeReportPanel() {
      rpPanel.style.display = 'none';
      el('hisad-mbody').style.display = '';
    }
    el('hisad-btn-report').onclick = () => (rpIsOpen() ? closeReportPanel() : openReportPanel());
    el('rp-close').onclick = closeReportPanel;
    el('rp-sync-now').onclick = async () => {
      if (!canSync()) { alert('Máy đang ở chế độ Khách (hoặc tài khoản chưa có Mã ghi) — chỉ dùng dữ liệu trên máy này.\nĐăng nhập tài khoản có Mã ghi để đồng bộ nhiều máy.'); return; }
      el('hisad-rp-sync').textContent = '⏳ Đang đồng bộ...';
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
      const box = el('hisad-rp-sync');
      if (!canSync()) { box.textContent = '💻 Lưu trên máy này'; box.style.color = '#607d8b'; return; }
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
      el('hisad-case-cnt').textContent = String(total);
      el('hisad-rp-shift').textContent = sh.label;
      el('rp-s-view').textContent = sh.label;
      fillSessionInputs(sh);
      renderSyncStatus();
      const byKhoa = new Map();
      const addK = (name) => { const k = rpClean(name) || '—'; const key = rpKey(k); const cur = byKhoa.get(key) || { name: k, n: 0 }; cur.n++; byKhoa.set(key, cur); };
      pk.forEach((p) => addK(p.khoa));
      checkPrevShiftExport();
      el('hisad-rp-stats').innerHTML = (total
        ? `<b>Tổng: ${total} BN nhập viện</b> · ` + [...byKhoa.values()].map((x) => `${x.name} <b style="color:#e36414;">${x.n}</b>`).join(' · ')
        : '<span style="color:#78909c;">Chưa có bệnh nhân nhập viện trong ca trực này.</span>')
        + (unk.length ? ` · <span style="color:#c62828;">⚠ ${unk.length} BN chưa rõ khoa (chưa tính, chọn khoa bên dưới)</span>` : '');
      if (!rpIsOpen()) return;
      renderReportForm(sh, rep, list);
      const box = el('hisad-cases-list');
      box.innerHTML = '';
      if (!total && !unk.length && !list.length) { box.innerHTML = '<div style="color:#78909c;font-size:12px;">Chưa có ca nào.</div>'; return; }
      const renderRefCase = (c) => {
        const div = document.createElement('div');
        div.className = 'hisad-item';
        const timeStr = new Date(caseTime(c)).toLocaleString('vi-VN');
        div.innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <div><b>${c.maBN}</b> — ${c.hoTen || '(chưa có tên)'} • <span style="color:#0d47a1;">${c.tenKhoa}</span> <span style="color:#6a1b9a;font-size:11px;" title="Tài khoản làm Phiếu Khám">👤 ${rpEsc(c.createdBy || '—')}</span></div>
            <div style="font-size:11px;">
              <span class="hisad-badge hisad-b-ok">Phiếu Khám ✔</span>
              <span class="hisad-badge ${c.status?.n2 ? 'hisad-b-ok' : 'hisad-b-warn'}">Bệnh Án ${c.status?.n2 ? '✔' : '⬜'}</span>
              <span class="hisad-badge ${c.status?.n3 ? 'hisad-b-ok' : 'hisad-b-warn'}">Điều trị ${c.status?.n3 ? '✔' : '⬜'}</span>
            </div>
          </div>
          <div class="hisad-item-sub">CĐ: ${c.data?.chanDoanBanDau || ''} (<b style="color:#d50000;">${c.data?.icdChinh || ''}</b>) • Vào viện: ${timeStr}</div>
          <div class="hisad-item-acts">
            <button class="hisad-btn hisad-btn-sm hisad-btn-light act-del" title="Bỏ bệnh nhân này khỏi báo cáo (chỉ trên máy này)">🗑 Xóa</button>
          </div>
        `;
        div.querySelector('.act-del').onclick = () => removeOneCase(c);
        box.appendChild(div);
      };
      pk.concat(unk).forEach((p) => {
        const div = document.createElement('div');
        div.className = 'hisad-item';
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
              <span class="hisad-badge hisad-b-warn">${p.fromGrid ? '🖥 Từ lưới HIS' : '📄 Từ Phiếu vào viện'}</span>
            </span>
          </div>
          <div class="hisad-item-sub">CĐ: ${(p.dx || []).join('; ') || '—'} • Vào viện: ${p.vaoVien ? new Date(p.vaoVien).toLocaleString('vi-VN') : '?'}</div>
          <div class="rp-cls"></div>
          <div class="hisad-item-acts">
            <button class="hisad-btn hisad-btn-sm hisad-btn-light act-cls" title="Tải lại CLS lượt vào viện (kết quả bất thường, kết luận CĐHA)">🔄 CLS</button>
            <button class="hisad-btn hisad-btn-sm hisad-btn-light act-del" title="Bỏ phiếu này khỏi báo cáo">🗑 Xóa</button>
          </div>`;
        veClsBC(div.querySelector('.rp-cls'), p);
        div.querySelector('.act-cls').onclick = (e) => { e.stopPropagation(); taiClsBC(p, false); };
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
      box.innerHTML = `Tổng BN hiện có 5 khoa: <b style="font-size:15px;">${sum}</b>` + (filled < RP_HIENCO.length ? ` <span class="hisad-rp-note">(còn ${RP_HIENCO.length - filled} khoa chưa có số)</span>` : '');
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
        row.className = 'hisad-rp-li';
        row.style.cursor = 'pointer';
        const tag = it.status === 'script' ? '<span class="hisad-badge hisad-b-warn" title="Lấy dữ liệu từ ca chạy qua script, không cần mở phiếu">mới · có ca script</span>'
          : it.status === 'done' ? '<span class="hisad-badge hisad-b-ok">đã đọc</span>' : '<span class="hisad-badge hisad-b-warn">mới</span>';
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
        if (!p.khamBenhId && it.khamBenhId) p.khamBenhId = it.khamBenhId;
        if (!p.benhNhanId && it.benhNhanId) p.benhNhanId = it.benhNhanId;
        rep1.pkItems.push(p);
        saveShiftReport(rep1);
        it.status = 'done'; ok++;
        taiClsBC(p, true);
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
    const markBad = (id, bad) => { const n = el(id); if (n) n.classList.toggle('hisad-bad', !!bad); };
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
      const old = document.getElementById('hisad-lich-dlg');
      if (old) old.remove();
      const used = {};
      Object.entries(LICH_TO_ROLE).forEach(([role, col]) => { used[col] = (RP_ROLES.find((r) => r[1] === role) || [''])[0]; });
      const cols = LICH_COLS.slice(1);
      const nDays = new Date(m.year, m.month, 0).getDate();
      const sh = getReportShift();
      const curDay = lichMonthKey(sh.start) === mk ? sh.start.getDate() : 0;
      const dlg = document.createElement('div');
      dlg.id = 'hisad-lich-dlg';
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
            <button id="hisad-lich-close" class="hisad-btn hisad-btn-sm hisad-btn-light">✖ Đóng</button>
          </div>
          <div style="padding:6px 12px;font-size:11px;color:#546e7a;">Cột xanh đậm là cột dùng để điền sẵn Thành phần trực. Trực các khoa không lấy từ lịch.${(m.warn || []).length ? ` <span style="color:#c62828;">⚠ ${rpEsc(m.warn.join('; '))}</span>` : ''}${curDay ? ' Dòng vàng là ngày của phiên trực đang chọn.' : ''}</div>
          <div style="overflow:auto;padding:0 12px 12px;"><table style="border-collapse:collapse;">
            <thead><tr><th style="padding:3px 5px;border:1px solid #90a4ae;background:#eceff1;font-size:11px;">Ngày</th>${head}</tr></thead><tbody>${body}</tbody></table></div>
        </div>`;
      document.body.appendChild(dlg);
      dlg.querySelector('#hisad-lich-close').onclick = () => dlg.remove();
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
        const pk = shiftAdmitItems(rep).map((p) => Object.assign({ dx: [], vitals: {} }, p, { vaoVien: p.vaoVien ? new Date(p.vaoVien) : null, clsTxt: clsChoSlide(p.id) }));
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
      el('hisad-rp-badge').style.display = show ? '' : 'none';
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

    window.__hisadOnSynced = () => { try { renderLines(); renderCases(); } catch (_) {} };

    el('hisad-ln-new').onclick = () => {
      const a = getLines();
      const ten = (prompt('Tên nhiệm vụ mới:', '') || '').trim();
      if (!ten) return;
      const kieu = Number(el('hisad-f-kieu').value) || 10;
      const l = { no: nextNo(a), name: ten, kieu, data: { lyDoVaoVien: 'Khám bệnh ngoại trú' }, cls: [] };
      a.push(l); saveLines(a);
      selectLine(l.no);
      log(`+ Đã tạo nhiệm vụ "${ten}" (kiểu ${kieu}) – điền nội dung ở khung giữa rồi bấm 💾 Lưu vào nhiệm vụ.`);
    };

    el('hisad-save-mau').onclick = () => {
      const a = getLines();
      const i = a.findIndex((l) => l.no === selLineNo);
      if (i < 0) { alert('Chưa chọn nhiệm vụ nào ở cột xanh. Bấm "➕ Lưu thành nhiệm vụ mới" để tạo nhiệm vụ mới.'); return; }
      const ten = el('f-tenmau').value.trim();
      if (!ten) { alert('Hãy nhập tên nhiệm vụ ở ô dưới trước khi lưu.'); el('f-tenmau').focus(); return; }
      a[i].name = ten;
      a[i].kieu = Number(el('hisad-f-kieu').value) || a[i].kieu;
      a[i].data = extractTemplateData();
      a[i].cls = getClsTicks();
      saveLines(a);
      renderLines();
      log(`💾 Đã lưu dòng "${ten}".`);
    };

    el('hisad-save-as-mau').onclick = () => {
      const ten = (prompt('Tên cho nhiệm vụ mới:', el('f-tenmau').value.trim() || '') || '').trim();
      if (!ten) return;
      const a = getLines();
      const l = { no: nextNo(a), name: ten, kieu: Number(el('hisad-f-kieu').value) || 10, data: extractTemplateData(), cls: getClsTicks() };
      const i = a.findIndex((x) => x.no === selLineNo);
      a.splice(i >= 0 ? i + 1 : a.length, 0, l);
      saveLines(a);
      selLineNo = l.no;
      writeJSON(K_UI, { lineNo: selLineNo });
      el('f-tenmau').value = ten;
      renderLines();
      log(`➕ Đã tạo nhiệm vụ mới "${ten}".`);
    };

    el('hisad-clear-cases').onclick = () => {
      if (!confirm('Xóa TOÀN BỘ danh sách ca đã lưu trên MÁY NÀY?')) return;
      const all = readJSON(K_CASES, []);
      const hid = readJSON(K_CASE_HIDE, []);
      all.forEach((c) => { const id = caseIdOf(c); if (!hid.includes(id)) hid.push(id); });
      writeJSON(K_CASE_HIDE, hid.slice(-1000));
      writeJSON(K_CASES, []);
      writeJSON(K_LAST_LOCAL, '');
      renderCases();
      log('🗑 Đã xóa danh sách ca trên máy này.');
    };

    function validateLineRun(f, info, ageYears) {
      const isNum = (v) => /^\d+(\.\d+)?$/.test(String(v || '').trim().replace(',', '.'));
      if (info.kham) {
        const rules = [['Mạch', f.mach, 20, 260], ['Nhiệt độ', f.nhietDo, 33, 43], ['Nhịp thở', f.nhipTho, 5, 100], ['SpO2', f.spo2, 40, 100],
          ['Cân nặng', f.canNang, 0.5, 300], ['Chiều cao', f.chieuCao, 30, 250], ['HA trên', f.haHigh, 40, 300], ['HA dưới', f.haLow, 20, 200]];
        for (const [label, raw, min, max] of rules) {
          const v = String(raw || '').trim().replace(',', '.');
          if (!v) continue;
          if (!isNum(v) || Number(v) < min || Number(v) > max) return `"${label}" không hợp lệ (cần số từ ${min} đến ${max}).`;
        }
        const hh = String(f.haHigh || '').trim(), hl = String(f.haLow || '').trim();
        if (!!hh !== !!hl) return 'Huyết áp phải nhập đủ cả trên và dưới, hoặc để trống cả hai.';
        if (hh && hl && Number(hh) <= Number(hl)) return 'Huyết áp trên phải lớn hơn huyết áp dưới.';
      }
      if (info.icdBatBuoc && !String(f.icdChinh || '').trim()) return 'Kiểu chạy này cần mã Bệnh chính (ICD).';
      if (info.canQT && !String(f.quaTrinhBenhLy || '').trim()) return 'Chưa có Quá trình bệnh lý ở khung giữa.';
      if (info.cls && !getClsTicks().length) return 'Chưa tick dịch vụ CLS nào ở mục 🧪 Chỉ định CLS.';
      return '';
    }

    let runConfirmed = false;
    function chayDong(o) {
      o = o || {};
      const E = HAD.engine;
      if (!E) { alert('Bộ máy nhiệm vụ chưa sẵn sàng – tải lại trang.'); return; }
      const line = curLine();
      if (!line) { alert('Chọn 1 nhiệm vụ ở cột xanh trước.'); return; }
      const kieu = o.kieu || Number(el('hisad-f-kieu').value) || line.kieu;
      const name = (el('f-tenmau').value.trim() || line.name) + (o.kieu === 16 ? ' + Kết thúc khám' : '');
      if (E.isPaused()) {
        const r = E.run(line.no, { name, popups: [] }, []);
        if (r === 'resume') overlay.style.display = 'none';
        else alert('Đang tạm dừng ở nhiệm vụ khác – bấm ▶ ở đúng nhiệm vụ đó, F9 hoặc bấm nhanh Ctrl để chạy tiếp.');
        return;
      }
      if (E.isRunning()) { alert('Đang chạy một nhiệm vụ – chờ xong hoặc bấm ⏹ Dừng.'); return; }
      const p = readSelectedPatientFromGrid();
      if (!p.maBN && !o.khongBN) { alert('Chưa chọn bệnh nhân trên lưới HIS – bấm 1 BN ở cột đỏ.'); return; }
      if (p.maBN && HAD.cur && HAD.cur.maBN && p.maBN !== HAD.cur.maBN) {
        alert(`Lưới HIS đang chọn ${p.hoTen || ''} (${p.maBN}), khác BN ở cột đỏ (${HAD.cur.hoTen} – ${HAD.cur.maBN}).\nBấm lại BN ở cột đỏ rồi chạy.`);
        return;
      }
      const form = getFormData();
      const info = E.kieuInfo(kieu);
      if (o.kieu === 16 && coPopupKham()) { info.canQT = false; info.kham = false; }
      const ageYears = calcEffectiveAgeYears(el('hisad-p-tuoi').value, el('hisad-p-dvt').value);
      const bad = validateLineRun(form, info, ageYears);
      if (bad) { alert('✖ Chưa thể chạy:\n' + bad); return; }
      if (o.hoiTen) {
        if (!confirm(`✔ Kết thúc khám cho bệnh nhân ${p.hoTen || ''} (${p.maBN})?`)) return;
      } else if (!runConfirmed) {
        if (!confirm(`Bắt đầu nhiệm vụ «${name}»` + (p.maBN ? ` cho bệnh nhân ${p.hoTen || ''} (${p.maBN})` : ' (chưa chọn bệnh nhân)') + '?\n\n(Chỉ hỏi ở lần chạy đầu tiên của phiên này.)')) return;
        runConfirmed = true;
      }
      let prof;
      try { prof = E.build({ name, kieu }, form); } catch (e) { alert('✖ ' + e.message); return; }
      const cur = HAD.cur || {};
      prof.bn = p.maBN ? { maBN: p.maBN, hoTen: p.hoTen || cur.hoTen || '', khamBenhId: p.khamBenhId || cur.khamBenhId || '', tiepNhanId: cur.tiepNhanId || '' } : null;
      const r = E.run(line.no, prof, info.cls ? getClsTicks() : []);
      if (r === 'run') { overlay.style.display = 'none'; rbStart(name, (prof.bn && prof.bn.hoTen) || p.maBN, line.no); log(`▶ Chạy "${name}"` + (p.maBN ? ` cho ${p.hoTen || p.maBN}` : '')); }
      else if (r === 'lock') alert('🔒 Nhiệm vụ này đang bị khoá chéo (75 giây kể từ lần chạy nhiệm vụ khác trong nhóm) – xem số giây còn lại ở cột xanh.');
      else if (r === 'busy') alert('Đang chạy một nhiệm vụ – chờ xong hoặc bấm ⏹ Dừng.');
    }
    el('hisad-run').onclick = () => chayDong();
    el('hisad-stop').onclick = () => { if (HAD.engine) HAD.engine.stop(); };
    el('hisad-eng-cfg').onclick = (e) => { e.stopPropagation(); if (HAD.engine) HAD.engine.openMenu(e.currentTarget); };
    function dangBan() {
      const E = HAD.engine;
      if (E && E.isPaused()) return 'Đang tạm dừng một nhiệm vụ – bấm ▶ chạy tiếp hoặc ⏹ Dừng trước.';
      if (E && E.isRunning()) return 'Đang chạy một nhiệm vụ – chờ xong hoặc bấm ⏹ Dừng.';
      if (running) return 'Đang chạy một việc khác (nhập viện / chuyển tuyến / đọc phiếu Báo Cáo Trực) – chờ xong.';
      return '';
    }
    function bnKhop() {
      const p = readSelectedPatientFromGrid();
      if (!p.maBN) { alert('Chưa chọn bệnh nhân trên lưới HIS – bấm 1 BN ở cột đỏ.'); return null; }
      if (HAD.cur && HAD.cur.maBN && p.maBN !== HAD.cur.maBN) {
        alert(`Lưới HIS đang chọn ${p.hoTen || ''} (${p.maBN}), khác BN ở cột đỏ (${HAD.cur.hoTen} – ${HAD.cur.maBN}).\nBấm lại BN ở cột đỏ rồi bấm nút.`);
        return null;
      }
      return p;
    }
    function rbTool(tieuDe, bn, hint) {
      rb.mode = 'tool'; rb.tTitle = tieuDe; rb.name = ''; rb.bn = bn || ''; rb.step = ''; rb.err = ''; rb.hint = hint || ''; rb.no = 0; rb.a = false;
      overlay.style.display = 'none';
      rbVe();
    }

    function chayNhanh(kieu) {
      if (!HAD.engine) { alert('Bộ máy nhiệm vụ chưa sẵn sàng – tải lại trang.'); return; }
      const ban = dangBan(); if (ban) { alert(ban); return; }
      if (kieu === 5) {
        const cl = curLine(), kCl = cl ? (Number(el('hisad-f-kieu').value) || Number(cl.kieu)) : 0;
        if (kCl === 15) { if (HAD._cheDo) HAD._cheDo(false); chayDong({ hoiTen: true, kieu: 16 }); return; }
      }
      const line = getLines().find((l) => Number(l.kieu) === kieu);
      if (!line) { alert(`Chưa có nhiệm vụ nào ở cột xanh dùng «${kieuOf(kieu).ten}».\nTạo 1 nhiệm vụ kiểu ${kieu} trước.`); return; }
      if (line.no !== selLineNo) selectLine(line.no);
      if (HAD._cheDo) HAD._cheDo(false);
      chayDong({ khongBN: kieu === 7, hoiTen: kieu === 5 });
    }

    async function moToolbar(loai) {
      const ban = dangBan(); if (ban) { alert(ban); return; }
      if (coPopupKham()) { alert('Popup Khám / Phiếu KB đang mở trên HIS – đóng popup trước rồi bấm lại.'); return; }
      const p = bnKhop(); if (!p) return;
      const sel = loai === 'thuoc' ? '#toolbarIdbtndrug' : '#toolbarIdbtnService';
      const nut = qsVisible(sel) || qs(sel);
      if (!nut) { alert(`Không thấy nút ${loai === 'thuoc' ? '"Thuốc"' : '"Dịch vụ"'} (${sel}) trên thanh công cụ HIS.`); return; }
      rbTool(loai === 'thuoc' ? '💊 Đang kê thuốc' : '🧪 Đang chỉ định dịch vụ', p.hoTen || p.maBN, 'Làm xong trên HIS thì bấm vào ô để về bảng');
      log(`▶ ${loai === 'thuoc' ? 'Mở Thuốc' : 'Mở Dịch vụ'} cho ${p.hoTen || p.maBN}`);
      clickEl(nut);
      if (loai !== 'thuoc') return;
      let a = null;
      for (let t0 = Date.now(); Date.now() - t0 < 5000 && !a; await sleep(100)) a = qsVisible('#toolbarIddrug_khothuoc > a');
      a = a || qs('#toolbarIddrug_khothuoc > a');
      if (a) { clickEl(a); log('  ✔ Đã bấm "Tạo đơn thuốc từ kho"'); }
      else { rb.step = '⚠ Không thấy mục "Tạo đơn thuốc từ kho" – bạn tự chọn trong menu Thuốc'; rbVe(); }
    }

    HAD.inCLS = (kind) => {
      const ban = dangBan(); if (ban) { alert(ban); return; }
      if (coPopupKham()) { alert('Popup Khám / Phiếu KB đang mở trên HIS – đóng popup trước rồi bấm lại.'); return; }
      const p = bnKhop(); if (!p) return;
      const sel = kind === 'cdha' ? '#tabCDHATab' : '#tabXetNghiemTab';
      const the = qsVisible(sel) || qs(sel);
      if (!the) { alert(`Không thấy thẻ ${kind === 'cdha' ? '"CĐHA"' : '"Xét nghiệm"'} (${sel}) trên trang HIS.`); return; }
      rbTool(kind === 'cdha' ? '🖨 In kết quả CĐHA' : '🖨 In kết quả Xét nghiệm', p.hoTen || p.maBN, 'Chọn phiếu và in trên HIS, xong thì bấm vào ô để về bảng');
      log(`▶ Mở thẻ ${kind === 'cdha' ? 'CĐHA' : 'Xét nghiệm'} trên HIS cho ${p.hoTen || p.maBN}`);
      clickEl(the);
    };

    function khamMoDungBN(maBN) {
      try {
        const f = findPopup(KHAM_SPEC), d = f && frameDoc(f);
        if (!d || !d.body || !maBN) return null;
        const ma = ((d.querySelector('#txtMABENHNHAN') || {}).value || '').trim();
        return ma === maBN && (d.querySelector('#btnXutri') || d.querySelector('#txtCHANDOANBANDAU')) ? d : null;
      } catch (_) { return null; }
    }
    async function chayXuTri(ten, viec) {
      const ban = dangBan(); if (ban) { alert(ban); return; }
      const pGiu = readSelectedPatientFromGrid(), dGiu = khamMoDungBN(pGiu && pGiu.maBN);
      if (!dGiu && el('hisad-modal').classList.contains('che-xem')) { alert('Đang ở chế độ xem: chọn nhiệm vụ ở cột xanh (hoặc bấm ✎ Nhập) để có nội dung khung giữa, rồi bấm lại.'); return; }
      const p = bnKhop(); if (!p) return;
      const form = getFormData();
      const giu = !!(dGiu && p.maBN === pGiu.maBN);
      if (giu) {
        form._giuKham = true;
        const ld = ((dGiu.querySelector('#txtLYDOVAOVIEN') || {}).value || '').trim();
        if (ld) form.lyDoVaoVien = ld;
      } else {
        const ageYears = calcEffectiveAgeYears(el('hisad-p-tuoi').value, el('hisad-p-dvt').value);
        const bad = validateLineRun(form, { kham: true, icdBatBuoc: true }, ageYears);
        if (bad) { alert('✖ Chưa thể chạy:\n' + bad); return; }
        if (!String(form.lyDoVaoVien || '').trim()) { alert('✖ Chưa thể chạy:\nChưa có Lý do vào viện ở khung giữa.'); return; }
      }
      running = true; stopFlag = false; HAD._xtHuy = false;
      overlay.style.display = 'none';
      rbStart(ten, p.hoTen || p.maBN, 0);
      rb.a = true; rb.hint = 'Bấm vào ô: HUỶ & về bảng'; rbVe();
      const buoc = (m) => { log(m); rb.step = String(m).trim(); rbVe(); };
      try {
        const kq = await viec(form, p, buoc);
        stopAutoConfirm();
        const r = typeof kq === 'string' ? { msg: kq } : kq;
        log('✔ ' + r.msg);
        if (r.warn) { rb.mode = 'err'; rb.err = r.warn; rb.hint = r.msg + ' · bấm vào ô để về bảng'; }
        else { rb.mode = 'ok'; rb.step = r.msg; rb.hint = 'Kiểm tra trên HIS rồi tự bấm "Ký số & lưu" · bấm vào ô để về bảng'; }
        rbVe();
      } catch (e) {
        stopAutoConfirm();
        if (HAD._xtHuy) { log('⛔ Đã huỷ ' + ten); return; }
        const m = '✖ ' + ten + ': ' + ((e && e.message) || e);
        log(m);
        rb.mode = 'err'; rb.err = m; rb.hint = ''; rbVe();
      } finally {
        stopAutoConfirm();
        running = false; rb.a = false;
      }
    }
    const danhDauNut = (b) => { try { b.style.outline = '3px solid #ff1744'; b.style.boxShadow = '0 0 0 5px rgba(255,23,68,.35)'; b.scrollIntoView({ block: 'center' }); } catch (_) {} };

    async function xuTriMoKham(form, p, buoc) {
      let prevDoc = null, prevMa = '';
      try {
        const old = findPopups(KHAM_SPEC).pop();
        if (old && old.contentDocument) { prevDoc = old.contentDocument; prevMa = ((prevDoc.querySelector('#txtMABENHNHAN') || {}).value || '').trim(); }
      } catch (_) {}
      startAutoConfirm();
      let khamFrame = findPopup(KHAM_SPEC);
      if (!khamFrame) {
        const btnExam = await waitUntil(() => qs('#toolbarIdbtnExam'), 10000, 'nút Khám bệnh (#toolbarIdbtnExam)');
        buoc('▶ Mở popup Khám bệnh…');
        clickEl(btnExam);
        khamFrame = await waitUntil(() => findPopup(KHAM_SPEC), 15000, 'popup Khám bệnh (NGT02K002)');
      } else buoc(form._giuKham ? '▶ Popup Khám đang mở đúng BN – giữ nguyên nội dung đang có' : '▶ Popup Khám bệnh đang mở sẵn');
      const tWait = Date.now();
      const khamDoc = await waitUntil(() => {
        const f = findPopup(KHAM_SPEC) || khamFrame;
        const d = frameDoc(f);
        if (!d || d.readyState !== 'complete' || !d.body) return null;
        const ma = ((d.querySelector('#txtMABENHNHAN') || {}).value || '').trim();
        if (!ma) return null;
        if (form._giuKham || d !== prevDoc || ma !== prevMa || Date.now() - tWait > 5000) {
          if (d.querySelector('#txtCHANDOANBANDAU') || d.querySelector('#btnXutri')) return d;
        }
        return null;
      }, 20000, 'nội dung popup Khám bệnh');
      await sleep(450);
      const maPop = ((khamDoc.querySelector('#txtMABENHNHAN') || {}).value || '').trim();
      if (maPop !== p.maBN) throw new Error(`Popup Khám đang mở BN mã ${maPop}, khác BN đang chọn ${p.hoTen || ''} (${p.maBN}) – đã dừng, chưa điền gì`);
      if (!form._giuKham) {
      buoc('▶ Điền khám bệnh cho ' + (p.hoTen || p.maBN));
      const fillPairs = [
        ['#txtKHAMBENH_TOANTHAN', form.khamToanThan], ['#txtKHAMBENH_BOPHAN', form.khamBoPhan], ['#txtCHANDOANBANDAU', form.chanDoanBanDau],
        ['#txtKHAMBENH_MACH', form.mach], ['#txtKHAMBENH_NHIETDO', form.nhietDo], ['#txtKHAMBENH_NHIPTHO', form.nhipTho],
        ['#txtKHAMBENH_SPO2', form.spo2], ['#txtKHAMBENH_CANNANG', form.canNang],
      ];
      if (String(form.haHigh || '').trim() && String(form.haLow || '').trim()) fillPairs.push(['#txtKHAMBENH_HUYETAP_HIGH', form.haHigh], ['#txtKHAMBENH_HUYETAP_LOW', form.haLow]);
      for (const [sel, val] of fillPairs) {
        if (stopFlag) throw new Error('Đã dừng');
        const e = khamDoc.querySelector(sel);
        if (!e) { log(`  ⚠ Không thấy ô ${sel}`); continue; }
        e.focus(); setValue(e, String(val == null ? '' : val).replace(',', '.')); e.style.outline = '2px solid #ff9800';
      }
      await fillIcdMain(khamDoc, form.icdChinh);
      if (String(form.icdPhu || '').trim()) await fillIcdSecondary(khamDoc, form.icdPhu);
      await sleep(600);
      for (const [sel, val] of fillPairs) {
        const e = khamDoc.querySelector(sel), want = String(val == null ? '' : val).replace(',', '.');
        if (e && e.value !== want) { log(`  ↻ ${sel} bị HIS đổi thành "${e.value}", điền lại`); setValue(e, want); }
      }
      const tabHB = await waitUntil(() => khamDoc.querySelector('#liHoiBenh > a') || byText(['hỏi bệnh'], khamDoc, 'a, li'), 8000, 'tab Hỏi bệnh');
      clickEl(tabHB);
      await sleep(300);
      const elLyDo = await waitUntil(() => khamDoc.querySelector('#txtLYDOVAOVIEN'), 8000, '#txtLYDOVAOVIEN');
      setValue(elLyDo, form.lyDoVaoVien); elLyDo.style.outline = '2px solid #ff9800';
      const elQT = await waitUntil(() => khamDoc.querySelector('#txtQUATRINHBENHLY'), 8000, '#txtQUATRINHBENHLY');
      setValue(elQT, form.quaTrinhBenhLy); elQT.style.outline = '2px solid #ff9800';
      [['tienSuBanThan', ['#txtTIENSUBENH_BANTHAN', '#txtTIENSUBANTHAN', '#txtTIENSU_BANTHAN', '#txtTIENSUBENHBANTHAN', 'textarea[id*="BANTHAN" i]'], ['bản thân', '+bản thân'], 'Tiền sử bản thân'],
       ['tienSuGiaDinh', ['#txtTIENSUBENH_GIADINH', '#txtTIENSUGIADINH', '#txtTIENSU_GIADINH', '#txtTIENSUBENHGIADINH', 'textarea[id*="GIADINH" i]'], ['gia đình', '+gia đình'], 'Tiền sử gia đình']]
        .forEach(([k, sels, nhan, ten]) => {
          if (!String(form[k] || '').trim()) return;
          const e = findFieldBySelectorsOrLabel(khamDoc, sels, nhan, 'textarea, input');
          if (e) { setValue(e, form[k]); e.style.outline = '2px solid #ff9800'; log(`  ✔ Đã điền ${ten}`); } else log(`  ⚠ Không thấy ô ${ten} trong tab Hỏi bệnh`);
        });
      } else log('  ✔ Giữ nguyên nội dung popup Khám (không điền lại từ khung giữa)');
      await sleep(300);
      const prevKB = snapshotPopupDocs(PHIEU_KB_SPEC);
      const btnXutri = await waitUntil(() => khamDoc.querySelector('#btnXutri') || byText(['xử trí'], khamDoc, 'button, a'), 10000, 'nút Xử trí (#btnXutri)');
      buoc('▶ Bấm Xử trí…');
      clickEl(btnXutri);
      const kbDoc = await waitFreshPopupDoc(PHIEU_KB_SPEC, null, prevKB, (d) => d.querySelector('#cboXUTRIKHAMBENHID'), 25000, 'popup Phiếu khám bệnh (NGT02K005)', 4000);
      await sleep(500);
      return kbDoc;
    }
    async function chonLanhDao(kbDoc, batBuoc) {
      for (const [id, ten] of [['#cboLANHDAOKHOAID', 'Lãnh đạo khoa'], ['#cboLANHDAOVIENID', 'Lãnh đạo viện']]) {
        try { await pickSelect(kbDoc, id, '', [], true, 6000, ten); } catch (e) { if (batBuoc) throw new Error(ten + ': danh sách trống, không có người để chọn'); log('  ⚠ ' + ten + ': ' + e.message); }
      }
    }

    function nhapVien(khoaId) {
      const goc = { k_hscc: 'Khoa Hồi Sức cấp cứu - chống độc', k_noi: 'Khoa Nội', k_nhi: 'Khoa Nhi', k_ngoai: 'Khoa Truyền Nhiễm' };
      const khoa = (readJSON(K_KHOA, []) || []).find((k) => k.id === khoaId) || { id: khoaId, tenKhoa: goc[khoaId] };
      const maKhoa = KHOA_CODES[khoaId] || khoa.maKhoa || '';
      return chayXuTri('🏥 Nhập viện ' + khoa.tenKhoa, async (form, p, buoc) => {
        const kbDoc = await xuTriMoKham(form, p, buoc);
        buoc('▶ Điền Phiếu khám bệnh: Nhập viện ' + khoa.tenKhoa);
        const elPP = kbDoc.querySelector('#txtKHAMBENH_PPDIEUTRI');
        if (elPP) { setValue(elPP, 'Nhập viện'); elPP.style.outline = '2px solid #ff9800'; }
        const elLyDoNT = findFieldBySelectorsOrLabel(kbDoc, ['#txtLYDOVAONOITRU', '#txtLYDOVAOVIEN', '#txtLYDO_VAONOITRU', 'textarea[id*="LYDO" i]'], ['lý do vào nội trú'], 'textarea, input');
        if (elLyDoNT) { setValue(elLyDoNT, form.lyDoVaoVien); elLyDoNT.style.outline = '2px solid #ff9800'; }
        try {
          await pickSelect(kbDoc, () => findFieldBySelectorsOrLabel(kbDoc, ['#cboKETQUADIEUTRIID', '#cboKETQUADIEUTRI', 'select[id*="KETQUA" i]'], ['kết quả điều trị'], 'select'),
            '3', ['không thay đổi', '3 - không thay đổi', '3-không thay đổi'], false, 8000, 'Kết quả điều trị');
        } catch (e) { log('  ⚠ ' + e.message); }
        await pickSelect(kbDoc, '#cboXUTRIKHAMBENHID', '6', ['6-nhập viện', '6 - nhập viện', 'nhập viện'], false, 10000, 'Xử trí (Nhập viện)');
        await sleep(700);
        const timKhoa = () => {
          for (const id of ['#cboKHOA', '#cboKHOACHUYENDENID', '#cboKHOANHAPVIENID', '#cboKHOADIEUTRIID', '#cboKHOANOITRUID', '#cboKHOAID', '#cboPHONGKHOAID']) {
            const s = kbDoc.querySelector(id); if (s && visible(s)) return s;
          }
          return [...kbDoc.querySelectorAll('select')].find((s) => {
            if (!visible(s)) return false;
            const id = (s.id || '').toUpperCase();
            if (/LANHDAO|XUTRI|DOITUONG|TUYEN|KETQUA/.test(id)) return false;
            return id.includes('KHOA') || [...s.options].some((o) => stripVN(o.textContent).includes('khoa '));
          }) || null;
        };
        const opt = await pickSelect(kbDoc, timKhoa, maKhoa, [khoa.tenKhoa], false, 10000, `Khoa nhập viện (${khoa.tenKhoa})`);
        if (!khoaNameMatches(opt.textContent, khoa.tenKhoa)) {
          throw new Error(`Ô Khoa nhập viện chọn ra "${opt.textContent.trim()}" (mã ${opt.value}) – không khớp "${khoa.tenKhoa}". Đã dừng, bạn kiểm tra lại ô Khoa`);
        }
        await chonLanhDao(kbDoc, false);
        await sleep(300);
        stopAutoConfirm();
        const nut = findFieldBySelectorsOrLabel(kbDoc, ['#btnKySoLuu', '#btnKyLuu', '#btnLuuKySo', '#btnKySoVaLuu', '#btnLuuVaKySo', '#btnSaveCA', '#btnKyCa'], [], 'button, a')
          || byText(['ký số & lưu', 'ký số và lưu', 'ký & lưu'], kbDoc, 'button, a');
        if (nut) danhDauNut(nut);
        return `Đã điền Nhập viện ${khoa.tenKhoa} – DỪNG trước "Ký số & lưu"` + (nut ? '' : ' (không thấy nút Ký số & lưu)');
      });
    }

    const CT_BV = [
      { ten: 'BV Đa Khoa', ma: '24011', day: 'Bệnh viện Đa khoa Bắc Ninh số 1', mau: '#1565c0' },
      { ten: 'BV Ung Bướu', ma: '24279', day: 'Bệnh viện Ung Bướu Bắc Ninh', mau: '#6a1b9a' },
      { ten: 'BV Nội Tiết', ma: '24023', day: 'Bệnh viện Nội tiết Bắc Ninh', mau: '#2e7d32' },
      { ten: 'BV Sản Nhi', ma: '24022', day: 'Bệnh viện Sản - Nhi Bắc Ninh số 1', mau: '#c2185b' },
      { ten: 'BV Phổi', ma: '24254', day: 'Bệnh viện Phổi Bắc Ninh số 1', mau: '#e65100' },
    ];
    const ctBoDau = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/\s+/g, ' ').trim();
    const ctGon = (s) => ctBoDau(s).replace(/[^a-z0-9]+/g, ' ').replace(/\bbenh vien\b/g, 'bv').replace(/\s+/g, ' ').trim();
    async function ctCho(fn, ms, buocMs = 250) {
      const het = Date.now() + ms;
      for (;;) {
        if (stopFlag) throw new Error('Đã dừng theo yêu cầu');
        const v = fn(); if (v) return v;
        if (Date.now() > het) return null;
        await sleep(buocMs);
      }
    }
    const ctLay = (doc, id) => { const e = doc.getElementById(id); if (!e) throw new Error('không thấy ô #' + id); return e; };
    const ctGT = (doc, id) => { const e = doc.getElementById(id); return e ? String(e.value == null ? '' : e.value).trim() : ''; };
    function ctPhim(doc, e, key, code) {
      let $ = null;
      try { $ = doc.defaultView.jQuery; } catch (_) {}
      if ($) { try { ['keydown', 'keypress', 'keyup'].forEach((t) => $(e).trigger($.Event(t, { keyCode: code, which: code, key }))); return; } catch (_) {} }
      ['keydown', 'keypress', 'keyup'].forEach((t) => e.dispatchEvent(new doc.defaultView.KeyboardEvent(t, { key, code: key, keyCode: code, which: code, bubbles: true, cancelable: true })));
    }
    function ctDocBV(d) {
      const c = d.getElementById('cboCHUYENVIENDEN'), o = c && c.options && c.options[c.selectedIndex];
      return { ma: ctGT(d, 'txtMABENHVIENCHUYENDEN'), maChon: ctGT(d, 'hidMABENHVIENCHUYENDEN'), id: ctGT(d, 'hidBENHVIENID'), ten: o ? o.text.trim() : '', maTen: o ? String(o.value).trim() : '', diaChi: ctGT(d, 'txtDIACHIBV') };
    }
    const ctDungBV = (d, bv) => { const t = ctDocBV(d); return t.ma === bv.ma && t.maChon === bv.ma && t.maTen === bv.ma && !!t.id && t.id !== '0' && !!t.ten; };
    function ctXoaBV(d) {
      ['txtMABENHVIENCHUYENDEN', 'hidMABENHVIENCHUYENDEN', 'hidBENHVIENID', 'txtMACHUYENVIEN', 'txtDIACHIBV'].forEach((id) => { const e = d.getElementById(id); if (e) e.value = ''; });
      const c = d.getElementById('cboCHUYENVIENDEN'); if (c) c.selectedIndex = -1;
    }
    function ctTimDong(d, ma, ten) {
      const $ = d.defaultView.jQuery, ra = [];
      d.querySelectorAll('.cg-autocomplete, .combogrid, [class*="cg-menu"], .ui-autocomplete').forEach((m) => {
        if (!visible(m)) return;
        m.querySelectorAll('*').forEach((o) => {
          if (o.children.length || (o.textContent || '').trim() !== ma || !visible(o)) return;
          const dong = o.closest('.cg-colItem, .cg-menu-item, .ui-menu-item, li, tr') || o.parentElement;
          if (ra.some((x) => x.dong === dong)) return;
          let it = null;
          try { for (let e = dong; $ && e && e !== m && !it; e = e.parentElement) it = $(e).data('item.combogrid') || null; } catch (_) {}
          if (it && it.BENHVIENKCBBD != null && String(it.BENHVIENKCBBD).trim() !== ma) return;
          ra.push({ o, dong });
        });
      });
      return ra.find((x) => ctGon(x.dong.textContent).includes(ctGon(ten))) || ra[0] || null;
    }
    async function ctChonBV(d, bv, buoc) {
      const oMa = ctLay(d, 'txtMABENHVIENCHUYENDEN');
      ['hidMABENHVIENCHUYENDEN', 'hidBENHVIENID', 'cboCHUYENVIENDEN', 'txtDIACHIBV'].forEach((id) => ctLay(d, id));
      let thayDong = false;
      for (let lan = 1; lan <= 3; lan++) {
        buoc('▶ Nhập mã ' + bv.ma + ' – ' + bv.day + (lan > 1 ? ' (thử lại ' + (lan - 1) + '/2)' : '') + '…');
        if (lan > 1) { ctPhim(d, oMa, 'Escape', 27); await sleep(400); }
        ctXoaBV(d);
        oMa.focus(); oMa.value = bv.ma;
        oMa.dispatchEvent(new d.defaultView.Event('input', { bubbles: true }));
        const so = bv.ma.slice(-1);
        ctPhim(d, oMa, so, 48 + +so);
        if (lan > 1) {
          await sleep(600);
          try { const $ = d.defaultView.jQuery; if ($ && $.fn.combogrid && !ctTimDong(d, bv.ma, bv.day)) $(oMa).combogrid('search', bv.ma); } catch (_) {}
        }
        let truoc = null, tu = 0;
        const x = await ctCho(() => {
          if (ctDungBV(d, bv)) return 'xong';
          const r = ctTimDong(d, bv.ma, bv.day);
          if (!r) { truoc = null; return null; }
          if (r.dong !== truoc) { truoc = r.dong; tu = Date.now(); return null; }
          return Date.now() - tu >= 300 ? r : null;
        }, 8000, 100);
        if (!x) continue;
        if (x !== 'xong') {
          thayDong = true;
          const W = d.defaultView;
          ['mouseover', 'mousemove', 'mousedown', 'mouseup', 'click'].forEach((t) => x.o.dispatchEvent(new W.MouseEvent(t, { bubbles: true, cancelable: true, view: W })));
        }
        if (await ctCho(() => ctDungBV(d, bv), 2500, 100)) { await sleep(300); if (ctDungBV(d, bv)) return ctDocBV(d); }
      }
      const t = ctDocBV(d);
      ctXoaBV(d);
      throw new Error(thayDong ? 'HIS chưa nhận đúng mã ' + bv.ma + ' (đang nhận: ' + (t.maChon || 'trống') + ') – CHƯA Ký số, hãy tự chọn bệnh viện'
        : 'không thấy mã ' + bv.ma + ' trong danh sách bệnh viện của HIS – CHƯA Ký số');
    }
    function chuyenTuyen(i) {
      const khac = i === 'khac';
      const bv = khac ? { ten: 'Viện Khác' } : CT_BV[i];
      if (!bv) return;
      return chayXuTri('🚑 Chuyển tuyến ' + bv.ten, async (form, p, buoc) => {
        const kbDoc = await xuTriMoKham(form, p, buoc);
        buoc('▶ Điền Phiếu khám bệnh: Chuyển tuyến');
        setValue(ctLay(kbDoc, 'txtKHAMBENH_PPDIEUTRI'), 'Chuyển tuyến');
        await chonLanhDao(kbDoc, true);
        const xt = ctLay(kbDoc, 'cboXUTRIKHAMBENHID'), ops = [...xt.options];
        const o = ops.find((x) => x.value === '7') || ops[4];
        if (!o) throw new Error('#cboXUTRIKHAMBENHID: không có lựa chọn chuyển viện');
        if (!/chuyen/.test(ctBoDau(o.text))) throw new Error('Xử trí sẽ chọn là "' + o.text.trim() + '", không phải chuyển viện – đã dừng');
        const XT_SPEC = { id: 'dlgXuTriifmView' };
        const prevXT = snapshotPopupDocs(XT_SPEC);
        setValue(xt, o.value);
        log('  ✔ chọn Xử trí: "' + o.text.trim() + '"');
        buoc('▶ Chờ popup Thông tin chuyển viện…');
        const dXT = await waitFreshPopupDoc(XT_SPEC, null, prevXT, (d) => d.querySelector('#txtQUATRINHBENHLY'), 20000, 'popup Thông tin chuyển viện', 4000);
        await sleep(1000);
        buoc('▶ Điền Thông tin chuyển viện…');
        setValue(ctLay(dXT, 'txtDAUHIEULAMSANG'), ctLay(dXT, 'txtQUATRINHBENHLY').value);
        ['txtTENDICHVUKT', 'txtTHUOC', 'txtHUONGDIEUTRI'].forEach((id) => setValue(ctLay(dXT, id), 'Chuyển tuyến'));
        const rad = ctLay(dXT, 'radCHUYEN1NAM_CO');
        if (!rad.checked) rad.click();
        const oGio = ctLay(dXT, 'txtTHOIGIANCHUYENVIEN');
        const m = String(oGio.value || '').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?/);
        const goc = m ? new Date(+m[3], m[2] - 1, +m[1], +m[4], +m[5], +(m[6] || 0)) : new Date();
        const g = new Date(goc.getTime() + 10 * 60000), p2 = (n) => String(n).padStart(2, '0');
        setValue(oGio, `${p2(g.getDate())}/${p2(g.getMonth() + 1)}/${g.getFullYear()} ${p2(g.getHours())}:${p2(g.getMinutes())}:${p2(g.getSeconds())}`);
        if (khac) {
          ctXoaBV(dXT);
          stopAutoConfirm();
          const oMa = dXT.getElementById('txtMABENHVIENCHUYENDEN');
          if (oMa) { danhDauNut(oMa); try { oMa.focus(); } catch (_) {} }
          const nutK = dXT.getElementById('btnKyCa');
          if (nutK) { nutK.style.outline = '3px solid #ff1744'; }
          return 'Đã điền chuyển tuyến – CHỌN BỆNH VIỆN CHUYỂN ĐẾN ở ô viền đỏ, rồi tự bấm "Ký số & lưu"';
        }
        const kq = await ctChonBV(dXT, bv, buoc);
        if (!kq.diaChi) throw new Error('HIS không có địa chỉ của ' + kq.ten + ' – CHƯA Ký số, hãy nhập địa chỉ rồi tự ký');
        stopAutoConfirm();
        const nut = dXT.getElementById('btnKyCa');
        if (nut) danhDauNut(nut);
        const msg = `Đã điền chuyển tuyến ${kq.ten} (mã ${kq.maChon}) – DỪNG trước "Ký số & lưu"`;
        if (ctGon(kq.ten) !== ctGon(bv.day)) return { msg, warn: `⚠ TÊN BỆNH VIỆN KHÁC NÚT ĐÃ BẤM: HIS nhận «${kq.ten}», nút là «${bv.day}» – kiểm tra kỹ trước khi ký` };
        return msg;
      });
    }

    function ve3D() {
      const E = HAD.engine, ban = !!dangBan();
      let lines = [];
      try { lines = getLines(); } catch (_) {}
      overlay.querySelectorAll('.hisad-qbar [data-qk]').forEach((b) => {
        const k = Number(b.dataset.qk), l = lines.find((x) => Number(x.kieu) === k);
        const left = l && E && E.lockLeft ? E.lockLeft(l.no) : 0;
        b.disabled = ban || !l || left > 0;
        b.title = !l ? `Chưa có nhiệm vụ kiểu ${k} ở cột xanh` : left > 0 ? `🔒 Khoá chéo còn ${Math.ceil(left / 1000)} giây` : `Chạy ngay nhiệm vụ «${l.name}»` + (k === 5 ? ' (hỏi xác nhận tên BN)' : '');
      });
      overlay.querySelectorAll('#hisad-q-thuoc, #hisad-q-dv, #hisad-xt .hisad-3d').forEach((b) => { b.disabled = ban; });
    }
    overlay.querySelectorAll('.hisad-qbar [data-qk]').forEach((b) => { b.onclick = () => chayNhanh(Number(b.dataset.qk)); });
    el('hisad-q-thuoc').onclick = () => moToolbar('thuoc');
    el('hisad-q-dv').onclick = () => moToolbar('dv');
    overlay.querySelectorAll('#hisad-xt [data-nv]').forEach((b) => { b.onclick = () => nhapVien(b.dataset.nv); });
    overlay.querySelectorAll('#hisad-xt [data-ct]').forEach((b) => { b.onclick = () => chuyenTuyen(b.dataset.ct === 'khac' ? 'khac' : Number(b.dataset.ct)); });
    HAD.on('engine', () => ve3D());
    setInterval(() => { if (overlay.style.display === 'flex') ve3D(); }, 1000);
    ve3D();

    (function () {
      const modal = el('hisad-modal'), tgl = el('hisad-xem-tgl');
      let xem = !selLineNo || !!HAD.cur, selCu = selLineNo;
      const ve = () => {
        if (selLineNo !== selCu) { selCu = selLineNo; xem = !selLineNo; }
        modal.classList.toggle('che-xem', xem);
        tgl.textContent = xem ? '✎ Nhập' : '👁 Xem';
        tgl.title = xem ? 'Về bố cục nhập (khám bệnh, tick CLS, chân bảng)' : 'Chế độ xem: khung vàng QLBA và khung nâu CLS chiếm cả khung giữa';
      };
      tgl.onclick = () => { xem = !xem; ve(); };
      HAD._cheDo = (v) => { selCu = selLineNo; xem = !!v; ve(); };
      el('hisad-ln-list').addEventListener('click', () => setTimeout(() => { if (selLineNo) HAD._cheDo(false); }, 0));
      HAD.on('bn', () => HAD._cheDo(true));
      HAD.on('bnClear', () => HAD._cheDo(true));
      HAD.on('open', () => { if (HAD.cur) HAD._cheDo(true); });
      setInterval(ve, 300);
      ve();
    })();

    function clsDoc() { return readJSON('hisad.rp.cls.v1', {}) || {}; }
    function clsDang() { return HAD._clsDang || (HAD._clsDang = new Set()); }
    function clsGhi(pid, v) {
      const a = clsDoc(), het = Date.now() - 14 * 864e5;
      Object.keys(a).forEach((k) => { if (!a[k] || (a[k].at || 0) < het) delete a[k]; });
      if (v) a[pid] = v; else delete a[pid];
      writeJSON('hisad.rp.cls.v1', a);
    }
    function clsIdsTuLuoi(maBN) {
      try {
        const r = mainGridRows().find((x) => rowCellsByDesc(x).some((c) => /_MABENHNHAN$|_MABN$/.test(c.key) && c.text === maBN));
        if (!r) return null;
        const cells = rowCellsByDesc(r);
        return { kb: rowHiddenId(r, cells, 'KHAMBENHID'), bn: rowHiddenId(r, cells, 'BENHNHANID') };
      } catch (_) { return null; }
    }
    async function taiClsBC(p, nhanh) {
      if (typeof HAD.clsBaoCao !== 'function' || clsDang().has(p.id)) return;
      let kb = p.khamBenhId, bnid = p.benhNhanId;
      if (!kb || !bnid) {
        const x = clsIdsTuLuoi(p.maBN);
        if (x && x.kb && x.bn) { kb = x.kb; bnid = x.bn; }
        else { if (!nhanh) alert(`Không lấy được mã lượt khám của ${p.hoTen || p.maBN} – BN này không có trên lưới HIS đang hiện.`); return; }
      }
      const cu = clsDoc()[p.id] || {};
      clsDang().add(p.id); renderCases();
      try {
        const r = await HAD.clsBaoCao({ kb, bn: bnid });
        clsGhi(p.id, { at: Date.now(), ds: r.ds, n: r.soPhieu, loi: r.loi || [], bo: cu.bo || [] });
        log(`🧪 CLS ${p.hoTen || p.maBN}: ${r.ds.length} kết quả đưa lên (${r.soPhieu} phiếu)`);
      } catch (e) {
        clsGhi(p.id, { at: Date.now(), ds: cu.ds || [], n: cu.n || 0, loi: [String((e && e.message) || e)], bo: cu.bo || [] });
        log(`  ⚠ CLS ${p.hoTen || p.maBN}: ${(e && e.message) || e}`);
      } finally { clsDang().delete(p.id); renderCases(); }
    }
    function clsBo(pid, k, bo) {
      const a = clsDoc(), c = a[pid]; if (!c) return;
      const s = new Set(c.bo || []);
      if (bo) s.add(k); else s.delete(k);
      c.bo = [...s]; a[pid] = c; writeJSON('hisad.rp.cls.v1', a);
      renderCases();
    }
    function clsChu(d) { return d.loai === 'XN' ? `${d.ten} ${d.kq}${d.dv ? ' ' + d.dv : ''}${d.co ? ' ' + d.co : ''}` : `${d.ten}: ${d.kq}`; }
    function clsChoSlide(pid) {
      const c = clsDoc()[pid]; if (!c || !Array.isArray(c.ds)) return [];
      const bo = new Set(c.bo || []);
      return c.ds.filter((d) => !bo.has(d.k)).map((d) => ({ t: clsChu(d), red: d.loai === 'XN' && !!d.co }));
    }
    function veClsBC(box, p) {
      box.innerHTML = '';
      const c = clsDoc()[p.id];
      const dong = (html, st) => { const d = document.createElement('div'); d.style.cssText = st || ''; d.innerHTML = html; box.appendChild(d); return d; };
      if (clsDang().has(p.id)) { dong('🧪 ⏳ đang tải CLS lượt vào viện…', 'color:#8d6e63;font-size:11px;'); return; }
      if (!c) { dong('🧪 CLS: chưa tải – bấm 🔄 CLS', 'color:#90a4ae;font-size:11px;'); return; }
      const bo = new Set(c.bo || []), con = (c.ds || []).filter((d) => !bo.has(d.k));
      dong(`🧪 <b>CLS</b> · ${con.length}/${(c.ds || []).length} đưa vào PowerPoint` + (c.loi && c.loi.length ? ` · <span style="color:#c62828;">⚠ ${rpEsc(c.loi.join(' · '))}</span>` : '')
        + (!(c.ds || []).length ? ' · <span style="color:#78909c;">không có kết quả bất thường / kết luận CĐHA</span>' : ''), 'font-size:11px;color:#5d4037;margin-top:3px;');
      (c.ds || []).forEach((d) => {
        const bi = bo.has(d.k);
        const r = dong('', `display:flex;align-items:flex-start;gap:5px;font-size:11px;padding:1px 0 1px 8px;${bi ? 'opacity:.45;text-decoration:line-through;' : ''}`);
        const t = document.createElement('span');
        t.style.cssText = 'flex:1;min-width:0;' + (d.loai === 'XN' && d.co ? 'color:#c62828;font-weight:bold;' : '');
        t.textContent = (d.loai === 'XN' ? '• ' : '🩻 ') + clsChu(d);
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'hisad-btn hisad-btn-sm hisad-btn-light';
        b.style.cssText = 'padding:0 5px;font-size:10px;text-decoration:none;';
        b.textContent = bi ? '↩' : '✖';
        b.title = bi ? 'Đưa lại vào PowerPoint' : 'Bỏ kết quả này khỏi PowerPoint';
        b.onclick = (e) => { e.stopPropagation(); clsBo(p.id, d.k, !bi); };
        r.append(t, b);
      });
    }

    (function () {
      const u = el('hisad-ca-user'), pw = el('hisad-ca-pwd'), st = el('hisad-ca-st');
      const ve = () => {
        const cu = String(GM_getValue('hisad.ca.user.v1', '') || ''), cp = getCaPassword();
        st.textContent = cu && cp ? '✔ đã có tài khoản & mật khẩu' : cu ? '⚠ chưa có mật khẩu' : cp ? '⚠ chưa có tài khoản' : '(chưa nhập)';
        st.style.color = cu && cp ? '#2e7d32' : '#e65100';
      };
      u.value = String(GM_getValue('hisad.ca.user.v1', '') || getCaUsername() || '');
      pw.value = getCaPassword();
      u.addEventListener('change', () => { const v = u.value.trim(); u.value = v; GM_setValue('hisad.ca.user.v1', v); setCaUsername(v); ve(); log('🔐 Tài khoản CA: ' + (v ? 'đã lưu' : 'đã xoá')); });
      pw.addEventListener('change', () => { setCaPassword(pw.value); ve(); log('🔐 Mật khẩu CA: ' + (pw.value ? 'đã lưu (tới khi đóng trình duyệt)' : 'đã xoá')); });
      el('hisad-ca-eye').onclick = () => { pw.type = pw.type === 'password' ? 'text' : 'password'; };
      el('hisad-ca-clr').onclick = () => { if (!confirm('Xoá tài khoản và mật khẩu CA đã nhập?')) return; u.value = ''; pw.value = ''; GM_setValue('hisad.ca.user.v1', ''); setCaUsername(''); setCaPassword(''); ve(); log('🔐 Đã xoá tài khoản & mật khẩu CA'); };
      HAD.on('open', () => { if (document.activeElement !== pw) pw.value = getCaPassword(); ve(); });
      ve();
    })();

    function renderRunState() {
      const s = engState;
      const txt = s.st === 'run' ? `⏳ Đang chạy: ${s.name}` : s.st === 'pause' ? `⏸ Tạm dừng: ${s.name} – bấm ▶, ${s.key} để chạy tiếp`
        : s.st === 'ok' ? `✔ Xong: ${s.name}` : s.st === 'err' ? `✖ Dừng/lỗi: ${s.name} – xem dòng log` : '';
      const col = { run: '#2e7d32', pause: '#e65100', ok: '#1b5e20', err: '#c62828' }[s.st] || '#37474f';
      [el('hisad-run-state'), fab.querySelector('#hisad-fab-state')].forEach((b) => { if (b) { b.textContent = txt; b.style.color = col === '#37474f' ? '' : (b.id === 'hisad-fab-state' ? '#ffe082' : col); } });
      el('hisad-run').textContent = s.st === 'pause' ? '▶ Chạy tiếp' : '▶ Bắt Đầu';
    }
    HAD.on('engine', (s) => {
      const prev = engState.st;
      engState = s;
      rbEngine(s, prev);
      renderLines();
      renderRunState();
      if (s.st === 'ok' && prev !== 'ok' && s.idx === selLineNo) { const l = curLine(); if (l) loadTemplateToForm(l); }
      if ((prev === 'run' || prev === 'pause') && ['ok', 'err', 'idle'].includes(s.st) && HAD.cur) choKT = { until: Date.now() + 20 * 60 * 1000 };
    });
    HAD.on('elog', (m) => {
      rbLog(m);
      const st = document.getElementById('hisad-mini-status');
      if (st) st.textContent = m;
      const lg = document.getElementById('hisad-log-line');
      if (lg) lg.textContent = m;
    });

    let lastAutoMaBN = '';
    const bindRowAutoSync = (doc) => {
      if (!doc || doc.__hisadRowBound) return;
      doc.__hisadRowBound = true;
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
          onHisRowPicked();
        }, 120);
      }, true);
    };
    bindRowAutoSync(document);
    setInterval(() => { allDocs().forEach(bindRowAutoSync); }, 1500);

    fab.querySelector('#hisad-open-ws').onclick = () => {
      refreshPatientInfo();
      renderLines();
      renderCases();
      overlay.style.display = 'flex';
      loadBN();
      HAD.emit('open');
    };
    el('hisad-close-ws').onclick = () => { overlay.style.display = 'none'; };

    syncLockNos();
    renderLines();
    const l0 = curLine();
    if (l0) loadTemplateToForm(l0); else { renderClsTicks([]); fillKieuSelect(10); setVitalPlaceholders(); }
    renderCases();
    renderBN();
    HAD.ui = { overlay, open: () => fab.querySelector('#hisad-open-ws').onclick(), hide: () => { overlay.style.display = 'none'; } };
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
      dx, chuyenTuyen: false
    };
    return { p, khoaSrc, notes };
  }
  async function frPool(items, limit, fn) {
    let idx = 0;
    const worker = async () => { while (idx < items.length && !stopFlag) { const i = idx++; await fn(items[i], i); } };
    await Promise.all(Array.from({ length: Math.max(1, Math.min(limit, items.length)) }, worker));
  }

  if (IS_NGOAITRU) initNgoaiTruUI();

  unsafeWindow.HISAD = {
    version: SCRIPT_VER,
    getCases: () => readJSON(K_CASES, []),
    cancelAllWorkflow,
    logLines
  };
})();
  } catch (e) { console.error('[KHOA KHÁM BỆNH LẠNG GIANG] MODULE A – KHUNG BẢNG + BÁO CÁO TRỰC (BVĐK Lạng Giang 1.5.8) lỗi:', e); }

  try {
(function () {
  'use strict';
  if (window.top !== window.self) return;
  const IS_KB = /func=\.\.\/ngoaitru\/NGT02K001_KB_MHC_vs2/.test(location.search);
  if (!IS_KB) return;

  const PANEL_NAME = 'Quản Lý Bệnh Án';
  const KHOA_MAY_XEM = ['COPD', 'HPQ', 'TG'];
  const NHOM = [
    { id: 'COPD', label: 'COPD', maRe: /^J44(\.\d)?$/i, canThuoc: true },
    { id: 'HPQ', label: 'Hen Phế Quản', maRe: /^J45(\.\d+)?$/i, canThuoc: true },
    { id: 'TG', label: 'Tuyến Giáp', maRe: /^E0[35](\.\d)?$/i, canThuoc: false },
    { id: 'THA', label: 'Tăng Huyết Áp', maRe: /^I10$/i, canThuoc: true },
    { id: 'DTD', label: 'Đái Tháo Đường', maRe: /^E11(\.\d)?$/i, canThuoc: true },
    { id: 'TM', label: 'Tim Mạch', maRe: /^I(25|50)(\.\d)?$/i, canThuoc: true },
  ];
  const NHOM_TAT = NHOM.slice();
  const NHAC_SAO_LUU_NGAY = 7;
  const QUA_THANG = 3;
  const NGUONG_XN = 25;
  const GIU_CHI_TIET = 4;
  const BN_MOI_LAN_GUI = 150;
  const GIU_TOI_DA = 24;
  const HIEN_THANG = 6;
  const XOA_THANG = 12;
  const TRANG_DOC = 4000;
  const CANH_BAO_PT = 90;

  const XN_CHUNG = [
    { id: 'ALT', co: (t) => /\bALT\b|\bGPT\b/.test(t) },
    { id: 'AST', co: (t) => /\bAST\b|\bGOT\b/.test(t) },
    { id: 'CHOL', co: (t) => /CHOLESTEROL/.test(t) && !/HDL|LDL/.test(t) },
    { id: 'CREA', co: (t) => /CREATININ/.test(t) && !/NIEU/.test(t) },
    { id: 'GLU', co: (t) => /GLUCOSE/.test(t) && !/HBA1C|NIEU/.test(t) && /DINH LUONG|\bMAU\b/.test(t) },
    { id: 'HBA1C', co: (t) => /HBA1C/.test(t) },
    { id: 'HDL', co: (t) => /\bHDL/.test(t) },
    { id: 'LDL', co: (t) => /\bLDL/.test(t) },
    { id: 'TRIG', co: (t) => /TRIGLYCERID/.test(t) },
    { id: 'URE', co: (t) => /\bURE\b/.test(t) && !/NIEU/.test(t) },
    { id: 'DGD', co: (t) => !/NIEU/.test(t) && (/DIEN GIAI/.test(t) || /^(DINH LUONG\s+)?(NA|NATRI|K|KALI|CL|CLO|CLORUA)\b/.test(t)) },
  ];
  const XN_TG = [
    { id: 'FT3', co: (t) => /\bFT3\b|FREE T3/.test(t) },
    { id: 'FT4', co: (t) => /\bFT4\b|FREE T4/.test(t) },
    { id: 'TSH', co: (t) => /\bTSH\b/.test(t) },
  ];
  const XN_HH = [
    { id: 'CNHH', co: (t) => /PTTT1428|GIAN PHE QUAN|BRONCHO\s*-?\s*(MODILATOR|DILATOR)/.test(t) },
  ];
  const NHOM_HH = ['COPD', 'HPQ'];
  const XN_RUT_GON = { TG: ['FT3', 'FT4', 'TSH'], DTD: ['GLU', 'HBA1C'], COPD: ['CNHH'], HPQ: ['CNHH'] };

  const HIS = {
    luoiBN: 'grdDSBenhNhan',
    maBN: '#lblMSG_MABENHAN',
    tenBN: '#lblMSG_TENBENHNHAN',
    nsBN: '#lblMSG_NGAYSINH',
    gioiTinh: '#lblMSG_GIOITINH',
    bhyt: '#txtSOTHEBHYT',
    diaChi: '#txtDIACHI',
    icd: '#txtMACHANDOANRAVIEN',
    icdTen: '#txtCHANDOANRAVIEN',
    xuTri: '#cboXUTRIID',
    xuTriChon: 'Cấp toa cho về',
    xuTriGiaTri: '1',
    trangThai: '#cboTRANGTHAI',
    trangThaiChon: 'Tất cả',
    trangThaiGiaTri: '0',
    tuNgay: '#toolbarIdtxtFromDate',
    denNgay: '#toolbarIdtxtToDate',
    thuoc: {
      tab: ['#tabThuocTab', '#tabThuoc'],
      tabText: ['thuốc'],
      pre: 'tabThuoc',
      list: 'tabThuocgrdThuoc',
      listTab: '#tabThuoctab0',
      ngayCol: 'NGAYMAUBENHPHAM',
      detailTab: '#tabThuoctab1',
      detail: 'tabThuocgrdChiTietThuoc',
      cols: { ten: 'TENDICHVU', ndhl: 'NDHL', sl: 'SOLUONG', songay: 'NGAYDUNG', dd: 'DUONGDUNG', hdsd: 'HUONGDANSUDUNG' },
    },
    xn: {
      tab: ['#tabXetNghiemTab'],
      tabText: ['xét nghiệm'],
      pre: 'tabXetNghiem',
      list: 'tabXetNghiemgrdXetNghiem',
      listTab: '#tabXetNghiemtab1',
      ngayCol: 'NGAYMAUBENHPHAM',
      detailTab: '#tabXetNghiemtab2',
      detail: 'tabXetNghiemgrdXetNghiemChiTiet',
      cols: { ten: 'TENDICHVU', kq: 'GIATRI_KETQUA', cd: 'TENCHIDINH' },
    },
  };

  const readJSON = (k, def) => { try { const v = GM_getValue(k, ''); return v ? JSON.parse(v) : def; } catch (e) { return def; } };
  const writeJSON = (k, v) => GM_setValue(k, JSON.stringify(v));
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
  const btn = (txt, fn, title, cls = 'btn-warning') => h('button', { type: 'button', class: 'btn btn-sm ' + cls, style: 'margin:2px;cursor:pointer', title: title || '', onclick: fn }, txt);
  const log = (...a) => console.log('[' + PANEL_NAME + ']', ...a);
  const pad = (n) => String(n).padStart(2, '0');
  const isoCua = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const homNay = () => isoCua(new Date());
  const hienNgay = (iso) => { const [y, m, d] = String(iso).split('-'); return d + '/' + m + '/' + y; };
  const boDau = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').replace(/\s+/g, ' ').trim().toUpperCase();
  const chuanNS = (s) => {
    s = String(s || '').trim();
    let m = s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/);
    if (m) return pad(m[1]) + '/' + pad(m[2]) + '/' + m[3];
    m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (m) return pad(m[3]) + '/' + pad(m[2]) + '/' + m[1];
    return s;
  };
  const isoTuChu = (t) => { const m = String(t || '').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/); return m ? m[3] + '-' + pad(m[2]) + '-' + pad(m[1]) : ''; };
  const maBHXH = (s) => {
    s = String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    let m = s.match(/^[A-Z]{2}\d{3}(\d{10})$/);
    if (m) return m[1];
    m = s.match(/^\d{10}$/);
    return m ? s : '';
  };
  const chuanCCCD = (s) => {
    s = String(s || '').replace(/\D/g, '');
    if (s.length === 11) s = '0' + s;
    return /^(\d{12}|\d{9})$/.test(s) ? s : '';
  };
  const duoiCC = (s) => (s ? 'CCCD …' + String(s).slice(-4) : '');
  const chuanDC = (s) => boDau(s).replace(/[.,;:\-\/]+/g, ' ').replace(/\s+/g, ' ').trim();
  const rutDC = (s) => { s = String(s || '').trim(); return s.length > 28 ? s.slice(0, 27) + '…' : s; };
  const khoaBN = (ma, ten, ns, bhyt, dc) => {
    ma = String(ma || '').trim();
    if (ma) return 'MA:' + ma.toUpperCase();
    const goc = boDau(ten) + '|' + chuanNS(ns), bh = maBHXH(bhyt);
    if (bh) return 'BH:' + goc + '|' + bh;
    const d = chuanDC(dc);
    if (d) return 'DC:' + goc + '|' + d;
    return 'TN:' + goc;
  };
  const chuanGT = (s) => { const t = boDau(s); return /^NU\b/.test(t) ? 'Nữ' : /^NAM\b/.test(t) ? 'Nam' : String(s || '').trim(); };
  const coDinhDanh = (r) => !!(String(r.ma || '').trim() || maBHXH(r.bhyt) || chuanDC(r.dc));
  const maICD = (cd) => { const m = String(cd || '').toUpperCase().match(/[A-Z]\d{2}(\.\d+)?/); return m ? m[0] : ''; };
  const nhomTuChanDoan = (cd) => { const c = maICD(cd); return c ? (NHOM.find((g) => g.maRe.test(c)) || {}).id || null : null; };

  const IDX_KEY = 'qlba.idx.v1', BN_PRE = 'qlba.bn.', UI_KEY = 'qlba.ui.v1', BK_KEY = 'qlba.backup.v1';
  const docIdx = () => { const x = readJSON(IDX_KEY, {}) || {}; NHOM.forEach((g) => { if (!Array.isArray(x[g.id])) x[g.id] = []; }); return x; };
  const ghiIdx = (x) => writeJSON(IDX_KEY, x);
  const docBN = (k) => readJSON(BN_PRE + k, null);
  const ghiBN = (k, bn) => writeJSON(BN_PRE + k, bn);
  const xoaKhoa = (k) => { try { GM_deleteValue(BN_PRE + k); } catch (_) { GM_setValue(BN_PRE + k, ''); } };
  const DX_KEY = 'qlba.dx.v1', CHO_KEY = 'qlba.cho.v1', DB_KEY = 'qlba.db.v1', DUNG_KEY = 'qlba.dung.v1';
  const docDX = () => readJSON(DX_KEY, {}) || {};
  const docCho = () => readJSON(CHO_KEY, {}) || {};
  const choNhom = (cho, gid) => cho[gid] || (cho[gid] = { xoaBN: [], daXoa: [], boDaXoa: [] });
  const GOP_KEY = 'qlba.gop.v1';
  const MOC_MA_MOI = '2026-11-01';
  const docGop = () => readJSON(GOP_KEY, {}) || {};
  const theoGop = (k) => { const g = docGop(); let n = 0; while (k && g[k] && n++ < 10) k = g[k]; return k; };
  const nhomNgay = (bn, d) => (d && d.nhom) || bn.nhom;
  const ngayCuaNhom = (bn, nhom) => Object.keys(bn.ngay || {}).filter((iso) => nhomNgay(bn, bn.ngay[iso]) === nhom);

  function ganIdx(idx, nhom, k, bn) {
    let doi = false;
    const moi = { k, ma: bn.ma || '', ten: bn.ten, ns: bn.ns, bhyt: bn.bhyt || '', dc: bn.dc || '', cccd: bn.cccd || '' };
    if (nhom && !idx[nhom].some((p) => p.k === k)) { idx[nhom].push(moi); doi = true; }
    NHOM.forEach((g) => idx[g.id].forEach((p, i) => {
      if (p.k === k && (p.ma !== moi.ma || p.ten !== moi.ten || p.ns !== moi.ns || (p.bhyt || '') !== moi.bhyt || (p.dc || '') !== moi.dc || (p.cccd || '') !== moi.cccd)) {
        idx[g.id][i] = moi; doi = true;
      }
    }));
    return doi;
  }

  const coKQ = (x) => String(x.kq == null ? '' : x.kq).trim() !== '';
  const soKQ = (d) => (d.xn || []).filter(coKQ).length;
  const dsXN = (nhom) => (nhom === 'TG' ? XN_TG.concat(XN_CHUNG) : NHOM_HH.includes(nhom) ? XN_CHUNG.concat(XN_HH) : XN_CHUNG);
  const idXN = (ten, nhom) => { const t = boDau(ten), g = dsXN(nhom).find((x) => x.co(t)); return g ? g.id : ''; };
  function locXN(xn, nhom) {
    const ds = dsXN(nhom), gom = ds.map(() => []);
    (xn || []).forEach((x) => {
      const id = idXN(x.ten, nhom);
      const i = ds.findIndex((g) => g.id === id);
      if (i >= 0) gom[i].push(x);
    });
    return [].concat(...gom);
  }
  const coXN = (d, nhom, ids) => (d.xn || []).some((x) => coKQ(x) && ids.includes(idXN(x.ten, nhom)));
  const soXNTong = (d) => (typeof d.soXN === 'number' ? d.soXN : soKQ(d));

  function dauXN(d, nhom) {
    const tong = soXNTong(d), nhieu = tong > NGUONG_XN, out = [];
    if (nhom === 'TG' && coXN(d, nhom, ['FT3', 'FT4', 'TSH'])) out.push({ t: 'TSH', mau: '#c62828', chu: 'TSH', tip: 'có FT3 / FT4 / TSH' });
    if (NHOM_HH.includes(nhom) && (d.xn || []).some((x) => idXN(x.ten, nhom) === 'CNHH')) out.push({ t: 'CNHH', mau: '#c62828', chu: 'CNHH', tip: 'có PTTT1428 Test giãn phế quản (broncho modilator test)' });
    if (nhom === 'DTD' && coXN(d, nhom, ['HBA1C'])) out.push({ t: 'HbA1c', mau: '#1565c0', chu: 'HbA1c', tip: 'có kết quả HbA1c' });
    if (nhieu) out.push(
      { t: 'XN Tổng thể', mau: '#6a1b9a', chu: 'XN Tổng thể', tip: tong + ' xét nghiệm (trên ' + NGUONG_XN + ')' });
    return out;
  }

  function rutGonBN(bn) {
    let doi = false;
    const nhoms = new Set(Object.values(bn.ngay || {}).map((d) => nhomNgay(bn, d)));
    nhoms.forEach((n) => {
      ngayCuaNhom(bn, n).sort().reverse().slice(GIU_CHI_TIET).forEach((iso) => {
        const d = bn.ngay[iso];
        if (d.rutGon) return;
        if (typeof d.soXN !== 'number') d.soXN = soKQ(d);
        const giu = XN_RUT_GON[n] || [];
        d.thuoc = (d.thuoc || []).map((t) => ({ ten: t.ten }));
        d.xn = locXN(d.xn, n).filter((x) => giu.includes(idXN(x.ten, n))).map((x) => ({ ten: x.ten, kq: x.kq }));
        d.rutGon = true;
        doi = true;
      });
    });
    return doi;
  }

  function chuanHoaBN(bn) {
    let doi = false;
    const nhoms = new Set(Object.values(bn.ngay || {}).map((d) => nhomNgay(bn, d)));
    nhoms.forEach((n) => ngayCuaNhom(bn, n).sort().reverse().slice(GIU_TOI_DA).forEach((iso) => { delete bn.ngay[iso]; doi = true; }));
    return rutGonBN(bn) || doi;
  }

  const bamNhanh = (s) => { let x = 5381; for (let i = 0; i < s.length; i++) x = ((x << 5) + x + s.charCodeAt(i)) | 0; return (x >>> 0).toString(36) + '.' + s.length.toString(36); };
  const chu = (v) => (v == null ? '' : String(v));
  const chuKy = (bn, d, nhom) => bamNhanh(JSON.stringify([chu(bn.ma), chu(bn.ten), chu(bn.ns), chu(d.icd), (d.thuoc || []).map((t) => [t.ten, t.ndhl, t.sl, t.songay, t.hdsd, t.dd].map(chu)), locXN(d.xn, nhom).map((x) => [chu(x.ten), chu(x.kq)]), soXNTong(d), !!d.rutGon]));

  const TK_KEY = 'qlba.tk.v1', SS_KEY = 'qlba.ss.v1', GS_KEY = 'qlba.gs.v1';
  const TAI_NGAY_KEY = 'qlba.taiNgay.v1';
  const CHO_SHEET_MOI_KEY = 'qlba.choSheetMoi.v1';
  const hex = (buf) => Array.from(new Uint8Array(buf)).map((x) => x.toString(16).padStart(2, '0')).join('');
  const bam = async (str) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str)));
  const dsTK = () => { const x = readJSON(TK_KEY, null); return x && Array.isArray(x.users) ? x : { users: [] }; };
  const ghiTK = (x) => writeJSON(TK_KEY, x);
  const timTK = (u) => dsTK().users.find((x) => x.u.toLowerCase() === String(u || '').trim().toLowerCase()) || null;
  function phien() { const s = readJSON(SS_KEY, null); if (!s || !s.u || !timTK(s.u)) return null; return s; }
  const nguoi = () => { const s = phien(); return s ? s.u : ''; };
  const laQT = () => { const s = phien(); return !!(s && (timTK(s.u) || {}).admin); };
  function hetPhien() { const d = new Date(); d.setHours(23, 59, 59, 0); return d.getTime(); }
  async function themTK(u, p, admin) {
    const tk = dsTK(), salt = hex(crypto.getRandomValues(new Uint8Array(12)));
    tk.users = tk.users.filter((x) => x.u.toLowerCase() !== u.toLowerCase());
    tk.users.push({ u, salt, hash: await bam(salt + '|' + u + '|' + p), admin: !!admin });
    ghiTK(tk);
  }
  const kiemMK = async (r, p) => !!r && (await bam(r.salt + '|' + r.u + '|' + p)) === r.hash;
  const docGS = () => Object.assign({ url: '', secret: '', tenNS: true, tuGui: true, quyen: '' }, readJSON(GS_KEY, {}) || {});
  const laMayXem = () => { const c = docGS(); return !!c.url && c.quyen === 'doc'; };
  const laGhi = () => { const c = docGS(); return !!c.url && c.quyen !== 'doc'; };

  function apQuyenNhom() {
    const khoa = laMayXem() ? KHOA_MAY_XEM : [];
    NHOM.length = 0;
    NHOM.push(...NHOM_TAT.filter((g) => !khoa.includes(g.id)));
    if (!khoa.length) return;
    const idx = readJSON(IDX_KEY, {}) || {}, ks = new Set();
    let doi = false;
    khoa.forEach((id) => { (idx[id] || []).forEach((p) => ks.add(p.k)); if (id in idx) { delete idx[id]; doi = true; } });
    ks.forEach((k) => {
      const bn = docBN(k); if (!bn) return;
      let bo = false;
      Object.keys(bn.ngay || {}).forEach((iso) => { if (khoa.includes(nhomNgay(bn, bn.ngay[iso]))) { delete bn.ngay[iso]; bo = true; } });
      const conNhom = NHOM.some((g) => (idx[g.id] || []).some((p) => p.k === k));
      if (!Object.keys(bn.ngay || {}).length && !conNhom) xoaKhoa(k);
      else if (bo) { if (khoa.includes(bn.nhom)) bn.nhom = nhomNgay(bn, Object.values(bn.ngay)[0] || {}) || (NHOM[0] || {}).id; ghiBN(k, bn); }
    });
    if (doi) writeJSON(IDX_KEY, idx);
    const dx = docDX(), cho = docCho(), st = readJSON(DB_KEY, null);
    let dDX = false, dCho = false, dSt = false;
    khoa.forEach((id) => {
      if (id in dx) { delete dx[id]; dDX = true; }
      if (id in cho) { delete cho[id]; dCho = true; }
      if (st) ['seq', 'tep'].forEach((t) => { if (st[t] && id in st[t]) { delete st[t][id]; dSt = true; } });
    });
    if (dDX) writeJSON(DX_KEY, dx);
    if (dCho) writeJSON(CHO_KEY, cho);
    if (dSt) writeJSON(DB_KEY, st);
    if (ks.size || doi) log('🔒 máy xem: đã xoá dữ liệu nhóm khoá ' + khoa.join(', ') + ' (' + ks.size + ' bệnh nhân)');
  }
  const khoaSheet = async (k, bn) => (bn && bn.ma ? bn.ma : k.startsWith('H:') ? k.slice(2) : '#' + (await bam(k)).slice(0, 12));

  function ghiLuotQuet(r, ngay) {
    const nhom = r.nhom || nhomTuChanDoan(r.chanDoan);
    if (!nhom || !coDinhDanh(r)) return 'boQua';
    const kGoc = khoaBN(r.ma, r.ten, r.ns, r.bhyt, r.dc), k = theoGop(kGoc);
    const idx = docIdx(); let bn = docBN(k), kq;
    if (!bn && r.hk && r.hk !== k) {
      const cu = docBN(r.hk);
      if (cu) { bn = cu; xoaKhoa(r.hk); NHOM.forEach((g) => idx[g.id].forEach((p) => { if (p.k === r.hk) p.k = k; })); ghiIdx(idx); }
    }
    if (!bn) {
      bn = { ma: String(r.ma || '').trim(), ten: String(r.ten).trim(), ns: chuanNS(r.ns), gt: r.gt || '', bhyt: maBHXH(r.bhyt) ? r.bhyt : '', dc: String(r.dc || '').trim(), cccd: chuanCCCD(r.cccd), nhom, ngay: {} };
      kq = 'moi';
    } else {
      bn.ten = String(r.ten || bn.ten).trim();
      if (chuanCCCD(r.cccd)) bn.cccd = chuanCCCD(r.cccd);
      if (r.ma && k === kGoc) bn.ma = String(r.ma).trim();
      if (maBHXH(r.bhyt)) bn.bhyt = r.bhyt;
      if (String(r.dc || '').trim()) bn.dc = String(r.dc).trim();
      if (r.gt) bn.gt = r.gt;
    }
    if (ganIdx(idx, nhom, k, bn)) ghiIdx(idx);
    const cu = bn.ngay[ngay];
    if (!kq) kq = cu ? 'capNhat' : 'ngayMoi';
    let thuoc = r.thuoc || [], xn = r.xn || [];
    r.giuCu = [];
    if (cu && !thuoc.length && (cu.thuoc || []).length) { thuoc = cu.thuoc; r.giuCu.push('thuốc'); }
    if (cu && !xn.length && (cu.xn || []).length) { xn = cu.xn; r.giuCu.push('xét nghiệm'); }
    if (r.giuCu.length) log('⚠ ' + r.ten + ' ' + hienNgay(ngay) + ': lần quét lại không đọc được ' + r.giuCu.join(', ') + ' → giữ dữ liệu cũ');
    const soXN = r.giuCu.includes('xét nghiệm') ? soXNTong(cu) : (typeof r.soXN === 'number' ? r.soXN : soKQ({ xn }));
    xn = locXN(xn, nhom);
    const luc = new Date().toLocaleString('vi-VN');
    bn.ngay[ngay] = { nhom, icd: r.chanDoan || (cu && cu.icd) || '', cdTen: r.cdTen || (cu && cu.cdTen) || '', thuoc, xn, soXN, quetLuc: luc, quetBoi: nguoi(), lanQuet: ((cu && cu.lanQuet) || 0) + 1 };
    chuanHoaBN(bn);
    ghiBN(k, bn);
    return kq;
  }

  const ui = Object.assign({ x: null, y: null, c: false }, readJSON(UI_KEY, {}) || {});
  const saveUI = () => writeJSON(UI_KEY, ui);
  let sel = { nhom: null, bn: null, ngay: null, loai: null };
  let tim = '';
  const GHICHU_KEY = 'qlba.ghiChu.v1';
  let gcSua = false, gcTA = null, gcFocus = null, gcCo = false;
  let xemKhac = null;
  let running = false, dungQuet = false;
  HAD.viecKhac.push(() => running);
  let dangTai = false;
  let moRong = false;
  let hetCap2 = false;
  let boChon12 = new Set();

  const toolbar = h('div', { style: 'display:flex;flex-wrap:wrap;align-items:center;max-width:min(1000px,94vw)' });
  const colsBox = h('div', { style: 'display:flex;gap:6px;overflow-x:auto;padding-bottom:4px' });
  const detail = h('div', { style: 'margin-top:6px;max-height:260px;overflow:auto' });
  const status = h('div', { style: 'font-size:12px;color:#555;margin-top:4px;white-space:pre-wrap' });
  const body = h('div', { style: 'max-width:min(1000px,94vw);padding-top:6px' }, colsBox, detail, status);

  const nutGon = h('span', { 'data-cd': 'gon', title: 'Chỉ thanh tiêu đề', style: 'padding:1px 7px;cursor:pointer;border-left:0' }, '▁ Thu gọn');
  const nutMo = h('span', { 'data-cd': 'mo', title: 'Chuyển đổi Tóm tắt / Đầy đủ', style: 'padding:1px 7px;cursor:pointer;border-left:1px solid #90caf9' }, '≡ Tóm tắt');
  const tgl = h('span', { style: 'display:inline-flex;border:1px solid #90caf9;border-radius:4px;overflow:hidden;font-weight:400;font-size:11px;white-space:nowrap' }, nutGon, nutMo);
  const tieuDe = h('span', {}, '⠿ ' + PANEL_NAME);
  const head = h('div', { style: 'display:flex;align-items:center;justify-content:space-between;gap:12px;cursor:move;user-select:none;font-weight:700;font-size:12px;color:#0d47a1;margin-bottom:4px', title: 'Kéo để di chuyển' }, tieuDe, tgl);
  const top = h('div', { style: 'background:#e3f2fd;border-bottom:1px solid #90caf9;margin:-6px -8px 0;padding:6px 8px 4px;border-radius:6px 6px 0 0' }, head, toolbar);
  const tomTat = h('div', { style: 'font-size:12px;line-height:1.45' });
  const ttHen = h('span', { style: 'font-weight:700' });
  const lhOverlay = h('div', { style: 'display:none;position:absolute;inset:0;z-index:20;background:#fff;border-radius:6px;padding:8px 10px;overflow:auto;box-sizing:border-box;font-size:13px;color:#222' });
  const bar = h('div', { id: 'hisadQlbaBar', style: 'position:fixed;z-index:2147481000;background:rgba(255,255,255,.98);border:1px solid #888;border-radius:6px;padding:6px 8px;font-size:13px;box-shadow:0 2px 8px rgba(0,0,0,.3);color:#222' }, top, tomTat, body, lhOverlay);

  const place = (x, y) => {
    bar.style.left = Math.min(Math.max(0, x), Math.max(0, window.innerWidth - 60)) + 'px';
    bar.style.top = Math.min(Math.max(0, y), Math.max(0, window.innerHeight - 30)) + 'px';
    bar.style.right = 'auto';
  };
  if (typeof ui.x === 'number') place(ui.x, ui.y); else { bar.style.right = '12px'; bar.style.top = '70px'; }
  if (!['gon', 'tt', 'du'].includes(ui.m)) ui.m = ui.c ? 'gon' : 'du';
  if (!['tt', 'du'].includes(ui.mMo)) ui.mMo = ui.m === 'du' ? 'du' : 'tt';

  const apCheDo = () => {
    const m = ui.m;
    toolbar.style.display = m === 'du' ? 'flex' : 'none';
    body.style.display = m === 'du' ? '' : 'none';
    tomTat.style.display = '';
    top.style.borderBottom = m === 'gon' ? '0' : '1px solid #90caf9';
    top.style.margin = m === 'gon' ? '-6px -8px -6px' : '-6px -8px 0';
    top.style.borderRadius = m === 'gon' ? '6px' : '6px 6px 0 0';

    const gonKhoa = running && m !== 'gon';
    nutGon.style.background = m === 'gon' ? '#1976d2' : '#fff';
    nutGon.style.color = m === 'gon' ? '#fff' : gonKhoa ? '#aaa' : '#0d47a1';
    nutGon.style.fontWeight = m === 'gon' ? '700' : '400';
    nutGon.style.cursor = gonKhoa ? 'not-allowed' : 'pointer';

    const dich = m === 'gon' ? ui.mMo : m === 'tt' ? 'du' : 'tt';
    const moKhoa = running && dich !== 'du';
    nutMo.textContent = dich === 'du' ? '▦ Đầy đủ' : '≡ Tóm tắt';
    nutMo.title = m === 'gon' ? 'Mở lại ' + (dich === 'du' ? 'Đầy đủ' : 'Tóm tắt') : 'Chuyển sang ' + (dich === 'du' ? 'Đầy đủ' : 'Tóm tắt');
    nutMo.style.background = m !== 'gon' ? '#1976d2' : '#fff';
    nutMo.style.color = m !== 'gon' ? '#fff' : moKhoa ? '#aaa' : '#0d47a1';
    nutMo.style.fontWeight = m !== 'gon' ? '700' : '400';
    nutMo.style.cursor = moKhoa ? 'not-allowed' : 'pointer';
  };

  const datCheDo = (m) => {
    if (m === ui.m) return;
    if (running && m !== 'du') { say('⏹ Đang xuất dữ liệu – chờ xong hoặc bấm ⏹ Dừng rồi mới đổi chế độ.', '#e65100'); return; }
    ui.m = m;
    if (m === 'tt' || m === 'du') ui.mMo = m;
    ui.c = m === 'gon';
    saveUI();
    apCheDo();
    if (typeof render === 'function') render();
  };
  apCheDo();

  tgl.addEventListener('mousedown', (e) => e.stopPropagation());
  tgl.addEventListener('click', (e) => {
    e.stopPropagation();
    const t = e.target && e.target.getAttribute && e.target.getAttribute('data-cd');
    if (t === 'gon') datCheDo('gon');
    else if (t === 'mo') {
      const dich = ui.m === 'gon' ? (ui.mMo === 'du' ? 'du' : 'tt') : (ui.m === 'tt' ? 'du' : 'tt');
      datCheDo(dich);
    }
  });
  head.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    const r = bar.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
    const move = (ev) => place(ev.clientX - dx, ev.clientY - dy);
    const up = () => {
      document.removeEventListener('mousemove', move);
      document.removeEventListener('mouseup', up);
      const r2 = bar.getBoundingClientRect();
      ui.x = Math.round(r2.left);
      ui.y = Math.round(r2.top);
      saveUI();
    };
    document.addEventListener('mousemove', move);
    document.addEventListener('mouseup', up);
    e.preventDefault();
  });

  const say = (t, color) => { status.textContent = t; status.style.color = color || '#555'; };

  const bQuet = btn('🩺 Xuất Dữ Liệu Bệnh Nhân', () => chayQuet(), 'Đọc lần lượt bệnh nhân trong danh sách đang mở trên HIS, lưu bệnh nhân, ngày lấy thuốc, thuốc, xét nghiệm (danh sách trái ngày: tự lọc Xử trí + Trạng thái)', 'btn-primary');
  const bThem = btn('➕ Lưu BN đang chọn', () => luuBNDangChon(), 'Đọc và lưu riêng bệnh nhân đang chọn trên HIS', 'btn-success');
  const bXuat = btn('📤 Xuất Excel', () => xuatExcel(), 'Tải file .xlsx sao lưu toàn bộ dữ liệu', 'btn-info');
  const fileIn = h('input', { type: 'file', accept: '.xlsx,.xls', style: 'display:none' });
  fileIn.addEventListener('change', () => { if (fileIn.files[0]) nhapExcel(fileIn.files[0]); fileIn.value = ''; });
  const bNhap = btn('📥 Nhập Excel', () => { if (laMayXem() || canDN()) fileIn.click(); }, 'Nạp lại dữ liệu từ file đã xuất', 'btn-info');
  const bTK = btn('🔑 Đăng nhập', () => (phien() ? dangXuat() : dangNhap()), 'Đăng nhập để xuất dữ liệu / lưu; chưa đăng nhập = chỉ xem', 'btn-default');
  const bGS = btn('☁ Gửi Sheet', () => guiSheet({}), 'Gửi lên các file Google Sheet (mỗi nhóm 1 file) các lần khám mới / đã thay đổi và việc xoá đang chờ (dòng cũ cùng Khoá + Ngày được thay, không nhân đôi)', 'btn-info');
  const bGSCfg = btn('⚙ Google', () => cauHinhSheet(), '', 'btn-default');
  const bTai = btn('⟳', (e) => (e && e.shiftKey ? cauHinhSheet() : dongBo(true)), 'Tải thay đổi từ Google Sheet (tự chạy ở lần mở HIS đầu tiên trong ngày) · giữ Shift + bấm: đổi kết nối', 'btn-default');
  const bKhac = btn('☰ Khác', () => moKhac(), 'Tuỳ chọn khác', 'btn-default');
  const bDung = btn('⏹ Dừng', () => { dungQuet = true; say('⏹ Đang dừng sau bệnh nhân hiện tại…'); }, 'Dừng xuất dữ liệu (những người đã xong vẫn được lưu)', 'btn-danger');
  bDung.style.display = 'none';
  const info = h('span', { style: 'font-size:12px;color:#666;margin-left:6px' });
  toolbar.append(bTK, bQuet, bDung, bThem, bXuat, bNhap, fileIn, bGS, bTai, bGSCfg, bKhac, info);

  function col(title, extra) {
    const c = h('div', { style: 'min-width:150px;max-width:280px;flex:none;border:1px solid #ccc;border-radius:4px;background:#fafafa;max-height:300px;overflow-y:auto' }, h('div', { style: 'font-size:11px;font-weight:700;color:#666;padding:3px 6px;border-bottom:1px solid #ddd;background:#eee;position:sticky;top:0;z-index:1' }, title, extra || ''));
    colsBox.append(c);
    return c;
  }
  function item(c, text, on, fn, right, tip, onCtx) {
    const it = h('div', { title: tip || '', 'data-on': on ? '1' : '', style: 'padding:4px 6px;cursor:pointer;border-bottom:1px solid #eee;display:flex;justify-content:space-between;gap:6px;' + (on ? 'background:#1976d2;color:#fff;font-weight:700' : '') }, h('span', {}, text), h('span', { style: 'opacity:.85;white-space:nowrap' }, right || ''));
    it.addEventListener('click', () => { if (!running) fn(); });
    if (onCtx) it.addEventListener('contextmenu', (e) => { e.preventDefault(); if (!running) onCtx(e); });
    if (!on) {
      it.addEventListener('mouseenter', () => { it.style.background = '#e3f2fd'; });
      it.addEventListener('mouseleave', () => { it.style.background = ''; });
    }
    c.append(it);
  }
  const huy = (t, mau, tip) => h('span', { title: tip || '', style: 'background:#fff;color:' + mau + ';border:1px solid ' + mau + ';border-radius:3px;padding:0 3px;margin-left:3px;font-weight:700;font-size:11px' }, t);
  const nhan = (n, nhom) => { const ng = ngoaiNguongNgay(n.d); return [n.d.rutGon ? '🗄 ' : '', (n.d.lanQuet || 1) > 1 ? '↻' + n.d.lanQuet : ''].concat(dauXN(n.d, nhom).map((x) => huy(x.t, x.mau, x.tip)), ng.length ? [huy('⚠', '#c62828', 'Ngoài ngưỡng: ' + chuNgoaiNguong(ng))] : []); };
  const THU = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
  function ngayHen(iso, d) {
    const cac = [...new Set((d.thuoc || []).map((t) => parseInt(String(t.songay || '').replace(/[^\d]/g, ''), 10)).filter((n) => n > 0))].sort((a, b) => a - b);
    if (!cac.length) return null;
    const so = cac[cac.length - 1], [y, m, dd] = iso.split('-').map(Number);
    const hen = new Date(y, m - 1, dd + so), [y2, m2, d2] = homNay().split('-').map(Number);
    const con = Math.round((hen - new Date(y2, m2 - 1, d2)) / 86400000);
    return { iso: isoCua(hen), thu: THU[hen.getDay()], so, cac, con };
  }
  function thangLich(a, b) {
    const [y1, m1, d1] = a.split('-').map(Number), [y2, m2, d2] = b.split('-').map(Number);
    let m = (y2 - y1) * 12 + (m2 - m1);
    if (d2 < d1) m--;
    if (m < 0) return { thang: 0, ngay: 0 };
    const moc = new Date(y1, m1 - 1 + m, Math.min(d1, new Date(y1, m1 + m, 0).getDate()));
    let ngay = Math.round((new Date(y2, m2 - 1, d2) - moc) / 86400000);
    if (ngay > 30) { m++; ngay -= 30; }
    return { thang: m, ngay };
  }
  const NHOM_XNTT = ['THA', 'DTD'];
  const THANG_XNTT = 6;
  const xnTTGanNhat = (bn) => Object.keys(bn.ngay || {}).filter((iso) => soXNTong(bn.ngay[iso]) > NGUONG_XN).sort().slice(-1)[0] || '';

  function render() {
    const idx = docIdx(), xem = laMayXem(), cgs = docGS();
    gcCo = !!(gcFocus && gcFocus.moi) || (!!gcTA && document.activeElement === gcTA);
    if (gcFocus) gcFocus.moi = false;
    colsBox.innerHTML = '';
    detail.innerHTML = '';
    lhOverlay.innerHTML = '';
    lhOverlay.style.display = 'none';

    const c1 = col('Nhóm');
    NHOM.forEach((g) => item(c1, g.label, sel.nhom === g.id, () => { sel = { nhom: g.id, bn: null, ngay: null, loai: null }; render(); }, '(' + idx[g.id].length + ')'));

    if (sel.nhom) {
      const inp = h('input', { type: 'search', placeholder: 'tìm tên bệnh nhân', value: tim, style: 'width:100%;margin-top:3px;font-size:12px;padding:2px 4px;font-weight:400' });
      inp.addEventListener('input', () => { tim = inp.value; veCap2(); });
      const c2 = col('Bệnh nhân', inp);
      const list = h('div', {});
      c2.append(list);
      const dem = {};
      idx[sel.nhom].forEach((p) => { const t = boDau(p.ten) + '|' + p.ns; dem[t] = (dem[t] || 0) + 1; });
      const trungTen = (p) => dem[boDau(p.ten) + '|' + p.ns] > 1;
      const cungTen = (p) => idx[sel.nhom].filter((x) => boDau(x.ten) + '|' + x.ns === boDau(p.ten) + '|' + p.ns);
      const phanBietCC = (p) => { const cc = cungTen(p).map((x) => chuanCCCD(x.cccd)); return cc.every(Boolean) && new Set(cc).size === cc.length; };
      const trung = (p) => trungTen(p) && !phanBietCC(p);

      const veCap2 = () => {
        list.innerHTML = '';
        const q = boDau(tim);
        const chon = idx[sel.nhom].find((p) => p.k === sel.bn), gon = !q && chon && !hetCap2;
        const ds = idx[sel.nhom].filter((p) => (q ? boDau(p.ten).includes(q) : !gon || boDau(p.ten) === boDau(chon.ten))).sort((a, b) => boDau(a.ten).localeCompare(boDau(b.ten)) || String(a.ns).localeCompare(String(b.ns)));
        if (!ds.length) list.append(h('div', { style: 'padding:6px;color:#888;font-size:12px' }, idx[sel.nhom].length ? 'không tìm thấy' : 'chưa có bệnh nhân – bấm 🩺 Xuất Dữ Liệu Bệnh Nhân'));
        ds.forEach((p) => {
          const tr = trung(p), dang = sel.bn === p.k;
          const ten = tr ? h('span', { style: 'color:#c62828;font-weight:700;' + (dang ? 'background:#fff;border-radius:3px;padding:0 3px' : '') }, '⚠ ' + p.ten) : p.ten;
          const cc = trungTen(p) && p.cccd ? h('span', { style: 'color:' + (tr ? '#c62828' : '#e65100') + ';font-size:11px;' + (dang ? 'background:#fff;border-radius:3px;padding:0 3px;' : '') }, ' ' + duoiCC(p.cccd)) : '';
          const phai = tr ? [p.ns || '', ' ', h('span', { style: 'color:#c62828;font-weight:700;' + (dang ? 'background:#fff;border-radius:3px;padding:0 3px' : '') }, 'TRÙNG'), cc] : [p.ns || '', cc];
          const tip = tr ? '⚠ TRÙNG tên + ngày sinh với ' + (dem[boDau(p.ten) + '|' + p.ns] - 1) + ' người khác' + (p.cccd ? '' : ' (người này chưa có CCCD – bấm 🩺 / ➕ lưu lại để đọc CCCD)') + ' – đề nghị TRA THÔNG TIN TRỰC TIẾP trên HIS trước khi dùng dữ liệu' + (xem ? '' : ' · chuột phải: xoá') : (p.ns || '') + (trungTen(p) ? ' · cùng tên + ngày sinh với người khác nhưng KHÁC CCCD → đã phân biệt' : '') + (xem ? '' : ' · chuột phải: xoá');
          item(list, ten, dang, () => { sel = { nhom: sel.nhom, bn: p.k, ngay: null, loai: null }; moRong = false; hetCap2 = false; tim = ''; render(); }, phai, tip, xem ? null : (e) => moMenu(e.clientX, e.clientY, [[phien() ? '🗑 Xoá bệnh nhân này' : '🗑 Xoá bệnh nhân này (cần 🔑 đăng nhập)', () => xoaBN(p), !phien()]]));
        });
        if (chon && !q) {
          if (trung(chon)) list.append(h('div', { style: 'padding:4px 6px;color:#c62828;font-size:12px;font-weight:700;background:#ffebee;border-top:1px solid #ef9a9a' }, '⚠ Có ' + dem[boDau(chon.ten) + '|' + chon.ns] + ' người cùng tên + ngày sinh' + (cungTen(chon).some((x) => !x.cccd) ? ' (có người chưa có CCCD)' : '') + ' – đề nghị tra thông tin trực tiếp trên HIS', xem ? '' : h('div', { style: 'margin-top:3px' }, btn('🔗 Gộp thành 1 người…', () => gopBN(sel.nhom, chon), 'Đã tra trên HIS: đây là CÙNG 1 người (khác Mã BN / thẻ BHYT) → gộp các lần khám lại', 'btn-danger'))));
          const khac = ds.length - 1, t = h('div', { style: 'padding:4px 6px;cursor:pointer;color:#1565c0;font-size:12px;border-top:1px solid #eee' }, gon ? (khac > 0 ? '⚠ có ' + khac + ' người cùng tên · ' : '') + '▸ Hiện tất cả ' + idx[sel.nhom].length + ' bệnh nhân' : '▾ Chỉ hiện người đang chọn');
          t.addEventListener('click', () => { if (running) return; hetCap2 = !hetCap2; render(); });
          list.append(t);
        }
      };
      veCap2();
    }

    const bn = sel.bn ? docBN(sel.bn) : null;
    if (bn) {
      const c3 = col('Ngày lấy thuốc');
      item(c3, '📈 Xu hướng XN', xemKhac === 'xuhuong', () => moXem('xuhuong'), '', 'Bảng + biểu đồ nhỏ HbA1c, TSH, Glucose… qua các lần khám');
      const ngays = ngayCuaNhom(bn, sel.nhom).sort().reverse().map((iso) => ({ iso, d: bn.ngay[iso] }));
      if (!ngays.length) c3.append(h('div', { style: 'padding:6px;color:#888;font-size:12px' }, 'chưa có ngày nào'));
      const moc6 = mocTu(homNay(), HIEN_THANG);
      let tren = ngays.filter((n) => n.iso >= moc6);
      const duoi = ngays.filter((n) => n.iso < moc6);
      const cu = !tren.length && duoi.length > 0;
      if (cu) tren = [duoi.shift()];
      if (sel.ngay && duoi.some((n) => n.iso === sel.ngay)) moRong = true;
      const veNgay = (n, mo) => {
        const k = soXNTong(n.d);
        item(c3, mo ? h('span', { style: 'opacity:.6' }, hienNgay(n.iso)) : hienNgay(n.iso), sel.ngay === n.iso, () => { sel = Object.assign({}, sel, { ngay: n.iso, loai: null }); xemKhac = null; render(); }, nhan(n, sel.nhom), 'Lưu lúc ' + (n.d.quetLuc || '?') + (n.d.quetBoi ? ' bởi ' + n.d.quetBoi : '') + ((n.d.lanQuet || 1) > 1 ? ' · đã quét ' + n.d.lanQuet + ' lần' : '') + (k ? ' · tổng ' + k + ' xét nghiệm có kết quả' : ' · chưa có kết quả xét nghiệm') + (n.d.rutGon ? ' · 🗄 đã rút gọn' : ''));
      };
      tren.forEach((n) => veNgay(n, cu));
      if (cu) c3.append(h('div', { style: 'padding:3px 6px;color:#e65100;font-size:11px;border-bottom:1px solid #eee' }, '⚠ không có lần nào trong ' + HIEN_THANG + ' tháng gần đây'));
      if (duoi.length) {
        const thang = (iso) => iso.slice(5, 7) + '/' + iso.slice(0, 4);
        const t = h('div', { style: 'padding:4px 6px;cursor:pointer;color:#777;font-size:12px;border-bottom:1px solid #eee' }, moRong ? '▾ Thu gọn' : '▸ Xem thêm ' + duoi.length + ' lần trước ' + hienNgay(moc6) + ' (' + thang(duoi[duoi.length - 1].iso) + ' → ' + thang(duoi[0].iso) + ')');
        t.addEventListener('click', () => { if (running) return; moRong = !moRong; render(); });
        c3.append(t);
        if (moRong) duoi.forEach((n) => veNgay(n, true));
      }
    }

    const d = bn && sel.ngay && bn.ngay[sel.ngay] && nhomNgay(bn, bn.ngay[sel.ngay]) === sel.nhom ? bn.ngay[sel.ngay] : null;
    if (d) {
      const xnHien = locXN(d.xn, sel.nhom);
      const c4 = col('Dữ liệu');
      item(c4, '💊 Thuốc', sel.loai === 'thuoc', () => { sel.loai = 'thuoc'; xemKhac = null; render(); }, '(' + (d.thuoc || []).length + ')');
      item(c4, '🧪 Xét nghiệm', sel.loai === 'xn', () => { sel.loai = 'xn'; xemKhac = null; render(); }, '(' + xnHien.length + ')', 'Tổng ' + soXNTong(d) + ' xét nghiệm có kết quả; hiện ' + xnHien.length + ' xét nghiệm theo danh sách');
      const moiNhat = ngayCuaNhom(bn, sel.nhom).sort().slice(-1)[0];
      if (sel.ngay === moiNhat) {
        const c5 = col('Ngày Hẹn Tiếp Theo'), hn = ngayHen(sel.ngay, d), dong = (st, ...k) => c5.append(h('div', { style: 'padding:3px 6px;' + st }, ...k));
        if (!hn) dong('color:#888;font-size:12px', 'không có số ngày dùng thuốc trên đơn');
        else {
          const mau = hn.con > 0 ? '#c62828' : -hn.con <= 7 ? '#2e7d32' : '#e65100';
          dong('font-size:16px;font-weight:700;color:' + mau, hienNgay(hn.iso));
          dong('font-size:12px;color:' + mau, hn.thu + ' · ' + (hn.con > 0 ? 'còn ' + hn.con + ' ngày' : hn.con === 0 ? 'HÔM NAY' : 'đã quá ' + -hn.con + ' ngày'));
          dong('font-size:11px;color:#666;border-top:1px solid #eee', hienNgay(sel.ngay) + ' + ' + hn.so + ' ngày dùng thuốc');
          if (hn.cac.length > 1) dong('font-size:11px;color:#e65100', '⚠ đơn có số ngày khác nhau: ' + hn.cac.join(', ') + ' → lấy ' + hn.so);
        }
        if (NHOM_XNTT.includes(sel.nhom)) {
          const tt = xnTTGanNhat(bn), vien = 'margin-top:6px;border-top:1px solid #eee;';
          if (!tt) dong(vien + 'font-size:12px;font-weight:700;color:#c62828', '⚠ Chưa có lần XN Tổng thể nào trong dữ liệu');
          else {
            const st = thangLich(tt, homNay()), qua = st.thang >= THANG_XNTT, chu2 = st.thang + ' tháng' + (st.ngay ? ' ' + st.ngay + ' ngày' : '');
            if (qua) dong(vien + 'font-size:12px;font-weight:700;color:#c62828', '⚠ Đã quá ' + st.thang + ' tháng chưa làm XN Tổng thể');
            dong((qua ? '' : vien) + 'font-size:11px;color:' + (qua ? '#c62828' : '#6a1b9a'), 'XN Tổng thể gần nhất: ' + hienNgay(tt) + ' (' + (st.thang || st.ngay ? chu2 + ' trước' : 'hôm nay') + ')');
          }
        }
      }
      detail.append(h('div', { style: 'font-weight:700;margin-bottom:3px' }, bn.ten + (bn.ma ? ' · ' + bn.ma : '') + ' · ' + bn.ns + (bn.gt ? ' · ' + bn.gt : '') + (bn.cccd ? ' · ' + duoiCC(bn.cccd) : '') + ' · ngày ' + hienNgay(sel.ngay) + (d.icd ? ' · ICD ' + d.icd + (d.cdTen ? ' (' + d.cdTen + ')' : '') : '') + ' ', h('span', { style: 'font-weight:400;color:#2e7d32' }, 'lưu lúc ' + (d.quetLuc || '?') + (d.quetBoi ? ' bởi ' + d.quetBoi : '') + ((d.lanQuet || 1) > 1 ? ' · đã quét ' + d.lanQuet + ' lần' : ''))));
      if (d.rutGon) detail.append(h('div', { style: 'margin:2px 0 4px;color:#6d4c41;font-size:12px' }, '🗄 Đã rút gọn (cũ hơn ' + GIU_CHI_TIET + ' lần gần nhất) – chỉ còn tên thuốc' + (XN_RUT_GON[sel.nhom] ? ' và xét nghiệm chính kèm kết quả' : '') + '.'));
      const bang = (cols, rows, kieu) => h('table', { style: 'border-collapse:collapse;font-size:12px;width:100%' }, h('tr', {}, cols.map((c) => h('th', { style: 'border:1px solid #ccc;background:#eee;padding:2px 6px;text-align:left' }, c[0]))), rows.length ? rows.map((r) => h('tr', {}, cols.map((c) => h('td', { style: 'border:1px solid #ddd;padding:2px 6px;' + (kieu ? kieu(r) : '') }, r[c[1]] == null ? '' : r[c[1]])))) : h('tr', {}, h('td', { colspan: cols.length, style: 'padding:4px;color:#888' }, 'không có dữ liệu')));
      if (sel.loai !== 'xn') detail.append(h('div', { style: 'margin:4px 0 2px;font-weight:700' }, '💊 Thuốc'), bang([['Tên thuốc', 'ten'], ['Hàm lượng', 'ndhl'], ['Số lượng', 'sl'], ['Số ngày', 'songay'], ['Đường dùng', 'dd'], ['Hướng dẫn sử dụng', 'hdsd']], d.thuoc || []));
      if (sel.loai !== 'thuoc') detail.append(h('div', { style: 'margin:6px 0 2px;font-weight:700' }, '🧪 Xét nghiệm (tổng ' + soXNTong(d) + ' có kết quả)'), bang([['Tên xét nghiệm', 'ten'], ['Kết quả', 'kq']], xnHien.map((r) => { const id = khoaNguong(r.ten), c = id && coKQ(r) ? vuotNguong(id, r.kq) : ''; return c ? Object.assign({}, r, { kq: String(r.kq).trim() + ' ' + c, __ng: 1 }) : r; }), (r) => (r.__ng ? 'color:#c62828;font-weight:700;background:#ffebee' : idXN(r.ten, sel.nhom) === 'GLU' ? 'color:#c62828;font-weight:700' : '')));
    }

    if (xemKhac === 'qua3t') { detail.innerHTML = ''; detail.append(veQuaHan(idx)); }
    if (xemKhac === 'dsdd') { detail.innerHTML = ''; detail.append(veDSDayDu(idx)); }
    if (xemKhac === 'qua12') { detail.innerHTML = ''; detail.append(veQua12()); }
    if (xemKhac === 'daxoa') { detail.innerHTML = ''; detail.append(veDaXoa()); }
    if (xemKhac === 'ghichu') { detail.innerHTML = ''; detail.append(veGhiChu()); }
    const XEM29 = { nhacxn: veNhacXN, lohen: veLoHen, xuhuong: veXuHuong, thongke: veThongKe, kyso: veKySo };
    detail.style.maxHeight = XEM29[xemKhac] ? '62vh' : '260px';
    if (XEM29[xemKhac]) { detail.innerHTML = ''; try { detail.append(XEM29[xemKhac]()); } catch (e) { detail.append(h('div', { style: 'color:#c62828' }, '✖ ' + (e && e.message || e))); log(e); } }
    if (xemKhac === 'lichhen') {
      lhOverlay.innerHTML = '';
      lhOverlay.append(veLichHen());
      lhOverlay.style.display = 'block';
    }

    const dn = !!phien(), ban = running || dangTai;
    const tat = (b, v) => { b.disabled = v; b.style.opacity = v ? '.45' : '1'; };
    [bQuet, bThem, bGS].forEach((b) => tat(b, ban || !dn));
    tat(bXuat, running || !(dn || xem));
    tat(bNhap, ban || !(dn || xem));
    tat(bTai, ban);
    tat(bKhac, running);
    bTK.textContent = dn ? '👤 ' + nguoi() + ' · Đăng xuất' : (dsTK().users.length ? '🔑 Đăng nhập' : '🔑 Tạo tài khoản quản trị');
    bTK.disabled = running;
    const an = (b, v) => { b.style.display = v ? 'none' : ''; };
    an(bTK, xem); an(bQuet, xem); an(bThem, xem);
    if (!cgs.url) {
      bGSCfg.textContent = '⚙ Kết nối';
      bGSCfg.className = 'btn btn-sm btn-primary';
      bGSCfg.title = 'Kết nối Google Sheet: dán link Web App + mã ghi (máy quản trị) hoặc mã đọc (máy xem)';
    } else {
      bGSCfg.textContent = '⚙ Google';
      bGSCfg.className = 'btn btn-sm btn-default';
      bGSCfg.title = 'Quản trị: đổi link Google Sheet (Apps Script 3.3 Web App) / mã';
    }
    an(bGSCfg, cgs.url ? xem || !laQT() : false);
    an(bGS, xem || !dn || !cgs.url);
    an(bTai, !cgs.url);
    bDung.style.display = running && !xem ? '' : 'none';

    apCheDo();
    if (ui.m === 'tt') {
      tieuDe.textContent = '';
      tieuDe.append('⠿ QLBA');
      veTomTat();
      if (dangTai) tieuDe.append(' · ⟳');
    } else {
      tieuDe.textContent = '⠿ ' + PANEL_NAME + (xem ? ' · 👁 Máy xem' : cgs.url && cgs.quyen === 'ghi' ? ' · 🛡 Quản trị' : '') + (dangTai && ui.m !== 'du' ? ' · ⟳' : '');
    }
    if (ui.m !== 'tt') veTomTat();

    const tong = NHOM.map((g) => g.label + ': ' + idx[g.id].length).join(' · ');
    const bk = readJSON(BK_KEY, null);
    const tre = bk ? Math.floor((Date.now() - bk) / 86400000) : null;
    const nhacBK = !xem && (tre == null || tre > NHAC_SAO_LUU_NGAY);
    const db = readJSON(DB_KEY, null), dung = readJSON(DUNG_KEY, {}) || {};
    const day = NHOM.filter((g) => dung[g.label] >= CANH_BAO_PT).map((g) => g.label + ' ' + dung[g.label] + '%');
    const luc = db && db.luc ? new Date(db.luc) : null;
    info.textContent = (xem ? '' : dn ? '' : '👁 CHỈ XEM · ') + (xem ? '' : (cachLay() === 'moi' ? '⚡ cách mới · ' : '')) + tong + (xem ? '' : ' · sao lưu: ' + (bk ? new Date(bk).toLocaleDateString('vi-VN') : 'chưa') + (nhacBK ? ' ⚠ nên 📤 Xuất Excel' : '')) + (cgs.url ? ' · ⟳ ' + (dangTai ? 'đang tải…' : luc ? 'cập nhật ' + luc.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) + (isoCua(luc) !== homNay() ? ' ' + luc.toLocaleDateString('vi-VN') : '') : 'chưa tải') : '') + (day.length ? ' · ⚠ Google Sheet đã dùng ' + day.join(', ') + ' giới hạn' : '');
    info.style.color = day.length ? '#c62828' : nhacBK ? '#e65100' : '#455a64';
    info.style.fontWeight = day.length ? '700' : '400';
  }

  let ttBN = null;
  const TT_THU_TU = ['DTD', 'TG', 'THA', 'TM', 'COPD', 'HPQ'];
  const TT_XN = { DTD: [['GLU', 'Glucose'], ['HBA1C', 'HbA1c']], TG: [['TSH', 'TSH'], ['FT3', 'FT3'], ['FT4', 'FT4']] };
  const TT_DO = ['GLU', 'TSH'];
  const conDG = (ten) => {
    const m = boDau(ten).match(/^(?:DINH LUONG\s+)?(NA|NATRI|K|KALI|CL|CLO|CLORUA)\b/);
    return !m ? null : /^NA/.test(m[1]) ? 'Na+' : /^K/.test(m[1]) ? 'K+' : 'Cl';
  };

  function veTomTat() {
    tomTat.innerHTML = '';
    ttHen.innerHTML = '';
    const dong = (st, ...k) => tomTat.append(h('div', { style: 'padding:1px 0;' + (st || '') }, ...k));
    const xam = 'color:#888';
    let t = ttBN;
    if (!t && sel.bn) t = { k: sel.bn };
    if (!t) { dong(xam, '🔎 Bấm chọn bệnh nhân trên HIS để xem tóm tắt.'); return; }
    if (t.canhBao) { dong('color:#c62828;font-weight:700', t.canhBao); return; }
    if (t.chuaCo) { dong(xam, t.chuaCo); return; }
    const bn = docBN(t.k);
    if (!bn) { dong(xam, '🔎 Bệnh nhân này không còn trong dữ liệu.'); return; }
    const idx = docIdx();
    const nhoms = TT_THU_TU.filter((n) => NHOM.some((g) => g.id === n) && (idx[n] || []).some((p) => p.k === t.k) && ngayCuaNhom(bn, n).length);
    const namSinh = (String(bn.ns || '').match(/(\d{4})/) || [])[1] || '';
    const dau = h('div', { style: 'padding:1px 0;font-weight:700;font-size:13px;color:#0d47a1' }, '👤 ' + bn.ten + (namSinh ? ' · ' + namSinh : ''));
    tomTat.append(dau);
    if (!nhoms.length) { dong(xam, 'chưa có lần lấy thuốc nào'); return; }

    const hens = [];
    PHONG.forEach((ph) => {
      const ns2 = ph.nhom.filter((n) => nhoms.includes(n));
      if (!ns2.length) return;
      const lay = ns2.map((n) => ngayCuaNhom(bn, n).sort().slice(-1)[0] || '').sort().slice(-1)[0];
      if (lay) hens.push({ ph: ph.id, hn: ngayHen(lay, bn.ngay[lay]) });
    });
    const coHen = hens.filter((x) => x.hn), cungNgay = coHen.length > 1 && coHen.every((x) => x.hn.iso === coHen[0].hn.iso);
    const phongMay = laMayXem() ? 'P104' : 'P105';
    const hienHen = (x, ten) => {
      const hn = x.hn, dauChu = ten ? ten + ' ' : '';
      if (!hn) return h('span', { style: 'color:#888;font-weight:400' }, dauChu + 'chưa có ngày hẹn');
      const mau = hn.con > 0 ? '#c62828' : -hn.con <= 7 ? '#2e7d32' : '#e65100';
      return h('span', { style: 'color:' + mau }, dauChu + hienNgay(hn.iso) + ' (' + hn.thu + ')', h('span', { style: 'font-weight:400' }, ' · ' + (hn.con > 0 ? 'còn ' + hn.con + ' ngày' : hn.con === 0 ? 'HÔM NAY' : (-hn.con <= 7 ? 'đã qua ' : 'đã quá ') + -hn.con + ' ngày')));
    };
    if (hens.length) {
      ttHen.append(' · 📅 ');
      if (cungNgay) ttHen.append(hienHen(coHen[0], hens.map((x) => x.ph).join(' · ')));
      else if (hens.length === 1) ttHen.append(hienHen(hens[0], hens[0].ph !== phongMay ? hens[0].ph : ''));
      else hens.forEach((x, i) => { if (i) ttHen.append(h('span', { style: 'color:#888' }, ' · ')); ttHen.append(hienHen(x, x.ph)); });
    }

    const phMay = PHONG.find((p) => p.id === (laMayXem() ? 'P104' : 'P105'));
    const nhomsHien = nhoms.filter((n) => phMay.nhom.includes(n));
    if (!nhomsHien.length) { dong(xam, 'Không khám tại ' + phMay.id); return; }
    const tatNgay = Object.keys(bn.ngay || {}).filter((iso) => phMay.nhom.includes(nhomNgay(bn, bn.ngay[iso]))).sort().reverse();
    const ganNhat = (id) => {
      for (const iso of tatNgay) {
        const d = bn.ngay[iso], x = (d.xn || []).find((y) => coKQ(y) && idXN(y.ten, 'TG') === id);
        if (x) return { kq: String(x.kq).trim(), iso };
      }
      return null;
    };
    const nhanTT = (s) => h('span', { style: 'display:inline-block;min-width:118px;font-weight:700' }, s);
    const tenThuoc = (x) => {
      const t2 = String(x.ten || '').trim(), bt = boDau(t2).replace(/\s+/g, '');
      const phan = [...new Set(String(x.ndhl || '').split(/[\/;]/).map((s) => s.trim()).filter(Boolean))].filter((s) => !bt.includes(boDau(s).replace(/\s+/g, '')));
      return phan.length ? t2 + ' ' + phan.join('/') : t2;
    };
    const soTT = (v) => String(v == null ? '' : v).replace(/,/g, '.').trim();
    const dongThuoc = (x) => {
      const ten = tenThuoc(x); if (!ten) return null;
      const ngay = soTT(x.songay), sl = soTT(x.sl), dd = boDau(x.dd);
      const vien = !dd || /UONG|NGAM/.test(dd);
      const phu = [];
      if (ngay) phu.push(ngay + ' ngày');
      if (sl) phu.push(vien ? sl + ' viên' : 'SL ' + sl);
      return h('div', { style: 'padding:0 0 0 118px' }, '• ' + ten, phu.length ? h('span', { style: 'color:#1565c0;white-space:nowrap' }, ' — ', h('b', {}, phu.join(' · '))) : '');
    };

    nhomsHien.forEach((n) => {
      const lb = nhanNhom(n), moiNhat = ngayCuaNhom(bn, n).sort().slice(-1)[0];
      if (n === 'COPD' || n === 'HPQ') { dong('', nhanTT(lb), 'Ngày Lấy Thuốc Gần Nhất: ' + hienNgay(moiNhat)); return; }
      const cum = [], theoNgay = {};
      (TT_XN[n] || []).forEach(([id, ten]) => {
        const v = ganNhat(id), khoa = v ? v.iso : '';
        if (!(khoa in theoNgay)) { theoNgay[khoa] = { iso: khoa, ds: [] }; cum.push(theoNgay[khoa]); }
        theoNgay[khoa].ds.push({ id, ten, kq: v ? v.kq : '–' });
      });
      cum.sort((a, b) => (!a.iso) - (!b.iso));
      const xn = cum.map((c) => h('span', { style: 'margin-right:12px;white-space:nowrap' }, ...c.ds.map((x, i) => h('span', {}, (i ? ' · ' : '') + x.ten + ' ', h('b', { style: vuotNguong(x.id, x.kq) ? 'color:#c62828;background:#ffebee' : TT_DO.includes(x.id) ? 'color:#c62828' : '' }, x.kq + (vuotNguong(x.id, x.kq) ? ' ' + vuotNguong(x.id, x.kq) : '')))), c.iso ? h('span', { style: 'color:#888' }, ' (' + hienNgay(c.iso) + ')') : ''));
      if (xn.length) dong('', nhanTT(lb), ...xn);
      const d = bn.ngay[moiNhat], thuoc = (d.thuoc || []).map(dongThuoc).filter(Boolean);
      dong(xn.length ? 'padding-left:118px' : '', xn.length ? '' : nhanTT(lb), '💊 ' + hienNgay(moiNhat) + (thuoc.length ? ' (' + thuoc.length + ' thuốc):' : ': '), thuoc.length ? '' : h('span', { style: xam }, 'không có thuốc'));
      thuoc.forEach((e) => tomTat.append(e));
    });

    if (nhomsHien.some((n) => n !== 'COPD' && n !== 'HPQ')) {
      for (const iso of tatNgay) {
        const v = {};
        (bn.ngay[iso].xn || []).forEach((x) => { const c = conDG(x.ten); if (c && coKQ(x) && !v[c]) v[c] = String(x.kq).trim(); });
        if (!Object.keys(v).length) continue;
        dong('', nhanTT('⚡ Điện giải'), ['Na+', 'K+', 'Cl'].map((c) => h('span', { style: 'margin-right:10px;white-space:nowrap' }, c + ' ', h('b', { style: v[c] && vuotNguong({ 'Na+': 'NA', 'K+': 'K', Cl: 'CL' }[c], v[c]) ? 'color:#c62828;background:#ffebee' : '' }, (v[c] || '–') + (v[c] ? ' ' + vuotNguong({ 'Na+': 'NA', 'K+': 'K', Cl: 'CL' }[c], v[c]) : '').replace(/ $/, '')))), h('span', { style: 'color:#888' }, '(' + hienNgay(iso) + ')'));
        break;
      }
    }
  }

  function moKhac() {
    if (running) return;
    const r = bKhac.getBoundingClientRect();
    const n12 = dsQua12().tong, dx = docDX(), ndx = NHOM.reduce((s, g) => s + (dx[g.id] || []).length, 0);
    const coXoaHet = laMayXem() || laQT();
    moMenu(r.left, r.bottom + 2, [
      ['📋 Danh sách đầy đủ (' + demDSDayDu() + ' người)', () => { xemKhac = 'dsdd'; render(); }, false, '#1565c0'],
      ['📋 Bệnh nhân quá ' + QUA_THANG + ' tháng chưa có lần lấy thuốc', () => { xemKhac = 'qua3t'; render(); }, false, '#1565c0'],
      ['🗑 Bệnh nhân quá ' + XOA_THANG + ' tháng không khám (' + n12 + ')', () => { xemKhac = 'qua12'; boChon12 = new Set(); render(); }, false, '#1565c0'],
      ['🗂 Danh sách đã xoá (' + ndx + ')', () => { xemKhac = 'daxoa'; render(); }, false, '#1565c0'],
      ['📝 Ghi chú' + ((readJSON(GHICHU_KEY, {}) || {}).text ? ' ●' : ''), () => { xemKhac = 'ghichu'; gcSua = false; render(); }, false, '#6a1b9a'],
      ['📊 Lịch hẹn – số bệnh nhân dự kiến đến lấy thuốc', () => { xemKhac = 'lichhen'; render(); }, false, '#1565c0'],
      ['📄 Xuất danh sách bệnh nhân (Excel)', () => xuatDanhSach(), false, '#2e7d32'],
      ['⏰ Nhắc xét nghiệm đến hạn', () => moXem('nhacxn'), false, '#c62828'],
      ['📅 Lỡ hẹn tái khám (' + dsLoHen().length + ')', () => moXem('lohen'), false, '#c62828'],
      ['📈 Xu hướng xét nghiệm' + (sel.bn ? '' : ' (chọn bệnh nhân trước)'), () => moXem('xuhuong'), !sel.bn, '#1565c0'],
      ['📊 Thống kê theo tháng', () => moXem('thongke'), false, '#1565c0'],
      ['⚙ Cài đặt nhắc xét nghiệm, ngưỡng kết quả, ký số', () => caiDatXN(), false, '#455a64'],
      ['✍ Ký số hàng loạt tờ điều trị' + (laMayXem() ? ' (máy xem không dùng)' : ''), () => { datCheDo('du'); moKySo(); }, laMayXem(), '#6a1b9a'],
      ['☁ Gửi lại tệp đã ký chờ lên Google Drive (' + docHangDoi().length + ')', () => xuLyHangDoi(false), !docHangDoi().length, '#455a64'],
      [(cachLay() === 'cu' ? '◉' : '○') + ' Cách lấy dữ liệu: CŨ – bấm từng tab trên HIS', () => doiCach('cu'), laMayXem(), '#455a64'],
      [(cachLay() === 'moi' ? '◉' : '○') + ' Cách lấy dữ liệu: MỚI – API nội bộ HIS' + (API_SAN_SANG ? ' (nhanh hơn – thử nghiệm)' : ' (chưa sẵn sàng)'), () => doiCach('moi'), laMayXem(), '#455a64'],
    ].concat(!laMayXem() && phien() ? [['🔁 Đổi mật khẩu (' + nguoi() + ')', () => doiMatKhau(), false, '#455a64']] : [])
      .concat(coXoaHet ? [['🧹 Xoá toàn bộ dữ liệu trên máy này' + (dangTai || dangGui ? ' (đang tải / gửi Sheet…)' : ''), () => xoaToanBo(), dangTai || dangGui, '#c62828']] : []));
  }

  async function xoaToanBo() {
    if (running || dangTai || dangGui) { say('⏳ Đang xuất dữ liệu / tải / gửi Sheet – chờ xong rồi xoá.', '#e65100'); return; }
    const xem = laMayXem();
    if (!xem && !laQT()) { say('🔒 Chỉ tài khoản QUẢN TRỊ (🔑 đăng nhập) mới xoá toàn bộ dữ liệu.', '#c62828'); return; }
    const tatCa = GM_listValues(), bnKeys = tatCa.filter((k) => k.startsWith(BN_PRE));
    const demNhom = {}; let soBN = 0, soLuot = 0;
    bnKeys.forEach((k) => {
      const bn = readJSON(k, null); if (!bn) return;
      soBN++;
      Object.values(bn.ngay || {}).forEach((d) => { const n = nhomNgay(bn, d); demNhom[n] = (demNhom[n] || 0) + 1; soLuot++; });
    });
    const ok1 = await new Promise((res) => {
      const ov = h('div', { 'data-hisad-qlba-modal': '1', style: 'position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,.45);z-index:2147483000;display:flex;align-items:center;justify-content:center' });
      const box = h('div', { style: 'background:#fff;border-radius:6px;padding:14px 16px;width:min(440px,92vw);font-size:13px;color:#222;max-height:90vh;overflow:auto' });
      const bkTxt = h('div', { style: 'margin:6px 0' });
      const nutTiep = btn('Tiếp tục', () => done(true), '', 'btn-danger');
      const kiemBK = () => {
        const bk = readJSON(BK_KEY, null), moi = !!bk && Date.now() - bk < 86400000, can = !xem && !moi;
        bkTxt.textContent = 'Sao lưu gần nhất: ' + (bk ? new Date(bk).toLocaleString('vi-VN') : 'chưa có') + (can ? ' – ⚠ cần 📤 Xuất Excel trước khi xoá' : moi ? ' ✔' : '');
        bkTxt.style.color = can ? '#c62828' : '#2e7d32';
        nutTiep.disabled = can;
        nutTiep.style.opacity = can ? '.45' : '1';
      };
      const done = (v) => { ov.remove(); res(v); };
      box.append(
        h('div', { style: 'font-weight:700;font-size:14px;margin-bottom:8px;color:#c62828' }, '🧹 Xoá toàn bộ dữ liệu trên máy này'),
        h('div', { style: 'white-space:pre-wrap' }, 'Sẽ xoá: ' + soBN + ' bệnh nhân · ' + soLuot + ' lượt khám\n  (' + NHOM_TAT.map((g) => g.label + ' ' + (demNhom[g.id] || 0)).join(' · ') + ')\n  + Danh sách đã xoá, bảng gộp, trạng thái tải / gửi Sheet\nGiữ lại: tài khoản, đăng nhập, kết nối Google Sheet, ghi chú, cài đặt panel\n\nKHÔNG xoá trên Google Sheet – Sheet phải làm mới riêng (5 file mới trong Apps Script).\nCần bấm nút này trên TỪNG máy (máy quản trị và các máy xem).'),
        bkTxt,
        h('div', { style: 'text-align:right;margin-top:10px' }, xem ? '' : btn('📤 Xuất Excel ngay', () => { xuatExcel(); kiemBK(); }, 'Sao lưu toàn bộ dữ liệu ra file .xlsx', 'btn-info'), btn('Huỷ', () => done(false), '', 'btn-default'), nutTiep));
      box.addEventListener('keydown', (e) => { if (e.key === 'Escape') done(false); });
      ov.append(box);
      document.body.append(ov);
      kiemBK();
    });
    if (!ok1) return;
    const v = await hopThoai('🧹 Xác nhận lần cuối', [
      { type: 'note', label: 'Xoá ' + soBN + ' bệnh nhân · ' + soLuot + ' lượt khám trên máy này. Không khôi phục được (trừ khi 📥 Nhập lại file Excel đã sao lưu).' },
      { name: 'xn', label: 'Gõ chữ XOA để xác nhận' }], 'Xoá');
    if (!v || boDau(v.xn) !== 'XOA') { if (v) say('🧹 Chưa xoá – phải gõ đúng chữ XOA.', '#e65100'); return; }
    if (running || dangTai || dangGui) { say('⏳ Đang xuất dữ liệu / tải / gửi Sheet – chưa xoá.', '#e65100'); return; }
    const del = (k) => { try { GM_deleteValue(k); } catch (_) { GM_setValue(k, ''); } };
    GM_listValues().filter((k) => k.startsWith(BN_PRE)).forEach(del);
    [IDX_KEY, DX_KEY, CHO_KEY, GOP_KEY, DB_KEY, DUNG_KEY, TAI_NGAY_KEY, BK_KEY].forEach(del);
    GM_setValue(CHO_SHEET_MOI_KEY, '1');
    sel = { nhom: null, bn: null, ngay: null, loai: null }; tim = ''; ttBN = null; xemKhac = null; moRong = false; hetCap2 = false; boChon12 = new Set();
    log('🧹 xoá toàn bộ dữ liệu: ' + soBN + ' bệnh nhân, ' + soLuot + ' lượt khám' + (xem ? ' (máy xem)' : ' bởi ' + nguoi()));
    render();
    say('🧹 Đã xoá ' + soBN + ' bệnh nhân · ' + soLuot + ' lượt khám trên máy này. Đã tắt tự tải từ Google Sheet – khi Sheet đã làm mới, bấm ⟳ (sẽ hỏi xác nhận 1 lần).', '#c62828');
  }

  function veGhiChu() {
    const gc = readJSON(GHICHU_KEY, {}) || {}, qt = laQT() && !laMayXem(), wrap = h('div', {});
    if (gcSua && !qt) gcSua = false;
    const dong = () => { xemKhac = null; gcSua = false; gcTA = null; render(); };
    const nut = [];
    if (gcSua) {
      nut.push(btn('💾 Lưu', () => {
        if (!laQT()) { say('🔒 Chỉ tài khoản quản trị được sửa ghi chú.', '#c62828'); return; }
        const t = gcTA ? gcTA.value.replace(/\s+$/, '') : '';
        writeJSON(GHICHU_KEY, { text: t, luc: Date.now(), boi: nguoi() });
        gcSua = false; gcTA = null;
        say('📝 Đã lưu ghi chú.', '#2e7d32');
        render();
      }, '', 'btn-success'));
      nut.push(btn('Huỷ', () => { gcSua = false; gcTA = null; render(); }, '', 'btn-default'));
    } else if (qt) nut.push(btn('✏ Sửa', () => { gcSua = true; gcTA = null; gcFocus = { a: (gc.text || '').length, b: (gc.text || '').length, moi: true }; render(); }, '', 'btn-info'));
    nut.push(btn('✖ Đóng', dong, '', 'btn-default'));
    wrap.append(h('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:8px;font-weight:700;margin-bottom:3px' }, h('span', {}, '📝 Ghi chú'), h('span', { style: 'white-space:nowrap' }, ...nut)));
    if (gc.luc) wrap.append(h('div', { style: 'font-size:11px;color:#888;margin-bottom:3px' }, 'Sửa lần cuối: ' + new Date(gc.luc).toLocaleString('vi-VN') + (gc.boi ? ' · ' + gc.boi : '')));
    if (gcSua) {
      if (!gcTA) {
        gcTA = h('textarea', { rows: '10', style: 'width:100%;box-sizing:border-box;font-size:13px;padding:4px 6px;resize:vertical;font-weight:400' });
        gcTA.value = gc.text || '';
        const nho = () => { gcFocus = { a: gcTA.selectionStart, b: gcTA.selectionEnd }; };
        gcTA.addEventListener('input', nho); gcTA.addEventListener('keyup', nho); gcTA.addEventListener('click', nho);
      }
      wrap.append(gcTA);
      if (gcFocus && gcCo) setTimeout(() => { try { if (gcTA && gcTA.isConnected) { gcTA.focus(); gcTA.setSelectionRange(gcFocus.a, gcFocus.b); } } catch (e) {} }, 0);
    } else {
      wrap.append(h('div', { style: 'white-space:pre-wrap;font-size:13px;border:1px solid #ddd;border-radius:3px;padding:6px 8px;background:#fffde7;min-height:40px;font-weight:400' }, gc.text || 'Chưa có ghi chú.'));
      if (!qt) wrap.append(h('div', { style: 'font-size:11px;color:#888;margin-top:3px' }, laMayXem() ? '👁 Máy xem – chỉ xem ghi chú.' : '🔒 Chỉ tài khoản quản trị (🔑 đăng nhập) mới sửa được ghi chú.'));
    }
    return wrap;
  }

  function doiCach(c) {
    if (running) return;
    GM_setValue(CACH_KEY, c);
    if (c === 'moi') GM_setValue(MAAPI_KEY, '');
    say(c === 'moi' ? '⚙ Đã chọn CÁCH MỚI (API nội bộ HIS)' + (API_SAN_SANG ? ' – lỗi ở người nào thì tự chạy cách cũ cho người đó.' : ' – chưa sẵn sàng, tạm thời vẫn chạy cách cũ.') : '⚙ Đã chọn CÁCH CŨ (bấm từng tab trên HIS).', '#2e7d32');
    render();
  }
  function mocTu(iso, n) {
    const [y, m, d] = iso.split('-').map(Number), mm = m - 1 - n;
    const cuoiThang = new Date(y, mm + 1, 0).getDate();
    return isoCua(new Date(y, mm, Math.min(d, cuoiThang)));
  }
  const mocQuaThang = (n) => mocTu(homNay(), n);
  const soNgayTu = (iso) => { const [y, m, d] = iso.split('-').map(Number), t = new Date(); return Math.round((new Date(t.getFullYear(), t.getMonth(), t.getDate()) - new Date(y, m - 1, d)) / 86400000); };

  function veQuaHan(idx) {
    const moc = mocQuaThang(QUA_THANG);
    const wrap = h('div', {});
    const tieuDeQ = h('span', {});
    wrap.append(h('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:8px;font-weight:700;margin-bottom:3px' }, tieuDeQ, btn('✖ Đóng', () => { xemKhac = null; render(); }, '', 'btn-default')));
    let tong = 0;
    const th = (t) => h('th', { style: thStyle }, t), td = (t) => h('td', { style: tdStyle }, t);
    NHOM.forEach((g) => {
      const ds = [];
      idx[g.id].forEach((p) => {
        const bn = docBN(p.k); if (!bn) return;
        const cuoi = ngayCuaNhom(bn, g.id).sort().slice(-1)[0] || '';
        if (cuoi && cuoi >= moc) return;
        ds.push({ p, bn, cuoi });
      });
      ds.sort((a, b) => (a.cuoi !== b.cuoi ? (a.cuoi < b.cuoi ? -1 : 1) : boDau(a.bn.ten).localeCompare(boDau(b.bn.ten))));
      tong += ds.length;
      wrap.append(h('div', { style: 'margin:6px 0 2px;font-weight:700' }, g.label + ' (' + ds.length + ')'));
      if (!ds.length) { wrap.append(h('div', { style: 'color:#888;font-size:12px;padding:2px 6px' }, 'không có')); return; }
      const tb = h('table', { style: 'border-collapse:collapse;font-size:12px;width:100%' }, h('tr', {}, th('Họ tên'), th('Ngày sinh'), th('Mã BN'), th('Ngày Lấy Thuốc Gần Nhất'), th('Đã quá')));
      ds.forEach(({ p, bn, cuoi }) => {
        const tr = h('tr', { style: 'cursor:pointer', title: 'Bấm để mở bệnh nhân này trên cây' }, td(bn.ten), td(bn.ns || ''), td(bn.ma || ''), td(cuoi ? hienNgay(cuoi) : 'chưa có ngày nào'), td(cuoi ? soNgayTu(cuoi) + ' ngày' : ''));
        tr.addEventListener('mouseenter', () => { tr.style.background = '#e3f2fd'; });
        tr.addEventListener('mouseleave', () => { tr.style.background = ''; });
        tr.addEventListener('click', () => { if (running) return; sel = { nhom: g.id, bn: p.k, ngay: cuoi || null, loai: null }; tim = ''; moRong = false; xemKhac = null; render(); });
        tb.append(tr);
      });
      wrap.append(tb);
    });
    tieuDeQ.textContent = '📋 ' + tong + ' bệnh nhân quá ' + QUA_THANG + ' tháng chưa có lần lấy thuốc (Ngày Lấy Thuốc Gần Nhất trước ' + hienNgay(moc) + ')';
    return wrap;
  }

  let dsddTim = '';
  function demDSDayDu() {
    const idx = docIdx(); let n = 0;
    NHOM.forEach((g) => idx[g.id].forEach((p) => { const bn = docBN(p.k); if (bn && ngayCuaNhom(bn, g.id).length) n++; }));
    return n;
  }
  function veDSDayDu(idx) {
    const wrap = h('div', {}), tieuDe = h('span', {});
    const o = h('input', { type: 'text', placeholder: '🔎 Lọc theo họ tên / mã BN / ngày sinh…', style: 'width:100%;box-sizing:border-box;margin:4px 0;padding:3px 6px;font-size:12px;border:1px solid #bbb;border-radius:3px' });
    o.value = dsddTim;
    wrap.append(h('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:8px;font-weight:700;margin-bottom:3px' }, tieuDe,
      h('span', { style: 'white-space:nowrap' }, btn('📄 Xuất Excel', () => xuatDanhSach(), 'Xuất danh sách này ra file Excel', 'btn-success'), btn('✖ Đóng', () => { xemKhac = null; render(); }, '', 'btn-default'))), o);
    const th = (t) => h('th', { style: thStyle }, t), td = (t) => h('td', { style: tdStyle }, t);
    const nhoms = [];
    let tong = 0;
    NHOM.forEach((g) => {
      const ds = [];
      idx[g.id].forEach((p) => {
        const bn = docBN(p.k); if (!bn) return;
        const ngays = ngayCuaNhom(bn, g.id).sort(); if (!ngays.length) return;
        const cuoi = ngays[ngays.length - 1], d = bn.ngay[cuoi];
        ds.push({ p, bn, ngays, cuoi, d });
      });
      ds.sort((a, b) => boDau(a.bn.ten).localeCompare(boDau(b.bn.ten)) || String(a.bn.ns).localeCompare(String(b.bn.ns)));
      tong += ds.length;
      const nhan = h('div', { style: 'margin:6px 0 2px;font-weight:700' });
      wrap.append(nhan);
      if (!ds.length) { nhan.textContent = g.label + ' (0)'; wrap.append(h('div', { style: 'color:#888;font-size:12px;padding:2px 6px' }, 'không có')); return; }
      const tb = h('table', { style: 'border-collapse:collapse;font-size:12px;width:100%' }, h('tr', {}, ['STT', 'Họ tên', 'Ngày sinh', 'Mã BN', 'Giới tính', 'Số lần', 'Lần đầu', 'Lần gần nhất', 'ICD gần nhất', 'Đánh dấu', 'Ngoài ngưỡng'].map(th)));
      const dong = ds.map((x, i) => {
        const stt = td(String(i + 1));
        const tr = h('tr', { style: 'cursor:pointer', title: 'Bấm để mở bệnh nhân này trên cây' }, stt, td(x.bn.ten), td(x.bn.ns || ''), td(x.bn.ma || ''), td(x.bn.gt || ''), td(String(x.ngays.length)), td(hienNgay(x.ngays[0])), td(hienNgay(x.cuoi)), td(x.d.icd || ''), td(dauXN(x.d, g.id).map((m) => m.chu).join(', ')), h('td', { style: tdStyle + ';color:#c62828;font-weight:700' }, chuNgoaiNguong(ngoaiNguongNgay(x.d))));
        tr.addEventListener('mouseenter', () => { tr.style.background = '#e3f2fd'; });
        tr.addEventListener('mouseleave', () => { tr.style.background = ''; });
        tr.addEventListener('click', () => { if (running) return; sel = { nhom: g.id, bn: x.p.k, ngay: x.cuoi, loai: null }; tim = ''; moRong = false; xemKhac = null; render(); });
        tb.append(tr);
        return { tr, stt, khoa: boDau([x.bn.ten, x.bn.ns, x.bn.ma].join(' ')) };
      });
      wrap.append(tb);
      nhoms.push({ g, nhan, dong });
    });
    const loc = () => {
      dsddTim = o.value; const q = boDau(o.value); let hien = 0;
      nhoms.forEach(({ g, nhan, dong }) => {
        let n = 0;
        dong.forEach((r) => { const ok = !q || r.khoa.includes(q); r.tr.style.display = ok ? '' : 'none'; if (ok) r.stt.textContent = String(++n); });
        nhan.textContent = g.label + ' (' + (q ? n + '/' : '') + dong.length + ')'; hien += n;
      });
      tieuDe.textContent = '📋 Danh sách đầy đủ: ' + (q ? hien + '/' : '') + tong + ' bệnh nhân';
    };
    o.addEventListener('input', loc);
    loc();
    return wrap;
  }

  const LICH_HEN_KEY = 'qlba.lichHen.v1';
  const PHONG = [
    { id: 'P105', label: 'P105 (COPD + Hen Phế Quản + Tuyến Giáp)', nhom: ['COPD', 'HPQ', 'TG'] },
    { id: 'P104', label: 'P104 (Đái Tháo Đường + Tăng Huyết Áp + Tim Mạch)', nhom: ['DTD', 'THA', 'TM'] },
  ];
  const LH_THU = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
  const LH_THU_NGAN = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
  const isoDate = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };
  const congNgay = (iso, n) => { const d = isoDate(iso); d.setDate(d.getDate() + n); return isoCua(d); };
  const soNgayThuoc = (d) => Math.max(0, ...((d && d.thuoc) || []).map((t) => parseInt(String(t.songay || '').replace(/[^\d]/g, ''), 10)).filter((n) => n > 0 && n < 400));

  function dsLichHen() {
    const idx = docIdx(), cache = {}, ra = [], thieu = new Set();
    const xem = new Set(NHOM.map((g) => g.id));
    PHONG.forEach((ph) => {
      const nguoiSet = new Set();
      ph.nhom.filter((n) => xem.has(n)).forEach((n) => (idx[n] || []).forEach((p) => nguoiSet.add(p.k)));
      nguoiSet.forEach((k) => {
        const bn = k in cache ? cache[k] : (cache[k] = docBN(k));
        if (!bn) return;
        let lay = '', nhom = '';
        ph.nhom.filter((n) => xem.has(n)).forEach((n) => {
          const c = ngayCuaNhom(bn, n).sort().slice(-1)[0] || '';
          if (c > lay) { lay = c; nhom = n; }
        });
        if (!lay) return;
        const sn = soNgayThuoc(bn.ngay[lay]);
        if (!sn) { thieu.add(ph.id + '|' + k); return; }
        ra.push({ phong: ph.id, hen: congNgay(lay, sn), lay, sn, bn, k, nhom });
      });
    });
    return { ds: ra, thieu };
  }

  let lhChon = null;
  const daGanNgoai = new WeakSet();
  const dongLichNgoai = (e) => {
    if (xemKhac !== 'lichhen') return;
    if (e && e.target && e.target.nodeType && bar.contains(e.target)) return;
    xemKhac = null; lhChon = null; render();
  };
  const ganDongNgoai = () => allDocs().forEach((d) => {
    if (daGanNgoai.has(d)) return;
    daGanNgoai.add(d);
    try { d.addEventListener('mousedown', dongLichNgoai, true); } catch (_) {}
  });
  window.addEventListener('blur', () => setTimeout(() => { const a = document.activeElement; if (a && /^I?FRAME$/.test(a.tagName)) dongLichNgoai(null); }, 0));

  function veLichHen() {
    ganDongNgoai();
    const cfg = Object.assign({ n: 42, phong: 'all' }, readJSON(LICH_HEN_KEY, {}) || {});
    const wrap = h('div', { style: 'height:100%;display:flex;flex-direction:column' });
    const oSo = h('input', { type: 'number', min: '1', max: '180', value: String(cfg.n), style: 'width:60px;padding:1px 4px;font-weight:700;text-align:center' });
    const oPh = h('select', { style: 'padding:1px 4px' }, h('option', { value: 'all' }, 'Tất cả'), ...PHONG.map((p) => h('option', { value: p.id }, p.label)));
    oPh.value = cfg.phong;
    const chuHen = h('span', { style: 'font-weight:700' });
    const vung = h('div', { style: 'flex:1;overflow:auto' });
    wrap.append(h('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;font-weight:700;margin-bottom:6px;padding-bottom:6px;border-bottom:1px solid #90caf9' }, h('span', {}, '📊 Hẹn ', oSo, ' ngày → ', chuHen), h('span', { style: 'white-space:nowrap' }, 'Nhóm: ', oPh, ' ', btn('✖ Đóng', () => { xemKhac = null; lhChon = null; render(); }, '', 'btn-default'))), vung);
    const ve = () => {
      let n = parseInt(oSo.value, 10);
      if (!(n >= 1 && n <= 180)) n = cfg.n;
      cfg.n = n; cfg.phong = oPh.value;
      GM_setValue(LICH_HEN_KEY, JSON.stringify(cfg));
      const hn = homNay(), hen = congNgay(hn, n);
      chuHen.textContent = hienNgay(hen) + ' (' + LH_THU[isoDate(hen).getDay()] + ')';
      const { ds, thieu } = dsLichHen();
      const loc = ds.filter((x) => cfg.phong === 'all' || x.phong === cfg.phong);
      const nThieu = [...thieu].filter((s) => cfg.phong === 'all' || s.startsWith(cfg.phong + '|')).length;
      const ngays = [];
      for (let i = -7; i <= 7; i++) ngays.push(congNgay(hen, i));
      const dem = {};
      ngays.forEach((d) => { dem[d] = []; });
      loc.forEach((x) => { if (dem[x.hen]) dem[x.hen].push(x); });
      const max = Math.max(1, ...ngays.map((d) => dem[d].length));
      if (lhChon && !dem[lhChon]) lhChon = null;
      vung.innerHTML = '';
      const COT_H = 140;
      const bd = h('div', { style: 'display:flex;align-items:flex-end;gap:3px;height:' + (COT_H + 22) + 'px;border-bottom:1px solid #999;padding:0 2px' });
      const nhanLH = h('div', { style: 'display:flex;gap:3px;padding:2px 2px 0;font-size:11px;text-align:center' });
      ngays.forEach((d) => {
        const sl = dem[d].length, laHen = d === hen, cn = isoDate(d).getDay() === 0;
        const mau = laHen ? '#c62828' : cn ? '#b0bec5' : '#42a5f5';
        const cot = h('div', { style: 'flex:1;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;height:100%;cursor:pointer', title: hienNgay(d) + ' (' + LH_THU[isoDate(d).getDay()] + '): ' + sl + ' bệnh nhân – bấm để xem danh sách' }, h('div', { style: 'font-size:11px;font-weight:700;color:' + (laHen ? '#c62828' : '#333') }, String(sl)), h('div', { style: 'width:100%;border-radius:2px 2px 0 0;background:' + mau + ';height:' + (sl ? Math.max(3, Math.round((sl / max) * COT_H)) : 0) + 'px;' + (d === lhChon ? 'outline:2px solid #0d47a1;' : '') }));
        cot.addEventListener('click', () => { lhChon = lhChon === d ? null : d; ve(); });
        bd.append(cot);
        nhanLH.append(h('div', { style: 'flex:1;line-height:1.25;' + (laHen ? 'color:#c62828;font-weight:700' : cn ? 'color:#888' : '') }, d.slice(8, 10), h('br'), LH_THU_NGAN[isoDate(d).getDay()]));
      });
      vung.append(bd, nhanLH);
      vung.append(h('div', { style: 'margin-top:6px;font-weight:700;font-size:13px;color:#c62828' }, 'Ngày ' + hienNgay(hen) + ' (' + LH_THU[isoDate(hen).getDay()] + '): dự kiến ' + dem[hen].length + ' bệnh nhân đến lấy thuốc'));
      vung.append(h('div', { style: 'font-size:11px;color:#888;margin-top:2px' }, 'Tổng 15 ngày (' + hienNgay(ngays[0]) + ' → ' + hienNgay(ngays[14]) + '): ' + ngays.reduce((s, d) => s + dem[d].length, 0) + ' bệnh nhân · chỉ tính người đã có trong dữ liệu, theo Ngày Lấy Thuốc Gần Nhất + số ngày thuốc' + (nThieu ? ' · ' + nThieu + ' người thiếu số ngày thuốc – không tính' : '') + (laMayXem() && cfg.phong !== 'P104' ? ' · máy xem không có COPD, Tuyến Giáp' : '')));
      if (lhChon) {
        const th = (t) => h('th', { style: thStyle }, t), td = (t) => h('td', { style: tdStyle }, t);
        const tb = h('table', { style: 'border-collapse:collapse;font-size:12px;width:100%;margin-top:4px' }, h('tr', {}, th('Họ tên'), th('Ngày sinh'), th('Mã BN'), th('Phòng'), th('Ngày Lấy Thuốc Gần Nhất'), th('Số ngày')));
        dem[lhChon].slice().sort((a, b) => boDau(a.bn.ten).localeCompare(boDau(b.bn.ten))).forEach((x) => {
          const ten = h('td', { style: tdStyle + ';cursor:pointer;color:#1565c0', title: 'Bấm để mở bệnh nhân này trên cây' }, x.bn.ten);
          ten.addEventListener('click', () => { if (running) return; sel = { nhom: x.nhom, bn: x.k, ngay: x.lay, loai: null }; tim = ''; moRong = false; xemKhac = null; lhChon = null; render(); });
          tb.append(h('tr', {}, ten, td(x.bn.ns || ''), td(x.bn.ma || ''), td(x.phong), td(hienNgay(x.lay)), td(x.sn + ' ngày')));
        });
        vung.append(h('div', { style: 'margin-top:8px;font-weight:700' }, '📅 ' + hienNgay(lhChon) + ' (' + LH_THU[isoDate(lhChon).getDay()] + '): ' + dem[lhChon].length + ' bệnh nhân'), dem[lhChon].length ? tb : h('div', { style: 'color:#888;font-size:12px' }, 'không có'));
      }
    };
    oSo.addEventListener('input', () => { if (parseInt(oSo.value, 10) >= 1) ve(); });
    oPh.addEventListener('change', ve);
    ve();
    return wrap;
  }

  const thStyle = 'border:1px solid #ccc;background:#eee;padding:2px 6px;text-align:left';
  const tdStyle = 'border:1px solid #ddd;padding:2px 6px';
  function dsQua12() {
    const idx = docIdx(), cache = {}, tat = []; let moiNhat = '';
    NHOM.forEach((g) => idx[g.id].forEach((p) => {
      const bn = p.k in cache ? cache[p.k] : (cache[p.k] = docBN(p.k));
      if (!bn) return;
      const cuoi = ngayCuaNhom(bn, g.id).sort().slice(-1)[0] || '';
      if (cuoi > moiNhat) moiNhat = cuoi;
      tat.push({ g: g.id, p, bn, cuoi });
    }));
    if (!moiNhat) return { moc: '', moiNhat: '', ds: [], tong: 0 };
    const moc = mocTu(moiNhat, XOA_THANG);
    const ds = tat.filter((x) => x.cuoi < moc).sort((a, b) => (a.cuoi !== b.cuoi ? (a.cuoi < b.cuoi ? -1 : 1) : boDau(a.bn.ten).localeCompare(boDau(b.bn.ten))));
    return { moc, moiNhat, ds, tong: ds.length };
  }
  const soThang = (iso) => Math.floor(soNgayTu(iso) / 30.44);

  function veQua12() {
    const r = dsQua12(), wrap = h('div', {}), quanTri = !laMayXem() && !!phien();
    const khoa = (x) => x.g + '|' + x.p.k;
    const daChon = () => r.ds.filter((x) => !boChon12.has(khoa(x)));
    const nut = btn('🗑 Xoá', () => xoaQua12(daChon()), 'Xoá các ngày lấy thuốc + thuốc / xét nghiệm của những người đã tick – mỗi người còn 1 dòng trong 🗂 Danh sách đã xoá', 'btn-danger');
    const demNut = () => { const n = daChon().length; nut.textContent = '🗑 Xoá ' + n + ' người đã chọn'; nut.disabled = !n; nut.style.opacity = n ? '1' : '.45'; };
    wrap.append(h('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:8px;font-weight:700;margin-bottom:3px' }, h('span', {}, '🗑 ' + r.tong + ' bệnh nhân quá ' + XOA_THANG + ' tháng không khám' + (r.moc ? ' (Ngày Lấy Thuốc Gần Nhất trước ' + hienNgay(r.moc) + ' · mốc tính từ ngày dữ liệu mới nhất ' + hienNgay(r.moiNhat) + ')' : '')), h('span', { style: 'white-space:nowrap' }, quanTri && r.tong ? nut : '', btn('✖ Đóng', () => { xemKhac = null; render(); }, '', 'btn-default'))));
    if (!quanTri && r.tong) wrap.append(h('div', { style: 'font-size:12px;color:#888;margin-bottom:3px' }, laMayXem() ? '👁 Máy xem – chỉ xem, không xoá được.' : '🔒 Cần 🔑 đăng nhập để xoá.'));
    NHOM.forEach((g) => {
      const ds = r.ds.filter((x) => x.g === g.id);
      const dau = h('div', { style: 'margin:6px 0 2px;font-weight:700' }, g.label + ' (' + ds.length + ')');
      if (quanTri && ds.length) {
        const lk = (t, fn) => h('a', { href: 'javascript:void(0)', style: 'font-weight:400;font-size:12px;margin-left:8px', onclick: fn }, t);
        dau.append(lk('chọn hết', () => { ds.forEach((x) => boChon12.delete(khoa(x))); render(); }), lk('bỏ hết', () => { ds.forEach((x) => boChon12.add(khoa(x))); render(); }));
      }
      wrap.append(dau);
      if (!ds.length) { wrap.append(h('div', { style: 'color:#888;font-size:12px;padding:2px 6px' }, 'không có')); return; }
      const tb = h('table', { style: 'border-collapse:collapse;font-size:12px;width:100%' }, h('tr', {}, quanTri ? h('th', { style: thStyle }, '') : '', ['Họ tên', 'Ngày sinh', 'Mã BN', 'Ngày Lấy Thuốc Gần Nhất', 'Đã quá'].map((t) => h('th', { style: thStyle }, t))));
      ds.forEach((x) => {
        const ten = h('td', { style: tdStyle + ';cursor:pointer;color:#1565c0', title: 'Bấm để mở bệnh nhân này trên cây' }, x.bn.ten);
        ten.addEventListener('click', () => { if (running) return; sel = { nhom: g.id, bn: x.p.k, ngay: x.cuoi || null, loai: null }; tim = ''; moRong = false; xemKhac = null; render(); });
        let o = '';
        if (quanTri) {
          const cb = h('input', { type: 'checkbox' });
          cb.checked = !boChon12.has(khoa(x));
          cb.addEventListener('change', () => { if (cb.checked) boChon12.delete(khoa(x)); else boChon12.add(khoa(x)); demNut(); });
          o = h('td', { style: tdStyle }, cb);
        }
        tb.append(h('tr', {}, o, ten, h('td', { style: tdStyle }, x.bn.ns || ''), h('td', { style: tdStyle }, x.bn.ma || ''), h('td', { style: tdStyle }, x.cuoi ? hienNgay(x.cuoi) : 'chưa có ngày nào'), h('td', { style: tdStyle }, x.cuoi ? soThang(x.cuoi) + ' tháng' : '')));
      });
      wrap.append(tb);
    });
    demNut();
    return wrap;
  }

  async function xoaQua12(ds) {
    if (laMayXem() || !canDN() || running || !ds.length) return;
    if (!confirm('XOÁ toàn bộ ngày lấy thuốc + thuốc / xét nghiệm của ' + ds.length + ' bệnh nhân quá ' + XOA_THANG + ' tháng không khám?\n\nMỗi người chỉ còn 1 dòng trong 🗂 Danh sách đã xoá (Họ tên, Ngày sinh, Mã BN, các ngày lấy thuốc ' + XOA_THANG + ' tháng cuối).\nDòng trên Google Sheet cũng bị xoá. Không khôi phục được.')) return;
    const idx = docIdx(), dx = docDX(), cho = docCho(), luc = hienNgay(homNay()), het = new Set(); let i = 0;
    for (const x of ds) {
      const bn = docBN(x.p.k);
      if (!bn) { idx[x.g] = idx[x.g].filter((p) => p.k !== x.p.k); continue; }
      const ks = await khoaSheet(x.p.k, bn);
      const ngays = ngayCuaNhom(bn, x.g).sort(), cuoi = ngays[ngays.length - 1] || '';
      const tu = cuoi ? mocTu(cuoi, XOA_THANG) : '';
      const row = { id: ks + '|' + x.g + '|' + Date.now().toString(36) + (i++), khoa: ks, ma: bn.ma || '', ten: bn.ten, ns: bn.ns || '', ngay: ngays.filter((d) => d >= tu).map(hienNgay).join(', '), luc };
      ngays.forEach((d) => { delete bn.ngay[d]; });
      if (Object.keys(bn.ngay).length) ghiBN(x.p.k, bn); else { xoaKhoa(x.p.k); het.add(x.p.k); }
      idx[x.g] = idx[x.g].filter((p) => p.k !== x.p.k);
      (dx[x.g] = dx[x.g] || []).unshift(row);
      const c = choNhom(cho, x.g); c.xoaBN.push(ks); c.daXoa.push(row);
    }
    if (het.size) NHOM.forEach((g) => { idx[g.id] = idx[g.id].filter((p) => !het.has(p.k)); });
    ghiIdx(idx); writeJSON(DX_KEY, dx); writeJSON(CHO_KEY, cho);
    if (sel.bn && !docBN(sel.bn)) sel = { nhom: sel.nhom, bn: null, ngay: null, loai: null };
    boChon12 = new Set();
    say('🗑 Đã xoá ' + ds.length + ' bệnh nhân quá ' + XOA_THANG + ' tháng không khám – đã ghi vào 🗂 Danh sách đã xoá.' + (laGhi() ? (docGS().tuGui ? '' : ' Bấm ☁ Gửi Sheet để xoá trên Google Sheet.') : ''), '#c62828');
    render();
    await guiChoNeuBat();
  }

  function veDaXoa() {
    const dx = docDX(), quanTri = !laMayXem() && !!phien(), wrap = h('div', {});
    const tong = NHOM.reduce((s, g) => s + (dx[g.id] || []).length, 0);
    const tatCa = []; NHOM.forEach((g) => (dx[g.id] || []).forEach((x) => tatCa.push({ g: g.id, id: x.id })));
    wrap.append(h('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:8px;font-weight:700;margin-bottom:3px' }, h('span', {}, '🗂 Danh sách đã xoá (' + tong + ')'), h('span', { style: 'white-space:nowrap' }, quanTri && tong ? btn('🗑 Xoá hết danh sách', () => boDX(tatCa, true), '', 'btn-danger') : '', btn('✖ Đóng', () => { xemKhac = null; render(); }, '', 'btn-default'))));
    NHOM.forEach((g) => {
      const ds = (dx[g.id] || []).slice().sort((a, b) => (isoNhap(b.luc) || '').localeCompare(isoNhap(a.luc) || ''));
      wrap.append(h('div', { style: 'margin:6px 0 2px;font-weight:700' }, g.label + ' (' + ds.length + ')'));
      if (!ds.length) { wrap.append(h('div', { style: 'color:#888;font-size:12px;padding:2px 6px' }, 'không có')); return; }
      const tb = h('table', { style: 'border-collapse:collapse;font-size:12px;width:100%' }, h('tr', {}, ['Họ tên', 'Ngày sinh', 'Mã BN', 'Ngày lấy thuốc ' + XOA_THANG + ' tháng cuối', 'Ngày xoá'].map((t) => h('th', { style: thStyle }, t)), quanTri ? h('th', { style: thStyle }, '') : ''));
      ds.forEach((x) => tb.append(h('tr', {}, h('td', { style: tdStyle }, x.ten || x.khoa || ''), h('td', { style: tdStyle }, x.ns || ''), h('td', { style: tdStyle }, x.ma || ''), h('td', { style: tdStyle }, x.ngay || ''), h('td', { style: tdStyle + ';white-space:nowrap' }, x.luc || ''), quanTri ? h('td', { style: tdStyle }, h('span', { style: 'cursor:pointer;color:#c62828;font-weight:700', title: 'Xoá dòng này khỏi danh sách', onclick: () => boDX([{ g: g.id, id: x.id }], false) }, '✖')) : '')));
      wrap.append(tb);
    });
    return wrap;
  }

  async function boDX(list, hoi) {
    if (laMayXem() || !canDN() || running || !list.length) return;
    if (hoi && !confirm('Xoá HẾT ' + list.length + ' dòng trong 🗂 Danh sách đã xoá (trên máy này và trên Google Sheet)?')) return;
    const dx = docDX(), cho = docCho();
    list.forEach(({ g, id }) => {
      dx[g] = (dx[g] || []).filter((x) => x.id !== id);
      const c = choNhom(cho, g), i = c.daXoa.findIndex((x) => x.id === id);
      if (i >= 0) c.daXoa.splice(i, 1); else c.boDaXoa.push(id);
    });
    writeJSON(DX_KEY, dx); writeJSON(CHO_KEY, cho); render();
    await guiChoNeuBat();
  }

  const traiNgay = () => vis(qs(HIS.xuTri));
  function docKhoang() {
    let tu = isoTuChu(txt(qs(HIS.tuNgay))), den = isoTuChu(txt(qs(HIS.denNgay)));
    if (!tu && !den) throw new Error('Không đọc được Từ ngày / Đến ngày trên HIS (' + HIS.tuNgay + ', ' + HIS.denNgay + ') – kiểm tra 2 ô ngày rồi bấm lại.');
    if (!tu) tu = den;
    if (!den) den = tu;
    if (tu > den) { const x = tu; tu = den; den = x; }
    return { tu, den };
  }
  const khoangTxt = (k) => (!k ? '' : k.tu === k.den ? hienNgay(k.tu) : hienNgay(k.tu) + ' → ' + hienNgay(k.den));

  async function chayQuet() {
    if (running || dangTai || laMayXem() || !canDN()) return;
    const tn = traiNgay(); let khoang = null;
    if (tn) { try { khoang = docKhoang(); } catch (e) { say('✖ ' + e.message, '#c62828'); return; } }
    running = true; render();
    say('🩺 Xuất dữ liệu bệnh nhân – ' + (tn ? 'TRÁI NGÀY ' + khoangTxt(khoang) + ' (Xử trí: ' + HIS.xuTriChon + ' · Trạng thái: ' + HIS.trangThaiChon + ')' : 'danh sách đang mở trên HIS') + ' – ngày lấy thuốc = ngày chỉ định phiếu thuốc…');
    dungQuet = false;
    try {
      const bq = { khongNhom: 0, khongThuoc: {}, loi: 0, giuCu: 0, thieuMa: [], thieuDD: [], khongNgay: 0, ngoaiKhoang: [], saiNguoi: [] };
      const ds = await quetHIS(bq, tn, khoang);
      const dem = { moi: 0, ngayMoi: 0, capNhat: 0, boQua: 0 };
      const theoNhom = {}, theoNgay = {}, cap = [];
      for (const r of ds) {
        const kq = r.daGhi ? (r.kqGhi || 'ngayMoi') : ghiLuotQuet(r, r.ngayISO);
        dem[kq]++;
        if (r.giuCu && r.giuCu.length) bq.giuCu++;
        const g = r.nhom || nhomTuChanDoan(r.chanDoan);
        if (g && kq !== 'boQua') {
          theoNhom[g] = (theoNhom[g] || 0) + 1;
          theoNgay[r.ngayISO] = (theoNgay[r.ngayISO] || 0) + 1;
          cap.push(theoGop(khoaBN(r.ma, r.ten, r.ns, r.bhyt, r.dc)) + '|' + r.ngayISO);
        }
      }
      const nhomTxt = NHOM.map((g) => g.label + ': ' + (theoNhom[g.id] || 0) + ' người').join(' · ');
      const ngayTxt = Object.keys(theoNgay).sort().map((d) => hienNgay(d) + ' (' + theoNgay[d] + ')').join(', ');
      say('✔ Xuất xong – ' + nhomTxt + '\n  ngày lấy thuốc đã ghi: ' + (ngayTxt || '–') + '\n  bệnh nhân mới: ' + dem.moi + ' · đã có, thêm ngày mới: ' + dem.ngayMoi + ' · quét lại, thay dữ liệu: ' + dem.capNhat + (bq.giuCu ? ' (⚠ ' + bq.giuCu + ' người đọc trống → giữ dữ liệu cũ)' : '') + '\n  bỏ qua: ' + (NHOM.filter((g) => bq.khongThuoc[g.id]).map((g) => bq.khongThuoc[g.id] + ' ' + g.label).join(', ') || '0') + ' không có thuốc · ' + bq.khongNhom + ' mã ICD khác' + (bq.loi ? ' · ⚠ ' + bq.loi + ' người không đọc được (xem Console F12)' : '') + (bq.saiNguoi && bq.saiNguoi.length ? '\n  ⚠ ' + bq.saiNguoi.length + ' người chưa đọc được (màn hình HIS không hiện đúng người – không ghi) – chạy lại: ' + bq.saiNguoi.join(', ') : '') + (bq.ngoaiKhoang.length ? '\n  ⚠ KHÔNG CÓ PHIẾU trong khoảng ' + khoangTxt(khoang) + ' (không ghi): ' + bq.ngoaiKhoang.join(', ') : '') + (bq.thieuMa.length ? '\n  ⚠ THIẾU MÃ ICD (không ghi nhận – kiểm tra trên HIS): ' + bq.thieuMa.join(', ') : '') + (bq.thieuDD.length ? '\n  ⚠ THIẾU MÃ BN / BHYT / ĐỊA CHỈ (không ghi nhận – kiểm tra trên HIS): ' + bq.thieuDD.join(', ') : '') + (bq.khongNgay ? '\n  ⚠ ' + bq.khongNgay + ' người không đọc được ngày chỉ định phiếu → ghi tạm ngày hôm nay' : '') + (bq.khongCC ? '\n  ℹ ' + bq.khongCC + ' người không có / không đọc được số CCCD trên HIS (vẫn ghi bình thường)' : '') + (typeof bq.api === 'number' ? '\n  ⚡ cách mới: ' + bq.api + ' người đọc qua API' : '') + (bq.apiLoi ? '\n  ⚠ cách mới không dùng được (' + bq.apiLoi + ') → cả lượt đã chạy cách cũ' : '') + (bq.duPhong ? '\n  ⚠ cách mới (API) không dùng được cho ' + bq.duPhong + ' người → đã chạy cách cũ' : '') + (dungQuet ? '\n  ⏹ đã dừng giữa chừng' : '') + '\n  ✔ đã tự lưu.', '#2e7d32');
      if (cap.length) await guiSheetNeuBat({ cap });
    } catch (e) {
      if (e && e.message === 'DUNG') say('⏹ Đã dừng xuất dữ liệu. Những người đã xong vẫn được lưu.', '#e65100');
      else { say('✖ ' + (e && e.message || e), '#c62828'); log(e); }
    } finally {
      running = false; dungQuet = false; render();
      setTimeout(() => tuGopTheoMoc().catch((e) => log('tự gộp lỗi: ' + (e && e.message || e))), 300);
    }
  }

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  function allDocs(root = document, acc = []) {
    acc.push(root);
    root.querySelectorAll('iframe, frame').forEach((f) => { try { if (f.contentDocument) allDocs(f.contentDocument, acc); } catch (_) {} });
    return acc;
  }
  const qs = (s) => { for (const d of allDocs()) { const e = d.querySelector(s); if (e) return e; } return null; };
  const byId = (id) => qs('[id="' + id + '"]');
  const vis = (el) => {
    if (!el) return false;
    const s = el.ownerDocument.defaultView.getComputedStyle(el);
    return s.display !== 'none' && s.visibility !== 'hidden' && (el.offsetWidth > 0 || el.offsetHeight > 0 || el.getClientRects().length > 0);
  };
  function clickEl(el) {
    try { el.scrollIntoView({ block: 'nearest' }); } catch (_) {}
    const w = el.ownerDocument.defaultView;
    ['mousedown', 'mouseup', 'click'].forEach((t) => el.dispatchEvent(new w.MouseEvent(t, { bubbles: true, cancelable: true, view: w })));
  }
  const txt = (el) => (el ? String(el.value != null && el.tagName !== 'LABEL' && el.tagName !== 'SPAN' && el.tagName !== 'DIV' ? el.value : el.textContent).replace(/\s+/g, ' ').trim() : '');
  async function cho(fn, ms, nhanC) {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) { if (dungQuet) throw new Error('DUNG'); const v = fn(); if (v) return v; await sleep(100); }
    if (nhanC) throw new Error('hết thời gian chờ ' + nhanC);
    return null;
  }
  async function choYen(snap, ms = 6000, yen = 700) {
    let cu = snap(), t = Date.now(), t0 = Date.now();
    while (Date.now() - t0 < ms) { if (dungQuet) throw new Error('DUNG'); await sleep(150); const m = snap(); if (m !== cu) { cu = m; t = Date.now(); } else if (Date.now() - t >= yen) return; }
  }
  const gridSnap = (id) => { const g = byId(id); return g ? g.querySelectorAll('tr.jqgrow').length + ':' + g.textContent.length + ':' + g.textContent.slice(0, 200) : '-'; };
  function cell(tr, grid, colName) {
    let td = tr.querySelector('td[aria-describedby="' + grid + '_' + colName + '"]');
    if (!td) { const th = tr.ownerDocument.getElementById(grid + '_' + colName); if (th) td = tr.children[Array.from(th.parentElement.children).indexOf(th)]; }
    return td ? String(td.textContent).replace(/\s+/g, ' ').trim() : '';
  }
  function bamTab(spec) {
    for (const s of spec.tab) { const e = qs(s); if (e) { clickEl(e); return true; } }
    for (const d of allDocs()) for (const a of d.querySelectorAll('ul.nav-tabs a, .nav-tabs li > a, a[data-toggle="tab"]')) {
      const t = boDau(a.textContent);
      if (spec.tabText.some((x) => t === boDau(x))) { clickEl(a); return true; }
    }
    return false;
  }
  function luoiPhieu(spec) {
    if (spec.list) { const g = byId(spec.list); if (g) return g; }
    for (const d of allDocs()) for (const t of d.querySelectorAll('table.ui-jqgrid-btable[id^="' + spec.pre + '"]')) if (t.id !== spec.detail) return t;
    return null;
  }
  async function docChiTiet(spec, chiNgay, khoang) {
    bamTab(spec); await sleep(400);
    if (spec.listTab) { const lt = qs(spec.listTab); if (lt && vis(lt)) { clickEl(lt); await sleep(300); } }
    const list = luoiPhieu(spec);
    if (list) await choYen(() => gridSnap(list.id), 6000);
    const docDong = () => {
      const g = byId(spec.detail); if (!g) return [];
      const rs = [];
      g.querySelectorAll('tr.jqgrow').forEach((tr) => {
        const o = {};
        for (const [k, c] of Object.entries(spec.cols)) o[k] = cell(tr, spec.detail, c);
        if (o.ten) rs.push(o);
      });
      return rs;
    };
    const tatCa = list ? Array.from(list.querySelectorAll('tr.jqgrow')) : [];
    let rows = tatCa;
    const ngayDong = (tr) => isoTuChu(cell(tr, list.id, spec.ngayCol));
    if (rows.length && spec.ngayCol) {
      let cacNgay = rows.map(ngayDong).filter(Boolean);
      const coNgay = cacNgay.length > 0;
      if (khoang) cacNgay = cacNgay.filter((d) => d >= khoang.tu && d <= khoang.den);
      const ngay = chiNgay || cacNgay.sort().slice(-1)[0] || '';
      if (ngay) {
        rows = rows.filter((tr) => ngayDong(tr) === ngay);
        if (tatCa.length > rows.length) log(spec.pre + ': ' + tatCa.length + ' phiếu, lấy ' + rows.length + ' phiếu ngày ' + hienNgay(ngay) + ', bỏ ' + (tatCa.length - rows.length) + ' phiếu ngày khác');
        if (!rows.length) return { ngay, rows: [] };
        let boTick = 0;
        tatCa.forEach((tr) => { if (rows.includes(tr)) return; const cb = tr.querySelector('input.cbox, input[type=checkbox]'); if (cb && cb.checked) { clickEl(cb); boTick++; } });
        if (boTick) { log(spec.pre + ': bỏ tick ' + boTick + ' phiếu khác ngày'); await sleep(300); }
        return { ngay, rows: await docPhieu(spec, rows, docDong) };
      }
      if (khoang && coNgay) return { ngay: '', rows: [], ngoaiKhoang: true };
    }
    if (!rows.length) {
      if (list) return { ngay: chiNgay || '', rows: [] };
      const dt = qs(spec.detailTab); if (dt) clickEl(dt);
      await choYen(() => gridSnap(spec.detail), 4000);
      return { ngay: '', rows: docDong() };
    }
    return { ngay: '', rows: await docPhieu(spec, rows, docDong) };
  }
  async function docPhieu(spec, rows, docDong) {
    const out = []; let truoc = null, dau = true;
    for (const tr of rows) {
      if (!dau && spec.listTab) { const lt = qs(spec.listTab); if (lt && vis(lt)) { clickEl(lt); await sleep(250); } }
      dau = false;
      const cb = tr.querySelector('input.cbox, input[type=checkbox]');
      if (cb) { if (!cb.checked) clickEl(cb); } else clickEl(tr.querySelector('td:nth-of-type(5)') || tr.querySelector('td') || tr);
      await sleep(300);
      const dt = qs(spec.detailTab); if (dt) clickEl(dt);
      await sleep(200);
      await choYen(() => gridSnap(spec.detail), 5000);
      const now = gridSnap(spec.detail);
      if (now === truoc) continue;
      truoc = now;
      docDong().forEach((o) => { if (!out.some((x) => JSON.stringify(x) === JSON.stringify(o))) out.push(o); });
    }
    return out;
  }

  const CACH_KEY = 'qlba.cach.v1';
  let apiTat = false;
  const cachLay = () => (GM_getValue(CACH_KEY, 'cu') === 'moi' ? 'moi' : 'cu');
  const API_SAN_SANG = true;
  const UW = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;
  const API_DOC = ['NGT02K001.EV002', 'NGT02K002.LAYDL1', 'NT.024.DSTHUOCVT', 'NT.034.1', 'NT.024.DSPHIEUCLS', 'NT.024.2', 'NTU01H020.EV001'];
  const maPhien = () => {
    for (const f of [() => UW.RestInfo && UW.RestInfo.uuid, () => UW.ajaxSvc && UW.ajaxSvc.uuid, () => UW.jsonrpc && UW.jsonrpc.AjaxJson && UW.jsonrpc.AjaxJson.uuid]) {
      try { const v = f(); if (v) return String(v); } catch (_) {}
    }
    throw new Error('không thấy mã phiên đăng nhập HIS (RestInfo.uuid)');
  };
  const diaChiAPI = () => {
    let u = '';
    try { u = UW.jsonrpc && UW.jsonrpc.AjaxJson && UW.jsonrpc.AjaxJson.serviceURL; } catch (_) {}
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
    if (!API_DOC.includes(ten)) throw new Error('lệnh ' + ten + ' không nằm trong danh sách được phép');
    const kq = await goiAPI(diaChiAPI(), { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' }, body: JSON.stringify({ func: 'ajaxCALL_SP_O', params: [ten, thamSo, 0], uuid: maPhien() }) });
    if (!kq || (kq.error_code && kq.error_code !== 0 && kq.error_code !== '0')) throw new Error(ten + ': ' + ((kq && kq.error_msg) || 'HIS báo lỗi'));
    let v = kq.result;
    if (typeof v === 'string') { try { v = v.trim() ? JSON.parse(v) : []; } catch (_) { throw new Error(ten + ': kết quả không đọc được'); } }
    return Array.isArray(v) ? v : v ? [v] : [];
  }
  async function goiDS(ten, opts, sidx) {
    if (!API_DOC.includes(ten)) throw new Error('lệnh ' + ten + ' không nằm trong danh sách được phép');
    const out = [];
    for (let trang = 1; trang <= 50; trang++) {
      const pd = JSON.stringify({ func: 'ajaxExecuteQueryPaging', uuid: maPhien(), params: [ten], options: opts.map((v, i) => ({ name: '[' + i + ']', value: v })) });
      const kq = await goiAPI(diaChiAPI() + '?postData=' + encodeURIComponent(pd) + '&_search=false&nd=' + Date.now() + '&rows=500&page=' + trang + '&sidx=' + encodeURIComponent(sidx || '') + '&sord=asc', { method: 'GET' });
      if (!kq || !Array.isArray(kq.rows)) throw new Error(ten + ': ' + ((kq && (kq.error_msg || kq.msg)) || 'kết quả không đúng dạng'));
      out.push(...kq.rows);
      if (!(Number(kq.total) > trang)) break;
    }
    return out;
  }
  const oAPI = (x, k) => (x && x[k] != null ? String(x[k]).replace(/\s+/g, ' ').trim() : '');
  const idsDong = (tr) => {
    const c = (k) => cell(tr, HIS.luoiBN, k);
    const ids = { kb: c('KHAMBENHID'), bn: c('BENHNHANID'), hsba: c('HOSOBENHANID'), phong: c('PHONGID'), pk: c('PHONGKHAMDANGKYID'), tn: c('TIEPNHANID') };
    if (!ids.kb || !ids.bn) throw new Error('lưới bệnh nhân không có cột ẩn KHAMBENHID / BENHNHANID');
    return ids;
  };
  const dongDangChon = () => { const g = byId(HIS.luoiBN); return g ? g.querySelector('tr.jqgrow[aria-selected="true"], tr.jqgrow.ui-state-highlight') : null; };
  async function docCCCD(tr, ten) {
    try {
      if (!tr) return '';
      const tn = cell(tr, HIS.luoiBN, 'TIEPNHANID');
      if (!tn) return '';
      const a = (await goiSP('NTU01H020.EV001', tn))[0];
      if (!a) return '';
      if (boDau(oAPI(a, 'TENBENHNHAN')) !== boDau(ten)) { log('⚠ CCCD: tên trên NTU01H020.EV001 khác "' + ten + '" → bỏ qua CCCD'); return ''; }
      return chuanCCCD(oAPI(a, 'SOCMTND'));
    } catch (e) { if (e && e.message === 'DUNG') throw e; log('⚠ không đọc được CCCD của ' + ten + ': ' + (e && e.message || e)); return ''; }
  }
  const API_PHIEU = {
    thuoc: { ds: 'NT.024.DSTHUOCVT', dsOpt: (i) => [i.kb, i.bn, '7;', i.hsba], dsSidx: '', ct: 'NT.034.1', ctSidx: '', map: (x) => ({ ten: oAPI(x, 'TENDICHVU'), ndhl: oAPI(x, 'NDHL'), sl: oAPI(x, 'SOLUONG'), songay: oAPI(x, 'NGAYDUNG'), dd: oAPI(x, 'DUONGDUNG'), hdsd: oAPI(x, 'HUONGDANSUDUNG') }) },
    xn: { ds: 'NT.024.DSPHIEUCLS', dsOpt: (i) => [i.kb, i.bn, 1, -1], dsSidx: 'KHOADIEUTRI asc, ', ct: 'NT.024.2', ctSidx: 'TENCHIDINH asc, ', map: (x) => ({ ten: oAPI(x, 'TENDICHVU'), kq: oAPI(x, 'GIATRI_KETQUA'), cd: oAPI(x, 'TENCHIDINH') }) },
  };
  async function docChiTietAPI(loai, ids, chiNgay, khoang) {
    const sp = API_PHIEU[loai], ds = await goiDS(sp.ds, sp.dsOpt(ids), sp.dsSidx);
    if (!ds.length) return { ngay: chiNgay || '', rows: [] };
    let cacNgay = ds.map((x) => isoTuChu(oAPI(x, 'NGAYMAUBENHPHAM'))).filter(Boolean);
    const coNgay = cacNgay.length > 0;
    if (khoang) cacNgay = cacNgay.filter((d) => d >= khoang.tu && d <= khoang.den);
    const ngay = chiNgay || cacNgay.sort().slice(-1)[0] || '';
    if (!ngay) return khoang && coNgay ? { ngay: '', rows: [], ngoaiKhoang: true } : { ngay: '', rows: [] };
    const phieu = ds.filter((x) => isoTuChu(oAPI(x, 'NGAYMAUBENHPHAM')) === ngay);
    const out = [];
    for (const p of phieu) {
      if (dungQuet) throw new Error('DUNG');
      const mbp = oAPI(p, 'MAUBENHPHAMID'); if (!mbp) continue;
      (await goiDS(sp.ct, [mbp], sp.ctSidx)).map(sp.map).forEach((x) => { if (x.ten && !out.some((y) => JSON.stringify(y) === JSON.stringify(x))) out.push(x); });
    }
    return { ngay, rows: out };
  }
  async function docThuocXNAPI(r, g1, bq, khoang) {
    let ids = r.__ids;
    if (!ids) {
      const tr = dongDangChon();
      if (!tr) throw new Error('không thấy dòng đang chọn trên lưới');
      if (boDau(cell(tr, HIS.luoiBN, 'TENBENHNHAN')) !== boDau(r.ten)) throw new Error('dòng đang chọn trên lưới không phải ' + r.ten);
      ids = idsDong(tr);
    }
    return docThuocXNCu(r, g1, bq, khoang, (spec, chiNgay, kh) => docChiTietAPI(spec === HIS.thuoc ? 'thuoc' : 'xn', ids, chiNgay, kh));
  }
  const MAAPI_KEY = 'qlba.apiMa.v1';
  async function docBNAPI(tr, cachMa) {
    const ids = idsDong(tr);
    const a = (await goiSP('NGT02K001.EV002', ids.kb + '$' + ids.phong))[0];
    if (!a) throw new Error('NGT02K001.EV002 không có dữ liệu');
    const b = ids.pk ? (await goiSP('NGT02K002.LAYDL1', ids.kb + '$' + ids.phong + '$' + ids.pk))[0] || {} : {};
    const nguon = cachMa && cachMa.nguon === 'LAYDL1' ? b : a;
    return {
      ma: oAPI(nguon, (cachMa && cachMa.truong) || 'MABENHNHAN'),
      ten: oAPI(a, 'TENBENHNHAN'),
      ns: chuanNS(oAPI(a, 'NGAYSINH')),
      bhyt: oAPI(a, 'SOTHEBHYT').toUpperCase().replace(/\s+/g, ''),
      dc: oAPI(a, 'DIACHI'),
      chanDoan: maICD(oAPI(b, 'MACHANDOANRAVIEN')) || maICD(oAPI(b, 'ICD_RAVIEN')) || maICD(oAPI(b, 'CHANDOANRAVIEN')) || maICD(oAPI(a, 'MACDC')),
      gt: chuanGT(oAPI(a, 'GIOITINH')),
      cdTen: oAPI(b, 'CHANDOANRAVIEN') || oAPI(a, 'CDC').replace(/^[A-Z]\d{2}(\.\d+)?\s*-\s*/i, ''),
      __ids: ids, __a: a, __b: b,
    };
  }
  async function chuanBiAPI() {
    maPhien();
    const daCo = readJSON(MAAPI_KEY, null);
    if (daCo && daCo.truong) return daCo;
    let tr = dongDangChon();
    if (!tr || !txt(qs(HIS.tenBN))) {
      const g = byId(HIS.luoiBN), dau = g && g.querySelector('tr.jqgrow');
      if (!dau) throw new Error('lưới bệnh nhân trống');
      const ten = cell(dau, HIS.luoiBN, 'TENBENHNHAN');
      clickEl(dau.querySelector('td[aria-describedby="' + HIS.luoiBN + '_TENBENHNHAN"]') || dau);
      await cho(() => boDau(txt(qs(HIS.tenBN))) === boDau(ten), 10000, 'nhãn tên ' + ten);
      await sleep(800); await choYen(anhNhanBN, 4000);
      tr = dau;
    }
    const nhanBN = docNhanBN(), r = await docBNAPI(tr, null);
    if (boDau(r.ten) !== boDau(nhanBN.ten)) throw new Error('đối chiếu thất bại: tên trên HIS khác tên API');
    const thu = [['EV002', 'MABENHNHAN', r.__a], ['EV002', 'MABENHAN', r.__a], ['LAYDL1', 'MABENHAN', r.__b], ['LAYDL1', 'MABENHNHAN', r.__b]];
    const hop = thu.find(([, k, x]) => oAPI(x, k) && oAPI(x, k) === String(nhanBN.ma || '').trim());
    if (!nhanBN.ma) throw new Error('đối chiếu thất bại: HIS không hiện Mã BN');
    if (!hop) throw new Error('đối chiếu thất bại: Mã BN trên HIS không khớp trường nào của API');
    const ch = { nguon: hop[0], truong: hop[1] };
    writeJSON(MAAPI_KEY, ch);
    log('cách mới: Mã BN = ' + ch.nguon + '.' + ch.truong);
    return ch;
  }
  async function docThuocXN(r, g1, bq, khoang) {
    if (cachLay() === 'moi' && !apiTat) {
      try { return await docThuocXNAPI(r, g1, bq, khoang); }
      catch (e) { if (e && e.message === 'DUNG') throw e; if (bq) bq.duPhong = (bq.duPhong || 0) + 1; log('⚠ ' + r.ten + ': cách mới lỗi (' + (e && e.message || e) + ') → chạy cách cũ'); }
    }
    if (r.__tr) await bamDongBN(r.__tr, r);
    return docThuocXNCu(r, g1, bq, khoang);
  }
  const dungNguoi = (r) => {
    const t = txt(qs(HIS.tenBN)), m = String(txt(qs(HIS.maBN)) || '').trim(), ma = String(r.ma || '').trim();
    return !!t && boDau(t) === boDau(r.ten) && (!ma || !m || m === ma);
  };
  const canDungNguoi = (r) => { if (!dungNguoi(r)) throw new Error('SAI_NGUOI: màn hình HIS đang hiện ' + (txt(qs(HIS.tenBN)) || '(trống)') + ' – không phải ' + r.ten + ' → không ghi'); };
  async function bamDongBN(tr, r) {
    if (dungNguoi(r)) return;
    if (!tr || !tr.isConnected) throw new Error('SAI_NGUOI: lưới HIS đã tải lại – không bấm lại được dòng ' + r.ten);
    clickEl(tr.querySelector('td[aria-describedby="' + HIS.luoiBN + '_TENBENHNHAN"]') || tr);
    try { await cho(() => dungNguoi(r), 10000, 'nhãn tên ' + r.ten); } catch (e) { if (e && e.message === 'DUNG') throw e; throw new Error('SAI_NGUOI: bấm dòng xong HIS không hiện ' + r.ten); }
    await sleep(800); await choYen(anhNhanBN, 4000);
    canDungNguoi(r);
  }
  function boDGNieu(rows) {
    const nieu = (s) => /NIEU|NUOC TIEU/.test(boDau(s));
    const con = (t) => /^(DINH LUONG\s+)?(NA|NATRI|K|KALI|CL|CLO|CLORUA)\b/.test(boDau(t));
    let chaNieu = false, bo = 0;
    const out = (rows || []).filter((x) => {
      const t = String(x.ten || ''), cd = String(x.cd || '').trim();
      if (con(t)) { const b = cd ? nieu(cd) : chaNieu; if (b) bo++; return !b; }
      chaNieu = /DIEN GIAI/.test(boDau(t)) && nieu(t);
      return true;
    });
    if (bo) log('bỏ ' + bo + ' dòng điện giải niệu (Na+ / K+ / Cl)');
    return out;
  }
  async function docThuocXNCu(r, g1, bq, khoang, doc = docChiTiet) {
    const manHinh = doc === docChiTiet;
    if (manHinh) canDungNguoi(r);
    const t = await doc(HIS.thuoc, undefined, khoang);
    if (manHinh) canDungNguoi(r);
    r.thuoc = t.rows;
    if (g1.canThuoc && !r.thuoc.length) { if (t.ngoaiKhoang) r.ngoaiKhoang = true; return false; }
    const x = await doc(HIS.xn, t.ngay || undefined, khoang);
    if (manHinh) canDungNguoi(r);
    r.soXN = soKQ({ xn: x.rows });
    r.xn = locXN(boDGNieu(x.rows), g1.id).map((y) => ({ ten: y.ten, kq: y.kq }));
    if (x.rows.length !== r.xn.length) log(r.ten + ': ' + x.rows.length + ' xét nghiệm (' + r.soXN + ' có kết quả), giữ ' + r.xn.length + ' theo danh sách');
    r.ngayISO = t.ngay || x.ngay || '';
    if (!r.ngayISO) {
      if (khoang) { r.ngoaiKhoang = true; log('⚠ ' + r.ten + ': không có phiếu trong khoảng ' + khoangTxt(khoang) + ' → không ghi'); return false; }
      r.ngayISO = homNay(); r.khongNgay = true; if (bq) bq.khongNgay++;
      log('⚠ ' + r.ten + ': không đọc được ngày chỉ định phiếu → ghi ngày hôm nay');
    }
    return true;
  }
  async function chonNhieuDong(gid) {
    const gbox = byId('gbox_' + gid); if (!gbox) return;
    const sb = gbox.querySelector('select.ui-pg-selbox'); if (!sb) return;
    const best = Array.from(sb.options).map((o) => o.value).filter((v) => /^\d+$/.test(v)).sort((a, b) => b - a)[0];
    if (best && sb.value !== best) {
      const w = sb.ownerDocument.defaultView;
      sb.value = best; sb.dispatchEvent(new w.Event('change', { bubbles: true }));
      log('chọn ' + best + ' dòng/trang');
      await sleep(500); await choYen(() => gridSnap(gid), 10000, 1000);
    }
  }
  function nutTrangSau(gid) {
    const gbox = byId('gbox_' + gid); if (!gbox) return null;
    const n = gbox.querySelector('td[id^="next_"]');
    return n && !n.classList.contains('ui-state-disabled') ? n : null;
  }
  const docNhanBN = () => ({ ma: txt(qs(HIS.maBN)), ten: txt(qs(HIS.tenBN)), ns: chuanNS(txt(qs(HIS.nsBN)).replace(/\(.*?\)/g, '').trim()), bhyt: txt(qs(HIS.bhyt)).toUpperCase().replace(/\s+/g, ''), dc: txt(qs(HIS.diaChi)), chanDoan: maICD(txt(qs(HIS.icd))) || maICD(txt(qs(HIS.icdTen))), gt: chuanGT(txt(qs(HIS.gioiTinh))), cdTen: txt(qs(HIS.icdTen)) });
  const anhNhanBN = () => [HIS.icd, HIS.maBN, HIS.bhyt, HIS.diaChi].map((s) => txt(qs(s))).join('|');

  async function luuBNDangChon() {
    if (running || dangTai || laMayXem() || !canDN()) return;
    const r = docNhanBN();
    if (!r.ten) { say('✖ Chưa chọn bệnh nhân trên lưới HIS (không thấy tên ở #lblMSG_TENBENHNHAN).', '#c62828'); return; }
    const nhom = nhomTuChanDoan(r.chanDoan), g1 = NHOM.find((x) => x.id === nhom);
    if (!r.chanDoan) { say('⚠ ' + r.ten + ': THIẾU MÃ ICD chính (ô #txtMACHANDOANRAVIEN trống) → không ghi nhận. Nhập mã ICD trên HIS rồi bấm lại.', '#c62828'); return; }
    if (!g1) { say('✖ ' + r.ten + ': ICD chính ' + r.chanDoan + ' không thuộc nhóm nào → không ghi nhận.', '#c62828'); return; }
    if (!coDinhDanh(r)) { say('⚠ ' + r.ten + ': THIẾU MÃ BN / BHYT / ĐỊA CHỈ → không ghi nhận (không phân biệt được với người trùng tên + ngày sinh).', '#c62828'); return; }
    let khoang = null;
    if (traiNgay()) { try { khoang = docKhoang(); } catch (e) { say('✖ ' + e.message, '#c62828'); return; } }
    running = true; dungQuet = false; apiTat = false; render();
    say('➕ Đang đọc ' + r.ten + ' (' + (r.ma || 'không có mã') + ', ' + r.chanDoan + ')' + (khoang ? ' – khoảng ' + khoangTxt(khoang) : '') + '…');
    try {
      if (!(await docThuocXN(r, g1, null, khoang))) {
        say('✖ ' + r.ten + ': ' + (r.ngoaiKhoang ? 'không có phiếu trong khoảng ' + khoangTxt(khoang) : g1.label + ' không có thuốc') + ' → không ghi nhận.', '#c62828');
        return;
      }
      if (!r.ma) r.hk = 'H:#' + (await bam(khoaBN(r.ma, r.ten, r.ns, r.bhyt, r.dc))).slice(0, 12);
      r.cccd = await docCCCD(dongDangChon(), r.ten);
      const kq = ghiLuotQuet(r, r.ngayISO);
      say('✔ Đã lưu ' + r.ten + ' · ' + g1.label + ' · ngày ' + hienNgay(r.ngayISO) + (r.khongNgay ? ' (⚠ không đọc được ngày phiếu → ghi hôm nay)' : '') + ' · ' + r.thuoc.length + ' thuốc · ' + r.xn.length + ' XN' + (r.cccd ? ' · có CCCD' : ' · không đọc được CCCD') + (kq === 'moi' ? ' (bệnh nhân mới)' : kq === 'capNhat' ? ' (thay dữ liệu cũ của ngày này)' : '') + (r.giuCu && r.giuCu.length ? ' ⚠ đọc trống ' + r.giuCu.join(', ') + ' → giữ dữ liệu cũ' : ''), '#2e7d32');
      sel = { nhom, bn: theoGop(khoaBN(r.ma, r.ten, r.ns, r.bhyt, r.dc)), ngay: r.ngayISO, loai: null };
      xemKhac = null;
      await guiSheetNeuBat({ cap: [sel.bn + '|' + r.ngayISO] });
    } catch (e) {
      if (e && e.message === 'DUNG') say('⏹ Đã dừng.', '#e65100');
      else say('✖ ' + String((e && e.message) || e).replace(/^SAI_NGUOI:\s*/, ''), '#c62828');
    } finally {
      running = false; dungQuet = false; render();
      setTimeout(() => tuGopTheoMoc().catch((e) => log('tự gộp lỗi: ' + (e && e.message || e))), 300);
    }
  }

  async function chonO(selector, chuC, giaTri, ten, batBuoc) {
    const o = qs(selector);
    if (!o) { if (batBuoc) throw new Error('Không thấy ô ' + ten + ' (' + selector + ') trên HIS.'); log('không thấy ô ' + ten + ' (' + selector + ') – bỏ qua'); return; }
    const ops = Array.from(o.options || []), muc = boDau(chuC);
    const op = ops.find((x) => boDau(x.textContent) === muc) || ops.find((x) => x.value === giaTri) || ops.find((x) => boDau(x.textContent).includes(muc));
    if (!op) throw new Error('Ô ' + ten + ' không có lựa chọn "' + chuC + '" – chọn tay trên HIS rồi bấm lại.');
    if (o.value === op.value) { log(ten + ' đã là ' + op.textContent.trim()); return; }
    const snap = gridSnap(HIS.luoiBN);
    const w = o.ownerDocument.defaultView;
    o.value = op.value; o.dispatchEvent(new w.Event('change', { bubbles: true }));
    say('🩺 Đã chọn ' + ten + ' "' + op.textContent.trim() + '" – chờ lưới bệnh nhân tải lại…');
    log('chọn ' + ten + ' ' + op.value + ' = ' + op.textContent.trim());
    try { await cho(() => gridSnap(HIS.luoiBN) !== snap, 10000, 'lưới tải lại sau khi chọn ' + ten); }
    catch (e) { if (e && e.message === 'DUNG') throw e; log('lưới không đổi sau khi chọn ' + ten + ' – quét lưới hiện có'); }
    await choYen(() => gridSnap(HIS.luoiBN), 10000, 1000);
  }

  async function quetHIS(bq, tn, khoang) {
    if (tn) {
      await chonO(HIS.xuTri, HIS.xuTriChon, HIS.xuTriGiaTri, 'Xử trí', true);
      await chonO(HIS.trangThai, HIS.trangThaiChon, HIS.trangThaiGiaTri, 'Trạng thái', false);
    }
    await cho(() => byId(HIS.luoiBN), 10000, 'lưới #' + HIS.luoiBN);
    await choYen(() => gridSnap(HIS.luoiBN), 10000, 1000);
    await chonNhieuDong(HIS.luoiBN);
    let cachMa = null; apiTat = false;
    if (cachLay() === 'moi') {
      try { cachMa = await chuanBiAPI(); bq.api = 0; }
      catch (e) { if (e && e.message === 'DUNG') throw e; apiTat = true; bq.apiLoi = (e && e.message) || String(e); log('⚠ cách mới không dùng được: ' + bq.apiLoi); }
    }
    const out = [], daQua = new Set(); let trang = 1;
    for (;;) {
      log('trang ' + trang + ': ' + byId(HIS.luoiBN).querySelectorAll('tr.jqgrow').length + ' bệnh nhân');
      for (let i = 0; ; i++) {
        if (dungQuet) return out;
        const luoi = byId(HIS.luoiBN);
        const dsDong = luoi ? Array.from(luoi.querySelectorAll('tr.jqgrow')) : [];
        const tr = dsDong[i];
        if (!tr) break;
        const tenLuoi = cell(tr, HIS.luoiBN, 'TENBENHNHAN');
        say('🩺 Đang xuất dữ liệu ' + (khoang ? khoangTxt(khoang) + ' · ' : '') + 'trang ' + trang + ' – ' + (i + 1) + '/' + dsDong.length + ': ' + tenLuoi + '\n  (đã lấy ' + out.length + ' người)');
        try {
          let r = null;
          if (cachMa && !apiTat) {
            try { r = await docBNAPI(tr, cachMa); r.__tr = tr; bq.api++; await sleep(80); }
            catch (e) { if (e && e.message === 'DUNG') throw e; bq.duPhong = (bq.duPhong || 0) + 1; log('⚠ ' + tenLuoi + ': cách mới lỗi (' + (e && e.message || e) + ') → chạy cách cũ'); r = null; }
          }
          if (!r) {
            const tenCu = txt(qs(HIS.tenBN));
            clickEl(tr.querySelector('td[aria-describedby="' + HIS.luoiBN + '_TENBENHNHAN"]') || tr.querySelector('td:nth-of-type(3)') || tr);
            await cho(() => { const t = txt(qs(HIS.tenBN)); return t && (boDau(t) === boDau(tenLuoi) || (!tenLuoi && t !== tenCu)); }, 10000, 'nhãn tên ' + tenLuoi);
            await sleep(800); await choYen(anhNhanBN, 4000);
            r = docNhanBN();
          }
          const kq = khoaBN(r.ma, r.ten, r.ns, r.bhyt, r.dc);
          if (daQua.has(kq)) continue;
          daQua.add(kq);
          const nhom = nhomTuChanDoan(r.chanDoan);
          if (!r.chanDoan) { bq.thieuMa.push(r.ten + (r.ma ? ' (' + r.ma + ')' : '')); log('⚠ ' + r.ten + ' – THIẾU MÃ ICD chính'); continue; }
          if (!nhom) { bq.khongNhom++; log('bỏ qua ' + r.ten + ' – ICD ' + r.chanDoan); continue; }
          if (!coDinhDanh(r)) { bq.thieuDD.push(r.ten + (r.ns ? ' (' + r.ns + ')' : '')); log('⚠ ' + r.ten + ' – THIẾU MÃ BN / BHYT / ĐỊA CHỈ'); continue; }
          const g1 = NHOM.find((x) => x.id === nhom);
          if (!(await docThuocXN(r, g1, bq, khoang))) {
            if (r.ngoaiKhoang) bq.ngoaiKhoang.push(r.ten + (r.ma ? ' (' + r.ma + ')' : ''));
            else { bq.khongThuoc[nhom] = (bq.khongThuoc[nhom] || 0) + 1; log('bỏ qua ' + r.ten + ' – ' + g1.label + ' không có thuốc'); }
            continue;
          }
          r.cccd = await docCCCD(tr, r.ten);
          if (!r.cccd) bq.khongCC = (bq.khongCC || 0) + 1;
          log('✔ ' + r.ten + ' · ' + (r.ma || (maBHXH(r.bhyt) ? 'BHXH ' + maBHXH(r.bhyt) : 'địa chỉ')) + ' · ' + r.chanDoan + ' · ngày ' + hienNgay(r.ngayISO) + ' · ' + r.thuoc.length + ' thuốc · ' + r.xn.length + ' XN' + (r.cccd ? ' · có CCCD' : ' · không có CCCD'));
          out.push(r);
          if (!r.ma) r.hk = 'H:#' + (await bam(kq)).slice(0, 12);
          r.kqGhi = ghiLuotQuet(r, r.ngayISO);
          r.daGhi = true;
        } catch (e) {
          if (e && e.message === 'DUNG') return out;
          if (e && /^SAI_NGUOI/.test(e.message)) bq.saiNguoi.push(tenLuoi);
          else bq.loi++;
          log('⚠ không đọc được ' + tenLuoi + ': ' + (e && e.message || e));
        }
      }
      const next = nutTrangSau(HIS.luoiBN);
      if (!next || dungQuet) break;
      const snap = gridSnap(HIS.luoiBN);
      clickEl(next); trang++;
      await cho(() => gridSnap(HIS.luoiBN) !== snap, 10000, 'trang ' + trang);
      await choYen(() => gridSnap(HIS.luoiBN), 8000, 1000);
    }
    return out;
  }

  const COT = ['Mã BN', 'Họ tên', 'Ngày sinh', 'Ngày', 'ICD', 'Loại', 'Tên', 'Hàm lượng / Kết quả', 'Số lượng', 'Số ngày', 'Hướng dẫn sử dụng', 'Đường dùng', 'Tổng số XN', 'Số thẻ BHYT', 'Địa chỉ', 'Đánh dấu', 'Rút gọn', 'Lưu lúc', 'Lưu bởi', 'Số lần quét', 'Giới tính', 'Tên chẩn đoán', 'Số CCCD'];
  function xuatExcel() {
    if (!laMayXem() && !canDN()) return;
    if (typeof XLSX === 'undefined') { say('✖ Chưa tải được thư viện Excel (SheetJS) – kiểm tra mạng rồi tải lại trang.', '#c62828'); return; }
    const idx = docIdx(), wb = XLSX.utils.book_new(); let dong = 0;
    const v = (x) => (x == null ? '' : x);
    NHOM.forEach((g) => {
      const rows = [COT];
      idx[g.id].forEach((p) => {
        const bn = docBN(p.k); if (!bn) return;
        ngayCuaNhom(bn, g.id).sort().forEach((iso) => {
          const d = bn.ngay[iso], base = [bn.ma || '', bn.ten, bn.ns, hienNgay(iso), d.icd || ''];
          const thuoc = d.thuoc || [], xn = locXN(d.xn, g.id);
          const tail = [soXNTong(d), bn.bhyt || '', bn.dc || '', dauXN(d, g.id).map((x) => x.chu).join(', '), d.rutGon ? 'x' : '', d.quetLuc || '', d.quetBoi || '', d.lanQuet || 1, bn.gt || '', d.cdTen || '', bn.cccd || ''];
          if (!thuoc.length && !xn.length) rows.push(base.concat(['', '', '', '', '', '', ''], tail));
          thuoc.forEach((t) => rows.push(base.concat(['Thuốc', v(t.ten), v(t.ndhl), v(t.sl), v(t.songay), v(t.hdsd), v(t.dd)], tail)));
          xn.forEach((x) => rows.push(base.concat(['Xét nghiệm', v(x.ten), v(x.kq), '', '', '', ''], tail)));
        });
      });
      dong += rows.length - 1;
      const ws = XLSX.utils.aoa_to_sheet(rows);
      ws['!cols'] = [13, 24, 12, 12, 8, 11, 28, 16, 9, 8, 36, 10, 9, 17, 36, 18, 8, 20, 12, 8, 8, 36, 14].map((w) => ({ wch: w }));
      XLSX.utils.book_append_sheet(wb, ws, g.label);
    });
    const fn = 'QuanLyBenhAn_' + homNay() + '.xlsx';
    XLSX.writeFile(wb, fn);
    writeJSON(BK_KEY, Date.now());
    say('📤 Đã xuất ' + fn + ' (' + dong + ' dòng) – xem trong thư mục Downloads. Cất file ở nơi được phép lưu dữ liệu bệnh nhân.', '#2e7d32');
    render();
  }

  const COT_DS = ['STT', 'Mã BN', 'Họ tên', 'Ngày sinh', 'Giới tính', 'Số thẻ BHYT', 'Số CCCD', 'Địa chỉ', 'Số lần lấy thuốc', 'Lần đầu', 'Lần gần nhất', 'ICD gần nhất', 'Tên chẩn đoán gần nhất', 'Đánh dấu lần gần nhất', 'Ngoài ngưỡng lần gần nhất'];
  function xuatDanhSach() {
    if (!laMayXem() && !canDN()) return;
    if (typeof XLSX === 'undefined') { say('✖ Chưa tải được thư viện Excel (SheetJS) – kiểm tra mạng rồi tải lại trang.', '#c62828'); return; }
    const idx = docIdx(), wb = XLSX.utils.book_new(), dem = [];
    NHOM.forEach((g) => {
      const ds = [];
      idx[g.id].forEach((p) => {
        const bn = docBN(p.k); if (!bn) return;
        const ngays = ngayCuaNhom(bn, g.id).sort(); if (!ngays.length) return;
        const cuoi = ngays[ngays.length - 1], d = bn.ngay[cuoi];
        ds.push([bn.ma || '', bn.ten, bn.ns, bn.gt || '', bn.bhyt || '', bn.cccd || '', bn.dc || '', ngays.length, hienNgay(ngays[0]), hienNgay(cuoi), d.icd || '', d.cdTen || '', dauXN(d, g.id).map((x) => x.chu).join(', '), chuNgoaiNguong(ngoaiNguongNgay(d))]);
      });
      ds.sort((a, b) => boDau(a[1]).localeCompare(boDau(b[1])) || String(a[2]).localeCompare(String(b[2])));
      const ws = XLSX.utils.aoa_to_sheet([COT_DS].concat(ds.map((r, i) => [i + 1].concat(r))));
      ws['!cols'] = [5, 13, 24, 12, 8, 17, 14, 36, 9, 12, 12, 9, 36, 20, 28].map((w) => ({ wch: w }));
      XLSX.utils.book_append_sheet(wb, ws, g.label);
      dem.push(g.label + ' ' + ds.length);
    });
    const fn = 'DanhSachBenhNhan_' + homNay() + '.xlsx';
    XLSX.writeFile(wb, fn);
    say('📄 Đã xuất ' + fn + ' (' + dem.join(' · ') + ' người) – xem trong thư mục Downloads. Cất file ở nơi được phép lưu dữ liệu bệnh nhân.', '#2e7d32');
  }

  const isoNhap = (s) => {
    s = String(s || '').trim();
    let m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); if (m) return m[3] + '-' + pad(m[2]) + '-' + pad(m[1]);
    m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); if (m) return m[1] + '-' + pad(m[2]) + '-' + pad(m[3]);
    return '';
  };

  async function nhapExcel(file) {
    if (!laMayXem() && !canDN()) return;
    if (typeof XLSX === 'undefined') { say('✖ Chưa tải được thư viện Excel (SheetJS).', '#c62828'); return; }
    try {
      const wb = XLSX.read(await file.arrayBuffer(), { type: 'array', cellDates: true });
      const gom = {}; let boDong = 0;
      wb.SheetNames.forEach((sn) => {
        const g = NHOM.find((x) => boDau(x.label) === boDau(sn) || boDau(x.id) === boDau(sn)); if (!g) return;
        const rows = XLSX.utils.sheet_to_json(wb.Sheets[sn], { header: 1, raw: false, defval: '', dateNF: 'dd/mm/yyyy' });
        if (!rows.length) return;
        const hdr = rows[0].map((x) => boDau(x)), ci = (ten) => hdr.indexOf(boDau(ten));
        const c = { ma: ci('Mã BN'), ten: ci('Họ tên'), ns: ci('Ngày sinh'), ngay: ci('Ngày'), icd: ci('ICD'), loai: ci('Loại'), dv: ci('Tên'), hl: ci('Hàm lượng / Kết quả'), sl: ci('Số lượng'), sn: ci('Số ngày'), hd: ci('Hướng dẫn sử dụng'), dd: ci('Đường dùng'), tong: ci('Tổng số XN'), bh: ci('Số thẻ BHYT'), dc: ci('Địa chỉ'), rg: ci('Rút gọn'), luc: ci('Lưu lúc'), boi: ci('Lưu bởi'), lan: ci('Số lần quét'), gt: ci('Giới tính'), cdt: ci('Tên chẩn đoán'), cc: ci('Số CCCD') };
        if (c.ten < 0 || c.ngay < 0) { log('sheet ' + sn + ': không thấy cột Họ tên / Ngày – bỏ qua'); return; }
        const o = (r, i) => (i >= 0 && r[i] != null ? String(r[i]).trim() : '');
        rows.slice(1).forEach((r) => {
          if (!o(r, c.ten) || !o(r, c.ngay)) return;
          const iso = isoNhap(o(r, c.ngay)); if (!iso) { boDong++; return; }
          const bh = o(r, c.bh).toUpperCase().replace(/\s+/g, ''), dc = o(r, c.dc);
          const k = theoGop(khoaBN(o(r, c.ma), o(r, c.ten), o(r, c.ns), bh, dc));
          const bn = gom[k] || (gom[k] = { ma: o(r, c.ma), ten: o(r, c.ten), ns: chuanNS(o(r, c.ns)), bhyt: maBHXH(bh) ? bh : '', dc, nhom: g.id, ngay: {} });
          const d = bn.ngay[iso] || (bn.ngay[iso] = { nhom: g.id, icd: o(r, c.icd), thuoc: [], xn: [] });
          if (/x/i.test(o(r, c.rg))) d.rutGon = true;
          if (o(r, c.gt)) bn.gt = chuanGT(o(r, c.gt));
          if (chuanCCCD(o(r, c.cc))) bn.cccd = chuanCCCD(o(r, c.cc));
          if (o(r, c.cdt)) d.cdTen = o(r, c.cdt);
          if (o(r, c.luc)) d.quetLuc = o(r, c.luc);
          if (o(r, c.boi)) d.quetBoi = o(r, c.boi);
          const lan = o(r, c.lan); if (lan !== '' && !isNaN(+lan) && +lan > 0) d.lanQuet = +lan;
          const tong = o(r, c.tong); if (tong !== '' && !isNaN(+tong)) d.soXN = +tong;
          const loai = boDau(o(r, c.loai));
          if (loai === 'THUOC') d.thuoc.push({ ten: o(r, c.dv), ndhl: o(r, c.hl), sl: o(r, c.sl), songay: o(r, c.sn), dd: o(r, c.dd), hdsd: o(r, c.hd) });
          else if (loai === 'XET NGHIEM') d.xn.push({ ten: o(r, c.dv), kq: o(r, c.hl) });
        });
      });
      const ks = Object.keys(gom);
      if (!ks.length) { say('✖ File không có sheet ' + NHOM.map((g) => g.label).join(' / ') + ' đúng mẫu xuất.', '#c62828'); return; }
      if (!confirm('Nạp ' + ks.length + ' bệnh nhân từ ' + file.name + '?\nNgày trùng sẽ được thay bằng dữ liệu trong file; ngày khác giữ nguyên.')) return;
      const idx = docIdx(); let moi = 0;
      ks.forEach((k) => {
        const src = gom[k], cu = docBN(k); let bn;
        if (!cu) { moi++; bn = src; } else {
          bn = cu; Object.assign(bn.ngay, src.ngay);
          if (!bn.bhyt && src.bhyt) bn.bhyt = src.bhyt;
          if (!bn.dc && src.dc) bn.dc = src.dc;
          if (!bn.gt && src.gt) bn.gt = src.gt;
          if (!bn.cccd && src.cccd) bn.cccd = src.cccd;
        }
        chuanHoaBN(bn); ghiBN(k, bn);
        new Set(Object.values(src.ngay).map((d) => d.nhom)).forEach((n) => ganIdx(idx, n, k, bn));
      });
      ghiIdx(idx);
      say('📥 Đã nạp ' + ks.length + ' bệnh nhân (' + moi + ' người mới) từ ' + file.name + (boDong ? ' · ⚠ bỏ ' + boDong + ' dòng không đọc được ngày' : ''), boDong ? '#e65100' : '#2e7d32');
    } catch (e) { say('✖ Không đọc được file: ' + (e && e.message || e), '#c62828'); }
    render();
  }

  const moXem = (v) => { if (running) return; datCheDo('du'); xemKhac = v; render(); };
  const CD29_KEY = 'qlba.cd29.v1';
  const XN_TEN = { ALT: 'ALT (GPT)', AST: 'AST (GOT)', CHOL: 'Cholesterol', CREA: 'Creatinin', GLU: 'Glucose', HBA1C: 'HbA1c', HDL: 'HDL-C', LDL: 'LDL-C', TRIG: 'Triglycerid', URE: 'Ure', DGD: 'Điện giải', FT3: 'FT3', FT4: 'FT4', TSH: 'TSH', CNHH: 'Test giãn phế quản', TT: 'XN Tổng thể (trên ' + NGUONG_XN + ' XN)', NA: 'Na+', K: 'K+', CL: 'Cl' };
  const XN_NGUONG_DS = ['GLU', 'HBA1C', 'TSH', 'FT3', 'FT4', 'CHOL', 'TRIG', 'HDL', 'LDL', 'CREA', 'URE', 'ALT', 'AST', 'NA', 'K', 'CL'];
  const XN_XU_HUONG = ['HBA1C', 'GLU', 'TSH', 'FT3', 'FT4', 'LDL', 'HDL', 'CHOL', 'TRIG', 'CREA', 'URE', 'ALT', 'AST', 'NA', 'K', 'CL'];
  const CHU_KY_MAC_DINH = [{ nhom: 'DTD', xn: 'HBA1C', thang: 3 }, { nhom: 'TG', xn: 'TSH', thang: 6 }];
  let cd29Nho = null;
  const docCD29 = () => {
    if (cd29Nho) return cd29Nho;
    const c = readJSON(CD29_KEY, null) || {};
    cd29Nho = {
      chuKy: Array.isArray(c.chuKy) ? c.chuKy : CHU_KY_MAC_DINH.slice(),
      nguong: c.nguong && typeof c.nguong === 'object' ? c.nguong : {},
      loHenToiDa: typeof c.loHenToiDa === 'number' ? c.loHenToiDa : 90,
      taiDrive: c.taiDrive !== false,
    };
    return cd29Nho;
  };
  const ghiCD29 = (c) => { cd29Nho = null; writeJSON(CD29_KEY, c); };
  const XN_TAT_DS = XN_TG.concat(XN_CHUNG, XN_HH);
  const idXNTat = (ten) => { const t = boDau(ten), g = XN_TAT_DS.find((x) => x.co(t)); return g ? g.id : ''; };
  const khoaNguong = (ten) => {
    const id = idXNTat(ten);
    if (id !== 'DGD') return id;
    const c = conDG(ten);
    return c === 'Na+' ? 'NA' : c === 'K+' ? 'K' : c === 'Cl' ? 'CL' : '';
  };
  const docSoKQ = (kq) => { const m = String(kq == null ? '' : kq).replace(/,/g, '.').match(/-?\d+(?:\.\d+)?/); return m ? parseFloat(m[0]) : null; };
  const soNguong = (v) => (v === '' || v == null || isNaN(+v) ? null : +v);
  function vuotNguong(id, kq) {
    const ng = docCD29().nguong[id];
    if (!ng) return '';
    const v = docSoKQ(kq);
    if (v == null) return '';
    const thap = soNguong(ng.thap), cao = soNguong(ng.cao);
    if (cao != null && v > cao) return '↑';
    if (thap != null && v < thap) return '↓';
    return '';
  }
  const ngoaiNguongNgay = (d) => (d.xn || []).filter(coKQ).map((x) => {
    const id = khoaNguong(x.ten), c = id ? vuotNguong(id, x.kq) : '';
    return c ? { id, ten: XN_TEN[id] || x.ten, kq: String(x.kq).trim(), chieu: c } : null;
  }).filter(Boolean);
  const chuNgoaiNguong = (ds) => ds.map((x) => x.ten + ' ' + x.kq + ' ' + x.chieu).join(', ');
  const tdN = (...k) => h('td', { style: tdStyle }, ...k);
  const thN = (t) => h('th', { style: thStyle }, t);

  function moModal(title, rong) {
    const ov = h('div', { 'data-hisad-qlba-modal': '1', style: 'position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,.45);z-index:2147483000;display:flex;align-items:center;justify-content:center' });
    const box = h('div', { style: 'background:#fff;border-radius:6px;padding:14px 16px;width:min(' + (rong || 520) + 'px,94vw);font-size:13px;color:#222;max-height:90vh;overflow:auto' }, h('div', { style: 'font-weight:700;font-size:14px;margin-bottom:8px' }, title));
    ov.append(box);
    document.body.append(ov);
    const dong = () => ov.remove();
    box.addEventListener('keydown', (e) => { if (e.key === 'Escape') dong(); });
    return { box, dong };
  }

  function caiDatXN() {
    if (running) return;
    const c = docCD29();
    const { box, dong } = moModal('⚙ Cài đặt nhắc xét nghiệm & ngưỡng kết quả', 620);
    const nho = 'font-size:11px;color:#666;margin:2px 0 6px';
    box.append(h('div', { style: 'font-weight:700;margin:4px 0' }, '⏰ Chu kỳ xét nghiệm theo nhóm bệnh'),
      h('div', { style: nho }, 'Mỗi dòng: nhóm bệnh · xét nghiệm · quá bao nhiêu tháng chưa có kết quả thì nhắc. Chỉ tính bệnh nhân có lần lấy thuốc trong ' + HIEN_THANG + ' tháng gần đây. Lần khám cũ đã 🗄 rút gọn chỉ còn xét nghiệm chính (HbA1c, Glucose, TSH, FT3, FT4, test giãn phế quản) và số XN tổng thể.'));
    const bangCK = h('table', { style: 'border-collapse:collapse;font-size:12px;width:100%' }, h('tr', {}, thN('Nhóm'), thN('Xét nghiệm'), thN('Nhắc sau'), thN('')));
    const dongCK = [];
    const themDong = (r) => {
      const sNhom = h('select', { style: 'padding:1px 3px' }, ...NHOM_TAT.map((g) => h('option', { value: g.id }, g.label)));
      sNhom.value = NHOM_TAT.some((g) => g.id === r.nhom) ? r.nhom : NHOM_TAT[0].id;
      const sXN = h('select', { style: 'padding:1px 3px' });
      const napXN = (muon) => {
        const ids = dsXN(sNhom.value).map((x) => x.id).concat(['TT']);
        sXN.innerHTML = '';
        ids.forEach((id) => sXN.append(h('option', { value: id }, XN_TEN[id] || id)));
        sXN.value = ids.includes(muon) ? muon : ids[0];
      };
      napXN(r.xn);
      sNhom.addEventListener('change', () => napXN(sXN.value));
      const oT = h('input', { type: 'number', min: '1', max: '60', value: String(r.thang || 3), style: 'width:56px;padding:1px 3px' });
      const o = { sNhom, sXN, oT };
      const tr = h('tr', {}, tdN(sNhom), tdN(sXN), tdN(oT, ' tháng'), tdN(btn('✖', () => { tr.remove(); dongCK.splice(dongCK.indexOf(o), 1); }, 'Bỏ dòng này', 'btn-default')));
      dongCK.push(o);
      bangCK.append(tr);
    };
    c.chuKy.forEach(themDong);
    box.append(bangCK, btn('➕ Thêm dòng', () => themDong({ nhom: NHOM_TAT[0].id, xn: '', thang: 6 }), '', 'btn-default'));

    box.append(h('div', { style: 'font-weight:700;margin:10px 0 2px' }, '🚩 Ngưỡng kết quả (đánh dấu chữ đỏ khi vượt)'),
      h('div', { style: nho }, 'Để trống = không đặt. Nhập theo đơn vị và khoảng tham chiếu của phòng xét nghiệm bệnh viện. Kết quả thấp hơn "Thấp" hiện ↓, cao hơn "Cao" hiện ↑ – trên cây, bảng xét nghiệm, Tóm tắt, Xu hướng và Danh sách đầy đủ.'));
    const bangNg = h('table', { style: 'border-collapse:collapse;font-size:12px;width:100%' }, h('tr', {}, thN('Xét nghiệm'), thN('Thấp hơn'), thN('Cao hơn')));
    const oNg = {};
    XN_NGUONG_DS.forEach((id) => {
      const ng = c.nguong[id] || {};
      const a = h('input', { type: 'text', inputmode: 'decimal', value: ng.thap == null ? '' : String(ng.thap), style: 'width:80px;padding:1px 3px' });
      const b = h('input', { type: 'text', inputmode: 'decimal', value: ng.cao == null ? '' : String(ng.cao), style: 'width:80px;padding:1px 3px' });
      oNg[id] = { a, b };
      bangNg.append(h('tr', {}, tdN(XN_TEN[id] || id), tdN(a), tdN(b)));
    });
    box.append(bangNg);

    box.append(h('div', { style: 'font-weight:700;margin:10px 0 2px' }, '📅 Danh sách lỡ hẹn'));
    const oLH = h('input', { type: 'number', min: '0', max: '3650', value: String(c.loHenToiDa), style: 'width:70px;padding:1px 3px' });
    box.append(h('div', {}, 'Chỉ hiện người trễ hẹn tối đa ', oLH, ' ngày (0 = không giới hạn)'));

    box.append(h('div', { style: 'font-weight:700;margin:10px 0 2px' }, '✍ Ký số hàng loạt tờ điều trị'));
    const oDrive = h('input', { type: 'checkbox' }); oDrive.checked = c.taiDrive;
    box.append(h('label', { style: 'display:flex;gap:6px;margin:3px 0' }, oDrive, 'Tải file PDF đã ký lên Google Drive (chỉ máy quản trị có mã ghi + 🔑 đăng nhập quản trị)'));

    const luu = () => {
      const chuKy = [];
      for (const o of dongCK) {
        const n = parseInt(o.oT.value, 10);
        if (!(n >= 1 && n <= 60)) { say('✖ Chu kỳ phải từ 1 đến 60 tháng.', '#c62828'); return; }
        chuKy.push({ nhom: o.sNhom.value, xn: o.sXN.value, thang: n });
      }
      const nguong = {};
      for (const id of XN_NGUONG_DS) {
        const a = String(oNg[id].a.value).trim().replace(',', '.'), b = String(oNg[id].b.value).trim().replace(',', '.');
        if ((a && isNaN(+a)) || (b && isNaN(+b))) { say('✖ Ngưỡng ' + (XN_TEN[id] || id) + ' phải là số.', '#c62828'); return; }
        if (a || b) nguong[id] = { thap: a === '' ? '' : +a, cao: b === '' ? '' : +b };
      }
      const lh = parseInt(oLH.value, 10);
      ghiCD29({ chuKy, nguong, loHenToiDa: lh >= 0 ? lh : 90, taiDrive: oDrive.checked });
      dong();
      say('⚙ Đã lưu cài đặt nhắc xét nghiệm, ngưỡng kết quả, lỡ hẹn, ký số.', '#2e7d32');
      render();
    };
    box.append(h('div', { style: 'text-align:right;margin-top:10px' }, btn('Huỷ', dong, '', 'btn-default'), btn('💾 Lưu', luu, '', 'btn-primary')));
  }

  const tenSheet = (s) => String(s).replace(/[\[\]:*?\/\\]/g, ' ').slice(0, 31);
  const moBNTuBang = (nhom, k, ngay) => { if (running) return; sel = { nhom, bn: k, ngay: ngay || null, loai: null }; tim = ''; moRong = false; xemKhac = null; render(); };
  const dongBang = (tr) => {
    tr.style.cursor = 'pointer';
    tr.title = 'Bấm để mở bệnh nhân này trên cây';
    tr.addEventListener('mouseenter', () => { tr.style.background = '#e3f2fd'; });
    tr.addEventListener('mouseleave', () => { tr.style.background = ''; });
    return tr;
  };
  const dauBang = (tieuDe, ...nut) => h('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:8px;font-weight:700;margin-bottom:3px;flex-wrap:wrap' }, tieuDe, h('span', { style: 'white-space:nowrap' }, ...nut, btn('✖ Đóng', () => { xemKhac = null; render(); }, '', 'btn-default')));
  const canXLSX = () => { if (typeof XLSX !== 'undefined') return true; say('✖ Chưa tải được thư viện Excel (SheetJS) – kiểm tra mạng rồi tải lại trang.', '#c62828'); return false; };

  const congThang = (iso, n) => {
    const [y, m, d] = iso.split('-').map(Number), mm = m - 1 + n, cuoi = new Date(y, mm + 1, 0).getDate();
    return isoCua(new Date(y, mm, Math.min(d, cuoi)));
  };
  function xnGanNhat(bn, xn) {
    for (const iso of Object.keys(bn.ngay || {}).sort().reverse()) {
      const d = bn.ngay[iso];
      if (xn === 'TT') { if (soXNTong(d) > NGUONG_XN) return { iso, kq: soXNTong(d) + ' XN' }; continue; }
      const x = (d.xn || []).find((y) => idXNTat(y.ten) === xn && (xn === 'CNHH' || coKQ(y)));
      if (x) return { iso, kq: xn === 'CNHH' ? 'có phiếu' : String(x.kq).trim() };
    }
    return null;
  }
  function dsNhacXN() {
    const c = docCD29(), idx = docIdx(), moc = mocTu(homNay(), HIEN_THANG), hn = homNay(), out = [];
    c.chuKy.forEach((rule) => {
      if (!NHOM.some((g) => g.id === rule.nhom)) return;
      const ds = [];
      (idx[rule.nhom] || []).forEach((p) => {
        const bn = docBN(p.k); if (!bn) return;
        const cuoi = ngayCuaNhom(bn, rule.nhom).sort().slice(-1)[0];
        if (!cuoi || cuoi < moc) return;
        const xn = xnGanNhat(bn, rule.xn), han = xn ? congThang(xn.iso, rule.thang) : '';
        if (xn && han > hn) return;
        ds.push({ p, bn, cuoi, xn, han, tre: han ? soNgayTu(han) : null });
      });
      const dt = (x) => (x.tre == null ? 1e9 : x.tre);
      ds.sort((a, b) => dt(b) - dt(a) || boDau(a.bn.ten).localeCompare(boDau(b.bn.ten)));
      out.push({ rule, ds });
    });
    return out;
  }
  const tenQuyTac = (r) => (nhanNhom(r.nhom) || r.nhom) + ' · ' + (XN_TEN[r.xn] || r.xn) + ' mỗi ' + r.thang + ' tháng';
  function veNhacXN() {
    const wrap = h('div', {}), ds = dsNhacXN(), tong = ds.reduce((s, x) => s + x.ds.length, 0);
    wrap.append(dauBang(h('span', {}, '⏰ ' + tong + ' lượt nhắc xét nghiệm đến hạn (bệnh nhân có lấy thuốc trong ' + HIEN_THANG + ' tháng gần đây)'),
      btn('⚙ Cài đặt', () => caiDatXN(), 'Đặt chu kỳ xét nghiệm từng nhóm', 'btn-default'), btn('📄 Xuất Excel', () => xuatNhacXN(), '', 'btn-success')));
    if (!ds.length) wrap.append(h('div', { style: 'color:#888;font-size:12px;padding:4px 6px' }, 'Chưa đặt chu kỳ nào cho các nhóm đang xem – bấm ⚙ Cài đặt.'));
    ds.forEach(({ rule, ds: dsr }) => {
      wrap.append(h('div', { style: 'margin:6px 0 2px;font-weight:700' }, tenQuyTac(rule) + ' (' + dsr.length + ')'));
      if (!dsr.length) { wrap.append(h('div', { style: 'color:#888;font-size:12px;padding:2px 6px' }, 'không có ai đến hạn')); return; }
      const tb = h('table', { style: 'border-collapse:collapse;font-size:12px;width:100%' }, h('tr', {}, ['Họ tên', 'Ngày sinh', 'Mã BN', 'Lần lấy thuốc gần nhất', 'Lần XN gần nhất', 'Kết quả', 'Đến hạn từ', 'Trễ'].map(thN)));
      dsr.forEach((x) => {
        const tr = dongBang(h('tr', {}, tdN(x.bn.ten), tdN(x.bn.ns || ''), tdN(x.bn.ma || ''), tdN(hienNgay(x.cuoi)), tdN(x.xn ? hienNgay(x.xn.iso) : h('b', { style: 'color:#c62828' }, 'chưa có')), tdN(x.xn ? x.xn.kq : ''), tdN(x.han ? hienNgay(x.han) : ''), tdN(x.tre == null ? '' : x.tre === 0 ? 'hôm nay' : x.tre + ' ngày')));
        tr.addEventListener('click', () => moBNTuBang(rule.nhom, x.p.k, x.cuoi));
        tb.append(tr);
      });
      wrap.append(tb);
    });
    return wrap;
  }
  function xuatNhacXN() {
    if (!canXLSX()) return;
    const wb = XLSX.utils.book_new(), ds = dsNhacXN(), ten = new Set();
    ds.forEach(({ rule, ds: dsr }) => {
      const rows = [['STT', 'Họ tên', 'Ngày sinh', 'Mã BN', 'Lần lấy thuốc gần nhất', 'Lần XN gần nhất', 'Kết quả', 'Đến hạn từ', 'Số ngày trễ']].concat(dsr.map((x, i) => [i + 1, x.bn.ten, x.bn.ns || '', x.bn.ma || '', hienNgay(x.cuoi), x.xn ? hienNgay(x.xn.iso) : 'chưa có', x.xn ? x.xn.kq : '', x.han ? hienNgay(x.han) : '', x.tre == null ? '' : x.tre]));
      const ws = XLSX.utils.aoa_to_sheet(rows);
      ws['!cols'] = [5, 24, 12, 13, 14, 14, 12, 12, 10].map((w) => ({ wch: w }));
      let tn = tenSheet(rule.nhom + ' ' + rule.xn + ' ' + rule.thang + 'th'), i = 2;
      while (ten.has(tn)) tn = tenSheet(rule.nhom + ' ' + rule.xn + ' ' + rule.thang + 'th ' + i++);
      ten.add(tn);
      XLSX.utils.book_append_sheet(wb, ws, tn);
    });
    if (!ds.length) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Chưa đặt chu kỳ xét nghiệm']]), 'Nhac XN');
    const fn = 'NhacXetNghiem_' + homNay() + '.xlsx';
    XLSX.writeFile(wb, fn);
    say('📄 Đã xuất ' + fn + ' – xem trong thư mục Downloads. Cất file ở nơi được phép lưu dữ liệu bệnh nhân.', '#2e7d32');
  }

  let lhPhong = 'all';
  function dsLoHen() {
    const c = docCD29(), hn = homNay();
    return dsLichHen().ds.filter((x) => x.hen < hn).map((x) => Object.assign({ tre: soNgayTu(x.hen) }, x))
      .filter((x) => !c.loHenToiDa || x.tre <= c.loHenToiDa)
      .sort((a, b) => b.tre - a.tre || boDau(a.bn.ten).localeCompare(boDau(b.bn.ten)));
  }
  function veLoHen() {
    const c = docCD29(), wrap = h('div', {});
    const oPh = h('select', { style: 'padding:1px 4px;font-weight:400' }, h('option', { value: 'all' }, 'Tất cả phòng'), ...PHONG.map((p) => h('option', { value: p.id }, p.label)));
    oPh.value = lhPhong;
    oPh.addEventListener('change', () => { lhPhong = oPh.value; render(); });
    const ds = dsLoHen().filter((x) => lhPhong === 'all' || x.phong === lhPhong);
    wrap.append(dauBang(h('span', {}, '📅 ' + ds.length + ' bệnh nhân lỡ hẹn tái khám' + (c.loHenToiDa ? ' (trễ tối đa ' + c.loHenToiDa + ' ngày)' : ''), ' ', oPh),
      btn('⚙', () => caiDatXN(), 'Đổi số ngày trễ tối đa', 'btn-default'), btn('📄 Xuất Excel', () => xuatLoHen(ds), '', 'btn-success')));
    wrap.append(h('div', { style: 'font-size:11px;color:#888;margin-bottom:3px' }, 'Ngày hẹn = Ngày Lấy Thuốc Gần Nhất + số ngày thuốc. Người đã đến khám nhưng chưa 🩺 xuất dữ liệu lượt mới cũng hiện ở đây – bấm 🩺 trước khi gọi điện nhắc.'));
    if (!ds.length) { wrap.append(h('div', { style: 'color:#888;font-size:12px;padding:2px 6px' }, 'không có')); return wrap; }
    const tb = h('table', { style: 'border-collapse:collapse;font-size:12px;width:100%' }, h('tr', {}, ['Họ tên', 'Ngày sinh', 'Mã BN', 'Phòng', 'Nhóm', 'Ngày Lấy Thuốc Gần Nhất', 'Số ngày thuốc', 'Ngày hẹn', 'Trễ'].map(thN)));
    ds.forEach((x) => {
      const tr = dongBang(h('tr', {}, tdN(x.bn.ten), tdN(x.bn.ns || ''), tdN(x.bn.ma || ''), tdN(x.phong), tdN(nhanNhom(x.nhom) || ''), tdN(hienNgay(x.lay)), tdN(String(x.sn)), tdN(hienNgay(x.hen) + ' (' + LH_THU_NGAN[isoDate(x.hen).getDay()] + ')'), tdN(h('b', { style: 'color:' + (x.tre > 30 ? '#c62828' : '#e65100') }, x.tre + ' ngày'))));
      tr.addEventListener('click', () => moBNTuBang(x.nhom, x.k, x.lay));
      tb.append(tr);
    });
    wrap.append(tb);
    return wrap;
  }
  function xuatLoHen(ds) {
    if (!canXLSX()) return;
    const rows = [['STT', 'Họ tên', 'Ngày sinh', 'Mã BN', 'Phòng', 'Nhóm', 'Ngày Lấy Thuốc Gần Nhất', 'Số ngày thuốc', 'Ngày hẹn', 'Số ngày trễ']].concat(ds.map((x, i) => [i + 1, x.bn.ten, x.bn.ns || '', x.bn.ma || '', x.phong, nhanNhom(x.nhom) || '', hienNgay(x.lay), x.sn, hienNgay(x.hen), x.tre]));
    const wb = XLSX.utils.book_new(), ws = XLSX.utils.aoa_to_sheet(rows);
    ws['!cols'] = [5, 24, 12, 13, 7, 16, 14, 8, 12, 10].map((w) => ({ wch: w }));
    XLSX.utils.book_append_sheet(wb, ws, 'Lo hen');
    const fn = 'LoHenTaiKham_' + homNay() + '.xlsx';
    XLSX.writeFile(wb, fn);
    say('📄 Đã xuất ' + fn + ' (' + ds.length + ' người) – xem trong thư mục Downloads. Cất file ở nơi được phép lưu dữ liệu bệnh nhân.', '#2e7d32');
  }

  function duongNho(diem) {
    const NS = 'http://www.w3.org/2000/svg', W = 130, H = 30, so = diem.map((x, i) => ({ i, v: x ? docSoKQ(x.kq) : null, ng: x && x.ng })).filter((x) => x.v != null);
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('width', W); svg.setAttribute('height', H); svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    if (so.length < 2) return svg;
    const mn = Math.min(...so.map((x) => x.v)), mx = Math.max(...so.map((x) => x.v)), n = Math.max(1, diem.length - 1);
    const X = (i) => 4 + (i / n) * (W - 8), Y = (v) => (mx === mn ? H / 2 : H - 4 - ((v - mn) / (mx - mn)) * (H - 8));
    const pl = document.createElementNS(NS, 'polyline');
    pl.setAttribute('points', so.map((x) => X(x.i).toFixed(1) + ',' + Y(x.v).toFixed(1)).join(' '));
    pl.setAttribute('fill', 'none'); pl.setAttribute('stroke', '#1565c0'); pl.setAttribute('stroke-width', '1.5');
    svg.append(pl);
    so.forEach((x) => {
      const c = document.createElementNS(NS, 'circle');
      c.setAttribute('cx', X(x.i).toFixed(1)); c.setAttribute('cy', Y(x.v).toFixed(1)); c.setAttribute('r', x.ng ? '3' : '2');
      c.setAttribute('fill', x.ng ? '#c62828' : '#1565c0');
      svg.append(c);
    });
    return svg;
  }
  function veXuHuong() {
    const wrap = h('div', {}), bn = sel.bn ? docBN(sel.bn) : null;
    wrap.append(dauBang(h('span', {}, '📈 Xu hướng xét nghiệm' + (bn ? ': ' + bn.ten + (bn.ns ? ' · ' + bn.ns : '') : '')), btn('⚙ Ngưỡng', () => caiDatXN(), 'Đặt ngưỡng kết quả', 'btn-default')));
    if (!bn) { wrap.append(h('div', { style: 'color:#888;font-size:12px;padding:4px 6px' }, 'Chọn bệnh nhân trên cây trước.')); return wrap; }
    const bang = {};
    Object.keys(bn.ngay || {}).sort().forEach((iso) => (bn.ngay[iso].xn || []).filter(coKQ).forEach((x) => {
      const id = khoaNguong(x.ten);
      if (!id || !XN_XU_HUONG.includes(id)) return;
      (bang[id] = bang[id] || {})[iso] = String(x.kq).trim();
    }));
    const ids = XN_XU_HUONG.filter((id) => bang[id]);
    if (!ids.length) { wrap.append(h('div', { style: 'color:#888;font-size:12px;padding:4px 6px' }, 'Chưa có kết quả xét nghiệm nào trong dữ liệu của bệnh nhân này.')); return wrap; }
    const cot = Object.keys(bn.ngay).sort().filter((iso) => ids.some((id) => bang[id][iso])).slice(-12);
    const tb = h('table', { style: 'border-collapse:collapse;font-size:12px' }, h('tr', {}, thN('Xét nghiệm'), thN('Biểu đồ'), ...cot.map((iso) => thN(hienNgay(iso)))));
    ids.forEach((id) => {
      const diem = cot.map((iso) => { const kq = bang[id][iso]; return kq == null ? null : { kq, ng: vuotNguong(id, kq) }; });
      if (!diem.some(Boolean)) return;
      tb.append(h('tr', {}, tdN(h('b', {}, XN_TEN[id] || id)), tdN(duongNho(diem)), ...diem.map((x) => h('td', { style: tdStyle + ';text-align:center;white-space:nowrap;' + (x && x.ng ? 'color:#c62828;font-weight:700;background:#ffebee' : '') }, x ? x.kq + (x.ng ? ' ' + x.ng : '') : ''))));
    });
    wrap.append(h('div', { style: 'overflow-x:auto' }, tb),
      h('div', { style: 'font-size:11px;color:#888;margin-top:3px' }, 'Tối đa 12 lần gần nhất có kết quả. Lần khám cũ đã 🗄 rút gọn chỉ còn xét nghiệm chính của nhóm. Chấm đỏ = ngoài ngưỡng đã đặt trong ⚙.'));
    return wrap;
  }

  let tkThang = homNay().slice(0, 7);
  function tinhThongKe() {
    const idx = docIdx(), T = {}, trong = {}, ks = new Set();
    const o = (m, key) => { const a = T[m] || (T[m] = {}); return a[key] || (a[key] = { luot: 0, bn: new Set(), moi: new Set(), coXN: 0, xnTT: 0 }); };
    const phongCua = (gid) => (PHONG.find((p) => p.nhom.includes(gid)) || {}).id || '';
    NHOM.forEach((g) => { trong[g.id] = new Set(idx[g.id].map((p) => p.k)); idx[g.id].forEach((p) => ks.add(p.k)); });
    ks.forEach((k) => {
      const bn = docBN(k); if (!bn) return;
      const dauPh = {};
      NHOM.forEach((g) => {
        if (!trong[g.id].has(k)) return;
        const ngays = ngayCuaNhom(bn, g.id).sort();
        if (!ngays.length) return;
        o(ngays[0].slice(0, 7), g.id).moi.add(k);
        const ph = phongCua(g.id);
        if (ph && (!dauPh[ph] || ngays[0] < dauPh[ph])) dauPh[ph] = ngays[0];
        ngays.forEach((iso) => {
          const d = bn.ngay[iso], m = iso.slice(0, 7), coXN = soXNTong(d) > 0 || (d.xn || []).some((x) => idXNTat(x.ten) === 'CNHH');
          [g.id].concat(ph ? ['P:' + ph] : []).forEach((key) => {
            const x = o(m, key);
            x.luot++; x.bn.add(k);
            if (coXN) x.coXN++;
            if (soXNTong(d) > NGUONG_XN) x.xnTT++;
          });
        });
      });
      Object.keys(dauPh).forEach((ph) => o(dauPh[ph].slice(0, 7), 'P:' + ph).moi.add(k));
    });
    return T;
  }
  const thangLui = (ym, n) => { const [y, m] = ym.split('-').map(Number), d = new Date(y, m - 1 - n, 1); return d.getFullYear() + '-' + pad(d.getMonth() + 1); };
  const hienThang = (ym) => ym.slice(5, 7) + '/' + ym.slice(0, 4);
  function dongThongKe(T, thang) {
    const a = T[thang] || {}, ra = [];
    const mot = (key, ten) => { const x = a[key] || { luot: 0, bn: new Set(), moi: new Set(), coXN: 0, xnTT: 0 }; return [ten, x.luot, x.bn.size, x.moi.size, x.coXN, x.xnTT]; };
    NHOM.forEach((g) => ra.push(mot(g.id, g.label)));
    PHONG.forEach((p) => { if (p.nhom.some((n) => NHOM.some((g) => g.id === n))) ra.push(mot('P:' + p.id, 'Phòng ' + p.label)); });
    return ra;
  }
  const COT_TK = ['Nhóm / phòng', 'Lượt khám', 'Số bệnh nhân khám', 'Bệnh nhân mới', 'Lượt có xét nghiệm', 'Lượt XN Tổng thể'];
  function veThongKe() {
    const wrap = h('div', {}), T = tinhThongKe();
    const oT = h('input', { type: 'month', value: tkThang, style: 'padding:1px 4px;font-weight:400' });
    oT.addEventListener('change', () => { if (/^\d{4}-\d{2}$/.test(oT.value)) { tkThang = oT.value; render(); } });
    wrap.append(dauBang(h('span', {}, '📊 Thống kê tháng ', oT), btn('📄 Xuất Excel', () => xuatThongKe(T), '', 'btn-success')));
    const tb = h('table', { style: 'border-collapse:collapse;font-size:12px;width:100%' }, h('tr', {}, COT_TK.map(thN)));
    dongThongKe(T, tkThang).forEach((r) => tb.append(h('tr', { style: /^Phòng/.test(r[0]) ? 'font-weight:700;background:#f1f8e9' : '' }, r.map((v) => tdN(String(v))))));
    wrap.append(tb);
    const thang12 = []; for (let i = 11; i >= 0; i--) thang12.push(thangLui(tkThang, i));
    const tb2 = h('table', { style: 'border-collapse:collapse;font-size:12px;width:100%;margin-top:6px' }, h('tr', {}, thN('Lượt khám theo tháng'), ...NHOM.map((g) => thN(g.label)), thN('Tổng')));
    thang12.forEach((m) => {
      const a = T[m] || {}, so = NHOM.map((g) => (a[g.id] ? a[g.id].luot : 0));
      tb2.append(h('tr', { style: m === tkThang ? 'background:#e3f2fd;font-weight:700' : '' }, tdN(hienThang(m)), ...so.map((v) => tdN(String(v))), tdN(String(so.reduce((s, v) => s + v, 0)))));
    });
    wrap.append(tb2, h('div', { style: 'font-size:11px;color:#888;margin-top:3px' }, 'Theo dữ liệu đã lưu trên máy (mỗi ngày lấy thuốc = 1 lượt). Bệnh nhân mới = lần đầu có trong dữ liệu của nhóm / phòng. Phòng đếm mỗi người 1 lần dù khám nhiều nhóm.'));
    return wrap;
  }
  function xuatThongKe(T) {
    if (!canXLSX()) return;
    const wb = XLSX.utils.book_new();
    const ws1 = XLSX.utils.aoa_to_sheet([COT_TK].concat(dongThongKe(T, tkThang)));
    ws1['!cols'] = [44, 10, 12, 12, 12, 12].map((w) => ({ wch: w }));
    XLSX.utils.book_append_sheet(wb, ws1, tenSheet('Thang ' + hienThang(tkThang).replace('/', '-')));
    const rows = [['Tháng'].concat(NHOM.map((g) => g.label), ['Tổng'])];
    for (let i = 11; i >= 0; i--) {
      const m = thangLui(tkThang, i), a = T[m] || {}, so = NHOM.map((g) => (a[g.id] ? a[g.id].luot : 0));
      rows.push([hienThang(m)].concat(so, [so.reduce((s, v) => s + v, 0)]));
    }
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), '12 thang');
    const fn = 'ThongKe_' + tkThang + '.xlsx';
    XLSX.writeFile(wb, fn);
    say('📄 Đã xuất ' + fn + ' – xem trong thư mục Downloads.', '#2e7d32');
  }

  const KY = {
    nutMoTo: '',
    nutKySo: '#toolbarIdbtnKySO',
    mucKyTo: '#toolbarIdgroup_2_6_CA > a',
    nutKyCA: '#btnKyCa',
    khungCA: { id: 'divCALOGINifmView', src: 'CA_LOGIN_FORM' },
    nutOK: '#alertify-ok',
    chuThanhCong: ['thanh cong', 'da ky'],
    chuXacNhan: ['ban co muon ky', 'ban co chac', 'xac nhan ky'],
    chuLoi: ['loi', 'that bai', 'khong thanh cong', 'het han', 'het phien', 'chua dang nhap', 'sai ma pin', 'sai mat khau', 'khong tim thay chung thu', 'khong ket noi'],
    hostTep: ['onehealth2.vncare.vn'],
    choCA: 180000,
    choKetQua: 90000,
    choTep: 12000,
    nghi: 1500,
  };
  const KYLS_KEY = 'qlba.kyLS.v1', HDT_KEY = 'qlba.hangDoiTep.v1', HDT_TOI_DA = 30, HDT_MB = 20;
  const ky = { ds: [], loc: { tu: '', den: '', nhom: null }, kq: [], dangChay: false, log: [], canhBao: '' };
  const kyLog = (s) => { const d = new Date(); ky.log.push(pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()) + ' ' + s); if (ky.log.length > 800) ky.log.splice(0, 200); log('[ký] ' + s); };
  const coChu = (t, ds) => { const s = ' ' + boDau(t).replace(/[^A-Z0-9 ]/g, ' ').replace(/\s+/g, ' ') + ' '; return ds.some((x) => s.includes(' ' + boDau(x) + ' ')); };
  const docKyLS = () => { const x = readJSON(KYLS_KEY, {}) || {}, moc = Date.now() - 60 * 86400000; let doi = false; Object.keys(x).forEach((k) => { if (!(x[k] && x[k].luc > moc)) { delete x[k]; doi = true; } }); if (doi) writeJSON(KYLS_KEY, x); return x; };
  const ghiKyLS = (id, o) => { const x = docKyLS(); x[id] = Object.assign({ luc: Date.now() }, o); writeJSON(KYLS_KEY, x); };
  const qsHien = (s) => { if (!s) return null; for (const d of allDocs()) for (const n of d.querySelectorAll(s)) if (vis(n)) return n; return null; };

  function alertHien() {
    for (const d of allDocs()) for (const b of d.querySelectorAll(KY.nutOK)) {
      if (!vis(b) || b.closest('.alertify-hidden')) continue;
      const m = d.querySelector('.alertify-message');
      return { nut: b, chu: m ? String(m.textContent).replace(/\s+/g, ' ').trim() : '' };
    }
    return null;
  }

  const COT_NGAY = ['NGAYTIEPNHAN', 'NGAYKHAM', 'NGAY_TIEPNHAN', 'THOIGIANVAOVIEN', 'NGAYVAOVIEN', 'NGAYDANGKY', 'NGAYTAO'];
  const COT_MA = ['MABENHNHAN', 'MABENHAN', 'MA_BENHNHAN'];
  const COT_NS = ['NGAYSINH', 'NAMSINH'];
  const COT_ICD = ['MACHANDOANRAVIEN', 'MACHANDOAN', 'MAICD', 'CHANDOAN'];
  const motCot = (tr, ds) => { for (const c of ds) { const v = cell(tr, HIS.luoiBN, c); if (v) return v; } return ''; };
  function timBNDuLieu(ma, ten, ns) {
    const idx = docIdx(), ds = [].concat(...NHOM.map((g) => idx[g.id].map((p) => Object.assign({ g: g.id }, p))));
    if (ma) { const k = theoGop('MA:' + String(ma).trim().toUpperCase()), x = ds.filter((p) => p.k === k); if (x.length) return x; }
    const goc = boDau(ten) + '|' + chuanNS(ns), x = ds.filter((p) => boDau(p.ten) + '|' + chuanNS(p.ns) === goc);
    if (x.length || ns) return x;
    const cungTen = ds.filter((p) => boDau(p.ten) === boDau(ten));
    return new Set(cungTen.map((p) => p.k)).size === 1 ? cungTen : [];
  }
  async function docLuoiKy() {
    const luoi = await cho(() => byId(HIS.luoiBN), 5000, 'lưới bệnh nhân #' + HIS.luoiBN + ' (mở trang Khám bệnh trước)');
    await chonNhieuDong(HIS.luoiBN);
    const ls = docKyLS(), ra = [];
    let mot = '';
    try { const k = docKhoang(); if (k.tu === k.den) mot = k.tu; } catch (_) {}
    Array.from(byId(HIS.luoiBN).querySelectorAll('tr.jqgrow')).forEach((tr) => {
      const id = cell(tr, HIS.luoiBN, 'KHAMBENHID'), ten = cell(tr, HIS.luoiBN, 'TENBENHNHAN');
      if (!id || !ten) return;
      const ma = motCot(tr, COT_MA), nsL = chuanNS(motCot(tr, COT_NS));
      const ngay = isoTuChu(motCot(tr, COT_NGAY)) || mot;
      const dl = timBNDuLieu(ma, ten, nsL);
      const k = dl.length ? dl[0].k : '', bn = k ? docBN(k) : null;
      const icdNhom = nhomTuChanDoan(motCot(tr, COT_ICD));
      const nhoms = [...new Set(dl.map((p) => p.g))];
      const nhom = icdNhom && (!nhoms.length || nhoms.includes(icdNhom)) ? icdNhom : nhoms.length === 1 ? nhoms[0] : nhoms.length ? (bn && bn.ngay && bn.ngay[ngay] ? nhomNgay(bn, bn.ngay[ngay]) : '') || nhoms[0] : icdNhom || '';
      const ns = nsL || (bn ? bn.ns : '') || (dl[0] && dl[0].ns) || '';
      ra.push({ id, ten, ma, ns, ngay, nhom: nhom || '?', k, cccd: chuanCCCD((dl[0] && dl[0].cccd) || ''), daKy: !!(ls[id] && ls[id].ok), chon: !(ls[id] && ls[id].ok) });
    });
    ky.canhBao = (nutTrangSau(HIS.luoiBN) ? '⚠ Lưới HIS còn trang sau – chỉ đọc được trang đang mở (' + ra.length + ' dòng). Ký xong trang này rồi chuyển trang và bấm ⟳ Đọc lại lưới. ' : '') + (luoi && !ra.length ? '⚠ Lưới không có dòng nào có KHAMBENHID.' : '');
    return ra;
  }
  const locKy = () => ky.ds.filter((x) => (!ky.loc.tu || !x.ngay || x.ngay >= ky.loc.tu) && (!ky.loc.den || !x.ngay || x.ngay <= ky.loc.den) && (!ky.loc.nhom || ky.loc.nhom.has(x.nhom)));
  async function moKySo() {
    if (running) return;
    if (laMayXem()) { say('✖ Máy xem không dùng ký số hàng loạt.', '#c62828'); return; }
    if (!canDN()) return;
    xemKhac = 'kyso'; ky.kq = []; render();
    await napLuoiKy();
  }
  async function napLuoiKy() {
    say('✍ Đang đọc lưới bệnh nhân trên HIS…');
    try {
      ky.ds = await docLuoiKy();
      try { const k = docKhoang(); if (!ky.loc.tu) { ky.loc.tu = k.tu; ky.loc.den = k.den; } } catch (_) {}
      if (!ky.loc.nhom) ky.loc.nhom = new Set(NHOM.map((g) => g.id).concat(['?']));
      say('✍ Đã đọc ' + ky.ds.length + ' dòng trên lưới HIS. Lọc theo ngày / nhóm, tick tờ cần ký rồi bấm "Ký … tờ".', '#1565c0');
    } catch (e) { ky.ds = []; say('✖ ' + (e && e.message || e), '#c62828'); }
    render();
  }

  function veKySo() {
    const wrap = h('div', {});
    if (ky.dangChay || ky.kq.length) return veBaoCaoKy(wrap);
    wrap.append(dauBang(h('span', {}, '✍ Ký số hàng loạt tờ điều trị'), btn('⟳ Đọc lại lưới', () => napLuoiKy(), 'Đọc lại danh sách bệnh nhân đang hiện trên lưới HIS', 'btn-default'), btn('⚙ ID nút', () => xemIDKy(), 'Xem ID các nút ký đang dùng', 'btn-default')));
    wrap.append(h('div', { style: 'font-size:11px;color:#1b5e20;background:#e8f5e9;border-radius:4px;padding:3px 6px;margin-bottom:4px' }, '🔐 Ký bằng chứng thư của chính anh/chị đang đăng nhập HIS trên máy này. Script không lưu và không gõ mật khẩu / mã PIN CA: ô PIN còn trống thì chờ anh/chị tự nhập.'));
    const oTu = h('input', { type: 'date', value: ky.loc.tu || '', style: 'padding:1px 3px' }), oDen = h('input', { type: 'date', value: ky.loc.den || '', style: 'padding:1px 3px' });
    oTu.addEventListener('change', () => { ky.loc.tu = oTu.value; render(); });
    oDen.addEventListener('change', () => { ky.loc.den = oDen.value; render(); });
    const nhomO = NHOM.map((g) => ({ id: g.id, ten: g.label })).concat([{ id: '?', ten: 'Chưa rõ nhóm' }]).map((g) => {
      const c = h('input', { type: 'checkbox' }); c.checked = !ky.loc.nhom || ky.loc.nhom.has(g.id);
      c.addEventListener('change', () => { if (!ky.loc.nhom) ky.loc.nhom = new Set(); if (c.checked) ky.loc.nhom.add(g.id); else ky.loc.nhom.delete(g.id); render(); });
      return h('label', { style: 'margin-right:8px;white-space:nowrap' }, c, ' ' + g.ten);
    });
    wrap.append(h('div', { style: 'margin:2px 0' }, 'Ngày khám từ ', oTu, ' đến ', oDen), h('div', { style: 'margin:2px 0;font-size:12px' }, ...nhomO));
    if (ky.canhBao) wrap.append(h('div', { style: 'color:#e65100;font-size:12px;margin:2px 0' }, ky.canhBao));
    const ds = locKy(), soChon = ds.filter((x) => x.chon).length;
    const cTat = h('input', { type: 'checkbox' }); cTat.checked = ds.length > 0 && soChon === ds.length;
    cTat.addEventListener('change', () => { ds.forEach((x) => { x.chon = cTat.checked; }); render(); });
    const tb = h('table', { style: 'border-collapse:collapse;font-size:12px;width:100%' }, h('tr', {}, h('th', { style: thStyle }, cTat), ...['Họ tên', 'Ngày sinh', 'Mã BN', 'Ngày khám', 'Nhóm', 'CCCD', 'Ghi chú'].map(thN)));
    ds.forEach((x) => {
      const c = h('input', { type: 'checkbox' }); c.checked = x.chon;
      c.addEventListener('change', () => { x.chon = c.checked; render(); });
      tb.append(h('tr', { style: x.daKy ? 'color:#888' : '' }, tdN(c), tdN(x.ten), tdN(x.ns || ''), tdN(x.ma || ''), tdN(x.ngay ? hienNgay(x.ngay) : '?'), tdN(x.nhom === '?' ? 'chưa rõ' : nhanNhom(x.nhom) || x.nhom), tdN(x.cccd ? duoiCC(x.cccd) : x.ns ? 'dùng ngày sinh' : h('b', { style: 'color:#e65100' }, 'thiếu')), tdN(x.daKy ? '✔ đã ký trong 60 ngày qua' : '')));
    });
    wrap.append(h('div', { style: 'max-height:320px;overflow:auto;margin:4px 0' }, tb));
    const hd = docHangDoi();
    wrap.append(h('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap' },
      h('b', {}, 'Đã chọn ' + soChon + ' / ' + ds.length + ' tờ' + (ky.ds.length !== ds.length ? ' (lưới có ' + ky.ds.length + ' dòng)' : '')),
      h('span', {}, hd.length ? btn('☁ Gửi lại ' + hd.length + ' tệp chờ', () => xuLyHangDoi(false), 'Gửi các file PDF đang chờ lên Google Drive', 'btn-default') : '',
        btn('✍ Ký ' + soChon + ' tờ', () => xacNhanKy(), 'Xem danh sách rồi xác nhận trước khi ký', soChon ? 'btn-primary' : 'btn-default'))));
    return wrap;
  }
  function xemIDKy() {
    const { box, dong } = moModal('⚙ ID nút dùng khi ký số hàng loạt', 560);
    const ds = [['Nút mở tờ điều trị', KY.nutMoTo], ['Nút Ký số', KY.nutKySo], ['Mục Ký tờ điều trị', KY.mucKyTo], ['Nút Ký trên popup CA', KY.nutKyCA], ['Nút OK hộp thoại', KY.nutOK]];
    box.append(h('table', { style: 'border-collapse:collapse;font-size:12px;width:100%' }, ...ds.map(([a, b]) => h('tr', {}, tdN(a), tdN(b ? h('code', {}, b) : h('b', { style: 'color:#e65100' }, 'chưa có'), b ? (qs(b) ? ' ✔ thấy trên trang' : ' (chưa thấy trên trang đang mở)') : '')))),
      h('div', { style: 'font-size:11px;color:#666;margin-top:6px' }, 'Sửa trong khối "const KY = {…}" ở đầu phần ✍ KÝ SỐ HÀNG LOẠT của script. Gửi ID thật (chuột phải nút trên HIS → Kiểm tra) để điền ô "chưa có".'),
      h('div', { style: 'text-align:right;margin-top:8px' }, btn('Đóng', dong, '', 'btn-default')));
  }
  function xacNhanKy() {
    if (running) return;
    const ds = locKy().filter((x) => x.chon);
    if (!ds.length) { say('Chưa tick tờ nào.', '#e65100'); return; }
    const { box, dong } = moModal('Xác nhận ký ' + ds.length + ' tờ điều trị', 560);
    box.append(h('div', { style: 'font-size:12px;margin-bottom:4px' }, 'Script sẽ lần lượt chọn từng bệnh nhân, bấm Ký số → Ký tờ điều trị, bấm Ký trên popup CA khi ô PIN đã có nội dung, chờ HIS báo thành công rồi sang tờ tiếp. Dừng bất cứ lúc nào bằng ⏹ Dừng.'),
      h('ol', { style: 'max-height:300px;overflow:auto;margin:4px 0;padding-left:22px;font-size:12px' }, ...ds.map((x) => h('li', {}, x.ten + (x.ns ? ' · ' + x.ns : '') + ' – ngày ' + (x.ngay ? hienNgay(x.ngay) : '?') + (x.nhom !== '?' ? ' · ' + (nhanNhom(x.nhom) || x.nhom) : '')))),
      h('div', { style: 'font-size:11px;color:#666' }, 'Sau mỗi tờ: lưu file PDF đã ký (bản chính có chữ ký số) vào thư mục Tải xuống' + (docCD29().taiDrive && laGhi() && laQT() ? ', và đưa file PDF lên Google Drive' : '') + '. Tab PDF của CA không mở ra trong lúc ký hàng loạt' + '. Trình duyệt có thể hỏi "Cho phép tải nhiều tệp" – chọn Cho phép.'),
      h('div', { style: 'text-align:right;margin-top:8px' }, btn('Huỷ', dong, '', 'btn-default'), btn('✍ Ký ' + ds.length + ' tờ', () => { dong(); chayKy(ds); }, '', 'btn-primary')));
  }

  function hookTepKy(NS) {
    var FLAG = '__' + NS + 'Hooked';
    if (window[FLAG]) return;
    window[FLAG] = true;
    var topDoc; try { topDoc = window.top.document; } catch (e) { return; }
    var at = function (k) { return topDoc.documentElement.getAttribute('data-' + NS + '-' + k) || ''; };
    var bat = function () { return at('bat') === '1'; };
    var hosts = function () { return at('hosts').split(',').filter(Boolean); };
    var abs = function (u) { try { return new URL(String(u), location.href).href; } catch (e) { return ''; } };
    var host = function (u) { try { return new URL(u).hostname; } catch (e) { return ''; } };
    var send = function (o) { try { topDoc.dispatchEvent(new CustomEvent(NS + '-tep', { detail: JSON.stringify(o) })); } catch (e) {} };
    var laTep = function (u) { return /^(blob|data):/i.test(u) || hosts().indexOf(host(u)) >= 0; };
    if (/(^|\.)ausca\.vnpt\.vn$/i.test(location.hostname)) send({ kieu: 'ausca' });
    var docBlob = function (u, ten, cach, khiLoi) {
      fetch(u).then(function (r) { return r.blob(); }).then(function (b) {
        var fr = new FileReader();
        fr.onload = function () { send({ kieu: 'tep', dataUrl: fr.result, ten: ten || '', mime: b.type || '', cach: cach }); };
        fr.onerror = function () { send({ kieu: 'log', chu: 'không đọc được blob (' + cach + ')' }); if (khiLoi) khiLoi(); };
        fr.readAsDataURL(b);
      }).catch(function () { send({ kieu: 'log', chu: 'không đọc được blob (' + cach + ')' }); if (khiLoi) khiLoi(); });
    };
    var bao = function (u, ten, cach, khiLoi) {
      if (/^blob:/i.test(u)) return docBlob(u, ten, cach, khiLoi);
      if (/^data:/i.test(u)) return send({ kieu: 'tep', dataUrl: u, ten: ten || '', cach: cach });
      send({ kieu: 'tep', url: u, ten: ten || '', cach: cach });
    };
    var origRevoke = URL.revokeObjectURL;
    URL.revokeObjectURL = function (u) { var self = this, a = arguments; if (bat()) { setTimeout(function () { origRevoke.apply(self, a); }, 60000); return; } return origRevoke.apply(this, arguments); };
    function deadWin() {
      var noop = function () {}, buf = [], daGui = false;
      var gui = function () { if (!daGui && buf.length) { daGui = true; send({ kieu: 'tep', html: buf.join(''), cach: 'cửa sổ mới (document.write)' }); } };
      var loc = { assign: noop, replace: noop, reload: noop, toString: function () { return ''; } };
      var w = { closed: false, opener: window, focus: noop, blur: noop, close: function () { gui(); w.closed = true; }, postMessage: noop, print: noop, addEventListener: noop, removeEventListener: noop,
        document: { open: noop, write: function (s) { buf.push(String(s)); }, writeln: function (s) { buf.push(String(s) + '\n'); }, close: gui, body: null } };
      var go = function (u) { var a = abs(u); if (a && laTep(a)) bao(a, '', 'cửa sổ mới (gán địa chỉ)'); };
      Object.defineProperty(loc, 'href', { get: function () { return ''; }, set: go });
      loc.assign = go; loc.replace = go;
      Object.defineProperty(w, 'location', { get: function () { return loc; }, set: go });
      setTimeout(gui, 4000);
      return w;
    }
    var origOpen = window.open;
    window.open = function (url) {
      if (!bat()) return origOpen.apply(window, arguments);
      var a = url ? abs(url) : '';
      if (!a) { send({ kieu: 'log', chu: 'window.open trống → chờ nội dung' }); return deadWin(); }
      if (laTep(a)) { send({ kieu: 'log', chu: 'window.open → ' + (/^blob:/i.test(a) ? 'blob' : host(a)) }); bao(a, '', 'window.open'); return deadWin(); }
      send({ kieu: 'log', chu: 'window.open khác → ' + host(a) + ' (để mở bình thường)' });
      return origOpen.apply(window, arguments);
    };
    var origAClick = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () {
      if (bat() && !this.hasAttribute('data-qlba-luu')) {
        var a = abs(this.getAttribute('href')), self = this;
        if (a && laTep(a)) { bao(a, this.getAttribute('download') || '', 'liên kết tải', function () { origAClick.call(self); }); return; }
      }
      return origAClick.apply(this, arguments);
    };
    var origDispatch = EventTarget.prototype.dispatchEvent;
    EventTarget.prototype.dispatchEvent = function (ev) {
      if (bat() && ev && ev.type === 'click' && this instanceof HTMLAnchorElement && !this.isConnected && !this.hasAttribute('data-qlba-luu')) {
        var a = abs(this.getAttribute('href')), self = this, args = arguments;
        if (a && laTep(a)) { bao(a, this.getAttribute('download') || '', 'liên kết tải (sự kiện)', function () { origDispatch.apply(self, args); }); return true; }
      }
      return origDispatch.apply(this, arguments);
    };
    document.addEventListener('click', function (e) {
      if (!bat()) return;
      var el = e.target && e.target.closest ? e.target.closest('a[href]') : null;
      if (!el || el.hasAttribute('data-qlba-luu')) return;
      var a = abs(el.getAttribute('href'));
      if (a && laTep(a) && (el.hasAttribute('download') || el.target === '_blank' || /^(blob|data):/i.test(a))) { e.preventDefault(); e.stopPropagation(); bao(a, el.getAttribute('download') || '', 'bấm liên kết'); }
    }, true);
    document.documentElement.setAttribute('data-' + NS + '-ok', '1');
  }
  const KY_NS = 'qlbaky';
  const HOOK_KY = '(' + hookTepKy.toString() + ')(' + JSON.stringify(KY_NS) + ');';
  function chenHookKy() {
    allDocs().forEach((d) => {
      try {
        const r = d.documentElement;
        if (!r || r.hasAttribute('data-' + KY_NS + '-chen')) return;
        r.setAttribute('data-' + KY_NS + '-chen', '1');
        const s = d.createElement('script'); s.textContent = HOOK_KY; (d.head || r).appendChild(s); s.remove();
      } catch (_) {}
    });
  }
  const tepBat = [];
  let auscaLuc = 0;
  document.addEventListener(KY_NS + '-tep', (e) => {
    let o; try { o = JSON.parse(e.detail); } catch (_) { return; }
    if (o.kieu === 'ausca') { auscaLuc = Date.now(); kyLog('⚠ thấy trang đăng nhập ausca.vnpt.vn'); return; }
    if (o.kieu === 'log') { kyLog('  ' + o.chu); return; }
    if (o.kieu === 'tep') { o.luc = Date.now(); tepBat.push(o); kyLog('  📄 bắt được tệp (' + o.cach + (o.url ? ' · ' + (new URL(o.url).hostname) : '') + (o.ten ? ' · ' + o.ten : '') + ')'); }
  });
  const batTep = (on) => {
    const r = document.documentElement;
    r.setAttribute('data-' + KY_NS + '-bat', on ? '1' : '0');
    r.setAttribute('data-' + KY_NS + '-hosts', KY.hostTep.join(','));
  };

  const tuDataUrl = (u) => {
    const i = u.indexOf(','), dau = u.slice(5, i), b64 = /;base64/i.test(dau), mime = dau.split(';')[0] || '';
    const s = b64 ? atob(u.slice(i + 1)) : decodeURIComponent(u.slice(i + 1));
    const a = new Uint8Array(s.length); for (let j = 0; j < s.length; j++) a[j] = s.charCodeAt(j) & 255;
    return { bytes: a, mime };
  };
  function taiURL(u) {
    const ho = (() => { try { return new URL(u).hostname; } catch (_) { return ''; } })();
    if (!KY.hostTep.concat([location.hostname]).includes(ho)) return Promise.reject(new Error('địa chỉ ngoài danh sách cho phép: ' + ho));
    return new Promise((res, rej) => GM_xmlhttpRequest({
      method: 'GET', url: u, responseType: 'arraybuffer', timeout: 60000,
      onload: (r) => (r.status >= 200 && r.status < 300 ? res({ bytes: new Uint8Array(r.response), mime: (String(r.responseHeaders || '').match(/content-type:\s*([^;\r\n]+)/i) || [])[1] || '' }) : rej(new Error('HTTP ' + r.status))),
      onerror: () => rej(new Error('không tải được ' + ho)), ontimeout: () => rej(new Error(ho + ' không trả lời')),
    }));
  }
  const loaiTep = (bytes, mime, ten) => {
    const dau = new TextDecoder('latin1').decode(bytes.slice(0, 512)).toLowerCase();
    if (dau.startsWith('%pdf') || /pdf/i.test(mime) || /\.pdf$/i.test(ten || '')) return 'pdf';
    if (/<html|<!doctype html|<body|<table|<div/.test(dau) || /html/i.test(mime) || /\.html?$/i.test(ten || '')) return 'html';
    return '';
  };
  async function docTep(o) {
    if (o.html != null) { const b = new TextEncoder().encode(o.html); return { bytes: b, mime: 'text/html', loai: 'html', url: '' }; }
    const t = o.dataUrl ? tuDataUrl(o.dataUrl) : await taiURL(o.url);
    return { bytes: t.bytes, mime: o.mime || t.mime, loai: loaiTep(t.bytes, o.mime || t.mime, o.ten), url: o.url || '' };
  }
  function luuXuong(bytes, mime, ten) {
    const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
    const a = document.createElement('a');
    a.href = url; a.download = ten; a.setAttribute('data-qlba-luu', '1'); a.style.display = 'none';
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
  const boDauTep = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'BenhNhan';
  const ngayTep = (iso) => { const [y, m, d] = String(iso).split('-'); return d + '-' + m + '-' + y; };
  const tenTepKy = (x, iso) => boDauTep(x.ten) + '_' + (x.cccd || (x.ns ? boDauTep(String(x.ns).replace(/\//g, '-')) : 'khong_ro_ngay_sinh')) + '_' + ngayTep(iso);
  const b64Cua = (bytes) => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s); };

  const docHangDoi = () => { const x = readJSON(HDT_KEY, []); return Array.isArray(x) ? x : []; };
  function themHangDoi(o) {
    const hd = docHangDoi().filter((x) => x.ten !== o.ten || x.thang !== o.thang || x.nhom !== o.nhom);
    const mb = (hd.reduce((s, x) => s + x.b64.length, 0) + o.b64.length) / 1048576;
    if (hd.length >= HDT_TOI_DA || mb > HDT_MB) return false;
    hd.push(o); writeJSON(HDT_KEY, hd); return true;
  }
  let dangGuiTep = false;
  async function xuLyHangDoi(im) {
    if (dangGuiTep) return;
    const c = docGS(), hd = docHangDoi();
    if (!hd.length) { if (!im) say('☁ Không có tệp nào đang chờ gửi.'); return; }
    if (!c.url || !laGhi() || !laQT()) { if (!im) say('☁ ' + hd.length + ' tệp đang chờ – cần máy quản trị có mã ghi và 🔑 đăng nhập quản trị để gửi lên Google Drive.', '#e65100'); return; }
    dangGuiTep = true;
    let ok = 0, trung = 0, loi = '';
    try {
      for (const x of hd.slice()) {
        let r;
        try { r = await guiHTTP(c.url, JSON.stringify({ v: 31, act: 'luuTep', ma: c.secret, nguoi: nguoi(), ten: x.ten, thang: x.thang, nhom: x.nhom, mime: x.mime || (/\.html?$/i.test(x.ten) ? 'text/html' : 'application/pdf'), b64: x.b64 })); }
        catch (e) { loi = (e && e.message) || String(e); break; }
        if (!r || !r.ok) { loi = (r && r.err) || 'Apps Script báo lỗi (đã dán phần luuTep và triển khai Phiên bản mới chưa?)'; break; }
        if (r.trung) trung++; else ok++;
        writeJSON(HDT_KEY, docHangDoi().filter((y) => !(y.ten === x.ten && y.thang === x.thang && y.nhom === x.nhom)));
        ky.kq.forEach((k) => { if (k.tenPDF === x.ten) k.drive = r.trung ? 'đã có sẵn' : 'đã tải lên'; });
      }
    } finally { dangGuiTep = false; }
    const con = docHangDoi().length;
    const t = '☁ Google Drive: ' + ok + ' tệp đã tải lên' + (trung ? ', ' + trung + ' tệp đã có sẵn (bỏ qua)' : '') + (con ? ' · còn ' + con + ' tệp chờ gửi lại' + (loi ? ' (' + loi + ')' : '') : '');
    kyLog(t);
    if (!im || ok || trung) say(t, con ? '#e65100' : '#2e7d32');
    if (xemKhac === 'kyso' && !running) render();
  }

  async function bamMenu(sel) {
    const el = await cho(() => qsHien(sel) || qs(sel), 8000, 'mục ' + sel);
    const w = el.ownerDocument.defaultView;
    const hover = (x) => ['pointerover', 'mouseover', 'mouseenter', 'pointermove', 'mousemove'].forEach((ty) => x.dispatchEvent(new w.MouseEvent(ty, { bubbles: ty !== 'mouseenter', cancelable: true, view: w })));
    if (!qsHien(sel)) {
      const chain = [];
      for (let p = el.parentElement; p && p !== el.ownerDocument.body; p = p.parentElement) if (p.matches('li, .dropdown, .dropdown-submenu, .btn-group')) chain.unshift(p);
      for (const p of chain) {
        hover(p);
        const a = p.querySelector(':scope > a, :scope > button'); if (a) hover(a);
        if (p.classList.contains('dropdown-submenu') || p.classList.contains('dropdown')) p.classList.add('open');
        await sleep(150);
      }
      hover(el);
      await cho(() => qsHien(sel), 2000);
    }
    const tgt = qsHien(sel) || el, hien = !!qsHien(sel);
    hover(tgt); clickEl(tgt);
    if (!hien) { try { const $ = w.jQuery; if ($) $(tgt).trigger('click'); else tgt.click(); } catch (_) {} }
    kyLog('  bấm ' + sel + (hien ? '' : ' (mục ẩn – bấm thẳng)'));
  }
  const timKhungCA = () => {
    const k = qsHien(KY.nutKyCA); if (k) return k;
    for (const d of allDocs()) for (const f of d.querySelectorAll('iframe')) if (vis(f) && (f.id === KY.khungCA.id || String(f.src || '').includes(KY.khungCA.src))) return f;
    return null;
  };
  function nutDongCA() {
    const closeOf = (n) => {
      for (let el = n; el;) {
        const box = el.closest && el.closest('.jBox-wrapper, [id^="jBoxID"], .ui-dialog, .modal');
        if (box) { const b = [...box.querySelectorAll('.jBox-closeButton, .ui-dialog-titlebar-close, [data-dismiss="modal"], .modal-header .close')].find(vis); if (b) return b; }
        let fe = null; try { fe = el.ownerDocument.defaultView.frameElement; } catch (_) {}
        el = fe;
      }
      return null;
    };
    for (const d of allDocs()) { const k = d.querySelector(KY.nutKyCA); if (k) { const b = closeOf(k); if (b) return b; } }
    const f = timKhungCA(); return f ? closeOf(f) : null;
  }
  async function dongKhungCA() { const b = nutDongCA(); if (b && vis(b)) { clickEl(b); await sleep(700); kyLog('  đóng khung CA'); } }

  async function choKyCA(x, soTep0) {
    const t0 = Date.now();
    let daBam = 0, baoPIN = false, matLuc = 0;
    for (;;) {
      if (dungQuet) throw new Error('DUNG');
      if (auscaLuc > t0) throw new Error('CA_PHIEN: hiện trang đăng nhập ausca.vnpt.vn – phiên CA đã hết, đăng nhập lại rồi chạy tiếp');
      const al = alertHien();
      if (al) {
        const t = al.chu;
        if (coChu(t, KY.chuXacNhan) && !coChu(t, KY.chuLoi)) { kyLog('  HIS hỏi: "' + t.slice(0, 80) + '" → OK'); clickEl(al.nut); await sleep(600); continue; }
        if (coChu(t, KY.chuLoi)) { kyLog('  ✖ HIS báo: ' + t); clickEl(al.nut); throw new Error('CA_LOI: ' + t); }
        if (coChu(t, KY.chuThanhCong)) { kyLog('  ✔ HIS báo: ' + t); clickEl(al.nut); await sleep(500); return { kq: 'ok', chu: t }; }
        throw new Error('CA_LA: HIS hiện thông báo chưa biết "' + t.slice(0, 120) + '" – để nguyên cho anh/chị xem');
      }
      if (daBam && tepBat.length > soTep0) { await sleep(800); const a2 = alertHien(); if (a2 && coChu(a2.chu, KY.chuLoi)) continue; return { kq: 'ok', chu: 'có tệp sau khi ký' }; }
      const nut = qsHien(KY.nutKyCA);
      if (nut && !daBam) {
        const pinTrong = [...nut.ownerDocument.querySelectorAll('input[type=password]')].some((p) => vis(p) && !String(p.value || '').trim());
        if (!pinTrong) { kyLog('  bấm ' + KY.nutKyCA + ' (xác nhận ký CA)'); clickEl(nut); daBam = Date.now(); }
        else if (!baoPIN) { baoPIN = true; say('✍ ' + x.ten + ': popup CA đang chờ mật khẩu / PIN – anh/chị tự nhập, script sẽ bấm Ký khi ô đã có nội dung.', '#e65100'); kyLog('  ⏳ chờ người dùng nhập PIN'); }
      }
      if (!daBam && Date.now() - t0 > KY.choCA) throw new Error('quá ' + Math.round(KY.choCA / 1000) + ' giây không thấy / chưa bấm được nút Ký trên popup CA');
      if (daBam) {
        if (!timKhungCA()) { matLuc = matLuc || Date.now(); if (Date.now() - matLuc > KY.choTep) return { kq: tepBat.length > soTep0 ? 'ok' : 'chuaRo', chu: 'popup CA đã đóng, HIS không báo' }; }
        else matLuc = 0;
        if (Date.now() - daBam > KY.choKetQua) throw new Error('quá ' + Math.round(KY.choKetQua / 1000) + ' giây sau khi bấm Ký chưa thấy kết quả');
      }
      await sleep(250);
    }
  }

  async function xuLyTepKy(x, soTep0, r) {
    const iso = homNay(), goc = tenTepKy(x, iso), cd = docCD29();
    const coPDF = () => tepBat.length > soTep0;
    if (!coPDF()) await cho(coPDF, KY.choTep);
    let pdf = null;
    for (const o of tepBat.slice(soTep0)) {
      try {
        const t = await docTep(o);
        if (t.loai === 'pdf') { pdf = t; break; }
        kyLog('  bỏ tệp không phải PDF (' + (t.loai || t.mime || '?') + ')');
      } catch (e) { kyLog('  ✖ đọc tệp: ' + (e && e.message || e)); }
    }
    if (!pdf) { r.lyDoTep = 'không bắt được file PDF sau khi ký – bấm 📋 Copy log gửi lại'; return; }
    r.tenPDF = goc + '.pdf';
    luuXuong(pdf.bytes, 'application/pdf', r.tenPDF);
    kyLog('  💾 lưu ' + r.tenPDF + ' (' + Math.round(pdf.bytes.length / 1024) + ' KB)');
    if (cd.taiDrive) {
      if (!laGhi() || !laQT()) r.drive = 'không tải (cần máy quản trị có mã ghi + đăng nhập quản trị)';
      else {
        const nhom = x.nhom && x.nhom !== '?' ? boDauTep(nhanNhom(x.nhom) || x.nhom) : 'Khac';
        const thang = (x.ngay || iso).slice(0, 7);
        r.drive = themHangDoi({ ten: r.tenPDF, thang, nhom, mime: 'application/pdf', b64: b64Cua(pdf.bytes), them: Date.now() }) ? 'chờ gửi' : 'hàng đợi đầy – tải tay file PDF';
      }
    }
  }

  async function kyMotTo(x) {
    const r = { x, kq: '', lyDo: '', gio: '' };
    ky.kq.push(r);
    const luoi = byId(HIS.luoiBN);
    const tr = luoi ? Array.from(luoi.querySelectorAll('tr.jqgrow')).find((t) => cell(t, HIS.luoiBN, 'KHAMBENHID') === x.id) : null;
    if (!tr) { r.kq = 'loi'; r.lyDo = 'không thấy dòng trên lưới HIS (lưới đã đổi trang / tải lại)'; return r; }
    const al0 = alertHien();
    if (al0) throw new Error('CA_LA: đang có thông báo HIS chưa đóng "' + al0.chu.slice(0, 100) + '"');
    if (timKhungCA()) { await dongKhungCA(); if (timKhungCA()) throw new Error('CA_LA: khung CA của tờ trước vẫn còn mở – đóng tay rồi chạy tiếp'); }
    await bamDongBN(tr, { ten: x.ten, ma: '' });
    x.ma = docNhanBN().ma || x.ma;
    if (!x.cccd) { const cc = await docCCCD(tr, x.ten); if (cc) x.cccd = cc; }
    if (!x.ns) x.ns = docNhanBN().ns || '';
    if (KY.nutMoTo) { const n = await cho(() => qsHien(KY.nutMoTo), 8000, 'nút mở tờ điều trị ' + KY.nutMoTo); clickEl(n); kyLog('  bấm ' + KY.nutMoTo); await sleep(1200); }
    const soTep0 = tepBat.length;
    const nKy = await cho(() => qsHien(KY.nutKySo) || qs(KY.nutKySo), 8000, 'nút Ký số ' + KY.nutKySo);
    clickEl(nKy); kyLog('  bấm ' + KY.nutKySo);
    await sleep(500);
    await bamMenu(KY.mucKyTo);
    const kq = await choKyCA(x, soTep0);
    await dongKhungCA();
    r.kq = kq.kq; r.lyDo = kq.kq === 'ok' ? '' : 'HIS không báo thành công – kiểm tra tờ này trên HIS';
    r.gio = new Date().toLocaleTimeString('vi-VN');
    await xuLyTepKy(x, soTep0, r);
    if (kq.kq === 'ok') { ghiKyLS(x.id, { ok: true, ten: x.ten }); x.daKy = true; x.chon = false; }
    return r;
  }

  async function chayKy(ds) {
    if (running) return;
    running = true; dungQuet = false; ky.dangChay = true; ky.kq = []; ky.log = []; tepBat.length = 0; auscaLuc = 0;
    chenHookKy(); batTep(true);
    const tg = setInterval(chenHookKy, 1500);
    kyLog('Bắt đầu ký ' + ds.length + ' tờ – người dùng HIS: ' + (txt(qs('#lblUserName, #lblTenNguoiDung, .user-name')) || '(không đọc được tên)'));
    render();
    let dungVi = '';
    try {
      for (let i = 0; i < ds.length; i++) {
        if (dungQuet) { dungVi = 'anh/chị bấm Dừng'; break; }
        const x = ds[i];
        say('✍ Đang ký ' + (i + 1) + '/' + ds.length + ': ' + x.ten + (x.ngay ? ' – ' + hienNgay(x.ngay) : '') + '\n  ⏹ Dừng: dừng ngay (tờ đang ký dở cần kiểm tra lại trên HIS)', '#1565c0');
        kyLog('[' + (i + 1) + '/' + ds.length + '] ' + x.ten + ' · KB ' + x.id);
        render();
        try { await kyMotTo(x); }
        catch (e) {
          const m = (e && e.message) || String(e), r = ky.kq[ky.kq.length - 1] && ky.kq[ky.kq.length - 1].x === x ? ky.kq[ky.kq.length - 1] : (ky.kq.push({ x, kq: '', lyDo: '', gio: '' }), ky.kq[ky.kq.length - 1]);
          r.kq = 'loi'; r.gio = new Date().toLocaleTimeString('vi-VN');
          if (m === 'DUNG') { r.lyDo = 'đã dừng giữa chừng – kiểm tra tờ này trên HIS'; dungVi = 'anh/chị bấm Dừng'; break; }
          r.lyDo = m.replace(/^(CA_LOI|CA_PHIEN|CA_LA|SAI_NGUOI): /, '');
          kyLog('  ✖ ' + m);
          if (/^(CA_LOI|CA_PHIEN|CA_LA)/.test(m)) { dungVi = r.lyDo; break; }
          try { await dongKhungCA(); } catch (_) {}
        }
        await sleep(KY.nghi);
      }
    } finally {
      clearInterval(tg); batTep(false);
      running = false; dungQuet = false; ky.dangChay = false;
      const ok = ky.kq.filter((r) => r.kq === 'ok').length, loi = ky.kq.length - ok;
      kyLog('Xong: ' + ok + ' tờ đã ký, ' + loi + ' tờ lỗi / chưa rõ' + (dungVi ? ' · dừng vì: ' + dungVi : ''));
      say('✍ Ký xong ' + ok + '/' + ds.length + ' tờ' + (loi ? ' · ' + loi + ' tờ lỗi / chưa rõ' : '') + (ds.length > ky.kq.length ? ' · ' + (ds.length - ky.kq.length) + ' tờ chưa chạy' : '') + (dungVi ? '\n  ⏹ Dừng vì: ' + dungVi : '') + '\n  File đã lưu vào thư mục Tải xuống. Xem báo cáo trên bảng.', loi || dungVi ? '#e65100' : '#2e7d32');
      ky.conLai = ds.slice(ky.kq.length);
      render();
      if (docHangDoi().length) setTimeout(() => xuLyHangDoi(true), 500);
    }
  }

  const KQ_CHU = { ok: '✔ Đã ký', chuaRo: '? Chưa rõ', loi: '✖ Lỗi' };
  function veBaoCaoKy(wrap) {
    const ok = ky.kq.filter((r) => r.kq === 'ok').length;
    wrap.append(dauBang(h('span', {}, ky.dangChay ? '✍ Đang ký… ' + ky.kq.length + ' tờ' : '✍ Báo cáo ký: ' + ok + ' đã ký / ' + ky.kq.length + ' đã chạy'),
      ky.dangChay ? '' : btn('📄 Xuất Excel', () => xuatBaoCaoKy(), '', 'btn-success'), btn('📋 Copy log', () => copyLogKy(), 'Chép nhật ký ký số để gửi khi cần sửa', 'btn-default'),
      ky.dangChay ? '' : btn('↩ Danh sách', () => { ky.kq = []; napLuoiKy(); }, 'Về danh sách chọn tờ', 'btn-default')));
    const tb = h('table', { style: 'border-collapse:collapse;font-size:12px;width:100%' }, h('tr', {}, ['#', 'Họ tên', 'Ngày khám', 'Kết quả', 'Lý do', 'Tệp', 'Drive'].map(thN)));
    ky.kq.forEach((r, i) => tb.append(h('tr', { style: r.kq === 'ok' ? '' : 'background:#fff3e0' }, tdN(String(i + 1)), tdN(r.x.ten), tdN(r.x.ngay ? hienNgay(r.x.ngay) : ''), tdN(h('b', { style: 'color:' + (r.kq === 'ok' ? '#2e7d32' : '#c62828') }, KQ_CHU[r.kq] || '…')), tdN(r.lyDo || ''), tdN(r.tenPDF || r.lyDoTep || ''), tdN(r.drive || ''))));
    wrap.append(h('div', { style: 'max-height:340px;overflow:auto' }, tb));
    if (!ky.dangChay && ky.conLai && ky.conLai.length) wrap.append(h('div', { style: 'color:#e65100;font-size:12px;margin-top:3px' }, ky.conLai.length + ' tờ chưa chạy: ' + ky.conLai.map((x) => x.ten).join(', ')));
    return wrap;
  }
  function copyLogKy() {
    const s = ky.log.join('\n');
    try { navigator.clipboard.writeText(s).then(() => say('📋 Đã chép ' + ky.log.length + ' dòng nhật ký ký số.', '#2e7d32'), () => prompt('Chép nhật ký:', s)); } catch (_) { prompt('Chép nhật ký:', s); }
  }
  function xuatBaoCaoKy() {
    if (!canXLSX()) return;
    const rows = [['STT', 'Họ tên', 'Ngày sinh', 'Mã BN', 'Ngày khám', 'Nhóm', 'Kết quả', 'Lý do', 'Tệp PDF', 'Google Drive', 'Giờ']]
      .concat(ky.kq.map((r, i) => [i + 1, r.x.ten, r.x.ns || '', r.x.ma || '', r.x.ngay ? hienNgay(r.x.ngay) : '', r.x.nhom === '?' ? '' : nhanNhom(r.x.nhom) || r.x.nhom, (KQ_CHU[r.kq] || '').replace(/^\S+ /, ''), r.lyDo || '', r.tenPDF || r.lyDoTep || '', r.drive || '', r.gio || '']))
      .concat((ky.conLai || []).map((x, i) => [ky.kq.length + i + 1, x.ten, x.ns || '', x.ma || '', x.ngay ? hienNgay(x.ngay) : '', x.nhom === '?' ? '' : nhanNhom(x.nhom) || x.nhom, 'Chưa chạy', '', '', '', '']));
    const wb = XLSX.utils.book_new(), ws = XLSX.utils.aoa_to_sheet(rows);
    ws['!cols'] = [5, 24, 12, 13, 12, 14, 10, 40, 44, 16, 10].map((w) => ({ wch: w }));
    XLSX.utils.book_append_sheet(wb, ws, 'Bao cao ky');
    const fn = 'BaoCaoKySo_' + homNay() + '.xlsx';
    XLSX.writeFile(wb, fn);
    say('📄 Đã xuất ' + fn + ' – xem trong thư mục Downloads.', '#2e7d32');
  }

  let ctxMenu = null;
  function dongNgoai(e) { if (ctxMenu && !ctxMenu.contains(e.target)) dongMenu(); }
  function dongMenu() { if (ctxMenu) { ctxMenu.remove(); ctxMenu = null; } document.removeEventListener('mousedown', dongNgoai, true); }
  function moMenu(x, y, items) {
    dongMenu();
    ctxMenu = h('div', { 'data-hisad-qlba-modal': '1', style: 'position:fixed;left:' + x + 'px;top:' + y + 'px;z-index:2147483001;background:#fff;border:1px solid #888;border-radius:4px;box-shadow:0 2px 8px rgba(0,0,0,.3);font-size:13px;min-width:200px;color:#222' },
      items.map(([t, fn, tat, mau]) => {
        const d = h('div', { style: 'padding:7px 10px;cursor:' + (tat ? 'not-allowed' : 'pointer') + ';color:' + (tat ? '#999' : (mau || '#c62828')) }, t);
        if (!tat) {
          d.addEventListener('click', () => { dongMenu(); fn(); });
          d.addEventListener('mouseenter', () => { d.style.background = mau ? '#e3f2fd' : '#ffebee'; });
          d.addEventListener('mouseleave', () => { d.style.background = ''; });
        }
        return d;
      }));
    document.body.append(ctxMenu);
    setTimeout(() => document.addEventListener('mousedown', dongNgoai, true), 0);
  }

  async function gopVao(kA, ksB) {
    const idx = docIdx(), cho = docCho(), gop = docGop(), A = docBN(kA); let soNgay = 0;
    for (const kB of ksB) {
      const B = docBN(kB); if (!B || kB === kA) continue;
      Object.keys(B.ngay || {}).forEach((iso) => {
        const dB = B.ngay[iso], dA = A.ngay[iso];
        if (!dA || (soKQ(dB) + (dB.thuoc || []).length) > (soKQ(dA) + (dA.thuoc || []).length)) {
          const d = Object.assign({}, dB); delete d.gs; if (!d.nhom) d.nhom = nhomNgay(B, dB);
          A.ngay[iso] = d; soNgay++;
        }
      });
      if (!maBHXH(A.bhyt) && maBHXH(B.bhyt)) A.bhyt = B.bhyt;
      if (!A.dc && B.dc) A.dc = B.dc;
      if (!A.gt && B.gt) A.gt = B.gt;
      if (!A.cccd && B.cccd) A.cccd = B.cccd;
      const ks = await khoaSheet(kB, B);
      NHOM.forEach((g) => { if (idx[g.id].some((p) => p.k === kB) || ngayCuaNhom(B, g.id).length) choNhom(cho, g.id).xoaBN.push(ks); });
      NHOM.forEach((g) => { idx[g.id] = idx[g.id].filter((p) => p.k !== kB); });
      xoaKhoa(kB); gop[kB] = kA;
      Object.keys(gop).forEach((k) => { if (gop[k] === kB) gop[k] = kA; });
    }
    chuanHoaBN(A); ghiBN(kA, A);
    new Set(Object.values(A.ngay).map((d) => nhomNgay(A, d))).forEach((n) => { if (idx[n]) ganIdx(idx, n, kA, A); });
    ghiIdx(idx); writeJSON(CHO_KEY, cho); writeJSON(GOP_KEY, gop);
    return { A, soNgay, cap: Object.keys(A.ngay).map((iso) => kA + '|' + iso) };
  }

  async function tuGopTheoMoc() {
    if (running || dangTai || laMayXem()) return;
    const idx = docIdx(), nhomTen = {};
    NHOM.forEach((g) => idx[g.id].forEach((p) => { const t = boDau(p.ten) + '|' + chuanNS(p.ns); (nhomTen[t] = nhomTen[t] || new Set()).add(p.k); }));
    let soNguoi = 0, soHoSo = 0; const cap = [];
    for (const ks of Object.values(nhomTen)) {
      if (ks.size < 2) continue;
      let ds = [...ks].map((k) => { const bn = docBN(k); return bn ? { k, bn, cuoi: Object.keys(bn.ngay || {}).sort().slice(-1)[0] || '' } : null; }).filter(Boolean);
      const theoCC = {};
      ds.forEach((x) => { const c = chuanCCCD(x.bn.cccd); if (c) (theoCC[c] = theoCC[c] || []).push(x); });
      const daGop = new Set();
      for (const [c, nh] of Object.entries(theoCC)) {
        if (nh.length < 2) continue;
        nh.sort((a, b) => b.cuoi.localeCompare(a.cuoi));
        const kq = await gopVao(nh[0].k, nh.slice(1).map((x) => x.k));
        cap.push(...kq.cap); soNguoi++; soHoSo += nh.length - 1;
        nh.slice(1).forEach((x) => daGop.add(x.k)); nh[0].bn = kq.A;
        log('tự gộp cùng CCCD …' + c.slice(-4) + ':', nh.slice(1).map((x) => x.k).join(' + '), '→', nh[0].k);
      }
      ds = ds.filter((x) => !daGop.has(x.k));
      const moi = ds.filter((x) => x.cuoi >= MOC_MA_MOI), cu = ds.filter((x) => x.cuoi && x.cuoi < MOC_MA_MOI);
      if (moi.length !== 1 || !cu.length) continue;
      const A = moi[0], gtA = A.bn.gt || '', ccA = chuanCCCD(A.bn.cccd);
      const gop = cu.filter((x) => (!gtA || !x.bn.gt || x.bn.gt === gtA) && !(ccA && chuanCCCD(x.bn.cccd) && chuanCCCD(x.bn.cccd) !== ccA));
      if (!gop.length) continue;
      const kq = await gopVao(A.k, gop.map((x) => x.k));
      cap.push(...kq.cap); soNguoi++; soHoSo += gop.length;
      log('tự gộp theo mốc ' + MOC_MA_MOI + ':', gop.map((x) => x.k).join(' + '), '→', A.k);
    }
    if (!soNguoi) return;
    if (sel.bn && !docBN(sel.bn)) sel = { nhom: sel.nhom, bn: theoGop(sel.bn), ngay: null, loai: null };
    const goc = status.textContent;
    say((goc ? goc + '\n  ' : '') + '🔗 Tự gộp ' + soHoSo + ' hồ sơ vào ' + soNguoi + ' người (cùng tên + ngày sinh, và cùng CCCD hoặc hồ sơ cũ trước ' + hienNgay(MOC_MA_MOI) + ' vào hồ sơ Mã BN mới; khác CCCD thì không gộp).', '#2e7d32');
    render(); await guiSheetNeuBat({ cap });
  }

  async function gopBN(nhom, chon) {
    if (running || dangTai || laMayXem() || !canDN()) return;
    const idx = docIdx(), goc = boDau(chon.ten) + '|' + chon.ns;
    const ds = idx[nhom].filter((p) => boDau(p.ten) + '|' + p.ns === goc).map((p) => {
      const bn = docBN(p.k), ngays = bn ? Object.keys(bn.ngay || {}).sort() : [];
      return { p, bn, ngays, cuoi: ngays.slice(-1)[0] || '' };
    }).filter((x) => x.bn);
    if (ds.length < 2) return;
    ds.sort((a, b) => b.cuoi.localeCompare(a.cuoi));
    const mo = (x) => (x.p.ma ? 'Mã BN ' + x.p.ma : 'không có Mã BN') + (x.bn.cccd ? ' · ' + duoiCC(x.bn.cccd) : ' · chưa có CCCD') + (maBHXH(x.bn.bhyt) ? ' · BHYT …' + String(x.bn.bhyt).slice(-6) : '') + (x.bn.dc ? ' · ' + rutDC(x.bn.dc) : '') + ' · ' + x.ngays.length + ' lần' + (x.cuoi ? ', gần nhất ' + hienNgay(x.cuoi) : '');
    const v = await hopThoai('🔗 Gộp thành 1 người – ' + chon.ten + ' · ' + chon.ns, [
      { type: 'note', label: 'Chỉ gộp khi đã TRA TRÊN HIS và chắc chắn là CÙNG MỘT NGƯỜI.\nBỏ dấu ở người KHÁC. Người có lần khám mới nhất được giữ lại; các lần khám của người kia chuyển sang.\nGộp rồi không tách lại được.' },
      ...ds.map((x, i) => ({ name: 'c' + i, type: 'checkbox', value: true, label: (i === 0 ? '★ giữ lại – ' : '') + mo(x) })),
    ], 'Gộp');
    if (!v) return;
    const chonDS = ds.filter((x, i) => v['c' + i]);
    if (chonDS.length < 2) { say('🔗 Cần chọn ít nhất 2 người để gộp.', '#e65100'); return; }
    const ccKhac = new Set(chonDS.map((x) => chuanCCCD(x.bn.cccd)).filter(Boolean));
    if (ccKhac.size > 1 && !confirm('⚠ Các hồ sơ đã chọn có ' + ccKhac.size + ' số CCCD KHÁC NHAU (' + [...ccKhac].map(duoiCC).join(', ') + ') – nhiều khả năng là NGƯỜI KHÁC NHAU.\n\nVẫn gộp?')) return;
    const kA = chonDS[0].p.k, kq = await gopVao(kA, chonDS.slice(1).map((x) => x.p.k)), A = kq.A, soNgay = kq.soNgay, cap = kq.cap;
    sel = { nhom, bn: kA, ngay: null, loai: null }; hetCap2 = false; tim = '';
    log('gộp bệnh nhân', chonDS.map((x) => x.p.k).join(' + '), '→', kA, 'bởi', nguoi());
    say('🔗 Đã gộp ' + chonDS.length + ' hồ sơ của ' + A.ten + ' thành 1 người (' + Object.keys(A.ngay).length + ' lần khám' + (soNgay ? ', chuyển sang ' + soNgay + ' ngày' : '') + ').' + (laGhi() ? (docGS().tuGui ? '' : ' Bấm ☁ Gửi Sheet để cập nhật Google Sheet.') : ''), '#2e7d32');
    render(); await guiSheetNeuBat({ cap });
  }

  async function xoaBN(p) {
    if (laMayXem() || !canDN()) return;
    const bn = docBN(p.k), soNgay = bn ? Object.keys(bn.ngay).length : 0;
    if (!confirm('XOÁ bệnh nhân này khỏi Quản Lý Bệnh Án (ở TẤT CẢ các nhóm)?\n\n' + p.ten + (p.ma ? ' · ' + p.ma : '') + ' · ' + p.ns + '\n' + soNgay + ' ngày dữ liệu (thuốc, xét nghiệm) sẽ mất – cả trên Google Sheet và các máy khác.\n\nNên 📤 Xuất Excel trước để sao lưu.')) return;
    const idx = docIdx(), cho = docCho(), ks = await khoaSheet(p.k, bn);
    NHOM.forEach((g) => { if (idx[g.id].some((x) => x.k === p.k) || (bn && ngayCuaNhom(bn, g.id).length)) choNhom(cho, g.id).xoaBN.push(ks); });
    writeJSON(CHO_KEY, cho); xoaKhoa(p.k);
    NHOM.forEach((g) => { idx[g.id] = idx[g.id].filter((x) => x.k !== p.k); });
    ghiIdx(idx);
    if (sel.bn === p.k) sel = { nhom: sel.nhom, bn: null, ngay: null, loai: null };
    say('🗑 Đã xoá ' + p.ten + (p.ma ? ' (' + p.ma + ')' : '') + ' – ' + soNgay + ' ngày dữ liệu' + (laGhi() ? (docGS().tuGui ? '' : ' (bấm ☁ Gửi Sheet để xoá trên Google Sheet)') : '') + '. Người xoá: ' + nguoi(), '#c62828');
    log('xoá bệnh nhân', p.k, 'bởi', nguoi()); render(); await guiChoNeuBat();
  }

  function hopThoai(title, fields, okText) {
    return new Promise((res) => {
      const ov = h('div', { 'data-hisad-qlba-modal': '1', style: 'position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,.45);z-index:2147483000;display:flex;align-items:center;justify-content:center' });
      const box = h('div', { style: 'background:#fff;border-radius:6px;padding:14px 16px;width:min(380px,92vw);font-size:13px;color:#222;max-height:90vh;overflow:auto' }, h('div', { style: 'font-weight:700;font-size:14px;margin-bottom:8px' }, title));
      const inputs = {};
      for (const f of fields) {
        if (f.type === 'note') { box.append(h('div', { style: 'font-size:12px;color:#555;margin:4px 0 8px;white-space:pre-wrap' }, f.label)); continue; }
        let inp;
        if (f.type === 'checkbox') {
          inp = h('input', { type: 'checkbox' }); inp.checked = !!f.value;
          box.append(h('label', { style: 'display:flex;gap:6px;align-items:flex-start;margin:6px 0;font-weight:400' }, inp, f.label));
        } else {
          inp = h('input', { type: f.type || 'text', autocomplete: f.type === 'password' ? 'new-password' : 'off', style: 'width:100%;box-sizing:border-box;padding:5px 6px;margin:2px 0 8px;font-size:14px' });
          inp.value = f.value || ''; box.append(h('div', {}, f.label), inp);
        }
        inputs[f.name] = inp;
      }
      const done = (v) => { ov.remove(); res(v); };
      const ok = () => { const v = {}; for (const [k, i] of Object.entries(inputs)) v[k] = i.type === 'checkbox' ? i.checked : i.value; done(v); };
      box.append(h('div', { style: 'text-align:right;margin-top:6px' }, btn('Huỷ', () => done(null), '', 'btn-default'), btn(okText || 'OK', ok, '', 'btn-primary')));
      box.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.type !== 'checkbox') ok(); if (e.key === 'Escape') done(null); });
      ov.append(box); document.body.append(ov);
      const first = Object.values(inputs).find((i) => i.type !== 'checkbox');
      if (first) setTimeout(() => first.focus(), 50);
    });
  }

  function canDN() { if (phien()) return true; say('🔒 Cần 🔑 đăng nhập để làm việc này (đang ở chế độ chỉ xem).', '#c62828'); render(); return false; }
  async function dangNhap() {
    if (!dsTK().users.length) {
      const v = await hopThoai('🔑 Tạo tài khoản quản trị (lần đầu)', [
        { type: 'note', label: 'Máy này chưa có tài khoản nào. Tài khoản đầu tiên là QUẢN TRỊ: thêm / xoá người dùng khác, cài Google Sheet.\nMật khẩu chỉ lưu dạng mã hoá trên máy này – quên thì không khôi phục được.' },
        { name: 'u', label: 'Tên đăng nhập' }, { name: 'p', label: 'Mật khẩu (ít nhất 6 ký tự)', type: 'password' }, { name: 'p2', label: 'Nhập lại mật khẩu', type: 'password' }], 'Tạo');
      if (!v) return;
      const u = v.u.trim();
      if (!u || v.p.length < 6 || v.p !== v.p2) { say('✖ Tên trống, mật khẩu dưới 6 ký tự, hoặc 2 lần nhập không khớp.', '#c62828'); return; }
      await themTK(u, v.p, true); writeJSON(SS_KEY, { u, exp: hetPhien() });
      say('✔ Đã tạo tài khoản quản trị "' + u + '" và đăng nhập.', '#2e7d32'); render(); return;
    }
    const v = await hopThoai('🔑 Đăng nhập', [{ name: 'u', label: 'Tên đăng nhập' }, { name: 'p', label: 'Mật khẩu', type: 'password' }], 'Đăng nhập');
    if (!v) return;
    const r = timTK(v.u);
    if (await kiemMK(r, v.p)) {
      writeJSON(SS_KEY, { u: r.u, exp: hetPhien() });
      say('✔ Đã đăng nhập: ' + r.u + (r.admin ? ' (quản trị)' : '') + ' – giữ đăng nhập đến khi bấm Đăng xuất', '#2e7d32');
    } else { await sleep(800); say('✖ Sai tên đăng nhập hoặc mật khẩu.', '#c62828'); }
    render();
  }
  function dangXuat() { GM_setValue(SS_KEY, ''); say('Đã đăng xuất – chế độ chỉ xem.'); render(); }
  async function doiMatKhau() {
    if (laMayXem()) return;
    const s = phien(), r = s ? timTK(s.u) : null;
    if (!r) { canDN(); return; }
    const v = await hopThoai('🔁 Đổi mật khẩu – ' + r.u, [
      { name: 'cu', label: 'Mật khẩu hiện tại', type: 'password' },
      { name: 'p', label: 'Mật khẩu mới (ít nhất 6 ký tự)', type: 'password' },
      { name: 'p2', label: 'Nhập lại mật khẩu mới', type: 'password' }], 'Đổi');
    if (!v) return;
    if (!(await kiemMK(r, v.cu))) { await sleep(800); say('✖ Mật khẩu hiện tại không đúng – chưa đổi.', '#c62828'); return; }
    if (v.p.length < 6) { say('✖ Mật khẩu mới dưới 6 ký tự – chưa đổi.', '#c62828'); return; }
    if (v.p !== v.p2) { say('✖ Hai lần nhập mật khẩu mới không khớp – chưa đổi.', '#c62828'); return; }
    await themTK(r.u, v.p, !!r.admin);
    say('✔ Đã đổi mật khẩu của ' + r.u + '.', '#2e7d32'); render();
  }

  const COT_LUOT = ['Khoá', 'Mã BN', 'Họ tên', 'Ngày sinh', 'Ngày', 'ICD', 'Số thuốc', 'Số XN lưu', 'Tổng số XN', 'Đánh dấu', 'Rút gọn'];
  const COT_CT = ['Khoá', 'Mã BN', 'Họ tên', 'Ngày sinh', 'Ngày', 'ICD', 'Loại', 'Tên', 'Hàm lượng / Kết quả', 'Số lượng', 'Số ngày', 'Hướng dẫn sử dụng', 'Đường dùng'];
  const COT_DX = ['Mã dòng', 'Khoá', 'Mã BN', 'Họ tên', 'Ngày sinh', 'Ngày lấy thuốc 12 tháng cuối', 'Ngày xoá'];
  const TEN_TRANG = { luot: 'Lượt khám', ct: 'Chi tiết', dx: 'Đã xoá', xoa: 'mục xoá' };
  const nhanNhom = (gid) => (NHOM.find((x) => x.id === gid) || {}).label;

  async function cauHinhSheet() {
    const c = docGS();
    if (c.url && c.quyen !== 'doc' && !laQT()) { say('🔒 Máy quản trị: cần 🔑 đăng nhập tài khoản quản trị để đổi kết nối Google Sheet.', '#c62828'); return; }
    if (running || dangTai) return;
    const v = await hopThoai('⚙ Kết nối Google Sheet', [
      { type: 'note', label: 'Dán link Web App của Apps Script 3.3 và MỘT trong hai mã:\n • MÃ GHI → máy quản trị (xuất, gửi, xoá dữ liệu)\n • MÃ ĐỌC → máy xem (chỉ xem; 📤 Xuất / 📥 Nhập Excel; ☰ Khác)\n⚠ Dữ liệu bệnh nhân – chỉ dùng khi bệnh viện cho phép; giữ kín cả hai mã.\nĐể trống link = ngắt kết nối.' },
      { name: 'url', label: 'Link Web App (https://script.google.com/macros/s/…/exec)', value: c.url },
      { name: 'secret', label: 'Mã ghi hoặc mã đọc', type: 'password', value: c.secret },
      { name: 'tenNS', label: 'Máy quản trị: gửi cả HỌ TÊN và NGÀY SINH (bỏ tick = chỉ gửi Mã BN – máy xem sẽ không thấy tên)', type: 'checkbox', value: c.tenNS },
      { name: 'tuGui', label: 'Máy quản trị: tự gửi sau mỗi lần xuất dữ liệu / ➕ lưu / 🗑 xoá', type: 'checkbox', value: c.tuGui },
      { name: 'het', label: 'Máy quản trị: gửi TOÀN BỘ dữ liệu trên máy sau khi kết nối (chỉ khi đổi sang file mới)', type: 'checkbox', value: false }], 'Kết nối');
    if (!v) return;
    const url = v.url.trim();
    if (!url) { writeJSON(GS_KEY, Object.assign({}, c, { url: '', quyen: '' })); GM_setValue(DB_KEY, ''); apQuyenNhom(); say('Đã ngắt kết nối Google Sheet.'); render(); return; }
    if (!/^https:\/\/script\.google(usercontent)?\.com\//.test(url)) { say('✖ Link phải bắt đầu bằng https://script.google.com/', '#c62828'); return; }
    say('⚙ Đang kiểm tra mã với Google…');
    let r;
    try { r = await guiHTTP(url, JSON.stringify({ v: 31, act: 'quyen', ma: v.secret })); } catch (e) { say('✖ ' + (e && e.message || e), '#c62828'); return; }
    if (!r || !r.ok) { say('✖ ' + ((r && r.err) || 'Apps Script báo lỗi') + ' – chưa lưu kết nối.', '#c62828'); return; }
    if (r.quyen === 'doc' && c.quyen !== 'doc' && dsTK().users.length && !confirm('Mã này là MÃ ĐỌC → máy này sẽ thành MÁY XEM (không xuất / gửi / xoá được nữa). Tiếp tục?')) return;
    if (url !== c.url) GM_setValue(DB_KEY, '');
    writeJSON(GS_KEY, { url, secret: v.secret, tenNS: v.tenNS, tuGui: v.tuGui, quyen: r.quyen });
    apQuyenNhom();
    if (sel.nhom && !NHOM.some((g) => g.id === sel.nhom)) sel = { nhom: null, bn: null, ngay: null, loai: null };
    say(r.quyen === 'doc' ? '✔ Đã kết nối – 👁 MÁY XEM (chỉ xem; 📤 Xuất / 📥 Nhập Excel; ☰ Khác).' : '✔ Đã kết nối – 🛡 MÁY QUẢN TRỊ' + (dsTK().users.length ? '' : ' – bấm 🔑 Tạo tài khoản quản trị') + '.', '#2e7d32');
    render(); await dongBo(true);
    if (r.quyen === 'ghi' && v.het && phien()) await guiSheet({ het: true });
  }

  function guiHTTP(url, body) {
    return new Promise((res, rej) => GM_xmlhttpRequest({
      method: 'POST', url, data: body, headers: { 'Content-Type': 'text/plain;charset=utf-8' }, timeout: 330000,
      onload: (r) => { try { res(JSON.parse(r.responseText)); } catch (_) { rej(new Error('Apps Script trả về không đúng (HTTP ' + r.status + ') – kiểm tra link / quyền "Bất kỳ ai" / đã triển khai Phiên bản mới')); } },
      onerror: () => rej(new Error('không kết nối được Google')),
      ontimeout: () => rej(new Error('Google không trả lời (5 phút)')),
    }));
  }

  let dangGui = false;
  async function guiSheet(opt, im) {
    while (dangGui) await sleep(300);
    dangGui = true;
    try { return await guiSheet1(opt, im); } finally { dangGui = false; }
  }
  async function guiSheet1(opt, im) {
    if (laMayXem()) return;
    if (!phien()) { if (!im) canDN(); return; }
    const c = docGS();
    if (!c.url) { if (!im) say('✖ Chưa kết nối Google Sheet – quản trị bấm ⚙ Google.', '#c62828'); return; }
    if (dangTai) { if (!im) say('⟳ Đang tải từ Google Sheet – đợi xong rồi bấm ☁ Gửi Sheet.', '#e65100'); return; }
    const goc = im ? status.textContent : '', mau = im ? status.style.color : '';
    const bao = (t, color) => { if (!im) return say(t, color); say(goc + '\n  ' + t, color === '#c62828' ? color : mau); };
    const chon = opt.cap ? new Set(opt.cap.map((x) => x.slice(0, x.lastIndexOf('|')))) : null;
    const v = (x) => (x == null ? '' : String(x));
    const idx = docIdx(), goi = [];
    if (!im) say('☁ Đang chuẩn bị dữ liệu…');
    if (!opt.chiCho) for (const g of NHOM) {
      for (const p of idx[g.id]) {
        if (chon && !chon.has(p.k)) continue;
        const bn = docBN(p.k); if (!bn) continue;
        if (chuanHoaBN(bn)) ghiBN(p.k, bn);
        const isos = ngayCuaNhom(bn, g.id).sort().filter((iso) => opt.het || bn.ngay[iso].gs !== chuKy(bn, bn.ngay[iso], g.id));
        if (!isos.length) continue;
        const khoa = await khoaSheet(p.k, bn);
        const pk = { g: g.id, k: p.k, isos, keys: [], luot: [], ct: [] };
        for (const iso of isos) {
          const d = bn.ngay[iso], ng = hienNgay(iso);
          const base = [khoa, bn.ma || '', c.tenNS ? bn.ten : '', c.tenNS ? bn.ns : '', ng, d.icd || ''];
          const thuoc = d.thuoc || [], xn = locXN(d.xn, g.id);
          pk.keys.push(khoa + '|' + ng);
          pk.luot.push(base.concat([String(thuoc.length), String(xn.length), String(soXNTong(d)), dauXN(d, g.id).map((x) => x.chu).join(', '), d.rutGon ? 'x' : '']));
          thuoc.forEach((t) => pk.ct.push(base.concat(['Thuốc', v(t.ten), v(t.ndhl), v(t.sl), v(t.songay), v(t.hdsd), v(t.dd)])));
          xn.forEach((x) => pk.ct.push(base.concat(['Xét nghiệm', v(x.ten), v(x.kq), '', '', '', ''])));
        }
        goi.push(pk);
      }
    }
    const cho = docCho();
    const coCho = NHOM.filter((g) => { const x = cho[g.id]; return x && (x.xoaBN.length || x.daXoa.length || x.boDaXoa.length); });
    if (!goi.length && !coCho.length) { if (!im) say('☁ Không có thay đổi nào cần gửi – Google Sheet đã khớp với máy này.', '#2e7d32'); return; }
    const phan = [];
    for (let i = 0; i < goi.length; i += BN_MOI_LAN_GUI) phan.push(goi.slice(i, i + BN_MOI_LAN_GUI));
    if (!phan.length) phan.push([]);
    const dung = readJSON(DUNG_KEY, {}) || {}, loi = {}; let luot = 0, dong = 0, xong = 0;
    try {
      for (let pi = 0; pi < phan.length; pi++) {
        const nhom = {}, kem = pi === 0 ? coCho : [];
        const lay = (gid) => { const lb = nhanNhom(gid); return nhom[lb] || (nhom[lb] = { keys: [], luot: [], ct: [], xoaBN: [], daXoa: [], boDaXoa: [] }); };
        phan[pi].forEach((pk) => { const n = lay(pk.g); n.keys.push(...pk.keys); n.luot.push(...pk.luot); n.ct.push(...pk.ct); });
        kem.forEach((g) => {
          const n = lay(g.id), x = cho[g.id];
          n.xoaBN = x.xoaBN.slice(); n.boDaXoa = x.boDaXoa.slice();
          n.daXoa = x.daXoa.map((r) => [r.id, r.khoa, r.ma, c.tenNS ? r.ten : '', c.tenNS ? r.ns : '', r.ngay, r.luc]);
        });
        bao('☁ Đang gửi lên Google Sheet' + (phan.length > 1 ? ' – phần ' + (pi + 1) + '/' + phan.length : '') + ' (' + phan[pi].length + ' bệnh nhân' + (kem.length ? ' + việc xoá đang chờ' : '') + ')…');
        const r = await guiHTTP(c.url, JSON.stringify({ v: 31, act: 'ghi', ma: c.secret, nguoi: nguoi(), cotLuot: COT_LUOT, cotCT: COT_CT, cotDX: COT_DX, nhom }));
        if (!r || !r.ok) throw new Error((r && r.err) || 'Apps Script báo lỗi');
        const ket = r.ket || {};
        phan[pi].forEach((pk) => {
          const kq = ket[nhanNhom(pk.g)]; if (!kq || !kq.ok) return;
          const bn = docBN(pk.k); if (!bn) return;
          pk.isos.forEach((iso) => { const d = bn.ngay[iso]; if (d) d.gs = chuKy(bn, d, pk.g); });
          ghiBN(pk.k, bn);
        });
        kem.forEach((g) => { const kq = ket[g.label]; if (kq && kq.ok) { const cc = docCho(); delete cc[g.id]; writeJSON(CHO_KEY, cc); } });
        Object.keys(ket).forEach((lb) => { const kq = ket[lb]; if (kq.ok) { luot += kq.luot || 0; dong += kq.n || 0; } else loi[lb] = kq.err; if (typeof kq.dung === 'number') dung[lb] = kq.dung; });
        writeJSON(DUNG_KEY, dung); xong++;
      }
      const ds = Object.keys(loi);
      const day = NHOM.filter((g) => dung[g.label] >= CANH_BAO_PT).map((g) => g.label + ' ' + dung[g.label] + '%');
      bao((ds.length ? '⚠ ' : '☁ ') + (goi.length || !coCho.length ? 'Đã gửi ' + luot + ' lượt khám · ' + dong + ' dòng chi tiết' + (coCho.length ? ' + việc xoá' : '') : 'Đã gửi việc xoá') + ' lên Google Sheet' + (opt.het ? ' (toàn bộ)' : '') + (ds.length ? '\n  ✖ KHÔNG GHI ĐƯỢC: ' + ds.map((lb) => lb + ' – ' + loi[lb]).join(' · ') : '') + (day.length ? '\n  ⚠ Google Sheet đã dùng ' + day.join(', ') + ' giới hạn – nên chuyển nhóm đó sang file mới (xem hướng dẫn).' : ''), ds.length || day.length ? '#c62828' : '#2e7d32');
    } catch (e) {
      bao('✖ Gửi Google Sheet lỗi' + (phan.length > 1 ? ' ở phần ' + (xong + 1) + '/' + phan.length + ' (đã gửi xong ' + xong + ' phần)' : '') + ': ' + (e && e.message || e) + '. Dữ liệu trên máy vẫn còn – bấm ☁ Gửi Sheet để gửi lại.', '#c62828');
    }
    render();
  }
  const guiSheetNeuBat = async (opt) => { const c = docGS(); if (laGhi() && c.tuGui) await guiSheet(opt, true); };
  const guiChoNeuBat = async () => { const c = docGS(); if (laGhi() && c.tuGui && phien()) await guiSheet({ chiCho: true }, true); };

  const cotIdx = (hdr) => { const o = {}; (hdr || []).forEach((t, i) => { t = String(t).trim(); if (t && !(t in o)) o[t] = i; }); return o; };
  async function bangBam() {
    const idx = docIdx(), ks = new Set(), map = {};
    NHOM.forEach((g) => idx[g.id].forEach((p) => ks.add(p.k)));
    for (const k of ks) if (!k.startsWith('MA:') && !k.startsWith('H:')) map['#' + (await bam(k)).slice(0, 12)] = k;
    return map;
  }

  async function dongBo(tay) {
    const c = docGS();
    if (!c.url || !c.secret || dangTai || running) return;
    if (GM_getValue(CHO_SHEET_MOI_KEY, '')) {
      if (!tay) return;
      if (!confirm('Máy này vừa 🧹 xoá toàn bộ dữ liệu.\n\nGoogle Sheet đã được LÀM MỚI chưa (5 file mới, Apps Script đã triển khai Phiên bản mới)?\n\nNếu CHƯA, ⟳ sẽ tải lại toàn bộ dữ liệu CŨ về máy.\n\nOK = Sheet đã làm mới, tải bình thường · Huỷ = chưa tải')) { say('⟳ Chưa tải – chờ Google Sheet được làm mới.', '#e65100'); return; }
      GM_setValue(CHO_SHEET_MOI_KEY, '');
    }
    dangTai = true; render();
    try {
      if (!c.quyen) {
        const q = await guiHTTP(c.url, JSON.stringify({ v: 31, act: 'quyen', ma: c.secret }));
        if (!q || !q.ok) throw new Error((q && q.err) || 'Apps Script báo lỗi');
        c.quyen = q.quyen; writeJSON(GS_KEY, c); apQuyenNhom();
        if (sel.nhom && !NHOM.some((g) => g.id === sel.nhom)) sel = { nhom: null, bn: null, ngay: null, loai: null };
      }
      const st = readJSON(DB_KEY, null) || {};
      st.seq = st.seq || {}; st.tep = st.tep || {};
      const map = await bangBam(), tong = { luot: 0, xoa: 0, dx: 0 }, loiNhom = [];
      for (const g of NHOM) {
        try {
          let truoc = typeof st.seq[g.id] === 'number' ? st.seq[g.id] : -1, data = {}, den = null;
          for (let lanTai = 0; lanTai < 2; lanTai++) {
            data = {}; den = null;
            for (const trang of ['luot', 'ct', 'dx', 'xoa']) {
              const rows = []; let sau = truoc, hdr = [], lan = 0;
              for (;;) {
                lan++;
                say('⟳ Đang tải từ Google Sheet – ' + g.label + ' · ' + TEN_TRANG[trang] + (lan > 1 ? ' (' + rows.length + ' dòng…)' : '') + (truoc < 0 ? ' · lần đầu tải toàn bộ, có thể mất vài phút' : ''));
                const r = await guiHTTP(c.url, JSON.stringify({ v: 31, act: 'doc', ma: c.secret, nhom: g.label, trang, sau, den, max: TRANG_DOC }));
                if (!r || !r.ok) throw new Error(g.label + ': ' + ((r && r.err) || 'Apps Script báo lỗi'));
                if (den == null) den = r.den;
                if (truoc >= 0 && r.tep && st.tep[g.id] && st.tep[g.id] !== r.tep) den = -2;
                if (r.tep) st.tep[g.id] = r.tep;
                if (truoc > den) break;
                if (r.hdr && r.hdr.length) hdr = r.hdr;
                rows.push(...(r.rows || []));
                if (!r.con || r.cuoi <= sau) break;
                sau = r.cuoi;
              }
              if (truoc > den) break;
              data[trang] = { hdr, rows };
            }
            if (truoc > den) { log(g.label + ': file Sheet mới → tải lại từ đầu'); truoc = -1; continue; }
            break;
          }
          const kq = apDung(g, data, map);
          tong.luot += kq.luot; tong.xoa += kq.xoa; tong.dx += kq.dx;
          st.seq[g.id] = den; writeJSON(DB_KEY, st);
        } catch (e) {
          const m = String(e && e.message || e);
          if (/kết nối|trả lời|không đúng/.test(m)) throw e;
          loiNhom.push(m); log('⚠ ' + m);
        }
      }
      st.luc = Date.now(); writeJSON(DB_KEY, st);
      if (!loiNhom.length) GM_setValue(TAI_NGAY_KEY, homNay());
      const doi = tong.luot || tong.xoa || tong.dx;
      say('⟳ Đã cập nhật từ Google Sheet lúc ' + new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) + (doi ? ' – ' + tong.luot + ' lượt khám mới / thay đổi' + (tong.xoa ? ' · ' + tong.xoa + ' mục bị xoá' : '') + (tong.dx ? ' · ' + tong.dx + ' thay đổi ở Danh sách đã xoá' : '') : ' – không có thay đổi') + '.' + (loiNhom.length ? '\n  ⚠ Không tải được: ' + loiNhom.join(' · ') + ' (kiểm tra Apps Script đã có file cho nhóm này chưa)' : ''), loiNhom.length ? '#e65100' : '#2e7d32');
    } catch (e) { say('✖ Không tải được từ Google Sheet: ' + (e && e.message || e) + '. Panel vẫn dùng dữ liệu đang có trên máy – bấm ⟳ để thử lại.', '#c62828'); }
    finally { dangTai = false; render(); setTimeout(() => tuGopTheoMoc().catch((e) => log('tự gộp lỗi: ' + (e && e.message || e))), 300); }
  }

  function apDung(g, data, map) {
    const quanTri = !laMayXem();
    const cho = docCho()[g.id] || { xoaBN: [], daXoa: [], boDaXoa: [] };
    const choXoa = new Set(cho.xoaBN), choBo = new Set(cho.boDaXoa);
    const idx = docIdx(), cache = {}, dx = docDX();
    let doiIdx = false, doiDX = false, soLuot = 0, soXoa = 0, soDX = 0;
    const lay = (k) => (k in cache ? cache[k] : (cache[k] = docBN(k)));
    const lk = (ks) => (ks.startsWith('#') ? map[ks] || 'H:' + ks : 'MA:' + ks.toUpperCase());
    const o = (r, c, ten) => (c[ten] != null && r[c[ten]] != null ? String(r[c[ten]]).trim() : '');
    const cX = cotIdx(data.xoa.hdr);
    data.xoa.rows.forEach((r) => {
      const loai = o(r, cX, 'Loại'), gt = o(r, cX, 'Giá trị'); if (!gt) return;
      if (loai === 'bn') {
        const k = lk(gt), bn = lay(k);
        if (bn) ngayCuaNhom(bn, g.id).forEach((iso) => { delete bn.ngay[iso]; soXoa++; });
        if (idx[g.id].some((p) => p.k === k)) { idx[g.id] = idx[g.id].filter((p) => p.k !== k); doiIdx = true; }
      } else if (loai === 'ngay') {
        const i = gt.lastIndexOf('|'), k = lk(gt.slice(0, i)), iso = isoNhap(gt.slice(i + 1)), bn = lay(k);
        if (bn && bn.ngay[iso] && nhomNgay(bn, bn.ngay[iso]) === g.id) { delete bn.ngay[iso]; soXoa++; }
      } else if (loai === 'dx') {
        const n0 = (dx[g.id] || []).length;
        dx[g.id] = (dx[g.id] || []).filter((x) => x.id !== gt);
        if (dx[g.id].length !== n0) { doiDX = true; soDX++; }
      }
    });
    const cL = cotIdx(data.luot.hdr), cC = cotIdx(data.ct.hdr), ctTheo = {};
    data.ct.rows.forEach((r) => { const key = o(r, cC, 'Khoá') + '|' + o(r, cC, 'Ngày'); (ctTheo[key] = ctTheo[key] || []).push(r); });
    data.luot.rows.forEach((r) => {
      const ks = o(r, cL, 'Khoá'), ng = o(r, cL, 'Ngày'), iso = isoNhap(ng);
      if (!ks || !iso || choXoa.has(ks)) return;
      const k0 = lk(ks), k = theoGop(k0), ten = o(r, cL, 'Họ tên'), ns = o(r, cL, 'Ngày sinh'), ma = k === k0 ? o(r, cL, 'Mã BN') : '';
      let bn = lay(k);
      if (!bn) bn = cache[k] = { ma: ma || (k !== k0 ? (k.startsWith('MA:') ? k.slice(3) : '') : ks.startsWith('#') ? '' : ks), ten: ten || ks, ns: chuanNS(ns), bhyt: '', dc: '', nhom: g.id, ngay: {} };
      else { if (ten) bn.ten = ten; if (ns) bn.ns = chuanNS(ns); if (ma) bn.ma = ma; }
      const rg = /x/i.test(o(r, cL, 'Rút gọn')), thuoc = [], xn = [];
      (ctTheo[ks + '|' + ng] || []).forEach((x) => {
        const loai = boDau(o(x, cC, 'Loại')), tn = o(x, cC, 'Tên');
        if (loai === 'THUOC') thuoc.push(rg ? { ten: tn } : { ten: tn, ndhl: o(x, cC, 'Hàm lượng / Kết quả'), sl: o(x, cC, 'Số lượng'), songay: o(x, cC, 'Số ngày'), dd: o(x, cC, 'Đường dùng'), hdsd: o(x, cC, 'Hướng dẫn sử dụng') });
        else if (loai === 'XET NGHIEM') xn.push({ ten: tn, kq: o(x, cC, 'Hàm lượng / Kết quả') });
      });
      const cu = bn.ngay[iso], tongXN = o(r, cL, 'Tổng số XN');
      const d = { nhom: g.id, icd: o(r, cL, 'ICD'), thuoc, xn, soXN: tongXN !== '' && !isNaN(+tongXN) ? +tongXN : xn.filter(coKQ).length, quetLuc: (cu && cu.quetLuc) || 'tải từ Google Sheet', quetBoi: (cu && cu.quetBoi) || '', lanQuet: (cu && cu.lanQuet) || 1 };
      if (rg) d.rutGon = true;
      if (cu && cu.cdTen && cu.icd === d.icd) d.cdTen = cu.cdTen;
      const s = chuKy(bn, d, g.id);
      if (cu && nhomNgay(bn, cu) === g.id && chuKy(bn, cu, g.id) === s) { if (cu.gs !== s) cu.gs = s; }
      else if (quanTri && cu && cu.gs !== chuKy(bn, cu, g.id)) { }
      else { d.gs = s; bn.ngay[iso] = d; soLuot++; }
      if (ganIdx(idx, g.id, k, bn)) doiIdx = true;
    });
    const cD = cotIdx(data.dx.hdr);
    data.dx.rows.forEach((r) => {
      const id = o(r, cD, 'Mã dòng'); if (!id || choBo.has(id)) return;
      const ds = dx[g.id] = dx[g.id] || [];
      const row = { id, khoa: o(r, cD, 'Khoá'), ma: o(r, cD, 'Mã BN'), ten: o(r, cD, 'Họ tên'), ns: o(r, cD, 'Ngày sinh'), ngay: o(r, cD, 'Ngày lấy thuốc 12 tháng cuối'), luc: o(r, cD, 'Ngày xoá') };
      const i = ds.findIndex((x) => x.id === id);
      if (i >= 0) ds[i] = row; else ds.unshift(row);
      doiDX = true; soDX++;
    });
    Object.keys(cache).forEach((k) => {
      const bn = cache[k]; if (!bn) return;
      chuanHoaBN(bn);
      if (Object.keys(bn.ngay).length) ghiBN(k, bn);
      else { xoaKhoa(k); NHOM.forEach((n) => { if (idx[n.id].some((p) => p.k === k)) { idx[n.id] = idx[n.id].filter((p) => p.k !== k); doiIdx = true; } }); }
    });
    if (doiIdx) ghiIdx(idx);
    if (doiDX) writeJSON(DX_KEY, dx);
    if (sel.bn && !docBN(sel.bn)) sel = { nhom: sel.nhom, bn: null, ngay: null, loai: null };
    return { luot: soLuot, xoa: soXoa, dx: soDX };
  }

  const anhChon = () => { const r = docNhanBN(); return r.ten ? [r.ma, r.ten, r.ns, r.bhyt, r.dc].join('|') : ''; };
  let anhCu = '', anhCho = '', dangTim = false, truocPopup = false;

  const coPopupHIS = () => {
    for (const d of allDocs()) {
      for (const el of d.querySelectorAll('.modal.in, .modal.show, .ui-dialog')) {
        if (el.closest && (el.closest('#hisadQlbaBar') || el.closest('[data-hisad-qlba-modal="1"]'))) continue;
        if (vis(el)) return true;
      }
    }
    return false;
  };

  const moTomTat = () => {
    if (ui.m === 'gon' && !running) { ui.m = 'tt'; ui.mMo = 'tt'; ui.c = false; saveUI(); apCheDo(); }
  };

  function capNhatVang() {
    try { render(); } catch (e) { log('vẽ bảng QLBA lỗi: ' + (e && e.message || e)); }
    try { veTomTat(); } catch (e) { log('vẽ tóm tắt lỗi: ' + (e && e.message || e)); }
  }
  async function timBNHIS() {
    const r = docNhanBN(), idx = docIdx();
    const coKhoa = (k) => NHOM.filter((g) => idx[g.id].some((p) => p.k === k)).map((g) => g.id);
    const goc = boDau(r.ten) + '|' + chuanNS(r.ns);
    const ds = [].concat(...NHOM.map((g) => idx[g.id]));
    const kMa = r.ma ? theoGop('MA:' + String(r.ma).trim().toUpperCase()) : '';
    let cung = kMa && coKhoa(kMa).length ? [kMa] : [...new Set(ds.filter((p) => boDau(p.ten) + '|' + chuanNS(p.ns) === goc).map((p) => p.k))];
    if (cung.length > 1) {
      const cc = await docCCCD(dongDangChon(), r.ten);
      if (cc) { const dung = cung.filter((k) => ds.some((p) => p.k === k && chuanCCCD(p.cccd) === cc)); if (dung.length === 1) cung = dung; }
    }
    if (cung.length > 1) {
      const nIcd = nhomTuChanDoan(r.chanDoan);
      const nhomCo = NHOM.filter((g) => idx[g.id].some((p) => cung.includes(p.k))).map((g) => g.id);
      const nhom = nhomCo.includes(nIcd) ? nIcd : nhomCo.includes(sel.nhom) ? sel.nhom : nhomCo[0];
      sel = { nhom, bn: null, ngay: null, loai: null }; tim = r.ten; xemKhac = null; moRong = false; hetCap2 = false;
      ttBN = { canhBao: '⚠ ' + r.ten + (r.ns ? ' · ' + r.ns : '') + ': có ' + cung.length + ' người cùng tên + ngày sinh – chưa phân biệt được (thiếu CCCD). Đề nghị TRA TRỰC TIẾP trên HIS.' };
      moTomTat(); capNhatVang();
      say('⚠ ' + r.ten + (r.ns ? ' (' + r.ns + ')' : '') + ': có ' + cung.length + ' người cùng tên + ngày sinh trong dữ liệu – không tự chọn. Đề nghị TRA THÔNG TIN TRỰC TIẾP trên HIS rồi bấm chọn đúng người.', '#c62828');
      return;
    }
    const k = cung[0] || null, bn = k ? docBN(k) : null;
    if (!bn) {
      ttBN = { chuaCo: '🔎 ' + r.ten + (r.ns ? ' · ' + r.ns : '') + ' – chưa có trong dữ liệu QLBA (nhóm COPD / Hen PQ / Tuyến giáp / THA / ĐTĐ / Tim mạch). Lấy dữ liệu: ▦ Đầy đủ → 🩺 Xuất Dữ Liệu Bệnh Nhân.' };
      moTomTat(); capNhatVang();
      say('🔎 ' + r.ten + (r.ns ? ' (' + r.ns + ')' : '') + ' – chưa có trong dữ liệu.', '#e65100');
      return;
    }
    const nhoms = coKhoa(k).filter((n) => ngayCuaNhom(bn, n).length);
    if (!nhoms.length) {
      ttBN = { chuaCo: '🔎 ' + r.ten + ' – chưa có lần lấy thuốc nào.' };
      moTomTat(); capNhatVang();
      say('🔎 ' + r.ten + ' – chưa có lần lấy thuốc nào.', '#e65100');
      return;
    }
    const moiNhat = (n) => ngayCuaNhom(bn, n).sort().slice(-1)[0];
    const nIcd = nhomTuChanDoan(r.chanDoan);
    const nhom = nhoms.includes(nIcd) ? nIcd : nhoms.includes(sel.nhom) ? sel.nhom : nhoms.sort((a, b) => moiNhat(b).localeCompare(moiNhat(a)))[0];
    sel = { nhom, bn: k, ngay: moiNhat(nhom), loai: null }; tim = ''; xemKhac = null; moRong = false; hetCap2 = false; ttBN = { k };
    moTomTat(); capNhatVang();
    colsBox.querySelectorAll('[data-on="1"]').forEach((e) => { try { e.scrollIntoView({ block: 'nearest' }); } catch (_) {} });
    const khac = nhoms.filter((n) => n !== nhom).map(nhanNhom);
    say('🔎 Đã tìm thấy ' + bn.ten + ' · ' + nhanNhom(nhom) + ' · lần gần nhất ' + hienNgay(sel.ngay) + (khac.length ? ' · còn có ở: ' + khac.join(', ') : ''), '#2e7d32');
  }

  setInterval(async () => {
    const coPopup = coPopupHIS();
    if (coPopup && !truocPopup && !running && ui.m === 'du') {
      datCheDo('tt');
    }
    truocPopup = coPopup;

    const a = anhChon();
    if (running || dangTai) { anhCu = anhCho = a; return; }
    if (!a || a === anhCu || dangTim) return;
    if (a !== anhCho) { anhCho = a; return; }
    anhCu = a; dangTim = true;
    try { await timBNHIS(); } catch (e) { log('tự tìm bệnh nhân lỗi: ' + (e && e.message || e)); }
    finally { dangTim = false; }
  }, 700);

  let bnHen = 0;
  HAD.on('bnClear', () => { bnHen++; ttBN = null; sel = { nhom: sel.nhom, bn: null, ngay: null, loai: null }; try { veTomTat(); } catch (_) {} });
  HAD.on('bn', (x) => {
    const lan = ++bnHen, t0 = Date.now();
    ttBN = { chuaCo: '⏳ Đang tìm ' + ((x && (x.hoTen || x.maBN)) || 'bệnh nhân') + '…' };
    try { veTomTat(); } catch (_) {}
    const thu = async () => {
      if (lan !== bnHen) return;
      const r = docNhanBN();
      const khop = r.ten && (!x || !x.hoTen || boDau(r.ten) === boDau(x.hoTen));
      if ((!khop || dangTim || running || dangTai) && Date.now() - t0 < 8000) { setTimeout(thu, 300); return; }
      if (running || dangTai || dangTim) { ttBN = null; try { veTomTat(); } catch (_) {} return; }
      if (!r.ten) { ttBN = { chuaCo: '🔎 Chưa đọc được tên BN trên HIS (#lblMSG_TENBENHNHAN) – bấm lại tên BN.' }; try { veTomTat(); } catch (_) {} return; }
      anhCu = anhCho = anhChon(); dangTim = true;
      try { await timBNHIS(); } catch (e) { log('tự tìm bệnh nhân lỗi: ' + (e && e.message || e)); capNhatVang(); }
      finally { dangTim = false; }
    };
    setTimeout(thu, 250);
  });

  document.body.appendChild(bar);
  {
    const yHost = HAD.host('yellow');
    if (yHost) {
      const SHOW_KEY = 'hisad.qlba.show.v1';
      const nutDu = h('button', { type: 'button', class: 'hisad-btn hisad-btn-sm hisad-btn-light', title: 'Hiện / ẩn bảng Quản Lý Bệnh Án đầy đủ (quét, Excel, Google Sheet, ký số…)' }, '▦ Đầy đủ');
      const apHien = (v) => {
        bar.style.display = v ? '' : 'none';
        bar.style.zIndex = '2147482650';
        nutDu.textContent = v ? '▣ Ẩn bảng đầy đủ' : '▦ Đầy đủ';
        if (v && ui.m === 'gon') datCheDo('du');
      };
      nutDu.addEventListener('click', () => { const v = bar.style.display === 'none'; GM_setValue(SHOW_KEY, v); apHien(v); });
      HAD.on('thuGon', () => { if (bar.style.display !== 'none') { GM_setValue(SHOW_KEY, false); apHien(false); } });
      yHost.append(
        h('div', { class: 'hisad-box-h' }, h('span', {}, '📋 Quản Lý Bệnh Án – tóm tắt ', ttHen), nutDu),
        h('div', { class: 'hisad-box-b' }, tomTat));
      apHien(!!GM_getValue(SHOW_KEY, false));
    }
  }
  apQuyenNhom();
  setTimeout(() => xuLyHangDoi(true), 8000);
  setInterval(() => { if (!running) xuLyHangDoi(true); }, 300000);
  if (sel.nhom && !NHOM.some((g) => g.id === sel.nhom)) sel = { nhom: null, bn: null, ngay: null, loai: null };
  render();

  if (!docGS().url) setTimeout(() => tuGopTheoMoc().catch((e) => log('tự gộp lỗi: ' + (e && e.message || e))), 1500);
  if (docGS().url && GM_getValue(CHO_SHEET_MOI_KEY, '')) {
    say('🧹 Máy này vừa xoá toàn bộ dữ liệu – không tự tải từ Google Sheet. Khi Sheet đã làm mới, bấm ⟳ (sẽ hỏi xác nhận 1 lần).', '#e65100');
  } else if (docGS().url) {
    if (GM_getValue(TAI_NGAY_KEY, '') !== homNay()) setTimeout(() => dongBo(), 1500);
    else {
      setTimeout(() => tuGopTheoMoc().catch((e) => log('tự gộp lỗi: ' + (e && e.message || e))), 1500);
      const luc = (readJSON(DB_KEY, null) || {}).luc;
      say('✔ Hôm nay đã tải từ Google Sheet' + (luc ? ' lúc ' + new Date(luc).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : '') + ' – không tự tải lại. Cần dữ liệu mới nhất → bấm ⟳.', '#2e7d32');
    }
  }
})();
  } catch (e) { console.error('[KHOA KHÁM BỆNH LẠNG GIANG] MODULE D – QUẢN LÝ BỆNH ÁN lỗi:', e); }

  try {
(function () {
  'use strict';
  const HDR = HAD.host('brown');
  if (!HDR) return;
  const PANEL_NAME = 'KHOA KHÁM BỆNH LẠNG GIANG · CLS hôm nay';
  const SCRIPT_VERSION = '0.1.4';
  const LOAI_MAC_DINH = '1,2,3';
  const LOAI_TEN = { 1: 'Xét nghiệm', 2: 'CĐHA - TDCN', 3: 'PTTT' };
  const LOAI_MBP = { 'PHIEU XN': 'Xét nghiệm', 'PHIEU CDHA': 'CĐHA - TDCN', 'PHIEU PTTT': 'PTTT' };
  const HIS = {
    luoiBN: 'grdDSBenhNhan',
    maBN: '#lblMSG_MABENHAN',
    tenBN: '#lblMSG_TENBENHNHAN',
    nsBN: '#lblMSG_NGAYSINH',
    xn: {
      tab: ['#tabXetNghiemTab'],
      tabText: ['xét nghiệm'],
      list: 'tabXetNghiemgrdXetNghiem',
      listTab: '#tabXetNghiemtab1',
      detailTab: '#tabXetNghiemtab2',
      detail: 'tabXetNghiemgrdXetNghiemChiTiet',
    },
  };
  const API_DOC = ['NT.024.DSPHIEUCLS', 'NT.024.2'];
  const F = {
    ten: ['TENDICHVU', 'TENXETNGHIEM'],
    kq: ['GIATRI_KETQUA', 'KETQUA', 'KETLUAN', 'KET_LUAN'],
    dv: ['DONVI', 'DONVITINH', 'DVT'],
    csbt: ['TRISOBINHTHUONG', 'CHISOBINHTHUONG'],
    cd: ['TENCHIDINH'],
    soPhieu: ['SOPHIEU', 'MAPHIEU'],
    nguoi: ['NGUOITRAKETQUA', 'BACSITHUCHIEN'],
    traLuc: ['THOIGIANTRAKETQUA', 'THOIGIANTRAKETQUA1'],
  };
  const readJSON = (k, def) => { try { const v = GM_getValue(k, ''); return v ? JSON.parse(v) : def; } catch (e) { return def; } };
  const writeJSON = (k, v) => GM_setValue(k, JSON.stringify(v));
  const h = (tag, attrs = {}, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'style') e.style.cssText = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v);
    }
    kids.flat().forEach((c) => { if (c == null || c === false) return; e.append(c.nodeType ? c : document.createTextNode(String(c))); });
    return e;
  };
  const btn = (txt, fn, title, cls = 'btn-default') => h('button', { type: 'button', class: 'btn btn-sm ' + cls, style: 'margin:2px;cursor:pointer', title: title || '', onclick: fn }, txt);
  const log = (...a) => console.log('[' + PANEL_NAME + ']', ...a);
  const pad = (n) => String(n).padStart(2, '0');
  const homNay = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  const boDau = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').replace(/\s+/g, ' ').trim().toUpperCase();
  const sapNgay = (t) => { const m = String(t || '').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/); return m ? m[3] + pad(m[2]) + pad(m[1]) + pad(m[4] || 0) + (m[5] || '00') : ''; };
  const boHTML = (s) => String(s || '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/t[dh]>/gi, ' | ').replace(/<\/(tr|p|div|li|h\d)>/gi, '\n').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/[ \t]+/g, ' ').replace(/\n\s+/g, '\n').trim();
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  function allDocs(root = document, acc = []) {
    acc.push(root);
    root.querySelectorAll('iframe, frame').forEach((f) => { try { if (f.contentDocument) allDocs(f.contentDocument, acc); } catch (_) {} });
    return acc;
  }
  const qs = (s) => { for (const d of allDocs()) { const e = d.querySelector(s); if (e) return e; } return null; };
  const byId = (id) => qs('[id="' + id + '"]');
  const vis = (el) => {
    if (!el) return false;
    const s = el.ownerDocument.defaultView.getComputedStyle(el);
    return s.display !== 'none' && s.visibility !== 'hidden' && (el.offsetWidth > 0 || el.offsetHeight > 0 || el.getClientRects().length > 0);
  };
  function clickEl(el) {
    try { el.scrollIntoView({ block: 'nearest' }); } catch (_) {}
    const w = el.ownerDocument.defaultView;
    ['mousedown', 'mouseup', 'click'].forEach((t) => el.dispatchEvent(new w.MouseEvent(t, { bubbles: true, cancelable: true, view: w })));
  }
  const txt = (el) => (el ? String(el.value != null && !['LABEL', 'SPAN', 'DIV'].includes(el.tagName) ? el.value : el.textContent).replace(/\s+/g, ' ').trim() : '');
  function cell(tr, grid, colName) {
    let td = tr.querySelector('td[aria-describedby="' + grid + '_' + colName + '"]');
    if (!td) { const th = tr.ownerDocument.getElementById(grid + '_' + colName); if (th) td = tr.children[Array.from(th.parentElement.children).indexOf(th)]; }
    return td ? String(td.textContent).replace(/\s+/g, ' ').trim() : '';
  }
  const gridSnap = (id) => { const g = byId(id); return g ? g.querySelectorAll('tr.jqgrow').length + ':' + g.textContent.length + ':' + g.textContent.slice(0, 200) : '-'; };
  async function choYen(snap, ms = 6000, yen = 700) {
    let cu = snap(), t = Date.now(); const t0 = Date.now();
    while (Date.now() - t0 < ms) { await sleep(150); const m = snap(); if (m !== cu) { cu = m; t = Date.now(); } else if (Date.now() - t >= yen) return; }
  }
  const dongDangChon = () => { const g = byId(HIS.luoiBN); return g ? g.querySelector('tr.jqgrow[aria-selected="true"], tr.jqgrow.ui-state-highlight') : null; };
  const docDong = (tr) => {
    const c = (k) => cell(tr, HIS.luoiBN, k);
    return { kb: c('KHAMBENHID'), bn: c('BENHNHANID'), ten: c('TENBENHNHAN'), ma: c('MABENHNHAN') };
  };

  const UI_KEY = 'hisad.cls.ui.v1', CFG_KEY = 'hisad.cls.cfg.v1';
  const ui = Object.assign({ x: null, y: null, m: 'du' }, readJSON(UI_KEY, {}) || {});
  const saveUI = () => writeJSON(UI_KEY, ui);
  const docCfg = () => Object.assign({ loai: LOAI_MAC_DINH, tuTra: true }, readJSON(CFG_KEY, {}) || {});
  const dsLoai = () => [...new Set(String(docCfg().loai).split(/[,;\s]+/).map((s) => s.trim()).filter((s) => /^-?\d+$/.test(s)))];
  const UU_TIEN_MD = 'Glucose = GLUCOSE; Ure = URE; Creatinin = CREATININ; Acid uric = ACID URIC / AXIT URIC; Cholesterol = CHOLESTEROL; ' +
    'Triglycerid = TRIGLYCERID / TRIGLYCERIDE; HDL-C = HDL; LDL-C = LDL; AST (GOT) = AST / GOT / SGOT; ALT (GPT) = ALT / GPT / SGPT; ' +
    'GGT = GGT / GAMA GT / GAMMA GT; Bilirubin = BILIRUBIN; Protein = PROTEIN TOAN PHAN / PROTEIN; Albumin = ALBUMIN; ' +
    'Na+ = NA / NATRI; K+ = K / KALI; Cl- = CL / CLO / CLORUA; Calci = CALCI / CANXI / CALCIUM / CA TOAN PHAN / CA++ / CA ION; ' +
    'FT3 = FT3 / FREE T3 / T3 TU DO; FT4 = FT4 / FREE T4 / T4 TU DO; TSH = TSH';
  const uuTienDs = () => String(docCfg().uuTien || UU_TIEN_MD).split(';').map((x) => {
    const [ten, ks] = x.split('=');
    return { ten: String(ten || '').trim(), ks: String(ks == null ? ten : ks).split('/').map((k) => boDau(k)).filter(Boolean) };
  }).filter((x) => x.ten && x.ks.length);
  const tenSach = (t) => boDau(t).replace(/^(DINH LUONG|DO HOAT DO|DO|XET NGHIEM)\s+/, '').trim();
  function viTriUuTien(d, ds) {
    const all = boDau((d.ten || '') + ' ' + (d.cd || '') + ' ' + ((d.p && d.p.tenLoai) || ''));
    if (/NIEU|NUOC TIEU/.test(all)) return -1;
    const n = tenSach(d.ten);
    let best = -1, bestLen = 0;
    ds.forEach((o, i) => o.ks.forEach((k) => {
      if (k.length > bestLen && n.startsWith(k) && !/[A-Z0-9]/.test(n.charAt(k.length))) { best = i; bestLen = k.length; }
    }));
    return best;
  }

  const UW = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;
  const maPhien = () => {
    for (const f of [() => UW.RestInfo && UW.RestInfo.uuid, () => UW.ajaxSvc && UW.ajaxSvc.uuid, () => UW.jsonrpc && UW.jsonrpc.AjaxJson && UW.jsonrpc.AjaxJson.uuid]) {
      try { const v = f(); if (v) return String(v); } catch (_) {}
    }
    throw new Error('không thấy mã phiên đăng nhập HIS (RestInfo.uuid)');
  };
  const diaChiAPI = () => {
    let u = '';
    try { u = UW.jsonrpc && UW.jsonrpc.AjaxJson && UW.jsonrpc.AjaxJson.serviceURL; } catch (_) {}
    try { return new URL(u || '/vnpthis/RestService', location.href).href.split('?')[0]; } catch (_) { return location.origin + '/vnpthis/RestService'; }
  };
  async function goiAPI(url) {
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), 20000);
    try {
      const r = await fetch(url, { method: 'GET', credentials: 'same-origin', signal: ac.signal });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return JSON.parse(await r.text());
    } catch (e) { throw new Error(e && e.name === 'AbortError' ? 'HIS không trả lời (20 giây)' : (e && e.message || String(e))); }
    finally { clearTimeout(t); }
  }
  async function goiDS(ten, opts, sidx) {
    if (!API_DOC.includes(ten)) throw new Error('lệnh ' + ten + ' không nằm trong danh sách được phép');
    const out = [];
    for (let trang = 1; trang <= 50; trang++) {
      const pd = JSON.stringify({ func: 'ajaxExecuteQueryPaging', uuid: maPhien(), params: [ten], options: opts.map((v, i) => ({ name: '[' + i + ']', value: v })) });
      const kq = await goiAPI(diaChiAPI() + '?postData=' + encodeURIComponent(pd) + '&_search=false&nd=' + Date.now() + '&rows=500&page=' + trang + '&sidx=' + encodeURIComponent(sidx || '') + '&sord=asc');
      if (!kq || !Array.isArray(kq.rows)) throw new Error(ten + ': ' + ((kq && (kq.error_msg || kq.msg)) || 'kết quả không đúng dạng'));
      out.push(...kq.rows);
      if (!(Number(kq.total) > trang)) break;
    }
    return out;
  }
  const oAPI = (x, k) => (x && x[k] != null ? String(x[k]).replace(/\s+/g, ' ').trim() : '');
  const lay = (x, ks) => { for (const k of ks) { const v = oAPI(x, k); if (v) return v; } return ''; };
  const layKQ = (x) => { for (const k of F.kq) { if (x && x[k] != null && String(x[k]).trim()) return boHTML(x[k]); } return ''; };
  const tenLoaiCua = (x, l) => (LOAI_MBP[boDau(oAPI(x, 'LOAIPHIEUMBP'))] || oAPI(x, 'LOAIPHIEUMBP') || LOAI_TEN[l] || 'CLS loại ' + l);
  const so = (v) => { const m = String(v == null ? '' : v).replace(',', '.').match(/^\s*[<>≤≥]?\s*(-?\d+(?:\.\d+)?)\s*$/); return m ? parseFloat(m[1]) : NaN; };
  const sachCSBT = (s, dv) => { s = String(s || '').trim(); return !s || /^0(\.0+)?\s*-\s*0(\.0+)?/.test(s) || boDau(s) === boDau(dv) ? '' : s; };
  function dongCT(x) {
    const kq = layKQ(x), dv = lay(x, F.dv);
    const tv = x && x.KETQUACLS ? boHTML(x.KETQUACLS) : '';
    const lo = parseFloat(oAPI(x, 'GIATRINHONHAT')), hi = parseFloat(oAPI(x, 'GIATRILONNHAT')), v = so(kq);
    let co = '';
    if (isFinite(lo) && isFinite(hi) && hi > lo && isFinite(v)) co = v < lo ? '▼' : v > hi ? '▲' : '';
    const dicom = oAPI(x, 'LINK_DICOM');
    return {
      ten: lay(x, F.ten), kq, dv, csbt: sachCSBT(lay(x, F.csbt), dv), cd: lay(x, F.cd), co,
      ttkq: oAPI(x, 'TRANGTHAIKETQUA'), traLuc: lay(x, F.traLuc), nguoi: lay(x, F.nguoi),
      toanVan: tv && boDau(tv) !== boDau(kq) ? tv : '',
      kl: lay(x, ['KETLUAN', 'KET_LUAN']),
      dicom: /^https?:\/\//i.test(dicom) ? dicom : '',
    };
  }
  const CHUA_TT = /(^|[^A-Z])(CHUA|DANG|CHO|HUY)([^A-Z]|$)/;
  const coGiaTri = (v) => {
    const t = boDau(String(v == null ? '' : v).replace(/<[^>]*>/g, ' ').replace(/&nbsp;/gi, ' ')).trim();
    if (!t || /^[-–_.…\s\/]*$/.test(t)) return false;
    return !/^(CHUA CO( KET QUA)?|CHUA TRA( KET QUA)?|CHO( KET QUA)?|DANG (THUC HIEN|XU LY|CHO)|N\/?A)$/.test(t);
  };
  const ttXong = (s) => { const t = boDau(s); return !!t && !CHUA_TT.test(t) && /DA TRA|CO KET QUA|HOAN THANH/.test(t); };
  const daTraKQ = (d) => { const tt = boDau(d.ttkq); if (tt && CHUA_TT.test(tt)) return false; return coGiaTri(d.kq) || ttXong(d.ttkq); };

  async function traAPI(ids, laMoi) {
    const loais = dsLoai(), phieu = new Map(), loi = [];
    for (const l of loais) {
      try {
        const rows = await goiDS('NT.024.DSPHIEUCLS', [ids.kb, ids.bn, l, -1], 'KHOADIEUTRI asc, ');
        rows.forEach((x) => { const id = oAPI(x, 'MAUBENHPHAMID'); if (id && !phieu.has(id)) phieu.set(id, { x, loai: l }); });
      } catch (e) { loi.push('loại ' + l + ': ' + (e && e.message || e)); }
      if (!laMoi()) return null;
    }
    if (!phieu.size && loi.length === loais.length) throw new Error(loi.join(' · '));
    const out = [];
    for (const [id, p] of phieu) {
      if (!laMoi()) return null;
      const ct = await goiDS('NT.024.2', [id], 'TENCHIDINH asc, ');
      const ngay = oAPI(p.x, 'NGAYMAUBENHPHAM');
      out.push({
        id, loai: p.loai,
        tenLoai: tenLoaiCua(p.x, p.loai),
        ngay, sap: sapNgay(ngay),
        soPhieu: lay(p.x, F.soPhieu),
        phong: oAPI(p.x, 'PHONGCHIDINH'),
        trangThai: oAPI(p.x, 'TRANGTHAI_PHIEU'),
        dong: ct.map(dongCT).filter((d) => d.ten),
      });
    }
    return { phieu: out, loi };
  }

  function boDGNieu(dong) {
    const nieu = (s) => /NIEU|NUOC TIEU/.test(boDau(s));
    const con = (t) => /^(DINH LUONG\s+)?(NA|NATRI|K|KALI|CL|CLO|CLORUA)\b/.test(boDau(t));
    let chaNieu = false;
    return dong.filter((x) => {
      const cd = String(x.cd || '').trim();
      if (con(x.ten)) return !(cd ? nieu(cd) : chaNieu);
      chaNieu = /DIEN GIAI/.test(boDau(x.ten)) && nieu(x.ten);
      return true;
    });
  }

  function xepCha(dong) {
    const bc = (x) => boDau(x.cd), bt = (x) => boDau(x.ten);
    const coCon = new Set(dong.filter((x) => x.cd && bt(x) !== bc(x)).map(bc));
    const coCha = new Set(dong.filter((x) => x.cd && bt(x) === bc(x)).map(bc));
    const thuTu = [], nhom = {};
    dong.forEach((x) => { const k = x.cd ? bc(x) : '§' + thuTu.length; if (!nhom[k]) { nhom[k] = []; thuTu.push(k); } nhom[k].push(x); });
    const out = [];
    thuTu.forEach((k) => {
      const ds = nhom[k];
      const cha = ds.filter((x) => x.cd && bt(x) === bc(x) && coCon.has(bc(x)));
      const con = ds.filter((x) => !cha.includes(x));
      cha.forEach((x) => out.push(Object.assign({}, x, { laCha: true })));
      con.forEach((x) => out.push(Object.assign({}, x, { laCon: !!x.cd && coCha.has(bc(x)) && bt(x) !== bc(x) })));
    });
    return out;
  }
  const rutTen = (t) => { const r = String(t || '').replace(/^\s*định\s+lượng\s+/i, '').replace(/\[[^\]]*\]/g, '').replace(/\([^)]*\)/g, '').replace(/\s+/g, ' ').trim(); return r || String(t || ''); };
  const ymd = () => { const d = new Date(); return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()); };
  let kq = null, dangTra = false, luot = 0, daTra = '', choKey = '';
  const nTra = h('button', { type: 'button', class: 'hisad-btn hisad-btn-sm hisad-btn-light', title: 'Tra lại CLS của BN đang chọn' }, '⟳');
  const nCfg = h('button', { type: 'button', class: 'hisad-btn hisad-btn-sm hisad-btn-light', title: 'Loại phiếu CLS cần tra (1 = XN, 2 = CĐHA, 3 = PTTT) và danh sách ⭐ nhóm luôn hiện trên đầu' }, '⚙');
  const tieuDe = h('span', {}, '🧪 CLS hôm nay');
  const than = h('div', { class: 'hisad-box-b' });
  const nutIn = (kind, chu, tieu) => h('button', { type: 'button', class: 'hisad-btn hisad-btn-sm', title: tieu,
    style: 'background:#fce4ec;border:1px solid #f48fb1;color:#880e4f;font-weight:bold', onclick: () => { if (HAD.inCLS) HAD.inCLS(kind); } }, chu);
  const nInXN = nutIn('xn', '🖨 XN', 'Mở thẻ Xét nghiệm trên HIS để in kết quả (bảng thu thành ô nổi)');
  const nInCD = nutIn('cdha', '🖨 CĐHA', 'Mở thẻ CĐHA trên HIS để in kết quả (bảng thu thành ô nổi)');
  HDR.append(h('div', { class: 'hisad-box-h' }, tieuDe, h('span', { style: 'display:flex;gap:3px' }, nInXN, nInCD, nTra, nCfg)), than);

  async function tra(ids, ep) {
    if (!ids || !ids.kb || !ids.bn) { kq = { loiChon: '✖ Lưới bệnh nhân không có cột ẩn KHAMBENHID / BENHNHANID.' }; ve(); return; }
    if (!ep && ids.kb === daTra) return;
    daTra = ids.kb;
    const my = ++luot, laMoi = () => my === luot;
    dangTra = true;
    kq = { ten: ids.ten || '', phieu: [], khac: 0, loi: [] };
    ve();
    try {
      const r = await traAPI(ids, laMoi);
      if (!laMoi() || !r) return;
      const hn = ymd();
      r.phieu.forEach((p) => { p.dong = boDGNieu(p.dong); });
      const homNayDs = r.phieu.filter((p) => String(p.sap || '').startsWith(hn));
      kq.khac = r.phieu.length - homNayDs.length;
      kq.phieu = homNayDs.filter((p) => !(p.tenLoai === 'PTTT' && !p.dong.length && /DANG XU LY/.test(boDau(p.trangThai))));
      kq.phieu.sort((a, b) => a.sap.localeCompare(b.sap));
      kq.loi = r.loi || [];
    } catch (e) {
      if (!laMoi()) return;
      kq.loi = [String(e && e.message || e)];
    } finally {
      if (laMoi()) { dangTra = false; ve(); }
    }
  }
  function ve() {
    than.innerHTML = '';
    tieuDe.textContent = '🧪 CLS hôm nay' + (kq && kq.ten ? ' · ' + kq.ten : '') + (dangTra ? ' · ⏳' : '');
    if (!kq) { than.append(h('div', { style: 'color:#888' }, '🔎 Chọn bệnh nhân ở cột đỏ để xem CLS trong ngày.')); return; }
    if (kq.loiChon) { than.append(h('div', { style: 'color:#c62828' }, kq.loiChon)); return; }
    if (dangTra) { than.append(h('div', { style: 'color:#888' }, '⏳ đang tra…')); return; }
    if (kq.loi.length) than.append(h('div', { style: 'color:#c62828;font-size:11px' }, '⚠ ' + kq.loi.join(' · ')));
    const muc = [];
    kq.phieu.forEach((p) => {
      if (!p.dong.length) { muc.push({ ten: p.tenLoai + (p.soPhieu ? ' · phiếu ' + p.soPhieu : ''), kq: '', co: '', ttkq: p.trangThai, p }); return; }
      xepCha(p.dong).forEach((d) => { if (!(d.laCha && !d.kq)) muc.push(Object.assign({}, d, { p })); });
    });
    if (!muc.length) {
      than.append(h('div', { style: 'color:#888' }, 'Hôm nay chưa có phiếu CLS nào' + (kq.khac ? ' (có ' + kq.khac + ' phiếu ngày khác, không hiện)' : '') + '.'));
      return;
    }
    const ds = uuTienDs();
    muc.forEach((d, i) => { d.uu = viTriUuTien(d, ds); d.stt = i; });
    const dau = muc.filter((d) => d.uu >= 0).sort((a, b) => a.uu - b.uu || a.stt - b.stt);
    const khac = muc.filter((d) => d.uu < 0);
    const btt = khac.filter((d) => d.co), cho = khac.filter((d) => !d.co && !daTraKQ(d)), con = khac.filter((d) => !d.co && daTraKQ(d));
    const bttAll = muc.filter((d) => d.co), choAll = muc.filter((d) => !d.co && !daTraKQ(d));
    const tom = h('div', { style: 'color:#555;font-size:11px;margin-bottom:3px' },
      kq.phieu.length + ' phiếu hôm nay · ' + muc.length + ' dịch vụ' + (bttAll.length ? ' · ' : ''), bttAll.length ? h('b', { style: 'color:#c62828' }, '⚠ ' + bttAll.length + ' bất thường') : '',
      choAll.length ? h('span', { style: 'color:#e65100' }, ' · ⏳ ' + choAll.length + ' chưa có KQ') : '', kq.khac ? ' · ẩn ' + kq.khac + ' phiếu ngày khác' : '');
    than.append(tom);
    const tb = h('table', { style: 'border-collapse:collapse;width:100%;font-size:12px' });
    const tdS = 'border-bottom:1px solid #eee;padding:2px 4px;vertical-align:top';
    const tieuDeNhom = (txt) => tb.append(h('tr', {}, h('td', { colspan: '3', style: 'padding:3px 4px;font-weight:bold;color:#4e342e;background:#efebe9;border-bottom:1px solid #d7ccc8;font-size:11px' }, txt)));
    const veDong = (d) => {
      const ngan = String(d.kq || '');
      const oKQ = d.kq
        ? h('b', { style: d.co ? 'color:#c62828' : '', title: ngan }, (ngan.length > 90 ? ngan.slice(0, 88) + '…' : ngan) + (d.co ? ' ' + d.co : ''))
        : daTraKQ(d) ? h('span', { style: 'color:#888' }, '—') : h('span', { style: 'color:#e65100' }, '⏳');
      tb.append(h('tr', { style: d.co ? 'background:#ffebee' : '' },
        h('td', { style: tdS, title: (d.ten || '') + (d.csbt ? ' · CSBT ' + d.csbt : '') + (d.p && d.p.ngay ? ' · ' + d.p.ngay : '') }, rutTen(d.ten)),
        h('td', { style: tdS }, oKQ, d.kq && d.dv ? h('span', { style: 'color:#666' }, ' ' + d.dv) : ''),
        h('td', { style: tdS + ';color:#888;white-space:nowrap' }, d.csbt || '')));
    };
    if (dau.length) { tieuDeNhom('⭐ Sinh hóa máu · FT3 · FT4 · TSH'); dau.forEach(veDong); }
    const sau = btt.concat(cho, con);
    if (sau.length) { if (dau.length) tieuDeNhom('Các xét nghiệm khác'); sau.forEach(veDong); }
    than.append(tb);
  }
  HAD.clsTomTat = async (ids) => {
    if (!ids || !ids.kb || !ids.bn) return null;
    const r = await traAPI(ids, () => true);
    if (!r) return null;
    const hn = ymd(), ds = [];
    r.phieu.filter((p) => String(p.sap || '').startsWith(hn)).forEach((p) => {
      p.dong = boDGNieu(p.dong);
      if (p.tenLoai === 'PTTT' && !p.dong.length && /DANG XU LY/.test(boDau(p.trangThai))) return;
      if (!p.dong.length) { ds.push({ ten: p.tenLoai + (p.soPhieu ? ' · phiếu ' + p.soPhieu : ''), co: ttXong(p.trangThai) }); return; }
      xepCha(p.dong).forEach((d) => { if (!(d.laCha && !d.kq)) ds.push({ ten: rutTen(d.ten), co: daTraKQ(d) }); });
    });
    return { tong: ds.length, co: ds.filter((d) => d.co).length, ds };
  };
  HAD.clsBaoCao = async (ids) => {
    if (!ids || !ids.kb || !ids.bn) throw new Error('thiếu mã lượt khám / mã bệnh nhân');
    const phieu = new Map(), loi = [];
    for (const l of ['1', '2']) {
      try {
        const rows = await goiDS('NT.024.DSPHIEUCLS', [ids.kb, ids.bn, l, -1], 'KHOADIEUTRI asc, ');
        rows.forEach((x) => { const id = oAPI(x, 'MAUBENHPHAMID'); if (id && !phieu.has(id)) phieu.set(id, { x, loai: l }); });
      } catch (e) { loi.push(LOAI_TEN[l] + ': ' + ((e && e.message) || e)); }
    }
    if (!phieu.size && loi.length === 2) throw new Error(loi.join(' · '));
    const CTM = /TONG PHAN TICH TE BAO MAU|CONG THUC MAU|HUYET DO|TE BAO MAU NGOAI VI/;
    const CTM3 = [['RBC', /(^|[^A-Z])RBC([^A-Z]|$)|SO LUONG HONG CAU/], ['HGB', /(^|[^A-Z])(HGB|HB)([^A-Z0-9]|$)|HUYET SAC TO|LUONG HEMOGLOBIN/], ['WBC', /(^|[^A-Z])WBC([^A-Z]|$)|SO LUONG BACH CAU/]];
    const ra = new Map();
    for (const [id, p] of phieu) {
      let ct;
      try { ct = await goiDS('NT.024.2', [id], 'TENCHIDINH asc, '); } catch (e) { loi.push('phiếu ' + id + ': ' + ((e && e.message) || e)); continue; }
      const dong = ct.map(dongCT).filter((d) => d.ten);
      if (p.loai === '1') {
        xepCha(boDGNieu(dong)).forEach((d) => {
          if (d.laCha || !coGiaTri(d.kq) || !d.co) return;
          const ten = boDau(d.ten);
          if (CTM.test(boDau(d.cd)) || CTM.test(ten)) {
            const c = CTM3.find(([, re]) => re.test(ten));
            if (c) ra.set('1|' + c[0], { k: '1|' + c[0], loai: 'XN', ten: c[0], kq: d.kq, dv: d.dv, co: d.co, csbt: d.csbt });
            return;
          }
          ra.set('1|' + ten, { k: '1|' + ten, loai: 'XN', ten: rutTen(d.ten), kq: d.kq, dv: d.dv, co: d.co, csbt: d.csbt });
        });
      } else {
        dong.forEach((d) => {
          let kl = String((coGiaTri(d.kl) && d.kl) || (coGiaTri(d.kq) && d.kq) || '').replace(/\s+/g, ' ').trim();
          if (!kl) return;
          if (kl.length > 220) kl = kl.slice(0, 218) + '…';
          ra.set('2|' + boDau(d.ten), { k: '2|' + boDau(d.ten), loai: 'CĐHA', ten: rutTen(d.ten), kq: kl });
        });
      }
    }
    return { ds: [...ra.values()], soPhieu: phieu.size, loi };
  };
  const idsDangChon = () => { const tr = dongDangChon(); return tr ? docDong(tr) : null; };
  nTra.addEventListener('click', () => tra(idsDangChon(), true));
  nCfg.addEventListener('click', () => {
    const c = docCfg();
    const v = prompt('Loại phiếu CLS cần tra, cách nhau dấu phẩy (1 = XN, 2 = CĐHA, 3 = PTTT):', c.loai);
    if (v == null) return;
    writeJSON(CFG_KEY, Object.assign(c, { loai: v.trim() || LOAI_MAC_DINH }));
    const u = prompt('⭐ Nhóm luôn hiện trên đầu, theo thứ tự – mỗi mục "Tên = từ khoá / từ khoá", cách nhau dấu ;\n(để trống = về mặc định):', String(c.uuTien || UU_TIEN_MD));
    if (u != null) writeJSON(CFG_KEY, Object.assign(docCfg(), { uuTien: u.trim() }));
    tra(idsDangChon(), true);
  });
  const moBang = () => { try { return HAD.ui && HAD.ui.overlay.style.display === 'flex'; } catch (_) { return false; } };
  setInterval(() => {
    if (dangTra || !moBang()) return;
    const ids = idsDangChon(); if (!ids || !ids.kb || ids.kb === daTra) return;
    const ten = txt(qs(HIS.tenBN));
    if (ten && ids.ten && boDau(ten) !== boDau(ids.ten)) return;
    if (ids.kb !== choKey) { choKey = ids.kb; return; }
    tra(ids, false);
  }, 700);
  ve();
})();

  } catch (e) { console.error('[KHOA KHÁM BỆNH LẠNG GIANG] MODULE E – CLS HÔM NAY lỗi:', e); }

  });
})();
