const {chromium}=require('playwright'),fs=require('fs');
const src=fs.readFileSync(process.argv[2]||'/home/user/anhdungbvlg-dot/anhdung/KKB.user.js','utf8'),chi=(process.argv[3]||'').split(',').filter(Boolean);
const G='https://bvbacgiang.vncare.vn/vnpthis/main/',KB=G+'manager.jsp?func=../ngoaitru/NGT02K001_KB_MHC_vs2';
const MAIN=`<!doctype html><body style="font:13px Arial"><div id="tabHanhChinhTab"><a href="#">Danh sách bệnh nhân</a></div>
<ul><li id="tabDSTatCa" onclick="ve('all');return false"><a href="#">Tất cả</a></li><li id="tabDSKham" onclick="ve('dang');return false"><a href="#">Đang khám</a></li><li id="tabChoKham" onclick="ve('cho');return false"><a href="#">Chờ khám</a></li></ul>
<button id="toolbarIdbtnExam">Khám bệnh</button><div id="gview"><table id="grdDSBenhNhan"></table></div><div id="pop"></div><script>
window.BN=[{id:1,ma:'BN001',ten:'NGUYEN GIA A',ns:'01/01/1970',st:'dang',kb:'5001'},{id:2,ma:'BN002',ten:'TRAN GIA B',ns:'02/02/1965',st:'cho',kb:'5002'}];window.VIEC=[];window.CHON=null;
function ve(t){window.TAB=t;const g=document.getElementById('grdDSBenhNhan');g.innerHTML='';BN.filter(b=>t==='all'||b.st===t).forEach(b=>{const r=g.insertRow();r.className='jqgrow';r.id=b.id;const o={MABENHNHAN:b.ma,TENBENHNHAN:b.ten,NGAYSINH:b.ns,KHAMBENHID:b.kb,TIEPNHANID:'7'+b.kb,BENHNHANID:'9'+b.kb,HOSOBENHANID:'8'+b.kb,TRANGTHAIKHAMBENH:b.st==='dang'?'4':'1',TENTRANGTHAI:b.st==='dang'?'Đang khám':'Chờ khám',NGAYTIEPNHAN:'28/12/2026 08:00:00'};for(const k in o){const c=r.insertCell();c.setAttribute('aria-describedby','grdDSBenhNhan_'+k);c.title=c.textContent=o[k]}
 r.onclick=()=>{[...g.rows].forEach(x=>{x.classList.remove('ui-state-highlight');x.setAttribute('aria-selected','false')});r.classList.add('ui-state-highlight');r.setAttribute('aria-selected','true');CHON=b};r.ondblclick=()=>{VIEC.push('VAO KHAM '+b.ma);if(window.KET)return;b.st='dang';ve(TAB)};if(CHON&&CHON.ma===b.ma){r.classList.add('ui-state-highlight');r.setAttribute('aria-selected','true')}})}
function mo(id,url){const c=document.getElementById(id);if(c)c.remove();const f=document.createElement('iframe');f.id=id;f.src=url;f.style.cssText='width:900px;height:380px;display:block';document.getElementById('pop').append(f)}
document.getElementById('toolbarIdbtnExam').onclick=()=>{VIEC.push('MO KHAM '+(CHON?CHON.ma+' ('+CHON.st+')':'?'));if(CHON)setTimeout(()=>mo('dlgKhamifmView','${G}NGT02K002_KhamBenhHoiBenh.jsp?ma='+CHON.ma),200)};ve('all');<\/script></body>`;
const KHAM=ma=>`<!doctype html><body><input id="txtMABENHNHAN" value="${ma}"><input id="txtCHANDOANBANDAU"><input id="txtKHAMBENH_MACH" value="77"><input id="txtKHAMBENH_NHIETDO" value="36.6"><input id="txtKHAMBENH_NHIPTHO" value="19"><input id="txtKHAMBENH_SPO2" value="97"><input id="txtKHAMBENH_CANNANG" value="61"><input id="txtKHAMBENH_CHIEUCAO" value="165"><input id="txtKHAMBENH_HUYETAP_HIGH" value="125"><input id="txtKHAMBENH_HUYETAP_LOW" value="75"><textarea id="txtKHAMBENH_TOANTHAN"></textarea><textarea id="txtKHAMBENH_BOPHAN"></textarea>
<div><input id="txtMACHANDOANRAVIEN"><input id="txtCHANDOANRAVIEN"><input type="hidden" id="hidICD_RAVIEN"></div><div><input id="txtMACHANDOANRAVIEN_KEMTHEO"><textarea id="txtCHANDOANRAVIEN_KEMTHEO"></textarea></div>
<ul><li id="liHoiBenh"><a href="#" onclick="this.parentNode.className='active';return false">Hỏi bệnh</a></li></ul><textarea id="txtLYDOVAOVIEN"></textarea><textarea id="txtQUATRINHBENHLY"></textarea><textarea id="txtTIENSUBENH_BANTHAN"></textarea><textarea id="txtTIENSUBENH_GIADINH"></textarea>
<button id="btnXutri">Xử trí</button><button id="btnLuuDong">Lưu &amp; Đóng</button><button id="btnKyCa">Ký</button><script>
['txtMACHANDOANRAVIEN','txtMACHANDOANRAVIEN_KEMTHEO'].forEach(id=>{const e=document.getElementById(id);let u=null,ma='';const dong=()=>{if(u)u.remove();u=null};const nhan=()=>{const t='TEN BENH '+ma;if(id==='txtMACHANDOANRAVIEN'){e.value=ma;document.getElementById('txtCHANDOANRAVIEN').value=t;document.getElementById('hidICD_RAVIEN').value=ma}else{e.value='';const o=document.getElementById('txtCHANDOANRAVIEN_KEMTHEO');o.value+=(o.value?'; ':'')+ma+'-'+t}dong()};
 e.addEventListener('keyup',k=>{if(k.key==='Enter'){if(u)nhan();return}if(/Arrow/.test(k.key))return;ma=e.value.toUpperCase();dong();if(!ma)return;setTimeout(()=>{dong();u=document.createElement('ul');u.className='ui-autocomplete';const r=e.getBoundingClientRect();u.style.cssText='position:absolute;margin:0;background:#fff;left:'+r.left+'px;top:'+(r.bottom+scrollY)+'px';u.innerHTML='<li>'+ma+' - TEN BENH '+ma+'</li>';u.firstChild.onclick=nhan;document.body.append(u)},150)})});
['btnLuuDong','btnKyCa'].forEach(i=>document.getElementById(i).onclick=()=>parent.VIEC.push('KHAM BAM '+i));
document.getElementById('btnXutri').onclick=()=>{parent.VIEC.push('XU TRI');parent.QT=document.getElementById('txtQUATRINHBENHLY').value;setTimeout(()=>parent.mo('dlgPhieuKBifmView','${G}NGT02K005_phieukhambenh.jsp?ma=${ma}'),200)};<\/script></body>`;
const op=a=>a.map(([v,t])=>`<option value="${v}">${t}</option>`).join('');
const PKB=`<!doctype html><body><textarea id="txtKHAMBENH_PPDIEUTRI"></textarea><textarea id="txtLYDOVAONOITRU"></textarea><select id="cboKETQUADIEUTRIID">${op([['','--Chọn--'],['1','1 - Khỏi'],['3','3 - Không thay đổi']])}</select>
<select id="cboXUTRIKHAMBENHID">${op([['','--Chọn--'],['1','1-Cấp toa cho về'],['2','2-Hẹn khám'],['6','6-Nhập viện'],['7','7-Chuyển viện'],['9','9-Khác']])}</select><select id="cboKHOA" style="display:none">${op([['','--Chọn--'],['139537','Khoa Hồi Sức cấp cứu - chống độc'],['139538','Khoa Nội'],['139539','Khoa Truyền Nhiễm'],['139541','Khoa Nhi']])}</select>
<select id="cboLANHDAOKHOAID">${op([['','--Chọn--'],['11','LD KHOA GIA']])}</select><select id="cboLANHDAOVIENID">${op([['','--Chọn--'],['21','LD VIEN GIA']])}</select><button id="btnLuu">Lưu</button><button id="btnKySoLuu">Ký số &amp; lưu</button><script>
let cu='';document.getElementById('cboXUTRIKHAMBENHID').onchange=e=>{const v=e.target.value;if(v===cu)return;cu=v;document.getElementById('cboKHOA').style.display=v==='6'?'':'none';if(v==='7')setTimeout(()=>parent.mo('dlgXuTriifmView','${G}NGT02K009_ChuyenVien.jsp'),200)};
['btnLuu','btnKySoLuu'].forEach(i=>document.getElementById(i).onclick=()=>parent.VIEC.push('PKB BAM '+i));<\/script></body>`;
const BV=[['24011','Bệnh viện Đa khoa Bắc Ninh số 1'],['24279','Bệnh viện Ung Bướu Bắc Ninh'],['24023','Bệnh viện Nội tiết Bắc Ninh'],['24022','Bệnh viện Sản - Nhi Bắc Ninh số 1'],['24254','Bệnh viện Phổi Bắc Ninh số 1']];
const CV=`<!doctype html><body><textarea id="txtDAUHIEULAMSANG"></textarea><textarea id="txtQUATRINHBENHLY"></textarea><input id="txtTENDICHVUKT"><input id="txtTHUOC"><input id="txtHUONGDIEUTRI"><input type="radio" id="radCHUYEN1NAM_CO"><input id="txtTHOIGIANCHUYENVIEN" value="28/12/2026 09:55:00">
<input id="txtMABENHVIENCHUYENDEN"><input type="hidden" id="hidMABENHVIENCHUYENDEN"><input type="hidden" id="hidBENHVIENID"><input id="txtMACHUYENVIEN"><select id="cboCHUYENVIENDEN">${op([['','']].concat(BV))}</select><input id="txtDIACHIBV"><button id="btnKyCa">Ký số &amp; lưu</button><script>
document.getElementById('txtQUATRINHBENHLY').value=parent.QT||'';const BV=${JSON.stringify(BV)},o=document.getElementById('txtMABENHVIENCHUYENDEN');let m=null;o.addEventListener('keyup',()=>{if(m)m.remove();const v=o.value;setTimeout(()=>{if(m)m.remove();m=document.createElement('div');m.className='cg-autocomplete';BV.filter(b=>b[0].startsWith(v)).forEach(b=>{const d=document.createElement('div');d.className='cg-colItem';d.innerHTML='<span>'+b[0]+'</span> <span>'+b[1]+'</span>';d.onclick=()=>{o.value=b[0];hidMABENHVIENCHUYENDEN.value=b[0];hidBENHVIENID.value='99';cboCHUYENVIENDEN.value=b[0];txtDIACHIBV.value='DIA CHI GIA';m.remove();m=null};m.append(d)});document.body.append(m)},200)});
document.getElementById('btnKyCa').onclick=()=>parent.VIEC.push('CV BAM KY');<\/script></body>`;
const MD={khamToanThan:'MAU toan than',khamBoPhan:'MAU bo phan',chanDoanBanDau:'MAU viem phe quan',icdChinh:'J20.9',tenBenh:'Viêm phế quản',icdPhu:'I10',lyDoVaoVien:'MAU ho sot',quaTrinhBenhLy:'MAU qua trinh 3 ngay',tienSuBanThan:'MAU khoe',tienSuGiaDinh:'MAU gd khoe'};
const L15={no:101,name:'KIEU 15 THUONG',kieu:15,data:Object.assign({},MD,{quaTrinhBenhLy:'K15 qua trinh',lyDoVaoVien:'K15 ly do'}),cls:[]};
const LM={no:102,name:'MAU BENH VPQ',kieu:15,data:MD,cls:[],mau:{ids:['m1'],khoas:['k_noi'],v:{mach:'88',spo2:'96',nhipTho:'21'},sig:''}};
const KT=[
 ['1','Kiểu 15 → chạy → sửa tay → NHẬP VIỆN Nội',{l:L15,chay:1,sua:1,nut:'[data-nv=k_noi]'}],
 ['2','Kiểu 15 → chạy → sửa tay → CHUYỂN VIỆN Đa Khoa',{l:L15,chay:1,sua:1,nut:'[data-ct="0"]'}],
 ['3','Kiểu 15 → KHÔNG chạy, bấm thẳng HSCC, để trống sinh hiệu',{l:L15,nut:'[data-nv=k_hscc]'}],
 ['4','Mẫu bệnh → bấm thẳng NHẬP VIỆN Nhi',{l:LM,sh:1,nut:'[data-nv=k_nhi]'}],
 ['5','Mẫu bệnh → bấm thẳng CHUYỂN VIỆN Phổi',{l:LM,sh:1,nut:'[data-ct="4"]'}],
 ['6','Mẫu bệnh → chạy (Kiểu 15) → sửa tay → Truyền nhiễm',{l:LM,sh:1,chay:1,sua:1,nut:'[data-nv=k_ngoai]'}],
 ['7','Mẫu bệnh → chạy → Viện Khác',{l:LM,sh:1,chay:1,nut:'[data-ct=khac]'}],
 ['8','Mẫu bệnh thiếu nhiệt độ/cân nặng/HA → bấm Nội',{l:LM,nut:'[data-nv=k_noi]'}],
 ['9','Popup đang mở BN A, đổi sang BN B rồi bấm Nội',{l:L15,chay:1,doi:1,nut:'[data-nv=k_noi]'}],
 ['10','BN CHỜ KHÁM: mẫu bệnh → bấm thẳng Nội',{l:LM,sh:1,bn:1,nut:'[data-nv=k_noi]'}],
 ['11','BN CHỜ KHÁM: mẫu bệnh → chạy (Kiểu 15) → Nội',{l:LM,sh:1,bn:1,chay:1,nut:'[data-nv=k_noi]'}],
 ['12','Đang chạy Kiểu 15 → bấm vào ô đang chạy để huỷ',{l:L15,chay:1,huy:1}],
 ['15','BN CHỜ KHÁM: mẫu bệnh → bấm thẳng CHUYỂN VIỆN Đa Khoa',{l:LM,sh:1,bn:1,nut:'[data-ct="0"]'}],
 ['16','BN CHỜ KHÁM: đang Vào khám thì bấm vào ô để huỷ',{l:LM,sh:1,bn:1,nut:'[data-nv=k_noi]',huyXT:1}],
 ['17','BN CHỜ KHÁM nhưng HIS không cho vào khám → Nội',{l:LM,sh:1,bn:1,ket:1,nut:'[data-nv=k_noi]'}],
 ['18','Danh sách ghi Chờ khám nhưng BN đã ở thẻ Đang khám → Nội',{l:LM,sh:1,bn:1,cu:1,nut:'[data-nv=k_noi]'}],
 ['14','Bấm BN rồi bấm mẫu bệnh NGAY → Nội',{l:LM,sh:1,nhanh:1,nut:'[data-nv=k_noi]'}],
 ['13','Đang chạy Nhập viện → bấm vào ô đang chạy để huỷ',{l:LM,sh:1,nut:'[data-nv=k_noi]',huyXT:1}]];
