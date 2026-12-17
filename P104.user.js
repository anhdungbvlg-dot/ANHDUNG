// ==UserScript==
// @name         Khoa Khám Bệnh - P104
// @namespace    https://bvbacgiang.vncare.vn/
// @version      2.0.17
// @description  Tách từ KSK Auto 0.5.9 
// @author       ANHDUNG
// @updateURL    https://raw.githubusercontent.com/anhdungbvlg-dot/ANHDUNG/main/P104.user.js
// @downloadURL  https://raw.githubusercontent.com/anhdungbvlg-dot/ANHDUNG/main/P104.user.js
// @match        https://bvbacgiang.vncare.vn/vnpthis/main/manager.jsp*
// @match        https://bvbacgiang.vncare.vn/vnpthis/login/login.jsp*
// @match        https://bvbacgiang.vncare.vn/vnpthis
// @match        https://bvbacgiang.vncare.vn/vnpthis/*
// @match        https://ausca.vnpt.vn/Account/Login*
// @run-at       document-idle
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        unsafeWindow
// @grant        GM_xmlhttpRequest
// @connect      onehealth2.vncare.vn
// ==/UserScript==
// LƯU Ý: không có @updateURL / @downloadURL để Tampermonkey không ghi đè bản bạn đang sửa.

// Thanh "Panel Khám" (trang Khám bệnh): mỗi hàng ▶ chạy | ⏹ dừng | ⚙ cài đặt
(function () {
  'use strict';
  /* ===== TÊN PANEL (bản 1.8.0) – sửa chữ trong dấu ' ' rồi lưu (Ctrl+S) để đổi tên hiện trên thanh ===== */
  const PANEL_NAME = 'Khoa Khám Bệnh - P104';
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
  const BAR_KEY='panelKham.bar.v1';
  const bar = (kids)=>{const st=readJSON(BAR_KEY,{})||{};const body=h('div',{style:'overflow-y:auto;max-height:'+Math.max(200,maxBoxH()-60)+'px'},kids);const tgl=h('span',{style:'cursor:pointer;padding:0 6px;font-weight:700;font-size:14px',title:'Thu gọn / mở rộng'});const head=h('div',{style:'display:flex;align-items:center;justify-content:space-between;gap:12px;cursor:move;user-select:none;font-weight:700;font-size:12px;color:#555;margin-bottom:4px',title:'Kéo để di chuyển'},h('span',{},'⠿ '+PANEL_NAME),tgl);const el=h('div',{id:'panelKhamBar',style:'position:fixed;z-index:2147482000;background:rgba(255,255,255,.96);border:1px solid #888;border-radius:6px;padding:6px 8px;font-size:13px;box-shadow:0 2px 8px rgba(0,0,0,.3);max-width:380px;color:#222'},head,body);const place=(x,y)=>{const mx=Math.max(0,window.innerWidth-60),my=Math.max(0,window.innerHeight-30);el.style.left=Math.min(Math.max(0,x),mx)+'px';el.style.top=Math.min(Math.max(0,y),my)+'px';el.style.right='auto';el.style.bottom='auto';};if(typeof st.x==='number'&&typeof st.y==='number')place(st.x,st.y);else{el.style.left='12px';el.style.bottom='60px';}const collapse=(c)=>{body.style.display=c?'none':'';tgl.textContent=c?'▸':'▾';};collapse(!!st.c);tgl.addEventListener('click',(e)=>{e.stopPropagation();const c=body.style.display!=='none';collapse(c);writeJSON(BAR_KEY,Object.assign(readJSON(BAR_KEY,{})||{},{c}));});head.addEventListener('mousedown',(e)=>{if(e.target===tgl||e.button!==0)return;const r=el.getBoundingClientRect();const dx=e.clientX-r.left,dy=e.clientY-r.top;const move=(ev)=>place(ev.clientX-dx,ev.clientY-dy);const up=()=>{document.removeEventListener('mousemove',move);document.removeEventListener('mouseup',up);const r2=el.getBoundingClientRect();writeJSON(BAR_KEY,Object.assign(readJSON(BAR_KEY,{})||{},{x:Math.round(r2.left),y:Math.round(r2.top)}));};document.addEventListener('mousemove',move);document.addEventListener('mouseup',up);e.preventDefault();});document.body.appendChild(el);return body;};
  /* =====================================================================
   *  LỰA CHỌN 2 → 7 (bản 0.5.7) – 6 KHUNG TRỐNG, CHỜ CODE MỚI
   *  Mỗi hàng trên thanh "KSK Auto" (trang Khám bệnh): ▶ chạy | ⏹ dừng riêng | ⚙ cài đặt riêng.
   *  Viết code cho từng lựa chọn trong SLOT_CODE[n] bên dưới (n = 2…7).
   *  Trong code: gọi ctx.check() thường xuyên để nút ⏹ dừng được giữa chừng;
   *  ctx.cfg = cài đặt riêng của lựa chọn đó; ctx.log('...') ghi ra Console.
   *  Muốn thêm/bớt hàng: sửa SLOT_IDS.
   * ===================================================================== */
  const SLOT_IDS=[2,3,4,5,6,7,8,9,10,11,12];
  const SLOT_CODE={
    // ===== CHỖ VIẾT CODE MỚI – mỗi lựa chọn một hàm =====
    // n: async (ctx) => { ctx.check(); await sleep(500); ... },
    // { ahd: n, name } = chạy PROFILES[n] của bộ máy ANHDUNG – CÁC BƯỚC NẰM Ở KHỐI "LỰA CHỌN n" CUỐI FILE
    2: { ahd: 2, name: 'ĐTĐ K HbA1C' },
    3: { ahd: 3, name: 'ĐTĐ và THA - Time' },
    4: { ahd: 4, name: 'ĐTĐ và THA Auto' },
    5: { ahd: 5, name: 'ĐTĐ có HbA1C' },
    6: { ahd: 6, name: 'Đơn thuốc huyết áp' },
    7: { ahd: 7, name: 'Kết Thúc Khám' },
    8: { ahd: 8, name: 'Cấp thuốc sau CLS' },
    9: { ahd: 9, name: 'Ký tờ điều trị' },
    10: { ahd: 10, name: 'CĐ Khám Sức Khỏe' },
    11: { ahd: 11, name: 'Tăng Huyết Áp tổng thể' },
    12: { ahd: 12, name: 'Suy Tim' },   // 2.0.8: dòng 11 trên panel
  };
  // Trạng thái bộ máy ANHDUNG → hiện trên nút ▶ của hàng tương ứng
  // 2.0.0: thêm đếm ngược khoá chéo (🔒 còn N giây) cho dòng 1, 2, 3, 4, 10
  const AHD_BTN={};
  let AHD_LAST={idx:-1,st:'idle',key:'F9',running:false};
  const ahdRender=()=>{
    const {idx,st,key,running}=AHD_LAST;
    const map={idle:['',''],run:[' ⏳','#ffd54f'],ok:[' ✔','#c5e1a5'],err:[' ✖','#ffccbc'],pause:[' ⏸ '+key,'#c8e6c9']};
    const [suf,bg]=map[st]||map.idle;
    Object.entries(AHD_BTN).forEach(([i,o])=>{
      const n=Number(i);
      const on=n===idx&&st!=='idle';
      let left=0;try{left=window.__ahd&&window.__ahd.lockLeft?window.__ahd.lockLeft(n):0;}catch(_){left=0;}
      const txt='▶ '+o.name+(on?suf:'')+(left>0?' 🔒 '+Math.ceil(left/1000)+'s':'');
      if(o.btn.textContent!==txt)o.btn.textContent=txt;
      o.btn.style.background=on?bg:'';
      o.btn.style.opacity=(running&&n!==idx)||left>0?'0.5':'1';
      o.btn.style.cursor=left>0?'not-allowed':'';
    });
  };
  window.__ahdOnState=(idx,st,key,running)=>{AHD_LAST={idx,st,key,running};ahdRender();};
  setInterval(ahdRender,500);
  const slotKey=(n)=>'kskAuto.slot'+n+'.v1';
  const slotCfg=(n)=>Object.assign({name:'Lựa chọn '+n},readJSON(slotKey(n),{})||{});
  const SLOTS={};
  // 2.0.3: số thứ tự đầu dòng (1, 2, 3… theo vị trí trên panel) – chỉ để nhìn
  const numTag=(pos)=>h('span',{style:'display:inline-block;min-width:22px;font-weight:700;color:#555;text-align:right;margin-right:4px'},String(pos+1));
  function makeSlot(n,pos){
    const def=SLOT_CODE[n];
    if(def&&def.ahd!=null){   // hàng chạy bộ máy ANHDUNG: ▶ chạy / chạy tiếp khi tạm dừng | ⏹ dừng | ⚙ bảng cài đặt chung
      const need=()=>{if(!window.__ahd){say('Bộ máy ANHDUNG chưa sẵn sàng, thử lại sau vài giây');return false;}return true;};
      const b=btn('▶ '+def.name,()=>{if(need())window.__ahd.run(def.ahd);},def.name+' – bấm lại khi đang tạm dừng = chạy tiếp (hoặc F9 / bấm nhanh Ctrl) • Chuột phải: cài đặt (tự xác nhận ký CA, cân nặng/HA, Dừng, Copy log)');
      AHD_BTN[def.ahd]={btn:b,name:def.name};
      // bản 1.6.0: bỏ nút ⚙ – chuột phải lên tên dòng = mở cài đặt
      b.addEventListener('contextmenu',(e)=>{e.preventDefault();e.stopPropagation();if(need())window.__ahd.openMenu(e.currentTarget,def.ahd);});
      // bản 1.7.0: ghi Mẫu chỉ định CLS (M1–M4, đọc từ bước B10) cạnh nút ⏹
      const mau=h('span',{style:'font-weight:700;color:#c62828;margin-left:2px',title:'Mẫu chỉ định cận lâm sàng (bước B10)'});
      const fillMau=(k)=>{const m=window.__ahd&&window.__ahd.mau?window.__ahd.mau(def.ahd):null;if(window.__ahd){mau.textContent=m||'';return;}if(k<100)setTimeout(()=>fillMau(k+1),300);};
      fillMau(0);
      return h('div',{style:'border-top:1px solid #ddd;padding-top:2px'},numTag(pos),b,btn('⏹',()=>{if(need())window.__ahd.stop();},'Dừng '+def.name+' – dừng ngay, khoá chéo vẫn giữ; bấm lại dòng = chạy lại từ đầu'),mau);   // 2.0.3: ⏹ giao diện cũ, vẫn huỷ ngay (2.0.2)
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
    return h('div',{style:'border-top:1px solid #ddd;padding-top:2px'},numTag(pos),st.btn,btn('⏹',stop,'Dừng lựa chọn '+n));
  }
  const slotRows=()=>SLOT_IDS.map(makeSlot);

  /* ===== MẬT KHẨU THEO THÁNG (bản 2.0.3, thay chu kỳ 30 ngày) =====
   * Mỗi tháng nhập 1 lần: lần đầu mở panel trong tháng mới (thường là ngày 1) → khoá, hỏi mật khẩu;
   * nhập đúng → dùng tới hết ngày cuối tháng đó. Sang tháng sau hỏi lại.
   * Ngày tháng theo GIỜ MÁY TÍNH (không gửi yêu cầu nào tới HIS). Không phụ thuộc phiên bản: cài bản mới không mở khoá lại.
   * Lần đầu cài (chưa từng có dữ liệu khoá tháng): dùng ngay tới hết tháng hiện tại.
   * Tháng đã mở khoá lưu 2 nơi: kho Tampermonkey + bộ nhớ trang HIS.
   * Mật khẩu chỉ lưu dạng mã hoá SHA-256 (PASS_SHA256), không có chữ gốc trong code. */
  const PASS_SHA256='de863771537d9bbccadb3e24357c0947a8e1a36c708acefc72af7911136d5370';
  const VER=(typeof GM_info!=='undefined'&&GM_info.script&&GM_info.script.version)||'?';
  const LOCK_GM='lock.month.v1', LOCK_LS='kkb_p104_lockm_v1';
  const monthKey=(d)=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');
  const monthTxt=(d)=>String(d.getMonth()+1).padStart(2,'0')+'/'+d.getFullYear();
  const lsGet=()=>{try{const v=JSON.parse(localStorage.getItem(LOCK_LS)||'null');return Array.isArray(v)?v:null;}catch(e){return null;}};
  const gmGet=()=>{const v=readJSON(LOCK_GM,null);return Array.isArray(v)?v:null;};
  const readMonths=()=>{const a=gmGet(),b=lsGet();if(!a&&!b)return null;return [...new Set([...(a||[]),...(b||[])])].sort().slice(-24);};
  const saveMonths=(list)=>{const v=[...new Set(list)].sort().slice(-24);writeJSON(LOCK_GM,v);try{localStorage.setItem(LOCK_LS,JSON.stringify(v));}catch(e){}};
  const serverNow=async()=>Date.now();   // giờ máy tính, KHÔNG gọi tới HIS
  async function sha256(txt){const buf=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(txt));return [...new Uint8Array(buf)].map((x)=>x.toString(16).padStart(2,'0')).join('');}
  function lockBox(onOk){
    const d=new Date();
    const msg=h('div',{style:'color:#c62828;font-weight:700;margin-bottom:4px'},'🔒 Tháng mới '+monthTxt(d)+' – nhập mật khẩu để dùng tiếp');
    const inp=h('input',{type:'password',placeholder:'Mật khẩu',style:'width:170px;padding:3px 6px;margin-right:4px'});
    const err=h('div',{style:'color:#c62828;font-size:12px;min-height:16px'},'');
    const go=async()=>{const now=await serverNow();if(await sha256(inp.value.trim())===PASS_SHA256){saveMonths((readMonths()||[]).concat(monthKey(new Date(now))));say('Mở khoá: dùng tới hết tháng '+monthTxt(new Date(now)));onOk(now);}else{err.textContent='Sai mật khẩu';inp.value='';inp.focus();}};
    inp.addEventListener('keydown',(e)=>{e.stopPropagation();if(e.key==='Enter')go();});
    return h('div',{},msg,inp,btn('Mở khoá',go),err);
  }
  function showPanel(now){
    window.__ahdLocked=false;
    const old=document.getElementById('panelKhamBar'); if(old) old.remove();
    bar(slotRows());
    if(new Date(now).getDate()>=28){const head=document.getElementById('panelKhamBar').firstElementChild;head.firstElementChild.after(h('span',{style:'color:#c62828;font-size:11px;font-weight:700',title:'Sang tháng mới, lần đầu mở panel phải nhập mật khẩu'},'🔑 tháng sau nhập lại mật khẩu'));}
    pipSetup();
  }
  async function startPanel(){
    const now=await serverNow();
    const mk=monthKey(new Date(now));
    let list=readMonths();
    if(!list){saveMonths([mk]);say('Cài lần đầu (bản '+VER+') – dùng tới hết tháng '+monthTxt(new Date(now)));showPanel(now);return;}
    saveMonths(list);   // đồng bộ lại 2 nơi lưu
    if(list.includes(mk)){showPanel(now);return;}
    window.__ahdLocked=true;
    say('Tháng mới '+monthTxt(new Date(now))+' – cần nhập mật khẩu');
    bar([lockBox(showPanel)]);
  }
  /* ===== 📌 NỔI TRÊN MỌI ỨNG DỤNG (bản 1.2.0) =====
   * Dùng cửa sổ Picture-in-Picture của Chrome/Edge (≥ 116): luôn nằm trên các ứng dụng khác.
   * Bấm 📌 = đưa thanh vào cửa sổ nổi; đóng cửa sổ nổi (hoặc bấm 📌 lần nữa) = thanh trở về trang HIS.
   * Cửa sổ nổi tự đóng khi tải lại / rời trang HIS. */
  function pipSetup() {
    const barEl = document.getElementById('panelKhamBar');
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
        // F9 / bấm nhanh Ctrl trong cửa sổ nổi = tạm dừng / chạy tiếp (1.9.8)
        const A = () => W.__ahd || window.__ahd;
        pipWin.document.addEventListener('keydown', (ev) => { const a = A(); if (a && a.onKeyDown) a.onKeyDown(ev); else if ((ev.key === 'F9' || ev.code === 'F9') && a) { ev.preventDefault(); a.resume(); } }, true);
        pipWin.document.addEventListener('keyup', (ev) => { const a = A(); if (a && a.onKeyUp) a.onKeyUp(ev); }, true);
        pipWin.document.addEventListener('mousedown', () => { const a = A(); if (a && a.onMouseKey) a.onMouseKey(); }, true);
        pipWin.addEventListener('pagehide', back);
      } catch (err) { say('Không mở được cửa sổ nổi: ' + err.message); pipWin = null; }
    });
  }
  startPanel();
})();

