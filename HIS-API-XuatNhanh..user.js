/* =============================================================================
 *  HIS-API-XuatNhanh.js  –  Thư viện xuất dữ liệu nhanh qua API nội bộ VNPT HIS
 *  Gom từ: "Xuất Excel KSK" 0.9.2 + "Quản Lý Bệnh Án" 2.8.12 (+ cách dò lưới của "Chỉ Định KSK")
 *
 *  CÁCH DÙNG
 *   A) Trong userscript Tampermonkey (trang https://bvbacgiang.vncare.vn/vnpthis/*):
 *        // @require  <link raw tới file này>
 *        // @grant    unsafeWindow
 *        // @require  https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js   (tuỳ chọn, để xuất .xlsx)
 *      rồi dùng biến toàn cục  HISAPI  (xem ví dụ ở cuối file).
 *   B) Dán cả file vào Console (F12) của trang HIS đã đăng nhập → dùng  HISAPI  ngay.
 *
 *  NGUYÊN TẮC
 *   - Chỉ GỌI LỆNH ĐỌC, có danh sách lệnh cho phép (LENH_DUOC_PHEP).
 *   - Dùng phiên HIS đang đăng nhập (uuid + cookie cùng nguồn) – không lưu/gửi mật khẩu.
 *   - Chạy song song có giới hạn (mặc định 4) để không làm nặng server HIS.
 *   - Đọc hết vào bộ nhớ trước → ghi file 1 lần.
 * ============================================================================= */