(async()=>{const b=await chromium.launch(),ra={};
 const mot=async([so,ten,k])=>{const c=await b.newContext({timezoneId:'Asia/Ho_Chi_Minh',viewport:{width:1500,height:950}}),p=await c.newPage(),loi=[],hoi=[];p.on('pageerror',e=>loi.push(e.message.slice(0,140)));p.on('dialog',x=>{hoi.push(x.message().replace(/\s+/g,' ').slice(0,190));x.accept()});
  await c.route('**/*',r=>{const u=r.request().url(),f=x=>r.fulfill({contentType:'text/html; charset=utf-8',body:x});if(r.request().resourceType()!=='document')return r.abort();if(/NGT02K002/.test(u))return f(KHAM(new URL(u).searchParams.get('ma')));if(/NGT02K005/.test(u))return f(PKB);if(/NGT02K009/.test(u))return f(CV);return f(MAIN)});
  await p.addInitScript(([ls,l])=>{if(window.top!==window)return;const D=Date;window.Date=class extends D{constructor(...a){a.length?super(...a):super(D.now()+l)}static now(){return D.now()+l}};
   const M=window.__M={'hisad.lines.v1':JSON.stringify(ls),'hisad.lines.k15.v1':1};window.GM_getValue=(k,x)=>k in M?M[k]:x;window.GM_setValue=(k,v)=>{M[k]=v};window.GM_deleteValue=k=>{delete M[k]};window.GM_listValues=()=>Object.keys(M);window.GM_addStyle=()=>{};window.unsafeWindow=window;window.GM_xmlhttpRequest=o=>setTimeout(()=>o.onerror&&o.onerror({}),20)},[[L15,LM],Date.UTC(2026,11,28,3)-Date.now()]);
  await p.goto(KB);await p.addScriptTag({content:src});await p.waitForTimeout(1500);
  const mo=()=>p.evaluate(()=>{const o=document.getElementById('hisad-overlay');if(o.style.display!=='flex')document.getElementById('hisad-open-ws').click()});
  const chonBN=async i=>{await p.evaluate(t=>{const e=[...document.querySelectorAll('#hisad-bn-list *')].filter(x=>x.textContent.includes(t)).pop();if(!e)throw new Error('cot do khong co '+t);e.click()},i?'TRAN GIA B':'NGUYEN GIA A');await p.waitForTimeout(k.nhanh?500:3500)};
  const cho=async(fn,ms)=>{for(let t=Date.now();Date.now()-t<ms;){if(await p.evaluate(fn))return true;await p.waitForTimeout(150)}return false};
  const hop=()=>p.evaluate(()=>{const x=document.getElementById('hisad-runbox');return x.style.display==='none'?'(an)':x.innerText.replace(/\s+/g,' ').slice(0,240)});
  let gc='';
  try{if(k.doi)await p.evaluate(()=>{BN[1].st='dang';ve('all')});await mo();await cho(()=>/GIA A/.test(document.getElementById('hisad-bn-list').textContent),9000);await chonBN(k.bn);
   await p.evaluate(t=>{[...document.querySelectorAll('#hisad-ln-list *')].filter(x=>x.textContent.trim().startsWith(t)&&x.children.length===0).pop().click()},k.l.name);await p.waitForTimeout(500);
   if(k.sh)await p.evaluate(()=>{for(const [i,v] of [['f-nhietdo','38,5'],['f-cannang','52'],['f-hah','130'],['f-hal','80'],['f-chieucao','170']]){const e=document.getElementById(i);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))}});
   if(k.chay){await p.evaluate(()=>document.getElementById('hisad-run').click());
    if(k.huy){await p.waitForTimeout(6500);const h1=await hop();await p.evaluate(()=>document.getElementById('hisad-runbox').click());await p.waitForTimeout(2500);gc+=' | truoc huy: '+h1.slice(0,60)+' | sau huy: '+await hop()+', bang mo: '+await p.evaluate(()=>document.getElementById('hisad-overlay').style.display)+', nut Bat Dau: '+await p.evaluate(()=>document.getElementById('hisad-run').textContent+'/'+document.getElementById('hisad-run-state').textContent)}
    else{await cho(()=>/Xong|Lỗi/.test(document.getElementById('hisad-rb-title').textContent),45000);gc+=' | sau chay: '+(await hop()).slice(0,110)}}
   const fr=n=>p.frames().find(f=>f.url().includes(n));
   if(k.sua)await fr('NGT02K002').evaluate(()=>{document.getElementById('txtKHAMBENH_BOPHAN').value='SUA TAY bo phan';document.getElementById('txtKHAMBENH_MACH').value='99'});
   if(k.nut){if(k.chay)await p.evaluate(()=>document.getElementById('hisad-runbox').click());await mo();await p.waitForTimeout(1300);if(k.doi){await chonBN(1);await p.evaluate(()=>{[...document.querySelectorAll('#hisad-ln-list *')].filter(x=>x.textContent.trim().startsWith('KIEU 15 THUONG')&&x.children.length===0).pop().click()});await p.waitForTimeout(400)}
    if(k.ket)await p.evaluate(()=>{window.KET=1});if(k.cu)await p.evaluate(()=>{BN[1].st='dang'});const mo1=await p.evaluate(s=>document.querySelector('#hisad-xt '+s).disabled,k.nut);const n0=hoi.length;await p.evaluate(s=>document.querySelector('#hisad-xt '+s).click(),k.nut);
    if(k.huyXT){await p.waitForTimeout(2500);const h1=await hop();await p.evaluate(()=>document.getElementById('hisad-runbox').click());await p.waitForTimeout(3000);gc+=' | truoc huy: '+h1.slice(0,70)+' | sau huy: '+await hop()+', nut mo lai: '+!(await p.evaluate(s=>document.querySelector('#hisad-xt '+s).disabled,k.nut))}
    else{await p.waitForTimeout(400);if(hoi.length===n0)await cho(()=>/Xong|Lỗi/.test(document.getElementById('hisad-rb-title').textContent),70000);gc+=' | nut '+(mo1?'BI KHOA':'bam duoc')+' | ket qua: '+await hop()}}
   const d=async(n,ids)=>{const f=fr(n);return f?await f.evaluate(ids=>ids.map(i=>{const e=document.getElementById(i);return i.replace(/^(txt|cbo|hid)|KHAMBENH_/g,'')+'='+(e?(e.tagName==='SELECT'&&e.selectedOptions[0]?e.selectedOptions[0].textContent:e.type==='radio'?e.checked:e.value):'?')}).join(' ; '),ids):'(khong mo)'};
   ra[so]='## '+so+'. '+ten+gc+'\n   KHAM: '+await d('NGT02K002',['txtMABENHNHAN','txtCHANDOANBANDAU','txtKHAMBENH_TOANTHAN','txtKHAMBENH_BOPHAN','txtKHAMBENH_MACH','txtKHAMBENH_NHIETDO','txtKHAMBENH_HUYETAP_HIGH','txtKHAMBENH_NHIPTHO','txtKHAMBENH_SPO2','txtKHAMBENH_CANNANG','txtKHAMBENH_CHIEUCAO','hidICD_RAVIEN','txtCHANDOANRAVIEN_KEMTHEO','txtLYDOVAOVIEN','txtQUATRINHBENHLY','txtTIENSUBENH_BANTHAN'])+
    '\n   PHIEU KB: '+await d('NGT02K005',['txtKHAMBENH_PPDIEUTRI','cboXUTRIKHAMBENHID','cboKHOA','txtLYDOVAONOITRU','cboKETQUADIEUTRIID','cboLANHDAOKHOAID','cboLANHDAOVIENID'])+'\n   CHUYEN VIEN: '+await d('NGT02K009',['txtDAUHIEULAMSANG','txtTENDICHVUKT','txtTHUOC','txtHUONGDIEUTRI','radCHUYEN1NAM_CO','txtTHOIGIANCHUYENVIEN','txtMABENHVIENCHUYENDEN','cboCHUYENVIENDEN','txtDIACHIBV'])+
    '\n   HIS: '+(await p.evaluate(()=>VIEC)).join(' > ')+' | hoi: '+(hoi.join(' // ')||'khong')+' | loi JS: '+(loi.join(';')||'khong');
   if(so==='1')await p.screenshot({path:'/tmp/claude-0/s/205707336825/scratchpad/kham1.png'});
  }catch(e){ra[so]='## '+so+'. '+ten+' !! '+e.message.slice(0,300)+gc+' | hop: '+await hop().catch(()=>'')+' | hoi: '+hoi.join(' // ')+' | loi: '+loi.join(';')}
  await c.close()};
 const ds=KT.filter(x=>!chi.length||chi.includes(x[0]));for(let i=0;i<ds.length;i+=5)await Promise.all(ds.slice(i,i+5).map(mot));
 console.log(ds.map(x=>ra[x[0]]).join('\n'));await b.close()})();
