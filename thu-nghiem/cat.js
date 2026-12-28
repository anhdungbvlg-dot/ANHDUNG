const fs=require('fs'),acorn=require('/tmp/claude-0/s/205707336825/scratchpad/node_modules/acorn'),{ESLint}=require('/opt/node22/lib/node_modules/eslint');
const F='/home/user/anhdungbvlg-dot/anhdung/KKB.user.js';
const BO=new Set(('IS_SELDEPT IS_FRMMAIN IS_PHC IS_DTNT IS_NOITRU DTNT_URL PHC_URL KB2_URL SELDEPT_URL ORIGIN_BASE SD_KHOA_SEL SD_KHOA_TXT SD_PHONG_SEL SD_PHONG_TXT SD_BTN_OK N1_PRINT_BTN ORIGIN_DEPT_CODE ORIGIN_SUBDEPT_CODE K_ORIGIN K_NAV K_TEST_CFG K_CA_AUTO1 getAutoSignN1 setAutoSignN1 '+
 'DEFAULT_TEST_CFG NOI2_DEFAULT_TEXT NOI2_EXTRA_FIELDS pickN2Fields getTestCfg mapTargetForNoi2 findCaseForNoi2 assertGridPatientMatches getLastLocalCase K_LAST_LOCAL printBlockBackups blockPrintTabs restorePrintTabs readCurrentDeptRoom BENH_AN_SPEC PHIEU_DT_SPEC CA_LOGIN_SPEC handleSmartCASign readPhieuVaoVienFromHis checkPhieuPatient '+
 'duongNho veXuHuong XN_XU_HUONG').split(' '));
const cfg={ignore:false,overrideConfigFile:true,overrideConfig:[{files:['**/*.js'],languageOptions:{ecmaVersion:2022,sourceType:'script'},rules:{'no-unused-vars':[1,{args:'none',caughtErrors:'none'}]}}]};
(async()=>{let da=[],vong=0;
 for(;;){const s=fs.readFileSync(F,'utf8');const e=new ESLint({...cfg,cwd:'/tmp'});const m=(await e.lintText(s,{filePath:'/tmp/x.js'}))[0].messages;
  if(m.some(x=>x.fatal))throw new Error('loi cu phap '+m.find(x=>x.fatal).message+' '+m.find(x=>x.fatal).line);
  const ds=m.filter(x=>x.ruleId==='no-unused-vars').map(x=>({n:x.message.split("'")[1],l:x.line})).filter(x=>BO.has(x.n));
  if(!ds.length){console.log('vong',vong,'| da bo',da.length,':',da.join(' '));console.log('CON DUNG (khong bo):',[...BO].filter(n=>!da.includes(n)).join(' '));break}
  const ast=acorn.parse(s,{ecmaVersion:2022,locations:true}),cat=[];
  (function di(n){if(!n||typeof n.type!=='string')return;
   if(n.type==='FunctionDeclaration'&&ds.some(d=>d.n===n.id.name&&d.l===n.id.loc.start.line))cat.push([n.start,n.end,n.id.name]);
   else if(n.type==='VariableDeclaration'&&n.declarations.length===1&&n.declarations[0].id.type==='Identifier'&&ds.some(d=>d.n===n.declarations[0].id.name&&Math.abs(d.l-n.declarations[0].id.loc.start.line)<1))cat.push([n.start,n.end,n.declarations[0].id.name]);
   for(const k in n){const v=n[k];if(k==='loc')continue;if(Array.isArray(v))v.forEach(di);else if(v&&typeof v.type==='string')di(v)}})(ast);
  if(!cat.length)throw new Error('khong cat duoc '+ds.map(x=>x.n));
  let t=s;cat.sort((a,b)=>b[0]-a[0]).forEach(([a,b,n])=>{const x=t.lastIndexOf('\n',a-1)+1;let y=t.indexOf('\n',b);if(t.slice(x,a).trim()||t.slice(b,y).trim())throw new Error('dong dinh lien '+n);t=t.slice(0,x)+t.slice(y+1);da.push(n)});
  fs.writeFileSync(F,t);vong++}
})().catch(e=>{console.log('!!',e.message);process.exit(1)});
