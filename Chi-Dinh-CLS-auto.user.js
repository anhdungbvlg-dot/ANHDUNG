// ==UserScript==
// @name         Chỉ Định KSK Tự Động
// @namespace    https://bvbacgiang.vncare.vn/cdkskall
// @version      1.4.0
// @description  Bản 1.4.0: chỉ định CLS khám sức khoẻ trên 18 tuổi (Mẫu theo tên/số hoặc Tự chọn CLS theo bộ hợp đồng + giới tính), kiểm tra dịch vụ đã có (VPI01T001.21) trước khi mở phiếu, quét lưới có bộ lọc, báo cáo Excel, mật khẩu CA mã hoá, 4 cách vào chỉ định CLS.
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
// @updateURL    https://raw.githubusercontent.com/anhdungbvlg-dot/ANHDUNG/main/Chi-Dinh-CLS-auto.user.js
// @downloadURL  https://raw.githubusercontent.com/anhdungbvlg-dot/ANHDUNG/main/Chi-Dinh-CLS-auto.user.js
// ==/UserScript==
// LƯU Ý @updateURL: Tampermonkey tự tải bản trên GitHub khi số @version ở đó LỚN HƠN bản đang cài.
//   Muốn tự sửa trên máy mà không bị ghi đè: Tampermonkey → script này → Cài đặt → bỏ tick "Kiểm tra cập nhật".
//
// LỊCH SỬ
//  1.4.0 (18/12/2026)
//   Sửa: gộp một khối ==UserScript== (bản cũ có 2 dòng đóng, @match/@grant bị bỏ qua) • đồng bộ số bản
//        • mật khẩu CA không còn lưu chữ thường: mã hoá AES bằng mật khẩu riêng, hoặc chỉ lưu tài khoản
//        • B10 chọn mẫu theo tên/số mẫu trong lưới (không theo vị trí dòng), không thấy / thấy 2 dòng → dừng, báo
//        • chỉ tự đóng tab onehealth2 mở ra trong 60 giây sau khi script bấm Ký CA, khi lượt chạy còn sống
//        • trang ausca.vnpt.vn: chỉ điền đúng ô tài khoản (#Username / name=Username), không điền ô chữ bất kỳ
//   Mới: bộ CLS theo hợp đồng/đoàn (nhiều bộ, chọn trước khi quét) • dịch vụ theo giới tính (chỉ nữ / chỉ nam)
//        • báo cáo sau quét xuất Excel (.xlsx) • quét lưới theo khoảng giờ tiếp nhận / tên đoàn
//        • kiểm tra dịch vụ đã có trong lượt khám (VPI01T001.21) trước khi mở phiếu, bỏ qua kèm lý do;
//          nhớ người đã chỉ định trong ngày để lần quét sau không chạy lại
//        • "Cách vào chỉ định CLS" (chuột phải ▶): 1 mở thẳng phiếu KSK • 2 mở thẳng popup chỉ định
//          • 3 gọi thẳng hàm lưu (chưa cấu hình) • 4 cách cũ Khác → KSK trên 18 tuổi (mặc định)
//  1.3.0 / 1.2.0: luồng phiếu KSK trên 18 tuổi, Tự chọn CLS, ký CA, quét lưới thẻ Tất cả