// ===== Bộ máy ANHDUNG – chạy 5 lựa chọn ĐTĐ/THA/Đơn thuốc (hàng 2–6 trên thanh Panel Khám) =====
// Lấy từ Panel tổng Khám 1.1.0 (các bước giống hệt script lẻ). Không hiện nút riêng; điều khiển qua window.__ahd.
(function () {
  'use strict';

  /* =====================================================================
   *  TÊN SCRIPT – khi tạo script mới từ mẫu, ĐỔI 3 dòng này (và @name ở trên)
   *  SCRIPT_NS dùng đặt tên sự kiện/thuộc tính trong trang → mỗi script một tên riêng
   *  để 2 script chạy cùng trang không giành nhau phần tự in.
   * ===================================================================== */
  const SCRIPT_ID = 'KSKAHD';        // tên hiện trên panel, log Console, và lệnh debug: ANHDUNG.run()
  const SCRIPT_VERSION = '2.0.17';    // nhớ đổi cùng @version
  // 2.0.14: Đơn thuốc huyết áp (dòng 5), Cấp thuốc sau CLS (dòng 7) – B8.1 điền Lời dặn #txtLOIDANBS sau B8,
  //         nội dung riêng từng dòng ở cài đặt (chuột phải lên tên dòng → 📝 Lời dặn); trống = bỏ qua.
  // 2.0.13: câu khám "Các bộ phận" đổi thành "phổi rì rào phế nang rõ, không rales" (bỏ "phổi rales ẩm 2 bên") ở mọi dòng;
  //         Ký tờ điều trị (dòng 8) thêm B5 – bấm X đóng khung CA còn trên trang (bước "closeCa").
  // 2.0.0: KHOÁ CHÉO 75 GIÂY (1 phút 15 giây) giữa các lựa chọn 2, 3, 4, 5, 11 (dòng 1, 2, 3, 4, 10 trên thanh):
  //        bấm ▶ 1 dòng trong nhóm → 4 dòng còn lại bị khoá 75 giây tính từ lần ĐẦU bấm dòng đó.
  //        Bấm lại chính dòng đó (chạy tiếp sau tạm dừng, hoặc ⏹ rồi bấm lại) vẫn được và KHÔNG tính lại giờ.
  //        Hết 75 giây: lần bấm kế tiếp (dòng nào trong nhóm) là lần đầu mới. Lưu GM 'kska.crosslock.v1' → tải lại trang vẫn giữ.
  // 1.9.9 (quy tắc lấy từ Phòng Khám 105 1.0.4 / 1.0.5):
  //        • B11 giờ CLS: giờ HIS đang hiện trong bảng chọn + 1 phút 15 giây (không dùng giờ máy tính); Xong không ăn → ghi thẳng vào #txtTGCHIDINH.
  //        • Chặn tab onehealth2.vncare.vn/api/dreport-his/… bật ra khi ký CA (lựa chọn 2, 3, 4, 5, 11): bật trước B13, tắt trước B15.
  //          Lựa chọn 2, 5, 11: B13 → chờ 3 giây → tắt → B15. Lựa chọn 3, 4: tắt ở vòng 2 sau Lưu & Đóng. Tab blob: (phiếu chỉ định) không chặn.
  // 1.9.8: bấm nhanh Ctrl = tạm dừng / chạy tiếp (giữ Ctrl, Ctrl+V… không tính); bước tạm dừng: Ctrl = chạy tiếp như F9
  //        B11 giờ chỉ định CLS (lựa chọn 2, 3, 4, 5, 11): mở #spTGCHIDINH, gõ ở TIME_INPUT_THUOC = giờ hiện tại + 1 phút 15 giây,
  //        bấm Xong, kiểm tra #txtTGCHIDINH (chưa có giờ mới → tạm dừng chỉnh tay)
  const SCRIPT_NS = 'kska';             // chỉ chữ thường và số, ví dụ 'ad', 'ksk2', 'tm'

  const ATTR = { print: 'data-' + SCRIPT_NS + '-print', hosts: 'data-' + SCRIPT_NS + '-hosts',
                 hooked: 'data-' + SCRIPT_NS + '-hooked', ok: 'data-' + SCRIPT_NS + '-ok',
                 blob: 'data-' + SCRIPT_NS + '-blobblock' };   // 1.9.9: '1' = đang chặn tab onehealth2 khi ký CA
  const EVT = { print: SCRIPT_NS + '-print', fallback: SCRIPT_NS + '-fallback' };

  /* =====================================================================
   *  CẤU HÌNH – SỬA PHẦN NÀY CHO ĐÚNG TRANG CỦA BẠN
   * ===================================================================== */
  // Popup Phiếu Khám Bệnh (dùng ở B15)
  const PHIEU_KB = { id: 'dlgPhieuKBifmView', srcMatch: 'NGT02K005_phieukhambenh', timeout: 30000 };
  // 2.0.10: nút mở bảng chọn "thời gian kết thúc" trên Phiếu Khám Bệnh (như P105)
  const KT_OPEN = '#txtTHOIGIANRAVIEN ~ span, #khambenh > div:nth-child(45) > div:nth-child(1) > div.col-md-4.low-padding > div > span';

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
    print: { enabled: false, hosts: ['onehealth2.vncare.vn'] },   // TẮT: bản này bạn tự in (B14 tạm dừng)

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
  // 1.9.9: bật / tắt chặn tab onehealth2.vncare.vn/api/dreport-his/… bật ra khi ký CA. Tab blob: (phiếu chỉ định B16) KHÔNG bị chặn.
  const CHAN_TAB_BAT = {"type":"blockTabs","label":"Chặn tab","on":true};
  const CHAN_TAB_TAT = {"type":"blockTabs","label":"Chặn tab","on":false};
  // 1.9.8 – B11 giờ chỉ định CLS (giống Phòng Khám 105 bản 1.0.2):
  //   #spTGCHIDINH chỉ để mở bảng chọn giờ → gõ giờ ở ô TIME_INPUT_THUOC = giờ hiện tại + 1 phút 15 giây (ô không có giây: + 2 phút)
  //   → bấm Xong → kiểm tra #txtTGCHIDINH đã có giờ mới, chưa có thì tạm dừng để bạn chỉnh tay (F9 / Ctrl chạy tiếp)
  const TIME_INPUT_THUOC = '#ui-datepicker-div > div:nth-of-type(2) > dl > dd:nth-of-type(1) > input';
  // 1.9.9: base "his" = giờ đang hiện trong bảng chọn (giờ HIS), không dùng giờ máy tính; "learn" = ghi nhớ độ lệch HIS – máy tính
  // 2.0.2: B9 chỉ định CLS theo danh sách tick ở cài đặt (thay Phiếu mẫu B9–B10)
  const CLS_B9 = {"type":"cls","label":"B9"};
  const GIO_CLS = {"type":"timeShift","label":"B11","open":"#spTGCHIDINH","timeInput":TIME_INPUT_THUOC,"base":"his","learn":true,"addMinutes":1,"addSeconds":15,"noSecMinutes":2,
                   "doneSelector":"#ui-datepicker-div .ui-datepicker-close","verify":"#txtTGCHIDINH","fallbackPause":"chỉnh giờ chỉ định CLS"};

  // ######################################################################
  // ##  LỰA CHỌN 2 – ĐTĐ K HbA1C
  // ######################################################################
  PROFILES[2] = { name: "ĐTĐ K HbA1C", print: false, popups: [
    // ----- Vòng 1 -----
    Object.assign({}, KHAM, {
      steps: [
        {"type":"input","selector":"#txtCHANDOANBANDAU","value":"Đái tháo đường và Tăng huyết áp","overwrite":true},
        {"type":"input","selector":"#txtKHAMBENH_MACH","value":"80","mark":true},
        {"type":"input","selector":"#txtKHAMBENH_NHIETDO","value":"37","mark":true},
        {"type":"input","selector":"#txtKHAMBENH_HUYETAP_HIGH","value":"110","mark":true,"panel":"hah"},
        {"type":"input","selector":"#txtKHAMBENH_HUYETAP_LOW","value":"70","mark":true,"panel":"hal"},
        {"type":"input","selector":"#txtKHAMBENH_NHIPTHO","value":"20","mark":true},
        {"type":"input","selector":"#txtKHAMBENH_SPO2","value":"98","mark":true},
        {"type":"input","selector":"#txtKHAMBENH_CANNANG","value":"50","mark":true,"panel":"cannang"},
        {"type":"input","selector":"#txtKHAMBENH_CHIEUCAO","value":"160","mark":true},
        {"type":"input","selector":"#txtKHAMBENH_TOANTHAN","value":"bệnh nhân tỉnh, da niêm mạc hồng, không phù không xuất huyết, hạch ngoại vi không to, tuyến giáp không sờ thấy","mark":true,"overwrite":true},
        {"type":"input","selector":"#txtKHAMBENH_BOPHAN","value":"tim nhịp đều rõ, phổi rì rào phế nang rõ, không rales, không khó thở","mark":true,"overwrite":true},
        {"type":"combo","selector":"#txtMACHANDOANRAVIEN","value":"E11.9","nameSelector":"#txtCHANDOANRAVIEN","hidSelector":"#hidICD_RAVIEN","overwrite":true,"mark":true},
        {"type":"comboMulti","label":"B3","bp":true,"selector":"#txtMACHANDOANRAVIEN_KEMTHEO","listSelector":"#txtCHANDOANRAVIEN_KEMTHEO, #txtCHANDOANRAVIEN_KHAC","values":[]},   // 1.9.6: bệnh phụ – thêm mã ở cài đặt (chuột phải); trống = bỏ qua
      ],
      afterSteps: [
        {"type":"click","selector":"#liHoiBenh > a","expectActive":"#liHoiBenh"},
        {"type":"input","selector":"#txtLYDOVAOVIEN","value":"Khám bệnh ngoại trú","mark":true},
        {"type":"input","selector":"#txtQUATRINHBENHLY","value":"Bệnh nhân đang điều trị ngoại trú bệnh đái tháo đường và Tăng huyết áp, nay tiếp tục khám và điều trị","mark":true,"overwrite":true},
        {"type":"click","label":"B8","selector":"#btnCDDV","discover":true,"discoverWait":8000,"discoverDump":true},
        CLS_B9,   // 2.0.2: thay Phiếu mẫu (B9–B10) – chọn dịch vụ theo danh sách trong cài đặt (chuột phải lên tên dòng)
        {"type":"wait","ms":1000},
        GIO_CLS,   // 1.9.8: B11 giờ chỉ định CLS – ô giờ đúng, giờ hiện tại + 1 phút 15 giây, kiểm tra #txtTGCHIDINH
        CHAN_TAB_BAT,   // 1.9.9: bật chặn tab onehealth2 TRƯỚC B13 (tab mở ngay lúc ký CA)
        {"type":"saveSign","label":"B13","selector":"#btnKyCa","maxConfirm":1,"doneAlert":["thành công"],"exclude":["NGT02K002_KhamBenhHoiBenh","NGT02K018_DonThuocMau"],"loginMatch":["ausca.vnpt.vn"],"timeout":300000,"confirmSelector":"#btnConfirm","confirmIn":{"id":"divCALOGINifmView","srcMatch":"CA_LOGIN_FORM"},"confirmNeeds":"input[type=password]"},
        {"type":"wait","label":"Chờ tab ký CA","ms":3000},   // 1.9.9: chờ 3 giây chặn nốt tab onehealth2 mở muộn
        CHAN_TAB_TAT,   // 1.9.9: tắt chặn TRƯỚC B15 – phiếu chỉ định (tab blob:) in được
        {"type":"click","label":"B15","selector":"#toolbarIdbtnPrint","global":true},   // 1.9.0: lấy từ Lựa chọn 3 – mở menu In
        {"type":"click","label":"B16","selector":"#toolbarIdgroup_2_1 > a","global":true},   // 1.9.0: in phiếu chỉ định
      ],
      sign: false }),
  ] };

  // ######################################################################
  // ##  LỰA CHỌN 3 – ĐTĐ và THA - Time
  // ######################################################################
  PROFILES[3] = { name: "ĐTĐ và THA - Time", print: false, popups: [
    // ----- Vòng 1 -----
    Object.assign({}, KHAM, {
      steps: [
        {"type":"input","selector":"#txtCHANDOANBANDAU","value":"Đái tháo đường và Tăng huyết áp","overwrite":true},
        {"type":"input","selector":"#txtKHAMBENH_MACH","value":"80","mark":true},
        {"type":"input","selector":"#txtKHAMBENH_NHIETDO","value":"37","mark":true},
        {"type":"input","selector":"#txtKHAMBENH_HUYETAP_HIGH","value":"110","mark":true,"panel":"hah"},
        {"type":"input","selector":"#txtKHAMBENH_HUYETAP_LOW","value":"70","mark":true,"panel":"hal"},
        {"type":"input","selector":"#txtKHAMBENH_NHIPTHO","value":"20","mark":true},
        {"type":"input","selector":"#txtKHAMBENH_SPO2","value":"98","mark":true},
        {"type":"input","selector":"#txtKHAMBENH_CANNANG","value":"50","mark":true,"panel":"cannang"},
        {"type":"input","selector":"#txtKHAMBENH_CHIEUCAO","value":"160","mark":true},
        {"type":"input","selector":"#txtKHAMBENH_TOANTHAN","value":"bệnh nhân tỉnh, da niêm mạc hồng, không phù không xuất huyết, hạch ngoại vi không to, tuyến giáp không sờ thấy","mark":true,"overwrite":true},
        {"type":"input","selector":"#txtKHAMBENH_BOPHAN","value":"tim nhịp đều rõ, phổi rì rào phế nang rõ, không rales, không khó thở","mark":true,"overwrite":true},
        {"type":"combo","selector":"#txtMACHANDOANRAVIEN","value":"E11.9","nameSelector":"#txtCHANDOANRAVIEN","hidSelector":"#hidICD_RAVIEN","overwrite":true,"mark":true},
      ],
      afterSteps: [
        {"type":"click","selector":"#liHoiBenh > a","expectActive":"#liHoiBenh"},
        {"type":"input","selector":"#txtLYDOVAOVIEN","value":"Khám bệnh ngoại trú","mark":true},
        {"type":"input","selector":"#txtQUATRINHBENHLY","value":"Bệnh nhân đang điều trị ngoại trú bệnh đái tháo đường và Tăng huyết áp, nay tiếp tục khám và điều trị","mark":true,"overwrite":true},
        {"type":"click","label":"B8","selector":"#btnCDDV","discover":true,"discoverWait":8000,"discoverDump":true},
        CLS_B9,   // 2.0.2: thay Phiếu mẫu (B9–B10) – chọn dịch vụ theo danh sách trong cài đặt (chuột phải lên tên dòng)
        {"type":"wait","ms":1000},
        GIO_CLS,   // 1.9.8: B11 giờ chỉ định CLS – ô giờ đúng, giờ hiện tại + 1 phút 15 giây, kiểm tra #txtTGCHIDINH
        {"type":"pause","label":"B11.1","message":"kiểm tra giờ chỉ định / xét nghiệm"},
        CHAN_TAB_BAT,   // 1.9.9: bật chặn tab onehealth2 TRƯỚC B13 (tab mở ngay lúc ký CA)
        {"type":"saveSign","label":"B13","selector":"#btnKyCa","maxConfirm":1,"doneAlert":["thành công"],"exclude":["NGT02K002_KhamBenhHoiBenh","NGT02K018_DonThuocMau"],"loginMatch":["ausca.vnpt.vn"],"timeout":300000,"confirmSelector":"#btnConfirm","confirmIn":{"id":"divCALOGINifmView","srcMatch":"CA_LOGIN_FORM"},"confirmNeeds":"input[type=password]"},
      ],
      sign: false }),
    // ----- Vòng 2 -----
    Object.assign({}, KHAM, {
      steps: [
        {"type":"comboMulti","label":"B3","bp":true,"selector":"#txtMACHANDOANRAVIEN_KEMTHEO","listSelector":"#txtCHANDOANRAVIEN_KEMTHEO, #txtCHANDOANRAVIEN_KHAC","values":["I10","K76.9","E78.9","N39.9","M13.00","R10.1","I20.9","H81.1","J20.9"]},
      ],
      afterSteps: [
      ],
      finalClick: "#btnLuuDong",
      // 1.9.1: B15, B16 chuyển xuống CUỐI – chạy sau khi Lưu & Đóng popup Khám (bỏ B14)
      endSteps: [
        CHAN_TAB_TAT,   // 1.9.9: tắt chặn TRƯỚC B15 – phiếu chỉ định (tab blob:) in được
        {"type":"click","label":"B15","selector":"#toolbarIdbtnPrint","global":true},
        {"type":"click","label":"B16","selector":"#toolbarIdgroup_2_1 > a","global":true},
        {"type":"pause","label":"B17","message":"tự in phiếu ở tab in vừa mở","disabled":true},   // 1.2.0: KHÔNG dừng in nữa
      ],
      sign: false }),
  ] };

  // ######################################################################
  // ##  LỰA CHỌN 4 – ĐTĐ và THA Auto
  // ######################################################################
  PROFILES[4] = { name: "ĐTĐ và THA Auto", print: false, popups: [
    // ----- Vòng 1 -----
    Object.assign({}, KHAM, {
      steps: [
        {"type":"input","selector":"#txtCHANDOANBANDAU","value":"Đái tháo đường và Tăng huyết áp","overwrite":true},
        {"type":"input","selector":"#txtKHAMBENH_MACH","value":"80","mark":true},
        {"type":"input","selector":"#txtKHAMBENH_NHIETDO","value":"37","mark":true},
        {"type":"input","selector":"#txtKHAMBENH_HUYETAP_HIGH","value":"110","mark":true,"panel":"hah"},
        {"type":"input","selector":"#txtKHAMBENH_HUYETAP_LOW","value":"70","mark":true,"panel":"hal"},
        {"type":"input","selector":"#txtKHAMBENH_NHIPTHO","value":"20","mark":true},
        {"type":"input","selector":"#txtKHAMBENH_SPO2","value":"98","mark":true},
        {"type":"input","selector":"#txtKHAMBENH_CANNANG","value":"50","mark":true,"panel":"cannang"},
        {"type":"input","selector":"#txtKHAMBENH_CHIEUCAO","value":"160","mark":true},
        {"type":"input","selector":"#txtKHAMBENH_TOANTHAN","value":"bệnh nhân tỉnh, da niêm mạc hồng, không phù không xuất huyết, hạch ngoại vi không to, tuyến giáp không sờ thấy","mark":true,"overwrite":true},
        {"type":"input","selector":"#txtKHAMBENH_BOPHAN","value":"tim nhịp đều rõ, phổi rì rào phế nang rõ, không rales, không khó thở","mark":true,"overwrite":true},
        {"type":"combo","selector":"#txtMACHANDOANRAVIEN","value":"E11.9","nameSelector":"#txtCHANDOANRAVIEN","hidSelector":"#hidICD_RAVIEN","overwrite":true,"mark":true},
      ],
      afterSteps: [
        {"type":"click","selector":"#liHoiBenh > a","expectActive":"#liHoiBenh"},
        {"type":"input","selector":"#txtLYDOVAOVIEN","value":"Khám bệnh ngoại trú","mark":true},
        {"type":"input","selector":"#txtQUATRINHBENHLY","value":"Bệnh nhân đang điều trị ngoại trú bệnh đái tháo đường và Tăng huyết áp, nay tiếp tục khám và điều trị","mark":true,"overwrite":true},
        {"type":"click","label":"B8","selector":"#btnCDDV","discover":true,"discoverWait":8000,"discoverDump":true},
        CLS_B9,   // 2.0.2: thay Phiếu mẫu (B9–B10) – chọn dịch vụ theo danh sách trong cài đặt (chuột phải lên tên dòng)
        {"type":"wait","ms":1000},
        GIO_CLS,   // 1.9.8: B11 giờ chỉ định CLS – ô giờ đúng, giờ hiện tại + 1 phút 15 giây, kiểm tra #txtTGCHIDINH
        CHAN_TAB_BAT,   // 1.9.9: bật chặn tab onehealth2 TRƯỚC B13 (tab mở ngay lúc ký CA)
        {"type":"saveSign","label":"B13","selector":"#btnKyCa","maxConfirm":1,"doneAlert":["thành công"],"exclude":["NGT02K002_KhamBenhHoiBenh","NGT02K018_DonThuocMau"],"loginMatch":["ausca.vnpt.vn"],"timeout":300000,"confirmSelector":"#btnConfirm","confirmIn":{"id":"divCALOGINifmView","srcMatch":"CA_LOGIN_FORM"},"confirmNeeds":"input[type=password]"},
        {"type":"pause","label":"B14","message":"tự in phiếu chỉ định dịch vụ","disabled":true},   // 1.2.0: KHÔNG dừng in nữa (xoá "disabled":true để dừng lại)
      ],
      sign: false }),
    // ----- Vòng 2 -----
    Object.assign({}, KHAM, {
      steps: [
        {"type":"comboMulti","label":"B3","bp":true,"selector":"#txtMACHANDOANRAVIEN_KEMTHEO","listSelector":"#txtCHANDOANRAVIEN_KEMTHEO, #txtCHANDOANRAVIEN_KHAC","values":["I10","K76.9","E78.9","N39.9","M13.00","R10.1","I20.9","H81.1","J20.9"]},
      ],
      afterSteps: [
      ],
      finalClick: "#btnLuuDong",
      // 1.9.2: B15, B16 chuyển xuống CUỐI – chạy sau khi Lưu & Đóng popup Khám
      endSteps: [
        CHAN_TAB_TAT,   // 1.9.9: tắt chặn TRƯỚC B15 – phiếu chỉ định (tab blob:) in được
        {"type":"click","label":"B15","selector":"#toolbarIdbtnPrint","global":true},
        {"type":"click","label":"B16","selector":"#toolbarIdgroup_2_1 > a","global":true},
        {"type":"pause","label":"B17","message":"tự in phiếu ở tab in vừa mở","disabled":true},   // 1.2.0: KHÔNG dừng in nữa
      ],
      sign: false }),
  ] };

  // ######################################################################
  // ##  LỰA CHỌN 5 – ĐTĐ có HbA1C
  // ######################################################################
  PROFILES[5] = { name: "ĐTĐ có HbA1C", print: false, popups: [
    // ----- Vòng 1 -----
    Object.assign({}, KHAM, {
      steps: [
        {"type":"input","selector":"#txtCHANDOANBANDAU","value":"Đái tháo đường và Tăng huyết áp","overwrite":true},
        {"type":"input","selector":"#txtKHAMBENH_MACH","value":"80","mark":true},
        {"type":"input","selector":"#txtKHAMBENH_NHIETDO","value":"37","mark":true},
        {"type":"input","selector":"#txtKHAMBENH_HUYETAP_HIGH","value":"110","mark":true,"panel":"hah"},
        {"type":"input","selector":"#txtKHAMBENH_HUYETAP_LOW","value":"70","mark":true,"panel":"hal"},
        {"type":"input","selector":"#txtKHAMBENH_NHIPTHO","value":"20","mark":true},
        {"type":"input","selector":"#txtKHAMBENH_SPO2","value":"98","mark":true},
        {"type":"input","selector":"#txtKHAMBENH_CANNANG","value":"50","mark":true,"panel":"cannang"},
        {"type":"input","selector":"#txtKHAMBENH_CHIEUCAO","value":"160","mark":true},
        {"type":"input","selector":"#txtKHAMBENH_TOANTHAN","value":"bệnh nhân tỉnh, da niêm mạc hồng, không phù không xuất huyết, hạch ngoại vi không to, tuyến giáp không sờ thấy","mark":true,"overwrite":true},
        {"type":"input","selector":"#txtKHAMBENH_BOPHAN","value":"tim nhịp đều rõ, phổi rì rào phế nang rõ, không rales, không khó thở","mark":true,"overwrite":true},
        {"type":"combo","selector":"#txtMACHANDOANRAVIEN","value":"E11.9","nameSelector":"#txtCHANDOANRAVIEN","hidSelector":"#hidICD_RAVIEN","overwrite":true,"mark":true},
        {"type":"comboMulti","label":"B3","bp":true,"selector":"#txtMACHANDOANRAVIEN_KEMTHEO","listSelector":"#txtCHANDOANRAVIEN_KEMTHEO, #txtCHANDOANRAVIEN_KHAC","values":[]},   // 1.9.6: bệnh phụ – thêm mã ở cài đặt (chuột phải); trống = bỏ qua
      ],
      afterSteps: [
        {"type":"click","selector":"#liHoiBenh > a","expectActive":"#liHoiBenh"},
        {"type":"input","selector":"#txtLYDOVAOVIEN","value":"Khám bệnh ngoại trú","mark":true},
        {"type":"input","selector":"#txtQUATRINHBENHLY","value":"Bệnh nhân đang điều trị ngoại trú bệnh đái tháo đường và Tăng huyết áp, nay tiếp tục khám và điều trị","mark":true,"overwrite":true},
        {"type":"click","label":"B8","selector":"#btnCDDV","discover":true,"discoverWait":8000,"discoverDump":true},
        CLS_B9,   // 2.0.2: thay Phiếu mẫu (B9–B10) – chọn dịch vụ theo danh sách trong cài đặt (chuột phải lên tên dòng)
        {"type":"wait","ms":1000},
        GIO_CLS,   // 1.9.8: B11 giờ chỉ định CLS – ô giờ đúng, giờ hiện tại + 1 phút 15 giây, kiểm tra #txtTGCHIDINH
        CHAN_TAB_BAT,   // 1.9.9: bật chặn tab onehealth2 TRƯỚC B13 (tab mở ngay lúc ký CA)
        {"type":"saveSign","label":"B13","selector":"#btnKyCa","maxConfirm":1,"doneAlert":["thành công"],"exclude":["NGT02K002_KhamBenhHoiBenh","NGT02K018_DonThuocMau"],"loginMatch":["ausca.vnpt.vn"],"timeout":300000,"confirmSelector":"#btnConfirm","confirmIn":{"id":"divCALOGINifmView","srcMatch":"CA_LOGIN_FORM"},"confirmNeeds":"input[type=password]"},
        {"type":"wait","label":"Chờ tab ký CA","ms":3000},   // 1.9.9: chờ 3 giây chặn nốt tab onehealth2 mở muộn
        CHAN_TAB_TAT,   // 1.9.9: tắt chặn TRƯỚC B15 – phiếu chỉ định (tab blob:) in được
        {"type":"click","label":"B15","selector":"#toolbarIdbtnPrint","global":true},   // 1.9.3: thêm ở cuối – mở menu In
        {"type":"click","label":"B16","selector":"#toolbarIdgroup_2_1 > a","global":true},   // 1.9.3: in phiếu chỉ định
      ],
      sign: false }),
  ] };

  // ######################################################################
  // ##  LỰA CHỌN 6 – Đơn thuốc huyết áp
  // ######################################################################
  PROFILES[6] = { name: "Đơn thuốc huyết áp", print: false, popups: [
    // ----- Vòng 1 -----
    Object.assign({}, KHAM, {
      steps: [
        {"type":"input","selector":"#txtCHANDOANBANDAU","value":"Tăng huyết áp","overwrite":true},
        {"type":"input","selector":"#txtKHAMBENH_MACH","value":"80","mark":true},
        {"type":"input","selector":"#txtKHAMBENH_NHIETDO","value":"37","mark":true},
        {"type":"input","selector":"#txtKHAMBENH_HUYETAP_HIGH","value":"110","mark":true,"panel":"hah"},
        {"type":"input","selector":"#txtKHAMBENH_HUYETAP_LOW","value":"70","mark":true,"panel":"hal"},
        {"type":"input","selector":"#txtKHAMBENH_NHIPTHO","value":"20","mark":true},
        {"type":"input","selector":"#txtKHAMBENH_SPO2","value":"98","mark":true},
        {"type":"input","selector":"#txtKHAMBENH_CANNANG","value":"50","mark":true,"panel":"cannang"},
        {"type":"input","selector":"#txtKHAMBENH_CHIEUCAO","value":"160","mark":true},
        {"type":"input","selector":"#txtKHAMBENH_TOANTHAN","value":"bệnh nhân tỉnh, da niêm mạc hồng, không phù không xuất huyết, hạch ngoại vi không to, tuyến giáp không sờ thấy","mark":true,"overwrite":true},
        {"type":"input","selector":"#txtKHAMBENH_BOPHAN","value":"tim nhịp đều rõ, phổi rì rào phế nang rõ, không rales, không khó thở","mark":true,"overwrite":true},
        // 2.0.9: bệnh chính I10 nhập chắc chắn (như Lựa chọn 11) – không được → DỪNG ✖
        {"type":"combo","label":"Bệnh chính","selector":"#txtMACHANDOANRAVIEN","value":"I10","nameSelector":"#txtCHANDOANRAVIEN","hidSelector":"#hidICD_RAVIEN","overwrite":true,"mark":true,
         "robust":true,"suggestTimeout":10000,"retry":1,"required":true},
        {"type":"comboMulti","label":"B3","bp":true,"selector":"#txtMACHANDOANRAVIEN_KEMTHEO","listSelector":"#txtCHANDOANRAVIEN_KEMTHEO, #txtCHANDOANRAVIEN_KHAC","values":[]},   // 1.9.6: bệnh phụ – thêm mã ở cài đặt (chuột phải); trống = bỏ qua
      ],
      afterSteps: [
        {"type":"click","selector":"#liHoiBenh > a","expectActive":"#liHoiBenh"},
        {"type":"input","selector":"#txtLYDOVAOVIEN","value":"Khám bệnh ngoại trú","mark":true},
        {"type":"input","selector":"#txtQUATRINHBENHLY","value":"Bệnh nhân đang điều trị ngoại trú bệnh Tăng huyết áp, nay tiếp tục khám và điều trị","mark":true,"overwrite":true},
        // 2.0.9: kiểm tra lại bệnh chính trước khi vào kê thuốc – bị xoá → nhập lại; không được → DỪNG ✖
        {"type":"combo","label":"Kiểm tra bệnh chính","selector":"#txtMACHANDOANRAVIEN","value":"I10","nameSelector":"#txtCHANDOANRAVIEN","hidSelector":"#hidICD_RAVIEN","overwrite":true,"mark":true,
         "robust":true,"suggestTimeout":10000,"retry":1,"required":true},
        {"type":"click","label":"B8","selector":"#btnThuoc","discover":true},
        {"type":"dump","disabled":true,"last":true,"exclude":["NGT02K002_KhamBenhHoiBenh","NGT02K018_DonThuocMau"]},
        {"type":"loidan","label":"B8.1","selector":"#txtLOIDANBS"},   // 2.0.14: lời dặn theo cài đặt (chuột phải lên tên dòng)
        {"type":"timeShift","label":"B10","open":"#spTG_DUNG","timeInput":TIME_INPUT_THUOC,"addMinutes":2},   // 2.0.10: giờ dùng thuốc = giờ hiện tại + 2 phút
        {"type":"pause","label":"B11","message":"kê thuốc, xong bấm F9 / Ctrl để Lưu & ký CA"},
        {"type":"saveSign","label":"B13","selector":"#btnSaveCA","maxConfirm":1,"exclude":["NGT02K002_KhamBenhHoiBenh","NGT02K018_DonThuocMau"],"loginMatch":["ausca.vnpt.vn"],"timeout":300000,"confirmSelector":"#btnConfirm","confirmIn":{"id":"divCALOGINifmView","srcMatch":"CA_LOGIN_FORM"},"confirmNeeds":"input[type=password]"},
        {"type":"print","label":"B14","timeout":20000,"settle":1500},
        {"type":"input","label":"B15.1","selector":"#txtKHAMBENH_PPDIEUTRI","value":"Cấp toa cho về","overwrite":true,"mark":true,"in":PHIEU_KB},
        {"type":"pick","label":"B15.2","selector":"#cboXUTRIKHAMBENHID","match":["1-cấp toa cho về","1 - cấp toa cho về","cấp toa cho về"],"mark":true,"in":PHIEU_KB},
        {"type":"pick","label":"B15.3","selector":"#cboLANHDAOKHOAID","mark":true,"in":PHIEU_KB},
        {"type":"pick","label":"B15.4","selector":"#cboLANHDAOVIENID","mark":true,"in":PHIEU_KB},
        // 2.0.10: B16 thời gian kết thúc = random từ giờ HIS +6 phút đến TRƯỚC mốc (chạy trước 11:30 → trước 11:30; còn lại → trước 16:30) – như P105
        {"type":"timeShift","label":"B16","open":KT_OPEN,"timeInput":TIME_INPUT_THUOC,"base":"hisClock","in":PHIEU_KB,
         "random":{"minAdd":6,"caps":[{"before":"11:30","cap":"11:30"},{"cap":"16:30"}]},
         "doneSelector":"#ui-datepicker-div .ui-datepicker-close","verify":"#txtTHOIGIANRAVIEN",
         "findTimeout":5000,"fallbackPause":"chỉnh thời gian kết thúc Phiếu Khám Bệnh"},
        {"type":"click","label":"B17","selector":"#btnLuu","in":PHIEU_KB},
        // 2.0.12: chờ HIS báo lưu xong (tối đa 15 giây), KHÔNG bấm OK; kết thúc tại đây – bỏ B18, B19 (đóng phiếu sớm làm thoát HIS)
        {"type":"confirm","label":"B17.1","selector":"#alertify-ok","timeout":15000,"noClick":true},
      ],
      sign: false }),
  ] };

  // ######################################################################
  // ##  LỰA CHỌN 8 – Cấp thuốc sau CLS (từ Lựa chọn 6: chỉ dùng B1, B2, B8, B11, B13 → B19)
  // ##  KHÔNG điền chẩn đoán, sinh tồn, ICD, Hỏi bệnh (B3–B7) – mở popup Khám rồi vào kê thuốc luôn
  // ######################################################################
  PROFILES[8] = { name: "Cấp thuốc sau CLS", print: false, popups: [
    Object.assign({}, KHAM, {          // B1 bấm Khám bệnh, B2 bấm OK hộp xác nhận (nếu có)
      steps: [],
      afterSteps: [
        {"type":"click","label":"B8","selector":"#btnThuoc","discover":true},
        {"type":"loidan","label":"B8.1","selector":"#txtLOIDANBS"},   // 2.0.14: lời dặn theo cài đặt (chuột phải lên tên dòng)
        {"type":"pause","label":"B11","message":"kê thuốc và chỉnh Ngày dùng (giờ dùng thuốc)"},
        {"type":"saveSign","label":"B13","selector":"#btnSaveCA","maxConfirm":1,"exclude":["NGT02K002_KhamBenhHoiBenh","NGT02K018_DonThuocMau"],"loginMatch":["ausca.vnpt.vn"],"timeout":300000,"confirmSelector":"#btnConfirm","confirmIn":{"id":"divCALOGINifmView","srcMatch":"CA_LOGIN_FORM"},"confirmNeeds":"input[type=password]"},
        {"type":"print","label":"B14","timeout":20000,"settle":1500},
        {"type":"input","label":"B15.1","selector":"#txtKHAMBENH_PPDIEUTRI","value":"Cấp toa cho về","overwrite":true,"mark":true,"in":PHIEU_KB},
        {"type":"pick","label":"B15.2","selector":"#cboXUTRIKHAMBENHID","match":["1-cấp toa cho về","1 - cấp toa cho về","cấp toa cho về"],"mark":true,"in":PHIEU_KB},
        {"type":"pick","label":"B15.3","selector":"#cboLANHDAOKHOAID","mark":true,"in":PHIEU_KB},
        {"type":"pick","label":"B15.4","selector":"#cboLANHDAOVIENID","mark":true,"in":PHIEU_KB},
        {"type":"pause","label":"B16","message":"chỉnh thời gian Phiếu Khám Bệnh","disabled":true},   // 1.3.1: KHÔNG dừng chỉnh giờ (xoá "disabled":true để dừng lại)
        {"type":"click","label":"B17","selector":"#btnLuu","in":PHIEU_KB},
        {"type":"confirm","label":"B17.1","selector":"#alertify-ok","timeout":8000},
        {"type":"print","label":"B18","timeout":20000,"settle":1500},
        {"type":"closePopup","label":"B19","popup":PHIEU_KB,"fallback":"#jBoxID10 > div > div.jBox-title.jBox-draggable > div.jBox-closeButton.jBox-noDrag"},
      ],
      sign: false }),
  ] };

  // ######################################################################
  // ##  LỰA CHỌN 7 – Kết Thúc Khám (chuyển từ script Kết Thúc Khám 0.1.1)
  // ##  Tự chọn điểm bắt đầu: Phiếu KB đang mở → từ B15 | popup Khám đang mở → từ B2 | chưa mở gì → từ B1
  // ######################################################################
  const KHAM_POPUP = { id: 'dlgKhamifmView', srcMatch: 'NGT02K002_KhamBenhHoiBenh', timeout: 15000 };
  // 2.0.17: các xét nghiệm lấy kết quả ở dòng 8 (Ký tờ điều trị) – [tên ghi ra, mẫu nhận tên xét nghiệm (đã bỏ dấu, chữ HOA)]
  //         Thứ tự ở đây = thứ tự ghi vào ô Tóm tắt kết quả CLS. Thêm xét nghiệm: thêm 1 dòng.
  const XN_LAY = [
    ['GOT',       /\bGOT\b|\bAST\b/],
    ['GPT',       /\bGPT\b|\bALT\b/],
    ['Ure',       /\bURE\b/],
    ['Creatinin', /CREATININ/],
    ['Glucose',   /GLUCOSE/],
    ['FT3',       /FT3/],
    ['FT4',       /FT4/],
    ['TSH',       /\bTSH\b/],
  ];
  const XN_NOI = '; ';   // dấu nối giữa các kết quả: "GOT: 25; GPT: 30; …"
  let xnText = '';       // kết quả đọc được ở bước XN1, ghi ở bước XN2
  const KTK_B2 = [
    { type: 'click', label: 'B2', selector: '#btnXutri', in: KHAM_POPUP },                     // bấm thẳng nút Xử trí
  ];
  const KTK_KB = [
    { type: 'wait', label: 'B15', ms: 500, in: PHIEU_KB },                                    // chờ Phiếu KB hiện (tối đa 30 giây)
    { type: 'input', label: 'B15.1', selector: '#txtKHAMBENH_PPDIEUTRI', value: 'Khác', overwrite: true, mark: true, in: PHIEU_KB },
    { type: 'pick', label: 'B15.2', selector: '#cboXUTRIKHAMBENHID', match: ['9-khác', '9 - khác', 'khác'], mark: true, in: PHIEU_KB },
    { type: 'pick', label: 'B15.3', selector: '#cboLANHDAOKHOAID', mark: true, in: PHIEU_KB },
    { type: 'pick', label: 'B15.4', selector: '#cboLANHDAOVIENID', mark: true, in: PHIEU_KB },
    { type: 'click', label: 'B17', selector: '#btnLuu', in: PHIEU_KB },
    { type: 'confirm', label: 'B17.1', selector: '#alertify-ok', timeout: 8000 },
    { type: 'print', label: 'B18', timeout: 20000, settle: 1500 },                           // tự in đã TẮT → bỏ qua (in bằng tay)
    { type: 'wait', label: 'B19 (chờ 5 giây)', ms: 5000 },
    { type: 'click', label: 'B19', selector: '#btnDong', in: PHIEU_KB },                       // đóng Phiếu KB bằng nút Đóng
    { type: 'wait', label: 'B19.1 (chờ 2 giây)', ms: 2000 },
    { type: 'closePopup', label: 'B19.1', popup: PHIEU_KB,                                     // dự phòng: còn mở thì bấm X
      fallback: '#jBoxID10 > div > div.jBox-title.jBox-draggable > div.jBox-closeButton.jBox-noDrag' },
  ];
  PROFILES[7] = { name: "Kết Thúc Khám", print: false,
    smart: { kb: KTK_KB, b2: KTK_B2 },
    popups: [ Object.assign({}, KHAM, { steps: [], afterSteps: [].concat(KTK_B2, KTK_KB), sign: false }) ] };
  // ######################################################################
  // ##  LỰA CHỌN 10 – CĐ Khám Sức Khỏe (bản 1.5.0, chuyển từ Panel tổng 7 script 1.1.0)
  // ######################################################################
  PROFILES[10] = { name: "CĐ Khám Sức Khỏe", print: false, popups: [
    // ----- Vòng 1 -----
    Object.assign({}, KHAM, {
      steps: [
        {"type":"input","selector":"#txtCHANDOANBANDAU","value":"Khám sức khỏe","overwrite":true},
        {"type":"input","selector":"#txtKHAMBENH_HUYETAP_HIGH","value":"","panel":"hah"},
        {"type":"input","selector":"#txtKHAMBENH_HUYETAP_LOW","value":"","panel":"hal"},
        {"type":"input","selector":"#txtKHAMBENH_CANNANG","value":"55","mark":true,"panel":"cannang"},
        {"type":"combo","selector":"#txtMACHANDOANRAVIEN","value":"Z00.0","nameSelector":"#txtCHANDOANRAVIEN","hidSelector":"#hidICD_RAVIEN","overwrite":true,"mark":true},
      ],
      afterSteps: [
        {"type":"click","selector":"#liHoiBenh > a","expectActive":"#liHoiBenh"},
        {"type":"input","selector":"#txtLYDOVAOVIEN","value":"Khám sức khỏe","mark":true},
        {"type":"input","selector":"#txtQUATRINHBENHLY","value":"Khám sức khỏe","mark":true,"overwrite":true},
        {"type":"click","label":"B8","selector":"#btnCDDV","discover":true,"discoverWait":8000,"discoverDump":true},
        {"type":"click","label":"B9","selector":"#btnPhieuMau","global":true,"discover":true,"discoverWait":8000,"discoverDump":true},
        {"type":"click","label":"B10","double":true,"selector":"#\\34 > td.jqgrid-rownum","in":{"discovered":true}},
        {"type":"waitClosed","discovered":true,"timeout":60000},
        {"type":"wait","ms":1000},
        {"type":"saveSign","label":"B13","selector":"#btnKyCa","maxConfirm":1,"doneAlert":["thành công"],"exclude":["NGT02K002_KhamBenhHoiBenh","NGT02K018_DonThuocMau"],"loginMatch":["ausca.vnpt.vn"],"timeout":300000,"confirmSelector":"#btnConfirm","confirmIn":{"id":"divCALOGINifmView","srcMatch":"CA_LOGIN_FORM"},"confirmNeeds":"input[type=password]"},
      ],
      sign: false }),
  ] };

  // ######################################################################
  // ##  LỰA CHỌN 11 – Tăng Huyết Áp tổng thể (bản 1.5.0, chuyển từ Panel tổng 7 script 1.1.0)
  // ######################################################################
  PROFILES[11] = { name: "Tăng Huyết Áp tổng thể", print: false, popups: [
    // ----- Vòng 1 -----
    Object.assign({}, KHAM, {
      steps: [
        {"type":"input","selector":"#txtCHANDOANBANDAU","value":"Tăng huyết áp","overwrite":true},
        {"type":"input","selector":"#txtKHAMBENH_MACH","value":"80","mark":true},
        {"type":"input","selector":"#txtKHAMBENH_NHIETDO","value":"37","mark":true},
        {"type":"input","selector":"#txtKHAMBENH_HUYETAP_HIGH","value":"110","mark":true,"panel":"hah"},
        {"type":"input","selector":"#txtKHAMBENH_HUYETAP_LOW","value":"70","mark":true,"panel":"hal"},
        {"type":"input","selector":"#txtKHAMBENH_NHIPTHO","value":"20","mark":true},
        {"type":"input","selector":"#txtKHAMBENH_SPO2","value":"98","mark":true},
        {"type":"input","selector":"#txtKHAMBENH_CANNANG","value":"50","mark":true,"panel":"cannang"},
        {"type":"input","selector":"#txtKHAMBENH_CHIEUCAO","value":"160","mark":true},
        {"type":"input","selector":"#txtKHAMBENH_TOANTHAN","value":"bệnh nhân tỉnh, da niêm mạc hồng, không phù không xuất huyết, hạch ngoại vi không to, tuyến giáp không sờ thấy","mark":true,"overwrite":true},
        {"type":"input","selector":"#txtKHAMBENH_BOPHAN","value":"tim nhịp đều rõ, phổi rì rào phế nang rõ, không rales, không khó thở","mark":true,"overwrite":true},
        // 2.0.1: bệnh chính I10 – chờ gợi ý 10 giây, gợi ý trên/dưới ô, Enter → ↓+Enter → bấm chuột, thử lại 1 lần; không được → DỪNG ✖
        {"type":"combo","label":"Bệnh chính","selector":"#txtMACHANDOANRAVIEN","value":"I10","nameSelector":"#txtCHANDOANRAVIEN","hidSelector":"#hidICD_RAVIEN","overwrite":true,"mark":true,
         "robust":true,"suggestTimeout":10000,"retry":1,"required":true},
      ],
      afterSteps: [
        {"type":"click","selector":"#liHoiBenh > a","expectActive":"#liHoiBenh"},
        {"type":"input","selector":"#txtLYDOVAOVIEN","value":"Khám bệnh ngoại trú","mark":true},
        {"type":"input","selector":"#txtQUATRINHBENHLY","value":"Bệnh nhân đang điều trị ngoại trú bệnh Tăng huyết áp, nay tiếp tục khám và điều trị","mark":true,"overwrite":true},
        // 2.0.1: kiểm tra lại bệnh chính trước B8 – đã là I10 có tên bệnh → bỏ qua; bị xoá → nhập lại; không được → DỪNG ✖
        {"type":"combo","label":"Kiểm tra bệnh chính","selector":"#txtMACHANDOANRAVIEN","value":"I10","nameSelector":"#txtCHANDOANRAVIEN","hidSelector":"#hidICD_RAVIEN","overwrite":true,"mark":true,
         "robust":true,"suggestTimeout":10000,"retry":1,"required":true},
        {"type":"click","label":"B8","selector":"#btnCDDV","discover":true,"discoverWait":8000,"discoverDump":true},
        CLS_B9,   // 2.0.2: thay Phiếu mẫu (B9–B10) – chọn dịch vụ theo danh sách trong cài đặt (chuột phải lên tên dòng)
        {"type":"wait","ms":1000},
        GIO_CLS,   // 1.9.8: B11 giờ chỉ định CLS – ô giờ đúng, giờ hiện tại + 1 phút 15 giây, kiểm tra #txtTGCHIDINH
        CHAN_TAB_BAT,   // 1.9.9: bật chặn tab onehealth2 TRƯỚC B13 (tab mở ngay lúc ký CA)
        {"type":"saveSign","label":"B13","selector":"#btnKyCa","maxConfirm":1,"doneAlert":["thành công"],"exclude":["NGT02K002_KhamBenhHoiBenh","NGT02K018_DonThuocMau"],"loginMatch":["ausca.vnpt.vn"],"timeout":300000,"confirmSelector":"#btnConfirm","confirmIn":{"id":"divCALOGINifmView","srcMatch":"CA_LOGIN_FORM"},"confirmNeeds":"input[type=password]"},
        {"type":"pause","label":"B14","message":"tự in phiếu chỉ định dịch vụ","disabled":true},   // KHÔNG dừng in (xoá "disabled":true để dừng lại)
        {"type":"wait","label":"Chờ tab ký CA","ms":3000},   // 1.9.9: chờ 3 giây chặn nốt tab onehealth2 mở muộn
        CHAN_TAB_TAT,   // 1.9.9: tắt chặn TRƯỚC B15 – phiếu chỉ định (tab blob:) in được
        {"type":"click","label":"B15","selector":"#toolbarIdbtnPrint","global":true},
        {"type":"click","label":"B16","selector":"#toolbarIdgroup_2_1 > a","global":true},
        {"type":"pause","label":"B17","message":"tự in phiếu ở tab in vừa mở","disabled":true},   // KHÔNG dừng in (xoá "disabled":true để dừng lại)
      ],
      sign: false }),
    // ----- Vòng 2 -----
    Object.assign({}, KHAM, {
      steps: [
        {"type":"comboMulti","label":"B3","bp":true,"selector":"#txtMACHANDOANRAVIEN_KEMTHEO","listSelector":"#txtCHANDOANRAVIEN_KEMTHEO, #txtCHANDOANRAVIEN_KHAC","values":["K76.9","R73.9","E78.9","N39.9","M13.00","R10.1","I20.9","H81.1","J20.9"]},
      ],
      afterSteps: [
      ],
      finalClick: "#btnLuuDong",
      sign: false }),
  ] };

  // ######################################################################
  // ##  LỰA CHỌN 12 – Suy Tim (2.0.8, dòng 11 trên panel) – cấu trúc như Lựa chọn 11 vòng 1, bệnh phụ nhập ngay ở B3
  // ######################################################################
  PROFILES[12] = { name: "Suy Tim", print: false, popups: [
    Object.assign({}, KHAM, {
      steps: [
        {"type":"input","selector":"#txtCHANDOANBANDAU","value":"Suy tim","overwrite":true},
        {"type":"input","selector":"#txtKHAMBENH_MACH","value":"80","mark":true},
        {"type":"input","selector":"#txtKHAMBENH_NHIETDO","value":"37","mark":true},
        {"type":"input","selector":"#txtKHAMBENH_HUYETAP_HIGH","value":"110","mark":true,"panel":"hah"},
        {"type":"input","selector":"#txtKHAMBENH_HUYETAP_LOW","value":"70","mark":true,"panel":"hal"},
        {"type":"input","selector":"#txtKHAMBENH_NHIPTHO","value":"20","mark":true},
        {"type":"input","selector":"#txtKHAMBENH_SPO2","value":"98","mark":true},
        {"type":"input","selector":"#txtKHAMBENH_CANNANG","value":"50","mark":true,"panel":"cannang"},
        {"type":"input","selector":"#txtKHAMBENH_CHIEUCAO","value":"160","mark":true},
        {"type":"input","selector":"#txtKHAMBENH_TOANTHAN","value":"bệnh nhân tỉnh, da niêm mạc hồng, không phù không xuất huyết, hạch ngoại vi không to, tuyến giáp không sờ thấy","mark":true,"overwrite":true},
        {"type":"input","selector":"#txtKHAMBENH_BOPHAN","value":"tim nhịp đều rõ, phổi rì rào phế nang rõ, không rales, không khó thở","mark":true,"overwrite":true},
        {"type":"combo","label":"Bệnh chính","selector":"#txtMACHANDOANRAVIEN","value":"I50.9","nameSelector":"#txtCHANDOANRAVIEN","hidSelector":"#hidICD_RAVIEN","overwrite":true,"mark":true,
         "robust":true,"suggestTimeout":10000,"retry":1,"required":true},
        {"type":"comboMulti","label":"B3","bp":true,"selector":"#txtMACHANDOANRAVIEN_KEMTHEO","listSelector":"#txtCHANDOANRAVIEN_KEMTHEO, #txtCHANDOANRAVIEN_KHAC","values":[]},   // bệnh phụ – chọn ở cài đặt
      ],
      afterSteps: [
        {"type":"click","selector":"#liHoiBenh > a","expectActive":"#liHoiBenh"},
        {"type":"input","selector":"#txtLYDOVAOVIEN","value":"Đau ngực","mark":true},   // chỉ điền khi ô trống
        {"type":"input","selector":"#txtQUATRINHBENHLY","value":"Bệnh nhân đang điều trị ngoại trú, nay tiếp tục khám và điều trị","mark":true,"overwrite":true},
        {"type":"combo","label":"Kiểm tra bệnh chính","selector":"#txtMACHANDOANRAVIEN","value":"I50.9","nameSelector":"#txtCHANDOANRAVIEN","hidSelector":"#hidICD_RAVIEN","overwrite":true,"mark":true,
         "robust":true,"suggestTimeout":10000,"retry":1,"required":true},
        {"type":"click","label":"B8","selector":"#btnCDDV","discover":true,"discoverWait":8000,"discoverDump":true},
        CLS_B9,
        {"type":"wait","ms":1000},
        GIO_CLS,
        CHAN_TAB_BAT,
        {"type":"saveSign","label":"B13","selector":"#btnKyCa","maxConfirm":1,"doneAlert":["thành công"],"exclude":["NGT02K002_KhamBenhHoiBenh","NGT02K018_DonThuocMau"],"loginMatch":["ausca.vnpt.vn"],"timeout":300000,"confirmSelector":"#btnConfirm","confirmIn":{"id":"divCALOGINifmView","srcMatch":"CA_LOGIN_FORM"},"confirmNeeds":"input[type=password]"},
        {"type":"wait","label":"Chờ tab ký CA","ms":3000},
        CHAN_TAB_TAT,
        {"type":"click","label":"B15","selector":"#toolbarIdbtnPrint","global":true},
        {"type":"click","label":"B16","selector":"#toolbarIdgroup_2_1 > a","global":true},
      ],
      sign: false }),
  ] };

  /* ===== LỰA CHỌN 9 – Ký tờ điều trị (bản 1.4.0) =====
   * Chạy từ TRANG CHỦ (không cần mở popup Khám):
   * B1 nút Ký số trên thanh công cụ → B2 mục ký tờ điều trị trong danh sách → B3 chờ popup CA,
   * bấm #btnKyCa (CHỈ bấm khi ô mật khẩu/PIN – nếu có – đã điền sẵn; script không tự nhập) → B4 bấm OK. */
  /* 2.0.17: TRƯỚC khi ký – XN1 đọc kết quả xét nghiệm (tab Xét nghiệm → chọn các phiếu → tab Kết quả xét nghiệm,
   * cột "Tên xét nghiệm" TENDICHVU + "Kết quả" GIATRI_KETQUA), chỉ lấy các xét nghiệm trong XN_LAY;
   * XN2 mở popup Khám, ghi vào ô Tóm tắt kết quả CLS (#txtTOMTATKQCANLAMSANG), bấm Lưu & Đóng.
   * Không tìm thấy kết quả nào → bỏ qua XN2, vẫn ký tờ điều trị. */
  PROFILES[9] = { name: "Ký tờ điều trị", print: false, popups: [], home: [
    {"type":"xnRead","label":"XN1","tab":"#tabXetNghiemTab","listGrid":"tabXetNghiemgrdXetNghiem","resultTab":"#tabXetNghiemtab2","resultGrid":"tabXetNghiemgrdXetNghiemChiTiet"},
    {"type":"xnWrite","label":"XN2","selector":"#txtTOMTATKQCANLAMSANG","overwrite":true},
    {"type":"click","label":"B1","selector":"#toolbarIdbtnKySO","global":true},                 // mở danh sách Ký số
    {"type":"click","label":"B2","selector":"#toolbarIdgroup_2_6_CA > a","global":true,"hoverMenu":true},        // mục ký tờ điều trị
    {"type":"caSign","label":"B3","selector":"#btnKyCa","timeout":300000},                      // xác nhận ký trên popup CA (1 lần)
    {"type":"confirm","label":"B4","selector":"#alertify-ok","timeout":3000},                   // OK hoàn thành (chờ tối đa 3 giây)
    {"type":"closeCa","label":"B5","selector":"#btnKyCa","timeout":3000},                       // 2.0.13: bấm X đóng khung CA còn trên trang
  ] };
  // 2.0.0: khoá chéo 75 giây giữa các lựa chọn có ký CLS + giờ chỉ định B11
  const LOCK_GROUP = [2, 3, 4, 5, 11, 12];   // 2.0.8: thêm Suy Tim
  const LOCK_MS = 75000;
  const XLOCK_KEY = 'kska.crosslock.v1';

  CONFIG.popups = PROFILES[2].popups;   // mặc định (để chẩn đoán lỗi) – bấm hàng nào thì nạp lựa chọn đó
  // mặc định (để chẩn đoán lỗi) – bấm nút nào thì nạp profile đó

  /* =====================================================================
   *  TRANG ĐĂNG NHẬP ausca.vnpt.vn (khác origin → xử lý riêng, đơn giản)
   * ===================================================================== */
  if (location.hostname === 'ausca.vnpt.vn') {
    // Menu Tampermonkey có thể nhập tài khoản lưu sẵn. Chỉ điền, KHÔNG tự bấm đăng nhập.
    const u = GM_getValue('ausca_user', ''), p = GM_getValue('ausca_pass', '');
    const fill = (el, v) => { if (el && v) { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); } };
    fill(document.querySelector('input[type="text"], input[name*="user" i]'), u);
    fill(document.querySelector('input[type="password"]'), p);
    return;
  }

  // Trang HIS có nhiều frame → chỉ chạy bot ở cửa sổ trên cùng (nó đọc được các iframe cùng origin)
  if (window.top !== window.self) return;

  /* =====================================================================
   *  TIỆN ÍCH
   * ===================================================================== */
  let running = false, stopFlag = false;
  let userPause = false;   // 1.9.8: tạm dừng bằng bấm nhanh Ctrl (khác bước 'pause' cài sẵn)
  const rawSleep = (ms) => new Promise((r) => setTimeout(r, ms));
  // Đang tạm dừng bằng Ctrl → đứng chờ tới khi bấm Ctrl / F9 lần nữa (hoặc ⏹). Trả về số ms đã đứng chờ.
  async function holdUser() {
    if (!userPause) return 0;
    const p = Date.now();
    pauseKey = 'Ctrl'; setState('pause');
    log('  ⏸ TẠM DỪNG (Ctrl) → bấm nhanh Ctrl lần nữa (hoặc F9 / bấm lại tên dòng) để chạy tiếp');
    while (userPause && !stopFlag) await rawSleep(100);
    userPause = false; pauseKey = '';
    if (stopFlag) throw new Error('Đã dừng');
    setState('run'); log('  ▶ chạy tiếp');
    return Date.now() - p;
  }
  // Nghỉ ms; nếu trong lúc nghỉ bị tạm dừng bằng Ctrl thì đứng chờ ở đây
  const sleep = async (ms) => { await rawSleep(ms); if (userPause && running) await holdUser(); };
  // Chờ cố định (bước 'wait'): dừng được bằng ⏹, tạm dừng bằng Ctrl thì thời gian chờ không bị trừ
  async function waitMs(ms) {
    let left = ms;
    while (left > 0) {
      if (stopFlag) throw new Error('Đã dừng');
      if (userPause) { await holdUser(); continue; }
      const d = Math.min(100, left);
      await rawSleep(d); left -= d;
    }
  }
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
    let t0 = Date.now();
    while (Date.now() - t0 < timeout) {
      if (stopFlag) throw new Error('Đã dừng');
      if (userPause && running) { t0 += await holdUser(); continue; }   // 1.9.8: thời gian tạm dừng không tính vào thời gian chờ
      const v = fn();
      if (v) return v;
      await rawSleep(70);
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
  // ---- 1.9.9: GIỜ HIS (chép từ Phòng Khám 105 1.0.4) ----
  // Độ lệch = giờ HIS − giờ máy tính (ms). Học từ bảng chọn giờ CLS (B11), lưu GM, dùng trong 6 giờ.
  const HIS_OFF_KEY = 'his_offset_v1', HIS_OFF_TTL = 6 * 3600 * 1000;
  function hisOffsetSaved() {
    try { const r = JSON.parse(GM_getValue(HIS_OFF_KEY, 'null')); if (r && Date.now() - r.at < HIS_OFF_TTL) return r; } catch (_) { /* bỏ qua */ }
    return null;
  }
  // Ghi nhớ độ lệch từ giờ "hh:mm[:ss]" HIS đang hiện (cùng ngày)
  function hisOffsetLearn(h, mi, sec) {
    const n = new Date(), t = new Date(n);
    t.setHours(h, mi, sec == null ? 0 : sec, 0);
    let off = t - n;
    if (off > 12 * 3600e3) off -= 86400e3; else if (off < -12 * 3600e3) off += 86400e3;   // qua nửa đêm
    if (Math.abs(off) > 3 * 3600e3) return;   // lệch quá 3 giờ → không tin, bỏ qua
    try { GM_setValue(HIS_OFF_KEY, JSON.stringify({ off, at: Date.now(), withSec: sec != null })); } catch (_) { /* bỏ qua */ }
    log('  (giờ HIS ' + (off >= 0 ? 'nhanh' : 'chậm') + ' hơn máy tính ' + Math.round(Math.abs(off) / 1000) + ' giây – đã ghi nhớ)');
  }
  // Giờ HIS hiện tại (Date). Thứ tự: độ lệch đã ghi nhớ → giờ máy chủ HIS (tiêu đề Date) → giờ máy tính
  async function hisClockNow() {
    const s = hisOffsetSaved();
    if (s) { log('  dùng giờ HIS (độ lệch đã ghi nhớ ' + Math.round(s.off / 1000) + ' giây)'); return new Date(Date.now() + s.off); }
    try {
      const F = (typeof unsafeWindow !== 'undefined' && unsafeWindow.fetch) ? unsafeWindow.fetch.bind(unsafeWindow) : fetch;
      const t0 = Date.now();
      const r = await F(location.origin + '/vnpthis/?_t=' + t0, { method: 'HEAD', cache: 'no-store', credentials: 'same-origin' });
      const t1 = Date.now(), d = r.headers.get('Date');
      if (d && !isNaN(Date.parse(d))) {
        const off = Date.parse(d) + 500 - (t0 + t1) / 2;   // tiêu đề Date chỉ tới giây → cộng nửa giây
        log('  dùng giờ máy chủ HIS (lệch máy tính ' + Math.round(off / 1000) + ' giây)');
        return new Date(Date.now() + off);
      }
    } catch (_) { /* bỏ qua */ }
    log('  ⚠ không lấy được giờ HIS → dùng giờ máy tính');
    return new Date();
  }


  /* =====================================================================
   *  NÚT "COPD": ô chữ nhật nền vàng chữ đỏ, kích thước vừa chữ, KÉO THẢ được (nhớ vị trí)
   *    • Chuột TRÁI  = chạy toàn bộ các bước (nhấn giữ rồi kéo = dời nút, không chạy)
   *    • Chuột PHẢI  = mở / đóng bảng cài đặt (ô tick, 3 ô nhập tay, Dừng, Copy log)
   *  Rê chuột lên nút để xem dòng trạng thái mới nhất.
   * ===================================================================== */
  const PANEL_TITLE = 'Lựa chọn 2–6 (ĐTĐ/THA/Đơn thuốc)';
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
    <div id="ad-menu" style="display:none;position:fixed;left:0;top:0;width:300px;
      box-sizing:border-box;padding:6px 8px;background:#ffeb3b;color:#d50000;border:2px solid #d50000;font:12px/1.4 Arial,sans-serif;
      box-shadow:0 2px 8px rgba(0,0,0,.4)">
      <div style="font-weight:bold;margin-bottom:4px">${PANEL_TITLE} – cài đặt (v${SCRIPT_VERSION})</div>
      <label style="display:block;font-weight:bold;cursor:pointer"><input type="checkbox" id="ad-autosign"> Tự xác nhận ký CA (#btnConfirm)</label>
      <label style="display:none"><input type="checkbox" id="ad-autoprint"> Tự in PDF (đã tắt)</label>
      <div style="margin-top:2px">Tự in PDF: TẮT (in bằng tay)</div>
      <label style="display:block;font-weight:bold;cursor:pointer;margin-top:2px" title="Lựa chọn 2, 3, 4, 5, 11: từ ngay trước khi ký CA (B13) tới ngay trước B15, không cho mở tab onehealth2 (/api/dreport-his/) bật ra khi ký CA. Tới B15 thì tắt chặn để in phiếu chỉ định (tab blob:)."><input type="checkbox" id="ad-blobblock"> Chặn tab onehealth2 khi ký CA (lựa chọn 2, 3, 4, 5, 11)</label>
      <div style="margin-top:6px;font-weight:bold">Nhập tay (để trống = dùng mặc định):</div>
      <div style="display:flex;gap:4px;margin-top:3px">
        <input id="ad-p-cannang" placeholder="Cân nặng" inputmode="decimal" style="${inCss()}">
        <input id="ad-p-hah" placeholder="HA trên" inputmode="numeric" style="${inCss()}">
        <input id="ad-p-hal" placeholder="HA dưới" inputmode="numeric" style="${inCss()}">
      </div>
      <div id="ad-bp" style="margin-top:6px;display:none"></div>
      <div id="ad-cls" style="margin-top:6px;display:none"></div>
      <div id="ad-ld" style="margin-top:6px;display:none"></div>
      <div style="margin-top:6px">
        <button id="ad-stop" style="${btnCss()}" title="Dừng ngay lượt đang chạy (khoá chéo vẫn giữ; bấm lại dòng = chạy lại từ đầu)">■ Dừng</button>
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

  /* ===== BỆNH PHỤ (bản 1.9.6) – cài đặt riêng từng dòng, mở bằng chuột phải lên tên dòng =====
   * Danh sách mặc định = "values" của bước comboMulti có "bp":true trong khối LỰA CHỌN n.
   * Dòng chưa có mã nào (danh sách trống) → bỏ qua bước bệnh phụ, chạy như cũ. */
  const BP_KEY = 'p104.benhphu.v1';
  const ICD_NAME = { 'I10': 'Tăng huyết áp', 'K76.9': 'Bệnh gan', 'E78.9': 'Rối loạn chuyển hóa lipid', 'N39.9': 'Rối loạn hệ tiết niệu',
    'M13.00': 'Viêm đa khớp', 'R10.1': 'Đau bụng trên', 'I20.9': 'Cơn đau thắt ngực', 'H81.1': 'Chóng mặt kịch phát lành tính',
    'J20.9': 'Viêm phế quản cấp', 'R73.9': 'Tăng đường huyết', 'E11.9': 'Đái tháo đường type 2' };
  const BP_DEF = {};
  PROFILES.forEach((p, n) => (p && p.popups || []).forEach((po) => ['steps', 'afterSteps'].forEach((k) => (po[k] || []).forEach((st) => {
    if (st.type === 'comboMulti' && st.bp && !BP_DEF[n]) BP_DEF[n] = (st.values || []).slice();
  }))));
  const bpAll = () => { try { return JSON.parse(GM_getValue(BP_KEY, '') || '{}') || {}; } catch (_) { return {}; } };
  function bpGet(n) {
    const v = bpAll()[n];
    if (v && Array.isArray(v.codes)) return { codes: v.codes, off: !!v.off };
    return { codes: (BP_DEF[n] || []).map((c) => ({ c, on: true })), off: false };
  }
  function bpSave(n, v) { const a = bpAll(); a[n] = v; GM_setValue(BP_KEY, JSON.stringify(a)); bpBadges(); }
  function bpReset(n) { const a = bpAll(); delete a[n]; GM_setValue(BP_KEY, JSON.stringify(a)); bpBadges(); }
  function bpValues(n) { const v = bpGet(n); return v.off ? [] : v.codes.filter((x) => x.on).map((x) => x.c); }
  function bpBadges() {   // "B3: n mã" cạnh tên dòng (ô do thanh Panel tạo, lưu ở window.__bpBadges)
    const b = window.__bpBadges || {};
    Object.keys(b).forEach((n) => { if (!(n in BP_DEF)) return; const k = bpValues(+n).length; b[n].textContent = k ? 'B3: ' + k + ' mã' : ''; });
  }
  let menuIdx = -1;
  function renderBp(n) {
    const box = menu.querySelector('#ad-bp');
    box.innerHTML = '';
    if (!(n in BP_DEF)) { box.style.display = 'none'; return; }
    box.style.display = 'block';
    const v = bpGet(n);
    const el = (tag, css, txt) => { const e = document.createElement(tag); if (css) e.style.cssText = css; if (txt != null) e.textContent = txt; return e; };
    box.appendChild(el('div', 'font-weight:bold', '🩺 Bệnh phụ (B3) – ' + PROFILES[n].name));
    const offL = el('label', 'display:block;cursor:pointer'); const off = el('input'); off.type = 'checkbox'; off.checked = v.off;
    off.onchange = () => { v.off = off.checked; bpSave(n, v); renderBp(n); };
    offL.append(off, ' Không nhập bệnh phụ'); box.appendChild(offL);
    const list = el('div', 'max-height:170px;overflow-y:auto;border:1px solid #d50000;background:#fffde7;padding:2px 4px;margin:2px 0;' + (v.off ? 'opacity:.45' : ''));
    if (!v.codes.length) list.appendChild(el('div', 'color:#795548', '(trống – bước bệnh phụ bỏ qua, chạy như cũ)'));
    v.codes.forEach((x, i) => {
      const row = el('div', 'display:flex;align-items:center;gap:4px');
      const cb = el('input'); cb.type = 'checkbox'; cb.checked = x.on; cb.disabled = v.off;
      cb.onchange = () => { x.on = cb.checked; bpSave(n, v); };
      const lb = el('span', 'flex:1;cursor:pointer', x.c + (ICD_NAME[x.c] ? ' – ' + ICD_NAME[x.c] : ''));
      lb.onclick = () => { if (!cb.disabled) { cb.checked = !cb.checked; cb.onchange(); } };
      const del = el('span', 'cursor:pointer;font-weight:bold;padding:0 4px', '✖'); del.title = 'Xoá mã ' + x.c;
      del.onclick = () => { v.codes.splice(i, 1); bpSave(n, v); renderBp(n); log('Bệnh phụ ' + PROFILES[n].name + ': xoá ' + x.c); };
      row.append(cb, lb, del); list.appendChild(row);
    });
    box.appendChild(list);
    const add = el('div', 'display:flex;gap:4px');
    const inp = el('input', 'flex:1;min-width:0;box-sizing:border-box;background:#fffde7;color:#d50000;border:1px solid #d50000;padding:2px 4px;font-weight:bold');
    inp.placeholder = 'Mã ICD, ví dụ I10, E78.9';
    const go = () => {
      const have = new Set(v.codes.map((x) => x.c.toUpperCase()));
      const neu = inp.value.split(/[,;\s]+/).map((c) => c.trim().toUpperCase()).filter((c) => c && /^[A-Z]\d{2}(\.\d{1,2})?$/.test(c));
      const bad = inp.value.split(/[,;\s]+/).map((c) => c.trim()).filter((c) => c && !/^[A-Za-z]\d{2}(\.\d{1,2})?$/.test(c));
      neu.forEach((c) => { if (!have.has(c)) { v.codes.push({ c, on: true }); have.add(c); } });
      bpSave(n, v); renderBp(n);
      if (bad.length) log('⚠ Bệnh phụ: bỏ qua mã không đúng dạng ICD: ' + bad.join(', '));
      if (neu.length) log('Bệnh phụ ' + PROFILES[n].name + ': thêm ' + neu.join(', '));
    };
    inp.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); go(); } };
    const bAdd = el('button', btnCss(), 'Thêm'); bAdd.onclick = go;
    add.append(inp, bAdd); box.appendChild(add);
    // 2.0.7: bỏ nút ↺ Mặc định – mặc định luôn là lựa chọn lần trước (giống mục Chỉ định CLS)
  }

  /* ===== 2.0.2: CHỈ ĐỊNH CLS (B9) – thay Phiếu mẫu =====
   * Cài đặt riêng từng dòng (chuột phải lên tên dòng): tick dịch vụ cần chỉ định, chỉ hiện TÊN.
   * Tick / bỏ tick là lưu ngay; lần sau mở ra = lựa chọn lần trước.
   * Lần đầu chưa lưu: 10 xét nghiệm chung (dòng "ĐTĐ có HbA1C" thêm HbA1c).
   * Thêm dịch vụ mới: thêm 1 dòng vào CLS_LIST (mã HIS + tên). Đầu mã XETNGHIEM → tab Xét nghiệm (F6), CDHA → tab CĐHA (F7). */
  const CLS_LIST = [
    ['XETNGHIEM100', 'Đo hoạt độ AST (GOT) [Máu]'],
    ['XETNGHIEM98',  'Đo hoạt độ ALT (GPT) [Máu]'],
    ['XETNGHIEM88',  'Định lượng Glucose [Máu]'],
    ['XETNGHIEM96',  'Định lượng Urê máu [Máu]'],
    ['XETNGHIEM75',  'Định lượng Acid Uric [Máu]'],
    ['XETNGHIEM82',  'Định lượng Cholesterol toàn phần (máu)'],
    ['XETNGHIEM90',  'Định lượng HDL-C [Máu]'],
    ['XETNGHIEM95',  'Định lượng Triglycerid (máu) [Máu]'],
    ['XETNGHIEM83',  'Định lượng Creatinin (máu)'],
    ['XETNGHIEM91',  'Định lượng LDL-C [Máu]'],
    ['XETNGHIEM108', 'Điện giải đồ (Na, K, Cl) [Máu]'],   // 2.0.8
    ['XETNGHIEM89',  'Định lượng HbA1c [Máu]'],
    ['XETNGHIEM114', 'Định lượng FT3 (Free Triiodothyronine) [Máu]'],
    ['XETNGHIEM60',  'Định lượng FT4 (Free Thyroxine) [Máu]'],
    ['XETNGHIEM58',  'Định lượng TSH (Thyroid Stimulating hormone) [Máu]'],
    ['XETNGHIEM33',  'Tổng phân tích tế bào máu ngoại vi (bằng máy đếm laser)'],   // 2.0.15
    ['XETNGHIEM55',  'Tổng phân tích nước tiểu (Bằng máy tự động)'],   // 2.0.15
    ['CDHA188',      'Siêu âm Doppler tim'],
    ['CDHA239',      'Siêu âm ổ bụng (gan mật, tụy, lách, thận, bàng quang)'],
    ['CDHA253',      'Điện tim thường'],
    ['CDHA263',      'Đo lưu huyết não'],
    ['CDHA9901',     '[NQ07] Chụp X-quang ngực thẳng [số hóa 2 phim] (không in phim)'],   // 2.0.16: thay CDHA10100
    ['CDHA228',      'Siêu âm tuyến giáp'],
  ];
  const CLS_NAME = Object.fromEntries(CLS_LIST);
  const CLS_KEY = 'p104.cls.v1';
  const CLS_COMMON = ['XETNGHIEM100', 'XETNGHIEM98', 'XETNGHIEM88', 'XETNGHIEM96', 'XETNGHIEM75', 'XETNGHIEM82', 'XETNGHIEM90', 'XETNGHIEM95', 'XETNGHIEM83', 'XETNGHIEM91'];
  const CLS_FIRST = { 5: CLS_COMMON.concat(['XETNGHIEM89']) };   // lần đầu chưa lưu; dòng khác = CLS_COMMON
  const CLS_ROWS = new Set();   // các lựa chọn có bước "cls"
  PROFILES.forEach((p, n) => (p && p.popups || []).forEach((po) => (po.afterSteps || []).forEach((st) => { if (st.type === 'cls') CLS_ROWS.add(n); })));
  const clsAll = () => { try { return JSON.parse(GM_getValue(CLS_KEY, '') || '{}') || {}; } catch (_) { return {}; } };
  function clsValues(n) {
    const v = clsAll()[n];
    const on = Array.isArray(v) ? v : (CLS_FIRST[n] || CLS_COMMON);
    return CLS_LIST.map((x) => x[0]).filter((c) => on.includes(c));   // giữ thứ tự danh sách
  }
  function clsSave(n, codes) { const a = clsAll(); a[n] = codes; GM_setValue(CLS_KEY, JSON.stringify(a)); }
  function renderCls(n) {
    const box = menu.querySelector('#ad-cls');
    box.innerHTML = '';
    if (!CLS_ROWS.has(n)) { box.style.display = 'none'; return; }
    box.style.display = 'block';
    const el = (tag, css, txt) => { const e = document.createElement(tag); if (css) e.style.cssText = css; if (txt != null) e.textContent = txt; return e; };
    box.appendChild(el('div', 'font-weight:bold', '🧪 Chỉ định CLS (B9) – ' + PROFILES[n].name));
    const list = el('div', 'max-height:260px;overflow-y:auto;border:1px solid #d50000;background:#fffde7;padding:2px 4px;margin:2px 0');
    const cur = new Set(clsValues(n));
    const boxes = [];
    const save = () => { const codes = boxes.filter((b) => b.cb.checked).map((b) => b.c); clsSave(n, codes); };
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
    box.appendChild(list);
    const bar = el('div', '');
    const mk = (txt, fn) => { const b = el('button', btnCss() + ';margin-top:3px', txt); b.onclick = () => { fn(); save(); }; return b; };
    bar.append(mk('Chọn hết XN', () => boxes.forEach((b) => { if (b.g === 'Xét nghiệm') b.cb.checked = true; })),
               mk('Bỏ hết', () => boxes.forEach((b) => { b.cb.checked = false; })));
    box.appendChild(bar);
  }
  /* ===== 2.0.14: LỜI DẶN (#txtLOIDANBS) – cài đặt riêng từng dòng có bước "loidan" (Đơn thuốc huyết áp, Cấp thuốc sau CLS) =====
   * Chuột phải lên tên dòng → mục 📝 Lời dặn: gõ nội dung, tự lưu. Để trống = bỏ qua bước điền lời dặn. */
  const LD_KEY = 'p104.loidan.v1';
  const LD_ROWS = new Set();
  PROFILES.forEach((p, n) => (p && p.popups || []).forEach((po) => (po.afterSteps || []).forEach((st) => { if (st.type === 'loidan') LD_ROWS.add(n); })));
  const ldAll = () => { try { return JSON.parse(GM_getValue(LD_KEY, '') || '{}') || {}; } catch (_) { return {}; } };
  function ldGet(n) { const v = ldAll()[n]; return typeof v === 'string' ? v : ''; }
  function ldSave(n, txt) { const a = ldAll(); a[n] = txt; GM_setValue(LD_KEY, JSON.stringify(a)); }
  function renderLd(n) {
    const box = menu.querySelector('#ad-ld');
    box.innerHTML = '';
    if (!LD_ROWS.has(n)) { box.style.display = 'none'; return; }
    box.style.display = 'block';
    const el = (tag, css, txt) => { const e = document.createElement(tag); if (css) e.style.cssText = css; if (txt != null) e.textContent = txt; return e; };
    box.appendChild(el('div', 'font-weight:bold', '📝 Lời dặn (sau B8) – ' + PROFILES[n].name));
    const ta = el('textarea', 'width:100%;box-sizing:border-box;min-height:60px;resize:vertical;background:#fffde7;color:#d50000;border:1px solid #d50000;padding:2px 4px;font:bold 12px/1.4 Arial,sans-serif');
    ta.placeholder = 'Nội dung lời dặn – để trống = không điền';
    ta.value = ldGet(n);
    const note = el('div', 'font-size:11px;color:#795548', '');
    const show = () => { note.textContent = ta.value.trim() ? 'đã lưu – sẽ ghi đè ô Lời dặn sau B8' : '(trống – bỏ qua bước lời dặn)'; };
    ta.oninput = () => { ldSave(n, ta.value); show(); };
    ta.onkeydown = (e) => e.stopPropagation();   // gõ chữ không bị tính là phím tạm dừng / chạy tiếp
    show();
    box.append(ta, note);
  }
  // Tìm dòng dịch vụ theo MÃ trong lưới đang hiện của popup chỉ định (ô có chữ đúng bằng mã)
  function findClsRow(doc, code) {
    const want = code.toUpperCase();
    for (const tr of doc.querySelectorAll('table.ui-jqgrid-btable tr.jqgrow, table[id^="grd"] > tbody > tr[id]')) {   // 2.0.5: nhận cả lưới không có class jqGrid chuẩn
      if (!visible(tr)) continue;
      for (const td of tr.children) if ((td.textContent || '').trim().toUpperCase() === want) return tr;
    }
    return null;
  }
  // 2.0.5: ô lọc "Mã dịch vụ" (gs_MADICHVU) nằm trong khung của từng lưới (2 lưới trùng ID ô lọc → lấy theo khung lưới)
  function gridFilterInput(doc, gridId) {
    const g = doc.getElementById(gridId);
    const box = g && (g.closest('.ui-jqgrid') || doc.getElementById('gbox_' + gridId));
    return box ? box.querySelector('input[id="gs_MADICHVU"], input[name="MADICHVU"]') : null;
  }
  async function filterGrid(doc, gridId, text) {
    const inp = gridFilterInput(doc, gridId);
    if (!inp) return false;
    if (inp.value === text) return true;
    inp.focus();
    setValue(inp, text);
    const w = inp.ownerDocument.defaultView;
    ['keydown', 'keypress', 'keyup'].forEach((ty) =>
      inp.dispatchEvent(new w.KeyboardEvent(ty, { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true })));
    log('  🔎 lọc #' + gridId + ' theo mã: "' + text + '"');
    await sleep(600);
    return true;
  }
  // 2.0.6: lưới chia trang 20 dòng → chọn 300 dòng/trang ở ô dưới chân lưới (#pager_<lưới>_center … select)
  async function gridPageSize(doc, gridId, want) {
    const sel = doc.querySelector('#pager_' + gridId + '_center select') || doc.querySelector('#pager_' + gridId + ' select.ui-pg-selbox');
    if (!sel) { log('  ⚠ không thấy ô chọn số dòng/trang của lưới #' + gridId); return; }
    const opts = [...sel.options].map((o) => o.value);
    let v = opts.includes(String(want)) ? String(want) : opts.slice().sort((a, b) => Number(b) - Number(a))[0];
    if (!v) return;
    if (sel.value === v) { log('  lưới #' + gridId + ': đã là ' + v + ' dòng/trang'); return; }
    const before = doc.querySelectorAll('#' + gridId + ' tr.jqgrow').length;
    setValue(sel, v);   // jqGrid đổi số dòng/trang theo sự kiện change
    log('  lưới #' + gridId + ': chọn ' + v + ' dòng/trang' + (v !== String(want) ? ' (không có ' + want + ', lấy số lớn nhất)' : ''));
    try { await waitUntil(() => doc.querySelectorAll('#' + gridId + ' tr.jqgrow').length > before, 5000, 'lưới tải lại'); }
    catch (e) { if (stopFlag) throw e; }
    await sleep(300);
    log('  lưới #' + gridId + ': ' + doc.querySelectorAll('#' + gridId + ' tr.jqgrow').length + ' dòng');
  }
  // 2.0.7: bấm mục nằm trong menu con của thanh công cụ (vd Ký số → Tờ điều trị). Menu con chỉ hiện khi rê chuột qua
  //        tên nhóm → chờ mục CÓ trong trang (kể cả ẩn), giả lập rê chuột qua các tầng cha, rồi bấm.
  async function clickMenuItem(step) {
    const sel = step.selector;
    const el = await waitUntil(() => qsVisible(sel) || document.querySelector(sel), CONFIG.timeout * 2, sel);
    const w = el.ownerDocument.defaultView;
    const hover = (x) => ['pointerover', 'mouseover', 'mouseenter', 'pointermove', 'mousemove'].forEach((ty) =>
      x.dispatchEvent(new w.MouseEvent(ty, { bubbles: ty !== 'mouseenter', cancelable: true, view: w })));
    if (!qsVisible(sel)) {
      const chain = [];
      for (let p = el.parentElement; p && p !== el.ownerDocument.body; p = p.parentElement) {
        if (p.matches('li, .dropdown, .dropdown-submenu, .btn-group')) chain.unshift(p);
      }
      for (const p of chain) {
        hover(p);
        const a = p.querySelector(':scope > a, :scope > button');
        if (a) hover(a);
        if (p.classList.contains('dropdown-submenu') || p.classList.contains('dropdown')) p.classList.add('open');
        await sleep(150);
      }
      hover(el);
      try { await waitUntil(() => qsVisible(sel), 2000, sel + ' hiện ra'); } catch (e) { if (stopFlag) throw e; }
    }
    const vis = !!qsVisible(sel);
    const tgt = qsVisible(sel) || el;
    hover(tgt);
    clickEl(tgt);
    if (!vis) {   // vẫn ẩn → gọi thẳng lệnh bấm của trang (jQuery) cho chắc
      try { const $ = w.jQuery; if ($) $(tgt).trigger('click'); else tgt.click(); } catch (e) {}
    }
    log('  ✔ bấm ' + sel + (vis ? ' (đã mở menu con)' : ' (mục đang ẩn – bấm thẳng)') + ': "' + norm(tgt.textContent).slice(0, 40) + '"');
  }
  // 2.0.11 / P105 1.1.2: chuyển trang lưới jqGrid bằng nút ở chân lưới (first_/next_pager_<lưới>)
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
  async function runCls(step) {    const n = activeIdx;
    const codes = clsValues(n);
    if (!codes.length) throw new Error('chưa chọn dịch vụ CLS – chuột phải lên tên dòng, tick dịch vụ ở mục 🧪 Chỉ định CLS');
    const doc = await popupDoc({ discovered: true });
    const groups = [['Xét nghiệm', '#liXetNghiem > a', codes.filter((c) => !/^CDHA/i.test(c)), 'grdXetNghiem'],
                    ['CĐHA', '#liCDHA > a', codes.filter((c) => /^CDHA/i.test(c)), 'grdCDHA']];
    let ticked = 0, had = 0;
    for (const [gname, tabSel, list, gridId] of groups) {
      if (!list.length) continue;
      const tab = await waitUntil(() => qs(tabSel, doc), CONFIG.timeout, 'tab ' + gname);
      clickEl(tab);
      log('  tab ' + gname + ': chọn ' + list.length + ' dịch vụ');
      await sleep(800);
      await gridPageSize(doc, gridId, 300);   // 2.0.6
      for (const code of list) {
        const name = CLS_NAME[code] || code;
        // 2.0.6: đã mở 300 dòng/trang → tìm thẳng theo mã (bỏ ô lọc của 2.0.5 – không có tác dụng)
        // 2.0.11 / P105 1.1.2: lưới hơn 300 dòng → không thấy ở trang đang hiện thì tìm qua các trang (về trang đầu, sang trang sau tới hết)
        let tr = findClsRow(doc, code);
        if (!tr) { try { tr = await waitUntil(() => findClsRow(doc, code), 3000, name); } catch (e) { if (stopFlag) throw e; } }
        if (!tr) tr = await findClsPaged(doc, gridId, code);
        if (!tr) {
          {
            const sel = doc.getElementById(gridId === 'grdCDHA' ? 'cboNHOMCDHAID' : 'cboNHOMXETNGHIEMID');   // ghi nhóm đang chọn để dò tiếp
            if (sel) log('  [dò] nhóm đang chọn: "' + (sel.selectedIndex >= 0 ? norm(sel.options[sel.selectedIndex].text) : '') + '" – các nhóm: ' + [...sel.options].map((o) => norm(o.text)).filter(Boolean).slice(0, 15).join(' | '));
            const rows = [...doc.querySelectorAll('#' + gridId + ' tr.jqgrow')].length;
            const ps = doc.querySelector('#pager_' + gridId + '_center select');
            throw new Error('không thấy "' + name + '" (' + code + ') trong lưới ' + gname + ' (lưới có ' + rows + ' dòng, ' + (ps ? ps.value : '?') + ' dòng/trang, đã tìm hết các trang)');
          }
        }
        // 2.0.4: HIS chọn dịch vụ khi BẤM 1 LẦN vào ô dịch vụ (ô mã) – không bấm ô tick, không bao giờ bấm lần 2
        const cb = tr.querySelector('input[type=checkbox]');
        const isSel = () => (cb && cb.checked) || tr.classList.contains('ui-state-highlight') || tr.getAttribute('aria-selected') === 'true';
        if (isSel()) { had++; log('  · đã có: ' + name); continue; }
        const codeCell = [...tr.children].find((td) => (td.textContent || '').trim().toUpperCase() === code.toUpperCase()) || tr;
        clickEl(codeCell);
        await sleep(800);   // chờ HIS xử lý xong rồi mới sang dịch vụ tiếp
        if (!isSel()) { log('  ⚠ đã bấm "' + name + '", chưa thấy dấu chọn – kiểm tra lại trên lưới'); ticked++; continue; }
        ticked++;
        log('  ☑ ' + name + '  [dòng ' + tr.id + ' – lưới #' + (tr.closest('table') || {}).id + ']');
      }

    }
    log('  ✔ B9 chỉ định CLS: đã bấm ' + ticked + (had ? ', đã có sẵn ' + had : '') + ' / ' + codes.length + ' dịch vụ');
  }
  // ---- Tạm dừng / chạy tiếp bằng phím vật lý ----
  let paused = false, pauseKey = '';
  const keyDocs = new WeakSet();
  function onResumeKey(e) {
    if (!paused && !userPause) return;
    const k = CONFIG.resumeKey;
    const own = pauseKey && pauseKey !== 'Ctrl' && (e.key === pauseKey || e.code === pauseKey);
    if (!own && e.key !== k && e.code !== k) return;
    e.preventDefault(); e.stopPropagation();
    paused = false; userPause = false;
  }
  // 1.9.8: BẤM NHANH Ctrl (nhấn rồi thả trong 0,4 giây, không kèm phím / chuột khác) = tạm dừng / chạy tiếp.
  //   Giữ Ctrl, Ctrl+V, Ctrl+C, Ctrl+bấm chuột… KHÔNG tính. Ctrl trái hay phải đều được.
  //   Đang ở bước tạm dừng cài sẵn (⏸) → bấm Ctrl = chạy tiếp (như F9).
  const CTRL_TAP_MS = 400;
  let ctrlTap = null;
  function ctrlToggle() {
    if (paused) { paused = false; log('  (Ctrl) chạy tiếp'); return; }
    if (userPause) { userPause = false; return; }
    if (running) { userPause = true; log('⏸ Ctrl: tạm dừng ở bước kế tiếp…'); }
  }
  function onKeyDown(e) {
    onResumeKey(e);
    if (e.key === 'Control') { if (!e.repeat) ctrlTap = { t: Date.now(), ok: true }; }
    else if (ctrlTap) ctrlTap.ok = false;
  }
  function onKeyUp(e) {
    if (e.key !== 'Control') return;
    const c = ctrlTap; ctrlTap = null;
    if (c && c.ok && Date.now() - c.t <= CTRL_TAP_MS) ctrlToggle();
  }
  function onMouseKey() { if (ctrlTap) ctrlTap.ok = false; }
  // Nghe phím ở trang chính và mọi popup (iframe) – con trỏ đang ở khung nào cũng nhận
  function attachKeys() {
    for (const d of allDocs()) {
      if (keyDocs.has(d)) continue;
      keyDocs.add(d);
      try {
        d.addEventListener('keydown', onKeyDown, true);
        d.addEventListener('keyup', onKeyUp, true);
        d.addEventListener('mousedown', onMouseKey, true);
      } catch (_) { /* bỏ qua */ }
    }
  }
  attachKeys();
  setInterval(attachKeys, 500);

  const logLines = [];   // log không hiện trên màn hình nữa; vẫn giữ để "Copy log" và xem trong Console (F12)
  let lastLogLine = '';

  // Trạng thái hiện trên nút: idle | run | ok | err
  let stateTimer = null;
  function pauseLabel() { const k = pauseKey || CONFIG.resumeKey; return k === 'Ctrl' ? 'Ctrl' : k + '/Ctrl'; }
  function setState(st) {
    clearTimeout(stateTimer);
    const map = { idle: ['', '#ffeb3b'], run: [' ⏳', '#ffd54f'], ok: [' ✔', '#c5e1a5'],
                  err: [' ✖', '#ffccbc'], pause: [' ⏸ ' + pauseLabel(), '#c8e6c9'] };
    const [suf, bg] = map[st] || map.idle;
    panel.querySelectorAll('.ad-pbtn').forEach((el) => {
      const i = Number(el.dataset.i);
      const on = i === activeIdx && st !== 'idle';
      el.textContent = PROFILES[i].name + (on ? suf : '');
      el.style.background = on ? bg : '#ffeb3b';
      el.style.opacity = running && i !== activeIdx ? '0.5' : '1';
      el.style.cursor = running ? (i === activeIdx ? (st === 'pause' ? 'pointer' : 'progress') : 'not-allowed') : 'pointer';
    });
    try { if (typeof window.__ahdOnState === 'function') window.__ahdOnState(activeIdx, st, pauseLabel(), running); } catch (_) { /* bỏ qua */ }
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
  // 1.9.9: ô tick "Chặn tab onehealth2 khi ký CA" – nhớ lựa chọn (mặc định BẬT)
  const blobBlockBox = panel.querySelector('#ad-blobblock');
  blobBlockBox.checked = blobBlockAllowed();
  blobBlockBox.onchange = () => {
    GM_setValue('blobblock_v1', blobBlockBox.checked);
    if (!blobBlockBox.checked && blobBlockOn()) setBlobBlock(false);
    log('Chặn tab onehealth2 khi ký CA: ' + (blobBlockBox.checked ? 'BẬT' : 'TẮT'));
  };
  const autoSignBox = panel.querySelector('#ad-autosign');
  autoSignBox.checked = !!GM_getValue('autosign_v2', true);
  autoSignBox.onchange = () => {
    GM_setValue('autosign_v2', autoSignBox.checked);
    log('Tự xác nhận ký CA: ' + (autoSignBox.checked ? 'BẬT' : 'TẮT'));
  };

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
    if (logLines.length > 3000) logLines.splice(0, 1000);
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

  /* ---- 2.0.1: nhập mã bệnh CHẮC CHẮN (bước combo có "robust": true) ----
   * Chờ gợi ý tới suggestTimeout (mặc định 10 giây), nhận gợi ý ở CẢ TRÊN lẫn DƯỚI ô, chỉ nhận dòng đúng mã
   * (I10 không nhầm I10.x / I100…). Chọn lần lượt 3 cách: Enter → ↓ rồi Enter → bấm chuột vào dòng gợi ý.
   * Không được thì xoá ô, gõ lại (retry lần). "required": true → vẫn không được thì DỪNG (✖), không chạy tiếp. */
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
    if (step.robust) return runComboRobust(step, el, nameEl, hidEl, oldCode, oldName, want);   // 2.0.1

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

  async function runStep(step, popup) {
    // step.in = { id, srcMatch }: làm việc trong popup khác (không phải popup Khám)
    if (step.in) popup = await popupDoc(step.in);
    switch (step.type) {
      case 'click': {
        if (step.hoverMenu) { await clickMenuItem(step); break; }   // 2.0.7: mục nằm trong menu con (chỉ hiện khi rê chuột)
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
      case 'cls':      await runCls(step); break;   // 2.0.2: B9 chỉ định CLS theo danh sách tick ở cài đặt
      case 'loidan': {   // 2.0.14: điền Lời dặn (#txtLOIDANBS) theo nội dung ở cài đặt của dòng đang chạy; trống → bỏ qua
        const txt = ldGet(activeIdx);
        if (!txt.trim()) { log('  lời dặn: cài đặt đang trống → bỏ qua'); break; }
        const sel = step.selector || '#txtLOIDANBS';
        const find = () => { for (const d of allDocs()) { const e = d.querySelector(sel); if (e && visible(e)) return e; } return null; };
        let el = null;
        try { el = await waitUntil(find, step.timeout || 15000, sel); } catch (e) { if (stopFlag) throw e; }
        if (!el) { log('  ⚠ không thấy ô Lời dặn ' + sel + ' – bỏ qua, nhập tay nếu cần'); break; }
        el.focus(); setValue(el, txt);
        await sleep(100);
        if (el.value !== txt) { log('  ' + sel + ' bị ghi đè, điền lại'); setValue(el, txt); }
        el.style.outline = '2px solid #ff9800';
        log('  ✔ lời dặn: "' + norm(txt).slice(0, 60) + (txt.length > 60 ? '…' : '') + '"');
        break;
      }
      case 'comboMulti': {   // nhập NHIỀU mã ICD vào cùng 1 ô gợi ý (bệnh kèm theo): gõ mã → chờ gợi ý → Enter, lần lượt
        const vals = step.bp ? bpValues(activeIdx) : (step.values || []);   // 1.9.6: danh sách lấy từ cài đặt Bệnh phụ
        if (!vals.length) { log('  bệnh phụ: ' + (step.bp && bpGet(activeIdx).off ? 'đang tắt' : 'danh sách trống') + ' → bỏ qua'); break; }
        const el = await waitUntil(() => qs(step.selector, popup), CONFIG.timeout, step.selector);
        if (el.ownerDocument === document) throw new Error('Ô ' + step.selector + ' nằm ở trang chủ, không phải popup');
        const listText = () => {
          const l = step.listSelector ? qs(step.listSelector, popup) : null;
          return l ? String(l.value || l.textContent || '').toLowerCase() : '';
        };
        let ok = 0, skip = 0, fail = 0;
        for (const raw of vals) {
          if (stopFlag) throw new Error('Đã dừng');
          const code = String(raw).trim();
          if (listText().includes(code.toLowerCase())) { skip++; log('  ' + code + ': đã có trong danh sách, bỏ qua'); continue; }
          // 2.0.5: nhập chắc chắn – gợi ý đúng mã (trên/dưới ô, chờ 10 giây), lần lượt Enter → ↓ rồi Enter → bấm chuột,
          //        thử lại 1 lượt; vẫn không được → ⚠ bỏ qua mã này (bệnh phụ không dừng ✖)
          const got = () => el.value.trim().toLowerCase() !== code.toLowerCase() || listText().includes(code.toLowerCase());
          const methods = [
            ['Enter', async () => { pressEnter(el); }],
            ['↓ rồi Enter', async () => { pressKey(el, 'ArrowDown', 40); await sleep(250); pressEnter(el); }],
            ['bấm chuột vào gợi ý', async (sug) => { clickEl(sug); const a = sug.querySelector('a, td'); if (a) clickEl(a); }],
          ];
          let done = false;
          for (let k = 1; k <= 2 && !done; k++) {
            for (const [mname, act] of methods) {
              if (stopFlag) throw new Error('Đã dừng');
              setValue(el, ''); await sleep(250);
              typeInto(el, code);
              let sug = null;
              try { sug = await waitUntil(() => findSuggestionExact(el, code), step.suggestTimeout || 10000, 'gợi ý ' + code); }
              catch (e) { if (stopFlag) throw e; sug = null; }
              if (!sug) { log('  ⚠ ' + code + ' lần ' + k + ': không thấy gợi ý đúng mã'); break; }
              await act(sug);
              try { await waitUntil(got, 3000, 'nhận mã ' + code); }
              catch (e) { if (stopFlag) throw e; log('  ⚠ ' + code + ' lần ' + k + ': ' + mname + ' – ô chưa nhận'); continue; }
              ok++; done = true;
              log('  ✔ ' + code + ' (' + mname + '): "' + norm(sug.textContent).slice(0, 60) + '"');
              break;
            }
          }
          if (!done) {
            fail++;
            log('  ⚠ ' + code + ': không nhập được sau 2 lượt → xoá ô, bỏ qua mã này');
            setValue(el, '');
          }          await sleep(step.gap || 400);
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
          for (const x of popup.querySelectorAll(sel)) if (visible(x)) return x;   // 1.0.1: selector nhiều lựa chọn → lấy cái đang hiện
          return null;
        };
        let opener = null;
        if (step.open) {
          try { opener = await waitUntil(() => findVis(step.open), step.findTimeout || CONFIG.timeout * 2, step.open); }
          catch (e) { if (stopFlag || !step.fallbackPause) throw e; }
        }
        if (!opener) {   // chưa khai báo / không thấy ô giờ → tạm dừng để chỉnh tay
          if (!step.fallbackPause) throw new Error('bước timeShift chưa khai báo ô mở bảng giờ');
          log('  ⚠ ' + (step.open ? 'không thấy ' + step.open : 'chưa có mã ô giờ') + ' → tạm dừng để bạn chỉnh tay');
          await runStep({ type: 'pause', message: step.fallbackPause }, popup);
          break;
        }
        log('  bấm ' + step.open + ' (mở bảng chọn thời gian)');
        clickEl(opener);
        const timeInput = await waitUntil(() => findVis(step.timeInput) || qsVisible(step.timeInput), 5000, 'ô giờ trong bảng chọn thời gian');
        const old = String(timeInput.value || '').trim();
        const m = /^(\d{1,2}):(\d{2})(?::(\d{2}))?/.exec(old);
        let h, mi, sec = null;
        // 1.0.4: giờ HIS. base "his" = giờ trong ô của bảng chọn (HIS đưa giờ HIS vào); "hisClock" = hisClockNow()
        let hisNow = null;
        if (step.base === 'hisClock' || (step.base === 'his' && !m)) {
          hisNow = await hisClockNow();
          h = hisNow.getHours(); mi = hisNow.getMinutes();
          sec = m && m[3] != null ? hisNow.getSeconds() : (m ? null : hisNow.getSeconds());
        } else if (m) {
          h = +m[1]; mi = +m[2]; sec = m[3] != null ? +m[3] : null;
          if (step.base === 'his') { log('  dùng giờ HIS trong bảng chọn: ' + old); if (step.learn) hisOffsetLearn(h, mi, sec); }
        } else {
          hisNow = await hisClockNow(); h = hisNow.getHours(); mi = hisNow.getMinutes(); sec = hisNow.getSeconds();
          log('  (không đọc được giờ trong ô → dùng giờ HIS)');
        }
        // 1.9.6: cộng phút + giây (addSeconds); ô không có giây thì cộng noSecMinutes phút (nếu có khai báo)
        const p2 = (x) => String(x).padStart(2, '0');
        let out, addTxt;
        if (step.random) {   // 1.0.1: random từ giờ hiện tại + minAdd phút đến TRƯỚC mốc (caps: mốc đầu tiên có "before" > giờ hiện tại, cuối cùng là mốc mặc định)
          const R = step.random, n = hisNow || await hisClockNow();   // 1.0.4: giờ HIS
          const nowS = n.getHours() * 3600 + n.getMinutes() * 60 + n.getSeconds();
          const toS = (x) => { const a = String(x).split(':'); return (+a[0]) * 3600 + (+a[1] || 0) * 60; };
          const capT = ((R.caps || []).find((c) => !c.before || nowS < toS(c.before)) || {}).cap;
          const withSec = m ? m[3] != null : true;                       // giữ kiểu có/không có giây như ô đang hiện
          const hi = capT ? toS(capT) - (withSec ? 1 : 60) : -1;          // "trước" mốc
          let lo = nowS + (R.minAdd || 0) * 60;
          if (!withSec) lo = Math.ceil(lo / 60) * 60;
          if (!capT || lo > hi) {
            log('  ⚠ giờ hiện tại +' + (R.minAdd || 0) + ' phút đã chạm mốc ' + (capT || '?') + ' → KHÔNG đổi giờ, tạm dừng để bạn chỉnh tay');
            await runStep({ type: 'pause', message: step.fallbackPause || 'chỉnh giờ tay' }, popup);
            break;
          }
          const pick = withSec ? lo + Math.floor(Math.random() * (hi - lo + 1))
                               : (lo / 60 + Math.floor(Math.random() * (Math.floor(hi / 60) - lo / 60 + 1))) * 60;
          out = p2(Math.floor(pick / 3600)) + ':' + p2(Math.floor(pick / 60) % 60) + (withSec ? ':' + p2(pick % 60) : '');
          addTxt = 'random ' + p2(n.getHours()) + ':' + p2(n.getMinutes()) + ' +' + (R.minAdd || 0) + ' phút → trước ' + capT;
        } else if (sec != null) {
          const tot = h * 3600 + mi * 60 + sec + (step.addMinutes || 0) * 60 + (step.addSeconds || 0);
          addTxt = (step.addMinutes || 0) + ' phút' + (step.addSeconds ? ' ' + step.addSeconds + ' giây' : '');
          if (tot >= 86400) { log('  ⚠ cộng ' + addTxt + ' sẽ qua nửa đêm → KHÔNG đổi giờ, bạn chỉnh tay'); break; }
          out = p2(Math.floor(tot / 3600)) + ':' + p2(Math.floor(tot / 60) % 60) + ':' + p2(tot % 60);
        } else {
          const addM = step.addSeconds && step.noSecMinutes != null ? step.noSecMinutes : (step.addMinutes || 0);
          addTxt = addM + ' phút' + (step.addSeconds && step.noSecMinutes != null ? ' (ô không có giây)' : '');
          const total = h * 60 + mi + addM;
          if (total >= 24 * 60) { log('  ⚠ cộng ' + addTxt + ' sẽ qua nửa đêm → KHÔNG đổi giờ, bạn chỉnh tay'); break; }
          out = p2(Math.floor(total / 60)) + ':' + p2(total % 60);
        }
        timeInput.focus();
        setValue(timeInput, out);
        timeInput.dispatchEvent(new (timeInput.ownerDocument.defaultView.KeyboardEvent)('keyup', { key: '0', bubbles: true }));
        await sleep(150);
        log('  giờ: "' + old + '" → "' + timeInput.value + '" (+' + addTxt + ')');
        const done = step.doneSelector ? qsVisible(step.doneSelector) : null;
        if (done) { clickEl(done); log('  bấm nút Xong của bảng chọn thời gian'); await sleep(200); }
        else if (step.doneSelector) { log('  (không thấy nút Xong; bảng chọn thời gian vẫn mở)'); }
        if (step.verify) {   // 1.0.1: ô kết quả (vd #txtTHOIGIANRAVIEN) phải có giờ mới, chưa có → tạm dừng
          await sleep(300);
          const vEl = step.in ? qs(step.verify, popup) : qs(step.verify);
          const got = vEl ? String(vEl.value || '').trim() : '';
          if (vEl && got.includes(out.slice(0, 5))) log('  ✔ ' + step.verify + ' = "' + got + '"');
          else if (vEl && !vEl.disabled) {
            // 1.0.4: Xong không ăn → ghi thẳng giờ mới vào ô (giữ phần ngày đang có), kiểm tra lại
            log('  ⚠ ' + step.verify + ' chưa nhận giờ mới (đang "' + got + '", cần ' + out + ') → ghi thẳng vào ô');
            const tRe = /\d{1,2}:\d{2}(?::\d{2})?/;
            const keepSec = (tRe.exec(got) || [''])[0].split(':').length === 3;
            const t = keepSec ? (out.length === 5 ? out + ':00' : out) : out.slice(0, 5);
            let nv;
            if (tRe.test(got)) nv = got.replace(tRe, t);
            else { const d = hisNow || new Date(); nv = p2(d.getDate()) + '/' + p2(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + t; }
            setValue(vEl, nv);
            try { const jq = vEl.ownerDocument.defaultView.jQuery; if (jq) jq(vEl).trigger('change'); } catch (_) { /* bỏ qua */ }
            await sleep(300);
            const got2 = String(vEl.value || '').trim();
            if (got2.includes(out.slice(0, 5))) log('  ✔ ghi thẳng: ' + step.verify + ' = "' + got2 + '"');
            else {
              log('  ⚠ ghi thẳng không được (đang "' + got2 + '") → tạm dừng để bạn chỉnh tay');
              await runStep({ type: 'pause', message: step.fallbackPause || ('kiểm tra ' + step.verify) }, popup);
            }
          } else {
            log('  ⚠ ' + step.verify + (vEl ? ' đang bị khoá' : ' không thấy') + ' → tạm dừng để bạn chỉnh tay');
            await runStep({ type: 'pause', message: step.fallbackPause || ('kiểm tra ' + step.verify) }, popup);
          }
        }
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
            if (!waitingLogin) { waitingLogin = true; log('  ⏳ Chưa đăng nhập CA → chờ bạn đăng nhập (script không tự nhập mật khẩu/PIN)…'); }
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
          log('  ' + (step.noClick ? '⚠ chưa thấy thông báo lưu trong ' + Math.round((step.timeout || 8000) / 1000) + ' giây – kiểm tra lại phiếu' : 'không thấy hộp thoại xác nhận trong ' + Math.round((step.timeout || 8000) / 1000) + ' giây → đi tiếp'));
          break;
        }
        if (step.noClick) {   // chỉ CHỜ HIS báo lưu xong, KHÔNG bấm OK (bạn tự bấm)
          if (!b) log('  ✔ đã có thông báo lưu (bộ tự xác nhận đã bấm OK)');
          else log('  ✔ HIS đã hiện thông báo lưu: "' + norm((b.closest('.alertify, .ajs-dialog, .ajs-modal, [role=dialog]') || b.parentElement || b).textContent).slice(0, 80) + '" – bạn tự bấm OK và đóng phiếu');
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
      case 'closeCa': {   // 2.0.13: đóng khung CA còn nằm trên trang HIS sau khi ký (tìm khung chứa nút Ký rồi bấm X của khung)
        const closeOf = (n) => {   // nút X của khung (jBox / jQuery UI dialog / bootstrap modal) bọc phần tử n
          for (let el = n; el; ) {
            const box = el.closest && el.closest('.jBox-wrapper, [id^="jBoxID"], .ui-dialog, .modal');
            if (box) {
              const b = [...box.querySelectorAll('.jBox-closeButton, .ui-dialog-titlebar-close, [data-dismiss="modal"], .modal-header .close')].find(visible);
              if (b) return b;
            }
            let fe = null; try { fe = el.ownerDocument.defaultView.frameElement; } catch (_) {}
            el = fe;   // không thấy trong tài liệu này → lên khung iframe chứa nó
          }
          return null;
        };
        const find = () => {
          for (const d of allDocs()) {
            const k = d.querySelector(step.selector || '#btnKyCa');
            if (k) { const b = closeOf(k); if (b) return b; }
          }
          const f = findPopup({ id: 'divCALOGINifmView', srcMatch: 'CA_LOGIN_FORM' });
          return f ? closeOf(f) : null;
        };
        let btn = null;
        try { btn = await waitUntil(find, step.timeout || 3000, 'khung CA'); } catch (e) { if (stopFlag) throw e; }
        if (!btn) { log('  khung CA đã đóng sẵn (hoặc không thấy nút X) → bỏ qua'); break; }
        log('  bấm nút X đóng khung CA');
        clickEl(btn);
        await sleep(800);
        if (find()) log('  ⚠ đã bấm X nhưng khung CA vẫn còn → kiểm tra bằng mắt');
        else log('  ✔ đã đóng khung CA');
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
        log('  ⏸ TẠM DỪNG' + (step.message ? ': ' + step.message : '') + ' → bấm phím ' + key + ' hoặc bấm nhanh Ctrl (hoặc bấm nút ' + PANEL_LABEL + ') để chạy tiếp');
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
      case 'xnRead': {   // 2.0.17: đọc kết quả xét nghiệm ở trang chủ (tab Xét nghiệm)
        xnText = '';
        const bo = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toUpperCase();
        const tab = await waitUntil(() => qsVisible(step.tab) || qs(step.tab), CONFIG.timeout, step.tab);
        clickEl(tab);
        const list = await waitUntil(() => qs('#' + step.listGrid), CONFIG.timeout, '#' + step.listGrid);
        const doc = list.ownerDocument;
        await waitUntil(() => list.querySelector('tr.jqgrow'), 15000, 'danh sách phiếu xét nghiệm (bệnh nhân chưa có xét nghiệm?)')
          .catch((e) => { if (stopFlag) throw e; });
        const rows = Array.from(list.querySelectorAll('tr.jqgrow'));
        log('  thấy ' + rows.length + ' phiếu xét nghiệm');
        // cột theo tên (jqGrid: td có aria-describedby="<lưới>_<TÊN CỘT>"; dự phòng: vị trí tiêu đề cột)
        const cell = (tr, grid, col) => {
          let td = tr.querySelector('td[aria-describedby="' + grid + '_' + col + '"]');
          if (!td) { const th = doc.getElementById(grid + '_' + col); if (th) td = tr.children[Array.from(th.parentElement.children).indexOf(th)]; }
          return td ? String(td.textContent).replace(/\s+/g, ' ').trim() : '';
        };
        const found = {}, pri = {};
        const readResults = () => {
          const g = doc.getElementById(step.resultGrid);
          if (!g) return 0;
          let n = 0;
          g.querySelectorAll('tr.jqgrow').forEach((tr) => {
            const ten = cell(tr, step.resultGrid, 'TENDICHVU'), kq = cell(tr, step.resultGrid, 'GIATRI_KETQUA');
            if (!ten || !kq) return;
            const T = bo(ten);
            if (/NUOC TIEU/.test(T)) return;   // bỏ xét nghiệm nước tiểu (Glucose niệu…)
            const p = /MAU|DINH LUONG|DO HOAT DO/.test(T) ? 2 : 1;   // ưu tiên dòng xét nghiệm máu
            for (const [lab, re] of XN_LAY) {
              if (!re.test(T)) continue;
              if (found[lab] == null || pri[lab] < p) { found[lab] = kq; pri[lab] = p; n++; log('  ' + lab + ' = ' + kq + '  (' + ten + ')'); }
              break;
            }
          });
          return n;
        };
        const snap = () => { const g = doc.getElementById(step.resultGrid); return g ? g.textContent.length + ':' + g.querySelectorAll('tr.jqgrow').length : ''; };
        let opened = false;
        for (let i = 0; i < rows.length; i++) {
          const tr = rows[i];
          const before = snap();
          const cb = tr.querySelector('input.cbox, input[type=checkbox]');
          const sel = tr.classList.contains('ui-state-highlight') || tr.getAttribute('aria-selected') === 'true';
          if (cb) { if (!cb.checked) clickEl(cb); }
          else if (!sel || rows.length > 1) clickEl(tr.querySelector('td:nth-of-type(7)') || tr.querySelector('td:not([style*="display: none"])') || tr);
          log('  chọn phiếu ' + (i + 1) + '/' + rows.length);
          if (!opened) { const t2 = qs(step.resultTab); if (t2) { clickEl(t2); opened = true; } }
          try { await waitUntil(() => snap() !== before && doc.querySelector('#' + step.resultGrid + ' tr.jqgrow'), 4000, 'kết quả phiếu ' + (i + 1)); }
          catch (e) { if (stopFlag) throw e; }
          await sleep(500);
          readResults();
          if (XN_LAY.every(([lab]) => pri[lab] === 2)) break;
        }
        if (!rows.length) { const t2 = qs(step.resultTab); if (t2) clickEl(t2); await sleep(1500); readResults(); }
        xnText = XN_LAY.filter(([lab]) => found[lab] != null).map(([lab]) => lab + ': ' + found[lab]).join(XN_NOI);
        const thieu = XN_LAY.filter(([lab]) => found[lab] == null).map(([lab]) => lab);
        log(xnText ? '  ✔ kết quả: ' + xnText : '  ⚠ không thấy kết quả xét nghiệm nào cần lấy → bỏ qua ghi Tóm tắt KQ CLS');
        if (xnText && thieu.length) log('  (không có: ' + thieu.join(', ') + ')');
        break;
      }
      case 'xnWrite': {   // 2.0.17: mở popup Khám → ghi Tóm tắt kết quả CLS → Lưu & Đóng
        if (!xnText) { log('  không có kết quả xét nghiệm → bỏ qua'); break; }
        if (!findPopup(KHAM_POPUP)) {
          const op = await waitUntil(() => qs(KHAM.open.selector), CONFIG.timeout, 'nút mở popup Khám ' + KHAM.open.selector);
          log('  bấm mở popup Khám: ' + KHAM.open.selector);
          clickEl(op);
          try { const c = await waitUntil(() => visibleConfirm(KHAM.openConfirm.selector), 1200, 'nút xác nhận'); clickEl(c); log('  bấm xác nhận mở popup'); }
          catch (e) { if (stopFlag) throw e; }
        } else log('  popup Khám đang mở sẵn');
        const pd = await popupDoc(KHAM_POPUP);
        const el = await waitUntil(() => pd.querySelector(step.selector), CONFIG.timeout, step.selector);
        await sleep(1500);   // chờ HIS điền xong dữ liệu cũ vào popup rồi mới ghi
        const cu = String(el.value || '').trim();
        const moi = step.overwrite || !cu ? xnText : cu + XN_NOI + xnText;
        el.focus(); setValue(el, moi);
        await sleep(300);
        if (el.value !== moi) { log('  ô bị ghi đè lại → ghi lần nữa'); setValue(el, moi); }
        el.style.outline = '2px solid #ff9800';
        log('  ' + step.selector + ': "' + cu.slice(0, 60) + '" → "' + el.value + '"');
        const save = await waitUntil(() => pd.querySelector('#btnLuuDong') || byText(CONFIG.saveCloseTexts, pd.body), CONFIG.timeout, 'nút Lưu & Đóng');
        log('  bấm Lưu & Đóng');
        clickEl(save);
        try { await waitUntil(() => !findPopup(KHAM_POPUP), 12000, 'popup Khám đóng'); log('  ✔ đã lưu, popup Khám đã đóng'); }
        catch (e) { if (stopFlag) throw e; throw new Error('popup Khám chưa đóng sau Lưu & Đóng – kiểm tra lại rồi chạy tiếp'); }
        await sleep(1000);
        break;
      }
      case 'wait':     await waitMs(step.ms || 500); break;   // 1.9.8: dừng / tạm dừng được giữa chừng
      case 'blockTabs': {   // 1.9.9: bật / tắt chặn tab onehealth2 /api/dreport-his/ bật ra khi ký CA
        if (step.on && !blobBlockAllowed()) { log('  (ô "Chặn tab onehealth2 khi ký CA" đang tắt → không chặn)'); break; }
        setBlobBlock(!!step.on);
        log(step.on ? '  🚫 BẬT chặn tab onehealth2 (/api/dreport-his/) khi ký CA – sẽ tắt trước B15 để in phiếu chỉ định'
                    : '  🚫 TẮT chặn tab onehealth2');
        break;
      }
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
    }
    return out;
  }
  const findPopup = (cfg) => findPopups(cfg).filter(visible).pop() || null;

  async function runPopup(cfg) {
    log('▶ Popup ' + cfg.id);

    // Ghi nhớ nội dung popup của lần mở trước để nhận ra khi nào đã chuyển sang bệnh nhân mới
    let prevDoc = null, prevMabn = '';
    try {
      const old = findPopups(cfg).pop();
      if (old && old.tagName === 'IFRAME' && old.contentDocument) {
        prevDoc = old.contentDocument;
        prevMabn = ((prevDoc.querySelector('#txtMABENHNHAN') || {}).value || '').trim();
      }
    } catch (_) { /* bỏ qua */ }

    if (cfg.open) {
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
    }, CONFIG.timeout, 'popup #' + cfg.id + ' (popup không mở: kiểm tra đã chọn bệnh nhân chưa / popup cũ đã đóng chưa / có hộp thoại cảnh báo không)');
    log('  thấy popup #' + cfg.id);
    // Popup dạng iframe → làm việc trong document của iframe
    const waitStart = Date.now();
    // "Mới" = nội dung của bệnh nhân hiện tại, không phải nội dung cũ của lần mở trước
    const isFresh = (d) => {
      const mabn = ((d.querySelector('#txtMABENHNHAN') || {}).value || '').trim();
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
      }, CONFIG.timeout * 2, 'nội dung popup (iframe) tải xong');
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

    // chờ popup đóng hẳn
    await waitUntil(() => !findPopup(cfg), 8000, 'đóng popup')
      .catch(() => log('  (popup chưa đóng hẳn, bỏ qua)'));
    log('✔ Xong ' + cfg.id);
    // bản 1.9.1: các bước chạy SAU KHI popup đã đóng (ví dụ mở menu In ở trang chủ)
    for (const st of cfg.endSteps || []) {
      if (stopFlag) throw new Error('Đã dừng');
      if (st.disabled) { log('  (đang tắt) bỏ qua bước ' + (st.label || st.type)); continue; }
      log('  ' + (st.label ? '[' + st.label + '] ' : 'cuối: ') + st.type + ' ' + (st.selector || st.text || ''));
      await runStep(st, document);
      await sleep(CONFIG.stepDelay);
    }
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
    running = true; stopFlag = false; cancelFlag = false;   // 2.0.2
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
      hadError = true; if (!cancelFlag) { log('✖ ' + e.message); diagnose(); }   // 2.0.2: huỷ bỏ → không báo lỗi
    } finally {
      running = false; stopAutoConfirm();
      userPause = false;   // 1.9.8
      if (blobBlockOn()) { setBlobBlock(false); log('🚫 TẮT chặn tab onehealth2 (lựa chọn kết thúc / lỗi / dừng)'); }   // 1.9.9
      setState(cancelFlag ? 'idle' : stopFlag || hadError ? 'err' : 'ok');   // 2.0.2: huỷ bỏ → nút về `▶ tên`
      if (cancelFlag) { log('■ Đã huỷ bỏ. Bấm lại dòng này = chạy lại từ đầu (khoá chéo vẫn tính từ lần bấm đầu).'); heldPrints.length = 0; paused = false; userPause = false; }
      holdPrint = false;
    }
  }

  async function runAll() {
    if (running) return;
    const bad = validatePanel();
    if (bad) { log('✖ ' + bad + ' → chưa chạy'); setState('err'); menu.style.display = 'block'; placeMenu(); return; }
    running = true; stopFlag = false; cancelFlag = false;   // 2.0.2
    let hadError = false;
    setState('run');
    holdPrint = true; heldPrints.length = 0;   // trong lúc chạy: phiếu in được giữ lại cho B14
    startAutoConfirm();
    try {
      for (const cfg of CONFIG.popups) {
        if (stopFlag) break;
        try { await runPopup(cfg); }
        catch (e) { hadError = true; if (!cancelFlag) { log('✖ ' + cfg.id + ': ' + e.message); diagnose(); } if (stopFlag) break; }
        await sleep(CONFIG.popupDelay);
      }
      log(stopFlag ? '■ Đã dừng.' : '=== Hoàn tất ===');
    } finally {
      running = false; stopAutoConfirm();
      userPause = false;   // 1.9.8
      if (blobBlockOn()) { setBlobBlock(false); log('🚫 TẮT chặn tab onehealth2 (lựa chọn kết thúc / lỗi / dừng)'); }   // 1.9.9
      setState(cancelFlag ? 'idle' : stopFlag || hadError ? 'err' : 'ok');   // 2.0.2: huỷ bỏ → nút về `▶ tên`
      if (cancelFlag) { log('■ Đã huỷ bỏ. Bấm lại dòng này = chạy lại từ đầu (khoá chéo vẫn tính từ lần bấm đầu).'); heldPrints.length = 0; paused = false; userPause = false; }
      holdPrint = false;
      if (heldPrints.length) {   // B14 không chạy (lỗi/dừng/tắt) → không để mất phiếu
        log('🖨 còn ' + heldPrints.length + ' phiếu chưa in (B14 không chạy) → in luôn');
        while (heldPrints.length) enqueuePrint(heldPrints.shift());
      }
    }
  }

  /* 2.0.2: ⏹ HUỶ BỎ – dừng ngay (kể cả đang ⏸ / tạm dừng Ctrl / chờ ký CA), dọn trạng thái, nút về "▶ tên".
   * Khoá chéo 75 giây GIỮ NGUYÊN (tính từ lần đầu bấm). Bấm lại dòng đó = chạy lại từ đầu.
   * Không hoàn tác được việc đã làm trên HIS (đã điền / đã tick / đã ký). */
  let cancelFlag = false;
  function cancelRun() {
    if (!running) { setState('idle'); log('⏹ Không có lượt nào đang chạy'); return; }
    cancelFlag = true; stopFlag = true;
    heldPrints.length = 0;
    log('⏹ Huỷ bỏ – đang dừng…');
  }
  panel.querySelector('#ad-stop').onclick = cancelRun;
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
  // 1.9.9: cờ chặn tab onehealth2 khi ký CA – đoạn móc trong trang (mọi khung) đọc thuộc tính này ở trang chính
  function blobBlockAllowed() { return !!GM_getValue('blobblock_v1', true); }
  function blobBlockOn() { return document.documentElement.getAttribute(ATTR.blob) === '1'; }
  function setBlobBlock(on) { document.documentElement.setAttribute(ATTR.blob, on ? '1' : '0'); }
  setBlobBlock(false);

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
    // 1.9.9: chặn tab onehealth2.vncare.vn/api/dreport-his/… (bật ra khi ký CA) khi trang chính bật cờ data-<NS>-blobblock="1"
    var blobOn = function () { return topDoc.documentElement.getAttribute('data-' + NS + '-blobblock') === '1'; };
    var isBlob = function (u) { return /^blob:/i.test(String(u || '')); };
    var isOH = function (u) { return /^https?:\/\/onehealth2\.vncare\.vn\/api\/dreport-his\//i.test(String(u || '')); };
    var blocked = function (u) { return isOH(u) && blobOn(); };
    var tellBlock = function (how) { send({ log: '🚫 chặn tab onehealth2 khi ký CA (' + how + ')' }); };
    // Cửa sổ "chết": mã HIS gọi focus()/print()/close() không bị lỗi, không mở gì
    function deadWin() {
      var noop = function () {};
      var loc = { assign: noop, replace: noop, reload: noop, toString: function () { return ''; } };
      Object.defineProperty(loc, 'href', { get: function () { return ''; }, set: noop });
      var w = { closed: false, opener: window, focus: noop, blur: noop, close: function () { w.closed = true; }, postMessage: noop, print: noop,
                addEventListener: noop, removeEventListener: noop,
                document: { open: noop, write: noop, writeln: noop, close: noop, body: null } };
      Object.defineProperty(w, 'location', { get: function () { return loc; }, set: noop });
      return w;
    }

    // Cửa sổ giả: mã HIS gọi focus()/close()/gán location... không bị lỗi
    function stub(name, feat) {
      var real = null;
      var getReal = function (u) { if (!real) real = origOpen.call(window, u || '', name || '_blank', feat); return real; };
      var go = function (u) {
        var a = abs(u);
        if (blocked(a)) { tellBlock('mở tab trống rồi gán địa chỉ'); if (real) { try { real.close(); } catch (e) {} } return; }   // 1.9.9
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
      if (blocked(a)) { tellBlock('window.open'); return deadWin(); }   // 1.9.9: không mở tab
      send({ log: 'window.open → ' + (a ? (isBlob(a) ? 'blob:' : host(a)) : '(trống)') });
      if (printable(a)) { send({ url: a }); return stub(name, feat); }
      if (!a && (cfg().on || blobOn())) return stub(name, feat);   // URL trống: chờ trang gán địa chỉ sau
      return origOpen.apply(window, arguments);
    };

    // 1.9.9: liên kết onehealth2 mở tab mới bằng a.click() (kể cả liên kết không gắn vào trang)
    var origAClick = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () {
      var a = abs(this.getAttribute('href'));
      if (blocked(a) && (this.target === '_blank' || !this.hasAttribute('download'))) { tellBlock('liên kết'); return; }
      return origAClick.apply(this, arguments);
    };

    // Liên kết mở tab PDF
    document.addEventListener('click', function (e) {
      var el = e.target && e.target.closest ? e.target.closest('a[href]') : null;
      if (!el) return;
      var a = abs(el.getAttribute('href'));
      if (blocked(a) && (el.target === '_blank' || !el.hasAttribute('download'))) {   // 1.9.9
        e.preventDefault(); e.stopPropagation(); tellBlock('liên kết'); return;
      }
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
    // 1.9.9: form mở tab onehealth2 /api/dreport-his/ lúc đang chặn → bỏ
    var formBlocked = function (f) {
      var t = (f.getAttribute('target') || '').trim();
      if (!t || /^_(self|parent|top)$/i.test(t)) return false;
      if (t !== '_blank' && document.querySelector('iframe[name="' + t + '"], frame[name="' + t + '"]')) return false;
      return blocked(abs(f.getAttribute('action') || location.href));
    };
    var origSubmit = HTMLFormElement.prototype.submit;
    HTMLFormElement.prototype.submit = function () {
      if (formBlocked(this)) { tellBlock('form'); return; }
      var r = formReq(this);
      if (r) { r.log = 'chặn form mở tab → ' + host(r.url); send(r); return; }
      return origSubmit.apply(this, arguments);
    };
    document.addEventListener('submit', function (e) {
      if (formBlocked(e.target)) { e.preventDefault(); e.stopPropagation(); tellBlock('form'); return; }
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
  setInterval(scanFrames, 300);   // iframe mới / iframe tải trang mới → chèn lại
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

  // Khoá chéo (2.0.0): đọc lần bấm đầu gần nhất trong nhóm LOCK_GROUP (lưu GM → tải lại trang vẫn giữ)
  function xlockRec() { try { return JSON.parse(GM_getValue(XLOCK_KEY, '') || 'null'); } catch (_) { return null; } }
  function lockLeft(i) {
    if (!LOCK_GROUP.includes(i)) return 0;
    const r = xlockRec();
    if (!r || !LOCK_GROUP.includes(r.idx) || r.idx === i || typeof r.at !== 'number') return 0;
    const left = r.at + LOCK_MS - Date.now();
    return left > 0 && left <= LOCK_MS ? left : 0;   // đồng hồ máy bị chỉnh lùi → không khoá quá 75 giây
  }

  // ===== Cầu nối cho thanh KSK Auto (hàng Lựa chọn 2–6) =====
  window.__ahd = {
    names: PROFILES.map((p) => p.name),
    mau(i) {   // bản 1.7.0: Mẫu chỉ định CLS của lựa chọn i, đọc từ bước B10 (#\\3N > td...) → 'MN'
      return '';   // 2.0.2: bỏ chữ M1–M4 cạnh nút ⏹
      const p = PROFILES[i]; if (!p) return '';
      for (const v of p.popups || []) for (const s of (v.afterSteps || [])) {
        if (s.label !== 'B10' || s.disabled) continue;
        const m = /^#\\3(\d)\s/.exec(s.selector || '');
        if (m) return 'M' + m[1];
      }
      return '';
    },
    run(i) {
      if (window.__ahdLocked) { log('🔒 Panel đang khoá – nhập mật khẩu'); return; }
      if (paused || userPause) {
        if (i === activeIdx) { paused = false; userPause = false; }
        else log('⚠ Đang tạm dừng ở "' + PROFILES[activeIdx].name + '" → bấm lại hàng đó, ' + CONFIG.resumeKey + ' hoặc bấm nhanh Ctrl để chạy tiếp');
        return;
      }
      if (running) { log('⚠ Đang chạy "' + PROFILES[activeIdx].name + '" – chờ xong hoặc bấm ⏹'); return; }
      const left = lockLeft(i);   // 2.0.0: khoá chéo 75 giây
      if (left > 0) {
        const r = xlockRec();
        log('🔒 "' + PROFILES[i].name + '" đang bị khoá chéo, còn ' + Math.ceil(left / 1000) + ' giây' + (r && PROFILES[r.idx] ? ' (đã bấm "' + PROFILES[r.idx].name + '")' : ''));
        return;
      }
      if (LOCK_GROUP.includes(i)) {   // 2.0.0: giờ khoá tính từ lần ĐẦU bấm dòng này – bấm lại trong 75 giây thì giữ nguyên
        const r = xlockRec();
        const keep = r && r.idx === i && typeof r.at === 'number' && Date.now() - r.at < LOCK_MS && Date.now() >= r.at;
        if (keep) log('  (khoá chéo vẫn tính từ lần bấm đầu, còn ' + Math.ceil((r.at + LOCK_MS - Date.now()) / 1000) + ' giây)');
        else GM_setValue(XLOCK_KEY, JSON.stringify({ idx: i, at: Date.now() }));
      }
      activeIdx = i;
      PANEL_LABEL = PROFILES[i].name;
      CONFIG.popups = PROFILES[i].popups;
      CONFIG.print.enabled = false;   // bản 1.0.1: TẮT toàn bộ tự in – in bằng tay (bước print sẽ tự bỏ qua)
      syncPrintAttr();
      log('▶ Chạy: ' + PROFILES[i].name);
      ((PROFILES[i].smart || PROFILES[i].home) ? runSmart(PROFILES[i]) : runAll()).finally(() => { CONFIG.print.enabled = false; syncPrintAttr(); });
    },
    stop() { cancelRun(); },   // 2.0.2: ⏹ = Huỷ bỏ
    bpCount(n) { return n in BP_DEF ? bpValues(n).length : -1; },
    bpBadges,
    resume() { if (paused || userPause) { paused = false; userPause = false; log('  (F9 từ cửa sổ nổi)'); } },
    lockLeft,                          // 2.0.0: số ms còn bị khoá chéo của lựa chọn i (0 = không khoá)
    onKeyDown, onKeyUp, onMouseKey,    // 1.9.8: phím F9 / bấm nhanh Ctrl từ cửa sổ nổi
    openMenu(anchor, idx) {   // bảng cài đặt chung: tự xác nhận CA, tự in, cân nặng/HA, Dừng, Copy log (+ Bệnh phụ của dòng idx – 1.9.6)
      if (menu.style.display !== 'none' && menuIdx === idx) { menu.style.display = 'none'; return; }
      menuIdx = idx; renderBp(idx); renderCls(idx); renderLd(idx);   // 2.0.2: + Chỉ định CLS; 2.0.14: + Lời dặn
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

