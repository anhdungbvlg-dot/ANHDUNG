const {chromium}=require('playwright'),fs=require('fs');
const S='/tmp/claude-0/s/205707336825/scratchpad/',src=fs.readFileSync('/home/user/KKB.user.js','utf8');
const KB='https://bvbacgiang.vncare.vn/vnpthis/main/manager.jsp?func=../ngoaitru/NGT02K001_KB_MHC_vs2';
const A='Định lượng HbA1c [Máu]',G='Định lượng Glucose [Máu]',T=[{ten:'Gliclazid 30mg',sl:'60',songay:'30',dd:'Uống'}];
const N=(nhom,xn)=>({nhom,icd:'',thuoc:T,xn:xn.map(([ten,kq])=>({ten,kq}))});
const BN={
 A:['DTD','GIA A co cu, lan moi chi glucose',{'2026-10-05':N('DTD',[[A,'7.8'],[G,'8.1']]),'2026-11-30':N('DTD',[[G,'7.2']])}],
 B:['DTD','GIA B chua co HbA1c',{'2026-11-30':N('DTD',[[G,'6.9']])}],
 C:['THA','GIA C tang huyet ap co HbA1c',{'2026-12-01':N('THA',[[A,'5.6']])}],
 D:['TG','GIA D tuyen giap khong co',{'2026-12-02':N('TG',[['TSH','2.1']])}],
 E:['DTD','GIA E vuot nguong',{'2026-12-20':N('DTD',[[A,'9,1'],[G,'12']])}],
 F:['DTD','GIA F hai dong cung ngay',{'2026-12-20':N('DTD',[['HbA1c (NGSP)','7.0'],['HbA1c (IFCC)','53']])}],
 G:['DTD','GIA G lan moi de trong ket qua',{'2026-09-01':N('DTD',[[A,'6.5']]),'2026-12-10':N('DTD',[[A,''],[G,'7']])}],
 H:['DTD','GIA H co hom nay',{'2026-12-28':N('DTD',[[A,'6.8']])}]};
