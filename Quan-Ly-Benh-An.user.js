// ==UserScript==
// @name         Quản Lý Bệnh Án
// @namespace    https://bvbacgiang.vncare.vn/cdkskall-tree
// @version      2.9.1
// @description  Quản lý bệnh án ngoại trú VNPT HIS – bản 2.9.1: nhắc xét nghiệm đến hạn, lỡ hẹn, xu hướng XN, ngưỡng kết quả, thống kê tháng, ký số hàng loạt tờ điều trị
// @updateURL    https://raw.githubusercontent.com/anhdungbvlg-dot/ANHDUNG/main/Quan-Ly-Benh-An.user.js
// @downloadURL  https://raw.githubusercontent.com/anhdungbvlg-dot/ANHDUNG/main/Quan-Ly-Benh-An.user.js
// @author       ANHDUNG
// @match        https://bvbacgiang.vncare.vn/vnpthis/main/manager.jsp*
// @run-at       document-idle
// @require      https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js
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
// ==/UserScript==

/* LỊCH SỬ
 * 2.9.1 (2026-12-18)
 *  - ✍ Ký số hàng loạt: tờ điều trị đã ký là file PDF do CA tự mở (onehealth2 …/jasper/….pdf) = BẢN CHÍNH có chữ ký số,
 *    lưu nguyên bản TenBenhNhan_CCCD_NgayKy.pdf; bỏ hẳn file .html, bỏ tự dựng PDF (bỏ jsPDF + html2canvas), bỏ ô "Lưu kèm PDF để xem".
 *  - Google Drive: gửi file PDF (Apps Script luuTep 2.9.1 nhận .pdf). Tệp .html còn trong hàng đợi của 2.9.0 vẫn gửi được.
 * 2.9.0 (2026-12-18)
 *  - ☰ Khác → ⏰ Nhắc xét nghiệm đến hạn: chu kỳ riêng mỗi nhóm (mặc định ĐTĐ HbA1c 3 tháng, Tuyến Giáp TSH 6 tháng), xuất Excel.
 *  - ☰ Khác → 📅 Lỡ hẹn tái khám: đã qua ngày hẹn chưa có lượt mới, xếp theo số ngày trễ, lọc phòng, xuất Excel.
 *  - 📈 Xu hướng xét nghiệm từng bệnh nhân (bảng + biểu đồ nhỏ, 12 lần gần nhất).
 *  - ⚙ Ngưỡng kết quả do người dùng đặt: vượt ngưỡng ⚠ trên cây, chữ đỏ ↑↓ ở bảng XN, Tóm tắt, Xu hướng, Danh sách đầy đủ, cột mới trong Excel.
 *  - 📊 Thống kê theo tháng: lượt khám, bệnh nhân, bệnh nhân mới, lượt có XN theo nhóm và phòng P104 / P105, xuất Excel.
 *  - ✍ Ký số hàng loạt tờ điều trị: lọc ngày / nhóm, tick từng tờ, xác nhận danh sách, ký lần lượt (không lưu / không gõ PIN CA),
 *    tự dừng khi CA lỗi / hết phiên, lưu file .html gốc TenBenhNhan_CCCD_NgayKy.html + bản PDF để xem, báo cáo Excel,
 *    hàng đợi tải .html lên Google Drive (Apps Script: act luuTep – file .gs kèm theo).
 * 2.8.14 trở về trước: xem ghi chú "2.8.x:" trong code.
 */

