// ==UserScript==
// @name         HIS - KSK >18 tuổi: Auto điền + Đánh dấu ký
// @namespace    https://bvbacgiang.vncare.vn/
// @version      0.12.1
// @description  Bản 0.12.1 - Ký Khám Sức Khỏe Tự Động ở phòng SK+DV ký đủ Chờ khám, Đang khám, Kết thúc; ai lỗi thì vòng sau ký lại; Kết thúc khám người Chưa đủ tick xong bấm là chạy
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
  [...wrap.children].forEach((b) => { if (/…$/.test(b.textContent)) b.remove(); });   // thông báo đang làm dở thì bỏ khi có thông báo mới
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

// Biểu tượng: Tabler Icons, Copyright (c) 2020-2026 Paweł Kuna, giấy phép MIT
window.__kskIc = (() => {
  const IC = {"kham": "<path d=\"M6 4h-1a2 2 0 0 0 -2 2v3.5a5.5 5.5 0 0 0 11 0v-3.5a2 2 0 0 0 -2 -2h-1\"/><path d=\"M8 15a6 6 0 1 0 12 0v-3\"/><path d=\"M11 3v2\"/><path d=\"M6 3v2\"/><path d=\"M18 10a2 2 0 1 0 4 0a2 2 0 1 0 -4 0\"/>", "ky": "<path d=\"M3 17c3.333 -3.333 5 -6 5 -8c0 -3 -1 -3 -2 -3s-2.032 1.085 -2 3c.034 2.048 1.658 4.877 2.5 6c1.5 2 2.5 2.5 3.5 1l2 -3c.333 2.667 1.333 4 3 4c.53 0 2.639 -2 3 -2c.517 0 1.517 .667 3 2\"/>", "co": "<path d=\"M5 5a5 5 0 0 1 7 0a5 5 0 0 0 7 0v9a5 5 0 0 1 -7 0a5 5 0 0 0 -7 0v-9\"/><path d=\"M5 21v-7\"/>", "cd": "<path d=\"M10.325 4.317c.426 -1.756 2.924 -1.756 3.35 0a1.724 1.724 0 0 0 2.573 1.066c1.543 -.94 3.31 .826 2.37 2.37a1.724 1.724 0 0 0 1.065 2.572c1.756 .426 1.756 2.924 0 3.35a1.724 1.724 0 0 0 -1.066 2.573c.94 1.543 -.826 3.31 -2.37 2.37a1.724 1.724 0 0 0 -2.572 1.065c-.426 1.756 -2.924 1.756 -3.35 0a1.724 1.724 0 0 0 -2.573 -1.066c-1.543 .94 -3.31 -.826 -2.37 -2.37a1.724 1.724 0 0 0 -1.065 -2.572c-1.756 -.426 -1.756 -2.924 0 -3.35a1.724 1.724 0 0 0 1.066 -2.573c-.94 -1.543 .826 -3.31 2.37 -2.37c1 .608 2.296 .07 2.572 -1.065\"/><path d=\"M9 12a3 3 0 1 0 6 0a3 3 0 0 0 -6 0\"/>", "nk": "<path d=\"M5 5a2 2 0 0 1 2 -2h10a2 2 0 0 1 2 2v14a2 2 0 0 1 -2 2h-10a2 2 0 0 1 -2 -2l0 -14\"/><path d=\"M9 7l6 0\"/><path d=\"M9 11l6 0\"/><path d=\"M9 15l4 0\"/>", "ds": "<path d=\"M9 5h-2a2 2 0 0 0 -2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2 -2v-12a2 2 0 0 0 -2 -2h-2\"/><path d=\"M9 5a2 2 0 0 1 2 -2h2a2 2 0 0 1 2 2a2 2 0 0 1 -2 2h-2a2 2 0 0 1 -2 -2\"/><path d=\"M9 12l.01 0\"/><path d=\"M13 12l2 0\"/><path d=\"M9 16l.01 0\"/><path d=\"M13 16l2 0\"/>", "bang": "<path d=\"M4 6a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v2a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2l0 -2\"/><path d=\"M4 16a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v2a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2l0 -2\"/>", "dung": "<path d=\"M5 7a2 2 0 0 1 2 -2h10a2 2 0 0 1 2 2v10a2 2 0 0 1 -2 2h-10a2 2 0 0 1 -2 -2l0 -10\"/>", "tam": "<path d=\"M6 6a1 1 0 0 1 1 -1h2a1 1 0 0 1 1 1v12a1 1 0 0 1 -1 1h-2a1 1 0 0 1 -1 -1l0 -12\"/><path d=\"M14 6a1 1 0 0 1 1 -1h2a1 1 0 0 1 1 1v12a1 1 0 0 1 -1 1h-2a1 1 0 0 1 -1 -1l0 -12\"/>", "tiep": "<path d=\"M7 4v16l13 -8l-13 -8\"/>", "nguon": "<path d=\"M7 6a7.75 7.75 0 1 0 10 0\"/><path d=\"M12 4l0 8\"/>", "ok": "<path d=\"M5 12l5 5l10 -10\"/>", "trong": "<path d=\"M4 20h4l10.5 -10.5a2.828 2.828 0 1 0 -4 -4l-10.5 10.5v4\"/><path d=\"M13.5 6.5l4 4\"/>", "nd": "<path d=\"M14 3v4a1 1 0 0 0 1 1h4\"/><path d=\"M17 21h-10a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2h7l5 5v11a2 2 0 0 1 -2 2\"/><path d=\"M9 9l1 0\"/><path d=\"M9 13l6 0\"/><path d=\"M9 17l6 0\"/>", "x": "<path d=\"M18 6l-12 12\"/><path d=\"M6 6l12 12\"/>", "xuong": "<path d=\"M6 9l6 6l6 -6\"/>", "len": "<path d=\"M6 15l6 -6l6 6\"/>", "tim": "<path d=\"M3 10a7 7 0 1 0 14 0a7 7 0 1 0 -14 0\"/><path d=\"M21 21l-6 -6\"/>", "loc": "<path d=\"M4 4h16v2.172a2 2 0 0 1 -.586 1.414l-4.414 4.414v7l-6 2v-8.5l-4.48 -4.928a2 2 0 0 1 -.52 -1.345v-2.227\"/>", "canh": "<path d=\"M12 9v4\"/><path d=\"M10.363 3.591l-8.106 13.534a1.914 1.914 0 0 0 1.636 2.871h16.214a1.914 1.914 0 0 0 1.636 -2.87l-8.106 -13.536a1.914 1.914 0 0 0 -3.274 0\"/><path d=\"M12 16h.01\"/>", "nguoi": "<path d=\"M8 7a4 4 0 1 0 8 0a4 4 0 0 0 -8 0\"/><path d=\"M5 19a4 4 0 0 1 4 -4h6a4 4 0 0 1 4 4a2 2 0 0 1 -2 2h-10a2 2 0 0 1 -2 -2\"/>", "lai": "<path d=\"M20 11a8.1 8.1 0 0 0 -15.5 -2m-.5 -4v4h4\"/><path d=\"M4 13a8.1 8.1 0 0 0 15.5 2m.5 4v-4h-4\"/>", "luu": "<path d=\"M6 4h10l4 4v10a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2v-12a2 2 0 0 1 2 -2\"/><path d=\"M10 14a2 2 0 1 0 4 0a2 2 0 1 0 -4 0\"/><path d=\"M14 4l0 4l-6 0l0 -4\"/>", "sang": "<path d=\"M5 12l14 0\"/><path d=\"M13 18l6 -6\"/><path d=\"M13 6l6 6\"/>", "xe": "<path d=\"M5 17a2 2 0 1 0 4 0a2 2 0 1 0 -4 0\"/><path d=\"M15 17a2 2 0 1 0 4 0a2 2 0 1 0 -4 0\"/><path d=\"M5 17h-2v-6l2 -5h9l4 5h1a2 2 0 0 1 2 2v4h-2m-4 0h-6m-6 -6h15m-6 0v-5\"/>", "cho": "<path d=\"M6.5 7h11\"/><path d=\"M6.5 17h11\"/><path d=\"M6 20v-2a6 6 0 1 1 12 0v2a1 1 0 0 1 -1 1h-10a1 1 0 0 1 -1 -1\"/><path d=\"M6 4v2a6 6 0 1 0 12 0v-2a1 1 0 0 0 -1 -1h-10a1 1 0 0 0 -1 1\"/>", "them": "<path d=\"M12 5l0 14\"/><path d=\"M5 12l14 0\"/>", "bac": "<path d=\"M5 7a4 4 0 1 0 8 0a4 4 0 1 0 -8 0\"/><path d=\"M3 19a4 4 0 0 1 4 -4h4a4 4 0 0 1 4 4a2 2 0 0 1 -2 2h-8a2 2 0 0 1 -2 -2\"/><path d=\"M16 3.13a4 4 0 0 1 0 7.75\"/><path d=\"M18 15.15a4 4 0 0 1 3 3.85a2 2 0 0 1 -2 2h-1\"/>"};
  const f = (n, c) => '<svg class="k-i' + (c ? ' ' + c : '') + '" viewBox="0 0 24 24" aria-hidden="true">' + (IC[n] || '') + '</svg>';
  f.net = (n) => IC[n] || '';
  return f;
})();