(async()=>{const b=await chromium.launch(),out=[];
 for(const may of ['quantri','mayxem']){
  const st={'qlba.idx.v1':{},'qlba.cd29.v1':JSON.stringify({nguong:{HBA1C:{cao:8}}})};
  for(const [k,[n,ten,ngay]] of Object.entries(BN)){(st['qlba.idx.v1'][n]=st['qlba.idx.v1'][n]||[]).push({k,ma:k,ten,ns:'01/01/1960',bhyt:'',dc:'',cccd:''});st['qlba.bn.'+k]=JSON.stringify({ma:k,ten,ns:'01/01/1960',nhom:n,ngay})}
  st['qlba.idx.v1']=JSON.stringify(st['qlba.idx.v1']);
  if(may==='mayxem')st['qlba.gs.v1']=JSON.stringify({url:'https://script.google.com/macros/s/GIA/exec',secret:'x',tenNS:true,tuGui:true,quyen:'doc'});
  const c=await b.newContext({timezoneId:'Asia/Ho_Chi_Minh',viewport:{width:1500,height:900}}),p=await c.newPage(),loi=[];p.on('pageerror',e=>loi.push(e.message.slice(0,160)));p.on('dialog',x=>x.dismiss());
  await c.route('**/*',r=>r.request().resourceType()==='document'?r.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html><body><table id="grdBenhNhan"></table></body>'}):r.abort());
  await p.addInitScript(([l,st])=>{const D=Date;window.Date=class extends D{constructor(...a){a.length?super(...a):super(D.now()+l)}static now(){return D.now()+l}};
   const M=window.__M=st;window.GM_getValue=(k,x)=>k in M?M[k]:x;window.GM_setValue=(k,v)=>{M[k]=v};window.GM_deleteValue=k=>{delete M[k]};window.GM_listValues=()=>Object.keys(M);window.GM_addStyle=c=>{const s=document.createElement('style');s.textContent=c;(document.head||document.documentElement).append(s)};window.unsafeWindow=window;window.GM_xmlhttpRequest=o=>setTimeout(()=>o.onerror&&o.onerror({}),20)},[Date.UTC(2026,11,28,3)-Date.now(),st]);
  await p.goto(KB);await p.addScriptTag({content:src});await p.waitForTimeout(1600);
  await p.evaluate(()=>{document.getElementById('hisad-open-ws').click();document.getElementById('hisad-btn-qlba').click()});await p.waitForTimeout(700);
  const o=(n,v)=>out.push(may+' | '+n+': '+v);
  await p.evaluate(()=>[...document.querySelectorAll('#hisad-qlba-panel *')].filter(x=>x.textContent.startsWith('Đái Tháo Đường')).pop().click());await p.waitForTimeout(200);
  await p.evaluate(()=>[...document.querySelectorAll('#hisad-qlba-panel *')].filter(x=>x.textContent.startsWith('GIA A')).pop().click());await p.waitForTimeout(300);
  const ql=await p.evaluate(()=>document.getElementById('hisad-qlba-panel').innerText);o('QLBA con chu Xu huong',/Xu hướng/i.test(ql));o('cot ngay lay thuoc',(ql.match(/\d\d\/\d\d\/\d{4}/g)||[]).slice(0,3).join(','));
  await p.evaluate(()=>[...document.querySelectorAll('#hisad-qlba-panel button')].find(x=>/Khác/.test(x.textContent)).click());await p.waitForTimeout(300);
  const mn=await p.evaluate(()=>document.body.innerText);o('menu Khac co Thong ke',/Thống kê theo tháng/.test(mn));o('menu Khac co Xu huong',/Xu hướng/i.test(mn));
  await p.evaluate(()=>[...document.querySelectorAll('body *')].filter(x=>x.children.length===0&&/Thống kê theo tháng/.test(x.textContent)).pop().click());await p.waitForTimeout(400);o('mo Thong ke',await p.evaluate(()=>/Thống kê tháng/.test(document.getElementById('hisad-qlba-panel').innerText)));
  await p.evaluate(()=>document.getElementById('hisad-btn-qlba').click());await p.waitForTimeout(300);
  o('tieu de khung vang',await p.evaluate(()=>document.querySelector('#hisad-host-yellow .hisad-box-h').textContent));
  await p.evaluate(()=>{const e=[...document.querySelectorAll('#hisad-ln-list *')].filter(x=>x.children.length===0&&x.textContent.trim()).find(x=>/Tuyến Giáp 3/.test(x.textContent));e.click()});await p.waitForTimeout(500);
  o('nut chan bang',await p.evaluate(()=>[...document.querySelectorAll('#hisad-mfoot button')].filter(x=>x.offsetWidth).map(x=>x.textContent).join(' | ')));
  if(may==='quantri')await p.screenshot({path:S+'v31-nhap.png'});
  await p.evaluate(()=>document.getElementById('hisad-btn-ksk').click());await p.waitForTimeout(400);
  if(may==='quantri')await p.screenshot({path:S+'v31-ksk.png'});
  o('KSK ghi chu',await p.evaluate(()=>{const x=[...document.querySelectorAll('#hisad-modal *')].filter(e=>/Chạy 1 việc 1 lúc/.test(e.textContent)).pop();return x?x.innerText.trim():'?'}));o('KSK con "script cu"',await p.evaluate(()=>/script cũ/.test(document.getElementById('hisad-modal').innerText)));
  await p.evaluate(()=>{document.getElementById('ksk-dong').click();document.getElementById('hisad-close-ws').click()});await p.waitForTimeout(400);
  o('o nho ngoai HIS',await p.evaluate(()=>document.getElementById('hisad-fab').innerText.replace(/\s+/g,' ')));if(may==='quantri')await p.screenshot({path:S+'v31-fab.png'});
  out.push(may+' loi JS: '+(loi.join(';')||'khong'));await c.close()}
 console.log(out.join('\n'));await b.close()})().catch(e=>{console.log('!!',e.message);process.exit(1)});
