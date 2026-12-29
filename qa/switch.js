// Continuing the simulated browser suite with delayed network completions.
const priorCount=count;
for(const [first,second] of [['Manager','Reception'],['Reception','Secretary'],['Secretary','Manager']]){
 const u=app(),sent=[];
 Object.defineProperty(u.ctx.google.script,'run',{get(){let ok,bad;return {
   withSuccessHandler(f){ok=f;return this},withFailureHandler(f){bad=f;return this},
   clinicLogin(){sent.push({method:'login',ok,bad})},clinicLogout(){sent.push({method:'logout',ok,bad})},
   clinicCall(t,k,args){sent.push({method:k,t,ok,bad})}
 }}});
 const session=(who,token)=>{u.submit();const q=sent.at(-1);eq(q.method,'login');q.ok({who,token,deviceUrl:'sample'})};
 const run=src=>VM.runInContext(src,u.ctx);
 session(first,'test-one');
 run("let rendered = 0, failed = 0;const oldView=rpcBridge().withSuccessHandler(()=>rendered++).withFailureHandler(()=>failed++);oldView.getUsers()");
 const old=sent.at(-1);eq(old.t,'test-one');eq(old.method,'getUsers');
 u.fire('pagehide');eq(u.locked(),true);eq(sent.at(-1).method,'logout');eq(u.el('mainContent').textContent,'');
 session(second,'test-two');eq(u.locked(),false);
 old.ok([]);old.bad({message:'SESSION_EXPIRED'});old.bad({message:'Offline'});
 eq(run('rendered+failed'),0);eq(run('signedUser'),second);eq(u.locked(),false);
 const n=sent.length;run('oldView.getMaterials()');eq(sent.length,n);
 run("rpcBridge().withSuccessHandler(()=>rendered++).withFailureHandler(()=>failed++).getMaterials()");
 const fresh=sent.at(-1);eq(fresh.t,'test-two');fresh.ok([]);eq(run('rendered'),1);
 run("rpcBridge().withFailureHandler(()=>failed++).getEquipment()");sent.at(-1).bad({message:'Offline'});
 eq(run('failed'),1);eq(u.locked(),false);
 run("rpcBridge().withFailureHandler(()=>failed++).getSettings()");sent.at(-1).bad({message:'SESSION_EXPIRED'});
 eq(run('failed'),1);eq(u.locked(),true);eq(run('signedUser+sessionToken'),'');
 eq(u.el('mainContent').textContent,'');eq(u.el('vaultNav').hidden,true);eq(u.el('govNav').hidden,true);
}
console.log(count-priorCount,'additional account switch, delayed reply and offline assertions passed');
