// ==UserScript==
// @name         VNPT HIS – Dò ID nút bấm, phím & Popup
// @namespace    his-id-inspector
// @version      1.1.0
// @updateURL    https://github.com/anhdungbvlg-dot/ANHDUNG/edit/main/ID-phimbam.user.js
// @downloadURL  https://github.com/anhdungbvlg-dot/ANHDUNG/edit/main/ID-phimbam.user.js
// @description  Soi ID/selector của nút, ô nhập, phím bấm và popup/dialog trên VNPT HIS (kể cả trong iframe cùng domain)
// @match        *://*.vnpthis.vn/*
// @match        *://vnpthis.vn/*
// @match        *://*.vnpt.vn/*
// @match        *://*.vncare.vn/*
// @match        *://vncare.vn/*
// @noframes
// @grant        none
// @run-at       document-idle
// ==/UserScript==

/*
 * Nếu HIS của bệnh viện chạy trên IP/tên miền riêng: thêm 1 dòng @match ở phần đầu, ví dụ
 *   // @match        http://10.0.0.5/*
 *
 * CÁCH DÙNG NHANH
 *  - Nút nổi "Dò ID" ở góc dưới bên trái: click để BẬT/TẮT script (hoặc Ctrl+Alt+D), kéo để di chuyển.
 *    Khi TẮT, script không can thiệp gì vào trang. Trạng thái bật/tắt được nhớ cho lần mở trang sau.
 *  - Ctrl+Alt+I : Bật/tắt chế độ SOI (rê chuột thấy ID, click = lấy ID, KHÔNG bấm thật)
 *                 Shift+click khi đang soi = bấm thật (để mở popup) và vẫn ghi lại
 *  - Ctrl+Alt+R : Ghi mọi click (vẫn bấm thật) – dùng để thao tác bình thường và ghi lại ID
 *  - Ctrl+Alt+K : Ghi phím bấm (key, code, keyCode + ID ô đang focus)
 *  - Ctrl+Alt+S : Quét toàn bộ nút + ô nhập trên trang (kể cả iframe)
 *  - Ctrl+Alt+H : Ẩn/hiện bảng điều khiển
 *  - Esc        : Thoát chế độ soi
 *  Popup (jQuery UI dialog, modal, layer, alert/confirm/prompt, window.open...) được tự động bắt.
 *  Mọi dữ liệu chỉ nằm trong trình duyệt của bạn; xuất ra file bằng nút JSON / CSV.
 *  Trong Console có thể dùng: __HISI__.scan(), __HISI__.logs, __HISI__.describe(el)
 */
