'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {Sea,lengthAt,edible,mouth,wrap,DT,W,H,gap,gates,species,active,BOOST_CD,tactic}=require('../sea.js');
function rng(seed){return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);}
function tank(g=0,seed=17){
  const s=new Sea(rng(seed));s.fish=[];s.events=[];s.g=s.view=g;s.p.mm=lengthAt(g);
  s.time=30;s.nextSpawn=s.nextHunt=1e6;s.sharkEaten=true;s.nextSpecial=1e6;
  return s;
}
function swim(s,seconds,x=0,y=0){for(let i=0;i<Math.round(seconds/DT);i++)s.step(DT,x,y);}
test('species, individual and swimming cycle each affect speed',()=>{
 const s=tank(500);
 const median=k=>{
   let sum=0;const rates=new Set();
   for(let i=0;i<60;i++){const f=s.spawn(k,1200,160,430,0);rates.add(f.pace.toFixed(2));sum+=f.pace;}
   assert.ok(rates.size>6);return sum/60;
 };
 assert.ok(median(3)>1.5*median(4),'a barracuda cruises faster than a rockfish');
 const b=tank(),f=b.spawn(0,115,180,580,0);
 const speeds=[];
 for(let i=0;i<445;i++){const last=f.x;b.moveFish(f,DT);speeds.push(Math.abs(f.x-last)/DT);}
 assert.ok(Math.max(...speeds)>1.34*Math.min(...speeds),'burst and glide must vary even on a straight run');
});
test('individuals notice a threat at different times, then turn progressively',()=>{
 const times=[];
 for(let j=1;j<=20;j++){
    const s=tank(300,j),f=s.spawn(1,320,s.p.x+115,s.p.y+80,Math.PI);
    f.age=3;let first=null;
    for(let i=1;i<=130;i++){
      const a=f.a;s.moveFish(f,DT);
      assert.ok(Math.abs(wrap(f.a-a))<.16,'no instantaneous flip');
      if(f.flight>0){first=i*DT;break;}
    }
    assert.ok(first>0&&first<1.08);times.push(first);
 }
 assert.ok(Math.max(...times)-Math.min(...times)>.16);
});
test('overtaking a hunter cancels its damage but does not instantly reverse its swimming direction',()=>{
 const s=tank(500),f=s.spawn(3,1800,s.p.x+93,s.p.y+62,Math.PI);
 f.state='hunt';f.timer=1;f.age=4;const x=f.x;
 s.moveFish(f,DT);assert.equal(f.state,'swim');assert.ok(f.x<x);assert.equal(f.flight,0);
});

