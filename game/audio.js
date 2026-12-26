'use strict';
class TideSound{
  constructor(settings){
    this.settings=settings;this.current=-1;this.tracks={};this.buffers=new Map();this.active=new Set();
    this.scores=['sea0','sea1','sea2','sea3','sea4','Storm','Magma','Ice','Aurora'];
    this.session=0;this.errors=[];this.morsels=[];this.water=null;this.lastBite=-2;
  }
  ready(){
    if(this.ctx){if(this.ctx.state==='suspended')this.ctx.resume().catch(()=>{});return;}
    try{
      const a=this.ctx=new (window.AudioContext||window.webkitAudioContext)();
      this.main=a.createGain(); this.main.connect(a.destination);
      for(const key of ['music','fx','amb']){
        this[key]=a.createGain();this[key].connect(this.main);
      }
      this.duck=a.createGain();this.duck.connect(this.music);
      this.apply();a.resume().catch(()=>{});
      for(const key of ['Gulp','Feast','Bite','Rush','Crack','Zap','sea0','sea5'])this.load(key);
    }catch{this.errors.push('无法启动音频');}
  }
  load(key){
    if(!this.ctx)return Promise.resolve(null);
    if(!this.buffers.has(key)){
      const uri=assets[key],bin=atob(uri.slice(uri.indexOf(',')+1));
      const bytes=new Uint8Array(bin.length);
      for(let i=0;i<bytes.length;i++)bytes[i]=bin.charCodeAt(i);
      const pending=this.ctx.decodeAudioData(bytes.buffer).catch(()=>{this.errors.push(key);return null;});
      this.buffers.set(key,pending);
    }
    return this.buffers.get(key);
  }
  apply(){
    if(!this.ctx)return;
    const now=this.ctx.currentTime;
    this.main.gain.setTargetAtTime(this.settings.mute?0:.87,now,.015);
    for(const [key,vol] of [['music',.86],['fx',.88],['amb',.44]]){
      this[key].gain.setTargetAtTime(this.settings[key]*vol/100,now,.025);
    }
  }
  async loop(key,channel,slot,fade){
    const session=this.session;this.tracks[slot]=key;
    const audio=await this.load(key);
    if(!audio||session!==this.session||this.tracks[slot]!==key)return;
    const a=this.ctx,g=a.createGain(),src=a.createBufferSource(),now=a.currentTime;
    src.buffer=audio;src.loop=true;
    const old=this[slot];
    if(old){
      old.g.gain.cancelScheduledValues(now);old.g.gain.setTargetAtTime(0,now,fade/4);
      old.src.stop(now+fade+.15);
    }
    g.gain.value=0;g.gain.setValueAtTime(0,now);g.gain.linearRampToValueAtTime(1,now+fade);
    src.connect(g);g.connect(channel);src.start();this[slot]={src,g};
    this.active.add(src);src.onended=()=>{this.active.delete(src);src.disconnect();g.disconnect();};
  }
  zone(i){
    if(i===this.current||!this.ctx)return;
    this.current=i;this.loop(this.scores[i],this.duck,'score',this.score?2.5:.8);
    this.scores.forEach((key,k)=>{if(k!==i)this.buffers.delete(key);});
  }
  start(area=0){
    this.ready();if(!this.ctx)return;
    this.stop();this.zone(area);this.loop('sea5',this.amb,'water',1.2);this.cue('Gulp',.38,1.13);
  }
  stop(){
    this.session++;this.current=-1;this.tracks={};this.morsels=[];this.score=null;this.water=null;
    for(const src of this.active){try{src.stop();}catch{}}
    this.active.clear();this.lastBite=-2;
    if(this.ctx)this.duck.gain.cancelScheduledValues(this.ctx.currentTime);
    if(this.duck)this.duck.gain.value=1;
  }
  pause(hold){
    if(!this.ctx)return;
    (hold?this.ctx.suspend():this.ctx.resume()).catch(()=>{});
  }
  async cue(key,volume=1,rate=1,delay=0,pan=0,channel=this.fx,group=false){
    if(!this.ctx||!channel)return;
    const session=this.session,buf=await this.load(key);
    if(!buf||session!==this.session)return;
    const a=this.ctx,g=a.createGain(),src=a.createBufferSource();
    src.buffer=buf;src.playbackRate.value=rate;g.gain.value=volume;
    src.connect(g);
    if(pan&&a.createStereoPanner){const stereo=a.createStereoPanner();stereo.pan.value=pan;g.connect(stereo);stereo.connect(channel);}
    else g.connect(channel);
    if(group){
      if(this.morsels.length>=3)this.morsels.shift().stop();
      this.morsels.push(src);
    }
    this.active.add(src);src.start(a.currentTime+delay);
    src.onended=()=>{this.active.delete(src);src.disconnect();g.disconnect();if(group)this.morsels=this.morsels.filter(v=>v!==src);};
  }
  reduce(depth,ms){
    const param=this.duck.gain,t=this.ctx.currentTime;
    param.cancelScheduledValues(t);param.setValueAtTime(depth,t);param.setTargetAtTime(1,t+ms,.087);
  }
  events(list){
    if(!this.ctx||!list.length)return;
    const hit=list.some(e=>e.type==='hit');
    let meal;
    for(const e of list){
      switch(e.type){
        case 'warn':{
          const pan=e.side*.85;
          if(e.kind===9)this.cue('Zap',.52,.64,0,pan);
          else if(e.kind===8)this.cue('Crack',.5,.78,0,pan);
          else if(e.kind===5||e.kind===12)this.cue('Rush',.88,e.kind===12?.53:.67,0,pan);
          else if(e.kind===10)this.cue('Rush',.81,.49/(e.warning||.55),0,pan);
          else if(e.kind===3)this.cue('Rush',.65,2.05,0,pan);
          else this.cue('Bite',.33,e.again?1.22:e.kind===6?.58:.81,0,pan);
          break;
        }
        case 'dash':this.cue('Rush',.43,e.kind===11?.79:1.38,0,e.side*.72);break;
        case 'tailWarn':this.cue('Rush',.84,.73,0,e.side*.8);break;
        case 'sweep':this.cue('Crack',.54,.55);this.cue('Rush',.77,1.27);break;
        case 'surge':this.cue('Rush',.66,1.81,0,e.side*.8);break;
        case 'boost':this.cue('Rush',.83,1.58);break;
        case 'pulse':this.cue('Zap',.97,1.15);break;
        case 'break':this.cue('Crack',1.18,.8);this.cue('Gulp',.35,1.79,.08);break;
        case 'deflect':this.cue(e.kind===9?'Zap':'Crack',.39,1.54);break;
        case 'solve':case 'streak':this.cue('Gulp',.54,1.47,.12);this.cue('Gulp',.38,1.82,.23);break;
        case 'hit':
          this.reduce(.5,.22);this.cue('Bite',.99,1);
          if(e.hp===20)for(const delay of [.59,1.06])this.cue('Bite',.42,.55,delay);
          break;
        case 'eat':if(!meal||e.points>=meal.points)meal=e;break;
        case 'grow':
          this.zone(e.stage);
          for(let j=0;j<3;j++)this.cue('Gulp',.38,1.16+j*.24,.17+j*.104);
          break;
        case 'reverse':this.cue('Feast',.45,1.53,.13);break;
        case 'safe':this.cue('Gulp',.28,1.65);break;
        case 'won':case 'lost':
          // Retire the loops once the ending cue has taken over. Pending
          // decode jobs also see the empty slots and cannot restart a loop.
          this.tracks={};
          for(const layer of [this.score,this.water])if(layer){
            const now=this.ctx.currentTime,volume=layer.g.gain;
            volume.cancelScheduledValues(now);
            volume.setTargetAtTime(0,now,layer===this.score?.24:.74);
            layer.src.stop(now+4);
          }
          if(e.type==='won')this.cue('ending',.92,1,.34,0,this.music);
          else this.cue('Feast',.41,.52,.5);
          break;
      }
    }
    if(!hit&&meal){
      const big=meal.points>=14;
      if(meal.t-this.lastBite<.08){
        if(big&&!this.lastHeavy){this.cue('Feast',.32,.88);this.lastHeavy=true;}
        return;
      }
      this.lastBite=meal.t;this.lastHeavy=big;
      if(big)this.reduce(.71,.14);
      const rise=[.94,1,1.055,1.13,1.22][Math.min(4,meal.combo-1)];
      this.cue(big?'Feast':'Gulp',big?.88:.78,rise+Math.random()*.033,0,0,this.fx,true);
      if(meal.combo===5)this.cue('Gulp',.32,1.35,.12);
    }
  }
}
