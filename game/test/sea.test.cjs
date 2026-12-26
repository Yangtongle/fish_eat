const assert = require('node:assert/strict');
const test = require('node:test');
const {Sea,lengthAt,reward,canReach,mouth,W,H,DT,gates,zones,GOAL,phase} = require('../sea.js');

function seed(n=4) { return () => (n=Math.imul(1664525,n)+1013904223>>>0)/2**32; }
function tank(g=0){
 const s=new Sea(seed()); s.fish=[]; s.events=[]; s.g=g; s.p.mm=lengthAt(g); s.time=11; s.view=g; return s;
}
function step(s,t,x=0,y=0){for(let i=0;i<Math.round(t/DT);i++)s.step(DT,x,y);}
function food(s,mm){return s.spawn(0, mm,s.p.x+34,s.p.y,0);}
function foe(s,mm=300){let f=s.spawn(1,mm,s.p.x-38,s.p.y,0);f.state='bite';f.timer=.38;return f;}
test('body length is monotonic and growth tiers are inclusive only at their start',()=>{
 assert.deepEqual([0,200,400,500,600,800,1000,1350,1750,2200,2700].map(lengthAt),[200,500,1250,2000,3200,8000,20000,40000,70000,120000,200000]);
 for(let i=1;i<=2700;i++) assert.ok(lengthAt(i)>=lengthAt(i-1));
 for(let i=4;i<=2700;i++) assert.ok(lengthAt(i)>lengthAt(i-4));
 assert.ok(lengthAt(648)<4000&&lengthAt(650)>4000&&lengthAt(936)<15000&&lengthAt(938)>15000);
 assert.deepEqual([.399,.4,.749,.75,.999,1,1.1].map(reward),[4,8,8,14,14,0,0]);
});
test('first D feeds the player, no opening damage, diagonals normalized',()=>{
 let a=new Sea(seed()), b=new Sea(seed());step(a,.24,1);step(b,.24,1,1);
 assert.ok(a.g>0);assert.ok(Math.abs(Math.hypot(b.p.vx,b.p.vy)-a.p.vx)<1);
 step(a,7.6,1);assert.equal(a.hp,100);
});
test('input responds, vertical mouth and near-wall position stay on screen',()=>{
 let s=tank();s.time=0;step(s,.14,1);assert.ok(s.p.vx>=.88*s.speed);
 step(s,.18);assert.ok(s.p.vx<=.11*s.speed);
 step(s,2,0,-1);assert.ok(mouth(s.p,s.span).y>=0);
 step(s,3,0,1);assert.ok(mouth(s.p,s.span).y<=H);
});
test('equal fish and tails cannot kill; sweeps detect even a small fish between two poses',()=>{
 let s=tank();foe(s,200);food(s,200);s.step(DT,0,0);assert.equal(s.g,0);assert.equal(s.hp,100);
 let a={x:0,y:0,a:0},b={x:-25,y:0,a:0};
 assert.equal(canReach(a,60,b,20),false);
 assert.equal(canReach({...a,x:49,prev:{x:-40,y:0,a:0}},40,{...b,x:20},12),true);
});
test('five simultaneous attacks cost just one bar and protection still allows eating',()=>{
 let s=tank();for(let i=0;i<5;i++)foe(s);s.step(DT,0,0);
 assert.equal(s.hp,80);assert.equal(s.events.filter(e=>e.type==='hit').length,1);
 step(s,.32);food(s,104);foe(s);s.step(DT,0,0);assert.equal(s.hp,80);assert.equal(s.g,8);
 assert.ok(s.p.shield>1.8);
});
test('persistent overlaps must separate, old contacts cannot get queued at expiry',()=>{
 const s=tank(), f=foe(s);s.step(DT,0,0);
 assert.ok(f.blocked && f.cool>=3);
 for(let i=0;i<421;i++){
   f.x=s.p.x-38;f.y=s.p.y;f.a=0;f.state='bite';f.timer=.34;
   s.step(DT,0,0);
 }
 assert.equal(s.hp,80);assert.equal(f.blocked,true);
});
test('stage healing, combo expiry and growth before enemy damage',()=>{
 const s=tank(192);s.hp=60; food(s,s.p.mm-1);foe(s,s.p.mm+1);s.step(DT,0,0);
 assert.equal(s.hp,80);assert.equal(s.g,206);assert.equal(s.combo,1);
 food(s,170);s.step(DT,0,0);assert.equal(s.combo,2);s.fish=[];s.nextSpawn=99;step(s,1.84);assert.equal(s.combo,0);
});
test('no healing: only fifth legal bite is fatal, victory wins ties',()=>{
 let s=tank();for(let i=0;i<5;i++){
  s.fish=[];foe(s);s.step(DT,0,0);
  assert.equal(s.hp,100-20*(i+1)); if(i<4){assert.equal(s.result,null);s.fish=[];step(s,2.23);}
 }
 assert.equal(s.result,'lost');const end=s.time;s.step(DT,1,0);assert.equal(s.time,end);
 s=tank(2698);s.hp=20;const t=s.spawn(12,150000,s.p.x+130,s.p.y,0);
 const hunter=s.spawn(12,209000,s.p.x-131,s.p.y,0);hunter.state='bite';hunter.timer=.38;
 s.step(DT,0,0);assert.equal(s.result,'won');assert.equal(s.g,2700);assert.equal(s.hp,20);
 assert.ok(!s.fish.includes(t),'A swallowed fish cannot linger during the finale');
});
test('warning locks the visible heading and leaves room to sidestep',()=>{
 const s=tank();const b=s.spawn(1,330,s.p.x-203,s.p.y,0);
 b.state='hunt';b.timer=3;s.step(DT,0,0);assert.equal(b.state,'tell');
 const aim=b.a;step(s,.34,0,-1);assert.equal(b.a,aim);step(s,.74,0,-1);
 assert.equal(s.hp,100);assert.ok(s.events.some(e=>e.type==='dash'));
});
test('the same single scar shark changes sides and never reappears after capture',()=>{
 const s=tank(648);s.time=80;s.nextHunt=200;
 const shark=s.spawn(6,4000,s.p.x+225,s.p.y,Math.PI);
 shark.state='hunt';shark.timer=3;
 s.spawn(4,2300,s.p.x+65,s.p.y,0);s.step(DT,0,0);
 assert.ok(s.chaseAt>0);assert.equal(shark.state,'swim');
 assert.equal(s.fish.filter(f=>f.kind===6).length,1);
 shark.x=s.p.x+85;s.step(DT,0,0);assert.ok(s.sharkEaten);
 step(s,7);assert.ok(!s.fish.some(f=>f.kind===6));
});
test('a steady head-on swim can be intercepted, while a sidestep after the warning avoids it',()=>{
 function trial(dodge){
   const s=tank();s.nextSpawn=99;s.nextHunt=99;s.p.vx=s.speed;
   const foe=s.spawn(1,340,s.p.x+650,s.p.y-120,Math.PI);
   foe.state='hunt';foe.timer=3;
   let warn=0,heading=null;
   for(let i=0;i<230;i++){
     s.step(DT,1,warn&&dodge?-1:0);
     if(foe.state==='tell'&&!warn){warn=s.time;heading=foe.a;}
     if(foe.state==='tell'||foe.state==='bite')assert.ok(Math.abs(foe.a-heading)<1e-6);
   }
   const dash=s.events.find(e=>e.type==='dash');
   assert.ok(warn&&dash&&dash.t-warn>=.28&&dash.t-warn<.43);
   return s.hp;
 }
 assert.equal(trial(false),80);assert.equal(trial(true),100);
});
test('large wild fish sharing a lane drift apart and cannot push the player',()=>{
 const s=tank(860);s.nextSpawn=99;s.nextHunt=99;
 const a=s.spawn(5,15000,s.p.x+390,420,Math.PI);
 const b=s.spawn(5,14700,s.p.x+385,422,Math.PI);
 b.wave=a.wave;b.pace=a.pace;const start=s.p.x;
 step(s,.75);
 assert.ok(Math.abs(b.y-a.y)>70,'the overlap should disperse');
 assert.equal(s.p.x,start);assert.equal(s.hp,100);
});
test('a player below the surface can still dodge an overhead threat at the boundary',()=>{
 const s=tank(838);s.nextSpawn=99;s.nextHunt=99;
 const f=s.spawn(5,15000,s.p.x+310,s.p.y,Math.PI);
 f.state='hunt';f.timer=3;
 s.step(DT);
 const start=s.events.find(e=>e.type==='warn');assert.ok(start);
 step(s,1.55,0,-1);
 const dash=s.events.find(e=>e.type==='dash');assert.ok(dash&&dash.t-start.t>=.36&&dash.t-start.t<.56);
 assert.equal(s.hp,100);assert.ok(s.p.y>=0);
});
test('reversing bends the tail, settles in the new heading and does not shift the mouth',()=>{
 const s=tank();s.nextHunt=100;s.nextSpawn=100;
 step(s,.34,1);const angle=s.p.a;
 step(s,.08,-1);
 assert.ok(Math.abs(s.p.bend)>.36);
 assert.ok(Math.abs(s.p.a-angle)>1.3);
 step(s,.38,-1);
 assert.ok(Math.abs(s.p.bend)<.07);
 assert.ok(Math.abs(s.p.a)>3.12);
 assert.ok(Math.abs(mouth(s.p,s.span).x-(s.p.x-s.span*.415))<.01);
});
test('shield expires after 264 ticks and an attack must be new to land',()=>{
 const s=tank();s.nextHunt=999;s.nextSpawn=999;
 foe(s);s.step(DT);
 const t=s.time;s.fish=[];
 for(let i=0;i<262;i++)s.step(DT);
 foe(s);s.step(DT);assert.equal(s.hp,80);assert.ok(s.p.shield>0);
 s.fish=[];foe(s);s.step(DT);
 assert.equal(s.hp,60);assert.ok(Math.abs(s.time-t-2.2)<1e-7);
});
test('large fish that get overtaken mid-warning become safe',()=>{
 const s=tank(646);s.nextHunt=999;
 const f=s.spawn(6,4000,s.p.x+191,s.p.y,Math.PI);
 f.state='hunt';f.timer=1;s.step(DT);assert.equal(f.state,'tell');
 s.spawn(4,3650,s.p.x+63,s.p.y,0);s.step(DT);
 assert.ok(s.p.mm>4000&&f.state==='swim');
});
test('at either vertical limit the mouth clears the HUD in all nine areas',()=>{
 for(const g of [0,200,400,600,800,1000,1350,1750,2200,2698]){
   const s=tank(g);s.time=0;s.nextHunt=999;s.nextSpawn=999;
   step(s,1.7,0,-1);assert.ok(mouth(s.p,s.span).y>=75);
   step(s,2.2,0,1);
   assert.ok(mouth(s.p,s.span).y<=800,'mouth has to stay above the growth bar');
 }
});
test('the 216th tick keeps the combo alive, the 217th starts a new chain',()=>{
 for(const ticks of [216,217]){
  const s=tank();s.time=100;s.nextSpawn=999;s.nextHunt=999;
  food(s,104);s.step(DT);assert.equal(s.combo,1);
  for(let i=1;i<ticks;i++)s.step(DT);
  food(s,104);s.step(DT);assert.equal(s.combo,ticks===216?2:1);
 }
});
test('a diagonal attack reaching the surface must not turn into a horizontal bite',()=>{
 for(const dir of [-1,1]){
   const s=tank();s.nextSpawn=999;s.nextHunt=999;
   s.p.y=dir===-1?0:H;
   s.movePlayer(DT,0,0); // start from the actual playable boundary
   const f=s.spawn(1,350,s.p.x+55,s.p.y-dir*20,Math.atan2(dir*20,-55));
   const origin={x:f.x,y:f.y};
   f.state='hunt';f.timer=2;
   s.step(DT);
   const heading=f.a;
   assert.ok(Math.abs(Math.sin(heading))>.3);
   assert.equal(f.state,'tell');
   step(s,f.warning-.16);
   for(let i=0;i<89;i++){
     s.step(DT,-1,0);
     if(f.state==='bite'){
       const off=(f.x-origin.x)*Math.sin(heading)-(f.y-origin.y)*Math.cos(heading);
       assert.ok(Math.abs(off)<1e-5,'stayed within the shown lane');
     }
   }
   assert.equal(s.hp,100);
 }
});
test('20 metres leads into the storm, 200 metres wins, endless can grow beyond the target',()=>{
 assert.equal(GOAL,2700);assert.equal(zones.length,9);assert.equal(phase(1000),5);
 assert.equal(phase(2700),8);assert.equal(lengthAt(3200),400000);
 const s=tank(996);s.nextSpawn=999;s.nextHunt=999;
 const eat=()=>{s.spawn(4,4000,s.p.x+s.span*.415,s.p.y,0);s.step(DT);};
 eat();assert.equal(s.stage,5);assert.equal(s.result,null);assert.equal(s.g,1000);
 assert.equal(s.dive(),false);s.view=s.g=2698;s.p.mm=lengthAt(s.g);eat();
 assert.equal(s.result,'won');assert.equal(s.dive(),true);
 assert.equal(s.endless,true);assert.equal(s.result,null);assert.equal(s.hp,100);
 step(s,.25);eat();assert.ok(s.p.mm>200000);assert.equal(s.result,null);
 s.g=27300;s.view=s.g;s.p.mm=lengthAt(s.g);s.step(DT,1,0);
 assert.ok(s.speed>400&&s.span<310&&Number.isFinite(s.p.mm));
});
test('area retries enter the right region at full health with no lingering attack',()=>{
 for(let stage=1;stage<=8;stage++){
   const s=new Sea(seed(4),{stage});assert.equal(s.stage,stage);assert.equal(s.hp,100);
   assert.equal(s.p.mm,lengthAt(gates[stage]));assert.equal(s.g,s.view);
   assert.equal(s.retry,true);assert.equal(s.total,0);assert.notEqual(s.result,'won');
   assert.ok(s.fish.length>=6);assert.ok(s.fish.some(f=>f.mm<s.p.mm&&s.isVisible(f)));
   step(s,2);assert.equal(s.hp,100);
 }
});
