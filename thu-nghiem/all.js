const run=require('./run');
const A={ten:'NGUYỄN VĂN AN',ns:'1960',id:'111',kb:'9001'};
const to=(o={})=>[Object.assign({no:1,name:'To',kieu:1,tg:'00:30',data:{dienBien:'on dinh',mach:'80'},cls:[],thuocMau:'MAU A',vattuMau:'',bn:{hoTen:A.ten,maBN:'',namSinh:'1960',gioiTinh:'Nam'}},o)];
const OK="hop('Lưu thành công')";
(async()=>{
 const T={
 0:['0. Binh thuong',{luoi:[A],to:to(),luuThuoc:OK}],
 1:['1. Phieu thuoc KHONG luu duoc -> co ky to khong?',{luoi:[A],to:to(),luuThuoc:"hop('Thuốc A không đủ số lượng trong kho')"}],
 2:['2. HIS hoi cau co ten BN la Huy',{luoi:[{...A,ten:'NGUYỄN VĂN HUY'}],to:to({bn:{hoTen:'NGUYỄN VĂN HUY',maBN:'',namSinh:'1960'}}),luuThuoc:"hop('Bệnh nhân NGUYỄN VĂN HUY đã được kê đơn trong ngày, có tiếp tục không?',()=>{ev('bam CO');hop('Lưu thành công')},()=>ev('script bam KHONG'))"}],
 3:['3. De bang mo qua dem roi bam chay',{luoi:[A],to:to(),luuThuoc:OK,truoc:async p=>{await p.evaluate(()=>document.querySelector('#hisad-ln-list .hisad-item').click());await p.waitForTimeout(900);await p.evaluate(()=>{window.__lech+=86400000});console.log('ngay luc bam chay:',await p.evaluate(()=>new Date().toLocaleDateString('vi-VN')))}}],
 4:['4. To cua An sinh 1950, luoi chi co An sinh 1960',{luoi:[A],to:to({bn:{hoTen:A.ten,maBN:'',namSinh:'1950'}}),luuThuoc:OK}],
 5:['5. Dich vu bam ma HIS khong chon',{luoi:[A],to:to({cls:['XETNGHIEM100'],thuocMau:''}),maXN:'XETNGHIEM100',luuThuoc:OK}],
 6:['6. Sang 01/01/2027',{luoi:[A],to:to(),luuThuoc:OK,chiKhoa:true,lech:new Date(2027,0,1,0,5)-Date.now()}]};
 for(const k of (process.argv[2]||'0,1,2,3,4,5,6').split(',')) try{await run(...T[k])}catch(e){console.log('LOI TEST',k,e.message.slice(0,400))}
})();
