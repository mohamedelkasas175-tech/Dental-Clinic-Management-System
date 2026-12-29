const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src='src';
const h=fs.readFileSync(path.join(__dirname,'..',src,'Index.html'),'utf8');
const gen=h.slice(h.indexOf('const LocalClinicQR='),h.indexOf("return require('./index')})();")+30);
const func=h.slice(h.indexOf('function deviceQR('),h.indexOf('function deviceDeepLink('));
function draw(){
 const deviceBase='https://script.google.com/macros/s/'+'A'.repeat(81)+'/exec';
 const grids=[];
 for(let i=1;i<=61;i++){
  let grid=[];
  const c={getContext:()=>({fillRect(x,y,w,d){
   if(x===0&&y===0)grid=Array.from({length:w/10},()=>Array(w/10).fill(0));
   else grid[y/10][x/10]=1;
  }})};
  const id='EQ-'+String(i).padStart(3,'0');
  render(id,deviceBase,()=>c);
  grids.push({grid,url:deviceBase+'?device='+id})
 }
 return grids
}
const out=vm.runInNewContext(gen+'\nfunction render(id,deviceBase,el){'+func+';deviceQR(id)}\n('+draw.toString()+')()', {});
console.log(JSON.stringify(out));
