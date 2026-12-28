const {chromium}=require('playwright'),fs=require('fs');
const S='/tmp/claude-0/s/205707336825/scratchpad/';
const cu=fs.readFileSync(S+'may1-cu.js','utf8'),moi=fs.readFileSync('/home/user/anhdungbvlg-dot/anhdung/May1-Khoa-Kham-Benh.user.js','utf8');
const KB='https://bvbacgiang.vncare.vn/vnpthis/main/manager.jsp?func=../ngoaitru/NGT02K001_KB_MHC_vs2';
(async()=>{const b=await chromium.launch();const out=[];
 const mo=async(src,url,d,store)=>{const c=await b.newContext({timezoneId:'Asia/Ho_Chi_Minh',viewport:{width:1500,height:850}}),p=await c.newPage(),loi=[];p.on('pageerror',e=>loi.push(e.message.slice(0,140)));p.on('dialog',x=>x.dismiss());
  await c.route('**/*',r=>r.request().resourceType()==='document'?r.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html><body><table id="grdBenhNhan"></table></body>'}):r.abort());
  const lech=Date.UTC(d[0],d[1],d[2],d[3]-7,d[4]||0)-Date.now();
  await p.addInitScript(([l,st])=>{const D=Date;window.Date=class extends D{constructor(...a){a.length?super(...a):super(D.now()+l)}static now(){return D.now()+l}};
   const M=window.__M=st;window.GM_getValue=(k,x)=>k in M?M[k]:x;window.GM_setValue=(k,v)=>{M[k]=v};window.GM_deleteValue=k=>{delete M[k]};window.GM_listValues=()=>Object.keys(M);window.GM_addStyle=()=>{};window.unsafeWindow=window;window.__REQ=[];
   window.GM_xmlhttpRequest=o=>{let a='';try{a=JSON.parse(o.data).action}catch(_){};window.__REQ.push((new URL(o.url,location.href)).hostname+' '+a);if(a==='pull')setTimeout(()=>o.onload({status:200,responseText:JSON.stringify({ok:true,maus:window.__MAU,deletedIds:[]}),finalUrl:o.url}),100)}},[lech,store||{}]);
  await p.goto(url);await p.addScriptTag({content:src});await p.waitForTimeout(1800);return {p,loi,c}};
 const tt=p=>p.evaluate(()=>(document.getElementById('hisad-khoa')?'KHOA':'mo')+', bang '+(document.getElementById('hisad-overlay')?'co':'khong'));
 const viec=[
 async()=>{for(const d of [[2027,0,1,0,1],[2027,0,31,23,50],[2027,1,1,0,1]]){const {p,loi,c}=await mo(moi,KB,d);out.push('KHOA '+d.slice(0,3).join('-')+' (thang 0=1): '+await tt(p)+' | loi: '+(loi.join(';')||'khong'));await c.close()}},
 async()=>{const a=await mo(cu,KB,[2026,11,28,10]);await a.p.evaluate(()=>{document.getElementById('hisad-open-ws').click()});await a.p.waitForTimeout(1200);
  const st=await a.p.evaluate(()=>{const l=JSON.parse(__M['hisad.lines.v1']);l[0].name='NHIEM VU RIENG MAY 1';l[0].data=Object.assign({},l[0].data,{lyDoVaoVien:'ly do rieng'});__M['hisad.lines.v1']=JSON.stringify(l);return __M});await a.c.close();
  const n=await mo(moi,KB,[2026,11,28,10],st);const p=n.p;await p.evaluate(()=>document.getElementById('hisad-open-ws').click());await p.waitForTimeout(1500);
  const sau=await p.evaluate(()=>__M['hisad.lines.v1']);out.push('NANG CAP: nhiem vu cu '+JSON.parse(st['hisad.lines.v1']).length+' → '+JSON.parse(sau).length+', giong het: '+(sau===st['hisad.lines.v1'])+', hien tren bang: '+await p.evaluate(()=>document.getElementById('hisad-overlay').innerText.includes('NHIEM VU RIENG MAY 1')));
  out.push('TEN MAY: '+await p.evaluate(()=>document.querySelector('#hisad-fab-head span').textContent));
  await p.evaluate(()=>document.getElementById('hisad-btn-qlba').click());await p.waitForTimeout(700);out.push('NUT QLBA: panel '+await p.evaluate(()=>getComputedStyle(document.getElementById('hisad-qlba-panel')).display+', co noi dung '+(document.getElementById('hisad-qlba-panel').innerText.length>50)));
  await p.evaluate(()=>document.getElementById('hisad-btn-qlba').click());await p.evaluate(()=>document.getElementById('hisad-btn-ksk').click());await p.waitForTimeout(500);out.push('NUT KSK: panel '+await p.evaluate(()=>getComputedStyle(document.getElementById('hisad-ksk-panel')).display+' | '+[...document.querySelectorAll('[data-ksk]')].map(x=>x.dataset.ksk+' '+x.textContent.trim()).join(', ')));
  await p.evaluate(()=>document.getElementById('ksk-dong').click());await p.waitForTimeout(300);
  await p.evaluate(()=>{window.__MAU=[{id:'a1',tenMau:'Cúm thử',name:'Cúm thử',khoa:'k_noi',data:{icdChinh:'J11'}}];document.getElementById('hisad-mb-tai').click()});await p.waitForTimeout(400);
  await p.evaluate(()=>{document.getElementById('hisad-mb-u').value='BS_THU';document.getElementById('hisad-mb-c').value='123';document.getElementById('hisad-mb-ok').click()});await p.waitForTimeout(1200);
  out.push('TAI MAU: '+await p.evaluate(()=>(document.getElementById('hisad-mb-bao')||{}).innerText)+' | gui toi: '+await p.evaluate(()=>[...new Set(__REQ)].join(', ')));await p.evaluate(()=>{const o=document.getElementById('hisad-mb-dong');o&&o.click()});await p.waitForTimeout(300);
  await p.screenshot({path:S+'may1.png'});out.push('LOI JS khi nang cap: '+(n.loi.join(' ; ')||'khong'));await n.c.close()},
 async()=>{for(const u of ['https://ausca.vnpt.vn/login','https://onehealth2.vncare.vn/api/dreport-his/x.html','https://bvbacgiang.vncare.vn/vnpthis/main/manager.jsp?func=../tiepnhan/NGT01T001_tiepnhan']){const {p,loi,c}=await mo(moi,u,[2026,11,28,10]);out.push('TRANG '+u.slice(8,60)+': them '+await p.evaluate(()=>document.body.children.length-1)+' khung, luu '+await p.evaluate(()=>Object.keys(__M).length)+' khoa, goi mang '+await p.evaluate(()=>__REQ.length)+' | loi: '+(loi.join(';')||'khong'));await c.close()}}];
 await Promise.all(viec.map((f,i)=>f().catch(e=>out.push('!! nhom '+i+': '+e.message.slice(0,300)))));console.log(out.join('\n'));await b.close()})();
