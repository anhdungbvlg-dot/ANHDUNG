// ==UserScript==
// @name         Tiếp nhận theo danh sách
// @namespace    bvbacgiang.tiepnhan.ds
// @version      0.5.1
// @updateURL    https://raw.githubusercontent.com/anhdungbvlg-dot/ANHDUNG/main/TiepNhanTheoDanhSach.user.js
// @downloadURL  https://raw.githubusercontent.com/anhdungbvlg-dot/ANHDUNG/main/TiepNhanTheoDanhSach.user.js
// @description  VNPT HIS – Tiếp nhận theo danh sách (bản 0.5.1): chạy tự động không dừng, ca lỗi ghi vào Lịch sử rồi sang người tiếp; nạp danh sách Excel theo mẫu hoặc quét QR thẻ CCCD, điền từng người vào form Tiếp nhận (nhập CCCD trước, dùng mã BN cũ, bỏ qua người đã tiếp nhận hôm nay), chặn tab onehealth2 sau khi Lưu, báo cáo kết quả kèm lý do bỏ qua, ghi danh sách mã BN cho script Chỉ Định KSK.
// @match        https://bvbacgiang.vncare.vn/vnpthis/main/manager.jsp*
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        unsafeWindow
// @require      https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js
// @run-at       document-idle
// ==/UserScript==

const CHON_CO_DINH = [
  ['cboVSSID', '4', 'VSS'],
];
const CHAN_TAB_GIAY = 30;
const CHAN_TAB_URL = [/onehealth2/i];
const TRA_CCCD = {
  suKien: ['input', 'change', 'keyup', 'blur', 'focusout'],
  enter: false,
  toiThieuMs: 1500,
  toiDaMs: 8000,
};
const KHI_CO_BN_CU = 'giu_ten';
const BO_QUA_KHI_HIS_CO_MA_TN = false;
const GIU_DS_GIO = 12;
const KEY_CHO_CHIDINH = 'tnds.dsTiepNhan.v1';
const LOADING_SEL = '.blockUI.blockOverlay,.blockUI.blockMsg,.loading-mask,.loadmask,#loading,.loader';
const DUNG_SAU_LOI_LIEN = 5;
const GIU_LICH_SU_NGAY = 7;
const LY_DO_BO_QUA = ['Vắng mặt', 'Sai / thiếu thông tin', 'Đã tiếp nhận rồi', 'Không khám đợt này'];

const ID_TU_CHON = {
  nn:      '',
  nlv:     '',
  dt:      '',
  qg:      '',
  ngaycap: '',
  noicap:  '',
  tinh:    '',
  xa:      '',
};

