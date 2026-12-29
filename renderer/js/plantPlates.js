// 城堡花房的生长画页。所有尺寸在 112 × 116 的手稿上落点，花茎与叶柄共用着生点。
// 只在打开图鉴或装入行囊时画一次，世界中的小像素标记另外保留。
(function(){
  'use strict';
  const P=window.PP,{cos,sin,PI,hypot,atan2}=Math;
  const aquatic=new Set(['lotus','seagrape']);
  const perennials=new Set(['moonfern','glowshroom','seagrape','mossball','potato','onion','tulip']);
  const ink='#384b4b',stem='#486450',moss='#739557',teal='#548f80',jade='#acd296',straw='#e3c772';
  const cream='#fffbdf',ceramic='#685345';
  function paint(cv,id,stage,{empty=false,ghost=false,scale=3,pot=true,variant=0,dusk=false}={}){
    const g=cv.getContext('2d'),water=aquatic.has(id),quality=scale>=5?4:scale<=2?1.5:2;
    cv.width=112*quality;cv.height=116*quality;
    g.scale(cv.width/112,cv.height/116);g.lineJoin=g.lineCap='round';
    const point=(x,y,a,l)=>[x+l*cos(a),y+l*sin(a)];
    const wash=(x,y,u,v,...stops)=>{
      const grad=g.createLinearGradient(x,y,u,v);
      stops.forEach((c,i)=>grad.addColorStop(i/(stops.length-1),c));
      return grad;
    };
    function fill(shape,c,outline=ink,w=1.14){
      const p=typeof shape==='string'?new Path2D(shape):shape;
      if(c){g.fillStyle=c;g.fill(p);}
      if(outline){g.lineWidth=w;g.strokeStyle=outline;g.stroke(p);}
    }
    const pen=(s,c=ink,w=1)=>fill(s,null,c,w);
    const dot=(x,y,rx,ry,c,edge=null,w=1,a=0)=>{
      const q=new Path2D();q.ellipse(x,y,rx,ry,a,0,2*PI);
      fill(q,c,edge,w);
    };
    function turn(x,y,a,s,action){
      g.save();g.translate(x,y);g.rotate(a);g.scale(s,s);action();g.restore();
    }
    function sprig(x,y,u,v,bend=0,w=1.6,c=stem){
      const path='M'+x+' '+y+' Q'+((u+x)*.5+bend)+' '+((v+y)*.5)+' '+u+' '+v;
      pen(path,c,w);
      if(w>2)pen(path,'#e8e0a873',w*.25);
      return t=>[x+(u-x)*t+2*bend*t*(1-t),y+(v-y)*t];
    }
    // 多次薄涂的叶片，两侧边缘错开，主脉偏向背光面。叶尖圆收，控制小尺寸的虚线和重边。
    function leaf(x,y,u,v,w,c=moss,back=jade,bend=1){
      const len=hypot(u-x,v-y);
      if(len<.3)return;
      turn(x,y,atan2(v-y,u-x),1,()=>{
        const tip=len,mid=len*.48;
        const p=new Path2D();p.moveTo(0,0);
        p.bezierCurveTo(.18*len,-w*.9+bend,.54*len,-w*1.57+bend,tip,-.62);
        p.quadraticCurveTo(tip+.48,.12,tip-.39,.62);
        p.bezierCurveTo(.56*len,1.29*w+bend,.33*len,w+bend,0,0);
        fill(p,wash(mid,-w,mid,w,back,c,stem),ink,w>4?1.16:.69);
        if(len>8){
          pen('M0 0 Q'+mid+' '+(bend+.63)+' '+(len*.87)+' .2','#f4eac0b9',len>15?.92:.62);
          if(w>6)for(const a of [.27,.5]){
            pen('M'+len*a+' '+bend*.55+'l'+len*.19+' '+(-w*.59)+'M'+len*(a+.04)+' '+bend*.56+'l'+len*.171+' '+w*.5,'#faf7c480',.65);
          }
        }
      });
    }
    function bead(x,y,r,c,d,oval=1){
      const q=wash(x-r*.36,y-r*oval,x+r*.47,y+r*oval,c,d);
      dot(x,y,r,r*oval,q,ink,r<3?.66:1.03);
      dot(x-r*.31,y-r*.4*oval,r*.21,r*.15,cream);
    }
    function petal(x,y,l,w,rot,front,shade,roll=0){
      turn(x,y,rot,1,()=>{
        const p=new Path2D();
        p.moveTo(-.6,0);p.bezierCurveTo(-w*.56,-l*.24,-w*1.58,-l*.91,roll,-l);
        p.bezierCurveTo(w*1.34,-l*1.03,w*.62,-l*.27,.6,0);
        fill(p,wash(0,0,roll,-l,shade,front,cream),ink,l>12?.79:.51);
        if(l>8)pen('M0 -1 Q'+w*.21+' '+(-l*.56)+' '+roll+' '+(-l*.81),shade,.53);
      });
    }
    function bloom(x,y,r,n,front,shadow,center=straw,slant=.18){
      turn(x,y,slant,1,()=>{
        for(let j=0;j<n;j++)petal(0,0,r*(.949+.092*sin(j*2)),r*(n<6?.614:.41),j*PI*2/n,front,shadow,.9*sin(j));
        dot(0,0,r*.32,r*.29,center,'#7c5032',.77);
        for(let k=0;k<5;k++)dot(cos(k*1.239)*r*.214,sin(k*1.239)*r*.168,.73,.77,cream);
      });
    }
    function potting(){
      dot(56,108,35,4,'#744c2928');
      dot(56,106,24,3.9,'#52392c28');
      if(id==='seagrape'&&!empty){
        // 藻枝附在浅砂中的礁石上，水位恒定，长的只有藻枝。
        const side='M27 17 Q26 25 19 37 C10 55 14 87 29 99 Q36 105 56 105 Q80 105 86 99 C99 85 102 56 94 37 Q87 25 85 17Z';
        fill(side,wash(12,35,101,41,'#9fcacf74','#edf6e460','#bbdbdf9b','#c2d7cc93'),ink,1.32);
        const pool='M23 31 Q11 49 16 72 Q18 92 31 98 Q54 106 82 99 Q96 91 97 68 Q100 48 89 31Z';
        fill(pool,wash(56,27,57,95,'#b4d8d0','#8cc5c6','#609ca4','#4e7a86'),null);
        dot(56,30,33.15,5.66,wash(24,31,83,35,'#a1d4d2','#e5f3d9','#9cc7af'),'#5d9796',.96);
        dot(56,17,29,5.1,'#acd8d2a6',ink,1.25);
        dot(56,16,26.66,3.19,'#e6ede483','#688483',.95);
        pen('M34 18Q44 21 65 20M34 32Q46 34 65 33','#fffcee',1.61);
        fill('M21 85Q36 77 55 83Q77 79 91 85Q88 98 76 100Q46 104 34 99Q22 94 21 85',
          wash(55,81,55,99,'#e7d19c','#bea270','#8b7764'),'#63645a',1.1);
        for(let j=0;j<22;j++)dot(56+28*cos(j*2.16),89+sin(j*3.2)*5,1+j%2,.85,j%3===0?'#8b6b52':'#eddfbaac');
        for(const [x,y,r] of [[64,83,12],[47,86,9],[77,86,4]]){
          dot(x,y,r,r*.49,wash(x,y-r*.5,x,y+r*.4,'#bfbda0','#516768'),ink,1.06);
          pen('M'+(x-r*.64)+' '+(y-.7)+'l'+r*.46+' -1.32','#efe3bf',1.26);
        }
        return;
      }
      const blue=water||variant===2,slate=variant===1;
      const base=blue?['#618890','#d5e5da','#87b6b0','#5d8988','#385966']:
        slate?['#8e8970','#f4dfb8','#d3b689','#ad825c','#8a654b']:
        ['#88543d','#f1ad78','#cf875e','#b96948','#884832'];
      const a=blue?61:51;
      const glaze=wash(56-a*.5,93,56+a*.5,95,...base);
      const body=water?'M24 87Q26 104 43 107Q55 110 72 106Q86 102 88 87Z':
        'M31 85L36 104Q40 110 59 109Q73 109 77 104L81 85Z';
      fill(body,glaze,ceramic,1.54);
      pen(water?'M27 95Q54 105 85 94':'M34 95Q58 103 79 95','#623f305c',1.16);
      pen(water?'M31 96Q55 104 82 96':'M36 96Q58 103 77 96','#fdf0b4a3',1.18);
      pen('M43 106Q57 109 70 105','#542e2b6e',1.42);
      const l=water?22:28,d=112-l;
      fill('M'+l+' 83v5 Q'+l+' 95 56 95 Q'+d+' 95 '+d+' 88v-5Z',glaze,ceramic,1.22);
      dot(56,83,56-l,7.1,blue?'#c4dcce':'#e8b884',ceramic,1.25);
      dot(56,83,53-l,5.2,water?wash(56,78,56,88,'#416573','#86bab0'):'#674838','#664433',.92);
      if(!water)for(let i=0;i<15;i++){
        dot(56+cos(i*9)*(.46+.028*i)*22,83+3.51*sin(i*9),i%3===0?1.85:1.19,.9,i%2?'#ad8260':'#866550');
      }
      pen('M34 88Q43 90.4 51 90.1','#ffe3bab5',1.33);
      if(water)pen('M32 84q4 1 9 1m23-4q12-1 15 1m-17 4 9-1','#f8fbddd4',1.12);
      // 轮制的泥点与浅痕，集中在盆口和日常搬动的侧边。
      for(let j=0;j<8;j++)dot(38.3+2.4*j,99+2.2*sin(j*2.4),j%3?.57:.95,.71,j%2?'#53393347':'#fff1b980');
    }
    if(ghost)g.globalAlpha=.65;
    if(!pot&&stage===0&&!empty){
      // 行囊里装的是带回来的种苗。封套上印开花或结实的样本，和花房里实际的萌芽状态分开。
      const label=document.createElement('canvas');
      paint(label,id,3,{pot:false,scale:3});
      const trim=water?'#477b80':id==='glowshroom'?'#58567b':id==='cactus'?'#af5940':ink;
      dot(55,107,39,3.8,'#704e413d');
      turn(56,57,-.092,.97,()=>{
        fill('M-37-44Q-25-47 33-46L39-38L37 48Q7 50-38 47Z',wash(-35,-4,40,7,'#d4bc8f','#f7edce','#f5e4bf','#c4ac88'),ink,3.3);
        fill('M-38-37L-38-47L36-49L40-36Q15-35-38-37Z',trim,ink,2);
        pen('M-34-44L32-45','#eddcb482',1.63);
        fill('M-31-31L31-32L32 32L-31 31Z',water?'#f0f6e2':'#fffbdf','#ab856b',1.27);
        g.save();g.beginPath();g.rect(-31,-31,62.5,62.5);g.clip();
        g.drawImage(label,-39,-31,78,81);
        g.restore();
        pen('M-29 40Q-9 38 11 40M-3 44L25 44',ceramic,1.73);
        dot(24,36,9,7,trim,ink,1.43,.325);
        pen('M19 37Q26 38 27 32',cream,1.96);
      });
      return;
    }
    if(pot)potting();
    else dot(55,86,29,4,'#97785826');
    if(empty){
      turn(67,84,-.248,1,()=>{
        fill('M-2 1L-2-21L3-21L2 1','#b5885d',ceramic,1.1);
        fill('M-8-17Q1-14 14-18L15-30Q3-32-9-30Z','#f3e4ba',ceramic,1.2);
        pen('M-5-22q6-2 13-1','#af8f68',1.25);
      });
      return;
    }
    if(stage===0&&!perennials.has(id)){
      // 盆中仅露出少许新芽。大粒种子、翼果、穗粒和扁核各有自己的宽窄和着生处。
      const wide=['pumpkin','melon','lotus','sunflower','corn','pea'].includes(id);
      const grain=['rice','wheat','corn'].includes(id);
      const dark=['sunflower','melon','cloudflower','lotus','baobab'].includes(id);
      const twin=['bellflower','orchid','starlily','snowdrop','tulip'].includes(id);
      const code=Array.from(id).reduce((s,ch)=>s+ch.charCodeAt(0),0);
      const sprout=grain?21:twin?18:11+code%6;
      if(id==='lotus'){
        dot(49,81,10,2.75,teal,ink,.84);
        dot(63,78,8.61,2.03,moss,ink,.82);
      }else{
        sprig(55,81,55,81-sprout,sin(code)*4,2.14);
        if(grain||twin){
          leaf(54,78,49,81-sprout-3,grain?2.46:3.41,teal,jade);
          if(grain)leaf(55,80,68,80-sprout,2.41,moss,jade,3.54);
        }else{
          const dx=6+code%6;
          leaf(56,81-sprout,56+dx,72-sprout,4,teal,jade,-1.65);
          leaf(56,81-sprout,47,78-sprout,3.48,moss,'#d0de8d');
        }
      }
      const z0=wide?2:3+code%3;
      for(let j=0;j<z0;j++){
        const x=43+j*22/(z0-1),y=81+1.2*sin(code+j*4.26);
        turn(x,y,sin(code+j*3.47)*.58,wide?1.04:grain?.78:.52,()=>{
          if(id==='pea')bead(1,0,4.7,'#c1d581',moss);
          else if(id==='lotus')bead(0,0,3.7,'#d7ad6b','#644f39',1.16);
          else{
            fill('M-6 .6Q-5-3 5-3Q7 3 1 4Q-5 5-6 .6',wash(0,4,0,-3,'#835539',dark?'#685854':grain?'#c69340':'#d9bb84','#f5e8bc'),ceramic,1.13);
            pen('M-3 1 4-1','#efd69d',1.15);
          }
        });
      }
      return;
    }
    const ripe=stage===3,young=stage===1;
    g.translate(56,83);
    const k=[id==='moonfern'?.61:.43,.6,.882,1][stage];
    g.scale(k,k);g.translate(-56,-83);
    // 果园和花房共享笔触，不同种类按自己的生长次序变形。
    if(id==='moonfern'){
      // 卷芽先伸出，侧脉由中段向首尾收小，尾梢仍卷着。
      const frond=(u,v,bend,n,twig=false)=>{
        const path=sprig(56,83,u,v,bend,2.38,'#41635b');
        if(!twig)for(let i=1;i<=n;i++){
          const f=i/(n+1),len=(.41+.59*sin(f*PI))*Math.min(14,hypot(u-56,v-83)*.261);
          const theta=atan2(v-83,u-56+2*bend*(1-2*f));
          for(const sign of [-1,1]){
            const [x,y]=path(.11+f*.84+sign*.019);
            const tip=point(x,y,theta+sign*(1.33-f*.64),len*(sign===1?.91:1));
            leaf(x,y,...tip,len*.257,sign===1?'#509385':'#397f7d',i%3?'#95c7ae':'#cae0b6',sign*.78);
          }
        }
        if(twig){
          turn(u,v,0,1,()=>{
            pen('M0 1C-4-14 15-10 8-2C6 1 2-2 5-4',ink,5.3);
            pen('M0 1C-4-14 15-10 8-2C6 1 2-2 5-4','#8bb488',3.29);
            dot(4.62,-4,.87,1.41,cream);
          });
        }else leaf(u,v,u+(u-56)*.141,v-5.67,2.03,teal,jade);
      };
      if(stage>0)frond(31,38,-9,6);
      else frond(36,62,-6,3);
      if(stage>1)frond(90,36,6,6);
      if(ripe){frond(19,63,-3,4);frond(95,60,1,4);}
      if(stage>0)frond(52,young?35:16,6,young?4:9);
      frond(64,stage>1?39:46,-6,0,true);
    }else if(id==='mossball'||id==='seagrape'){
      if(id==='seagrape'){
        pen('M40 85q4 3 12 0t15-1q7 3 10 1',stem,2.57);
        for(const [u,v,d,x] of [[36,59,-8,50],[74,57,7,63],[52,40,-4,54],[28,69,2,43],[76,42,-4,67]].slice(0,stage+2)){
          const fn=sprig(x,85,u,v,d,3.05);
          for(let j=0;j<3+stage*2;j++){
            const f=(j+.91)/(3+stage*2),[a,b]=fn(f),z=j%2===0?-1:1;
            const r=stage>1?(1.33+2.32*sin(f*2.71)+(j%3)*.44):2.17;
            sprig(a,b,a+z*r*1.32,b-2,0,1.4);
            bead(a+z*r*1.32,b-2,r,'#cbe57b','#187262');
          }
        }
        if(pot){
          g.setTransform(cv.width/112,0,0,cv.height/116,0,0);
          for(const [x,y,r] of [[25,50,2],[39,46,2.42],[42,40,1],[81,67,2.23],[83,60,1.26],[69,42,1.67]]){
            dot(x,y,r,r*1.11,'#b5f5ef59','#cef4e5',.72);
            dot(x-r*.29,y-r*.34,.75,.61,cream);
          }
          fill('M26 33Q13 50 21 74Q24 77 24 73Q19 50 29 36Z','#fffee497',null);
          pen('M87 34Q95 49 92 60M27 86Q30 92 34 93','#ffffe3af',2.61);
          pen('M32 99Q47 105 73 101','#f9efcc',1.59);
        }
      }else{
        for(const [x,y,r] of [[54,67,21],[34,73,13],[74,73,15],[71,53,10]].slice(0,stage+1)){
          dot(x,y,r,r*.97,wash(x-r*.4,y-r,x+r*.24,y+r,'#bfd683','#649456','#286153'),ink,1.49);
          for(let j=1;j<124;j++){
            const a=2.398*j,h=r*Math.sqrt(j/126),u=x+cos(a)*h,v=y+sin(a)*h;
            pen('M'+u+' '+v+'q'+cos(a)*2+' -1 '+cos(a)*3+' '+(sin(a)*3-1),j%4===0?'#2d6752':v<y?'#cee599aa':'#86ba63a8',1.23);
          }
        }
      }
    }else if(id==='lotus'){
      for(const [x,y,w,a] of [[63,76,21,-.1],[38,79,21,.19],[76,82,17,-.13]].slice(0,stage)){
        turn(x,y,a,1,()=>{
          const p=new Path2D();p.moveTo(0,1);p.ellipse(0,0,w,w*.39,0,1.39,7.17);p.closePath();
          fill(p,wash(0,-11,0,11,'#a7be77',teal,'#385f5c'),ink,1.21);
          for(let i=0;i<6;i++)pen('M0 0 Q'+(w*.29*cos(i+2))+' '+(w*.15*sin(i+2))+' '+(w*.84*cos(i+2))+' '+(w*.32*sin(i+2)),'#f4f5c679',.9);
          dot(-8,-2,2.75,1.31,'#eef8da');
        });
      }
      const y=ripe?74:78;
      dot(54,79,20,4,'#385c5866');
      if(stage>1){
        for(let j=-4;j<=4;j++)petal(57,y,ripe?30+6*cos(j):24,9,j*(ripe&&!dusk?.354:.145),'#ffdcdc','#ad5963',2*sin(j));
        dot(56,y-7,8,6,straw,'#a67045',1.03);
        for(let j=-2;j<=2;j++)petal(57,y+2,ripe?22:16,7,j*(ripe&&!dusk?.893:.27),'#eca0a2','#b44e68',j);
        pen('M29 82q8 2 19 1m9-3q14 1 19-1','#d9eee6',1.47);
      }
    }else if(id==='cactus'){
      // 球身纵棱由刺座连成，花筒从侧面长出，开花后回落。
      const tube=sprig(61,53,ripe?82:78,ripe?26:34,12,7.3,'#856653');
      for(let j=1;j<5;j++){
        const [x,y]=tube(.2*j);leaf(x,y,x+5,y-5,1.73,'#8a946d','#eee0ac');
      }
      const globe=(x,y,r)=>{
        dot(x,y,r,r*1.06,wash(x-r,y-r,x+r,y+r,'#afd195','#587b6b','#2d5449'),ink,1.7);
        for(let i=-3;i<=3;i++){
          const k=sin(i*.42);
          const line=t=>[x+sin(t)*r*k,y-r*cos(t)];
          const p=new Path2D();p.moveTo(...line(0));
          for(let n=1;n<=24;n++)p.lineTo(...line(n*PI/24));
          fill(p,null,'#293b3a90',2.84);fill(p,null,k>.45?'#8daa84':'#b6cf90',1.29);
          for(let j=1;j<6;j++){
            const t=(j+i*.064)*PI/6,[u,v]=line(t);
            dot(u,v,1.64,1.4,'#dbcda0','#705638',.55);
            for(let d=-1;d<=1;d++)pen('M'+u+' '+v+'l'+(5*k+2*d)+' '+(-cos(t)*4-2+2*d),'#f6dca7',.65);
          }
        }
      };
      globe(49,58,24);if(stage>1)globe(77,69,13);
      if(young)dot(78,34,5.66,7,'#ac6175',ink);
      else{
        for(let j=-3;j<=3;j++)petal(82,ripe?27:35,(ripe?19:14)*(1.1-.057*Math.abs(j)),5.69,j*(ripe?.423:.181),'#ef8090','#993e60',j*.93);
        for(let j=-2;j<=2;j++)dot(82+j*2,22+sin(j),1.38,1.55,straw,'#9a5342',.48);
        petal(83,30,10,6,-.2,'#ef8e9f','#b14c64');
      }
    }else if(id==='glowshroom'){
      if(stage<=1){
        for(let i=0;i<11;i++)sprig(56,78,30+5*i,71+sin(.8*i)*7,8*sin(i),1.37,'#eee4cd');
        dot(49,73,10,5,'#b7cfe4',ink);
      }
      for(const [x,y,r] of [[62,36,25],[35,59,16],[81,64,12]].slice(0,stage)){
        const s=r*.42;
        fill('M'+(x-6)+' 84Q'+(x+3)+' 67 '+(x-s/2)+' '+y+'h'+s+' Q'+(x+s)+' 73 '+(x+8)+' 83Q'+x+' 87 '+(x-6)+' 84',wash(x-6,y,x+9,y,'#cee5ce','#fdf7df','#607c86'),ink,1.18);
        turn(x,y,cos(x)*.204,1,()=>{
          dot(0,2,r,7,'#67969b',ink,1.17);
          for(let j=-5;j<=5;j++)pen('M0 1 L'+r*j/6+' 6','#b8efc7',.87);
          fill('M'+(-r)+' 1Q0 '+(-r*1.87)+' '+r+' 2Q0 -2 '+(-r)+' 1',wash(0,-r,0,4,'#c8fae1','#5dbab5','#426881'),ink,1.36);
          for(let i=-2;i<=2;i++)dot(i*r*.25,-.2*r-4*cos(i*.76),1.96,i%2?1.88:1.27,'#e9ffe2');
        });
      }
    }else if(id==='baobab'){
      fill('M41 84Q51 66 49 45L43 31L50 31L55 38Q61 39 65 28L71 30L62 49Q60 68 71 84Q57 80 41 84',
        wash(43,38,72,40,'#866151','#ddb182','#997657','#6c5544'),ink,1.46);
      pen('M50 80Q59 52 48 38M60 75Q56 62 58 50','#eed09f',1.32);
      for(const [x,y] of [[29,37],[39,25],[83,29],[63,24],[74,46]].slice(0,stage+2)){
        sprig(55,44,x,y,2,2.97,'#74503c');
        for(let i=0;i<7;i++)leaf(x,y,...point(x,y,i*.77-3.96,15),4.5,moss,'#d2d485',.5);
        if(ripe){sprig(x,y,x-4,y+13,-1,1.72);bead(x-4,y+15,3.44,'#d7c881','#997550',1.54);}
      }
    }else if(id==='orchid'){
      // 附生兰贴着软木，粗根垂过盆沿。从叶腋斜出的花轴只弯一次。
      fill('M34 84L40 61L38 53L47 55L51 41L59 46L68 83Z',
        wash(40,65,65,63,'#976847','#ae8b64','#745641'),ink,1.21);
      pen('M40 74L46 68 46 59M51 75L57 54M60 78L58 70','#5c4a3f',1.73);
      for(const [p,w] of [['M55 65C68 68 60 83 72 85Q77 86 77 89',3.59],['M52 64C35 69 51 80 34 87',4],['M53 64C48 75 56 76 52 83',3.45]]){
        pen(p,ink,w+1.49);pen(p,'#bec8a5',w);pen(p,'#eef3c2',.91);
      }
      for(const [u,v,w,d] of [[17,57,9,-7],[90,72,9,-12],[27,36,10,-5],[82,49,7,6]].slice(0,stage+1)){
        leaf(54,67,u,v,w,'#4b8673','#a9c680',d);
      }
      if(stage>1){
        const axis=sprig(54,67,26,29,55,3.18,'#655d47');
        for(let j=3;j>=0;j--){
          const [a,b]=axis(.39+j*.196),s=j%2?1:-1;
          const [x,y]=sprig(a,b,a+s*9,b-9+2*j,s*4,2.13)(1);
          if(j===3||(!ripe&&j!==0)){
            dot(x,y,6.72-j*.62,8-j*.74,wash(x-4,y,x+5,y,'#f6dfcb','#d18eaa','#8e6672'),ink,1.09,-s*.6);
            continue;
          }
          turn(x,y,.19*s-.31,1.05-j*.129,()=>{
            for(let i=-1;i<=1;i++)petal(0,0,15,8,i*2.033,'#edaec4','#944e7a');
            for(const d of [-1,1])turn(0,0,.116*d,d===1?1:.91,()=>{
              g.scale(d,1);
              fill('M-1 0 C-3-8 15-17 18-7Q20 4 9 4Q5 4 -1 0',
                wash(1,1,13,-10,'#b46292','#f0acd3','#fff2e6'),ink,1.16);
              pen('M0 0 Q6-6 14-7M1-1Q7-4 12-2','#a24d807d',.82);
            });
            fill('M-1 1 Q-11 0-6 5Q-8 12 0 13Q7 12 6 5Q8-1 0 2','#a33e70',ink,1);
            dot(0,4,2.6,3.37,straw,ceramic,.74);
            dot(0,1,3.24,2.24,cream);
          });
        }
      }
    }else if(id==='rose'){
      for(const [x,y,s] of [[53,23,1],[77,55,.87],[28,38,.68]].slice(0,stage)){
        const b=sprig(56,83,x,y,x>50?8:-9,2.93);
        for(let j=0;j<3;j++){
          const [a,c]=b(.16+.25*j),d=(j%2?1:-1)*(x>50?1:-1);
          fill('M'+a+' '+c+'l'+-5*d+' -5 '+5*d+' 2','#885f42',stem,.93);
          for(let z=0;z<3;z++){
            const [u,v]=point(a,c,(d>0?-.41:3.58)+(z-1)*.84,16+cos(z)*2.54);
            leaf(a,c,u,v,4.53,z===1?'#487866':moss,jade,z-1);
          }
        }
        turn(x,y,(x-45)*.015,s,()=>{
          if(!ripe){
            bead(0,5,9.52,'#e59998','#982d47',1.43);
            for(let i=-1;i<=1;i++)leaf(0,17,i*11,3,3.21);
          }else{
            for(let j=0;j<12;j++){
              const r=18.53-1.14*j;
              turn(0,0,j*2.393,r/16,()=>{
                fill('M-1 5C-9 4-21-9-11-13Q-5-17 0-16C14-20 17-10 10-2Q3 3-1 5',
                  wash(-2,1,2,-16,'#872945','#d86577','#f3a391','#f0c7b2'),'#844457',1.15);
                pen('M-9-12Q-5-15 2-14','#fbdac8',.96);
              });
            }
            pen('M-3 0Q3 5 4-2Q1-5-2-3','#8d3646',1.51);
          }
        });
      }
    }else if(['snowdrop','starlily','bellflower','edelweiss','cloudflower','tulip','sunflower','lavender'].includes(id)){
      const pale=['snowdrop','edelweiss','cloudflower'].includes(id),wide=['sunflower','bellflower'].includes(id);
      const xs=wide?[[32,57,9],[79,48,11],[19,64,9],[93,69,7]]:[[33,36,5],[72,29,5],[21,59,7],[89,54,6]];
      if(stage===0)bead(55,75,15,'#e7d6a5','#b17966',.84);
      for(const [x,y,w] of xs.slice(0,stage+2))leaf(56,83,x,y,w,pale?teal:moss,pale?'#c9d8b4':jade,(x-55)*.19);
      if(young){
        const b=sprig(55,82,51,29,5,3);
        leaf(...b(.48),29,31,9,teal,jade);leaf(...b(.76),75,19,7);
        if(id==='lavender')sprig(48,83,31,34,1,2);
      }else if(stage>1){
        if(id==='snowdrop'||id==='bellflower'){
          const snow=id==='snowdrop';
          for(const [x,y,a] of [[34,34,.23],[69,19,-.24],[83,45,-.17]].slice(0,ripe?3:2)){
            const b=sprig(55,83,x-10,y+8,4,2.37);
            pen('M'+(x-10)+' '+(y+8)+'q2-15 10-8',stem,2.16);
            if(!snow)leaf(...b(.59),x-23,y+11,4.3);
            turn(x,y,a,1,()=>{
              dot(0,0,4.36,5.24,moss,ink);
              if(snow)for(let j=-1;j<=1;j++)petal(0,1,21+2*j,6,PI+j*.35,cream,'#8ab3a4',j*1.42);
              else{
                fill('M-4 2Q-9 6-8 13L-12 19Q-6 18-4 21Q-1 24 3 20Q7 18 11 20Q8 13 8 8Q5 0-4 2',
                  wash(-5,2,6,19,'#c3c9eb','#797cc0','#565988'),ink,1.27);
                pen('M-4 4Q-1 12-5 19M2 4Q6 11 3 19','#c7d4f3',1.2);
                dot(-1,21,2,2.3,straw,'#704f45');
              }
            });
          }
        }else if(id==='lavender'){
          for(const [x,y] of [[43,14],[70,20],[29,34],[85,38],[55,26]].slice(0,ripe?5:3)){
            const b=sprig(56,82,x,y,2,1.71);
            for(let i=0;i<8;i++){
              const [u,v]=b(.56+i*.06);
              dot(u+(i%2?2:-2),v,3.49,4.57,wash(u,v-4,u,v+3,'#d7c6e3','#756196'),ink,.68,i%2?.56:-.5);
            }
          }
        }else if(id==='sunflower'){
          const b=sprig(56,83,52,32,1,4);leaf(...b(.49),92,35,12);
          if(ripe){
            bloom(52,32,24,12,'#d48f39','#a55c2f',straw,0);
            bloom(52,32,26,15,'#eab348','#a55c2f');
            dot(52,32,13.76,13,'#8b5638',ink,1.54);
            for(let i=1;i<65;i++)dot(52+cos(i*2.4)*1.42*Math.sqrt(i),32+sin(i*2.4)*1.37*Math.sqrt(i),.91,.84,i%3?'#d6a15d':'#714235');
          }else bead(52,34,16,'#cfb644','#6d793b');
        }else{
          for(const [x,y,r] of [[57,28,17],[31,55,13],[82,49,13]].slice(0,ripe?3:2)){
            sprig(57,83,x,y,7,2.54);
            turn(x,y,r/10-1.66,r/15,()=>{
              if(id==='tulip'){
                for(let i=-1;i<=1;i++)petal(0,12,25,12,i*.4,'#ef8668','#b64449',i);
              }else if(id==='starlily'){
                for(let j=0;j<6;j++){
                  const a=j*PI/3-.23;
                  petal(0,0,19+sin(a)*1.9,7.46,a,'#ffda95','#d18b48',j%2===0?1:-1);
                }
                const star=new Path2D();
                for(let i=0;i<10;i++)star.lineTo(...point(0,0,i*PI/5-PI/2,i%2?2.83:6.72));
                star.closePath();fill(star,'#fff7bc','#9c582c',.91);
                for(let i=0;i<5;i++){
                  const [u,v]=point(0,-1,i*1.26+.48,9);
                  pen('M0 0L'+u+' '+v,'#b47d46',.76);dot(u,v,1.7,1.01,'#834636');
                }
              }else if(id==='edelweiss'){
                bloom(0,0,16,9,'#f3f2de','#91a693','#b69047');
                for(let i=0;i<5;i++)dot(4*cos(i*1.23),4*sin(i*1.23),2.03,2.35,'#e2c975','#a08863',.68);
              }else{
                for(let i=0;i<7;i++)dot(7*cos(i*.89),5*sin(i*.89),8.03,8.76,wash(0,-11,0,14,'#fff9ed','#c2d7d7'),ink,.68);
                dot(0,-2,11,8,'#f8f6e9');
                for(let i=0;i<3;i++)dot(9*(i-1),3*sin(i),1.48,1.62,straw);
              }
            });
          }
        }
      }
    }else if(['corn','wheat','rice'].includes(id)){
      const corn=id==='corn',grain=ripe?'#d9ac5e':moss;
      for(const [x,y] of corn?[[55,15]]:[[30,24],[67,17],[80,34],[46,15]]){
        const b=sprig(54,84,x,y,corn?1:4,corn?4.6:1.61,corn?stem:grain);
        for(let k=0;k<3;k++){
          const [u,v]=b(.16+.19*k),s=k===1?1:-1;
          leaf(u,v,u+s*(corn?28:16),v-(corn?24:19),corn?7:2.56,moss,jade,-s*5.1);
        }
        if(!young){
          if(corn){
            for(let j=-2;j<=2;j++)sprig(55,25,55+j*4,7+Math.abs(j)*2,2,1.53,straw);
            turn(69,44,.38,1,()=>{
              dot(0,0,9,21,'#dda559',ink,1.34);
              for(let i=-1;i<=1;i++)for(let j=-3;j<4;j++)dot(i*4.8,j*4.81,2.4,2.2,'#f3d874','#bd7b43',.61);
              leaf(-2,24,-12,-12,5,teal,jade,-2);leaf(1,24,10,1,6);
            });
          }else if(id==='rice'){
            const c=sprig(x,y,x-17,y+19,-10,1.84,grain);
            for(let i=1;i<9;i++){
              const [u,v]=c(i/9),s=i%2?1:-1;
              sprig(u,v,u+s*3.16,v+4.2,-s*.77,1.17,grain);
              dot(u+s*3.8,v+5.82,2.02,4.33,grain,ink,.69,-s*.28);
            }
          }else for(let i=0;i<8;i++)petal(x+(i%2?.6:-.6),y+3.12*i,8.74,3.66,i%2?.716:-.72,grain,'#aa753a');
        }
      }
    }else if(['carrot','radish','potato','onion','cabbage'].includes(id)){
      const cab=id==='cabbage',tato=id==='potato',onion=id==='onion',base=cab?66:tato?78:ripe?59:young?82:68;
      if(!stage){
        bead(54,77,tato?17:13,tato?'#e7c482':'#f5da94','#a9724e',tato?.62:1.15);
        leaf(52,66,43,55,3,teal);
        if(tato)dot(61,75,2.42,1.21,'#976b41');
      }else if(cab){
        const x0=young?15:26;
        for(let i=-2;i<=2;i++)leaf(55,82,56+i*(x0*.76),43+9*Math.abs(i),16,moss,'#cade89',i*1.38);
        bead(55,58,x0,'#d3e3a0','#42765d');
        for(let i=0;i<4;i++){
          const v=12+3*(i%2);
          const a=37+i*2.16;
          turn(56,79,-.56+.357*i,1,()=>{
            fill('M-6 0Q-'+v+'-8-'+v+'-26C-'+v+'-37 -2 -'+a+' 3 -34Q17 -39 13 -22Q14 -13 6 0',wash(0,0,4,-35,'#3b6d54',i%2?'#8fb668':'#7d9a5e','#d5e2a8'),ink,1.02);
            pen('M0-1Q3-12 1-28M2-11L-6-18M2-17L8-24','#dce7ac',1.15);
          });
        }
      }else if(tato){
        const stalk=sprig(53,82,62,24,-3,3.71);
        for(let j=0;j<4;j++){
          const [x,y]=stalk(.23+.177*j),s=j%2?1:-1;
          const branch=sprig(x,y,x+16*s,y-7,-3,2.15);
          for(let i=0;i<3;i++){
            const [u,v]=branch(.27+i*.33);
            leaf(u,v,u+s*(3+i*5),v+(i===1?8:-11),6.4,moss,'#bace8c',s*.47);
          }
        }
        if(stage>1)bloom(62,24,11,5,'#e0c4e5','#7b7097');
        // 陶沿下留一扇剖口，可以看见匍匐茎和埋着的块茎。
        dot(56,87,18,6.44,'#69483b','#936741',1.11);
        pen('M54 78 61 86 67 88M54 78 48 86 44 88M54 81 54 91','#d1ae6a',1.22);
        for(const [x,y,s] of [[45,86,.89],[66,86,1],[54,92,.78]].slice(0,stage)){
          turn(x,y,cos(x)*.54,s,()=>{
            bead(0,0,8.48,'#e6c590','#ac7340',.79);
            for(let i=-1;i<=1;i++)dot(4.53*i,2*sin(i+1),.81,.78,'#825532');
          });
        }
      }else{
        for(let i=0;i<5;i++){
          const a=i*.42-2.41,[x,y]=point(56,base,a,(ripe?41:32)+6*sin(3*i));
          const b=sprig(56,base,x,y,3,1.94);
          if(id==='carrot'){
            for(let j=1;j<6;j++){
              const [u,v]=b(j*.168);
              for(const s of [-1,1])leaf(u,v,...point(u,v,a+s*.81,11-j),2.19,teal,jade);
            }
          }else leaf(56,base,x,y,onion?3.72:9.15,moss,jade,cos(i)*3);
        }
        if(young)return;
        if(pot){
          fill('M38 85Q49 78 74 83L70 102Q59 106 42 102Z',wash(52,83,52,104,'#674838','#996744','#624333'),'#855737',1.15);
          for(let j=0;j<11;j++)dot(56+13*cos(j*2.51),95+5*sin(j*2.63),1.41,.88,j%2?'#dfb47587':'#4a352aa7');
        }
        if(id==='carrot'){
          fill('M42 62Q50 53 68 60Q72 72 55 98Q51 99 42 62',wash(43,56,65,74,'#f4b765','#cd6138'),ink,1.4);
          pen('M46 66l8 1m6 6 7-2m-17 10 7 1','#905235',1.55);
          pen('M54 98q3 2 1 5M47 76l-4 2M62 87l2 3','#976949',.97);
        }else{
          for(let j=-1;j<=1;j++)pen('M55 86q'+(5+j*6)+' 8 '+j*8+' 13','#b9a06d',1.08);
          if(onion){
            fill('M52 57Q55 64 42 67C26 88 65 102 72 79Q75 67 60 63L58 57Z',wash(38,66,73,81,'#f0d883','#c18339','#a15f34'),ink,1.34);
            pen('M55 60Q34 75 54 89M59 63Q79 78 58 90','#f1be6f',1.29);
          }else bead(55,74,16,'#c94762','#f9edda',1.05);
        }
      }
    }else{
      const pea=id==='pea',vine=pea||id==='grape',tea=id==='tea',gourd=id==='melon'||id==='pumpkin';
      let mainStalk;
      const berry=id==='berry',egg=id==='eggplant',tomato=id==='tomato',pepper=id==='pepper';
      if(berry){
        // 草莓从短冠抽出三小叶，果梗向四周弯垂。
        for(const [x,y] of [[29,45],[57,29],[87,39],[55,62]]){
          sprig(55,82,x,y,cos(x)*7,2.27);
          for(let j=-1;j<=1;j++)turn(x,y,j*.99-.13,1,()=>{
            fill('M0 1 Q-9 -1-8-7L-10-9 -8-10 -9-15 -6-15-6-19-4-18Q-1-25 4-21L5-19 7-18 7-15 9-14 8-11 10-10Q9-3 0 1',
              wash(-7,-11,8,-4,j===1?'#abd37e':'#a9c882',moss,stem),ink,1.1);
            pen('M0 0Q-1-8 1-19M0-6l-6-6M0-9l6-6','#d5e8a1',.99);
          });
        }
      }else if(egg||tomato||pepper){
        const bend=egg?8:tomato?-5:2;
        const axis=mainStalk=sprig(55,83,egg?63:pepper?42:59,egg?36:pepper?29:22,bend,3.94);
        for(let j=0;j<5;j++){
          const s=j%2===1?-1:1,[a,b]=axis(.17+j*.207);
          const stemlet=sprig(a,b,a+(egg?13:19)*s,b-(pepper?8:6),s*5,2.22);
          const [x,y]=stemlet(1);
          if(egg){
            turn(x,y,.69*s,1,()=>{
              fill('M0 1Q-16 -2-14-12L-10 -12Q-15-20-7-23L-5-22Q-1-28 1-29Q6-23 8-23Q14-19 10-13L13-13Q17-6 0 1',wash(-11,-19,5,0,'#a2b776',teal,'#4b615b'),ink,1.23);
              pen('M0 0Q-4-11 1-25M-1-8l-8-5M-1-14l9-6','#d5e9ae',1.1);
            });
          }else if(tomato){
            for(let z=0;z<3;z++){
              const [u,v]=stemlet(.32+z*.304);
              leaf(u,v,u+8*s,v+(z===1?6:-10),3.78,moss,jade,s*1.13);
            }
            leaf(x,y,x+15*s,y+sin(j)*7,5.99,teal,jade);
          }else{
            leaf(x,y,x+18*s,y+14,6.46,teal,jade,-s*5);
            leaf(x,y,x+13*s,y-12,4.26,moss,jade,-s*4);
          }
        }
      }else if(vine||gourd){
        const b=mainStalk=sprig(56,83,46,28,-4,3.48,'#786145');
        for(let j=0;j<4;j++){
          const [u,v]=b(.23+j*.222),s=j%2?1:-1;
          const end=sprig(u,v,u+21*s,v-7,-s*5,1.76)(1);
          if(pea){
            leaf(...end,end[0]-11,end[1]-13,6.24,teal,jade);
            leaf(...end,end[0]+11,end[1]-13,6.24,moss,jade);
          }else turn(...end,s*.52,s===1?1:.85,()=>{
            fill('M1 0Q-2-4-7-2L-14-7-11-9-15-17-6-15-7-18 0-24 5-17 4-13 14-16 12-9 9-8 13-7Q12-2 1 0',wash(-12,-16,11,-2,jade,teal,stem),ink,1.21);
            pen('M0 1V-19M0-3l10-8M0-4l-10-8','#d8e7a5',.9);
          });
        }
        pen('M46 28C48 5 70 5 64 15Q58 20 58 12',stem,1.39);
      }else{
        for(const [x,y,d] of (tea?[[38,34,-15],[80,30,17],[53,20,3]]:[[25,41,1],[76,27,-3],[45,18,9],[91,55,3]])){
          const b=sprig(56,83,x,y,d,tea?3.31:2.31,tea?'#7e5a3c':'#775d4f');
          if(!tea&&x===45)mainStalk=b;
          for(let i=0;i<4;i++){
            const [u,v]=b(.23+.232*i),s=i%2?-1:1;
            leaf(u,v,u+s*(12+(tea?7:1)+sin(x)*3),v-(i===3?7:13),tea?4.65:6.81,x<60?teal:moss,jade,s*.91);
          }
        }
      }
      if(tea){
        if(stage>1)bloom(40,33,10,5,cream,'#d6ac6d');
        if(ripe)bloom(74,57,11,6,cream,'#d6ac6d');
        leaf(52,33,46,8,4.05,teal,jade);
      }else if(gourd&&stage===2){
        sprig(54,65,73,47,-5,2.49);
        bloom(73,46,14,5,'#f4c855','#b96332');
      }else if(gourd&&ripe){
        const pumpkin=id==='pumpkin',fruit=pumpkin?'#de8442':'#76ae71';
        sprig(61,54,50,39,4,5.34);
        for(let i=-2;i<=2;i++){
          const d=2-Math.abs(i),h=17+d*1.21;
          dot(56+i*9.16,64.6,12.4,h,wash(0,46,0,86,pumpkin?'#f9c06d':'#acc277',fruit,pumpkin?'#b56532':'#4a7452'),ink,1.15,i*.108);
        }
        if(!pumpkin)for(let i=-3;i<=3;i++)pen('M56 46 q'+i*17+' 17 0 36',stem,2.24);
      }else if(id==='grape'&&stage>1){
        for(let i=0;i<5;i++)for(let j=0;j<5-i;j++)bead(54+8*(j-(4-i)*.5),39+i*8.12,6.15,ripe?'#afa0d2':jade,ripe?'#5b456f':moss);
      }else for(const [x,y,k] of [[34,52,1],[72,41,.95],[56,64,.89]]){
        if(young)continue;
        const tilt=sin(x)*.31,t=[x+sin(tilt)*9*k,y-cos(tilt)*9*k];
        if(berry)sprig(55,81,...t,(x-56)*1.45,2.26);
        else if(mainStalk){
          const [u,v]=mainStalk(y<46?.885:y<56?.69:.524);
          sprig(u,v,...t,(x-u)*.21,2.23);
        }
        turn(x,y,tilt,k,()=>{
          if(!ripe)bloom(0,1,9.83,5,id==='tomato'?straw:cream,'#c0ad74');
          else if(pea){
            fill('M1-9Q17 7-6 24Q-12 12 1-9',moss,ink,1.26);
            for(let j=0;j<4;j++)bead(2-j*j*.7,j*6-1,3.31,jade,moss);
          }else if(id==='blueberry'){
            for(let j=0;j<5;j++){
              const u=7*cos(1.243*j),v=6*sin(1.243*j);bead(u,v,5.88,'#9aafce','#4c5275');dot(u+2,v-2,1.21,1.4,'#343851');
            }
          }else if(id==='berry'){
            fill('M-11-4C-7-13 10-13 11-4 Q11 10 0 16Q-12 9-11-4',wash(0,-10,2,15,'#f78c73','#b4324a'),ink,1.12);
            for(let i=-1;i<=1;i++)for(let j=0;j<3;j++)dot(i*5,-4+5*j,.76,1.24,'#ffe1a1');
          }else if(id==='eggplant')bead(0,4,10,'#a089ac','#4e3b65',1.5);
          else if(id==='pepper')fill('M-8-1Q-9-13 4-8Q14-4 3 13L-10 23Q-4 9-8-1',wash(7,3,-7,11,'#f5ad65','#c34d37'),ink,1.26);
          else bead(0,2,13,'#ed9365','#a63539',.9);
          if(ripe&&!pea&&id!=='blueberry')for(let i=-1;i<=1;i++)leaf(0,-10,i*10,-6,2.5,stem,jade);
        });
      }
    }
  }
  P.plantPlate=paint;
})();