// Kiểu dáng chung của bảng nhỏ, Bảng làm việc và các hộp. Xóa kiểu của HIS trong khung của script để giao diện không bị lệch.
window.__kskCss = (d = document) => {
  if (!d.head || d.getElementById('kskCss')) return;
  const R = ':is(#kskFlowBar,#kskKyDs,.kskHop)', s = d.createElement('style');
  s.id = 'kskCss';
  s.textContent = `
${R}{--g:#0F6E56;--p:#534AB7;--n:#854F0B;--v:#F4BE4F;--v2:#432A00;--x:#1B7A43;--mu:#525d58;--ln:#cdd7d2;font:14px/1.45 Arial,"Segoe UI",sans-serif;color:#1c2522;color-scheme:light;text-align:left;letter-spacing:normal;text-transform:none;white-space:normal;box-sizing:border-box}
${R} *:not(svg,svg *){all:revert;box-sizing:border-box;min-width:0}
${R} [hidden]{display:none!important}
${R} :is(button,input,select,textarea){font:inherit;color:inherit;margin:0}
${R} button{cursor:pointer}
${R} button:disabled{cursor:default;opacity:.5}
${R} label{cursor:pointer}
${R} :is(input[type=checkbox],input[type=radio]){width:18px;height:18px;margin:0;accent-color:var(--g);flex:none}
${R} :is(input[type=text],input[type=password],select,textarea){border:1px solid #9aa8a1;border-radius:8px;background:#fff;padding:5px 9px;width:100%;min-height:36px}
${R} :focus-visible{outline:3px solid #2f7de1;outline-offset:1px}
${R} .k-i{width:18px;height:18px;flex:none;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
${R} .k-nut{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:38px;padding:5px 8px;border:1px solid #9aa8a1;border-radius:8px;background:#f6f8f7;text-align:center;line-height:1.25}
${R} .k-nut:hover:not(:disabled){background:#e8efec}
${R} .k-nut.tim,${R} .k-nut.tim:hover:not(:disabled){background:var(--p);border-color:var(--p);color:#fff;font-weight:700}
${R} .k-nut.nau,${R} .k-nut.nau:hover:not(:disabled){background:var(--n);border-color:var(--n);color:#fff;font-weight:700}
${R} .k-nut.xanh,${R} .k-nut.xanh:hover:not(:disabled){background:var(--g);border-color:var(--g);color:#fff;font-weight:700}
${R} .k-nut:is(.tim,.nau,.xanh):hover:not(:disabled){filter:brightness(.9)}
${R} .k-nut.xoa{color:#a01c1c}
${R} .k-rong{width:100%}
${R} .k-to{min-height:46px;font-size:15px}
${R} .k-cot{display:grid;gap:8px}
${R} .k-cot>:empty{display:none}
${R} .k-g2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}
${R} .k-g3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}
${R} .k-hang{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
${R} .k-mu{color:var(--mu)}
${R} .k-nho{font-size:13px}
${R} .k-do{color:#a01c1c}
${R} .k-luc{color:#1d6334}
${R} .k-vang{color:#633806}
${R} .k-thanh{height:8px;border-radius:4px;background:#dbe4df;overflow:hidden}
${R} .k-thanh>i{display:block;height:8px;background:var(--x);transition:width .3s}
${R} .k-khung{border:1px solid var(--ln);border-radius:10px;padding:9px 10px;display:grid;gap:8px}
${R} .k-chip{display:inline-flex;align-items:center;gap:4px;border:1px solid transparent;border-radius:6px;padding:1px 7px;font-size:13px;white-space:nowrap}
${R} .k-chip .k-i{width:14px;height:14px}
${R} .c0{border-color:#9aa8a1;color:#47524d;background:#fff}
${R} .c1{background:#e1eefb;color:#0C447C}
${R} .c2{background:#e3f0d6;color:#27500A}
${R} .c3{background:#fbe8c8;color:#633806}
${R} .c4{background:#fbdede;color:#791F1F}
#kskFlowBar{position:fixed;z-index:2147482000;width:348px;max-width:96vw;background:#fff;border:2px solid var(--g);border-radius:14px;overflow:hidden;box-shadow:0 8px 26px #0d2b2340}
#kskFlowBar .k-dau{background:var(--g);color:#fff;padding:8px 6px 8px 12px;display:flex;gap:10px;align-items:center;cursor:move;user-select:none}
#kskFlowBar .k-dau>.k-i{width:26px;height:26px}
#kskFlowBar .k-dau b{display:block;font-size:15px}
#kskFlowBar .k-dau small{display:block;font-size:13px;line-height:1.35}
#kskFlowBar .k-dau button{background:none;border:0;color:#fff;width:36px;height:42px;display:grid;place-items:center;border-radius:8px}
#kskFlowBar .k-than{padding:10px;display:grid;gap:8px;overflow-y:auto;max-height:calc(100vh - 130px)}
#kskFlowBar .k-g3 .k-nut{font-size:13px;gap:5px;padding:5px 4px}
#kskFlowBar .k-o{border-radius:10px;padding:5px;text-align:center}
#kskFlowBar .k-o b{display:block;font-size:22px;line-height:1.15}
#kskFlowBar #kskTD{display:block;width:100%;min-height:66px;border:0;border-radius:12px;padding:11px 12px;text-align:left;background:var(--v);color:var(--v2)}
#kskFlowBar #kskTD.bat{background:var(--x);color:#fff}
#kskFlowBar #kskTD .d1{display:flex;gap:9px;align-items:center;font-size:16px;font-weight:700;line-height:1.2}
#kskFlowBar #kskTD .d1 .k-i{width:24px;height:24px}
#kskFlowBar #kskTD .ts{margin-left:auto;font-size:18px;white-space:nowrap}
#kskFlowBar #kskTD .d2{display:block;font-size:13px;margin-top:5px}
#kskFlowBar #kskTD .d3{display:block;height:6px;border-radius:3px;background:#ffffff55;overflow:hidden;margin-top:6px}
#kskFlowBar #kskTD .d3 i{display:block;height:6px;background:#fff}
#kskFlowBar .k-chon{background:#e1eefb;color:#0C447C;border-radius:8px;padding:7px 10px;display:flex;gap:6px;align-items:center}
#kskFlowBar .k-nks{display:grid;gap:5px;max-height:300px;overflow:auto}
${R} .k-nk{border-radius:8px;padding:6px 9px;background:#edf2f0;overflow-wrap:anywhere}
${R} .k-nk.xanh{background:#e3f0d6}
${R} .k-nk.do{background:#fbdede}
${R} .k-nk.vang{background:#fbe8c8}
#kskKyDs{position:fixed;z-index:2147482100;background:#fff;border:2px solid var(--g);border-radius:12px;box-shadow:0 8px 26px #0d2b2340;flex-direction:column;overflow:hidden;resize:both;width:min(840px,calc(100vw - 388px));min-width:min(520px,98vw);min-height:320px}
#kskKyDs .b-h{background:var(--g);color:#fff;padding:6px 6px 6px 14px;display:flex;gap:10px;align-items:center;cursor:move;user-select:none}
#kskKyDs .b-h b{display:block;font-size:15px}
#kskKyDs .b-h small{display:block;font-size:13px}
#kskKyDs .b-h .vien{border:1px solid #ffffff99;border-radius:8px;padding:4px 9px;font-size:13px;white-space:nowrap}
${R} :is(.b-h,.h-d) button{background:none;border:0;color:#fff;width:42px;height:42px;display:grid;place-items:center;border-radius:8px}
#kskKyDs .b-t{padding:10px 12px 0}
#kskKyDs .b-t .k-nut{min-height:44px;font-weight:700}
#kskKyDs .b-k{padding:10px 12px 0;display:grid;gap:8px}
#kskKyDs .b-k .d{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr) auto;gap:6px}
#kskKyDs .b-k textarea{min-height:104px;resize:vertical;white-space:pre;overflow:auto;font-size:13px}
#kskKyDs .b-k .ng{display:grid;grid-template-columns:auto 112px auto 112px minmax(0,1fr);gap:6px;align-items:center}
#kskKyDs .b-o{padding:10px 12px}
#kskKyDs .oo{display:flex;align-items:center;gap:8px;min-height:46px;padding:5px 11px;border:2px solid transparent;border-radius:10px;text-align:left;width:100%}
#kskKyDs .oo b{margin-left:auto;font-size:21px}
#kskKyDs .oo[aria-pressed=true]{border-color:currentColor}
#kskKyDs .b-d{flex:1;overflow:auto;border-top:1px solid var(--ln)}
#kskKyDs .ph{display:flex;gap:10px;align-items:center;background:#edf2f0;font-weight:700;padding:8px 12px;border-bottom:1px solid var(--ln)}
#kskKyDs .r{display:grid;grid-template-columns:18px 44px minmax(0,1fr) auto 62px;gap:10px;align-items:center;padding:6px 12px;border-bottom:1px solid #e3eae6}
#kskKyDs .r.k4{grid-template-columns:18px 44px minmax(0,1fr) auto}
#kskKyDs .r.dang{background:#e1eefb}
#kskKyDs .r .cs{display:flex;flex-wrap:wrap;gap:4px;justify-content:flex-end}
#kskKyDs .r .k-nut{min-height:32px;padding:3px 8px}
#kskKyDs .b-f{border-top:1px solid var(--ln);padding:10px 12px;display:grid;gap:8px;background:#fff}
.kskHop{position:fixed;inset:0;background:#0b1a16a6;display:grid;place-items:center;padding:12px;z-index:2147483001}
${R} .h-h{background:#fff;border-radius:14px;width:min(760px,100%);max-height:calc(100vh - 24px);display:flex;flex-direction:column;overflow:hidden}
${R} .h-h.be{width:min(440px,100%)}
${R} .h-d{background:var(--g);color:#fff;padding:6px 6px 6px 16px;display:flex;align-items:center;gap:10px;min-height:48px}
${R} .h-d b{flex:1;font-size:16px}
${R} .h-n{padding:14px 16px;overflow:auto;display:grid;gap:12px}
${R} .h-c{padding:10px 16px 12px;border-top:1px solid var(--ln);display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end}
${R} h3{margin:0;font-size:15px}
${R} .k-muc{border:1px solid var(--ln);border-radius:10px;padding:10px 12px;display:grid;gap:8px}
${R} .k-m3{grid-template-columns:150px minmax(0,1fr) 170px;align-items:center}
${R} .k-luoi{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:8px 14px}
${R} .k-t{display:flex;gap:8px;align-items:center}
${R} .k-c{display:grid;gap:3px;font-size:13px}
${R} .k-bs{border-top:1px solid #e3eae6;padding-top:8px;display:grid;gap:8px}
#kskKyBanner{position:fixed;left:50%;top:10px;transform:translateX(-50%);z-index:2147482500;background:#fff3e0;border:2px solid #c75300;border-radius:8px;padding:6px 14px;font:700 14px/1.4 Arial,sans-serif;color:#1c2522;max-width:calc(100% - 32px);text-align:center;pointer-events:none}
@media (max-width:899px){#kskKyDs{width:calc(100vw - 16px)}#kskKyDs .r,#kskKyDs .r.k4{grid-template-columns:20px minmax(0,1fr) 62px;gap:4px 10px}#kskKyDs .r .stt{display:none}#kskKyDs .r .cs{grid-column:2/-1;grid-row:2;justify-content:flex-start}#kskKyDs .b-k .ng{grid-template-columns:auto minmax(0,1fr)}${R} .k-m3{grid-template-columns:minmax(0,1fr)}}
@media (prefers-reduced-motion:reduce){${R} *{transition:none!important}}`;
  d.head.appendChild(s);
};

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
  const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V'];
  const DEFAULT_CFG = {
    textNormal: 'Bình thường',
    none: 'Không',
    noiThuong: '5m',
    noiTham: '0.5m',
    phanLoai: '1',
    saveMode: 'section',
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
    ['thiLuc','hamTren','hamDuoi','exclude','autoGender','overwrite'].forEach((k) => { delete o[k]; });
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
  // ---- Dữ liệu đã lưu trên HIS của người đang mở phiếu (chỉ đọc). Đối chiếu trước khi điền nên không bao giờ ghi đè.
  const TOP = (() => { try { return (typeof unsafeWindow !== 'undefined' ? unsafeWindow : window).top; } catch (e) { return window; } })();
  const J = (() => { try { return (typeof unsafeWindow !== 'undefined' ? unsafeWindow : window).jQuery || null; } catch (e) { return null; } })();
  const maO = (id) => 'KSKT18_' + id.replace(/^(txt|cbo)/, '');
  const tenNgan = (s) => s.label.replace(/^.*› /, '');
  // Mã hồ sơ của đúng phiếu này, ghi lại lúc bấm mở: trong lúc phiếu đang tải bạn có thể đã bấm sang người khác trên lưới
  const hsPhieu = () => {
    try { const v = JSON.parse(GM_getValue('kskKy.mo.v1', '') || 'null'); if (v && v.hs && Math.abs(performance.timeOrigin - v.t) < 2000) return v.hs; } catch (e) { }
    const e = TOP.document.getElementById('hidHOSOBENHANID'); return e ? String(e.value || '').trim() : '';
  };
  function docDaLuu() {
    const hs = hsPhieu();
    if (!hs) throw new Error('không thấy mã hồ sơ của người đang mở phiếu');
    const d = TOP.jsonrpc.AjaxJson.ajaxCALL_SP_O('KSK.LOAD.DATA', JSON.stringify({ HOSOBENHANID: hs, LOAIKSKID: '4', MALOAIKSK: 'KSKT18', RPT_CODE: 'KSK_TREN_18T_TOANDAN' }));
    const rows = Array.isArray(d) ? d : [], m = {}, ky = {};
    rows.forEach((x) => { if (x && x.MA_TIEUDE) m[String(x.MA_TIEUDE).trim()] = String(x.NOIDUNG == null ? '' : x.NOIDUNG).trim(); });
    SECTIONS.forEach((s) => { const r = rows.filter((x) => String(x.LOAICHUYENKHOA || '').toUpperCase() === s.lck); ky[s.lck] = r.length > 0 && r.every((x) => String(x.FLAG_CA) === '1'); });
    return { ky, cua: (id) => m[maO(id)], co: (id) => !isUnset(m[maO(id)] || '') };
  }
  // Chờ phiếu tải xong: nội dung đã lưu đã hiện đủ, ô chọn đã có danh sách, các ô không còn tự đổi
  const oCua = (s) => [...s.fields.map((f) => f.id), s.cls, s.doc];
  async function choPhieu(secs) {
    let luu = null, loi = '';
    for (let i = 0; i < 3 && !luu; i++) { if (i) await sleep(500); try { luu = docDaLuu(); } catch (e) { loi = e.message; } }
    if (!luu) return { luu, loi, thieu: secs };
    const t0 = Date.now(); let cu = null, yen = t0, bam = false;
    for (;;) {
      const troi = Date.now() - t0;
      const nay = secs.map((s) => oCua(s).map((id) => { const e = $(id); return e ? e.value + '/' + (e.options ? e.options.length : '') : '-'; }).join()).join('|');
      if (nay !== cu || (troi < 5000 && document.readyState !== 'complete') || (troi < 3000 && J && J.active > 0)) { cu = nay; yen = Date.now(); }
      const thieu = secs.filter((s) => s.fields.some((f) => $(f.id) && luu.co(f.id) && !$(f.id).value.trim() && !userEdited(f.id)));
      const coDS = secs.every((s) => [s.cls, s.doc].every((id) => !$(id) || $(id).options.length > 1));
      if ((Date.now() - yen >= 300 && !thieu.length && (coDS || troi > 4000)) || troi > 12000) return { luu, loi, thieu };
      if (!bam && troi > 1200 && (thieu.length || !coDS)) { bam = true; await ensureRendered(secs, true); }   // có thể HIS chỉ đổ dữ liệu khi mở từng thẻ
      await sleep(60);
    }
  }
  const TU_CHOI = /kết thúc|khóa|khoá|không thể|không có quyền|không được phép|không thành công|thất bại/i;   // lời HIS từ chối lưu hoặc ký
  const loiHIS = (ms) => { const m = ms.filter((x) => TU_CHOI.test(x)).pop(); return m ? ', HIS báo "' + m + '"' : ''; };
  async function choThongBao(ms) { const t = Date.now(); for (;;) { const m = dismissAlerts(); if (m.length || Date.now() - t >= ms) return m; await sleep(50); } }
  async function ensureRendered(secs, het) {
    const need = () => secs.flatMap(oCua).filter((id) => !$(id));
    if (!het && !need().length) return [];
    for (const id of TAB_IDS) {
      const b = $(id); if (!b) continue;
      b.click();
      for (const t = Date.now(); (het || need().length) && Date.now() - t < 250;) await sleep(40);
      if (!het && !need().length) break;
    }
    const first = $(TAB_IDS[0]);
    if (first) first.click();
    await sleep(60);
    return need();
  }
  let bao = { cho: [], loi: [], ca: false };          // kết quả gửi về trang Khám bệnh
  const khongKy = new Map(), vuaDien = new Set();      // mục chưa chắc đã lưu đúng trên HIS thì không ký
  const buoc = (txt, phan) => GM_setValue('kskKy.buoc.v1', JSON.stringify({ t: Date.now(), txt, phan }));
  let running = false;
  async function autoFill(opts) {
    if (running) return;
    running = true;
    const t0 = Date.now(), noi = (l, ms) => (opts && opts.im ? [].concat(l).forEach((x) => console.log('[KSK]', x)) : toast(l, ms));
    const btn = $('kskAutoFill');
    if (btn) btn.disabled = true;
    bao = { cho: [], loi: [], ca: false }; khongKy.clear(); vuaDien.clear();
    try {
      if (!(opts && opts.batch) && window.__kskAssign && !(await window.__kskAssign.ensure())) { noi('Đã huỷ, chưa điền gì.'); bao.loi.push('bạn đã hủy ở hộp chia mục'); return ['Đã huỷ']; }
      const cfg = loadCfg();
      const rep = { review: [], filled: [], signed: [], noDoctor: [], badDoctor: [], notMine: [], missing: [], msgs: [], errs: [], mine: [] };
      const toSave = [], daDat = new Map();   // daDat: giá trị các ô ngay sau khi điền, để biết HIS đã lưu đúng chưa
      const myId = $('user_id') ? $('user_id').value : '';
      const prof = currentProfile();
      if (cfg.onlyMine && !prof && !myId) {
        const m = '⚠ Không xác định được mục của bạn nên không điền gì. Đăng nhập bằng nút 🔑 hoặc đặt bác sĩ từng mục trong Cài đặt.';
        noi([profMismatch, m], 20000); bao.loi.push('không xác định được mục của bạn');
        return [profMismatch, m].filter(Boolean);
      }
      const filterMine = cfg.onlyMine;
      if (prof) rep.msgs.push('Theo phân công của ' + (prof.label || prof.hisUser));
      if (profMismatch) rep.errs.push(profMismatch);
      const cua = SECTIONS.filter((s) => isMine(s, cfg, prof, myId)), xem = cfg.saveMode === 'main' ? SECTIONS : cua;
      buoc('Mở phiếu, đối chiếu dữ liệu đã lưu', 0.15);
      rep.missing = await ensureRendered(xem);
      const { luu, loi, thieu } = await choPhieu(xem);
      if (!luu || (cfg.saveMode === 'main' && thieu.length)) {
        const m = (luu ? 'Phiếu chưa hiện đủ nội dung đã lưu trên HIS' : 'Không đọc được dữ liệu đã lưu trên HIS (' + loi + ')') + ' nên không điền, không ký.';
        cua.forEach((s) => khongKy.set(s.lck, 'chưa đối chiếu được với HIS'));
        noi('⚠ ' + m, 20000); bao.loi.push(luu ? 'phiếu chưa hiện đủ nội dung đã lưu' : 'không đọc được dữ liệu đã lưu trên HIS');
        return ['⚠ ' + m];
      }
      for (const s of SECTIONS) {
        if (stopped(t0)) { rep.errs.push('đã dừng theo yêu cầu (⏹)'); break; }
        const assigned = cfg.doctors[s.lck] || '';
        if (filterMine && prof) {
          if (!(prof.sections || []).includes(s.lck)) { rep.notMine.push(s.label); continue; }
        } else if (filterMine && assigned !== myId) { (assigned ? rep.notMine : rep.noDoctor).push(s.label); continue; }
        if (isSigned(s.lck) || luu.ky[s.lck]) { rep.signed.push(s.label); continue; }
        if (thieu.includes(s)) {
          khongKy.set(s.lck, 'phiếu chưa hiện nội dung đã lưu'); rep.errs.push(s.label + ': phiếu chưa hiện nội dung đã lưu trên HIS nên không điền, không ký');
          bao.loi.push(tenNgan(s) + ': phiếu chưa hiện nội dung đã lưu'); continue;
        }
        let touched = false;
        for (const f of s.fields) {
          const el = $(f.id);
          const val = cfg[f.cfg];
          if (!el || !val) continue;
          if (userEdited(f.id)) { rep.mine.push(s.label); continue; }
          if (el.value.trim() !== '') continue;
          if (setVal(el, val)) { touched = true; vuaDien.add(s.lck); }
        }
        const c = $(s.cls);
        const plain = (v) => String(v || '').normalize('NFC').toLowerCase().replace(/[\s.]+/g, ' ').trim();
        const other = s.fields.some((f) => { const el = $(f.id); return !!el && !!el.value.trim() && plain(el.value) !== plain(cfg[f.cfg]); });
        if (c && isUnset(c.value)) {
          if (luu.co(s.cls) && !userEdited(s.cls)) { if (setSelect(c, luu.cua(s.cls))) touched = true; }   // phân loại bác sĩ đã lưu
          else if (other) rep.review.push(s.label);
          else if (!userEdited(s.cls) && setSelect(c, cfg.phanLoai)) touched = true;
        }
        const d = $(s.doc);
        const dv = filterMine && myId ? myId : cfg.doctors[s.lck];
        if (d && userEdited(s.doc)) {}
        else if (d) {
          if (!dv) rep.noDoctor.push(s.label);
          else if (d.value !== dv) {
            if (setSelect(d, dv)) touched = true; else rep.badDoctor.push(s.label);
          }
        }
        if (touched) { rep.filled.push(s.label); toSave.push(s); daDat.set(s.lck, new Map(oCua(s).map((id) => [id, $(id) ? $(id).value : '']))); }
      }
      const bamLuu = async (s) => {
        const b = s ? findSaveBtn(s.lck) : $('btnLuu');
        if (!b) { rep.errs.push('Không thấy nút Lưu' + (s ? ' của ' + s.label : ' chung')); return; }
        b.click(); rep.msgs.push(...await choThongBao(s ? 150 : 400));
      };
      if (toSave.length && cfg.saveMode === 'none') {   // bạn chọn tự bấm Lưu: chưa lưu thì không ký
        toSave.forEach((s) => khongKy.set(s.lck, 'chưa bấm Lưu')); bao.loi.push('Cài đặt đang là "Chỉ điền, bạn tự bấm Lưu" nên chưa ký');
      }
      if (toSave.length && cfg.saveMode !== 'none') {
        buoc('Lưu ' + toSave.map(tenNgan).join(', '), 0.35);
        for (const s of cfg.saveMode === 'main' ? [null] : toSave) {
          if (stopped(t0)) { rep.errs.push('đã dừng theo yêu cầu (⏹) trước khi lưu hết'); break; }
          await bamLuu(s);
        }
        // Đọc lại HIS: mục nào chưa lưu được thì bấm Lưu lại 1 lần, vẫn chưa được thì không ký
        const chuaLuu = (l, s) => { const v = (id) => !isUnset((daDat.get(s.lck).get(id) || '').trim()); return (v(s.sumId) && !l.co(s.sumId)) || (v(s.cls) && l.cua(s.cls) != null && !l.co(s.cls)); };
        let con = toSave;
        for (let i = 0; i < 8 && con.length && !stopped(t0); i++) {
          if (i) { await sleep(i < 3 ? 200 : 500); rep.msgs.push(...dismissAlerts()); }
          if (i === 3) {
            con.forEach((s) => daDat.get(s.lck).forEach((v, id) => { const e = $(id); if (e && !isUnset(v.trim()) && isUnset(e.value.trim())) (e.tagName === 'SELECT' ? setSelect : setVal)(e, v); }));   // phiếu tải chậm vừa xóa ô đã điền
            for (const s of cfg.saveMode === 'main' ? [null] : con) await bamLuu(s);
          }
          try { const l = docDaLuu(); con = con.filter((s) => chuaLuu(l, s)); } catch (e) { console.warn('[KSK] chưa đọc lại được HIS:', e.message); }
        }
        if (!stopped(t0)) con.forEach((s) => {
          khongKy.set(s.lck, 'HIS chưa lưu được'); rep.errs.push(s.label + ': HIS chưa lưu được nên không ký'); bao.loi.push('HIS chưa lưu được ' + tenNgan(s) + loiHIS(rep.msgs));
        });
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
      noi(L, 25000);
      return L;
    } catch (e) {
      noi('Lỗi script: ' + e.message); bao.loi.push('lỗi script khi điền: ' + e.message);
      SECTIONS.forEach((s) => khongKy.set(s.lck, 'lỗi khi điền'));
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
  const cuaToi = () => { const cfg = loadCfg(), prof = currentProfile(), myId = $('user_id') ? $('user_id').value : ''; return SECTIONS.filter((s) => isMine(s, cfg, prof, myId)); };
  const ndMuc = (s) => s.fields.map((f) => ($(f.id) ? $(f.id).value.trim() : '')).filter(Boolean).join(' · ');
  async function preview() {
    const cua = cuaToi();
    await ensureRendered(cua);
    return cua.filter((s) => !isSigned(s.lck)).map((s) => {
      const c = $(s.cls);
      return {
        lck: s.lck, label: tenNgan(s), text: ndMuc(s), vua: vuaDien.has(s.lck), khong: khongKy.get(s.lck) || '',
        loai: c && !isUnset(c.value) && c.selectedIndex >= 0 ? c.options[c.selectedIndex].text.trim() : '',
      };
    });
  }
  // Phân loại bạn vừa chọn ở hộp xem lại: đặt vào phiếu rồi bấm Lưu của mục đó
  async function chonLoai(m) {
    for (const s of SECTIONS) {
      const v = m && m[s.lck], b = findSaveBtn(s.lck);
      if (!v || isSigned(s.lck) || !setSelect($(s.cls), v) || !b) continue;
      b.click(); await choThongBao(300);
    }
  }
  function allSigned() {
    const mine = cuaToi();
    return mine.length > 0 && mine.every((s) => isSigned(s.lck));
  }
  const soPopup = () => { try { return [...TOP.document.querySelectorAll('iframe[id$="ifmView"]')].filter((f) => f.getClientRects().length > 0).length; } catch (e) { return 0; } };   // phiếu KSK là 1, thêm hộp đăng nhập CA là 2
  let signing = false;
  async function autoSign(opts) {
    if (signing) return; signing = true;
    const t0 = Date.now(), im = !!(opts && opts.im), noi = (l, ms) => (im ? [].concat(l).forEach((x) => console.log('[KSK]', x)) : toast(l, ms));
    const btn = $('kskAutoSign'); if (btn) btn.disabled = true;
    if (!(opts && opts.chuoi)) { khongKy.clear(); bao = { cho: [], loi: [], ca: false }; }   // bạn tự bấm nút ký trong phiếu
    try {
      if (!(opts && opts.batch) && window.__kskAssign && !(await window.__kskAssign.ensure())) { noi('Đã huỷ, chưa ký gì.'); bao.loi.push('bạn đã hủy ở hộp chia mục'); return ['Đã huỷ']; }
      const cfg = loadCfg();
      const prof = currentProfile();
      const myId = $('user_id') ? $('user_id').value : '';
      if (!prof && cfg.onlyMine && !myId) { noi('Không xác định được mục của bạn: hãy đăng nhập bằng nút 🔑 hoặc đặt bác sĩ cho từng mục trong ⚙.'); bao.loi.push('không xác định được mục của bạn'); return ['Không xác định được mục của bạn']; }
      const cua = SECTIONS.filter((s) => isMine(s, cfg, prof, myId));
      await ensureRendered(cua);
      const rep = { ok: [], signed: [], skip: [], fail: [], msgs: [] };
      let signUser = '';
      try { if (!profMismatch) signUser = (JSON.parse(GM_getValue('kskAuto.cur.v1', '') || 'null') || {}).hisUser || ''; } catch (e) {}
      GM_setValue('kskAuto.sign.v1', JSON.stringify({ t: Date.now(), u: signUser }));
      const n = cua.filter((s) => !isSigned(s.lck)).length; let i = 0;
      for (const s of cua) {
        if (stopped(t0)) { rep.fail.push('đã dừng theo yêu cầu (⏹)'); break; }
        if (isSigned(s.lck)) { rep.signed.push(s.label); continue; }
        i++;
        if (khongKy.has(s.lck)) { rep.skip.push(s.label + ' (' + khongKy.get(s.lck) + ')'); continue; }
        const c = $(s.cls);
        if (!c || isUnset(c.value)) { rep.skip.push(s.label + ' (chưa có phân loại)'); bao.cho.push({ lck: s.lck, nd: ndMuc(s) }); continue; }
        if (opts && opts.chuoi && cfg.textNormal && !ndMuc(s)) { rep.skip.push(s.label + ' (ô nội dung đang trống)'); bao.loi.push(tenNgan(s) + ': ô nội dung đang trống'); continue; }
        const nut = () => document.querySelector('button#btnKySo[loai-chuyen-khoa="' + s.lck + '"]');
        const ky = await waitFor(() => { const k = nut(); return k && !inactive(k) ? k : null; }, 6000, 60);
        if (!ky) { rep.skip.push(s.label + ' (nút ký đang mờ)'); bao.loi.push(tenNgan(s) + ': nút ký của HIS đang mờ'); continue; }
        buoc(tenNgan(s) + ': ' + (vuaDien.has(s.lck) ? 'đã điền "' + ndMuc(s) + '"' : 'giữ nguyên nội dung') + ', đang ký', 0.45 + 0.45 * (i - 1) / n);
        noi('Đang ký: ' + s.label + '…', 120000);
        let dong = false, lai = false;   // dong: HIS đã có phản ứng sau khi bấm Ký số
        const nghe = () => { dong = true; }; try { J(document).on('ajaxSend', nghe); } catch (e) { dong = true; }
        ky.click();
        const t1 = Date.now(); let done = false, asked = false, chan = '', luc = 0;   // chan: lời HIS từ chối ký
        while (!done && !stopped(t0) && Date.now() - t1 < 120000 && !(chan && Date.now() - luc > 8000)) {
          await sleep(150);
          const tb = acceptAlertify(); tb.forEach((m) => rep.msgs.push(s.label + ': ' + m));
          if (tb.length || (J && J.active > 0) || soPopup() > 1) { dong = true; luc = Date.now(); }   // từ chối rồi mà 8 giây HIS không làm gì thêm thì thôi chờ
          chan = tb.find((m) => TU_CHOI.test(m)) || chan;
          if (!dong && !lai && Date.now() - t1 > 20000) { lai = true; const k = nut(); if (k && !inactive(k)) k.click(); }   // 20 giây HIS không phản ứng gì: cú bấm đầu chưa ăn, bấm lại 1 lần
          if (!asked && askingBox()) { asked = true; buoc('HIS đang hỏi xác nhận, bạn đọc và tự chọn', 0.5); toast('⚠ HIS đang hỏi xác nhận, bạn đọc và tự chọn.', 30000); }
          done = isSigned(s.lck);
        }
        try { J(document).off('ajaxSend', nghe); } catch (e) {}
        if (!done) { rep.fail.push(s.label); if (chan) bao.loi.push(tenNgan(s) + loiHIS([chan])); else bao.ca = !stopped(t0); break; }
        rep.ok.push(s.label);
        await sleep(100); acceptAlertify().forEach((m) => rep.msgs.push(s.label + ': ' + m));
      }
      const L = [`Đã ký ${rep.ok.length} mục` + (rep.ok.length ? ': ' + rep.ok.join(', ') : '') + '.'];
      if (rep.signed.length) L.push('Đã ký từ trước: ' + rep.signed.join(', '));
      if (rep.skip.length) L.push('Bỏ qua: ' + rep.skip.join('; '));
      if (rep.fail.length) L.push('KHÔNG xác nhận được ký: ' + rep.fail.join(', ') + ' — dừng lại, kiểm tra cửa sổ SmartCA/e-Seal rồi chạy lại.');
      if (rep.msgs.length) L.push('Thông báo của HIS: ' + rep.msgs.join(' | '));
      if (!(opts && opts.chuoi) || rep.skip.length || rep.fail.length) noi(L, 40000);
      return L;
    } catch (e) {
      noi('Lỗi khi ký số: ' + e.message); bao.loi.push('lỗi khi ký số: ' + e.message); return ['Lỗi khi ký số: ' + e.message];
    } finally {
      GM_setValue('kskAuto.sign.v1', ''); signing = false; if (btn) btn.disabled = false;
    }
  }
  window.__kskRun = { autoFill, autoSign, preview, allSigned, chonLoai, bao: () => bao };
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
  const veIc = (n)=>{const d=h('span',{});d.innerHTML=window.__kskIc(n);return d.firstChild;};
  const nut = (i,t,fn,cls,title)=>{const b=h('button',{type:'button',class:'k-nut'+(cls?' '+cls:''),title:title||'',onclick:fn});if(i)b.append(veIc(i));b.append(h('span',{},t));return b;};
  const bar = (kids)=>{window.__kskCss();const st=readJSON(BAR_KEY,{})||{};const body=h('div',{class:'k-than'},kids);const tgl=h('button',{type:'button'});const head=h('div',{class:'k-dau',title:'Kéo để di chuyển'},veIc('kham'),h('div',{style:'flex:1'},h('b',{},'KSK trên 18 tuổi'),h('small',{id:'kskKyHead'})),h('div',{id:'kskRing'}),tgl);const el=h('div',{id:'kskFlowBar'},head,body);
    let y=typeof st.y==='number'?st.y:null;
    // Bảng cao thấp thay đổi theo việc đang chạy, luôn giữ trong màn hình
    const giu=()=>{if(y===null)return;el.style.top=Math.max(0,Math.min(y,window.innerHeight-el.offsetHeight-4))+'px';};
    const place=(x,y1)=>{y=Math.max(0,Math.min(y1,window.innerHeight-46));el.style.left=Math.min(Math.max(0,x),Math.max(0,window.innerWidth-60))+'px';el.style.right='auto';el.style.bottom='auto';giu();};
    if(typeof st.x==='number'&&y!==null)place(st.x,y);else{y=null;el.style.right='12px';el.style.bottom='60px';}
    const collapse=(c)=>{body.hidden=c;tgl.replaceChildren(veIc(c?'len':'xuong'));tgl.setAttribute('aria-label',c?'Mở rộng bảng nhỏ':'Thu gọn bảng nhỏ');tgl.title=c?'Mở rộng':'Thu gọn';};collapse(!!st.c);
    tgl.addEventListener('click',(e)=>{e.stopPropagation();const c=!body.hidden;collapse(c);writeJSON(BAR_KEY,Object.assign(readJSON(BAR_KEY,{})||{},{c}));});
    head.addEventListener('mousedown',(e)=>{if(tgl.contains(e.target)||e.button!==0)return;const r=el.getBoundingClientRect();const dx=e.clientX-r.left,dy=e.clientY-r.top;const move=(ev)=>place(ev.clientX-dx,ev.clientY-dy);const up=()=>{document.removeEventListener('mousemove',move);document.removeEventListener('mouseup',up);const r2=el.getBoundingClientRect();writeJSON(BAR_KEY,Object.assign(readJSON(BAR_KEY,{})||{},{x:Math.round(r2.left),y:Math.round(r2.top)}));};document.addEventListener('mousemove',move);document.addEventListener('mouseup',up);e.preventDefault();});
    document.body.appendChild(el);giu();if(typeof ResizeObserver==='function')new ResizeObserver(giu).observe(el);window.addEventListener('resize',giu);return body;};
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
  const CFG_DEF={textNormal:'Bình thường',none:'Không',noiThuong:'5m',noiTham:'0.5m',phanLoai:'1',saveMode:'section',onlyMine:true,review:true,doctors:{}};
  const loadCfg=()=>{const o=readJSON(CFG_KEY,{})||{};['thiLuc','hamTren','hamDuoi','exclude','autoGender','overwrite'].forEach((k)=>{delete o[k];});return Object.assign({},CFG_DEF,o,{doctors:Object.assign({},o.doctors||{})});};
  const dauHop=(t,dong)=>{const x=h('button',{type:'button','aria-label':'Đóng',onclick:dong});x.append(veIc('x'));return h('div',{class:'h-d'},h('b',{},t),x);};
  function openSettings(target){
    closeSettings();window.__kskCss();
    const profiles=readJSON(KEY.profiles,[]);
    const cfg=loadCfg();
    const docCache=readJSON('kskAuto.docList.v1',null);
    const docs=(docCache&&docCache.list)||[];
    const inp=(val,ph,type)=>{const i=h('input',{type:type||'text',placeholder:ph||''});i.value=val||'';return i;};
    const nhan=(t,el)=>h('label',{class:'k-c'},t,el);
    const tick=(c,t)=>h('label',{class:'k-t'},c,t);
    const chk=(v)=>{const c=h('input',{type:'checkbox'});c.checked=!!v;return c;};
    const the=(ma,tieuDe,...kids)=>h('div',{class:'k-muc','data-sec':ma},h('h3',{},tieuDe),...kids);
    const ten=(x)=>x.label.replace(/^.*› /,'');
    const pRows=[];const pBox=h('div',{class:'k-cot'});
    const addRow=(p={},mo)=>{const r={label:inp(p.label,'Tên hiển thị'),hisUser:inp(p.hisUser),hisPass:inp(p.hisPass,'','password'),caUser:inp(p.caUser),caPass:inp(p.caPass,'','password')};
      r.chks=SECS.map((x)=>{const c=chk((p.sections||[]).includes(x.lck));return{lck:x.lck,t:ten(x),el:c,node:tick(c,ten(x))};});
      const b=h('b',{}),phu=h('div',{class:'k-mu k-nho'});
      const tom=()=>{const m=r.chks.filter((c)=>c.el.checked).map((c)=>c.t),mk=(v)=>(v?'đã lưu':'chưa có');b.textContent=r.label.value.trim()||r.hisUser.value.trim()||'Bác sĩ mới';phu.textContent=(m.length?m.join(', '):'Chưa phân công mục nào')+'. Mật khẩu HIS: '+mk(r.hisPass.value)+', CA: '+mk(r.caPass.value);};
      const ct=h('div',{class:'k-cot'},h('div',{class:'k-luoi'},nhan('Tên hiển thị',r.label),nhan('Tên đăng nhập HIS',r.hisUser),nhan('Mật khẩu HIS',r.hisPass),nhan('Tài khoản CA',r.caUser),nhan('Mật khẩu CA',r.caPass)),h('b',{class:'k-nho'},'Mục phụ trách'),h('div',{class:'k-luoi'},...r.chks.map((c)=>c.node)),h('div',{class:'k-hang'},nut('x','Xóa bác sĩ này',()=>{r.row.remove();pRows.splice(pRows.indexOf(r),1);},'xoa')));
      const sua=nut('trong','Sửa',()=>{ct.hidden=!ct.hidden;tom();});ct.hidden=!mo;
      r.row=h('div',{class:'k-bs'},h('div',{class:'k-hang',style:'flex-wrap:nowrap'},h('div',{style:'flex:1'},b,phu),sua),ct);ct.addEventListener('input',tom);ct.addEventListener('change',tom);tom();
      pRows.push(r);pBox.appendChild(r.row);return r;};
    profiles.forEach((p)=>addRow(p));if(!profiles.length)addRow({},true);
    const mkDoc=(val)=>{const sl=h('select',{},h('option',{value:''},'Không đặt (bỏ qua)'),docs.map((d)=>h('option',{value:d.value},d.text)));
      if(val&&!docs.some((d)=>d.value===val))sl.appendChild(h('option',{value:val},'(mã '+val+', đã lưu trước đó)'));sl.value=val||'';return sl;};
    const docSel={};const allSel=mkDoc('');
    const docRows=SECS.map((x)=>{docSel[x.lck]=mkDoc(cfg.doctors[x.lck]);return nhan(ten(x),docSel[x.lck]);});
    const fText=inp(cfg.textNormal),fThuong=inp(cfg.noiThuong,'để trống = không điền'),fTham=inp(cfg.noiTham,'để trống = không điền'),fNone=inp(cfg.none,'để trống = không điền');
    const ROMAN=['','I','II','III','IV','V'];
    const plSel=h('select',{},['1','2','3','4','5'].map((v)=>h('option',{value:v},'Loại '+ROMAN[+v])));plSel.value=cfg.phanLoai;
    const luu=[['section','Tự bấm Lưu từng mục sau khi điền'],['main','Chỉ bấm nút Lưu chung ở dưới phiếu'],['none','Chỉ điền, bạn tự bấm Lưu']].map(([v,t])=>{const r=h('input',{type:'radio',name:'kskLuu',value:v});r.checked=cfg.saveMode===v;return{r,node:tick(r,t)};});
    const chkMine=chk(cfg.onlyMine),chkReview=chk(cfg.review!==false);
    const MUC_DEF=['TIEUHOA','THANTIETNIEU','NOITIET'];
    const mucCur=(()=>{const v=readJSON('kskKy.muc.v1',null);return Array.isArray(v)&&v.length?v:MUC_DEF;})();
    const mucChk=SECS.map((x)=>{const c=chk(mucCur.includes(x.lck));return{lck:x.lck,el:c,node:tick(c,ten(x))};});
    const mucNote=h('div',{class:'k-do'});
    const box=h('div',{class:'h-n'},
      the('acc','1. Tài khoản bác sĩ',h('div',{class:'k-mu k-nho'},'Mật khẩu lưu dạng chữ thường trong Tampermonkey của máy này.'),pBox,h('div',{},nut('them','Thêm bác sĩ',()=>addRow({},true)))),
      the('assign','2. Bác sĩ khám của từng mục',
        docs.length?h('div',{class:'k-mu k-nho'},'Danh sách bác sĩ đọc từ phiếu KSK lúc '+new Date(docCache.t).toLocaleString('vi-VN')+'.')
                   :h('div',{class:'k-do'},'Chưa có danh sách bác sĩ. Bấm Ký Người Đang Chọn một lần để script đọc danh sách, rồi mở lại bảng này.'),
        h('div',{class:'k-hang'},h('div',{style:'flex:1 1 240px'},nhan('Một bác sĩ cho tất cả các mục',allSel)),nut('','Áp dụng cho tất cả',()=>{Object.values(docSel).forEach((x)=>{x.value=allSel.value;});})),
        h('div',{class:'k-luoi'},...docRows)),
      the('mac','3. Giá trị mặc định',h('div',{class:'k-luoi'},nhan('Ô nhận xét các mục khám',fText),nhan('Phân loại',plSel),nhan('Tai mũi họng: nói thường (2 tai)',fThuong),nhan('Tai mũi họng: nói thầm (2 tai)',fTham),nhan('Các bệnh về tai mũi họng',fNone))),
      the('luu','4. Lưu và tùy chọn',...luu.map((x)=>x.node),tick(chkMine,'Chỉ điền và ký mục của bác sĩ đang đăng nhập (bỏ tick là điền và ký tất cả mục)'),tick(chkReview,'Xem tóm tắt trước khi ký')),
      the('muc','5. Mục tính là Đã ký',h('div',{class:'k-luoi'},...mucChk.map((c)=>c.node)),h('div',{},nut('lai','Về 3 mục mặc định',()=>mucChk.forEach((c)=>{c.el.checked=MUC_DEF.includes(c.lck);}))),mucNote));
    const ov=h('div',{id:'kskFlowModal',class:'kskHop'},h('div',{class:'h-h',role:'dialog','aria-modal':'true','aria-label':'Tất cả cài đặt'},dauHop('Tất cả cài đặt',closeSettings),box,
      h('div',{class:'h-c'},
        nut('','Khôi phục mặc định',()=>{if(confirm('Khôi phục cài đặt phiếu KSK về mặc định (bác sĩ từng mục, giá trị, cách lưu)? Tài khoản bác sĩ giữ nguyên.')){GM_setValue(CFG_KEY,'{}');closeSettings();say('Đã khôi phục mặc định');}}),
        nut('','Đóng',closeSettings),
        nut('luu','Lưu cài đặt',()=>{
          const ps=pRows.map((r)=>({label:r.label.value.trim(),hisUser:r.hisUser.value.trim(),hisPass:r.hisPass.value,caUser:r.caUser.value.trim(),caPass:r.caPass.value,sections:r.chks.filter((c)=>c.el.checked).map((c)=>c.lck)})).filter((p)=>p.label||p.hisUser||p.caUser);
          const mucSel=mucChk.filter((c)=>c.el.checked).map((c)=>c.lck);
          if(!mucSel.length){mucNote.textContent='Phải tick ít nhất 1 mục.';mucNote.scrollIntoView({block:'center'});return;}
          writeJSON(KEY.profiles,ps);
          const n=loadCfg();
          n.textNormal=fText.value.trim();n.noiThuong=fThuong.value.trim();n.noiTham=fTham.value.trim();n.none=fNone.value.trim();n.phanLoai=plSel.value;n.saveMode=(luu.find((x)=>x.r.checked)||luu[0]).r.value;
          n.onlyMine=chkMine.checked;n.review=chkReview.checked;delete n.signNoAsk;
          n.doctors={};Object.entries(docSel).forEach(([k,x])=>{if(x.value)n.doctors[k]=x.value;});
          writeJSON(CFG_KEY,n);
          writeJSON('kskKy.muc.v1',mucSel);
          if(typeof window.__kskKyRefresh==='function')window.__kskKyRefresh();
          closeSettings();say('Đã lưu cài đặt',4000);rerender();},'xanh'))));
    ['keydown','keypress','keyup'].forEach((t)=>ov.addEventListener(t,(e)=>{e.stopPropagation();if(t==='keydown'&&e.key==='Escape')closeSettings();}));
    document.body.appendChild(ov);
    const moi=target==='add'?addRow({},true):null;
    const to=moi?moi.row:typeof target==='string'?box.querySelector('[data-sec="'+target+'"]'):null;
    if(to)to.scrollIntoView({block:'start'});
    (moi?moi.label:ov.querySelector('.h-c button:last-child')).focus({preventScroll:true});
  }
  const assignText = (p)=>{const names=(SECS).filter((x)=>(p.sections||[]).includes(x.lck)).map((x)=>x.label);return names.length?'Phụ trách: '+names.join(', '):'Chưa gán khoa (vào ⚙)';};
  async function initLoginWhenReady(){if(/login\.jsp/i.test(location.pathname))return initLogin();const f=await waitFor(()=>{const e=findLoginEls();return e.pw&&e.u&&e.b?e:null;},12000);if(f)initLogin();else initOther();}
  function initLogin(){GM_setValue(KEY.cur,'');{const g=readJSON('kskKy.gom.v1',null);if(g&&!g.auto&&g.owner===myTab()){GM_setValue('kskKy.gom.v1','');GM_setValue('kskKy.xp.v1','');}}const holder=bar([]);rerender=()=>{const profiles=readJSON(KEY.profiles,[]);holder.replaceChildren(h('b',{},'Đăng nhập nhanh'),...profiles.map((p)=>h('div',{class:'k-cot',style:'gap:2px'},nut('','🔑 '+(p.label||p.hisUser),()=>loginAs(p),'','Đăng nhập và đi tiếp tới phiếu KSK'),h('div',{class:'k-mu k-nho'},assignText(p)))),h('div',{class:'k-g2'},nut('','▶▶ Điền tất cả',()=>startBatch('fill'),'','Lần lượt từng bác sĩ: đăng nhập → mở phiếu → Auto điền → đăng xuất'),nut('','▶▶ Ký số tất cả',()=>startBatch('sign'),'','Lần lượt từng bác sĩ: đăng nhập → mở phiếu → Auto ký số → đăng xuất')),h('div',{class:'k-g2'},nut('','🧩 Chia mục trùng',async()=>{const ps=readJSON(KEY.profiles,[]).filter((p)=>p.hisUser);const conf=conflictsOf(ps);if(!conf.length)return say('Không có mục nào trùng giữa các bác sĩ.',4000);const res=await askAssign(conf,readJSON(KEY.assign,{})||{});if(res){writeJSON(KEY.assign,res);say('Đã lưu cách chia mục.',4000);}},'','Chọn ai làm mục mà nhiều bác sĩ cùng tick'),nut('','⚙ Tài khoản, cài đặt',()=>openSettings())));};rerender();batchOnLogin();autoRelogin();}
  const AUTO_KEY='kskKy.auto.v1';
  const myTab=()=>{try{let t=sessionStorage.getItem('kskKy.tab.v1');if(!t){t=Math.random().toString(36).slice(2);sessionStorage.setItem('kskKy.tab.v1',t);}return t;}catch(e){return '';}};
  const xpFresh=()=>{const x=readJSON('kskKy.xp.v1',null);return x&&Date.now()-x.t<10*60*1000&&(x.phase==='go'||x.phase==='back')?x:null;};
  const autoReloginFresh=()=>{const au=readJSON(AUTO_KEY,null);return !!(au&&au.on&&au.reloginAt&&Date.now()-au.reloginAt<5*60*1000)?au:null;};
  function autoRelogin(){const st=readJSON(AUTO_KEY,null);if(!st||!st.on||st.owner!==myTab()||getBatch())return;const addLog=(txt)=>{const lg=readJSON('kskKy.log.v1',[])||[];lg.unshift({t:Date.now(),ten:'—',ma:'',kq:txt});writeJSON('kskKy.log.v1',lg.slice(0,200));};const off=(why)=>{const s=readJSON(AUTO_KEY,{})||{};s.on=false;writeJSON(AUTO_KEY,s);say('Ký Khám Sức Khỏe Tự Động đã tắt: '+why,15000);addLog('Ký Khám Sức Khỏe Tự Động đã tắt: '+why);};if(st.reloginAt&&Date.now()-st.reloginAt<3*60*1000)return off('tự đăng nhập lại không thành công');const p=findProfile(st.prof);if(!p||!p.hisPass)return off('phiên HIS hết hạn, không có tài khoản 🔑 kèm mật khẩu để tự đăng nhập lại');let cancel=false;const note=h('div',{id:'kskKyRelogin',style:'position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:2147483003;background:#fff3e0;border:2px solid #e65100;border-radius:6px;padding:8px 12px;font-size:13px;color:#222;box-shadow:0 2px 8px rgba(0,0,0,.3)'},'Ký Khám Sức Khỏe Tự Động: phiên HIS hết hạn, sau 5 giây tự đăng nhập lại bằng 🔑 '+(p.label||p.hisUser)+' ',h('button',{type:'button',class:'btn btn-sm btn-default',onclick:()=>{cancel=true;note.remove();off('bạn bấm Huỷ ở trang đăng nhập');}},'Hủy (tắt tự động)'));document.body.appendChild(note);setTimeout(()=>{if(cancel)return;note.remove();const s=readJSON(AUTO_KEY,null);if(!s||!s.on)return;s.reloginAt=Date.now();writeJSON(AUTO_KEY,s);addLog('Phiên HIS hết hạn, tự đăng nhập lại '+(p.label||p.hisUser));if(!loginAs(p))off('không đăng nhập lại được (không thấy ô đăng nhập)');},5000);}
  function findLoginEls(){let u=$('login-username'),pw=$('login-password'),b=$('btn-login');if(!pw)pw=document.querySelector('input[type=password]');if(!u&&pw){const form=pw.form||document;u=[...form.querySelectorAll('input')].find((i)=>['text','email',''].includes((i.type||'').toLowerCase())&&i!==pw&&i.type!=='hidden');}if(!b&&pw){const form=pw.form||document;b=[...form.querySelectorAll('button,input[type=submit],input[type=button],a')].find((x)=>/đăng nhập|dang nhap|login/i.test((x.textContent||x.value||'').trim()))||form.querySelector('button[type=submit],input[type=submit]');}return{u,pw,b};}
  function loginAs(p){const{u,pw,b}=findLoginEls();if(!u||!pw||!b){say('Không thấy ô đăng nhập của HIS');return false;}if(!p.hisUser||!p.hisPass){say('Tài khoản này thiếu tên đăng nhập/mật khẩu HIS (vào ⚙ để bổ sung)');return false;}setFlow('room');writeJSON(KEY.cur,{hisUser:p.hisUser});setVal(u,p.hisUser);setVal(pw,p.hisPass);b.click();return true;}
  async function initSelDept(){rerender=()=>{};bar([nut('cd','Tất cả cài đặt',()=>openSettings())]);const f=getFlow();if(!f)return;if(f.stage==='kb'){gotoUrl(URL_KB);return;}if(f.stage!=='room')return;say(xpFresh()?'Đang tự chuyển phòng, đừng thao tác HIS…':'Bước 1/6: thiết lập phòng…',30000);const nav=getNav();const au=autoReloginFresh();if(au){if(au.dept)nav.dept=au.dept;if(au.room)nav.sub=au.room;}const xp=xpFresh();if(xp){const r=xp.phase==='back'?xp.back:xp.to;if(r&&r.dept)nav.dept=r.dept;if(r&&r.sub)nav.sub=r.sub;}const dept=await waitFor(()=>{const s=$('divSelectcboDEPT_ID');return s&&s.options.length>1&&s;},20000);if(!dept)return stopFlow('Dừng: không thấy ô chọn Khoa');if(nav.dept&&dept.value!==nav.dept&&!setSel(dept,nav.dept))return stopFlow('Dừng: Khoa value '+nav.dept+' không có trong danh sách');const sub=$('divSelectcboSUBDEPT_ID');if(nav.sub){const ok=await waitFor(()=>sub&&[...sub.options].some((o)=>o.value===nav.sub),20000);if(!ok)return stopFlow('Dừng: Phòng value '+nav.sub+' không có trong danh sách');if(sub.value!==nav.sub)setSel(sub,nav.sub);}const okBtn=$('divSelectbtnOK');if(!okBtn)return stopFlow('Dừng: không thấy nút Thiết lập phòng');setFlow('kb');okBtn.click();}
  let aborted=false;
  const checkAbort=()=>{if(aborted)throw new Error('đã dừng theo yêu cầu');};
  const gridRows=()=>[...document.querySelectorAll('#grdDSBenhNhan tr.jqgrow')];
  const rowCells=(r)=>[...r.cells].map((c)=>norm(c.textContent));
  const isSelected=(r)=>!!r&&(r.getAttribute('aria-selected')==='true'||r.classList.contains('ui-state-highlight'));
  function findRows(p){const n=norm(p.name),y=norm(p.year),s=norm(p.stt);return gridRows().filter((r)=>{const c=rowCells(r);return c.includes(n)&&(!y||c.includes(y))&&(!s||c.includes(s));});}
  function readSelected(){const row=document.querySelector('#grdDSBenhNhan tr.jqgrow[aria-selected="true"]')||document.querySelector('#grdDSBenhNhan tr.jqgrow.ui-state-highlight');if(!row)return null;const grid=$('grdDSBenhNhan');const view=grid&&grid.closest('.ui-jqgrid');const ths=view?[...view.querySelectorAll('tr.ui-jqgrid-labels th')]:[];const aligned=ths.length===row.cells.length;const idx=(re)=>(aligned?ths.findIndex((th)=>re.test(norm(th.textContent))):-1);const cell=(i)=>(i>=0&&row.cells[i]?row.cells[i].textContent.trim():'');let name=cell(idx(/HO TEN/)),year=cell(idx(/NAM SINH/)),stt=cell(idx(/SO TT/));if(!name||!year||!stt){const t=[...row.cells].map((c)=>c.textContent.trim());year=year||t.find((x)=>/^(19|20)\d{2}$/.test(x))||'';stt=stt||t.find((x)=>/^\d{3,5}$/.test(x)&&x!==year)||'';name=name||t.filter((x)=>/\S+\s+\S+/.test(x)&&!/\d/.test(x)).sort((a,b)=>b.length-a.length)[0]||'';}return{name,year,stt};}
  function triggerGridSearch(){try{const uw=typeof unsafeWindow!=='undefined'?unsafeWindow:window;const g=uw.document.getElementById('grdDSBenhNhan');if(g&&typeof g.triggerToolbar==='function'){g.triggerToolbar();return true;}}catch(e){}['gs_TENBENHNHAN','gs_NAMSINH'].forEach((id)=>{const el=$(id);if(!el)return;['a','Enter'].forEach((k)=>el.dispatchEvent(new KeyboardEvent('keydown',{key:k,keyCode:k==='Enter'?13:65,which:k==='Enter'?13:65,bubbles:true})));});return false;}
  async function openKskForm(warn,im){if(!im)say('Khác → Nhập KSK trên 18 tuổi…',60000);const toggle=$('toolbarIdbtnKHAC');const item=document.querySelector('#toolbarIdbtnKSKTREN18TUOI a');if(!toggle||!item)throw new Error('không thấy menu Khác → Nhập KSK trên 18 tuổi (đã chọn bệnh nhân chưa?)');if(item.parentElement.classList.contains('disabled'))throw new Error('mục "Nhập KSK trên 18 tuổi" đang bị khoá');setFlow('ksk');toggle.click();await waitFor(()=>item.getClientRects().length>0,300,40);item.click();const hs=$('hidHOSOBENHANID');writeJSON('kskKy.mo.v1',{t:Date.now(),hs:hs?String(hs.value||'').trim():''});if(!im&&warn)say(warn,8000);}
  async function openPatient(opts){const im=!!(opts&&opts.im);opts=(opts&&opts.search)?opts:null;aborted=false;try{sessionStorage.removeItem('kskAuto.edited.v1');}catch(e){}const manual=!getBatch()&&!opts;if(manual){const cur=readSelected();if(!cur||!cur.name)return say('Hãy click chọn bệnh nhân trong danh sách trước, rồi bấm Ký Người Đang Chọn.',8000);writeJSON(KEY.patient,cur);try{if(!im)say('Phiếu KSK cho '+cur.name+'…',60000);await openKskForm('',im);return;}catch(e){clearFlow();say('Dừng ở luồng tự động: '+e.message,20000);return;}}const p=readJSON(KEY.patient,null);if(!p||!p.name)return say('Chưa có bệnh nhân: chọn bệnh nhân rồi bấm Ký Người Đang Chọn một lần.');const nav=getNav();try{const TRIES=6;let warn='',selected=false,lastWhy='';for(let attempt=1;attempt<=TRIES&&!selected;attempt++){checkAbort();const tag=attempt>1?' (thử lại '+attempt+'/'+TRIES+')':'';say('Bước 2/6: đặt Từ ngày…'+tag,60000);const addon=await waitFor(()=>$('lblTuNgay')&&$('grdDSBenhNhan')&&$('lblTuNgay'),attempt===1?30000:8000);const fromInput=addon&&addon.parentElement.querySelector('input');if(!fromInput){lastWhy='không thấy ô "Từ ngày" hoặc danh sách bệnh nhân';await sleep(1500);continue;}setVal(fromInput,(opts&&opts.fromDate)||nav.fromDate||defaultFrom());checkAbort();say('Bước 3/6: bấm Tìm kiếm…'+tag,60000);const scope=$('timkiemDiv')||document;const sb=byText(scope,'button,input[type=button],input[type=submit],a',/Tìm kiếm/i)||byText(document,'button,input[type=button],input[type=submit]',/Tìm kiếm/i);if(!sb){lastWhy='không thấy nút "Tìm kiếm"';await sleep(1500);continue;}sb.click();await sleep(2000);checkAbort();const gName=$('gs_TENBENHNHAN'),gYear=$('gs_NAMSINH');if(gName)setVal(gName,p.name);if(gYear&&p.year)setVal(gYear,p.year);triggerGridSearch();await sleep(2000);say('Bước 4/6: chọn bệnh nhân '+p.name+(p.stt?' (STT '+p.stt+')':'')+'…'+tag,60000);let rows=[];for(let i=0;i<12&&!rows.length;i++){checkAbort();rows=findRows(p);if(!rows.length)await sleep(700);}if(!rows.length){lastWhy='không thấy bệnh nhân trong danh sách (kiểm tra họ tên/năm sinh/Số TT và "Từ ngày")';continue;}warn=rows.length>1&&!p.stt?'Có '+rows.length+' dòng trùng, đã chọn dòng đầu (nên nhập Số TT)':'';for(let t=0;t<3&&!selected;t++){checkAbort();const row=findRows(p)[0];if(!row){await sleep(700);continue;}const td=[...row.cells].find((c)=>norm(c.textContent)===norm(p.name))||row.cells[row.cells.length-1];td.click();await sleep(800);selected=isSelected(findRows(p)[0]);}if(!selected)lastWhy='không chọn được dòng bệnh nhân';}if(!selected)throw new Error(lastWhy+' — đã thử '+TRIES+' lần');await openKskForm(warn);}catch(e){clearFlow();say('Dừng ở luồng tự động: '+e.message,20000);batchFail(e.message);}}
  window.__kskOpenPatient=openPatient;
  // Nút Ký Người Đang Chọn: không chen vào lượt đang chạy, người đã ký đủ thì thôi
  async function kyChon(){const ban=window.__kskBan?window.__kskBan():'';if(ban)return say(ban,5000);const t=window.__kskTruocKy?await window.__kskTruocKy():null;if(t&&t.dung)return say(t.dung,6000);if(t&&t.xem)writeJSON('kskKy.xem.v1',{t:Date.now(),ly:t.xem});else GM_setValue('kskKy.xem.v1','');openPatient();}
  function stopAll(){aborted=true;clearFlow();clearBatch();GM_setValue('kskAuto.stop.v1',Date.now());say('Đã dừng (kể cả Auto điền / ký số đang chạy)',4000);}
  function dungLai(){if(window.__kskDung&&window.__kskDung())return;if(getFlow()||getBatch()||readJSON('kskAuto.sign.v1',null))return stopAll();say('Không có gì đang chạy',3000);}
  function cfgCheck(key,text){const c=h('input',{type:'checkbox'});c.checked=key==='review'?loadCfg().review!==false:!!loadCfg()[key];c.addEventListener('change',()=>{const n=loadCfg();n[key]=c.checked;writeJSON(CFG_KEY,n);});c.dataset.cfg=key;return h('label',{class:'k-hang'},c,text);}
  function initKB(){rerender=()=>{};
    const names=[['work','kham','Làm việc'],['log','nk','Nhật ký'],['set','cd','Cài đặt']];
    const panes={},tabs={};
    const show=(id)=>{names.forEach(([k])=>{const on=k===id;panes[k].hidden=!on;tabs[k].classList.toggle('xanh',on);tabs[k].setAttribute('aria-pressed',on);});if(id==='set')panes.set.querySelectorAll('input[data-cfg]').forEach((c)=>{const v=loadCfg()[c.dataset.cfg];c.checked=c.dataset.cfg==='review'?v!==false:!!v;});if(id==='log'&&typeof window.__kskKyRenderLog==='function')window.__kskKyRenderLog();};
    names.forEach(([k,i,t])=>{tabs[k]=nut(i,t,()=>show(k));});
    const kyNut=nut('ky','Ký Người Đang Chọn',kyChon,'tim k-rong','Chọn một người trên lưới HIS rồi bấm: mở phiếu KSK, điền mục trống, xem lại rồi ký');kyNut.style.minHeight='44px';
    const dung=nut('dung','Dừng',dungLai,'xoa');dung.id='kskKyDung';
    panes.work=h('div',{class:'k-cot'},h('div',{id:'kskKyTop'}),h('div',{id:'kskKyAuto'}),h('div',{id:'kskKyRun'}),h('div',{id:'kskKyPick'}),kyNut,h('div',{id:'kskKyNut',class:'k-g2'},dung));
    panes.log=h('div',{id:'kskKyLogPane',class:'k-cot'});
    panes.set=h('div',{class:'k-cot'},h('div',{id:'kskKySet',class:'k-cot'}),h('b',{},'Bác sĩ và phân công'),
      h('div',{class:'k-g2'},nut('nguoi','Tài khoản',()=>openSettings('acc')),nut('them','Thêm bác sĩ',()=>openSettings('add')),nut('trong','Phân công mục',()=>openSettings('assign')),nut('ok','Mục đã ký',()=>openSettings('muc'))),
      cfgCheck('review','Xem tóm tắt trước khi ký'),nut('cd','Tất cả cài đặt',()=>openSettings()));
    bar([h('div',{class:'k-g3'},...names.map(([k])=>tabs[k])),panes.work,panes.log,panes.set]);
    show('work');
    const f=getFlow();if(f&&f.stage==='kb'){if(autoReloginFresh()||xpFresh())clearFlow();else setTimeout(openPatient,800);}}
  async function initKSK(){const f=getFlow();if(!f||f.stage!=='ksk')return;writeJSON('kskKy.buoc.v1',{t:Date.now(),txt:'Mở phiếu, đối chiếu dữ liệu đã lưu',phan:0.1});const hong=(m)=>{clearFlow();const j=readJSON('kskKy.job.v1',null);if(j)writeJSON('kskKy.done.v1',{t:Date.now(),jt:j.t,lines:['⚠ '+m],loi:[m]});batchFail(m);};const pane=await waitFor(()=>$('tabKhamLamSang'),30000,80);if(!pane)return hong('không mở được phiếu KSK');await waitFor(()=>document.readyState==='complete',5000,60);const shown=()=>pane.classList.contains('active')||pane.classList.contains('in')||pane.getClientRects().length>0;for(let i=0;i<8&&!shown();i++){const a=document.querySelector('a[href="#tabKhamLamSang"]')||byText(document,'a,button,li',/^Khám thể lực - lâm sàng$/);if(!a)break;a.click();await sleep(i?200:60);}clearFlow();if(getBatch()){say('Đã mở phiếu KSK, đang ở tab Khám thể lực - lâm sàng. Bấm ⚡ Auto điền để điền các mục của bạn.',10000);batchStep();}else{manualChain();}}
  // Hộp xem lại trước khi ký. Trả về { mục: phân loại bạn chọn } hoặc null nếu quay lại sửa
  // Hiện ở trang chính, không phải trong phiếu, để không bị bảng nhỏ che mất nút Ký
  function reviewSign(list,ly){return new Promise((resolve)=>{const D=(()=>{try{return window.top.document.body?window.top.document:document;}catch(e){return document;}})();window.__kskCss(D);const ten=D.getElementById('kskKyPick'),ai=ten&&/\d{4}$/.test(ten.textContent.trim())?': '+ten.textContent.trim():'';const chon={};let ov=null;const bo=()=>ov.remove();const done=(v)=>{bo();window.removeEventListener('pagehide',bo);resolve(v);};const ok=nut('ky','Ký',()=>done(chon),'tim');
    const dem=()=>{const n=list.filter((x)=>!x.khong&&(x.loai||chon[x.lck])).length;ok.lastChild.textContent='Ký '+n+' mục';ok.disabled=!n;};
    const rows=list.map((x)=>{let loai=h('span',{},x.loai);if(!x.loai&&!x.khong){loai=h('select',{'aria-label':'Phân loại '+x.label},h('option',{value:''},'Chọn phân loại'),['I','II','III','IV','V'].map((t,i)=>h('option',{value:String(i+1)},'Loại '+t)));loai.addEventListener('change',()=>{if(loai.value)chon[x.lck]=loai.value;else delete chon[x.lck];dem();});}
      return h('div',{class:'k-muc k-m3'},h('b',{},x.label),h('div',{class:'k-hang'},h('span',{},x.text||'(trống)'),h('span',{class:'k-chip '+(x.khong?'c4':x.vua?'c1':'c0')},x.khong?'không ký: '+x.khong:x.vua?'script vừa điền':'giữ nguyên')),loai);});
    ov=h('div',{class:'kskHop'},h('div',{class:'h-h',role:'dialog','aria-modal':'true','aria-label':'Xem lại trước khi ký'},dauHop('Xem lại trước khi ký'+ai,()=>done(null)),
      h('div',{class:'h-n'},ly?h('div',{class:'k-chip c3',style:'white-space:normal'},ly):[],rows.length?rows:h('div',{},'Không còn mục nào của bạn cần ký.')),h('div',{class:'h-c'},nut('','Quay lại sửa',()=>done(null)),ok)));
    ['keydown','keypress','keyup'].forEach((t)=>ov.addEventListener(t,(e)=>{e.stopPropagation();if(t==='keydown'&&e.key==='Escape')done(null);}));window.addEventListener('pagehide',bo);D.body.appendChild(ov);dem();(ok.disabled?ov.querySelector('.h-c button'):ok).focus({preventScroll:true});});}
  async function manualChain(){const job=readJSON('kskKy.job.v1',null);const isJob=!!job&&Date.now()-job.t<10*60*1000;const K=()=>window.__kskRun;
    const done=(ls)=>{if(isJob)writeJSON('kskKy.done.v1',Object.assign({t:Date.now(),jt:job.t,lines:[].concat(ls||[])},K()?K().bao():{loi:['không thấy ô nhập của phiếu KSK']}));};
    const ready=await waitFor(()=>$('txtTUANHOAN')&&$('btn_ChiDinhCls')&&K(),60000,80);
    if(!ready){if(isJob)writeJSON('kskKy.done.v1',{t:Date.now(),jt:job.t,lines:['⚠ Không thấy form KSK để tự điền'],loi:['không thấy ô nhập của phiếu KSK']});return say('Không thấy form KSK để tự điền. Bấm ⚡ Auto điền thủ công.',10000);}
    if(!isJob)say('Đang đối chiếu dữ liệu đã lưu rồi điền mục trống…',60000);
    const o={batch:isJob&&!!job.auto,im:isJob,chuoi:true};
    let lines=[];try{lines=(await K().autoFill(Object.assign({},o,{im:true})))||[];}catch(e){done(['Lỗi khi tự điền: '+e.message]);return say('Lỗi khi tự điền: '+e.message,15000);}
    if(!isJob){if(lines[0]==='Đã huỷ')return say('Đã hủy, chưa điền gì.',6000);const xau=lines.filter((l)=>/^(⚠|Lỗi)/.test(l)&&!/chưa gán phân loại/.test(l));if(xau.length)say(xau,20000);const x=readJSON('kskKy.xem.v1',null),ly=x&&Date.now()-x.t<120000?x.ly:'';GM_setValue('kskKy.xem.v1','');
      if(loadCfg().review!==false||ly){const chon=await reviewSign(await K().preview(),ly);if(!chon)return say('Chưa ký. Xem lại phiếu, lưu rồi bấm ✍ Auto ký số.',10000);await K().chonLoai(chon);}}
    let sl=[];try{sl=(await K().autoSign(o))||[];}catch(e){sl=['Lỗi khi ký số: '+e.message];say(sl[0],15000);}
    done([].concat(lines,sl));if(isJob)return;
    if(K().allSigned()){await sleep(600);writeJSON('kskKy.close.v1',{t:Date.now(),owner:myTab()});}else say('⚠ Chưa ký đủ mục của bạn nên phiếu vẫn mở, hãy kiểm tra lại.',15000);}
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
  const ic = window.__kskIc;

  const KHOA = ['Phòng Khám theo hợp đồng', 'Phòng khám sức khỏe + Dịch vụ'];
  const ALL_MUC = [['TUANHOAN', 'Tuần hoàn'], ['HOHAP', 'Hô hấp'], ['TIEUHOA', 'Tiêu hóa'], ['THANTIETNIEU', 'Thận – Tiết niệu'], ['NOITIET', 'Nội tiết'],
    ['COXUONGKHOP', 'Cơ xương khớp'], ['THANKINH', 'Thần kinh'], ['TAMTHAN', 'Tâm thần'], ['DALIEU', 'Da liễu'], ['TAIMUIHONG', 'Tai mũi họng']];
  const MUC_DEF = ['TIEUHOA', 'THANTIETNIEU', 'NOITIET'];
  const KSK = { LOAIKSKID: '4', MALOAIKSK: 'KSKT18', RPT_CODE: 'KSK_TREN_18T_TOANDAN' };
  const GRID = '#grdDSBenhNhan';
  const LAIXE_TIEN = [339200];   // mức duy nhất không ký (khám lái xe), cố ý để cứng ở đây, không đưa ra Cài đặt
  const PHONG = [
    { id: '139939', ten: 'SK+DV', full: 'Phòng khám sức khỏe + Dịch vụ' },
    { id: '143860', ten: 'Hợp đồng', full: 'Phòng khám theo hợp đồng' },
  ];
  const PHONG_AUTO = '139939';   // Ký Khám Sức Khỏe Tự Động chỉ chạy ở phòng này
  const DS_MAX = 1500;
  const AUTO_CHUKY = 5 * 60 * 1000;
  const JOB_TIMEOUT = 6 * 60 * 1000;
  const IDLE = 60 * 1000;

  const NAME_KEY = 'kskky.bacsi.v1', FILTER_KEY = 'kskky.filter.v1', DS_KEY = 'kskky.ds.v1';
  const MUC_KEY = 'kskKy.muc.v1', AUTO_KEY = 'kskKy.auto.v1', LOG_KEY = 'kskKy.log.v1', JOB_KEY = 'kskKy.job.v1', DONE_KEY = 'kskKy.done.v1', STOP_KEY = 'kskAuto.stop.v1', GOM_KEY = 'kskKy.gom.v1', NHOM_KEY = 'kskKy.nhom.v1';
  const BUOC_KEY = 'kskKy.buoc.v1', LENH_KEY = 'kskKy.lenh.v1', BAO_KEY = 'kskKy.bao.v1', CHO_KEY = 'kskKy.cho.v1', TB_KEY = 'kskKy.tb.v1';
  const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim().toLowerCase();
  const readJ = (k, d) => { try { const v = GM_getValue(k, ''); return v ? JSON.parse(v) : d; } catch (_) { return d; } };
  const writeJ = (k, v) => GM_setValue(k, JSON.stringify(v));
  const log = (...a) => console.log('[Ký KSK]', ...a);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const waitFor = async (fn, timeout, step = 300) => { const t0 = Date.now(); while (Date.now() - t0 < timeout) { const r = fn(); if (r) return r; await sleep(step); } return null; };
  const baoNhanh = (t, ms) => window.__kskNotify(t, ms || 5000);
  const today = () => new Date().toLocaleDateString('vi-VN');
  const gioPhut = (t) => { const d = new Date(t); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  const tenDep = (t) => String(t || '').trim().toLocaleLowerCase('vi').replace(/(^|[\s'’.-])(\p{L})/gu, (_, a, b) => a + b.toLocaleUpperCase('vi'));
  const getMuc = () => {
    const v = readJ(MUC_KEY, null);
    const ok = Array.isArray(v) ? v.filter((k) => ALL_MUC.some(([a]) => a === k)) : [];
    return (ok.length ? ok : MUC_DEF).map((k) => ALL_MUC.find(([a]) => a === k));
  };
  const lab = (k) => (ALL_MUC.find(([a]) => a === k) || [k, k])[1];
  const mn = (k) => (k === 'THANTIETNIEU' ? 'Thận – TN' : lab(k));
  let MUC = getMuc();
  let names = readJ(NAME_KEY, {});
  let filterMissing = !!GM_getValue(FILTER_KEY, false);
  const cache = new Map();
  let jobBusy = false, autoRunning = false, started = false;

  // ---- Đọc trạng thái ký và chi phí ở nền, không làm HIS bị đơ
  const plain = (v) => String(v || '').normalize('NFC').toLowerCase().replace(/[\s.]+/g, ' ').trim();
  const trong = (v) => /^(-1|0)?$/.test(String(v == null ? '' : v).trim());
  const money = (v) => Number(String(v == null ? '' : v).replace(/[^\d-]/g, '')) || 0;
  const fmt = (n) => n.toLocaleString('vi-VN') + ' đ';
  const bsName = (id) => (!id || id === '0') ? '' : (names[id] || ('BS mã ' + id));
  // Từ các dòng KSK.LOAD.DATA: trạng thái 10 mục, số mục đã ký, kết luận, cân nặng, huyết áp
  function docDong(rows) {
    const cfg = readJ('kskAuto.cfg.v1', {}) || {}, st = {}, m = {};
    rows.forEach((x) => { if (x && x.MA_TIEUDE) m[String(x.MA_TIEUDE).trim()] = String(x.NOIDUNG == null ? '' : x.NOIDUNG).replace(/\s+/g, ' ').trim(); });
    ALL_MUC.forEach(([k]) => {
      const r = rows.filter((x) => String(x.LOAICHUYENKHOA || '').toUpperCase() === k), ma = (re) => r.find((x) => re.test(String(x.MA_TIEUDE || '')));
      const bs = ma(/_BACSY$/), pl = ma(/PHAN_?LOAI/i), tmh = k === 'TAIMUIHONG', nd = m['KSKT18_' + (tmh ? 'CACBENHVETMH' : k)] || '';
      const md = tmh ? (cfg.none == null ? 'Không' : cfg.none) : (cfg.textNormal || 'Bình thường');
      st[k] = { ky: r.length > 0 && r.every((x) => String(x.FLAG_CA) === '1'), co: !trong(nd), nd: trong(nd) ? '' : nd, khac: !trong(nd) && plain(nd) !== plain(md), pl: pl ? !trong(pl.NOIDUNG) : null, bs: bs ? String(bs.NOIDUNG || '') : '' };
    });
    const so = (k, a, b) => { const t = /\d+(?:[.,]\d+)?/.exec(m[k] || ''), v = t ? Number(t[0].replace(',', '.')) : 0; return v >= a && v <= b ? String(v) : ''; };
    const kl = m.KSKT18_PHANLOAISUCKHOE_CHON || '';
    return { st, dk: ALL_MUC.filter(([k]) => st[k].ky).length, kl: trong(kl) ? '' : kl, cn: so('KSKT18_CANNANG', 20, 250), ha1: so('KSKT18_HUYETAP1', 50, 280), ha2: so('KSKT18_HUYETAP2', 20, 180) };
  }
  // Đọc nền qua RestService nên trang không bị đơ. Lệnh nào đọc nền lỗi thì đọc lại bằng hàm có sẵn của HIS, lỗi hoài thì dùng hẳn hàm đó.
  const cachCu = new Set(), nenHong = {};
  async function docSP(ten, p) {
    if (!cachCu.has(ten)) {
      try { const d = await goiSP(ten, p); nenHong[ten] = -3; return d; } catch (e) { if (/20 giây/.test(e.message)) throw e; log('đọc nền lỗi: ' + e.message); }
    }
    await sleep(0);
    const d = W.jsonrpc.AjaxJson.ajaxCALL_SP_O(ten, p);
    nenHong[ten] = (nenHong[ten] || 0) + 1;
    if (nenHong[ten] === 2) { cachCu.add(ten); log(ten + ': chuyển hẳn sang cách đọc có sẵn của HIS'); }
    return Array.isArray(d) ? d : [];
  }
  async function docInfo(hs, tn) {
    const c = { at: Date.now() };
    const [a, b] = await Promise.allSettled([
      docSP('KSK.LOAD.DATA', JSON.stringify(Object.assign({ HOSOBENHANID: hs }, KSK))),
      tn ? docSP('VPI01T001.VIENPHI', String(tn)) : Promise.reject(new Error('lưới HIS thiếu mã tiếp nhận')),
    ]);
    if (a.status === 'fulfilled') Object.assign(c, docDong(a.value)); else c.err = a.reason.message;
    // HIS trả rỗng là chưa có chi phí (0đ), vẫn ký. Chỉ khi HIS báo lỗi mới coi là chưa biết.
    if (b.status === 'fulfilled') { const d = b.value[0] || {}; c.tien = { tong: money(d.TONGTIENDV), danop: money(d.DANOP) }; } else c.tienLoi = b.reason.message;
    return c;
  }
  const dangDoc = new Map();
  async function layInfo(hs, tn, force) {
    hs = String(hs);
    const cu = cache.get(hs);
    // Đủ chữ ký rồi thì 30 phút mới đọc lại, chưa đủ thì 2 phút
    if (!force && cu && !cu.err && !cu.tienLoi && Date.now() - cu.at < (conThieu(cu, cuaToi()).length ? 2 : 30) * 60000) return cu;
    if (dangDoc.has(hs)) { const c = await dangDoc.get(hs); if (!force) return c; }
    const p = docInfo(hs, tn).then((c) => { cache.set(hs, c); return c; });
    dangDoc.set(hs, p);
    try { return await p; } finally { if (dangDoc.get(hs) === p) dangDoc.delete(hs); }
  }
  // Đọc nhiều người, 2 người một lúc. con() trả false thì dừng giữa chừng
  async function docNhieu(xs, con, xongMot) {
    let i = 0;
    const tho = async () => { while (i < xs.length && con()) { const x = xs[i++]; await layInfo(x.r.HOSOBENHANID, x.r.TIEPNHANID, x.moi); if (xongMot) xongMot(x); } };
    await Promise.all([tho(), tho()]);
  }

  // ---- Mục của bạn: còn thiếu mục nào, script được tự ký mục nào
  const laXe = (c) => !!(c && c.tien && (LAIXE_TIEN.includes(c.tien.tong) || LAIXE_TIEN.includes(c.tien.danop)));
  const mucCua = (mine) => { const own = MUC.filter(([k]) => mine.includes(k)); return own.length ? own : MUC; };
  const conThieu = (c, mine) => (!c || !c.st ? [] : MUC.filter(([k]) => mine.includes(k) && !c.st[k].ky).map(([k]) => k));
  // Mục có nội dung khác "Bình thường" mà bác sĩ chưa chọn phân loại thì không tự ký. Nhớ trong ngày để tự động không mở lại phiếu hoài.
  let choNho = null;
  const choNgay = () => { if (!choNho || choNho.d !== today()) { const v = readJ(CHO_KEY, null); choNho = v && v.d === today() ? v : { d: today(), m: {} }; } return choNho.m; };
  const ghiCho = (hs, xs) => { const m = choNgay(); if (xs.length) m[hs] = Object.fromEntries(xs.map((x) => [x.lck, x.nd || ''])); else if (m[hs]) delete m[hs]; else return; writeJ(CHO_KEY, choNho); };
  const canPL = (c, hs, k) => { const x = c.st[k]; if (x.ky || !x.khac || x.pl) return false; if (x.pl === false) return true; const n = (choNgay()[hs] || {})[k]; return n != null && plain(n) === plain(x.nd); };
  const kyDuoc = (c, hs, mine) => (!c || c.err || c.tienLoi || laXe(c) ? [] : conThieu(c, mine).filter((k) => !canPL(c, String(hs), k)));
  function nhanDang(c, mine) {
    const M = mucCua(mine), tien = c.tien ? '\nTổng chi phí: ' + fmt(c.tien.tong) + ', đã nộp: ' + fmt(c.tien.danop) : '';
    if (laXe(c)) return { k: 'laixe', full: true, i: 'xe', txt: 'Lái xe', bg: '#e1eefb', col: '#0C447C', title: 'Khám sức khỏe lái xe, không ký' + tien };
    if (c.err) return { k: 'loi', i: 'canh', txt: 'Chưa đọc được trạng thái', bg: '#eee', col: '#555', title: c.err };
    const thieu = M.filter(([k]) => !c.st[k].ky);
    const title = M.map(([k, t]) => { const x = c.st[k]; return t + ': ' + (x.ky ? 'đã ký' + (bsName(x.bs) ? ', ' + bsName(x.bs) : '') : x.co ? 'có nội dung, chưa ký' : 'trống'); }).join('\n') + tien;
    if (!thieu.length) return { k: 'du', full: true, i: 'ok', txt: 'Đã ký', bg: '#e3f0d6', col: '#27500A', title };
    if (c.tienLoi) return { k: 'loi', i: 'canh', txt: 'Chưa đọc được chi phí', bg: '#eee', col: '#555', title: title + '\n' + c.tienLoi };
    if (thieu.length < M.length) return { k: 'thieu', i: 'canh', txt: 'Thiếu: ' + thieu.map(([k]) => mn(k)).join(', '), bg: '#fbe8c8', col: '#633806', title };
    return { k: 'chua', i: 'x', txt: 'Chưa ký ' + M.length + ' mục', bg: '#fbdede', col: '#791F1F', title };
  }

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
  const LIST_KEY = 'kskKy.list.v1';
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
  const hit = (it, r) => it.nam === yearOf(r.NAMSINH) && (it.k === nameKey(r.TENBENHNHAN) || (it.noMark && it.p === plainKey(r.TENBENHNHAN)));
  function trungWhy(r, list, all) {
    const its = list.filter((it) => hit(it, r));
    if (!its.length) return 'ngoài danh sách';
    const n = its.reduce((a, it) => a + it.n, 0);
    const hs = new Set(all.filter((x) => x.HOSOBENHANID && its.some((it) => hit(it, x))).map((x) => String(x.HOSOBENHANID)));
    return hs.size > n ? 'trùng họ tên + năm sinh (HIS có ' + hs.size + ' hồ sơ, danh sách có ' + n + '), hãy tự chọn' : '';
  }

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
  const div = (css, ...kids) => { const d = document.createElement('div'); d.style.cssText = css || ''; d.append(...kids); return d; };
  const formOpen = () => { const f = document.getElementById('divDlgBenhAnDetailifmView'); return !!(f && f.offsetParent !== null); };
  const alertOpen = () => { const b = document.getElementById('alertify'); return !!(b && !b.classList.contains('alertify-hidden') && b.getClientRects().length > 0); };
  const URL_SELDEPT = 'https://bvbacgiang.vncare.vn/vnpthis/main/manager.jsp?func=../admin/SelDept';
  const XP_KEY = 'kskKy.xp.v1', ROOMDEPT_KEY = 'kskKy.roomDept.v1';
  const curDept = () => String((W._opts && (W._opts.khoaid || W._opts.deptid)) || W.khoaid || (document.getElementById('txtGLBDEPTID') || {}).value || '');

  // ---- Bảng nhỏ
  const curPhong = () => String((W._opts && W._opts.phongid) || W.phongid || (document.getElementById('txtGLBSUBDEPTID') || {}).value || '');
  const curKhoaTxt = () => { const el = document.getElementById('footer-content-subdeptname'); return el ? el.textContent.trim() : ''; };
  // Phòng SK+DV: đúng tên phòng ở chân trang HIS, và mã phòng (nếu HIS có ghi) không phải của phòng Hợp đồng
  const isAutoRoom = () => norm(curKhoaTxt()) === norm(PHONG[0].full) && curPhong() !== PHONG[1].id;
  const curRoom = () => { const p = PHONG.find((x) => norm(x.full) === norm(curKhoaTxt())); return p ? p.id : curPhong() || PHONG_AUTO; };
  const tenP = (id) => (PHONG.find((p) => p.id === id) || { ten: 'phòng ' + id }).ten;
  // Popup HIS (phiếu khám, thuốc, CA...) đang hiện thì tự động phải đứng yên
  const popupMo = () => [...document.querySelectorAll('iframe[id$="ifmView"]')].some((f) => f.getClientRects().length > 0);

  let lastAct = 0;
  const act = (e) => { if (!e.isTrusted) return; const t = e.target; if (t && t.closest && t.closest('#kskToast,#kskFlowBar,#kskKyDs,.kskHop')) return; lastAct = Date.now(); };
  document.addEventListener('mousedown', act, true);
  document.addEventListener('keydown', act, true);

  const slot = (id) => document.getElementById(id);
  const nut = (i, t, fn, cls, title) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'k-nut' + (cls ? ' ' + cls : ''); b.title = title || ''; b.innerHTML = (i ? ic(i) : '') + '<span>' + esc(t) + '</span>'; b.addEventListener('click', fn); return b; };
  // Vẽ lại một khung: chỉ thay phần tử có thay đổi, để cú bấm chuột và ô đang chọn không bị hụt giữa chừng
  function capNhat(o, xs) {
    const cu = o.hCu && o.children.length === o.hCu.length ? o.hCu : null;
    if (!cu) o.innerHTML = xs.join('');
    else {
      xs.forEach((h, i) => {
        if (i >= cu.length) { o.insertAdjacentHTML('beforeend', h); return; }
        if (h === cu[i]) return;
        const re = /^<div class="k-thanh"><i style="width:(\d+%)"/, m = re.test(cu[i]) && re.exec(h);
        if (m) { o.children[i].firstElementChild.style.width = m[1]; return; }   // thanh tiến độ: đổi độ dài tại chỗ cho chạy mượt
        const t = document.createElement('template'); t.innerHTML = h; o.children[i].replaceWith(t.content);
      });
      while (o.children.length > xs.length) o.lastElementChild.remove();
    }
    o.hCu = xs;
  }
  const the = (cls, t) => { const n = document.createElement('b'), d = div('', n, t); n.textContent = '–'; d.className = 'k-o ' + cls; return { n, el: d }; };
  const cDu = the('c2', 'đã ký'), cThieu = the('c3', 'thiếu'), cChua = the('c4', 'chưa ký');
  const bThieu = nut('loc', 'Chỉ người thiếu', () => { filterMissing = !filterMissing; GM_setValue(FILTER_KEY, filterMissing); toLuoi(); }, '', 'Chỉ hiện người chưa ký đủ mục của bạn trên lưới HIS');
  function paintRing(pct) {
    const el = slot('kskRing'), c = 131.9; if (!el) return;
    el.innerHTML = '<svg width="46" height="46" viewBox="0 0 52 52" role="img" aria-label="Đã ký ' + pct + '%"><circle cx="26" cy="26" r="21" fill="none" stroke="#085041" stroke-width="6"/>' +
      '<circle cx="26" cy="26" r="21" fill="none" stroke="#FAC775" stroke-width="6" stroke-dasharray="' + (c * pct / 100).toFixed(1) + ' ' + c + '" transform="rotate(-90 26 26)"/><text x="26" y="31" text-anchor="middle" fill="#fff" font-size="13">' + pct + '%</text></svg>';
  }
  function paintHead() {
    const cur = readJ('kskAuto.cur.v1', null), p = cur && (readJ('kskAuto.profiles.v1', []) || []).find((x) => x.hisUser === cur.hisUser), el = slot('kskKyHead');
    if (el) el.textContent = [p ? (p.label || p.hisUser) : '', curKhoaTxt()].filter(Boolean).join(' · ');
  }
  const dongChon = () => document.querySelector(GRID + ' tr.jqgrow[aria-selected="true"]') || document.querySelector(GRID + ' tr.jqgrow.ui-state-highlight');
  const nguoiChon = () => { const tr = dongChon(); if (!tr) return null; try { const r = W.jQuery(GRID).jqGrid('getRowData', tr.id); return r && r.HOSOBENHANID ? r : null; } catch (_) { return null; } };
  let pickCu = null;
  function paintPicked() {
    const el = slot('kskKyPick'), tr = dongChon(), o = (k) => { const td = tr && tr.querySelector('td[aria-describedby$="_' + k + '"]'); return td ? td.textContent.trim() : ''; };
    const t = o('TENBENHNHAN') ? [o('TENBENHNHAN'), yearOf(o('NAMSINH'))].filter(Boolean).join(' · ') : 'Chưa chọn người nào trên lưới';
    if (!el || t === pickCu) return;
    pickCu = t; el.className = 'k-chon'; el.innerHTML = ic('nguoi') + '<span>' + esc(t) + '</span>';
  }

  // ---- Nhật ký
  const mauLog = (x) => (x.m != null ? x.m : /✖|Lỗi|Tắt|Huỷ|không/.test(x.kq) ? 'do' : /✅/.test(x.kq) ? 'xanh' : '');
  const dongLog = (x) => '<div class="k-nk ' + mauLog(x) + '" title="' + esc(x.ct || '') + '"><span class="k-mu k-nho">' + new Date(x.t).toLocaleTimeString('vi-VN', { hour12: false }) + '</span> ' + (x.ten && x.ten !== '—' ? '<b>' + esc(tenDep(x.ten)) + '</b> · ' : '') + esc(x.kq) + '</div>';
  function renderLog() {
    const o = slot('kskKyLogPane'); if (!o || !started) return;
    const lg = readJ(LOG_KEY, []) || [], sc = o.firstChild ? o.firstChild.scrollTop : 0;
    o.innerHTML = '<div class="k-nks">' + (lg.slice(0, 20).map(dongLog).join('') || '<div class="k-mu">Chưa có dòng nào.</div>') + '</div>';
    o.append(nut('', 'Xem đầy đủ (' + lg.length + ' dòng)', showLog)); o.firstChild.scrollTop = sc;
  }
  window.__kskKyRenderLog = renderLog;
  // m: 'xanh' | 'do' | 'vang' | ''
  function addLog(r, kq, m, ct) {
    const lg = readJ(LOG_KEY, []) || [], ten = r ? (r.TENBENHNHAN || '') : '—', ma = r ? (r.MABENHNHAN || '') : '', nay = new Date().toDateString();
    // Tự Động ký lại người lỗi ở mỗi vòng: cùng người, cùng lỗi trong ngày thì gộp một dòng, ghi số lần
    const i = m === 'do' && (r || /nghỉ đến vòng sau/.test(kq)) ? lg.findIndex((x) => x.ten === ten && x.ma === ma && (x.goc || x.kq) === kq && new Date(x.t).toDateString() === nay) : -1;
    const lan = i < 0 ? 1 : (lg.splice(i, 1)[0].lan || 1) + 1;
    lg.unshift({ t: Date.now(), ten, ma, kq: lan > 1 ? kq + ' (lần ' + lan + ')' : kq, goc: lan > 1 ? kq : undefined, lan: lan > 1 ? lan : undefined, m: m || '', ct: [].concat(ct || []).join(' | ').slice(0, 800) });
    writeJ(LOG_KEY, lg.slice(0, 200)); renderLog();
  }
  const sysLog = (t, m) => addLog(null, t, m);

  // ---- Hộp của script (nhật ký, hỏi lại)
  function moHop(t, than, chan, be) {
    const ov = div(''), h = div(''), d = div(''), n = div(''), b = document.createElement('b'), x = document.createElement('button');
    ov.className = 'kskHop'; h.className = 'h-h' + (be ? ' be' : ''); d.className = 'h-d'; n.className = 'h-n'; b.textContent = t; x.type = 'button'; x.setAttribute('aria-label', 'Đóng'); x.innerHTML = ic('x');
    h.setAttribute('role', 'dialog'); h.setAttribute('aria-modal', 'true'); h.setAttribute('aria-label', t);
    d.append(b, x); n.append(...than); h.append(d, n); ov.append(h);
    if (chan && chan.length) { const c = div('', ...chan); c.className = 'h-c'; h.append(c); }
    const cu = document.activeElement, dong = () => { ov.remove(); if (ov.sauDong) ov.sauDong(); if (cu && cu.focus && cu.isConnected) cu.focus({ preventScroll: true }); };
    x.addEventListener('click', dong);
    ['keydown', 'keypress', 'keyup'].forEach((k) => ov.addEventListener(k, (e) => { e.stopPropagation(); if (k === 'keydown' && e.key === 'Escape') dong(); }));
    document.body.append(ov);
    return { ov, dong, than: n };
  }
  // Hỏi lại trước khi làm. o: { t, n, nhap, nut, xoa }. Trả về null nếu không, chữ đã nhập hoặc true nếu đồng ý
  const hoiLai = (o) => new Promise((kq) => {
    const p = div(''); p.textContent = o.n; const i = document.createElement('input'); i.type = 'text'; i.value = o.nhap || ''; i.setAttribute('aria-label', o.t);
    let v = null; const ok = () => { v = o.nhap == null ? true : i.value.replace(/\s+/g, ' ').trim(); if (v) h.dong(); };
    const dongY = nut('', o.nut, ok, o.xoa ? 'xoa' : 'xanh'), h = moHop(o.t, o.nhap == null ? [p] : [p, i], [nut('', 'Không', () => h.dong()), dongY], true);
    h.ov.sauDong = () => kq(v || null);
    i.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); ok(); } });   // không chặn thì phím Enter bấm luôn nút vừa được trả tiêu điểm
    if (o.nhap == null) dongY.focus(); else { i.focus(); i.select(); }
  });
  function showLog() {
    const lg = readJ(LOG_KEY, []) || [], o = div('');
    o.className = 'k-cot'; o.style.gap = '5px'; o.innerHTML = lg.map((x) => dongLog(x)).join('') || '<div class="k-mu">Chưa có dòng nào.</div>';
    const h = moHop('Nhật ký', [o], [
      nut('x', 'Xóa nhật ký', async () => { if (await hoiLai({ t: 'Xóa nhật ký', n: 'Xóa toàn bộ nhật ký trên máy này?', nut: 'Xóa', xoa: 1 })) { GM_setValue(LOG_KEY, ''); h.dong(); renderLog(); } }, 'xoa'),
      nut('ds', 'Copy', () => {
        const txt = 'Thời gian\tHọ tên\tMã BN\tKết quả\n' + lg.map((x) => [new Date(x.t).toLocaleString('vi-VN'), x.ten === '—' ? '' : x.ten, x.ma, x.kq].join('\t')).join('\n');
        try { W.navigator.clipboard.writeText(txt).then(() => baoNhanh('Đã copy nhật ký, dán vào Excel được.'), () => prompt('Copy:', txt)); } catch (_) { prompt('Copy:', txt); }
      })]);
  }

  // ---- Dấu trên lưới HIS
  const uri = (i, col) => 'url("data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="' + col + '" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">' + ic.net(i) + '</svg>').replace(/\(/g, '%28').replace(/\)/g, '%29') + '")';
  const css = document.createElement('style');
  css.textContent = GRID + ' td[data-kskky]::after{content:attr(data-kskky);margin-left:8px;padding:1px 7px 1px 20px;border-radius:6px;font-weight:bold;font-size:11px;white-space:nowrap;color:var(--kskky-col);background:var(--kskky-bg) var(--kskky-ic) 5px center/12px no-repeat}';
  document.head.appendChild(css);
  const gridIds = () => { try { const $g = W.jQuery(GRID); return ($g.length && $g.jqGrid && $g.jqGrid('getDataIDs')) || []; } catch (_) { return []; } };
  const hangLuoi = () => { const $g = gridIds().length ? W.jQuery(GRID) : null; return $g ? gridIds().map((id) => ({ id, r: $g.jqGrid('getRowData', id) })).filter((x) => x.r && x.r.HOSOBENHANID) : []; };
  let mineNho = null, mineLuc = 0;
  const cuaToi = () => { if (!mineNho || Date.now() - mineLuc > 3000) { mineNho = mySections(); mineLuc = Date.now(); } return mineNho; };
  // Tô dấu từ dữ liệu đã đọc, người chưa đọc thì để trống
  function toLuoi(xs) {
    const ds0 = xs || hangLuoi(), mine = cuaToi(), n = { du: 0, thieu: 0, chua: 0, loi: 0, laixe: 0 };
    for (const { id, r } of ds0) {
      const tr = document.getElementById(id), c = cache.get(String(r.HOSOBENHANID));
      if (!tr || !tr.closest(GRID)) continue;
      const m = c ? nhanDang(c, mine) : null, cell = tr.querySelector('td[aria-describedby$="_TENBENHNHAN"]') || tr.cells[tr.cells.length - 1], rn = tr.querySelector('td[aria-describedby$="_rn"]') || tr.cells[0];
      tr.style.display = filterMissing && m && m.full ? 'none' : '';
      if (!m) { cell.removeAttribute('data-kskky'); continue; }
      n[m.k]++;
      if (cell.getAttribute('data-kskky') !== m.txt) cell.setAttribute('data-kskky', m.txt);
      cell.style.setProperty('--kskky-bg', m.bg); cell.style.setProperty('--kskky-col', m.col); cell.style.setProperty('--kskky-ic', uri(m.i, m.col));
      cell.title = m.txt + '\n' + m.title;
      if (rn) { rn.style.background = m.bg; rn.style.color = m.col; rn.style.fontWeight = 'bold'; rn.title = cell.title; }
    }
    const t = n.du + n.thieu + n.chua + n.loi;
    cDu.n.textContent = n.du; cThieu.n.textContent = n.thieu; cChua.n.textContent = n.chua;
    paintRing(t ? Math.round(100 * n.du / t) : 0); paintHead();
    bThieu.classList.toggle('xanh', filterMissing); bThieu.setAttribute('aria-pressed', filterMissing);
  }
  let luotQuet = 0;
  // Đọc lại người chưa có hoặc đã cũ trên lưới (force: đọc lại tất cả), vừa đọc vừa tô dấu
  async function scan(force) {
    if (!started || !W.jQuery) return;
    const my = ++luotQuet, xs = hangLuoi(); let ve = Date.now();
    learnNames(); toLuoi(xs);
    await docNhieu(xs.map((x) => ({ r: x.r, moi: force })), () => my === luotQuet, () => { if (Date.now() - ve > 300) { ve = Date.now(); toLuoi(xs); } });
    if (my === luotQuet) toLuoi();
  }
  const findGridId = (khambenhid) => {
    const $g = W.jQuery(GRID);
    return gridIds().find((i) => String($g.jqGrid('getRowData', i).KHAMBENHID) === String(khambenhid));
  };

  // ---- Chờ tín hiệu thật của HIS thay cho nghỉ cố định
  // HIS yên: không còn lệnh nào đang chạy trong `ms`, chờ tối đa `max`
  async function yen(ms, max, w) {
    const t0 = Date.now(); let tu = t0;
    while (Date.now() - t0 < max) {
      let n = null; try { n = (w || W).jQuery.active; } catch (_) { }
      if (typeof n !== 'number') { await sleep(max - (Date.now() - t0)); return; }
      if (n > 0) tu = Date.now();
      if (Date.now() - tu >= ms) return;
      await sleep(40);
    }
  }
  const luoiTai = () => hien(document.getElementById('load_' + GRID.slice(1)));
  // Làm một thao tác rồi chờ lưới HIS tải lại xong. Trả về false nếu không thấy lưới tải lại
  async function choLuoi(lam, im = 2000) {
    const tai = luoiTai, $ = W.jQuery, sk = 'jqGridLoadComplete jqGridAfterLoadComplete';
    for (const t = Date.now(); Date.now() - t < 3000 && tai();) await sleep(60);
    const dau = document.querySelector(GRID + ' tr.jqgrow'); let thay = false, xong = false;
    const nghe = () => { xong = true; };
    try { $(GRID).on(sk, nghe); } catch (_) { }
    lam();
    for (const t0 = Date.now(); Date.now() - t0 < 15000;) {
      await sleep(50);
      if (tai() || xong || (dau && !dau.isConnected)) thay = true;
      if (thay ? !tai() : Date.now() - t0 > im) break;
    }
    try { $(GRID).off(sk, nghe); } catch (_) { }
    await sleep(80);
    return thay;
  }
  const soTrenHIS = () => { try { return Number(W.jQuery(GRID).jqGrid('getGridParam', 'records')) || 0; } catch (_) { return 0; } };   // tổng số người, kể cả ở trang khác của lưới
  const luoiThieu = () => { const n = gridIds().length, t = soTrenHIS(); return t > n ? 'Lưới HIS đang hiện ' + n + '/' + t + ' người' : ''; };
  const nutTim = () => {
    const la = (b) => /Tìm kiếm/i.test(b.textContent || b.value || '') && !b.closest('#kskFlowBar,#kskKyDs,.kskHop');
    return [...(document.getElementById('timkiemDiv') || document).querySelectorAll('button,input[type=button],input[type=submit],a')].find(la) || [...document.querySelectorAll('button,input[type=button],input[type=submit]')].find(la);
  };
  const chay = { hs: '', txt: '', phan: 0 };   // bước đang làm của người đang chạy, để vẽ dải tiến độ
  const buocChay = (txt, phan) => { if (txt != null) chay.txt = txt; if (phan != null) chay.phan = phan; veChay(); };

  async function closeForm() {
    if (!formOpen()) return true;
    const ifr = () => document.getElementById('divDlgBenhAnDetailifmView');
    const tries = [
      () => { if (W.DlgUtil && typeof W.DlgUtil.close === 'function') W.DlgUtil.close('divDlgBenhAnDetail'); },
      () => { const b = ifr().contentDocument.getElementById('btn_Close'); if (b) b.click(); },
      () => { const f = ifr(); const d = f && f.closest('.ui-dialog'); const b = d && d.querySelector('.ui-dialog-titlebar-close'); if (b) b.click(); },
      () => { const $d = W.jQuery && W.jQuery('#divDlgBenhAnDetail'); if ($d && $d.length && $d.dialog) $d.dialog('close'); },
      () => {
        const f = ifr(); const d = f && f.closest('.modal,.ui-dialog,.jBox-wrapper,[id^="divDlg"]');
        const b = d && [...d.querySelectorAll('button,a,span,i')].find((x) => x !== f && (/^(×|✕|x|Đóng|Close)$/i.test((x.textContent || '').trim()) || /^(Đóng|Close)$/i.test(x.title || '') || /(^|\s)close(\s|$)/i.test(x.className || '')));
        if (b) b.click();
      },
    ];
    for (const fn of tries) {
      try { fn(); } catch (_) { }
      if (await waitFor(() => !formOpen(), 2000, 60)) return true;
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
      if (await closeForm()) baoNhanh('✅ Đã ký đủ mục của bạn, đã đóng phiếu.', 6000);
      else baoNhanh('⚠ Đã ký đủ nhưng không tự đóng được phiếu, bạn đóng bằng tay.', 15000);
    } finally { closing = false; }
  }, 500);
  const setIn = (el, v) => { el.value = v; ['input', 'change'].forEach((t) => el.dispatchEvent(new Event(t, { bubbles: true }))); };
  const gridToolbar = () => { const g = W.document.getElementById(GRID.slice(1)); if (g && typeof g.triggerToolbar === 'function') g.triggerToolbar(); };
  function clearGridFilter() {
    const f = ['gs_TENBENHNHAN', 'gs_NAMSINH'].map((id) => document.getElementById(id)).filter((el) => el && el.value);
    if (f.length) { f.forEach((el) => setIn(el, '')); gridToolbar(); }
  }
  // Ngày và bộ lọc của lưới HIS trước khi chạy danh sách. Chạy xong trả lại như cũ, để tự động không ký nhầm ngày khác
  const oTuNgay = () => { const lb = document.getElementById('lblTuNgay'); return lb && lb.parentElement.querySelector('input'); };
  const oDenNgay = () => {
    const lb = document.getElementById('lblDenNgay') || [...(document.getElementById('timkiemDiv') || document).querySelectorAll('label,span,b')].find((e) => /^Đến ngày:?$/i.test(e.textContent.trim()));
    return lb && lb.parentElement ? [...lb.parentElement.querySelectorAll('input')].find((i) => lb.compareDocumentPosition(i) & 4) : null;   // ô nằm sau chữ Đến ngày
  };
  const O_CHON = ['cboTRANGTHAI', 'cboXUTRIID', 'cboTRANGTHAIKSK'];
  const oLoc = () => [oTuNgay(), oDenNgay(), ...['gs_TENBENHNHAN', 'gs_NAMSINH', ...O_CHON].map((id) => document.getElementById(id))];
  const docLoc = () => oLoc().map((e) => (e ? e.value : null));
  let locSau = null;   // phiếu bạn mở từ Bảng làm việc đóng lại thì trả lưới về bộ lọc này
  // Thẻ danh sách đang chọn trên HIS. Không nhận ra được thì lấy thẻ vừa bấm gần nhất, chưa bấm thẻ nào thì ''
  const TAT_CA = '#tabDSTatCa', THE = [TAT_CA, '#tabChoKham', '#tabDSKham'];
  let theBam = '';
  document.addEventListener('click', (e) => { const t = e.target.closest && e.target.closest(THE.join()); if (t) theBam = '#' + t.id; }, true);
  const theHIS = () => {
    const re = /(^|\s)(on|active|selected|current|ui-tabs-active|ui-state-active)(\s|$)/, bat = (e) => !!e && (re.test(e.className || '') || e.getAttribute('aria-selected') === 'true');
    const xs = THE.filter((s) => { const e = document.querySelector(s); return e && (bat(e) || bat(e.firstElementChild) || (e.parentElement && e.parentElement.tagName === 'LI' && bat(e.parentElement))); });
    return xs.length === 1 ? xs[0] : theBam;
  };
  const traThe = async (the) => { if (the && theHIS() && theHIS() !== the) await bamThe(the); };
  async function traLoc(cu) {
    const o = oLoc(), khac = (cu || []).map((v, i) => v != null && o[i] && o[i].value !== v);
    if (!khac.some(Boolean)) return;
    khac.forEach((k, i) => { if (k) setIn(o[i], cu[i]); });
    const b = nutTim(); if (b) await choLuoi(() => b.click());
    if (khac[2] || khac[3]) await choLuoi(gridToolbar);
  }
  // ---- Lưới cho Tự Động: thẻ Tất cả, không lọc, hiện hết người trên một trang. Ngày giữ đúng như bạn đang để
  const ptLuoi = (k) => { try { return Number(W.jQuery(GRID).jqGrid('getGridParam', k)) || 0; } catch (_) { return 0; } };
  const datLuoi = (o) => { try { W.jQuery(GRID).jqGrid('setGridParam', o); } catch (_) { } };
  const napLuoi = (o) => choLuoi(() => { datLuoi(o); W.jQuery(GRID).trigger('reloadGrid'); });
  const oCot = () => { const g = document.querySelector(GRID), k = g && g.closest('.ui-jqgrid'); return [...(k || document).querySelectorAll('input[id^="gs_"],select[id^="gs_"]')]; };   // ô lọc trên đầu cột
  const khongLoc = (o) => !!o && /^[-\s]*($|tất cả|chọn)/i.test(o.text);
  const dangLoc = () => [...oCot(), ...O_CHON.map((id) => document.getElementById(id)).filter(Boolean)].filter((e) => (e.tagName === 'SELECT' ? !khongLoc(e.selectedOptions[0]) && [...e.options].some(khongLoc) : !!e.value.trim()));
  const nguoiDangChon = () => { const r = nguoiChon(); return r ? String(r.KHAMBENHID) : ''; };
  let chonSau = '';   // người script vừa chọn để ký; null: sau đó chính bạn đã bấm vào lưới
  const chonCuaBan = (cu) => { const c = nguoiDangChon(); return chonSau === null || (c && c !== chonSau) ? c : cu; };   // người bạn chọn, không phải người script chọn
  const chupLuoi = () => ({ the: theHIS(), loc: docLoc(), cot: oCot().filter((e) => e.value.trim()).map((e) => [e.id, e.value]), dong: ptLuoi('rowNum'), trang: ptLuoi('page'), chon: chonCuaBan('') });
  const dauLuoi = () => JSON.stringify([theHIS(), docLoc(), oCot().map((e) => e.value)]);
  let du = null;   // lưới lúc vừa mở đủ: thẻ, ngày, bộ lọc, số người, số dòng mỗi trang
  const luoiDaDu = () => !!du && du.dau === dauLuoi() && gridIds().length >= Math.min(soTrenHIS(), du.n);
  const boLoc = (e) => setIn(e, e.tagName === 'SELECT' ? ([...e.options].find((o) => /tất cả/i.test(o.text)) || [...e.options].find(khongLoc)).value : '');
  // x: lưới lúc bạn để, lấy lại đúng ngày của bạn (trang vừa tải lại thì HIS về ngày mặc định). moi: phải tải lại để có người mới đăng ký
  async function luoiDu(x, moi) {
    for (let lan = 0; lan < 2; lan++) {
      const loc = dangLoc(), cot = loc.filter((e) => /^gs_/.test(e.id)), chon = loc.filter((e) => !cot.includes(e)), ngay = [oTuNgay(), oDenNgay()].map((e, i) => [e, x.loc[i]]).filter(([e, v]) => e && v && e.value !== v);
      const b = nutTim(), the = document.querySelector(TAT_CA), doiThe = the && theHIS() !== TAT_CA; let tai = false;
      if (lan && !loc.length && !ngay.length && !doiThe) break;
      if (x.dong > 0 && x.dong < 500) datLuoi({ rowNum: 500 });
      if (cot.length) { cot.forEach(boLoc); tai = await choLuoi(gridToolbar); }
      chon.forEach(boLoc); ngay.forEach(([e, v]) => setIn(e, v));
      if (b && (chon.length || ngay.length)) tai = await choLuoi(() => b.click()) || tai;
      if (doiThe) { theBam = TAT_CA; tai = await choLuoi(() => bam(the.matches('a') ? the : the.querySelector('a') || the)) || tai; }
      if (moi && !lan && !tai && b) await choLuoi(() => b.click());
      if (soTrenHIS() > gridIds().length) await napLuoi({ rowNum: Math.max(500, soTrenHIS()), page: 1 });
    }
    du = { dau: dauLuoi(), n: gridIds().length, dong: ptLuoi('rowNum') };
  }
  // Trả lưới về như lúc bạn để: ngày, bộ lọc, thẻ, số dòng mỗi trang, người đang chọn
  async function traLuoi(x, chon) {
    const dat = (ds) => ds.filter(([e, v]) => e && v != null && e.value !== v).map(([e, v]) => setIn(e, v)).length, o = oLoc(), b = nutTim(), t = Date.now(); let tai = false;
    if (x.dong > 0) datLuoi({ rowNum: x.dong });
    if (dat(x.loc.map((v, i) => [i === 2 || i === 3 ? null : o[i], v])) && b) { await choLuoi(() => b.click()); tai = true; }
    if (x.the && theHIS() !== x.the) { await bamThe(x.the); tai = true; }
    if (dat(x.cot.map(([id, v]) => [document.getElementById(id), v]))) { await choLuoi(gridToolbar); tai = true; }   // sau cùng, vì lưới tải lại có thể xóa ô lọc trên đầu cột
    if (x.trang > 1 || (!tai && x.dong > 0 && gridIds().length > x.dong)) await napLuoi({ page: x.trang || 1 });
    const id = lastAct <= t && chon && chon !== nguoiDangChon() && findGridId(chon); if (id) W.jQuery(GRID).jqGrid('setSelection', id, true);
  }
  async function ensureOnGrid(r, from) {
    const find = () => findGridId(r.KHAMBENHID);
    let id = find();
    for (let n = 1; n <= 3 && !id && from; n++) {
      clearGridFilter();
      const inp = oTuNgay();
      if (inp) setIn(inp, from);
      const den = oDenNgay(), nk = ngayBA(r.MABA) || (/\d{2}\/\d{2}\/\d{4}/.exec(String(r.NGAYTIEPNHAN || '')) || [''])[0];
      if (den && ymd(den.value) && ymd(den.value) < ymd(nk)) setIn(den, nk);   // lưới đang dừng ở ngày trước ngày người này đăng ký
      if (n > 1) O_CHON.forEach((k) => { const s = document.getElementById(k), o = s && [...s.options].find((x) => /tất cả/i.test(x.text)); if (o && s.value !== o.value) setIn(s, o.value); });
      const sb = nutTim();
      if (sb) await choLuoi(() => sb.click()); else await sleep(1000);
      id = find();
      if (!id) {
        const a = document.getElementById('gs_TENBENHNHAN'), b = document.getElementById('gs_NAMSINH');
        if (a) setIn(a, String(r.TENBENHNHAN || '').trim());
        if (b) setIn(b, yearOf(r.NAMSINH));
        gridToolbar();
        id = await waitFor(find, 6000, 120);
      }
    }
    return id || '';
  }
  // Chờ HIS nạp xong người vừa chọn: các ô ẩn dùng để mở phiếu đã đổi sang người này và không còn lệnh nào đang chạy
  async function hisSanSang(r) {
    const o = [['hidKHAMBENHID', 'KHAMBENHID'], ['hidBENHNHANID', 'BENHNHANID'], ['hidTIEPNHANID', 'TIEPNHANID'], ['hidPHONGKHAMDANGKYID', 'PHONGKHAMDANGKYID'], ['txtMABENHNHAN', 'MABENHNHAN']];
    await waitFor(() => o.every(([id, k]) => { const e = document.getElementById(id), v = String(r[k] == null ? '' : r[k]).trim(); return !e || !v || String(e.value || '').trim() === v; }), 2000, 60);
    await yen(150, 4000);
    paintPicked();   // hộp xem lại trước khi ký lấy tên ở đây
  }
  // Mở phiếu một người, điền mục trống, ký mục của bạn, đóng phiếu rồi đọc lại HIS
  async function runJob(r, o) {
    const t = Date.now(), hs = String(r.HOSOBENHANID), mine = cuaToi(), cu = cache.get(hs), truoc = cu && cu.st ? conThieu(cu, mine) : mucCua(mine).map(([k]) => k);
    const res = { ok: false, closed: true, caFail: false, why: '', lines: [], cho: [], ky: [] };
    jobBusy = true; chay.hs = hs; buocChay('Tìm trên lưới HIS', 0.03);
    try {
      if (formOpen() || khamMo()) { res.why = 'đang có phiếu HIS mở, hãy đóng trước'; return res; }
      if (typeof window.__kskOpenPatient !== 'function') { res.why = 'không thấy luồng mở phiếu KSK'; return res; }
      const bt = readJ('kskAuto.batch.v1', null);
      if (bt && Date.now() - bt.t < 60 * 60 * 1000) { res.why = 'đang có lượt ▶▶ Chạy tất cả, bấm Dừng trước'; return res; }
      const id = await ensureOnGrid(r, o.from);
      if (!id) { res.mat = true; res.why = 'không thấy trên lưới HIS'; return res; }
      const tr = document.getElementById(id);
      if (tr && tr.style.display === 'none') { filterMissing = false; GM_setValue(FILTER_KEY, false); toLuoi(); }
      chonSau = String(r.KHAMBENHID); W.jQuery(GRID).jqGrid('setSelection', id, true);
      const tr2 = document.getElementById(id); if (tr2) tr2.scrollIntoView({ block: 'center' });
      await waitFor(() => { const li = document.getElementById('toolbarIdbtnKSKTREN18TUOI'); return li && !li.classList.contains('disabled'); }, 5000, 60);
      const hid = () => { const e = document.getElementById('hidHOSOBENHANID'); return !e || String(e.value) === hs; };
      const nhuong = () => lastAct > t && nguoiDangChon() !== String(r.KHAMBENHID);   // đúng lúc này bạn bấm sang người khác thì nhường bạn, Tự Động quay lại người này sau
      await waitFor(() => hid() || nhuong(), 8000, 60);
      if (!hid()) { res.nhuong = nhuong(); res.why = 'HIS chưa chuyển đúng sang người này, không mở phiếu'; return res; }
      await hisSanSang(r);
      GM_setValue(DONE_KEY, ''); GM_setValue(BUOC_KEY, '');
      writeJ(JOB_KEY, { t, auto: !!o.auto, hs });
      if (!hid()) { res.nhuong = nhuong(); res.why = 'HIS đang chọn người khác, không mở phiếu'; return res; }
      const nutKsk = document.getElementById('toolbarIdbtnKSKTREN18TUOI');
      if (nutKsk && nutKsk.classList.contains('disabled')) { res.why = 'HIS đang khóa nút Nhập KSK trên 18 tuổi của người này'; return res; }
      const hopCu = (hopThoai() || {}).text, tMo = Date.now(); let hop = null, lucHop = 0;
      await window.__kskOpenPatient({ im: true });
      const mo = readJ('kskKy.mo.v1', null);
      if (mo && mo.t >= t && mo.hs && mo.hs !== hs) { GM_setValue('kskAuto.flow.v1', ''); res.nhuong = nhuong(); res.why = 'HIS mở phiếu của người khác, đã đóng lại'; res.closed = await closeForm(); return res; }
      const fl = readJ('kskAuto.flow.v1', null);
      if (!fl || fl.stage !== 'ksk') { res.nhuong = nhuong(); res.why = 'không mở được phiếu KSK'; return res; }
      const d = await waitFor(() => {
        if (Number(GM_getValue(STOP_KEY, 0)) > t) return { stop: true };
        const v = readJ(DONE_KEY, null); if (v && v.jt === t) return v;
        const b = readJ(BUOC_KEY, null);
        if (b && b.t > t) { if (b.txt !== chay.txt || b.phan !== chay.phan) buocChay(b.txt, b.phan); }
        else if (Date.now() - t > 90000) return { loi: ['phiếu KSK không mở được'] };
        else if (!formOpen()) {   // HIS hiện thông báo thay vì mở phiếu, ví dụ người đã kết thúc khám
          const h = hopThoai(); if (!h || h.text === hopCu) lucHop = 0; else if (!lucHop) lucHop = Date.now();
          if (lucHop && Date.now() - lucHop > 2500) { hop = h; return { loi: ['HIS không mở phiếu, báo "' + h.text + '"'] }; }
          if (Date.now() - tMo > 30000) return { loi: ['HIS không mở phiếu KSK'] };
        }
        return null;
      }, JOB_TIMEOUT, 120) || { loi: ['quá ' + Math.round(JOB_TIMEOUT / 60000) + ' phút chưa xong'] };
      if (hop) await bamHop(hop, hop.huy || hop.ok);
      if (d.stop) { res.stop = true; res.why = 'bạn đã dừng'; }
      res.lines = d.lines || []; res.cho = d.cho || []; res.caFail = !!d.ca;
      buocChay('Đóng phiếu, đọc lại HIS', 0.95);
      const f = document.getElementById('divDlgBenhAnDetailifmView');
      await yen(120, 800, f && f.contentWindow);
      res.closed = await closeForm();
      const h = hopThoai(); if (h && !h.huy && HOP_XONG(bo(h.text))) await bamHop(h, h.ok);   // hộp "thành công" của HIS còn sót lại
      const loi = d.loi || [], choK = res.cho.map((x) => x.lck);
      let c = null, con = [];
      for (let i = 0; i < 4; i++) {
        if (i) await sleep(400);
        c = await layInfo(hs, r.TIEPNHANID, true); con = conThieu(c, mine);
        if ((c.st && !con.some((k) => !choK.includes(k))) || loi.length || res.caFail || d.stop) break;
      }
      res.cho = res.cho.filter((x) => con.includes(x.lck)); ghiCho(hs, res.cho);
      res.ky = c.st ? truoc.filter((k) => !con.includes(k)) : [];
      res.ok = !!c.st && !d.stop && !con.some((k) => !choK.includes(k));
      if (!res.ok && !res.why) res.why = loi[0] || (res.caFail ? 'CA không phản hồi' : c.err ? 'không đọc lại được trạng thái ký' : 'còn thiếu ' + con.map(mn).join(', '));
      return res;
    } catch (e) {
      res.why = 'lỗi script: ' + e.message;
      return res;
    } finally {
      GM_setValue(JOB_KEY, '');
      jobBusy = false;
      if (res.ky.length) addLog(r, 'Đã ký ' + res.ky.map(mn).join(', '), 'xanh', res.lines);
      if (res.cho.length) addLog(r, res.cho.map((x) => mn(x.lck)).join(', ') + ' chưa có phân loại, bạn chọn tay', 'vang', res.cho.map((x) => mn(x.lck) + ': ' + x.nd));
      if (!res.ok && !res.mat && !(o.auto && res.nhuong)) addLog(r, res.stop ? 'Bạn đã dừng giữa chừng' : 'Lỗi: ' + res.why, res.stop ? 'vang' : 'do', res.lines);
      toLuoi();
      if (ds.open) ds.render();
    }
  }

  // ======================= KẾT THÚC KHÁM (điền như Kiểu 8, xử trí như Kiểu 5 của KKB) =======================
  const P_KHAM = { id: 'dlgKhamifmView', src: 'NGT02K002_KhamBenhHoiBenh' }, P_KB = { id: 'dlgPhieuKBifmView', src: 'NGT02K005_phieukhambenh' };
  const XT_KEY = 'kskKy.xuTri.v1';
  const CN_MD = '55', KTK_LOI = 5;
  const bo = (s) => stripAll(norm(s));
  const oA = (x, k) => (x && x[k] != null ? String(x[k]).replace(/\s+/g, ' ').trim() : '');

  // ---- Đọc dữ liệu qua API của HIS (chỉ đọc)
  const KTK_API = ['KSK.LOAD.DATA', 'VPI01T001.VIENPHI', 'NGT02K002.LAYDL1', 'NT.024.DSPHIEUCLS', 'NT.024.2'];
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
        if (coGiaTri(d.kq) || (!chua && ttXong(d.tt))) co++;   // có kết quả là xong, không xét cao thấp hay trạng thái phiếu
      });
    }
    return { tong, co };
  }
  async function docKham(r, pid) {
    if (!r.PHONGKHAMDANGKYID) return '';
    const b = (await goiSP('NGT02K002.LAYDL1', r.KHAMBENHID + '$' + (r.PHONGID || pid) + '$' + r.PHONGKHAMDANGKYID))[0] || {};
    const co = (re) => Object.keys(b).some((k) => re.test(k) && coGiaTri(b[k]));
    if (co(/LY_?DO_?(VAO|KHAM)|QUA_?TRINH_?BENH|CHAN_?DOAN_?BAN_?DAU/i)) return 'Có Khám, Hỏi bệnh';
    return co(/^(MACHANDOANRAVIEN|CHANDOANRAVIEN)$/i) ? 'Có chẩn đoán' : '';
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
  // g 1–3: đủ điều kiện; 4: chưa đủ; 0: không đọc được. Kèm số mục đã ký, cân nặng, mức lái xe để hiện trên bảng
  async function xepNhom(x) {
    const o = { g: 4, ly: '', cn: '', ha1: '', ha2: '', dk: 0, lx: false, tienLoi: false };
    try {
      const c = await layInfo(x.r.HOSOBENHANID, x.r.TIEPNHANID, true);
      if (c.err) throw new Error(c.err);
      Object.assign(o, { cn: c.cn, ha1: c.ha1, ha2: c.ha2, dk: c.dk, lx: laXe(c), tienLoi: !!c.tienLoi });
      if (c.kl) { o.g = 1; o.ly = 'Kết luận: ' + (/^[1-5]$/.test(c.kl) ? 'loại ' + ['', 'I', 'II', 'III', 'IV', 'V'][+c.kl] : c.kl); return o; }
      if (x.tt === 'xong') { o.ly = x.r.TENTRANGTHAIKB || 'Đã kết thúc khám'; return o; }   // HIS đã ghi kết thúc, không cần xét thêm
      const k = await docCLS(x.r);
      if (k.tong && k.co >= k.tong) { o.g = 2; o.ly = 'Xét nghiệm đủ ' + k.co + '/' + k.tong; return o; }
      if (k.tong) { o.ly = 'Xét nghiệm thiếu ' + (k.tong - k.co) + '/' + k.tong; return o; }
      const t = await docKham(x.r, x.pid);
      if (t) { o.g = 3; o.ly = t; return o; }
      o.ly = 'Chưa có dữ liệu';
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
    const buoc = buocChay;
    jobBusy = true;
    try {
      if (formOpen() || khamMo()) { if (formOpen() || !(await dongPhieu())) throw new Error('đang có phiếu khác mở, không tự đóng được'); }
      buoc('Tìm trên lưới HIS', 0.05);
      await bamThe('#tabDSTatCa');
      if (!(await ensureOnGrid(r, from))) throw new Error('không thấy trên lưới HIS');
      if (it.tt === 'cho') { buoc('Vào khám', 0.12); await vaoKham(r); }
      const id = findGridId(r.KHAMBENHID); if (!id) throw new Error('lưới HIS vừa đổi, không thấy người này');
      W.jQuery(GRID).jqGrid('setSelection', id, true);
      const dung = () => { const e = document.getElementById('hidHOSOBENHANID'), t = document.getElementById('lblMSG_TENBENHNHAN'), ten = t && (t.value || t.textContent || '').trim(); return (!e || String(e.value) === String(r.HOSOBENHANID)) && (!ten || nameKey(ten) === nameKey(r.TENBENHNHAN)); };
      if (!(await waitFor(dung, 8000, 200))) throw new Error('HIS chưa chuyển đúng sang người này');
      await sleep(500);

      buoc('Mở phiếu Khám', 0.25);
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

      buoc('Điền ô còn trống' + (it.cn ? '' : ', cân nặng 55'), 0.45);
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

      buoc('Mở Xử trí', 0.65);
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

      buoc('Xử trí ' + (it.xt || '9-Khác') + ', Lưu', 0.85);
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
    addLog(r, res.ok ? 'Đã kết thúc khám' + (res.cn55 ? ', điền cân nặng 55' : '') : 'Lỗi: ' + res.why, res.ok ? 'xanh' : 'do');
    return res;
  }

  // ======================= BẢNG LÀM VIỆC: thẻ Ký và thẻ Kết thúc khám, hai việc tách riêng =======================
  const ds = (() => {
    const pos = readJ(DS_KEY, {}) || {};
    const st = { tab: 'ky', ky: 'ngay', kt: 'luoi', oKy: 'can', oKt: 'du', q: '', ph: '', loc: false, hoi: null, tb: '', tbm: '', from: '', to: '', x: pos.x == null ? null : pos.x, y: pos.y == null ? null : pos.y };
    const dan0 = () => ({ text: '', mo: true, ap: false, tu: '', den: '', khong: [], hong: 0 });   // danh sách dán
    const L = { ngay: { rows: [], at: 0, ban: false, tk: 0 }, nhom: { rows: [], at: 0, ban: false, tk: 0, id: '', moi: [] }, dan: Object.assign({ rows: [], at: 0, ban: false, tk: 0 }, dan0()) };
    const K = Object.assign({ rows: [], kq: null, xt: '9-Khác', note: '', ban: false }, dan0());   // thẻ Kết thúc khám
    let tick = {}, day = '', sgK = null, tenMoi = '';
    const SNAP_KEY = 'kskKy.dsSnap.v4';
    const FIELDS = ['HOSOBENHANID', 'TIEPNHANID', 'KHAMBENHID', 'BENHNHANID', 'PHONGID', 'PHONGKHAMDANGKYID', 'TENBENHNHAN', 'MABENHNHAN', 'NAMSINH', 'SOTHUTU', 'TENTRANGTHAIKB', 'NGAYTIEPNHAN'];
    const slim = (r) => { const o = {}; FIELDS.forEach((k) => { o[k] = r[k] == null ? '' : r[k]; }); o.MABA = Object.values(r).map(String).find((v) => /^BA\d{10,}$/i.test(v.trim())) || ''; return o; };
    const hsOf = (x) => String(x.r.HOSOBENHANID);
    const info = (x) => cache.get(hsOf(x));
    const ddmmyyyy = (d) => String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear();
    const parseD = (s) => { const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(String(s || '').trim()); if (!m) return null; const d = new Date(+m[3], +m[2] - 1, +m[1]); return d.getDate() === +m[1] && d.getMonth() === +m[2] - 1 ? d : null; };
    const dayAgo = (n) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - n); return ddmmyyyy(d); };
    const khoang = (a, b) => (a === b ? a : a + ' đến ' + b);
    const allOpt = (id) => { const s = document.getElementById(id); const o = s && [...s.options].find((x) => /tất cả/i.test(x.text)); return o ? o.value : '0'; };
    const phong = (id) => PHONG.find((p) => p.id === id) || PHONG[0];
    const box = document.createElement('div');
    box.id = 'kskKyDs'; box.style.display = 'none'; box.setAttribute('role', 'region'); box.setAttribute('aria-label', 'Bảng làm việc');
    box.innerHTML = '<div class="b-h"></div><div class="b-t k-g2"></div><div class="b-k"></div><div class="b-o k-g3"></div><div class="b-d"></div><div class="b-f"></div>';
    document.body.appendChild(box);
    const [dau, the2, dk, oo3, than, chan] = box.children;
    draggable(box, dau, DS_KEY + '.tmp');
    new MutationObserver(() => { if (box.style.display === 'none' || !box.style.left) return; const r = box.getBoundingClientRect(); const x = Math.round(r.left), y = Math.round(r.top); if (x !== st.x || y !== st.y) { st.x = x; st.y = y; writeJ(DS_KEY, { x, y }); } }).observe(box, { attributes: true, attributeFilter: ['style'] });
    ['keydown', 'keypress', 'keyup'].forEach((t) => box.addEventListener(t, (e) => e.stopPropagation()));   // không để phím gõ trong bảng thành phím tắt của HIS
    // Đặt bảng vừa màn hình, kể cả khi vị trí đã nhớ là của màn hình lớn hơn
    function datCho() {
      const x = Math.max(4, Math.min(st.x == null ? 12 : st.x, window.innerWidth - 200)), y = Math.max(4, Math.min(st.y == null ? 52 : st.y, window.innerHeight - 340));
      box.style.left = x + 'px'; box.style.top = y + 'px'; box.style.height = Math.max(320, window.innerHeight - y - 12) + 'px';
    }
    const locked = () => !!gomGet();
    const bao = (t, m) => { st.tb = t || ''; st.tbm = t ? m || '' : ''; };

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
        if (total > n) warn.push('Phòng ' + p.ten + ' chỉ đọc được ' + n + '/' + total + ' người, hãy thu hẹp khoảng ngày');
        list.forEach((r) => out.push({ p, r: slim(r) }));
      }
      return { out, warn };
    }
    // Đọc trạng thái ký của cả danh sách ở nền, vừa đọc vừa hiện
    async function docTT(o, my, force) {
      let ve = Date.now();
      await docNhieu(o.rows.map((x) => ({ r: x.r, moi: force })), () => my === o.tk, () => { if (Date.now() - ve > 300) { ve = Date.now(); render(); } });
      if (my === o.tk) { o.at = Date.now(); render(); }
    }
    async function taiNgay(force) {
      const o = L.ngay, my = ++o.tk, f = parseD(st.from), t = parseD(st.to);
      if (!f || !t || f > t) { bao('Ngày chưa đúng. Cần dạng dd/mm/yyyy, Từ ngày không sau Đến ngày.', 'do'); render(); return; }
      st.from = ddmmyyyy(f); st.to = ddmmyyyy(t);
      o.ban = true; bao(''); render();
      try {
        const { out, warn } = await doc2Phong(st.from, st.to);
        if (my !== o.tk) return;
        o.rows = out; o.ban = false; bao(warn.join('. '), 'vang');
      } catch (e) { if (my === o.tk) { o.ban = false; bao('Không đọc được danh sách: ' + e.message, 'do'); render(); } return; }
      render(); await docTT(o, my, force);
    }

    // ---------------- Danh sách dán: đối chiếu họ tên và năm sinh, tìm ở cả 2 phòng
    function docDan(d) {
      const p = parseList(d.text);
      if (p.ngay.length) { d.tu = p.ngay[0]; d.den = p.ngay[p.ngay.length - 1]; }
      return p;
    }
    async function timDan(d, items, hong) {
      const a = parseD(d.tu || dayAgo(0)), b = parseD(d.den || d.tu || dayAgo(0));
      if (!a || !b || a > b) throw new Error('ngày đăng ký khám chưa đúng, cần dạng dd/mm/yyyy');
      d.tu = ddmmyyyy(a); d.den = ddmmyyyy(b);
      const { out, warn } = await doc2Phong(d.tu, d.den), its = items.map(chuanMuc), all = out.map((x) => x.r);
      d.rows = out.filter((x) => its.some((it) => hit(it, x.r)));
      d.rows.forEach((x) => { x.dup = trungWhy(x.r, its, all); });
      d.khong = its.filter((it) => !out.some((x) => hit(it, x.r))).map((x) => tenDep(x.ten) + ' ' + x.nam);
      d.hong = hong || 0; d.ap = true; d.mo = !d.rows.length;
      return warn;
    }
    async function apDan() {
      const ky = st.tab === 'ky', d = ky ? L.dan : K, p = docDan(d);
      if (!p.items.length) { bao('Chưa đọc được ai trong danh sách dán. Mỗi dòng cần có họ tên và năm sinh.', 'do'); render(); return; }
      const my = ky ? ++d.tk : 0;
      d.ban = true; bao(''); render();
      try {
        const warn = await timDan(d, p.items, p.bad.length);
        if (ky && my !== d.tk) return;
        bao(warn.join('. '), 'vang');
        if (ky) { writeJ(LIST_KEY, { t: Date.now(), items: p.items, tu: d.tu, den: d.den }); tick['ky:dan'] = {}; st.oKy = 'can'; } else { K.kq = null; tick.kt = {}; }   // chỉ lưu họ tên + năm sinh
      } catch (e) { bao('Không tìm được: ' + e.message, 'do'); }
      d.ban = false; render();
      if (ky && d.rows.length) await docTT(d, my, false);
    }

    // ---------------- Nhóm đã lưu (lưu trên máy này)
    const groups = () => readJ(NHOM_KEY, []) || [];
    const saveGroups = (a) => writeJ(NHOM_KEY, a);
    const nhomOf = (id) => groups().find((g) => g.id === id);
    const nhomChon = () => nhomOf(String(st.tab === 'ky' ? st.ky : st.kt).slice(2));
    async function taiNhom(force) {
      const o = L.nhom, g = nhomOf(o.id), my = ++o.tk;
      if (!g) { o.rows = []; o.moi = []; render(); return; }
      o.rows = g.ds.map((x) => ({ p: phong(x.pid), r: x.r })); o.moi = []; o.ban = true; bao(''); render();
      try {
        const { out } = await doc2Phong(g.tu, g.den);
        if (my !== o.tk) return;
        const moi = new Map(out.map((x) => [hsOf(x), x])), co = new Set(o.rows.map(hsOf));
        o.rows.forEach((x) => { const n = moi.get(hsOf(x)); if (n) { x.r = n.r; x.p = n.p; } });
        o.moi = out.filter((x) => !co.has(hsOf(x)));
        const a = groups(), i = a.findIndex((z) => z.id === g.id);
        if (i >= 0) { a[i].ds = o.rows.map((x) => ({ pid: x.p.id, r: x.r })); saveGroups(a); }
      } catch (e) { if (my === o.tk) bao('Chưa đọc được danh sách mới từ HIS (' + e.message + '), đang dùng danh sách đã lưu.', 'vang'); }
      if (my !== o.tk) return;
      o.ban = false; render(); await docTT(o, my, force);
    }
    async function luuNhom() {
      const i = box.querySelector('[data-i="ten"]'), ten = i.value.replace(/\s+/g, ' ').trim(), xs = hangKy();
      if (!ten) { baoNhanh('⚠ Nhập tên nhóm trước.'); i.focus(); return; }
      if (!xs.length) { baoNhanh('⚠ Danh sách đang trống, chưa có ai để lưu.'); return; }
      const r = khoangNgay();
      const g = { id: Date.now().toString(36), ten, tu: r.from, den: r.to, t: Date.now(), ds: xs.map((x) => ({ pid: x.p.id, r: x.r })) };
      saveGroups([g, ...groups()]); st.loc = false; tenMoi = ''; doiNguon('n:' + g.id);
      baoNhanh('✅ Đã lưu nhóm "' + ten + '", ' + xs.length + ' người.');
    }
    async function capNhatNhom() {
      const g = nhomChon(); if (!g || locked()) return;
      if (L.nhom.id !== g.id) L.nhom.id = g.id;
      await taiNhom(true);
      const moi = L.nhom.moi;
      if (!moi.length) { baoNhanh('Nhóm đã đủ người, không có ai đăng ký thêm trong ' + khoang(g.tu, g.den) + '.'); return; }
      if (!(await hoiLai({ t: 'Cập nhật nhóm', n: 'Có ' + moi.length + ' người đăng ký cùng ngày chưa có trong nhóm: ' + moi.slice(0, 8).map((x) => tenDep(x.r.TENBENHNHAN) + ' ' + yearOf(x.r.NAMSINH)).join(', ') + (moi.length > 8 ? '...' : '') + '. Thêm vào nhóm?', nut: 'Thêm ' + moi.length + ' người' }))) return;
      const a = groups(), z = a.find((v) => v.id === g.id); if (!z) return;
      z.ds.push(...moi.map((x) => ({ pid: x.p.id, r: x.r }))); saveGroups(a); K.kq = st.tab === 'kt' ? null : K.kq; taiNhom();
    }

    // ---------------- Lọc và tick
    const khoaNguon = () => (st.tab === 'ky' ? 'ky:' + st.ky : 'kt');
    const tk = () => (tick[khoaNguon()] = tick[khoaNguon()] || {});
    const nguonKy = () => L[st.ky === 'dan' ? 'dan' : st.ky === 'ngay' ? 'ngay' : 'nhom'];
    const khop = (x) => { const k = plainKey(st.q).split(' ').filter(Boolean), t = k.length && plainKey([x.r.SOTHUTU, x.r.TENBENHNHAN, yearOf(x.r.NAMSINH), x.r.MABENHNHAN].join(' ')); return (!st.ph || x.p.id === st.ph) && k.every((w) => t.includes(w)); };
    const hangKy = () => nguonKy().rows.filter(khop);
    const duocKy = (x) => kyDuoc(info(x), hsOf(x), cuaToi());
    const oKy = (x) => { const c = info(x); return !c ? 'can' : laXe(c) ? 'lx' : c.err || conThieu(c, cuaToi()).length ? 'can' : 'da'; };
    const tickKy = (x) => { if (!duocKy(x).length) return false; const u = tk()[hsOf(x)]; return u != null ? u : st.ky !== 'ngay' && !x.dup; };
    const khoangNgay = () => { const g = st.ky.startsWith('n:') && nhomOf(st.ky.slice(2)); return g ? { from: g.tu, to: g.den } : st.ky === 'dan' ? { from: L.dan.tu, to: L.dan.den } : { from: st.from, to: st.to }; };
    const oKt = (x) => (x.tt === 'xong' ? 'xong' : x.g > 0 && x.g < 4 ? 'du' : 'chua');
    // Người lái xe, trùng tên, hoặc còn "Chờ khám" mà chỉ có Khám, Hỏi bệnh thì không tick sẵn, bạn vẫn tick tay được
    const tickKt = (x) => { if (x.tt === 'xong' || !x.g) return false; const u = tk()[hsOf(x)]; return u != null ? u : oKt(x) === 'du' && !x.dup && !x.lx && !x.tienLoi && !(x.tt === 'cho' && x.g === 3); };

    const caPhongTick = (xs, co) => { const c = xs.filter((x) => !x.dup || co(x)); return c.length > 0 && c.every(co); };   // người trùng tên phải tự tick nên không tính

    // ---------------- Vẽ
    const chip = (cls, t, i, title) => '<span class="k-chip ' + cls + '"' + (title ? ' title="' + esc(title) + '"' : '') + '>' + (i ? ic(i) : '') + esc(t) + '</span>';
    const nutH = (a, i, t, cls, them) => '<button type="button" class="k-nut ' + (cls || '') + '" data-a="' + a + '" ' + (them || '') + '>' + (i ? ic(i) : '') + '<span>' + esc(t) + '</span></button>';
    const chipMuc = (c, hs, k) => { const x = c.st[k], pl = canPL(c, hs, k); return pl ? chip('c3', mn(k), 'canh', lab(k) + ': "' + x.nd + '" chưa có phân loại') : x.ky ? chip('c2', mn(k), 'ok', lab(k) + ': đã ký') : x.co ? chip('c1', mn(k), 'nd', lab(k) + ': ' + x.nd) : chip('c0', mn(k), 'trong', lab(k) + ': trống'); };
    const nenDau = (x) => '<span class="stt k-mu">' + esc(x.r.SOTHUTU) + '</span><div><b>' + esc(tenDep(x.r.TENBENHNHAN)) + '</b> <span class="k-mu">' + esc(yearOf(x.r.NAMSINH) || x.r.NAMSINH);
    function render() {
      if (!api.open) return;
      const g = gomGet(), ky = st.tab === 'ky', f = document.activeElement, k = f && box.contains(f) ? ['a', 'c', 'i'].find((z) => f.dataset[z]) : '', giu = k ? [k, f.dataset[k], f.dataset.v || '', k === 'i' ? f.selectionStart : null] : null;
      const o = nguonKy(), luc = ky && o.at ? ' · đọc lúc ' + gioPhut(o.at) : '';
      capNhat(dau, [ic('bang'), '<div style="flex:1"><b>Bảng làm việc</b><small>Đang ở phòng ' + esc(tenP(curRoom())) + luc + '</small></div>', '<span class="vien">' + esc(chuAuto()) + '</span>', '<button type="button" data-a="dong" aria-label="Đóng Bảng làm việc">' + ic('x') + '</button>']);
      capNhat(the2, [['ky', 'ky', 'Ký ' + mucCua(cuaToi()).length + ' mục', 'tim'], ['kt', 'co', 'Kết thúc khám', 'nau']].map(([v, i, t, c]) => nutH('tab', i, t, st.tab === v ? c : '', 'data-v="' + v + '" aria-pressed="' + (st.tab === v) + '"')));
      veDK(g);
      const h = ky ? veKy(g) : veKt(g), khung = khoiChay(), cuoi = (khung.length ? khung : h).filter(Boolean);
      capNhat(chan, cuoi); chan.hidden = !cuoi.length;
      if (giu && !document.contains(f)) { const t = [...box.querySelectorAll('[data-' + giu[0] + '="' + giu[1] + '"]')].find((n) => (n.dataset.v || '') === giu[2]); if (t) { t.focus({ preventScroll: true }); if (giu[3] != null) t.setSelectionRange(giu[3], giu[3]); } }
    }
    // Phần điều khiển chỉ vẽ lại khi có thay đổi, để không mất chữ đang gõ
    function veDK(g) {
      const ky = st.tab === 'ky', src = ky ? st.ky : st.kt, d = ky ? L.dan : K, gs = groups(), nh = nhomChon();
      const sg = JSON.stringify([st.tab, src, st.loc, d.mo, d.ap, d.rows.length, d.khong, d.hong, d.ban, gs.map((x) => x.ten + x.ds.length), !!g, st.ph, !!K.kq, K.ban, st.tb, st.tbm, L.nhom.moi.length]);
      if (sg === sgK) { ['from', 'to'].forEach((k) => { const i = dk.querySelector('[data-i="' + k + '"]'); if (i && i !== document.activeElement && i.value !== st[k]) i.value = st[k]; }); return; }
      sgK = sg;
      const kh = g ? 'disabled' : '', o = (v, t) => '<option value="' + esc(v) + '"' + (v === src ? ' selected' : '') + '>' + esc(t) + '</option>';
      const op = (ky ? o('ngay', 'Theo ngày, 2 phòng') : o('luoi', 'Lưới HIS hiện tại') + o('chon', 'Người đang chọn trên lưới HIS')) + o('dan', 'Danh sách dán') + gs.map((x) => o('n:' + x.id, 'Nhóm: ' + x.ten + ' (' + x.ds.length + ')')).join('');
      let h = '<div class="d"><select data-c="src" aria-label="Nguồn danh sách" ' + kh + '>' + op + '</select>' +
        (ky ? '<input type="text" data-i="q" value="' + esc(st.q) + '" placeholder="Tìm tên, năm sinh, số" aria-label="Tìm trong danh sách">' + nutH('loc', 'loc', 'Bộ lọc', '', 'aria-expanded="' + st.loc + '"')
          : nutH('ktra', 'tim', K.ban ? 'Đang kiểm tra' : K.kq ? 'Kiểm tra lại' : 'Kiểm tra điều kiện', '', 'style="grid-column:span 2" ' + (g || K.ban ? 'disabled' : ''))) + '</div>';
      if (src === 'dan') {
        h += d.mo ? '<label class="k-nho">Dán danh sách từ lưới HIS<textarea data-i="dan" spellcheck="false" style="display:block;margin-top:3px">' + esc(d.text) + '</textarea></label><div class="k-nho" data-o="dem"></div>' +
          '<div class="ng"><label class="k-nho" for="kskTu">Ngày đăng ký từ</label><input type="text" id="kskTu" data-i="tu" value="' + esc(d.tu || dayAgo(0)) + '" inputmode="numeric"><label class="k-nho" for="kskDen">đến</label><input type="text" id="kskDen" data-i="den" value="' + esc(d.den || d.tu || dayAgo(0)) + '" inputmode="numeric">' + nutH('apDan', 'ok', d.ban ? 'Đang tìm' : 'Áp dụng danh sách', 'xanh', g || d.ban ? 'disabled' : '') + '</div>'
          : '<div class="k-hang"><span style="flex:1 1 240px"><b class="k-luc">Tìm thấy ' + d.rows.length + ' người.</b>' + (d.khong.length ? ' <span class="k-do">Không thấy: ' + esc(d.khong.join(', ')) + '.</span>' : '') + (d.hong ? ' <span class="k-do">' + d.hong + ' dòng không đọc được.</span>' : '') + '</span>' + nutH('suaDan', '', 'Sửa danh sách', '', kh) + '</div>';
        if (d.mo && d.ap && !d.rows.length) h += '<div class="k-do">Không thấy ai trong ' + esc(khoang(d.tu, d.den)) + '. Hãy xem lại ngày đăng ký.</div>';
      }
      if (nh) h += '<div class="k-hang">' + nutH('nCap', 'lai', 'Cập nhật' + (L.nhom.id === nh.id && L.nhom.moi.length ? ' (có ' + L.nhom.moi.length + ' người mới)' : ''), '', kh) + nutH('nDoi', 'trong', 'Đổi tên', '', kh) + nutH('nXoa', 'x', 'Xóa nhóm', 'xoa', kh) + '<span class="k-mu k-nho">' + esc(khoang(nh.tu, nh.den)) + '</span></div>';
      if (ky && st.loc) h += '<div class="k-khung"><div class="k-g3">' + (st.ky === 'ngay' ? '<label class="k-nho">Từ ngày<input type="text" data-i="from" value="' + esc(st.from) + '" inputmode="numeric"></label><label class="k-nho">Đến ngày<input type="text" data-i="to" value="' + esc(st.to) + '" inputmode="numeric"></label>' : '') +
        '<label class="k-nho">Phòng<select data-c="ph"><option value="">Cả 2 phòng</option>' + PHONG.map((p) => '<option value="' + p.id + '"' + (st.ph === p.id ? ' selected' : '') + '>' + esc(p.ten) + '</option>').join('') + '</select></label></div>' +
        '<div class="k-hang">' + nutH('taiLai', 'lai', 'Tải lại', '', kh) + '<input type="text" data-i="ten" value="' + esc(tenMoi) + '" style="flex:1 1 160px;width:auto" placeholder="Tên nhóm, ví dụ Xã Tiên Lục buổi sáng" aria-label="Tên nhóm mới">' + nutH('nLuu', 'luu', 'Lưu thành nhóm', '', kh) + '</div></div>';
      if (st.tb) h += '<div class="k-' + (st.tbm || 'mu') + '">' + esc(st.tb) + '</div>';
      dk.innerHTML = h; demDan();
    }
    function demDan() {
      const d = st.tab === 'ky' ? L.dan : K, o = dk.querySelector('[data-o="dem"]'); if (!o) return;
      const p = parseList(d.text), n = p.items.reduce((a, x) => a + x.n, 0);
      o.innerHTML = d.text.trim() ? 'Đọc được <b>' + n + '</b> người.' + (p.bad.length ? ' <span class="k-do">' + p.bad.length + ' dòng thiếu họ tên hoặc năm sinh: ' + esc(p.bad.slice(0, 4).join(' • ').slice(0, 220)) + '</span>' : '') : '<span class="k-mu">Chỉ đối chiếu họ tên và năm sinh, tìm ở cả 2 phòng.</span>';
    }
    const oTile = (v, cu, t, i, c, n) => '<button type="button" class="oo ' + c + '" data-a="o" data-v="' + v + '" aria-pressed="' + (cu === v) + '">' + ic(i) + '<span>' + t + '</span><b>' + n + '</b></button>';
    // Danh sách: giữ chỗ đang cuộn. Sang người khác thì cuộn theo, trừ khi bạn đã cuộn đi xem chỗ khác
    let dangO = '', theo = true;
    function veThan(xs, khoa, hs) {
      const sc = than.dataset.k === khoa ? than.scrollTop : 0, k = than.getBoundingClientRect(), cu = than.querySelector('.dang'), r = cu && cu.getBoundingClientRect();
      if (hs == null) theo = true; else if (r) theo = r.bottom > k.top && r.top < k.bottom;
      if (than.dataset.k !== khoa) { than.dataset.k = khoa; than.hCu = null; }
      capNhat(than, xs); than.scrollTop = sc;
      if (dangO !== (hs || '')) { dangO = hs || ''; const d = than.querySelector('.dang'); if (d && theo) d.scrollIntoView({ block: 'nearest' }); }
    }
    const trongTT = (t) => '<div class="k-mu" style="padding:16px 12px">' + esc(t) + '</div>';
    function veKy(g) {
      const o = nguonKy(), a = hangKy(), mine = cuaToi(), M = mucCua(mine), m = a.filter((x) => oKy(x) === st.oKy), chon = a.filter(tickKy), can = st.oKy === 'can', n = (v) => a.filter((x) => oKy(x) === v).length, kh = g ? ' disabled' : '';
      oo3.hidden = false;
      capNhat(oo3, [oTile('can', st.oKy, 'Cần ký', 'ky', 'c1', n('can')), oTile('da', st.oKy, 'Đã ký', 'ok', 'c2', n('da')), oTile('lx', st.oKy, 'Loại trừ', 'xe', 'c0', n('lx'))]);
      const hang = PHONG.flatMap((p) => {
        const v = m.filter((x) => x.p === p); if (!v.length) return [];
        const c = v.filter((x) => duocKy(x).length);
        return ['<div class="ph">' + (can ? '<input type="checkbox" data-c="caPhong" data-v="' + p.id + '" aria-label="Chọn cả phòng ' + esc(p.ten) + '"' + (caPhongTick(c, tickKy) ? ' checked' : '') + (g || !c.length ? ' disabled' : '') + '>' : '') + '<span>Phòng ' + esc(p.ten) + ' · ' + v.length + ' người</span></div>',
          ...v.map((x) => {
            const c1 = info(x), hs = hsOf(x), dc = duocKy(x).length, tenN = tenDep(x.r.TENBENHNHAN), hong = c1 && (c1.err || c1.tienLoi);
            const chips = !c1 ? chip('c0', 'Đang đọc') : laXe(c1) ? chip('c1', 'Lái xe 339.200đ', 'xe') : c1.err ? chip('c4', 'Chưa đọc được trạng thái', 'canh', c1.err) : M.map(([k]) => chipMuc(c1, hs, k)).join('') + (c1.tienLoi && can ? chip('c4', 'Chưa đọc được chi phí', 'canh', c1.tienLoi) : '');
            return '<div class="r' + (g && g.cur === hs ? ' dang' : '') + '">' + (can ? '<input type="checkbox" data-c="tick" data-v="' + esc(hs) + '" aria-label="Chọn ' + esc(tenN) + '"' + (tickKy(x) ? ' checked' : '') + (g || !dc ? ' disabled' : '') + '>' : '<span></span>') + nenDau(x) + '</span></div><div class="cs">' + (x.dup && can ? chip('c3', 'Trùng tên, tự chọn', 'canh', x.dup) : '') + chips + '</div>' +
              (can && c1 ? nutH('ky1', '', hong ? 'Đọc lại' : dc ? 'Ký' : 'Mở', '', 'data-v="' + esc(hs) + '"' + kh + ' aria-label="' + (hong ? 'Đọc lại ' : dc ? 'Ký ' : 'Mở phiếu ') + esc(tenN) + '"') : '<span></span>') + '</div>';
          })];
      });
      veThan(hang.length ? hang : [trongTT(o.ban ? 'Đang đọc danh sách từ HIS...' : st.ky === 'dan' && !L.dan.ap ? 'Dán danh sách rồi bấm Áp dụng danh sách.' : o.rows.length ? 'Không có ai ở ô này.' : 'Chưa có người nào trong ' + khoang(khoangNgay().from, khoangNgay().to) + '.')], 'ky' + st.ky + st.oKy, g && g.cur);
      const h = st.hoi, hd = chon.filter((x) => x.p.id !== curRoom()).length;
      return h ? ['<div><b>' + h.cho.length + ' người HIS còn ghi Chờ khám:</b> ' + esc(h.cho.slice(0, 12).map((x) => tenDep(x.r.TENBENHNHAN)).join(', ') + (h.cho.length > 12 ? '...' : '')) + '</div>',
        '<div class="k-hang">' + nutH('hoiCo', '', 'Vẫn ký ' + h.xs.length + ' người', 'tim') + (h.xs.length > h.cho.length ? nutH('hoiBo', '', 'Bỏ ' + h.cho.length + ' người này') : '') + nutH('hoiKhong', '', 'Không') + '</div>']
        : [nutH('kyNhieu', 'ky', 'Ký ' + chon.length + ' người' + (hd ? chon.length > hd ? ' ở 2 phòng' : ' ở phòng ' + tenP(chon[0].p.id) : ''), 'tim k-to k-rong', chon.length ? '' : 'disabled')];
    }
    const TT = { cho: 'Chờ khám', dang: 'Đang khám' };
    function veKt(g) {
      const q = K.kq, kh = g ? ' disabled' : '';
      oo3.hidden = !q;
      if (!q) { veThan([trongTT(K.ban ? (K.note || 'Đang đọc dữ liệu từ HIS...') : st.kt === 'dan' && !K.ap ? 'Dán danh sách rồi bấm Áp dụng danh sách, sau đó bấm Kiểm tra điều kiện.' : 'Bấm Kiểm tra điều kiện để tổng hợp tất cả các mục. Bước này chỉ đọc, chưa kết thúc ai.')], 'kt0'); return []; }
      const n = (v) => q.filter((x) => oKt(x) === v).length, m = q.filter((x) => oKt(x) === st.oKt), chon = m.filter(tickKt), xong = st.oKt === 'xong';
      capNhat(oo3, [oTile('du', st.oKt, 'Đủ điều kiện', 'co', 'c3', n('du')), oTile('chua', st.oKt, 'Chưa đủ', 'cho', 'c0', n('chua')), oTile('xong', st.oKt, 'Đã kết thúc', 'ok', 'c2', n('xong'))]);
      const hang = PHONG.flatMap((p) => {
        const v = m.filter((x) => x.pid === p.id); if (!v.length) return [];
        return ['<div class="ph">' + (xong ? '' : '<input type="checkbox" data-c="caPhong" data-v="' + p.id + '" aria-label="Chọn cả phòng ' + esc(p.ten) + '"' + (caPhongTick(v.filter((x) => x.g), tickKt) ? ' checked' : '') + kh + '>') + '<span>Phòng ' + esc(p.ten) + ' · ' + v.length + ' người</span></div>',
          ...v.map((x) => '<div class="r k4' + (g && g.cur === hsOf(x) ? ' dang' : '') + '">' + (xong ? '<span></span>' : '<input type="checkbox" data-c="tick" data-v="' + esc(hsOf(x)) + '" aria-label="Chọn ' + esc(tenDep(x.r.TENBENHNHAN)) + '"' + (tickKt(x) ? ' checked' : '') + (g || !x.g ? ' disabled' : '') + '>') + nenDau(x) + ' · ' + esc(TT[x.tt] || x.r.TENTRANGTHAIKB || 'HIS không ghi trạng thái') + '</span></div><div class="cs">' +
            (x.dup ? chip('c3', 'Trùng tên, tự chọn', 'canh', x.dup) : '') + chip(x.g && x.g < 4 ? 'c2' : x.tt === 'xong' ? 'c0' : 'c4', x.ly) + chip('c0', 'Đã ký ' + x.dk + '/10 mục') + (x.lx ? chip('c1', 'Lái xe', 'xe') : x.tienLoi ? chip('c0', 'Chưa đọc được chi phí') : '') + (x.cn || xong || !x.g ? '' : chip('c3', 'Cân nặng 55', '', 'Phiếu KSK không có cân nặng, ô trống sẽ điền 55')) + '</div></div>')];
      });
      veThan(hang.length ? hang : [trongTT('Không có ai ở ô này.')], 'kt' + st.kt + st.oKt, g && g.cur);
      return [K.note && '<div class="k-vang k-nho">' + esc(K.note) + '</div>',
        ...(xong ? [] : st.oKt === 'du' ? [nutH('ktChay', 'co', 'Kết thúc khám ' + chon.length + ' người', 'nau k-to k-rong', chon.length ? '' : 'disabled')]
          : ['<div class="k-g2"><label class="k-nho">Xử trí<select data-c="xt">' + dsXuTri().map((t) => '<option' + (t === K.xt ? ' selected' : '') + '>' + esc(t) + '</option>').join('') + '</select></label>' + nutH('ktChay', 'co', 'Kết thúc ' + chon.length + ' người đã tick', 'nau k-to', 'style="align-self:end"' + (chon.length ? '' : ' disabled')) + '</div>'])];
    }

    // ---------------- Kết thúc khám: chỉ khi bạn bấm mới tổng hợp tất cả các mục
    async function ktCheck() {
      if (locked() || K.ban) return;
      if (st.kt === 'dan' && !K.ap) { baoNhanh('⚠ Dán danh sách rồi bấm Áp dụng danh sách trước.'); return; }
      K.ban = true; K.kq = null; K.note = 'Đang lấy danh sách...'; tick.kt = {}; st.hoi = null; bao(''); writeJ(BAO_KEY, null); render();
      const note = [];
      try {
        let xs = [];
        if (st.kt === 'luoi' || st.kt === 'chon') {
          const p = phong(curRoom()); let th = '';
          xs = await luoiCuaBan(() => { const c = nguoiChon(); th = st.kt === 'luoi' ? luoiThieu() : ''; return st.kt === 'chon' ? (c ? [{ p, r: slim(c) }] : []) : hangLuoi().map((x) => ({ p, r: slim(x.r) })); });
          if (!xs.length) throw new Error(st.kt === 'chon' ? 'chưa chọn người nào trên lưới HIS' : 'lưới HIS đang trống');
          if (th) note.push(th + ', chỉ xét người đang hiện');
        } else if (st.kt === 'dan') { const { out, warn } = await doc2Phong(K.tu, K.den), m = new Map(out.map((x) => [hsOf(x), x])); xs = K.rows.map((x) => Object.assign({}, m.get(hsOf(x)) || x, { dup: x.dup })); note.push(...warn); }
        else {
          const g = nhomChon(); if (!g) throw new Error('nhóm này đã bị xóa');
          const { out, warn } = await doc2Phong(g.tu, g.den), m = new Map(out.map((x) => [hsOf(x), x]));
          note.push(...warn); xs = g.ds.map((x) => m.get(String(x.r.HOSOBENHANID)) || { p: phong(x.pid), r: x.r });
        }
        const lam = xs.map((x) => ({ pid: x.p.id, r: x.r, dup: x.dup || '', tt: ttKham(x.r) }));
        let i = 0, n = 0;
        const tho = async () => { while (i < lam.length) { const x = lam[i++]; Object.assign(x, await xepNhom(x)); n++; K.note = 'Đang tổng hợp ' + n + '/' + lam.length + ' người...'; if (n % 4 === 0) render(); } };
        await Promise.all([tho(), tho(), tho()]);
        K.kq = lam; st.oKt = 'du';
      } catch (e) { bao('Không kiểm tra được: ' + e.message, 'do'); }
      K.note = note.join('. '); K.ban = false; render();
    }
    // Phiếu do Tự Động đang ký thì không tính, lượt bạn bấm sẽ chờ xong người đó rồi chạy
    const vuongPhieu = () => { const v = !jobBusy && (formOpen() || khamMo()); if (v) baoNhanh('⚠ Đang có phiếu HIS mở, hãy đóng trước.'); return v; };
    function ktChay(xs) {
      if (vuongPhieu()) return;
      const ngay = xs.map((x) => parseD(ngayBA(x.r.MABA))).filter(Boolean).sort((a, b) => a - b), inp = oTuNgay();
      gomStart(xs.map((x) => ({ p: phong(x.pid), r: x.r, k: { g: x.g, tt: x.tt, cn: x.cn, ha1: x.ha1, ha2: x.ha2, xt: oKt(x) === 'chua' ? K.xt : '9-Khác' } })),
        { kind: 'ktk', from: ngay.length ? ddmmyyyy(ngay[0]) : (inp && inp.value) || dayAgo(0), to: ngay.length ? ddmmyyyy(ngay[ngay.length - 1]) : dayAgo(0) });
    }
    // Đọc lại trạng thái trên HIS, ai báo đã lưu mà HIS vẫn ghi chưa xong thì chuyển thành lỗi
    async function ktKiemLai(g) {
      try {
        const { out } = await doc2Phong(g.from, g.to), m = new Map(out.map((x) => [hsOf(x), x.r]));
        g.items.forEach((x) => { const r = m.get(String(x.r.HOSOBENHANID)), t = r && ttKham(r); if (x.st === 'ok' && (t === 'cho' || t === 'dang')) { x.st = 'fail'; x.why = 'đã bấm Lưu nhưng HIS vẫn ghi "' + r.TENTRANGTHAIKB + '"'; } else if (r) x.r.TENTRANGTHAIKB = r.TENTRANGTHAIKB; });
      } catch (e) { log('không kiểm lại được trạng thái: ' + e.message); }
    }
    function ktXong(g) {
      const m = new Map(g.items.map((x) => [String(x.r.HOSOBENHANID), x]));
      (K.kq || []).forEach((x) => { const y = m.get(hsOf(x)); if (y && y.st === 'ok') { x.tt = 'xong'; x.r.TENTRANGTHAIKB = y.r.TENTRANGTHAIKB && ttKham(y.r) === 'xong' ? y.r.TENTRANGTHAIKB : 'Kết thúc khám'; } });
    }

    // ---------------- Thao tác
    function doiNguon(v) {
      st.hoi = null; bao(''); writeJ(BAO_KEY, null);
      if (st.tab === 'kt') { st.kt = v; K.kq = null; K.note = ''; render(); return; }
      st.ky = v; st.oKy = 'can'; than.scrollTop = 0;
      if (v.startsWith('n:')) { if (L.nhom.id !== v.slice(2)) { L.nhom.id = v.slice(2); L.nhom.rows = []; } taiNhom(); } else if (v === 'ngay') taiNgay(); else render();
    }
    const batDau = (xs) => { if (!vuongPhieu()) gomStart(xs, { from: khoangNgay().from, to: khoangNgay().to }); };
    const xinKy = (xs) => { const cho = xs.filter((x) => ttKham(x.r) === 'cho'); if (!xs.length || locked()) return; if (cho.length) { st.hoi = { xs, cho }; render(); } else batDau(xs); };
    // Mở phiếu để bạn tự chọn phân loại
    async function moPhieu(x) {
      const ban0 = window.__kskBan(); if (ban0) { baoNhanh('⚠ ' + ban0); return; }
      if (x.p.id !== curRoom()) { baoNhanh('⚠ ' + tenDep(x.r.TENBENHNHAN) + ' ở phòng ' + x.p.ten + ', bạn đổi phòng HIS rồi mở phiếu.'); return; }
      const loc = docLoc(), id = await ensureOnGrid(x.r, khoangNgay().from);
      if (!id) { await traLoc(loc); baoNhanh('⚠ Không thấy ' + tenDep(x.r.TENBENHNHAN) + ' trên lưới HIS.'); return; }
      locSau = loc;
      W.jQuery(GRID).jqGrid('setSelection', id, true);
      await waitFor(() => { const e = document.getElementById('hidHOSOBENHANID'); return !e || String(e.value) === hsOf(x); }, 8000, 60); await hisSanSang(x.r);
      writeJ('kskKy.xem.v1', { t: Date.now(), ly: 'Có mục khác "Bình thường", bạn chọn phân loại rồi ký.' }); api.toggle(false); window.__kskOpenPatient();
    }
    const A = {
      dong() { api.toggle(false); },
      tab(v) { if (locked() || v === st.tab) return; st.tab = v; st.hoi = null; bao(''); writeJ(BAO_KEY, null); than.scrollTop = 0; render(); if (v === 'ky') taiTab(); },
      o(v) { if (st.tab === 'ky') st.oKy = v; else st.oKt = v; st.hoi = null; render(); },
      loc() { st.loc = !st.loc; render(); },
      taiLai() { taiTab(true); },
      apDan, suaDan() { (st.tab === 'ky' ? L.dan : K).mo = true; render(); const t = dk.querySelector('textarea'); if (t) t.focus(); },
      nLuu: luuNhom, nCap: capNhatNhom,
      async nDoi() { const g = nhomChon(), t = g && await hoiLai({ t: 'Đổi tên nhóm', n: 'Tên mới của nhóm', nhap: g.ten, nut: 'Lưu' }); if (!t) return; const a = groups(), z = a.find((x) => x.id === g.id); if (z) { z.ten = t; saveGroups(a); } render(); },
      async nXoa() { const g = nhomChon(); if (!g || !(await hoiLai({ t: 'Xóa nhóm', n: 'Xóa nhóm "' + g.ten + '" (' + g.ds.length + ' người)? Chỉ xóa danh sách lưu trên máy này, không ảnh hưởng HIS.', nut: 'Xóa nhóm', xoa: 1 }))) return; saveGroups(groups().filter((x) => x.id !== g.id)); if (st.ky === 'n:' + g.id) { st.ky = 'ngay'; if (st.tab === 'ky') taiTab(); } if (st.kt === 'n:' + g.id) { st.kt = 'luoi'; K.kq = null; } render(); },
      async ky1(v) { const x = nguonKy().rows.find((y) => hsOf(y) === v), c = x && info(x); if (!x) return; if (c.err || c.tienLoi) { await layInfo(v, x.r.TIEPNHANID, true); render(); return; } if (duocKy(x).length) xinKy([x]); else moPhieu(x); },
      kyNhieu() { xinKy(hangKy().filter(tickKy)); },
      hoiCo() { const h = st.hoi; st.hoi = null; if (h) batDau(h.xs); },
      hoiBo() { const h = st.hoi; st.hoi = null; if (h) batDau(h.xs.filter((x) => !h.cho.includes(x))); },
      hoiKhong() { st.hoi = null; render(); },
      ktra: ktCheck,
      ktChay() { const xs = (K.kq || []).filter((x) => oKt(x) === st.oKt && tickKt(x)); if (xs.length && !locked()) ktChay(xs); },
    };
    const C = {
      src(v) { doiNguon(v); },
      ph(v) { st.ph = v; st.hoi = null; render(); },
      tick(v, el) { tk()[el.dataset.v] = el.checked; st.hoi = null; writeJ(BAO_KEY, null); render(); },
      caPhong(v, el) { const p = el.dataset.v; (st.tab === 'ky' ? hangKy().filter((x) => x.p.id === p && oKy(x) === 'can' && duocKy(x).length) : (K.kq || []).filter((x) => x.pid === p && oKt(x) === st.oKt && x.g)).forEach((x) => { tk()[hsOf(x)] = el.checked && !x.dup; }); st.hoi = null; writeJ(BAO_KEY, null); render(); },
      xt(v) { K.xt = v; },
    };
    box.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; if (A[b.dataset.a]) A[b.dataset.a](b.dataset.v); else lenhChay(b.dataset.a); });
    box.addEventListener('change', (e) => { const t = e.target; if (t.dataset.c && C[t.dataset.c]) { if (locked()) { than.hCu = null; render(); return; } C[t.dataset.c](t.value, t); } else if ((t.dataset.i === 'from' || t.dataset.i === 'to') && !locked() && st.from && st.to) setTimeout(() => taiNgay(), 0); });   // chờ con trỏ sang ô mới rồi mới vẽ lại, để không mất chỗ đang gõ
    box.addEventListener('input', (e) => {
      const t = e.target, d = st.tab === 'ky' ? L.dan : K, k = t.dataset.i;
      if (k === 'q') { st.q = t.value; st.hoi = null; render(); }
      else if (k === 'dan') { d.text = t.value; const p = docDan(d); if (p.ngay.length) { dk.querySelector('#kskTu').value = d.tu; dk.querySelector('#kskDen').value = d.den; } demDan(); }
      else if (k === 'tu' || k === 'den') d[k] = t.value.trim();
      else if (k === 'from' || k === 'to') st[k] = t.value.trim();
      else if (k === 'ten') tenMoi = t.value;
    });
    box.addEventListener('keydown', (e) => { if (e.key !== 'Enter' || !e.target.dataset) return; const k = e.target.dataset.i; if (k === 'tu' || k === 'den') apDan(); else if (k === 'ten') luuNhom(); else if ((k === 'from' || k === 'to') && !locked()) taiNgay(); });

    // ---------------- Giữ bảng khi trang tải lại / chuyển phòng
    const gonRows = (a) => a.map((x) => ({ pid: x.p.id, r: x.r, dup: x.dup || '' })), moRows = (a) => (a || []).map((x) => ({ p: phong(x.pid), r: x.r, dup: x.dup || '' }));
    function snapshot() {
      if (!started) return;
      try {
        const co = new Set([...L.ngay.rows, ...L.nhom.rows, ...L.dan.rows, ...(K.kq || [])].map(hsOf));
        sessionStorage.setItem(SNAP_KEY, JSON.stringify({ day: dayAgo(0), open: api.open, st: Object.assign({}, st, { hoi: null }), tick, sc: than.scrollTop,
          ngay: [gonRows(L.ngay.rows), L.ngay.at], nhom: [gonRows(L.nhom.rows), L.nhom.at, L.nhom.id], dan: Object.assign({}, L.dan, { rows: gonRows(L.dan.rows), ban: false }), K: Object.assign({}, K, { rows: gonRows(K.rows), ban: false }),
          c: [...cache].filter(([k]) => co.has(k)) }));
      } catch (e) { log('không lưu tạm được bảng: ' + e.message); }
    }
    window.addEventListener('pagehide', snapshot);
    function restore() {
      let s = null;
      try { s = JSON.parse(sessionStorage.getItem(SNAP_KEY) || 'null'); } catch (_) { s = null; }
      if (!s || s.day !== dayAgo(0)) return;
      const { x, y } = st; Object.assign(st, s.st, { x, y });
      (s.c || []).forEach(([k, v]) => { if (!cache.has(k)) cache.set(k, v); });
      tick = s.tick || {};
      L.ngay.rows = moRows(s.ngay[0]); L.ngay.at = s.ngay[1]; L.nhom.rows = moRows(s.nhom[0]); L.nhom.at = s.nhom[1]; L.nhom.id = s.nhom[2];
      Object.assign(L.dan, s.dan, { rows: moRows(s.dan.rows), tk: 0 }); Object.assign(K, s.K, { rows: moRows(s.K.rows) });
      if (s.open) { hienBang(true); render(); than.scrollTop = s.sc || 0; }
    }
    const moiNgay = () => { if (day === dayAgo(0) && st.from) return; day = dayAgo(0); if (!st.from || st.ky === 'ngay') { st.from = st.to = day; } };
    const hienBang = (v) => { if (v) { moiNgay(); datCho(); box.style.display = 'flex'; } else box.style.display = 'none'; sgK = null; veChay(); };
    const taiTab = (force) => { if (locked() || st.tab !== 'ky') return; if (st.ky === 'ngay') taiNgay(force); else if (st.ky === 'dan') { if (L.dan.ap) docTT(L.dan, ++L.dan.tk, force); } else { L.nhom.id = st.ky.slice(2); taiNhom(force); } };
    const api = {
      get open() { return box.style.display !== 'none'; },
      toggle(v0) { const v = v0 == null ? !api.open : v0; hienBang(v); if (v) { render(); taiTab(); } },
      // tab: 'ky' | 'kt'. nguon: nguồn danh sách của thẻ Ký
      mo(tab, nguon) {
        if (!locked()) { if (tab !== st.tab) { st.tab = tab; st.hoi = null; bao(''); } if (nguon && nguon !== st.ky) { st.ky = nguon; st.oKy = 'can'; } }
        if (nguon === 'dan' && !L.dan.ap && !L.dan.text) { const l = readJ(LIST_KEY, null); if (l && l.items && new Date(l.t).toDateString() === new Date().toDateString()) { L.dan.text = l.items.map((x) => Array((x.n || 1) + 1).join(x.ten + '\t' + x.nam + '\n')).join(''); L.dan.tu = l.tu || ''; L.dan.den = l.den || ''; } }
        hienBang(true); render(); taiTab();
        if (nguon === 'dan' && L.dan.mo) { const t = dk.querySelector('textarea'); if (t) t.focus(); }
      },
      render, restore, snapshot, ktKiemLai, ktXong, taiTab,
    };
    window.addEventListener('resize', () => { if (api.open) datCho(); });
    return api;
  })();

  // ======================= LƯỢT BẠN BẤM: ký hoặc kết thúc khám theo danh sách, tự chuyển 2 phòng rồi quay về =======================
  const GOM_TTL = 15 * 60 * 1000, CA_LOI = 2;
  const myUid = () => { const u = document.getElementById('user_id'); return (u ? u.value : '') + '|' + ((readJ('kskAuto.cur.v1', null) || {}).hisUser || ''); };
  function gomGet() { const g = readJ(GOM_KEY, null); return g && g.owner === tabId && Date.now() - g.t < GOM_TTL ? g : null; }
  const gomSet = (g) => { g.t = Date.now(); writeJ(GOM_KEY, g); };
  // Lệnh bạn bấm trong lúc chạy, để riêng nên không bị lượt chạy ghi đè mất: { since, tam, dung }
  const lenh = (g) => { const v = readJ(LENH_KEY, null); return v && v.since === g.since ? v : {}; };
  const raLenh = (o) => { const g = gomGet(); if (!g) return; writeJ(LENH_KEY, Object.assign({ since: g.since }, lenh(g), o)); veChay(); };
  const layBao = () => { const b = readJ(BAO_KEY, null); return b && new Date(b.t).toDateString() === new Date().toDateString() ? b : null; };
  let gomBusy = false;
  const banner = document.createElement('div'); banner.id = 'kskKyBanner'; banner.hidden = true; banner.style.display = 'none'; document.body.appendChild(banner);
  const setBanner = (t) => { banner.textContent = t || ''; banner.hidden = !t; banner.style.display = t ? '' : 'none'; };
  const noiTai = (g) => setBanner(curRoom() !== g.home.sub ? 'Đang ở phòng ' + tenP(curRoom()) + ' để ' + (g.kind === 'ktk' ? 'kết thúc khám' : 'ký') + ', xong sẽ tự quay về. Đừng thao tác HIS.' : g.kind === 'ktk' ? 'Đang kết thúc khám. Đừng thao tác HIS.' : '');

  // ---- Dải tiến độ và báo cáo, hiện ở Bảng làm việc nếu đang mở, không thì ở bảng nhỏ. Trả về từng phần tử một
  const nutR = (a, i, t, cls) => '<button type="button" class="k-nut ' + (cls || '') + '" data-a="' + a + '">' + (i ? ic(i) : '') + '<span>' + esc(t) + '</span></button>';
  function khoiChay() {
    const g = gomGet();
    if (g) {
      const l = lenh(g), T = g.items.length, da = (x) => x.st !== 'wait', nX = g.items.filter(da).length, home = g.home.sub, cua = (id) => g.items.filter((x) => x.pid === id);
      const ids = [home, ...PHONG.map((p) => p.id).filter((id) => id !== home)].filter((id) => cua(id).length), sang = ids.some((id) => id !== home);
      const d = ids.map((id) => { const a = cua(id), n = a.filter(da).length; return [tenP(id) + ' ' + n + '/' + a.length, n === a.length ? 2 : curRoom() === id && !g.go ? 1 : 0]; });
      if (sang) d.push(['Về ' + tenP(home), g.ve ? 1 : 0]);
      const it = g.items.find((x) => String(x.r.HOSOBENHANID) === g.cur), phan = it ? chay.phan : 0;
      const dung = g.end || l.dung, nghi = l.tam && !dung, giay = Math.max(1, Math.round((T - nX - phan) * tocDo(g) / 1000));
      const ke = it || (!nghi && !dung && g.items.find((x) => x.st === 'wait' && x.pid === curRoom()));
      const dau = g.go ? (g.ve ? 'Đang tự quay về phòng ' : 'Đang tự chuyển sang phòng ') + tenP(g.go.sub) : ke ? (nX + 1) + '/' + T + ' · ' + tenDep(ke.r.TENBENHNHAN) : 'Đã làm ' + nX + '/' + T + ' người';
      const phu = dung ? 'xong người này thì dừng' : nghi ? (it ? 'xong người này sẽ tạm dừng' : 'đang tạm dừng') : giay < 90 ? 'còn khoảng ' + giay + ' giây' : 'còn khoảng ' + Math.round(giay / 60) + ' phút';
      return [d.length > 1 && '<div class="k-hang" style="gap:5px">' + d.map(([t, k], i) => (i ? ic('sang') : '') + '<span class="k-chip c' + k + '">' + (k === 2 ? ic('ok') : '') + esc(t) + '</span>').join('') + '</div>',
        '<div class="k-hang"><b style="flex:1">' + esc(dau) + '</b><span class="k-mu">' + phu + '</span></div>', '<div class="k-thanh"><i style="width:' + Math.round(100 * (nX + phan) / T) + '%"></i></div>',
        '<div class="k-mu">' + (it && chay.txt ? esc(chay.txt) : g.go ? 'Đừng thao tác HIS' : '&nbsp;') + '</div>',
        dung ? g.kind !== 'ktk' && nutR('het', 'dung', 'Dừng ngay', 'xoa') : '<div class="k-g2">' + (nghi ? nutR('tiep', 'tiep', 'Chạy tiếp') : nutR('tam', 'tam', 'Tạm dừng')) + nutR('het', 'dung', 'Dừng hẳn', 'xoa') + '</div>'].filter(Boolean);
    }
    const b = layBao(); if (!b) return [];
    const ten = (x) => esc(tenDep(x.ten)), tong = b.ok.reduce((n, [, v]) => n + v, 0), co = b.ok.filter(([, v]) => v);
    const ct = b.loi.map((x) => '<div class="k-do">' + ten(x) + ': ' + esc(x.why) + '</div>').join('') + b.cho.map((x) => '<div class="k-vang">' + ten(x) + ': ' + esc(x.cho) + ' chưa có phân loại, bạn chọn tay</div>').join('') +
      (b.bo.length ? '<div class="k-mu">Bỏ qua lái xe 339.200đ: ' + b.bo.map(ten).join(', ') + '</div>' : '') + (b.cn.length ? '<div class="k-vang">Điền cân nặng 55 (' + b.cn.length + '): ' + b.cn.map(ten).join(', ') + '</div>' : '');
    return ['<div><b>' + (b.end ? 'Đã dừng (' + esc(b.end) + '). ' : '') + (b.kind === 'ktk' ? 'Đã kết thúc khám ' : 'Đã ký ') + tong + ' người' + (b.sang && co.length ? ': ' + co.map(([id, v]) => esc(tenP(id)) + ' ' + v).join(', ') : '') + '.</b>' + (b.warn ? ' <b class="k-do">' + esc(b.warn) + '</b>' : b.sang ? ' Đã về phòng ' + esc(tenP(b.home)) + '.' : '') + (b.loi.length ? ' <b class="k-do">Lỗi ' + b.loi.length + ' người.</b>' : '') + (b.con ? ' Chưa làm ' + b.con + ' người.' : '') + '</div>',
      ct && '<div style="max-height:150px;overflow:auto">' + ct + '</div>',
      '<div class="k-g2">' + (b.loi.length ? nutR('lai', 'lai', 'Chạy lại ' + b.loi.length + ' người lỗi', b.kind === 'ktk' ? 'nau' : 'tim') : '') + nutR('anBao', 'x', 'Đóng báo cáo') + '</div>'].filter(Boolean);
  }
  function veChay() {
    if (ds.open) ds.render();
    const o = slot('kskKyRun'); if (!o) return;
    const h = started && !ds.open ? khoiChay() : [], f = document.activeElement, a = f && o.contains(f) ? f.dataset.a : '';
    capNhat(o, h); o.className = h.length ? 'k-khung' : '';
    if (a && !document.contains(f)) { const b = o.querySelector('[data-a="' + a + '"]') || o.querySelector('button'); if (b) b.focus({ preventScroll: true }); }
  }
  // Các nút trên dải tiến độ và báo cáo
  function lenhChay(a) {
    if (a === 'tam') raLenh({ tam: true }); else if (a === 'tiep') raLenh({ tam: false });
    else if (a === 'het') { const g = gomGet(); if (!g) return; if (g.end || lenh(g).dung) { GM_setValue(STOP_KEY, Date.now()); { const a = aGet(); if (a.on && a.owner === tabId) { a.since = Date.now() + 1; aSet(a); } }   // chỉ dừng danh sách, Tự Động vẫn bật
      baoNhanh('Đang dừng ngay, bỏ dở người đang làm.'); } else { raLenh({ dung: true, tam: false }); baoNhanh('Làm xong người này thì dừng.'); } }
    else if (a === 'lai') { const b = layBao(); if (b) gomStart(b.loi.map((x) => ({ p: PHONG.find((p) => p.id === x.pid) || PHONG[0], r: x.r, k: x.k })), { kind: b.kind, from: b.from, to: b.to }); }
    else if (a === 'anBao') { writeJ(BAO_KEY, null); veChay(); }
  }
  // Thời gian trung bình mỗi người: đo ngay trong lượt này, chưa có thì lấy của lượt trước
  const tocDo = (g) => (g.so ? g.dong / g.so : (readJ(TB_KEY, {}) || {})[g.kind] || (g.kind === 'ktk' ? 14000 : 7000));

  function gomStart(xs, o = {}) {
    if (!xs.length) return;
    if (gomGet()) { baoNhanh('⚠ Đang chạy một danh sách khác, chờ xong đã.'); return; }
    if (o.kind !== 'ktk' && !cuaToi().length) { baoNhanh('⚠ Không xác định được mục của bạn. Đăng nhập bằng nút 🔑 ở trang đăng nhập, hoặc đặt bác sĩ từng mục trong Cài đặt.', 12000); return; }
    const here = curRoom(), kind = o.kind || 'ky';
    const items = xs.map((x) => ({ pid: x.p.id, r: x.r, k: x.k, st: 'wait', why: '' })).sort((a, b) => (a.pid === here ? 0 : 1) - (b.pid === here ? 0 : 1));
    writeJ(BAO_KEY, null); GM_setValue(LENH_KEY, ''); chay.txt = ''; chay.phan = 0;
    gomSet({ owner: tabId, uid: myUid(), since: Date.now(), kind, from: o.from || '', to: o.to || o.from || '', home: { sub: here, dept: curDept() }, loc: docLoc(), the: theHIS(), items, cur: '', end: '', go: null, ve: false, so: 0, dong: 0, loi: 0, ca: 0 });
    sysLog((kind === 'ktk' ? 'Bắt đầu kết thúc khám ' : 'Bắt đầu ký ') + items.length + ' người (' + PHONG.map((p) => [p.ten, items.filter((i) => i.pid === p.id).length]).filter(([, n]) => n).map(([t, n]) => t + ' ' + n).join(', ') + ')');
    veChay(); gomRun();
  }
  function gomGo(g, sub, n) {
    const map = readJ(ROOMDEPT_KEY, {}) || {};
    const dept = (sub === g.home.sub && g.home.dept) || map[sub] || curDept();
    g.go = { sub, n }; gomSet(g);
    writeJ(XP_KEY, { t: Date.now(), phase: 'go', to: { sub, dept } });
    writeJ('kskAuto.flow.v1', { stage: 'room', t: Date.now() });
    setBanner((g.ve ? 'Đang tự quay về phòng ' : 'Đang tự chuyển sang phòng ') + tenP(sub) + '. Đừng thao tác HIS.');
    veChay(); ds.snapshot();
    setTimeout(() => { location.href = URL_SELDEPT; }, 300);
  }
  async function gomFinish(g, warn) {
    GM_setValue(XP_KEY, ''); setBanner('');
    if (!warn) { try { if (g.kind === 'ktk') { await bamThe(g.the || '#tabDSTatCa'); await ds.ktKiemLai(g); } else await traThe(g.the); await traLoc(g.loc); } catch (e) { log('trả lại bộ lọc lưới: ' + e.message); } }
    GM_setValue(GOM_KEY, ''); GM_setValue(LENH_KEY, '');
    const loc = (s) => g.items.filter((x) => x.st === s), ok = loc('ok'), loi = loc('fail'), con = loc('wait').length, ten = (x) => x.r.TENBENHNHAN + ' ' + yearOf(x.r.NAMSINH);
    writeJ(BAO_KEY, { t: Date.now(), kind: g.kind, end: g.end, warn: warn || '', home: g.home.sub, sang: g.items.some((x) => x.pid !== g.home.sub), from: g.from, to: g.to, ok: PHONG.map((p) => [p.id, ok.filter((x) => x.pid === p.id).length]),
      loi: loi.map((x) => ({ pid: x.pid, r: x.r, k: x.k, ten: ten(x), why: x.why })), cho: g.items.filter((x) => x.cho).map((x) => ({ ten: ten(x), cho: x.cho })), bo: loc('bo').map((x) => ({ ten: ten(x) })), cn: ok.filter((x) => x.cn55).map((x) => ({ ten: ten(x) })), con });
    if (g.so) writeJ(TB_KEY, Object.assign(readJ(TB_KEY, {}) || {}, { [g.kind]: Math.round(g.dong / g.so) }));
    if (g.kind === 'ktk') ds.ktXong(g);
    const t = (g.end ? 'Đã dừng (' + g.end + '): ' : 'Xong: ') + (g.kind === 'ktk' ? 'kết thúc khám ' : 'ký ') + ok.length + ' người' + (loi.length ? ', lỗi ' + loi.length : '') + (con ? ', chưa làm ' + con : '') + (warn ? '. ' + warn : '');
    sysLog(t, loi.length || warn ? 'do' : g.end ? 'vang' : 'xanh'); baoNhanh((loi.length || warn ? '⚠ ' : g.end ? '' : '✅ ') + t, 15000);
    scan(false); veChay();
  }
  async function gomRun() {
    if (gomBusy) return;
    gomBusy = true;
    try {
      let g = gomGet();
      if (!g) return;
      if (g.uid !== myUid()) { GM_setValue(GOM_KEY, ''); GM_setValue(XP_KEY, ''); sysLog('Hủy lượt chạy dở: tài khoản đăng nhập đã đổi', 'do'); baoNhanh('⚠ Đã hủy lượt chạy dở vì tài khoản đăng nhập đã đổi.', 12000); veChay(); return; }
      const mark = (hs, st, why, them) => { const it = g.items.find((x) => String(x.r.HOSOBENHANID) === String(hs)); if (it) Object.assign(it, { st, why: why || '' }, them || {}); };
      if (g.go) {
        const to = g.go.sub;
        if (curRoom() === to) { g.go = null; if (!g.ve) sysLog('Đã sang phòng ' + tenP(to)); }
        else if (g.go.n < 2) { gomGo(g, to, g.go.n + 1); return; }
        else if (to === g.home.sub) { await gomFinish(g, 'Chưa quay về được phòng ' + tenP(to) + ', hãy Thiết lập phòng bằng tay.'); return; }
        else { g.go = null; g.items.filter((x) => x.st === 'wait' && x.pid === to).forEach((x) => mark(x.r.HOSOBENHANID, 'fail', 'không chuyển được sang phòng ' + tenP(to))); }
      }
      if (g.cur) {
        const it = g.items.find((x) => String(x.r.HOSOBENHANID) === g.cur);
        if (it && it.st === 'wait') { mark(g.cur, 'fail', 'trang bị tải lại giữa chừng'); addLog(it.r, 'Lỗi: ' + it.why, 'do'); }
        g.cur = '';
      }
      gomSet(g); noiTai(g); veChay();
      await waitFor(() => !jobBusy, JOB_TIMEOUT, 150);   // tự động đang ký dở một người thì chờ xong người đó
      await waitFor(() => gridIds().length > 0, 10000, 120);
      await yen(250, 1200);
      const checkEnd = () => {
        if (!g.end) { if (Number(GM_getValue(STOP_KEY, 0)) > g.since) g.end = 'bạn bấm Dừng ngay'; else if (lenh(g).dung) g.end = 'bạn bấm Dừng'; }
        return !!g.end;
      };
      // Lượt này còn trong bộ nhớ không (không xét giờ, vì máy có thể vừa ngủ dậy)
      const conLuot = () => { const v = readJ(GOM_KEY, null); return v && v.owner === tabId && v.since === g.since ? v : null; };
      for (;;) {
        const g0 = conLuot(); if (!g0) return;
        g = g0;
        while (!checkEnd() && lenh(g).tam) { if (Date.now() - g.t > 30000) gomSet(g); veChay(); await sleep(300); }
        if (g.end || checkEnd()) break;
        const it = g.items.find((x) => x.st === 'wait' && x.pid === curRoom());
        if (!it) {
          const o = g.items.find((x) => x.st === 'wait');
          if (o) { gomGo(g, o.pid, 1); return; }
          break;
        }
        const hs = String(it.r.HOSOBENHANID), t1 = Date.now();
        chay.hs = hs; chay.txt = ''; chay.phan = 0; g.cur = hs; gomSet(g); veChay();
        while (g.kind !== 'ktk' && (formOpen() || khamMo()) && !checkEnd()) { if (Date.now() - g.t > 30000) gomSet(g); buocChay('Bạn đang mở phiếu HIS, đóng phiếu thì chạy tiếp', 0); await sleep(400); }
        if (g.end) { g.cur = ''; break; }
        let st = '', why = '', them = null, closed = true;
        if (g.kind === 'ktk') {
          const kq = await runKtk(Object.assign({ r: it.r }, it.k), g.from);
          st = kq.ok ? 'ok' : 'fail'; why = kq.why; them = { cn55: kq.cn55 }; closed = kq.closed;
        } else {
          // Đọc lại HIS ngay trước khi ký: đã ký rồi, lái xe, hoặc chưa biết chi phí thì không mở phiếu
          let c = await layInfo(hs, it.r.TIEPNHANID, true);
          if (c.err || c.tienLoi) { await sleep(1200); c = await layInfo(hs, it.r.TIEPNHANID, true); }
          const mine = cuaToi(), con = conThieu(c, mine);
          if (c.err) { st = 'fail'; why = 'không đọc được trạng thái ký trên HIS'; }
          else if (laXe(c)) { st = 'bo'; why = 'lái xe 339.200đ'; }
          else if (!con.length) { st = 'ok'; why = 'đã ký từ trước'; }
          else if (c.tienLoi) { st = 'fail'; why = 'HIS chưa trả về chi phí'; }
          else if (!kyDuoc(c, hs, mine).length) { st = 'cho'; them = { cho: con.map(mn).join(', ') }; }
          else {
            const res = await runJob(it.r, { from: g.from });
            st = res.ok ? (res.ky.length || !res.cho.length ? 'ok' : 'cho') : res.stop ? 'wait' : 'fail';   // 'cho': chưa ký được mục nào, chờ bạn chọn phân loại
            why = res.why; closed = res.closed;
            if (res.cho.length) them = { cho: res.cho.map((x) => mn(x.lck) + ' "' + x.nd + '"').join(', ') };
            const g1 = conLuot(); if (g1) { g1.ca = res.caFail ? (g1.ca || 0) + 1 : 0; gomSet(g1); }
            if (res.mat) addLog(it.r, 'Lỗi: ' + why, 'do');
          }
          if (st === 'fail' && (c.err || c.tienLoi)) addLog(it.r, 'Lỗi: ' + why, 'do');
        }
        const g2 = conLuot(); if (!g2) return;
        g = g2; g.cur = ''; mark(hs, st, why, them);
        g.so++; g.dong += Date.now() - t1; g.loi = st === 'fail' ? (g.loi || 0) + 1 : 0;
        if (!g.end && g.loi >= KTK_LOI) g.end = KTK_LOI + ' người liên tiếp bị lỗi';
        if (!g.end && (g.ca || 0) >= CA_LOI) g.end = 'CA không phản hồi ' + CA_LOI + ' người liền';
        checkEnd(); gomSet(g); veChay();
        if (!closed) { baoNhanh('⚠ Không tự đóng được phiếu, tải lại trang rồi làm tiếp.'); ds.snapshot(); await sleep(800); location.reload(); return; }
        await yen(120, g.kind === 'ktk' ? 500 : 800);
      }
      gomSet(g);
      if (curRoom() !== g.home.sub) { g.ve = true; gomGo(g, g.home.sub, 1); return; }
      await gomFinish(g, '');
    } catch (e) {
      const g = gomGet();
      if (g) { g.end = 'lỗi script: ' + e.message; if (curRoom() !== g.home.sub) { g.ve = true; gomGo(g, g.home.sub, 1); } else await gomFinish(g, ''); }
    } finally { gomBusy = false; }
  }

  // ======================= KÝ KHÁM SỨC KHỎE TỰ ĐỘNG: chỉ ở phòng SK+DV, mọi người Chờ khám, Đang khám, Kết thúc của ngày đang để trên lưới HIS =======================
  const tabId = (() => { try { let t = sessionStorage.getItem('kskKy.tab.v1'); if (!t) { t = Math.random().toString(36).slice(2); sessionStorage.setItem('kskKy.tab.v1', t); } return t; } catch (_) { return 'x'; } })();
  const aGet = () => { const s = Object.assign({ on: false, phase: 'wait', nextAt: 0, round: [], fail: { d: '', m: {} }, cur: null, i: 0, tong: 0 }, readJ(AUTO_KEY, {}) || {}); if (!Array.isArray(s.round)) s.round = []; if (!s.fail || !s.fail.m) s.fail = { d: '', m: {} }; return s; };
  const aSet = (s) => writeJ(AUTO_KEY, s);
  const failCount = (s, hs) => { if (s.fail.d !== today()) s.fail = { d: today(), m: {} }; return s.fail.m[String(hs)] || 0; };
  const failInc = (s, hs) => { s.fail.m[hs] = failCount(s, hs) + 1; };   // vòng sau vẫn ký lại, ai lỗi nhiều thì xếp sau
  const mmss = (ms) => { const t = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
  let choAuto = '', ketAuto = '', hoiAuto = '', sgAuto = null;
  // Lý do phải đứng yên: bạn đang thao tác, có phiếu hay hộp thoại HIS, hoặc đang chạy danh sách bạn bấm
  function unsafeWhy() {
    if (jobBusy || gomGet()) return 'đang chạy việc khác';
    if (formOpen() || khamMo() || popupMo()) { lastAct = Date.now(); return 'đang có phiếu HIS mở'; }
    if (alertOpen()) return 'đang có hộp thông báo của HIS';
    if (document.querySelector('.kskHop')) return 'đang mở cài đặt hoặc nhật ký';
    const nghi = Date.now() - lastAct;
    return nghi < IDLE ? 'bạn vừa thao tác (' + Math.ceil((IDLE - nghi) / 1000) + ' giây)' : '';
  }
  const ttAuto = () => {
    const s = aGet(), day = s.on && s.owner === tabId, khac = s.on && !day && Date.now() - (s.hb || 0) < 30000;
    return { s, day, khac, bat: day || khac, ky: day && autoRunning && s.cur, nghi: day && !!gomGet(), con: Math.max(0, (s.nextAt || 0) - Date.now()) };
  };
  function chuAuto() {
    const a = ttAuto();
    return 'Tự Động: ' + (!a.bat ? 'tắt' : a.khac ? 'ở tab khác' : a.nghi ? 'tạm nghỉ' : a.ky ? 'đang ký ' + a.s.i + '/' + a.s.tong : a.s.phase === 'run' || !a.con ? (choAuto ? 'tạm chờ' : 'đang quét') : mmss(a.con));
  }
  function veAuto() {
    const o = slot('kskKyAuto'); if (!o) return;
    if (!started || !isAutoRoom()) { if (sgAuto !== '') { sgAuto = ''; hoiAuto = ''; o.innerHTML = ''; } return; }
    const a = ttAuto(), s = a.s, run = a.day && (s.phase === 'run' || !a.con);
    const ts = !a.bat ? 'TẮT' : a.ky ? s.i + '/' + s.tong : a.khac || a.nghi || run ? '' : mmss(a.con);
    const d2 = a.khac ? 'Đang chạy ở tab khác' : a.nghi ? 'Tạm nghỉ, đang chạy việc khác' : a.ky ? 'Đang ký: ' + tenDep(s.cur.ten) : run ? choAuto || 'Đang quét lưới HIS' : ketAuto || 'Đang bật';
    const pc = a.khac || a.nghi ? 0 : a.ky ? Math.round(100 * (s.i - 1 + chay.phan) / Math.max(1, s.tong)) : run ? 100 : Math.round(100 * (AUTO_CHUKY - a.con) / AUTO_CHUKY);
    const sg = [a.bat, !!a.ky, hoiAuto].join('|');
    if (sg !== sgAuto) {
      sgAuto = sg;
      const f = document.activeElement, giu = f && o.contains(f) ? f.dataset.a : '';
      o.innerHTML = '<button type="button" id="kskTD" class="' + (a.bat ? 'bat' : '') + '" data-a="auto" aria-pressed="' + a.bat + '"><span class="d1">' + ic(a.ky ? 'ky' : 'nguon') + '<span>Ký Khám Sức Khỏe Tự Động</span><span class="ts"></span></span>' + (a.bat ? '<span class="d2"></span><span class="d3"><i></i></span>' : '') + '</button>' +
        (hoiAuto ? '<div class="k-khung" style="margin-top:8px"><div>' + esc(hoiAuto) + '</div><div class="k-g2">' + (a.khac ? nutR('autoBat', '', 'Chuyển sang tab này', 'xanh') : nutR('autoBat', '', 'Bật', 'xanh')) + nutR('autoKhong', '', 'Không') + '</div></div>' : '');
      if (giu) { const b = o.querySelector('[data-a="' + giu + '"]') || o.querySelector('#kskTD'); if (b) b.focus({ preventScroll: true }); }
    }
    const q = (c) => o.querySelector(c), dat = (e, t) => { if (e && e.textContent !== t) e.textContent = t; };
    dat(q('.ts'), ts); dat(q('.d2'), d2); const t = q('.d3 i'); if (t) t.style.width = Math.min(100, Math.max(0, pc)) + '%';
    const v = document.querySelector('#kskKyDs .vien'); dat(v, chuAuto());
  }
  function tatAuto(t, m) {
    const s = aGet(); if (!s.on) return;
    s.on = false; aSet(s); choAuto = ''; ketAuto = ''; sysLog(t, m); baoNhanh((m === 'do' ? '⚠ ' : '') + t + (jobBusy && s.cur ? ', đang ký nốt ' + tenDep(s.cur.ten) : '') + '.'); veAuto();
  }
  function autoBam() {
    const a = ttAuto();
    if (a.day) return tatAuto('Đã tắt Ký Khám Sức Khỏe Tự Động');
    if (hoiAuto) { hoiAuto = ''; return veAuto(); }
    const mine = mySections(); mineNho = null;
    if (!MUC.some(([k]) => mine.includes(k))) { baoNhanh('⚠ Không xác định được mục của bạn. Đăng nhập bằng nút 🔑 ở trang đăng nhập, hoặc đặt bác sĩ từng mục trong Cài đặt.', 12000); return; }
    hoiAuto = a.khac ? 'Đang chạy ở tab khác. Chuyển sang chạy ở tab này?' : 'Bật ở phòng SK+DV? Ký mọi người Chờ khám, Đang khám, Kết thúc của ngày đang để trên HIS, kể cả người chưa khám, trừ 339.200đ.';
    veAuto();
  }
  function autoBat() {
    hoiAuto = '';
    if (!started || !isAutoRoom()) { veAuto(); return; }
    const s = aGet(), cur = readJ('kskAuto.cur.v1', null);
    Object.assign(s, { on: true, owner: tabId, hb: Date.now(), since: Date.now(), phase: 'run', giuLuoi: true, xem: (s.owner === tabId && s.ngay === today() && s.xem) || null, ngay: today(), round: [], cur: null, i: 0, tong: 0, nextAt: 0, reloginAt: 0, loiDoc: 0, tienLog: {}, prof: cur ? cur.hisUser : '', room: PHONG_AUTO, dept: curDept() });
    delete s.luoi; delete s.list;   // của bản cũ, nay bỏ
    aSet(s); lastAct = 0; choAuto = ''; ketAuto = '';
    sysLog('Đã bật Ký Khám Sức Khỏe Tự Động, mục: ' + MUC.filter(([k]) => cuaToi().includes(k)).map(([k]) => mn(k)).join(', '));
    tick();
  }
  // Mã phiên HIS còn dùng được bao lâu (ms), không đọc được thì null
  const hanPhien = () => { try { const p = JSON.parse(atob(maPhien().split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); return p.exp ? p.exp * 1000 - Date.now() : null; } catch (_) { return null; } };
  // Mở thử trang Khám bệnh ở nền: HIS trả về trang đăng nhập nghĩa là đã hết phiên
  async function matPhien() {
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), 20000);
    try { const r = await fetch(location.href, { cache: 'no-store', credentials: 'same-origin', signal: ac.signal }); return r.status === 401 || r.status === 403 || /\/login\//i.test(r.url) || /id=["']login-password["']/.test(await r.text()); } catch (_) { return false; } finally { clearTimeout(t); }
  }
  // Tải lại trang: trong lúc chờ HIS trả trang mới thì không bắt đầu việc gì nữa
  let dangTai = false;
  const taiLai = () => { dangTai = true; setTimeout(() => { dangTai = false; }, 60000); ds.snapshot(); location.reload(); };
  let lucDu = 0;   // lần cuối script mở lưới đủ người
  // Mở lưới đủ người, nhớ lưới bạn đang để vào s.xem. Trong lúc đó bạn tự đổi thẻ, ngày hoặc bộ lọc thì nhớ lại theo bạn
  async function moDu(moi) {
    await waitFor(() => !jobBusy, 60000, 50);
    const s = aGet(), cu = s.xem;
    if (!cu || (lastAct > lucDu && !luoiDaDu())) { s.xem = chupLuoi(); if (cu && du && s.xem.dong === du.dong) s.xem.dong = cu.dong; } else cu.chon = chonCuaBan(cu.chon);
    chonSau = ''; aSet(s); jobBusy = true;
    try { await luoiDu(s.xem, moi); } finally { jobBusy = false; lucDu = Date.now(); }
  }
  // Xong vòng hoặc đã tắt thì trả lưới về như lúc bạn để. Bạn đang thao tác thì chờ, bạn đã tự đổi thẻ hoặc bộ lọc thì để theo bạn
  async function traLai() {
    const s = aGet(), x = s.xem;
    if (!x || s.owner !== tabId || autoRunning || jobBusy || gomGet() || (s.on && s.phase === 'run')) return;
    const doi = lastAct > lucDu && !luoiDaDu(), o = isAutoRoom();
    if (o && !doi && unsafeWhy()) return;
    s.xem = null; aSet(s);
    if (!o) return;
    if (doi) { if (x.dong > 0 && du && ptLuoi('rowNum') === du.dong) datLuoi({ rowNum: x.dong }); return; }
    jobBusy = true;
    try { await traLuoi(x, chonCuaBan(x.chon)); } catch (e) { log('trả lưới về như cũ: ' + e.message); } finally { jobBusy = false; }
  }
  // Đọc lưới đúng như bạn để (thẻ, bộ lọc, người đang chọn), kể cả khi Tự Động đang tạm mở thẻ Tất cả
  async function luoiCuaBan(doc) {
    const x = () => { const s = aGet(); return !gomGet() && s.owner === tabId && !(lastAct > lucDu && !luoiDaDu()) && s.xem; };
    if (x()) await waitFor(() => !jobBusy, JOB_TIMEOUT, 50);
    const v = x(); if (!v || jobBusy) return doc();
    jobBusy = true;
    try { await traLuoi(v, chonCuaBan(v.chon)); return doc(); } finally { jobBusy = false; }
  }
  async function runRound() {
    if (autoRunning) return;
    autoRunning = true;
    const cua = () => { const s = aGet(); return s.on && s.owner === tabId && s.phase === 'run' ? s : null; };
    // Tải lại trang: nhớ lưới bạn đang để, nhất là ngày. Sang ngày mới thì theo mặc định của HIS
    const taiTrang = (vi, moi) => { const z = aGet(); Object.assign(z, { giuLuoi: true, taiLuc: Date.now(), ngay: today(), xem: moi ? null : z.xem || chupLuoi() }); aSet(z); sysLog('Tự Động: ' + vi + ', tải lại trang', 'vang'); taiLai(); };
    // Chờ đến lúc an toàn mới làm tiếp. false: đã tắt hoặc đã rời phòng. Hộp thông báo của HIS để lâu không ai đóng thì xem có phải do hết phiên đăng nhập không
    let lucXem = Date.now();
    const anToan = async () => {
      for (;;) {
        if (dangTai || !cua() || !isAutoRoom()) return false;
        const w = unsafeWhy(); choAuto = w ? 'Tạm chờ: ' + w : ''; veAuto();
        if (!w) return true;
        if (alertOpen() && Date.now() - Math.max(lucXem, lastAct) > IDLE) { lucXem = Date.now() + AUTO_CHUKY - IDLE; if (await matPhien()) { taiTrang('HIS đã hết phiên đăng nhập'); return false; } }
        await sleep(1000);
      }
    };
    const nghi = () => { const s = aGet(); if (s.on && s.owner === tabId) { Object.assign(s, { phase: 'wait', nextAt: Date.now() + AUTO_CHUKY, giuLuoi: false, ngay: today(), round: [], cur: null }); aSet(s); } };
    try {
      let s = aGet();
      if (s.cur) { failInc(s, s.cur.hs); addLog({ TENBENHNHAN: s.cur.ten, MABENHNHAN: s.cur.ma }, 'Lỗi: trang bị tải lại giữa chừng', 'do'); s.cur = null; aSet(s); }
      if (!(await anToan())) return;
      s = aGet();
      if (s.ngay && s.ngay !== today()) return taiTrang('sang ngày mới', true);
      await waitFor(() => gridIds().length > 0, 3000, 120); await yen(150, 1500);
      if (!s.giuLuoi) {
        const han = hanPhien();
        if (!nutTim()) return taiTrang('không thấy nút Tìm kiếm của HIS');
        if (han != null && han < 2 * AUTO_CHUKY) return taiTrang('mã phiên HIS sắp hết hạn');
      }
      await moDu(true);
      await waitFor(() => gridIds().length > 0, 6000, 150);
      const thieu = luoiThieu(), xs = hangLuoi().map((x) => ({ r: x.r, hs: String(x.r.HOSOBENHANID), moi: true }));
      xs.forEach((x) => { const c = cache.get(x.hs); x.moi = !(c && c.st && !conThieu(c, cuaToi()).length && Date.now() - c.at < 30 * 60000); });   // người đã ký đủ không cần đọc lại mỗi vòng
      luotQuet++;
      await docNhieu(xs, () => !!cua()); toLuoi();
      if (!cua()) return;
      // Vòng nào cũng phải có ít nhất một lần HIS trả lời đúng. Không có thì xem HIS có còn đăng nhập không, mất thì tải lại trang để tự đăng nhập lại
      let song = xs.some((x) => x.moi && !(cache.get(x.hs) || {}).err);
      if (!song && xs.length) song = !(await layInfo(xs[0].hs, xs[0].r.TIEPNHANID, true)).err;
      if (!song && !s.giuLuoi && await matPhien()) return taiTrang('HIS đã hết phiên đăng nhập');
      const mine = cuaToi();
      if (!mine.length) return tatAuto('Ký Khám Sức Khỏe Tự Động đã tắt vì không xác định được mục của bạn, hãy đăng nhập bằng nút 🔑', 'do');
      if (xs.length && !song) {
        s = aGet(); s.loiDoc = (s.loiDoc || 0) + 1; aSet(s); ketAuto = 'HIS không trả lời lúc ' + gioPhut(Date.now());
        if (s.loiDoc === 2) { sysLog('Tự Động: HIS không trả lời 2 vòng liền, có thể đã hết phiên đăng nhập, tải lại trang', 'do'); nghi(); return taiLai(); }
        return nghi();
      }
      s = aGet(); s.loiDoc = 0;
      const thieuTien = xs.filter((x) => { const c = cache.get(x.hs); return c && c.tienLoi && conThieu(c, mine).length; });
      const viec = xs.filter((x) => kyDuoc(cache.get(x.hs), x.hs, mine).length && !s.round.includes(x.hs)).sort((x, y) => failCount(s, x.hs) - failCount(s, y.hs));   // ai từng lỗi thì ký lại ở cuối vòng
      const moiBao = thieuTien.filter((x) => !(s.tienLog || {})[x.hs]); if (moiBao.length) s.tienLog = Object.assign({}, s.tienLog, ...moiBao.map((x) => ({ [x.hs]: 1 })));
      s.tong = viec.length; s.i = 0; aSet(s);
      moiBao.forEach((x) => addLog(x.r, 'HIS chưa trả về chi phí, để vòng sau', 'vang'));
      let ky = 0, loi = 0, lien = 0, ca = 0;   // lien, ca: số người bị lỗi liền nhau, lỗi CA liền nhau
      for (const x of viec) {
        let c = null;
        do {
          if (!(await anToan())) return;
          { const han = hanPhien(); if (han != null && han < 60000 && Date.now() - (aGet().taiLuc || 0) > AUTO_CHUKY) return taiTrang('mã phiên HIS sắp hết hạn'); }   // vòng dài: tải lại trang rồi làm nốt
          await waitFor(() => !luoiTai(), 5000, 60);
          if (!luoiDaDu()) await moDu();   // bạn vừa đổi thẻ, ngày hoặc bộ lọc
          c = findGridId(x.r.KHAMBENHID) ? await layInfo(x.hs, x.r.TIEPNHANID, true) : null;
        } while (unsafeWhy());   // đọc xong mà bạn vừa thao tác thì chờ tiếp
        s = aGet(); s.i++; aSet(s);
        if (!cua()) return;
        if (!c || !kyDuoc(c, x.hs, cuaToi()).length) continue;   // không còn trên lưới hiện tại, hoặc vừa được ký
        if (s.xem) s.xem.chon = chonCuaBan(s.xem.chon);   // bạn vừa chọn người khác thì xong vòng trả lại đúng người đó
        s.cur = { hs: x.hs, ten: x.r.TENBENHNHAN, ma: x.r.MABENHNHAN, t: Date.now() }; s.round.push(x.hs); aSet(s); veAuto();
        const res = await runJob(x.r, { auto: true });
        s = aGet(); s.cur = null;
        if (res.ok) { if (res.ky.length) ky++; lien = ca = 0; }
        else if (res.nhuong) { s.round.pop(); s.i--; viec.push(x); }
        else if (!res.mat && !res.stop) { loi++; lien++; ca = res.caFail ? ca + 1 : 0; failInc(s, x.hs); }
        aSet(s);
        if (!s.on) return;
        if (!res.closed) { s.giuLuoi = true; aSet(s); baoNhanh('⚠ Không tự đóng được phiếu, tải lại trang rồi làm tiếp.'); dangTai = true; await sleep(800); return taiLai(); }
        if (ca >= CA_LOI || lien >= KTK_LOI) { sysLog('Tự Động: ' + (ca >= CA_LOI ? 'CA không phản hồi ' + ca + ' người liền' : lien + ' người liên tiếp bị lỗi') + ', nghỉ đến vòng sau', 'do'); break; }
        await yen(150, 800);
      }
      if (ky) sysLog('Tự Động: xong, ký ' + ky + ' người' + (loi ? ', lỗi ' + loi : ''), loi ? 'do' : 'xanh');
      ketAuto = 'Quét lúc ' + gioPhut(Date.now()) + ': ' + (ky || loi ? 'ký ' + ky + ' người' + (loi ? ', lỗi ' + loi : '') : 'không có ai cần ký') + (thieu ? '. ' + thieu : '');
      nghi();
    } catch (e) {
      log(e); sysLog('Tự Động: lỗi script: ' + e.message, 'do'); nghi();
    } finally {
      autoRunning = false; choAuto = ''; veAuto(); veChay();
    }
  }
  function tick() {
    if (dangTai) return;
    paintPicked();
    if ((formOpen() || khamMo() || popupMo()) && !jobBusy) lastAct = Date.now();   // phiếu HIS vừa đóng cũng tính là bạn vừa thao tác
    const s = aGet();
    if (s.on && Number(GM_getValue(STOP_KEY, 0)) > (s.since || 0)) tatAuto('Đã dừng và tắt Ký Khám Sức Khỏe Tự Động');
    else if (s.on && s.owner === tabId) {
      if (Date.now() - (s.hb || 0) > 10000) { s.hb = Date.now(); aSet(s); }
      if (!gomGet()) {
        if (!isAutoRoom()) tatAuto('Ký Khám Sức Khỏe Tự Động đã tắt vì rời phòng SK+DV', 'do');
        else if (!autoRunning && !jobBusy) {
          if (s.phase === 'run') runRound();
          else if ((s.nextAt || 0) <= Date.now()) { s.phase = 'run'; s.round = []; s.cur = null; s.tong = 0; s.i = 0; aSet(s); runRound(); }
        }
      }
    }
    traLai();
    veAuto();
    if (gomGet()) veChay();
  }

  // ---- Nối với các nút của bảng nhỏ
  window.__kskBan = () => (gomGet() ? 'Đang chạy danh sách, chờ xong hoặc bấm Dừng.' : jobBusy ? 'Đang ký tự động một người, chờ vài giây rồi bấm lại.' : '');
  // Trước khi Ký Người Đang Chọn: đã ký đủ thì báo, lái xe thì hỏi lại, chưa chọn phân loại thì bắt buộc xem lại
  window.__kskTruocKy = async () => {
    const r = nguoiChon(); if (!r || !started) return null;
    const hs = String(r.HOSOBENHANID), c = await layInfo(hs, r.TIEPNHANID, true), mine = cuaToi(), ten = tenDep(r.TENBENHNHAN);
    toLuoi(); ds.toggle(false);
    if (!c.st) return null;
    const con = conThieu(c, mine);
    if (MUC.some(([k]) => mine.includes(k)) && !con.length) return { dung: ten + ' đã ký đủ ' + mucCua(mine).length + ' mục của bạn.' };
    if (laXe(c) && !(await hoiLai({ t: 'Khám lái xe', n: ten + ' thuộc mức 339.200đ (khám lái xe), mức không ký. Vẫn mở phiếu để ký?', nut: 'Vẫn ký' }))) return { dung: 'Không ký ' + ten + '.' };
    return con.length && con.every((k) => canPL(c, hs, k)) ? { xem: 'Có mục khác "Bình thường", bạn chọn phân loại rồi ký.' } : null;
  };
  window.__kskDung = () => {
    if (gomGet()) { lenhChay('het'); return true; }
    if (aGet().on && aGet().owner === tabId) { tatAuto('Đã dừng và tắt Ký Khám Sức Khỏe Tự Động'); return true; }
    if (jobBusy) { GM_setValue(STOP_KEY, Date.now()); baoNhanh('Đang dừng ngay, bỏ dở người đang làm.'); return true; }
    return false;
  };
  window.__kskKyRefresh = () => { MUC = getMuc(); mineNho = null; cache.clear(); if (started) { scan(true); if (ds.open) { ds.render(); ds.taiTab(); } } };

  function start() {
    started = true;
    log('bật – phòng: ' + curKhoaTxt());
    GM_setValue('kskKy.listOn.v1', false);   // chế độ "Chỉ ký người trong DS" của bản cũ không còn dùng
    { const a = aGet(); if (a.list) { a.on = false; delete a.list; aSet(a); } }
    const bao = slot('kskKyNut'), dung = slot('kskKyDung');
    slot('kskKyTop').append(Object.assign(div('', cDu.el, cThieu.el, cChua.el), { className: 'k-g3' }));
    [nut('ds', 'Ký theo danh sách', () => ds.mo('ky', 'dan'), '', 'Dán danh sách, script tự tìm ở cả 2 phòng, ký rồi quay về'), nut('bang', 'Bảng làm việc', () => ds.toggle()), nut('co', 'Kết thúc khám', () => ds.mo('kt'), 'nau')].forEach((b) => bao.insertBefore(b, dung));
    slot('kskKySet').append(Object.assign(document.createElement('b'), { textContent: 'Danh sách trên HIS' }), Object.assign(div('', nut('lai', 'Đọc lại', () => { cache.clear(); scan(true); if (ds.open) ds.taiTab(true); baoNhanh('Đang đọc lại trạng thái ký trên lưới.', 3000); }), bThieu), { className: 'k-g2' }));
    slot('kskKyAuto').addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (!b) return; if (b.dataset.a === 'auto') autoBam(); else if (b.dataset.a === 'autoBat') autoBat(); else { hoiAuto = ''; veAuto(); } });
    slot('kskKyRun').addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (b) lenhChay(b.dataset.a); });
    renderLog(); scan(false);
    { const d = curDept(), p = curPhong(); if (d && p) { const m = readJ(ROOMDEPT_KEY, {}) || {}; if (m[p] !== d) { m[p] = d; writeJ(ROOMDEPT_KEY, m); } } }
    let t = null;
    const grid = document.querySelector(GRID);
    if (grid) new MutationObserver(() => { clearTimeout(t); t = setTimeout(() => scan(false), 400); }).observe(grid, { childList: true, subtree: true });
    if (grid) grid.addEventListener('click', (e) => { if (e.isTrusted) chonSau = null; setTimeout(paintPicked, 50); });
    // Phiếu KSK bạn mở tay vừa đóng: đọc lại đúng người đó
    let dangMo = null;
    const dongRoi = ({ r, c }) => {
      if (r) layInfo(r.HOSOBENHANID, r.TIEPNHANID, true).then((m) => {
        const mine = cuaToi(), ky = c && c.st && m.st ? conThieu(c, mine).filter((k) => !conThieu(m, mine).includes(k)) : [];
        if (ky.length) addLog(r, 'Đã ký ' + ky.map(mn).join(', '), 'xanh');
        toLuoi(); if (ds.open) ds.render();
      });
    };
    setInterval(() => {
      const f = document.getElementById('divDlgBenhAnDetailifmView'), cu = dangMo;
      if (f && f.offsetParent !== null && /KSK_/.test(f.getAttribute('src') || '')) {
        learnNames(); if (jobBusy) return;
        const r = nguoiChon(), hs = r ? String(r.HOSOBENHANID) : '';
        if (!cu || cu.hs !== hs) { dangMo = { hs, r, c: cache.get(hs) }; if (cu) dongRoi(cu); }
      } else if (cu) { dangMo = null; dongRoi(cu); if (locSau) { const l = locSau; locSau = null; traLoc(l); } }
    }, 500);
    GM_setValue(XP_KEY, '');
    ds.restore();
    setInterval(tick, 1000);
    if (gomGet()) gomRun(); else { veChay(); if (ds.open) ds.taiTab(); }
    tick();
  }
  const t0 = Date.now();
  const wait = setInterval(() => {
    const k = norm(curKhoaTxt());
    if (k && KHOA.map(norm).includes(k)) { clearInterval(wait); if (!started) start(); }
    else if (k && Date.now() - t0 > 5000 && aGet().on && aGet().owner === tabId && !gomGet()) tatAuto('Ký Khám Sức Khỏe Tự Động đã tắt vì rời phòng SK+DV', 'do');
    else if (Date.now() - t0 > 60000) { clearInterval(wait); log('không bật: phòng hiện tại là "' + (curKhoaTxt() || '?') + '" (không thuộc ' + KHOA.join(' / ') + ')'); }
  }, 250);
})();
