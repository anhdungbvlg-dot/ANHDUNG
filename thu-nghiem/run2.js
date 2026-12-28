const {chromium}=require('playwright'),fs=require('fs');
const BASE='https://bvbacgiang.vncare.vn/vnpthis/main/';
const LIB=`
function hop(msg,ok,no){const k=document.createElement('div');k.className='alertify';k.style.cssText='position:fixed;top:5px;left:5px;background:#fff;z-index:99';
 k.innerHTML='<p class="alertify-message"></p><button id="alertify-ok">OK</button>'+(no?'<button id="alertify-cancel">Hủy bỏ</button>':'');
 k.querySelector('p').textContent=msg;document.body.append(k);
 k.querySelector('#alertify-ok').onclick=()=>{k.remove();ok&&ok()};if(no)k.querySelector('#alertify-cancel').onclick=()=>{k.remove();no()}}
function khung(id,src){const f=document.createElement('iframe');f.id=id;f.src=src;f.style.cssText='width:700px;height:520px;display:block';document.body.append(f);return f}
const ev=(x)=>top.EV.push(x); const dong=()=>frameElement.remove(); const $q=(s)=>document.querySelector(s);
const kyCA=(f)=>{top.kyXong=f;top.khung('divCALOGINifmView','manager.jsp?func=CA_LOGIN_FORM')};
const TRE=(f,ms)=>setTimeout(f,ms||120);
`;
const page=(b,s)=>`<!DOCTYPE html><meta charset=utf-8><body>${b}<script>${LIB}${s||''}</script></body>`;
const OKL="hop('Lưu thành công')";
function htmlFor(url,S){
 const u=decodeURIComponent(url), DV=S.dv||{};
 if(u.includes('NTU02D021')) return page(`<button id="toolbarIdbtnTreat">Điều trị</button><ul><li id="toolbarIdtreat_1"><a href="javascript:void 0">Tạo phiếu điều trị</a></li></ul>
  <table id="grdBenhNhan" class="ui-jqgrid-btable">${S.luoi.map((b,i)=>`<tr class="jqgrow" id="${i+1}"><td>${i+1}</td><td aria-describedby="grdBenhNhan_TENBENHNHAN">${b.ten}</td><td aria-describedby="grdBenhNhan_NAMSINH">${b.ns}</td><td aria-describedby="grdBenhNhan_BENHNHANID">${b.id}</td><td aria-describedby="grdBenhNhan_KHAMBENHID">${b.kb}</td></tr>`).join('')}</table>
  <ul><li id="idTabDieuTri"><a href="javascript:void 0">Điều trị</a></li><li id="idTabChuyenKhoa"><a href="javascript:void 0">PTTT</a></li></ul>
  <div id="pDT" style="display:none"><table id="tcDieuTrigrdDieuTri"></table></div>
  <div id="pCK" style="display:none"><button id="tcChuyenKhoatoolbarIdbtnTreat">Thuốc, VT đi kèm</button><ul><li id="tcChuyenKhoatoolbarIdtreat_1"><a href="javascript:void 0">Thuốc đi kèm hao phí</a></li><li id="tcChuyenKhoatoolbarIdtreat_2"><a href="javascript:void 0">VT đi kèm hao phí</a></li></ul>
   <table id="tcChuyenKhoagrdCK"></table><table id="tcChuyenKhoagrdCKChitiet"></table></div>`,
  `window.EV=[];window.TOS=[];window.CK=[];window.S=${JSON.stringify(S.cfg||{})};
   document.querySelectorAll('#grdBenhNhan tr').forEach(t=>t.onclick=()=>{document.querySelectorAll('#grdBenhNhan tr').forEach(x=>x.removeAttribute('aria-selected'));t.setAttribute('aria-selected','true')});
   $q('#toolbarIdtreat_1 a').onclick=()=>{const t=$q('tr[aria-selected=true]');window.BN=t.children[1].textContent;window.TOMO=null;ev('mo to cho '+BN+' '+t.children[2].textContent);khung('divDlgPhieuDieuTriifmView','manager.jsp?func=NGT02K015_PhieuDT')};
   $q('#idTabDieuTri a').onclick=()=>{pCK.style.display='none';pDT.style.display='';TRE(()=>{tcDieuTrigrdDieuTri.innerHTML=TOS.map((t,i)=>'<tr class="jqgrow" id="d'+i+'"><td>'+(i+1)+'</td><td>'+t.so+'</td><td>'+t.tg+'</td></tr>').join('');
     tcDieuTrigrdDieuTri.querySelectorAll('tr').forEach((r,i)=>r.ondblclick=()=>{window.TOMO=TOS[i];ev('mo lai to '+TOS[i].so);khung('divDlgPhieuDieuTriifmView','manager.jsp?func=NGT02K015_PhieuDT')})})};
   $q('#idTabChuyenKhoa a').onclick=()=>{pDT.style.display='none';pCK.style.display='';TRE(()=>{tcChuyenKhoagrdCK.innerHTML=CK.map((t,i)=>'<tr class="jqgrow" id="c'+i+'"><td>'+(i+1)+'</td><td>'+t.tg+'</td></tr>').join('');
     tcChuyenKhoagrdCK.querySelectorAll('tr').forEach((r)=>r.onclick=()=>TRE(()=>{const dv=CK[+r.id.slice(1)].dv||['PTTT1613'];tcChuyenKhoagrdCKChitiet.innerHTML=dv.map((m,i)=>'<tr class="jqgrow" id="'+(m==='PTTT1613'?'e1':'f'+i)+'"><td>'+(i+1)+'</td><td>'+m+'</td><td>'+({PTTT1613:'Thận nhân tạo chu kỳ',PTTT975:'Tiêm dưới da',PTTT979:'Tiêm tĩnh mạch'})[m]+'</td></tr>').join('');if($q('#e1'))$q('#e1').ondblclick=()=>khung('dlgPTTTifmView','manager.jsp?func=PTTTCN')}))})};
   $q('#tcChuyenKhoatoolbarIdtreat_1 a').onclick=()=>khung('divDlgTaoPhieuThuoc02D010ifmView','manager.jsp?func=PDIKEM&k=thuoc');
   $q('#tcChuyenKhoatoolbarIdtreat_2 a').onclick=()=>khung('divDlgTaoPhieuThuoc02D015ifmView','manager.jsp?func=PDIKEM&k=vattu');`);
 if(u.includes('NGT02K015_PhieuDT')) return page(`<input id="txtMABENHNHAN" value="BN00012345"><input id="txtTENBENHNHAN">${S.khongTG?'':'<input id="spTHOIGIANCHIDINH" value="28/12/2026 07:00:00">'}<input id="txtMACH"><textarea id="txtDIENBIENBENH"></textarea>
  <button id="btnLuu">Lưu</button><button id="btnLuuDong">Lưu & Đóng</button>${S.khongNutDV?'':'<button id="btnDichVu">Dịch vụ</button>'}<button id="toolbarIdbtndrug">Thuốc</button><ul><li id="toolbarIddrug_1"><a href="javascript:void 0">Tạo phiếu thuốc</a></li></ul><button id="toolbarIdVTbtndrug">Vật tư</button><ul><li id="toolbarIdVTdrug_1"><a href="javascript:void 0">Tạo phiếu vật tư</a></li></ul><button id="btnKySo">Ký số & Lưu</button><button id="btnDong">Đóng</button>`,
  `txtTENBENHNHAN.value=top.BN;const TG=$q('#spTHOIGIANCHIDINH');if(top.TOMO){TG.value=top.TOMO.tg+':00'}
   ${S.doiTG?"txtDIENBIENBENH.addEventListener('input',()=>{TG.value='28/12/2026 07:00:00'});":''}
   const luu=()=>{if(!top.TOMO){top.TOMO={so:'DT0001'+(234+top.TOS.length),tg:TG?TG.value.slice(0,16):''};top.TOS.push(top.TOMO)}ev('LUU TO tg='+(TG&&TG.value)+' mach='+txtMACH.value+' db='+txtDIENBIENBENH.value)};
   btnLuu.onclick=()=>{luu();hop('Cập nhật thông tin thành công')};btnLuuDong.onclick=()=>{ev('luu & dong');hop('Cập nhật thông tin thành công',dong)};btnDong.onclick=dong;
   if($q('#btnDichVu'))btnDichVu.onclick=()=>khung('divDlgDichVuifmView','manager.jsp?func=DICHVU');
   $q('#toolbarIddrug_1 a').onclick=()=>{${S.khongMoThuoc?'':"khung('divDlgTaoPhieuThuoc02D010ifmView','manager.jsp?func=PTHUOC&k=thuoc')"}};
   $q('#toolbarIdVTdrug_1 a').onclick=()=>khung('divDlgTaoPhieuThuoc02D015ifmView','manager.jsp?func=PTHUOC&k=vattu');
   btnKySo.onclick=()=>{${S.huyLucKy?'':"kyCA(()=>{ev('DA KY TO '+(top.TOMO?top.TOMO.so:''));hop('Ký số thành công')})"}};`);
 if(u.includes('CA_LOGIN_FORM')) return page(`<input id="username"><input type="password" id="pw"><button id="btnConfirm">Ký</button>`,`btnConfirm.onclick=()=>{const f=top.kyXong;frameElement.remove();f()}`);
 if(u.includes('func=DICHVU')) return page(`<ul><li id="liXetNghiem"><a href="javascript:void 0">Xét nghiệm</a></li><li id="liPTTT"><a href="javascript:void 0">PTTT</a></li><li id="tabDanhSachDichVuChiDinh"><a href="javascript:void 0">Danh sách dịch vụ chỉ định</a></li></ul>
   <div id="p1"><table id="grdXetNghiem"><tr class="jqgrow" id="x1"><td>XETNGHIEM100</td><td>Đo hoạt độ AST (GOT) [Máu]</td></tr><tr class="jqgrow" id="x2"><td>XETNGHIEM98</td><td>Đo hoạt độ ALT (GPT) [Máu]</td></tr></table></div>
   <div id="p2" style="display:none"><table id="grdPTTT" class="ui-jqgrid-btable"><tr class="jqgrow" id="t1"><td>PTTT1613</td><td>Thận nhân tạo chu kỳ</td></tr><tr class="jqgrow" id="t2"><td>PTTT975</td><td>Tiêm dưới da</td></tr><tr class="jqgrow" id="t3"><td>PTTT978</td><td>Tiêm truyền tĩnh mạch</td></tr><tr class="jqgrow" id="t4"><td>PTTT979</td><td>Tiêm tĩnh mạch</td></tr></table></div>
   <div id="p3" style="display:none"><table id="grdDSCD"></table></div><button id="btnKyCa">Ký,Lưu&In</button><button id="btnHuy">Đóng</button>`,
  `const CHON=new Map(),LAN={};const the=(n)=>{p1.style.display=n==1?'':'none';p2.style.display=n==2?'':'none';p3.style.display=n==3?'':'none'};
   $q('#liXetNghiem a').onclick=()=>the(1);$q('#liPTTT a').onclick=()=>the(2);
   const ve=()=>{grdDSCD.innerHTML=[...CHON].map(([m,t],i)=>'<tr class="jqgrow" id="s'+i+'"><td>'+t+'</td><td><select id="s'+i+'_cboKHOACHIDINHID"><option value="1">Khoa Khám</option><option value="2">Phòng Thận - Lọc Máu</option></select></td></tr>').join('')};
   $q('#tabDanhSachDichVuChiDinh a').onclick=()=>the(3);
   document.querySelectorAll('#grdXetNghiem tr,#grdPTTT tr').forEach(r=>r.onclick=()=>{const m=r.children[0].textContent;LAN[m]=(LAN[m]||0)+1;const kieu=(${JSON.stringify(DV)})[m]||'';
     if(kieu==='diec')return; if(kieu==='lan2'&&LAN[m]<2)return; if(CHON.has(m)){CHON.delete(m);r.removeAttribute('aria-selected')}else{CHON.set(m,r.children[1].textContent);if(kieu!=='khongdau')r.setAttribute('aria-selected','true')} ve()});
   btnHuy.onclick=dong;btnKyCa.onclick=()=>kyCA(()=>{const ds=[...CHON.keys()];const kh=[...document.querySelectorAll('#grdDSCD tr')].map(r=>r.children[0].textContent+' → '+r.querySelector('select').selectedOptions[0].text).join(' ; ');ev('DA KY DICH VU: '+ds.join(',')+' | '+kh);const pt=ds.filter(m=>/^PTTT/.test(m));if(pt.length)${S.tach?'pt.forEach(m=>top.CK.push({tg:top.TOMO.tg,dv:[m]}))':'top.CK.push({tg:top.TOMO.tg,dv:pt})'};hop('Lưu thành công')});`);
 if(u.includes('func=PTHUOC')){const k=u.includes('vattu')?'vattu':'thuoc';return page(`<input id="txtMABENHNHAN" value="BN00012345">${S.khoChinh||'<select id="cboMA_KHO"><option value="1">Kho Chính (1)</option><option value="86">Kho Thận (86)</option></select>'}<button id="btnDTMau">ĐT mẫu</button><table id="g"></table><button id="btnSave">Lưu (F3)</button><button id="btnClose">Đóng</button>`,
  `btnClose.onclick=dong;btnDTMau.onclick=()=>khung('dlgCDDVifmView','manager.jsp?func=MAU');window.nap=()=>{g.innerHTML='<tr class="jqgrow"><td>1</td><td>Thuoc A</td></tr>';${S.napKho||''}};
   btnSave.onclick=()=>{ev('bam luu phieu ${k}'+' kho='+(window.cboMA_KHO?cboMA_KHO.value:'?'));${k==='thuoc'?(S.luuThuoc||OKL):OKL}};`)}
 if(u.includes('func=PDIKEM')){const k=u.includes('vattu')?'vattu':'thuoc';return page(`<input id="txtMABENHNHAN" value="BN00012345"><select id="cboMA_KHO"><option value="1">Kho Chính (1)</option><option value="86">Kho Thận (86)</option></select><select id="cboPHIEU_CD"></select>
   <input id="txtTHOI_GIAN" value="28/12/2026 09:00:00"><input id="txtTG_DUNG" value="28/12/2026 09:00:00"><button id="btnDTMau">ĐT mẫu</button><table id="g"></table><button id="btnSave">Lưu (F3)</button><button id="btnClose">Đóng</button>`,
  `cboPHIEU_CD.innerHTML='<option value="">-</option>'+top.TOS.map((t,i)=>'<option value="'+(i+1)+'">'+t.so+' - '+t.tg+'</option>').join('');btnClose.onclick=dong;btnDTMau.onclick=()=>khung('dlgCDDVifmView','manager.jsp?func=MAU');window.nap=()=>{g.innerHTML='<tr class="jqgrow"><td>1</td><td>Thuoc DK</td></tr>'};
   btnSave.onclick=()=>{ev('luu di kem ${k} kho='+cboMA_KHO.value+' gio='+txtTHOI_GIAN.value);${k==='thuoc'?(S.luuDK||OKL):OKL}};`)}
 if(u.includes('func=MAU')) return page(`<input id="gs_TENMAUBENHPHAM_TEMP"><table><tr class="jqgrow" id="m1"><td>1</td><td>MAU A</td></tr></table>`,`m1.ondblclick=()=>{parent.nap();dong()}`);
 if(u.includes('func=PTTTCN')) return page(`<input id="txtMABENHNHAN" value="BN00012345"><ul><li id="UpdatePTTT"><a href="javascript:void 0">Thông tin</a></li><li id="AnhPTTT"><a href="javascript:void 0">Hình ảnh</a></li></ul>
   <select id="cboMAUPTTT"><option value="">-</option><option value="m1">Mẫu trái</option><option value="m2">Mẫu phải</option></select>
   <input id="txtNGAYPHAUTHUATTHUTHUAT" value="28/12/2026 06:00:00"><select id="cboTHOIGIAN_PTTT_CBO"><option value="0">0</option><option value="240">240</option></select><input id="txtBATDAUTHUOCME" value="28/12/2026 06:00:00"><input id="txtDUTTHUOCME" value="28/12/2026 06:00:00"><input id="txtCHANDOANSAUPHAUTHUAT" style="width:500px">
   ${[['PHAUTHUATVIEN','LGG.111','Lê Văn Thử'],['PHUMO1','LGG.222','Trần Thị Mẫu'],['MAMAY','MT.1.2SXA3X63','Máy 63']].map(([k,m,t])=>`<div><input id="txtTK${k}"><select id="cbo${k}"><option value="">-</option></select><ul id="l${k}x" style="margin:0"></ul></div><script>txtTK${k}.addEventListener('input',()=>{const x=document.getElementById('l${k}x');x.innerHTML='';if(txtTK${k}.value==='${m}')setTimeout(()=>{x.innerHTML='<li>${m} ${t}</li>'},150)});txtTK${k}.addEventListener('keydown',e=>{const x=document.getElementById('l${k}x');if(e.key==='Enter'&&x.firstChild){x.innerHTML='';${S.chonHong===k?'':`cbo${k}.innerHTML='<option value="77">${t}</option>';txtTK${k}.value=''`}}});</script>`).join('')}
   <div id="ha" style="display:none"><input type="file" id="fileUpload"><button id="btnUpload">Upload</button></div><button id="btnKyCa">Lưu/Ký & In</button>`,
  `$q('#AnhPTTT a').onclick=()=>{ha.style.display=''};$q('#UpdatePTTT a').onclick=()=>{ha.style.display='none'};
   btnUpload.onclick=()=>{ev('upload '+fileUpload.files.length+' anh');${S.upAnh||"hop('Upload thành công')"}};
   btnKyCa.onclick=()=>kyCA(()=>{ev('DA KY PTTT mau='+cboMAUPTTT.value+' bd='+txtNGAYPHAUTHUATTHUTHUAT.value+' tg='+cboTHOIGIAN_PTTT_CBO.value+' ptv='+cboPHAUTHUATVIEN.value+' phu='+cboPHUMO1.value+' may='+cboMAMAY.value);hop('Lưu thành công',dong)});`);
 return null;
}
module.exports=async function(ten,S){
 const out=[];const P=(...a)=>out.push(a.join(' '));
 const SRC=fs.readFileSync(S.src||'/home/user/anhdungbvlg-dot/anhdung/Than-Nhan-Tao.user.js','utf8');
 const b=await chromium.launch(),c=await b.newContext({viewport:{width:1500,height:950}}),p=await c.newPage();
 try{
 await p.route('**/*',r=>{const h=r.request().resourceType()==='document'?htmlFor(r.request().url(),S):null;return h?r.fulfill({contentType:'text/html; charset=utf-8',body:h}):r.fulfill({status:404,body:''})});
 const dlg=[];S.dlg=dlg;p.on('dialog',async d=>{dlg.push(d.type()+': '+d.message());const a=S.traLoi?S.traLoi(d):true;if(d.type()==='prompt')await d.accept(typeof a==='string'?a:'');else a?await d.accept():await d.dismiss()});
 p.on('pageerror',e=>P('PAGEERROR',e.message));
 await p.addInitScript(([store,lech])=>{
  if(top!==self){Object.defineProperty(window,'Date',{value:top.Date});return}
  const D=Date;window.__lech=lech;const F=class extends D{constructor(...a){a.length?super(...a):super(D.now()+window.__lech)}static now(){return D.now()+window.__lech}};window.Date=F;
  const M=window.__GM=store;window.GM_getValue=(k,d)=>k in M?M[k]:d;window.GM_setValue=(k,v)=>{M[k]=v};window.GM_deleteValue=k=>{delete M[k]};window.GM_listValues=()=>Object.keys(M);window.GM_xmlhttpRequest=()=>{};window.unsafeWindow=window;
  try{sessionStorage.setItem('hisad.ca.pwd.session','x')}catch(_){}
 },[Object.assign({'dtnt.lines.v1':JSON.stringify(S.to),'hisad.ca.user.v1':'u','dtnt.mau.v1':JSON.stringify({thuoc:['MAU A'],vattu:['MAU A'],thuocDK:['MAU A'],vattuDK:['MAU A']}),'tnt.anh.v1':JSON.stringify({name:'a.png',type:'image/png',data:'data:image/png;base64,iVBORw0KGgo='})},S.gm||{}),S.lech||0]);
 await p.goto(BASE+'manager.jsp?func=../noitru/NTU02D021_BuongDieuTri&loaitiepnhan=3');
 await p.addScriptTag({content:SRC}); await p.waitForTimeout(700);
 const co=await p.evaluate(()=>!!document.getElementById('hisad-overlay'));
 if(!co){P('BANG KHONG MO: khung khoa =',await p.evaluate(()=>!!document.getElementById('hisad-khoa')));return {ten,out,ev:[],kq:[],dlg}}
 await p.evaluate(()=>document.getElementById('hisad-fab').click());await p.waitForTimeout(200);
 const chay=async(i)=>{await p.evaluate(()=>{document.getElementById('dt-kq').style.display='none'});
  await p.evaluate((i)=>{[...document.querySelectorAll('#hisad-ln-list button')].filter(x=>x.textContent==='▶')[i||0].click()},i);
  const t0=Date.now();while(Date.now()-t0<(S.toiDa||75000)){await p.waitForTimeout(250);if(S.giua)await S.giua(p);if(await p.evaluate(()=>document.getElementById('dt-kq').style.display==='block'))break;if(S.khongChay&&Date.now()-t0>4000)break}
  return p.evaluate(()=>({ev:EV.slice(),kq:[...document.querySelectorAll('#dt-kq > div')].map(x=>x.textContent)}))};
 let r; if(S.lam) r=await S.lam(p,chay,P); else r=await chay();
 const gm=await p.evaluate(()=>window.__GM);const log=await p.evaluate(()=>[...document.querySelectorAll('*')].length);
 return {ten,out,ev:r.ev,kq:r.kq,dlg,gm};
 }catch(e){P('LOI TEST',e.message.slice(0,300));return {ten,out,ev:[],kq:[],dlg:S.dlg||[]}}finally{await b.close()}
};
