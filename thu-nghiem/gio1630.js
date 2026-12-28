const s=require('fs').readFileSync('/home/user/anhdungbvlg-dot/anhdung/KKB.user.js','utf8');
const a=s.indexOf("const nowS = n.getHours()"),z=s.indexOf("if (!capT || lo > hi) {",a),y=s.indexOf("const pick = withSec ?",z),w=s.indexOf("addTxt = 'random '",y);
const f=new Function('R','n','m','p2',s.slice(a,z)+"let out;if(!capT||lo>hi)return 'DUNG CHO chinh tay';"+s.slice(y,w)+'return out;');
const p2=x=>String(x).padStart(2,'0');
const kieu=[['COPD (kieu 4)',{minAdd:6,maxAdd:90,caps:[{before:'11:30',cap:'11:30'},{cap:'16:30'}]}],['Cap thuoc tuyen giap (kieu 14)',{minAdd:6,caps:[{before:'11:30',cap:'11:30'},{cap:'16:30'}]}]];
for(const [t,R] of kieu)for(const g of ['14:00','15:30','16:00','16:15','16:20','16:23','16:24','16:25','16:30','17:00']){const [h,m]=g.split(':').map(Number),r=[];for(let i=0;i<20000;i++)r.push(f(R,new Date(2026,11,28,h,m,0),['x','1','2','3'],p2));r.sort();console.log(t.padEnd(32)+' bam luc '+g+' → gio ket thuc '+(r[0]===r[r.length-1]?r[0]:r[0]+' … '+r[r.length-1]))}