(function (root) {
  'use strict';

  const PW = (typeof unsafeWindow !== 'undefined' ? unsafeWindow : window);

  /* ============================ 1. CẤU HÌNH ============================ */
  const CFG = {
    timeout: 20000,        // ms mỗi lần gọi
    thuLai: 1,             // số lần thử lại khi lỗi mạng / timeout
    songSong: 4,           // số người xử lý cùng lúc
    luoi: 'grdDSBenhNhan', // id lưới danh sách bệnh nhân
    rowsMoiTrang: 500,
    toiDaTrang: 50,
    log: (...a) => console.log('[HISAPI]', ...a),
  };

  const LENH_DUOC_PHEP = new Set([
    'NTU01H020.EV001',   // TIEPNHANID → CCCD, tên, ngày sinh
    'NGT02K001.EV002',   // KB$PHONG → hành chính, giới, nơi làm việc, mã BN, BHYT, địa chỉ, CĐ
    'NGT02K002.LAYDL1',  // KB$PHONG$PK → mã bệnh án, chẩn đoán ra viện
    'KSK.LOAD.DATA',     // JSON{HOSOBENHANID,...} → toàn bộ phiếu KSK
    'NT.024.DSTHUOCVT',  // [KB,BN,'7;',HSBA] → DS phiếu thuốc (phân trang)
    'NT.034.1',          // [MAUBENHPHAMID] → chi tiết thuốc (phân trang)
    'NT.024.DSPHIEUCLS', // [KB,BN,1,-1] → DS phiếu CLS (phân trang)
    'NT.024.2',          // [MAUBENHPHAMID] → kết quả XN (phân trang)
  ]);

  /* ============================ 2. TIỆN ÍCH ============================ */
  const pad = (n) => String(n).padStart(2, '0');
  const norm = (s) => String(s == null ? '' : s).normalize('NFC').replace(/\s+/g, ' ').trim();
  const low = (s) => norm(s).toLowerCase();
  const digits = (s) => String(s || '').replace(/\D/g, '');
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const oAPI = (x, k) => (x && x[k] != null ? String(x[k]).replace(/\s+/g, ' ').trim() : '');
  const boDau = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').replace(/\s+/g, ' ').trim().toUpperCase();

  // So tên: bỏ dấu nhưng giữ thanh điệu theo từng chữ (tránh lệch kiểu "Hoà"/"Hòa")
  const TONES = /[\u0300\u0301\u0303\u0309\u0323]/g;
  const nameKey = (s) => low(s).split(' ').map((w) => { const d = w.normalize('NFD'); const t = (d.match(TONES) || []).join(''); return d.replace(TONES, '').normalize('NFC') + t; }).join(' ');
  const nameEq = (a, b) => !!norm(a) && nameKey(a) === nameKey(b);

  const idEq = (a, b) => { a = digits(a).replace(/^0+/, ''); b = digits(b).replace(/^0+/, ''); return a.length >= 8 && a === b; };
  const dobParts = (s) => {
    const t = String(s || '');
    let m = /(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})/.exec(t);
    if (m) return [Number(m[1]), Number(m[2]), m[3]];
    m = /(\d{4})-(\d{2})-(\d{2})/.exec(t);
    if (m) return [Number(m[3]), Number(m[2]), m[1]];
    const d8 = digits(t); if (d8.length === 8) return [Number(d8.slice(0, 2)), Number(d8.slice(2, 4)), d8.slice(4)];
    const y = /\b(19|20)\d{2}\b/.exec(t); return y ? [0, 0, y[0]] : '';
  };
  // Khớp ngày sinh: cùng năm; nếu đủ ngày/tháng thì cho phép đảo ngày–tháng
  const dobEq = (a, b) => {
    const x = dobParts(a), y = dobParts(b); if (!x || !y || x[2] !== y[2]) return false;
    if (!x[0] || !y[0]) return true;
    return (x[0] === y[0] && x[1] === y[1]) || (x[0] === y[1] && x[1] === y[0]);
  };
  /** mode: 'either' | 'id' | 'dob'. p = {name,id,dob}. Trả true/false/null (null = chưa đủ dữ kiện) */
  function verdict(mode, p, id, dob) {
    if (p.id && digits(id).length >= 8 && !idEq(id, p.id)) return false; // CCCD có và khác → loại
    const res = [];
    if (mode !== 'dob' && p.id) res.push(id ? idEq(id, p.id) : null);
    if (mode !== 'id' && p.dob) res.push(dob ? dobEq(dob, p.dob) : null);
    if (res.includes(true)) return true;
    return res.length && res.every((r) => r === false) ? false : null;
  }

  const chuanNS = (s) => {
    s = String(s || '').trim();
    let m = s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/); if (m) return pad(m[1]) + '/' + pad(m[2]) + '/' + m[3];
    m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); if (m) return pad(m[3]) + '/' + pad(m[2]) + '/' + m[1];
    return s;
  };
  const chuanCCCD = (s) => { s = digits(s); if (s.length === 11) s = '0' + s; return /^(\d{12}|\d{9})$/.test(s) ? s : ''; };
  const isoTuChu = (t) => { const m = String(t || '').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/); return m ? m[3] + '-' + pad(m[2]) + '-' + pad(m[1]) : ''; };
  const maICD = (cd) => { const m = String(cd || '').toUpperCase().match(/[A-Z]\d{2}(\.\d+)?/); return m ? m[0] : ''; };
  const chuanGT = (s) => { const t = boDau(s); return t === '01' || /^NAM\b/.test(t) ? 'Nam' : t === '02' || /^NU\b/.test(t) ? 'Nữ' : String(s || '').trim(); };
  const numFromStr = (str) => { const m = /-?\d+(?:[.,]\d+)?/.exec(String(str || '')); return m ? Number(m[0].replace(',', '.')) : ''; };
  const fromKhacStr = (str, re) => { const m = re.exec(String(str || '')); return m ? Number(m[1].replace(',', '.')) : ''; };
  const normal = (x) => !x || /^(không|bình thường|bt|bình thường\.?)$/i.test(norm(x));
  const benhStr = (x) => (normal(x) ? 'Bình thường' : x);
  const plskFromCode = (code) => {
    const x = String(code || '').trim();
    const map = { 1: 'Loại I', 2: 'Loại II', 3: 'Loại III', 4: 'Loại IV', 5: 'Loại V' };
    if (map[x]) return map[x];
    const m = /loại\s*[IVX]+/i.exec(x); return m ? m[0].replace(/\s+/, ' ') : x;
  };

  /* ===================== 3. LÕI GỌI API (RestService) ===================== */
  function maPhien() {
    for (const f of [() => PW.RestInfo && PW.RestInfo.uuid, () => PW.ajaxSvc && PW.ajaxSvc.uuid, () => PW.jsonrpc && PW.jsonrpc.AjaxJson && PW.jsonrpc.AjaxJson.uuid]) {
      try { const v = f(); if (v) return String(v); } catch (_) {}
    }
    throw new Error('không thấy mã phiên đăng nhập HIS (RestInfo.uuid) – mở trang HIS đã đăng nhập');
  }
  function diaChiAPI() {
    let u = '';
    try { u = PW.jsonrpc && PW.jsonrpc.AjaxJson && PW.jsonrpc.AjaxJson.serviceURL; } catch (_) {}
    try { return new URL(u || '/vnpthis/RestService', location.href).href.split('?')[0]; } catch (_) { return location.origin + '/vnpthis/RestService'; }
  }
  async function goiAPI(url, opt) {
    let loi;
    for (let lan = 0; lan <= CFG.thuLai; lan++) {
      const ac = new AbortController(), t = setTimeout(() => ac.abort(), CFG.timeout);
      try {
        const r = await fetch(url, Object.assign({ credentials: 'same-origin', signal: ac.signal }, opt));
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return JSON.parse(await r.text());
      } catch (e) {
        loi = new Error(e && e.name === 'AbortError' ? 'HIS không trả lời (' + CFG.timeout / 1000 + ' giây)' : (e && e.message || String(e)));
        if (/HTTP 4\d\d/.test(loi.message)) break;   // lỗi quyền/phiên → không thử lại
        await sleep(400 * (lan + 1));
      } finally { clearTimeout(t); }
    }
    throw loi;
  }
  /** Gọi thủ tục 1 lần: ajaxCALL_SP_O → luôn trả về MẢNG */
  async function goiSP(ten, thamSo) {
    if (!LENH_DUOC_PHEP.has(ten)) throw new Error('lệnh ' + ten + ' không nằm trong danh sách cho phép');
    const kq = await goiAPI(diaChiAPI(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
      body: JSON.stringify({ func: 'ajaxCALL_SP_O', params: [ten, thamSo, 0], uuid: maPhien() }),
    });
    if (!kq || (kq.error_code && kq.error_code !== 0 && kq.error_code !== '0')) throw new Error(ten + ': ' + ((kq && kq.error_msg) || 'HIS báo lỗi'));
    let v = kq.result;
    if (typeof v === 'string') { try { v = v.trim() ? JSON.parse(v) : []; } catch (_) { throw new Error(ten + ': kết quả không đọc được'); } }
    return Array.isArray(v) ? v : v ? [v] : [];
  }
  /** Gọi danh sách có phân trang: ajaxExecuteQueryPaging → gộp mọi trang */
  async function goiDS(ten, opts, sidx) {
    if (!LENH_DUOC_PHEP.has(ten)) throw new Error('lệnh ' + ten + ' không nằm trong danh sách cho phép');
    const out = [];
    for (let trang = 1; trang <= CFG.toiDaTrang; trang++) {
      const pd = JSON.stringify({ func: 'ajaxExecuteQueryPaging', uuid: maPhien(), params: [ten], options: opts.map((v, i) => ({ name: '[' + i + ']', value: v })) });
      const url = diaChiAPI() + '?postData=' + encodeURIComponent(pd) + '&_search=false&nd=' + Date.now() + '&rows=' + CFG.rowsMoiTrang + '&page=' + trang + '&sidx=' + encodeURIComponent(sidx || '') + '&sord=asc';
      const kq = await goiAPI(url, { method: 'GET' });
      if (!kq || !Array.isArray(kq.rows)) throw new Error(ten + ': ' + ((kq && (kq.error_msg || kq.msg)) || 'kết quả không đúng dạng'));
      out.push(...kq.rows);
      if (!(Number(kq.total) > trang)) break;
    }
    return out;
  }

  /* ===================== 4. CHẠY SONG SONG CÓ GIỚI HẠN ===================== */
  /** Chạy fn(item, i) cho mọi item, tối đa n việc cùng lúc. Không dừng khi 1 việc lỗi. */
  async function chayGioiHan(items, n, fn, onTienDo) {
    const kq = new Array(items.length); let next = 0, xong = 0, dung = false;
    const stop = () => { dung = true; };
    async function tho() {
      while (!dung) {
        const i = next++; if (i >= items.length) return;
        try { kq[i] = { ok: true, v: await fn(items[i], i) }; }
        catch (e) { kq[i] = { ok: false, err: (e && e.message) || String(e) }; }
        xong++; if (onTienDo) onTienDo(xong, items.length, items[i], kq[i], stop);
      }
    }
    await Promise.all(Array.from({ length: Math.max(1, Math.min(n || CFG.songSong, items.length)) }, tho));
    return kq;
  }

  /* ===================== 5. LẤY ID TỪ LƯỚI #grdDSBenhNhan ===================== */
  function moiDoc(rootDoc = document, acc = []) {
    acc.push(rootDoc);
    for (const f of rootDoc.querySelectorAll('iframe, frame')) { try { if (f.contentDocument) moiDoc(f.contentDocument, acc); } catch (_) {} }
    return acc;
  }
  /** Lưới đang có dòng hiển thị (trang chính hoặc iframe cùng nguồn) */
  function timLuoi(id = CFG.luoi) {
    const all = moiDoc().map((d) => d.getElementById(id)).filter(Boolean);
    return all.find((g) => [...g.querySelectorAll('tr.jqgrow')].some((r) => r.getClientRects().length)) || all[0] || null;
  }
  function oLuoi(tr, gridId, col) {
    let td = tr.querySelector('td[aria-describedby="' + gridId + '_' + col + '"]');
    if (!td) { const th = tr.ownerDocument.getElementById(gridId + '_' + col); if (th) td = tr.children[Array.from(th.parentElement.children).indexOf(th)]; }
    return td ? norm(td.textContent) : '';
  }
  /** ID từ 1 dòng <tr> của lưới (cột ẩn) */
  function idsTuDong(tr, gridId = CFG.luoi) {
    const c = (k) => oLuoi(tr, gridId, k);
    return { kb: c('KHAMBENHID'), bn: c('BENHNHANID'), hsba: c('HOSOBENHANID'), phong: c('PHONGID'), pk: c('PHONGKHAMDANGKYID'), tn: c('TIEPNHANID'), ten: c('TENBENHNHAN'), ns: c('NGAYSINH') || c('NAMSINH') };
  }
  /** ID từ 1 bản ghi JSON (khi tải thẳng danh sách qua API – xem mục 6) */
  function idsTuBanGhi(r) {
    const g = (k) => oAPI(r, k);
    return { kb: g('KHAMBENHID'), bn: g('BENHNHANID'), hsba: g('HOSOBENHANID'), phong: g('PHONGID'), pk: g('PHONGKHAMDANGKYID'), tn: g('TIEPNHANID'), ten: g('TENBENHNHAN'), ns: g('NGAYSINH') || g('NAMSINH'), cccd: digits(g('SOCMTND') || g('CMND')) };
  }
  const dongDangChon = () => { const g = timLuoi(); return g ? g.querySelector('tr.jqgrow[aria-selected="true"], tr.jqgrow.ui-state-highlight') : null; };
  /** Mọi dòng đang hiện trên lưới → mảng ids */
  function idsCaLuoi() {
    const g = timLuoi(); if (!g) return [];
    return [...g.querySelectorAll('tr.jqgrow')].filter((r) => r.getClientRects().length).map((r) => idsTuDong(r, g.id));
  }

  /* ===== 6. (THỬ NGHIỆM) TẢI TOÀN BỘ DANH SÁCH LƯỚI QUA API – BỎ BƯỚC GÕ TÊN =====
   * Lưới jqGrid tự lấy dữ liệu bằng 1 URL + postData. Đọc lại cấu hình đó và gọi
   * với rows lớn để lấy hết danh sách (đã lọc theo ngày/phòng như trên màn hình).
   * Chỉ là GET đọc, giống hệt lưới đang làm. Nếu HIS đổi cách nạp lưới → hàm báo lỗi,
   * khi đó dùng idsCaLuoi() hoặc gõ tên như cũ.                                            */
  function thamSoLuoi(id = CFG.luoi) {
    const g = timLuoi(id); if (!g) throw new Error('không thấy lưới #' + id);
    const w = g.ownerDocument.defaultView, $ = w.jQuery || w.$;
    if (!$ || !$.fn || !$.fn.jqGrid) throw new Error('trang không có jqGrid');
    const p = $(g).jqGrid('getGridParam');
    return { url: p.url, postData: Object.assign({}, p.postData), datatype: p.datatype, mtype: p.mtype || 'GET', sortname: p.sortname, sortorder: p.sortorder };
  }
  async function taiCaDanhSachLuoi(id = CFG.luoi) {
    const tp = thamSoLuoi(id);
    if (!tp.url || /local/i.test(tp.datatype)) throw new Error('lưới không nạp bằng URL (datatype=' + tp.datatype + ')');
    const out = [];
    for (let trang = 1; trang <= CFG.toiDaTrang; trang++) {
      const u = new URL(tp.url, location.href);
      for (const [k, v] of Object.entries(tp.postData)) {
        if (typeof v === 'function') continue;
        u.searchParams.set(k, typeof v === 'object' ? JSON.stringify(v) : String(v));
      }
      u.searchParams.set('rows', String(CFG.rowsMoiTrang)); u.searchParams.set('page', String(trang)); u.searchParams.set('nd', String(Date.now()));
      if (tp.sortname) { u.searchParams.set('sidx', tp.sortname); u.searchParams.set('sord', tp.sortorder || 'asc'); }
      if (u.origin !== location.origin) throw new Error('URL lưới khác nguồn – không gọi');
      const kq = await goiAPI(u.href, { method: 'GET' });
      if (!kq || !Array.isArray(kq.rows)) throw new Error('kết quả lưới không đúng dạng');
      out.push(...kq.rows);
      if (!(Number(kq.total) > trang)) break;
    }
    CFG.log('tải lưới qua API:', out.length, 'dòng');
    return out.map(idsTuBanGhi);
  }

  /* ============================ 7. BỘ ĐỌC DỮ LIỆU ============================ */
  /** Hành chính: gọi SONG SONG 2 lệnh. Thiếu ID nào thì bỏ lệnh đó. */
  async function docHanhChinh(ids, { canGioi = true } = {}) {
    const who = { cccd: ids.cccd || '', name: ids.ten || '', dob: ids.ns || '', gender: '', workplace: '', ma: '', bhyt: '', diachi: '', cdc: '' };
    const [a, ev] = await Promise.all([
      ids.tn ? goiSP('NTU01H020.EV001', ids.tn).then((x) => x[0]).catch((e) => { CFG.log('EV001 lỗi', e.message); return null; }) : null,
      canGioi && ids.kb && ids.phong ? goiSP('NGT02K001.EV002', ids.kb + '$' + ids.phong).then((x) => x[0]).catch((e) => { CFG.log('EV002 lỗi', e.message); return null; }) : null,
    ]);
    if (a) {
      who.cccd = chuanCCCD(oAPI(a, 'SOCMTND')) || digits(oAPI(a, 'SOCMTND')) || who.cccd;
      who.name = oAPI(a, 'TENBENHNHAN') || who.name;
      who.dob = oAPI(a, 'NGAYSINH') || who.dob;
    }
    if (ev) {
      who.name = who.name || oAPI(ev, 'TENBENHNHAN');
      who.dob = who.dob || oAPI(ev, 'NGAYSINH');
      who.gender = chuanGT(oAPI(ev, 'GIOITINH'));
      who.workplace = oAPI(ev, 'NOILAMVIEC');
      who.ma = oAPI(ev, 'MABENHNHAN');
      who.bhyt = oAPI(ev, 'SOTHEBHYT').toUpperCase().replace(/\s+/g, '');
      who.diachi = oAPI(ev, 'DIACHI');
      who.cdc = oAPI(ev, 'CDC');
    }
    if (!a && !ev && !ids.ten) throw new Error('không đọc được hành chính (thiếu TIEPNHANID và KHAMBENHID/PHONGID)');
    return who;
  }

  /** KSK trên 18 tuổi: 1 lần gọi KSK.LOAD.DATA → map MA_TIEUDE → NOIDUNG */
  const KSK_MAC_DINH = { LOAIKSKID: '4', MALOAIKSK: 'KSKT18', RPT_CODE: 'KSK_TREN_18T_TOANDAN' };
  async function docKSKTho(hsba, loai = KSK_MAC_DINH) {
    if (!hsba) throw new Error('thiếu HOSOBENHANID');
    const list = await goiSP('KSK.LOAD.DATA', JSON.stringify(Object.assign({ HOSOBENHANID: String(hsba) }, loai)));
    if (!list.length) throw new Error('KSK.LOAD.DATA không có dữ liệu cho HSBA ' + hsba);
    const m = {};
    for (const it of list) if (it && it.MA_TIEUDE) m[String(it.MA_TIEUDE).trim()] = it.NOIDUNG == null ? '' : norm(it.NOIDUNG);
    return m;   // { KSKT18_CHIEUCAO: '165', ... } – dùng khi cần trường ngoài bộ cột dưới
  }
  /** Đổi map thô → các cột KSK (tên cột = khoá, giữ đúng quy tắc của Xuất Excel KSK) */
  function mapKSK(m) {
    const g = (k) => (m['KSKT18_' + k] != null ? m['KSKT18_' + k] : '');
    const NOI = [['Tuần hoàn', 'TUANHOAN'], ['Hô hấp', 'HOHAP'], ['Tiêu hóa', 'TIEUHOA'], ['Thận - tiết niệu', 'THANTIETNIEU'],
      ['Nội tiết', 'NOITIET'], ['Cơ xương khớp', 'COXUONGKHOP'], ['Thần kinh', 'THANKINH'], ['Tâm thần', 'TAMTHAN']];
    const noiCo = NOI.filter(([, k]) => g(k)), noiXau = noiCo.filter(([, k]) => !normal(g(k)));
    const tl = [];
    if (g('KHONGKINH_MATPHAI') || g('KHONGKINH_MATTRAI')) tl.push('MP ' + (g('KHONGKINH_MATPHAI') || '-') + ', MT ' + (g('KHONGKINH_MATTRAI') || '-'));
    if (g('COKINH_MATPHAI') || g('COKINH_MATTRAI')) tl.push('Có kính: MP ' + (g('COKINH_MATPHAI') || '-') + ', MT ' + (g('COKINH_MATTRAI') || '-'));
    if (g('CACBENHVEMAT') && !normal(g('CACBENHVEMAT'))) tl.push(g('CACBENHVEMAT'));
    const nt = [];
    if (g('DUONG')) nt.push('Đường: ' + g('DUONG'));
    if (g('PROTEIN')) nt.push('Protein: ' + g('PROTEIN'));
    if (g('NUOCTIEU_KHAC')) nt.push(g('NUOCTIEU_KHAC'));
    return {
      'Ngày khám': g('NGAYVAOKSK'),
      'Chiều cao': numFromStr(g('CHIEUCAO')), 'Cân nặng': numFromStr(g('CANNANG')), 'BMI': numFromStr(g('BMI')), 'Mạch': numFromStr(g('MACH')),
      'Huyết áp': g('HUYETAP1') && g('HUYETAP2') ? g('HUYETAP1') + '/' + g('HUYETAP2') : '',
      'Nội khoa': !noiCo.length ? '' : noiXau.length ? noiXau.map(([lb, k]) => lb + ': ' + g(k)).join('; ') : 'Bình thường',
      'Ngoại khoa': g('NGOAIKHOA'), 'Da liễu': g('DALIEU'), 'Phụ khoa': g('SANPHUKHOA'), 'Mắt': tl.join('; '),
      'Tai-Mũi-Họng': benhStr(g('CACBENHVETMH')), 'Răng Hàm Mặt': benhStr(g('CACBENHVERHM')),
      'WBC': numFromStr(g('SOLUONGBC')), 'RBC': numFromStr(g('SOLUONGHC')), 'PLT': numFromStr(g('SOLUONGTC')),
      'AST': numFromStr(g('ASAT')), 'ALT': numFromStr(g('ALAT')), 'Ure': numFromStr(g('URE')),
      'Creatinin': numFromStr(g('CREATININ')), 'Glucose': numFromStr(g('DUONGMAU')),
      'Cholesterol': fromKhacStr(g('KHAC'), /cholesterol[^;]*?(\d+(?:[.,]\d+)?)\s*mmol/i),
      'Triglycerid': fromKhacStr(g('KHAC'), /triglycerid[^;]*?(\d+(?:[.,]\d+)?)\s*mmol/i),
      'Tổng phân tích nước tiểu': nt.join('; '), 'CĐHA': g('CDHA'),
      'PLSK': plskFromCode(g('PHANLOAISUCKHOE_CHON')), 'Nhóm bệnh': g('TINHTRANGBENH'),
    };
  }
  async function docKSK(ids, whoSan) {
    const [who, tho] = await Promise.all([whoSan || docHanhChinh(ids), docKSKTho(ids.hsba)]);
    return Object.assign({ 'Họ và tên': who.name, 'Ngày sinh': chuanNS(who.dob), 'Giới': who.gender, 'CCCD': who.cccd, 'Nơi làm việc': who.workplace }, mapKSK(tho));
  }

  /** Bệnh án ngoại trú: hành chính + chẩn đoán (EV002 + LAYDL1 song song) */
  async function docBenhAn(ids, cachMa = { nguon: 'EV002', truong: 'MABENHNHAN' }) {
    if (!ids.kb || !ids.phong) throw new Error('thiếu KHAMBENHID / PHONGID');
    const [a, b] = await Promise.all([
      goiSP('NGT02K001.EV002', ids.kb + '$' + ids.phong).then((x) => x[0]),
      ids.pk ? goiSP('NGT02K002.LAYDL1', ids.kb + '$' + ids.phong + '$' + ids.pk).then((x) => x[0] || {}) : {},
    ]);
    if (!a) throw new Error('NGT02K001.EV002 không có dữ liệu');
    const nguon = cachMa.nguon === 'LAYDL1' ? b : a;
    return {
      ma: oAPI(nguon, cachMa.truong || 'MABENHNHAN'), ten: oAPI(a, 'TENBENHNHAN'), ns: chuanNS(oAPI(a, 'NGAYSINH')),
      gt: chuanGT(oAPI(a, 'GIOITINH')), bhyt: oAPI(a, 'SOTHEBHYT').toUpperCase().replace(/\s+/g, ''), dc: oAPI(a, 'DIACHI'),
      icd: maICD(oAPI(b, 'MACHANDOANRAVIEN')) || maICD(oAPI(b, 'ICD_RAVIEN')) || maICD(oAPI(b, 'CHANDOANRAVIEN')) || maICD(oAPI(a, 'MACDC')),
      cdTen: oAPI(b, 'CHANDOANRAVIEN') || oAPI(a, 'CDC').replace(/^[A-Z]\d{2}(\.\d+)?\s*-\s*/i, ''),
    };
  }

  /** Phiếu thuốc / xét nghiệm. loai: 'thuoc' | 'xn'.
   *  chon: { ngay:'YYYY-MM-DD' } lấy đúng ngày | { tu, den } khoảng ngày (lấy ngày mới nhất trong khoảng)
   *        | { tatCa:true } mọi ngày | {} mặc định = ngày mới nhất                                  */
  const PHIEU = {
    thuoc: { ds: 'NT.024.DSTHUOCVT', dsOpt: (i) => [i.kb, i.bn, '7;', i.hsba], dsSidx: '', ct: 'NT.034.1', ctSidx: '',
      map: (x) => ({ ten: oAPI(x, 'TENDICHVU'), ndhl: oAPI(x, 'NDHL'), sl: oAPI(x, 'SOLUONG'), songay: oAPI(x, 'NGAYDUNG'), dd: oAPI(x, 'DUONGDUNG'), hdsd: oAPI(x, 'HUONGDANSUDUNG') }) },
    xn: { ds: 'NT.024.DSPHIEUCLS', dsOpt: (i) => [i.kb, i.bn, 1, -1], dsSidx: 'KHOADIEUTRI asc, ', ct: 'NT.024.2', ctSidx: 'TENCHIDINH asc, ',
      map: (x) => ({ ten: oAPI(x, 'TENDICHVU'), kq: oAPI(x, 'GIATRI_KETQUA'), cd: oAPI(x, 'TENCHIDINH') }) },
  };
  async function docPhieu(loai, ids, chon = {}) {
    const sp = PHIEU[loai]; if (!sp) throw new Error('loại phiếu không hợp lệ: ' + loai);
    if (!ids.kb || !ids.bn) throw new Error('thiếu KHAMBENHID / BENHNHANID');
    const ds = await goiDS(sp.ds, sp.dsOpt(ids), sp.dsSidx);
    let phieu = ds.map((x) => ({ x, ngay: isoTuChu(oAPI(x, 'NGAYMAUBENHPHAM')), mbp: oAPI(x, 'MAUBENHPHAMID') })).filter((p) => p.mbp);
    if (chon.ngay) phieu = phieu.filter((p) => p.ngay === chon.ngay);
    else if (!chon.tatCa) {
      if (chon.tu || chon.den) phieu = phieu.filter((p) => p.ngay && (!chon.tu || p.ngay >= chon.tu) && (!chon.den || p.ngay <= chon.den));
      const moiNhat = phieu.map((p) => p.ngay).filter(Boolean).sort().slice(-1)[0];
      if (moiNhat) phieu = phieu.filter((p) => p.ngay === moiNhat);
    }
    // chi tiết từng phiếu: song song (tối đa 3) + bỏ dòng trùng
    const ct = await chayGioiHan(phieu, 3, (p) => goiDS(sp.ct, [p.mbp], sp.ctSidx).then((rows) => rows.map((r) => Object.assign({ ngay: p.ngay }, sp.map(r)))));
    const out = [], seen = new Set();
    ct.forEach((r) => { if (r.ok) r.v.forEach((x) => { const k = JSON.stringify(x); if (x.ten && !seen.has(k)) { seen.add(k); out.push(x); } }); else CFG.log('chi tiết phiếu lỗi:', r.err); });
    return out;
  }

  /* ===================== 8. ĐỌC DANH SÁCH DÁN TỪ EXCEL ===================== */
  /** Mỗi dòng: Họ tên <tab|;|,> CCCD hoặc Ngày sinh (thứ tự cột tuỳ ý). Trả [{name,id,dob}] */
  function docDanhSachDan(text) {
    return String(text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => {
      const parts = l.split(/\t|;|\|/).map(norm).filter(Boolean);
      const p = { name: '', id: '', dob: '' };
      for (const x of parts) {
        if (!p.dob && /\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{4}|^\d{4}$/.test(x)) p.dob = x;
        else if (!p.id && digits(x).length >= 9 && digits(x).length === x.replace(/\s/g, '').length) p.id = digits(x);
        else if (!p.name && /[a-zà-ỹđ]/i.test(x)) p.name = x;
      }
      return p;
    }).filter((p) => p.name);
  }

  /* ===================== 9. ĐỐI CHIẾU DANH SÁCH TRONG BỘ NHỚ ===================== */
  /** Ghép danh sách cần xuất với danh sách ids (từ lưới / API lưới).
   *  Ứng viên trùng tên → đọc hành chính qua API để xác nhận CCCD/NS.
   *  Trả [{p, ids, who, how}] hoặc {p, loi}                                         */
  async function doiChieu(canXuat, dsIds, mode = 'either', onTienDo) {
    const theoTen = new Map();
    for (const r of dsIds) { const k = nameKey(r.ten); if (!theoTen.has(k)) theoTen.set(k, []); theoTen.get(k).push(r); }
    return chayGioiHan(canXuat, CFG.songSong, async (p) => {
      const ungVien = (theoTen.get(nameKey(p.name)) || []).filter((r) => verdict(mode, p, r.cccd, r.ns) !== false);
      if (!ungVien.length) throw new Error('không có trên danh sách');
      const sai = [];
      for (const ids of ungVien) {
        const who = await docHanhChinh(ids);
        if (!nameEq(who.name, p.name)) { sai.push('tên API ' + who.name); continue; }
        const v = verdict(mode, p, who.cccd, who.dob);
        if (v === true) {
          const byId = mode !== 'dob' && p.id && idEq(who.cccd, p.id), byDob = mode !== 'id' && p.dob && dobEq(who.dob, p.dob);
          return { p, ids, who, how: byId && byDob ? 'CCCD + Ngày sinh' : byId ? 'CCCD' : 'Ngày sinh' };
        }
        sai.push('CCCD ' + (who.cccd || '-') + ', NS ' + (who.dob || '-'));
      }
      throw new Error(ungVien.length + ' người cùng tên nhưng không khớp (' + sai.join(' | ') + ')');
    }, onTienDo);
  }

  /* ============================ 10. XUẤT FILE ============================ */
  /** rows: mảng object; cot: thứ tự cột (mặc định = khoá của dòng đầu). Có ExcelJS → .xlsx, không → .csv */
  async function xuatFile(rows, tenFile = 'KETQUA', cot) {
    cot = cot || [...new Set(rows.flatMap((r) => Object.keys(r)))].filter((k) => !k.startsWith('__'));
    let blob, duoi;
    const ExcelJS = root.ExcelJS || PW.ExcelJS;
    if (ExcelJS) {
      const wb = new ExcelJS.Workbook(), ws = wb.addWorksheet('Ket qua');
      ws.columns = cot.map((c) => ({ header: c, key: c, width: Math.min(40, Math.max(10, c.length + 2)) }));
      rows.forEach((r) => {
        const row = ws.addRow(r);
        if (r.__loi) row.eachCell((c) => { c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF59D' } }; });
      });
      ws.getRow(1).font = { bold: true }; ws.views = [{ state: 'frozen', ySplit: 1 }];
      blob = new Blob([await wb.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }); duoi = '.xlsx';
    } else {
      const q = (v) => { const s = v == null ? '' : String(v); return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
      const csv = [cot.map(q).join(','), ...rows.map((r) => cot.map((c) => q(r[c])).join(','))].join('\r\n');
      blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }); duoi = '.csv';
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = tenFile.replace(/\.(xlsx|csv)$/i, '') + duoi;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    return a.download;
  }

  /* ===================== 11. LUỒNG HOÀN CHỈNH: XUẤT KSK THEO DANH SÁCH ===================== */
  /**
   * @param {string|Array} danhSach  text dán từ Excel hoặc [{name,id,dob}]
   * @param {object} opt  { mode:'either'|'id'|'dob', nguon:'api'|'luoi', tenFile, chiTraVe:false }
   * Bước: lấy ids (API lưới → nếu lỗi thì các dòng đang hiện) → đối chiếu → đọc KSK song song → ghi 1 lần.
   * Lưu ý: nguồn 'luoi' chỉ thấy người đang hiện trên lưới – lọc ngày/phòng trên HIS cho đủ người trước.
   */
  async function xuatKSKTheoDanhSach(danhSach, opt = {}) {
    const t0 = Date.now();
    const canXuat = Array.isArray(danhSach) ? danhSach : docDanhSachDan(danhSach);
    if (!canXuat.length) throw new Error('danh sách trống');
    let dsIds;
    if (opt.nguon !== 'luoi') { try { dsIds = await taiCaDanhSachLuoi(); } catch (e) { CFG.log('API lưới lỗi → dùng dòng đang hiện:', e.message); } }
    if (!dsIds || !dsIds.length) dsIds = idsCaLuoi();
    if (!dsIds.length) throw new Error('lưới bệnh nhân trống – mở danh sách Khám bệnh, lọc đúng ngày');

    const tienDo = (lb) => (x, n, it, r) => CFG.log(lb, x + '/' + n, it.name || (it.p && it.p.name), r.ok ? '✔' : '✖ ' + r.err);
    const ghep = await doiChieu(canXuat, dsIds, opt.mode || 'either', tienDo('đối chiếu'));
    const docDuoc = await chayGioiHan(ghep, CFG.songSong, async (g) => {
      if (!g.ok) throw new Error(g.err);
      return Object.assign(await docKSK(g.v.ids, g.v.who), { 'Khớp theo': g.v.how });
    }, (x, n, it, r) => CFG.log('đọc KSK', x + '/' + n, r.ok ? '✔' : '✖ ' + r.err));

    const rows = canXuat.map((p, i) => {
      const r = docDuoc[i];
      return r.ok ? Object.assign({ STT: i + 1 }, r.v) : { STT: i + 1, 'Họ và tên': p.name, 'CCCD': p.id, 'Ngày sinh': p.dob, 'Ghi chú': '✖ ' + r.err, __loi: true };
    });
    const ok = rows.filter((r) => !r.__loi).length;
    CFG.log('xong', ok + '/' + rows.length, 'người trong', ((Date.now() - t0) / 1000).toFixed(1) + 's');
    if (opt.chiTraVe) return rows;
    const cot = ['STT', 'Họ và tên', 'Ngày sinh', 'Giới', 'CCCD', 'Nơi làm việc', 'Ngày khám', 'Chiều cao', 'Cân nặng', 'BMI', 'Mạch', 'Huyết áp',
      'Nội khoa', 'Ngoại khoa', 'Da liễu', 'Phụ khoa', 'Mắt', 'Tai-Mũi-Họng', 'Răng Hàm Mặt', 'WBC', 'RBC', 'PLT', 'AST', 'ALT', 'Ure', 'Creatinin',
      'Glucose', 'Cholesterol', 'Triglycerid', 'Tổng phân tích nước tiểu', 'CĐHA', 'PLSK', 'Nhóm bệnh', 'Khớp theo', 'Ghi chú'];
    await xuatFile(rows, opt.tenFile || 'KETQUA', cot);
    return rows;
  }

  /* ============================ XUẤT RA NGOÀI ============================ */
  root.HISAPI = {
    CFG, LENH_DUOC_PHEP,
    // lõi
    maPhien, diaChiAPI, goiAPI, goiSP, goiDS, chayGioiHan,
    // lưới
    timLuoi, idsTuDong, idsTuBanGhi, dongDangChon, idsCaLuoi, thamSoLuoi, taiCaDanhSachLuoi,
    // đọc
    docHanhChinh, docKSKTho, mapKSK, docKSK, docBenhAn, docPhieu,
    // danh sách / đối chiếu / xuất
    docDanhSachDan, doiChieu, xuatFile, xuatKSKTheoDanhSach,
    // tiện ích
    util: { norm, digits, boDau, nameKey, nameEq, idEq, dobEq, verdict, chuanNS, chuanCCCD, isoTuChu, maICD, chuanGT, numFromStr },
  };
})(typeof unsafeWindow !== 'undefined' ? unsafeWindow : window);

