// 鸣风峡。风口上缘的沙岩被吹成笛嘴，纸穗和羽柏顺同一股暖气长。
// 生境坐标直接取本层地面，没开过的地图也不会在造景时消费或投放资源。
(function loadDepthWind(){
  'use strict';
  const P=window.PP,{hex,MAT:M}=P.g3,B=P.BOTANY,{PI,cos,sin,min,max,abs,hypot,floor,atan2,sqrt}=Math;
  const K=2.83/1.155,T=2*PI,pass=65536;
  const sat=x=>max(0,min(1,x)),smooth=x=>(x=sat(x),x*x*(3-2*x)),ease=(a,b,x)=>smooth((x-a)/(b-a));
  const frac=n=>n-floor(n),rnd=(k,i)=>frac(sin(137.981*k+i*17.3)*41593.861);
  const off=(p,x=0,y=0,z=0)=>[p[0]+x,p[1]+y,p[2]+z];
  const branch=(p,a,r,h=0)=>off(p,r*cos(a),r*sin(a),h);
  const mix=(a,b,k)=>[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k,a[2]+(b[2]-a[2])*k];
  const palette=new Map();
  const rgb=c=>{
    if(typeof c!=='string')return c;
    let color=palette.get(c);
    if(!color){color=hex(c);palette.set(c,color);}
    return color;
  };
  const tone=(c,k)=>{const a=rgb(c);return [min(1,a[0]*k),min(1,a[1]*k),min(1,a[2]*k)];};
  const unit=(x,y,z)=>{const k=hypot(x,y,z)||1;return [x/k,y/k,z/k];};
  const marked=(m,k,fn)=>{const q=m.pick,r=m.sway;m.pk(k);try{fn();}finally{m.pk(q);m.sway=r;}};
  const seedPoint=(L,u,v,h=0)=>{const z=L.ground(u,v);return z==null?null:[u,v,z+h];};
  const center=p=>[p.u,p.v,p.z];
  const breeze=(u,v)=>2.941+.469*sin(u*.038)+.321*cos(v*.108);
  const stone=['#5f5551','#836c59','#aa8a68','#c8a57b','#dfc29a'];
  const clay='#985f3b',lichen='#867846',stoneEye='#3d3838',sand='#d1a765';
  const twig='#735039',bark='#513e36',bast='#b78850',bone='#efe0b7',rust='#ac5634',honey='#dfa15f';
  const moss='#495739',blade='#8c9356',reed='#c7b96f',leaf='#95a465',grass='#c2ba81',black='#1f292d';
  const rod=(m,a,b,r,s,c,mat=M.bark,n=4)=>m.stem(a,b,r,s,c,mat,n);
  // 每颗种子有一道略弯的中脊；同一几何也用于覆羽、草叶和谷壳。两端收尖，轴上不留悬空面。
  function vane(m,root,tip,side,h,base,edge,mat=M.flat,fold=.36){
    const a=mix(root,tip,fold),L=off(a,...side),R=off(a,-side[0],-side[1],-side[2]);
    a[2]+=h;
    m.tri(root,L,a,base,mat).tri(root,a,R,tone(base,1.094),mat);
    m.tri(a,L,tip,edge,mat).tri(a,tip,R,tone(edge,.915),mat);
  }
  const cross=(a,b)=>unit(a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]);
  const delta=(a,b)=>[a[0]-b[0],a[1]-b[1],(a[2]-b[2])/K];
  const paint=(c,d,f)=>mix(rgb(c),rgb(d),sat(f));
  const dot=(p,c)=>({p,c:rgb(c)});
  function seam(m,a,b,c,mat){
    m.triN(a.p,b.p,c.p,a.n,b.n,c.n,a.c,b.c,c.c,mat);
  }
  // 钟乳、风蚀脊和活物都用真实比例的环向和纵向切线插值，避免每三角一块断开的亮斑。
  function loft(m,rings,mat=M.flat,socket=null,jointed=false){
    const h=rings.length,w=rings[0].length;
    for(let j=0;j<h;j++){
      const row=rings[j],last=rings[max(0,j-1)],next=rings[min(h-1,j+1)];
      for(let k=0;k<w;k++){
        const q=(k+1)%w,r=(k+w-1)%w;
        const n=cross(delta(row[q].p,row[r].p),delta(next[k].p,last[k].p));
        row[k].n=hypot(...n)>.91?n:[0,0,1];
      }
    }
    for(let j=0;j<h-1;j++){
      const row=rings[j],next=rings[j+1];
      for(let k=0;k<w;k++){
        const q=(k+1)%w;
        if(socket&&k===socket.i&&j===socket.j&&pocket(m,row[k],row[q],next[q],next[k],socket,mat))continue;
        if(jointed){
          // 同一片蚀面共法线，只有节理两侧分开一点，三角形的对角线仍无折痕。
          const a=row[k],b=row[q],c=next[q],d=next[k];
          const face=cross(delta(c.p,a.p),delta(d.p,b.p));
          const side=v=>({p:v.p,n:unit(...mix(v.n,face,.474)),c:v.c});
          const A=side(a),B=side(b),C=side(c),D=side(d);
          seam(m,A,B,C,mat);seam(m,A,C,D,mat);continue;
        }
        seam(m,row[k],row[q],next[q],mat);
        seam(m,row[k],next[q],next[k],mat);
      }
    }
    return rings[h-1];
  }
  function cap(m,row,p,c,mat=M.flat,reverse=false){
    for(let i=0;i<row.length;i++){
      const q=(i+1)%row.length,a=row[reverse?q:i],b=row[reverse?i:q];
      const apex=dot(p,c);
      apex.n=cross(delta(a.p,p),delta(b.p,p));
      if(hypot(...apex.n)>.93)seam(m,a.n?a:{...a,n:apex.n},b.n?b:{...b,n:apex.n},apex,mat);
    }
  }
  // 弯曲的窄叶、芒和羽片，不沿两条直边生硬折拢。侧脊在转折处仍连续，末端跟随活动的腕羽。
  function ribbon(m,base,elbow,end,width,lo,hi,steps=4,mat=M.flat,taper=.84,round=false){
    const U=rgb(lo),V=rgb(hi),fwd=delta(end,base);
    const normal=cross(fwd,width);
    if(hypot(...normal)<.91)return;
    const n=normal[2]<0?normal.map(v=>-v):normal;
    const half=unit(...width);
    const norms=[-1,1].map(side=>unit(n[0]+.312*side*half[0],n[1]+.312*side*half[1],n[2]+.312*side*half[2]));
    let prev;
    for(let j=0;j<=steps;j++){
      const t=round?.5-.5*cos(PI*j/steps):j/steps,h=t*(1-t),q=mix(mix(base,elbow,t),mix(elbow,end,t),t);
      const spread=.036+.964*sin(PI*t**taper)**.67;
      const tint=mix(U,V,t*.796+h*.836);
      const row=[-1,1].map((d,k)=>({p:off(q,d*spread*width[0],d*spread*width[1],d*spread*width[2]*K),n:norms[k],c:tone(tint,1+.056*d)}));
      if(prev){seam(m,prev[0],prev[1],row[1],mat);seam(m,prev[0],row[1],row[0],mat);}
      prev=row;
    }
  }
  // 风蚀的石笛。正面有偏斜的喇叭口、磨圆的唇缘和内壁，深处才转入暗色孔底。
  // 石笛下半部风化出较小的侧龛。用原来的整条四边形边界接两圈内折砂皮，
  // 深处是有背面的矿层，外缘不比原构型更宽。高处的发声孔和操作台独立。
  function pocket(m,a,b,c,d,s,mat){
    const bounds=[a,b,c,d],lip=[],core=[];
    const plane=(x,y)=>mix(mix(a.p,b.p,x),mix(d.p,c.p,x),y);
    const u=delta(b.p,a.p),v=delta(d.p,a.p),n=cross(u,v);
    const la=hypot(...u),lb=hypot(...v),depth=min(s.r*.228,la*.393,lb*.442);
    if(depth<.012||hypot(...n)<.98)return false;
    const center=plane(.5,.5),lo=rgb('#3e3634'),hi=rgb('#b8956d');
    const surface=off(center,...n.map((f,j)=>-f*depth*(j===2?K:1)));
    const dx=unit(...u),dy=unit(...v);
    for(let k=0;k<8;k++){
      const a=k*PI/4-PI*.75;
      const x=cos(a)*(.346+.085*rnd(s.k,k)),y=sin(a)*(.298+.073*rnd(s.k+39,k));
      const rim=plane(.5+x+.086*y,.494+y);
      const under=mix(surface,rim,.411+.263*rnd(k,s.k+73));
      // 朝下的内壁稍冷。斜向渗水只染亮相反一侧，口外留着旧砂层。
      const lean=n.map((f,j)=>f*.327-dx[j]*x-dy[j]*y);
      lip.push({p:rim,n:unit(...lean),c:paint(hi,'#685147',.23+.271*x+.544*y+.217*rnd(k,s.k))});
      core.push({p:under,n:unit(...lean.map((f,j)=>f+n[j]*.151)),
        c:paint(lo,'#614b39',.287+.483*x-.56*y)});
    }
    const end={p:surface,n,c:lo};
    for(let k=0;k<8;k++){
      const i=(k+1)%8;
      if(!(k%2)){
        const b=bounds[k>>1],e=bounds[((k>>1)+1)%4];
        seam(m,b,e,lip[i],mat);seam(m,e,lip[(k+2)%8],lip[i],mat);seam(m,b,lip[i],lip[k],mat);
      }
      seam(m,lip[k],lip[i],core[i],mat);seam(m,lip[k],core[i],core[k],mat);
      seam(m,core[k],core[i],end,mat);
    }
    return true;
  }
  const strata=['#473d39','#745544','#905e45','#cf9a69','#c8a47b','#665348','#3b3031','#2c2528'];
  // 路边是先有节理，后有偏口的层岩。较圆的石笛只在三处磨圆的作业口出现。
  // 保持风蚀孔为真凹口，横截面压成有温和棱线的扁石，避免几块等高圆笋相接。
  function hoodStone(p,r,h,k,d,f,j,n,x,y,vein,X,Y){
    const angle=.871+T*rnd(k,198),strike=x*cos(angle)+y*sin(angle);
    const hollow=ease(.431,.97,cos(d*3.117+1.21*k)+.257*cos(d*5.-.774*k));
    const whorl=cos(2*d+.665*k),open=n>9;
    const adjust=open?[1,1.067,.893,.714,.976,.88,.806,1.012,.991,.863,.658,.528,.404,.139]:
      [1,1.021,.793,.976,.842,.973,.717,.526,.384];
    const cap=!open&&n<8&&f>1?.147:adjust[j];
    const exposed=ease(.19,.94,f),swell=smooth((f-.28)*3.4);
    const facet=1./(.76+.24*max(abs(x),abs(y)));
    const chipped=.976+.101*vein+.054*whorl-.224*hollow*(.553+.447*swell);
    const plate=r*cap*facet*chipped;
    const u=x*plate*(1.106+.105*whorl)-r*(.109*swell+.233*f*f);
    const v=y*plate*(.746+.175*rnd(k,218))+.181*r*f*cos(.394+k);
    const slope=.097*strike+.045*vein-.071*hollow+.014*whorl;
    const rising=.748+.171*rnd(k,52)-.076*min(1,max(0,h/r-6));
    const z=p[2]+h*(rising*f+(.181+.819*exposed)*slope+.043*strike*sin(PI*f));
    const pos=[p[0]+u*X-v*Y,p[1]+u*Y+v*X,z];
    const shadow=open?[.571,.796,.707,.601,1.032,.891,.69,1.134,1.177,1.114,.593,.436,.285,.224]:
      [.573,.841,.715,1.043,.802,1.021,.572,.476,.21];
    const iron=paint('#605450','#ae805f',.323+.416*exposed+.239*cos(d-.461*k));
    const lime=paint('#786a5a','#d6b98d',.491+.223*strike+.126*vein);
    const sun=paint(iron,lime,sat(.122+(cap>.954&&j>2?.461:.074)+.159*whorl));
    return dot(pos,tone(sun,shadow[j]*(.971+.069*vein-.263*hollow+.04*strike)));
  }
  function flute(m,p,r,h,k,base=0,open=true,n=9,face=null){
    const mouth=k===172;
    const yaw=mouth?.187:breeze(...p)-PI+.479*(rnd(k,37)-.41);
    const X=cos(yaw),Y=sin(yaw),lean=(mouth?.62:.216+.293*rnd(k,22))*r;
    const stretch=.983+.198*rnd(k,8),slim=.778+.28*rnd(k,117);
    const tilt=(mouth?.805:.317+.222*rnd(144,k)),furl=r*(.16+.291*rnd(k+31,24));
    const tops=open?[
      [-.213,.958,0],[.078,1.151,1],[.306,.939,2],[.423,.861,1],[.531,.959,2],
      [.67,.903,1],[.824,.962,2],[.943,.841,3],[.989,.776,4],[1,.682,3],
      [.974,.584,1],[.902,.551,6],[.767,.494,7],[.514,.236,7]]:
      [[-.177,.891,0],[.131,1.094,1],[.421,.965,2],[.749,.821,2],[.927,.667,3],[1,.407,4],[1.017,.121,3]];
    const levels=n>=11?tops:tops.filter((_,j)=>open?![2,4,6,8,11].includes(j):j!==2);
    const hill=k>=464;
    const loc=(j,i)=>{
      const [f,w,l]=levels[j],d=(T*i/n+k*.527+.134*f),x=cos(d),y=sin(d);
      const vein=.441*sin(3*d+1.376*k)+.546*cos(2*d-1.628*k)+.204*sin(5*d+.79*f);
      if(hill)return hoodStone(p,r,h,k,d,f,j,n,x,y,vein,X,Y);
      const swell=r*w*(1+.162*vein+.13*(rnd(18+k,i)-.45));
      const billow=ease(.391,1,f);
      const U=stretch*swell*x*(1-.164*billow)-f*f*lean+furl*sin(5.33*f+.19*k)*.38;
      const V=slim*swell*y+furl*f*cos(k*.163+.816*f);
      const z=p[2]+f*h+r*K*((.151*vein+.192*cos(d-.96*k))*(.093+max(0,f))+
        billow*tilt*x*w-.092*cos(d*4)*sin(PI*f));
      const pos=[p[0]+X*U-Y*V,p[1]+Y*U+X*V,z];
      const c=paint(strata[l],base===1?'#c3a780':'#95644c',base===1?.16:.055);
      return dot(pos,tone(c,.939+.139*vein+.113*rnd(k+19,i)+(f>.44?.028:0)));
    };
    const rows=levels.map((_,j)=>Array.from({length:n},(_,i)=>loc(j,i)));
    let socket;
    if(face!=null){
      const j=rnd(k,9)>.61?1:5;
      const angle=(face-yaw-k*.527-.134*levels[j][0])/T;
      socket={i:floor(frac(angle)*n),j,r,k};
    }
    const before=m.m.length;
    const lip=loft(m,rows,M.rock,socket,hill);
    const end=mix(lip[0].p,lip[n>>1].p,.5);
    end[2]+=(open?-.125:.003)*h;
    cap(m,lip,end,open?'#211f22':strata[3],open?M.flat:M.rock);
    if(mouth){
      // 岩口的细流把铁色留在背风面。凸出的石皮会沿三条不同走向的节理渐薄、断开。
      for(let j=1;j<7;j++){
        const row=rows[j],upper=rows[j+1];
        for(let i=0;i<n;i++){
          if(rnd(j+92,i+9)<(j===4?.182:.434))continue;
          const h=(i+1)%n,d=3.775*j+.271*i;
          const a=row[i].p,b=row[h].p;
          const cold=j===2||j===5;
          const lo=mix(a,upper[i].p,.14+.071*cos(d+1));
          const hi=mix(b,upper[h].p,.17+.09*sin(d));
          const out=u=>branch(u,atan2(u[1]-p[1],u[0]-p[0]),.019+.012*cos(d),.011*cos(1.571*i));
          const c=out(lo),e=out(hi);
          const shale=paint(cold?'#594232':'#80634a',cold?'#8c6e4d':'#cfb089',.59+.31*cos(2.9*i+j));
          m.tri(a,b,e,shale,M.rock).tri(a,e,c,tone(shale,.786),M.rock);
          if(j===4||rnd(2*j,i)>.612){
            const f=mix(lo,hi,.416);
            m.tri(c,e,off(f,0,0,.056),cold?'#87785a':'#c69967',M.rock);
          }
        }
      }
      // 暖气上升的背面沿细裂缝留下淡色盐霜，其余面保留褐色。
      for(let j=0;j<n;j++){
        const a=rows[7][j].p,b=rows[8][j].p,c=rows[9][j].p;
        if(j%3===1)continue;
        const q=off(b,-.006,0,.012);
        ribbon(m,a,q,c,[.013,.016,.003],bast,'#d0a57e',3,M.stone);
      }
    }
    return {extra:(m.m.length-before)/3-n*(2*rows.length-1),lip:rows[open?levels.length-5:levels.length-2].map(v=>v.p),rows};
  }
  // 低矮基石沿原坡面变形，含风化角和一条薄矿层。最底圈压进地面，边缘没有悬起的光缝。
  function ledge(m,L,p,r,h,angle,k,c=stone[1],n=8,mat=M.rock,weathered=false){
    const rows=[],u=cos(angle),v=sin(angle),e=.462+.291*rnd(k,6);
    const shape=weathered?[[0,.768,.52],[.142,.991,.788],[.357,.949,.952],[.423,.896,.674],
      [.489,.951,.982],[.684,.92,1.013],[.846,.756,.892],[.923,.731,1.182],[1,.539,1.067]]:
      [[0,.869,.56],[.192,1,.818],[.769,.841,.98],[1,.503,1.053]];
    for(const [t,w,light] of shape){
      const row=[];
      for(let j=0;j<n;j++){
        const a=T*j/n+.108*t,s=(.862+.217*rnd(k,j))*r*w;
        const f=s*cos(a)+.126*t*r,g=e*s*sin(a);
        const x=p[0]+u*f-v*g,y=p[1]+u*g+v*f;
        const dz=L.ground(x,y)??p[2];
        const z=dz*(1-t)+p[2]*t-.041*(1-t)+h*t*(.767+.382*rnd(k+53,j));
        row.push(dot([x,y,L.index===3&&mat===M.moss?min(z,dz+.371):z],tone(c,light*(.867+.166*rnd(k+17,j)))));
      }
      rows.push(row);
    }
    const lip=loft(m,rows,mat);
    cap(m,lip,off(p,0,0,.992*h),tone(c,1.041),mat);
  }
  // 主干顺风折弯，露根的末端逐个压进真坡面。老枝只在背风面留针叶，枝梢暖些。
  // 迎风枝每一束只随自己的节间摆动，锚点风权为零，梢端使用纵谷叶簇图集里的针束。
  // 三段弧面围着实枝错开，既有横展的枝条也有向上指的当年梢。没有随相机转的平片。
  function needleTwig(m,p,a,reach,up,k,shadow,lit){
    const seed=rnd(k,43),angle=a+.648*(seed-.41);
    const col=2+(k%3===1?1:0),id=1+col*63+32;
    const light=paint(lit,'#bcc97b',.116+.178*rnd(k,75));
    const nx=-sin(a),ny=cos(a),skew=(seed-.5)*.153;
    let last;
    for(let j=0;j<=3;j++){
      const u=[0,.297,.688,1][j],s=u*(1.-u);
      const bend=up*u+reach*(.754+.436*seed)*s;
      const mid=branch(p,a+skew*s*4,reach*u,bend);
      const width=reach*(.419+.197*rnd(k+1,62))*(j===0?.676:j===1?.982:j===3?.794:1);
      const turn=angle+(u-.421)*(.937+rnd(k,63)*.736);
      const x=nx*width*cos(turn),y=ny*width*cos(turn);
      const z=K*width*sin(turn),flex=j===0?0:j===1?2:j===2?4:6;
      const code=4194304+flex*262144+3*65536+[253,179,79,1][j]*256+id;
      const peg=(1+(col+127.5/256)*63.5-id)/31;
      const row=[-1,1].map(side=>{
        const d=side-(j===0?peg:0),v=off(mid,x*d,y*d,z*d);
        const n=unit(nx*side*.173+.527*cos(a),ny*side*.173+.527*sin(a),.721+.236*cos(turn));
        const c=paint(shadow,light,u*(.887+.129*side)+.126*seed);
        return {p:v,n,c,code:code+side*31};
      });
      if(last){
        const draw=(a,b,c)=>{
          seam(m,a,b,c,M.leaf);
          const v=m.w.length;m.w[v-3]=a.code;m.w[v-2]=b.code;m.w[v-1]=c.code;
        };
        draw(last[0],last[1],row[0]);draw(row[0],last[1],row[1]);
      }
      last=row;
    }
  }
  // 树干从迎风一侧的盘根连续收进枝杈。埋回坡下的外缘和紧贴斜坡的根颈共用同一列顶点。
  function pineFoot(m,L,p,r,a,k,low,block,fork,shoulder,tip){
    const lean=.149*sin(k*1.204),H=block[2]-low[2];
    const axis=[
      [p,.478],[p,.457],[p,.431],[p,.383],[low,.352],
      [branch(low,a+1.89,.214*r,.328*H),.319],
      [branch(low,a+.846,.233*r,.605*H),.286],
      [block,.289],[mix(block,fork,.29),.243],[mix(block,fork,.57),.216],
      [fork,.182],[shoulder,.113],[tip,.047]
    ];
    const rings=[],n=18;
    for(let level=0;level<axis.length;level++){
      const [p0,w]=axis[level],dir=delta(axis[min(axis.length-1,level+1)][0],axis[max(0,level-1)][0]);
      const normal=level<4?[0,0,1]:unit(...dir);
      const x=cross([0,1,0],normal),y=cross(normal,x),t=level/12;
      const row=[];
      for(let i=0;i<n;i++){
        const angle=i*T/n+k*.169+.369*t+.063*sin(i*2.42+k)+.075*sin(1.191*level+k);
        const side=cos(5*angle+k+.614*t)+.671*cos(3*angle-.872*k);
        const knuckle=ease(.476,1.487,side),ridge=rnd(k,i+17);
        const q=.953+.076*sin(i*4.174+k+2.12*t)+.063*side;
        const v=x.map((e,j)=>e*cos(angle)+y[j]*sin(angle));
        const spread=(w*q+.079*lean*sin(angle))*r;
        let point;
        if(level<4){
          // 岩松的根颈缩入土里，少数支脉才越过土面。不用等高的一整圈裙边。
          const heel=[1.026,.919,.789,.648][level];
          const span=r*(heel*(.614+.146*ridge)+knuckle*[.401,.303,.246,.123][level]);
          point=branch(p,angle+.044*(3-level)*sin(k+i),span);
          const ground=L.ground(...point)??p[2],h=p[2];
          const z=max(.011,.123*(ridge-.36)+knuckle*(.151+.143*level));
          const pos=level===0?ground-.331:level===1?ground-.187+.361*r*z:
            level===2?max(ground-.09,h-.198)+.067*r+.488*r*z:
            min(low[2]-.144,max(ground,h)+r*(.471+1.162*z));
          point[2]=level?max(pos,rings[level-1][i].p[2]+.053):pos;
        }else point=off(p0,v[0]*spread,v[1]*spread,v[2]*spread*K);
        const dead=paint('#51423a','#937159',.183+ridge*.452+.135*side);
        const light=paint('#66534a','#947655',.131+.277*ridge);
        const dry=paint(dead,light,smooth(.791*t+.217*side));
        const color=paint(dry,'#425338',level<4?.117*knuckle+.087:0);
        const damp=level<4?[.356,.527,.789,.919][level]:1;
        row.push({p:point,n:v,c:tone(color,damp*(.674+.216*q+.149*ridge))});
      }
      rings.push(row);
    }
    for(let i=0;i<n;i++)for(let j=0;j<rings.length;j++){
      const q=rings[j][i],d=rings[j][(i+1)%n],b=rings[j][(i+n-1)%n];
      const forward=rings[min(j+1,rings.length-1)][i],back=rings[max(j-1,0)][i];
      const normal=cross(delta(d.p,b.p),delta(forward.p,back.p));
      if(hypot(...normal)>.92)q.n=normal;
    }
    for(let j=1;j<rings.length;j++)for(let i=0;i<n;i++){
      const row=rings[j],old=rings[j-1],end=(i+1)%n,s=old[i],d=old[end],b=row[end],u=row[i];
      seam(m,s,d,b,M.bark);seam(m,s,b,u,M.bark);
      B.ridges(m,m.m.length-6,n,i,.397+.05*(j-1),.397+.05*j);
    }
    for(let j=0;j<n;j++){
      const x=rings.at(-1)[j],y=rings.at(-1)[(j+1)%n];
      m.tri(x.p,y.p,tip,x.c,M.bark);
    }
    // 根须只有一小节露出，外端沿实时坡面埋回。每条从根颈内起，不在林道上空横伸。
    for(let j=0;j<3;j++){
      const d=a+2.172*j+.625*rnd(k,j+13),len=r*(.886+.443*rnd(k,j+71));
      const heel=branch(p,d,.147*r,(.641+.294*rnd(k,j+83))*r);
      const mid=branch(p,d+.183*sin(7.85*j+k),len*.642);
      const toe=branch(p,d-.153*cos(k+8*j),len);
      mid[2]=L.ground(...mid)??p[2];toe[2]=L.ground(...toe)??mid[2];
      if(abs(mid[2]-p[2])>.57||abs(toe[2]-mid[2])>.53)continue;
      mid[2]+=(.054+.072*rnd(k,j+64))*r;toe[2]-=.216*r;
      B.twig(m,[heel,mid,toe],.137*r,.029*r,j%2?'#473d33':'#403932',M.bark,4);
    }
  }
  function flagPine(m,L,p,r,a,k){
    const aged=rnd(k,29),split=rnd(33,k);
    const low=branch(p,a-1.422,.112*r,2.697*r);
    // 低枝原先横穿角色眼位。树干下段保留站位，枝下的风道抬到可供各体型安全通行的高度。
    const lift=7.173+.619*rnd(k,62);
    const block=branch(p,a-.428+.811*split,(.181+.246*aged)*r,3.01*r+lift);
    const fork=branch(p,a+.264*(split-.46),(.763+.469*split)*r,(5.71+.761*aged)*r+lift);
    const shoulder=branch(fork,a+.462-.426*split,(.803+.162*split)*r,(1.721-.684*aged)*r);
    const tip=branch(shoulder,a-.244*aged,(.881+.126*split)*r,(.427+.421*aged)*r);
    let twigFaces=0;
    const wood=B.twig,lo=hex('#293f38'),leaf=hex('#426350'),hi=hex('#94a566');
    pineFoot(m,L,p,r,a,k,low,block,fork,shoulder,tip);
    for(let j=0;j<7;j++){
      const origin=j<3?mix(block,fork,.291+j*.273):j<5?mix(fork,shoulder,.453*(j-3)):mix(shoulder,tip,.398*(j-5));
      const d=a+(j%2?1:-1)*(.218+1.006*rnd(k,j+5)),len=r*(2.274-.149*j);
      const old=1.-j/6;
      const elbow=branch(origin,d,len*(.339+.176*split+.17*rnd(k,j+379)),r*(.438+rnd(k,12+j)-.275*old));
      const end=branch(elbow,a+(d-a)*(.073+.27*rnd(281+k,j)),len*(.497+.097*aged),(.662+.481*rnd(k,j+89))*r);
      wood(m,[origin,elbow,end],r*(.12-.012*j),.018*r,j&1?twig:bark,M.bark,5);
      if(j<3){
        const junction=mix(origin,elbow,.439+.456*rnd(k,j+43));
        const angle=d+(j===1?1:-1)*(.716+.597*rnd(k,j+83));
        const joint=branch(junction,angle,len*.299,(.159+.573*rnd(j+23,k))*r);
        const sprout=branch(joint,a+.465*(angle-a),len*(.183+.236*rnd(k+77,j)),.508*r);
        const start=m.m.length;
        wood(m,[junction,joint,sprout],(.052-.006*j)*r,.011*r,j&1?bark:twig,M.bark,3);
        twigFaces+=(m.m.length-start)/3;
      }
      for(let i=0;i<5;i++){
        const pt=mix(elbow,end,i/4),d=a+(i%2?1:-1)*(.397+1.061*rnd(j+k,i));
        const h=r*(1.069+.475*rnd(k+i,j)),tint=mix(leaf,hi,.184+.09*i+.176*rnd(k,j*i));
        for(let s=0;s<4;s++){
          const c=k*191+47*j+4*i+s;
          const u=d+(s-1.41)*(.552+.177*aged)-.207*rnd(c,16);
          const len=h*(.719+.358*rnd(c,96));
          const up=h*((s===2?.679:.316)+.357*rnd(c,754)-.096*(i%2));
          needleTwig(m,pt,u,len,up,c,j>3?leaf:lo,tint);
        }
      }
      if(j<4){
        const cone=off(end,0,0,-.449*r);
        kernel(m,cone,end,.057*r,j+k,false);
      }
    }
    return twigFaces;
  }
  // 叶鞘从节间长出，先向上展开再柔软地下坠。芒尖从每一枚籽粒的窄端接出。
  function sprig(m,p,a,h,w,rise,k,bright=false,n=4){
    const tilt=(rnd(k,3)-.5)*.44;
    const tip=branch(p,a+tilt,h,rise),arc=branch(p,a-.171*tilt,h*.49,rise*.66+.769*h+.55*w);
    const q=bright?paint('#978452','#c0ac68',rnd(1,k)):paint('#63753f','#9da067',rnd(1,k));
    ribbon(m,p,arc,tip,[-w*sin(a),w*cos(a),w*(.7*rnd(k,12)-.33)],bright?'#605538':'#414832',q,n);
  }
  function kernel(m,p,end,w,k,rich){
    const tangent=delta(end,p),a=atan2(tangent[1],tangent[0]);
    const dx=-sin(a),dy=cos(a);
    const c0=paint('#94502c','#be8951',rnd(k,3)),c1=paint('#d9a454','#f0d5a1',rnd(k,4));
    if(!rich){
      ribbon(m,p,off(mix(p,end,.52),0,0,.053),end,[w*dx,w*dy,.16*w],c0,c1,3);
      return;
    }
    const across=cross(tangent,[dx,dy,0]),n=6;
    const bow=f=>{
      const q=mix(p,end,f);
      return off(q,-.502*w*across[0],-.502*w*across[1],-.502*w*across[2]*K);
    };
    const rings=[.316,.701].map((f,j)=>Array.from({length:n},(_,i)=>{
      const d=T*i/n+.108*j,g=cos(d)*w,h=sin(d)*w*.741;
      return dot(off(bow(f),g*dx+h*across[0],g*dy+h*across[1],h*across[2]*K),
        paint(c0,c1,.27+.612*f+.181*sin(d)));
    }));
    loft(m,rings);cap(m,rings[0],p,c0,M.flat,true);cap(m,rings[1],end,c1);
  }
  function oat(m,p,h,a,k,rich=false,gold=.5){
    const waist=branch(p,a,h*.026,h*.465),mid=branch(waist,a,h*.039,h*.224);
    const tip=branch(mid,a,h*.157,h*.243),side=[-sin(a),cos(a)];
    const color=paint('#667344','#ab8c53',gold);
    rod(m,p,waist,h*.0068,h*.0053,color,M.flat,4);
    rod(m,waist,mid,h*.0053,h*.0045,color,M.flat,3);
    rod(m,mid,tip,h*.0045,h*.0024,grass,M.flat,3);
    const n=rich?6:5;
    for(let i=0;i<n;i++){
      const turn=i%2?-1:1,u=i/(n+.21),at=mix(mid,tip,u);
      const len=h*(.046-.012*u);
      const q=branch(at,a+turn*(.59-.169*u),len,h*(.135-.058*u));
      kernel(m,at,q,len*(rich?.226:.182),k*31+i,rich);
      if(rich){
        const peak=branch(q,a+turn*.186,.081*h,(.087+.021*sin(i*1.93))*h);
        const t=.0028*h;
        ribbon(m,q,off(mix(q,peak,.488),0,0,t*7),peak,[t*side[0],t*side[1],.0013],bast,bone,2);
      }
    }
    for(let j=0;j<(rich?4:2);j++){
      const at=mix(p,waist,.03+j*.269);
      const d=a+(j%2?-1:1)*(.738+1.42*rnd(k,j));
      sprig(m,at,d,(.12+.104*rnd(k+1,j))*h,.0175*h,h*(.149+.213*rnd(k+5,j)),k*173+j,j===3||gold>.83,rich?6:4);
    }
  }
  const ventRoot=p=>off(p,.043,.081,-.156);
  function vent(m,L,p){
    const pipe=flute(m,ventRoot(p),.618,3.366,172,0,true,21);
    flute(m,off(p,.314,-.497,-.137),.347,2.46,275,0,true,13);
    flute(m,off(p,.189,.497,-.119),.381,1.563,163,1,true,12);
    for(let j=0;j<9;j++){
      const a=j*2.397+.196,r=.581+.181*rnd(2,j),k=31+j;
      const [x,y]=branch(p,a,r),q=seedPoint(L,x,y,-.094);if(!q)continue;
      const side=sin(a);
      const h=.421+.691*rnd(k,12);
      ledge(m,L,q,.265+.138*rnd(k,21),h,a+1.173,k,side<-.46?'#704c37':stone[j%3],8,M.rock,true);
      const front=branch(p,a,r+.072),grassRoot=seedPoint(L,front[0],front[1],-.048);
      if(!grassRoot)continue;
      for(let i=0;i<5;i++)sprig(m,grassRoot,a+1.096*sin(i*1.9),.213+.135*rnd(k,7+i),.037,
        h*(.596+.57*rnd(k,i+7)),k+i*19,j%2===1,5);
    }
    // 岩缝上几小块附着地衣，最下层泥色比顶端潮暗。
    for(let j=2;j<7;j++){
      const row=pipe.rows[j];
      for(let i=1;i<row.length;i++){
        if(rnd(j*13,i)<.721)continue;
        const a=row[i].p,b=row[(i+1)%row.length].p;
        const q=mix(a,b,.37);
        const d=atan2(q[1]-p[1],q[0]-p[0]);
        for(let g=0;g<3;g++)sprig(m,q,d+(g-1)*.742,.102+.079*rnd(41*i,g),.034,.087+.197*rnd(g,i),i*13+g,g===2,4);
      }
    }
  }
  function headland(m,L,p){
    // 一圈落粒与被风打倒的旧穗。中部留给随风、手势和结实量伸展的活穗。
    for(let j=0;j<23;j++){
      const a=j*2.398,scale=.441+.428*rnd(186,j);
      const [x,y]=branch(p,a,scale),q=seedPoint(L,x,y,-.094);
      if(!q)continue;
      const old=x<p[0]-.237,r=old?.937+1.116*rnd(39,j):1.56+1.691*rnd(368,j);
      const b=breeze(x,y)+(rnd(41,j)-.5)*1.385;
      oat(m,q,r,b,610+j,old?j%4===1:j%2===1,old?.976:.651);
      // 风向下侧夹着小叶和前一茬留下的细梗。地面与主穗之间保留几段不同高度的返青。
      if(j%2===1){
        for(let i=0;i<5;i++){
          const d=a+i*2.384;
          sprig(m,q,d,.124+.193*rnd(i+j,27),.036,.263+.59*rnd(i,j+36),i+j*134,i===2,5);
        }
      }
      if(old){
        const [tx,ty]=branch(q,b,r*.482),end=seedPoint(L,tx,ty,.063);
        if(end)rod(m,q,end,.031,.006,bast,M.bark,3);
      }
    }
    for(let j=0;j<6;j++){
      const a=j*2.749;
      B.leaf(m,off(p,.281*cos(a),.346*sin(a),-.034),a,.544,.887,2.14,.197,
        moss,j%2?leaf:blade,371+j,0,4,4);
    }
  }
  const nestAt=p=>off(p,.078,.025,2.384);
  function nest(m,L,p){
    const q=nestAt(p),wood=P.CITY.rootLine;
    // 暗色岩架上托着被风压倒的老枝，几道枯枝交叉承重。枝梢被巢底裹住，不穿进窝心。
    ledge(m,L,off(p,.153,-.072,-.069),.896,1.942,.571,155,'#605550',13,M.rock,true);
    ledge(m,L,off(p,-.346,.133,-.029),.741,1.076,2.012,92,'#7b6d56',11,M.rock,true);
    const path=(a,r,z)=>off(q,.931*r*cos(a),.798*r*sin(a),z+.043*sin(3*a+.4));
    const point=(a,r,z)=>path(a,r*(1+.036*sin(3*a+.621))+.023*sin(8*a),z);
    const root=off(p,.121,-.132,1.31);
    for(let i=0;i<4;i++){
      const a=i*1.523+.55;
      const base=branch(p,a+.349,.518);
      const elbow=path(a+.331,.641,-1.139),middle=point(a,.836,-.36),tip=point(a-.723,1.037,.143);
      wood(m,[seedPoint(L,base[0],base[1],-.21),elbow,middle,tip],.162,.035,i%2?bark:twig,M.bark,6);
      wood(m,[root,mix(elbow,middle,.46),point(a+.471,.974,.185)],.113,.021,bark,M.bark,5);
      const bud=branch(tip,a,.153,.25);
      wood(m,[mix(middle,tip,.628),tip,bud],.027,.011,twig,M.bark,4);
      for(let j=0;j<4;j++){
        const d=a+(j-1.5)*.928;
        sprig(m,bud,d,.152+.06*rnd(i+1,j),.051,.052+.179*rnd(j+51,i),j+i*9,j%3===0,5);
      }
    }
    const shade='#584432',straw='#b99460';
    const shape=[[-.716,.431,shade],[-.497,.727,shade],[-.24,.853,twig],[.039,.931,twig],[.315,.964,bark],
      [.487,.901,straw],[.453,.827,straw],[.271,.764,twig],[.069,.638,'#756248'],[.039,.433,'#655139'],[.024,.17,shade]];
    const rim=shape.map(([z,r,c])=>Array.from({length:28},(_,i)=>{
      const a=i*T/28;
      return dot(point(a,r,z+.037*cos(a*4.28)*r*r),tone(c,.816+.282*rnd(i,44)));
    }));
    cap(m,loft(m,rim,M.soil),off(q,0,0,.02),shade,M.soil);
    // 有长枝从老结穿过，也有短枝在边缘断开。交叠的麻色、晒白的芦苇和细软绒羽分开塑形。
    for(let j=0;j<19;j++){
      const stack=[],a=2.399*j,d=(1.841+.964*rnd(j,9))/11;
      for(let i=0;i<=11;i++){
        const t=a+i*d,h=-.349+(j%7)*.114+.096*cos(t*2+j*1.77)+.082*i/11;
        const r=.767+.222*ease(-.49,.217,h)+.029*sin(4*t+j);
        stack.push(point(t,r,h));
      }
      wood(m,stack,.026+.018*rnd(j,84),.007,[twig,straw,bark,bast,'#ad8352','#927447'][j%6],M.bark,4);
    }
    for(let j=0;j<106;j++){
      const a=j*2.397,r=.903+.113*rnd(j,82),z=.317+.195*rnd(j,3);
      const root=point(a-.278,.897,z-.146),knee=point(a,r+.048,z+.196*rnd(j,41));
      const end=point(a+.158,.962,z+.078*(j%2?1:-1));
      ribbon(m,root,knee,end,[.023*cos(a),.022*sin(a),.009],j%2?twig:bast,j%3?'#b59a6a':'#d0bf89',4);
    }
    // 窝心贴着鸟爪，深淡绒羽沿着凹面而不是悬在空气里。
    for(let j=0;j<72;j++){
      const a=j*2.432,r=.054+.546*sqrt((j+.38)/72),z=.046+.127*r*r;
      const root=point(a-.463,r,z-.056),end=point(a+.512,r+.007,z+.018);
      const knee=point(a,r+.062,z+.086*rnd(5,j));
      ribbon(m,root,knee,end,[.044*cos(a),.044*sin(a),.013],j%4?twig:stoneEye,
        j%3===0?'#c8b086':j%3===1?'#917044':'#9a916c',4,M.flat);
    }
    for(let i=0;i<8;i++){
      const a=i*2.391,b=branch(p,a,.726),base=seedPoint(L,b[0],b[1],-.046);
      for(let k=0;k<6;k++){
        sprig(m,base,a+sin(k*2.41),.312+.128*rnd(i,k),.038,.31+.74*rnd(k,i+32),k+i*6,i%4===1,5);
      }
    }
  }
  function works(m,L,pin){
    const fn=[vent,headland,nest][pin.at];
    const p=center(pin);
    marked(m,7800+pin.at,()=>fn(m,L,p));
    L.solids.push({u:pin.u,v:pin.v,r:[.984,.782,1.038][pin.at],z:pin.z-.262,h:[4.208,4.467,3.168][pin.at]});
  }
  const far=(L,x,y,n)=>L.pins.every(p=>(x-p.u)**2+(y-p.v)**2>n*n)&&
    [L.start,L.end].every(p=>(x-p.u)**2+(y-p.v)**2>(n+9.69)**2);
  function plants(m,L,budget){
    let sockets=0,branchlets=0,shales=0;
    const start=m.m.length,count=()=> (m.m.length-start)/3-sockets-branchlets-shales;
    const groups=[],flag=[],pipes=[],groves=[],bits=[];
    const dry=(u,v)=>L.ground(u,v)!=null&&L.water(u,v)==null;
    const level=(x,y,r)=>{
      const z=L.ground(x,y);
      for(let j=0;j<11;j++){
        const a=j*T/11,u=x+r*cos(a),v=y+r*sin(a);
        if(L.edge(u,v)<.553||abs(L.ground(u,v)-z)>6.944)return false;
      }
      return true;
    };
    const free=(x,y,r)=>groups.every(g=>hypot(x-g.x,y-g.y)>g.r+r);
    const block=(p,r,h)=>L.solids.push({u:p[0],v:p[1],z:p[2]-.41,h:h+.41,r});
    // 侧吹的岩笛有偏口、斜肩。只认石体实点，周围的灌丛和飞沫不扩大占地。
    const pipeBlock=(p,r,h,start)=>{
      let radius=r,lo=p[2]-.41,hi=p[2]+h;
      for(let i=3*start;i<m.p.length;i+=3){
        lo=min(lo,m.p[i+2]);hi=max(hi,m.p[i+2]);
        radius=max(radius,hypot(m.p[i]-p[0],m.p[i+1]-p[1])-.114);
      }
      L.solids.push({u:p[0],v:p[1],z:lo,r:radius,h:hi-lo});
    };
    const mark=(x,y,r)=>groups.push({x,y,r});
    const probe=(k,margin=2)=>{
      const i=(k*17+11)%L.seg.length,s=L.seg[i],fraction=rnd(84,k),q=mix(s.a,s.b,fraction);
      const normal=atan2(s.dy,s.dx)+(rnd(k,14)>.5?1:-1)*PI*.5;
      return branch(q,normal,margin+rnd(k,3)*(s.a[3]+(s.b[3]-s.a[3])*fraction-margin));
    };
    // 先种树和岩笛。将偏冠朝向固定谷风，投影伸进道路之前树梢已经高过角色。
    for(let j=0;j<320&&flag.length<17&&count()<budget*.284;j++){
      const [x,y]=probe(j+49,6.71);
      if(!dry(x,y)||!free(x,y,3.87)||!far(L,x,y,5.7)||L.clear(x,y)<6.31||!level(x,y,5.629))continue;
      const p=seedPoint(L,x,y,-.048),r=.776+.463*rnd(j,19),a=breeze(x,y);
      const [tx,ty]=branch(p,a,3.76*r);
      if(L.clear(tx,ty)<4.33||L.edge(tx,ty)<1.08)continue;
      const trunk=m.m.length;
      branchlets+=flagPine(m,L,p,r,a,j+512);hardLimit(m,L,trunk,2.146,true);block(p,.667*r,7.21*r);
      mark(x,y,2.26*r);flag.push(p);
    }
    // 峡口的风蚀孔洞成组出现，避免封路或把一排管子放在地上。
    for(let j=0;j<310&&pipes.length<24&&count()<budget*.428;j++){
      const [x,y]=probe(j+304,6.461);
      if(!dry(x,y)||!free(x,y,2.72)||!far(L,x,y,6.35)||L.clear(x,y)<5.514||!level(x,y,2.87))continue;
      const p=seedPoint(L,x,y),a=breeze(x,y)+1.58,h=3.806+5.518*rnd(3,j);
      const r=.667+.462*rnd(8,j);
      const q=off(p,0,0,-.227);
      const holder=m.m.length;
      // 洞口偏离盛行风，面向岩壁较少、略避正面径流的一侧。
      const direction=atan2(L.clear(x,y-.48)-L.clear(x,y+.48),
        L.clear(x-.48,y)-L.clear(x+.48,y))+.683*(rnd(937,j)-.44);
      const {extra}=flute(m,q,r,h,j+634,0,true,11,direction);
      sockets+=extra;
      hardLimit(m,L,holder);
      pipeBlock(p,r*.982,h+1,holder);
      for(let i=0;i<3;i++){
        const [u,v]=branch(p,a+i*2.066,r*(.89+.346*rnd(i,j)));
        const foot=seedPoint(L,u,v,-.271);if(!foot||!dry(u,v)||abs(foot[2]-p[2])>2.39)continue;
        const z=h*(.256+rnd(i+3,j)*.453);
        const piece=m.m.length;
        flute(m,foot,r*(.41+.216*rnd(i,j+38)),z,464+j*31+i,0,i!==2,6);
        hardLimit(m,L,piece);
        pipeBlock(foot,.522*r,z+.36,piece);
        if(i===1)B.thicket(m,off(foot,0,0,.263),1.031,j+72,moss,leaf,4);
      }
      const lee=direction-.373+.92*rnd(j,131);
      for(let i=0;i<3&&shales<504;i++){
        if(i!==0&&rnd(107+j,i)<.4)continue;
        const [u,v]=branch(p,lee+(i&1?.313:-.161),r*(1.127+.488*i));
        const point=seedPoint(L,u,v,-.019);
        if(!point||!dry(u,v)||abs(point[2]-p[2])>.753||L.clear(u,v)<4.236)continue;
        const before=m.m.length,size=(.423+.215*rnd(j+381,i)-i*.139)*r;
        ledge(m,L,point,size,min(.306,size*(.421+.133*rnd(i,j+41))),a+.961+.687*i,j+89,
          i===2?'#937560':'#71635a',4);
        shales+=(m.m.length-before)/3;
      }
      mark(x,y,2.49);pipes.push(p);
    }
    // 岩壁上的低龛向谷内略探，腐叶、耐旱小叶和垂须沿同一条节理向下生长。
    const crags=[];
    for(let j=0;j<2370&&crags.length<31&&count()<budget*.652;j++){
      const x=L.xmin+rnd(8701,j)*(L.nx-1)*L.step,y=L.ymin+rnd(j,428)*(L.ny-1)*L.step;
      const edge=L.edge(x,y);
      if(edge<1.48||edge>4.263||L.clear(x,y)<5.39||!far(L,x,y,4.158)||!free(x,y,2.272)||!dry(x,y))continue;
      if(!level(x,y,1.827))continue;
      const n=atan2(L.edge(x,y+.47)-L.edge(x,y-.47),L.edge(x+.47,y)-L.edge(x-.47,y));
      const p=seedPoint(L,x,y,-.061),r=.874+.287*rnd(j,73),z=1.363+2.429*rnd(j,12);
      const a=n+1.591;
      // 地表石与立石共享石座。向内向上生长，下端各自落回原三角网。
      ledge(m,L,p,r,z,a,j+501,'#695041',7);
      block(p,.895*r,z+.175);
      for(let i=0;i<2;i++){
        const pt=branch(p,a+PI*i,r*.656),q=seedPoint(L,pt[0],pt[1],-.141);
        if(!q||abs(q[2]-p[2])>1.139)continue;
        const h=z*(.345+.435*rnd(j,i+37));
        ledge(m,L,q,r*.591,h,a+.411*i,j+1683,'#9f7758',6);
        if(h>.586)block(q,.512*r,h+.14);
      }
      // 叶床跨在两侧石缝，草根沿岩面返绿。更干的裸岩只留斜向的细矿层。
      const wet=rnd(j,705)>.37,at=branch(p,n,r*.163,.886*z);
      const broad=wet?'#67774a':'#8f754f';
      if(wet)ledge(m,L,off(at,0,0,-.117*z),.552*r,.312*z,a,j*31+16,'#4f6341',7,M.moss);
      for(let i=0;i<13;i++){
        const d=a+(i%2?1:-1)*(.152+1.133*rnd(j,i+11)),t=n+1.631*sin(i*1.233);
        const root=branch(p,d,.371*r);
        const start=off(root,0,0,z*(.663+.191*rnd(j+28,i)));
        if(wet){
          const long=.553+.531*rnd(j+64,i);
          const side=branch(start,t,long*.685,.293*long),end=branch(side,t,.249*long,-.726*long);
          ribbon(m,start,side,end,[-.122*sin(t),.122*cos(t),.046],moss,
            i%2?broad:i%3?grass:blade,4);
          if(i%3===1){
            const bud=off(mix(side,end,.36),0,0,-.306*long);
            const trunk=branch(start,t,.752*long,-.221*long);
            rod(m,start,trunk,.021,.013,twig,M.bark,3);
            kernel(m,trunk,bud,.049,j*31+i,false);
          }
        }
        const pt=branch(p,t,r*(.682+.452*rnd(j+287,i)));
        const base=seedPoint(L,pt[0],pt[1],-.046);if(!base)continue;
        if(i%4===1)ledge(m,L,base,.317*r,.171+.262*rnd(i,j),d,615+j,wet?'#626349':'#89593d',5);
        else sprig(m,base,t,.219+.347*rnd(j,i),.066*r,.41+.617*rnd(j*3,i),j+i*227,!wet,5);
      }
      crags.push(p);mark(x,y,1.413);
    }
    // 高处石缝的簇状银穗在气流下折弯，近水的叶群偏青，干岩上的穗尖带一点暖色。
    for(let k=0;k<660&&count()<budget*.832;k++){
      const [x,y]=probe(k+700,2.307),z=L.ground(x,y);
      if(z==null||!dry(x,y)||!free(x,y,1.294)||!far(L,x,y,3.98)||L.clear(x,y)<2.734||!level(x,y,2.37))continue;
      const n=6+floor(7*rnd(88,k)),a=breeze(x,y);
      const silver=rnd(k,332)>.45,near=L.sheets.some(s=>hypot(x-s.x,y-s.y)<s.rx+4);
      for(let i=0;i<n;i++){
        const [u,v]=branch([x,y,0],k+i*2.398,.881*sqrt((i+.1)/n));
        const q=seedPoint(L,u,v,-.076);
        if(!q||L.water(u,v)!=null||L.clear(u,v)<2.516||abs(q[2]-z)>1.77)continue;
        const h=(.918+.724*rnd(k,i))*(1.37-.83*i/n),spin=a+.74*(rnd(k+5,i)-.59);
        if(silver&&!near)oat(m,q,1.36*h,spin,711*k+i,false,.696);
        else{
          B.thicket(m,q,h*.683,31*k+i,near?'#2f5947':moss,near?'#7ca582':blade,5);
          if(i===0)B.fern(m,q,h*.612,spin,k,near,!near,4);
        }
      }
      mark(x,y,.791);groves.push([x,y,z,a,silver&&!near]);
    }
    for(let k=0;k<1760&&count()<budget-102;k++){
      const [u,v]=probe(k+1842,1.761),p=seedPoint(L,u,v,-.056);
      if(!p||L.clear(u,v)<2.21||L.edge(u,v)<1.837||!dry(u,v)||!far(L,u,v,2.83))continue;
      const h=min(.429+.886*rnd(2,k),.989*(L.clear(u,v)-1.77)),a=breeze(u,v);
      if(k%5===0)B.thicket(m,p,h*.676,k,'#395143','#9ba16b',5);
      else if(k%3===1){
        for(let j=0;j<5;j++)sprig(m,p,a+1.566*sin(j*1.977),.547*h,.067*h,
          (.671+.356*rnd(k,j))*h,k+j*2,k%2===0,3);
      }else B.sedge(m,p,h,k,k%5!==0,false,4);
      bits.push(p);
    }
    return {flag,pipes,groves,bits,crags,sockets,branchlets,shales};
  }
  function wearGround(m,L,first){
    if(!first)return;
    // 根缘的湿暗土、枯针和石笛溶出的砂随坡面分布。不再叠第二张地皮，也不改变任何碰撞。
    const sx=L.nx,sy=L.ny,step=L.step,start=L.windData;
    const shade=new Float32Array(sx*sy),peat=new Float32Array(sx*sy),rust=new Float32Array(sx*sy);
    function stain(p,r,s,g,red){
      const x=(p[0]-L.xmin)/step,y=(p[1]-L.ymin)/step,w=1.287*r/step;
      for(let b=max(0,floor(y-w));b<=min(sy-1,y+w);b++){
        for(let a=max(0,floor(x-w));a<=min(sx-1,x+w);a++){
          const k=a+b*sx,d=hypot(x-a,y-b)*step/r;
          if(d>1.21)continue;
          const f=1-ease(.187,1.031+.17*sin(a*.672+b*.851),d);
          shade[k]=max(shade[k],s*f*f);peat[k]=max(peat[k],g*f);rust[k]=max(rust[k],red*f);
        }
      }
    }
    for(const p of start.stands)stain(p,4.481,.412,.841,.076);
    for(const p of start.bluffs)stain(p,4.817,.353,.168,.728);
    for(const p of start.silts)stain(p,2.994,.182,.561,.256);
    for(const p of start.flag)stain(p,4.738,.39,.817,.08);
    for(const p of start.pipes)stain(p,4.23,.374,.082,.669);
    for(const p of start.crags)stain(p,3.685,.417,.491,.32);
    for(const p of start.groves)stain(p,p[4]?3.34:4.418,.26,p[4]?.463:.795,p[4]?.372:.04);
    for(const p of start.bits)stain(p,2.351,.283,.421,.082);
    for(const p of L.pins)if(p.kind==='work')stain(center(p),3.62,.41,p.at===0?.239:.83,p.at===0?.693:.156);
    for(let i=0;i<first;i++){
      if(m.m[i]!==M.soil||m.w[i]!==-995)continue;
      const j=i*3,x=m.p[j],y=m.p[j+1];
      const sh=L.raw.sample(shade,x,y,0),gr=L.raw.sample(peat,x,y,0),cl=L.raw.sample(rust,x,y,0);
      const wet=gr*(.699+.215*sin(.83*x-.57*y));
      const light=1-sh;
      m.c[j]*=light*(1-.397*wet+.154*cl);
      m.c[j+1]*=light*(1+.019*wet-.037*cl);
      m.c[j+2]*=light*(1-.398*wet-.237*cl);
    }
  }
  // 迎风面保留干亮的岩棱，背风一侧堆积草籽。砂脉越过层面，进入回流岩阶后
  // 逐渐转成深色水迹。沿原地形顶点着色，脚下不会多出第二层接触面。
  // 静态贴地阴影只在建景时按已摆好的实物烘进真地面；沿地势褪开，
  // 过路灯、沉积裙和阳坡植被共同用一组稀疏格。不画悬空的黑圆，不加逐帧采样。
  function grounding(L){
    const cells=new Map(),key=(x,y)=>floor(x*.333333)*4096+floor(y*.333333);
    const shade=(x,y,z,r,h,alpha)=>{
      if(!Number.isFinite(z+r+h)||r<.07)return;
      const area=1.642*r+.361;
      for(let i=floor((x-area)*.333333);i<=floor((x+area)*.333333);i++)
        for(let j=floor((y-area)*.333333);j<=floor((y+area)*.333333);j++){
          const k=i*4096+j,items=cells.get(k)||[];
          items.push({x,y,z,r,h,alpha});cells.set(k,items);
        }
    };
    for(const s of L.solids)shade(s.u,s.v,s.z,s.r,s.h,.411);
    for(const p of L.marks||[])shade(p[0],p[1],p[2]-4.,.58,4.5,.529);
    return (x,y,z)=>{
      const points=cells.get(key(x,y));if(!points)return 0;
      let d=0;
      for(const p of points){
        if(z>p.z+p.h+.187)continue;
        const depth=ease(p.z-3.678,p.z+.024,z);
        const gap=(x-p.x)**2+(y-p.y)**2;
        d=max(d,p.alpha*depth*ease((1.642*p.r+.361)**2,(.724*p.r)**2,gap));
      }
      return d;
    };
  }
  function airwash(m,L,stop,spill){
    const ambient=grounding(L);
    const top=spill?'#404145':'#746058',under=spill?'#303d41':'#51484b';
    const rim=spill?'#77807b':'#ba9576',vein=spill?'#6d705f':'#925d42';
    const dry=spill?'#7a6a57':'#ae8658',leaf=spill?'#466459':'#50623f';
    const marl=spill?'#323f3c':'#544332',oats=spill?'#586448':'#917b47';
    for(let i=0;i<stop;i++){
      const skin=m.w[i],material=m.m[i];
      if(skin!==-995&&skin!==-992)continue;
      const soil=material===M.soil;
      if(!soil&&material!==M.prock&&material!==M.rock)continue;
      const k=3*i,x=m.p[k],y=m.p[k+1],z=m.p[k+2];
      const wave=sin(x*.233-y*.149)+.73*cos(.668*y+.458*x)+.361*sin(.966*x-.855*y);
      const wind=cos(.151*x+.272*y)+.382*sin(.618*x-.392*y);
      let color,ratio;
      if(soil){
        const edge=L.edge(x,y),trail=L.clear(x,y);
        const shade=ease(spill?4.19:6.89,.36,edge);
        const tread=ease(2.318+.69*wave+.554*wind,.472+.267*wave,trail);
        let wet=0;
        for(const w of L.sheets){
          const r=(x-w.x)**2/(w.rx+4.39)**2+(y-w.y)**2/(w.ry+4.39)**2;
          wet=max(wet,ease(1.3,.26,r)*ease(3.47,.32,z-w.z));
        }
        const cover=sat(.376+.307*wave+.165*wind+shade*.659+.381*wet);
        const field=paint(oats,leaf,cover);
        const clay=paint(field,marl,.743*shade+.406*wet);
        color=tone(paint(clay,dry,tread*(1-.827*wet)),.838+.116*wave-.112*wind-.094*shade);
        ratio=spill?.833:.723;
        if(spill){
          let penumbra=0;
          for(const [u,v,rx,ry] of L.eyes)penumbra=max(penumbra,ease(2.54,.49,hypot((x-u)/rx,(y-v)/ry)));
          const shale=ease(.44,.974,.376+.23*wave-.219*wind+.176*sin(.359*x+.972*y));
          const oxides=paint('#645340','#8c7452',.37+.22*wave);
          const stream=paint('#364040','#347c70',sat(.39+.17*wave+.381*wet));
          color=paint(color,wet>.288?stream:oxides,(.198+.29*shale)*(1.-.571*penumbra));
          color=paint(color,stream,wet*.547);
          const moss=paint('#635b38','#829849',cover);
          color=paint(color,moss,ease(.62,2.736,trail)*penumbra*(1-wet)*.758);
          color=tone(color,(.918+.275*penumbra+.032*wave)*(1-.184*shade));
        }
        const contact=ambient(x,y,z);
        color=tone(color,1-contact);
      }else{
        const crown=skin===-992;
        // 向风面较亮，铁色沿迎风下缘渗润；避免把每根石柱刷成相同高度的横环。
        const fault=.613*sin(.271*x-.117*y+.032*z+.47*wave)+.367*cos(.123*x+.147*y-.044*z+.211*wind);
        const seam=.771*wave+.346*sin(.177*x+.281*y+.173*z+.871*fault);
        const wear=sat(.397+.213*seam+.189*wind+.187*fault);
        const facing=m.n[k]*.413-m.n[k+1]*.31+m.n[k+2]*.122;
        const base=paint(under,top,.4+facing+.198*wave);
        const paintRock=paint(base,paint(vein,rim,ease(-.581,.387,fault+.307*wave)),wear*(crown?.42:.683));
        color=tone(paintRock,.903+.139*wind+.126*fault+.059*seam);
        ratio=spill?(crown?.397:.391):(crown?.426:.586);
        if(spill&&!crown){
          // 褐铁裂隙和青灰渗流沿斜向软岩层下行，在谷脚交叠成较暗的风化带。
          const r0=L.ground(x,y);
          const damp=r0==null?.246:ease(15.,.413,z-r0);
          const stain=sat(.346+.292*sin(.897*x+1.796*y)+.124*wind+.176*cos(.27*z+.44*x));
          const streak=paint('#294447','#807454',stain);
          color=paint(color,streak,.396*damp+.211*stain);
          color=tone(color,1.-.318*damp+.071*stain);
        }
      }
      for(let j=0;j<3;j++)m.c[k+j]+=(color[j]-m.c[k+j])*ratio;
    }
  }
  // 装饰只在站稳的地面生成。对伸出明显的林冠、岩棱和悬根再逐顶点复核，
  // 避免在窄处从支路探出、穿入洞顶，或把长枝伸进另一侧入口。
  const gapToEnd=(L,x,y)=>min(hypot(x-L.start.u,y-L.start.v),hypot(x-L.end.u,y-L.end.v));
  const inWay=(L,x,y,r=0)=>L.pins.some(p=>p.kind==='work'&&
    (hypot(x-p.u,y-p.v)<1.633+r||hypot(x-p.u+2.13,y-p.v)<1.455+r));
  const floorOK=(L,x,y,r=0)=>L.edge(x,y)>.31+r&&gapToEnd(L,x,y)>9.142+r&&
    L.clear(x,y)>1.922+r&&!inWay(L,x,y,r)&&L.marks?.every(o=>hypot(x-o[0],y-o[1])>r+.45)!==false;
  const openFoot=(L,x,y,r)=>L.solids.every(s=>abs(x-s.u)>r+s.r||abs(y-s.v)>r+s.r||
        (x-s.u)**2+(y-s.v)**2>(r+s.r)**2);
  const atStart=(L,q,h)=>seedPoint(L,q[0],q[1],h);
  const sizeOf=m=>m.m.length/3;
  // 每棵偏冠的生长方向不同，但由同一个风场决定。枯枝留在迎风面，幼树贴着石后。
  function take(m,L,cap,make,high=0){
    const was=m.m.length,phase=m._bk;
    make();
    let valid=m.m.length<=3*cap;
    for(let i=3*was;valid&&i<m.p.length;i+=3){
      const x=m.p[i],y=m.p[i+1],z=m.p[i+2],g=L.ground(x,y);
      if(g==null||high&&z<g+high||z>L.roof(x,y)-(high?.00011:.071)||gapToEnd(L,x,y)<9.132||
        z>g+.716&&(L.clear(x,y)<1.862||inWay(L,x,y,.077)))valid=false;
    }
    if(!valid){
      m.m.length=m.w.length=was;m.p.length=m.c.length=m.n.length=3*was;m._bk=phase;
    }
    return valid;
  }
  function sole(L,p,r,h){
    L.solids.push({u:p[0],v:p[1],z:p[2]-.576,r,h:h+.576,windFeature:true});
  }
  const state=(L,spill)=>{
    const before=L.solids.length;
    for(let i=before-1;i>=0;i--)if(L.solids[i].windFeature)L.solids.splice(i,1);
    let caps=L.wallRibs?.caps;
    if(caps&&!Array.isArray(caps))caps=L.wallRibs.caps=Array.from(caps);
    if(caps){L.wallRibs.crowns=[];delete L.wallRibs.plants;}
    if(caps&&L.wallRibs.windStart!=null)caps.length=L.wallRibs.windStart;
    if(caps)L.wallRibs.windStart=caps.length;
    return {spill,stands:[],bluffs:[],silts:[],shelves:[],falls:[],skirts:[],pendants:[],eddies:[]};
  };
  function alcove(L,p,r,h){
    L.wallRibs?.caps.push(p[0],p[1],p[2]-.371,p[2]+h,r);
  }
  const bearing=s=>atan2(s.dy,s.dx);
  const beside=(s,t,d)=>branch(mix(s.a,s.b,t),bearing(s)+PI*.5,d);
  const plantable=(L,p,r)=>floorOK(L,p[0],p[1],r)&&openFoot(L,p[0],p[1],r*.97)&&L.water(p[0],p[1])==null;
  // 深色岩心和外翻的脆砂岩沿同一道节理被削薄。不同石脊的切面只向背风面探出。
  function sail(m,L,p,a,r,h,k,spill=false,n=11){
    const c=spill?['#36383b','#505553','#636b62','#948774','#b6aa8e']:
      ['#52453e','#79584a','#8d6951','#ac8560','#cab38d'];
    const rows=[],f=.514+.189*rnd(314,k),u=cos(a),v=sin(a);
    const slope=(rnd(k,408)-.49)*.225;
    const hard=spill?.013:.051;
    const stages=spill?
      [[0,.96,0],[.23,.793,1],[.58,.757,1.42],[.718,.886,2],[.798,1.,3.61],[.912,.976,3.12],[1,.628,2.61]]:
      [[0,1.083,0],[.131,.914,.83],[.273,.894,1.47],[.329,.995,2.06],[.389,.927,3.24],
       [.495,.823,1.735],[.608,.737,1.836],[.638,.824,2.624],[.713,.801,1.714],
       [.766,.713,1.045],[.817,.732,1.971],[.862,.762,3.35],[.914,.647,3.71],[1.,.393,3.367]];
    for(const [t,w,b] of stages){
      const row=[];
      for(let j=0;j<n;j++){
        const angle=T*j/n+.147*t+.188*(rnd(k,j)-.5),dx=cos(angle),dy=sin(angle);
        const thin=1-.551*max(0,dx)*t;
        const rib=.923+.116*rnd(j,k+38)+hard*sin(5.73*j+t*12);
        const e=sin(t*3.913+.303);
        const center=spill?.157*t:t*(.268+.319*rnd(551,k))+.113*e;
        const x=(center+dx*w*rib)*r,y=(f*w*dy*thin*([1,.77,1.055][j%3])+.147*e)*r;
        const q=off(p,x*u-y*v,y*u+x*v),root=L.ground(q[0],q[1])??p[2];
        const z=p[2]+h*(t+(.114+.053*cos(1.151*k))*t*dx+slope*.731*t*dy+.084*(rnd(k,j+181)-.5)*t);
        q[2]=t>0?z+min(0,root-p[2])*(1.-t)**5:root-.391;
        const lum=max(0,min(c.length-1,b+.241*dy+.61*(rnd(k,j+352)-.51)));
        const index=floor(lum),tone0=paint(c[index],c[min(index+1,c.length-1)],lum-index);
        row.push(dot(q,tone(tone0,.937+.117*rnd(k+77,j))));
      }
      rows.push(row);
    }
    const top=loft(m,rows,M.rock),middle=top.reduce((a,b)=>off(a,...b.p.map(x=>x/n)),[0,0,0]);
    cap(m,top,off(middle,0,0,.027*h),c[3],M.rock);
    return {middle,rows};
  }
  function weathered(m,L,p,r,h,a,k){
    const q=sail(m,L,p,a,r,h,k);
    const layer=q.rows[7][1].p;
    B.fern(m,layer,r*.316,a,k+811,true,false,4);
    const ua=a+1.618;
    // 同一突出岩层的侧面有被主峰遮住的微小生境。
    for(let j=0;j<4;j++){
      const z=q.rows[4][j+1].p,u=ua+j*.675-.923;
      const len=r*(.211+.174*rnd(k,j));
      B.leaf(m,z,u,len,len*(.834+rnd(j+68,k)),len*1.34,len*.182,'#494c2c','#a38e4a',k+j,2,3,3);
      B.leaf(m,z,u-.834,len*.637,len*.296,len*2.,len*.144,'#474128','#9e8b53',k+j+51,2,3);
      if(j===1){
        const end=branch(z,ua,.354*r,-.211*h),side=branch(z,ua,.311*r,.11*r);
        P.CITY.rootLine(m,[z,side,end],.028,.006,'#555333',M.bark,4);
        for(let i=0;i<7;i++){
          const stem=mix(side,end,(i+.37)/7);
          const b=u+(i%2?1.27:-1.12);
          B.leaf(m,stem,b,len*.336,-.293*len,len*.576,.074*len,moss,leaf,k+i,0,2);
        }
      }
    }
    if(rnd(k,74)<.82)B.thicket(m,off(q.middle,0,0,.012*h),r*.395,k,'#5f5d3d','#aaa269',7,.381);
    for(let j=0;j<3;j++){
      const d=ua+(j===1?PI:0)+.781*(j-1);
      const q=atStart(L,branch(p,d,r*(.514+.122*rnd(k,j))),-.061);
      if(q)sail(m,L,q,a+.763*(j-.8),r*(.416+.187*rnd(k+395,j)),h*(.185+.47*rnd(j,k+418)),k+j+69,false,6);
    }
  }
  // 压低、舒展的一侧是背风面。枝条不是从一个点发出，枯折和新长分布在不同的枝龄。
  function banner(m,L,p,a,r,k){
    const wood=B.twig,low=rgb('#243d36'),med=rgb('#3f6a52'),lime=rgb('#99aa6f');
    const bend=rnd(k,83)-.47,tipGrowth=rnd(k,92),swirl=a+.673*bend;
    const shoulder=branch(p,swirl+.38,.17*r,3.918*r),tip=branch(shoulder,swirl-.381,.46*r,3.271*r);
    const upright=branch(tip,swirl+.072,(1.138+.317*tipGrowth)*r,(3.481-.933*tipGrowth)*r);
    const fork=branch(upright,swirl-.39,1.139*r,(1.704-.889*tipGrowth)*r);
    const end=branch(fork,a+.191,1.316*r,(.976-.497*tipGrowth)*r);
    wood(m,[off(p,0,0,-.962),branch(p,a-.42,.087*r,1.49*r),shoulder,tip,upright,fork,end],
      .391*r,.052*r,'#604433',M.bark,7);
    for(let j=0;j<5;j++){
      const d=a+j*2.413+1.09,b=atStart(L,branch(p,d,r*(.748+.619*rnd(k,j))),-.317);
      if(!b)continue;
      const pivot=mix(b,p,.443),heel=mix(b,p,.692);
      pivot[2]=(L.ground(...pivot)??p[2])+(.067+.128*rnd(j+76,k))*r;
      heel[2]=max(L.ground(...heel)??p[2],p[2])+.593*r;
      wood(m,[mix(p,shoulder,.417),heel,pivot,b],.156*r,.034*r,j%2?'#534433':'#563d2f',M.bark,4);
    }
    for(let j=0;j<3;j++){
      const s=j===2?mix(tip,upright,.494):mix(shoulder,tip,.44+j*.411);
      const b=a+PI+.663*(j-1),arm=branch(s,b,r*(.523+.339*rnd(k,j)),.349*r);
      const tip0=branch(arm,b-.181,r*.274,r*(.347+.725*rnd(5+j,k)));
      wood(m,[s,arm,tip0],.099*r,.026*r,twig,M.bark,4);
      if(j!==0)rod(m,mix(s,arm,.77),branch(arm,b+.721,.43*r,.49*r),.047*r,.009*r,'#6a4937',M.bark,3);
    }
    for(let j=0;j<7;j++){
      const s=j<4?mix(tip,upright,j*.249):j===6?fork:mix(upright,fork,.497*(j-4));
      const d=swirl+(j%2?1:-1)*(.773+.522*rnd(k,230+j));
      const h=(.653+.619*rnd(k,221+j))*r,l=(1.829-.128*j)*r;
      const elbow=branch(s,d,.596*l,h*(j%2?.188:.543)),q=branch(elbow,a+(d-a)*.588,l*.829,h*(.524+.691*tipGrowth));
      wood(m,[s,elbow,q],r*(.126-.012*j),r*.017,'#674635',M.bark,4);
      for(let i=0;i<3;i++){
        const e=mix(elbow,q,i*.442),w=r*(.736+.841*rnd(j+k,i+1));
        const b=paint(med,lime,sat(.731*rnd(j+k,i+145)+j*.039));
        for(let z=0;z<5;z++){
          const dir=a+(z-2)*(.796+.214*bend)+sin(i*2.147+z)*.292;
          const len=w*(1.034-.192*abs(2-z));
          B.leaf(m,e,dir,len,w*(.206+rnd(k+z,i*7+j)-.489+.691*(j%2)),2.26*w,w*(.271+.163*rnd(k+i,424+z)),
            j<3?low:paint(low,med,.34),b,k*7+j*9+z,1,2,5);
        }
      }
    }
    B.crown(m,end,.856*r,a,k+573,med,paint(med,lime,.45),lime,4,.41);
  }
  function treeLine(m,L,data,limit){
    const origin=sizeOf(m),main=L.seg.filter(s=>!s.row),branches=L.seg.filter(s=>s.row);
    // 每条通往光井的路只从一侧站一株较高的树。转弯处让树影和下一个明处相叠。
    const positions=[0,3,7,12,15,1,4,9,11,5,8,13,14,10,2,6].map(i=>main[i]);
    for(const s of branches)if(s.j===2||s.j===3)positions.splice(s.row*2+2,0,s);
    const stages=[],stoneFoot=1.162,pathWidth=1.616;
    const seed=(s,k)=>s.row*304+s.j*34+k;
    const choose=(s,id)=>{
      const n=31;
      for(let j=0;j<n;j++){
        const k=seed(s,j+id*119),left=(j+id+s.j+2*s.row)%2;
        const t=.363+.486*rnd(k,14),f=s.a[3]*(1-t)+s.b[3]*t;
        const side=left?1:-1,d=max(4.83,f*(.382+.324*rnd(k,521)));
        let p=atStart(L,beside(s,t,side*d),-.024);
        if(!p)continue;
        const [x,y,z]=p,a=breeze(x,y),sailstone=id===1;
        let r=sailstone?1.996+1.346*rnd(430,k):.967+.569*rnd(k,1);
        let h=sailstone?r*(1.36+2.513*rnd(k,297)):13.653*r;
        if(!plantable(L,p,sailstone?r+.456:1.756)||L.roof(x,y)-z<h+2.41)continue;
        if(stages.some(q=>(q[0]-x)**2+(q[1]-y)**2<(sailstone?6.61:4.91)**2))continue;
        const front=branch(p,a,r*(sailstone?1.071:3.911));
        if(!floorOK(L,...front.slice(0,2),sailstone?.614:1.877))continue;
        // 松根与风化石之间要留出人的肩宽和侧步的余量。按实际石脚收拢石层和附石，
        // 重心往背树侧移，但整座石脚仍在原占地内，不能把先前可落脚的位置夹住。
        if(sailstone){
          const footprint=r*stoneFoot;
          let available=footprint,near;
          for(const q of L.solids){
            const room=hypot(q.u-x,q.v-y)-q.r-pathWidth;
            if(room<available){available=room;near=q;}
          }
          if(near){
            const radius=available/stoneFoot;
            if(radius<1.08)continue;
            const shift=min(1.178,footprint-available),turn=atan2(y-near.v,x-near.u);
            const to=atStart(L,branch(p,turn,shift),-.024);
            if(to&&L.clear(...to)>=L.clear(x,y)-.13&&floorOK(L,to[0],to[1],available)&&
               openFoot(L,to[0],to[1],available+pathWidth)&&L.water(...to)==null&&abs(z-to[2])<1.324)p=to;
            h*=Math.sqrt(radius/r);r=radius;
          }
        }
        const trunk=m.m.length;
        if(!take(m,L,limit,()=>sailstone?weathered(m,L,p,r,h,a,k):banner(m,L,p,a,r,k)))continue;
        hardLimit(m,L,trunk,sailstone?2.514:1.987,!sailstone);
        if(sailstone){
          sole(L,p,r*stoneFoot,h*1.14);
          data.bluffs.push(p);
        }else{
          sole(L,p,.671*r,12.34*r);
          data.stands.push(p);
        }
        stages.push(p);return;
      }
    };
    for(const s of positions){
      if(sizeOf(m)>origin+(limit-origin)*.403)break;
      if(s.row&&s.j===3||s.j%3===0&&s.row===0)continue;
      choose(s,1);
    }
    for(const s of positions)if(sizeOf(m)<limit-490)choose(s,0);
  }
  // 高低两层草沿坡聚成断续的草甸。密度随背风、湿度和旧路宽度改变，
  // 落籽的穗会稍稍伏向风里，根部到幼苗尖的弯曲留给真实叶片着色器。
  function bunch(m,p,a,k,r,lush,wet,silver){
    const lo=wet?'#213f3d':lush?'#374a31':'#654e30';
    const base=wet?'#58866b':lush?'#728449':'#a68d50';
    const pop=wet?'#9dbb89':lush?'#c2ba73':'#d3bc7f';
    const clump=rnd(k,173),tall=(.612+.569*rnd(k,32))*(wet?.86:1.);
    const n=clump>.786?5:clump>.431?4:3;
    // 谷风压低长叶。内叶仍有高度，外圈的叶片往地面折回，老尖与新芽分开。
    for(let j=0;j<n;j++){
      const u=rnd(k,741+j),b=a+j*2.397+k*.392;
      const d=wet?b:a+atan2(sin(b-a),cos(b-a)+.775);
      const l=r*(.447+.516*u+.24*(1.-j/n));
      const z=r*max(-.14,.159+1.014*rnd(j+214,k)+.44*j/n-.517*u)*tall;
      const w=r*(.073+.084*rnd(k+551,j))*(wet?1.29:.716);
      const gold=paint(base,pop,.627*rnd(k+j,5));
      // 贴地叶扇与悬滴叶用同样的叶脉遮罩；叶片上方随气流摆动，叶根仍在原茎上。
      const type=wet&&j%3===1?(u>.39?0:1):3;
      const arch=l*(1.428+1.59*u);
      B.leaf(m,p,d,l,z,arch,type===0?w*1.094:w,lo,gold,k+31*j,type,2,j===0?4:j===2?2:3);
    }
    if(silver){
      const arm=min(1.084,r),slant=.041+.376*rnd(k,72);
      const s=branch(p,a,arm*.429,1.734*arm*tall),q=branch(s,a+slant,arm*.514,.72*arm);
      const axis=off(mix(p,s,.56),0,0,.316*arm);
      P.CITY.rootLine(m,[p,axis,s,q],.014*arm,.005*arm,base,M.flat,3);
      for(let j=0;j<5;j++){
        const root=mix(s,q,j*.189);
        const b=a+(j%2?1:-1)*(.534+.52*rnd(k,j)),l=arm*(.224-.015*j);
        const v=branch(root,b,l,(.283-.019*j)*arm);
        kernel(m,root,v,.032*arm,k+j,false);
        const tip=branch(v,a+.389*(b-a),l*.731,.133*arm);
        vane(m,v,tip,[-.006*arm*sin(b),.006*arm*cos(b),.001],.006,base,pop,M.flat,.46);
      }
    }
  }
  function field(m,L,data,cap){
    const wet=data.spill,paths=L.seg,blades=data.silts;
    const section=wet?12:6;
    for(let batch=0;batch<section;batch++){
      for(let n=0;n<paths.length;n++){
        if(sizeOf(m)+40>cap)return;
        const s=paths[(n+batch*11)%paths.length],k=s.row*1013+s.j*479+batch*53;
        const side=(s.j+batch)%2?1:-1;
        const t=.203+.474*rnd(k,317),f=s.a[3]+(s.b[3]-s.a[3])*t;
        const d=(wet?2.788:3.549)+min(wet?2.294:2.871,f-2.74)*rnd(k,418);
        const c=beside(s,t,d*side),alley=bearing(s);
        const p=atStart(L,c,-.071);if(!p)continue;
        const a=breeze(...p),fresh=L.sheets.some(w=>hypot(p[0]-w.x,p[1]-w.y)<w.rx+4.76);
        const green=fresh||rnd(k,612)>.442;
        const wide=wet?1.316:min(2.916,.23*f),len=(wet?1.24:3.11)+2.98*rnd(k,44);
        const size=wet?.729:.893,dir=wet?alley:alley+sin(k*1.671)*.341;
        let marked=false;
        for(let j=0;j<(wet?15:29);j++){
          if(sizeOf(m)>cap-52)return;
          const b=j*2.348+.827*rnd(k,j),v=sqrt((j+.16)/(wet?16.613:29.246));
          const u=branch(p,dir,cos(b)*v*len);
          const q=atStart(L,branch(u,dir+PI*.5,sin(b)*v*wide),-.086);
          if(!q||!floorOK(L,q[0],q[1],.221)||L.water(...q)!=null||!openFoot(L,q[0],q[1],.133))continue;
          const r=size*(.744+.681*rnd(k+728,j))*(1.434-v*.711)*ease(1.954,3.822,L.clear(q[0],q[1]));
          if(r<.164)continue;
          const silver=!fresh&&!wet&&j%5===1&&v<.893;
          if(!take(m,L,cap,()=>bunch(m,q,a+.627*(rnd(k+324,j)-.527),k+j,r,green,fresh||wet,silver)))continue;
          if(!marked){blades.push([...q,a,!green]);marked=true;}
        }
      }
    }
  }
  function edgeBloom(m,L,data,cap){
    // 从风口出来的浅色草穗、工位后方的花、背风巢附近的侧芽都留出西侧脚位。
    for(const pin of L.pins){
      if(pin.kind!=='work')continue;
      const p=center(pin);
      const last=min(cap,sizeOf(m)+1410);
      for(let j=0;j<41;j++){
        const k=6146+pin.at*293+j,a=j*2.36+.794;
        const root=atStart(L,branch(p,a,1.903+2.624*rnd(k,237)),-.067);
        if(!root||!plantable(L,root,.121)||sizeOf(m)>last-49)continue;
        const w=breeze(...root),r=.417+.587*rnd(k,333);
        take(m,L,last,()=>{
          bunch(m,root,w,k,r,pin.at!==0,false,j%7===1);
          if(pin.at===0||j%3===1)return;
          const tip=branch(root,w,.224*r,1.962*r);
          rod(m,root,tip,.017,.011,moss,M.flat,3);
          const gold=pin.at===1?['#927248','#ffe194']:['#725c62','#c3a1b6'];
          for(let j=0;j<5;j++){
            const d=j*1.257+1.091*rnd(k,19),q=branch(tip,d,r*.186,(.083+.198*rnd(k,j))*r);
            const base=branch(tip,d,r*.128,.044*r);
            ribbon(m,tip,base,q,[-.064*r*sin(d),.064*r*cos(d),.014],gold[0],gold[1],3,M.flat,1.18);
          }
        });
      }
    }
  }
  function build(m,L){
    const t=m.m.length,budget=t/3+187300;
    const add=state(L,false);
    const before=L.solids.length;
    for(const pin of L.pins)if(pin.kind==='work')works(m,L,pin);
    const arrangement=plants(m,L,82100-(m.m.length-t)/3);
    const detailed=t/3+arrangement.sockets+arrangement.branchlets+arrangement.shales;
    treeLine(m,L,add,detailed+119400);
    cliffSprings(m,L,add,detailed+129700);
    edgeBloom(m,L,add,detailed+134160);
    swale(m,L,add,detailed+146660);
    field(m,L,add,budget+detailed-t/3);
    for(let i=before;i<L.solids.length;i++)L.solids[i].windFeature=true;
    L.windData=Object.assign(arrangement,add);
    airwash(m,L,t,false);
    wearGround(m,L,t);
    circles.delete(L);
    // 环线的岩壁、根、脚点余量在造景线程一次验好。首次进谷不在渲染主线程重走采样。
    arrangement.flight=paths(L);m.pk(0);
  }
  function swale(m,L,data,cap){
    // 风穗坡的成熟大穗随手势摆动，背后留成片未割的一茬；低洼口有蕨，干坡结子。
    // 用相同的风向把贴路的浅草连向远处树脚，不在工作点中间或角色脚边添挡物。
    const pins=L.pins.filter(p=>p.kind==='work').sort((a,b)=>b.at===1?1:a.at===1?-1:a.at-b.at);
    const slopes=L.sheets.map(s=>({u:s.x,v:s.y,r:s.rx,at:3}));
    for(const pin of [...pins,...slopes]){
      const kind=pin.at,quiet=kind===2,lush=kind===3,c=kind===1;
      const each=min(cap,sizeOf(m)+(c?4576:quiet?1796:1457));
      const side=c?1:kind===2?-1:1;
      for(let j=0;j<230&&sizeOf(m)<each-83;j++){
        const k=7137+153*pin.u+70*pin.v+j*13,b=j*2.399+1.42*rnd(k,7),a=cos(b),z=sin(b);
        const x=pin.u+(lush?0:side*(c?3.775:2.153))+a*((pin.r||1.941)+2.243*rnd(k,17));
        const y=pin.v+z*((pin.r||2.213)+2.476*rnd(k,18));
        const here=seedPoint(L,x,y,-.082);
        if(!here||!plantable(L,here,.11))continue;
        const t=breeze(x,y)+.426*sin(b),r=.489+(c?.981:quiet?.674:.831)*rnd(122,k);
        take(m,L,each,()=>{
          bunch(m,here,t,k,r,!c,lush,c||!lush&&j%3===2);
          if(c&&j%4===2)B.fern(m,here,.572*r,t-.371,k,false,true,4);
          else if(lush&&j%4===3)B.fern(m,here,.735*r,t+.333,k,true,false,5);
        });
      }
    }
  }
  // 用真实树干和岩脊的分层截面覆盖斜枝与口沿。只限镜头，叶片、飞雪和花梗不挤占脚下空间。
  // 每组对应一棵树或一块石，避免把背面的可走空隙合进同一个圆柱。
  function hardLimit(m,L,first,dz=3.863,crown=false){
    const clips=L.wallRibs?.caps;if(!clips)return;
    const bins=new Map();
    const canopy={x0:1e4,x1:-1e4,y0:1e4,y1:-1e4,z0:1e4,z1:-1e4};
    for(let j=first;j<m.m.length;j+=3){
      const mat=m.m[j]%32;
      if(crown&&mat===M.leaf){
        for(let a=3*j;a<3*j+9;a+=3){
          const x=m.p[a],y=m.p[a+1],z=m.p[a+2];
          canopy.x0=min(canopy.x0,x);canopy.x1=max(canopy.x1,x);
          canopy.y0=min(canopy.y0,y);canopy.y1=max(canopy.y1,y);
          canopy.z0=min(canopy.z0,z);canopy.z1=max(canopy.z1,z);
        }
      }
      if(mat!==M.rock&&mat!==M.bark)continue;
      const k=3*j,z=(m.p[k+2]+m.p[k+5]+m.p[k+8])/(3*dz);
      const ix=floor((m.p[k]+m.p[k+3]+m.p[k+6])*.137),iy=floor((m.p[k+1]+m.p[k+4]+m.p[k+7])*.137);
      const id=floor(z)*65536+ix*256+iy,box=bins.get(id)||{x0:1e4,x1:-1e4,y0:1e4,y1:-1e4,z0:1e4,z1:-1e4};
      if(!bins.has(id))bins.set(id,box);
      for(let a=k;a<k+9;a+=3){
        const x=m.p[a],y=m.p[a+1],z=m.p[a+2];
        box.x0=min(box.x0,x);box.x1=max(box.x1,x);box.y0=min(box.y0,y);box.y1=max(box.y1,y);
        box.z0=min(box.z0,z);box.z1=max(box.z1,z);
      }
    }
    if(crown&&canopy.x0<canopy.x1){
      const b=canopy,x=(b.x0+b.x1)*.5,y=(b.y0+b.y1)*.5;
      L.wallRibs.crowns.push(x,y,b.z0,b.z1,hypot(b.x1-x,b.y1-y)+.199);
    }
    for(const b of bins.values()){
      const x=(b.x0+b.x1)*.5,y=(b.y0+b.y1)*.5;
      const r=hypot(b.x1-x,b.y1-y)+.021;
      if(r<.037||b.z1-b.z0<.123)continue;
      clips.push(x,y,b.z0-.063,b.z1+.062,r);
    }
  }
  // 复用岩唇的四格空间坐标，避免环顾时逐组查询远处的石脊。只在地形建好后烘一次。
  function frameGrid(L){
    const grid=L.wallRibs;if(!grid)return;
    const {ox,oy,nx,ny,tile,caps}=grid;
    if(caps.length<481){delete grid.plants;return;}
    const cells=new Array(nx*ny),offsets=new Uint32Array(cells.length+1);
    for(let i=0;i<caps.length;i+=5){
      const x=caps[i]-ox,y=caps[i+1]-oy,r=caps[i+4];
      const x0=max(0,floor((x-r)/tile)),x1=min(nx-1,floor((x+r)/tile));
      for(let b=max(0,floor((y-r)/tile));b<=min(ny-1,floor((y+r)/tile));b++)
        for(let a=x0;a<=x1;a++)(cells[b*nx+a]||=[]).push(i);
    }
    for(let i=0;i<cells.length;i++)offsets[i+1]=offsets[i]+(cells[i]?.length||0);
    const refs=caps.length<65536?new Uint16Array(offsets[cells.length]):new Uint32Array(offsets[cells.length]);
    for(let i=0;i<cells.length;i++)if(cells[i])refs.set(cells[i],offsets[i]);
    grid.plants={offsets,refs,size:caps.length};
    grid.caps=new Float32Array(caps);grid.crowns=new Float32Array(grid.crowns);
    if(L.windData){delete L.windData.flight;circles.delete(L);L.windData.flight=paths(L);}
  }
  // 岩缝、浅槽、翻唇、入潭共用水宽参数 v。沿程坐标随自由落体的时间增长，
  // 水幕向下拉长时保持每条流线的左右顺序。泡迹、滴沫与相邻水膜都共用这个位置。
  function jet(s,v,t){
    const u=2-2*max(-1,min(1,v)),j=min(3,floor(u)),from=mix(s.lip[j],s.lip[j+1],u-j);
    const phase=sin(7.13*v+s.k*.517)+.31*cos(13.5*v+s.k);
    const across=s.dir+PI*.5;
    const side=t*(-.443*v+.013*phase)+.027*sin(9.174*t+v*3.716)*t;
    const front=.257*t*(1-t)+.111*phase*t*t+.063*t*sin(9.637*t+.34*s.k+2.911*v);
    const q=branch(branch(mix(from,s.hit,t),across,side),s.dir,front);
    q[2]=from[2]+(s.hit[2]-from[2]-.020)*t*t-.011*t;
    return q;
  }
  function cataract(m,L,s,stream){
    const prev=m.sway,steps=26,lanes=16,n=stream.length-1,surface=[];
    // 偏蓝的薄水层汇向泉口。最后一排用同一截面，不让侧看时石渠与水帘间透光。
    for(let i=n;i>=0;i--){
      const row=[],count=i?4:lanes;
      for(let h=0;h<=count;h++){
        const v=h/count,p=i?stream[i][h]:jet(s,1-v*2,0);
        row.push(dot(p,[v,.287*(1-i/n),0]));
      }
      surface.push(row);
    }
    for(let j=1;j<=steps;j++){
      const t=j/steps,row=[];
      for(let h=0;h<=lanes;h++){
        const v=h/lanes,at=jet(s,1-v*2,t);
        row.push(dot(at,[v,.287+.713*t,t]));
      }
      surface.push(row);
    }
    m.sway=-992;
    for(let i=0;i<surface.length;i++){
      const row=surface[i],a=surface[max(0,i-1)],b=surface[min(i+1,n+steps)];
      const scale=q=>(q.length-1)/(row.length-1);
      for(let j=0;j<row.length;j++){
        const du=delta(row[min(j+1,row.length-1)].p,row[max(0,j-1)].p);
        const span=(q,at)=>{
          const k=min(q.length-2,floor(at));return mix(q[k].p,q[k+1].p,at-k);
        };
        const dv=delta(span(b,j*scale(b)),span(a,j*scale(a)));
        row[j].n=cross(dv,du);
      }
      if(i===0)continue;
      const stride=(row.length-1)/(a.length-1);
      for(let j=0;j<a.length-1;j++){
        const lo=j*stride,hi=lo+stride,mid=lo+floor(stride*.5);
        for(let k=lo;k<hi;k++)seam(m,k<mid?a[j]:a[j+1],row[k],row[k+1],M.lake);
        seam(m,a[j],row[mid],a[j+1],M.lake);
      }
    }
    m.sway=prev;
    // 冲刷区贴合真实浅水。水花从一条窄缝中升起，往外扩成扁环，末端在水边自然收掉。
    const impact=(a,r)=>{
      const x=r*cos(a),y=r*sin(a);
      const p=branch(branch(s.hit,s.dir,x*1.141),s.dir+PI*.5,y*1.374,.034+.131*(1-r)**3);
      return {p,n:[0,0,1],c:[.5+.5*x,.5+.5*y,1]};
    };
    m.sway=-993;
    const eye=impact(0,0);
    let inner;
    for(const f of [.374,.671,1]){
      const row=[];
      for(let i=0;i<22;i++){
        let r=f,a=T*i/22,q=impact(a,r);
        for(let k=0;k<8&&L.water(...q.p)==null;k++)q=impact(a,r*=.886);
        row.push(q);
      }
      for(let i=0;i<row.length;i++){
        const j=(i+1)%row.length;
        const p=row[i],q=row[j],last=inner?inner[i]:eye;
        seam(m,last,p,q,M.lake);
        if(inner)seam(m,last,q,inner[j],M.lake);
      }
      inner=row;
    }
    m.sway=prev;
  }
  // 回流岩阶只有一个坡降方向。较高处可见干谷吹来的长芒，深处沿渗水裂缝逐渐换成
  // 宽叶、铁线蕨与滴水的灯囊。悬根的生长点取真实壁面，根尖偶有一滴水沿叶脉落下。
  function pendant(m,p,a,r,k,lit){
    const L=branch(p,a,r*.319,.106*r);
    const A=branch(L,a-.625,.186*r,-r*(.716+.284*rnd(k,7)));
    const B=branch(A,a+.489,.119*r,-r*(.834+.443*rnd(k,13)));
    const C=off(B,.113*r*sin(k),.073*r,-r*(.584+1.171*rnd(k,19)));
    P.CITY.rootLine(m,[p,L,A,B,C],.027*r,.009*r,'#52633f',M.bark,3);
    const q=[L,A,B,C];
    for(let j=0;j<10;j++){
      const i=floor(j*.291),step=rnd(k,j+384),d=a+(j%2?1:-1)*(.857+1.04*step);
      const start=mix(q[i],q[i+1],j*.291-i);
      const len=r*(.261+.131*step)*(1.16-.073*j);
      budLeaf(m,start,d,len,k+j,lit);
    }
    if(lit){
      const v=off(C,0,0,-.167*r),ray=r*(.057+.047*rnd(k,96));
      const was=m.sway;
      // 透亮种囊有暗托、卷瓣与米黄色内芯。只让透光的内芯亮，叶子仍吃环境阴影。
      for(let j=0;j<5;j++){
        const d=T*j/5,tip=branch(C,d,ray*.821,-.239*r);
        ribbon(m,C,branch(C,d,ray*2.08,-.197*r),tip,[-.387*ray*sin(d),.387*ray*cos(d),.019*r],
          '#47614d',j%2?'#a9b875':'#d2c287',3);
      }
      m.sway=-993;
      m.ball(...v,ray*.673,ray*2.068,'#e8bf74',M.flat,3,5);
      m.sway=was;
    }
    return C;
  }
  function budLeaf(m,p,a,r,k,lit){
    const lo=lit?'#264c40':'#2a4646',hi=lit?'#89a96a':'#5d9077';
    // 叶尖宽、叶柄细，奇数叶背朝外，减弱并排重复的轮廓。
    B.leaf(m,p,a,r,.013*r-.621*rnd(k,11)*r,r*1.418,r*(.244+.127*rnd(k,74)),lo,hi,k,0,2,3);
  }
  // 把岩台接在同一条实测竖棱上。上下端、后缘和梢端分开，薄唇下有斜向的承压岩肩。
  function eave(m,p,a,r,h,k,slate,seat){
    const strata=slate?['#383638','#685449','#8d755e','#baa288','#826c50','#6c6645']:
      ['#253039','#3c4e4b','#52615c','#9c977a','#73856a','#456050'];
    const levels=[[0,.084],[.278,.487],[.519,.684],[.616,.517],[.817,1.026],[1,.736]];
    const contours=[],ca=cos(a),sa=sin(a),facing=rnd(k,731)>.5?1:-1;
    const n=11,aspect=.763+.456*rnd(k,187),fracture=2+floor(7*rnd(k,36));
    const low=seat(-.799*h),high=seat(.106*h);
    if(!low||!high)return;
    const sw=m.sway;m.sway=-995;
    for(let t=0;t<levels.length;t++){
      const [up,f]=levels[t],row=[];
      const c=seat((up-.799)*h);
      for(let j=0;j<=n;j++){
        const s=j/n*2-1,g=rnd(k,177+j),crown=1.-abs(s)**2.47;
        const slip=sin(k*.63+s*3.7)*.115+.079*(g-.5);
        const vein=j===fracture?.312:j===fracture+1?.152:0;
        const toe=ease(.84,.12,abs(s+facing*.376));
        const bend=s*(.799+.313*up)+.064*slip+.113*sin(3.16*up);
        const width=r*1.324*aspect*bend*(.89-.054*slip);
        const extent=slate?.842:1.023;
        const reach=(.787+.278*g+slip*.479)*f*(1.-vein)+toe*(.417-.473*up);
        const depth=r*extent*(crown*reach-.072*(1.-crown));
        const cut=up*(.311*slip-.27*vein)+.159*s*facing+.053*sin(k+2*j);
        const q=off(c,ca*depth-sa*width,sa*depth+ca*width,h*(cut-.19*toe*(1.-up)));
        row.push(dot(q,tone(strata[t],(.73+.296*g)*(1.-vein*.967))));
      }
      contours.push(row);
    }
    function face(u,v,w){
      const n=cross(delta(v.p,u.p),delta(w.p,u.p));if(hypot(...n)<.2)return;
      seam(m,{...u,n},{...v,n},{...w,n},M.rock);
    }
    const foot=dot(low,strata[0]),root=dot(p,strata[1]),heel=dot(high,strata[4]);
    const bottom=contours[0];
    for(let j=0;j<n;j++)face(foot,bottom[j+1],bottom[j]);
    for(let t=1;t<contours.length;t++){
      const hi=contours[t],lo=contours[t-1];
      for(let i=0;i<n;i++){
        face(lo[i],lo[i+1],hi[i+1]);face(lo[i],hi[i+1],hi[i]);
      }
      const post=t<4?foot:t===4?root:heel;
      for(const j of [0,n]){
        const L=j?lo[j]:hi[j],R=j?hi[j]:lo[j];
        face(post,L,R);
        if(t===4)face(foot,root,lo[j]);
        if(t===5)face(root,heel,lo[j]);
      }
    }
    const end=contours.at(-1);
    for(let j=0;j<n;j++)face(heel,end[j],end[j+1]);
    m.sway=sw;
    const lit=rnd(k,37)>.474;
    const frond=(r*.417+.237)*(.741+.468*rnd(k+917,11));
    for(let j=0;j<5;j++){
      const q=contours[5][j+3].p,d=a+(j-2)*.493;
      const s=frond*(.384+.298*rnd(k,j));
      B.thicket(m,q,s,d*31+j+41*k,slate?'#4c542b':'#25473e',slate?'#bca96d':'#83a470',5,.866);
    }
    const stalk=[];
    for(let j=0;j<3;j++){
      const q=contours[4][3+j*2].p,d=a+(j-1)*.523;
      const len=(slate?.736:1.194)*(.561+1.139*rnd(k,445+j));
      stalk.push(pendant(m,q,d,len,k+j,lit&&j===1));
    }
    return {stalk,outer:contours[4][5].p,low,high};
  }
  function cliffSprings(m,L,sites,cap){
    const {points:pts,row}=L.wallRibs||{};
    if(!pts)return;
    const narrow=sites.spill,occupied=sites.shelves;
    const count=floor(pts.length/row);
    // 先疏后密。优先将滴水的植床安排在弯道可见的低层岩台。
    for(let j=0;j<count&&sizeOf(m)<cap-657;j++){
      const i=floor(frac(.61803398875*(j+2))*count)*row;
      const k=471+13*i,y=rnd(k,342);
      const bottom=pts[i+2],top=pts[i+row-4];
      if(top-bottom<(narrow?14.237:23.69))continue;
      const z=(bottom+(narrow?10.127:10.746)+(top-bottom-(narrow?12.842:14.816))*(.177+.694*y));
      let q=i;
      while(q<i+row-12&&pts[q+8]<z)q+=6;
      const u=(z-pts[q+2])/(pts[q+8]-pts[q+2]);
      if(u<0||u>1)continue;
      // 同一条真岩棱按高度插值，台板的背面和岩层共享支点。
      const p=[pts[q]+u*(pts[q+6]-pts[q]),pts[q+1]+u*(pts[q+7]-pts[q+1]),z];
      const [x0,y0]=p;
      if(narrow&&!L.sheets.some(w=>hypot(x0-w.x,y0-w.y)<18)&&sin(x0*.216+y0*.474)<.51)continue;
      if(L.edge(x0,y0)<.061||L.clear(x0,y0)<4.84||gapToEnd(L,x0,y0)<12.642)continue;
      if(occupied.some(p=>hypot(x0-p[0],y0-p[1],(z-p[2])/K)<(narrow?3.311:5.63)))continue;
      const a=atan2(L.edge(x0,y0+.32)-L.edge(x0,y0-.32),L.edge(x0+.32,y0)-L.edge(x0-.32,y0));
      const r=(narrow?.862:1.773)+rnd(k,966)*(narrow?1.119:1.472);
      const seat=rise=>{
        let t=q;
        const target=z+rise;
        while(t>i&&pts[t+2]>target)t-=6;
        while(t<i+row-12&&pts[t+8]<target)t+=6;
        const v=(target-pts[t+2])/(pts[t+8]-pts[t+2]);
        if(v<0||v>1||!Number.isFinite(v))return;
        return [pts[t]+v*(pts[t+6]-pts[t]),pts[t+1]+v*(pts[t+7]-pts[t+1]),target];
      };
      const h=r*((narrow?1.062:1.757)+.596*rnd(k,121));
      if(!seat(h*.201))continue;
      let g;const start=m.m.length;
      const ok=take(m,L,cap,()=>{
        g=eave(m,p,a,r,h,k,!narrow,seat);
      },narrow?7.892:8.026);
      if(!ok||!g)continue;
      occupied.push(p);
      hardLimit(m,L,start);
      if(narrow)sites.pendants.push(...g.stalk);
    }
  }
  // 寻找正对浅滩、且在滩沿以上的真岩棱。壁脚往往已经被冲空，不能只投向地面的边界。
  function seepHead(L,s,upper){
    const [x,y]=s.root,{points:r}=L.wallRibs,dx=cos(s.dir),dy=sin(s.dir);
    let least=Infinity,head;
    for(let i=0;i<r.length;i+=6){
      const a=r[i]-x,b=r[i+1]-y,rise=r[i+2]-s.source[2],run=-a*dx-b*dy,side=a*dy-b*dx;
      if(rise<5.16||rise>22.3||run<3.12||abs(side)>4.56)continue;
      const edge=L.edge(r[i],r[i+1]);
      if(edge<.38)continue;
      const score=abs(side)*1.6+abs(rise-(upper?14.5:9))*.41+run*.227-edge*.11;
      if(score>=least)continue;
      head=[r[i],r[i+1],r[i+2]];least=score;
    }
    return head;
  }
  // 两眼泉水沿岩壁析出的阔钙华台。渠底、裙边、流线和出水唇使用同一组截面，
  // 下游逐段加宽，沉积层在转弯处隆起。末端的水帘由这条溪直接折下浅滩。
  function terrace(m,L,s,upper){
    const {source,head,dir:a,k}=s,N=upper?36:22,side=a+PI*.5;
    const pal=upper?['#343d3e','#4e6156','#85926d','#b39e74','#c6af82']:['#282d36','#394849','#507166','#7e896f','#a8ac96'];
    const strata=[],posts=[],stream=[],roots=[];
    const height=head[2]-source[2];
    for(let j=0;j<=N;j++){
      const f=j/N,lift=.352*f+.264*ease(.182,.258,f)+.223*ease(.493,.569,f)+.161*ease(.754,.882,f);
      const bend=(upper?.813:.242)*sin(f*PI)*sin(f*6.48);
      const p=branch(mix(source,head,f),side,bend);
      p[2]=source[2]+height*lift;
      const d=L.clear(...p),cap=min(L.edge(...p)*.773,(d-2.02)*.916);
      const width=min(cap,(upper?2.58:1.192)+1.252*ease(.031,.298,f)+.438*sin(18.21*f)-.367*sin(f*8.774));
      const mouth=min(width*.519,(upper?.871:.511)*(.925-.443*f+.117*sin(15.7*f)));
      const surface=[],row=[],band=.337+.173*cos(f*24.753)+.134*cos(f*69.98);
      for(let h=-7;h<=7;h++){
        const e=abs(h),u=(e>2?(e-2)/5:0),v=e<=2?mouth*e*.5:mouth+u*(width-mouth);
        const rock=v*Math.sign(h)*(e>2?.948+.112*sin(f*14.462+h*.923):1);
        const arc=-u*u*(.311+.687*upper)*ease(.316,.013,f);
        const c=branch(branch(p,side,rock),a,arc);
        const wet=sin(.46*h+f*29.41)+.313*cos(25.65*f+1.28*h);
        const back=upper&&rock>0?1.621:1.196;
        const streamside=.082*cos(.69*h+.23*f)*ease(.213,.0,f);
        c[2]+=e<=2?-.267+.176*(e/2)**2+streamside:
          .163+u*back*(.649+band+.326*wet)*(.611+.552*sin(f*14.34+.75*rock));
        const tone0=e<=2?pal[1]:e<=3?pal[4]:e===4?pal[3]:pal[2];
        if(e<=2)surface.push([c[0],c[1],p[2]+.012*sin(f*41.18+e)*e]);
        row.push(dot(c,tone(tone0,.863+.143*wet+.109*band)));
      }
      const bottom=Math.min(...row.map(o=>L.ground(...o.p)??p[2]-3));
      posts.push([p[0],p[1],bottom,width,p[2]+4.16-bottom]);
      if(j%4===2&&f<.843){
        for(const h of [1,13])roots.push([row[h].p,(h===1?-1:1),j*2+h]);
      }
      strata.push(row);stream.push(surface);
    }
    // 以邻近两截的湿壁切线过渡法线。水蚀突沿保留部分实面，连续唇线不能被三角形切碎。
    function worn(row,top,base,loop=false){
      const n=row.length-1;
      row.forEach((v,i)=>{
        const u=i>0?i-1:loop?n-1:0,w=i<n?i+1:loop?1:n;
        const slope=delta(base[i].p,top[i].p),line=delta(row[w].p,row[u].p);
        v.n=cross(slope,line);
      });
    }
    function soften(v,n){
      const f=v.n;
      return f&&f[0]*n[0]+f[1]*n[1]+f[2]*n[2]>.192?unit(...mix(f,n,.243)):n;
    }
    function patch(r,b){
      const held=m.sway;m.sway=-993;
      for(let i=1;i<r.length;i++){
        const d=r[i-1],e=r[i],f=b[i],g=b[i-1];
        const n=cross(delta(g.p,d.p),delta(e.p,d.p)),v=cross(delta(g.p,e.p),delta(f.p,e.p));
        m.triN(d.p,e.p,g.p,soften(d,n),soften(e,n),soften(g,n),d.c,e.c,g.c,M.rock);
        m.triN(g.p,e.p,f.p,soften(g,v),soften(e,v),soften(f,v),g.c,e.c,f.c,M.rock);
      }
      m.sway=held;
    }
    for(let i=0;i<=N;i++)worn(strata[i],strata[min(N,i+1)],strata[max(0,i-1)]);
    for(let i=1;i<=N;i++){
      patch(strata[i],strata[i-1]);
    }
    // 一条闭合剖线，下接不平整的河床。夹层向内蚀，最薄的高亮环只在水蚀边留下。
    let last=[...strata.map(s=>s[0]).reverse(),...strata[0].slice(1),
      ...strata.slice(1).map(s=>s[14]),...strata[N].slice(0,14).reverse()];
    const band=last.map(({p},i)=>{
      const g=L.ground(p[0],p[1])??p[2]-6,a=sin(i*.838)+.213*sin(i*3.);
      const h=min(p[2]-g,4.36),front=i>=N&&i<=N+14;
      const u=front?0:i<N?-1:i<=N*2+14?1:0;
      return {p,g,h,a,u,front,step:i-N};
    });
    let growth=0;
    // 钙华唇下的渗珠呈几撮不等大的软瘤。根在已有边线上，最深的一道孔隙直接让给落水。
    function nodules(row,r){
      const before=m.m.length,old=m.sway;m.sway=-993;
      const salt=upper?'#bfbc90':'#95b3a1';
      for(const i of [1,3,10,12]){
        const id=r*1303+k+.727*i;
        const ht=.323+.514*rnd(id,178);
        const n=1+floor(3.841*rnd(id,47));
        const color=paint(row[N+i].c,pal[2],.364);
        for(let j=0;j<n;j++){
          const t=(j+.164+.539*rnd(j,id))/n;
          const A=row[N+i].p,B=row[N+i+1].p;
          const anchor=mix(A,B,t),b=s.dir+(i>7?.431:-.427);
          const size=min(hypot(A[0]-B[0],A[1]-B[1])*.681/n,.163)*(.641+.671*rnd(j+8,id));
          if(size<.027||L.clear(...anchor)<2.591)continue;
          const h=ht*(.497+.671*rnd(j,id+79));
          const bead=paint(color,salt,.311+.462*rnd(id,j));
          const rows=[[.072,.527],[.315,1],[.801,.552]].map(([w,l],ii)=>{
            const q=branch(anchor,b,size*(.211+.753*w),-h*w);
            return Array.from({length:5},(_,s)=>{
              const d=b+.094*ii-s*T/5;
              const p=branch(q,d,l*size*(.841+.241*rnd(id,s+71)),-.074*h*sin(d+.316*id));
              return dot(p,tone(ii===1?bead:color,.947+.217*cos(d+.913*k)));
            });
          });
          const tip=loft(m,rows,M.rock);
          cap(m,rows[0],anchor,color,M.rock,true);
          cap(m,tip,branch(anchor,b,.916*size,-h),pal[1],M.rock);
        }
      }
      m.sway=old;growth+=(m.m.length-before)/3;
    }
    for(const [r,d,j] of [[.963,.018,4],[.907,.051,2],[.812,.103,2],[.748,.094,1],
        [.678,.045,3],[.621,.054,2],[.551,.141,1],[.476,.114,2],[.446,.064,3],[.398,.088,2],[.298,.143,1],[.267,.068,1],[.166,.034,2],[.137,.057,1],[.102,.058,1],[0,.008,0]]){
      const next=band.map(({p,g,h,a,u,front,step})=>{
        const x=u?side+(u<0?PI:0):s.dir,shrink=d*h*(.791+.291*a+.237*sin(1.177*step+k+r*4.031));
        const inset=front?.348+.39*cos(step*.583+r*4.313)+.227*sin(step*1.39):0;
        const pocket=front?ease(.913,.21,r)*(.25+.737*ease(5.86,.728,abs(step-7))+.389*inset+.137*cos(step*1.632)):0;
        const q=branch(p,x,-shrink-pocket);
        if(front){
          const spread=(step-7)*.101*ease(.944,.127,r);
          q[0]+=cos(side)*spread;q[1]+=sin(side)*spread;
        }
        const rim=sin(.191*k+step*.996+.881*a+.157)*.619+.281*sin(step*2.334+.352*r);
        q[2]=(r<.01?(L.ground(...q)??g):g)-.361+r*(p[2]-g+.337)+h*(.084*a+.043*inset+.094*rim)*sin(PI*r);
        // 钙华的乳色在肩部局部留存，水下浸蚀处露出青褐色岩底。
        const stain=ease(.821,-.162,.783*rim+.391*cos(.436*step+5.64*r));
        const lobe=ease(-.731,1.24,.653*sin(.661*step+4.93*r+k)+.471*cos(1.18*step-5.9*r)+.253*rim);
        const grow=ease(.6,.019,r)+.347*ease(.11,.747,abs(rim));
        const skirt=paint(pal[1],pal[2],sat(.537+.283*rim));
        const clay=paint(skirt,pal[j],(.288+.517*stain)*(.184+.898*lobe));
        const color=front?paint(clay,pal[1],.473*grow+.173*inset):clay;
        return dot(q,tone(color,.821+.084*a+.153*r-.067*stain));
      });
      if(r===.963)worn(last,last,next,true);
      worn(next,last,next,true);patch(last,next);last=next;
      if(r===.963||r===.678||r===.446)nodules(next,r);
      if(upper&&(r===.812||r===.446||r===.678)){
        for(const i of r===.678?[10,13]:r===.812?[1,3,12]:[0,1,14]){
          const pt=next[N+i].p;
          const rad=i>9?.717:.536,d=s.dir+(i>9?.748:-.616);
          if(r===.446||i===10)B.fern(m,pt,rad,d,k+i,true,false,6);
          else pendant(m,pt,d,rad,k+i*71,false);
        }
      }
    }
    const leaves=[];
    for(const [p,d,j] of roots){
      const r=.741+.783*rnd(k,j),b=a+d*.411;
      if(j%4===1)leaves.push(pendant(m,p,b,r*1.346,k+j,!upper&&j%3===1));
      else B.fern(m,p,r*1.34,b,k+j,true,false,6);
    }
    s.track=stream.map(r=>r[2]);s.lip=stream[0];
    return {posts,leaves,stream,growth};
  }
  // 泉瀑只接已经淹水的真实三角面。调整河床时重新寻邻岸，不从空地生水。
  function coldPools(m,L,sites,budget){
    sites.growth=0;
    for(const [j,w] of L.sheets.entries()){
      let index=0;
      while(index<18){
        const t=index++,a=(j===0?2.391:.532)+.126*(t%2?1:-1)*floor((t+1)/2);
        let r=0;
        for(;r<1.432;r+=.033)if(L.water(w.x+cos(a)*r*w.rx,w.y+sin(a)*r*w.ry)==null)break;
        const hit=[w.x+cos(a)*(r-.255)*w.rx,w.y+sin(a)*(r-.255)*w.ry,w.z];
        const p=seedPoint(L,w.x+cos(a)*(r+.164)*w.rx,w.y+sin(a)*(r+.164)*w.ry,-.064);
        if(!p||!floorOK(L,p[0],p[1],1.391)||L.water(hit[0],hit[1])==null||L.clear(hit[0],hit[1])<2.391)continue;
        const k=4159+j*713,radius=j===0?1.349:1.121,b=atan2(hit[1]-p[1],hit[0]-p[0]);
        const h=min(L.roof(p[0],p[1])-p[2]-1.876,j===0?12.637:7.631);
        const source=branch(p,b,radius*.731,.937*h),fall={root:p,source,hit,dir:b,k};
        const upper=j===0;
        fall.head=seepHead(L,fall,upper);if(!fall.head)continue;
        let slope;const start=m.m.length;
        if(!take(m,L,budget,()=>{
          slope=terrace(m,L,fall,upper);
          cataract(m,L,fall,slope.stream);
        }))continue;
        for(const [u,v,z,r,rise] of slope.posts)sole(L,[u,v,z],r*1.065+.086,rise);
        hardLimit(m,L,start,3.121);
        sites.growth+=slope.growth;budget+=slope.growth;
        sites.pendants.push(...slope.leaves);sites.falls.push(fall);break;
      }
      // 沿水岸的一圈湿苔由主流喂养，向坡面疏开。短叶在脚踝以下，避开正中的石阶。
      for(let i=0;i<87;i++){
        const k=753+j*31+i,a=i*2.393+.371*sin(k);
        const r=.563+1.037*rnd(k,622);
        const p=seedPoint(L,w.x+cos(a)*r*w.rx,w.y+sin(a)*r*w.ry,-.146);
        if(!p||!floorOK(L,p[0],p[1],.197)||!openFoot(L,p[0],p[1],.379))continue;
        const wet=L.water(p[0],p[1]);
        if(wet!=null&&wet-p[2]>.371)continue;
        const s=.527+.413*rnd(746,k);
        if(sizeOf(m)>budget-78)break;
        if(take(m,L,budget,()=>{
          if(i%3===1)ledge(m,L,p,s*.793,.347*s+.285,a,k,'#5a6256',6,M.moss);
          B.thicket(m,p,s*.758,k,'#204639',i%2?'#699464':'#6eaa89',5,.131);
          if(i%4===1)B.fern(m,p,.953*s,a,k,true,false,5);
        }))sites.eddies.push(p);
      }
    }
  }
  // 雨水沿软层冲出支沟。钙华在水沿叠加，主槽外侧低矮湿润，背坡的岩片积土生蕨。
  function sinter(m,L,p,r,h,a,k,wet,shade){
    const n=h>3.32?14:10,out=[],tilt=.221*sin(k*4.11),e=.476+.446*rnd(k,477);
    const cap0=wet?'#9a9177':shade?'#617269':'#927851',mud=shade?'#233a3b':'#443a35';
    const patina=wet?'#5e7c58':shade?'#435946':'#846242';
    const hx=cos(a),hy=sin(a),recess=.729+.174*rnd(k,67);
    const layers=[[0,.897,.032],[.158,1.06,.233],[.453,.969,.419],[.587,.942,.346],[.68,recess,.281],
      [.733,.89,.517],[.801,.94,.848],[.926,.794,.932],[1,.513,.73]];
    for(const [t,w,g] of layers){
      const row=[];
      for(let j=0;j<n;j++){
        const d=T*j/n+.176*t,wear=sin(j*2.311+k*.221)+.331*sin(j*t*1.427+k);
        const x=r*(cos(d)*w*(.893+.167*rnd(k,j))+.128*t*sin(k));
        const y=e*r*sin(d)*w*(.917+.086*wear);
        const u=p[0]+x*hx-y*hy,v=p[1]+x*hy+y*hx,z=L.ground(u,v)??p[2];
        const wearCap=ease(.643,1,t);
        const zTop=.937+(.062-.051*wearCap)*wear+(.074*cos(d)+tilt*sin(d))*(1-.553*wearCap);
        const q=[u,v,(z-.122)*(1.-t)+t*(p[2]+h*zTop)];
        const note=paint(mud,cap0,g+.063*wear+.059*cos(d));
        row.push(dot(q,t>0.71?paint(note,patina,(wet?.89:.41)*ease(-.31,1.,wear)):note));
      }
      out.push(row);
    }
    const held=m.sway;if(wet)m.sway=-993;
    const ring=loft(m,out,M.rock),peak=off(p,0,0,h*.971);
    const crown={p:peak,c:rgb(wet?patina:cap0),n:unit(-.137*hx+.323*tilt*hy,-.137*hy-.323*tilt*hx,1)};
    for(let i=0;i<n;i++)seam(m,ring[i],ring[(i+1)%n],crown,M.rock);
    m.sway=held;
    return {peak,root:ring[floor(n*.72)].p,rim:out[6][1].p};
  }
  function tufa(m,L,data,limit){
    const groups=[];
    function stone(p,r,h,a,k,wet,wall){
      if(!p||sizeOf(m)>limit-277||r<.32||!floorOK(L,p[0],p[1],.37*r))return;
      const shade=p[0]<28||p[1]>183.6;let host;
      const from=m.m.length;
      if(!take(m,L,limit,()=>{
        host=sinter(m,L,p,r,h,a,k,wet,shade);
        if(wet||rnd(k,311)>.67){
          B.fern(m,host.root,min(1.352,r*(.458+.741*rnd(k,433))),a,k+6,wet,false,7);
          if(r>1.2&&h>2.23&&rnd(k,51)>.53)pendant(m,host.rim,a,r*.516,k+7,shade);
        }
      }))return;
      let low=p[2]-.576,rise=h,span=1.018*r;
      for(let j=3*from;j<m.p.length;j+=3){
        if(m.m[j/3]%32!==M.rock)continue;
        const x=m.p[j],y=m.p[j+1],z=m.p[j+2];
        low=min(low,z);rise=max(rise,z-(L.ground(x,y)??z));
        span=max(span,hypot(x-p[0],y-p[1])-.138);
      }
      if(rise>.427){
        sole(L,[p[0],p[1],low+.576],span,h*1.271+p[2]-low-.576);
        if(wall||h>1.279)hardLimit(m,L,from,2.8);
        else alcove(L,p,r*1.079,h*1.363);
      }
      groups.push(p);data.skirts.push(p);
      return host;
    }
    // 分段抬升的支撑石把主瀑的冲击底盘接回山坡，避让流水正面。
    for(const s of data.falls){
      const n=s.track.length;
      for(const side of [-1,1]){
        const u=s.dir+PI*.5*side;
        for(let j=0;j<5;j++){
          const r=j===0?.863:.358+.426*rnd(j+24,s.k+side);
          const p=atStart(L,branch(branch(s.source,u,1.27+.283*j+1.044*r),s.dir,.634-.256*j),-.162);
          stone(p,r,j===0?2.861+1.773*side:.336+.534*rnd(s.k+521,j),u+.757*j,s.k+13*j+side,true,true);
        }
      }
      for(let i=0;i<n-1;i+=2){
        const f=i/n,k=s.k+i,axis=s.track[i];
        for(const side of [-1,1]){
          const run=.371*side*sin(f*19.54)+.671*rnd(k,side);
          const a=s.dir+side*PI*.5;
          const root=branch(axis,a,.763+run+min(.964,f*4.9));
          const p=atStart(L,root,-.122);if(!p)continue;
          const r=min(2.63,.802+1.811*rnd(k+2,side),L.clear(...p)-2.017,L.edge(...p)*.77);
          if(hypot(p[0]-s.source[0],p[1]-s.source[1])<1.23*r+.994)continue;
          const h=(axis[2]-p[2])*(.18+.776*rnd(k+48,side));
          if(h<.861)continue;
          stone(p,r,h,a+.694*side,k+271*side,true,true);
        }
      }
    }
    // 仅在崩壁根部、滴水线和背风凹处沉积，不按路段数给两侧配发石堆。
    for(let i=0;i<687;i++){
      if(sizeOf(m)>limit-377)return;
      const k=16621+47*i,s=L.seg[floor(rnd(k,413)*L.seg.length)];
      const side=rnd(k,981)>.5?1:-1,ang=bearing(s);
      const q=beside(s,rnd(k,672),side*(3.31+10.441*rnd(k,481)));
      const p=atStart(L,q,-.139);if(!p)continue;
      const [x,y]=p,d=L.edge(x,y),rock=.379*sin(.689*x-.451*y)+.368*cos(.218*x+.167*y);
      const damp=L.sheets.some(w=>hypot((x-w.x)/w.rx,(y-w.y)/w.ry)<2.24);
      if(!damp&&rock<.196||!plantable(L,p,.473)||d>3.21)continue;
      if(groups.some(v=>hypot(x-v[0],y-v[1])<1.939))continue;
      const r=min(2.63,d*.839,L.clear(x,y)-2.029);
      if(r<.694)continue;
      const h=r*(.41+2.183*rnd(k,433)),a=ang+.31*sin(3*k);
      if(!stone(p,r,h,a,k,damp,false))continue;
      for(let j=1;j<4;j++){
        const q=branch(p,a+(rnd(k,j)-.37)*2.51,r*(.573+.71*rnd(k+34,j)));
        const z=atStart(L,q,-.132);
        if(!z||L.water(...z)!=null)continue;
        stone(z,r*(.203+.43*rnd(k,j)),h*(.139+.433*rnd(k,j+133)),a+k*.314,k+j*59,damp,false);
      }
    }
  }
  // 长期渗水的天顶从岩层节理垂下短而薄的石帘。根圈用真实顶面的逐点高度，
  // 底缘错落，不在路中央排成一圈石牙。在岩阶入口保持风蚀色，末段换成灰蓝的湿石。
  function flutes(m,L,data,limit){
    for(let turn=0;turn<5;turn++)for(const s of L.seg){
      if(sizeOf(m)>limit-590)return;
      const k=s.j*811+turn*379,side=(s.j+turn)%2?1:-1;
      const t=.245+.514*rnd(k,312),r=s.a[3]+(s.b[3]-s.a[3])*t;
      const p=beside(s,t,r*side*(.557+.19*rnd(k,206))),a=bearing(s);
      if(!floorOK(L,p[0],p[1],.827)||L.eyes.some(([x,y,rx,ry])=>hypot((p[0]-x)/rx,(p[1]-y)/ry)<1.834))continue;
      const z=L.roof(p[0],p[1]);
      const gap=z-L.ground(p[0],p[1]),h=min(gap-10.914,3.227+rnd(712,k)*7.091);
      if(h<2.86||data.pendants.some(v=>hypot(v[0]-p[0],v[1]-p[1])<2.117))continue;
      const count=4+floor(3.871*rnd(631,k)),cool=s.j>7;
      const roots=[],from=m.m.length;
      if(!take(m,L,limit,()=>{
        for(let i=0;i<count;i++){
          const f=i/(count-1),d=(f-.5)*3.121+.244*sin(k+i*.871);
          const b=branch(branch(p,a,d),a+PI*.5,.343*sin(f*4.734+k*.187));
          const ceiling=L.roof(b[0],b[1])??z;
          const n=6,l=h*(.238+.612*sin(f*PI))*(.48+.76*rnd(i+83,k));
          const wide=.258+.328*rnd(k,i+913);
          const rows=[];
          for(const [f,q,note] of [[0,.083,0],[.157,.281,1],[.512,.434,2],[.788,.632,1],[.876,.861,2],[1,1.335,3]]){
            const col=(cool?['#788f7b','#4d5f59','#576963','#2e3b3b']:['#aa9679','#716b5d','#6e5d53','#3a373b'])[note];
            const row=[];
            for(let j=0;j<n;j++){
              const u=branch(branch(b,a+.672*k,wide*(1-f)*.543),a+j*T/n,wide*q*(.81+.29*rnd(j+i*41,k)));
              const top=L.roof(u[0],u[1])??ceiling;
              u[2]=(ceiling-l)*(1-f)+top*f-(f===1?.002:.043);
              row.push(dot(u,tone(col,.844+.349*rnd(k*117+i,j))));
            }
            rows.push(row);
          }
          const tip=branch(b,a+.672*k,wide*.552,ceiling-b[2]-l-.064);
          loft(m,rows,M.rock);
          cap(m,rows[0],tip,cool?'#7d9891':'#af9575',M.rock,true);
          if(i===2)roots.push(tip);
        }
      },9.066))continue;
      hardLimit(m,L,from,2.911);
      data.pendants.push(...roots);
    }
  }
  // 有散射光的旧河湾长出铁线蕨。淡色种土沿水线堆积，背风侧保留未展开的新羽。
  function maiden(m,p,a,r,k,dark){
    const trunk=dark?'#374940':'#48562e',dawn=dark?'#629064':'#9cb55e';
    const low=dark?'#254b43':'#476535';
    for(let j=0;j<4;j++){
      const b=a+j*1.953,l=r*(.529+.361*rnd(k+5,j)),rise=r*(1.716-.284*j);
      const q=branch(p,b,l*.371,rise),tip=branch(q,b+.169,l*.673,.416*l);
      const mid=branch(q,b,l*.316,.493*l);
      P.CITY.rootLine(m,[p,q,mid,tip],.008*r,.003*r,trunk,M.bark,3);
      for(let n=0;n<6;n++){
        const f=.078+.1844*n,u=f<=.5?mix(q,mid,2*f):mix(mid,tip,2*f-1);
        const side=n%2?1:-1,d=b+side*(1.328-.765*f)+.226*(rnd(k+j,n)-.5);
        const s=l*(.317-.132*f)*(.919+.17*rnd(k+13*j,n));
        const glow=paint(low,dawn,.596+.236*f+.073*rnd(k,n));
        const shade=paint(low,dawn,.294+.181*f);
        // 铁线蕨的叶脉从叶柄处分叉成扇。中间留一处浅凹，向两侧轻垂，茎尖也有小叶。
        function at(x,y,z,colour){
          const r=branch(branch(u,d,x*s,z*s),d+PI*.5,y*s);
          const nx=-.214+.469*x,ny=.774*y+.177*side;
          return {p:r,n:unit(cos(d)*nx-sin(d)*ny,sin(d)*nx+cos(d)*ny,1),c:rgb(colour)};
        }
        const stem=at(0,0,0,low),fold=at(.883,0,.192,glow);
        for(const sign of [-1,1]){
          const span=sign*(1.+.181*side*sign);
          const shoulder=at(.639,.517*span,.098,shade);
          const outer=at(.851,.477*span,.063,glow);
          const rim=at(.976,.273*span,.089,glow);
          const notch=at(.966,.121*span,.137,glow);
          const el=sign>0?[notch,rim,outer,shoulder]:[shoulder,outer,rim,notch];
          if(sign>0)seam(m,stem,fold,shoulder,M.leaf);
          else seam(m,stem,shoulder,fold,M.leaf);
          for(let j=0;j<3;j++)seam(m,fold,el[j],el[j+1],M.leaf);
        }
      }
    }
  }
  // 脚旁的幼叶沿短根交错展开。长叶越过叶心后垂下，外叶短、叶柄低，顺坡留出叶下暗隙。
  function bankFronds(m,L,p,a,size,k,lit){
    const base=lit?'#304d38':'#1e3e37',first=m.m.length,phase=m._bk;
    function rewind(n,old){
      m.m.length=m.w.length=n;m.p.length=m.c.length=m.n.length=n*3;m._bk=old;
    }
    for(let j=0;j<3;j++){
      const s=193*k+j*67,half=rnd(s,57)-.5;
      const angle=a+j*2.213+.615*half,r=size*(.689-.13*j)*(.843+.216*rnd(13,s));
      const w=r*(.227+.061*rnd(s,181));
      const rise=r*(.214+.096*j+.164*rnd(191,s));
      const arch=r*(2.452-.216*j+.732*half);
      const tip=lit?paint('#648448','#85a862',rnd(s,516)):paint('#396655','#6e915d',rnd(s,433));
      // 检查实际卷曲两缘。叶心或叶背遇到陡坎，先顺坡翘起，仍贴壁时朝两侧错开。
      const start=m.m.length,state=m._bk;
      let open=false;
      for(const turn of [0,.452,-.452,.729,-.729]){
        const d=angle+turn,t=branch(p,d,r),top=L.ground(t[0],t[1]);
        if(top==null)continue;
        let dz=max(rise,top-p[2]+.124*r+.049);
        for(let trial=0;trial<2&&dz<=r*1.427;trial++){
          B.leaf(m,p,d,r,dz,arch,w,base,tip,s,3,j===0?3:2,2);
          let lift=0;
          for(let i=start;i<m.w.length;i++){
            const f=floor(m.w[i]/256)%256/255;
            if(f<.19)continue;
            const n=i*3,z=L.ground(m.p[n],m.p[n+1]);
            if(z==null){lift=Infinity;break;}
            let high=z;
            if(m.p[n+2]-z<.084){
              // 与顶点摆动一致。贴土的卷边留出最大风力下朝坡侧移动、向下回落的净空。
              const a=floor((m.w[i]-2097152)/262144)*.23/64;
              if(a>0)for(const dx of [-a,0,a])for(const dy of [-.8*a,0,.8*a]){
                const edge=L.ground(m.p[n]+dx,m.p[n+1]+dy);
                high=max(high,(edge??Infinity)+1.2*a);
              }
            }
            lift=max(lift,(high+.014-m.p[n+2])/f);
          }
          if(lift===0){open=true;break;}
          rewind(start,state);
          dz+=lift*1.146;
        }
        if(open)break;
      }
      if(!open){rewind(first,phase);return false;}
    }
    return true;
  }
  // 水、渗流线和顶裂口共同决定生长地。不会在两边齐刷刷排同一种草。
  function rillField(m,L,data,cap){
    const hubs=[];
    for(const s of data.falls)hubs.push([s.root[0],s.root[1],.845,5.728]);
    for(let j=0;j<557;j++){
      const k=6583+13*j,s=L.seg[floor(rnd(k,43)*L.seg.length)];
      const q=beside(s,rnd(k,643),(2.37+11.36*rnd(k,88))*(rnd(k,218)>.51?1:-1));
      const x=q[0],y=q[1],z=L.ground(x,y);
      if(z==null||!floorOK(L,x,y,.431))continue;
      const light=max(...L.eyes.map(([u,v,rx,ry])=>ease(2.347,.264,hypot((x-u)/rx,(y-v)/ry))));
      const pool=max(...L.sheets.map(w=>ease(2.55,.674,hypot((x-w.x)/w.rx,(y-w.y)/w.ry))));
      const cave=s.j>10&&s.j<14;
      const gain=light*.633+.476*pool+.164+.317*sin(.317*x-.388*y)+.142*cos(.783*x+.293*y);
      if(gain<.396||rnd(79,k)>gain)continue;
      if(hubs.some(([u,v])=>hypot(x-u,y-v)<1.883))continue;
      hubs.push([x,y,gain,1.463+1.681*rnd(k,358),light,cave]);
    }
    hubs.sort((a,b)=>b[2]-a[2]);
    for(let n=0;n<15;n++)for(let i=0;i<hubs.length;i++){
      if(sizeOf(m)>=cap-24)return;
      const [x,y,g,w,light=1,cave]=hubs[i],k=197+503*i+n;
      const a=2.396*n+.843*rnd(i+111,k),f=sqrt((.13+n)/15),r=w*f;
      const p=seedPoint(L,x+cos(a)*r,y+sin(a)*r,-.063);
      if(!p||!floorOK(L,p[0],p[1],.352)||L.water(...p)!=null||!openFoot(L,p[0],p[1],.083))continue;
      const size=(.479+.682*rnd(k,311))*(.939+.41*light)*(.547+.841*sat(g))*(1.285-.571*f);
      const fresh=light>.241||i%2===1;
      let fitted=true;
      if(!take(m,L,cap,()=>{
        if(n<3&&g>.694&&rnd(k,443)>.454)maiden(m,p,a,size,k,light<.311);
        else if(n%4===0&&fresh)B.fern(m,p,size,a,k,true,false,7);
        else if(n<7&&!fresh){
          // 水痕外缘的小菌伞在暗湾聚集，卷边与干茎松松脱离土色。
          const r=size*(.58+.427*rnd(k,319)),moss=cave?'#859d84':'#c3a465';
          const stem=branch(p,a,.176*r,.837*r);
          rod(m,p,stem,.023*r,.015*r,'#ad906b',M.flat,4);
          m.ball(...stem,.133*r,.124*r,moss,M.flat,3,6);
          m.cyl(stem[0],stem[1],stem[2]-.026*r,stem[2]+.092*r,.174*r,.096*r,moss,M.flat,7);
        }else{
          fitted=bankFronds(m,L,p,a,size,k,light>.333);
        }
      })||!fitted)continue;
      data.silts.push([...p,a,!fresh]);
    }
  }
  function spillBuild(m,L){
    const t=m.m.length,start=t/3,sites=state(L,true);
    coldPools(m,L,sites,start+26560);
    const extra=min(2517,sites.growth);
    tufa(m,L,sites,start+45110+extra);
    cliffSprings(m,L,sites,start+58600+extra);
    flutes(m,L,sites,start+69800+extra);
    rillField(m,L,sites,start+91100+extra);
    airwash(m,L,t,true);
    L.spillData=sites;
    m.pk(0);
  }
  function dripMarks(m,p,r,k){
    const a=2.194+k*.735,b=off(p,0,0,-1.693*r);
    vane(m,p,b,[r*cos(a),r*sin(a),-.08*r],r*.043,'#89b8b1','#dbdfc8',M.lake);
    vane(m,p,b,[-r*sin(a),r*cos(a),.062*r],r*.125,'#91b6a3','#b3d6cb',M.lake);
  }
  // 泉谷的豆娘顺着浅水上方来回觅食。有人走近时贴水掠向另一股静水，
  // 再接回原本的轨迹。只读取上一层沿水带来的物种、湿度和流量，不额外生成物品。
  function skimmer(L,s,t,player){
    const q=s.hit,a=s.dir,side=a+PI*.5,u=.931*t+s.k*.175;
    const w=branch(q,a,1.445+.479*cos(.56*u),1.262+.421*cos(1.19*u)+.252*sin(.71*u));
    const center=branch(w,side,1.108*sin(u));
    const du=player?center[0]-player.u:0,dv=player?center[1]-player.v:0;
    const startle=player?ease(3.543,.589,hypot(du,dv,(player.z-q[2])/K)):0;
    const scale=1/hypot(du,dv,.496);
    let p=off(center,startle*1.174*du*scale,startle*1.174*dv*scale,startle*(2.046+5.206*ease(1.16,.19,hypot(du,dv))));
    // 避开窄湾和混在水线里的岸石。升起时仍沿原水道，不能越过干岸。
    if(L.water(...p)==null){
      let lo=0,hi=1;
      for(let i=0;i<7;i++){
        const f=(lo+hi)*.5;
        if(L.water(...mix(q,p,f))==null)hi=f;else lo=f;
      }
      p=mix(q,p,.966*lo);
    }
    return {p,d:a+atan2(1.108*cos(u)+.512*startle*dv*scale,-.268*sin(.56*u)+.511*startle*du*scale),startle};
  }
  function dance(m,fly,t){
    const {p,d,startle}=fly;
    const end=branch(p,d,-.286,.044+.132*startle),beak=branch(p,d,.092,.062);
    const shell='#29606a',pearl='#92bca7';
    rod(m,end,p,.011,.021,shell,M.flat,5);
    rod(m,p,beak,.04,.029,'#457769',M.flat,5);
    for(let j=1;j<=3;j++)rod(m,mix(p,end,.23*j),mix(p,end,.23*j+.069),.022-j*.002,.017-j*.001,pearl,M.flat,4);
    m.ball(...beak,.043,.071,'#568374',M.flat,3,5);
    for(const s of [-1,1]){
      m.ball(...branch(beak,d+s*PI*.5,.036),.023,.059,'#1b383a',M.flat,2,4);
      for(const side of [-1,1]){
        const angle=d+s*(1.706-.271*side);
        const beat=.553+.79*sin(32.18*t+.628*side)+startle*.259;
        const wing=branch(p,d,.024*side,.02),tip=branch(wing,angle,.334-.071*abs(beat),.261*beat+.019*side);
        // 四片膜翅的上缘连着同一条弯脉。中段留一小段较深的翅斑，最细的尖梢回到湿润青色。
        const sky=side===1?'#94beb3':'#87afa7',blue=side===1?'#285376':'#325878';
        const n=8,z=unit(-.23*beat*cos(angle),-.23*beat*sin(angle),1);
        let prev;
        for(let i=0;i<=n;i++){
          const f=i/n,t=sin(PI*f),axis=branch(mix(wing,tip,f),d,-.016*t,t*(.026+.021*beat));
          const w=(.002+(.04-.003*side)*t**.573)*(.76+.425*f);
          const pigment=ease(.343,.571,f)*ease(.893,.708,f);
          const color=paint(paint(shell,sky,.346+.664*f),blue,.923*pigment);
          const A=branch(axis,d,-w,-.017*t),B=branch(axis,d,w*.691,.016*t);
          const row=[{p:A,c:tone(color,.864),n:z},{p:axis,c:color,n:z},{p:B,c:paint(color,sky,.31),n:z}];
          if(prev)for(let j=0;j<2;j++){
            seam(m,prev[j],prev[j+1],row[j+1],M.flat);
            seam(m,prev[j],row[j+1],row[j],M.flat);
          }
          prev=row;
        }
      }
    }
  }
  // 圈纹被真实水面截断。踏水和轻触水面的翼迹都留在当前水盆内。
  function wavelet(m,L,p,phase,reach,fade){
    const r=reach*(.137+.863*phase),width=.046*(1.-phase)*fade;
    const o=off(p,0,0,.043),n=23;
    for(let i=0;i<n;i++){
      if(i%9===3||(i===17&&phase>.57))continue;
      const at=(j,w)=>{const a=j*T/n;return branch(o,a,r*(1.+.027*sin(3*a+1.763*phase)+.018*cos(5*a))+w*(.717+.271*sin(5*a)),.002);};
      const a=at(i,0),b=at(i+1,0),c=at(i+1,width),d=at(i,width);
      if(L.water(...a)==null||L.water(...b)==null||L.water(...c)==null||L.water(...d)==null)continue;
      m.quad(a,b,c,d,i%3?'#a1beab':'#81beb4',M.lake);
    }
  }
  function spray(m,s,t,wet,flow,near){
    const {hit,dir,k}=s;
    // 流量改变水束宽窄和支流间距。不能乘场景累计时间，否则拧动水口或
    // 整点补算会让下游数十股泡迹在一帧内跨完整段坡面。
    const tail=s.track,count=tail.length-1,time=t*(.142+.027*rnd(k,14));
    const strength=.671+.566*flow;
    if(near)for(let i=0;i<19;i++){
      const u=frac(i*.3721+time),j=floor(count*u),v=count*u-j,p=mix(tail[j+1],tail[j],v);
      const x=dir+PI*.5,r=(.035+.047*rnd(k,i))*strength;
      const q=branch(p,x,.132*strength*sin(k+i+u*7.831),.057);
      vane(m,q,branch(q,dir,.159,-.041),[cos(x)*r,sin(x)*r,0],.016,'#9acabc','#80b3aa',M.lake);
    }
    for(let j=0;j<(near?31:14);j++){
      const u=frac(t*(.667+.426*rnd(j,k))+.379*j);
      const v=sin(j*2.413+k*.743)*.846,q=jet(s,v,u);
      if(q[2]<hit[2]+.052)continue;
      const a=dir+PI*.5;
      const r=max(.001,(.016+.022*wet)*strength*sin(PI*u));
      const tail=jet(s,v,min(1,u+.023+.032*rnd(k,j)));
      const gleam=j%4===0?'#a4cbb8':'#73aeac';
      vane(m,q,tail,[r*cos(a),r*sin(a),.017],.003,gleam,j%3?'#ced9cc':'#9cc6bf',M.lake);
    }
    for(let j=0;j<(near?23:9);j++){
      const a=j*2.396+.413*t,r=frac(t*1.473+j*.319);
      const h=(.813+rnd(k+53,j)*1.192)*r*(1-r);
      const p=branch(branch(hit,dir+PI*.5,.296*sin(k+.819*j)),a,.103+.37*r,h+.053);
      dripMarks(m,p,(.034+.037*wet)*sin(PI*r)**1.35+.001,k+j);
    }
  }
  function spillDyn(m,L,o){
    const d=L.spillData;if(!d)return;
    const eye=o.eye||center(L.start),t=o.t||0;
    const near=q=>hypot(q[0]-eye[0],q[1]-eye[1],(q[2]-eye[2])/K);
    const wet=sat(o.eco?.wet??.711),source=m.m.length;
    marked(m,pass,()=>{
      const q=o.player,flow=sat(o.eco?.flow??.535),life=sat(o.eco?.fauna??.524);
      for(const s of d.falls){
        const r=near(s.hit);
        if(r>39.416)continue;
        spray(m,s,t,wet,flow,r<23.5);
        if(r<16.64&&life>.021){
          const p=skimmer(L,s,t*.941+.213*life+.227*s.k,q);
          dance(m,p,t);
          if(p.p[2]<s.hit[2]+1.245)wavelet(m,L,[p.p[0],p.p[1],s.hit[2]],frac(t*1.317),.38,.563);
        }
      }
      // 脚下波纹由共用水面按真实足点绘制。几何水纹只留给偶尔掠过水面的豆娘。
      for(let i=0;i<d.pendants.length&&m.m.length<=source+3*1152;i++){
        const p=d.pendants[i];if(near(p)>21.416)continue;
        const z=L.water(p[0],p[1])??L.ground(p[0],p[1]);
        if(z==null||z>p[2]-.873)continue;
        const f=frac(.489*t+.711*i+.083*sin(i+431));
        if(f>.423+.363*wet)continue;
        const q=off(p,0,0,max(z-p[2]+.163,-.126-(p[2]-z)*f*f*3.784));
        if(q[2]<=z+.168)continue;
        dripMarks(m,q,.037+.046*wet,351+i);
      }
    });
    m.pk(0);
  }
  // 风翼胸腹、眼睑、尾叉与翼腕共享同一条脊柱。坎边裹翼，顺风舒展，转弯时向内压肩。
  function kite(m,at,yaw,s,t,roll,fold=0,pulse=1,detail=false){
    const ca=cos(yaw),sa=sin(yaw),cr=cos(roll),sr=sin(roll),perch=fold>.5;
    const close=perch||detail,stroke=sin(t*10.46+.319*sin(t*2.33))*(1-fold)*pulse;
    const glance=perch?.113*sin(t*1.112)+.193*sin(t*.621):0;
    const dip=perch?.159*ease(.537,1,cos(t*1.214))-.023*sin(t*2.419):.039*stroke;
    const P=(x,y,h)=>{
      if(perch){
        const plump=ease(-.334,.118,x)*ease(-.249,-.091,h);
        y*=1+.146*plump;
        h+=(.061+.148*h)*plump;
        if(x>.18)x-=.134*ease(.18,.556,x);
      }
      if(perch&&x>.176){
        const f=ease(.176,.468,x),u=x-.176,angle=glance*f;
        h-=u*dip*f;
        x=.176+u*cos(angle)-y*sin(angle);
        y=u*sin(angle)+y*cos(angle);
      }
      const v=y*cr-h*sr;
      return off(at,s*(x*ca-v*sa),s*(x*sa+v*ca),s*K*(h*cr+y*sr));
    };
    const vec=(x,y,h)=>{
      const v=y*cr-h*sr;
      return [s*(x*ca-v*sa),s*(x*sa+v*ca),s*(h*cr+y*sr)];
    };
    const velvet='#203747',back='#315767',silver='#8fb5b6',wing='#537f88',shadow='#223041';
    const neck='#c58248',cream='#f0d7a0';
    const stations=[[-.603,.026,.035,-.021],[-.422,.104,.107,-.038],[-.235,.192,.19,-.049],
      [-.049,.238,.239,-.041],[.123,.247,.266,-.008],[.244,.23,.242,.045],
      [.323,.228,.241,.108],[.41,.226,.229,.119],[.487,.211,.208,.126],
      [.563,.176,.162,.121],[.623,.117,.109,.124],[.659,.06,.063,.128]];
    const skin=close?stations:stations.filter((_,j)=>[0,2,4,7,9,11].includes(j));
    const n=close?14:7;
    const rings=skin.map(([x,r,h,lift],j)=>Array.from({length:n},(_,i)=>{
      const a=T*i/n,z=sin(a),y=cos(a);
      const ruffle=1+.014*sin(2.826*t)*sin(j*PI/skin.length);
      const pos=P(x,y*r*ruffle,lift+z*h*ruffle);
      const dark=paint(back,velvet,ease(.14,.88,z));
      const belly=paint(cream,'#b6753d',ease(-.125,.381,x)*(.41+.42*ease(-.62,-.18,z)));
      const throat=ease(.072,.341,x)*ease(.68,.318,x);
      const bib=ease(-.648,-.319,z)*ease(-.102,-.43,z);
      const cheek=ease(.242,.538,x)*(1-ease(.615,.741,x))*ease(-.48,-.14,z);
      const feather=paint(dark,belly,1-ease(-.363,.09,z-.094*sin(5*x)));
      const pale=paint(feather,cream,throat*min(1,bib+.413*cheek));
      return dot(pos,paint(pale,silver,ease(-.7,-.098,x)*(1-ease(-.03,.172,x))*.269));
    }));
    loft(m,rings);
    cap(m,rings[0],P(-.653,0,-.032),back,M.flat,true);
    cap(m,rings[rings.length-1],P(.687,0,.126),neck);
    const beak=(q,x,r,h,z,c)=>Array.from({length:q},(_,j)=>{
      const a=T*j/q;
      return dot(P(x,r*cos(a),z+h*sin(a)),sin(a)<-.047?'#754831':c);
    });
    if(close){
      const bill=[beak(9,.58,.101,.078,.105,neck),beak(9,.65,.088,.067,.11,'#d99a4c'),
        beak(9,.718,.041,.04,.091,'#b9864d')];
      cap(m,loft(m,bill),P(.746,0,.067),'#714633');
    }else cap(m,beak(5,.591,.104,.079,.106,neck),P(.728,0,.069),'#db9c4c');
    for(const d of [-1,1]){
      const Q=(x,y,z)=>P(x,d*y,z);
      if(close){
        // 把虹膜贴到头颅曲面。眨眼压低上下睑，角膜高光同时收进眼睑。
        const blink=perch?1-ease(.914,.994,cos(t*1.38+.304))*.945:1;
        const skinAt=(x,z,lift)=>{
          let i=5;while(i<stations.length-2&&x>stations[i+1][0])i++;
          const [a,r,h,u]=stations[i],[b,g,p,v]=stations[i+1],f=sat((x-a)/(b-a));
          const dz=(z-u-(v-u)*f)/(h+(p-h)*f);
          return Q(x,(r+(g-r)*f)*sqrt(max(.039,1-dz*dz))+lift,z);
        };
        const qEye=(a,b,h)=>skinAt(.49+.076*a,.142+.081*b*blink,h);
        // 一体的眼眶、虹膜和瞳孔，边缘沉入脸颊。白点仅覆在角膜曲面上一厘。
        const rings=[[1.16,-.014,shadow],[1.017,.01,shadow],[.921,.014,'#c09c63'],[.764,.021,'#12202a']];
        const shell=rings.map(([r,h,c],k)=>Array.from({length:12},(_,i)=>{
          const a=i*T/12;
          const p=qEye(r*cos(a),r*sin(a)+.041*k,h);
          return dot(p,k>=2&&blink<.23?shadow:c);
        }));
        const eyeTop=qEye(0,.143,.026);
        for(let j=0;j<3;j++)for(let i=0;i<12;i++){
          const k=(i+1)%12;
          const a=shell[j][i],b=shell[j][k],c=shell[j+1][k],e=shell[j+1][i];
          const N=unit(...vec(.341,d,.16));
          m.triN(a.p,b.p,c.p,N,N,N,a.c,b.c,c.c).triN(a.p,c.p,e.p,N,N,N,a.c,c.c,e.c);
          if(j===2)m.tri(e.p,c.p,eyeTop,'#10202a');
        }
        if(blink>.28){
          const glint=(x,y,r,n,c)=>{
            const patch=(a,b)=>qEye(a,b,.028-.009*hypot(a,b-.123));
            const core=patch(x,y);
            for(let i=0;i<n;i++){
              const a=i*T/n,b=(i+1)*T/n;
              m.tri(core,patch(x+r*cos(a),y+r*sin(a)),patch(x+r*cos(b),y+r*sin(b)),c);
            }
          };
          glint(.19,.436,.251,7,'#f7efdb');
          glint(-.317,-.171,.11,5,'#a4c4c1');
        }
        const brow=[skinAt(.31,.196,.008),skinAt(.414,.272,.011),skinAt(.562,.21,.009)];
        ribbon(m,...brow,vec(.004,d*.013,.017),silver,cream,6);
        ribbon(m,Q(.498,.094,.274),Q(.377,.083,.407),Q(.202,.082,.407),vec(0,d*.036,.016),wing,back,5);
        ribbon(m,Q(.423,.042,.312),Q(.342,.032,.391),Q(.149,.03,.375),vec(0,d*.032,.022),back,velvet,5);
      }
      if(perch){
        const shoulders=[[.201,.149,.041,.037,.077],[.104,.194,.078,.087,.143],[-.044,.198,.127,.094,.137],
          [-.189,.188,.138,.082,.122],[-.372,.165,.098,.062,.081],[-.541,.142,.036,.035,.044],
          [-.679,.155,-.024,.013,.026]];
        const sleeve=shoulders.map(([x,y,z,r,h],j)=>Array.from({length:8},(_,k)=>{
          const a=-d*k*T/8,f=cos(a);
          const ink=paint(j>2?velvet:back,j<3?silver:wing,.384+.31*sin(a)+.15*f);
          return dot(Q(x,y+r*f,z+h*sin(a)),ink);
        }));
        cap(m,loft(m,sleeve),Q(-.753,.155,-.051),velvet);
        for(let j=0;j<5;j++){
          const f=j*.25;
          const from=Q(.093-.166*f,.263-.023*f,.126+.044*f);
          const knee=Q(-.231-.14*f,.299-.079*f,.012+.256*f);
          const tip=Q(-.432-.286*f,.176-.021*f,-.074+.091*f);
          ribbon(m,from,knee,tip,vec(.019,d*.021,.037),f<.2?back:wing,j%2?silver:back,7);
        }
        const ankle=Q(-.049,.124,-.264),toe=Q(.018,.121,-.373);
        rod(m,Q(-.087,.126,-.122),ankle,.029*s,.021*s,bast,M.flat,5);
        rod(m,ankle,toe,.02*s,.014*s,clay,M.flat,5);
        for(const q of [-1,0,1])rod(m,toe,Q(.172-.018*abs(q),.124+q*.056,-.382),.011*s,.004*s,bast,M.flat,4);
      }else{
        // 同一片连续翼面长出飞羽。羽根与肩线共用顶点，外缘短短地错开，
        // 不再在弯翼上另贴一层平直带子，侧看也不会露出互相穿插的尖角。
        const seg=close?20:7,chord=close?5:3,web=[];
        for(let k=0;k<=seg;k++){
          const f=k/seg,bow=sin(PI*f),tip=ease(.646,1,f);
          const w=.569+.242*bow-.473*f**2;
          const inset=close?(k%2?.069:-.021):0;
          const reach=.183+.113*bow-.173*tip+inset;
          const lead=.209+.271*sin(PI*f*.924)-.452*f*f;
          const span=.083+1.612*f;
          const sweep=.093+.173*bow+.172*tip;
          const rise=.073+.164*bow+.761*stroke*f**1.214+.112*f*f;
          web.push(Array.from({length:chord+1},(_,j)=>{
            const v=j/chord,h=v**3,wave=.016*sin(f*17.1-t*.438)*bow*v;
            const pen=h*reach;
            const x=lead-v*w-pen;
            const y=span+v*sweep*bow+.123*pen*f;
            const height=rise+.061*sin(PI*v)-.067*v+.071*pen*stroke+wave;
            const color=paint(wing,velvet,.21+.638*v+.117*tip);
            const pale=ease(.237,.745,f)*(1-ease(.794,1,f))*(.19+.68*ease(.42,.647,v)*(1-ease(.647,.78,v)));
            const shade=close&&k%2?.133*h:0;
            return {p:Q(x,y,height),n:null,c:paint(color,silver,pale+shade)};
          }));
        }
        for(let k=0;k<=seg;k++)for(let j=0;j<=chord;j++){
          const row=web[k],a=delta(web[min(seg,k+1)][j].p,web[max(0,k-1)][j].p);
          const b=delta(row[min(chord,j+1)].p,row[max(0,j-1)].p);
          row[j].n=d===1?cross(a,b):cross(b,a);
          if(j&&k){
            const prev=web[k-1];
            seam(m,prev[j-1],row[j-1],row[j],M.flat);
            seam(m,prev[j-1],row[j],prev[j],M.flat);
          }
        }
      }
      const end=Q(-1.051,.222+.023*cos(t*3.16),.018+.082*stroke);
      ribbon(m,Q(-.287,.041,-.028),Q(-.649,.096,.006),end,vec(0,.091*d,.012),back,velvet,close?6:3);
      if(close)ribbon(m,Q(-.379,.047,-.061),Q(-.772,.123,-.037),end,vec(0,.029*d,.016),neck,rust,4);
    }
  }
  const circles=new WeakMap();
  function windLane(L,p,r,z,ceiling){
    const cliffs=L.wallRibs;
    if(!cliffs)return z;
    const items=[];
    function cloud(c){
      for(let j=0;j<c.length;j+=5){
        if(c[j+3]+4.697<z||c[j+2]-5.77>=ceiling)continue;
        const dx=c[j]-p.u,dy=c[j+1]-p.v,w=c[j+4]+2.088;
        if(abs(dx)>r+w||abs(dy)>.745*r+w||abs(hypot(dx,dy/.745)-r)*.745>w)continue;
        items.push([c[j+2]-5.77,c[j+3]+4.697]);
      }
    }
    cloud(cliffs.caps);cloud(cliffs.crowns||[]);
    // 横过斜枝时可以升高。若上方仍有石唇，则缩小盘旋半径，不穿进悬岩再折返。
    for(const [low,top] of items.sort((a,b)=>a[0]-b[0]))if(z>=low)z=max(z,top+.019);
    return z<=ceiling?z:null;
  }
  function paths(L){
    if(L.windData?.flight)return L.windData.flight;
    if(circles.has(L))return circles.get(L);
    const tracks=[];
    // 每条环线先留整副飞翼的余量。取沿途地面最高处和顶棚最低处，不让翼兽钻进拐角。
    for(const p of L.pins){
      if(p.kind==='work'&&p.at===1||p.i===0||p.i===L.pins.length-1)continue;
      for(const r of [8.36,6.45,4.87,3.71,6.937,5.314,4.116]){
        let low=-1e3,high=1e3,free=true;
        for(let k=0;k<42;k++)for(const shift of [-1.97,0,1.97]){
          const a=k*T/42,u=p.u+(r+shift)*cos(a),v=p.v+(.745*r+shift)*sin(a);
          if(L.edge(u,v)<1.617){free=false;break;}
          const top=L.ground(u,v),roof=L.roof(u,v);
          low=max(low,top+10.22);high=min(high,roof-6.326);
          for(const tree of L.solids)if((u-tree.u)**2+(v-tree.v)**2<(tree.r+1.037)**2)low=max(low,tree.z+tree.h+5.47);
        }
        if(free&&high-low>3.91){
          const z=windLane(L,p,r,low+2.171,high);
          if(z!=null){tracks.push({u:p.u,v:p.v,k:p.i,r,z});break;}
        }
      }
    }
    circles.set(L,tracks);return tracks;
  }
  function orbit(track,t,wind,j){
    // t 是持续运行的秒数，小时交替时的风量不能直接乘上它。只让风调整滑翔和侧倾。
    const {u,v,k,r,z}=track,angle=t*(.407+.022*(k%4))+k*1.7+j*.612+.014*wind*sin(t*.713+k);
    const c=cos(angle),s=sin(angle);
    const head=atan2(.745*c,-s),bank=.169+.108*s+.059*wind;
    const p=[u+c*r,v+.745*s*r,z+1.327*sin(angle*2+.2*k)+.285*cos(t*2.17)];
    const beat=ease(-.842,.476,sin(angle*3+k*.68));
    return {p,head,bank,beat};
  }
  // 细沙和干果壳从实际风孔离开。只有空气的运动有颜色，热风本身不画实体光柱。
  function draft(m,p,t,w,opened){
    for(let j=0;j<3;j++){
      const f=frac(t*(.265+.043*j)+.011*w*sin(t*1.14+j)+j*.307),h=sin(f*PI);
      const a=t*.813+j*2.173,r=.056+f*.362;
      const q=off(p,-.398+r*cos(a)-.376*f,.054+r*sin(a),3.481+f*(2.063+w*2.8));
      if(h<.021)continue;
      const wing=.024*h;
      vane(m,off(q,-wing,.004,0),off(q,wing,.004,.184*h),[.021*h*cos(a),.018*h*sin(a),-.03*h],.009*h,
        clay,grass,M.flat,.536);
    }
    const amount=5+floor(w*5+4*opened);
    for(let j=0;j<amount;j++){
      const f=frac(t*(.237+.167*rnd(69,j))+.011*w*cos(t*1.31+j)+j*.519),g=sin(PI*f);
      const theta=f*(3.137+5.246*rnd(j,63))+j*1.779,r=.087+f*.541;
      const q=off(p,-.41+cos(theta)*r-.451*f*f,.062+sin(theta)*r,3.482+f*(2.88+2.314*w)+g*.419);
      const h=max(.0005,g*(.008+.018*rnd(j,13)));
      m.tri(off(q,-h,0,.007),off(q,h,0,0),off(q,0,h,h*K),j%3?bone:bast);
    }
  }
  function plug(p,opened){
    // 石片未动时斜嵌在喇叭口，拨动后沿外侧滑至堆石。静态每一档都要有依托。
    const lean=.796-.721*opened;
    const core=off(p,-.482+.17*opened-.321*sin(PI*opened),.041-.733*opened,
      3.136-2.557*opened+.548*sin(PI*opened));
    return {core,lean};
  }
  function stalk(L,p,t,v,work,i){
    const sway=sin(t*1.478+.08*v.wind*sin(t*.48)),shaking=sin(work*PI)*sin(work*PI*4);
    const a=i*2.396,r=.126+.164*(i%3),q=branch(p,a,r);
    q[2]=(L.ground(q[0],q[1])??p[2])-.062;
    return {q,h:3.022+.142*i+.343*sin(a)+.178*v.cover,d:2.37+.951*rnd(886,i)+.445*shaking+v.wind*sway*.119};
  }
  function sprout(p,work){
    // 从窝沿抽出一根苇纤。向前理顺时有一点风摆，握点连着巢而非另画一根悬空短绳。
    return off(p,-1.454-.057*sin(PI*work),.056+.051*sin(T*work),2.589+.391*sin(PI*work));
  }
  function tie(pin){
    return off(nestAt(center(pin)),-.529,.391,.208);
  }
  const moved=(channel,work)=>max(channel>.528?1:0,ease(.207,.817,work));
  function aim(L,pin,t,eco={},seconds=0){
    const p=center(pin),work=sat(t);
    if(pin.at===0){
      const {core,lean}=plug(p,moved(eco.channel,work)),X=cos(lean),Z=sin(lean);
      const a=6*T/13,r=1.04*(.927+.12*sin(.417+3*a)+.06*cos(5*a));
      const x=cos(a)*r*.338,y=sin(a)*r*.362;
      return off(core,x*X-.041*Z,y,(x*Z+.041*X)*K);
    }
    if(pin.at===1){
      const {q,h,d}=stalk(L,p,seconds,{wind:eco.wind??.56,cover:eco.cover??.45},work,4);
      const elbow=branch(q,d,h*.026,h*.465),mid=branch(elbow,d,h*.039,h*.224);
      return mix(mid,branch(mid,d,h*.157,h*.243),.24);
    }
    return sprout(p,work);
  }
  function ventMotion(m,L,p,t,v,work){
    const opened=moved(v.channel,work);
    const {core,lean}=plug(p,opened),X=cos(lean),Z=sin(lean);
    const rows=[];
    // 嵌在岩缝的页岩片。最宽的第三圈是实际杖尖落点，外缘的茶褐薄层不随开合滑移。
    for(const [f,w,ink] of [[-.157,.57,0],[-.073,1,1],[.041,1.04,2],[.087,.953,3],[.125,.922,4],[.149,.637,5]]){
      const row=[];
      for(let j=0;j<13;j++){
        const d=j*T/13,wave=.927+.12*sin(.417+3*d)+.06*cos(5*d);
        const x=cos(d)*wave*w*.338,y=sin(d)*wave*w*.362;
        const chink=.011*cos(2*d+.347)+.012*sin(3*d-.66)+.005*sin(9*d);
        const mark=f+(ink>=3?chink:ink===1?-.331*chink:0);
        const q=off(core,x*X-mark*Z,y,(x*Z+mark*X)*K);
        const c=['#332b29','#473c34','#72513a','#ae855e','#786349','#83644a'][ink];
        row.push(dot(q,tone(c,.872+.119*cos(d*4)+.223*rnd(42,j))));
      }
      rows.push(row);
    }
    loft(m,rows,M.rock);
    cap(m,rows[0],off(core,.181*Z,0,-.181*X*K),'#4e403a',M.rock,true);
    cap(m,rows[5],off(core,-.189*Z+.009,-.036,.189*X*K),'#74543d',M.rock);
    marked(m,pass,()=>draft(m,p,t,v.wind,opened));
  }
  function bloomMotion(m,L,p,t,v,work,o){
    const close=!o.eye||hypot(o.eye[0]-p[0],o.eye[1]-p[1])<21.32||work>0;
    for(let i=0;i<6;i++){
      const {q,h,d}=stalk(L,p,t,v,work,i);
      oat(m,q,h,d,171+i,close,.34+.51*v.bloom);
    }
    if(!close)return;
    marked(m,pass,()=>{
      const burst=ease(.173,.452,work)*(1-ease(.53,1,work));
      const bits=floor(6+21*v.bloom+34*burst+17*(v.pollen||0));
      for(let j=0;j<bits;j++){
        const f=frac(t*.311+j*.761+.021*v.wind*sin(t*1.271+j)+.095*burst),pulse=max(.008,sin(PI*f));
        const d=f*(.612+v.wind*1.256+burst*1.173);
        const gap=j%2===0?.009:.006;
        const q=off(p,-.621-d,.376*cos(j)+f*sin(j*.37),3.217+.839*rnd(551,j)+f*(1.512+rnd(76,j))+.198*sin(6*f+j));
        // 芒壳到肩头分向两边，眼前一小段留空，避免扬起的碎屑反复切过第一人称镜头。
        if(o.player){
          const d=hypot(q[0]-o.player.u,q[1]-o.player.v);
          const shift=1-ease(.637,1.171,d);
          q[1]+=(q[1]>o.player.v?1:-1)*(.863*shift);
        }
        if(o.eye&&hypot(q[0]-o.eye[0],q[1]-o.eye[1],(q[2]-o.eye[2])/K)<.636)continue;
        const r=gap*pulse;
        m.quad(off(q,-r,0,0),off(q,0,r,r*K),off(q,r,0,0),off(q,0,-r,-r*K),j%4?honey:bone,M.flat);
      }
    });
  }
  function brood(m,L,p,t,v,work,o){
    const q=nestAt(p),fresh=v.shelter,swung=sin(PI*work);
    const n=2+floor(fresh*9);
    const point=(a,r,z)=>off(q,.941*r*cos(a),.76*r*sin(a),z+.052*cos(3*a));
    for(let j=0;j<n;j++){
      const angle=3.166+sin(j*2.396)*.895;
      const z=.218+.026*j;
      const path=[point(angle-.667,.95,z-.119),point(angle,.919,z+.056),point(angle+.463,1.02,z+.074)];
      P.CITY.rootLine(m,path,.031,.014,j%3?grass:bast,M.bark,3);
    }
    if(fresh>.27){
      for(let j=0;j<(fresh>.685?2:1);j++){
        m.ball(q[0]-.429,q[1]-.196+j*.321,q[2]+.339,.113,.293,'#b0baa6',M.flat,6,8);
      }
    }
    // 风翼蹲在窝芯，访客伸手编巢时朝背风侧挪半步，脚爪仍搭住草底。
    if(v.fauna>.069){
      const glance=sin(t*.918)*.087+.052*sin(t*2.374);
      const size=.829+.093*v.fauna,x=.204+.153*swung;
      const base=off(q,x,-.036+.089*swung,.048+.377*size*K+.031*swung+.009*cos(t*3.019));
      kite(m,base,PI-.368+glance-.916*swung,size,t,.036,1);
    }
  }
  const actor=[ventMotion,bloomMotion,brood];
  function dyn(m,L,o){
    const eye=o.eye||center(L.start),t=o.t||0,v=o.eco||P.DEPTH_ECO?.read?.('wind')||
      {wind:.34,bloom:.53,fauna:.59,cover:.5,shelter:.31};
    const start=m.m.length,near=(x,y)=>hypot(x-eye[0],y-eye[1]);
    for(const a of L.pins){
      if(a.kind!=='work'||near(a.u,a.v)>45)continue;
      const u=o.work?.at===a.at?sat(o.work.t||0):0;
      marked(m,7800+a.at,()=>actor[a.at](m,L,center(a),t,v,u,o));
    }
    marked(m,pass,()=>{
      const sky=paths(L).slice().sort((a,b)=>near(a.u,a.v)-near(b.u,b.v));
      for(const tr of sky){
        const range=near(tr.u,tr.v);
        if(range>56||abs(eye[2]-tr.z)>68)continue;
        const n=v.fauna>.371&&tr.k%2===0?2:1;
        for(let i=0;i<n;i++){
          if(m.m.length-start>3*2382)break;
          const {p,head,bank,beat}=orbit(tr,t,v.wind,i);
          const size=.784+.211*rnd(tr.k,i);
          const close=hypot(p[0]-eye[0],p[1]-eye[1],(p[2]-eye[2])/K)<9.14&&m.m.length-start<3*1310;
          kite(m,p,head,size,t+i*.67+tr.k,bank,0,beat,close);
        }
      }
      // 不是每个谷口都有风尘。沿裸岩和日照下的芒穗取样；离开地面后由同一阵风送走。
      const ground=L.windData;
      if(ground)for(const q of ground.groves){
        if(!q[4]||near(q[0],q[1])>17||m.m.length-start>3*2575)continue;
        for(let j=0;j<5;j++){
          const f=frac(.282*t+.011*v.wind*sin(t*.912+j)+.317*j+q[1]);
          const a=q[3]+sin(j+f*3.791)*.299,h=max(.001,.038*sin(f*PI));
          const p=branch(q,a,.224+f*(.912+1.83*v.wind),.618+1.626*f+.601*cos(j+t*.84));
          const z=L.ground(p[0],p[1]);
          if(z!=null&&z+.047<p[2])vane(m,p,branch(p,a,h*2.873,.07*sin(f*PI)),[0,.47*h,.38*h],.17*h,grass,bone);
        }
      }
    });
    m.pk(0);
  }
  // 谷底向上看出去，坡下是淡灰页岩，迎光的土层只留在贴着天窗口的一面。
  // 采样自已裁过的网格，短边和长边共用相同拾取点。垂草接在岩唇，不接椭圆轮廓。
  function vault(m,L,cache){
    const list=L.windLips;
    if(!list?.length)return;
    const wet=L.index===3,from=m.m.length,reset=m.sway,roof=L.windData?.flight||[];
    const limit=from/3+(wet?5780:8910),slots=[],used=[];
    m.sway=-992;
    const record=cache.vault={bands:0,roots:[],faces:0,low:1e5,cheek:1e5};
    function room(j){
      for(let i=j*3;i<m.p.length;i+=3){
        const x=m.p[i],y=m.p[i+1],z=m.p[i+2],ground=L.ground(x,y);
        if(gapToEnd(L,x,y)<9.41||ground!=null&&z-ground<12.41)return false;
        for(const {u,v,r,z:flight} of roof){
          if(z-flight>6.174)continue;
          if(abs(hypot(x-u,(y-v)/.745)-r)*.745<2.27)return false;
        }
      }
      return true;
    }
    const toss=k=>{m.p.length=m.n.length=m.c.length=3*k;m.m.length=m.w.length=k;};
    function vent(p){
      let dir=0,range=1e4;
      for(const [u,v,a,b] of L.eyes){
        const r=((u-p[0])/a)**2+((v-p[1])/b)**2;
        if(r<range){dir=atan2((v-p[1])/(b*b),(u-p[0])/(a*a));range=r;}
      }
      return dir;
    }
    function stratum(p,lip){
      const [x,y,z]=p,a=vent(p),t=sin(x*.516+y*.443)+.534*sin(y*1.893-x*.392);
      const shift=.548+.353*sin(.868*x+1.263*y)+.164*t;
      const edge=branch(mix(p,lip,.311),a,.484+shift,-1.564-.661*t-.386*shift);
      const crest=branch(mix(p,lip,.796),a,.421+shift*.613,.521*t);
      const cap=branch(lip,a,.184+shift*.272,.317+t*.66+.826*shift);
      // 顶上暗绿的风矮林，发黄的草根顺页岩薄层露出，断面之间留出半截未剥落的干泥层。
      const turf=paint('#877144','#474d2e',sat(.492+.427*t+.182*shift));
      const shale=paint('#785c49','#b49570',sat(.549-.294*t));
      return [[p,tone(shale,.714)],[edge,shale],[crest,tone(turf,1.343)],[cap,tone(turf,1.687)]];
    }
    let id=0;
    for(const [p,q,s,b] of list){
      const k=++id*37+47;
      if(wet){
        const n=mix(mix(p,q,.497),s,.331);
        if(gapToEnd(L,n[0],n[1])<12.58||L.clear(...n)<1.844)continue;
        slots.push({p:n,a:breeze(...n)+1.397,k,face:[p,q,s],rank:rnd(k,17)});
        continue;
      }
      const A=stratum(p,b),B=stratum(q,s),at=m.m.length;
      for(let i=1;i<A.length;i++){
        const [a,c]=A[i-1],[d,f]=B[i-1],[u,v]=B[i],[w,r]=A[i];
        const normal=(x,y,z)=>unit((y[1]-x[1])*(z[2]-x[2])-(y[2]-x[2])*(z[1]-x[1]),
          (y[2]-x[2])*(z[0]-x[0])-(y[0]-x[0])*(z[2]-x[2]),
          (y[0]-x[0])*(z[1]-x[1])-(y[1]-x[1])*(z[0]-x[0]));
        const h=normal(a,d,u),g=normal(a,u,w);
        m.triN(a,d,u,h,h,h,c,f,v,M.rock);
        m.triN(a,u,w,g,g,g,c,v,r,M.rock);
      }
      if(!room(at)){toss(at);continue;}
      record.bands++;
      if(hypot(p[0]-q[0],p[1]-q[1])<.255)continue;
      const stem=mix(A[1][0],B[1][0],.16+.741*rnd(k,97)),a=vent(stem);
      const side=cos(breeze(...stem)-a);
      const rank=rnd(k,92)-.181*side+.165*cos(.264*stem[0]+.567*stem[1]);
      slots.push({p:stem,a,k,rank});
    }
    // 风口挂在一边的卷叶和有背光的芽。岩阶更潮，在相邻岩层间挂一小束苍绿的须根。
    const palms=wet?[['#1c3031','#405b51','#659880','#adbf86'],['#2f3130','#535f44','#849159','#b0ab78']]:
      [['#423932','#53613c','#9c9552','#d6b76a'],['#3e3732','#6a693b','#b7a851','#dbca7f']];
    const ground=(x,y)=>L.ground(x,y);
    for(const {p,a,k,face,rank} of slots.sort((a,b)=>a.rank-b.rank)){
      if(sizeOf(m)>limit-158)break;
      const distance=wet?3.721:1.941;
      if(used.some(q=>hypot(p[0]-q[0],p[1]-q[1])<distance))continue;
      const z=ground(...p),old=m.m.length;
      if(z==null||p[2]-z<19.635)continue;
      const tone=palms[+(sin(.183*p[0]-.236*p[1])>.362)],height=min(p[2]-z-13.412,(wet?4.861:7.384)*(1.472-.714*rnd(k,117)));
      const line=wet?a:(a+breeze(...p))*.5;
      const o=branch(p,line,.392,-.554),n=branch(o,line-.391,.446,-.233);
      // 泉雾凝在岩阶顶，细根周围留一片贴着顶板的不对称湿苔，远看也能分辨它的附着处。
      if(wet&&face){
        const tip=mix(p,o,.685),edge=mix(o,p,.13);
        for(let i=0;i<3;i++){
          const b=face[i],e=face[(i+1)%3],C=tone[i%2?1:0];
          const a=mix(b,tip,.318),f=mix(e,tip,.297);
          m.tri(b,e,a,C,M.rock).tri(a,e,f,tone[1],M.rock);
          m.tri(a,f,edge,tone[2],M.rock);
        }
      }
      P.CITY.rootLine(m,[p,o,n],.101,.044,tone[0],M.bark,4);
      // 成束的形状由短侧根、硬挺的干外叶和朝向气流的年轻卷叶构成，露出几片迎光的叶背。
      const nLeaves=5;
      for(let j=0;j<nLeaves;j++){
        const root=mix(p,o,.116+.166*j),b=line+j*1.959;
        const width=(wet?.263:.379)*(.717+.571*rnd(j,k)),r=.411+.64*rnd(k+17,j);
        const end=branch(root,b,r,-.628-1.146*r);
        const rib=branch(root,b+.174,r*.569,-.143);
        ribbon(m,root,rib,end,[-width*sin(b),width*cos(b),.081],tone[1],tone[j%3===1?3:2],3,M.flat,.671);
      }
      P.DEPTH_AIR.hang(m,n,height,wet?1.213:1.723,line,k,tone,wet?9:12,wet);
      if(rank<(wet?.173:.076))P.DEPTH_AIR.hang(m,o,height*.623,.934,line+2.141,k+27,tone,6,wet);
      if(sizeOf(m)>limit||!room(old)){toss(old);continue;}
      used.push(p);record.roots.push(p);
    }
    m.sway=reset;
    for(let i=from*3;i<m.p.length;i+=3){
      const x=m.p[i],y=m.p[i+1],z=m.p[i+2],g=ground(x,y);
      if(g!=null)record.low=min(record.low,z-g);
      record.cheek=min(record.cheek,gapToEnd(L,x,y));
    }
    record.faces=(m.m.length-from)/3;
    hardLimit(m,L,from,3.376);
  }
  P.DEPTH_SPILL={build:spillBuild,dyn:spillDyn,skimmer,jet};
  P.DEPTH_WIND={build,dyn,paths,orbit,aim,tie,hardLimit,frameGrid,airwash,vault};
  (P.geometryModules||={}).depthWind=loadDepthWind;
})();
