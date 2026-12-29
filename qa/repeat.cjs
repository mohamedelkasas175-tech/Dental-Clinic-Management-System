const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
{
 const env='src';
 const root=path.join(__dirname,'..'),src=f=>fs.readFileSync(path.join(root,f),'utf8');
 const check=`
 const people=['Manager','Secretary','Reception'];
 authConfig_.accounts=Object.fromEntries(people.map(n=>[n,{}]));
 const sessions=people.map(n=>issueSession_(n));
 const call=(i,m,...xs)=>clinicCall(sessions[i],m,xs);
 const peek=i=>call(i,'stockCard','M2');
 const submit=(i,req)=>call(i,'postStock',req);
 const start=peek(0).balance;
 let expected=start,rounds=0,rejected=0,replays=0;
 for(let n=0;n<36;n++){
  const owner=n%3,qty=n%2===0?1.375:1.125,type=n%2===0?'Receive':'Issue';
  const versions=sessions.map((_,i)=>peek(i).version);
  const jobs=versions.map(version=>({version,id:'M2',type,qty,batch:type==='Receive'?'B-'+n:'',request:crypto.randomUUID(),note:'Sample'}));
  expected+=type==='Receive'?qty:-qty;
  const result=submit(owner,jobs[owner]);
  eq(result.after,expected);
  for(const idx of [0,1,2])if(idx!==owner){
   fails(()=>submit(idx,jobs[idx]),/changed/);rejected++;
  }
  const retry=submit(owner,jobs[owner]);eq(retry.replay,true);eq(retry.key,result.key);replays++;
  const checked=peek((owner+1)%3);
  eq(checked.balance,expected);eq(checked.history.length,n+1);
  eq(checked.history[0].actor,people[owner]);eq(checked.history[0].key,result.key);
  eq(checked.lots.reduce((s,r)=>s+r.qty,0),expected);
  eq(checked.lots.every(r=>r.qty>=0),true);eq(!!checked.issue,false);
  rounds++;
 }
 const ledger=tables['Inventory Ledger'].rows.slice(1);
 eq(ledger.length,36);eq(new Set(ledger.map(x=>x[0])).size,36);
 eq(ledger.every(r=>r[14]==='Posted'),true);
 const audit=tables.Governance.rows.filter(r=>r[2]==='Inventory');
 eq(audit.filter(r=>r[5]==='Success').length,36);
 eq(audit.filter(r=>r[5]==='Review').length,72);
 eq(audit.filter(r=>r[5]==='Replay').length,36);
 const final=people.map((_,i)=>peek(i).balance);
 eq(final,[9.5,9.5,9.5]);
 for (const n of people) eq(ledger.filter(r=>r[2]===n).length,12);
 console.log(JSON.stringify({env,rounds,rejected,replays,start,expected,final,ledger:ledger.length}));
 `;
 vm.runInNewContext([src('qa/mock.js'),src('qa/release-mock.js'),src(env+'/Code.gs'),check].join('\n'),{require,console,Buffer,env,URL,TextEncoder});
}
