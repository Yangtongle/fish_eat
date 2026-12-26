'use strict';
// Reproduce short attack windows on the real offline canvas with a frame stepper.
// This harness is not part of the game. The separate journey test uses real time.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const folder=path.resolve(__dirname,'../../tmp/v2/duels');
fs.mkdirSync(folder,{recursive:true});
(async()=>{
 const b=await chromium.launch({channel:process.env.CHANNEL||'chrome',headless:true});
 try{
   const p=await b.newPage({viewport:{width:1600,height:900},offline:true});
   const errors=[];
   p.on('pageerror',e=>errors.push(String(e)));
   await p.addInitScript(()=>{
     let frames=[],now;
     window.requestAnimationFrame=fn=>frames.push(fn);
     window.tick=(ms=25)=>{
       now??=performance.now();
       while(ms>0){
         const n=Math.min(40,ms);now+=n;ms-=n;
         const q=frames;frames=[];q.forEach(fn=>fn(now));
       }
     };
   });
   await p.goto(pathToFileURL(path.resolve(__dirname,'../../吞潮.html')).href);
   await p.waitForFunction(()=>typeof Game!=='undefined'&&Game.state==='home',null,{polling:50});
   await p.keyboard.press('Enter');await p.evaluate(()=>tick());
   assert.equal(await p.evaluate(()=>Game.state),'play');
   const snap=n=>p.screenshot({path:path.join(folder,n+'.jpg'),quality:94});
   const step=ms=>p.evaluate(ms=>tick(ms),ms);
   const stats=()=>p.evaluate(()=>{
     const s=Game.world,f=s.fish[0];
     return {hp:s.hp,state:f?.state,canEat:f&&Tide.edible(f,s.p.mm),cooldown:s.p.recharge,
       kind:f?.kind,x:s.p.x-s.camera,solved:s.broken,stage:s.stage,surge:f?.surge,tail:f?.sweepRadius};
   });
   const setup=(kind,g,dx,dy,ratio,py=440)=>p.evaluate(([kind,g,dx,dy,ratio,py])=>{
     const s=Game.world,p=s.p;s.g=s.view=g;p.mm=Tide.lengthAt(g);
     s.fish=[];s.events=[];s.hp=100;s.sharkEaten=true;s.nextSpawn=s.nextHunt=s.nextSpecial=1e6;
     s.time+=20;s.emit('grow',{stage:s.stage});
     Object.assign(p,{x:800,y:py,a:0,kx:0,ky:0,vx:0,vy:0,shield:0,boost:0,slip:0,recharge:0});
     s.camera=0;tick(22);s.time+=3.4;
     const f=s.spawn(kind,Math.round(p.mm*ratio),p.x+dx,p.y+dy,Math.atan2(-dy,-dx));
     f.state='hunt';f.age=4;f.timer=3;f.nerve=f.moves=1;
     tick(18);
   },[kind,g,dx,dy,ratio,py]);
   // Primary press is immediate. Holding or moving the mouse cannot re-trigger it.
   await p.mouse.move(600,440);await p.keyboard.down('w');await p.mouse.down();
   assert.ok(await p.evaluate(()=>Game.world.p.boostY<-.99&&Game.world.p.recharge===1.6));
   assert.ok(await p.isHidden('#stick'));
   assert.equal(await p.textContent('#power'),'1.6 秒');
   await step(120);await p.keyboard.up('w');await step(1510);
   await p.mouse.move(880,590);assert.equal((await stats()).cooldown,0);await p.mouse.up();
   await p.keyboard.press('Shift');assert.equal((await stats()).cooldown,0);
   // Idle clicks follow the fish, independent of cursor position.
   await p.mouse.click(120,600);
   assert.ok(await p.evaluate(()=>Game.world.p.boostY<-.99));
   await step(200);const charge=(await stats()).cooldown;
   await p.mouse.click(400,300);assert.equal((await stats()).cooldown,charge);
   await step(1330);assert.ok((await stats()).cooldown>0);
   await step(100);assert.equal((await stats()).cooldown,0);
   assert.equal(await p.textContent('#power'),'冲刺');
   // Secondary drag and primary dash can be used together on one mouse.
   await p.mouse.move(800,435);await p.mouse.down({button:'right'});await p.mouse.move(990,435);
   assert.ok(await p.isVisible('#stick'));assert.equal((await stats()).cooldown,0);
   await p.mouse.down({button:'left'});
   assert.ok(await p.evaluate(()=>Game.world.p.boostX>.99&&Game.world.p.recharge===1.6));
   await p.mouse.up({button:'right'});assert.ok(await p.isHidden('#stick'));await p.mouse.up();
   await setup(8,980,0,230,.77,239);
   assert.equal((await stats()).state,'tell');await snap('armour');
   await p.keyboard.down('d');await p.mouse.click(800,450);await step(240);await p.keyboard.up('d');
   await step(525);
   assert.ok((await stats()).canEat);assert.equal((await stats()).hp,100);await snap('shell');
   await setup(9,1200,166,0,.82);
   await step(195);assert.equal((await stats()).canEat,false);await snap('circle');
   await step(460);assert.equal((await stats()).hp,80);assert.ok((await stats()).canEat);
   await setup(9,1200,170,0,.82);
   await p.keyboard.down('a');await step(620);await p.keyboard.up('a');
   assert.equal((await stats()).hp,100);await snap('ray');
   await p.keyboard.down('d');await step(1400);await p.keyboard.up('d');
   assert.equal((await stats()).solved,1);
   // Observe the cue actually painted on the shipped canvas, no extra test overlays.
   await p.evaluate(()=>{
     const ctx=document.getElementById('water').getContext('2d'),text=ctx.fillText;
     window.cues=[];
     ctx.fillText=function(value,...rest){
       if(value==='蓄力'||value==='截击')cues.push(value);
       return text.call(this,value,...rest);
     };
   });
   await setup(10,1090,357,0,1.22);
   await step(230);
   assert.equal((await stats()).state,'tell');
   assert.equal(await p.evaluate(()=>cues.at(-1)),'蓄力');
   await snap('marlin');
   await p.keyboard.down('w');await step(195);
   assert.equal((await stats()).state,'tell');
   await snap('aim');await step(265);
   assert.equal(await p.evaluate(()=>cues.at(-1)),'截击');
   await step(320);await p.keyboard.up('w');
   assert.equal((await stats()).hp,100);assert.equal((await stats()).cooldown,0);
   await setup(10,1090,357,0,1.22);await step(905);
   assert.equal((await stats()).hp,80);
   await setup(11,1810,424,5,1.26);
   await p.keyboard.down('a');await step(620);await p.keyboard.up('a');
   assert.ok((await stats()).surge);await snap('eel');
   await setup(11,2290,365,0,1.24);
   await p.keyboard.down('a');await step(240);await p.mouse.click(800,450);
   await step(640);await p.keyboard.up('a');
   assert.equal((await stats()).hp,100);assert.notEqual((await stats()).state,'bite');
   await snap('escape');
   await setup(12,2400,494,0,1.25);await step(150);assert.equal((await stats()).state,'tell');await snap('current');
   const tail=async()=>{
     await setup(12,2400,220,0,1.25);
     await p.evaluate(()=>{
        const s=Game.world,f=s.fish[0];
        f.a=0;f.state='bite';f.timer=Tide.DT;f.duration=.42;tick(100);
     });
     assert.equal((await stats()).state,'sweep');assert.equal((await stats()).hp,100);
   };
   await tail();await snap('tail');await step(300);assert.equal((await stats()).hp,80);await snap('splash');
   await tail();await p.keyboard.down('a');await p.mouse.click(800,450);await step(550);await p.keyboard.up('a');
   assert.equal((await stats()).hp,100);
   assert.deepEqual(await p.evaluate(()=>Game.audioStatus.errors),[]);
   assert.deepEqual(errors,[]);console.log('Mouse cooldown, puffer, ray, marlin cues, eel, whale, counterplay and protection passed on the offline canvas.');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
