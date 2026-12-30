// 海上车票。上车无需读说明，沿途只在下一步会变时抬起小票。想去哪一站时再展开整线。
(function(){
  'use strict';
  const P=window.PP,T=P.TIDEWAY,A=P.AIRWAYS,R=P.TIDE_RIDE;
  const {max,min,PI,cos,sin,round,abs}=Math;
  const ink='#23394a',blue='#375a70',red='#aa4837',milk='#fbf8ef',muted='#516a77';
  const title=st=>A.name(st.island);
  function line(g,c,t,...a){
    g.beginPath();g.moveTo(...a[0]);for(let i=1;i<a.length;i++)g.lineTo(...a[i]);
    g.lineWidth=t;g.strokeStyle=c;g.stroke();
  }
  function oval(g,x,y,r,fill,stroke,w=1){
    g.beginPath();g.arc(x,y,r,0,2*PI);
    if(fill){g.fillStyle=fill;g.fill();}if(stroke){g.lineWidth=w;g.strokeStyle=stroke;g.stroke();}
  }
  function label(g,s,x,y,w,size=15,c=ink,align='center',outline=false){
    g.font='400 '+size+'px "'+(size>=21?'Desktopia Brush':'Desktopia Ledger')+'","PingFang SC","Microsoft YaHei UI","Microsoft YaHei",sans-serif';
    g.textAlign=align;g.textBaseline='middle';g.fillStyle=c;
    if(outline){g.strokeStyle='#fbf8efe8';g.lineWidth=3.27;g.lineJoin='round';g.strokeText(s,x,y,w);}
    g.fillText(s,x,y,w);
  }
  function rectangle(g,x,y,w,h,col,r=4){
    g.fillStyle=col;g.beginPath();g.roundRect(x,y,w,h,r);g.fill();
  }
  function token(g,x,y,d,t){
    g.save();g.translate(x,y);g.scale(d/24,d/24);
    g.lineWidth=1.4;g.strokeStyle=t;g.lineJoin='round';g.lineCap='round';
    g.beginPath();g.roundRect(-7.56,-9.12,15.12,14.5,3.03);g.stroke();
    line(g,t,1.34,[-7.3,-1.49],[7.32,-1.49]);line(g,t,1.27,[0,-8.87],[0,-1.61]);
    for(const a of [-1,1]){oval(g,a*4.14,1.84,1.14,t);line(g,t,1.49,[a*3.13,5.52],[a*6.48,9.11]);}
    line(g,t,1.13,[-5.13,7.87],[5.13,7.87]);
    g.restore();
  }
  function soon(f){
    if(f.phase==='run')return f.leg.run.duration-f.timer;
    return 0;
  }
  function postcard(g,x,y,r,st,selected,here){
    oval(g,x,y,r+1.58,milk,selected?red:here?blue:'#63858a',selected?2.42:1.34);
    g.save();g.beginPath();g.arc(x,y,r-.53,0,2*PI);g.clip();
    const w=r*2.41;
    if(!P.ATLAS?.paint(g,{id:st.id||'home1'},x-w*.5,y-w*.5,w,w))oval(g,x,y,r*.71,blue);
    g.restore();
    if(here)oval(g,x+r*.71,y-r*.72,3.7,blue,milk,1.15);
  }
  // 按航图高度格找岛缘。每次换票幅或新岛进入视野才重绘，本帧只移动列车和图针。
  let chartBack=null;
  function rimOf(s){
    const data=A.shells?.get(s),n=44,bank=new Array(n).fill(0),rays=[];
    if(data)for(let i=0;i<data.z.length;i++){
      if(!data.z[i])continue;
      const x=i%data.dim+.5-data.dim*.5,y=Math.floor(i/data.dim)+.5-data.dim*.5;
      const ray=(round(Math.atan2(y,x)*n/(2*PI))+n)%n;
      bank[ray]=max(bank[ray],Math.hypot(x,y));
    }
    for(let j=0;j<n;j++){
      const a=j*2*PI/n;
      const shore=.566*bank[j]+.217*(bank[(j+1)%n]+bank[(j+n-1)%n]);
      const r=shore||(s.id&&s.key!=='brook'?P.DEST?.coastRadius?.(a,s.id):0)||s.radius*.78;
      rays.push([cos(a)*r,sin(a)*r]);
    }
    return rays;
  }
  function rose(g,x,y,r){
    g.save();g.translate(x,y);g.scale(r/24,r/24);
    oval(g,0,0,18.7,null,'#51818d96',.77);oval(g,0,0,15.5,null,'#456d7690',.63);
    for(let i=0;i<32;i++){
      if(i%4===0){
        const d=i%8===0?23:14;
        g.fillStyle=i===0?red:'#4a6362';
        g.beginPath();g.moveTo(0,-d);g.lineTo(0,0);g.lineTo(-3,-3);g.closePath();g.fill();
        g.fillStyle='#d3dfcf';g.beginPath();g.moveTo(0,-d);g.lineTo(2.86,-3);g.lineTo(0,0);
        g.fill();g.strokeStyle='#375a7082';g.lineWidth=.545;g.stroke();
      }else line(g,'#375a70bf',i%2?.579:1.043,[0,16.8],[0,19.1]);
      g.rotate(PI/16);
    }
    oval(g,0,0,2.53,milk,red,.8);oval(g,0,0,.97,red);
    label(g,'北',0,-29.1,18,12,red);g.restore();
  }
  // 用站旁能看见的轮廓画票面的风景。海报原稿 600×200，同一时间只保留一个目的地。
  // 远岸淡进海雾，晴色留给题字。取景朝岛时，栏杆和近水的芦花掠过纸边。
  let vignette=null;
  function coastPrint(g,id){
    g.lineJoin='round';g.lineCap='round';
    const poly=(tone,...a)=>{
      g.beginPath();for(const p of a)g.lineTo(...p);g.closePath();g.fillStyle=tone;g.fill();
    };
    const grad=(x,y,u,v,...stops)=>{
      const d=g.createLinearGradient(x,y,u,v);for(const [k,c] of stops)d.addColorStop(k,c);return d;
    };
    const wash=(x,y,w,h,c,angle=0)=>{
      g.beginPath();g.ellipse(x,y,w,h,angle,0,PI*2);g.fillStyle=c;g.fill();
    };
    const sea=124;
    rectangle(g,0,0,600,sea+1,grad(65,131,143,-117,[0,'#f9dbae'],[.27,'#f5ebdb'],[.57,'#c3dbe0'],[1,'#68a4c2']),0);
    rectangle(g,0,0,400,sea+1,grad(39,9,337,50,[0,'#fbf8efd9'],[1,'#fbf8ef00']),0);
    // 用薄云叠出留白，不贴纸纹。
    for(const [x,y,r] of [[48,96,23],[143,63,15],[228,60,22],[296,84,19],[545,35,19]]){
      for(let j=-4;j<=4;j++){
        const H=r*(.62+.24*cos(j*5+x*.1)-.067*abs(j)),X=x+r*j*.79;
        wash(X,y+2*cos(j*37+x),r*1.34,H,'#fffdf255',-.036);
        wash(X+3,y+r*.42,r*1.29,H*.3,'#f3f0dc6b');
      }
      line(g,'#fffdf0a8',1.27,[x-r*3,y+r*.69],[x+r*2.02,y+r*.59]);
    }
    const sun=g.createRadialGradient(349,88,5,349,88,64);
    sun.addColorStop(0,'#fff6cd');sun.addColorStop(1,'#fff3c000');
    wash(349,88,67,67,sun);oval(g,349,88,17.5,'#fffcda');
    const ridge=(x0,x1,y,r,tint,step,warp)=>{
      const points=[[x0,y]];
      for(let x=x0;x<=x1;x+=step){
        const a=sin(PI*(x-x0)/(x1-x0)),j=x+warp;
        const b=.68+.31*sin(j*.054)+.088*sin(j*.18)+.065*sin(j*.59)+.022*cos(j*3);
        points.push([x,y-r*a*b]);
      }
      poly(tint,...points,[x1,y]);return points;
    };
    ridge(-40,243,sea,36,'#9ab9bd',5.7,51);
    ridge(110,331,sea,18,'#abc4bf',4.2,28);
    ridge(376,654,sea,51,'#87a4af',3.6,6);
    ridge(421,614,sea,31,'#738f9c',2,6);
    ridge(-45,129,sea,27,'#719da0',3,0);
    rectangle(g,0,sea,600,200-sea,grad(0,sea,0,201,[0,'#bdcfbf'],[.21,'#a2c5c1'],[.64,'#77abad'],[1,'#5596a6']),0);
    for(let j=0;j<179;j++){
      const y=sea+76*(.5+.49*cos(j*5.043)),x=300+308*sin(j*4.77),r=2+10*(1+sin(j*3.431));
      line(g,abs(x-352)<35?'#ffebb6ab':j%2?'#ebedcd71':'#47798c48',.4+j%5*.27,[x-r,y],[x+r,y-.51]);
    }
    for(let j=0;j<36;j++){
      const x=349+sin(j*15)*(9+j*.57),y=sea+j*2.09;
      line(g,'#fff0beac',1.083,[x-5-j*.17,y],[x+5+j*.11,y]);
    }
    const fir=(x,y,h,c)=>{
      line(g,c,1.17,[x,y],[x-.72,y-.96*h]);
      for(let i=0;i<5;i++){
        const z=y-h+i*.126*h,d=(.091+.034*i)*h;
        poly(c,[x-.72,z],[x+d,z+h*.351],[x+d*.46,z+h*.293],[x+.39*d,z+h*.35],
          [x,z+h*.29],[x-d,z+h*.341],[x-.72*d,z+h*.27],[x-d*.94,z+h*.266]);
      }
    };
    const cottage=(x,y,r,h,roof)=>{
      const v=y-h;
      rectangle(g,x-r,v,r*2,h,'#f1d8ac',.1);
      poly('#b79b80',[x+r*.28,y],[x+r*.28,v],[x+r,v],[x+r,y]);
      poly(roof,[x-1.18*r,v+1],[x-.46*r,v-r*1.13],[x+.46*r,v-r*1.13],[x+1.18*r,v+1]);
      poly('#693f3e6b',[x+.46*r,v-r*1.13],[x+.33*r,v+1],[x+1.18*r,v+1]);
      for(let i=0;i<max(1,r/3);i++)rectangle(g,x-r*.75+i*3,v+2,1.62,min(h*.51,4.42),'#574e4a',.26);
    };
    const palm=(x,y,h,flip)=>{
      g.save();g.translate(x,y);g.scale(flip*h/36,h/36);
      line(g,'#705a44',2.8,[0,0],[1,-12],[4,-25],[10,-34]);
      for(const [u,v] of [[-11,-37],[-5,-25],[3,-47],[17,-27],[26,-29],[28,-40]]){
        g.beginPath();g.moveTo(10,-34);g.quadraticCurveTo((10+u)*.5,min(v,-34)-13,u,v);
        g.quadraticCurveTo((10+u)*.5,min(v,-34)-4,10,-34);g.fillStyle=u>10?'#39716b':'#526e59';g.fill();
      }
      g.restore();
    };
    // 左下着水处的倒影与层岩使用同一条轮廓。
    const y=id==='beach'||id==='sea'?132:127;
    const edge=ridge(382,633,y,25,'#456477',2.37,234);
    poly('#4e748381',...[...edge].map(([x,v])=>[x+sin(x*.22)*6,y+(y-v)*.61]));
    line(g,'#efdcaf',1.1,[394,y],[497,y-.8],[585,y]);
    if(id==='metro'){
      for(let j=0;j<10;j++)cottage(427+j*15,y-2,7+2*sin(j*5),8+8*(1+cos(j*2.4)),'#a05143');
      cottage(548,y-7,8.2,46,'#364b59');
      poly('#364b59',[538,y-53],[548,y-87],[557,y-53]);oval(g,547,y-47,2.65,'#f7d690');
      line(g,'#674936',1,[548,y-85],[548,y-94]);
      poly('#a35340',[548,y-95],[561,y-92],[548,y-90]);
      for(const x of [442,472,483,565,592])fir(x,y,17+x%14,'#3e7066');
    }else if(id==='home'){
      line(g,'#584941',13,[505,y],[511,81],[503,55]);
      line(g,'#584941',5,[510,108],[532,87],[538,62]);
      line(g,'#584941',5,[511,84],[485,76],[477,54]);
      for(let j=0;j<52;j++){
        const a=j*2.36,r=6*Math.sqrt(j),x=510+1.27*cos(a)*r,v=53+.67*sin(a)*r;
        wash(x,v,14+j%8,8+j%7,['#63875d','#3a665a','#668259','#507458'][j%4],sin(a)*.5);
        wash(x-4,v-4,11,5,'#bace7e77',sin(a)*.42);
      }
      for(const x of [475,502,545])cottage(x,y-8,9.8,21+x%19,'#9b5540');
      cottage(515,y+1,15,14,'#654e47');
    }else if(id==='sea'||id==='beach'){
      ridge(407,635,y,8,'#e8c68d',4.5,35);
      if(id==='beach'){
        palm(542,y-3,49,1);palm(564,y-4,34,-1);palm(586,y,57,1);
        cottage(483,y-5,13,9,'#986047');
      }else{
        line(g,'#78574a',2,[494,y-8],[494,67]);
        poly('#386475',[458,y-5],[521,y-5],[512,y],[465,y]);
        poly('#f9ecd0',[491,71],[490,y-13],[462,y-12]);
        poly('#be6a49',[498,83],[514,y-16],[498,y-13]);
        palm(565,y-5,34,-1);palm(575,y-4,45,1);
      }
    }else{
      for(let j=0;j<20;j++)fir(411+j*11,y-5,16+abs(52*sin(j*.251))*(.18+.043*j),'#456c68');
      for(let j=0;j<13;j++)fir(461+j*13,y-3,16+abs(39*cos(j*1.78)),'#2e5455');
      const pavilion=(x,y,r,h)=>{
        line(g,'#574743',2.4,[x-r*.73,y],[x-r*.73,y-h],[x+r*.81,y-h],[x+r*.81,y]);
        line(g,'#887050',2.2,[x-r*.57,y],[x-r*.57,y-h],[x+r*.59,y-h],[x+r*.59,y]);
        poly('#76534a',[x-r,y-h],[x-r*.61,y-h-r*.24],[x-.36*r,y-h-r*.47],[x+.26*r,y-h-r*.47],
          [x+r*.58,y-h-r*.22],[x+r,y-h],[x+.73*r,y-h+2],[x-r*.68,y-h+2]);
        line(g,'#deaf77',1.23,[x-r,y-h],[x-r*.31,y-h-r*.47],[x+.26*r,y-h-r*.47],[x+r,y-h]);
        line(g,'#544848',1.72,[x-r*.8,y-6],[x+r*.8,y-6]);
        line(g,'#c3986b',2.36,[x-r*1.58,y],[x+r*1.09,y]);
      };
      if(id==='lake'){
        pavilion(433,y-1,24,19);
        // 站口白鹭的侧影。细腿落在对岸，长喙朝近处的浅滩。
        const x=520;
        line(g,'#65493a',1.23,[x,y],[x+2,y-18]);
        line(g,'#65493a',1.2,[x+6,y],[x+5,y-18]);
        const plume='#fff5d7';
        wash(x+3,y-18,14,7,plume,-.1);
        poly(plume,[x+10,y-23],[x+23,y-18],[x+10,y-13]);
        g.lineWidth=4.21;g.beginPath();g.moveTo(x-6,y-18);
        g.bezierCurveTo(x-21,y-25,x+4,y-31,x-9,y-37);g.strokeStyle=plume;g.stroke();
        wash(x-11,y-37,5.35,3.45,plume);
        oval(g,x-12,y-37,.93,'#523d36');
        poly('#d3954e',[x-15,y-38],[x-27,y-35.5],[x-14,y-35]);
      }else{
        // 溪湾真实的听瀑亭、出挑栈桥与白练，避开把小亭错画成水磨。
        poly('#637475',[470,y],[482,y-27],[503,y-38],[550,y-44],[572,y-34],[599,y-38],[600,y]);
        poly('#475a65',[509,y],[523,y-34],[544,y-34],[556,y]);
        for(let i=0;i<6;i++){
          const x=535+i*3;
          line(g,i%2?'#a7d1c6':'#e3e3ca',2.63,[x,y-37],[x+1,y-23],[x-2,y-14],[x-1-i,y]);
        }
        wash(540,y,18,3,'#d8e8d2');
        wash(538,y+4,23,1.12,'#e9ede2');
        fir(572,y-3,61,'#3c6259');fir(584,y-1,38,'#476454');
        pavilion(466,y-3,31,24);
        rectangle(g,469,y-12,10,7,'#c1824d',.72);
      }
    }
    // 车身朝前的一端稍宽。弧顶、中央对开门和车窗数跟车厢造型一致。
    g.save();g.translate(225,146);g.rotate(-.023);
    // 车窗、转向架和车身的倒影从轨边向下破碎，最下面几笔留给海面本色。
    for(let j=0;j<11;j++){
      const v=10+j*2.83,sway=2.1*cos(j*47.3)+.52*sin(j*3.34)*j,low=-131+sway;
      g.globalAlpha=.46-j*.032;
      line(g,'#255369',2.83,[low,v],[132+sway,v+.3]);
      if(j>4)for(let i=0;i<8;i++){
        const x=low+11+i*24.4+(i>3?27:0)+2.7*sin(i*31+j*16);
        line(g,'#ffd58d',1.7,[x-5,v],[x+4,v+.25]);line(g,'#dee3b2',1.9,[x+7,v],[x+10,v+.39]);
      }
    }
    g.globalAlpha=1;
    for(let j=0;j<52;j++){
      const x=135*cos(j*4.3),v=11+j*.64;
      line(g,j%2?'#38547250':'#fff1c171',1.7,[x-10,v],[x+13,v-.41]);
    }
    // 两组可辨的车轮压在高出水面的轨顶，车底实线接住轴箱。
    line(g,'#415f6d',1.62,[-250,2],[441,2]);
    rectangle(g,-119,-5,232,6.44,'#1f3946',1.18);
    rectangle(g,-43,-1,82,4,'#243d4a',.75);
    for(const k of [-1,1]){
      rectangle(g,94*k-21,-1,42,4,'#223a45',.75);
      for(const u of [81,107]){
        const x=u*k;
        oval(g,x,1.29,5.61,'#243c46','#748789',.75);
        oval(g,x,1.29,2.75,'#384e57','#9d9480',.7);
        oval(g,x,1.29,1.36,'#c0aa79');
      }
      line(g,'#776554',1.65,[k*81,1],[k*89,1],[k*94,3],[k*99,1],[k*107,1]);
    }
    rectangle(g,126,-4,9,4.5,'#213746',.85);
    line(g,'#304d5e',2.54,[-248,7.51],[438,7.51]);
    line(g,'#d1d7ba',.84,[-248,6.45],[438,6.45]);
    for(let i=-8;i<=12;i++){
      const x=i*29;
      line(g,'#445764',2.01,[x,7],[x+4,10]);
      line(g,'#dee1c5ad',1.2,[x-3,12],[x+8,11]);
    }
    const car='#234559';
    poly('#304d5e',[-133,-2],[-130,-27],[-127,-31],[-119,-32],[99,-37],[102,-28],[105,-24],
      [106,-4],[100,1],[-118,1]);
    // 斜看旧式弧顶，前脸的拱面和侧檐顺势接成一笔。几道屋顶卷边与通风帽只是暗线。
    g.fillStyle=grad(0,-44,0,-27,[0,'#87abae'],[.46,'#60849a'],[1,'#335673']);
    g.beginPath();g.moveTo(-133,-27);
    g.quadraticCurveTo(-132,-37,-116,-37);
    g.lineTo(108,-44);g.quadraticCurveTo(126,-44,132,-33);
    g.lineTo(98,-31);g.lineTo(-133,-27);g.fill();
    for(let j=1;j<=6;j++){
      const x=-124+j*33.4,v=-28-.91*j;
      g.beginPath();g.moveTo(x,v);g.quadraticCurveTo(x+1,v-6.5,x+7,v-9.38);
      g.strokeStyle='#334e6061';g.lineWidth=.95;g.stroke();
      if(j%2===0)rectangle(g,x-5,v-11.69,11,3.1,'#3f6272',[1.22,1.22,0,0]);
    }
    line(g,'#f5e5b9',1.46,[-133,-28],[-127,-28],[103,-33]);
    poly('#e0ceb0',[-130,-27],[100,-32],[103,-12],[-131,-9]);
    poly('#3c6476',[-131,-7],[106,-10],[104,-4],[87,-1],[-124,-1]);
    line(g,'#8a6543',1.28,[-129,-10],[102,-13]);
    for(let j=0;j<8;j++){
      const x=-126+j*24.4+(j>3?27:0),y=-25-j*.62;
      rectangle(g,x,y,20.7,12.6,'#406576',[3,3,.7,.7]);
      line(g,'#b8cebf',1,[x+11,y],[x+11,y+12.6]);
      poly('#e5dcbc94',[x+3,y+.6],[x+8,y+.6],[x+3,y+10],[x+.8,y+10]);
      if(j===2||j===6||j===0){
        wash(x+13,y+8.17,2.7,3.1,car);
        line(g,car,2.9,[x+10,y+11],[x+17,y+11]);
      }
    }
    for(let j=0;j<2;j++){
      const x=-28+j*12;
      rectangle(g,x,-28.8,11.4,24.4,'#84604a',1.26);
      rectangle(g,x+1.31,-26.9,8.68,12.9,'#325761',1.72);
      rectangle(g,x+1.31,-12.6,8.68,7.45,'#b39270',.87);
    }
    poly('#294c65',[103,0],[101,-30],[94,-39],[108,-41],[121,-39],[129,-34],[132,-9],[129,-3],[121,0]);
    g.beginPath();g.moveTo(98,-33);g.bezierCurveTo(99,-48,129,-50,132,-33);
    g.fillStyle='#537890';g.fill();
    g.strokeStyle='#315167';g.lineWidth=1.31;g.stroke();
    line(g,'#9cb3b5',.92,[102,-39],[109,-42],[118,-42],[124,-40]);
    line(g,'#fbebc2',1.21,[101,-33.8],[131,-34.3]);
    for(let j=0;j<2;j++){
      const x=105+11*j;
      rectangle(g,x,-30,10,15,'#dbd7b2',2.16);rectangle(g,x+1,-28.6,8.1,12.8,'#517481',2);
      oval(g,x+5.11,-9,2.44,'#ffe2a0',car,.84);
    }
    line(g,'#ffe4ae',1.07,[-128,-4],[94,-6]);
    line(g,'#fff8d4',1.15,[-157,9],[-83,9.74]);line(g,'#fff8d4',1.21,[57,10],[173,9]);
    g.restore();
    // 山谷与水边用几笔苇穗较重的墨拢住边角，雨水漂走上方的倒影。
    for(const side of [-1,1]){
      for(let j=0;j<43;j++){
        const x=(side===1?600:0)-side*(j*2.88+8*sin(j)),v=200;
        const h=max(2,(47-j)*(.64+.37*sin(j*5.28)));
        const d=side*h*(.32+.45*cos(j*60.65));
        const tone=['#365f60','#708b67','#4d7361','#ac9f69'][j%4];
        poly(tone,[x-4,v],[x+d*.62,v-h*.72],[x+d,v-h],[x+d*.7+3,v-h*.51],[x+4,v]);
        if(id==='lake'&&j%4===0){
          line(g,'#59694f',1,[x,v],[x-d*.32,v-h-16]);
          line(g,'#895b40',3.78,[x-d*.32,v-h-12],[x-d*.37,v-h-21]);
        }
      }
    }
    for(const [x,y,w] of [[267,35,12],[291,38,7],[223,51,8],[246,26,4]]){
      g.strokeStyle='#486373';g.lineWidth=1.24;g.beginPath();g.moveTo(x-w,y-1);
      g.quadraticCurveTo(x-2,y-1,x,y+3);g.quadraticCurveTo(x+1,y-.46*w,x+w,y-.31*w);g.stroke();
    }
    // 真正印在纸上的颗粒，跟海报一起生成，不在每次移动列车时重算。
    for(let j=0;j<2400;j++){
      const x=300+300*sin(j*.2581),y=100+100*cos(j*.8357);
      g.fillStyle=j%2?'#fffbdb36':'#23385615';g.fillRect(x,y,1.56,.92);
    }
  }
  function panorama(g,id,x,y,w,h){
    if(vignette?.id!==id){
      const sheet=document.createElement('canvas');sheet.width=960;sheet.height=320;
      const a=sheet.getContext('2d');a.scale(1.6,1.6);coastPrint(a,id);
      vignette={id,sheet};
    }
    g.drawImage(vignette.sheet,x,y,w,h);
  }
  function seascape(g,w,h,scale,origin){
    const key=[w,h,scale,A.shells?.size||0].join();
    if(chartBack?.key!==key){
      const canvas=document.createElement('canvas'),d=canvas.getContext('2d');
      canvas.width=Math.ceil(w*2);canvas.height=Math.ceil(h*2);
      d.scale(2,2);d.lineJoin='round';d.lineCap='round';
      const pos=p=>[w*.5+(p.x+254)*scale,h*.5+(p.y-219)*scale];
      for(let i=0;i<83;i++){
        const u=sin(7.133*i)*w*.5+w*.5,v=(.5+.499*cos(i*.91351))*h;
        const l=3.111+2.113*sin(i*.579);
        for(let j=0;j<2;j++)line(d,'#35646737',.729,[u-l*1.4,v+j*2.56],
          [u-l*.7,v+j*2.56-1.05],[u+.24*l,v+j*2.56],[u+l,v+j*2.56-1.03]);
      }
      const active=new Set(T.stops.map(t=>t.island));
      const width=min(w/364,h/273);
      for(const s of A.all){
        const [x,y]=pos(s),radius=scale*s.radius+13;
        if(x< -radius||y< -radius||x>w+radius||y>h+radius)continue;
        const bank=rimOf(s),here=active.has(s);
        if(!here&&Math.hypot(x-37*width,y-45*width)<radius+23*width)continue;
        d.save();d.translate(x,y);
        const path=(k,stroke,fill,width)=>{
          d.beginPath();
          for(const [a,b]of bank)d.lineTo(a*scale*k,b*scale*k);
          d.closePath();
          if(fill){d.fillStyle=fill;d.fill();}
          if(stroke){d.strokeStyle=stroke;d.lineWidth=width;d.stroke();}
        };
        d.globalAlpha=here?.806:.265;
        d.setLineDash([2.34,1.39]);path(1.579,'#2a636537','#558f8b15',.72);d.setLineDash([]);
        path(1.292,'#376a6b8a','#4e92851f',.74);
        path(1.032,'#577981ab',here?'#91b4a0':'#bed0b8',.914);
        d.clip();
        for(let j=-18;j<19;j++){
          const l=2.76*j;
          line(d,'#46513866',.61,[l-17,29],[l+17,-31]);
        }
        path(.764,'#63868266','#d7d7a7',.57);
        path(.46,'#49766860','#6f9e8187',.51);
        d.restore();
      }
      rose(d,37*width,45*width,23*width);
      chartBack={canvas,key};
    }
    g.drawImage(chartBack.canvas,...origin,w,h);
  }
  function duration(f,st){
    const time=R.tripTime(f,st);
    if(!time)return '';
    const seconds=max(1,Math.ceil(time));
    const m=Math.floor(seconds/60),s=seconds%60;
    return (m?m+'分':'')+(s?s+'秒':'');
  }
  function mark(g,f,u,v){
    const t=f.train;
    g.save();g.translate(u,v);g.rotate(t.yaw+(f.dir<0?PI:0));
    g.beginPath();g.moveTo(13.5,0);g.lineTo(3.67,5.79);g.lineTo(3.67,-5.79);
    g.closePath();g.fillStyle=red;g.fill();g.strokeStyle=milk;g.lineWidth=1.56;g.stroke();
    g.restore();
    oval(g,u,v,6.48,red,milk,1.31);oval(g,u,v,1.87,milk);
  }
  // 海湾与车站共用原来的等比例地理坐标。按站名或图钉都能选站。
  function routeMap(g,f,chosen,x,y,w,h){
    const scale=min((w-31)/622,(h-38)/457);
    const pos=p=>[x+w*.5+(p.x+254)*scale,y+h*.5+(p.y-219)*scale];
    g.save();g.beginPath();g.rect(x,y,w,h);g.clip();
    seascape(g,w,h,scale,[x,y]);
    const route=T.line.filter((_,i)=>i%9===0||i===T.line.length-1).map(pos);
    g.lineJoin='round';g.lineCap='round';
    line(g,milk,6.21,...route);
    line(g,blue,3.76,...route);line(g,'#c0d7cf',1.619,...route);
    g.setLineDash([1.4,5.36]);line(g,blue,3.23,...route);g.setLineDash([]);
    for(const st of T.stops){
      const [u,v]=pos(st),[i,j]=pos(st.island);
      const here=st===f.st&&!f.moving&&f.phase!=='close',sel=st===chosen;
      const r=sel?14.34:10.92;
      line(g,blue,1.48,[i,j],[u,v]);oval(g,u,v,3.49,sel?red:blue,milk,1.2);
      postcard(g,i,j,r,st,sel,here);
      // 扁窗的溪湾挨着芦苇湖。把溪湾题在左上，港口与海岸分别落到外侧。
      const gap=scale<.42?20:22,short=scale<.46;
      const dx=(short?[-20,-20,12+scale*71,0,0,0]:[-20,-20,0,0,0,0])[st.index];
      const dy=(short?[1,-23,15,17+scale*66,-gap,gap+3.7]:[1,-3,-gap,-gap,-gap,gap])[st.index];
      const shift=st.index===4?max(0,min(12.25,35.5-scale*61)):0;
      const labelW=max(52,min(82,w*.239,scale*152));
      label(g,title(st),i+dx+shift,j+dy,labelW,min(14.4,max(12.7,min(w/27,scale*41))),sel?red:ink,dx<0?'right':dx>0?'left':'center',true);
      const op='to:'+st.key;
      f.areas.push([i-17,j-17,34,34,op]);
      const hot=min(g.measureText(title(st)).width,labelW)+4;
      f.areas.push([i+dx+shift-(dx>0?2:dx?hot-2:hot*.5),j+dy-10.5,hot,21,op]);
    }
    mark(g,f,...pos(f.train));
    g.restore();
  }
  function chart(g,f,W,H){
    const w=min(W-10,790),h=min(H-12,464),x=round((W-w)*.5),y=round((H-h)*.47);
    const wide=w>=532&&h>=309;
    const tab=wide?round(max(208,w*.354)):w,span=w-tab,left=x+span,mid=left+tab*.5;
    const narrow=h<279;
    const header=wide?min(52,h*.144):narrow?35:40;
    const artW=wide?span:w;
    const banner=wide?min(h*.384,artW/3.04):narrow?0:min((h-192)*.89,artW/2.97,152);
    const mini=!wide&&banner>0&&banner<artW*.28;
    const top=y+(wide||narrow?header:banner)+2;
    const footer=round(min(wide?72:64,max(34,h*.153)));
    const step=(y+h-top-footer)/6;
    const pad=wide?14:min(18,w*.035),l=left+pad,edge=x+w-pad;
    const a=f.option||f.next;
    g.save();g.imageSmoothingEnabled=true;
    g.fillStyle='#112c405f';g.fillRect(0,0,W,H);
    // 副联保留车站的钳口，竖缝只隔开图画与站名，雨痕与地图等高线不压住字。
    g.shadowColor='#0b283d61';g.shadowBlur=24;g.shadowOffsetY=7;
    // 先限定票纸，再冲两个半圆。整圆的外半边不能在票外长出小白点。
    g.save();g.beginPath();g.rect(x-4,y,w+8,h);g.clip();
    g.beginPath();g.roundRect(x,y,w,h,wide?11:8);
    if(wide)for(const v of [y,y+h]){
      g.moveTo(left+6,v);g.arc(left,v,6,0,2*PI);
    }
    g.fillStyle=milk;g.fill('evenodd');g.restore();
    g.shadowColor='transparent';g.beginPath();g.roundRect(x,y,w,h,wide?11:8);g.clip();
    if(wide){
      g.beginPath();g.rect(x,y,w,h);
      for(const v of [y,y+h]){g.moveTo(left+6,v);g.arc(left,v,6,0,2*PI);}
      g.clip('evenodd');
    }
    if(banner){
      const width=mini?min(w,banner*3.77):artW;
      if(mini)rectangle(g,x,y,w,banner,'#efeedf',0);
      panorama(g,a.key,x,y,width,banner);
      if(!wide){
        const fade=g.createLinearGradient(x,y,x+width,y);
        fade.addColorStop(.16,'#fbf8ef00');fade.addColorStop(.99,mini?milk:'#fbf8ef33');
        g.fillStyle=fade;g.fillRect(x,y,width,banner);
      }
    }
    if(wide){
      const sea=g.createLinearGradient(x,y+banner,x+span*.18,y+h);
      sea.addColorStop(0,'#d4e7e4');sea.addColorStop(1,'#edf1eb');
      g.fillStyle=sea;g.fillRect(x,y+banner,span,h-banner);
      const rim=round(min(10,w*.015));
      routeMap(g,f,a,x+rim,y+banner+1,span-2*rim,h-banner-6);
      g.setLineDash([2.4,4.8]);line(g,'#69848a96',1,[left+.5,y+11],[left+.5,y+h-11]);g.setLineDash([]);
      label(g,'潮汐线',x+span*.058,y+banner*.26,span*.287,min(39,span*.098),ink,'left');
    }else label(g,'潮汐线',x+12,y+header*.53,min(94,w*.289),narrow||w<258?18.25:24,ink,'left');
    // 水晶球、桌面和收起仍在同一行，窄屏保留可直接点按的面积。
    const bw=min(80,(tab-pad*2-31-(wide?0:min(100,w*.36)))*.51),shut=31;
    const capY=y+header*.51;
    if(banner&&!wide)rectangle(g,edge-bw*2-shut-3,y+4,2*bw+shut+4,header-7,'#fbf8efec',7);
    for(const [idx,key] of ['planet','exit','map'].entries()){
      const start=edge-shut-(2-idx)*bw,cx=start+(idx===2?shut:bw)*.5;
      const text=idx===0?'水晶球':bw<50?'桌面':'回桌面';
      const hot=f.hot===key;
      if(hot)rectangle(g,start+2,capY-13,(idx===2?shut:bw)-4,26,'#dbe7e4',6);
      if(idx===1)line(g,'#91a6a88f',1,[start,capY-6],[start,capY+6]);
      if(idx===2){
        const r=5.65;
        line(g,blue,1.62,[cx-r,capY-r],[cx+r,capY+r]);
        line(g,blue,1.62,[cx-r,capY+r],[cx+r,capY-r]);
      }else label(g,text,cx,capY,bw-5,min(14.8,bw*.285),hot?ink:blue);
      f.areas.push([start,y+1,idx===2?shut:bw,header-1,key]);
    }
    const rail=l+min(18,step*.412);
    line(g,'#64808885',1.1,[rail,top+step*.5],[rail,top+5.5*step]);
    for(const st of T.stops){
      const i=st.index,v=top+step*(i+.5),sel=st===a;
      const here=st===f.st&&!f.moving&&f.phase!=='close';
      const r=min(10.61,step*.333),fg=sel?red:ink;
      if(sel){
        const wash=g.createLinearGradient(l,0,edge,0);
        wash.addColorStop(0,'#f1d4bf83');wash.addColorStop(1,'#f6e4d28f');
        rectangle(g,l,v-step*.43,edge-l,step*.86,wash,[6,9,7,8]);
        if(!P.G?.save?.settings?.reduceMotion&&f.ticketAt!=null&&f.time-f.ticketAt<.20){
          const q=min(1,max(0,(f.time-f.ticketAt)/.2));
          oval(g,rail,v,r+2+4*q,null,'rgba(170,72,55,'+(.55*(1-q))+')',1.13);
        }
      }
      oval(g,rail,v,r,sel?red:here?blue:milk,sel?red:here?blue:'#6d8894',1.14);
      label(g,''+(i+1),rail,v+.3,2*r,min(13.4,step*.409),here||sel?milk:blue);
      const s=here?'本站':st.key===f.goal?'在此下车':st===f.next?'下一站':duration(f,st);
      const start=rail+r+min(14,tab*.045);
      label(g,title(st),start,v,tab*.455,min(tab>=248?18.6:17.35,max(14.25,step*.492)),fg,'left');
      label(g,s,edge-8,v,tab*.311,min(tab>=248?15.7:14.15,max(12.24,step*.458)),sel?red:muted,'right');
      f.areas.push([l-3,v-step*.492,edge-l+6,step*.984,'to:'+st.key]);
    }
    const y0=top+step*6,time=duration(f,a),back=(f.moving||f.phase==='close')&&(a.index-f.next.index)*f.dir<0;
    line(g,'#8ea9ab86',1,[l,y0+1],[edge,y0+1]);
    const fare=time?(back?'经'+title(f.next)+'折返':f.moving?'距到站':'发车后')+'约 '+time:'从本站上岸';
    if(footer<48){
      const hint=f.ticketKeys?'回车确认':'点站名下车';
      label(g,time?hint+'  ·  '+(back?'折返':'约 ')+time:f.ticketKeys?'回车确认  ·  '+fare:fare,mid,y0+footer*.53,tab-pad*2,13.3,blue);
    }else{
      label(g,fare,mid,y0+footer*.332,tab-16,min(18,footer*.319),ink);
      label(g,f.ticketKeys?'回车确认  ·  Esc 收票':'点站名，到站自动下车',mid,y0+footer*.713,tab-pad*2,min(15.5,footer*.284),muted);
    }
    g.restore();
  }
  function paint(g,f,w,h){
    f.areas=[];
    if(f.selecting)return chart(g,f,w,h);
    const k=min(1.08,max(.8,w/864)),narrow=w<492;
    const r=R.station(f),run=f.moving,stopping=run&&soon(f)<5.4;
    const quiet=run&&!stopping&&f.timer>3.3&&f.time-(f.touched||0)>3.2;
    const open=run||r==='car'||f.phase==='open',dest=f.goal?T.stop(f.goal):null;
    const seated=R.seated(f)&&f.sit===1&&f.phase!=='close';
    const shore=!run&&r!=='car'&&!f.leaving&&f.bench<0;
    const side=seated||shore,side2=seated||shore&&r==='platform'&&f.intention!=='bench';
    g.save();
    g.lineJoin=g.lineCap='round';
    const text=(op,key,s,x,y,width,height,primary=false)=>{
      const hot=f.hot===op;
      if(primary||hot){
        rectangle(g,x+2,y-height*.5+2,width-4,height-4,primary?hot?'#bc4d37':red:'#d6e6e2',8);
      }
      const ks=min(18*k,height*.548);
      const space=min(6,width*.043),side=max(ks,key==='空格'?Math.ceil(26.6*k)+6:key.length*7*k+6);
      const fs=min(15.35*k,height*.49);
      g.font='400 '+fs+'px "Desktopia Ledger","PingFang SC","Microsoft YaHei UI","Microsoft YaHei",sans-serif';
      const body=min(g.measureText(s).width,width-side-space-9);
      const start=x+(width-side-space-body)*.5;
      const fg=primary?milk:ink;
      rectangle(g,start,y-ks*.5,side,ks,primary?'#fff9ee28':'#375a7012',4);
      g.lineWidth=.82;g.strokeStyle=primary?'#f9dbb97d':'#48647578';g.stroke();
      label(g,key,start+side*.5,y,side-2,min(13.3*k,ks*.84),fg);
      label(g,s,start+side+space,y,body,fs,fg,'left');
      f.areas.push([x,y-height*.5,width,height,op]);
    };
    // 行车时只留车徽。有人伸手去看车票或临近下一站，再展开操作。
    const h0=round(35*k),edge=round(12*k),y=edge+h0*.5;
    const spare=side?min(127*k,w*.35):0;
    const n=quiet?h0:min(214*k,w-spare-edge*2-8);
    const compact=n<177*k;
    const s=run?(stopping?compact?'将到 ':'即将到站  ':compact?'下站 ':'下一站  ')+title(f.next):f.phase==='open'?'到了  '+title(f.st):
      f.phase==='close'?'开往  '+title(f.next):f.leaving?'上岸  '+title(f.st):
      f.phase==='dwell'?title(f.st)+(compact?' ':' · ')+Math.ceil(f.timer)+(compact?'秒开车':' 秒开车'):title(f.st)+' · 潮汐线';
    let span=n;
    if(!quiet){
      const size=15*k;
      g.font='400 '+size+'px "Desktopia Ledger","PingFang SC","Microsoft YaHei UI","Microsoft YaHei",sans-serif';
      span=min(n,round(g.measureText(s).width+51*k));
    }
    rectangle(g,edge,edge,span,h0,quiet?'#23394ac4':f.hot==='map'?'#23394af5':'#23394ad9',h0*.46);
    token(g,edge+h0*.5,y,21*k,milk);
    if(!quiet)label(g,s,edge+34*k,y,span-44*k,15*k,milk,'left');
    f.areas.push([edge-3,edge-2,span+5,h0+4,'map']);
    if(quiet){g.restore();return;}
    let action='use',caption='上车看海';
    if(f.leaving){action='cancel';caption='暂停上岸';}
    else if(f.intention==='aboard'||f.intention==='bench'){action='cancel';caption=f.intention==='bench'?'停步':'暂停上车';}
    else if(r==='lift'&&f.hoist.to)caption='去窗边坐';
    else if(run){
      caption=f.goal===f.next.key?'取消下车':'下站下车';
      if(dest&&dest!==f.next)caption=narrow?'改在下站':'改在下站下车';
    }else if(open&&f.boarded)caption='下车上岸';
    else if(f.phase==='dwell')caption='现在出发';
    else if(f.phase==='close')caption=dest===f.next?'取消下车':'下站下车';
    else if(r==='car'){action='window';caption='坐到窗边';}
    const width=min(w-14,(narrow?280:363)*k),bh=round(40*k),middle=w*.5;
    const top=h-edge-bh,left=middle-width*.5,primary=width*(narrow?.425:.398),x1=width*(narrow?.29:.344);
    const bed=(x,y,w,h)=>{
      g.shadowColor='#132c4242';g.shadowBlur=6;g.shadowOffsetY=2;
      rectangle(g,x,y,w,h,'#fbf8efed',10);g.shadowColor='transparent';g.shadowBlur=g.shadowOffsetY=0;
    };
    bed(left,top,width,bh);
    text('map','M',narrow?'车票':'车票选站',left,top+bh*.5,x1,bh);
    text(action,'E',caption,left+x1,top+bh*.5,primary,bh,true);
    text('view','V',f.view==='eyes'?(r==='car'?'车外':'跟随'):'眼前',left+x1+primary,top+bh*.5,width-x1-primary,bh);
    if(side){
      const x=w-edge-spare;
      bed(x,edge,spare,h0*(side2?2:1));
      if(seated)text('swap','Tab',f.bench>=0?'换座':'换侧',x,y,spare,h0);
      else text('return','R','回岸上',x,y,spare,h0);
      if(side2){
        line(g,'#7a98985e',.85,[x+12,edge+h0],[x+spare-12,edge+h0]);
        text(seated?'stand':'bench','空格',seated?'起身':'坐长凳',x,y+h0,spare,h0);
      }
    }
    g.restore();
  }
  function platform(g,x0,y0,w,h,reserve,hover){
    const height=min(42,max(34,h*.058)),width=min(229,max(180,w*.33),w-32);
    const x=x0+(w-width)*.5,y=y0+h-height-(reserve&&h>325?58:18);
    const contains=(u,v)=>u>=x&&u<=x+width&&v>=y&&v<=y+height;
    g.save();
    const hot=hover&&contains(...hover),cy=y+height*.5;
    g.shadowColor='#132c4259';g.shadowBlur=7;g.shadowOffsetY=2;
    rectangle(g,x,y,width,height,hot?'#fffef9':'#fbf8eff2',12);g.shadowColor='transparent';
    const edge=x+width-12;
    token(g,x+21,cy,23,blue);
    label(g,'潮汐线 · 上车看海',x+38,cy,width-82,min(17,height*.447),ink,'left');
    rectangle(g,edge-23,cy-10.5,23,21,hot?red:blue,5);
    label(g,'E',edge-11.5,cy,18,14,milk);
    g.restore();
    return contains;
  }
  // 旅途里反复翻看同一张票可以复用海图。回岸或收回桌面时归还画布。
  function release(){chartBack=vignette=null;}
  P.TIDE_TICKET={paint,token,platform,release};
})();