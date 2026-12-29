const VM=require('node:vm');
const display=web.slice(web.indexOf('function showDentalLoader('),web.indexOf("window.addEventListener('load'",web.indexOf('function hideDentalLoader(')));
const idle=web.slice(web.indexOf('let firstOverview='),web.indexOf('function governanceView()'));
const app=()=>{
 let now=100000000,seq=0,request,denied,submitted=0,drawn=0;
 const timers=new Map(),calls=[],handlers={},nodes={};
 const el=k=>nodes[k]??={value:'',textContent:'',classList:new Set(),querySelector:el,focus(){},setAttribute(){},reset(){el('accessPass').value=el('accessName').value=''},replaceChildren(){this.textContent=''},remove(){}};
 for(const k of ['dentalLoader','body','.sidebar']){
  el(k).classList.remove=el(k).classList.delete.bind(el(k).classList)
 }
 el('dentalLoader').classList.add('is-hidden');el('body').classList.add('locked');
 const loader=()=>!el('dentalLoader').classList.has('is-hidden');
 const on=(k,fn)=>handlers[k]=fn;
 const doc={getElementById:el,querySelector:el,querySelectorAll:()=>[],body:el('body'),hidden:false,addEventListener:on};
 const fake={get run(){let yes,no;return {
  withSuccessHandler(f){yes=f;return this},withFailureHandler(f){no=f;return this},
  clinicLogin(){submitted++;request=yes;denied=no},clinicLogout(t){calls.push(['logout',t])},
  clinicCall(token,k,args){calls.push([k,token,...args]);this.reply=yes}
 }}};
 const ctx=VM.createContext({el,deriveForLogin:(n,p,ok)=>ok("simulated"),window:{addEventListener:on},document:doc,google:{script:fake},pendingDevice:'',deviceBase:'',clinicUI:{eq:{},inv:{},maintenance:{}},stockUI:{},invalidatePages(){},
  Date:{now:()=>now},setTimeout(fn,ms){timers.set(++seq,[now+ms,fn]);return seq},clearTimeout(n){timers.delete(n)},showDashboard(){drawn++;el('mainContent').textContent='workspace'}});
 VM.runInContext(display+'\n'+idle,ctx);
 const advance=(ms,sleep=false)=>{
  now+=ms;
  if(!sleep)for(const [n,[end,fn]] of Array.from(timers.entries()).sort((a,b)=>a[1][0]-b[1][0])){
   if(now>=end&&timers.has(n)){timers.delete(n);fn()}
  }
 };
 const submit=()=>el('accessForm').onsubmit({currentTarget:el('accessForm'),preventDefault(){}});
 const login=(who='Manager')=>request({token:'synthetic',who,dashboard:{},deviceUrl:'sample'});
 const fire=(type,trusted=true)=>{let stopped=false;handlers[type]({type,isTrusted:trusted,cancelable:true,movementX:5,preventDefault(){},stopImmediatePropagation(){stopped=true}});return stopped};
 return {el,doc,ctx,advance,calls,fire,login,submit,loader,locked:()=>el('body').classList.has('locked'),reject:()=>denied({message:'WORKSPACE_BUSY'}),totals:()=>[submitted,drawn]};
};
const hour=3600000;
for(const who of ['Manager','Secretary','Reception']){
 const u=app();u.submit();u.submit();u.advance(399);eq(u.loader(),false);
 u.advance(1);eq(u.loader(),true);u.login(who);
 eq(u.loader(),false);eq(u.locked(),false);eq(u.totals(),[1,1]);
 eq(u.el('govNav').hidden,who!=='Manager');eq(u.el('vaultNav').hidden,who!=='Manager');
 u.el('accessName').value='dummy';u.el('accessPass').value='dummy';
 u.advance(hour-1);eq(u.locked(),false);eq(u.calls.length,0);
 u.advance(1);eq(u.locked(),true);eq(u.el('mainContent').textContent,'');
 eq(u.el('govNav').hidden,true);eq(u.el('vaultNav').hidden,true);
 eq(u.el('accessName').value,'');eq(u.el('accessPass').value,'');
 eq(u.calls.length,1);eq(u.calls[0][0],'logout');
 eq(VM.runInContext("signedUser===''&&sessionToken===''&&!firstOverview",u.ctx),true);
 eq(u.el('accessMessage').textContent.includes('60 minutes'),true)
}
for(const k of ['focus','pageshow','visibilitychange','online','keydown','pointerdown','touchstart']){
 const u=app();u.submit();u.login();u.advance(hour+999,true);
 const stopped=u.fire(k);eq(u.locked(),true);eq(u.calls.length,1);
 eq(stopped,['keydown','pointerdown','touchstart'].includes(k))
}
for(const k of ['wheel','pointermove','pointerdown','click','touchstart','keydown','input']){
 const u=app();u.submit();u.login();u.advance(hour-15000);u.fire(k);eq(u.calls[0][0],'sessionActivity');
 u.advance(15000);eq(u.locked(),false);u.advance(hour-15000);eq(u.locked(),true)
}
{
 const u=app();u.submit();u.advance(66);u.login();u.advance(20000);eq(u.loader(),false);
 u.fire('input',false);u.fire('focus');u.fire('online');u.fire('visibilitychange');u.advance(hour-20000);eq(u.locked(),true);
}
{
 const u=app();u.submit();u.advance(501);u.reject();eq(u.loader(),false);eq(u.locked(),true);eq(u.el('button').disabled,false);
 u.submit();u.advance(45000);eq(u.locked(),true);eq(u.loader(),false);u.login();eq(u.locked(),true);eq(u.calls[0][0],'logout')
}
{
 const u=app();u.submit();u.login();
 for(let i=1;i<=7;i++){u.advance(hour/2);u.fire('keydown');eq(u.locked(),false)}
 u.advance(hour/2);eq(u.locked(),true)
}
eq(html.includes('فلوس'),false);eq(html.includes('dental-loader-subtitle'),false);
console.log(count,'browser logic assertions passed with simulated events and clock');
