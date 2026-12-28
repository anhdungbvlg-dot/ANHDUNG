const {chromium}=require('playwright'),fs=require('fs');
const SRC=fs.readFileSync('/home/user/anhdungbvlg-dot/anhdung/Than-Nhan-Tao.user.js','utf8');
const BASE='https://bvbacgiang.vncare.vn/vnpthis/main/';
const LIB=`
function hop(msg,ok,no){const k=document.createElement('div');k.className='alertify';k.style.cssText='position:fixed;top:5px;left:5px;background:#fff';
 k.innerHTML='<p class="alertify-message"></p><button id="alertify-ok">OK</button>'+(no?'<button id="alertify-cancel">Hủy bỏ</button>':'');
 k.querySelector('p').textContent=msg;document.body.append(k);
 k.querySelector('#alertify-ok').onclick=()=>{k.remove();ok&&ok()};if(no)k.querySelector('#alertify-cancel').onclick=()=>{k.remove();no()}}
function khung(id,src){const f=document.createElement('iframe');f.id=id;f.src=src;f.style.cssText='width:700px;height:500px';document.body.append(f);return f}
const ev=(x)=>top.EV.push(x);
const dong=()=>frameElement.remove();
`;
const page=(b,s)=>`<!DOCTYPE html><meta charset=utf-8><body>${b}<script>${LIB}${s||''}</script></body>`;
function htmlFor(url,S){
 const u=decodeURIComponent(url);
 if(u.includes('NTU02D021')) return page(`<button id="toolbarIdbtnTreat">Điều trị</button><ul><li id="toolbarIdtreat_1"><a href="javascript:void 0">Tạo phiếu điều trị</a></li></ul>
  <table id="grdBenhNhan" class="ui-jqgrid-btable">${S.luoi.map((b,i)=>`<tr class="jqgrow" id="${i+1}"><td>${i+1}</td><td aria-describedby="grdBenhNhan_TENBENHNHAN">${b.ten}</td><td aria-describedby="grdBenhNhan_NAMSINH">${b.ns}</td><td aria-describedby="grdBenhNhan_BENHNHANID">${b.id}</td><td aria-describedby="grdBenhNhan_KHAMBENHID">${b.kb}</td></tr>`).join('')}</table>`,
  `window.EV=[];document.querySelectorAll('#grdBenhNhan tr').forEach(t=>t.onclick=()=>{document.querySelectorAll('#grdBenhNhan tr').forEach(x=>x.removeAttribute('aria-selected'));t.setAttribute('aria-selected','true')});
   document.querySelector('#toolbarIdtreat_1 a').onclick=()=>{const t=document.querySelector('tr[aria-selected=true]');window.BN=t.children[1].textContent;ev('mo to cho '+BN+' '+t.children[2].textContent);khung('divDlgPhieuDieuTriifmView','manager.jsp?func=NGT02K015_PhieuDT')};`);
 if(u.includes('NGT02K015_PhieuDT')) return page(`<input id="txtMABENHNHAN" value="BN00012345"><input id="txtTENBENHNHAN"><input id="spTHOIGIANCHIDINH" value="28/12/2026 07:00:00"><input id="txtMACH"><textarea id="txtDIENBIENBENH"></textarea>
  <button id="btnLuu">Lưu</button><button id="btnDichVu">Dịch vụ</button><button id="toolbarIdbtndrug">Thuốc</button><ul><li id="toolbarIddrug_1"><a href="javascript:void 0">Tạo phiếu thuốc</a></li></ul><button id="btnKySo">Ký số & Lưu</button><button id="btnDong">Đóng</button>`,
  `txtTENBENHNHAN.value=top.BN;btnLuu.onclick=()=>{ev('LUU TO tg='+spTHOIGIANCHIDINH.value+' mach='+txtMACH.value);hop('Cập nhật thông tin thành công')};btnDong.onclick=dong;
   btnDichVu.onclick=()=>khung('divDlgDichVuifmView','manager.jsp?func=DICHVU');
   document.querySelector('#toolbarIddrug_1 a').onclick=()=>khung('divDlgTaoPhieuThuoc02D010ifmView','manager.jsp?func=PTHUOC');
   btnKySo.onclick=()=>{top.kyXong=()=>{ev('DA KY TO');hop('Ký số thành công')};top.khung('divCALOGINifmView','manager.jsp?func=CA_LOGIN_FORM')};`);
 if(u.includes('CA_LOGIN_FORM')) return page(`<input id="username"><input type="password" id="pw"><button id="btnConfirm">Ký</button>`,`btnConfirm.onclick=()=>{const f=top.kyXong;frameElement.remove();f()}`);
 if(u.includes('func=DICHVU')) return page(`<ul><li id="liXetNghiem"><a href="javascript:void 0">Xét nghiệm</a></li></ul><table id="grdXetNghiem"><tr class="jqgrow" id="x1"><td>${S.maXN}</td><td>ten</td></tr></table><button id="btnKyCa">Ký,Lưu&In</button><button id="btnHuy">Đóng</button>`,
  `btnHuy.onclick=dong;btnKyCa.onclick=()=>{top.kyXong=()=>{ev('DA KY DICH VU, so dong that su duoc chon: '+document.querySelectorAll('tr[aria-selected=true]').length);hop('Lưu thành công')};top.khung('divCALOGINifmView','manager.jsp?func=CA_LOGIN_FORM')};`);
 if(u.includes('func=PTHUOC')) return page(`<input id="txtMABENHNHAN" value="BN00012345"><button id="btnDTMau">ĐT mẫu</button><table id="g"></table><button id="btnSave">Lưu (F3)</button><button id="btnClose">Đóng</button>`,
  `btnClose.onclick=dong;btnDTMau.onclick=()=>khung('dlgCDDVifmView','manager.jsp?func=MAU');
   window.nap=()=>{g.innerHTML='<tr class="jqgrow"><td>1</td><td>Thuoc A</td></tr>'};
   btnSave.onclick=()=>{${S.luuThuoc}};`);
 if(u.includes('func=MAU')) return page(`<input id="gs_TENMAUBENHPHAM_TEMP"><table><tr class="jqgrow" id="m1"><td>1</td><td>MAU A</td></tr></table>`,`m1.ondblclick=()=>{parent.nap();dong()}`);
 return null;
}
module.exports=async function(ten,S){
 const b=await chromium.launch(),c=await b.newContext({viewport:{width:1500,height:950}}),p=await c.newPage();
 await p.route('**/*',r=>{const h=r.request().resourceType()==='document'?htmlFor(r.request().url(),S):null;return h?r.fulfill({contentType:'text/html; charset=utf-8',body:h}):r.fulfill({status:404,body:''})});
 p.on('dialog',d=>{(S.dlg=S.dlg||[]).push(d.message().slice(0,160));d.accept()});
 await p.addInitScript(([store,lech])=>{
  if(top!==self){Object.defineProperty(window,'Date',{value:top.Date});return}
  const D=Date;window.__lech=lech;const F=class extends D{constructor(...a){a.length?super(...a):super(D.now()+window.__lech)}static now(){return D.now()+window.__lech}};window.Date=F;
  const M=window.__GM=store;window.GM_getValue=(k,d)=>k in M?M[k]:d;window.GM_setValue=(k,v)=>{M[k]=v};window.GM_deleteValue=k=>{delete M[k]};window.GM_listValues=()=>Object.keys(M);window.GM_xmlhttpRequest=()=>{};window.unsafeWindow=window;
  try{sessionStorage.setItem('hisad.ca.pwd.session','x')}catch(_){}
 },[{'dtnt.lines.v1':JSON.stringify(S.to),'hisad.ca.user.v1':'u'},S.lech||0]);
 await p.goto(BASE+'manager.jsp?func=../noitru/NTU02D021_BuongDieuTri&loaitiepnhan=3');
 await p.addScriptTag({content:SRC});
 await p.waitForTimeout(800);
 console.log('\n##### '+ten);
 if(S.chiKhoa){console.log('khung khoa hien:',await p.evaluate(()=>!!document.getElementById('hisad-khoa')),'| bang co san sang:',await p.evaluate(()=>!!document.getElementById('hisad-overlay')));await b.close();return}
 await p.evaluate(()=>document.getElementById('hisad-fab').click());await p.waitForTimeout(300);
 const chay=()=>p.evaluate(()=>{const x=[...document.querySelectorAll('#hisad-ln-list button')].find(x=>x.textContent==='▶');x.click()});
 if(S.truoc) {await S.truoc(p);}
 await chay();
 const t0=Date.now();
 while(Date.now()-t0<(S.toiDa||70000)){await p.waitForTimeout(500);if(await p.evaluate(()=>{const k=document.getElementById('dt-kq');return k&&k.style.display==='block'}))break}
 console.log('HIS gia ghi nhan:',JSON.stringify(await p.evaluate(()=>window.EV),null,1));
 console.log('Tom tat script:',(await p.evaluate(()=>[...document.querySelectorAll('#dt-kq > div')].map(x=>x.textContent).join('\n   '))));
 if(S.dlg)console.log('hop hoi:',S.dlg);
 if(S.log)console.log((await p.evaluate(()=>HISAD_ENGINE&&1),''));
 await b.close();
};
