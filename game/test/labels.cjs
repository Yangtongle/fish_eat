'use strict';
// Exercise the actual canvas renderer in isolation, keeping movement identical between builds.
const assert=require('node:assert/strict');
const {chromium}=require('playwright'),path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome',headless:true});
 try{
   const page=await browser.newPage({offline:true,viewport:{width:960,height:540}});
   const errors=[];page.on('pageerror',e=>errors.push(String(e)));
   await page.goto(pathToFileURL(path.resolve(__dirname,'../../吞潮.html')).href);
   await page.waitForFunction(()=>typeof Game!=='undefined'&&Game.state==='home');
   const stats=await page.evaluate(async()=>{
     const c=document.createElement('canvas');c.width=640;c.height=360;
     const ctx=c.getContext('2d'),original=ctx.fillText,rows=[];
     ctx.fillText=function(value,x,y,...rest){
       if(/^(可吃 |危险 |＝ |诱它撞壁|保护 |吸流)/.test(value)){
         const p=new DOMPoint(x,y).matrixTransform(this.getTransform());
         rows.push({x:p.x*Tide.W/c.width,y:p.y*Tide.H/c.height,label:value.trim()});
       }
       return original.call(this,value,x,y,...rest);
     };
     const bg=new Image();bg.src=assets.shallow;await bg.decode();
     const prefs={aid:true,shake:false,flash:false,float:false};
     const paint=renderer(c,{shallow:bg},prefs);
     const s=new Tide.Sea(()=>.42),p=s.p;
     Object.assign(s,{time:25,g:0,view:0,camera:0,fish:[]});
     Object.assign(p,{x:690,y:460,mm:200,a:0});
     function frame(){
       s.time+=1/60;rows.length=0;paint.game(s);
       return rows.find(r=>/^(可吃 |危险 |＝ )/.test(r.label));
     }
     function fish(mm,y,x=969){
       return s.spawn(1,mm,x,y,0);
     }
     function reset(){
       s.fish=[];p.shield=0;p.mm=200;p.y=460;p.a=0;p.x=690;prefs.aid=true;paint.reset(s);
     }
     const stats={};
     for(const mm of [193,200,209]){
       reset();const f=fish(mm,460);
       let flips=0,old=0,maxStep=0,offset=null;
       for(let i=0;i<120;i++){
         f.y=487+6.1*Math.sin(i/57);f.a=i*.021;
         const row=frame();if(!row)throw Error('missing comparison');
         const side=Math.sign(row.y-f.y);
         if(old&&old!==side)flips++;old=side;
         if(offset!=null)maxStep=Math.max(maxStep,Math.abs(row.y-f.y-offset));
         offset=row.y-f.y;
       }
       stats[mm]={flips,maxStep:Math.round(maxStep*100)/100};
     }
     reset();
     const a=fish(193,316),b=fish(209,604);
     let switches=0,prev='';
     for(let i=0;i<80;i++){
       a.x=968+Math.cos(i*.55)*3;
       const current=frame().label;
       if(prev&&current!==prev)switches++;
       prev=current;
     }
     stats.switches=switches;
     a.x+=130;b.x-=120;
     stats.closer=frame().label;
     s.fish=[a];a.x=959;stats.removed=frame().label;
     p.mm=192;stats.changed=frame().label;
     a.state='hunt';stats.attacking=!!frame();a.state='swim';
     prefs.aid=false;stats.disabled=!!frame();
     reset();
     const edge=fish(196,446);let side=0,flips=0;
     for(let i=0;i<180;i++){
       edge.y=i<70?446-i*4.2:178+3.2*Math.sin(i*.28);
       const r=frame();if(!r||r.y<119||r.y>782)throw Error('outside playable area');
       const next=Math.sign(r.y-edge.y);
       if(side&&next!==side)flips++;
       side=next;
     }
     stats.edgeFlips=flips;
     reset();
     // A nearby player can briefly obstruct both sides during a single dash.
     const crossing=fish(196,460,780);
     p.y=290;side=Math.sign(frame().y-crossing.y);flips=0;
     for(let i=0;i<20;i++){
       p.y=310+i*12;
       const r=frame(),next=Math.sign(r.y-crossing.y);
       if(side&&next!==side)flips++;
       side=next;
     }
     stats.dashFlips=flips;
     reset();
     // An obstruction on the inward side must not push text onto the fish at the edge.
     const top=fish(196,145,770);p.y=226;
     stats.topOffset=Math.round(frame().y-top.y);
     reset();
     const bottom=fish(196,761,770);p.y=680;
     stats.bottomOffset=Math.round(bottom.y-frame().y);
     // Don't switch to the narrow strip at an edge when a player crosses briefly.
     reset();
     const shallow=fish(196,158,765);p.y=400;
     side=Math.sign(frame().y-shallow.y);flips=0;
     for(let i=0;i<25;i++){
       shallow.y=158+26*Math.sin(i*Math.PI/24);
       p.y=400-139*Math.sin(i*Math.PI/24);
       const next=Math.sign(frame().y-shallow.y);
       if(side!==next)flips++;
       side=next;
     }
     stats.edgeBounce=flips;
     return stats;
   });
   console.log(stats);
   assert.deepEqual(errors,[]);
   for(const mm of [193,200,209]){
     assert.equal(stats[mm].flips,0);
     assert.ok(stats[mm].maxStep<1);
   }
   assert.equal(stats.switches,0);
   assert.match(stats.closer,/危险/);
   assert.match(stats.removed,/可吃/);
   assert.match(stats.changed,/危险/);
   assert.equal(stats.attacking,false);
   assert.equal(stats.disabled,false);
   assert.equal(stats.edgeFlips,1);
   assert.ok(stats.dashFlips<=1,'one dash cannot flip the label back and forth');
   assert.ok(stats.topOffset>43&&stats.bottomOffset>43);
   assert.equal(stats.edgeBounce,0);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
