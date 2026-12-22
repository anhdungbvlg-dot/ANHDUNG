// ==UserScript==
// @name         HIS - KSK >18 tuổi: Auto điền + Đánh dấu ký
// @namespace    https://bvbacgiang.vncare.vn/
// @version      0.8.0
// @description  Bản 0.7
// @author       ANHDUNG
// @updateURL    https://raw.githubusercontent.com/anhdungbvlg-dot/ANHDUNG/main/HIS-KSK-Tich-3-muc.user.js
// @downloadURL  https://raw.githubusercontent.com/anhdungbvlg-dot/ANHDUNG/main/HIS-KSK-Tich-3-muc.user.js
// @match        https://bvbacgiang.vncare.vn/vnpthis/main/manager.jsp*
// @match        https://bvbacgiang.vncare.vn/vnpthis/login/login.jsp*
// @match        https://bvbacgiang.vncare.vn/vnpthis
// @match        https://bvbacgiang.vncare.vn/vnpthis/*
// @match        https://ausca.vnpt.vn/Account/Login*
// @run-at       document-idle
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        unsafeWindow
// ==/UserScript==
// LƯU Ý: đã bỏ @updateURL / @downloadURL để Tampermonkey không tự tải bản GitHub ghi đè bản đang sửa.

// Hàm dùng chung cho cả 2 IIFE: tính mục thật sự của 1 bác sĩ sau khi đã chia mục trùng
// ps: danh sách profiles, assign: {lck: hisUser}
window.__kskEffectiveOf = function (p, ps, assign) {
  assign = assign || {};
  const owners = (l) => ps.filter((q) => (q.sections || []).includes(l)).map((q) => q.hisUser);
  const ok = (l) => {
    const o = owners(l), a = assign[l];
    return o.length < 2 || !a || !o.includes(a) || a === p.hisUser;
  };
  return Object.assign({}, p, {
    sections: (p.sections || []).filter(ok),
  });
};

(function () {
  'use strict';
  if (!/KSK_TREN18TUOI_TOANDAN_QD2062/.test(location.search)) return;
  if (window.__kskAutoFill) return;
  window.__kskAutoFill = true;
  const CFG_KEY = 'kskAuto.cfg.v1';
  const SAVE_DELAY = 900;
  const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V'];
  const DEFAULT_CFG = {
    textNormal: 'Bình thường',
    phanLoai: '1',
    saveMode: 'section',
    overwrite: false,
    onlyMine: true,
    signNoAsk: true,
    doctors: {},
  };
  const textSection = (lck, label, txt, cls, doc) => ({
    lck, label, cls, doc, sumId: txt,
    fields: [{ id: txt, cfg: 'textNormal' }],
  });
  const SECTIONS = [
    textSection('TUANHOAN', 'Nội khoa › Tuần hoàn', 'txtTUANHOAN', 'cboPHANLOAI_TUANHOAN', 'cboTUANHOAN_BACSY'),
    textSection('HOHAP', 'Nội khoa › Hô hấp', 'txtHOHAP', 'cboPHANLOAI_HOHAP', 'cboHOHAP_BACSY'),
    textSection('TIEUHOA', 'Nội khoa › Tiêu hóa', 'txtTIEUHOA', 'cboPHANLOAI_TIEUHOA', 'cboTIEUHOA_BACSY'),
    textSection('THANTIETNIEU', 'Nội khoa › Thận - tiết niệu', 'txtTHANTIETNIEU', 'cboPHANLOAI_THANTIETNIEU', 'cboTHANTIETNIEU_BACSY'),
    textSection('NOITIET', 'Nội khoa › Nội tiết', 'txtNOITIET', 'cboPHANLOAI_NOITIET', 'cboNOITIET_BACSY'),
    textSection('COXUONGKHOP', 'Nội khoa › Cơ xương khớp', 'txtCOXUONGKHOP', 'cboPHANLOAI_CXK', 'cboCOXUONGKHOP_BACSY'),
    textSection('THANKINH', 'Nội khoa › Thần kinh', 'txtTHANKINH', 'cboPHANLOAI_THANKINH', 'cboTHANKINH_BACSY'),
    textSection('TAMTHAN', 'Nội khoa › Tâm thần', 'txtTAMTHAN', 'cboPHANLOAI_TAMTHAN', 'cboTAMTHAN_BACSY'),
    textSection('DALIEU', 'Da liễu', 'txtDALIEU', 'cboPHANLOAI_DALIEU', 'cboDALIEU_BACSY'),
  ];
  const TAB_IDS = [1, 2, 3, 4, 5, 6, 7].map((i) => 'clinicalSpecialtyTab' + i);
  const $ = (id) => document.getElementById(id);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const waitFor = async (fn, timeout = 30000, step = 300) => {
    const t0 = Date.now();
    while (Date.now() - t0 < timeout) { const r = fn(); if (r) return r; await sleep(step); }
    return null;
  };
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
  const loadCfg = () => {
    let o = {};
    try { o = JSON.parse(GM_getValue(CFG_KEY, '{}')) || {}; } catch (e) {}
    ['none','thiLuc','noiThuong','noiTham','hamTren','hamDuoi','exclude','autoGender'].forEach((k) => { delete o[k]; });   // cài đặt cũ đã bỏ
    return Object.assign({}, DEFAULT_CFG, o, { doctors: Object.assign({}, o.doctors || {}) });
  };
  const saveCfg = (cfg) => GM_setValue(CFG_KEY, JSON.stringify(cfg));
  const fire = (el, type) => el.dispatchEvent(new Event(type, { bubbles: true }));
  function setVal(el, v) {
    if (!el || el.disabled || el.readOnly) return false;
    el.value = v; fire(el, 'input'); fire(el, 'change'); return true;
  }
  function setSelect(el, v) {
    if (!el || el.disabled) return false;
    if (![...el.options].some((o) => o.value === String(v))) return false;
    el.value = String(v); fire(el, 'change'); return true;
  }
  const maxBoxH = () => {
    let H = window.innerHeight;
    try { H = Math.min(H, window.top.innerHeight - 140); } catch (e) {}
    return Math.max(280, Math.floor(H * 0.92));
  };
  const boxStyle = (w) => 'background:#fff;width:min(' + w + 'px,94vw);max-height:' + maxBoxH() + 'px;overflow-y:scroll;margin:auto;border-radius:6px;padding:16px;font-size:13px;color:#222';
  const overlayStyle = 'position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,.45);z-index:2147483001;display:flex;overflow:auto;padding:20px 0;box-sizing:border-box';
  const EDIT_KEY = 'kskAuto.edited.v1';
  const EDIT_TTL = 10 * 60 * 1000;
  const readEdits = () => { try { return JSON.parse(sessionStorage.getItem(EDIT_KEY) || '{}') || {}; } catch (e) { return {}; } };
  const userEdited = (id) => { const t = readEdits()[id]; return !!t && Date.now() - t < EDIT_TTL; };
  const onUserEdit = (e) => {
    if (!e.isTrusted || !e.target || !e.target.id) return;
    try { const m = readEdits(); m[e.target.id] = Date.now(); sessionStorage.setItem(EDIT_KEY, JSON.stringify(m)); } catch (err) {}
  };
  document.addEventListener('input', onUserEdit, true);
  document.addEventListener('change', onUserEdit, true);
  const stopped = (t0) => Number(GM_getValue('kskAuto.stop.v1', 0)) > t0;
  const isUnset = (v) => v === '' || v === '-1' || v === '0';
  const inactive = (b) => {
    if (b.disabled || b.classList.contains('disabled')) return true;
    const cs = getComputedStyle(b);
    return cs.pointerEvents === 'none' || parseFloat(cs.opacity) < 0.9;
  };
  const isSigned = (lck) => {
    const huy = document.querySelector('button#btnHuyKySo[loai-chuyen-khoa="' + lck + '"]');
    const ky = document.querySelector('button#btnKySo[loai-chuyen-khoa="' + lck + '"]');
    return !!huy && !inactive(huy) && !!ky && inactive(ky);
  };
  const findSaveBtn = (lck) =>
    [...document.querySelectorAll('button[loai-chuyen-khoa="' + lck + '"]')]
      .find((b) => /Lưu/.test(b.textContent) && !/Ký/.test(b.textContent));
  function dismissAlerts() {
    const msgs = [];
    const docs = [document];
    try { let w = window; while (w.parent && w.parent !== w) { w = w.parent; docs.push(w.document); } } catch (e) {}
    docs.forEach((d) => {
      const box = d.getElementById('alertify');
      const ok = d.getElementById('alertify-ok');
      if (box && ok && box.classList.contains('alertify-alert') && !box.classList.contains('alertify-hidden')) {
        const m = box.querySelector('.alertify-message');
        msgs.push(m ? m.textContent.trim() : '(thông báo)');
        ok.click();
      }
    });
    return msgs;
  }
  function effectiveOf(p, ps) {
    let assign = {};
    try { assign = JSON.parse(GM_getValue('kskAuto.assign.v1', '') || '{}') || {}; } catch (e) {}
    return window.__kskEffectiveOf(p, ps, assign);
  }
  let profMismatch = '';
  function currentProfile() {
    profMismatch = '';
    try {
      const cur = JSON.parse(GM_getValue('kskAuto.cur.v1', '') || 'null');
      const ps = JSON.parse(GM_getValue('kskAuto.profiles.v1', '') || '[]');
      const p = cur && ps.find((x) => x.hisUser === cur.hisUser);
      if (!p || !(p.sections || []).length) return null;
      try {
        const t = String(window.top.document.body.innerText || window.top.document.body.textContent || '').toLowerCase();
        if (/người dùng/.test(t) && !t.includes(String(p.hisUser).toLowerCase())) {
          profMismatch = 'Đang đăng nhập tài khoản khác với "' + (p.label || p.hisUser) + '" (đã chọn bằng nút 🔑) nên bỏ qua phân công theo profile. Hãy đăng xuất và đăng nhập lại bằng nút 🔑.';
          return null;
        }
      } catch (e) {}
      return effectiveOf(p, ps);
    } catch (e) { return null; }
  }
  // Thông báo nổi đã TẮT (bản 0.5.3): chỉ ghi ra Console (F12) với tiền tố [Phòng 105]
  function toast(lines) {
    [].concat(lines).forEach((l) => console.log('[Phòng 105]', l));
  }
  async function ensureRendered() {
    const need = () => SECTIONS.flatMap((s) => [...s.fields.map((f) => f.id), s.cls, s.doc]).filter((id) => !$(id));
    if (!need().length) return [];
    for (const id of TAB_IDS) { const b = $(id); if (b) { b.click(); await sleep(250); } }
    const first = $(TAB_IDS[0]);
    if (first) first.click();
    await sleep(200);
    return need();
  }
  let running = false;
  async function autoFill(opts) {
    if (running) return;
    running = true;
    const t0 = Date.now();
    const btn = $('kskAutoFill');
    if (btn) btn.disabled = true;
    try {
      if (!(opts && opts.batch) && window.__kskAssign && !(await window.__kskAssign.ensure())) { toast('Đã huỷ, chưa điền gì.'); return ['Đã huỷ']; }
      const cfg = loadCfg();
      const missingEls = await ensureRendered();
      const rep = { filled: [], signed: [], noDoctor: [], badDoctor: [], notMine: [], missing: missingEls, msgs: [], errs: [], mine: [] };
      const toSave = [];
      const myId = $('user_id') ? $('user_id').value : '';
      const prof = currentProfile();
      const filterMine = cfg.onlyMine && (!!prof || !!myId);
      if (prof) rep.msgs.push('Theo phân công của ' + (prof.label || prof.hisUser));
      if (profMismatch) rep.errs.push(profMismatch);
      if (cfg.onlyMine && !myId && !prof) rep.errs.push('Không đọc được tài khoản HIS đang đăng nhập (user_id) nên không lọc theo bác sĩ');
      for (const s of SECTIONS) {
        if (stopped(t0)) { rep.errs.push('đã dừng theo yêu cầu (⏹)'); break; }
        const assigned = cfg.doctors[s.lck] || '';
        if (filterMine && prof) {
          if (!(prof.sections || []).includes(s.lck)) { rep.notMine.push(s.label); continue; }
        } else if (filterMine && assigned !== myId) { (assigned ? rep.notMine : rep.noDoctor).push(s.label); continue; }
        if (isSigned(s.lck)) { rep.signed.push(s.label); continue; }
        let touched = false;
        for (const f of s.fields) {
          const el = $(f.id);
          const val = cfg[f.cfg];
          if (!el || !val) continue;
          if (userEdited(f.id)) { rep.mine.push(s.label); continue; }
          if (!cfg.overwrite && el.value.trim() !== '') continue;
          if (setVal(el, val)) touched = true;
        }
        const c = $(s.cls);
        if (c && !userEdited(s.cls) && (cfg.overwrite || isUnset(c.value))) { if (setSelect(c, cfg.phanLoai)) touched = true; }
        const d = $(s.doc);
        const dv = filterMine && myId ? myId : cfg.doctors[s.lck];
        if (d && userEdited(s.doc)) {}
        else if (d) {
          if (!dv) rep.noDoctor.push(s.label);
          else if (d.value !== dv) {
            if (setSelect(d, dv)) touched = true; else rep.badDoctor.push(s.label);
          }
        }
        if (touched) { rep.filled.push(s.label); toSave.push(s); }
      }
      if (cfg.saveMode === 'section') {
        for (const s of toSave) {
          if (stopped(t0)) { rep.errs.push('đã dừng theo yêu cầu (⏹) trước khi lưu hết'); break; }
          const b = findSaveBtn(s.lck);
          if (!b) { rep.errs.push('Không thấy nút Lưu của ' + s.label); continue; }
          b.click(); await sleep(SAVE_DELAY); rep.msgs.push(...dismissAlerts());
        }
      } else if (cfg.saveMode === 'main') {
        if (toSave.length && $('btnLuu')) { $('btnLuu').click(); await sleep(SAVE_DELAY); rep.msgs.push(...dismissAlerts()); }
      }
      const L = [`Đã điền ${rep.filled.length} mục` + (filterMine ? ` (tài khoản user_id ${myId})` : '') + (cfg.saveMode === 'none' ? ' (chưa lưu).' : cfg.saveMode === 'main' ? ' và bấm Lưu chung.' : ' và bấm Lưu từng mục.')];
      if (rep.signed.length) L.push('Bỏ qua (đã ký): ' + rep.signed.join(', '));
      if (rep.notMine.length) L.push('Mục của bác sĩ khác (bỏ qua): ' + rep.notMine.join(', '));
      if (rep.noDoctor.length) L.push('⚠ Chưa đặt bác sĩ (vào ⚙ Cài đặt): ' + rep.noDoctor.join(', '));
      if (rep.badDoctor.length) L.push('⚠ Bác sĩ đã cài không có trong danh sách của: ' + rep.badDoctor.join(', '));
      if (rep.missing.length) L.push('⚠ Không tìm thấy ô: ' + rep.missing.join(', '));
      if (rep.mine.length) L.push('Giữ nguyên các ô bạn đã tự sửa ở: ' + [...new Set(rep.mine)].join(', '));
      if (rep.errs.length) L.push('⚠ ' + rep.errs.join('; '));
      if (rep.msgs.length) L.push('Thông báo của HIS: ' + rep.msgs.join(' | '));
      toast(L, 25000);
      return L;
    } catch (e) {
      toast('Lỗi script: ' + e.message);
      return ['Lỗi script: ' + e.message];
    } finally {
      running = false;
      if (btn) btn.disabled = false;
    }
  }
  const ALLOWED_DOCTORS = ['Nguyễn Anh Dũng','Nguyễn Thị Phương Thúy','Nguyễn Thị Mười','Nguyễn Thị Như Ngọc','Nguyễn Thị Hòa','Nguyễn Thị Hiếu'];   // 0.7.3: thêm BS Nguyễn Thị Hiếu
  const normName = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  const ALLOWED_NORM = ALLOWED_DOCTORS.map(normName);
  const isAllowedDoctor = (text) => {
    const t = ' ' + normName(text) + ' ';
    return ALLOWED_NORM.some((n) => t.includes(' ' + n + ' '));
  };
  function doctorOptions() {
    let best = []; let raw = [];
    SECTIONS.forEach((s) => {
      const sel = $(s.doc); if (!sel) return;
      const all = [...sel.options].filter((x) => x.value && x.value !== '0').map((x) => ({ value: x.value, text: x.textContent.trim() }));
      if (all.length > raw.length) raw = all;
      const o = all.filter((x) => isAllowedDoctor(x.text));
      if (o.length > best.length) best = o;
    });
    if (!best.length && raw.length) console.warn('[Phòng 105] Không khớp bác sĩ nào. Danh sách gốc của HIS:', raw.map((x) => x.text));
    doctorOptions.rawCount = raw.length;
    return best;
  }
  // Cài đặt phiếu KSK đã chuyển ra ⚙ của thanh "Phòng 105" (bản 0.5.4).
  // Ở đây chỉ lưu lại danh sách bác sĩ đọc được trong phiếu để bảng ⚙ bên ngoài dùng.
  function cacheDoctors() {
    const docs = doctorOptions();
    if (docs.length) GM_setValue('kskAuto.docList.v1', JSON.stringify({ t: Date.now(), list: docs }));
    else if (doctorOptions.rawCount) console.warn('[Phòng 105] Đọc được ' + doctorOptions.rawCount + ' bác sĩ nhưng không khớp ALLOWED_DOCTORS');
  }
  function acceptAlertify() {
    const msgs = []; const docs = [document];
    try { let w = window; while (w.parent && w.parent !== w) { w = w.parent; docs.push(w.document); } } catch (e) {}
    docs.forEach((d) => {
      const box = d.getElementById('alertify'); const ok = d.getElementById('alertify-ok');
      if (box && ok && !box.classList.contains('alertify-hidden')) {
        const m = box.querySelector('.alertify-message'); msgs.push(m ? m.textContent.trim() : '(hộp thoại)'); ok.click();
      }
    });
    return msgs;
  }
  let signing = false;
  async function autoSign(opts) {
    if (signing) return; signing = true;
    const t0 = Date.now();
    const btn = $('kskAutoSign'); if (btn) btn.disabled = true;
    try {
      if (!(opts && opts.batch) && window.__kskAssign && !(await window.__kskAssign.ensure())) { toast('Đã huỷ, chưa ký gì.'); return ['Đã huỷ']; }
      const cfg = loadCfg();
      await ensureRendered();
      const prof = currentProfile();
      const myId = $('user_id') ? $('user_id').value : '';
      if (!prof && cfg.onlyMine && !myId) { toast('Không xác định được mục của bạn: hãy đăng nhập bằng nút 🔑 hoặc đặt bác sĩ cho từng mục trong ⚙.'); return ['Không xác định được mục của bạn']; }
      const rep = { ok: [], signed: [], skip: [], fail: [], msgs: [] };
      GM_setValue('kskAuto.sign.v1', JSON.stringify({ t: Date.now() }));
      for (const s of SECTIONS) {
        if (stopped(t0)) { rep.fail.push('đã dừng theo yêu cầu (⏹)'); break; }
        const mine = !cfg.onlyMine ? true : prof ? (prof.sections || []).includes(s.lck) : (cfg.doctors[s.lck] || '') === myId;
        if (!mine) continue;
        if (isSigned(s.lck)) { rep.signed.push(s.label); continue; }
        const c = $(s.cls);
        if (!c || isUnset(c.value)) { rep.skip.push(s.label + ' (chưa có phân loại)'); continue; }
        const ky = document.querySelector('button#btnKySo[loai-chuyen-khoa="' + s.lck + '"]');
        if (!ky || inactive(ky)) { rep.skip.push(s.label + ' (nút ký đang mờ)'); continue; }
        toast('Đang ký: ' + s.label + '…', 120000);
        ky.click();
        let done = false;
        for (let i = 0; i < 240 && !done; i++) {
          if (stopped(t0)) break;
          await sleep(500);
          acceptAlertify().forEach((m) => rep.msgs.push(s.label + ': ' + m));
          done = isSigned(s.lck);
        }
        if (done) rep.ok.push(s.label); else { rep.fail.push(s.label); break; }
      }
      const L = [`Đã ký ${rep.ok.length} mục` + (rep.ok.length ? ': ' + rep.ok.join(', ') : '') + '.'];
      if (rep.signed.length) L.push('Đã ký từ trước: ' + rep.signed.join(', '));
      if (rep.skip.length) L.push('Bỏ qua: ' + rep.skip.join('; '));
      if (rep.fail.length) L.push('KHÔNG xác nhận được ký: ' + rep.fail.join(', ') + ' — dừng lại, kiểm tra cửa sổ SmartCA/e-Seal rồi chạy lại.');
      if (rep.msgs.length) L.push('Thông báo của HIS: ' + rep.msgs.join(' | '));
      toast(L, 40000);
      return L;
    } catch (e) {
      toast('Lỗi khi ký số: ' + e.message); return ['Lỗi khi ký số: ' + e.message];
    } finally {
      GM_setValue('kskAuto.sign.v1', ''); signing = false; if (btn) btn.disabled = false;
    }
  }
  window.__kskRun = { autoFill, autoSign };
  function injectUI() {
    if ($('kskAutoFill')) return;
    const mk = (id, txt, fn) => h('button', { type: 'button', id, class: 'btn btn-sm btn-warning', style: 'margin-left:6px', onclick: fn }, txt);
    const fill = mk('kskAutoFill', '⚡ Auto điền', autoFill);
    const sign = mk('kskAutoSign', '✍ Auto ký số', autoSign);
    const anchor = $('btn_ChiDinhCls');
    if (anchor && anchor.parentNode) anchor.parentNode.append(fill, sign);
    else document.body.appendChild(h('div', { style: 'position:fixed;right:70px;bottom:8px;z-index:2147482000' }, fill, sign));
    setTimeout(cacheDoctors, 1500);   // nạp danh sách bác sĩ cho bảng ⚙ bên ngoài
  }
  waitFor(() => $('txtTUANHOAN') && $('btn_ChiDinhCls'), 60000).then((ok) => { if (ok) injectUI(); });
})();

