const run=require('./run2');
const A={ten:'NGUYỄN VĂN AN',ns:'1960',id:'111',kb:'9001'};
const BN={hoTen:A.ten,maBN:'',namSinh:'1960',gioiTinh:'Nam'};
const to=(o={},b={})=>[Object.assign({no:1,name:'To',kieu:1,tg:'00:30',data:{dienBien:'on dinh'},cls:[],thuocMau:'MAU A',vattuMau:'MAU A',bn:{...BN,...b}},o)];
const PT={cls:['XETNGHIEM100','PTTT1613'],ptv:'LGG.111',phu:'LGG.222',maMay:'MT.1.2SXA3X63',trinhTu:'phai',thuocDK:'MAU A',vattuDK:'MAU A'};
const T={
 TM1:['1613 + tiem duoi da + tiem tinh mach, chung 1 phieu',{luoi:[A],to:to({...PT,cls:['XETNGHIEM100','PTTT1613','PTTT975','PTTT979']})}],
 TM2:['1613 + tiem tinh mach, HIS tach 2 phieu cung gio',{luoi:[A],to:to({...PT,cls:['PTTT1613','PTTT979']}),tach:1}],
 TM3:['Chi tiem tinh mach, khong 1613',{luoi:[A],to:to({cls:['PTTT979']})}],
 TM4:['Tiem tinh mach HIS khong nhan',{luoi:[A],to:to({cls:['PTTT979']}),dv:{PTTT979:'diec'}}],
 TM5:['Tick tren bang',{luoi:[A],to:to({cls:[]}),lam:async(p,chay,P)=>{await p.evaluate(()=>document.querySelector('#hisad-ln-list .hisad-item').click());await p.waitForTimeout(700);
  await p.evaluate(()=>[...document.querySelectorAll('button')].find(x=>/✎ Nhập/.test(x.textContent)&&x.offsetWidth).click());await p.waitForTimeout(500);
  P('nhom thu thuat: '+await p.evaluate(()=>[...document.querySelectorAll('label')].filter(x=>/Tiêm|Thận nhân tạo chu/.test(x.textContent)&&x.querySelector('input[type=checkbox]')).map(x=>x.textContent.trim()).join(' | ')));
  await p.evaluate(()=>{const l=[...document.querySelectorAll('label')].find(x=>/Tiêm tĩnh mạch/.test(x.textContent));l.scrollIntoView({block:'center'});l.querySelector('input').click()});await p.waitForTimeout(500);await p.screenshot({path:'/tmp/claude-0/s/205707336825/scratchpad/tm.png'});return chay()}}],
 tron:['Tron PTTT, chay thong',{luoi:[A],to:to(PT)}],
 thuong:['To khong PTTT',{luoi:[A],to:to()}],
 L1:['L1 thuoc khong du',{luoi:[A],to:to(),luuThuoc:"hop('Thuốc A không đủ số lượng trong kho')"}],
 L1b:['L1 thuoc khong du, co PTTT',{luoi:[A],to:to(PT),luuThuoc:"hop('Thuốc A không đủ số lượng trong kho')"}],
 L1c:['Popup thuoc khong mo',{luoi:[A],to:to(),khongMoThuoc:1}],
 L2:['L2 de qua dem',{luoi:[A],to:to(),lam:async(p,chay)=>{await p.evaluate(()=>document.querySelector('#hisad-ln-list .hisad-item').click());await p.waitForTimeout(700);await p.evaluate(()=>{window.__lech+=86400000});return chay()}}],
 L2b:['L2 tu go ngay cu',{luoi:[A],to:to(),lam:async(p,chay)=>{await p.evaluate(()=>document.querySelector('#hisad-ln-list .hisad-item').click());await p.waitForTimeout(700);await p.evaluate(()=>{const e=document.getElementById('dt-f-tgNgay');e.value='27/12/2026';e.dispatchEvent(new Event('input',{bubbles:true}))});return chay()}}],
 L3:['L3 trung ten khac nam sinh',{luoi:[A],to:to({},{namSinh:'1950'}),khongChay:1}],
 L3b:['L3 hai nguoi cung ten cung nam, to co ma',{luoi:[{...A,id:'222',kb:'9002'},A],to:to({},{id:'111'})}],
 L3c:['L3 ma khac, cung ten nam -> hoi, bam Huy',{luoi:[A],to:to({},{id:'999'}),khongChay:1,traLoi:()=>false}],
 L4:['L4 HIS khong nhan',{luoi:[A],to:to({cls:['XETNGHIEM100','XETNGHIEM98']}),dv:{XETNGHIEM100:'diec'}}],
 L4b:['L4 lan 2 moi nhan',{luoi:[A],to:to({cls:['XETNGHIEM100','XETNGHIEM98']}),dv:{XETNGHIEM100:'lan2'}}],
 L4c:['L4 nhan nhung khong co dau chon',{luoi:[A],to:to({cls:['XETNGHIEM100','XETNGHIEM98']}),dv:{XETNGHIEM100:'khongdau',XETNGHIEM98:'khongdau'}}],
 L5:['L5 sang 01/01/2027',{luoi:[A],to:to(),lech:new Date(2027,0,1,3,5)-Date.now()}],
 L6:['L6 BN ten Huy',{luoi:[{...A,ten:'NGUYỄN VĂN HUY'}],to:to({},{hoTen:'NGUYỄN VĂN HUY'}),luuThuoc:"hop('Bệnh nhân NGUYỄN VĂN HUY đã được BS Đỗ Văn Huy kê đơn trong ngày, có tiếp tục không?',()=>{ev('bam CO');hop('Lưu thành công')},()=>ev('bam KHONG'))"}],
 L6b:['L6 HIS hoi huy that',{luoi:[{...A,ten:'NGUYỄN VĂN HUY'}],to:to({},{hoTen:'NGUYỄN VĂN HUY'}),luuThuoc:"hop('Bệnh nhân NGUYỄN VĂN HUY có phiếu cũ, bạn có muốn hủy phiếu cũ không?',()=>{ev('bam CO');hop('Lưu thành công')},()=>ev('bam KHONG'))"}],
 L7:['L7 chay 2 lan, lan 2 bam Huy',{luoi:[A],to:to(),lam:async(p,chay)=>{const a=await chay();p.context().__x=1;const S=module.S;S.khongChay=1;await p.waitForTimeout(4000);S.traLoi=()=>false;await p.evaluate(()=>document.getElementById('hisad-fab').click());const b=await chay();return {ev:b.ev,kq:a.kq.concat('--- lan 2 ---',b.kq)}}}],
 L8:['L8 sinh hieu cu',{luoi:[A],to:to({data:{dienBien:'on dinh',mach:'80',canNang:'52',chieuCao:'160'},ngayVit:'26/12/2026'})}],
 L8b:['L8 go sinh hieu hom nay',{luoi:[A],to:to({data:{dienBien:'on dinh',mach:'80'},ngayVit:'26/12/2026'}),lam:async(p,chay)=>{await p.evaluate(()=>document.querySelector('#hisad-ln-list .hisad-item').click());await p.waitForTimeout(700);await p.evaluate(()=>{const e=document.getElementById('dt-f-mach');e.value='91';e.dispatchEvent(new Event('input',{bubbles:true}))});return chay()}}],
 L9:['L9 PTTT chua het gio: van ky, co canh bao',{luoi:[A],to:to(PT),lech:new Date(2026,11,28,2,0)-Date.now()}],
 L10:['L10 anh loi',{luoi:[A],to:to(PT),upAnh:"hop('Lỗi upload file, vui lòng thử lại')"}],
 X1:['Khong chon duoc PTV',{luoi:[A],to:to(PT),chonHong:'PHAUTHUATVIEN'}],
 X2:['HIS doi TG chi dinh sau khi dien',{luoi:[A],to:to(),doiTG:1}],
 X3:['Khong co o TG chi dinh',{luoi:[A],to:to(),khongTG:1}],
 X4:['Huy giua chung khi dang ky to',{luoi:[A],to:to(),huyLucKy:1,giua:async p=>{if(await p.evaluate(()=>EV.some(x=>x.startsWith('bam luu phieu vattu'))&&!document.getElementById('divDlgTaoPhieuThuoc02D015ifmView'))){await p.waitForTimeout(1500);await p.evaluate(()=>document.getElementById('hisad-stop').click())}}}],
 X5:['Popup to dang mo san',{luoi:[A],to:to(),khongChay:1,lam:async(p,chay)=>{await p.evaluate(()=>{window.BN='NGUYỄN VĂN AN';window.TOMO={so:'DT0009999',tg:'20/12/2026 08:00'};khung('divDlgPhieuDieuTriifmView','manager.jsp?func=NGT02K015_PhieuDT')});await p.waitForTimeout(800);return chay()}}],
 P1:['Chi phieu PTTT cho to da co',{luoi:[A],to:to({...PT}),lam:async(p,chay)=>{await p.evaluate(()=>{window.BN='NGUYỄN VĂN AN';TOS.push({so:'DT0001234',tg:'28/12/2026 00:30'});CK.push({tg:'28/12/2026 00:30'});document.querySelector('#hisad-ln-list .hisad-item').click()});await p.waitForTimeout(700);await p.evaluate(()=>document.getElementById('dt-run-pttt').click());const t0=Date.now();while(Date.now()-t0<60000){await p.waitForTimeout(300);if(await p.evaluate(()=>document.getElementById('dt-kq').style.display==='block'))break}return p.evaluate(()=>({ev:EV.slice(),kq:[...document.querySelectorAll('#dt-kq > div')].map(x=>x.textContent)}))}}],
 P2:['To cu chua co ma BN, chay xong tu nho ma; thieu mau VT',{luoi:[A],to:to({vattuMau:'',thuocMau:''}),lam:async(p,chay,P)=>{const r=await chay();P('bn trong to: '+await p.evaluate(()=>JSON.stringify(JSON.parse(__GM['dtnt.lines.v1'])[0].bn)));return r}}],
 K1:['Ton kho loi thoang qua, lan 2 duoc',{luoi:[A],to:to(PT),luuDK:"window.LL=(window.LL||0)+1;LL<2?hop('Không lấy được thông tin tồn kho thuốc A.T Test inj.'):hop('Lưu thành công')"}],
 K2:['Ton kho loi han -> dung cho, F9, bam Huy (chua luu)',{luoi:[A],to:to(PT),luuDK:"hop('Không lấy được thông tin tồn kho thuốc A.T Test inj.')",traLoi:d=>!/đã lưu trên HIS chưa/.test(d.message()),giua:async p=>{const t=await p.evaluate(()=>{const x=document.getElementById('hisad-runbox');return /⏸/.test(x.textContent)?x.textContent:''});if(t){console.log('O CAM: '+t);await p.waitForTimeout(400);await p.keyboard.press('F9');await p.waitForTimeout(1500)}}}],
 K3:['Phieu thuoc chinh: ton kho loi thoang qua',{luoi:[A],to:to(),luuThuoc:"window.LL=(window.LL||0)+1;LL<3?hop('Không lấy được thông tin tồn kho thuốc A.T Test inj.'):hop('Lưu thành công')"}],
 H1:['Nap mau xong HIS doi kho ve Kho Chinh 1 lan',{luoi:[A],to:to(),napKho:"cboMA_KHO.value='1'"}],
 H2:['Phieu chinh khong co Kho Than',{luoi:[A],to:to(),khoChinh:'<select id="cboMA_KHO"><option value="1">Kho Chính (1)</option><option value="2">Kho Lẻ (2)</option></select>'}],
 H3:['HIS cu doi kho lai mai',{luoi:[A],to:to(),napKho:"cboMA_KHO.value='1';cboMA_KHO.onchange=()=>setTimeout(()=>cboMA_KHO.value='1',50)"}],
 H4:['Doi kho lam mat dong',{luoi:[A],to:to(),napKho:"cboMA_KHO.value='1';cboMA_KHO.onchange=()=>{g.innerHTML=''}"}],
 N2:['Ban kem danh sach: mo len co san',{luoi:[A],to:to(PT),src:'/home/user/Than-Nhan-Tao-kem-danh-sach.user.js',lam:async(p)=>{await p.evaluate(()=>document.querySelector('#hisad-ln-list .hisad-item').click());await p.waitForTimeout(500);return p.evaluate(()=>({ev:['ptv '+JSON.parse(__GM['tnt.nv.v1']).ptv.length+' phu '+JSON.parse(__GM['tnt.nv.v1']).phu.length],kq:[...document.querySelectorAll('#dt-ptv option,#dt-phu option')].map(x=>x.textContent)}))}}],
 N3:['Ban kem danh sach: chay tron',{luoi:[A],to:to(PT),src:'/home/user/Than-Nhan-Tao-kem-danh-sach.user.js'}],
 V1:['Khong chon duoc Phu',{luoi:[A],to:to(PT),chonHong:'PHUMO1'}],
 V2:['Chua chon Phu',{luoi:[A],to:to({...PT,phu:''})}],
 N1:['L11 danh sach dan vao',{luoi:[A],to:to(),lam:async(p)=>{await p.evaluate(()=>document.querySelector('#hisad-ln-list .hisad-item').click());await p.waitForTimeout(500);await p.evaluate(()=>{const e=document.getElementById('dt-ptv');e.value='__them';e.dispatchEvent(new Event('change',{bubbles:true}))});return p.evaluate(()=>({ev:[__GM['tnt.nv.v1']],kq:[...document.querySelectorAll('#dt-ptv option,#dt-phu option')].map(x=>x.textContent)}))},traLoi:d=>d.type()==='prompt'?'PTV|LGG.111|Lê Văn Thử; PHU|LGG.222|Trần Thị Mẫu; PHU|LGG.333|Đỗ Văn C':true}],
};
(async()=>{const ks=process.argv[2]?process.argv[2].split(','):Object.keys(T);let i=0;const SRC=process.env.SRC;
 const W=async()=>{while(i<ks.length){const k=ks[i++],[ten,S]=T[k];if(SRC)S.src=SRC;if(k==='L7')module.S=S;const r=await run(ten,S);
  console.log('\n##### '+k+' '+r.ten+(r.out.length?'\n!! '+r.out.join('\n!! '):'')+'\nHIS: '+r.ev.join('\n     ')+'\nKQ:  '+r.kq.filter(x=>!/^⏱|^Phiếu thuốc, vật tư/.test(x)).join('\n     ')+(r.dlg.length?'\nHOI: '+r.dlg.map(x=>x.replace(/\n+/g,' / ')).join('\n     '):'')+(k==='tron'&&r.gm?'\nNV: '+r.gm['tnt.nv.v1']+'\nCHAY: '+r.gm['tnt.chay.v1']:''))}};
 await Promise.all([1,2,3,4,5].map(W))})();
