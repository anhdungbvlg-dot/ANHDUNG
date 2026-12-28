// ==UserScript==
// @name         Thận Nhân Tạo
// @namespace    https://bvbacgiang.vncare.vn/than-nhan-tao
// @version      0.1.27
// @updateURL    https://raw.githubusercontent.com/anhdungbvlg-dot/ANHDUNG/main/Than-Nhan-Tao.user.js
// @downloadURL  https://raw.githubusercontent.com/anhdungbvlg-dot/ANHDUNG/main/Than-Nhan-Tao.user.js
// @description  VNPT HIS – trang Điều trị ngoại trú (Buồng điều trị, loaitiepnhan=3): bảng làm việc theo khung kbblg 0.1.22 (bỏ Báo Cáo Trực). Cột đỏ = BN trên lưới HIS đang hiện; cột xanh = Tờ Điều Trị theo BN (tìm tên, ▶ chạy trọn kịch bản: Lưu phiếu → Dịch vụ ký số → Thuốc → Vật tư → thuốc, VT đi kèm → phiếu PTTT + ảnh → Lưu/Ký & In → Ký số tờ); khung giữa = các ô phiếu điều trị; khung vàng Quản Lý Bệnh Án N18.
// @author       ANHDUNG
// @match        https://bvbacgiang.vncare.vn/vnpthis/main/manager.jsp*
// @run-at       document-idle
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_deleteValue
// @grant        GM_listValues
// @grant        GM_xmlhttpRequest
// @grant        unsafeWindow
// @connect      bvbacgiang.vncare.vn
// @connect      onehealth2.vncare.vn
// ==/UserScript==
const THANG_PHAT_HANH = '2027-01';