function hunter(kind,g,mm,x,y=0){
 const s=tank(g,10);const f=s.spawn(kind,mm,s.p.x+x,s.p.y+y,Math.atan2(-y,-x));
 f.state='hunt';f.timer=4;f.age=3;
 return {s,f};
}
test('the red fin ambush starts in under 160ms, with an actual burst well over cruise',()=>{
 const {s,f}=hunter(3,348,1610,272);
 s.step(DT);assert.equal(f.state,'tell');
 assert.ok(f.warning<.16&&f.warning>.06);
 let fastest=0;
 for(let i=0;i<45;i++){
   const x=f.x,y=f.y;s.step(DT,0,1);if(f.state==='bite')fastest=Math.max(fastest,Math.hypot(f.x-x,f.y-y)/DT);
 }
 assert.ok(fastest>2*s.speed);
});
test('purple sail turns for a second strike, while a butterfly never does',()=>{
 for(const [kind,mm,expected] of [[2,610,2],[1,400,1]]){
   const {s,f}=hunter(kind,60,mm,197);
   s.step(DT);assert.equal(f.state,'tell');
   swim(s,.53,0,-1);swim(s,1.58,-1,-1);
   assert.equal(s.events.filter(e=>e.type==='dash').length,expected);
   assert.equal(s.events.filter(e=>e.type==='warn').length,expected);
 }
});
test('scar shark and eel can change heading while biting, unlike darting fish',()=>{
 for(const [k,mm,g] of [[6,4000,510],[11,66000,1400],[3,1650,371]]){
    const {s,f}=hunter(k,g,mm,-355);
    f.a=0;f.state='bite';f.timer=.4;f.duration=.45;
    swim(s,.2,0,-1);
    if(k===3)assert.ok(Math.abs(f.a)<.0001);else assert.ok(Math.abs(f.a)>.05);
 }
});
test('angler pulls a stationary player only inside its mouth cone, never through protection',()=>{
 for(const mode of ['front','behind','safe']){
   const {s,f}=hunter(5,800,12320,350);
   f.a=mode==='behind'?0:Math.PI;f.state='tell';f.warning=f.timer=.45;
   const x=s.p.x;if(mode==='safe')s.p.shield=1;
   swim(s,.23);if(mode==='front')assert.ok(s.p.x-x>30);else assert.equal(s.p.x,x);
 }
});
test('a whale uses a stronger current than an angler and the marlin leads a moving target',()=>{
 let shifts=[];
 for(const [k,g,mm] of [[5,800,11000],[12,2020,158000]]){
  const {s,f}=hunter(k,g,mm,365);const x=s.p.x;
  f.state='tell';f.warning=f.timer=.44;swim(s,.24);shifts.push(s.p.x-x);
 }
 assert.ok(shifts[1]>shifts[0]*1.13);
 const {s,f}=hunter(10,1100,31800,405);
 s.p.vy=s.speed;
 for(let i=0;i<96&&f.state==='hunt';i++)s.step(DT,0,1);
 assert.equal(f.state,'tell');assert.ok(Math.sin(f.a)>.18);
});