// Thanh "CĐ Khám Sức Khỏe" (trang Khám bệnh): ▶ chạy | ⏹ dừng | chuột phải = cài đặt
// Script này chạy ĐỘC LẬP với Panel Khám (tên bộ máy, khoá lưu, ID thanh đều riêng) nên cài cùng lúc được.
(function () {
  'use strict';
  // Lớp dự phòng: tab onehealth2.vncare.vn bị plugin CA mở độc lập khi script đang chạy → tự đóng tab
  // 1.4.0: CHỈ đóng tab do chính lượt chạy mở ra, cần đủ 4 điều kiện:
  //   (1) lượt chạy còn sống (nhịp cdkskall_active_ts cập nhật mỗi 5 giây, mới hơn 30 giây)
  //   (2) tab mở trong 60 giây sau khi script bấm Ký CA (#btnKyCa) – mỗi lần bấm đóng tối đa 3 tab
  //   (3) tab được mở từ trang HIS (có window.opener hoặc trang trước là bvbacgiang.vncare.vn)
  //   (4) là tab riêng (không phải khung bên trong trang khác)
  // Tab bạn tự mở để xem kết quả (gõ địa chỉ, dấu trang, ngoài khoảng 60 giây) được giữ nguyên.
  if (location.hostname === 'onehealth2.vncare.vn') {
    const beat = Number(GM_getValue('cdkskall_active_ts', 0));
    let ex = {};
    try { ex = JSON.parse(GM_getValue('cdkskall.tabExpect.v1', '') || '{}') || {}; } catch (_) { ex = {}; }
    let fromHis = false;
    try { fromHis = !!window.opener; } catch (_) { fromHis = true; }   // opener khác nguồn vẫn là tab do trang khác mở
    if (!fromHis) fromHis = /^https:\/\/bvbacgiang\.vncare\.vn\//.test(document.referrer || '');
    const now = Date.now();
    if (window.top === window.self && fromHis && beat && now - beat < 30000 &&
        ex.ts && now - ex.ts < 60000 && Number(ex.left) > 0) {
      ex.left = Number(ex.left) - 1;
      GM_setValue('cdkskall.tabExpect.v1', JSON.stringify(ex));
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
      // bản 1.4.0: thêm "• Cx" = cách vào chỉ định CLS đang dùng (C1…C4)
      const mau=h('span',{style:'font-weight:700;color:#c62828;margin-left:2px',title:'Cách chỉ định đang dùng: M4 = Theo mẫu số 4 • CLS (x) = Tự chọn x dịch vụ (+giới = có dịch vụ theo giới tính) • C1…C4 = cách vào chỉ định CLS (chuột phải nút ▶ để đổi)'});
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
  const SCRIPT_VERSION = '1.4.0';   // nhớ đổi cùng @version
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
    {"type":"pickMau","label":"B10","in":{"discovered":true}},   // 1.4.0: chọn mẫu theo TÊN/SỐ trong cột lưới (không theo ID dòng)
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
  const KEY_MODE = 'cdkskall.mode.v1';    // 'm4' (Theo mẫu ở Phiếu mẫu, mặc định) | 'cls' (Tự chọn CLS)
  const KEY_CLS = 'cdkskall.cls.v1';      // (bản cũ) [mã dịch vụ đã tick] – 1.4.0 tự chuyển thành bộ "Mặc định"
  const KEY_CA = 'cdkskall.ca.v1';        // (bản cũ, mật khẩu chữ thường) – 1.4.0 chuyển sang KEY_CA2 rồi XOÁ
  const KEY_CA2 = 'cdkskall.ca.v2';       // 1.4.0: { user, mode: 'enc' | 'user', enc: { s, i, c } } – mật khẩu CA đã mã hoá
  const KEY_SETS = 'cdkskall.sets.v1';    // 1.4.0: { active, list: [{ id, name, sel: { mã: 'all' | 'f' | 'm' } }] }
  const KEY_MAU = 'cdkskall.mau.v1';      // 1.4.0: tên hoặc số mẫu trong Phiếu mẫu (mặc định "4")
  const KEY_WAY = 'cdkskall.way.v1';      // 1.4.0: cách vào chỉ định CLS '1' | '2' | '3' | '4' (mặc định)
  const KEY_LEARN = 'cdkskall.learn.v1';  // 1.4.0: mẫu địa chỉ phiếu KSK / popup chỉ định học được khi chạy cách 4
  const KEY_PRE = 'cdkskall.precheck.v1'; // 1.4.0: '1' = đọc dịch vụ đã có (VPI01T001.21) trước khi mở phiếu
  const KEY_DONE = 'cdkskall.done.v1';    // 1.4.0: { date, ids: { khoá: { at, how, name } } } – người đã làm trong ngày
  const KEY_DIAG = 'cdkskall.diag.v1';    // 1.4.0: '1' = ghi log tên chức năng HIS gọi (cho cách 2, 3)
  const KEY_TABX = 'cdkskall.tabExpect.v1'; // 1.4.0: { ts, left } – tab onehealth2 được phép tự đóng sau khi bấm Ký CA
  const jget = (k, d) => { try { const v = JSON.parse(GM_getValue(k, '') || 'null'); return v == null ? d : v; } catch (_) { return d; } };
  const jset = (k, v) => GM_setValue(k, JSON.stringify(v));
  const getMode = () => (GM_getValue(KEY_MODE, 'm4') === 'cls' ? 'cls' : 'm4');
  const getMau = () => String(GM_getValue(KEY_MAU, '4') || '').trim() || '4';
  const getWay = () => { const w = String(GM_getValue(KEY_WAY, '4')); return ['1', '2', '3', '4'].includes(w) ? w : '4'; };
  const WAY_NAME = { '1': 'Cách 1 – mở thẳng phiếu KSK', '2': 'Cách 2 – mở thẳng popup chỉ định', '3': 'Cách 3 – gọi thẳng lưu chỉ định', '4': 'Cách 4 – Khác → KSK trên 18 tuổi' };
  const precheckOn = () => GM_getValue(KEY_PRE, '1') !== '0';

  // ---- 1.4.0: BỘ CLS theo hợp đồng / đoàn + theo giới tính ----
  // sel[mã] = 'all' (mọi người) | 'f' (chỉ nữ) | 'm' (chỉ nam); không có = không chỉ định
  function getSets() {
    let s = jget(KEY_SETS, null);
    if (!s || !Array.isArray(s.list) || !s.list.length) {
      const old = jget(KEY_CLS, []), sel = {};
      (Array.isArray(old) ? old : []).forEach((c) => { if (CLS_NAME[c]) sel[c] = 'all'; });
      s = { active: 'mac-dinh', list: [{ id: 'mac-dinh', name: 'Mặc định', sel }] };
      jset(KEY_SETS, s);
    }
    if (!s.list.some((x) => x.id === s.active)) s.active = s.list[0].id;
    return s;
  }
  const activeSet = () => { const s = getSets(); return s.list.find((x) => x.id === s.active) || s.list[0]; };
  // gt: 'f' nữ | 'm' nam | '' chưa rõ (chưa rõ → chỉ lấy dịch vụ "Mọi người")
  const clsCodes = (gt, set) => {
    const sel = (set || activeSet()).sel || {};
    return CLS_LIST.map((x) => x[0]).filter((c) => sel[c] === 'all' || (!!gt && sel[c] === gt));   // giữ thứ tự danh sách
  };
  const clsAllCount = (set) => Object.keys((set || activeSet()).sel || {}).filter((c) => CLS_NAME[c]).length;
  const setNeedsGender = (set) => Object.entries((set || activeSet()).sel || {}).some(([c, v]) => CLS_NAME[c] && (v === 'f' || v === 'm'));
  const GT_NAME = { f: 'Nữ', m: 'Nam', '': '' };
  const planLabel = () => (getMode() === 'cls' ? 'Bộ CLS "' + activeSet().name + '"' : 'Mẫu "' + getMau() + '"');

  // ---- 1.4.0: MẬT KHẨU CA MÃ HOÁ (PBKDF2-SHA256 200.000 vòng + AES-GCM, khoá = mật khẩu riêng) ----
  // Đĩa chỉ giữ bản mã hoá. Mật khẩu CA đã giải mã chỉ nằm trong bộ nhớ của tab HIS này (mất khi tải lại trang).
  let caPass = '';
  let caNotice = '';
  const caStore = () => { const v = jget(KEY_CA2, null); return v && typeof v === 'object' ? Object.assign({ user: '', mode: 'enc', enc: null }, v) : null; };
  function caMigrate() {   // bản cũ lưu mật khẩu chữ thường → giữ tài khoản, dùng mật khẩu cho phiên này, XOÁ bản chữ thường
    if (caStore()) { if (GM_getValue(KEY_CA, '')) GM_setValue(KEY_CA, ''); return; }
    const old = jget(KEY_CA, null);
    jset(KEY_CA2, { user: (old && old.user) || '', mode: 'enc', enc: null });
    if (old && old.pass) { caPass = String(old.pass); caNotice = 'Đã xoá mật khẩu CA lưu dạng chữ thường của bản cũ. Mật khẩu vẫn dùng được trong tab này; nhập mật khẩu riêng rồi bấm Lưu để lưu lại dạng mã hoá.'; }
    GM_setValue(KEY_CA, '');
  }
  const getCA = () => {
    const st = caStore() || { user: '', mode: 'enc', enc: null };
    return { user: st.user || '', pass: st.mode === 'user' ? '' : caPass, mode: st.mode, hasEnc: !!st.enc, locked: st.mode === 'enc' && !!st.enc && !caPass };
  };
  const b64 = (u8) => { let s = ''; u8.forEach((x) => { s += String.fromCharCode(x); }); return btoa(s); };
  const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  async function caKey(master, salt) {
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(master), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 200000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function caEncrypt(pass, master) {
    const s = crypto.getRandomValues(new Uint8Array(16)), i = crypto.getRandomValues(new Uint8Array(12));
    const c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: i }, await caKey(master, s), new TextEncoder().encode(pass)));
    return { s: b64(s), i: b64(i), c: b64(c) };
  }
  async function caDecrypt(enc, master) {
    const p = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(enc.i) }, await caKey(master, unb64(enc.s)), unb64(enc.c));
    return new TextDecoder().decode(p);
  }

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
  // 1.4.0 – Cách 2: mở thẳng popup chỉ định dịch vụ (không qua phiếu KSK) – dùng địa chỉ học được ở cách 4
  function dvCfg() {
    return {
      id: DV_POPUP.id, label: 'popup chỉ định dịch vụ (cách 2)', openFn: 'dv', readySelector: '#btnKyCa', anyFresh: true, keepOpen: true,
      steps: [],
      afterSteps: [...(getMode() === 'cls' ? STEPS_CLS : STEPS_M4), KY_CA, {"type":"closeDV","label":"B14"}],
      sign: false,
    };
  }
  PROFILES[10] = { name: "CĐ Khám Sức Khỏe", print: false, popups: [kskCfg()] };
  CONFIG.popups = PROFILES[10].popups;   // script tách riêng: chỉ có CĐ Khám Sức Khỏe

  /* =====================================================================
   *  TRANG ĐĂNG NHẬP SmartCA ausca.vnpt.vn (khung trong HIS)
   *  1.4.0: chỉ khi lượt chạy còn sống (nhịp mới hơn 30 giây). Chỉ điền khi thấy ĐÚNG ô tài khoản
   *  (#Username hoặc name="Username"), không điền vào ô chữ bất kỳ. Mật khẩu CA không còn lưu chữ thường:
   *  khung này hỏi trang HIS (đang chạy, đã mở khoá) qua postMessage. Không có mật khẩu → chỉ điền tài khoản,
   *  không bấm đăng nhập, bạn tự gõ. Vừa thử trong 90 giây → không thử lại (tránh khoá tài khoản khi sai mật khẩu).
   * ===================================================================== */
  if (location.hostname === 'ausca.vnpt.vn') {
    const active = Number(GM_getValue('cdkskall_active_ts', 0));
    if (!active || Date.now() - active > 30000) return;
    const last = Number(GM_getValue('cdkskall.caTry.v1', 0));
    if (Date.now() - last < 90000) return;
    const HIS = 'https://bvbacgiang.vncare.vn';
    const fill = (el, v) => { el.focus(); el.value = v; ['input', 'change'].forEach((t) => el.dispatchEvent(new Event(t, { bubbles: true }))); };
    const askHis = () => new Promise((res) => {
      let done = false;
      const on = (e) => {
        if (e.origin !== HIS || !e.data || !e.data.cdkskCaResp) return;
        done = true; window.removeEventListener('message', on); res(e.data);
      };
      window.addEventListener('message', on);
      const ts = new Set();
      try { if (window.parent !== window) ts.add(window.parent); } catch (_) {}
      try { if (window.top !== window) ts.add(window.top); } catch (_) {}
      try { if (window.opener) { ts.add(window.opener); ts.add(window.opener.top); } } catch (_) {}
      ts.forEach((t) => { try { t.postMessage({ cdkskCaReq: 1 }, HIS); } catch (_) {} });
      setTimeout(() => { if (!done) { window.removeEventListener('message', on); res(null); } }, 3000);
    });
    (async () => {
      let u = null, pw = null;
      for (let k = 0; k < 50 && !(u && pw); k++) {
        u = document.getElementById('Username') || document.querySelector('input[name="username" i]');
        const pws = [...document.querySelectorAll('input[type="password"]')];
        pw = document.getElementById('txtPassword') || (pws.length === 1 ? pws[0] : null);
        if (!(u && pw)) await new Promise((r) => setTimeout(r, 300));
      }
      if (!u || !pw) return;   // không thấy đúng ô tài khoản / mật khẩu → bạn tự đăng nhập
      const ca = await askHis();
      if (!ca || !ca.user) return;
      GM_setValue('cdkskall.caTry.v1', Date.now());
      if (!String(u.value || '').trim()) fill(u, String(ca.user));
      if (!ca.pass) return;    // chưa mở khoá / chỉ lưu tài khoản → không bấm đăng nhập
      fill(pw, String(ca.pass));
      const b = document.getElementById('button') || document.querySelector('button[type="submit"], input[type="submit"]');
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
        <input id="ad-ca-user" placeholder="Tài khoản CA" autocomplete="off" style="${inCss()};width:50%">
        <input id="ad-ca-pass" type="password" placeholder="Mật khẩu CA" autocomplete="new-password" style="${inCss()};width:50%">
      </div>
      <label style="display:block;cursor:pointer"><input type="radio" name="ad-ca-mode" value="enc"> Lưu mật khẩu CA đã mã hoá bằng mật khẩu riêng</label>
      <label style="display:block;cursor:pointer"><input type="radio" name="ad-ca-mode" value="user"> Chỉ lưu tài khoản (bạn tự gõ mật khẩu CA khi ký)</label>
      <input id="ad-ca-master" type="password" placeholder="Mật khẩu riêng (khác mật khẩu CA, ít nhất 6 ký tự)" autocomplete="new-password" style="${inCss()};width:100%;margin-top:2px">
      <div style="margin-top:3px">
        <button id="ad-ca-save" style="${btnCss()};padding:2px 6px">Lưu</button><button id="ad-ca-unlock" style="${btnCss()};padding:2px 6px">🔓 Mở khoá</button><button id="ad-ca-lock" style="${btnCss()};padding:2px 6px">🔒 Khoá</button><button id="ad-ca-del" style="${btnCss()};margin-right:0;padding:2px 6px">🗑 Xoá</button>
      </div>
      <div id="ad-ca-st" style="font-size:11px;margin-top:1px"></div>
      <div style="margin-top:6px;font-weight:bold">🚪 Cách vào chỉ định CLS:</div>
      <label style="display:block;cursor:pointer"><input type="radio" name="ad-way" value="4"> Cách 4: Khác → Nhập KSK trên 18 tuổi (mặc định)</label>
      <label style="display:block;cursor:pointer"><input type="radio" name="ad-way" value="1"> Cách 1: mở thẳng phiếu KSK rồi bấm Chỉ định CLS</label>
      <label style="display:block;cursor:pointer"><input type="radio" name="ad-way" value="2"> Cách 2: mở thẳng popup chỉ định dịch vụ (bỏ phiếu KSK)</label>
      <label style="display:block;cursor:pointer"><input type="radio" name="ad-way" value="3"> Cách 3: gọi thẳng chức năng lưu chỉ định của HIS</label>
      <div id="ad-way-st" style="font-size:11px"></div>
      <label style="display:block;cursor:pointer"><input type="checkbox" id="ad-diag"> 🔎 Ghi log cho cách 2, 3 (tên chức năng HIS gọi, không ghi dữ liệu bệnh nhân)</label>
      <div style="margin-top:6px;font-weight:bold">🧪 Cách chỉ định (sau nút Chỉ định CLS):</div>
      <label style="display:block;cursor:pointer"><input type="radio" name="ad-mode" value="m4"> Theo mẫu ở Phiếu mẫu – tên hoặc số mẫu:</label>
      <input id="ad-mau" placeholder="vd 4 hoặc KSK hợp đồng" autocomplete="off" style="${inCss()};width:100%;margin:1px 0 2px">
      <label style="display:block;cursor:pointer"><input type="radio" name="ad-mode" value="cls"> Tự chọn CLS theo bộ dịch vụ (bên dưới)</label>
      <div id="ad-cls" style="display:none"></div>
      <div style="margin-top:6px;font-weight:bold">✅ Kiểm tra trước khi mở phiếu:</div>
      <label style="display:block;cursor:pointer"><input type="checkbox" id="ad-pre"> Đọc dịch vụ đã có trong lượt khám (như Soi Ca Bệnh), đã có chỉ định thì bỏ qua</label>
      <div style="display:flex;gap:4px;align-items:center;margin-top:2px"><span id="ad-done-st" style="font-size:11px;flex:1"></span><button id="ad-done-clr" style="${btnCss()};margin-right:0;padding:1px 6px">Xoá DS hôm nay</button></div>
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

  // ---- 1.4.0: danh sách người đã làm trong ngày (lần quét sau không chạy lại) ----
  const p2d = (x) => String(x).padStart(2, '0');
  function todayStr() { const d = new Date(); return d.getFullYear() + '-' + p2d(d.getMonth() + 1) + '-' + p2d(d.getDate()); }
  function nowHM() { const d = new Date(); return p2d(d.getHours()) + ':' + p2d(d.getMinutes()); }
  function doneStore() { const v = jget(KEY_DONE, null); return v && v.date === todayStr() && v.ids ? v : { date: todayStr(), ids: {} }; }
  function doneKey(p) { return p && p.mabn ? 'bn:' + String(p.mabn).toLowerCase() : (p && p.tnId ? 'tn:' + p.tnId : ''); }
  function doneGet(p) { const k = doneKey(p); return k ? doneStore().ids[k] || null : null; }
  function doneAdd(p, how) {
    const k = doneKey(p); if (!k) return;
    const s = doneStore(); s.ids[k] = { at: nowHM(), how: how || '', name: p.name || '' }; jset(KEY_DONE, s);
    try { renderDone(); } catch (_) {}
  }
  function renderDone() {
    const e = menu.querySelector('#ad-done-st'); if (!e) return;
    const n = Object.keys(doneStore().ids).length;
    e.textContent = 'Đã làm hôm nay: ' + n + ' người' + (n ? ' (lần quét sau tự bỏ qua)' : '');
  }

  // ---- 1.4.0: học mẫu địa chỉ (cho cách 1, 2) từ lượt chạy cách 4 ----
  // Giá trị trong địa chỉ trùng giá trị một cột của dòng bệnh nhân → thay bằng {TÊN_CỘT}.
  // Còn số dài / mã dài không đoán được → cách đó "chưa cấu hình" (không đoán bừa).
  function learnStore() { const v = jget(KEY_LEARN, {}); return v && typeof v === 'object' ? v : {}; }
  function learnOk(kind) { const x = learnStore()[kind]; return !!(x && x.tpl && !(x.bad || []).length); }
  function learnSrc(kind, src, rd) {
    if (!src || /^about:/i.test(src) || !rd) return;
    let u; try { u = new URL(src, location.href); } catch (_) { return; }
    if (u.origin !== location.origin) return;
    const vals = Object.entries(rd).map(([k, v]) => [k, String(v == null ? '' : v).trim()]).filter(([, v]) => v.length >= 2);
    const bad = [], used = [], out = [];
    for (const [k, v] of new URLSearchParams(u.search)) {
      const hit = v.length >= 2 ? vals.find(([, x]) => x === v) : null;
      if (hit) { out.push(encodeURIComponent(k) + '={' + hit[0] + '}'); used.push(k + '←' + hit[0]); continue; }
      if (/^\d{4,}$/.test(v) || /^[0-9a-f-]{16,}$/i.test(v)) bad.push(k);
      out.push(encodeURIComponent(k) + '=' + encodeURIComponent(v));
    }
    const tpl = u.pathname + (out.length ? '?' + out.join('&') : '') + u.hash;
    const s = learnStore(); s[kind] = { tpl, bad, used, at: new Date().toLocaleString('vi-VN') }; jset(KEY_LEARN, s);
    log('  📚 học địa chỉ ' + (kind === 'ksk' ? 'phiếu KSK (cho cách 1)' : 'popup chỉ định (cho cách 2)') + ': ' + tpl +
        (bad.length ? ' – còn tham số chưa đoán được: ' + bad.join(', ') + ' → cách ' + (kind === 'ksk' ? '1' : '2') + ' CHƯA dùng được' : ' – đủ tham số'));
    try { renderWay(); } catch (_) {}
  }
  function buildSrc(kind, rd) {
    const x = learnStore()[kind]; if (!x || !x.tpl) return '';
    let miss = false;
    const path = x.tpl.replace(/\{([A-Za-z0-9_]+)\}/g, (m, k) => { const v = rd && rd[k] != null ? String(rd[k]).trim() : ''; if (!v) miss = true; return encodeURIComponent(v); });
    return miss ? '' : location.origin + path;
  }
  function renderWay() {
    const e = menu.querySelector('#ad-way-st'); if (!e) return;
    const L = learnStore();
    const st = (k, n) => { const x = L[k]; return !x ? 'cách ' + n + ' chưa học địa chỉ (chạy 1 người bằng cách 4 trước)' : (x.bad || []).length ? 'cách ' + n + ' chưa cấu hình (thiếu ' + x.bad.join(', ') + ')' : 'cách ' + n + ' sẵn sàng (học lúc ' + x.at + ')'; };
    e.textContent = 'Đang dùng: ' + WAY_NAME[getWay()] + ' • ' + st('ksk', 1) + ' • ' + st('dv', 2) + ' • cách 3 chưa cấu hình, cần log. Cách chưa dùng được sẽ tự chạy cách 4.';
  }

  // ---- 1.4.0: Tài khoản ký CA – mật khẩu mã hoá hoặc chỉ lưu tài khoản ----
  caMigrate();
  {
    const cu = panel.querySelector('#ad-ca-user'), cp = panel.querySelector('#ad-ca-pass'), cm = panel.querySelector('#ad-ca-master');
    const stEl = panel.querySelector('#ad-ca-st');
    const modeRadios = [...panel.querySelectorAll('input[name="ad-ca-mode"]')];
    const curMode = () => (modeRadios.find((r) => r.checked) || {}).value || 'enc';
    const show = (extra) => {
      const ca = getCA();
      cm.style.display = curMode() === 'enc' ? '' : 'none';
      stEl.textContent = (extra ? extra + ' ' : '') + (caNotice ? caNotice + ' ' : '') + 'Tài khoản: ' + (ca.user || '(trống)') + ' • Mật khẩu CA: ' +
        (ca.mode === 'user' ? 'không lưu (bạn tự gõ khi ký)' : ca.hasEnc ? (ca.locked ? 'đã mã hoá, đang KHOÁ (khi chạy sẽ hỏi mật khẩu riêng)' : 'đã mã hoá, đang mở trong tab này') : caPass ? 'chỉ có trong tab này, chưa lưu' : 'chưa lưu');
    };
    const ca0 = getCA(); cu.value = ca0.user; cp.value = '';
    modeRadios.forEach((r) => { r.checked = r.value === (ca0.mode === 'user' ? 'user' : 'enc'); r.onchange = () => show(); });
    panel.querySelector('#ad-ca-save').onclick = async () => {
      const user = cu.value.trim(), mode = curMode(), old = caStore() || {};
      if (mode === 'user') {
        jset(KEY_CA2, { user, mode: 'user', enc: null }); caPass = ''; caNotice = ''; cp.value = ''; cm.value = '';
        log('🔑 Đã lưu tài khoản CA' + (user ? ' "' + user + '"' : ' (trống)') + ' – không lưu mật khẩu');
        return show('✔ Đã lưu.');
      }
      const pass = cp.value || caPass, master = cm.value;
      if (!pass) {
        if (old.enc && old.mode === 'enc') { jset(KEY_CA2, Object.assign({}, old, { user })); log('🔑 Đã lưu tài khoản CA "' + user + '" (giữ mật khẩu đã mã hoá)'); return show('✔ Đã lưu tài khoản.'); }
        return show('✖ Nhập mật khẩu CA.');
      }
      if (!master || master.length < 6) return show('✖ Mật khẩu riêng cần ít nhất 6 ký tự.');
      if (master === pass) return show('✖ Mật khẩu riêng phải khác mật khẩu CA.');
      try {
        const enc = await caEncrypt(pass, master);
        jset(KEY_CA2, { user, mode: 'enc', enc }); caPass = pass; caNotice = ''; cp.value = ''; cm.value = '';
        log('🔑 Đã lưu tài khoản CA "' + user + '" + mật khẩu CA đã mã hoá');
        show('✔ Đã lưu (mã hoá).');
      } catch (e) { show('✖ Không mã hoá được: ' + e.message); }
    };
    panel.querySelector('#ad-ca-unlock').onclick = async () => {
      const st = caStore();
      if (!st || st.mode !== 'enc' || !st.enc) return show('✖ Chưa có mật khẩu mã hoá để mở.');
      if (caPass) return show('Đang mở sẵn.');
      if (!cm.value) return show('✖ Nhập mật khẩu riêng vào ô trên rồi bấm Mở khoá.');
      try { caPass = await caDecrypt(st.enc, cm.value); cm.value = ''; log('🔓 Đã mở khoá mật khẩu CA cho tab này'); show('✔ Đã mở khoá.'); }
      catch (_) { show('✖ Sai mật khẩu riêng.'); }
    };
    panel.querySelector('#ad-ca-lock').onclick = () => { if (caStore() && caStore().enc) caPass = ''; log('🔒 Đã khoá mật khẩu CA'); show('✔ Đã khoá.'); };
    panel.querySelector('#ad-ca-del').onclick = () => {
      if (!confirm('Xoá tài khoản và mật khẩu CA đã lưu trên máy này?')) return;
      GM_setValue(KEY_CA2, ''); GM_setValue(KEY_CA, ''); caPass = ''; caNotice = ''; cu.value = ''; cp.value = ''; cm.value = '';
      log('🗑 Đã xoá tài khoản CA đã lưu'); show('✔ Đã xoá.');
    };
    window.__cdkskCaShow = show;
    show();
  }
  // Hỏi mật khẩu riêng (ô mật khẩu, không hiện chữ) – trả về chuỗi hoặc null khi bấm Bỏ qua / quá 90 giây
  function askMaster(why) {
    return new Promise((res) => {
      const wrap = document.createElement('div');
      wrap.style.cssText = 'position:fixed;inset:0;z-index:2147483646;background:rgba(0,0,0,.4);display:flex;align-items:center;justify-content:center';
      const box = document.createElement('div');
      box.style.cssText = 'background:#ffeb3b;color:#d50000;border:2px solid #d50000;padding:10px;font:13px Arial;width:340px';
      const t = document.createElement('div'); t.style.cssText = 'font-weight:bold;margin-bottom:6px'; t.textContent = '🔑 ' + why;
      const inp = document.createElement('input'); inp.type = 'password'; inp.autocomplete = 'off'; inp.placeholder = 'Mật khẩu riêng'; inp.style.cssText = inCss() + ';width:100%';
      const ok = document.createElement('button'); ok.textContent = 'Mở khoá'; ok.style.cssText = btnCss() + ';margin-top:6px';
      const no = document.createElement('button'); no.textContent = 'Bỏ qua (tự gõ mật khẩu CA)'; no.style.cssText = btnCss() + ';margin-top:6px';
      let tm = null;
      const end = (v) => { clearTimeout(tm); wrap.remove(); res(v); };
      ok.onclick = () => end(inp.value || null);
      no.onclick = () => end(null);
      inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') end(inp.value || null); if (e.key === 'Escape') end(null); });
      box.append(t, inp, ok, no); wrap.appendChild(box); document.body.appendChild(wrap);
      tm = setTimeout(() => end(null), 90000);
      setTimeout(() => inp.focus(), 50);
    });
  }
  // Trước khi chạy: mật khẩu CA đang khoá → hỏi mật khẩu riêng (3 lần). Bỏ qua thì vẫn chạy, bạn tự gõ mật khẩu CA.
  async function caUnlock() {
    const st = caStore();
    if (!st || st.mode !== 'enc' || !st.enc || caPass) return true;
    for (let k = 0; k < 3; k++) {
      const m = await askMaster(k ? 'Sai mật khẩu riêng, nhập lại để mở khoá mật khẩu CA' : 'Nhập mật khẩu riêng để tự điền mật khẩu CA khi ký');
      if (m == null) break;
      try { caPass = await caDecrypt(st.enc, m); log('🔓 Đã mở khoá mật khẩu CA cho tab này'); try { window.__cdkskCaShow(); } catch (_) {} return true; } catch (_) { /* sai */ }
    }
    log('🔒 Chưa mở khoá mật khẩu CA → khi ký bạn tự gõ mật khẩu CA');
    return false;
  }
  // Khung đăng nhập ausca.vnpt.vn hỏi tài khoản/mật khẩu: chỉ trả lời khi đang chạy và đúng nguồn ausca.vnpt.vn
  window.addEventListener('message', (e) => {
    if (e.origin !== 'https://ausca.vnpt.vn' || !e.data || !e.data.cdkskCaReq) return;
    if (!(running || (typeof B !== 'undefined' && B.on))) return;
    const ca = getCA();
    try { e.source.postMessage({ cdkskCaResp: 1, user: ca.user, pass: ca.pass }, 'https://ausca.vnpt.vn'); } catch (_) {}
  });

  // ---- 1.4.0: Cách vào chỉ định CLS + ghi log chẩn đoán ----
  menu.querySelectorAll('input[name="ad-way"]').forEach((r) => {
    r.checked = r.value === getWay();
    r.onchange = () => { if (!r.checked) return; GM_setValue(KEY_WAY, r.value); log('🚪 ' + WAY_NAME[r.value]); renderWay(); };
  });
  {
    const dg = menu.querySelector('#ad-diag');
    const sync = () => document.documentElement.setAttribute('data-' + SCRIPT_NS + '-diag', dg.checked ? '1' : '0');
    dg.checked = GM_getValue(KEY_DIAG, '0') === '1'; sync();
    dg.onchange = () => { GM_setValue(KEY_DIAG, dg.checked ? '1' : '0'); sync(); log('🔎 Ghi log cho cách 2, 3: ' + (dg.checked ? 'BẬT – chạy 1 người bằng cách 4 rồi Copy log gửi lại' : 'TẮT')); };
  }
  renderWay();
  // ---- 1.4.0: Kiểm tra trước + danh sách đã làm hôm nay ----
  {
    const pre = menu.querySelector('#ad-pre');
    pre.checked = precheckOn();
    pre.onchange = () => { GM_setValue(KEY_PRE, pre.checked ? '1' : '0'); log('✅ Kiểm tra dịch vụ đã có trước khi mở phiếu: ' + (pre.checked ? 'BẬT' : 'TẮT')); };
    menu.querySelector('#ad-done-clr').onclick = () => {
      if (!confirm('Xoá danh sách người đã làm hôm nay? Lần quét sau sẽ chạy lại cả những người này (HIS vẫn báo nếu trùng).')) return;
      jset(KEY_DONE, { date: todayStr(), ids: {} }); renderDone(); log('🗑 Đã xoá danh sách người đã làm hôm nay');
    };
    renderDone();
  }
  // ---- 1.4.0: Cách chỉ định (Theo mẫu tên/số / Tự chọn CLS theo bộ) ----
  {
    const mi = menu.querySelector('#ad-mau');
    mi.value = getMau();
    mi.onchange = () => { GM_setValue(KEY_MAU, mi.value.trim() || '4'); mi.value = getMau(); log('🧪 Mẫu: "' + getMau() + '"'); };
  }
  function renderCls() {
    const box = menu.querySelector('#ad-cls');
    const on = getMode() === 'cls';
    box.style.display = on ? 'block' : 'none';
    box.innerHTML = '';
    if (!on) return;
    const el = (tag, css, txt) => { const e = document.createElement(tag); if (css) e.style.cssText = css; if (txt != null) e.textContent = txt; return e; };
    const sets = getSets(), set = activeSet();
    const top = el('div', 'display:flex;gap:3px;align-items:center;margin:2px 0');
    const sel = el('select', inCss() + ';width:auto;flex:1');
    sets.list.forEach((s) => { const o = el('option', '', s.name); o.value = s.id; o.selected = s.id === set.id; sel.appendChild(o); });
    sel.onchange = () => { const s = getSets(); s.active = sel.value; jset(KEY_SETS, s); log('🧪 Bộ CLS: ' + activeSet().name); renderCls(); };
    const sb = (txt, tip, fn) => { const b = el('button', btnCss() + ';margin-right:0;padding:1px 5px', txt); b.title = tip; b.onclick = fn; return b; };
    top.append(el('span', 'font-weight:bold', 'Bộ:'), sel,
      sb('＋', 'Thêm bộ mới (chép dịch vụ từ bộ đang chọn) – vd một bộ cho mỗi đoàn / công ty', () => {
        const n = prompt('Tên bộ CLS mới (vd tên đoàn / công ty):', ''); if (!n || !n.trim()) return;
        const s = getSets(), id = 's' + Date.now().toString(36);
        s.list.push({ id, name: n.trim(), sel: Object.assign({}, activeSet().sel) }); s.active = id; jset(KEY_SETS, s); log('🧪 Thêm bộ CLS "' + n.trim() + '"'); renderCls();
      }),
      sb('✎', 'Đổi tên bộ đang chọn', () => {
        const n = prompt('Tên mới cho bộ "' + set.name + '":', set.name); if (!n || !n.trim()) return;
        const s = getSets(); s.list.find((x) => x.id === set.id).name = n.trim(); jset(KEY_SETS, s); renderCls();
      }),
      sb('🗑', 'Xoá bộ đang chọn', () => {
        const s = getSets(); if (s.list.length < 2) return alert('Cần giữ ít nhất 1 bộ.');
        if (!confirm('Xoá bộ "' + set.name + '"?')) return;
        s.list = s.list.filter((x) => x.id !== set.id); s.active = s.list[0].id; jset(KEY_SETS, s); renderCls();
      }));
    const list = el('div', 'max-height:260px;overflow-y:auto;border:1px solid #d50000;background:#fffde7;padding:2px 4px;margin:2px 0');
    const rows = [];
    const count = el('div', 'font-weight:bold;margin-top:2px');
    const save = () => {
      const s = getSets(), cur = s.list.find((x) => x.id === set.id) || s.list[0], selv = {};
      rows.forEach((r) => { if (r.dd.value) selv[r.c] = r.dd.value; });
      cur.sel = selv; jset(KEY_SETS, s);
      const v = Object.values(selv), a = v.filter((x) => x === 'all').length, f = v.filter((x) => x === 'f').length, m = v.filter((x) => x === 'm').length;
      count.textContent = 'Bộ "' + cur.name + '": ' + a + ' dịch vụ mọi người' + (f ? ', ' + f + ' chỉ nữ' : '') + (m ? ', ' + m + ' chỉ nam' : '') + (v.length ? '' : ' – chưa chọn thì không chạy');
    };
    let lastGroup = '';
    CLS_LIST.forEach(([c, name]) => {
      const g = /^CDHA/i.test(c) ? 'CĐHA và TDCN' : 'Xét nghiệm';
      if (g !== lastGroup) { list.appendChild(el('div', 'font-weight:bold;border-bottom:1px solid #d50000;margin-top:3px', g)); lastGroup = g; }
      const row = el('div', 'display:flex;align-items:flex-start;gap:4px;font-weight:normal;margin:1px 0');
      const dd = el('select', 'font-size:11px;padding:0;max-width:86px');
      [['', '—'], ['all', 'Mọi người'], ['f', 'Chỉ nữ'], ['m', 'Chỉ nam']].forEach(([v, t]) => { const o = el('option', '', t); o.value = v; dd.appendChild(o); });
      dd.value = (set.sel || {})[c] || '';
      dd.onchange = save;
      row.append(dd, el('span', 'flex:1', name)); list.appendChild(row);
      rows.push({ c, dd, g });
    });
    const bar = el('div', '');
    const mkb = (txt, fn) => { const b = el('button', btnCss() + ';margin-top:3px', txt); b.onclick = () => { fn(); save(); }; return b; };
    bar.append(mkb('Chọn hết XN', () => rows.forEach((r) => { if (r.g === 'Xét nghiệm' && !r.dd.value) r.dd.value = 'all'; })),
               mkb('Bỏ hết', () => rows.forEach((r) => { r.dd.value = ''; })));
    box.append(top, list, bar, count, el('div', 'font-size:11px', 'Chỉ nữ / Chỉ nam: script đọc giới tính ở lưới bệnh nhân; không đọc được thì bỏ qua người đó, ghi lý do để làm tay.'));
    save();
  }
  menu.querySelectorAll('input[name="ad-mode"]').forEach((r) => {
    r.checked = r.value === getMode();
    r.onchange = () => {
      if (!r.checked) return;
      GM_setValue(KEY_MODE, r.value);
      log('🧪 Cách chỉ định: ' + (r.value === 'cls' ? 'Tự chọn CLS – bộ "' + activeSet().name + '" (' + clsAllCount() + ' dịch vụ)' : 'Theo mẫu "' + getMau() + '"'));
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
  let usedWay = 'C4';   // 1.4.0: cách vào chỉ định thực dùng ở lượt vừa chạy (cho báo cáo)
  let curP = null;      // 1.4.0: người đang chạy { name, mabn, tnId, gt, … } (giới tính cho bộ CLS)
  async function openKsk() {
    const row = selRow();
    if (!row) throw new Error('chưa chọn bệnh nhân – bấm vào tên bệnh nhân trên lưới rồi chạy lại');
    usedWay = 'C4';
    if (getWay() === '1') {
      if (await openKskDirect(row)) { usedWay = 'C1'; return; }
      usedWay = 'C4 (thay C1)';
      log('  ↩ cách 1 chưa dùng được → mở phiếu KSK bằng cách 4 (Khác → Nhập KSK trên 18 tuổi)');
    }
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

  /* ===================== 1.4.0: DÒNG BỆNH NHÂN, POPUP TỰ MỞ (cách 1, 2), CHỌN MẪU, KIỂM TRA TRƯỚC ===================== */
  const selRow = () => qs('#grdDSBenhNhan tr.jqgrow[aria-selected="true"], #grdDSBenhNhan tr.jqgrow.ui-state-highlight');
  // Đọc hoa/thường như nhau: getCI(o, 'MABENHNHAN', 'MA_BN')
  const getCI = (o, ...ks) => {
    if (!o) return '';
    const keys = Object.keys(o);
    for (const k of ks) for (const kk of keys) if (kk.toUpperCase() === k) { const v = o[kk]; if (v != null && String(v).trim() !== '') return String(v).trim(); }
    return '';
  };
  // Toàn bộ dữ liệu của dòng: các ô (kể cả cột ẩn) + dữ liệu jqGrid của trang
  function rowData(tr) {
    const o = {};
    if (!tr) return o;
    [...tr.cells].forEach((c) => { const k = colOf(c); if (k && !(k in o)) o[k] = String(c.textContent || c.getAttribute('title') || '').replace(/\s+/g, ' ').trim(); });
    try {
      const g = tr.closest('table'), gw = g.ownerDocument.defaultView;
      const pw = gw.wrappedJSObject || (gw === window ? unsafeWindow : gw), $ = pw.jQuery || pw.$;
      if ($ && $.fn && $.fn.jqGrid) {
        for (const how of ['getLocalRow', 'getRowData']) {
          let r = null; try { r = $(g).jqGrid(how, tr.id); } catch (_) { r = null; }
          if (r && typeof r === 'object') for (const k of Object.keys(r)) {
            const v = r[k];
            if ((o[k] == null || o[k] === '') && v != null && typeof v !== 'object') o[k] = String(v).replace(/<[^>]*>/g, '').trim();
          }
        }
      }
    } catch (_) { /* bỏ qua */ }
    return o;
  }
  const rowName = (tr) => { const c = tr.querySelector('td[aria-describedby$="_TENBENHNHAN"]') || [...tr.cells].find((x) => /TENBENHNHAN|HOTEN/i.test(colOf(x))); return c ? String(c.textContent || '').replace(/\s+/g, ' ').trim() : ''; };
  const TIME_COLS = ['THOIGIANTIEPNHAN', 'NGAYTIEPNHAN', 'GIOTIEPNHAN', 'NGAYGIOTIEPNHAN', 'THOIGIANVAO', 'NGAYVAO', 'THOIGIANDANGKY', 'NGAYDANGKY'];
  const DOAN_COLS = ['TENDOAN', 'DOAN', 'TENHOPDONG', 'HOPDONG', 'TENCONGTY', 'CONGTY', 'TENDONVI', 'DONVI', 'COQUAN', 'NOILAMVIEC'];
  const hmOf = (v) => { const m = /(\d{1,2}):(\d{2})/.exec(String(v || '')); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
  function pickCol(rd, want, cands, test) {
    if (want) { const k = Object.keys(rd).find((x) => x.toUpperCase() === want.toUpperCase()); return k || ''; }
    for (const c of cands) { const k = Object.keys(rd).find((x) => x.toUpperCase() === c); if (k && String(rd[k]).trim() && (!test || test(rd[k]))) return k; }
    return '';
  }
  // Thông tin dùng cho bộ CLS / lọc / báo cáo
  function rowInfo(tr) {
    const rd = rowData(tr);
    const g = fold(getCI(rd, 'GIOITINH', 'TENGIOITINH', 'GIOI', 'GIOI_TINH', 'TEN_GIOITINH', 'PHAI'));
    const F = (typeof B !== 'undefined' && B.filter) || {};
    const tk = pickCol(rd, F.timeCol, TIME_COLS, (v) => hmOf(v) != null) || Object.keys(rd).find((k) => /TIEPNHAN/i.test(k) && hmOf(rd[k]) != null) || '';
    const dk = pickCol(rd, F.doanCol, DOAN_COLS);
    return { rd, gt: g === 'nu' ? 'f' : g === 'nam' ? 'm' : '', tnId: getCI(rd, 'TIEPNHANID'), tn: tk ? String(rd[tk]) : '', tnCol: tk, doan: dk ? String(rd[dk]) : '', doanCol: dk };
  }
  // Trang có đúng bệnh nhân không (theo mã BN hoặc họ tên)
  function docHasPatient(d, rd) {
    try {
      const txt = fold((d.body ? d.body.innerText : '') + ' ' + [...d.querySelectorAll('input, textarea')].map((e) => e.value).join(' '));
      const mabn = fold(getCI(rd, 'MABENHNHAN')), name = fold(getCI(rd, 'TENBENHNHAN', 'HOTEN'));
      return (!!mabn && mabn.length >= 4 && txt.includes(mabn)) || (!!name && wordRe(name).test(txt));
    } catch (_) { return false; }
  }
  // Khung popup do script tự mở (cách 1, 2) – có nút ✖ để đóng
  const isOwn = (f) => !!(f && f.getAttribute && f.getAttribute('data-cdksk-own'));
  function removeOwn(id) {
    document.querySelectorAll('.cdksk-own' + (id ? '[data-cdksk-own="' + id + '"]' : '')).forEach((w) => {
      w.querySelectorAll('iframe').forEach((f) => { try { f.src = 'about:blank'; } catch (_) {} });
      w.remove();
    });
  }
  function ownOverlay(id, src, title) {
    removeOwn(id);
    const wrap = document.createElement('div');
    wrap.className = 'jBox-wrapper cdksk-own';
    wrap.setAttribute('data-cdksk-own', id);
    wrap.style.cssText = 'position:fixed;left:2vw;top:3vh;width:96vw;height:92vh;z-index:1000;background:#fff;border:2px solid #1565c0;box-shadow:0 4px 16px rgba(0,0,0,.5);display:flex;flex-direction:column';
    const bar = document.createElement('div');
    bar.style.cssText = 'background:#1565c0;color:#fff;font:bold 13px Arial,sans-serif;padding:4px 8px;display:flex;justify-content:space-between;align-items:center';
    bar.appendChild(document.createTextNode(title));
    const x = document.createElement('span'); x.className = 'jBox-closeButton'; x.textContent = '✖'; x.title = 'Đóng (không lưu)';
    x.style.cssText = 'cursor:pointer;padding:0 6px'; x.onclick = () => removeOwn(id);
    bar.appendChild(x);
    const f = document.createElement('iframe'); f.id = id; f.setAttribute('data-cdksk-own', '1'); f.src = src;
    f.style.cssText = 'flex:1;border:0;width:100%';
    wrap.append(bar, f); document.body.appendChild(wrap);
    return f;
  }
  async function waitOwnDoc(f, sel, label) {
    try {
      return await waitUntil(() => { const x = f.contentDocument; return x && x.readyState === 'complete' && x.body && x.querySelector(sel) ? x : null; }, 20000, label);
    } catch (e) { if (stopFlag) throw e; return null; }
  }
  // Cách 1: mở thẳng địa chỉ phiếu KSK trên 18 tuổi (học từ cách 4) – không đúng bệnh nhân thì đóng, trả false
  async function openKskDirect(row) {
    if (!learnOk('ksk')) { log('  cách 1: chưa cấu hình – ' + (learnStore().ksk ? 'địa chỉ phiếu KSK còn tham số chưa đoán được (' + learnStore().ksk.bad.join(', ') + ')' : 'chưa học địa chỉ phiếu KSK (chạy 1 người bằng cách 4 trước)')); return false; }
    const rd = rowData(row), src = buildSrc('ksk', rd);
    if (!src) { log('  cách 1: lưới thiếu dữ liệu để dựng địa chỉ phiếu KSK'); return false; }
    log('  [B1] cách 1: mở thẳng phiếu KSK trên 18 tuổi');
    const f = ownOverlay(KSK_POPUP.id, src, 'Phiếu KSK trên 18 tuổi – mở thẳng (cách 1)');
    const d = await waitOwnDoc(f, '#btn_ChiDinhCls', 'phiếu KSK (cách 1)');
    if (!d || !docHasPatient(d, rd)) { log('  cách 1: phiếu mở ra ' + (d ? 'không thấy đúng bệnh nhân' : 'không tải được') + ' → đóng'); removeOwn(KSK_POPUP.id); return false; }
    return true;
  }
  // Cách 2: mở thẳng popup Tạo phiếu chỉ định dịch vụ (học từ cách 4), bỏ phiếu KSK
  async function openDvDirect() {
    const row = selRow();
    if (!row) throw new Error('chưa chọn bệnh nhân – bấm vào tên bệnh nhân trên lưới rồi chạy lại');
    if (!learnOk('dv')) { log('  cách 2: chưa cấu hình – ' + (learnStore().dv ? 'địa chỉ popup chỉ định còn tham số chưa đoán được (' + learnStore().dv.bad.join(', ') + ')' : 'chưa học địa chỉ popup chỉ định (chạy 1 người bằng cách 4 trước)')); return false; }
    const rd = rowData(row), src = buildSrc('dv', rd);
    if (!src) { log('  cách 2: lưới thiếu dữ liệu để dựng địa chỉ popup chỉ định'); return false; }
    log('  [B1] cách 2: mở thẳng popup Tạo phiếu chỉ định dịch vụ');
    const f = ownOverlay(DV_POPUP.id, src, 'Tạo phiếu chỉ định dịch vụ – mở thẳng (cách 2)');
    const d = await waitOwnDoc(f, '#btnKyCa', 'popup chỉ định (cách 2)');
    if (!d || !docHasPatient(d, rd)) { log('  cách 2: popup mở ra ' + (d ? 'không thấy mã BN / tên bệnh nhân' : 'không tải được') + ' → đóng'); removeOwn(DV_POPUP.id); return false; }
    lastDiscovered = f;
    usedWay = 'C2';
    return true;
  }
  // Dựng cấu hình theo cách vào đang chọn (cách chưa dùng được → cách 4)
  function wayCfg() {
    const w = getWay();
    if (w === '2') { if (learnOk('dv')) return dvCfg(); log('  cách 2: chưa cấu hình (chưa học đủ địa chỉ popup chỉ định) → chạy cách 4'); }
    if (w === '3') log('  cách 3: chưa cấu hình – cần log các chức năng HIS gọi khi lưu chỉ định (bật "🔎 Ghi log cho cách 2, 3", chạy 1 người bằng cách 4, Copy log gửi lại) → chạy cách 4');
    return kskCfg();
  }

  // B10: chọn mẫu theo TÊN hoặc SỐ trong cột của lưới Phiếu mẫu (bản cũ nháy đúp dòng có ID "4" → dễ nhầm mẫu)
  async function runPickMau(doc) {
    const want = getMau(), wf = fold(want), num = /^\d+$/.test(want) ? String(Number(want)) : '';
    const rowsOf = () => [...doc.querySelectorAll('tr.jqgrow')].filter(visible);
    try { await waitUntil(() => rowsOf().length || null, 15000, 'lưới Phiếu mẫu có dòng'); }
    catch (e) { if (stopFlag) throw e; throw new Error('Phiếu mẫu không có dòng nào – CHƯA chỉ định, chưa ký'); }
    await sleep(400);
    const skipCell = (td) => {
      const ad = td.getAttribute('aria-describedby') || '';
      return td.classList.contains('jqgrid-rownum') || /_(rn|cb|subgrid)$/i.test(ad) || /(^|_)(STT|RN)$/i.test(ad) || !!td.querySelector('input[type=checkbox]') || !visible(td);
    };
    const cellsOf = (tr) => [...tr.cells].filter((td) => !skipCell(td)).map((td) => (td.textContent || '').replace(/\s+/g, ' ').trim()).filter(Boolean);
    const numRe = num ? new RegExp('(^|[^a-z0-9])mau\\s*(so\\s*)?0*' + num + '([^0-9]|$)') : null;
    const match = (t) => { const f = fold(t); return num ? (/^0*\d+$/.test(f) && String(Number(f)) === num) || numRe.test(f) : f.includes(wf); };
    const rows = rowsOf();
    const hits = rows.map((tr) => ({ tr, td: [...tr.cells].find((td) => !skipCell(td) && match(td.textContent || '')) })).filter((x) => x.td);
    const listTxt = () => rows.slice(0, 15).map((tr) => cellsOf(tr).slice(0, 3).join(' | ')).join(' ; ');
    if (hits.length !== 1) {
      throw new Error((hits.length ? 'có ' + hits.length + ' mẫu khớp "' + want + '"' : 'không thấy mẫu "' + want + '"') +
        ' trong Phiếu mẫu (' + rows.length + ' mẫu: ' + listTxt() + ') – CHƯA chỉ định, chưa ký. Sửa ô tên/số mẫu trong cài đặt (chuột phải nút ▶)');
    }
    const { tr, td } = hits[0];
    clickEl(td);
    await sleep(150);
    const w = td.ownerDocument.defaultView;
    td.dispatchEvent(new w.MouseEvent('dblclick', { bubbles: true, cancelable: true, detail: 2, view: w }));
    log('  [B10] nhấp đúp mẫu "' + cellsOf(tr).slice(0, 3).join(' | ') + '" (khớp "' + want + '")');
  }

  // ---- Kiểm tra trước: đọc dịch vụ đã có trong lượt khám (VPI01T001.21, cùng cách HIS - Soi Ca Bệnh) ----
  function restInfo() {
    const d = document.documentElement;
    let uuid = d.getAttribute('data-' + SCRIPT_NS + '-uuid') || '';
    if (!uuid) { try { uuid = String(unsafeWindow.uuid || ''); } catch (_) {} }
    let url = d.getAttribute('data-' + SCRIPT_NS + '-rest') || '';
    if (!url || url.indexOf(location.origin + '/') !== 0) url = location.origin + '/vnpthis/RestService';
    return { uuid, url };
  }
  async function fetch21(tnId) {
    const { uuid, url } = restInfo();
    if (!uuid) throw new Error('chưa lấy được mã phiên HIS (bấm vào một bệnh nhân trên lưới rồi thử lại)');
    const all = [];
    let pages = 1;
    for (let page = 1; page <= pages && page <= 10; page++) {
      const postData = JSON.stringify({ func: 'ajaxExecuteQueryPaging', uuid, params: ['VPI01T001.21'], options: [{ name: '[0]', value: String(tnId) }, { name: '[1]', value: '0' }] });
      const body = new URLSearchParams({ postData, _search: 'false', nd: String(Date.now()), rows: '1000', page: String(page), sidx: '', sord: 'asc' }).toString();
      let j = null;
      try {
        const r = await fetch(url, { method: 'POST', credentials: 'include', body,
          headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8', 'X-Requested-With': 'XMLHttpRequest' } });
        if (r.ok) j = JSON.parse(await r.text());
      } catch (_) { j = null; }
      if (!j || !Array.isArray(j.rows)) {
        try { const r = await fetch(url + '?' + body, { credentials: 'include', headers: { 'X-Requested-With': 'XMLHttpRequest' } }); if (r.ok) j = JSON.parse(await r.text()); } catch (_) { j = null; }
      }
      if (!j || !Array.isArray(j.rows)) throw new Error('HIS không trả về danh sách dịch vụ');
      all.push(...j.rows);
      pages = Math.max(1, Number(j.total) || 1);
    }
    if (pages > 10) log('  ⚠ dịch vụ của lượt khám quá 10 trang – chỉ đọc 10 trang đầu');
    return all;
  }
  const coreName = (s) => fold(s).replace(/\([^()]*\)|\[[^\[\]]*\]/g, ' ').replace(/theo\s*(hop\s*dong|hd)/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
  // Dịch vụ CLS đã có trong lượt khám. codes = mã dự định chỉ định (Tự chọn CLS); null = Theo mẫu
  function svcFound(rows, codes) {
    const want = codes || CLS_LIST.map((x) => x[0]), hits = [];
    for (const r of rows) {
      if (['KB', 'THUOC'].includes(getCI(r, 'MAKHOANMUC').toUpperCase()) || ['3', '7'].includes(getCI(r, 'LOAINHOMMAUBENHPHAM'))) continue;
      const code = getCI(r, 'MADICHVU', 'MA_DICHVU', 'MADV', 'MA_DV', 'MADICHVU_BV').toUpperCase();
      const nm = getCI(r, 'TENDICHVU', 'TEN_DICHVU', 'TENDV'), cn = coreName(nm);
      const hit = want.find((c) => c.toUpperCase() === code || (!!cn && cn === coreName(CLS_NAME[c])));
      if (hit) hits.push(nm || CLS_NAME[hit]);
      else if (!codes && /theo\s*(hop\s*dong|hd)/.test(fold(nm))) hits.push(nm);
    }
    return [...new Set(hits)];
  }
  // Trước khi mở phiếu: điền thông tin người (mã BN, mã tiếp nhận, giới), kiểm tra bộ CLS theo giới,
  // danh sách đã làm hôm nay, dịch vụ đã có. Trả { stop } | { done } | { has } | {}
  async function preflight(p, tr) {
    const ri = rowInfo(tr);
    if (!p.mabn) p.mabn = rowMaBN(tr);
    p.tnId = ri.tnId || p.tnId || '';
    p.gt = ri.gt; p.doan = p.doan || ri.doan; p.tn = p.tn || ri.tn;
    p.set = planLabel();
    if (getMode() === 'cls') {
      const set = activeSet();
      if (!clsAllCount(set)) return { stop: 'bộ CLS "' + set.name + '" chưa chọn dịch vụ nào – chuột phải nút ▶ để chọn' };
      if (setNeedsGender(set) && !p.gt) return { stop: 'không đọc được giới tính trên lưới, bộ "' + set.name + '" có dịch vụ riêng nam/nữ → làm tay' };
      if (!clsCodes(p.gt, set).length) return { stop: 'bộ "' + set.name + '" không có dịch vụ nào cho ' + (GT_NAME[p.gt] || 'người này') };
      p.svc = clsCodes(p.gt, set).map((c) => CLS_NAME[c]).join('; ');
    } else p.svc = 'Mẫu "' + getMau() + '"';
    if ((typeof B === 'undefined' || B.skipDone !== false)) { const dn = doneGet(p); if (dn) return { done: dn }; }
    if (!precheckOn()) return {};
    if (!p.tnId) { log('  ⚠ lưới không có mã tiếp nhận (TIEPNHANID) → không kiểm tra trước được, để HIS báo nếu trùng'); return {}; }
    try {
      const rows = await fetch21(p.tnId);
      const hits = svcFound(rows, getMode() === 'cls' ? clsCodes(p.gt) : null);
      if (hits.length) return { has: hits };
      log('  ✔ kiểm tra trước: lượt khám chưa có chỉ định CLS khám sức khoẻ (' + rows.length + ' dòng dịch vụ/thuốc)');
    } catch (e) {
      if (stopFlag) throw e;
      log('  ⚠ không kiểm tra được dịch vụ đã có (' + e.message + ') → vẫn chạy, HIS sẽ báo nếu trùng');
    }
    return {};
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
    const gt = curP ? curP.gt || '' : '';
    if (setNeedsGender() && !gt) throw new Error('bộ CLS "' + activeSet().name + '" có dịch vụ riêng nam/nữ nhưng chưa đọc được giới tính của bệnh nhân – CHƯA chỉ định');
    const codes = clsCodes(gt);
    if (!codes.length) throw new Error('Tự chọn CLS: bộ "' + activeSet().name + '" chưa có dịch vụ nào' + (gt ? ' cho ' + GT_NAME[gt] : '') + ' – chuột phải nút ▶, chọn ở mục 🧪 Cách chỉ định');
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
    log('  ✔ B9 Tự chọn CLS (bộ "' + activeSet().name + '"' + (gt ? ', ' + GT_NAME[gt] : '') + '): đã bấm ' + ticked + (had ? ', đã có sẵn ' + had : '') + ' / ' + codes.length + ' dịch vụ');
  }

  // 1.2.0: đóng popup "Tạo phiếu chỉ định dịch vụ" bằng nút "Đóng" (#btnHuy) – không có thì bỏ qua
  async function closeDvPopup() {
    const f = findPopup({ id: DV_POPUP.id });
    if (!f) { log('  popup Tạo phiếu chỉ định dịch vụ đã đóng sẵn'); return; }
    if (isOwn(f)) { removeOwn(DV_POPUP.id); log('  ✔ đã đóng popup chỉ định (mở thẳng – cách 2)'); return; }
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
      case 'pickMau': await runPickMau(popup); break;   // 1.4.0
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
        GM_setValue(KEY_TABX, JSON.stringify({ ts: Date.now(), left: 3 }));   // 1.4.0: chỉ tab onehealth2 mở trong 60 giây tới mới được tự đóng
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
    } else if (cfg.openFn === 'dv') {   // 1.4.0 – cách 2
      if (findPopup(cfg) || findPopup(KSK_POPUP)) throw new Error('popup chỉ định / phiếu KSK đang mở sẵn → đóng rồi chạy lại (tránh chỉ định nhầm người)');
      if (!(await openDvDirect())) {
        log('  ↩ cách 2 chưa dùng được → chạy cách 4 (Khác → Nhập KSK trên 18 tuổi)');
        await runPopup(Object.assign({}, kskCfg(), { steps: cfg.steps }));
        if (usedWay === 'C4') usedWay = 'C4 (thay C2)';
        return;
      }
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
      if (cfg.openFn === 'ksk' && /^C4/.test(usedWay) && !isOwn(popup)) { try { learnSrc('ksk', popup.getAttribute('src'), rowData(selRow())); } catch (_) {} }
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
          if (ifr && s.label === 'B8' && cfg.openFn === 'ksk') { try { learnSrc('dv', ifr.getAttribute('src'), rowData(selRow())); } catch (_) {} }   // 1.4.0: học địa chỉ cho cách 2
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
    const beat = setInterval(() => GM_setValue('cdkskall_active_ts', Date.now()), 5000);   // 1.4.0: nhịp "đang chạy"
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
      clearInterval(beat);
      GM_setValue('cdkskall_active_ts', 0);
      GM_setValue(KEY_TABX, '');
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

    // 1.4.0: nhớ mã phiên (uuid) + địa chỉ RestService của HIS (để đọc dịch vụ đã có – VPI01T001.21).
    // Khi bật "Ghi log cho cách 2, 3": báo tên chức năng / thủ tục HIS gọi và số tham số – KHÔNG gửi giá trị.
    try {
      var XO = XMLHttpRequest.prototype.open, XS = XMLHttpRequest.prototype.send, KU = '__' + NS + 'u', KM = '__' + NS + 'm';
      XMLHttpRequest.prototype.open = function (m, u) { try { this[KU] = abs(u); this[KM] = String(m || ''); } catch (e) {} return XO.apply(this, arguments); };
      XMLHttpRequest.prototype.send = function (body) {
        try {
          var u = this[KU] || '', base = u.split('?')[0], de = topDoc.documentElement, j = null;
          if (/RestService/i.test(base)) {
            var s = typeof body === 'string' ? body : '';
            if (s) {
              try { j = JSON.parse(s); } catch (e1) {
                try { var pd = new URLSearchParams(s).get('postData'); if (pd) j = JSON.parse(pd); } catch (e2) {}
              }
            }
            if (!j) { try { var pq = new URL(u).searchParams.get('postData'); if (pq) j = JSON.parse(pq); } catch (e3) {} }
            if (j && j.uuid && base.indexOf(location.origin + '/') === 0) { de.setAttribute('data-' + NS + '-uuid', String(j.uuid)); de.setAttribute('data-' + NS + '-rest', base); }
          }
          if (de.getAttribute('data-' + NS + '-diag') === '1' && host(u) === location.hostname) {
            var pr = j && j.params, sp = pr && pr.length ? String(pr[0]) : '';
            if (!/^[A-Za-z][A-Za-z0-9_.]{2,40}$/.test(sp) || !/[0-9_.]/.test(sp)) sp = '';
            topDoc.dispatchEvent(new CustomEvent(NS + '-diag', { detail: JSON.stringify({
              m: this[KM], p: base.replace(/^https?:\/\/[^\/]+/, ''), f: j && /^[A-Za-z0-9_]{1,40}$/.test(String(j.func || '')) ? String(j.func) : '',
              sp: sp, n: pr ? pr.length : 0, o: j && j.options ? j.options.length : 0, fr: isTop ? 'trang chính' : String(location.pathname).split('/').pop().slice(0, 40) }) }));
          }
        } catch (e) {}
        return XS.apply(this, arguments);
      };
    } catch (e) {}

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

  // 1.4.0: log chẩn đoán cho cách 2, 3 (tên chức năng HIS gọi, không có dữ liệu bệnh nhân)
  document.addEventListener(SCRIPT_NS + '-diag', (e) => {
    let o; try { o = JSON.parse(e.detail); } catch (_) { return; }
    log('  🔎 HIS gọi [' + o.fr + '] ' + o.m + ' ' + o.p + (o.f ? ' func=' + o.f : '') + (o.sp ? ' ' + o.sp : '') + (o.n || o.o ? ' (' + o.n + ' tham số, ' + o.o + ' tuỳ chọn)' : ''));
  });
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
    const r = Object.assign({ list: [], checkName: true, saveClose: true, skipDone: true, autoReload: true, reloadEvery: 25, autoResume: false }, o, { on: false });
    r.filter = Object.assign({ from: '', to: '', doan: '', timeCol: '', doanCol: '' }, o.filter || {});   // 1.4.0: bộ lọc khi quét
    return r;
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
    if (isOwn(f)) { removeOwn(KSK_POPUP.id); log('  đóng phiếu KSK (mở thẳng – cách 1, không lưu)'); return; }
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
    try { if (isOwn(doc.defaultView.frameElement)) { log('  ✔ đúng bệnh nhân (đã kiểm tra khi mở thẳng)'); nameOk = true; return; } } catch (_) {}
    const re = new RegExp('(^|[^a-z0-9])' + escRe(fold(p.name)) + '([^a-z0-9]|$)');
    const t0 = Date.now();
    while (Date.now() - t0 < 5000) {
      if (stopFlag) throw new Error('Đã dừng');
      const vals = [...doc.querySelectorAll('input, textarea')].map((e) => fold(e.value));
      if (vals.some((v) => re.test(v)) || re.test(fold(doc.body ? doc.body.innerText : '')) ||
          (p.mabn && String(p.mabn).length >= 4 && vals.some((v) => v === fold(p.mabn)))) {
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
    const base = wayCfg();   // 1.4.0: theo cách vào chỉ định đang chọn
    const cfg = Object.assign({}, base, { steps: [verifyStep(p)].concat(base.steps) });
    activeIdx = 10; PANEL_LABEL = PROFILES[10].name;
    CONFIG.popups = [cfg];
    CONFIG.print.enabled = true; syncPrintAttr();   // chặn im lặng tab in từ CA
    clsMiss = ''; curP = p; usedWay = 'C4';
    try { await runAll(); } finally { CONFIG.popups = PROFILES[10].popups; CONFIG.print.enabled = false; syncPrintAttr(); curP = null; }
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

  // ===== Cả lưới 1.0.0: QUÉT toàn bộ lưới thẻ Tất cả → danh sách (1.4.0: có bộ lọc giờ tiếp nhận / đoàn) =====
  async function scanGrid() {
    if (findPopup(MAIN_POP)) throw new Error('phiếu KSK đang mở → đóng phiếu rồi quét lại');
    const wasOn = B.on; B.on = true;
    try { await backToWaitTab(); } finally { B.on = wasOn; }
    await showAllRows();
    const F = B.filter || {}, fFrom = hmOf(F.from), fTo = hmOf(F.to), fDoan = fold(F.doan || '');
    const useTime = fFrom != null || fTo != null, useDoan = !!fDoan;
    const rows = gridRows(), out = [], seen = new Set();
    let noTime = 0, noDoan = 0, outF = 0;
    rows.forEach((tr) => {
      const name = rowName(tr);
      const mabn = rowMaBN(tr), y = rowYear(tr);
      if (!name) return;
      const key = mabn || (fold(name) + '|' + y);
      if (seen.has(key)) return; seen.add(key);
      const ri = rowInfo(tr);
      if (useTime) {
        const t = hmOf(ri.tn);
        if (t == null) { noTime++; return; }
        if ((fFrom != null && t < fFrom) || (fTo != null && t > fTo)) { outF++; return; }
      }
      if (useDoan) {
        if (!ri.doanCol) { noDoan++; return; }
        if (!fold(ri.doan).includes(fDoan)) { outF++; return; }
      }
      out.push({ name, d: '', y, mabn, tnId: ri.tnId, gt: ri.gt, doan: ri.doan, tn: ri.tn, st: 'wait', msg: '' });
    });
    dumpGrid();
    if (useTime && noTime && !out.length && !outF) throw new Error('đã đặt lọc giờ tiếp nhận nhưng không thấy cột giờ tiếp nhận trên lưới – bấm "Xem cột lưới" rồi ghi tên cột vào ô "Cột giờ"');
    if (useDoan && noDoan && !out.length && !outF) throw new Error('đã đặt lọc theo đoàn nhưng không thấy cột tên đoàn / công ty trên lưới – bấm "Xem cột lưới" rồi ghi tên cột vào ô "Cột đoàn"');
    log('🔎 Quét thẻ Tất cả: ' + out.length + ' bệnh nhân' + (rows.length !== out.length ? ' (' + rows.length + ' dòng' +
        (outF ? ', ' + outF + ' ngoài bộ lọc' : '') + (noTime ? ', ' + noTime + ' không đọc được giờ tiếp nhận' : '') + (noDoan ? ', ' + noDoan + ' không có cột đoàn' : '') + ', bỏ dòng trùng/không có tên)' : ''));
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
    await caUnlock();   // 1.4.0: mật khẩu CA đang khoá → hỏi mật khẩu riêng một lần cho cả danh sách
    if (!B.on) { bRender(); return; }
    log('🚪 ' + WAY_NAME[getWay()] + ' • 🧪 ' + planLabel() + ' • kiểm tra trước: ' + (precheckOn() ? 'BẬT' : 'TẮT'));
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
        // 1.4.0: kiểm tra trước khi mở phiếu (giới tính cho bộ CLS, đã làm hôm nay, dịch vụ đã có trong lượt khám)
        const pf = await preflight(cur, rows[0]);
        if (!B.on || stopFlag) throw new Error('Đã dừng');
        if (pf.stop || pf.done || pf.has) {
          cur.at = nowHM();
          if (pf.stop) { cur.st = 'err'; cur.msg = pf.stop; }
          else if (pf.done) { cur.st = 'skip'; cur.msg = 'đã làm hôm nay lúc ' + pf.done.at + (pf.done.how ? ' (' + pf.done.how + ')' : '') + ' – bỏ qua'; }
          else {
            cur.st = 'skip'; cur.svc = pf.has.join('; ');
            cur.msg = 'lượt khám đã có chỉ định: ' + pf.has.slice(0, 3).join('; ') + (pf.has.length > 3 ? '… (' + pf.has.length + ' dịch vụ)' : '') + ' – bỏ qua';
            doneAdd(cur, 'đã có sẵn');
          }
          log('  ⏭ ' + cur.name + ': ' + cur.msg); bSave(); bRender(); cur = null; await sleep(300); continue;
        }
        await selectRow(rows[0], cur);
        if (!B.on || stopFlag) throw new Error('Đã dừng');
        skipReason = ''; nameOk = false; nameBad = false;
        const ok = await runOneOf(cur);
        if (!ok && clsMiss && !dupHit && B.on && !stopFlag) {   // 1.2.0: Tự chọn CLS thiếu dịch vụ → KHÔNG ký, đóng phiếu không lưu, sang người sau
          log('  ⏭ ' + cur.name + ': không tìm thấy dịch vụ ' + clsMiss + ' → chưa ký, đóng phiếu không lưu, sang người tiếp theo');
          try { await closeKhamNoSave(); } catch (e) { log('  ⚠ ' + e.message); }
          cur.st = 'err'; cur.msg = 'thiếu dịch vụ ' + clsMiss + ' – chưa chỉ định, chưa ký'; cur.at = nowHM(); cur.how = usedWay; clsMiss = ''; bSave(); bRender();
          cur = null; await sleep(800);
          if (findPopup(MAIN_POP)) throw new Error('phiếu KSK vẫn đang mở – đóng tay rồi bấm Chạy tiếp');
          continue;
        }
        if (!ok && !nameOk && !nameBad && !dupHit && !skipReason && B.on && !stopFlag) {   // HIS không cho mở phiếu KSK (vd mục bị khoá)
          log('  ⏭ ' + cur.name + ': không mở được phiếu KSK (' + (lastRunErr || '?') + ') → bỏ qua');
          try { await closeKhamNoSave(); } catch (_) {}
          { const ok2 = visibleConfirm(); if (ok2) clickEl(ok2); }
          cur.st = 'nf'; cur.msg = 'không mở được phiếu KSK – ' + (lastRunErr || '').slice(0, 60); cur.at = nowHM(); cur.how = usedWay; bSave(); bRender();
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
          cur.st = 'skip'; cur.msg = 'đã chỉ định – bỏ qua: ' + skipReason; cur.at = nowHM(); cur.how = usedWay; doneAdd(cur, 'HIS báo trùng'); skipReason = ''; dupHit = ''; bSave(); bRender();
          cur = null; await sleep(800);
          continue;
        }
        if (!ok) throw new Error(stopFlag ? 'Đã dừng' : (lastRunErr || 'có lỗi khi chạy các bước') + ' – xem log (chuột phải tên hàng → Copy log)');
        await waitKhamClosed();
        cur.st = 'ok'; cur.at = nowHM(); cur.how = usedWay; cur.msg = 'đã chỉ định lúc ' + new Date().toLocaleTimeString('vi-VN') + ' (' + usedWay + ')';
        doneAdd(cur, 'chỉ định ' + usedWay); bSave(); bRender();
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
      if (cur) { cur.st = 'err'; cur.msg = e.message; cur.at = nowHM(); }
      log('✖ Danh sách dừng: ' + e.message);
      bStatus('✖ Dừng ở ' + (cur ? cur.name : '') + ': ' + e.message);
    } finally {
      B.on = false;
      B.list.forEach((p) => { if (p.st === 'run') p.st = 'wait'; });
      if (usedFilter) { try { setGridFilter(usedFilter, ''); } catch (_) {} usedFilter = null; }
      bSave(); bRender();
    }
  }

  /* ===== 1.4.0: BÁO CÁO EXCEL (.xlsx tự dựng, không cần thư viện ngoài) ===== */
  /* XLSX-BEGIN */
  function xlsxBlob(sheets) {   // sheets: [{ name, rows: [[ô, …], …], widths: [độ rộng cột], freeze: true }] – dòng 1 in đậm
    const enc = new TextEncoder();
    const esc = (v) => String(v).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const colName = (i) => { let s = '', n = i + 1; while (n) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
    const sheetXml = (sh) => {
      const cols = (sh.widths || []).map((w, i) => '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>').join('');
      const rows = sh.rows.map((r, ri) => '<row r="' + (ri + 1) + '">' + r.map((v, ci) => {
        const ref = colName(ci) + (ri + 1), st = ri === 0 ? ' s="1"' : '';
        if (typeof v === 'number' && isFinite(v)) return '<c r="' + ref + '"' + st + '><v>' + v + '</v></c>';
        if (v == null || v === '') return '';
        return '<c r="' + ref + '" t="inlineStr"' + st + '><is><t xml:space="preserve">' + esc(v) + '</t></is></c>';
      }).join('') + '</row>').join('');
      return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
        (sh.freeze ? '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' : '') +
        (cols ? '<cols>' + cols + '</cols>' : '') + '<sheetData>' + rows + '</sheetData></worksheet>';
    };
    const NS = 'http://schemas.openxmlformats.org/', XH = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
    const files = [
      ['[Content_Types].xml', XH + '<Types xmlns="' + NS + 'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
        sheets.map((_, i) => '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('') + '</Types>'],
      ['_rels/.rels', XH + '<Relationships xmlns="' + NS + 'package/2006/relationships"><Relationship Id="rId1" Type="' + NS + 'officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
      ['xl/workbook.xml', XH + '<workbook xmlns="' + NS + 'spreadsheetml/2006/main" xmlns:r="' + NS + 'officeDocument/2006/relationships"><sheets>' +
        sheets.map((sh, i) => '<sheet name="' + esc(String(sh.name).replace(/[\\\/?*\[\]:]/g, ' ').slice(0, 31)) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>').join('') + '</sheets></workbook>'],
      ['xl/_rels/workbook.xml.rels', XH + '<Relationships xmlns="' + NS + 'package/2006/relationships">' +
        sheets.map((_, i) => '<Relationship Id="rId' + (i + 1) + '" Type="' + NS + 'officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>').join('') +
        '<Relationship Id="rId' + (sheets.length + 1) + '" Type="' + NS + 'officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
      ['xl/styles.xml', XH + '<styleSheet xmlns="' + NS + 'spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>' +
        '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
        '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs>' +
        '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'],
      ...sheets.map((sh, i) => ['xl/worksheets/sheet' + (i + 1) + '.xml', sheetXml(sh)]),
    ].map(([n, t]) => [enc.encode(n), enc.encode(t)]);
    // ZIP không nén (store) + CRC32
    const T = new Uint32Array(256);
    for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; T[n] = c >>> 0; }
    const crc32 = (u) => { let c = 0xFFFFFFFF; for (let i = 0; i < u.length; i++) c = T[(c ^ u[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
    const u16 = (v) => [v & 255, (v >>> 8) & 255], u32 = (v) => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255];
    const parts = [], central = [];
    let off = 0;
    for (const [nm, data] of files) {
      const crc = crc32(data), sz = data.length;
      const lh = new Uint8Array([...u32(0x04034b50), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(sz), ...u32(sz), ...u16(nm.length), ...u16(0)]);
      parts.push(lh, nm, data);
      central.push(new Uint8Array([...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(sz), ...u32(sz),
        ...u16(nm.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(off)]), nm);
      off += lh.length + nm.length + sz;
    }
    const cd = central.reduce((n, x) => n + x.length, 0);
    const end = new Uint8Array([...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(files.length), ...u16(files.length), ...u32(cd), ...u32(off), ...u16(0)]);
    return new Blob([...parts, ...central, end], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
  /* XLSX-END */
  function exportExcel() {
    if (!B.list.length) return bStatus('Danh sách đang trống – quét hoặc nạp danh sách trước');
    const head = ['STT', 'Họ tên', 'Mã BN', 'Ngày/Năm sinh', 'Giới', 'Đoàn / công ty', 'Giờ tiếp nhận', 'Bộ CLS / mẫu', 'Cách vào chỉ định', 'Trạng thái', 'Lý do / ghi chú', 'Dịch vụ', 'Thời gian'];
    const rows = B.list.map((p, i) => [i + 1, p.name || '', p.mabn || '', p.d || p.y || '', GT_NAME[p.gt || ''] || '', p.doan || '', p.tn || '', p.set || '', p.how || '',
      (ST[p.st] || ST.wait)[0], p.msg || '', p.svc || '', p.at || '']);
    const c = (st) => B.list.filter((p) => p.st === st).length;
    const sum = [['Mục', 'Số người'], ['Ngày xuất', todayStr() + ' ' + nowHM()], ['Tổng trong danh sách', B.list.length], ['Đã chỉ định mới', c('ok')],
      ['Bỏ qua – đã có chỉ định / đã làm hôm nay / HIS báo trùng', c('skip')], ['Không thấy / không mở được / trùng tên', c('nf') + c('dup')], ['Lỗi (xem cột Lý do)', c('err')], ['Còn chờ', c('wait')],
      ['Cách vào chỉ định đang chọn', WAY_NAME[getWay()]], ['Cách chỉ định đang chọn', planLabel()],
      ['Bộ lọc khi quét', [B.filter.from || B.filter.to ? 'giờ tiếp nhận ' + (B.filter.from || '…') + '–' + (B.filter.to || '…') : '', B.filter.doan ? 'đoàn chứa "' + B.filter.doan + '"' : ''].filter(Boolean).join(', ') || 'không lọc']];
    const blob = xlsxBlob([{ name: 'Bao cao', rows: [head].concat(rows), widths: [5, 26, 12, 12, 6, 22, 16, 22, 16, 16, 50, 50, 9], freeze: true }, { name: 'Tong hop', rows: sum, widths: [52, 40] }]);
    const d = new Date(), fn = 'BaoCao_ChiDinhKSK_' + todayStr() + '_' + p2d(d.getHours()) + p2d(d.getMinutes()) + '.xlsx';
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = fn; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 5000);
    bStatus('📊 Đã xuất ' + fn + ' (' + B.list.length + ' dòng)');
    log('📊 Xuất báo cáo Excel: ' + fn);
  }
  // Liệt kê tên cột của dòng đầu trên lưới (để ghi đúng tên cột giờ tiếp nhận / đoàn)
  function showGridCols() {
    const tr = gridRows()[0];
    if (!tr) return bStatus('✖ Lưới chưa có dòng nào đang hiện');
    const rd = rowData(tr), ri = rowInfo(tr);
    const keys = Object.keys(rd).filter((k) => String(rd[k]).trim());
    bStatus('Cột của dòng đầu: ' + keys.join(', ') + ' • đang dùng: giờ tiếp nhận = ' + (ri.tnCol || '(không thấy)') + ', đoàn = ' + (ri.doanCol || '(không thấy)') + ', giới tính = ' + (GT_NAME[ri.gt] || '(không đọc được)') + ', mã tiếp nhận = ' + (ri.tnId ? 'có' : 'không có'));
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
  let preBusy = false;   // 1.4.0: đang kiểm tra trước khi chạy 1 người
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
          mk('td', { style: 'padding:3px 6px' }, (p.mabn ? p.mabn + ' • ' : '') + (p.d || p.y) + (p.gt ? ' • ' + GT_NAME[p.gt] : '') + (p.doan ? ' • ' + p.doan : '') + (p.tn ? ' • TN ' + p.tn : '')),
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
    // 1.4.0: chọn bộ CLS trước khi quét (chỉ khi đang dùng Tự chọn CLS)
    function setPick() {
      if (getMode() !== 'cls') return mk('div', { style: 'margin-bottom:6px' }, '🧪 ' + planLabel() + ' (đổi ở cài đặt: chuột phải nút ▶)');
      const sets = getSets();
      const sel = mk('select', { style: 'padding:1px 4px', onchange: (e) => { const s = getSets(); s.active = e.target.value; jset(KEY_SETS, s); try { renderCls(); } catch (_) {} log('🧪 Bộ CLS: ' + activeSet().name); openBatch(); } },
        ...sets.list.map((x) => { const o = mk('option', { value: x.id }, x.name + ' (' + clsAllCount(x) + ' DV' + (setNeedsGender(x) ? ', có theo giới' : '') + ')'); if (x.id === sets.active) o.selected = true; return o; }));
      return mk('div', { style: 'margin-bottom:6px;font-weight:600' }, '🧪 Bộ CLS cho lần quét này: ', sel, ' (thêm / sửa bộ ở cài đặt: chuột phải nút ▶)');
    }
    // 1.4.0: bộ lọc khi quét – khoảng giờ tiếp nhận (HH:MM) và/hoặc tên đoàn / công ty
    function filterRow() {
      const F = B.filter;
      const inp = (key, ph, w) => mk('input', { type: 'text', value: F[key] || '', placeholder: ph, style: 'width:' + w + 'px;padding:1px 4px', onchange: (e) => { F[key] = e.target.value.trim(); bSave(); } });
      return mk('div', { style: 'margin:2px 0 4px' }, 'Lọc khi quét – giờ tiếp nhận từ ', inp('from', '07:00', 50), ' đến ', inp('to', '11:30', 50),
        ' • đoàn/công ty chứa ', inp('doan', 'vd Công ty ABC', 130),
        mk('div', { style: 'margin-top:2px;color:#555' }, 'Cột giờ ', inp('timeCol', 'tự tìm', 120), ' Cột đoàn ', inp('doanCol', 'tự tìm', 110), ' ',
          b('Xem cột lưới', () => showGridCols(), 'Liệt kê tên cột của dòng đầu trên lưới'), ' (để trống ô lọc = quét cả lưới)'));
    }
    bTable = mk('table', { style: 'width:100%;border-collapse:collapse;font-size:13px;margin-top:6px' });
    bStat = mk('div', { style: 'margin-top:6px;font-weight:600;color:#1565c0;min-height:18px' }, bLastStatus);
    bRunBtn = b('▶ Chạy tiếp', () => { batchLoop(); }, 'Chạy tiếp những người đang "chờ" (không quét lại)');
    const box = mk('div', { style: 'background:#fff;width:min(740px,95vw);max-height:90vh;overflow-y:auto;margin:auto;border-radius:6px;padding:14px;font-size:13px;color:#222' },
      mk('h4', { style: 'margin:0 0 6px' }, '📋 Chỉ Định KSK Tự Động – Quét danh sách từ HIS & Theo danh sách (v' + SCRIPT_VERSION + ')'),
      mk('div', { style: 'margin-bottom:6px;color:#555' }, 'Mỗi người: kiểm tra dịch vụ đã có' + (precheckOn() ? '' : ' (đang TẮT)') + ' → bấm tên → ' + WAY_NAME[getWay()] + ' → ' + planLabel() + ' → Ký CA → đóng phiếu. Đổi cách: chuột phải nút ▶.'),
      setPick(),
      mk('div', { style: 'padding:6px;background:#e8f5e9;border:1px solid #c8e6c9;border-radius:4px;margin-bottom:6px' },
        mk('div', { style: 'font-weight:700;color:#2e7d32;margin-bottom:3px' }, 'A. Quét tự động lưới thẻ Tất cả (#tabDSTatCa)'),
        filterRow(),
        mk('div', {},
          b('▶ Quét danh sách từ HIS & Chỉ định', async () => { if (await scanAndLoad()) batchLoop(); }, 'Quét toàn bộ lưới thẻ Tất cả rồi tự động chỉ định từng người'),
          b('🔎 Chỉ quét lưới', () => { scanAndLoad(); }, 'Quét lưới thẻ Tất cả đưa vào bảng bên dưới, chưa chạy'))),
      mk('div', { style: 'padding:6px;background:#e3f2fd;border:1px solid #bbdefb;border-radius:4px;margin-bottom:6px' },
        mk('div', { style: 'font-weight:700;color:#1565c0;margin-bottom:3px' }, 'B. Chỉ định theo danh sách (đối chiếu Họ tên + Ngày/tháng/năm sinh HOẶC chỉ Năm sinh)'),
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
        cb('skipDone', 'Bỏ qua người script đã làm hôm nay (nhớ trong ngày, xoá ở cài đặt chuột phải nút ▶)'),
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
        b('📊 Xuất Excel', () => exportExcel(), 'Báo cáo: đã chỉ định, bỏ qua vì đã có / trùng và lý do, lỗi – file .xlsx'),
        b('📋 Copy tất cả', () => {
          if (!B.list.length) return bStatus('Danh sách đang trống');
          const header = ['STT', 'Họ tên', 'Mã BN', 'Ngày/Năm sinh', 'Giới', 'Đoàn', 'Trạng thái', 'Ghi chú', 'Cách vào', 'Thời gian'].join('\t');
          const rows = B.list.map((p, i) => {
            const stLab = (ST[p.st] || ST.wait)[0];
            return [i + 1, p.name || '', p.mabn || '', p.d || p.y || '', GT_NAME[p.gt || ''] || '', p.doan || '', stLab, (p.msg || '').replace(/[\t\n]/g, ' '), p.how || '', p.at || ''].join('\t');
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
      setTimeout(() => { openBatch(); batchLoop(); }, 3500);   // 1.4.0: mật khẩu CA đang khoá → batchLoop tự hỏi mật khẩu riêng
    }
  }

  // ===== Cầu nối cho thanh KSK Auto (hàng Lựa chọn 2–6) =====
  window.__cdkskAll = {
    openBatch,
    names: PROFILES.map((p) => p.name),
    mau(i) {   // bản 1.4.0: 'M4 • C4' = Theo mẫu 4, cách 4 • 'CLS (x+giới) • C1' = bộ CLS x dịch vụ, có dịch vụ theo giới, cách 1
      if (i !== 10) return '';
      const m = getMau();
      return (getMode() === 'cls' ? 'CLS (' + clsAllCount() + (setNeedsGender() ? '+giới' : '') + ')' : 'M' + (m.length <= 4 ? m : '…')) + ' • C' + getWay();
    },
    run(i) {
      if (paused) {
        if (i === activeIdx) paused = false;
        else log('⚠ Đang tạm dừng ở "' + PROFILES[activeIdx].name + '" → bấm lại hàng đó hoặc ' + (pauseKey || CONFIG.resumeKey) + ' để chạy tiếp');
        return;
      }
      if (running || preBusy) { log('⚠ Đang chạy "' + PROFILES[activeIdx < 0 ? 10 : activeIdx].name + '" – chờ xong hoặc bấm ⏹'); return; }
      if (B.on) { log('⚠ Danh sách đang chạy – dừng danh sách trước'); return; }
      preBusy = true;
      (async () => {
        let p = null;
        try {
          if (i === 10) {
            // 1.4.0: kiểm tra trước khi mở phiếu – giới tính cho bộ CLS, đã làm hôm nay, dịch vụ đã có trong lượt khám
            const tr = selRow();
            if (!tr) { log('✖ chưa chọn bệnh nhân – bấm vào tên bệnh nhân trên lưới rồi chạy lại'); setState('err'); return; }
            p = { name: rowName(tr), mabn: rowMaBN(tr), y: rowYear(tr) };
            stopFlag = false;
            await caUnlock();
            log('▶ ' + p.name + ' – kiểm tra trước khi mở phiếu…');
            const pf = await preflight(p, tr);
            if (pf.stop) { log('✖ ' + p.name + ': ' + pf.stop); setState('err'); return; }
            if (pf.done && !confirm(p.name + ' đã được làm hôm nay lúc ' + pf.done.at + (pf.done.how ? ' (' + pf.done.how + ')' : '') + '.\nVẫn chạy lại?')) { log('⏭ ' + p.name + ': đã làm hôm nay lúc ' + pf.done.at + ' – không chạy lại'); return; }
            if (pf.has) {
              log('⏭ ' + p.name + ': lượt khám đã có chỉ định ' + pf.has.join('; '));
              doneAdd(p, 'đã có sẵn');
              if (!confirm(p.name + ': lượt khám đã có chỉ định\n- ' + pf.has.slice(0, 8).join('\n- ') + '\n\nVẫn mở phiếu chỉ định?')) { setState('ok'); return; }
            }
          }
          activeIdx = i;
          PANEL_LABEL = PROFILES[i].name;
          curP = p; usedWay = 'C4';
          CONFIG.popups = i === 10 ? [wayCfg()] : PROFILES[i].popups;   // 1.4.0: dựng lại theo cách vào + cách chỉ định đang chọn
          CONFIG.print.enabled = true;    // bản 1.1.0: bật móc chặn im lặng tab in từ CA
          syncPrintAttr();
          clsMiss = '';
          log('▶ Chạy: ' + PROFILES[i].name + ' – ' + WAY_NAME[getWay()] + ' – ' + planLabel() + (p && p.gt ? ' – ' + GT_NAME[p.gt] : ''));
          try { await ((PROFILES[i].smart || PROFILES[i].home) ? runSmart(PROFILES[i]) : runAll()); }
          finally {
            CONFIG.print.enabled = false; syncPrintAttr();
            CONFIG.popups = PROFILES[i].popups;
            // trùng chỉ định / thiếu dịch vụ → đóng phiếu không lưu (người đang chọn)
            if (i === 10 && (dupHit || clsMiss)) {
              log('  ' + (dupHit ? 'HIS báo trùng chỉ định' : 'thiếu dịch vụ ' + clsMiss) + ' → đóng phiếu KSK không lưu, chưa ký');
              if (dupHit && p) doneAdd(p, 'HIS báo trùng');
              const sf = stopFlag; stopFlag = false;
              try { await closeKhamNoSave(); } catch (e) { log('  ⚠ ' + e.message); }
              stopFlag = sf; dupHit = ''; clsMiss = '';
            } else if (i === 10 && lastRunOk) {
              if (p) doneAdd(p, 'chỉ định ' + usedWay);
              if (findPopup(MAIN_POP)) { try { await sleep(800); await closeKhamNoSave(); log('✔ Đã đóng phiếu KSK'); } catch (e) { log('  ⚠ ' + e.message); } }   // ký xong → đóng phiếu KSK (✖ Đóng)
            }
            curP = null;
          }
        } catch (e) { log('✖ ' + e.message); setState('err'); }
        finally { preBusy = false; }
      })();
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
  if (caNotice) log('🔑 ' + caNotice);
  log('Sẵn sàng (v' + SCRIPT_VERSION + '). ' + WAY_NAME[getWay()] + ' • ' + planLabel() + '. Chuột phải nút ▶ để cài đặt.');
})();