/* =============================================================================
 *  VÍ DỤ (chạy trong Console trang HIS sau khi nạp file)
 * -----------------------------------------------------------------------------
 *  // 1) Kiểm tra phiên + lưới
 *  HISAPI.maPhien();
 *  HISAPI.thamSoLuoi();                       // xem lưới nạp từ URL nào
 *  const ds = await HISAPI.taiCaDanhSachLuoi(); // toàn bộ danh sách (thử nghiệm)
 *
 *  // 2) Người đang chọn trên lưới
 *  const ids = HISAPI.idsTuDong(HISAPI.dongDangChon());
 *  await HISAPI.docKSK(ids);                  // 1 dòng KSK đầy đủ
 *  await HISAPI.docBenhAn(ids);               // hành chính + ICD
 *  await HISAPI.docPhieu('thuoc', ids);       // thuốc ngày mới nhất
 *  await HISAPI.docPhieu('xn', ids, { tu: '2026-01-01', den: '2026-12-31' });
 *
 *  // 3) Xuất KSK cả danh sách dán từ Excel (Họ tên <tab> CCCD/Ngày sinh)
 *  HISAPI.CFG.songSong = 4;
 *  await HISAPI.xuatKSKTheoDanhSach(`Nguyễn Văn A\t001234567890
 *  Trần Thị B\t12/03/1990`, { mode: 'either', tenFile: 'KSK_DOT1' });
 *
 *  // 4) Xuất thuốc của mọi người đang hiện trên lưới
 *  const all = HISAPI.idsCaLuoi();
 *  const kq = await HISAPI.chayGioiHan(all, 4, async (i) => (await HISAPI.docPhieu('thuoc', i)).map((t) => Object.assign({ 'Họ tên': i.ten }, t)));
 *  await HISAPI.xuatFile(kq.filter((r) => r.ok).flatMap((r) => r.v), 'THUOC');
 * ============================================================================= */
