// Password visibility checks use a newly created, disposable local fixture.
// No account material from the user's Google project is needed or read.
const vm=require('node:vm'),{TextDecoder,TextEncoder:Encoder}=require('node:util');
const checkPrivacy=(async()=>{
 const subtle=crypto.webcrypto.subtle;
 const rng=n=>crypto.randomBytes(n),base64=v=>Buffer.from(v).toString('base64');
 const values=Object.fromEntries(['Manager','Secretary','Reception'].map(n=>[n,rng(28).toString('hex')]));
 const encoded=new Encoder(),salt=rng(16),iv=rng(12);
 const k=await subtle.importKey('raw',encoded.encode(values.Manager),'PBKDF2',false,['deriveKey']);
 const wrap=await subtle.deriveKey({name:'PBKDF2',salt,iterations:1000000,hash:'SHA-256'},k,{name:'AES-GCM',length:256},false,['encrypt']);
 authConfig_.vault={salt:base64(salt),iv:base64(iv),blob:base64(await subtle.encrypt({name:'AES-GCM',iv,additionalData:encoded.encode('Clinic-v2:manager-vault')},wrap,encoded.encode(JSON.stringify(values))))};
 authConfig_.accounts={};
 for(const [n,p] of Object.entries(values)){const seed=crypto.randomUUID();authConfig_.accounts[n]=qaAccount(n,p)}
 const s=clinicLogin('Manager',qaProof('Manager',values.Manager),false);
 const m=clinicLogin('Reception',qaProof('Reception',values.Reception),false);
 const beforeAudit=JSON.stringify(tables.Governance.rows);
 const blocked='clinic-limit-v2:'+authConfig_.env+':Manager';
 // Model a current cooldown without any credential guessing.
 props[blocked]=JSON.stringify({count:7,until:Date.now()+600000});cache.delete(blocked);
 fails(()=>clinicLogin('Manager',qaProof('Manager',values.Manager),false),/Too many/);
 fails(()=>clinicVault(s.token,qaProof('Manager',values.Manager,'view')),/Too many/);
 eq(JSON.stringify(tables.Governance.rows),beforeAudit);
 eq(actor_(m.token),'Reception');
 delete props[blocked];
 let elements={},pending,reset=0,render=0,whenHidden,hideLater,open=true;
 const node=()=>({items:[],isConnected:true,hidden:false,disabled:false,value:'',textContent:'',append(...v){this.items.push(...v)},querySelector(){return el('button')},reset(){reset++;el('managerCheck').value=''}});
 const el=id=>elements[id]??=node();
 const panel={set innerHTML(text){render++;if(elements.vaultResult)elements.vaultResult.isConnected=false;elements={mainContent:panel}}};
 elements.mainContent=panel;
 let blur;const ctx=vm.createContext({window:{crypto:crypto.webcrypto,addEventListener(n,f){if(n==='blur')blur=f}},btoa:s=>Buffer.from(s,'latin1').toString('base64'),el,signedUser:'Secretary',sessionToken:s.token,crypto:crypto.webcrypto,TextEncoder:Encoder,TextDecoder,
   atob:s=>Buffer.from(s,'base64').toString('latin1'),setActiveMenu(){},sessionOpen:()=>open,
   setTimeout(fn,ms){hideLater={fn,ms};return 1},clearTimeout(){hideLater=null},vaultClock:0,
   document:{hidden:false,createElement:node,addEventListener(n,f){if(n==='visibilitychange')whenHidden=f}},
   google:{script:{run:{withFailureHandler(fn){this.fail=fn;return this},withSuccessHandler(fn){this.ok=fn;return this},clinicVault(t,p){const res=clinicVault(t,p);pending=()=>this.ok(res)}}}}
 });
 const js=web.slice(web.indexOf('const clinicPublicSalt='),web.indexOf('let firstOverview=')).replace('__CLINIC_PUBLIC_SALT__',authConfig_.seed)+web.slice(web.indexOf('function vaultView()'),web.indexOf('const clinicExecutiveBaseDashboard'));
 vm.runInContext(js,ctx);
 ctx.vaultView();eq(render,0);ctx.signedUser='Reception';ctx.vaultView();eq(render,0);
 ctx.signedUser='Manager';ctx.vaultView();eq(render,1);eq(el('vaultResult').items.length,0);
 const submit=async()=>{el('managerCheck').value=values.Manager;const n=reset;
 await el('unlockVault').onsubmit({preventDefault(){}});eq(reset,n+1);eq(el('managerCheck').value,'');eq(el('button').disabled,true)};
 await submit();await pending();
 eq(el('vaultResult').items.length,4);eq(el('unlockVault').hidden,true);
 eq(el('vaultResult').items.slice(0,3).every(i=>i.items[1].textContent===values[i.items[0].textContent]),true);
 el('vaultResult').childElementCount=4;blur();eq(el('vaultResult').items.length,0);
 await submit();await pending();
 eq(hideLater.ms,30000);hideLater.fn();eq(el('vaultResult').items.length,0);
 await submit();await pending();el('vaultResult').items.at(-1).onclick();eq(el('vaultResult').items.length,0);
 await submit();await pending();ctx.document.hidden=true;whenHidden();eq(el('vaultResult').items.length,0);ctx.document.hidden=false;
 await submit();ctx.document.hidden=true;whenHidden();ctx.document.hidden=false;await pending();eq(el('vaultResult').items.length,0);
 await submit();open=false;await pending();eq(el('vaultResult').items.length,0);open=true;ctx.vaultView();
 await submit();ctx.signedUser='Secretary';await pending();eq(el('vaultResult').items.length,0);
 const audit=clinicCall(s.token,'governance',[{action:'View credentials'}]);
 eq(audit.rows.length,7);eq(audit.rows.every(row=>row[1]==='Manager'),true);
 for(const v of Object.values(values))eq(JSON.stringify(audit).includes(v),false);
 eq(JSON.stringify(audit).includes(authConfig_.vault.blob),false);
 console.log(count,'fixture-only reauthentication, cooldown, masking and visibility assertions passed');
 return count;
})();