// Luồng tự động: đăng nhập HIS → Thiết lập phòng → Khám bệnh → Phiếu KSK
(function () {
  'use strict';
  const URL_SELDEPT = 'https://bvbacgiang.vncare.vn/vnpthis/main/manager.jsp?func=../admin/SelDept';
  const URL_KB = 'https://bvbacgiang.vncare.vn/vnpthis/main/manager.jsp?func=../ngoaitru/NGT02K001_KB_MHC_vs2&type=1';
  const IS_LOGIN = /\/login\/login\.jsp|\/vnpthis\/?$|\/vnpthis\/(index|login)[^/]*$/i.test(location.pathname) && window.top === window;
  const IS_SEL = /func=\.\.\/admin\/SelDept/.test(location.search);
  const IS_KB = /func=\.\.\/ngoaitru\/NGT02K001_KB_MHC_vs2/.test(location.search);
  const IS_KSK = /KSK_TREN18TUOI_TOANDAN_QD2062/.test(location.search);
  const IS_TOP = window.top === window;
  if (!(IS_LOGIN || IS_SEL || IS_KB || IS_KSK || IS_TOP)) return;
  if (window.__kskFlow) return;
  window.__kskFlow = true;
  const KEY = {
    profiles: 'kskAuto.profiles.v1',
    patient: 'kskAuto.patient.v1',
    flow: 'kskAuto.flow.v1',
    nav: 'kskAuto.nav.v1',
    cur: 'kskAuto.cur.v1',
    assign: 'kskAuto.assign.v1',
    batch: 'kskAuto.batch.v1',
  };
  const SECS = [['TUANHOAN','Nội › Tuần hoàn'],['HOHAP','Nội › Hô hấp'],['TIEUHOA','Nội › Tiêu hóa'],['THANTIETNIEU','Nội › Thận-tiết niệu'],['NOITIET','Nội › Nội tiết'],['COXUONGKHOP','Nội › Cơ xương khớp'],['THANKINH','Nội › Thần kinh'],['TAMTHAN','Nội › Tâm thần'],['DALIEU','Da liễu']].map(([lck,label])=>({lck,label}));
  const FLOW_TTL = 15*60*1000;
  const readJSON = (k,def)=>{ try{const v=GM_getValue(k,'');return v?JSON.parse(v):def;}catch(e){return def;} };
  const writeJSON = (k,v)=>GM_setValue(k,JSON.stringify(v));
  const getFlow = ()=>{const f=readJSON(KEY.flow,null);return f&&Date.now()-f.t<FLOW_TTL?f:null;};
  const setFlow = (stage)=>writeJSON(KEY.flow,{stage,t:Date.now()});
  const clearFlow = ()=>GM_setValue(KEY.flow,'');
  const getNav = ()=>Object.assign({fromDate:'',dept:'139535',sub:'143860'},readJSON(KEY.nav,{}));
  const defaultFrom = ()=>{const now=new Date();let y=now.getFullYear();if(new Date(y,9,1)>now)y-=1;return '01/10/'+y;};
  const $ = (id)=>document.getElementById(id);
  const sleep = (ms)=>new Promise((r)=>setTimeout(r,ms));
  const waitFor = async(fn,timeout=30000,step=250)=>{const t0=Date.now();while(Date.now()-t0<timeout){const r=fn();if(r)return r;await sleep(step);}return null;};
  const norm = (s)=>String(s==null?'':s).normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/đ/gi,'d').replace(/\s+/g,' ').trim().toUpperCase();
  const byText = (root,sel,re)=>[...root.querySelectorAll(sel)].find((e)=>re.test(((e.textContent||e.value|| '')+'').replace(/\s+/g,' ').trim()));
  const fire = (el,t)=>el.dispatchEvent(new Event(t,{bubbles:true}));
  const setVal = (el,v)=>{el.value=v;fire(el,'input');fire(el,'change');};
  const setSel = (el,v)=>{if(![...el.options].some((o)=>o.value===String(v)))return false;el.value=String(v);fire(el,'change');return true;};
  const gotoUrl = (u)=>{if(typeof window.__kskNav==='function')window.__kskNav(u);else location.href=u;};
  const h = (tag,attrs={},...kids)=>{const e=document.createElement(tag);for(const[k,v]of Object.entries(attrs)){if(k==='style')e.style.cssText=v;else if(k.startsWith('on'))e.addEventListener(k.slice(2),v);else e.setAttribute(k,v);}kids.flat().forEach((c)=>e.append(c&&c.nodeType?c:document.createTextNode(String(c))));return e;};
  const maxBoxH = ()=>{let H=window.innerHeight;try{H=Math.min(H,window.top.innerHeight-140);}catch(e){}return Math.max(280,Math.floor(H*0.92));};
  const boxStyle = (w)=>'background:#fff;width:min('+w+'px,95vw);max-height:'+maxBoxH()+'px;overflow-y:scroll;margin:auto;border-radius:6px;padding:16px;font-size:13px;color:#222';
  const overlayStyle = (z)=>'position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,.45);z-index:'+z+';display:flex;overflow:auto;padding:20px 0;box-sizing:border-box';
  const btn = (txt,fn,title)=>h('button',{type:'button',class:'btn btn-sm btn-warning',style:'margin:2px;cursor:pointer',title:title||'',onclick:fn},txt);
  // Thông báo nổi đã TẮT (bản 0.5.3): chỉ ghi ra Console (F12) với tiền tố [KSK flow]
  const say = (lines)=>{[].concat(lines).forEach((l)=>console.log('[KSK flow]',l));};
  const BAR_KEY='kskAuto.bar.v1';
  const bar = (kids)=>{const st=readJSON(BAR_KEY,{})||{};const body=h('div',{style:'overflow-y:auto;max-height:'+Math.max(200,maxBoxH()-60)+'px'},kids);const tgl=h('span',{style:'cursor:pointer;padding:0 6px;font-weight:700;font-size:14px',title:'Thu gọn / mở rộng'});const head=h('div',{style:'display:flex;align-items:center;justify-content:space-between;gap:12px;cursor:move;user-select:none;font-weight:700;font-size:12px;color:#555;margin-bottom:4px',title:'Kéo để di chuyển'},h('span',{},'⠿Phòng 105',h('span',{id:'kskKyHead',style:'margin-left:8px;font-weight:400;color:#222'})),tgl);const el=h('div',{id:'kskFlowBar',style:'position:fixed;z-index:2147482000;background:rgba(255,255,255,.96);border:1px solid #888;border-radius:6px;padding:6px 8px;font-size:13px;box-shadow:0 2px 8px rgba(0,0,0,.3);max-width:440px;color:#222'},head,body);const place=(x,y)=>{const mx=Math.max(0,window.innerWidth-60),my=Math.max(0,window.innerHeight-30);el.style.left=Math.min(Math.max(0,x),mx)+'px';el.style.top=Math.min(Math.max(0,y),my)+'px';el.style.right='auto';el.style.bottom='auto';};if(typeof st.x==='number'&&typeof st.y==='number')place(st.x,st.y);else{el.style.right='12px';el.style.bottom='60px';}const collapse=(c)=>{body.style.display=c?'none':'';tgl.textContent=c?'▸':'▾';};collapse(!!st.c);tgl.addEventListener('click',(e)=>{e.stopPropagation();const c=body.style.display!=='none';collapse(c);writeJSON(BAR_KEY,Object.assign(readJSON(BAR_KEY,{})||{},{c}));});head.addEventListener('mousedown',(e)=>{if(e.target===tgl||e.button!==0)return;const r=el.getBoundingClientRect();const dx=e.clientX-r.left,dy=e.clientY-r.top;const move=(ev)=>place(ev.clientX-dx,ev.clientY-dy);const up=()=>{document.removeEventListener('mousemove',move);document.removeEventListener('mouseup',up);const r2=el.getBoundingClientRect();writeJSON(BAR_KEY,Object.assign(readJSON(BAR_KEY,{})||{},{x:Math.round(r2.left),y:Math.round(r2.top)}));};document.addEventListener('mousemove',move);document.addEventListener('mouseup',up);e.preventDefault();});document.body.appendChild(el);return body;};
  let rerender = ()=>{};
  const BATCH_TTL = 60*60*1000;
  const getBatch = ()=>{const b=readJSON(KEY.batch,null);return b&&Date.now()-b.t<BATCH_TTL?b:null;};
  const setBatch = (b)=>writeJSON(KEY.batch,Object.assign(b,{t:Date.now()}));
  const clearBatch = ()=>GM_setValue(KEY.batch,'');
  const findProfile = (u)=>readJSON(KEY.profiles,[]).find((p)=>p.hisUser===u);
  const who = (b)=>{const p=findProfile(b.queue[b.idx]);return p?(p.label||p.hisUser):b.queue[b.idx];};
  function doLogout(){let doc=document;try{doc=window.top.document;}catch(e){}const a=[...doc.querySelectorAll('ul.dropDownMenu a, a')].find((x)=>/^Đăng xuất$/i.test((x.textContent||'').trim()));if(!a)return false;a.click();return true;}
  function batchNext(lines){const b=getBatch();if(!b||b.phase!=='run')return;b.results.push({who:who(b),lines:[].concat(lines||[])});b.phase='next';setBatch(b);if(!doLogout()){b.results.push({who:'—',lines:['Không tìm thấy nút Đăng xuất của HIS nên dừng. Bạn tự đăng xuất rồi chạy lại.']});GM_setValue(KEY.batch,'');say(b.results.map((r)=>r.who+': '+r.lines.join(' ')),60000);}}
  const batchFail = (msg)=>batchNext(['⚠ '+msg]);
  const stopFlow = (msg)=>{clearFlow();say(msg);batchFail(msg);};
  function batchLogin(b){const p=findProfile(b.queue[b.idx]);if(!p){clearBatch();return say('Không thấy tài khoản '+b.queue[b.idx]+' trong danh sách');}b.tried=b.idx;b.phase='run';setBatch(b);say('Chạy tất cả ('+(b.mode==='sign'?'ký số':'điền')+'): bác sĩ '+(b.idx+1)+'/'+b.queue.length+' — '+(p.label||p.hisUser),60000);if(!loginAs(p))clearBatch();}
  const ownersOf = (ps,l)=>ps.filter((q)=>(q.sections||[]).includes(l));
  const conflictsOf = (ps)=>SECS.map((x)=>Object.assign({},x,{cands:ownersOf(ps,x.lck)})).filter((x)=>x.cands.length>1);
  const effectiveOf = (p,ps,assign)=>window.__kskEffectiveOf(p,ps,assign);
  function askAssign(conflicts,assign,title){return new Promise((resolve)=>{const chosen={};conflicts.forEach((c)=>{if(c.cands.some((q)=>q.hisUser===assign[c.lck]))chosen[c.lck]=assign[c.lck];});const radios={};const note=h('div',{style:'color:#b00;min-height:18px;margin-top:6px'});const setChoice=(lck,user)=>{chosen[lck]=user;(radios[lck]||[]).forEach((r)=>{r.checked=r.value===user;});};const people=[];conflicts.forEach((c)=>c.cands.forEach((q)=>{if(!people.some((x)=>x.hisUser===q.hisUser))people.push(q);}));const done=(v)=>{overlay.remove();resolve(v);};const rows=conflicts.map((c)=>{radios[c.lck]=[];return h('div',{style:'display:flex;align-items:center;gap:14px;padding:4px 0;border-bottom:1px solid #eee;flex-wrap:wrap'},h('div',{style:'width:170px;font-weight:600'},c.label),...c.cands.map((q)=>{const r=h('input',{type:'radio',name:'kskAsg_'+c.lck,value:q.hisUser});r.checked=chosen[c.lck]===q.hisUser;r.addEventListener('change',()=>{chosen[c.lck]=q.hisUser;});radios[c.lck].push(r);return h('label',{style:'margin:0;font-weight:400;white-space:nowrap'},r,' '+(q.label||q.hisUser));}));});const quick=people.map((q)=>btn('Tất cả → '+(q.label||q.hisUser),()=>{conflicts.forEach((c)=>{if(c.cands.some((x)=>x.hisUser===q.hisUser))setChoice(c.lck,q.hisUser);});},'Chọn bác sĩ này cho mọi mục mà bác sĩ đó có tick'));const box=h('div',{style:boxStyle(820)},h('h4',{style:'margin:0 0 6px'},title||'🧩 Nhiều bác sĩ cùng phụ trách một mục — chọn ai làm'),h('div',{style:'color:#555;margin-bottom:6px'},'Chỉ bác sĩ được chọn mới điền / ký mục đó. Lựa chọn được nhớ cho các lần sau.'),h('div',{style:'margin-bottom:6px'},...quick),...rows,note,h('div',{style:'margin-top:10px;display:flex;gap:8px;justify-content:flex-end'},h('button',{type:'button',class:'btn btn-sm btn-default',onclick:()=>done(null)},'Huỷ'),h('button',{type:'button',class:'btn btn-sm btn-primary',onclick:()=>{const miss=conflicts.filter((c)=>!chosen[c.lck]).map((c)=>c.label);if(miss.length){note.textContent='Chưa chọn: '+miss.join(', ');return;}done(Object.assign({},assign,chosen));}},'Xác nhận')));const overlay=h('div',{style:overlayStyle(2147483002)},box);document.body.appendChild(overlay);});}
  window.__kskAssign={async ensure(){const ps=readJSON(KEY.profiles,[]);const cur=readJSON(KEY.cur,null);const me=cur&&ps.find((p)=>p.hisUser===cur.hisUser);if(!me)return true;const assign=readJSON(KEY.assign,{})||{};const conf=conflictsOf(ps).filter((c)=>c.cands.some((q)=>q.hisUser===me.hisUser));if(!conf.some((c)=>!c.cands.some((q)=>q.hisUser===assign[c.lck])))return true;const res=await askAssign(conf,assign);if(!res)return false;writeJSON(KEY.assign,res);return true;}};
  async function startBatch(mode){const patient=readJSON(KEY.patient,null);if(!patient||!patient.name)return say('Chưa có bệnh nhân: vào trang Khám bệnh, chọn bệnh nhân rồi bấm ▶ Phiếu KSK một lần (script tự nhớ bệnh nhân đó).');const all=readJSON(KEY.profiles,[]).filter((p)=>p.hisUser);let assign=readJSON(KEY.assign,{})||{};const conf=conflictsOf(all);if(conf.length){const res=await askAssign(conf,assign);if(!res)return say('Đã huỷ, chưa chạy gì.',4000);assign=res;writeJSON(KEY.assign,assign);}const withEff=all.filter((p)=>p.hisPass).map((p)=>({p,e:effectiveOf(p,all,assign)})).filter((x)=>x.e.sections.length);if(!withEff.length)return say('Chưa có bác sĩ nào đủ tài khoản HIS và đã tick/được chọn mục phụ trách (vào ⚙).');batchLogin({mode,queue:withEff.map((x)=>x.p.hisUser),idx:0,phase:'run',tried:-1,results:[]});}
  function batchOnLogin(){const b=getBatch();if(!b)return;if(b.phase==='next'){b.idx+=1;if(b.idx>=b.queue.length){clearBatch();const lines=['Xong chạy tất cả ('+(b.mode==='sign'?'ký số':'điền')+'), đã đăng xuất hết.'];b.results.forEach((r)=>lines.push(r.who+': '+r.lines.join(' | ')));say(lines,300000);return;}batchLogin(b);}else if(b.tried===b.idx){clearBatch();say('Dừng chạy tất cả: đăng nhập '+who(b)+' không thành công (kiểm tra mật khẩu HIS).',30000);}}
  async function batchStep(){const b=getBatch();if(!b||b.phase!=='run')return;if(b.stepDone===b.idx)return;b.stepDone=b.idx;setBatch(b);const ready=await waitFor(()=>$('txtTUANHOAN')&&$('btn_ChiDinhCls')&&window.__kskRun,60000);if(!ready)return batchFail('không thấy form KSK');await sleep(1500);let lines=[];try{lines=(b.mode==='sign'?await window.__kskRun.autoSign({batch:true}):await window.__kskRun.autoFill({batch:true}))||[];}catch(e){lines=['Lỗi: '+e.message];}await sleep(1500);batchNext(lines);}
  const closeSettings = ()=>{const m=$('kskFlowModal');if(m)m.remove();};
  // ===== ⚙ Cài đặt chung (bản 0.5.4): tài khoản bác sĩ + toàn bộ cài đặt phiếu KSK =====
  const CFG_KEY='kskAuto.cfg.v1';
  const CFG_DEF={textNormal:'Bình thường',phanLoai:'1',saveMode:'section',overwrite:false,onlyMine:true,signNoAsk:true,doctors:{}};
  const loadCfg=()=>{const o=readJSON(CFG_KEY,{})||{};['none','thiLuc','noiThuong','noiTham','hamTren','hamDuoi','exclude','autoGender'].forEach((k)=>{delete o[k];});return Object.assign({},CFG_DEF,o,{doctors:Object.assign({},o.doctors||{})});};
  function openSettings(){
    closeSettings();
    const profiles=readJSON(KEY.profiles,[]);
    const cfg=loadCfg();
    const docCache=readJSON('kskAuto.docList.v1',null);
    const docs=(docCache&&docCache.list)||[];
    const inp=(val,ph,type)=>{const i=h('input',{type:type||'text',placeholder:ph||'',style:'width:100%;padding:3px 6px'});i.value=val||'';return i;};
    const sec=(t)=>h('div',{style:'font-weight:700;margin-top:12px'},t);
    // 1) Tài khoản bác sĩ
    const pRows=[];const pBox=h('div',{});
    const addRow=(p={})=>{const r={label:inp(p.label,'Tên hiển thị'),hisUser:inp(p.hisUser,'Tên đăng nhập HIS'),hisPass:inp(p.hisPass,'Mật khẩu HIS','password'),caUser:inp(p.caUser,'Tài khoản CA'),caPass:inp(p.caPass,'Mật khẩu CA','password')};
      r.chks=SECS.map((x)=>{const c=h('input',{type:'checkbox'});c.checked=(p.sections||[]).includes(x.lck);return{lck:x.lck,el:c,node:h('label',{style:'margin:0 10px 0 0;font-weight:400;white-space:nowrap'},c,' '+x.label)};});
      r.row=h('div',{style:'border:1px solid #ddd;border-radius:4px;padding:6px;margin:6px 0'},
        h('div',{style:'display:grid;grid-template-columns:repeat(5,1fr) 40px;gap:6px'},r.label,r.hisUser,r.hisPass,r.caUser,r.caPass,
          h('button',{type:'button',class:'btn btn-sm btn-default',title:'Xoá bác sĩ này',onclick:()=>{r.row.remove();pRows.splice(pRows.indexOf(r),1);}},'✖')),
        h('div',{style:'margin-top:4px'},h('b',{},'Phụ trách: '),...r.chks.map((c)=>c.node)));
      pRows.push(r);pBox.appendChild(r.row);};
    profiles.forEach(addRow);if(!profiles.length)addRow();
    // 2) Bác sĩ khám của từng mục (danh sách lấy từ phiếu KSK đã mở gần nhất)
    const mkDoc=(val)=>{const sl=h('select',{style:'width:100%;padding:3px'},h('option',{value:''},'— không đặt (bỏ qua) —'),docs.map((d)=>h('option',{value:d.value},d.text)));
      if(val&&!docs.some((d)=>d.value===val))sl.appendChild(h('option',{value:val},'(mã '+val+' – đã lưu trước đó)'));sl.value=val||'';return sl;};
    const docSel={};const allSel=mkDoc('');
    const docRows=SECS.map((x)=>{docSel[x.lck]=mkDoc(cfg.doctors[x.lck]);return h('div',{style:'display:grid;grid-template-columns:200px 1fr;gap:8px;align-items:center;margin:3px 0'},h('div',{},x.label),docSel[x.lck]);});
    // 3) Giá trị mặc định
    const fText=inp(cfg.textNormal,'Ô nhận xét các mục khám');
    const ROMAN=['','I','II','III','IV','V'];
    const plSel=h('select',{style:'padding:3px'},['1','2','3','4','5'].map((v)=>h('option',{value:v},'Loại '+ROMAN[+v])));plSel.value=cfg.phanLoai;
    // 4) Lưu & tuỳ chọn
    const saveSel=h('select',{style:'padding:3px'},h('option',{value:'section'},'Bấm nút Lưu của từng mục'),h('option',{value:'main'},'Chỉ bấm nút Lưu chung ở dưới'),h('option',{value:'none'},'Không tự lưu (chỉ điền)'));saveSel.value=cfg.saveMode;
    const chk=(v)=>{const c=h('input',{type:'checkbox'});c.checked=!!v;return c;};
    const chkOver=chk(cfg.overwrite),chkMine=chk(cfg.onlyMine),chkNoAsk=chk(cfg.signNoAsk!==false);
    const row=(c,t)=>h('div',{style:'margin:4px 0'},h('label',{style:'margin:0;font-weight:400'},c,' '+t));
    // 5) Bản 0.7.0: mục tính là "Đã ký ✅"
    const MUC_DEF=['TIEUHOA','THANTIETNIEU','NOITIET'];
    const mucCur=(()=>{const v=readJSON('kskKy.muc.v1',null);return Array.isArray(v)&&v.length?v:MUC_DEF;})();
    const mucChk=SECS.map((x)=>{const c=h('input',{type:'checkbox'});c.checked=mucCur.includes(x.lck);return{lck:x.lck,el:c,node:h('label',{style:'margin:0 12px 0 0;font-weight:400;white-space:nowrap'},c,' '+x.label)};});
    const mucSet=(arr)=>mucChk.forEach((c)=>{c.el.checked=arr.includes(c.lck);});
    const mucNote=h('div',{style:'color:#b00;min-height:16px'});
    const mucBtn=(t,fn)=>h('button',{type:'button',class:'btn btn-sm btn-default',style:'margin-right:6px',onclick:fn},t);
    const box=h('div',{style:boxStyle(1000)},
      h('h4',{style:'margin:0 0 8px'},'⚙ Phòng 105 — cài đặt'),
      h('div',{style:'font-weight:700'},'1) Tài khoản bác sĩ (4 thông tin + khoa phụ trách)'),
      h('div',{style:'color:#666;margin-bottom:4px'},'Mật khẩu được lưu dạng chữ thường trong Tampermonkey của máy này.'),
      pBox,h('button',{type:'button',class:'btn btn-sm btn-default',onclick:()=>addRow()},'+ Thêm bác sĩ'),
      sec('2) Bác sĩ khám của từng mục (phiếu KSK)'),
      docs.length?h('div',{style:'color:#666'},'Danh sách bác sĩ lấy từ phiếu KSK mở lúc '+new Date(docCache.t).toLocaleString('vi-VN')+'.')
                 :h('div',{style:'color:#b00'},'Chưa có danh sách bác sĩ: Phiếu KSK một lần (script tự đọc danh sách), rồi mở lại bảng này.'),
      h('div',{style:'display:grid;grid-template-columns:200px 1fr 90px;gap:8px;align-items:center;margin:6px 0;padding:6px;background:#f3f6fb'},
        h('div',{style:'font-weight:600'},'Áp dụng cho TẤT CẢ'),allSel,
        h('button',{type:'button',class:'btn btn-sm btn-default',onclick:()=>{Object.values(docSel).forEach((x)=>{x.value=allSel.value;});}},'Áp dụng')),
      docRows,
      sec('3) Giá trị mặc định'),
      h('div',{style:'display:grid;grid-template-columns:2fr 1fr;gap:8px;margin:6px 0'},
        h('label',{style:'display:block;margin:0'},h('div',{style:'font-weight:600'},'Ô nhận xét các mục khám'),fText),
        h('label',{style:'display:block;margin:0'},h('div',{style:'font-weight:600'},'Phân loại mặc định'),plSel)),
      sec('4) Lưu & tuỳ chọn'),
      h('div',{style:'margin:6px 0'},h('label',{style:'margin:0'},'Sau khi điền: ',saveSel)),
      row(chkOver,'Ghi đè cả ô đã có nội dung (mặc định: chỉ điền ô trống)'),
      row(chkMine,'Chỉ điền các mục gán cho bác sĩ đang đăng nhập'),
      row(chkNoAsk,'Mở phiếu → tự điền → ký số ngay, không hỏi lại (không chờ)'),
      sec('5) Mục tính là "Đã ký ✅" (dấu trên lưới Khám bệnh, 📋 DS 2 phòng, nút ✍, ⏱ Tự ký 5′)'),
      h('div',{style:'color:#666'},'Bệnh nhân được dấu ✅ khi TẤT CẢ mục đã tick đều đã ký số. Mặc định: Tiêu hóa, Thận-tiết niệu, Nội tiết.'),
      h('div',{style:'margin:4px 0'},...mucChk.map((c)=>c.node)),
      h('div',{},mucBtn('Chọn tất cả',()=>mucSet(SECS.map((x)=>x.lck))),mucBtn('Bỏ chọn',()=>mucSet([])),mucBtn('Về 3 mục mặc định',()=>mucSet(MUC_DEF))),
      mucNote,
      h('div',{style:'margin-top:12px;display:flex;gap:8px;justify-content:flex-end'},
        h('button',{type:'button',class:'btn btn-sm btn-default',onclick:()=>{if(confirm('Khôi phục cài đặt phiếu KSK về mặc định (bác sĩ từng mục, giá trị, cách lưu)? Tài khoản bác sĩ giữ nguyên.')){GM_setValue(CFG_KEY,'{}');closeSettings();say('Đã khôi phục mặc định');}}},'Khôi phục mặc định'),
        h('button',{type:'button',class:'btn btn-sm btn-default',onclick:closeSettings},'Đóng'),
        h('button',{type:'button',class:'btn btn-sm btn-primary',onclick:()=>{
          const ps=pRows.map((r)=>({label:r.label.value.trim(),hisUser:r.hisUser.value.trim(),hisPass:r.hisPass.value,caUser:r.caUser.value.trim(),caPass:r.caPass.value,sections:r.chks.filter((c)=>c.el.checked).map((c)=>c.lck)})).filter((p)=>p.label||p.hisUser||p.caUser);
          const mucSel=mucChk.filter((c)=>c.el.checked).map((c)=>c.lck);
          if(!mucSel.length){mucNote.textContent='Mục 5: phải tick ít nhất 1 mục.';mucNote.scrollIntoView({block:'center'});return;}
          writeJSON(KEY.profiles,ps);
          const n=loadCfg();
          n.textNormal=fText.value.trim();n.phanLoai=plSel.value;n.saveMode=saveSel.value;
          n.overwrite=chkOver.checked;n.onlyMine=chkMine.checked;n.signNoAsk=chkNoAsk.checked;
          n.doctors={};Object.entries(docSel).forEach(([k,x])=>{if(x.value)n.doctors[k]=x.value;});
          writeJSON(CFG_KEY,n);
          writeJSON('kskKy.muc.v1',mucSel);
          if(typeof window.__kskKyRefresh==='function')window.__kskKyRefresh();
          closeSettings();say('Đã lưu cài đặt',4000);rerender();}},'Lưu')));
    document.body.appendChild(h('div',{id:'kskFlowModal',style:overlayStyle(2147483001)},box));
  }
  const assignText = (p)=>{const names=(SECS).filter((x)=>(p.sections||[]).includes(x.lck)).map((x)=>x.label);return names.length?'Phụ trách: '+names.join(', '):'Chưa gán khoa (vào ⚙)';};
  async function initLoginWhenReady(){if(/login\.jsp/i.test(location.pathname))return initLogin();const f=await waitFor(()=>{const e=findLoginEls();return e.pw&&e.u&&e.b?e:null;},12000);if(f)initLogin();else initOther();}
  function initLogin(){GM_setValue(KEY.cur,'');{const g=readJSON('kskKy.gom.v1',null);if(g&&!g.auto&&g.owner===myTab()){GM_setValue('kskKy.gom.v1','');GM_setValue('kskKy.xp.v1','');}}const holder=bar([]);rerender=()=>{const profiles=readJSON(KEY.profiles,[]);holder.replaceChildren(h('div',{style:'font-weight:700;margin-bottom:4px'},'Phòng 105 — đăng nhập nhanh'),...profiles.map((p)=>h('div',{},btn('🔑 '+(p.label||p.hisUser),()=>loginAs(p),'Đăng nhập và đi tiếp tới phiếu KSK'),h('div',{style:'color:#555;font-size:12px;margin:0 0 4px 4px'},assignText(p)))),h('div',{style:'border-top:1px solid #ddd;margin-top:4px;padding-top:4px'},btn('▶▶ Điền tất cả',()=>startBatch('fill'),'Lần lượt từng bác sĩ: đăng nhập → mở phiếu → Auto điền → đăng xuất'),btn('▶▶ Ký số tất cả',()=>startBatch('sign'),'Lần lượt từng bác sĩ: đăng nhập → mở phiếu → Auto ký số → đăng xuất')),h('div',{},btn('🧩 Chia mục trùng',async()=>{const ps=readJSON(KEY.profiles,[]).filter((p)=>p.hisUser);const conf=conflictsOf(ps);if(!conf.length)return say('Không có mục nào trùng giữa các bác sĩ.',4000);const res=await askAssign(conf,readJSON(KEY.assign,{})||{});if(res){writeJSON(KEY.assign,res);say('Đã lưu cách chia mục.',4000);}},'Chọn ai làm mục mà nhiều bác sĩ cùng tick'),btn('⚙ Tài khoản & cài đặt',openSettings)));};rerender();batchOnLogin();autoRelogin();}
  // ===== Bản 0.7.0: ⏱ Tự ký 5′ – phiên HIS hết hạn thì tự đăng nhập lại bằng 🔑 rồi chạy tiếp =====
  const AUTO_KEY='kskKy.auto.v1';
  const myTab=()=>{try{let t=sessionStorage.getItem('kskKy.tab.v1');if(!t){t=Math.random().toString(36).slice(2);sessionStorage.setItem('kskKy.tab.v1',t);}return t;}catch(e){return '';}};
  // Bản 0.7.1: nút ✍ ở bảng phòng kia → tạm Thiết lập phòng sang phòng đó rồi quay về (kskKy.xp.v1)
  const xpFresh=()=>{const x=readJSON('kskKy.xp.v1',null);return x&&Date.now()-x.t<10*60*1000&&(x.phase==='go'||x.phase==='back')?x:null;};
  const autoReloginFresh=()=>{const au=readJSON(AUTO_KEY,null);return !!(au&&au.on&&au.reloginAt&&Date.now()-au.reloginAt<5*60*1000)?au:null;};
  function autoRelogin(){const st=readJSON(AUTO_KEY,null);if(!st||!st.on||st.owner!==myTab()||getBatch())return;const addLog=(txt)=>{const lg=readJSON('kskKy.log.v1',[])||[];lg.unshift({t:Date.now(),ten:'—',ma:'',kq:txt});writeJSON('kskKy.log.v1',lg.slice(0,200));};const off=(why)=>{const s=readJSON(AUTO_KEY,{})||{};s.on=false;writeJSON(AUTO_KEY,s);say('Tự ký 5′: TẮT – '+why);addLog('⏱ Tắt: '+why);};if(st.reloginAt&&Date.now()-st.reloginAt<3*60*1000)return off('tự đăng nhập lại không thành công');const p=findProfile(st.prof);if(!p||!p.hisPass)return off('phiên HIS hết hạn, không có tài khoản 🔑 kèm mật khẩu để tự đăng nhập lại');let cancel=false;const note=h('div',{id:'kskKyRelogin',style:'position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:2147483003;background:#fff3e0;border:2px solid #e65100;border-radius:6px;padding:8px 12px;font-size:13px;color:#222;box-shadow:0 2px 8px rgba(0,0,0,.3)'},'⏱ Tự ký 5′: phiên HIS hết hạn → sau 5 giây tự đăng nhập lại bằng 🔑 '+(p.label||p.hisUser)+' ',h('button',{type:'button',class:'btn btn-sm btn-default',onclick:()=>{cancel=true;note.remove();off('bạn bấm Huỷ ở trang đăng nhập');}},'Huỷ (tắt tự ký)'));document.body.appendChild(note);setTimeout(()=>{if(cancel)return;note.remove();const s=readJSON(AUTO_KEY,null);if(!s||!s.on)return;s.reloginAt=Date.now();writeJSON(AUTO_KEY,s);addLog('⏱ Phiên hết hạn → tự đăng nhập lại '+(p.label||p.hisUser));if(!loginAs(p))off('không đăng nhập lại được (không thấy ô đăng nhập)');},5000);}
  function findLoginEls(){let u=$('login-username'),pw=$('login-password'),b=$('btn-login');if(!pw)pw=document.querySelector('input[type=password]');if(!u&&pw){const form=pw.form||document;u=[...form.querySelectorAll('input')].find((i)=>['text','email',''].includes((i.type||'').toLowerCase())&&i!==pw&&i.type!=='hidden');}if(!b&&pw){const form=pw.form||document;b=[...form.querySelectorAll('button,input[type=submit],input[type=button],a')].find((x)=>/đăng nhập|dang nhap|login/i.test((x.textContent||x.value||'').trim()))||form.querySelector('button[type=submit],input[type=submit]');}return{u,pw,b};}
  function loginAs(p){const{u,pw,b}=findLoginEls();if(!u||!pw||!b){say('Không thấy ô đăng nhập của HIS');return false;}if(!p.hisUser||!p.hisPass){say('Tài khoản này thiếu tên đăng nhập/mật khẩu HIS (vào ⚙ để bổ sung)');return false;}setFlow('room');writeJSON(KEY.cur,{hisUser:p.hisUser});setVal(u,p.hisUser);setVal(pw,p.hisPass);b.click();return true;}
  async function initSelDept(){rerender=()=>{};bar([btn('⚙ Cài đặt',openSettings)]);const f=getFlow();if(!f)return;if(f.stage==='kb'){gotoUrl(URL_KB);return;}if(f.stage!=='room')return;say('Bước 1/6: thiết lập phòng…',30000);const nav=getNav();const au=autoReloginFresh();if(au){if(au.dept)nav.dept=au.dept;if(au.room)nav.sub=au.room;}const xp=xpFresh();if(xp){const r=xp.phase==='back'?xp.back:xp.to;if(r&&r.dept)nav.dept=r.dept;if(r&&r.sub)nav.sub=r.sub;}const dept=await waitFor(()=>{const s=$('divSelectcboDEPT_ID');return s&&s.options.length>1&&s;},20000);if(!dept)return stopFlow('Dừng: không thấy ô chọn Khoa');if(nav.dept&&dept.value!==nav.dept&&!setSel(dept,nav.dept))return stopFlow('Dừng: Khoa value '+nav.dept+' không có trong danh sách');const sub=$('divSelectcboSUBDEPT_ID');if(nav.sub){const ok=await waitFor(()=>sub&&[...sub.options].some((o)=>o.value===nav.sub),20000);if(!ok)return stopFlow('Dừng: Phòng value '+nav.sub+' không có trong danh sách');if(sub.value!==nav.sub)setSel(sub,nav.sub);}const okBtn=$('divSelectbtnOK');if(!okBtn)return stopFlow('Dừng: không thấy nút Thiết lập phòng');setFlow('kb');okBtn.click();}
  let aborted=false;
  const checkAbort=()=>{if(aborted)throw new Error('đã dừng theo yêu cầu');};
  const gridRows=()=>[...document.querySelectorAll('#grdDSBenhNhan tr.jqgrow')];
  const rowCells=(r)=>[...r.cells].map((c)=>norm(c.textContent));
  const isSelected=(r)=>!!r&&(r.getAttribute('aria-selected')==='true'||r.classList.contains('ui-state-highlight'));
  function findRows(p){const n=norm(p.name),y=norm(p.year),s=norm(p.stt);return gridRows().filter((r)=>{const c=rowCells(r);return c.includes(n)&&(!y||c.includes(y))&&(!s||c.includes(s));});}
  function readSelected(){const row=document.querySelector('#grdDSBenhNhan tr.jqgrow[aria-selected="true"]')||document.querySelector('#grdDSBenhNhan tr.jqgrow.ui-state-highlight');if(!row)return null;const grid=$('grdDSBenhNhan');const view=grid&&grid.closest('.ui-jqgrid');const ths=view?[...view.querySelectorAll('tr.ui-jqgrid-labels th')]:[];const aligned=ths.length===row.cells.length;const idx=(re)=>(aligned?ths.findIndex((th)=>re.test(norm(th.textContent))):-1);const cell=(i)=>(i>=0&&row.cells[i]?row.cells[i].textContent.trim():'');let name=cell(idx(/HO TEN/)),year=cell(idx(/NAM SINH/)),stt=cell(idx(/SO TT/));if(!name||!year||!stt){const t=[...row.cells].map((c)=>c.textContent.trim());year=year||t.find((x)=>/^(19|20)\d{2}$/.test(x))||'';stt=stt||t.find((x)=>/^\d{3,5}$/.test(x)&&x!==year)||'';name=name||t.filter((x)=>/\S+\s+\S+/.test(x)&&!/\d/.test(x)).sort((a,b)=>b.length-a.length)[0]||'';}return{name,year,stt};}
  function triggerGridSearch(){try{const uw=typeof unsafeWindow!=='undefined'?unsafeWindow:window;const g=uw.document.getElementById('grdDSBenhNhan');if(g&&typeof g.triggerToolbar==='function'){g.triggerToolbar();return true;}}catch(e){}['gs_TENBENHNHAN','gs_NAMSINH'].forEach((id)=>{const el=$(id);if(!el)return;['a','Enter'].forEach((k)=>el.dispatchEvent(new KeyboardEvent('keydown',{key:k,keyCode:k==='Enter'?13:65,which:k==='Enter'?13:65,bubbles:true})));});return false;}
  async function openKskForm(warn){say('Khác → Nhập KSK trên 18 tuổi…',60000);const toggle=$('toolbarIdbtnKHAC');const item=document.querySelector('#toolbarIdbtnKSKTREN18TUOI a');if(!toggle||!item)throw new Error('không thấy menu Khác → Nhập KSK trên 18 tuổi (đã chọn bệnh nhân chưa?)');if(item.parentElement.classList.contains('disabled'))throw new Error('mục "Nhập KSK trên 18 tuổi" đang bị khoá');setFlow('ksk');toggle.click();await sleep(300);item.click();say(['Đã Mở Phiếu KSK.',warn].filter(Boolean),8000);}
  async function openPatient(opts){opts=(opts&&opts.search)?opts:null;aborted=false;try{sessionStorage.removeItem('kskAuto.edited.v1');}catch(e){}const manual=!getBatch()&&!opts;if(manual){const cur=readSelected();if(!cur||!cur.name)return say('Hãy click chọn bệnh nhân trong danh sách trước, rồi bấm ▶Phiếu KSK.',8000);writeJSON(KEY.patient,cur);try{say('Phiếu KSK cho '+cur.name+' (đã bỏ qua tìm kiếm)…',60000);await openKskForm('');return;}catch(e){clearFlow();say('Dừng ở luồng tự động: '+e.message,20000);return;}}const p=readJSON(KEY.patient,null);if(!p||!p.name)return say('Chưa có bệnh nhân: chọn bệnh nhân rồi bấm ▶ Mở phiếu KSK một lần.');const nav=getNav();try{const TRIES=6;let warn='',selected=false,lastWhy='';for(let attempt=1;attempt<=TRIES&&!selected;attempt++){checkAbort();const tag=attempt>1?' (thử lại '+attempt+'/'+TRIES+')':'';say('Bước 2/6: đặt Từ ngày…'+tag,60000);const addon=await waitFor(()=>$('lblTuNgay')&&$('grdDSBenhNhan')&&$('lblTuNgay'),attempt===1?30000:8000);const fromInput=addon&&addon.parentElement.querySelector('input');if(!fromInput){lastWhy='không thấy ô "Từ ngày" hoặc danh sách bệnh nhân';await sleep(1500);continue;}setVal(fromInput,(opts&&opts.fromDate)||nav.fromDate||defaultFrom());checkAbort();say('Bước 3/6: bấm Tìm kiếm…'+tag,60000);const scope=$('timkiemDiv')||document;const sb=byText(scope,'button,input[type=button],input[type=submit],a',/Tìm kiếm/i)||byText(document,'button,input[type=button],input[type=submit]',/Tìm kiếm/i);if(!sb){lastWhy='không thấy nút "Tìm kiếm"';await sleep(1500);continue;}sb.click();await sleep(2000);checkAbort();const gName=$('gs_TENBENHNHAN'),gYear=$('gs_NAMSINH');if(gName)setVal(gName,p.name);if(gYear&&p.year)setVal(gYear,p.year);triggerGridSearch();await sleep(2000);say('Bước 4/6: chọn bệnh nhân '+p.name+(p.stt?' (STT '+p.stt+')':'')+'…'+tag,60000);let rows=[];for(let i=0;i<12&&!rows.length;i++){checkAbort();rows=findRows(p);if(!rows.length)await sleep(700);}if(!rows.length){lastWhy='không thấy bệnh nhân trong danh sách (kiểm tra họ tên/năm sinh/Số TT và "Từ ngày")';continue;}warn=rows.length>1&&!p.stt?'Có '+rows.length+' dòng trùng, đã chọn dòng đầu (nên nhập Số TT)':'';for(let t=0;t<3&&!selected;t++){checkAbort();const row=findRows(p)[0];if(!row){await sleep(700);continue;}const td=[...row.cells].find((c)=>norm(c.textContent)===norm(p.name))||row.cells[row.cells.length-1];td.click();await sleep(800);selected=isSelected(findRows(p)[0]);}if(!selected)lastWhy='không chọn được dòng bệnh nhân';}if(!selected)throw new Error(lastWhy+' — đã thử '+TRIES+' lần');await openKskForm(warn);}catch(e){clearFlow();say('Dừng ở luồng tự động: '+e.message,20000);batchFail(e.message);}}
  window.__kskOpenPatient=openPatient;   // bản 0.7.0: nút ✍ và ⏱ Tự ký 5′ dùng lại đúng luồng ▶Phiếu KSK
  function initKB(){rerender=()=>{};bar([h('div',{style:'margin-bottom:2px'},btn('▶Phiếu KSK',openPatient,'Click chọn bệnh nhân trong danh sách rồi bấm: Khác → Nhập KSK → tự điền → hỏi lại trước khi ký số'),btn('⏹',()=>{aborted=true;clearFlow();clearBatch();GM_setValue('kskAuto.stop.v1',Date.now());say('Đã dừng (kể cả Auto điền / ký số đang chạy)',4000);},'Dừng luồng tự động, chạy tất cả, và Auto điền/ký số đang chạy'),btn('⚙',openSettings)),h('div',{id:'kskKyRow',style:'display:none;border-top:1px solid #ddd;margin-top:4px;padding-top:4px'})]);const f=getFlow();if(f&&f.stage==='kb'){if(autoReloginFresh()||xpFresh())clearFlow();else setTimeout(openPatient,800);}}
  async function initKSK(){const f=getFlow();if(!f||f.stage!=='ksk')return;const pane=await waitFor(()=>$('tabKhamLamSang'),30000);if(!pane){clearFlow();batchFail('không mở được phiếu KSK');return;}await sleep(800);const shown=()=>pane.classList.contains('active')||pane.classList.contains('in')||pane.getClientRects().length>0;if(!shown()){const a=document.querySelector('a[href="#tabKhamLamSang"]')||byText(document,'a,button,li',/^Khám thể lực - lâm sàng$/);if(a)a.click();}clearFlow();if(getBatch()){say('Đã mở phiếu KSK, đang ở tab Khám thể lực - lâm sàng. Bấm ⚡ Auto điền để điền các mục của bạn.',10000);batchStep();}else{manualChain();}}
  // Bản 0.7.0: khi mở phiếu từ nút ✍ hoặc ⏱ Tự ký 5′ (có "job"), ký luôn không hỏi và báo kết quả về trang Khám bệnh qua kskKy.done.v1
  async function manualChain(){const job=readJSON('kskKy.job.v1',null);const isJob=!!job&&Date.now()-job.t<10*60*1000;const done=(ls)=>{if(isJob)writeJSON('kskKy.done.v1',{t:Date.now(),jt:job.t,lines:[].concat(ls||[])});};const ready=await waitFor(()=>$('txtTUANHOAN')&&$('btn_ChiDinhCls')&&window.__kskRun,60000);if(!ready){done(['⚠ Không thấy form KSK để tự điền']);return say('Không thấy form KSK để tự điền. Bấm ⚡ Auto điền thủ công.',10000);}await sleep(1500);say('Đang tự điền các mục của bạn…',60000);const o=isJob&&job.auto?{batch:true}:undefined;let lines=[];try{lines=(await window.__kskRun.autoFill(o))||[];}catch(e){done(['Lỗi khi tự điền: '+e.message]);return say('Lỗi khi tự điền: '+e.message,15000);}await sleep(800);let noAsk=true;try{const c0=JSON.parse(GM_getValue('kskAuto.cfg.v1','{}'))||{};noAsk=c0.signNoAsk!==false;}catch(e){}if(!noAsk&&!isJob){const okSign=window.confirm('Đã điền xong. Ký số ngay?');if(!okSign)return say('Chưa ký. Xem lại phiếu, xong bấm ✍ Auto ký số.',10000);}let sl=[];try{sl=(await window.__kskRun.autoSign(o))||[];}catch(e){sl=['Lỗi khi ký số: '+e.message];say(sl[0],15000);}done([].concat(lines,sl));}
  function initOther(){const f=getFlow();if(!f)return;if(f.stage==='room')gotoUrl(URL_SELDEPT);else if(f.stage==='kb')gotoUrl(URL_KB);}
  if(IS_LOGIN)initLoginWhenReady();else if(IS_SEL)initSelDept();else if(IS_KB)initKB();else if(IS_KSK)initKSK();else initOther();
})();

