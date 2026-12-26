'use strict';
function renderer(canvas,images,prefs,touch=false){
 const c=canvas.getContext('2d',{alpha:false}),fish=fishPainter(c);
 const {W,H,clamp,lerp,TAU,mouth,gap,format,zones,species}=Tide;
 const {sin,cos,PI}=Math;
 const white='#fffef5',cream='#ffdf6d',mint='#a5fff0',navy='#03203b',red='#ff6651';
 const alpha=x=>clamp(x,0,1);
 const smooth=x=>alpha(x)**2*(3-2*alpha(x));
 const mod=(x,n)=>x-n*Math.floor(x/n);
 const bgKeys=['shallow','shallow','deep','deep','sun','trench','trench','polar','polar'];
 const stains=['#063b51','#062e32','#052446','#160c38','#082659','#05232b','#291531','#042654','#191b45'];
 const rnd=()=>Math.random();
 const specks=Array.from({length:94},()=>[rnd()*W,rnd()*H,rnd(),rnd()]);
 const kelp=Array.from({length:34},(_,i)=>[(i+rnd())*W*1.8/34,rnd(),rnd()]);
 
 const FONT='"Microsoft YaHei","PingFang SC","Noto Sans CJK SC",sans-serif';
 let marks=[],trail=[],zone=0,prevZone=0,change=-10,tHit=-5,hpSide=1,tMouth=-5;
 let alertText='',alertUntil=0,biteWeight=0,tWin=-10,ghostHP=0,nextFoam=0,rev=-10,growthHeal=false;
 const box=(x,y,w,h,r,color,line,wide=1)=>{
   c.beginPath();c.roundRect(x,y,w,h,Math.min(r,w*.5,h*.5));
   if(color){c.fillStyle=color;c.fill();}if(line){c.strokeStyle=line;c.lineWidth=wide;c.stroke();}
 };
 const fill=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
 function dot(x,y,r,color,a=1){
   if(r<=0)return;c.fillStyle=color;c.beginPath();c.ellipse(x,y,r,r*a,0,0,TAU);c.fill();
 }
 function grad(x,y,u,v,...cs){
   const g=c.createLinearGradient(x,y,u,v);
   cs.forEach((color,i)=>g.addColorStop(i/(cs.length-1),color));return g;
 }
 function line(x,y,x2,y2,color,w=2){
   c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.lineWidth=w;c.strokeStyle=color;c.stroke();
 }
 function arc(x,y,r,angle,size,cc,w){
   c.beginPath();c.arc(x,y,r,angle,angle+size);c.strokeStyle=cc;c.lineWidth=w;c.stroke();
 }
 function text(x,y,value,size,color=white,align='center',bold=800,outline=0){
   c.font=bold+' '+size+'px '+FONT;c.textAlign=align;c.textBaseline='middle';
   if(outline){c.lineWidth=outline;c.strokeStyle='#032344bc';c.strokeText(value,x,y);}
   c.fillStyle=color;c.fillText(value,x,y);
 }
 function bubble(x,y,r,a){
   if(a<=0||r<.2)return;
   const base=c.globalAlpha;c.globalAlpha*=a;
   dot(x,y,r,'#97eaff30');
   if(r>2.4){
     arc(x,y,r,0,TAU,'#acfaffad',Math.max(1,r*.063));
     arc(x,y,r*.77,3.66,1.28,'#f0ffff',r*.13);
     arc(x,y,r*.83,.49,.85,'#92ecfe',r*.12);
   }else dot(x,y,r,'#ddffffc2');
   c.globalAlpha=base;
 }
 function star(x,y,r,cc){
   c.beginPath();c.moveTo(x,y-r*1.4);c.quadraticCurveTo(x+r*.12,y-r*.1,x+r,y);
   c.quadraticCurveTo(x+r*.12,y+r*.1,x,y+r*1.4);c.quadraticCurveTo(x-r*.12,y+r*.1,x-r,y);
   c.quadraticCurveTo(x-r*.12,y-r*.1,x,y-r*1.4);c.fillStyle=cc;c.fill();
 }
 function drawPhoto(z,x,dy,scale){
   const image=images[bgKeys[z]],sect=z===4?1:2;
   const iw=image.naturalWidth,ih=image.naturalHeight/sect;
   const height=H*scale,width=height*iw/ih;
   c.drawImage(image,0,((z>=5?z-5:z)%2)*ih+2,iw,ih-4,x-width/2,dy-height/2,width,height);
 }
 function reef(z,cam,t,g,py){
   const scale=1.16-.105*clamp(g/Tide.GOAL,0,1);
   const parallax=sin(cam*.00047)*150*(z===4?.2:1);
   drawPhoto(z,W*.5-parallax,H*.5-(py-H*.5)*.041+3*sin(.62*t),scale);
 }
 function motes(t,cam,title){
   const factor=title?.53:1;
   for(let j=0;j<specks.length;j++){
     const [x,y,v,u]=specks[j],X=mod(x-cam*(.14+.68*v)+13*sin(1.12*t+x),W),
       Y=mod(y-t*(13+26*u),H),a=.45+.41*sin(t*1.4+y*4.3);
     if(j%8===0)bubble(X,Y,2+u*10,.49*factor);
     else if(j%15===0){
       c.globalAlpha=a*factor;star(X,Y,3+v*3,'#c6fff9');c.globalAlpha=1;
     }else {c.globalAlpha=a*.64*factor;dot(X,Y,.65+1.8*v,'#c1fbff');c.globalAlpha=1;}
   }
 }
 function worldBack(s,now){
   const t=now,cam=s.camera,z=zone;
   const mix=smooth((t-change)/3);
   if(mix<1)reef(prevZone,cam,t,s.view,s.p.y);
   c.globalAlpha=mix;reef(z,cam,t,s.view,s.p.y);c.globalAlpha=1;
   fill(0,0,W,H,grad(0,0,0,H,'#00204257','#0027510e','#05283b12','#04254824','#0015318f'));
   // Moving shafts, far shoals and the near kelp layer all use independent parallax.
   for(let j=0;j<7;j++){
     const start=mod(j*317-cam*.12+45*sin(.37*t+j),2220)-310;
     const dx=174*cos(t*.2+j*.6);
     c.beginPath();c.moveTo(start,-10);c.lineTo(start+34+24*sin(j),-10);
     c.lineTo(start+dx+178,620);c.lineTo(start+dx,620);
     c.fillStyle=grad(start,0,start+dx,620,'#fffed012','#cefbff00');c.fill();
   }
   for(let i=0;i<24;i++){
     const j=i%8,dir=i<8?-1:1;
     const x=mod((i-j)*831+44*j-cam*.23+dir*t*(29+i%8)+30*sin(i),W+640)-320;
     const y=202+158*Math.floor(i/8)+69*sin(i*4)+46*sin(.43*t+i*.24);
     c.save();c.translate(x,y);c.scale(dir*(1-.42*alpha(s.g/Tide.GOAL)),.94);
     c.globalAlpha=.18;dot(0,0,14,'#062f58',.25);
     c.beginPath();c.moveTo(-10,0);c.lineTo(-19,-4);c.lineTo(-18,4);c.fill();c.restore();
   }
   motes(t,cam,false);
 }
 function foreground(s,t){
   const z=zone,cc=stains[z];
   for(let j=0;j<kelp.length;j++){
     const [pos,hue,len]=kelp[j];
     const x=mod(pos-s.camera*(j%3===0?.45:1.15),W*1.8)-240;
     if(x< -70||x>W+65)continue;
     const tall=(24+len*87)*(z===1?1.32:z===4?.21:1)*(1-.21*alpha(s.view/Tide.GOAL));
     c.save();c.translate(x,H+7);
     c.globalAlpha=.56+len*.26;
     if(s.p.y>H-200)c.globalAlpha*=clamp(Math.abs(x-s.p.x+s.camera)/250,.15,1);
     for(let i=-1;i<=1;i++){
       const tip=sin(t*1.42+pos)*15+i*22;
       const y=-tall+18*Math.abs(i);
       c.beginPath();c.moveTo(0,0);c.bezierCurveTo(-22,-tall*.42,tip-25,y+16,tip,y);
       c.bezierCurveTo(tip-4,y+23,17+i*14,-tall*.47,12,0);
       c.fillStyle=cc;c.fill();
       if(z===3){dot(tip,y,4,'#6fbaff');dot(tip,y,10,'#89e4ff32');}
     }c.restore();
   }
 }
 // Attack-specific signals: charge boundary, radial shock, focused current and turning chase.
 function currentField(f,x,y,L,s,t){
   if(f.state==='sweep'){
     const fan=Tide.tailArc(f),r=fan.radius,edge=fan.sector,u=alpha(1-f.timer/f.warning);
     c.save();c.translate(x,y);c.rotate(fan.angle);
     const g=c.createRadialGradient(0,0,0,0,0,r);
     g.addColorStop(0,'#c839140c');g.addColorStop(.75,'#ff640947');g.addColorStop(1,'#ff904c89');
     c.beginPath();c.moveTo(0,0);c.arc(0,0,r,-edge,edge);c.closePath();
     c.fillStyle=g;c.fill();c.lineWidth=3;c.strokeStyle='#ffbb60';c.stroke();
     arc(0,0,r-6,-edge,u*2*edge,'#fff3ae',7);
     for(let k=0;k<3;k++){
       const v=mod(2*u+k/3,1);
       arc(0,0,r*(.4+.56*v),-edge+.06,2*edge-.12,'#ffe0ad7a',4*(1-v)+1);
     }
     c.restore();return;
   }
   if(f.state!=='tell')return;
   if(f.kind===9){
     const radius=f.radius,phase=alpha(1-f.timer/f.warning);
     c.save();c.translate(x,y);
     dot(0,0,radius,'#b151fa36');
     arc(0,0,radius,0,TAU,'#e4a1f4',3);
     arc(0,0,radius-5,-PI/2,TAU*phase,'#fff498',6);
     const r=radius*(1-.73*phase);
     arc(0,0,r,0,TAU,'#eddcff83',2.3);
     for(let i=0;i<10;i++){
       c.rotate(TAU/10);const q=t*6+i;
       strokeBolt(radius*.36,radius*.95,8*sin(q),'#fae9ffaf',2.2);
       dot(radius,0,3.4,'#fffdce');
     }
     c.restore();return;
   }
   const field=Tide.flow(f,s.scale);
   if(!field)return;
   c.save();c.translate(field.x-s.camera,field.y);c.rotate(field.angle);
   const a=field.sector,r=field.radius;
   c.beginPath();c.moveTo(0,0);c.arc(0,0,r,-a,a);c.closePath();
   const g=c.createRadialGradient(0,0,10,0,0,r);
   g.addColorStop(0,'#ff896693');g.addColorStop(.42,'#ffc7a43b');g.addColorStop(1,'#fff4c909');
   c.fillStyle=g;c.fill();c.clip();
   for(let j=0;j<19;j++){
      const u=1-mod(t*1.68+j*.46,1),ang=sin(4*j+1.4*t)*a,d=r*u;
      const tx=d*cos(ang),ty=d*sin(ang);
      line(tx,ty,tx*.74,ty*.74,j%4?'#cefffca8':'#fff4acbc',j%4?2.4:4);
      bubble(tx*.73,ty*.73,2.8+u*4,.84);
   }
   for(let k of [-1,1])line(0,0,r*cos(a),k*r*sin(a),'#fff2afc9',3);
   c.restore();
 }
 function strokeBolt(a,b,w,col,size){
   const q=b-a;line(a,0,a+q*.57,-w-3,col,size);
   line(a+q*.57,-w-3,a+q*.36,7-w,col,size);
   line(a+q*.36,7-w,b,0,col,size);
 }
 // Keep information readable when prey, a pursuing fish and the player meet.
 const badges=[];
 let anchors=new WeakMap(),comparison=null;
 function labelPosition(s,owner,dy,w){
   const x=owner.x-s.camera,y=owner.y,px=s.p.x-s.camera,py=s.p.y,L=s.span;
   const rx=L*(.32+.21*Math.abs(cos(s.p.a))),ry=L*(.32+.21*Math.abs(sin(s.p.a)));
   const cx=clamp(x,w/2+12,W-w/2-12);
   const last=anchors.get(owner);
   const recent=last&&s.time-last.time<.25;
   let side=-1,extra=0,best=Infinity;
   // Above and below are equivalent unless blocked. Comparing distances
   // reconstructed from y +/- dy would let rounding noise decide every frame.
   for(const dir of [-1,1])for(const shift of [0,48]){
     const target=y+dir*(dy+shift),yy=clamp(target,119,781);
     const clip=Math.abs(yy-target);
     const keep=recent&&dir===last.side;
     // A new side needs headroom so a small turn cannot immediately force it back.
     if(clip>12||(recent&&!keep&&(target<147||target>753)))continue;
     const pad=keep&&shift===last.extra?0:8;
     // A crossing player may cover both sides in quick succession.
     let cost=clip*4+(shift?12:0);
     if(recent&&!keep)cost+=s.time<last.holdUntil?600:48;
     if(Math.abs(px-cx)<rx+w/2+4+pad&&Math.abs(py-yy)<ry+21+pad)cost+=200;
     for(const b of badges)if(Math.abs(b.cx-cx)<(w+b.w)/2+3+pad&&Math.abs(b.cy-yy)<44+pad)cost+=260;
     if(cost<best){best=cost;side=dir;extra=shift;}
   }
   let offset=dy+extra;
   // Ease changes in spacing only. Swimming and camera motion stay in sync.
   if(recent&&side===last.side)offset=lerp(last.offset,offset,1-Math.exp(-18*(s.time-last.time)));
   const holdUntil=recent&&side!==last.side?s.time+.32:last?.holdUntil||0;
   anchors.set(owner,{side,offset,extra,time:s.time,holdUntil});
   const cy=clamp(y+side*offset,119,781);
   badges.push({cx,cy,w});
   return [cx,cy];
 }
 function specialIcon(f,L,s){
   const open=f.state==='open',plate=f.kind===8;
   const col=open?mint:plate?'#ffda77':'#f5c3ff';
   const space=(plate?.44:.54)*L+30;
   const w=open?161:plate?153:149;
   const [xx,yy]=labelPosition(s,f,space,w);
   c.save();c.translate(xx,yy);
   box(-w/2,-19,w,38,19,'#041c39ed',col,1.6);
   const label=open?'可吃 '+(Math.ceil(f.timer*10)/10).toFixed(1)+' 秒':plate?'诱它撞壁':f.state==='tell'?'快出电圈':'等它放电';
   text(13,1,label,19,col);
   if(open){
     arc(-w/2+22,0,10,0,TAU,'#346777',3.2);
     arc(-w/2+22,0,10,-PI*.5,TAU*alpha(f.timer/f.window),mint,3.2);
   }else if(plate){
     c.beginPath();c.moveTo(-62,-9);c.lineTo(-43,-9);c.lineTo(-44,1);
     c.quadraticCurveTo(-46,8,-52,11);c.quadraticCurveTo(-60,8,-61,1);c.closePath();c.fillStyle=col;c.fill();
     strokeBolt(-58,-48,0,'#70472c',1.4);
   }else{c.translate(-52,0);c.rotate(1.85);strokeBolt(-11,11,1,col,3.4);}
   c.restore();
 }
 function warning(f,x,y,L,s,t){
   if(!s.isVisible(f,L*.44))return;
   const active=Tide.active(f),special=Tide.special(f.kind),pivot=f.state==='pivot';
   const nx=x+L*.415*cos(f.a),ny=y+L*.415*sin(f.a);
   if(active&&f.kind!==9){
     const tell=f.state==='tell',biting=f.state==='bite',pace=1+sin(14*t)*.1;
     const aiming=tell&&f.kind===10;
     const charge=aiming?alpha(1-f.timer/f.warning):0;
     if(aiming){
       // The ring fills in real attack time and stays on the locked bill.
       arc(nx,ny,19,0,TAU,'#4a230ec2',6);
       arc(nx,ny,19,-PI/2,TAU*charge,'#ffe275',4);
       star(nx,ny,5+charge*4,'#fffcbd');
     }
     if(f.kind===8&&(tell||biting)){
       const r=Tide.strikeLimit(f,L),max=(f.strikeSpeed||s.speed*2.24)*(tell?.73:f.timer);
       if(r<=max&&r>4){
         const xx=x+r*cos(f.a),yy=y+r*sin(f.a);
         c.save();c.setLineDash([6,11]);line(nx,ny,xx,yy,'#ffeb9ad4',3);c.restore();
         line(xx-68,yy,xx+68,yy,'#fff6b4',5);
         arc(xx,yy,18*pace,0,TAU,'#ffcb55',3);
       }
     }
     if(tell||biting){
       c.save();c.translate(nx,ny);c.rotate(f.a);
       const hot=aiming?'#ffd05f':f.kind===8?'#ffbf60':'#ff5a43';
       for(let j=0;j<2;j++){
         const d=(aiming?26+charge*9:12+sin(20*t)*3)+j*17;
         for(const side of [-1,1]){
           line(d,side*12,d+11,0,hot,8);
           line(d,side*12,d+11,0,'#fff2b5',2.9);
         }
       }
       c.restore();
     }
     if(pivot){
       arc(x,y,L*.53,-2,4.2,'#ffad88',4);
       line(x-L*.31,y+L*.43,x-L*.2,y+L*.4,'#ffad88',4);
     }
     if(!special){
       const [xx,yy]=labelPosition(s,f,L*(.41+.15*Math.abs(sin(f.a)))+26,102);
       const tag=aiming?'蓄力':f.state==='sweep'?'甩尾':biting&&f.surge?'再突':pivot||f.second?'折返':species[f.kind].trait;
       box(xx-51,yy-18,102,36,18,aiming?'#502313f2':'#3c1626d9',aiming?'#ffe275':biting?'#ff6348':'#ffb8a4',1.45);
       c.save();c.translate(xx-30,yy);c.scale(pace,pace);
       c.beginPath();c.moveTo(-11,9);c.lineTo(0,-11);c.lineTo(11,9);c.closePath();
       c.fillStyle=red;c.fill();text(0,2,'!',14);c.restore();
       text(xx+13,yy+1,tag,19,aiming?'#ffe790':'#fff3de');
     }
   }
   if(special&&(prefs.aid||active||f.state==='open'))specialIcon(f,L,s);
 }

 function clearance(s,f,L){
   const diff=f.mm-s.p.mm,ok=diff<0;
   const label=diff===0?'等长':ok?'可吃':'危险',color=diff===0?white:ok?mint:'#ffb2a3';
   const space=L*(.38+.17*Math.abs(sin(f.a)))+33;
   const [xx,yy]=labelPosition(s,f,space,198);
   box(xx-99,yy-21,198,42,21,'#022341e2');
   text(xx,yy+1,(diff===0?'＝ ':'')+label+'  '+format(f.mm,true),21,color);
 }
 function preyMark(x,y,r,t){
   const offset=5+2.6*sin(t*5.5);
   c.save();
   for(const k of [-1,1]){
     const dx=x+k*(r+offset);
     for(const j of [-1,1]){
       line(dx+k*6,y+j*9,dx,y,'#063c4ea3',6.2);
       line(dx+k*6,y+j*9,dx,y,mint,3);
     }
   }c.restore();
 }
 function tracker(s,t){
   const p=s.p,L=s.span,sc=s.scale,m=mouth(p,L);
   let nearest=null,nearSize=null,best=Infinity,diffDist=Infinity;
   for(const f of s.fish){
     if(!s.isVisible(f))continue;
     const d=gap(m,f);
     const front=(f.x-p.x)*cos(p.a)+(f.y-p.y)*sin(p.a);
     const price=front>0?d:d+154;
     if(Tide.edible(f,p.mm)&&price<best){nearest=f;best=price;}
     // Keep the current comparison through small distance ties. The label
     // text is still computed from live lengths, never cached.
     const distance=d-(f===comparison?32:0);
     if(!Tide.special(f.kind)&&Math.abs(f.mm-p.mm)<=.1*p.mm&&distance<Math.min(405,diffDist)&&!Tide.active(f)){
       diffDist=distance;nearSize=f;
     }
   }
   if(nearest && (best<366||s.time<7)&&prefs.aid){
     preyMark(nearest.x-s.camera,nearest.y,nearest.mm*sc*.56,t);
   }
   comparison=prefs.aid?nearSize:null;
   if(comparison)clearance(s,comparison,comparison.mm*sc);
   return nearest&&best<L*.19+nearest.mm*sc*.59;
 }
 function burst(x,y,when,count,big,color){
   for(let i=0;i<count;i++){
     const a=i*2.4,mag=(big?126:82)*(.48+rnd());
     marks.push({type:color&&i%2?'star':'bubble',x,y,dx:mag*cos(a),dy:mag*sin(a)-42,
       start:when,life:.4+rnd()*.45,r:2+rnd()*(big?11:6),color});
   }
 }
 function events(s,list){
   const t=s.time;
   for(const e of list){
     switch(e.type){
       case 'hit':
         tHit=t;ghostHP=e.hp+20;hpSide=e.side;
         burst(e.at.x,e.at.y,t,16,true,'#ff9e79');
         if(prefs.float)marks.push({type:'damage',side:e.side,x:s.p.x,y:s.p.y,start:t,life:.68});
         break;
       case 'deflect':
         alertText=e.kind===8?'绕到水面或海底，诱它撞壁':'游出电圈，放电后回头吃';
         alertUntil=t+1.9;burst(e.at.x,e.at.y,t,6,false,cream);break;
       case 'break':case 'pulse':{
         const electric=e.type==='pulse',color=electric?'#f1c1ff':'#ffd15c';
         burst(e.x,e.y,t,electric?14:21,true,color);
         if(electric)marks.push({type:'shock',x:e.x,y:e.y,start:t,life:.34,r:e.radius,color});
         alertText=electric?'放电结束，趁现在回头吃！':'甲壳碎了，回头吃！';
         alertUntil=t+1.52;break;
       }
       case 'sweep':
         marks.push({type:'sweep',...e,start:t,life:.28});break;
       case 'boost':burst(s.p.x,s.p.y,t,14,true,mint);break;
       case 'streak':case 'solve':
         alertText=(e.type==='streak'?e.combo+' 连吃':'吞下'+species[e.kind].name)+(e.heal?'  ·  生命 +20':'  ·  成长 +24');
         alertUntil=t+1.45;burst(s.p.x,s.p.y,t,17,true,mint);break;
       case 'safe':
         burst(s.p.x,s.p.y,t,8,false,mint);break;
       case 'eat':{
         const f=e.fish,big=e.points>=14;
         marks.push({type:'swallow',f,span:e.span,x:f.x,y:f.y,start:t,life:big?.145:.102});
         const grouped=marks.find(m=>m.type==='label'&&m.points&&t-m.start<.08);
         if(grouped){grouped.points+=e.points;grouped.label='+'+grouped.points;}
         else {
           tMouth=t;biteWeight=big?1:.73;
           burst(e.at.x,e.at.y,t,big?12:4,big,big?cream:null);
           if(prefs.float)marks.push({type:'label',label:'+'+e.points,color:cream,points:e.points,
             x:e.at.x+cos(s.p.a)*18,y:e.at.y-e.span*.24-22,start:t,life:.49});
         }
         if(big||e.combo===5){
           
           marks.push({type:'ring',x:e.at.x,y:e.at.y,start:t,life:.52,r:56+s.span*.46,color:cream});
         }
         break;
       }
       case 'grow':prevZone=zone;zone=e.stage;change=t;growthHeal=e.heal;
         burst(s.p.x,s.p.y,t,23,true,cream);break;
       case 'reverse':rev=t;break;
       case 'won':case 'lost':
         tWin=t;burst(s.p.x,s.p.y,t,38,true,e.type==='won'?cream:null);break;
     }
   }
 }
 function effects(s,t){
   marks=marks.filter(m=>t<m.start+m.life);
   const at=mouth(s.p,s.span);
   for(const m of marks){
     const v=alpha((t-m.start)/m.life),x=m.x-s.camera,y=m.y;
     c.save();c.globalAlpha=1-smooth((v-.48)*1.93);
     if(m.type==='damage'){
       const lossX=s.p.x-s.camera+m.side*(s.span*.43+64);
       const lossY=clamp(s.p.y-s.span*.26-12-44*smooth(v),119,765);
       text(lossX,lossY,'−20',33,'#ff9985','center',900,6);
     }else if(m.type==='label'){
       text(clamp(x,48,W-48),clamp(y-50*smooth(v),116,761),m.label,31,m.color,'center',900,6);
     }else if(m.type==='swallow'){
       fish(m.f,lerp(x,at.x-s.camera,smooth(v)),lerp(y,at.y,smooth(v))-sin(v*PI)*7,m.span*(1-v*.99),t);
     }else if(m.type==='sweep'){
       const r=m.radius;
       c.save();c.translate(x,y);c.rotate(m.angle);
       for(let k=0;k<3;k++){
         const size=r*(1-(1-v)*(.15*k+.13));
         arc(0,0,size,-m.sector,m.sector*2,k===0?'#ffb161':'#fff9d0aa',10*(1-v)+2);
       }
       c.restore();
     }else if(m.type==='shock'){
       arc(x,y,m.r,0,TAU,m.color,8*(1-v)+1);
       c.save();c.translate(x,y);
       for(let i=0;i<17;i++){c.rotate(TAU/17);strokeBolt(m.r*.12,m.r,19*sin(17*i),m.color,3);}
       c.restore();
     }else if(m.type==='ring'){
       c.globalAlpha*=.79;arc(x,y,Math.max(1,m.r*(1-(1-v)**3)),0,TAU,m.color,4*(1-.81*v));
     }else if(m.type==='star'){
       star(x+m.dx*v,y+m.dy*v-49*v*v,m.r*.89,m.color);
     }else bubble(x+m.dx*v,y+m.dy*v-42*v*v,m.r*(1-v*.43),1);
     c.restore();
   }
 }
 function trailOf(s,t){
   const p=s.p,L=s.span;
   if(t>nextFoam&&p.effort>.26&&!s.result){
     nextFoam=t+(p.boost?.008:.03+rnd()*.044);
     const r=L*(.4+.08*rnd());
     trail.push({x:p.x-r*cos(p.a),y:p.y-r*sin(p.a)+L*(rnd()-.5)*.13,b:t,r:rnd()*4+L*.016+1.15});
   }
   trail=trail.filter(e=>t-e.b<.72);
   for(const e of trail)bubble(e.x-s.camera,e.y-47*(t-e.b)**2,e.r,.78*(1-(t-e.b)/.72));
 }
 function player(s,t,ready){
   const x=s.p.x-s.camera,y=s.p.y,L=s.span,dt=t-tMouth;
   const flash=t-tHit;
   const a=alpha(dt/.185),u=alpha(flash/.22),inflate=sin(a*PI)*biteWeight;
   const open=dt<.117?1-alpha(dt/.117):ready?.67:.06;
   const extra=sin(u*PI);
   if(s.result==='lost'&&t-tWin>.33)return;
   c.save();
   if(s.result==='lost')c.globalAlpha=1-smooth((t-tWin)/.33);
   c.translate(x,y);c.scale(1-.14*extra,1+.09*extra);
   const r=L*.82;
   const halo=c.createRadialGradient(0,0,0,0,0,r);
   halo.addColorStop(0,'#ffc73e62');halo.addColorStop(1,'#ffe83d00');dot(0,0,r,halo);
   const glint=prefs.flash?Math.min(t-tWin,t-change,s.combo===5?dt:10):0;
   fish(s.p,0,0,L*(1+.047*inflate),t,s.stage,{open,feed:inflate,glint,blink:Math.max(.86*extra,.74*inflate)});
   if(prefs.flash && (t-change<.72||dt<.3&&s.combo===5)){
     for(let j=0;j<5;j++)star(cos(t*4+j*1.26)*L*.55,sin(t*4+j*1.26)*L*.45,7,white);
   }
   c.restore();
   if(s.p.boost){
     c.save();c.translate(x,y);c.rotate(s.p.a);
     for(let i=-2;i<=2;i++)line(-L*.3,i*L*.123,-L*(1.75-.25*Math.abs(i)),i*L*.15,'#b5fffeb5',2.6);
     arc(0,0,L*.56,-1.15,2.3,'#afffff',3.2);c.restore();
   }
   const rem=s.p.shield/2.2;
   if(rem>0&&!s.result){
     const radius=L*.646+7;
     dot(x,y,radius,'#a2fffa21');arc(x,y,radius,-PI/2,TAU*rem,'#b4fffe',4.8);
     arc(x,y,radius-6,-PI/2,TAU*rem,'#6de9ff',1.7);
     bubble(x+radius*sin(rem*TAU),y-radius*cos(rem*TAU),6.2,1);
     const [,y0]=labelPosition(s,s.p,radius+26,140);
     box(x-70,y0-18,140,36,18,'#032642d9');
     text(x,y0+1,'保护 '+(Math.ceil(s.p.shield*10-1e-6)/10).toFixed(1)+' 秒',19,mint);
   }
 }

 function heart(x,y,r){
   c.save();c.translate(x,y);c.scale(r/20,r/20);c.beginPath();
   c.moveTo(0,18);c.bezierCurveTo(-40,-7,-11,-27,0,-12);c.bezierCurveTo(11,-27,40,-7,0,18);
   c.fillStyle=grad(0,-12,0,18,'#ff9886','#ff4c51','#e62642');c.fill();c.strokeStyle='#ffe6cf';c.lineWidth=2;c.stroke();
   dot(-9,-9,3,'#fff6eb',.67);c.restore();
 }
 function hud(s,t){
   const x=32,bg='#04233fda',border='#a7ffff4d';
   box(x,27,370,66,33,bg,border,1.8);
   heart(x+35,61,20+(s.hp===20?2.5*sin(t*4):0));
   for(let i=0;i<5;i++){
     const live=s.hp/20>i;
     const l=x+69+i*34;
     box(l,50,29,20,5,live?grad(0,49,0,71,'#ffad86','#ff6159','#ec3e4f'):'#81445a');
     if(live)box(l+2,51,25,4,2,'#ffe2ad88');
     if(!live&&i<ghostHP/20&&t-tHit<.35){
       box(l,50,29*alpha(1-(t-tHit)/.35),20,4,'#ffd3b0');
     }
   }
   text(x+302,61,s.hp+' / 100',21,white);
   const str=format(s.p.mm,!!comparison);
   box(1079,27,334,66,33,bg,border,1.8);
   text(1104,61,str,str.length>10?23:26,cream,'left');
   text(1386,62,s.endless?'无尽':'/  200 米',22,white,'right',600);
   box(32,809,1536,66,33,bg,border,1.7);
   const k=s.area;
   dot(72,842,17,'#a3ffea');
   text(72,842,s.endless?'∞':k+1,21,navy);
   text(105,842,zones[k],24,white,'left');
   for(let i=0;i<9;i++){
     const xx=244+i*102;
     box(xx,835,95,14,7,'#4c7085');
     const step=s.endless?alpha(((s.g-Tide.GOAL)%Tide.LAP)/Tide.LAP*9-i):Tide.segment(s.g,i);
     if(step>0)box(xx,835,95*step,14,7,grad(0,835,0,849,'#fff596','#ffc843'));
   }
   text(1265,842,s.endless?'无尽 第 '+(s.lap+1)+' 轮':s.g+' / '+Tide.GOAL,22,cream);
   line(1360,824,1360,860,'#bfeefa51',2);
   arc(1405,841,12.5,0,TAU,'#93e3f0',2.4);line(1405,841,1405,833,white);line(1405,841,1411,845,white);
   text(1481,842,clockLabel(s.time),22);
   const comboLeft=(s.lastEat+1.8-t)/1.8;
   if(s.combo>1&&comboLeft>0){
     const b=1+.12*(1-smooth((t-s.lastEat)/.21));
     c.save();c.translate(800,63);c.scale(b,b);
     text(0,0,s.combo+' 连吃',33,cream,'center',900,6);
     box(-63,24,126,6,3,'#03244591');
     box(-63,24,126*comboLeft,6,3,'#ffdc66');c.restore();
   }
   let note='',fade=1;
   if(t<5.2 && !s.total)note=(touch?'按住屏幕拖动':'用 W A S D 游动')+'，鱼嘴碰到小鱼就能吃';
   else if(t<7.5 && s.total>0)note=touch?'点右下角冲刺躲咬，10 连吃回血':'鼠标左键冲刺躲咬，10 连吃回血';
   if(t-rev<3.8)note=s.sharkEaten?'抓到红鳍鲨了！':'超过 4 米，轮到你追红鳍鲨了！';
   if(s.retry&&t<3.3)note='从'+zones[k]+'重新出发';
   const passed=t-change;
   if(passed<3.2&&passed>=0){
     fade=smooth(passed/.22)*smooth((3.2-passed)/.52);
     note='游入'+zones[k]+'  ·  '+(growthHeal?'恢复 20 点生命':'生命已满');
   }
   if(alertUntil>t){note=alertText;fade=smooth((alertUntil-t)/.25);}
   if(note&&!s.result){
     let yy=s.p.y>610?152:750;
     const occupied=height=>badges.some(b=>Math.abs(b.cx-800)<297&&Math.abs(b.cy-height)<48);
     if(occupied(yy)){
       const other=yy===152?750:152;
       if(!occupied(other)&&Math.abs(s.p.y-other)>s.span*.55+30)yy=other;
       else yy+=yy===152?53:-53;
     }
     c.save();c.globalAlpha=fade;
     c.font='700 22px '+FONT;
     const width=c.measureText(note).width+66;
     box(800-width*.5,yy-25,width,50,25,'#052943ce','#aafcfb48',1.5);
     text(800,yy+1,note,22,passed<3.2?cream:white);c.restore();
   }
 }
 function reset(s){
   anchors=new WeakMap();comparison=null;
   zone=prevZone=s.area;alertUntil=0;change=tMouth=tHit=tWin=rev=-10;
   marks=[];trail=[];ghostHP=0;nextFoam=0;
 }
 function begin(){
    c.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);
    c.globalAlpha=1;c.lineJoin='round';c.lineCap='round';c.shadowBlur=0;
 }
 function home(t){
   begin();c.drawImage(images.title,0,0,W,H);motes(t,0,true);
   fill(0,593,W,307,grad(0,593,0,900,'#01253c00','#01294450','#021633ba'));
 }
 function game(s,endAge=0){
    begin();const t=s.time+endAge;
    const strike=1-smooth((t-tHit)/.11),hit=prefs.shake?strike:0;
    c.save();
    if(hit>0)c.translate(hit*hpSide*3,hit*2*cos(t*240));
    worldBack(s,t);
    const scale=s.scale;
    c.save();
    if(s.result==='won'){
      const u=1-.42*smooth(endAge/1.22);
      c.translate(W/2,H/2);c.scale(u,u);c.translate(-W/2,-H/2);
    }
    if(!s.result)for(const f of s.fish)currentField(f,f.x-s.camera,f.y,f.mm*scale,s,t);
    for(const f of s.fish){
      const l=f.mm*scale;if(!s.isVisible(f,l*.78))continue;
      const x=f.x-s.camera;
      c.save();
      if(f.state==='retreat'&&s.p.shield>0)c.globalAlpha=.79;
      if(f.kind===4&&f.state==='hunt')c.globalAlpha=.29;
      fish(f,x,f.y,l,t,0,{fear:f.kind===6&&s.p.mm>f.mm});
      if(f.state==='hunt'||f.state==='tell'){
        c.globalAlpha=1;const r=l*.30;
        star(x+cos(f.a)*r,f.y+sin(f.a)*r,5.8,'#ff7658');
      }
      c.restore();
    }
    badges.length=0;
    if(!s.result)for(const f of s.fish)if(Tide.active(f)||Tide.special(f.kind))warning(f,f.x-s.camera,f.y,f.mm*scale,s,t);
    const ready=!s.result&&tracker(s,t);
    trailOf(s,t);player(s,t,ready);effects(s,t);c.restore();foreground(s,t);c.restore();
    if(prefs.flash&&t-tHit<.36){
      c.globalAlpha=1-alpha((t-tHit)/.36);
      fill(0,0,W,H,hpSide===-1?grad(0,0,510,0,'#ff4a4ab7','#fa445000'):grad(W,0,W-510,0,'#ff4a4ab7','#fa445000'));
      c.globalAlpha=1;
    }
    if(s.hp===20){
      c.strokeStyle='#ff636da9';c.lineWidth=5;c.strokeRect(0,0,W,H);
    }
    if(!s.result||endAge<.32)hud(s,t);
    if(s.result==='won'&&endAge>0){
      c.save();c.globalAlpha=smooth((endAge-.49)/1.15);
      c.drawImage(images.victory,0,0,W,H);c.restore();
      motes(t,0,true);
    }
 }
 return {game,home,events,reset};
}
function clockLabel(t){
  return String(Math.floor(t/60)).padStart(2,'0')+':'+String(Math.floor(t%60)).padStart(2,'0');
}
