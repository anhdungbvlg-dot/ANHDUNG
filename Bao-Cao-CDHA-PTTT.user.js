// ==UserScript==
// @name         Báo Cáo CĐHA - PTTT
// @namespace    https://baocaobvbacgiang.vncare.vn/bao-cao-cdha-pttt
// @version      0.2.1
// @updateURL    https://raw.githubusercontent.com/anhdungbvlg-dot/ANHDUNG/main/Bao-Cao-CDHA-PTTT.user.js
// @downloadURL  https://raw.githubusercontent.com/anhdungbvlg-dot/ANHDUNG/main/Bao-Cao-CDHA-PTTT.user.js
// @description  Trang báo cáo thống kê VNPT HIS: chọn ngày, xuất bảng đếm số ca CĐHA theo tên dịch vụ kèm số tiền và danh sách ca, hoặc xuất đủ dữ liệu Sổ CĐHA / Sổ thủ thuật.
// @author       ANHDUNG
// @match        https://baocaobvbacgiang.vncare.vn/dreport/report/ReportList*
// @run-at       document-idle
// @grant        none
// ==/UserScript==
// Script độc lập: chỉ chạy ở trang báo cáo thống kê, không chạy ở trang HIS, không dùng chung cài đặt với script nào khác.
// Chỉ lưu trên máy này: kiểu chọn ngày, báo cáo đã tích, vị trí bảng. Dữ liệu HIS trả về chỉ xử lý trong trình duyệt rồi bỏ, không lưu, không gửi đi đâu.
//
// 0.2.1 (2026-12-27):
//  • Xuất rút gọn: thêm bảng tính tiền theo mẫu (Số ca được TT, Số tiền/ca, Tổng tiền, 25%), để dạng công thức.
//  • Xuất rút gọn: thêm danh sách các ca được đếm ngay dưới bảng (10 cột, xếp theo dịch vụ) → file có thông tin bệnh nhân, giữ cẩn thận.
//  • Bỏ ⚙ Bộ lọc: luôn dùng bộ lọc mặc định của trang (lấy đủ dữ liệu).
// 0.2.0 (2026-12-27):
//  • Chỉ còn Sổ CĐHA và Sổ thủ thuật (bỏ sổ X-quang, sổ có mã máy, sổ phẫu thuật, bồi dưỡng PTTT).
//  • Xuất rút gọn (Sổ CĐHA): đếm số ca của 6 dịch vụ, chỉ tính ca từ 5 phòng gửi, cộng cả quãng ngày đã chọn. File không có thông tin bệnh nhân.
//    Ca chưa có Ngày thực hiện → không đếm, ghi rõ số ca. Thiếu cột, số dòng lệch "Tổng số" của HIS, sai khoảng ngày → báo và dừng.
//  • Xuất đủ dữ liệu: nguyên file HIS trả về. Sổ thủ thuật hiện chỉ có kiểu này.
// 0.1.0 (2026-12-27): bản đầu.