(function () {
  'use strict';
  if (window.top !== window.self) return;
  if (!/func=\.\.\/noitru\/NTU02D021_BuongDieuTri/i.test(location.search)) return;
  if (!/[?&]loaitiepnhan=3(&|$)/i.test(location.search)) return;
  if (document.getElementById('hisad-overlay') || document.getElementById('hisad-khoa')) return;

  const HAD = {
    version: (typeof GM_info !== 'undefined' && GM_info.script && GM_info.script.version) || '0.1.27',
    cur: null, engine: null, ui: null, _ev: {},
    on(e, fn) { (this._ev[e] = this._ev[e] || []).push(fn); },
    emit(e, d) { (this._ev[e] || []).forEach((fn) => { try { fn(d); } catch (err) { console.error('[Thận Nhân Tạo] sự kiện ' + e + ':', err); } }); },
    host(name) { return document.getElementById('hisad-host-' + name); },
    viecKhac: [],
  };

  const KHOA = (() => {
    const TEN = 'Thận Nhân Tạo', LINK = 'https://raw.githubusercontent.com/anhdungbvlg-dot/ANHDUNG/main/Than-Nhan-Tao.user.js', K_MO = 'khoathang.mo.v1';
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
      const nho = el('div', 'background:#b71c1c;color:#fff;border:2px solid #fff;border-radius:8px;padding:7px 12px;font-weight:bold;cursor:pointer;box-shadow:0 3px 10px rgba(0,0,0,.35);user-select:none', '🔒 ' + TEN + ' – bấm để mở khoá');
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
      const chan = el('div', 'margin-top:4px;font-size:11px;color:#607d8b', 'Bản ' + HAD.version + ' · phát hành tháng ' + chuThang(PHAT_HANH));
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
      st.textContent = '#hisad-fab,#hisad-overlay,#hisad-engine,#hisad-ctx,#dt-pttt-pop'.split(',').map((s) => 'html.hisad-dang-khoa ' + s.trim()).join(',') + '{display:none!important}';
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
                 mang: 'data-' + SCRIPT_NS + '-mang',
                 blob: 'data-' + SCRIPT_NS + '-blobblock' };
  const EVT = { print: SCRIPT_NS + '-print', fallback: SCRIPT_NS + '-fallback' };

  const PHIEU_KB = { id: 'dlgPhieuKBifmView', srcMatch: 'NGT02K005_phieukhambenh', timeout: 30000 };

  const CONFIG = {
    timeout: 12000,
    resumeKey: 'F9',
    stepDelay: 100,
    popupDelay: 200,

    saveCloseTexts: ['lưu & đóng', 'lưu và đóng', 'lưu&đóng'],

    autoConfirmAll: false,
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

  const KIEU_LOCK = [];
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

  const NUT_CAM = '#btnKySo, #btnLuuIn, #btnXoa, #btnLuuMau, #btnXoaMau, #btnKyCa, #btnSaveCA, #btnSaveTemp, #btnBP, [id^="jDeleteButton"]';
  function clickEl(el) {
    if (el && el.closest && el.closest(NUT_CAM) && el !== CHO_PHEP) throw new Error('script không bấm nút "' + norm(el.value || el.textContent).slice(0, 30) + '" (#' + (el.closest(NUT_CAM).id) + ') – nút cấm');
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

  const PANEL_TITLE = 'Thận Nhân Tạo – bộ máy nhiệm vụ';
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
      <div style="margin-top:6px">🔐 Tài khoản / Mật khẩu CA: nhập ở chân khung xanh (Tờ Điều Trị).</div>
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
    ['XETNGHIEM33',  'Tổng phân tích tế bào máu ngoại vi (bằng máy đếm laser)'],
    ['XETNGHIEM55',  'Tổng phân tích nước tiểu (Bằng máy tự động)'],
    ['CDHA188',      'Siêu âm Doppler tim'],
    ['CDHA239',      'Siêu âm ổ bụng (gan mật, tụy, lách, thận, bàng quang)'],
    ['CDHA253',      'Điện tim thường'],
    ['CDHA263',      'Đo lưu huyết não'],
    ['CDHA9901',     '[NQ07] Chụp X-quang ngực thẳng [số hóa 2 phim] (không in phim)'],
    ['CDHA228',      'Siêu âm tuyến giáp'],

    ['PTTT1613',     'Thận nhân tạo chu kỳ (quả lọc, dây máu 6 lần)'],
    ['PTTT975',      'Tiêm dưới da'],
    ['PTTT979',      'Tiêm tĩnh mạch'],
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
    const nghi = [];
    for (let [gname, tabSel, list, gridId] of groups) {
      if (!list.length) continue;
      const tab = await waitUntil(() => (typeof tabSel === 'function' ? tabSel(doc) : qs(tabSel, doc)), CONFIG.timeout,
        'tab ' + gname + (typeof tabSel === 'function' ? ' (thẻ có chữ PTTT / Phẫu thuật / Thủ thuật / Chuyên khoa)' : ''));
      clickEl(tab);
      log('  tab ' + gname + ': chọn ' + list.length + ' dịch vụ' + (typeof tabSel === 'function' ? ' [thẻ "' + norm(tab.textContent).slice(0, 30) + '"' + (tab.closest('li') && tab.closest('li').id ? ' #' + tab.closest('li').id : '') + ']' : ''));
      await choYen(doc, 400, 400, 8000);
      if (!gridId) {
        try { await waitUntil(() => { const g = pttGridId(doc); return g && doc.querySelector('#' + g + ' tr.jqgrow') ? g : null; }, 5000, 'lưới ' + gname); } catch (e) { if (stopFlag) throw e; }
        gridId = pttGridId(doc); log('  lưới ' + gname + ': ' + (gridId ? '#' + gridId : '(chưa nhận ra – tìm trên lưới đang hiện)')); }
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
        for (const tB = Date.now(); !isSel() && Date.now() - tB < 1500;) await sleep(80);
        await choYen(doc, 250, 300, 5000);
        if (!isSel()) {
          log('  ⚠ đã bấm "' + name + '", chưa thấy dấu chọn → lát nữa dò lại ở Danh sách dịch vụ chỉ định');
          nghi.push({ code, name, tab, gridId, ten: [name, ...[...tr.children].map((td) => norm(td.textContent))].map(boDauE).filter((x) => x.length >= 6 && /[a-z]{2}/.test(x) && x !== code.toLowerCase()) });
          continue;
        }
        ticked++;
        log('  ☑ ' + name + '  [dòng ' + tr.id + ' – lưới #' + (tr.closest('table') || {}).id + ']');
      }

    }
    if (nghi.length) {
      let con = await chuaVaoDS(doc, nghi);
      for (const x of con) {
        clickEl(x.tab); await choYen(doc, 400, 400, 8000);
        const tr = findClsRow(doc, x.code) || (x.gridId ? await findClsPaged(doc, x.gridId, x.code) : null);
        if (!tr) continue;
        log('  bấm lại "' + x.name + '"');
        clickEl(tr.querySelector('input[type=checkbox]') || [...tr.children].find((td) => (td.textContent || '').trim().toUpperCase() === x.code.toUpperCase()) || tr);
        await choYen(doc, 600, 400, 5000);
      }
      if (con.length) con = await chuaVaoDS(doc, con);
      if (con.length) throw new Error('HIS không nhận ' + con.length + '/' + codes.length + ' dịch vụ: ' + con.map((x) => x.name + ' (' + x.code + ')').join(', '));
      ticked += nghi.length;
    }
    log('  ✔ B9 chỉ định CLS: đã chọn ' + ticked + (had ? ', đã có sẵn ' + had : '') + ' / ' + codes.length + ' dịch vụ');
    return ticked + had;
  }
  async function chuaVaoDS(doc, ds) {
    const the = qs('#tabDanhSachDichVuChiDinh > a', doc) || qs('#tabDanhSachDichVuChiDinh', doc);
    if (!the) { log('  ⚠ không thấy thẻ Danh sách dịch vụ chỉ định để dò lại'); return ds.slice(); }
    clickEl(the);
    const dong = () => [...doc.querySelectorAll('#grdDSCD tr.jqgrow, #grdDSCD tr[id]')].filter((tr) => !tr.classList.contains('jqgfirstrow') && visible(tr));
    const co = (x) => dong().some((tr) => [...tr.children].map((td) => boDauE(td.textContent)).some((o) => o === x.code.toLowerCase() || x.ten.includes(o)));
    try { await waitUntil(() => (ds.every(co) ? true : null), 3000, 'dịch vụ ở #grdDSCD'); } catch (e) { if (stopFlag) throw e; }
    const con = ds.filter((x) => !co(x));
    log('  dò Danh sách dịch vụ chỉ định: có ' + (ds.length - con.length) + '/' + ds.length + (con.length ? ', thiếu ' + con.map((x) => x.name).join(', ') : ''));
    return con;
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
        (!nameEl && !hidEl) ||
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
  let HOP_GIU = 0;
  let HOP_CU = { t: '', at: 0 };
  let BUOC_TEN = '';
  const laHong = (t) => /(^|[^a-z])(khong|chua|ko)\s+(?:[a-z]+\s+){0,4}thanh cong|(^|[^a-z])that bai([^a-z]|$)/.test(boDauE(t));
  const laThanhCong = (t) => /thanh cong/.test(boDauE(t)) && !laHong(t);
  function nutKhong(b) {
    const k = b.closest('#alertify, .alertify, .ajs-dialog, .ajs-modal, [role=dialog], .modal');
    const g = k || b.ownerDocument;
    const n = [...g.querySelectorAll('[id^="alertify-cancel"], .alertify-button-cancel, .ajs-cancel')].find(visible);
    if (n || !k) return n || null;
    return [...k.querySelectorAll('button, input[type=button], a')].find((x) => x !== b && visible(x) && /^(khong|huy bo|huy|bo qua|no|cancel)$/.test(boDauE(x.value || x.textContent))) || null;
  }
  function traLoiHop(b, ten, loiDung) {
    const t = hopChu(b), du = hopChuDu(b), k = nutKhong(b), chu = t || '(không đọc được chữ)';
    const hoi = !!k || laHoi(du), lap = t === HOP_CU.t && Date.now() - HOP_CU.at < 2500;
    HOP_CU = { t, at: Date.now() };
    if (laXoaHuy(du) && k) {
      if (!lap) { log('  ⚠ HIS hỏi: "' + chu + '" → có chữ xoá / huỷ, script bấm Không'); KQ.push(['⚠', ten + ': HIS hỏi "' + chu + '" (có chữ xoá / huỷ) → script đã bấm Không']); }
      clickEl(k); return { k: 'khong', t: chu };
    }
    if (laXoaHuy(du) && hoi && !laThanhCong(du)) {
      if (!lap) log('  ⚠ HIS hỏi: "' + chu + '" → có chữ xoá / huỷ mà không thấy nút Không, script KHÔNG bấm');
      return { k: 'ket', t: chu };
    }
    if (laThanhCong(du)) { if (!lap) log('  ✔ HIS báo: "' + chu + '" → bấm OK'); clickEl(b); lastAutoConfirmAt = Date.now(); return { k: 'tc', t: chu }; }
    if (loiDung && !hoi) return { k: 'loi', t: chu };
    if (!lap) { log('  ⚠ HIS ' + (hoi ? 'hỏi' : 'báo') + ': "' + chu + '" → script bấm ' + (hoi ? 'Có' : 'OK')); KQ.push(['⚠', ten + ': HIS ' + (hoi ? 'hỏi' : 'báo') + ' "' + chu + '" → script đã bấm ' + (hoi ? 'Có' : 'OK')]); }
    clickEl(b); lastAutoConfirmAt = Date.now();
    return { k: hoi ? 'co' : 'ok', t: chu, hong: !hoi && laHong(du) };
  }
  let GAC = null;
  function batGac() {
    const toi = GAC = {};
    (async () => {
      while (GAC === toi && !stopFlag) {
        const b = HOP_GIU ? null : visibleConfirm();
        if (b) { const r = traLoiHop(b, BUOC_TEN || 'Mở tờ'); await sleep(r.k === 'ket' ? 1000 : 350); continue; }
        await sleep(200);
      }
    })().catch(() => {});
  }
  function tatGac() { GAC = null; }
  async function hetHop(nhan) {
    await sleep(150);
    const t0 = Date.now();
    while (visibleConfirm()) {
      if (stopFlag) throw new Error('Đã dừng');
      if (Date.now() - t0 > 20000) { log('  ⚠ hộp HIS còn mở sau 20 giây (' + nhan + ') – chạy tiếp'); return; }
      await sleep(100);
    }
  }
  async function choThanhCong(ms, nhan, nut) {
    HOP_GIU++;
    try {
      if (nut) clickEl(nut);
      let tEnd = Date.now() + ms;
      while (true) {
        if (stopFlag) throw new Error('Đã dừng');
        const b = visibleConfirm();
        if (b) {
          const r = traLoiHop(b, 'Phiếu điều trị', true);
          if (r.k === 'tc') { await sleep(300); return r.t; }
          if (r.k === 'khong') throw new Error('HIS hỏi "' + r.t + '" (có chữ xoá / huỷ) → script bấm Không, chưa ' + nhan + ' – dừng');
          if (r.k === 'loi') throw new Error('HIS báo: "' + r.t + '" – chưa thấy ' + nhan + ' thành công, dừng');
          if (r.k === 'co') tEnd = Date.now() + ms;
          await sleep(350);
        }
        if (Date.now() > tEnd) throw new Error(Math.round(ms / 1000) + ' giây chưa thấy HIS báo ' + nhan + ' thành công – dừng');
        await sleep(100);
      }
    } finally { HOP_GIU--; }
  }
  const laHoi = (t) => /có muốn|co muon|chắc chắn|chac chan|xác nhận|xac nhan|đồng ý|dong y|tiếp tục|tiep tuc|\?/i.test(t || '');
  const coMang = (doc) => { try { return doc.documentElement.hasAttribute(ATTR.mang); } catch (_) { return false; } };
  function dangTai(doc) {
    try { if (Number(doc.documentElement.getAttribute(ATTR.mang)) > 0) return true; } catch (_) {}
    try { return [...doc.querySelectorAll('[id^="load_"], .blockUI, .blockOverlay')].some(visible); } catch (_) { return false; }
  }
  async function choYen(doc, min, yen, max) {
    if (!coMang(doc)) injectHook(doc);
    if (!coMang(doc)) { min = Math.max(min, 1200); yen = Math.max(yen, 1000); }
    const t0 = Date.now(); let cu = -1, tu = Date.now();
    while (Date.now() - t0 < max) {
      if (stopFlag) throw new Error('Đã dừng');
      let n = 0; try { n = doc.body ? doc.body.innerHTML.length : 0; } catch (_) { return; }
      if (n !== cu) { cu = n; tu = Date.now(); }
      const im = Date.now() - tu;
      if (Date.now() - t0 >= min && im >= yen && (im >= 4000 || !dangTai(doc))) return;
      await sleep(100);
    }
    log('  (HIS còn đang nạp sau ' + Math.round(max / 1000) + ' giây – chạy tiếp)');
  }
  async function choMauNap(doc, truoc) {
    if (!coMang(doc)) injectHook(doc);
    const t0 = Date.now(); let cu = '', tu = Date.now();
    const yen = coMang(doc) ? 700 : 1500;
    while (Date.now() - t0 < 20000) {
      if (stopFlag) throw new Error('Đã dừng');
      const rs = [...doc.querySelectorAll('tr.jqgrow')], s = rs.length + ':' + rs.map((x) => x.textContent.length).join(',');
      if (s !== cu || visibleConfirm()) { cu = s; tu = Date.now(); }
      if (rs.length > truoc && Date.now() - tu >= yen && (!dangTai(doc) || Date.now() - tu >= 4000)) { log('  ✔ mẫu đã nạp ' + (rs.length - truoc) + ' dòng (' + ((Date.now() - t0) / 1000).toFixed(1) + ' giây)'); return rs.length - truoc; }
      await sleep(100);
    }
    return Math.max(0, doc.querySelectorAll('tr.jqgrow').length - truoc);
  }
  function lechMa(ma, w) {
    const sach = (x) => String(x || '').replace(/[^0-9A-Za-z]/g, '').toUpperCase(), so = (x) => sach(x).replace(/^[A-Z]+/, '').replace(/^0+/, '');
    const cung = (x) => !!x && (sach(x) === sach(ma) || (so(x).length >= 5 && so(x) === so(ma)));
    if (!sach(ma) || !(w.maBN || w.maHIS)) return false;
    const i = w.ids || {};
    return ![w.maBN, w.maHIS, w.maBA, i.bn, i.hsba, i.kb, i.tn].some(cung);
  }
  const tenMa = (w) => w.maBN || w.maHIS || '';
  async function dungBN(doc, ten, cho) {
    const t0 = Date.now(); let ma = maOfDoc(doc);
    while (!ma && Date.now() - t0 < cho) { await sleep(150); ma = maOfDoc(doc); }
    if (!ma) log('  (không đọc được Mã BN ở popup ' + ten + ')');
    const want = RUN_BN || {}, up = (x) => String(x || '').replace(/\s+/g, '').toUpperCase();
    if (/^[A-Z]{0,4}\d{5,}$/.test(up(ma)) && lechMa(ma, want)) throw new Error('popup ' + ten + ' là BN ' + ma + ', không phải ' + tenMa(want) + ' (' + (want.hoTen || '') + ') – dừng');
    const oTen = qs('#txtTENBENHNHAN, #txtTENBN', doc), tenP = oTen ? String(oTen.value || oTen.textContent || '').trim() : '';
    if (tenP && want.hoTen && !(' ' + boDauE(tenP).replace(/[^A-Za-z0-9]+/g, ' ') + ' ').includes(' ' + boDauE(want.hoTen).replace(/[^A-Za-z0-9]+/g, ' ').trim() + ' ')) throw new Error('popup ' + ten + ' là "' + tenP + '", không phải "' + want.hoTen + '" – dừng');
  }
  async function doiKhung(id, ms, goc) {
    const t0 = Date.now();
    while (!timKhung(id, goc)) { if (stopFlag) throw new Error('Đã dừng'); if (Date.now() - t0 >= ms) return false; await sleep(80); }
    return true;
  }
  async function dongPopup(f, fdoc, nutSel, nhan) {
    const con = () => !!(f && f.isConnected && visible(f));
    if (!con()) return;
    const nutX = () => {
      for (let el = f; el; ) {
        const box = el.closest && el.closest('.jBox-wrapper, [id^="jBoxID"], .ui-dialog, .modal');
        const x = box ? [...box.querySelectorAll('.jBox-closeButton, .ui-dialog-titlebar-close, [data-dismiss="modal"], .modal-header .close')].find(visible) : null;
        if (x) return x;
        let fe = null; try { fe = el.ownerDocument.defaultView.frameElement; } catch (_) {}
        el = box ? fe : (el.parentElement || fe);
      }
      return null;
    };
    let n = null;
    try { n = nutSel ? fdoc.querySelector(nutSel) : null; } catch (_) { n = null; }
    let laX = false;
    if (!(n && visible(n))) { n = nutX(); laX = true; }
    if (!n) { log('  ⚠ không thấy nút đóng ' + nhan + ' → để mở'); return; }
    log('  đóng ' + nhan + (n.id ? ' (#' + n.id + ')' : ''));
    HOP_GIU++;
    try {
      clickEl(n);
      let t0 = Date.now();
      while (con()) {
        if (stopFlag) throw new Error('Đã dừng');
        const b = visibleConfirm();
        if (b) {
          const r = traLoiHop(b, 'Đóng ' + nhan);
          await sleep(350);
          if (r.k === 'khong' && con()) {
            const x = laX ? null : nutX(); laX = true;
            if (x) { log('  thử đóng ' + nhan + ' bằng nút X'); clickEl(x); t0 = Date.now(); }
          }
        }
        if (Date.now() - t0 > 10000) { log('  ⚠ ' + nhan + ' chưa đóng sau 10 giây → để mở, chạy tiếp'); KQ.push(['⚠', nhan[0].toUpperCase() + nhan.slice(1) + ': chưa đóng được']); return; }
        await sleep(100);
      }
    } finally { HOP_GIU--; }
  }
  function moiNhat(ds, laySo) {
    const so = ds.map(laySo);
    if (!so.every((x) => x > 0) || new Set(so).size !== so.length) return null;
    return ds.map((x, i) => [x, so[i]]).sort((a, b) => b[1] - a[1]).map((x) => x[0]);
  }
  const soTrongChu = (s) => { const m = String(s || '').match(/(?:^|[^A-Za-z0-9])[A-Z]{1,4}(\d{6,})(?!\d)/); return m ? Number(m[1]) : 0; };
  const K_DK = 'tnt.dk.v1';
  const docDK = () => { try { return JSON.parse(GM_getValue(K_DK, '{}')) || {}; } catch (_) { return {}; } };
  const khoaNguoi = (b) => { const id = String((((b || {}).ids) || {}).bn || '').trim(); return id ? 'ID:' + id : String((b || {}).maBN || (b || {}).hoTen || '?'); };
  const khoaDK = (gioTo) => khoaNguoi(RUN_BN) + '|' + gioTo;
  const K_CHAY = 'tnt.chay.v1';
  const gio16 = (t) => { const m = String(t || '').match(/^(\d{1,2}\/\d{1,2}\/\d{4})\s+(\d{1,2}):(\d{2})/); return m ? m[1] + ' ' + m[2].padStart(2, '0') + ':' + m[3] : ''; };
  const docChay = () => { try { const a = JSON.parse(GM_getValue(K_CHAY, '[]')); return Array.isArray(a) ? a : []; } catch (_) { return []; } };
  const luuChay = (a) => GM_setValue(K_CHAY, JSON.stringify(a.filter((x) => Date.now() - x.luc < 3 * 864e5).slice(-300)));
  function ghiChay(tg) { luuChay(docChay().concat({ bn: khoaNguoi(RUN_BN), no: activeIdx, tg: gio16(tg), luc: Date.now(), ky: 0 })); }
  function ghiDaKy(tg) {
    const a = docChay(), x = a.filter((y) => y.bn === khoaNguoi(RUN_BN) && y.tg === gio16(tg)).pop();
    if (x) { x.ky = Date.now(); luuChay(a); }
  }
  const daChay = (bn, no, tg) => docChay().filter((x) => x.bn === khoaNguoi(bn) && x.tg.split(' ')[0] === gio16(tg).split(' ')[0] && (x.no === no || x.tg === gio16(tg))).pop() || null;
  function ghiDK(gioTo, kind) {
    const o = docDK(), k = khoaDK(gioTo);
    (o[k] = o[k] || {})[kind] = Date.now();
    const ks = Object.keys(o); if (ks.length > 60) ks.sort((a, b) => Math.max(...Object.values(o[a])) - Math.max(...Object.values(o[b]))).slice(0, ks.length - 60).forEach((x) => delete o[x]);
    GM_setValue(K_DK, JSON.stringify(o));
  }
  async function diKem(dk, gioTo) {
    const ten = 'Phiếu ' + dk.kind;
    const bo = (ly) => { KQ.push(['✖', ten + ': ' + ly]); log('  ✖ ' + ten + ': ' + ly); return false; };
    const thu = async (fn, ms, nhan) => { try { return await waitUntil(fn, ms, nhan); } catch (e) { if (stopFlag) throw e; return null; } };
    const nut = document.querySelector('#tcChuyenKhoatoolbarIdbtnTreat');
    if (!nut) return bo('không thấy nút "Thuốc, VT đi kèm" (#tcChuyenKhoatoolbarIdbtnTreat)');
    clickEl(nut);
    const li = (await thu(() => { const x = document.querySelector(dk.menu); return x && visible(x) ? x : null; }, 3000, 'menu ' + dk.kind)) || document.querySelector(dk.menu);
    const a = li && (li.querySelector('a') || li);
    if (!a) return bo('không thấy mục menu (' + dk.menu + ')');
    log('  "Thuốc, VT đi kèm" → ' + norm(a.textContent) + ' (' + dk.menu + ')');
    const $w = window.jQuery;
    if ($w) { try { $w(li).trigger('tap'); } catch (_) {} }
    if (!(await doiKhung(dk.frame, $w ? 900 : 0))) { if ($w) { try { $w(a).trigger('tap'); } catch (_) {} } if (!timKhung(dk.frame)) clickEl(a); }
    let fd = null;
    try { fd = await choKhung(dk.frame, 25000, 'popup ' + ten); } catch (e) { if (stopFlag) throw e; return bo('popup không mở'); }
    const ff = timKhung(dk.frame);
    log('  popup ' + ten + ' đã mở');
    await choYen(fd, 300, 500, 12000);
    await dungBN(fd, ten.toLowerCase(), 3000);
    const doi = [];
    let banLuu = false;
    const boPhieu = async (ly, md, mf, duoi) => {
      duoi = duoi || 'chưa lưu';
      log('  ✖ ' + ten + ': ' + ly + ' → giữ popup mở, tạm dừng');
      doi.forEach((x) => KQ.push(['⚠', ten + ': HIS đổi ô ' + x]));
      const con = ff && ff.isConnected && visible(ff);
      HOP_GIU++;
      HAD.lyDung = ten + ' ' + duoi + ': ' + ly + (con ? '. Sửa trên HIS rồi bấm Lưu (F3)' : '. Popup đã đóng – kiểm tra trên HIS');
      try { await runStep({ type: 'pause', message: HAD.lyDung }, fd); }
      finally { HAD.lyDung = ''; HOP_GIU--; }
      banLuu = confirm(ten + ': phiếu này đã lưu trên HIS chưa?\n\nOK = đã lưu → chạy tiếp, ký phiếu PTTT và tờ điều trị\nHuỷ = chưa lưu → đóng phiếu này, vẫn điền phiếu PTTT nhưng KHÔNG ký, tờ điều trị cũng không ký');
      if (mf && mf.isConnected && visible(mf)) await dongPopup(mf, md, null, 'popup mẫu');
      if (ff && ff.isConnected && visible(ff)) await dongPopup(ff, fd, '#btnClose', 'popup ' + ten);
      await hetHop('đóng popup ' + ten);
      if (!banLuu) return bo(ly + ' – ' + duoi);
      ghiDK(gioTo, dk.kind);
      KQ.push(['✔', ten + ': bạn tự lưu trên HIS (script không lưu được vì: ' + ly + ')']);
      return true;
    };
    const chu = (o) => String(o.text).replace(/\s+/g, ' ').trim();
    const rK = await chonKhoThan(fd);
    if (rK.loi) return boPhieu(rK.loi);
    const tenK = rK.ten;
    const pcd = qs('#cboPHIEU_CD', fd);
    if (!pcd || pcd.tagName !== 'SELECT') return boPhieu('không thấy ô Phiếu điều trị (#cboPHIEU_CD)');
    let khopP = (await thu(() => { const x = [...pcd.options].filter((o) => norm(o.text).includes(gioTo)); return x.length ? x : null; }, 8000, 'phiếu điều trị giờ ' + gioTo)) || [];
    if (!khopP.length) return boPhieu('không thấy phiếu điều trị giờ ' + gioTo);
    if (khopP.length > 1) {
      const xep = moiNhat(khopP, (o) => soTrongChu(o.text));
      if (!xep) return boPhieu('có ' + khopP.length + ' phiếu điều trị giờ ' + gioTo + ', không đọc được số phiếu – không chọn bừa');
      log('  có ' + khopP.length + ' phiếu điều trị giờ ' + gioTo + ' → lấy phiếu mới nhất'); khopP = xep;
    }
    const vP = khopP[0].value, tenP = chu(khopP[0]);
    if (pcd.value !== vP) { await chonOpt(pcd, vP); await hetHop('chọn phiếu điều trị'); await choYen(fd, 250, 400, 10000); }
    if (pcd.value !== vP) return boPhieu('ô Phiếu điều trị chưa nhận phiếu giờ ' + gioTo);
    log('  Phiếu điều trị: "' + tenP + '"');
    KY_SAU.so = soPhieu(tenP) || KY_SAU.so;
    const O_GIO = [['#txtTHOI_GIAN', '#spTHOI_GIAN', 'Ngày chỉ định'], ['#txtTG_DUNG', '#spTG_DUNG', 'Ngày dùng']];
    const lech = () => O_GIO.filter(([s]) => !String((qs(s, fd) || {}).value || '').includes(gioTo));
    const ghiCa = async () => {
      for (let v = 0; v < 2 && lech().length; v++) for (const [s, sp, nh] of lech()) { await ghiGio(fd, s, sp, gioTo, nh + ' ' + dk.kind, true); await hetHop('ghi ' + nh); }
      return !lech().length;
    };
    if (!(await ghiCa())) return boPhieu('không ghi được ' + lech().map((x) => x[2]).join(', ') + ' = ' + gioTo);
    const gon = (x) => boDauE(x).replace(/\s+/g, '');
    const O_CHON = [['#cboMA_KHO', 'Kho', tenK], ['#cboPHIEU_CD', 'Phiếu điều trị', tenP]];
    const dang = (s) => { const x = qs(s, fd), o = x && x.options && x.options[x.selectedIndex]; return o ? chu(o) : ''; };
    const lechChon = () => O_CHON.filter(([s, , dung]) => gon(dang(s)) !== gon(dung));
    const chinhLai = async (luc) => {
      for (let v = 0; ; v++) {
        await hetHop('kiểm tra ô ' + luc); await choYen(fd, 250, 400, 10000);
        const sai = lechChon(), saiG = lech();
        if (!sai.length && !saiG.length) return '';
        const kq = sai.map(([s, nh]) => nh + ' (đang là "' + (dang(s) || 'trống') + '")').concat(saiG.map((x) => x[2] + ' (đang là "' + String((qs(x[0], fd) || {}).value || 'trống') + '")')).join(', ');
        if (v >= 3) return 'HIS vẫn đổi lại ô ' + kq + ' sau 3 lần chọn lại';
        for (const [s, nh, dung] of sai) {
          const cu = dang(s) || 'trống', cau = nh + ' từ "' + dung + '" sang "' + cu + '" ' + luc;
          if (!doi.includes(cau)) doi.push(cau);
          log('  ⚠ HIS đổi ô ' + cau + ' → chọn lại (lần ' + (v + 1) + ')');
          const khop = () => { const x = qs(s, fd); return x && x.tagName === 'SELECT' ? [...x.options].find((o) => gon(chu(o)) === gon(dung)) || null : null; };
          const op = khop() || (await thu(khop, 5000, nh + ' "' + dung + '"')), el = qs(s, fd);
          if (!op || !el) return 'HIS đổi ô ' + cau + ', danh sách không còn "' + dung + '" để chọn lại';
          if (el.disabled) return 'HIS đổi rồi khoá ô ' + cau;
          await chonOpt(el, op.value); await hetHop('chọn lại ' + nh); await choYen(fd, 250, 400, 10000);
        }
        if (lech().length) { log('  giờ bị đổi ' + luc + ' → ghi lại'); await ghiCa(); }
      }
    };
    const loi1 = await chinhLai('sau khi ghi giờ');
    if (loi1) return boPhieu(loi1);
    const nm = qs('#btnDTMau', fd);
    if (!nm) return boPhieu('không thấy nút mẫu (#btnDTMau)');
    const m = await chonMau(fd, nm, dk.mau, boPhieu);
    if (!m) return banLuu;
    const soDong = () => fd.querySelectorAll('tr.jqgrow').length, coDong = soDong();
    const loi2 = await chinhLai('sau khi nạp mẫu');
    if (loi2) return boPhieu(loi2);
    if (soDong() < coDong) return boPhieu('chọn lại ô xong phiếu chỉ còn ' + soDong() + '/' + coDong + ' dòng');
    if (doi.some((x) => /^Kho /.test(x))) {
      const ks = [...new Set([...fd.querySelectorAll('tr.jqgrow td[aria-describedby*="KHO"]')].map((x) => norm(x.textContent)).filter(Boolean))];
      log('  kho ghi trên các dòng của phiếu: ' + (ks.join(' | ') || '(lưới không có cột kho)'));
    }
    const luu = qs('#btnSave', fd);
    if (!luu) return boPhieu('không thấy nút Lưu (F3) (#btnSave)');
    log('  bấm Lưu (F3) (#btnSave) – không Ký & Lưu');
    const k = await luuPhieu(ff, fd, luu, ten, () => chinhLai('trước khi lưu lại'));
    if (!k.ok && laToDaKy(k.bao)) {
      KY_SAU.daKy = true;
      if (ff && ff.isConnected && visible(ff)) await dongPopup(ff, fd, '#btnClose', 'popup ' + ten);
      await hetHop('đóng popup ' + ten);
      return bo('tờ điều trị' + (KY_SAU.so ? ' ' + KY_SAU.so : '') + ' đã ký số nên HIS không cho lưu – cần huỷ ký tờ trước');
    }
    if (!k.ok) return boPhieu('mẫu "' + dk.mau + '", ' + (k.tuChoi ? 'HIS hỏi "' + k.tuChoi + '", script đã bấm Không' : k.bao ? 'HIS báo "' + k.bao + '"' : 'đã bấm Lưu (F3) nhưng không thấy HIS báo thành công'), null, null, k.tuChoi || k.bao ? '' : 'chưa rõ đã lưu chưa');
    ghiDK(gioTo, dk.kind);
    doi.forEach((x) => KQ.push(['⚠', ten + ': HIS đổi ô ' + x + ' → script đã chọn lại' + (/^Kho /.test(x) ? ', bạn xem lại kho của từng dòng trên phiếu' : '')]));
    KQ.push(['✔', ten + ': mẫu "' + dk.mau + '" đã lưu (' + m + ' dòng, kho "' + tenK + '", giờ ' + gioTo.split(' ')[1] + ')']);
    if (ff && ff.isConnected && visible(ff)) await dongPopup(ff, fd, '#btnClose', 'popup ' + ten);
    await hetHop('đóng popup ' + ten);
    return true;
  }
  const chuaLuu = (k) => k.tuChoi ? 'chưa lưu – HIS hỏi "' + k.tuChoi + '", script đã bấm Không' : k.bao ? 'chưa lưu – HIS báo "' + k.bao + '"' : 'đã bấm Lưu (F3) nhưng không thấy HIS báo thành công – kiểm tra trên HIS';
  async function chonMau(fd, nm, mau, boPhieu) {
    const truoc = fd.querySelectorAll('tr.jqgrow').length;
    clickEl(nm); log('  bấm ' + norm(nm.value || nm.textContent) + ' (#btnDTMau)');
    let md = null;
    try { md = await choKhung('dlgCDDVifmView', 25000, 'popup Đơn thuốc/vật tư mẫu', fd); } catch (e) { if (stopFlag) throw e; await boPhieu('không mở được danh sách mẫu'); return 0; }
    const mf = timKhung('dlgCDDVifmView', fd);
    let loc = null;
    try { loc = await waitUntil(() => qs('#gs_TENMAUBENHPHAM_TEMP', md), 10000, 'ô lọc tên mẫu (#gs_TENMAUBENHPHAM_TEMP)'); } catch (e) { if (stopFlag) throw e; }
    let dong = [];
    if (loc) {
      await choYen(md, 150, 300, 8000);
      loc.focus(); setValue(loc, mau); typeInto(loc, mau); pressEnter(loc);
      log('  lọc tên mẫu: "' + mau + '"');
      const khop = () => [...md.querySelectorAll('tr.jqgrow, tbody > tr[id]')].filter((tr) => visible(tr) && [...tr.children].some((td) => boDauE(td.textContent) === boDauE(mau)));
      try { await waitUntil(() => (khop().length ? true : null), 6000, 'dòng mẫu "' + mau + '"'); } catch (e) { if (stopFlag) throw e; }
      await choYen(md, 200, 300, 5000); dong = [...new Set(khop())];
    }
    if (dong.length !== 1) { await boPhieu(!loc ? 'không thấy ô lọc tên mẫu' : dong.length ? 'có ' + dong.length + ' mẫu cùng tên "' + mau + '"' : 'không thấy mẫu tên "' + mau + '"', md, mf); return 0; }
    const tr = dong[0];
    const o = tr.querySelector('td.jqgrid-rownum') || tr.children[0] || tr;
    tr.style.outline = '3px solid #ff9800';
    clickEl(o);
    const wv = o.ownerDocument.defaultView;
    o.dispatchEvent(new wv.MouseEvent('dblclick', { bubbles: true, cancelable: true, detail: 2, view: wv }));
    log('  nhấp đúp mẫu "' + mau + '"');
    try { await waitUntil(() => !(mf && mf.isConnected && visible(mf)), 30000, 'popup mẫu đóng'); }
    catch (e) { if (stopFlag) throw e; await boPhieu('nhấp đúp mẫu mà popup mẫu không đóng', md, mf); return 0; }
    const so = await choMauNap(fd, truoc);
    await hetHop('nạp mẫu');
    if (!so) { await boPhieu('mẫu "' + mau + '" không nạp được dòng nào'); return 0; }
    return so;
  }
  async function taiAnh(pd, fPT) {
    let a = null; try { a = JSON.parse(GM_getValue('tnt.anh.v1', 'null')); } catch (_) {}
    if (!a || !a.data) { log('  ⚠ chưa chọn ảnh PTTT trên bảng → bỏ bước tải ảnh'); return { ok: false, thieu: true, ly: 'chưa chọn ảnh trên bảng – bỏ bước tải ảnh' }; }
    const inp = qs('#fileUpload', pd);
    if (!inp) return { ok: false, ly: 'không thấy ô chọn ảnh (#fileUpload) – chưa tải ảnh' };
    const w = pd.defaultView;
    try {
      const [dau, b64] = String(a.data).split(',');
      const bin = w.atob(b64); const u = new w.Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      const f = new w.File([u], a.name || 'anh-pttt.jpg', { type: a.type || ((dau.match(/data:([^;]+)/) || [])[1]) || 'image/jpeg' });
      const dt = new w.DataTransfer(); dt.items.add(f);
      inp.files = dt.files;
      inp.dispatchEvent(new w.Event('input', { bubbles: true })); inp.dispatchEvent(new w.Event('change', { bubbles: true }));
      try { if (w.jQuery) w.jQuery(inp).trigger('change'); } catch (_) {}
    } catch (e) { return { ok: false, ly: 'không đưa được ảnh vào ô chọn file (' + (e && e.message) + ')' }; }
    if (!(inp.files && inp.files.length)) return { ok: false, ly: 'ô chọn file không nhận ảnh' };
    log('  đưa ảnh "' + a.name + '" vào ô chọn file (#fileUpload)');
    await sleep(600);
    const up = qs('#btnUpload', pd);
    if (!up) return { ok: false, ly: 'không thấy nút Upload (#btnUpload)' };
    clickEl(up); log('  bấm Upload (#btnUpload)');
    const kq = await choAnh(fPT, pd, 'Tải ảnh PTTT');
    if (kq.loi) return { ok: false, ly: 'chưa tải được ảnh "' + a.name + '" – HIS báo "' + kq.loi + '"' };
    if (kq.lau) return { ok: true, canh: true, ly: 'đã bấm Upload ảnh "' + a.name + '", sau 20 giây HIS còn đang tải – xem lại ảnh trên phiếu' };
    return { ok: true, ly: 'đã tải ảnh "' + a.name + '" (Upload)' };
  }
  async function choAnh(fPT, pd, ten) {
    HOP_GIU++;
    try {
      const t0 = Date.now(), yen = coMang(pd) ? 1200 : 2500; let n = -1, tu = t0, ok = false, loi = '';
      const tot = (t) => /(^|[^a-z])(da (tai|upload|luu|them|cap nhat)|xong|hoan (tat|thanh))([^a-z]|$)/.test(boDauE(t)) && !/(^|[^a-z])(khong|chua|loi|that bai)([^a-z]|$)/.test(boDauE(t));
      while (Date.now() - t0 < 20000) {
        if (stopFlag) throw new Error('Đã dừng');
        const b = visibleConfirm();
        if (b) {
          const r = traLoiHop(b, ten);
          if (r.k === 'tc' || (r.k === 'ok' && tot(r.t))) { ok = true; loi = ''; } else if (r.k !== 'co') { loi = r.t; ok = false; }
          tu = Date.now(); await sleep(350); continue;
        }
        if (!(fPT && fPT.isConnected && visible(fPT))) return { loi };
        let m = 0; try { m = pd.body.innerHTML.length; } catch (_) { return { loi }; }
        if (m !== n || dangTai(pd)) { n = m; tu = Date.now(); }
        if (Date.now() - tu >= (ok ? 500 : yen) && (ok || Date.now() - t0 >= 2000)) return { loi };
        await sleep(100);
      }
      log('  (HIS còn đang tải ảnh sau 20 giây – chạy tiếp)');
      return { loi, lau: true };
    } finally { HOP_GIU--; }
  }
  function laXoaHuy(t) {
    let s = String(t || '').normalize('NFC').toLowerCase().replace(/\s+/g, ' ');
    [(RUN_BN || {}).hoTen, ...NV_PTV.concat(NV_PHU).map((x) => x[1])].forEach((n) => {
      const a = String(n || '').normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();
      if (a.length > 3) [a, boDauE(a)].forEach((x) => { s = s.split(x).join(' … '); });
    });
    const tu = s.match(/\p{L}+/gu) || [], la = (x) => /^(xoa|huy)$/.test(boDauE(x));
    if (tu.some((x) => la(x) && x !== boDauE(x))) return true;
    if (tu.some((x) => x !== boDauE(x))) return /(^|[^a-z])(xoa|huy)\s+(bo|phieu|to|don|thuoc|vat tu|dich vu|chi dinh|ket qua|lich|du lieu|ban ghi)([^a-z]|$)/.test(boDauE(s));
    return tu.some(la);
  }
  let KY_OK_AT = 0;
  async function kyCA(dd, fr, opt) {
    const k = await waitUntil(() => { const x = qs(opt.nut, dd); return x && visible(x) ? x : null; }, CONFIG.timeout, 'nút ' + opt.ten + ' (' + opt.nut + ')');
    const CA = { id: 'divCALOGINifmView', srcMatch: 'CA_LOGIN_FORM' };
    const Nhan = opt.nhan[0].toUpperCase() + opt.nhan.slice(1);
    if (blobBlockAllowed() && !blobBlockOn()) { setBlobBlock(true); log('  🚫 BẬT chặn tab in (onehealth2) tới hết lượt'); }
    let okAt = 0, nOk = 0, nCo = 0, tuChoi = '', hong = '';
    HOP_GIU++;
    try {
      CHO_PHEP = k;
      log('  bấm ' + opt.ten + ' (' + opt.nut + ') – ký số ' + opt.nhan);
      setDiag(true);
      clickEl(k);
      CHO_PHEP = null;
      const t0 = Date.now();
      let caSeen = false, confirms = 0, lastConfirm = 0, baoMK = false, baoLogin = false, lastHop = Date.now(), ket = false;
      while (true) {
        if (stopFlag) throw new Error('Đã dừng');
        if (Date.now() - t0 > 300000) throw new Error('quá 5 phút chưa ký xong ' + opt.nhan + ' – dừng (kiểm tra bằng mắt đã ký chưa)');
        await sleep(200);
        const fCa = findPopup(CA);
        const dCa = fCa && fCa.contentDocument;
        if (fCa && !caSeen) { caSeen = true; log('  cửa sổ ký CA đã hiện'); }
        if (dCa && dCa.readyState === 'complete') {
          fillCaUser(dCa);
          const pw = [...dCa.querySelectorAll('input[type=password]')].find(visible);
          const c = dCa.querySelector('#btnConfirm');
          if (pw && !String(pw.value || '').trim()) { if (!baoMK) { baoMK = true; log('  ⏳ chưa có mật khẩu CA → bạn nhập trong cửa sổ CA (hoặc ở ô 🔐 trên bảng), script chờ'); } }
          else if (c && visible(c) && confirms < 1 && Date.now() - lastConfirm > 2500 && GM_getValue('autosign_v2', true)) { log('  bấm xác nhận ký (#btnConfirm)'); clickEl(c); confirms++; lastConfirm = Date.now(); }
        }
        if (!baoLogin && [...snapPopups()].some((n) => n.tagName === 'IFRAME' && (n.getAttribute('src') || '').includes('ausca.vnpt.vn'))) { baoLogin = true; log('  ⏳ cần đăng nhập CA → bạn đăng nhập, script chờ'); }
        const b = visibleConfirm();
        if (b) {
          const r = traLoiHop(b, Nhan, opt.tuCo !== true); lastHop = Date.now();
          if (r.k === 'tc') { okAt = KY_OK_AT = Date.now(); nOk++; hong = ''; }
          else if (r.k === 'ok' && r.hong) { hong = r.t; okAt = 0; nCo++; }
          else if (r.k === 'co' || r.k === 'ok') nCo++;
          else if (r.k === 'khong') tuChoi = r.t;
          else if (r.k === 'ket') ket = true;
          else throw new Error('ký ' + opt.nhan + ' lỗi – HIS báo: "' + r.t + '" – dừng');
          await sleep(350); continue;
        }
        const caNow = !!findPopup(CA), con = !!(fr && fr.isConnected && visible(fr));
        if (okAt && !caNow && Date.now() - okAt > (con ? 1200 : 500)) { log('  ✔ ' + opt.ten + ' xong (' + nOk + ' hộp báo thành công)'); break; }
        if (!okAt && hong && !caNow && Date.now() - lastHop > 3000) { log('  ✖ ' + opt.ten + ' ' + opt.nhan + ': HIS báo "' + hong + '"'); break; }
        if (!okAt && tuChoi && !caNow && Date.now() - lastHop > 3000) { log('  ✖ chưa ký ' + opt.nhan + ': script đã bấm Không ở hộp "' + tuChoi + '"'); break; }
        if (!okAt && caSeen && !caNow && !con && Date.now() - lastHop > 1500) { log('  ⚠ cửa sổ CA và popup đã đóng nhưng không thấy hộp báo thành công – kiểm tra bằng mắt'); break; }
        if (!okAt && nCo && !caNow && Date.now() - lastHop > 20000) { log('  ⚠ đã bấm Có / OK ' + nCo + ' hộp, 20 giây không thấy HIS báo thành công – kiểm tra bằng mắt'); break; }
        if (!okAt && !caSeen && !nCo && !tuChoi && !ket && Date.now() - t0 > 30000) throw new Error('bấm ' + opt.ten + ' 30 giây không thấy cửa sổ CA hay hộp báo của HIS – dừng (kiểm tra bằng mắt)');
      }
    } finally { CHO_PHEP = null; HOP_GIU--; }
    return { ok: !!okAt, nCo, tuChoi: okAt ? '' : tuChoi, hong: okAt ? '' : hong };
  }
  async function chonKhoThan(fd) {
    const o = () => { const x = qs('#cboMA_KHO', fd); return x && x.tagName === 'SELECT' ? x : null; };
    const tim = () => {
      const ops = o() ? [...o().options] : [], d = ops.find((x) => boDauE(x.text).replace(/\s+/g, '') === 'khothan(86)');
      if (d) return d;
      const th = ops.filter((x) => /(^|[^a-z])than([^a-z]|$)/.test(boDauE(x.text)));
      return th.length === 1 ? th[0] : null;
    };
    let op = null;
    try { op = await waitUntil(tim, 8000, 'Kho Thận'); } catch (e) { if (stopFlag) throw e; }
    if (!o()) return { loi: 'không thấy ô Kho (#cboMA_KHO)' };
    if (!op) return { loi: 'không thấy Kho Thận ở ô Kho' };
    const v = op.value, ten = String(op.text).replace(/\s+/g, ' ').trim(), cu = o().options[o().selectedIndex], tu = cu ? norm(cu.text) : '';
    let doi = false;
    if (o().value !== v) {
      if (o().disabled) return { loi: 'ô Kho bị khoá ở "' + (tu || 'trống') + '", không chuyển sang "' + ten + '" được' };
      await chonOpt(o(), v); await hetHop('chọn kho'); await choYen(fd, 250, 400, 10000); doi = true;
    }
    if (!o() || o().value !== v) return { loi: 'ô Kho chưa nhận "' + ten + '"' };
    log('  Kho: "' + ten + '"' + (doi ? ' (HIS để "' + (tu || 'trống') + '")' : ''));
    return { ten, doi };
  }
  const loiTon = (t) => /khong lay duoc thong tin ton/.test(boDauE(t));
  async function luuPhieu(ff, fd, luu, ten, truoc) {
    clickEl(luu);
    let k = await choLuuTuCo(ff, 20000, ten), soLan = 1;
    for (let lan = 2; lan <= 3 && !k.ok && loiTon(k.bao) && ff && ff.isConnected && visible(ff); lan++) {
      log('  HIS chưa lấy được tồn kho → chờ 3 giây rồi bấm Lưu lại (lần ' + lan + '/3)');
      await sleep(3000); await choYen(fd, 250, 400, 10000);
      if (truoc) { const e = await truoc(); if (e) return { ok: false, tuChoi: '', bao: e }; }
      const nut = luu.isConnected ? luu : qs('#btnSave', fd);
      if (!nut) break;
      clickEl(nut); soLan = lan;
      k = await choLuuTuCo(ff, 20000, ten);
    }
    if (!k.ok && loiTon(k.bao)) k.bao += ' (đã thử Lưu ' + soLan + ' lần, xem thuốc này còn tồn ở kho không)';
    return k;
  }
  async function choLuuTuCo(ff, ms, ten) {
    HOP_GIU++;
    const con = () => !!(ff && ff.isConnected && visible(ff));
    let ok = false, tuChoi = '', bao = '', last = Date.now(), dongAt = 0, hoiCo = false;
    try {
      while (true) {
        if (stopFlag) throw new Error('Đã dừng');
        const b = visibleConfirm();
        if (b) {
          const r = traLoiHop(b, ten);
          if (r.k !== 'ket') last = Date.now();
          if (r.k === 'tc') ok = true; else if (r.k === 'khong') tuChoi = r.t; else if (r.k === 'ok') { bao = r.t; hoiCo = false; } else if (r.k === 'co') { bao = ''; hoiCo = true; }
          if (r.k !== 'ket' || Date.now() - last < ms) { await sleep(350); continue; }
          bao = r.t; break;
        }
        if (!con()) { dongAt = dongAt || Date.now(); if (ok || Date.now() - dongAt > 900) break; }
        const im = Date.now() - last;
        if (ok && im > 700) break;
        if (!ok && tuChoi && im > 3000) break;
        if (!ok && bao && !hoiCo && im > 5000) break;
        if (!ok && im > ms) { log('  ⚠ ' + Math.round(ms / 1000) + ' giây không thấy HIS báo lưu ' + ten.toLowerCase() + ' thành công'); break; }
        await sleep(100);
      }
    } finally { HOP_GIU--; }
    return { ok, tuChoi: ok ? '' : tuChoi, bao: ok ? '' : bao };
  }
  async function soLaiTo(doc) {
    const gon = (x) => String(x == null ? '' : x).replace(/\s+/g, ' ').trim(), so = (x) => gon(x).replace(/(\d),(\d)/g, '$1.$2');
    for (const x of DA_DIEN) {
      const el = x.el && x.el.isConnected ? x.el : moO(x.step, doc), laTG = x.step.key === 'tgChiDinh';
      const khop = () => !!el && (laTG ? gon(el.value).includes(x.v.slice(0, 16)) : so(el.value) === so(x.v));
      if (khop()) continue;
      if (el) { log('  ' + x.step.label + ' bị HIS đổi thành "' + gon(el.value).slice(0, 60) + '" → điền lại'); el.focus(); setValue(el, x.v); await sleep(150); }
      if (khop()) continue;
      const nay = el ? 'đang là "' + (gon(el.value).slice(0, 60) || 'trống') + '"' : 'ô không còn trên phiếu';
      if (laTG) throw new Error('TG chỉ định trên phiếu ' + nay + ', cần "' + x.v.slice(0, 16) + '" – dừng, chưa lưu');
      KQ.push(['⚠', 'Tờ điều trị: ô "' + x.step.label + '" không nhận "' + gon(x.v).slice(0, 40) + '", ' + nay]);
    }
  }
  async function luuDongTo(d, fr) {
    const con = () => !!(fr && fr.isConnected && visible(fr)), nut = qs('#btnLuuDong', d);
    if (!nut || !visible(nut)) { log('  (không thấy nút Lưu & Đóng #btnLuuDong → bấm Đóng)'); return false; }
    await hetHop('trước Lưu & Đóng tờ');
    log('  bấm Lưu & Đóng (#btnLuuDong) – chưa ký số');
    HOP_GIU++;
    try {
      clickEl(nut);
      let last = Date.now(), loi = false;
      while (true) {
        if (stopFlag) throw new Error('Đã dừng');
        const b = visibleConfirm();
        if (b) {
          const r = traLoiHop(b, 'Tờ điều trị (Lưu & Đóng)');
          if (r.k !== 'ket') last = Date.now(); else if (Date.now() - last > 20000) return false;
          loi = r.k === 'ok' || r.k === 'khong' ? true : r.k === 'tc' ? false : loi;
          await sleep(350); continue;
        }
        if (!con()) { log('  ✔ đã Lưu & Đóng tờ'); return true; }
        if (Date.now() - last > (loi ? 3000 : 20000)) { log('  ⚠ Lưu & Đóng chưa đóng được tờ → bấm Đóng'); return false; }
        await sleep(100);
      }
    } finally { HOP_GIU--; }
  }
  async function chonOpt(sel, v) {
    setValue(sel, v);
    try { const $w = sel.ownerDocument.defaultView.jQuery; if ($w) $w(sel).trigger('change'); } catch (_) {}
    await sleep(200);
  }
  const congPhut = (tg, n) => {
    const m = String(tg).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})/);
    const d = new Date(+m[3], +m[2] - 1, +m[1], +m[4], +m[5] + n);
    const p = (x) => String(x).padStart(2, '0');
    return p(d.getDate()) + '/' + p(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  };
  const DV_THAN = [['PTTT1613', 'Thận nhân tạo', (o) => boDauE(o.join(' ')).includes('than nhan tao chu ky')], ['PTTT975', 'Tiêm dưới da', (o) => o.some((x) => boDauE(x) === 'tiem duoi da')], ['PTTT979', 'Tiêm tĩnh mạch', (o) => o.some((x) => boDauE(x) === 'tiem tinh mach')]];
  function laDV(tr, dv) {
    const o = [...tr.children].map((td) => String(td.textContent || '').trim());
    const ma = o.map((x) => (x.match(/(?:^|[^A-Za-z0-9])(PTTT\d+)/i) || [])[1]).filter(Boolean);
    return ma.length ? ma.some((x) => x.toUpperCase() === dv[0]) : dv[2](o);
  }
  function la1613(tr) {
    const o = [...tr.children].map((td) => String(td.textContent || '').trim());
    const ma = o.map((x) => (x.match(/(?:^|[^A-Za-z0-9])(PTTT\d+)/i) || [])[1]).filter(Boolean);
    return ma.length ? ma.some((x) => x.toUpperCase() === 'PTTT1613') : boDauE(o.join(' ')).includes('than nhan tao chu ky');
  }
  async function chonKhoaDV(dd, ds) {
    const the = qs('#tabDanhSachDichVuChiDinh > a', dd) || qs('#tabDanhSachDichVuChiDinh', dd);
    if (!the) return 'không thấy thẻ Danh sách dịch vụ chỉ định (#tabDanhSachDichVuChiDinh)';
    clickEl(the); log('  mở thẻ Danh sách dịch vụ chỉ định');
    const gon = (x) => boDauE(x).replace(/[^a-z0-9]/g, '');
    const dong = (dv) => [...new Set([...dd.querySelectorAll('#grdDSCD tr.jqgrow, #grdDSCD tr[id]')].filter((tr) => !tr.classList.contains('jqgfirstrow') && visible(tr) && laDV(tr, dv)))];
    const oKhoa = (tr) => tr.querySelector('select[id$="_cboKHOACHIDINHID"]') || (tr.id ? dd.getElementById(tr.id + '_cboKHOACHIDINHID') : null);
    const lam = DV_THAN.filter((dv) => ds.includes(dv[0]));
    for (const dv of lam) {
      const nh = dv[1] + ' (' + dv[0] + ')';
      try { await waitUntil(() => (dong(dv).length ? true : null), 10000, 'dòng ' + nh + ' ở #grdDSCD'); } catch (e) { if (stopFlag) throw e; }
      const co = dong(dv);
      if (co.length !== 1) return (co.length ? 'có ' + co.length + ' dòng ' : 'không thấy dòng ') + nh + ' ở Danh sách dịch vụ chỉ định';
      const tr = co[0];
      let sel = oKhoa(tr);
      if (!sel) {
        const td = tr.querySelector('td[aria-describedby$="KHOACHIDINHID"]') || [...tr.children].find((x) => visible(x) && !x.querySelector('input'));
        if (td) { clickEl(td); try { sel = await waitUntil(() => oKhoa(tr), 4000, 'ô khoa của dòng ' + nh); } catch (e) { if (stopFlag) throw e; } }
      }
      if (!sel || sel.tagName !== 'SELECT') return 'không thấy ô chọn khoa ([id$="_cboKHOACHIDINHID"]) ở dòng ' + nh;
      const ops = [...sel.options].filter((o) => gon(o.text).includes('phongthanlocmau'));
      if (ops.length !== 1) return (ops.length ? 'có ' + ops.length + ' mục' : 'không có mục') + ' "Phòng Thận - Lọc Máu" ở dòng ' + nh;
      if (sel.value !== ops[0].value) await chonOpt(sel, ops[0].value);
      if (sel.value !== ops[0].value) return 'ô khoa dòng ' + nh + ' chưa nhận "Phòng Thận - Lọc Máu"';
      sel.style.outline = '2px solid #ff9800';
      log('  ✔ khoa dòng ' + nh + ': "' + norm(ops[0].text) + '"');
    }
    for (const dv of lam) {
      const tr = dong(dv)[0], sel = tr && oKhoa(tr), o = sel && sel.options && sel.options[sel.selectedIndex];
      if (sel && !(o && gon(o.text).includes('phongthanlocmau'))) return 'khoa dòng ' + dv[1] + ' (' + dv[0] + ') bị HIS đổi lại thành "' + (o ? norm(o.text) : 'trống') + '"';
    }
    return '';
  }
  async function chonNguoi(pd2, tkSel, cboSel, ma, ten, nhan) {
    const tk = qs(tkSel, pd2), cbo = qs(cboSel, pd2);
    const key = tkSel.replace('#txtTK', '');
    const g = (x) => boDauE(x);
    const laSel = !!cbo && cbo.tagName === 'SELECT', chuCbo = () => { const o = laSel ? cbo.options[cbo.selectedIndex] : null; return o && o.value !== '' && o.value !== '-1' ? String(o.text || '').replace(/\s+/g, ' ').trim() : ''; };
    const cuCbo = laSel ? cbo.value : '';
    let sugChu = '';
    const dung = () => {
      const khop = [...pd2.querySelectorAll('input[id*="' + key + '"], select[id*="' + key + '"], textarea[id*="' + key + '"]')].some((e) => {
        if (e === tk) return false;
        const t = e.tagName === 'SELECT' ? ((e.options[e.selectedIndex] || {}).text || '') + ' ' + e.value : String(e.value || '');
        return g(t).includes(g(ma)) || (!!ten && g(t).includes(g(ten)));
      });
      if (khop) return true;
      const c = g(chuCbo()), o = tk ? g(tk.value) : '';
      if (c.length >= 4 && sugChu.includes(c)) return true;
      if (o.length >= 4 && o !== g(ma) && ((ten && o.includes(g(ten))) || sugChu.includes(o))) return true;
      return laSel && !!c && cbo.value !== cuCbo && !(ten && /[a-z]{2,} [a-z]{2,}/.test(c));
    };
    const hoc = () => { if (nhan === 'Mã máy' || ten) return; const t = chuCbo().replace(ma, '').replace(/^[\s\-–:|·()]+|[\s\-–:|·()]+$/g, ''); if (/\p{L}{2,} \p{L}{2,}/u.test(t)) { themNV(nhan === 'Phụ' ? 'phu' : 'ptv', ma, t); log('  (nhớ tên ' + nhan + ' của mã đã chọn vào máy này)'); } };
    if (cbo && cbo.tagName === 'SELECT') {
      let o = [...cbo.options].find((x) => g(x.text + ' ' + x.value).includes(g(ma)));
      if (!o && ten) { const c = [...cbo.options].filter((x) => g(x.text) === g(ten)); if (c.length === 1) o = c[0]; }
      if (o) { await chonOpt(cbo, o.value); if (dung()) { hoc(); log('  ✔ ' + nhan + ': "' + norm(o.text) + '"'); return true; } }
    }
    if (!tk) { log('  ⚠ không thấy ô ' + nhan + ' (' + tkSel + ')'); return false; }
    typeInto(tk, ma);
    log('  gõ ' + ma + ' vào ô ' + nhan + ' (' + tkSel + '), chờ gợi ý…');
    let sug = null;
    try { sug = await waitUntil(() => findSuggestion(tk, ma), 8000, 'gợi ý ' + ma); } catch (e) { if (stopFlag) throw e; }
    if (sug) sugChu = g((sug.closest('tr, li') || sug).textContent);
    pressEnter(tk);
    let ok = await waitUntil(() => (dung() ? true : null), 3000, nhan).then(() => true, (e) => { if (stopFlag) throw e; return false; });
    if (!ok && sug) { log('  Enter chưa chọn được → bấm chuột vào gợi ý'); clickEl(sug); const a = sug.querySelector('a, td'); if (a) clickEl(a); ok = await waitUntil(() => (dung() ? true : null), 3000, nhan).then(() => true, (e) => { if (stopFlag) throw e; return false; }); }
    if (ok) { hoc(); log('  ✔ ' + nhan + ': ' + (ten || ma)); } else (cbo || tk).style.outline = '3px solid #d50000';
    return ok;
  }
  function timKhung(id, goc) {
    let r = null;
    for (const d of allDocs(goc || document)) { for (const f of d.querySelectorAll('iframe[id="' + id + '"]')) if (visible(f)) r = f; }
    return r;
  }
  async function choKhung(id, timeout, nhan, goc) {
    return waitUntil(() => {
      const f = timKhung(id, goc); if (!f) return null;
      try { const x = f.contentDocument; if (!(x && x.readyState === 'complete' && x.body && x.body.querySelector('table, input, button'))) return null; injectHook(x); return x; } catch (_) { return null; }
    }, timeout || 20000, nhan || ('popup #' + id));
  }
  const hopChu = (b) => hopChuDu(b).slice(0, 160);
  function hopChuDu(b) {
    try {
      const d = b.ownerDocument;
      const k0 = b.closest('#alertify, .alertify, .ajs-dialog, .ajs-modal, [role=dialog], .modal');
      const m = [...(k0 || d).querySelectorAll('.alertify-message, .ajs-content, .ajs-body, .modal-body')].find((x) => visible(x))
        || [...d.querySelectorAll('.alertify-message, .ajs-content, .ajs-body')].find((x) => visible(x));
      if (m) return norm(m.textContent);
      const k = k0 || b.parentElement;
      if (!k) return '';
      const c = k.cloneNode(true);
      c.querySelectorAll('button, input, a, nav, .alertify-buttons, .ajs-footer, .ajs-commands, [id^="alertify-ok"], [id^="alertify-cancel"], [id^="alertify-resetFocus"]').forEach((x) => x.remove());
      return norm(c.textContent);
    } catch (_) { return ''; }
  }
  async function ghiGio(doc, inpSel, spSel, tg16, nhan, boQua) {
    const v = tg16 + ':00';
    let inp = null;
    try { inp = await waitUntil(() => qs(inpSel, doc), 8000, nhan + ' (' + inpSel + ')'); } catch (e) { if (stopFlag) throw e; }
    if (!inp) { log('  ⚠ không thấy ô ' + nhan + ' (' + inpSel + ')'); if (boQua) return false; await runStep({ type: 'pause', message: 'tự chỉnh ' + nhan + ' thành ' + tg16 + ' rồi bấm F9 / Ctrl' }, doc); return true; }
    const cu = inp.value;
    const can = /\d{1,2}:\d{2}:\d{2}/.test(cu || '') || !/\d{1,2}:\d{2}/.test(cu || '') ? v : tg16;
    setValue(inp, can); await sleep(200);
    if (inp.value === can) { log('  ' + nhan + ': "' + cu + '" → "' + inp.value + '"'); inp.style.outline = '2px solid #ff9800'; return true; }
    const sp = qs(spSel, doc);
    if (sp) {
      log('  ' + nhan + ': ghi thẳng không nhận → mở lịch ' + spSel);
      clickEl(sp);
      let ti = null;
      try { ti = await waitUntil(() => { const x = doc.querySelector('#ui-datepicker-div > div:nth-of-type(2) > dl > dd:nth-of-type(1) > input'); return x && visible(x) ? x : null; }, 4000, 'ô giờ của lịch'); } catch (e) { if (stopFlag) throw e; }
      if (ti) {
        setValue(ti, v.split(' ')[1]); await sleep(200);
        const dp = doc.getElementById('ui-datepicker-div');
        const xong = doc.querySelector('#ui-datepicker-div .ui-datepicker-close') || (dp && byText(['Xong', 'Done', 'Đóng', 'Close'], dp));
        if (xong) clickEl(xong);
        await sleep(400);
        if (String(inp.value || '').includes(tg16.split(' ')[1])) { log('  ' + nhan + ' (qua lịch): "' + cu + '" → "' + inp.value + '"'); inp.style.outline = '2px solid #ff9800'; return true; }
      }
    }
    log('  ⚠ ' + nhan + ' chưa nhận giờ ' + tg16 + ' (đang là "' + inp.value + '")');
    inp.style.outline = '3px solid #d50000';
    if (boQua) return false;
    await runStep({ type: 'pause', message: 'tự chỉnh ' + nhan + ' thành ' + tg16 + ' rồi bấm F9 / Ctrl' }, doc);
    return true;
  }
  async function runStep(step, popup) {
    if (step.in) popup = await popupDoc(step.in);
    if (step.lbl && (step.type === 'combo' || step.type === 'comboMulti')) {
      const o = moO(step, popup);
      if (!o) { log('  ⚠ không thấy ô "' + (step.label || step.lbl[0]) + '" trên phiếu → bỏ qua'); return; }
      step.selector = o.getAttribute('data-dtnt-o') ? '[data-dtnt-o="' + o.getAttribute('data-dtnt-o') + '"]' : '#' + o.id;
    }
    switch (step.type) {
      case 'checkBN': {
        const d = popup && popup.nodeType === 9 ? popup : (popup && popup.ownerDocument) || document;
        const want = RUN_BN || {};
        if (!want.maBN && !want.hoTen) throw new Error('chưa có BN đang chọn ở cột đỏ');
        let ma = '', ten = '';
        await waitUntil(() => { ma = maOfDoc(d); ten = tenOfDoc(d); return !!(ma || ten); }, 8000, 'Mã BN / Tên BN trong popup').catch((e) => { if (stopFlag) throw e; });
        if (!ma && !ten) throw new Error('không đọc được Mã BN / Tên BN trong popup phiếu điều trị – dừng, không điền (gửi ID 2 ô này)');
        if (ma && lechMa(ma, want)) throw new Error('popup là BN ' + ma + ' (' + ten + '), không phải ' + tenMa(want) + ' (' + (want.hoTen || '') + ') – dừng, không điền');
        if (ten && want.hoTen && boDauE(ten) !== boDauE(want.hoTen)) throw new Error('popup là "' + ten + '", không phải "' + want.hoTen + '" – dừng, không điền');
        log('  ✔ đúng BN trong popup: ' + [ma, ten].filter(Boolean).join(' · '));
        break;
      }
      case 'icdTK': {
        const want = String(step.value || '').trim().toUpperCase();
        if (!want) break;
        const d = popup && popup.nodeType === 9 ? popup : (popup && popup.ownerDocument) || document;
        const tk = qs(step.tk, d), cbo = qs(step.cbo, d);
        if (!tk && !cbo) {
          const o = moO({ selector: '', lbl: ['Chẩn đoán chính'], lblIdx: 0 }, d);
          if (!o) throw new Error('không thấy ô Chẩn đoán chính (#txtTKMACHANDOAN / #cboMACHANDOAN) trên phiếu');
          await runCombo({ selector: o.getAttribute('data-dtnt-o') ? '[data-dtnt-o="' + o.getAttribute('data-dtnt-o') + '"]' : '#' + o.id, value: want, overwrite: true, mark: true, robust: true, required: true, label: 'Chẩn đoán chính' }, d);
          break;
        }
        if (d === document || (tk || cbo).ownerDocument === document) throw new Error('Ô Chẩn đoán chính nằm ở trang chủ, không phải popup');
        const esc = want.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const re = new RegExp('(^|[\\s\\-:(])' + esc + '(?![.\\d])', 'i');
        const cboChu = () => {
          if (!cbo) return '';
          if (cbo.tagName === 'SELECT') { const o = cbo.options[cbo.selectedIndex]; return o ? (o.value + ' ' + o.text) : ''; }
          return String(cbo.value || cbo.textContent || '');
        };
        const dung = () => re.test(cboChu());
        const cu = cboChu().trim();
        if (cbo && dung()) { log('  Chẩn đoán chính đã là ' + want + ', bỏ qua'); break; }
        let ok = false;
        if (tk) {
          typeInto(tk, want);
          log('  gõ ' + want + ' vào ô tìm #' + (tk.id || 'txtTKMACHANDOAN') + ', chờ gợi ý…');
          let sug = null;
          try { sug = await waitUntil(() => findSuggestionExact(tk, want), step.suggestTimeout || 10000, 'gợi ý ' + want); } catch (e) { if (stopFlag) throw e; sug = null; }
          if (sug) {
            log('  thấy gợi ý "' + norm(sug.textContent).slice(0, 70) + '" → Enter');
            pressEnter(tk);
            ok = !cbo || await waitUntil(dung, 3000, 'mã ' + want).then(() => true, (e) => { if (stopFlag) throw e; return false; });
            if (!ok) {
              log('  Enter chưa chọn được → bấm chuột vào gợi ý');
              clickEl(sug); const a = sug.querySelector('a, td'); if (a) clickEl(a);
              ok = !cbo || await waitUntil(dung, 3000, 'mã ' + want).then(() => true, (e) => { if (stopFlag) throw e; return false; });
            }
          } else log('  ⚠ không thấy gợi ý đúng mã ' + want);
        }
        if (!ok && cbo && cbo.tagName === 'SELECT') {
          const o = [...cbo.options].find((x) => re.test(x.value + ' ' + x.text));
          if (o) { log('  chọn ' + want + ' trong danh sách #' + (cbo.id || 'cboMACHANDOAN')); setValue(cbo, o.value); await sleep(200); ok = dung(); }
        }
        if (!ok) {
          (cbo || tk).style.outline = '3px solid #d50000';
          throw new Error('không chọn được Chẩn đoán chính ' + want + ' (đang là "' + cu.slice(0, 40) + '") – chọn tay trên phiếu rồi chạy lại');
        }
        log('  ✔ Chẩn đoán chính: "' + cu.slice(0, 40) + '" → "' + cboChu().trim().slice(0, 60) + '"');
        if (cbo) cbo.style.outline = '2px solid #ff9800';
        break;
      }
      case 'kqMoi':
        CHO_PHEP = null; DV_OK = !!step.rieng; DA_DIEN.length = 0;
        (step.canh || []).forEach((c) => KQ.push(['⚠', c]));
        break;
      case 'luuOK': {
        const nut = await waitUntil(() => qs(step.selector, popup), CONFIG.timeout, 'nút Lưu (' + step.selector + ')');
        await hetHop('trước khi Lưu');
        await soLaiTo(popup);
        log('  bấm Lưu (' + step.selector + ')');
        await choThanhCong(step.timeout || 20000, 'lưu phiếu điều trị', nut);
        KQ.push(['✔', 'Phiếu điều trị: đã lưu']); TO_CHUA_KY = true;
        ghiChay(step.tgTo);
        break;
      }
      case 'dichVu': {
        const d = popup && popup.nodeType === 9 ? popup : (popup && popup.ownerDocument) || document;
        let dd = null;
        try {
          const nut = await waitUntil(() => qs('#btnDichVu', d) || byText(['Dịch vụ'], d), CONFIG.timeout, 'nút Dịch vụ (#btnDichVu)');
          clickEl(nut);
          log('  bấm Dịch vụ (#btnDichVu)');
          dd = await choKhung('divDlgDichVuifmView', 25000, 'popup Chỉ định dịch vụ', d);
        } catch (e) {
          if (stopFlag) throw e;
          HONG.push('Dịch vụ'); KQ.push(['✖', 'Dịch vụ: không mở được popup – chưa lưu, chưa ký']); log('  ✖ Dịch vụ: ' + e.message + ' → chạy tiếp');
          const f = timKhung('divDlgDichVuifmView', d); if (f) await dongPopup(f, f.contentDocument, '#btnHuy', 'popup Chỉ định dịch vụ');
          break;
        }
        const fr = timKhung('divDlgDichVuifmView', d);
        lastDiscovered = fr;
        log('  popup Chỉ định dịch vụ đã mở');
        const boDV = async (ly) => {
          HONG.push('Dịch vụ'); KQ.push(['✖', 'Dịch vụ: ' + ly + ' – chưa lưu, chưa ký']);
          log('  ✖ Dịch vụ: ' + ly + ' → đóng popup, không ký, chạy tiếp');
          await dongPopup(fr, dd, '#btnHuy', 'popup Chỉ định dịch vụ');
        };
        if (step.tg && !(await ghiGio(dd, '#txtTGCHIDINH', '#spTGCHIDINH', step.tg, 'Giờ chỉ định dịch vụ', true))) { await boDV('không ghi được giờ ' + step.tg); break; }
        let soDV = 0;
        try { soDV = await runCls(step); }
        catch (e) { if (stopFlag) throw e; await boDV(e.message); break; }
        await runStep({ type: 'checkBN', label: 'B9.5' }, popup);
        if (step.tg) {
          const o = qs('#txtTGCHIDINH', dd);
          if (o && !String(o.value || '').includes(step.tg.split(' ')[1])) { log('  giờ chỉ định dịch vụ bị đổi thành "' + o.value + '" → ghi lại'); if (!(await ghiGio(dd, '#txtTGCHIDINH', '#spTGCHIDINH', step.tg, 'Giờ chỉ định dịch vụ', true))) { await boDV('giờ chỉ định bị đổi, ghi lại không được'); break; } }
        }
        if ((step.chonKhoa || []).length) {
          const lyK = await chonKhoaDV(dd, step.chonKhoa);
          if (lyK) { await boDV('không chọn được "Phòng Thận - Lọc Máu": ' + lyK); break; }
        }
        await hetHop('trước khi ký Dịch vụ');
        const rk = await kyCA(dd, fr, { nut: '#btnKyCa', ten: 'Ký,Lưu&In', nhan: 'Dịch vụ', tuCo: true });
        if (rk.tuChoi) { await boDV('HIS hỏi "' + rk.tuChoi + '" (có chữ xoá / huỷ), script đã bấm Không'); break; }
        if (rk.hong) {
          HONG.push('Dịch vụ'); KQ.push(['✖', 'Dịch vụ: HIS báo "' + rk.hong + '" khi Ký,Lưu&In – kiểm tra trên HIS']);
          if (fr && fr.isConnected && visible(fr)) await dongPopup(fr, dd, '#btnHuy', 'popup Chỉ định dịch vụ');
          break;
        }
        DV_OK = true;
        if (!rk.ok) HONG.push(DV_NGO);
        KQ.push([rk.ok ? '✔' : '⚠', 'Dịch vụ: đã chọn ' + soDV + ' mục, Ký,Lưu&In ' + (rk.ok ? 'xong' : 'đã bấm nhưng không thấy HIS báo thành công – kiểm tra trên HIS')]);
        if (fr && fr.isConnected && visible(fr)) await dongPopup(fr, dd, '#btnHuy', 'popup Chỉ định dịch vụ');
        break;
      }
      case 'phieuThuoc': {
        const d = popup && popup.nodeType === 9 ? popup : (popup && popup.ownerDocument) || document;
        const ten = 'Phiếu ' + step.kind;
        let fd = null;
        try {
          const nut = await waitUntil(() => qs(step.btn, d) || byText(step.btnText, d), CONFIG.timeout, 'nút ' + step.kind + ' (' + step.btn + ')');
          clickEl(nut);
          let li = null;
          try { li = await waitUntil(() => { const x = d.querySelector(step.menu); return x && visible(x) ? x : null; }, 3000, 'menu ' + step.kind); } catch (e) { if (stopFlag) throw e; }
          li = li || d.querySelector(step.menu);
          const a = (li && li.querySelector('a')) || byText(step.menuText, d);
          if (!li && !a) throw new Error('không thấy mục "Tạo phiếu ' + step.kind + '" (' + step.menu + ')');
          log('  chọn "Tạo phiếu ' + step.kind + '" (' + step.menu + ')');
          const $w = d.defaultView && d.defaultView.jQuery;
          if (li && $w) { try { $w(li).trigger('tap'); } catch (_) {} }
          if (!(await doiKhung(step.frame, $w ? 900 : 0, d))) { if (a && $w) { try { $w(a).trigger('tap'); } catch (_) {} } if (a && !timKhung(step.frame, d)) clickEl(a); }
          fd = await choKhung(step.frame, 25000, 'popup Tạo phiếu ' + step.kind, d);
        } catch (e) {
          if (stopFlag) throw e;
          HONG.push(ten); KQ.push(['✖', ten + ': không mở được popup – chưa lưu']); log('  ✖ ' + ten + ': ' + e.message + ' → chạy tiếp');
          const f = timKhung(step.frame, d); if (f) await dongPopup(f, f.contentDocument, '#btnClose', 'popup Tạo phiếu ' + step.kind);
          break;
        }
        const ff = timKhung(step.frame, d);
        log('  popup Tạo phiếu ' + step.kind + ' đã mở');
        await choYen(fd, 250, 400, 10000);
        await dungBN(fd, 'phiếu ' + step.kind, 2000);
        const boPhieu = async (ly, md, mf) => {
          HONG.push(ten); KQ.push(['✖', ten + ': ' + ly + ' – chưa lưu']);
          log('  ✖ ' + ten + ': ' + ly + ' → đóng, không lưu, chạy tiếp');
          if (mf && mf.isConnected && visible(mf)) await dongPopup(mf, md, null, 'popup mẫu');
          await dongPopup(ff, fd, '#btnClose', 'popup Tạo phiếu ' + step.kind);
        };
        if (step.tg && !(await ghiGio(fd, '#txtTHOI_GIAN', '#spTHOI_GIAN', step.tg, 'Thời gian ' + ten.toLowerCase(), true))) { await boPhieu('không ghi được giờ ' + step.tg); break; }
        const thu = async (sel, nhan) => { try { return await waitUntil(() => qs(sel, fd), CONFIG.timeout, nhan); } catch (e) { if (stopFlag) throw e; return null; } };
        const kT = await chonKhoThan(fd);
        if (kT.loi) { await boPhieu(kT.loi); break; }
        const nm = await thu('#btnDTMau', 'nút mẫu (#btnDTMau)');
        if (!nm) { await boPhieu('không thấy nút mẫu (#btnDTMau)'); break; }
        const soDong = await chonMau(fd, nm, step.mau, boPhieu);
        if (!soDong) break;
        const demDong = () => fd.querySelectorAll('tr.jqgrow').length, duDong = demDong();
        let khoDoi = false;
        const giuKho = async (luc) => {
          for (let v = 0; v < 3; v++) {
            const x = await chonKhoThan(fd);
            if (x.loi) return x.loi + ' ' + luc;
            if (!x.doi) return demDong() < duDong ? 'chọn lại kho xong phiếu chỉ còn ' + demDong() + '/' + duDong + ' dòng' : '';
            khoDoi = true; log('  ⚠ HIS đổi ô Kho ' + luc + ' → đã chọn lại "' + x.ten + '"');
          }
          return 'HIS vẫn đổi lại ô Kho sau 3 lần chọn lại';
        };
        const loiK = await giuKho('sau khi nạp mẫu');
        if (loiK) { await boPhieu(loiK); break; }
        if (step.tg) {
          const t = qs('#txtTHOI_GIAN', fd);
          if (t && !String(t.value || '').includes(step.tg.split(' ')[1])) { log('  thời gian ' + ten.toLowerCase() + ' bị đổi thành "' + t.value + '" → ghi lại'); if (!(await ghiGio(fd, '#txtTHOI_GIAN', '#spTHOI_GIAN', step.tg, 'Thời gian ' + ten.toLowerCase(), true))) { await boPhieu('giờ bị đổi, ghi lại không được'); break; } }
        }
        const luu = await thu('#btnSave', 'nút Lưu (F3) (#btnSave)');
        if (!luu) { await boPhieu('không thấy nút Lưu (F3) (#btnSave)'); break; }
        log('  bấm Lưu (F3) (#btnSave) – không Ký & Lưu');
        const kLuu = await luuPhieu(ff, fd, luu, ten, () => giuKho('trước khi lưu lại'));
        if (khoDoi && kLuu.ok) KQ.push(['⚠', ten + ': HIS đổi ô Kho sau khi nạp mẫu → script đã chọn lại "' + kT.ten + '", bạn xem lại kho của từng dòng trên phiếu']);
        if (!kLuu.ok) HONG.push(ten + (kLuu.tuChoi || kLuu.bao ? '' : ' (chưa rõ đã lưu chưa)'));
        KQ.push([kLuu.ok ? '✔' : kLuu.tuChoi || kLuu.bao ? '✖' : '⚠', ten + ': mẫu "' + step.mau + '" ' + (kLuu.ok ? 'đã lưu (' + soDong + ' dòng, kho "' + kT.ten + '"' + (step.tg ? ', giờ ' + step.tg.split(' ')[1] : '') + ')' : chuaLuu(kLuu))]);
        if (ff && ff.isConnected && visible(ff)) await dongPopup(ff, fd, '#btnClose', 'popup Tạo phiếu ' + step.kind);
        break;
      }
      case 'kyTo': {
        if (HONG.length) { const c = 'Tờ điều trị: đã lưu nhưng CHƯA ký vì chưa xong ' + HONG.join(', ') + ' – bổ sung trên HIS rồi bạn ký tờ'; KQ.push(['✖', c]); log('  ✖ ' + c); break; }
        const d = popup && popup.nodeType === 9 ? popup : (popup && popup.ownerDocument) || document;
        await runStep({ type: 'checkBN', label: 'B12.1' }, popup);
        const fr = timKhung('divDlgPhieuDieuTriifmView');
        await hetHop('trước khi ký tờ');
        const rk = await kyCA(d, fr, { nut: '#btnKySo', ten: 'Ký số & Lưu', nhan: 'tờ điều trị', tuCo: 'hoi' });
        if (rk.tuChoi) throw new Error('Ký số tờ điều trị: HIS hỏi "' + rk.tuChoi + '" (có chữ xoá / huỷ), script đã bấm Không – dừng');
        if (!rk.ok) throw new Error('Ký số tờ điều trị: không thấy HIS báo thành công – dừng (kiểm tra bằng mắt)');
        KQ.push(['✔', 'Tờ điều trị: đã Ký số & Lưu']); TO_CHUA_KY = false; ghiDaKy(step.tgTo);
        break;
      }
      case 'dongTo': {
        const d = popup && popup.nodeType === 9 ? popup : (popup && popup.ownerDocument) || document;
        const fr = timKhung('divDlgPhieuDieuTriifmView');
        if (step.luuDong) TO_CHUA_KY = true;
        const daDong = fr && step.luuDong ? await luuDongTo(d, fr) : false;
        if (fr && !daDong) await dongPopup(fr, d, '#btnDong', 'popup phiếu điều trị');
        if (timKhung('divDlgPhieuDieuTriifmView')) KQ.push(['⚠', 'Tờ điều trị: chưa đóng được popup']);
        break;
      }
      case 'kyToSau': {
        const ten = 'Tờ điều trị', noi = (dau, ly) => { KQ.push([dau, ten + ': ' + ly]); log('  ' + dau + ' ' + ten + ': ' + ly); };
        if (KY_SAU.daKy) break;
        if (HONG.length) { noi('✖', 'đã lưu nhưng CHƯA ký vì chưa xong ' + HONG.concat(KY_SAU.loi).join(', ') + ' – bổ sung trên HIS rồi bạn ký tờ'); break; }
        if (KY_SAU.loi.length) { noi('✖', 'CHƯA ký vì chưa lưu được phiếu ' + KY_SAU.loi.join(', ') + ' – bổ sung xong bạn tự ký'); break; }
        if (!KY_SAU.pttt) { noi('✖', 'CHƯA ký vì phiếu PTTT chưa ký xong – sửa xong bạn tự ký'); break; }
        if (step.rieng && !KY_SAU.luu) { noi('⚠', 'lượt này không kê thêm thuốc / vật tư đi kèm nên không rõ tờ đã ký chưa → script không ký, bạn kiểm tra trên HIS'); break; }
        const m = String(step.tgTo || '').match(/^(\d{1,2}\/\d{1,2}\/\d{4})\s+(\d{1,2}):(\d{2})/);
        if (!m) { noi('✖', 'CHƯA ký – không rõ giờ tờ'); break; }
        const gioTo = m[1] + ' ' + m[2].padStart(2, '0') + ':' + m[3], so = KY_SAU.so, tenTo = (so ? so + ', ' : '') + 'giờ ' + gioTo;
        {
          const f = timKhung('dlgPTTTifmView');
          if (f) { try { await waitUntil(() => !timKhung('dlgPTTTifmView'), 1500, 'popup PTTT đóng'); } catch (e) { if (stopFlag) throw e; } if (timKhung('dlgPTTTifmView')) await dongPopup(f, f.contentDocument, null, 'popup phiếu PTTT'); }
        }
        const bamThe = (sel) => { const x = document.querySelector(sel); if (x) clickEl(x.tagName === 'A' ? x : x.querySelector('a') || x); return !!x; };
        if (!bamThe('#idTabDieuTri')) { noi('✖', 'CHƯA ký – không thấy thẻ Điều trị (#idTabDieuTri)'); break; }
        log('  mở thẻ Điều trị (#idTabDieuTri), tìm tờ ' + tenTo);
        const dongTo = () => [...new Set([...document.querySelectorAll('#tcDieuTrigrdDieuTri tr.jqgrow, #tcDieuTrigrdDieuTri tr[id]')])].filter((x) => !x.classList.contains('jqgfirstrow') && visible(x));
        const khop = () => dongTo().filter((x) => norm(x.textContent).includes(gioTo) && (!so || [...x.children].some((td) => td.textContent.trim() === so)));
        {
          const t0 = Date.now(); let cu = null, tu = t0, lai = false;
          while (Date.now() - t0 < 20000) {
            if (stopFlag) throw new Error('Đã dừng');
            await sleep(100);
            const s = dongTo().map((x) => x.textContent.length).join(','); if (s !== cu) { cu = s; tu = Date.now(); }
            const im = Date.now() - tu;
            if (khop().length && im >= (coMang(document) ? 500 : 900) && (!dangTai(document) || im >= 3000)) break;
            if (!lai && Date.now() - t0 > 8000 && !khop().length) { lai = true; log('  chưa thấy tờ → nạp lại thẻ Điều trị'); bamThe('#idTabChuyenKhoa'); await sleep(600); bamThe('#idTabDieuTri'); tu = Date.now(); }
          }
        }
        let ds = khop();
        if (ds.length > 1) {
          const xep = moiNhat(ds, (x) => [...x.children].map((c) => soTrongChu(c.textContent)).find((n) => n > 0) || 0);
          if (xep) { log('  có ' + ds.length + ' tờ giờ ' + gioTo + ' → lấy tờ mới nhất'); ds = [xep[0]]; }
        }
        if (ds.length !== 1) { noi('✖', 'CHƯA ký – ' + (ds.length ? 'có ' + ds.length + ' tờ' : 'không thấy tờ') + ' ' + tenTo + ' ở thẻ Điều trị, bạn tự ký'); break; }
        const o = [...ds[0].children].find((td) => visible(td) && !td.querySelector('input')) || ds[0];
        ds[0].style.outline = '3px solid #ff9800';
        clickEl(o);
        const wv = o.ownerDocument.defaultView;
        o.dispatchEvent(new wv.MouseEvent('dblclick', { bubbles: true, cancelable: true, detail: 2, view: wv }));
        log('  nháy đúp tờ ' + tenTo);
        let d = null;
        try { d = await choKhung('divDlgPhieuDieuTriifmView', 25000, 'popup Cập nhật phiếu điều trị'); } catch (e) { if (stopFlag) throw e; noi('✖', 'CHƯA ký – nháy đúp mà popup tờ ' + tenTo + ' không mở, bạn tự ký'); break; }
        log('  popup Cập nhật phiếu điều trị đã mở');
        await choYen(d, 500, 500, 15000);
        await runStep({ type: 'checkBN', label: 'B14.6' }, d);
        const tg = { selector: PDT_FIELDS[0][1], lbl: PDT_FIELDS[0][2], lblIdx: 0 };
        let oTG = null, vTG = '';
        try { await waitUntil(() => { oTG = oTG && oTG.isConnected ? oTG : moO(tg, d); vTG = oTG ? String(oTG.value || '') : ''; return vTG.includes(gioTo); }, 8000, 'TG chỉ định của tờ'); } catch (e) { if (stopFlag) throw e; }
        if (!vTG.includes(gioTo)) {
          noi('✖', 'CHƯA ký – tờ vừa mở có TG chỉ định "' + (vTG || 'không đọc được') + '", không phải ' + gioTo);
          await runStep({ type: 'dongTo', label: 'B14.7' }, d); break;
        }
        await runStep({ type: 'kyTo', label: 'B14.8', tgTo: gioTo }, d);
        await runStep({ type: 'dongTo', label: 'B14.9' }, d);
        break;
      }
      case 'pttt': {
        const ten = 'Phiếu PTTT';
        KY_SAU = { so: '', luu: 0, loi: [], pttt: false, daKy: false };
        if (!DV_OK) { KQ.push(['✖', ten + ': bỏ qua vì phần Dịch vụ chưa ký']); log('  ✖ ' + ten + ': bỏ qua vì phần Dịch vụ chưa ký'); break; }
        const m = String(step.tgTo || '').match(/^(\d{1,2}\/\d{1,2}\/\d{4})\s+(\d{1,2}):(\d{2})/);
        if (!m) { KQ.push(['✖', ten + ': không rõ giờ tờ điều trị']); break; }
        const gioTo = m[1] + ' ' + m[2].padStart(2, '0') + ':' + m[3];
        const bo = (ly) => { KQ.push(['✖', ten + ': ' + ly]); log('  ✖ ' + ten + ': ' + ly); };
        const the = document.querySelector('#idTabChuyenKhoa');
        if (!the) { bo('không thấy thẻ PTTT (#idTabChuyenKhoa)'); break; }
        const theA = the.tagName === 'A' ? the : (the.querySelector('a') || the);
        log('  bấm thẻ PTTT (#idTabChuyenKhoa)'); clickEl(theA);
        const luoiCK = () => [...document.querySelectorAll('#tcChuyenKhoagrdCK tr')].map((x) => x.textContent.length).join(',');
        const dongCK = () => [...document.querySelectorAll('#tcChuyenKhoagrdCK tr.jqgrow, #tcChuyenKhoagrdCK tr[id]')].filter((tr) => !tr.classList.contains('jqgfirstrow') && visible(tr) && norm(tr.textContent).includes(gioTo));
        {
          const t0 = Date.now(); let cu = null, tu = t0;
          while (Date.now() - t0 < 20000) {
            if (stopFlag) throw new Error('Đã dừng');
            await sleep(100);
            const s = luoiCK(); if (s !== cu) { cu = s; tu = Date.now(); }
            const im = Date.now() - tu;
            if (dongCK().length && im >= (coMang(document) ? 500 : 900) && (!dangTai(document) || im >= 3000)) break;
          }
        }
        const ds = [...new Set(dongCK())];
        if (!ds.length) { bo('không thấy phiếu giờ ' + gioTo + ' ở thẻ PTTT'); break; }
        const dongCT = () => [...document.querySelectorAll('#tcChuyenKhoagrdCKChitiet tr.jqgrow, #tcChuyenKhoagrdCKChitiet tr[id]')].filter((x) => !x.classList.contains('jqgfirstrow') && visible(x) && la1613(x));
        const chiTiet = () => norm(([...document.querySelectorAll('#tcChuyenKhoagrdCKChitiet tr')].map((x) => x.textContent).join('|')));
        const dongDL = () => [...document.querySelectorAll('#tcChuyenKhoagrdCKChitiet tr.jqgrow, #tcChuyenKhoagrdCKChitiet tr[id]')].filter((x) => !x.classList.contains('jqgfirstrow') && visible(x));
        const maDV = () => [...new Set(dongDL().map((x) => (String(x.textContent).match(/PTTT\d+/i) || [norm(x.textContent).slice(0, 30)])[0].toUpperCase()))];
        const bamPhieu = async (tr) => {
          const cu = chiTiet(), t0 = Date.now(), cm = coMang(document);
          clickEl([...tr.children].find((td) => visible(td) && !td.querySelector('input')) || tr);
          let sig = null, tu = Date.now();
          while (Date.now() - t0 < 10000) {
            if (stopFlag) throw new Error('Đã dừng');
            await sleep(100);
            const s2 = chiTiet();
            if (s2 !== sig || (dangTai(document) && Date.now() - t0 < 4000)) { sig = s2; tu = Date.now(); continue; }
            if (dongDL().length && Date.now() - tu >= (cm ? 400 : 1000) && (s2 !== cu || Date.now() - t0 > (cm ? 1200 : 3000))) break;
          }
          if (!dongDL().length) log('  ⚠ phiếu ' + (tr.id || '?') + ': danh sách chi tiết trống sau 10 giây');
        };
        const oCot = (x, ten) => { const td = [...x.children].find((c) => new RegExp('_' + ten + '$', 'i').test(c.getAttribute('aria-describedby') || '')); return td ? Number((String(td.textContent).match(/\d{4,}/) || [0])[0]) : 0; };
        let tr = ds[0];
        if (ds.length > 1) {
          const xep = moiNhat(ds, (x) => oCot(x, 'MAUBENHPHAMID')) || moiNhat(ds, (x) => oCot(x, 'SOPHIEU')) || moiNhat(ds, (x) => [...x.children].map((c) => soTrongChu(c.textContent)).find((s) => s > 0) || 0);
          log('  có ' + ds.length + ' phiếu PTTT giờ ' + gioTo + ' → mở lần lượt' + (xep ? ', phiếu mới nhất trước' : ' (không đọc được số phiếu)') + ', tìm phiếu có PTTT1613');
          const co = [];
          for (const x of xep || ds) {
            await bamPhieu(x);
            const n = dongCT().length;
            log('  · phiếu ' + (x.id || '?') + ': ' + (maDV().join(', ') || '(trống)') + ' → ' + (n ? 'có PTTT1613' : 'không có PTTT1613'));
            if (n) { co.push(x); if (xep) break; }
          }
          if (co.length !== 1) { bo(co.length ? 'có ' + co.length + ' phiếu giờ ' + gioTo + ' cùng có PTTT1613, không đọc được số phiếu – không chọn bừa' : 'không phiếu nào giờ ' + gioTo + ' có PTTT1613'); break; }
          tr = co[0];
          if (!xep && ds[ds.length - 1] !== tr) await bamPhieu(tr);
        } else await bamPhieu(tr);
        tr.style.outline = '3px solid #ff9800';
        log('  chọn phiếu PTTT giờ ' + gioTo + (ds.length > 1 ? ' (phiếu có PTTT1613)' : ''));
        try { await waitUntil(() => (dongCT().length ? true : null), 15000, 'dòng PTTT1613 ở danh sách chi tiết'); } catch (e) { if (stopFlag) throw e; }
        const ct = [...new Set(dongCT())];
        if (ct.length !== 1) { bo(ct.length ? 'có ' + ct.length + ' dòng PTTT1613 trong phiếu' : 'không thấy dòng PTTT1613 ở danh sách chi tiết'); break; }
        let o = [...ct[0].children].find((td) => visible(td) && !td.querySelector('input')) || ct[0];
        ct[0].style.outline = '3px solid #ff9800';
        clickEl(o);
        const dkLoi = [];
        for (const dk of [{ kind: 'thuốc đi kèm hao phí', menu: '#tcChuyenKhoatoolbarIdtreat_1', frame: 'divDlgTaoPhieuThuoc02D010ifmView', mau: step.thuocDK },
          { kind: 'vật tư đi kèm hao phí', menu: '#tcChuyenKhoatoolbarIdtreat_2', frame: 'divDlgTaoPhieuThuoc02D015ifmView', mau: step.vattuDK }]) {
          if (!dk.mau) { KQ.push(['⚠', 'Phiếu ' + dk.kind + ': chưa chọn mẫu trên bảng – bỏ qua']); log('  ⚠ Phiếu ' + dk.kind + ': chưa chọn mẫu trên bảng – bỏ qua'); continue; }
          const daKe = step.boDK && (docDK()[khoaDK(gioTo)] || {})[dk.kind];
          if (daKe) { KQ.push(['⚠', 'Phiếu ' + dk.kind + ': đã lưu ở lượt trước (' + new Date(daKe).toLocaleTimeString('vi-VN') + ') – không kê lại']); log('  Phiếu ' + dk.kind + ': đã lưu ở lượt trước – không kê lại'); continue; }
          BUOC_TEN = 'Phiếu ' + dk.kind;
          const tDK = Date.now();
          if (await diKem(dk, gioTo)) { KY_SAU.luu++; TO_CHUA_KY = true; } else { dkLoi.push(dk.kind); KY_SAU.loi.push(dk.kind); }
          TG_PHU.push(dk.kind.split(' đi kèm')[0] + ' đi kèm ' + giay(Date.now() - tDK));
          BUOC_TEN = ten;
          if (KY_SAU.daKy) break;
          const ct2 = [...new Set(dongCT())];
          if (ct2.length === 1 && ct2[0] !== ct[0]) { ct[0] = ct2[0]; o = [...ct2[0].children].find((td) => visible(td) && !td.querySelector('input')) || ct2[0]; ct2[0].style.outline = '3px solid #ff9800'; clickEl(o); await sleep(400); }
        }
        if (KY_SAU.daKy) { bo('chưa làm vì tờ điều trị đã ký số. Huỷ ký tờ trên HIS rồi bấm 🩺 Chỉ phiếu PTTT'); break; }
        if (!o.isConnected) { bo('dòng PTTT1613 mất khỏi danh sách sau phiếu đi kèm'); break; }
        clickEl(o);
        const wv = o.ownerDocument.defaultView;
        o.dispatchEvent(new wv.MouseEvent('dblclick', { bubbles: true, cancelable: true, detail: 2, view: wv }));
        log('  nháy đúp dòng PTTT1613');
        let pd2 = null;
        try { pd2 = await choKhung('dlgPTTTifmView', 25000, 'popup Cập nhật phẫu thuật thủ thuật'); } catch (e) { if (stopFlag) throw e; bo('popup Cập nhật phẫu thuật thủ thuật không mở'); break; }
        log('  popup Cập nhật phẫu thuật thủ thuật đã mở');
        await choYen(pd2, 400, 500, 15000);
        await dungBN(pd2, 'Cập nhật phẫu thuật thủ thuật', 1000);
        const loi = [], xong = [];
        if (step.trinhTu) {
          const so = step.trinhTu === 'phai' ? 2 : 1;
          const cbo = qs('#cboMAUPTTT', pd2);
          const dsMauPT = () => (cbo && cbo.tagName === 'SELECT' ? [...cbo.options].filter((x) => x.value !== '' && x.value !== '-1') : []);
          if (cbo) { try { await waitUntil(() => (dsMauPT().length >= 2 ? true : null), 6000, 'danh sách mẫu PTTT'); } catch (e) { if (stopFlag) throw e; } }
          const ops = dsMauPT();
          if (!cbo) loi.push('không thấy ô Trình tự PTTT (#cboMAUPTTT)');
          else if (ops.length < 2) loi.push('ô Trình tự PTTT có ' + ops.length + ' mẫu (cần ít nhất 2)');
          else {
            const op = ops[so - 1];
            await chonOpt(cbo, op.value);
            log('  Trình tự PTTT (' + (so === 1 ? 'Trái' : 'Phải') + '): mẫu số ' + so + ' "' + norm(op.text) + '"');
            await hetHop('chọn mẫu PTTT');
            await choYen(pd2, 400, 600, 15000);
            if (cbo.value === op.value) xong.push('Trình tự ' + (so === 1 ? 'Trái' : 'Phải') + ' (mẫu "' + String(op.text || '').trim().slice(0, 40) + '")'); else loi.push('Trình tự PTTT chưa nhận mẫu số ' + so);
          }
        } else loi.push('chưa chọn Trình tự PTTT trên bảng');
        const bd = congPhut(gioTo, 2);
        if (await ghiGio(pd2, '#txtNGAYPHAUTHUATTHUTHUAT', '#calNGAYPHAUTHUATTHUTHUAT', bd, 'Giờ bắt đầu PTTT', true)) xong.push('bắt đầu ' + bd.split(' ')[1]); else loi.push('không ghi được giờ bắt đầu ' + bd);
        const tgp = qs('#cboTHOIGIAN_PTTT_CBO', pd2);
        const op240 = tgp && tgp.tagName === 'SELECT' ? [...tgp.options].find((x) => x.value === '240' || /^\s*240\b/.test(x.text)) : null;
        if (op240) { await chonOpt(tgp, op240.value); if (tgp.value === op240.value) { xong.push('240 phút'); log('  Thời gian PTTT: 240 phút'); } else loi.push('Thời gian PTTT chưa nhận 240 phút'); }
        else if (tgp && tgp.tagName !== 'SELECT') { setValue(tgp, '240'); await sleep(200); if (String(tgp.value) === '240') xong.push('240 phút'); else loi.push('Thời gian PTTT chưa nhận 240 phút'); }
        else loi.push(tgp ? 'ô Thời gian PTTT không có 240 phút' : 'không thấy ô Thời gian PTTT (#cboTHOIGIAN_PTTT_CBO)');
        for (const [s, sp, nh] of [['#txtBATDAUTHUOCME', '#calBATDAUTHUOCME', 'Giờ bắt đầu thuốc mê'], ['#txtDUTTHUOCME', '#calDUTTHUOCME', 'Giờ dứt thuốc mê']]) {
          const okG = await ghiGio(pd2, s, sp, bd, nh, true);
          if (okG && String((qs(s, pd2) || {}).value || '').includes(bd)) xong.push(nh.charAt(0).toLowerCase() + nh.slice(1) + ' ' + bd.split(' ')[1]); else loi.push('không ghi được ' + nh + ' ' + bd);
        }
        if (step.cdSau) {
          const cs = qs('#txtCHANDOANSAUPHAUTHUAT', pd2);
          if (!cs) loi.push('không thấy ô Chẩn đoán sau PTTT (#txtCHANDOANSAUPHAUTHUAT)');
          else if (cs.disabled) loi.push('HIS khoá ô Chẩn đoán sau PTTT');
          else {
            const cu = String(cs.value || '');
            cs.focus(); setValue(cs, step.cdSau); await sleep(250);
            if (cs.value === step.cdSau) { log('  Chẩn đoán sau PTTT: "' + cu + '" → "' + cs.value + '"'); cs.style.outline = '2px solid #ff9800'; xong.push('chẩn đoán sau PTTT "' + step.cdSau + '"'); }
            else loi.push('ô Chẩn đoán sau PTTT chưa nhận nội dung (đang là "' + cs.value + '")');
          }
        } else KQ.push(['⚠', ten + ': ô Chẩn đoán sau PTTT trên bảng để trống → giữ nội dung HIS']);
        for (const [tk, cb, ma, tn, nhan] of [['#txtTKPHAUTHUATVIEN', '#cboPHAUTHUATVIEN', step.ptv, step.ptvTen, 'PTV/TTV chính'], ['#txtTKPHUMO1', '#cboPHUMO1', step.phu, step.phuTen, 'Phụ'], ['#txtTKMAMAY', '#cboMAMAY', step.maMay, '', 'Mã máy']]) {
          if (!ma) { loi.push('chưa chọn ' + nhan + ' trên bảng'); continue; }
          if (await chonNguoi(pd2, tk, cb, ma, tn, nhan)) xong.push(nhan + ' ' + (tn || ma)); else loi.push('không chọn được ' + nhan + ' ' + (tn ? tn + ' (' + ma + ')' : ma));
        }
        loi.forEach((x) => { KQ.push(['✖', ten + ': ' + x]); log('  ✖ ' + ten + ': ' + x); });
        const O_PT = [['#txtNGAYPHAUTHUATTHUTHUAT', 'giờ bắt đầu'], ['#cboTHOIGIAN_PTTT_CBO', 'thời gian PTTT'], ['#cboPHAUTHUATVIEN', 'PTV/TTV chính'], ['#cboPHUMO1', 'Phụ'], ['#cboMAMAY', 'Mã máy'],
          ['#txtBATDAUTHUOCME', 'Giờ bắt đầu thuốc mê'], ['#txtDUTTHUOCME', 'Giờ dứt thuốc mê'], ['#txtCHANDOANSAUPHAUTHUAT', 'Chẩn đoán sau PTTT']];
        const giaTri = () => O_PT.map(([s]) => { const e = qs(s, pd2); return e && 'value' in e ? String(e.value || '') : ''; });
        await sleep(300);
        const daDien = giaTri();
        const fPT = timKhung('dlgPTTTifmView');
        const anh = qs('#AnhPTTT > a', pd2) || qs('#AnhPTTT', pd2);
        const coAnh = (() => { try { return !!(JSON.parse(GM_getValue('tnt.anh.v1', 'null')) || {}).data; } catch (_) { return false; } })();
        if (!anh) { KQ.push([coAnh ? '✖' : '⚠', ten + ': không thấy thẻ Hình ảnh (#AnhPTTT) – không tải ảnh']); if (coAnh) loi.push('tải ảnh'); }
        else {
          clickEl(anh); log('  mở thẻ Hình ảnh (#AnhPTTT)'); await choYen(pd2, 300, 300, 8000);
          const ra = await taiAnh(pd2, fPT);
          KQ.push([ra.ok && !ra.canh ? '✔' : ra.ok || ra.thieu ? '⚠' : '✖', ten + ': ' + ra.ly]); log('  ' + (ra.ok ? '✔' : '⚠') + ' ' + ra.ly);
          if (!ra.ok && !ra.thieu) loi.push('tải ảnh');
          const tt = qs('#UpdatePTTT > a', pd2) || qs('#UpdatePTTT', pd2);
          if (tt) { clickEl(tt); log('  về thẻ Thông tin PTTT (#UpdatePTTT)'); await choYen(pd2, 300, 300, 8000); } else KQ.push(['⚠', ten + ': không thấy thẻ Thông tin PTTT (#UpdatePTTT)']);
        }
        await hetHop('trước Lưu/Ký & In');
        giaTri().forEach((v, i) => { if (v !== daDien[i]) { loi.push(O_PT[i][1]); KQ.push(['✖', ten + ': ô ' + O_PT[i][1] + ' bị HIS đổi sau khi điền']); log('  ✖ ' + ten + ': ô ' + O_PT[i][1] + ' đổi "' + daDien[i] + '" → "' + v + '"'); } });
        [['#txtNGAYPHAUTHUATTHUTHUAT', 'giờ bắt đầu', bd], ['#txtBATDAUTHUOCME', 'Giờ bắt đầu thuốc mê', bd], ['#txtDUTTHUOCME', 'Giờ dứt thuốc mê', bd], ['#txtCHANDOANSAUPHAUTHUAT', 'Chẩn đoán sau PTTT', step.cdSau]].forEach(([s, nh, dung]) => {
          const v = String((qs(s, pd2) || {}).value || '');
          if (!dung || v.includes(dung) || loi.some((x) => x.includes(nh))) return;
          loi.push(nh); const cau = ten + ': ô ' + nh + ' đang là "' + (v || 'trống') + '", cần "' + dung + '"'; KQ.push(['✖', cau]); log('  ✖ ' + cau);
        });
        const viSao = [loi.length ? 'còn ô lỗi' : '', dkLoi.length ? 'chưa lưu được phiếu ' + dkLoi.join(', ') : ''].filter(Boolean).join('; ');
        if (viSao) { KQ.push(['✖', ten + ': đã điền ' + (xong.join(', ') || '(không ô nào)') + ' – ' + viSao.replace('còn ô lỗi', loi.length === 1 && loi[0] === 'tải ảnh' ? 'ảnh chưa tải được' : 'còn ô lỗi') + ' nên KHÔNG ký, popup để mở cho bạn sửa và ký']); break; }
        const rk = await kyCA(pd2, fPT, { nut: '#btnKyCa', ten: 'Lưu/Ký & In', nhan: 'phiếu PTTT', tuCo: true });
        if (rk.tuChoi) { KQ.push(['✖', ten + ': đã điền ' + xong.join(', ') + ' – chưa ký vì HIS hỏi "' + rk.tuChoi + '" (có chữ xoá / huỷ), script đã bấm Không']); break; }
        if (rk.hong) { KQ.push(['✖', ten + ': đã điền ' + xong.join(', ') + ' – HIS báo "' + rk.hong + '" khi Lưu/Ký & In, kiểm tra bằng mắt']); break; }
        KY_SAU.pttt = !!rk.ok;
        if (rk.ok) HONG = HONG.filter((x) => x !== DV_NGO);
        KQ.push([rk.ok ? '✔' : '⚠', ten + ': đã điền ' + xong.join(', ') + (rk.ok ? ' – đã Lưu/Ký & In (chặn in)' : ' – đã bấm Lưu/Ký & In nhưng không thấy HIS báo thành công, kiểm tra bằng mắt')]);
        break;
      }
      case 'xongPDT': {
        while (KY_OK_AT && Date.now() - KY_OK_AT < 2500) await sleep(100);
        KQ.push(['⏱', tomTatGio()]);
        log('  ===== Tóm tắt lượt chạy =====');
        KQ.forEach(([a, b]) => log('  ' + a + ' ' + b));
        log('  ✔ xong – phiếu thuốc, vật tư không ký; phiếu PTTT script ký CA – kết thúc');
        try { HAD.emit('ketQua', { ok: !KQ.some((x) => x[0] === '✖'), xong: true, kq: KQ.slice() }); } catch (_) {}
        break;
      }
      case 'pdtIn': {
        const val = String(step.value == null ? '' : step.value).trim();
        if (!val) break;
        const el = moO(step, popup);
        if (!el && step.key === 'tgChiDinh') throw new Error('không thấy ô TG chỉ định trên phiếu – dừng, chưa lưu');
        if (!el) { log('  ⚠ không thấy ô "' + step.label + '" trên phiếu → bỏ qua (gửi ID ô này nếu cần)'); KQ.push(['⚠', 'Tờ điều trị: không thấy ô "' + step.label + '" trên phiếu – chưa điền']); break; }
        if (el.ownerDocument === document) throw new Error('Ô ' + step.label + ' nằm ở trang chủ, không phải popup');
        let v = val;
        if (step.key === 'tgChiDinh' && /\d{1,2}:\d{2}:\d{2}/.test(el.value || '') && !/\d{1,2}:\d{2}:\d{2}/.test(v)) v += ':00';
        const before = el.value;
        el.focus(); setValue(el, v);
        await sleep(60);
        if (el.value !== v) { log('  ' + step.label + ' bị ghi đè thành "' + el.value + '", điền lại'); setValue(el, v); }
        log('  ' + step.label + ': "' + String(before).slice(0, 40) + '" → "' + String(el.value).slice(0, 60) + '"');
        DA_DIEN.push({ step, el, v });
        el.style.outline = '2px solid #ff9800';
        break;
      }
      case 'click': {
        if (step.hoverMenu) { await clickMenuItem(step); break; }
        const el = step.selector && step.text ? await waitUntil(() => qs(step.selector, popup) || byText(step.text, popup), CONFIG.timeout, step.selector + ' / "' + [].concat(step.text)[0] + '"')
                 : step.selector ? await waitUntil(() => (step.global ? qsVisible(step.selector) : qs(step.selector, popup)), CONFIG.timeout * (step.global ? 2 : 1), step.selector)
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
            log('  ⚠ ' + code + ': không nhập được sau 2 lượt → xoá ô, bỏ qua mã này'); KQ.push(['⚠', 'Chẩn đoán kèm theo: không nhập được mã ' + code]);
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
        prevMabn = maOfDoc(prevDoc);
      }
    } catch (_) { }

    if (cfg.open && cfg.open.treat) {
      await openTreat(cfg);
    } else if (cfg.open) {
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
      const mabn = maOfDoc(d);
      if (!mabn) return !!cfg.noMaMs && Date.now() - waitStart > cfg.noMaMs;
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

    TG_DAU = Date.now() - TG_T0;
    for (const s of cfg.afterSteps || []) {
      if (stopFlag) throw new Error('Đã dừng');
      if (s.disabled) { log('  (đang tắt) bỏ qua bước ' + s.type + ' ' + (s.selector || '')); continue; }
      log('  ' + (s.label ? '[' + s.label + '] ' : 'tiếp theo: ') + s.type + ' ' + (s.selector || s.text || ''));
      const before = s.discover ? snapPopups() : null;
      BUOC_TEN = tenBuoc(s) || BUOC_TEN;
      const tB = Date.now();
      await runStep(s, scope);
      ghiGiay(s, Date.now() - tB);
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
    startAutoConfirm(); moLuot();
    const runList = async (list) => {
      for (const st of list) {
        if (stopFlag) throw new Error('Đã dừng');
        log('  [' + (st.label || st.type) + '] ' + st.type + ' ' + (st.selector || ''));
        BUOC_TEN = tenBuoc(st) || BUOC_TEN;
        const tB = Date.now();
        await runStep(st, null);
        ghiGiay(st, Date.now() - tB);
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
      tatGac(); hadError = true; if (!cancelFlag) { log('✖ ' + e.message); diagnose(); baoDung(e); } else if (KQ.length) baoDung({ message: 'bạn bấm huỷ' });
    } finally {
      running = false; stopAutoConfirm(); tatGac();
      userPause = false; if (blobBlockOn()) { setBlobBlock(false); log('🚫 TẮT chặn tab onehealth2 (nhiệm vụ kết thúc)'); }
      setState(cancelFlag ? 'idle' : stopFlag || hadError ? 'err' : 'ok');
      if (cancelFlag) { log('■ Đã huỷ bỏ. Bấm lại nhiệm vụ này = chạy lại từ đầu (khoá chéo vẫn tính từ lần bấm đầu).'); heldPrints.length = 0; paused = false; userPause = false; }
      holdPrint = false;
    }
  }

  function baoDung(e) {
    try { KQ.push(['✖', 'Dừng lượt: ' + e.message]); if (TO_CHUA_KY) KQ.push(['⚠', 'Tờ điều trị: đã lưu nhưng CHƯA ký số']); if (TG_T0) KQ.push(['⏱', tomTatGio()]); log('  ===== Tóm tắt lượt chạy ====='); KQ.forEach(([a, b]) => log('  ' + a + ' ' + b)); HAD.emit('ketQua', { ok: false, xong: false, kq: KQ.slice() }); } catch (_) {}
  }
  async function runAll() {
    if (running) return;
    const bad = validatePanel();
    if (bad) { log('✖ ' + bad + ' → chưa chạy'); setState('err'); menu.style.display = 'block'; placeMenu(); return; }
    running = true; stopFlag = false; cancelFlag = false;
    let hadError = false;
    setState('run');
    holdPrint = true; heldPrints.length = 0;
    startAutoConfirm(); moLuot();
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
        catch (e) { tatGac(); hadError = true; if (!cancelFlag) { log('✖ ' + cfg.id + ': ' + e.message); diagnose(); baoDung(e); } else if (KQ.length) baoDung({ message: 'bạn bấm huỷ' }); if (stopFlag) break; }
        await sleep(CONFIG.popupDelay);
      }
      log(stopFlag ? '■ Đã dừng.' : '=== Hoàn tất ===');
    } finally {
      running = false; stopAutoConfirm(); tatGac();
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
      var soMang = 0, demMang = function (k) { soMang = Math.max(0, soMang + k); document.documentElement.setAttribute('data-' + NS + '-mang', String(soMang)); };
      demMang(0);
      try {
        var cuMo = window.jQuery && Number(window.jQuery.active) || 0;
        if (cuMo > 0) { demMang(cuMo); var luc = Date.now(), iv = setInterval(function () { if (!(window.jQuery.active > 0) || Date.now() - luc > 10000) { clearInterval(iv); demMang(-cuMo); } }, 80); }
      } catch (_) {}
      XMLHttpRequest.prototype.send = function (b) {
        var hetRoi = false, het = function () { if (!hetRoi) { hetRoi = true; demMang(-1); } };
        demMang(1); this.addEventListener('loadend', het);
        if (diagOn()) {
          var x = this, ten = tenLenh(x.__hadU, b), t0 = Date.now();
          send({ log: '  📡 [' + khung() + '] gửi ' + (x.__hadM || '') + ' ' + ten });
          x.addEventListener('loadend', function () {
            var tl = ''; try { tl = ngan(x.responseText, 140); } catch (_) {}
            send({ log: '  📡 [' + khung() + '] ' + ten + ' → ' + (x.status || 'KHÔNG trả lời / bị huỷ') + ' sau ' + ((Date.now() - t0) / 1000).toFixed(1) + 's' + (tl ? ': ' + tl : '') });
          });
        }
        try { return XS.apply(this, arguments); } catch (e) { het(); throw e; }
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

  const FIELD_SEL = {};
  const PDT_FIELDS = [
    ['tgChiDinh', '#spTHOIGIANCHIDINH, #txtTHOIGIANCHIDINH, #txtTGCHIDINH, #txtNGAYCHIDINH, #txtTHOIGIAN_CHIDINH', ['TG chỉ định'], 0],
    ['mach', '#txtMACH, #txtKHAMBENH_MACH', ['Mạch'], 0],
    ['nhietDo', '#txtNHIETDO, #txtKHAMBENH_NHIETDO', ['Nhiệt độ'], 0],
    ['haHigh', '#txtHUYETAP_HI, #txtHUYETAP_HIGH, #txtHUYETAP1, #txtKHAMBENH_HUYETAP_HIGH', ['Huyết áp'], 0],
    ['haLow', '#txtHUYETAP_LOW, #txtHUYETAP2, #txtKHAMBENH_HUYETAP_LOW', ['Huyết áp'], 1],
    ['nhipTho', '#txtNHIPTHO, #txtKHAMBENH_NHIPTHO', ['Nhịp thở'], 0],
    ['canNang', '#txtCANNANG, #txtKHAMBENH_CANNANG', ['Cân nặng'], 0],
    ['chieuCao', '#txtCHIEUCAO, #txtKHAMBENH_CHIEUCAO', ['Chiều cao'], 0],
    ['spo2', '#txtSPO2, #txtKHAMBENH_SPO2', ['SPO2', 'SpO2'], 0],
    ['soTo', '#txtSOTODIEUTRI, #txtSOTO', ['Số tờ điều trị'], 0],
    ['clcr', '#txtCLCR, #txtCHISOCLCR', ['Chỉ số CLCR'], 0],
    ['egfr', '#txtEGFR, #txtCHISOEGFR', ['Chỉ số eGFR'], 0],
    ['dienBien', '#txtDIENBIENBENH', ['Diễn biến bệnh'], 0],
    ['toanThan', '#txtKHAMTOANTHAN', ['Khám toàn thân'], 0],
    ['boPhan', '#txtKHAMBOPHAN', ['Khám bộ phận'], 0],
    ['yhct', '#txtKHAMYHCT', ['Khám YHCT'], 0],
    ['phcn', '#txtKHAMPHCN', ['Khám PHCN'], 0],
    ['giaiDoan', '#txtGIAIDOANBENH', ['Giai đoạn bệnh'], 0],
    ['kqCls', '#txtKETQUACLS', ['Kết quả CLS'], 0],
    ['dvHuy', '#txtDICHVUYEUCAUHUY', ['Dịch vụ yêu cầu hủy', 'Dịch vụ yêu cầu huỷ'], 0],
    ['cdPhanBiet', '#txtCHANDOANPHANBIET', ['Chẩn đoán phân biệt'], 0],
    ['xuLy', '#txtXULY, #txtXULYTHEODOI', ['Xử lý'], 0],
    ['ghiChu', '#txtGHICHU', [], 0],
    ['ghiChuChinh', '#txtGHICHU_BENHCHINH', ['Ghi chú bệnh chính'], 0],
    ['ghiChuKem', '#txtGHICHU_BENHKEMTHEO', ['Ghi chú bệnh kèm theo'], 0],
  ];
  const TIENSU = [];
  const KIEU = [
    { n: 1, ten: 'Tờ điều trị: Lưu phiếu → Dịch vụ (Ký,Lưu&In) → Thuốc, Vật tư (Lưu F3) → phiếu PTTT → Ký số tờ' },
  ];
  const MO_PDT = 'Điều trị → Tạo phiếu điều trị → đối chiếu Mã BN / Tên BN trong popup (lệch thì dừng)';
  const KIEU_BUOC = {
    1: { tag: '▶ trọn kịch bản', b: [MO_PDT, 'Điền các ô khung giữa, TG chỉ định', 'Lưu phiếu điều trị → HIS báo thành công → đối chiếu lại BN',
      'Có tick dịch vụ: Dịch vụ → giờ chỉ định → tick → đối chiếu BN → Ký,Lưu&In (ký số CA) → đóng popup', 'Có mẫu thuốc: Tạo phiếu thuốc → giờ → ĐT mẫu → nhấp đúp đúng tên → Lưu (F3) → đóng',
      'Có mẫu vật tư: Tạo phiếu vật tư → giờ → Mẫu VT → nhấp đúp đúng tên → Lưu (F3) → đóng', 'Không tick PTTT1613: Ký số & Lưu tờ (CA tự điền) → Đóng. Có tick: Lưu & Đóng, để ký sau cùng',
      'Có tick PTTT1613: thẻ PTTT → phiếu trùng giờ tờ → thuốc, VT đi kèm (Kho Thận, giờ tờ) → nháy đúp PTTT1613 → Trình tự, giờ bắt đầu (+2 phút), 240 phút, giờ mê (= giờ bắt đầu PTTT), chẩn đoán sau PTTT, PTV chính, Phụ, Mã máy → ảnh → Lưu/Ký & In', 'Có tick PTTT1613: thẻ Điều trị → nháy đúp đúng tờ → đối chiếu BN, giờ → Ký số & Lưu → Đóng', 'Tóm tắt ✔/⚠/✖'] },
  };
  const KQ = [];
  const TG = [], TG_PHU = []; let TG_T0 = 0, TG_DAU = 0;
  const giay = (ms) => Math.max(1, Math.round(ms / 1000)) + 's';
  const tenBuoc = (s) => ({ luuOK: 'Lưu tờ', dichVu: 'Dịch vụ', phieuThuoc: s.kind === 'thuốc' ? 'Phiếu thuốc' : 'Phiếu vật tư', kyTo: 'Ký tờ', kyToSau: 'Ký tờ', dongTo: 'Đóng tờ', pttt: 'Phiếu PTTT' }[s.type] || '');
  function moLuot() { KQ.length = 0; TG.length = 0; TG_PHU.length = 0; TG_T0 = Date.now(); TG_DAU = 0; HOP_GIU = 0; HOP_CU = { t: '', at: 0 }; KY_OK_AT = 0; BUOC_TEN = ''; TO_CHUA_KY = false; HONG = []; DA_DIEN.length = 0; batGac(); }
  function ghiGiay(s, ms) { const n = tenBuoc(s); if (!n) return; TG.push([n, ms]); log('  ⏱ ' + n + ': ' + (ms / 1000).toFixed(1) + ' giây'); }
  function tomTatGio() {
    return 'Tổng ' + giay(Date.now() - TG_T0) + ': ' + [TG_DAU ? 'mở & điền tờ ' + giay(TG_DAU) : '', ...TG.filter((x) => x[1] >= 1000).map(([n, m]) => n + ' ' + giay(m) + (n === 'Phiếu PTTT' && TG_PHU.length ? ' (gồm ' + TG_PHU.join(', ') + ')' : ''))].filter(Boolean).join(' · ');
  }
  let CHO_PHEP = null;
  let HONG = [];
  const DV_NGO = 'Dịch vụ (chưa rõ đã ký chưa)', DA_DIEN = [];
  let KY_SAU = { so: '', luu: 0, loi: [], pttt: false, daKy: false };
  let TO_CHUA_KY = false;
  const laToDaKy = (t) => /phieu dieu tri.*(da|duoc) k[iy] so/.test(boDauE(t));
  const soPhieu = (s) => (String(s || '').match(/(?:^|[^A-Za-z0-9])([A-Z]{1,4}\d{6,})(?!\d)/) || [])[1] || '';
  let DV_OK = false;
  const K_NV = 'tnt.nv.v1', NV_PTV = [], NV_PHU = [];
  function themNV(loai, ma, ten) {
    const ds = loai === 'phu' ? NV_PHU : NV_PTV, c = ds.find((x) => x[0] === ma);
    if (c) { if (!ten || c[1] === ten) return; c[1] = ten; } else ds.push([ma, ten || '']);
    luuNV();
  }
  const luuNV = () => GM_setValue(K_NV, JSON.stringify({ ptv: NV_PTV, phu: NV_PHU }));
  function boNV(loai, ma) { const ds = loai === 'phu' ? NV_PHU : NV_PTV, i = ds.findIndex((x) => x[0] === ma); if (i >= 0) { ds.splice(i, 1); luuNV(); } }
  try {
    const o = JSON.parse(GM_getValue(K_NV, '{}')) || {}, sach = (a) => (Array.isArray(a) ? a.filter((x) => Array.isArray(x) && x[0]) : []);
    NV_PTV.push(...sach(o.ptv)); NV_PHU.push(...sach(o.phu));
    (JSON.parse(GM_getValue('dtnt.lines.v1', '[]')) || []).forEach((l) => { if (l && l.ptv) themNV('ptv', l.ptv, ''); if (l && l.phu) themNV('phu', l.phu, ''); });
  } catch (_) {}
  const MA_MAY = ['MT.1.2SXA3X63', 'MT.1.2SXA3X60', 'MT.1.2SXA3ZE8', 'MT.1.2SXA3X61', 'MT.1.2SXA3X5Z', 'MT.1.2SXA3ZE9', 'MT.1.2SXA3ZE6', 'MT.1.2SXA3ZE7', 'MT.1.2SXA3ZDL', 'MT.1.2SXA3X62'];
  const cloneJ = (o) => JSON.parse(JSON.stringify(o));
  function stepLists(p) {
    const out = [];
    (p.popups || []).forEach((po) => ['steps', 'afterSteps', 'endSteps'].forEach((k) => { if (Array.isArray(po[k])) out.push([po, k]); }));
    if (Array.isArray(p.home)) out.push([p, 'home']);
    return out;
  }
  const PDT = { id: 'divDlgPhieuDieuTriifmView', srcMatch: 'NGT02K015_PhieuDT', open: { treat: true },
                readySelector: '#txtDIENBIENBENH', noMaMs: 4000, sign: false, noWaitClose: true };
  const PDT_STEPS = () => [
    { type: 'kqMoi', label: 'B0' },
    { type: 'checkBN', label: 'B1' },
    ...PDT_FIELDS.map(([key, sel, lbl, idx]) => ({ type: 'pdtIn', label: lbl[0] + (idx ? ' (ô ' + (idx + 1) + ')' : ''), key, selector: sel, lbl, lblIdx: idx, value: '' })),
    { type: 'icdTK', label: 'Chẩn đoán chính', icdChinh: true, tk: '#txtTKMACHANDOAN', cbo: '#cboMACHANDOAN', value: '' },
    { type: 'comboMulti', label: 'Chẩn đoán kèm theo', icdKem: true, selector: '#txtMACHANDOAN_KEMTHEO, #txtMACHANDOANRAVIEN_KEMTHEO', lbl: ['Chẩn đoán kèm theo'], lblIdx: 0, values: [] },
  ];
  TPL.length = 0;
  TPL[1] = { name: 'Tờ điều trị – chạy trọn kịch bản', print: false, popups: [ Object.assign({}, PDT, { steps: PDT_STEPS(), afterSteps: [
    { type: 'luuOK', label: 'B8', selector: '#btnLuu', timeout: 20000 },
    { type: 'checkBN', label: 'B8.2' },
    { type: 'dichVu', label: 'B9', clsOnly: true, tg: '' },
    { type: 'checkBN', label: 'B9.9', clsOnly: true },
    { type: 'phieuThuoc', label: 'B10', thuoc: true, kind: 'thuốc', btn: '#toolbarIdbtndrug', btnText: ['Thuốc'], menu: '#toolbarIddrug_1', menuText: ['tạo phiếu thuốc'], frame: 'divDlgTaoPhieuThuoc02D010ifmView', mau: '', tg: '' },
    { type: 'phieuThuoc', label: 'B11', vattu: true, kind: 'vật tư', btn: '#toolbarIdVTbtndrug', btnText: ['Vật tư'], menu: '#toolbarIdVTdrug_1', menuText: ['tạo phiếu vật tư'], frame: 'divDlgTaoPhieuThuoc02D015ifmView', mau: '', tg: '' },
    { type: 'kyTo', label: 'B12' },
    { type: 'dongTo', label: 'B13' },
    { type: 'pttt', label: 'B14', pttt: true, tgTo: '' },
    { type: 'kyToSau', label: 'B14.5', kySau: true, tgTo: '' },
    { type: 'xongPDT', label: 'B15' },
  ] }) ] };

  function kieuInfo(n) {
    const p = TPL[n];
    return { kham: !!p, cls: n === 1, icd: !!p, icdBatBuoc: false, ha: !!p, bp: false, hoiBenh: false, mau: '', canQT: false };
  }
  function tplData() { return {}; }
  function seeds() {
    return [
      { no: 1, name: 'Tờ điều trị mẫu', kieu: 1, data: {}, cls: [], thuocMau: '', vattuMau: '', bn: null },
    ];
  }
  function buildPTTT(line, f, canh, boDK) {
    const p = buildProfile(Object.assign({}, line, { cls: ['PTTT1613'], thuocMau: '', vattuMau: '' }), f, canh);
    const po = p.popups[0], b = po.afterSteps.find((s) => s.type === 'pttt'), x = po.afterSteps.find((s) => s.type === 'xongPDT'), ky = po.afterSteps.find((s) => s.type === 'kyToSau');
    b.boDK = !!boDK;
    p.popups = []; p.home = [{ type: 'kqMoi', label: 'B0', rieng: true, canh: canh || [] }, b, Object.assign(ky, { rieng: true }), x];
    return p;
  }
  const daKeDK = (bn, tg) => { const m = String(tg || '').match(/^(\d{1,2}\/\d{1,2}\/\d{4})\s+(\d{1,2}):(\d{2})/); return m ? Object.keys(docDK()[khoaNguoi(bn) + '|' + m[1] + ' ' + m[2].padStart(2, '0') + ':' + m[3]] || {}) : []; };
  function buildProfile(line, f, canh) {
    const base = TPL[1];
    if (!base) throw new Error('không có kiểu chạy số ' + line.kieu);
    const p = cloneJ(base);
    p.name = line.name || base.name;
    p.vaoKham = false;
    const thuoc = String(line.thuocMau || '').trim(), vattu = String(line.vattuMau || '').trim();
    const coCls = (line.cls || []).length > 0;
    const coPttt = (line.cls || []).includes('PTTT1613');
    stepLists(p).forEach(([o, k]) => {
      o[k] = o[k].filter((s) => {
        if (s.type === 'kqMoi') s.canh = canh || [];
        if (s.key) s.value = String(f[s.key] == null ? '' : f[s.key]).trim();
        if (s.icdChinh) { s.value = String(f.icdChinh || '').trim().toUpperCase(); if (!s.value) return false; }
        if (s.icdKem) { s.values = String(f.icdKem || '').split(/[,;\s]+/).map((x) => x.trim().toUpperCase()).filter(Boolean); if (!s.values.length) return false; }
        if (s.clsOnly && !coCls) return false;
        if (s.thuoc) { if (!thuoc) return false; s.mau = thuoc; s.tg = String(line.thTg || '').trim(); }
        if (s.vattu) { if (!vattu) return false; s.mau = vattu; s.tg = String(line.thTg || '').trim(); }
        if (s.type === 'kyTo' && coPttt) return false;
        if (s.type === 'kyTo' || s.type === 'luuOK') s.tgTo = String(f.tgChiDinh || '').trim();
        if (s.type === 'dongTo') s.luuDong = coPttt;
        if (s.kySau) { if (!coPttt) return false; s.tgTo = String(f.tgChiDinh || '').trim(); }
        if (s.type === 'dichVu') { s.tg = ''; s.chonKhoa = DV_THAN.map((x) => x[0]).filter((x) => (line.cls || []).includes(x)); }
        if (s.pttt) {
          if (!coPttt) return false;
          s.tgTo = String(f.tgChiDinh || '').trim();
          s.ptv = String(line.ptv || '').trim(); s.phu = String(line.phu || '').trim(); s.maMay = String(line.maMay || '').trim();
          s.trinhTu = line.trinhTu === 'phai' ? 'phai' : line.trinhTu === 'trai' ? 'trai' : '';
          s.ptvTen = (NV_PTV.find((x) => x[0] === s.ptv) || [])[1] || ''; s.phuTen = (NV_PHU.find((x) => x[0] === s.phu) || [])[1] || '';
          s.thuocDK = String(line.thuocDK || '').trim(); s.vattuDK = String(line.vattuDK || '').trim();
          s.cdSau = String(line.cdSau || '').trim();
        }
        return true;
      });
    });
    return p;
  }

  const boDauE = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').replace(/\s+/g, ' ').trim().toLowerCase();
  const laO = (e) => {
    if (!e || !visible(e)) return false;
    if (e.tagName === 'TEXTAREA' || e.tagName === 'SELECT') return true;
    if (e.tagName !== 'INPUT') return false;
    const t = String(e.type || 'text').toLowerCase();
    return !['hidden', 'button', 'submit', 'checkbox', 'radio', 'image', 'file', 'reset'].includes(t);
  };
  function findByLabel(doc, kws, idx) {
    if (!doc || !doc.querySelectorAll) return null;
    const keys = (kws || []).map(boDauE).filter(Boolean);
    if (!keys.length) return null;
    const ctrls = [...doc.querySelectorAll('input, textarea, select')].filter(laO);
    for (const c of ctrls) { const ph = boDauE(c.getAttribute('placeholder')); if (ph && keys.some((k) => ph === k || ph.startsWith(k))) return idx ? null : c; }
    const labels = [...doc.querySelectorAll('label, td, th, span, div, b, strong, p')].filter((n) => {
      if (!visible(n) || n.querySelector('input, textarea, select')) return false;
      const t = boDauE(n.textContent).replace(/\(\*\)/g, '').replace(/[:*]/g, '').trim();
      return t && t.length <= 40 && keys.some((k) => t === k || t.startsWith(k));
    });
    for (const lb of labels) {
      const sau = ctrls.filter((c) => !lb.contains(c) && (lb.compareDocumentPosition(c) & 4));
      if (sau[idx || 0]) return sau[idx || 0];
    }
    try {
      const tw = doc.createTreeWalker(doc.body, 4);
      for (let n = tw.nextNode(); n; n = tw.nextNode()) {
        const t = boDauE(n.nodeValue).replace(/\(\*\)/g, '').replace(/[:*]/g, '').trim();
        if (!t || t.length > 40 || !keys.some((k) => t === k || t.startsWith(k))) continue;
        if (n.parentElement && !visible(n.parentElement)) continue;
        const sau = ctrls.filter((c) => n.compareDocumentPosition(c) & 4);
        if (sau[idx || 0]) return sau[idx || 0];
      }
    } catch (_) {}
    return null;
  }
  let lblSo = 0;
  function moO(step, scope) {
    let el = null;
    for (const s1 of String(step.selector || '').split(',').map((x) => x.trim()).filter(Boolean)) {
      try { el = qs(s1, scope); } catch (_) { el = null; }
      if (!el) continue;
      if (laO(el)) return el;
      const trong = [...el.querySelectorAll('input, textarea, select')].find(laO);
      if (trong) { log('  (' + s1 + ' → ô bên trong ' + (trong.id ? '#' + trong.id : '<' + trong.tagName.toLowerCase() + '>') + ')'); return trong; }
    }
    el = findByLabel(scope && scope.nodeType === 9 ? scope : (scope && scope.ownerDocument) || document, step.lbl, step.lblIdx || 0);
    if (el) {
      const k = 'o' + (++lblSo);
      el.setAttribute('data-dtnt-o', k);
      log('  (tìm theo nhãn "' + (step.lbl || [])[0] + '"' + ((step.lblIdx || 0) ? ' – ô ' + ((step.lblIdx || 0) + 1) : '') + ': ' + (el.id ? '#' + el.id : '<' + el.tagName.toLowerCase() + '>') + ')');
    }
    return el;
  }
  function maOfDoc(d) {
    const e = qs('#txtMABENHNHAN, #txtMABN, #txtMA_BENHNHAN', d) || findByLabel(d, ['Mã BN', 'Mã bệnh nhân'], 0);
    return e ? String(e.value || e.textContent || '').trim() : '';
  }
  function tenOfDoc(d) {
    const e = qs('#txtTENBENHNHAN, #txtHOTEN, #txtTENBN', d) || findByLabel(d, ['Tên BN', 'Họ tên', 'Tên bệnh nhân'], 0);
    return e ? String(e.value || e.textContent || '').trim() : '';
  }
  async function openTreat(cfg) {
    if (findPopup(cfg)) { log('  popup Tạo phiếu điều trị đang mở sẵn'); return; }
    const $p = (() => { try { const w = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window; return w.jQuery || w.$; } catch (_) { return null; } })();
    const btn = await waitUntil(() => qsVisible('#toolbarIdbtnTreat'), CONFIG.timeout, 'nút Điều trị (#toolbarIdbtnTreat)');
    const liVis = () => qsVisible('#toolbarIdtreat_1 > a') || qsVisible('#toolbarIdtreat_1');
    if (!liVis()) {
      log('  bấm menu Điều trị (#toolbarIdbtnTreat)');
      clickEl(btn); await sleep(450);
      if (!liVis()) {
        const grp = btn.closest('.btn-group, .dropdown, li'); if (grp) grp.classList.add('open');
        try { if ($p && $p(btn).dropdown) $p(btn).dropdown('toggle'); } catch (_) {}
        await sleep(300);
      }
    }
    const li = qsVisible('#toolbarIdtreat_1') || document.querySelector('#toolbarIdtreat_1');
    const a = qsVisible('#toolbarIdtreat_1 > a') || document.querySelector('#toolbarIdtreat_1 > a') || byText(['tạo phiếu điều trị']);
    if (!li && !a) throw new Error('không thấy mục "Tạo phiếu điều trị" (#toolbarIdtreat_1)');
    log('  chọn "Tạo phiếu điều trị" (#toolbarIdtreat_1)');
    if (li && $p) { try { $p(li).trigger('tap'); } catch (_) {} }
    await sleep(700);
    if (!findPopup(cfg)) {
      if (a && $p) { try { $p(a).trigger('tap'); } catch (_) {} }
      if (a) clickEl(a); else if (li) clickEl(li);
    }
    const t0 = Date.now(); let tHop = t0;
    while (Date.now() - t0 < 120000) {
      if (stopFlag) throw new Error('Đã dừng');
      if (findPopup(cfg)) return;
      if (visibleConfirm()) tHop = Date.now();
      else if (Date.now() - tHop > 15000) throw new Error('popup Tạo phiếu điều trị không mở sau 15 giây (đã chọn BN trên lưới chưa?)');
      await sleep(150);
    }
    throw new Error('quá 2 phút chưa thấy popup Tạo phiếu điều trị');
  }

  HAD.engine = {
    KIEU, KIEU_LOCK, KIEU_BUOC, CLS_LIST, CLS_COMMON, CLS_396K, clsGroup, TPL, maOfDoc, tenOfDoc, lechMa, kq: () => KQ.slice(), NV_PTV, NV_PHU, MA_MAY, themNV, boNV, daChay,
    kieuInfo, seeds, build: buildProfile, buildPTTT, daKeDK, tplData, ICD_NAME,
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

  } catch (e) { console.error('[Thận Nhân Tạo] MODULE B – BỘ MÁY DÒNG VIỆC (P105) lỗi:', e); }

  try {
(function () {
  'use strict';
  const UW = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;
  const K_LINES = 'dtnt.lines.v1', K_UI = 'dtnt.ui.v1', K_CAU = 'dtnt.ca.user.v1';
  const K_CA_USER = 'hisad.ca.user.v1', SS_CA_PWD = 'hisad.ca.pwd.session';
  const caMK = () => { try { return sessionStorage.getItem(SS_CA_PWD) || ''; } catch (_) { return ''; } };
  const readJSON = (k, d) => { try { const v = GM_getValue(k, ''); return v ? JSON.parse(v) : d; } catch (_) { return d; } };
  const writeJSON = (k, v) => GM_setValue(k, JSON.stringify(v));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const boDau = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').replace(/\s+/g, ' ').trim().toLowerCase();
  const sach = (s) => String(s == null ? '' : s).replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
  const pad2 = (n) => String(n).padStart(2, '0');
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
  const homNayS = () => { const d = nowHIS(); return pad2(d.getDate()) + '/' + pad2(d.getMonth() + 1) + '/' + d.getFullYear(); };
  const gioCua = (t) => { const m = String(t || '').match(/(\d{1,2}:\d{2})\s*$/); return m ? m[1].padStart(5, '0') : ''; };
  const bayGio = () => { const d = nowHIS(); return pad2(d.getDate()) + '/' + pad2(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()); };
  const $id = (id) => document.getElementById(id);
  function chuanGio(v) {
    let t = String(v || '').trim().toLowerCase().replace(/\s+/g, '');
    if (!t) return null;
    let h, m;
    let k = t.match(/^(\d{1,2})[:h.](\d{1,2})?$/);
    if (k) { h = +k[1]; m = k[2] == null || k[2] === '' ? 0 : +k[2]; if (k[2] && k[2].length === 1) m *= 10; }
    else if (/^\d{1,4}$/.test(t)) {
      if (t.length <= 2) { h = +t; m = 0; } else { h = +t.slice(0, t.length - 2); m = +t.slice(-2); }
    } else return null;
    if (!(h >= 0 && h <= 23 && m >= 0 && m <= 59)) return null;
    return pad2(h) + ':' + pad2(m);
  }
  function chuanNgay(v) {
    const t = String(v || '').trim().replace(/\s+/g, '');
    if (!t) return null;
    const nay = nowHIS();
    let d, mo = nay.getMonth() + 1, y = nay.getFullYear();
    let k = t.match(/^(\d{1,2})[\/.\-](\d{1,2})(?:[\/.\-](\d{2}|\d{4}))?$/);
    if (k) { d = +k[1]; mo = +k[2]; if (k[3]) y = k[3].length === 2 ? 2000 + +k[3] : +k[3]; }
    else if (/^\d+$/.test(t)) {
      if (t.length <= 2) d = +t;
      else if (t.length === 4) { d = +t.slice(0, 2); mo = +t.slice(2); }
      else if (t.length === 6) { d = +t.slice(0, 2); mo = +t.slice(2, 4); y = 2000 + +t.slice(4); }
      else if (t.length === 8) { d = +t.slice(0, 2); mo = +t.slice(2, 4); y = +t.slice(4); }
      else return null;
    } else return null;
    const x = new Date(y, mo - 1, d);
    if (x.getFullYear() !== y || x.getMonth() !== mo - 1 || x.getDate() !== d) return null;
    return pad2(d) + '/' + pad2(mo) + '/' + y;
  }
  function gioNhanh(el) {
    const lam = () => { if (!el.value.trim()) { el.style.outline = ''; return; } const g = chuanGio(el.value); if (g) { el.value = g; el.style.outline = ''; el.title = ''; } else { el.style.outline = '2px solid #d50000'; el.title = 'Giờ không đúng – gõ 1600, 730, 16 hoặc 16:00'; } };
    el.addEventListener('blur', lam); el.addEventListener('keydown', (e) => { if (e.key === 'Enter') lam(); });
    return el;
  }
  function ngayNhanh(el) {
    const lam = () => { if (!el.value.trim()) { el.style.outline = ''; return; } const n = chuanNgay(el.value); if (n) { el.value = n; el.style.outline = ''; el.title = ''; } else { el.style.outline = '2px solid #d50000'; el.title = 'Ngày không đúng – gõ 2412, 24 hoặc 24/12/2026'; } };
    el.addEventListener('blur', lam); el.addEventListener('keydown', (e) => { if (e.key === 'Enter') lam(); });
    return el;
  }
  function h(tag, attrs, ...kids) {
    const e = document.createElement(tag);
    Object.entries(attrs || {}).forEach(([k, v]) => {
      if (v == null || v === false) return;
      if (k === 'style') e.style.cssText = v;
      else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? '' : v);
    });
    kids.flat().forEach((c) => { if (c == null || c === false) return; e.append(c.nodeType ? c : document.createTextNode(String(c))); });
    return e;
  }
  const logLines = [];
  function log(m) {
    const line = new Date().toLocaleTimeString('vi-VN') + ' ' + m;
    logLines.push(line); if (logLines.length > 400) logLines.shift();
    try { console.log('[Thận Nhân Tạo] ' + m); } catch (_) {}
    const ll = $id('hisad-log-line'); if (ll) ll.textContent = m;
  }
  HAD.on('elog', (m) => { const ll = $id('hisad-log-line'); if (ll) ll.textContent = m; });

  function injectStyles() {
    if ($id('hisad-style')) return;
    const css = `
      #hisad-fab { position:fixed; z-index:2147482500; right:14px; bottom:14px; background:#00695c; color:#fff; border:2px solid #fff;
        border-radius:8px; padding:7px 12px; font:bold 13px/1.3 Arial,sans-serif; box-shadow:0 3px 10px rgba(0,0,0,.35); cursor:pointer; user-select:none; }
      .hisad-btn { border:none; border-radius:4px; padding:5px 9px; font:bold 12px Arial,sans-serif; cursor:pointer; color:#fff; background:#1976d2; }
      .hisad-btn:hover { filter:brightness(1.08); }
      .hisad-btn:disabled { opacity:.5; cursor:not-allowed; }
      .hisad-btn-green { background:#2e7d32; } .hisad-btn-orange { background:#ef6c00; } .hisad-btn-red { background:#c62828; }
      .hisad-btn-light { background:#eceff1; color:#263238; border:1px solid #b0bec5; }
      .hisad-btn-sm { padding:3px 7px; font-size:11px; }
      #hisad-overlay { position:fixed; inset:0; z-index:2147482600; background:rgba(0,0,0,.45); display:none; align-items:center; justify-content:center; padding:10px; box-sizing:border-box; }
      #hisad-modal { background:#f5f7fa; width:min(1720px, 99vw); height:min(900px, 97vh); border-radius:8px; display:flex; flex-direction:column; overflow:hidden;
        box-shadow:0 8px 28px rgba(0,0,0,.4); font:13px/1.35 Arial,sans-serif; color:#222; }
      #hisad-modal * { box-sizing:border-box; }
      #hisad-mhead { background:#00695c; color:#fff; padding:8px 12px; display:flex; align-items:center; justify-content:space-between; gap:10px; }
      #dt-giohis { font-size:12px; margin-left:12px; } #dt-giohis.do { background:#fff; color:#c62828; padding:2px 8px; border-radius:4px; font-weight:bold; }
      #hisad-mbody { flex:1; display:grid; grid-template-columns: 210px 230px minmax(0, 1fr); min-height:0; overflow:hidden; }
      .hisad-col { display:flex; flex-direction:column; border-right:1px solid #cfd8dc; background:#fff; min-height:0; min-width:0; }
      .hisad-c-red { border-top:3px solid #e53935; } .hisad-c-green { border-top:3px solid #43a047; } .hisad-c-black { border-top:3px solid #212121; }
      .hisad-col-head { padding:7px 9px; background:#e3f2fd; border-bottom:1px solid #bbdefb; font-weight:bold; color:#0d47a1; display:flex; align-items:center; justify-content:space-between; gap:4px; }
      .hisad-list { flex:1; overflow-y:auto; padding:6px; }
      .hisad-item { padding:6px 8px; border:1px solid #e0e0e0; border-radius:5px; margin-bottom:5px; cursor:pointer; background:#fff; }
      .hisad-item:hover { background:#f1f8e9; }
      .hisad-item.active { background:#e3f2fd; border-color:#1565c0; box-shadow:inset 3px 0 0 #1565c0; }
      .hisad-item.err { border-color:#c62828; background:#ffebee; }
      .hisad-item-sub { font-size:11px; color:#546e7a; margin-top:2px; }
      #dt-sau { display:flex; flex-wrap:wrap; gap:8px 14px; align-items:center; background:#e8f5e9; border:1px solid #a5d6a7; border-radius:5px; padding:6px 8px; margin:-2px 0 8px; font-size:12px; }
      #dt-sau .t { font-weight:bold; color:#1b5e20; } #dt-sau label { display:flex; align-items:center; gap:4px; } #dt-sau select { font-size:12px; padding:2px; max-width:190px; }
      #dt-cls-wrap { border:1px solid #a5d6a7; border-radius:5px; padding:6px; margin:-4px 0 8px; background:#fff; }
      #dt-pttt-row { display:flex; flex-wrap:wrap; gap:8px 14px; align-items:center; background:#fff3e0; border:1px solid #ffb74d; border-radius:5px; padding:6px 8px; margin:-2px 0 8px; font-size:12px; }
      #dt-pttt-row .t { font-weight:bold; color:#e65100; } #dt-pttt-row label { display:flex; align-items:center; gap:4px; } #dt-pttt-row select { font-size:12px; padding:2px; max-width:200px; }
      .dt-tomtat { margin-top:5px; padding:5px 6px; border-top:1px dashed #90caf9; font-size:11px; color:#37474f; line-height:1.5; }
      .dt-tomtat .pt { font-weight:bold; background:#ffe0b2; color:#bf360c; border-radius:3px; padding:0 4px; }
      .dt-ln-tg { display:inline-block; margin-top:3px; padding:1px 6px; border:1px dashed #90caf9; border-radius:4px; font-size:11px; cursor:pointer; background:#f5faff; }
      .dt-ln-tg:hover { background:#e3f2fd; border-style:solid; }
      .dt-ln-tgedit { display:flex; gap:3px; align-items:center; margin-top:3px; flex-wrap:wrap; }
      .dt-ln-tgedit input { font-size:11px; padding:2px 3px; }
      .dt-ln-tgedit button { font-size:11px; padding:1px 5px; cursor:pointer; }
      #dt-pttt-pop { position:fixed; z-index:2147483646; background:#fff; border:1px solid #8d6e63; border-radius:5px; box-shadow:0 4px 14px rgba(0,0,0,.25); padding:4px; max-height:260px; overflow:auto; font:12px Arial,sans-serif; min-width:260px; }
      #dt-pttt-pop div { padding:4px 6px; cursor:pointer; border-radius:3px; } #dt-pttt-pop div:hover { background:#efebe9; }
      .dt-pttt-tb { width:100%; border-collapse:collapse; font-size:12px; } .dt-pttt-tb td { border-bottom:1px solid #eee; padding:3px 4px; vertical-align:top; } .dt-pttt-tb td.g { white-space:nowrap; color:#4e342e; font-weight:bold; }
      .hisad-pbar { background:#fffde7; border-bottom:1px solid #ffe082; padding:6px 10px; display:flex; flex-wrap:wrap; align-items:center; gap:10px; font-size:12px; }
      .hisad-tabs { display:flex; gap:6px; align-items:center; padding:5px 10px; border-bottom:1px solid #cfd8dc; background:#eef2f7; }
      .hisad-form-wrap { flex:1; overflow-y:auto; padding:10px 12px; background:#fff; }
      .dt-row { display:grid; grid-template-columns:150px minmax(0, 1fr); gap:8px; align-items:center; margin-bottom:6px; }
      .dt-row.top { align-items:start; } .dt-row.top > .dt-lbl { padding-top:5px; }
      .dt-lbl { font-weight:bold; font-size:12px; color:#263238; }
      .dt-lbl .req { color:#d32f2f; }
      #hisad-modal .dt-in, #hisad-modal .dt-ta { width:100%; padding:4px 7px; border:1px solid #b0bec5; border-radius:3px; font:13px/1.3 Arial,sans-serif; background:#fff; color:#222; height:auto; }
      #hisad-modal .dt-ta { resize:vertical; min-height:44px; }
      .dt-vit { display:flex; flex-wrap:wrap; gap:6px 12px; align-items:center; }
      .dt-vit label { font-weight:bold; font-size:12px; display:flex; align-items:center; gap:4px; margin:0; }
      #hisad-modal .dt-vit input { width:62px; padding:3px 5px; border:1px solid #b0bec5; border-radius:3px; font:13px Arial,sans-serif; }
      .dt-2 { display:grid; grid-template-columns:minmax(0, 1fr) minmax(0, 1fr); gap:8px; }
      .dt-icd { display:grid; grid-template-columns:120px minmax(0, 1fr); gap:6px; }
      .dt-sec { margin:10px 0 6px; padding-top:6px; border-top:2px solid #c8e6c9; font-weight:bold; color:#1b5e20; }
      .dt-note { font-size:11px; color:#bf360c; background:#fff3e0; border:1px solid #ffe0b2; padding:5px 8px; border-radius:4px; margin:4px 0; }
      .hisad-ticks { display:grid; grid-template-columns:repeat(auto-fill, minmax(250px, 1fr)); gap:2px 12px; margin-top:4px; }
      .hisad-ticks label { display:flex; align-items:flex-start; gap:6px; font-size:12px; cursor:pointer; line-height:1.3; margin:0; font-weight:normal; }
      #hisad-modal .hisad-ticks input[type=checkbox] { width:auto !important; height:auto !important; margin:2px 0 0 !important; flex:none; }
      .hisad-cls-g { grid-column:1/-1; font-weight:bold; color:#0d47a1; border-bottom:1px solid #90caf9; margin-top:4px; font-size:12px; }
      #hisad-bottom { flex:1; display:grid; grid-template-rows:minmax(0, 1fr); gap:6px; padding:6px; min-height:0; background:#eef2f7; }
      .hisad-box { background:#fff; border:1px solid #cfd8dc; border-radius:5px; display:flex; flex-direction:column; min-height:0; min-width:0; overflow:hidden; }
      .hisad-box-y { border-top:3px solid #fbc02d; }
      .hisad-box-h { display:flex; justify-content:space-between; align-items:center; gap:6px; padding:5px 9px; background:#fafafa; border-bottom:1px solid #eee; font:bold 13px Arial,sans-serif; color:#37474f; flex:none; }
      .hisad-box-b { flex:1; overflow:auto; padding:6px 9px; font:13px/1.4 Arial,sans-serif; color:#222; min-height:0; }
      #hisad-modal.che-xem #hisad-pane-kb, #hisad-modal.che-xem #hisad-mfoot { display:none !important; }
      #hisad-modal:not(.che-xem) #hisad-bottom { display:none !important; }
      #hisad-mfoot { padding:8px 10px; background:#eceff1; border-top:1px solid #cfd8dc; display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px; }
      #hisad-log-line { font-size:11px; color:#37474f; background:#fff; border-top:1px solid #e0e0e0; padding:3px 10px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
      #hisad-host-black { flex:1; min-height:0; overflow:auto; padding:8px; color:#90a4ae; font-size:11px; }
      .hisad-3d { border:none; border-radius:8px; padding:6px 12px; font:bold 12px Arial,sans-serif; cursor:pointer; position:relative; top:0;
        box-shadow:0 4px 0 var(--d3, #555), 0 6px 12px rgba(0,0,0,.28); text-shadow:0 1px 0 rgba(0,0,0,.25); white-space:nowrap; }
      .hisad-3d:hover:not(:disabled) { top:-2px; } .hisad-3d:active:not(:disabled) { top:3px; box-shadow:0 1px 0 var(--d3, #555); }
      .hisad-3d:disabled { opacity:.45; cursor:not-allowed; }
      .hisad-3d-blue { background:linear-gradient(180deg, #42a5f5, #1565c0); color:#fff; --d3:#0d3c7a; }
      #hisad-ctx { position:fixed; z-index:2147482800; background:#fff; border:1px solid #90a4ae; border-radius:6px; box-shadow:0 6px 20px rgba(0,0,0,.28); min-width:210px; padding:4px 0; font:12.5px/1.35 Arial,sans-serif; color:#222; }
      .hisad-ctx-hdr { padding:5px 10px; font-weight:bold; color:#0d47a1; background:#e3f2fd; border-bottom:1px solid #bbdefb; font-size:12px; }
      .hisad-ctx-item { padding:6px 12px; cursor:pointer; } .hisad-ctx-item:hover { background:#e3f2fd; color:#0d47a1; }
      .hisad-ctx-item.danger { color:#c62828; }
      #hisad-runbox { position:fixed; z-index:2147482700; right:16px; bottom:16px; display:none; max-width:420px; padding:10px 16px; border-radius:10px; cursor:pointer;
        font:bold 13px/1.35 Arial,sans-serif; color:#fff; box-shadow:0 5px 0 rgba(0,0,0,.35), 0 8px 18px rgba(0,0,0,.35); }
    `;
    document.head.appendChild(h('style', { id: 'hisad-style' }, css));
  }

  const vis = (e) => { if (!e) return false; const s = getComputedStyle(e); return s.display !== 'none' && s.visibility !== 'hidden' && (e.offsetWidth > 0 || e.offsetHeight > 0 || e.getClientRects().length > 0); };
  const jq = () => { try { return UW.jQuery && UW.jQuery.fn && UW.jQuery.fn.jqGrid ? UW.jQuery : null; } catch (_) { return null; } };
  function bangBN() {
    const g = document.getElementById('grdBenhNhan');
    if (g && g.tagName === 'TABLE') return g;
    const moi = [...document.querySelectorAll('table.ui-jqgrid-btable')].filter((t) => !/^tc[A-Z]/.test(t.id)), ds = moi.filter(vis);
    const coTen = (t) => t.querySelector('td[aria-describedby$="_TENBENHNHAN"]');
    return ds.find(coTen) || moi.find(coTen) || ds.find((t) => /BENHNHAN|BUONG|DIEUTRI/i.test(t.id)) || ds[0] || null;
  }
  function dataDong(t, tr) {
    const o = {};
    const $ = jq();
    if ($ && t.id) { try { Object.assign(o, $(t).jqGrid('getRowData', tr.id) || {}); } catch (_) {} }
    tr.querySelectorAll('td[aria-describedby]').forEach((td) => {
      const k = (td.getAttribute('aria-describedby') || '').replace(t.id + '_', '');
      if (k && (o[k] == null || o[k] === '')) o[k] = td.getAttribute('title') || td.textContent;
    });
    const g = (...ks) => { for (const k of ks) { const v = sach(o[k]); if (v) return v; } return ''; };
    const ns = g('NGAYSINH');
    return {
      rowId: tr.id, gridId: t.id,
      maBN: g('MABENHNHAN', 'MABN', 'MA_BENHNHAN'), hoTen: g('TENBENHNHAN', 'HOTEN', 'HOTENBENHNHAN'),
      namSinh: g('NAMSINH') || (ns.match(/(\d{4})/) || [])[1] || '', ngaySinh: ns,
      gioiTinh: g('GIOITINH', 'TENGIOITINH', 'GIOI'), maBA: g('MABENHAN', 'SOBENHAN'),
      ngayVao: g('NGAYVAOKHOA', 'THOIGIANVAOKHOA', 'NGAYVAOVIEN', 'NGAYNHAPVIEN', 'THOIGIANVAOVIEN', 'NGAYTIEPNHAN'),
      chanDoan: g('CHANDOAN', 'TENCHANDOAN', 'CHANDOANVAOKHOA', 'CHANDOANRAVIEN', 'MACHANDOAN', 'CDC'),
      buong: g('TENBUONG', 'BUONG', 'TENGIUONG', 'GIUONG'),
      ids: { kb: g('KHAMBENHID'), bn: g('BENHNHANID'), hsba: g('HOSOBENHANID'), tn: g('TIEPNHANID') },
      key: g('KHAMBENHID') || g('MABENHNHAN', 'MABN') || tr.id,
    };
  }
  function docLuoi() {
    const t = bangBN();
    if (!t) return { t: null, ds: [] };
    const ds = [...t.querySelectorAll('tr.jqgrow')].filter((tr) => tr.style.display !== 'none').map((tr) => dataDong(t, tr)).filter((x) => x.hoTen || x.maBN);
    return { t, ds };
  }
  HAD.luoiBN = () => {
    const { t, ds } = docLuoi(), $ = jq(); let tong = 0;
    if (t && $) { try { tong = Number($(t).jqGrid('getGridParam', 'records')) || 0; } catch (_) {} }
    return { ds, tong };
  };
  async function hienLuoiBN(t) {
    if (vis(t)) return;
    for (let p = t.parentElement; p; p = p.parentElement) {
      if (!p.id || vis(p) || !/^[\w-]+$/.test(p.id)) continue;
      const a = document.querySelector('a[href$="#' + p.id + '"], [data-target="#' + p.id + '"], [aria-controls="' + p.id + '"]');
      if (!a || !vis(a)) continue;
      log('  mở lại thẻ danh sách BN trên HIS'); a.click();
      for (let i = 0; i < 15 && !vis(t); i++) await sleep(100);
      return;
    }
  }
  function dongDangChonHIS() {
    const t = bangBN(); if (!t) return null;
    const tr = t.querySelector('tr.jqgrow[aria-selected="true"], tr.jqgrow.ui-state-highlight');
    return tr ? dataDong(t, tr) : null;
  }
  const idBN = (x) => String((x && (x.id || (x.ids || {}).bn)) || '').trim();
  const cungBN = (a, b) => !!a && !!b && (a.key && b.key ? a.key === b.key : idBN(a) && idBN(b) ? idBN(a) === idBN(b) : (a.maBN || '') === (b.maBN || '') && boDau(a.hoTen) === boDau(b.hoTen));
  async function chonTrenHIS(x) {
    const t = bangBN() || document.getElementById(x.gridId);
    if (!t) throw new Error('không thấy lưới bệnh nhân trên trang');
    const moi = [...t.querySelectorAll('tr.jqgrow')].map((r) => dataDong(t, r)).find((y) => cungBN(y, x));
    if (!moi) throw new Error('BN ' + x.hoTen + ' không còn trên lưới HIS (lưới đã đổi) – bấm 🔄');
    if (moi.rowId !== x.rowId) log('  lưới HIS đã đổi thứ tự: ' + x.hoTen + ' nay ở dòng ' + moi.rowId);
    x.rowId = moi.rowId; x.gridId = moi.gridId;
    if (!vis(t)) { if (cungBN(dongDangChonHIS(), x)) return; await hienLuoiBN(t); }
    const tr = t.querySelector('tr[id="' + String(x.rowId).replace(/"/g, '') + '"]');
    const $ = jq();
    let ok = false;
    if ($) { try { $(t).jqGrid('setSelection', x.rowId, true); ok = true; } catch (_) {} }
    if (!ok) { const td = tr.querySelector('td[aria-describedby$="_TENBENHNHAN"]') || tr.children[1] || tr; td.click(); }
    await sleep(500);
    const s = dongDangChonHIS();
    if (!cungBN(s, x)) throw new Error('HIS chưa chọn đúng dòng ' + x.hoTen);
  }

  let lines = readJSON(K_LINES, null);
  if (!Array.isArray(lines) || !lines.length) { lines = HAD.engine ? HAD.engine.seeds() : []; writeJSON(K_LINES, lines); }
  lines = lines.filter((l) => l && (l.kieu === 1 || l.kieu === 15));
  if (lines.some((l) => l.kieu === 15 || (l.tg && l.tg !== gioCua(l.tg)) || l.dvNgay || l.thNgay)) {
    lines.forEach((l) => { l.kieu = 1; if (l.tg) l.tg = gioCua(l.tg); l.dvNgay = ''; l.thNgay = ''; });
    writeJSON(K_LINES, lines);
  }
  const saveLines = () => writeJSON(K_LINES, lines);
  const ui = Object.assign({ lineNo: 0 }, readJSON(K_UI, {}) || {});
  const saveUI = () => writeJSON(K_UI, ui);
  let selNo = 0;
  const curLine = () => lines.find((l) => l.no === selNo) || null;
  const nextNo = () => lines.reduce((m, l) => Math.max(m, l.no || 0), 0) + 1;
  const KIEU_TEN = { 1: '▶ trọn kịch bản' };
  const NV_PTV = (HAD.engine && HAD.engine.NV_PTV) || [], NV_PHU = (HAD.engine && HAD.engine.NV_PHU) || [], MA_MAY = (HAD.engine && HAD.engine.MA_MAY) || [];
  const tenNV = (m) => ((NV_PTV.concat(NV_PHU)).find((x) => x[0] === m) || [])[1] || m;
  const ttTen = (t) => (t === 'trai' ? 'Trái (mẫu 1)' : t === 'phai' ? 'Phải (mẫu 2)' : '');
  const docTT = () => (($id('dt-tt-trai') || {}).checked ? 'trai' : ($id('dt-tt-phai') || {}).checked ? 'phai' : '');

  const F_TXT = [
    ['soTo', 'Số tờ điều trị', false],
    ['dienBien', 'Diễn biến bệnh', true], ['toanThan', 'Khám toàn thân', true], ['boPhan', 'Khám bộ phận', true],
    ['yhct', 'Khám YHCT', false], ['phcn', 'Khám PHCN', false], ['giaiDoan', 'Giai đoạn bệnh', false],
    ['kqCls', 'Kết quả CLS', true], ['dvHuy', 'Dịch vụ yêu cầu hủy', false],
  ];
  const F_VIT = [['mach', 'Mạch (lần/phút)'], ['nhietDo', 'Nhiệt độ (°C)'], ['haHigh', 'Huyết áp'], ['haLow', '/'], ['nhipTho', 'Nhịp thở'], ['canNang', 'Cân nặng (kg)'], ['chieuCao', 'Chiều cao'], ['spo2', 'SPO2 (%)']];
  const F_ALL = ['tgChiDinh', 'clcr', 'egfr', 'icdChinh', 'ghiChuChinh', 'icdKem', 'ghiChuKem', 'cdPhanBiet', 'xuLy', 'ghiChu'].concat(F_TXT.map((x) => x[0]), F_VIT.map((x) => x[0]));
  const fId = (k) => 'dt-f-' + k;
  const VIT_DO = F_VIT.map((x) => x[0]).filter((k) => k !== 'chieuCao');
  let vitNgay = '', vitTruoc = {};
  function boVit(l) { VIT_DO.forEach((k) => { if (l.data) delete l.data[k]; }); delete l.ngayVit; delete l.vitTruoc; }
  function donVit(tru) {
    if (vitNgay === homNayS()) return;
    VIT_DO.forEach((k) => {
      const e = $id(fId(k)), v = e === tru ? '' : e.value.trim();
      if (v) { vitTruoc[k] = v; e.value = ''; }
      e.placeholder = vitTruoc[k] || '';
    });
  }

  injectStyles();
  const fab = h('div', { id: 'hisad-fab', title: 'Mở bảng Thận Nhân Tạo' }, '🏥 Thận Nhân Tạo');
  document.body.append(fab);
  const overlay = h('div', { id: 'hisad-overlay' });
  const modal = h('div', { id: 'hisad-modal', class: 'che-xem' });
  overlay.append(modal);
  document.body.append(overlay);

  const inp = (k, ph, extra) => h('input', Object.assign({ id: fId(k), class: 'dt-in', type: 'text', autocomplete: 'off', placeholder: ph || '' }, extra || {}));
  const ta = (k, ph, rows) => h('textarea', { id: fId(k), class: 'dt-ta', rows: String(rows || 2), placeholder: ph || '' });
  const row = (lbl, el, top, req) => h('div', { class: 'dt-row' + (top ? ' top' : '') }, h('div', { class: 'dt-lbl' }, lbl, req ? h('span', { class: 'req' }, ' (*)') : ''), el);

  modal.append(
    h('div', { id: 'hisad-mhead' },
      h('div', {}, h('b', {}, '🏥 Thận Nhân Tạo'), h('span', { style: 'opacity:.8;font-size:11px;margin-left:8px' }, 'bản ' + HAD.version + ' · Điều trị ngoại trú'), h('span', { id: 'dt-giohis', title: 'Giờ máy chủ HIS. Tờ để "giờ hiện tại" lấy theo giờ này' })),
      h('div', { style: 'display:flex;gap:6px' },
        h('button', { type: 'button', id: 'hisad-stop', class: 'hisad-btn hisad-btn-red', title: 'Huỷ lượt đang chạy' }, '⛔ Dừng'),
        h('button', { type: 'button', id: 'hisad-cfg', class: 'hisad-btn hisad-btn-light', title: 'Cài đặt bộ máy, Copy log' }, '⚙'),
        h('button', { type: 'button', id: 'hisad-close', class: 'hisad-btn hisad-btn-light', title: 'Đóng bảng (Esc)' }, '✖'))),
    h('div', { id: 'hisad-mbody' },
      h('div', { class: 'hisad-col hisad-c-red' },
        h('div', { class: 'hisad-col-head' }, h('span', {}, '🛏 BN trên lưới HIS'), h('button', { type: 'button', id: 'hisad-bn-reload', class: 'hisad-btn hisad-btn-sm hisad-btn-light', title: 'Đọc lại lưới HIS đang hiện' }, '🔄')),
        h('div', { style: 'padding:5px 6px;border-bottom:1px solid #eee' }, h('input', { id: 'hisad-bn-tim', class: 'dt-in', placeholder: 'Tìm tên / mã…' })),
        h('div', { id: 'hisad-bn-src', style: 'font-size:10px;color:#78909c;padding:2px 8px' }),
        h('div', { id: 'hisad-bn-list', class: 'hisad-list' })),
      h('div', { class: 'hisad-col hisad-c-green' },
        h('div', { class: 'hisad-col-head' }, h('span', {}, '📋 Tờ Điều Trị'), h('button', { type: 'button', id: 'hisad-ln-add', class: 'hisad-btn hisad-btn-sm hisad-btn-green', title: 'Thêm tờ cho BN đang chọn ở cột đỏ' }, '+ Thêm')),
        h('div', { style: 'padding:5px 6px;border-bottom:1px solid #eee;display:flex;gap:4px' }, h('input', { id: 'hisad-ln-tim', class: 'dt-in', placeholder: 'Tìm tên BN / tên tờ…', style: 'flex:1;min-width:0' }),
          h('button', { type: 'button', id: 'hisad-ln-all', class: 'hisad-btn hisad-btn-sm hisad-btn-light', title: '0.1.9: xem mọi tờ (không bỏ BN đang chọn)' }, 'Hiện tất cả')),
        h('div', { style: 'font-size:10px;color:#78909c;padding:3px 8px' }, 'Bấm dòng = chọn BN, xem khung vàng · ✎ Nhập = sửa tờ · ▶ = chạy · 🕘 = sửa giờ · chuột phải = sửa'),
        h('div', { id: 'hisad-ln-list', class: 'hisad-list' })),
      h('div', { class: 'hisad-col' },
        h('div', { class: 'hisad-pbar' },
          h('span', {}, h('b', {}, 'Mã BN: '), h('span', { id: 'dt-p-ma', style: 'color:#0d47a1;font-weight:bold' }, '(chưa chọn)')),
          h('span', {}, h('b', {}, 'Tên BN: '), h('span', { id: 'dt-p-ten', style: 'font-weight:bold' })),
          h('span', {}, h('b', {}, 'Năm sinh: '), h('span', { id: 'dt-p-ns' })),
          h('span', {}, h('b', {}, 'Giới tính: '), h('span', { id: 'dt-p-gt' })),
          h('span', { style: 'color:#607d8b' }, h('span', { id: 'dt-p-ba' })),
          h('div', { id: 'hisad-ca-box', title: 'Chỉ dùng khi ký phần Dịch vụ (CLS, PTTT). Tài khoản nhớ trên máy; mật khẩu chỉ giữ tới khi đóng trình duyệt', style: 'margin-left:auto;display:flex;align-items:center;gap:4px;background:#f1f8e9;border:1px solid #c5e1a5;border-radius:4px;padding:2px 6px' },
            h('span', { style: 'font-weight:bold;color:#1b5e20' }, '🔐 Ký số CA'),
            h('input', { id: 'hisad-ca-user', class: 'dt-in', style: 'width:120px', placeholder: 'Tài khoản CA', autocomplete: 'off' }),
            h('input', { id: 'hisad-ca-pwd', class: 'dt-in', style: 'width:105px', type: 'password', placeholder: 'Mật khẩu CA', autocomplete: 'new-password' }),
            h('button', { type: 'button', id: 'hisad-ca-eye', class: 'hisad-btn hisad-btn-sm hisad-btn-light', title: 'Hiện / ẩn mật khẩu' }, '👁'),
            h('button', { type: 'button', id: 'hisad-ca-clr', class: 'hisad-btn hisad-btn-sm hisad-btn-light', title: 'Xoá tài khoản và mật khẩu CA' }, '🗑'))),
        h('div', { class: 'hisad-tabs' },
          h('button', { type: 'button', id: 'dt-xem', class: 'hisad-btn hisad-btn-sm hisad-btn-light', title: 'Xem Quản Lý Bệnh Án của BN đang chọn' }, '👁 Xem'),
          h('button', { type: 'button', id: 'dt-nhap', class: 'hisad-btn hisad-btn-sm hisad-btn-light', title: 'Nhập phiếu điều trị cho dòng đang chọn' }, '✎ Nhập'),
          h('span', { id: 'dt-hint', style: 'font-size:11px;color:#e65100;font-weight:bold;margin-left:6px' })),
        h('div', { id: 'hisad-pane-kb', class: 'hisad-form-wrap' },
          h('div', { style: 'display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;margin-bottom:8px' },
            h('div', { style: 'display:flex;align-items:center;gap:6px' }, h('span', { class: 'dt-lbl' }, 'TG chỉ định', h('span', { class: 'req' }, ' (*)')),
              ngayNhanh(h('input', { id: 'dt-f-tgNgay', class: 'dt-in', type: 'text', autocomplete: 'off', placeholder: 'Ngày: 2412', title: 'Ngày – gõ 2412, 24 hoặc 24/12/2026', style: 'width:92px' })),
              gioNhanh(h('input', { id: 'dt-f-tgGio', class: 'dt-in', type: 'text', autocomplete: 'off', placeholder: 'Giờ: 1600', title: 'Giờ – gõ 1600, 730, 16 hoặc 16:00', style: 'width:62px' })),
              h('input', { id: fId('tgChiDinh'), type: 'hidden' }),
              h('button', { type: 'button', id: 'dt-tg-now', class: 'hisad-btn hisad-btn-sm hisad-btn-light', title: 'Giờ HIS hiện tại' }, '↺'),
              h('button', { type: 'button', id: 'dt-tg-pttt', class: 'hisad-btn hisad-btn-sm hisad-btn-light', title: 'Lấy giờ một thủ thuật ở thẻ PTTT của HIS (đúng giờ đó, sửa lại được)' }, '🩹 Giờ PTTT')),
            h('div', { style: 'display:flex;gap:8px' },
              h('button', { type: 'button', class: 'hisad-3d hisad-3d-blue', 'data-his': 'Thuốc', 'data-hisid': '#toolbarIdbtndrug', title: 'Bấm Thuốc ▾ trên phiếu điều trị đang mở (bảng thu thành ô nổi)' }, '💊 Thuốc ▾'),
              h('button', { type: 'button', class: 'hisad-3d hisad-3d-blue', 'data-his': 'Vật tư', 'data-hisid': '#toolbarIdVTbtndrug', title: 'Bấm Vật tư ▾ trên phiếu điều trị đang mở' }, '🩹 Vật tư ▾'),
              h('button', { type: 'button', class: 'hisad-3d hisad-3d-blue', 'data-his': 'Dịch vụ', 'data-hisid': '#btnDichVu', title: 'Bấm Dịch vụ trên phiếu điều trị đang mở' }, '☰ Dịch vụ'))),
          h('div', { id: 'dt-sau', style: 'display:none' },
            h('span', { class: 't' }, 'Sau khi Lưu phiếu:'),
            h('button', { type: 'button', id: 'dt-cls-mo', class: 'hisad-btn hisad-btn-sm hisad-btn-light', title: 'Mở / đóng danh sách tick xét nghiệm, CĐHA, thủ thuật' }, '🧪 Dịch vụ (0) ▾'),
            h('label', { title: '0.1.7: bỏ giờ dịch vụ (giữ chỗ trên bảng)', style: 'visibility:hidden' }, 'Giờ DV, PTTT',
              ngayNhanh(h('input', { id: 'dt-dv-ngay', class: 'dt-in', placeholder: 'ngày', style: 'display:none' })),
              gioNhanh(h('input', { id: 'dt-dv-gio', class: 'dt-in', placeholder: '1600', style: 'width:50px' })),
              h('button', { type: 'button', id: 'dt-dv-pttt', class: 'hisad-btn hisad-btn-sm hisad-btn-light', title: 'Lấy giờ một thủ thuật ở thẻ PTTT' }, '🩹')),
            h('label', { title: 'Giờ phiếu thuốc / vật tư – để trống = giữ giờ HIS; ngày = ngày của TG chỉ định' }, 'Giờ thuốc, VT',
              ngayNhanh(h('input', { id: 'dt-th-ngay', class: 'dt-in', placeholder: 'ngày', style: 'display:none' })),
              gioNhanh(h('input', { id: 'dt-th-gio', class: 'dt-in', placeholder: '= giờ HIS', style: 'width:62px' }))),
            h('label', {}, '💊 Mẫu thuốc', h('select', { id: 'dt-thuoc', 'data-loai': 'thuoc' })),
            h('label', {}, '🩹 Mẫu vật tư', h('select', { id: 'dt-vattu', 'data-loai': 'vattu' }))),
          h('div', { id: 'dt-pttt-row', style: 'display:none' },
            h('span', { class: 't', title: 'Script điền popup Cập nhật phẫu thuật thủ thuật, tải ảnh rồi Lưu/Ký & In' }, '🩺 Phiếu PTTT1613:'),
            h('label', {}, 'PTV/TTV chính', h('select', { id: 'dt-ptv' })),
            h('label', {}, 'Phụ', h('select', { id: 'dt-phu' })),
            h('label', {}, 'Mã máy', h('select', { id: 'dt-may' }, h('option', { value: '' }, '(chưa chọn)'), ...MA_MAY.map((m) => h('option', { value: m }, m)))),
            h('label', { title: '0.1.9: mẫu ở popup Tạo phiếu thuốc đi kèm hao phí (thẻ PTTT → Thuốc, VT đi kèm)' }, '💊 Mẫu thuốc đi kèm', h('select', { id: 'dt-thuocdk', 'data-loai': 'thuocDK' })),
            h('label', { title: '0.1.9: mẫu ở popup Tạo phiếu vật tư đi kèm hao phí' }, '🩹 Mẫu VT đi kèm', h('select', { id: 'dt-vattudk', 'data-loai': 'vattuDK' })),
            h('label', { title: '0.1.9: ảnh dùng chung cho mọi tờ – script tải lên ở thẻ Hình ảnh của phiếu PTTT (lưu trên máy bạn)' }, '🖼 Chọn ảnh PTTT',
              h('input', { type: 'file', id: 'dt-anh', accept: 'image/*', style: 'max-width:150px;font-size:11px' }), h('span', { id: 'dt-anh-ten', style: 'font-size:11px;color:#455a64' }),
              h('button', { type: 'button', id: 'dt-anh-xoa', class: 'hisad-btn hisad-btn-sm hisad-btn-light', title: 'Bỏ ảnh' }, '🗑')),
            h('label', { title: 'Trái = mẫu số 1, Phải = mẫu số 2 ở ô Trình tự PTTT' }, 'Trình tự PTTT',
              h('label', {}, h('input', { type: 'radio', name: 'dt-tt', id: 'dt-tt-trai', value: 'trai' }), 'Trái'),
              h('label', {}, h('input', { type: 'radio', name: 'dt-tt', id: 'dt-tt-phai', value: 'phai' }), 'Phải')),
            h('label', { style: 'flex:1 1 100%', title: '0.1.16: script ghi đúng nội dung này vào ô Chẩn đoán sau PTTT của phiếu PTTT. Sửa được cho từng tờ (không lưu vào tờ, sang tờ khác tự về mặc định). Để trống = giữ nội dung HIS.' },
              h('span', { style: 'white-space:nowrap' }, 'Chẩn đoán sau PTTT'), h('b', { id: 'dt-cdsau-ma', style: 'color:#c62828;white-space:nowrap' }, 'N18.5'),
              h('input', { id: 'dt-cdsau', class: 'dt-in', type: 'text', autocomplete: 'off', style: 'flex:1;min-width:260px' }),
              h('button', { type: 'button', id: 'dt-cdsau-lai', class: 'hisad-btn hisad-btn-sm hisad-btn-light', title: 'Về nội dung mặc định' }, '↺'))),
          h('div', { id: 'dt-cls-wrap', style: 'display:none' },
            h('div', { style: 'font-weight:bold;font-size:12px;margin-bottom:4px' }, '🧪 Xét nghiệm / CĐHA / thủ thuật (tick) – script tick trong popup Chỉ định dịch vụ rồi bấm Ký,Lưu&In (ký số CA)'),
            h('div', { id: 'dt-cls', class: 'hisad-ticks' })),
          row('Diễn biến bệnh', h('div', {}, h('div', { class: 'dt-vit', style: 'margin-bottom:5px' },
            ...F_VIT.map(([k, l]) => h('label', {}, l, h('input', { id: fId(k), type: 'text', autocomplete: 'off' }))))), true),
          row('Số tờ điều trị', inp('soTo')),
          h('div', { class: 'dt-2' }, row('Chỉ số CLCR', inp('clcr')), row('Chỉ số eGFR', inp('egfr'))),
          ...F_TXT.filter(([k]) => k !== 'soTo').map(([k, l, m]) => row(l, m ? ta(k, '', k === 'dienBien' ? 3 : 2) : inp(k), m, k === 'dienBien')),
          row('Chẩn đoán chính', h('div', { class: 'dt-icd' }, inp('icdChinh', 'Mã ICD (N18.x)', { style: 'text-transform:uppercase' }), inp('ghiChuChinh', 'Ghi chú bệnh chính'))),
          row('Chẩn đoán kèm theo', h('div', { class: 'dt-icd' }, inp('icdKem', 'Mã ICD, cách nhau dấu phẩy', { style: 'text-transform:uppercase' }), inp('ghiChuKem', 'Ghi chú bệnh kèm theo'))),
          row('Chẩn đoán phân biệt', inp('cdPhanBiet')),
          row('Xử lý (Theo dõi)', inp('xuLy')),
          row('Ghi chú', inp('ghiChu')),
          h('div', { class: 'dt-note' }, 'Ô để trống = giữ nguyên nội dung HIS đang có. Ô có chữ = ghi đè vào phiếu. Chẩn đoán chính để trống = giữ chẩn đoán HIS.'),
          h('div', { id: 'dt-kieu1', style: 'display:none' })),
        h('div', { id: 'hisad-bottom' },
          h('div', { id: 'hisad-host-yellow', class: 'hisad-box hisad-box-y' })),
        h('div', { id: 'hisad-mfoot' },
          h('div', { style: 'display:flex;gap:6px;align-items:center' },
            h('button', { type: 'button', id: 'dt-save', class: 'hisad-btn hisad-btn-light', title: 'Lưu nội dung khung giữa làm mẫu của dòng đang chọn' }, '💾 Lưu vào dòng'),
            h('button', { type: 'button', id: 'dt-clear', class: 'hisad-btn hisad-btn-light', title: 'Xoá trắng các ô (không đụng HIS)' }, '🧹 Xoá ô')),
          h('div', { style: 'display:flex;gap:6px;align-items:center' },
            h('span', { id: 'dt-run-name', style: 'font-size:12px;color:#37474f' }),
            h('button', { type: 'button', id: 'dt-run-pttt', class: 'hisad-btn hisad-btn-light', title: 'Tờ đã có trên HIS: chỉ chạy phần PTTT1613 (thuốc / VT đi kèm, điền phiếu, ảnh, ký) theo ngày giờ đang hiện – không tạo tờ, không chỉ định mới' }, '🩺 Chỉ phiếu PTTT'),
            h('button', { type: 'button', id: 'dt-run', class: 'hisad-btn hisad-btn-green', style: 'font-size:13px;padding:6px 16px', title: 'Chạy trọn kịch bản. Đủ mục thì chạy luôn, thiếu mục thì hỏi 1 lần' }, '▶ Chạy dòng'))),
        h('div', { id: 'hisad-log-line' }, 'Sẵn sàng.')),
      h('div', { class: 'hisad-col hisad-c-black', style: 'display:none' },
        h('div', { class: 'hisad-col-head', style: 'background:#263238;color:#eceff1;border-color:#263238' }, h('span', {}, '⬛ Khung đen')),
        h('div', { id: 'hisad-host-black' }, '(trống – chờ bạn thêm)'))));

  const runbox = h('div', { id: 'hisad-runbox' });
  document.body.append(runbox);

  let bnList = [];
  function veBN() {
    const box = $id('hisad-bn-list'); box.innerHTML = '';
    const q = boDau($id('hisad-bn-tim').value);
    const ds = bnList.filter((x) => !q || boDau(x.hoTen + ' ' + x.maBN + ' ' + x.maBA).includes(q));
    if (!ds.length) { box.append(h('div', { style: 'color:#888;font-size:12px;padding:6px' }, bnList.length ? 'Không có BN khớp ô tìm.' : 'Lưới HIS đang trống – lọc / tải lưới trên HIS rồi bấm 🔄.')); return; }
    ds.forEach((x) => {
      const it = h('div', { class: 'hisad-item' + (HAD.cur && cungBN(HAD.cur, x) ? ' active' : '') },
        h('div', { style: 'font-weight:bold' }, x.hoTen || '(không tên)'),
        h('div', { class: 'hisad-item-sub' }, [x.maBN || (x.maBA && !/^BA/i.test(x.maBA) ? 'BA ' : '') + (x.maBA || ''), x.namSinh, x.gioiTinh].filter(Boolean).join(' · ')),
        x.buong ? h('div', { class: 'hisad-item-sub' }, x.buong) : '');
      it.addEventListener('click', () => pickBN(x));
      box.append(it);
    });
  }
  function loadBN() {
    const { t, ds } = docLuoi();
    bnList = ds;
    $id('hisad-bn-src').textContent = t ? ds.length + ' BN trên lưới #' + (t.id || '?') + ' · đọc lúc ' + new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : 'Không thấy lưới bệnh nhân trên trang.';
    if (HAD.cur) { const k = bnList.find((x) => cungBN(x, HAD.cur)); if (k) { k.maHIS = HAD.cur.maHIS; HAD.cur = k; } }
    veBN();
  }
  function vePbar() {
    const x = HAD.cur;
    $id('dt-p-ma').textContent = x ? (x.maBN || x.maHIS || '(lưới không có)') : '(chưa chọn)';
    $id('dt-p-ten').textContent = x ? x.hoTen : '';
    $id('dt-p-ns').textContent = x ? x.namSinh : '';
    $id('dt-p-gt').textContent = x ? x.gioiTinh : '';
    $id('dt-p-ba').textContent = x && x.maBA ? 'Mã BA ' + x.maBA : '';
  }
  HAD.vePbar = vePbar;
  async function pickBN(x) {
    if (dangChay()) { log('⚠ Đang chạy tờ điều trị – chưa đổi BN được (bấm ⛔ Dừng trước).'); return; }
    const khac = !HAD.cur || !cungBN(HAD.cur, x);
    HAD.cur = x; vePbar(); veBN(); veHint();
    if (khac && !(curLine() || {}).bn) datCdSau();
    cheDo('xem');
    try { await chonTrenHIS(x); log('✔ Đã chọn ' + x.hoTen + ' trên lưới HIS'); } catch (e) { log('⚠ ' + e.message); }
    HAD.emit('bn', x);
  }

  let hienTatCa = false;
  function veLines() {
    const box = $id('hisad-ln-list'); box.innerHTML = '';
    const q = boDau(($id('hisad-ln-tim') || {}).value);
    const loc = HAD.cur && !hienTatCa ? boDau(HAD.cur.hoTen) : '';
    const ds = lines.filter((l) => (!loc || (l.bn && boDau(l.bn.hoTen) === loc)) && (!q || boDau(l.name + ' ' + (l.bn ? l.bn.hoTen + ' ' + (l.bn.maBN || '') : '')).includes(q)));
    const nAll = $id('hisad-ln-all');
    if (nAll) { nAll.textContent = hienTatCa ? 'Chỉ BN đang chọn' : 'Hiện tất cả'; nAll.style.display = HAD.cur ? '' : 'none'; }
    if (!ds.length) box.append(h('div', { style: 'color:#888;font-size:12px;padding:6px' }, !lines.length ? 'Chưa có tờ – chọn BN ở cột đỏ rồi bấm + Thêm.' : loc && !q ? 'Chưa có tờ cho ' + HAD.cur.hoTen + ' – bấm + Thêm, hoặc Hiện tất cả rồi chuột phải một tờ → Nhân bản cho BN này.' : 'Không có tờ khớp ô tìm.'));
    ds.forEach((l) => {
      const tgEl = h('span', { class: 'dt-ln-tg', title: 'Bấm để sửa giờ của tờ điều trị này (ngày luôn là hôm nay lúc chạy)', style: 'color:#1565c0' },
        l.tg ? '🕘 ' + gioCua(l.tg) : '🕘 giờ HIS');
      tgEl.addEventListener('click', (e) => { e.stopPropagation(); suaTG(l, tgEl); });
      const chay = h('button', { type: 'button', class: 'hisad-btn hisad-btn-sm hisad-btn-green', title: 'Chạy tờ này (đối chiếu tên trên cột đỏ)', style: 'float:right;padding:1px 7px' }, '▶');
      chay.addEventListener('click', (e) => { e.stopPropagation(); chayTo(l.no); });
      const it = h('div', { class: 'hisad-item' + (l.no === selNo ? ' active' : '') + (l.loi ? ' err' : '') },
        chay,
        h('div', { style: 'font-weight:bold' }, l.bn ? l.bn.hoTen : l.name),
        h('div', { class: 'hisad-item-sub' }, l.bn ? [l.bn.maBN, l.name].filter(Boolean).join(' · ') : '⚠ chưa gắn BN (chuột phải → Gắn BN)'),
        tgEl,
        l.no === selNo ? tomTat(l) : '');
      it.addEventListener('click', () => chonDong(l.no));
      it.addEventListener('contextmenu', (e) => { e.preventDefault(); ctx(e, l); });
      box.append(it);
    });
  }
  function tomTat(l) {
    const E = HAD.engine || {};
    const ten = (c) => ((E.CLS_LIST || []).find((x) => x[0] === c) || [c, c])[1];
    const cls = l.cls || [];
    const box = h('div', { class: 'dt-tomtat' },
      h('div', {}, '🕘 Giờ tờ: ' + (gioCua(l.tg) || 'giờ HIS lúc chạy') + ' · 💊 Giờ thuốc, VT: ' + (l.thGio || 'giữ giờ HIS')),
      h('div', {}, '🧪 Dịch vụ: ', cls.length ? '' : '(không tick)', ...cls.map((c, i) => h('span', { class: /^PTTT/.test(c) ? 'pt' : '' }, (i ? ', ' : '') + ten(c)))),
      h('div', {}, '💊 Mẫu thuốc: ' + (l.thuocMau || '(không)')),
      h('div', {}, '🩹 Mẫu vật tư: ' + (l.vattuMau || '(không)')),
      cls.includes('PTTT1613') ? h('div', {}, '💊🩹 Đi kèm: thuốc ' + (l.thuocDK || '(không)') + ' · vật tư ' + (l.vattuDK || '(không)')) : '',
      cls.includes('PTTT1613') ? h('div', { class: 'pt' }, '🩺 PTTT1613: bắt đầu ' + (gioCua(l.tg) ? gioCong2(homNayS() + ' ' + gioCua(l.tg)) : 'giờ tờ + 2 phút') + ', 240 phút · ' +
        [l.ptv ? 'PTV ' + tenNV(l.ptv) : 'PTV (chưa chọn)', l.phu ? 'Phụ ' + tenNV(l.phu) : 'Phụ (chưa chọn)', l.maMay || 'Mã máy (chưa chọn)', ttTen(l.trinhTu) || 'Trình tự (chưa chọn)'].join(' · ')) : '');
    box.addEventListener('click', (e) => e.stopPropagation());
    return box;
  }
  const laHomNay = (t) => { const d = parseTG(t); return !!d && d.toDateString() === nowHIS().toDateString(); };
  const gioCong2 = (tg) => { const d = parseTG(tg); if (!d) return ''; d.setMinutes(d.getMinutes() + 2); return pad2(d.getHours()) + ':' + pad2(d.getMinutes()); };
  const fmtTG = (d) => pad2(d.getDate()) + '/' + pad2(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  function suaTG(l, host) {
    if (dangChay()) { log('⚠ Đang chạy tờ điều trị – chờ xong hoặc ⛔ Dừng.'); return; }
    const iG = gioNhanh(h('input', { class: 'dt-in', value: gioCua(l.tg) || gioCua(bayGio()), placeholder: '1600', style: 'width:52px', title: 'Giờ – gõ 1600, 730, 16 hoặc 16:00' }));
    const bOk = h('button', { type: 'button', title: 'Lưu giờ vào tờ' }, '✓');
    const bNow = h('button', { type: 'button', title: 'Dùng giờ HIS lúc chạy' }, '↺');
    const bHuy = h('button', { type: 'button', title: 'Thôi' }, '✕');
    const wrap = h('div', { class: 'dt-ln-tgedit' }, iG, bOk, bNow, bHuy);
    wrap.addEventListener('click', (e) => e.stopPropagation());
    const xong = (tg, ghi) => {
      l.tg = tg; saveLines();
      if (l.no === selNo) { setTG(tg ? homNayS() + ' ' + tg : bayGio()); tgState = 'giu'; }
      log(ghi); veLines();
    };
    bOk.addEventListener('click', () => {
      const g = chuanGio(iG.value);
      if (!g) { alert('✖ Giờ "' + iG.value + '" không đúng – gõ 1600, 730, 16 hoặc 16:00.'); iG.focus(); return; }
      iG.value = g;
      xong(g, '🕘 Giờ tờ "' + l.name + '": ' + g + ' (ngày = hôm nay lúc chạy)');
    });
    bNow.addEventListener('click', () => xong('', '🕘 Giờ tờ "' + l.name + '": giờ HIS lúc chạy'));
    bHuy.addEventListener('click', () => veLines());
    iG.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); setTimeout(() => bOk.click(), 0); }
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); veLines(); }
    });
    host.replaceWith(wrap); iG.focus(); iG.select();
  }
  function boChonDong() { selNo = 0; ui.lineNo = 0; saveUI(); veLines(); $id('dt-run-name').textContent = ''; }
  let formBan = false;
  function chonDong(no, xem) {
    if (dangChay()) { log('⚠ Đang chạy – chờ xong hoặc ⛔ Dừng.'); return; }
    if (no !== selNo && formBan && curLine()) {
      const cu = curLine();
      if (confirm('Khung giữa có chữ chưa lưu vào tờ "' + cu.name + '".\nOK = lưu vào tờ đó rồi đổi tờ · Huỷ = không lưu')) { if (!luuDong()) return; }
      else if (!confirm('Bỏ các chữ chưa lưu của tờ "' + cu.name + '" và đổi tờ?')) return;
    }
    formBan = false;
    selNo = no; ui.lineNo = no; saveUI();
    const l = curLine();
    napForm(l);
    veLines();
    if (l && l.bn && !xem) {
      const r = timBN(l.bn);
      if (r.x) { if (!HAD.cur || !cungBN(HAD.cur, r.x)) pickBN(r.x); else { cheDo('xem'); HAD.emit('bn', r.x); } }
      else { log('⚠ ' + r.loi); cheDo('xem'); }
      return;
    }
    cheDo(xem === 'nhap' || !l || !l.bn ? 'nhap' : 'xem');
  }
  function timBN(b) {
    loadBN();
    const up = (v) => String(v || '').replace(/\s+/g, '').toUpperCase(), nam = (v) => (String(v || '').match(/\d{4}/) || [])[0] || '';
    const id = idBN(b), ten = bnList.filter((x) => boDau(x.hoTen) === boDau(b.hoTen)), cungNam = (x) => !nam(b.namSinh) || !nam(x.namSinh) || nam(x.namSinh) === nam(b.namSinh);
    const vang = { loi: 'Không thấy "' + b.hoTen + '"' + (b.namSinh ? ' (' + b.namSinh + ')' : '') + ' trên lưới HIS hiện tại (cột đỏ) – lọc / tải lưới trên HIS rồi bấm 🔄' };
    const khacNam = () => ({ loi: 'Trên lưới HIS chỉ có người trùng tên "' + b.hoTen + '" sinh ' + ten.map((x) => x.namSinh).join(', ') + ', tờ này là của người sinh ' + b.namSinh + ' – không chạy' });
    let ds = id ? bnList.filter((x) => idBN(x) === id) : b.maBN ? bnList.filter((x) => up(x.maBN) === up(b.maBN)) : ten.filter(cungNam);
    if ((id || b.maBN) && ds.length && ds.some((x) => boDau(x.hoTen) !== boDau(b.hoTen))) return { loi: 'Mã BN của tờ này trên lưới là "' + ds[0].hoTen + '", không phải "' + b.hoTen + '"' };
    if (id && !ds.length) {
      const g = ten.filter(cungNam);
      if (ten.length && !g.length) return khacNam();
      if (g.length !== 1) return vang;
      return { loi: 'Trên lưới có "' + g[0].hoTen + '" (' + (g[0].namSinh || 'không rõ năm sinh') + ') trùng tên, nhưng mã BN trong HIS khác với người đã gắn vào tờ', hoi: g[0] };
    }
    if (!ds.length) return ten.length ? khacNam() : vang;
    if (ds.length > 1 && id) ds = ds.filter((x) => HAD.cur && cungBN(x, HAD.cur));
    if (id && !ds.length) return { loi: '"' + b.hoTen + '" có nhiều dòng trên lưới HIS – bấm đúng dòng ở cột đỏ rồi chạy lại' };
    if (ds.length > 1) return { loi: 'Có ' + ds.length + ' người tên "' + b.hoTen + '" trên lưới HIS – bấm đúng người ở cột đỏ, rồi chuột phải tờ → Gắn BN đang chọn' };
    return { x: ds[0], ro: !!id || (!!nam(b.namSinh) && nam(b.namSinh) === nam(ds[0].namSinh)) };
  }
  const anhBN = (x) => ({ id: idBN(x), hoTen: x.hoTen, maBN: x.maBN || '', namSinh: x.namSinh || '', gioiTinh: x.gioiTinh || '' });
  function ctx(e, l) {
    const old = $id('hisad-ctx'); if (old) old.remove();
    const m = h('div', { id: 'hisad-ctx', style: 'left:' + Math.min(e.clientX, innerWidth - 230) + 'px;top:' + Math.min(e.clientY, innerHeight - 260) + 'px' }, h('div', { class: 'hisad-ctx-hdr' }, l.name));
    const item = (t, fn, cls) => { const x = h('div', { class: 'hisad-ctx-item' + (cls ? ' ' + cls : '') }, t); x.addEventListener('click', () => { m.remove(); fn(); }); m.append(x); };
    item('✏ Đổi tên', () => { const v = prompt('Tên dòng:', l.name); if (v && v.trim()) { l.name = v.trim(); saveLines(); veLines(); } });
    item(HAD.cur ? '👤 Gắn BN đang chọn: ' + HAD.cur.hoTen : '👤 Gắn BN (chọn BN ở cột đỏ trước)', () => {
      if (!HAD.cur) { alert('Chọn BN ở cột đỏ trước.'); return; }
      if (l.bn && !(idBN(l.bn) ? cungBN(l.bn, HAD.cur) : boDau(l.bn.hoTen) === boDau(HAD.cur.hoTen) && l.bn.namSinh === HAD.cur.namSinh)) { boVit(l); if (l.no === selNo) { VIT_DO.forEach((k) => { $id(fId(k)).value = ''; $id(fId(k)).placeholder = ''; }); vitTruoc = {}; } }
      l.bn = anhBN(HAD.cur); saveLines(); veLines(); log('👤 Tờ "' + l.name + '" gắn BN ' + l.bn.hoTen + (l.bn.maBN ? ' (' + l.bn.maBN + ')' : ''));
    });
    if (l.bn) item('✖ Bỏ gắn BN', () => { l.bn = null; saveLines(); veLines(); });
    if (HAD.cur && !(l.bn && cungBN(l.bn, HAD.cur))) item('⧉ Nhân bản cho ' + HAD.cur.hoTen, () => {
      const c = JSON.parse(JSON.stringify(l)); c.no = nextNo(); c.loi = false; c.bn = anhBN(HAD.cur); boVit(c);
      lines.splice(lines.indexOf(l) + 1, 0, c); hienTatCa = false; saveLines(); veLines();
      log('⧉ Nhân bản tờ "' + l.name + '" cho ' + c.bn.hoTen + (c.bn.maBN ? ' (' + c.bn.maBN + ')' : '') + ' – sửa lại rồi 💾 Lưu vào tờ');
    });
    item('⧉ Nhân bản', () => { const c = JSON.parse(JSON.stringify(l)); c.no = nextNo(); c.name = l.name + ' (bản sao)'; c.loi = false; lines.splice(lines.indexOf(l) + 1, 0, c); saveLines(); veLines(); });
    item('⬆ Lên', () => { const i = lines.indexOf(l); if (i > 0) { lines.splice(i, 1); lines.splice(i - 1, 0, l); saveLines(); veLines(); } });
    item('⬇ Xuống', () => { const i = lines.indexOf(l); if (i < lines.length - 1) { lines.splice(i, 1); lines.splice(i + 1, 0, l); saveLines(); veLines(); } });
    item('🗑 Xoá dòng', () => { if (confirm('Xoá dòng "' + l.name + '"?')) { lines = lines.filter((x) => x !== l); saveLines(); if (selNo === l.no) boChonDong(); veLines(); } }, 'danger');
    document.body.append(m);
    setTimeout(() => document.addEventListener('click', () => m.remove(), { once: true }), 0);
  }
  $id('hisad-ln-add').addEventListener('click', () => {
    if (!HAD.cur && !confirm('Chưa chọn BN ở cột đỏ – thêm tờ chưa gắn BN?')) return;
    const v = prompt('Tên tờ mới' + (HAD.cur ? ' cho ' + HAD.cur.hoTen : '') + ':', 'Tờ điều trị'); if (!v || !v.trim()) return;
    const l = { no: nextNo(), name: v.trim(), kieu: 1, data: {}, cls: [], thuocMau: '', vattuMau: '', bn: HAD.cur ? anhBN(HAD.cur) : null };
    lines.push(l); saveLines(); chonDong(l.no, 'nhap');
  });

  function veCls(l) {
    const box = $id('dt-cls'); box.innerHTML = '';
    const E = HAD.engine; if (!E || !E.CLS_LIST) { box.append(h('div', { style: 'color:#888' }, '(không có danh sách CLS)')); return; }
    const on = new Set((l && l.cls) || []);
    let g = '';
    E.CLS_LIST.forEach((x) => {
      const gr = E.clsGroup ? E.clsGroup(x) : '';
      if (gr !== g) { g = gr; box.append(h('div', { class: 'hisad-cls-g' }, g)); }
      const cb = h('input', { type: 'checkbox', 'data-code': x[0] }); cb.checked = on.has(x[0]);
      box.append(h('label', { title: x[0] }, cb, h('span', {}, x[1])));
    });
    demCls();
  }
  const CD_SAU = 'Bệnh thận mạn tính, giai đoạn 5;Z49.1 Lọc máu ngoài cơ thể';
  function veCdSau() {
    const v = $id('dt-cdsau').value, dung = boDau(v).includes('benh than man tinh, giai doan 5');
    $id('dt-cdsau-ma').textContent = dung ? 'N18.5' : '';
    $id('dt-cdsau').style.borderColor = v.trim() === CD_SAU ? '' : '#e65100';
  }
  function datCdSau() { $id('dt-cdsau').value = CD_SAU; veCdSau(); }
  ['input', 'change'].forEach((n) => $id('dt-cdsau').addEventListener(n, (e) => { e.stopPropagation(); veCdSau(); }));
  $id('dt-cdsau-lai').addEventListener('click', (e) => { e.preventDefault(); datCdSau(); });
  function napForm(l) {
    datCdSau();
    const d = (l && l.data) || {};
    F_ALL.forEach((k) => { const e = $id(fId(k)); if (e) e.value = d[k] == null ? '' : d[k]; });
    vitNgay = (l && l.ngayVit) || ''; vitTruoc = Object.assign({}, l && l.vitTruoc); donVit();
    if (vitNgay === homNayS()) VIT_DO.forEach((k) => { $id(fId(k)).placeholder = ''; });
    setTG(l && gioCua(l.tg) ? homNayS() + ' ' + gioCua(l.tg) : bayGio());
    tgState = 'giu';
    veMau('thuoc', (l && l.thuocMau) || ''); veMau('vattu', (l && l.vattuMau) || '');
    $id('dt-dv-ngay').value = ''; $id('dt-dv-gio').value = '';
    $id('dt-th-ngay').value = ''; $id('dt-th-gio').value = (l && l.thGio) || '';
    $id('dt-sau').style.display = l ? '' : 'none';
    $id('dt-pttt-row').style.display = l ? '' : 'none';
    veNV('dt-ptv', (l && l.ptv) || ''); veNV('dt-phu', (l && l.phu) || ''); $id('dt-may').value = (l && l.maMay) || '';
    $id('dt-tt-trai').checked = !!(l && l.trinhTu === 'trai'); $id('dt-tt-phai').checked = !!(l && l.trinhTu === 'phai');
    veMauDK('dt-thuocdk', 'thuoc', (l && l.thuocDK) || ''); veMauDK('dt-vattudk', 'vattu', (l && l.vattuDK) || '');
    $id('dt-cls-wrap').style.display = 'none';
    veCls(l);
    $id('dt-run-name').textContent = l ? (l.bn ? l.bn.hoTen + ' · ' : '') + l.name : '';
    veHint();
    formBan = false;
  }
  function veHint() {
    const l = curLine(), el = $id('dt-hint');
    if (l && !l.bn && !HAD.cur) { el.textContent = '⚠ Tờ chưa gắn BN và chưa chọn BN ở cột đỏ – chỉ sửa mẫu, chưa chạy được'; el.style.color = '#e65100'; return; }
    el.style.color = '#e65100';
    el.textContent = '';
  }
  function setTG(v) {
    const [n, g] = String(v || '').trim().split(/\s+/);
    $id('dt-f-tgNgay').value = n || ''; $id('dt-f-tgGio').value = g ? g.slice(0, 5) : '';
    $id('dt-f-tgNgay').style.outline = $id('dt-f-tgGio').style.outline = '';
    $id(fId('tgChiDinh')).value = v || '';
    tgTay = false;
  }
  function syncTG() {
    const rn = $id('dt-f-tgNgay').value, rg = $id('dt-f-tgGio').value;
    const n = chuanNgay(rn), g = chuanGio(rg);
    if (n) $id('dt-f-tgNgay').value = n;
    if (g) $id('dt-f-tgGio').value = g;
    $id(fId('tgChiDinh')).value = (n || rn.trim()) + ' ' + (g || rg.trim());
    return !n ? 'Ngày "' + rn + '" không đúng (gõ 2412, 24 hoặc 24/12/2026)' : !g ? 'Giờ "' + rg + '" không đúng (gõ 1600, 730, 16 hoặc 16:00)' : '';
  }
  function veNV(id, chon) {
    const sel = $id(id), ds = (id === 'dt-phu' ? NV_PHU : NV_PTV).slice();
    if (chon && !ds.some((x) => x[0] === chon)) ds.push([chon, '']);
    sel.innerHTML = ''; sel.append(h('option', { value: '' }, '(chưa chọn)'));
    ds.forEach(([m, t]) => sel.append(h('option', { value: m }, t ? t + ' · ' + m : m)));
    sel.append(h('option', { value: '__them' }, '➕ Thêm / dán danh sách…'));
    if (ds.length) sel.append(h('option', { value: '__xoa' }, '🗑 Bỏ người khỏi danh sách…'));
    sel.value = chon || ''; sel.dataset.cu = sel.value;
  }
  function docNV(chu, loai) {
    const sai = []; let n = 0, dau = '';
    String(chu || '').split(/[;\n]+/).map((x) => x.trim()).filter(Boolean).forEach((d) => {
      const o = d.split('|').map((x) => x.trim()), k = /^(ptv|phu)$/i.test(o[0]) ? o.shift().toLowerCase() : loai;
      if (!/^[A-Za-z]{2,6}\.[\w.]+$/.test(o[0] || '')) { sai.push(d); return; }
      HAD.engine.themNV(k, o[0], o[1] || ''); n++; if (k === loai && !dau) dau = o[0];
    });
    return { n, sai, dau };
  }
  ['dt-ptv', 'dt-phu'].forEach((id) => $id(id).addEventListener('change', (e) => {
    const sel = e.target, loai = id === 'dt-phu' ? 'phu' : 'ptv', cu = sel.dataset.cu || '';
    if (sel.value === '__them') {
      const r = docNV(prompt('Nhập Mã tài khoản | Họ tên (vd LGG.123 | Nguyễn Văn A), nhiều người cách nhau dấu ;\nDán danh sách có PTV| hoặc PHU| ở đầu thì script tự xếp vào đúng ô.', ''), loai);
      if (r.sai.length) alert('Không đọc được: ' + r.sai.join(' ; '));
      if (r.n) log('👤 Đã lưu ' + r.n + ' người vào máy này');
      const kia = loai === 'phu' ? 'dt-ptv' : 'dt-phu'; veNV(kia, $id(kia).value);
      veNV(id, r.n === 1 && r.dau ? r.dau : cu);
    } else if (sel.value === '__xoa') {
      const m = (prompt('Bỏ mã nào khỏi danh sách?\n' + (loai === 'phu' ? NV_PHU : NV_PTV).map((x) => x[0] + ' ' + x[1]).join('\n'), cu) || '').trim();
      if (m) HAD.engine.boNV(loai, m);
      veNV(id, m === cu ? '' : cu);
    } else sel.dataset.cu = sel.value;
  }));
  const K_MAU = 'dtnt.mau.v1';
  const dsMau = () => Object.assign({ thuoc: [], vattu: [], thuocDK: [], vattuDK: [] }, readJSON(K_MAU, {}) || {});
  function veMau(loai, chon) {
    const sel = $id(loai === 'thuoc' ? 'dt-thuoc' : 'dt-vattu'); if (!sel) return;
    const ds = dsMau()[loai].slice();
    if (chon && !ds.includes(chon)) ds.push(chon);
    sel.innerHTML = '';
    sel.append(h('option', { value: '' }, '(không chọn mẫu)'));
    ds.forEach((n) => sel.append(h('option', { value: n }, n)));
    sel.append(h('option', { value: '__them' }, '➕ Thêm tên mẫu…'));
    if (ds.length) sel.append(h('option', { value: '__xoa' }, '🗑 Bỏ tên khỏi danh sách…'));
    sel.value = chon || '';
    sel.dataset.cu = sel.value;
  }
  function veMauDK(id, loai, chon) {
    const sel = $id(id); if (!sel) return;
    const ds = dsMau()[loai + 'DK'].slice(); if (chon && !ds.includes(chon)) ds.push(chon);
    sel.innerHTML = ''; sel.append(h('option', { value: '' }, '(không chọn mẫu)'));
    ds.forEach((n) => sel.append(h('option', { value: n }, n)));
    sel.append(h('option', { value: '__them' }, '➕ Thêm tên mẫu…'));
    if (ds.length) sel.append(h('option', { value: '__xoa' }, '🗑 Bỏ tên khỏi danh sách…'));
    sel.value = chon || '';
    sel.dataset.cu = sel.value;
  }
  [['dt-thuocdk', 'thuoc', 'thuốc đi kèm'], ['dt-vattudk', 'vattu', 'vật tư đi kèm']].forEach(([id, loai, ten]) => $id(id).addEventListener('change', (e) => {
    const sel = e.target, k = loai + 'DK', m = dsMau();
    if (sel.value === '__them') {
      const v = (prompt('Tên mẫu ' + ten + ' hao phí (đúng như tên trong HIS):', '') || '').trim();
      if (v) { if (!m[k].includes(v)) { m[k].push(v); writeJSON(K_MAU, m); } veMauDK(id, loai, v); } else veMauDK(id, loai, sel.dataset.cu || '');
    } else if (sel.value === '__xoa') {
      const v = (prompt('Bỏ tên nào khỏi danh sách mẫu ' + ten + '?\n' + m[k].join('\n'), sel.dataset.cu || '') || '').trim();
      if (v && m[k].includes(v)) { m[k] = m[k].filter((x) => x !== v); writeJSON(K_MAU, m); }
      veMauDK(id, loai, sel.dataset.cu === v ? '' : (sel.dataset.cu || ''));
    } else sel.dataset.cu = sel.value;
    formBan = true;
    log('💊 Mẫu ' + ten + ': ' + (sel.value || '(không chọn)') + ' – bấm 💾 Lưu vào dòng để giữ cho tờ');
  }));
  const K_ANH = 'tnt.anh.v1';
  const docAnh = () => { try { return JSON.parse(GM_getValue(K_ANH, 'null')); } catch (_) { return null; } };
  function veAnh() { const a = docAnh(); $id('dt-anh-ten').textContent = a ? '✔ ' + a.name : '(chưa chọn)'; $id('dt-anh-xoa').style.display = a ? '' : 'none'; }
  $id('dt-anh').addEventListener('change', (e) => {
    const f = e.target.files && e.target.files[0]; if (!f) return;
    if (f.size > 4 * 1024 * 1024) { alert('Ảnh lớn hơn 4 MB – chọn ảnh nhỏ hơn.'); e.target.value = ''; return; }
    const rd = new FileReader();
    rd.onload = () => { GM_setValue(K_ANH, JSON.stringify({ name: f.name, type: f.type || 'image/jpeg', data: rd.result })); e.target.value = ''; veAnh(); log('🖼 Ảnh PTTT dùng chung: ' + f.name); };
    rd.readAsDataURL(f);
  });
  $id('dt-anh-xoa').addEventListener('click', () => { if (confirm('Bỏ ảnh PTTT dùng chung?')) { GM_setValue(K_ANH, 'null'); veAnh(); } });
  veAnh();
  ['dt-thuoc', 'dt-vattu'].forEach((id) => $id(id).addEventListener('change', (e) => {
    const sel = e.target, loai = sel.dataset.loai, m = dsMau();
    if (sel.value === '__them') {
      const v = (prompt('Tên mẫu ' + (loai === 'thuoc' ? 'thuốc' : 'vật tư') + ' (đúng như tên trong HIS):', '') || '').trim();
      if (v) { if (!m[loai].includes(v)) { m[loai].push(v); writeJSON(K_MAU, m); } veMau(loai, v); } else veMau(loai, sel.dataset.cu || '');
      formBan = true; return;
    }
    if (sel.value === '__xoa') {
      const v = (prompt('Bỏ tên nào khỏi danh sách?\n' + m[loai].join('\n'), sel.dataset.cu || '') || '').trim();
      if (v && m[loai].includes(v)) { m[loai] = m[loai].filter((x) => x !== v); writeJSON(K_MAU, m); }
      veMau(loai, sel.dataset.cu === v ? '' : (sel.dataset.cu || '')); formBan = true; return;
    }
    sel.dataset.cu = sel.value;
  }));
  function demCls() { const n = document.querySelectorAll('#dt-cls input[type=checkbox]:checked').length; $id('dt-cls-mo').textContent = '🧪 Dịch vụ (' + n + ') ' + ($id('dt-cls-wrap').style.display === 'none' ? '▾' : '▴'); }
  $id('dt-cls-mo').addEventListener('click', () => { const w = $id('dt-cls-wrap'); w.style.display = w.style.display === 'none' ? '' : 'none'; demCls(); });
  $id('dt-cls').addEventListener('change', demCls);
  function docGioSau() {
    const o = { loi: '' };
    for (const [k, id, nhan] of [['dvNgay', 'dt-dv-ngay', 'Ngày dịch vụ'], ['dvGio', 'dt-dv-gio', 'Giờ dịch vụ'], ['thNgay', 'dt-th-ngay', 'Ngày thuốc, vật tư'], ['thGio', 'dt-th-gio', 'Giờ thuốc, vật tư']]) {
      const raw = $id(id).value.trim();
      if (!raw) { o[k] = ''; continue; }
      const v = /Ngay|Ngày/.test(k + nhan) && /Ngay$/.test(k) ? chuanNgay(raw) : chuanGio(raw);
      if (!v) { o.loi = o.loi || (nhan + ' "' + raw + '" không đúng'); o[k] = raw; continue; }
      $id(id).value = v; o[k] = v;
    }
    return o;
  }
  $id('dt-dv-pttt').addEventListener('click', (e) => {
    e.stopPropagation();
    const r = docPTTT(); if (!r.ds.length) { alert(r.msg); return; }
    const old = $id('dt-pttt-pop'); if (old) old.remove();
    const rc = e.currentTarget.getBoundingClientRect();
    const pop = h('div', { id: 'dt-pttt-pop', style: 'left:' + Math.max(4, Math.min(rc.left, innerWidth - 300)) + 'px;top:' + (rc.bottom + 4) + 'px' });
    r.ds.forEach((x) => {
      const it = h('div', {}, h('b', {}, x.gio), ' · ' + (x.ten || '(không rõ tên)'));
      it.addEventListener('click', () => { const g = x.gio.split(' ')[1]; $id('dt-dv-gio').value = g; formBan = true; pop.remove(); log('🩹 Giờ dịch vụ lấy theo thủ thuật: ' + g); });
      pop.append(it);
    });
    document.body.append(pop);
    setTimeout(() => document.addEventListener('click', () => pop.remove(), { once: true }), 0);
  });
  function docForm() {
    syncTG();
    const f = {};
    F_ALL.forEach((k) => { const e = $id(fId(k)); f[k] = e ? String(e.value || '').trim() : ''; });
    return f;
  }
  let tgState = 'giu';
  ['dt-f-tgNgay', 'dt-f-tgGio'].forEach((id) => $id(id).addEventListener('input', () => { tgState = 'sua'; }));
  let tgTay = false;
  $id('dt-f-tgNgay').addEventListener('input', () => { tgTay = true; });
  VIT_DO.forEach((k) => $id(fId(k)).addEventListener('input', (e) => { donVit(e.target); vitNgay = homNayS(); }));
  function capNhatTG() {
    if (tgTay) return;
    const cu = $id('dt-f-tgNgay').value + ' ' + $id('dt-f-tgGio').value, l = curLine(), g = tgState === 'now' ? '' : tgState === 'sua' ? chuanGio($id('dt-f-tgGio').value) : gioCua(l && l.tg);
    if (tgState === 'sua' && !g) return;
    setTG(g ? homNayS() + ' ' + g : bayGio());
    const moi = $id('dt-f-tgNgay').value + ' ' + $id('dt-f-tgGio').value;
    if (moi !== cu) log('🕘 Giờ tờ tính lại lúc bấm chạy: ' + cu + ' → ' + moi);
  }
  const clsTick = () => [...document.querySelectorAll('#dt-cls input[type=checkbox]')].filter((c) => c.checked).map((c) => c.dataset.code);
  $id('dt-tg-now').addEventListener('click', async () => { const l = curLine(), co = await layGioHIS(true); if (curLine() !== l) return; if (!co) { veGioHIS(); alert('Chưa lấy được giờ HIS. Gõ giờ tờ vào ô Giờ, hoặc thử lại sau.'); return; } veGioHIS(); setTG(bayGio()); tgState = 'now'; });
  $id('dt-clear').addEventListener('click', () => { F_ALL.forEach((k) => { const e = $id(fId(k)); if (e) e.value = ''; }); setTG(bayGio()); tgState = 'now'; formBan = true; });
  function luuDong() {
    const l = curLine(); if (!l) { alert('Chọn 1 dòng ở cột xanh trước.'); return false; }
    const f = docForm(); const tg = f.tgChiDinh; delete f.tgChiDinh;
    if (tgState === 'sua') { const loi = syncTG() || kiemTG(tg); if (loi) { alert('✖ ' + loi + '.'); return false; } l.tg = gioCua(fmtTG(parseTG(tg))); }
    else if (tgState === 'now') l.tg = '';
    tgState = 'giu';
    const gs = docGioSau(); if (gs.loi) { alert('✖ ' + gs.loi + '.'); return false; }
    const vit = VIT_DO.filter((k) => f[k]);
    if (vit.length) { l.ngayVit = vitNgay; l.vitTruoc = {}; vit.forEach((k) => { l.vitTruoc[k] = f[k]; }); } else { l.ngayVit = ''; l.vitTruoc = Object.assign({}, vitTruoc); }
    l.data = f; l.thuocMau = $id('dt-thuoc').value.trim(); l.vattuMau = $id('dt-vattu').value.trim();
    l.dvNgay = ''; l.dvGio = ''; l.thNgay = ''; l.thGio = gs.thGio;
    l.ptv = $id('dt-ptv').value; l.phu = $id('dt-phu').value; l.maMay = $id('dt-may').value; l.trinhTu = docTT();
    l.thuocDK = $id('dt-thuocdk').value; l.vattuDK = $id('dt-vattudk').value;
    l.cls = clsTick();
    saveLines(); formBan = false; veLines(); log('💾 Đã lưu nội dung vào dòng "' + l.name + '"');
    return true;
  }
  $id('dt-save').addEventListener('click', () => { luuDong(); });
  $id('hisad-pane-kb').addEventListener('input', () => { formBan = true; });
  $id('hisad-pane-kb').addEventListener('change', () => { formBan = true; });

  function cheDo(m) {
    if (m === 'nhap' && !curLine()) { m = 'xem'; log('Chọn 1 dòng ở cột xanh để nhập phiếu điều trị.'); }
    modal.classList.toggle('che-xem', m !== 'nhap');
    $id('dt-xem').style.outline = m !== 'nhap' ? '2px solid #1565c0' : '';
    $id('dt-nhap').style.outline = m === 'nhap' ? '2px solid #1565c0' : '';
  }
  HAD._cheDo = (xem) => cheDo(xem ? 'xem' : 'nhap');
  $id('dt-xem').addEventListener('click', () => cheDo('xem'));
  $id('dt-nhap').addEventListener('click', () => cheDo('nhap'));

  function parseTG(s) {
    const m = String(s || '').trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
    if (!m) return null;
    const d = new Date(+m[3], +m[2] - 1, +m[1], +m[4], +m[5], +(m[6] || 0));
    return d.getDate() === +m[1] && d.getMonth() === +m[2] - 1 ? d : null;
  }
  function parseNgay(s) {
    const m = String(s || '').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/);
    return m ? new Date(+m[3], +m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0)) : null;
  }
  function kiemTG(s) {
    const d = parseTG(s);
    if (!d) return 'TG chỉ định chưa đúng dạng dd/mm/yyyy hh:mm';
    const now = nowHIS(), cuoiNgay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);
    if (d > cuoiNgay) return 'TG chỉ định sang ngày khác (sau hôm nay)';
    const vao = HAD.cur && parseNgay(HAD.cur.ngayVao);
    if (vao && d < vao) return 'TG chỉ định sớm hơn ngày vào (' + HAD.cur.ngayVao + ')';
    return '';
  }

  const dangChay = () => !!(HAD.engine && HAD.engine.isRunning());
  let runInfo = null;
  const THIEU_CA = 'Mật khẩu CA (ô 🔐) – script sẽ chờ bạn nhập lúc ký';
  const thieuPTTT = (line) => [['Trình tự PTTT', line.trinhTu], ['PTV/TTV chính', line.ptv], ['Phụ', line.phu], ['Mã máy', line.maMay], ['Mẫu thuốc đi kèm', line.thuocDK], ['Mẫu VT đi kèm', line.vattuDK], ['Ảnh PTTT', docAnh()]].filter((x) => !x[1]).map((x) => x[0]);
  function canhGio(f, thTg, coPttt) {
    const canh = [], dTG = parseTG(f.tgChiDinh), now = nowHIS(), g = (x) => x.split(' ')[1].slice(0, 5);
    if (dTG > now) canh.push('Giờ tờ ' + g(f.tgChiDinh) + ' muộn hơn giờ hiện tại');
    if (thTg && parseTG(thTg) > now) canh.push('Giờ thuốc, vật tư ' + g(thTg) + ' muộn hơn giờ hiện tại');
    if (thTg && parseTG(thTg) < dTG) canh.push('Giờ thuốc, vật tư ' + g(thTg) + ' sớm hơn giờ tờ ' + g(f.tgChiDinh));
    if (coPttt) { const het = new Date(dTG.getTime() + 242 * 60000); if (het > now) canh.push('Phiếu PTTT: ký khi ca lọc chưa hết giờ (tính tới ' + fmtTG(het).split(' ')[1] + ')'); }
    if (!laHomNay(f.tgChiDinh)) canh.push('Ngày của tờ (' + f.tgChiDinh.split(' ')[0] + ') không phải hôm nay');
    return canh;
  }
  function canXem(f, l, bn, chiPttt) {
    const y = [], d = parseTG(f.tgChiDinh), now = nowHIS(), g = (x) => fmtTG(x).split(' ')[1];
    if (!chiPttt && !laHomNay(f.tgChiDinh)) y.push('Ngày của tờ là ' + f.tgChiDinh.split(' ')[0] + ', không phải hôm nay');
    if (d > now) y.push('Giờ tờ ' + g(d) + ' muộn hơn giờ hiện tại');
    if (chiPttt) return y;
    const c = HAD.engine.daChay(bn, l.no, f.tgChiDinh);
    if (c) y.push('Hôm đó script đã tạo tờ cho BN này: giờ tờ ' + c.tg.split(' ')[1] + ', chạy lúc ' + g(new Date(c.luc)) + ', ' + (c.ky ? 'đã ký' : 'CHƯA ký') + '. Chạy nữa sẽ có thêm một tờ mới');
    if (Object.keys(vitTruoc).length && VIT_DO.every((k) => !f[k])) y.push('Chưa nhập sinh hiệu hôm nay (lần trước: ' + F_VIT.filter(([k]) => vitTruoc[k]).map(([k, t]) => (k === 'haLow' ? 'HA dưới' : k === 'haHigh' ? 'HA trên' : t.replace(/ \(.*/, '')) + ' ' + vitTruoc[k]).join(', ') + ')');
    return y;
  }
  function hoiThieu(thieu, dau, coPttt, xem) {
    xem = xem || [];
    if (!thieu.length && !xem.length) return true;
    const khongKy = coPttt && thieu.some((x) => /^(Trình tự|PTV|Phụ|Mã máy)/.test(x));
    return confirm(dau + (xem.length ? '\n\n⚠ Xem lại:\n' + xem.map((x) => '- ' + x).join('\n') : '') + (thieu.length ? '\n\n⚠ Chưa chọn:\n' + thieu.map((x) => '- ' + x).join('\n') : '') + (khongKy ? '\n\nThiếu Trình tự / PTV / Phụ / Mã máy thì phiếu PTTT và tờ điều trị không ký.' : '') + '\n\nOK = vẫn chạy' + (thieu.length ? ', bỏ các mục chưa chọn' : '') + '\nHuỷ = về bảng');
  }
  async function chayPTTT() { await chayDong(true); }
  async function chayDong(chiPttt) {
    chiPttt = chiPttt === true;
    const E = HAD.engine; if (!E) { alert('Bộ máy chưa sẵn sàng.'); return; }
    if (dangChay()) { const r = E.run(runInfo ? runInfo.no : -1, runInfo ? runInfo.prof : {}, []); if (r === 'resume') { anBang(); return; } log('⚠ Đang chạy – chờ xong hoặc ⛔ Dừng.'); return; }
    const conMo = [['divDlgPhieuDieuTriifmView', 'Phiếu điều trị'], ['divDlgDichVuifmView', 'Chỉ định dịch vụ'], ['dlgPTTTifmView', 'Cập nhật phẫu thuật thủ thuật'], ['divDlgTaoPhieuThuoc02D010ifmView', 'Tạo phiếu thuốc'], ['divDlgTaoPhieuThuoc02D015ifmView', 'Tạo phiếu vật tư']].find(([id]) => [...document.querySelectorAll('iframe[id="' + id + '"]')].some(vis));
    if (conMo) { alert('Popup "' + conMo[1] + '" đang mở trên HIS – ký hoặc đóng popup đó rồi bấm lại.'); return; }
    const l = curLine(); if (!l) { alert('Chọn 1 tờ ở cột xanh trước.'); return; }
    if (chiPttt && !l.tg && tgState !== 'sua') { alert('Tờ đang để "giờ HIS" – gõ đúng giờ của tờ đã có trên HIS (vd 2100) ở ô Giờ rồi bấm lại.'); return; }
    let bn = HAD.cur;
    if (l.bn) {
      const r = timBN(l.bn);
      if (!r.x && !(r.hoi && confirm('⚠ ' + r.loi + '.\n\nOK = đúng là người này, nhớ cho lần sau\nHuỷ = không chạy'))) { if (!r.hoi) alert('✖ ' + r.loi + '.'); return; }
      bn = r.x || r.hoi;
      if ((r.hoi || r.ro) && idBN(bn) && idBN(l.bn) !== idBN(bn)) { l.bn = anhBN(bn); saveLines(); }
      if (!HAD.cur || !cungBN(HAD.cur, bn)) { HAD.cur = bn; vePbar(); veBN(); veHint(); HAD.emit('bn', bn); }
    }
    if (!bn) { alert('Tờ chưa gắn BN – chọn BN ở cột đỏ (hoặc chuột phải tờ → Gắn BN) trước.'); return; }
    const coGioHIS = await layGioHIS(true); veGioHIS();
    if (dangChay()) return;
    if (curLine() !== l) { log('⚠ Đã đổi tờ trong lúc lấy giờ HIS – bấm chạy lại'); return; }
    if (!coGioHIS && !chiPttt && (tgState === 'now' || (tgState !== 'sua' && !gioCua(l.tg)))) { alert('Chưa lấy được giờ HIS nên script không tự đặt giờ tờ.\n\nGõ giờ tờ vào ô Giờ, hoặc thử lại sau.'); return; }
    if (!chiPttt) { capNhatTG(); donVit(); }
    const f = docForm();
    const loiTG = syncTG() || kiemTG(f.tgChiDinh); if (loiTG) { alert('✖ ' + loiTG + '.'); return; }
    if (!chiPttt && !f.dienBien) { alert('✖ Tờ cần có Diễn biến bệnh (ô bắt buộc trên phiếu).'); return; }
    let s = dongDangChonHIS();
    if (!cungBN(s, bn)) { try { await chonTrenHIS(bn); } catch (e) { alert('✖ ' + e.message); return; } s = dongDangChonHIS(); }
    if (!cungBN(s, bn)) { alert('✖ Dòng đang chọn trên lưới HIS không phải ' + bn.hoTen + '.'); return; }
    if (!bn.maBN && !bn.maHIS && HAD.layMaBN) {
      try { bn.maHIS = await HAD.layMaBN(bn); } catch (e) { log('⚠ Lấy Mã BN từ HIS lỗi: ' + (e && e.message || e)); }
      if (bn.maHIS) vePbar(); else log('⚠ Chưa có Mã BN từ HIS – popup chỉ đối chiếu được tên');
      if (dangChay()) return;
    }
    const cls = clsTick();
    const gs = docGioSau();
    if (gs.loi) { alert('✖ ' + gs.loi + '.'); return; }
    const ngayTG = String(f.tgChiDinh).split(' ')[0];
    const dvTg = '';
    const thTg = gs.thGio ? ngayTG + ' ' + gs.thGio : '';
    if (thTg) { const e = kiemTG(thTg); if (e) { alert('✖ Giờ thuốc, vật tư: ' + e.replace('TG chỉ định ', '') + '.'); return; } }
    const line = Object.assign({}, l, { thuocMau: $id('dt-thuoc').value.trim(), vattuMau: $id('dt-vattu').value.trim(), cls, dvTg, thTg,
      ptv: $id('dt-ptv').value, phu: $id('dt-phu').value, maMay: $id('dt-may').value, trinhTu: docTT(),
      thuocDK: $id('dt-thuocdk').value, vattuDK: $id('dt-vattudk').value, cdSau: $id('dt-cdsau').value.trim() });
    const coPttt = cls.includes('PTTT1613');
    if (chiPttt) {
      const thieuP = thieuPTTT(line); if (!caMK()) thieuP.push(THIEU_CA);
      if (!hoiThieu(thieuP, 'Chỉ chạy phiếu PTTT của tờ ' + f.tgChiDinh + ' cho ' + bn.hoTen, true, canXem(f, l, bn, true))) return;
      const cu = E.daKeDK(bn, f.tgChiDinh).filter((k) => (/^thuốc/.test(k) ? line.thuocDK : line.vattuDK));
      const boDK = cu.length > 0 && confirm('Lượt trước script đã lưu cho tờ ' + f.tgChiDinh.split(' ')[1].slice(0, 5) + ': ' + cu.join(', ') + '.\n\nOK = không kê lại\nHuỷ = kê lại (HIS sẽ có thêm phiếu)');
      let pp; try { pp = E.buildPTTT(line, f, canhGio(f, '', true), boDK); } catch (e) { alert('✖ ' + e.message); return; }
      pp.bn = bn; pp.name = l.name + ' – chỉ phiếu PTTT'; anKQ();
      const rp = E.run(l.no, pp, ['PTTT1613']);
      if (rp === 'run') { runInfo = { no: l.no, prof: pp, ten: pp.name, bn }; l.loi = false; saveLines(); veLines(); anBang(); }
      else log('⚠ Không chạy được (' + rp + ')');
      return;
    }
    const thieu = [], canh = canhGio(f, thTg, coPttt);
    if (!line.thuocMau) thieu.push('Mẫu thuốc');
    if (!line.vattuMau) thieu.push('Mẫu vật tư');
    if (coPttt) thieu.push(...thieuPTTT(line));
    if (!caMK()) thieu.push(THIEU_CA);
    const mm = dsMau();
    if (line.thuocMau && !mm.thuoc.includes(line.thuocMau)) canh.push('Mẫu thuốc "' + line.thuocMau + '" không có trong danh sách tên mẫu');
    if (line.vattuMau && !mm.vattu.includes(line.vattuMau)) canh.push('Mẫu vật tư "' + line.vattuMau + '" không có trong danh sách tên mẫu');
    if (!hoiThieu(thieu, 'Chạy "' + l.name + '" cho ' + bn.hoTen, coPttt, canXem(f, l, bn))) return;
    let prof;
    try { prof = E.build(line, f, canh); } catch (e) { alert('✖ ' + e.message); return; }
    prof.bn = bn;
    anKQ();
    const r = E.run(l.no, prof, cls);
    if (r === 'run') { runInfo = { no: l.no, prof, ten: l.name, bn }; l.loi = false; saveLines(); veLines(); anBang(); }
    else log('⚠ Không chạy được (' + r + ')');
  }
  $id('dt-run').addEventListener('click', () => chayDong());
  $id('dt-run-pttt').addEventListener('click', chayPTTT);
  async function chayTo(no) {
    if (dangChay()) { log('⚠ Đang chạy – chờ xong hoặc ⛔ Dừng.'); return; }
    if (no !== selNo) { chonDong(no, 'nhap'); if (selNo !== no) return; }
    await chayDong();
  }
  const kqBox = h('div', { id: 'dt-kq', style: 'display:none;position:fixed;right:14px;bottom:60px;z-index:2147483646;background:#fff;border:2px solid #1565c0;border-radius:8px;box-shadow:0 4px 18px rgba(0,0,0,.3);padding:10px 12px;max-width:460px;font:13px Arial;color:#263238' });
  document.body.append(kqBox);
  function anKQ() { kqBox.style.display = 'none'; }
  HAD.on('ketQua', (o) => {
    if (!o) return;
    kqBox.innerHTML = '';
    const ten = runInfo ? runInfo.bn.hoTen + ' · ' + runInfo.ten : '';
    const coCanh = (o.kq || []).some((x) => x[0] === '⚠');
    kqBox.style.borderColor = o.ok ? (coCanh ? '#e65100' : '#2e7d32') : '#c62828';
    const dong = h('button', { type: 'button', class: 'hisad-btn hisad-btn-sm hisad-btn-light', style: 'float:right' }, 'Đóng');
    dong.addEventListener('click', anKQ);
    kqBox.append(dong, h('div', { style: 'font-weight:bold;margin-bottom:6px;color:' + (o.ok ? (coCanh ? '#e65100' : '#2e7d32') : '#c62828') }, (o.ok ? (coCanh ? '⚠ Xong, có cảnh báo' : '✔ Xong') : o.xong ? '⚠ Xong, có phần chưa làm' : '✖ Dừng lượt') + (ten ? ': ' + ten : '')));
    (o.kq || []).forEach(([a, b]) => kqBox.append(h('div', { style: 'margin:2px 0;color:' + (a === '✖' ? '#c62828' : a === '⚠' ? '#e65100' : a === '⏱' ? '#546e7a' : '#2e7d32') }, a + ' ' + b)));
    kqBox.append(h('div', { style: 'margin-top:6px;font-size:11px;color:#78909c' }, 'Phiếu thuốc, vật tư không ký số. Kiểm tra lại trên HIS.'));
    kqBox.style.display = 'block';
  });

  let boxMode = '';
  function veRunbox(st, extra) {
    const mau = { run: '#43a047', pause: '#ef6c00', err: '#c62828', ok: '#1565c0', tool: '#00897b' }[st] || '#546e7a';
    runbox.style.background = mau;
    const ten = runInfo ? runInfo.ten + ' · ' + runInfo.bn.hoTen : '';
    const chu = { run: '⏳ Đang chạy: ' + ten, pause: HAD.lyDung ? '⏸ ' + HAD.lyDung + ', xong bấm F9 / Ctrl · ' + ten : '⏸ Tạm dừng – làm trên HIS rồi bấm F9 / Ctrl: ' + ten, err: '✖ Lỗi – bấm để về bảng: ' + ten, ok: '✔ Xong – bấm để về bảng: ' + ten, tool: extra || '' }[st] || ten;
    runbox.textContent = chu + (st === 'run' || st === 'pause' ? '  (bấm ô này = huỷ & về bảng)' : '');
    runbox.style.display = 'block';
  }
  function anBang() { overlay.style.display = 'none'; boxMode = 'run'; veRunbox('run'); }
  runbox.addEventListener('click', () => {
    if (boxMode === 'run' && dangChay()) { if (!confirm('Huỷ lượt đang chạy và về bảng?')) return; HAD.engine.stop(); }
    runbox.style.display = 'none'; boxMode = ''; moBang();
  });
  HAD.on('engine', (s) => {
    if (!s || boxMode !== 'run') return;
    if (s.st === 'run' || s.st === 'pause' || s.st === 'err' || s.st === 'ok') veRunbox(s.st);
    if (s.st === 'err' && runInfo) { const l = lines.find((x) => x.no === runInfo.no); if (l) { l.loi = true; saveLines(); veLines(); } }
  });
  function pdtDoc() {
    const fr = [...document.querySelectorAll('iframe[src*="NGT02K015_PhieuDT"], iframe#divDlgPhieuDieuTriifmView')].filter(vis).pop();
    try { return fr && fr.contentDocument; } catch (_) { return null; }
  }
  modal.querySelectorAll('[data-his]').forEach((b) => b.addEventListener('click', () => {
    if (dangChay()) { log('⚠ Đang chạy tờ điều trị.'); return; }
    const d = pdtDoc();
    if (!d) { alert('Chưa thấy phiếu điều trị đang mở trên HIS.\nBấm Tạo phiếu điều trị trên HIS trước.'); return; }
    if (!HAD.cur) { alert('Chọn BN ở cột đỏ trước.'); return; }
    const E = HAD.engine || {};
    const ma = E.maOfDoc ? E.maOfDoc(d) : '', ten = E.tenOfDoc ? E.tenOfDoc(d) : '';
    if (!ma && !ten) { alert('✖ Không đọc được Mã BN / Tên BN trong phiếu điều trị đang mở – script không bấm.'); return; }
    if ((ma && E.lechMa(ma, HAD.cur)) || (ten && HAD.cur.hoTen && boDau(ten) !== boDau(HAD.cur.hoTen))) {
      alert('✖ Phiếu điều trị đang mở là ' + [ma, ten].filter(Boolean).join(' · ') + ', không phải ' + HAD.cur.hoTen + (HAD.cur.maBN || HAD.cur.maHIS ? ' (' + (HAD.cur.maBN || HAD.cur.maHIS) + ')' : '') + ' – script không bấm.'); return;
    }
    const want = boDau(b.dataset.his);
    const theoId = b.dataset.hisid ? d.querySelector(b.dataset.hisid) : null;
    const nut = (theoId && vis(theoId) ? theoId : null) || [...d.querySelectorAll('button, a, input[type=button]')].filter(vis).find((n) => boDau(n.value || n.textContent).replace(/[^a-z ]/g, '').trim() === want);
    if (!nut) { alert('Không thấy nút "' + b.dataset.his + '" trên phiếu điều trị.'); return; }
    nut.click();
    overlay.style.display = 'none'; boxMode = 'tool';
    veRunbox('tool', '🩺 Đang dùng "' + b.dataset.his + '" trên HIS – bấm ô này để về bảng');
  }));

  const RE_TG = /(\d{1,2}\/\d{1,2}\/\d{4})\s+(\d{1,2}:\d{2})(?::\d{2})?/;
  function docPTTT() {
    const g = document.getElementById('tcChuyenKhoagrdCK');
    if (!g) return { ok: false, ds: [], msg: 'Chưa thấy lưới thẻ PTTT trên HIS – bấm thẻ PTTT trên HIS một lần rồi bấm 🔄.' };
    let ten = [];
    try { const $ = UW.jQuery; if ($ && $(g).jqGrid) ten = $(g).jqGrid('getGridParam', 'colNames') || []; } catch (_) { ten = []; }
    if (!Array.isArray(ten)) ten = [];
    const iTen = ten.findIndex((n) => /t[eê]n/i.test(boDau(sach(n))) && !/nguoi|bac si|bs/.test(boDau(sach(n))));
    const ds = [];
    [...g.querySelectorAll('tbody > tr')].forEach((tr) => {
      if (tr.classList.contains('jqgfirstrow')) return;
      const tds = [...tr.children].filter((c) => c.tagName === 'TD');
      if (tds.length < 7) return;
      const txt = tds.map((c) => sach(c.textContent));
      const m7 = RE_TG.exec(txt[6] || '') || txt.map((t) => RE_TG.exec(t)).find(Boolean);
      if (!m7) return;
      let tenDV = iTen >= 0 ? txt[iTen] : '';
      if (!tenDV) tenDV = txt.filter((t, i) => i !== 6 && !RE_TG.test(t) && !/^[\d.,\s]*$/.test(t)).sort((a, b) => b.length - a.length)[0] || '';
      ds.push({ ten: tenDV, gio: m7[1] + ' ' + m7[2], goc: (txt[6] || m7[0]) });
    });
    return { ok: true, ds, msg: ds.length ? '' : 'Thẻ PTTT trên HIS không có dòng nào.' };
  }
  function vePTTT() {
    const host = $id('hisad-host-pttt'); if (!host) return;
    const r = docPTTT();
    host.innerHTML = '';
    const nutDoc = h('button', { type: 'button', class: 'hisad-btn hisad-btn-sm hisad-btn-light', title: 'Đọc lại thẻ PTTT trên HIS' }, '🔄');
    nutDoc.addEventListener('click', vePTTT);
    host.append(h('div', { class: 'hisad-box-h' }, h('span', {}, '🩹 Thủ thuật (thẻ PTTT trên HIS)'),
      h('span', { style: 'display:flex;gap:6px;align-items:center;font:11px Arial;color:#78909c' }, 'đọc lúc ' + new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }), nutDoc)));
    const body = h('div', { class: 'hisad-box-b' });
    if (!r.ds.length) body.append(h('div', { style: 'color:#888' }, r.msg));
    else body.append(h('table', { class: 'dt-pttt-tb' }, ...r.ds.map((x) => h('tr', {}, h('td', { class: 'g' }, x.goc), h('td', {}, x.ten || '(không rõ tên)')))));
    host.append(body);
  }
  $id('dt-tg-pttt').addEventListener('click', (e) => {
    e.stopPropagation();
    const old = $id('dt-pttt-pop'); if (old) { old.remove(); return; }
    const r = docPTTT();
    if (!r.ds.length) { alert(r.msg); return; }
    const rc = e.currentTarget.getBoundingClientRect();
    const pop = h('div', { id: 'dt-pttt-pop', style: 'left:' + Math.max(4, Math.min(rc.left, innerWidth - 300)) + 'px;top:' + (rc.bottom + 4) + 'px' });
    r.ds.forEach((x) => {
      const it = h('div', { title: 'TG chỉ định = ' + x.gio }, h('b', {}, x.gio), ' · ' + (x.ten || '(không rõ tên)'));
      it.addEventListener('click', () => { setTG(x.gio); tgState = 'sua'; tgTay = true; formBan = true; pop.remove(); log('🩹 TG chỉ định lấy theo thủ thuật: ' + x.gio + ' (sửa lại được)'); });
      pop.append(it);
    });
    document.body.append(pop);
    setTimeout(() => document.addEventListener('click', () => pop.remove(), { once: true }), 0);
  });

  function veGioHIS() { const e = $id('dt-giohis'); e.textContent = chuGioHIS(); e.className = LECH == null ? 'do' : ''; }
  function gioMoi() {
    const cu = LECH;
    return layGioHIS().then(() => { veGioHIS(); const l = curLine(); if (LECH != null && (cu == null || Math.abs(LECH - cu) > 30000) && !dangChay() && !tgTay && (tgState === 'now' || (tgState === 'giu' && !gioCua(l && l.tg)))) { const t = tgState; setTG(bayGio()); tgState = t; } });
  }
  setInterval(() => { if (overlay.style.display === 'flex') gioMoi(); }, 5000);
  function moBang() {
    overlay.style.display = 'flex'; gioMoi();
    loadBN();
    const s = dongDangChonHIS();
    if (s && !dangChay() && (!HAD.cur || !cungBN(s, HAD.cur))) {
      if (HAD.cur) log('BN theo dòng đang chọn trên HIS: ' + s.hoTen + ' (thay ' + HAD.cur.hoTen + ')');
      HAD.cur = s; vePbar(); veBN(); veHint(); cheDo('xem'); HAD.emit('bn', s);
      if (!(curLine() || {}).bn) datCdSau();
    }
    HAD.emit('open');
  }
  fab.addEventListener('click', () => { if (boxMode === 'run' && dangChay()) { log('Đang chạy – bấm ô nổi để huỷ / về bảng.'); return; } runbox.style.display = 'none'; boxMode = ''; moBang(); });
  $id('hisad-close').addEventListener('click', () => { overlay.style.display = 'none'; HAD.emit('thuGon'); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && overlay.style.display === 'flex' && !$id('hisad-ctx')) { overlay.style.display = 'none'; HAD.emit('thuGon'); } });
  $id('hisad-bn-reload').addEventListener('click', loadBN);
  $id('hisad-bn-tim').addEventListener('input', veBN);
  $id('hisad-ln-tim').addEventListener('input', veLines);
  $id('hisad-ln-all').addEventListener('click', () => { hienTatCa = !hienTatCa; veLines(); });
  HAD.on('bn', () => { hienTatCa = false; veLines(); });
  $id('hisad-stop').addEventListener('click', () => { if (HAD.engine) { HAD.engine.stop(); log('⛔ Đã huỷ lượt đang chạy'); } });
  $id('hisad-cfg').addEventListener('click', (e) => { if (HAD.engine) HAD.engine.openMenu(e.currentTarget); });
  if (!GM_getValue(K_CA_USER, '') && GM_getValue(K_CAU, '')) GM_setValue(K_CA_USER, GM_getValue(K_CAU, ''));
  const caU = $id('hisad-ca-user'), caP = $id('hisad-ca-pwd');
  caU.value = GM_getValue(K_CA_USER, ''); caP.value = caMK();
  caU.addEventListener('change', () => { const v = caU.value.trim(); caU.value = v; GM_setValue(K_CA_USER, v); GM_setValue(K_CAU, v); log('🔐 Tài khoản CA: ' + (v ? 'đã lưu' : 'đã xoá')); });
  caP.addEventListener('change', () => { try { if (caP.value) sessionStorage.setItem(SS_CA_PWD, caP.value); else sessionStorage.removeItem(SS_CA_PWD); } catch (_) {} log('🔐 Mật khẩu CA: ' + (caP.value ? 'đã giữ (tới khi đóng trình duyệt)' : 'đã xoá')); });
  $id('hisad-ca-eye').addEventListener('click', () => { caP.type = caP.type === 'password' ? 'text' : 'password'; });
  $id('hisad-ca-clr').addEventListener('click', () => { if (!confirm('Xoá tài khoản và mật khẩu CA đã nhập?')) return; caU.value = ''; caP.value = ''; GM_setValue(K_CA_USER, ''); GM_setValue(K_CAU, ''); try { sessionStorage.removeItem(SS_CA_PWD); } catch (_) {} log('🔐 Đã xoá tài khoản & mật khẩu CA'); });
  HAD.on('open', () => { if (document.activeElement !== caP) caP.value = caMK(); });

  veLines(); vePbar(); cheDo('xem');
  HAD.ui = { overlay, open: moBang, hide: () => { overlay.style.display = 'none'; }, logText: () => logLines.join('\n') };
  log('Bảng Thận Nhân Tạo sẵn sàng.');
})();
  } catch (e) { console.error('[Thận Nhân Tạo] MODULE A – BẢNG lỗi:', e); }

  try {
(function () {
  'use strict';
  const PANEL_NAME = 'Thận Nhân Tạo · Quản Lý Bệnh Án';
  const API_DOC = ['NT.024.DSPHIEU', 'NT.024.DSPHIEUCLS', 'NT.024.2', 'NT.024.DSTHUOCVT', 'NT.034.1'];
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
  const log = (...a) => console.log('[' + PANEL_NAME + ']', ...a);
  const pad = (n) => String(n).padStart(2, '0');
  const homNay = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  const boDau = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').replace(/\s+/g, ' ').trim().toUpperCase();
  const boHTML = (s) => String(s || '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/t[dh]>/gi, ' | ').replace(/<\/(tr|p|div|li|h\d)>/gi, '\n').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/[ \t]+/g, ' ').replace(/\n\s+/g, '\n').trim();
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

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
  const so = (v) => { const m = String(v == null ? '' : v).replace(',', '.').match(/^\s*[<>≤≥]?\s*(-?\d+(?:\.\d+)?)\s*$/); return m ? parseFloat(m[1]) : NaN; };
  const sachCSBT = (s, dv) => { s = String(s || '').trim(); return !s || /^0(\.0+)?\s*-\s*0(\.0+)?\s*($|[^\d.])/.test(s) || boDau(s) === boDau(dv) ? '' : s; };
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
  const YH = HAD.host('yellow');
  if (YH) {
    const SO_NGAY = 30, BO_BN_SAU = 180, SO_BN_CUNG_LUC = 4, SO_LENH_CUNG_LUC = 5;
    const IDX_KEY = 'tnt.ls2.idx', BN_PRE = 'tnt.ls2.bn.', DON_KEY = 'tnt.ls2.don';
    const XN_THAN = [
      ['Creatinin', /CREATININ/], ['Ure', /(^|[^A-Z])URE([^A-Z]|$)/], ['eGFR', /EGFR|MUC LOC CAU THAN|MLCT/],
      ['Kali (K+)', /(^|[^A-Z])(KALI|K\+?)([^A-Z]|$)/], ['Natri (Na+)', /(^|[^A-Z])(NATRI|NA\+?)([^A-Z]|$)/], ['Calci', /(^|[^A-Z])(CALCI|CANXI|CALCIUM)/],
      ['Phospho', /PHOSPHO(?!LIPID)|PHOTPHO(?!LIPID)|PHOSPHAT(?!ASE)|PHOSPHORUS/], ['Acid uric', /ACID URIC|AXIT URIC/], ['Albumin', /ALBUMIN/],
      ['HGB (Hb)', /(^|[^A-Z])(HGB|HB)([^A-Z0-9]|$)|HUYET SAC TO(?! *(TRUNG BINH|TB([^A-Z]|$)))/], ['Protein niệu', /PROTEIN.*(NIEU|NUOC TIEU)/],
    ];
    const laNieu = (s) => /NIEU|NUOC TIEU/.test(boDau(s));
    function chiSoThan(d) {
      const nieu = laNieu(d.ten + ' ' + (d.cd || ''));
      const t = boDau(d.ten + ' ' + (nieu ? d.cd || '' : ''));
      const c = XN_THAN.find(([n, re]) => n === 'eGFR' && re.test(t)) || XN_THAN.find(([, re]) => re.test(t));
      if (!c) return '';
      return (c[0] === 'Protein niệu') === nieu ? c[0] : '';
    }

    const lucCua = (s) => { const m = String(s || '').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/); return m ? m[3] + '-' + pad(m[2]) + '-' + pad(m[1]) + (m[4] ? ' ' + pad(m[4]) + ':' + m[5] : '') : ''; };
    const isoL = (l) => String(l || '').slice(0, 10), gioL = (l) => String(l || '').slice(11, 16);
    const hien = (l) => { const i = isoL(l); return i ? i.slice(8, 10) + '/' + i.slice(5, 7) + '/' + i.slice(0, 4) : '?'; };
    const hienLuc = (l) => hien(l) + (gioL(l) ? ' ' + gioL(l) : '');
    const lui = (n) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
    const mocGiu = () => lui(SO_NGAY - 1);

    const khoaBN = (x) => { const id = String((x && x.ids && x.ids.bn) || '').trim(), m = String((x && x.maBN) || '').trim().toUpperCase(); return id ? 'ID:' + id : m ? 'MA:' + m : ''; };
    const docIdx = () => readJSON(IDX_KEY, {}) || {};
    const docBN = (k) => (k ? readJSON(BN_PRE + k, null) : null);
    function ghiBN(k, bn) {
      writeJSON(BN_PRE + k, bn);
      const idx = docIdx(); idx[k] = { ten: bn.ten, ns: bn.ns || '', ma: bn.ma || '', ba: bn.maBA || '', luc: bn.luc || 0 }; writeJSON(IDX_KEY, idx);
    }
    function xoaBN(k) { try { GM_deleteValue(BN_PRE + k); } catch (_) { GM_setValue(BN_PRE + k, ''); } const idx = docIdx(); delete idx[k]; writeJSON(IDX_KEY, idx); }
    const LOAI = [['th', '💊 Thuốc'], ['xn', '🧪 Xét nghiệm'], ['vt', '🧰 Vật tư']];
    const dsPhieu = (t, l) => Object.values((t && t[l]) || {}).sort((a, b) => (a.dk || 0) - (b.dk || 0) || String(a.luc || '').localeCompare(String(b.luc || '')));
    const dongCua = (t, l) => [].concat(...dsPhieu(t, l).map((p) => p.dong || []));
    const cacTo = (bn) => Object.entries((bn && bn.to) || {}).sort((a, b) => String(b[1].luc || '').localeCompare(String(a[1].luc || '')) || String(b[1].so || '').localeCompare(String(a[1].so || ''))).map(([id]) => id);
    const toDau = (bn) => { const ds = cacTo(bn); return ds.find((id) => LOAI.some(([l]) => Object.keys(bn.to[id][l] || {}).length)) || ds[0] || ''; };
    const thieuCua = (t) => LOAI.reduce((n, [l]) => n + Object.values((t && t[l]) || {}).filter((p) => p.loi).length, 0);
    const choKQ = (t) => dongCua(t, 'xn').filter((x) => x.cho).length;
    const batThuong = (t) => dongCua(t, 'xn').filter((x) => x.co).length;
    const tenBA = (m) => (!m ? '' : /^BA/i.test(m) ? m : 'BA ' + m);
    const tenTo = (t) => (t.khac ? 'Ngày ' + hien(t.luc) + ' · không gắn tờ' : hienLuc(t.luc) + (t.so ? ' · ' + t.so : ''));

    function chiSoCua(p) {
      const cuaThan = {}, da = new Set(), ra = [];
      (p.dong || []).forEach((r, i) => {
        if (!r.kq && !r.cho) return;
        const ten = boDau(r.ten), nieu = laNieu(r.ten + ' ' + (r.cd || '')), lap = ten + '|' + boDau(r.cd || '') + '|' + (r.kq || ''); if (da.has(lap)) return; da.add(lap);
        let c = chiSoThan(r); if (c && cuaThan[c] && cuaThan[c] !== ten) c = ''; if (c) cuaThan[c] = ten;
        ra.push({ k: c ? 'T|' + c : (nieu ? 'N|' : 'M|') + ten, c, nieu, r, i, iso: isoL(p.luc), luc: p.luc || '', lay: p.lay || '', hoan: p.hoan || '', so: p.so || '' });
      });
      return ra;
    }
    const moiPhieuXN = (bn) => [].concat(...Object.values((bn && bn.to) || {}).map((t) => Object.entries(t.xn || {}))).concat(Object.entries((bn && bn.xnCu) || {}));
    function tiaXnCu(bn) {
      const ngay = {}, dem = {}; let doi = false;
      moiPhieuXN(bn).forEach(([id, p]) => { const i = isoL(p.luc); (ngay[i] = ngay[i] || []).push([id, chiSoCua(p).filter((y) => y.r.kq).map((y) => y.k), p]); });
      Object.keys(ngay).sort().reverse().forEach((i) => {
        ngay[i].forEach(([id, ks, p]) => { if (bn.xnCu[id] === p && !(p.dong || []).some((r) => r.cho) && !ks.some((k) => (dem[k] || 0) < 2)) { delete bn.xnCu[id]; doi = true; } });
        new Set([].concat(...ngay[i].map((y) => y[1]))).forEach((k) => { dem[k] = (dem[k] || 0) + 1; });
      });
      return doi;
    }
    function duHaiNgay(bn) {
      const co = {}; moiPhieuXN(bn).forEach(([, p]) => chiSoCua(p).forEach((y) => { if (y.c && y.r.kq) (co[y.c] = co[y.c] || new Set()).add(y.iso); }));
      return XN_THAN.every(([c]) => co[c] && co[c].size >= 2);
    }
    function soSanhXN(bn) {
      const nhom = new Map();
      moiPhieuXN(bn).forEach(([, p]) => chiSoCua(p).forEach((y) => { if (!nhom.has(y.k)) nhom.set(y.k, []); nhom.get(y.k).push(y); }));
      const theoGio = (ds) => { const coLay = ds.every((y) => y.lay), g = (y) => (coLay ? y.lay : y.luc) + '|' + y.luc + '|' + y.hoan + '|' + y.so.padStart(20, '0') + '|' + String(y.i).padStart(4, '0'); return ds.slice().sort((a, b) => g(a).localeCompare(g(b))); };
      const dong = [...nhom.values()].map((ds) => {
        const ngay = [...new Set(ds.map((y) => y.iso))].sort().reverse(), g = theoGio(ds.filter((y) => y.iso === ngay[0])), hai = g.slice(-2);
        const nt = ngay.slice(1).find((i) => ds.some((y) => y.iso === i && y.r.kq)), tr = nt ? theoGio(ds.filter((y) => y.iso === nt && y.r.kq)).pop() : null;
        const moi = hai[hai.length - 1];
        return { c: moi.c, ten: moi.c || rutTen(moi.r.ten), tenDu: moi.r.ten, nieu: moi.nieu, moi, l1: hai[0], l2: hai[1] || null, tr, them: g.length - hai.length };
      });
      const d1 = dong.map((x) => x.moi.iso).sort().pop() || '', dem = {};
      dong.forEach((x) => { if (x.moi.iso === d1 && x.tr) dem[x.tr.iso] = (dem[x.tr.iso] || 0) + 1; });
      const d2 = Object.keys(dem).sort((a, b) => dem[b] - dem[a] || b.localeCompare(a))[0] || '';
      const trung = {}; dong.forEach((x) => { const t = boDau(x.ten); trung[t] = (trung[t] || 0) + 1; }); dong.forEach((x) => { if (!x.c && trung[boDau(x.ten)] > 1) x.ten = x.tenDu + (x.nieu && !laNieu(x.tenDu) ? ' (niệu)' : ''); else if (x.nieu && !x.c && !laNieu(x.ten)) x.ten += ' (niệu)'; });
      const gio = (k) => { const g = new Set(dong.filter((x) => x.moi.iso === d1 && x.l2 && x[k]).map((x) => gioL(x[k].lay || x[k].luc))); return g.size === 1 ? [...g][0] : ''; };
      const vt = (x) => XN_THAN.findIndex(([c]) => c === x.c), theo = (x) => x.moi.so + '|' + String(x.moi.i).padStart(4, '0');
      return { d1, d2, gio1: gio('l1'), gio2: gio('l2'), than: dong.filter((x) => x.c).sort((a, b) => vt(a) - vt(b)),
        khac: dong.filter((x) => !x.c && x.moi.iso === d1).sort((a, b) => theo(a).localeCompare(theo(b))), cu: dong.filter((x) => !x.c && x.moi.iso !== d1).sort((a, b) => b.moi.iso.localeCompare(a.moi.iso) || theo(a).localeCompare(theo(b))) };
    }
    function donToCu(bn) {
      const moc = mocGiu(); let doi = false;
      if (bn.v !== 21) { delete bn.thanCu; delete bn.daDoc; bn.v = 21; doi = true; }
      bn.xnCu = bn.xnCu || {};
      Object.entries(bn.to || {}).forEach(([id, t]) => { if (isoL(t.luc) < moc) { Object.entries(t.xn || {}).forEach(([i, p]) => { if (!p.loi) bn.xnCu[i] = Object.assign({ kb: t.kb }, p); }); delete bn.to[id]; doi = true; } });
      return tiaXnCu(bn) || doi;
    }
    function donMay() {
      if (GM_getValue(DON_KEY, '') === homNay()) return;
      try { GM_listValues().filter((k) => /^tnt\.ls\./.test(k)).forEach((k) => GM_deleteValue(k)); } catch (_) {}
      Object.keys(docIdx()).forEach((k) => {
        const bn = docBN(k); if (!bn) { xoaBN(k); return; }
        const doi = donToCu(bn);
        if (!Object.keys(bn.to || {}).length && Date.now() - (bn.luc || 0) > BO_BN_SAU * 86400000) xoaBN(k);
        else if (doi) ghiBN(k, bn);
      });
      GM_setValue(DON_KEY, homNay());
    }
    let dangGoi = 0; const hangDoi = [];
    async function goiH(...a) {
      if (dangGoi >= SO_LENH_CUNG_LUC) await new Promise((r) => hangDoi.push(r)); else dangGoi++;
      try { return await goiDS(...a); } finally { const n = hangDoi.shift(); if (n) n(); else dangGoi--; }
    }
    const cat = (s, n) => { s = String(s || '').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
    const dongXN = (ct) => xepCha(ct.map(dongCT).filter((d) => d.ten)).filter((d) => !(d.laCha && !d.kq)).map((d) => {
      const o = { ten: d.ten, kq: cat(coGiaTri(d.kq) ? d.kq : d.toanVan && coGiaTri(d.toanVan) ? d.toanVan : '', 1500) };
      if (d.dv) o.dv = d.dv; if (d.csbt) o.csbt = d.csbt; if (d.co) o.co = d.co; if (d.cd) o.cd = d.cd;
      if (!o.kq && !ttXong(d.ttkq)) o.cho = 1;
      return o;
    });
    const motLan = (s) => { s = String(s || '').trim(); const g = (s.length - 1) / 2; if (s.length % 2 && s[g] === '/' && s.slice(0, g).trim() === s.slice(g + 1).trim()) s = s.slice(0, g).trim(); return /^0*$/.test(s) ? '' : s; };
    const dongThuoc = (dk) => (rows) => rows.map((r) => {
      const o = { ten: oAPI(r, 'TENDICHVU') || oAPI(r, 'TENTHUOC') };
      const them = (k, v) => { if (v) o[k] = v; };
      them('ndhl', motLan(oAPI(r, 'NDHL'))); them('sl', oAPI(r, 'SOLUONG')); them('dv', lay(r, ['DONVITINH', 'TENDONVITINH', 'DVT', 'TENDVT', 'DONVI']));
      const ng = oAPI(r, 'NGAYDUNG'); them('songay', /^[01]?$/.test(ng) ? '' : ng);
      them('dd', motLan(oAPI(r, 'DUONGDUNG'))); them('hd', motLan(oAPI(r, 'HUONGDANSUDUNG')));
      if (dk || /HAO PHI/.test(boDau(oAPI(r, 'LOAIDOITUONG')))) o.hp = 1;
      return o;
    }).filter((r) => r.ten);
    const laDiKem = (p) => oAPI(p, 'DIKEM') === '1' || /TRONG GOI/.test(boDau(oAPI(p, 'KIEUKE')));
    const docPhieu = (p) => ({ id: oAPI(p, 'MAUBENHPHAMID'), luc: lucCua(oAPI(p, 'NGAYMAUBENHPHAM')), so: lay(p, F.soPhieu), to: oAPI(p, 'PHIEUDIEUTRIID'), soTo: oAPI(p, 'PHIEU_DTRI'), dk: laDiKem(p) ? 1 : 0, lay: lucCua(oAPI(p, 'TGLAYMAU')), hoan: lucCua(oAPI(p, 'NGAYMAUBENHPHAM_HOANTHANH')) });
    async function chayNhom(viec, n) { let i = 0; await Promise.all(Array.from({ length: Math.min(n, viec.length) }, async () => { while (i < viec.length) await viec[i++](); })); }

    async function taiBN(x, ep, con, tien) {
      const ids = x.ids || {}, k = khoaBN(x), loi = [];
      if (!ids.kb || !ids.bn) throw new Error('lưới HIS không có cột ẩn KHAMBENHID / BENHNHANID – không tra được');
      let bn = docBN(k);
      if (bn && bn.ten && x.hoTen && boDau(bn.ten) !== boDau(x.hoTen)) { log('⚠ BN ' + k + ' trên máy lưu tên khác – bỏ dữ liệu cũ, đọc lại từ HIS'); bn = null; }
      bn = bn || {}; bn.to = bn.to || {};
      donToCu(bn);
      Object.assign(bn, { ma: x.maBN || bn.ma || '', maBA: x.maBA || bn.maBA || '', ten: x.hoTen || bn.ten || '', ns: x.ngaySinh || x.namSinh || bn.ns || '', gt: x.gioiTinh || bn.gt || '' });
      if (x.chanDoan) bn.cd = x.chanDoan;
      const goi = async (ten, ...a) => {
        try {
          const rows = await goiH(...a), dung = rows.filter((r) => !oAPI(r, 'BENHNHANID') || oAPI(r, 'BENHNHANID') === ids.bn);
          if (dung.length !== rows.length) loi.push(ten + ': HIS trả ' + (rows.length - dung.length) + ' phiếu của BN khác – đã bỏ');
          return dung;
        } catch (e) { loi.push(ten + ': ' + (e && e.message || e)); return null; }
      };
      const [dTO, dXN, dTH, dVT] = await Promise.all([
        goi('danh sách tờ điều trị', 'NT.024.DSPHIEU', [ids.kb, ids.bn, 4, -1], 'KHOADIEUTRI1 asc, '),
        goi('danh sách xét nghiệm', 'NT.024.DSPHIEUCLS', [ids.kb, ids.bn, 1, -1], 'KHOADIEUTRI asc, '),
        goi('danh sách thuốc', 'NT.024.DSTHUOCVT', [ids.kb, ids.bn, '7;', ids.hsba || ''], ''),
        goi('danh sách vật tư', 'NT.024.DSTHUOCVT', [ids.kb, ids.bn, '8;', ids.hsba || ''], ''),
      ]);
      if (!con()) return null;
      if (!dTO && !dXN && !dTH && !dVT) throw new Error(loi[0] || 'HIS không trả dữ liệu');
      const ma = [].concat(dTO || [], dXN || []).map((r) => oAPI(r, 'MABENHNHAN')).find(Boolean);
      if (ma) { bn.ma = ma; x.maHIS = ma; }

      const moc = mocGiu(), gan = lui(1), cuTo = bn.to, to = {}, lucTo = {};
      Object.entries(cuTo).forEach(([id, t]) => { if (t.kb !== ids.kb) to[id] = t; });
      if (dTO && dTO.length) dTO.map(docPhieu).forEach((p) => { if (!p.id || !p.luc) return; lucTo[p.id] = p.luc; if (isoL(p.luc) >= moc) to[p.id] = { so: p.so, luc: p.luc, kb: ids.kb }; });
      else Object.entries(cuTo).forEach(([id, t]) => { if (t.kb === ids.kb) to[id] = { so: t.so, luc: t.luc, kb: t.kb, khac: t.khac }; });
      const oTo = (p) => {
        if (p.to && to[p.to]) return to[p.to];
        if (p.to && lucTo[p.to]) return null;
        if (isoL(p.luc) < moc) return null;
        if (p.to && !(dTO && dTO.length)) return (to[p.to] = { so: p.soTo, luc: p.luc, kb: ids.kb });
        const key = 'N' + isoL(p.luc); return (to[key] = to[key] || { so: '', luc: isoL(p.luc), kb: ids.kb, khac: 1 });
      };
      const viec = [], trongTo = new Set();
      const nap = (l, ds, lenh, sidx) => {
        const cu = {}; Object.entries(cuTo).forEach(([id, t]) => { if (t.kb === ids.kb) Object.entries(t[l] || {}).forEach(([i, p]) => { cu[i] = p; if (!(ds && ds.length) && (to[id] || t.khac)) { const m = to[id] = to[id] || { so: t.so, luc: t.luc, kb: t.kb, khac: t.khac }; (m[l] = m[l] || {})[i] = p; trongTo.add(i); } }); });
        (ds || []).map(docPhieu).forEach((p) => {
          if (!p.id) return;
          if (!p.luc) { loi.push('phiếu ' + (p.so || p.id) + ' không có ngày'); return; }
          const t = oTo(p); if (!t) return;
          trongTo.add(p.id); t[l] = t[l] || {};
          const co = cu[p.id], goc = { luc: p.luc, so: p.so }; if (p.dk) goc.dk = 1; if (l === 'xn' && p.lay) goc.lay = p.lay; if (l === 'xn' && p.hoan) goc.hoan = p.hoan;
          t[l][p.id] = co ? Object.assign({}, co, goc) : Object.assign({ dong: [], loi: 1 }, goc);
          if (!ep && co && !co.loi && (l === 'xn' ? (co.dong || []).length && !co.dong.some((r) => r.cho) : isoL(p.luc) < gan)) return;
          viec.push({ luc: p.luc, lam: async () => {
            if (!con()) return;
            try { t[l][p.id] = Object.assign({}, goc, { dong: (l === 'xn' ? dongXN : dongThuoc(p.dk))(await goiH(lenh, [p.id], sidx)) }); }
            catch (e) { t[l][p.id] = Object.assign({ dong: [] }, co || {}, goc, { loi: 1 }); loi.push('phiếu ' + (p.so || p.id) + ' ngày ' + hien(p.luc) + ': ' + (e && e.message || e)); }
            xong++; if (tien && con()) tien(xong, viec.length);
          } });
        });
      };
      let xong = 0;
      nap('xn', dXN, 'NT.024.2', 'TENCHIDINH asc, ');
      nap('th', dTH, 'NT.034.1', '');
      nap('vt', dVT, 'NT.034.1', '');
      viec.sort((a, b) => b.luc.localeCompare(a.luc));
      if (tien && viec.length) tien(0, viec.length);
      await chayNhom(viec.map((v) => v.lam), 4);
      if (!con()) return null;
      bn.to = to;
      const coXN = new Set((dXN || []).map((r) => oAPI(r, 'MAUBENHPHAMID')));
      Object.entries(bn.xnCu).forEach(([id, p]) => { if (trongTo.has(id) || (p.kb === ids.kb && coXN.size && !coXN.has(id))) delete bn.xnCu[id]; });
      if (ep || !bn.daDoc) bn.daDoc = [];
      const choDoc = (id) => { const p = bn.xnCu[id]; return ep ? true : p ? (p.dong || []).some((r) => r.cho) : !bn.daDoc.includes(id); };
      const cuHon = (dXN || []).map(docPhieu).filter((p) => p.id && p.luc && !trongTo.has(p.id) && choDoc(p.id)).sort((a, b) => b.luc.localeCompare(a.luc)).slice(0, 15);
      for (const iso of [...new Set(cuHon.map((p) => isoL(p.luc)))]) {
        if (!con()) return null;
        if (duHaiNgay(bn)) break;
        await chayNhom(cuHon.filter((p) => isoL(p.luc) === iso).map((p) => async () => {
          try { const y = { luc: p.luc, so: p.so, kb: ids.kb, dong: dongXN(await goiH('NT.024.2', [p.id], 'TENCHIDINH asc, ')) }; if (p.lay) y.lay = p.lay; if (p.hoan) y.hoan = p.hoan; bn.xnCu[p.id] = y; if (!bn.daDoc.includes(p.id)) bn.daDoc = bn.daDoc.concat(p.id).slice(-200); }
          catch (e) { loi.push('phiếu xét nghiệm ngày ' + hien(p.luc) + ': ' + (e && e.message || e)); }
        }), 4);
      }
      tiaXnCu(bn);
      if (!con()) return null;
      bn.luc = Date.now();
      if (loi.length) bn.loi = loi.slice(0, 5); else delete bn.loi;
      if (k) ghiBN(k, bn);
      return { bn, k, loi };
    }
    HAD.layMaBN = async (x) => {
      const ids = (x && x.ids) || {}; if (x && x.maBN) return x.maBN;
      const c = docBN(khoaBN(x)); if (c && c.ma && boDau(c.ten) === boDau(x.hoTen)) return c.ma;
      if (!ids.kb || !ids.bn) return '';
      const hoi = (async () => {
        for (const [ten, l] of [['NT.024.DSPHIEU', 4], ['NT.024.DSPHIEUCLS', 5], ['NT.024.DSPHIEUCLS', 1]]) {
          const r = (await goiDS(ten, [ids.kb, ids.bn, l, -1], '')).find((y) => oAPI(y, 'BENHNHANID') === ids.bn && oAPI(y, 'MABENHNHAN'));
          if (r) return oAPI(r, 'MABENHNHAN');
        }
        return '';
      })();
      return Promise.race([hoi, sleep(8000).then(() => '')]);
    };

    let cur = null, curBN = null, dangTai = false, tin = '', tinMau = '', luotV = 0, lucTai = 0, canTai = false;
    const sel = { k: '', to: '', loai: '' };
    const moHP = { th: false, vt: false };
    let moCu = false;
    let timBN = '', hetBN = false, dangQuet = false, dungQuet = false, tinQuet = '';
    HAD.viecKhac.push(() => dangQuet);
    const dangChayTo = () => { try { return !!(HAD.engine && (HAD.engine.isRunning() || HAD.engine.isPaused())); } catch (_) { return false; } };

    const NUT = 'hisad-btn hisad-btn-sm hisad-btn-light';
    const nTai = h('button', { type: 'button', class: NUT, title: 'Tải lại từ HIS mọi phiếu trong 30 ngày của BN đang chọn' }, '⟳');
    const nDu = h('button', { type: 'button', class: NUT, id: 'hisad-ls-mo', title: 'Lịch sử theo tờ điều trị: thuốc, xét nghiệm, vật tư' }, '▦ Đầy đủ');
    const yThan = h('div', { class: 'hisad-box-b', id: 'hisad-vang' });
    YH.append(h('div', { class: 'hisad-box-h' }, h('span', {}, '📋 Quản Lý Bệnh Án – tóm tắt'), h('span', { style: 'display:flex;gap:3px' }, nTai, nDu)), yThan);
    const xam = 'color:#888', do_ = 'color:#c62828';
    const td = 'padding:2px 4px;border-bottom:1px solid #eee;vertical-align:top;';
    const dongThuocTT = (x) => {
      const phu = [x.sl ? 'SL ' + x.sl + (x.dv ? ' ' + x.dv : '') : '', x.songay ? x.songay + (/^\d+$/.test(x.songay) ? ' ngày' : '') : '', x.dd].filter(Boolean).join(' · ');
      return h('div', { style: 'padding:1px 0;border-bottom:1px dotted #eee' }, '• ', h('b', {}, x.ten), x.ndhl && !boDau(x.ten).includes(boDau(x.ndhl)) ? ' ' + x.ndhl : '',
        phu ? h('span', { style: 'color:#1565c0' }, ' — ' + phu) : '', x.hd ? h('div', { style: 'color:#607d8b;padding-left:12px' }, x.hd) : '');
    };
    const oKQ = (x) => (x.cho ? h('span', { style: 'color:#e65100' }, '⏳ chưa có kết quả') : h('span', {}, h('b', { style: 'white-space:pre-line;' + (x.co ? do_ : '') }, (x.kq || '—') + (x.co ? ' ' + x.co : '')), x.dv ? h('span', { style: 'color:#666' }, ' ' + x.dv) : ''));
    function nhomHP(l, ds, than) {
      const ten = [...new Set(ds.map((r) => r.ten))].join(', ');
      const d = h('details', { 'data-hp': l, style: 'margin-top:3px' }, h('summary', { style: 'cursor:pointer;color:#6d4c41;white-space:nowrap;overflow:hidden;text-overflow:ellipsis', title: ten }, h('b', {}, 'Đi kèm hao phí (' + ds.length + ')'), h('span', { style: xam }, ': ' + ten)), than);
      d.open = moHP[l]; d.addEventListener('toggle', () => { moHP[l] = d.open; });
      return d;
    }

    function veVang() {
      yThan.innerHTML = '';
      const x = cur, bn = curBN;
      if (!x) { yThan.append(h('div', { style: xam }, '🔎 Chọn bệnh nhân ở cột đỏ để xem tóm tắt.')); return; }
      const cd = x.chanDoan || (bn && bn.cd) || '', m = cd.match(/N18(\.\d)?/i), ma = x.maBN || x.maHIS || (bn && bn.ma) || '';
      yThan.append(
        h('div', { style: 'font-weight:bold;color:#0d47a1;font-size:14px' }, '👤 ' + (x.hoTen || '(không tên)'),
          h('span', { style: 'font-weight:normal;color:#455a64;font-size:12px' }, '  ' + [x.namSinh, x.gioiTinh, ma, tenBA(x.maBA), x.ngayVao ? 'vào ' + x.ngayVao : ''].filter(Boolean).join(' · '))),
        h('div', { style: 'margin:2px 0' }, h('b', {}, 'Chẩn đoán: '), cd || h('span', { style: xam }, '(lưới HIS không có cột chẩn đoán)'),
          m ? h('span', { style: 'margin-left:6px;background:#e8f5e9;color:#1b5e20;border:1px solid #a5d6a7;border-radius:10px;padding:0 7px;font-size:11px;font-weight:bold' }, '✔ ' + m[0].toUpperCase()) : ''));
      yThan.append(h('div', { id: 'hisad-vang-tin', style: 'font-size:12px;margin:2px 0;color:' + (tinMau || '#555') }, tin));
      if (!bn) { if (!dangTai && !tin) yThan.append(h('div', { style: xam }, 'Chưa có dữ liệu.')); return; }
      const tos = cacTo(bn);
      if (tos.length) {
        const dem = {}; tos.forEach((id) => { const i = isoL(bn.to[id].luc); dem[i] = (dem[i] || 0) + 1; });
        const hang = h('div', { style: 'margin:3px 0 5px;line-height:1.9' }, h('b', { style: 'color:#4e342e' }, '📅 ' + tos.filter((id) => !bn.to[id].khac).length + ' tờ điều trị trong ' + SO_NGAY + ' ngày: '));
        tos.forEach((id) => { const t = bn.to[id], i = isoL(t.luc);
          hang.append(h('span', { 'data-to': id, title: 'Xem đủ thuốc, xét nghiệm, vật tư của tờ ' + tenTo(t), style: 'display:inline-block;cursor:pointer;border:1px solid #90caf9;border-radius:10px;padding:0 7px;margin-right:4px;font-size:12px;line-height:1.5;background:#e3f2fd;color:#0d47a1',
            onclick: () => { sel.k = khoaBN(cur); sel.to = id; sel.loai = ''; moDu(); } }, i.slice(8, 10) + '/' + i.slice(5, 7) + (dem[i] > 1 ? ' ' + (gioL(t.luc) || '·') : '') + (thieuCua(t) ? ' ⚠' : '') + (dongCua(t, 'xn').length ? ' 🧪' : ''))); });
        yThan.append(hang);
      }
      const trai = h('div', { style: 'min-width:0' }), phai = h('div', { style: 'min-width:0' });
      yThan.append(h('div', { style: 'display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);gap:14px' }, trai, phai));
      const dau = (t) => h('div', { style: 'font-weight:bold;color:#4e342e;margin-top:2px' }, t);
      const S = soSanhXN(bn), ngan = (i) => i.slice(8, 10) + '/' + i.slice(5, 7), namNay = homNay().slice(0, 4), ngayO = (i) => ngan(i) + (i.slice(0, 4) !== namNay ? '/' + i.slice(0, 4) : '');
      trai.append(dau('🧪 Xét nghiệm gần nhất'));
      if (!S.d1) trai.append(h('div', { style: xam }, dangTai ? '⏳ đang tải…' : 'Chưa có xét nghiệm nào.'));
      else {
        const th = 'padding:3px 5px;border-bottom:2px solid #d7ccc8;text-align:left;font-size:11px;color:#4e342e;background:#efebe9;vertical-align:bottom', nho = (t, mau) => h('div', { style: 'font-weight:normal;font-size:10px;color:' + (mau || '#888') }, t);
        const o = (y, dv, cotNgay) => {
          if (!y) return h('td', { style: td + xam }, '–');
          const r = y.r, k = String(r.kq || '').replace(/\s+/g, ' ');
          return h('td', { style: td, title: [r.ten, r.kq ? r.kq + (r.dv ? ' ' + r.dv : '') : 'chưa có kết quả', 'chỉ định ' + hienLuc(y.luc), y.lay ? 'lấy mẫu ' + hienLuc(y.lay) : '', y.so ? 'phiếu ' + y.so : ''].filter(Boolean).join(' · ') },
            r.kq ? h('b', { style: r.co ? do_ : '' }, (k.length > 40 ? k.slice(0, 38) + '…' : k) + (r.co ? ' ' + r.co : '')) : h('span', { style: 'color:#e65100' }, '⏳'),
            r.kq && r.dv && r.dv !== dv ? h('span', { style: 'color:#666' }, ' ' + r.dv) : '', y.iso !== cotNgay ? nho(ngayO(y.iso), '#e65100') : '');
        };
        const hangXN = (x) => { const m = x.moi.r, dv = m.dv || (x.l1.r.dv || (x.tr && x.tr.r.dv) || ''), bt = m.csbt || x.l1.r.csbt || (x.tr && x.tr.r.csbt) || '';
          return h('tr', { 'data-xn': x.ten, style: m.co ? 'background:#fff5f5' : '' }, h('td', { style: td, title: x.tenDu }, x.ten, dv ? h('span', { style: xam + ';font-size:11px' }, ' ' + dv) : '', x.them > 0 ? nho('có ' + (x.them + 2) + ' lần, hiện 2 lần cuối', '#e65100') : ''),
            o(x.l1, dv, S.d1), o(x.l2, dv, S.d1), o(x.tr, dv, S.d2), h('td', { style: td + xam }, bt)); };
        const nhomXN = (t) => h('tr', {}, h('td', { colspan: '5', style: 'padding:3px 5px;font-weight:bold;font-size:11px;color:#4e342e;background:#faf6f3;border-bottom:1px solid #e0d6d0' }, t));
        const bangXN = (id, ds) => h('table', { id, style: 'border-collapse:collapse;width:100%;font-size:12px' }, h('tr', {}, h('th', { style: th }, 'Xét nghiệm'), h('th', { style: th }, ngayO(S.d1) + ' lần 1', S.gio1 ? nho(S.gio1) : ''), h('th', { style: th }, ngayO(S.d1) + ' lần 2', S.gio2 ? nho(S.gio2) : ''),
          h('th', { style: th }, 'Trước đó' + (S.d2 ? ' ' + ngayO(S.d2) : '')), h('th', { style: th }, 'Bình thường')), ds);
        trai.append(bangXN('hisad-vang-xn', [].concat(S.than.map(hangXN), S.khac.length ? [S.than.length ? nhomXN('Xét nghiệm khác (' + S.khac.length + ')') : ''] : [], S.khac.map(hangXN)).filter(Boolean)));
        if (S.cu.length) {
          const d = h('details', { style: 'margin-top:4px' }, h('summary', { style: 'cursor:pointer;color:#6d4c41' }, h('b', {}, 'Xét nghiệm khác, làm từ trước ' + ngayO(S.d1) + ' (' + S.cu.length + ')')), bangXN('hisad-vang-xncu', S.cu.map(hangXN)));
          d.open = moCu; d.addEventListener('toggle', () => { moCu = d.open; }); trai.append(d);
        }
      }
      [['th', '💊 Thuốc', 'Chưa có phiếu thuốc trong ' + SO_NGAY + ' ngày.'], ['vt', '🧰 Vật tư', '']].forEach(([l, ten, rong]) => {
        const t = tos.map((id) => bn.to[id]).find((y) => dsPhieu(y, l).length);
        if (!t) { if (rong) phai.append(dau(ten), h('div', { style: xam }, dangTai ? '⏳ đang tải…' : rong)); return; }
        const ds = dongCua(t, l), ke = ds.filter((r) => !r.hp), hp = ds.filter((r) => r.hp), hong = dsPhieu(t, l).filter((p) => p.loi).length;
        phai.append(dau(ten + ' kê cho BN, tờ ' + (t.khac ? hien(t.luc) : hienLuc(t.luc)) + ' (' + ke.length + ')'));
        if (hong) phai.append(h('div', { style: do_ }, '⚠ thiếu ' + hong + ' phiếu chưa tải được'));
        if (!ke.length && !hong) phai.append(h('div', { style: xam }, hp.length ? 'Tờ này chỉ có phần đi kèm hao phí.' : 'Phiếu không có dòng nào.'));
        ke.forEach((r) => phai.append(dongThuocTT(r)));
        if (hp.length) phai.append(nhomHP(l, hp, h('div', {}, hp.map(dongThuocTT))));
      });
    }
    const datTin = (t, mau) => { tin = t; tinMau = mau; const e = yThan.querySelector('#hisad-vang-tin'); if (e) { e.textContent = t; e.style.color = mau; } };

    async function traVang(x, ep) {
      const my = ++luotV, con = () => my === luotV, k = khoaBN(x);
      cur = x || null; curBN = null; tin = ''; dangTai = false; canTai = false;
      if (!x) { veVang(); veDu(); return; }
      curBN = docBN(k);
      if (curBN && x.hoTen && boDau(curBN.ten) !== boDau(x.hoTen)) curBN = null;
      if (curBN) donToCu(curBN);
      if (sel.k !== k) { sel.k = k; sel.to = ''; sel.loai = ''; hetBN = false; timBN = ''; }
      if (!sel.to) sel.to = toDau(curBN);
      const luuLuc = curBN ? ' (đang hiện dữ liệu lưu lúc ' + new Date(curBN.luc || 0).toLocaleString('vi-VN') + ')' : '';
      dangTai = true; tin = '⏳ Đang tải từ HIS…' + luuLuc; tinMau = '#1565c0';
      veVang(); veDu();
      try {
        const r = await taiBN(x, ep, con, (a, b) => datTin('⏳ Đang tải từ HIS… ' + a + '/' + b + ' phiếu' + luuLuc, '#1565c0'));
        if (!con() || !r) return;
        curBN = r.bn; lucTai = Date.now();
        if (r.bn.ma && HAD.cur && khoaBN(HAD.cur) === k) { HAD.cur.maHIS = r.bn.ma; if (HAD.vePbar) HAD.vePbar(); }
        const gio = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
        if (r.loi.length) { tin = '⚠ Chưa đủ dữ liệu – ' + r.loi.slice(0, 3).join(' · ') + (r.loi.length > 3 ? ' · và ' + (r.loi.length - 3) + ' lỗi khác' : '') + '. Bấm ⟳ để tải lại.'; tinMau = '#c62828'; }
        else { tin = '✔ Đã cập nhật lúc ' + gio; tinMau = '#2e7d32'; }
      } catch (e) { if (!con()) return; tin = '✖ ' + (e && e.message || e) + (curBN ? '. Đang hiện dữ liệu lưu lúc ' + new Date(curBN.luc || 0).toLocaleString('vi-VN') + '.' : ''); tinMau = '#c62828'; }
      dangTai = false;
      if (sel.k === k && !((curBN || {}).to || {})[sel.to]) sel.to = toDau(curBN);
      veVang(); veDu();
    }

    const duO = h('div', { id: 'hisad-ls', style: 'display:none;position:fixed;top:4vh;left:50%;transform:translateX(-50%);width:min(1180px,96vw);height:92vh;z-index:5;background:#fff;border:2px solid #fbc02d;border-radius:8px;box-shadow:0 10px 30px rgba(0,0,0,.45);flex-direction:column;font:13px/1.4 Arial,sans-serif;color:#222;overflow:hidden' });
    const nQuet = h('button', { type: 'button', class: 'hisad-btn hisad-btn-sm', id: 'hisad-ls-quet', title: 'Đọc mọi BN trên lưới Buồng điều trị (chỉ đọc), ' + SO_BN_CUNG_LUC + ' người một lúc, lưu lịch sử ' + SO_NGAY + ' ngày vào máy này' }, '🩺 Xuất Dữ Liệu Bệnh Nhân');
    const nDung = h('button', { type: 'button', class: 'hisad-btn hisad-btn-sm hisad-btn-red', id: 'hisad-ls-dung', style: 'display:none' }, '⏹ Dừng');
    const nXoa = h('button', { type: 'button', class: NUT, title: 'Xoá toàn bộ lịch sử đã lưu trên máy này (không đụng HIS)' }, '🗑 Xoá dữ liệu máy này');
    const nDong = h('button', { type: 'button', class: NUT, id: 'hisad-ls-dong', title: 'Đóng, về bảng Thận Nhân Tạo' }, '✖ Đóng');
    const duTin = h('div', { id: 'hisad-ls-tin', style: 'padding:3px 10px;font-size:12px;color:#455a64;border-bottom:1px solid #eee;flex:none;max-height:76px;overflow:auto' });
    const duCot = h('div', { style: 'display:flex;gap:6px;padding:6px 8px;flex:none;height:34%;min-height:170px;box-sizing:border-box' });
    const duCT = h('div', { id: 'hisad-ls-ct', style: 'flex:1;min-height:0;overflow:auto;border-top:1px solid #ddd;padding:6px 10px' });
    duO.append(h('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 10px;background:#fff8e1;border-bottom:1px solid #ffe082;flex:none' },
      h('b', { style: 'color:#4e342e;font-size:14px' }, '📋 Quản Lý Bệnh Án – tờ điều trị ' + SO_NGAY + ' ngày'), h('span', { style: 'display:flex;gap:4px;flex-wrap:wrap' }, nQuet, nDung, nXoa, nDong)), duTin, duCot, duCT);
    HAD.ui.overlay.append(duO);
    const duMo = () => duO.style.display !== 'none';
    function moDu() { duO.style.display = 'flex'; veDu(); }
    function dongDu() { duO.style.display = 'none'; }
    const cot = (ten, rong, them) => { const than = h('div', { style: 'flex:1;min-height:0;overflow:auto' }); duCot.append(h('div', { style: 'display:flex;flex-direction:column;min-height:0;border:1px solid #ccc;border-radius:4px;background:#fafafa;' + rong }, h('div', { style: 'font-size:11px;font-weight:700;color:#666;padding:3px 6px;border-bottom:1px solid #ddd;background:#eee' }, ten, them || ''), than)); return than; };
    const muc = (c, chu, chon, fn, phai, attrs) => { const e = h('div', Object.assign({ style: 'padding:4px 6px;cursor:pointer;border-bottom:1px solid #eee;display:flex;justify-content:space-between;gap:6px;' + (chon ? 'background:#1976d2;color:#fff;font-weight:700' : '') }, attrs || {}), h('span', {}, chu), h('span', { style: 'opacity:.9;white-space:nowrap;font-size:12px' }, phai || '')); e.addEventListener('click', fn); c.append(e); };
    const huy = (t, mau) => h('span', { style: 'background:#fff;color:' + mau + ';border:1px solid ' + mau + ';border-radius:3px;padding:0 3px;margin-left:3px;font-weight:700;font-size:11px' }, t);

    function veDu() {
      if (!duMo()) return;
      const idx = docIdx(), kCur = khoaBN(cur);
      nQuet.disabled = dangQuet; nQuet.style.opacity = dangQuet ? '.5' : '1'; nDung.style.display = dangQuet ? '' : 'none'; nXoa.disabled = dangQuet;
      duTin.textContent = tinQuet || Object.keys(idx).length + ' BN đã lưu trên máy này · giữ tờ từ ' + hien(mocGiu()) + ' đến ' + hien(homNay());
      const cuonBN = duCot.querySelector('[data-cuon]'), y0 = cuonBN ? cuonBN.scrollTop : 0, cuonTo = duCot.querySelector('[data-cuonto]'), y1 = cuonTo && cuonTo.getAttribute('data-cuonto') === sel.k ? cuonTo.scrollTop : 0;
      const oCu = duCot.querySelector('#hisad-ls-tim'), dangGo = oCu && document.activeElement === oCu ? oCu.selectionStart : -1;
      duCot.innerHTML = ''; duCT.innerHTML = '';
      const oTim = h('input', { type: 'search', placeholder: 'tìm tên / mã', value: timBN, id: 'hisad-ls-tim', style: 'width:100%;box-sizing:border-box;margin-top:3px;font-size:12px;padding:2px 4px;font-weight:400' });
      const c1 = cot('Bệnh nhân', 'width:270px;flex:none', oTim); c1.setAttribute('data-cuon', '1');
      const veDS = () => {
        c1.innerHTML = '';
        const q = boDau(timBN), chon = idx[sel.k], gon = !q && chon && !hetBN;
        const ds = Object.entries(idx).filter(([k, p]) => (q ? boDau(p.ten + ' ' + p.ma + ' ' + p.ba).includes(q) : !gon || k === sel.k)).sort((a, b) => boDau(a[1].ten).localeCompare(boDau(b[1].ten)));
        if (!ds.length) c1.append(h('div', { style: 'padding:6px;font-size:12px;' + xam }, q ? 'không tìm thấy' : 'chưa có bệnh nhân – bấm 🩺 Xuất Dữ Liệu Bệnh Nhân'));
        ds.forEach(([k, p]) => muc(c1, p.ten, k === sel.k, () => { sel.k = k; sel.to = toDau(docBN(k)); sel.loai = ''; hetBN = false; timBN = ''; veDu(); }, ((p.ns || '').match(/\d{4}/) || [''])[0], { title: [p.ma, tenBA(p.ba)].filter(Boolean).join(' · ') }));
        if (chon && !q) { const t = h('div', { style: 'padding:4px 6px;cursor:pointer;color:#1565c0;font-size:12px' }, gon ? '▸ Hiện tất cả ' + Object.keys(idx).length + ' bệnh nhân' : '▾ Chỉ người đang chọn'); t.addEventListener('click', () => { hetBN = !hetBN; veDu(); }); c1.append(t); }
      };
      oTim.addEventListener('input', () => { timBN = oTim.value; veDS(); });
      oTim.addEventListener('keydown', (e) => { if (e.key !== 'Escape') e.stopPropagation(); });
      veDS(); c1.scrollTop = y0;
      if (dangGo >= 0) { oTim.focus(); try { oTim.setSelectionRange(dangGo, dangGo); } catch (_) {} }
      const bn = sel.k && sel.k === kCur && curBN ? curBN : docBN(sel.k);
      if (!bn) { duCT.append(h('div', { style: xam }, 'Chọn bệnh nhân ở cột bên trái, hoặc bấm 🩺 Xuất Dữ Liệu Bệnh Nhân để đọc cả danh sách trên lưới.')); return; }
      const tos = cacTo(bn); if (!tos.includes(sel.to)) sel.to = toDau(bn);
      const c2 = cot('Tờ điều trị (' + tos.filter((id) => !bn.to[id].khac).length + ')', 'width:370px;flex:none'); c2.setAttribute('data-cuonto', sel.k);
      if (!tos.length) c2.append(h('div', { style: 'padding:6px;font-size:12px;' + xam }, 'không có tờ nào trong ' + SO_NGAY + ' ngày gần nhất'));
      tos.forEach((id) => { const t = bn.to[id], n = [];
        if (thieuCua(t)) n.push(huy('⚠ thiếu ' + thieuCua(t), '#c62828'));
        if (dongCua(t, 'xn').length) n.push(huy('XN ' + dongCua(t, 'xn').length, '#6a1b9a'));
        if (batThuong(t)) n.push(huy('▲▼ ' + batThuong(t), '#c62828'));
        if (choKQ(t)) n.push(huy('⏳ ' + choKQ(t), '#e65100'));
        muc(c2, tenTo(t), id === sel.to, () => { sel.to = id; veDu(); }, h('span', {}, n), { 'data-to': id }); });
      c2.scrollTop = y1;
      const d = bn.to[sel.to]; if (!d) return;
      const c3 = cot('Dữ liệu', 'width:190px;flex:none');
      LOAI.forEach(([l, ten]) => muc(c3, ten, sel.loai === l, () => { sel.loai = sel.loai === l ? '' : l; veDu(); }, '(' + dongCua(d, l).length + ')', { 'data-loai': l }));
      c3.append(h('div', { style: 'padding:4px 6px;font-size:11px;' + xam }, sel.loai ? 'Bấm lại để hiện cả ba.' : 'Đang hiện cả ba.'));
      duCT.append(h('div', { style: 'font-weight:700;margin-bottom:3px' }, [bn.ten, bn.ma, tenBA(bn.maBA), bn.ns, bn.gt].filter(Boolean).join(' · ') + ' · ' + (d.khac ? '' : 'tờ ') + tenTo(d)));
      if (kCur && sel.k !== kCur) duCT.append(h('div', { style: 'color:#e65100;font-weight:700' }, '⚠ Đang xem ' + bn.ten + ', khác BN đang chọn trên HIS (' + cur.hoTen + ').'));
      if (bn.loi) duCT.append(h('div', { style: do_ }, '⚠ Lần đọc gần nhất chưa đủ: ' + bn.loi.join(' · ')));
      if (bn.cd) duCT.append(h('div', { style: 'font-size:12px;color:#455a64' }, 'Chẩn đoán: ' + bn.cd));
      const o = 'border:1px solid #ccc;padding:2px 6px;text-align:left;vertical-align:top;';
      const bang = (cot_, rows) => h('table', { style: 'border-collapse:collapse;font-size:12px;width:100%;margin-bottom:4px' }, h('tr', {}, cot_.map((c) => h('th', { style: o + 'background:#eee' }, c[0]))),
        rows.map((r) => h('tr', { style: r.co ? 'background:#ffebee' : '' }, cot_.map((c) => h('td', { style: o + (c[2] || '') }, c[1](r))))));
      const cotThuoc = (rows, ten) => [[ten, (r) => h('b', {}, r.ten), 'width:40%'], ['Hàm lượng', (r) => r.ndhl || ''], ['Số lượng', (r) => (r.sl || '') + (r.dv ? ' ' + r.dv : '')], ['Số ngày', (r) => r.songay || ''], ['Đường dùng', (r) => r.dd || ''], ['Hướng dẫn sử dụng', (r) => r.hd || '']]
        .filter((c, i) => i < 1 || i === 2 || rows.some((r) => String(c[1](r)).trim()));
      const dauPhieu = (p) => h('div', { style: 'font-size:11px;color:#607d8b' }, 'Phiếu ' + (p.so || '') + (gioL(p.luc) ? ' · ' + (isoL(p.luc) !== isoL(d.luc) ? hienLuc(p.luc) : gioL(p.luc)) : ''), p.loi ? h('b', { style: do_ }, ' · ⚠ chưa tải được, sẽ tải lại lần sau') : '');
      LOAI.forEach(([l, ten]) => {
        if (sel.loai && sel.loai !== l) return;
        const ps = dsPhieu(d, l), n = dongCua(d, l).length;
        if (!ps.length) { if (sel.loai === l || l === 'th') duCT.append(h('div', { style: 'margin:6px 0 2px;font-weight:700' }, ten), h('div', { style: xam }, 'tờ này không có phiếu')); return; }
        if (l !== 'xn') {
          const tb = (hp) => [].concat(...ps.map((p) => {
            const rows = (p.dong || []).filter((r) => !!r.hp === hp);
            if (rows.length) return [dauPhieu(p), bang(cotThuoc(rows, l === 'th' ? 'Tên thuốc' : 'Tên vật tư'), rows)];
            return (p.dong || []).length || !!p.dk !== hp ? [] : p.loi ? [dauPhieu(p)] : [dauPhieu(p), h('div', { style: xam }, 'phiếu không có dòng nào')];
          }));
          const ke = dongCua(d, l).filter((r) => !r.hp), hp = dongCua(d, l).filter((r) => r.hp), tKe = tb(false), tHP = tb(true);
          duCT.append(h('div', { style: 'margin:6px 0 2px;font-weight:700' }, ten + ' kê cho BN (' + ke.length + ')'));
          duCT.append(...(tKe.length ? tKe : [h('div', { style: xam }, 'không có')]));
          if (hp.length) duCT.append(nhomHP(l, hp, h('div', { style: 'padding-left:10px' }, tHP))); else if (tHP.length) duCT.append(...tHP);
          return;
        }
        duCT.append(h('div', { style: 'margin:6px 0 2px;font-weight:700' }, ten + ' (' + n + ')'));
        ps.forEach((p) => {
          duCT.append(dauPhieu(p));
          const rows = p.dong || []; if (!rows.length) { if (!p.loi) duCT.append(h('div', { style: xam }, 'phiếu không có dòng nào')); return; }
          const nhom = []; rows.forEach((r) => { const g = nhom.find((y) => y.cd === (r.cd || '')); if (g) g.ds.push(r); else nhom.push({ cd: r.cd || '', ds: [r] }); });
          const tb = h('table', { style: 'border-collapse:collapse;font-size:12px;width:100%;table-layout:fixed;margin-bottom:4px' }, h('tr', {}, [['Tên xét nghiệm', '42%'], ['Kết quả', '33%'], ['Trị số bình thường', '25%']].map(([t, w]) => h('th', { style: o + 'background:#eee;width:' + w }, t))));
          nhom.forEach((g) => {
            const coDau = g.cd && !(g.ds.length === 1 && boDau(g.cd) === boDau(g.ds[0].ten));
            if (coDau) tb.append(h('tr', {}, h('td', { colspan: '3', style: o + 'background:#efebe9;font-weight:700;color:#4e342e' }, g.cd)));
            g.ds.forEach((r) => tb.append(h('tr', { style: r.co ? 'background:#ffebee' : '' }, h('td', { style: o + (coDau ? 'padding-left:16px' : '') }, r.ten), h('td', { style: o + 'overflow-wrap:anywhere' }, oKQ(r)), h('td', { style: o + xam }, r.csbt || ''))));
          });
          duCT.append(tb);
        });
      });
    }

    async function quetLuoi() {
      if (dangQuet) return;
      if (dangChayTo()) { tinQuet = '⚠ Đang chạy tờ điều trị – chờ xong rồi bấm lại.'; veDu(); return; }
      const L = HAD.luoiBN ? HAD.luoiBN() : { ds: [], tong: 0 }, da = new Set();
      const ds = L.ds.filter((x) => { const k = khoaBN(x); if (!k || !(x.ids || {}).kb || da.has(k)) return false; da.add(k); return true; });
      if (!ds.length) { tinQuet = L.ds.length ? '✖ Lưới HIS không có cột ẩn KHAMBENHID / BENHNHANID.' : '✖ Lưới Buồng điều trị đang trống – tải danh sách trên HIS rồi bấm lại.'; veDu(); return; }
      dangQuet = true; dungQuet = false; let xong = 0, i = 0, lien = 0, hetPhien = false; const hong = [], dang = new Set();
      const bao = () => { tinQuet = '🩺 Đã đọc ' + xong + '/' + ds.length + ' BN' + (dang.size ? ' · đang đọc: ' + [...dang].join(', ') : '') + (hong.length ? ' · ⚠ lỗi ' + hong.length : ''); duTin.textContent = tinQuet; };
      veDu(); bao(); nQuet.disabled = true; nDung.style.display = '';
      try {
        await Promise.all(Array.from({ length: Math.min(SO_BN_CUNG_LUC, ds.length) }, async () => {
          while (i < ds.length && !dungQuet) {
            while (dangChayTo() && !dungQuet) await sleep(1000);
            if (dungQuet || i >= ds.length) break;
            const x = ds[i++]; dang.add(x.hoTen); bao();
            try {
              const r = await taiBN(x, false, () => !dungQuet);
              if (!r) { dang.delete(x.hoTen); break; }
              lien = 0; if (r.loi.length) hong.push(x.hoTen + ' (thiếu: ' + r.loi[0] + ')');
            } catch (e) { hong.push(x.hoTen + ' (' + (e && e.message || e) + ')'); if (++lien >= 6 && !dungQuet) { hetPhien = true; dungQuet = true; } }
            dang.delete(x.hoTen); xong++; bao();
          }
        }));
      } finally {
        dangQuet = false;
        tinQuet = (hetPhien ? '✖ Dừng vì HIS lỗi liên tiếp 6 BN – kiểm tra còn đăng nhập HIS không · ' : dungQuet ? '⏹ Đã dừng – ' : '✔ Xong – ') + 'đọc ' + xong + '/' + ds.length + ' BN trên lưới' + (L.tong > L.ds.length ? ' · ⚠ lưới có ' + L.tong + ' BN, mới hiện ' + L.ds.length + ' – chuyển trang trên HIS rồi bấm lại' : '') + (hong.length ? ' · ⚠ ' + hong.length + ' BN chưa đủ: ' + hong.join('; ') : '');
        if (cur && !dangTai) { const m2 = docBN(khoaBN(cur)); if (m2 && boDau(m2.ten) === boDau(cur.hoTen)) { curBN = m2; veVang(); } }
        hetBN = true; veDu();
      }
    }

    nTai.addEventListener('click', () => { if (cur || HAD.cur) traVang(HAD.cur || cur, true); });
    nDu.addEventListener('click', () => { if (duMo()) { dongDu(); return; } tinQuet = dangQuet ? tinQuet : ''; if (cur && khoaBN(cur)) { if (sel.k !== khoaBN(cur)) { sel.k = khoaBN(cur); sel.to = ''; sel.loai = ''; } } moDu(); });
    nDong.addEventListener('click', dongDu);
    nQuet.addEventListener('click', () => { quetLuoi(); });
    nDung.addEventListener('click', () => { dungQuet = true; duTin.textContent = '⏹ Đang dừng…'; });
    nXoa.addEventListener('click', () => {
      const idx = docIdx(), n = Object.keys(idx).length;
      if (!n || !confirm('Xoá lịch sử của ' + n + ' bệnh nhân đã lưu trên máy này?\nKhông đụng dữ liệu trên HIS. Muốn có lại thì đọc lại từ HIS.')) return;
      Object.keys(idx).forEach(xoaBN); writeJSON(IDX_KEY, {}); curBN = null; sel.k = ''; sel.to = ''; tinQuet = '🗑 Đã xoá ' + n + ' BN khỏi máy này.'; tin = 'Đã xoá dữ liệu lưu – bấm ⟳ để đọc lại từ HIS.'; tinMau = '#e65100'; veVang(); veDu();
    });
    HAD.on('bn', (x) => { traVang(x); });
    HAD.on('bnClear', () => { traVang(null); });
    HAD.on('thuGon', dongDu);
    HAD.on('engine', (s) => { if (s && s.st === 'run' && duMo()) dongDu(); });
    HAD.on('ketQua', () => { canTai = true; });
    HAD.on('open', () => { if (HAD.cur && !dangTai && !dangChayTo() && (canTai || !cur || Date.now() - lucTai > 300000)) traVang(HAD.cur); });
    try { donMay(); } catch (e) { log('dọn lịch sử lỗi: ' + (e && e.message || e)); }
    traVang(HAD.cur);
  }
})();

  } catch (e) { console.error('[Thận Nhân Tạo] MODULE E – QUẢN LÝ BỆNH ÁN lỗi:', e); }

  });
})();
