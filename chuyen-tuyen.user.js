// ==UserScript==
// @name         chuyen-tuyen
// @namespace    https://bvbacgiang.vncare.vn/chuyen-tuyen
// @version      1.1.1
// @updateURL    https://raw.githubusercontent.com/anhdungbvlg-dot/ANHDUNG/main/chuyen-tuyen.user.js
// @downloadURL  https://raw.githubusercontent.com/anhdungbvlg-dot/ANHDUNG/main/chuyen-tuyen.user.js
// @description  Panel Chuyển Tuyến – 5 lựa chọn: BV Đa Khoa (24011) · BV Ung Bướu (24279) · BV Nội Tiết (24023) · BV Sản Nhi (24022) · BV Phổi (24254). Từ popup Khám hỏi bệnh: Xử trí → điền Phiếu khám bệnh → Thông tin chuyển viện → Ký số & lưu.
// @match        https://bvbacgiang.vncare.vn/vnpthis/main/manager.jsp*
// @run-at       document-idle
// @grant        GM_getValue
// @grant        GM_setValue
// ==/UserScript==

(function () {
  'use strict';
  if (window.top !== window.self) return;

  /* ===================== CÀI ĐẶT – SỬA Ở ĐÂY ===================== */
  const BENH_VIEN = [
    { ten: 'BV Đa Khoa', ma: '24011', day: 'Bệnh viện Đa khoa Bắc Ninh số 1', mau: '#1565c0' },
    { ten: 'BV Ung Bướu', ma: '24279', day: 'Bệnh viện Ung Bướu Bắc Ninh', mau: '#6a1b9a' },
    { ten: 'BV Nội Tiết', ma: '24023', day: 'Bệnh viện Nội tiết Bắc Ninh', mau: '#2e7d32' },
    { ten: 'BV Sản Nhi', ma: '24022', day: 'Bệnh viện Sản - Nhi Bắc Ninh số 1', mau: '#c2185b' },
    { ten: 'BV Phổi', ma: '24254', day: 'Bệnh viện Phổi Bắc Ninh số 1', mau: '#e65100' },
  ];
  const CHU = 'Chuyển tuyến';          // điền vào PP điều trị, Dịch vụ KT, Thuốc, Hướng điều trị
  const XU_TRI_GIA_TRI = '7';          // #cboXUTRIKHAMBENHID = chuyển viện (lựa chọn 5)
  const XU_TRI_THU_TU = 5;             // dự phòng nếu không có giá trị 7
  const LANH_DAO_THU_TU = 1;           // Lãnh đạo khoa / viện: người đầu tiên trong danh sách
  const CONG_PHUT = 10;                // Thời gian chuyển viện = giờ trong ô + 10 phút
  const HOI_TRUOC_KHI_KY = true;       // true = hỏi xác nhận trước khi bấm "Ký số & lưu"; false = ký luôn
  const CHO_TOI_DA = 20000;            // chờ popup tối đa 20 giây
  const CHO_BAM_TAY = 60000;           // không thấy nút Xử trí: chờ người dùng tự bấm tối đa 60 giây

  /* ===================== TIỆN ÍCH ===================== */
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const pad = (n) => String(n).padStart(2, '0');
  const hien = (el) => {
    try {
      if (!el || !el.getClientRects().length) return false;
      const s = el.ownerDocument.defaultView.getComputedStyle(el);
      return s.visibility !== 'hidden' && s.display !== 'none';
    } catch (_) { return false; }
  };
  const boDau = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/\s+/g, ' ').trim();

  // Mọi document đang hiện: trang chính + các iframe popup lồng nhau
  function tatCaDoc(doc = document, out = []) {
    out.push(doc);
    doc.querySelectorAll('iframe,frame').forEach((f) => {
      try { if (!hien(f)) return; const d = f.contentDocument; if (d && d.body) tatCaDoc(d, out); } catch (_) {}
    });
    return out;
  }
  // Mọi phần tử có id cho trước (kể cả trùng id do popup cũ còn ẩn), chỉ lấy cái đang hiện
  const theoId = (doc, id) => [...doc.querySelectorAll('[id="' + id + '"]')].filter(hien);

  // Document của iframe popup đang hiện có id cho trước, đã tải xong phần tử `can`
  const docCua = (iframeId, can) => {
    for (const d of tatCaDoc()) {
      for (const f of theoId(d, iframeId)) {
        try { if (f.contentDocument && f.contentDocument.querySelector(can)) return f.contentDocument; } catch (_) {}
      }
    }
    return null;
  };
  // Nút đang hiện có id cho trước, ở bất kỳ khung nào
  const timNut = (id) => {
    for (const d of tatCaDoc()) { const n = theoId(d, id)[0]; if (n) return n; }
    return null;
  };
  async function cho(fn, ms = CHO_TOI_DA, buoc = 250) {
    const het = Date.now() + ms;
    for (;;) { const v = fn(); if (v) return v; if (Date.now() > het) return null; await sleep(buoc); }
  }
  const ban = (el, ...loai) => loai.forEach((t) => el.dispatchEvent(new Event(t, { bubbles: true })));
  const phim = (el, loai, key, code) => el.dispatchEvent(new KeyboardEvent(loai, { key, code: key, keyCode: code, which: code, bubbles: true, cancelable: true }));
  const lay = (doc, id) => { const e = doc.getElementById(id); if (!e) throw new Error('không thấy ô #' + id); return e; };
  function dien(doc, id, v) { const e = lay(doc, id); e.focus(); e.value = v; ban(e, 'input', 'change'); if (e.blur) e.blur(); }
  function chonGiaTri(doc, id, gt, thuTuDuPhong) {
    const e = lay(doc, id), ops = [...e.options];
    let o = ops.find((x) => x.value === gt);
    if (!o && thuTuDuPhong) o = ops[thuTuDuPhong - 1];
    if (!o) throw new Error('#' + id + ': không có lựa chọn ' + gt);
    e.value = o.value; ban(e, 'change');
    return o.text.trim();
  }
  // Lựa chọn thứ n, bỏ qua dòng trống / "-- chọn --"
  function chonThuTu(doc, id, n) {
    const e = lay(doc, id);
    const ops = [...e.options].filter((x) => !['', '-1', '0'].includes(x.value) && !/^\s*(-|chọn)/i.test(x.text));
    const o = ops[n - 1];
    if (!o) throw new Error('#' + id + ': danh sách trống, không có người để chọn');
    e.value = o.value; ban(e, 'change');
    return o.text.trim();
  }
  const docGio = (s) => {
    const m = String(s || '').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?/);
    return m ? new Date(+m[3], m[2] - 1, +m[1], +m[4], +m[5], +(m[6] || 0)) : null;
  };
  const vietGio = (d) => pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());

  // Gửi phím qua jQuery của chính trang (jQuery UI đọc keyCode từ đây), có dự phòng sự kiện thường
  function guiPhim(doc, el, key, code) {
    let $ = null;
    try { $ = doc.defaultView.jQuery; } catch (_) {}
    if ($) {
      try { ['keydown', 'keypress', 'keyup'].forEach((t) => $(el).trigger($.Event(t, { keyCode: code, which: code, key }))); return; } catch (_) {}
    }
    ['keydown', 'keypress', 'keyup'].forEach((t) => phim(el, t, key, code));
  }
  // Dòng gợi ý đang hiện khớp đúng bệnh viện (theo mã hoặc tên)
  const SEL_GOI_Y = '.ui-autocomplete li, .ui-menu-item, .combogrid tr, [class*="suggest"] li';
  function timGoiY(dXT, bv) {
    const ten = boDau(bv.day);
    const docs = [dXT, ...tatCaDoc().filter((d) => d !== dXT)];
    for (const d of docs) {
      const li = [...d.querySelectorAll(SEL_GOI_Y)].find((x) => {
        if (!hien(x)) return false;
        const t = x.textContent || '';
        return t.includes(bv.ma) || boDau(t).includes(ten);
      });
      if (li) return li;
    }
    return null;
  }
  const menuConHien = (dXT) => [...dXT.querySelectorAll('.ui-autocomplete')].some(hien);
  // Ô tên bệnh viện chuyển đến (nếu có) để hiện trong hộp xác nhận
  function tenBVTrongO(dXT) {
    const o = [...dXT.querySelectorAll('input,textarea')].find((x) => x.id !== 'txtMABENHVIENCHUYENDEN' && /BENHVIEN.*CHUYENDEN|CHUYENDEN.*BENHVIEN|NOICHUYENDEN|CHUYENDEN_TEN|TENBV/i.test(x.id || ''));
    return o ? (o.value || '').trim() : '';
  }

  /* ===================== QUY TRÌNH CHUYỂN TUYẾN ===================== */
  async function chuyenTuyen(bv) {
    // 1. Phiếu khám bệnh (mở bằng nút Xử trí trong popup Khám hỏi bệnh)
    let dPK = docCua('dlgPhieuKBifmView', '#txtKHAMBENH_PPDIEUTRI');
    if (!dPK) {
      const nut = timNut('btnXutri');
      if (nut) {
        bao('⏳ Bấm Xử trí…');
        nut.click();
        dPK = await cho(() => docCua('dlgPhieuKBifmView', '#txtKHAMBENH_PPDIEUTRI'));
      } else {
        bao('⏳ Không thấy nút Xử trí – hãy tự bấm Xử trí, đang chờ Phiếu khám bệnh…');
        dPK = await cho(() => docCua('dlgPhieuKBifmView', '#txtKHAMBENH_PPDIEUTRI'), CHO_BAM_TAY);
      }
      if (!dPK) throw new Error('không thấy popup "Phiếu khám bệnh"');
      await sleep(800);
    }

    // 2. Điền Phiếu khám bệnh
    bao('⏳ Điền Phiếu khám bệnh…');
    dien(dPK, 'txtKHAMBENH_PPDIEUTRI', CHU);
    chonThuTu(dPK, 'cboLANHDAOKHOAID', LANH_DAO_THU_TU);
    chonThuTu(dPK, 'cboLANHDAOVIENID', LANH_DAO_THU_TU);
    const xt = chonGiaTri(dPK, 'cboXUTRIKHAMBENHID', XU_TRI_GIA_TRI, XU_TRI_THU_TU);
    if (!/chuy[eể]n/i.test(xt)) throw new Error('Xử trí đang chọn là "' + xt + '", không phải chuyển viện – dừng lại');

    // 3. Popup Thông tin chuyển viện (tự mở khi chọn Xử trí = chuyển viện) – tìm ở mọi khung
    bao('⏳ Chờ popup Thông tin chuyển viện…');
    const dXT = await cho(() => docCua('dlgXuTriifmView', '#txtQUATRINHBENHLY'));
    if (!dXT) throw new Error('không thấy popup "Thông tin chuyển viện" sau khi chọn Xử trí');
    await sleep(1000);

    bao('⏳ Điền Thông tin chuyển viện…');
    dien(dXT, 'txtDAUHIEULAMSANG', lay(dXT, 'txtQUATRINHBENHLY').value);
    ['txtTENDICHVUKT', 'txtTHUOC', 'txtHUONGDIEUTRI'].forEach((id) => dien(dXT, id, CHU));
    const rad = lay(dXT, 'radCHUYEN1NAM_CO');
    if (!rad.checked) rad.click();

    const oGio = lay(dXT, 'txtTHOIGIANCHUYENVIEN');
    const goc = docGio(oGio.value) || new Date();
    dien(dXT, 'txtTHOIGIANCHUYENVIEN', vietGio(new Date(goc.getTime() + CONG_PHUT * 60000)));

    // 4. Mã bệnh viện chuyển đến: gõ mã → chờ đúng dòng gợi ý → bấm chọn
    bao('⏳ Nhập mã ' + bv.ma + ' – ' + bv.day + '…');
    const oMa = lay(dXT, 'txtMABENHVIENCHUYENDEN');
    oMa.focus(); oMa.value = bv.ma;
    ban(oMa, 'input');
    const so = bv.ma.slice(-1);
    guiPhim(dXT, oMa, so, 48 + +so);
    try {
      const $ = dXT.defaultView.jQuery;
      if ($ && $(oMa).data('ui-autocomplete')) $(oMa).autocomplete('search', bv.ma);
    } catch (_) {}

    const goiY = await cho(() => timGoiY(dXT, bv), 8000);
    if (!goiY) throw new Error('không thấy gợi ý đúng mã ' + bv.ma + ' – CHƯA Ký số');
    const textGoiY = (goiY.textContent || '').replace(/\s+/g, ' ').trim();
    await sleep(300);
    const diem = goiY.querySelector('a, .ui-menu-item-wrapper, td') || goiY;
    ['mouseover', 'mouseenter', 'mousemove'].forEach((t) => diem.dispatchEvent(new MouseEvent(t, { bubbles: true })));
    await sleep(150);
    diem.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    diem.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
    diem.click();
    await sleep(500);
    if (menuConHien(dXT)) { oMa.focus(); guiPhim(dXT, oMa, 'Enter', 13); }
    await sleep(1000);

    // 5. Ký số & lưu
    const tenO = tenBVTrongO(dXT);
    if (HOI_TRUOC_KHI_KY && !confirm(
      'Chuyển tuyến đến: ' + bv.day + ' (' + bv.ma + ')\n' +
      'Ô mã bệnh viện: ' + oMa.value + '\n' +
      'Tên bệnh viện trong ô: ' + (tenO || '(không đọc được – xem trên màn hình)') + '\n' +
      'Dòng gợi ý đã chọn: ' + textGoiY + '\n' +
      'Thời gian chuyển viện: ' + oGio.value + '\n\n' +
      'OK = Ký số & lưu · Huỷ = dừng để tự kiểm tra')) {
      throw new Error('đã dừng trước khi Ký số – kiểm tra rồi tự bấm Ký số & lưu');
    }
    lay(dXT, 'btnKyCa').click();
  }

  /* ===================== PANEL ===================== */
  const UI_KEY = 'chuyenTuyen.ui.v1';
  let ui = { x: 20, y: 120, gon: false };
  try { ui = Object.assign(ui, JSON.parse(GM_getValue(UI_KEY, '{}') || '{}')); } catch (_) {}
  const luuUI = () => GM_setValue(UI_KEY, JSON.stringify(ui));
  let dangChay = false;
  const h = (tag, style, text) => { const e = document.createElement(tag); if (style) e.style.cssText = style; if (text != null) e.textContent = text; return e; };

  const panel = h('div', 'position:fixed;z-index:2147483000;background:#fff;border:1px solid #888;border-radius:6px;box-shadow:0 2px 10px rgba(0,0,0,.3);font:13px Arial,sans-serif;color:#222;min-width:190px;user-select:none');
  const dau = h('div', 'background:#0d47a1;color:#fff;padding:6px 8px;border-radius:6px 6px 0 0;cursor:move;display:flex;justify-content:space-between;align-items:center;font-weight:700');
  const nutGon = h('span', 'cursor:pointer;padding:0 4px');
  dau.append(h('span', '', 'Chuyển Tuyến'), nutGon);
  const than = h('div', 'padding:6px');
  const trangThai = h('div', 'margin-top:4px;font-size:12px;color:#555;white-space:pre-wrap;max-width:230px');
  function bao(t, mau) { trangThai.textContent = t; trangThai.style.color = mau || '#e65100'; }

  BENH_VIEN.forEach((bv, i) => {
    const b = h('button', 'display:block;width:100%;margin:3px 0;padding:6px 8px;border:none;border-radius:4px;color:#fff;cursor:pointer;text-align:left;font-weight:600;background:' + bv.mau, 'Dòng ' + (i + 1) + ': ' + bv.ten);
    b.type = 'button';
    b.title = bv.ma + ' – ' + bv.day;
    b.addEventListener('click', async () => {
      if (dangChay) return;
      dangChay = true; capNhat();
      try { await chuyenTuyen(bv); bao('➜ Đã bấm Ký số & lưu – ' + bv.day + '\nHãy kiểm tra kết quả ký trên màn hình.', '#1565c0'); }
      catch (e) { bao('✖ ' + bv.ten + ': ' + (e && e.message || e), '#c62828'); console.error('[Chuyển Tuyến]', e); }
      finally { dangChay = false; capNhat(); }
    });
    than.append(b);
  });
  than.append(trangThai);
  panel.append(dau, than);

  function capNhat() {
    than.style.display = ui.gon ? 'none' : 'block';
    nutGon.textContent = ui.gon ? '▸' : '▾';
    than.querySelectorAll('button').forEach((b) => { b.disabled = dangChay; b.style.opacity = dangChay ? '.5' : '1'; });
    panel.style.left = ui.x + 'px'; panel.style.top = ui.y + 'px';
  }
  nutGon.addEventListener('click', (e) => { e.stopPropagation(); ui.gon = !ui.gon; luuUI(); capNhat(); });
  dau.addEventListener('mousedown', (e) => {
    if (e.target === nutGon) return;
    const ox = e.clientX - ui.x, oy = e.clientY - ui.y;
    const keo = (ev) => { ui.x = Math.max(0, Math.min(innerWidth - 60, ev.clientX - ox)); ui.y = Math.max(0, Math.min(innerHeight - 30, ev.clientY - oy)); capNhat(); };
    const tha = () => { document.removeEventListener('mousemove', keo); document.removeEventListener('mouseup', tha); luuUI(); };
    document.addEventListener('mousemove', keo); document.addEventListener('mouseup', tha);
  });
  document.body.appendChild(panel);
  capNhat();
})();
