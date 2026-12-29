const vm=require('node:vm');
const sizes={},gate={style:{setProperty:(key,v)=>sizes[key]=v}};
let notify;
class Observer {constructor(fn){notify=fn}disconnect(){}observe(e){eq(e,gate)}}
let resize;const ctx={document:{getElementById:()=>gate,documentElement:gate},window:{IntersectionObserver:Observer,addEventListener(k,f){if(k==='resize')resize=f}},IntersectionObserver:Observer};
vm.runInNewContext(web.slice(web.indexOf('function fitAccessGate'),web.indexOf('function showDentalLoader'))+';fitAccessGate()',ctx);
for(const [width,left,right] of [[450,0,90],[360,0,0],[320,0,0],[400,56,0],[500,25,15],[390,0,0]]){
 notify([{boundingClientRect:{left:0,right:width},intersectionRect:{left,right:width-right,width:width-left-right},isIntersecting:true}]);
 eq(sizes['--gate-left'],left+'px');eq(sizes['--gate-right'],right+'px');
 const content=width-left-right-28;
 eq(Math.min(content,398)+28<=width-left-right,true);
}
eq(html.includes('grid-template-columns:minmax(0,1fr);place-items:center'),true);
for(const [innerWidth,devicePixelRatio,inset] of [[450,0.8,90],[400,0.8,80],[375,1,0],[360,3,0],[920,0.8,0]]){
 Object.assign(ctx.window,{self:{},top:{},innerWidth,devicePixelRatio});
 notify([{boundingClientRect:{left:0,right:innerWidth},intersectionRect:{left:0,right:innerWidth,width:innerWidth},isIntersecting:true}]);
 eq(sizes['--gate-right'],inset+'px');resize();eq(sizes['--clinic-embed'],inset?innerWidth-inset+'px':'100%')
}
console.log(count,'login frame sizing logic checks passed');