(function () {
  'use strict';
  const VER = '0.5.1';
  if (window.top !== window.self) return;
  if (!/NGT01T001_tiepnhan/i.test(location.href)) return;
  if (document.getElementById('tndsBar') || document.getElementById('tndsLock')) return;
  const alert = window.alert.bind(window), confirm = window.confirm.bind(window);

  const W = (typeof unsafeWindow !== 'undefined') ? unsafeWindow : window;
  const KEY = 'tnds.state';
  const TTL = GIU_DS_GIO * 3600 * 1000;
  const PASS_HASH = '222faf58d1c90b4b2e43eb2d52b0bf85aa65f2ded5fa2c68ffabacd8f5a1c531';
  let unlocked = false;
  let readyOk = false;
  const UNLOCK_KEY = 'tnds.unlockDay';
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const remembered = () => { try { const u = JSON.parse(GM_getValue(UNLOCK_KEY, '') || '{}'); return u.d === today() && u.h === PASS_HASH.slice(0, 16); } catch (e) { return false; } };
  const remember = on => { try { GM_setValue(UNLOCK_KEY, on ? JSON.stringify({ d: today(), h: PASS_HASH.slice(0, 16) }) : ''); } catch (e) {} };

  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const jq = () => W.jQuery;
  const byId = id => document.getElementById(id);
  const val = id => { const e = byId(id); return e ? String(e.value || '').trim() : ''; };
  const log = (...a) => console.log('[Tiếp nhận DS]', ...a);

  const DEF = { list: [], i: 0, on: false, auto: true, autoSave: false, useKeep: true, blockTabs: true, keep: null, paused: '', ts: 0, loiLien: 0, taiLai: 0 };
  let S = Object.assign({}, DEF, { list: [] });
  let expiredMsg = '';
  const save = () => { S.ts = Date.now(); GM_setValue(KEY, JSON.stringify(S)); };
  function napS() {
    expiredMsg = '';
    try { S = Object.assign({}, DEF, { list: [] }, JSON.parse(GM_getValue(KEY, '') || '{}')); } catch (e) { S = Object.assign({}, DEF, { list: [] }); }
    if (S.list.length && Date.now() - (S.ts || 0) > TTL) {
      expiredMsg = 'Danh sách cũ (' + S.list.length + ' người) đã quá ' + GIU_DS_GIO + ' giờ nên đã được xoá khỏi máy.';
      S = Object.assign({}, DEF, { list: [], auto: S.auto, autoSave: S.autoSave, useKeep: S.useKeep, blockTabs: S.blockTabs });
    }
    if (S.list.some(p => !('nn' in p))) {
      S.list = []; S.i = 0; S.on = false;
      expiredMsg = 'Đã bỏ danh sách của bản cũ – vui lòng nạp lại theo file mẫu.';
    }
    if (expiredMsg) save();
  }
  let coKhoa = false, nhaKhoa = null;
  function xinKhoa() {
    if (coKhoa) return Promise.resolve(true);
    if (!navigator.locks) { coKhoa = true; return Promise.resolve(true); }
    return new Promise(xong => {
      navigator.locks.request('tnds.motTab', { ifAvailable: true }, k => {
        if (!k) { xong(false); return; }
        coKhoa = true; xong(true);
        return new Promise(nha => { nhaKhoa = nha; });
      }).catch(() => { coKhoa = true; xong(true); });
    });
  }
  const boKhoa = () => { coKhoa = false; if (nhaKhoa) nhaKhoa(); nhaKhoa = null; };
  const tuChay = () => S.on && S.autoSave;
  const daXong = p => /^(ok|skip|err|unk)$/.test(p.st || '');

  const norm = s => (s || '').toString().normalize('NFC').replace(/\s+/g, ' ').trim();
  const up = s => norm(s).toLocaleUpperCase('vi-VN');
  const fold = s => up(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/Đ/g, 'D');
  const pad2 = n => String(n).padStart(2, '0');
  const thisYear = new Date().getFullYear();
  const LETTER = /[A-Za-zÀ-ỹĐđ]/;

  function h(tag, attrs, ...kids) {
    const e = document.createElement(tag);
    if (attrs) for (const k in attrs) {
      const v = attrs[k];
      if (v == null || v === false) continue;
      if (k === 'style') e.style.cssText = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (k in e) e[k] = v;
      else e.setAttribute(k, v);
    }
    kids.flat().forEach(c => { if (c == null || c === false) return; e.append(c.nodeType ? c : String(c)); });
    return e;
  }

  async function sha256(str) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
    return Array.from(new Uint8Array(buf)).map(x => x.toString(16).padStart(2, '0')).join('');
  }

  const MAU_COT = ['STT', 'TENBENHNHAN', 'NGAYSINH', 'GIOITINH', 'NGHENGHIEP', 'NOILAMVIEC', 'DANTOC', 'QUOCGIA',
                   'CCCD', 'NGAYCAPCCCD', 'NOICAPCCCD', 'TINH', 'XA', 'DIACHI'];
  const COT = {
    stt: ['STT', 'TT', 'SOTT'],
    name: ['TENBENHNHAN', 'HOVATEN', 'HOTEN', 'HOTENBENHNHAN', 'TEN'],
    ngs: ['NGAYSINH', 'NAMSINH', 'NGAYTHANGNAMSINH'],
    gt: ['GIOITINH', 'GT'],
    nn: ['NGHENGHIEP'],
    nlv: ['NOILAMVIEC'],
    dt: ['DANTOC'],
    qg: ['QUOCGIA', 'QUOCTICH'],
    cccd: ['CCCD', 'SOCCCD', 'CMND', 'CCCDCMND', 'SOCMTND', 'SOCMND'],
    ngaycap: ['NGAYCAPCCCD', 'NGAYCAP', 'NGAYCAPCMND'],
    noicap: ['NOICAPCCCD', 'NOICAP', 'NOICAPCMND'],
    tinh: ['TINH', 'TINHTP', 'TINHTHANHPHO'],
    xa: ['XA', 'XAPHUONG', 'PHUONGXA'],
    dc: ['DIACHI'],
    sdt: ['SDT', 'SODIENTHOAI', 'DIENTHOAI', 'SDTBENHNHAN'],
  };
  const THU_TU = ['name', 'ngs', 'gt', 'nn', 'nlv', 'dt', 'qg', 'cccd', 'ngaycap', 'noicap', 'tinh', 'xa', 'dc'];
  const hk = s => fold(s).replace(/[^A-Z0-9]/g, '');
  const COT_CUA = {};
  Object.keys(COT).forEach(k => COT[k].forEach(t => { COT_CUA[t] = k; }));
  const splitCode = t => { const m = norm(t).match(/^(\d{1,6})\s*[-–]\s*(.+)$/); return m ? { code: m[1], name: m[2].trim() } : { code: '', name: norm(t) }; };
  const tenBo = t => splitCode(t).name;

  function doanDauNgan(txt) {
    const dau = txt.split(/\r\n|\r|\n/).filter(x => x.trim()).slice(0, 5);
    if (dau.some(x => x.includes('\t'))) return '\t';
    const dem = c => (dau[0] || '').split(c).length - 1;
    const pt = dem(','), cp = dem(';');
    return cp >= 2 && cp >= pt ? ';' : pt >= 2 ? ',' : '\t';
  }
  function splitLine(line, sep) {
    const out = []; let cur = '', q = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (q) {
        if (ch === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else q = false; }
        else cur += ch;
      } else if (ch === '"' && cur === '') q = true;
      else if (ch === sep) { out.push(cur); cur = ''; }
      else cur += ch;
    }
    out.push(cur);
    return out;
  }

  function splitRecords(txt, sep) {
    const out = []; let cur = '', q = false, line = 1, start = 1;
    for (let i = 0; i < txt.length; i++) {
      const ch = txt[i];
      if (q) {
        if (ch === '"') { if (txt[i + 1] === '"') { cur += '""'; i++; continue; } q = false; }
        if (ch === '\n') line++;
        cur += ch;
      } else if (ch === '"' && (cur === '' || cur.endsWith(sep))) { q = true; cur += ch; }
      else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && txt[i + 1] === '\n') i++;
        out.push({ n: out.length + 1, line: cur }); cur = ''; line++; start = line;
      } else cur += ch;
    }
    if (cur) out.push({ n: out.length + 1, line: cur });
    return out;
  }

  function validDMY(d, mo, y) {
    if (y < 1900 || y > thisYear || mo < 1 || mo > 12 || d < 1) return false;
    const dt = new Date(y, mo - 1, d);
    return dt.getDate() === d && dt.getMonth() === mo - 1 && dt <= new Date();
  }
  function splitDate(t) {
    let m = t.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})(?:\s.*)?$/);
    if (m) return { a: +m[1], b: +m[2], y: +m[3], iso: false };
    m = t.match(/^(\d{4})[\/.\-](\d{1,2})[\/.\-](\d{1,2})(?:[\sT].*)?$/);
    if (m) return { a: +m[3], b: +m[2], y: +m[1], iso: true };
    return null;
  }
  function fromExcelSerial(n) {
    const d = new Date(Date.UTC(1899, 11, 30) + n * 86400000);
    return { d: d.getUTCDate(), mo: d.getUTCMonth() + 1, y: d.getUTCFullYear() };
  }
  function parseDob(raw, order, warn) {
    const t = norm(raw);
    if (!t) return { dob: '', year: '' };
    if (/^\d{4}$/.test(t)) {
      if (+t >= 1900 && +t <= thisYear) return { dob: '', year: t };
      warn.push('Năm sinh không hợp lệ: ' + t); return { dob: '', year: '' };
    }
    if (/^\d{4,6}(\.0+)?$/.test(t)) {
      const x = fromExcelSerial(parseInt(t, 10));
      if (validDMY(x.d, x.mo, x.y)) return { dob: pad2(x.d) + '/' + pad2(x.mo) + '/' + x.y, year: String(x.y) };
      warn.push('Ngày sinh không hợp lệ: ' + t); return { dob: '', year: '' };
    }
    const s = splitDate(t);
    if (s) {
      let d = s.a, mo = s.b;
      if (!s.iso && order === 'mdy') { d = s.b; mo = s.a; }
      if (validDMY(d, mo, s.y)) return { dob: pad2(d) + '/' + pad2(mo) + '/' + s.y, year: String(s.y) };
    }
    warn.push('Ngày sinh không hợp lệ: ' + t + ' (cần dd/mm/yyyy hoặc yyyy)');
    return { dob: '', year: '' };
  }
  function parseGender(raw, warn) {
    const t = norm(raw).toLowerCase().replace(/^\d+\s*[-–]\s*(?=\D)/, '');
    if (!t) return 0;
    if (/^(nam|m|male|1)$/.test(t)) return 1;
    if (/^(nữ|nu|nư|f|female|2)$/.test(t)) return 2;
    warn.push('Giới tính không rõ: "' + norm(raw) + '"');
    return 0;
  }
  function parseCCCD(raw, warn) {
    const t = norm(raw); if (!t) return '';
    if (/^\d+([.,]\d+)?E\+?\d+$/i.test(t)) { warn.push('CCCD bị Excel đổi sang dạng số mũ (' + t + ') – định dạng cột CCCD là Text rồi nhập lại; không điền'); return ''; }
    const d = (/^\d+\.0+$/.test(t) ? t.replace(/\.0+$/, '') : t).replace(/[\s.\-']/g, '');
    if (!/^\d+$/.test(d)) { warn.push('CCCD có ký tự lạ: ' + t + ' – không điền'); return ''; }
    if (d.length === 12 || d.length === 9) return d;
    if (d.length === 11) return '0' + d;
    warn.push('CCCD ' + d.length + ' số (cần 12 hoặc CMND 9): ' + d + ' – không điền');
    return '';
  }
  function parsePhone(raw, warn) {
    const t = norm(raw); if (!t) return '';
    if (/^\d+([.,]\d+)?E\+?\d+$/i.test(t)) { warn.push('SĐT bị Excel đổi sang dạng số mũ (' + t + ') – không điền'); return ''; }
    let d = (/^\d+\.0+$/.test(t) ? t.replace(/\.0+$/, '') : t).replace(/[\s.\-()']/g, '');
    if (d.startsWith('+')) d = d.slice(1);
    if (!/^\d+$/.test(d)) { warn.push('SĐT có ký tự lạ: ' + t + ' – không điền'); return ''; }
    if (d.length === 11 && d.startsWith('84')) d = '0' + d.slice(2);
    if (d.length === 9 && d[0] !== '0') d = '0' + d;
    if ((d.length === 10 || d.length === 11) && d[0] === '0') return d;
    warn.push('SĐT ' + d.length + ' số: ' + d + ' – không điền');
    return '';
  }

  const khoaKhongCCCD = p => [up(p.name), p.dob || p.year, fold(p.xa), fold(p.dc), p.sdt || ''].join('|');
  function parseList(txt, kieuNgay) {
    const out = [], skipped = [], info = [], sep = doanDauNgan(txt);
    let rows = splitRecords(txt, sep).map(r => ({ n: r.n, c: splitLine(r.line, sep) })).filter(r => r.c.some(x => norm(x)));
    if (!rows.length) return { list: out, skipped, info };

    let idx = null;
    for (let h0 = 0; h0 < Math.min(5, rows.length); h0++) {
      const m = {};
      rows[h0].c.forEach((x, j) => { const k = COT_CUA[hk(x)]; if (k && m[k] == null) m[k] = j; });
      if (m.name != null && Object.keys(m).length >= 3) {
        idx = m; rows = rows.slice(h0 + 1);
        info.push('đọc cột theo tiêu đề' + (h0 ? ' (bỏ ' + h0 + ' dòng trên tiêu đề)' : ''));
        const thieu = ['ngs', 'gt', 'cccd', 'tinh', 'xa'].filter(k => idx[k] == null).map(k => COT[k][0]);
        if (thieu.length) info.push('⚠ không có cột: ' + thieu.join(', '));
        break;
      }
    }
    if (!idx) {
      const coStt = rows.every(r => /^\d{1,5}\.?$/.test(norm(r.c[0]))) && rows.some(r => LETTER.test(norm(r.c[1] || '')));
      idx = {}; THU_TU.forEach((k, j) => { idx[k] = j + (coStt ? 1 : 0); });
      info.push('không có dòng tiêu đề – đọc theo thứ tự cột của mẫu' + (coStt ? ' (có cột STT)' : ''));
      if (rows.some(r => r.c.slice(THU_TU.length + (coStt ? 1 : 0)).some(x => norm(x)))) info.push('⚠ có dữ liệu sau cột DIACHI – đã bỏ qua, kiểm tra thứ tự cột');
    }
    const get = (c, k) => idx[k] == null ? '' : norm(c[idx[k]]);

    let vn = 0, us = 0, vdUs = '';
    rows.forEach(r => ['ngs', 'ngaycap'].forEach(k => { const s = splitDate(get(r.c, k)); if (s && !s.iso) { if (s.a > 12 && s.b <= 12) vn++; else if (s.b > 12 && s.a <= 12) { us++; vdUs = vdUs || get(r.c, k); } } }));
    const hoiKieu = us > 0 && vn === 0 ? { us, vd: vdUs } : null;
    const order = kieuNgay || 'dmy';
    info.push(order === 'mdy' ? 'ngày dạng THÁNG/NGÀY/NĂM (Excel kiểu Mỹ) – đã đổi theo lựa chọn' : 'ngày dạng ngày/tháng/năm');
    if (hoiKieu && !kieuNgay) info.push('⚠ ' + us + ' ngày chỉ đúng kiểu tháng/ngày (vd ' + vdUs + ')');
    if (us > 0 && vn > 0) info.push('⚠ danh sách lẫn 2 kiểu ngày – các ngày sai đã bị đánh dấu');

    const seen = new Map();
    rows.forEach(r => {
      const c = r.c;
      const name = get(c, 'name');
      if (!name) { if (c.some((x, j) => norm(x) && j !== idx.stt)) skipped.push({ n: r.n, reason: 'Thiếu họ tên (TENBENHNHAN)' }); return; }
      if (/\d/.test(name) || !LETTER.test(name)) { skipped.push({ n: r.n, reason: 'Họ tên có chữ số: "' + name + '" – kiểm tra thứ tự cột' }); return; }
      const pre = [];
      const dob = parseDob(get(c, 'ngs'), order, pre);
      let ngaycap = '';
      const ncRaw = get(c, 'ngaycap');
      if (ncRaw) {
        const w2 = [], x = parseDob(ncRaw, order, w2);
        if (x.dob) ngaycap = x.dob; else pre.push('Ngày cấp CCCD không hợp lệ: ' + ncRaw + ' (cần dd/mm/yyyy) – không điền');
      }
      const p = {
        n: r.n, name, dob: dob.dob, year: dob.year,
        gt: parseGender(get(c, 'gt'), pre),
        nn: get(c, 'nn'), nlv: get(c, 'nlv'), dt: get(c, 'dt'), qg: get(c, 'qg'),
        cccd: parseCCCD(get(c, 'cccd'), pre), ngaycap, noicap: get(c, 'noicap'),
        tinh: get(c, 'tinh'), xa: get(c, 'xa'), dc: get(c, 'dc'),
        sdt: parsePhone(get(c, 'sdt'), pre),
        pre, st: '', mabn: '', note: '', tries: 0, baseTN: null,
      };
      if (p.xa && !p.tinh) pre.push('Có Xã nhưng thiếu Tỉnh – Xã có thể không chọn được');
      const k = p.cccd ? fold(p.name) + '|' + (p.dob || p.year) + '|' + p.cccd : khoaKhongCCCD(p);
      if (seen.has(k)) { skipped.push({ n: r.n, reason: 'Trùng với dòng ' + seen.get(k) + ' (' + up(name) + ')' }); return; }
      seen.set(k, r.n);
      out.push(p);
    });
    return { list: out, skipped, info, hoiKieu };
  }

  const tsvCell = v => { const s = v == null ? '' : String(v); return /[\t\r\n"]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  function readXls(buf) {
    const X = typeof XLSX !== 'undefined' ? XLSX : W.XLSX;
    if (!X) throw new Error('chưa tải được thư viện đọc Excel (SheetJS) – kiểm tra mạng rồi tải lại trang, hoặc copy các ô trong Excel rồi dán');
    const wb = X.read(buf, { type: 'array' });
    const ten = wb.SheetNames.find(n => hk(n) === 'DANHSACH') || wb.SheetNames[0];
    const ws = wb.Sheets[ten];
    if (!ws || !ws['!ref']) return '';
    const R = X.utils.decode_range(ws['!ref']), lines = [];
    for (let r = 0; r <= R.e.r; r++) {
      const row = [];
      for (let c = R.s.c; c <= R.e.c; c++) {
        const cell = ws[X.utils.encode_cell({ r, c })];
        let v = '';
        if (cell) {
          if (cell.t === 'n') v = cell.z && X.SSF.is_date(cell.z) ? X.SSF.format('dd/mm/yyyy', cell.v) : String(cell.v);
          else if (cell.t === 'd') v = X.SSF.format('dd/mm/yyyy', cell.v);
          else v = cell.w != null && cell.t !== 's' ? cell.w : String(cell.v == null ? '' : cell.v);
        }
        row.push(tsvCell(v));
      }
      lines.push(row.join('\t'));
    }
    return lines.join('\n');
  }
  async function readFile(file) {
    const buf = await file.arrayBuffer();
    if (/\.(xls|xlsx|xlsm)$/i.test(file.name)) return readXls(buf);
    try { return new TextDecoder('utf-8', { fatal: true }).decode(buf).replace(/^\uFEFF/, ''); }
    catch (e) { return new TextDecoder('windows-1258').decode(buf); }
  }

  async function downloadTemplate() {
    try {
      if (typeof DecompressionStream === 'undefined') throw new Error('trình duyệt quá cũ – cập nhật Chrome / Edge');
      const bin = Uint8Array.from(atob(mauXlsGzB64()), ch => ch.charCodeAt(0));
      const blob = await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'))).blob();
      const url = URL.createObjectURL(new Blob([blob], { type: 'application/vnd.ms-excel' }));
      const a = h('a', { href: url, download: 'File mẫu tiếp nhận - Đơn vị.xls' });
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (e) { alert('Không tạo được file mẫu: ' + e.message); }
  }

  const EXTRA = {
    nn:   { label: 'Nghề nghiệp', ids: ['cboNGHENGHIEPID', 'cboNGHENGHIEP', 'cboMANGHENGHIEP'], idRe: /NGHENGHIEP/i, re: /^ngh[eềê]\s*nghi[eệê]p/i },
    nlv:  { label: 'Nơi làm việc', ids: ['txtNOILAMVIEC', 'txtNOI_LAMVIEC', 'txtNOILV'], idRe: /NOI_?LAM_?VIEC/i, re: /^n[oơ]i\s*l[aà]m\s*vi[eệ]c/i, text: true },
    dt:   { label: 'Dân tộc', ids: ['cboDANTOCID', 'cboDANTOC', 'cboMADANTOC'], idRe: /DANTOC/i, re: /^d[aâ]n\s*t[oộô]c/i },
    qg:   { label: 'Quốc gia', ids: ['cboQUOCGIAID', 'cboQUOCTICHID', 'cboQUOCGIA', 'cboQUOCTICH', 'cboMAQUOCTICH'], idRe: /QUOC_?(GIA|TICH)/i, re: /^qu[oố]c\s*(gia|t[iị]ch)/i },
    ngaycap: { label: 'Ngày cấp CCCD', ids: ['txtNGAYCAPCMND', 'txtNGAYCAPCCCD', 'txtNGAYCAP', 'txtNGAYCAP_CMND'], idRe: /NGAY_?CAP/i, re: /^ng[aà]y\s*c[aấ]p/i, text: true },
    noicap:  { label: 'Nơi cấp CCCD', ids: ['txtNOICAPCMND', 'txtNOICAPCCCD', 'txtNOICAP', 'cboNOICAPCMND', 'cboNOICAP'], idRe: /NOI_?CAP/i, re: /^n[oơ]i\s*c[aấ]p/i, text: true },
    tinh: { label: 'Tỉnh', ids: ['cboHC_TINHID', 'cboTINHID', 'cboTINH', 'cboMATINH', 'cboTINHTPID'], idRe: /^cbo(HC_?)?(MA)?TINH(TP)?(ID)?$/i,
            re: /^(t[iỉ]nh|th[aà]nh\s*ph[oố]|tp)\b/i, admin: true },
    xa:   { label: 'Xã', ids: ['cboHC_XAID', 'cboXAID', 'cboXA', 'cboMAXA', 'cboPHUONGXAID'], idRe: /^cbo(HC_?)?(MA)?(PHUONG)?XA(PHUONG)?(ID)?$/i,
            re: /^(x[aã]|ph[uư][oờơ]ng)\b/i, admin: true },
  };
  const INPUT_SEL = 'select,input:not([type=hidden]):not([type=button]):not([type=submit]):not([type=checkbox]):not([type=radio])';

  function findByLabel(re) {
    for (const L of document.querySelectorAll('label,td,th,span,b,strong,div')) {
      if (L.closest('#tndsBar,#tndsModal,#tndsLock') || L.offsetParent === null) continue;
      const t = norm(L.textContent).replace(/[(*):]/g, '').trim();
      if (!t || t.length > 25 || !re.test(t)) continue;
      if (L.querySelector(INPUT_SEL)) continue;
      if (L.tagName === 'LABEL' && L.htmlFor && byId(L.htmlFor)) return byId(L.htmlFor);
      let box = L.parentElement;
      for (let k = 0; k < 3 && box; k++, box = box.parentElement) {
        const f = [...box.querySelectorAll(INPUT_SEL)].find(x =>
          (L.compareDocumentPosition(x) & Node.DOCUMENT_POSITION_FOLLOWING) && !x.closest('#tndsBar,#tndsModal,#tndsLock') &&
          (x.offsetParent !== null || x.tagName === 'SELECT'));
        if (f) return f;
      }
    }
    return null;
  }
  function resolveField(key) {
    const F = EXTRA[key];
    if (ID_TU_CHON[key]) return { el: byId(ID_TU_CHON[key]), how: 'ID chọn tay' };
    for (const id of F.ids) { const e = byId(id); if (e) return { el: e, how: 'ID có sẵn' }; }
    const cand = [...document.querySelectorAll('select[id],input[id]')].filter(e => F.idRe.test(e.id) && !e.closest('#tndsBar,#tndsModal,#tndsLock') &&
      (e.tagName === 'SELECT' || !/^(hidden|button|submit|checkbox|radio|file)$/i.test(e.type)));
    const byRe = cand.find(e => (e.tagName === 'SELECT') !== !!F.text) || cand[0];
    if (byRe) return { el: byRe, how: 'theo tên ID' };
    const lb = findByLabel(F.re);
    if (lb) return { el: lb, how: 'theo nhãn' };
    return { el: null, how: '' };
  }

  const ADMIN_PREFIX = /^(TINH|THANH PHO|TP\.?|XA|PHUONG|THI TRAN|DAC KHU|HUYEN|QUAN|THI XA)\s+/;
  function optKey(t, admin) {
    let s = fold(t).replace(/^\s*(\d{1,6}\s*[-–:.]\s*|[\dA-Z]{1,6}\s*[-–:.]\s+)/, '').replace(/\s*\([^)]*\)\s*$/, '').replace(/[.\s]+$/, '').trim();
    if (admin) s = s.replace(ADMIN_PREFIX, '').trim();
    return s;
  }
  function matchOption(sel, text, admin) {
    const sc = splitCode(text), code = sc.code;
    const want = optKey(sc.name, admin);
    if (!want) return { opt: null, n: 0 };
    const opts = [...sel.options].filter(o => o.value !== '' && o.value !== '-1' && norm(o.text));
    const numEq = (a, b) => /^\d+$/.test(a) && /^\d+$/.test(b) && +a === +b;
    const textCode = o => { const m = norm(o.text).match(/^(\d{1,6})\s*[-–:.]/); return m ? m[1] : ''; };
    const codeHit = o => !!code && (numEq(o.value, code) || numEq(textCode(o), code));
    const ex = opts.filter(o => optKey(o.text, admin) === want);
    if (ex.length > 1 && code) { const c1 = ex.filter(codeHit); if (c1.length === 1) return { opt: c1[0], n: 1, partial: false }; }
    if (ex.length) return { opt: ex[0], n: ex.length, partial: ex.length > 1 };
    if (code) { const c2 = opts.filter(o => numEq(textCode(o), code)); if (c2.length === 1) return { opt: c2[0], n: 1, partial: true }; }
    const part = opts.filter(o => { const t = optKey(o.text, admin); return t.length > 1 && (t.includes(want) || want.includes(t)); });
    return part.length === 1 ? { opt: part[0], n: 1, partial: true } : { opt: null, n: part.length };
  }
  async function selectByText(sel, text, admin) {
    let m = { opt: null, n: 0 };
    for (let k = 0; k < 24; k++) { kt(); m = matchOption(sel, text, admin); if (m.opt) break; await sleep(250); }
    if (!m.opt) return { ok: false, msg: m.n > 1 ? 'có ' + m.n + ' lựa chọn gần giống "' + text + '" – chọn tay' : 'không có lựa chọn "' + text + '" trong danh mục – chọn tay' };
    const $ = jq();
    const changed = String(sel.value) !== m.opt.value;
    kt();
    if (changed) {
      $(sel).val(m.opt.value).trigger('change');
      $(sel).trigger('chosen:updated');
      await sleep(700);
    }
    return { ok: true, partial: m.partial, text: norm(m.opt.text), changed };
  }
  async function setTextEl(el, v, evs) {
    kt();
    const $ = jq(); if (!$ || !el) return false;
    const e = $(el);
    e.trigger('focus'); e.val(v);
    (evs || ['input', 'change', 'keyup', 'focusout']).forEach(x => e.trigger(x));
    await sleep(400);
    return true;
  }
  async function setExtra(key, text, warn) {
    if (!text) return false;
    const F = EXTRA[key], r = resolveField(key);
    if (!r.el) {
      if (key === 'qg' && optKey(tenBo(text)) === 'VIET NAM') return false;
      warn.push('Không tìm thấy ô ' + F.label + ' trên form – chưa điền "' + text + '" (bấm 🔎 Dò ô)'); return false;
    }
    if (r.el.tagName === 'SELECT') {
      const res = await selectByText(r.el, text, F.admin);
      if (!res.ok) warn.push(F.label + ': ' + res.msg);
      else if (res.partial) warn.push(F.label + ': chọn gần đúng "' + res.text + '" cho "' + text + '" – kiểm tra');
      return !!(res.ok && res.changed);
    }
    await setTextEl(r.el, F.text ? text : tenBo(text), F.text ? ['input', 'change', 'keyup', 'blur', 'focusout'] : undefined);
    if (!F.text) warn.push(F.label + ' là ô gõ chữ – kiểm tra HIS đã nhận "' + tenBo(text) + '"');
    return false;
  }
  const optSig = el => el && el.tagName === 'SELECT' ? [...el.options].map(o => o.value).join('|') : '';
  const realOpts = el => el && el.tagName === 'SELECT' ? [...el.options].filter(o => o.value !== '' && o.value !== '-1').length : 0;
  async function waitOptsReload(key, sig0) {
    let last = null;
    for (let k = 0; k < 32; k++) {
      await sleep(250); kt();
      const el = resolveField(key).el, s = optSig(el);
      if (s !== sig0 && realOpts(el) > 0) { if (s === last) return true; last = s; }
      else last = null;
    }
    return false;
  }

  const DLG_SEL = '.ui-dialog,.ui-jqdialog,.modal,.bootbox,.jconfirm,.jBox-wrapper,.alertify,.ajs-dialog,.swal2-popup,.sweet-alert,[role="dialog"],[role="alertdialog"]';
  function hienRa(x) {
    if (x.closest('.alertify-hidden,.ajs-hidden')) return false;
    if (!x.getClientRects().length) return false;
    const cs = x.ownerDocument.defaultView.getComputedStyle(x);
    return cs.visibility !== 'hidden' && cs.display !== 'none' && cs.opacity !== '0';
  }
  function docs() {
    const out = [document];
    document.querySelectorAll('iframe').forEach(f => {
      try { if (f.offsetParent !== null && f.contentDocument && f.contentDocument.body) out.push(f.contentDocument); } catch (e) {}
    });
    return out;
  }
  function findDialog() {
    for (const d of docs()) {
      const e = [...d.querySelectorAll(DLG_SEL)].find(x => hienRa(x) && x.offsetHeight > 40 && !x.closest('#tndsBar,#tndsModal,#tndsLock'));
      if (e) return e;
    }
    return null;
  }
  const dialogOpen = () => !!findDialog();
  const dialogText = () => { const d = findDialog(); return d ? norm(d.innerText).slice(0, 120) : ''; };

  const MAT_DANG_NHAP = /HET PHIEN|PHIEN (LAM VIEC|DANG NHAP)|DANG NHAP LAI|CHUA DANG NHAP|SESSION/;
  const KHONG_RO = /MAT KET NOI|KHONG KET NOI|TIMEOUT|TIME OUT|HET THOI GIAN|LOI HE THONG|KHONG PHAN HOI|THANH CONG/;
  const NUT_KHONG = /^(HUY|HUY BO|KHONG|NO|CANCEL|BO QUA|THOAT|DONG|DONG LAI|CLOSE)$/;
  const NUT_CO = /^(OK|CO|YES|DONG Y|XAC NHAN|TIEP TUC|DA HIEU|CHAP NHAN)$/;
  function nenChonCo(txt, buoc) {
    const t = fold(txt);
    return buoc === 'Nhập mới' && !/MUON LUU|LUU LAI|LUU DU LIEU|LUU THONG TIN/.test(t) && /NHAP MOI|LAM MOI|THEM MOI|CHUA (DUOC )?LUU|TIEP TUC/.test(t);
  }
  let hopNative = [], buocHienTai = '';
  (function chanAlert() {
    try {
      const a0 = W.alert, c0 = W.confirm;
      W.alert = function (t) { if (unlocked && tuChay()) { hopNative.push({ loai: 'tin', text: norm(t).slice(0, 200) }); log('HIS báo:', t); return; } return a0.apply(this, arguments); };
      W.confirm = function (t) {
        if (!(unlocked && tuChay())) return c0.apply(this, arguments);
        const co = nenChonCo(t, buocHienTai);
        hopNative.push({ loai: co ? 'tin' : 'hoi', text: norm(t).slice(0, 200) }); log('HIS hỏi:', t, '→', co ? 'Có' : 'Không');
        return co;
      };
    } catch (e) { log('Không thay được alert / confirm:', e); }
  })();
  async function xuLyHop(buoc) {
    if (hopNative.length) { const x = hopNative.find(q => q.loai === 'hoi') || hopNative[0]; hopNative = []; return x; }
    const d = findDialog();
    if (!d) return null;
    const nutHop = [...d.querySelectorAll('button,input[type=button],input[type=submit],a.btn,a.alertify-button,#alertify-ok,#alertify-cancel,.jBox-Confirm-button')]
      .filter(b => hienRa(b)).map(b => ({ b, t: fold(b.value || b.textContent).replace(/[^A-Z ]/g, '').trim() })).filter(x => x.t);
    const nuts = nutHop.map(x => x.t);
    let text = norm(d.innerText);
    nutHop.forEach(x => { const t = norm(x.b.value || x.b.textContent); if (t && text.endsWith(t)) text = text.slice(0, -t.length).trim(); });
    text = text.slice(0, 200);
    const khong = nutHop.find(x => NUT_KHONG.test(x.t)), co = nutHop.find(x => NUT_CO.test(x.t));
    let loai, bam;
    if (nutHop.length === 1 && (khong || co)) { loai = 'tin'; bam = nutHop[0]; }
    else if (khong) { loai = 'hoi'; bam = khong; if (co && nenChonCo(text, buoc)) { loai = 'tin'; bam = co; } }
    else { loai = 'la'; const x = d.querySelector('.ui-dialog-titlebar-close,.jBox-closeButton,.close,[data-dismiss="modal"]'); bam = x && { b: x, t: 'X' }; }
    log('Hộp HIS (' + buoc + '):', text, '| nút:', nuts.join(' / '), '→', bam ? bam.t : 'không có nút để đóng');
    if (bam) bam.b.click();
    for (let k = 0; k < 12 && findDialog() === d; k++) await sleep(250);
    return { loai, text, conMo: findDialog() === d };
  }
  const chuBao = () => { for (const d of docs()) for (const x of d.querySelectorAll('.alertify-log,.toast-message,.jGrowl-notification,.ui-pnotify-text')) if (hienRa(x)) { const t = norm(x.textContent); if (t) return t.slice(0, 200); } return ''; };

  function isEnabled(el) {
    return !!el && !el.disabled && !el.hasAttribute('disabled') && !/\bdisabled\b/i.test(el.className || '') &&
      el.getAttribute('aria-disabled') !== 'true' && el.offsetParent !== null;
  }
  const badTN = tn => !tn || tn === '0' || tn === '-1';
  function isSaved(p) {
    const tn = val('hidTIEPNHANID');
    if (badTN(tn)) return false;
    if (p && p.baseTN != null && tn === p.baseTN) return false;
    if (!(val('hidKHAMBENHID') || isEnabled(byId('toolbarIdbtnInPhieuKham')))) return false;
    if (!p) return true;
    if (p.roiForm) return false;
    return !!p.luuLuc || fold(val('txtTENBENHNHAN')) === fold(p.formName || p.name);
  }
  function formEmpty() {
    const e = byId('txtTENBENHNHAN'), pk = byId('cboPHONGKHAMID');
    return !!(jq() && e && e.offsetParent !== null && !String(e.value || '').trim() && pk && pk.options.length > 0);
  }
  async function waitReady() {
    for (let k = 0; k < 180; k++) {
      const e = byId('txtTENBENHNHAN'), pk = byId('cboPHONGKHAMID');
      if (jq() && e && e.offsetParent !== null && pk && pk.options.length > 0) { await sleep(1500); return true; }
      await sleep(500);
    }
    return false;
  }
  async function setText(id, v, evs) {
    kt();
    const $ = jq(), e = $ && $('#' + id);
    if (!e || !e.length) return false;
    e.trigger('focus');
    e.val(v);
    (evs || ['change', 'focusout']).forEach(x => e.trigger(x));
    await sleep(350);
    return true;
  }
  async function setSel(id, v) {
    kt();
    const $ = jq(), e = $ && $('#' + id);
    if (!e || !e.length) return false;
    v = String(v);
    for (let k = 0; k < 20 && !e.find('option').filter((i, o) => o.value === v).length; k++) await sleep(250);
    if (!e.find('option').filter((i, o) => o.value === v).length) return false;
    if (String(e.val()) !== v) { e.val(v).trigger('change'); e.trigger('chosen:updated'); await sleep(600); }
    return true;
  }
  async function applyCoDinh(warn) {
    for (const [id, v, lb] of CHON_CO_DINH) {
      if (val(id) === String(v)) continue;
      if (!byId(id)) { warn && warn.push('Không thấy ô ' + lb + ' (#' + id + ') trên form'); continue; }
      if (!(await setSel(id, v)) && warn) warn.push('Không chọn được ' + lb + ' = ' + v + ' (#' + id + ') – chọn tay');
    }
  }

  let chanDen = 0, soTabChan = 0, blockEl = null;
  const dangChan = () => unlocked && S.blockTabs && Date.now() < chanDen;
  const ghiChan = (kieu, url) => {
    soTabChan++;
    log('Đã chặn ' + kieu + ':', url || '(trống)');
    if (blockEl) blockEl.textContent = '🚫 Đã chặn ' + soTabChan + ' tab sau khi Lưu (lần cuối ' + new Date().toLocaleTimeString('vi-VN') + ')';
  };
  const canChan = url => { const u = String(url == null ? '' : url); return !!u && CHAN_TAB_URL.some(re => re.test(u)); };
  function moChanTab(win) {
    try {
      if (!win || win.__tndsChan) return;
      const goc = win.open;
      win.open = function (url, ...rest) {
        if (dangChan() && canChan(url)) { ghiChan('window.open', url); return null; }
        return goc.apply(this, [url, ...rest]);
      };
      win.__tndsChan = true;
      const d = win.document;
      d.addEventListener('click', e => {
        const t = e.target && e.target.closest && e.target.closest('#toolbarIdbtnLuu');
        if (t && unlocked && S.blockTabs) chanDen = Date.now() + CHAN_TAB_GIAY * 1000;
        if (!dangChan()) return;
        const a = e.target && e.target.closest && e.target.closest('a[target]');
        if (a && !/^(_self|_parent|_top|)$/i.test(a.target) && canChan(a.href)) { e.preventDefault(); e.stopPropagation(); ghiChan('link', a.href); }
      }, true);
      d.addEventListener('submit', e => {
        const fm = e.target;
        if (dangChan() && fm && fm.target && !/^(_self|_parent|_top)$/i.test(fm.target) && canChan(fm.action)) { e.preventDefault(); ghiChan('form', fm.action); }
      }, true);
    } catch (e) { }
  }
  function ganIframe(fr) {
    if (!fr || fr.__tndsGan) return;
    fr.__tndsGan = true;
    const thu = () => { try { moChanTab(fr.contentWindow); } catch (e) {} };
    fr.addEventListener('load', thu);
    thu();
  }
  moChanTab(W);
  document.querySelectorAll('iframe').forEach(ganIframe);
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => {
    if (n.nodeType !== 1) return;
    if (n.tagName === 'IFRAME') ganIframe(n);
    else if (n.querySelectorAll) n.querySelectorAll('iframe').forEach(ganIframe);
  }))).observe(document.documentElement, { childList: true, subtree: true });
  function readKeep() {
    const t = id => { const e = byId(id); return e && e.selectedIndex >= 0 ? norm(e.options[e.selectedIndex].text) : ''; };
    return { dtbn: val('cboDTBNID'), dv: val('cboDICHVUID'), pk: val('cboPHONGKHAMID'),
             dtbnT: t('cboDTBNID'), dvT: t('cboDICHVUID'), pkT: t('cboPHONGKHAMID') };
  }
  const KEEP_F = [['cboDTBNID', 'dtbn', 'Đối tượng'], ['cboDICHVUID', 'dv', 'Yêu cầu khám'], ['cboPHONGKHAMID', 'pk', 'Phòng khám']];
  const selText = e => e && e.selectedIndex >= 0 && e.options[e.selectedIndex] ? norm(e.options[e.selectedIndex].text) : '';
  function keepOk(id, k) {
    const e = byId(id), v = S.keep[k], t = S.keep[k + 'T'];
    if (!v && !t) return true;
    if (!e) return false;
    return String(e.value) === String(v) || (!!t && fold(selText(e)) === fold(t));
  }
  async function waitListStable(id, maxMs) {
    let last = null, same = 0;
    for (let w = 0; w < (maxMs || 6000); w += 250) {
      const e = byId(id), sig = e ? e.options.length + '|' + [...e.options].map(o => o.value).join(',') : '';
      if (sig === last && e && e.options.length > 0) { if (++same >= 3) return true; } else same = 0;
      last = sig;
      await sleep(250);
    }
    return false;
  }
  async function setKeepOne(id, k) {
    const e0 = byId(id), v = String(S.keep[k] || ''), t = S.keep[k + 'T'];
    if (!e0 || (!v && !t)) return !!e0 || (!v && !t);
    await waitListStable(id); kt();
    const e = byId(id);
    const opts = [...e.options];
    const opt = opts.find(o => o.value === v) || (t ? opts.find(o => fold(o.text) === fold(t)) : null);
    if (!opt) return false;
    if (String(e.value) !== opt.value) {
      const $ = jq();
      $(e).val(opt.value).trigger('change');
      $(e).trigger('chosen:updated');
      await sleep(700);
    }
    return true;
  }
  async function applyKeep() {
    if (!S.useKeep || !S.keep) return '';
    const bad = [];
    for (const [id, k, lb] of KEEP_F) if (!(await setKeepOne(id, k))) bad.push(lb);
    return bad.length ? 'Không chọn lại được: ' + bad.join(', ') : '';
  }
  async function verifyKeep() {
    if (!S.useKeep || !S.keep) return '';
    let msg = '';
    for (let r = 0; r < 3; r++) {
      await sleep(r ? 1000 : 600);
      const sai = KEEP_F.filter(([id, k]) => !keepOk(id, k));
      if (!sai.length) return '';
      log('Chọn lại (lần ' + (r + 1) + '):', sai.map(x => x[2]).join(', '));
      msg = await applyKeep();
    }
    const sai = KEEP_F.filter(([id, k]) => !keepOk(id, k)).map(x => x[2]);
    return sai.length ? 'Không giữ được ' + sai.join(', ') + ' như lúc bắt đầu – chọn tay' + (msg ? ' (' + msg + ')' : '') : '';
  }

  const KEY_HOMNAY = 'tnds.homnay';
  function docHomNay() {
    try { const o = JSON.parse(GM_getValue(KEY_HOMNAY, '') || '{}'); if (o.d === today() && Array.isArray(o.ds)) return o; } catch (e) {}
    return { d: today(), ds: [] };
  }
  async function khoaNguoi(p) {
    if (p.khoa) return p.khoa;
    const raw = p.cccd ? 'C' + p.cccd : 'N' + khoaKhongCCCD(p);
    p.khoa = (await sha256('tnds|' + raw)).slice(0, 24);
    return p.khoa;
  }
  async function daTiepNhanHomNay(p) {
    const k = await khoaNguoi(p);
    return docHomNay().ds.find(x => x.k === k) || null;
  }
  async function ghiHomNay(p) {
    try {
      const k = await khoaNguoi(p), o = docHomNay();
      if (!o.ds.some(x => x.k === k)) o.ds.push({ k, mabn: p.mabn || '', t: p.time || '' });
      GM_setValue(KEY_HOMNAY, JSON.stringify(o));
    } catch (e) { log('Không ghi được DS hôm nay:', e); }
  }

  function docChoChiDinh() {
    try { const o = JSON.parse(localStorage.getItem(KEY_CHO_CHIDINH) || 'null'); if (o && o.ngay === today() && Array.isArray(o.ds)) return o; } catch (e) {}
    return { ver: 1, ngay: today(), capNhat: '', ds: [] };
  }
  function ghiChoChiDinh(p, khongLayForm) {
    try {
      if (!p.mabn) return;
      const o = docChoChiDinh(), g = khongLayForm ? '' : val('cboGIOITINHID');
      o.ds = o.ds.filter(x => x.mabn !== p.mabn);
      o.ds.push({
        mabn: p.mabn, ten: up(p.formName || p.name), ngaysinh: p.formNgs || p.dob || p.year || '',
        gt: g === '1' ? 'Nam' : g === '2' ? 'Nữ' : (p.gt === 1 ? 'Nam' : p.gt === 2 ? 'Nữ' : ''),
        donvi: tenBo(p.nlv || ''), tiepnhanid: p.tnid || '', khambenhid: p.kbid || '',
        gio: new Date().toISOString(), nguon: 'TiepNhanTheoDanhSach ' + VER,
      });
      o.capNhat = new Date().toISOString();
      localStorage.setItem(KEY_CHO_CHIDINH, JSON.stringify(o));
    } catch (e) { log('Không ghi được DS cho Chỉ Định KSK:', e); }
  }
  try {
    const o = JSON.parse(localStorage.getItem(KEY_CHO_CHIDINH) || 'null');
    if (o && o.ngay !== today()) localStorage.removeItem(KEY_CHO_CHIDINH);
  } catch (e) {}

  let ajax0 = 0;
  const soAjax = () => { const $ = jq(); return $ && typeof $.active === 'number' ? $.active : 0; };
  const dangTai = () => soAjax() > ajax0 || docs().some(d => [...d.querySelectorAll(LOADING_SEL)].some(x => {
    try { if (x.offsetParent !== null) return true; const cs = getComputedStyle(x); return cs.position === 'fixed' && cs.display !== 'none' && cs.visibility !== 'hidden'; }
    catch (e) { return false; }
  }));
  const SIG_IDS = ['txtMABENHNHAN', 'txtTENBENHNHAN', 'txtNGAYSINH', 'txtNAMSINH', 'cboGIOITINHID', 'txtDIACHI', 'hidTIEPNHANID'];
  const formSig = () => SIG_IDS.map(val).join('|');
  async function nhapCCCDvaTra(cccd) {
    const $ = jq(), e = $ && $('#txtSOCMTND');
    if (!e || !e.length) return { ok: false, msg: 'Không thấy ô CCCD (#txtSOCMTND) – chưa điền CCCD' };
    const sig0 = formSig();
    ajax0 = soAjax();
    e.trigger('focus'); e.val(cccd);
    TRA_CCCD.suKien.forEach(x => e.trigger(x));
    if (TRA_CCCD.enter) ['keydown', 'keypress', 'keyup'].forEach(t => e.trigger($.Event(t, { which: 13, keyCode: 13, key: 'Enter' })));
    const t0 = Date.now();
    let last = null, same = 0;
    while (Date.now() - t0 < TRA_CCCD.toiDaMs) {
      await sleep(250); kt();
      if (hopNative.length) return { ok: true, dialog: hopNative[0].text };
      if (dialogOpen()) return { ok: true, dialog: dialogText() };
      if (dangTai()) { last = null; same = 0; continue; }
      const sg = formSig();
      if (sg === last) same++; else { last = sg; same = 0; }
      if (sg !== sig0 && same >= 3) return { ok: true, doi: true };
      if (sg === sig0 && same >= 3 && Date.now() - t0 >= TRA_CCCD.toiThieuMs) return { ok: true, doi: false };
    }
    return { ok: true, doi: formSig() !== sig0, hetGio: true };
  }
  const namCua = t => { const m = String(t || '').match(/(\d{4})\s*$/); return m ? m[1] : ''; };
  function docBNcu() {
    return { mabn: val('txtMABENHNHAN'), ten: val('txtTENBENHNHAN'), ngs: val('txtNGAYSINH') || val('txtNAMSINH'), gt: val('cboGIOITINHID') };
  }
  function soVoiDS(cu, p) {
    const khac = [];
    if (cu.ten && fold(cu.ten) !== fold(p.name)) khac.push('Họ tên HIS "' + up(cu.ten) + '" / DS "' + up(p.name) + '"');
    const ds = p.dob || p.year;
    if (cu.ngs && ds) {
      const bang = p.dob && /^\d{2}\/\d{2}\/\d{4}$/.test(cu.ngs) ? cu.ngs === p.dob : namCua(cu.ngs) === namCua(ds);
      if (!bang) khac.push('Ngày sinh HIS ' + cu.ngs + ' / DS ' + ds);
    }
    if (/^[12]$/.test(cu.gt) && p.gt && +cu.gt !== p.gt) khac.push('Giới tính HIS ' + (cu.gt === '1' ? 'Nam' : 'Nữ') + ' / DS ' + (p.gt === 1 ? 'Nam' : 'Nữ'));
    return khac;
  }

  const ngayChuan = t => { const s = splitDate(norm(t)); return s ? pad2(s.a) + '/' + pad2(s.b) + '/' + s.y : norm(t); };
  function soTruocLuu(p) {
    const m = p.mong, sai = [];
    if (!m) return sai;
    if (fold(val('txtTENBENHNHAN')) !== fold(m.ten)) sai.push('Họ tên trên form "' + up(val('txtTENBENHNHAN')) + '" / cần "' + up(m.ten) + '"');
    const ns = val('txtNGAYSINH'), nam = val('txtNAMSINH');
    if (m.ngs) {
      const dung = m.ngs.length > 4 && ns ? ngayChuan(ns) === ngayChuan(m.ngs) : namCua(ns || nam) === namCua(m.ngs);
      if (!dung) sai.push('Ngày sinh trên form ' + (ns || nam || '(trống)') + ' / cần ' + m.ngs);
    }
    if (m.gt && val('cboGIOITINHID') !== String(m.gt)) sai.push('Giới tính trên form khác danh sách');
    if (p.cccd && val('txtSOCMTND').replace(/\D/g, '') !== p.cccd) sai.push('CCCD trên form khác danh sách');
    return sai;
  }
  async function choDungYen(maxMs) {
    let last = null, same = 0;
    for (const t0 = Date.now(); Date.now() - t0 < maxMs;) {
      kt();
      const sg = dangTai() ? null : formSig();
      if (sg !== null && sg === last) { if (++same >= 2) return; } else same = 0;
      last = sg; await sleep(250);
    }
  }

  const laQR = t => { const a = String(t || '').trim().split('|'); return a.length >= 6 && /^\d{12}$/.test(a[0]) && /^\d{8}$/.test(a[3]); };
  function tachDiaChi(t) {
    const parts = norm(t).split(',').map(norm).filter(Boolean);
    if (parts.length < 2) return { tinh: '', xa: '', dc: norm(t) };
    const tinh = parts[parts.length - 1];
    let xi = -1;
    for (let i = parts.length - 2; i >= 0; i--) if (/^(XA|PHUONG|THI TRAN|DAC KHU)\b/.test(fold(parts[i]))) { xi = i; break; }
    return xi < 0 ? { tinh, xa: '', dc: parts.slice(0, -1).join(', ') } : { tinh, xa: parts[xi], dc: parts.slice(0, xi).join(', ') };
  }
  function parseQR(raw) {
    const t = String(raw || '').replace(/[\r\n\t]+/g, '').trim();
    if (!laQR(t)) return null;
    const a = t.split('|').map(x => x.trim());
    const d8 = x => { const m = String(x || '').match(/^(\d{2})(\d{2})(\d{4})$/); return m && validDMY(+m[1], +m[2], +m[3]) ? m[1] + '/' + m[2] + '/' + m[3] : ''; };
    const warn = [];
    const name = norm(a[2]);
    if (!name || /[?\uFFFD]/.test(name) || !LETTER.test(name)) warn.push('Họ tên trên QR có ký tự lạ ("' + name + '") – máy quét có thể chưa bật chế độ có dấu (Unicode); sửa tay');
    const dob = d8(a[3]); if (!dob) warn.push('Ngày sinh trên QR không đọc được: ' + a[3]);
    const gt = parseGender(a[4], warn);
    const dc = tachDiaChi(a[5] || '');
    if (a[5] && !dc.xa) warn.push('Không tách được Xã / Phường từ địa chỉ QR "' + norm(a[5]) + '" – chọn tay');
    return { cccd: a[0], cmnd: /^\d{9}$/.test(a[1] || '') ? a[1] : '', name, dob, year: dob ? dob.slice(-4) : '', gt,
             ngaycap: d8(a[6]), tinh: dc.tinh, xa: dc.xa, dc: dc.dc, warn };
  }
  function nguoiTuQR(q) {
    return { n: 'QR', name: q.name, dob: q.dob, year: q.year, gt: q.gt, nn: '', nlv: '', dt: '', qg: '', cccd: q.cccd,
             ngaycap: q.ngaycap, noicap: '', tinh: q.tinh, xa: q.xa, dc: q.dc, sdt: '', pre: q.warn.slice(),
             st: '', mabn: '', note: '', tries: 0, baseTN: null, nguon: 'QR' };
  }
  function xuLyQR(raw) {
    if (!unlocked) return;
    const q = parseQR(raw);
    if (!q) return ui('⚠ Không đọc được mã QR thẻ CCCD (cần dạng Số CCCD|CMND|Họ tên|Ngày sinh|Giới tính|Địa chỉ|Ngày cấp).');
    if (busy) return ui('Đang điền người khác – chờ xong rồi quét lại ' + up(q.name) + '.');
    let i = S.list.findIndex(p => p.cccd && (p.cccd === q.cccd || (q.cmnd && p.cccd === q.cmnd)));
    const cur = S.list[S.i];
    if (cur && cur.st === 'filled') kiemLuu(true);
    if (cur && cur.st === 'filled' && cur.luuLuc) return ui('Đang chờ HIS lưu ' + up(cur.name) + ' – có kết quả rồi quét lại ' + up(q.name) + '.');
    if (cur && cur.st === 'filled' && i !== S.i && !confirm(up(cur.name) + ' đang điền trên form, CHƯA lưu.\nBỏ form này để điền người vừa quét: ' + up(q.name) + '?\n(' + up(cur.name) + ' sẽ được làm lại sau.)')) return;
    if (cur && cur.st === 'filled' && i !== S.i) cur.st = '';
    let msg;
    if (i >= 0) {
      const p = S.list[i];
      if (p.st === 'ok') return ui('✔ ' + up(p.name) + ' (CCCD ' + q.cccd + ') đã lưu' + (p.mabn ? ' – Mã BN ' + p.mabn : '') + ' – không điền lại.');
      const khac = [];
      if (q.name && !q.warn.some(w => /^Họ tên trên QR/.test(w)) && fold(q.name) !== fold(p.name)) khac.push('Họ tên QR "' + up(q.name) + '" / DS "' + up(p.name) + '"');
      if (q.dob && (p.dob || p.year) && (p.dob ? q.dob !== p.dob : q.year !== p.year)) khac.push('Ngày sinh QR ' + q.dob + ' / DS ' + (p.dob || p.year));
      if (q.gt && p.gt && q.gt !== p.gt) khac.push('Giới tính QR ' + (q.gt === 1 ? 'Nam' : 'Nữ') + ' / DS ' + (p.gt === 1 ? 'Nam' : 'Nữ'));
      p.pre = (p.pre || []).filter(w => !/^QR CCCD khác danh sách/.test(w));
      if (khac.length) p.pre.push('QR CCCD khác danh sách: ' + khac.join('; '));
      if (p.cccd !== q.cccd) { p.pre.push('DS ghi CMND ' + p.cccd + ' – đã đổi sang CCCD ' + q.cccd + ' theo thẻ'); p.cccd = q.cccd; p.khoa = ''; }
      ['ngaycap', 'tinh', 'xa', 'dc'].forEach(k => { if (!p[k] && q[k]) p[k] = q[k]; });
      if (p.st === 'unk') return ui('❓ ' + up(p.name) + ' đã bấm Lưu nhưng chưa rõ kết quả – kiểm tra trên HIS rồi xử lý ở 🕘 Lịch sử.');
      if (p.st === 'skip' || p.st === 'err') { p.st = ''; p.note = ''; p.lydo = ''; }
      if (p.st === 'filled' && i === S.i) {
        save();
        return ui('📷 ' + up(p.name) + ' đang ở trên form – kiểm tra rồi bấm Lưu.' + (khac.length ? '\n⚠ QR CCCD khác danh sách: ' + khac.join('; ') : ''));
      }
      if (p.st === 'filled') p.st = '';
      msg = 'có trong DS (dòng ' + p.n + ')';
    } else {
      S.list.push(nguoiTuQR(q)); i = S.list.length - 1;
      msg = 'không có trong DS – đã thêm vào cuối DS';
      if (!S.keep) S.keep = readKeep();
    }
    S.i = i; S.on = true; S.paused = ''; save(); render();
    ui('📷 ' + up(q.name) + ': ' + msg + ' – đang mở form…');
    fillCurrent();
  }
  let qrTimer = 0;
  function batQR(el, enter) {
    if (!unlocked || !el || el.closest('#tndsBar,#tndsModal,#tndsLock')) return false;
    if (!/^(INPUT|TEXTAREA)$/.test(el.tagName) || !laQR(el.value)) return false;
    const v = el.value;
    clearTimeout(qrTimer);
    const xl = () => { if (el.value !== v) return; el.value = ''; xuLyQR(v); };
    if (enter) xl(); else qrTimer = setTimeout(xl, 400);
    return true;
  }
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && batQR(e.target, true)) { e.preventDefault(); e.stopPropagation(); } }, true);
  document.addEventListener('input', e => { const t = e.target; if (t && /\|\d{8}$/.test(String(t.value || '').trim())) batQR(t, false); }, true);
  function openQRModal() {
    const inp = h('input', { type: 'text', placeholder: 'Quét QR trên thẻ CCCD…', autocomplete: 'off',
      style: 'width:100%;box-sizing:border-box;padding:6px 8px;font-size:14px;border:1px solid #888;border-radius:4px;margin:4px 0' });
    const xl = () => { const v = inp.value; if (!laQR(v)) return; closeModal(); xuLyQR(v); };
    let tm = 0;
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); if (laQR(inp.value)) xl(); else inp.select(); } });
    inp.addEventListener('input', () => { clearTimeout(tm); if (/\|\d{8}$/.test(inp.value.trim())) tm = setTimeout(xl, 400); });
    const m = modal(
      h('h3', { style: 'margin:0 0 6px;font-size:15px' }, '📷 Quét QR thẻ CCCD'),
      h('div', { style: 'font-size:12px;color:#555' }, 'Đưa thẻ vào máy quét. Người có trong danh sách (cùng CCCD) thì nhảy tới người đó; không có thì thêm vào cuối danh sách rồi điền.'),
      inp,
      h('div', { style: 'text-align:right;margin-top:6px' }, h('button', { onclick: closeModal }, 'Đóng')));
    m.querySelector('.box').classList.add('sm');
    setTimeout(() => inp.focus(), 50);
  }

  function danhDauBoQua(p, lydo) {
    p.st = 'skip'; p.lydo = lydo;
    p.note = (p.note ? p.note + '; ' : '') + 'Bỏ qua: ' + lydo;
    log('Bỏ qua', p.name, '–', lydo);
    ghiLichSu(p, 'skip', { lydo });
  }
  function sangNguoiSau(msg) {
    save();
    if (S.on) { ui(msg); return goNext(); }
    S.i = nextIndex(S.i + 1); save();
    if (S.i >= S.list.length) return finish();
    ui(msg + '\nBấm ✍ Điền hoặc ▶ Chạy để tiếp.');
  }

  let busy = false;
  const DUNG = { dung: true };
  const kt = () => { if (busy && !(unlocked && S.on)) throw DUNG; };
  async function fillCurrent(force, formMoi) {
    if (busy || !unlocked) return;
    const p = S.list[S.i];
    if (!p) return finish();
    if (p.st === 'ok' && !force)
      return ui('✔ ' + up(p.name) + ' đã lưu' + (p.mabn ? ' (' + p.mabn + ')' : '') + ' – không điền lại. Thật sự muốn điền lại thì bấm ✍ Điền và xác nhận.');
    if (p.daXoa) return ui('Thông tin của ' + up(p.name) + ' đã xoá sau khi Copy kết quả – nạp lại danh sách để điền người này.');
    if (!formMoi && !p.traXong && val('txtTENBENHNHAN')) { p.st = ''; save(); ui('Form đang có dữ liệu – mở form mới rồi điền ' + up(p.name) + '…'); return clickNew(force); }
    busy = true; hopNative = []; buocHienTai = 'Điền';
    let kq = null;
    try { kq = await fillBody(p, force); }
    catch (e) {
      if (e === DUNG) {
        p.st = ''; p.traXong = false; if (coKhoa) save();
        if (unlocked) ui('⏹ Đã dừng – ' + up(p.name) + ' đang điền dở, CHƯA Lưu. Bấm ▶ Chạy để làm lại người này.');
        return;
      }
      log('Lỗi khi điền', p.name, e);
      kq = { loi: 'Lỗi script: ' + (e && e.message || e), buoc: 'Điền' };
    } finally { busy = false; }
    if (!kq) return;
    if (kq.boQua) { danhDauBoQua(p, kq.boQua); return sangNguoiSau('⏭ ' + up(p.name) + ': ' + kq.boQua + ' – bỏ qua.'); }
    if (kq.loi) {
      p.traXong = false;
      if (tuChay()) return ketCa(p, 'err', kq);
      ghiLichSu(p, 'err', { lydo: kq.loi, buoc: kq.buoc, his: kq.his });
      p.st = ''; p.note = kq.loi; S.on = false; S.paused = kq.loi; save();
      return ui('⛔ ' + up(p.name) + ' – ' + kq.loi + '\nChưa Lưu. Tự xử lý trên HIS rồi bấm ✔ Đã lưu, hoặc bấm ⏭ Bỏ qua.');
    }
    if (kq.luu) bamLuu(p);
  }
  async function fillBody(p, force) {
    if (!force) {
      const da = await daTiepNhanHomNay(p);
      if (da) return { boQua: 'Đã tiếp nhận hôm nay' + (da.t ? ' lúc ' + da.t : '') + (da.mabn ? ' (Mã BN ' + da.mabn + ')' : '') };
    }
    ui('Đang điền: ' + p.name + ' …');
    const pre = p.pre || [], laNang = w => /^Họ tên trên QR/.test(w) || (/^QR CCCD khác danh sách/.test(w) && /Họ tên QR/.test(w));
    const warn = pre.filter(w => !laNang(w)), nang = pre.filter(laNang), info = [];
    const tn0 = val('hidTIEPNHANID');
    p.luuLuc = 0; p.roiForm = false; p.mong = null; p.choMa = 0;
    await applyKeep();
    await applyCoDinh();
    let cu = null;
    if (p.cccd) {
      if (p.traXong && val('txtSOCMTND').replace(/\D/g, '') === p.cccd) {
        const c = docBNcu(); if (c.mabn || c.ten) cu = c;
      } else {
        ui('Đang nhập CCCD ' + p.cccd + ' – chờ HIS tra bệnh nhân cũ…');
        const ma0 = val('txtMABENHNHAN');
        const r = await nhapCCCDvaTra(p.cccd);
        let doi = r.doi;
        if (!r.ok) warn.push(r.msg);
        else if (r.dialog && tuChay()) {
          const q = await xuLyHop('Tra CCCD');
          if (q && (q.loai !== 'tin' || q.conMo)) return { loi: 'HIS ' + (q.loai === 'hoi' ? 'hỏi' : 'mở cửa sổ') + ' sau khi nhập CCCD', buoc: 'Tra CCCD', his: q.text, conMo: q.conMo };
          if (q && MAT_DANG_NHAP.test(fold(q.text))) return { loi: 'HIS mất đăng nhập', buoc: 'Tra CCCD', his: q.text };
          if (q) warn.push('HIS báo sau khi nhập CCCD: ' + q.text);
          await choDungYen(TRA_CCCD.toiDaMs);
          doi = val('txtMABENHNHAN') !== ma0 || !!val('txtTENBENHNHAN');
        } else if (r.dialog) {
          p.traXong = true;
          S.paused = 'HIS báo sau khi nhập CCCD: ' + r.dialog; save();
          ui('⏸ ' + S.paused + '\nXử lý / chọn BN trên HIS xong thì bấm ✍ Điền để điền tiếp ' + up(p.name) + '.');
          return null;
        } else if (r.hetGio) warn.push('HIS tra CCCD quá ' + Math.round(TRA_CCCD.toiDaMs / 1000) + ' giây – kiểm tra thông tin BN trên form');
        const c = docBNcu();
        if (doi && (c.mabn || c.ten)) cu = c;
      }
      p.traXong = true;
    } else warn.push('Thiếu CCCD');
    const maSauTra = val('txtMABENHNHAN');
    if (cu) {
      if (cu.mabn) { p.mabncu = cu.mabn; info.push('BN cũ – dùng Mã BN ' + cu.mabn); }
      const khac = soVoiDS(cu, p);
      const tenKhac = cu.ten && fold(cu.ten) !== fold(p.name);
      if (tenKhac) return { loi: 'CCCD ra bệnh nhân khác: ' + khac.join('; '), buoc: 'Tra CCCD' };
      if (khac.length) warn.push('BN cũ trên HIS khác danh sách: ' + khac.join('; ') + (KHI_CO_BN_CU === 'giu_ten' ? ' – đang giữ thông tin của HIS' : ' – đã ghi đè theo DS'));
      else if (cu.ten && up(cu.ten) !== up(p.name)) warn.push('Họ tên khác dấu: HIS "' + up(cu.ten) + '" / DS "' + up(p.name) + '"');
      const tn = val('hidTIEPNHANID');
      if (!badTN(tn) && tn !== tn0) {
        if (BO_QUA_KHI_HIS_CO_MA_TN) return { boQua: 'Sau khi tra CCCD, HIS đã có sẵn mã tiếp nhận ' + tn };
        return { loi: 'Bệnh nhân đã có tiếp nhận trên HIS (mã ' + tn + ')', buoc: 'Tra CCCD' };
      }
    }
    const giuHIS = !!cu && KHI_CO_BN_CU === 'giu_ten';
    if (!(giuHIS && cu.ten)) await setText('txtTENBENHNHAN', up(p.name));
    if (!(giuHIS && cu.ngs)) {
      if (p.dob) await setText('txtNGAYSINH', p.dob, ['change', 'blur', 'focusout']);
      else if (p.year) await setText('txtNAMSINH', p.year, ['change']);
      else nang.push('Thiếu ngày / năm sinh');
    }
    if (!(giuHIS && /^[12]$/.test(cu.gt))) {
      if (p.gt) {
        if (!(await setSel('cboGIOITINHID', p.gt))) nang.push('Không chọn được giới tính ' + (p.gt === 1 ? 'Nam' : 'Nữ'));
      } else {
        const g = byId('cboGIOITINHID');
        const v = g && ['-1', '0', ''].find(x => [...g.options].some(o => o.value === x));
        if (v != null) await setSel('cboGIOITINHID', v);
        nang.push('Thiếu giới tính');
      }
    }
    if (tuChay() && nang.length) return { loi: nang.join('; '), buoc: 'Kiểm tra thông tin' };
    p.mong = { ten: giuHIS && cu.ten ? cu.ten : p.name, ngs: giuHIS && cu.ngs ? cu.ngs : (p.dob || p.year), gt: giuHIS && /^[12]$/.test(cu.gt) ? +cu.gt : p.gt };
    await setExtra('nn', p.nn, warn);
    await setExtra('nlv', p.nlv, warn);
    await setExtra('dt', p.dt, warn);
    await setExtra('qg', p.qg, warn);
    const xaSig0 = p.xa ? optSig(resolveField('xa').el) : '';
    const tinhDoi = await setExtra('tinh', p.tinh, warn);
    if (p.tinh) await sleep(800);
    if (tinhDoi && p.xa && xaSig0) { ui('Đang chờ danh sách Xã của ' + p.tinh + ' …'); await waitOptsReload('xa', xaSig0); }
    await setExtra('xa', p.xa, warn);
    if (p.dc) await setText('txtDIACHI', p.dc);
    if (p.sdt) await setText('txtDIENTHOAINGUOITHAN', p.sdt);
    await setExtra('ngaycap', p.ngaycap, warn);
    await setExtra('noicap', p.noicap, warn);
    const kw = await verifyKeep(); if (kw) nang.push(kw);
    await applyCoDinh(warn);
    await choDungYen(4000);
    if (p.cccd && val('txtMABENHNHAN') !== maSauTra && !p.dienLai) {
      p.dienLai = true; log('HIS trả BN cũ về chậm – điền lại', p.name);
      return fillBody(p, true);
    }
    p.dienLai = false;
    soTruocLuu(p).forEach(x => nang.push(x));
    if (p.dc && fold(val('txtDIACHI')) !== fold(p.dc)) warn.push('Địa chỉ trên form khác danh sách');
    p.formName = val('txtTENBENHNHAN');
    p.baseTN = val('hidTIEPNHANID');
    p.xem = nang.concat(warn);
    p.note = p.xem.concat(info).join('; '); p.traXong = false;
    kt();
    if (tuChay()) {
      const q = await xuLyHop('Điền');
      if (q && (q.loai !== 'tin' || q.conMo)) nang.push('HIS ' + (q.loai === 'hoi' ? 'hỏi' : 'mở cửa sổ') + ' khi điền');
      else if (q) { p.xem.push('HIS báo khi điền: ' + q.text); p.note = p.xem.concat(info).join('; '); }
      if (nang.length) return { loi: nang.join('; '), buoc: 'Kiểm tra trước khi Lưu', his: q ? q.text : '', conMo: q && q.conMo };
      p.st = 'filled'; p.tries = (p.tries || 0) + 1; save();
      ui((info.length ? 'ℹ ' + info.join('; ') + '\n' : '') + 'Đã điền ' + p.name + ' – tự bấm Lưu…');
      await sleep(600); kt();
      const sai = soTruocLuu(p);
      if (sai.length) return { loi: sai.join('; '), buoc: 'Kiểm tra trước khi Lưu' };
      return { luu: true };
    }
    p.st = 'filled'; p.tries = (p.tries || 0) + 1; save();
    if (dialogOpen()) {
      S.paused = 'HIS báo: ' + dialogText();
      save();
      ui('⚠ ' + S.paused + ' – xử lý xong thì bấm Lưu như thường.');
      return null;
    }
    ui((p.xem.length ? '⚠ ' + p.xem.join('; ') + '\n' : '') + (info.length ? 'ℹ ' + info.join('; ') + '\n' : '') + '✍ Đã điền ' + p.name + ' – kiểm tra rồi bấm Lưu.');
    return null;
  }

  function bamLuu(p) {
    const b = byId('toolbarIdbtnLuu');
    if (!isEnabled(b)) return ketCa(p, 'err', { loi: 'Không bấm được nút Lưu của HIS', buoc: 'Lưu' });
    hopNative = []; buocHienTai = 'Lưu';
    p.luuLuc = Date.now(); save();
    b.click();
    choKetQua(p);
  }
  async function choKetQua(p) {
    let bao = '', mat = false;
    for (let k = 0; k < 40; k++) {
      await sleep(500);
      if (!unlocked || p.st !== 'filled' || S.list[S.i] !== p) return;
      if (kiemLuu()) return;
      const q = await xuLyHop('Lưu');
      if (!q) { bao = bao || chuBao(); continue; }
      bao = q.text || bao;
      if (MAT_DANG_NHAP.test(fold(bao))) { mat = true; break; }
      if (q.loai === 'tin' && /THANH CONG/.test(fold(q.text)) && !/KHONG THANH CONG/.test(fold(q.text))) continue;
      for (let j = 0; j < 8; j++) { await sleep(500); if (p.st !== 'filled' || kiemLuu(true)) return; if (j > 3 && dialogOpen()) break; }
      if (dialogOpen() && !q.conMo) continue;
      const ro = !KHONG_RO.test(fold(q.text)) || /KHONG THANH CONG/.test(fold(q.text));
      return ketCa(p, ro ? 'err' : 'unk', { loi: ro ? (q.loai === 'hoi' ? 'HIS hỏi khi Lưu, script chọn Không' : 'HIS không cho Lưu') : 'Đã bấm Lưu, chưa rõ HIS đã lưu chưa', buoc: 'Lưu', his: q.text, conMo: q.conMo });
    }
    if (p.st !== 'filled' || kiemLuu(true)) return;
    ketCa(p, 'unk', { loi: mat ? 'HIS mất đăng nhập khi đang Lưu' : 'Đã bấm Lưu, không thấy kết quả', buoc: 'Lưu', his: bao, mat });
  }
  function ketCa(p, st, kq) {
    const mat = kq.mat || MAT_DANG_NHAP.test(fold(kq.his || '')) || /^HIS mất đăng nhập/.test(kq.loi);
    if (mat && st === 'err') { p.st = ''; }
    else {
      p.st = st; p.note = kq.loi + (kq.his ? '; HIS: ' + kq.his : ''); p.buoc = kq.buoc || ''; p.traXong = false; p.dienLai = false;
      ghiLichSu(p, st, { lydo: kq.loi, buoc: kq.buoc, his: kq.his });
      S.loiLien = (S.loiLien || 0) + 1;
    }
    const ten = (st === 'unk' ? '❓ ' : '✖ ') + up(p.name) + ': ' + kq.loi + (kq.his ? ' – HIS: ' + kq.his : '');
    log(ten);
    save();
    if (!S.on) return ui(ten);
    if (mat) return dungHan('HIS mất đăng nhập. Đăng nhập lại, mở trang Tiếp nhận rồi bấm ▶ Chạy.');
    if (kq.conMo) return dungHan('Cửa sổ của HIS không tự đóng được. Đóng tay rồi bấm ▶ Chạy.', ten);
    if (S.loiLien >= DUNG_SAU_LOI_LIEN) return dungHan(S.loiLien + ' ca lỗi liền nhau. Xem 🕘 Lịch sử, xử lý rồi bấm ▶ Chạy.', ten);
    sangNguoiSau(ten);
  }
  function dungHan(lydo, them) {
    S.on = false; S.loiLien = 0; S.taiLai = 0; S.paused = lydo;
    if (S.list[S.i] && daXong(S.list[S.i])) S.i = nextIndex(S.i + 1);
    save();
    ui('⏸ ĐÃ DỪNG: ' + lydo + (them ? '\n' + them : ''));
    showHistory('loi');
  }
  function kiemLuu(ngay) {
    const p = S.list[S.i];
    if (!p || p.st !== 'filled' || !isSaved(p)) return false;
    if (!ngay && !val('txtMABENHNHAN') && (p.choMa = (p.choMa || 0) + 1) <= 6) return false;
    const key = S.i + '|' + val('hidTIEPNHANID');
    if (key === lastSavedKey) return false;
    lastSavedKey = key;
    markSaved(p, false);
    return true;
  }
  document.addEventListener('click', e => {
    const t = e.target && e.target.closest && e.target.closest('#toolbarIdbtnLuu,#toolbarIdbtnTiepTheo');
    const p = unlocked && S.list[S.i];
    if (!t || !p || p.st !== 'filled') return;
    if (t.id === 'toolbarIdbtnLuu') { p.luuLuc = Date.now(); save(); return; }
    if (kiemLuu(true)) return;
    if (p.luuLuc) {
      p.st = 'unk'; p.note = 'Đã bấm Lưu rồi Nhập mới, chưa thấy mã tiếp nhận'; ghiLichSu(p, 'unk', { lydo: p.note, buoc: 'Lưu' });
      S.i = nextIndex(S.i + 1); save();
      ui('❓ ' + up(p.name) + ': chưa rõ HIS đã lưu chưa – kiểm tra trên HIS, xử lý ở 🕘 Lịch sử.');
      return;
    }
    p.roiForm = true; save();
    ui('⚠ ' + up(p.name) + ' chưa thấy Lưu mà đã Nhập mới. Bấm ✍ Điền để điền lại, ✔ Đã lưu nếu đã lưu, hoặc ⏭ Bỏ qua.');
  }, true);

  function nextIndex(from) {
    for (let k = from; k < S.list.length; k++) if (!daXong(S.list[k])) return k;
    for (let k = 0; k < Math.min(from, S.list.length); k++) if (!S.list[k].st) return k;
    return S.list.length;
  }
  function goNext() {
    S.i = nextIndex(S.i + 1); S.paused = ''; save();
    if (S.i >= S.list.length) return finish();
    if (val('txtTENBENHNHAN')) { ui('Đang mở form mới…'); clickNew(); }
    else fillCurrent();
  }
  function tiepTuc() {
    let p = S.list[S.i];
    if (p && p.st === 'filled') {
      if (kiemLuu(true)) { if (S.on && !S.autoSave) return; p = S.list[S.i]; if (!p || S.autoSave) return; }
      else if (p.luuLuc) {
        p.st = 'unk'; p.note = 'Đã bấm Lưu, chưa thấy mã tiếp nhận'; ghiLichSu(p, 'unk', { lydo: p.note, buoc: 'Lưu' });
      } else if (!S.autoSave && val('txtTENBENHNHAN')) return ui('✍ ' + up(p.name) + ' đang ở trên form – kiểm tra rồi bấm Lưu.');
      else p.st = '';
    }
    if (!p || daXong(p)) { S.i = nextIndex(S.i); p = S.list[S.i]; }
    save();
    if (!p) return finish();
    fillCurrent();
  }
  function clickNew(force) {
    if (!S.on) return;
    const b = byId('toolbarIdbtnTiepTheo');
    if (!b) { location.reload(); return; }
    hopNative = []; buocHienTai = 'Nhập mới';
    b.click();
    (async () => {
      let ok = 0;
      for (let k = 0; k < 40; k++) {
        await sleep(500);
        const p = S.list[S.i];
        if (!unlocked || !S.on || !p || busy || p.st === 'filled' || (daXong(p) && !force)) return;
        if (tuChay()) {
          const q = await xuLyHop('Nhập mới');
          if (q && MAT_DANG_NHAP.test(fold(q.text))) return dungHan('HIS mất đăng nhập. Đăng nhập lại, mở trang Tiếp nhận rồi bấm ▶ Chạy.');
        }
        if (formEmpty() && !dialogOpen()) { if (++ok >= 3) return fillCurrent(force, true); } else ok = 0;
      }
      if (tuChay()) {
        if (!S.taiLai) { S.taiLai = 1; save(); log('Không mở được form mới – tải lại trang'); location.reload(); return; }
        return dungHan('Không mở được form mới của HIS. Kiểm tra trang HIS rồi bấm ▶ Chạy.');
      }
      ui('⏸ Chưa thấy form mới sau 20 giây – kiểm tra trang HIS rồi bấm ✍ Điền.');
    })();
  }
  function finish() {
    S.on = false; S.loiLien = 0; S.taiLai = 0; save();
    const dem = f => S.list.filter(f).length;
    const ok = dem(p => p.st === 'ok'), xem = dem(p => p.st === 'ok' && p.xem && p.xem.length), loi = dem(p => p.st === 'err'), unk = dem(p => p.st === 'unk'), bq = dem(p => p.st === 'skip');
    ui('🏁 Xong danh sách: ' + ok + '/' + S.list.length + ' đã lưu' + (xem ? ' (' + xem + ' cần xem lại)' : '') + (loi ? ' · ' + loi + ' lỗi' : '') + (unk ? ' · ' + unk + ' chưa rõ' : '') + (bq ? ' · ' + bq + ' bỏ qua' : '') +
      '.\nCopy kết quả xong nhớ bấm 🗑 Xoá DS.');
    if (!S.list.length) return;
    if (loi || unk || xem) showHistory('loi'); else showReport();
  }

  const KEY_LS = 'tnds.lichsu';
  const cheSo = t => String(t || '').replace(/\d[\d.\s'-]{7,}\d/g, x => { const d = x.replace(/\D/g, ''); return d.length >= 9 ? '…' + d.slice(-4) : x; });
  function docLichSu() {
    let a = [];
    try { a = JSON.parse(GM_getValue(KEY_LS, '') || '[]'); } catch (e) {}
    const han = Date.now() - GIU_LICH_SU_NGAY * 86400000;
    return Array.isArray(a) ? a.filter(x => x && x.t > han) : [];
  }
  function ghiLichSu(p, st, o) {
    try {
      const a = docLichSu(); o = o || {};
      if (!p.lsId) p.lsId = Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
      a.forEach(x => { if (x.id === p.lsId) x.cu = 1; });
      a.push({ id: p.lsId, t: Date.now(), ten: up(p.formName && st === 'ok' ? p.formName : p.name), ns: p.dob || p.year || '', c4: p.cccd ? p.cccd.slice(-4) : '', st,
               mabn: p.mabn || '', buoc: o.buoc || '', lydo: cheSo(o.lydo).slice(0, 400), his: cheSo(o.his).slice(0, 250), nlv: tenBo(p.nlv || '') });
      GM_setValue(KEY_LS, JSON.stringify(a.slice(-3000)));
    } catch (e) { log('Không ghi được lịch sử:', e); }
  }
  const TEN_ST = { ok: '✔ Đã lưu', xem: '⚠ Đã lưu, xem lại', err: '✖ Lỗi, chưa lưu', unk: '❓ Chưa rõ', skip: '⏭ Bỏ qua' };
  function chayLaiLoi() {
    const ds = S.list.filter(p => p.st === 'err' && !p.daXoa);
    if (!ds.length) return;
    if (busy || S.on) return ui('Đang chạy – chờ xong hoặc bấm ⏹ Dừng rồi chạy lại ca lỗi.');
    ds.forEach(p => { p.st = ''; p.note = ''; p.tries = 0; });
    S.i = nextIndex(0); S.on = true; S.loiLien = 0; S.taiLai = 0; S.paused = '';
    if (!S.keep) S.keep = readKeep();
    save(); closeModal(); render(); fillCurrent();
  }
  function showHistory(loc) {
    const tatCa = docLichSu().reverse(), hop = (x, l) => l === 'loi' ? !x.cu && x.st !== 'ok' && x.st !== 'skip' : l === 'homnay' ? new Date(x.t).toDateString() === new Date().toDateString() : true;
    const ds = tatCa.filter(x => hop(x, loc));
    const gio = t => { const d = new Date(t); return pad2(d.getDate()) + '/' + pad2(d.getMonth() + 1) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()); };
    const head = ['Giờ', 'Họ tên', 'Ngày sinh', 'CCCD', 'Trạng thái', 'Mã BN', 'Bước', 'Lý do', 'HIS báo'];
    const dong = x => [gio(x.t), x.ten, x.ns, x.c4 ? '…' + x.c4 : '', (TEN_ST[x.st] || x.st) + (x.cu ? ' (đã làm lại)' : ''), x.mabn, x.buoc, x.lydo, x.his];
    const nLoi = S.list.filter(p => p.st === 'err' && !p.daXoa).length, chuaRo = S.list.filter(p => p.st === 'unk');
    const nut = (l, t) => h('button', { style: loc === l ? 'font-weight:bold;background:#e0f2e9' : '', onclick: () => showHistory(l) }, t + ' (' + tatCa.filter(x => hop(x, l)).length + ')');
    modal(
      h('h3', { style: 'margin:0 0 6px' }, '🕘 Lịch sử tiếp nhận (' + GIU_LICH_SU_NGAY + ' ngày gần nhất, trên máy này)'),
      h('div', { style: 'margin-bottom:6px' }, nut('loi', 'Ca lỗi, cần xem lại'), nut('homnay', 'Hôm nay'), nut('', 'Tất cả')),
      chuaRo.length ? h('div', { style: 'background:#fff8e1;padding:6px;margin-bottom:6px' }, h('b', null, 'Chưa rõ đã lưu chưa – tìm tên trên HIS rồi chọn:'),
        chuaRo.map(p => h('div', null, up(p.name) + ' – ' + (p.dob || p.year) + ' ',
          h('button', { onclick: () => { p.st = 'ok'; p.time = p.time || ''; p.note = 'đã kiểm tra trên HIS: có'; ghiHomNay(p); ghiLichSu(p, 'ok', { lydo: 'Đã kiểm tra trên HIS: có tiếp nhận' }); save(); render(); showHistory(loc); } }, 'Đã có trên HIS'),
          p.daXoa ? '' : h('button', { onclick: () => { p.st = 'err'; p.note = 'đã kiểm tra trên HIS: chưa có'; save(); render(); showHistory(loc); } }, 'Chưa có, cho chạy lại')))) : '',
      ds.length ? h('table', null, h('tr', null, head.map(t => h('th', null, t))),
        ds.slice(0, 500).map(x => h('tr', { className: x.st === 'err' || x.st === 'unk' ? 'bad' : x.st === 'xem' ? 'w' : '' }, dong(x).map(t => h('td', null, t))))) : h('div', null, 'Không có ca nào.'),
      ds.length > 500 ? h('div', { style: 'font-size:12px' }, 'Đang hiện 500 ca mới nhất; Copy lấy đủ ' + ds.length + ' ca.') : '',
      h('div', { style: 'text-align:right;margin-top:6px' },
        nLoi ? h('button', { style: 'background:#2e7d32;color:#fff;border-color:#2e7d32', onclick: chayLaiLoi }, '🔁 Chạy lại ' + nLoi + ' ca lỗi của danh sách này') : '',
        h('button', { onclick: () => {
          const cl = (v, i) => { v = String(v == null ? '' : v).replace(/[\t\r\n]+/g, ' '); return v && (i === 2 || i === 5) ? '="' + v.replace(/"/g, '""') + '"' : v; };
          navigator.clipboard.writeText([head, ...ds.map(x => dong(x).map(cl))].map(r => r.join('\t')).join('\n')).then(() => alert('Đã copy ' + ds.length + ' ca – dán vào Excel.'), () => alert('Không copy được – bấm vào trang rồi thử lại.'));
        } }, '📋 Copy (dán Excel)'),
        h('button', { onclick: () => { if (confirm('Xoá toàn bộ lịch sử tiếp nhận trên máy này?')) { GM_setValue(KEY_LS, '[]'); showHistory(loc); } } }, '🗑 Xoá lịch sử'),
        h('button', { onclick: closeModal }, 'Đóng')));
  }

  function markSaved(p, manual, khongLayForm) {
    p.st = 'ok'; p.time = new Date().toLocaleTimeString('vi-VN');
    p.xem = (p.xem || []).slice();
    if (!khongLayForm) {
      p.mabn = val('txtMABENHNHAN');
      p.tnid = val('hidTIEPNHANID'); p.kbid = val('hidKHAMBENHID');
      if (!manual && S.autoSave) soTruocLuu(p).forEach(x => { if (!p.xem.includes(x)) { p.xem.push('Sau khi Lưu: ' + x); p.note = (p.note ? p.note + '; ' : '') + 'Sau khi Lưu: ' + x; } });
      p.formName = val('txtTENBENHNHAN') || p.formName; p.formNgs = val('txtNGAYSINH') || val('txtNAMSINH');
    }
    if (!p.mabn) p.xem.push('Chưa lấy được Mã BN');
    if (manual) p.note = (p.note ? p.note + '; ' : '') + 'đánh dấu đã lưu bằng tay';
    ghiHomNay(p);
    ghiChoChiDinh(p, khongLayForm);
    ghiLichSu(p, p.xem.length ? 'xem' : 'ok', { lydo: p.xem.join('; ') });
    S.paused = ''; S.loiLien = 0; S.taiLai = 0;
    const done = S.i;
    S.i = nextIndex(S.i + 1); save();
    log('Đã lưu', p.name, p.mabn, manual ? '(tay)' : '');
    if (S.i >= S.list.length) return finish();
    const msg = '✔ Đã lưu ' + p.name + (p.mabn ? ' (' + p.mabn + ')' : '');
    if (S.autoSave && S.on && !manual) { ui(msg + ' – sang người tiếp…'); setTimeout(() => { const q = S.list[S.i]; if (!busy && tuChay() && q && !q.st) clickNew(); }, 1500); }
    else if (!S.on) ui(msg + '. Đang dừng – bấm ▶ Chạy để tiếp.');
    else ui(msg + ' [' + (done + 1) + '/' + S.list.length + ']\nBấm "Nhập mới" của HIS để sang người tiếp: ' + S.list[S.i].name +
      (S.auto ? ' (form trống là script tự điền)' : ' – rồi bấm ✍ Điền'));
  }

  let lastSavedKey = '', emptyTicks = 0;
  setInterval(() => {
    if (nhuong()) return;
    if (!unlocked) { emptyTicks = 0; return; }
    if (!S.on && !busy && !remembered()) return lockNow();
    const p = S.list[S.i];
    if (!p) return;
    if (p.st === 'filled') { emptyTicks = 0; kiemLuu(); return; }
    if (!S.on) { emptyTicks = 0; return; }
    if (!S.auto || busy || daXong(p)) { emptyTicks = 0; return; }
    if (formEmpty() && !dialogOpen()) { if (++emptyTicks >= 3) { emptyTicks = 0; fillCurrent(false, true); } }
    else emptyTicks = 0;
  }, 1000);

  const css = `
#tndsLock{position:fixed;right:10px;bottom:10px;z-index:2147483000;background:#2e7d32;color:#fff;border:0;border-radius:8px;
  box-shadow:0 2px 10px rgba(0,0,0,.25);font:bold 13px Arial,sans-serif;padding:7px 12px;cursor:pointer}
#tndsLock:hover{background:#1b5e20}
#tndsBar{position:fixed;right:10px;bottom:10px;z-index:2147483000;background:#fff;border:2px solid #2e7d32;border-radius:8px;
  box-shadow:0 2px 10px rgba(0,0,0,.25);font:13px Arial,sans-serif;color:#222;width:350px;text-align:left}
#tndsBar .hd{background:#2e7d32;color:#fff;padding:4px 8px;cursor:pointer;display:flex;justify-content:space-between}
#tndsBar .bd{padding:6px 8px}
#tndsBar .bd.hide{display:none}
#tndsBar button,#tndsModal button{margin:2px;padding:3px 7px;border:1px solid #888;border-radius:4px;background:#f5f5f5;cursor:pointer;font-size:12px;color:#222;line-height:1.3}
#tndsBar button:hover,#tndsModal button:hover{background:#e0f2e9}
#tndsBar .cur{font-weight:bold;margin:3px 0}
#tndsBar .msg{white-space:pre-wrap;background:#f7f7f7;border-radius:4px;padding:4px;margin:4px 0;min-height:18px;max-height:120px;overflow:auto}
#tndsBar label{display:block;font-size:12px;margin:1px 0;font-weight:normal}
#tndsModal{position:fixed;inset:0;z-index:2147483001;background:rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center;font:13px Arial,sans-serif;color:#222;text-align:left}
#tndsModal .box{background:#fff;border-radius:8px;padding:12px;width:1100px;max-width:97vw;max-height:92vh;overflow:auto}
#tndsModal .box.sm{width:340px;max-width:94vw}
#tndsModal textarea{width:100%;height:150px;font:12px Consolas,monospace;box-sizing:border-box}
#tndsModal table{border-collapse:collapse;width:100%;font-size:12px}
#tndsModal td,#tndsModal th{border:1px solid #ccc;padding:2px 4px;vertical-align:top}
#tndsModal th{background:#e2efda}
#tndsModal tr.w td{background:#fff8e1}
#tndsModal tr.bad td{background:#ffebee}
#tndsModal .cols td{background:#f1f8e9;font-weight:bold;text-align:center}
#tndsModal .skip{color:#c62828;font-size:12px;margin:4px 0}`;
  document.head.append(h('style', null, css));

  let msgEl, curEl, bodyEl, runBtn, keepEl, barEl = null, khoaEl = null;
  const chkEl = {};
  function ui(m) { if (m != null && msgEl) msgEl.textContent = m; render(); }
  function fmtP(p) {
    return [up(p.name), p.dob || p.year, p.gt === 1 ? 'Nam' : p.gt === 2 ? 'Nữ' : '', p.xa, p.tinh].filter(Boolean).join(' – ');
  }
  function render() {
    if (!curEl) return;
    const n = S.list.length, p = S.list[S.i];
    curEl.textContent = n ? (p ? 'Người ' + (S.i + 1) + '/' + n + ': ' + fmtP(p) : 'Đã hết danh sách (' + n + ' người)') : 'Chưa có danh sách';
    if (keepEl) keepEl.textContent = S.useKeep && S.keep ? '📌 Giữ: ' + [S.keep.dtbnT, S.keep.dvT, S.keep.pkT].filter(Boolean).join(' · ') : '';
    runBtn.textContent = S.on ? '⏹ Dừng' : '▶ Chạy';
    Object.keys(chkEl).forEach(k => { chkEl[k].checked = !!S[k]; });
  }
  const chk = (label, k, title) => h('label', { title }, chkEl[k] = h('input', { type: 'checkbox', checked: !!S[k], onchange: e => { S[k] = e.target.checked; save(); render(); } }), ' ' + label);

  function skipCurrent() {
    const p = S.list[S.i]; if (!p) return ui('Chưa có người để bỏ qua.');
    if (busy) return ui('Đang điền – chờ xong rồi bỏ qua.');
    const inp = h('input', { type: 'text', placeholder: 'Lý do khác…', style: 'width:100%;box-sizing:border-box;padding:4px 6px;margin-top:4px' });
    const chon = lydo => {
      lydo = norm(lydo);
      if (!lydo) { inp.focus(); return; }
      closeModal();
      if (p.st === 'ok' && !confirm(up(p.name) + ' ĐÃ LƯU. Vẫn đánh dấu bỏ qua?')) return;
      danhDauBoQua(p, lydo);
      sangNguoiSau('⏭ Đã bỏ qua ' + up(p.name) + ' – ' + lydo + '.');
    };
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); chon(inp.value); } else if (e.key === 'Escape') closeModal(); });
    const m = modal(
      h('h3', { style: 'margin:0 0 6px;font-size:15px' }, '⏭ Bỏ qua ' + up(p.name)),
      h('div', { style: 'font-size:12px;color:#555;margin-bottom:4px' }, 'Chọn lý do (hiện trong báo cáo cuối):'),
      h('div', null, LY_DO_BO_QUA.map(t => h('button', { onclick: () => chon(t) }, t))),
      inp,
      h('div', { style: 'text-align:right;margin-top:6px' }, h('button', { onclick: closeModal }, 'Huỷ'), h('button', { onclick: () => chon(inp.value) }, 'Bỏ qua')));
    m.querySelector('.box').classList.add('sm');
  }
  function manualSaved() {
    const p = S.list[S.i];
    if (!p) return ui('Chưa có người để đánh dấu.');
    if (busy) return ui('Đang điền – chờ xong đã.');
    const tenForm = val('txtTENBENHNHAN');
    const dung = !!tenForm && [p.name, p.formName].some(t => t && fold(t) === fold(tenForm)) && !badTN(val('hidTIEPNHANID'));
    if (!confirm('Đánh dấu ĐÃ LƯU cho: ' + up(p.name) + '?\n(Chỉ bấm khi bạn đã bấm Lưu trên HIS và lưu thành công.)' +
      (dung ? '' : '\n\n⚠ Form đang ' + (tenForm ? 'là ' + up(tenForm) : 'trống hoặc chưa có mã tiếp nhận') + ' – sẽ KHÔNG lấy Mã BN từ form.'))) return;
    markSaved(p, true, !dung);
  }
  function clearList() {
    if (!S.list.length) return ui('Không có danh sách nào để xoá.');
    if (!confirm('Xoá danh sách ' + S.list.length + ' người (kể cả CCCD, SĐT, địa chỉ) khỏi máy này?\nNên Copy kết quả trước khi xoá.')) return;
    S.list = []; S.i = 0; S.on = false; S.keep = null; S.paused = ''; save();
    ui('🗑 Đã xoá danh sách.');
  }

  function showFieldCheck() {
    const desc = (el) => {
      if (!el) return ['❌ Không thấy', '', '', ''];
      const opts = el.tagName === 'SELECT' ? [...el.options].filter(o => o.value !== '' && o.value !== '-1') : null;
      return ['✔', el.id || '(không có id)', el.tagName.toLowerCase() + (el.type && el.tagName !== 'SELECT' ? '[' + el.type + ']' : ''),
        opts ? opts.length + ' lựa chọn: ' + opts.slice(0, 4).map(o => norm(o.text)).join(' | ') + (opts.length > 4 ? ' …' : '') : ''];
    };
    const base = [['Họ tên', 'txtTENBENHNHAN'], ['Ngày sinh', 'txtNGAYSINH'], ['Năm sinh', 'txtNAMSINH'], ['Giới tính', 'cboGIOITINHID'],
      ['Địa chỉ', 'txtDIACHI'], ['Số điện thoại', 'txtDIENTHOAINGUOITHAN'], ['CCCD', 'txtSOCMTND'],
      ['Đối tượng', 'cboDTBNID'], ['Yêu cầu khám', 'cboDICHVUID'], ['Phòng khám', 'cboPHONGKHAMID'],
      ['Nút Lưu', 'toolbarIdbtnLuu'], ['Nút Nhập mới', 'toolbarIdbtnTiepTheo'], ['Mã tiếp nhận', 'hidTIEPNHANID']];
    const rows = [];
    Object.keys(EXTRA).forEach(k => { const r = resolveField(k); const d = desc(r.el); rows.push({ bad: !r.el, cells: [EXTRA[k].label, d[0], d[1], r.how, d[2], d[3]] }); });
    base.forEach(([lb, id]) => { const el = byId(id); const d = desc(el); rows.push({ bad: !el, cells: [lb, d[0], d[1], el ? 'ID có sẵn' : '', d[2], d[3]] }); });
    modal(
      h('h3', { style: 'margin:0 0 6px' }, '🔎 Các ô script tìm thấy trên form'),
      h('div', { style: 'font-size:12px;margin-bottom:6px' },
        '8 dòng đầu (Nghề nghiệp … Xã) là tự dò. Nếu ❌ hoặc tìm SAI ô (xem cột "Lựa chọn"), dùng script Dò ID để lấy ID đúng ' +
        'rồi điền vào ID_TU_CHON ở đầu script này.'),
      h('table', null, h('tr', null, ['Ô', 'Kết quả', 'ID', 'Cách tìm', 'Loại', 'Lựa chọn (mẫu)'].map(t => h('th', null, t))),
        rows.map(r => h('tr', { className: r.bad ? 'bad' : (r.cells[3] === 'theo nhãn' ? 'w' : '') }, r.cells.map(t => h('td', null, t))))),
      h('div', { style: 'text-align:right;margin-top:6px' }, h('button', { onclick: closeModal }, 'Đóng')));
  }

  function buildBar() {
    curEl = h('div', { className: 'cur' });
    keepEl = h('div', { style: 'font-size:12px;color:#1b5e20' });
    blockEl = h('div', { style: 'font-size:12px;color:#c62828' });
    msgEl = h('div', { className: 'msg' });
    runBtn = h('button', { onclick: () => {
      if (S.on) {
        S.on = false; S.paused = ''; save();
        const c = S.list[S.i];
        return ui(busy ? '⏹ Đang dừng…' : c && c.st === 'filled' && c.luuLuc ? '⏹ Đã dừng – ' + up(c.name) + ' đã bấm Lưu, đang chờ kết quả để ghi nhận.' : '⏹ Đã dừng.');
      }
      if (busy) return ui('Đang dừng – chờ một chút rồi bấm lại.');
      if (!S.list.length) return ui('Chưa có danh sách – bấm 📋 Danh sách.');
      const tf = val('txtTENBENHNHAN');
      if (tf && !S.list.some(p => [p.name, p.formName].some(t => t && fold(t) === fold(tf))) && !confirm('Form đang có ' + up(tf) + ' (không thuộc danh sách).\nBỏ form này để chạy tiếp?')) return;
      S.on = true; S.paused = ''; S.loiLien = 0; S.taiLai = 0;
      if (!S.keep) S.keep = readKeep();
      save(); render(); tiepTuc();
    } });
    bodyEl = h('div', { className: 'bd' + (GM_getValue('tnds.min', false) ? ' hide' : '') },
      curEl, keepEl, blockEl, msgEl,
      h('div', null,
        h('button', { onclick: openListModal, title: 'Dán danh sách mới' }, '📋 Danh sách'),
        h('button', { onclick: async () => {
          const p = S.list[S.i];
          if (!p) return ui('Chưa có người để điền.');
          if (p.st === 'ok' && !confirm(up(p.name) + ' ĐÃ LƯU' + (p.mabn ? ' (Mã BN ' + p.mabn + ')' : '') + '.\nĐiền lại và Lưu sẽ tạo TIẾP NHẬN TRÙNG.\nVẫn điền lại?')) return;
          const da = p.st === 'ok' ? null : await daTiepNhanHomNay(p);
          if (da && !confirm(up(p.name) + ' đã được tiếp nhận hôm nay' + (da.t ? ' lúc ' + da.t : '') + (da.mabn ? ' (Mã BN ' + da.mabn + ')' : '') + ' trên máy này.\nVẫn điền?')) return;
          if (busy) return ui('Đang điền – chờ xong đã.');
          if (p.st === 'filled' && kiemLuu(true)) return;
          if ((p.st === 'unk' || (p.st === 'filled' && (p.luuLuc || p.roiForm))) &&
            !confirm(up(p.name) + ' đã điền trước đó, chưa rõ HIS đã lưu chưa.\nKiểm tra trên HIS trước – điền lại và Lưu có thể tạo TIẾP NHẬN TRÙNG.\nVẫn điền lại?')) return;
          if (p.st !== 'ok') { p.st = ''; p.lydo = ''; p.note = ''; }
          S.on = true; save(); fillCurrent(p.st === 'ok' || !!da);
        }, title: 'Điền người hiện tại vào form' }, '✍ Điền'),
        h('button', { onclick: manualSaved, title: 'Đánh dấu người hiện tại đã lưu (khi script không tự nhận ra)' }, '✔ Đã lưu'),
        h('button', { onclick: skipCurrent, title: 'Bỏ qua người này (chọn lý do)' }, '⏭ Bỏ qua'),
        h('button', { onclick: openQRModal, title: 'Quét QR thẻ CCCD (cũng có thể quét thẳng vào ô bất kỳ của form)' }, '📷 QR'),
        h('button', { onclick: () => {
          if (S.i <= 0) return;
          S.i--; const p = S.list[S.i];
          if (!/^(ok|unk)$/.test(p.st)) { p.st = ''; if (p.lydo) { p.lydo = ''; p.note = ''; } }
          save();
          ui(p.st === 'ok' ? '⏮ ' + up(p.name) + ' đã lưu' + (p.mabn ? ' (' + p.mabn + ')' : '') + ' – script không tự điền lại.' : '⏮ Lùi về ' + up(p.name) + '.');
        }, title: 'Lùi lại 1 người' }, '⏮'),
        runBtn,
        h('button', { onclick: showReport, title: 'Xem kết quả' }, '📄 Kết quả'),
        h('button', { onclick: () => showHistory('loi'), title: 'Lịch sử tiếp nhận: ca lỗi, ca cần xem lại, chạy lại ca lỗi' }, '🕘 Lịch sử'),
        h('button', { onclick: clearList, title: 'Xoá danh sách và dữ liệu cá nhân khỏi máy' }, '🗑 Xoá DS'),
        h('button', { onclick: showFieldCheck, title: 'Kiểm tra script tìm thấy các ô trên form chưa' }, '🔎 Dò ô'),
        h('button', { onclick: () => {
          const k = readKeep();
          if (!k.pk) return ui('Chưa chọn Phòng khám trên form.');
          if (!confirm('Giữ cho các người tiếp theo:\nĐối tượng: ' + (k.dtbnT || '?') + '\nYêu cầu khám: ' + (k.dvT || '?') + '\nPhòng khám: ' + (k.pkT || '?'))) return;
          S.keep = k; S.useKeep = true; save(); ui('📌 Đã đổi lựa chọn giữ cho các người tiếp theo.');
          const cb = bodyEl && [...bodyEl.querySelectorAll('input[type=checkbox]')][1]; if (cb) cb.checked = true;
        }, title: 'Lấy Đối tượng / Yêu cầu khám / Phòng khám đang chọn trên form làm mặc định cho các người tiếp theo' }, '📌'),
        h('button', { onclick: lockNow, title: 'Khoá script ngay (cả các tab khác khi tải lại) – phải nhập lại mật khẩu' }, '🔒')),
      chk('Tự điền khi mở trang / sau Nhập mới', 'auto'),
      chk('Giữ Đối tượng / Yêu cầu khám / Phòng khám (dòng 📌)', 'useKeep'),
      chk('Chặn tab mở ra sau khi bấm Lưu (' + CHAN_TAB_GIAY + ' giây)', 'blockTabs', 'Chặn tab in phiếu / cửa sổ mới HIS mở ra sau khi Lưu'),
      chk('Chạy tự động không dừng (tự Lưu; ca lỗi ghi vào 🕘 Lịch sử rồi sang người tiếp)', 'autoSave', 'Nên chạy thử 2-3 người trước'));
    const hd = h('div', { className: 'hd', onclick: () => { bodyEl.classList.toggle('hide'); GM_setValue('tnds.min', bodyEl.classList.contains('hide')); } },
      h('b', null, '📝 Tiếp nhận theo DS'), h('span', null, 'v' + VER + ' ▾'));
    document.body.append(barEl = h('div', { id: 'tndsBar' }, hd, bodyEl));
    render();
  }

  function modal(...kids) {
    closeModal();
    const m = h('div', { id: 'tndsModal', onclick: e => { if (e.target.id === 'tndsModal') closeModal(); } }, h('div', { className: 'box' }, ...kids));
    document.body.append(m);
    return m;
  }
  function closeModal() { const m = byId('tndsModal'); if (m) m.remove(); }

  function openListModal() {
    const ta = h('textarea', { placeholder: 'Bấm 📂 Mở file chọn file Excel theo mẫu (sheet DANHSACH),\nhoặc copy các ô trong Excel (kèm dòng tiêu đề TENBENHNHAN…) rồi dán vào đây (Ctrl+V).\nÔ nào không có dữ liệu thì để trống.' });
    const fileIn = h('input', { type: 'file', accept: '.xls,.xlsx,.xlsm,.csv,.txt', style: 'display:none' });
    const info = h('div', { style: 'margin:6px 0;color:#2e7d32' });
    const skipBox = h('div', { className: 'skip' });
    const prev = h('div', { style: 'max-height:280px;overflow:auto' });
    const k = readKeep();
    let kieu = '';
    const kieuBtn = h('button', { style: 'display:none', onclick: () => { kieu = kieu === 'mdy' ? 'dmy' : 'mdy'; upd(); } });
    const tuDong = h('input', { type: 'checkbox', checked: true });
    const upd = () => {
      const R = parseList(ta.value, kieu), L = R.list;
      kieuBtn.style.display = R.hoiKieu ? '' : 'none';
      kieuBtn.textContent = kieu === 'mdy' ? '↺ Đọc lại theo ngày/tháng/năm' : '⇄ Đọc cả danh sách theo tháng/ngày/năm';
      info.textContent = L.length || R.skipped.length
        ? 'Đọc được ' + L.length + ' người · ' + L.filter(p => p.pre.length).length + ' có cảnh báo · ' + R.skipped.length + ' dòng bị bỏ' +
          (R.info.length ? ' · ' + R.info.join(' · ') : '')
        : '';
      skipBox.replaceChildren(...R.skipped.slice(0, 30).map(s => h('div', null, '✖ Dòng ' + s.n + ': ' + s.reason)));
      const coSdt = L.some(p => p.sdt);
      prev.replaceChildren(L.length ? h('table', null,
        h('tr', null, ['#', 'Họ và tên', 'Ngày sinh', 'GT', 'Nghề nghiệp', 'Nơi làm việc', 'Dân tộc', 'Quốc gia', 'CCCD', 'Ngày cấp', 'Nơi cấp', 'Tỉnh', 'Xã', 'Địa chỉ']
          .concat(coSdt ? ['SĐT'] : [], ['Cảnh báo']).map(t => h('th', null, t))),
        L.slice(0, 300).map((p, i) => h('tr', { className: p.pre.length ? 'w' : '' },
          [i + 1, up(p.name), p.dob || p.year, p.gt === 1 ? 'Nam' : p.gt === 2 ? 'Nữ' : '', tenBo(p.nn), p.nlv, tenBo(p.dt), tenBo(p.qg),
           p.cccd, p.ngaycap, p.noicap, tenBo(p.tinh), tenBo(p.xa), p.dc].concat(coSdt ? [p.sdt] : [], [p.pre.join('; ')])
            .map(t => h('td', null, t))))) : '');
    };
    ta.addEventListener('input', () => { kieu = ''; upd(); });
    fileIn.addEventListener('change', async () => {
      const f = fileIn.files && fileIn.files[0]; if (!f) return;
      try { ta.value = await readFile(f); kieu = ''; upd(); }
      catch (e) { alert('Không đọc được file ' + f.name + ': ' + e.message); }
      fileIn.value = '';
    });
    const hasOld = S.list.length && nextIndex(0) < S.list.length;
    modal(
      h('h3', { style: 'margin:0 0 6px' }, '📋 Danh sách tiếp nhận'),
      h('table', { style: 'margin-bottom:6px' },
        h('tr', { className: 'cols' }, 'ABCDEFGHIJKLMN'.split('').map(t => h('td', null, t))),
        h('tr', null, MAU_COT.map(t => h('td', { style: 'text-align:center;font-size:11px' }, t)))),
      h('div', { style: 'font-size:12px;color:#555;margin-bottom:4px' },
        'Mẫu "File mẫu tiếp nhận - Đơn vị" – Giới tính, Nghề nghiệp, Dân tộc, Quốc gia, Tỉnh, Xã chép nguyên "mã-tên" từ các sheet danh mục. ',
        h('button', { onclick: () => fileIn.click() }, '📂 Mở file (.xls / .xlsx)'),
        h('button', { onclick: downloadTemplate }, '⬇ File mẫu'), fileIn),
      ta, info, kieuBtn, skipBox, prev,
      h('div', { style: 'margin:6px 0;font-size:12px;background:#f7f7f7;padding:4px' },
        'Sẽ giữ cho cả danh sách: Đối tượng = ', h('b', null, k.dtbnT || '?'), '; Yêu cầu khám = ', h('b', null, k.dvT || '?'), '; Phòng khám = ', h('b', null, k.pkT || '?'),
        h('br'), '(Muốn đổi thì Huỷ, chọn lại trên form HIS, rồi mở lại ô này.)'),
      h('label', { style: 'display:block;margin:6px 0' }, tuDong, ' Chạy tự động không dừng (tự Lưu; ca lỗi ghi vào 🕘 Lịch sử rồi sang người tiếp). Bỏ tick thì bạn tự bấm Lưu từng người.'),
      h('div', { style: 'text-align:right' },
        h('button', { onclick: closeModal }, 'Huỷ'),
        hasOld ? h('button', { onclick: () => { closeModal(); S.on = true; S.i = nextIndex(0); S.autoSave = tuDong.checked; S.loiLien = 0; S.taiLai = 0; if (!S.keep) S.keep = readKeep(); save(); render(); tiepTuc(); } }, '↻ Chạy tiếp DS cũ (' + (S.list.length - S.list.filter(daXong).length) + ' người còn lại)') : '',
        h('button', { style: 'background:#2e7d32;color:#fff;border-color:#2e7d32', onclick: () => {
          const dang = S.list[S.i];
          if (busy || (tuChay() && dang)) return alert('Đang chạy danh sách cũ – bấm ⏹ Dừng, chờ dừng hẳn rồi bắt đầu danh sách mới.');
          let R = parseList(ta.value, kieu);
          if (R.hoiKieu && !kieu) {
            kieu = confirm('Có ' + R.hoiKieu.us + ' ngày chỉ đúng theo kiểu THÁNG/NGÀY/NĂM (vd ' + R.hoiKieu.vd + ').\n\nOK = cả danh sách là tháng/ngày/năm, đảo lại hết.\nHuỷ = danh sách là ngày/tháng/năm, những ngày đó là gõ sai.') ? 'mdy' : 'dmy';
            upd(); R = parseList(ta.value, kieu);
          }
          const L = R.list, kp = readKeep();
          if (L.length && (!kp.pk || kp.pk === '-1')) return alert('Chưa chọn Phòng khám trên form HIS. Bấm Huỷ, chọn Đối tượng / Yêu cầu khám / Phòng khám rồi mở lại 📋 Danh sách.');
          if (!L.length) return alert('Chưa đọc được người nào. Kiểm tra file theo mẫu (dòng tiêu đề TENBENHNHAN, NGAYSINH…).');
          const w = L.filter(p => p.pre.length).length;
          if ((w || R.skipped.length) && !confirm('Có ' + w + ' người có cảnh báo và ' + R.skipped.length + ' dòng bị bỏ.\nVẫn bắt đầu với ' + L.length + ' người?')) return;
          S.list = L; S.i = 0; S.on = true; S.paused = ''; S.keep = kp; S.autoSave = tuDong.checked; S.loiLien = 0; S.taiLai = 0; lastSavedKey = ''; save();
          closeModal(); render();
          fillCurrent();
        } }, '▶ Bắt đầu')));
    ta.focus();
  }

  function xoaDuLieuCaNhan() {
    let n = 0;
    S.list.forEach(p => {
      if (p.st !== 'ok' && p.st !== 'skip') return;
      if (!(p.cccd || p.sdt || p.dc || p.ngaycap || p.noicap || p.pre && p.pre.length) || p.daXoa) return;
      const sach = a => (a || []).filter(x => !/địa chỉ QR/i.test(x)).map(x => /Mã BN|mã tiếp nhận/i.test(x) ? x : x.replace(/\+?\d[\d.\s'()-]{5,}\d/g, '(đã xoá)'));
      p.pre = sach(p.pre); p.xem = sach(p.xem); p.note = sach(String(p.note || '').split('; ')).join('; ');
      p.cccd = ''; p.sdt = ''; p.dc = ''; p.ngaycap = ''; p.noicap = ''; p.daXoa = true; n++;
    });
    if (n) save();
    return n;
  }
  function showReport() {
    const L = S.list;
    const stT = p => p.st === 'ok' ? (p.xem && p.xem.length ? TEN_ST.xem : TEN_ST.ok) : p.st === 'err' ? TEN_ST.err : p.st === 'unk' ? TEN_ST.unk : p.st === 'skip' ? '⏭ Bỏ qua' : p.st === 'filled' ? '✍ Đã điền, chưa lưu' : '… Chưa';
    const cccdT = p => p.cccd || (p.daXoa ? '(đã xoá)' : '');
    const noteT = p => String(p.note || '').split('; ').filter(x => x && !/^Bỏ qua: /.test(x)).join('; ');
    const rows = L.map((p, i) => [i + 1, up(p.formName || p.name), p.dob || p.year, p.gt === 1 ? 'Nam' : p.gt === 2 ? 'Nữ' : '', cccdT(p), stT(p), p.mabn || '', p.time || '', p.lydo || '', noteT(p)]);
    const head = ['STT', 'Họ tên', 'Ngày sinh', 'GT', 'CCCD', 'Trạng thái', 'Mã BN', 'Giờ lưu', 'Lý do bỏ qua', 'Ghi chú'];
    const nOk = L.filter(p => p.st === 'ok').length, nSkip = L.filter(p => p.st === 'skip').length;
    const lyDo = {};
    L.forEach(p => { if (p.st === 'skip') { const k = p.lydo || 'Không ghi lý do'; lyDo[k] = (lyDo[k] || 0) + 1; } });
    const nCho = docChoChiDinh().ds.length;
    modal(
      h('h3', { style: 'margin:0 0 6px' }, '📄 Kết quả: ' + nOk + '/' + L.length + ' đã lưu · ' + nSkip + ' bỏ qua · ' + (L.length - nOk - nSkip) + ' chưa xong'),
      nSkip ? h('div', { style: 'font-size:12px;margin-bottom:4px' }, 'Bỏ qua: ' + Object.keys(lyDo).map(k => k + ' (' + lyDo[k] + ')').join(' · ')) : '',
      h('div', { style: 'font-size:12px;color:#555;margin-bottom:4px' }, 'Đã ghi ' + nCho + ' mã BN hôm nay cho script Chỉ Định KSK. Copy xong script tự xoá CCCD, ngày / nơi cấp, SĐT, địa chỉ của những người đã lưu / bỏ qua.'),
      h('table', null, h('tr', null, head.map(t => h('th', null, t))), rows.map(r => h('tr', null, r.map(t => h('td', null, t))))),
      h('div', { style: 'text-align:right;margin-top:6px' },
        h('button', { onclick: () => {
          const tx = v => v ? '="' + String(v).replace(/"/g, '""') + '"' : '';
          const cl = v => String(v == null ? '' : v).replace(/[\t\r\n]+/g, ' ');
          const out = L.map((p, i) => [i + 1, up(p.formName || p.name), tx(p.dob || p.year), p.gt === 1 ? 'Nam' : p.gt === 2 ? 'Nữ' : '', p.cccd ? tx(p.cccd) : cccdT(p), stT(p), tx(p.mabn), p.time || '', p.lydo || '', noteT(p)].map(cl));
          navigator.clipboard.writeText([head, ...out].map(r => r.join('\t')).join('\n')).then(() => {
            const n = xoaDuLieuCaNhan();
            alert('Đã copy – dán vào Excel.' + (n ? '\nĐã xoá CCCD, ngày / nơi cấp, SĐT, địa chỉ của ' + n + ' người đã xong khỏi máy.' : ''));
            if (n) showReport();
          }, () => alert('Không copy được – bấm vào trang rồi thử lại.'));
        } }, '📋 Copy (dán Excel)'),
        h('button', { onclick: () => { closeModal(); clearList(); } }, '🗑 Xoá DS'),
        h('button', { onclick: closeModal }, 'Đóng')));
  }

  let daNhuong = false;
  function nhuong() {
    if (daNhuong) return true;
    if (![...document.querySelectorAll('#tndsBar')].some(x => x !== barEl)) return false;
    daNhuong = true; unlocked = false; boKhoa();
    if (barEl) { barEl.remove(); barEl = null; }
    if (khoaEl) { khoaEl.remove(); khoaEl = null; }
    curEl = msgEl = bodyEl = runBtn = null;
    document.body.append(h('div', { style: 'position:fixed;left:10px;bottom:10px;z-index:2147483000;background:#fff8e1;border:1px solid #f9a825;border-radius:6px;padding:8px;font:13px Arial,sans-serif;max-width:340px', onclick: e => e.currentTarget.remove() },
      'Tiếp nhận theo DS v' + VER + ' KHÔNG chạy vì một bản khác đang chạy trên trang này (thường là phần Tiếp nhận trong Bộ Tiện Ích KSK của KKB). Tắt phần đó rồi tải lại trang để dùng v' + VER + '.'));
    log('Nhường bản khác đang chạy.');
    return true;
  }
  function choCho() {
    if (khoaEl || !document.body) return;
    document.body.append(khoaEl = h('button', { id: 'tndsLock', type: 'button', onclick: () => {} }, '⏳ Tiếp nhận theo DS (v' + VER + ') – chờ form…'));
  }
  function showTabKhac() {
    if (khoaEl) khoaEl.remove();
    document.body.append(khoaEl = h('button', { id: 'tndsLock', type: 'button', title: 'Đóng tab kia (hoặc bấm 🔒 ở tab kia) rồi bấm vào đây', onclick: () => startUnlocked(readyOk) },
      '⛔ Tiếp nhận theo DS đang mở ở tab khác – đóng tab kia rồi bấm vào đây'));
  }
  function showLockBtn() {
    if (khoaEl) khoaEl.remove();
    document.body.append(khoaEl = h('button', {
      id: 'tndsLock', type: 'button',
      title: 'Bấm để nhập mật khẩu mở Tiếp nhận theo danh sách',
      onclick: () => openPassPrompt(readyOk),
    }, '🔒 Tiếp nhận theo DS (v' + VER + ')'));
  }
  function lockNow() {
    if (busy) return ui('Đang điền – chờ xong rồi khoá.');
    S.on = false; save();
    remember(false);
    unlocked = false; boKhoa();
    closeModal();
    if (barEl) { barEl.remove(); barEl = null; }
    curEl = msgEl = bodyEl = runBtn = null;
    showLockBtn();
    log('Đã khoá.');
  }
  async function startUnlocked(readyOk) {
    if (unlocked || nhuong()) return;
    if (!(await xinKhoa())) return showTabKhac();
    if (unlocked) return;
    napS();
    unlocked = true;
    if (khoaEl) { khoaEl.remove(); khoaEl = null; }
    buildBar();
    log('Đã mở khoá – sẵn sàng (bản ' + VER + ')');
    if (!readyOk) return ui('⚠ Chưa thấy form Tiếp nhận sau 90 giây.');
    const miss = Object.keys(EXTRA).filter(k => !resolveField(k).el).map(k => EXTRA[k].label);
    const missMsg = miss.length ? '\n⚠ Chưa tìm thấy ô: ' + miss.join(', ') + ' – bấm 🔎 Dò ô.' : '';
    if (expiredMsg) return ui(expiredMsg + ' Bấm 📋 Danh sách để bắt đầu.' + missMsg);
    if (!S.on || !S.list.length) return ui((S.list.length ? 'Đang dừng. Bấm ▶ Chạy để tiếp.' : 'Bấm 📋 Danh sách để bắt đầu.') + missMsg);
    if (S.autoSave) return tiepTuc();
    const p = S.list[S.i];
    if (!p) return finish();
    if (!S.auto) return ui('Bấm ✍ Điền để điền người này.' + missMsg);
    if (val('txtTENBENHNHAN')) return ui('Form đang có dữ liệu – bấm ✍ Điền để mở form mới rồi điền.');
    tiepTuc();
  }

  function openPassPrompt(readyOk) {
    closeModal();
    const inp = h('input', {
      type: 'password',
      placeholder: 'Nhập mật khẩu…',
      autocomplete: 'new-password',
      style: 'width:100%;box-sizing:border-box;padding:6px 8px;font-size:14px;border:1px solid #888;border-radius:4px;margin:4px 0 6px',
    });
    const err = h('div', { style: 'color:#c62828;font-size:12px;min-height:16px' });
    const submit = async () => {
      const v = inp.value;
      if (!v) { err.textContent = 'Vui lòng nhập mật khẩu.'; inp.focus(); return; }
      const hash = await sha256(v);
      if (hash === PASS_HASH) {
        remember(true);
        closeModal();
        startUnlocked(readyOk);
      } else {
        err.textContent = 'Mật khẩu không đúng.';
        inp.value = '';
        inp.focus();
      }
    };
    inp.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); submit(); }
      else if (e.key === 'Escape') closeModal();
    });
    const box = h('div', { className: 'box sm' },
      h('h3', { style: 'margin:0 0 6px;font-size:15px' }, '🔒 Mở khoá Tiếp nhận theo DS'),
      h('div', { style: 'font-size:12px;color:#555;margin-bottom:4px' }, 'Nhập mật khẩu để mở script (dùng được hết hôm nay, sang ngày mới hỏi lại):'),
      inp, err,
      h('div', { style: 'text-align:right;margin-top:6px' },
        h('button', { onclick: closeModal }, 'Đóng'),
        h('button', { style: 'background:#2e7d32;color:#fff;border-color:#2e7d32', onclick: submit }, 'Mở khoá')));
    const m = h('div', { id: 'tndsModal', onclick: e => { if (e.target.id === 'tndsModal') closeModal(); } }, box);
    document.body.append(m);
    setTimeout(() => inp.focus(), 50);
  }

  function mauXlsGzB64() { return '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'; }

  (async () => {
    choCho();
    readyOk = await waitReady();
    if (nhuong()) return;
    if (remembered()) return startUnlocked(readyOk);
    showLockBtn();
    log('Đang khoá – bấm nút ở góc dưới phải để nhập mật khẩu.');
  })();
})();
