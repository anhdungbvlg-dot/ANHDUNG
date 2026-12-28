const {chromium}=require('playwright'),fs=require('fs');
const src=fs.readFileSync('/home/user/anhdungbvlg-dot/anhdung/KKB.user.js','utf8');
const KB='https://bvbacgiang.vncare.vn/vnpthis/main/manager.jsp?func=../ngoaitru/NGT02K001_KB_MHC_vs2';
const NUT=['btnKyCa','btnSaveCA','btnConfirm','toolbarIdbtnKySO','btnKySo','btnLuu','btnKySoLuu','btnXutri','btnThuoc','btnKham'];
const body='<!doctype html><body>'+NUT.map(i=>`<button id="${i}">${i}</button>`).join('')+'<ul><li id="toolbarIdgroup_2_6_CA"><a href="javascript:void 0">Ky to</a></li></ul><table id="grdDSBenhNhan" class="ui-jqgrid-btable"><tr class="jqgrow" id="1" aria-selected="true"><td aria-describedby="grdDSBenhNhan_KHAMBENHID">9</td><td aria-describedby="grdDSBenhNhan_TENBENHNHAN">NGUYEN GIA A</td><td aria-describedby="grdDSBenhNhan_MABENHNHAN">BN001</td></tr></table><iframe id="divCALOGINifmView" src="manager.jsp?func=CA_LOGIN_FORM"></iframe></body>';
(async()=>{const b=await chromium.launch();
 await Promise.all([['bang dong',{},0],['bang mo, da nhap mat khau CA',{},1],['da bat ca 3 phan KSK',{'ksk.bat.v1':JSON.stringify({tn:1,xe:1,cd:1})},1]].filter((_,i)=>i===+process.argv[2]).map(async([ten,st,mo])=>{
  const c=await b.newContext({timezoneId:'Asia/Ho_Chi_Minh',viewport:{width:1500,height:850}}),p=await c.newPage(),loi=[],hoi=[];p.on('pageerror',e=>loi.push(e.message.slice(0,120)));p.on('dialog',x=>{hoi.push(x.message().slice(0,80));x.dismiss()});
  await c.route('**/*',r=>{const u=r.request().url();r.request().resourceType()==='document'?r.fulfill({contentType:'text/html; charset=utf-8',body:u.includes('CA_LOGIN')?'<!doctype html><body><input id="username"><input type="password" id="pw" value="123"><button id="btnConfirm" onclick="top.BAM.push(\'CA btnConfirm\')">Ky</button></body>':body}):r.abort()});
  await p.clock.install({time:new Date('2026-12-28T16:05:00+07:00')});
  await p.addInitScript(st=>{if(top!==self)return;const M=window.__M=st;window.GM_getValue=(k,x)=>k in M?M[k]:x;window.GM_setValue=(k,v)=>{M[k]=v};window.GM_deleteValue=k=>{delete M[k]};window.GM_listValues=()=>Object.keys(M);window.GM_addStyle=()=>{};window.unsafeWindow=window;window.GM_xmlhttpRequest=()=>{};window.BAM=[];try{sessionStorage.setItem('hisad.ca.pwd.session','x')}catch(_){}
   document.addEventListener('click',e=>{const n=e.target.closest&&e.target.closest('button[id],li[id]');if(n&&!n.closest('#hisad-overlay,#hisad-fab'))BAM.push(new Date().toLocaleTimeString('vi-VN')+' '+n.id)},true)},st);
  await p.goto(KB);await p.addScriptTag({content:src});await p.clock.runFor(3000);
  if(mo)await p.evaluate(()=>document.getElementById('hisad-open-ws').click());
  const t0=Date.now();let n=0;for(;n<360&&Date.now()-t0<48000;n++)await p.clock.fastForward(5000);const truoc=await p.evaluate(()=>BAM.length);await p.evaluate(()=>document.getElementById('btnKySo').click());const batDuoc=await p.evaluate(()=>BAM.pop());
  const r=await p.evaluate(()=>({g:new Date().toLocaleTimeString('vi-VN'),b:BAM,m:!!document.getElementById('hisad-overlay')}));
  console.log(ten+' | bang co: '+r.m+' | dong ho toi '+r.g+' | nut HIS bi bam: '+(r.b.join(', ')||'KHONG')+' | thu bam 1 nut, bo theo doi ghi: '+batDuoc+' | hop hoi: '+(hoi.join(' / ')||'khong')+' | loi JS: '+(loi.join(';')||'khong'));await c.close()}));
 await b.close()})();
