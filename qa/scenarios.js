authConfig_.accounts={Manager:{},Reception:{},Secretary:{}};
const sid=issueSession_('Manager');
const invoke=(m,...a)=>clinicCall(sid,m,a);
eq(invoke('addSettingItem','departments','New Test Room').success,true);
eq(invoke('getSettings').departments.includes('New Test Room'),true);
fails(()=>invoke('addSettingItem','departments','New Test Room'),/already/);
const staff={name:'Member One',department:'New Test Room',role:'Manager',active:'Active'};
eq(invoke('addUser',staff).success,true);
eq(invoke('getUsers').length,2);
const profile=invoke('getUserById','USR-001');
eq(profile.name,'Member One');
fails(()=>invoke('deleteSettingItem','departments','New Test Room'),/used|use|linked/i);
invoke('updateUser',{...staff,id:profile.id,name:'Member Two',department:'Ortho'});
eq(invoke('getUserById',profile.id).name,'Member Two');
invoke('deleteSettingItem','departments','New Test Room');
eq(invoke('getSettings').departments.includes('New Test Room'),false);
eq(Object.keys(authConfig_.accounts).length,3);
eq(invoke('governance',{area:'Users'}).rows.length>=2,true);
const start=Date.now();
const clock=Date.now;
try{
 let cur=start;Date.now=()=>cur;
 for(const role of Object.keys(authConfig_.accounts)){
   const a=issueSession_(role),b=issueSession_(role);
   const step=(t,method,...args)=>clinicCall(t,method,args);
   cur+=3599999;
   eq(step(a,'getExecutiveNotifications',{}).total>0,true);
   eq(actor_(b),role);
   eq(step(b,'sessionActivity',0),true);
   cur+=1;
   fails(()=>step(a,'getUsers'),/SESSION_EXPIRED/);
   fails(()=>step(a,'sessionActivity',0),/SESSION_EXPIRED/);
   eq(actor_(b),role);
   cur+=3599999;
   fails(()=>actor_(b),/SESSION_EXPIRED/);
   const c=issueSession_(role);
   cur+=600000;eq(step(c,'sessionActivity',5000),true);
   cur+=3594999;eq(actor_(c),role);
   cur++;fails(()=>actor_(c),/SESSION_EXPIRED/);
   const d=issueSession_(role);clinicLogout(d);
   fails(()=>step(d,'sessionActivity',0),/SESSION_EXPIRED/);
 }
}finally{Date.now=clock}
console.log(count,'workflow and idle boundary assertions passed');
