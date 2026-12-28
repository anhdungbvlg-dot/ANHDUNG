const {chromium}=require('playwright'),fs=require('fs');
const goc=fs.readFileSync('/home/user/anhdungbvlg-dot/anhdung/KKB.user.js','utf8');
const L='https://script.google.com/macros/s/AKfycby5mua00Z6JWhErv_NpT77-3ivLXWnCdj3UdUBfMSvGEsVtnKmC39c5TDbt1fSpg3M66Q/exec',LC='https://script.google.com/macros/s/LINK_GIA_CU/exec';
const I=+process.argv[2],co=fs.readFileSync('/home/user/anhdungbvlg-dot/anhdung/May'+I+'-Khoa-Kham-Benh.user.js','utf8');
const KB='https://bvbacgiang.vncare.vn/vnpthis/main/manager.jsp?func=../ngoaitru/NGT02K001_KB_MHC_vs2';
const homNay=()=>{const d=new Date(Date.now()+7*3600e3);return d.toISOString().slice(0,10)};
(async()=>{const b=await chromium.launch();
 const T=[
 ['May moi, ma DOC',co,{}, 'MA_DOC'],['May moi, ma GHI (co dau cach thua)',co,{},'  MA_GHI '],['May moi, ma SAI',co,{},'abc'],['May moi, de trong',co,{},''],
 ['May cu, cung link',co,{'qlba.gs.v1':JSON.stringify({url:L,secret:'MA_DOC',tenNS:true,tuGui:true,quyen:'doc'}),'qlba.db.v1':JSON.stringify({seq:{a:5},luc:1})},null],
 ['May cu, link khac → theo link gan san',co,{'qlba.gs.v1':JSON.stringify({url:LC,secret:'MA_GHI',tenNS:false,tuGui:true,quyen:'ghi'}),'qlba.db.v1':JSON.stringify({seq:{a:5},luc:1})},null],
 ['May xem doi sang ma GHI (Shift+⟳)',co,{'qlba.gs.v1':JSON.stringify({url:L,secret:'MA_DOC',tenNS:true,tuGui:true,quyen:'doc'})},'MA_GHI','shift'],
 ['May xem xoa ma → ngat',co,{'qlba.gs.v1':JSON.stringify({url:L,secret:'MA_DOC',tenNS:true,tuGui:true,quyen:'doc'})},'','shift'],
 ];
 const ra=[];
 await Promise.all(T.map(async([ten,src,st,ma,cach],i)=>{const c=await b.newContext({timezoneId:'Asia/Ho_Chi_Minh',viewport:{width:1500,height:850}}),p=await c.newPage(),loi=[],hoi=[];p.on('pageerror',e=>loi.push(e.message.slice(0,140)));p.on('dialog',x=>{hoi.push(x.message().slice(0,70));x.accept()});
  await c.route('**/*',r=>r.request().resourceType()==='document'?r.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html><body><table id="grdBenhNhan"></table></body>'}):r.abort());
  await p.addInitScript(st=>{const M=window.__M=st;window.GM_getValue=(k,x)=>k in M?M[k]:x;window.GM_setValue=(k,v)=>{M[k]=v};window.GM_deleteValue=k=>{delete M[k]};window.GM_listValues=()=>Object.keys(M);window.GM_addStyle=()=>{};window.unsafeWindow=window;window.__REQ=[];
   window.GM_xmlhttpRequest=o=>{let q={};try{q=JSON.parse(o.data)}catch(_){};window.__REQ.push(o.url.split('/')[5]+':'+(q.act||q.action));const Q={MA_DOC:'doc',MA_GHI:'ghi'}[q.ma];const a=!Q?{ok:false,err:'Sai mã'}:q.act==='quyen'?{ok:true,quyen:Q}:{ok:true,den:0,rows:[],hdr:[],con:false,cuoi:0};setTimeout(()=>o.onload({status:200,responseText:JSON.stringify(a)}),30)}},st);
  await p.goto(KB);await p.addScriptTag({content:src});await p.waitForTimeout(1500);
  await p.evaluate(()=>{document.getElementById('hisad-open-ws').click();document.getElementById('hisad-btn-qlba').click()});await p.waitForTimeout(900);
  let hop='-',nut=await p.evaluate(()=>[...document.querySelectorAll('#hisad-qlba-panel button')].filter(x=>/Kết nối|Nhập mã|Google/.test(x.textContent)&&x.style.display!=='none').map(x=>x.textContent).join(','));
  if(ma!==null){await p.evaluate(k=>{const bs=[...document.querySelectorAll('#hisad-qlba-panel button')];if(k)bs.find(x=>x.textContent==='⟳').dispatchEvent(new MouseEvent('click',{bubbles:true,shiftKey:true}));else bs.find(x=>/Kết nối|Nhập mã/.test(x.textContent)).click()},cach);await p.waitForTimeout(400);
   hop=await p.evaluate(()=>{const m=document.querySelector('[data-hisad-qlba-modal]');return m?[...m.querySelectorAll('input')].map(x=>x.type).join('+'):'KHONG MO'});
   if(i===0)await p.screenshot({path:'/tmp/claude-0/s/205707336825/scratchpad/gs.png'});
   await p.evaluate(([ma,L])=>{const m=document.querySelector('[data-hisad-qlba-modal]');const t=m.querySelector('input[type=text]');if(t)t.value=L;m.querySelector('input[type=password]').value=ma;[...m.querySelectorAll('button')].pop().click()},[ma,L]);await p.waitForTimeout(1800)}
  const k=await p.evaluate(()=>({gs:JSON.parse(__M['qlba.gs.v1']||'null'),db:(__M['qlba.db.v1']||'').slice(0,40),req:[...new Set(__REQ)],td:(document.getElementById('hisad-qlba-panel').innerText.match(/👁 Máy xem|🛡 Quản trị/)||['chua ket noi'])[0]}));
  ra[i]='## '+ten+'\n   nut: '+nut+' | o trong bang: '+hop+' | trang thai: '+k.td+'\n   luu: '+(k.gs?JSON.stringify(k.gs).replace(L,'<LINK GAN SAN>').replace(LC,'<LINK CU>'):'(chua luu gi)')+' | db: '+(k.db||'trong')+'\n   goi: '+(k.req.join(', ')||'khong')+' | hoi: '+(hoi.join(' / ')||'khong')+' | loi JS: '+(loi.join(';')||'khong');await c.close()}).map(x=>x.catch(e=>ra.push('!! '+e.message.slice(0,250)))));
 console.log(ra.join('\n'));await b.close()})();
