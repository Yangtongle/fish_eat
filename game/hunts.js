'use strict';
// Each tactic has its own approach, tell and contact window. Time is measured in
// seconds, speed is a multiple of the player's current cruising speed, and turn
// is radians/second. A zero turn rate means the attack cannot home after launch.
function makeHunts({W,H,clamp,near,wrap,lerp,mouth,wildMargin,playerTop,playerBottom,TAU,special}){
  const styles={
    1: {tell:.35, speed:1.36, time:.32, turn:0,    reach:182, lead:.18, hunt:1.02},
    2: {tell:.25, speed:1.71, time:.32, turn:.44,  reach:225, lead:.13, hunt:1.19, again:true},
    3: {tell:.105,speed:2.75, time:.29, turn:0,    reach:302, lead:.155,hunt:1.25},
    4: {tell:.13, speed:1.96, time:.31, turn:1.45, reach:176, lead:.10, hunt:.97, ambush:true},
    5: {tell:.48, speed:1.83, time:.33, turn:1.23, reach:294, lead:.02, hunt:1.03, suction:.74, radius:392, sector:.71},
    6: {tell:.16, speed:1.59, time:.84, turn:3.8,  reach:346, lead:.09, hunt:1.26},
    8: {tell:.29, speed:2.24, time:.73, turn:0,    reach:296, lead:.07, hunt:1.17},
    9: {tell:.54, speed:0,    time:0,   turn:0,    reach:195, lead:0,   hunt:1.21},
    10:{tell:.55, speed:2.88, time:.34, turn:0,    reach:410, lead:.19, hunt:1.41, minTell:.48},
    11:{tell:.12, speed:1.36, time:.62, turn:3.15, reach:340, lead:.09, hunt:1.16, huntTime:1.6},
    12:{tell:.43, speed:2.08, time:.42, turn:1.97, reach:360, lead:.02, hunt:1.06, suction:1.02,radius:477,sector:.87}
  };
  function tactic(f){return styles[f.kind]||styles[1];}
  function active(f){return ['hunt','tell','bite','pivot','sweep'].includes(f.state);}
  // The radius is captured once. Zooming during a meal cannot move the telegraph.
  function tailArc(f){
    return {x:f.x,y:f.y,radius:f.sweepRadius,angle:wrap(f.a+Math.PI),sector:1.08};
  }
  function inTailArc(f,p){
    const area=tailArc(f),dx=p.x-area.x,dy=p.y-area.y;
    return Math.hypot(dx,dy)<=area.radius&&Math.abs(wrap(Math.atan2(dy,dx)-area.angle))<=area.sector;
  }
  function flow(f,scale){
    const cfg=tactic(f);
    if(!cfg.suction||f.state!=='tell')return null;
    const origin=mouth(f,f.mm*scale);
    return {...origin,angle:f.a,sector:cfg.sector,radius:cfg.radius,force:cfg.suction};
  }
  function current(dt){
    const p=this.p;p.drawn=0;
    if(p.shield)return;
    for(const f of this.fish){
      if(f.state!=='tell'||!tactic(f).suction||f.mm<=p.mm)continue;
      const cone=flow(f,this.scale),dx=p.x-cone.x,dy=p.y-cone.y;
      const d=Math.hypot(dx,dy),theta=Math.abs(wrap(Math.atan2(dy,dx)-cone.angle));
      if(theta>=cone.sector||d>=cone.radius||d<2)continue;
      const fade=clamp((cone.sector-theta)*5,.22,1);
      p.drawn=cone.force*fade*(1.09-.25*d/cone.radius);
      const step=dt*this.speed*p.drawn;
      p.x-=step*dx/d;p.y-=step*dy/d;
    }
  }
  function expose(f){
    f.state='open';f.timer=f.kind===9?3.9:5.7;f.window=f.timer;
    f.cool=f.timer;f.blocked=false;f.mustClear=false;f.baseY=f.y;
    if(f.kind===9){
      f.pulse=true;
      this.emit('pulse',{id:f.id,x:f.x,y:f.y,radius:f.radius});
    }else this.emit('break',{id:f.id,x:f.x,y:f.y});
  }
  const pressure=sea=>Math.min(.12,sea.stage*.011+sea.lap*.01);
  function windup(sea,f,again=false){
    const cfg=tactic(f);
    const base=(again?.16:cfg.tell)*(1-pressure(sea))*f.nerve;
    if(!cfg.minTell)return base;
    // A vertical player presents the long side of the body to a horizontal
    // bill. Leave room to react and travel that distance even at maximum zoom.
    const clearance=.38*sea.span+.09*f.mm*sea.scale;
    return Math.max(cfg.minTell,.25+clearance/sea.speed,base);
  }
  function warn(f,aim,again){
    const cfg=tactic(f);
    f.state='tell';f.a=wrap(aim);
    f.warning=f.timer=windup(this,f,again);
    f.surge=false;f.passed=false;f.sweepRadius=0;
    f.strikeSpeed=this.speed*cfg.speed*(1+pressure(this)*.76)*(.75+.25*f.moves);
    f.radius=f.kind===9?clamp(143+this.span*.455,165,273):0;
    this.emit('warn',{id:f.id,kind:f.kind,side:clamp((f.x-this.p.x)/390,-1,1),again:!!again,warning:f.warning});
  }
  function endStrike(f,wall){
    if(wall&&f.kind===8){expose.call(this,f);return;}
    if(f.kind===12&&this.stage>=8&&this.p.shield===0&&this.isVisible(f,-26)){
      const dx=this.p.x-f.x,dy=this.p.y-f.y;
      const r=clamp(f.mm*this.scale*.91,258,372);
      if(Math.hypot(dx,dy)<r+117&&dx*Math.cos(f.a)+dy*Math.sin(f.a)<60){
        f.sweepRadius=r;f.state='sweep';f.timer=f.warning=.355;
        this.emit('tailWarn',{id:f.id,kind:f.kind,side:clamp(-dx/380,-1,1)});return;
      }
    }
    if(tactic(f).again&&!f.second&&this.isVisible(f)&&this.p.shield===0){
      f.state='pivot';f.timer=.33;f.second=true;
    }else{
      f.state='coast';f.timer=f.kind===8?.43:.68;
      f.cool=f.timer+this.range(1.1,2.3);f.second=false;
    }
  }
  function attack(f,dt,size,L){
    const p=this.p,cfg=tactic(f),dx=p.x-f.x,dy=p.y-f.y,d=Math.hypot(dx,dy);
    const target=Math.atan2(dy,dx),speed=this.speed;
    let heading=f.a,v=0;
    const inView=this.isVisible(f,-.22*size);
    if(f.state==='open'){
      v=.062*speed;
      heading=near(f.a,Math.cos(f.a)<0?Math.PI:0,dt*4.7);
      if(f.timer<=0){
        f.state='swim';f.cool=1.15;f.dir=Math.cos(heading)<0?-1:1;f.baseY=f.y;
        f.cruiseV=.1;
      }
    }else if(f.state==='hunt'){
      // The marlin leads only before raising its sail. Once the cue starts,
      // it cannot re-aim during either the windup or the lunge.
      const delay=f.kind===10?windup(this,f):cfg.tell*f.nerve;
      const approach=dx*p.vx+dy*p.vy<-.12*d*speed;
      // A marlin cuts across the anticipated line. Lungers only lead a closing target.
      const predict=f.kind===10||approach;
      let lead=predict?delay+cfg.lead:cfg.turn>0?cfg.lead:0;
      if([5,8,9,12].includes(f.kind))lead=0;
      const aimX=dx+p.vx*lead,aimY=clamp(p.y+p.vy*lead,playerTop(L),playerBottom(L))-f.y;
      const distance=Math.hypot(aimX,aimY);
      const useful=distance>size*.34&&distance<d+152;
      const aim=useful?Math.atan2(aimY,aimX):target;
      const steer=cfg.ambush?4.8:f.kind===12?3.3:6.4;
      heading=near(f.a,aim,steer*dt);
      const aligned=Math.abs(wrap(aim-heading))<.25;
      const reach=cfg.reach+.38*size+.12*L;
      const ready=f.kind===9?d<132+.42*L:(useful?distance:d)<reach;
      const alignedNow=f.kind===9||aligned;
      // An ambusher folds its fins and fades until the player comes within reach.
      if(cfg.ambush&&f.still===undefined)f.still=this.range(.46,1.08);
      if(f.still>0)f.still-=dt;
      v=speed*cfg.hunt*f.moves*(aligned?.99:.45);
      if(cfg.ambush&&f.still>0)v*=.035;
      if(f.timer<=0||p.shield>0||d>W*.72){this.flee(f,1.15);v=0;}
      else if(inView&&alignedNow&&ready&&!f.blocked&&this.time-this.lastDash>=.42){
        warn.call(this,f,f.kind===9?heading:aim,false);heading=f.a;v=0;
      }
    }else if(f.state==='pivot'){
      heading=near(f.a,target,dt*13.8);
      v=.17*speed;
      if(p.shield>0||!inView||d>715)this.flee(f,1.2);
      else if(Math.abs(wrap(heading-target))<.17||f.timer<=0){
        warn.call(this,f,target,true);heading=f.a;v=0;
      }
    }else if(f.state==='tell'){
      if(!inView||f.blocked||p.shield>0||d>W*.61){
        this.flee(f,1.05);
      }else{
        if(cfg.suction)heading=near(f.a,target,dt*(f.kind===12?1.42:.82));
        if(f.timer<=0){
          if(f.kind===9)expose.call(this,f);
          else{
            f.state='bite';f.timer=f.duration=cfg.time;
            this.emit('dash',{id:f.id,kind:f.kind,side:clamp(-dx/380,-1,1),again:!!f.second});
          }
          this.lastDash=this.time;
        }
      }
    }else if(f.state==='sweep'){
      if(!inView||p.shield>0)this.flee(f,1);
      else if(f.timer<=0){
        f.sweepHit=true;f.state='coast';f.timer=.62;f.cool=1.92;
        this.emit('sweep',{id:f.id,...tailArc(f)});
        this.lastDash=this.time;
      }
    }else if(f.state==='bite'){
      const elapsed=(f.duration||cfg.time)-f.timer;
      const burst=clamp(.59+elapsed*10,.59,1);
      let aim=target;
      if(f.kind===11)aim+=.51*Math.sin(elapsed*13+f.wave)*clamp(d/340,.2,1);
      if(f.kind===11&&this.stage>=7&&elapsed>=.43&&!f.surge){
        f.surge=true;this.emit('surge',{id:f.id,side:clamp(-dx/380,-1,1)});
      }
      if(cfg.turn>0&&!f.passed)heading=near(f.a,aim,dt*cfg.turn*f.moves);
      v=(f.strikeSpeed||speed*cfg.speed)*burst;
      if(f.kind===6)v*=.94+.13*Math.sin(8*elapsed);
      // The late kick is a speed change, not an extra turn towards a dodging player.
      if(f.kind===11)v*=(1+.14*Math.sin(12*elapsed))*(f.surge?1+.22*clamp((elapsed-.43)*13,0,1):1);
      const y=f.y+Math.sin(heading)*v*dt,m=wildMargin(size);
      const wall=y<m||y>H-m-5;
      if(wall||f.timer<=0||!this.isVisible(f,.12*size)){
        endStrike.call(this,f,wall);
        if(f.state==='open'||f.state==='sweep'){v=0;heading=f.a;}
      }
    }
    return {vx:Math.cos(heading)*v,vy:Math.sin(heading)*v,angle:heading,rot:20};
  }
  return {current,attack,flow,active,tactic,tailArc,inTailArc};
}
if(typeof module!=='undefined'&&module.exports)module.exports=makeHunts;