(function () {
  'use strict';
  const CH = {
    "ma": "cdha-pttt",
    "ten": "Báo Cáo CĐHA - PTTT",
    "ban": "0.2.1",
    "mau": "#0b5394",
    "lech": 0,
    "baoCao": [
      {
        "nhom": "Báo cáo",
        "ma": "NTU048_SOCHANDOANHINHANH2_46840",
        "ten": "Sổ CĐHA",
        "goc": "07. Sổ chẩn đoán hình ảnh - YTE BGG",
        "file": "So-CDHA",
        "rutGon": true
      },
      {
        "nhom": "Báo cáo",
        "ma": "NGT010_SOTHUTHUAT_12BV01_QD4069_A3_46840",
        "ten": "Sổ thủ thuật",
        "goc": "04. Sổ thủ thuật BGG-YENTHE",
        "file": "So-thu-thuat"
      }
    ]
  };

  // Bảng đếm rút gọn của Sổ CĐHA: tên ghi đúng như cột "Nơi gửi" và cột "Yêu cầu" của HIS
  const PHONG_DEM = ['Nội 1', 'Nội 5', 'Nhi 1 C207', 'Phòng Huyết áp', 'Phòng Tiểu đường'];
  // tyLe: phần số ca được thanh toán (0.1 = 10%); gia: số tiền thanh toán cho 1 ca (đồng)
  const DV_DEM = [
    { ten: 'Đo lưu huyết não', tyLe: 0.1, gia: 15000 },
    { ten: 'Siêu âm Doppler tim', tyLe: 1, gia: 15000 },
    { ten: 'Nội soi thực quản, dạ dày, tá tràng', tyLe: 1, gia: 34500 },
    { ten: 'Siêu âm Doppler tim, van tim', tyLe: 1, gia: 15000 },
    { ten: 'Nội soi đại trực tràng toàn bộ ống mềm không sinh thiết', tyLe: 1, gia: 39500 },
    { ten: 'Nội soi đại tràng sigma không sinh thiết', tyLe: 1, gia: 39500 },
  ];
  const PHAN_TT = 0.25;                                // cột "Số tiền 25%"

  // ===================== TIỆN ÍCH =====================
  const KHOA_LUU = 'bctk.' + CH.ma + '.v1';          // chỉ lưu: kiểu chọn ngày, báo cáo đã tích, vị trí bảng (không lưu dữ liệu BN, không lưu phiên)
  const nghi = (ms) => new Promise((r) => setTimeout(r, ms));
  const so2 = (n) => String(n).padStart(2, '0');
  const chuNgay = (d) => so2(d.getDate()) + '/' + so2(d.getMonth() + 1) + '/' + d.getFullYear();
  const gon = (s) => String(s == null ? '' : s).normalize('NFC').replace(/\s+/g, ' ').trim();
  const boDau = (s) => gon(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();
  const tien = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const gonTen = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  class DungHan extends Error {}                      // lỗi phải dừng cả lượt (hết phiên, trang chặn khung giờ)
  class NguoiDung extends Error {}                    // bạn bấm Dừng

  const luu = (() => {
    let v = {};
    try { v = JSON.parse(localStorage.getItem(KHOA_LUU) || '{}') || {}; } catch (_) { v = {}; }
    if (typeof v !== 'object' || Array.isArray(v)) v = {};
    v = { ky: v.ky, tich: Array.isArray(v.tich) ? v.tich : [], vt: v.vt, thu: !!v.thu };   // bỏ bộ lọc đã lưu của bản cũ
    return { v, ghi() { try { localStorage.setItem(KHOA_LUU, JSON.stringify(v)); return true; } catch (_) { return false; } } };
  })();

  function docNgay(s) {                               // '1/12/2026', '01122026' → Date; sai → null
    s = String(s || '').trim();
    const m = /^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})$/.exec(s) || /^(\d{2})(\d{2})(\d{4})$/.exec(s);
    if (!m) return null;
    const d = new Date(+m[3], +m[2] - 1, +m[1]);
    return d.getFullYear() === +m[3] && d.getMonth() === +m[2] - 1 && d.getDate() === +m[1] ? d : null;
  }
  const KY = {
    homnay: ['Hôm nay', (y, m, d) => [new Date(y, m, d), new Date(y, m, d)]],
    homqua: ['Hôm qua', (y, m, d) => [new Date(y, m, d - 1), new Date(y, m, d - 1)]],
    tuannay: ['Tuần này', (y, m, d) => { const t = (new Date(y, m, d).getDay() + 6) % 7; return [new Date(y, m, d - t), new Date(y, m, d)]; }],
    thangnay: ['Tháng này', (y, m, d) => [new Date(y, m, 1), new Date(y, m, d)]],
    thangtruoc: ['Tháng trước', (y, m) => [new Date(y, m - 1, 1), new Date(y, m, 0)]],
  };
  const tinhKy = (k) => { const n = new Date(); return KY[k][1](n.getFullYear(), n.getMonth(), n.getDate()); };

  // ===================== TRANG BÁO CÁO =====================
  // Cột trong _paramData của trang: 0 mã ô, 1 tên hiện, 5 kiểu dữ liệu, 9 tên trường
  const trangSanSang = () => typeof window.selReport === 'function' && typeof window.getParamToServer === 'function' && window.jQuery && window.jsonrpc && window.jsonrpc.AjaxJson && !!document.querySelector('a[href^="javascript:selReport"]');
  const coBaoCao = (ma) => [...document.querySelectorAll('a[href^="javascript:selReport"]')].some((a) => a.getAttribute('href').includes("'" + ma + "'"));
  const oCua = (p) => document.getElementById('parCtl' + p[0]);
  const dangMo = () => (window._reportData && window._reportData.report_code) || '';

  function hanPhien() {                               // giờ hết phiên ghi trong mã đăng nhập của trang; không đọc được → null
    try {
      const p = String(window.jsonrpc.AjaxJson.getUUID()).split('.')[1];
      const e = JSON.parse(atob(p.replace(/-/g, '+').replace(/_/g, '/'))).exp;
      return e ? new Date(e * 1000) : null;
    } catch (_) { return null; }
  }
  function kiemPhien() {
    const h = hanPhien();
    if (h && h <= new Date()) throw new DungHan('Hết phiên đăng nhập. Mở lại trang báo cáo từ HIS rồi chạy tiếp.');
  }

  // Trang hay dùng alert() khi lỗi: trong lúc script thao tác thì ghi lại nội dung thay vì để hộp thoại chặn màn hình
  async function ghiAlert(viec) {
    const cu = window.alert, loi = [];
    window.alert = (m) => { loi.push(gonTen(m)); };
    try { const kq = await viec(loi); if (loi.length) throw new Error('Trang báo: ' + loi.join(' / ')); return kq; }
    finally { window.alert = cu; }
  }

  async function moBaoCao(r) {
    kiemPhien();
    if (!coBaoCao(r.ma)) throw new Error('Tài khoản này không có báo cáo này trong danh sách.');
    try { window.selReport(r.ma); }
    catch (e) { throw new DungHan('Trang không mở được báo cáo (thường do hết phiên đăng nhập). Mở lại trang từ HIS rồi thử lại.'); }
    if (dangMo() !== r.ma || !Array.isArray(window._paramData) || !window._paramData.length || !oCua(window._paramData[0])) throw new Error('Trang chưa hiện ô lọc của báo cáo này.');
    if (window.isLockTime) {
      const d = window._reportData;
      throw new DungHan('Báo cáo đang bị chặn theo khung giờ' + (d.LOCK_TIME_FROM ? ' ' + d.LOCK_TIME_FROM + '–' + d.LOCK_TIME_TO : '') + '. Chờ hết giờ chặn rồi chạy lại.');
    }
  }

  function datNgay(tu, den) {
    const o = { tungay: null, denngay: null };
    window._paramData.forEach((p) => { if (!/^adD(ate|BTimeStamp)$/.test(p[5])) return; const m = /(tungay|denngay)$/i.exec(p[9]); if (m) o[m[1].toLowerCase()] = p; });
    if (!o.tungay || !o.denngay || !oCua(o.tungay) || !oCua(o.denngay)) throw new Error('Không thấy ô Từ ngày / Đến ngày.');
    const gio = (p, g) => (p[5] === 'adDBTimeStamp' ? ' ' + g : '');
    const a = chuNgay(tu) + gio(o.tungay, '00:00:00'), b = chuNgay(den) + gio(o.denngay, '23:59:59');
    oCua(o.tungay).value = a; oCua(o.denngay).value = b;
    return () => oCua(o.tungay).value === a && oCua(o.denngay).value === b;
  }

  // Script luôn xuất với bộ lọc mặc định; ô nào đang chọn khác mặc định thì trả về tên ô để dừng
  const oKhacMacDinh = () => window._paramData.filter((p) => { const o = oCua(p); if (!o || o.tagName !== 'SELECT') return false; const ds = [...o.selectedOptions]; return o.multiple ? ds.length > 0 : ds.length > 0 && ds[0].value !== '-1'; }).map((p) => gonTen(p[1]));

  // ===================== XUẤT FILE =====================
  function diaChiXuat() {                             // đúng địa chỉ nút "Kết xuất XLSX" của trang gọi
    if (!window.validateParam()) throw new Error('Trang báo ô lọc không hợp lệ.');
    const id = window._reportData.report_id, loai = (document.getElementById('hdGroupId') || {}).value === '99' ? 'HMIS' : 'NORMAL';
    return (window.url_report || '../') + 'report/parameter/ParamBuilder?type=' + loai + '&report_id=' + id + '&filetype=xlsx&reportParam=' + window.getParamToServer(id) + '&uuid=' + window.jsonrpc.AjaxJson.getUUID();
  }
  const HET_PHIEN = /hết phiên|phiên (làm việc|đăng nhập)|đăng nhập lại|session (is )?(expired|timeout)|token (is )?(expired|invalid)|unauthorized/i;

  async function taiFile(url, tinHieu) {
    let r;
    try { r = await fetch(url, { signal: tinHieu }); }
    catch (e) { if (tinHieu.aborted) throw new NguoiDung('Đã dừng.'); throw new Error('Không kết nối được máy chủ báo cáo.'); }
    if (r.status === 401 || r.status === 403) throw new DungHan('Máy chủ từ chối (mã ' + r.status + '), thường do hết phiên đăng nhập. Mở lại trang từ HIS.');
    let buf;
    try { buf = await r.arrayBuffer(); } catch (e) { if (tinHieu.aborted) throw new NguoiDung('Đã dừng.'); throw new Error('Tải dở dang, mất kết nối.'); }
    const b = new Uint8Array(buf), dau = [...b.slice(0, 4)].map((x) => x.toString(16).padStart(2, '0')).join('');
    if (r.ok && dau === '504b0304') return { buf, duoi: 'xlsx' };
    if (r.ok && dau === 'd0cf11e0') return { buf, duoi: 'xls' };
    const chu = gonTen(new TextDecoder().decode(b.slice(0, 20000)).replace(/<(script|style|title)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' '));
    if (HET_PHIEN.test(chu)) throw new DungHan('Hết phiên đăng nhập. Mở lại trang báo cáo từ HIS rồi chạy tiếp.');
    if (!b.length) throw new Error('Máy chủ trả về file rỗng' + (r.ok ? '.' : ' (mã ' + r.status + ').'));
    throw new Error('Máy chủ không trả về file Excel (mã ' + r.status + ')' + (chu ? ': ' + chu.slice(0, 120) : '.'));
  }

  async function demDong(buf) {                       // số dòng có chữ trong file (kể cả dòng tiêu đề); không đếm được → null
    try {
      if (typeof DecompressionStream === 'undefined' || buf.byteLength > 15e6) return null;
      const d = new DataView(buf), b = new Uint8Array(buf), day = Math.max(0, b.length - 65557);
      let e = b.length - 22; while (e >= day && d.getUint32(e, true) !== 0x06054b50) e--;
      if (e < day) return null;
      let p = d.getUint32(e + 16, true), tong = 0, co = false;
      for (let i = d.getUint16(e + 10, true); i > 0 && d.getUint32(p, true) === 0x02014b50; i--) {
        const kieu = d.getUint16(p + 10, true), nen = d.getUint32(p + 20, true), thuc = d.getUint32(p + 24, true), tn = d.getUint16(p + 28, true), vt = d.getUint32(p + 42, true);
        const ten = new TextDecoder().decode(b.slice(p + 46, p + 46 + tn));
        p += 46 + tn + d.getUint16(p + 30, true) + d.getUint16(p + 32, true);
        if (!/^xl\/worksheets\/[^/]+\.xml$/.test(ten)) continue;
        if (thuc > 80e6) return null;
        const g = vt + 30 + d.getUint16(vt + 26, true) + d.getUint16(vt + 28, true), khoi = new Blob([b.slice(g, g + nen)]);
        const x = kieu === 0 ? await khoi.text() : await new Response(khoi.stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
        co = true; tong += x.split('</row>').filter((h) => /<v>[^<]|<t(?: [^>]*)?>\s*[^<\s]/.test(h)).length;
      }
      return co ? tong : null;
    } catch (_) { return null; }
  }

  function luuFile(buf, ten) {
    const u = URL.createObjectURL(new Blob([buf], { type: 'application/octet-stream' })), a = document.createElement('a');
    a.href = u; a.download = ten; a.style.display = 'none'; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 60000);
  }
  const maNgay = (d) => d.getFullYear() + so2(d.getMonth() + 1) + so2(d.getDate());
  const tenFile = (r, tu, den, duoi) => r.file + '_' + maNgay(tu) + (maNgay(tu) === maNgay(den) ? '' : '-' + maNgay(den)) + '.' + duoi;

  // ===================== ĐỌC FILE HIS =====================
  function mucZip(b) {
    const d = new DataView(b.buffer, b.byteOffset, b.byteLength), ra = {}; let e = b.length - 22; const day = Math.max(0, b.length - 65557);
    while (e >= day && d.getUint32(e, true) !== 0x06054b50) e--;
    if (e < day) throw new Error('File HIS trả về bị hỏng, xuất lại.');
    let p = d.getUint32(e + 16, true);
    for (let i = d.getUint16(e + 10, true); i > 0; i--) {
      if (d.getUint32(p, true) !== 0x02014b50) throw new Error('File HIS trả về bị hỏng, xuất lại.');
      const kieu = d.getUint16(p + 10, true), nen = d.getUint32(p + 20, true), tn = d.getUint16(p + 28, true), vt = d.getUint32(p + 42, true), g = vt + 30 + d.getUint16(vt + 26, true) + d.getUint16(vt + 28, true);
      ra[new TextDecoder().decode(b.subarray(p + 46, p + 46 + tn))] = () => { const s = new Blob([b.subarray(g, g + nen)]).stream(); return (kieu === 8 ? s.pipeThrough(new DecompressionStream('deflate-raw')) : s).pipeThrough(new TextDecoderStream()); };
      p += 46 + tn + d.getUint16(p + 30, true) + d.getUint16(p + 32, true);
    }
    return ra;
  }
  // đọc dần từng thẻ (</row>, </si>) để file cả tháng không chiếm hết bộ nhớ
  async function* tungThe(luong, dong) {
    const doc = luong.getReader(); let kho = '';
    for (;;) {
      const { done, value } = await doc.read(); if (done) return;
      kho += value; let a = 0, i; const ra = [];
      while ((i = kho.indexOf(dong, a)) >= 0) { ra.push(kho.slice(a, i)); a = i + dong.length; }
      if (a) { kho = kho.slice(a); yield ra; }
    }
  }
  const giaiMa = (s) => s.replace(/&(?:#(\d+)|#x([\da-f]+)|(lt|gt|quot|apos|amp));/gi, (_, a, b, c) => (a ? String.fromCodePoint(+a) : b ? String.fromCodePoint(parseInt(b, 16)) : { lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' }[c.toLowerCase()]));
  const chuT = (x) => { let s = '', m; const re = /<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g; while ((m = re.exec(x))) s += m[1]; return giaiMa(s); };
  function oTrongDong(x, chung, chi) {                  // 1 dòng → { AC: { v, so } }; chi = chỉ đọc các cột này
    const ra = {}, re = /<c\s([^>]*?)(\/?)>/g; let m;
    while ((m = re.exec(x))) {
      if (m[2]) continue;
      const dau = re.lastIndex, het = x.indexOf('</c>', dau); if (het >= 0) re.lastIndex = het + 4;
      const cot = /\br="([A-Z]+)\d+"/.exec(m[1]); if (chi && cot && !chi.has(cot[1])) continue;
      const than = x.slice(dau, het < 0 ? undefined : het), t = (/\bt="(\w+)"/.exec(m[1]) || [])[1] || 'n'; if (!cot) continue;
      const v = (/<v>([\s\S]*?)<\/v>/.exec(than) || [])[1];
      const g = t === 'inlineStr' ? chuT(than) : t === 's' ? chung[+v] || '' : giaiMa(v || '');
      if (g !== '') ra[cot[1]] = { v: g, so: t === 'n' };
    }
    return ra;
  }

  const chuan = (s) => gon(s).toLowerCase().replace(/\s*([,()\[\]])\s*/g, '$1');      // so tên: bỏ khác biệt khoảng trắng, hoa thường; giữ nguyên dấu
  const COT = { stt: ['STT', ['stt']], ma: ['Mã BA', ['ma ba']], sv: ['Số vào viện', ['so vao vien']], ten: ['Họ tên người bệnh', ['ho ten nguoi benh']], cd: ['Ngày chỉ định', ['ngay chi dinh']], th: ['Ngày thực hiện', ['ngay thuc hien']],
    chd: ['Chẩn đoán', ['chan doan']], noi: ['Nơi gửi', ['noi gui']], yc: ['Yêu cầu', ['yeu cau']], kq: ['Kết quả', ['ket qua']], ng: ['Người chỉ định', ['nguoi chi dinh']] };
  const ngayO = (y) => {                               // ô ngày ở đầu sổ: số ngày của Excel hoặc chữ dd/mm/yyyy
    if (y.so) { const n = Math.floor(Number(y.v)); return n > 40000 && n < 80000 ? new Date(1899, 11, 30 + n) : null; }
    const m = /(\d{1,2}\/\d{1,2}\/\d{4})/.exec(y.v); return m ? docNgay(m[1]) : null;
  };
  const tron = (n) => Math.round(n * 1e6) / 1e6;       // bỏ sai số số thực (22,1 thay vì 22,100000000000001)
  async function demCDHA(buf, tu, den, tinHieu, baoDong) {
    const zip = mucZip(new Uint8Array(buf)), chung = [];
    if (zip['xl/sharedStrings.xml']) for await (const ds of tungThe(zip['xl/sharedStrings.xml'](), '</si>')) ds.forEach((x) => chung.push(chuT(x)));
    const trang = Object.keys(zip).filter((t) => /^xl\/worksheets\/[^/]+\.xml$/.test(t)).sort((x, y) => (+(/\d+/.exec(x) || [0])[0]) - (+(/\d+/.exec(y) || [0])[0]));
    const phong = new Set(PHONG_DEM.map(chuan)), dv = new Map(DV_DEM.map((t) => [chuan(t.ten), { ten: t.ten, tyLe: t.tyLe, gia: t.gia, so: 0, ca: [] }])), gan = new Map(), ngay = [];
    const K = { dong: 0, tongHIS: null, chuaTH: 0, sttSai: false }; let cot = null, luc = Date.now();
    for (const t of trang) for await (const ds of tungThe(zip[t](), '</row>')) {
      if (tinHieu.aborted) throw new NguoiDung('Đã dừng.');
      for (const x of ds) {
        const o = oTrongDong(x, chung), cacO = Object.entries(o); if (!cacO.length) continue;
        const thu = {}; cacO.forEach(([c, y]) => { if (y.so) return; const n = boDau(y.v); Object.keys(COT).forEach((k) => { if (COT[k][1].includes(n)) thu[k] = thu[k] ? '?' : c; }); });
        if (Object.keys(thu).length >= 3) {             // dòng tiêu đề cột (có thể lặp lại)
          const thieu = Object.keys(COT).filter((k) => !thu[k] || thu[k] === '?').map((k) => '“' + COT[k][0] + '”');
          if (thieu.length) throw new Error('File HIS trả về thiếu hoặc trùng cột ' + thieu.join(', ') + '. Chưa xuất, nhờ kiểm tra lại mẫu báo cáo.');
          if (!cot && ngay.length === 2 && (+ngay[0] !== +tu || +ngay[1] !== +den)) throw new Error('File HIS trả về là của ngày ' + chuNgay(ngay[0]) + ' – ' + chuNgay(ngay[1]) + ', khác ngày đã chọn. Chưa xuất.');
          cot = thu; continue;
        }
        if (!cot) { cacO.forEach(([, y]) => { const n = ngayO(y); if (n) ngay.push(n); }); continue; }
        const v = (k) => gon(o[cot[k]] && o[cot[k]].v), stt = v('stt');
        if (!/^\d+(\.0+)?$/.test(stt)) { const m = /tổng số\s*:?\s*([\d.,]+)/i.exec(cacO.map(([, y]) => y.v).join(' ').normalize('NFC')); if (m) K.tongHIS = (K.tongHIS || 0) + Number(m[1].replace(/\D/g, '')); continue; }
        const noi = v('noi'), yc = v('yc');
        if (/^\d+$/.test(noi) && /^\d+$/.test(yc)) continue;   // hàng đánh số cột 1, 2, 7, 8…
        K.dong++; if (+stt !== K.dong) K.sttSai = true;
        const p = chuan(noi); if (!phong.has(p)) continue;
        const ten = chuan(yc), y = dv.get(ten);
        if (!y) { if (DV_DEM.some((t2) => ten.startsWith(chuan(t2.ten)))) gan.set(yc, (gan.get(yc) || 0) + 1); continue; }
        if (!v('th')) { K.chuaTH++; continue; }
        y.so++; y.ca.push(['ma', 'sv', 'ten', 'cd', 'chd', 'noi', 'yc', 'kq', 'ng'].map(v));
      }
      if (Date.now() - luc > 120) { baoDong(K.dong); await nghi(0); luc = Date.now(); }
    }
    if (!cot) throw new Error('Không thấy bảng số liệu trong file HIS trả về. Chưa xuất.');
    if (K.tongHIS != null && K.tongHIS !== K.dong) throw new Error('Đọc được ' + tien(K.dong) + ' ca nhưng HIS ghi Tổng số ' + tien(K.tongHIS) + '. Chưa xuất, thử xuất lại.');
    K.bang = [...dv.values()]; K.tong = K.bang.reduce((a, y) => a + y.so, 0); K.gan = [...gan];
    K.ca = [].concat(...K.bang.map((y) => y.ca)); if (K.ca.length !== K.tong) throw new Error('Danh sách có ' + tien(K.ca.length) + ' ca, khác Tổng cộng ' + tien(K.tong) + '. Chưa xuất.');
    K.bang.forEach((y) => { y.caTT = tron(y.so * y.tyLe); y.tt = tron(y.caTT * y.gia); y.phan = tron(y.tt * PHAN_TT); });
    K.tt = tron(K.bang.reduce((a, y) => a + y.tt, 0)); K.phan = tron(K.bang.reduce((a, y) => a + y.phan, 0));
    return K;
  }

  const thoat = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '');
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return (b) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = t[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }; })();
  function dongZip(cac) {
    const e = new TextEncoder(), phan = [], muc = []; let vt = 0; const n = new Date(), ng = ((n.getFullYear() - 1980) << 9) | ((n.getMonth() + 1) << 5) | n.getDate(), gi = (n.getHours() << 11) | (n.getMinutes() << 5) | (n.getSeconds() >> 1);
    const dau = (ky, ds) => { const b = new Uint8Array(4 + ds.reduce((s, x) => s + x[0], 0)), d = new DataView(b.buffer); d.setUint32(0, ky, true); let p = 4; ds.forEach(([c, v]) => { if (c === 2) d.setUint16(p, v, true); else d.setUint32(p, v, true); p += c; }); return b; };
    cac.forEach(([ten, chu]) => {
      const t = e.encode(ten), b = e.encode(chu), chung = [[2, 0x800], [2, 0], [2, gi], [2, ng], [4, CRC(b)], [4, b.length], [4, b.length], [2, t.length], [2, 0]];
      const l = dau(0x04034b50, [[2, 20], ...chung]); phan.push(l, t, b);
      muc.push(dau(0x02014b50, [[2, 20], [2, 20], ...chung, [2, 0], [2, 0], [2, 0], [4, 0], [4, vt]]), t); vt += l.length + t.length + b.length;
    });
    const dai = muc.reduce((s, x) => s + x.length, 0);
    return new Blob([...phan, ...muc, dau(0x06054b50, [[2, 0], [2, 0], [2, cac.length], [2, cac.length], [4, dai], [4, vt], [2, 0]])], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
  // Cột: B STT, C Mã BA, D Số vào viện, E Họ tên, F Ngày chỉ định, G Chẩn đoán, H Nơi gửi, I Yêu cầu, J Kết quả, K Người chỉ định.
  // Bảng tính tiền ở trên dùng chung các cột này: B STT, C:E Tên dịch vụ, F Số ca, G Số ca được TT, H Số tiền/ca, I Tổng tiền, J 25%.
  function excelDem(K, tu, den) {
    const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', M = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', P = 'http://schemas.openxmlformats.org/package/2006/';
    const chu = (o, s, t) => (t === '' ? `<c r="${o}" s="${s}"/>` : `<c r="${o}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${thoat(t)}</t></is></c>`), so = (o, s, v, f) => `<c r="${o}" s="${s}">${f ? '<f>' + f + '</f>' : ''}<v>${v}</v></c>`, rong = (cot, n, s) => cot.split('').map((c) => `<c r="${c + n}" s="${s}"/>`).join('');
    const dong = (n, cao, o) => `<row r="${n}"${cao ? ` ht="${cao}" customHeight="1"` : ''}>${o}</row>`, ngang = (n, cao, s, t) => dong(n, cao, chu('B' + n, s, t) + rong('CDEFGHIJK', n, s));
    const dau = 7, cuoi = dau + K.bang.length - 1, tc = cuoi + 1, td = tc + 3, dl = td + 1, dlc = dl + Math.max(K.ca.length, 1) - 1, ten = 'Số ca theo dịch vụ', sum = (c) => `SUM(${c}${dau}:${c}${cuoi})`;
    const gioExcel = (t) => { const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/.exec(t); return m ? Date.UTC(+m[3], +m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)) / 864e5 + 25569 : null; };
    const hang = [
      ngang(2, 24, 1, 'TỔNG HỢP SỐ CA THEO TÊN DỊCH VỤ - SỔ CHẨN ĐOÁN HÌNH ẢNH'), ngang(3, 18, 2, 'Từ ngày ' + chuNgay(tu) + '   Đến ngày ' + chuNgay(den)), ngang(4, 20, 7, 'Nơi gửi: ' + PHONG_DEM.join(', ')),
      dong(6, 34, chu('B6', 3, 'STT') + chu('C6', 3, 'Tên dịch vụ') + rong('DE', 6, 3) + chu('F6', 3, 'Số ca') + chu('G6', 3, 'Số ca được TT Thủ Thuật') + chu('H6', 3, 'Số tiền được TT/Ca') + chu('I6', 3, 'Tổng tiền được TT') + chu('J6', 3, 'Số tiền ' + PHAN_TT * 100 + '%')),
      ...K.bang.map((y, i) => { const n = dau + i; return dong(n, 22, so('B' + n, 4, i + 1) + chu('C' + n, 8, y.ten) + rong('DE', n, 8) + so('F' + n, 5, y.so) + so('G' + n, y.tyLe === 1 ? 5 : 4, y.caTT, y.tyLe === 1 ? 'F' + n : `F${n}*${y.tyLe}`) + so('H' + n, 5, y.gia) + so('I' + n, 5, y.tt, `H${n}*G${n}`) + so('J' + n, 5, y.phan, `G${n}*H${n}*${PHAN_TT}`)); }),
      dong(tc, 24, chu('B' + tc, 3, 'Tổng cộng') + rong('CDE', tc, 3) + so('F' + tc, 6, K.tong, sum('F')) + chu('G' + tc, 3, 'Tổng') + rong('H', tc, 3) + so('I' + tc, 6, K.tt, sum('I')) + so('J' + tc, 6, K.phan, sum('J'))),
      ngang(td - 1, 24, 9, 'DANH SÁCH CÁC CA ĐƯỢC ĐẾM (' + tien(K.ca.length) + ' ca)'),
      dong(td, 30, ['STT', 'Mã BA', 'Số vào viện', 'Họ tên người bệnh', 'Ngày chỉ định', 'Chẩn đoán', 'Nơi gửi', 'Yêu cầu', 'Kết quả', 'Người chỉ định'].map((t, i) => chu('BCDEFGHIJK'[i] + td, 3, t)).join('')),
      ...K.ca.map((a, i) => { const n = dl + i, g = gioExcel(a[3]); return dong(n, 0, so('B' + n, 10, i + 1) + a.map((t, k) => { const o = 'CDEFGHIJK'[k] + n; return k === 3 && g != null ? so(o, 12, g) : chu(o, k < 2 || k === 3 ? 10 : 11, t); }).join('')); }),
    ].join('');
    const font = (c, dam, ng) => `<font>${dam ? '<b/>' : ''}${ng ? '<i/>' : ''}<sz val="${c}"/><name val="Times New Roman"/><family val="1"/></font>`, vien = ['left', 'right', 'top', 'bottom'].map((c) => `<${c} style="thin"><color auto="1"/></${c}>`).join('');
    const xf = (f, b, canh, nf = 0, thut = 0) => `<xf numFmtId="${nf}" fontId="${f}" fillId="0" borderId="${b}" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="${canh}" vertical="center" wrapText="1"${thut ? ' indent="1"' : ''}/></xf>`;
    const gop = [2, 3, 4, td - 1].map((n) => `B${n}:K${n}`).concat(K.bang.map((_, i) => `C${dau + i}:E${dau + i}`), 'C6:E6', `B${tc}:E${tc}`, `G${tc}:H${tc}`), rongCot = [3.4, 6.5, 16, 10, 27, 20, 32, 20, 34, 44, 23], loc = `$B$${td}:$K$${dlc}`;
    return dongZip([
      ['[Content_Types].xml', X + `<Types xmlns="${P}content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`],
      ['_rels/.rels', X + `<Relationships xmlns="${P}relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
      ['xl/workbook.xml', X + `<workbook xmlns="${M}" xmlns:r="${R}"><sheets><sheet name="${ten}" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">'${ten}'!${loc}</definedName><definedName name="_xlnm.Print_Titles" localSheetId="0">'${ten}'!$${td}:$${td}</definedName></definedNames></workbook>`],
      ['xl/_rels/workbook.xml.rels', X + `<Relationships xmlns="${P}relationships"><Relationship Id="rId1" Type="${R}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${R}/styles" Target="styles.xml"/></Relationships>`],
      ['xl/styles.xml', X + `<styleSheet xmlns="${M}"><numFmts count="1"><numFmt numFmtId="164" formatCode="dd/mm/yyyy\\ hh:mm:ss"/></numFmts><fonts count="6">${font(12)}${font(14, 1)}${font(12)}${font(12, 1)}${font(11, 0, 1)}${font(11)}</fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border>${vien}<diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="13"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>${xf(1, 0, 'center')}${xf(2, 0, 'center')}${xf(3, 1, 'center')}${xf(2, 1, 'center')}${xf(2, 1, 'center', 3)}${xf(3, 1, 'center', 3)}${xf(4, 0, 'center')}${xf(2, 1, 'left', 0, 1)}${xf(3, 0, 'center')}${xf(5, 1, 'center')}${xf(5, 1, 'left')}${xf(5, 1, 'center', 164)}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
      ['xl/worksheets/sheet1.xml', X + `<worksheet xmlns="${M}"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="B2:K${dlc}"/><sheetViews><sheetView workbookViewId="0"/></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols>${rongCot.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${hang}</sheetData><autoFilter ref="${loc.replace(/\$/g, '')}"/><mergeCells count="${gop.length}">${gop.map((g) => `<mergeCell ref="${g}"/>`).join('')}</mergeCells><printOptions horizontalCentered="1"/><pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape" fitToHeight="0"/></worksheet>`],
    ]);
  }

  // Hai script báo cáo dùng chung ô lọc của trang → mỗi lúc chỉ một script được thao tác
  const CO = 'data-bctk-dang-chay', script_khac = () => { const t = document.documentElement.getAttribute(CO); return t && t !== CH.ten ? t : ''; };
  const giuTrang = () => { if (script_khac()) return false; document.documentElement.setAttribute(CO, CH.ten); return true; };
  const nhaTrang = () => { if (document.documentElement.getAttribute(CO) === CH.ten) document.documentElement.removeAttribute(CO); };

  // ===================== BẢNG =====================
  const h = (the, thuoc, ...con) => {
    const e = document.createElement(the);
    Object.entries(thuoc || {}).forEach(([k, v]) => { if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'class') e.className = v; else if (v === true) e.setAttribute(k, ''); else if (v !== false && v != null) e.setAttribute(k, v); });
    con.flat(Infinity).forEach((c) => { if (c != null && c !== false) e.append(c); });
    return e;
  };
  const S = { ky: KY[luu.v.ky] ? luu.v.ky : 'homnay', tu: null, den: null, tich: new Set(luu.v.tich.filter((m) => CH.baoCao.some((r) => r.ma === m))), kq: {}, chay: false, dung: null, tin: '', loiTin: false, thu: !!luu.v.thu };
  if (!S.tich.size) S.tich.add(CH.baoCao[0].ma);
  [S.tu, S.den] = tinhKy(S.ky).map(chuNgay);

  const goc = h('div', { id: 'bctk-' + CH.ma }); let khung, than, bong;
  const CSS = `
    :host{all:initial} *{box-sizing:border-box}
    .k{position:fixed;z-index:2147483000;width:372px;max-width:calc(100vw - 12px);max-height:calc(100vh - 12px);display:flex;flex-direction:column;background:#fff;color:#1f2933;border:1px solid ${CH.mau};border-radius:8px;box-shadow:0 6px 24px rgba(0,0,0,.28);font:13px/1.45 Arial,Helvetica,sans-serif;overflow:hidden}
    .k.thu{width:auto}
    .d{display:flex;align-items:center;gap:8px;padding:8px 10px;background:${CH.mau};color:#fff;font-weight:bold;cursor:move;user-select:none;touch-action:none}
    .d span{flex:1;white-space:nowrap} .d small{font-weight:normal;opacity:.85} .d button{background:transparent;border:0;color:#fff;font:bold 16px/1 Arial;padding:2px 6px;cursor:pointer;border-radius:4px} .d button:hover{background:rgba(255,255,255,.2)}
    .t{padding:10px;overflow:auto} .thu .t{display:none}
    button{font:13px Arial,Helvetica,sans-serif;cursor:pointer} button:disabled{cursor:default;opacity:.5} button:focus-visible,input:focus-visible{outline:2px solid ${CH.mau};outline-offset:1px}
    .n{display:flex;flex-wrap:wrap;gap:4px;margin-bottom:8px} .n button{padding:4px 5px;font-size:12px;border:1px solid #b8c2cc;border-radius:5px;background:#fff;color:#1f2933} .n button.c{background:${CH.mau};border-color:${CH.mau};color:#fff}
    .g{display:flex;align-items:center;gap:6px;margin-bottom:8px} .g input{width:96px;padding:4px 6px;border:1px solid #b8c2cc;border-radius:5px;font:13px Arial;color:#1f2933;background:#fff} .g input.s{border-color:#c62828;background:#fff3f3}
    .h{font-weight:bold;color:${CH.mau};margin:8px 0 2px} .b{display:flex;gap:8px;align-items:flex-start;padding:6px 0;border-top:1px solid #e4e8ec} .b>input{margin:3px 0 0;width:15px;height:15px;accent-color:${CH.mau}} .b label{flex:1;min-width:0;overflow-wrap:anywhere;cursor:pointer}
    .p{display:block;font-size:12px;color:#52606d} .nc{color:#a14e00} .ok{color:#1b6e2e} .er{color:#b71c1c}
    .p{white-space:pre-line} .c1{display:flex;gap:6px;margin-top:10px} .chinh{flex:1;padding:8px;border:0;border-radius:6px;background:${CH.mau};color:#fff;font-weight:bold} .do{background:#b71c1c} .nhat{background:#fff;color:${CH.mau};border:1px solid ${CH.mau}}
    .tin{margin-top:8px;padding:6px 8px;border-radius:5px;background:#eef2f5} .tin.er{background:#fdecea} .chan{margin-top:8px;font-size:12px;color:#52606d}`;

  const bao = (t, loi) => { S.tin = t || ''; S.loiTin = !!loi; ve(); };
  const luuTich = () => { luu.v.tich = CH.baoCao.filter((r) => S.tich.has(r.ma)).map((r) => r.ma); luu.ghi(); };

  function veKQ(r) {
    const k = S.kq[r.ma]; if (!k) return null;
    return h('span', { 'data-kq': r.ma, class: 'p ' + ({ xong: 'ok', loi: 'er' }[k.t] || '') }, ({ xong: '✔ ', loi: '✖ ', chay: '⏳ ', bo: '– ' }[k.t] || '') + k.chu);
  }
  function veChinh() {
    const nhom = [...new Set(CH.baoCao.map((r) => r.nhom))], khoa = S.chay;
    const oNgay = (k, nhan) => h('input', { value: S[k], class: docNgay(S[k]) ? '' : 's', 'aria-label': nhan, placeholder: 'dd/mm/yyyy', disabled: khoa, onchange: (e) => { const d = docNgay(e.target.value); S[k] = d ? chuNgay(d) : e.target.value.trim(); S.ky = 'tu'; e.target.value = S[k]; e.target.className = d ? '' : 's'; than.querySelectorAll('.n button').forEach((b) => { b.className = ''; }); } });
    return [
      h('div', { class: 'n' }, Object.entries(KY).map(([k, v]) => h('button', { class: S.ky === k ? 'c' : '', disabled: khoa, onclick: () => { S.ky = k; [S.tu, S.den] = tinhKy(k).map(chuNgay); luu.v.ky = k; luu.ghi(); ve(); } }, v[0]))),
      h('div', { class: 'g' }, 'Từ', oNgay('tu', 'Từ ngày'), 'đến', oNgay('den', 'Đến ngày')),
      nhom.map((n) => [h('div', { class: 'h' }, n), CH.baoCao.filter((r) => r.nhom === n).map((r) => {
        const co = coBaoCao(r.ma), id = 'c-' + r.ma;
        return h('div', { class: 'b', 'data-ma': r.ma }, h('input', { type: 'checkbox', id, checked: S.tich.has(r.ma) && co, disabled: khoa || !co, onchange: (e) => { e.target.checked ? S.tich.add(r.ma) : S.tich.delete(r.ma); luuTich(); ve(); } }),
          h('label', { for: id, title: r.goc }, r.ten, !co ? h('span', { class: 'p nc' }, 'Tài khoản này không có báo cáo này') : null,
            veKQ(r)));
      })]),
      h('div', { class: 'c1' }, S.chay ? h('button', { class: 'chinh do', onclick: () => { if (S.dung) S.dung.abort(); } }, 'Dừng')
        : [h('button', { class: 'chinh', id: 'rut', title: 'Đếm số ca theo tên dịch vụ (Sổ CĐHA)', disabled: khoa || !CH.baoCao.some((r) => r.rutGon && S.tich.has(r.ma) && coBaoCao(r.ma)), onclick: () => chay('rut') }, 'Xuất rút gọn'),
          h('button', { class: 'chinh nhat', id: 'du', title: 'Nguyên file HIS trả về, có thông tin bệnh nhân', disabled: khoa || !CH.baoCao.some((r) => S.tich.has(r.ma) && coBaoCao(r.ma)), onclick: () => chay('du') }, 'Xuất đủ dữ liệu')]),
    ];
  }
  function ve() {
    khung.classList.toggle('thu', S.thu);
    bong.querySelector('#thu').textContent = S.thu ? '▢' : '–'; bong.querySelector('#thu').title = S.thu ? 'Mở bảng' : 'Thu gọn';
    const cuon = than.scrollTop, han = hanPhien(), dangO = bong.activeElement && bong.activeElement.id;
    than.replaceChildren(...[veChinh(), S.tin ? h('div', { class: 'tin' + (S.loiTin ? ' er' : ''), role: 'status' }, S.tin) : null,
      h('div', { class: 'chan' }, han ? 'Phiên đăng nhập của trang dùng đến ' + so2(han.getHours()) + ':' + so2(han.getMinutes()) + (chuNgay(han) === chuNgay(new Date()) ? '' : ' ngày ' + chuNgay(han)) : '')].flat(Infinity).filter(Boolean));
    than.scrollTop = cuon; if (dangO && !bong.activeElement) { const o = bong.getElementById(dangO); if (o) o.focus(); }
    giuTrongManHinh();
  }

  // ----- vị trí bảng -----
  function giuTrongManHinh() {
    const r = khung.getBoundingClientRect(), x = Math.max(6, Math.min(r.left, innerWidth - r.width - 6)), y = Math.max(6, Math.min(r.top, innerHeight - r.height - 6));
    if (Math.abs(x - r.left) > 0.5 || Math.abs(y - r.top) > 0.5) { khung.style.left = x + 'px'; khung.style.top = y + 'px'; }
  }
  function keoTha(dau) {
    let g = null;
    dau.addEventListener('pointerdown', (e) => { if (e.target.closest('button') || e.button) return; const r = khung.getBoundingClientRect(); g = [e.clientX - r.left, e.clientY - r.top]; dau.setPointerCapture(e.pointerId); });
    dau.addEventListener('pointermove', (e) => { if (!g) return; khung.style.left = e.clientX - g[0] + 'px'; khung.style.top = e.clientY - g[1] + 'px'; });
    const tha = () => { if (!g) return; g = null; giuTrongManHinh(); const r = khung.getBoundingClientRect(); luu.v.vt = [Math.round(r.left), Math.round(r.top)]; luu.ghi(); };
    dau.addEventListener('pointerup', tha); dau.addEventListener('pointercancel', tha);
  }

  // ===================== THAO TÁC =====================
  async function motBaoCao(r, tu, den, dung, kieu) {
    const conChay = () => { if (dung.signal.aborted) throw new NguoiDung('Đã dừng.'); }; conChay(); S.kq[r.ma] = { t: 'chay', chu: 'đang mở báo cáo…' }; ve(); await nghi(30);
    const url = await ghiAlert(async (loi) => {
      await moBaoCao(r);
      const dungNgay = datNgay(tu, den); conChay();
      if (loi.length) return '';
      // đối chiếu lần cuối: đúng báo cáo, đúng ngày, bộ lọc mặc định thì mới xuất
      if (dangMo() !== r.ma) throw new Error('Trang vừa chuyển sang báo cáo khác, chưa xuất. Đừng bấm báo cáo khác khi script đang chạy.');
      if (!dungNgay()) throw new Error('Ô ngày trên trang không khớp ngày đã chọn, chưa xuất.');
      const khac = oKhacMacDinh(); if (khac.length) throw new Error('Ô lọc ' + khac.map((x) => '“' + x + '”').join(', ') + ' trên trang đang khác mặc định, chưa xuất. Bấm xuất lại.');
      return diaChiXuat();
    });
    const luc = Date.now(), dem = () => { const s = Math.round((Date.now() - luc) / 1000); S.kq[r.ma] = { t: 'chay', chu: 'đang chờ máy chủ xuất… ' + (s < 60 ? s + ' giây' : Math.floor(s / 60) + ' phút ' + (s % 60) + ' giây') }; const o = than.querySelector('[data-kq="' + r.ma + '"]'); if (o) o.textContent = '⏳ ' + S.kq[r.ma].chu; };
    dem(); let dh = setInterval(dem, 1000);
    try {
      if (kieu === 'rut') {
        const f = await taiFile(url, dung.signal); clearInterval(dh); dh = 0;
        if (f.duoi !== 'xlsx') throw new Error('HIS trả về file kiểu cũ (.xls), chưa đếm được. Dùng Xuất đủ dữ liệu.');
        const ghi = (n) => { S.kq[r.ma] = { t: 'chay', chu: 'đang đếm… ' + tien(n) + ' ca' }; const o = than.querySelector('[data-kq="' + r.ma + '"]'); if (o) o.textContent = '⏳ ' + S.kq[r.ma].chu; };
        const K = await demCDHA(f.buf, tu, den, dung.signal, ghi), ten = tenFile({ file: r.file + '-rut-gon' }, tu, den, 'xlsx');
        luuFile(await excelDem(K, tu, den).arrayBuffer(), ten);
        S.kq[r.ma] = { t: 'xong', chu: ten + '\nĐếm được ' + tien(K.tong) + ' ca (trong ' + tien(K.dong) + ' ca của sổ), kèm danh sách:\n' + K.bang.map((y) => '• ' + y.ten + ': ' + tien(y.so)).join('\n')
          + '\nTổng tiền được TT: ' + tien(K.tt) + ' đ; 25%: ' + tien(K.phan) + ' đ'
          + (K.chuaTH ? '\n⚠ ' + tien(K.chuaTH) + ' ca chưa có Ngày thực hiện, không đếm.' : '') + (K.gan.length ? '\n⚠ Tên gần giống, không đếm: ' + K.gan.map((y) => y[0] + ' (' + tien(y[1]) + ')').join('; ') + '.' : '')
          + (K.tongHIS == null ? '\n⚠ File HIS không có dòng Tổng số nên chưa đối chiếu được số ca.' : '') + (K.sttSai ? '\n⚠ STT trong sổ không liên tục, nên đối chiếu lại với HIS.' : '') };
        return;
      }
      const f = await taiFile(url, dung.signal), n = f.duoi === 'xlsx' ? await demDong(f.buf) : null, ten = tenFile(r, tu, den, f.duoi);
      luuFile(f.buf, ten);
      S.kq[r.ma] = { t: 'xong', chu: ten + ' (' + Math.max(1, Math.round(f.buf.byteLength / 1024)) + ' KB' + (n == null ? '' : ', ' + n + ' dòng có chữ, kể cả tiêu đề') + ')' };
    } finally { clearInterval(dh); }
  }

  async function chay(kieu) {
    if (S.chay) return;
    if (KY[S.ky]) [S.tu, S.den] = tinhKy(S.ky).map(chuNgay);      // trang mở qua đêm thì "Hôm nay" vẫn đúng ngày
    const tu = docNgay(S.tu), den = docNgay(S.den), tich = CH.baoCao.filter((r) => S.tich.has(r.ma) && coBaoCao(r.ma)), ds = tich.filter((r) => kieu !== 'rut' || r.rutGon);
    if (!tu || !den) return bao('Ngày chưa đúng. Gõ theo dạng 27/12/2026.', true);
    if (tu > den) return bao('“Từ ngày” đang sau “đến ngày”.', true);
    if (!ds.length) return bao('Chưa tích báo cáo nào.', true);
    if (!giuTrang()) return bao('“' + script_khac() + '” đang chạy. Chờ chạy xong rồi bấm lại.', true);
    S.chay = true; S.dung = new AbortController(); S.kq = {}; ds.forEach((r) => { S.kq[r.ma] = { t: 'bo', chu: 'chờ đến lượt' }; }); bao('');
    const boQua = tich.filter((r) => !ds.includes(r)); boQua.forEach((r) => { S.kq[r.ma] = { t: 'bo', chu: 'chưa có mẫu rút gọn, bỏ qua (dùng Xuất đủ dữ liệu)' }; });
    let xong = 0, vi = ''; const loi = [];
    try {
      for (const r of ds) {
        try { await motBaoCao(r, tu, den, S.dung, kieu); xong++; await nghi(900); }
        catch (e) {
          S.kq[r.ma] = { t: 'loi', chu: e.message }; loi.push(r.ten);
          if (e instanceof DungHan || e instanceof NguoiDung) { vi = e.message; break; }
          console.error('[' + CH.ten + '] ' + r.ten + ':', e.message);
        }
      }
    } finally {
      ds.forEach((r) => { if (S.kq[r.ma].t === 'bo') S.kq[r.ma].chu = 'chưa chạy'; });
      S.chay = false; S.dung = null; nhaTrang();
      bao('Xuất được ' + xong + '/' + ds.length + ' báo cáo.' + (vi ? ' ' + vi : loi.length ? ' Lỗi: ' + loi.join('; ') + '.' : ''), !!(vi || loi.length));
    }
  }

  // ===================== KHỞI ĐỘNG =====================
  async function batDau() {
    for (let i = 0; i < 120 && !trangSanSang(); i++) await nghi(500);
    if (!trangSanSang() || document.getElementById(goc.id)) return;
    bong = goc.attachShadow({ mode: 'open' });
    const dau = h('div', { class: 'd' }, h('span', {}, CH.ten + ' ', h('small', {}, CH.ban)), h('button', { id: 'thu', onclick: () => { S.thu = !S.thu; luu.v.thu = S.thu; luu.ghi(); ve(); } }, '–'));
    than = h('div', { class: 't' }); khung = h('div', { class: 'k', role: 'region', 'aria-label': CH.ten }, dau, than);
    bong.append(h('style', {}, CSS), khung); document.body.appendChild(goc);
    const vt = Array.isArray(luu.v.vt) && luu.v.vt.every(Number.isFinite) ? luu.v.vt : null;
    khung.style.left = '0px'; khung.style.top = '0px'; ve();
    const r = khung.getBoundingClientRect();
    khung.style.left = (vt ? vt[0] : innerWidth - r.width - 14 - (CH.lech || 0)) + 'px'; khung.style.top = (vt ? vt[1] : innerHeight - r.height - 14) + 'px'; giuTrongManHinh();
    keoTha(dau); window.addEventListener('resize', giuTrongManHinh);
  }
  batDau();
})();
