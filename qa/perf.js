
const matrows=[],movementrows=[];
for(let n=0;n<300;n++){
 const id='MAT-'+(n+1),lot='T-'+n;
 matrows.push([id,'Test '+n,'Medical','box',1,3,'','','Active']);
 for(let i=0;i<20;i++){
  const qty=i===0?20:1,delta=i===0?20:-1;
  movementrows.push(['MV-'+n+'-'+i,iso(-i),'Demo',id,i===0?'Receive':'Issue',qty,i===0?0:21-i,20-i,JSON.stringify([{code:lot,expiry:iso(20),supplier:'S1',delta}]),'','S1','',i,'hash','Posted','box']);
 }
}
const mDB=add('Materials',matrows),histDB=add('Inventory Ledger',movementrows);histDB.rows[0]=stockCols_;
const scanCounts=[0,0];[mDB,histDB].forEach((table,i)=>{const old=table.getRange;table.getRange=function(...args){scanCounts[i]++;return old.call(this,...args)}});
const snapshot=stockView_('');
eq(snapshot.items.length,300);eq(snapshot.items.every(s=>s.balance===1&&s.suggest===21&&s.low&&s.usable===1&&s.soon===1&&!s.issue&&s.used30===19),true);
eq(scanCounts,[1,2]);
eq(snapshot.items.some(v=>v.history||v.months),false);
const card=stockView_('MAT-3');eq(card.history.length,20);eq(card.lots.length,2);
eq(getExecutiveOverview_().lowStock,300);
eq(getExecutiveNotifications_({type:'Expiry',page:2}).rows.length,30);
eq(getExecutiveNotifications_({type:'Expiry',page:2}).total,300);
eq(getExecutiveNotifications_({type:'Inventory',page:10}).pages,10);
console.log(count,'scale assertions passed on 300 materials and 6,000 movements')