// Ký số: tự điền đăng nhập SmartCA và hộp e-Seal
(function () {
  'use strict';
  const onCA = location.hostname === 'ausca.vnpt.vn';
  const onHis = location.hostname === 'bvbacgiang.vncare.vn';
  if (!onCA && !onHis) return;
  const rj = (k) => { try { const v = GM_getValue(k, ''); return v ? JSON.parse(v) : null; } catch (e) { return null; } };
  const sign = rj('kskAuto.sign.v1');
  if (!sign || Date.now() - sign.t > 20 * 60 * 1000) return;
  const cur = rj('kskAuto.cur.v1');
  const allProfs = rj('kskAuto.profiles.v1') || [];
  let prof = cur && allProfs.find((p) => p.hisUser === cur.hisUser);
  if (!prof) { const withCA = allProfs.filter((p) => p.caUser && p.caPass); if (withCA.length === 1) prof = withCA[0]; }
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const waitFor = async (fn, timeout, step = 300) => { const t0 = Date.now(); while (Date.now() - t0 < timeout) { const r = fn(); if (r) return r; await sleep(step); } return null; };
  const setVal = (el, v) => { el.focus(); el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); };
  const visible = (el) => !!el && el.getClientRects().length > 0;
  if (onCA) {
    (async () => {
      if (!prof || !prof.caUser || !prof.caPass) return;
      const last = Number(GM_getValue('kskAuto.caTry.v1', 0));
      if (Date.now() - last < 90000) return;
      const u = await waitFor(() => document.getElementById('Username'), 15000);
      const pw = document.getElementById('txtPassword');
      const b = document.getElementById('button');
      if (!u || !pw || !b) return;
      GM_setValue('kskAuto.caTry.v1', Date.now());
      setVal(u, prof.caUser); setVal(pw, prof.caPass); b.click();
    })();
    return;
  }
  (async () => {
    const t0 = Date.now();
    while (Date.now() - t0 < 20 * 60 * 1000) {
      const bc = document.getElementById('btnConfirm');
      const pw = document.getElementById('password');
      if (bc && pw && !bc.dataset.kskDone && visible(bc)) {
        bc.dataset.kskDone = '1';
        if (prof) {
          const un = document.getElementById('username');
          if (un && visible(un) && prof.caUser) setVal(un, prof.caUser);
          if (prof.caPass) setVal(pw, prof.caPass);
        }
        if (!pw.value) await sleep(800);
        if (pw.value) bc.click();
      }
      await sleep(500);
      if (!rj('kskAuto.sign.v1')) return;
    }
  })();
})();

