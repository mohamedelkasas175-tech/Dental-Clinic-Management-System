// Offline Web Crypto integration. Secrets are disposable fixtures.
let HtmlService;
const integration=(async()=>{
 const vm=require('node:vm'),enc=new TextEncoder(),api=crypto.webcrypto;
 const selected='release',env=authConfig_.env;
 eq(env,selected);
 const storage='CLINIC_';
 const record=JSON.parse(props[storage+'AUTH_V2']);
 const key=props[storage+'PEPPER_V2'];
 const validate=(a,p=key,e=selected)=>authSettings_(JSON.stringify(a),p,e);
 fails(()=>validate({},key),/not configured/);
 fails(()=>validate(record,'x'),/not configured/);
 fails(()=>validate(record,key,env==='test'?'release':'test'),/not configured/);
 fails(()=>validate({...record,seed:'invalid'}),/not configured/);
 fails(()=>validate({...record,v:1}),/not configured/);
 fails(()=>validate({...record,accounts:{...record.accounts,Extra:{}}}),/not configured/);
 fails(()=>validate({...record,accounts:{...record.accounts,Manager:record.accounts.Secretary}}),/not configured/);
 fails(()=>validate({...record,vault:{}}),/not configured/);
 HtmlService={createHtmlOutputFromFile:n=>({getContent:()=>html}),createHtmlOutput:body=>({body,setTitle(){return this},addMetaTag(){return this}})};
 const body=doGet().body;
 eq(body.includes(authConfig_.seed),true);eq(body.includes('__CLINIC_PUBLIC_SALT__'),false);
 for(const val of [key,record.vault.blob,record.vault.iv,record.vault.salt,...Object.values(record.accounts).map(r=>r.login),record.accounts.Manager.view]){
  eq(body.includes(val),false);eq(backend.includes(val),false)
 }
 const start=body.indexOf('const clinicPublicSalt='),stop=body.indexOf('let firstOverview=',start);
 const ctx=vm.createContext({window:{crypto:api},TextEncoder,btoa:s=>Buffer.from(s,'latin1').toString('base64')});
 vm.runInContext(body.slice(start,stop),ctx);
 const pw=mk(),other=mk();
 authConfig_.accounts={Manager:qaAccount('Manager',pw),Reception:qaAccount('Reception',other),Secretary:qaAccount('Secretary',mk())};
 const auth=await ctx.deriveCredential('  MANAGER  ',pw,'login'),view=await ctx.deriveCredential('Manager',pw,'view');
 eq(auth===qaProof('Manager',pw),true);eq(view===qaProof('Manager',pw,'view'),true);eq(auth===view,false);
 const s=clinicLogin('  manager ',auth,'open');eq(s.who,'Manager');
 const token2=clinicLogin('Reception',await ctx.deriveCredential('Reception',other,'login'),false);
 eq(clinicVault(s.token,view).blob===record.vault.blob,true);
 fails(()=>clinicVault(token2.token,view),/Access denied/);
 const saved=JSON.stringify(tables.Governance.rows);
 for(const item of [pw,other,key,auth,view,record.vault.blob])eq(saved.includes(item),false);
 eq(web.includes(".clinicVault(token,proof)"),true);
 eq(web.includes(".clinicLogin(identity,proof,"),true);
 eq(web.includes('.clinicVault(sessionToken,pass)'),false);
 eq(web.includes('iterations:1000000'),true);
 const slot='clinic-limit-v2:'+env+':Manager';
 props[slot]=JSON.stringify({count:7,until:Date.now()+60000});
 const clean=cache.get(sessionKey_(s.token));
 cache.clear();fails(()=>clinicLogin('Manager',auth,'open'),/Too many/);
 props[slot]=JSON.stringify({count:7,until:Date.now()-1});
 const newSession=clinicLogin('Manager',auth,'open');
 eq(slot in props,false);
 eq(clinicLogout(newSession.token),true);
 const logCount=tables.Governance.getLastRow();eq(clinicLogout(newSession.token),true);eq(tables.Governance.getLastRow(),logCount);
 fails(()=>clinicCall(newSession.token,'getUsers',[]),/SESSION_EXPIRED/);
 eq(clinicLogout(s.token),true);
 eq(clean==null,false);
 console.log(count,'configuration, proof separation, cooldown persistence and logout assertions passed');
 return count
})();


