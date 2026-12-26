// Play the real, offline build using the keyboard and primary mouse button. World access is read-only.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const folder=path.resolve(__dirname,'../../tmp/session-'+(process.env.OUT||'pilot'));
fs.mkdirSync(folder,{recursive:true});
(async()=>{
 const b=await chromium.launch({channel:process.env.CHANNEL||'chrome',headless:true});
 const page=await b.newPage({viewport:{width:1440,height:810},offline:true});
 const failures=[];page.on('request',r=>{if(/^https?:/.test(r.url()))failures.push('unexpected network');});page.on('pageerror',e=>failures.push(String(e)));
 try{
   await page.addInitScript({content:'window.navigate=('+require('./pilot.cjs').toString()+');'});
   await page.goto(pathToFileURL(path.resolve(__dirname,'../../吞潮.html')).href);
   await page.waitForFunction(()=>typeof Game!=='undefined'&&Game.state==='home');
   await page.keyboard.down('d');
   const begun=Date.now(),seen=new Set();
   let held='d',last=0,lastHit=-99,hp=100,stage=-1,pending=0,prior={},attempts=0,done=false;
   const capture=name=>page.screenshot({type:'jpeg',quality:94,path:path.join(folder,name+'.jpg')});
   async function steer(keys){
     for(const k of held)if(!keys.includes(k))await page.keyboard.up(k);
     for(const k of keys)if(!held.includes(k))await page.keyboard.down(k);
     held=keys;
   }
   while(Date.now()-begun<1200*1000){
     await page.waitForTimeout(+process.env.DECIDE||142);
     const info=await page.evaluate(prev=>{
       const s=Game.world;
       const f=s.fish.find(b=>Tide.active(b)),special=s.fish.find(b=>b.state==='open'&&s.isVisible(b));
       return {action:navigate(s,prev),t:s.time,state:Game.state,stage:s.stage,g:s.g,total:s.total,
         mm:s.p.mm,combo:s.longest,hp:s.hp,solved:s.broken,shield:s.p.shield,endless:s.endless,
         special:special?.kind,attack:f?.state,kind:f?.kind,errors:Game.audioStatus.errors,audio:Game.audioStatus.state};
     },prior);
     assert.deepEqual(failures,[]);assert.deepEqual(info.errors,[]);
     const {action,...stats}=info;
     if(info.state==='ending'){await steer('');continue;}
     if(info.state!=='play'){
       await steer('');console.log('result',JSON.stringify(stats));
       await capture('result-'+attempts);
       if(info.state==='won'){
         assert.equal(info.g,2700);assert.equal(info.mm,200000);
         await page.keyboard.press('c');
       }else{
         assert.equal(info.state,'lost');assert.ok(++attempts<12);
         await page.keyboard.press(info.stage?'r':'Enter');
       }
       await page.waitForFunction(()=>Game.state==='play');
       hp=100;lastHit=-99;prior={};stage=-1;last=0;continue;
     }
     const keys=(action.x>0?'d':action.x<0?'a':'')+(action.y>0?'s':action.y<0?'w':'');
     await steer(keys);if(action.boost)await page.mouse.click(720,405);
     prior=action;
     if(stage!==info.stage||info.t>=last+20){
       console.log('voyage',Math.round((Date.now()-begun)/1000),JSON.stringify(stats));last=info.t;
     }
     if(info.hp<hp){assert.ok(info.t-lastHit>1.5);lastHit=info.t;}
     hp=info.hp;
     if(stage!==info.stage){stage=info.stage;pending=info.t+4;}
     let name;
     if(pending&&info.t>pending){pending=0;name='area'+stage;}
     else if(info.special)name='solved'+info.special;
     else if(info.attack==='tell'||info.attack==='bite'||info.attack==='sweep')name=info.attack+info.kind;
     else if(info.combo>3)name='combo';
     if(name&&!seen.has(name)){seen.add(name);await capture(name);}
     if(info.endless&&info.mm>200000){
       assert.ok(info.audio==='running');await capture('endless');
       console.log('Passed, including endless growth',JSON.stringify(stats),{attempts});done=true;break;
     }
   }
   assert.ok(done,'Did not complete the journey in time.');
   assert.deepEqual(failures,[]);
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
