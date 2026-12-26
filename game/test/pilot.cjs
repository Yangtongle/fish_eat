'use strict';
// Uses only visible fish and in-game actions. The browser runner uses the same decisions.
function navigate(s,m={},strategy='dodge'){
 const p=s.p,dist=f=>Math.hypot(f.x-p.x,f.y-p.y);
 const seen=s.fish.filter(f=>Math.abs(f.x-s.camera-800)<795);
 const prey=seen.filter(f=>f.mm<p.mm&&(![8,9].includes(f.kind)||f.state==='open'));
 const value=f=>dist(f)+(f.x>p.x?0:32)-(f.id===m.target?110:0)-(f.kind===6?350:0)
    -(f.state==='open'?405:0)-f.mm/p.mm*32;
 const f=prey.sort((a,b)=>value(a)-value(b))[0];
 const keys=(x,y,boost=false)=>({x:Math.abs(x)>.44*Math.abs(y)?Math.sign(x):0,
     y:Math.abs(y)>.44*Math.abs(x)?Math.sign(y):0,boost,target:f?.id});
 const attack=seen.find(b=>['hunt','pivot','tell','bite','sweep'].includes(b.state));
 if(strategy==='dodge'&&attack&&p.shield<=0){
   const b=attack,dx=p.x-b.x,dy=p.y-b.y,d=dist(b);
   const active=b.state==='bite'||b.state==='tell';
   const close=d<.54*(s.span+b.mm*s.scale)+145;
   if(b.state==='sweep'){
     const lateral=dx*Math.sin(b.a)-dy*Math.cos(b.a);
     if(d<b.sweepRadius*.57||Math.abs(lateral)>d*.64){
       const sign=lateral<0?-1:1;
       return keys(Math.sin(b.a)*sign,-Math.cos(b.a)*sign,b.timer<.15);
     }
     return keys(dx||1,dy,b.timer<.15);
   }
   if(b.kind===9&&active){
     const y=p.y<255&&dy<0||p.y>640&&dy>0?0:dy;
     return keys(dx||1,y,d<b.radius+9);
   }
   if(active||b.state==='pivot'||close){
     const a=active?b.a:Math.atan2(dy,dx);
     let x=-Math.sin(a),y=Math.cos(a);
     const min=120+s.span*.42,max=775-s.span*.42;
     const score=sign=>{
       const room=y*sign>0?max-p.y:p.y-min;
       return Math.min(0,room-215*Math.abs(y))*1.8+(p.vx*x+p.vy*y)*sign*.082+
         (dx*x+dy*y)*sign*.81+(b.kind===8?Math.abs(x)*106:0);
     };
     if(score(-1)>score(1)){x=-x;y=-y;}
     if((p.y<min+56&&y<-.66)||(p.y>max-56&&y>.66)){x=-x;y=-y;}
     if((p.y<=min+15&&y<-.45)||(p.y>=max-15&&y>.45))y=0;
     if(b.kind===11||b.kind===6){
       if(close&&b.state==='bite'){x=x*.8-Math.cos(a)*.74;y=y*.8-Math.sin(a)*.74;}
     }
     const punch=active&&(!p.recharge)&&(b.state==='bite'||b.timer<.17||close||b.kind===12);
     return keys(x,y,punch);
   }
 }
 if(!f)return keys(300,450-p.y);
 return keys(f.x-p.x,f.y-p.y);
}
module.exports=navigate;