test('armoured puffer cannot be eaten or grant points while intact; a wall collision unlocks it',()=>{
 const {s,f}=hunter(8,610,2410,60);
 f.state='swim';s.resolve();assert.equal(s.total,0);assert.equal(s.g,610);assert.equal(edible(f,s.p.mm),false);
 f.state='bite';f.duration=f.timer=.7;f.x=s.p.x+220;f.y=146;f.a=-Math.PI/2;
 swim(s,.16);assert.equal(f.state,'open');assert.ok(edible(f,s.p.mm));assert.ok(f.timer>4);
 assert.ok(s.events.find(e=>e.type==='break'));
 s.hp=40;f.x=s.p.x+s.span*.415;f.y=s.p.y;s.step(DT);
 assert.equal(s.total,1);assert.equal(s.broken,1);assert.equal(s.hp,60);
});
test('a small armoured puffer can hurt in a ram but normal contact cannot, and a miss does not open it',()=>{
 const {s,f}=hunter(8,610,2400,-45);
 f.state='swim';s.resolve();assert.equal(s.total,0);assert.equal(s.hp,100);
 f.state='bite';f.duration=f.timer=.62;s.step(DT);assert.equal(s.hp,80);
 const q=hunter(8,610,2400,280);q.f.a=0;q.f.state='bite';q.f.timer=.06;
 swim(q.s,.22);assert.equal(edible(q.f,q.s.p.mm),false);
});
test('ray telegraphs the actual pulse radius, shocks once and has a finite edible recovery',()=>{
 for(const dodge of [false,true]){
  const {s,f}=hunter(9,1000,15500,121);s.step(DT);assert.equal(f.state,'tell');
  assert.ok(f.radius>150&&f.radius<285);assert.equal(edible(f,s.p.mm),false);
  swim(s,.83,dodge?-1:0);assert.equal(s.hp,dodge?100:80);
  assert.equal(f.state,'open');assert.equal(edible(f,s.p.mm),true);
  assert.equal(s.events.filter(e=>e.type==='pulse').length,1);
  f.x=s.p.x+350;swim(s,5);assert.equal(edible(f,s.p.mm),false);
  assert.equal(s.hp,dodge?100:80);
 }
});
test('simultaneous area effects and mouths obey a single global cooldown',()=>{
 const {s,f}=hunter(9,1010,16200,100);f.radius=220;f.state='tell';f.warning=.5;f.timer=DT;
 const other=s.spawn(10,30000,s.p.x-105,s.p.y,0);other.state='bite';other.duration=other.timer=.3;
 s.step(DT);assert.equal(s.hp,80);assert.ok(s.p.shield>2);
 assert.equal(s.events.filter(e=>e.type==='hit').length,1);
});
test('healthy schools outnumber large fish in every area, with fewer giants offshore',()=>{
 const counts=[];
 for(let area=0;area<9;area++){
  const s=new Sea(rng(70+area),{stage:area});s.nextHunt=1e5;
  let food=0,large=0,little=0,samples=0;
  for(let tick=0;tick<1800;tick++){
    s.step(DT,Math.cos(tick/135),.6*Math.sin(tick/100));
    if(tick<240||tick%20)continue;
    const live=s.fish.filter(f=>s.isVisible(f));
    food+=live.filter(f=>edible(f,s.p.mm)).length;
    little+=live.filter(f=>f.mm<s.p.mm*.55).length;
    large+=live.filter(f=>f.mm>=s.p.mm).length;
    samples++;
    assert.ok(s.fish.filter(f=>f.kind===8||f.kind===9).length<=1);
    assert.ok(s.fish.length<=32);assert.ok(live.every(f=>species[f.kind]&&Number.isFinite(f.x+f.y)));
  }
  counts.push(large/samples);
  assert.ok(large>0,'hunters are still present in area '+area);
  assert.ok(food>large*2.8&&little>large*1.8,'small fish dominate in area '+area);
  assert.ok(food/samples>=6);
 }
 assert.ok(Math.max(...counts.slice(5))<2.25);
});
test('late areas have active, larger opponents and special attacks even after 200 m',()=>{
 for(const area of [4,5,6,7,8,9]){
   const s=new Sea(rng(800+area),{stage:Math.min(8,area),endless:area===9,lap:5});
   const seen=new Set();let normals=0;
   for(let i=0;i<3600&&!s.result;i++){
     s.step(DT,i%720<360?1:-1,Math.cos(i/60));
     assert.ok(s.fish.filter(f=>['hunt','tell','bite','pivot','sweep'].includes(f.state)).length<=1);
     for(const e of s.events)if(e.type==='warn'){seen.add(e.kind);if(e.kind!==8&&e.kind!==9)normals++;}
     s.events=[];
   }
   assert.ok(normals>=1,'normal hunter in area '+area);
   assert.ok(seen.has(8)||seen.has(9),'special hunter in area '+area);
 }
});
test('endless roaming can never exhaust the available prey or predator classes',()=>{
 const s=new Sea(rng(110),{stage:8,endless:true,lap:37});s.sharkEaten=true;
 s.fish=[];s.nextHunt=1e5;
 for(let i=0;i<600;i++)s.step(DT);
 assert.ok(s.fish.some(f=>s.isVisible(f)&&f.mm>s.p.mm));
 assert.ok(s.fish.some(f=>s.isVisible(f)&&edible(f,s.p.mm)&&f.mm>s.p.mm*.15));
 assert.ok(s.fish.length<32);
});

