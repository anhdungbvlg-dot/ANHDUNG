// ==UserScript==
// @name         HIS - KSK >18 tuổi: Auto điền + Đánh dấu ký
// @namespace    https://bvbacgiang.vncare.vn/
// @version      0.11.0
// @description  Bản 0.11.0 - nhóm đã lưu theo ngày, lọc theo danh sách dán, kết thúc khám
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

window.__kskNotify = function (lines, ms) {
  const text = [].concat(lines).filter(Boolean).join('\n');
  if (!text) return;
  let d = document;
  try { if (window.top.document.body) d = window.top.document; } catch (e) {}
  if (!d.body) return;
  let wrap = d.getElementById('kskToast');
  if (!wrap) {
    wrap = d.createElement('div');
    wrap.id = 'kskToast';
    wrap.setAttribute('aria-live', 'polite');
    wrap.style.cssText = 'position:fixed;right:12px;top:12px;z-index:2147483600;display:flex;flex-direction:column;gap:6px;width:min(360px,92vw);max-height:80vh;overflow:auto';
    d.body.appendChild(wrap);
  }
  const bad = /⚠|✖|Lỗi|lỗi|Dừng|KHÔNG|không/.test(text);
  const box = d.createElement('div');
  box.textContent = text;
  box.title = 'Bấm để đóng';
  box.style.cssText = 'white-space:pre-wrap;cursor:pointer;border-radius:8px;padding:8px 10px;font:13px Arial,sans-serif;box-shadow:0 2px 8px rgba(0,0,0,.3);border-left:5px solid ' +
    (bad ? '#e65100;background:#fff3e0;color:#5d2a00' : '#0F6E56;background:#e1f5ee;color:#04342C');
  box.addEventListener('click', () => box.remove());
  wrap.appendChild(box);
  while (wrap.children.length > 4) wrap.firstChild.remove();
  const life = Math.min(ms || 8000, 60000);
  box.dataset.exp = Date.now() + life;
  setTimeout(() => box.remove(), life);
};
if (window.top === window.self) {
  const boxes = () => [...document.querySelectorAll('#kskToast > div')];
  document.addEventListener('click', (e) => { boxes().forEach((b) => { if (b.contains(e.target)) b.remove(); }); });
  setInterval(() => { boxes().forEach((b) => { if (Date.now() > Number(b.dataset.exp)) b.remove(); }); }, 1000);
}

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
    none: 'Không',
    noiThuong: '5m',
    noiTham: '0.5m',
    phanLoai: '1',
    saveMode: 'section',
    overwrite: false,
    onlyMine: true,
    review: true,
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
    {
      lck: 'TAIMUIHONG', label: 'Tai mũi họng', cls: 'cboPHANLOAI_TMH', doc: 'cboTMH_BACSY', sumId: 'txtCACBENHVETMH',
      fields: [
        { id: 'txtTAITRAI_NOITHUONG', cfg: 'noiThuong' },
        { id: 'txtTAITRAI_NOITHAM', cfg: 'noiTham' },
        { id: 'txtTAIPHAI_NOITHUONG', cfg: 'noiThuong' },
        { id: 'txtTAIPHAI_NOITHAM', cfg: 'noiTham' },
        { id: 'txtCACBENHVETMH', cfg: 'none' },
      ],
    },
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
    ['thiLuc','hamTren','hamDuoi','exclude','autoGender'].forEach((k) => { delete o[k]; });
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
  function toast(lines, ms) {
    [].concat(lines).forEach((l) => console.log('[KSK]', l));
    window.__kskNotify(lines, ms);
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
      const rep = { review: [], filled: [], signed: [], noDoctor: [], badDoctor: [], notMine: [], missing: missingEls, msgs: [], errs: [], mine: [] };
      const toSave = [];
      const myId = $('user_id') ? $('user_id').value : '';
      const prof = currentProfile();
      if (cfg.onlyMine && !prof && !myId) {
        const m = '⚠ Không xác định được mục của bạn nên không điền gì. Đăng nhập bằng nút 🔑 hoặc đặt bác sĩ từng mục trong Cài đặt.';
        toast([profMismatch, m], 20000);
        return [profMismatch, m].filter(Boolean);
      }
      const filterMine = cfg.onlyMine;
      if (prof) rep.msgs.push('Theo phân công của ' + (prof.label || prof.hisUser));
      if (profMismatch) rep.errs.push(profMismatch);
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
        const plain = (v) => String(v || '').normalize('NFC').toLowerCase().replace(/[\s.]+/g, ' ').trim();
        const other = s.fields.some((f) => { const el = $(f.id); return !!el && !!el.value.trim() && plain(el.value) !== plain(cfg[f.cfg]); });
        if (other) { if (c && isUnset(c.value)) rep.review.push(s.label); }
        else if (c && !userEdited(s.cls) && (cfg.overwrite || isUnset(c.value))) { if (setSelect(c, cfg.phanLoai)) touched = true; }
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
      if (rep.review.length) L.push('⚠ Có nội dung khác mặc định, chưa gán phân loại (bạn tự chọn): ' + rep.review.join(', '));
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
  const ALLOWED_DOCTORS = ['Nguyễn Anh Dũng','Nguyễn Thị Phương Thúy','Nguyễn Thị Mười','Nguyễn Thị Như Ngọc','Nguyễn Thị Hòa','Nguyễn Thị Hiếu','Nguyễn Vũ Thu Hường','Thân Thị Hoa'];
  const normName = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  const ALLOWED_NORM = ALLOWED_DOCTORS.map(normName);
  const isAllowedDoctor = (text) => {
    const t = ' ' + normName(text) + ' ';
    return ALLOWED_NORM.some((n) => t.includes(' ' + n + ' '));
  };
  function doctorOptions() {
    const best = []; let raw = [];
    SECTIONS.forEach((s) => {
      const sel = $(s.doc); if (!sel) return;
      const all = [...sel.options].filter((x) => x.value && x.value !== '0').map((x) => ({ value: x.value, text: x.textContent.trim() }));
      if (all.length > raw.length) raw = all;
      all.filter((x) => isAllowedDoctor(x.text)).forEach((x) => { if (!best.some((y) => y.value === x.value)) best.push(x); });
    });
    if (!best.length && raw.length) console.warn('[KSK] Không khớp bác sĩ nào. Danh sách gốc của HIS:', raw.map((x) => x.text));
    doctorOptions.rawCount = raw.length;
    return best;
  }
  function cacheDoctors() {
    const docs = doctorOptions();
    if (docs.length) GM_setValue('kskAuto.docList.v1', JSON.stringify({ t: Date.now(), list: docs }));
    else if (doctorOptions.rawCount) console.warn('[KSK] Đọc được ' + doctorOptions.rawCount + ' bác sĩ nhưng không khớp ALLOWED_DOCTORS');
  }
  function acceptAlertify() {
    const msgs = []; const docs = [document];
    try { let w = window; while (w.parent && w.parent !== w) { w = w.parent; docs.push(w.document); } } catch (e) {}
    docs.forEach((d) => {
      const box = d.getElementById('alertify'); const ok = d.getElementById('alertify-ok');
      if (box && ok && box.classList.contains('alertify-alert') && !box.classList.contains('alertify-hidden')) {
        const m = box.querySelector('.alertify-message'); msgs.push(m ? m.textContent.trim() : '(hộp thoại)'); ok.click();
      }
    });
    return msgs;
  }
  function askingBox() {
    const docs = [document];
    try { let w = window; while (w.parent && w.parent !== w) { w = w.parent; docs.push(w.document); } } catch (e) {}
    return docs.some((d) => { const b = d.getElementById('alertify'); return !!b && b.classList.contains('alertify-confirm') && !b.classList.contains('alertify-hidden'); });
  }
  const isMine = (s, cfg, prof, myId) => !cfg.onlyMine ? true : prof ? (prof.sections || []).includes(s.lck) : !!myId && (cfg.doctors[s.lck] || '') === myId;
  async function preview() {
    const cfg = loadCfg();
    await ensureRendered();
    const prof = currentProfile();
    const myId = $('user_id') ? $('user_id').value : '';
    return SECTIONS.filter((s) => isMine(s, cfg, prof, myId) && !isSigned(s.lck)).map((s) => {
      const c = $(s.cls);
      return {
        label: s.label,
        text: s.fields.map((f) => ($(f.id) ? $(f.id).value.trim() : '')).filter(Boolean).join(' · '),
        loai: c && !isUnset(c.value) && c.selectedIndex >= 0 ? c.options[c.selectedIndex].text.trim() : '',
      };
    });
  }
  function allSigned() {
    const cfg = loadCfg(), prof = currentProfile(), myId = $('user_id') ? $('user_id').value : '';
    const mine = SECTIONS.filter((s) => isMine(s, cfg, prof, myId));
    return mine.length > 0 && mine.every((s) => isSigned(s.lck));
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
      let signUser = '';
      try { if (!profMismatch) signUser = (JSON.parse(GM_getValue('kskAuto.cur.v1', '') || 'null') || {}).hisUser || ''; } catch (e) {}
      GM_setValue('kskAuto.sign.v1', JSON.stringify({ t: Date.now(), u: signUser }));
      for (const s of SECTIONS) {
        if (stopped(t0)) { rep.fail.push('đã dừng theo yêu cầu (⏹)'); break; }
        if (!isMine(s, cfg, prof, myId)) continue;
        if (isSigned(s.lck)) { rep.signed.push(s.label); continue; }
        const c = $(s.cls);
        if (!c || isUnset(c.value)) { rep.skip.push(s.label + ' (chưa có phân loại)'); continue; }
        const ky = document.querySelector('button#btnKySo[loai-chuyen-khoa="' + s.lck + '"]');
        if (!ky || inactive(ky)) { rep.skip.push(s.label + ' (nút ký đang mờ)'); continue; }
        toast('Đang ký: ' + s.label + '…', 120000);
        ky.click();
        let done = false, asked = false;
        for (let i = 0; i < 240 && !done; i++) {
          if (stopped(t0)) break;
          await sleep(500);
          acceptAlertify().forEach((m) => rep.msgs.push(s.label + ': ' + m));
          if (!asked && askingBox()) { asked = true; toast('⚠ HIS đang hỏi xác nhận, bạn đọc và tự chọn.', 30000); }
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
  window.__kskRun = { autoFill, autoSign, preview, allSigned };
  function injectUI() {
    if ($('kskAutoFill')) return;
    const mk = (id, txt, fn) => h('button', { type: 'button', id, class: 'btn btn-sm btn-warning', style: 'margin-left:6px', onclick: fn }, txt);
    const fill = mk('kskAutoFill', '⚡ Auto điền', autoFill);
    const sign = mk('kskAutoSign', '✍ Auto ký số', autoSign);
    const anchor = $('btn_ChiDinhCls');
    if (anchor && anchor.parentNode) anchor.parentNode.append(fill, sign);
    else document.body.appendChild(h('div', { style: 'position:fixed;right:70px;bottom:8px;z-index:2147482000' }, fill, sign));
    setTimeout(cacheDoctors, 1500);
  }
  waitFor(() => $('txtTUANHOAN') && $('btn_ChiDinhCls'), 60000).then((ok) => { if (ok) injectUI(); });
})();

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
  const SECS = [['TUANHOAN','Nội › Tuần hoàn'],['HOHAP','Nội › Hô hấp'],['TIEUHOA','Nội › Tiêu hóa'],['THANTIETNIEU','Nội › Thận-tiết niệu'],['NOITIET','Nội › Nội tiết'],['COXUONGKHOP','Nội › Cơ xương khớp'],['THANKINH','Nội › Thần kinh'],['TAMTHAN','Nội › Tâm thần'],['DALIEU','Da liễu'],['TAIMUIHONG','Tai mũi họng']].map(([lck,label])=>({lck,label}));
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
  const say = (lines,ms)=>{[].concat(lines).forEach((l)=>console.log('[KSK flow]',l));window.__kskNotify(lines,ms);};
  const BAR_KEY='kskAuto.bar.v1';
  const bar = (kids)=>{const st=readJSON(BAR_KEY,{})||{};const body=h('div',{style:'padding:10px;overflow-y:auto;max-height:'+Math.max(200,maxBoxH()-60)+'px'},kids);const tgl=h('span',{style:'cursor:pointer;padding:0 4px;font-size:16px',title:'Thu gọn / mở rộng'});const head=h('div',{style:'display:flex;align-items:center;gap:10px;cursor:move;user-select:none;background:#0F6E56;color:#fff;padding:8px 10px',title:'Kéo để di chuyển'},h('span',{style:'font-size:22px'},'🩺'),h('div',{style:'flex:1'},h('div',{style:'font-weight:700;font-size:14px'},'KSK trên 18 tuổi'),h('div',{id:'kskKyHead',style:'font-size:12px'})),h('div',{id:'kskRing'}),tgl);const el=h('div',{id:'kskFlowBar',style:'position:fixed;z-index:2147482000;background:#fff;border:2px solid #0F6E56;border-radius:14px;overflow:hidden;font:13px Arial,sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.3);width:340px;max-width:96vw;color:#222'},head,body);const place=(x,y)=>{const mx=Math.max(0,window.innerWidth-60),my=Math.max(0,window.innerHeight-30);el.style.left=Math.min(Math.max(0,x),mx)+'px';el.style.top=Math.min(Math.max(0,y),my)+'px';el.style.right='auto';el.style.bottom='auto';};if(typeof st.x==='number'&&typeof st.y==='number')place(st.x,st.y);else{el.style.right='12px';el.style.bottom='60px';}const collapse=(c)=>{body.style.display=c?'none':'';tgl.textContent=c?'▸':'▾';};collapse(!!st.c);tgl.addEventListener('click',(e)=>{e.stopPropagation();const c=body.style.display!=='none';collapse(c);writeJSON(BAR_KEY,Object.assign(readJSON(BAR_KEY,{})||{},{c}));});head.addEventListener('mousedown',(e)=>{if(e.target===tgl||e.button!==0)return;const r=el.getBoundingClientRect();const dx=e.clientX-r.left,dy=e.clientY-r.top;const move=(ev)=>place(ev.clientX-dx,ev.clientY-dy);const up=()=>{document.removeEventListener('mousemove',move);document.removeEventListener('mouseup',up);const r2=el.getBoundingClientRect();writeJSON(BAR_KEY,Object.assign(readJSON(BAR_KEY,{})||{},{x:Math.round(r2.left),y:Math.round(r2.top)}));};document.addEventListener('mousemove',move);document.addEventListener('mouseup',up);e.preventDefault();});document.body.appendChild(el);return body;};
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
  async function startBatch(mode){const patient=readJSON(KEY.patient,null);if(!patient||!patient.name)return say('Chưa có bệnh nhân: vào trang Khám bệnh, chọn bệnh nhân rồi bấm Ký Người Đang Chọn một lần (script tự nhớ bệnh nhân đó).');const all=readJSON(KEY.profiles,[]).filter((p)=>p.hisUser);let assign=readJSON(KEY.assign,{})||{};const conf=conflictsOf(all);if(conf.length){const res=await askAssign(conf,assign);if(!res)return say('Đã huỷ, chưa chạy gì.',4000);assign=res;writeJSON(KEY.assign,assign);}const withEff=all.filter((p)=>p.hisPass).map((p)=>({p,e:effectiveOf(p,all,assign)})).filter((x)=>x.e.sections.length);if(!withEff.length)return say('Chưa có bác sĩ nào đủ tài khoản HIS và đã tick/được chọn mục phụ trách (vào ⚙).');batchLogin({mode,queue:withEff.map((x)=>x.p.hisUser),idx:0,phase:'run',tried:-1,results:[]});}
  function batchOnLogin(){const b=getBatch();if(!b)return;if(b.phase==='next'){b.idx+=1;if(b.idx>=b.queue.length){clearBatch();const lines=['Xong chạy tất cả ('+(b.mode==='sign'?'ký số':'điền')+'), đã đăng xuất hết.'];b.results.forEach((r)=>lines.push(r.who+': '+r.lines.join(' | ')));say(lines,300000);return;}batchLogin(b);}else if(b.tried===b.idx){clearBatch();say('Dừng chạy tất cả: đăng nhập '+who(b)+' không thành công (kiểm tra mật khẩu HIS).',30000);}}
  async function batchStep(){const b=getBatch();if(!b||b.phase!=='run')return;if(b.stepDone===b.idx)return;b.stepDone=b.idx;setBatch(b);const ready=await waitFor(()=>$('txtTUANHOAN')&&$('btn_ChiDinhCls')&&window.__kskRun,60000);if(!ready)return batchFail('không thấy form KSK');await sleep(1500);let lines=[];try{lines=(b.mode==='sign'?await window.__kskRun.autoSign({batch:true}):await window.__kskRun.autoFill({batch:true}))||[];}catch(e){lines=['Lỗi: '+e.message];}await sleep(1500);batchNext(lines);}
  const closeSettings = ()=>{const m=$('kskFlowModal');if(m)m.remove();};
  const CFG_KEY='kskAuto.cfg.v1';
  const CFG_DEF={textNormal:'Bình thường',none:'Không',noiThuong:'5m',noiTham:'0.5m',phanLoai:'1',saveMode:'section',overwrite:false,onlyMine:true,review:true,doctors:{}};
  const loadCfg=()=>{const o=readJSON(CFG_KEY,{})||{};['thiLuc','hamTren','hamDuoi','exclude','autoGender'].forEach((k)=>{delete o[k];});return Object.assign({},CFG_DEF,o,{doctors:Object.assign({},o.doctors||{})});};
  function openSettings(target){
    closeSettings();
    const profiles=readJSON(KEY.profiles,[]);
    const cfg=loadCfg();
    const docCache=readJSON('kskAuto.docList.v1',null);
    const docs=(docCache&&docCache.list)||[];
    const inp=(val,ph,type)=>{const i=h('input',{type:type||'text',placeholder:ph||'',style:'width:100%;padding:3px 6px'});i.value=val||'';return i;};
    const sec=(t)=>h('div',{style:'font-weight:700;margin-top:12px'},t);
    const pRows=[];const pBox=h('div',{});
    const addRow=(p={})=>{const r={label:inp(p.label,'Tên hiển thị'),hisUser:inp(p.hisUser,'Tên đăng nhập HIS'),hisPass:inp(p.hisPass,'Mật khẩu HIS','password'),caUser:inp(p.caUser,'Tài khoản CA'),caPass:inp(p.caPass,'Mật khẩu CA','password')};
      r.chks=SECS.map((x)=>{const c=h('input',{type:'checkbox'});c.checked=(p.sections||[]).includes(x.lck);return{lck:x.lck,el:c,node:h('label',{style:'margin:0 10px 0 0;font-weight:400;white-space:nowrap'},c,' '+x.label)};});
      r.row=h('div',{style:'border:1px solid #ddd;border-radius:4px;padding:6px;margin:6px 0'},
        h('div',{style:'display:grid;grid-template-columns:repeat(5,1fr) 40px;gap:6px'},r.label,r.hisUser,r.hisPass,r.caUser,r.caPass,
          h('button',{type:'button',class:'btn btn-sm btn-default',title:'Xoá bác sĩ này',onclick:()=>{r.row.remove();pRows.splice(pRows.indexOf(r),1);}},'✖')),
        h('div',{style:'margin-top:4px'},h('b',{},'Phụ trách: '),...r.chks.map((c)=>c.node)));
      pRows.push(r);pBox.appendChild(r.row);};
    profiles.forEach(addRow);if(!profiles.length)addRow();
    const mkDoc=(val)=>{const sl=h('select',{style:'width:100%;padding:3px'},h('option',{value:''},'— không đặt (bỏ qua) —'),docs.map((d)=>h('option',{value:d.value},d.text)));
      if(val&&!docs.some((d)=>d.value===val))sl.appendChild(h('option',{value:val},'(mã '+val+' – đã lưu trước đó)'));sl.value=val||'';return sl;};
    const docSel={};const allSel=mkDoc('');
    const docRows=SECS.map((x)=>{docSel[x.lck]=mkDoc(cfg.doctors[x.lck]);return h('div',{style:'display:grid;grid-template-columns:200px 1fr;gap:8px;align-items:center;margin:3px 0'},h('div',{},x.label),docSel[x.lck]);});
    const fText=inp(cfg.textNormal,'Ô nhận xét các mục khám');
    const fThuong=inp(cfg.noiThuong,'để trống = không điền'),fTham=inp(cfg.noiTham,'để trống = không điền'),fNone=inp(cfg.none,'để trống = không điền');
    const ROMAN=['','I','II','III','IV','V'];
    const plSel=h('select',{style:'padding:3px'},['1','2','3','4','5'].map((v)=>h('option',{value:v},'Loại '+ROMAN[+v])));plSel.value=cfg.phanLoai;
    const saveSel=h('select',{style:'padding:3px'},h('option',{value:'section'},'Bấm nút Lưu của từng mục'),h('option',{value:'main'},'Chỉ bấm nút Lưu chung ở dưới'),h('option',{value:'none'},'Không tự lưu (chỉ điền)'));saveSel.value=cfg.saveMode;
    const chk=(v)=>{const c=h('input',{type:'checkbox'});c.checked=!!v;return c;};
    const chkOver=chk(cfg.overwrite),chkMine=chk(cfg.onlyMine),chkReview=chk(cfg.review!==false);
    const row=(c,t)=>h('div',{style:'margin:4px 0'},h('label',{style:'margin:0;font-weight:400'},c,' '+t));
    const MUC_DEF=['TIEUHOA','THANTIETNIEU','NOITIET'];
    const mucCur=(()=>{const v=readJSON('kskKy.muc.v1',null);return Array.isArray(v)&&v.length?v:MUC_DEF;})();
    const mucChk=SECS.map((x)=>{const c=h('input',{type:'checkbox'});c.checked=mucCur.includes(x.lck);return{lck:x.lck,el:c,node:h('label',{style:'margin:0 12px 0 0;font-weight:400;white-space:nowrap'},c,' '+x.label)};});
    const mucSet=(arr)=>mucChk.forEach((c)=>{c.el.checked=arr.includes(c.lck);});
    const mucNote=h('div',{style:'color:#b00;min-height:16px'});
    const mucBtn=(t,fn)=>h('button',{type:'button',class:'btn btn-sm btn-default',style:'margin-right:6px',onclick:fn},t);
    const box=h('div',{style:boxStyle(1000)},
      h('h4',{style:'margin:0 0 8px'},'⚙ Cài đặt KSK'),
      h('div',{'data-sec':'acc',style:'font-weight:700'},'1) Tài khoản bác sĩ (4 thông tin + khoa phụ trách)'),
      h('div',{style:'color:#666;margin-bottom:4px'},'Mật khẩu được lưu dạng chữ thường trong Tampermonkey của máy này.'),
      pBox,h('button',{type:'button',class:'btn btn-sm btn-default',onclick:()=>addRow()},'+ Thêm bác sĩ'),
      h('div',{'data-sec':'assign'},sec('2) Bác sĩ khám của từng mục (phiếu KSK)')),
      docs.length?h('div',{style:'color:#666'},'Danh sách bác sĩ lấy từ phiếu KSK mở lúc '+new Date(docCache.t).toLocaleString('vi-VN')+'.')
                 :h('div',{style:'color:#b00'},'Chưa có danh sách bác sĩ: bấm Ký Người Đang Chọn một lần (script tự đọc danh sách), rồi mở lại bảng này.'),
      h('div',{style:'display:grid;grid-template-columns:200px 1fr 90px;gap:8px;align-items:center;margin:6px 0;padding:6px;background:#f3f6fb'},
        h('div',{style:'font-weight:600'},'Áp dụng cho TẤT CẢ'),allSel,
        h('button',{type:'button',class:'btn btn-sm btn-default',onclick:()=>{Object.values(docSel).forEach((x)=>{x.value=allSel.value;});}},'Áp dụng')),
      docRows,
      sec('3) Giá trị mặc định'),
      h('div',{style:'display:grid;grid-template-columns:2fr 1fr;gap:8px;margin:6px 0'},
        h('label',{style:'display:block;margin:0'},h('div',{style:'font-weight:600'},'Ô nhận xét các mục khám'),fText),
        h('label',{style:'display:block;margin:0'},h('div',{style:'font-weight:600'},'Phân loại mặc định'),plSel)),
      h('div',{style:'display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin:6px 0'},
        h('label',{style:'display:block;margin:0'},h('div',{style:'font-weight:600'},'TMH: thính lực nói thường (2 tai)'),fThuong),
        h('label',{style:'display:block;margin:0'},h('div',{style:'font-weight:600'},'TMH: thính lực nói thầm (2 tai)'),fTham),
        h('label',{style:'display:block;margin:0'},h('div',{style:'font-weight:600'},'TMH: các bệnh về Tai mũi họng'),fNone)),
      sec('4) Lưu & tuỳ chọn'),
      h('div',{style:'margin:6px 0'},h('label',{style:'margin:0'},'Sau khi điền: ',saveSel)),
      row(chkOver,'Ghi đè cả ô đã có nội dung (mặc định: chỉ điền ô trống)'),
      row(chkMine,'Chỉ điền và ký mục của bác sĩ đang đăng nhập (bỏ tick = điền và ký TẤT CẢ mục)'),
      row(chkReview,'Xem tóm tắt trước khi ký (nút Ký Người Đang Chọn)'),
      h('div',{'data-sec':'muc'}),sec('5) Mục tính là "Đã ký ✅" (dấu trên lưới Khám bệnh, 📋 Bảng làm việc, nút ✍, ⏱ Tự ký 5′)'),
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
          n.textNormal=fText.value.trim();n.noiThuong=fThuong.value.trim();n.noiTham=fTham.value.trim();n.none=fNone.value.trim();n.phanLoai=plSel.value;n.saveMode=saveSel.value;
          n.overwrite=chkOver.checked;n.onlyMine=chkMine.checked;n.review=chkReview.checked;delete n.signNoAsk;
          n.doctors={};Object.entries(docSel).forEach(([k,x])=>{if(x.value)n.doctors[k]=x.value;});
          writeJSON(CFG_KEY,n);
          writeJSON('kskKy.muc.v1',mucSel);
          if(typeof window.__kskKyRefresh==='function')window.__kskKyRefresh();
          closeSettings();say('Đã lưu cài đặt',4000);rerender();}},'Lưu')));
    document.body.appendChild(h('div',{id:'kskFlowModal',style:overlayStyle(2147483001)},box));
    if(target==='add')addRow();
    const to=target==='add'?pBox.lastElementChild:typeof target==='string'?box.querySelector('[data-sec="'+target+'"]'):null;
    if(to)to.scrollIntoView({block:'start'});
  }
  const assignText = (p)=>{const names=(SECS).filter((x)=>(p.sections||[]).includes(x.lck)).map((x)=>x.label);return names.length?'Phụ trách: '+names.join(', '):'Chưa gán khoa (vào ⚙)';};
  async function initLoginWhenReady(){if(/login\.jsp/i.test(location.pathname))return initLogin();const f=await waitFor(()=>{const e=findLoginEls();return e.pw&&e.u&&e.b?e:null;},12000);if(f)initLogin();else initOther();}
  function initLogin(){GM_setValue(KEY.cur,'');{const g=readJSON('kskKy.gom.v1',null);if(g&&!g.auto&&g.owner===myTab()){GM_setValue('kskKy.gom.v1','');GM_setValue('kskKy.xp.v1','');}}const holder=bar([]);rerender=()=>{const profiles=readJSON(KEY.profiles,[]);holder.replaceChildren(h('div',{style:'font-weight:700;margin-bottom:4px'},'KSK — đăng nhập nhanh'),...profiles.map((p)=>h('div',{},btn('🔑 '+(p.label||p.hisUser),()=>loginAs(p),'Đăng nhập và đi tiếp tới phiếu KSK'),h('div',{style:'color:#555;font-size:12px;margin:0 0 4px 4px'},assignText(p)))),h('div',{style:'border-top:1px solid #ddd;margin-top:4px;padding-top:4px'},btn('▶▶ Điền tất cả',()=>startBatch('fill'),'Lần lượt từng bác sĩ: đăng nhập → mở phiếu → Auto điền → đăng xuất'),btn('▶▶ Ký số tất cả',()=>startBatch('sign'),'Lần lượt từng bác sĩ: đăng nhập → mở phiếu → Auto ký số → đăng xuất')),h('div',{},btn('🧩 Chia mục trùng',async()=>{const ps=readJSON(KEY.profiles,[]).filter((p)=>p.hisUser);const conf=conflictsOf(ps);if(!conf.length)return say('Không có mục nào trùng giữa các bác sĩ.',4000);const res=await askAssign(conf,readJSON(KEY.assign,{})||{});if(res){writeJSON(KEY.assign,res);say('Đã lưu cách chia mục.',4000);}},'Chọn ai làm mục mà nhiều bác sĩ cùng tick'),btn('⚙ Tài khoản & cài đặt',openSettings)));};rerender();batchOnLogin();autoRelogin();}
  const AUTO_KEY='kskKy.auto.v1';
  const myTab=()=>{try{let t=sessionStorage.getItem('kskKy.tab.v1');if(!t){t=Math.random().toString(36).slice(2);sessionStorage.setItem('kskKy.tab.v1',t);}return t;}catch(e){return '';}};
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
  async function openPatient(opts){opts=(opts&&opts.search)?opts:null;aborted=false;try{sessionStorage.removeItem('kskAuto.edited.v1');}catch(e){}const manual=!getBatch()&&!opts;if(manual){const cur=readSelected();if(!cur||!cur.name)return say('Hãy click chọn bệnh nhân trong danh sách trước, rồi bấm Ký Người Đang Chọn.',8000);writeJSON(KEY.patient,cur);try{say('Phiếu KSK cho '+cur.name+' (đã bỏ qua tìm kiếm)…',60000);await openKskForm('');return;}catch(e){clearFlow();say('Dừng ở luồng tự động: '+e.message,20000);return;}}const p=readJSON(KEY.patient,null);if(!p||!p.name)return say('Chưa có bệnh nhân: chọn bệnh nhân rồi bấm Ký Người Đang Chọn một lần.');const nav=getNav();try{const TRIES=6;let warn='',selected=false,lastWhy='';for(let attempt=1;attempt<=TRIES&&!selected;attempt++){checkAbort();const tag=attempt>1?' (thử lại '+attempt+'/'+TRIES+')':'';say('Bước 2/6: đặt Từ ngày…'+tag,60000);const addon=await waitFor(()=>$('lblTuNgay')&&$('grdDSBenhNhan')&&$('lblTuNgay'),attempt===1?30000:8000);const fromInput=addon&&addon.parentElement.querySelector('input');if(!fromInput){lastWhy='không thấy ô "Từ ngày" hoặc danh sách bệnh nhân';await sleep(1500);continue;}setVal(fromInput,(opts&&opts.fromDate)||nav.fromDate||defaultFrom());checkAbort();say('Bước 3/6: bấm Tìm kiếm…'+tag,60000);const scope=$('timkiemDiv')||document;const sb=byText(scope,'button,input[type=button],input[type=submit],a',/Tìm kiếm/i)||byText(document,'button,input[type=button],input[type=submit]',/Tìm kiếm/i);if(!sb){lastWhy='không thấy nút "Tìm kiếm"';await sleep(1500);continue;}sb.click();await sleep(2000);checkAbort();const gName=$('gs_TENBENHNHAN'),gYear=$('gs_NAMSINH');if(gName)setVal(gName,p.name);if(gYear&&p.year)setVal(gYear,p.year);triggerGridSearch();await sleep(2000);say('Bước 4/6: chọn bệnh nhân '+p.name+(p.stt?' (STT '+p.stt+')':'')+'…'+tag,60000);let rows=[];for(let i=0;i<12&&!rows.length;i++){checkAbort();rows=findRows(p);if(!rows.length)await sleep(700);}if(!rows.length){lastWhy='không thấy bệnh nhân trong danh sách (kiểm tra họ tên/năm sinh/Số TT và "Từ ngày")';continue;}warn=rows.length>1&&!p.stt?'Có '+rows.length+' dòng trùng, đã chọn dòng đầu (nên nhập Số TT)':'';for(let t=0;t<3&&!selected;t++){checkAbort();const row=findRows(p)[0];if(!row){await sleep(700);continue;}const td=[...row.cells].find((c)=>norm(c.textContent)===norm(p.name))||row.cells[row.cells.length-1];td.click();await sleep(800);selected=isSelected(findRows(p)[0]);}if(!selected)lastWhy='không chọn được dòng bệnh nhân';}if(!selected)throw new Error(lastWhy+' — đã thử '+TRIES+' lần');await openKskForm(warn);}catch(e){clearFlow();say('Dừng ở luồng tự động: '+e.message,20000);batchFail(e.message);}}
  window.__kskOpenPatient=openPatient;
  const wide=(t,fn,css,title)=>h('button',{type:'button',title:title||'',style:'cursor:pointer;border:1px solid #999;border-radius:8px;background:#f5f5f5;color:#222;padding:7px 6px;font-size:13px;'+(css||''),onclick:fn},t);
  const grid2=(...k)=>h('div',{style:'display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin:6px 0'},...k);
  function stopAll(){aborted=true;clearFlow();clearBatch();GM_setValue('kskAuto.stop.v1',Date.now());say('Đã dừng (kể cả Auto điền / ký số đang chạy)',4000);}
  function cfgCheck(key,text){const c=h('input',{type:'checkbox'});c.checked=key==='review'?loadCfg().review!==false:!!loadCfg()[key];c.addEventListener('change',()=>{const n=loadCfg();n[key]=c.checked;writeJSON(CFG_KEY,n);});c.dataset.cfg=key;return h('label',{style:'display:block;margin:4px 0;font-weight:400;cursor:pointer'},c,' '+text);}
  function initKB(){rerender=()=>{};
    const names=[['work','🩺','Làm việc'],['log','📜','Nhật ký'],['set','⚙','Cài đặt']];
    const panes={},tabs={};
    const show=(id)=>{names.forEach(([k])=>{const on=k===id;panes[k].style.display=on?'':'none';tabs[k].style.background=on?'#0F6E56':'#f5f5f5';tabs[k].style.color=on?'#fff':'#222';tabs[k].setAttribute('aria-pressed',on);});if(id==='set')panes.set.querySelectorAll('input[data-cfg]').forEach((c)=>{const v=loadCfg()[c.dataset.cfg];c.checked=c.dataset.cfg==='review'?v!==false:!!v;});if(id==='log'&&typeof window.__kskKyRenderLog==='function')window.__kskKyRenderLog();};
    names.forEach(([k,ic,t])=>{tabs[k]=wide([h('div',{style:'font-size:16px'},ic),t],()=>show(k),'padding:4px 2px');});
    panes.work=h('div',{},h('div',{id:'kskKyTop'}),
      wide('✍ Ký Người Đang Chọn',openPatient,'width:100%;margin-top:6px;background:#534AB7;border-color:#534AB7;color:#fff;font-weight:700;font-size:14px;padding:10px','Chọn bệnh nhân trong danh sách rồi bấm: mở phiếu KSK, tự điền, xem lại rồi ký'),
      grid2(h('div',{id:'kskKyDsSlot',style:'display:grid'}),wide('⏹ Dừng',stopAll,'color:#A32D2D','Dừng luồng tự động, chạy tất cả, và Auto điền/ký số đang chạy')),
      h('div',{id:'kskKyKtkSlot',style:'display:grid;margin-bottom:6px'}),
      h('div',{id:'kskKyAuto'}));
    panes.log=h('div',{},h('div',{id:'kskKyLogPane'}));
    panes.set=h('div',{},h('div',{id:'kskKySet'}),
      h('div',{style:'font-weight:700;margin-top:8px'},'Bác sĩ và phân công'),
      grid2(wide('👤 Tài khoản',()=>openSettings('acc')),wide('➕ Thêm bác sĩ',()=>openSettings('add')),wide('✏ Phân công mục',()=>openSettings('assign')),wide('✔ Mục đã ký',()=>openSettings('muc'))),
      cfgCheck('review','Xem tóm tắt trước khi ký'),
      cfgCheck('overwrite','Ghi đè ô đã có nội dung'),
      wide('⚙ Tất cả cài đặt',()=>openSettings(),'width:100%;margin-top:4px'));
    bar([h('div',{style:'display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;margin-bottom:8px'},...names.map(([k])=>tabs[k])),panes.work,panes.log,panes.set]);
    show('work');
    const f=getFlow();if(f&&f.stage==='kb'){if(autoReloginFresh()||xpFresh())clearFlow();else setTimeout(openPatient,800);}}
  async function initKSK(){const f=getFlow();if(!f||f.stage!=='ksk')return;const pane=await waitFor(()=>$('tabKhamLamSang'),30000);if(!pane){clearFlow();batchFail('không mở được phiếu KSK');return;}await sleep(800);const shown=()=>pane.classList.contains('active')||pane.classList.contains('in')||pane.getClientRects().length>0;if(!shown()){const a=document.querySelector('a[href="#tabKhamLamSang"]')||byText(document,'a,button,li',/^Khám thể lực - lâm sàng$/);if(a)a.click();}clearFlow();if(getBatch()){say('Đã mở phiếu KSK, đang ở tab Khám thể lực - lâm sàng. Bấm ⚡ Auto điền để điền các mục của bạn.',10000);batchStep();}else{manualChain();}}
  function reviewSign(list){return new Promise((resolve)=>{const n=list.filter((x)=>x.loai).length;const done=(v)=>{ov.remove();resolve(v);};const rows=list.map((x)=>h('div',{style:'border-radius:8px;padding:6px 8px;margin:4px 0;background:'+(x.loai?'#eaf3de;color:#173404':'#faeeda;color:#412402')},h('b',{},(x.loai?'✔ ':'👁 ')+x.label),h('div',{},(x.text||'(trống)')+' — '+(x.loai||'chưa có phân loại, sẽ không ký'))));const ok=h('button',{type:'button',class:'btn btn-sm',style:'background:#534AB7;color:#fff',onclick:()=>done(true)},'Ký '+n+' mục');ok.disabled=!n;const ov=h('div',{style:overlayStyle(2147483002)},h('div',{style:boxStyle(520)},h('h4',{style:'margin:0 0 8px'},'Xem lại trước khi ký'),...(rows.length?rows:[h('div',{},'Không còn mục nào của bạn cần ký.')]),h('div',{style:'display:flex;gap:8px;justify-content:flex-end;margin-top:10px'},h('button',{type:'button',class:'btn btn-sm btn-default',onclick:()=>done(false)},'Quay lại sửa'),ok)));document.body.appendChild(ov);});}
  async function manualChain(){const job=readJSON('kskKy.job.v1',null);const isJob=!!job&&Date.now()-job.t<10*60*1000;const done=(ls)=>{if(isJob)writeJSON('kskKy.done.v1',{t:Date.now(),jt:job.t,lines:[].concat(ls||[])});};const ready=await waitFor(()=>$('txtTUANHOAN')&&$('btn_ChiDinhCls')&&window.__kskRun,60000);if(!ready){done(['⚠ Không thấy form KSK để tự điền']);return say('Không thấy form KSK để tự điền. Bấm ⚡ Auto điền thủ công.',10000);}await sleep(1500);say('Đang tự điền các mục của bạn…',60000);const o=isJob&&job.auto?{batch:true}:undefined;let lines=[];try{lines=(await window.__kskRun.autoFill(o))||[];}catch(e){done(['Lỗi khi tự điền: '+e.message]);return say('Lỗi khi tự điền: '+e.message,15000);}await sleep(800);let review=true;try{const c0=JSON.parse(GM_getValue('kskAuto.cfg.v1','{}'))||{};review=c0.review!==false;}catch(e){}if(review&&!isJob){const okSign=await reviewSign(await window.__kskRun.preview());if(!okSign)return say('Chưa ký. Xem lại phiếu, lưu rồi bấm ✍ Auto ký số.',10000);}let sl=[];try{sl=(await window.__kskRun.autoSign(o))||[];}catch(e){sl=['Lỗi khi ký số: '+e.message];say(sl[0],15000);}done([].concat(lines,sl));if(isJob)return;if(window.__kskRun.allSigned()){await sleep(1000);writeJSON('kskKy.close.v1',{t:Date.now(),owner:myTab()});}else say('⚠ Chưa ký đủ mục của bạn nên phiếu vẫn mở, hãy kiểm tra lại.',15000);}
  function initOther(){const f=getFlow();if(!f)return;if(f.stage==='room')gotoUrl(URL_SELDEPT);else if(f.stage==='kb')gotoUrl(URL_KB);}
  if(IS_LOGIN)initLoginWhenReady();else if(IS_SEL)initSelDept();else if(IS_KB)initKB();else if(IS_KSK)initKSK();else initOther();
})();

