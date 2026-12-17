// ==UserScript==
// @name         Chỉ Định KSK Tự Động
// @namespace    https://bvbacgiang.vncare.vn/cdkskall
// @version      1.2.0
// @description  Bản 1.2.0:
// @updateURL    https://raw.githubusercontent.com/anhdungbvlg-dot/ANHDUNG/main/Chi-Dinh-CLS-auto.user.js
// @downloadURL  https://raw.githubusercontent.com/anhdungbvlg-dot/ANHDUNG/main/Chi-Dinh-CLS-auto.user.js
// ...
// @connect      onehealth2.vncare.vn
// ==/UserScript==
// @author       ANHDUNG
// @match        https://bvbacgiang.vncare.vn/vnpthis/main/manager.jsp*
// @match        *://onehealth2.vncare.vn/*
// @match        https://ausca.vnpt.vn/*
// @run-at       document-idle
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        unsafeWindow
// @grant        GM_xmlhttpRequest
// @grant        window.close
// @connect      onehealth2.vncare.vn
// ==/UserScript==
// LƯU Ý: không có @updateURL / @downloadURL để Tampermonkey không ghi đè bản bạn đang sửa.

// Thanh "CĐ Khám Sức Khỏe" (trang Khám bệnh): ▶ chạy | ⏹ dừng | chuột phải = cài đặt
// Script này chạy ĐỘC LẬP với Panel Khám (tên bộ máy, khoá lưu, ID thanh đều riêng) nên cài cùng lúc được.
(function () {
  'use strict';
  // Lớp dự phòng: nếu tab onehealth2.vncare.vn bị plugin CA mở độc lập khi script đang chạy → tự đóng tab
  if (location.hostname === 'onehealth2.vncare.vn') {
    const runningAt = Number(GM_getValue('cdkskall_active_ts', 0));
    if (runningAt && Date.now() - runningAt < 180000) {
      try { window.close(); } catch (_) {}
      setTimeout(() => { try { window.close(); } catch (_) {} }, 300);
    }
    return;
  }
  /* ===== TÊN PANEL (bản 1.8.0) – sửa chữ trong dấu ' ' rồi lưu (Ctrl+S) để đổi tên hiện trên thanh ===== */
  const PANEL_NAME = 'Chỉ Định KSK Tự Động';
  if (window.top !== window.self) return;
  const IS_KB = /func=\.\.\/ngoaitru\/NGT02K001_KB_MHC_vs2/.test(location.search);
  if (!IS_KB) return;
  const readJSON = (k,def)=>{ try{const v=GM_getValue(k,'');return v?JSON.parse(v):def;}catch(e){return def;} };
  const writeJSON = (k,v)=>GM_setValue(k,JSON.stringify(v));
  const $ = (id)=>document.getElementById(id);
  const sleep = (ms)=>new Promise((r)=>setTimeout(r,ms));
  const h = (tag,attrs={},...kids)=>{const e=document.createElement(tag);for(const[k,v]of Object.entries(attrs)){if(k==='style')e.style.cssText=v;else if(k.startsWith('on'))e.addEventListener(k.slice(2),v);else e.setAttribute(k,v);}kids.flat().forEach((c)=>e.append(c&&c.nodeType?c:document.createTextNode(String(c))));return e;};
  const maxBoxH = ()=>{let H=window.innerHeight;try{H=Math.min(H,window.top.innerHeight-140);}catch(e){}return Math.max(280,Math.floor(H*0.92));};
  const boxStyle = (w)=>'background:#fff;width:min('+w+'px,95vw);max-height:'+maxBoxH()+'px;overflow-y:scroll;margin:auto;border-radius:6px;padding:16px;font-size:13px;color:#222';
  const overlayStyle = (z)=>'position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,.45);z-index:'+z+';display:flex;overflow:auto;padding:20px 0;box-sizing:border-box';
  const btn = (txt,fn,title)=>h('button',{type:'button',class:'btn btn-sm btn-warning',style:'margin:2px;cursor:pointer',title:title||'',onclick:fn},txt);
  const say = (lines)=>{[].concat(lines).forEach((l)=>console.log('['+PANEL_NAME+']',l));};
  const BAR_KEY='panelCDKSKAll.bar.v1';
  const bar = (kids)=>{const st=readJSON(BAR_KEY,{})||{};const body=h('div',{style:'overflow-y:auto;max-height:'+Math.max(200,maxBoxH()-60)+'px'},kids);const tgl=h('span',{style:'cursor:pointer;padding:0 6px;font-weight:700;font-size:14px',title:'Thu gọn / mở rộng'});const head=h('div',{style:'display:flex;align-items:center;justify-content:space-between;gap:12px;cursor:move;user-select:none;font-weight:700;font-size:12px;color:#555;margin-bottom:4px',title:'Kéo để di chuyển'},h('span',{},'⠿ '+PANEL_NAME),tgl);const el=h('div',{id:'panelCDKSKAllBar',style:'position:fixed;z-index:2147482000;background:rgba(255,255,255,.96);border:1px solid #888;border-radius:6px;padding:6px 8px;font-size:13px;box-shadow:0 2px 8px rgba(0,0,0,.3);max-width:380px;color:#222'},head,body);const place=(x,y)=>{const mx=Math.max(0,window.innerWidth-60),my=Math.max(0,window.innerHeight-30);el.style.left=Math.min(Math.max(0,x),mx)+'px';el.style.top=Math.min(Math.max(0,y),my)+'px';el.style.right='auto';el.style.bottom='auto';};if(typeof st.x==='number'&&typeof st.y==='number')place(st.x,st.y);else{el.style.left='12px';el.style.bottom='300px';}const collapse=(c)=>{body.style.display=c?'none':'';tgl.textContent=c?'▸':'▾';};collapse(!!st.c);tgl.addEventListener('click',(e)=>{e.stopPropagation();const c=body.style.display!=='none';collapse(c);writeJSON(BAR_KEY,Object.assign(readJSON(BAR_KEY,{})||{},{c}));});head.addEventListener('mousedown',(e)=>{if(e.target===tgl||e.button!==0)return;const r=el.getBoundingClientRect();const dx=e.clientX-r.left,dy=e.clientY-r.top;const move=(ev)=>place(ev.clientX-dx,ev.clientY-dy);const up=()=>{document.removeEventListener('mousemove',move);document.removeEventListener('mouseup',up);const r2=el.getBoundingClientRect();writeJSON(BAR_KEY,Object.assign(readJSON(BAR_KEY,{})||{},{x:Math.round(r2.left),y:Math.round(r2.top)}));};document.addEventListener('mousemove',move);document.addEventListener('mouseup',up);e.preventDefault();});document.body.appendChild(el);return body;};
  /* =====================================================================
   *  LỰA CHỌN 2 → 7 (bản 0.5.7) – 6 KHUNG TRỐNG, CHỜ CODE MỚI
   *  Mỗi hàng trên thanh "KSK Auto" (trang Khám bệnh): ▶ chạy | ⏹ dừng riêng | ⚙ cài đặt riêng.
   *  Viết code cho từng lựa chọn trong SLOT_CODE[n] bên dưới (n = 2…7).
   *  Trong code: gọi ctx.check() thường xuyên để nút ⏹ dừng được giữa chừng;
   *  ctx.cfg = cài đặt riêng của lựa chọn đó; ctx.log('...') ghi ra Console.
   *  Muốn thêm/bớt hàng: sửa SLOT_IDS.
   * ===================================================================== */
  const SLOT_IDS=[10];   // script tách riêng: chỉ 1 hàng CĐ Khám Sức Khỏe
  const SLOT_CODE={
    // ===== CHỖ VIẾT CODE MỚI – mỗi lựa chọn một hàm =====
    // n: async (ctx) => { ctx.check(); await sleep(500); ... },
    // { ahd: n, name } = chạy PROFILES[n] của bộ máy ANHDUNG – CÁC BƯỚC NẰM Ở KHỐI "LỰA CHỌN n" CUỐI FILE
    10: { ahd: 10, name: 'CĐ Khám Sức Khỏe' },
  };
  // Trạng thái bộ máy ANHDUNG → hiện trên nút ▶ của hàng tương ứng
  const AHD_BTN={};
  window.__cdkskAllOnState=(idx,st,key,running)=>{
    const map={idle:['',''],run:[' ⏳','#ffd54f'],ok:[' ✔','#c5e1a5'],err:[' ✖','#ffccbc'],pause:[' ⏸ '+key,'#c8e6c9']};
    const [suf,bg]=map[st]||map.idle;
    Object.entries(AHD_BTN).forEach(([i,o])=>{
      const on=Number(i)===idx&&st!=='idle';
      o.btn.textContent='▶ '+o.name+(on?suf:'');
      o.btn.style.background=on?bg:'';
      o.btn.style.opacity=running&&Number(i)!==idx?'0.5':'1';
    });
  };
  const slotKey=(n)=>'kskAuto.slot'+n+'.v1';
  const slotCfg=(n)=>Object.assign({name:'Lựa chọn '+n},readJSON(slotKey(n),{})||{});
  const SLOTS={};
  function makeSlot(n){
    const def=SLOT_CODE[n];
    if(def&&def.ahd!=null){   // hàng chạy bộ máy ANHDUNG: ▶ chạy / chạy tiếp khi tạm dừng | ⏹ dừng | ⚙ bảng cài đặt chung
      const need=()=>{if(!window.__cdkskAll){say('Bộ máy ANHDUNG chưa sẵn sàng, thử lại sau vài giây');return false;}return true;};
      const b=btn('▶ '+def.name,()=>{if(need())window.__cdkskAll.run(def.ahd);},def.name+' – chỉ định cho bệnh nhân đang chọn (đã bấm tên trên lưới) • bấm lại khi đang tạm dừng = chạy tiếp (hoặc F9) • Chuột phải: cài đặt (Cách chỉ định Mẫu 4 / Tự chọn CLS, tài khoản CA, Dừng, Copy log)');
      AHD_BTN[def.ahd]={btn:b,name:def.name};
      // bản 1.6.0: bỏ nút ⚙ – chuột phải lên tên dòng = mở cài đặt
      b.addEventListener('contextmenu',(e)=>{e.preventDefault();e.stopPropagation();if(need())window.__cdkskAll.openMenu(e.currentTarget);});
      // bản 1.7.0: ghi Mẫu chỉ định CLS (M1–M4, đọc từ bước B10) cạnh nút ⏹
      // bản 1.2.0: hiện cách chỉ định đang dùng (M4 = Theo Mẫu 4, CLS (x) = Tự chọn x dịch vụ), cập nhật liên tục
      const mau=h('span',{style:'font-weight:700;color:#c62828;margin-left:2px',title:'Cách chỉ định đang dùng: M4 = Theo Mẫu 4 • CLS (x) = Tự chọn x dịch vụ (chuột phải nút ▶ để đổi)'});
      const fillMau=()=>{const m=window.__cdkskAll&&window.__cdkskAll.mau?window.__cdkskAll.mau(def.ahd):'';if(mau.textContent!==(m||''))mau.textContent=m||'';};
      fillMau();setInterval(fillMau,1000);
      return h('div',{style:'border-top:1px solid #ddd;padding-top:2px'},b,btn('⏹',()=>{if(need())window.__cdkskAll.stop();},'Dừng '+def.name),mau);
    }
    const st={abort:false,running:false,btn:null};SLOTS[n]=st;
    const run=async()=>{
      const cfg=slotCfg(n);
      if(st.running)return say(cfg.name+' đang chạy');
      st.abort=false;st.running=true;if(st.btn)st.btn.disabled=true;
      const ctx={n,cfg,check:()=>{if(st.abort)throw new Error('đã dừng theo yêu cầu (⏹)');},log:(m)=>say(cfg.name+': '+m)};
      try{
        if(typeof SLOT_CODE[n]!=='function'){say(cfg.name+': chưa có code – khung đang chờ bổ sung');return;}
        say(cfg.name+': bắt đầu');await SLOT_CODE[n](ctx);say(cfg.name+': xong');
      }catch(e){say(cfg.name+' dừng: '+e.message);}
      finally{st.running=false;if(st.btn)st.btn.disabled=false;}
    };
    const stop=()=>{st.abort=true;say(slotCfg(n).name+': yêu cầu dừng');};
    const settings=()=>{
      const id='kskSlotModal'+n;const old=$(id);if(old)old.remove();
      const cfg=slotCfg(n);
      const fName=h('input',{type:'text',style:'width:100%;padding:3px 6px'});fName.value=cfg.name;
      const close=()=>{const m=$(id);if(m)m.remove();};
      const box=h('div',{style:boxStyle(520)},
        h('h4',{style:'margin:0 0 8px'},'⚙ '+cfg.name+' – cài đặt'),
        h('label',{style:'display:block;margin:0'},h('div',{style:'font-weight:600'},'Tên hiển thị trên nút'),fName),
        h('div',{style:'color:#666;margin-top:8px'},'Các tuỳ chọn khác sẽ thêm khi có code mới.'),
        h('div',{style:'margin-top:12px;display:flex;gap:8px;justify-content:flex-end'},
          h('button',{type:'button',class:'btn btn-sm btn-default',onclick:close},'Đóng'),
          h('button',{type:'button',class:'btn btn-sm btn-primary',onclick:()=>{
            const v=slotCfg(n);v.name=fName.value.trim()||('Lựa chọn '+n);writeJSON(slotKey(n),v);
            if(st.btn)st.btn.textContent='▶ '+v.name;close();say('Đã lưu cài đặt '+v.name);}},'Lưu')));
      document.body.appendChild(h('div',{id,style:overlayStyle(2147483001)},box));
    };
    st.btn=btn('▶ '+slotCfg(n).name,run,'Lựa chọn '+n+' – khung trống, chờ code mới • Chuột phải: cài đặt');
    st.btn.addEventListener('contextmenu',(e)=>{e.preventDefault();e.stopPropagation();settings();});   // bản 1.6.0: bỏ nút ⚙
    return h('div',{style:'border-top:1px solid #ddd;padding-top:2px'},st.btn,btn('⏹',stop,'Dừng lựa chọn '+n));
  }
  const slotRows=()=>SLOT_IDS.map(makeSlot);
  // bản 1.1.0: hàng "📋 Theo danh sách" – chỉ định CLS cho nhiều bệnh nhân theo danh sách
  const bProg=h('span',{style:'font-weight:700;color:#1565c0;margin-left:4px'});
  window.__cdkskAllBatchState=(t)=>{bProg.textContent=t||'';};
  const batchRow=h('div',{style:'border-top:1px solid #ddd;padding-top:2px'},
    btn('📋Quét danh sách từ HIS',()=>{if(window.__cdkskAll&&window.__cdkskAll.openBatch)window.__cdkskAll.openBatch();else say('Bộ máy chưa sẵn sàng, thử lại sau vài giây');},'Quét toàn bộ lưới thẻ Tất cả: từng người bấm tên → phiếu KSK → Chỉ định CLS; HIS báo trùng chỉ định → đóng phiếu, bỏ qua'),bProg);
  bar([...slotRows(),batchRow]);

  /* ===== 📌 NỔI TRÊN MỌI ỨNG DỤNG (bản 1.2.0) =====
   * Dùng cửa sổ Picture-in-Picture của Chrome/Edge (≥ 116): luôn nằm trên các ứng dụng khác.
   * Bấm 📌 = đưa thanh vào cửa sổ nổi; đóng cửa sổ nổi (hoặc bấm 📌 lần nữa) = thanh trở về trang HIS.
   * Cửa sổ nổi tự đóng khi tải lại / rời trang HIS. */
  (function pipSetup() {
    const barEl = document.getElementById('panelCDKSKAllBar');
    if (!barEl) return;
    const head = barEl.firstElementChild;
    const W = (typeof unsafeWindow !== 'undefined' ? unsafeWindow : window);
    const pin = h('span', { style: 'cursor:pointer;padding:0 6px;font-size:14px', title: 'Nổi trên mọi ứng dụng (cửa sổ Picture-in-Picture)' }, '📌');
    head.insertBefore(pin, head.lastElementChild);
    let pipWin = null, saved = null;
    const back = () => {
      if (!saved) return;
      document.body.appendChild(barEl);
      barEl.style.cssText = saved; saved = null; pipWin = null;
      pin.textContent = '📌'; pin.title = 'Nổi trên mọi ứng dụng (cửa sổ Picture-in-Picture)';
    };
    pin.addEventListener('mousedown', (e) => e.stopPropagation());
    pin.addEventListener('click', async (e) => {
      e.stopPropagation();
      if (pipWin) { try { pipWin.close(); } catch (_) {} back(); return; }
      const dpip = W.documentPictureInPicture;
      if (!dpip || !dpip.requestWindow) { say('Trình duyệt không hỗ trợ cửa sổ nổi (cần Chrome/Edge 116 trở lên)'); alert('Trình duyệt chưa hỗ trợ cửa sổ nổi (cần Chrome hoặc Edge bản 116 trở lên).'); return; }
      try {
        const r = barEl.getBoundingClientRect();
        pipWin = await dpip.requestWindow({ width: Math.max(320, Math.round(r.width) + 24), height: Math.round(r.height) + 24 });
        // chép CSS của trang (nút btn-warning…) sang cửa sổ nổi
        [...document.querySelectorAll('link[rel="stylesheet"], style')].forEach((n) => { try { pipWin.document.head.appendChild(n.cloneNode(true)); } catch (_) {} });
        pipWin.document.body.style.cssText = 'margin:0;padding:4px;background:#fff;font:13px Arial,sans-serif';
        saved = barEl.style.cssText;
        barEl.style.position = 'static'; barEl.style.left = barEl.style.top = barEl.style.right = barEl.style.bottom = 'auto';
        barEl.style.maxWidth = 'none'; barEl.style.boxShadow = 'none';
        pipWin.document.body.appendChild(barEl);
        pin.textContent = '📍'; pin.title = 'Trả thanh về trang HIS';
        // F9 trong cửa sổ nổi = chạy tiếp
        pipWin.document.addEventListener('keydown', (ev) => { if (ev.key === 'F9' || ev.code === 'F9') { ev.preventDefault(); if (W.__cdkskAll) W.__cdkskAll.resume(); else if (window.__cdkskAll) window.__cdkskAll.resume(); } }, true);
        pipWin.addEventListener('pagehide', back);
      } catch (err) { say('Không mở được cửa sổ nổi: ' + err.message); pipWin = null; }
    });
  })();
})();

