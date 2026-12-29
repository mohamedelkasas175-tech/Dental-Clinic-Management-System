// Contract tests only. Synthetic identities and local fakes, no external calls.
const accounts=['Manager','Reception','Secretary'];
const loginInputs=new Map();
authConfig_.accounts={};
for(const name of accounts){
 const pw=crypto.randomBytes(28).toString('hex'),seed=crypto.randomUUID();
 loginInputs.set(name,pw);authConfig_.accounts[name]=qaAccount(name,pw);
}
authConfig_.vault={blob:'sealed-test-object'};
eq(Array.from(backend.matchAll(/^function ([A-Za-z0-9]+)\(/gm),m=>m[1]).sort(),['clinicCall','clinicLogin','clinicLogout','clinicVault','doGet']);
eq(/const authConfig_|type="hidden"[^>]*password|localStorage\.|sessionStorage\./.test(html),false);
eq(web.includes('this.dataset.id'),true);
eq(web.includes('window.addEventListener(\'pagehide\''),true);
eq(web.includes('firstOverview=null;clearTimeout'),true);
eq(web.includes('Number.isFinite'),true);
eq(typeof readCalls_.governance,'undefined');
eq(Object.values(writeCalls_).every(f=>f.name.endsWith('_')),true);
eq(Object.values(readCalls_).every(f=>typeof f==='function'),true);
eq(html.includes('Trial-M27'),false);
eq(web.includes("signedUser!=='Manager'"),true);
eq(web.includes('signedUser=sessionToken='),true);
eq(web.includes("el('vaultNav').hidden=true;el('govNav').hidden=true"),true);
const signin=(who,reuse=true)=>clinicLogin(who,qaProof(who,loginInputs.get(who)),reuse);
const run=(s,method,...args)=>clinicCall(s.token,method,args);
const jobs={};
for(const role of accounts){
 const s=jobs[role]=signin(role);
 eq(s.who,role);
 eq(s.token.length,72);
 eq(s.dashboard.equipment,61);eq(s.dashboard.materials,2);eq(s.dashboard.openMaintenance,1);
 eq(JSON.stringify(s).includes(loginInputs.get(role)),false);
 eq('vault' in s,false);
 eq('accounts' in s,false);
 eq(run(s,'getEquipmentPage',{pageSize:30}).rows.length,30);
 eq(run(s,'stockOverview').items.length,2);
 eq(run(s,'getExecutiveNotifications',{}).total>0,true);
 eq(run(s,'assetProfile','EQ-001').files.length,0);
 if(role!=='Manager'){
   fails(()=>run(s,'governance',{}),/Access denied/);
   fails(()=>clinicVault(s.token,loginInputs.get(role)),/Access denied/);
 }
}
const manager=jobs.Manager;
eq(clinicVault(manager.token,qaProof('Manager',loginInputs.get('Manager'),'view')),authConfig_.vault);
eq(run(manager,'governance',{action:'View credentials'}).rows.length,1);
eq(run(manager,'governance',{action:'Sign in'}).rows.length,3);
eq(new Set(accounts.map(n=>jobs[n].token)).size,3);
for(const name of accounts){
 const things=JSON.stringify(run(manager,'governance',{}));
 eq(things.includes(loginInputs.get(name)),false);eq(things.includes(jobs[name].token),false)
}
const blank=signin('Secretary',false);
eq('dashboard' in blank,false);eq(run(blank,'assetProfile','EQ-061').device.id,'EQ-061');
eq(clinicLogout(blank.token),true);
fails(()=>run(blank,'getMaterials'),/SESSION_EXPIRED/);
eq(run(jobs.Secretary,'getUsers').length,1);
const secureSheet=JSON.stringify(tables.Materials.rows);
const oldTime=Date.now;let now=Date.now();Date.now=()=>now;
try{
 const session=signin('Reception',false);
 now+=59*60000;eq(actor_(session.token),'Reception');
 now+=60000;fails(()=>run(session,'getMaterials'),/SESSION_EXPIRED/);
 fails(()=>run(session,'addMaterial',{}),/SESSION_EXPIRED/);
 eq(JSON.stringify(tables.Materials.rows),secureSheet);
 const active=signin('Manager',false);
 for(let i=0;i<8;i++){now+=29*60000;eq(run(active,'sessionActivity',0),true);eq(actor_(active.token),'Manager')}
 now+=8*60000;fails(()=>actor_(active.token),/SESSION_EXPIRED/);
 fails(()=>clinicVault(active.token,loginInputs.get('Manager')),/SESSION_EXPIRED/);
}finally{Date.now=oldTime}
const audit=run(manager,'governance',{});
eq(audit.rows.every(r=>r.length===7),true);
const closed=jobs.Reception;
eq(clinicLogout(closed.token),true);fails(()=>run(closed,'getUsers'),/SESSION_EXPIRED/);
eq(run(manager,'governance',{action:'Sign out'}).rows.length,2);
const docs=run(manager,'assetProfile','EQ-001').files.length;
const normal=Buffer.from('%PDF-1.4\nExample content\n%%EOF').toString('base64');
fails(()=>run(manager,'attachDeviceFile',{id:'EQ-001',name:'receipt.png',data:normal,kind:'Invoice',mime:'application/pdf'}),/matching/);
eq(run(manager,'assetProfile','EQ-001').files.length,docs);
const m=run(manager,'attachDeviceFile',{id:'EQ-001',name:'warranty.pdf',data:normal,kind:'Warranty',mime:'application/pdf'});
eq(run(manager,'deviceFile','EQ-001',m.ref).data,normal);
fails(()=>run(manager,'deviceFile','EQ-002',m.ref),/unavailable/);
eq(run(manager,'governance',{action:'Attach'}).rows.some(r=>r[5]==='Success'),true);
eq(JSON.stringify(run(manager,'governance',{})).includes(normal),false);
const dummy=signin('Reception',false),lock=LockService.getScriptLock;
LockService.getScriptLock=()=>({waitLock(ms){throw Error('Busy')},releaseLock(){}});
fails(()=>clinicLogout(dummy.token),/WORKSPACE_BUSY/);fails(()=>actor_(dummy.token),/SESSION_EXPIRED/);
fails(()=>signin('Reception'),/WORKSPACE_BUSY/);
LockService.getScriptLock=lock;
const oldRead=clinicExecSnapshot_;clinicExecSnapshot_=()=>{throw Error('Mock read offline')};
let retry=signin('Secretary');eq(retry.retryDashboard,true);eq(retry.dashboard,undefined);
clinicExecSnapshot_=oldRead;eq(run(retry,'getExecutiveOverview').equipment,61);
eq(clinicLogout(manager.token),true);
fails(()=>run(manager,'governance',{}),/SESSION_EXPIRED/);
eq(fileChecksumMatches_("'+sample",'+sample'),true);eq(fileChecksumMatches_('sha256:+sample','+sample'),true);eq(fileChecksumMatches_('sample','sample'),true);eq(fileChecksumMatches_('sha256:changed','original'),false);
console.log(count,'security and session contract assertions passed');

