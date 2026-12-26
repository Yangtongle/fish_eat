const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const html=path.resolve(__dirname,'../../吞潮.html');
const shotDir=path.resolve(__dirname,'../../tmp/v2/'+(process.env.OUT||'shots'));
fs.mkdirSync(shotDir,{recursive:true});
async function main(){
  assert.ok(fs.existsSync(html),'No standalone offline game was built');
  const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome',headless:true});
  const errors=[],http=[];
  try{
    const page=await browser.newPage({viewport:{width:1366,height:768},offline:true});
    page.on('request',r=>{if(/^https?:/.test(r.url()))http.push(r.url());});
    page.on('pageerror',e=>errors.push(String(e)));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,150));});
    const state=()=>page.evaluate(()=>Game.state);
    const snap=async n=>{await page.waitForTimeout(250);await page.screenshot({path:path.join(shotDir,n+'.jpg'),quality:86});};
    await page.goto(pathToFileURL(html).href);
    await page.waitForFunction(()=>typeof Game!=='undefined' && Game.state==='home',null,{timeout:10000});
    await snap('home');
    await page.click('#book');
    assert.equal(await page.locator('#species button').count(),14);
    for(const [id,name] of ['三点','银梭鱼','薄荷蝶鱼','紫帆鱼','梭牙鱼','岩斑鱼','红鳍鲨','灯须巨颚鱼','铁甲鲀','雷纹鳐','破浪旗鱼','幽影海鳗','裂潮鲸','星砂鱼'].entries()){
      const entry=page.locator('#species button').nth(id);await entry.click();
      assert.ok((await page.textContent('#fishName')).includes(name));
      assert.equal(await entry.getAttribute('aria-pressed'),'true');
      if([6,8,9,10,11,12,13].includes(id))await snap('atlas'+id);
    }
    await page.click('#close');await page.click('#sound');
    assert.equal(await page.getAttribute('#sound','aria-label'),'开启声音');
    await page.keyboard.press('m');assert.equal(await page.getAttribute('#sound','aria-label'),'静音');
    if(await page.evaluate(()=>document.fullscreenEnabled)){
      await page.keyboard.press('f');await page.waitForFunction(()=>document.fullscreenElement!==null);
      await page.keyboard.press('f');await page.waitForFunction(()=>document.fullscreenElement===null);
    }
    await page.click('#guide');await snap('guide');
    assert.match(await page.textContent('#instructions'),/200 米/);
    assert.match(await page.textContent('#instructions'),/鼠标左键/);
    assert.match(await page.textContent('#instructions'),/冷却 1\.6 秒/);
    assert.match(await page.textContent('#instructions'),/右键/);
    assert.doesNotMatch(await page.textContent('#instructions'),/Shift/i);
    await page.keyboard.press('Escape');
    await page.click('#settings');
    await page.locator('#music').evaluate(s=>{s.value=37;s.dispatchEvent(new Event('input'));});
    await page.uncheck('#shake');await page.check('#aid');await snap('settings');await page.keyboard.press('Escape');
    await page.keyboard.down('d');
    await page.waitForFunction(()=>Game.world?.g>0);
    await page.keyboard.up('d');
    assert.equal(await state(),'play');await snap('play');
    await page.waitForFunction(()=>Game.audioStatus.state==='running'&&Game.audioStatus.tracks.score==='sea0');
    // A click on volume should not divert the next keyboard pause.
    await page.click('#sound');await page.keyboard.press('Space');
    assert.equal(await state(),'pause');
    await page.keyboard.press('m');await page.keyboard.press('Space');
    await page.waitForFunction(()=>Game.state==='play');
    assert.equal(await page.evaluate(()=>Game.world.p.recharge),0);
    await page.mouse.move(600,380);await page.mouse.down({button:'right'});await page.mouse.move(742,380);
    await page.waitForFunction(()=>Game.world.p.vx>300);await page.mouse.up({button:'right'});
    await page.waitForFunction(()=>Game.world.p.vx<4);
    assert.ok(await page.isHidden('#stick'));
    await page.keyboard.press('Shift');
    assert.equal(await page.evaluate(()=>Game.world.p.recharge),0);
    await page.mouse.click(605,363);
    assert.ok(await page.isHidden('#stick'));
    assert.ok(await page.evaluate(()=>Game.world.p.recharge>0&&Game.world.p.recharge<=1.6));await snap('dash');
    await page.keyboard.press('Escape');assert.equal(await state(),'pause');
    const before=await page.evaluate(()=>Game.world.time);await snap('paused');
    assert.equal(await page.evaluate(()=>Game.world.time),before);
    for(const [button,panel] of [['paPrefs','prefs'],['paHelp','instructions'],['paBook','atlas']]){
      await page.click('#'+button);assert.ok(await page.isVisible('#'+panel));
      await page.keyboard.press('Escape');assert.ok(await page.isVisible('#paused'));
    }
    assert.equal(await page.evaluate(()=>Game.world.time),before);
    await page.waitForFunction(()=>Game.audioStatus.state==='suspended');
    await page.click('#resume');await page.waitForFunction(()=>Game.state==='play');
    await page.keyboard.down('w');await page.waitForTimeout(460);await page.keyboard.up('w');
    assert.ok(await page.evaluate(()=>Game.world.p.y<430));
    await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
    assert.equal(await state(),'pause');
    await page.click('#resume');await page.waitForFunction(()=>Game.state==='play');
    for(let i=1;i<=8;i++){
      await page.evaluate(i=>{
        const s=Game.world;s.g=Tide.gates[i]+60;s.p.mm=Tide.lengthAt(s.g);s.view=s.g;s.p.y=450;s.p.a=0;s.fish=[];s.nextHunt=1e4;s.nextSpecial=1e4;
        s.emit('grow',{stage:i});for(let j=0;j<11;j++)s.restock(j%2===0,j%3!==0);
      },i);
      await page.waitForTimeout(3180);await snap('zone'+(i+1));
      assert.equal(await page.evaluate(()=>Game.audioStatus.tracks.score),['sea0','sea1','sea2','sea3','sea4','Storm','Magma','Ice','Aurora'][i]);
    }
    await page.evaluate(()=>{
      const s=Game.world;s.fish=[];s.p.y=430;s.time=50;
      const f=s.spawn(12,164000,s.p.x-136,s.p.y,0);f.state='bite';f.timer=.38;
    });
    await page.waitForFunction(()=>Game.world.p.shield>0,null,{timeout:3000});
    await snap('protection');
    await page.click('#pause');const remaining=await page.evaluate(()=>Game.world.p.shield);
    assert.ok(remaining>0);
    await page.waitForTimeout(175);assert.equal(await page.evaluate(()=>Game.world.p.shield),remaining);
    await page.keyboard.press('Escape');await page.waitForFunction(()=>Game.state==='play');
    await page.evaluate(()=>{
      const s=Game.world;s.p.shield=0;s.fish=[];s.hp=20;
      const f=s.spawn(12,164000,s.p.x-136,s.p.y,0);f.state='bite';f.timer=.38;
    });
    await page.waitForFunction(()=>Game.state==='lost');await snap('lost');
    await page.click('#retry');await page.waitForFunction(()=>Game.state==='play');
    assert.ok(await page.evaluate(()=>Game.world.g===2200&&Game.world.hp===100&&Game.world.retry));
    await page.keyboard.press('Escape');await page.click('#leave');await page.click('#start');
    assert.ok(await page.evaluate(()=>Game.world.g===0&&Game.world.hp===100));
    await page.evaluate(()=>{
      const s=Game.world;s.fish=[];s.g=2698;s.view=s.g;s.p.mm=Tide.lengthAt(s.g);s.spawn(12,144000,s.p.x+144,s.p.y,Math.PI);
    });
    await page.waitForFunction(()=>Game.state==='won');await snap('won');
    await page.click('#further');await page.waitForFunction(()=>Game.state==='play');
    assert.ok(await page.evaluate(()=>Game.world.endless&&Game.world.p.mm===200000&&Game.world.hp===100));
    await page.evaluate(()=>{const s=Game.world;s.fish=[];s.p.shield=0;s.spawn(11,144000,s.p.x+130,s.p.y,0);});
    await page.waitForFunction(()=>Game.world.p.mm>200000);await snap('endless');
    await page.evaluate(()=>{const s=Game.world;s.fish=[];s.time=20;s.hp=20;
      const f=s.spawn(11,300000,s.p.x-170,s.p.y,0);f.state='bite';f.timer=.37;});
    await page.waitForFunction(()=>Game.state==='lost');await page.keyboard.press('Enter');
    assert.ok(await page.evaluate(()=>!Game.world.endless&&Game.world.p.mm===200));
    await page.keyboard.press('Escape');await page.click('#leave');await page.waitForFunction(()=>Game.state==='home');
    assert.equal(await page.inputValue('#music'),'37');
    console.log('Sound',await page.evaluate(()=>Game.audioStatus));
    await page.reload();await page.waitForFunction(()=>typeof Game!=='undefined'&&Game.state==='home');
    assert.match(await page.textContent('#best'),/无尽纪录.+最快通关/);await snap('records');
    assert.equal(await page.inputValue('#music'),'37');
    assert.equal(await page.isChecked('#shake'),false);
    await page.click('#book');
    assert.match(await page.textContent('#discovery'),/已吞食 (?:[2-9]|1[0-3]) /);
    await page.keyboard.press('Escape');
    await page.setViewportSize({width:844,height:390});await snap('small');
    await page.setViewportSize({width:390,height:844});await snap('portrait');
    await page.close();
    const mobile=await browser.newPage({hasTouch:true,viewport:{width:852,height:393},offline:true});
    mobile.on('pageerror',e=>errors.push(String(e)));
    await mobile.addInitScript(()=>{Object.defineProperty(window,'localStorage',{get(){throw Error('private mode')}});});
    await mobile.goto(pathToFileURL(html).href);
    await mobile.waitForFunction(()=>typeof Game!=='undefined'&&Game.state==='home');
    assert.ok((await mobile.textContent('#mainHint')).includes('拖动'));
    await mobile.tap('#start');
    await mobile.waitForFunction(()=>Game.state==='play');
    const screen=await mobile.locator('#water').boundingBox();
    await mobile.locator('#water').evaluate(canvas=>{
      const r=canvas.getBoundingClientRect();const ev=(type,x)=>canvas.dispatchEvent(new PointerEvent(type,{pointerId:7,pointerType:'touch',clientX:r.left+x,clientY:r.top+r.height/2,bubbles:true}));
      ev('pointerdown',80);ev('pointermove',170);
    });
    await mobile.waitForFunction(()=>Game.world.g>0,null,{timeout:3500});
    await mobile.screenshot({path:path.join(shotDir,'touch.jpg')});
    assert.equal(await mobile.evaluate(()=>Game.world.p.recharge),0);
    await mobile.tap('#boost');
    assert.ok(await mobile.evaluate(()=>Game.world.p.recharge>0&&Game.world.p.recharge<=1.6));
    assert.ok(screen.width>500);await mobile.close();
    assert.deepEqual(http,[]);assert.deepEqual(errors,[]);
    console.log('Offline, controls, all nine stages, settings, endings, replay and touch passed.');
  }finally{if(errors.length)console.error(errors);await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1});
