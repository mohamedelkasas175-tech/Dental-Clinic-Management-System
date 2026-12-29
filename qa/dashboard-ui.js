// Exercise the exact dashboard renderer with controlled RPC and deterministic time.
const vm=require("node:vm");
const src=web.slice(web.indexOf("function clinicLine("),web.indexOf("showDashboard=function(isLaunch"));
function simulate(){
 const requests=[],timers=new Map(),parts={};let id=0;
 const fields=['totalMaterials','totalOrders','totalEquipment','totalMaintenance','lowStockCount','openMaintenanceCount'];
 const el=key=>parts[key]??={isConnected:true,innerHTML:'',textContent:'',attrs:{},setAttribute(n,v){this.attrs[n]=v},removeAttribute(n){delete this.attrs[n]}};
 const ctx=vm.createContext({
  el,execMount(){},clinicUI:{dashboardEpoch:0},firstOverview:null,initialAge:null,loginTiming_(){},
  rpcBridge(){return {withSuccessHandler(f){this.ok=f;return this},withFailureHandler(f){this.bad=f;return this},getExecutiveOverview(){requests.push(this)}}},
  clinicRecent(){el('clinicRecentActivity').innerHTML='loaded'},execRender(){el('execAsOf').textContent='As of now';el('execDashboardBody').innerHTML='loaded'},
  clinicError(node,msg,retry){node.retry=retry;node.textContent=msg},
  document:{querySelector:()=>el('cards'),querySelectorAll:()=>fields.map(el)},
  setTimeout(f,ms){timers.set(++id,{f,ms});return id},clearTimeout(i){timers.delete(i)}
 });
 vm.runInContext(src,ctx);
 return {ctx,el,requests,timers,render:()=>ctx.loadDashboardStats(),busy:()=>el('execDashboardBody').attrs['aria-busy']}
}
const data={materials:0,purchaseOrders:15,equipment:31,maintenanceRequests:1,lowStock:1,openMaintenance:1,activity:[],executive:{}};
{
 const d=simulate();d.render();
 eq(d.busy(),'true');eq(d.requests.length,1);eq(d.el('execRefresh').disabled,true);
 eq(d.el('execDashboardBody').innerHTML.includes('sk-bars'),true);
 eq(d.el('execDashboardBody').innerHTML.includes('sk-notice'),true);
 eq(d.el('clinicRecentActivity').innerHTML.includes('sk-record'),true);
 eq(d.el('totalMaterials').attrs['data-loading'],'');eq(d.el('totalMaterials').textContent,'');
 d.requests[0].ok(data);eq(d.busy(),'false');eq(d.el('totalMaterials').textContent,0);eq(d.el('totalOrders').textContent,15);
 eq(d.el('clinicRecentActivity').innerHTML,'loaded');eq(d.el('execDashboardBody').innerHTML,'loaded');eq(d.timers.size,0);
 eq(d.el('execRefresh').disabled,false);eq(d.el('execBellCount').attrs['data-pending'],undefined);
 d.requests[0].bad();eq(d.el('execDashboardBody').innerHTML,'loaded')
}
{
 const d=simulate();d.ctx.firstOverview=data;d.ctx.initialAge=5;d.render();
 eq(d.requests.length,0);eq(d.el('execAsOf').textContent.includes('5s old'),true);
 eq(d.busy(),'false');eq(d.ctx.firstOverview,null);
 d.render();eq(d.requests.length,1);d.requests[0].bad();
 eq(d.busy(),'false');eq(typeof d.el('clinicDashboardState').retry,'function');eq(d.el('totalMaterials').textContent,'—');
 d.el('clinicDashboardState').retry();eq(d.requests.length,2);d.requests[1].ok(data);eq(d.el('totalEquipment').textContent,31);
}
{
 const d=simulate();d.render();const timeout=[...d.timers.values()][0];eq(timeout.ms,30000);timeout.f();
 eq(d.busy(),'false');d.requests[0].ok(data);eq(d.el('totalMaterials').textContent,'—');eq(d.el('execRefresh').disabled,false);
 d.render();d.render();d.requests[1].ok(data);eq(d.busy(),'true');d.requests[2].ok(data);eq(d.busy(),'false');
 d.render();d.el('clinicDashboardState').isConnected=false;d.requests[3].ok(data);eq(d.el('totalEquipment').textContent,'')
}
eq(html.includes('prefers-reduced-motion:reduce){.main .sk-line:before'),true);
eq(web.includes('clinicNoticeSkeleton(4)'),true);
console.log(count,'dashboard skeleton, retry, stale response and accessibility assertions passed');
