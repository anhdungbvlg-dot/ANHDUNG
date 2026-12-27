// ==UserScript==
// @name         Báo Cáo Doanh Thu - C79a
// @namespace    https://baocaobvbacgiang.vncare.vn/bao-cao-doanh-thu-c79a
// @version      0.2.3
// @updateURL    https://raw.githubusercontent.com/anhdungbvlg-dot/ANHDUNG/main/Bao-Cao-Doanh-Thu-C79a.user.js
// @downloadURL  https://raw.githubusercontent.com/anhdungbvlg-dot/ANHDUNG/main/Bao-Cao-Doanh-Thu-C79a.user.js
// @description  Trang báo cáo thống kê VNPT HIS: chọn ngày, xuất file Excel tổng tiền theo từng bác sĩ khám (rút gọn) hoặc nguyên file HIS (đủ dữ liệu).
// @author       ANHDUNG
// @match        https://baocaobvbacgiang.vncare.vn/dreport/report/ReportList*
// @run-at       document-idle
// @grant        none
// ==/UserScript==
// Script độc lập: chỉ chạy ở trang báo cáo thống kê, không chạy ở trang HIS, không dùng chung cài đặt với script nào khác.
// Chỉ lưu trên máy này: kiểu chọn ngày và vị trí bảng. Dữ liệu HIS trả về chỉ xử lý trong trình duyệt rồi bỏ, không lưu, không gửi đi đâu.
//
// 0.2.3 (2026-12-27):
//  • Hai nút: Xuất rút gọn (bảng tổng tiền theo bác sĩ) và Xuất đủ dữ liệu (nguyên file HIS, có thông tin bệnh nhân).
//  • Xuất rút gọn chỉ tính 28 bác sĩ trong danh sách; bác sĩ ngoài danh sách có phát sinh tiền → không vào file, bảng ghi tên và số tiền.
// 0.2.2 (2026-12-27):
//  • HIS để trống Đơn giá hoặc Số lượng → tính 0 đ và chạy tiếp (trước đây dừng cả báo cáo); bảng ghi số dòng, loại dịch vụ, STT để tra.
//  • Ô có chữ nhưng không phải số → vẫn dừng, liệt kê các dòng lỗi trong một lần chạy.
// 0.2.1 (2026-12-27):
//  • Chỉ cộng 6 loại dịch vụ: Khám bệnh, Xét nghiệm, Chẩn đoán hình ảnh, Thăm dò chức năng, Phẫu thuật, Thủ thuật.
//  • Cộng cả quãng ngày đã chọn, mỗi bác sĩ một dòng. Bác sĩ không có dịch vụ thuộc 6 loại này thì không đưa vào file.
//  • File ghi rõ các loại đã tính; bảng ghi các loại không tính kèm số tiền để đối chiếu.
// 0.2.0 (2026-12-27):
//  • Bảng chỉ còn chọn ngày và nút Xuất Doanh Thu.
//  • Lấy báo cáo "doanh thu theo bác sĩ chỉ định BL" (tất cả khoa, đã thu và chưa thu), cộng Số lượng × Đơn giá theo cột "Bác sỹ khám".
//  • File xuất: STT, Bác sỹ khám, Tổng tiền; mỗi bác sĩ một dòng, tiền cao xếp trước, có dòng Tổng cộng. Không có thông tin bệnh nhân.
//  • Thiếu cột, số tiền không đọc được, sai khoảng ngày → báo và dừng. Dòng có ngày huỷ → không cộng, ghi rõ số dòng.
//  • Bỏ mẫu C79a và doanh thu mẫu HNĐV (tên script, link cập nhật giữ nguyên để cài đè 0.1.0).
// 0.1.0 (2026-12-27): bản đầu.

