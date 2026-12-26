'use strict';
const Tide = (() => {
const W=1600,H=900,DT=1/120, PI=Math.PI, TAU=2*PI;
const gates=[0,200,400,600,800,1000,1350,1750,2200,2700];
const limits=[200,500,1250,3200,8000,20000,40000,70000,120000,200000];
const zoom=[.042,.053,.065,.082,.101,.12,.136,.151,.166,.18];
const GOAL=gates.at(-1),LAP=500,BOOST_CD=1.6;
const zones=['珊瑚浅湾','海草长廊','沉船峡谷','荧光断崖','日出外海','风暴海脊','熔岩裂谷','冰穹深海','极光之海'];
const species=[
  ['银梭鱼',60,180,.118,'结群','顺着游动方向追鱼群，受惊时它们会分批散开。'],
  ['薄荷蝶鱼',140,580,.305,'试咬','尾巴一收就会短扑，向侧面游开。'],
  ['紫帆鱼',380,1400,.235,'折返','第一次斜扑后会转头补咬，躲开后继续变向。'],
  ['梭牙鱼',900,2800,.125,'闪袭','红鳍一亮就急加速，贴近前先切出它的朝向。'],
  ['岩斑鱼',1800,6800,.219,'伏击','埋伏时身体隐去，留心那双眼睛，绕到它身后。'],
  ['灯须巨颚鱼',5400,18000,.224,'吸流','灯须张开会吸住前方的鱼，横穿水流逃开。'],
  ['红鳍鲨',4000,4000,.161,'追咬','它能转弯追你。贴近时突然回切，长过 4 米就能反吃。'],
  ['三点',200,200000,.211,'你的鱼','从 20 厘米游到 200 米，再挑战无尽海域。'],
  ['铁甲鲀',550,170000,.287,'铁甲','引它斜冲向水面或海底，闪开让它撞碎甲壳，再回头吃。'],
  ['雷纹鳐',2000,170000,.19,'放电','游出紫色电圈，等它放完电变虚弱，再折返吞食。'],
  ['破浪旗鱼',10500,58000,.13,'截击','金色背鳍亮起后方向锁定。横移躲开，尖嘴的金环满时它会突刺。'],
  ['幽影海鳗',25000,275000,.112,'缠追','它能拐弯短追，深海还会再加速。朝远离它的方向冲刺，拉开距离。'],
  ['裂潮鲸',52000,320000,.227,'鲸吞','横穿吸流躲扑咬。到了极光之海，还要闪开尾后的橙色扇区。'],
  ['星砂鱼',1250,105000,.157,'游群','它们成群穿过深海，有的敏捷，有的总慢半拍。']
].map(([name,min,max,height,trait,hint])=>({name,min,max,height,trait,hint}));
const special=k=>k===8||k===9;
const edible=(f,mm)=>!f.gone&&!f.pulse&&f.mm<mm&&(!special(f.kind)||f.state==='open');
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const lerp=(a,b,f)=>a+(b-a)*f;
const wrap=a=>a-Math.floor((a+PI)/TAU)*TAU;
const near=(a,b,d)=>a+clamp(wrap(b-a),-d,d);
function phase(g){
  for(let i=1;i<zones.length;i++)if(g<gates[i])return i-1;
  return zones.length-1;
}
const segment=(g,i)=>clamp((g-gates[i])/(gates[i+1]-gates[i]),0,1);
function lengthAt(g){
  if(g>=GOAL)return Math.floor(limits.at(-1)*(1+(g-GOAL)/LAP)+1e-7);
  const i=phase(g);
  return Math.floor(limits[i]*(limits[i+1]/limits[i])**segment(g,i)+1e-7);
}
function projected(g){
  const i=phase(g);return W*lerp(zoom[i],zoom[i+1],segment(g,i));
}
function reward(r){return r>=1?0:r>=.75?14:r>=.4?8:4;}
function format(mm,exact=false){
  if(mm>=1000000)return (mm/1000000).toFixed(exact?4:2)+' 千米';
  return mm<1000?+(mm/10).toFixed(1)+' 厘米':(mm/1000).toFixed(exact?3:2)+' 米';
}
const mouth=(f,L)=>({x:f.x+Math.cos(f.a)*L*.415,y:f.y+Math.sin(f.a)*L*.415});
const pose=f=>({x:f.x,y:f.y,a:f.a});
const gap=(f,b)=>Math.hypot(f.x-b.x,f.y-b.y);
// UI occupies y=27..93 at the top and y=809..875 at the bottom.
const playerTop=L=>100+L*.42,playerBottom=L=>H-106-L*.42;
const wildMargin=L=>77+L*.28;
const chainAlive=(now,last)=>now-last<=1.8+1e-7;
function strikeLimit(f,L){
  const uy=Math.sin(f.a),m=wildMargin(L);
  if(Math.abs(uy)<1e-8)return Infinity;
  const wall=uy<0?m:H-m-5;
  return Math.max(0,(wall-f.y)/uy);
}
function point(m,a,L,b,B,radius,front){
  const dx=m.x-b.x,dy=m.y-b.y;
  if(front && dx*Math.cos(a)+dy*Math.sin(a)>B*.35+radius*.32)return false;
  const cs=Math.cos(b.a),sn=Math.sin(b.a);
  const rx=B*.38+radius,ry=B*(species[b.kind]?.height||.2)+radius;
  return ((dx*cs+dy*sn)/rx)**2+((dy*cs-dx*sn)/ry)**2<=1;
}
// Sample relative motion at distances below the minimum useful mouth diameter.
function canReach(f,L,b,B,front=true){
  const old=f.prev||f,other=b.prev||b,m=mouth(f,L),n=mouth(old,L),r=L*(f.kind===7?.106:.09);
  if(point(m,f.a,L,b,B,r,front))return true;
  const k=Math.ceil(Math.hypot(m.x-n.x-b.x+other.x,m.y-n.y-b.y+other.y)/Math.max(r,2));
  for(let i=0;i<k;i++){
    const t=i/k;
    if(point({x:lerp(n.x,m.x,t),y:lerp(n.y,m.y,t)},old.a+wrap(f.a-old.a)*t,L,
      {x:lerp(other.x,b.x,t),y:lerp(other.y,b.y,t),a:other.a+wrap(b.a-other.a)*t,kind:b.kind},B,r,front))return true;
  }
  return false;
}

// Cruise fraction, typical reaction delay, sprint fraction, turning speed,
// swimming cadence, vertical range and sight. Each individual varies further.
const temperaments=[
 [.37,.17,.69,9.6,3.1,23,108], [.22,.34,.58,6,1.9,54,100],
 [.29,.24,.72,7.8,2.1,77,123], [.47,.11,.88,7.1,2.85,26,144],
 [.18,.40,.54,4.5,1.4,31,94], [.20,.31,.55,4.4,1.26,43,110],
 [.42,.18,.74,6.1,2.4,42,145], [0,0,0,0,0,0,0],
 [.25,.29,.54,5.2,2.5,40,154], [.33,.21,.56,5.4,1.7,65,170],
 [.53,.12,.86,6.8,3.6,38,165], [.35,.15,.81,7.6,2.8,68,151],
 [.22,.26,.61,4.1,1.55,42,150], [.34,.23,.7,9,2.9,37,128]
];
function individual(fish,sea){
  const [cruise,delay,sprint,turn,cycle,swing,sight]=temperaments[fish.kind];
  const vary=(a,b)=>sea.range(a,b),alertness=vary(.66,1.35);
  Object.assign(fish,{
    pace:cruise*vary(.74,1.27),reaction:delay*vary(.58,1.63)/alertness,
    sprint:sprint*vary(.84,1.17),turn:turn*vary(.82,1.16),cadence:cycle*vary(.76,1.26),
    swing:swing*vary(.55,1.33),sight:sight*alertness,style:vary(-1,1),
    stride:vary(0,TAU),nextBeat:vary(.25,1.7),drive:vary(.8,1.16),beat:1,
    flight:0,notice:-1,rest:0,alarm:0,cruiseV:0,swerve:0,readyAt:vary(.26,.81),
    moves:vary(.86,1.15),nerve:vary(.86,1.16),hits:0
  });
}

const combat=(typeof makeHunts==='function'?makeHunts:require('./hunts.js'))(
  {W,H,clamp,near,wrap,lerp,mouth,wildMargin,playerTop,playerBottom,TAU,special});
class Sea{
  constructor(random=Math.random,checkpoint=null){
    this.random=random;this.ticks=0;this.time=0;this.result=null;this.hp=100;this.g=0;this.view=0;
    this.combo=0;this.longest=0;this.lastEat=-10;this.total=0;this.largest=0;this.biggest=0;this.killer=null;
    this.camera=0;this.fish=[];this.events=[];this.nextId=1;this.nextHunt=9;this.lastDash=-9;
    this.nextSpawn=.2;this.hungry=0;this.sharkEaten=false;this.chaseAt=0;this.seenShark=false;this.lastBoss=-10;
    this.endless=false;this.retry=false;this.broken=0;this.nextSpecial=0;this.lastSpecial=9;
    this.p={x:W*.42,y:460,a:0,vx:0,vy:0,kx:0,ky:0,kind:7,mm:200,shield:0,tail:0,effort:0,bend:0,push:0,brake:0,boost:0,recharge:0,slip:0};
    if(checkpoint&&checkpoint.stage>0){
      this.retry=true;this.endless=!!checkpoint.endless;
      this.g=this.view=this.endless?GOAL+Math.max(0,checkpoint.lap||0)*LAP:gates[clamp(checkpoint.stage,0,8)];
      this.p.mm=lengthAt(this.g);this.nextHunt=4.3;this.chaseAt=this.p.mm>4000?-10:0;
      for(const [x,y,ratio] of [[228,190,.39],[309,227,.42],[380,213,.34],[262,644,.56],[472,580,.3],
        [1012,423,.38],[1142,462,.45],[1350,600,.65],[1290,180,1.19],[1450,323,.36]]){
        const mm=Math.round(this.p.mm*ratio);
        this.spawn(this.choose(mm),mm,x,y,x<this.p.x?0:PI);
      }
      return;
    }
    this.spawn(0,88,this.p.x+69,460,0);
    this.spawn(0,103,this.p.x+178,455,0);
    this.spawn(0,118,this.p.x+297,459,0);
    for(const [kind,mm,x,y,dir] of [[1,300,1350,235,-1],[0,92,1215,620,-1],[0,112,1272,650,-1],
       [0,120,1165,650,-1],[1,172,440,260,1],[1,156,512,221,1],[2,405,184,640,1],[0,86,924,175,1],
       [0,106,985,156,1],[1,220,1500,507,-1]])this.spawn(kind,mm,x,y,dir<0?PI:0);
  }
  get stage(){return phase(this.g);}
  get span(){return projected(this.view);}
  get scale(){return this.span/lengthAt(this.view);}
  get speed(){return W*(.32-.054*Math.min(1,this.g/GOAL));}
  get lap(){return this.endless?Math.floor((this.g-GOAL)/LAP):0;}
  get area(){return this.endless?5+(this.lap+3)%4:this.stage;}
  dive(){
    if(this.result!=='won')return false;
    this.endless=true;this.result=null;this.hp=100;this.p.shield=2.2;this.p.vx=this.p.vy=0;
    this.p.kx=this.p.ky=this.p.boost=this.p.slip=this.p.recharge=0;
    this.p.push=this.p.brake=this.p.drawn=0;this.p.thrust=false;
    this.combo=0;this.lastEat=-10;this.nextHunt=this.time+2.8;
    this.events.length=0;
    for(const f of this.fish)if(f.state!=='open')f.state='swim';
    return true;
  }
  emit(type,payload={}){this.events.push({type,t:this.time,...payload});}
  range(lo,hi){return lerp(lo,hi,this.random());}
  spawn(kind,mm,x,y,a){
    const f={id:this.nextId++,kind,mm,x,y,a,baseY:y,dir:Math.cos(a)<0?-1:1,age:0,tail:this.range(0,TAU),wave:this.range(0,TAU),
      pace:this.range(.25,.4),state:'swim',timer:0,cool:0,blocked:false,fled:false,until:0};
    individual(f,this);this.fish.push(f);return f;
  }
  boost(x=0,y=0){
    const p=this.p;
    if(this.result||p.recharge>0)return false;
    const a=Math.hypot(x,y)>.1?Math.atan2(y,x):p.a;
    p.boostX=Math.cos(a);p.boostY=Math.sin(a);
    p.boost=.225;p.slip=.167;p.recharge=BOOST_CD;
    this.emit('boost',{x:p.x,y:p.y,angle:a});return true;
  }
  movePlayer(dt,x,y){
    const p=this.p,L=this.span;p.prev=pose(p);
    p.shield=Math.max(0,p.shield-dt);
    if(p.shield<1e-8)p.shield=0;
    p.recharge=p.recharge>dt+1e-8?p.recharge-dt:0;
    p.slip=Math.max(0,p.slip-dt);
    p.boost=Math.max(0,p.boost-dt);
    if(p.boost){x=p.boostX;y=p.boostY;}
    const input=Math.hypot(x,y);
    if(input>1){x/=input;y/=input;}
    const power=input>0;
    if(power) p.a=wrap(near(p.a,Math.atan2(y,x),dt*19.64));
    // Tail and breast fins lag the head. These poses never move the mouth sensor.
    const turn=wrap(p.a-p.prev.a)/(dt*19.64);
    p.bend=lerp(p.bend,turn,1-Math.exp(-dt*19));
    if(power&&!p.thrust)p.push=.29;
    p.thrust=power;p.push=Math.max(0,p.push-dt);
    p.brake=lerp(p.brake,!power||x*p.vx+y*p.vy<0?p.effort:0,1-Math.exp(-dt*23));
    const speed=this.speed*(p.boost?2.31:1),alpha=1-Math.exp(-dt*(p.boost?49:power?16.48:12.82));
    p.vx=lerp(p.vx,x*speed,alpha);p.vy=lerp(p.vy,y*speed,alpha);
    const lock=p.shield>2.12?.12:1;
    p.x+=(p.vx*lock+p.kx)*dt;p.y+=(p.vy*lock+p.ky)*dt;
    p.kx*=Math.exp(-dt*16);p.ky*=Math.exp(-dt*16);
    combat.current.call(this,dt);
    const top=playerTop(L),bottom=playerBottom(L);
    p.y=clamp(p.y,top,bottom);
    if(p.y===top&&p.vy<0||p.y===bottom&&p.vy>0)p.vy=0;
    p.effort=Math.min(1,Math.hypot(p.vx,p.vy)/speed);
    p.tail+=dt*TAU*(lerp(.72,3-1.48*Math.min(1,this.g/GOAL)+(p.boost?1.65:0),p.effort)+p.push*8.5);
    const look=clamp(p.vx/this.speed,-1,1);
    this.camera=lerp(this.camera,p.x-W*.5+look*W*.08,1-Math.exp(-dt*11));
  }
  isVisible(f,extra=0){
    const x=f.x-this.camera;
    return x>=-extra && x<=W+extra;
  }
  ready(f){
    return (f.mm>this.p.mm||special(f.kind))&&f.state==='swim'&&f.cool<=0&&!f.blocked&&f.age>f.readyAt;
  }
  flee(f,time){
    const p=this.p;
    f.state='retreat'; f.timer=time; f.cool=time;f.second=false;f.still=undefined;
    f.bearing=Math.atan2(f.y-p.y,f.x-p.x);
    if(Math.abs(Math.sin(f.bearing))>.8) f.bearing=f.x<p.x?PI-.44:.44;
  }

  // Nudge cruising fish into open water. The player and an announced
  // attack are never pushed, and small fish have room to stay in formation.
  separate(dt){
    const all=this.fish,sc=this.scale;
    for(const f of all)f.drift=0;
    for(let i=0;i<all.length;i++){
      const f=all[i],a=f.mm*sc;
      for(let j=i+1;j<all.length;j++){
        const b=all[j],size=b.mm*sc,wide=(a+size)*.53;
        if(wide<43||Math.abs(f.x-b.x)>wide)continue;
        const high=(a*species[f.kind].height+size*species[b.kind].height)*1.32+7;
        const dy=f.y-b.y;
        if(Math.abs(dy)>high)continue;
        const pressure=1-((f.x-b.x)/wide)**2-(dy/high)**2;
        if(pressure<=0)continue;
        const n=(dy>=0?1:-1)*pressure*Math.min(126,high*.92);
        f.drift+=n;b.drift-=n;
      }
    }
    for(const f of all)if(f.drift&&f.state==='swim'){
      const d=clamp(f.drift,-135,135);
      const m=wildMargin(f.mm*sc);
      f.baseY=clamp(f.baseY+d*dt,m,H-5-m);
      f.drift=d;
    }
  }

  // A wary fish sees farther ahead; a pursuer behind it takes longer to notice.
  // Perception, the decision to flee, and the actual turn have different clocks.
  schoolMove(f,dt,dx,dy,d,size,L){
    const t=f.age,phase=f.wave+t*f.cadence;
    const sight=L*.71+size*.41+f.sight;
    const facing=(Math.cos(f.a)*dx+Math.sin(f.a)*dy)/Math.max(1,d);
    const rush=f.kind===6&&this.chaseAt>0&&this.time-this.chaseAt<4;
    const scripted=f.id<=3&&this.time<1.3&&!this.retry;
    const danger=!scripted&&!f.arriving&&edible(f,this.p.mm)&&(rush||d<sight*(1+.16*facing));
    if(t>f.nextBeat){
      f.drive=this.range(.62,1.4);f.nextBeat=t+this.range(.38,1.65);
    }
    f.beat=lerp(f.beat,f.drive,1-Math.exp(-dt*4.6));
    if(f.flight>0){
      f.flight=Math.max(0,f.flight-dt);
      if(!f.flight){f.rest=t+this.range(.24,.8);f.baseY=f.y;f.dir=Math.cos(f.a)<0?-1:1;}
    }else if(danger&&t>=f.rest){
      if(f.notice<0)f.notice=f.reaction*this.range(.78,1.25)*(1-.31*facing);
      f.notice-=dt;
      if(f.notice<=0){
        f.notice=-1;f.flight=rush?this.range(1.1,1.8):this.range(.37,1.17);
        f.swerve=f.style*.56+this.range(-.46,.46);
        f.flightStart=t;f.dir=dx>0?-1:1;
      }
    }else if(!danger)f.notice=-1;
    const pulse=1+.18*Math.sin(phase*1.7)+.09*Math.cos(f.stride+t*1.7);
    let angle,v,turn=f.turn;
    if(f.flight>0){
      // Flee at an angle instead of stringing all fish along a horizontal line.
      let escape=Math.atan2(-dy,-dx)+f.swerve;
      if(rush)escape=f.dir<0?PI+.1*Math.cos(phase):.1*Math.cos(phase);
      const limit=wildMargin(size)+52;
      if(f.y<limit&&Math.sin(escape)<0||f.y>H-limit&&Math.sin(escape)>0)
        escape=f.dir===1?0:PI;
      angle=escape;
      const burst=.78+.49*Math.exp(-5*(t-f.flightStart));
      v=(rush?.65:f.sprint)*burst*pulse;
      f.baseY=f.y;turn*=1.24;
    }else{
      const sail=f.kind===2?.36+.8*Math.abs(Math.sin(phase)):1;
      const pace=f.pace*f.beat*pulse*sail;
      const vx=f.dir*this.speed*pace;
      const vy=scripted?0:clamp((f.baseY+f.swing*Math.sin(phase)-f.y)*1.42+(f.drift||0),-154,154);
      angle=Math.atan2(vy,vx);v=Math.hypot(vx,vy)/this.speed;
    }
    const diff=Math.abs(wrap(angle-f.a));
    const desired=Math.min(v,1.11)*clamp(1.1-diff*.35,.27,1);
    f.cruiseV=lerp(f.cruiseV||f.pace,desired,1-Math.exp(-dt*(f.flight?10:5.9)));
    const heading=near(f.a,angle,turn*dt);
    return {vx:Math.cos(heading)*this.speed*f.cruiseV,vy:Math.sin(heading)*this.speed*f.cruiseV,angle,rot:turn};
  }

  // Every species shares a body pose and collision rules, but not the same attack.
  moveFish(f,dt){
    const p=this.p,size=f.mm*this.scale,L=this.span,speed=this.speed;
    f.prev=pose(f);f.pulse=f.sweepHit=false;
    f.age+=dt;f.timer-=dt;f.cool=Math.max(0,f.cool-dt);
    const dx=p.x-f.x,dy=p.y-f.y,d=Math.hypot(dx,dy),target=Math.atan2(dy,dx);
    const margin=wildMargin(size), reach=.415*size+.38*L;
    if(f.blocked && gap(mouth(f,size),p) > (f.mustClear?1.4:.45)*L+size*.09){
      f.blocked=false; f.mustClear=false;
    }
    let vx=0,vy=0,rot=4.1,angle=f.a;
    if(f.mm<=p.mm&&!special(f.kind)&&combat.active(f)){
      f.state='swim';f.dir=Math.cos(f.a)<0?-1:1;f.baseY=f.y;f.notice=-1;f.cool=.4;
    }
    if(f.state==='swim'){
      ({vx,vy,angle,rot}=this.schoolMove(f,dt,dx,dy,d,size,L));
    }else if(combat.active(f)||f.state==='open'){
      ({vx,vy,angle,rot}=combat.attack.call(this,f,dt,size,L));
    }else if(f.state==='coast'||f.state==='retreat'){
      const coast=f.state==='coast';
      angle=coast?f.a:f.bearing;
      vx=Math.cos(angle)*speed*(coast?.43:.54);vy=Math.sin(angle)*speed*(coast?.43:.54);
      if(f.timer<=0){f.dir=Math.cos(angle)<0?-1:1;f.state='swim';f.baseY=f.y;}
    }
    f.a=wrap(near(f.a,angle,rot*dt));
    f.x+=vx*dt;f.y=clamp(f.y+vy*dt,margin,H-margin-5);
    f.tail+=dt*TAU*clamp((f.kind===0?2.45:1.21)+Math.hypot(vx,vy)/speed*1.83,1.04,5.2);
  }
  feed(f,points){
    const old=this.stage,lap=this.lap;
    this.g=this.endless?this.g+points:Math.min(GOAL,this.g+points);this.p.mm=lengthAt(this.g);
    this.combo=chainAlive(this.time,this.lastEat)?this.combo+1:1;this.lastEat=this.time;
    this.total++;this.longest=Math.max(this.longest,this.combo);
    if(f.mm>this.largest){this.largest=f.mm;this.biggest=f.kind;}
    if(f.kind===6)this.sharkEaten=true;
    if(special(f.kind)){
      this.broken++;const heal=this.hp<100;
      if(heal)this.hp=Math.min(100,this.hp+20);
      this.emit('solve',{kind:f.kind,heal});
      this.nextSpecial=this.time+this.range(8,13);
    }
    f.gone=true;
    this.emit('eat',{fish:f,span:f.mm*this.scale,points,combo:this.combo,at:mouth(this.p,this.span)});
    if(old!==this.stage||lap!==this.lap){
      const heal=this.hp<100;
      this.hp=Math.min(100,this.hp+20);this.emit('grow',{stage:this.area,heal});
    }
    if(this.combo%10===0&&this.hp<100){
      this.hp=Math.min(100,this.hp+20);this.emit('streak',{heal:true,combo:this.combo});
    }
    if(this.p.mm>4000&&!this.chaseAt&&!this.sharkEaten){
      this.chaseAt=this.time;this.emit('reverse');
      const shark=this.fish.find(b=>b.kind===6&&!b.gone);
      if(shark && this.isVisible(shark)){
        shark.state='swim';shark.notice=-1;shark.baseY=shark.y;
      }else if(shark)shark.gone=true;
    }
  }
  hit(f){
    const p=this.p,L=this.span,bite=f.pulse||f.sweepHit?{x:f.x,y:f.y}:mouth(f,f.mm*this.scale);
    p.shield=2.2;p.boost=p.slip=0;this.hp-=20;this.combo=0;
    let away=Math.atan2(p.y-bite.y,p.x-bite.x);
    if(p.y<114+L*.5&&Math.sin(away)<0||p.y>H-114-L*.5&&Math.sin(away)>0)away=Math.cos(away)<0?PI:0;
    p.kx=10*L*Math.cos(away);p.ky=10*L*Math.sin(away);
    this.emit('hit',{at:bite,kind:f.kind,side:f.x<p.x?-1:1,hp:this.hp});
    if(!f.pulse){this.flee(f,3);f.mustClear=true;f.blocked=true;}
    if(this.hp===0){this.result='lost';this.killer=f.kind;this.emit('lost');}
  }
  resolve(){
    const p=this.p,L=this.span,scale=this.scale,mm=p.mm;
    const live=this.fish.filter(f=>!f.gone&&(f.pulse||f.sweepHit||gap(p,f)<L+f.mm*scale+30));
    // Use the size at tick start for every morsel. Only after growth can a bite cost HP.
    if(p.shield<=2.12+1e-7)for(const f of live){
      if(f.mm>=mm||!canReach(p,L,f,f.mm*scale))continue;
      if(edible(f,mm)){
        this.feed(f,special(f.kind)?24:reward(f.mm/mm));
        if(!this.endless&&this.g>=GOAL){this.result='won';this.emit('won');return;}
      }else if(!f.pulse&&this.time>=(f.clinkAt||0)){
        f.clinkAt=this.time+1.3;f.provoked=this.time+.9;
        this.emit('deflect',{kind:f.kind,at:mouth(p,L)});
      }
    }
    for(const f of live){
      if(f.gone)continue;
      const canHurt=this.time>=(this.retry?4:8)&&this.isVisible(f);
      if(f.pulse){
        if(canHurt&&p.shield===0&&gap(f,p)<=f.radius)this.hit(f);
        continue;
      }
      if(f.sweepHit){
        if(canHurt&&f.mm>p.mm&&!p.shield&&!p.slip&&combat.inTailArc(f,p))this.hit(f);
        continue;
      }
      if(f.kind===9||f.state==='open'||f.mm<=p.mm&&f.kind!==8)continue;
      const touch=canReach(f,f.mm*scale,p,L,false);
      if(!touch)continue;
      if(f.state==='bite'&&f.passed)continue;
      if(p.slip>0&&f.state==='bite'){
        // A ram keeps its momentum. A successful slip clears this mouth for
        // the whole lunge, but a separate, telegraphed tail attack can follow.
        if(f.kind===8||f.kind===12&&this.stage===8)f.passed=true;
        else this.flee(f,1.25);
        continue;
      }
      if(p.shield>0||f.blocked||f.cool>0){
        f.blocked=true;
        if(f.state==='bite')this.flee(f,Math.max(f.cool,1.2));
      }else if(f.state==='bite'&&canHurt)this.hit(f);
    }
  }

  choose(mm,choir=false){
    // Endless opponents scale with the player. The atlas quotes story-mode sizes.
    if(this.endless){
      const pool=choir?[13,13,4]:mm<this.p.mm?[5,10,11,4]:[10,11,12];
      return pool[Math.floor(this.random()*pool.length)];
    }
    if(choir&&mm>=species[13].min&&mm<=species[13].max&&this.random()<.74)return 13;
    let fits=[0,1,2,3,4,5,10,11,12].filter(k=>mm>=species[k].min&&mm<=species[k].max);
    if(mm>this.p.mm&&fits.length>1&&this.fish.length){
      const last=this.fish.find(f=>f.mm>this.p.mm);
      if(last)fits=fits.filter(k=>last.kind!==k);
    }
    return fits[Math.floor(this.random()*fits.length)]??12;
  }
  restock(fromRight,prey,shoal=false,exception=null){
    const p=this.p,sc=this.scale,stage=this.stage;
    const dir=fromRight?-1:1;
    const small=shoal||this.random()<.46;
    const fraction=exception!==null?this.range(.67,.84):
      prey?(small?this.range(.2,.465):this.range(.50,.96)):
      this.range(1.09,stage<3?1.86:stage<6?1.57:1.45);
    const mm=Math.round(Math.max(60,15/sc,p.mm*fraction));
    const length=mm*sc,edge=this.camera+(fromRight?W:0)-dir*(length*.72+8);
    const m=109+length*.34;
    let y=this.range(m,H-m);
    if(shoal)y=clamp(p.y+this.range(-165,165),m+20,H-m-20);
    else if(exception!==null)y=clamp(p.y+(p.y>450?-1:1)*this.range(130,264),m,H-m);
    else{
      for(let i=0;i<5;i++){
        if(!this.fish.some(f=>Math.hypot(f.x-edge,f.y-y)<(f.mm+mm)*sc*.41+32))break;
        y=this.range(m,H-m);
      }
    }
    const kind=exception??this.choose(mm,shoal);
    const count=shoal?Math.min(4,3+Math.floor(this.random()*2)):1;
    const start=this.range(0,TAU),lane=this.range(-1,1);
    for(let i=0;i<count;i++){
      const spec=species[kind],lo=this.endless?1:spec.min,hi=this.endless?Infinity:spec.max;
      const n=i?clamp(Math.round(mm*this.range(.88,1.1)),lo,hi):mm;
      const dy=i?31*Math.sin(i*2.48)+lane*i*12:0;
      const f=this.spawn(kind,n,edge-i*dir*(length*1.02+17),y+dy,dir>0?0:PI);
      if(shoal){f.wave=start+i*.42;f.group=true;}
    }
  }
  scarShark(forward){
    const p=this.p,sc=this.scale;
    let shark=this.fish.find(f=>f.kind===6);
    const reversing=this.chaseAt>0&&this.time-this.chaseAt<4;
    const need=p.mm>=1420&&!this.sharkEaten&&(p.mm<=4000||reversing);
    if(need&&!shark&&(this.time-this.lastBoss>4||reversing)){
      const sign=forward?1:-1;
      shark=this.spawn(6,4000,this.camera+(forward?W:0)+sign*(sc*2200+5),
        clamp(p.y+this.range(-129,129),190,H-190),forward?PI:0);
      this.lastBoss=this.time;
      if(reversing)shark.arriving=true;
      else if(!this.seenShark){this.nextHunt=Math.min(this.time+1.55,this.nextHunt);this.seenShark=true;}
    }
    if(shark&&reversing&&shark.arriving){
      if(this.isVisible(shark,-shark.mm*sc*.66)){shark.arriving=false;this.chaseAt=this.time;}
      else shark.dir=shark.x>p.x?-1:1;
    }
  }
  populate(dt){
    const p=this.p,stage=this.stage;
    this.fish=this.fish.filter(f=>!f.gone&&this.isVisible(f,f.group&&f.age<2?580:410));
    const forward=Math.abs(p.vx)>36?p.vx>0:Math.cos(p.a)>=0;
    this.scarShark(forward);
    if(this.time>=this.nextSpawn){
      this.nextSpawn=this.time+.2;
      const live=this.fish.filter(f=>this.isVisible(f,66));
      const prey=live.filter(f=>edible(f,p.mm));
      const hungry=!prey.some(f=>(f.x-p.x)*(forward?1:-1)>0&&Math.abs(f.y-p.y)<246);
      this.hungry=hungry?this.hungry+.2:0;
      const threats=this.fish.filter(f=>f.mm>p.mm).length;
      const maxHunters=stage<2?3:2;
      const aimCount=stage<4?16:15;
      const shell=this.fish.find(f=>special(f.kind));
      // There is a single special fish slot. Fewer large hunters occupy the
      // final seas; the rise in pressure comes from what they can do.
      if(!shell&&p.mm>=825&&this.time>=this.nextSpecial&&this.fish.length<25){
        const kind=this.lastSpecial===8&&p.mm>3050?9:8;
        this.restock(forward,true,false,kind);
        this.lastSpecial=kind;this.nextSpecial=this.time+this.range(5.5,9);
      }else if(threats<maxHunters&&this.fish.length<25){
        this.restock(this.random()<.81?forward:!forward,false);
      }else if((live.length<aimCount||this.hungry>=1.8||prey.length<7)&&this.fish.length<23){
        const group=this.hungry>=1.8||prey.length<5||
          (live.length<aimCount-2&&prey.filter(f=>f.mm<p.mm*.52).length<7&&this.random()<.62);
        this.restock(group||this.random()<.72?forward:!forward,true,group);
        if(group)this.hungry=0;
      }
    }
    if(this.time<(this.retry?4:8)||p.shield>0||this.time-this.lastDash<.8)return;
    const forced=this.fish.find(f=>f.provoked>this.time&&this.ready(f));
    if(this.time<this.nextHunt&&!forced||this.fish.some(combat.active))return;
    const candidates=this.fish.filter(f=>this.ready(f)&&this.isVisible(f,-16));
    if(!candidates.length){this.nextHunt=this.time+.12;return;}
    const priority=f=>gap(f,p)+(f.attacked?170:0)-(f.kind===6&&!f.attacked?420:0)-
      (special(f.kind)&&!f.attacked?715:0)+(f.kind===this.lastHunter?120:0);
    const hunter=forced||candidates.sort((a,b)=>priority(a)-priority(b))[0];
    hunter.state='hunt';hunter.timer=combat.tactic(hunter).huntTime??3.75;hunter.attacked=true;hunter.second=false;hunter.still=undefined;
    this.lastHunter=hunter.kind;
    const pause=[8.6,7.1,6.35,5.8,5.45,5.1,4.75,4.55,4.3][stage];
    this.nextHunt=this.time+Math.max(3.55,pause-this.lap*.11)*this.range(.81,1.17);
  }
  step(dt,x=0,y=0){
    if(this.result)return;
    this.ticks++;this.time+=dt;
    if(!chainAlive(this.time,this.lastEat))this.combo=0;
    this.view=lerp(this.view,this.g,1-Math.exp(-dt*10));
    if(Math.abs(this.view-this.g)<.015)this.view=this.g;
    this.movePlayer(dt,x,y);
    if(this.time>2)this.separate(dt);
    for(const f of this.fish)this.moveFish(f,dt);
    this.resolve();
    if(!this.result)this.populate(dt);
    else this.fish=this.fish.filter(f=>!f.gone);
  }
}
return {Sea,species,zones,limits,gates,GOAL,LAP,BOOST_CD,phase,segment,special,edible,...combat,projected,lengthAt,format,reward,canReach,mouth,gap,strikeLimit,W,H,DT,clamp,wrap,lerp,TAU};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=Tide;
