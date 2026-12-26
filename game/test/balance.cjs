'use strict';
const navigate=require('./pilot.cjs'),assert=require('node:assert/strict');
const tide=require(process.env.RULES||'../sea.js'),{Sea,DT}=tide;
function run(seed,stage,strategy,delay){
 let r=seed;
 const s=new Sea(()=>((r=Math.imul(1664525,r)+1013904223>>>0)/4294967296),{stage});
 let m={},next=0,hit=-9,minHP=100,cnt=0,predators=0,small=0,available=0;
 const stats={seed,strategy,stage,delay,arrivals:[],hits:0,heals:0,strikes:0,dodges:0,tailSweeps:0,surges:0};
 while(!s.result&&s.time<1350&&(stage===0||s.stage===stage)){
  if(s.time>=next){
    m=navigate(s,m,strategy);next=s.time+delay;
    if(m.boost&&s.boost(m.x,m.y))stats.dodges++;
  }
  s.step(DT,m.x,m.y);
  if(s.ticks%60===0){
    for(const b of s.fish)if(s.isVisible(b)){
      if(b.mm<s.p.mm*.55)small++;
      if(b.mm>s.p.mm)predators++;
      if(tide.edible?tide.edible(b,s.p.mm):b.mm<s.p.mm)available++;
    }
    cnt++;
  }
  for(const e of s.events){
    if(e.type==='warn')stats.strikes++;
    if(e.type==='sweep')stats.tailSweeps++;
    if(e.type==='surge')stats.surges++;
    if(e.type==='hit'){assert.ok(e.t-hit>=2.2-1e-6);hit=e.t;stats.hits++;minHP=Math.min(minHP,e.hp);}
    if(e.type==='grow')stats.arrivals.push(Math.round(s.time));
    if(e.heal)stats.heals++;
  }
  s.events=[];
 }
 assert.equal(s.hp,100-stats.hits*20+stats.heals*20);
 const mean=v=>Math.round(v*100/Math.max(1,cnt))/100;
 return {...stats,end:s.result||'next',t:Math.round(s.time),g:s.g,hp:s.hp,mm:s.p.mm,total:s.total,solved:s.broken,
  minHP,small:mean(small),prey:mean(available),big:mean(predators)};
}
const [count=1,strategy='dodge',delay=.15,stages='0']=process.argv.slice(2);
for(let i=1;i<=Number(count);i++)for(const stage of stages.split(',')){
 console.log(JSON.stringify(run(i,Number(stage),strategy,Number(delay))));
}
