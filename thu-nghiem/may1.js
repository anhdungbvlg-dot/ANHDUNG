const {chromium}=require('playwright'),fs=require('fs'),cp=require('child_process');
const R='/home/user/anhdungbvlg-dot/anhdung',F='May1-Khoa-Kham-Benh.user.js';
const moi=fs.readFileSync(R+'/'+F,'utf8'),cu=cp.execSync('git show origin/main:'+F,{cwd:R,maxBuffer:1e8}).toString();
(async()=>{const b=await chromium.launch();
 await Promise.all([['cu  0.1.22.2',cu,[2026,11,28,10]],['cu  0.1.22.2',cu,[2027,0,1,0,1]],['moi 0.1.22.3',moi,[2026,11,28,10]],['moi 0.1.22.3',moi,[2027,0,1,0,1]],['moi 0.1.22.3',moi,[2027,0,31,23,50]],['moi 0.1.22.3',moi,[2027,1,1,0,1]]].map(async([ten,src,d])=>{
  const c=await b.newContext({timezoneId:'Asia/Ho_Chi_Minh'}),p=await c.newPage(),loi=[];p.on('pageerror',e=>loi.push(e.message.slice(0,120)));p.on('dialog',x=>x.dismiss());
  await c.route('**/*',r=>r.request().resourceType()==='document'?r.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html><body><table id="grdBenhNhan"></table></body>'}):r.abort());
  const lech=Date.UTC(d[0],d[1],d[2],d[3]-7,d[4]||0)-Date.now();
  await p.addInitScript(l=>{const D=Date;window.Date=class extends D{constructor(...a){a.length?super(...a):super(D.now()+l)}static now(){return D.now()+l}};
   const M={};window.GM_getValue=(k,x)=>k in M?M[k]:x;window.GM_setValue=(k,v)=>{M[k]=v};window.GM_deleteValue=k=>{delete M[k]};window.GM_listValues=()=>Object.keys(M);window.GM_xmlhttpRequest=()=>{};window.GM_addStyle=()=>{};window.unsafeWindow=window},lech);
  await p.goto('https://bvbacgiang.vncare.vn/vnpthis/main/manager.jsp?func=../ngoaitru/NGT02K001_KB_MHC_vs2');
  await p.addScriptTag({content:src});await p.waitForTimeout(2500);
  console.log(ten,'|',await p.evaluate(()=>new Date().toLocaleString('vi-VN')),'|',await p.evaluate(()=>(document.getElementById('hisad-khoa')?'KHOA':'khong khoa')+' | nut bang: '+(!!document.getElementById('hisad-fab')?'co':'khong')+' | bang: '+(!!document.getElementById('hisad-overlay')?'co':'khong')),'| loi JS:',loi.length?loi.join(' ; '):'khong');
 }));await b.close()})();
