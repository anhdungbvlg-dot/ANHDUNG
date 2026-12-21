// ==UserScript==
// @name         Sao Chép Phiếu Chăm Sóc (v1.2.2)
// @namespace    https://bvbacgiang.vncare.vn/
// @version      1.3.0
// @description  Sao chép Phiếu chăm sóc từ 1 phiếu nguồn sang tối đa 12 phiếu mới, giờ chọn tay từng ô
// @match        https://bvbacgiang.vncare.vn/vnpthis/*
// @run-at       document-idle
// @grant        GM_getValue
// @grant        GM_setValue
// @updateURL    https://raw.githubusercontent.com/anhdungbvlg-dot/ANHDUNG/main/chamsoc.user.js
// @downloadURL  https://raw.githubusercontent.com/anhdungbvlg-dot/ANHDUNG/main/chamsoc.user.js
// @grant        unsafeWindow
// ==/UserScript==

(function () {
  'use strict';
  if (window.top !== window.self) return;
  if (/func=\.\.\/admin\/SelDept/i.test(location.href)) return;

  const SCRIPT_VER = '1.3.0';

  // ===== KHO LƯU TRỮ (tách riêng, không đụng script BVĐK Lạng Giang) =====
  const K_CFG  = 'pcs.cfg.v1';   // { frame:{id,srcKey}, time1, time2, btnThem, btnLuu, noThem }
  const K_SNAP = 'pcs.snap.v1';  // { savedAt, frame, fields:[...], time1Sample, time2Sample, sourceTime, patient }
  const K_SLOTS = 'pcs.slots.v1'; // ['HH:MM' | ''] × 12 — giờ 12 ô, giữ lại cho bệnh nhân sau
  const K_BATCH = 'pcs.batch.v2'; // { base, items:[{ slot, hm, t, done }] } — lượt chạy hiện tại (base = 0h ngày phiếu xuất phát, chốt lúc bấm ▶)
  const SLOT_N = 12;
  const K_POS  = 'pcs.pos.v1';

  const readJSON = (k, def) => {
    try { const v = GM_getValue(k, ''); return v ? JSON.parse(v) : def; } catch (_) { return def; }
  };
  const writeJSON = (k, v) => GM_setValue(k, JSON.stringify(v));

  // ===== TIỆN ÍCH CHUNG =====
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const stripVN = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd').replace(/Đ/g, 'D').replace(/\s+/g, ' ').trim().toLowerCase();
  const pad2 = (n) => String(n).padStart(2, '0');
  const cssEsc = (s) => (window.CSS && CSS.escape) ? CSS.escape(s) : String(s).replace(/["\\]/g, '\\$&');

  let stopFlag = false, running = false;

  function allDocs(root = document, acc = []) {
    acc.push(root);
    root.querySelectorAll('iframe, frame').forEach((f) => {
      try { if (f.contentDocument) allDocs(f.contentDocument, acc); } catch (_) {}
    });
    return acc;
  }
  function visible(el) {
    if (!el || !el.ownerDocument) return false;
    try {
      const w = el.ownerDocument.defaultView;
      const s = w.getComputedStyle(el);
      return s.display !== 'none' && s.visibility !== 'hidden' && s.opacity !== '0' &&
        (el.offsetWidth > 0 || el.offsetHeight > 0 || el.getClientRects().length > 0);
    } catch (_) { return false; }
  }
  // Ô/nút nằm trong popup iframe: chỉ coi là "đang hiện" khi chính iframe đó cũng đang hiện
  function frameVisible(doc) {
    const fe = doc && doc.defaultView && doc.defaultView.frameElement;
    return !fe || visible(fe);
  }
  function clickEl(el) {
    if (!el) return;
    try { el.scrollIntoView({ block: 'center', behavior: 'instant' }); } catch (_) {}
    const w = el.ownerDocument.defaultView;
    ['mousedown', 'mouseup', 'click'].forEach((t) =>
      el.dispatchEvent(new w.MouseEvent(t, { bubbles: true, cancelable: true, view: w })));
  }
  function jq(el) { try { const w = el.ownerDocument.defaultView; return w.jQuery || w.$ || null; } catch (_) { return null; } }
  function setValue(el, value) {
    if (!el) return;
    const w = el.ownerDocument.defaultView;
    const proto = el instanceof w.HTMLTextAreaElement ? w.HTMLTextAreaElement.prototype
      : el instanceof w.HTMLSelectElement ? w.HTMLSelectElement.prototype
      : w.HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, String(value ?? ''));
    ['input', 'change', 'blur'].forEach((t) => el.dispatchEvent(new w.Event(t, { bubbles: true })));
    try { const $ = jq(el); if ($) $(el).trigger('change'); } catch (_) {}
  }
  async function waitUntil(fn, timeout = 10000, label = '') {
    const t0 = Date.now();
    while (Date.now() - t0 < timeout) {
      if (stopFlag) throw new Error('Đã dừng theo yêu cầu');
      const v = fn();
      if (v) return v;
      await sleep(60);
    }
    throw new Error('Hết thời gian chờ ' + label);
  }
  // Chờ có dấu hiệu, quá hạn thì đi tiếp (không báo lỗi), trừ khi bấm Dừng
  const waitSoft = (fn, timeout) => waitUntil(fn, timeout).catch((e) => { if (stopFlag) throw e; return null; });
  // HIS (jQuery) không còn yêu cầu ajax nào đang chạy
  // Khung nào chờ hụt 2 lần (HIS có yêu cầu chạy liên tục) thì thôi chờ theo ajax, nghỉ ngắn 0,4 giây thay thế
  const idleMiss = new WeakMap();
  function ajaxIdle(doc) {
    if (doc && (idleMiss.get(doc) || 0) >= 2) return true;
    try { const w = doc && doc.defaultView; const $ = w && w.jQuery; return !$ || !$.active; } catch (_) { return true; }
  }
  // Thay cho nghỉ cố định: chờ HIS xử lý xong (hết ajax), quá hạn thì đi tiếp
  async function waitIdle(doc, timeout = 3000) {
    if (doc && (idleMiss.get(doc) || 0) >= 2) { await sleep(400); return; }
    await sleep(50);
    if (await waitSoft(() => ajaxIdle(doc), timeout)) return;
    if (!doc) return;
    const n = (idleMiss.get(doc) || 0) + 1;
    idleMiss.set(doc, n);
    if (n === 2) console.log('[Phiếu Chăm Sóc]', 'Khung HIS luôn có yêu cầu đang chạy — chuyển sang nghỉ ngắn cố định');
  }
  // Đếm yêu cầu ajax HIS gửi đi / nhận về sau khi bấm Lưu: gửi rồi và đã nhận đủ = HIS xử lý xong lệnh lưu
  function ajaxWatch(doc) {
    const none = { done: () => false, stop: () => {} };
    let $ = null;
    try { $ = doc.defaultView && doc.defaultView.jQuery; } catch (_) {}
    if (!$) return none;
    let sent = 0, back = 0;
    const onSend = () => { sent++; }, onBack = () => { back++; };
    try { $(doc).on('ajaxSend', onSend).on('ajaxComplete', onBack); } catch (_) { return none; }
    return {
      done: () => sent > 0 && back >= sent,
      stop: () => { try { $(doc).off('ajaxSend', onSend).off('ajaxComplete', onBack); } catch (_) {} }
    };
  }
  // Điền ô giờ rồi xem giá trị có giữ nguyên không (lịch chọn ngày / HIS có thể đổi lại); tối đa 3 lượt
  async function fillTimes(items, when) {
    for (let round = 0; round < 3; round++) {
      for (const [el, p] of items) {
        if (!valueMatches(el.value, when, p)) { el.focus(); setValue(el, formatByPattern(when, p)); }
      }
      await sleep(round ? 350 : 200);
      if (items.every(([el, p]) => valueMatches(el.value, when, p))) return true;
    }
    return false;
  }

  // Không còn khung log: chỉ 1 dòng trạng thái hiện thông báo mới nhất (đủ nội dung ở console F12)
  let runWarns = [];
  function note(msg) { String(msg).split('\n').map((x) => x.trim()).filter(Boolean).forEach((x) => log(x)); }
  function log(msg) {
    console.log('[Phiếu Chăm Sóc]', msg);
    const t = String(msg).trim();
    if (running && /^⚠/.test(t)) runWarns.push(t);
    const st = document.getElementById('pcs-status');
    if (st) {
      st.textContent = t;
      st.title = t;
      st.className = /^(✖|⛔|⚠)/.test(t) ? 'pcs-st-err' : (/^✔/.test(t) ? 'pcs-st-ok' : '');
    }
  }

  // ===== THỜI GIAN: ĐỌC / VIẾT THEO ĐÚNG ĐỊNH DẠNG Ô CỦA HIS =====
  // Nhận: "dd/mm/yyyy hh:mm[:ss]" | "dd/mm/yyyy" | "hh:mm[:ss]" | "hh:mm dd/mm/yyyy"
  function parseVNDateTime(s) {
    const t = String(s || '').trim();
    const dm = /(\d{1,2})\s*[\/.-]\s*(\d{1,2})\s*[\/.-]\s*(\d{4})/.exec(t);
    const tm = /(\d{1,2})\s*[:hH]\s*(\d{2})(?:\s*:\s*(\d{2}))?/.exec(t.replace(dm ? dm[0] : '', ' '));
    if (!dm) return null;
    const d = new Date(+dm[3], +dm[2] - 1, +dm[1], tm ? +tm[1] : 0, tm ? +tm[2] : 0, tm && tm[3] ? +tm[3] : 0);
    if (isNaN(d) || d.getDate() !== +dm[1] || d.getMonth() !== +dm[2] - 1) return null;
    return d;
  }
  function fmtDateTime(d, withSec = false) {
    return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()} ${pad2(d.getHours())}:${pad2(d.getMinutes())}${withSec ? ':' + pad2(d.getSeconds()) : ''}`;
  }
  // Mẫu định dạng của 1 ô (dựa trên giá trị mẫu của ô đó)
  function detectPattern(sample) {
    const s = String(sample || '');
    const hasDate = /\d{1,2}\s*\/\s*\d{1,2}\s*\/\s*\d{4}/.test(s);
    const hasTime = /\d{1,2}:\d{2}/.test(s);
    const hasSec = /\d{1,2}:\d{2}:\d{2}/.test(s);
    const timeFirst = hasDate && hasTime && s.search(/\d{1,2}:\d{2}/) < s.search(/\d{1,2}\s*\/\s*\d{1,2}\s*\/\s*\d{4}/);
    if (!hasDate && !hasTime) return { date: true, time: true, sec: true, timeFirst: false }; // mặc định VNPT HIS
    return { date: hasDate, time: hasTime, sec: hasSec, timeFirst };
  }
  function formatByPattern(d, p) {
    const ds = `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}`;
    const ts = `${pad2(d.getHours())}:${pad2(d.getMinutes())}${p.sec ? ':' + pad2(d.getSeconds()) : ''}`;
    if (p.date && p.time) return p.timeFirst ? `${ts} ${ds}` : `${ds} ${ts}`;
    return p.date ? ds : ts;
  }
  // So khớp giá trị đã điền với thời điểm mong muốn (theo phần ngày/giờ ô đó hiển thị)
  function valueMatches(val, d, p) {
    const v = String(val || '');
    const ds = `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}`;
    const tsOk = new RegExp(`(^|\\D)0?${d.getHours()}:${pad2(d.getMinutes())}(\\D|$)`).test(v);
    const dsOk = [...v.matchAll(/(\d{1,2})\s*\/\s*(\d{1,2})\s*\/\s*(\d{4})/g)].some((m) => `${pad2(+m[1])}/${pad2(+m[2])}/${m[3]}` === ds);
    return (!p.date || dsOk) && (!p.time || tsOk);
  }

  // ===== NHẬN DIỆN POPUP PHIẾU CHĂM SÓC =====
  // Popup "HIS-Thêm phiếu" (danh sách phiếu + nút Sao chép / Tạo mới)
  const LIST_FRAME = { id: 'divDlgThemPhieuifmView', srcKey: 'NTU02D204_ThemPhieu' };
  const GRID_ID = 'grdDanhSach';
  const DEFAULT_SRC_RE = /NTU02D204_ThemPhieu|cham_?soc|chamsoc|phieucs|_PCS/i;
  function findFrameDoc(fr) {
    const cands = [];
    for (const d of allDocs()) {
      d.querySelectorAll('iframe').forEach((f) => {
        const src = f.getAttribute('src') || '';
        if (((fr.id && f.id === fr.id) || (fr.srcKey && src.includes(fr.srcKey))) && visible(f)) cands.push(f);
      });
    }
    for (let i = cands.length - 1; i >= 0; i--) {
      try { const d = cands[i].contentDocument; if (d && d.body && d.defaultView && d.readyState === 'complete') return d; } catch (_) {}
    }
    return null;
  }
  let lastCopyDoc = null; // popup Copy phiếu của lần trước (không dùng lại)
  // Popup con "Copy phiếu" hiện ra sau khi bấm 📋 Sao chép (Giờ:Phút + ngày Bắt đầu/Kết thúc + Lưu)
  const COPY_FRAME = { id: 'divDlgNTU02D208ifmView', srcKey: 'NTU02D208_ThemPhieuCopy' };
  // Document chứa lưới danh sách phiếu & nút Sao chép
  const hasListUI = (d) => !!(d && d.getElementById(GRID_ID) && (d.getElementById('btnCopy') || d.getElementById('tcDSPhieu')));
  const findListDoc = () => {
    const d = findFrameDoc(LIST_FRAME);
    if (d) return d;
    const all = allDocs().filter((x) => x !== document && x.defaultView && frameVisible(x) && hasListUI(x));
    return all.length ? all[all.length - 1] : null;
  };
  const srcKeyOf = (src) => {
    const s = String(src || '');
    const m = /func=[^&]*?([A-Za-z0-9_]+)(?:&|$)/.exec(s) || /\/([A-Za-z0-9_]+)(?:\.jsp)?(?:\?|$)/.exec(s);
    return m ? m[1] : s.split('?')[0];
  };
  function frameInfoOf(doc) {
    const fe = doc && doc.defaultView && doc.defaultView.frameElement;
    if (!fe) return null; // ô nằm ngay trên trang chính
    return { id: fe.id || '', srcKey: srcKeyOf(fe.getAttribute('src') || fe.src) };
  }
  // Trả về document của popup Phiếu chăm sóc ĐANG HIỂN THỊ (lấy cái mở sau cùng)
  function findPopupDoc() {
    const cfg = readJSON(K_CFG, {});
    const fr = cfg.frame;
    if (fr === null && cfg.time1) return document; // đã cấu hình: form nằm ngay trang chính
    if (fr) { const d = findFrameDoc(fr); if (d) return d; }
    { const d = findListDoc(); if (d && !fr) return d; }
    const cands = [];
    for (const d of allDocs()) {
      d.querySelectorAll('iframe').forEach((f) => {
        const src = f.getAttribute('src') || '';
        const hit = fr ? ((fr.id && f.id === fr.id) || (fr.srcKey && src.includes(fr.srcKey))) : DEFAULT_SRC_RE.test(src) || DEFAULT_SRC_RE.test(f.id);
        if (hit && visible(f)) cands.push(f);
      });
    }
    for (let i = cands.length - 1; i >= 0; i--) {
      try { const d = cands[i].contentDocument; if (d && d.body && d.readyState === 'complete') return d; } catch (_) {}
    }
    return null;
  }

  // ===== TÌM Ô / NÚT THEO MÔ TẢ ĐÃ LƯU =====
  // mô tả: { id, name, text }
  function findByDesc(doc, desc, kind) {
    if (!doc || !desc) return null;
    if (desc.id) {
      const el = doc.getElementById(desc.id);
      if (el) return el;
    }
    if (desc.name) {
      const el = doc.querySelector(`[name="${cssEsc(desc.name)}"]`);
      if (el) return el;
    }
    if (kind === 'btn' && desc.text) return findButtonByText(doc, [desc.text]);
    return null;
  }
  function findButtonByText(doc, texts) {
    const wants = texts.map(stripVN);
    let best = null;
    for (const n of doc.querySelectorAll('button, a, input[type=button], input[type=submit], span.btn, div.btn')) {
      if (!visible(n)) continue;
      const t = stripVN(n.value || n.textContent);
      if (!t) continue;
      const exact = wants.includes(t);
      const near = wants.some((w) => t.startsWith(w) && t.length <= w.length + 3);
      if (exact) return n;
      if (near && !best) best = n;
    }
    return best;
  }
  const THEM_IDS = ['btnThem', 'btnThemMoi', 'btnAdd', 'btnTaoMoi', 'btnNew', 'btnThemPhieu'];
  const LUU_IDS = ['btnLuu', 'btnSave', 'btnLuuPhieu', 'btnGhi'];
  function findThemBtn(doc) {
    const cfg = readJSON(K_CFG, {});
    if (cfg.btnThem) { const b = findByDesc(doc, cfg.btnThem, 'btn'); if (b) return b; }
    for (const id of THEM_IDS) { const b = doc.getElementById(id); if (b && visible(b)) return b; }
    return findButtonByText(doc, ['thêm mới', 'thêm', 'tạo mới', 'thêm phiếu']);
  }
  function findLuuBtn(doc) {
    const cfg = readJSON(K_CFG, {});
    if (cfg.btnLuu) { const b = findByDesc(doc, cfg.btnLuu, 'btn'); if (b) return b; }
    for (const id of LUU_IDS) { const b = doc.getElementById(id); if (b && visible(b)) return b; }
    return findButtonByText(doc, ['lưu', 'ghi', 'lưu phiếu']);
  }
  const TIME_ID_RE = /THOIGIAN|NGAYGIO|NGAYCHAMSOC|GIOCHAMSOC|NGAYTHUCHIEN|NGAY_?TAO|NGAYLAP|NGAYCS|TGCS/i;
  const DT_RE = /\d{1,2}\/\d{1,2}\/\d{4}\s+\d{1,2}:\d{2}|\d{1,2}:\d{2}(:\d{2})?\s+\d{1,2}\/\d{1,2}\/\d{4}/;
  function findTimeFields(doc) {
    const cfg = readJSON(K_CFG, {});
    if (cfg.time1) {
      return { t1: findByDesc(doc, cfg.time1, 'fld'), t2: cfg.time2 ? findByDesc(doc, cfg.time2, 'fld') : null };
    }
    const inputs = [...doc.querySelectorAll('input')].filter((e) => !/^(hidden|checkbox|radio|button|submit)$/i.test(e.type) && !/^gs_/i.test(e.id) && !e.closest('.ui-jqgrid'));
    const byId = inputs.find((e) => TIME_ID_RE.test(e.id || e.name || '') && visible(e));
    const byVal = inputs.find((e) => DT_RE.test(e.value) && visible(e));
    return { t1: byId || byVal || null, t2: null };
  }

  // ===== LƯỚI DANH SÁCH PHIẾU (#grdDanhSach) =====
  const rowText = (tr) => [...tr.querySelectorAll('td')].filter((td) => !td.querySelector('input[type=checkbox]'))
    .map((td) => (td.textContent || '').replace(/\s+/g, ' ').trim()).filter(Boolean).join(' | ');
  // Chỉ các ô đang hiển thị (bỏ cột ẩn chứa mã/ID) — dùng để hiện cho người dùng
  const cellVisible = (td) => {
    try {
      const st = td.ownerDocument.defaultView.getComputedStyle(td);
      return st.display !== 'none' && st.visibility !== 'hidden' && td.offsetWidth > 0;
    } catch (_) { return true; }
  };
  const rowLabel = (tr) => [...tr.querySelectorAll('td')]
    .filter((td) => !td.querySelector('input[type=checkbox]') && cellVisible(td))
    .map((td) => (td.textContent || '').replace(/\s+/g, ' ').trim()).filter(Boolean).join(' | ') || rowText(tr);
  // Ô tick chọn dòng của jqGrid (không nhầm với checkbox của cột dữ liệu)
  const rowCb = (r) => r.querySelector('input.cbox, input[id^="jqg_"], td[aria-describedby$="_cb"] input[type=checkbox]')
    || r.querySelector('input[type=checkbox]');
  const gridApi = (doc) => {
    const g = doc.getElementById(GRID_ID);
    const $ = g && jq(g);
    if (!$ || !$.fn || !$.fn.jqGrid) return null;
    try { if (!$(g).jqGrid('getGridParam', 'colModel')) return null; } catch (_) { return null; }
    return { g, $ };
  };
  // Chỉ lấy dòng của lưới Danh sách phiếu (popup có thể có lưới khác ở tab khác)
  const gridRows = (doc) => {
    const g = doc.getElementById(GRID_ID);
    return [...(g || doc).querySelectorAll('tr.jqgrow')];
  };
  function selectedGridRows(doc) {
    const api = gridApi(doc);
    let ids = null;
    if (api) {
      try {
        const ms = api.$(api.g).jqGrid('getGridParam', 'multiselect');
        const v = api.$(api.g).jqGrid('getGridParam', ms ? 'selarrrow' : 'selrow');
        ids = (Array.isArray(v) ? v : (v ? [v] : [])).map(String);
      } catch (_) { ids = null; }
    }
    return gridRows(doc).filter((r) => {
      if (ids) return ids.includes(String(r.id));
      const cb = rowCb(r);
      return cb ? cb.checked : (r.classList.contains('ui-state-highlight') || r.getAttribute('aria-selected') === 'true');
    });
  }
  function showListTab(doc) {
    const tab = doc.querySelector('#tabdsp');
    if (tab && !visible(doc.getElementById(GRID_ID) || tab)) clickEl(tab.querySelector('a') || tab);
    else if (tab) clickEl(tab.querySelector('a') || tab);
  }
  // Bỏ chọn hết rồi chọn đúng 1 dòng (dùng API jqGrid của HIS nếu có)
  // Bỏ chọn các dòng khác rồi chọn đúng 1 dòng; chờ HIS cập nhật xong mới kiểm tra
  async function selectOnlyRow(doc, tr) {
    const want = rowText(tr);
    const target = () => gridRows(doc).find((r) => rowText(r) === want) || tr;
    const ok = () => { const sel = selectedGridRows(doc); return sel.length === 1 && rowText(sel[0]) === want; };
    const settle = async () => { for (let k = 0; k < 24; k++) { await sleep(50); if (ok()) return true; } return false; };
    const domToggle = (r, on) => {
      const cb = rowCb(r);
      if (cb) {
        if (cb.checked !== on) cb.click();
        if (cb.checked !== on) { cb.checked = on; cb.dispatchEvent(new Event('change', { bubbles: true })); }
      } else if (on) clickEl(r.querySelector('td') || r);
      if (!on) { r.classList.remove('ui-state-highlight'); r.setAttribute('aria-selected', 'false'); }
    };
    for (let attempt = 0; attempt < 3; attempt++) {
      // Cách 1: API jqGrid — xoá hết lựa chọn rồi chọn 1 dòng
      const api = gridApi(doc);
      if (api) {
        try {
          api.$(api.g).jqGrid('resetSelection');
          const t = target();
          if (t.id) api.$(api.g).jqGrid('setSelection', t.id, true);
        } catch (_) {}
        if (await settle()) return true;
      }
      // Cách 2: thao tác ô tick như người dùng
      const t = target();
      selectedGridRows(doc).forEach((r) => { if (r !== t) domToggle(r, false); });
      gridRows(doc).forEach((r) => { if (r !== t && rowCb(r) && rowCb(r).checked) domToggle(r, false); });
      if (!selectedGridRows(doc).includes(t)) domToggle(t, true);
      if (await settle()) return true;
    }
    const sel = selectedGridRows(doc);
    log(`  ⚠ Lưới đang chọn ${sel.length} dòng: ${sel.slice(0, 3).map((r) => rowLabel(r).slice(0, 60)).join(' ; ')}`);
    return false;
  }
  const rowCells = (tr) => [...tr.querySelectorAll('td')].filter((td) => !td.querySelector('input[type=checkbox]'))
    .map((td) => (td.textContent || '').replace(/\s+/g, ' ').trim()).filter(Boolean);
  // Ô "đặc trưng" của phiếu nguồn: mã/ID dài, không trùng với dòng nào khác lúc chọn (bỏ qua STT vì STT đổi khi thêm phiếu)
  function rowKeys(doc, tr) {
    const others = gridRows(doc).filter((r) => r !== tr).map(rowCells);
    return rowCells(tr).filter((c) => c.length >= 5 && !others.some((o) => o.includes(c)));
  }
  // Tìm lại phiếu nguồn sau khi lưới tải lại (STT/thứ tự có thể đổi)
  function findSourceRow(doc, snap) {
    const rows = gridRows(doc);
    const exact = rows.find((r) => rowText(r) === snap.srcRowText);
    if (exact) return exact;
    const keys = snap.srcKeys || [];
    const srcT = snap.sourceTime ? new Date(snap.sourceTime) : null;
    let best = null, bestScore = 0;
    for (const r of rows) {
      const cells = rowCells(r);
      let score = keys.filter((k) => cells.includes(k)).length * 10;
      if (srcT && valueMatches(cells.join(' | '), srcT, { date: true, time: true })) score += 5;
      if (score > bestScore) { best = r; bestScore = score; }
    }
    if (best && bestScore >= 10) return best;
    if (snap.srcRowId) { const r = rows.find((x) => x.id === snap.srcRowId); if (r && bestScore === 0 && !keys.length) return r; }
    return null;
  }
  function findRowByText(doc, text) {
    return gridRows(doc).find((tr) => rowText(tr) === text) || null;
  }
  // Có dòng nào trên lưới mang đúng ngày + giờ:phút này không
  // Ưu tiên ô chứa đúng cặp "dd/MM/yyyy HH:mm" (lưới có thể có thêm ngày tạo/ngày sửa ở cột khác)
  const PAIR_RE = /(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})/g;
  function rowPairs(tr) {
    return [...rowText(tr).matchAll(PAIR_RE)].map((m) => `${pad2(+m[1])}/${pad2(+m[2])}/${m[3]} ${pad2(+m[4])}:${m[5]}`);
  }
  function rowWithTime(doc, d) {
    const key = `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
    const rows = gridRows(doc);
    return rows.find((tr) => rowPairs(tr).includes(key)) ||
      rows.find((tr) => !rowPairs(tr).length && valueMatches(rowText(tr), d, { date: true, time: true })) || null;
  }

  // ===== GHI NHỚ PHIẾU NGUỒN =====
  const SKIP_TYPES = /^(hidden|button|submit|reset|file|image|password)$/i;
  const descOf = (e) => ({ id: e.id || '', name: e.getAttribute('name') || '' });
  function snapshotForm(doc) {
    const { t1, t2 } = findTimeFields(doc);
    if (!t1) throw new Error('Không tìm thấy ô Ngày giờ của phiếu. Bấm "🎯 Ô Ngày giờ" rồi bấm vào ô thời gian trên phiếu để chỉ cho script.');
    const fields = [];
    const seenRadio = new Set();
    for (const e of doc.querySelectorAll('input, textarea, select')) {
      if (e === t1 || e === t2) continue;
      const type = (e.type || '').toLowerCase();
      if (SKIP_TYPES.test(type)) continue;
      if (!e.id && !e.getAttribute('name')) continue;
      if (e.disabled || e.readOnly) continue;
      if (/^gs_/i.test(e.id) || e.closest('.ui-jqgrid, .ui-jqgrid-htable, .ui-search-toolbar')) continue; // ô lọc lưới
      if (type === 'radio') {
        const nm = e.getAttribute('name') || e.id;
        if (!e.checked || seenRadio.has(nm)) continue;
        seenRadio.add(nm);
        fields.push(Object.assign(descOf(e), { tag: 'radio', value: e.value, checked: true }));
        continue;
      }
      if (type === 'checkbox') {
        fields.push(Object.assign(descOf(e), { tag: 'checkbox', checked: !!e.checked }));
        continue;
      }
      if (e.tagName === 'SELECT') {
        if (e.multiple) continue;
        const opt = e.options[e.selectedIndex];
        if (!e.value) continue;
        fields.push(Object.assign(descOf(e), { tag: 'select', value: e.value, text: opt ? opt.textContent.trim() : '' }));
        continue;
      }
      if (!String(e.value || '').trim()) continue; // ô trống: để HIS tự điền mặc định
      fields.push(Object.assign(descOf(e), { tag: e.tagName.toLowerCase(), value: e.value }));
    }
    const t1Val = t1.value, t2Val = t2 ? t2.value : '';
    let sourceTime = parseVNDateTime(t1Val + ' ' + t2Val);
    if (!sourceTime && t2) {
      // ô 1 chỉ có giờ, ô 2 có ngày (hoặc ngược lại)
      sourceTime = parseVNDateTime(t2Val + ' ' + t1Val);
    }
    return {
      savedAt: Date.now(),
      frame: frameInfoOf(doc),
      fields,
      time1: descOf(t1), time1Sample: t1Val,
      time2: t2 ? descOf(t2) : null, time2Sample: t2Val,
      sourceTime: sourceTime ? sourceTime.getTime() : null
    };
  }

  // ===== ĐIỀN PHIẾU MỚI =====
  function pickOption(sel, value, text) {
    const opts = [...sel.options];
    return opts.find((o) => o.value === value) ||
      (text ? opts.find((o) => stripVN(o.textContent) === stripVN(text)) : null);
  }
  async function applySnapshot(doc, snap) {
    const miss = [];
    let ok = 0;
    const order = { select: 0, radio: 1, checkbox: 1, input: 2, textarea: 2 };
    const list = snap.fields.slice().sort((a, b) => (order[a.tag] ?? 3) - (order[b.tag] ?? 3));
    for (const f of list) {
      if (stopFlag) throw new Error('Đã dừng theo yêu cầu');
      let el = null;
      if (f.tag === 'radio') {
        const nm = f.name || f.id;
        el = [...doc.querySelectorAll(`input[type=radio][name="${cssEsc(nm)}"]`)].find((r) => r.value === f.value) || (f.id ? doc.getElementById(f.id) : null);
      } else {
        el = findByDesc(doc, f, 'fld');
      }
      if (!el) { miss.push(f.id || f.name); continue; }
      if (f.tag === 'radio' || f.tag === 'checkbox') {
        if (el.checked !== f.checked) { el.click(); if (el.checked !== f.checked) { el.checked = f.checked; el.dispatchEvent(new el.ownerDocument.defaultView.Event('change', { bubbles: true })); } }
        ok++;
        continue;
      }
      if (f.tag === 'select') {
        const opt = pickOption(el, f.value, f.text);
        if (!opt) { miss.push((f.id || f.name) + ' (không có lựa chọn "' + (f.text || f.value) + '")'); continue; }
        if (el.value !== opt.value) { setValue(el, opt.value); await waitIdle(doc, 1500); }
        ok++;
        continue;
      }
      if (el.value !== f.value) setValue(el, f.value);
      ok++;
    }
    return { ok, miss };
  }
  async function setTimeFields(doc, snap, when) {
    const t1 = findByDesc(doc, snap.time1, 'fld');
    if (!t1) throw new Error('Phiếu mới không có ô Ngày giờ (' + (snap.time1.id || snap.time1.name) + ').');
    const p1 = detectPattern(snap.time1Sample);
    const items = [[t1, p1]];
    if (snap.time2) {
      const t2 = findByDesc(doc, snap.time2, 'fld');
      if (!t2) throw new Error('Phiếu mới không có ô Giờ (' + (snap.time2.id || snap.time2.name) + ').');
      items.push([t2, detectPattern(snap.time2Sample)]);
    }
    if (await fillTimes(items, when)) {
      try { doc.body.click(); } catch (_) {} // đóng lịch chọn ngày nếu đang bật
      return items.map(([el]) => el.value).join(' | ');
    }
    throw new Error(`Không điền được giờ ${fmtDateTime(when)} — ô giờ đang là "${items.map(([el]) => el.value).join(' | ')}".`);
  }

  // ===== CHỜ KẾT QUẢ SAU KHI BẤM LƯU =====
  const MSG_SEL = '.alertify-message, .alertify-log, .jBox-Notice, .jBox-content, .toast-message, .ui-dialog-content, .modal-body, .bootbox-body';
  function visibleMessages(ignore) {
    const out = [];
    for (const d of allDocs()) {
      if (!frameVisible(d)) continue;
      for (const n of d.querySelectorAll(MSG_SEL)) {
        if (ignore && ignore.has(n)) continue;
        if (!visible(n) || n.querySelector('iframe, input:not([type=button]), textarea, select, table')) continue;
        const t = (n.textContent || '').replace(/\s+/g, ' ').trim();
        if (t && t.length < 400) out.push({ n, t, k: stripVN(t), doc: d });
      }
    }
    return out;
  }
  function okButtonFor(doc) {
    const list = [...doc.querySelectorAll('#alertify-ok, .alertify-button-ok, .bootbox .btn-primary, .modal-footer .btn-primary, .ui-dialog-buttonpane button')].filter(visible);
    return list[0] || null;
  }
  const RE_CONFIRM = /co muon|co chac|xac nhan|ban co dong y/;
  const RE_SUCCESS = /thanh cong|da luu|luu du lieu thanh cong|cap nhat thanh cong|them moi thanh cong/;
  const RE_ERROR = /loi|that bai|khong (the|duoc|hop le|cho phep)|chua (nhap|chon|co)|trung|vuot|phai (nhap|chon|lon|nho)|error|exception|bat buoc/;
  const countRows = (doc) => [...doc.querySelectorAll('tr.jqgrow')].filter((r) => visible(r)).length;

  // doneSig: hàm trả về chữ khi có dấu hiệu lưu xong mà HIS không hiện thông báo (popup đóng, dòng mới lên lưới, ajax xong)
  // → chờ thêm 0,3 giây xem HIS có báo gì không rồi đi tiếp, không đợi hết thời gian
  async function waitSaveResult(doc, rowsBefore, ignore, timeout = 12000, doneSig = null) {
    const t0 = Date.now();
    const confirmed = new WeakSet();
    let sigAt = 0, sigMsg = '';
    while (Date.now() - t0 < timeout) {
      if (stopFlag) throw new Error('Đã dừng theo yêu cầu');
      for (const m of visibleMessages(ignore)) {
        if (RE_CONFIRM.test(m.k) && !confirmed.has(m.n)) {
          confirmed.add(m.n);
          const b = okButtonFor(m.doc);
          if (b) { log('  Hộp xác nhận: "' + m.t.slice(0, 70) + '" → bấm Đồng ý'); clickEl(b); await sleep(150); continue; }
        }
        if (RE_SUCCESS.test(m.k)) {
          const b = okButtonFor(m.doc);
          if (b) clickEl(b);
          return { ok: true, msg: m.t, sure: true };
        }
        if (RE_ERROR.test(m.k)) return { ok: false, msg: m.t };
      }
      if (countRows(doc) > rowsBefore) return { ok: true, msg: 'Lưới phiếu có thêm 1 dòng', sure: true };
      if (nativeMsgs.length) { const m = nativeMsgs[nativeMsgs.length - 1]; return { ok: !RE_ERROR.test(stripVN(m)), msg: m, sure: true }; }
      if (doneSig) {
        if (!sigAt) { const s = doneSig(); if (s) { sigAt = Date.now(); sigMsg = s; } }
        else if (Date.now() - sigAt >= 300) return { ok: true, msg: sigMsg, sure: false };
      }
      await sleep(100);
    }
    return { ok: null, msg: 'Không thấy thông báo lưu và lưới phiếu không tăng dòng' };
  }

  // ===== LỊCH GIỜ CÁC PHIẾU =====
  // ===== 12 Ô GIỜ =====
  // Phiếu xuất phát (ô có giờ đầu tiên theo thứ tự ô) luôn là ngày hôm nay, kể cả giờ đã qua.
  // Các ô sau nối tiếp theo thứ tự ô: giờ nhỏ hơn giờ ô có giờ trước đó thì sang ngày hôm sau, còn lại cùng ngày ô trước.
  const DAY_MS = 24 * 3600 * 1000;
  const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const readSlots = () => { const a = readJSON(K_SLOTS, []); return Array.from({ length: SLOT_N }, (_, i) => String((a && a[i]) || '')); };
  const writeSlots = (a) => writeJSON(K_SLOTS, a);
  const readBatchObj = () => { const o = readJSON(K_BATCH, null); return o && Array.isArray(o.items) ? o : { base: null, items: [] }; };
  const readBatch = () => readBatchObj().items;
  // Ngày gốc giữ theo lượt đang chạy dở (bấm ▶ lại không đổi ngày); chưa có lượt thì lấy hôm nay.
  function planFromSlots(now = new Date()) {
    const slots = readSlots();
    const bo = readBatchObj();
    const base = bo.items.length && bo.base ? bo.base : startOfDay(now);
    const items = [], bad = [], dup = [];
    let day = 0, prev = null;
    slots.forEach((v, i) => {
      if (!v) return;
      const hm = normalizeHM(v);
      if (!hm) { bad.push(i + 1); return; }
      const min = +hm.slice(0, 2) * 60 + +hm.slice(3, 5);
      if (prev) {
        if (min < prev.min) day++;
        else if (min === prev.min) dup.push(`Phiếu ${prev.slot + 1} và Phiếu ${i + 1} (${hm})`);
      }
      const d = new Date(base + day * DAY_MS);
      const t = new Date(d.getFullYear(), d.getMonth(), d.getDate(), Math.floor(min / 60), min % 60, 0, 0).getTime();
      const old = bo.items.find((x) => x.slot === i && x.hm === hm && x.t === t);
      items.push({ slot: i, hm, t, done: !!(old && old.done), verify: !!(old && old.done && old.verify) });
      prev = { slot: i, min };
    });
    return { items, bad, dup, base };
  }

  // ===== 1 PHIẾU THEO CÁCH CỦA HIS: chọn phiếu nguồn → 📋 Sao chép → sửa giờ → Lưu =====
  async function copyOneByHis(snap, when) {
    const listDoc = await waitUntil(findListDoc, 8000, 'popup "HIS-Thêm phiếu" (NTU02D204_ThemPhieu)');
    showListTab(listDoc);
    await waitSoft(() => { const g = listDoc.getElementById(GRID_ID); return g && visible(g); }, 3000);
    await waitIdle(listDoc, 3000);
    if (rowWithTime(listDoc, when)) throw new Error(`Đã có phiếu lúc ${fmtDateTime(when)} trên lưới — dừng để tránh tạo trùng.`);
    const src = await waitUntil(() => findSourceRow(listDoc, snap), 8000, 'dòng phiếu nguồn trên lưới');
    if (!(await selectOnlyRow(listDoc, src))) throw new Error('Không chọn được đúng 1 dòng phiếu nguồn trên lưới (xem dòng ⚠ trong log của panel).');
    const rowsBefore = gridRows(listDoc).length;
    const btnCopy = listDoc.getElementById('btnCopy') || findButtonByText(listDoc, ['sao chép', '📋 sao chép']);
    if (!btnCopy) throw new Error('Không thấy nút "📋 Sao chép" (#btnCopy).');
    const ignore = new Set(visibleMessages().map((m) => m.n));
    clickEl(btnCopy);
    log('  📋 Đã bấm Sao chép trên phiếu nguồn');

    // Chờ popup "Copy phiếu" (NTU02D208_ThemPhieuCopy) hiện ra bên trong popup danh sách
    const copyDoc = await waitUntil(() => {
      const m = visibleMessages(ignore).find((x) => RE_ERROR.test(x.k));
      if (m) throw new Error('HIS báo khi Sao chép: "' + m.t + '"');
      const d = findFrameDoc(COPY_FRAME);
      return d && d !== lastCopyDoc && d.getElementById('txtTime') && d.getElementById('btnLuu') ? d : null;
    }, 12000, 'popup "Copy phiếu" (NTU02D208_ThemPhieuCopy)');
    lastCopyDoc = copyDoc;
    // Chờ HIS điền xong mặc định của popup (ô Bắt đầu có ngày, hết ajax) thay cho nghỉ cố định
    await waitSoft(() => { const b = copyDoc.getElementById('txtTG_BATDAU'); return (!b || !!b.value) && ajaxIdle(copyDoc); }, 1500);

    // Điền Giờ:Phút + ngày Bắt đầu / Kết thúc (sang ngày hôm sau thì ngày tự +1)
    const items = [];
    const elTime = copyDoc.getElementById('txtTime');
    items.push([elTime, { date: false, time: true, sec: false }]);
    for (const id of ['txtTG_BATDAU', 'txtTG_KETTHUC']) {
      const el = copyDoc.getElementById(id);
      if (el) items.push([el, detectPattern(el.value)]);
      else log(`  ⚠ Không thấy ô #${id} trên popup Copy phiếu`);
    }
    if (!(await fillTimes(items, when))) throw new Error(`Không điền được giờ ${fmtDateTime(when)} — đang là: ${items.map(([el]) => '#' + el.id + '="' + el.value + '"').join(', ')}`);
    try { copyDoc.body.click(); } catch (_) {} // đóng lịch chọn ngày nếu đang mở
    log(`  ✔ Giờ ${elTime.value} · ${items.slice(1).map(([el]) => el.id.replace('txtTG_', '') + ' ' + el.value).join(' · ')}`);

    const btnLuu = copyDoc.getElementById('btnLuu');
    const ignore2 = new Set(visibleMessages().map((m) => m.n));
    nativeMsgs.length = 0; // không lấy nhầm hộp thoại của lần lưu phiếu chi tiết trước làm kết quả
    const copyGone = () => {
      try { const fe = copyDoc.defaultView && copyDoc.defaultView.frameElement; return !fe || !fe.isConnected || !visible(fe); } catch (_) { return true; }
    };
    clickEl(btnLuu);
    // HIS không hiện thông báo: đi tiếp ngay khi popup Copy đóng hoặc dòng đúng giờ đã lên lưới (không đợi hết 7 giây)
    const res = await waitSaveResult(copyDoc, Number.MAX_SAFE_INTEGER, ignore2, 7000, () => {
      if (copyGone()) return 'Popup Copy phiếu đã đóng';
      const l = findListDoc();
      return l && rowWithTime(l, when) ? 'Dòng đúng giờ đã lên lưới' : null;
    });
    if (res.ok === false) throw new Error(`HIS báo lỗi khi lưu phiếu ${fmtDateTime(when)}: "${res.msg}"`);
    // Popup Copy phiếu còn mở thì bấm Đóng, chờ popup đóng hẳn
    if (!copyGone()) {
      const bc = copyDoc.getElementById('btnClose');
      if (bc) { clickEl(bc); await waitSoft(copyGone, 3000); }
    }

    // Kiểm chứng trên lưới: phải có dòng đúng ngày giờ mới
    const ld = await waitUntil(findListDoc, 8000, 'popup danh sách phiếu');
    showListTab(ld);
    const found = await waitSoft(() => rowWithTime(ld, when), 8000);
    if (found) await waitIdle(ld, 3000); // lưới tải lại xong mới làm bước sau
    if (found) { log(`  💾 Đã lưu phiếu ${fmtDateTime(when)} (thấy trên lưới)`); return; }
    if (res.ok) { log(`  💾 HIS báo "${res.msg}" (chưa thấy dòng ${fmtDateTime(when)} trên trang lưới đang hiện)`); return; }
    throw new Error(`Chưa xác nhận được đã lưu phiếu ${fmtDateTime(when)} (lưới ${rowsBefore} → ${gridRows(ld).length} dòng, không thấy dòng đúng giờ). Kiểm tra lại rồi chạy tiếp.`);
  }

  // ===== CHẠY SAO CHÉP =====
  async function runCopy(batch, onProgress, base) {
    if (running) { note('Đang chạy sao chép, chờ xong hoặc bấm ⛔ Dừng.'); return; }
    const snap = readJSON(K_SNAP, null);
    if (!snap || !snap.fields) { note('Chưa ghi nhớ phiếu nguồn. Mở 1 phiếu chăm sóc rồi bấm "📥 Ghi nhớ phiếu đang mở".'); return; }
    const cfg = readJSON(K_CFG, {});
    const todo = batch.filter((x) => !x.done);
    const markDone = (it) => { it.done = true; writeJSON(K_BATCH, { base, items: batch }); onProgress && onProgress(); };
    running = true; stopFlag = false; runWarns = [];
    let done = 0;
    try {
      if (todo.length) log(`▶ Bắt đầu sao chép ${todo.length} phiếu: ${todo.map((x) => fmtDateTime(new Date(x.t))).join(', ')}`);
      for (let i = 0; i < todo.length; i++) {
        const it = todo[i];
        const when = new Date(it.t);
        if (stopFlag) throw new Error('Đã dừng theo yêu cầu');
        log(`— Phiếu ${it.slot + 1} (${i + 1}/${todo.length}): ${fmtDateTime(when)}`);
        if (snap.mode === 'his') {
          await copyOneByHis(snap, when);
          try {
            const ld = await waitUntil(findListDoc, 8000, 'popup danh sách phiếu');
            if ((await fixDetailAfterCopy(ld, when)) === 'later') it.verify = true;
          } catch (e) {
            if (stopFlag) throw e;
            log(`⚠ Phiếu ${fmtDateTime(when)}: chưa sửa được Ngày tạo/Ngày thực hiện (${e.message}) — kiểm tra lại phiếu này`);
          }
          done++;
          markDone(it);
          { const l = findListDoc(); if (l) await waitIdle(l, 2000); }
          continue;
        }
        const doc = await waitUntil(findPopupDoc, 8000, 'popup Phiếu chăm sóc đang mở');

        // 1. Tạo phiếu trống
        if (!cfg.noThem) {
          const btnThem = findThemBtn(doc);
          if (!btnThem) throw new Error('Không thấy nút "Thêm mới" trong popup. Bấm "🎯 Nút Thêm mới" để chỉ cho script (hoặc tick "Không có nút Thêm").');
          clickEl(btnThem);
          await sleep(150);
          await waitIdle(doc, 3000);
        }
        const doc2 = await waitUntil(findPopupDoc, 8000, 'popup Phiếu chăm sóc sau khi bấm Thêm');

        // 2. Điền nội dung phiếu nguồn
        const r = await applySnapshot(doc2, snap);
        if (r.miss.length) log(`  ⚠ Không thấy ${r.miss.length} ô: ${r.miss.slice(0, 8).join(', ')}${r.miss.length > 8 ? '…' : ''}`);
        // 3. Điền giờ (sau cùng để không bị ô khác làm đổi giờ)
        const shown = await setTimeFields(doc2, snap, when);
        log(`  ✔ Đã điền ${r.ok} ô, giờ phiếu: ${shown}`);

        // 4. Lưu
        const btnLuu = findLuuBtn(doc2);
        if (!btnLuu) throw new Error('Không thấy nút "Lưu" trong popup. Bấm "🎯 Nút Lưu" để chỉ cho script.');
        const ignore = new Set(visibleMessages().map((m) => m.n));
        const rowsBefore = countRows(doc2);
        clickEl(btnLuu);
        const res = await waitSaveResult(doc2, rowsBefore, ignore);
        if (res.ok === false) throw new Error(`HIS báo lỗi khi lưu phiếu ${fmtDateTime(when)}: "${res.msg}"`);
        if (res.ok === null) throw new Error(`Chưa xác nhận được đã lưu phiếu ${fmtDateTime(when)} (${res.msg}). Kiểm tra lại trên lưới rồi chạy tiếp từ giờ này.`);
        done++;
        markDone(it);
        log(`  💾 Đã lưu phiếu ${fmtDateTime(when)} (${res.msg})`);
        await waitIdle(doc2, 2000);
      }
      // Kiểm tra một lượt Ngày tạo / Ngày thực hiện các phiếu đã lưu mà chưa mở lại kiểm tra
      const pend = batch.filter((x) => x.done && x.verify);
      if (pend.length) {
        log(`🔎 Kiểm tra lại Ngày tạo/Ngày thực hiện ${pend.length} phiếu`);
        for (const it of pend) {
          if (stopFlag) throw new Error('Đã dừng theo yêu cầu');
          const when = new Date(it.t);
          try {
            const ld = await waitUntil(findListDoc, 8000, 'popup danh sách phiếu');
            await verifyDetail(ld, when);
          } catch (e) {
            if (stopFlag) throw e;
            log(`⚠ Phiếu ${fmtDateTime(when)}: chưa kiểm tra lại được Ngày tạo/Ngày thực hiện (${e.message}) — kiểm tra tay phiếu này`);
          }
          it.verify = false;
          writeJSON(K_BATCH, { base, items: batch }); onProgress && onProgress();
        }
      }
      const w = runWarns.length;
      running = false;
      if (w) log(`⚠ Xong ${done} phiếu, ${w} cảnh báo: ${runWarns[0]}${w > 1 ? ' (xem thêm ở console F12)' : ''}`);
      else log(`✔ Xong: đã tạo ${done} phiếu chăm sóc — bấm "✔ Xong BN" khi làm bệnh nhân khác.`);
    } catch (e) {
      running = false;
      const nv = batch.filter((x) => x.done && x.verify).length;
      log(`✖ ${e.message} — đã dừng sau ${done} phiếu, bấm ▶ để chạy tiếp (ô có ✔ sẽ bỏ qua${nv ? `, ${nv} phiếu chưa kiểm tra lại Ngày tạo/Ngày thực hiện sẽ được kiểm tra` : ''}).`);
    } finally {
      running = false;
    }
  }

  // Trong phiếu chi tiết (#content_CTPhieu): Ngày tạo + Ngày thực hiện = giờ của phiếu sao chép
  const DETAIL_TIME_IDS = [['datepicker_TGTP', 'Ngày tạo'], ['datepicker_TGTH', 'Ngày thực hiện']];
  async function fillDetailTimes(doc, when) {
    const items = [];
    for (const [id, name] of DETAIL_TIME_IDS) {
      const el = await waitUntil(() => doc.getElementById(id), 4000, `ô ${name} (#${id})`).catch(() => null);
      if (!el) { log(`  ⚠ Không thấy ô ${name} (#${id}) trong phiếu — bỏ qua`); continue; }
      const pt = el.value ? detectPattern(el.value) : { date: true, time: true, sec: true, timeFirst: false };
      items.push([el, pt, name]);
    }
    if (!items.length) return { found: false, changed: false };
    const changed = items.some(([el, pt]) => !valueMatches(el.value, when, pt));
    if (!(await fillTimes(items, when))) {
      throw new Error(`Không điền được ${items.map(([el, , n]) => n + '="' + el.value + '"').join(', ')} = ${fmtDateTime(when)} — dừng, chưa ký.`);
    }
    try { doc.body.click(); } catch (_) {} // đóng lịch chọn ngày nếu đang mở
    log(`  🕘 ${items.map(([el, , n]) => n + ' ' + el.value).join(' · ')}${changed ? ' (đã sửa)' : ' (đã đúng)'}`);
    return { found: true, changed };
  }
  // Tự bấm OK cho alert/confirm gốc (chỉ trong lúc lưu), ghi nội dung vào log
  const nativeMsgs = [];
  function autoAcceptNative() {
    nativeMsgs.length = 0;
    const wins = new Set([window]);
    try { wins.add(unsafeWindow); } catch (_) {}
    allDocs().forEach((d) => { if (d.defaultView) wins.add(d.defaultView); });
    const bak = [];
    wins.forEach((w) => {
      try {
        bak.push([w, w.alert, w.confirm]);
        w.alert = (m) => { nativeMsgs.push(String(m || '')); log(`  ☑ Hộp thoại: "${String(m || '').slice(0, 70)}" → OK`); };
        w.confirm = (m) => { nativeMsgs.push(String(m || '')); log(`  ☑ Xác nhận: "${String(m || '').slice(0, 70)}" → OK`); return true; };
      } catch (_) {}
    });
    return () => bak.forEach(([w, a, c]) => { try { w.alert = a; w.confirm = c; } catch (_) {} });
  }
  // Bấm OK mọi hộp thoại HIS mới hiện (sau khi lưu) để quay lại danh sách phiếu
  async function closeNewDialogs(ignore) {
    for (let k = 0; k < 10; k++) {
      const ms = visibleMessages(ignore);
      if (!ms.length) { await sleep(200); if (!visibleMessages(ignore).length) return; continue; }
      for (const m of ms) {
        const b = okButtonFor(m.doc);
        if (b) { log(`  ☑ Hộp thoại: "${m.t.slice(0, 70)}" → OK`); clickEl(b); }
        ignore.add(m.n);
      }
      await sleep(400);
    }
  }
  // Nút "Lưu" (không ký) trong phiếu chi tiết
  function findDetailSaveBtn(doc) {
    const ok = (n) => n && visible(n) && !/\bky\b|\bin\b/.test(stripVN(n.value || n.textContent).replace(/[^a-z ]/g, ' ').trim());
    // HIS: #btnLuu "💾 Lưu phiếu"
    for (const id of ['btnLuu', 'btnLuuPhieu', 'btnSave', 'btnLUU']) { const b = doc.getElementById(id); if (ok(b)) return b; }
    for (const n of doc.querySelectorAll('button, input[type=button], input[type=submit], a.btn')) {
      const t = stripVN(n.value || n.textContent).replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
      if (/^luu( phieu)?$/.test(t) && visible(n)) return n;
    }
    return null;
  }
  // Ô Ngày tạo / Ngày thực hiện trong tab chi tiết đã đúng giờ phiếu chưa
  function detailMatches(doc, when) {
    const els = DETAIL_TIME_IDS.map(([id]) => doc.getElementById(id)).filter(Boolean);
    return els.length > 0 && els.every((el) => el.value && valueMatches(el.value, when, detectPattern(el.value)));
  }
  // Mở (hoặc mở lại) phiếu ở tab chi tiết và chờ HIS tải xong dữ liệu của đúng phiếu này.
  // Xóa trắng tạm 2 ô giờ (chỉ trên màn hình, không lưu) → ô có giá trị trở lại nghĩa là HIS đã tải phiếu mới.
  async function openDetail(listDoc, when) {
    showListTab(listDoc);
    await waitIdle(listDoc, 3000);
    const row = await waitUntil(() => rowWithTime(listDoc, when), 8000, `phiếu ${fmtDateTime(when)} trên lưới`);
    DETAIL_TIME_IDS.forEach(([id]) => { const e = listDoc.getElementById(id); if (e) e.value = ''; });
    if (!(await selectOnlyRow(listDoc, row))) throw new Error(`Không chọn được phiếu ${fmtDateTime(when)} trên lưới.`);
    await waitIdle(listDoc, 3000);
    const tab = listDoc.getElementById('tcctp');
    if (!tab) throw new Error('Không thấy tab phiếu chi tiết (#tcctp).');
    clickEl(tab.querySelector('a') || tab);
    await waitUntil(() => DETAIL_TIME_IDS.some(([id]) => { const e = listDoc.getElementById(id); return e && visible(e); }), 10000, 'ô Ngày tạo/Ngày thực hiện trong phiếu');
    try {
      await waitUntil(() => DETAIL_TIME_IDS.every(([id]) => { const e = listDoc.getElementById(id); return !e || !!e.value; }), 10000, 'dữ liệu phiếu trong tab chi tiết');
    } catch (e) {
      if (stopFlag) throw e;
      log('  ⚠ Tab chi tiết chưa tải lại dữ liệu sau 10 giây — vẫn điền giờ');
    }
    await waitIdle(listDoc, 3000); // HIS tải xong hết dữ liệu phiếu (thay cho nghỉ cố định 1 giây)
  }
  async function saveDetail(listDoc) {
    const btn = findDetailSaveBtn(listDoc);
    if (!btn) throw new Error('Không thấy nút Lưu (không ký) trong phiếu chi tiết.');
    const ignore = new Set(visibleMessages().map((m) => m.n));
    // Hộp thoại OK sau khi lưu: nếu là alert/confirm gốc của trình duyệt thì tự bấm OK
    const restore = autoAcceptNative();
    const aw = ajaxWatch(listDoc);
    let res;
    try {
      clickEl(btn);
      // HIS không hiện thông báo: đi tiếp khi HIS đã trả lời lệnh lưu (không đợi hết 8 giây)
      res = await waitSaveResult(listDoc, Number.MAX_SAFE_INTEGER, ignore, 8000, () => (aw.done() ? 'HIS đã xử lý xong lệnh lưu' : null));
      if (res.ok === null && nativeMsgs.length) res = { ok: !RE_ERROR.test(stripVN(nativeMsgs[nativeMsgs.length - 1])), msg: nativeMsgs[nativeMsgs.length - 1], sure: true };
      await closeNewDialogs(ignore);
    } finally { aw.stop(); restore(); }
    if (res.ok === false) log(`  ⚠ Lưu Ngày tạo/Ngày thực hiện lỗi: "${res.msg}"`);
    else log(`  💾 Đã lưu Ngày tạo/Ngày thực hiện${res.ok ? ' (' + res.msg.slice(0, 50) + ')' : ''}`);
    await waitIdle(listDoc, 2000);
    return res;
  }
  // Ngay sau khi sao chép: mở phiếu mới → sửa Ngày tạo / Ngày thực hiện → Lưu (không ký).
  // Lưu xong (HIS báo thành công hoặc đã trả lời lệnh lưu) → không mở lại ngay, để kiểm tra một lượt sau khi chạy xong ('later').
  // Lưu báo lỗi hoặc không rõ kết quả → mở lại kiểm tra ngay; chưa đúng thì sửa & lưu lại tối đa 2 lần.
  const DETAIL_MAX_SAVE = 3; // 1 lần đầu + 2 lần sửa lại
  async function fixDetailAfterCopy(listDoc, when) {
    for (let k = 0; k <= DETAIL_MAX_SAVE; k++) {
      if (stopFlag) throw new Error('Đã dừng theo yêu cầu');
      await openDetail(listDoc, when);
      if (detailMatches(listDoc, when)) {
        log(`  🕘 Ngày tạo/Ngày thực hiện đúng ${fmtDateTime(when)}${k ? ' (đã kiểm tra sau khi tải lại)' : ''}`);
        return 'ok';
      }
      if (k === DETAIL_MAX_SAVE) break;
      if (k > 0) log(`  ↻ Tải lại thấy chưa đúng giờ — sửa lại lần ${k}`);
      await fillDetailTimes(listDoc, when);
      const res = await saveDetail(listDoc);
      if (res.ok === true) { log(`  ⏭ Phiếu ${fmtDateTime(when)}: kiểm tra lại Ngày tạo/Ngày thực hiện sau khi chạy xong`); return 'later'; }
      log(`  ↻ ${res.ok === false ? 'Lưu báo lỗi' : 'Chưa rõ kết quả lưu'} — mở lại phiếu kiểm tra ngay`);
    }
    const now = DETAIL_TIME_IDS.map(([id, n]) => { const e = listDoc.getElementById(id); return e ? `${n} ${e.value}` : ''; }).filter(Boolean).join(', ');
    log(`⚠ Phiếu ${fmtDateTime(when)}: sau 2 lần sửa lại vẫn chưa đúng giờ (${now}) — kiểm tra tay phiếu này`);
    return 'bad';
  }
  // Lưới có sẵn cột Ngày tạo + Ngày thực hiện thì đọc ngay trên lưới, khỏi mở phiếu.
  // true = cả 2 cột đúng giờ; false/null = không chắc → mở phiếu kiểm tra như thường
  function gridDetailCheck(doc, tr, when) {
    const api = gridApi(doc);
    if (!api || !tr || !tr.id) return null;
    let cm, data;
    try { cm = api.$(api.g).jqGrid('getGridParam', 'colModel') || []; data = api.$(api.g).jqGrid('getRowData', tr.id) || {}; } catch (_) { return null; }
    const names = cm.map((c) => String(c.name || ''));
    const tp = names.filter((n) => /TGTP|NGAY_?TAO|THOIGIAN_?TAO/i.test(n));
    const th = names.filter((n) => /TGTH|NGAY_?THUC_?HIEN|THOIGIAN_?THUC_?HIEN/i.test(n));
    if (!tp.length || !th.length) return null;
    const hit = (list) => list.some((n) => {
      const v = String(data[n] || '').replace(/<[^>]*>/g, ' ');
      return /\d{1,2}:\d{2}/.test(v) && /\d{4}/.test(v) && valueMatches(v, when, { date: true, time: true });
    });
    return hit(tp) && hit(th);
  }
  // Kiểm tra một lượt sau khi chạy xong: phiếu nào chưa đúng giờ thì sửa & lưu lại (tối đa 2 lần), có báo trong log
  const SWEEP_MAX_FIX = 2;
  async function verifyDetail(listDoc, when) {
    showListTab(listDoc);
    await waitIdle(listDoc, 3000);
    const row = rowWithTime(listDoc, when);
    if (row && gridDetailCheck(listDoc, row, when) === true) {
      log(`  🕘 ${fmtDateTime(when)}: Ngày tạo/Ngày thực hiện đúng (đọc trên lưới)`);
      return true;
    }
    for (let k = 0; k <= SWEEP_MAX_FIX; k++) {
      if (stopFlag) throw new Error('Đã dừng theo yêu cầu');
      await openDetail(listDoc, when);
      if (detailMatches(listDoc, when)) {
        log(`  🕘 ${fmtDateTime(when)}: Ngày tạo/Ngày thực hiện đúng${k ? ' (sau khi sửa lại)' : ''}`);
        return true;
      }
      if (k === SWEEP_MAX_FIX) break;
      log(`  ↻ ${fmtDateTime(when)}: Ngày tạo/Ngày thực hiện chưa đúng — sửa lại lần ${k + 1}`);
      await fillDetailTimes(listDoc, when);
      await saveDetail(listDoc);
    }
    const now = DETAIL_TIME_IDS.map(([id, n]) => { const e = listDoc.getElementById(id); return e ? `${n} ${e.value}` : ''; }).filter(Boolean).join(', ');
    log(`⚠ Phiếu ${fmtDateTime(when)}: sửa lại 2 lần vẫn chưa đúng giờ (${now}) — kiểm tra tay phiếu này`);
    return false;
  }

  // ===== XONG 1 BỆNH NHÂN: ĐÓNG POPUP "HIS-Thêm phiếu", XÓA PHIẾU NGUỒN =====
  async function finishPatient() {
    const ld = findListDoc();
    if (ld) {
      const fe = ld.defaultView && ld.defaultView.frameElement;
      const box = fe && fe.closest('.jBox-wrapper, [id^="jBoxID"], .ui-dialog');
      const btn = (box && box.querySelector('.jBox-closeButton, .ui-dialog-titlebar-close')) ||
        ld.getElementById('btnClose') || ld.getElementById('btn_Close') || findButtonByText(ld, ['đóng']);
      if (btn) { clickEl(btn); await sleep(600); }
      if (findListDoc()) log('⚠ Chưa tự đóng được popup "HIS-Thêm phiếu" — bạn bấm Đóng giúp.');
    }
    writeJSON(K_SNAP, null);
    writeJSON(K_BATCH, null); // giờ 12 ô giữ nguyên cho bệnh nhân sau, chỉ xóa dấu ✔
    if (panel) {
      renderSnap(); renderSlots(); renderPreview();
    }
    log('👤 Đã xong bệnh nhân này — sẵn sàng bệnh nhân tiếp theo.');
  }

  // ===== DANH SÁCH PHIẾU: KHUNG NGOÀI XUỐNG DƯỚI CÙNG, KHUNG LƯỚI GIỮ TRÊN CÙNG =====
  // Chỉ cuộn khi popup vừa mở hoặc danh sách thay đổi (thêm phiếu / đổi loại phiếu ở #tcDSPhieu), không giành chuột khi bạn tự cuộn
  const scrollSig = new WeakMap();
  // 2 khung cuộn lồng nhau:
  //  - khung NGOÀI (trang tab "📋 Danh sách phiếu") → kéo xuống dưới cùng
  //  - khung TRONG của lưới (#gview_grdDanhSach, phần thân lưới) → giữ trên cùng
  function scrollListToBottom(doc) {
    const grid = doc.getElementById(GRID_ID);
    if (!grid) return;
    const gview = doc.getElementById('gview_' + GRID_ID) || grid.closest('.ui-jqgrid') || grid.parentElement;
    const scrollable = (n) => n.scrollHeight > n.clientHeight + 2 && /(auto|scroll)/.test(doc.defaultView.getComputedStyle(n).overflowY);
    let n = grid.parentElement;
    while (n && n !== doc.body && n !== doc.documentElement) {
      if (scrollable(n)) {
        if (gview.contains(n)) n.scrollTop = 0;          // khung lưới: lên trên cùng
        else n.scrollTop = n.scrollHeight;               // khung ngoài: xuống dưới cùng
      }
      n = n.parentElement;
    }
    const se = doc.scrollingElement || doc.documentElement;
    if (se && se.scrollHeight > se.clientHeight + 2) se.scrollTop = se.scrollHeight;
  }
  function autoScrollLists() {
    for (const d of allDocs()) {
      if (d === document || !d.defaultView || !hasListUI(d) || !frameVisible(d)) continue;
      const rows = gridRows(d).filter(visible);
      const sig = rows.length + '|' + (rows.length ? rowText(rows[rows.length - 1]) : '');
      if (scrollSig.get(d) === sig) continue;
      scrollSig.set(d, sig);
      if (rows.length) setTimeout(() => scrollListToBottom(d), 150);
    }
  }
  setInterval(autoScrollLists, 700);

  // ===== BẤM VÀO 1 PHIẾU TRÊN LƯỚI = CHỌN PHIẾU NGUỒN =====
  function isListDoc(doc) {
    const fe = doc && doc.defaultView && doc.defaultView.frameElement;
    return !!fe && (fe.id === LIST_FRAME.id || String(fe.getAttribute('src') || '').includes(LIST_FRAME.srcKey) || hasListUI(doc));
  }
  function pickSourceRow(tr) {
    const txt = rowText(tr);
    if (!txt) return;
    const t = parseVNDateTime(txt);
    writeJSON(K_SNAP, { mode: 'his', savedAt: Date.now(), fields: [], srcRowText: txt, srcLabel: rowLabel(tr), srcKeys: rowKeys(tr.ownerDocument, tr), srcRowId: tr.id || '', sourceTime: t ? t.getTime() : null, time1Sample: '', time2Sample: '' });
    log(`📌 Phiếu nguồn: ${rowLabel(tr).slice(0, 120)}`);
    if (panel) {
      panel.style.display = 'flex';
      renderSnap(); renderCfg(); renderSlots(); renderPreview();
    }
  }

  // ===== CHẾ ĐỘ "BẤM ĐỂ CHỈ" Ô GIỜ / NÚT THÊM / NÚT LƯU =====
  let pickKind = null;
  const PICK_LABEL = { time1: 'ô Ngày giờ', time2: 'ô Giờ (tách riêng)', btnThem: 'nút Thêm mới', btnLuu: 'nút Lưu' };
  function bindPick(doc) {
    if (!doc || doc.__pcsPick) return;
    doc.__pcsPick = true;
    doc.addEventListener('click', (e) => {
      if (!pickKind) return;
      if (panel && panel.contains(e.target)) return;
      const isBtn = pickKind === 'btnThem' || pickKind === 'btnLuu';
      const el = isBtn
        ? e.target.closest('button, a, input[type=button], input[type=submit], .btn, [onclick], img, i')
        : e.target.closest('input, textarea');
      if (!el) return;
      e.preventDefault();
      e.stopPropagation();
      const cfg = readJSON(K_CFG, {});
      const desc = descOf(el);
      if (isBtn) desc.text = (el.value || el.textContent || el.title || el.alt || '').replace(/\s+/g, ' ').trim().slice(0, 40);
      // Nút nằm trong 1 dòng lưới → nhớ theo cột (id của từng dòng khác nhau)
      const inRow = el.closest('tr.jqgrow');
      if (isBtn && inRow) {
        const td = el.closest('td');
        desc.rowCol = [...inRow.children].indexOf(td);
        desc.tag = el.tagName.toLowerCase();
        desc.id = '';
      }
      cfg[pickKind] = desc;
      if (!isBtn) cfg.frame = frameInfoOf(el.ownerDocument);
      writeJSON(K_CFG, cfg);
      log(`🎯 Đã chọn ${PICK_LABEL[pickKind]}: ${desc.id ? '#' + desc.id : (desc.name || desc.text || '?')}`);
      pickKind = null;
      document.body.style.cursor = '';
      renderCfg();
    }, true);
    // Bấm vào 1 dòng phiếu trong "Danh sách phiếu" → chọn làm phiếu nguồn
    doc.addEventListener('click', (e) => {
      if (pickKind || running || !isListDoc(doc)) return;
      const tr = e.target && e.target.closest ? e.target.closest('tr.jqgrow') : null;
      if (tr) setTimeout(() => pickSourceRow(tr), 150);
    }, true);
  }
  setInterval(() => { allDocs().forEach(bindPick); }, 1000);

  // ===== GIAO DIỆN =====
  let panel = null;
  function injectStyles() {
    if (document.getElementById('pcs-style')) return;
    const st = document.createElement('style');
    st.id = 'pcs-style';
    st.textContent = `
      #pcs-fab { position:fixed; z-index:2147482400; right:14px; bottom:120px; background:#00695c; color:#fff;
        border:2px solid #fff; border-radius:8px; padding:6px 10px; font:bold 12px Arial,sans-serif;
        box-shadow:0 3px 10px rgba(0,0,0,.35); cursor:pointer; user-select:none; }
      #pcs-panel { position:fixed; z-index:2147482450; right:14px; top:60px; width:390px; max-height:88vh;
        background:#fff; border:1px solid #80cbc4; border-radius:8px; box-shadow:0 8px 26px rgba(0,0,0,.35);
        display:none; flex-direction:column; font:12.5px/1.4 Arial,sans-serif; color:#222; }
      #pcs-head { background:#00695c; color:#fff; padding:7px 10px; border-radius:8px 8px 0 0; display:flex;
        justify-content:space-between; align-items:center; cursor:move; font-weight:bold; }
      #pcs-body { padding:8px 10px; overflow-y:auto; display:flex; flex-direction:column; gap:8px; }
      .pcs-card { border:1px solid #cfd8dc; border-radius:6px; padding:7px 9px; background:#f8fafc; }
      .pcs-h { font-weight:bold; color:#00695c; margin-bottom:5px; }
      .pcs-btn { border:none; border-radius:4px; padding:5px 9px; font:bold 12px Arial,sans-serif; cursor:pointer; color:#fff; background:#00897b; }
      .pcs-btn:hover { filter:brightness(1.08); }
      .pcs-btn-light { background:#eceff1; color:#263238; border:1px solid #b0bec5; }
      .pcs-btn-red { background:#c62828; }
      .pcs-btn-blue { background:#1565c0; }
      .pcs-sm { padding:3px 7px; font-size:11px; }
      .pcs-grid { display:grid; grid-template-columns:1fr 1fr; gap:5px; }
      .pcs-row { display:flex; align-items:center; gap:6px; margin-bottom:5px; flex-wrap:wrap; }
      .pcs-row input[type=text], .pcs-row input[type=number] { padding:4px 6px; border:1px solid #90a4ae; border-radius:4px; font:12.5px Arial,sans-serif; }
      .pcs-tag { font-size:11px; color:#37474f; }
      .pcs-ok { color:#1b5e20; font-weight:bold; }
      .pcs-warn { color:#e65100; font-weight:bold; }
      .pcs-slots { display:grid; grid-template-columns:repeat(4, minmax(0, 1fr)); gap:5px 5px; margin-bottom:6px; }
      .pcs-slot { display:flex; align-items:center; gap:1px; min-width:0; border:1px solid #cfd8dc; border-radius:4px; padding:2px 2px; background:#fff; }
      .pcs-slot b { font-size:10.5px; color:#00695c; min-width:13px; }
      .pcs-slot input { width:42px; min-width:0; flex:1 1 auto; padding:2px 1px; border:1px solid #90a4ae; border-radius:3px; font:12px Arial,sans-serif; text-align:center; }
      .pcs-slot input.pcs-bad { border-color:#c62828; background:#ffebee; }
      .pcs-slot.pcs-done { background:#e8f5e9; border-color:#81c784; }
      .pcs-slot .pcs-x1 { border:none; background:none; color:#90a4ae; cursor:pointer; font-size:11px; padding:0 2px; }
      .pcs-slot .pcs-x1:hover { color:#c62828; }
      .pcs-slot .pcs-tick { color:#2e7d32; font-weight:bold; font-size:11px; }
      #pcs-preview { font-size:11.5px; color:#263238; max-height:110px; overflow-y:auto; background:#fff; border:1px solid #e0e0e0; border-radius:4px; padding:4px 6px; }
      #pcs-status { font-size:11.5px; color:#37474f; background:#fafafa; border:1px solid #e0e0e0; border-radius:4px; padding:4px 6px; word-break:break-word; }
      #pcs-status.pcs-st-err { color:#b71c1c; background:#ffebee; border-color:#ef9a9a; font-weight:bold; }
      #pcs-status.pcs-st-ok { color:#1b5e20; background:#e8f5e9; border-color:#a5d6a7; font-weight:bold; }
    `;
    document.head.appendChild(st);
  }

  function makeDraggable(el, handle) {
    const pos = readJSON(K_POS, null);
    if (pos) { el.style.left = Math.max(0, Math.min(pos.x, innerWidth - 120)) + 'px'; el.style.top = Math.max(0, Math.min(pos.y, innerHeight - 60)) + 'px'; el.style.right = 'auto'; }
    handle.addEventListener('mousedown', (e) => {
      if (e.button !== 0 || e.target.tagName === 'BUTTON') return;
      const r = el.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
      const mv = (ev) => { el.style.left = Math.max(0, ev.clientX - dx) + 'px'; el.style.top = Math.max(0, ev.clientY - dy) + 'px'; el.style.right = 'auto'; };
      const up = () => { document.removeEventListener('mousemove', mv); document.removeEventListener('mouseup', up); const r2 = el.getBoundingClientRect(); writeJSON(K_POS, { x: Math.round(r2.left), y: Math.round(r2.top) }); };
      document.addEventListener('mousemove', mv); document.addEventListener('mouseup', up); e.preventDefault();
    });
  }

  const q = (s) => panel.querySelector(s);
  const descText = (d) => d ? (d.id ? '#' + d.id : (d.name ? 'name=' + d.name : (d.text ? '"' + d.text + '"' : '?'))) : '';

  function renderCfg() {
    if (!panel) return;
    const cfg = readJSON(K_CFG, {});
    const doc = findPopupDoc();
    const auto = (label, d, found) => d
      ? `<span class="pcs-ok">${descText(d)}</span>`
      : (found ? `<span class="pcs-tag">tự dò: ${found.id ? '#' + found.id : (found.textContent || found.value || '').trim().slice(0, 20)}</span>` : '<span class="pcs-warn">chưa có</span>');
    const tf = doc ? findTimeFields(doc) : {};
    q('#pcs-cfg-info').innerHTML = `
      Popup: ${doc ? '<span class="pcs-ok">đang mở ✔</span>' : '<span class="pcs-warn">chưa thấy (mở popup Phiếu chăm sóc)</span>'}<br>
      Ô Ngày giờ: ${auto('time1', cfg.time1, tf.t1)}${cfg.time2 ? ' · Ô Giờ: <span class="pcs-ok">' + descText(cfg.time2) + '</span>' : ''}<br>
      Nút Thêm mới: ${cfg.noThem ? '<span class="pcs-tag">(không dùng)</span>' : auto('btnThem', cfg.btnThem, doc && findThemBtn(doc))}
      · Nút Lưu: ${auto('btnLuu', cfg.btnLuu, doc && findLuuBtn(doc))}`;
    q('#pcs-nothem').checked = !!cfg.noThem;
  }
  function renderSnap() {
    const snap = readJSON(K_SNAP, null);
    q('#pcs-snap-info').innerHTML = snap
      ? (snap.mode === 'his'
        ? `<span class="pcs-ok">📌 ${(snap.srcLabel || snap.srcRowText).slice(0, 160).replace(/</g, '&lt;')}</span><br>`
        : `<span class="pcs-ok">Đã ghi nhớ ${snap.fields.length} ô</span> lúc ${new Date(snap.savedAt).toLocaleString('vi-VN')}<br>`) + `
         Giờ phiếu nguồn: <b>${snap.sourceTime ? fmtDateTime(new Date(snap.sourceTime)) : (snap.time1Sample || '?')}</b>`
      : '<span class="pcs-warn">Chưa chọn — bấm vào 1 phiếu trong "📋 Danh sách phiếu".</span>';
  }
  // Chuẩn hoá giờ gõ tắt: 0800 / 800 / 8 / 8h / 8.30 → 08:00, 08:30
  function normalizeHM(v) {
    const s = String(v || '').trim();
    if (!s) return '';
    let m = /^(\d{1,2})\s*[:hH.]\s*(\d{1,2})?$/.exec(s) || /^(\d{1,2})$/.exec(s);
    let h, mi;
    if (m) { h = +m[1]; mi = m[2] ? +m[2] : 0; }
    else if ((m = /^(\d{3,4})$/.exec(s))) { h = +m[1].slice(0, -2); mi = +m[1].slice(-2); }
    else return null;
    if (h > 23 || mi > 59) return null;
    return String(h).padStart(2, '0') + ':' + String(mi).padStart(2, '0');
  }
  function renderSlots() {
    if (!panel) return;
    const slots = readSlots();
    const batch = readBatch();
    panel.querySelectorAll('.pcs-slot').forEach((box) => {
      const i = +box.dataset.i;
      const inp = box.querySelector('input');
      if (document.activeElement !== inp) inp.value = slots[i];
      const hm = normalizeHM(inp.value);
      inp.classList.toggle('pcs-bad', !!inp.value.trim() && !hm);
      const ok = !!hm && batch.some((b) => b.slot === i && b.hm === hm && b.done);
      box.classList.toggle('pcs-done', ok);
      box.querySelector('.pcs-tick').textContent = ok ? '✔' : '';
    });
  }
  function renderPreview() {
    const box = q('#pcs-preview');
    const { items, bad, dup } = planFromSlots();
    const warn = [];
    if (bad.length) warn.push(`Giờ chưa đúng dạng 08:00 ở Phiếu ${bad.join(', ')}`);
    if (dup.length) warn.push('Trùng giờ: ' + dup.join('; '));
    if (!items.length && !bad.length) { box.innerHTML = '<span class="pcs-tag">Chưa có ô nào có giờ.</span>'; return; }
    box.innerHTML = warn.map((w) => `<div class="pcs-warn">⚠ ${w}</div>`).join('') + items.map((it, k) => {
      const d = new Date(it.t);
      return `<div>${k + 1}. Phiếu ${it.slot + 1}: <b>${it.hm}</b> – ${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}${it.done ? ' <span class="pcs-ok">✔ đã tạo</span>' : ''}</div>`;
    }).join('') + `<div class="pcs-tag" style="margin-top:3px;">Tổng ${items.length} phiếu${items.some((x) => x.done) ? ` · còn ${items.filter((x) => !x.done).length} chưa tạo` : ''}</div>`;
  }

  function buildUI() {
    injectStyles();
    const fab = document.createElement('div');
    fab.id = 'pcs-fab';
    fab.textContent = '🩺 Sao chép Phiếu chăm sóc';
    document.body.appendChild(fab);

    panel = document.createElement('div');
    panel.id = 'pcs-panel';
    panel.innerHTML = `
      <div id="pcs-head"><span>🩺 Sao chép Phiếu chăm sóc <span style="font-weight:normal;font-size:11px;color:#b2dfdb;">v${SCRIPT_VER}</span></span>
        <button id="pcs-x" class="pcs-btn pcs-sm pcs-btn-red">✖</button></div>
      <div id="pcs-body">
        <div style="display:none;"><div id="pcs-cfg-info"></div><input id="pcs-nothem" type="checkbox"><button id="pcs-reset"></button></div>
        <div class="pcs-card">
          <div class="pcs-h">① Phiếu nguồn</div>
          <div class="pcs-tag" style="margin-bottom:5px;">Bấm vào phiếu muốn sao chép trong "📋 Danh sách phiếu".</div>
          <div id="pcs-snap-info" class="pcs-tag"></div>
        </div>

        <div class="pcs-card">
          <div class="pcs-h">② Giờ các phiếu mới (tối đa 12)</div>
          <div class="pcs-slots">${Array.from({ length: SLOT_N }, (_, i) => `<div class="pcs-slot" data-i="${i}"><b>${i + 1}</b><input type="text" maxlength="5" placeholder="--:--" autocomplete="off"><span class="pcs-tick"></span><button class="pcs-x1" title="Xóa giờ ô ${i + 1}">✖</button></div>`).join('')}</div>
          <div class="pcs-row" style="justify-content:space-between;">
            <span class="pcs-tag">Gõ 0800 → 08:00 · ô trống bỏ qua</span>
            <button id="pcs-slots-clr" class="pcs-btn pcs-btn-light pcs-sm" title="Xóa giờ cả 12 ô">✖ Xóa cả 12 ô</button>
          </div>
          <div class="pcs-tag" style="margin-bottom:4px;">Ô đầu = hôm nay · ô sau nhỏ hơn ô trước = sang ngày hôm sau.</div>
          <div id="pcs-preview"></div>
        </div>

        <div class="pcs-row" style="justify-content:space-between;margin-bottom:0;">
          <button id="pcs-run" class="pcs-btn">▶ Bắt đầu sao chép</button>
          <button id="pcs-stop" class="pcs-btn pcs-btn-red">⛔ Dừng</button>
          <button id="pcs-done" class="pcs-btn pcs-btn-light" title="Đóng popup, xóa phiếu nguồn để làm bệnh nhân khác">✔ Xong BN</button>
        </div>
        <div id="pcs-status">Sẵn sàng</div>
      </div>`;
    document.body.appendChild(panel);
    makeDraggable(panel, q('#pcs-head'));
    panel.addEventListener('keydown', (e) => e.stopPropagation()); // không kích hoạt phím tắt HIS

    fab.onclick = () => {
      const open = panel.style.display === 'flex';
      panel.style.display = open ? 'none' : 'flex';
      if (!open) { renderCfg(); renderSnap(); renderSlots(); renderPreview(); }
    };
    q('#pcs-x').onclick = () => { panel.style.display = 'none'; };

    panel.querySelectorAll('[data-pick]').forEach((b) => {
      b.onclick = () => {
        pickKind = b.dataset.pick;
        allDocs().forEach(bindPick);
        log(`🎯 Hãy bấm vào ${PICK_LABEL[pickKind]} trên popup Phiếu chăm sóc...`);
      };
    });
    q('#pcs-nothem').onchange = () => { const c = readJSON(K_CFG, {}); c.noThem = q('#pcs-nothem').checked; writeJSON(K_CFG, c); renderCfg(); };
    q('#pcs-reset').onclick = () => {
      writeJSON(K_CFG, {}); renderCfg(); log('↺ Đã xóa cài đặt nhận diện.');
    };

    const setSlot = (i, v) => { const a = readSlots(); a[i] = v; writeSlots(a); };
    panel.querySelectorAll('.pcs-slot').forEach((box) => {
      const i = +box.dataset.i;
      const inp = box.querySelector('input');
      inp.oninput = () => {
        // Gõ đủ 4 số (0800) thì tự đổi thành 08:00
        if (/^\d{4}$/.test(inp.value.trim())) { const n = normalizeHM(inp.value); if (n) inp.value = n; }
        setSlot(i, inp.value.trim()); renderSlots(); renderPreview();
      };
      inp.onblur = () => {
        const n = normalizeHM(inp.value);
        if (n) inp.value = n;
        setSlot(i, inp.value.trim()); renderSlots(); renderPreview();
      };
      inp.onkeydown = (e) => {
        if (e.key !== 'Enter') return;
        const next = panel.querySelector(`.pcs-slot[data-i="${i + 1}"] input`);
        if (next) next.focus(); else inp.blur();
      };
      box.querySelector('.pcs-x1').onclick = () => { inp.value = ''; setSlot(i, ''); renderSlots(); renderPreview(); };
    });
    q('#pcs-slots-clr').onclick = () => {
      if (running) { note('Đang chạy, chờ xong hoặc bấm ⛔ Dừng.'); return; }
      writeSlots(Array(SLOT_N).fill('')); renderSlots(); renderPreview();
    };

    q('#pcs-run').onclick = async () => {
      if (running) { note('Đang chạy sao chép, chờ xong hoặc bấm ⛔ Dừng.'); return; }
      if (document.activeElement && document.activeElement.closest && document.activeElement.closest('.pcs-slot')) document.activeElement.blur();
      if (!readJSON(K_SNAP, null)) { note('Chưa chọn phiếu nguồn — bấm vào phiếu muốn sao chép trong "📋 Danh sách phiếu".'); return; }
      const { items, bad, dup, base } = planFromSlots(new Date());
      if (bad.length) { note(`Giờ chưa đúng dạng 08:00 ở Phiếu ${bad.join(', ')} — sửa hoặc xóa ô đó.`); return; }
      if (!items.length) { note('Chưa có ô nào có giờ — nhập giờ vào ít nhất 1 ô.'); return; }
      if (dup.length) { note('Trùng giờ, không chạy: ' + dup.join('; ')); return; }
      if (!items.some((x) => !x.done || x.verify)) { note('Các ô có giờ đều đã tạo phiếu (✔). Bấm "✔ Xong BN" để làm bệnh nhân khác.'); return; }
      writeJSON(K_BATCH, { base, items }); // chốt ngày cho lượt chạy này
      renderSlots(); renderPreview();
      await runCopy(items, () => { renderSlots(); renderPreview(); }, base);
      renderSlots(); renderPreview();
    };
    q('#pcs-done').onclick = async () => {
      if (running) { note('Đang chạy, chờ xong hoặc bấm ⛔ Dừng.'); return; }
      await finishPatient();
    };
    q('#pcs-stop').onclick = () => { stopFlag = true; pickKind = null; log('⛔ Đã yêu cầu dừng.'); };
    setInterval(() => { if (panel.style.display === 'flex' && !running) { renderCfg(); renderPreview(); } }, 3000);
  }

  buildUI();
  try {
    unsafeWindow.PCS = { findPopupDoc, snapshotForm, parseVNDateTime, planFromSlots, cfg: () => readJSON(K_CFG, {}), snap: () => readJSON(K_SNAP, null) };
  } catch (_) {}
})();
