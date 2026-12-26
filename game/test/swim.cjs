// Repeatable control-only playthrough. This controller observes fish positions, never modifies the simulation.
const {Sea,DT,wrap,gap,edible}=require('../sea.js');
const assert=require('node:assert/strict');
function voyage(n,mode){
  let m=n,decision=()=> (m=(Math.imul(m,22695477)+1)>>>0)/4294967296;
  const seed=n, s=new Sea(()=> (n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);
  let f,dx=1,dy=0,control=0,hit=-10,damage=0,warnings=0,lastG=0,interval=0,missing=0,maxWait=0,maxFish=0,flip=0;
  let visits=[],cnt=0,seen=false,first=0,seenAtFlip=false,after15=0,life=0;
  while(!s.result && s.time<1300){
    const p=s.p,t=s.time;
    if(mode!=='idle'&&mode!=='right'&&t>=control){
      control=t+(mode==='careful'?.14:mode==='casual'?.48+decision()*.5:.27);
      const visible=s.fish.filter(b=>s.isVisible(b)&&edible(b,p.mm));
      const rank=b=>gap(p,b)+(Math.abs(wrap(Math.atan2(b.y-p.y,b.x-p.x)-p.a))*56)-(b.kind===6?225:0);
      if(!f || f.gone || !visible.includes(f)||gap(p,f)>510)f=visible.sort((a,b)=>rank(a)-rank(b))[0];
      dx=f?f.x-p.x:385;dy=f?f.y-p.y:450-p.y;
      if(mode==='careful'){
        let risk=s.fish.find(b=>['tell','bite'].includes(b.state)&&gap(b,p)<410);
        if(risk){dx=-Math.sin(risk.a);dy=Math.cos(risk.a);if((p.y<299&&dy<0)||(p.y>600&&dy>0)){dx*=-1;dy*=-1;}}
      }
      let d=Math.hypot(dx,dy);dx=Math.abs(dx)<d*.36?0:Math.sign(dx);dy=Math.abs(dy)<d*.36?0:Math.sign(dy);
    }
    if(mode==='idle'){dx=0;dy=0;}
    s.step(DT,dx,dy);maxFish=Math.max(maxFish,s.fish.length);
    for(let e of s.events){
      if(e.type==='warn')warnings++;
      if(e.type==='hit'){assert.ok(t-hit>=2.2-1e-6);hit=t;damage++;}
      if(e.type==='grow')visits.push(Math.round(t));
      if(e.type==='reverse')flip=s.total;
      if(e.type==='eat'&&first===0)first=t;
      if(e.type==='eat'&&p.mm>15000&&!after15)after15=s.total;
      if((e.type==='grow'||e.type==='solve'||e.type==='streak')&&e.heal)life++;
    }
    if(s.ticks%30===0){
      if(s.fish.some(b=>b.kind===6&&s.isVisible(b))){
        seen=true;if(flip&&s.time-s.chaseAt<5)seenAtFlip=true;
      }
      const live=s.fish.filter(b=>s.isVisible(b));cnt+=live.length;
      if(!live.some(b=>edible(b,p.mm)))missing+=.25;
    }
    if(s.g!==lastG){lastG=s.g;maxWait=Math.max(maxWait,t-interval);interval=t;}
    s.events=[];
    if(s.ticks%60===0)assert.ok(Number.isFinite(p.x+p.y+s.camera));
  }
  const stats={seed,mode,sec:Math.round(s.time),end:s.result,g:s.g,stages:visits.join('/'),eaten:s.total,after:flip?s.total-flip:0,last:after15?s.total-after15:0,scar:seen,flip:seenAtFlip||s.sharkEaten,ateShark:s.sharkEaten,warnings,damage,life,first:+first.toFixed(2),maxFish,meanVisible:Math.round(cnt/(s.time*4)),missing,maxWait:Math.round(maxWait)};
  assert.equal(s.hp,100+life*20-damage*20);
  if(process.env.JSON_LOG)console.log(JSON.stringify(stats));else console.log(stats);
  return s;
}
if(require.main===module)for(let seed=1;seed<=+(process.argv[2]||1);seed++)for(let mode of (process.argv[3]||'idle,right,normal,careful').split(','))voyage(seed,mode);
module.exports=voyage;