test('a deliberate dash bursts past a bite, has a cooldown, and cannot cancel a lightning pulse',()=>{
 const {s,f}=hunter(6,442,4000,-102);f.a=0;f.state='bite';f.duration=f.timer=.48;
 assert.equal(s.boost(1,0),true);const x=s.p.x;
 swim(s,.15,1,0);assert.ok(s.p.x-x>105);assert.equal(s.hp,100);assert.equal(s.p.shield,0);
 assert.equal(s.boost(1,0),false);swim(s,2.9,1,0);assert.equal(s.boost(-1,0),true);
 const q=hunter(9,1000,13160,110);
 q.f.radius=242;q.f.state='tell';q.f.warning=.5;q.f.timer=DT;
 assert.equal(q.s.boost(0,-1),true);q.s.step(DT);assert.equal(q.s.hp,80);
});
test('a ten fish streak restores one missing heart; health is capped',()=>{
 const s=tank(0);s.hp=40;
 for(let i=0;i<10;i++){
   const f=s.spawn(0,70,s.p.x+s.span*.415,s.p.y,0);
   s.step(DT);assert.ok(f.gone);
 }
 assert.equal(s.hp,60);assert.equal(s.combo,10);assert.equal(s.events.filter(e=>e.type==='streak').length,1);
 s.hp=100;
 for(let i=0;i<10;i++){s.spawn(0,70,s.p.x+s.span*.415,s.p.y,0);s.step(DT);}
 assert.equal(s.hp,100);
});
test('late swimming keeps a natural tail cadence, even after many endless laps',()=>{
 for(const g of [0,840,2000,2650,2700,56000]){
   const s=tank(g);
   s.endless=g>=2700;
   swim(s,1,1);
   const prev=s.p.tail;
   swim(s,1,1);
   const beats=(s.p.tail-prev)/(Math.PI*2);
   assert.ok(beats>=1.4&&beats<=3.1,'unexpected beats at '+g+': '+beats);
 }
});
test('continuing after a boost at the finish gives control back immediately',()=>{
 const s=tank(2700);
 s.boost(1,0);s.p.kx=24;s.p.ky=50;s.result='won';
 assert.ok(s.dive());assert.equal(s.p.recharge,0);
 const x=s.p.x;swim(s,.16,-1);
 assert.ok(s.p.x<x&&s.p.boost===0&&s.p.slip===0&&s.p.kx===0&&s.p.ky===0);
});
test('ice sea eels surge part way through a pursuit, only once per attack',()=>{
 const rates=[];
 for(const g of [1560,2010]){
   const s=tank(g),f=s.spawn(11,Math.floor(s.p.mm*1.16),s.p.x-570,s.p.y,0);
   f.state='bite';f.timer=f.duration=tactic(f).time;f.wave=0;
   for(let i=0;i<62;i++)s.moveFish(f,DT);
   let d=0;
   for(let i=0;i<10;i++){s.moveFish(f,DT);d+=gap(f,f.prev);}
   assert.equal(f.state,'bite');rates.push(d/(s.speed*10*DT));
   assert.equal(s.events.filter(e=>e.type==='surge').length,g===1560?0:1);
 }
 assert.ok(rates[1]>rates[0]*1.16&&rates[1]<rates[0]*1.27,'a short kick without the old 53% multiplier');
});
test('a missed whale bite in the last sea sweeps only the indicated rear sector',()=>{
 for(const mode of ['early','behind','front','side','beyond','dash','guard','outgrown']){
   const s=tank(mode==='early'?2080:2350);
   const f=s.spawn(12,Math.round(s.p.mm*1.29),s.p.x+184,s.p.y,0);
   f.state='bite';f.duration=.42;f.timer=DT;
   s.step(DT);
   if(mode==='early'){assert.equal(f.state,'coast');continue;}
   assert.equal(f.state,'sweep');
   const arc=require('../sea.js').tailArc(f);
   assert.ok(arc.radius>200&&arc.radius<400&&arc.sector<Math.PI/2);
   assert.ok(arc.x===f.x&&arc.y===f.y&&Math.cos(arc.angle)<-.99);
   assert.equal(s.hp,100);
   if(mode==='front')s.p.x=f.x+170;
   if(mode==='side'){s.p.x=f.x;s.p.y=f.y+162;}
   if(mode==='beyond')s.p.x=f.x-arc.radius-1;
   if(mode==='outgrown')f.mm=s.p.mm;
   if(mode==='guard')s.p.shield=.8;
   if(mode==='dash'){swim(s,f.timer-.067);s.boost(0,1);}
   swim(s,.88);
   assert.equal(s.hp,mode==='behind'?80:100,mode);
   if(mode==='behind')assert.equal(s.events.filter(e=>e.type==='sweep').length,1);
 }
});
test('dashing past the last whale mouth evades the bite without cancelling its momentum',()=>{
 const s=tank(2350,2);
 const f=s.spawn(12,Math.round(s.p.mm*1.21),s.p.x-208,s.p.y,0);
 f.state='bite';f.duration=.42;f.timer=.25; // The lunge started .17s before contact.
 s.boost(-1,0);swim(s,.28);
 assert.equal(s.hp,100);
 assert.equal(f.state,'sweep');assert.ok(f.x>s.p.x);
 assert.equal(s.events.filter(e=>e.type==='tailWarn').length,1);
 swim(s,.45,-1);assert.equal(s.hp,100,'moving away can avoid the sweep on cooldown');
});
test('slipping through a puffer preserves its wall collision and opens its shell',()=>{
 const s=tank(1420);
 const p=s.p;p.y=273;
 const f=s.spawn(8,Math.round(.8*p.mm),p.x,p.y+91,-Math.PI/2);
 f.state='bite';f.duration=f.timer=.73;s.boost(0,1);
 swim(s,.45);assert.equal(f.state,'open');assert.equal(s.hp,100);
 assert.equal(s.events.filter(e=>e.type==='break').length,1);
});
test('one individual resamples its response on repeated encounters and sees a frontal approach sooner',()=>{
 const s=tank(400,92),f=s.spawn(2,845,s.p.x+78,s.p.y,0);
 f.age=5;
 const encounter=front=>{
   // Same fish, same position. Moving the threat away clears the pending decision.
   f.a=front?Math.PI:0;
   s.schoolMove(f,DT,1200,0,1200,61,s.span);
   assert.equal(f.notice,-1);
   s.schoolMove(f,DT,-78,0,78,61,s.span);
   assert.ok(f.notice>0);
   return f.notice;
 };
 const frontal=[],rear=[];
 for(let i=0;i<24;i++){frontal.push(encounter(true));rear.push(encounter(false));}
 assert.ok(new Set(frontal.map(v=>v.toFixed(3))).size>7);
 const mean=a=>a.reduce((sum,x)=>sum+x,0)/a.length;
 assert.ok(mean(rear)>mean(frontal)*1.35);
});
test('the next player dash is available exactly 1.6 seconds after a press',()=>{
 const s=tank(1900);
 assert.equal(BOOST_CD,1.6);
 for(let i=0;i<3;i++){
   assert.ok(s.boost(1,0));
   assert.equal(s.p.recharge,1.6);
   swim(s,1.6-DT,1);
   assert.ok(!s.boost(0,1));assert.ok(s.p.recharge>0);
   s.step(DT,1);assert.equal(s.p.recharge,0);
 }
});
test('green eel gives up a distant hunt early and a committed pursuit has a short limit',()=>{
 const s=tank(2040,42),p=s.p;
 const f=s.spawn(11,Math.round(p.mm*1.3),p.x+656,p.y,Math.PI);
 s.nextHunt=0;f.age=4;f.moves=1;s.populate(DT);
 assert.equal(f.state,'hunt');assert.ok(f.timer<=1.6);
 const q=hunter(11,2100,140000,-460);
 q.f.nerve=q.f.moves=1;swim(q.s,.26,1);
 assert.equal(q.f.state,'bite');assert.ok(q.f.duration<=.65);
 swim(q.s,.6,1);
 assert.ok(!active(q.f));
});
test('a player already fleeing a late eel can open a gap with one timed dash',()=>{
 for(const g of [1510,1980,2450,9700]){
   for(const direction of [-1,1]){
     const s=tank(g);s.endless=g>=2700;
     const p=s.p;p.vx=s.speed*direction;p.a=direction===1?0:Math.PI;
     const f=s.spawn(11,Math.floor(p.mm*1.29),p.x-direction*(s.span*1.04+184),p.y,p.a);
     Object.assign(f,{moves:1.15,nerve:.86,state:'hunt',age:5,timer:1.6});
     swim(s,.25,direction);assert.equal(f.state,'bite');
     assert.ok(s.boost(direction,0));
     swim(s,.85,direction);
     assert.equal(s.hp,100,'eel caught the dash at '+g);
     assert.ok(!active(f));assert.ok(gap(f,p)>s.span*1.2);
   }
 }
});
test('the eel remains dangerous up close and a late surge cannot outrun a dash',()=>{
 for(const g of [1550,2000,2520,9000]){
   const {s,f}=hunter(11,g,Math.round(lengthAt(g)*1.2),-340);
   s.endless=g>=2700;f.moves=1.15;f.nerve=.86;
   swim(s,1.25);assert.equal(s.hp,80);
   const chase=hunter(11,g,Math.round(lengthAt(g)*1.26),-462);
   chase.s.endless=g>=2700;chase.f.nerve=.86;chase.f.moves=1.15;
   let top=0;
   for(let i=0;i<120;i++){
     chase.s.moveFish(chase.f,DT);
     if(chase.f.state==='bite')top=Math.max(top,gap(chase.f,chase.f.prev)/DT/chase.s.speed);
   }
   assert.ok(top>1.25&&top<2.3,'peak pursuit multiplier '+top);
 }
});
test('marlin warns for at least 0.48 seconds and sticks to its committed heading',()=>{
 const warnings=new Set();
 for(const g of [925,1260,3150,12200]){
  for(const nerve of [.86,1,1.16]){
   const {s,f}=hunter(10,g,Math.round(lengthAt(g)*1.22),343);
   s.endless=g>=2700;f.nerve=nerve;s.step(DT);
   assert.equal(f.state,'tell');warnings.add(f.warning);
   const start=f.a,x=f.x,y=f.y;
   assert.ok(f.warning>=.48&&f.warning<=.63,'warning was '+f.warning);
   swim(s,.25);swim(s,.2,0,1);
   assert.equal(f.state,'tell');assert.equal(f.a,start);
   assert.equal(f.x,x);assert.equal(f.y,y);assert.equal(s.hp,100);
   swim(s,.36,0,1);
   const call=s.events.find(e=>e.type==='warn'),strike=s.events.find(e=>e.type==='dash');
   assert.ok(call&&strike&&strike.t-call.t>=.48);
   assert.ok(Math.abs(wrap(f.a-start))<1e-6);assert.equal(s.hp,100);
  }
 }
 assert.ok(warnings.size>2);
});
test('marlin is dodgeable without a dash but still punishes an ignored warning',()=>{
 for(const dodge of [false,true]){
   const {s,f}=hunter(10,1140,32200,287);f.nerve=.86;
   swim(s,.25);assert.equal(s.hp,100);
   swim(s,.8,0,dodge?-1:0);
   assert.equal(s.hp,dodge?100:80);
   assert.equal(s.events.filter(e=>e.type==='warn').length,1);
 }
});
test('two close bites 1.8 seconds apart can be dodged separately, without extending immunity',()=>{
 const s=tank(505),p=s.p;
 for(const [kind,mm] of [[6,4000],[3,2540]]){
   const f=s.spawn(kind,mm,p.x+.415*mm*s.scale+10,p.y,Math.PI);
   f.state='bite';f.timer=f.duration=.23;
   assert.ok(s.boost(1,0));swim(s,.2,1);
   assert.equal(p.slip,0);assert.ok(p.boost>0);assert.equal(p.shield,0);
   swim(s,1.6,1);assert.equal(s.hp,100);
 }
 assert.equal(s.events.filter(e=>e.type==='boost').length,2);
 assert.equal(s.events.filter(e=>e.type==='hit').length,0);
});