(function () {
  'use strict';
  const onCA = location.hostname === 'ausca.vnpt.vn';
  const onHis = location.hostname === 'bvbacgiang.vncare.vn';
  if (!onCA && !onHis) return;
  const rj = (k) => { try { const v = GM_getValue(k, ''); return v ? JSON.parse(v) : null; } catch (e) { return null; } };
  const sign = rj('kskAuto.sign.v1');
  if (!sign || Date.now() - sign.t > 20 * 60 * 1000) return;
  const allProfs = rj('kskAuto.profiles.v1') || [];
  const prof = sign.u ? allProfs.find((p) => p.hisUser === sign.u) : null;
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
        } else window.__kskNotify('⚠ Không xác định được tài khoản CA của bạn, hãy tự nhập (đăng nhập HIS bằng nút 🔑 để tự điền).', 30000);
        if (!pw.value) await sleep(800);
        if (pw.value) bc.click();
      }
      await sleep(500);
      if (!rj('kskAuto.sign.v1')) return;
    }
  })();
})();

(function () {
  'use strict';
  if (window.top !== window.self) return;
  if (!/func=\.\.\/ngoaitru\/NGT02K001_KB_MHC_vs2/.test(location.search)) return;
  if (window.__kskKyOn) return;
  window.__kskKyOn = true;
  const W = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;

  const KHOA = ['Phòng Khám theo hợp đồng', 'Phòng khám sức khỏe + Dịch vụ'];
  const ALL_MUC = [['TUANHOAN', 'Tuần hoàn'], ['HOHAP', 'Hô hấp'], ['TIEUHOA', 'Tiêu hóa'], ['THANTIETNIEU', 'Thận – Tiết niệu'], ['NOITIET', 'Nội tiết'],
    ['COXUONGKHOP', 'Cơ xương khớp'], ['THANKINH', 'Thần kinh'], ['TAMTHAN', 'Tâm thần'], ['DALIEU', 'Da liễu'], ['TAIMUIHONG', 'Tai mũi họng']];
  const MUC_DEF = ['TIEUHOA', 'THANTIETNIEU', 'NOITIET'];
  const KSK = { LOAIKSKID: '4', MALOAIKSK: 'KSKT18', RPT_CODE: 'KSK_TREN_18T_TOANDAN' };
  const GRID = '#grdDSBenhNhan';
  const LAIXE_TIEN = [339200];
  const PHONG = [
    { id: '139939', ten: 'SK+DV', full: 'Phòng khám sức khỏe + Dịch vụ', mau: '#6a1b9a' },
    { id: '143860', ten: 'Hợp đồng', full: 'Phòng khám theo hợp đồng', mau: '#00695c' },
  ];
  const PHONG_AUTO = '139939';
  const DS_MAX = 1500;
  const AUTO_CHUKY = 5 * 60 * 1000;
  const AUTO_MAX = 20;
  const AUTO_FAIL = 2;
  const JOB_TIMEOUT = 6 * 60 * 1000;
  const IDLE = 60 * 1000;

  const NAME_KEY = 'kskky.bacsi.v1', FILTER_KEY = 'kskky.filter.v1', POS_KEY = 'kskky.pos.v1', DS_KEY = 'kskky.ds.v1';
  const MUC_KEY = 'kskKy.muc.v1', AUTO_KEY = 'kskKy.auto.v1', LOG_KEY = 'kskKy.log.v1', JOB_KEY = 'kskKy.job.v1', DONE_KEY = 'kskKy.done.v1', STOP_KEY = 'kskAuto.stop.v1', GOM_KEY = 'kskKy.gom.v1', NHOM_KEY = 'kskKy.nhom.v1';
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
  const cache = new Map();
  const seenCodes = new Set();
  let jobBusy = false, autoRunning = false, started = false;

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

  function mySections() {
    const all = ALL_MUC.map(([k]) => k);
    const cfg = readJ('kskAuto.cfg.v1', {}) || {};
    if (cfg.onlyMine === false) return all;
    const cur = readJ('kskAuto.cur.v1', null), ps = readJ('kskAuto.profiles.v1', []) || [];
    let p = cur && ps.find((x) => x.hisUser === cur.hisUser);
    if (p) {
      const t = String(document.body.innerText || '').toLowerCase();
      if (/người dùng/.test(t) && !t.includes(String(p.hisUser).toLowerCase())) p = null;
    }
    if (p && (p.sections || []).length) return window.__kskEffectiveOf(p, ps, readJ('kskAuto.assign.v1', {}) || {}).sections;
    const u = document.getElementById('user_id'), myId = u ? u.value : '';
    const d = cfg.doctors || {};
    return myId ? all.filter((k) => d[k] === myId) : [];
  }
  const LIST_KEY = 'kskKy.list.v1', LISTON_KEY = 'kskKy.listOn.v1';
  const listOn = () => !!GM_getValue(LISTON_KEY, false);
  const stripAll = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
  const nameKey = (t) => norm(String(t || '').normalize('NFC')).split(' ').map((w) => {
    const d = w.normalize('NFD'), tone = (d.match(/[\u0300\u0301\u0303\u0309\u0323]/) || [''])[0];
    return d.replace(/[\u0300\u0301\u0303\u0309\u0323]/g, '').normalize('NFC') + tone;
  }).join(' ');
  const plainKey = (t) => stripAll(norm(String(t || '')));
  const yearOf = (v) => (String(v == null ? '' : v).match(/(?:^|\D)((?:19|20)\d{2})(?!\d)/) || ['', ''])[1];
  const TEN_RE = /^[\p{L}\p{M}'’.\- ]+$/u, GIOI_RE = /^(nam|nữ|nu)$/i;
  // Trả về { items: [{ ten, nam, n }], bad, ngay }; n = số người trùng họ tên + năm sinh trong danh sách
  function parseList(text) {
    const gom = new Map(), bad = [], ngay = new Set();
    String(text || '').split(/\r?\n/).forEach((raw) => {
      const ln = raw.normalize('NFC').replace(/\u00a0/g, ' ').trim();
      if (!ln) return;
      const o = ln.split('\t').map((c) => c.replace(/\s+/g, ' ').trim());
      let ten = '', nam = '';
      // Dòng copy từ lưới HIS: ô họ tên đứng ngay trước ô năm sinh (có thể cách ô giới tính)
      for (let i = 0; i < o.length - 1 && !ten; i++) {
        if (!o[i] || !TEN_RE.test(o[i]) || GIOI_RE.test(o[i])) continue;
        const sau = o.slice(i + 1, i + 4).filter((c) => c && !GIOI_RE.test(c))[0] || '';
        if (/^((19|20)\d{2}|\d{1,2}[/.\-]\d{1,2}[/.\-](19|20)\d{2})$/.test(sau)) { ten = o[i]; nam = yearOf(sau); }
      }
      if (!ten) {
        nam = yearOf(ln);
        if (!nam && /họ.*tên/i.test(ln)) return;
        ten = ln.split(/[\t;,|]/).map((c) => c.replace(/^[\s\d.)\-–]+/, '').replace(/\d.*$/, '')
          .replace(/[\s(–\-:.]*(sinh năm|năm sinh|ngày sinh|sinh ngày|sn|ns)?[\s(–\-:./]*$/i, '').replace(/\s+/g, ' ').trim())
          .find((c) => TEN_RE.test(c) && c.split(' ').length >= 2) || '';
      }
      if (!nam || !ten) { bad.push(ln.slice(0, 60)); return; }
      const d = ngayBA(ln); if (d) ngay.add(d);
      const k = nameKey(ten) + '|' + nam, ma = (/\bBA\d{10,}|\bBN\d{5,}/i.exec(ln) || [''])[0].toUpperCase();
      if (!gom.has(k)) gom.set(k, { ten, nam, ma: new Set() });
      gom.get(k).ma.add(ma);   // cùng mã (hoặc không có mã) thì là một người
    });
    const xep = (x) => x.split('/').reverse().join('');
    return { items: [...gom.values()].map((x) => ({ ten: x.ten, nam: x.nam, n: x.ma.size })), bad, ngay: [...ngay].sort((a, b) => (xep(a) < xep(b) ? -1 : 1)) };
  }
  const chuanMuc = (x) => ({ ten: x.ten, nam: x.nam, n: x.n || 1, k: nameKey(x.ten), p: plainKey(x.ten), noMark: plainKey(x.ten) === norm(x.ten) });
  let listRaw = null, listItems = [];
  function getList() {
    const raw = GM_getValue(LIST_KEY, '');
    if (raw !== listRaw) {
      listRaw = raw;
      const v = readJ(LIST_KEY, null);
      listItems = ((v && v.items) || []).map(chuanMuc);
    }
    return listItems;
  }
  const hit = (it, r) => it.nam === yearOf(r.NAMSINH) && (it.k === nameKey(r.TENBENHNHAN) || (it.noMark && it.p === plainKey(r.TENBENHNHAN)));
  const inList = (r) => getList().some((it) => hit(it, r));
  function trungWhy(r, list, all) {
    const its = list.filter((it) => hit(it, r));
    if (!its.length) return 'ngoài danh sách';
    const n = its.reduce((a, it) => a + it.n, 0);
    const hs = new Set(all.filter((x) => x.HOSOBENHANID && its.some((it) => hit(it, x))).map((x) => String(x.HOSOBENHANID)));
    return hs.size > n ? 'trùng họ tên + năm sinh (HIS có ' + hs.size + ' hồ sơ, danh sách có ' + n + '), hãy tự chọn' : '';
  }
  const listWhy = (r, all) => trungWhy(r, getList(), all);
  const markOf = (r, c, mine) => classify(c, listOn() && inList(r) ? (mine || mySections()) : null);
  const myMissing = (c, mine) => (c.err || !c.st) ? [] : MUC.filter(([k]) => mine.includes(k) && !c.st[k].ky).map(([k]) => k);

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
    } catch (_) { }
  }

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

  let lastAct = 0;
  const act = (e) => { if (!e.isTrusted) return; const t = e.target; if (t && t.closest && t.closest('#kskToast,#kskFlowBar,#kskKyDs,#kskKyModal,#kskKyBar')) return; lastAct = Date.now(); };
  document.addEventListener('mousedown', act, true);
  document.addEventListener('keydown', act, true);

  let host = document.getElementById('kskKyTop');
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
  const bRe = mk('↻', 'Đọc lại trạng thái ký của cả danh sách', () => { cache.clear(); scan(true); if (ds.open) ds.taiTab(); });
  const bFil = mk('', 'Chỉ hiện bệnh nhân CHƯA ký đủ các mục (trên lưới HIS)', () => { filterMissing = !filterMissing; GM_setValue(FILTER_KEY, filterMissing); scan(false); });
  const bDs = mk('📋 Bảng làm việc', 'Mở bảng gộp danh sách ' + PHONG.map((p) => p.full).join(' + ') + ', nhóm đã lưu', () => ds.toggle());
  const bKtk = mk('🏁 Kết thúc khám', 'Kiểm tra dữ liệu rồi kết thúc khám theo lưới HIS, nhóm đã lưu hoặc danh sách dán', () => ds.mo('ktk'));
  const bAuto = mk('⏱ Tự ký 5′: TẮT', 'Mỗi 5 phút tìm người ✖/⚠ có mục của bạn, mở phiếu → ⚡ điền → ✍ ký số. Có tick danh sách thì làm cả 2 phòng', () => autoToggle());
  const bLog = mk('Xem đầy đủ', 'Nhật ký ✍ / ⏱ tự ký (200 dòng gần nhất)', () => showLog());
  const autoMsgEl = div('color:#555;font-size:12px;min-height:14px');
  const bList = mk('📥 Danh sách', 'Dán danh sách từ lưới HIS để chỉ ký những người này (họ tên + năm sinh)', () => ds.moLoc());
  const chkList = document.createElement('input'); chkList.type = 'checkbox'; chkList.checked = listOn();
  const lblList = document.createElement('span');
  const lbList = document.createElement('label'); lbList.style.cssText = 'cursor:pointer;margin:0 4px;font-weight:400'; lbList.append(chkList, ' ', lblList);
  chkList.addEventListener('change', () => { setListOn(chkList.checked); scan(false); if (ds.open) ds.load(); });
  const mineEl = div('margin:4px 0');
  const big = 'padding:7px 6px;border-radius:8px;font-size:13px;margin:0';
  bList.style.cssText += ';' + big; bAuto.style.cssText += ';' + big;
  const line3 = div('display:none;border:1px solid #EF9F27;border-radius:10px;padding:8px;margin-top:8px', div('font-weight:700', '⏱ Tự ký mỗi 5 phút'), mineEl, lbList,
    div('display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin-top:6px', bList, bAuto), autoMsgEl);
  const card = (icon, text, bg, col) => { const n = document.createElement('div'); n.style.cssText = 'font-size:22px;font-weight:700'; n.textContent = '–'; return { n, el: div('border-radius:10px;padding:6px;text-align:center;background:' + bg + ';color:' + col, div('', icon), n, div('', text)) }; };
  const cDu = card('✅', 'đã ký', '#eaf3de', '#27500A'), cThieu = card('⏳', 'thiếu', '#faeeda', '#633806'), cChua = card('✖', 'chưa ký', '#fcebeb', '#791F1F');
  const cards = div('display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px', cDu.el, cThieu.el, cChua.el);
  const picked = div('background:#e6f1fb;color:#0C447C;border-radius:8px;padding:6px 8px;margin-top:6px');
  const logList = div('max-height:260px;overflow:auto');
  function renderLog() {
    const lg = (readJ(LOG_KEY, []) || []).slice(0, 20);
    logList.replaceChildren(...(lg.length ? lg.map((x) => {
      const d = div('border-radius:8px;padding:5px 8px;margin:4px 0;background:' + (/✖|Tắt|Huỷ|không/.test(x.kq) ? '#fcebeb;color:#791F1F' : /✅/.test(x.kq) ? '#eaf3de;color:#173404' : '#e6f1fb;color:#042C53'));
      d.textContent = new Date(x.t).toLocaleTimeString('vi-VN') + ' · ' + (x.ten && x.ten !== '—' ? x.ten + ' · ' : '') + x.kq;
      d.title = x.ct || '';
      return d;
    }) : [div('color:#888', 'Chưa có dòng nào.')]));
  }
  window.__kskKyRenderLog = renderLog;
  function paintRing(pct) {
    const el = document.getElementById('kskRing');
    if (!el) return;
    const c = 131.9;
    el.innerHTML = '<svg width="48" height="48" viewBox="0 0 52 52" role="img" aria-label="Đã ký ' + pct + '%"><circle cx="26" cy="26" r="21" fill="none" stroke="#085041" stroke-width="6"/>' +
      '<circle cx="26" cy="26" r="21" fill="none" stroke="#FAC775" stroke-width="6" stroke-dasharray="' + (c * pct / 100).toFixed(1) + ' ' + c + '" transform="rotate(-90 26 26)"/><text x="26" y="30" text-anchor="middle" fill="#fff" font-size="12">' + pct + '%</text></svg>';
  }
  function headText() {
    const cur = readJ('kskAuto.cur.v1', null), p = cur && (readJ('kskAuto.profiles.v1', []) || []).find((x) => x.hisUser === cur.hisUser);
    return [p ? (p.label || p.hisUser) : '', curKhoaTxt(), aGet().on ? '⏱' : ''].filter(Boolean).join(' · ');
  }
  function paintPicked() {
    const tr = document.querySelector(GRID + ' tr.jqgrow[aria-selected="true"]') || document.querySelector(GRID + ' tr.jqgrow.ui-state-highlight');
    const td = tr && tr.querySelector('td[aria-describedby$="_TENBENHNHAN"]');
    const t = '👤 ' + (td ? td.textContent.trim() : 'Chưa chọn bệnh nhân');
    if (picked.textContent !== t) picked.textContent = t;
  }
  const updList = () => { const on = listOn(); chkList.checked = on; lblList.textContent = 'Chỉ ký người trong DS (' + getList().reduce((n, it) => n + it.n, 0) + ' người)'; lbList.style.background = on ? '#fff59d' : ''; };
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
  const slot = (id) => document.getElementById(id);
  const countLine = div('font-size:12px;color:#555;margin-top:4px', lblMuc, sum);
  if (slot('kskKyTop')) {
    bDs.style.cssText += ';' + big;
    bRe.textContent = '↻ Đọc lại';
    bRe.style.cssText += ';' + big; bFil.style.cssText += ';' + big;
    slot('kskKyTop').append(cards, countLine, picked);
    slot('kskKyDsSlot').append(bDs);
    bKtk.style.cssText += ';' + big + ';background:#854F0B;border-color:#854F0B;color:#fff;font-weight:bold';
    slot('kskKyKtkSlot').append(bKtk);
    slot('kskKyAuto').append(line3);
    slot('kskKyLogPane').append(logList, div('margin-top:6px;text-align:right', bLog));
    slot('kskKySet').append(div('font-weight:700', 'Danh sách trên HIS'), div('display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin:6px 0', bRe, bFil));
  } else host.append(countLine, div('margin-top:2px', bRe, bFil, bDs, bKtk), line3, bLog);
  renderLog();
  const autoMsg = (t, col) => { autoMsgEl.textContent = t || ''; autoMsgEl.style.color = col || '#555'; };
  const URL_SELDEPT = 'https://bvbacgiang.vncare.vn/vnpthis/main/manager.jsp?func=../admin/SelDept';
  const XP_KEY = 'kskKy.xp.v1', ROOMDEPT_KEY = 'kskKy.roomDept.v1';
  const curDept = () => String((W._opts && (W._opts.khoaid || W._opts.deptid)) || W.khoaid || (document.getElementById('txtGLBDEPTID') || {}).value || '');
  const roomName = (id) => (PHONG.find((p) => p.id === id) || { full: 'phòng ' + id }).full;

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
        const out = useList && !inList(r);
        const m = classify(getInfo(r.HOSOBENHANID, r.TIEPNHANID, force), useList && !out ? mineNow : null);
        if (!out) kinds.push(m.kind);
        tr.style.opacity = out ? '0.45' : '';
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
      cDu.n.textContent = n.du; cThieu.n.textContent = n.thieu; cChua.n.textContent = n.chua;
      paintRing(n.all - n.laixe > 0 ? Math.round(100 * n.du / (n.all - n.laixe)) : 0);
      headSpan.textContent = headText();
      mineEl.textContent = 'Mục của bạn: ' + (mySections().map(lab).join(', ') || '(chưa xác định)');
      bFil.textContent = filterMissing ? '👁 Hiện tất cả' : '⚑ Chỉ người thiếu';
      bFil.style.background = filterMissing ? '#ffe0b2' : '#f5f5f5';
    } finally { busy = false; }
  }
  const findGridId = (khambenhid) => {
    const $g = W.jQuery(GRID);
    return gridIds().find((i) => String($g.jqGrid('getRowData', i).KHAMBENHID) === String(khambenhid));
  };

  function addLog(r, res, auto) {
    const lg = readJ(LOG_KEY, []) || [];
    lg.unshift({ t: Date.now(), ten: r ? (r.TENBENHNHAN || '') : '—', ma: r ? (r.MABENHNHAN || '') : '',
      kq: (auto ? '⏱ ' : '✍ ') + (res.ok ? '✅ Đã ký đủ mục của bạn' : '✖ ' + (res.why || 'không thành công')), ct: (res.lines || []).join(' | ').slice(0, 800) });
    writeJ(LOG_KEY, lg.slice(0, 200));
    renderLog();
  }
  function sysLog(txt) {
    const lg = readJ(LOG_KEY, []) || [];
    lg.unshift({ t: Date.now(), ten: '—', ma: '', kq: txt });
    writeJ(LOG_KEY, lg.slice(0, 200));
    renderLog();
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
      [mk('🗑 Xoá nhật ký', 'Xoá toàn bộ nhật ký', () => { if (confirm('Xoá toàn bộ nhật ký?')) { GM_setValue(LOG_KEY, ''); renderLog(); showLog(); } })]);
  }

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
      try { fn(); } catch (_) { }
      if (await waitFor(() => !formOpen(), 2000, 250)) return true;
    }
    return !formOpen();
  }
  const CLOSE_KEY = 'kskKy.close.v1';
  let closing = false;
  setInterval(async () => {
    if (closing || jobBusy) return;
    const v = readJ(CLOSE_KEY, null);
    if (!v || v.owner !== tabId) return;
    closing = true;
    try {
      GM_setValue(CLOSE_KEY, '');
      if (Date.now() - v.t > 30000 || !formOpen()) return;
      if (await closeForm()) window.__kskNotify('✅ Đã ký đủ mục của bạn, đã đóng phiếu.', 6000);
      else window.__kskNotify('⚠ Đã ký đủ nhưng không tự đóng được phiếu, bạn đóng bằng tay.', 15000);
    } finally { closing = false; }
  }, 500);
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
  async function runJob(r, auto, from, free) {
    const t = Date.now();
    const res = { ok: false, closed: true, caFail: false, why: '', lines: [] };
    jobBusy = true;
    if (ds.open) ds.render();
    try {
      if (!free && (listOn() || (auto && aGet().list)) && !inList(r)) { res.why = 'ngoài danh sách, không ký'; return res; }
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

  // ======================= KẾT THÚC KHÁM (điền như Kiểu 8, xử trí như Kiểu 5 của KKB) =======================
  const P_KHAM = { id: 'dlgKhamifmView', src: 'NGT02K002_KhamBenhHoiBenh' }, P_KB = { id: 'dlgPhieuKBifmView', src: 'NGT02K005_phieukhambenh' };
  const XT_KEY = 'kskKy.xuTri.v1', REP_KEY = 'kskKy.ktkRep.v1';
  const CN_MD = '55', KTK_LOI = 5;
  const bo = (s) => stripAll(norm(s));
  const oA = (x, k) => (x && x[k] != null ? String(x[k]).replace(/\s+/g, ' ').trim() : '');

  // ---- Đọc dữ liệu qua API của HIS (chỉ đọc)
  const KTK_API = ['KSK.LOAD.DATA', 'NGT02K002.LAYDL1', 'NT.024.DSPHIEUCLS', 'NT.024.2'];
  const maPhien = () => {
    for (const f of [() => W.RestInfo && W.RestInfo.uuid, () => W.ajaxSvc && W.ajaxSvc.uuid, () => W.jsonrpc && W.jsonrpc.AjaxJson && W.jsonrpc.AjaxJson.uuid]) {
      try { const v = f(); if (v) return String(v); } catch (_) { }
    }
    throw new Error('không thấy mã phiên đăng nhập HIS');
  };
  const diaChiAPI = () => { let u = ''; try { u = W.jsonrpc.AjaxJson.serviceURL; } catch (_) { } try { return new URL(u || '/vnpthis/RestService', location.href).href.split('?')[0]; } catch (_) { return location.origin + '/vnpthis/RestService'; } };
  async function goiAPI(ten, url, opt) {
    if (!KTK_API.includes(ten)) throw new Error('lệnh ' + ten + ' không nằm trong danh sách cho phép');
    for (let lan = 1; ; lan++) {
      const ac = new AbortController(), t = setTimeout(() => ac.abort(), 20000);
      try {
        const r = await fetch(url, Object.assign({ credentials: 'same-origin', signal: ac.signal }, opt));
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return JSON.parse(await r.text());
      } catch (e) {
        if (e && e.name === 'AbortError') throw new Error(ten + ': HIS không trả lời (20 giây)');
        if (lan > 1) throw new Error(ten + ': ' + (e && e.message || e));
      } finally { clearTimeout(t); }
      await sleep(300);
    }
  }
  async function goiSP(ten, thamSo) {
    const kq = await goiAPI(ten, diaChiAPI(), { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' }, body: JSON.stringify({ func: 'ajaxCALL_SP_O', params: [ten, thamSo, 0], uuid: maPhien() }) });
    if (!kq || (kq.error_code && String(kq.error_code) !== '0')) throw new Error(ten + ': ' + ((kq && kq.error_msg) || 'HIS báo lỗi'));
    let res = kq.result;
    if (typeof res === 'string') res = res.trim() ? JSON.parse(res) : [];
    return Array.isArray(res) ? res : res ? [res] : [];
  }
  async function goiDS(ten, opts, sidx) {
    const out = [];
    for (let trang = 1; trang <= 20; trang++) {
      const pd = JSON.stringify({ func: 'ajaxExecuteQueryPaging', uuid: maPhien(), params: [ten], options: opts.map((v, i) => ({ name: '[' + i + ']', value: v })) });
      const kq = await goiAPI(ten, diaChiAPI() + '?postData=' + encodeURIComponent(pd) + '&_search=false&nd=' + Date.now() + '&rows=500&page=' + trang + '&sidx=' + encodeURIComponent(sidx) + '&sord=asc');
      if (!kq || !Array.isArray(kq.rows)) throw new Error(ten + ': kết quả không đúng dạng');
      out.push(...kq.rows);
      if (!(Number(kq.total) > trang)) break;
    }
    return out;
  }
  const coGiaTri = (v) => { const t = bo(String(v == null ? '' : v).replace(/<[^>]*>/g, ' ').replace(/&nbsp;/gi, ' ')); return !!t && !/^[-–_.…\s/]*$/.test(t) && !/^(chua co( ket qua)?|chua tra( ket qua)?|cho( ket qua)?|dang (thuc hien|xu ly|cho)|n\/?a)$/.test(t); };
  const ttXong = (s) => { const t = bo(s); return !!t && !/(^|[^a-z])(chua|dang|cho|huy)([^a-z]|$)/.test(t) && /da tra|co ket qua|hoan thanh/.test(t); };
  const layDau = (x, ks) => { for (const k of ks) { const v = oA(x, k); if (v) return v; } return ''; };
  const ymd = (s) => { const m = /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(String(s || '')); return m ? m[3] + m[2].padStart(2, '0') + m[1].padStart(2, '0') : ''; };
  // Ngày đăng ký nằm trong mã BA: BA + năm + tháng + ngày + số (BA2612110000 = 11/12/2026)
  const ngayBA = (s) => { const m = /\bBA(\d{2})(\d{2})(\d{2})\d{3,}/i.exec(String(s || '')); return m && +m[2] >= 1 && +m[2] <= 12 && +m[3] >= 1 && +m[3] <= 31 ? m[3] + '/' + m[2] + '/20' + m[1] : ''; };
  async function docKSK(r) {
    const rows = await goiSP('KSK.LOAD.DATA', JSON.stringify(Object.assign({ HOSOBENHANID: String(r.HOSOBENHANID) }, KSK)));
    const m = {}; rows.forEach((x) => { if (x && x.MA_TIEUDE) m[String(x.MA_TIEUDE).trim()] = oA(x, 'NOIDUNG'); });
    const so = (k, a, b) => { const t = /\d+(?:[.,]\d+)?/.exec(m[k] || ''), v = t ? Number(t[0].replace(',', '.')) : 0; return v >= a && v <= b ? String(v) : ''; };
    const pl = m.KSKT18_PHANLOAISUCKHOE_CHON || '';
    return { kl: /^(-1|0)?$/.test(pl) ? '' : pl, cn: so('KSKT18_CANNANG', 20, 250), ha1: so('KSKT18_HUYETAP1', 50, 280), ha2: so('KSKT18_HUYETAP2', 20, 180) };
  }
  // Đếm kết quả CLS của lượt khám này, mọi ngày. Trả về { tong, co }
  async function docCLS(r) {
    if (!r.BENHNHANID) throw new Error('lưới HIS thiếu mã bệnh nhân');
    const phieu = new Map(), tu = ymd(ngayBA(r.MABA)) || ymd(r.NGAYTIEPNHAN);
    const loais = await Promise.all(['1', '2', '3'].map((l) => goiDS('NT.024.DSPHIEUCLS', [r.KHAMBENHID, r.BENHNHANID, l, -1], 'KHOADIEUTRI asc, ')));
    loais.forEach((rows) => rows.forEach((x) => {
      const id = oA(x, 'MAUBENHPHAMID'), kb = oA(x, 'KHAMBENHID'), ngay = ymd(oA(x, 'NGAYMAUBENHPHAM'));
      if (!id || (kb && kb !== String(r.KHAMBENHID)) || (!kb && tu && ngay && ngay < tu)) return;
      if (/(^|[^a-z])huy([^a-z]|$)/.test(bo(oA(x, 'TRANGTHAI_PHIEU')))) return;
      phieu.set(id, x);
    }));
    let tong = 0, co = 0;
    for (const [id, x] of phieu) {
      const ct = (await goiDS('NT.024.2', [id], 'TENCHIDINH asc, ')).map((d) => ({
        ten: layDau(d, ['TENDICHVU', 'TENXETNGHIEM']), cd: oA(d, 'TENCHIDINH'), kq: layDau(d, ['GIATRI_KETQUA', 'KETQUA', 'KETLUAN', 'KET_LUAN']), tt: oA(d, 'TRANGTHAIKETQUA') })).filter((d) => d.ten);
      const tt = oA(x, 'TRANGTHAI_PHIEU');
      if (!ct.length) { if (oA(x, 'LOAIPHIEUMBP') && /pttt/.test(bo(oA(x, 'LOAIPHIEUMBP'))) && /dang xu ly/.test(bo(tt))) continue; tong++; if (ttXong(tt)) co++; continue; }
      const nhom = new Set(ct.filter((d) => d.cd && bo(d.ten) !== bo(d.cd)).map((d) => bo(d.cd)));
      ct.forEach((d) => {
        if (!d.kq && d.cd && bo(d.ten) === bo(d.cd) && nhom.has(bo(d.cd))) return;   // dòng tên nhóm, không phải xét nghiệm
        tong++;
        const chua = /(^|[^a-z])(chua|dang|cho|huy)([^a-z]|$)/.test(bo(d.tt));
        if (!chua && (coGiaTri(d.kq) || ttXong(d.tt))) co++;
      });
    }
    return { tong, co };
  }
  async function docKham(r, pid) {
    if (!r.PHONGKHAMDANGKYID) return '';
    const b = (await goiSP('NGT02K002.LAYDL1', r.KHAMBENHID + '$' + (r.PHONGID || pid) + '$' + r.PHONGKHAMDANGKYID))[0] || {};
    const co = (re) => Object.keys(b).some((k) => re.test(k) && coGiaTri(b[k]));
    if (co(/LY_?DO_?(VAO|KHAM)|QUA_?TRINH_?BENH|CHAN_?DOAN_?BAN_?DAU/i)) return 'Đã có Khám, Hỏi bệnh';
    return co(/^(MACHANDOANRAVIEN|CHANDOANRAVIEN)$/i) ? 'Đã có chẩn đoán' : '';
  }
  // '' = HIS không ghi rõ
  function ttKham(r) {
    const v = bo(r.TENTRANGTHAIKB);
    if (/cho kham/.test(v)) return 'cho';
    if (/dang kham/.test(v)) return 'dang';
    if (/ket thuc|da kham|hoan thanh|xu tri|cap toa|chuyen|nhap vien|tron vien|tu vong|hen|khac/.test(v)) return 'xong';
    return '';
  }
  // Xếp nhóm theo thứ tự ưu tiên: 1 Kết luận KSK → 2 đủ kết quả CLS → 3 có Khám, Hỏi bệnh → 4 chưa có dữ liệu / thiếu CLS
  async function xepNhom(x) {
    const o = { g: 4, ly: '', cn: '', ha1: '', ha2: '' };
    try {
      const k = await docKSK(x.r);
      Object.assign(o, { cn: k.cn, ha1: k.ha1, ha2: k.ha2 });
      if (k.kl) { o.g = 1; o.ly = 'Kết luận: ' + (/^[1-5]$/.test(k.kl) ? 'Loại ' + ['', 'I', 'II', 'III', 'IV', 'V'][+k.kl] : k.kl); return o; }
      const c = await docCLS(x.r);
      if (c.tong && c.co >= c.tong) { o.g = 2; o.ly = 'CLS đủ ' + c.co + '/' + c.tong; return o; }
      if (c.tong) { o.ly = 'CLS thiếu ' + (c.tong - c.co) + '/' + c.tong; return o; }
      const t = await docKham(x.r, x.pid);
      if (t) { o.g = 3; o.ly = t; return o; }
      o.ly = 'Chưa có gì';
    } catch (e) { o.g = 0; o.ly = e.message; }
    return o;
  }

  // ---- Thao tác trên phiếu HIS
  const moiDoc = (root = document, acc = []) => { acc.push(root); root.querySelectorAll('iframe, frame').forEach((f) => { try { if (f.contentDocument) moiDoc(f.contentDocument, acc); } catch (_) { } }); return acc; };
  const hien = (el) => { try { return !!el && el.isConnected && el.getClientRects().length > 0 && el.ownerDocument.defaultView.getComputedStyle(el).visibility !== 'hidden'; } catch (_) { return false; } };
  const timPhieu = (p) => moiDoc().flatMap((d) => [...d.querySelectorAll('iframe')].filter((f) => f.id === p.id || (f.getAttribute('src') || '').includes(p.src)));
  const phieuMo = (p) => timPhieu(p).filter(hien).pop() || null;
  const khamMo = () => !!(phieuMo(P_KHAM) || phieuMo(P_KB));
  const bam = (el) => { try { el.scrollIntoView({ block: 'nearest' }); } catch (_) { } const w = el.ownerDocument.defaultView; ['mousedown', 'mouseup', 'click'].forEach((t) => el.dispatchEvent(new w.MouseEvent(t, { bubbles: true, cancelable: true }))); };
  const ghiO = (el, v) => {
    const w = el.ownerDocument.defaultView, P = el.tagName === 'TEXTAREA' ? w.HTMLTextAreaElement : el.tagName === 'SELECT' ? w.HTMLSelectElement : w.HTMLInputElement;
    Object.getOwnPropertyDescriptor(P.prototype, 'value').set.call(el, v);
    ['input', 'change', 'blur'].forEach((t) => el.dispatchEvent(new w.Event(t, { bubbles: true })));
  };
  function hopThoai() {
    for (const d of moiDoc()) {
      const b = d.getElementById('alertify'), ok = d.getElementById('alertify-ok');
      if (!b || !ok || b.classList.contains('alertify-hidden') || !hien(ok)) continue;
      const m = b.querySelector('.alertify-message'), huy = d.getElementById('alertify-cancel');
      return { ok, huy: hien(huy) ? huy : null, text: (m ? m.textContent : '').replace(/\s+/g, ' ').trim() || '(không đọc được chữ)' };
    }
    return null;
  }
  const bamHop = async (h, nut) => { bam(nut); await waitFor(() => { const x = hopThoai(); return !x || x.text !== h.text; }, 2000, 100); await sleep(150); };
  const HOP_TU_CHOI = /\b(xoa|huy)\b|bi trung|trung lap|da ton tai|chua thanh toan|chua dong tien|con no|vuot qua/;
  const HOP_XONG = (t) => /thanh cong|da luu|da cap nhat/.test(t) && !/khong thanh cong|that bai|khong the/.test(t);
  // Trả lời câu hỏi của HIS; câu bất thường thì chọn Không và báo lỗi người này
  async function traLoi(h) {
    if (h.huy && HOP_TU_CHOI.test(bo(h.text))) { await bamHop(h, h.huy); throw new Error('HIS hỏi "' + h.text + '" → đã chọn Không'); }
    await bamHop(h, h.ok);
  }
  async function cho(fn, ms, nhan) {
    const t0 = Date.now(); let bao = '', luc = 0;
    while (Date.now() - t0 < ms) {
      const v = fn(); if (v) return v;
      const h = hopThoai();
      if (h) { const hoi = !!h.huy; await traLoi(h); if (!hoi && !HOP_XONG(bo(h.text))) { bao = h.text; luc = Date.now(); } continue; }
      if (bao && Date.now() - luc > 10000) break;
      await sleep(120);
    }
    throw new Error(bao ? 'HIS báo: "' + bao + '"' : 'quá ' + Math.round(ms / 1000) + ' giây chưa thấy ' + nhan);
  }
  const docPhieu = (p, cu, t0, san) => { const f = phieuMo(p), d = f && f.contentDocument; return d && d.readyState === 'complete' && d.body && (!cu.includes(d) || Date.now() - t0 > 8000) && san(d) ? d : null; };
  const docCu = (p) => timPhieu(p).map((f) => f.contentDocument).filter(Boolean);

  async function bamThe(sel) {
    const t = moiDoc().map((d) => d.querySelector(sel)).filter(Boolean).sort((a, b) => hien(b) - hien(a))[0];
    if (!t) return false;
    const tai = () => { const l = document.getElementById('load_' + GRID.slice(1)); return hien(l); };
    const dau = document.querySelector(GRID + ' tr.jqgrow'), t0 = Date.now(); let thay = false;
    bam(t.matches('a') ? t : (t.querySelector('a') || t));
    while (Date.now() - t0 < 15000) { await sleep(80); if (tai() || (dau && !dau.isConnected)) thay = true; if (thay ? !tai() : Date.now() - t0 > 2000) break; }
    await sleep(200);
    return true;
  }
  async function timDong(r, ms) {
    const tim = () => findGridId(r.KHAMBENHID);
    let id = await waitFor(tim, 1500, 200);
    if (!id) {
      const a = document.getElementById('gs_TENBENHNHAN'), b = document.getElementById('gs_NAMSINH');
      if (a) setIn(a, String(r.TENBENHNHAN || '').trim());
      if (b) setIn(b, yearOf(r.NAMSINH));
      gridToolbar();
      id = await waitFor(tim, ms || 6000, 300);
    }
    return id || '';
  }
  async function vaoKham(r) {
    await bamThe('#tabChoKham');
    const id = await timDong(r), tr = id && document.getElementById(id);
    if (tr) {
      const td = tr.querySelector('td[aria-describedby$="_TENBENHNHAN"]') || tr.cells[tr.cells.length - 1];
      bam(td); await sleep(300);
      td.dispatchEvent(new (td.ownerDocument.defaultView.MouseEvent)('dblclick', { bubbles: true, cancelable: true, detail: 2 }));
      for (const t0 = Date.now(); Date.now() - t0 < 1500;) { const h = hopThoai(); if (h) { const hoi = !!h.huy; await traLoi(h); if (!hoi && !HOP_XONG(bo(h.text))) throw new Error('vào khám, HIS báo: "' + h.text + '"'); } await sleep(100); }
    }
    for (let lan = 0; lan < 3; lan++) { await bamThe('#tabDSKham'); if (await timDong(r, 4000)) return; await sleep(1000); }
    throw new Error('đã nháy đúp nhưng HIS chưa chuyển sang Đang khám');
  }
  async function nhapICD(d, ma) {
    const el = d.querySelector('#txtMACHANDOANRAVIEN'), ten = d.querySelector('#txtCHANDOANRAVIEN'), hid = d.querySelector('#hidICD_RAVIEN'), w = d.defaultView;
    const xong = () => (bo(el.value) === bo(ma) || (hid && bo(hid.value) === bo(ma))) && (!ten || !!ten.value.trim());
    const phim = (k, c) => ['keydown', 'keypress', 'keyup'].forEach((t) => el.dispatchEvent(new w.KeyboardEvent(t, { key: k, code: k, keyCode: c, which: c, bubbles: true, cancelable: true })));
    const re = new RegExp('^\\s*' + ma.replace(/\./g, '\\.') + '(?![.\\d])', 'i');
    const goiY = () => { for (const s of ['li', 'tr', 'a, td, div']) for (const n of d.querySelectorAll(s)) { if (n.contains(el) || !hien(n)) continue; const t = (n.textContent || '').trim(); if (t && t.length < 300 && re.test(t)) return n; } return null; };
    for (const cach of [() => phim('Enter', 13), async () => { phim('ArrowDown', 40); await sleep(250); phim('Enter', 13); }, (g) => { bam(g); const a = g.querySelector('a, td'); if (a) bam(a); }]) {
      el.focus(); ghiO(el, ''); await sleep(200);
      Object.getOwnPropertyDescriptor(w.HTMLInputElement.prototype, 'value').set.call(el, ma);
      el.dispatchEvent(new w.Event('input', { bubbles: true })); phim(ma.slice(-1), ma.charCodeAt(ma.length - 1));
      const g = await waitFor(goiY, 10000, 150);
      if (!g) break;
      await cach(g);
      if (await waitFor(xong, 3000, 100)) return;
    }
    ghiO(el, '');
    throw new Error('không nhập được mã bệnh ' + ma);
  }
  const chonDuoc = (s) => [...s.options].filter((o) => !o.disabled && !/^(-1)?$/.test(o.value.trim()) && !/^-*\s*(chọn|tất cả)/i.test(o.textContent.trim()) && o.textContent.trim());
  const xtTen = (t) => bo(t).replace(/^\d+\s*[-.:]\s*/, '');
  const XT_BO = /nhap vien|chuyen|tu vong|tron vien|dieu tri/;
  function dsXuTri() {
    let ds = readJ(XT_KEY, null);
    if (!Array.isArray(ds) || !ds.length) { const s = document.getElementById('cboXUTRIID'); ds = s ? chonDuoc(s).map((o) => o.textContent.trim()) : []; }
    ds = ds.filter((t) => !XT_BO.test(bo(t)));
    return ds.some((t) => xtTen(t) === 'khac') ? ds : ['9-Khác', ...ds];
  }
  async function dongPhieu() {
    for (let k = 0; k < 8; k++) {
      const h = hopThoai(); if (h) { const xoa = h.huy && /\bxoa\b/.test(bo(h.text)); await bamHop(h, xoa ? h.huy : h.ok); if (xoa) return false; continue; }
      const f = phieuMo(P_KB) || phieuMo(P_KHAM); if (!f) return true;
      const hop = f.closest('.jBox-wrapper, [id^="jBoxID"], .ui-dialog, .modal');
      let x = null;
      if (f === phieuMo(P_KB) && k < 2) { try { x = f.contentDocument.querySelector('#btnDong'); } catch (_) { } }
      if (!hien(x)) x = hop && [...hop.querySelectorAll('.jBox-closeButton, .ui-dialog-titlebar-close, [data-dismiss="modal"], .close')].find(hien);
      if (!x) return false;
      bam(x);
      await waitFor(() => !hien(f) || hopThoai(), 2500, 120);
      await sleep(200);
    }
    return !khamMo();
  }

  async function runKtk(it, from) {
    const r = it.r, res = { ok: false, closed: true, why: '', cn55: false };
    const buoc = (t) => { autoMsg('🏁 ' + r.TENBENHNHAN + ': ' + t, '#0d47a1'); ds.prog(r.TENBENHNHAN + ' – ' + t); };
    jobBusy = true;
    try {
      if (formOpen() || khamMo()) { if (formOpen() || !(await dongPhieu())) throw new Error('đang có phiếu khác mở, không tự đóng được'); }
      buoc('tìm trên lưới…');
      await bamThe('#tabDSTatCa');
      if (!(await ensureOnGrid(r, from))) throw new Error('không thấy trên lưới HIS');
      if (it.tt === 'cho') { buoc('vào khám…'); await vaoKham(r); }
      const id = findGridId(r.KHAMBENHID); if (!id) throw new Error('lưới HIS vừa đổi, không thấy người này');
      W.jQuery(GRID).jqGrid('setSelection', id, true);
      const dung = () => { const e = document.getElementById('hidHOSOBENHANID'), t = document.getElementById('lblMSG_TENBENHNHAN'), ten = t && (t.value || t.textContent || '').trim(); return (!e || String(e.value) === String(r.HOSOBENHANID)) && (!ten || nameKey(ten) === nameKey(r.TENBENHNHAN)); };
      if (!(await waitFor(dung, 8000, 200))) throw new Error('HIS chưa chuyển đúng sang người này');
      await sleep(500);

      buoc('mở phiếu Khám…');
      const nut = document.getElementById('toolbarIdbtnExam');
      if (!nut) throw new Error('không thấy nút Khám bệnh của HIS');
      if (nut.disabled || nut.classList.contains('disabled')) throw new Error('nút Khám bệnh của HIS đang mờ');
      let cu = docCu(P_KHAM), t0 = Date.now();
      bam(nut);
      const val = (d, s) => { const e = d.querySelector(s); return e ? String(e.value || '').trim() : ''; };
      const d = await cho(() => docPhieu(P_KHAM, cu, t0, (x) => x.querySelector('#btnXutri') && val(x, '#txtMABENHNHAN')), 25000, 'phiếu Khám');
      const maP = val(d, '#txtMABENHNHAN'), maL = String(r.MABENHNHAN || '').trim(), tenP = val(d, '#txtTENBENHNHAN') || val(d, '#txtHOTEN');
      if ((/^BN\d+$/i.test(maP) && /^BN\d+$/i.test(maL) && maP.toUpperCase() !== maL.toUpperCase()) || (tenP && nameKey(tenP) !== nameKey(r.TENBENHNHAN))) throw new Error('phiếu Khám mở ra là của người khác');
      await sleep(600);

      buoc('điền chỗ còn trống…');
      const dien = async (s, v) => { const e = d.querySelector(s); if (!e || !v || e.disabled || e.readOnly || String(e.value || '').trim()) return false; ghiO(e, v); await sleep(60); if (e.value !== v) ghiO(e, v); return true; };
      await dien('#txtCHANDOANBANDAU', 'Khám sức khỏe');
      if (it.ha1 && it.ha2 && !val(d, '#txtKHAMBENH_HUYETAP_HIGH') && !val(d, '#txtKHAMBENH_HUYETAP_LOW')) { await dien('#txtKHAMBENH_HUYETAP_HIGH', it.ha1); await dien('#txtKHAMBENH_HUYETAP_LOW', it.ha2); }
      const cnO = d.querySelector('#txtKHAMBENH_CANNANG');
      if (cnO && /^0([.,]0+)?$/.test(cnO.value.trim())) ghiO(cnO, '');
      if (await dien('#txtKHAMBENH_CANNANG', it.cn || CN_MD)) res.cn55 = !it.cn;
      if (d.querySelector('#txtMACHANDOANRAVIEN') && !val(d, '#txtMACHANDOANRAVIEN')) await nhapICD(d, 'Z00.0');
      const hoi = d.querySelector('#liHoiBenh > a'); if (hoi) { bam(hoi); await sleep(400); }
      await dien('#txtLYDOVAOVIEN', 'Khám sức khỏe');
      await dien('#txtQUATRINHBENHLY', 'Khám sức khỏe');
      await sleep(300);

      buoc('mở Xử trí…');
      cu = docCu(P_KB); t0 = Date.now();
      bam(d.querySelector('#btnXutri'));
      const k = await cho(() => docPhieu(P_KB, cu, t0, (x) => { const s = x.querySelector('#cboXUTRIKHAMBENHID'); return s && chonDuoc(s).length; }), 25000, 'phiếu Xử trí');
      await sleep(600);
      const xt = k.querySelector('#cboXUTRIKHAMBENHID'), ds0 = chonDuoc(xt);
      writeJ(XT_KEY, ds0.map((o) => o.textContent.trim()));
      const muon = it.xt || '9-Khác', o = ds0.find((x) => xtTen(x.textContent) === xtTen(muon));
      if (!o) throw new Error('ô Xử trí không có lựa chọn "' + muon + '"');
      const pp = k.querySelector('#txtKHAMBENH_PPDIEUTRI');
      if (pp && !pp.value.trim()) ghiO(pp, o.textContent.trim().replace(/^\d+\s*[-.:]\s*/, ''));
      ghiO(xt, o.value); await sleep(300);
      if (xt.value !== o.value) { ghiO(xt, o.value); await sleep(200); }
      for (const s of ['#cboLANHDAOKHOAID', '#cboLANHDAOVIENID']) {
        const e = k.querySelector(s); if (!e) continue;
        const ds1 = await waitFor(() => { const a = chonDuoc(e); return a.length ? a : null; }, 6000, 200);
        if (ds1 && e.value !== ds1[0].value) { ghiO(e, ds1[0].value); await sleep(150); }
      }
      if (xt.value !== o.value) throw new Error('HIS đổi lại ô Xử trí, chưa Lưu');

      buoc('Lưu xử trí…');
      const luu = k.querySelector('#btnLuu'); if (!luu || luu.disabled) throw new Error('nút Lưu của phiếu Xử trí đang mờ');
      bam(luu);
      for (t0 = Date.now(); !res.ok;) {
        const h = hopThoai();
        if (h && HOP_XONG(bo(h.text))) { await bamHop(h, h.ok); res.ok = true; }
        else if (h && h.huy) await traLoi(h);
        else if (h) { await bamHop(h, h.ok); throw new Error('HIS báo: "' + h.text + '"'); }
        else if (!phieuMo(P_KB)) res.ok = true;
        else if (Date.now() - t0 > 25000) throw new Error('25 giây chưa thấy HIS báo đã lưu');
        else await sleep(120);
      }
    } catch (e) { res.ok = false; res.why = e.message; }
    try { res.closed = await dongPhieu(); } catch (_) { res.closed = false; }
    jobBusy = false;
    const lg = readJ(LOG_KEY, []) || [];
    lg.unshift({ t: Date.now(), ten: r.TENBENHNHAN || '', ma: r.MABENHNHAN || '', kq: '🏁 ' + (res.ok ? '✅ Đã kết thúc khám' + (res.cn55 ? ' (cân nặng 55 mặc định)' : '') : '✖ ' + res.why), ct: '' });
    writeJ(LOG_KEY, lg.slice(0, 200)); renderLog();
    return res;
  }

  const ds = (() => {
    const pos = readJ(DS_KEY, {}) || {};
    const st = { tab: 'ngay', missing: !!pos.missing, q: '', qg: '', room: '', from: '', to: '', x: pos.x == null ? null : pos.x, y: pos.y == null ? null : pos.y };
    const save = () => GM_setValue(DS_KEY, JSON.stringify({ missing: st.missing, x: st.x, y: st.y }));
    let rows = [];
    let tickU = {}, tickG = {};
    let resMap = {};
    let token = 0, updAt = 0, loading = false;
    let day = '';
    const grp = { id: '', rows: [], upd: 0, moi: [], tk: 0, ban: false };
    const kt = { src: 'his', text: '', tu: '', den: '', items: null, tick: {}, xt: '9-Khác', bo: 0, note: '', ban: false, rep: readJ(REP_KEY, null) };
    const SNAP_KEY = 'kskKy.dsSnap.v3';
    const FIELDS = ['HOSOBENHANID', 'TIEPNHANID', 'KHAMBENHID', 'BENHNHANID', 'PHONGID', 'PHONGKHAMDANGKYID', 'TENBENHNHAN', 'MABENHNHAN', 'NAMSINH', 'SOTHUTU', 'TENTRANGTHAIKB', 'NGAYTIEPNHAN'];
    const slim = (r) => { const o = {}; FIELDS.forEach((k) => { o[k] = r[k] == null ? '' : r[k]; }); o.MABA = Object.values(r).map(String).find((v) => /^BA\d{10,}$/i.test(v.trim())) || ''; return o; };
    const hsOf = (x) => String(x.r.HOSOBENHANID);
    const hhmm = (t) => { const d = new Date(t); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
    const ddmmyyyy = (d) => String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear();
    const parseD = (s) => { const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(String(s || '').trim()); if (!m) return null; const d = new Date(+m[3], +m[2] - 1, +m[1]); return d.getDate() === +m[1] && d.getMonth() === +m[2] - 1 ? d : null; };
    const dayAgo = (n) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - n); return ddmmyyyy(d); };
    const khoang = (a, b) => (a === b ? a : a + ' → ' + b);
    const allOpt = (id) => { const s = document.getElementById(id); const o = s && [...s.options].find((x) => /tất cả/i.test(x.text)); return o ? o.value : '0'; };
    const phong = (id) => PHONG.find((p) => p.id === id) || PHONG[0];
    const btnCss = 'cursor:pointer;font-size:12px;padding:3px 8px;border:1px solid #999;border-radius:6px;background:#f5f5f5;color:#222';
    const priCss = btnCss + ';background:#534AB7;border-color:#534AB7;color:#fff;font-weight:bold';
    const inCss = 'font-size:12px;padding:2px 4px';
    const hang = 'padding:6px 10px;display:flex;flex-wrap:wrap;gap:6px;align-items:center;border-bottom:1px solid #ddd';
    const box = document.createElement('div');
    box.id = 'kskKyDs';
    box.style.cssText = 'position:fixed;z-index:2147482100;background:#fff;border:2px solid #0F6E56;border-radius:12px;font:12px Arial,sans-serif;color:#222;box-shadow:0 4px 14px rgba(0,0,0,.35);display:none;flex-direction:column;width:min(840px,96vw);height:72vh;min-width:420px;min-height:260px;resize:both;overflow:hidden;' +
      (st.x != null ? 'left:' + st.x + 'px;top:' + st.y + 'px' : 'left:12px;top:60px');
    box.innerHTML =
      '<div data-h style="background:#0F6E56;color:#fff;padding:7px 10px;cursor:move;display:flex;align-items:center;gap:8px;user-select:none">' +
        '<b style="flex:1;font-size:13px">🩺 KSK trên 18 tuổi · Bảng làm việc <span data-upd style="font-weight:400"></span></b>' +
        '<button data-x type="button" style="cursor:pointer;border:0;background:none;color:#fff;font-size:15px" title="Đóng">✖</button></div>' +
      '<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;padding:8px 10px 6px">' +
        [['ngay', '📅 Theo ngày'], ['nhom', '📁 Nhóm đã lưu'], ['ktk', '🏁 Kết thúc khám']].map(([k, t]) => '<button type="button" data-tab="' + k + '" style="' + btnCss + ';padding:6px">' + t + '</button>').join('') + '</div>' +
      '<div data-c="ngay">' +
        '<div style="' + hang + '">' +
          'Từ <input data-from style="' + inCss + ';width:82px" placeholder="dd/mm/yyyy"> Đến <input data-to style="' + inCss + ';width:82px" placeholder="dd/mm/yyyy">' +
          '<button data-d="0" type="button" style="' + btnCss + '">Hôm nay</button><button data-d="1" type="button" style="' + btnCss + '">Hôm qua</button><button data-d="7" type="button" style="' + btnCss + '">7 ngày</button>' +
          '<button data-re type="button" style="' + btnCss + ';font-weight:bold" title="Đọc lại toàn bộ từ HIS">↻ Tải lại</button>' +
          '<button data-luu type="button" style="' + btnCss + ';background:#eaf3de;border-color:#3B6D11">💾 Lưu nhóm</button>' +
          '<button data-loc type="button" style="' + btnCss + '">📥 Lọc theo danh sách dán</button>' +
          '<select data-room style="' + inCss + '"><option value="">Cả 2 phòng</option>' + PHONG.map((p) => '<option value="' + p.id + '">' + esc(p.ten) + '</option>').join('') + '</select>' +
          '<label style="cursor:pointer;margin:0;font-weight:400"><input data-miss type="checkbox"> Chỉ người thiếu ký</label></div>' +
        '<div data-luubox style="display:none;' + hang.replace('display:flex;', '') + ';background:#eaf3de"></div>' +
        '<div data-locbox style="display:none;padding:6px 10px;border-bottom:1px solid #ddd;background:#fffbe6">' +
          '<textarea data-dan rows="5" style="width:100%;box-sizing:border-box;font:12px Arial,sans-serif" placeholder="Copy các dòng trên lưới HIS rồi dán vào đây (hoặc mỗi dòng: họ tên, năm sinh)"></textarea>' +
          '<div data-laninfo style="margin:4px 0"></div>' +
          '<button data-loc1 type="button" style="' + priCss + '">Áp dụng lọc</button> <button data-loc0 type="button" style="' + btnCss + '">Bỏ lọc</button> <span style="color:#555">Chỉ đối chiếu họ tên + năm sinh</span></div></div>' +
      '<div data-c="nhom" style="' + hang + '">Nhóm <select data-gs style="' + inCss + ';flex:1;min-width:200px"></select>' +
        '<button data-gcn type="button" style="' + btnCss + '">↻ Cập nhật</button><button data-gdt type="button" style="' + btnCss + '">✏ Đổi tên</button><button data-gxn type="button" style="' + btnCss + ';color:#A32D2D">🗑 Xóa</button></div>' +
      '<div data-c="ktk"><div style="' + hang + '">Lấy từ <select data-ksrc style="' + inCss + ';flex:1;min-width:200px"></select><button data-kt type="button" style="' + priCss + '">🔎 Kiểm tra dữ liệu</button></div>' +
        '<div data-kdan style="display:none;padding:6px 10px;border-bottom:1px solid #ddd;background:#fffbe6"><textarea data-ktext rows="4" style="width:100%;box-sizing:border-box;font:12px Arial,sans-serif" placeholder="Copy các dòng trên lưới HIS rồi dán vào đây"></textarea>' +
          '<div>Ngày đăng ký khám: từ <input data-ktu style="' + inCss + ';width:82px" placeholder="dd/mm/yyyy"> đến <input data-kden style="' + inCss + ';width:82px" placeholder="dd/mm/yyyy"> <span data-kinfo></span></div></div></div>' +
      '<div data-tim style="padding:6px 10px;border-bottom:1px solid #ddd"><input data-q style="' + inCss + ';width:100%;box-sizing:border-box"></div>' +
      '<div style="padding:6px 10px;border-bottom:1px solid #ddd;display:flex;flex-wrap:wrap;gap:8px;align-items:center"><button data-sign type="button" style="' + priCss + ';padding:5px 12px"></button>' +
        '<button data-krun type="button" style="' + priCss + ';padding:5px 12px;background:#854F0B;border-color:#854F0B"></button>' +
        '<button data-sang type="button" style="' + btnCss + '">🏁 Kết thúc khám danh sách này</button>' +
        '<button data-stop type="button" style="' + btnCss + ';color:#A32D2D" title="Dừng, quay về phòng ban đầu">⏹ Dừng</button><span data-prog style="color:#0d47a1;font-weight:bold"></span></div>' +
      '<div data-sum style="padding:4px 10px;background:#f1f8e9;border-bottom:1px solid #ddd"></div>' +
      '<div data-body style="flex:1;overflow:auto"></div>' +
      '<div data-msg style="padding:5px 10px;border-top:1px solid #ddd;color:#555;min-height:16px"></div>';
    document.body.appendChild(box);
    const $ = (s) => box.querySelector(s);
    draggable(box, $('[data-h]'), DS_KEY + '.tmp');
    new MutationObserver(() => { if (box.style.display === 'none' || !box.style.left) return; const r = box.getBoundingClientRect(); const x = Math.round(r.left), y = Math.round(r.top); if (x !== st.x || y !== st.y) { st.x = x; st.y = y; save(); } }).observe(box, { attributes: true, attributeFilter: ['style'] });
    ['keydown', 'keypress', 'keyup'].forEach((t) => box.addEventListener(t, (e) => e.stopPropagation()));   // không để phím gõ trong bảng thành phím tắt của HIS
    const on = (s, t, f) => $(s).addEventListener(t, f);
    const msg = (t, col) => { const m = $('[data-msg]'); m.textContent = t || ''; m.style.color = col || '#555'; };
    const prog = (t) => { $('[data-prog]').textContent = t || ''; };
    const locked = () => jobBusy || autoRunning || !!gomGet();
    const hienTai = () => (st.tab === 'nhom' ? grp.rows : rows);
    const setRange = () => {
      if (!day) day = dayAgo(0);
      const f = $('[data-from]'), t = $('[data-to]'), l = !f.value && listOn() ? readJ(LIST_KEY, null) : null;
      if (l && l.tu) { f.value = l.tu; t.value = l.den || l.tu; }
      if (!f.value) f.value = dayAgo(0);
      if (!t.value) t.value = dayAgo(0);
    };

    // ---------------- Đọc danh sách từ HIS
    async function fetchRoom(p, tu, den) {
      const par = [tu, den, p.id, allOpt('cboTRANGTHAI'), '', '0', allOpt('cboXUTRIID'), allOpt('cboTRANGTHAIKSK')]
        .map((v, i) => ({ name: '[' + i + ']', value: v }));
      const q = encodeURIComponent(JSON.stringify({ func: 'ajaxExecuteQueryPaging', uuid: W.jsonrpc.AjaxJson.uuid, params: ['NGT02K001.DANHSACH'], options: par }));
      const res = await fetch(W.RestInfo.base_url + '?postData=' + q + '&_search=false&rows=' + DS_MAX + '&page=1&sidx=&sord=asc', { credentials: 'same-origin' });
      const d = JSON.parse(await res.text());
      if (!Array.isArray(d.rows)) throw new Error('HIS không trả danh sách ' + p.ten);
      return { list: d.rows.filter((r) => r.HOSOBENHANID), total: Number(d.records) || 0, n: d.rows.length };
    }
    async function doc2Phong(tu, den) {
      const out = [], warn = [];
      for (const p of PHONG) {
        const { list, total, n } = await fetchRoom(p, tu, den);
        if (total > n) warn.push(p.ten + ': chỉ đọc ' + n + '/' + total + ' người (thu hẹp khoảng ngày)');
        list.forEach((r) => out.push({ p, r: slim(r) }));
      }
      return { out, warn };
    }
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
        const old = new Map(rows.map((x) => [hsOf(x), x]));
        const { out, warn } = await doc2Phong(st.from, st.to);
        if (my !== token) return false;
        rows = out.map((x) => { const o = old.get(hsOf(x)); return Object.assign(x, { c: o ? o.c : null, m: o ? o.m : null }); });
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

    // ---------------- Nhóm đã lưu (lưu trên máy này)
    const groups = () => readJ(NHOM_KEY, []) || [];
    const saveGroups = (a) => writeJ(NHOM_KEY, a);
    const nhomOf = (id) => groups().find((g) => g.id === id);
    const nhomTen = (g) => g.ten + ' · ' + khoang(g.tu, g.den) + ' · ' + g.ds.length + ' người';
    function moLuuBox() {
      const b = $('[data-luubox]'); if (b.style.display !== 'none') { b.style.display = 'none'; return; }
      const xs = locNgay();
      b.style.display = 'block';
      b.innerHTML = 'Lưu <b>' + xs.length + '</b> người đang hiện (' + esc(khoang(st.from, st.to)) + ') thành nhóm: <input data-ten style="' + inCss + ';width:220px" placeholder="Ví dụ: Xã Tiên Lục buổi sáng"> <button data-luu1 type="button" style="' + priCss + '">Lưu</button>';
      const inp = $('[data-ten]');
      const lam = () => {
        const ten = inp.value.replace(/\s+/g, ' ').trim(), ds0 = locNgay();
        if (!ten) { msg('⚠ Bạn nhập tên nhóm trước.', '#e65100'); inp.focus(); return; }
        if (!ds0.length) { msg('⚠ Bảng đang trống, chưa có ai để lưu.', '#e65100'); return; }
        const g = { id: Date.now().toString(36), ten, tu: st.from, den: st.to, t: Date.now(), ds: ds0.map((x) => ({ pid: x.p.id, r: x.r })) };
        saveGroups([g, ...groups()]);
        b.style.display = 'none';
        doiTab('nhom', g.id);
        msg('💾 Đã lưu nhóm "' + ten + '" (' + g.ds.length + ' người). Nhóm vẫn còn khi tải lại HIS.', '#1b5e20');
      };
      on('[data-luu1]', 'click', lam);
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') lam(); });
      inp.focus();
    }
    async function loadNhom() {
      const g = nhomOf(grp.id), my = ++grp.tk;
      if (!g) { grp.rows = []; grp.moi = []; render(); return; }
      const cu = new Map(grp.rows.map((x) => [hsOf(x), x]));
      grp.rows = g.ds.map((x) => { const o = cu.get(String(x.r.HOSOBENHANID)); return { p: phong(x.pid), r: x.r, c: o ? o.c : null, m: o ? o.m : null }; });
      grp.moi = []; grp.ban = true;
      msg('Đang đọc nhóm "' + g.ten + '"…'); render();
      let warn = '';
      try {
        const { out } = await doc2Phong(g.tu, g.den);
        if (my !== grp.tk) return;
        const moi = new Map(out.map((x) => [hsOf(x), x])), co = new Set(grp.rows.map(hsOf));
        grp.rows.forEach((x) => { const n = moi.get(hsOf(x)); if (n) { x.r = n.r; x.p = n.p; } });
        grp.moi = out.filter((x) => !co.has(hsOf(x)));
        const a = groups(), i = a.findIndex((z) => z.id === g.id);
        if (i >= 0) { a[i].ds = grp.rows.map((x) => ({ pid: x.p.id, r: x.r })); saveGroups(a); }
      } catch (e) { warn = 'Chưa đọc được danh sách mới từ HIS (' + e.message + '), dùng danh sách đã lưu.'; }
      for (let i = 0; i < grp.rows.length; i++) {
        const x = grp.rows[i];
        x.c = getInfo(x.r.HOSOBENHANID, x.r.TIEPNHANID, true); x.m = classify(x.c, null);
        if (i % 8 === 7) { msg('Đang đọc trạng thái ký… ' + (i + 1) + '/' + grp.rows.length); render(); await sleep(0); if (my !== grp.tk) return; }
      }
      grp.ban = false; grp.upd = Date.now();
      msg(warn || (grp.moi.length ? 'Có ' + grp.moi.length + ' người cùng ngày chưa có trong nhóm. Bấm ↻ Cập nhật nếu muốn thêm.' : 'Bấm ✍ để ký từng người, hoặc tick rồi ký một lượt.'), warn ? '#e65100' : '#555');
      render();
    }
    async function capNhatNhom() {
      if (locked() || grp.ban || !grp.id) return;
      await loadNhom();
      if (!grp.moi.length) { if (nhomOf(grp.id)) msg('Nhóm đã đủ người, không có ai đăng ký thêm.', '#1b5e20'); return; }
      const ten = grp.moi.slice(0, 8).map((x) => x.r.TENBENHNHAN + ' ' + yearOf(x.r.NAMSINH)).join('\n');
      if (!confirm('Thêm ' + grp.moi.length + ' người cùng ngày vào nhóm?\n\n' + ten + (grp.moi.length > 8 ? '\n…' : ''))) return;
      const a = groups(), g = a.find((z) => z.id === grp.id); if (!g) return;
      g.ds.push(...grp.moi.map((x) => ({ pid: x.p.id, r: x.r }))); saveGroups(a);
      loadNhom();
    }

    // ---------------- Lọc và tick
    const ctx = () => (st.tab === 'nhom' ? { useList: false, mine: mySections(), all: [], tick: tickG } : { useList: listOn(), mine: mySections(), all: rows.map((x) => x.r), tick: tickU });
    const canSign = (x, k) => !!(x.m && x.c && (x.m.kind === 'thieu' || x.m.kind === 'chua') && myMissing(x.c, k.mine).length && (!k.useList || inList(x.r)));
    const dupWhy = (x, k) => (k.useList && inList(x.r) ? listWhy(x.r, k.all) : '');
    const ticked = (x, k) => { if (!canSign(x, k)) return false; const u = k.tick[hsOf(x)]; return u != null ? u : k.useList && !dupWhy(x, k); };
    const notFound = () => getList().filter((it) => !rows.some((x) => hit(it, x.r)));
    const khopTim = (x, q) => { const k = plainKey(q); return !k || plainKey([x.r.SOTHUTU, x.r.TENBENHNHAN, yearOf(x.r.NAMSINH), x.r.MABENHNHAN].join(' ')).includes(k); };
    const locNgay = () => rows.filter((x) => (!listOn() || inList(x.r)) && (!st.room || x.p.id === st.room) && (!st.missing || (x.m && !x.m.full)) && khopTim(x, st.q));

    // ---------------- Vẽ
    const th = 'position:sticky;top:0;background:#e8f5e9;padding:3px 5px;border-bottom:1px solid #bbb;text-align:left;white-space:nowrap;z-index:1';
    const td = 'padding:3px 5px;border-bottom:1px solid #eee;white-space:nowrap';
    const nhan = (t, bg, col, title) => '<span title="' + esc(title || '') + '" style="padding:1px 6px;border-radius:5px;font-weight:bold;font-size:11px;background:' + bg + ';color:' + col + '">' + esc(t) + '</span>';
    function render() {
      box.querySelectorAll('[data-tab]').forEach((b) => { const s = b.dataset.tab === st.tab; b.style.background = s ? '#0F6E56' : '#f5f5f5'; b.style.color = s ? '#fff' : '#222'; b.setAttribute('aria-pressed', s); });
      box.querySelectorAll('[data-c]').forEach((d) => { d.style.display = d.dataset.c !== st.tab ? 'none' : d.dataset.c === 'nhom' ? 'flex' : 'block'; });
      const ktk = st.tab === 'ktk', g = gomGet();
      $('[data-tim]').style.display = $('[data-sign]').style.display = $('[data-sang]').style.display = ktk ? 'none' : '';
      $('[data-krun]').style.display = ktk ? '' : 'none';
      if (!g) prog(''); else if (g.kind !== 'ktk' || !$('[data-prog]').textContent) prog(gomTxt(g));
      $('[data-loc]').style.background = listOn() ? '#FAC775' : '#f5f5f5';
      if (ktk) renderKtk(); else renderKy(g);
    }
    function renderKy(g) {
      const nhom = st.tab === 'nhom', lock = locked(), k = ctx(), ban = nhom ? grp.ban : loading;
      const src = hienTai(), shown = nhom ? src : src.filter((x) => !k.useList || inList(x.r));
      const q = nhom ? st.qg : st.q, inp = $('[data-q]');
      if (inp.value !== q) inp.value = q;
      inp.placeholder = nhom ? 'Tìm trong nhóm này: họ tên (không dấu cũng được), năm sinh, số thứ tự, mã BN' : 'Tìm: họ tên (không dấu cũng được), năm sinh, số thứ tự, mã BN';
      const upd = nhom ? grp.upd : updAt;
      $('[data-upd]').textContent = upd ? '– cập nhật lúc ' + hhmm(upd) : '';
      if (nhom) {
        const gs = groups();
        $('[data-gs]').innerHTML = gs.length ? gs.map((z) => '<option value="' + esc(z.id) + '"' + (z.id === grp.id ? ' selected' : '') + '>' + esc(nhomTen(z)) + '</option>').join('') : '<option value="">(chưa có nhóm nào)</option>';
        $('[data-gcn]').textContent = '↻ Cập nhật' + (grp.moi.length ? ' (+' + grp.moi.length + ')' : '');
      }
      const no = k.useList && rows.length ? notFound() : [];
      $('[data-sum]').innerHTML = PHONG.map((p) => {
        const xs = shown.filter((x) => x.p === p), ks = xs.filter((x) => x.m).map((x) => x.m.kind);
        return '<span style="color:' + p.mau + ';font-weight:bold">' + esc(p.ten) + (p.id === curRoom() ? ' (đang đăng nhập)' : '') + '</span>: ' + xs.length + ' người' + (ks.length ? ' – ' + esc(tallyTxt(tally(ks))) : '');
      }).join(' &nbsp;|&nbsp; ') +
        (k.useList ? '<br>📥 Chỉ hiện người trong danh sách dán (' + getList().reduce((n, it) => n + it.n, 0) + ' người)' + (rows.length ? ', ẩn ' + (rows.length - shown.length) + ' người ngoài danh sách' : '') + '.' : '') +
        (no.length ? '<br><span style="color:#e65100">Không thấy ở cả 2 phòng (' + no.length + '): ' + esc(no.map((x) => x.ten + ' ' + x.nam).join(' • ')) + '</span>' : '');
      const vis = nhom ? shown.filter((x) => khopTim(x, q)) : locNgay();
      const nTick = shown.filter((x) => ticked(x, k)).length;
      const sb = $('[data-sign]');
      sb.textContent = '✍ Ký ' + nTick + ' người đã tick'; sb.disabled = lock || ban || !nTick; sb.style.opacity = sb.disabled ? '.5' : '1';
      const visCan = vis.filter((x) => canSign(x, k));
      const body = $('[data-body]'), top = body.scrollTop;
      body.innerHTML = '<table style="border-collapse:collapse;width:100%"><thead><tr><th style="' + th + '"><input type="checkbox" data-all title="Tick / bỏ tick tất cả người đang hiện"' + (lock || !visCan.length ? ' disabled' : '') + (visCan.length && visCan.every((x) => ticked(x, k)) ? ' checked' : '') + '></th>' +
        ['#', 'Phòng', 'STT', 'Họ tên', 'NS', 'Mã BN', 'Trạng thái khám', 'Ký KSK', ''].map((h) => '<th style="' + th + '">' + h + '</th>').join('') + '</tr></thead><tbody>' +
        vis.map((x, n) => {
          const m = x.m, i = src.indexOf(x), can = canSign(x, k), dup = dupWhy(x, k), rs = resMap[hsOf(x)], cur = g && g.cur === hsOf(x);
          return '<tr' + (cur ? ' style="background:#fff59d"' : '') + '>' +
            '<td style="' + td + '"><input type="checkbox" data-t="' + i + '"' + (can && !lock ? '' : ' disabled') + (ticked(x, k) ? ' checked' : '') + '></td>' +
            '<td style="' + td + ';color:#999">' + (n + 1) + '</td>' +
            '<td style="' + td + ';color:' + x.p.mau + ';font-weight:bold">' + esc(x.p.ten) + '</td>' +
            '<td style="' + td + '">' + esc(x.r.SOTHUTU) + '</td>' +
            '<td style="' + td + ';font-weight:bold">' + esc(x.r.TENBENHNHAN) + '</td>' +
            '<td style="' + td + '">' + esc(x.r.NAMSINH) + '</td>' +
            '<td style="' + td + '">' + esc(x.r.MABENHNHAN) + '</td>' +
            '<td style="' + td + '">' + esc(x.r.TENTRANGTHAIKB) + '</td>' +
            '<td style="' + td + '">' + (m ? nhan(m.txt, m.bg, m.col, m.title) : '<span style="color:#aaa">…</span>') +
              (dup && can ? ' <span style="color:#e65100" title="' + esc(dup) + '">⚠ trùng tên, tự chọn</span>' : '') +
              (rs && !rs.ok && can ? ' <span style="color:#b71c1c" title="' + esc(rs.why) + '">✖ ' + esc(String(rs.why).slice(0, 40)) + '</span>' : '') + '</td>' +
            '<td style="' + td + '">' + (can ? '<button type="button" data-ky="' + i + '"' + (lock ? ' disabled' : '') + ' title="Ký riêng người này" style="' + btnCss + ';padding:1px 8px">✍ Ký</button>' : '') + '</td></tr>';
        }).join('') + '</tbody></table>' +
        (src.length && !vis.length ? '<div style="padding:10px;color:#888">Không có người nào khớp bộ lọc.</div>' : '') +
        (!src.length ? '<div style="padding:10px;color:#888">' + (ban ? 'Đang đọc…' : nhom ? (groups().length ? 'Nhóm này chưa có ai.' : 'Chưa có nhóm nào. Sang thẻ Theo ngày, chọn ngày rồi bấm 💾 Lưu nhóm.') : 'Chưa có bệnh nhân trong khoảng ngày đã chọn.') + '</div>' : '');
      body.scrollTop = top;
    }
    const KG = { 1: ['1. Có dữ liệu KSK', '#eaf3de', '#173404'], 2: ['2. CLS đã đủ kết quả', '#eaf3de', '#173404'], 3: ['3. Có Khám, Hỏi bệnh', '#e6f1fb', '#042C53'], 4: ['4. Chưa có dữ liệu khám (gồm cả thiếu CLS)', '#faeeda', '#412402'], 0: ['Không đọc được dữ liệu', '#fcebeb', '#501313'] };
    const ktTick = (x) => { if (!x.g) return false; const u = kt.tick[hsOf(x)]; return u != null ? u : x.g < 4 && !x.dup && !(x.tt === 'cho' && x.g === 3); };
    function renderKtk() {
      const lock = locked() || kt.ban;
      $('[data-upd]').textContent = '';
      const gs = groups(), op = (v, t) => '<option value="' + esc(v) + '"' + (kt.src === v ? ' selected' : '') + '>' + esc(t) + '</option>';
      if (/^n:/.test(kt.src) && !nhomOf(kt.src.slice(2))) { kt.src = 'his'; kt.items = null; }
      $('[data-ksrc]').innerHTML = op('his', 'Lưới HIS đang hiện') + op('chon', 'Người đang chọn trên lưới HIS') + op('ngay', 'Thẻ Theo ngày (người đang hiện)') + op('dan', 'Danh sách riêng dán vào') + gs.map((z) => op('n:' + z.id, 'Nhóm: ' + nhomTen(z))).join('');
      $('[data-kdan]').style.display = kt.src === 'dan' ? 'block' : 'none';
      [['[data-ktext]', 'text'], ['[data-ktu]', 'tu'], ['[data-kden]', 'den']].forEach(([s, k]) => { const e = $(s); if (e !== document.activeElement && e.value !== kt[k]) e.value = kt[k]; });
      $('[data-kt]').disabled = lock;
      const xs = kt.items || [], chon = xs.filter(ktTick), rb = $('[data-krun]');
      rb.textContent = '🏁 Kết thúc khám ' + chon.length + ' người'; rb.disabled = lock || !chon.length; rb.style.opacity = rb.disabled ? '.5' : '1';
      $('[data-sum]').innerHTML = kt.items ? esc((kt.items.length ? 'Đã kiểm tra ' + kt.items.length + ' người' : 'Không còn ai cần kết thúc khám') + (kt.bo ? ' • bỏ qua ' + kt.bo + ' người HIS ghi đã kết thúc' : '') + '.') + (kt.note ? '<br><span style="color:#e65100">' + esc(kt.note) + '</span>' : '') : 'Chọn nguồn rồi bấm 🔎 Kiểm tra dữ liệu. Bước kiểm tra chỉ đọc, chưa kết thúc ai.';
      const body = $('[data-body]'), top = body.scrollTop, TT = { cho: 'Chờ khám', dang: 'Đang khám' };
      const cur = gomGet();
      body.innerHTML = (kt.items ? [1, 2, 3, 4, 0].map((n) => {
        const ys = xs.filter((x) => x.g === n); if (!ys.length && n === 0) return '';
        const [ten, bg, col] = KG[n];
        return '<div style="background:' + bg + ';color:' + col + ';padding:6px 10px;font-weight:bold;display:flex;flex-wrap:wrap;gap:8px;align-items:center"><span style="flex:1">' + (n && ys.length ? '<input type="checkbox" data-kall="' + n + '"' + (lock ? ' disabled' : '') + (ys.every(ktTick) ? ' checked' : '') + '> ' : '') + esc(ten) + ' · ' + ys.length + ' người</span>' +
          (n === 4 && ys.length ? '<label style="margin:0;font-weight:400">Xử trí <select data-kxt style="' + inCss + '">' + dsXuTri().map((t) => '<option' + (t === kt.xt ? ' selected' : '') + '>' + esc(t) + '</option>').join('') + '</select></label>' : '') + '</div>' +
          (n === 4 && ys.length ? '<div style="padding:4px 10px;color:#633806;background:#fffbe6">Tick ai nghĩa là xác nhận người đó đã khám thật.</div>' : '') +
          '<table style="border-collapse:collapse;width:100%;table-layout:fixed"><colgroup><col style="width:30px"><col style="width:72px"><col style="width:48px"><col style="width:32%"><col style="width:54px"><col style="width:96px"><col></colgroup>' + ys.map((x) => '<tr' + (cur && cur.cur === hsOf(x) ? ' style="background:#fff59d"' : '') + '><td style="' + td + ';width:20px"><input type="checkbox" data-k="' + esc(hsOf(x)) + '"' + (lock || !x.g ? ' disabled' : '') + (ktTick(x) ? ' checked' : '') + '></td>' +
            '<td style="' + td + ';width:60px;color:' + phong(x.pid).mau + ';font-weight:bold">' + esc(phong(x.pid).ten) + '</td><td style="' + td + ';width:40px">' + esc(x.r.SOTHUTU) + '</td><td style="' + td + ';font-weight:bold;white-space:normal">' + esc(x.r.TENBENHNHAN) + '</td><td style="' + td + ';width:60px">' + esc(x.r.NAMSINH) + '</td>' +
            '<td style="' + td + ';width:90px">' + esc(TT[x.tt] || x.r.TENTRANGTHAIKB || '(HIS không ghi)') + '</td><td style="' + td + ';white-space:normal">' + nhan(x.ly, bg, col) + (x.dup ? ' <span style="color:#e65100">⚠ ' + esc(x.dup) + '</span>' : '') + (x.g && !x.cn ? ' <span style="color:#777">phiếu KSK không có cân nặng</span>' : '') + '</td></tr>').join('') + '</table>';
      }).join('') : '') + repHtml();
      body.scrollTop = top;
    }
    function repHtml() {
      const p = kt.rep; if (!p || !Array.isArray(p.items)) return '';
      const n = (f) => p.items.filter(f).length, cn = p.items.filter((x) => x.cn55 && x.st === 'ok');
      return '<div style="background:#eeedfe;color:#26215C;padding:6px 10px;font-weight:bold;display:flex;gap:8px;align-items:center;margin-top:8px"><span style="flex:1">📋 Lượt gần nhất (' + esc(new Date(p.t).toLocaleString('vi-VN')) + '): ✅ ' + n((x) => x.st === 'ok') + ' người, ✖ ' + n((x) => x.st === 'fail') + ' lỗi' + (n((x) => x.st === 'wait') ? ', ' + n((x) => x.st === 'wait') + ' chưa làm' : '') + (p.end ? ' – dừng: ' + esc(p.end) : '') + '</span>' +
        '<button type="button" data-kcopy style="' + btnCss + '">Copy báo cáo</button><button type="button" data-kxrep style="' + btnCss + '">Ẩn</button></div>' +
        (cn.length ? '<div style="padding:5px 10px;background:#fffbe6;color:#633806">Dùng cân nặng 55 mặc định (' + cn.length + '): ' + esc(cn.map((x) => x.ten + ' ' + x.nam).join(' • ')) + '</div>' : '') +
        '<table style="border-collapse:collapse;width:100%">' + [...p.items].sort((a, b) => ['fail', 'wait', 'ok'].indexOf(a.st) - ['fail', 'wait', 'ok'].indexOf(b.st)).map((x) => '<tr><td style="' + td + ';font-weight:bold">' + esc(x.ten) + '</td><td style="' + td + '">' + esc(x.nam) + '</td><td style="' + td + ';white-space:normal;color:' + (x.st === 'ok' ? '#27500A' : x.st === 'fail' ? '#A32D2D' : '#777') + '">' + esc(repTxt(x)) + '</td></tr>').join('') + '</table>';
    }
    const repTxt = (x) => (x.st === 'ok' ? '✅ Đã kết thúc (' + x.xt + ')' + (x.cn55 ? ' • cân nặng 55 mặc định' : '') : x.st === 'fail' ? '✖ ' + x.why : 'Chưa làm');

    // ---------------- Kết thúc khám: kiểm tra và chạy
    const luoiRows = (chiChon) => {
      const $g = W.jQuery(GRID), p = phong(curRoom());
      return gridIds().filter((id) => { if (!chiChon) return true; const tr = document.getElementById(id); return tr && (tr.getAttribute('aria-selected') === 'true' || tr.classList.contains('ui-state-highlight')); })
        .map((id) => $g.jqGrid('getRowData', id)).filter((r) => r.HOSOBENHANID).map((r) => ({ p, r: slim(r) }));
    };
    async function ktCheck() {
      if (locked() || kt.ban) return;
      kt.ban = true; kt.items = null; kt.tick = {}; kt.note = ''; kt.bo = 0;
      msg('Đang lấy danh sách…'); render();
      try {
        let xs = []; const note = [];
        if (kt.src === 'his' || kt.src === 'chon') { xs = luoiRows(kt.src === 'chon'); if (!xs.length) throw new Error(kt.src === 'chon' ? 'chưa chọn bệnh nhân nào trên lưới HIS' : 'lưới HIS đang trống'); }
        else if (kt.src === 'ngay') { xs = locNgay(); if (!xs.length) throw new Error('thẻ Theo ngày đang trống'); const { out } = await doc2Phong(st.from, st.to); const m = new Map(out.map((x) => [hsOf(x), x])); xs = xs.map((x) => m.get(hsOf(x)) || x); }
        else if (kt.src === 'dan') {
          const p = parseList(kt.text); if (!p.items.length) throw new Error('chưa đọc được ai trong danh sách dán');
          const a = parseD(kt.tu), b = parseD(kt.den); if (!a || !b || a > b) throw new Error('ngày đăng ký khám chưa đúng, cần dạng dd/mm/yyyy');
          const { out, warn } = await doc2Phong(ddmmyyyy(a), ddmmyyyy(b)); note.push(...warn);
          const its = p.items.map(chuanMuc), sot = its.filter((it) => !out.some((x) => hit(it, x.r)));
          xs = out.filter((x) => its.some((it) => hit(it, x.r)));
          xs.forEach((x) => { const w = trungWhy(x.r, its, out.map((z) => z.r)); if (w) x.dup = w; });
          if (sot.length) note.push('Không thấy trên HIS (' + sot.length + '): ' + sot.map((x) => x.ten + ' ' + x.nam).join(' • '));
          if (p.bad.length) note.push('Không đọc được ' + p.bad.length + ' dòng dán.');
        } else {
          const g = nhomOf(kt.src.slice(2)); if (!g) throw new Error('nhóm này đã bị xóa');
          const { out } = await doc2Phong(g.tu, g.den), m = new Map(out.map((x) => [hsOf(x), x]));
          xs = g.ds.map((x) => m.get(String(x.r.HOSOBENHANID)) || { p: phong(x.pid), r: x.r });
        }
        const lam = xs.map((x) => ({ pid: x.p.id, r: x.r, dup: x.dup || '', tt: ttKham(x.r) })).filter((x) => x.tt !== 'xong');
        kt.bo = xs.length - lam.length;
        let i = 0, xong = 0;
        const tho = async () => { while (i < lam.length) { const x = lam[i++]; Object.assign(x, await xepNhom(x)); msg('Đang đọc dữ liệu… ' + (++xong) + '/' + lam.length); } };
        await Promise.all([tho(), tho(), tho()]);
        kt.items = lam; kt.note = note.join(' — ');
        msg(lam.length ? 'Nhóm 1–3 đã tick sẵn, nhóm 4 bạn tự tick và chọn Xử trí. Chưa kết thúc ai.' : 'Không còn ai cần kết thúc khám.', '#1b5e20');
      } catch (e) { msg('⚠ ' + e.message, '#b71c1c'); } finally { kt.ban = false; render(); }
    }
    function ktRun() {
      if (locked() || kt.ban || !kt.items) return;
      if (formOpen() || khamMo()) { msg('⚠ Đang có phiếu/form mở, hãy đóng trước.', '#e65100'); return; }
      const xs = kt.items.filter(ktTick); if (!xs.length) return;
      const n = (f) => xs.filter(f).length, khac = n((x) => x.pid !== curRoom());
      if (!confirm('🏁 Kết thúc khám ' + xs.length + ' người?\n\n' +
        'Nhóm 1–3: ' + n((x) => x.g < 4) + ' người, xử trí 9-Khác\n' +
        (n((x) => x.g === 4) ? 'Nhóm 4 (chưa có dữ liệu khám): ' + n((x) => x.g === 4) + ' người, xử trí ' + kt.xt + '. Bạn xác nhận những người này đã khám thật.\n' : '') +
        (n((x) => x.tt === 'cho') ? n((x) => x.tt === 'cho') + ' người đang Chờ khám sẽ được vào khám rồi kết thúc.\n' : '') +
        (n((x) => !x.cn) ? n((x) => !x.cn) + ' người không có cân nặng trên phiếu KSK, ô cân nặng trống sẽ điền 55.\n' : '') +
        '\nAi lỗi thì ghi lại và chạy tiếp.' + (khac ? ' Script sẽ tự chuyển phòng rồi quay về.' : '') + ' Trong lúc chạy đừng thao tác HIS.')) return;
      const ngay = xs.map((x) => parseD(ngayBA(x.r.MABA))).filter(Boolean).sort((a, b) => a - b);
      const lb = document.getElementById('lblTuNgay'), inp = lb && lb.parentElement.querySelector('input');
      gomStart(xs.map((x) => ({ p: phong(x.pid), r: x.r, k: { g: x.g, tt: x.tt, cn: x.cn, ha1: x.ha1, ha2: x.ha2, xt: x.g === 4 ? kt.xt : '9-Khác' } })), false,
        { kind: 'ktk', from: ngay.length ? ddmmyyyy(ngay[0]) : (inp && inp.value) || dayAgo(0), to: ngay.length ? ddmmyyyy(ngay[ngay.length - 1]) : dayAgo(0) });
    }
    // Đọc lại trạng thái trên HIS, ai báo đã lưu mà HIS vẫn ghi chưa xong thì chuyển thành lỗi
    async function ktKiemLai(g) {
      try {
        const { out } = await doc2Phong(g.from, g.to), m = new Map(out.map((x) => [hsOf(x), x.r]));
        g.items.forEach((x) => { const r = m.get(String(x.r.HOSOBENHANID)), t = r && ttKham(r); if (x.st === 'ok' && (t === 'cho' || t === 'dang')) { x.st = 'fail'; x.why = 'đã bấm Lưu nhưng HIS vẫn ghi "' + r.TENTRANGTHAIKB + '"'; } });
      } catch (e) { log('không kiểm lại được trạng thái: ' + e.message); }
    }
    function ktXong(g) {
      kt.rep = { t: Date.now(), end: g.end || '', items: g.items.map((x) => ({ ten: x.r.TENBENHNHAN, nam: yearOf(x.r.NAMSINH), st: x.st, why: x.why, cn55: !!x.cn55, xt: (x.k || {}).xt || '' })) };
      writeJ(REP_KEY, kt.rep);
      const ok = new Set(g.items.filter((x) => x.st === 'ok').map((x) => String(x.r.HOSOBENHANID)));
      if (kt.items) kt.items = kt.items.filter((x) => !ok.has(hsOf(x)));
      st.tab = 'ktk'; show(true);
    }

    // ---------------- Lọc theo danh sách dán
    function locInfo() {
      const p = parseList($('[data-dan]').value), n = p.items.reduce((a, x) => a + x.n, 0);
      $('[data-laninfo]').innerHTML = 'Đọc được <b>' + n + '</b> người.' + (p.ngay.length ? ' Ngày đăng ký (theo mã BA): <b>' + esc(khoang(p.ngay[0], p.ngay[p.ngay.length - 1])) + '</b>.' : '') +
        (p.bad.length ? '<br><span style="color:#b71c1c">Không đọc được ' + p.bad.length + ' dòng (thiếu họ tên hoặc năm sinh): ' + esc(p.bad.slice(0, 6).join(' • ').slice(0, 300)) + '</span>' : '');
      return p;
    }
    function moLoc(hienRa) {
      const b = $('[data-locbox]'), v = hienRa == null ? b.style.display === 'none' : hienRa;
      b.style.display = v ? 'block' : 'none';
      if (v) { const l = readJ(LIST_KEY, null); if (!$('[data-dan]').value) $('[data-dan]').value = ((l && l.items) || []).map((x) => Array((x.n || 1) + 1).join(x.ten + '\t' + x.nam + '\n')).join(''); locInfo(); $('[data-dan]').focus(); }
    }
    function apDung() {
      if (locked()) return;
      const p = locInfo(); if (!p.items.length) { msg('⚠ Chưa đọc được ai trong danh sách dán.', '#b71c1c'); return; }
      const cu = readJ(LIST_KEY, null);
      const tu = p.ngay[0] || $('[data-from]').value, den = p.ngay[p.ngay.length - 1] || $('[data-to]').value;
      writeJ(LIST_KEY, { t: Date.now(), items: p.items, tu, den });   // chỉ lưu họ tên + năm sinh
      if (cu && JSON.stringify(cu.items) !== JSON.stringify(p.items)) setListOn(false);   // đổi danh sách thì tắt Tự ký đang chạy
      setListOn(true); tickU = {};
      $('[data-from]').value = tu; $('[data-to]').value = den;
      $('[data-dan]').value = ''; if (!p.bad.length) moLoc(false);
      scan(false); load();
    }

    // ---------------- Sự kiện
    function doiTab(t, gid) {
      st.tab = t;
      if (t === 'nhom') { const gs = groups(); const id = gid || (nhomOf(grp.id) ? grp.id : (gs[0] || {}).id) || ''; if (id !== grp.id) { grp.id = id; grp.rows = []; grp.moi = []; grp.upd = 0; st.qg = ''; tickG = {}; } }
      $('[data-body]').scrollTop = 0; render();
      if (!locked()) { if (t === 'nhom' && grp.id) loadNhom(); else if (t === 'ngay' && !rows.length) load(); }
      if (t === 'ktk') msg('');
    }
    $('[data-miss]').checked = st.missing;
    on('[data-x]', 'click', () => api.toggle(false));
    box.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => { if (b.dataset.tab !== st.tab) doiTab(b.dataset.tab); }));
    on('[data-miss]', 'change', (e) => { st.missing = e.target.checked; save(); render(); });
    on('[data-room]', 'change', (e) => { st.room = e.target.value; render(); });
    on('[data-q]', 'input', (e) => { if (st.tab === 'nhom') st.qg = e.target.value; else st.q = e.target.value; render(); });
    on('[data-re]', 'click', () => { if (!locked()) load(true); });
    box.querySelectorAll('[data-d]').forEach((b) => b.addEventListener('click', () => {
      if (locked()) return;
      const n = +b.dataset.d;
      $('[data-from]').value = n === 7 ? dayAgo(6) : dayAgo(n);
      $('[data-to]').value = n === 7 ? dayAgo(0) : dayAgo(n);
      day = dayAgo(0); load();
    }));
    ['[data-from]', '[data-to]'].forEach((s) => on(s, 'keydown', (e) => { if (e.key === 'Enter' && !locked()) load(); }));
    on('[data-luu]', 'click', moLuuBox);
    on('[data-loc]', 'click', () => moLoc());
    on('[data-dan]', 'input', locInfo);
    on('[data-loc1]', 'click', apDung);
    on('[data-loc0]', 'click', () => { if (locked()) return; setListOn(false); moLoc(false); scan(false); load(); });
    on('[data-gs]', 'change', (e) => { if (!locked()) doiTab('nhom', e.target.value); else render(); });
    on('[data-gcn]', 'click', capNhatNhom);
    on('[data-gdt]', 'click', () => { const g = nhomOf(grp.id); if (!g) return; const ten = (prompt('Tên mới của nhóm:', g.ten) || '').replace(/\s+/g, ' ').trim(); if (!ten) return; const a = groups(); a.find((z) => z.id === g.id).ten = ten; saveGroups(a); render(); });
    on('[data-gxn]', 'click', () => { const g = nhomOf(grp.id); if (!g || locked()) return; if (!confirm('Xóa nhóm "' + g.ten + '" (' + g.ds.length + ' người)?\n\nChỉ xóa danh sách lưu trên máy này, không ảnh hưởng HIS.')) return; saveGroups(groups().filter((z) => z.id !== g.id)); grp.id = ''; grp.rows = []; grp.moi = []; grp.tk++; doiTab('nhom'); msg('Đã xóa nhóm "' + g.ten + '".'); });
    on('[data-ksrc]', 'change', (e) => { kt.src = e.target.value; kt.items = null; render(); });
    on('[data-ktext]', 'input', (e) => {
      kt.text = e.target.value; kt.items = null;
      const p = parseList(kt.text); if (p.ngay.length) { kt.tu = p.ngay[0]; kt.den = p.ngay[p.ngay.length - 1]; } else if (!kt.tu) { setRange(); kt.tu = $('[data-from]').value; kt.den = $('[data-to]').value; }
      $('[data-kinfo]').textContent = '• đọc được ' + p.items.reduce((a, x) => a + x.n, 0) + ' người' + (p.bad.length ? ', ' + p.bad.length + ' dòng không đọc được' : ''); render();
    });
    on('[data-ktu]', 'input', (e) => { kt.tu = e.target.value.trim(); });
    on('[data-kden]', 'input', (e) => { kt.den = e.target.value.trim(); });
    on('[data-kt]', 'click', ktCheck);
    on('[data-krun]', 'click', ktRun);
    on('[data-sang]', 'click', () => { kt.src = st.tab === 'nhom' && grp.id ? 'n:' + grp.id : 'ngay'; kt.items = null; doiTab('ktk'); ktCheck(); });
    on('[data-body]', 'change', (e) => {
      const t = e.target;
      if (locked()) { render(); return; }
      if (t.matches('[data-k]')) kt.tick[t.dataset.k] = t.checked;
      else if (t.matches('[data-kall]')) (kt.items || []).filter((x) => x.g === +t.dataset.kall).forEach((x) => { kt.tick[hsOf(x)] = t.checked && !x.dup; });
      else if (t.matches('[data-kxt]')) kt.xt = t.value;
      else {
        const k = ctx(), src = hienTai();
        if (t.matches('[data-t]')) k.tick[hsOf(src[+t.dataset.t])] = t.checked;
        else if (t.matches('[data-all]')) box.querySelectorAll('[data-t]').forEach((c) => { const x = src[+c.dataset.t]; if (canSign(x, k) && !(t.checked && dupWhy(x, k))) k.tick[hsOf(x)] = t.checked; });
      }
      render();
    });
    const askSign = (xs) => {
      if (!xs.length || locked()) return;
      if (formOpen()) { msg('⚠ Đang có phiếu/form mở, hãy đóng trước.', '#e65100'); return; }
      const other = xs.filter((x) => x.p.id !== curRoom()).length, choK = xs.filter((x) => ttKham(x.r) === 'cho').length;
      if (!confirm('✍ Điền + ký số ' + (xs.length === 1 ? xs[0].r.TENBENHNHAN + ' (' + xs[0].p.full + ')' : xs.length + ' người đã tick (' + PHONG.map((p) => p.ten + ': ' + xs.filter((x) => x.p === p).length).join(', ') + ')') + '?' +
        (choK ? '\n\n⚠ ' + choK + ' người HIS còn ghi "Chờ khám".' : '') +
        (other ? '\n\nScript sẽ tự chuyển phòng rồi quay về ' + roomName(curRoom()) + '. Trong lúc đó đừng thao tác HIS ở tab khác.' : ''))) return;
      const g = st.tab === 'nhom' ? nhomOf(grp.id) : null;
      gomStart(xs, false, g ? { from: g.tu, free: true } : {});
    };
    on('[data-body]', 'click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.ky) askSign([hienTai()[+b.dataset.ky]].filter(Boolean));
      else if ('kxrep' in b.dataset) { kt.rep = null; GM_setValue(REP_KEY, ''); render(); }
      else if ('kcopy' in b.dataset) {
        const txt = 'Họ tên\tNăm sinh\tKết quả\n' + kt.rep.items.map((x) => [x.ten, x.nam, repTxt(x)].join('\t')).join('\n');
        try { W.navigator.clipboard.writeText(txt).then(() => msg('Đã copy, dán vào Excel được.', '#1b5e20'), () => prompt('Copy:', txt)); } catch (_) { prompt('Copy:', txt); }
      }
    });
    on('[data-sign]', 'click', () => { const k = ctx(); askSign(hienTai().filter((x) => ticked(x, k))); });
    on('[data-stop]', 'click', () => { const g = gomGet(); GM_setValue(STOP_KEY, Date.now()); msg(g && g.kind === 'ktk' ? 'Sẽ dừng sau khi xong người đang làm…' : 'Đang dừng…', '#e65100'); });

    // ---------------- Giữ bảng khi trang tải lại / chuyển phòng
    function snapshot() {
      if (!started) return;
      try {
        sessionStorage.setItem(SNAP_KEY, JSON.stringify({ day: day || dayAgo(0), open: api.open, tab: st.tab, updAt, from: $('[data-from]').value, to: $('[data-to]').value, q: st.q, qg: st.qg, room: st.room, gid: grp.id, tickG,
          kt: { src: kt.src, text: kt.text, tu: kt.tu, den: kt.den, items: kt.items, tick: kt.tick, xt: kt.xt, bo: kt.bo, note: kt.note },
          scroll: $('[data-body]').scrollTop, tickU, resMap, msg: [$('[data-msg]').textContent, $('[data-msg]').style.color], rows: rows.map((x) => ({ pid: x.p.id, r: x.r, c: x.c })) }));
      } catch (e) { log('không lưu tạm được bảng: ' + e.message); }
    }
    window.addEventListener('pagehide', snapshot);
    function restore() {
      let s = null;
      try { s = JSON.parse(sessionStorage.getItem(SNAP_KEY) || 'null'); } catch (_) { s = null; }
      if (!s) return;
      st.tab = ['ngay', 'nhom', 'ktk'].includes(s.tab) ? s.tab : 'ngay';
      st.qg = s.qg || ''; grp.id = s.gid || ''; tickG = s.tickG || {};
      const g = nhomOf(grp.id);
      if (g) grp.rows = g.ds.map((x) => { const c = null; return { p: phong(x.pid), r: x.r, c, m: null }; });
      if (s.kt) Object.assign(kt, s.kt);
      if (s.day === dayAgo(0) && Array.isArray(s.rows)) {
        day = s.day;
        const mine = mySections();
        $('[data-from]').value = s.from || ''; $('[data-to]').value = s.to || '';
        st.from = s.from; st.to = s.to; st.q = s.q || ''; st.room = s.room || '';
        $('[data-room]').value = st.room;
        tickU = s.tickU || {}; resMap = s.resMap || {}; updAt = s.updAt || 0;
        rows = s.rows.map((x) => ({ p: phong(x.pid), r: x.r, c: x.c, m: x.c ? markOf(x.r, x.c, mine) : null }));
        if (s.msg) msg(s.msg[0], s.msg[1]);
      }
      if (s.open) { show(true); render(); $('[data-body]').scrollTop = s.scroll || 0; }
    }
    const show = (v) => { box.style.display = v ? 'flex' : 'none'; bDs.style.background = v ? '#c8e6c9' : '#f5f5f5'; };
    const taiTab = () => { if (locked()) return; if (st.tab === 'nhom') { if (grp.id) loadNhom(); } else if (st.tab === 'ngay') load(); };
    const api = {
      get open() { return box.style.display !== 'none'; },
      toggle(v0) {
        const v = v0 == null ? !api.open : v0;
        show(v);
        if (v) { setRange(); render(); taiTab(); }
      },
      mo(t) { show(true); setRange(); doiTab(t); },
      moLoc() { show(true); setRange(); if (st.tab !== 'ngay') doiTab('ngay'); else render(); moLoc(true); },
      setInfo(hs, c) { if (!c || c.err) return; rows.forEach((x) => { if (hsOf(x) === String(hs)) { x.c = c; x.m = markOf(x.r, c); } }); grp.rows.forEach((x) => { if (hsOf(x) === String(hs)) { x.c = c; x.m = classify(c, null); } }); },
      setRes(hs, r) { resMap[String(hs)] = r; },
      clearRes() { resMap = {}; },
      autoList(s) {
        const k = { useList: listOn(), mine: mySections(), all: rows.map((x) => x.r), tick: tickU };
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
      sauKy() { if (st.tab === 'nhom' && grp.rows.some((x) => !x.m)) loadNhom(); },
      msg, prog, load, taiTab, render, restore, snapshot, ktKiemLai, ktXong,
    };
    return api;
  })();

  const GOM_TTL = 15 * 60 * 1000;
  const myUid = () => { const u = document.getElementById('user_id'); return (u ? u.value : '') + '|' + ((readJ('kskAuto.cur.v1', null) || {}).hisUser || ''); };
  function gomGet() { const g = readJ(GOM_KEY, null); return g && g.owner === tabId && Date.now() - g.t < GOM_TTL ? g : null; }
  const gomSet = (g) => { g.t = Date.now(); writeJ(GOM_KEY, g); };
  const gomTxt = (g) => { const n = (s) => g.items.filter((x) => x.st === s).length; return (g.end ? 'Đang dừng' : g.kind === 'ktk' ? 'Đang kết thúc khám' : 'Đang ký') + ' ' + (n('ok') + n('fail')) + '/' + g.items.length + ' (✅ ' + n('ok') + (n('fail') ? ' ✖ ' + n('fail') : '') + ')'; };
  let gomBusy = false;
  const banner = div('display:none;position:fixed;left:50%;top:8px;transform:translateX(-50%);z-index:2147482500;background:#fff3e0;border:2px solid #e65100;border-radius:6px;padding:6px 12px;font:bold 13px Arial,sans-serif;color:#222;pointer-events:none');
  banner.id = 'kskKyBanner'; document.body.appendChild(banner);
  const setBanner = (t) => { banner.textContent = t || ''; banner.style.display = t ? 'block' : 'none'; };

  function gomStart(xs, auto, o = {}) {
    if (gomGet() || jobBusy || !xs.length) return;
    const here = curRoom(), rg = ds.range();
    const items = xs.map((x) => ({ pid: x.p.id, r: x.r, k: x.k, st: 'wait', why: '' })).sort((a, b) => (a.pid === here ? 0 : 1) - (b.pid === here ? 0 : 1));
    ds.clearRes();
    gomSet({ owner: tabId, uid: myUid(), since: Date.now(), auto: !!auto, kind: o.kind || 'ky', free: !!o.free, from: o.from || rg.from, to: o.to || rg.to, home: { sub: here, dept: curDept() }, items, cur: '', end: '', go: null });
    sysLog((auto ? '⏱' : o.kind === 'ktk' ? '🏁' : '✍') + (o.kind === 'ktk' ? ' Bắt đầu kết thúc khám ' : ' Bắt đầu ký ') + items.length + ' người (' + PHONG.map((p) => p.ten + ': ' + items.filter((i) => i.pid === p.id).length).join(', ') + ')');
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
    sysLog((g.auto ? '⏱ ' : g.kind === 'ktk' ? '🏁 ' : '✍ ') + t);
    if (g.kind === 'ktk') ds.ktXong(g);
    if (!g.auto) window.__kskNotify((g.kind === 'ktk' ? '🏁 Kết thúc khám. ' : '✍ Ký số. ') + t, 20000);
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
    if (g.kind === 'ktk') bamThe('#tabDSTatCa').then(() => scan(false)); else ds.sauKy();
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
      if (g.go) {
        const to = g.go.sub;
        if (curRoom() === to) g.go = null;
        else if (g.go.n < 2) { gomGo(g, to, g.go.n + 1); return; }
        else if (to === g.home.sub) { gomFinish(g, '⚠ Chưa quay về được ' + roomName(to) + ', hãy Thiết lập phòng bằng tay.'); return; }
        else { g.go = null; g.items.filter((x) => x.st === 'wait' && x.pid === to).forEach((x) => mark(x.r.HOSOBENHANID, false, 'không chuyển được sang ' + roomName(to))); }
      }
      if (g.cur) {
        const it = g.items.find((x) => String(x.r.HOSOBENHANID) === g.cur);
        if (it && it.st === 'wait') { mark(g.cur, false, 'trang bị tải lại giữa chừng'); autoFail(g.cur); if (g.kind === 'ktk') sysLog('🏁 ✖ ' + it.r.TENBENHNHAN + ': ' + it.why); else addLog(it.r, { ok: false, why: it.why }, g.auto); }
        g.cur = '';
      }
      gomSet(g);
      const away = () => setBanner(g.kind === 'ktk' ? '⏳ Đang kết thúc khám, đừng thao tác HIS. Muốn dừng thì bấm ⏹.' : curRoom() !== g.home.sub ? '⏳ Đang ở ' + roomName(curRoom()) + ' để ký, xong sẽ tự quay về. Đừng thao tác HIS.' : '');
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
        const hs = String(it.r.HOSOBENHANID);
        if (g.kind === 'ktk') {
          g.cur = hs; gomSet(g); ds.render();
          const kq = await runKtk(Object.assign({ r: it.r }, it.k), g.from);
          const g3 = gomGet(); if (!g3) return;
          g = g3; g.cur = ''; mark(hs, kq.ok, kq.why);
          const me = g.items.find((x) => String(x.r.HOSOBENHANID) === hs); if (me) me.cn55 = kq.cn55;
          g.loi = kq.ok ? 0 : (g.loi || 0) + 1;
          if (g.loi >= KTK_LOI) g.end = KTK_LOI + ' người liên tiếp bị lỗi';
          checkEnd(); gomSet(g); ds.render();
          if (!kq.closed) { autoMsg('Không tự đóng được phiếu → tải lại trang rồi đi tiếp…', '#e65100'); ds.snapshot(); await sleep(1000); location.reload(); return; }
          await sleep(500);
          continue;
        }
        const c0 = getInfo(hs, it.r.TIEPNHANID, true);
        if (!c0.err && !myMissing(c0, mySections()).length) { mark(hs, true, 'đã ký từ trước'); ds.setInfo(hs, c0); gomSet(g); ds.render(); continue; }
        g.cur = hs; gomSet(g);
        autoMsg(gomTxt(g) + ': ' + it.r.TENBENHNHAN + '…', '#0d47a1');
        const res = await runJob(it.r, g.auto, g.from, g.free);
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
      if (g.kind === 'ktk') await ds.ktKiemLai(g);
      gomFinish(g, '');
    } catch (e) {
      const g = gomGet();
      if (g) { g.end = 'lỗi script: ' + e.message; if (curRoom() !== g.home.sub) gomGo(g, g.home.sub, 1); else gomFinish(g, ''); }
    } finally { gomBusy = false; }
  }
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
    if (!useList && !isAutoRoom()) { alert('Ở phòng này ⏱ chỉ chạy theo danh sách: bấm 📥 Danh sách để dán danh sách vào và tick "Chỉ ký người trong DS".'); return; }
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
      (useList ? 'Người trong danh sách sẽ được điền "Bình thường" vào ô trống rồi ký số.' : 'Có tên trên lưới là điền "Bình thường" rồi ký số, kể cả người chưa khám. Số người đủ điều kiện hiện tại: ' + candidates(Object.assign({}, s, { round: [] }), 0).filter((x) => !x.why).length + '.') + '\nXem 📋 Bảng làm việc và thẻ Nhật ký để kiểm soát.');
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
      if (s.cur) {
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
    paintPicked();
    const s = aGet();
    if (s.on && Number(GM_getValue(STOP_KEY, 0)) > (s.since || 0)) { s.on = false; aSet(s); sysLog('⏱ Tắt tự ký 5′ (bấm ⏹)'); autoMsg('Đã tắt bằng ⏹.'); }
    const mineTab = s.on && s.owner === tabId;
    const otherAlive = s.on && s.owner !== tabId && Date.now() - (s.hb || 0) < 30000;
    if (mineTab && Date.now() - (s.hb || 0) > 10000) { s.hb = Date.now(); aSet(s); }
    const paint = (txt, bg) => { if (bAuto.textContent !== txt) bAuto.textContent = txt; bAuto.style.background = bg; };
    if (!s.on) { paint(listOn() ? '▶ Bật tự ký theo DS' : '▶ Bật tự ký', '#faeeda'); return; }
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

  window.__kskKyRefresh = () => { MUC = getMuc(); updLabel(); cache.clear(); if (started) { scan(true); if (ds.open) ds.taiTab(); } };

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
    let wasOpen = false;
    setInterval(() => {
      const f = document.getElementById('divDlgBenhAnDetailifmView');
      const open = !!(f && f.offsetParent !== null && /KSK_/.test(f.getAttribute('src') || ''));
      if (open) learnNames();
      if (wasOpen && !open && !jobBusy) { cache.clear(); setTimeout(() => scan(true), 800); }
      wasOpen = open;
    }, 1000);
    GM_setValue(XP_KEY, '');
    ds.restore();
    const g0 = gomGet();
    const s = aGet();
    const roomOn = s.list ? (s.room || PHONG_AUTO) : PHONG_AUTO;
    if (s.on && s.owner === tabId && !g0 && curRoom() !== roomOn) {
      s.on = false; aSet(s); sysLog('⏱ Tắt tự ký 5′: tab này không còn ở ' + roomName(roomOn));
    }
    updList();
    line3.style.display = '';
    setInterval(tick, 1000);
    if (g0) gomRun(); else if (ds.open && !(s.on && s.owner === tabId && s.phase === 'run')) ds.taiTab();
    tick();
  }
  const t0 = Date.now();
  const wait = setInterval(() => {
    const k = norm(curKhoaTxt());
    if (k && KHOA.map(norm).includes(k)) { clearInterval(wait); if (!started) start(); }
    else if (Date.now() - t0 > 60000) { clearInterval(wait); log('không bật: khoa hiện tại là "' + (curKhoaTxt() || '?') + '" (không thuộc ' + KHOA.join(' / ') + ')'); }
  }, 500);
})();