(function () {
  'use strict';
  const TEN = 'Báo Cáo Doanh Thu', BAN = '0.2.3', MAU = '#1b6e4b', MA_BC = 'BC_SLDTBS_42620';
  const TIEU_DE = 'BÁO CÁO CHI TIẾT DỊCH VỤ THEO KHOA BÁC SĨ CHỈ ĐỊNH';
  // Các loại dịch vụ được tính, ghi đúng như cột "Loại dịch vụ" của HIS. Loại khác không cộng, chỉ báo số tiền trên bảng.
  const LOAI_TINH = ['Khám bệnh', 'Xét nghiệm', 'Chẩn đoán hình ảnh', 'Thăm dò chức năng', 'Phẫu thuật', 'Thủ thuật'];

  // 28 bác sĩ được tính. Kho GitHub công khai nên chỉ lưu mã băm của họ tên; so tên đúng cả dấu, riêng kiểu gõ "Hòa/Hoà", "Thúy/Thuý" coi là một.
  const BS_TINH = new Set([
    'd36f703c8f413621', '9ead86e02ea4c6f9', '192a7e820c821963', '8b8858b69273950f',
    '8a40f2e18ba6567e', '940b9ca9d764bbe4', 'b573e630f017c87f', '1c7d7d31eeee7d08',
    '21644abfe2256cba', '9b53c05db4b51e15', '0b040137c9ac8720', '782d19e39dccf4b1',
    '75a35e2dcdd8590e', 'fed6340734f4799d', 'a86c3e195b0250db', '5b416c428220a0ef',
    'efc20705d1102ee8', '2f729f664a6a792c', '42f32496d9b212e4', '5ef7100f97f829f6',
    '4ad6448f620b6f6f', 'ab094e8eb52f76aa', 'bead39160ab1ce39', '311f9b592e07335d',
    '2af73f4ca5dc37ad', 'd66376ed533dc3c4', '8d4850e807c061ee', '351c123b6ca70323',
  ]);

  // ===================== TIỆN ÍCH =====================
  const KHOA_LUU = 'bctk.doanhthu-c79a.v1';
  const nghi = (ms) => new Promise((r) => setTimeout(r, ms));
  const so2 = (n) => String(n).padStart(2, '0');
  const chuNgay = (d) => so2(d.getDate()) + '/' + so2(d.getMonth() + 1) + '/' + d.getFullYear();
  const maNgay = (d) => d.getFullYear() + so2(d.getMonth() + 1) + so2(d.getDate());
  const gon = (s) => String(s == null ? '' : s).normalize('NFC').replace(/\s+/g, ' ').trim();
  const boDau = (s) => gon(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();
  const tien = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  class NguoiDung extends Error {}

  const luu = (() => {
    let v = {}; try { v = JSON.parse(localStorage.getItem(KHOA_LUU) || '{}') || {}; } catch (_) { v = {}; }
    v = { ky: v.ky, vt: v.vt, thu: !!v.thu };          // bỏ bộ lọc, danh sách tích của 0.1.0
    return { v, ghi() { try { localStorage.setItem(KHOA_LUU, JSON.stringify(v)); } catch (_) {} } };
  })();

  function docNgay(s) {                                 // '1/12/2026', '01122026' → Date; sai → null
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
  const coBaoCao = () => [...document.querySelectorAll('a[href^="javascript:selReport"]')].some((a) => a.getAttribute('href').includes("'" + MA_BC + "'"));
  const trangSanSang = () => typeof window.selReport === 'function' && typeof window.getParamToServer === 'function' && window.jQuery && window.jsonrpc && window.jsonrpc.AjaxJson && !!document.querySelector('a[href^="javascript:selReport"]');
  const oCua = (p) => document.getElementById('parCtl' + p[0]);
  function hanPhien() {
    try {
      const p = String(window.jsonrpc.AjaxJson.getUUID()).split('.')[1], e = JSON.parse(atob(p.replace(/-/g, '+').replace(/_/g, '/'))).exp;
      return e ? new Date(e * 1000) : null;
    } catch (_) { return null; }
  }
  const HET = 'Hết phiên đăng nhập. Mở lại trang báo cáo từ HIS rồi xuất lại.';
  const HET_PHIEN = /hết phiên|phiên (làm việc|đăng nhập)|đăng nhập lại|session (is )?(expired|timeout)|token (is )?(expired|invalid)|unauthorized/i;

  // Mở báo cáo với bộ lọc mặc định (tất cả khoa, đã thu và chưa thu), đặt ngày, trả về địa chỉ lệnh Kết xuất XLSX của trang
  function lenhXuat(tu, den) {
    const h = hanPhien(); if (h && h <= new Date()) throw new Error(HET);
    if (!coBaoCao()) throw new Error('Tài khoản này không có báo cáo doanh thu theo bác sĩ chỉ định BL.');
    const cu = window.alert, loi = []; window.alert = (m) => { loi.push(gon(m)); };   // trang báo lỗi bằng alert: ghi lại, không để chặn màn hình
    try {
      try { window.selReport(MA_BC); } catch (_) { throw new Error('Trang không mở được báo cáo, thường do hết phiên đăng nhập. Mở lại trang từ HIS rồi thử lại.'); }
      const ds = window._paramData, bc = window._reportData || {};
      if (bc.report_code !== MA_BC || !Array.isArray(ds) || !ds.length || !oCua(ds[0])) throw new Error('Trang chưa hiện ô lọc của báo cáo.');
      if (window.isLockTime) throw new Error('Báo cáo đang bị chặn theo khung giờ' + (bc.LOCK_TIME_FROM ? ' ' + bc.LOCK_TIME_FROM + '–' + bc.LOCK_TIME_TO : '') + '. Chờ hết giờ chặn rồi xuất lại.');
      const o = {};
      ds.forEach((p) => { const m = /(tungay|denngay)$/i.exec(p[9]); if (m && /^adD(ate|BTimeStamp)$/.test(p[5])) o[m[1].toLowerCase()] = p; });
      if (!o.tungay || !o.denngay) throw new Error('Không thấy ô Từ ngày / Đến ngày.');
      oCua(o.tungay).value = chuNgay(tu) + (o.tungay[5] === 'adDBTimeStamp' ? ' 00:00:00' : '');
      oCua(o.denngay).value = chuNgay(den) + (o.denngay[5] === 'adDBTimeStamp' ? ' 23:59:59' : '');
      const hopLe = window.validateParam();
      if (loi.length) throw new Error('Trang báo: ' + loi.join(' / '));
      if (!hopLe) throw new Error('Trang báo ô lọc không hợp lệ.');
      const loai = (document.getElementById('hdGroupId') || {}).value === '99' ? 'HMIS' : 'NORMAL';
      return (window.url_report || '../') + 'report/parameter/ParamBuilder?type=' + loai + '&report_id=' + bc.report_id + '&filetype=xlsx&reportParam=' + window.getParamToServer(bc.report_id) + '&uuid=' + window.jsonrpc.AjaxJson.getUUID();
    } finally { window.alert = cu; }
  }

  async function taiFile(url, tinHieu) {
    let r, b;
    try { r = await fetch(url, { signal: tinHieu }); b = new Uint8Array(await r.arrayBuffer()); }
    catch (_) { if (tinHieu.aborted) throw new NguoiDung('Đã dừng.'); throw new Error('Mất kết nối với máy chủ báo cáo. Thử lại, hoặc chọn khoảng ngày ngắn hơn.'); }
    if (r.status === 401 || r.status === 403) throw new Error(HET);
    if (r.ok && b[0] === 0x50 && b[1] === 0x4b && b[2] === 3 && b[3] === 4) return b;
    const chu = gon(new TextDecoder().decode(b.slice(0, 20000)).replace(/<(script|style|title)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' '));
    if (HET_PHIEN.test(chu)) throw new Error(HET);
    throw new Error(b.length ? 'Máy chủ không trả về file Excel (mã ' + r.status + ')' + (chu ? ': ' + chu.slice(0, 120) : '.') : 'Máy chủ trả về file rỗng.');
  }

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
  // số kiểu HIS: '58.600,00'; dạng khác (vd '58,600.00') → null để không cộng sai
  function docSo(o) {
    if (!o) return null;
    if (o.so) { const n = Number(o.v); return Number.isFinite(n) ? n : null; }
    const s = o.v.trim(); return /^-?(\d{1,3}(\.\d{3})+|\d+)(,\d{1,2})?$/.test(s) ? Number(s.replace(/\./g, '').replace(',', '.')) : null;
  }

  const TINH = new Set(LOAI_TINH.map(boDau));
  const chuanTen = (t) => { const D = /[\u0300\u0301\u0303\u0309\u0323]/g; return gon(t).toLowerCase().normalize('NFD').split(' ').map((w) => w.replace(D, '') + (w.match(D) || []).join('')).join(' '); };   // đưa dấu thanh về cuối tiếng
  async function trongDS(ten) {
    if (!ten) return false;
    const b = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('bctk-doanhthu|' + chuanTen(ten))));
    return BS_TINH.has([...b.slice(0, 8)].map((x) => x.toString(16).padStart(2, '0')).join(''));
  }
  const COT = { stt: ['STT', ['stt']], loai: ['Loại dịch vụ', ['loai dich vu']], ten: ['Bác sỹ khám', ['bac sy kham', 'bac si kham']], sl: ['Số lượng', ['so luong']], dg: ['Đơn giá', ['don gia']], huy: ['Ngày hủy', ['ngay huy']] };
  async function tongHop(b, tu, den, tinHieu, baoDong) {
    const zip = mucZip(b), chung = [];
    if (zip['xl/sharedStrings.xml']) for await (const ds of tungThe(zip['xl/sharedStrings.xml'](), '</si>')) ds.forEach((x) => chung.push(chuT(x)));
    const trang = Object.keys(zip).filter((t) => /^xl\/worksheets\/[^/]+\.xml$/.test(t)).sort((x, y) => (+(/\d+/.exec(x) || [0])[0]) - (+(/\d+/.exec(y) || [0])[0]));
    let can = null, luc = Date.now(); const nguoi = new Map(), bo = new Map(), ngoai = new Map(), coDS = new Map(), K = { dong: 0, tinh: 0, bo: [], trong: { dong: 0, cot: new Set(), loai: new Map(), stt: [] }, loi: { dong: 0, chu: [] }, huy: 0, tienHuy: 0, sttSai: false, bs: [], tong: 0 }; let cot = null;
    for (const t of trang) for await (const ds of tungThe(zip[t](), '</row>')) {
      if (tinHieu.aborted) throw new NguoiDung('Đã dừng.');
      for (const x of ds) {
        let o = can ? oTrongDong(x, chung, can) : null;  // dòng số liệu (có STT là số) chỉ cần đọc 5 cột; còn lại đọc cả dòng để nhận tiêu đề cột
        if (!o || !o[cot.stt] || !/^\d/.test(o[cot.stt].v.trim())) o = oTrongDong(x, chung);
        const cacO = Object.entries(o); if (!cacO.length) continue;
        // dòng tiêu đề cột (có thể lặp lại ở mỗi trang)
        const thu = {}; cacO.forEach(([c, y]) => { if (y.so) return; const n = boDau(y.v); Object.keys(COT).forEach((k) => { if (COT[k][1].includes(n)) thu[k] = thu[k] ? '?' : c; }); });
        if (Object.keys(thu).length >= 3) {
          const thieu = Object.keys(COT).filter((k) => !thu[k] || thu[k] === '?').map((k) => '“' + COT[k][0] + '”');
          if (thieu.length) throw new Error('File HIS trả về thiếu hoặc trùng cột ' + thieu.join(', ') + '. Chưa xuất, nhờ kiểm tra lại mẫu báo cáo.');
          cot = thu; can = new Set(Object.values(thu)); continue;
        }
        if (!cot) {                                     // phần đầu file: đối chiếu khoảng ngày
          const m = /từ ngày\s*:?\s*(\d{1,2}\/\d{1,2}\/\d{4})[\s\S]*?đến ngày\s*:?\s*(\d{1,2}\/\d{1,2}\/\d{4})/i.exec(cacO.map(([, y]) => y.v).join(' ').normalize('NFC'));
          if (m && (+docNgay(m[1]) !== +tu || +docNgay(m[2]) !== +den)) throw new Error('File HIS trả về là của ngày ' + m[1] + ' – ' + m[2] + ', khác ngày đã chọn. Chưa xuất.');
          continue;
        }
        const stt = o[cot.stt] && /^\d+(\.0+)?$/.test(o[cot.stt].v.trim()) ? +o[cot.stt].v : 0, ten = gon(o[cot.ten] && o[cot.ten].v);
        if (!stt) { if (o[cot.dg] && docSo(o[cot.dg]) != null && ten) throw new Error('File HIS có dòng ghi tiền của “' + ten + '” nhưng không có STT. Chưa xuất, nhờ kiểm tra lại mẫu báo cáo.'); continue; }
        K.dong++; if (stt !== K.dong) K.sttSai = true;
        const sl = docSo(o[cot.sl]), dg = docSo(o[cot.dg]), loai = gon(o[cot.loai] && o[cot.loai].v);
        if (!TINH.has(boDau(loai))) {                   // loại không tính: chỉ ghi lại số tiền để báo
          const y = bo.get(loai) || { ten: loai || '(HIS không ghi loại)', t4: 0, dong: 0 }; y.dong++; if (sl != null && dg != null) y.t4 += Math.round(sl * 100) * Math.round(dg * 100); bo.set(loai, y); continue;
        }
        if (!coDS.has(ten)) coDS.set(ten, await trongDS(ten));
        if (!coDS.get(ten)) {                           // bác sĩ ngoài danh sách: không cộng, chỉ ghi lại số tiền để báo
          const y = ngoai.get(ten) || { ten: ten || '(HIS không ghi bác sĩ khám)', t4: 0 }; y.t4 += Math.round((sl || 0) * 100) * Math.round((dg || 0) * 100); ngoai.set(ten, y); continue;
        }
        K.tinh++;
        const oTrong = [cot.sl, cot.dg].map((c) => !o[c] || !o[c].v.trim());
        [[sl, 'sl'], [dg, 'dg']].forEach(([v, k], n) => { if (v == null && !oTrong[n]) { K.loi.dong++; if (K.loi.chu.length < 8) K.loi.chu.push('STT ' + stt + ' ' + COT[k][0] + ' “' + o[cot[k]].v.trim().slice(0, 20) + '”'); } });
        const t4 = Math.round((sl || 0) * 100) * Math.round((dg || 0) * 100), nh = o[cot.huy] ? o[cot.huy].v.trim() : '';   // tính bằng số nguyên (phần vạn đồng) để không lệch làm tròn
        if (nh && !/^0?1\/0?1\/0001/.test(nh)) { K.huy++; K.tienHuy += t4 / 1e4; continue; }
        if (oTrong[0] || oTrong[1]) { const g = K.trong; g.dong++; if (oTrong[0]) g.cot.add(COT.sl[0]); if (oTrong[1]) g.cot.add(COT.dg[0]); g.loai.set(loai, (g.loai.get(loai) || 0) + 1); if (g.stt.length < 6) g.stt.push(stt); }
        const y = nguoi.get(ten) || { ten, t4: 0, dong: 0 }; y.t4 += t4; y.dong++; nguoi.set(ten, y);
      }
      if (Date.now() - luc > 120) { baoDong(K.dong); await nghi(0); luc = Date.now(); }
    }
    if (!cot) throw new Error('Không thấy bảng số liệu trong file HIS trả về. Chưa xuất.');
    if (K.loi.dong) throw new Error(tien(K.loi.dong) + ' ô không đọc được thành số: ' + K.loi.chu.join('; ') + (K.loi.dong > K.loi.chu.length ? '; …' : '') + '. Chưa xuất.');
    K.bs = [...nguoi.values()].map((y) => ({ ten: y.ten, dong: y.dong, tien: Math.round(y.t4 / 1e4) })).sort((x, y) => y.tien - x.tien || x.ten.localeCompare(y.ten, 'vi'));
    K.tong = K.bs.reduce((s, y) => s + y.tien, 0);
    K.ngoai = [...ngoai.values()].map((y) => ({ ten: y.ten, tien: y.t4 / 1e4 })).sort((x, y) => y.tien - x.tien);
    K.bo = [...bo.values()].map((y) => ({ ten: y.ten, dong: y.dong, tien: y.t4 / 1e4 })).sort((x, y) => y.tien - x.tien);
    return K;
  }

  // ===================== TẠO FILE EXCEL THEO MẪU =====================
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
  function taoExcel(K, tu, den) {
    const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', M = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', P = 'http://schemas.openxmlformats.org/package/2006/';
    const chu = (o, s, t) => `<c r="${o}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${thoat(t)}</t></is></c>`, so = (o, s, v, f) => `<c r="${o}" s="${s}">${f ? '<f>' + f + '</f>' : ''}<v>${v}</v></c>`, rong = (o, s) => `<c r="${o}" s="${s}"/>`;
    const dong = (n, cao, o) => `<row r="${n}" ht="${cao}" customHeight="1">${o}</row>`, dau = 9, cuoi = dau + K.bs.length - 1, tc = cuoi + 1, ten = 'Doanh thu theo bác sĩ';
    const hang = [
      dong(5, 24, chu('B5', 1, TIEU_DE) + rong('C5', 1) + rong('D5', 1)),
      dong(6, 18, chu('B6', 2, 'Từ ngày ' + chuNgay(tu) + '   Đến ngày ' + chuNgay(den)) + rong('C6', 2) + rong('D6', 2)),
      dong(7, 30, chu('B7', 7, 'Loại dịch vụ: ' + LOAI_TINH.join(', ')) + rong('C7', 7) + rong('D7', 7)),
      dong(8, 30, chu('B8', 3, 'STT') + chu('C8', 3, 'Bác sỹ khám') + chu('D8', 3, 'Tổng tiền')),
      ...K.bs.map((y, i) => dong(dau + i, 20, so('B' + (dau + i), 4, i + 1) + chu('C' + (dau + i), 4, y.ten) + so('D' + (dau + i), 5, y.tien))),
      dong(tc, 24, chu('B' + tc, 3, 'Tổng cộng') + rong('C' + tc, 3) + so('D' + tc, 6, K.tong, `SUM(D${dau}:D${cuoi})`)),
    ].join('');
    const font = (c, dam, ng) => `<font>${dam ? '<b/>' : ''}${ng ? '<i/>' : ''}<sz val="${c}"/><name val="Times New Roman"/><family val="1"/></font>`, vien = ['left', 'right', 'top', 'bottom'].map((c) => `<${c} style="thin"><color auto="1"/></${c}>`).join('');
    const xf = (f, b, ngang, nf = 0) => `<xf numFmtId="${nf}" fontId="${f}" fillId="0" borderId="${b}" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="${ngang}" vertical="center" wrapText="1"${ngang === 'right' ? ' indent="1"' : ''}/></xf>`;
    return dongZip([
      ['[Content_Types].xml', X + `<Types xmlns="${P}content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`],
      ['_rels/.rels', X + `<Relationships xmlns="${P}relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
      ['xl/workbook.xml', X + `<workbook xmlns="${M}" xmlns:r="${R}"><sheets><sheet name="${ten}" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm.Print_Titles" localSheetId="0">'${ten}'!$8:$8</definedName></definedNames></workbook>`],
      ['xl/_rels/workbook.xml.rels', X + `<Relationships xmlns="${P}relationships"><Relationship Id="rId1" Type="${R}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${R}/styles" Target="styles.xml"/></Relationships>`],
      ['xl/styles.xml', X + `<styleSheet xmlns="${M}"><fonts count="5">${font(11)}${font(14, 1)}${font(11)}${font(12, 1)}${font(10, 0, 1)}</fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border>${vien}<diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="8"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>${xf(1, 0, 'center')}${xf(2, 0, 'center')}${xf(3, 1, 'center')}${xf(2, 1, 'center')}${xf(2, 1, 'right', 3)}${xf(3, 1, 'right', 3)}${xf(4, 0, 'center')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
      ['xl/worksheets/sheet1.xml', X + `<worksheet xmlns="${M}"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="B5:D${tc}"/><sheetViews><sheetView workbookViewId="0"/></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols><col min="1" max="1" width="3.4" customWidth="1"/><col min="2" max="2" width="14" customWidth="1"/><col min="3" max="3" width="50" customWidth="1"/><col min="4" max="4" width="23.5" customWidth="1"/></cols><sheetData>${hang}</sheetData><mergeCells count="4"><mergeCell ref="B5:D5"/><mergeCell ref="B6:D6"/><mergeCell ref="B7:D7"/><mergeCell ref="B${tc}:C${tc}"/></mergeCells><printOptions horizontalCentered="1"/><pageMargins left="0.5" right="0.5" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="portrait" fitToHeight="0"/></worksheet>`],
    ]);
  }
  function luuFile(blob, ten) {
    const u = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = u; a.download = ten; a.style.display = 'none'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000);
  }

  // ===================== BẢNG =====================
  // Cùng trang có thể có script báo cáo khác: mỗi lúc chỉ một script thao tác ô lọc; script kia đang đặt bộ lọc thì bảng này tạm ẩn
  const CO = 'data-bctk-dang-chay', CO_SUA = 'data-bctk-dang-sua', dangBan = () => document.documentElement.getAttribute(CO);
  const h = (the, thuoc, ...con) => {
    const e = document.createElement(the);
    Object.entries(thuoc || {}).forEach(([k, v]) => { if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (v === true) e.setAttribute(k, ''); else if (v !== false && v != null) e.setAttribute(k, v); });
    con.flat(Infinity).forEach((c) => { if (c != null && c !== false) e.append(c); });
    return e;
  };
  const S = { ky: KY[luu.v.ky] ? luu.v.ky : 'homnay', dung: null }, goc = h('div', { id: 'bctk-doanhthu-c79a' }), E = {}; let khung;
  const CSS = `
    :host{all:initial} *{box-sizing:border-box}
    .k{position:fixed;z-index:2147483000;width:372px;max-width:calc(100vw - 12px);background:#fff;color:#1f2933;border:1px solid ${MAU};border-radius:8px;box-shadow:0 6px 24px rgba(0,0,0,.28);font:13px/1.45 Arial,Helvetica,sans-serif;overflow:hidden}
    .k.thu{width:auto} .thu .t{display:none}
    .d{display:flex;align-items:center;gap:8px;padding:8px 10px;background:${MAU};color:#fff;font-weight:bold;cursor:move;user-select:none;touch-action:none}
    .d span{flex:1;white-space:nowrap} .d small{font-weight:normal;opacity:.85} .d button{background:transparent;border:0;color:#fff;font:bold 16px/1 Arial;padding:2px 6px;cursor:pointer;border-radius:4px} .d button:hover{background:rgba(255,255,255,.2)}
    .t{padding:10px} button{font:13px Arial,Helvetica,sans-serif;cursor:pointer} button:disabled{cursor:default;opacity:.5} button:focus-visible,input:focus-visible{outline:2px solid ${MAU};outline-offset:1px}
    .n{display:flex;flex-wrap:wrap;gap:4px;margin-bottom:8px} .n button{padding:4px 5px;font-size:12px;border:1px solid #b8c2cc;border-radius:5px;background:#fff;color:#1f2933} .n button.c{background:${MAU};border-color:${MAU};color:#fff}
    .g{display:flex;align-items:center;gap:6px;margin-bottom:10px} .g input{width:96px;padding:4px 6px;border:1px solid #b8c2cc;border-radius:5px;font:13px Arial;color:#1f2933;background:#fff} .g input.s{border-color:#c62828;background:#fff3f3}
    .chinh{width:100%;padding:9px;border:0;border-radius:6px;background:${MAU};color:#fff;font-weight:bold;font-size:14px} .do{background:#b71c1c} .nhat{background:#fff;color:${MAU};border:1px solid ${MAU}} .c1{display:flex;gap:6px} [hidden]{display:none}
    .tin{margin-top:8px;padding:6px 8px;border-radius:5px;background:#eef2f5;overflow-wrap:anywhere;white-space:pre-line;max-height:260px;overflow:auto} .tin.er{background:#fdecea;color:#b71c1c} .tin.ok{background:#e8f5ec;color:#1b5e2a} .tin:empty{display:none}`;
  const bao = (t, kieu) => { E.tin.textContent = t || ''; E.tin.className = 'tin' + (kieu ? ' ' + kieu : ''); giuTrongManHinh(); };
  function veNgay() {
    E.ky.forEach((b) => { b.className = b.dataset.k === S.ky ? 'c' : ''; b.disabled = !!S.dung; });
    [E.tu, E.den].forEach((o) => { o.className = docNgay(o.value) ? '' : 's'; o.disabled = !!S.dung; });
    E.rut.hidden = E.du.hidden = !!S.dung; E.dung.hidden = !S.dung;
  }
  const datKy = (k) => { S.ky = k; const [a, b] = tinhKy(k); E.tu.value = chuNgay(a); E.den.value = chuNgay(b); veNgay(); };
  function giuTrongManHinh() {
    const r = khung.getBoundingClientRect(); if (!r.width) return;
    khung.style.left = Math.max(6, Math.min(r.left, innerWidth - r.width - 6)) + 'px'; khung.style.top = Math.max(6, Math.min(r.top, innerHeight - r.height - 6)) + 'px';
  }
  function keoTha(dau) {
    let g = null;
    dau.addEventListener('pointerdown', (e) => { if (e.target.closest('button') || e.button) return; const r = khung.getBoundingClientRect(); g = [e.clientX - r.left, e.clientY - r.top]; dau.setPointerCapture(e.pointerId); });
    dau.addEventListener('pointermove', (e) => { if (g) { khung.style.left = e.clientX - g[0] + 'px'; khung.style.top = e.clientY - g[1] + 'px'; } });
    const tha = () => { if (!g) return; g = null; giuTrongManHinh(); const r = khung.getBoundingClientRect(); luu.v.vt = [Math.round(r.left), Math.round(r.top)]; luu.ghi(); };
    dau.addEventListener('pointerup', tha); dau.addEventListener('pointercancel', tha);
  }

  async function xuat(kieu) {
    if (S.dung) return;
    if (KY[S.ky]) datKy(S.ky);                          // trang mở qua đêm thì "Hôm nay" vẫn đúng ngày
    const tu = docNgay(E.tu.value), den = docNgay(E.den.value);
    if (!tu || !den) return bao('Ngày chưa đúng. Gõ theo dạng 27/12/2026.', 'er');
    if (tu > den) return bao('“Từ ngày” đang sau “đến ngày”.', 'er');
    if (dangBan()) return bao('“' + dangBan() + '” đang chạy. Chờ chạy xong rồi bấm lại.', 'er');
    document.documentElement.setAttribute(CO, TEN); S.dung = new AbortController(); veNgay(); bao('Đang mở báo cáo…');
    const luc = Date.now(), dem = () => { const s = Math.round((Date.now() - luc) / 1000); bao('Đang chờ HIS trả số liệu… ' + (s < 60 ? s + ' giây' : Math.floor(s / 60) + ' phút ' + (s % 60) + ' giây')); }; let dh = 0;
    try {
      await nghi(30); const url = lenhXuat(tu, den); dem(); dh = setInterval(dem, 1000);
      const b = await taiFile(url, S.dung.signal); clearInterval(dh);
      const quang = maNgay(tu) + (+tu === +den ? '' : '-' + maNgay(den));
      if (kieu === 'du') { const t = 'Doanh-Thu-day-du_' + quang + '.xlsx'; luuFile(new Blob([b]), t); return bao('Đã xuất ' + t + ' (' + tien(Math.max(1, b.length / 1024)) + ' KB), nguyên file HIS.\nFile có thông tin bệnh nhân, giữ cẩn thận.', 'ok'); }
      bao('Đang cộng số liệu…');
      const K = await tongHop(b, tu, den, S.dung.signal, (n) => bao('Đang cộng số liệu… ' + tien(n) + ' dòng'));
      const bo = K.huy ? '\nKhông cộng ' + tien(K.huy) + ' dòng có ngày huỷ (' + tien(K.tienHuy) + ' đ).' : '';
      const g = K.trong, thieu = g.dong ? '\n⚠ ' + tien(g.dong) + ' dòng HIS không ghi ' + [...g.cot].join(' / ') + ', tính 0 đ: ' + [...g.loai].sort((x, y) => y[1] - x[1]).map((x) => x[0] + ' ' + tien(x[1])).join(', ') + ' (STT ' + g.stt.join(', ') + (g.dong > g.stt.length ? ', …' : '') + ').' : '';
      const nd = K.ngoai.slice(0, 15), con = K.ngoai.slice(15), ngoaiDS = K.ngoai.length ? '\nNgoài danh sách, không tính: ' + nd.map((y) => y.ten + ' ' + tien(y.tien) + ' đ').join('; ') + (con.length ? '; và ' + con.length + ' người nữa ' + tien(con.reduce((a, y) => a + y.tien, 0)) + ' đ' : '') + '.' : '';
      const khong = ngoaiDS + (K.bo.length ? '\nKhông tính: ' + K.bo.map((y) => y.ten + ' ' + tien(y.tien) + ' đ').join('; ') + '.' : '');
      if (!K.bs.length) return bao((K.dong ? 'Không có dịch vụ cần tính của các bác sĩ trong danh sách trong khoảng ngày này' : 'Không có số liệu trong khoảng ngày này') + ', không tạo file.' + thieu + bo + khong);
      const ten = 'Doanh-Thu-Bac-Si_' + quang + '.xlsx';
      luuFile(taoExcel(K, tu, den), ten);
      bao('Đã xuất ' + ten + '\n' + K.bs.length + ' bác sĩ, tổng ' + tien(K.tong) + ' đ (cộng ' + tien(K.tinh - K.huy) + ' trong ' + tien(K.dong) + ' dòng HIS).' + thieu + bo + khong + (K.sttSai ? '\nSTT trong file HIS không liên tục, nên đối chiếu lại với HIS.' : ''), 'ok');
    } catch (e) { bao(e instanceof NguoiDung ? 'Đã dừng, chưa xuất file.' : e.message, e instanceof NguoiDung ? '' : 'er'); }
    finally { clearInterval(dh); S.dung = null; if (dangBan() === TEN) document.documentElement.removeAttribute(CO); veNgay(); }
  }

  // ===================== KHỞI ĐỘNG =====================
  async function batDau() {
    for (let i = 0; i < 120 && !trangSanSang(); i++) await nghi(500);
    if (!trangSanSang() || document.getElementById(goc.id)) return;
    const bong = goc.attachShadow({ mode: 'open' }), nut = h('button', { id: 'thu', onclick: () => { luu.v.thu = !luu.v.thu; luu.ghi(); thuGon(); } });
    const thuGon = () => { khung.classList.toggle('thu', luu.v.thu); nut.textContent = luu.v.thu ? '▢' : '–'; nut.title = luu.v.thu ? 'Mở bảng' : 'Thu gọn'; giuTrongManHinh(); };
    const dau = h('div', { class: 'd' }, h('span', {}, TEN + ' ', h('small', {}, BAN)), nut);
    E.ky = Object.entries(KY).map(([k, v]) => h('button', { 'data-k': k, onclick: () => { datKy(k); luu.v.ky = k; luu.ghi(); } }, v[0]));
    const oNgay = (nhan) => h('input', { 'aria-label': nhan, placeholder: 'dd/mm/yyyy', onchange: (e) => { const d = docNgay(e.target.value); if (d) e.target.value = chuNgay(d); S.ky = 'tu'; veNgay(); } });
    E.tu = oNgay('Từ ngày'); E.den = oNgay('Đến ngày'); E.rut = h('button', { id: 'rut', class: 'chinh', title: 'Tổng tiền theo từng bác sĩ, theo mẫu', onclick: () => xuat('rut') }, 'Xuất rút gọn'); E.du = h('button', { id: 'du', class: 'chinh nhat', title: 'Nguyên file HIS trả về, có thông tin bệnh nhân', onclick: () => xuat('du') }, 'Xuất đủ dữ liệu'); E.dung = h('button', { id: 'dung', class: 'chinh do', onclick: () => { if (S.dung) S.dung.abort(); } }, 'Dừng'); E.tin = h('div', { class: 'tin', role: 'status' });
    khung = h('div', { class: 'k', role: 'region', 'aria-label': TEN }, dau, h('div', { class: 't' }, h('div', { class: 'n' }, E.ky), h('div', { class: 'g' }, 'Từ', E.tu, 'đến', E.den), h('div', { class: 'c1' }, E.rut, E.du, E.dung), E.tin));
    bong.append(h('style', {}, CSS), khung); document.body.appendChild(goc); datKy(S.ky);
    const r = khung.getBoundingClientRect(), vt = Array.isArray(luu.v.vt) && luu.v.vt.every(Number.isFinite) ? luu.v.vt : [innerWidth - r.width - 400, innerHeight - r.height - 14];
    khung.style.left = vt[0] + 'px'; khung.style.top = vt[1] + 'px'; thuGon(); keoTha(dau); window.addEventListener('resize', giuTrongManHinh);
    const an = () => { goc.style.display = document.documentElement.getAttribute(CO_SUA) ? 'none' : ''; }; an(); new MutationObserver(an).observe(document.documentElement, { attributes: true, attributeFilter: [CO_SUA] });
  }
  batDau();
})();