// ===== Bộ máy ANHDUNG – chạy 5 lựa chọn ĐTĐ/THA/Đơn thuốc (hàng 2–6 trên thanh Panel Khám) =====
// Lấy từ Panel tổng Khám 1.1.0 (các bước giống hệt script lẻ). Không hiện nút riêng; điều khiển qua window.__cdkskAll.
(function () {
  'use strict';

  /* =====================================================================
   *  TÊN SCRIPT – khi tạo script mới từ mẫu, ĐỔI 3 dòng này (và @name ở trên)
   *  SCRIPT_NS dùng đặt tên sự kiện/thuộc tính trong trang → mỗi script một tên riêng
   *  để 2 script chạy cùng trang không giành nhau phần tự in.
   * ===================================================================== */
  const SCRIPT_ID = 'CDKSKALL';        // tên hiện trên panel, log Console, và lệnh debug: ANHDUNG.run()
  const SCRIPT_VERSION = '1.2.0';   // nhớ đổi cùng @version
  const SCRIPT_NS = 'cdkskall';             // chỉ chữ thường và số, ví dụ 'ad', 'ksk2', 'tm'

  const ATTR = { print: 'data-' + SCRIPT_NS + '-print', hosts: 'data-' + SCRIPT_NS + '-hosts',
                 hooked: 'data-' + SCRIPT_NS + '-hooked', ok: 'data-' + SCRIPT_NS + '-ok' };
  const EVT = { print: SCRIPT_NS + '-print', fallback: SCRIPT_NS + '-fallback' };

  /* =====================================================================
   *  CẤU HÌNH – SỬA PHẦN NÀY CHO ĐÚNG TRANG CỦA BẠN
   * ===================================================================== */
  // Popup Phiếu Khám Bệnh (dùng ở B15)
  const PHIEU_KB = { id: 'dlgPhieuKBifmView', srcMatch: 'NGT02K005_phieukhambenh', timeout: 30000 };

  const CONFIG = {
    timeout: 12000,          // ms chờ tối đa mỗi phần tử
    resumeKey: 'F9',         // phím chạy tiếp sau bước tạm dừng (pause). Ví dụ: 'F9', 'F8', 'Pause', 'ScrollLock'
    stepDelay: 100,          // ms nghỉ giữa các bước
    popupDelay: 200,         // ms nghỉ giữa các popup

    // Chữ trên nút Lưu & Đóng (so khớp không phân biệt hoa thường)
    saveCloseTexts: ['lưu & đóng', 'lưu và đóng', 'lưu&đóng'],

    // Tự bấm OK mọi hộp thoại alertify xuất hiện trong lúc script đang chạy
    autoConfirmAll: true,
    confirmSelector: '#alertify-ok',
    // KHÔNG tự bấm OK khi hộp thoại có các chữ này (cảnh báo trùng chỉ định...) → bạn tự chọn OK / Huỷ
    confirmBlock: ['đã được chỉ định', 'trùng'],

    // Tự in PDF: chặn việc mở tab PDF từ các host này → tải PDF về và mở hộp thoại in
    print: { enabled: false, hosts: ['onehealth2.vncare.vn'], blockSilent: true },   // Chặn im lặng tab in từ CA

    // Dấu hiệu ký xong (một trong các cách, dùng cách nào có thì giữ):
    sign: {
      buttonSelector: '#btnKy',          // nút Ký trong popup (hoặc dùng buttonText)
      buttonText: 'ký số',               // chữ trên nút Ký (nếu không có selector)
      doneTexts: ['ký thành công', 'đã ký'],  // chữ xuất hiện khi ký xong
      signPopupSelector: '',             // selector popup/ cửa sổ ký, biến mất = ký xong (tuỳ chọn)
      timeout: 60000,                    // ký có thể lâu (nhập PIN…) nên cho dài
    },

    // Danh sách popup, mỗi popup có id riêng
    popups: [],   // nạp theo nút bấm trên panel (xem PROFILES bên dưới)
  };

  /* =====================================================================
   *  CÁC BƯỚC CỦA TỪNG LỰA CHỌN (bản 0.5.9) – SỬA Ở ĐÂY
   *  Mỗi lựa chọn là 1 khối riêng, sửa khối nào chỉ ảnh hưởng lựa chọn đó.
   *  Mỗi khối: name (tên nút), print (true = bật tự in PDF), popups: [ vòng 1, (vòng 2) ]
   *  Mỗi vòng: open/openConfirm (mở popup Khám), steps (điền thẻ đầu), afterSteps (các bước sau),
   *            finalClick (nút bấm cuối, ví dụ '#btnLuuDong'). Loại bước: xem hướng dẫn đầu file mẫu ANHDUNG.
   *  Mỗi dòng 1 bước: thêm dòng = thêm bước; đặt // đầu dòng = tắt bước; disabled: true = tắt (afterSteps).
   * ===================================================================== */
  const KHAM = { id: 'dlgKhamifmView', srcMatch: 'NGT02K002_KhamBenhHoiBenh',
                 open: { selector: '#toolbarIdbtnExam' }, openConfirm: { selector: '#alertify-ok' } };
  const PROFILES = [];

  // (script tách riêng: chỉ giữ LỰA CHỌN 10 – CĐ Khám Sức Khỏe; các lựa chọn khác nằm ở Panel Khám)
  const KHAM_POPUP = { id: 'dlgKhamifmView', srcMatch: 'NGT02K002_KhamBenhHoiBenh', timeout: 15000 };
  // ######################################################################
  // ##  LỰA CHỌN 10 – CĐ Khám Sức Khỏe (bản 1.5.0, chuyển từ Panel tổng 7 script 1.1.0)
  // ######################################################################
  /* =====================================================================
   *  BẢN 1.2.0 – LUỒNG PHIẾU KSK TRÊN 18 TUỔI
   *  Bệnh nhân đã được CHỌN trên lưới (bấm 1 lần vào tên) →
   *   B1  Khác (#toolbarIdbtnKHAC) → Nhập KSK trên 18 tuổi (#toolbarIdbtnKSKTREN18TUOI a)
   *   B2  chờ phiếu KSK tải xong (thấy #btn_ChiDinhCls)
   *   B8  bấm Chỉ định CLS (#btn_ChiDinhCls) → popup chỉ định dịch vụ (cùng popup với Chỉ định DV)
   *   B9  Theo Mẫu 4: Phiếu mẫu → nháy đúp mẫu số 4  |  Tự chọn CLS: chọn từng dịch vụ đã tick (theo mã)
   *   B13 Ký số & lưu (#btnKyCa) – tự điền tài khoản/mật khẩu CA lưu trong cài đặt
   * ===================================================================== */
  // Phiếu "Khám sức khỏe trên 18 tuổi": iframe #divDlgBenhAnDetailifmView (có #btn_ChiDinhCls) – đóng bằng nút #btn_Close "✖ Đóng"
  const KSK_POPUP = { id: 'divDlgBenhAnDetailifmView', srcMatch: 'KSK_TREN18TUOI', hasSel: '#btn_ChiDinhCls', closeSel: '#btn_Close', timeout: 15000 };
  // Popup "Tạo phiếu chỉ định dịch vụ" (mở từ nút Chỉ định CLS, nằm trong phiếu KSK #divDlgBenhAnDetailifmView) – đóng bằng nút #btnHuy "Đóng"
  const DV_POPUP = { id: 'divDlgDichVuifmView', closeSel: '#btnHuy' };
  const KSK_MENU = { toggle: '#toolbarIdbtnKHAC', item: '#toolbarIdbtnKSKTREN18TUOI a' };
  const KY_CA = {"type":"saveSign","label":"B13","selector":"#btnKyCa","maxConfirm":1,"doneAlert":["thành công"],"exclude":["NGT02K002_KhamBenhHoiBenh","NGT02K018_DonThuocMau","KSK_TREN18TUOI","CA_LOGIN"],"loginMatch":["ausca.vnpt.vn"],"timeout":300000,"confirmSelector":"#btnConfirm","confirmIn":{"id":"divCALOGINifmView","srcMatch":"CA_LOGIN_FORM"},"confirmNeeds":"input[type=password]"};
  const STEPS_M4 = [
    {"type":"click","label":"B9","selector":"#btnPhieuMau","global":true,"discover":true,"discoverWait":8000,"discoverDump":true},
    {"type":"click","label":"B10","double":true,"selector":"#\\34 > td.jqgrid-rownum","in":{"discovered":true}},
    {"type":"waitClosed","discovered":true,"timeout":60000},
    {"type":"wait","ms":1000},
  ];
  const STEPS_CLS = [
    {"type":"cls","label":"B9"},
    {"type":"wait","ms":1000},
  ];

  // ---- Danh sách dịch vụ cho "Tự chọn CLS" (mã HIS + tên). Đầu mã XETNGHIEM → tab Xét nghiệm, CDHA → tab CĐHA ----
  const CLS_LIST = [
    ['XETNGHIEM49',  'Tổng phân tích tế bào máu ngoại vi (bằng máy đếm laser) (Theo Hợp Đồng)'],
    ['XETNGHIEM53',  'Tổng phân tích nước tiểu (Bằng máy tự động) (Theo Hợp Đồng)'],
    ['XETNGHIEM71',  'Đo hoạt độ AST (GOT) [Máu] (Theo hợp đồng)'],
    ['XETNGHIEM67',  'Đo hoạt độ ALT (GPT) [Máu] (Theo hợp đồng)'],
    ['XETNGHIEM72',  'Định lượng Triglycerid (máu) [Máu] (Theo hợp đồng)'],
    ['XETNGHIEM68',  'Định lượng Cholesterol toàn phần (máu) (Theo hợp đồng)'],
    ['XETNGHIEM900', 'Định lượng HDL-C (High density lipoprotein Cholesterol) [Máu](Theo HĐ)'],
    ['XETNGHIEM901', 'Định lượng LDL-C (Low density lipoprotein Cholesterol) [Máu](TheoHĐ)'],
    ['XETNGHIEM70',  'Định lượng Acid Uric [Máu] (Theo hợp đồng)'],
    ['XETNGHIEM64',  'Định lượng Creatinin (máu) (Theo hợp đồng)'],
    ['XETNGHIEM65',  'Định lượng Urê máu [Máu] (Theo hợp đồng)'],
    ['XETNGHIEM74',  'Định lượng Glucose [Máu] (Theo hợp dồng)'],
    ['XETNGHIEM69',  'Đo hoạt độ GGT (Gama Glutamyl Transferase) [Máu] (Theo hợp đồng)'],
    ['CDHA100',      'Chụp Xquang ngực thẳng (Theo hợp đồng)'],
    ['CDHA231',      'Siêu âm tuyến giáp, tuyến vú (theo hợp đồng)'],
    ['CDHA229',      'Siêu âm tuyến giáp (theo hợp đồng)'],
    ['CDHA240',      'Siêu âm ổ bụng (gan mật, tụy, lách, thận, bàng quang) (Theo hợp đồng)'],
  ];
  const CLS_NAME = Object.fromEntries(CLS_LIST);
  const KEY_MODE = 'cdkskall.mode.v1';   // 'm4' (Theo Mẫu 4, mặc định) | 'cls' (Tự chọn CLS)
  const KEY_CLS = 'cdkskall.cls.v1';     // [mã dịch vụ đã tick]
  const KEY_CA = 'cdkskall.ca.v1';       // { user, pass } tài khoản ký CA
  const getMode = () => (GM_getValue(KEY_MODE, 'm4') === 'cls' ? 'cls' : 'm4');
  const clsCodes = () => {
    let v = [];
    try { v = JSON.parse(GM_getValue(KEY_CLS, '') || '[]') || []; } catch (_) { v = []; }
    return CLS_LIST.map((x) => x[0]).filter((c) => v.includes(c));   // giữ thứ tự danh sách
  };
  const getCA = () => { try { return Object.assign({ user: '', pass: '' }, JSON.parse(GM_getValue(KEY_CA, '') || '{}') || {}); } catch (_) { return { user: '', pass: '' }; } };

  // Popup phiếu KSK + các bước theo cách chỉ định đang chọn (dựng lại mỗi lần chạy)
  function kskCfg() {
    return {
      id: KSK_POPUP.id, srcMatch: KSK_POPUP.srcMatch, hasSel: KSK_POPUP.hasSel, label: 'phiếu KSK trên 18 tuổi',
      openFn: 'ksk', readySelector: '#btn_ChiDinhCls', anyFresh: true, keepOpen: true,
      steps: [],
      afterSteps: [
        {"type":"click","label":"B8","selector":"#btn_ChiDinhCls","discover":true,"discoverWait":8000,"discoverDump":true},
        ...(getMode() === 'cls' ? STEPS_CLS : STEPS_M4),
        KY_CA,
        {"type":"closeDV","label":"B14"},   // ký xong → bấm "Đóng" (#btnHuy) của popup Tạo phiếu chỉ định dịch vụ
      ],
      sign: false,
    };
  }
  PROFILES[10] = { name: "CĐ Khám Sức Khỏe", print: false, popups: [kskCfg()] };
  CONFIG.popups = PROFILES[10].popups;   // script tách riêng: chỉ có CĐ Khám Sức Khỏe

  /* =====================================================================
   *  TRANG ĐĂNG NHẬP SmartCA ausca.vnpt.vn (khung trong HIS)
   *  Chỉ khi script đang chạy (trong 10 phút) và đã lưu tài khoản + mật khẩu CA trong cài đặt:
   *  tự điền rồi bấm đăng nhập. Vừa thử trong 90 giây → không thử lại (tránh khoá tài khoản khi sai mật khẩu).
   * ===================================================================== */
  if (location.hostname === 'ausca.vnpt.vn') {
    const active = Number(GM_getValue('cdkskall_active_ts', 0));
    if (!active || Date.now() - active > 10 * 60 * 1000) return;
    const ca = getCA();
    if (!ca.user || !ca.pass) return;   // thiếu tài khoản CA → để bạn tự đăng nhập
    const last = Number(GM_getValue('cdkskall.caTry.v1', 0));
    if (Date.now() - last < 90000) return;
    const fill = (el, v) => { el.focus(); el.value = v; ['input', 'change'].forEach((t) => el.dispatchEvent(new Event(t, { bubbles: true }))); };
    (async () => {
      let u = null, pw = null, b = null;
      for (let k = 0; k < 50 && !(u && pw); k++) {
        u = document.getElementById('Username') || document.querySelector('input[name*="user" i], input[type="text"]');
        pw = document.getElementById('txtPassword') || document.querySelector('input[type="password"]');
        if (!(u && pw)) await new Promise((r) => setTimeout(r, 300));
      }
      if (!u || !pw) return;
      b = document.getElementById('button') || document.querySelector('button[type="submit"], input[type="submit"]');
      GM_setValue('cdkskall.caTry.v1', Date.now());
      fill(u, ca.user); fill(pw, ca.pass);
      if (b) b.click();
    })();
    return;
  }

  // Trang HIS có nhiều frame → chỉ chạy bot ở cửa sổ trên cùng (nó đọc được các iframe cùng origin)
  if (window.top !== window.self) return;

  /* =====================================================================
   *  TIỆN ÍCH
   * ===================================================================== */
  let running = false, stopFlag = false;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const norm = (s) => (s || '').replace(/\s+/g, ' ').trim().toLowerCase();

  // Lấy document hiện tại + mọi iframe cùng origin (đệ quy)
  function allDocs(root = document, acc = []) {
    acc.push(root);
    root.querySelectorAll('iframe, frame').forEach((f) => {
      try { if (f.contentDocument) allDocs(f.contentDocument, acc); } catch (_) { /* khác origin */ }
    });
    return acc;
  }

  function visible(el) {
    if (!el) return false;
    const w = el.ownerDocument.defaultView;
    const s = w.getComputedStyle(el);
    return s.display !== 'none' && s.visibility !== 'hidden' && s.opacity !== '0' &&
           (el.offsetWidth > 0 || el.offsetHeight > 0 || el.getClientRects().length > 0);
  }

  function qs(selector, scope) {
    if (scope) return scope.querySelector(selector);
    for (const d of allDocs()) {
      const el = d.querySelector(selector);
      if (el) return el;
    }
    return null;
  }

  // Nội dung hộp thoại alertify đang hiện (để log biết hệ thống báo gì)
  // Nút OK alertify ĐANG HIỆN ở bất kỳ khung nào (trang chính và mỗi popup đều có #alertify-ok riêng,
  // nút đầu tiên tìm thấy thường là nút ẩn → phải duyệt hết và lấy nút đang hiện)
  function visibleConfirm(sel = CONFIG.confirmSelector) {
    for (const d of allDocs()) {
      for (const b of d.querySelectorAll(sel)) {
        if (visible(b) && !b.closest('.alertify-hidden')) return b;
      }
    }
    return null;
  }
  let lastAutoConfirmAt = 0;
  let lastAlert = { text: '', at: 0 };   // nội dung hộp thoại vừa được tự bấm OK (để biết HIS báo "thành công")   // lần cuối tự bấm OK (để bước 'confirm' biết hộp thoại đã được bấm)

  function alertText() {
    try {
      const b = visibleConfirm();
      const d = b ? b.ownerDocument : document;
      const m = d.querySelector('.alertify-message');
      return m ? norm(m.textContent).slice(0, 80) : '';
    } catch (_) { return ''; }
  }

  const CLICKABLE = 'button, a, input[type=button], input[type=submit], span, div, li, td';
  function byText(texts, scope) {
    const list = (Array.isArray(texts) ? texts : [texts]).map(norm);
    const docs = scope ? [scope.ownerDocument || scope] : allDocs();
    for (const d of docs) {
      const root = scope && scope.querySelectorAll ? scope : d;
      const nodes = root.querySelectorAll(CLICKABLE);
      // ưu tiên phần tử nhỏ nhất (lá) khớp chữ và đang hiển thị
      let best = null;
      for (const n of nodes) {
        const t = norm(n.value || n.textContent);
        if (!t || !visible(n)) continue;
        if (list.some((x) => t === x || (t.includes(x) && t.length <= x.length + 6))) {
          if (!best || n.textContent.length < best.textContent.length) best = n;
        }
      }
      if (best) return best;
    }
    return null;
  }

  async function waitUntil(fn, timeout = CONFIG.timeout, label = '') {
    const t0 = Date.now();
    while (Date.now() - t0 < timeout) {
      if (stopFlag) throw new Error('Đã dừng');
      const v = fn();
      if (v) return v;
      await sleep(70);
    }
    throw new Error('Hết thời gian chờ ' + label);
  }

  function clickEl(el) {
    el.scrollIntoView({ block: 'center' });
    ['mousedown', 'mouseup', 'click'].forEach((t) =>
      el.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, view: el.ownerDocument.defaultView })));
  }

  function setValue(el, value) {
    const w = el.ownerDocument.defaultView;
    const proto = el instanceof w.HTMLTextAreaElement ? w.HTMLTextAreaElement.prototype
                : el instanceof w.HTMLSelectElement   ? w.HTMLSelectElement.prototype
                : w.HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value);
    ['input', 'change', 'blur'].forEach((t) => el.dispatchEvent(new w.Event(t, { bubbles: true })));
  }

  /* =====================================================================
   *  NÚT "COPD": ô chữ nhật nền vàng chữ đỏ, kích thước vừa chữ, KÉO THẢ được (nhớ vị trí)
   *    • Chuột TRÁI  = chạy toàn bộ các bước (nhấn giữ rồi kéo = dời nút, không chạy)
   *    • Chuột PHẢI  = mở / đóng bảng cài đặt (ô tick, 3 ô nhập tay, Dừng, Copy log)
   *  Rê chuột lên nút để xem dòng trạng thái mới nhất.
   * ===================================================================== */
  const PANEL_TITLE = 'Chỉ Định KSK Tự Động';
  let PANEL_LABEL = PANEL_TITLE;      // tên nút đang chạy (dùng trong log tạm dừng)
  let activeIdx = -1;                 // profile đang chạy / vừa chạy
  // Vị trí mặc định lần đầu (px). Sau đó dùng vị trí bạn kéo tới (lưu lại).
  const PANEL_POS_DEFAULT = { left: 463, top: 560 };
  const savedPos = GM_getValue('copd_pos', PANEL_POS_DEFAULT);

  const panel = document.createElement('div');   // "panel" = khung 6 nút + bảng cài đặt
  panel.style.cssText = 'position:fixed;z-index:2147483647;left:0;top:0;width:0;height:0';
  panel.innerHTML = `
    <div id="ad-btn" title="Bấm 1 nút để chạy • Kéo tiêu đề/khung để dời • Chuột phải: cài đặt" style="position:fixed;left:${savedPos.left}px;top:${savedPos.top}px;
      box-sizing:border-box;padding:4px;white-space:nowrap;display:flex;flex-direction:column;gap:3px;
      background:#ffeb3b;color:#d50000;border:2px solid #d50000;font:bold 14px/1.2 Arial,sans-serif;user-select:none;
      box-shadow:0 2px 6px rgba(0,0,0,.35)">
      <div id="ad-head" style="text-align:center;cursor:move;padding:2px 6px;border-bottom:1px solid #d50000">${PANEL_TITLE}</div>
      ${PROFILES.map((p, i) => `<div class="ad-pbtn" data-i="${i}" style="padding:4px 10px;border:1px solid #d50000;background:#ffeb3b;cursor:pointer">${p.name}</div>`).join('')}
    </div>
    <div id="ad-menu" style="display:none;position:fixed;left:0;top:0;width:360px;max-height:92vh;overflow-y:auto;
      box-sizing:border-box;padding:6px 8px;background:#ffeb3b;color:#d50000;border:2px solid #d50000;font:12px/1.4 Arial,sans-serif;
      box-shadow:0 2px 8px rgba(0,0,0,.4)">
      <div style="font-weight:bold;margin-bottom:4px">${PANEL_TITLE} – cài đặt (v${SCRIPT_VERSION})</div>
      <label style="display:block;font-weight:bold;cursor:pointer"><input type="checkbox" id="ad-autosign"> Tự xác nhận ký CA (#btnConfirm)</label>
      <label style="display:none"><input type="checkbox" id="ad-autoprint"> Tự in PDF (đã tắt)</label>
      <div style="margin-top:2px">Tự in PDF: TẮT (in bằng tay)</div>
      <div style="margin-top:6px;font-weight:bold">🔑 Tài khoản ký CA (tự điền khi ký):</div>
      <div style="display:flex;gap:4px;margin-top:3px">
        <input id="ad-ca-user" placeholder="Tài khoản CA" autocomplete="off" style="${inCss()};width:42%">
        <input id="ad-ca-pass" type="password" placeholder="Mật khẩu CA" autocomplete="new-password" style="${inCss()};width:42%">
        <button id="ad-ca-save" style="${btnCss()};margin-right:0;padding:2px 6px">Lưu</button>
      </div>
      <div style="font-size:11px;margin-top:1px">Mật khẩu lưu dạng chữ thường trong Tampermonkey của máy này. Để trống mật khẩu = chỉ điền tài khoản, bạn tự gõ mật khẩu.</div>
      <div style="margin-top:6px;font-weight:bold">🧪 Cách chỉ định (sau nút Chỉ định CLS):</div>
      <label style="display:block;cursor:pointer"><input type="radio" name="ad-mode" value="m4"> Theo Mẫu 4 (Phiếu mẫu → mẫu số 4)</label>
      <label style="display:block;cursor:pointer"><input type="radio" name="ad-mode" value="cls"> Tự chọn CLS (tick dịch vụ bên dưới)</label>
      <div id="ad-cls" style="display:none"></div>
      <div style="margin-top:6px">
        <button id="ad-stop" style="${btnCss()}">■ Dừng</button>
        <button id="ad-copy" style="${btnCss()}">⧉ Copy log</button>
      </div>
    </div>`;
  function inCss() {
    return 'width:30%;min-width:0;box-sizing:border-box;background:#fffde7;color:#d50000;border:1px solid #d50000;padding:2px 4px;font-weight:bold';
  }
  function btnCss() {
    return 'background:#ffeb3b;color:#d50000;border:1px solid #d50000;padding:2px 10px;margin-right:4px;cursor:pointer;font-weight:bold';
  }
  document.body.appendChild(panel);
  panel.querySelector('#ad-btn').style.display = 'none';   // trong KSK Auto: không hiện khung nút riêng, chạy từ các hàng Lựa chọn

  const runBtn = panel.querySelector('#ad-btn');
  const menu = panel.querySelector('#ad-menu');
  // ---- Tạm dừng / chạy tiếp bằng phím vật lý ----
  let paused = false, pauseKey = '';
  const keyDocs = new WeakSet();
  function onResumeKey(e) {
    if (!paused) return;
    if (e.key !== pauseKey && e.code !== pauseKey) return;
    e.preventDefault(); e.stopPropagation();
    paused = false;
  }
  // Nghe phím ở trang chính và mọi popup (iframe) – con trỏ đang ở khung nào cũng nhận
  function attachKeys() {
    for (const d of allDocs()) {
      if (keyDocs.has(d)) continue;
      keyDocs.add(d);
      try { d.addEventListener('keydown', onResumeKey, true); } catch (_) { /* bỏ qua */ }
    }
  }
  attachKeys();
  setInterval(() => { if (running || paused) attachKeys(); }, 800);

  const logLines = [];   // log không hiện trên màn hình nữa; vẫn giữ để "Copy log" và xem trong Console (F12)
  let lastLogLine = '';

  // Trạng thái hiện trên nút: idle | run | ok | err
  let stateTimer = null;
  function setState(st) {
    clearTimeout(stateTimer);
    const map = { idle: ['', '#ffeb3b'], run: [' ⏳', '#ffd54f'], ok: [' ✔', '#c5e1a5'],
                  err: [' ✖', '#ffccbc'], pause: [' ⏸ ' + (pauseKey || CONFIG.resumeKey), '#c8e6c9'] };
    const [suf, bg] = map[st] || map.idle;
    panel.querySelectorAll('.ad-pbtn').forEach((el) => {
      const i = Number(el.dataset.i);
      const on = i === activeIdx && st !== 'idle';
      el.textContent = PROFILES[i].name + (on ? suf : '');
      el.style.background = on ? bg : '#ffeb3b';
      el.style.opacity = running && i !== activeIdx ? '0.5' : '1';
      el.style.cursor = running ? (i === activeIdx ? (st === 'pause' ? 'pointer' : 'progress') : 'not-allowed') : 'pointer';
    });
    try { if (typeof window.__cdkskAllOnState === 'function') window.__cdkskAllOnState(activeIdx, st, pauseKey || CONFIG.resumeKey, running); } catch (_) { /* bỏ qua */ }
    if (st === 'ok' || st === 'err') stateTimer = setTimeout(() => setState('idle'), st === 'ok' ? 3000 : 8000);
  }

  // Giữ nút trong màn hình (khi đổi cỡ cửa sổ / vị trí lưu cũ nằm ngoài)
  function clampBtn() {
    const maxL = Math.max(0, window.innerWidth - runBtn.offsetWidth);
    const maxT = Math.max(0, window.innerHeight - runBtn.offsetHeight);
    runBtn.style.left = Math.min(Math.max(0, runBtn.offsetLeft), maxL) + 'px';
    runBtn.style.top = Math.min(Math.max(0, runBtn.offsetTop), maxT) + 'px';
  }
  clampBtn();
  window.addEventListener('resize', () => { clampBtn(); if (menu.style.display !== 'none') placeMenu(); });

  // Bảng cài đặt hiện ngay dưới nút (không đủ chỗ thì hiện phía trên)
  function placeMenu() {
    const r = runBtn.getBoundingClientRect();
    const h = menu.offsetHeight || 180, w = menu.offsetWidth || 300;
    const top = r.bottom + 4 + h > window.innerHeight ? Math.max(0, r.top - 4 - h) : r.bottom + 4;
    menu.style.left = Math.max(0, Math.min(r.left, window.innerWidth - w)) + 'px';
    menu.style.top = top + 'px';
  }

  // Kéo thả: nhấn giữ chuột trái và di chuyển > 4px = kéo (không chạy); thả ra thì lưu vị trí
  let drag = null, suppressClick = false;
  runBtn.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    drag = { x: e.clientX, y: e.clientY, l: runBtn.offsetLeft, t: runBtn.offsetTop, moved: false };
    e.preventDefault();
  });
  document.addEventListener('mousemove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.abs(dx) + Math.abs(dy) < 5) return;
    drag.moved = true;
    runBtn.style.left = (drag.l + dx) + 'px';
    runBtn.style.top = (drag.t + dy) + 'px';
    runBtn.style.cursor = 'move';
    if (menu.style.display !== 'none') placeMenu();
  });
  document.addEventListener('mouseup', () => {
    if (!drag) return;
    if (drag.moved) {
      clampBtn();
      GM_setValue('copd_pos', { left: runBtn.offsetLeft, top: runBtn.offsetTop });
      suppressClick = true;   // thả sau khi kéo thì không tính là bấm chạy
      runBtn.style.cursor = running ? 'progress' : 'pointer';
    }
    drag = null;
  });

  // Chuột trái lên 1 nút = chạy profile đó; chuột phải = bật/tắt bảng cài đặt
  runBtn.addEventListener('click', (e) => {
    e.preventDefault(); e.stopPropagation();
    if (suppressClick) { suppressClick = false; return; }
    menu.style.display = 'none';
    const btn = e.target.closest && e.target.closest('.ad-pbtn');
    if (!btn) return;                              // bấm vào tiêu đề: không chạy
    const i = Number(btn.dataset.i);
    if (paused) {                                  // đang tạm dừng: chỉ nút đang chạy mới chạy tiếp
      if (i === activeIdx) paused = false;
      else log('⚠ Đang tạm dừng ở "' + PROFILES[activeIdx].name + '" → bấm nút đó hoặc ' + (pauseKey || CONFIG.resumeKey) + ' để chạy tiếp');
      return;
    }
    if (running) { log('⚠ Đang chạy "' + PROFILES[activeIdx].name + '" – chờ xong hoặc bấm Dừng'); return; }
    activeIdx = i;
    PANEL_LABEL = PROFILES[i].name;
    CONFIG.popups = PROFILES[i].popups;
    CONFIG.print.enabled = !!PROFILES[i].print;   // chỉ nút có in tự động (Đơn thuốc huyết áp) mới bật móc in
    syncPrintAttr();
    log('▶ Chạy: ' + PROFILES[i].name + (PROFILES[i].print ? ' (tự in PDF: theo ô tick)' : ''));
    runAll().finally(() => { CONFIG.print.enabled = false; syncPrintAttr(); });
  });
  runBtn.addEventListener('contextmenu', (e) => {
    e.preventDefault(); e.stopPropagation();
    if (menu.style.display === 'none') { menu.style.display = 'block'; placeMenu(); }
    else menu.style.display = 'none';
  });
  // Bấm ra ngoài thì đóng bảng cài đặt
  document.addEventListener('mousedown', (e) => {
    if (menu.style.display !== 'none' && !panel.contains(e.target)) menu.style.display = 'none';
  }, true);

  // Không cho phím gõ trong panel kích hoạt phím tắt của trang HIS
  panel.addEventListener('keydown', (e) => e.stopPropagation());

  // Ô tick "Tự in PDF": nhớ lựa chọn (mặc định BẬT)
  const autoPrintBox = panel.querySelector('#ad-autoprint');
  autoPrintBox.checked = !!GM_getValue('autoprint_v1', true);
  autoPrintBox.onchange = () => {
    GM_setValue('autoprint_v1', autoPrintBox.checked);
    syncPrintAttr();
    log('Tự in PDF: ' + (autoPrintBox.checked ? 'BẬT' : 'TẮT'));
  };

  // Ô tick "Tự xác nhận ký CA": nhớ lựa chọn (mặc định BẬT: script tự bấm Xác nhận; bỏ tick nếu muốn tự xác nhận bằng tay)
  const autoSignBox = panel.querySelector('#ad-autosign');
  autoSignBox.checked = !!GM_getValue('autosign_v2', true);
  autoSignBox.onchange = () => {
    GM_setValue('autosign_v2', autoSignBox.checked);
    log('Tự xác nhận ký CA: ' + (autoSignBox.checked ? 'BẬT' : 'TẮT'));
  };

  // ---- 1.2.0: Tài khoản ký CA ----
  {
    const cu = panel.querySelector('#ad-ca-user'), cp = panel.querySelector('#ad-ca-pass');
    const ca = getCA(); cu.value = ca.user; cp.value = ca.pass;
    panel.querySelector('#ad-ca-save').onclick = () => {
      GM_setValue(KEY_CA, JSON.stringify({ user: cu.value.trim(), pass: cp.value }));
      log('🔑 Đã lưu tài khoản CA' + (cu.value.trim() ? ' "' + cu.value.trim() + '"' : ' (trống)') + (cp.value ? ' + mật khẩu' : ' (không lưu mật khẩu)'));
    };
  }
  // ---- 1.2.0: Cách chỉ định (Theo Mẫu 4 / Tự chọn CLS) + danh sách tick dịch vụ ----
  function renderCls() {
    const box = menu.querySelector('#ad-cls');
    const on = getMode() === 'cls';
    box.style.display = on ? 'block' : 'none';
    box.innerHTML = '';
    if (!on) return;
    const el = (tag, css, txt) => { const e = document.createElement(tag); if (css) e.style.cssText = css; if (txt != null) e.textContent = txt; return e; };
    const list = el('div', 'max-height:260px;overflow-y:auto;border:1px solid #d50000;background:#fffde7;padding:2px 4px;margin:2px 0');
    const cur = new Set(clsCodes());
    const boxes = [];
    const count = el('div', 'font-weight:bold;margin-top:2px');
    const save = () => {
      const codes = boxes.filter((b) => b.cb.checked).map((b) => b.c);
      GM_setValue(KEY_CLS, JSON.stringify(codes));
      count.textContent = 'Đang tick ' + codes.length + ' dịch vụ' + (codes.length ? '' : ' – chưa tick thì không chạy');
    };
    let lastGroup = '';
    CLS_LIST.forEach(([c, name]) => {
      const g = /^CDHA/i.test(c) ? 'CĐHA và TDCN' : 'Xét nghiệm';
      if (g !== lastGroup) { list.appendChild(el('div', 'font-weight:bold;border-bottom:1px solid #d50000;margin-top:3px', g)); lastGroup = g; }
      const row = el('label', 'display:flex;align-items:flex-start;gap:4px;cursor:pointer;font-weight:normal');
      const cb = el('input'); cb.type = 'checkbox'; cb.checked = cur.has(c); cb.style.marginTop = '2px';
      cb.onchange = save;
      row.append(cb, el('span', 'flex:1', name)); list.appendChild(row);
      boxes.push({ c, cb, g });
    });
    const bar = el('div', '');
    const mkb = (txt, fn) => { const b = el('button', btnCss() + ';margin-top:3px', txt); b.onclick = () => { fn(); save(); }; return b; };
    bar.append(mkb('Chọn hết XN', () => boxes.forEach((b) => { if (b.g === 'Xét nghiệm') b.cb.checked = true; })),
               mkb('Bỏ hết', () => boxes.forEach((b) => { b.cb.checked = false; })));
    box.append(list, bar, count);
    save();
  }
  menu.querySelectorAll('input[name="ad-mode"]').forEach((r) => {
    r.checked = r.value === getMode();
    r.onchange = () => {
      if (!r.checked) return;
      GM_setValue(KEY_MODE, r.value);
      log('🧪 Cách chỉ định: ' + (r.value === 'cls' ? 'Tự chọn CLS (' + clsCodes().length + ' dịch vụ)' : 'Theo Mẫu 4'));
      renderCls();
    };
  });
  renderCls();

  // ---- 3 ô nhập tay trên panel ----
  function panelVal(key) {
    const e = panel.querySelector('#ad-p-' + key);
    return e ? e.value.trim().replace(',', '.') : '';
  }
  // Giá trị thực dùng cho 1 bước: ô panel (nếu có nhập) thay cho mặc định
  function effective(step) {
    if (step.panel) {
      const v = panelVal(step.panel);
      if (v) return { value: v, forced: true };
    }
    return { value: step.value, forced: false };
  }
  // Kiểm tra số nhập tay hợp lý trước khi chạy (chống gõ nhầm)
  function validatePanel() {
    const cn = panelVal('cannang'), hh = panelVal('hah'), hl = panelVal('hal');
    const isNum = (v) => /^\d+(\.\d+)?$/.test(v);
    const rules = [['Cân nặng', cn, 2, 300], ['HA trên', hh, 50, 300], ['HA dưới', hl, 30, 200]];
    for (const [name, v, min, max] of rules) {
      if (!v) continue;
      if (!isNum(v)) return name + ' phải là số';
      if (Number(v) < min || Number(v) > max) return name + ' ngoài khoảng hợp lý (' + min + '–' + max + ')';
    }
    if (hh && hl && Number(hh) <= Number(hl)) return 'HA trên phải lớn hơn HA dưới';
    return '';
  }
  // Xoá 3 ô sau khi điền xong để bệnh nhân sau không bị dùng nhầm số cũ
  function clearPanelInputs() {
    let had = false;
    ['cannang', 'hah', 'hal'].forEach((k) => {
      const e = panel.querySelector('#ad-p-' + k);
      if (e && e.value) { had = true; e.value = ''; }
    });
    if (had) log('  đã xoá 3 ô nhập tay (tránh dùng nhầm cho bệnh nhân sau)');
  }
  function log(msg) {
    const t = new Date().toLocaleTimeString('vi-VN');
    lastLogLine = `[${t}] ${msg}`;
    logLines.push(lastLogLine);
    if (logLines.length > 400) logLines.splice(0, logLines.length - 400);
    runBtn.title = lastLogLine + '\n(Chuột trái: chạy • Chuột phải: cài đặt)';
    console.log('[' + SCRIPT_ID + ']', msg);
  }


  /* =====================================================================
   *  THỰC THI
   * ===================================================================== */
  // ---- Ô mã bệnh dạng gợi ý (combo): gõ mã → chờ gợi ý → Enter để lấy tên bệnh ----
  function typeInto(el, value) {          // gõ mà KHÔNG blur/change để danh sách gợi ý không bị đóng
    const w = el.ownerDocument.defaultView;
    el.focus();
    Object.getOwnPropertyDescriptor(w.HTMLInputElement.prototype, 'value').set.call(el, value);
    el.dispatchEvent(new w.Event('input', { bubbles: true }));
    const last = value.slice(-1);
    ['keydown', 'keypress', 'keyup'].forEach((t) =>
      el.dispatchEvent(new w.KeyboardEvent(t, { key: last, bubbles: true, cancelable: true })));
  }
  function pressEnter(el) {
    const w = el.ownerDocument.defaultView;
    ['keydown', 'keypress', 'keyup'].forEach((t) =>
      el.dispatchEvent(new w.KeyboardEvent(t, { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true })));
  }
  // Tìm dòng gợi ý (có chữ mã bệnh) đang hiện ngay bên dưới ô nhập
  function findSuggestion(el, code) {
    const r = el.getBoundingClientRect();
    const needle = code.toLowerCase();
    for (const n of el.ownerDocument.querySelectorAll('li, tr, td, a, div, span')) {
      if (n === el || n.contains(el) || !visible(n)) continue;
      const t = (n.textContent || '').trim();
      if (!t || t.length > 300 || !t.toLowerCase().includes(needle)) continue;
      const nr = n.getBoundingClientRect();
      if (nr.top >= r.bottom - 6 && nr.top - r.bottom < 400) return n;
    }
    return null;
  }

  function findSuggestionExact(el, code) {
    const r = el.getBoundingClientRect();
    const re = new RegExp('^\\s*' + code.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![.\\d])', 'i');   // I10 khớp "I10 - Tăng…", "I10Tăng…"; không khớp I10.0, I100
    const near = (n) => { const nr = n.getBoundingClientRect(); return (nr.top >= r.bottom - 6 && nr.top - r.bottom < 400) || (nr.bottom <= r.top + 6 && r.top - nr.bottom < 400); };
    for (const sel of ['li', 'tr', 'a, td, div, span']) {
      for (const n of el.ownerDocument.querySelectorAll(sel)) {
        if (n === el || n.contains(el) || !visible(n)) continue;
        const t = (n.textContent || '').trim();
        if (!t || t.length > 300 || !re.test(t)) continue;
        if (near(n)) return n;
      }
    }
    return null;
  }
  function pressKey(el, key, keyCode) {
    const w = el.ownerDocument.defaultView;
    ['keydown', 'keypress', 'keyup'].forEach((t) =>
      el.dispatchEvent(new w.KeyboardEvent(t, { key, code: key, keyCode, which: keyCode, bubbles: true, cancelable: true })));
  }
  async function runComboRobust(step, el, nameEl, hidEl, oldCode, oldName, want) {
    const ok = () => {
      const code = String(el.value || '').trim().toLowerCase(), w = want.toLowerCase();
      const hidOk = hidEl && hidEl.value.trim().toLowerCase() === w;
      const nameOk = nameEl && nameEl.value.trim() && (nameEl.value !== oldName || oldCode.trim().toLowerCase() === w);
      return (code === w || hidOk) && (nameEl ? nameOk : true);
    };
    const tries = 1 + (step.retry == null ? 1 : step.retry);
    const methods = [
      ['Enter', async () => { pressEnter(el); }],
      ['↓ rồi Enter', async () => { pressKey(el, 'ArrowDown', 40); await sleep(250); pressEnter(el); }],
      ['bấm chuột vào gợi ý', async (sug) => { clickEl(sug); const a = sug.querySelector('a, td'); if (a) clickEl(a); }],
    ];
    for (let k = 1; k <= tries; k++) {
      for (const [mname, act] of methods) {
        if (k > 1 || mname !== 'Enter') { setValue(el, ''); await sleep(300); }
        typeInto(el, want);
        let sug = null;
        try { sug = await waitUntil(() => findSuggestionExact(el, want), step.suggestTimeout || 10000, 'gợi ý ' + want); }
        catch (e) { if (stopFlag) throw e; sug = null; }
        if (!sug) { log('  ⚠ lần ' + k + ': không thấy gợi ý đúng mã ' + want + ' (đã chờ ' + Math.round((step.suggestTimeout || 10000) / 1000) + ' giây)'); break; }
        log('  lần ' + k + ': thấy gợi ý "' + norm(sug.textContent).slice(0, 70) + '" → ' + mname);
        await act(sug);
        try { await waitUntil(ok, 3000, 'tên bệnh'); }
        catch (e) { if (stopFlag) throw e; log('  ⚠ ' + mname + ': tên bệnh chưa đổi'); continue; }
        log('  ✔ ' + step.selector + ': "' + oldCode + '" → "' + el.value + '"' +
            (nameEl ? ' | tên: "' + nameEl.value + '"' : '') + (hidEl ? ' | ' + step.hidSelector + '="' + hidEl.value + '"' : ''));
        if (step.mark) { el.style.outline = '2px solid #ff9800'; if (nameEl) nameEl.style.outline = '2px solid #ff9800'; }
        return;
      }
    }
    if (step.required) {
      el.style.outline = '3px solid #d50000';
      throw new Error('không nhập được ' + want + ' vào ' + (step.label ? step.label + ' ' : '') + step.selector + ' – nhập tay rồi chạy lại');
    }
    log('  ⚠ không nhập được ' + want + ' → khôi phục mã cũ "' + oldCode + '"');
    setValue(el, oldCode);
  }

  async function runCombo(step, scope) {
    const el = await waitUntil(() => qs(step.selector, scope), CONFIG.timeout, step.selector);
    if (el.ownerDocument === document) throw new Error('Ô ' + step.selector + ' nằm ở trang chủ, không phải popup');
    const nameEl = step.nameSelector ? qs(step.nameSelector, scope) : null;
    const hidEl = step.hidSelector ? qs(step.hidSelector, scope) : null;
    const oldCode = el.value, oldName = nameEl ? nameEl.value : '';
    const want = String(step.value).trim();

    if (oldCode.trim().toLowerCase() === want.toLowerCase() && (!nameEl || oldName.trim())) {
      log('  ' + step.selector + ' đã là ' + want + ', bỏ qua');
      return;
    }
    if (step.overwrite !== true && oldCode.trim() !== '') {
      log('  bỏ qua (đã có mã): ' + step.selector + ' = "' + oldCode + '"');
      return;
    }
    if (step.robust) return runComboRobust(step, el, nameEl, hidEl, oldCode, oldName, want);   // Cả lưới 1.0.0: nhập chắc chắn (từ P104/P105)

    typeInto(el, want);
    log('  đã gõ mã ' + want + ', chờ tên bệnh xuất hiện…');
    let sug = null;
    try { sug = await waitUntil(() => findSuggestion(el, want), step.suggestTimeout || 5000, 'gợi ý ' + want); }
    catch (_) { sug = null; }
    if (!sug) {
      log('  ⚠ không thấy gợi ý cho ' + want + ' → khôi phục mã cũ "' + oldCode + '" (tránh lệch mã/tên)');
      setValue(el, oldCode);
      return;
    }
    log('  thấy gợi ý: "' + norm(sug.textContent).slice(0, 70) + '" → bấm Enter');
    pressEnter(el);

    try {
      await waitUntil(() =>
        (nameEl && nameEl.value.trim() && nameEl.value !== oldName) ||
        (hidEl && hidEl.value.trim().toLowerCase() === want.toLowerCase()), 3000, 'tên bệnh');
    } catch (_) {
      log('  ⚠ đã Enter nhưng tên bệnh chưa đổi → khôi phục mã cũ "' + oldCode + '"');
      setValue(el, oldCode);
      return;
    }
    log('  ✔ ' + step.selector + ': "' + oldCode + '" → "' + el.value + '"' +
        (nameEl ? ' | tên: "' + nameEl.value + '"' : '') +
        (hidEl ? ' | ' + step.hidSelector + '="' + hidEl.value + '"' : ''));
    if (step.mark) { el.style.outline = '2px solid #ff9800'; if (nameEl) nameEl.style.outline = '2px solid #ff9800'; }
  }

  // Lấy document của một popup khác (theo id / địa chỉ trang), chờ tải xong
  // Popup (iframe) vừa mở ra ở bước có discover: true gần nhất → dùng khi chưa biết ID cố định của popup
  let lastDiscovered = null;
  const discoveredAlive = () => (lastDiscovered && lastDiscovered.isConnected && visible(lastDiscovered) ? lastDiscovered : null);

  async function popupDoc(spec) {
    const name = spec.discovered ? 'vừa mở (bước dò trước)' : (spec.id || spec.srcMatch);
    const f = await waitUntil(() => (spec.discovered ? discoveredAlive() : findPopup(spec)), spec.timeout || CONFIG.timeout * 2, 'popup ' + name);
    if (f.tagName !== 'IFRAME') return f;
    return waitUntil(() => {
      const x = f.contentDocument;
      return x && x.readyState === 'complete' && x.body && x.body.querySelector('table, input, button') ? x : null;
    }, CONFIG.timeout * 2, 'nội dung popup ' + name);
  }

  /* ===================== 1.2.0: TỰ ĐIỀN TÀI KHOẢN CA (popup CA của HIS) ===================== */
  const caFilled = new WeakSet();
  function fillCaDoc(d) {
    if (caFilled.has(d)) return;
    const ca = getCA();
    if (!ca.user && !ca.pass) return;
    const vis = (sel) => [...d.querySelectorAll(sel)].find((e) => visible(e));
    const pw = (d.getElementById('password') && visible(d.getElementById('password')) ? d.getElementById('password') : null) || vis('input[type=password]');
    if (!pw) return;   // popup chưa có ô mật khẩu (đang tải)
    caFilled.add(d);
    const un = (d.getElementById('username') && visible(d.getElementById('username')) ? d.getElementById('username') : null) ||
               vis('input[type=text][id*="user" i], input[type=text][name*="user" i]');
    if (un && ca.user && !String(un.value || '').trim()) { un.focus(); setValue(un, ca.user); }
    if (ca.pass && !String(pw.value || '').trim()) { pw.focus(); setValue(pw, ca.pass); }
    log('  🔑 đã điền ' + (un && ca.user ? 'tài khoản' : '') + (un && ca.user && ca.pass ? ' + ' : '') + (ca.pass ? 'mật khẩu' : '') + ' CA vào popup ký' + (ca.pass ? '' : ' – bạn tự gõ mật khẩu'));
  }

  /* ===================== 1.2.0: MỞ PHIẾU KSK TRÊN 18 TUỔI (Khác → Nhập KSK trên 18 tuổi) ===================== */
  async function openKsk() {
    const row = qs('#grdDSBenhNhan tr.jqgrow[aria-selected="true"], #grdDSBenhNhan tr.jqgrow.ui-state-highlight');
    if (!row) throw new Error('chưa chọn bệnh nhân – bấm vào tên bệnh nhân trên lưới rồi chạy lại');
    const toggle = await waitUntil(() => qsVisible(KSK_MENU.toggle) || qs(KSK_MENU.toggle), CONFIG.timeout, 'nút Khác (' + KSK_MENU.toggle + ')');
    const item = qs(KSK_MENU.item);
    if (!item) throw new Error('không thấy menu Khác → Nhập KSK trên 18 tuổi (' + KSK_MENU.item + ')');
    if (item.parentElement && item.parentElement.classList.contains('disabled')) throw new Error('mục "Nhập KSK trên 18 tuổi" đang bị khoá với bệnh nhân này');
    log('  [B1] Khác → Nhập KSK trên 18 tuổi');
    toggle.click();
    await sleep(300);
    item.click();
    await sleep(300);
    if (!findPopup(KSK_POPUP)) {   // menu con có thể chỉ nghe sự kiện jQuery → bấm thêm bằng jQuery của trang
      try { const w = item.ownerDocument.defaultView, pw = w.wrappedJSObject || (w === window ? unsafeWindow : w); if (pw.jQuery) pw.jQuery(item).trigger('click'); } catch (_) {}
    }
    try { const ok = await waitUntil(() => visibleConfirm(), 1200, 'hộp xác nhận'); if (!isDupWarn(alertText())) { log('  bấm OK' + (alertText() ? ': "' + alertText() + '"' : '')); clickEl(ok); } }
    catch (e) { if (stopFlag) throw e; }
  }

  /* ===================== 1.2.0: TỰ CHỌN CLS (cách làm của Phòng Khám 105) =====================
   * Tìm từng dịch vụ đã tick THEO MÃ trong lưới đang hiện của popup chỉ định (300 dòng/trang,
   * không thấy thì về trang đầu rồi lật từng trang tới hết). Thấy → BẤM 1 LẦN vào ô mã (cách HIS chọn dịch vụ),
   * không bấm ô tick, không bấm lần 2. Không thấy dịch vụ nào → báo thiếu, KHÔNG ký. */
  let clsMiss = '';   // dịch vụ không tìm thấy của lượt đang chạy (để danh sách đóng phiếu không lưu, sang người sau)
  function findClsRow(doc, code) {
    const want = code.toUpperCase();
    for (const tr of doc.querySelectorAll('table.ui-jqgrid-btable tr.jqgrow, table[id^="grd"] > tbody > tr[id]')) {
      if (!visible(tr)) continue;
      for (const td of tr.children) if ((td.textContent || '').trim().toUpperCase() === want) return tr;
    }
    return null;
  }
  async function gridPageSize(doc, gridId, want) {
    const sel = doc.querySelector('#pager_' + gridId + '_center select') || doc.querySelector('#pager_' + gridId + ' select.ui-pg-selbox');
    if (!sel) { log('  ⚠ không thấy ô chọn số dòng/trang của lưới #' + gridId); return; }
    const opts = [...sel.options].map((o) => o.value);
    const v = opts.includes(String(want)) ? String(want) : opts.slice().sort((a, b) => Number(b) - Number(a))[0];
    if (!v) return;
    if (sel.value === v) { log('  lưới #' + gridId + ': đã là ' + v + ' dòng/trang'); return; }
    const before = doc.querySelectorAll('#' + gridId + ' tr.jqgrow').length;
    setValue(sel, v);
    log('  lưới #' + gridId + ': chọn ' + v + ' dòng/trang' + (v !== String(want) ? ' (không có ' + want + ', lấy số lớn nhất)' : ''));
    try { await waitUntil(() => doc.querySelectorAll('#' + gridId + ' tr.jqgrow').length > before, 5000, 'lưới tải lại'); }
    catch (e) { if (stopFlag) throw e; }
    await sleep(300);
    log('  lưới #' + gridId + ': ' + doc.querySelectorAll('#' + gridId + ' tr.jqgrow').length + ' dòng');
  }
  function gridPageInfo(doc, gridId) {
    const inp = doc.querySelector('#pager_' + gridId + '_center input.ui-pg-input, #pager_' + gridId + ' input.ui-pg-input');
    const tot = doc.getElementById('sp_1_pager_' + gridId);
    return (inp ? inp.value : '?') + '/' + (tot ? tot.textContent.trim() : '?');
  }
  async function gridGoPage(doc, gridId, which) {   // which = 'first' | 'next'
    const icon = which === 'first' ? 'ui-icon-seek-first' : 'ui-icon-seek-next';
    let b = doc.getElementById(which + '_pager_' + gridId);
    if (!b) { const s = doc.querySelector('#pager_' + gridId + ' .' + icon); b = s ? (s.closest('td') || s) : null; }
    if (!b || b.classList.contains('ui-state-disabled')) return false;
    const sig = () => { const r = doc.querySelector('#' + gridId + ' tr.jqgrow'); return r ? r.id + '|' + (r.textContent || '').slice(0, 60) : ''; };
    const before = sig();
    clickEl(b);
    try { await waitUntil(() => sig() !== '' && sig() !== before, 6000, 'lưới #' + gridId + ' sang trang'); }
    catch (e) { if (stopFlag) throw e; log('  ⚠ lưới #' + gridId + ': bấm ' + (which === 'first' ? 'trang đầu' : 'trang sau') + ' nhưng lưới không đổi'); return false; }
    await sleep(300);
    return true;
  }
  async function findClsPaged(doc, gridId, code) {
    let tr = null;
    if (await gridGoPage(doc, gridId, 'first')) {
      log('  lưới #' + gridId + ': về trang đầu ' + gridPageInfo(doc, gridId));
      tr = findClsRow(doc, code); if (tr) return tr;
    }
    for (let k = 0; k < 30; k++) {
      if (!(await gridGoPage(doc, gridId, 'next'))) break;
      log('  lưới #' + gridId + ': sang trang ' + gridPageInfo(doc, gridId));
      tr = findClsRow(doc, code); if (tr) return tr;
    }
    return null;
  }
  async function runCls() {
    const codes = clsCodes();
    if (!codes.length) throw new Error('Tự chọn CLS: chưa tick dịch vụ nào – chuột phải nút ▶, tick ở mục 🧪 Cách chỉ định');
    const doc = await popupDoc({ discovered: true });
    const groups = [['Xét nghiệm', '#liXetNghiem > a', codes.filter((c) => !/^CDHA/i.test(c)), 'grdXetNghiem'],
                    ['CĐHA', '#liCDHA > a', codes.filter((c) => /^CDHA/i.test(c)), 'grdCDHA']];
    let ticked = 0, had = 0;
    for (const [gname, tabSel, list, gridId] of groups) {
      if (!list.length) continue;
      if (stopFlag) throw new Error('Đã dừng');
      const tab = await waitUntil(() => qs(tabSel, doc), CONFIG.timeout, 'tab ' + gname);
      clickEl(tab);
      log('  tab ' + gname + ': chọn ' + list.length + ' dịch vụ');
      await sleep(800);
      await gridPageSize(doc, gridId, 300);
      for (const code of list) {
        if (stopFlag) throw new Error('Đã dừng');
        const name = CLS_NAME[code] || code;
        let tr = findClsRow(doc, code);
        if (!tr) { try { tr = await waitUntil(() => findClsRow(doc, code), 3000, name); } catch (e) { if (stopFlag) throw e; } }
        if (!tr) tr = await findClsPaged(doc, gridId, code);   // lưới hơn 300 dòng → tìm qua trang 2, 3…
        if (!tr) {
          const rows = doc.querySelectorAll('#' + gridId + ' tr.jqgrow').length;
          const ps = doc.querySelector('#pager_' + gridId + '_center select');
          clsMiss = name + ' (' + code + ')';
          throw new Error('không thấy "' + name + '" (' + code + ') trong lưới ' + gname + ' (lưới có ' + rows + ' dòng, ' + (ps ? ps.value : '?') + ' dòng/trang, đã tìm hết các trang) – CHƯA ký');
        }
        const cb = tr.querySelector('input[type=checkbox]');
        const isSel = () => (cb && cb.checked) || tr.classList.contains('ui-state-highlight') || tr.getAttribute('aria-selected') === 'true';
        if (isSel()) { had++; log('  · đã có: ' + name); continue; }
        const codeCell = [...tr.children].find((td) => (td.textContent || '').trim().toUpperCase() === code.toUpperCase()) || tr;
        clickEl(codeCell);
        await sleep(800);   // chờ HIS xử lý xong rồi mới sang dịch vụ tiếp
        if (stopFlag) throw new Error('Đã dừng');   // vd HIS báo trùng chỉ định ngay khi chọn
        ticked++;
        log((isSel() ? '  ☑ ' : '  ⚠ đã bấm, chưa thấy dấu chọn – kiểm tra lại: ') + name + '  [dòng ' + tr.id + ' – lưới #' + (tr.closest('table') || {}).id + ']');
      }
    }
    log('  ✔ B9 Tự chọn CLS: đã bấm ' + ticked + (had ? ', đã có sẵn ' + had : '') + ' / ' + codes.length + ' dịch vụ');
  }

  // 1.2.0: đóng popup "Tạo phiếu chỉ định dịch vụ" bằng nút "Đóng" (#btnHuy) – không có thì bỏ qua
  async function closeDvPopup() {
    const f = findPopup({ id: DV_POPUP.id });
    if (!f) { log('  popup Tạo phiếu chỉ định dịch vụ đã đóng sẵn'); return; }
    const d = f.contentDocument;
    const b = d && [...d.querySelectorAll(DV_POPUP.closeSel)].find((x) => visible(x));
    if (!b) { log('  ⚠ không thấy nút Đóng ' + DV_POPUP.closeSel + ' trong popup chỉ định – đóng bằng nút X'); return; }
    log('  bấm ' + DV_POPUP.closeSel + ' "Đóng" popup Tạo phiếu chỉ định dịch vụ');
    clickEl(b);
    try { await waitUntil(() => !findPopup({ id: DV_POPUP.id }), 6000, 'popup chỉ định đóng'); log('  ✔ đã đóng popup chỉ định'); }
    catch (e) { if (stopFlag) throw e; log('  ⚠ đã bấm Đóng nhưng popup chỉ định chưa đóng (có thể đang có hộp hỏi)'); }
  }

  async function runStep(step, popup) {
    // step.in = { id, srcMatch }: làm việc trong popup khác (không phải popup Khám)
    if (step.in) popup = await popupDoc(step.in);
    switch (step.type) {
      case 'cls': await runCls(); break;
      case 'closeDV': await closeDvPopup(); break;
      case 'click': {
        const el = step.selector ? await waitUntil(() => (step.global ? qsVisible(step.selector) : qs(step.selector, popup)), CONFIG.timeout * (step.global ? 2 : 1), step.selector)
                                 : await waitUntil(() => byText(step.text, popup), CONFIG.timeout, step.text);
        clickEl(el);
        if (step.double) {   // nhấp đúp
          // Mặc định: 1 lần bấm (chọn dòng) + 1 sự kiện dblclick → trang chỉ nhận ĐÚNG 1 lần nhấp đúp.
          // (Bản cũ bấm 2 lần rồi mới dblclick: có trang tính 2 lần bấm nhanh là 1 nhấp đúp + dblclick là lần nữa
          //  → chọn mẫu 2 lần.) Muốn kiểu cũ: double: 'legacy'.
          if (step.double === 'legacy') clickEl(el);
          const w = el.ownerDocument.defaultView;
          el.dispatchEvent(new w.MouseEvent('dblclick', { bubbles: true, cancelable: true, detail: 2, view: w }));
          log('  nhấp đúp ' + (step.selector || step.text));
        }
        break;
      }
      case 'input':
      case 'select': {
        const el = await waitUntil(() => qs(step.selector, popup), CONFIG.timeout, step.selector);
        // MẶC ĐỊNH chỉ điền ô đang TRỐNG; muốn đè dữ liệu có sẵn thì khai báo overwrite: true
        const eff = effective(step);   // ô panel (nếu có nhập) thay cho giá trị mặc định
        if (!eff.forced && String(eff.value) === '') break;   // không có mặc định và không nhập ở panel → bỏ qua
        if (!eff.forced && step.overwrite !== true && String(el.value || '').trim() !== '') { log('  bỏ qua (đã có dữ liệu): ' + step.selector); break; }
        // Chốt chặn: ô phải nằm TRONG iframe popup, không phải trang chủ
        if (el.ownerDocument === document) throw new Error('Ô ' + step.selector + ' nằm ở trang chủ, không phải popup');
        const before = el.value;
        el.focus(); setValue(el, eff.value);
        await sleep(50);
        if (el.value !== String(eff.value)) {   // trang có thể xoá/ghi đè lại → điền lần nữa
          log('  ' + step.selector + ' bị ghi đè thành "' + el.value + '", điền lại');
          setValue(el, eff.value);
        }
        log('  ' + step.selector + ': "' + before + '" → "' + el.value + '"');
        if (step.mark) el.style.outline = '2px solid #ff9800';   // viền cam = giá trị mặc định, cần kiểm tra
        break;
      }
      case 'check': {
        const el = await waitUntil(() => qs(step.selector, popup), CONFIG.timeout, step.selector);
        if (el.checked !== !!step.value) clickEl(el); break;
      }
      case 'combo':    await runCombo(step, popup); break;
      case 'comboMulti': {   // nhập NHIỀU mã ICD vào cùng 1 ô gợi ý (bệnh kèm theo): gõ mã → chờ gợi ý → Enter, lần lượt
        const el = await waitUntil(() => qs(step.selector, popup), CONFIG.timeout, step.selector);
        if (el.ownerDocument === document) throw new Error('Ô ' + step.selector + ' nằm ở trang chủ, không phải popup');
        const listText = () => {
          const l = step.listSelector ? qs(step.listSelector, popup) : null;
          return l ? String(l.value || l.textContent || '').toLowerCase() : '';
        };
        let ok = 0, skip = 0, fail = 0;
        for (const raw of step.values || []) {
          if (stopFlag) throw new Error('Đã dừng');
          const code = String(raw).trim();
          if (listText().includes(code.toLowerCase())) { skip++; log('  ' + code + ': đã có trong danh sách, bỏ qua'); continue; }
          typeInto(el, code);
          let sug = null;
          try { sug = await waitUntil(() => findSuggestion(el, code), step.suggestTimeout || 5000, 'gợi ý ' + code); }
          catch (e) { if (stopFlag) throw e; sug = null; }
          if (!sug) {
            fail++;
            log('  ⚠ ' + code + ': không thấy tên bệnh gợi ý → bỏ qua mã này');
            setValue(el, '');
            await sleep(200);
            continue;
          }
          pressEnter(el);
          try {
            await waitUntil(() => el.value.trim().toLowerCase() !== code.toLowerCase() || listText().includes(code.toLowerCase()),
              3000, 'nhận mã ' + code);
            ok++;
            log('  ✔ ' + code + ': "' + norm(sug.textContent).slice(0, 60) + '"');
          } catch (e) {
            if (stopFlag) throw e;
            fail++;
            log('  ⚠ ' + code + ': đã Enter nhưng ô chưa nhận → xoá ô, bỏ qua mã này');
            setValue(el, '');
          }
          await sleep(step.gap || 400);
        }
        log('  bệnh kèm theo: ' + ok + ' mã đã nhập, ' + skip + ' mã có sẵn, ' + fail + ' mã lỗi');
        break;
      }
      case 'pick': {   // chọn một lựa chọn trong ô danh sách <select>: khớp chữ trong match, không có thì lấy lựa chọn đầu tiên
        // Lựa chọn "thật" = bỏ dòng trống / "-- Chọn --" / giá trị -1
        const real = (o) => {
          const v = String(o.value).trim(), t = norm(o.textContent);
          return !o.disabled && v !== '' && v !== '-1' && t !== '' && !/^-*\s*(chọn|tất cả)/.test(t);
        };
        const el = await waitUntil(() => {   // chờ ô có danh sách (danh sách có thể nạp chậm)
          const x = qs(step.selector, popup);
          return x && x.tagName === 'SELECT' && [...x.options].some(real) ? x : null;
        }, step.timeout || 10000, step.selector + ' có danh sách lựa chọn');
        if (el.ownerDocument === document) throw new Error('Ô ' + step.selector + ' nằm ở trang chủ, không phải popup');
        const opts = [...el.options].filter(real);
        const wants = (step.match || []).map(norm);
        let target = null;
        for (const w of wants) {
          target = opts.find((o) => norm(o.textContent) === w) || opts.find((o) => norm(o.textContent).startsWith(w));
          if (target) break;
        }
        if (!target && wants.length) log('  (không thấy lựa chọn khớp "' + step.match[0] + '" → lấy lựa chọn đầu tiên)');
        target = target || opts[0];
        const cur = el.options[el.selectedIndex];
        if (cur === target) { log('  ' + step.selector + ' đã là "' + norm(target.textContent) + '", bỏ qua'); break; }
        const before = cur ? norm(cur.textContent) : '';
        el.focus();
        setValue(el, target.value);   // phát input/change/blur → HIS cập nhật ô mã đi kèm (nếu có)
        await sleep(150);
        if (el.value !== target.value) { log('  ' + step.selector + ' bị đổi lại, chọn lần nữa'); setValue(el, target.value); }
        log('  ' + step.selector + ': "' + before + '" → "' + norm(el.options[el.selectedIndex].textContent) + '"');
        if (step.mark) el.style.outline = '2px solid #ff9800';
        break;
      }
      case 'timeShift': {   // mở bảng chọn ngày giờ rồi cộng thêm N phút vào ô giờ
        // step.in → chỉ tìm trong popup đó (tránh trúng phần tử cùng selector ở khung khác)
        const findVis = (sel) => {
          if (!step.in) return qsVisible(sel);
          const x = qs(sel, popup);
          return x && visible(x) ? x : null;
        };
        const opener = await waitUntil(() => findVis(step.open), CONFIG.timeout * 2, step.open);
        log('  bấm ' + step.open + ' (mở bảng chọn thời gian)');
        clickEl(opener);
        const timeInput = await waitUntil(() => findVis(step.timeInput) || qsVisible(step.timeInput), 5000, 'ô giờ trong bảng chọn thời gian');
        const old = String(timeInput.value || '').trim();
        const m = /^(\d{1,2}):(\d{2})(?::(\d{2}))?/.exec(old);
        let h, mi, sec = null;
        if (step.base === 'now') {   // lấy giờ hiện tại của máy tính (giữ kiểu có/không có giây như ô đang hiện)
          const n = new Date(); h = n.getHours(); mi = n.getMinutes();
          sec = m && m[3] != null ? n.getSeconds() : (m ? null : n.getSeconds());
          log('  dùng giờ hiện tại của máy tính');
        } else if (m) { h = +m[1]; mi = +m[2]; sec = m[3] != null ? +m[3] : null; }
        else {
          const n = new Date(); h = n.getHours(); mi = n.getMinutes(); sec = n.getSeconds();
          log('  (không đọc được giờ trong ô → dùng giờ máy tính)');
        }
        const total = h * 60 + mi + (step.addMinutes || 0);
        if (total >= 24 * 60) { log('  ⚠ cộng ' + step.addMinutes + ' phút sẽ qua nửa đêm → KHÔNG đổi giờ, bạn chỉnh tay'); break; }
        const p2 = (x) => String(x).padStart(2, '0');
        const out = p2(Math.floor(total / 60)) + ':' + p2(total % 60) + (sec != null ? ':' + p2(sec) : '');
        timeInput.focus();
        setValue(timeInput, out);
        timeInput.dispatchEvent(new (timeInput.ownerDocument.defaultView.KeyboardEvent)('keyup', { key: '0', bubbles: true }));
        await sleep(150);
        log('  giờ: "' + old + '" → "' + timeInput.value + '" (+' + (step.addMinutes || 0) + ' phút)');
        const done = step.doneSelector ? qsVisible(step.doneSelector) : null;
        if (done) { clickEl(done); log('  bấm nút Xong của bảng chọn thời gian'); await sleep(200); }
        else if (step.doneSelector) { log('  (không thấy nút Xong; bảng chọn thời gian vẫn mở)'); }
        break;
      }
      case 'saveSign': {   // Lưu & Ký CA: bấm nút; nếu chưa đăng nhập CA thì chờ bạn đăng nhập
        const btn = await waitUntil(() => qsVisible(step.selector), CONFIG.timeout * 2, step.selector);
        const frame = lastVisibleIframe(step.exclude);            // popup chứa nút (Chỉ Định Thuốc)
        const isLogin = () => {                                   // đang hiện khung đăng nhập CA?
          const m = step.loginMatch || [];
          return [...snapPopups()].some((n) => n.tagName === 'IFRAME' && m.some((x) => (n.getAttribute('src') || '').includes(x)));
        };
        log('  bấm ' + step.selector + ' (Lưu & Ký CA)');
        const before = snapPopups();
        log('  tự xác nhận ký CA: ' + (GM_getValue('autosign_v2', true) ? 'BẬT' : 'TẮT (bạn xác nhận tay)'));
        clickEl(btn);
        const t0 = Date.now();
        let waitingLogin = false, lastConfirm = 0, confirms = 0, reported = false, warned = false;
        let caSeen = false, caGoneAt = 0, caGoneLogged = false;
        while (Date.now() - t0 < (step.timeout || 300000)) {
          if (stopFlag) throw new Error('Đã dừng');
          await sleep(500);
          // 1.2.0: popup CA của HIS đang hiện → tự điền tài khoản / mật khẩu CA đã lưu (mỗi popup 1 lần)
          if (step.confirmIn) { const f = findPopup(step.confirmIn); const d = f && f.contentDocument; if (d && d.readyState === 'complete') fillCaDoc(d); }
          // Báo một lần các popup mới (popup CA) để biết ID thật
          if (!reported && Date.now() - t0 > 1800) {
            reported = true;
            const fresh = [...snapPopups()].filter((n) => !before.has(n));
            log('  🔎 popup mới sau khi bấm (' + fresh.length + '):');
            fresh.forEach((n) => log('     • ' + descPopup(n)));
          }
          // Chẩn đoán: popup CA đã hiện nhưng chưa thấy nút xác nhận → liệt kê ID một lần
          if (!warned && step.confirmIn && Date.now() - t0 > 5000) {
            const f = findPopup(step.confirmIn);
            const d = f && f.contentDocument;
            if (d && d.readyState === 'complete') {
              const el = d.querySelector(step.confirmSelector);
              if (!el || !visible(el)) {
                warned = true;
                log('  ⚠ popup CA đang hiện nhưng chưa thấy ' + step.confirmSelector + ' đang hiện; các ID trong popup CA:');
                [...d.querySelectorAll('input[id], button[id], a[id], select[id]')].slice(0, 60).forEach((e) =>
                  log('     ' + e.id + ' <' + e.tagName.toLowerCase() + '>' + (visible(e) ? '' : ' (ẩn)') +
                      ((e.tagName === 'BUTTON' || e.tagName === 'A') ? ' "' + norm(e.textContent).slice(0, 25) + '"' : '')));
              }
            }
          }
          // Tự bấm nút xác nhận ký của popup CA (khi đã tick ở panel)
          if (GM_getValue('autosign_v2', true) && step.confirmSelector && confirms < (step.maxConfirm || 3) &&
              Date.now() - lastConfirm > 2500 && !isLogin()) {
            let c = null;
            if (step.confirmIn) {   // chỉ tìm nút trong đúng popup CA (tránh bấm nhầm nút cùng ID nơi khác)
              const f = findPopup(step.confirmIn);
              const d = f && f.contentDocument;
              const el = d && d.readyState === 'complete' ? d.querySelector(step.confirmSelector) : null;
              c = el && visible(el) ? el : null;
              // Chỉ bấm "Xác nhận" khi ô mật khẩu đã có nội dung (script không tự nhập mật khẩu)
              if (c && step.confirmNeeds) {
                const need = d.querySelector(step.confirmNeeds);
                if (need && !String(need.value || '').trim()) c = null;
              }
            } else {
              c = qsVisible(step.confirmSelector);
            }
            if (c) {
              log('  bấm ' + step.confirmSelector + ' (xác nhận ký)');
              clickEl(c);
              lastConfirm = Date.now(); confirms++;
              continue;
            }
          }
          if (isLogin()) {
            if (!waitingLogin) { waitingLogin = true; log('  ⏳ Chưa đăng nhập CA → ' + (getCA().user && getCA().pass ? 'tự điền tài khoản CA đã lưu và đăng nhập (sai mật khẩu thì 90 giây sau mới thử lại)…' : 'chưa lưu đủ tài khoản + mật khẩu CA trong cài đặt → chờ bạn đăng nhập…')); }
            continue;
          }
          if (waitingLogin) { waitingLogin = false; log('  đã đăng nhập CA, chờ hoàn tất ký… (nếu hệ thống không tự ký, bạn bấm lại Lưu & Ký)'); }
          // Nhận biết "xong" chặt hơn: theo dõi popup CA hiện → đóng, rồi mới kết luận
          const caNow = !!(step.confirmIn && findPopup(step.confirmIn));
          if (caNow && !caSeen) { caSeen = true; log('  popup CA đã hiện'); }
          if (!caNow && caSeen && !caGoneLogged) { caGoneLogged = true; caGoneAt = Date.now(); log('  popup CA đã đóng'); }
          const dialogClosed = (frame && !visible(frame)) || !qsVisible(step.selector);
          let finishNote = '';
          if (step.doneAlert && lastAlert.at > t0 && step.doneAlert.some((x) => lastAlert.text.includes(norm(x)))) {
            await sleep(1000);
            finishNote = 'HIS báo "' + lastAlert.text + '" → lưu & ký xong';
          } else if (caSeen && !caNow && Date.now() - caGoneAt > 1500 && dialogClosed) {
            finishNote = 'popup CA và popup Chỉ Định Thuốc đã đóng (lưu & ký xong)';
          } else if (!caSeen && Date.now() - t0 > 6000 && dialogClosed) {
            finishNote = 'popup Chỉ Định Thuốc đã đóng nhưng KHÔNG thấy popup CA → hãy kiểm tra đơn đã ký chưa';
          } else if (!caSeen && Date.now() - t0 > (step.noCaAfter || 15000)) {
            finishNote = 'không thấy popup CA sau ' + Math.round((step.noCaAfter || 15000) / 1000) + ' giây → hãy kiểm tra phiếu đã ký chưa';
          } else if (caSeen && !caNow && Date.now() - caGoneAt > 6000) {
            finishNote = 'popup CA đã đóng nhưng popup Chỉ Định Thuốc vẫn mở → hãy kiểm tra đã ký chưa';
          }
          if (finishNote) {
            log('  ✔ ' + step.selector + ': ' + finishNote);
            return;
          }
        }
        throw new Error('Hết thời gian chờ Lưu & Ký (kiểm tra bằng mắt đã ký xong chưa)');
      }
      case 'print': {   // B14: in các phiếu PDF đã giữ lại (hoặc chờ HIS mở phiếu)
        if (!printOn()) { log('  tự in PDF đang TẮT (ô tick trên panel) → bỏ qua'); break; }
        if (!heldPrints.length) {
          log('  chờ HIS mở phiếu in (tối đa ' + Math.round((step.timeout || 20000) / 1000) + ' giây)…');
          try { await waitUntil(() => heldPrints.length > 0, step.timeout || 20000, 'phiếu in'); }
          catch (e) {
            if (stopFlag) throw e;
            log('  ⚠ không thấy phiếu in nào → bỏ qua B14 (kiểm tra HIS có mở phiếu sau khi ký không)');
            checkHooks(true);
            break;
          }
        }
        await sleep(step.settle || 1500);   // chờ thêm phòng HIS mở nhiều phiếu liền nhau
        const n = heldPrints.length;
        log('  in ' + n + ' phiếu');
        while (heldPrints.length) enqueuePrint(heldPrints.shift());
        try {
          await waitUntil(() => !printBusy && !printQueue.length, 60000, 'in xong');
          log('  ✔ đã gửi lệnh in ' + n + ' phiếu');
        } catch (e) {
          if (stopFlag) throw e;
          log('  ⚠ in quá 60 giây chưa xong, đi tiếp');
        }
        break;
      }
      case 'confirm': {   // chờ hộp thoại alertify hiện rồi bấm OK (nếu bộ tự bấm đã bấm trước thì coi như xong)
        const t0 = Date.now();
        let b = null;
        try {
          await waitUntil(() => {
            if (lastAutoConfirmAt >= t0) return true;
            b = visibleConfirm(step.selector || CONFIG.confirmSelector);
            return !!b;
          }, step.timeout || 8000, 'hộp thoại xác nhận');
        } catch (e) {
          if (stopFlag) throw e;
          log('  không thấy hộp thoại xác nhận trong ' + Math.round((step.timeout || 8000) / 1000) + ' giây → đi tiếp');
          break;
        }
        if (b && visible(b)) {
          log('  bấm ' + (step.selector || CONFIG.confirmSelector) + (alertText() ? ': "' + alertText() + '"' : ''));
          clickEl(b);
          lastAutoConfirmAt = Date.now();
        } else {
          log('  ✔ hộp thoại xác nhận đã được tự bấm OK');
        }
        await sleep(300);
        break;
      }
      case 'closePopup': {   // bấm nút X (jBox) của khung chứa popup rồi chờ popup đóng
        const spec = step.popup;
        const f = findPopup(spec);
        if (!f) { log('  popup ' + (spec.id || spec.srcMatch) + ' đã đóng sẵn, bỏ qua'); break; }
        const box = f.closest('.jBox-wrapper, [id^="jBoxID"]');
        let btn = box ? box.querySelector('.jBox-closeButton') : null;
        if (btn && !visible(btn)) btn = null;
        if (!btn && step.fallback) { btn = qsVisible(step.fallback); if (btn) log('  (dùng selector dự phòng ' + step.fallback + ')'); }
        if (!btn) throw new Error('không thấy nút đóng (X) của popup ' + (spec.id || spec.srcMatch));
        log('  bấm nút X đóng popup' + (box && box.id ? ' #' + box.id : ''));
        clickEl(btn);
        try {
          await waitUntil(() => !findPopup(spec), step.timeout || 6000, 'popup đóng');
          log('  ✔ popup ' + (spec.id || spec.srcMatch) + ' đã đóng');
        } catch (e) {
          if (stopFlag) throw e;
          log('  ⚠ đã bấm X nhưng popup chưa đóng (có thể đang có hộp thoại hỏi) → kiểm tra bằng mắt');
        }
        break;
      }
      case 'caSign': {   // bản 1.4.0: bấm nút xác nhận ký trên popup CA – CHỈ 1 LẦN, không tự nhập mật khẩu/PIN
        const t0 = Date.now(), lim = step.timeout || 300000;
        let told = false;
        while (true) {
          if (stopFlag) throw new Error('Đã dừng');
          if (Date.now() - t0 > lim) throw new Error('quá ' + Math.round(lim / 1000) + ' giây chưa ký được (' + step.selector + ')');
          const btn = qsVisible(step.selector);
          if (btn) {
            const d = btn.ownerDocument;
            const emptyPwd = [...d.querySelectorAll('input[type=password]')].some((p) => visible(p) && !String(p.value || '').trim());
            if (!emptyPwd) {
              log('  bấm ' + step.selector + ' (xác nhận ký CA)');
              clickEl(btn);
              break;
            }
            if (!told) { told = true; log('  ⏳ popup CA cần mật khẩu/PIN → anh nhập tay, script sẽ tự bấm ' + step.selector + ' khi ô đã có nội dung'); }
          }
          await sleep(200);
        }
        await sleep(500);
        break;
      }
      case 'pause': {   // tạm dừng, chờ bạn bấm phím resumeKey (hoặc bấm nút COPD) để chạy tiếp
        const key = step.key || CONFIG.resumeKey;
        pauseKey = key; paused = true;
        setState('pause');
        log('  ⏸ TẠM DỪNG' + (step.message ? ': ' + step.message : '') + ' → bấm phím ' + key + ' (hoặc bấm nút ' + PANEL_LABEL + ') để chạy tiếp');
        try {
          while (paused) {
            if (stopFlag) throw new Error('Đã dừng');
            await sleep(100);
          }
        } finally { paused = false; }
        setState('run');
        log('  ▶ chạy tiếp');
        break;
      }
      case 'waitClosed':   // chờ một popup đóng lại (discovered: true = popup vừa mở ở bước dò trước)
        if (step.discovered) {
          await waitUntil(() => !discoveredAlive(), step.timeout || 10000, 'popup vừa mở đóng lại (nhấp đúp có thể chưa được nhận)');
          log('  ✔ popup vừa mở đã đóng');
          break;
        }
        await waitUntil(() => !findPopup({ id: step.id || '', srcMatch: step.srcMatch }), step.timeout || 10000,
          'popup ' + (step.id || step.srcMatch) + ' đóng (nhấp đúp có thể chưa được nhận)');
        log('  ✔ popup ' + (step.id || step.srcMatch) + ' đã đóng');
        break;
      case 'dump': {   // liệt kê ID các ô/nút trong một popup khác ra log (để biết ID khi viết bước tiếp theo)
        const f = await waitUntil(() => (step.last ? lastVisibleIframe(step.exclude) : findPopup({ id: step.id || '', srcMatch: step.srcMatch })),
          step.timeout || CONFIG.timeout * 2, 'popup ' + (step.id || step.srcMatch || 'để dò ID'));
        if (step.label) {   // bước có nhãn (B15…): dùng bản dò chi tiết (tiêu đề, chữ trên nút, ô ẩn)
          log('  ✔ thấy popup ' + descPopup(f));
          await sleep(800);
          await dumpPopup(f);
          break;
        }
        const d = f.tagName === 'IFRAME'
          ? await waitUntil(() => {
              const x = f.contentDocument;
              return x && x.readyState === 'complete' && x.body && x.body.querySelector('input, button, select, textarea, table') ? x : null;
            }, CONFIG.timeout * 2, 'nội dung popup')
          : f;
        await sleep(500);
        const rows = [...d.querySelectorAll('input[id], select[id], textarea[id], button[id], a[id], table[id]')].map((e) =>
          e.id + ' <' + e.tagName.toLowerCase() + (e.type ? ':' + e.type : '') + '>' +
          (e.tagName === 'BUTTON' || e.tagName === 'A' ? ' "' + norm(e.textContent).slice(0, 25) + '"' : ''));
        log('  [dò ID] ' + rows.length + ' phần tử trong popup ' + (f.id || step.srcMatch) + ':');
        rows.slice(0, 120).forEach((r) => log('     ' + r));
        break;
      }
      case 'wait':     await sleep(step.ms || 500); break;
      case 'waitText': await waitUntil(() => byText(step.text), step.timeout || CONFIG.timeout, step.text); break;
      case 'custom':   await step.fn(popup); break;
      default: throw new Error('Loại bước lạ: ' + step.type);
    }
  }

  // Ký → chờ xong → bấm Lưu & Đóng
  async function signAndClose(popup) {
    const S = CONFIG.sign;
    const btn = await waitUntil(
      () => (S.buttonSelector && (qs(S.buttonSelector, popup) || qs(S.buttonSelector))) || byText(S.buttonText),
      CONFIG.timeout, 'nút Ký');
    log('Bấm Ký…');
    clickEl(btn);

    // Chờ dấu hiệu ký xong (nhập PIN/chọn chứng thư là việc của bạn hoặc phần mềm ký)
    log('Chờ ký xong…');
    await waitUntil(() => {
      if (S.doneTexts && S.doneTexts.length && byText(S.doneTexts)) return true;
      if (S.signPopupSelector) {
        const p = qs(S.signPopupSelector);
        if (!p || !visible(p)) return true;
      }
      // nếu không cấu hình dấu hiệu nào: coi nút Ký biến mất là xong
      if (!(S.doneTexts && S.doneTexts.length) && !S.signPopupSelector) return !visible(btn);
      return false;
    }, S.timeout, 'ký xong');
    log('Ký xong.');
    await sleep(CONFIG.stepDelay);

    const save = await waitUntil(() => qs('#btnLuuDong') || byText(CONFIG.saveCloseTexts), CONFIG.timeout, 'nút Lưu & Đóng');
    log('Bấm Lưu & Đóng.');
    clickEl(save);
  }

  // Tìm popup: có thể có nhiều phần tử trùng ID (bản cũ đã ẩn + bản mới) → chọn cái đang HIỆN
  function findPopups(cfg) {
    const out = [];
    for (const d of allDocs()) {
      if (cfg.id) d.querySelectorAll('[id="' + cfg.id + '"]').forEach((n) => out.push(n));
      if (cfg.srcMatch) {
        d.querySelectorAll('iframe[src*="' + cfg.srcMatch + '"]').forEach((n) => { if (!out.includes(n)) out.push(n); });
      }
      if (cfg.hasSel) {   // 1.2.0: dự phòng – iframe có chứa phần tử này (vd phiếu KSK có #btn_ChiDinhCls)
        d.querySelectorAll('iframe').forEach((n) => {
          if (out.includes(n)) return;
          try { if (n.contentDocument && n.contentDocument.querySelector(cfg.hasSel)) out.push(n); } catch (_) {}
        });
      }
    }
    return out;
  }
  const findPopup = (cfg) => findPopups(cfg).filter(visible).pop() || null;

  async function runPopup(cfg) {
    const pname = cfg.label || cfg.id || cfg.srcMatch;
    log('▶ Popup ' + pname);

    // Ghi nhớ nội dung popup của lần mở trước để nhận ra khi nào đã chuyển sang bệnh nhân mới
    let prevDoc = null, prevMabn = '';
    try {
      const old = findPopups(cfg).pop();
      if (old && old.tagName === 'IFRAME' && old.contentDocument) {
        prevDoc = old.contentDocument;
        prevMabn = ((prevDoc.querySelector('#txtMABENHNHAN') || {}).value || '').trim();
      }
    } catch (_) { /* bỏ qua */ }

    if (cfg.openFn === 'ksk') {
      if (findPopup(cfg)) throw new Error('phiếu KSK đang mở sẵn → đóng phiếu rồi chạy lại (tránh chỉ định nhầm người)');
      await openKsk();
    } else if (cfg.open) {
      const opener = await waitUntil(
        () => cfg.open.selector ? qs(cfg.open.selector) : byText(cfg.open.text),
        CONFIG.timeout, 'nút mở ' + cfg.id);
      log('  bấm mở popup: ' + (cfg.open.selector || cfg.open.text) +
          ' [class="' + (opener.className || '') + '", disabled=' +
          !!(opener.disabled || opener.classList.contains('disabled') || opener.getAttribute('disabled')) + ']');
      clickEl(opener);

      // Bước xác nhận tuỳ chọn (có thì bấm, không có thì bỏ qua)
      if (cfg.openConfirm) {
        try {
          const c = await waitUntil(
            () => {
              if (!cfg.openConfirm.selector) return byText(cfg.openConfirm.text);
              // chỉ nhận nút ĐANG HIỆN ở bất kỳ khung nào (tránh bấm nhầm nút OK ẩn của alertify)
              return visibleConfirm(cfg.openConfirm.selector);
            },
            1200, 'nút xác nhận');
          log('  bấm xác nhận' + (alertText() ? ': "' + alertText() + '"' : ''));
          clickEl(c);
        } catch (_) { log('  không có hộp xác nhận, đi tiếp'); }
      }
    }

    const popup = await waitUntil(() => {
      return findPopup(cfg);
    }, CONFIG.timeout * (cfg.openFn ? 2 : 1), 'popup ' + pname + ' (popup không mở: kiểm tra đã chọn bệnh nhân chưa / popup cũ đã đóng chưa / có hộp thoại cảnh báo không)');
    log('  thấy popup ' + pname);
    // Popup dạng iframe → làm việc trong document của iframe
    const waitStart = Date.now();
    // "Mới" = nội dung của bệnh nhân hiện tại, không phải nội dung cũ của lần mở trước
    const isFresh = (d) => {
      const mabn = ((d.querySelector('#txtMABENHNHAN') || {}).value || '').trim();
      if (!mabn && cfg.anyFresh) return d !== prevDoc || Date.now() - waitStart > 3000;   // phiếu KSK có thể không có ô mã BN
      if (!mabn) return false;                                  // dữ liệu bệnh nhân chưa nạp xong
      if (d !== prevDoc || mabn !== prevMabn) return true;      // đã chuyển sang nội dung mới
      return Date.now() - waitStart > 8000;                     // cùng trang/cùng bệnh nhân: chấp nhận sau 8 giây
    };
    let scope = popup;
    if (popup.tagName === 'IFRAME') {
      // Đợi iframe tải xong nội dung. Nếu điền sớm sẽ điền nhầm vào trang chủ (trùng ID).
      scope = await waitUntil(() => {
        const f = findPopup(cfg) || popup;          // lấy lại iframe mỗi lần (có thể bị tạo mới)
        const d = f && f.contentDocument;
        if (d && d.readyState === 'complete' && d.body && !isFresh(d)) return null;
        return d && d.readyState === 'complete' && d.body &&
               (d.querySelector(cfg.readySelector || '#btnLuuDong') || d.querySelector('#txtLYDOVAOVIEN')) ? d : null;
      }, cfg.openFn ? 60000 : CONFIG.timeout * 2, 'nội dung popup (iframe) tải xong' + (cfg.readySelector ? ' – chờ thấy ' + cfg.readySelector : ''));
      log('  iframe đã tải: ' + (popup.getAttribute('src') || '(không có src)'));
      log('  nội dung: ' + (scope !== prevDoc ? 'MỚI (bệnh nhân hiện tại)' : 'cùng trang lần trước (đã chờ đủ 8 giây)'));
      await sleep(500);
      log('  popup có ' + scope.querySelectorAll('input,textarea,select').length + ' ô nhập');
    }
    await sleep(CONFIG.stepDelay);

    for (let i = 0; i < (cfg.steps || []).length; i++) {
      if (stopFlag) throw new Error('Đã dừng');
      const s = cfg.steps[i];
      log(`  bước ${i + 1}/${cfg.steps.length}: ${s.type} ${s.selector || s.text || ''}`);
      await runStep(s, scope);
      await sleep(CONFIG.stepDelay);
    }

    // Kiểm tra lại: trang có thể nạp/ghi đè dữ liệu muộn sau khi mình điền
    await sleep(700);
    for (const s of cfg.steps || []) {
      if (s.type !== 'input' || !s.selector) continue;
      const el = qs(s.selector, scope);
      if (!el) continue;
      const eff = effective(s);
      if (!eff.forced && String(eff.value) === '') continue;
      if (!eff.forced && s.overwrite !== true && String(el.value || '').trim() !== '') continue;   // giữ dữ liệu có sẵn
      if (el.value !== String(eff.value)) {
        log('  ⚠ ' + s.selector + ' bị đổi thành "' + el.value + '", điền lại');
        setValue(el, eff.value);
        if (s.mark) el.style.outline = '2px solid #ff9800';
      }
    }
    log('  kiểm tra lại xong');
    clearPanelInputs();

    // Các bước tiếp theo trong popup (ví dụ chuyển sang thẻ Hỏi Bệnh)
    for (const s of cfg.afterSteps || []) {
      if (stopFlag) throw new Error('Đã dừng');
      if (s.disabled) { log('  (đang tắt) bỏ qua bước ' + s.type + ' ' + (s.selector || '')); continue; }
      log('  ' + (s.label ? '[' + s.label + '] ' : 'tiếp theo: ') + s.type + ' ' + (s.selector || s.text || ''));
      const before = s.discover ? snapPopups() : null;
      await runStep(s, scope);
      if (before) {
        // Tìm popup mới xuất hiện sau khi bấm, để biết ID thật của nó
        let fresh = [];
        const t0 = Date.now(), wait = s.discoverWait || 4000;
        if (wait > 4000) log('  🔎 chờ popup mới (tối đa ' + Math.round(wait / 1000) + ' giây)…');
        while (Date.now() - t0 < wait) {
          if (stopFlag) throw new Error('Đã dừng');
          await sleep(500);
          fresh = [...snapPopups()].filter((n) => !before.has(n));
          if (fresh.length && Date.now() - t0 >= 1500) break;
        }
        if (fresh.length) {
          log('  🔎 POPUP MỚI (' + fresh.length + ' phần tử):');
          fresh.forEach((n) => log('     • ' + descPopup(n)));
          const ifr = fresh.filter((n) => n.tagName === 'IFRAME').pop();
          if (ifr) lastDiscovered = ifr;   // nhớ popup mới để bước sau làm việc trong đúng popup này
          if (s.discoverDump) for (const n of fresh) await dumpPopup(n);
        } else {
          log('  🔎 không thấy popup mới sau ' + Math.round(wait / 1000) + ' giây (kiểm tra có hộp thoại cảnh báo không)');
        }
      }
      if (s.expectActive) {
        try {
          await waitUntil(() => {
            const t = scope.querySelector(s.expectActive);
            return t && t.classList.contains('active');
          }, 1500, 'thẻ chuyển sang active');
          log('  ✔ đã sang thẻ ' + s.expectActive);
        } catch (_) {
          log('  ⚠ chưa thấy ' + s.expectActive + ' có class active (trang có thể dùng class khác, kiểm tra bằng mắt)');
        }
      }
      await sleep(CONFIG.stepDelay);
    }

    if (cfg.sign) {
      await signAndClose(scope);
    } else if (cfg.finalClick) {
      const b = await waitUntil(() => qs(cfg.finalClick, scope), CONFIG.timeout, cfg.finalClick);
      log('Bấm ' + cfg.finalClick);
      clickEl(b);
    } else if (cfg.closeText) {
      clickEl(await waitUntil(() => byText(cfg.closeText), CONFIG.timeout, cfg.closeText));
    }

    // chờ popup đóng hẳn (phiếu KSK: để mở, danh sách tự đóng phiếu sau khi ký)
    if (!cfg.keepOpen) {
      await waitUntil(() => !findPopup(cfg), 8000, 'đóng popup')
        .catch(() => log('  (popup chưa đóng hẳn, bỏ qua)'));
    }
    log('✔ Xong ' + pname);
  }

  // Nhận biết hộp cảnh báo chỉ định trùng lặp
  const DUP_WARN = ['trùng', 'đã được chỉ định', 'đã chỉ định', 'đã có chỉ định', 'đã tồn tại'];
  const foldTxt = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[đĐ]/g, 'd').toLowerCase();
  const isDupWarn = (txt) => !!txt && DUP_WARN.some((x) => foldTxt(txt).includes(foldTxt(x))) && !/thanh cong/.test(foldTxt(txt));
  let dupHit = '';   // nội dung cảnh báo trùng vừa gặp (reset mỗi lượt chạy)
  // Nút Huỷ/Không của CHÍNH hộp thoại chứa nút OK b (không lấy nhầm nút ở chỗ khác trên trang)
  function cancelOf(b) {
    const d = b.ownerDocument;
    const c = [...d.querySelectorAll('#alertify-cancel, .alertify-button-cancel')].find((x) => visible(x));
    if (c) return c;
    const box = b.closest('.alertify, .alertify-dialog, [role=dialog], .jBox-container, .modal-content, .ui-dialog') || b.parentElement;
    return [...box.querySelectorAll('button, input[type=button], a')]
      .find((x) => x !== b && visible(x) && /^(huy|khong|cancel|no)$/.test(foldTxt(x.value || x.textContent).trim())) || null;
  }

  // Tự bấm #alertify-ok cho mọi hộp thoại hiện ra khi đang chạy
  let confirmTimer = null;
  function startAutoConfirm() {
    if (!CONFIG.autoConfirmAll || confirmTimer) return;
    let blockedShown = '';
    confirmTimer = setInterval(() => {
      const b = visibleConfirm();
      if (!b) { blockedShown = ''; return; }
      const txt = alertText();
      // Cảnh báo CHỈ ĐỊNH TRÙNG LẶP (sau khi chọn mẫu 04) → KHÔNG bấm OK; bấm Huỷ/Không nếu có, rồi bỏ qua bệnh nhân này
      if (isDupWarn(txt)) {
        if (dupHit) return;
        dupHit = txt;
        const cancel = cancelOf(b);
        log('⚠ Cảnh báo chỉ định trùng: "' + txt + '" → ' + (cancel ? 'bấm ' + (cancel.id ? '#' + cancel.id : '"' + norm(cancel.textContent || cancel.value) + '"') : 'không có nút Huỷ, bấm OK để đóng hộp') + ', bỏ qua bệnh nhân này');
        clickEl(cancel || b);
        stopFlag = true;   // dừng các bước còn lại của người này (danh sách vẫn chạy tiếp)
        return;
      }
      if ((CONFIG.confirmBlock || []).some((x) => txt.includes(norm(x)))) {
        if (blockedShown !== txt) {   // ghi log 1 lần cho mỗi hộp thoại
          blockedShown = txt;
          log('⚠ KHÔNG tự bấm OK: "' + txt + '" → bạn tự chọn OK hoặc Huỷ');
        }
        return;
      }
      lastAutoConfirmAt = Date.now();
      lastAlert = { text: txt, at: Date.now() };
      log('Tự bấm ' + CONFIG.confirmSelector + (txt ? ': "' + txt + '"' : ''));
      clickEl(b);
    }, 150);
  }
  function stopAutoConfirm() { clearInterval(confirmTimer); confirmTimer = null; }

  // iframe đang hiện cuối cùng trong trang (bỏ qua các iframe có địa chỉ chứa chuỗi trong excludes)
  function lastVisibleIframe(excludes) {
    let last = null;
    for (const d of allDocs()) {
      d.querySelectorAll('iframe').forEach((f) => {
        const src = f.getAttribute('src') || '';
        if (visible(f) && !(excludes || []).some((x) => src.includes(x))) last = f;
      });
    }
    return last;
  }

  // Tìm phần tử ĐANG HIỆN ở bất kỳ khung nào (dùng khi nút nằm trong popup khác, không thuộc popup Khám)
  function qsVisible(selector) {
    for (const d of allDocs()) {
      for (const n of d.querySelectorAll(selector)) if (visible(n)) return n;
    }
    return null;
  }

  // Liệt kê ID ô/nút bên trong một popup (iframe hoặc khung div) ra log
  async function dumpPopup(n) {
    let d = n;
    if (n.tagName === 'IFRAME') {
      try {
        d = await waitUntil(() => {
          const x = n.contentDocument;
          return x && x.readyState === 'complete' && x.body && x.body.querySelector('input, button, select, textarea, table, a') ? x : null;
        }, 8000, 'nội dung popup');
      } catch (e) {
        if (stopFlag) throw e;
        log('     (không đọc được nội dung ' + descPopup(n).slice(0, 60) + ')');
        return;
      }
    }
    const title = d.querySelector && d.querySelector('.ui-dialog-title, .modal-title, h1, h2, h3, legend');
    const rows = [...d.querySelectorAll('input[id], select[id], textarea[id], button[id], a[id], table[id], li[id]')]
      .filter((e) => e.type !== 'hidden')
      .map((e) => e.id + ' <' + e.tagName.toLowerCase() + (e.type ? ':' + e.type : '') + '>' + (visible(e) ? '' : ' (ẩn)') +
        (/^(BUTTON|A|LI)$/.test(e.tagName) || e.type === 'button' ? ' "' + norm(e.value || e.textContent).slice(0, 25) + '"' : ''));
    log('  [dò ID] ' + (n.id || n.tagName.toLowerCase()) + (title ? ' – "' + norm(title.textContent).slice(0, 40) + '"' : '') +
        ': ' + rows.length + ' phần tử');
    rows.slice(0, 100).forEach((r) => log('     ' + r));
  }

  // ---- Dò popup mới xuất hiện (để biết ID thật) ----
  function snapPopups() {
    const s = new Set();
    for (const d of allDocs()) {
      d.querySelectorAll('iframe, [id^="dlg"], .ui-dialog, [role="dialog"], .modal').forEach((n) => { if (visible(n)) s.add(n); });
    }
    return s;
  }
  function descPopup(n) {
    const title = n.querySelector && n.querySelector('.ui-dialog-title, .modal-title');
    const cls = typeof n.className === 'string' ? n.className.trim().split(/\s+/).slice(0, 2).join('.') : '';
    return n.tagName.toLowerCase() + (n.id ? '#' + n.id : '') + (cls ? '.' + cls : '') +
      (n.getAttribute('aria-describedby') ? ' mô tả→#' + n.getAttribute('aria-describedby') : '') +
      (n.tagName === 'IFRAME' ? ' src=' + (n.getAttribute('src') || '') : '') +
      (title ? ' tiêu đề="' + norm(title.textContent) + '"' : '');
  }

  // Khi popup không mở: ghi lại trạng thái trang để biết vì sao
  function diagnose() {
    try {
      const seen = [];
      for (const d of allDocs()) {
        d.querySelectorAll('[id^="dlg"], .ui-dialog, #alertify').forEach((n) => {
          if (visible(n)) seen.push(n.id || String(n.className).slice(0, 30));
        });
      }
      log('  [chẩn đoán] hộp thoại đang hiện: ' + (seen.length ? seen.join(', ') : 'không có'));
      const ps = findPopups(CONFIG.popups[0]);
      log('  [chẩn đoán] phần tử popup khớp: ' + ps.length + ' (đang hiện: ' + ps.filter(visible).length + ')');
      const row = qs('tr.ui-state-highlight, tr[aria-selected="true"], .jqgrow.ui-state-highlight');
      log('  [chẩn đoán] dòng bệnh nhân đang chọn: ' + (row ? 'có' : 'KHÔNG thấy'));
    } catch (_) { /* bỏ qua */ }
  }

  // Chạy kiểu "Kết Thúc Khám": chọn điểm bắt đầu theo popup đang mở
  async function runSmart(p) {
    if (running) return;
    running = true; stopFlag = false;
    let hadError = false;
    setState('run');
    holdPrint = true; heldPrints.length = 0;
    startAutoConfirm();
    const runList = async (list) => {
      for (const st of list) {
        if (stopFlag) throw new Error('Đã dừng');
        log('  [' + (st.label || st.type) + '] ' + st.type + ' ' + (st.selector || ''));
        await runStep(st, null);
        await sleep(CONFIG.stepDelay);
      }
    };
    try {
      if (p.home) { log('  chạy từ trang chủ'); await runList(p.home); }
      else if (findPopup(PHIEU_KB)) { log('  Phiếu Khám Bệnh đang mở → chạy từ B15'); await runList(p.smart.kb); }
      else if (findPopup(KHAM_POPUP)) { log('  popup Khám đang mở → chạy từ B2'); await runList(p.smart.b2.concat(p.smart.kb)); }
      else { log('  chưa mở popup Khám → chạy từ B1'); await runPopup(p.popups[0]); }
      log(stopFlag ? '■ Đã dừng.' : '=== Hoàn tất ===');
    } catch (e) {
      hadError = true; log('✖ ' + e.message); diagnose();
    } finally {
      running = false; stopAutoConfirm();
      setState(stopFlag || hadError ? 'err' : 'ok');
      holdPrint = false;
    }
  }

  let lastRunOk = false, lastRunErr = '';   // bản 1.1.0: kết quả lượt chạy gần nhất (cho chạy theo danh sách)
  // ===== TỐI ƯU RAM: Dọn dẹp popup/iframe ẩn tích tụ sau mỗi lượt bệnh nhân =====
  function cleanHiddenPopups() {
    let removed = 0;
    try {
      // 1. Gỡ bỏ các hộp thoại jBox đã đóng/ẩn (display: none) khỏi DOM chính
      document.querySelectorAll('.jBox-wrapper, [id^="jBoxID"]').forEach((box) => {
        if (!visible(box)) {
          box.querySelectorAll('iframe').forEach((ifr) => { try { ifr.src = 'about:blank'; } catch (_) {} });
          box.remove();
          removed++;
        }
      });
      // 2. Dọn các iframe ẩn không dùng tới (giữ lại iframe lưới bệnh nhân chính)
      document.querySelectorAll('iframe').forEach((ifr) => {
        if (!visible(ifr)) {
          const src = ifr.getAttribute('src') || '';
          if (/NGT02K002|NGT02K005|NGT02K018|KSK_TREN18TUOI|CA_LOGIN|onehealth2/i.test(src)) {
            try { ifr.src = 'about:blank'; } catch (_) {}
            ifr.remove();
            removed++;
          }
        }
      });
      // 3. Thu gọn bộ đệm cache in
      if (printedAt.size > 50) printedAt.clear();
    } catch (_) {}
    if (removed > 0) log('🧹 Đã dọn ' + removed + ' khung popup/iframe ẩn để giải phóng RAM');
  }

  async function runAll() {
    if (running) return;
    lastRunOk = false; lastRunErr = ''; dupHit = '';
    const bad = validatePanel();
    if (bad) { log('✖ ' + bad + ' → chưa chạy'); setState('err'); menu.style.display = 'block'; placeMenu(); return; }
    running = true; stopFlag = false;
    GM_setValue('cdkskall_active_ts', Date.now());
    let hadError = false;
    setState('run');
    holdPrint = true; heldPrints.length = 0;   // trong lúc chạy: phiếu in được giữ lại cho B14
    startAutoConfirm();
    try {
      for (const cfg of CONFIG.popups) {
        if (stopFlag) break;
        try { await runPopup(cfg); }
        catch (e) { hadError = true; lastRunErr = e.message; log('✖ ' + cfg.id + ': ' + e.message); diagnose(); if (stopFlag) break; }
        await sleep(CONFIG.popupDelay);
      }
      log(stopFlag ? '■ Đã dừng.' : '=== Hoàn tất ===');
    } finally {
      running = false; stopAutoConfirm();
      GM_setValue('cdkskall_active_ts', 0);
      lastRunOk = !(stopFlag || hadError);
      setState(stopFlag || hadError ? 'err' : 'ok');
      holdPrint = false;
      if (heldPrints.length) {   // B14 không chạy (lỗi/dừng/tắt) → không để mất phiếu
        while (heldPrints.length) enqueuePrint(heldPrints.shift());
      }
      cleanHiddenPopups();
    }
  }

  panel.querySelector('#ad-stop').onclick = () => { stopFlag = true; log('Yêu cầu dừng…'); };
  panel.querySelector('#ad-copy').onclick = () => {
    const txt = logLines.join('\n');
    const done = () => log('(đã copy log vào clipboard)');
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, () => prompt('Copy log:', txt));
    else prompt('Copy log:', txt);
  };

  /* =====================================================================
   *  TỰ IN PDF (onehealth2.vncare.vn) – bản 0.5.31
   *  VÌ SAO BẢN CŨ KHÔNG IN: Tampermonkey chạy script trong "thế giới riêng". Móc window.open
   *  trên iframe từ thế giới đó chỉ đổi bản sao của script, mã của HIS trong iframe vẫn gọi
   *  window.open gốc → tab PDF vẫn mở, không in.
   *  CÁCH MỚI: chèn một đoạn <script> nhỏ vào TỪNG khung (trang chính + mọi iframe) để móc ngay
   *  trong mã của trang. Đoạn đó báo URL về cho script qua sự kiện '<SCRIPT_NS>-print'.
   *  Bắt được: window.open(url), window.open('') rồi gán location sau, liên kết target=_blank,
   *  form gửi sang onehealth2 với target mới (GET hoặc POST).
   *  Hộp thoại in vẫn hiện; muốn in thẳng không hỏi: chạy Chrome với --kiosk-printing.
   * ===================================================================== */
  const printOn = () => !!CONFIG.print.enabled && !!GM_getValue('autoprint_v1', true);
  function syncPrintAttr() {   // trạng thái bật/tắt + danh sách host để đoạn móc trong trang đọc
    document.documentElement.setAttribute(ATTR.print, printOn() ? '1' : '0');
    document.documentElement.setAttribute(ATTR.hosts, CONFIG.print.hosts.join(','));
  }
  syncPrintAttr();

  // ---- Đoạn mã chạy TRONG trang (mỗi khung một lần) ----
  function pageHook(NS) {   // NS = SCRIPT_NS, truyền vào khi chèn
    var FLAG = '__' + NS + 'PageHooked';
    if (window[FLAG]) return;
    window[FLAG] = true;
    var topDoc;
    try { topDoc = window.top.document; } catch (e) { return; }
    var isTop = window === window.top;
    var fidPrefix = Math.random().toString(36).slice(2) + '-';
    var forms = {}, seq = 0;
    var cfg = function () {
      var d = topDoc.documentElement;
      return { on: d.getAttribute('data-' + NS + '-print') === '1', hosts: (d.getAttribute('data-' + NS + '-hosts') || '').split(',') };
    };
    var abs = function (u) { try { return new URL(String(u), location.href).href; } catch (e) { return ''; } };
    var host = function (u) { try { return new URL(u).hostname; } catch (e) { return ''; } };
    var printable = function (a) { var c = cfg(); return !!a && c.on && c.hosts.indexOf(host(a)) >= 0; };
    var send = function (o) { topDoc.dispatchEvent(new CustomEvent(NS + '-print', { detail: JSON.stringify(o) })); };
    var origOpen = window.open;

    // Cửa sổ giả: mã HIS gọi focus()/close()/gán location... không bị lỗi
    function stub(name, feat) {
      var real = null;
      var getReal = function (u) { if (!real) real = origOpen.call(window, u || '', name || '_blank', feat); return real; };
      var go = function (u) {
        var a = abs(u);
        if (printable(a)) send({ url: a, log: 'window.open(\'\') rồi gán địa chỉ → ' + host(a) });
        else if (real) real.location.href = a; else getReal(a);
      };
      var loc = { assign: go, replace: go, toString: function () { return ''; } };
      Object.defineProperty(loc, 'href', { get: function () { return ''; }, set: go });
      var w = {
        closed: false, opener: window,
        focus: function () { if (real) real.focus(); }, blur: function () {},
        close: function () { if (real) real.close(); }, postMessage: function () {},
        print: function () { if (real) real.print(); },
        document: {
          open: function () { return getReal().document.open(); },
          write: function (s) { getReal().document.write(s); },
          writeln: function (s) { getReal().document.writeln(s); },
          close: function () { if (real) real.document.close(); },
        },
      };
      Object.defineProperty(w, 'location', { get: function () { return loc; }, set: go });
      return w;
    }

    window.open = function (url, name, feat) {
      var a = url ? abs(url) : '';
      send({ log: 'window.open → ' + (a ? host(a) : '(trống)') });
      if (printable(a)) { send({ url: a }); return stub(name, feat); }
      if (!a && cfg().on) return stub(name, feat);   // URL trống: chờ trang gán địa chỉ sau
      return origOpen.apply(window, arguments);
    };

    // Liên kết mở tab PDF
    document.addEventListener('click', function (e) {
      var el = e.target && e.target.closest ? e.target.closest('a[href]') : null;
      if (!el) return;
      var a = abs(el.getAttribute('href'));
      if (printable(a) && (el.target === '_blank' || /\.pdf/i.test(a))) {
        e.preventDefault(); e.stopPropagation();
        send({ url: a, log: 'chặn liên kết mở tab PDF' });
      }
    }, true);

    // Form gửi sang onehealth2 mở ở tab mới
    function formReq(f) {
      var t = (f.getAttribute('target') || '').trim();
      if (!t || /^_(self|parent|top)$/i.test(t)) return null;
      if (t !== '_blank' && document.querySelector('iframe[name="' + t + '"], frame[name="' + t + '"]')) return null;
      var a = abs(f.getAttribute('action') || location.href);
      if (!printable(a)) return null;
      var params = new URLSearchParams();
      new FormData(f).forEach(function (v, k) { if (typeof v === 'string') params.append(k, v); });
      var fid = fidPrefix + (++seq);
      forms[fid] = f;
      if ((f.getAttribute('method') || 'get').toLowerCase() === 'post') return { url: a, method: 'POST', body: params.toString(), fid: fid };
      var u = new URL(a);
      params.forEach(function (v, k) { u.searchParams.append(k, v); });
      return { url: u.href, fid: fid };
    }
    var origSubmit = HTMLFormElement.prototype.submit;
    HTMLFormElement.prototype.submit = function () {
      var r = formReq(this);
      if (r) { r.log = 'chặn form mở tab → ' + host(r.url); send(r); return; }
      return origSubmit.apply(this, arguments);
    };
    document.addEventListener('submit', function (e) {
      var r = formReq(e.target);
      if (r) { e.preventDefault(); r.log = 'chặn form mở tab → ' + host(r.url); send(r); }
    }, true);

    // In lỗi → mở tab như bình thường
    topDoc.addEventListener(NS + '-fallback', function (e) {
      var o; try { o = JSON.parse(e.detail); } catch (x) { return; }
      if (o.fid) {
        var f = forms[o.fid];
        if (f) { delete forms[o.fid]; origSubmit.call(f); }
      } else if (isTop && o.url) {
        origOpen.call(window, o.url, '_blank');
      }
    });
    document.documentElement.setAttribute('data-' + NS + '-ok', '1');   // dấu hiệu: đoạn móc đã chạy trong khung này
  }
  const PAGE_HOOK = '(' + pageHook.toString() + ')(' + JSON.stringify(SCRIPT_NS) + ');';

  // Chèn đoạn móc vào một khung (bỏ qua nếu đã chèn)
  function injectHook(doc) {
    try {
      const root = doc.documentElement;
      if (!root || root.hasAttribute(ATTR.hooked)) return;
      root.setAttribute(ATTR.hooked, '1');
      const s = doc.createElement('script');
      s.textContent = PAGE_HOOK;
      (doc.head || root).appendChild(s);
      s.remove();
    } catch (_) { /* khung khác nguồn: bỏ qua */ }
  }
  const scanFrames = () => allDocs().forEach(injectHook);
  scanFrames();
  setInterval(() => { if (running || B.on) scanFrames(); }, 350);   // chỉ quét khung liên tục khi đang chạy
  document.addEventListener('load', (e) => {
    if (e.target && /^i?frame$/i.test(e.target.tagName)) { try { injectHook(e.target.contentDocument); } catch (_) {} }
  }, true);

  // Nhận yêu cầu in từ đoạn móc trong trang
  // Khi đang chạy lượt (holdPrint = true): giữ phiếu lại để bước B14 in. Không chạy: in ngay.
  let holdPrint = false;
  const heldPrints = [];
  let hookWarned = false;
  document.addEventListener(EVT.print, (e) => {
    let o; try { o = JSON.parse(e.detail); } catch (_) { return; }
    if (o.log) log(o.log);
    if (!o.url) return;
    if (CONFIG.print.blockSilent) { enqueuePrint(o); return; }
    if (holdPrint) { heldPrints.push(o); log('🖨 đã bắt phiếu in → giữ lại, B14 sẽ in'); }
    else enqueuePrint(o);
  });
  // Kiểm tra thật trên trang: khung nào đã đánh dấu "đã chèn" mà đoạn móc không chạy (trang chặn script chèn)
  function checkHooks(report) {
    const docs = allDocs().filter((d) => d.documentElement && d.documentElement.hasAttribute(ATTR.hooked));
    const bad = docs.filter((d) => !d.documentElement.hasAttribute(ATTR.ok));
    if (report) log('🖨 móc in: ' + (docs.length - bad.length) + '/' + docs.length + ' khung OK');
    return bad.length;
  }
  setTimeout(() => {
    if (checkHooks(false) && !hookWarned) {
      hookWarned = true;
      log('⚠ có khung chưa chèn được đoạn móc in (trang chặn script chèn) → tự in có thể không chạy ở khung đó');
    }
  }, 3000);

  function fetchBlob(req) {
    return new Promise((resolve, reject) => {
      GM_xmlhttpRequest({
        method: req.method || 'GET', url: req.url, responseType: 'blob', timeout: 30000,
        data: req.body,
        headers: req.body ? { 'Content-Type': 'application/x-www-form-urlencoded' } : undefined,
        onload: (r) => (r.status >= 200 && r.status < 300 ? resolve(r.response) : reject(new Error('HTTP ' + r.status))),
        onerror: () => reject(new Error('lỗi mạng khi tải PDF')),
        ontimeout: () => reject(new Error('hết thời gian tải PDF')),
      });
    });
  }

  // Nạp PDF vào iframe gần như vô hình (vẫn có kích thước để Chrome dựng trình xem PDF) rồi gọi in
  function printBlobUrl(burl) {
    return new Promise((resolve) => {
      const f = document.createElement('iframe');
      f.style.cssText = 'position:fixed;right:0;bottom:0;width:4px;height:4px;opacity:0;border:0;pointer-events:none';
      let done = false;
      const go = () => {
        if (done) return; done = true;
        try { f.contentWindow.focus(); f.contentWindow.print(); }
        catch (e) { log('✖ gọi in lỗi: ' + e.message); }
        resolve();
        setTimeout(() => { f.remove(); URL.revokeObjectURL(burl); }, 60000);
      };
      f.onload = () => setTimeout(go, 600);
      setTimeout(go, 5000);   // phòng khi onload không chạy
      f.src = burl;
      document.body.appendChild(f);
    });
  }

  const printQueue = [], printedAt = new Map();
  let printBusy = false;
  function enqueuePrint(req) {
    if (CONFIG.print.blockSilent) {
      log('🚫 Đã chặn tab phiếu in từ CA: ' + (req.url || '').slice(-45));
      return;
    }
    const key = req.url + '|' + (req.body || '');
    const last = printedAt.get(key);
    if (last && Date.now() - last < 15000) { log('🖨 bỏ qua (vừa in file này)'); return; }
    printedAt.set(key, Date.now());
    printQueue.push(req);
    pumpPrint();
  }
  async function pumpPrint() {
    if (printBusy) return;
    printBusy = true;
    while (printQueue.length) {
      const req = printQueue.shift();
      try {
        log('🖨 tải PDF… ' + (req.method === 'POST' ? '(POST) ' : '') + req.url.slice(-20));
        const blob = await fetchBlob(req);
        const type = (blob.type || '').toLowerCase();
        if (!type.includes('pdf')) throw new Error('không phải PDF (' + (type || 'không rõ loại') + ')');
        const burl = URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }));
        log('🖨 mở hộp thoại in (' + Math.round(blob.size / 1024) + ' KB)');
        await printBlobUrl(burl);
      } catch (e) {
        log('✖ ' + e.message + ' → mở tab như bình thường');
        document.dispatchEvent(new CustomEvent(EVT.fallback, { detail: JSON.stringify({ url: req.url, fid: req.fid }) }));
      }
    }
    printBusy = false;
  }

  /* =====================================================================
   *  BẢN 1.1.0 – CHỈ ĐỊNH CLS THEO DANH SÁCH
   *  Dán danh sách (mỗi dòng: Họ tên ; Ngày sinh dd/mm/yyyy hoặc Năm sinh). Với từng người:
   *   1. Tìm dòng trên lưới bệnh nhân ở trang Khám bệnh: đúng HỌ TÊN + NGÀY/NĂM SINH
   *      (không thấy trên trang đang hiện → thử ô lọc tên của lưới nếu có).
   *      Không thấy → ghi "không thấy", sang người sau. Trùng ≥ 2 dòng → bỏ qua, làm tay.
   *      So khớp: HỌ TÊN + NĂM SINH (cột #jqgh_grdDSBenhNhan_NAMSINH; ngày sinh đủ thì lấy 4 số cuối).
   *   2. Nháy đúp vào tên → bấm thẻ "Đang khám" (#tabDSKham) → chạy đúng các bước CĐ Khám Sức Khỏe từ B1.
   *      Người sau: tự quay lại thẻ danh sách đang mở trước đó (Chờ khám) rồi mới tìm.
   *      Bước đầu tiên: kiểm tra popup Khám có ĐÚNG TÊN bệnh nhân, sai → DỪNG cả danh sách.
   *   3. (tuỳ chọn, mặc định bật) Bấm Lưu & Đóng popup Khám (#btnLuuDong), chờ popup đóng.
   *   Có lỗi ở bất kỳ bước nào → DỪNG cả danh sách để bạn kiểm tra, rồi bấm Chạy tiếp.
   * ===================================================================== */
  const BKEY = 'cdkskall.batch.v1';
  const p2b = (x) => String(x).padStart(2, '0');
  const fold = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[đĐ]/g, 'd')
    .replace(/\s+/g, ' ').trim().toLowerCase();
  const B = (() => {
    let o = {};
    try { const v = GM_getValue(BKEY, ''); o = v ? JSON.parse(v) : {}; } catch (_) { o = {}; }
    return Object.assign({ list: [], checkName: true, saveClose: true, skipDone: true, autoReload: true, reloadEvery: 25, autoResume: false }, o, { on: false });
  })();
  const bSave = () => { try { GM_setValue(BKEY, JSON.stringify(Object.assign({}, B, { on: false }))); } catch (_) {} };

  function parseBirth(s) {
    s = String(s || '').trim();
    let m;
    if (/^\d{5}$/.test(s)) {   // số ngày kiểu Excel
      const d = new Date(Date.UTC(1899, 11, 30) + Number(s) * 86400000);
      return { d: p2b(d.getUTCDate()) + '/' + p2b(d.getUTCMonth() + 1) + '/' + d.getUTCFullYear(), y: String(d.getUTCFullYear()) };
    }
    if ((m = /^(\d{4})$/.exec(s))) return { d: '', y: m[1] };
    if ((m = /^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/.exec(s))) return { d: p2b(m[1]) + '/' + p2b(m[2]) + '/' + m[3], y: m[3] };
    if ((m = /^(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})$/.exec(s))) return { d: p2b(m[3]) + '/' + p2b(m[2]) + '/' + m[1], y: m[1] };
    return null;
  }
  // Mỗi dòng: Họ tên <Tab|;|,> Ngày sinh/Năm sinh  (có thể có cột STT ở đầu). Hoặc "Nguyễn Văn A 12/03/1980".
  function parseList(text) {
    const out = [], bad = [];
    String(text || '').replace(/^﻿/, '').split(/\r?\n/).forEach((line, k) => {
      if (!line.trim()) return;
      let cols = line.split(/\t|;|,/).map((c) => c.replace(/^"|"$/g, '').trim()).filter((c) => c !== '');
      if (cols.length >= 3 && /^\d{1,4}$/.test(cols[0]) && /[^\d\s]/.test(cols[1])) cols = cols.slice(1);   // bỏ cột STT
      let name = cols[0] || '', bd = cols.length > 1 ? parseBirth(cols[1]) : null;
      if (cols.length === 1) {
        const m = /^(.*?)\s+(\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{4}|\d{4})$/.exec(cols[0]);
        if (m) { name = m[1]; bd = parseBirth(m[2]); }
      }
      name = name.replace(/\s+/g, ' ').trim();
      if (!name || !bd) {
        if (!(k === 0 && /t[eê]n/i.test(line))) bad.push('dòng ' + (k + 1) + ': "' + line.trim().slice(0, 50) + '"');   // dòng tiêu đề thì bỏ qua im lặng
        return;
      }
      out.push({ name, d: bd.d, y: bd.y, st: 'wait', msg: '' });
    });
    return { out, bad };
  }

  // ---- Tìm bệnh nhân trên lưới (chỉ trang chủ, không tính popup) ----
  // Lưới danh sách bệnh nhân: #grdDSBenhNhan (không có thì lấy mọi lưới jqGrid ở trang chủ)
  const GRID_ID = 'grdDSBenhNhan';
  // Mọi bảng #grdDSBenhNhan (trang chính + iframe cùng nguồn, trừ popup Khám) – lấy bảng đang có dòng hiện
  const allGrids = () => allDocs().filter((d) => !/NGT02K002/i.test(d.location ? d.location.href : ''))
    .flatMap((d) => [...d.querySelectorAll('[id="' + GRID_ID + '"]')]);
  const theGrid = () => { const gs = allGrids(); return gs.find((g) => [...g.querySelectorAll('tr.jqgrow')].some(visible)) || gs[0] || null; };
  const gridRows = () => {
    const g = theGrid();
    return g ? [...g.querySelectorAll('tr.jqgrow')].filter(visible) : [];
  };
  // Năm sinh = 4 chữ số cuối (ô có ngày sinh đủ cũng chỉ lấy năm)
  const yearOf = (s) => { const m = /((?:19|20)\d{2})\D*$/.exec(String(s || '').trim()); return m ? m[1] : ''; };
  const cellText = (c) => norm(c.textContent || '') || norm(c.getAttribute('title') || '');
  const colOf = (c) => String(c.getAttribute('aria-describedby') || '').replace(/^.*?_(?=[A-Z0-9_]+$)/, '');
  const wordRe = (f) => new RegExp('(^|[^a-z0-9])' + f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^a-z0-9]|$)');
  // Ô Họ tên của dòng (để nháy đúp):
  //  1) ô có chữ đúng bằng tên;  2) ô cột tên (…TEN…/HOTEN) có chứa tên;  3) ô ngắn có chứa nguyên cụm tên
  function nameCell(tr, p) {
    const f = fold(p.name), re = wordRe(f), cells = [...tr.cells];
    return cells.find((c) => fold(cellText(c)) === f)
      || cells.find((c) => /TEN|HOTEN/i.test(colOf(c)) && !/PHONG|KHOA|DICHVU|BACSI|NGUOI|DANTOC|TINH|HUYEN|XA/i.test(colOf(c)) && re.test(fold(cellText(c))))
      || cells.find((c) => { const t = fold(cellText(c)); return t.length <= f.length + 20 && re.test(t); })
      || null;
  }
  // Năm sinh của dòng: cột NĂM SINH (#jqgh_grdDSBenhNhan_NAMSINH → ô aria-describedby="grdDSBenhNhan_NAMSINH")
  function rowDateFull(tr) {
    const ds = tr.querySelector('td[aria-describedby$="_NGAYSINH"], td[aria-describedby$="_NAMSINH"]');
    const raw = ds ? cellText(ds) : '';
    const m = /^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/.exec(raw);
    if (m) return p2b(m[1]) + '/' + p2b(m[2]) + '/' + m[3];
    for (const c of tr.cells) {
      const t = cellText(c);
      const m2 = /^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/.exec(t);
      if (m2) return p2b(m2[1]) + '/' + p2b(m2[2]) + '/' + m2[3];
    }
    return '';
  }
  function rowYear(tr) {
    const ys = tr.querySelector('td[aria-describedby="' + GRID_ID + '_NAMSINH"], td[aria-describedby$="_NAMSINH"]');
    return ys ? yearOf(cellText(ys)) : '';
  }
  const rowMaBN = (tr) => { const c = tr.querySelector('td[aria-describedby$="_MABENHNHAN"]'); return c ? cellText(c) : ''; };
  function rowMatches(tr, p) {
    if (p.mabn) { const mb = rowMaBN(tr); if (mb) return mb === p.mabn; }   // Cả lưới: khớp theo MÃ BỆNH NHÂN
    if (!nameCell(tr, p)) return false;
    // Nếu danh sách có đủ ngày/tháng/năm sinh (p.d) VÀ lưới HIS có cột ngày sinh đầy đủ → ưu tiên khớp chính xác cả ngày/tháng/năm
    if (p.d) {
      const full = rowDateFull(tr);
      if (full) return full === p.d;
    }
    // Ngược lại (danh sách chỉ có năm sinh, hoặc lưới chỉ hiện năm sinh) → khớp theo Năm sinh
    const y = rowYear(tr);
    if (y) return y === p.y;
    return [...tr.cells].some((c) => { const t = fold(cellText(c)); return t === p.y || new RegExp('^\\d{1,2}[/\\-.]\\d{1,2}[/\\-.]' + p.y + '$').test(t); });
  }
  // Vì sao không thấy: ghi rõ để biết sửa chỗ nào
  function whyNotFound(p) {
    const gs = allGrids(), rows = gridRows();
    if (!gs.length) return 'không có lưới #' + GRID_ID + ' trên trang (đang ở đúng trang Khám bệnh chưa?)';
    if (!rows.length) {
      const all = gs.reduce((n, g) => n + g.querySelectorAll('tr.jqgrow').length, 0);
      const act = activeTabText();
      return 'lưới #' + GRID_ID + ' không có dòng nào đang hiện (' + gs.length + ' bảng, ' + all + ' dòng kể cả ẩn; thẻ đang mở: "' + (act || '?') + '")';
    }
    const same = rows.filter((tr) => nameCell(tr, p));
    if (same.length) return 'có tên trên lưới nhưng năm sinh là ' + same.map((tr) => rowYear(tr) || '(trống)').join(', ') + ' – danh sách ghi ' + p.y;
    const last = fold(p.name).split(' ').pop();
    const near = rows.map((tr) => { const c = [...tr.cells].find((x) => /TEN|HOTEN/i.test(colOf(x))); return c ? cellText(c) : ''; })
      .filter((t) => t && fold(t).split(' ').pop() === last).slice(0, 3);
    return 'không có trong ' + rows.length + ' dòng của thẻ Tất cả' +(near.length ? ' (tên gần giống: ' + near.join('; ') + ')' : '');
  }
  // Ghi cấu trúc dòng đầu của lưới vào log (cột → giá trị) để kiểm tra khi không tìm thấy
  let gridDumped = false;
  function dumpGrid() {
    if (gridDumped) return; gridDumped = true;
    const tr = gridRows()[0];
    if (!tr) return;
    log('  [lưới] cột của dòng đầu: ' + [...tr.cells].map((c) => (colOf(c) || '?') + '=' + cellText(c).slice(0, 25)).filter((s) => !/=$/.test(s)).join(' | '));
  }
  // Lưới chia trang → hiện hết các dòng trên 1 trang (jqGrid rowNum)
  async function showAllRows() {
    const g = theGrid();
    if (!g) return false;
    const gw = g.ownerDocument.defaultView;
    const pw = gw.wrappedJSObject || (gw === window ? unsafeWindow : gw);
    const $ = pw.jQuery || pw.$;
    if (!$) return false;
    try {
      const $g = $(g), gp = $g.jqGrid('getGridParam') || {};
      const total = Number(gp.records) || 0, shown = gridRows().length;
      if (!total || total <= shown) return false;
      log('  lưới có ' + total + ' bệnh nhân nhưng chỉ hiện ' + shown + ' → cho hiện hết trên 1 trang');
      $g.jqGrid('setGridParam', { rowNum: Math.max(total, 500), page: 1 }).trigger('reloadGrid');
      const t0 = Date.now();
      while (Date.now() - t0 < 6000) { await sleep(400); if (gridRows().length > shown) break; }
      await sleep(500);
      return true;
    } catch (_) { return false; }
  }
  let usedFilter = null;
  function setGridFilter(f, v) {
    f.focus(); setValue(f, v);
    const grid = f.closest('.ui-jqgrid') && f.closest('.ui-jqgrid').querySelector('table.ui-jqgrid-btable');
    try { if (grid && typeof grid.triggerToolbar === 'function') { grid.triggerToolbar(); return; } } catch (_) {}
    pressEnter(f);
  }
  async function findPatient(p) {
    let m = gridRows().filter((tr) => rowMatches(tr, p));
    if (m.length) return m;
    dumpGrid();
    if (await showAllRows()) {
      m = gridRows().filter((tr) => rowMatches(tr, p));
      if (m.length) return m;
    }
    const f = [...document.querySelectorAll('input[id^="gs_"]')]
      .find((e) => visible(e) && /TEN/i.test(e.id) && !/PHONG|KHOA|DICHVU|BACSI|NGUOI/i.test(e.id));
    if (!f) return [];
    log('  không thấy trên lưới đang hiện → lọc theo tên ở ô ' + f.id);
    usedFilter = f;
    setGridFilter(f, p.name);
    const t0 = Date.now();
    while (Date.now() - t0 < 5000) {
      await sleep(400);
      m = gridRows().filter((tr) => rowMatches(tr, p));
      if (m.length) { await sleep(500); return gridRows().filter((tr) => rowMatches(tr, p)); }
    }
    return [];
  }
  let waitTab = null;   // thẻ danh sách đang mở trước khi bấm "Đang khám" (Chờ khám)
  const ACT_RE = /(^|\s)(active|ui-tabs-active|ui-state-active|selected|current)(\s|$)/;
  const isActiveTab = (li) => !!li && (ACT_RE.test(li.className) || li.getAttribute('aria-selected') === 'true' ||
    [...li.querySelectorAll('a')].some((a) => ACT_RE.test(a.className) || a.getAttribute('aria-selected') === 'true'));
  // Các thẻ cùng hàng với #tabDSKham
  function tabSiblings() {
    const k = qsVisible('#tabDSKham');
    if (!k) return [];
    const li = k.closest('li') || k;
    return li.parentElement ? [...li.parentElement.children] : [li];
  }
  const activeTabText = () => { const t = tabSiblings().find(isActiveTab); return t ? norm(t.textContent).slice(0, 30) : ''; };
  // Thẻ "Chờ khám", tìm theo thứ tự:
  //  1) ID bạn nhập trong bảng 📋 (ô "ID thẻ Chờ khám");  2) các ID hay gặp;
  //  3) phần tử bất kỳ trên trang có chữ bắt đầu bằng "Chờ khám" (vd "Chờ khám (12)");
  //  4) thẻ đang mở lúc bấm Đang khám lần trước;  5) thẻ đầu tiên cạnh #tabDSKham
  // Lựa chọn "Chờ khám" của nhóm trạng thái #radTrangthai (nút radio) – lưới danh sách chờ khám
  const WAIT_RADIO = '#radTrangthai > div:nth-of-type(2) > label:nth-of-type(2)';
  const WAIT_IDS = [WAIT_RADIO, '#tabDSCho','#tabDSChoKham', '#tabChoKham', '#tabDSCK', '#tabCho'];
  const radioOf = (el) => {
    if (!el) return null;
    if (el.matches('input[type=radio]')) return el;
    const r = el.querySelector('input[type=radio]');
    if (r) return r;
    const lb = el.closest('label');
    if (lb && lb.htmlFor) { const x = el.ownerDocument.getElementById(lb.htmlFor); if (x && x.type === 'radio') return x; }
    const sib = lb && lb.previousElementSibling;
    return sib && sib.matches('input[type=radio]') ? sib : null;
  };
  const tabItem = (el) => (el && (radioOf(el) ? (el.closest('label') || el) : (el.closest('li') || el.closest('a')))) || el;
  // Cả lưới 1.0.0: thẻ danh sách = "Tất cả" (#tabDSTatCa) – KHÔNG dùng Chờ khám
  const ALL_TAB = '#tabDSTatCa';
  function findWaitTab() {
    const k = qsVisible('#tabDSKham'), kli = tabItem(k);
    { const sels = (B.waitSel ? [B.waitSel.trim().replace(/^(?![#.\[])/, '#')] : []).concat([ALL_TAB]);
      for (const s of sels) { try { const e = qsVisible(s) || document.querySelector(s); if (e) return { el: tabItem(e), how: s }; } catch (_) {} }
      return null; }
    const ok = (e) => e && visible(e) && tabItem(e) !== kli && !(kli && (kli.contains(e) || e.contains(kli)));
    const sels = (B.waitSel ? [B.waitSel.trim().replace(/^(?![#.\[])/, '#')] : []).concat(WAIT_IDS);
    for (const s of sels) { try { const e = qsVisible(s); if (ok(e)) return { el: tabItem(e), how: s }; } catch (_) {} }
    for (const d of allDocs()) {
      const hits = [...d.querySelectorAll('li, a, span, div, button, label')].filter((e) => {
        const t = fold(e.textContent);
        return t.length < 40 && /^(danh sach )?cho kham/.test(t) && ok(e) && !(bModal && bModal.contains(e)) && !e.closest('[id^="cdksk"], [class*="cdksk"]');
      });
      // phần tử nhỏ nhất (trong cùng) có chữ Chờ khám
      const e = hits.find((h) => !hits.some((o) => o !== h && h.contains(o)));
      if (e) return { el: tabItem(e), how: 'chữ "' + norm(e.textContent).slice(0, 25) + '"' };
    }
    if (waitTab && waitTab.isConnected && ok(waitTab)) return { el: waitTab, how: 'thẻ mở trước đó' };
    const sib = tabSiblings().filter((s) => ok(s));
    return sib.length ? { el: sib[0], how: 'thẻ đầu cạnh #tabDSKham' } : null;
  }
  // Trước khi tìm: đứng ở thẻ Chờ khám và chờ lưới có dòng (tối đa 10 giây)
  async function backToWaitTab() {
    const f = findWaitTab();
    if (!f) {
      log('  ⚠ không tìm thấy thẻ Tất cả (#tabDSTatCa) – nhập ID đúng vào ô "ID thẻ Tất cả" trong bảng 📋');
    } else {
      const t = f.el;
      const kli = tabItem(qsVisible('#tabDSKham'));
      const rad = radioOf(t);
      if (rad) {
        // nút radio "Chờ khám" (#radTrangthai): chưa chọn thì bấm vào chữ "Chờ khám"
        if (!rad.checked) {
          log('  chọn "Chờ khám" [' + f.how + '] để tìm bệnh nhân');
          clickEl(t);
          if (!rad.checked) clickEl(rad);
          if (!rad.checked) { rad.checked = true; rad.dispatchEvent(new (rad.ownerDocument.defaultView.Event)('change', { bubbles: true })); }
          try { const w = rad.ownerDocument.defaultView, pw = w.wrappedJSObject || (w === window ? unsafeWindow : w); if (pw.jQuery) pw.jQuery(rad).trigger('change'); } catch (_) {}
          await sleep(2000);   // chờ lưới nạp lại danh sách chờ khám
          log(rad.checked ? '  ✔ đã chọn Chờ khám' : '  ⚠ bấm rồi nhưng "Chờ khám" chưa được chọn');
        }
      } else if (!isActiveTab(t) || (kli && isActiveTab(kli))) {
        const a = t.tagName === 'A' ? t : (t.querySelector('a') || t);
        log('  bấm thẻ Tất cả [' + (t.id ? '#' + t.id : a.id ? '#' + a.id : f.how) + '] để tìm bệnh nhân');
        clickEl(a);
        // jQuery UI tabs đôi khi chỉ nghe sự kiện jQuery → bấm thêm bằng jQuery của trang
        try { const w = a.ownerDocument.defaultView, pw = w.wrappedJSObject || (w === window ? unsafeWindow : w); const $ = pw.jQuery; if ($ && kli && isActiveTab(kli)) $(a).trigger('click'); } catch (_) {}
        await sleep(1500);
        if (kli && isActiveTab(kli) && !isActiveTab(t)) log('  ⚠ đã bấm nhưng thẻ Đang khám vẫn đang mở');
      }
    }
    const t0 = Date.now();
    while (!gridRows().length && Date.now() - t0 < 10000) {
      if (stopFlag || !B.on) throw new Error('Đã dừng');
      await sleep(400);
    }
    if (gridRows().length) await sleep(300);
  }
  // Nháy đúp vào TÊN bệnh nhân → chuyển sang thẻ "Đang khám" (#tabDSKham) → rồi mới làm B1
  // Trang có 2 ô "Chờ khám" (#radTrangthai) / "Đang khám" (#tabDSKham) không?
  const hasKhamTabs = () => !!(qsVisible('#tabDSKham') || qsVisible('#radTrangthai'));
  async function selectRow(tr, p) {
    const td = nameCell(tr, p) || tr.cells[1] || tr.cells[0];
    const w = td.ownerDocument.defaultView;
    clickEl(td);   // chọn dòng
    // 1.2.0: chỉ BẤM 1 LẦN vào tên bệnh nhân (không nháy đúp, không sang thẻ Đang khám) → mở phiếu KSK từ dòng đang chọn
    {
      const selOk = () => tr.getAttribute('aria-selected') === 'true' || tr.classList.contains('ui-state-highlight');
      try { await waitUntil(selOk, 2500, 'dòng bệnh nhân được chọn'); }
      catch (e) { if (stopFlag) throw e; clickEl(td); await sleep(800); }
      log('  bấm tên ' + p.name + (selOk() ? ' (đã chọn dòng)' : ' (⚠ chưa thấy dòng được tô chọn)'));
      await sleep(600);
      return;
    }
    if (!hasKhamTabs()) {   // (luồng cũ – không dùng nữa)
      // Không có ô Chờ khám / Đang khám → chỉ chọn dòng tên bệnh nhân rồi vào B1 luôn
      log('  chọn dòng ' + p.name + ' (trang không có ô Chờ khám/Đang khám → vào B1 luôn)');
      await sleep(800);
      return;
    }
    td.dispatchEvent(new w.MouseEvent('dblclick', { bubbles: true, cancelable: true, detail: 2, view: w }));
    log('  nháy đúp vào tên ' + p.name);
    // hộp xác nhận (nếu HIS hỏi khi bắt đầu khám) → bấm OK
    try {
      const ok = await waitUntil(() => visibleConfirm(), 2500, 'hộp xác nhận');
      log('  bấm OK' + (alertText() ? ': "' + alertText() + '"' : ''));
      clickEl(ok);
    } catch (e) { if (stopFlag) throw e; }
    await sleep(1500);
    // chuyển sang thẻ Đang khám (nhớ thẻ đang mở trước đó – thường là Chờ khám – để quay lại tìm người sau)
    const tab = await waitUntil(() => qsVisible('#tabDSKham'), CONFIG.timeout, '#tabDSKham (thẻ Đang khám)');
    const li = tab.closest('li') || tab;
    const prev = li.parentElement ? [...li.parentElement.children].find((s) => s !== li && isActiveTab(s)) : null;
    if (prev) waitTab = prev;
    const a = tab.tagName === 'A' ? tab : (tab.querySelector('a') || tab);
    clickEl(a);
    log('  bấm thẻ Đang khám (#tabDSKham)');
    await sleep(2000);   // chờ lưới Đang khám nạp
  }
  // Bước kiểm tra: popup Khám phải có đúng tên bệnh nhân (chống mở nhầm người)
  const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // Bệnh nhân ĐÃ chỉ định rồi? Popup Khám mở ra đã có sẵn (đã lưu từ lần trước) đúng những gì script này điền:
  //   mã bệnh ra viện Z00… và Chẩn đoán ban đầu "Khám sức khỏe"
  let skipReason = '';
  function alreadyDone(doc) {
    const v = (s) => { const e = doc.querySelector(s); return e ? String(e.value || '').trim() : ''; };
    const icd = v('#txtMACHANDOANRAVIEN'), cd = fold(v('#txtCHANDOANBANDAU'));
    if (/^Z00/i.test(icd) && /kham suc khoe/.test(cd)) return 'popup đã có sẵn ' + icd + ' + "Khám sức khỏe"';
    return '';
  }
  // Đóng popup Khám KHÔNG lưu (nút X của khung jBox)
  async function closeKhamNoSave() {
    // 1.2.0: popup Tạo phiếu chỉ định dịch vụ còn mở → bấm "Đóng" (#btnHuy) trước (không lưu)
    if (findPopup({ id: DV_POPUP.id })) {
      try { await closeDvPopup(); } catch (e) { if (stopFlag) throw e; }
      const ok = visibleConfirm(); if (ok) { clickEl(isDupWarn(alertText()) ? (cancelOf(ok) || ok) : ok); await sleep(500); }
    }
    // đóng trước các popup con đang mở (chỉ định dịch vụ, phiếu mẫu…) – nút X, không lưu
    for (let k = 0; k < 6; k++) {
      const kf = findPopup(MAIN_POP);
      const kbox = kf && kf.closest('.jBox-wrapper, [id^="jBoxID"]');
      const xs = allDocs().flatMap((d) => [...d.querySelectorAll('.jBox-wrapper .jBox-closeButton')])
        .filter((x) => visible(x) && !(kbox && kbox.contains(x)) && x.closest('.jBox-wrapper').querySelector('iframe'));
      if (!xs.length) break;
      const x = xs[xs.length - 1];
      log('  đóng popup con (không lưu)' + (x.closest('.jBox-wrapper').id ? ' #' + x.closest('.jBox-wrapper').id : ''));
      clickEl(x);
      await sleep(800);
      const ok = visibleConfirm(); if (ok) { clickEl(isDupWarn(alertText()) ? (cancelOf(ok) || ok) : ok); await sleep(500); }
    }
    const f = findPopup(MAIN_POP);
    if (!f) return;
    // 1.2.0: ưu tiên nút "✖ Đóng" (#btn_Close) trong phiếu KSK, không có mới dùng nút X của khung jBox
    let x = null, how = '';
    try { const d = f.contentDocument; x = d && [...d.querySelectorAll(MAIN_POP.closeSel || '#btn_Close')].find((e) => visible(e)); if (x) how = (MAIN_POP.closeSel || '#btn_Close') + ' "✖ Đóng"'; } catch (_) {}
    if (!x) { const box = f.closest('.jBox-wrapper, [id^="jBoxID"]'); x = box && box.querySelector('.jBox-closeButton'); if (x) how = 'nút X'; }
    if (!x) throw new Error('không thấy nút Đóng / X của phiếu KSK – đóng tay rồi bấm Chạy tiếp');
    log('  đóng phiếu KSK (không lưu) bằng ' + how);
    clickEl(x);
    try { const ok = await waitUntil(() => visibleConfirm(), 1500, 'hộp hỏi'); clickEl(isDupWarn(alertText()) ? (cancelOf(ok) || ok) : ok); } catch (e) { if (stopFlag) throw e; }
    try { await waitUntil(() => !findPopup(MAIN_POP), 6000, 'phiếu KSK đóng'); }
    catch (e) { if (stopFlag) throw e; throw new Error('đã bấm X nhưng phiếu KSK chưa đóng – đóng tay rồi bấm Chạy tiếp'); }
  }
  const MAIN_POP = KSK_POPUP;   // 1.2.0: popup chính của mỗi người = phiếu KSK trên 18 tuổi
  const verifyStep = (p) => ({ type: 'custom', label: 'KT', text: 'kiểm tra tên ' + p.name, fn: async (doc) => {
    if (!B.checkName) { log('  (đã tắt kiểm tra tên)'); return; }
    const re = new RegExp('(^|[^a-z0-9])' + escRe(fold(p.name)) + '([^a-z0-9]|$)');
    const t0 = Date.now();
    while (Date.now() - t0 < 5000) {
      if (stopFlag) throw new Error('Đã dừng');
      const vals = [...doc.querySelectorAll('input, textarea')].map((e) => fold(e.value));
      if (vals.some((v) => re.test(v)) || re.test(fold(doc.body ? doc.body.innerText : ''))) {
        log('  ✔ phiếu KSK đúng bệnh nhân: ' + p.name); nameOk = true;
        const why = '';   // 1.2.0: không còn kiểm tra Z00 ở popup Khám – người đã chỉ định nhận biết qua cảnh báo trùng của HIS
        if (why) { skipReason = why; throw new Error('đã chỉ định rồi (' + why + ') → bỏ qua'); }
        return;
      }
      await sleep(300);
    }
    nameBad = true;
    throw new Error('phiếu KSK KHÔNG thấy tên "' + p.name + '" → dừng để kiểm tra (có thể mở nhầm bệnh nhân; nếu phiếu KSK không hiện tên thì bỏ tick "Kiểm tra đúng tên" trong bảng 📋)');
  } });

  async function runOneOf(p) {
    const base = kskCfg();
    const cfg = Object.assign({}, base, { steps: [verifyStep(p)].concat(base.steps) });
    activeIdx = 10; PANEL_LABEL = PROFILES[10].name;
    CONFIG.popups = [cfg];
    CONFIG.print.enabled = true; syncPrintAttr();   // chặn im lặng tab in từ CA
    clsMiss = '';
    try { await runAll(); } finally { CONFIG.popups = PROFILES[10].popups; CONFIG.print.enabled = false; syncPrintAttr(); }
    return lastRunOk;
  }
  // Xong 1 người: tự đóng phiếu KSK (đã ký ở popup chỉ định, phiếu KSK không cần lưu) – hoặc chờ bạn tự đóng
  async function waitKhamClosed() {
    if (!findPopup(MAIN_POP)) return;
    if (B.saveClose) { await sleep(800); await closeKhamNoSave(); return; }
    bStatus('⏳ Chờ bạn đóng phiếu KSK để sang người tiếp theo…');
    log('  ⏳ chờ bạn đóng phiếu KSK…');
    while (findPopup(MAIN_POP)) {
      if (stopFlag || !B.on) throw new Error('Đã dừng');
      await sleep(500);
    }
  }

  // ===== Cả lưới 1.0.0: QUÉT toàn bộ lưới thẻ Tất cả → danh sách =====
  async function scanGrid() {
    if (findPopup(MAIN_POP)) throw new Error('phiếu KSK đang mở → đóng phiếu rồi quét lại');
    const wasOn = B.on; B.on = true;
    try { await backToWaitTab(); } finally { B.on = wasOn; }
    await showAllRows();
    const rows = gridRows(), out = [], seen = new Set();
    rows.forEach((tr) => {
      const c = tr.querySelector('td[aria-describedby$="_TENBENHNHAN"]') || [...tr.cells].find((x) => /TENBENHNHAN|HOTEN/i.test(colOf(x)));
      const name = c ? cellText(c) : '';
      const mabn = rowMaBN(tr), y = rowYear(tr);
      if (!name) return;
      const key = mabn || (fold(name) + '|' + y);
      if (seen.has(key)) return; seen.add(key);
      out.push({ name, d: '', y, mabn, st: 'wait', msg: '' });
    });
    dumpGrid();
    log('🔎 Quét thẻ Tất cả: ' + out.length + ' bệnh nhân' + (rows.length !== out.length ? ' (' + rows.length + ' dòng, bỏ dòng trùng/không có tên)' : ''));
    return out;
  }
  async function scanAndLoad() {
    if (B.on) { bStatus('⚠ Đang chạy – dừng trước khi quét lại'); return false; }
    bStatus('🔎 Đang quét lưới thẻ Tất cả…');
    let list;
    try { list = await scanGrid(); } catch (e) { bStatus('✖ ' + e.message); return false; }
    if (!list.length) { bStatus('✖ Không đọc được bệnh nhân nào trên lưới thẻ Tất cả'); return false; }
    B.list = list; bSave(); bRender();
    bStatus('Đã quét ' + list.length + ' bệnh nhân ở thẻ Tất cả');
    return true;
  }
  function bSummary() {
    const c = (s) => B.list.filter((p) => p.st === s).length;
    return '✔ chỉ định mới ' + c('ok') + ' • đã có sẵn (bỏ qua) ' + c('skip') + ' • không mở được / không thấy ' + (c('nf') + c('dup')) + ' • lỗi ' + c('err') + ' • còn chờ ' + c('wait');
  }
  let nameOk = false, nameBad = false;   // popup Khám đã mở đúng người chưa (để phân biệt "không mở được" với lỗi thật)
  let bStopAfter = false;
  async function batchLoop() {
    if (B.on) return;
    if (running) { bStatus('⚠ Đang chạy một lượt khác – chờ xong rồi bấm lại'); return; }
    if (!B.list.some((p) => p.st === 'wait')) { bStatus('Không còn người nào ở trạng thái "chờ"'); return; }
    B.on = true; bStopAfter = false; stopFlag = false; bRender();
    log('📋 Bắt đầu chạy theo danh sách (' + B.list.filter((p) => p.st === 'wait').length + ' người chờ)');
    let cur = null, processedInBatch = 0;
    try {
      while (B.on) {
        if (bStopAfter) { bStatus('⏸ Đã dừng sau người vừa xong'); break; }
        const i = B.list.findIndex((p) => p.st === 'wait');
        if (i < 0) { bStatus('✔ Đã quét hết: ' + bSummary()); log('📋 Hết danh sách – ' + bSummary()); break; }
        cur = B.list[i]; cur.st = 'run'; cur.msg = ''; bRender();
        bStatus('▶ ' + (i + 1) + '/' + B.list.length + ': ' + cur.name);
        log('📋 [' + (i + 1) + '/' + B.list.length + '] ' + cur.name + ' – ' + (cur.d || cur.y));
        if (findPopup(MAIN_POP)) throw new Error('phiếu KSK đang mở sẵn → đóng phiếu rồi bấm Chạy tiếp');
        await backToWaitTab();
        const rows = await findPatient(cur);
        if (!rows.length) { cur.st = 'nf'; cur.msg = whyNotFound(cur); log('  ⚠ ' + cur.msg); bSave(); bRender(); continue; }
        if (rows.length > 1) { cur.st = 'dup'; cur.msg = rows.length + ' dòng trùng tên + năm sinh → làm tay'; log('  ⚠ ' + cur.msg); bSave(); bRender(); continue; }
        await selectRow(rows[0], cur);
        if (!B.on || stopFlag) throw new Error('Đã dừng');
        skipReason = ''; nameOk = false; nameBad = false;
        const ok = await runOneOf(cur);
        if (!ok && clsMiss && !dupHit && B.on && !stopFlag) {   // 1.2.0: Tự chọn CLS thiếu dịch vụ → KHÔNG ký, đóng phiếu không lưu, sang người sau
          log('  ⏭ ' + cur.name + ': không tìm thấy dịch vụ ' + clsMiss + ' → chưa ký, đóng phiếu không lưu, sang người tiếp theo');
          try { await closeKhamNoSave(); } catch (e) { log('  ⚠ ' + e.message); }
          cur.st = 'err'; cur.msg = 'thiếu dịch vụ ' + clsMiss + ' – chưa chỉ định, chưa ký'; clsMiss = ''; bSave(); bRender();
          cur = null; await sleep(800);
          if (findPopup(MAIN_POP)) throw new Error('phiếu KSK vẫn đang mở – đóng tay rồi bấm Chạy tiếp');
          continue;
        }
        if (!ok && !nameOk && !nameBad && !dupHit && !skipReason && B.on && !stopFlag) {   // HIS không cho mở phiếu KSK (vd mục bị khoá)
          log('  ⏭ ' + cur.name + ': không mở được phiếu KSK (' + (lastRunErr || '?') + ') → bỏ qua');
          try { await closeKhamNoSave(); } catch (_) {}
          { const ok2 = visibleConfirm(); if (ok2) clickEl(ok2); }
          cur.st = 'nf'; cur.msg = 'không mở được phiếu KSK – ' + (lastRunErr || '').slice(0, 60); bSave(); bRender();
          cur = null; await sleep(800);
          continue;
        }
        if (!ok && dupHit && B.on) {   // cảnh báo chỉ định trùng lặp → bỏ qua người này (không phải bạn bấm Dừng)
          skipReason = 'cảnh báo trùng: "' + dupHit.slice(0, 60) + '"';
          stopFlag = false;
        }
        if (!ok && skipReason && !stopFlag) {
          log('  ⏭ ' + cur.name + ': ' + skipReason + ' → bỏ qua, sang người tiếp theo');
          await sleep(800);
          await closeKhamNoSave();
          cur.st = 'skip'; cur.msg = 'đã chỉ định – bỏ qua: ' + skipReason; skipReason = ''; dupHit = ''; bSave(); bRender();
          cur = null; await sleep(800);
          continue;
        }
        if (!ok) throw new Error(stopFlag ? 'Đã dừng' : (lastRunErr || 'có lỗi khi chạy các bước') + ' – xem log (chuột phải tên hàng → Copy log)');
        await waitKhamClosed();
        cur.st = 'ok'; cur.msg = 'đã chỉ định lúc ' + new Date().toLocaleTimeString('vi-VN'); bSave(); bRender();
        cur = null;
        processedInBatch++;
        cleanHiddenPopups();
        if (B.autoReload && processedInBatch >= (Number(B.reloadEvery) || 25) && B.list.some((p) => p.st === 'wait')) {
          log('🔄 Đã xử lý ' + processedInBatch + ' ca → tự tải lại trang HIS để giải phóng RAM và chạy tiếp…');
          bStatus('🔄 Tự tải lại trang giải phóng RAM sau ' + processedInBatch + ' ca…');
          B.autoResume = true;
          bSave();
          await sleep(1200);
          location.reload();
          return;
        }
        await sleep(1000);
      }
    } catch (e) {
      if (cur) { cur.st = 'err'; cur.msg = e.message; }
      log('✖ Danh sách dừng: ' + e.message);
      bStatus('✖ Dừng ở ' + (cur ? cur.name : '') + ': ' + e.message);
    } finally {
      B.on = false;
      B.list.forEach((p) => { if (p.st === 'run') p.st = 'wait'; });
      if (usedFilter) { try { setGridFilter(usedFilter, ''); } catch (_) {} usedFilter = null; }
      bSave(); bRender();
    }
  }

  // ---- Bảng "📋 Theo danh sách" ----
  const mk = (tag, attrs, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (k === 'style') e.style.cssText = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (k === 'checked') e.checked = !!v; else e.setAttribute(k, v);
    }
    kids.flat().forEach((c) => e.append(c && c.nodeType ? c : document.createTextNode(String(c))));
    return e;
  };
  const ST = { wait: ['chờ', '#555'], run: ['đang chạy', '#1565c0'], ok: ['✔ đã chỉ định mới', '#2e7d32'], nf: ['bỏ qua', '#e65100'],
               dup: ['trùng', '#e65100'], err: ['✖ lỗi', '#c62828'], skip: ['đã chỉ định', '#888'] };
  let bModal = null, bTable = null, bStat = null, bRunBtn = null, bLastStatus = '';
  function bStatus(t) { bLastStatus = t; if (bStat) bStat.textContent = t; }
  function bRender() {
    const n = B.list.length, done = B.list.filter((p) => p.st === 'ok').length;
    try { if (typeof window.__cdkskAllBatchState === 'function') window.__cdkskAllBatchState(n ? (B.on ? '⏳ ' : '') + done + '/' + n : ''); } catch (_) {}
    if (!bModal) return;
    bRunBtn.textContent = '▶ Chạy tiếp';
    bRunBtn.disabled = B.on;
    bTable.replaceChildren(mk('tr', {}, ...['#', 'Họ tên', 'Mã BN • Năm sinh', 'Trạng thái', ''].map((t) => mk('th', { style: 'text-align:left;border-bottom:1px solid #999;padding:3px 6px' }, t))),
      ...B.list.map((p, i) => {
        const [lab, col] = ST[p.st] || ST.wait;
        const act = (st, txt, tip) => mk('button', { type: 'button', title: tip, style: 'margin-left:2px;cursor:pointer', onclick: () => { if (B.on) return; p.st = st; p.msg = ''; bSave(); bRender(); } }, txt);
        return mk('tr', { style: p.st === 'run' ? 'background:#e3f2fd' : '' },
          mk('td', { style: 'padding:3px 6px;color:#777' }, i + 1),
          mk('td', { style: 'padding:3px 6px;font-weight:600' }, p.name),
          mk('td', { style: 'padding:3px 6px' }, (p.mabn ? p.mabn + ' • ' : '') + (p.d || p.y)),
          mk('td', { style: 'padding:3px 6px;color:' + col }, lab + (p.msg ? ' – ' + p.msg : '')),
          mk('td', { style: 'padding:3px 6px;white-space:nowrap' }, p.st !== 'wait' ? act('wait', '↻', 'Đặt lại "chờ" để chạy lại người này') : '', p.st === 'wait' ? act('skip', '✕', 'Bỏ qua người này') : ''));
      }));
  }
  function openBatch() {
    if (bModal) { bModal.remove(); bModal = null; }
    const ta = mk('textarea', { rows: '6', placeholder: 'Nguyễn Văn An\t12/03/1980\nTrần Thị Bình;1975\nLê Văn Cường, 05-11-1990', style: 'width:100%;box-sizing:border-box;font:13px monospace;padding:4px' });
    const file = mk('input', { type: 'file', accept: '.csv,.txt', style: 'display:none' });
    const load = (text) => {
      if (B.on) return bStatus('⚠ Đang chạy – dừng trước khi nạp danh sách mới');
      const { out, bad } = parseList(text);
      if (!out.length) return bStatus('✖ Không đọc được dòng nào. Mỗi dòng: Họ tên ; Ngày sinh hoặc Năm sinh');
      if (B.list.some((p) => p.st === 'wait' || p.st === 'err') && B.list.length && !confirm('Thay danh sách cũ (còn người chưa xong) bằng danh sách mới?')) return;
      B.list = out; bSave(); bRender();
      bStatus('Đã nạp ' + out.length + ' người' + (bad.length ? ' • bỏ ' + bad.length + ' dòng không đọc được: ' + bad.slice(0, 3).join('; ') : ''));
    };
    file.addEventListener('change', async () => {
      const f = file.files && file.files[0]; if (!f) return;
      const buf = await f.arrayBuffer();
      let t = new TextDecoder('utf-8').decode(buf);
      if (t.includes('')) { try { t = new TextDecoder('windows-1258').decode(buf); } catch (_) {} }
      ta.value = t; file.value = ''; load(t);
    });
    const cb = (key, label) => mk('label', { style: 'display:block;margin:2px 0;cursor:pointer' },
      mk('input', { type: 'checkbox', checked: B[key], onchange: (e) => { B[key] = e.target.checked; bSave(); } }), ' ' + label);
    const b = (txt, fn, tip) => mk('button', { type: 'button', class: 'btn btn-sm btn-default', title: tip || '', style: 'margin:2px;cursor:pointer', onclick: fn }, txt);
    bTable = mk('table', { style: 'width:100%;border-collapse:collapse;font-size:13px;margin-top:6px' });
    bStat = mk('div', { style: 'margin-top:6px;font-weight:600;color:#1565c0;min-height:18px' }, bLastStatus);
    bRunBtn = b('▶ Chạy tiếp', () => { batchLoop(); }, 'Chạy tiếp những người đang "chờ" (không quét lại)');
    const box = mk('div', { style: 'background:#fff;width:min(740px,95vw);max-height:90vh;overflow-y:auto;margin:auto;border-radius:6px;padding:14px;font-size:13px;color:#222' },
      mk('h4', { style: 'margin:0 0 6px' }, '📋 Chỉ Định KSK Tự Động – Quét danh sách từ HIS & Theo danh sách (v' + SCRIPT_VERSION + ')'),
      mk('div', { style: 'margin-bottom:6px;color:#555' }, 'Mỗi người: bấm tên → Khác → Nhập KSK trên 18 tuổi → Chỉ định CLS → ' + (getMode() === 'cls' ? 'Tự chọn CLS (' + clsCodes().length + ' dịch vụ)' : 'Theo Mẫu 4') + ' → Ký CA → đóng phiếu. Đổi cách chỉ định: chuột phải nút ▶.'),
      mk('div', { style: 'padding:6px;background:#e8f5e9;border:1px solid #c8e6c9;border-radius:4px;margin-bottom:6px' },
        mk('div', { style: 'font-weight:700;color:#2e7d32;margin-bottom:3px' }, 'Cách 1: Quét tự động toàn bộ lưới thẻ Tất cả (#tabDSTatCa)'),
        mk('div', {},
          b('▶ Quét danh sách từ HIS & Chỉ định', async () => { if (await scanAndLoad()) batchLoop(); }, 'Quét toàn bộ lưới thẻ Tất cả rồi tự động chỉ định từng người'),
          b('🔎 Chỉ quét lưới', () => { scanAndLoad(); }, 'Quét lưới thẻ Tất cả đưa vào bảng bên dưới, chưa chạy'))),
      mk('div', { style: 'padding:6px;background:#e3f2fd;border:1px solid #bbdefb;border-radius:4px;margin-bottom:6px' },
        mk('div', { style: 'font-weight:700;color:#1565c0;margin-bottom:3px' }, 'Cách 2: Chỉ định theo danh sách (đối chiếu Họ tên + Ngày/tháng/năm sinh HOẶC chỉ Năm sinh)'),
        ta,
        mk('div', { style: 'margin-top:4px' },
          file,
          b('📂 Chọn file (.csv/.txt)', () => file.click(), 'Nạp danh sách từ file CSV hoặc TXT'),
          b('📥 Nạp vào bảng', () => load(ta.value), 'Đọc danh sách từ ô trên đưa vào bảng theo dõi'),
          b('▶ Nạp danh sách & Chạy', () => { load(ta.value); if (B.list.some((p) => p.st === 'wait')) batchLoop(); }, 'Nạp danh sách và bắt đầu chỉ định ngay'))),
      mk('div', { style: 'margin-top:6px;padding:6px;background:#f5f5f5;border-radius:4px' },
        cb('checkName', 'Kiểm tra đúng tên trong phiếu KSK trước khi chỉ định (khuyên bật – sai tên là dừng)'),
        mk('div', { style: 'margin:2px 0;color:#555' }, 'HIS báo trùng chỉ định → luôn bấm Huỷ, đóng phiếu KSK không lưu, sang người sau. Tự chọn CLS thiếu dịch vụ → không ký, đóng phiếu, sang người sau.'),
        cb('saveClose', 'Ký xong mỗi người tự đóng phiếu KSK (nút X). Bỏ tick = chờ bạn tự đóng phiếu'),
        mk('label', { style: 'display:block;margin:2px 0;cursor:pointer' },
          mk('input', { type: 'checkbox', checked: B.autoReload, onchange: (e) => { B.autoReload = e.target.checked; bSave(); } }),
          ' Tối ưu RAM: Tự tải lại trang HIS sau mỗi ',
          mk('input', { type: 'number', min: '5', max: '200', value: B.reloadEvery || 25, style: 'width:50px;padding:1px 4px',
            onchange: (e) => { B.reloadEvery = Math.max(5, Number(e.target.value) || 25); bSave(); } }),
          ' ca rồi tự chạy tiếp'),
        mk('label', { style: 'display:block;margin:4px 0 0' }, 'ID thẻ Tất cả (để trống = #tabDSTatCa): ',
          mk('input', { type: 'text', value: B.waitSel || '', placeholder: 'vd: tabDSCho', style: 'width:180px;padding:2px 4px',
            onchange: (e) => { B.waitSel = e.target.value.trim(); bSave(); } }),
          b('Thử', () => { const f = findWaitTab(); bStatus(f ? '✔ Thấy thẻ Tất cả: ' + (f.el.id ? '#' + f.el.id + ' ' : '') + '"' + norm(f.el.textContent).slice(0, 25) + '" (tìm theo ' + f.how + ')' : '✖ Không tìm thấy thẻ Tất cả'); }, 'Kiểm tra script tìm được thẻ Tất cả chưa'))),
      mk('div', { style: 'margin-top:6px' },
        bRunBtn,
        b('⏸ Dừng sau người này', () => { if (B.on) { bStopAfter = true; bStatus('⏸ Sẽ dừng sau khi xong người đang chạy'); } }),
        b('⏹ Dừng ngay', () => { if (B.on) { B.on = false; stopFlag = true; bStatus('⏹ Đang dừng…'); } }),
        b('🧹 Dọn RAM ngay', () => { cleanHiddenPopups(); bStatus('🧹 Đã dọn rác popup/iframe ẩn'); }),
        b('📋 Copy tất cả', () => {
          if (!B.list.length) return bStatus('Danh sách đang trống');
          const header = ['STT', 'Họ tên', 'Mã BN', 'Ngày/Năm sinh', 'Trạng thái', 'Ghi chú'].join('\t');
          const rows = B.list.map((p, i) => {
            const stLab = (ST[p.st] || ST.wait)[0];
            return [i + 1, p.name || '', p.mabn || '', p.d || p.y || '', stLab, p.msg || ''].join('\t');
          });
          const out = [header].concat(rows).join('\n');
          const okMsg = () => bStatus('✔ Đã copy toàn bộ ' + B.list.length + ' dòng (dán thẳng vào Excel được)');
          if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(out).then(okMsg, () => prompt('Copy danh sách:', out));
          else prompt('Copy danh sách:', out);
        }, 'Sao chép toàn bộ danh sách và trạng thái vào bộ nhớ tạm để dán ra Excel'),
        b('🗑 Xoá danh sách', () => { if (B.on) return; if (!confirm('Xoá toàn bộ danh sách?')) return; B.list = []; bSave(); bRender(); bStatus('Đã xoá danh sách'); }),
        b('Đóng', () => { bModal.remove(); bModal = null; }, 'Đóng bảng – danh sách vẫn chạy tiếp nếu đang chạy')),
      bStat, bTable);
    bModal = mk('div', { style: 'position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:2147483000;display:flex;padding:20px 0;box-sizing:border-box' }, box);
    bModal.addEventListener('keydown', (e) => e.stopPropagation());   // phím gõ trong bảng không kích hoạt phím tắt HIS
    document.body.appendChild(bModal);
    bRender();
  }
  bRender();
  if (B.autoResume) {
    B.autoResume = false;
    bSave();
    if (B.list.some((p) => p.st === 'wait')) {
      log('🔄 Tự động chạy tiếp danh sách sau khi tải lại trang giải phóng RAM…');
      setTimeout(() => { openBatch(); batchLoop(); }, 3500);
    }
  }

  // ===== Cầu nối cho thanh KSK Auto (hàng Lựa chọn 2–6) =====
  window.__cdkskAll = {
    openBatch,
    names: PROFILES.map((p) => p.name),
    mau(i) {   // bản 1.2.0: cách chỉ định đang dùng → 'M4' hoặc 'CLS (x)'
      if (i !== 10) return '';
      return getMode() === 'cls' ? 'CLS (' + clsCodes().length + ')' : 'M4';
    },
    run(i) {
      if (paused) {
        if (i === activeIdx) paused = false;
        else log('⚠ Đang tạm dừng ở "' + PROFILES[activeIdx].name + '" → bấm lại hàng đó hoặc ' + (pauseKey || CONFIG.resumeKey) + ' để chạy tiếp');
        return;
      }
      if (running) { log('⚠ Đang chạy "' + PROFILES[activeIdx].name + '" – chờ xong hoặc bấm ⏹'); return; }
      if (B.on) { log('⚠ Danh sách đang chạy – dừng danh sách trước'); return; }
      activeIdx = i;
      PANEL_LABEL = PROFILES[i].name;
      CONFIG.popups = i === 10 ? [kskCfg()] : PROFILES[i].popups;   // 1.2.0: dựng lại theo cách chỉ định đang chọn
      CONFIG.print.enabled = true;    // bản 1.1.0: bật móc chặn im lặng tab in từ CA
      syncPrintAttr();
      clsMiss = '';
      log('▶ Chạy: ' + PROFILES[i].name + ' – ' + (getMode() === 'cls' ? 'Tự chọn CLS (' + clsCodes().length + ' dịch vụ)' : 'Theo Mẫu 4'));
      ((PROFILES[i].smart || PROFILES[i].home) ? runSmart(PROFILES[i]) : runAll()).finally(async () => {
        CONFIG.print.enabled = false; syncPrintAttr();
        CONFIG.popups = PROFILES[i].popups;
        // trùng chỉ định / thiếu dịch vụ → đóng phiếu không lưu (người đang chọn)
        if (i === 10 && (dupHit || clsMiss)) {
          log('  ' + (dupHit ? 'HIS báo trùng chỉ định' : 'thiếu dịch vụ ' + clsMiss) + ' → đóng phiếu KSK không lưu, chưa ký');
          const sf = stopFlag; stopFlag = false;
          try { await closeKhamNoSave(); } catch (e) { log('  ⚠ ' + e.message); }
          stopFlag = sf; dupHit = ''; clsMiss = '';
        } else if (i === 10 && lastRunOk && findPopup(MAIN_POP)) {   // ký xong → đóng phiếu KSK (✖ Đóng)
          try { await sleep(800); await closeKhamNoSave(); log('✔ Đã đóng phiếu KSK'); } catch (e) { log('  ⚠ ' + e.message); }
        }
      });
    },
    stop() { stopFlag = true; log('Yêu cầu dừng…'); },
    resume() { if (paused) { paused = false; log('  (F9 từ cửa sổ nổi)'); } },
    openMenu(anchor) {   // bảng cài đặt chung: tự xác nhận CA, tự in, cân nặng/HA, Dừng, Copy log
      if (menu.style.display !== 'none') { menu.style.display = 'none'; return; }
      menu.style.display = 'block';
      const r = anchor ? anchor.getBoundingClientRect() : { left: 20, top: 20, bottom: 20 };
      const h = menu.offsetHeight || 180, w = menu.offsetWidth || 300;
      const top = r.bottom + 4 + h > window.innerHeight ? Math.max(0, r.top - 4 - h) : r.bottom + 4;
      menu.style.left = Math.max(0, Math.min(r.left - w + 40, window.innerWidth - w)) + 'px';
      menu.style.top = top + 'px';
    },
  };
  // Tiện cho debug trong Console
  unsafeWindow[SCRIPT_ID] = { PROFILES, run: runAll, stop: () => (stopFlag = true), checkHooks: () => checkHooks(true), CONFIG };
  log('Sẵn sàng. Bấm 1 trong 7 nút để chạy.');
})();