(function () {
  'use strict';
  if (window.top !== window.self) return;
  const IS_KB = /func=\.\.\/ngoaitru\/NGT02K001_KB_MHC_vs2/.test(location.search);
  if (!IS_KB) return;

  /* =====================================================================
   * CÀI ĐẶT – SỬA Ở ĐÂY
   * ===================================================================== */
  const PANEL_NAME = 'Quản Lý Bệnh Án';
  const KHOA_MAY_XEM = ['COPD', 'HPQ', 'TG'];   // 2.8.13: + Hen Phế Quản (phòng P105)
  const NHOM = [
    { id: 'COPD', label: 'COPD', maRe: /^J44(\.\d)?$/i, canThuoc: true },
    { id: 'HPQ', label: 'Hen Phế Quản', maRe: /^J45(\.\d+)?$/i, canThuoc: true },   // 2.8.13: ICD J45.x, quy tắc như COPD (bắt buộc có thuốc)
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
  // 2.8.14: PTTT1428 Test giãn phế quản (broncho modilator test) – lưu & đánh dấu CNHH ở nhóm COPD, Hen Phế Quản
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

  /* =====================================================================
   * TIỆN ÍCH
   * ===================================================================== */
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

  /* =====================================================================
   * LƯU TRỮ (Tampermonkey)
   * ===================================================================== */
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
    // 2.8.14: Tuyến Giáp ✔ → TSH chữ đỏ; COPD / Hen Phế Quản có Test giãn phế quản → CNHH chữ đỏ (có phiếu là đánh dấu, không cần kết quả)
    if (nhom === 'TG' && coXN(d, nhom, ['FT3', 'FT4', 'TSH'])) out.push({ t: 'TSH', mau: '#c62828', chu: 'TSH', tip: 'có FT3 / FT4 / TSH' });
    if (NHOM_HH.includes(nhom) && (d.xn || []).some((x) => idXN(x.ten, nhom) === 'CNHH')) out.push({ t: 'CNHH', mau: '#c62828', chu: 'CNHH', tip: 'có PTTT1428 Test giãn phế quản (broncho modilator test)' });
    if (nhom === 'DTD' && coXN(d, nhom, ['HBA1C'])) out.push({ t: 'HbA1c', mau: '#1565c0', chu: 'HbA1c', tip: 'có kết quả HbA1c' });
    if (nhieu) out.push(   // 2.8.14: XN Tổng thể cho MỌI nhóm (thay ✔ đỏ của COPD)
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

  /* =====================================================================
   * TÀI KHOẢN
   * ===================================================================== */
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

  /* =====================================================================
   * KHUNG PANEL – 2.8.10: 2 ô (▁ Thu gọn | gộp ≡ Tóm tắt / ▦ Đầy đủ)
   * ===================================================================== */
  const ui = Object.assign({ x: null, y: null, c: false }, readJSON(UI_KEY, {}) || {});
  const saveUI = () => writeJSON(UI_KEY, ui);
  let sel = { nhom: null, bn: null, ngay: null, loai: null };
  let tim = '';
  const GHICHU_KEY = 'qlba.ghiChu.v1';
  let gcSua = false, gcTA = null, gcFocus = null, gcCo = false;
  let xemKhac = null;
  let running = false, dungQuet = false;
  let dangTai = false;
  let moRong = false;
  let hetCap2 = false;
  let boChon12 = new Set();

  const toolbar = h('div', { style: 'display:flex;flex-wrap:wrap;align-items:center;max-width:min(1000px,94vw)' });
  const colsBox = h('div', { style: 'display:flex;gap:6px;overflow-x:auto;padding-bottom:4px' });
  const detail = h('div', { style: 'margin-top:6px;max-height:260px;overflow:auto' });
  const status = h('div', { style: 'font-size:12px;color:#555;margin-top:4px;white-space:pre-wrap' });
  const body = h('div', { style: 'max-width:min(1000px,94vw);padding-top:6px' }, colsBox, detail, status);

  // 2.8.10: gộp Tóm tắt và Đầy đủ vào 1 ô (nhớ chế độ mở gần nhất khi Thu gọn)
  const nutGon = h('span', { 'data-cd': 'gon', title: 'Chỉ thanh tiêu đề', style: 'padding:1px 7px;cursor:pointer;border-left:0' }, '▁ Thu gọn');
  const nutMo = h('span', { 'data-cd': 'mo', title: 'Chuyển đổi Tóm tắt / Đầy đủ', style: 'padding:1px 7px;cursor:pointer;border-left:1px solid #90caf9' }, '≡ Tóm tắt');
  const tgl = h('span', { style: 'display:inline-flex;border:1px solid #90caf9;border-radius:4px;overflow:hidden;font-weight:400;font-size:11px;white-space:nowrap' }, nutGon, nutMo);
  const tieuDe = h('span', {}, '⠿ ' + PANEL_NAME);
  const head = h('div', { style: 'display:flex;align-items:center;justify-content:space-between;gap:12px;cursor:move;user-select:none;font-weight:700;font-size:12px;color:#0d47a1;margin-bottom:4px', title: 'Kéo để di chuyển' }, tieuDe, tgl);
  const top = h('div', { style: 'background:#e3f2fd;border-bottom:1px solid #90caf9;margin:-6px -8px 0;padding:6px 8px 4px;border-radius:6px 6px 0 0' }, head, toolbar);
  const tomTat = h('div', { style: 'max-width:min(560px,94vw);padding-top:6px;font-size:12px;line-height:1.45' });
  // 2.8.10: lớp phủ toàn panel cho 📊 Lịch hẹn (che kín tiêu đề, nút, các cột, bảng chi tiết)
  const lhOverlay = h('div', { style: 'display:none;position:absolute;inset:0;z-index:20;background:#fff;border-radius:6px;padding:8px 10px;overflow:auto;box-sizing:border-box;font-size:13px;color:#222' });
  const bar = h('div', { id: 'ctdlBar', style: 'position:fixed;z-index:2147481000;background:rgba(255,255,255,.98);border:1px solid #888;border-radius:6px;padding:6px 8px;font-size:13px;box-shadow:0 2px 8px rgba(0,0,0,.3);color:#222' }, top, tomTat, body, lhOverlay);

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
    tomTat.style.display = m === 'tt' ? '' : 'none';
    top.style.borderBottom = m === 'gon' ? '0' : '1px solid #90caf9';
    top.style.margin = m === 'gon' ? '-6px -8px -6px' : '-6px -8px 0';
    top.style.borderRadius = m === 'gon' ? '6px' : '6px 6px 0 0';

    const gonKhoa = running && m !== 'gon';
    nutGon.style.background = m === 'gon' ? '#1976d2' : '#fff';
    nutGon.style.color = m === 'gon' ? '#fff' : gonKhoa ? '#aaa' : '#0d47a1';
    nutGon.style.fontWeight = m === 'gon' ? '700' : '400';
    nutGon.style.cursor = gonKhoa ? 'not-allowed' : 'pointer';

    // Ô gộp:
    // - đang Thu gọn -> hiện đúng chế độ mở gần nhất (ui.mMo)
    // - đang Tóm tắt -> hiện "▦ Đầy đủ" (bấm để sang Đầy đủ)
    // - đang Đầy đủ -> hiện "≡ Tóm tắt" (bấm để về Tóm tắt)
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

  // ---- thanh nút ----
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

  /* =====================================================================
   * VẼ CÁC CỘT
   * ===================================================================== */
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
  const nhan = (n, nhom) => { const ng = ngoaiNguongNgay(n.d); return [n.d.rutGon ? '🗄 ' : '', (n.d.lanQuet || 1) > 1 ? '↻' + n.d.lanQuet : ''].concat(dauXN(n.d, nhom).map((x) => huy(x.t, x.mau, x.tip)), ng.length ? [huy('⚠', '#c62828', 'Ngoài ngưỡng: ' + chuNgoaiNguong(ng))] : []); };   // 2.9.0: ⚠ kết quả ngoài ngưỡng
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
      item(c3, '📈 Xu hướng XN', xemKhac === 'xuhuong', () => moXem('xuhuong'), '', 'Bảng + biểu đồ nhỏ HbA1c, TSH, Glucose… qua các lần khám');   // 2.9.0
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
    // 2.9.0: nhắc XN, lỡ hẹn, xu hướng, thống kê, ký số – hiện ở bảng chi tiết (cao hơn)
    const XEM29 = { nhacxn: veNhacXN, lohen: veLoHen, xuhuong: veXuHuong, thongke: veThongKe, kyso: veKySo };
    detail.style.maxHeight = XEM29[xemKhac] ? '62vh' : '260px';
    if (XEM29[xemKhac]) { detail.innerHTML = ''; try { detail.append(XEM29[xemKhac]()); } catch (e) { detail.append(h('div', { style: 'color:#c62828' }, '✖ ' + (e && e.message || e))); log(e); } }
    // 2.8.10: 📊 Lịch hẹn phủ toàn bộ panel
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
      // 2.8.10: ở chế độ Tóm tắt, tiêu đề chỉ còn QLBA + 📅 Ngày hẹn (bỏ Quản trị / Máy xem)
      tieuDe.textContent = '';
      tieuDe.append('⠿ QLBA');
      veTomTat();
      if (dangTai) tieuDe.append(' · ⟳');
    } else {
      tieuDe.textContent = '⠿ ' + PANEL_NAME + (xem ? ' · 👁 Máy xem' : cgs.url && cgs.quyen === 'ghi' ? ' · 🛡 Quản trị' : '') + (dangTai && ui.m !== 'du' ? ' · ⟳' : '');
    }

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

  /* =====================================================================
   * 2.8.10: ≡ TÓM TẮT – tiêu đề QLBA · 📅 Ngày hẹn
   * ===================================================================== */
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

    // Ngày hẹn đưa lên thanh tiêu đề cạnh QLBA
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
      tieuDe.append(' · 📅 ');
      if (cungNgay) tieuDe.append(hienHen(coHen[0], hens.map((x) => x.ph).join(' · ')));
      else if (hens.length === 1) tieuDe.append(hienHen(hens[0], hens[0].ph !== phongMay ? hens[0].ph : ''));
      else hens.forEach((x, i) => { if (i) tieuDe.append(h('span', { style: 'color:#888' }, ' · ')); tieuDe.append(hienHen(x, x.ph)); });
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
    // 2.8.13: mỗi thuốc 1 dòng – tên + hàm lượng · số ngày dùng · số viên (đường dùng khác "uống" → "SL n")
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
      if (n === 'COPD' || n === 'HPQ') { dong('', nhanTT(lb), 'Ngày Lấy Thuốc Gần Nhất: ' + hienNgay(moiNhat)); return; }   // 2.8.14: 2 nhóm hô hấp giữ quy tắc cũ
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
      const ov = h('div', { 'data-qlba-modal': '1', style: 'position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,.45);z-index:2147483000;display:flex;align-items:center;justify-content:center' });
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

  /* =====================================================================
   * ☰ KHÁC → 📋 DANH SÁCH ĐẦY ĐỦ (2.8.11)
   * ===================================================================== */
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

  /* =====================================================================
   * ☰ KHÁC → 📊 LỊCH HẸN
   * ===================================================================== */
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

  /* =====================================================================
   * ☰ KHÁC → QUÁ 12 THÁNG / ĐÃ XOÁ
   * ===================================================================== */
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

  /* =====================================================================
   * 🩺 XUẤT DỮ LIỆU BỆNH NHÂN
   * ===================================================================== */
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

  /* =====================================================================
   * QUÉT HIS
   * ===================================================================== */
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

  /* =====================================================================
   * 📤 XUẤT / 📥 NHẬP EXCEL
   * ===================================================================== */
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
  /* =====================================================================
   * 2.9.0: ⚙ CÀI ĐẶT NHẮC XÉT NGHIỆM + NGƯỠNG KẾT QUẢ (lưu trên máy này)
   * ===================================================================== */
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
    const ov = h('div', { 'data-qlba-modal': '1', style: 'position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,.45);z-index:2147483000;display:flex;align-items:center;justify-content:center' });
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

  /* =====================================================================
   * 2.9.0 – MỤC 1: ⏰ NHẮC XÉT NGHIỆM ĐẾN HẠN
   * ===================================================================== */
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

  /* =====================================================================
   * 2.9.0 – MỤC 2: 📅 DANH SÁCH LỠ HẸN TÁI KHÁM
   * (ngày hẹn = Ngày Lấy Thuốc Gần Nhất + số ngày thuốc, đã qua mà chưa có lượt khám mới trong dữ liệu)
   * ===================================================================== */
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

  /* =====================================================================
   * 2.9.0 – MỤC 3: 📈 XU HƯỚNG XÉT NGHIỆM TỪNG BỆNH NHÂN
   * ===================================================================== */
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

  /* =====================================================================
   * 2.9.0 – MỤC 5: 📊 THỐNG KÊ THEO THÁNG (theo nhóm và phòng P104 / P105)
   * ===================================================================== */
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

  /* =====================================================================
   * 2.9.0 – MỤC 6–12: ✍ KÝ SỐ HÀNG LOẠT TỜ ĐIỀU TRỊ
   * - Chỉ ký bằng chứng thư của CHÍNH người đang đăng nhập HIS / CA trên máy này.
   * - Người dùng phải có mặt, tick danh sách và bấm "Ký N tờ". Script KHÔNG lưu, KHÔNG gõ mật khẩu / mã PIN CA:
   *   ô mật khẩu trên popup CA còn trống thì chờ người dùng tự nhập, có nội dung rồi mới bấm nút Ký.
   * - ⚠ ID các nút bên dưới lấy theo P104 (hồ sơ "Ký tờ điều trị"); ô nào ghi "chưa có" thì người dùng gửi ID để điền.
   * ===================================================================== */
  const KY = {
    nutMoTo: '',                                   // ⚠ chưa có: nút mở tờ điều trị (để trống = bấm Ký số ngay trên trang Khám bệnh như P104)
    nutKySo: '#toolbarIdbtnKySO',                  // nút "Ký số" trên thanh công cụ (P104 B1)
    mucKyTo: '#toolbarIdgroup_2_6_CA > a',         // mục "Ký tờ điều trị" trong menu Ký số (P104 B2)
    nutKyCA: '#btnKyCa',                           // nút Ký trên popup CA (P104 B3)
    khungCA: { id: 'divCALOGINifmView', src: 'CA_LOGIN_FORM' },
    nutOK: '#alertify-ok',                         // nút OK hộp thoại HIS
    chuThanhCong: ['thanh cong', 'da ky'],
    chuXacNhan: ['ban co muon ky', 'ban co chac', 'xac nhan ky'],
    chuLoi: ['loi', 'that bai', 'khong thanh cong', 'het han', 'het phien', 'chua dang nhap', 'sai ma pin', 'sai mat khau', 'khong tim thay chung thu', 'khong ket noi'],
    hostTep: ['onehealth2.vncare.vn'],
    choCA: 180000,        // chờ popup CA + người dùng nhập PIN (ms)
    choKetQua: 90000,     // chờ HIS báo kết quả sau khi bấm Ký (ms)
    choTep: 12000,        // chờ file PDF sau khi ký (ms) – 2.9.1: CA tự mở link onehealth2 …/jasper/….pdf
    nghi: 1500,           // nghỉ giữa 2 tờ (ms)
  };
  const KYLS_KEY = 'qlba.kyLS.v1', HDT_KEY = 'qlba.hangDoiTep.v1', HDT_TOI_DA = 30, HDT_MB = 20;
  const ky = { ds: [], loc: { tu: '', den: '', nhom: null }, kq: [], dangChay: false, log: [], canhBao: '' };
  const kyLog = (s) => { const d = new Date(); ky.log.push(pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()) + ' ' + s); if (ky.log.length > 800) ky.log.splice(0, 200); log('[ký] ' + s); };
  const coChu = (t, ds) => { const s = ' ' + boDau(t).replace(/[^A-Z0-9 ]/g, ' ').replace(/\s+/g, ' ') + ' '; return ds.some((x) => s.includes(' ' + boDau(x) + ' ')); };
  const docKyLS = () => { const x = readJSON(KYLS_KEY, {}) || {}, moc = Date.now() - 60 * 86400000; let doi = false; Object.keys(x).forEach((k) => { if (!(x[k] && x[k].luc > moc)) { delete x[k]; doi = true; } }); if (doi) writeJSON(KYLS_KEY, x); return x; };
  const ghiKyLS = (id, o) => { const x = docKyLS(); x[id] = Object.assign({ luc: Date.now() }, o); writeJSON(KYLS_KEY, x); };
  const qsHien = (s) => { if (!s) return null; for (const d of allDocs()) for (const n of d.querySelectorAll(s)) if (vis(n)) return n; return null; };

  // ---- Hộp thoại HIS (alertify) đang hiện ----
  function alertHien() {
    for (const d of allDocs()) for (const b of d.querySelectorAll(KY.nutOK)) {
      if (!vis(b) || b.closest('.alertify-hidden')) continue;
      const m = d.querySelector('.alertify-message');
      return { nut: b, chu: m ? String(m.textContent).replace(/\s+/g, ' ').trim() : '' };
    }
    return null;
  }

  // ---- Đọc lưới bệnh nhân trang Khám bệnh ----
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
    return new Set(cungTen.map((p) => p.k)).size === 1 ? cungTen : [];   // lưới không có ngày sinh: chỉ nhận khi tên là duy nhất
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
      const ngay = isoTuChu(motCot(tr, COT_NGAY)) || mot;   // không có cột ngày: dùng ngày HIS đang lọc (nếu Từ = Đến)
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

  // ---- Móc vào trang HIS để bắt file PDF sinh ra sau khi ký (chạy trong ngữ cảnh trang) ----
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
    // giữ blob lâu hơn trong lúc đang bắt (HIS hay huỷ ngay sau khi bấm tải)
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
    // liên kết tải tạo bằng mã (không gắn vào trang) rồi phát sự kiện click (kiểu FileSaver)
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

  // ---- Lấy nội dung tệp đã bắt ----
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

  // ---- Hàng đợi tải lên Google Drive ----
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

  // ---- Bấm mục menu con (theo cách P104) ----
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

  // Chờ popup CA → bấm Ký (chỉ khi ô PIN không trống) → chờ HIS báo kết quả / có tệp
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

  // 2.9.1: chỉ lấy file PDF (bản chính có chữ ký số), lưu nguyên bản; không lưu .html, không tự dựng PDF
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
    await bamDongBN(tr, { ten: x.ten, ma: '' });   // đối chiếu theo tên (cột mã trên lưới có thể khác nhãn Mã BN)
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

  /* =====================================================================
   * MENU / GỘP / XOÁ / HỘP THOẠI
   * ===================================================================== */
  let ctxMenu = null;
  function dongNgoai(e) { if (ctxMenu && !ctxMenu.contains(e.target)) dongMenu(); }
  function dongMenu() { if (ctxMenu) { ctxMenu.remove(); ctxMenu = null; } document.removeEventListener('mousedown', dongNgoai, true); }
  function moMenu(x, y, items) {
    dongMenu();
    ctxMenu = h('div', { 'data-qlba-modal': '1', style: 'position:fixed;left:' + x + 'px;top:' + y + 'px;z-index:2147483001;background:#fff;border:1px solid #888;border-radius:4px;box-shadow:0 2px 8px rgba(0,0,0,.3);font-size:13px;min-width:200px;color:#222' },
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
      const ov = h('div', { 'data-qlba-modal': '1', style: 'position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,.45);z-index:2147483000;display:flex;align-items:center;justify-content:center' });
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

  /* =====================================================================
   * ☁ GOOGLE SHEET
   * ===================================================================== */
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
      else if (quanTri && cu && cu.gs !== chuKy(bn, cu, g.id)) { /* giữ dữ liệu chưa gửi */ }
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

  /* =====================================================================
   * 🔎 TỰ TÌM BỆNH NHÂN + 2.8.10: TỰ THU VỀ TÓM TẮT KHI MỞ POPUP HIS
   * ===================================================================== */
  const anhChon = () => { const r = docNhanBN(); return r.ten ? [r.ma, r.ten, r.ns, r.bhyt, r.dc].join('|') : ''; };
  let anhCu = '', anhCho = '', dangTim = false, truocPopup = false;

  const coPopupHIS = () => {
    for (const d of allDocs()) {
      for (const el of d.querySelectorAll('.modal.in, .modal.show, .ui-dialog')) {
        if (el.closest && (el.closest('#ctdlBar') || el.closest('[data-qlba-modal="1"]'))) continue;
        if (vis(el)) return true;
      }
    }
    return false;
  };

  const moTomTat = () => {
    if (ui.m === 'gon' && !running) { ui.m = 'tt'; ui.mMo = 'tt'; ui.c = false; saveUI(); apCheDo(); }
  };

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
      moTomTat(); render();
      say('⚠ ' + r.ten + (r.ns ? ' (' + r.ns + ')' : '') + ': có ' + cung.length + ' người cùng tên + ngày sinh trong dữ liệu – không tự chọn. Đề nghị TRA THÔNG TIN TRỰC TIẾP trên HIS rồi bấm chọn đúng người.', '#c62828');
      return;
    }
    const k = cung[0] || null, bn = k ? docBN(k) : null;
    if (!bn) {
      ttBN = { chuaCo: '🔎 ' + r.ten + (r.ns ? ' · ' + r.ns : '') + ' – chưa có dữ liệu.' };
      moTomTat(); render();
      say('🔎 ' + r.ten + (r.ns ? ' (' + r.ns + ')' : '') + ' – chưa có trong dữ liệu.', '#e65100');
      return;
    }
    const nhoms = coKhoa(k).filter((n) => ngayCuaNhom(bn, n).length);
    if (!nhoms.length) {
      ttBN = { chuaCo: '🔎 ' + r.ten + ' – chưa có lần lấy thuốc nào.' };
      moTomTat(); render();
      say('🔎 ' + r.ten + ' – chưa có lần lấy thuốc nào.', '#e65100');
      return;
    }
    const moiNhat = (n) => ngayCuaNhom(bn, n).sort().slice(-1)[0];
    const nIcd = nhomTuChanDoan(r.chanDoan);
    const nhom = nhoms.includes(nIcd) ? nIcd : nhoms.includes(sel.nhom) ? sel.nhom : nhoms.sort((a, b) => moiNhat(b).localeCompare(moiNhat(a)))[0];
    sel = { nhom, bn: k, ngay: moiNhat(nhom), loai: null }; tim = ''; xemKhac = null; moRong = false; hetCap2 = false; ttBN = { k };
    moTomTat(); render();
    colsBox.querySelectorAll('[data-on="1"]').forEach((e) => { try { e.scrollIntoView({ block: 'nearest' }); } catch (_) {} });
    const khac = nhoms.filter((n) => n !== nhom).map(nhanNhom);
    say('🔎 Đã tìm thấy ' + bn.ten + ' · ' + nhanNhom(nhom) + ' · lần gần nhất ' + hienNgay(sel.ngay) + (khac.length ? ' · còn có ở: ' + khac.join(', ') : ''), '#2e7d32');
  }

  setInterval(async () => {
    // 2.8.10: khi vừa mở popup khác trên HIS -> tự thu về Tóm tắt (không ép nếu người dùng tự bấm Đầy đủ sau đó)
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

  document.body.appendChild(bar);
  apQuyenNhom();
  // 2.9.0: gửi lại tệp đã ký đang chờ lên Google Drive (lúc mở trang và mỗi 5 phút)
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