(function () {
  'use strict';
  const TOP = window;
  if (TOP.__HISI__) { TOP.__HISI__.activate(); return; }

  const ROOT_ID = '__hisi_root';
  const LAUNCH_ID = '__hisi_launch';
  const LS_ACTIVE = 'hisi_active', LS_POS = 'hisi_launch_pos';
  const lsGet = (k) => { try { return TOP.localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { TOP.localStorage.setItem(k, v); } catch (e) { /* bỏ qua */ } };
  const S = {
    active: false,
    inspect: false, record: false, keylog: false, popup: true,
    logs: [], scan: [],
    hooked: new WeakSet(),       // document đã gắn
    seen: new WeakMap(),         // popup đang mở -> mô tả
    crossWarned: new Set(),
  };

  const CLICKABLE = [
    'button', 'input[type=button]', 'input[type=submit]', 'input[type=reset]', 'input[type=image]',
    'input[type=checkbox]', 'input[type=radio]', 'a[href]', 'a[onclick]', '[role=button]', '[role=menuitem]',
    '[role=tab]', '[onclick]', '.btn', '.button', '.ui-button', '.l-btn', '.easyui-linkbutton', '.dropdown-item',
  ].join(',');
  const FIELDS = 'input:not([type=hidden]):not([type=button]):not([type=submit]):not([type=reset]):not([type=image]):not([type=checkbox]):not([type=radio]),select,textarea';
  const POPUP_SEL = [
    '.ui-dialog', '.modal', '[role=dialog]', '[role=alertdialog]', 'dialog[open]', '.layui-layer', '.jBox-wrapper',
    '.bootbox', '.swal2-popup', '.sweet-alert', '.k-window', '.messager-window', '.panel.window', '.dhtmlx_modal_box',
    '.dhxwin_active', '.jconfirm', '.alertify', '.ajs-dialog', '.ui-popup', '.popover', '.fancybox-wrap', '.fancybox-container',
  ].join(',');
  const NOT_POPUP = '.ui-widget-overlay,.modal-backdrop,.ui-autocomplete,.ui-datepicker,.ui-tooltip,.select2-dropdown,.select2-container,.dropdown-menu,.datepicker,.tooltip,.ui-menu,.__hisi_ov,#' + ROOT_ID;
  const POPUP_HINT = /(popup|dialog|modal|layer|alert|confirm|thongbao|thong-bao|msgbox)/i;
  const TITLE_SEL = '.ui-dialog-title,.modal-title,.layui-layer-title,.panel-title,.window-title,.k-window-title,.swal2-title,.jconfirm-title,.bootbox-title,.messager-title,.title,h1,h2,h3,h4,h5,legend';
  const BODY_SEL = '.ui-dialog-content,.modal-body,.layui-layer-content,.swal2-html-container,.jconfirm-content,.bootbox-body,.messager-body,.k-window-content';

  /* ---------------- tiện ích ---------------- */
  const esc = (s) => (TOP.CSS && TOP.CSS.escape ? TOP.CSS.escape(s) : String(s).replace(/([^\w-])/g, '\\$1'));
  const clip = (s, n = 80) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n) + '…' : s; };
  const h = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clsOf = (el) => (typeof el.className === 'string' ? el.className : (el.getAttribute && el.getAttribute('class')) || '');
  const isOwn = (el) => !!(el && el.closest && el.closest('#' + ROOT_ID + ',#' + LAUNCH_ID + ',.__hisi_ov'));
  const keyOf = (d) => (d.id ? '#' + d.id : d.selector);

  function visible(el) {
    if (!el || !el.getClientRects || !el.getClientRects().length) return false;
    const cs = el.ownerDocument.defaultView.getComputedStyle(el);
    return cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity !== 0;
  }

  function cssPath(el) {
    const doc = el.ownerDocument; const parts = [];
    while (el && el.nodeType === 1 && el !== doc.documentElement) {
      if (el.id) {
        try { if (doc.querySelectorAll('#' + esc(el.id)).length === 1) { parts.unshift('#' + esc(el.id)); break; } } catch (e) { /* id lạ */ }
      }
      let p = el.tagName.toLowerCase();
      const nm = el.getAttribute('name');
      if (nm) {
        const q = p + '[name="' + nm.replace(/"/g, '\\"') + '"]';
        try { if (doc.querySelectorAll(q).length === 1) { parts.unshift(q); break; } } catch (e) { /* bỏ qua */ }
      }
      const par = el.parentElement;
      if (par) {
        const sib = Array.from(par.children).filter((c) => c.tagName === el.tagName);
        if (sib.length > 1) p += ':nth-of-type(' + (sib.indexOf(el) + 1) + ')';
      }
      parts.unshift(p);
      el = par;
    }
    return parts.join(' > ');
  }

  function xPath(el) {
    const parts = [];
    for (; el && el.nodeType === 1; el = el.parentNode) {
      if (el.id) { parts.unshift('//*[@id="' + el.id + '"]'); return parts.join('/'); }
      let i = 1;
      for (let s = el.previousElementSibling; s; s = s.previousElementSibling) if (s.tagName === el.tagName) i++;
      parts.unshift(el.tagName.toLowerCase() + '[' + i + ']');
    }
    return '/' + parts.join('/');
  }

  // Chuỗi iframe từ trang gốc tới document chứa phần tử
  function frameChain(doc) {
    const chain = []; let w = doc.defaultView;
    try {
      while (w && w !== TOP && w.frameElement) {
        const f = w.frameElement;
        chain.unshift(cssPath(f));
        w = f.ownerDocument.defaultView;
      }
    } catch (e) { /* khác domain */ }
    return chain;
  }
  const jsPath = (chain, sel) =>
    chain.reduce((a, s) => a + '.querySelector(' + JSON.stringify(s) + ').contentDocument', 'document') +
    '.querySelector(' + JSON.stringify(sel) + ')';

  function describe(el) {
    const chain = frameChain(el.ownerDocument);
    const sel = cssPath(el);
    const idAnc = !el.id && el.parentElement ? el.parentElement.closest('[id]') : null;
    const tag = el.tagName.toLowerCase();
    let text = '';
    if (tag === 'input' || tag === 'select' || tag === 'textarea') {
      const lb = el.id ? el.ownerDocument.querySelector('label[for="' + el.id.replace(/"/g, '\\"') + '"]') : null;
      text = (lb && lb.textContent) || el.getAttribute('placeholder') || el.value || '';
    } else if (tag === 'body' || tag === 'html') {
      text = '';
    } else {
      text = (el.matches(CLICKABLE) ? el.textContent : el.innerText) || el.getAttribute('value') || '';
    }
    return {
      kind: el.matches(CLICKABLE) ? 'nút' : el.matches(FIELDS) ? 'ô nhập' : 'khác',
      tag, id: el.id || '', name: el.getAttribute('name') || '', inputType: el.getAttribute('type') || '',
      class: clip(clsOf(el), 100),
      text: clip(text || el.getAttribute('title') || el.getAttribute('alt') || '', 60),
      title: el.getAttribute('title') || '',
      onclick: clip(el.getAttribute('onclick') || '', 150),
      href: clip(el.getAttribute('href') || '', 120),
      parentId: idAnc ? idAnc.id : '',
      selector: sel, xpath: xPath(el), frame: chain.join(' >> '), js: jsPath(chain, sel),
    };
  }

  const listButtons = (root, max = 80) =>
    Array.from(root.querySelectorAll(CLICKABLE)).filter((b) => !isOwn(b) && visible(b)).slice(0, max).map(describe);

  // Liệt kê mọi document truy cập được (trang chính + iframe cùng domain)
  function allDocs(doc = TOP.document, out = []) {
    out.push(doc);
    doc.querySelectorAll('iframe,frame').forEach((f) => {
      let d = null; try { d = f.contentDocument; } catch (e) { /* khác domain */ }
      if (d && d.documentElement) allDocs(d, out);
    });
    return out;
  }

  function copy(text) {
    const fallback = () => {
      const ta = TOP.document.createElement('textarea');
      ta.value = text; ta.style.cssText = 'position:fixed;left:-9999px;top:0';
      TOP.document.body.appendChild(ta); ta.select();
      try { TOP.document.execCommand('copy'); } catch (e) { /* bỏ qua */ }
      ta.remove();
    };
    try { TOP.navigator.clipboard.writeText(text).catch(fallback); } catch (e) { fallback(); }
    UI.toast('Đã copy: ' + clip(text, 70));
  }

  function download(name, content, mime) {
    const blob = new Blob([content], { type: mime });
    const a = TOP.document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    TOP.document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  /* ---------------- ghi log ---------------- */
  function log(type, o) {
    if (!S.active) return;
    const e = Object.assign({ time: new Date().toLocaleTimeString('vi-VN'), type }, o);
    S.logs.push(e); if (S.logs.length > 3000) S.logs.shift();
    console.log('%c[HIS-ID] ' + type, 'color:#e11d48;font-weight:bold', e);
    if (e.buttons && e.buttons.length) console.table(e.buttons.map((b) => ({ id: b.id, text: b.text, selector: b.selector, frame: b.frame })));
    UI.add(e);
    Launcher.sync();
  }

  /* ---------------- overlay soi phần tử ---------------- */
  function overlay(doc) {
    if (doc.__hisiOv && doc.__hisiOv.box.isConnected) return doc.__hisiOv;
    const box = doc.createElement('div'); box.className = '__hisi_ov';
    box.style.cssText = 'position:fixed;pointer-events:none;z-index:2147483646;border:2px solid #e11d48;background:rgba(225,29,72,.08);display:none;box-sizing:border-box;margin:0;padding:0';
    const tip = doc.createElement('div'); tip.className = '__hisi_ov';
    tip.style.cssText = 'position:fixed;pointer-events:none;z-index:2147483647;background:#111827;color:#f9fafb;font:12px/1.4 Consolas,monospace;padding:4px 6px;border-radius:4px;max-width:520px;white-space:pre-wrap;word-break:break-all;display:none;text-align:left';
    (doc.body || doc.documentElement).append(box, tip);
    return (doc.__hisiOv = { box, tip });
  }
  function hideOverlays() {
    allDocs().forEach((d) => { if (d.__hisiOv) { d.__hisiOv.box.style.display = 'none'; d.__hisiOv.tip.style.display = 'none'; } });
  }

  const pickTarget = (el) => (el.closest && (el.closest(CLICKABLE) || el.closest(FIELDS))) || el;

  function onOver(e) {
    if (!S.active || !S.inspect || isOwn(e.target) || e.target.nodeType !== 1) return;
    const doc = e.target.ownerDocument; const w = doc.defaultView;
    hideOverlays();
    const t = pickTarget(e.target); const ov = overlay(doc);
    const r = t.getBoundingClientRect();
    Object.assign(ov.box.style, { display: 'block', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
    const d = describe(t);
    ov.tip.textContent =
      '<' + d.tag + '>' + (d.id ? '  #' + d.id : '  (không có id)') + (d.name ? '  name=' + d.name : '') +
      (d.text ? '\n"' + d.text + '"' : '') +
      '\nselector: ' + d.selector +
      (d.parentId && !d.id ? '\ncha có id: #' + d.parentId : '') +
      (d.frame ? '\niframe: ' + d.frame : '') +
      '\n[Click = lấy ID · Shift+Click = bấm thật]';
    ov.tip.style.display = 'block';
    const th = ov.tip.offsetHeight, tw = ov.tip.offsetWidth;
    const top = r.bottom + 4 + th < w.innerHeight ? r.bottom + 4 : Math.max(0, r.top - th - 4);
    ov.tip.style.top = top + 'px';
    ov.tip.style.left = Math.max(0, Math.min(r.left, w.innerWidth - tw - 4)) + 'px';
  }

  function onMouse(e) {
    if (!S.active || isOwn(e.target) || e.target.nodeType !== 1) return;
    const t = pickTarget(e.target);
    if (S.inspect && !e.shiftKey) {
      e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
      if (e.type === 'click') {
        const d = describe(t);
        log('CLICK', { el: d, extra: 'soi (không bấm thật)' });
        copy(keyOf(d));
      }
      return;
    }
    if (e.type === 'click' && (S.record || (S.inspect && e.shiftKey))) {
      log('CLICK', { el: describe(t), extra: 'bấm thật' });
    }
  }

  /* ---------------- phím ---------------- */
  function onKey(e) {
    if (e.ctrlKey && e.altKey && !e.shiftKey && e.code === 'KeyD') { e.preventDefault(); e.stopPropagation(); power(); return; }
    if (!S.active) return;
    if (e.ctrlKey && e.altKey && !e.shiftKey) {
      const map = { KeyI: 'inspect', KeyR: 'record', KeyK: 'keylog', KeyS: 'scan', KeyH: 'toggle' };
      const a = map[e.code];
      if (a) { e.preventDefault(); e.stopPropagation(); UI.action(a); return; }
    }
    if (e.key === 'Escape' && S.inspect) { e.preventDefault(); e.stopPropagation(); UI.action('inspect'); return; }
    if (!S.keylog || isOwn(e.target)) return;
    if (['Control', 'Alt', 'Shift', 'Meta'].includes(e.key)) return;
    const combo = [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift', e.metaKey && 'Meta', e.key === ' ' ? 'Space' : e.key]
      .filter(Boolean).join('+');
    const tgt = e.target && e.target.nodeType === 1 && e.target !== e.target.ownerDocument.body ? describe(e.target) : null;
    log('KEY', { combo, key: e.key, code: e.code, keyCode: e.keyCode, el: tgt, extra: combo + ' | code=' + e.code + ' | keyCode=' + e.keyCode });
  }

  /* ---------------- popup ---------------- */
  const pending = new Map(); let flushTimer = 0;
  function queue(el, added) {
    if (!S.active || !S.popup || !el || el.nodeType !== 1) return;
    pending.set(el, pending.get(el) || !!added);
    clearTimeout(flushTimer); flushTimer = setTimeout(flush, 250);
  }

  function isCandidate(el, added) {
    if (el.matches(POPUP_SEL)) return true;
    const tag = el.id + ' ' + clsOf(el);
    const hint = POPUP_HINT.test(tag);
    if (!hint && !added) return false;
    // Phần tử mới thêm thường gắn thẳng vào body/form khi là popup
    if (!hint && !(el.parentElement && (el.parentElement === el.ownerDocument.body || el.parentElement.tagName === 'FORM'))) return false;
    const cs = el.ownerDocument.defaultView.getComputedStyle(el);
    if (cs.position !== 'fixed' && cs.position !== 'absolute') return false;
    if (hint) return true;
    const z = parseInt(cs.zIndex, 10) || 0; const r = el.getBoundingClientRect();
    return z >= 100 && r.width >= 150 && r.height >= 60;
  }

  function outerPopup(el) {
    let r = el;
    for (let p = el.parentElement; p && p !== el.ownerDocument.body; p = p.parentElement) if (p.matches(POPUP_SEL)) r = p;
    return r;
  }

  function flush() {
    const items = Array.from(pending); pending.clear();
    const done = new Set();
    for (const [el0, added] of items) {
      try {
        if (!el0.isConnected || isOwn(el0) || el0.matches(NOT_POPUP) || el0.closest(NOT_POPUP)) continue;
        if (!isCandidate(el0, added)) continue;
        const el = outerPopup(el0);
        if (done.has(el)) continue; done.add(el);
        let inside = false;
        for (let p = el.parentElement; p; p = p.parentElement) if (S.seen.get(p)) { inside = true; break; }
        if (inside) continue;
        const r = el.getBoundingClientRect();
        const vis = visible(el) && r.width > 40 && r.height > 30;
        const was = S.seen.get(el);
        if (vis && !was) reportPopup(el);
        else if (!vis && was) { S.seen.delete(el); log('POPUP_CLOSE', { el: was }); }
      } catch (e) { /* bỏ qua phần tử lỗi */ }
    }
  }

  function reportPopup(el) {
    const d = describe(el);
    const tEl = el.querySelector(TITLE_SEL);
    const bEl = el.querySelector(BODY_SEL);
    const title = clip(tEl && tEl.textContent, 80);
    S.seen.set(el, d);
    log('POPUP', {
      el: d, title,
      message: clip((bEl || el).textContent, 200),
      buttons: listButtons(el),
      extra: title,
    });
    // Popup chứa iframe (HIS hay dùng) -> dò tiếp nút bên trong
    el.querySelectorAll('iframe').forEach((f) => {
      const go = () => {
        let fd = null; try { fd = f.contentDocument; } catch (e) { /* khác domain */ }
        if (!fd || !fd.body || fd.location.href === 'about:blank') return;
        attach(fd);
        log('POPUP_IFRAME', { el: describe(f), title, buttons: listButtons(fd), extra: fd.location.href });
      };
      f.addEventListener('load', go, { once: true });
      try { if (f.contentDocument && f.contentDocument.readyState === 'complete') go(); } catch (e) { /* bỏ qua */ }
    });
  }

  function observe(doc) {
    const MO = doc.defaultView.MutationObserver || TOP.MutationObserver;
    const mo = new MO((muts) => {
      for (const m of muts) {
        if (m.type === 'childList') {
          m.addedNodes.forEach((n) => {
            if (n.nodeType !== 1 || isOwn(n)) return;
            if (n.tagName === 'IFRAME' || n.tagName === 'FRAME' || n.querySelector('iframe,frame')) hookFrames(n);
            queue(n, true);
            n.querySelectorAll(POPUP_SEL).forEach((x) => queue(x, true));
          });
          m.removedNodes.forEach((n) => {
            if (n.nodeType !== 1) return;
            const was = S.seen.get(n);
            if (was) { S.seen.delete(n); log('POPUP_CLOSE', { el: was, extra: 'đã xóa khỏi trang' }); }
          });
        } else if (m.type === 'attributes' && !isOwn(m.target)) {
          queue(m.target, false);
        }
      }
    });
    mo.observe(doc.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class', 'open', 'aria-hidden'] });
  }

  // alert / confirm / prompt / window.open / showModalDialog
  function hookNative(w) {
    ['alert', 'confirm', 'prompt', 'showModalDialog'].forEach((fn) => {
      const orig = w[fn];
      if (typeof orig !== 'function' || orig.__hisi) return;
      const wrapped = function (msg) {
        const r = orig.apply(this, arguments);
        log('NATIVE_' + fn.toUpperCase(), { message: String(msg), result: r, extra: clip(String(msg), 120) + ' → ' + r, frame: frameChain(w.document).join(' >> ') });
        return r;
      };
      wrapped.__hisi = true;
      try { w[fn] = wrapped; } catch (e) { /* bỏ qua */ }
    });
    const op = w.open;
    if (typeof op === 'function' && !op.__hisi) {
      const wo = function (url, name) {
        log('WINDOW_OPEN', { message: String(url || ''), extra: String(url || '') + (name ? ' (name=' + name + ')' : '') });
        return op.apply(this, arguments);
      };
      wo.__hisi = true;
      try { w.open = wo; } catch (e) { /* bỏ qua */ }
    }
  }

  /* ---------------- gắn vào document / iframe ---------------- */
  function attachFrame(f) {
    let d = null; try { d = f.contentDocument; } catch (e) { /* khác domain */ }
    if (d && d.documentElement) { attach(d); return; }
    const src = f.getAttribute('src') || '';
    if (src && !/^(about:|javascript:)/i.test(src) && !S.crossWarned.has(src)) {
      S.crossWarned.add(src);
      log('IFRAME_CROSS', { el: describe(f), extra: 'iframe khác domain, không dò được bên trong: ' + src });
    }
  }
  function hookFrames(root) {
    const list = root.tagName === 'IFRAME' || root.tagName === 'FRAME' ? [root] : Array.from(root.querySelectorAll('iframe,frame'));
    list.forEach((f) => {
      if (f.__hisi) return; f.__hisi = true;
      f.addEventListener('load', () => attachFrame(f));
      attachFrame(f);
    });
  }
  function attach(doc) {
    if (!doc || !doc.documentElement || S.hooked.has(doc)) return;
    S.hooked.add(doc);
    ['mousedown', 'mouseup', 'pointerdown', 'pointerup', 'click', 'dblclick', 'contextmenu'].forEach((t) => doc.addEventListener(t, onMouse, true));
    doc.addEventListener('mouseover', onOver, true);
    doc.addEventListener('keydown', onKey, true);
    try { hookNative(doc.defaultView); } catch (e) { /* bỏ qua */ }
    observe(doc);
    hookFrames(doc);
    doc.querySelectorAll(POPUP_SEL).forEach((x) => queue(x, false));
  }

  /* ---------------- quét & xuất ---------------- */
  function scan() {
    const rows = [];
    allDocs().forEach((doc) => {
      doc.querySelectorAll(CLICKABLE + ',' + FIELDS).forEach((el) => {
        if (isOwn(el)) return;
        const d = describe(el); d.visible = visible(el); rows.push(d);
      });
    });
    S.scan = rows;
    const vis = rows.filter((r) => r.visible);
    console.log('%c[HIS-ID] SCAN: ' + rows.length + ' phần tử (' + vis.length + ' đang hiển thị)', 'color:#e11d48;font-weight:bold');
    console.table(vis.map((r) => ({ kind: r.kind, id: r.id, name: r.name, text: r.text, frame: r.frame, selector: r.selector })));
    log('SCAN', {
      buttons: vis.filter((r) => r.kind === 'nút' && r.id).slice(0, 150),
      extra: 'Quét ' + rows.length + ' phần tử (' + vis.length + ' đang hiển thị, ' + rows.filter((r) => r.id).length + ' có id). Xuất CSV để xem đủ.',
    });
    return rows;
  }

  const COLS = ['time', 'event', 'kind', 'tag', 'id', 'name', 'inputType', 'text', 'title', 'onclick', 'href', 'parentId', 'visible', 'frame', 'selector', 'xpath', 'js', 'extra'];
  function toCSV() {
    const rows = [];
    S.logs.forEach((e) => {
      rows.push(Object.assign({ time: e.time, event: e.type, extra: e.extra || e.message || '' }, e.el || {}));
      (e.buttons || []).forEach((b) => rows.push(Object.assign({ time: e.time, event: e.type + '_BTN', extra: e.title || (e.el && keyOf(e.el)) || '' }, b)));
    });
    S.scan.forEach((r) => rows.push(Object.assign({ event: 'SCAN_ALL' }, r)));
    const cell = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    return '﻿' + [COLS.join(',')].concat(rows.map((r) => COLS.map((c) => cell(r[c])).join(','))).join('\r\n');
  }
  const stamp = () => new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);

  /* ---------------- bảng điều khiển ---------------- */
  const UI = (() => {
    let host, sh, panel, logBox, flt, toastEl, toastT;
    const CSS = `
      :host{all:initial}
      .p{position:fixed;right:12px;bottom:12px;width:500px;height:420px;min-width:320px;min-height:150px;display:flex;flex-direction:column;
         background:#fff;color:#111827;border:1px solid #d1d5db;border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,.2);
         font:12px/1.45 "Segoe UI",Arial,sans-serif;z-index:2147483647;resize:both;overflow:hidden}
      .hd{display:flex;align-items:center;gap:6px;padding:6px 8px;background:#1f2937;color:#fff;cursor:move;user-select:none;font-weight:600}
      .hd .sp{flex:1}.hd .st{font-weight:400;font-size:11px;color:#fca5a5}
      .hd button{background:none;border:0;color:#fff;font-size:15px;cursor:pointer;padding:0 4px}
      .bar{display:flex;flex-wrap:wrap;gap:4px;padding:6px 8px;border-bottom:1px solid #e5e7eb}
      .bar button{border:1px solid #d1d5db;background:#f9fafb;border-radius:4px;padding:3px 7px;cursor:pointer;font:inherit;color:#111827}
      .bar button:hover{background:#f3f4f6}
      .bar button.on{background:#e11d48;border-color:#e11d48;color:#fff}
      .flt{margin:6px 8px 0;padding:4px 6px;border:1px solid #d1d5db;border-radius:4px;font:inherit}
      .log{flex:1;overflow:auto;padding:4px 8px}
      .row{border-bottom:1px dashed #e5e7eb;padding:4px 0;word-break:break-all}
      .ty{display:inline-block;min-width:58px;font-weight:700;font-size:11px;color:#374151}
      .t-POPUP .ty,.t-POPUP_IFRAME .ty{color:#7c3aed}.t-CLICK .ty{color:#e11d48}.t-KEY .ty{color:#0369a1}
      .t-SCAN .ty{color:#059669}.t-POPUP_CLOSE .ty{color:#9ca3af}.t-IFRAME_CROSS .ty{color:#d97706}
      [class*="t-NATIVE"] .ty,.t-WINDOW_OPEN .ty{color:#c2410c}
      code{background:#f3f4f6;border-radius:3px;padding:0 3px;cursor:pointer;font:11px Consolas,monospace;color:#b91c1c}
      code:hover{background:#fee2e2}code.js{color:#2563eb}
      .tm{color:#9ca3af;font-size:11px}.fr{color:#059669;font-size:11px}.tx{color:#374151}
      .sub{margin:2px 0 0 16px}.sub div{padding:1px 0}
      .ft{padding:4px 8px;color:#6b7280;font-size:11px;border-top:1px solid #e5e7eb}
      .min .bar,.min .flt,.min .log,.min .ft{display:none}.min{height:auto!important;resize:none}
      .toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#111827;color:#fff;padding:6px 12px;border-radius:6px;
             font:12px "Segoe UI",Arial,sans-serif;z-index:2147483647;display:none;max-width:80vw;word-break:break-all}`;

    function elHTML(d) {
      if (!d) return '<span class="tm">(không có phần tử)</span>';
      const k = keyOf(d);
      return '<code data-copy="' + h(k) + '" title="Click để copy">' + h(k) + '</code>' +
        (d.text ? ' <span class="tx">"' + h(d.text) + '"</span>' : '') +
        (!d.id && d.parentId ? ' <span class="tm">(cha #' + h(d.parentId) + ')</span>' : '') +
        (d.frame ? ' <span class="fr">⧉ ' + h(d.frame) + '</span>' : '') +
        ' <code class="js" data-copy="' + h(d.js) + '" title="Copy câu lệnh JS lấy phần tử (đi xuyên iframe)">JS</code>';
    }

    function rowHTML(e) {
      let body = '';
      switch (e.type) {
        case 'KEY': body = '<b>' + h(e.combo) + '</b> <span class="tm">code=' + h(e.code) + ' keyCode=' + e.keyCode + '</span> → ' + elHTML(e.el); break;
        case 'POPUP':
        case 'POPUP_IFRAME':
          body = (e.title ? '<b>' + h(e.title) + '</b> ' : '') + elHTML(e.el) +
            (e.type === 'POPUP' && e.message ? '<div class="sub tm">' + h(e.message) + '</div>' : '') +
            (e.type === 'POPUP_IFRAME' ? '<div class="sub tm">' + h(e.extra) + '</div>' : '');
          break;
        case 'SCAN': body = h(e.extra); break;
        case 'CLICK': body = elHTML(e.el) + (e.el && e.el.onclick ? '<div class="sub tm">onclick: ' + h(e.el.onclick) + '</div>' : ''); break;
        default: body = (e.el ? elHTML(e.el) + ' ' : '') + '<span class="tx">' + h(e.extra || e.message || '') + '</span>';
      }
      if (e.buttons && e.buttons.length) body += '<div class="sub">' + e.buttons.map((b) => '<div>• ' + elHTML(b) + '</div>').join('') + '</div>';
      return '<span class="ty">' + h(e.type) + '</span> <span class="tm">' + h(e.time) + '</span> ' + body;
    }

    function applyFilter(row) {
      const q = flt.value.trim().toLowerCase();
      row.style.display = !q || row.textContent.toLowerCase().includes(q) ? '' : 'none';
    }

    function syncButtons() {
      ['inspect', 'record', 'keylog', 'popup'].forEach((k) => sh.querySelector('[data-a="' + k + '"]').classList.toggle('on', S[k]));
      const on = [S.inspect && 'ĐANG SOI', S.record && 'ghi click', S.keylog && 'ghi phím'].filter(Boolean).join(' · ');
      sh.querySelector('.st').textContent = on;
    }

    function build() {
      host = TOP.document.createElement('div'); host.id = ROOT_ID;
      sh = host.attachShadow({ mode: 'open' });
      sh.innerHTML = '<style>' + CSS + '</style>' +
        '<div class="p"><div class="hd">🔍 HIS ID Inspector <span class="st"></span><span class="sp"></span>' +
        '<button data-a="min" title="Thu gọn">–</button><button data-a="power" title="Tắt hẳn script (Ctrl+Alt+D)">×</button></div>' +
        '<div class="bar">' +
        '<button data-a="inspect" title="Ctrl+Alt+I">Soi ID</button>' +
        '<button data-a="record" title="Ctrl+Alt+R – vẫn bấm thật, chỉ ghi lại">Ghi click</button>' +
        '<button data-a="keylog" title="Ctrl+Alt+K">Ghi phím</button>' +
        '<button data-a="popup" title="Tự bắt popup/dialog">Bắt popup</button>' +
        '<button data-a="scan" title="Ctrl+Alt+S – quét mọi nút & ô nhập">Quét nút</button>' +
        '<button data-a="json">Xuất JSON</button><button data-a="csv">Xuất CSV</button><button data-a="clear">Xóa</button>' +
        '</div><input class="flt" placeholder="Lọc log theo id, chữ, loại…"><div class="log"></div>' +
        '<div class="ft">Soi: Click = lấy ID (không bấm) · Shift+Click = bấm thật · Esc = thoát · Click vào <b>#id</b> để copy</div></div>' +
        '<div class="toast"></div>';
      TOP.document.body.appendChild(host);
      panel = sh.querySelector('.p'); logBox = sh.querySelector('.log'); flt = sh.querySelector('.flt'); toastEl = sh.querySelector('.toast');

      sh.addEventListener('click', (e) => {
        const c = e.target.closest('[data-copy]'); if (c) { copy(c.getAttribute('data-copy')); return; }
        const b = e.target.closest('[data-a]'); if (b) action(b.getAttribute('data-a'));
      });
      flt.addEventListener('input', () => logBox.querySelectorAll('.row').forEach(applyFilter));

      // kéo thả bảng
      const hd = sh.querySelector('.hd');
      hd.addEventListener('mousedown', (e) => {
        if (e.target.closest('button')) return;
        const r = panel.getBoundingClientRect(); const dx = e.clientX - r.left, dy = e.clientY - r.top;
        const mv = (ev) => Object.assign(panel.style, { left: Math.max(0, ev.clientX - dx) + 'px', top: Math.max(0, ev.clientY - dy) + 'px', right: 'auto', bottom: 'auto' });
        const up = () => { TOP.document.removeEventListener('mousemove', mv, true); TOP.document.removeEventListener('mouseup', up, true); };
        TOP.document.addEventListener('mousemove', mv, true); TOP.document.addEventListener('mouseup', up, true);
        e.preventDefault();
      });
      syncButtons();
    }

    function action(a) {
      switch (a) {
        case 'inspect': S.inspect = !S.inspect; if (!S.inspect) hideOverlays(); toast(S.inspect ? 'Bật SOI – rê chuột lên nút, click để lấy ID' : 'Tắt soi'); break;
        case 'record': S.record = !S.record; toast(S.record ? 'Bật ghi click' : 'Tắt ghi click'); break;
        case 'keylog': S.keylog = !S.keylog; toast(S.keylog ? 'Bật ghi phím' : 'Tắt ghi phím'); break;
        case 'popup': S.popup = !S.popup; toast(S.popup ? 'Bật bắt popup' : 'Tắt bắt popup'); break;
        case 'scan': attach(TOP.document); allDocs().forEach(attach); scan(); break;
        case 'json': download('his-id-' + stamp() + '.json', JSON.stringify({ url: TOP.location.href, logs: S.logs, scan: S.scan }, null, 2), 'application/json'); break;
        case 'csv': download('his-id-' + stamp() + '.csv', toCSV(), 'text/csv;charset=utf-8'); break;
        case 'clear': S.logs.length = 0; S.scan = []; logBox.innerHTML = ''; break;
        case 'min': panel.classList.toggle('min'); break;
        case 'toggle': host.style.display = host.style.display === 'none' ? '' : 'none'; break;
        case 'power': power(); return;
      }
      syncButtons();
    }

    function add(e) {
      if (!logBox) return;
      const row = TOP.document.createElement('div');
      row.className = 'row t-' + e.type; row.innerHTML = rowHTML(e);
      applyFilter(row);
      const atBottom = logBox.scrollHeight - logBox.scrollTop - logBox.clientHeight < 40;
      logBox.appendChild(row);
      while (logBox.children.length > 600) logBox.firstChild.remove();
      if (atBottom) logBox.scrollTop = logBox.scrollHeight;
    }

    function toast(msg) {
      if (!toastEl) return;
      toastEl.textContent = msg; toastEl.style.display = 'block';
      clearTimeout(toastT); toastT = setTimeout(() => { toastEl.style.display = 'none'; }, 1800);
    }

    return {
      build, action, add, toast, sync: () => { if (sh) syncButtons(); },
      built: () => !!host,
      show: () => { if (host) host.style.display = ''; },
      hide: () => { if (host) host.style.display = 'none'; },
    };
  })();

  /* ---------------- nút nổi kích hoạt ---------------- */
  const Launcher = (() => {
    let host, pill, label, cnt;
    const CSS = `
      :host{all:initial}
      .l{position:fixed;left:12px;bottom:12px;z-index:2147483647;display:flex;align-items:center;gap:7px;padding:7px 12px;
         border-radius:999px;background:#374151;color:#fff;font:600 12px/1 "Segoe UI",Arial,sans-serif;cursor:pointer;
         box-shadow:0 4px 12px rgba(0,0,0,.25);user-select:none;border:2px solid transparent}
      .l:hover{filter:brightness(1.15)}
      .sw{width:26px;height:14px;border-radius:7px;background:#6b7280;position:relative;transition:background .15s}
      .sw::after{content:"";position:absolute;top:2px;left:2px;width:10px;height:10px;border-radius:50%;background:#fff;transition:left .15s}
      .on{background:#1f2937;border-color:#e11d48}
      .on .sw{background:#22c55e}.on .sw::after{left:14px}
      .cnt{font-weight:400;color:#d1d5db}`;

    function build() {
      host = TOP.document.createElement('div'); host.id = LAUNCH_ID;
      const sh = host.attachShadow({ mode: 'open' });
      sh.innerHTML = '<style>' + CSS + '</style><div class="l" title="Click: bật/tắt dò ID (Ctrl+Alt+D) · Kéo để di chuyển">' +
        '<span class="sw"></span><span class="lb"></span><span class="cnt"></span></div>';
      TOP.document.body.appendChild(host);
      pill = sh.querySelector('.l'); label = sh.querySelector('.lb'); cnt = sh.querySelector('.cnt');
      try {
        const p = JSON.parse(lsGet(LS_POS) || 'null');
        if (p) Object.assign(pill.style, { left: p.left + 'px', top: p.top + 'px', bottom: 'auto' });
      } catch (e) { /* bỏ qua */ }

      // click = bật/tắt, kéo = di chuyển
      pill.addEventListener('mousedown', (e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        const r = pill.getBoundingClientRect(); const sx = e.clientX, sy = e.clientY; let moved = false;
        const mv = (ev) => {
          if (!moved && Math.abs(ev.clientX - sx) + Math.abs(ev.clientY - sy) < 5) return;
          moved = true;
          const left = Math.max(0, Math.min(TOP.innerWidth - r.width, r.left + ev.clientX - sx));
          const top = Math.max(0, Math.min(TOP.innerHeight - r.height, r.top + ev.clientY - sy));
          Object.assign(pill.style, { left: left + 'px', top: top + 'px', bottom: 'auto' });
        };
        const up = () => {
          TOP.document.removeEventListener('mousemove', mv, true); TOP.document.removeEventListener('mouseup', up, true);
          if (moved) { const pr = pill.getBoundingClientRect(); lsSet(LS_POS, JSON.stringify({ left: pr.left, top: pr.top })); }
          else power();
        };
        TOP.document.addEventListener('mousemove', mv, true); TOP.document.addEventListener('mouseup', up, true);
      });
      sync();
    }

    function sync() {
      if (!pill) return;
      pill.classList.toggle('on', S.active);
      label.textContent = S.active ? 'Dò ID: BẬT' : 'Dò ID: TẮT';
      cnt.textContent = S.active && S.logs.length ? '(' + S.logs.length + ')' : '';
    }
    return { build, sync };
  })();

  /* ---------------- bật / tắt ---------------- */
  function activate() {
    if (!UI.built()) UI.build();
    S.active = true;
    UI.show();
    attach(TOP.document);
    allDocs().forEach((d) => { attach(d); d.querySelectorAll(POPUP_SEL).forEach((x) => queue(x, false)); });
    lsSet(LS_ACTIVE, '1');
    UI.sync(); Launcher.sync();
    UI.toast('Đã BẬT dò ID – Ctrl+Alt+I để soi, Ctrl+Alt+S để quét nút');
  }
  function deactivate() {
    S.active = false; S.inspect = false; S.record = false; S.keylog = false;
    S.seen = new WeakMap(); pending.clear();
    hideOverlays();
    UI.hide();
    lsSet(LS_ACTIVE, '0');
    UI.sync(); Launcher.sync();
  }
  function power() { if (S.active) deactivate(); else activate(); }

  /* ---------------- khởi động ---------------- */
  function start() {
    Launcher.build();
    // Phím Ctrl+Alt+D khi chưa gắn vào trang (sau khi gắn, onKey tự xử lý)
    TOP.document.addEventListener('keydown', (e) => {
      if (S.hooked.has(TOP.document)) return;
      if (e.ctrlKey && e.altKey && !e.shiftKey && e.code === 'KeyD') { e.preventDefault(); power(); }
    }, true);
    TOP.__HISI__ = { activate, deactivate, power, show: UI.show, scan, logs: S.logs, state: S, describe, action: UI.action, allDocs };
    if (lsGet(LS_ACTIVE) === '1') activate();
    console.log('%c[HIS-ID] Đã nạp. Click nút "Dò ID" góc dưới trái hoặc Ctrl+Alt+D để bật.', 'color:#e11d48;font-weight:bold');
  }
  if (TOP.document.body) start(); else TOP.addEventListener('DOMContentLoaded', start);
})();
