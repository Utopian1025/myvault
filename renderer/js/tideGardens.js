// 维洛拉的旧潮墙。以同一张高度网找每一道涨落潮线，石工不浮在水上。
// 影响走路和投竿的物件进静态网。近处纤草与凿痕按所在岸段加载。
(function tideGardens(){
  'use strict';
  const P=window.PP,C=P.COVE,Q=P.QUARTER,M=P.g3.MAT;
  const {mix:shade,coin,beam,post,step,board,screen}=Q.kit;
  const {PI,sin,cos,min,max,abs,sqrt,hypot,atan2,floor}=Math,T=2*PI,K=2.83/1.155;
  const ink='#50382d',oak='#70503b',umber='#845e42',cedar='#956946',light='#dabc81',
    stone='#988570',ash='#706057',iron='#544944',moss='#5a693e',bay='#4d6458',
    pine='#3e5c42',pale='#b4ac68',bloom='#ca776c',oat='#e7ca98';
  const blend=(a,b,t)=>a+(b-a)*t;
  const mixP=(a,b,t)=>[blend(a[0],b[0],t),blend(a[1],b[1],t),blend(a[2],b[2],t)];
  const tint=c=>typeof c==='string'?shade(c,c,0):c;
  const mix=(a,b,t)=>mixP(tint(a),tint(b),t);
  const pos=(u,v,h=0)=>[u,v,C.floor(u,v)+h];
  const add=(p,x,y,h)=>[p[0]+x,p[1]+y,p[2]+h];
  const section=[40.27,45.77,51.462,57.94];
  // 老柏扎在坡肩，树冠迎风。西边一株守着弯道，东边高株在水平岩层上给引航员的小屋遮阴。
  const pines=[[39.174,8.448,.717,-.176],[44.337,7.184,1.297,-1.173],[56.718,6.371,1.04,.44],[59.279,4.33,1.286,-.82]];
  // 海角的风把细梢吹向海面，几簇针叶互相交叠，枝尖可以从冠层间透光。
  function cypress(m,s,i,winter,needles=false){
    const [x,y,h,bend]=s,seed=86+i,z=C.floor(x,y),R=j=>coin(j,seed),sw=m.sway;
    // 西株的根位于上坡内侧。让最低一层横枝越过高街，不把针尖垂到来客头顶。
    const collar=i===0?1.123:0,head=10.74+13.166*h+collar;
    const at=t=>[x+bend*t*t*.724+.167*sin(t*5.249)*h,y+.23*t-.202*sin(PI*t),z+head*t];
    const wood=(p,q,r,b)=>{
      const start=m.w.length;
      m.stem(p,q,r,b,ink,M.bark,6);
      // 柏冠让开视线时木芯也渐隐。下段树干保留深度和实体，上段缓慢增重，
      // 侧枝最细处进入针簇后才随叶摆动，分叉处的风偏与主干共用同一高度函数。
      for(let j=start;j<m.w.length;j++){
        const t=(m.p[3*j+2]-z-9.037)/(head-9.037);
        if(t>0)m.w[j]=.074*t*t;
      }
    };
    if(!needles){
      for(let j=0;j<5;j++){
        const a=.644+1.367*j;
        wood(pos(x+.476*cos(a),y+.477*sin(a),-.207),at(.072),.031,.11);
      }
      let last=pos(x,y,-1.023);
      for(let j=1;j<=4;j++){
        const p=at(.198*j);
        wood(last,p,.24-j*.039,.204-j*.039);last=p;
      }
    }
    const sh=mix('#2b4e44','#405736',R(112)),mid=mix('#527954','#79884d',R(47));
    const top=winter?'#c5cbc0':mix('#89a461','#acb264',R(133));
    const unit=(x,y,z)=>{const d=hypot(x,y,z)||1;return [x/d,y/d,z/d]};
    const face=(p,q,r,snow=false)=>m.triN(p.p,q.p,r.p,p.n,q.n,r.n,p.c,q.c,r.c,snow?M.snow:M.leaf);
    for(let j=0;j<8;j++){
      const upper=j===7,t=j/7,k=j*101,az=i*.875+2.3672*j;
      const level=10.585+collar+(head-10.585-collar)*(.191+.614*t);
      const e=hypot(h*.191,.513)*(upper?.08:.893-.458*t);
      const a=at(level/head),ox=e*cos(az),oy=e*sin(az);
      const ctr=add(a,ox,oy,.77*(R(k+5)-.51)),n=upper?8:7;
      const rx=(.746+.166*h+.193*R(342+k))*(1-.396*t*t),rz=(2.87+1.08*R(k+12))*(.766+.28*h);
      if(!needles){
        const fork=add(ctr,.041,.037,.061);
        wood(at((level-2.081)/head),fork,.062,.03);
      }
      const band=[[],[],[]],theta=az+.14;
      m.sway=.159;
      function bud(p,dx,dy,l,c){return {p,n:unit(dx,dy,l),c}}
      const apex=bud(add(ctr,bend*.125,.09,rz*.926),.103,.02,1,top);
      const base=bud(add(ctr,-.016,.012,-rz*.8),-.058,.071,-1,sh);
      for(let b=0;b<3;b++)for(let v=0;v<n;v++){
        const rot=theta+v*T/n+b*.13,dx=cos(rot),dy=sin(rot),v0=k+b*23+v;
        const wide=rx*[.675,.976,.66][b]*(.91+.182*R(v0));
        const lift=rz*([-.536,.048,.536][b]+(R(170+v0)-.51)*.261);
        const p=add(ctr,dx*wide+lift*bend*.031,dy*wide*.873,lift);
        const tone=.48*R(v0+901)+.139*dy+.32*t;
        const c=b===0?mix(sh,mid,.229+tone*.49):b===1?mix(sh,mid,.539+.634*tone):mix(mid,top,.198+.584*tone);
        band[b].push(bud(p,dx,dy,[-.644,.304,1.148][b],c));
      }
      for(let v=0;v<n;v++){
        const q=(v+1)%n;
        if(!needles){
          face(base,band[0][q],band[0][v]);face(apex,band[2][v],band[2][q],winter);
          for(let b=0;b<2;b++){
            const lo=band[b],hi=band[b+1];
            face(lo[v],lo[q],hi[q]);face(lo[v],hi[q],hi[v]);
          }
          continue;
        }
        for(let b=0;b<3;b++){
          const a=band[b][v],angle=theta+v*T/n+b*.13,dx=cos(angle),dy=sin(angle);
          const u=R(k+v+44*b+1021),leaf=mix(a.c,top,.085+.202*u);
          // 叶簇向上方和两侧交错生长。针尖分叉，根部贴着同一簇的曲面法线。
          if((b===0&&v%2)||u<.093)continue;
          // 柏枝沿椭圆树冠切线分成两枚鳞梢。起点与远处树冠共用，摆动和让出视线的权重也相同。
          // 相邻芽稍错开，末梢先弯再收细，避免近看出现一排正对镜头的纸锥。
          for(let shoot=0;shoot<2;shoot++){
            const roll=R(k*18+v*17+shoot+b);
            const view=angle+(shoot-.5)*(.451+.387*u),rx=cos(view),ry=sin(view);
            const length=.117+.156*roll,rise=.147+.901*length+.071*shoot;
            const d=length*(.222+.101*u),p=a.p,slant=(shoot?1:-1)*(.138+.132*roll);
            const tip=(t,w,h,c,k)=>{
              const curve=w*d+slant*length*t*t;
              const root=add(p,length*t*rx-ry*curve,length*t*ry+rx*curve,rise*h);
              return bud(root,rx-ry*w*.61,ry+rx*w*.61,k,c);
            };
            const l=tip(.382,-.956,.284,a.c,.54),r=tip(.341,.936,.374,leaf,.681);
            const c=tip(.446,0,.535,mix(leaf,top,.172),1.841);
            const v0=tip(.766,-.582,.661,leaf,1.062),v1=tip(.715,.488,.733,leaf,1.357);
            const t=tip(1,0,1,mix(leaf,top,.157),1.621);
            face(a,l,c);face(c,l,v0);face(c,v0,t);face(a,c,r);face(c,v1,r);face(c,t,v1);
          }
        }
      }
      m.sway=sw;
    }
  }
  const ashlar=(p,zoff,t)=>[p[0],p[1]+t,(C.floor(p[0],p[1]+t)-.938)*zoff+p[2]*(1-zoff)];
  function footing(m,a,b,wide){
    const last=wide?.116:.143;
    const depth=wide?1.47:.927;
    const l=ashlar(a,.31,last),r=ashlar(b,.31,last),L=ashlar(a,1,last*.588),R=ashlar(b,1,last*.588);
    const sea='#43554f',damp='#536354';
    m.quad(a,l,r,b,damp,M.rock);m.quad(l,L,R,r,sea,M.rock);
    m.quad(a,b,add(b,0,-depth,0),add(a,0,-depth,0),sea,M.rock);
    for(const [t,q,h]of [[a,l,L],[b,r,R]]){
      m.quad(t,add(t,0,-depth,0),add(h,0,-depth,0),h,sea,M.rock);
      m.tri(h,q,t,sea,M.rock);
    }
  }
  // 取给定高度的最外一条岸线。只用于港镇朝南的这一段陡壁。
  const cap=x=>7.68+.196*(x-40.27)+.48*cos((x-41.35)*.507);
  function south(x,z){
    let lo=5.26,hi=11.654;
    for(let j=0;j<11;j++){
      const m=(hi+lo)/2;
      if(C.floor(x,m)>z)lo=m;else hi=m;
    }
    return hi;
  }
  function pier(x,t,d=0){
    const h=blend(-1.526,cap(x),t);
    return [x,south(x,h)+.284+.345*(1-t)+d,h];
  }
  // 水蚀带加深，接近顶层的压石受日晒，灰泥和砂岩错缝，不作整圈重复条纹。
  function masonry(m){
    const rows=[0,.157,.289,.417,.546,.682,.835,.945,1];
    for(let j=0;j<rows.length-1;j++){
      const bottom=rows[j],top=rows[j+1],ridge=j===7;
      let x=section[0],k=0;
      while(x<section[3]-.01){
        const roll=coin(k,j*1.21+3.41),run=k===0&&j%2?.76:1.035+.719*coin(k,j+17);
        const end=x+run>=section[3]-.614?section[3]:x+run;
        const color=j===0?mix('#46504b','#50655b',roll):j===1?mix(bay,'#8b8365',roll):
          ridge?mix('#bba282','#d6bd99',roll):mix('#776657','#b6a08a',.281+.661*roll);
        const z=bottom+.004,Z=top-.0037,c=ridge?.23:roll*.148+.01;
        const a=pier(x+.013,z,c),b=pier(end-.012,z,c),v=pier(x+.017,Z,c+.013),u=pier(end-.018,Z,c);
        const bevel=(t,h,dx=0)=>add(t,dx,-.215,h);
        m.quad(a,v,u,b,color,j<2?M.rock:M.plaster);
        m.quad(a,bevel(a,.01,-.025),bevel(v,.021,-.045),v,ash,M.plaster);
        m.quad(v,bevel(v,.092),bevel(u,.092),u,ridge?'#c6b28f':color,M.rock);
        m.quad(u,bevel(u,.021,.05),bevel(b,.01,.03),b,ash,M.plaster);
        if(!j)footing(m,a,b,false);
        if(ridge){
          m.quad(bevel(v,.092),add(v,0,-.932,.092),add(u,0,-.932,.092),bevel(u,.092),color,M.rock);
        }
        x=end;k++;
      }
    }
    for(const [i,x]of [40.399,43.738,47.822,52.941,57.745].entries()){
      const R=coin(x,i);
      // 收分的扶壁，向海面的石脚宽厚，最上面一块压过墙檐。
      const toe=(t,a)=>pier(x+a*(.327+.31*(1-t)),t,.213+.454*(1-t));
      let A=toe(-.118,-1),B=toe(-.118,1);
      footing(m,A,B,true);
      for(let j=0;j<=6;j++){
        const t=j<6?(j+.96)/6:1.026;
        const a=toe(t,-1),b=toe(t,1);
        const c=j<2?mix('#636658','#7e795f',R):j===6?'#bcaa8a':mix(ash,stone,.4+.56*coin(i,j+5.51));
        m.quad(A,a,b,B,c,M.rock);
        m.quad(A,add(A,0,-1.07,0),add(a,0,-1.07,0),a,c,M.rock);
        m.quad(b,add(b,0,-1.07,0),add(B,0,-1.07,0),B,c,M.rock);
        if(j===6)m.quad(a,add(a,0,-1.07,0),add(b,0,-1.07,0),b,'#c5ad89',M.rock);
        A=a;B=b;
      }
    }
  }
  // 风在水磨前打转。港池边的羊茅向一侧伏倒，长花茎只在背风的小块土里长。
  const banks=[
    [17.11,18.676,4.388,2.244,-.367],[16.713,13.094,3.473,1.793,.259],
    [26.027,17.13,3.901,1.648,-.117],[10.07,26.413,4.152,1.951,.173],
    [17.774,36.933,1.987,3.872,.262],[26.157,37.276,1.311,4.527,.127],
    [30.857,29.11,3.31,1.673,-.44],[36.767,10.55,1.12,4.333,.268],
    [3.362,14.782,3.914,2.073,.219],[6.633,-4.71,2.42,3.167,.46],
    [41.971,7.547,2.476,1.34,-.11],[49.766,7.418,5.362,.971,-.086],
    [18.616,50.79,3.606,.822,-.24],[21.029,47.953,.937,2.708,-.267],
    [26.81,47.652,.744,2.148,.115],[28.563,49.837,2.983,.671,-.17],
    [32.366,46.813,2.317,1.387,-.087],[23.68,50.981,2.772,.553,-.22]
  ];
  const gardenBeds=[];
  function bedPoints(i){
    if(gardenBeds[i])return gardenBeds[i];
    const [x,y,w,d,angle]=banks[i],R=k=>coin(k*7.642,i+19);
    const bed=[];
    for(let j=0;j<66&&bed.length<8;j++){
      const a=j*2.403,t=sqrt(.043+j/68),du=cos(a)*t*w,dv=sin(a)*t*d;
      const u=x+du*cos(angle)-dv*sin(angle),v=y+dv*cos(angle)+du*sin(angle),z=C.floor(u,v);
      if(i>=12&&(!C.inside(u,v,.574)||abs(u-24)<2.253&&v<50.495))continue;
      if(z<.481||z!==C.walkZ(u,v)||C.roadDistance(u,v)<1.714||
          C.homes.some(s=>C.lotGap(s,u,v)<.726)||C.lamps.some(([x,y])=>hypot(x-u,y-v)<.588)||
          C.spots.some(s=>hypot(s.u-u,s.v-v)<1.587)||hypot(u-13.84,v-21.87)<2.29)continue;
      if(abs(C.floor(u,v+.216)-C.floor(u,v-.216))>1.239)continue;
      bed.push([u,v,z,.522+R(j)*.637,j]);
    }
    return gardenBeds[i]=bed;
  }
  function herbBeds(m,i,season,near){
    const R=k=>coin(k*7.642,i+19),winter=season==='winter',fall=season==='autumn';
    const colors=['#ebcc90','#c57e70','#dba04e','#b5a9bf','#dab77f','#c3bec4'];
    const bottom=winter?'#75897c':'#426040',crown=winter?'#d3d7c9':fall?'#c69a5d':'#9fa85b';
    const sw=m.sway;
    for(const [x,y,z,s,j] of bedPoints(i)){
      m.sway=.046;
      const p=[x,y,z-.173],shade=R(j+286),leaves=mix(bottom,crown,.391+.211*shade);
      const limit=near?11:7;
      for(let k=0;k<limit;k++){
        const a=2.387*k+j*5.629,dx=cos(a),dy=sin(a),r=(.176+.254*R(j+413+k))*s;
        const w=near?.149:.252,h=(.721+.233*dx+.438*R(j+516+k))*s;
        const rx=x+.41*dx*r,ry=y+.41*dy*r,root=pos(rx,ry,-.093);
        if(root[2]<.264)continue;
        if(near){
          sprig(m,root,a,r+.08,h,mix(leaves,crown,R(j+184+k)*.654),.061);
          if(k%4===1&&shade>.3){
            const flare=add(root,.031*dx+.133,.082*dy,h+.748*s);
            m.stem(root,flare,.015,.008,moss,M.leaf,3);
            if(!winter)blossom(m,flare,.162*s,i+j*.872,colors[i%6]);
          }
        }else{
          const n=[.17*dx,.17*dy,.965],c=mix(leaves,crown,R(k+547+j)*.714);
          const tip=add(root,r*dx+.096,r*dy+.087,h);
          m.triN(add(root,-w*dy,w*dx,.117),add(root,w*dy,-w*dx,.117),tip,
            n,n,[.064,.11,.989],bottom,leaves,c,M.leaf);
        }
      }
      if(!near&&!winter&&shade>.4){
        const h=1.293*s,q=add(p,.197,.028,h);
        m.tri(add(p,-.208,.003,.062),add(p,.069,-.077,.082),q,leaves,M.leaf);
        const c=colors[i%6],w=.219*s;
        m.tri(add(q,-w,0,-.139),add(q,w,0,-.011),add(q,.089,.048,.246),c,M.leaf);
        m.tri(add(q,-.037,-w,.052),add(q,0,w,.138),add(q,.014,0,.336),oat,M.leaf);
      }
    }
    m.sway=sw;
  }
  function tracery(m,season){
    const snow=season==='winter',fall=season==='autumn';
    const vine=snow?'#8b9883':fall?'#8e7142':'#526840';
    for(let i=0;i<27;i++){
      const x=40.921+i*.617+.052*sin(i*2.4),shade=coin(x,i);
      if(shade<.217)continue;
      const p=pier(x,1,.265),l=cos(i*1.97)*.221,w=.411+.343*shade;
      const q=add(p,l,.273,-1.41*shade-.644);
      const low=mix(vine,pine,.682),high=snow?'#dfd9ce':fall?'#b69251':'#95a14e';
      m.tri(add(p,-w,-.48,.537),add(p,w,-.472,.33),q,vine,M.leaf);
      m.tri(add(p,-w,.053,.22),add(p,w,-.072,.138),q,low,M.leaf);
      for(let k=0;k<3;k++)sprig(m,p,i*3.481+k*1.464,w*.83,.481+.177*k,mix(vine,high,k*.42));
    }
    // 窗花由各户近景随花箱生成。远处不再隔着一段空气另挂一串花。
  }
  // 迎海的断层沿真实岸缘展开。岩头略向海崩解，陆侧只留可跨过的薄层。
  // 不改变门的位置、步行用的地形和港内航路。
  function seaCliff(m,season,fine=false){
    const winter=season==='winter',fall=season==='autumn';
    const leaf=winter?'#a4afa0':fall?'#847740':'#546b45',pollen=winter?'#dadbc5':'#ddb467';
    const turf=winter?'#c5c8bf':fall?'#b28f65':'#8c8f59';
    const R=k=>coin(k*3.102,56.854);
    const rim=(a,d,h)=>{
      const r=C.radius(a)+d,x=24+r*cos(a),y=24+r*sin(a);
      return [x,y,C.floor(x,y)+h];
    };
    // 先让出港台的石槽再长出只有本岸的礁岩。半径直接取实际甲板的岸点及离岸方向。
    // 同时筛掉近处动草，不能只在远景里看到一条干净的栈桥。
    const [bx,by,,bearing]=C.landing;
    const port=(p,reach)=>{
      const x=p[0]-bx,y=p[1]-by,t=x*cos(bearing)+y*sin(bearing),a=y*cos(bearing)-x*sin(bearing);
      return t>-1.22-reach&&t<5.28+reach&&abs(a)<.894+reach;
    };
    const rock=(a,d,w,len,h,id,n)=>{
      const centerline=rim(a,d,0);
      if(port(centerline,1.145*w+.312*len))return;
      // 旧断崖的外缘在泊位两侧会盖过压顶并探进船舷。圈出完整砌岸和两端收口，
      // 从海面和近景生成的石块都按实际半宽退让，不影响其他海湾。
      const x=centerline[0]-bx,y=centerline[1]-by,t=x*cos(bearing)+y*sin(bearing),s=x*sin(bearing)-y*cos(bearing);
      if(t>-.576-len&&s>-10.779-w&&s<6.049+w)return;
      const angle=i=>(i+R(id))*T/n;
      const ring=(i,step)=>{
        const t=angle(i),scale=1-.19*R(id+i+22),f=step===2?.72:1;
        const rad=d+sin(t)*len*scale*f;
        const tilt=step===0?-2.85:step===1?-.297-.21*R(id+i+3):0;
        return rim(a+cos(t)*w*f*scale/28,rad,h+tilt-.199*R(id+i+13)+.36*sin(t));
      };
      const center=rim(a-.006,d,h+.112);
      const color=mix('#a99982','#726b66',R(id+31));
      for(let k=0;k<n;k++){
        const l=ring(k,0),b=ring(k,1),p=ring(k,2);
        const j=(k+1)%n,f=ring(j,0),r=ring(j,1),q=ring(j,2);
        m.quad(l,f,r,b,mix(color,'#564a47',.321+.396*R(id+k)),M.rock);
        m.quad(b,r,q,p,mix(color,ash,.719*R(id+17+k)),M.rock);
        m.tri(p,q,center,mix(color,turf,.195+.525*R(id-k)),M.rock);
      }
    };
    if(!fine){
      for(let j=0;j<26;j++){
        const a=1.1663+j*.0337+.0177*R(j+398),q=R(4-j);
        if(a>1.461&&a<1.66)continue;
        rock(a,.12-.42*q,.6+.64*R(j*13),.826+.459*q,.411+1.575*R(j*5),j*2.967,6);
      }
      return;
    }
    const old=m.sway;
    for(let j=0;j<84;j++){
      const a=1.197+j*.01069+R(j+34)*.009;
      const rad=-.33-1.665*R(39+j*.17);
      const base=rim(a,rad,-.089);
      if(port(base,.847)||abs(base[0]-24)<2.22&&base[1]<50.49)continue;
      if(C.roadDistance(base[0],base[1])<1.89||base[2]<1)continue;
      m.sway=0;
      if(j%4===2)rock(a,rad,.281+.267*R(j+18),.337+.287*R(j-216),.275+.268*R(31-j),j*2.14,5);
      if(j%3===0)continue;
      const s=.708+.753*R(j+33);
      const shade=mix(leaf,turf,R(j+9)*.57);
      m.sway=.046;
      for(let i=0;i<7;i++){
        const x=base[0]+.356*cos(i*2.38),y=base[1]+.184*sin(i*2.38);
        const p=pos(x,y,-.135);
        const h=(.516+.877*R(i-j*3))*s;
        const hinge=add(p,.113+.197*cos(i*2.38),.177*sin(i*2.38)-.073,.615*h);
        const tip=add(hinge,.231+.14*cos(i*2.38),.162*sin(i*2.38)-.167,.385*h);
        const u=add(hinge,-.027,-.042,-.108),v=add(hinge,.027,.042,-.101);
        m.tri(p,u,v,shade,M.leaf);
        m.tri(u,tip,v,mix(shade,pollen,.29),M.leaf);
        if(i===2&&j%2===1){
          m.stem(tip,add(tip,.039,-.083,.176),.011,.018,shade,M.leaf,4);
          if(winter||fall)m.tri(tip,add(tip,.16,.053,.409),add(tip,.037,-.053,.245),pollen,M.leaf);
          else blossom(m,add(tip,.039,-.083,.176),.123*s,j*.618,j%4===1?'#e9d7b5':'#c58e86');
        }
      }
    }
    m.sway=old;
  }
  function landmark(m,o,trees){
    m.at(0,0,0);m.pk(0);
    masonry(m);
    seaCliff(m,o.snow?'winter':o.season);
    for(let i=0;i<banks.length;i++)herbBeds(m,i,o.snow?'winter':o.season,false);
    for(const [i,s]of pines.entries()){
      m.pk(P.DEST.PK.tree+trees.length);
      cypress(m,s,i,o.snow||o.season==='winter');
      trees.push([s[0],s[1],'pine',C.floor(s[0],s[1])]);
    }
    m.pk(0);
  }
  function branches(m,o,n){
    if(!o.player)return;
    const picked=P.G?.save?.econ?.branchTimes,now=Date.now();
    for(const [i,[x,y]]of pines.entries()){
      if((o.player.u-x)**2+(o.player.v-y)**2>63||now-(picked?.['metro.'+(n+i)]||0)<1800000)continue;
      m.pk(P.DEST.PK.tree+n+i);
      const a=pos(x-.258,y-.351,.063),b=pos(x+.11,y-.459,.077),c=pos(x+.367,y-.399,.067);
      m.stem(a,b,.024,.032,umber,M.plank,5);
      m.stem(b,c,.03,.017,cedar,M.plank,4);
      m.stem(b,pos(x+.153,y-.638,.152),.024,.014,light,M.plank,4);
    }
    m.pk(0);
  }
  // 引航员将朝海的小阁向外探出半扇，四瓣落水顶和木托把窗接回山墙。
  function cabin(m,s,snow){
    const g=step(s.pt,s.bias,s.d,0);
    const x0=10.414,X=14.066;
    const xy=[[-1.18,.057],[-1.041,.783],[-.528,1.154],[.528,1.154],[1.041,.783],[1.18,.057]];
    const fn=(j,z,r=1,dy=0)=>g(xy[j][0]*r,xy[j][1]*r+dy,z);
    const end=g(0,.056,17.224);
    for(let j=0;j<5;j++){
      const dark=j===0||j===4?'#364449':'#46585b';
      const rail=(a,b,r=1,c=oak,mat=M.plank)=>m.quad(fn(j,a,r),fn(j,b,r),fn(j+1,b,r),fn(j+1,a,r),c,mat);
      rail(x0,X,1,dark);
      rail(x0-.04,x0+.634,1.064,s.accent);
      rail(x0+.646,x0+.828,1.092,ink);
      rail(X-.294,X+.211,1.057,ink);
      rail(x0+.878,X-.382,1.015,'#b8c5b7',M.glass);
      rail(X-.907,X-.768,1.033,umber);
      m.quad(fn(j,x0,1.058),fn(j+1,x0,1.058),fn(j+1,9.724,.746),fn(j,9.724,.746),ink,M.plank);
      m.stem(fn(j,x0+.547,1.028),fn(j,X,1.034),.073,.062,cedar,M.plank,5);
      if(j===2)m.stem(g(0,1.209,x0+.638),g(0,1.204,X),.043,.035,cedar,M.plank,5);
      const p=fn(j,X+.179,1.304),q=fn(j+1,X+.179,1.304);
      const a=fn(j,X+1.511,.566),b=fn(j+1,X+1.511,.566);
      const metal=snow?'#d6d9cf':j%2?'#456365':'#547373';
      m.quad(p,a,b,q,metal,M.tile);m.tri(a,end,b,metal,M.metal);
      m.quad(p,q,add(q,0,0,-.256),add(p,0,0,-.256),ink,M.plank);
      m.stem(p,a,.049,.051,'#a47b4d',M.metal,4);
      m.stem(a,end,.043,.026,'#b18859',M.metal,4);
    }
    m.stem(fn(5,x0),fn(5,X),.07,.062,cedar,M.plank,5);
    const mid=g(0,.029,9.777);
    for(let j=0;j<5;j++)m.tri(fn(j,9.724,.746),fn(j+1,9.724,.746),mid,ink,M.plank);
    for(const side of [-1,1])beam(m,g,[1.346*side,.158,9.673],[.69*side,1.011,10.527],.088,oak);
    post(m,g,0,.141,17.1,1.856,.064,.033,ink,M.metal,6);
    m.tri(g(0,.166,18.955),g(0,.166,18.186),g(1.163,.253,18.535),'#b35035',M.cloth);
  }
  // 釉工的花窗取自风铃的六瓣支架。灶房则开窄百叶排烟，牧人屋用人字梁。
  function petals(m,s){
    const g=step(s.pt,s.bias,s.d+.292,s.top+s.rise*.381);
    const p=(j,r,y=0)=>g(cos(j*T/12)*r,y,sin(j*T/12)*r*K);
    const colors=['#586a8b','#ad6049','#558684','#b2844a','#546881','#ad6049'];
    for(let j=0;j<12;j++){
      const a=j-j%2;
      m.quad(p(j,.932),p(j,1.072),p(j+1,1.072),p(j+1,.932),ink,M.plank);
      m.tri(p(j,.96),p(j,0),p(j+1,.96),'#392f35',M.plank);
      m.tri(p(a+1,.897,.015),p(j===a?a+.233:a+1.767,.58,.015),p(a+1,.18,.015),
        j%2?colors[a/2]:mix(colors[a/2],oat,.28),M.flat);
      if(j%2===0)m.tri(p(a,.116,.02),p(a+1,.17,.02),p(a+2,.116,.02),light,M.metal);
    }
    post(m,g,0,.06,-.385,.689,.152,.114,light,M.metal,8);
  }
  function vents(m,s){
    const f=step(s.pt,s.bias,s.d+.272,s.top+.274),k=s.id==='stone'?3:s.id==='glen'?1:2;
    const w=k===1?.461:k===3?.327:.421;
    for(let j=0;j<k;j++){
      const x=(j-(k-1)*.5)*(2*w+.19),z=k===3&&j!==1?2.39:3.253,trim=s.id==='sheaf'?cedar:s.accent;
      screen(m,f,x-w,0,0,x+w,z,ink,M.plank);
      m.tri(f(x-w,0,z-.02),f(x+w,0,z-.02),f(x,0,z+.74),ink,M.plank);
      for(const d of [-1,1])beam(m,f,[x+d*(w+.083),.11,z-.188],[x,.11,z+.873],.051,oak);
      for(let i=0;i<5;i++){
        const a=.169+i*(z-.273)/5,b=a+(z-.273)/6.3;
        m.quad(f(x-w+.062,.101,a),f(x-w+.062,.011,b),f(x+w-.062,.011,b),f(x+w-.062,.101,a),i===0?oak:trim,M.plank);
      }
    }
    const x=k*(w+.106);
    board(m,f,-x-.127,.03,-.121,x+.127,.25,.154,oak,M.plank,2);
  }
  // 立面的主体由静态网搭起，低矮帘穗和门牌不跨过人行净宽。
  function gable(m,s,snow){
    if(s.id==='quay')cabin(m,s,snow);
    else if(s.id==='glazier')petals(m,s);
    else if(['stone','glen','sheaf','woodside'].includes(s.id))vents(m,s);
    else return false;
    return true;
  }
  // 临街承重按用途分开。牧人檐下立两根粗柱，庭院以纤细拱架承接果藤，灶房用烧砖券承住短梁。
  function streetPosts(m,s,f){
    const {span,eave,level}=s.porch;
    if(s.id==='glen'||s.id==='courtyard'){
      const garden=s.id==='courtyard',r=garden?.061:.113;
      for(const a of [-1,1]){
        const x=(span-.095)*a;
        board(m,f,x-r,eave-.046-r,-.156,x+r,eave-.046+r,level+.014,garden?oak:ink,M.plank,1);
      }
    }
    if(s.id==='stone'){
      const n=9;
      const p=(j,k,d)=>{
        const angle=PI*j/n;
        return f((1.164+k*.363)*cos(angle),d,8.238+(.471+k*.517)*sin(angle));
      };
      for(let j=0;j<n;j++){
        const c=j===4?'#caa57a':j%3?'#9e674e':'#b88766';
        m.quad(p(j,0,.322),p(j+1,0,.322),p(j+1,1,.322),p(j,1,.322),c,M.rock);
        m.quad(p(j,0,.116),p(j+1,0,.116),p(j+1,0,.322),p(j,0,.322),'#82523e',M.rock);
      }
    }
  }
  function entry(m,s,snow){
    const f=step(s.pt,0,s.d,0),k=s.pk-7460,{w,lime,accent}=s;
    streetPosts(m,s,f);
    // 同色菱形灰泥从外往里收边，给墙脚暖反光。
    for(const side of [-1,1]){
      const x=side*(w-.15),a=side*1.348,y=.153,to=(w+1.181)*.505*side;
      const r=x>0?1:-1;
      screen(m,f,a,y,2.749,x,2.887,mix(umber,lime,.477),M.plaster);
      screen(m,f,a,.127,2.171,x,2.398,ash,M.rock);
      if(s.porch.arch){
        // 泉眼宅、引航员家和钟匠都以砌石拱抱住门洞，石楔逐枚放样。
        for(let j=0;j<5;j++){
          const n=coin(j+4*side,k),h=j*1.637+.02;
          board(m,f,a,.112,h,a+side*(.21+.179*n),.23+n*.041,h+1.587,mix(ash,'#c3ad8c',n*.576+.321),M.rock,1);
        }
        const p=(j,r,d)=>f(side*r*cos(j*PI/10),d,8.138+.976*r*sin(j*PI/10));
        for(let j=0;j<5;j++){
          const t=j+.011,l=j+.985;
          m.quad(p(t,1.111,.237),p(t,1.709,.247),p(l,1.709,.247),p(l,1.111,.237),
            mix('#a5947b','#c9b699',coin(j,k)),M.rock);
        }
      }
      const g=step(f,to,k===8?.083:.274,3.773,0);
      if(k===3||k===6||k===8||k===9){
        // 双扇遮阳板错开角度，侧窗与正窗有不同的进深。
        const dir=side;
        const panel=step(g,.563*dir,k===8?.069:-.122,0,dir*(.37+.273*coin(k,dir)));
        const h=3.894-s.frontCap;
        board(m,panel,0,-.056,.062,.533*dir,.037,h,accent);
        for(let j=0;j<3;j++)screen(m,panel,.022*dir,.042,.31+(h-.748)*.5*j,.521*dir,.47+(h-.748)*.5*j,oak,M.plank);
      }
      if(k!==4&&k!==6){
        const a=.699;
        board(m,g,-a,k===8?-.016:-.184,-.951,a,.446,-.31,side>0?umber:oak,M.plank,1);
        board(m,g,-a-.04,.116,-.42,a+.04,.499,-.23,cedar,M.plank,1);
        m.quad(g(-a,.036,-.248),g(a,.036,-.248),g(a,.49,-.248),g(-a,.49,-.248),snow?'#d1d6cd':'#514338',snow?M.snow:M.soil);
      }else{
        beam(m,f,[x,.171,3.154],[to+.346*r,.182,3.788],.088,oak);
      }
    }
    if(s.porch.awning){
      // 陶窑从宽窗板底下出棚，另外两户的帆布直接接墙。棚杆和檐口由同样的出挑尺寸定位。
      const {span:w,eave:stop,level,drop}=s.porch;
      const start=k===0?.871:.083,lip=level+.085;
      const p=(x,d,h)=>f(x,d,h+.096*(x*x/(w*w)));
      for(let j=0;j<9;j++){
        const x=-w+j*2*w/9,X=x+2*w/9;
        const c=j%2?mix(oat,'#fff0c2',.289):s.id==='sheaf'?'#aa7044':k===3?'#965d4d':'#527471';
        m.quad(p(x,start,lip+drop),p(X,start,lip+drop),p(X,stop,lip),p(x,stop,lip),snow?'#dfdcd1':c,snow?M.snow:M.cloth);
        m.quad(p(x,stop,lip),p(X,stop,lip),p(X,stop+.063,lip-.348),p(x,stop+.063,lip-.348),c,M.cloth);
        m.tri(p(x,stop+.063,lip-.348),p(X,stop+.063,lip-.348),p((x+X)*.5,stop+.081,lip-.571),c,M.cloth);
      }
      if(k===0)for(const a of [-1,1])beam(m,f,[a*w,start,10.281],[a*w,stop,level],.054,oak);
    }
  }
  // 叶片有弯曲的中肋和翻过来的亮边。局部坐标随外墙转向，不平贴在窗玻璃上。
  function sprig(m,p,a,w,dz,green,tilt=0,round=false){
    const dx=cos(a)*w,dy=sin(a)*w;
    if(round){
      // 近看的天竺葵有圆肩、反卷的叶面与向光的中脉。上半叶回落，避免一盆全是直立的尖三角。
      const point=(t,c,z)=>add(p,dx*t-dy*c,dy*t+dx*c,dz*t+w*z+w*c*tilt);
      const mid=point(.543,0,.269),tip=point(1,0,-.022);
      const shade=mix('#334e38',green,.573),bright=mix(green,'#e0da91',.112);
      for(const d of [-1,1]){
        const left=point(.213,d*.279,.018),right=point(.677,d*.331,.076);
        const end=point(.902,d*.167,.041);
        m.tri(p,left,mid,shade,M.leaf);
        m.tri(mid,left,right,d<0?green:shade,M.leaf);
        m.tri(mid,right,end,d<0?bright:green,M.leaf);
        m.tri(mid,end,tip,d<0?bright:green,M.leaf);
      }
      return;
    }
    const stem=add(p,dx*.475,dy*.475,.441*dz+.342*w),tip=add(p,dx,dy,dz);
    const l=add(stem,-.345*dy,.345*dx,tilt*w-.215*w),r=add(stem,.321*dy,-.321*dx,-(tilt+.16)*w);
    m.tri(p,l,stem,green,M.leaf);m.tri(l,tip,stem,mix(green,'#cfcd8c',.178),M.leaf);
    m.quad(p,r,tip,stem,mix('#2c4d39',green,.734),M.leaf);
  }
  function blossom(m,p,r,a,hue){
    const core=add(p,0,0,r*.127);
    const v=(j,off,ring=1)=>{
      const q=a+T*j/5;
      return add(p,r*cos(q)*ring,r*sin(q)*ring,r*(.627*sin(q+a)*ring+off));
    };
    // 花瓣由心部往外舒展，顶缘轻卷，萼片和花心不再像尖钉。风中看得见前后两面颜色的差别。
    const light=mix(hue,'#ffebc9',.287),warm=mix(hue,'#da9c62',.169),red=mix(hue,'#864937',.161);
    for(let j=0;j<5;j++){
      const span=.861+.186*coin(j,a);
      const A=v(j-.448,.084,.38),B=v(j-.361,.306,.943*span),C=v(j-.18,.298,1.078*span);
      const D=v(j+.283,.334,1.033*span),E=v(j+.42,.255,.714*span),F=v(j+.427,.077,.44);
      m.tri(core,A,B,red,M.leaf);
      m.tri(core,B,C,hue,M.leaf);m.tri(core,C,D,j%2?hue:light,M.leaf);
      m.tri(core,D,E,light,M.leaf);m.tri(core,E,F,warm,M.leaf);
      m.tri(v(j,.183,.239),v(j+1,.183,.239),add(core,0,0,r*.259),j%2?'#f3c675':'#bc8243',M.flat);
    }
  }
  function spill(m,p,a,s,seed,count,winter,petal=null,round=false){
    const R=k=>coin(k+7.345,seed),theta=R(42)*2.03;
    let root=p;
    for(let j=0;j<count;j++){
      const t=j/count,dx=(.061+.033*sin(theta+j*1.53))*s,dy=.128*cos(j*1.03+theta)*s;
      const q=add(root,dx*cos(a)-dy*sin(a),dx*sin(a)+dy*cos(a),s*(-.201-.213*t));
      m.stem(root,q,.013*s,.012*s,oak,M.bark,3);
      const c=mix(pine,winter?'#8c9472':pale,.119+.673*R(j+345));
      const w=(.173+.265*R(44+j))*(1-.44*t)*s;
      for(const side of [-1,1])sprig(m,q,a+side*(.881+.407*R(j)),w,s*(.041-.517*R(j+2)),c,.258*side,round);
      if(!winter&&petal&&j%4===1)blossom(m,add(q,cos(a)*.11,sin(a)*.11,.051),s*.134,j*1.69,petal);
      root=q;
    }
  }
  // 贴近门前才画镶口、卡榫、枝叶和绒线。它们都依附于主屋架，不压低通道。
  function homestead(m,s,f,season){
    const {span,eave,level}=s.porch,autumn=season==='autumn';
    if(s.id==='courtyard'||s.id==='glen'){
      for(const side of [-1,1]){
        const x=side*(span-.095),v=eave-.046,d=s.id==='courtyard'?.106:.187;
        board(m,f,x-d,v-d,-.093,x+d,v+d,.678,ash,M.rock,7);
        board(m,f,x-d-.016,v-d,.594,x+d+.016,v+d,.787,stone,M.rock,3);
        board(m,f,x-d,v-d,level-.458,x+d,v+d,level-.155,umber,M.plank);
        beam(m,f,[x,v,level-1.789],[x-side*.495,v,level-.053],.082,oak);
        beam(m,f,[x,v-d-.043,level-.315],[x,v+d+.043,level-.315],.052,iron,M.metal,6);
      }
    }
    if(s.id==='courtyard'){
      // 果藤从窗下石槽攀至檐前。早春花蕾、夏季幼果和秋季裂开的暗红果皮分别出现。
      const ripe=autumn?'#a64c35':'#9d754c',bare=season==='winter';
      for(const side of [-1,1]){
        const root=side*(span+.205),n=13;
        const twig=j=>{
          const a=j/n,k=min(1,a*2.67),r=max(0,a-.471);
          return f(root-side*(.317*k+1.74*r)+.078*sin(3.175*j),.581+(eave-.396)*k+.04*cos(j),
            min(level+.22,3.492+10.475*a)+.149*sin(j*1.414));
        };
        for(let j=0;j<n;j++){
          const p=twig(j),q=twig(j+1);
          m.stem(p,q,.018+.021*(1-j/n),.022,umber,M.bark,4);
          if(bare||j<2)continue;
          const seed=coin(j,side+4),a=s.yaw+2.144*j;
          sprig(m,p,a,.197+.124*seed,.085-.334*seed,mix(pine,autumn?'#b47c47':pale,seed*.812));
          sprig(m,p,a+2.78,.258,.137,mix(moss,bay,.692*seed));
          if(j%4!==2)continue;
          if(season==='spring')blossom(m,p,.128,a,'#bc5a3e');
          else{
            const r=(autumn?.104:.081)*(.931+.346*seed);
            const b=add(p,.014,.017,-r*2.21);
            m.ball(...b,r,r*2.716,ripe,M.flat,4,6);
            m.stem(add(b,0,0,-r*2.336),add(b,0,0,-r*3.082),r*.267,r*.447,'#784236',M.bark,5);
          }
        }
      }
    }else if(s.id==='glen'){
      // 晾毛的小横杆只在背风一侧，羊毛从长短不同的搭点垂下。
      const side=-s.flip,x=(s.w+1.18)*.505*side,y=.442,h=3.433;
      for(const a of [-1,1])beam(m,f,[x+a*.539,.096,h+.052],[x+a*.539,y+.064,h+.052],.061,iron,M.metal);
      beam(m,f,[x-.659,y,h],[x+.659,y,h],.069,cedar);
      for(let j=0;j<4;j++){
        const u=x+(j-1.517)*.278,k=coin(j,7),c=['#ad9579','#d3c5aa','#9c7766','#d2b892'][j];
        const ring=t=>f(u+.072*cos(t),y+.193*cos(t),h-.498-.152*k+(.828+.152*k)*sin(t));
        for(let n=0;n<8;n++)m.stem(ring(T*n/8),ring(T*(n+1)/8),.049,.049,c,M.cloth,5);
        board(m,f,u-.127,y-.231,h-.621,u+.119,y+.228,h-.421,j%2?bay:'#885b4b',M.cloth,1);
      }
    }else if(s.id==='woodside'){
      for(const a of [-1,1]){
        const x=(s.w+1.181)*.505*a;
        board(m,f,x-.671,.081,3.721,x+.689,.481,3.909,umber,M.plank,3);
        board(m,f,x-.693,.066,.946,x+.677,.324,1.117,oak,M.plank,3);
        for(const k of [-1,1]){
          const u=x+k*.474;
          board(m,f,u-.069,.068,.674,u+.069,.302,.961,ink,M.plank,1);
          board(m,f,u-.038,.269,1.019,u+.038,.337,2.519,oak,M.plank,3);
        }
        for(const k of [-1,1])beam(m,f,[x+.489*k,.083,2.689],[x+.489*k,.426,3.825],.078,oak);
        for(let j=0;j<5;j++){
          const z=1.257+j*.273,c=j%2?umber:oak;
          beam(m,f,[x-.567,.194,z],[x+.594,.194,z],.068,c);
          m.stem(f(x+.594,.194,z),f(x+.604,.194,z),.064,.064,light,M.plank,6);
        }
      }
    }
  }
  function herbarium(m,s,season){
    const f=step(s.pt,0,s.d),winter=season==='winter',autumn=season==='autumn';
    homestead(m,s,f,season);
    const i=s.pk-7460,R=k=>coin(k+7.611,i+52),color=['#c97c68','#a6a2c0','#d5a355','#b35643','#efe4c2','#aeb6be','#e4dbca','#d9aa65','#d4e4e6','#bd6a50'][i];
    const a=atan2(s.dy,s.dx);
    for(const side of [-1,1]){
      const c=(s.w+1.181)*.505*side;
      if(i!==4&&i!==6){
        for(let j=0;j<7;j++){
          const x=c-.559+j*.188,root=f(x,(i===8?.347:.537)+.134*R(99+j),3.514),sz=(.834+.339*R(j))* (winter?.77:1);
          if(j===0||j===6||j===4&&i%2===0){
            spill(m,root,a+.143*side,sz*.863,i+j,3+floor(4*R(j)),winter,color,true);
            continue;
          }
          const seed=R(j*3+1)*6;
          const green=mix(pine,autumn?'#c18045':winter?'#94a59b':pale,.13+R(j+9)*.72);
          for(let k=0;k<6;k++){
            const b=a+1.1*sin(k+seed),w=(k%2?.317:.211)*sz;
            sprig(m,root,b,w,(k%3*.361+.141)*sz,green,sin(k+seed)*.44,true);
          }
          if(!winter){
            const p=add(root,.041,.024,.728*sz);
            m.stem(root,p,.019,.009,pine,M.bark,4);
            blossom(m,p,(.131+.074*R(j))*sz,seed,color);
            if(season==='spring')blossom(m,add(p,-.038,.066,-.109),.097,seed+2,oat);
          }
        }
      }else{
        // 牧户和樵夫家的窗下是用篾绳束住的枝叶，避开上楼的屋内视角。
        const g=step(f,c,.307);
        for(let j=0;j<3;j++){
          const h=3.455-.143*j,x=(j-1)*.377,p=g(x,.011,h);
          beam(m,g,[x,.011,h],[x-.029,-.023,3.778],.016,light,M.bark,4);
          beam(m,g,[x,.011,h+.043],[x,.011,h-.044],.037,cedar,M.bark,5);
          for(let k=0;k<5;k++)sprig(m,p,a+sin(k+j)*1.217,.178,-.653+.115*k,mix(pine,oat,.093+.121*k),0,true);
        }
      }
      // 一侧攀在屋角的蔓藤，与木撑固定在一起。
      const trail=side===s.flip||s.id==='courtyard';
      if(trail){
        const x=side*(s.w-.138),h=s.top-.584;
        for(let j=0;j<3;j++){
          const d=.137*j,from=f(x-side*d,.215,h-.224*j);
          spill(m,from,a-side*(.093+.1*j),.921+j*.133,127+j*i,6+floor(9*R(j)),winter,j===1?color:null,true);
          for(let k=0;k<4;k++)sprig(m,from,a+sin(2.01*k+j)*1.63,.317+.243*R(k+j),.524*R(k-j),moss,0,true);
        }
      }
      // 下层木格在进门时离人最近。木工和海边采用宽方格，彩窗以铅条包住交错的色片。
      const g=step(f,c,.051,3.945);
      if(i===1||i===2||i===5){
        for(let j=0;j<2;j++){
          const y=.011+j*.011,r=i===1?.016:.022;
          for(const a of [-1,1])beam(m,g,[a*.449,y,.219+j*1.127],[-a*.449,y,1.353+j*1.127],r,i===1?iron:oak,i===1?M.metal:M.plank,4);
        }
        if(i===1)for(const a of [-1,1])for(const v of [0,1]){
          const z=.222+v*1.134,y=.005;
          m.tri(g(a*.399,y,z),g(0,y,z+.559),g(a*.399,y,z+1.116),v?cedar:s.accent,M.glass);
        }
      }else if(!s.frontCap||i===0){
        screen(m,g,-.499,.013,1.159,.499,1.241,oak,M.plank);
      }else if(i===6||i===3){
        for(const a of [-1,1])beam(m,g,[a*.461,.019,.049],[0,.019,.864],.017,s.accent);
      }
    }
    // 街角回头也要看得见前面一户，风灯紧贴檐梁，短链和灯笼在同一根轴线上。
    if(s.entryLamp){
      const [x,y,z,n]=s.entryLamp,r=.169,shade=i%2?'#c78c54':'#c19360';
      board(m,f,x-.112,.076,z+.637,x+.116,y+.082,z+.772,ink,M.metal);
      beam(m,f,[x,y,z+.551],[x,y,z+.734],.025,iron,M.metal,5);
      post(m,f,x,y,z-.592,.242,.097,r,iron,M.metal,n);
      post(m,f,x,y,z-.35,.742,r*.95,r*.87,shade,M.plaster,n);
      post(m,f,x,y,z+.365,.267,r*1.238,.06,iron,M.metal,n);
      for(let j=0;j<n;j++){
        const a=T*j/n,p=x+cos(a)*r,q=y+sin(a)*r;
        beam(m,f,[p,q,z-.357],[p,q,z+.385],.016,ink,M.metal,4);
      }
    }
    if(i===0){
      const g=step(f,1.136,.476,10.553);
      for(let j=0;j<3;j++){
        const x=(j-1)*.522,h=.841+.431*R(144+j),hue=mix('#894636','#c48754',R(j));
        post(m,g,x,0,0,h*.367,.161,.218,hue,M.plaster,9);
        post(m,g,x,0,h*.367,h*.55,.218,.141,hue,M.plaster,9);
        post(m,g,x,0,h*.916,.077,.163,.151,cedar,M.plaster,9);
      }
    }
    if(i===2){
      const g=step(f,s.bias,.664,s.top+s.rise*.367);
      beam(m,g,[0,-.581,1.488],[0,.136,1.488],.063,oak);
      beam(m,g,[0,0,1.45],[0,0,.69],.021,ink,M.metal);
      post(m,g,0,0,-.45,1.286,.372,.199,cedar,M.metal,12);
      post(m,g,0,0,-.547,.164,.414,.399,light,M.metal,12);
      post(m,g,0,0,-.892,.422,.098,.092,ink,M.metal,7);
    }
  }
  function curtain(m,season){
    const winter=season==='winter',hue=season==='spring'?'#efaa99':season==='autumn'?'#b44f2c':'#d1897a';
    for(const [i,c]of [40.813,42.712,44.689,46.66,49.768,51.135,54.998,57.312].entries()){
      for(let j=0;j<5;j++){
        const x=c+(j-2)*.186,k=5*i+j,u=coin(k,2.3),n=coin(i,193);
        const p=pier(x,1,.142),a=PI/2+.33*sin(9*k);
        const green=winter?'#85988d':mix('#39624a','#939f57',.217+.473*u);
        for(let q=0;q<5;q++)sprig(m,p,a+sin(1.38*q+i)*1.919,.27+.267*coin(q,k),.261+coin(q,k)*1.253,green,.253);
        spill(m,p,a,.86+n*.437,k,3+floor(11*u),winter,j%2===0?hue:null);
        if(!winter&&j%3!==1){
          const top=add(p,.117*u,.187*n,.61+.978*u);
          m.stem(p,top,.016,.011,pine,M.bark,4);
          blossom(m,top,.148+.078*n,k,hue);
        }
      }
    }
    for(let j=0;j<28;j++){
      const x=40.826+j*.622,h=.548+.091*coin(j,168);
      const p=pier(x,h,.111),d=.138+.304*coin(j,269),start=add(p,.25,-.12,0);
      // 海藻着生在面海的湿缝上，最下缘不及游道。
      m.tri(start,add(p,d,.061,-.267),add(p,-.413,.013,-.078),moss,M.moss);
    }
  }
  // 藤壶长在潮位间，青口和短裙带菜靠近扶壁背流侧。以石面的真实三角形定位。
  function intertidal(m,a,b,l,r,j){
    const d=(u,v)=>a.map((x,i)=>x*(1-max(u,v))+(v>=u?l[i]:b[i])*abs(u-v)+r[i]*min(u,v));
    for(let i=0;i<6;i++){
      const n=coin(i,j+713),seed=i*11.77+j+31;
      const p=d(.14+.727*n,.128+.648*coin(i,j+923.26));
      if(p[2]<-5.84||p[2]>1.62)continue;
      if(i%3===0){
        const R=.079+.031*n;
        for(let k=0;k<3;k++){
          const q=add(p,R*k*.779,.025,R*sin(k*4.04)*2.57),w=R*(.58+.374*coin(k,seed));
          const anchor=(o,t,r)=>add(q,r*w*cos(T*o/6),w*t,r*w*K*sin(T*o/6));
          for(let f=0;f<6;f++){
            const shell=mix('#807561','#c9b891',coin(f+seed,k+.112));
            m.quad(anchor(f,-.661,1.16),anchor(f+1,-.661,1.16),anchor(f+1,.696,.714),anchor(f,.696,.714),shell,M.rock);
            m.tri(anchor(f,.69,.701),anchor(f+1,.69,.701),anchor(f,.479,0),'#374440',M.plaster);
          }
        }
      }else if(i%3===1){
        const q=add(p,0,.029,.021),w=.057+.043*n;
        for(let k=0;k<4;k++){
          const a=k*T*.25-.6,du=sin(a),dv=cos(a);
          const at=(u,v,z)=>add(q,w*(du*u+dv*v),w*z,w*K*(dv*u-du*v));
          const base=at(-.221,0,-.437),tip=at(2.342,0,.46),lip=at(1.579,.013,1.029);
          for(const side of [-1,1]){
            const edge=at(1.51,.651*side,.366);
            m.tri(base,edge,lip,'#253947',M.plaster);
            m.tri(edge,tip,lip,k%2?'#4b5a66':'#627071',M.plaster);
            m.tri(base,edge,at(1.476,.539*side,.635),'#987554',M.plaster);
          }
        }
      }else if(p[2]<-.8){
        for(let k=0;k<5;k++){
          const fade=coin(seed,k),h=.773+1.137*fade,tint=k%4?'#668049':'#987451';
          const at=(t,side)=>{
            const drift=fade-.5,u=side*(.041+.058*abs(sin(t*3.34))),v=t*t*.318-.087*sin(t*8.17+k);
            return add(p,(drift*.608*t+u)*h,v+.116*t,h*t+.089*side*sin(t*5.43));
          };
          for(let n=0;n<4;n++){
            const a=n*.25,b=(n+1)*.25;
            m.quad(at(a,-1),at(a,1),at(b,1),at(b,-1),mix('#2c4c40',tint,b*.894),M.leaf);
          }
        }
      }
    }
  }
  function shells(m){
    let x=section[0],k=0;
    while(x<section[3]-.01){
      const n=coin(k,3.41),run=1.035+.719*coin(k,17);
      const end=x+run>=section[3]-.614?section[3]:x+run,c=n*.148+.01;
      const a=pier(x+.013,.004,c),b=pier(end-.012,.004,c);
      const l=pier(x+.017,.1533,c+.013),r=pier(end-.018,.1533,c);
      intertidal(m,a,b,l,r,k);
      intertidal(m,a,b,ashlar(a,.31,.143),ashlar(b,.31,.143),k+31);
      x=end;k++;
    }
    for(const [j,x]of [40.399,43.738,47.822,52.941,57.745].entries()){
      const toe=(t,a)=>pier(x+a*(.327+.31*(1-t)),t,.213+.454*(1-t));
      intertidal(m,toe(-.118,-1),toe(-.118,1),toe(.16,-1),toe(.16,1),169+j);
    }
  }
  function close(m,o){
    const player=o.player||o.viewer;
    if(!player||!P.g3.detail||!Number.isFinite(player.u))return;
    const {u,v}=player,season=o.snow||o.snowy?'winter':o.season??P.season?.()??'summer';
    for(let i=0;i<banks.length;i++){
      const [x,y]=banks[i];
      if((u-x)**2+(v-y)**2<22.92**2&&bedPoints(i).length)P.g3.detail(m,'rush-'+season+i,q=>herbBeds(q,i,season,true));
    }
    if((u-24)**2+(v-49.593)**2<19**2)P.g3.detail(m,'sea-pinks-'+season,q=>seaCliff(q,season,true));
    if((u-48.4)**2+(v-9.12)**2>=30**2&&v>1)P.g3.detail(m,'tide-distant-'+season,q=>tracery(q,season));
    if(v>=6&&(max(0,abs(u-49)-7))**2+(v-10)**2<11.8**2&&player.z<8.7)P.g3.detail(m,'mussel-beds',shells);
    if((u-48.4)**2+(v-9.12)**2<30**2&&v>1)P.g3.detail(m,'quay-garden-'+season,q=>curtain(q,season));
    for(const [i,p]of pines.entries()){
      if((u-p[0])**2+(v-p[1])**2>29**2)continue;
      P.g3.detail(m,'needle-'+i+'-'+season,q=>cypress(q,p,i,season==='winter',true),P.DEST.PK.tree+20+i);
    }
    for(const s of Q.homes){
      const d=(s.cx-u)**2+(s.cy-v)**2;
      if(d>21.3**2)continue;
      const [x,y]=s.local(u,v);
      if(y<s.d-.317||abs(x)>s.w+3+.898*(y-s.d))continue;
      P.g3.detail(m,'facade-'+s.id+'-'+season,q=>herbarium(q,s,season));
      if(s.entryLamp&&P.TOWNLIFE?.heated?.(s)!==false){
        const phase=P.env?.get?.()?.time?.light??(o.phase==='night'?0:1);
        if(phase<.482){
          const f=step(s.pt,0,s.d),heat=.851+.122*sin((o.t||0)*3.862+s.pk);
          const [x,y,z,n]=s.entryLamp;
          post(m,f,x,y,z-.339,.711,.164,.157,mix('#ba713f','#ffcc72',heat),M.glow,n);
        }
      }
    }
  }
  P.SEAWALL={landmark,branches,pines,gable,entry,close};
  (P.geometryModules||={}).tideGardens=tideGardens;
})();
