// ==UserScript==
// @name         HIS - Chụp cấu trúc trang
// @namespace    https://bvbacgiang.vncare.vn/
// @version      0.1.0
// @description  Bấm nút để ghi lại khung của màn hình HIS đang mở (ô, nút, bảng, popup, tên lệnh). Không lấy dữ liệu người bệnh, không gửi gì ra mạng
// @author       ANHDUNG
// @updateURL    https://raw.githubusercontent.com/anhdungbvlg-dot/ANHDUNG/main/HIS-Chup-cau-truc.user.js
// @downloadURL  https://raw.githubusercontent.com/anhdungbvlg-dot/ANHDUNG/main/HIS-Chup-cau-truc.user.js
// @match        https://bvbacgiang.vncare.vn/vnpthis/main/manager.jsp*
// @run-at       document-idle
// @noframes
// @grant        none
// ==/UserScript==

(function () {
  'use strict';
  if (window.top !== window.self) return;
  const KHO = 'hisCauTruc.v1', BAN = '0.1.0';

  // ======================= CHE DỮ LIỆU =======================
  const HO = 'Nguyễn|Trần|Lê|Phạm|Hoàng|Huỳnh|Phan|Vũ|Võ|Đặng|Bùi|Đỗ|Hồ|Ngô|Dương|Lý|Đào|Đoàn|Trịnh|Trương|Đinh|Lâm|Mai|Tô|Hà|Cao|Tạ|Thân|Giáp|Chu|Lưu|Nông|Hứa|Vi|Lương|Triệu|Tống|Thái|Quách|Kiều|La|Mạc|Nghiêm|Ong|Khổng|Diêm|Ngụy|Tăng|Đồng|Phùng|Vương|Hán|Leo|Lục|Lã|Quan|Đàm|Hoàn|Từ|Thạch|Bế|Ma|Lò|Lường|Sầm|Vy|Doãn|Viên|Ninh|Phí|Thiều|Văn';
  const TEN = new RegExp('(^|[^\\p{L}])(?:' + HO + ')(?:\\s+\\p{Lu}[\\p{Ll}\\p{M}]*){1,5}(?![\\p{L}])', 'gu');
  const TEN_HOA = new RegExp('(^|[^\\p{L}])(?:' + HO.toUpperCase() + ')(?:\\s+[\\p{Lu}\\p{M}]+){2,5}(?![\\p{L}])', 'gu');
  const gon = (s) => String(s == null ? '' : s).normalize('NFC').replace(/\s+/g, ' ').trim();
  const maSo = (s) => String(s == null ? '' : s).replace(/\d{6,}/g, '#').slice(0, 120);   // id, class, tên ô
  let duLieu = [];   // dữ liệu đang hiện trên màn hình: dòng bảng, giá trị ô. Chỉ dùng để che nhãn, không lưu
  const che = (s) => {
    s = gon(s).replace(/<[^>]*>/g, ' ');
    const i = s.indexOf(':'); if (i >= 0 && s.slice(i + 1).trim()) s = s.slice(0, i + 1) + ' (che)';   // "Bệnh nhân: ..." chỉ giữ phần trước dấu hai chấm
    const t = s.toLowerCase(); if (duLieu.some((d) => t.includes(d))) return '(che)';
    s = s.replace(TEN, '$1(tên)').replace(TEN_HOA, '$1(tên)').replace(/\S+@\S+/g, '(che)').replace(/\d{1,2}[/-]\d{1,2}[/-]\d{2,4}/g, '(ngày)').replace(/\d[\d.,\s]{2,}\d/g, '#');
    return s.length > 80 ? '(che, dài ' + s.length + ' ký tự)' : s;
  };
  const gomDuLieu = (docs) => {
    const ds = new Set(), them = (v) => { v = gon(v).toLowerCase(); if (v.length >= 5 && v.includes(' ')) ds.add(v); };
    docs.forEach((d) => {
      d.querySelectorAll('tr.jqgrow td').forEach((e) => them(e.textContent));
      d.querySelectorAll('input,textarea').forEach((e) => { if (!/^(button|submit|reset)$/.test(e.type)) them(e.value); });
      d.querySelectorAll('select').forEach((e) => { if (e.options.length > 12 && e.selectedOptions[0]) them(e.selectedOptions[0].text); });
      d.querySelectorAll('label[id],span[id]').forEach((e) => { if (!e.children.length && !(e.tagName === 'LABEL' && e.htmlFor)) them(e.textContent); });
    });
    duLieu = [...ds];
  };

  // ======================= ĐỌC LỆNH HIS TỪ MÃ ĐÃ CÓ SẴN TRONG TRANG (không tải thêm gì) =======================
  const LENH = /["'`]([A-Z][A-Z0-9_]{2,}(?:\.[A-Z0-9_]+)+)(?=["'`|$])/g, TRANG = /func=(\.\.\/[\w/.-]+)/g;
  const tim = (ma, re) => [...new Set([...String(ma).matchAll(re)].map((m) => maSo(m[1])))];
  const nguonHam = (f) => { try { const s = Function.prototype.toString.call(f); return s.includes('[native code]') ? '' : s; } catch (_) { return ''; } };
  const giaTri = (o, k) => { try { const d = Object.getOwnPropertyDescriptor(o, k); return d && 'value' in d ? d.value : undefined; } catch (_) { return undefined; } };
  const TEN_SACH = /^[A-Za-z_$][\w$]{1,60}$/, BO_TEN = /^(jQuery|\$|__ksk|hisad|HAD|webkit|chrome$)|\d{4,}/i;
  function docLenh(w, d) {
    const ham = [], vat = {}, ma = [];
    Object.getOwnPropertyNames(w).forEach((k) => {
      if (!TEN_SACH.test(k) || BO_TEN.test(k)) return;
      const v = giaTri(w, k);
      if (typeof v === 'function') { const s = nguonHam(v); if (s) { ham.push(k); ma.push(s); } } else if (v && typeof v === 'object' && v !== w && !v.nodeType && !v.window) {
        const con = Object.getOwnPropertyNames(v).concat(Object.getOwnPropertyNames(Object.getPrototypeOf(v) || {})).filter((n) => TEN_SACH.test(n) && !/\d{4,}/.test(n) && n !== 'constructor').filter((n) => { const f = giaTri(v, n) || giaTri(Object.getPrototypeOf(v) || {}, n), s = typeof f === 'function' && nguonHam(f); if (s) ma.push(s); return !!s; });
        if (con.length && con.length < 400) vat[k] = [...new Set(con)];
      }
    });
    d.querySelectorAll('script:not([src])').forEach((s) => ma.push(s.textContent));
    return { ham: ham.sort(), vat, ma: ma.join('\n') };
  }

  // ======================= ĐỌC KHUNG TRANG =======================
  const BO = 'script,style,link,meta,noscript,svg,canvas,br,hr,img,tr.jqgrow,tr.jqgfirstrow,#hisCauTruc,[id^="ksk"],[id^="hisad"],[id^="kkb-"],[id^="cdksk"]';
  const O = /^(INPUT|SELECT|TEXTAREA|BUTTON|IFRAME|TABLE|FORM|FIELDSET|LEGEND|LABEL|TH)$/;
  const CHON_RO = /TRANGTHAI|XUTRI|PHANLOAI|KETQUA|LOAI/i;   // ô chọn ngắn kiểu trạng thái thì ghi cả tên lựa chọn
  const laNutA = (e) => e.tagName === 'A' && (e.closest('[role=tablist],.nav,.ui-tabs-nav,[id^="toolbar"],[id^="tab"]') || /btn|button/i.test(e.className) || e.hasAttribute('onclick'));
  const hienRa = (e) => e.getClientRects().length > 0;
  const suKien = (w, e) => { try { const q = w.jQuery && w.jQuery._data && w.jQuery._data(e, 'events'); return q ? Object.keys(q).reduce((kq, k) => { kq.ten.push(k); q[k].forEach((h) => { kq.ma += '\n' + nguonHam(h.handler); }); return kq; }, { ten: [], ma: '' }) : null; } catch (_) { return null; } };
  function luoi(w, e) {
    try {
      const g = e.classList.contains('ui-jqgrid-btable') && w.jQuery(e).jqGrid('getGridParam'); if (!g) return null;
      return { cot: g.colModel.map((c, i) => [maSo(c.name), che((g.colNames || [])[i]), c.hidden ? 'ẩn' : ''].filter(Boolean)), dong_moi_trang: g.rowNum, kieu: String(g.datatype).slice(0, 20), chon_nhieu: !!g.multiselect, suKien: Object.keys(g).filter((k) => typeof g[k] === 'function' && /^(on|load|grid|after|before)/.test(k)) };
    } catch (_) { return null; }
  }
  function docPhanTu(w, e, lenh) {
    const t = e.tagName, n = { the: t.toLowerCase() };
    if (e.id) n.id = maSo(e.id);
    if (e.getAttribute('name')) n.name = maSo(e.getAttribute('name'));
    if (typeof e.className === 'string' && e.className.trim()) n.lop = maSo(gon(e.className));
    if (!hienRa(e)) n.an = 1;
    if (t === 'INPUT') { n.kieu = e.type; if (e.maxLength > 0) n.toiDa = e.maxLength; if (/^(button|submit|reset)$/.test(e.type)) n.chu = che(e.value); }
    if (e.placeholder) n.goiY = che(e.placeholder);
    if (e.disabled) n.khoa = 1; if (e.readOnly) n.chiDoc = 1; if (e.required) n.batBuoc = 1;
    if (e.getAttribute('role')) n.vai = maSo(e.getAttribute('role'));
    if (t === 'SELECT') { n.soLuaChon = e.options.length; if (e.options.length <= 12 && CHON_RO.test(e.id + e.name)) n.luaChon = [...e.options].map((o) => [maSo(o.value).slice(0, 12), che(o.text)]); }
    if (t === 'LABEL') { if (e.htmlFor) n.cho = maSo(e.htmlFor); n.chu = e.id && !e.htmlFor ? '(che)' : che(e.textContent); }
    if (t === 'BUTTON' || t === 'TH' || t === 'LEGEND' || laNutA(e)) n.chu = che(e.textContent);
    const data = e.getAttributeNames().filter((a) => /^data-/.test(a)).map(maSo); if (data.length) n.data = data;
    const bam = e.getAttributeNames().filter((a) => /^on/.test(a)), ma = bam.map((a) => e.getAttribute(a)).join(';');
    if (bam.length) n.goiHam = tim(ma, /([A-Za-z_$][\w$.]*)\s*\(/g);
    const sk = suKien(w, e); if (sk && sk.ten.length) n.suKien = sk.ten;
    const het = ma + (sk ? sk.ma : ''); if (het) { const l = tim(het, LENH), p = tim(het, TRANG); if (l.length) n.lenh = l; if (p.length) n.moTrang = p; lenh.push(het); }
    const g = t === 'TABLE' && luoi(w, e); if (g) n.luoi = g;
    return n;
  }
  function docCay(w, goc, lenh, dem) {
    const ra = []; let truoc = '', lap = 0;
    for (const e of goc.children) {
      if (e.matches(BO)) continue;
      const dau = e.id ? '' : e.tagName + '|' + e.className + '|' + e.children.length;   // nhiều dòng giống hệt nhau thì chỉ ghi 3 dòng đầu
      lap = dau && dau === truoc ? lap + 1 : 0; truoc = dau;
      if (lap >= 3) { const c = ra[ra.length - 1]; if (c) c.lapThem = (c.lapThem || 0) + 1; continue; }
      const giu = e.id || O.test(e.tagName) || laNutA(e) || e.getAttribute('role'), con = docCay(w, e, lenh, dem);
      if (!giu) { ra.push(...con); continue; }
      const n = docPhanTu(w, e, lenh); dem.n++;
      if (con.length) n.con = con;
      ra.push(n);
    }
    return ra;
  }
  const diaChi = (w) => { try { const u = new URL(w.location.href), q = []; u.searchParams.forEach((v, k) => q.push(k === 'func' ? 'func=' + maSo(v.split(/[?&]/)[0]) : maSo(k) + '=(che)')); return u.pathname.replace(/;.*$/, '').replace(/\d{6,}/g, '#') + (q.length ? '?' + q.join('&') : ''); } catch (_) { return '(không đọc được)'; } };
  function cacKhung() {
    const ds = [];
    (function di(w, cha) {
      let d; try { d = w.document; if (!d || !d.body) return; } catch (_) { return; }
      const k = { w, d, cha }; ds.push(k);
      d.querySelectorAll('iframe,frame').forEach((f) => { try { if (f.contentWindow) di(f.contentWindow, (k.cha ? k.cha + ' > ' : '') + (maSo(f.id || f.name) || 'iframe')); } catch (_) { } });
    })(window, '');
    return ds;
  }
  function chup(ten) {
    const ks = cacKhung(), dem = { n: 0 }; gomDuLieu(ks.map((k) => k.d));
    try {
      const khung = ks.map((k) => {
        const g = [], l = docLenh(k.w, k.d), cay = docCay(k.w, k.d.body, g, dem), het = l.ma + '\n' + g.join('\n');
        return { khung: k.cha || 'trang chính', diaChi: diaChi(k.w), tepMa: [...k.d.querySelectorAll('script[src]')].map((s) => { try { return new URL(s.src).pathname.replace(/\d{6,}/g, '#'); } catch (_) { return ''; } }).filter(Boolean), lenhHIS: tim(het, LENH), trangMo: tim(het, TRANG), ham: l.ham, doiTuong: l.vat, cay };
      });
      return { ten: che(ten) || diaChi(window), luc: new Date().toLocaleString('vi-VN'), soPhanTu: dem.n, khung };
    } finally { duLieu = []; }
  }

  // ======================= LƯU TẠM TRONG THẺ TRÌNH DUYỆT NÀY, đóng thẻ là hết =======================
  let ds = [], cheThem = new Set();
  try { const v = JSON.parse(sessionStorage.getItem(KHO) || 'null'); if (v) { ds = v.ds || []; cheThem = new Set(v.che || []); } } catch (_) { }
  const luu = () => { try { sessionStorage.setItem(KHO, JSON.stringify({ ds, che: [...cheThem] })); return true; } catch (_) { return false; } };
  const KHOA_CHU = new Set(['chu', 'goiY', 'ten']);
  const duyet = (o, lam) => { if (Array.isArray(o)) return o.map((x) => duyet(x, lam)); if (o && typeof o === 'object') return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, KHOA_CHU.has(k) && typeof v === 'string' ? lam(v) : k === 'cot' || k === 'luaChon' ? v.map((c) => [c[0], lam(c[1] || ''), ...c.slice(2)]) : duyet(v, lam)])); return o; };
  const cacChu = () => { const s = new Set(); duyet(ds, (v) => { if (v) s.add(v); return v; }); return [...s].sort((a, b) => a.localeCompare(b, 'vi')); };
  const xuat = () => {
    const nd = { ban: BAN, ghiChu: 'Chỉ có cấu trúc trang. Không đưa lên nơi công khai.', manHinh: duyet(ds, (v) => (cheThem.has(v) ? '(che)' : v)) };
    const d = new Date(), h = (n) => String(n).padStart(2, '0'), a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(nd, null, 1)], { type: 'application/json' }));
    a.download = 'cau-truc-HIS-' + d.getFullYear() + h(d.getMonth() + 1) + h(d.getDate()) + '-' + h(d.getHours()) + h(d.getMinutes()) + '.json';
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  };

  // ======================= NÚT VÀ BẢNG =======================
  const goc = document.createElement('div'); goc.id = 'hisCauTruc'; goc.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:2147483647';
  const sh = goc.attachShadow({ mode: 'open' });
  sh.innerHTML = `<style>
    *{box-sizing:border-box;font-family:system-ui,"Segoe UI",sans-serif}
    button{font-size:13px;min-height:32px;padding:0 12px;border-radius:8px;border:1px solid #b8c4c2;background:#fff;color:#16302d;cursor:pointer}
    button:hover{border-color:#0f766e} button:focus-visible,input:focus-visible{outline:2px solid #0f766e;outline-offset:1px}
    button:disabled{opacity:.5;cursor:default} .c{background:#0f766e;border-color:#0f766e;color:#fff;font-weight:600}
    .b{width:330px;background:#fff;color:#16302d;border:1px solid #b8c4c2;border-radius:12px;box-shadow:0 8px 28px #0003;padding:12px;font-size:13px;display:grid;gap:9px}
    .d{display:flex;justify-content:space-between;align-items:center;font-weight:600;font-size:14px} .d button{min-height:28px;padding:0 9px}
    input{width:100%;height:34px;border:1px solid #b8c4c2;border-radius:8px;padding:0 9px;font-size:13px;background:#fff;color:#16302d}
    .h{display:flex;gap:6px;flex-wrap:wrap} .ds{max-height:230px;overflow:auto;border-top:1px solid #e2e8e7}
    .m{display:flex;justify-content:space-between;gap:8px;align-items:center;padding:5px 2px;border-bottom:1px solid #eef2f1;overflow-wrap:anywhere} .m button{min-height:26px;padding:0 8px;flex:none}
    .x{text-decoration:line-through;color:#7b8a88} .t{color:#4a5f5c} [hidden]{display:none!important}
  </style><button class="c" id="mo">Chụp cấu trúc</button><div class="b" id="bang" hidden></div>`;
  const $ = (s) => sh.querySelector(s); let xem = false, bao = '', ten = '';
  const nut = (chu, lam, lop) => { const b = document.createElement('button'); b.textContent = chu; if (lop) b.className = lop; b.onclick = lam; return b; };
  const o = (lop, ...con) => { const e = document.createElement('div'); e.className = lop; e.append(...con); return e; };
  function ve() {
    const b = $('#bang'), moRa = !b.hidden; $('#mo').hidden = moRa; if (!moRa) return;
    b.textContent = '';
    b.append(o('d', 'Chụp cấu trúc HIS', nut('Đóng', () => { b.hidden = true; ve(); })));
    if (!xem) {
      const i = document.createElement('input'); i.placeholder = 'Tên màn hình, ví dụ: Phiếu KSK'; i.setAttribute('aria-label', 'Tên màn hình'); i.value = ten; i.oninput = () => { ten = i.value; }; i.onkeydown = (e) => { if (e.key === 'Enter') lamChup(); };
      b.append(i, nut('Chụp màn hình đang mở', lamChup, 'c'));
    }
    if (bao) b.append(o('t', bao));
    if (ds.length) {
      if (xem) {
        const cs = cacChu(), l = o('ds'); b.append(o('t', cs.length + ' chữ sẽ có trong file. Thấy tên người hay dữ liệu thì bấm Che.'));
        cs.forEach((c) => { const s = document.createElement('span'), co = cheThem.has(c); s.textContent = c; if (co) s.className = 'x'; l.append(o('m', s, nut(co ? 'Bỏ che' : 'Che', () => { const y = l.scrollTop; co ? cheThem.delete(c) : cheThem.add(c); luu(); ve(); sh.querySelector('.ds').scrollTop = y; }))); });
        b.append(l, o('h', nut('Quay lại', () => { xem = false; ve(); }), nut('Xuất file', xuat, 'c')));
      } else {
        const l = o('ds'); ds.forEach((m, k) => { const s = document.createElement('span'); s.textContent = m.ten + ' (' + m.soPhanTu + ' phần tử)'; l.append(o('m', s, nut('Xóa', () => { ds.splice(k, 1); bao = ''; luu(); ve(); }))); });
        b.append(l, nut('Xem lại rồi xuất file', () => { xem = true; bao = ''; ve(); }));
      }
    }
  }
  function lamChup() {
    try { const m = chup(ten); ds.push(m); ten = ''; bao = 'Đã chụp ' + m.khung.length + ' khung, ' + m.soPhanTu + ' phần tử.' + (luu() ? '' : ' Bộ nhớ tạm đã đầy: hãy xuất file trước khi chuyển trang.'); } catch (e) { bao = 'Chưa chụp được: ' + e.message; }
    ve();
  }
  $('#mo').onclick = () => { $('#bang').hidden = false; xem = false; bao = ''; ve(); };
  // Bấm vào bảng này không làm HIS đóng popup, menu hay nhận phím tắt
  ['mousedown', 'mouseup', 'click', 'pointerdown', 'keydown', 'keyup', 'keypress', 'focusin'].forEach((k) => goc.addEventListener(k, (e) => e.stopPropagation()));
  document.body.appendChild(goc);
})();