// =====================================================================================
// Bản 0.7.0: Đánh dấu ký KSK (gộp từ "Đánh dấu ký KSK 3 mục" 0.3.0) + 📋 DS 2 phòng + nút ✍ + ⏱ Tự ký 5′
// Chỉ chạy ở khung trên cùng của trang Khám bệnh, khi khoa là "Phòng Khám theo hợp đồng" hoặc "Phòng khám sức khỏe + Dịch vụ".
// Đọc trạng thái chỉ bằng truy vấn sẵn có của HIS (KSK.LOAD.DATA, VPI01T001.VIENPHI, NGT02K001.DANHSACH).
// =====================================================================================
(function () {
  'use strict';
  if (window.top !== window.self) return;
  if (!/func=\.\.\/ngoaitru\/NGT02K001_KB_MHC_vs2/.test(location.search)) return;   // chỉ trang Khám bệnh
  if (window.__kskKyOn) return;
  window.__kskKyOn = true;
  const W = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;

  /* ===================== CÀI ĐẶT – sửa ở đây nếu cần ===================== */
  const KHOA = ['Phòng Khám theo hợp đồng', 'Phòng khám sức khỏe + Dịch vụ'];
  // 9 mục của phiếu: mã chuyên khoa trong HIS → tên hiện. Mục nào tính "Đã ký ✅" chọn trong ⚙ (mục 5).
  const ALL_MUC = [['TUANHOAN', 'Tuần hoàn'], ['HOHAP', 'Hô hấp'], ['TIEUHOA', 'Tiêu hóa'], ['THANTIETNIEU', 'Thận – Tiết niệu'], ['NOITIET', 'Nội tiết'],
    ['COXUONGKHOP', 'Cơ xương khớp'], ['THANKINH', 'Thần kinh'], ['TAMTHAN', 'Tâm thần'], ['DALIEU', 'Da liễu']];
  const MUC_DEF = ['TIEUHOA', 'THANTIETNIEU', 'NOITIET'];
  const KSK = { LOAIKSKID: '4', MALOAIKSK: 'KSKT18', RPT_CODE: 'KSK_TREN_18T_TOANDAN' };
  const GRID = '#grdDSBenhNhan';
  const LAIXE_TIEN = [339200];   // "Lái xe" = Tổng chi phí HOẶC Đã nộp bằng số tiền này (đồng)
  const PHONG = [
    { id: '139939', ten: 'SK+DV', full: 'Phòng khám sức khỏe + Dịch vụ', mau: '#6a1b9a' },
    { id: '143860', ten: 'Hợp đồng', full: 'Phòng khám theo hợp đồng', mau: '#00695c' },
  ];
  const PHONG_AUTO = '139939';   // không bật danh sách thì ⏱ chỉ chạy ở phòng này
  const DS_MAX = 1500;
  const AUTO_CHUKY = 5 * 60 * 1000;   // 5 phút giữa 2 vòng (tính từ lúc vòng trước xong)
  const AUTO_MAX = 20;                // tối đa số người mỗi vòng
  const AUTO_FAIL = 2;                // thất bại bấy nhiêu lần trong ngày thì bỏ qua người đó
  const JOB_TIMEOUT = 6 * 60 * 1000;  // tối đa cho 1 người (mở phiếu → điền → ký)
  const IDLE = 60 * 1000;             // bạn vừa thao tác trong khoảng này thì hoãn F5 / tạm chờ
  /* ====================================================================== */

  const NAME_KEY = 'kskky.bacsi.v1', FILTER_KEY = 'kskky.filter.v1', POS_KEY = 'kskky.pos.v1', DS_KEY = 'kskky.ds.v1';
  const MUC_KEY = 'kskKy.muc.v1', AUTO_KEY = 'kskKy.auto.v1', LOG_KEY = 'kskKy.log.v1', JOB_KEY = 'kskKy.job.v1', DONE_KEY = 'kskKy.done.v1', STOP_KEY = 'kskAuto.stop.v1', GOM_KEY = 'kskKy.gom.v1';
  const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim().toLowerCase();
  const readJ = (k, d) => { try { const v = GM_getValue(k, ''); return v ? JSON.parse(v) : d; } catch (_) { return d; } };
  const writeJ = (k, v) => GM_setValue(k, JSON.stringify(v));
  const log = (...a) => console.log('[Ký KSK]', ...a);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const waitFor = async (fn, timeout, step = 300) => { const t0 = Date.now(); while (Date.now() - t0 < timeout) { const r = fn(); if (r) return r; await sleep(step); } return null; };
  const getMuc = () => {
    const v = readJ(MUC_KEY, null);
    const ok = Array.isArray(v) ? v.filter((k) => ALL_MUC.some(([a]) => a === k)) : [];
    return (ok.length ? ok : MUC_DEF).map((k) => ALL_MUC.find(([a]) => a === k));
  };
  const lab = (k) => (ALL_MUC.find(([a]) => a === k) || [k, k])[1];
  let MUC = getMuc();
  let names = readJ(NAME_KEY, {});
  let filterMissing = !!GM_getValue(FILTER_KEY, false);
  const cache = new Map();            // HOSOBENHANID → { st, tien, at }
  const seenCodes = new Set();
  let jobBusy = false, autoRunning = false, started = false;

  // ---------- Đọc dữ liệu (chỉ đọc) ----------
  function readSign(hs) {
    const d = W.jsonrpc.AjaxJson.ajaxCALL_SP_O('KSK.LOAD.DATA', JSON.stringify(Object.assign({ HOSOBENHANID: String(hs) }, KSK)));
    const rows = Array.isArray(d) ? d : [];
    const n0 = seenCodes.size;
    rows.forEach((x) => { if (x.LOAICHUYENKHOA) seenCodes.add(String(x.LOAICHUYENKHOA).toUpperCase()); });
    if (seenCodes.size > n0) log('mã mục (LOAICHUYENKHOA) HIS trả về: ' + [...seenCodes].join(', '));
    const st = {};
    ALL_MUC.forEach(([k]) => {
      const r = rows.filter((x) => String(x.LOAICHUYENKHOA || '').toUpperCase() === k);
      const bs = r.find((x) => /_BACSY$/.test(String(x.MA_TIEUDE || '')));
      st[k] = { ky: r.length > 0 && r.every((x) => String(x.FLAG_CA) === '1'), coDuLieu: r.length > 0, bs: bs ? String(bs.NOIDUNG || '') : '' };
    });
    st.coPhieu = rows.length > 0;
    return st;
  }
  const money = (v) => Number(String(v == null ? '' : v).replace(/[^\d-]/g, '')) || 0;
  function readTien(tiepnhanid) {
    const v = W.jsonrpc.AjaxJson.ajaxCALL_SP_O('VPI01T001.VIENPHI', String(tiepnhanid));
    const d = (Array.isArray(v) && v[0]) || {};
    return { tong: money(d.TONGTIENDV), danop: money(d.DANOP) };
  }
  const fmt = (n) => n.toLocaleString('vi-VN') + ' đ';
  const bsName = (id) => (!id || id === '0') ? '' : (names[id] || ('BS mã ' + id));
  function getInfo(hs, tiepnhanid, force) {
    let c = cache.get(String(hs));
    if (force || !c || Date.now() - c.at > 120000) {
      try { c = { st: readSign(hs), at: Date.now() }; } catch (e) { c = { err: e.message, at: Date.now() }; }
      try { c.tien = tiepnhanid ? readTien(tiepnhanid) : null; } catch (_) { c.tien = null; }
      cache.set(String(hs), c);
    }
    return c;
  }
  function classify(c, mine) {
    const own = mine ? MUC.filter(([k]) => mine.includes(k)) : [];
    const M = own.length ? own : MUC;
    const tienTxt = c.tien ? '\nTổng chi phí: ' + fmt(c.tien.tong) + ' • Đã nộp: ' + fmt(c.tien.danop) : '';
    if (c.tien && (LAIXE_TIEN.includes(c.tien.tong) || LAIXE_TIEN.includes(c.tien.danop)))
      return { kind: 'laixe', full: true, txt: '🚗 Lái xe', bg: '#bbdefb', col: '#0d47a1', title: 'Khám sức khỏe LÁI XE' + tienTxt };
    if (c.err) return { kind: 'loi', full: false, txt: '? lỗi đọc', bg: '#eee', col: '#555', title: c.err };
    const st = c.st, miss = M.filter(([k]) => !st[k].ky).map(([, t]) => t);
    const title = M.map(([k, t]) => (st[k].ky ? '✔ ' : '✖ ') + t + (st[k].ky ? ' – ký: ' + (bsName(st[k].bs) || '?') : (st[k].coDuLieu ? ' – đã nhập, CHƯA ký' : ' – chưa nhập'))).join('\n') +
      (Object.values(names).length ? '' : '\n(mở phiếu KSK 1 lần để script biết tên bác sĩ)') + tienTxt;
    if (!miss.length) return { kind: 'du', full: true, txt: own.length ? '✅ Đủ mục của tôi' : '✅ Đã ký', bg: '#c8e6c9', col: '#1b5e20', title };
    if (miss.length < M.length) return { kind: 'thieu', full: false, txt: '⚠ Thiếu: ' + miss.join(', '), bg: '#ffe0b2', col: '#e65100', title };
    return { kind: 'chua', full: false, txt: '✖ Chưa ký ' + M.length + ' mục', bg: '#ffcdd2', col: '#b71c1c', title };
  }
  const tally = (list) => { const n = { du: 0, thieu: 0, chua: 0, loi: 0, laixe: 0, all: list.length }; list.forEach((k) => { n[k] = (n[k] || 0) + 1; }); return n; };
  const tallyTxt = (n) => n.du + '/' + (n.all - n.laixe) + ' đủ' + (n.thieu ? ' • ' + n.thieu + ' thiếu' : '') + (n.chua ? ' • ' + n.chua + ' chưa' : '') +
    (n.loi ? ' • ' + n.loi + ' lỗi' : '') + (n.laixe ? ' • 🚗 ' + n.laixe + ' lái xe' : '');
  const tallyShort = (n) => '✅' + n.du + '/' + (n.all - n.laixe) + (n.thieu ? ' ⚠' + n.thieu : '') + (n.chua ? ' ✖' + n.chua : '');

  // Mục của bác sĩ đang đăng nhập (giống cách ⚡ Auto điền / ✍ Auto ký số chọn mục)
  function mySections() {
    const all = ALL_MUC.map(([k]) => k);
    const cfg = readJ('kskAuto.cfg.v1', {}) || {};
    if (cfg.onlyMine === false) return all;
    const cur = readJ('kskAuto.cur.v1', null), ps = readJ('kskAuto.profiles.v1', []) || [];
    let p = cur && ps.find((x) => x.hisUser === cur.hisUser);
    if (p) {
      const t = String(document.body.innerText || '').toLowerCase();
      if (/người dùng/.test(t) && !t.includes(String(p.hisUser).toLowerCase())) p = null;   // đang đăng nhập tài khoản khác
    }
    if (p && (p.sections || []).length) return window.__kskEffectiveOf(p, ps, readJ('kskAuto.assign.v1', {}) || {}).sections;
    const u = document.getElementById('user_id'), myId = u ? u.value : '';
    const d = cfg.doctors || {};
    return myId ? all.filter((k) => d[k] === myId) : [];
  }
  // ===== Bản 0.7.7: 📥 Ký theo danh sách (họ tên + năm sinh) – dùng ở cả 2 phòng =====
  const LIST_KEY = 'kskKy.list.v1', LISTON_KEY = 'kskKy.listOn.v1';
  const listOn = () => !!GM_getValue(LISTON_KEY, false);
  const stripAll = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
  // Khoá tên CÓ dấu; dấu thanh dời về cuối từ để "Hòa" = "Hoà"
  const nameKey = (t) => norm(String(t || '').normalize('NFC')).split(' ').map((w) => {
    const d = w.normalize('NFD'), tone = (d.match(/[\u0300\u0301\u0303\u0309\u0323]/) || [''])[0];
    return d.replace(/[\u0300\u0301\u0303\u0309\u0323]/g, '').normalize('NFC') + tone;
  }).join(' ');
  const plainKey = (t) => stripAll(norm(String(t || '')));
  const yearOf = (v) => (String(v == null ? '' : v).match(/(?:^|\D)((?:19|20)\d{2})(?!\d)/) || ['', ''])[1];
  function parseList(text) {
    const items = [], bad = [], seen = new Set();
    String(text || '').split(/\r?\n/).forEach((raw) => {
      const ln = raw.normalize('NFC').replace(/\u00a0/g, ' ').trim();
      if (!ln) return;
      const nam = yearOf(ln);
      if (!nam && /họ.*tên/i.test(ln)) return;   // dòng tiêu đề
      const ten = ln.split(/[\t;,|]/).map((c) => c.replace(/^[\s\d.)\-–]+/, '').replace(/\d.*$/, '')
        .replace(/[\s(–\-:.]*(sinh năm|năm sinh|ngày sinh|sinh ngày|sn|ns)?[\s(–\-:./]*$/i, '').replace(/\s+/g, ' ').trim())
        .find((c) => /^[\p{L}\p{M}'’.\- ]+$/u.test(c) && c.split(' ').length >= 2) || '';
      if (!nam || !ten) { bad.push(ln); return; }
      const k = nameKey(ten) + '|' + nam;
      if (!seen.has(k)) { seen.add(k); items.push({ ten, nam }); }
    });
    return { items, bad };
  }
  let listRaw = null, listItems = [];
  function getList() {
    const raw = GM_getValue(LIST_KEY, '');
    if (raw !== listRaw) {
      listRaw = raw;
      const v = readJ(LIST_KEY, null);
      listItems = ((v && v.items) || []).map((x) => ({ ten: x.ten, nam: x.nam, k: nameKey(x.ten), p: plainKey(x.ten), noMark: plainKey(x.ten) === norm(x.ten) }));
    }
    return listItems;
  }
  // Danh sách gõ có dấu thì phải khớp đúng dấu (Hùng ≠ Hưng); gõ không dấu thì so không dấu
  const hit = (it, r) => it.nam === yearOf(r.NAMSINH) && (it.k === nameKey(r.TENBENHNHAN) || (it.noMark && it.p === plainKey(r.TENBENHNHAN)));
  const inList = (r) => getList().some((it) => hit(it, r));
  // Lý do không ký theo danh sách ('' = được ký). all = các dòng đang có, để phát hiện trùng họ tên + năm sinh
  function listWhy(r, all) {
    const its = getList().filter((it) => hit(it, r));
    if (!its.length) return 'ngoài danh sách';
    const hs = new Set(all.filter((x) => x.HOSOBENHANID && its.some((it) => hit(it, x))).map((x) => String(x.HOSOBENHANID)));
    return hs.size > 1 ? 'trùng họ tên + năm sinh (' + hs.size + ' hồ sơ), hãy mở phiếu bằng tay' : '';
  }
  // Người trong danh sách: chỉ xét mục bạn phụ trách
  const markOf = (r, c, mine) => classify(c, listOn() && inList(r) ? (mine || mySections()) : null);
  const myMissing = (c, mine) => (c.err || !c.st) ? [] : MUC.filter(([k]) => mine.includes(k) && !c.st[k].ky).map(([k]) => k);

  // Học tên bác sĩ từ phiếu KSK đang mở
  function learnNames() {
    try {
      const f = document.getElementById('divDlgBenhAnDetailifmView');
      const d = f && f.contentDocument;
      if (!d) return;
      let n = 0;
      d.querySelectorAll('select[id$="_BACSY"]').forEach((s) => [...s.options].forEach((o) => {
        if (o.value && o.value !== '0' && o.value !== '-1') { const nm = o.text.split(' - ')[0].trim(); if (nm && names[o.value] !== nm) { names[o.value] = nm; n++; } }
      }));
      if (n) { GM_setValue(NAME_KEY, JSON.stringify(names)); log('đã học thêm ' + n + ' tên bác sĩ'); }
    } catch (_) { /* bỏ qua */ }
  }

  // ---------- Tiện ích giao diện ----------
  function draggable(el, handle, key) {
    handle.addEventListener('mousedown', (e) => {
      if (e.button !== 0 || e.target.closest('button,input,select,label')) return;
      const r = el.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
      const mv = (ev) => { el.style.left = Math.max(0, ev.clientX - dx) + 'px'; el.style.top = Math.max(0, ev.clientY - dy) + 'px'; el.style.right = el.style.bottom = 'auto'; };
      const up = () => { document.removeEventListener('mousemove', mv); document.removeEventListener('mouseup', up); const r2 = el.getBoundingClientRect(); GM_setValue(key, JSON.stringify({ x: Math.round(r2.left), y: Math.round(r2.top) })); };
      document.addEventListener('mousemove', mv); document.addEventListener('mouseup', up); e.preventDefault();
    });
  }
  const mk = (t, title, fn) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.title = title; b.style.cssText = 'cursor:pointer;padding:1px 6px;margin:1px 2px;border:1px solid #999;border-radius:3px;background:#f5f5f5;font-size:12px;color:#222'; b.addEventListener('click', fn); return b; };
  const div = (css, ...kids) => { const d = document.createElement('div'); d.style.cssText = css || ''; d.append(...kids); return d; };
  const formOpen = () => { const f = document.getElementById('divDlgBenhAnDetailifmView'); return !!(f && f.offsetParent !== null); };
  const alertOpen = () => { const b = document.getElementById('alertify'); return !!(b && !b.classList.contains('alertify-hidden') && b.offsetParent !== null); };
  const curPhong = () => String((W._opts && W._opts.phongid) || W.phongid || (document.getElementById('txtGLBSUBDEPTID') || {}).value || '');
  const curKhoaTxt = () => { const el = document.getElementById('footer-content-subdeptname'); return el ? el.textContent.trim() : ''; };
  const isAutoRoom = () => curPhong() === PHONG_AUTO || norm(curKhoaTxt()) === norm(PHONG.find((p) => p.id === PHONG_AUTO).full);

  const curRoom = () => { const p = PHONG.find((x) => norm(x.full) === norm(curKhoaTxt())); return p ? p.id : curPhong() || PHONG_AUTO; };

  // Thao tác của bạn (chuột / bàn phím, không tính thanh và bảng của script) → hoãn F5
  let lastAct = 0;
  const act = (e) => { if (!e.isTrusted) return; const t = e.target; if (t && t.closest && t.closest('#kskFlowBar,#kskKyDs,#kskKyModal,#kskKyBar')) return; lastAct = Date.now(); };
  document.addEventListener('mousedown', act, true);
  document.addEventListener('keydown', act, true);

  // ---------- Thanh: hàng 2 của "⠿ Phòng 105" (dự phòng: thanh nhỏ riêng) ----------
  let host = document.getElementById('kskKyRow');
  if (!host) {
    const pos = readJ(POS_KEY, null);
    host = div('position:fixed;z-index:2147481000;background:#fff;border:2px solid #2e7d32;border-radius:6px;padding:4px 8px;font:12px Arial,sans-serif;color:#222;box-shadow:0 2px 6px rgba(0,0,0,.3);display:none;max-width:440px;cursor:move;user-select:none;' +
      (pos ? 'left:' + pos.x + 'px;top:' + pos.y + 'px' : 'right:12px;bottom:12px'));
    host.id = 'kskKyBar';
    document.body.appendChild(host);
    draggable(host, host, POS_KEY);
  }
  const headSpan = document.getElementById('kskKyHead') || document.createElement('span');
  const lblMuc = document.createElement('span');
  const sum = document.createElement('b');
  const bRe = mk('↻', 'Đọc lại trạng thái ký của cả danh sách', () => { cache.clear(); scan(true); if (ds.open) ds.load(); });
  const bFil = mk('', 'Chỉ hiện bệnh nhân CHƯA ký đủ các mục (trên lưới HIS)', () => { filterMissing = !filterMissing; GM_setValue(FILTER_KEY, filterMissing); scan(false); });
  const bDs = mk('📋 Bảng 2 phòng', 'Mở bảng gộp danh sách ' + PHONG.map((p) => p.full).join(' + '), () => ds.toggle());
  const bAuto = mk('⏱ Tự ký 5′: TẮT', 'Mỗi 5 phút tìm người ✖/⚠ có mục của bạn, mở phiếu → ⚡ điền → ✍ ký số. Có tick danh sách thì làm cả 2 phòng', () => autoToggle());
  const bTest = mk('🧪 Thử', 'Chỉ liệt kê những người vòng tới sẽ được tự ký (không điền, không ký gì)', () => showTest());
  const bLog = mk('📜 Nhật ký', 'Nhật ký ✍ / ⏱ tự ký (200 dòng gần nhất)', () => showLog());
  const autoMsgEl = div('color:#555;font-size:12px;min-height:14px');
  const bList = mk('📥 Danh sách', 'Dán danh sách người đã khám (họ tên + năm sinh)', () => showList());
  const chkList = document.createElement('input'); chkList.type = 'checkbox'; chkList.checked = listOn();
  const lblList = document.createElement('span');
  const lbList = document.createElement('label'); lbList.style.cssText = 'cursor:pointer;margin:0 4px;font-weight:400'; lbList.append(chkList, ' ', lblList);
  chkList.addEventListener('change', () => { setListOn(chkList.checked); scan(false); if (ds.open) ds.load(); });
  const line3 = div('display:none;margin-top:3px', div('', bList, lbList), bAuto, bTest, bLog, autoMsgEl);
  const updList = () => { const on = listOn(); chkList.checked = on; lblList.textContent = 'Chỉ ký người trong DS (' + getList().length + ' người)'; lbList.style.background = on ? '#fff59d' : ''; };
  // Đổi chế độ khi ⏱ đang chạy → tắt ⏱, để không ký nhầm phạm vi
  function setListOn(v) {
    if (listOn() !== !!v) {
      GM_setValue(LISTON_KEY, !!v);
      const s = aGet();
      if (s.on) { s.on = false; aSet(s); const t = '⏱ Tắt tự ký: vừa ' + (v ? 'bật' : 'tắt') + ' chế độ ký theo danh sách. Bấm ⏱ để chạy lại.'; sysLog(t); autoMsg(t, '#e65100'); }
    }
    updList();
  }
  const updLabel = () => { lblMuc.textContent = '🔏 Ký ' + MUC.length + ' mục: '; lblMuc.title = 'Mục tính "Đã ký ✅" (đổi trong ⚙ mục 5): ' + MUC.map(([, t]) => t).join(', '); };
  updLabel();
  host.append(div('', lblMuc, sum), div('margin-top:2px', bRe, bFil, bDs), line3);
  const autoMsg = (t, col) => { autoMsgEl.textContent = t || ''; autoMsgEl.style.color = col || '#555'; };
  // Bản 0.7.1: chuyển phòng để ký người của phòng kia
  const URL_SELDEPT = 'https://bvbacgiang.vncare.vn/vnpthis/main/manager.jsp?func=../admin/SelDept';
  const XP_KEY = 'kskKy.xp.v1', ROOMDEPT_KEY = 'kskKy.roomDept.v1';
  const curDept = () => String((W._opts && (W._opts.khoaid || W._opts.deptid)) || W.khoaid || (document.getElementById('txtGLBDEPTID') || {}).value || '');
  const roomName = (id) => (PHONG.find((p) => p.id === id) || { full: 'phòng ' + id }).full;

  // ---------- Đánh dấu lên lưới ----------
  const css = document.createElement('style');
  css.textContent = GRID + ' td[data-kskky]::after{content:attr(data-kskky);margin-left:6px;padding:0 5px;border-radius:3px;font-weight:bold;font-size:11px;white-space:nowrap;background:var(--kskky-bg);color:var(--kskky-col)}';
  document.head.appendChild(css);
  const gridIds = () => { try { const $g = W.jQuery(GRID); return ($g.length && $g.jqGrid && $g.jqGrid('getDataIDs')) || []; } catch (_) { return []; } };
  let busy = false;
  function scan(force) {
    if (busy || !W.jQuery || !W.jsonrpc) return;
    const $g = W.jQuery(GRID);
    if (!$g.length || !$g.jqGrid) return;
    busy = true;
    try {
      learnNames();
      const ids = $g.jqGrid('getDataIDs') || [];
      const kinds = [];
      const useList = listOn(), mineNow = useList ? mySections() : null;
      updList();
      for (const id of ids) {
        const tr = document.getElementById(id);
        if (!tr || !tr.closest(GRID)) continue;
        const r = $g.jqGrid('getRowData', id);
        if (!r.HOSOBENHANID) continue;
        const out = useList && !inList(r);   // ngoài danh sách: hiện mờ, không tính vào thống kê
        const m = classify(getInfo(r.HOSOBENHANID, r.TIEPNHANID, force), useList && !out ? mineNow : null);
        if (!out) kinds.push(m.kind);
        tr.style.opacity = out ? '0.45' : '';
        // Dấu vẽ bằng CSS (::after) – KHÔNG chèn thẻ vào ô tên, để HIS đọc tên bệnh nhân vẫn nguyên vẹn
        const cell = tr.querySelector('td[aria-describedby$="_TENBENHNHAN"]') || tr.cells[tr.cells.length - 1];
        cell.querySelectorAll('.kskky-badge').forEach((b) => b.remove());
        if (cell.getAttribute('data-kskky') !== m.txt) cell.setAttribute('data-kskky', m.txt);
        cell.style.setProperty('--kskky-bg', m.bg); cell.style.setProperty('--kskky-col', m.col);
        cell.title = m.txt + '\n' + m.title;
        const rn = tr.querySelector('td[aria-describedby$="_rn"]') || tr.cells[0];
        if (rn) { rn.style.background = m.bg; rn.style.color = m.col; rn.style.fontWeight = 'bold'; rn.title = m.txt + '\n' + m.title; }
        tr.style.display = filterMissing && (m.full || out) ? 'none' : '';
      }
      const n = tally(kinds);
      sum.textContent = (useList ? '📥 ' : '') + tallyTxt(n);
      const s = aGet();
      headSpan.textContent = tallyShort(n) + (s.on ? ' ⏱' : '');
      bFil.textContent = filterMissing ? '👁 Hiện tất cả' : '⚑ Chỉ người thiếu';
      bFil.style.background = filterMissing ? '#ffe0b2' : '#f5f5f5';
    } finally { busy = false; }
  }
  const findGridId = (khambenhid) => {
    const $g = W.jQuery(GRID);
    return gridIds().find((i) => String($g.jqGrid('getRowData', i).KHAMBENHID) === String(khambenhid));
  };

  // ---------- Nhật ký ----------
  function addLog(r, res, auto) {
    const lg = readJ(LOG_KEY, []) || [];
    lg.unshift({ t: Date.now(), ten: r ? (r.TENBENHNHAN || '') : '—', ma: r ? (r.MABENHNHAN || '') : '',
      kq: (auto ? '⏱ ' : '✍ ') + (res.ok ? '✅ Đã ký đủ mục của bạn' : '✖ ' + (res.why || 'không thành công')), ct: (res.lines || []).join(' | ').slice(0, 800) });
    writeJ(LOG_KEY, lg.slice(0, 200));
  }
  function sysLog(txt) {
    const lg = readJ(LOG_KEY, []) || [];
    lg.unshift({ t: Date.now(), ten: '—', ma: '', kq: txt });
    writeJ(LOG_KEY, lg.slice(0, 200));
  }
  function showModal(title, html, extra, sticky) {
    const old = document.getElementById('kskKyModal'); if (old) old.remove();
    const ov = div('position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:2147483001;display:flex;align-items:center;justify-content:center');
    ov.id = 'kskKyModal';
    const box = div('background:#fff;width:min(860px,94vw);max-height:84vh;display:flex;flex-direction:column;border-radius:6px;font:12px Arial,sans-serif;color:#222;box-shadow:0 4px 14px rgba(0,0,0,.4)');
    const head = div('background:#2e7d32;color:#fff;padding:6px 10px;display:flex;align-items:center;gap:8px');
    const b = document.createElement('b'); b.style.flex = '1'; b.textContent = title;
    const x = mk('✖ Đóng', 'Đóng', () => ov.remove());
    head.append(b, ...(extra || []), x);
    const body = div('padding:8px 10px;overflow:auto;flex:1');
    body.innerHTML = html;
    box.append(head, body); ov.append(box);
    ov.addEventListener('click', (e) => { if (e.target === ov && !sticky) ov.remove(); });
    document.body.appendChild(ov);
    return body;
  }
  const tbl = (heads, rows) => '<table style="border-collapse:collapse;width:100%"><thead><tr>' + heads.map((h) => '<th style="position:sticky;top:0;background:#e8f5e9;padding:3px 5px;border-bottom:1px solid #bbb;text-align:left;white-space:nowrap">' + h + '</th>').join('') +
    '</tr></thead><tbody>' + rows.map((r) => '<tr>' + r.map((c) => '<td style="padding:2px 5px;border-bottom:1px solid #eee;vertical-align:top">' + c + '</td>').join('') + '</tr>').join('') + '</tbody></table>';
  function showLog() {
    const lg = readJ(LOG_KEY, []) || [];
    const html = lg.length ? tbl(['Giờ', 'Họ tên', 'Mã BN', 'Kết quả'], lg.map((x) => [esc(new Date(x.t).toLocaleString('vi-VN')), '<b>' + esc(x.ten) + '</b>', esc(x.ma),
      '<span title="' + esc(x.ct || '') + '">' + esc(x.kq) + '</span>'])) : '<div style="color:#888">Chưa có dòng nào.</div>';
    showModal('📜 Nhật ký ✍ / ⏱ tự ký (rê chuột vào kết quả để xem chi tiết)', html,
      [mk('🗑 Xoá nhật ký', 'Xoá toàn bộ nhật ký', () => { if (confirm('Xoá toàn bộ nhật ký?')) { GM_setValue(LOG_KEY, ''); showLog(); } })]);
  }

  function showList() {
    const v = readJ(LIST_KEY, null);
    const body = showModal('📥 Danh sách người đã khám', '', [], true);
    const ta = document.createElement('textarea');
    ta.style.cssText = 'width:100%;height:300px;box-sizing:border-box;font:13px Arial,sans-serif;padding:6px';
    ta.placeholder = 'Nguyễn Văn A\t1980\nTrần Thị B\t1975';
    ta.value = (v && v.text) || '';
    const info = div('margin:6px 0;line-height:1.5');
    const draw = (saved) => {
      const p = parseList(ta.value);
      let h = 'Đọc được <b>' + p.items.length + '</b> người.';
      if (p.bad.length) h += '<br><span style="color:#b71c1c">Không đọc được ' + p.bad.length + ' dòng (thiếu họ tên hoặc năm sinh): ' + esc(p.bad.slice(0, 10).join(' • ')) + (p.bad.length > 10 ? '…' : '') + '</span>';
      if (saved) {
        h += '<br><b style="color:#1b5e20">Đã lưu.</b> Đóng khung này để xem bảng 2 phòng.';
      }
      info.innerHTML = h;
    };
    const store = () => {
      const p = parseList(ta.value);
      writeJ(LIST_KEY, { t: Date.now(), text: ta.value, items: p.items });
      if (p.items.length) setListOn(true); else updList();
      scan(false); ds.toggle(true);
      draw(true);
      if (p.items.length && !p.bad.length) { const m = document.getElementById('kskKyModal'); if (m) m.remove(); }
    };
    ta.addEventListener('input', () => draw(false));
    body.append(
      div('margin-bottom:6px', 'Dán từ Excel hoặc gõ tay, mỗi dòng một người: họ tên và năm sinh.' + (v && v.t ? ' Lưu lần cuối: ' + new Date(v.t).toLocaleString('vi-VN') + '.' : '')),
      ta, info,
      div('', mk('💾 Lưu danh sách', 'Lưu và bật chế độ chỉ ký người trong danh sách', store),
        mk('🗑 Xoá hết', 'Xoá toàn bộ danh sách', () => { if (confirm('Xoá toàn bộ danh sách?')) { ta.value = ''; store(); } })));
    draw(false);
    ta.focus();
  }

  // ---------- 1 người: chọn trên lưới → ▶ Mở phiếu KSK → ⚡ điền → ✍ ký số → đóng phiếu → đọc lại ----------
  async function closeForm() {
    if (!formOpen()) return true;
    const ifr = () => document.getElementById('divDlgBenhAnDetailifmView');
    const tries = [
      () => { if (W.DlgUtil && typeof W.DlgUtil.close === 'function') W.DlgUtil.close('divDlgBenhAnDetail'); },
      () => { const f = ifr(); const d = f && f.closest('.ui-dialog'); const b = d && d.querySelector('.ui-dialog-titlebar-close'); if (b) b.click(); },
      () => { const $d = W.jQuery && W.jQuery('#divDlgBenhAnDetail'); if ($d && $d.length && $d.dialog) $d.dialog('close'); },
      () => {
        const f = ifr(); const d = f && f.closest('.modal,.ui-dialog,[id^="divDlg"]');
        const b = d && [...d.querySelectorAll('button,a,span,i')].find((x) => x !== f && (/^(×|✕|x|Đóng|Close)$/i.test((x.textContent || '').trim()) || /^(Đóng|Close)$/i.test(x.title || '') || /(^|\s)close(\s|$)/i.test(x.className || '')));
        if (b) b.click();
      },
    ];
    for (const fn of tries) {
      try { fn(); } catch (_) { /* thử cách khác */ }
      if (await waitFor(() => !formOpen(), 2000, 250)) return true;
    }
    return !formOpen();
  }
  // Tìm đúng dòng trên lưới HIS theo mã khám bệnh; không có thì tìm kiếm lại từ ngày "from"
  const setIn = (el, v) => { el.value = v; ['input', 'change'].forEach((t) => el.dispatchEvent(new Event(t, { bubbles: true }))); };
  const gridToolbar = () => { const g = W.document.getElementById(GRID.slice(1)); if (g && typeof g.triggerToolbar === 'function') g.triggerToolbar(); };
  function clearGridFilter() {
    const f = ['gs_TENBENHNHAN', 'gs_NAMSINH'].map((id) => document.getElementById(id)).filter((el) => el && el.value);
    if (f.length) { f.forEach((el) => setIn(el, '')); gridToolbar(); }
  }
  async function ensureOnGrid(r, from) {
    const find = () => findGridId(r.KHAMBENHID);
    let id = find();
    for (let n = 1; n <= 3 && !id && from; n++) {
      clearGridFilter();
      const lb = document.getElementById('lblTuNgay'), inp = lb && lb.parentElement.querySelector('input');
      if (inp) setIn(inp, from);
      if (n > 1) { const s = document.getElementById('cboTRANGTHAI'), o = s && [...s.options].find((x) => /tất cả/i.test(x.text)); if (o && s.value !== o.value) setIn(s, o.value); }
      const txt = (b) => /Tìm kiếm/i.test(b.textContent || b.value || '');
      const sb = [...(document.getElementById('timkiemDiv') || document).querySelectorAll('button,input[type=button],input[type=submit],a')].find(txt) || [...document.querySelectorAll('button,input[type=button],input[type=submit]')].find(txt);
      if (sb) sb.click();
      await sleep(2000);
      id = find();
      if (!id) {
        const a = document.getElementById('gs_TENBENHNHAN'), b = document.getElementById('gs_NAMSINH');
        if (a) setIn(a, String(r.TENBENHNHAN || '').trim());
        if (b) setIn(b, yearOf(r.NAMSINH));
        gridToolbar();
        id = await waitFor(find, 6000, 500);
      }
    }
    return id || '';
  }
  async function runJob(r, auto, from) {
    const t = Date.now();
    const res = { ok: false, closed: true, caFail: false, why: '', lines: [] };
    jobBusy = true;
    if (ds.open) ds.render();
    try {
      if ((listOn() || (auto && aGet().list)) && !inList(r)) { res.why = 'ngoài danh sách, không ký'; return res; }
      if (formOpen()) { res.why = 'đang có phiếu/form mở, hãy đóng trước'; return res; }
      if (typeof window.__kskOpenPatient !== 'function') { res.why = 'không thấy luồng ▶ Mở phiếu KSK'; return res; }
      const bt = readJ('kskAuto.batch.v1', null);
      if (bt && Date.now() - bt.t < 60 * 60 * 1000) { res.why = 'đang có lượt ▶▶ Chạy tất cả, bấm ⏹ trước'; return res; }
      const id = await ensureOnGrid(r, from);
      if (!id) { res.why = 'không thấy trên lưới HIS (kiểm tra ngày, trạng thái lọc)'; return res; }
      const tr = document.getElementById(id);
      if (tr && tr.style.display === 'none') { filterMissing = false; GM_setValue(FILTER_KEY, false); scan(false); }
      W.jQuery(GRID).jqGrid('setSelection', id, true);
      const tr2 = document.getElementById(id); if (tr2) tr2.scrollIntoView({ block: 'center' });
      await waitFor(() => { const li = document.getElementById('toolbarIdbtnKSKTREN18TUOI'); return li && !li.classList.contains('disabled'); }, 5000);
      // Phiếu KSK lấy người theo ô ẩn hidHOSOBENHANID của HIS → phải đúng người mới mở, tránh ký nhầm
      const hid = () => { const e = document.getElementById('hidHOSOBENHANID'); return !e || String(e.value) === String(r.HOSOBENHANID); };
      if (!(await waitFor(hid, 8000, 250))) { res.why = 'HIS chưa chuyển đúng sang người này, không mở phiếu'; return res; }
      await sleep(600);
      GM_setValue(DONE_KEY, '');
      writeJ(JOB_KEY, { t, auto: !!auto, hs: String(r.HOSOBENHANID) });
      if (!hid()) { res.why = 'HIS đang chọn người khác, không mở phiếu'; return res; }
      await window.__kskOpenPatient();
      const fl = readJ('kskAuto.flow.v1', null);
      if (!fl || fl.stage !== 'ksk') { res.why = 'không mở được phiếu KSK (xem Console F12, dòng [KSK flow])'; return res; }
      const d = await waitFor(() => {
        if (Number(GM_getValue(STOP_KEY, 0)) > t) return { stop: true };
        const v = readJ(DONE_KEY, null);
        return v && v.jt === t ? v : null;
      }, JOB_TIMEOUT, 1000);
      if (!d) res.why = 'quá ' + Math.round(JOB_TIMEOUT / 60000) + ' phút chưa xong';
      else if (d.stop) res.why = 'đã dừng (⏹)';
      else res.lines = d.lines || [];
      res.caFail = /KHÔNG xác nhận được ký|Lỗi khi ký số/.test(res.lines.join(' '));
      await sleep(800);
      res.closed = await closeForm();
      const c = getInfo(r.HOSOBENHANID, r.TIEPNHANID, true);
      res.m = markOf(r, c);
      const miss = myMissing(c, mySections());
      res.ok = !c.err && !miss.length && !d?.stop;
      if (!res.ok && !res.why) res.why = c.err ? 'lỗi đọc lại trạng thái: ' + c.err : 'vẫn còn thiếu: ' + miss.map(lab).join(', ');
      return res;
    } catch (e) {
      res.why = 'lỗi script: ' + e.message;
      return res;
    } finally {
      GM_setValue(JOB_KEY, '');
      jobBusy = false;
      addLog(r, res, auto);
      ds.setInfo(r.HOSOBENHANID, cache.get(String(r.HOSOBENHANID)));
      scan(false);
      if (ds.open) ds.render();
    }
  }

  /* ==================== 📋 Bảng chung 2 phòng (bản 0.8.0) ==================== */
  // Gộp người của cả 2 phòng; tick rồi ký một lượt. Bảng được lưu trong tab (sessionStorage) nên F5 / chuyển phòng vẫn hiện lại ngay.
  const ds = (() => {
    const pos = readJ(DS_KEY, {}) || {};
    const st = { missing: !!pos.missing, q: '', room: '', from: '', to: '', x: pos.x == null ? null : pos.x, y: pos.y == null ? null : pos.y };
    const save = () => GM_setValue(DS_KEY, JSON.stringify({ missing: st.missing, x: st.x, y: st.y }));
    let rows = [];        // [{ p (phòng), r (dòng HIS), c (trạng thái), m (dấu) }]
    let tickU = {};       // tick / bỏ tick bằng tay: HOSOBENHANID → true/false
    let resMap = {};      // kết quả lượt ký gần nhất: HOSOBENHANID → { ok, why }
    let token = 0, updAt = 0, loading = false;
    let day = '';   // ngày của khoảng ngày đang chọn; sang ngày mới thì bỏ bảng cũ, về hôm nay
    const SNAP_KEY = 'kskKy.dsSnap.v2';
    const FIELDS = ['HOSOBENHANID', 'TIEPNHANID', 'KHAMBENHID', 'TENBENHNHAN', 'MABENHNHAN', 'NAMSINH', 'SOTHUTU', 'TENTRANGTHAIKB'];
    const slim = (r) => { const o = {}; FIELDS.forEach((k) => { o[k] = r[k] == null ? '' : r[k]; }); return o; };
    const hsOf = (x) => String(x.r.HOSOBENHANID);
    const hhmm = (t) => { const d = new Date(t); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
    const ddmmyyyy = (d) => String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear();
    const parseD = (s) => { const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(String(s || '').trim()); if (!m) return null; const d = new Date(+m[3], +m[2] - 1, +m[1]); return d.getDate() === +m[1] && d.getMonth() === +m[2] - 1 ? d : null; };
    const dayAgo = (n) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - n); return ddmmyyyy(d); };
    const allOpt = (id) => { const s = document.getElementById(id); const o = s && [...s.options].find((x) => /tất cả/i.test(x.text)); return o ? o.value : '0'; };
    const btnCss = 'cursor:pointer;font-size:12px;padding:0 6px';
    const box = document.createElement('div');
    box.id = 'kskKyDs';
    box.style.cssText = 'position:fixed;z-index:2147481001;background:#fff;border:2px solid #2e7d32;border-radius:6px;font:12px Arial,sans-serif;color:#222;box-shadow:0 4px 14px rgba(0,0,0,.35);display:none;flex-direction:column;width:min(820px,96vw);height:70vh;min-width:420px;min-height:220px;resize:both;overflow:hidden;' +
      (st.x != null ? 'left:' + st.x + 'px;top:' + st.y + 'px' : 'right:12px;top:60px');
    box.innerHTML =
      '<div data-h style="background:#2e7d32;color:#fff;padding:5px 8px;cursor:move;display:flex;align-items:center;gap:8px;user-select:none">' +
        '<b style="flex:1">📋 Bảng 2 phòng <span data-upd style="font-weight:400"></span></b>' +
        '<button data-x type="button" style="cursor:pointer;border:0;background:none;color:#fff;font-size:15px" title="Đóng">✖</button></div>' +
      '<div style="padding:5px 8px;display:flex;flex-wrap:wrap;gap:6px;align-items:center;border-bottom:1px solid #ddd">' +
        'Từ <input data-from style="font-size:12px;width:82px" placeholder="dd/mm/yyyy"> Đến <input data-to style="font-size:12px;width:82px" placeholder="dd/mm/yyyy">' +
        '<button data-d="0" type="button" style="' + btnCss + '">Hôm nay</button><button data-d="1" type="button" style="' + btnCss + '">Hôm qua</button><button data-d="7" type="button" style="' + btnCss + '">7 ngày</button>' +
        '<button data-re type="button" style="' + btnCss + ';font-weight:bold" title="Đọc lại toàn bộ từ HIS">↻ Tải lại</button>' +
        '<select data-room style="font-size:12px"><option value="">Cả 2 phòng</option>' + PHONG.map((p) => '<option value="' + p.id + '">' + esc(p.ten) + '</option>').join('') + '</select>' +
        '<label style="cursor:pointer;margin:0;font-weight:400"><input data-miss type="checkbox"> Chỉ người thiếu ký</label>' +
        '<input data-q placeholder="Tìm tên / mã BN" style="font-size:12px;width:120px"></div>' +
      '<div style="padding:5px 8px;border-bottom:1px solid #ddd;display:flex;gap:8px;align-items:center"><button data-sign type="button" style="cursor:pointer;font-weight:bold;padding:3px 10px;background:#c8e6c9;border:1px solid #2e7d32;border-radius:3px"></button>' +
        '<button data-stop type="button" style="cursor:pointer;padding:3px 8px" title="Dừng ký, quay về phòng ban đầu">⏹ Dừng</button><span data-prog style="color:#0d47a1;font-weight:bold"></span></div>' +
      '<div data-sum style="padding:4px 8px;background:#f1f8e9;border-bottom:1px solid #ddd"></div>' +
      '<div data-body style="flex:1;overflow:auto"></div>' +
      '<div data-msg style="padding:4px 8px;border-top:1px solid #ddd;color:#555;min-height:16px"></div>';
    document.body.appendChild(box);
    const $ = (s) => box.querySelector(s);
    draggable(box, $('[data-h]'), DS_KEY + '.tmp');
    new MutationObserver(() => { if (box.style.display === 'none' || !box.style.left) return; const r = box.getBoundingClientRect(); const x = Math.round(r.left), y = Math.round(r.top); if (x !== st.x || y !== st.y) { st.x = x; st.y = y; save(); } }).observe(box, { attributes: true, attributeFilter: ['style'] });
    $('[data-miss]').checked = st.missing;
    $('[data-x]').addEventListener('click', () => api.toggle(false));
    $('[data-miss]').addEventListener('change', (e) => { st.missing = e.target.checked; save(); render(); });
    $('[data-room]').addEventListener('change', (e) => { st.room = e.target.value; render(); });
    $('[data-q]').addEventListener('input', (e) => { st.q = e.target.value; render(); });
    $('[data-re]').addEventListener('click', () => { if (!locked()) load(true); });
    box.querySelectorAll('[data-d]').forEach((b) => b.addEventListener('click', () => {
      if (locked()) return;
      const n = +b.dataset.d;
      $('[data-from]').value = n === 7 ? dayAgo(6) : dayAgo(n);
      $('[data-to]').value = n === 7 ? dayAgo(0) : dayAgo(n);
      day = dayAgo(0); load();
    }));
    ['[data-from]', '[data-to]'].forEach((s) => $(s).addEventListener('keydown', (e) => { if (e.key === 'Enter' && !locked()) load(); }));
    const msg = (t, col) => { const m = $('[data-msg]'); m.textContent = t || ''; m.style.color = col || '#555'; };
    const locked = () => jobBusy || autoRunning || !!gomGet();
    const setRange = () => { if (!day) day = dayAgo(0); if (!$('[data-from]').value) $('[data-from]').value = dayAgo(0); if (!$('[data-to]').value) $('[data-to]').value = dayAgo(0); };

    async function fetchRoom(p) {
      const par = [st.from, st.to, p.id, allOpt('cboTRANGTHAI'), '', '0', allOpt('cboXUTRIID'), allOpt('cboTRANGTHAIKSK')]
        .map((v, i) => ({ name: '[' + i + ']', value: v }));
      const q = encodeURIComponent(JSON.stringify({ func: 'ajaxExecuteQueryPaging', uuid: W.jsonrpc.AjaxJson.uuid, params: ['NGT02K001.DANHSACH'], options: par }));
      const res = await fetch(W.RestInfo.base_url + '?postData=' + q + '&_search=false&rows=' + DS_MAX + '&page=1&sidx=&sord=asc', { credentials: 'same-origin' });
      const d = JSON.parse(await res.text());
      if (!Array.isArray(d.rows)) throw new Error('HIS không trả danh sách ' + p.ten);
      return { list: d.rows, total: Number(d.records) || 0 };
    }
    // Đọc danh sách 2 phòng + trạng thái ký. all = đọc lại cả người đã ✅. Trả về true nếu đọc xong trọn vẹn.
    async function load(all) {
      const my = ++token;
      setRange();
      const f = parseD($('[data-from]').value), t = parseD($('[data-to]').value);
      if (!f || !t) { msg('⚠ Ngày phải dạng dd/mm/yyyy, ví dụ ' + dayAgo(0) + '.', '#b71c1c'); return false; }
      if (f > t) { msg('⚠ "Từ" phải nhỏ hơn hoặc bằng "Đến".', '#b71c1c'); return false; }
      st.from = ddmmyyyy(f); st.to = ddmmyyyy(t);
      $('[data-from]').value = st.from; $('[data-to]').value = st.to;
      loading = true;
      msg('Đang đọc danh sách 2 phòng từ ' + st.from + ' đến ' + st.to + '…');
      try {
        const old = new Map(rows.map((x) => [hsOf(x), x])), next = [], warn = [];
        for (const p of PHONG) {
          const { list, total } = await fetchRoom(p);
          if (my !== token) return false;
          if (total > list.length) warn.push(p.ten + ': chỉ đọc ' + list.length + '/' + total + ' người (thu hẹp khoảng ngày)');
          list.forEach((r) => { if (!r.HOSOBENHANID) return; const o = old.get(String(r.HOSOBENHANID)); next.push({ p, r: slim(r), c: o ? o.c : null, m: o ? o.m : null }); });
        }
        rows = next;
        render();
        const useList = listOn(), mine = mySections();
        const todo = rows.filter((x) => !useList || inList(x.r));
        for (let i = 0; i < todo.length; i++) {
          const x = todo[i];
          if (all || !x.c || !x.m || !x.m.full) x.c = getInfo(x.r.HOSOBENHANID, x.r.TIEPNHANID, true);
          x.m = markOf(x.r, x.c, mine);
          if (i % 8 === 7) { msg('Đang đọc trạng thái ký… ' + (i + 1) + '/' + todo.length); render(); await sleep(0); if (my !== token) return false; }
        }
        updAt = Date.now();
        msg(warn.length ? '⚠ ' + warn.join(' • ') : 'Tick người cần ký rồi bấm nút ✍. Script tự chuyển phòng khi cần và quay về.', warn.length ? '#e65100' : '#555');
        return true;
      } catch (e) {
        if (my === token) msg('Lỗi đọc danh sách: ' + e.message, '#b71c1c');
        return false;
      } finally { if (my === token) { loading = false; render(); } }
    }

    // ---------- Ai ký được, ai được tick ----------
    const ctx = () => ({ useList: listOn(), mine: mySections(), all: rows.map((x) => x.r) });
    const canSign = (x, k) => !!(x.m && x.c && (x.m.kind === 'thieu' || x.m.kind === 'chua') && myMissing(x.c, k.mine).length && (!k.useList || inList(x.r)));
    const dupWhy = (x, k) => (k.useList && inList(x.r) ? listWhy(x.r, k.all) : '');
    const ticked = (x, k) => { if (!canSign(x, k)) return false; const u = tickU[hsOf(x)]; return u != null ? u : k.useList && !dupWhy(x, k); };
    const notFound = () => getList().filter((it) => !rows.some((x) => hit(it, x.r)));

    function render() {
      const q = norm(st.q), lock = locked(), k = ctx(), g = gomGet();
      const shown = rows.filter((x) => !k.useList || inList(x.r));
      $('[data-upd]').textContent = updAt ? '– cập nhật lúc ' + hhmm(updAt) : '';
      const no = k.useList && rows.length ? notFound() : [];
      $('[data-sum]').innerHTML = PHONG.map((p) => {
        const xs = shown.filter((x) => x.p === p), ks = xs.filter((x) => x.m).map((x) => x.m.kind);
        return '<span style="color:' + p.mau + ';font-weight:bold">' + esc(p.ten) + (p.id === curRoom() ? ' (đang đăng nhập)' : '') + '</span>: ' + xs.length + ' người' + (ks.length ? ' – ' + esc(tallyTxt(tally(ks))) : '');
      }).join(' &nbsp;|&nbsp; ') +
        (k.useList ? '<br>📥 Chỉ hiện người trong danh sách (' + getList().length + ' người)' + (rows.length ? ', ẩn ' + (rows.length - shown.length) + ' người ngoài danh sách' : '') + '.' : '') +
        (no.length ? '<br><span style="color:#e65100">Không thấy ở cả 2 phòng (' + no.length + '): ' + esc(no.map((x) => x.ten + ' ' + x.nam).join(' • ')) + '</span>' : '');
      const vis = shown.filter((x) => (!st.room || x.p.id === st.room) && (!st.missing || (x.m && !x.m.full)) &&
        (!q || norm(x.r.TENBENHNHAN).includes(q) || norm(x.r.MABENHNHAN).includes(q)));
      const nTick = shown.filter((x) => ticked(x, k)).length;
      const sb = $('[data-sign]');
      sb.textContent = '✍ Ký ' + nTick + ' người đã tick'; sb.disabled = lock || loading || !nTick; sb.style.opacity = sb.disabled ? '.5' : '1';
      $('[data-prog]').textContent = g ? gomTxt(g) : '';
      const th = 'position:sticky;top:0;background:#e8f5e9;padding:3px 5px;border-bottom:1px solid #bbb;text-align:left;white-space:nowrap;z-index:1';
      const td = 'padding:2px 5px;border-bottom:1px solid #eee;white-space:nowrap';
      const visCan = vis.filter((x) => canSign(x, k));
      const body = $('[data-body]'), top = body.scrollTop;
      body.innerHTML = '<table style="border-collapse:collapse;width:100%"><thead><tr><th style="' + th + '"><input type="checkbox" data-all title="Tick / bỏ tick tất cả người đang hiện"' + (lock || !visCan.length ? ' disabled' : '') + (visCan.length && visCan.every((x) => ticked(x, k)) ? ' checked' : '') + '></th>' +
        ['#', 'Phòng', 'STT', 'Họ tên', 'NS', 'Mã BN', 'Trạng thái khám', 'Ký KSK', ''].map((h) => '<th style="' + th + '">' + h + '</th>').join('') + '</tr></thead><tbody>' +
        vis.map((x, n) => {
          const m = x.m, i = rows.indexOf(x), can = canSign(x, k), dup = dupWhy(x, k), rs = resMap[hsOf(x)], cur = g && g.cur === hsOf(x);
          return '<tr' + (cur ? ' style="background:#fff59d"' : '') + '>' +
            '<td style="' + td + '"><input type="checkbox" data-t="' + i + '"' + (can && !lock ? '' : ' disabled') + (ticked(x, k) ? ' checked' : '') + '></td>' +
            '<td style="' + td + ';color:#999">' + (n + 1) + '</td>' +
            '<td style="' + td + ';color:' + x.p.mau + ';font-weight:bold">' + esc(x.p.ten) + '</td>' +
            '<td style="' + td + '">' + esc(x.r.SOTHUTU) + '</td>' +
            '<td style="' + td + ';font-weight:bold">' + esc(x.r.TENBENHNHAN) + '</td>' +
            '<td style="' + td + '">' + esc(x.r.NAMSINH) + '</td>' +
            '<td style="' + td + '">' + esc(x.r.MABENHNHAN) + '</td>' +
            '<td style="' + td + '">' + esc(x.r.TENTRANGTHAIKB) + '</td>' +
            '<td style="' + td + '">' + (m ? '<span title="' + esc(m.title) + '" style="padding:0 5px;border-radius:3px;font-weight:bold;font-size:11px;background:' + m.bg + ';color:' + m.col + '">' + esc(m.txt) + '</span>' : '<span style="color:#aaa">…</span>') +
              (dup && can ? ' <span style="color:#e65100" title="' + esc(dup) + '">⚠ trùng tên, tự chọn</span>' : '') +
              (rs && !rs.ok && can ? ' <span style="color:#b71c1c" title="' + esc(rs.why) + '">✖ ' + esc(String(rs.why).slice(0, 40)) + '</span>' : '') + '</td>' +
            '<td style="' + td + '">' + (can ? '<button type="button" data-ky="' + i + '"' + (lock ? ' disabled' : '') + ' title="Ký riêng người này" style="cursor:pointer;font-size:11px;padding:0 6px">✍</button>' : '') + '</td></tr>';
        }).join('') + '</tbody></table>' +
        (rows.length && !vis.length ? '<div style="padding:10px;color:#888">Không có người nào khớp bộ lọc.</div>' : '') +
        (!rows.length ? '<div style="padding:10px;color:#888">' + (loading ? 'Đang đọc…' : 'Chưa có bệnh nhân trong khoảng ngày đã chọn.') + '</div>' : '');
      body.scrollTop = top;
    }
    $('[data-body]').addEventListener('change', (e) => {
      if (locked()) { render(); return; }
      const k = ctx();
      if (e.target.matches('[data-t]')) tickU[hsOf(rows[+e.target.dataset.t])] = e.target.checked;
      else if (e.target.matches('[data-all]')) {
        const on = e.target.checked;
        box.querySelectorAll('[data-t]').forEach((c) => {
          const x = rows[+c.dataset.t];
          if (canSign(x, k) && !(on && dupWhy(x, k))) tickU[hsOf(x)] = on;   // trùng tên: phải tick từng người
        });
      }
      render();
    });
    const askSign = (xs) => {
      if (!xs.length || locked()) return;
      if (formOpen()) { msg('⚠ Đang có phiếu/form mở, hãy đóng trước.', '#e65100'); return; }
      const other = xs.filter((x) => x.p.id !== curRoom()).length;
      if (!confirm('✍ Điền + ký số ' + (xs.length === 1 ? xs[0].r.TENBENHNHAN + ' (' + xs[0].p.full + ')' : xs.length + ' người đã tick (' + PHONG.map((p) => p.ten + ': ' + xs.filter((x) => x.p === p).length).join(', ') + ')') + '?' +
        (other ? '\n\nScript sẽ tự chuyển phòng rồi quay về ' + roomName(curRoom()) + '. Trong lúc đó đừng thao tác HIS ở tab khác.' : ''))) return;
      gomStart(xs, false);
    };
    $('[data-body]').addEventListener('click', (e) => { const b = e.target.closest('button[data-ky]'); if (b) askSign([rows[+b.dataset.ky]].filter(Boolean)); });
    $('[data-sign]').addEventListener('click', () => { const k = ctx(); askSign(rows.filter((x) => ticked(x, k))); });
    $('[data-stop]').addEventListener('click', () => { GM_setValue(STOP_KEY, Date.now()); msg('Đang dừng…', '#e65100'); });

    // ---------- Lưu / dựng lại bảng ----------
    function snapshot() {
      if (!started) return;
      try {
        sessionStorage.setItem(SNAP_KEY, JSON.stringify({ day: day || dayAgo(0), open: api.open, updAt, from: $('[data-from]').value, to: $('[data-to]').value, q: st.q, room: st.room,
          scroll: $('[data-body]').scrollTop, tickU, resMap, msg: [$('[data-msg]').textContent, $('[data-msg]').style.color], rows: rows.map((x) => ({ pid: x.p.id, r: x.r, c: x.c })) }));
      } catch (e) { log('không lưu tạm được bảng: ' + e.message); }
    }
    window.addEventListener('pagehide', snapshot);
    function restore() {
      let s = null;
      try { s = JSON.parse(sessionStorage.getItem(SNAP_KEY) || 'null'); } catch (_) { s = null; }
      if (!s) return;
      if (s.day === dayAgo(0) && Array.isArray(s.rows)) {
        day = s.day;
        const mine = mySections();
        $('[data-from]').value = s.from || ''; $('[data-to]').value = s.to || '';
        st.from = s.from; st.to = s.to; st.q = s.q || ''; st.room = s.room || '';
        $('[data-q]').value = st.q; $('[data-room]').value = st.room;
        tickU = s.tickU || {}; resMap = s.resMap || {}; updAt = s.updAt || 0;
        rows = s.rows.map((x) => ({ p: PHONG.find((p) => p.id === x.pid) || PHONG[0], r: x.r, c: x.c, m: x.c ? markOf(x.r, x.c, mine) : null }));
        if (s.msg) msg(s.msg[0], s.msg[1]);
      }
      if (s.open) { show(true); render(); $('[data-body]').scrollTop = s.scroll || 0; }
    }
    const show = (on) => { box.style.display = on ? 'flex' : 'none'; bDs.style.background = on ? '#c8e6c9' : '#f5f5f5'; };
    const api = {
      get open() { return box.style.display !== 'none'; },
      toggle(on) {
        const v = on == null ? !api.open : on;
        show(v);
        if (v) { setRange(); render(); if (!locked()) load(); }
      },
      setInfo(hs, c) { if (!c || c.err) return; rows.forEach((x) => { if (hsOf(x) === String(hs)) { x.c = c; x.m = markOf(x.r, c); } }); },
      setRes(hs, r) { resMap[String(hs)] = r; },
      clearRes() { resMap = {}; },
      // Người ⏱ sẽ ký ở vòng tới (đã đọc xong danh sách)
      autoList(s) {
        const k = ctx();
        return rows.filter((x) => inList(x.r)).map((x) => {
          let why = '';
          if (!x.m) why = 'chưa đọc được trạng thái';
          else if (x.m.kind === 'du') why = 'đã ký đủ';
          else if (x.m.kind === 'laixe') why = '🚗 lái xe (bỏ qua)';
          else if (x.m.kind === 'loi') why = 'lỗi đọc trạng thái';
          else if (!canSign(x, k)) why = 'mục còn thiếu không phải của bạn';
          else if (!ticked(x, k)) why = dupWhy(x, k) || 'bạn đã bỏ tick';
          else if (failCount(s, hsOf(x)) >= AUTO_FAIL) why = 'đã thất bại ' + AUTO_FAIL + ' lần hôm nay';
          return { x, why, miss: x.c && x.c.st ? myMissing(x.c, k.mine) : [] };
        });
      },
      range() { setRange(); return { from: $('[data-from]').value, to: $('[data-to]').value }; },
      notFound, msg, load, render, restore, snapshot,
    };
    return api;
  })();

  /* ==================== ✍ Ký gom 2 phòng (bản 0.8.0) ==================== */
  // Ký hết người ở phòng đang đăng nhập → chuyển phòng một lần → ký tiếp → quay về phòng ban đầu.
  // Tiến độ nằm ở GOM_KEY nên trang tải lại vẫn chạy tiếp; chỉ tab đã bấm ký mới chạy.
  const GOM_TTL = 15 * 60 * 1000;
  const myUid = () => { const u = document.getElementById('user_id'); return (u ? u.value : '') + '|' + ((readJ('kskAuto.cur.v1', null) || {}).hisUser || ''); };
  function gomGet() { const g = readJ(GOM_KEY, null); return g && g.owner === tabId && Date.now() - g.t < GOM_TTL ? g : null; }
  const gomSet = (g) => { g.t = Date.now(); writeJ(GOM_KEY, g); };
  const gomTxt = (g) => { const n = (s) => g.items.filter((x) => x.st === s).length; return (g.end ? 'Đang dừng' : 'Đang ký') + ' ' + (n('ok') + n('fail')) + '/' + g.items.length + ' (✅ ' + n('ok') + (n('fail') ? ' ✖ ' + n('fail') : '') + ')'; };
  let gomBusy = false;
  const banner = div('display:none;position:fixed;left:50%;top:8px;transform:translateX(-50%);z-index:2147482500;background:#fff3e0;border:2px solid #e65100;border-radius:6px;padding:6px 12px;font:bold 13px Arial,sans-serif;color:#222;pointer-events:none');
  banner.id = 'kskKyBanner'; document.body.appendChild(banner);
  const setBanner = (t) => { banner.textContent = t || ''; banner.style.display = t ? 'block' : 'none'; };

  function gomStart(xs, auto) {
    if (gomGet() || jobBusy || !xs.length) return;
    const here = curRoom(), rg = ds.range();
    const items = xs.map((x) => ({ pid: x.p.id, r: x.r, st: 'wait', why: '' })).sort((a, b) => (a.pid === here ? 0 : 1) - (b.pid === here ? 0 : 1));
    ds.clearRes();
    gomSet({ owner: tabId, uid: myUid(), since: Date.now(), auto: !!auto, from: rg.from, home: { sub: here, dept: curDept() }, items, cur: '', end: '', go: null });
    sysLog((auto ? '⏱' : '✍') + ' Bắt đầu ký ' + items.length + ' người (' + PHONG.map((p) => p.ten + ': ' + items.filter((i) => i.pid === p.id).length).join(', ') + ')');
    gomRun();
  }
  function gomGo(g, sub, n) {
    const map = readJ(ROOMDEPT_KEY, {}) || {};
    const dept = (sub === g.home.sub && g.home.dept) || map[sub] || curDept();
    g.go = { sub, n }; gomSet(g);
    writeJ(XP_KEY, { t: Date.now(), phase: 'go', to: { sub, dept } });
    writeJ('kskAuto.flow.v1', { stage: 'room', t: Date.now() });
    setBanner('⏳ Đang chuyển sang ' + roomName(sub) + '… Đừng thao tác HIS ở tab khác.');
    ds.render(); ds.snapshot();
    setTimeout(() => { location.href = URL_SELDEPT; }, 600);
  }
  function gomFinish(g, warn) {
    GM_setValue(GOM_KEY, ''); GM_setValue(XP_KEY, '');
    setBanner('');
    const ok = g.items.filter((x) => x.st === 'ok').length, fail = g.items.filter((x) => x.st === 'fail'), wait = g.items.filter((x) => x.st === 'wait').length;
    const t = (g.end ? 'Đã dừng (' + g.end + '): ' : 'Xong: ') + '✅ ' + ok + ' người' + (fail.length ? ', ✖ ' + fail.length + ' lỗi' : '') + (wait ? ', ' + wait + ' chưa làm' : '') + '.' + (warn ? ' ' + warn : '');
    sysLog((g.auto ? '⏱ ' : '✍ ') + t);
    const col = warn || fail.length || g.end ? '#b71c1c' : '#1b5e20';
    clearGridFilter();
    if (g.auto) {
      const s = aGet();
      if (s.on && s.owner === tabId) {
        if (warn) { s.on = false; sysLog('⏱ Tắt tự ký: không quay về được phòng ban đầu'); } else { s.phase = 'wait'; s.nextAt = Date.now() + AUTO_CHUKY; }
        aSet(s);
      }
    }
    autoMsg(t + (g.auto && aGet().on ? ' Vòng sau sau 5 phút.' : ''), col);
    scan(false); ds.render(); ds.msg(t, col);
  }
  async function gomRun() {
    if (gomBusy) return;
    gomBusy = true;
    try {
      let g = gomGet();
      if (!g) return;
      if (g.uid !== myUid()) { GM_setValue(GOM_KEY, ''); GM_setValue(XP_KEY, ''); sysLog('✍ Huỷ lượt ký dở: tài khoản đăng nhập đã đổi'); ds.msg('Đã huỷ lượt ký dở vì tài khoản đăng nhập đã đổi.', '#b71c1c'); ds.render(); return; }
      const mark = (hs, ok, why) => { const it = g.items.find((x) => String(x.r.HOSOBENHANID) === String(hs)); if (it) { it.st = ok ? 'ok' : 'fail'; it.why = why || ''; } ds.setRes(hs, { ok, why: why || '' }); };
      const autoFail = (hs) => { if (g.auto) { const s = aGet(); failInc(s, hs); aSet(s); } };
      if (g.go) {   // vừa chuyển phòng xong
        const to = g.go.sub;
        if (curRoom() === to) g.go = null;
        else if (g.go.n < 2) { gomGo(g, to, g.go.n + 1); return; }
        else if (to === g.home.sub) { gomFinish(g, '⚠ Chưa quay về được ' + roomName(to) + ', hãy Thiết lập phòng bằng tay.'); return; }
        else { g.go = null; g.items.filter((x) => x.st === 'wait' && x.pid === to).forEach((x) => mark(x.r.HOSOBENHANID, false, 'không chuyển được sang ' + roomName(to))); }
      }
      if (g.cur) {   // trang bị tải lại giữa lúc đang làm 1 người
        const it = g.items.find((x) => String(x.r.HOSOBENHANID) === g.cur);
        if (it && it.st === 'wait') { mark(g.cur, false, 'trang bị tải lại giữa chừng'); autoFail(g.cur); addLog(it.r, { ok: false, why: it.why }, g.auto); }
        g.cur = '';
      }
      gomSet(g);
      const away = () => setBanner(curRoom() !== g.home.sub ? '⏳ Đang ở ' + roomName(curRoom()) + ' để ký, xong sẽ tự quay về. Đừng thao tác HIS.' : '');
      away(); ds.render();
      await waitFor(() => gridIds().length > 0, 10000, 500);
      await sleep(1200);
      const checkEnd = () => {
        if (g.end) return true;
        if (Number(GM_getValue(STOP_KEY, 0)) > g.since) g.end = 'bấm ⏹';
        else if (g.auto && !aGet().on) g.end = 'đã tắt ⏱';
        else if (g.auto && !listOn()) g.end = 'đã tắt chế độ danh sách';
        return !!g.end;
      };
      for (;;) {
        g = gomGet(); if (!g) return;
        if (checkEnd()) break;
        const it = g.items.find((x) => x.st === 'wait' && x.pid === curRoom());
        if (!it) {
          const o = g.items.find((x) => x.st === 'wait');
          if (o) { gomGo(g, o.pid, 1); return; }
          break;
        }
        while (g.auto && !checkEnd() && (Date.now() - lastAct < IDLE || formOpen() || alertOpen() || document.getElementById('kskFlowModal') || document.getElementById('kskKyModal'))) {
          autoMsg('Tạm chờ: ' + (formOpen() ? 'đang có phiếu/form mở' : alertOpen() ? 'đang có hộp thông báo' : Date.now() - lastAct < IDLE ? 'bạn vừa thao tác' : 'đang mở bảng cài đặt / danh sách'), '#e65100');
          await sleep(2000); gomSet(g);
        }
        if (checkEnd()) break;
        const hs = String(it.r.HOSOBENHANID), c0 = getInfo(hs, it.r.TIEPNHANID, true);   // luôn đọc lại từ HIS trước khi ký
        if (!c0.err && !myMissing(c0, mySections()).length) { mark(hs, true, 'đã ký từ trước'); ds.setInfo(hs, c0); gomSet(g); ds.render(); continue; }
        g.cur = hs; gomSet(g);
        autoMsg(gomTxt(g) + ': ' + it.r.TENBENHNHAN + '…', '#0d47a1');
        const res = await runJob(it.r, g.auto, g.from);
        const g2 = gomGet(); if (!g2) return;
        g = g2; g.cur = '';
        mark(hs, res.ok, res.why);
        if (!res.ok) autoFail(hs);
        if (!res.ok && res.caFail) g.end = 'ký CA không thành công';
        checkEnd(); gomSet(g); ds.render();
        if (!res.closed) { autoMsg('Không tự đóng được phiếu → F5 rồi đi tiếp…', '#e65100'); ds.snapshot(); await sleep(1000); location.reload(); return; }
        await sleep(1200);
      }
      gomSet(g);
      if (curRoom() !== g.home.sub) { gomGo(g, g.home.sub, 1); return; }
      gomFinish(g, '');
    } catch (e) {
      const g = gomGet();
      if (g) { g.end = 'lỗi script: ' + e.message; if (curRoom() !== g.home.sub) gomGo(g, g.home.sub, 1); else gomFinish(g, ''); }
    } finally { gomBusy = false; }
  }
  // ⏱ theo danh sách: mỗi vòng đọc 2 phòng rồi ký gom
  async function runListRound() {
    if (autoRunning) return;
    autoRunning = true;
    let pick = [], err = '';
    try {
      autoMsg('Đang đọc danh sách 2 phòng…');
      if (!(await ds.load())) err = 'không đọc được danh sách 2 phòng';
      else pick = ds.autoList(aGet()).filter((o) => !o.why).slice(0, AUTO_MAX).map((o) => o.x);
    } catch (e) { err = 'lỗi script: ' + e.message; } finally { autoRunning = false; }
    const s = aGet();
    if (!s.on || s.owner !== tabId || !s.list) return;
    if (pick.length) { gomStart(pick, true); return; }
    s.phase = 'wait'; s.nextAt = Date.now() + AUTO_CHUKY; aSet(s);
    if (err) sysLog('⏱ ' + err);
    autoMsg(err ? '⚠ ' + err + ', thử lại sau 5 phút.' : 'Không còn ai trong danh sách cần ký. Đọc lại sau 5 phút.', err ? '#b71c1c' : '#1b5e20');
    ds.render();
  }

  /* ==================== ⏱ Tự ký 5′ (chỉ Phòng khám sức khỏe + Dịch vụ) ==================== */
  const tabId = (() => { try { let t = sessionStorage.getItem('kskKy.tab.v1'); if (!t) { t = Math.random().toString(36).slice(2); sessionStorage.setItem('kskKy.tab.v1', t); } return t; } catch (_) { return 'x'; } })();
  const aGet = () => { const s = Object.assign({ on: false, phase: 'wait', nextAt: 0, round: [], fail: { d: '', m: {} }, cur: null }, readJ(AUTO_KEY, {}) || {}); if (!Array.isArray(s.round)) s.round = []; if (!s.fail || !s.fail.m) s.fail = { d: '', m: {} }; return s; };
  const aSet = (s) => writeJ(AUTO_KEY, s);
  const today = () => new Date().toLocaleDateString('vi-VN');
  const failCount = (s, hs) => { if (s.fail.d !== today()) s.fail = { d: today(), m: {} }; return s.fail.m[String(hs)] || 0; };
  const failInc = (s, hs) => { failCount(s, hs); s.fail.m[String(hs)] = (s.fail.m[String(hs)] || 0) + 1; };
  const mmss = (ms) => { const t = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
  function unsafeWhy() {
    if (jobBusy || autoRunning || gomGet()) return 'đang điền/ký';
    if (formOpen()) return 'đang có phiếu/form mở';
    if (alertOpen()) return 'đang có hộp thông báo của HIS';
    if (document.getElementById('kskFlowModal') || document.getElementById('kskKyModal')) return 'đang mở bảng cài đặt / nhật ký';
    const idle = Date.now() - lastAct;
    if (idle < IDLE) return 'bạn vừa thao tác (chờ thêm ' + Math.ceil((IDLE - idle) / 1000) + ' giây)';
    return '';
  }
  function candidates(s, limit) {
    const mine = mySections();
    const $g = W.jQuery(GRID);
    const out = [];
    const all = gridIds().map((id) => $g.jqGrid('getRowData', id)).filter((r) => r.HOSOBENHANID);
    for (const r of all) {
      const hs = String(r.HOSOBENHANID);
      const c = getInfo(hs, r.TIEPNHANID, false), m = classify(c);
      let why = '';
      if (m.kind === 'du') why = 'đã ký đủ';
      else if (m.kind === 'laixe') why = '🚗 lái xe (bỏ qua)';
      else if (m.kind === 'loi') why = 'lỗi đọc trạng thái';
      else if (!myMissing(c, mine).length) why = 'mục còn thiếu không phải của bạn';
      else if (failCount(s, hs) >= AUTO_FAIL) why = 'đã thất bại ' + AUTO_FAIL + ' lần hôm nay';
      else if (s.round.includes(hs)) why = 'đã làm trong vòng này';
      out.push({ r, m, c, why, miss: myMissing(c, mine) });
      if (limit && out.filter((x) => !x.why).length >= limit) break;
    }
    return out;
  }
  async function showTest() {
    if (!started || autoRunning || gomGet()) return;
    const s = aGet(), mine = mySections(), useList = listOn();
    let list, head = '';
    if (useList) {
      autoMsg('Đang đọc danh sách 2 phòng…');
      const ok = await ds.load();
      autoMsg(ok ? '' : '⚠ Không đọc được danh sách 2 phòng.', '#b71c1c');
      if (!ok) return;
      const no = ds.notFound(), rg = ds.range();
      list = ds.autoList(s).map((o) => ({ r: o.x.r, m: o.x.m, why: o.why, miss: o.miss, p: o.x.p }));
      head = '📥 Theo danh sách <b>' + getList().length + '</b> người, cả 2 phòng, từ ' + esc(rg.from) + ' đến ' + esc(rg.to) + '.<br>' +
        (no.length ? '<span style="color:#e65100">Không thấy ở cả 2 phòng (' + no.length + '): ' + esc(no.map((x) => x.ten + ' ' + x.nam).join(' • ')) + '</span><br>' : '');
    } else {
      list = candidates(Object.assign({}, s, { round: [] }), 0).map((x) => Object.assign({ p: PHONG.find((p) => p.id === curRoom()) }, x));
      head = 'Chỉ xét người đang có trên lưới HIS (trang lưới hiện tại).<br>';
    }
    const yes = list.filter((x) => !x.why);
    const mineTxt = mine.length ? mine.map(lab).join(', ') : '(không xác định được – đăng nhập bằng 🔑 hoặc đặt bác sĩ từng mục trong ⚙)';
    const html = '<div style="margin-bottom:6px">' + head + 'Mục của bạn (⚡ điền + ✍ ký): <b>' + esc(mineTxt) + '</b><br>Mục tính "Đã ký ✅": <b>' + esc(MUC.map(([, t]) => t).join(', ')) + '</b><br>' +
      'Vòng tới sẽ làm <b>' + Math.min(yes.length, AUTO_MAX) + '</b> người' + (yes.length > AUTO_MAX ? ' (trong ' + yes.length + ' người đủ điều kiện, tối đa ' + AUTO_MAX + '/vòng)' : '') + '. <b>Chưa điền, chưa ký gì.</b></div>' +
      tbl(['#', 'Phòng', 'Họ tên', 'Mã BN', 'Dấu', 'Sẽ tự ký?'], list.map((x, i) => [String(i + 1), esc(x.p.ten), '<b>' + esc(x.r.TENBENHNHAN) + '</b>', esc(x.r.MABENHNHAN),
        x.m ? '<span style="padding:0 5px;border-radius:3px;font-weight:bold;background:' + x.m.bg + ';color:' + x.m.col + '">' + esc(x.m.txt) + '</span>' : '…',
        x.why ? '<span style="color:#888">Không – ' + esc(x.why) + '</span>' : '<b style="color:#0d47a1">Có – ' + esc(x.miss.map(lab).join(', ')) + '</b>']));
    showModal('🧪 Thử: ai sẽ được ⏱ tự ký ở vòng tới', html);
  }
  function autoToggle() {
    if (!started) return;
    const s = aGet();
    if (!s.on && gomGet()) { alert('Đang ký theo bảng, chờ xong hoặc bấm ⏹ rồi bật ⏱.'); return; }
    const alive = s.on && s.owner !== tabId && Date.now() - (s.hb || 0) < 30000;
    if (s.on && s.owner === tabId) {
      s.on = false; aSet(s); sysLog('⏱ Tắt tự ký 5′ (bấm nút)'); autoMsg('Đã tắt.'); tick(); return;
    }
    if (alive && !confirm('⏱ Tự ký 5′ đang chạy ở một tab khác. Chuyển sang chạy ở tab này?')) return;
    const useList = listOn();
    if (!useList && !isAutoRoom()) { alert('Ở phòng này ⏱ chỉ chạy theo danh sách: bấm 📥 Danh sách để đưa danh sách vào và tick "Chỉ ký người trong DS".'); return; }
    if (useList && !getList().length) { alert('Danh sách đang trống: bấm 📥 Danh sách để đưa người đã khám vào.'); return; }
    const mine = mySections();
    if (!mine.length) { alert('Không xác định được mục của bạn: hãy đăng nhập bằng nút 🔑 (có tick khoa phụ trách) hoặc đặt bác sĩ cho từng mục trong ⚙.'); return; }
    if (!MUC.some(([k]) => mine.includes(k))) { alert('Bạn không phụ trách mục nào trong các mục tính "Đã ký ✅" (' + MUC.map(([, t]) => t).join(', ') + '), nên không có ai để tự ký.'); return; }
    const cur = readJ('kskAuto.cur.v1', null), ps = readJ('kskAuto.profiles.v1', []) || [];
    const p = cur && ps.find((x) => x.hisUser === cur.hisUser);
    const ok = confirm('BẬT ⏱ Tự ký 5 phút?\n\n' +
      (useList ? '📥 CHỈ KÝ ' + getList().length + ' người trong danh sách đã khám, ở CẢ 2 PHÒNG (' + ds.range().from + ' → ' + ds.range().to + ').\nScript tự chuyển phòng rồi quay về; khi ⏱ đang chạy đừng thao tác HIS ở tab khác.\n' : '') +
      'Tài khoản: ' + (p ? (p.label || p.hisUser) : 'đang đăng nhập (không qua 🔑)') + '\n' +
      'Mục sẽ ⚡ điền "Bình thường" + ✍ ký số: ' + mine.map(lab).join(', ') + '\n' +
      (useList ? 'Chọn người: đang tick trong bảng, dấu' : 'Chọn người: có tên trên lưới, dấu') + ' ✖/⚠ ở mục của bạn (trong ' + MUC.map(([, t]) => t).join(', ') + '), bỏ 🚗 lái xe; tối đa ' + AUTO_MAX + ' người/vòng; bỏ qua người thất bại ' + AUTO_FAIL + ' lần/ngày.\n' +
      'Mỗi vòng F5 trang; vòng sau bắt đầu 5 phút sau khi vòng trước xong.\n' +
      'Phiên HIS hết hạn: ' + (p && p.hisPass ? 'tự đăng nhập lại bằng 🔑 ' + (p.label || p.hisUser) + '.' : 'KHÔNG tự đăng nhập lại được (chưa đăng nhập bằng 🔑 có mật khẩu) → sẽ tự tắt.') + '\n\n' +
      (useList ? 'Người trong danh sách sẽ được điền "Bình thường" vào ô trống rồi ký số. Dùng' : 'Có tên trên lưới là điền "Bình thường" rồi ký số, kể cả người chưa khám. Dùng') + ' 🧪 Thử và 📜 Nhật ký để kiểm soát.');
    if (!ok) return;
    const n = aGet();
    Object.assign(n, { on: true, owner: tabId, hb: Date.now(), since: Date.now(), phase: 'run', round: [], cur: null, nextAt: 0, reloginAt: 0,
      prof: cur ? cur.hisUser : '', room: curRoom(), dept: curDept(), list: useList });
    aSet(n);
    sysLog('⏱ Bật tự ký 5′' + (useList ? ' theo danh sách ' + getList().length + ' người' : '') + ' – mục: ' + mine.map(lab).join(', '));
    tick();
  }
  async function runRound() {
    if (autoRunning) return;
    autoRunning = true;
    if (ds.open) ds.render();
    try {
      let s = aGet();
      if (s.cur) {   // trang bị tải lại / đăng xuất giữa lúc đang làm 1 người
        failInc(s, s.cur.hs);
        addLog({ TENBENHNHAN: s.cur.ten, MABENHNHAN: s.cur.ma }, { ok: false, why: 'trang bị tải lại giữa chừng' }, true);
        s.cur = null; aSet(s);
      }
      autoMsg('Chờ lưới HIS tải xong…');
      await waitFor(() => gridIds().length > 0, 20000, 500);
      await sleep(1500);
      for (;;) {
        s = aGet();
        if (!s.on || s.owner !== tabId || s.phase !== 'run') return;
        if (s.round.length >= AUTO_MAX) break;
        while (Date.now() - lastAct < IDLE || formOpen() || alertOpen() || document.getElementById('kskFlowModal') || document.getElementById('kskKyModal')) {
          autoMsg('Tạm chờ: ' + (formOpen() ? 'đang có phiếu/form mở' : alertOpen() ? 'đang có hộp thông báo' : (document.getElementById('kskFlowModal') || document.getElementById('kskKyModal')) ? 'đang mở bảng cài đặt / nhật ký' : 'bạn vừa thao tác (' + Math.ceil((IDLE - (Date.now() - lastAct)) / 1000) + ' giây)'), '#e65100');
          await sleep(2000);
          s = aGet(); if (!s.on || s.owner !== tabId) return;
        }
        const x = candidates(s, 1).find((y) => !y.why);
        if (!x) break;
        const r = x.r, hs = String(r.HOSOBENHANID);
        s = aGet(); s.cur = { hs, ten: r.TENBENHNHAN, ma: r.MABENHNHAN, t: Date.now() }; s.round.push(hs); aSet(s);
        autoMsg('Đang ký ' + s.round.length + ': ' + r.TENBENHNHAN + ' (' + x.miss.map(lab).join(', ') + ')…', '#0d47a1');
        const res = await runJob(r, true);
        s = aGet(); s.cur = null; if (!res.ok) failInc(s, hs); aSet(s);
        if (!s.on) return;
        if (res.caFail) { autoMsg('✖ Ký CA không thành công → dừng vòng này, thử lại vòng sau.', '#b71c1c'); sysLog('⏱ Dừng vòng: ký CA không thành công (' + r.TENBENHNHAN + ')'); break; }
        if (!res.closed) { autoMsg('Không tự đóng được phiếu → F5 rồi đi tiếp…', '#e65100'); await sleep(1500); location.reload(); return; }
        await sleep(1500);
      }
      s = aGet();
      if (s.on && s.owner === tabId) {
        const n = s.round.length;
        s.phase = 'wait'; s.nextAt = Date.now() + AUTO_CHUKY; aSet(s);
        autoMsg('Xong vòng: đã làm ' + n + ' người. Vòng sau sau 5 phút.', '#1b5e20');
        if (n) sysLog('⏱ Xong vòng: ' + n + ' người');
      }
    } catch (e) {
      autoMsg('Lỗi script: ' + e.message, '#b71c1c');
      const s = aGet(); if (s.on && s.owner === tabId) { s.phase = 'wait'; s.nextAt = Date.now() + AUTO_CHUKY; s.cur = null; aSet(s); }
    } finally {
      autoRunning = false;
      if (ds.open) ds.render();
    }
  }
  function tick() {
    const s = aGet();
    if (s.on && Number(GM_getValue(STOP_KEY, 0)) > (s.since || 0)) { s.on = false; aSet(s); sysLog('⏱ Tắt tự ký 5′ (bấm ⏹)'); autoMsg('Đã tắt bằng ⏹.'); }
    const mineTab = s.on && s.owner === tabId;
    const otherAlive = s.on && s.owner !== tabId && Date.now() - (s.hb || 0) < 30000;
    if (mineTab && Date.now() - (s.hb || 0) > 10000) { s.hb = Date.now(); aSet(s); }
    const paint = (txt, bg) => { if (bAuto.textContent !== txt) bAuto.textContent = txt; bAuto.style.background = bg; };
    if (!s.on) { paint(listOn() ? '⏱ Tự ký 5′ theo DS: TẮT' : '⏱ Tự ký 5′: TẮT', '#f5f5f5'); return; }
    if (!mineTab) { paint(otherAlive ? '⏱ Đang chạy ở tab khác' : '⏱ BẬT ở tab khác (không thấy chạy) – bấm để chạy ở tab này', '#eeeeee'); return; }
    if (autoRunning || jobBusy || (mineTab && gomGet())) { paint('⏱ BẬT – đang ký…', '#ffe0b2'); return; }
    if (s.phase === 'run') { paint('⏱ BẬT – đang tìm người…', '#ffe0b2'); if (s.list) runListRound(); else runRound(); return; }
    const left = (s.nextAt || 0) - Date.now();
    if (left > 0) { paint('⏱ BẬT – F5 sau ' + mmss(left), '#ffe0b2'); return; }
    const why = unsafeWhy();
    if (why) { s.nextAt = Date.now() + 30000; aSet(s); autoMsg('Hoãn F5 30 giây: ' + why, '#e65100'); return; }
    s.phase = 'run'; s.round = []; s.cur = null; aSet(s);
    paint('⏱ BẬT – đang F5…', '#ffe0b2');
    location.reload();
  }

  window.__kskKyRefresh = () => { MUC = getMuc(); updLabel(); cache.clear(); if (started) { scan(true); if (ds.open) ds.load(); } };

  // ---------- Khởi động: chờ chân trang có tên khoa ----------
  function start() {
    started = true;
    host.style.display = host.id === 'kskKyBar' ? 'block' : '';
    log('bật – khoa: ' + curKhoaTxt());
    scan(true);
    { const d = curDept(), p = curPhong(); if (d && p) { const m = readJ(ROOMDEPT_KEY, {}) || {}; if (m[p] !== d) { m[p] = d; writeJ(ROOMDEPT_KEY, m); } } }
    let t = null;
    const grid = document.querySelector(GRID);
    if (grid) new MutationObserver((ms) => {
      const isBadge = (n) => n && n.nodeType === 1 && n.classList.contains('kskky-badge');
      const own = (m) => (m.target.nodeType === 1 && m.target.closest('.kskky-badge')) ||
        ([...m.addedNodes, ...m.removedNodes].length > 0 && [...m.addedNodes, ...m.removedNodes].every(isBadge));
      if (ms.every(own)) return;
      clearTimeout(t); t = setTimeout(() => scan(false), 500);
    }).observe(grid, { childList: true, subtree: true });
    // Phiếu KSK vừa đóng (có thể vừa ký) → đọc lại; đang mở → học tên bác sĩ
    let wasOpen = false;
    setInterval(() => {
      const f = document.getElementById('divDlgBenhAnDetailifmView');
      const open = !!(f && f.offsetParent !== null && /KSK_/.test(f.getAttribute('src') || ''));
      if (open) learnNames();
      if (wasOpen && !open && !jobBusy) { cache.clear(); setTimeout(() => scan(true), 800); }
      wasOpen = open;
    }, 1000);
    // Bản 0.8.0: dựng lại bảng đã lưu; đang ký dở (vừa chuyển phòng / F5) thì chạy tiếp
    GM_setValue(XP_KEY, '');
    ds.restore();
    const g0 = gomGet();
    const s = aGet();
    // Bản 0.7.7: ⏱ có ở cả 2 phòng (phòng Hợp đồng chỉ chạy theo danh sách); đổi sang phòng khác phòng lúc bật thì tắt
    const roomOn = s.list ? (s.room || PHONG_AUTO) : PHONG_AUTO;
    if (s.on && s.owner === tabId && !g0 && curRoom() !== roomOn) {
      s.on = false; aSet(s); sysLog('⏱ Tắt tự ký 5′: tab này không còn ở ' + roomName(roomOn));
    }
    updList();
    line3.style.display = '';
    setInterval(tick, 1000);
    if (g0) gomRun(); else if (ds.open && !(s.on && s.owner === tabId && s.phase === 'run')) ds.load();
    tick();
  }
  const t0 = Date.now();
  const wait = setInterval(() => {
    const k = norm(curKhoaTxt());
    if (k && KHOA.map(norm).includes(k)) { clearInterval(wait); if (!started) start(); }
    else if (Date.now() - t0 > 60000) { clearInterval(wait); log('không bật: khoa hiện tại là "' + (curKhoaTxt() || '?') + '" (không thuộc ' + KHOA.join(' / ') + ')'); }
  }, 500);
})();
