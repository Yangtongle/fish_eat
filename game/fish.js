'use strict';
// The origin of each fish is its mouth hinge. All poses share a scale of 100 body units.
const fishPainter = c => {
  const {sin,cos,PI}=Math;
  const grad=(x,y,u,v,...palette)=>{
    const g=c.createLinearGradient(x,y,u,v);
    palette.forEach((p,i)=>g.addColorStop(i/(palette.length-1),p));return g;
  };
  function shape(fill,points,line,width=1) {
    c.beginPath();c.moveTo(...points[0]);
    for(let i=1;i<points.length;i++){
      const q=points[i];
      if(q.length===2)c.lineTo(...q);
      else if(q.length===4)c.quadraticCurveTo(...q);
      else c.bezierCurveTo(...q);
    }
    if(fill){c.closePath();c.fillStyle=fill;c.fill();}
    if(line){c.lineWidth=width;c.strokeStyle=line;c.stroke();}
  }
  function stroke(color,w,...ps){shape(null,ps,color,w);}
  function dot(x,y,r,color,h=r){
    c.fillStyle=color;c.beginPath();c.ellipse(x,y,r,h,0,0,2*PI);c.fill();
  }
  function shine(x,y,r,cc){
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,cc);g.addColorStop(1,cc.slice(0,7)+'00');dot(x,y,r,g);
  }
  function eye(x,y,r,blink=0,anger=false){
    c.save();c.translate(x,y);c.scale(r,r*Math.max(.06,1-blink));
    dot(0,0,1.11,'#192440');dot(0,0,1,'#fffdf1');
    dot(.2,0,.805,grad(.23,-.8,.2,.83,'#092345','#103559','#20cac8'));
    dot(.27,-.07,.59,'#04142b');dot(.46,-.39,.25,'white');dot(-.09,.28,.115,'#d3fcff');
    c.restore();
    if(anger)stroke('#081c41',r*.36,[x-r*1.2,y-r*1.31],[x+r*.87,y-.21*r]);
  }
  function hero(p,open,feed,blink,stage,swim,t,bend,brake,glint){
    const tail=sin(p-1.63)*swim, waist=sin(p-.82)*swim, wave=sin(p-2.47)*swim;
    const adult=Math.min(1,stage/4),ext=stage>=1?2+adult*6:0,flame=stage>=3;
    const top=grad(-76,-28,-68,6,'#fff5a0','#ffb70e','#fe7013','#c53a1e');
    // Paired crescent lobes flex at the peduncle, with a later wave at their tips.
    c.save();c.translate(-63,3*tail+11*bend);c.rotate(.18*tail-.47*bend);c.scale(1-.064*tail*tail,1);
    for(let side of [-1,1]){
      c.save();c.scale(1,side);
      const dy=wave*side*6+ext;
      shape(top,[[7,-6],[-8,-1,-19,-32-dy,-40-ext,-22-dy],[-22-ext,-21-dy,-28,0,-10,1],[8,3]],'#fca035',.64);
      stroke('#fff19b',1.07,[4,-4],[-15,-4,-21,-30-dy,-40-ext,-22-dy]);
      for(let j=0;j<3;j++)stroke('#ffc348',.83,[-3,0],[-16,-2,-24,-24-dy+3*j,-36-ext+j*4,-22-dy+2*j]);
      if(flame){
        stroke('#ffdc57',1.35,[-5,-6],[-28,-28-dy,-46,-9,-53,-27-5*side*tail]);
        shine(-53,-27-5*side*tail,6,'#ffdf67de');dot(-53,-27-5*side*tail,1.45,'#fffab2');
      }
      c.restore();
    }
    c.restore();
    for(const side of [-1,1]){
      c.save();c.translate(-29,side*9);c.scale(1,-side);
      const far=stage>1?10*adult:0;
      const dy=2*waist*side+far-5*side*bend;
      shape(grad(-32,-32,-20,3,'#fff888','#ffbb0d','#fa7111','#bf321c'),
        [[6,-6],[-8,-19,-10,-31-dy,-38-far,-30-dy],[-23,-26-dy,-27,-9,-33,-4],[-16,1],[5,4]]);
      stroke('#fffbb0',1.22,[5,-6],[-9,-21,-14,-32-dy,-38-far,-30-dy]);
      for(let i=0;i<4;i++)stroke('#ffda50',.77,[-4-i*3,-5],[-12-i*2,-19,-22-i*1.5,-27-dy+i*2,-33-far+i*3,-29-dy+i*2]);
      c.restore();
    }
    const u=3.25*tail+12*bend,v=1.39*waist+3.5*bend;
    c.save();c.scale(1-.046*feed,1+.088*feed);
    shape(grad(-30,-22,-30,20,'#fff464','#ffaf09','#ff7810','#f14812','#ffad43'),
      [[0,1],[-.8,-8,-10,-21,-24,-21.5],[-44,-24+v,-49,-7+u,-67,-5+u],[-72,-2+u,-72,4+u,-65,5+u],
       [-49,5+u,-48,20+v,-28,20],[-12,21,-3,12,0,1]],'#ffd064',.74);
    c.save();c.clip();
    shape(grad(-27,-1,-27,21,'#fffddb','#ffefb8','#ffc077'),[[-71,1+u],[-49,19,-22,-3,0,0],[6,17,-22,29,-63,24]]);
    stroke('#fff8ae',1.51,[-57,-8+u],[-41,-18+v,-26,-28,-10,-14]);
    for(let i=0;i<9;i++)stroke('#ffffbf68',.74,[-60+i*4,-7+sin(i)*3+u],[-61+i*4,-5+sin(i)*3+u,-59+i*4,-4+sin(i)*3+u]);
    c.restore();
    stroke('#d95a19',.95,[-28,-10],[-33,-2,-31,7,-25,9]);
    c.save();c.translate(-27,6);c.rotate(.17*sin(p-.65)-.65*brake);
    shape(grad(-3,0,-8,14,'#cc4517','#fe8926','#ffd64d'),[[-1,0],[-6,4,-16,3,-20-ext,12+ext*.3],[-7,15+ext*.25,1,10,-1,0]],'#fff67b',.52);
    c.restore();
    if(flame)stroke('#fff69c',1.52,[-59,u],[-46,1,-34,-6]);
    for(let i=0;i<3;i++){
      let xx=-56+i*9.5,yy=u*(.8-i*.26)-1.4*i;
      const light=glint?Math.max(0,1-Math.abs((glint-.11*(2-i))-.16)*6):0;
      shine(xx,yy,6.3+adult*3+light*14,'#ffed73da');dot(xx,yy,3.36+i*.33+light*1.5,'#fffdf1');
    }
    if(stage>=5){
      const end=stage>=7?'#affff5':'#fff395';
      for(let i=0;i<Math.min(4,stage-4);i++){
        const x=-27-i*5;
        stroke(end,1.14,[x,-17+i*.84],[x-6,-11,x-5,-9,x-3,-7]);
      }
      if(stage>=7)stroke('#feffca',1.4,[-30,8],[-22,13,-12,9,-8,9]);
    }
    eye(-14.4,-6.68,7.2,blink);
    dot(-21,1.8,3.2,'#ff764eaa',1.52);
    shape('#74212c',[[-10,1.2],[-6,4,-1,2,0,.6],[1+3*open,6+7*open,-6.5,9+8.1*open,-10,1.2]]);
    shape('#ff746b',[[-8,3.4+open*3],[-2,3+open*2,-2,4+open*4],[-4,7+open*4,-7,4+open*5,-8,3.4+open*3]]);
    stroke('#902913',1.07,[-10.1,1.3],[-7,3.5,-3,3,.45,.6]);
    c.restore();
  }
  function shark(p,op,alarm,blink){
    const q=3*sin(p-1.6);
    c.save();c.translate(-79,q);c.rotate(.22*sin(p-2.2));
    shape(grad(-9,-18,-9,10,'#63bdff','#204e97','#081e50'),[[5,-2],[-10,-14,-20,-19,-22,-18],[-12,-5,-13,1,-19,14],[-8,11,1,5,6,2]],'#74a7dd',.47);
    c.restore();
    shape(grad(-44,-24,-47,-9,'#4488cc','#0d346e'),[[-32,-9],[-38,-23,-47,-29,-60,-32],[-53,-23,-54,-17,-57,-11]]);
    shape('#ff5947',[[-60,-32],[-47,-30,-42,-26,-39,-22],[-46,-25,-49,-23,-55,-22],[-57,-28]]);
    stroke('#ffa888',.82,[-60,-32],[-45,-29,-39,-23]);
    shape('#0a326c',[[-49,11],[-57,20,-64,23,-68,22],[-61,15,-62,9,-60,8]]);
    shape(grad(-40,-15,-38,17,'#64b9fd','#2364b3','#0c3977','#042657','#0c7194'),
      [[.1,-1.8],[-14,-10,-27,-16,-45,-15],[-62,-16,-69,-5+q,-82,-3+q],[-87,3+q,-84,3+q,-80,4+q],
       [-66,5+q,-61,14,-34,15],[-15,16,-12,12,-5,5],[-1,3,.1,-1.8]],'#609ada',.6);
    c.save();c.clip();
    shape(grad(-42,1,-42,16,'#fffbe8','#c9e5ef','#7c9ecd'),[[4,-3],[-17,2,-27,0,-49,6],[-58,8,-74,3+q,-85,3+q],[-72,14,-31,22,-10,17],[6,6]]);
    stroke('#c6fbff',1.4,[-82,-2+q],[-66,-4+q,-62,-17,-42,-14],[-24,-12,-14,-8,-3,-2]);
    c.restore();
    const jaw=3.8+op*8.2;
    shape('#541334',[[-27,1],[-16,3,-6,1,.3,-.9],[-4,4,-10,jaw+2,-14,jaw+2],[-21,jaw+2,-26,6,-27,1]]);
    shape('#cce6f3',[[-32,7],[-24,9,-16,jaw+6,-7,jaw-1],[-2,jaw-5,-4,jaw+2,-9,jaw+3],[-21,jaw+9,-26,14,-33,13]]);
    for(let j=0;j<7;j++){
      let x=-24+3.12*j,y=1.55-(j/6)**2;
      shape('#fffef3',[[x,y],[x+2.7,y],[x+1.6,y+1.95+op*1.5]]);
    }
    for(let j=0;j<4;j++){
      let x=-20+j*3,y=jaw+1-.17*(j-1)**2;
      shape('#fffce4',[[x,y],[x+2,y],[x+1.5,y-1.2-1.2*op]]);
    }
    eye(-18.4,-5.15,alarm?4.6:3.86,blink,!alarm);
    if(alarm)stroke('#031940',.96,[-24,-9],[-19,-13,-16,-10]);
    shape('#ffc2ad',[[-36,1],[-27,-11],[-30.4,-4],[-29,-5]]);
    stroke('#ffb59b',1,[-34,-8],[-28,-2]);
    for(let x of [-38,-42,-46])stroke('#091f4a',1.13,[x,-5],[x-3,-2,x-1,4,x+1,5]);
    c.save();c.translate(-42,5);c.rotate(.19*sin(p));
    shape(grad(-10,0,-12,17,'#215eb1','#061b47'),[[0,0],[-4,8,-17,17,-31,16],[-17,8,-14,0,-13,0]]);
    c.restore();
  }

  const looks=[
    ['#ffe339','#7ba9c8','#fffdf8','#ffd22c','#ffed6a'],
    ['#fff68c','#0cbfaa','#127a9b','#fbdb30','#efffee'],
    ['#f1eaff','#a58dec','#675acd','#513799','#f4f6ff'],
    ['#d3fbff','#2264a9','#073765','#f5474a','#e0f4ff'],
    ['#dba1f4','#80379e','#472063','#b763d3','#ffe2ef'],
    ['#53dbef','#174e8b','#071534','#1ebccc','#72fff2']
  ];
  function wild(k,p,op,blink,warn,t,detail,id){
    let [rim,main,shadow,fin,cream]=looks[k];
    if(k===4){main=['#80379e','#643788','#844289'][id%3];fin=['#b763d3','#9363df','#dc73b5'][id%3];}
    if(k===5){main=['#174e8b','#1b465d','#272c6e'][id%3];cream=['#72fff2','#87ffd0','#83dcff'][id%3];}
    const h=Tide.species[k].height*100,u=sin(p-1.42)*Math.min(3,h*.16),v=sin(p-2.52);
    const spindle=k===3||k===0;
    const round=k===1||k===2;
    const giant=k===5;
    const tailX=spindle?-77:round?-72:-76;
    const tailWide=spindle?17:round?16:21;
    c.save();c.translate(tailX,u);c.rotate(v*.23);
    const tg=grad(-26,-20,-10,16,rim,fin,main);
    if(round||k===4){
      shape(tg,[[6,-4],[-2,-6,-19,-26,-25,-tailWide],[-30,-8,-30,9,-25,tailWide],[-14,17,0,6,6,3]],rim,.67);
      if(detail)for(let i=-2;i<=2;i++)stroke(cream,.55,[-4,0],[-17,i*5,-25,i*7]);
    }else{
      shape(tg,[[6,-3],[-1,-8,-20,-tailWide,-28,-tailWide-2],[-16,-5,-17,5,-27,tailWide+1],[-19,tailWide,-5,8,6,4]],rim,.66);
      if(giant){stroke(cream,1.05,[-3,-3],[-17,-12,-21,-14]);stroke(cream,1.05,[-3,4],[-18,14,-23,15]);}
    }
    c.restore();
    for(const sign of [-1,1]){
      c.save();c.scale(1,sign);
      if(k===1)shape(fin,[[-14,-12],[-25,-38,-49,-37,-59,-22],[-69,-15,-67,-4,-65,-3]],rim,.62);
      if(k===2){
        shape(grad(-46,-48,-37,-12,'#f6efff','#b6b4ff','#5344b8'),
        [[-16,-9],[-26,-23,-46,-46,-84,-53+v*4],[-61,-43,-58,-25,-70,-5]],'#e2e8ff',1.25);
        stroke('#e5f1ff',.8,[-27,-9],[-26,-47,-59,-46,-78,-50+v*4]);
      }
      if(k===3){
        shape(grad(-46,-16,-46,-7,'#fd6653','#9b2041'),[[-26,-8],[-39,-18,-51,-19],[-47,-13,-57,-7]]);
        shape(fin,[[-64,-4],[-71,-8],[-80,-10],[-71,-4]]);
      }
      if(k===4){
        shape(grad(-46,-28,-38,-8,'#e998ea','#822dab'),[[-15,-12],[-27,-26,-46,-28,-67,-21],[-63,-20,-68,-10,-67,-6]]);
        if(detail)for(let i=0;i<6;i++)stroke('#f095d8',.92,[-26-i*5,-15],[-38-i*5,-23]);
      }
      if(giant){
        shape(grad(-33,-33,-41,-14,'#50ebeb','#176393','#072547'),[[-21,-9],[-28,-29,-45,-37,-71,-33],[-62,-29,-71,-24,-74,-21],[-59,-23,-56,-11,-48,-9]],'#6adce5',.67);
        for(let i=0;i<4;i++)stroke('#70f0ec',.8,[-34-3*i,-12],[-42-3*i,-27,-45-6*i,-32,-55-5*i,-32]);
      }
      if(!k)shape('#fff2b1',[[-45,-7],[-62,-12],[-58,-3]]);
      c.restore();
    }
    const shade=grad(-43,-h,-40,h,rim,main,shadow,spindle?'#defbff':giant?'#205389':rim);
    const profile=[
      [[0,-2],[-13,-12,-37,-12,-78,u-2],[-83,u+1],[-50,6,-27,18,-5,4]],
      [[-.8,0],[-13,-4,-10,-29,-37,-29],[-58,-29,-61,-9,-76,u],[-61,7,-58,29,-39,29],[-16,30,-10,6,-.8,3]],
      [[0,-2],[-18,-21,-31,-28,-48,-22],[-67,-18,-66,-4,-77,u],[-64,6,-61,21,-40,24],[-19,26,-8,9,0,-2]],
      [[0,-2],[-23,-16,-45,-15,-79,u-3],[-82,u+3],[-51,12,-16,14,-1,4]],
      [[0,-1],[-10,-18,-17,-24,-43,-22],[-65,-20,-64,-6,-80,u-5],[-83,u+6],[-61,7,-61,22,-25,21],[-9,21,-3,15,1,5]],
      [[0,0],[-4,-20,-21,-27,-42,-22],[-66,-16,-59,-6,-79,u-4],[-82,u+4],[-60,3,-51,22,-28,22],[-10,23,-4,16,0,5]]
    ][k];
    shape(shade,profile,spindle?cream:rim,1.2);c.save();c.clip();
    if(spindle){
      shape('#f2fdff',[[-80,1+u],[-39,-3,-5,-5,5,-2],[-1,20,-50,15,-53,8]]);
      if(k===0)stroke('#ffe331',4,[-76,-2+u],[-48,-4,-30,-13,-9,-5]);
      else for(let i=0;i<6;i++){
        const x=-25-7*i;
        shape(main,[[x,-6],[x-2,1],[x-7,-5]]);
      }
    }
    if(round){
      for(let i=0;i<3;i++){
        let x=-23-i*16;
        stroke(k===1?'#f9ffea':'#5144ae',7,[x-1,-30],[x-16,-14,x+5,9,x-9,29]);
        if(k===2)stroke('#f5eeff',1.4,[x-4,-31],[x-19,-13,x+1,9,x-11,29]);
      }
    }
    if(k===4){
      for(let i=0;i<17;i++)dot(-24-i%6*8+3*sin(i),-12+Math.floor(i/6)*10+3*sin(i*6.81),1.9+sin(i*1.33),'#e699dbad');
    }
    if(giant){
      for(let i=0;i<3;i++)stroke(warn?'#ff8063':'#35fbf5',1.55,[-27-5*i,-9],[-33-5*i,0],[-26-5*i,9]);
      for(let i=0;i<7;i++){const x=-72+i*5,y=-3-i*1.5;shine(x,y,3.6,'#3cfcfbdd');dot(x,y,1.2,cream);}
    }
    c.restore();
    if(giant){
      for(let i=0;i<3;i++){
        const x=-15-i*16,y=-26-i*3-3*(id%3)+3*sin(p+i*1.37);
        stroke(cream,1,[-10-i*4,-17],[-6-i*4,-35,x+9,y+2,x,y]);
        shine(x,y,7,warn?'#ff746ad9':'#2dfbfbd9');dot(x,y,1.6,warn?'#ffd4c9':'#d5fffc');
        stroke('#43dddf',.84,[-8-i*3,15],[-1-i*5,25,x-3,35-u,x-6,-y]);
      }
    }
    if(round||k===4){
      c.save();c.translate(-27,6);c.rotate(.22*sin(p-.84));
      shape(grad(0,0,-18,0,main,fin),[[0,-1],[-7,-2,-21,-4,-21,5],[-21,13,-5,8,0,-1]],rim,.66);c.restore();
    }
    eye(k===0?-10:k===3?-16:-14,spindle?-3:-6,k===0?4.84:k===3?5.3:7.12,blink,warn);
    if(op>.06||k>=3){
      const z=(k<3?0:2.3)+op*7.1;
      shape('#4e1036',[[-20,1],[-6,2,1,0],[0,4+z,-12,5+z,-20,1]]);
      if(k>=3||warn)for(let i=0;i<4;i++){
        const x=-16+4*i;
        shape('#fffee4',[[x,.94],[x+3,1],[x+1,2.3+.4*z]]);
      }
      stroke(k===4?'#f5a5d8':cream,1.38,[-21,1],[-9,7+z,2,4+z,1,z*.55]);
    }else stroke('#492f4c',1.2,[-5,1],[-1,3,1,.1]);
  }
  // Cracked armour and spent electricity change the silhouette as well as the colour.
  function puffer(f,p,op,blink,warn){
    const bare=f.state==='open',u=sin(p)*3;
    const edge=bare?'#a4fff1':'#ffdb77';
    shape(grad(-88,-20,-88,20,'#fff291','#ed9f38','#ac5a31'),
      [[-65,-3],[-82,-1,-86,-18+u,-98,-13+u],[-103,1+u,-97,11+u,-97,15+u],[-84,9+u,-78,4,-65,4]],edge,1);
    for(let j=-1;j<=1;j++)stroke('#ffd876',.8,[-72,0],[-87,j*7+u,-98,j*11+u]);
    c.save();c.translate(-40,0);c.scale(1,bare?.81:1+.04*sin(p));
    if(!bare)for(let i=1;i<12;i++){
      if(i===6)continue;
      const a=i*PI/6;
      c.save();c.translate(34*cos(a),25*sin(a));c.rotate(Math.atan2(32*sin(a),25*cos(a)));
      shape(grad(0,-4,0,4,'#fff5ac','#c59c53','#562c29'),[[-4,-6],[13+2*sin(p+i),0],[-4,6]],edge,.7);
      c.restore();
    }
    dot(0,0,39,grad(0,-27,0,30,bare?'#91fff0':'#ffe895',bare?'#26b598':'#e99a41','#97442e','#ffe6a7'),29);
    dot(3,13,31,'#fff4cb',14);
    if(!bare){
      const armor=grad(0,-30,0,17,'#e7f3ff','#66859a','#27394c','#162737');
      shape(armor,[[21,-23],[-3,-39,-37,-25,-39,-6],[-41,11,-31,21,-19,24],[-4,20,15,6,21,-23]],edge,1.4);
      for(let i=0;i<3;i++){
        const x=8-i*13;
        stroke('#162331',4,[x,-23],[x-8,-7],[x-2,7]);
        stroke('#9cafba',1.2,[x-.9,-23],[x-9,-7],[x-2.9,7]);
        dot(x-2,-15,1.7,edge);
      }
      stroke('#fffbd4',1.2,[-32,-14],[-19,-30,5,-30,19,-22]);
    }else{
      for(let i=0;i<8;i++)dot(-27+i%4*9,-14+Math.floor(i/4)*10+3*cos(i),2.5,'#d3fff4');
    }
    c.save();c.translate(0,7);c.rotate(-.25+.26*sin(p));
    shape(grad(0,0,-20,10,'#ffd079','#f49335','#c35632'),[[3,0],[-9,-6,-16,-3,-20,7],[-5,14,1,10,3,0]],'#ffdf98',.9);c.restore();
    eye(25,-6,7.2,blink,warn);
    shape('#551f2f',[[27,4],[34,5,40,2],[40,6+op*8,33,10+op*5,27,4]],'#ffcb77',1);
    shape('#fff9ed',[[34,4],[39,3],[38,6+op],[34,6+op]]);
    c.restore();
  }
  function ray(f,p,op,blink,warn,t){
    const open=f.state==='open',wing=sin(p-1.6),arc=cos(p-.7)*4;
    const rim=open?'#91ffe1':warn?'#fff983':'#f9baff';
    const veil=open?'#5093be':warn?'#8632db':'#5439c3';
    stroke('#140d4e',4,[-46,0],[-87,arc,-81,-9+wing*7,-111,wing*8]);
    stroke(rim,1.37,[-46,0],[-87,arc,-81,-9+wing*7,-111,wing*8]);
    for(const k of [-1,1]){
      c.save();c.scale(1,k);
      const high=(open?29:48)+5*wing*k;
      shape(grad(-25,-high,-46,-2,rim,veil,'#24134e'),[[-9,-6],[-23,-17,-39,-high,-77,-high],
        [-60,-high+15,-71,-22,-57,0],[-16,4]],rim,1.1);
      for(let i=0;i<3;i++){
        const x=-28-i*9;
        stroke('#e9dbff77',.79,[x,-10],[x-5,-20,-54-i*4,-high+8]);
      }
      if(!open){
        stroke(warn?'#fffed1':'#6cefff',2.2,[-29,-9],[-46,-high*.54],[-45,-high*.36],[-62,-high*.78]);
        for(let j=0;j<3;j++)dot(-60+7*j,-high*.56+j*3,1.52,rim);
      }
      c.restore();
    }
    shape(grad(-40,-20,-40,19,rim,veil,'#230959','#b88bdf'),
      [[1,0],[-6,-13,-22,-22,-39,-16],[-49,-11,-53,-7,-70,arc],[-50,6,-48,13,-28,17],[-12,17,-4,6,1,0]],rim,.76);
    if(!open){
      stroke('#fff786',2.7,[-40,-11],[-29,-11],[-37,-2],[-28,-3],[-46,12],[-40,3],[-49,4],[-40,-11]);
      if(warn)shine(-39,0,21,'#ffe35bc7');
    }
    eye(-14,-4.8,5.9,blink,warn);stroke('#ffdcff',1.28,[-12,4],[-7,8,-3,5,0,2]);
  }
  function marlin(p,op,blink,warn,rise){
    const q=sin(p-1.42)*2.9;
    const hot=rise>0?'#fff49c':warn?'#ff7556':'#78efff';
    c.save();c.translate(-78,q);c.rotate(.34*sin(p-2));
    shape(grad(-6,-20,-6,20,'#ffe27b','#0482b0','#272d7d','#ffe27b'),[[3,-2],[-7,-2,-15,-21,-24,-23],[-16,-6,-17,6,-24,23],[-16,19,-5,3,3,2]],hot,.91);
    c.restore();
    c.save();c.scale(1,1+rise*.25);
    const sail=rise>0?grad(-50,-35,-32,-4,'#fff59e','#ff912f','#a93734'):grad(-50,-35,-32,-4,'#6beeea','#226ebd','#162867');
    shape(sail,
      [[-25,-6],[-32,-28,-48,-37,-65,-34],[-50,-24,-66,-16,-72,-3]],hot,.84);
    for(let i=0;i<6;i++){
      const x=-33-i*5.3;
      stroke(rise>0?'#fff8ba':i%2?'#ffe4a4':'#8ff9ee',.9,[x,-6],[x+4,-12-i,-36-i*4,-23-i*1.63]);
    }
    c.restore();
    shape('#036082',[[-44,9],[-54,17,-68,18],[-60,11,-57,4]]);
    shape(grad(-40,-13,-37,12,'#7ffff9','#12719e','#122754','#6ecfe0','#fffada'),
      [[1,-1],[-21,-2],[-35,-19,-54,-14,-80,-3+q],[-83,2+q],[-56,9,-37,19,-20,3],[1,-1]],hot,.7);
    for(let i=0;i<6;i++){
      const x=-40-5*i;stroke('#ffe579',1.57,[x,-9+i*.81],[x+3,-1+i*.17]);
    }
    stroke('#fff',1.25,[-10,-1],[-1,-1]);
    stroke(hot,1.6,[-79,q],[-63,-2,-48,-2,-32,2]);
    eye(-25,-4.3,4.3,blink,warn);
    shape('#551232',[[-28,1],[-15,1],[-20,5+op*5,-26,6+op*3,-28,1]]);
    shape('#2876ac',[[-32,4],[-43,8,-53,18,-55,19],[-50,13,-42,3,-32,4]],'#e2f4ff',.54);
  }
  function eel(p,op,blink,warn){
    const crest=warn?'#ff796f':'#a0ff8a';
    const body=grad(0,-13,0,14,'#5ceac9','#0d706d','#073854','#101332','#46ae9c');
    const wave=i=>sin(p*1.06-i*.48)*Math.pow(i/20,1.5)*12;
    const spine=[],back=[],ridge=[];
    for(let i=0;i<=20;i++){
      const x=-14-i*4.48,y=wave(i),h=10.7*(1-(i/21)**2);
      spine.push([x,y-h]);back.unshift([x,y+h]);
      ridge.push([x,y-h-(i%2?6:2)*(1-i/24)]);
    }
    shape(grad(-20,-18,-20,0,crest,'#215673'),[...ridge,...spine.slice().reverse()],crest,.7);
    shape(body,[...spine,...back],crest,.87);
    for(let j=2;j<19;j++){
      const a=sin(j*2.3),x=-14-j*4.48,y=wave(j);
      dot(x,y+a*3.5,2.25-j*.083,crest);
      if(j<15)dot(x+2,y+4.2,.89,'#adffd3');
    }
    const jaw=4+7*op;
    shape(body,[[0,0],[-3,-13,-19,-16,-27,-7],[-31,6,-23,13,-13,11],[-3,10,0,4,0,0]],crest,.6);
    shape('#461832',[[-19,1],[-4,0,1,-1],[0,jaw,-14,jaw+5,-19,1]]);
    for(let i=0;i<5;i++){const x=-17+i*3.43;shape('#efffe2',[[x,.9],[x+3,.6],[x+1,4+2*op]]);}
    eye(-10,-5.5,4.75,blink,true);
  }
  function leviathan(p,op,blink,warn,t,whip){
    const q=sin(p-1.2)*3.7+whip*8,gold=warn?'#ff8471':'#ffdc84';
    c.save();c.translate(-77,q);c.rotate(.25*sin(p-2)-whip*.84);
    for(const k of [-1,1]){
      c.save();c.scale(1,k);
      shape(grad(-10,-29,-10,1,gold,'#326499','#0c264e'),[[6,3],[-1,-6,-9,-22,-26,-25],
        [-17,-17,-27,-9,-10,-1],[5,4]],'#8cdefe',.56);c.restore();
    }
    c.restore();
    shape(grad(-25,-39,-43,-13,gold,'#144576','#04234f'),
      [[-23,-18],[-30,-37,-44,-39,-59,-36],[-44,-28,-57,-22,-66,-9]],gold,.68);
    shape(grad(-28,-25,-26,24,'#4988b5','#143675','#091745','#0e3263','#88b5ca'),
      [[-2,-3],[0,-18,-12,-26,-31,-24],[-52,-24,-58,-6+q,-80,-4+q],[-85,1+q,-83,3+q,-78,4+q],
      [-59,4+q,-52,20,-29,22],[-11,23,2,14,-2,-3]],'#a3ecff',.88);
    c.save();c.clip();
    shape('#c7e5eb',[[-84,q],[-62,-1,-51,12,-30,4],[-22,-1,-15,3,0,-2],[7,24,-28,34,-56,21]]);
    for(let i=0;i<4;i++){
      const x=-28-5*i;
      stroke(gold,1.4,[x,-23],[x-13,-14,x-9,-10,x-4,-4]);
    }
    for(let i=0;i<5;i++)dot(-49-i*5,-5+i*.68+q*.57,1.55-i*.17,'#a9ffff');
    c.restore();
    for(let j=0;j<4;j++){
      const x=-8-j*5;stroke('#7188a1',.97,[x,5],[x-3,12,x+1,17,x+5,18]);
    }
    const y=5+op*12;
    shape('#3d1239',[[-32,2],[-21,7,-6,2,1,-1],[4,y,-19,y+6,-32,2]],gold,.8);
    shape('#bc5471',[[-22,5+op*5],[-14,y-7,-3,y-9,-4,y-6],[-8,y,-15,y,-22,5+op*5]]);
    for(let i=0;i<7;i++){const x=-25+i*3.55;shape('#fffbe3',[[x,3],[x+3,2.7],[x+2,5+op*3]]);}
    shape('#d2f3fa',[[-35,6],[-23,14+op*11,-4,13+op*11,0,5+op*9],[-4,21+op*8,-28,25+op*4,-35,6]],'#7cb0c1',.6);
    c.save();c.translate(-34,6);c.rotate(.12*sin(p));
    shape(grad(0,4,-24,19,'#416698','#08183a'),[[5,-4],[0,11,-20,27,-40,24],[-23,15,-20,0,5,-4]],gold,.77);c.restore();
    eye(-15,-7.3,5.2,blink,true);
    stroke(gold,1.9,[-24,-13],[-15,-17,-7,-13,-2,-9]);
  }
  function stardust(p,blink){
    const q=sin(p)*3;
    shape(grad(-77,-15,-77,14,'#fff2b1','#f287a0','#632d86'),[[-64,0],[-96,-18+q],[-89,q],[-96,18+q]],'#fff0c8',1);
    shape(grad(0,-16,0,15,'#ffc8e7','#e572a5','#8c3d84','#ffccd6'),
       [[0,0],[-18,-20,-43,-18,-76,q],[-42,20,-12,17,0,0]],'#fff2cb',1.4);
    stroke('#ffe478',1.8,[-72,q],[-48,-3,-36,5,-18,0]);
    shine(-40,-3,11,'#fffca3da');
    shape('#fff7af',[[-40,-11],[-37,-5],[-30,-3],[-38,-1],[-40,6],[-43,-1],[-49,-3],[-43,-5]]);
    eye(-12,-3.8,5.7,blink);
  }
  return function fish(f,x,y,length,t,stage=0,action={}){
    c.save();c.translate(x,y);c.rotate(f.a);
    c.scale(length/100,length/100*(cos(f.a)<0?-1:1));
    c.translate(41.5,0);c.lineJoin='round';c.lineCap='round';
    const act=f.state==='bite'||f.state==='tell';
    const bite=f.state==='bite'?.85:f.state==='tell'?Math.min(1,(f.warning-f.timer)*5):0;
    const blink=action.blink||Math.max(0,1-Math.abs((t+(f.id||0)*.31)%4.86-3.77)*16);
    if(f.kind===7) hero(f.tail,action.open||0,action.feed||0,blink,stage,.34+.66*f.effort,t,(f.bend||0)*(cos(f.a)<0?-1:1),f.brake||0,action.glint);
    else if(f.kind===6)shark(f.tail,Math.max(.19,bite,action.fear?.62:0),!!action.fear,blink);
    else if(f.kind===8)puffer(f,f.tail,bite,blink,act);
    else if(f.kind===9)ray(f,f.tail,bite,blink,act,t);
    else if(f.kind===10)marlin(f.tail,bite,blink,act,f.state==='tell'?Math.min(1,.2+(f.warning-f.timer)*6):0);
    else if(f.kind===11)eel(f.tail,bite,blink,act);
    else if(f.kind===12){
      const swing=f.state==='sweep'?sin(Math.PI*(1.47*(1-f.timer/f.warning))):
        f.state==='coast'&&f.sweepRadius?-Math.max(0,(f.timer-.44)/.18):0;
      leviathan(f.tail,bite,blink,act||f.state==='sweep',t,swing);
    }
    else if(f.kind===13)stardust(f.tail,blink);
    else wild(f.kind,f.tail,bite,blink,act,t,length>65,f.id||0);
    c.restore();
  };
};
