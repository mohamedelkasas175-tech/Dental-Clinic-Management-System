// Session isolation, forced cache eviction, queued work and audit durability.
// Exercise the normal public contracts using locally generated synthetic users.
const people=['Manager','Reception','Secretary'];
const users=people.map(who=>({who,pw:crypto.randomBytes(24).toString('hex'),seed:crypto.randomUUID()}));
authConfig_.accounts=Object.fromEntries(users.map(({who,pw,seed})=>[who,qaAccount(who,pw)]));
const log=n=>clinicLogin(users[n].who,qaProof(users[n].who,users[n].pw),'open');
const call=(s,m,...a)=>clinicCall(s.token,m,a);
const time=Date.now;let now=time();Date.now=()=>now;
const oldService=CacheService.getScriptCache;
CacheService.getScriptCache=()=>({...oldService(),
 putAll:items=>Object.entries(items).forEach(([k,v])=>cache.set(k,v)),
 getAll:keys=>Object.fromEntries(keys.filter(k=>cache.has(k)).map(k=>[k,cache.get(k)]))
});
const trio=people.map((p,i)=>log(i));
const single=log(0);
eq(new Set([...trio,single].map(s=>s.token)).size,4);
eq(clinicLogout(single.token),true);
const seen=s=>sessionKey_(s.token)+':seen';
const ident=s=>sessionKey_(s.token);
const dead=s=>fails(()=>call(s,'getExecutiveOverview'),/SESSION_EXPIRED/);
dead(single);
for(let i=0;i<3;i++){
 const s=trio[i];eq(actor_(s.token),people[i]);
 const other=log(i);const first=cache.get(seen(s));now+=12000;
 call(s,'getExecutiveNotifications',{});eq(cache.get(seen(s)),first);
 eq(call(other,'sessionActivity',1000),true);
 eq(Number(cache.get(seen(other))),now-1000);
 eq(call(other,'sessionActivity',3500),true);eq(Number(cache.get(seen(other))),now-1000);
 eq(cache.get(seen(s)),first);
 const lostIdentity=log(i);cache.delete(ident(lostIdentity));dead(lostIdentity);
 fails(()=>call(lostIdentity,'sessionActivity',0),/SESSION_EXPIRED/);
 eq(cache.has(ident(lostIdentity)),false);
 const lostActivity=log(i);cache.delete(seen(lostActivity));dead(lostActivity);
 eq(actor_(s.token),people[i]);
 const gone=log(i);const entry=authConfig_.accounts[people[i]];
 delete authConfig_.accounts[people[i]];dead(gone);authConfig_.accounts[people[i]]=entry;
 const m=log(i);const prior=cache.get(seen(m));
 eq(clinicLogout(m.token),true);cache.set(seen(m),prior);dead(m);
 eq(actor_(other.token),people[i]);eq(clinicLogout(other.token),true)
}
const [manager,desk,staff]=trio;
const oldLock=LockService.getScriptLock;
let locked=false,releases=0,during=null;
LockService.getScriptLock=()=>({
 waitLock(){assert.equal(locked,false);locked=true;if(during)during()},
 releaseLock(){assert.equal(locked,true);locked=false;releases++}
});
const clean=()=>JSON.stringify(Object.fromEntries(Object.entries(tables).map(([name,sh])=>[name,sh.rows])));
for(const [m,a] of [['addSettingItem',['departments','Room A']],['saveService',[{id:'EQ-001',action:'Schedule',months:1,next:iso()}]],['saveSupplier',[{name:'Delta',fields:['','','','','',''],active:true}]],['postStock',[{id:'M2',type:'Issue',qty:1,request:crypto.randomUUID(),version:call(manager,'stockCard','M2').version}]]]){
 const s=log(1),snapshot=clean(),n=releases;
 during=()=>{cache.delete(ident(s));cache.delete(seen(s))};
 fails(()=>call(s,m,...a),/SESSION_EXPIRED/);during=null;
 eq(clean(),snapshot);eq(locked,false);eq(releases,n+1)
}
const audit=ledger_,prev=clean();
ledger_=()=>{throw Error('Audit unavailable')};
fails(()=>call(manager,'addSettingItem','departments','Room B'),/Audit unavailable/);
eq(locked,false);eq(clean(),prev);ledger_=audit;
eq(call(desk,'addSettingItem','departments','Shared Test').success,true);
fails(()=>call(staff,'addSettingItem','departments','Shared Test'),/already/);
eq(call(manager,'getSettings').departments.filter(x=>x==='Shared Test').length,1);
eq(call(manager,'deleteSettingItem','departments','Shared Test').success,true);
eq(call(desk,'getSettings').departments.includes('Shared Test'),false);
eq(call(manager,'governance',{area:'Settings'}).rows.map(r=>[r[1],r[3],r[5]]),
 [['Manager','Delete','Success'],['Secretary','Create','Rejected'],['Reception','Create','Success']]);
const allAudit=JSON.stringify(tables.Governance.rows);
for(const u of users)eq(allAudit.includes(u.pw),false);
for(const s of trio)eq(allAudit.includes(s.token),false);
eq(locked,false);Date.now=time;LockService.getScriptLock=oldLock;CacheService.getScriptCache=oldService;
console.log(count,'multi-session, cache loss, queued write and audit assertions passed');
