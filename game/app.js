'use strict';
const Game=(()=>{
  const $=id=>document.getElementById(id);
  const {Sea,W,H,DT,zones,species,format,clamp}=Tide;
  const modes=['home','play','pause','resume','ending','won','lost','loading'];
  const defaults={music:57,amb:35,fx:85,flash:!matchMedia('(prefers-reduced-motion:reduce)').matches,shake:!matchMedia('(prefers-reduced-motion:reduce)').matches,float:true,aid:true,mute:false};
  const records={best:0,bestTime:0,discovered:0,clears:0};
  const keys=new Set(), directions=['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'];
  let touch=null,run=null,mode='loading',panel=null,backTo='',leftover=0,clock=0,endAge=0,lastFrame=0,wait=0;
  let draw,atlasIndex=7,popup=0;
  const prefs={...defaults};
  function read(){
    try{
      const data=localStorage.getItem('tide:2');
      const o=JSON.parse(data||localStorage.getItem('tide:1')||'{}');
      if(!data){o.bestTime=0;o.clears=0;}
      for(const [k,v] of Object.entries(defaults))if(typeof o[k]===typeof v){
        prefs[k]=typeof v==='number'?clamp(o[k],0,100):o[k];
      }
      for(const k of Object.keys(records))if(Number.isFinite(o[k])&&o[k]>=0)records[k]=o[k];
    }catch{}
  }
  function save(){try{localStorage.setItem('tide:2',JSON.stringify({...prefs,...records}));}catch{}}
  read();
  const sound=new TideSound(prefs);
  const images={};
  const defaultTouch=navigator.maxTouchPoints>0&&matchMedia('(pointer:coarse)').matches;
  const board=$('board'),canvas=$('water');
  if(defaultTouch)$('mainHint').textContent='按住拖动，控制方向';
  function loadPicture(key){
    return new Promise((ok,no)=>{
      const im=images[key]=new Image();
      im.onload=ok;im.onerror=()=>no(Error(key));im.src=assets[key];
    });
  }
  function resize(){
    const ratio=Math.min(1.6,window.devicePixelRatio||1);
    const width=clamp(Math.round(board.clientWidth*ratio),960,2320);
    if(canvas.width!==width){canvas.width=width;canvas.height=Math.round(width*H/W);}
  }
  function setSoundIcon(){
    $('sound').querySelector('use').setAttribute('href',prefs.mute?'#ico-quiet':'#ico-sound');
    const label=prefs.mute?'开启声音':'静音';
    $('sound').setAttribute('aria-label',label);$('sound').title=label+' (M)';
  }
  const show=(id,value)=>{$(id).hidden=!value;};
  function refresh(){
    const landing=mode==='home',playing=mode==='play';
    show('loading',mode==='loading');show('home',landing&&!panel);
    show('tools',(landing||playing)&&!panel);
    show('boost',playing&&!panel);show('settings',landing);show('fullscreen',landing&&!!document.fullscreenEnabled);show('pause',playing);
    show('overlay',!!panel||mode==='resume');show('count',mode==='resume');
    $('overlay').dataset.end=mode;
    show('card',!!panel);show('close',panel!=='result'&&panel!=='paused');
    $('card').classList.toggle('wide',['instructions','atlas'].includes(panel));
    for(const n of document.querySelectorAll('.pane'))n.hidden=n.id!==panel;
    show('best',true);
    $('best').textContent=records.best>200000?'无尽纪录  '+format(records.best)+
      (records.bestTime?'　·　最快通关  '+clockLabel(records.bestTime):''):
      records.bestTime?'最快通关  '+clockLabel(records.bestTime):
      records.best>0?'最大体长  '+format(records.best):'九片海域   ·   长到 200 米';
    if(mode==='pause')$('pauseStat').textContent=zones[run.area]+'    ·    '+format(run.p.mm)+'    ·    '+clockLabel(run.time);
    if(panel==='atlas')selectFish(atlasIndex);
    setSoundIcon();
  }
  function go(state,pane=null){
    if(!modes.includes(state))throw Error('Unknown game state');
    if(document.activeElement instanceof HTMLElement)document.activeElement.blur();
    mode=state;panel=pane;refresh();
  }
  function clearInput(){keys.clear();touch=null;show('stick',false);}
  function launch(){
    clearInput();draw.reset(run);leftover=0;endAge=0;wait=0;lastFrame=performance.now();
    sound.start(run.area);go('play');showCharge();
  }
  function start(){
    if(mode==='loading')return;
    run=new Sea();launch();
  }
  function retry(){
    if(mode!=='lost'||!run.stage)return;
    run=new Sea(Math.random,{stage:run.stage,endless:run.endless,lap:run.lap});launch();
  }
  function dive(){
    if(mode==='won'&&run.dive())launch();
  }
  function pause(){
    if(!['play','resume'].includes(mode))return;
    clearInput();sound.pause(true);go('pause','paused');
  }
  function resume(){
    if(mode!=='pause')return;
    clearInput();wait=1;lastFrame=performance.now();go('resume');$('count').textContent='准备';
    sound.pause(false);
  }
  function home(){
    sound.stop();sound.pause(false);clearInput();run=null;leftover=0;go('home');
  }
  function configure(){
    $('boostCooldown').textContent=Tide.BOOST_CD.toFixed(1);
    const controls=[['music','背景音乐'],['amb','海洋环境'],['fx','动作音效'],['aid','猎物与体长提示'],['float','成长数字'],['flash','受伤闪光'],['shake','镜头震动']];
    for(const [k,label] of controls){
      const outer=document.createElement('label'),name=document.createElement('span'),input=document.createElement('input');
      name.textContent=label;input.id=k;input.setAttribute('aria-label',label);
      outer.append(name,input);
      if(typeof prefs[k]==='number'){
        input.type='range';input.min='0';input.max='100';input.value=prefs[k];
        const value=document.createElement('output');value.textContent=prefs[k];outer.append(value);
        input.oninput=()=>{prefs[k]=input.valueAsNumber;value.textContent=prefs[k];if(prefs[k])prefs.mute=false;setSoundIcon();sound.apply();save();};
        input.onchange=()=>{if(mode==='home'&&k==='fx'){sound.ready();sound.cue('Gulp',.72);}};
      }else{
        input.type='checkbox';input.checked=prefs[k];
        input.onchange=()=>{prefs[k]=input.checked;save();};
      }
      $('controls').append(outer);
    }
  }
  function openPanel(id){
    backTo=mode==='pause'?'paused':'';
    go(mode,id);
  }
  function closePanel(){if(panel==='paused')resume();else if(panel==='result')home();else go(mode,backTo||null);}
  const atlas=[7,0,1,2,3,4,6,5,8,9,10,11,12,13],portraitPaint=fishPainter($('portrait').getContext('2d'));
  function selectFish(k){
    atlasIndex=k;
    const q=species[k];$('fishName').textContent=q.name+'   ·   '+q.trait;
    $('measure').textContent=(q.min===q.max?'固定体长  '+format(q.min):format(q.min)+'  —  '+format(q.max))+
      (k===7?'  ·  通关后可继续成长':records.discovered&(1<<k)?'  ·  已吞食':'');
    $('fishTip').textContent=q.hint;
    $('discovery').textContent='已吞食 '+atlas.slice(1).filter(j=>records.discovered&(1<<j)).length+' / '+(atlas.length-1)+' 种野生鱼';
    [...$('species').children].forEach((b,i)=>{b.classList.toggle('chosen',atlas[i]===k);b.setAttribute('aria-pressed',String(atlas[i]===k));});
  }
  function makeAtlas(){
    for(const k of atlas){
      const b=document.createElement('button'),pic=document.createElement('canvas');
      b.setAttribute('aria-label',species[k].name);b.title=species[k].name;
      pic.width=160;pic.height=124;b.append(pic);$('species').append(b);
      const painter=fishPainter(pic.getContext('2d'));
      painter({kind:k,a:0,tail:3,effort:1},90,63,k===2||k===9?93:115,0,0,{});
      b.onclick=()=>selectFish(k);
    }
  }
  function drawAtlas(){
    const pic=$('portrait'),f={kind:atlasIndex,tail:clock*9,a:Math.sin(clock)*.035,effort:.7};
    pic.getContext('2d').clearRect(0,0,pic.width,pic.height);
    portraitPaint(f,383,161+6*Math.sin(clock*2),[378,366,267,434,369,358,399,342,326,254,398,382,352,397][atlasIndex],clock,atlasIndex===7?2:0);
  }
  function finish(){
    const won=run.result==='won',time=run.time;
    const pb=won&&!run.retry&&(!records.bestTime||time<records.bestTime);
    if(won){records.clears++;if(pb)records.bestTime=time;}
    records.best=Math.max(run.p.mm,records.best);save();
    $('verdict').textContent=won?'极 光 之 海   /   通 关':run.endless?'无 尽 航 程   /   结 束':'本 次 航 程   /   结 束';
    $('endTitle').textContent=won?'这片海，游得下你了。':'再游远一点';
    $('outcome').textContent=won?'200 米    ·    '+(pb?'最快纪录':run.retry?'接力通关':'第 '+records.clears+' 次通关'):zones[run.area]+'   ·   '+format(run.p.mm);
    const canRetry=!won&&run.stage>0;
    show('further',won);show('retry',canRetry);
    $('again').className=(won||canRetry)?'textButton':'gold';
    $('again').textContent=(won||canRetry)?'从头开始':'再来一局';
    $('retry').textContent=run.endless?'从本轮重试':'从本海域重试';
    $('records').replaceChildren();
    const elapsed=run.retry?'本次重试':'本局用时';
    for(const [key,val] of [[elapsed,clockLabel(time)],['吞食数量',run.total+' 条'],['最长连吃',run.longest+' 连'],['最大猎物',run.largest?format(run.largest):'—']]){
      const blk=document.createElement('div'),strong=document.createElement('b');strong.textContent=val;
      blk.append(key,strong);$('records').append(blk);
    }
    $('advice').textContent=won?('攻克了 '+run.broken+' 条特殊鱼。'+(run.sharkEaten?'还吞下了那条追过你的红鳍鲨。':'继续游，看看你能长到多少米。')):
      species[run.killer].name+' · '+species[run.killer].hint;
    go(run.result,'result');
  }
  function silence(){
    prefs.mute=!prefs.mute;setSoundIcon();sound.apply();save();
    if(!prefs.mute&&mode==='home'){sound.ready();sound.cue('Gulp',.56);}
  }
  async function fullscreen(){
    try{
      if(document.fullscreenElement)await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    }catch{show('notice',true);$('notice').textContent='此窗口不支持全屏';popup=clock+1.8;}
  }
  document.addEventListener('fullscreenchange',()=>{
    const full=!!document.fullscreenElement;$('fullscreen').querySelector('use').setAttribute('href',full?'#ico-exit':'#ico-full');
    $('fullscreen').title=full?'退出全屏 (F)':'全屏 (F)';
    $('fullscreen').setAttribute('aria-label',full?'退出全屏':'全屏');resize();
  });
  $('start').onclick=$('again').onclick=start;
  $('further').onclick=dive;$('retry').onclick=retry;
  $('boost').addEventListener('pointerdown',e=>{e.preventDefault();if(mode==='play'&&e.button===0)boost();});
  $('boost').addEventListener('click',e=>{if(mode==='play'&&e.detail===0)boost();});
  $('pause').onclick=pause;$('resume').onclick=resume;
  $('return').onclick=$('leave').onclick=home;
  $('guide').onclick=$('paHelp').onclick=()=>openPanel('instructions');
  $('book').onclick=$('paBook').onclick=()=>openPanel('atlas');
  $('settings').onclick=$('paPrefs').onclick=()=>openPanel('prefs');
  // Pointer clicks return control to the game. Keyboard activation retains focus.
  for(const [id,action] of [['sound',silence],['fullscreen',fullscreen]]){
    $(id).onclick=e=>{if(e.detail>0)e.currentTarget.blur();action();};
  }
  $('close').onclick=$('got').onclick=closePanel;
  $('overlay').addEventListener('click',e=>{if(e.target===$('overlay')&&panel&&panel!=='result')closePanel();});

  window.addEventListener('keydown',e=>{
    if(e.altKey||e.metaKey||e.ctrlKey||mode==='loading'||e.isComposing)return;
    const code=e.code;
    if(code==='Escape'){
      e.preventDefault();
      if(e.repeat)return;
      if(panel)closePanel();else pause();
      return;
    }
    if(code==='KeyM'&&!e.repeat){silence();return;}
    if(code==='KeyF'&&!e.repeat){fullscreen();return;}
    if(mode==='won'&&code==='KeyC'){dive();return;}
    if(mode==='lost'&&code==='KeyR'){retry();return;}
    if(code==='Enter'||code==='Space'){
      if(document.activeElement instanceof HTMLButtonElement||document.activeElement instanceof HTMLInputElement)return;
      e.preventDefault();
      if(e.repeat)return;
      if(mode==='lost'||mode==='won'||mode==='home'&&!panel)start();
      else if(panel==='paused')resume();else if(mode==='play')pause();
      return;
    }
    if(panel||!directions.includes(code))return;
    if(mode==='home'&&!e.repeat)start();
    if(mode==='play'||mode==='resume'){e.preventDefault();keys.add(code);}
  });
  window.addEventListener('keyup',e=>keys.delete(e.code));
  window.addEventListener('blur',()=>{clearInput();pause();});
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){clearInput();pause();sound.pause(true);}
    else if(mode!=='pause')sound.pause(false);
  });
  function pointer(e){
    if(!touch||touch.id!==e.pointerId)return;
    const r=board.clientWidth*.049;
    let dx=e.clientX-touch.x,dy=e.clientY-touch.y;
    const d=Math.max(1,Math.hypot(dx,dy)/r);dx/=d;dy/=d;
    touch.dx=dx/r;touch.dy=dy/r;
    $('stick').firstElementChild.style.transform='translate('+dx+'px,'+dy+'px)';
  }
  function pressWater(e){
    if(mode!=='play')return;
    const mouse=e.pointerType==='mouse';
    if(mouse&&e.button===0){e.preventDefault();boost();return;}
    if(touch||e.button!==(mouse?2:0))return;
    const r=board.getBoundingClientRect();
    touch={id:e.pointerId,x:e.clientX,y:e.clientY,dx:0,dy:0};
    if(canvas.hasPointerCapture(e.pointerId)||e.isTrusted)canvas.setPointerCapture(e.pointerId);
    $('stick').style.left=(e.clientX-r.left)+'px';$('stick').style.top=(e.clientY-r.top)+'px';show('stick',true);pointer(e);
  }
  function releaseWater(e){
    if(e.pointerId===touch?.id){touch=null;show('stick',false);}
  }
  canvas.addEventListener('contextmenu',e=>{if(mode==='play')e.preventDefault();});
  canvas.addEventListener('pointerdown',pressWater);
  canvas.addEventListener('pointermove',e=>{
    // With one mouse button held, a second press/release is a pointermove.
    if(e.pointerType==='mouse'){
      if(e.button===2&&!(e.buttons&2))releaseWater(e);
      if((e.button===0&&(e.buttons&1))||(e.button===2&&(e.buttons&2)))pressWater(e);
    }
    pointer(e);
  });
  for(const ev of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(ev,releaseWater);
  function axes(){
    const down=(a,b)=>keys.has(a)||keys.has(b);
    const x=+down('KeyD','ArrowRight')-down('KeyA','ArrowLeft')+(touch?.dx||0);
    const y=+down('KeyS','ArrowDown')-down('KeyW','ArrowUp')+(touch?.dy||0);
    return {x,y};
  }
  function boost(){
    const {x,y}=axes();if(run.boost(x,y))showCharge();
  }
  let lastCharge=null;
  function showCharge(){
    const charge=Math.max(0,Math.ceil(run.p.recharge*10-1e-8));
    if(lastCharge===charge)return;
    lastCharge=charge;
    $('boost').classList.toggle('cooling',charge>0);
    $('boost').style.setProperty('--cooldown',String(1-charge/(10*Tide.BOOST_CD)));
    $('power').textContent=charge?(charge/10).toFixed(1)+' 秒':'冲刺';
  }
  function play(dt){
    const {x,y}=axes();
    leftover+=dt;
    while(leftover>=DT&&!run.result){
      const shield=run.p.shield;
      run.step(DT,x,y);
      if(shield>0&&run.p.shield===0)run.emit('safe');
      leftover-=DT;
    }
    showCharge();
    if(run.events.length){
      const events=run.events.splice(0);
      let changed=false;
      for(const e of events)if(e.type==='eat'){
        const id=1<<e.fish.kind;
        if(!(records.discovered&id)){records.discovered|=id;changed=true;}
        if(run.p.mm>records.best){records.best=run.p.mm;changed=true;}
      }
      if(changed)save();
      sound.events(events);draw.events(run,events);
    }
    if(run.result){clearInput();go('ending');}
  }
  function loop(ms){
    const dt=clamp((ms-lastFrame)/1000,0,.084);lastFrame=ms;clock+=dt;
    if(popup&&clock>popup){popup=0;show('notice',false);}
    if(mode==='resume'){
      wait-=dt;$('count').textContent=wait>.43?'准备':'出发！';
      if(wait<=0)go('play');
    }else if(mode==='play')play(dt);
    else if(mode==='ending'){
      endAge+=dt;
      if(endAge>=(run.result==='won'?2.33:1.04))finish();
    }
    if(mode==='home')draw.home(clock);
    else if(run&&(mode==='play'||mode==='ending'||canvas.dataset.redraw)){
      draw.game(run,endAge);delete canvas.dataset.redraw;
    }
    if(panel==='atlas')drawAtlas();
    requestAnimationFrame(loop);
  }
  window.addEventListener('resize',()=>{resize();canvas.dataset.redraw='1';});
  Promise.all(['title','logo','victory','shallow','deep','sun','trench','polar'].map(loadPicture)).then(()=>{
    resize();configure();makeAtlas();draw=renderer(canvas,images,prefs,defaultTouch);
    draw.home(0);$('logo').src=assets.logo;
    document.body.style.setProperty('--back','url("'+assets.title+'")');
    go('home');lastFrame=performance.now();requestAnimationFrame(loop);
  }).catch(err=>{$('loading').textContent='加载失败，请重新打开游戏';console.error(err);});
  return {get state(){return mode;},get world(){return run;},get audioStatus(){
    return {state:sound.ctx?.state,tracks:sound.tracks,errors:[...sound.errors]};}};
})();
