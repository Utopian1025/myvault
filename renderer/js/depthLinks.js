// 西隘、篾篮井、鸣风帆索、引水木筏与潜钟。过渡中的眼、脚和器具取同一个浮点位置。
// 上下行只改变路程参数的方向。每处停靠点各有实体接岸，不放换场用的挡板。
(function loadDepthLinks(){
  'use strict';
  const P=window.PP,D=P.DEPTH_LAND,{MAT:M,hex}=P.g3;
  const {runs,throat,cab,rnd,ease,mix,K,TAU,PI,clamp}=D;
  const {abs,cos,sin,atan2,sqrt,hypot,max,min,floor}=Math;
  const {tone,tint,V,rocklet}=P.DEPTH_ART;
  const bark='#573b32',cedar='#956343',iron='#49484b',patina='#627573',pinCopper='#956d51',cord='#b19269';
  const rod=(m,pts,r,col=cord,mat=M.cloth,n=5,r2=r)=>P.CITY.rootLine(m,pts,r,r2,col,mat,n);
  const pt=q=>[q.u,q.v,q.z];
  function at(p,a){
    const x=cos(a),y=sin(a);
    return (u,v,z)=>[p[0]+u*x-v*y,p[1]+u*y+v*x,p[2]+z];
  }
  // 圆梨形的油灯。短铜铃、压出的棱线、压黑的油碟、笼丝和烟帽分别有自己的受光面。
  // 洞里和升降井沿用同一家窑的款式，远离人手的小引灯省去帽檐刻线。
  function lantern(m,p,r=.21,c='#f3cb82'){
    const [x,y,z]=p,near=r>=.205,N=near?10:7,light=typeof c==='string'?hex(c):c;
    const ring=(d,h)=>a=>V(p,a,d*r,h*r);
    const band=(d1,h1,d2,h2,col,mat=M.metal,top=col)=>{
      const a=ring(d1,h1),b=ring(d2,h2);
      for(let i=0;i<N;i++){
        const s=TAU*i/N,t=TAU*(i+1)/N;
        m.quad(a(s),a(t),b(t),b(s),tone(i%2?top:col,.924+.076*cos(2*s)),mat);
      }
    };
    const brass='#845b48',rind='#755037';
    band(.001,-2.052,.379,-1.958,rind);
    band(.379,-1.958,.748,-1.489,bark);
    band(.748,-1.489,.739,-1.283,brass);
    band(.692,-1.292,.977,-.734,tone(light,.861),M.glow);
    band(.977,-.734,1.039,.361,light,M.glow,tint(light,'#fff8cf',.619));
    band(1.039,.361,.714,1.408,light,M.glow);
    band(.711,1.388,1.097,1.457,tone(brass,.812));
    band(1.097,1.457,1.064,1.621,brass);
    band(1.064,1.621,.511,2.088,iron,M.metal,patina);
    band(.511,2.088,.292,2.391,'#363639');
    band(.381,2.367,.264,2.568,brass);
    band(.264,2.568,0,2.606,rind);
    if(near){
      band(.852,-1.439,.788,-1.307,patina);
      band(.981,-.798,1.006,-.708,brass);
      band(.513,2.061,.557,2.14,'#95663a');
      for(let i=0;i<4;i++){
        const a=i*TAU/4;
        rod(m,[ring(.812,1.78)(a),ring(.578,2.129)(a)],.032*r,iron,M.metal,4);
      }
    }
    for(let i=0;i<(near?5:3);i++){
      const a=i*TAU/(near?5:3);
      rod(m,[ring(.652,-1.648)(a),ring(1.036,-.753)(a),ring(1.071,.386)(a),
        ring(.809,1.457)(a)],r*.059,'#5b4431',M.metal,4);
    }
  }
  const crossing=throat.at(-1),quay=at(crossing,.218);
  const passage=Array.from({length:7},(_,j)=>{
    const i=j+2,a=throat[i-1],p=throat[i],b=throat[i+1],dir=(u,v)=>atan2(v[1]-u[1],v[0]-u[0]);
    const pre=dir(a,p),post=dir(p,b),delta=atan2(sin(post-pre),cos(post-pre))*.5;
    const yaw=i===2?PI:pre+delta;
    // 洞口首剖面和家园西壁共边。弯中按两段法线的角平分线加宽，尖角不伸到脚道里。
    const x=cos(yaw),y=sin(yaw),r=i===2?p[3]:(p[3]+.452)/cos(delta);
    const side=(v,h=0)=>[p[0]-y*v,p[1]+x*v,p[2]+h];
    const roof=i===2?13.42:13.874+1.07*sin(2.563*i);
    return {i,p,x,y,r,side,roof};
  });
  const stairsLights=[[1,1],[3,-1],[5,1]].map(([j,s])=>{
    const {side,r}=passage[j];
    return {j,s,q:side(s*(r-.331),5.48),back:side(s*(r+.774),6.682),brace:side(s*(r+.608),5.872)};
  });
  const dockLamp=s=>quay(-3.52,s*2.667,4.73);
  const routeLights=[...stairsLights.map(k=>[...k.q,1.96]),...[-1,1].map(s=>[...dockLamp(s),2.11])];
  const blend=(a,b,t,h=0)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)+h];
  const norm=(x,y,z)=>{
    const r=1/(hypot(x,y,z)||1);
    return [x*r,y*r,z*r];
  };
  const dust=(p,c)=>{
    let amber=0;
    for(const a of routeLights){
      const x=a[0]-p[0],y=a[1]-p[1],h=(a[2]-p[2])/K;
      amber+=1.47/(1.514+x*x+y*y+h*h);
    }
    return tint(c,'#d8a265',min(.61,amber*.51));
  };
  // 脚尖先于靴跟踏上弯道。每三列存一段连续踏面，保留原坐标精度，忽略灯、苔叶和石缝装饰。
  // 同线程已建好全路时直接留用。Worker 没有角色，不保留此表，主线程需要哪段再取哪段。
  const landings=[],width=3,divisions=5,span=divisions*(passage.length-1);
  function walkTiles(segment){
    if(segment<0||segment>=span/width)return null;
    if(!landings[segment])throatMesh(new P.g3.Mesh(),segment);
    return landings[segment];
  }
  // 先构造完整剖面，再从实际壁面取水痕和苔脚。路中央的标高完全由角色使用的 neckPoint 给出。
  function throatMesh(m,tile=-1){
    const N=divisions,n=span,tilesOnly=tile>=0,lo=tilesOnly?tile*width:0,hi=tilesOnly?lo+width:n;
    const quarter=7,grade=[0,.049,.12,.183,.239,.369,.493,.627,.76,.842,.943];
    const rows=[],path=[],top=grade.length;
    function slot(i){
      const j=min(passage.length-2,floor(i/N)),a=passage[j],b=passage[j+1],f=i/N-j;
      const outer=(s,h=0,d=0)=>blend(a.side(s*(a.r+d)),b.side(s*(b.r+d)),f,h);
      const C=outer(0),e=clamp(i/3),rt=mix(a.roof,b.roof,f);
      const wall=(s,j)=>{
        if(j===top)return outer(0,rt+e*.264*sin(i*1.084));
        const t=grade[j],wet=rnd(i+13*s,j)*.269,shift=sin(.404*i+t*6+s)*.194;
        const band=sin(i*.627+.44*s)*.312+.184*cos(1.662*i-.42);
        const w=clamp(1-abs(t-.572)*1.825);
        const h=j?rt*t+e*(band*min(1,j*.38)+.158*wet+sin(j*.632+i*.24)*w*.165):0;
        const d=e*(.076+wet+.071*band+(j>=2&&j<=8?.16+shift:0)
          -(j===top-1?.739:j===top-2?.217:j===2?.197:0));
        const p=outer(s,h,d),v=.72+.211*rnd(i,j+71*s)+.093*sin(j*.521+i*.73);
        const green=sin(.45*i+s)+.573*cos(j*.661-.231*i);
        const moisture=clamp((1.648-j*.417+green*.619)*.584);
        const c=tint('#7b6451','#5b5c61',ease(3.13,23,i)+.061*band);
        let hue=tint(c,'#637965',moisture*.935);
        if(j===3||j===7)hue=tint(hue,'#b8a980',.148+.237*wet+.09*sin(i));
        p.col=dust(p,tone(hue,v));return p;
      };
      const row=[];
      for(let k=0;k<top;k++)row.push(wall(1,k));
      const peak=wall(1,top);peak.col=tone('#494342',.819+.142*sin(i));
      row.push(peak);
      for(let k=top-1;k>=0;k--)row.push(wall(-1,k));
      const floorPoint=(s,h=0)=>{
        const p=blend(row[0],row.at(-1),s);
        let ground=neckPoint(p[0],p[1]).z;
        // 凸弯内侧恰好是相邻两坡的等距线。取两侧很近的实际接地高度的中值，
        // 避免浮点舍入随机选中其中一坡，形成横跨整块足石的凸缝。
        if(!f&&i>0){
          const dx=a.x*.016,dy=a.y*.016;
          ground=.5*(neckPoint(p[0]+dx,p[1]+dy).z+neckPoint(p[0]-dx,p[1]-dy).z);
        }
        p[2]=mix(C[2],ground,min(1,i/2))+h;
        return p;
      };
      const floorRow=[];
      for(let k=0;k<=quarter*2;k++){
        const s=k/(quarter*2),p=floorPoint(s);
        const tr=ease(.44,.131,abs(s-.534+.085*sin(i*.51)))+.069*rnd(k,i);
        const edge=1-ease(.016,.203,min(s,1-s));
        const wet=edge*clamp(.617+.172*sin(i*.714+2.711*s)+.211*cos(i*1.528+s));
        p.col=dust(p,tone(tint(tint('#55483e','#90765b',tr),'#485748',wet),.831+.181*rnd(i+120,k)));
        floorRow.push(p);
      }
      // 首末剖面匹配两端真实地表，边沟与内壁焊合。
      if(i>0&&i<n){
        row[0][2]=floorRow[0][2];
        row.at(-1)[2]=floorRow.at(-1)[2];
      }
      path[i]=floorRow;return row;
    }
    for(let i=lo;i<=hi;i++)rows[i]=slot(i);
    // 拱顶法线由相邻两道截面取得，横向留层理，纵向削去连续折线形成的刀口。
    const surface=(grid,flooring)=>{
      const w=grid[lo].length-1;
      for(let i=lo;i<=hi;i++)for(let j=0;j<=w;j++){
        const p=grid[i][j],a=grid[min(hi,i+1)][j],b=grid[max(lo,i-1)][j],
          c=grid[i][min(w,j+1)],d=grid[i][max(0,j-1)];
        const x=a[0]-b[0],y=a[1]-b[1],z=(a[2]-b[2])/K;
        const u=c[0]-d[0],v=c[1]-d[1],h=(c[2]-d[2])/K;
        p.n=flooring?norm(z*v-y*h,x*h-z*u,y*u-x*v):norm(y*h-z*v,z*u-x*h,x*v-y*u);
      }
      const draw=(a,b,c,mat)=>m.triN(a,b,c,a.n,b.n,c.n,a.col,b.col,c.col,mat);
      for(let i=lo;i<hi;i++)for(let j=0;j<w;j++){
        const a=grid[i][j],b=grid[i+1][j],c=grid[i+1][j+1],d=grid[i][j+1];
        // 整个格面换为苔色会在转弯时露出直角黄斑。湿度沿顶点插值，
        // 成片的苔用贴地小枕和卷叶表现，灯照到的岩壁不被方格截断。
        const mat=M.rock;
        if(flooring){draw(a,d,c,mat);draw(a,c,b,mat);}
        else{draw(a,b,c,mat);draw(a,c,d,mat);}
      }
    };
    if(!tilesOnly)surface(rows,false);
    const head=m.p.length,scuff=hex('#d8c5a2');
    surface(path,true);
    let keep;
    // 把脚印磨亮的毛石和磨损的砂浆一同嵌入实坡，雨水沿边沟收走。
    // 单块顶面随地形三角剖分，较陡处不会在石头尖端下看见一条缝。
    const floorAt=(i,j,t,r,h)=>{
      const a=path[i][j],b=path[i+1][j],c=path[i+1][j+1],d=path[i][j+1];
      const p=t>r?blend(blend(a,b,(t-r)/(1-r)),c,r):blend(blend(a,d,(r-t)/(1-t)),c,t);
      p[2]+=h;return p;
    };
    for(let i=lo;i<hi;i++){
      const slab=m.p.length,seed=21*i;
      const lane=6+Math.round(.967*sin(.31*i+.9));
      for(let j=1;j<2*quarter-1;){
        const load=j>2&&j<11,cut=load&&rnd(i,j)<.411;
        const k=j+1<2*quarter-1&&rnd(j,i+10)>.525?2:1;
        if((load||rnd(i,j+1)>.6)&&(abs(j-lane)<2.05||rnd(i,j+90)>.336)){
          const high=.027+.034*rnd(i+2,j);
          const wet=abs(j-lane)>2.44;
          const base=tint(wet?'#61645a':'#8c735b',wet?'#858077':'#aa906e',rnd(seed+j,3));
          const p=(t,s,h)=>floorAt(i,j+min(k-1,floor(s)),t,s-min(k-1,floor(s)),h);
          const front=.123+.13*rnd(i,j*3),end=.91-.108*rnd(seed,j);
          for(let h=0;h<k;h++){
            const a=h+(h===0?.048:0),b=h+1-(h===k-1?.04:0);
            const lip=x=>front+.067*sin(.673*seed+3.17*j+2.63*x);
            const heel=x=>end+.034*cos(.381*seed+2.571*j+3.47*x);
            const A=p(lip(a),a,high),B=p(heel(a),a,high),C=p(heel(b),b,high),D=p(lip(b),b,high);
            const face=dust(A,tone(base,.908+.131*rnd(j,i+3)));
            // 表面磨痕只沿着被踩过的边缘变浅，避免另加一层悬空的三角贴片。
            const start=m.c.length;
            m.quad(A,D,C,B,face,M.rock);
            if((i%4===0||cut)&&load)for(const s of [0,1,3])for(let ch=0;ch<3;ch++){
              const q=start+3*s+ch;
              m.c[q]=mix(m.c[q],scuff[ch],s===1?.088:.171);
            }
            m.quad(A,p(-.006,a,-.09),p(-.006,b,-.09),D,tone(face,.688),M.rock);
            m.quad(B,C,p(.997,b,-.084),p(.997,a,-.084),tone(face,.733),M.rock);
            if(!h)m.quad(A,B,p(heel(a),a-.053,-.091),p(lip(a),a-.053,-.091),tone(face,.827),M.rock);
            if(h===k-1)m.quad(C,D,p(lip(b),b+.048,-.091),p(heel(b),b+.048,-.091),tone(face,.724),M.rock);
          }
        }
        j+=k;
      }
      const section=floor(i/width);
      if(i%width===0&&!landings[section]&&(tilesOnly||P.RAVINE_SILL)){
        const start=head+(i-lo)*quarter*4*9,offset=width*quarter*4*9;
        keep={p:m.p.slice(start,start+offset),m:m.m.slice(start/3,(start+offset)/3),offset};
      }
      if(keep){
        keep.p.push(...m.p.slice(slab));keep.m.push(...m.m.slice(slab/3));
        if((i+1)%width===0){
          landings[section]={p:Float64Array.from(keep.p),m:Uint8Array.from(keep.m),offset:keep.offset};
          keep=null;
        }
      }
      if(tilesOnly)continue;
      for(const side of [-1,1]){
        const cell=side>0?1:quarter*2-2;
        const isWet=side<0&&i>=3&&i<20;
        const d=(u,v,h)=>floorAt(i,cell,u,side>0?v:1-v,h);
        if(isWet){
          // 雨沿靠坡的浅沟细细流下。相邻两段共用接缝位置，避免一串悬着的方片。
          const run=(u,v,z=.027)=>{
            const t=i+u;
            // 水经过较干的石缝会渗到下面，沿下一块低石重新汇集。
            const r=.342+.138*sin(t*1.47)+.083*cos(2.87*t);
            const pool=ease(-.774,.752,.786*cos(t*1.942)+.361*sin(t*3.52)+.125*cos(.731*t));
            const width=(.081+.062*sin(.8+t*1.14))*(.243+1.286*pool)*ease(2.91,3.92,t)*ease(20.086,18.94,t);
            return d(u,r+v*width,z-.041*(1.-pool));
          };
          for(let k=0;k<4;k++){
            const a=.25*k,b=a+.25;
            m.quad(run(a,-1),run(b,-1),run(b,1),run(a,1),k<2?'#505f4d':'#536352',M.glass);
          }
          if(i%3===2)m.tri(run(.14,.62,.036),run(.48,.63,.036),run(.39,.3,.039),'#8a997d',M.flat);
        }
        if(i===0||i>n-3)continue;
        const x=side>0?0:quarter*2-1,f=rnd(seed,side);
        const toe=floorAt(i,x,.407,side>0?.35:.637,-.028);
        if(f>.079)rocklet(m,toe,.103+.153*f,.132+f*.27,i*.15,seed+side,
          f>.662?'#8a8066':'#6a695a',isWet);
        if(f>.563&&abs(i%10-5)>=1.5){
          const start=m.c.length;
          P.BOTANY.fern(m,toe,.296+.644*f,seed+side,seed+8,isWet,false,5);
          // 井里含水的羽叶也有黄绿的薄梢。冷光下压一点蓝，别让暗部变成一排青色折扇。
          const rust=.262+.253*rnd(i+12,side);
          for(let q=start;q<m.c.length;q+=3){
            const green=m.c[q+1];
            m.c[q]=mix(m.c[q],green*.918,rust);
            m.c[q+1]*=.947;m.c[q+2]*=isWet?.744:.914;
          }
        }else if(f>.293){
          // 贴脚的茸苔沿实坡铺展，外缘埋进地面。湿处抽一两簇小叶，留出从岩下
          // 漏出的小石尖；原来每一簇相同的三颗六面球在低视角尤其像散落的砖。
          const count=6,rim=[],neck=[],R=rnd(seed,19+side),lean=rnd(seed,22+side);
          const high=.085+.113*R,span=.174+.103*lean,shift=.674+.043*R;
          const seat=(u,v,h)=>floorAt(i,x,u,side>0?v:1-v,h);
          const root=seat(shift,.484,high);
          const dark=tint('#374637','#444635',R),light=tint('#657653','#7e8557',lean);
          for(let b=0;b<count;b++){
            const a=TAU*b/count+.433*R;
            const j=(.786+.262*rnd(seed+b,side*7))*span*cos(a);
            const v=(.316+.091*rnd(seed+b,-43))*sin(a);
            rim.push(seat(shift+j,.484+v,-.074));
            neck.push(seat(shift+j*.69,.489+v*.59,high*(.532+.353*rnd(seed-31,b))));
          }
          for(let b=0;b<count;b++){
            const h=(b+1)%count;
            const c=tone(light,.784+.187*rnd(b,seed*side));
            m.triN(rim[b],rim[h],neck[h],[0,0,1],[0,0,1],[0,0,1],dark,dark,c,M.moss);
            m.triN(neck[h],neck[b],rim[b],[0,0,1],[0,0,1],[0,0,1],c,c,dark,M.moss);
            m.tri(neck[b],neck[h],root,tone(c,1.051),M.moss);
          }
          const bud=V(root,0,0,-.039);
          for(let k=0;k<(R<.379?1:R>.79?3:2);k++){
            const a=lean*TAU+k*2.371;
            const d=.078+.096*rnd(seed+3,k);
            P.BOTANY.leaf(m,bud,a,d,.113+.279*rnd(seed-42,k),.287,.047,
              '#47583a',k?'#859059':'#9da162',seed+7*k,3,2,1);
          }
        }
      }
    }
    if(tilesOnly)return;
    // 石英丝沿湿层折回，偶尔汇成浅白水锈；最干的一面留下工具修整过的短凿痕。
    for(let i=1;i<n-1;i++)for(const s of [-1,1]){
      const k=s>0?0:top*2;
      const sample=(d,r,off)=>{
        const j=floor(d),a=rows[i][k+s*j],b=rows[i][k+s*(j+1)],c=rows[i+1][k+s*j],e=rows[i+1][k+s*(j+1)];
        const t=d-j;
        let p;
        if(s>0)p=t>r?blend(blend(a,b,(t-r)/(1-r)),e,r):blend(blend(a,c,(r-t)/(1-t)),e,t);
        else p=r+t<1?blend(blend(a,b,t/(1-r)),c,r):blend(blend(e,c,(1-t)/r),b,1-r);
        const mid=blend(path[i][quarter],path[i+1][quarter],r),h=1/hypot(mid[0]-p[0],mid[1]-p[1]);
        return [p[0]+off*(mid[0]-p[0])*h,p[1]+off*(mid[1]-p[1])*h,p[2]];
      };
      const vein=rnd(i,23*s);
      if(vein<.313){
        const seam=2+floor(6*rnd(i,s+7));
        const pale=vein<.116,depth=pale?.006:.012;
        const thread=Array.from({length:8},(_,k)=>{
          const t=k/7;
          return sample(seam+.363+.21*t+.19*sin(4*t+i*.773)+.031*rnd(i,k),.043+.919*t,-.002);
        });
        rod(m,thread,depth,pale?'#9d9279':'#53493f',M.rock,3,.003);
        if(vein>=.139)continue;
        const p=thread[3];
        m.ball(...p,.083,.133,'#638076',M.moss,3,6);
        m.ball(...V(p,i,.036,-.158),.021,.077,'#819690',M.glass,3,6);
        m.ball(...V(p,i,.049,-.164),.008,.025,'#d8d8aa',M.flat,3,4);
      }
    }
    for(const {q,back,brace,j} of stairsLights){
      const hook=V(q,0,0,1.296),joint=blend(back,hook,.731),ring=V(q,0,0,.586);
      rod(m,[back,joint,hook],.063,iron,M.metal,6,.046);
      rod(m,[brace,blend(brace,joint,.46,-.122),joint],.044,patina,M.metal,5);
      rod(m,[hook,ring],.038,pinCopper,M.metal,6);
      for(const h of [.018,.331,.562]){
        const at=V(ring,0,0,h);
        m.cyl(at[0],at[1],at[2]-.039,at[2]+.059,.057,.048,'#79573c',M.metal,7);
      }
      m.ball(...hook,.053,.103,iron,M.metal,4,6);
      m.ball(...joint,.072,.172,'#855941',M.metal,4,7);
      lantern(m,q,.249,j===1?'#fbd28a':'#ffd593');
    }
    // 井室同时以坡尾最后一列铺石和拱顶为边。扇形底台止于牵引篮的真实圆洞，
    // 不把圆盘压在坡板上，也不拿一块扁三角遮墙角的缝。
    const last=rows[n],L=last[0],R=last.at(-1),hub=crossing;
    const bearing=p=>atan2(p[1]-hub[1],p[0]-hub[0]);
    const start=bearing(R),end=bearing(L)+TAU,NW=45;
    const perimeter=[...path[n]];
    const cap=[];
    const rowAt=k=>{
      if(k===0)return last.slice(top).reverse();
      if(k===NW)return last.slice(0,top+1);
      const t=k/NW,a=mix(start,end,t),e=ease(0,.114,min(t,1-t));
      const ramp=t<.5?R:L;
      const r0=hypot(ramp[0]-hub[0],ramp[1]-hub[1]);
      const radius=mix(r0,5.559+.207*cos(a*4)+.184*sin(a*7)+.114*sin(k*3.71),e);
      const line=[];
      for(let j=0;j<top;j++){
        const h=grade[j];
        const depth=(.227*rnd(k+131,j)+.158*sin(k*1.23+2*j)+.14*sin(3.8*a-h*3));
        const r=radius+e*(depth+(j<=6?.143:0)-(j>8?.43*(j-8):0));
        const z=j===0?0:h*(14.413+.618*sin(a*5))+.337*sin(1.71*j+.573*k);
        const p=V(hub,a,r,z);
        const base=tint('#4d524d','#89796b',.424+.339*sin(j*1.131+a*.339)+.286*rnd(k,12*j));
        const damp=ease(4.,0.,j)*(.671+.281*sin(a*5-1.41));
        p.col=dust(p,tone(tint(base,'#596c57',damp),.826+.115*rnd(k,j+55)));line.push(p);
      }
      line.push(V(hub,a,3.51+.18*sin(a*7),15.181+.319*sin(k*.54)));
      return line;
    };
    let lastWall;
    for(let k=0;k<=NW;k++){
      const row=rowAt(k);
      // 拱脚以上的内缘随门洞顶点逐渐收向小顶。入洞的齿边与相邻扇区共享一整条边。
      if(k===0||k===NW)row[top]=last[top];
      if(k>0&&k<NW)perimeter.push(row[0]);
      cap.push(row[top]);
      if(lastWall){
        for(let j=0;j<top;j++){
          const a=lastWall[j],b=row[j],c=row[j+1],d=lastWall[j+1];
          // 石窑内壁沿层理过渡，只有岩夹层的切边保留折角。
          const axis=p=>norm(hub[0]-p[0],hub[1]-p[1],p[2]>hub[2]+11?-3.91:.35);
          for(const p of [a,b,c,d])if(!p.col)p.col=tone('#554c45',.867);
          m.triN(a,b,c,axis(a),axis(b),axis(c),a.col,b.col,c.col,M.rock);
          m.triN(a,c,d,axis(a),axis(c),axis(d),a.col,c.col,d.col,M.rock);
        }
        // 井沿留下清扫过的空间，碎页岩在积水处错开堆成矮脊，不绕井排成均距石笋。
        const seam=sin(k*.819+.33)+.68*cos(k*.497);
        if(k>2&&k<NW-1&&(seam>-.617||rnd(k,629)>.892)){
          const seed=871*k,sz=rnd(k,19);
          const foot=blend(lastWall[0],row[0],.24+.542*rnd(k,43));
          const q=blend(foot,hub,.031+.035*rnd(k,-71),-.021);
          const damp=seam>.514,c=tint('#585849','#847865',rnd(seed,105));
          rocklet(m,q,.251+.276*sz,.185+.446*sz+.174*rnd(k,18),k*1.14,seed,c,damp);
          if(damp&&sz>.54){
            const r=blend(q,hub,.067,-.018);
            rocklet(m,r,.119+.126*rnd(k,241),.189+.079*sz,k*.773,seed+101,tone(c,.872),true);
          }
          if(damp&&rnd(k,-891)>.667)P.BOTANY.fern(m,q,.426+.217*rnd(k,80),3*k+78,2*k+11,true,false,5);
        }
      }
      lastWall=row;
    }
    const crown=[hub[0]-.24,hub[1]+.13,hub[2]+16.547];
    for(let k=1;k<cap.length;k++)m.tri(crown,cap[k-1],cap[k],tone('#564943',.856+.16*rnd(k,691)),M.rock);
    const outer=(k,d,h)=>V(hub,bearing(perimeter[k]),d,h);
    for(let k=0;k<perimeter.length;k++){
      const h=(k+1)%perimeter.length,a=perimeter[k],b=perimeter[h];
      const x=outer(k,2.218,0),y=outer(h,2.218,0),p=outer(k,2.446,.009),q=outer(h,2.446,.009);
      const j=outer(k,3.65+.138*sin(k*4.28),.041),l=outer(h,3.65+.138*sin(h*4.28),.041);
      const core=tint('#674735','#926440',rnd(1417,k)),tile=tint('#705f4d','#877866',rnd(k,3901));
      m.quad(x,y,q,p,dust(p,core),M.plank);
      m.quad(p,q,l,j,dust(p,tone(tile,1.019)),M.rock);
      m.quad(j,l,b,a,dust(a,tone(tile,.842+.077*sin(k*6.132))),M.rock);
      m.quad(outer(k,2.218,-.73),outer(h,2.218,-.73),y,x,bark,M.plank);
      const segment=(d,r,z,u,c)=>{
        const at=t=>V(hub,bearing(perimeter[t]),d,z);
        m.quad(at(k),at(h),outer(h,r,u),outer(k,r,u),c,M.metal);
      };
      // 两层交叠的圈梁在井口下面托住承重木板。内套筒退在篮沿外，井壁最上圈伸进外套的背后。
      segment(2.218,2.361,-.716,-.811,'#64503d');
      segment(2.361,2.441,-.811,-1.014,iron);
      m.quad(outer(k,2.441,-1.014),outer(h,2.441,-1.014),outer(h,3.866,-1.413),outer(k,3.866,-1.413),
        tone('#71503c',.913+.118*rnd(k,861)),M.plank);
      m.quad(outer(k,3.866,-1.413),outer(h,3.866,-1.413),outer(h,6.357,-1.674),outer(k,6.357,-1.674),
        tone('#79665a',.841+.113*rnd(k,261)),M.rock);
      if(k%7===0)rod(m,[outer(k,2.387,-.872),outer(k,3.994,-1.699),outer(k,5.336,-1.636)],.124,bark,M.bark,5);
      segment(2.213,2.263,.064,.054,'#6b5142');
      segment(2.213,2.213,-.163,.066,iron);
      segment(2.297,2.387,.049,.032,k%3===0?'#706151':'#715844');
      if(k%3===0){
        const p=outer(k,2.34,.058);
        m.cyl(...p,p[2]+.052,.042,.034,pinCopper,M.metal,6);
      }
    }
    // 承托绞盘的木垛锚在站台后壁。两股绳分别走上导轮和下方张紧架，
    // 卷盘的转角直接取自牵引篮的实际升降距离。
    for(const side of [-1,1]){
      const y=1.411*side,post=(x,z)=>quay(x,y,z);
      rod(m,[post(-4.671,-.207),post(-4.748,10.68)],.157,bark,M.bark,7);
      rod(m,[post(-4.736,7.97),post(-5.778,10.33)],.11,cedar,M.plank,5);
      rod(m,[post(-5.932,3.724),post(-4.593,3.724)],.127,iron,M.metal,6);
      for(const z of [.328,2.245,4.823,7.935,9.143]){
        rod(m,[post(-4.702,z-.132),post(-4.702,z+.128)],.203,iron,M.metal,7);
        m.ball(...post(-4.493,z),.047,.111,pinCopper,M.metal,3,5);
      }
    }
    for(const z of [1.171,2.492,5.122,7.969,9.841]){
      const a=quay(-4.891,-3.428,z),b=quay(-4.891,3.428,z);
      rod(m,[a,b],z===5.122?.214:.14,cedar,M.plank,6);
    }
    rod(m,[quay(-6.17,0,5.122),quay(-4.312,0,5.122)],.178,iron,M.metal,9);
    const lead=[quay(-4.598,.746,5.122),quay(-4.586,.764,9.833),
      quay(-4.343,.768,10.447),quay(-.066,.715,11.845)];
    rod(m,lead,.044,cord,M.cloth,6);
    rod(m,[quay(-4.598,-.748,5.122),quay(-4.613,-.749,2.131),quay(-5.57,-.749,.293)],.051,cord,M.cloth,6);
    rod(m,[quay(-4.586,.329,9.833),quay(-4.586,1.118,9.833)],.282,patina,M.metal,9);
    for(const y of [.548,.949])rod(m,[quay(-4.586,y-.046,9.833),quay(-4.586,y+.046,9.833)],.358,iron,M.metal,10);
    // 背面两坡撑木和窄檐嵌进岩层。绳索的棱轮与每一处牵引井的垂直轴线对准。
    for(const y of [-2.25,2.25]){
      const A=(x,h,s=0)=>quay(x,y+s,h);
      // 铺在导轨槽里的金属压条，宽度止于落篮圆口外，旅人走上去不会绊住脚尖。
      const shift=.093*Math.sign(y);
      for(const k of [-1,1]){
        const side=.066*k;
        m.quad(A(-4.16,.053,side+shift),A(4.03,.053,side+shift),A(4.03,.059,.081*k+shift),A(-4.16,.059,.081*k+shift),iron,M.metal);
      }
      m.quad(A(-4.17,.038,-.067+shift),A(4.03,.038,-.067+shift),A(4.03,.038,.067+shift),A(-4.17,.038,.067+shift),bark,M.plank);
      rod(m,[A(-3.771,-.218),A(-3.512,11.32)],.232,cedar,M.bark,7);
      rod(m,[A(-4.558,-.038),A(-3.644,4.131)],.108,bark,M.bark,6);
      rod(m,[A(-3.635,7.292),A(-2.886,9.983),A(-1.339,11.336)],.132,bark,M.plank,6);
      rod(m,[A(-5.283,11.32),A(.21,11.32)],.194,cedar,M.plank,6);
      for(const h of [.2,1.24,4.13,8.779,10.91]){
        const x=-3.771+.259*h/11.32;
        rod(m,[A(x,h-.132),A(x,h+.134)],.254,h===4.13?iron:'#8b683a',M.metal,7);
        m.ball(...A(x+.246,h),.038,.093,'#795d47',M.metal,3,5);
      }
      const lamp=dockLamp(y>0?1:-1);
      rod(m,[A(-3.634,5.717),V(lamp,0,0,1.01),V(lamp,0,0,.49)],.054,iron,M.metal,6);
      lantern(m,lamp,.256);
    }
  }
  function reel(m,f){
    const n=20,a0=runs[0].rise*f/(K*.746),brass='#735947';
    const Q=(a,r,x)=>quay(x,cos(a)*r,5.122+K*r*sin(a));
    for(let j=0;j<n;j++){
      const a=a0+j*TAU/n,b=a0+(j+1)*TAU/n;
      for(const [lo,hi,r,c,mat] of [[-4.722,-4.681,.839,bark,M.bark],
        [-4.681,-4.484,.745,j%2?'#957348':'#a67e4e',M.cloth],[-4.484,-4.393,.887,cedar,M.plank]]){
        m.quad(Q(a,r,lo),Q(b,r,lo),Q(b,r,hi),Q(a,r,hi),c,mat);
      }
      m.quad(Q(a,.837,-4.393),Q(b,.837,-4.393),Q(b,.887,-4.393),Q(a,.887,-4.393),brass,M.metal);
      m.quad(Q(a,.691,-4.393),Q(b,.691,-4.393),Q(b,.837,-4.393),Q(a,.837,-4.393),bark,M.plank);
      if(j%2!==0)continue;
      rod(m,[Q(a,.069,-4.476),Q(a,.757,-4.476)],.07,'#b38254',M.plank,5);
      m.ball(...Q(a,.754,-4.389),.041,.094,j%4?iron:brass,M.metal,3,5);
    }
    rod(m,[quay(-4.436,0,5.122),quay(-4.332,0,5.122)],.239,pinCopper,M.metal,8);
  }
  // 管顶、落脚高度和通行宽度取自同一路线的相邻站点，转角向内收出身体余量。
  function neckPoint(x,y){
    let best=-1e5,near=1e5,z=-33.5,roof=-20,run=0;
    for(let i=1;i<throat.length;i++){
      const a=throat[i-1],b=throat[i],dx=b[0]-a[0],dy=b[1]-a[1];
      const t=clamp(((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy));
      const d=hypot(x-a[0]-dx*t,y-a[1]-dy*t);
      best=max(best,mix(a[3],b[3],t)-d);
      if(d>=near)continue;
      near=d;z=mix(a[2],b[2],t);roof=z+11.;run=i-1+t;
    }
    const end=throat.at(-1),r=hypot(x-end[0],y-end[1]);
    if(r<4.294){
      best=max(best,4.137-r);z=mix(end[2],z,ease(2.64,4.326,r));roof=z+11.744;
    }
    return {edge:best,z,roof,run,strip:(run-2)*divisions/width};
  }
  // 井壁滴水处的层孔菌。每一扇从真实崖棱长出，菌盖沿树根状菌柄叠生，
  // 外缘留一道细亮的生长带。靠热层的盖面逐渐干燥，青灰的盐霜转为铜褐。
  function bracket(m,q,angle,seed,f,size){
    const warm=ease(.312,.938,f);
    const hold=tint('#384352','#68483c',warm);
    const face=tint('#4b6b73','#95583c',warm);
    const rim=tint('#81bec2','#e3a467',warm);
    const edge=tint(rim,'#f6dfae',.236+.268*rnd(seed,41));
    const n=2+floor(2.271*rnd(seed,894)),sway=m.sway;
    let heel=q;
    rocklet(m,q,.628*size,.736*size,angle,seed,hold,true);
    for(let j=0;j<n;j++){
      const lean=(j/(n-1)-.5)*1.369+.628*(rnd(seed,j)-.5);
      const turn=angle+lean,reach=size*(.579+.547*rnd(seed+17,j));
      const F=at(q,turn),z=reach*(.376-.934*j+.268*cos(seed));
      const belly=F(.554*reach,0,z-reach*.327);
      const crown=F(.472*reach,0,z+reach*.498);
      const width=.692+.346*rnd(j,seed),fold=.277*sin(j+seed);
      const cover=tone(face,.837+.431*rnd(70+j,seed));
      let last;
      const cuts=reach<.726?6:9;
      for(let k=0;k<=cuts;k++){
        const theta=3.722*(k/cuts-.5),x=cos(theta),y=sin(theta);
        const u=.842*reach*x,v=width*reach*y;
        const dip=reach*(.096*sin(8.717*theta+seed)-.147*x+fold*y);
        const ring=F(.462*reach+u,v,z+dip);
        const lower=F(.462*reach+u*.977,v*.977,z+dip-.164*reach);
        const blush=blend(crown,ring,.786);
        blush[2]+=.071*reach;
        const normR=norm(cos(turn+theta)*.751,sin(turn+theta)*.751,1);
        if(last){
          m.sway=sway;
          const zenith=[0,0,1];
          m.triN(crown,last.blush,blush,zenith,last.n,normR,hold,cover,cover,M.flat);
          m.quad(last.blush,last.ring,ring,blush,tint(cover,rim,.477),M.flat);
          m.tri(belly,lower,last.lower,tone(cover,k%2?.779:.921),M.flat);
          m.sway=-993;
          m.quad(last.lower,lower,ring,last.ring,tone(edge,.82+.149*x),M.flat);
        }
        if(!k||k===cuts){
          // 盖缘一直收回井壁。暗部也用实体收边，随钟舱从下方向上看时不漏天光。
          m.sway=sway;
          m.tri(q,belly,lower,hold,M.moss);
          m.tri(q,lower,ring,hold,M.moss);
          m.tri(q,ring,blush,cover,M.moss);
          m.tri(q,blush,crown,cover,M.moss);
        }
        last={ring,lower,blush,n:normR};
      }
      m.sway=sway;
      // 背光看向伞盖底面也能见到贴岩的菌根和相互叠压的菌柄。
      const stem=F(.229*reach,0,z+reach*.12);
      rod(m,[heel,stem,belly],.144*reach,tint(hold,face,.264),M.moss,4,.181*reach);
      heel=stem;
    }
    m.sway=sway;
  }
  // 用地层本身塑出水蚀石帘。渗出的矿物向下流，停滴处结成弯叶和短柱。
  // 井壁从上到下共享顶点。石帘和背景之间没有分段拼接的凸板。
  function travertine(m,rows){
    const H=(rows.length-1)*4,W=rows[0].length*3;
    const wall=[];
    for(let j=0;j<=H;j++){
      const row=[],h=min(floor(j/4),rows.length-2),v=j*.25-h;
      const fall=j/H,fade=ease(.041,.183,fall)*(1-ease(.907,.997,fall));
      const heat=ease(.339,.817,fall);
      const calcite=tint('#80a9a9','#d49464',heat),salt=tint('#acc5b9','#e5b875',heat);
      for(let i=0;i<W;i++){
        const x=floor(i/3),y=(x+1)%rows[0].length,s=(i%3)/3;
        const a=rows[h][x],b=rows[h][y],c=rows[h+1][x],d=rows[h+1][y];
        const p=blend(blend(a,b,s),blend(c,d,s),v);
        const theta=TAU*i/W,angle=theta+PI+.021*sin(3.341*h+theta);
        const trail=theta+.031*sin(.157*j+.991*sin(9*theta))+.017*cos(.257*j);
        const field=.589*cos(5*trail)+.236*cos(13*trail+1.763)+.347*sin(3*trail+.138*j);
        const flow=fade*ease(.029,.854,field+.219*sin(.182*j+.41*cos(7*trail)));
        const fluting=.5+.5*cos(28*trail+.237*sin(j*.37)+.797*cos(7*trail));
        const curl=.5+.5*sin(.82*j+.853*cos(8*trail)+2.193*sin(3*theta));
        const crust=flow*(.178+.457*fluting+.316*curl*curl+.109*rnd(i,j));
        const q=V(p,angle,.691*crust);
        const g=tint(tint(a.c,b.c,s),tint(c.c,d.c,s),v);
        q.c=tint(tint(g,calcite,.671*flow),salt,clamp((crust-.374)*1.128));
        q.relief=crust;
        q.angle=angle;
        if(i%3===0&&j%4===0&&rows[j/4][x].bracket){
          const {seed,size}=rows[j/4][x].bracket;
          bracket(m,q,angle,seed,fall,size);
        }
        row.push(q);
      }
      wall.push(row);
    }
    for(let j=0;j<=H;j++)for(let i=0;i<W;i++){
      const l=wall[j][(i+W-1)%W],h=wall[j][(i+1)%W],u=wall[max(0,j-1)][i],v=wall[min(H,j+1)][i];
      const X=h[0]-l[0],Y=h[1]-l[1],Z=(h[2]-l[2])/K;
      const x=v[0]-u[0],y=v[1]-u[1],z=(v[2]-u[2])/K;
      const q=wall[j][i];
      const smooth=norm(Y*z-Z*y,Z*x-X*z,X*y-Y*x);
      q.n=norm(smooth[0]+.579*cos(q.angle),smooth[1]+.579*sin(q.angle),smooth[2]);
    }
    // 在同一连续岩面上垂下小柱。把生长点周边的三角形沿等距线分成几段，
    // 从水帘宽肩过渡到滴尖，保留原有底边。从上下左右看都没有悬着的盖子。
    for(let j=4;j<H-3;j++)for(let i=0;i<W;i++){
      const q=wall[j][i],wet=q.relief,id=i+j*W;
      if(wet<.509)continue;
      const l=(i+W-1)%W,r=(i+1)%W;
      if(wet<=max(wall[j][l].relief,wall[j][r].relief,wall[j-1][l].relief,wall[j-1][i].relief,
                  wall[j-1][r].relief,wall[j+1][l].relief,wall[j+1][i].relief,wall[j+1][r].relief))continue;
      const length=(.329+1.198*rnd(13,id))*(.543+.486*wet);
      const axis=q.angle+.268*(rnd(872,id)-.5);
      const tip=V(q,axis,.123+.131*rnd(id,74),-length);
      tip.c=tint(q.c,tint('#98b9b0','#dda568',ease(.294,.762,j/H)),.426);
      tip.n=norm(cos(axis),sin(axis),-1.531);
      q.flow={length,axis,tip};
    }
    const triangle=(a,b,c)=>m.triN(a,b,c,a.n,b.n,c.n,a.c,b.c,c.c,M.rock);
    function wedge(p,x,y){
      const {tip,length,axis}=p.flow;
      function along(q,d,t,reach){
        const b=V(blend(p,q,d),axis,reach,-length*t);
        const u=norm(q[0]-p[0],q[1]-p[1],(q[2]-p[2])/K);
        b.n=norm(.522*cos(axis)+.467*u[0]+.551*p.n[0],.522*sin(axis)+.467*u[1]+.551*p.n[1],
          t*.853-.322+.71*u[2]+.13*p.n[2]);
        b.c=tint(tint(p.c,q.c,d),tip.c,.721*t);
        return b;
      }
      const a=along(x,.593,.084,.093),b=along(y,.593,.084,.093);
      const g=along(x,.241,.418,.196),h=along(y,.241,.418,.196);
      triangle(a,x,y);triangle(a,y,b);
      triangle(g,a,b);triangle(g,b,h);
      triangle(tip,g,h);
    }
    function face(a,b,c){
      if(a.flow)wedge(a,b,c);
      else if(b.flow)wedge(b,c,a);
      else if(c.flow)wedge(c,a,b);
      else triangle(a,b,c);
    }
    for(let j=1;j<=H;j++)for(let i=0;i<W;i++){
      const k=(i+1)%W;
      const a=wall[j-1][i],b=wall[j-1][k],c=wall[j][i],d=wall[j][k];
      face(a,c,d);face(a,d,b);
    }
  }
  function shaft(m,r,k,lipOnly=false){
    const bell=k===3,p=r.from,b=r.to,N=36,H=bell?22:17;
    const span=p[2]-b[2];
    const topZ=p[2]-.36,baseZ=b[2]+18.145;
    let prev;const bands=[];
    // 顶部半径自然扩成滴水的井室，最下端接在下一层的拱顶外侧。
    for(let i=lipOnly?H:0;i<=H;i++){
      const t=i/H,z=mix(topZ,baseZ,t);
      const row=Array.from({length:N},(_,j)=>{
        const a=j*TAU/N,turn=a+.021*sin(3.341*i+a);
        const shape=sin(a*3+t*5.946)+.674*cos(a*7.-t*14.7)+.241*sin(j*15.37+t);
        const scale=bell?1.276:1.878;
        const swell=mix(5.725,9.774,ease(.014,.27,t))+scale*shape*ease(.02,.34,t)+
          sin(t*PI*2)*1.121+ease(.642,1,t)*2.272;
        // 潜钟在星潮窟下方先过一段宽井室，再沿水蚀收拢成缺口，洞口不是两张相交的岩片。
        const band=bell?ease(.193,.517,t)*(1-ease(.844,.997,t)):0;
        const radius=mix(swell,5.696+.309*shape,band)-2.637*(bell?ease(.857,1,t):0);
        const q=[p[0]+radius*cos(turn),p[1]+radius*sin(turn),z+.738*sin(6.*a+12.*t)];
        const seed=37*i+j,grain=rnd(seed,563);
        const warm=ease(.31,.91,t+.037*sin(j*.867+i*.622));
        const stone=bell?tint('#495c70','#80544b',warm):tint('#655246','#776a59',ease(.45,.9,t));
        q.angle=turn+PI;
        q.c=tone(stone,.851+.166*cos(i*.822+j*.715)+.133*rnd(i,j));
        q.n=norm(-cos(turn)+.206*cos(i*1.76+j*.638),-sin(turn)+.163*sin(i*1.263+j*.883),.337*cos(t*9.77+a*3.31));
        q.grain=grain;
        if(i>1&&i<H-2&&grain<.087+.053*cos(.491*j+1.341*i)){
          const inward=turn+PI,size=(.643+.841*rnd(seed+17,68))*(1-.277*band);
          if(bell)q.bracket={seed,size};
          else{
            // 蕨根压在石缝里。护土的小石与根须围住同一个发芽点。
            const root=V(q,inward,.193*size,-.097);
            rocklet(m,q,.449*size,.613*size,inward,seed,'#475044',true);
            rod(m,[V(q,turn,.187),q,root],.068,'#47382c',M.bark,4,.081);
            P.BOTANY.thicket(m,root,.688+1.126*size,seed,hex('#324c45'),hex('#96a36a'),7,1.486+.739*rnd(i,j));
          }
        }
        return q;
      });
      if(bell)bands.push(row);
      else if(prev)for(let j=0;j<N;j++){
        const u=(j+1)%N,x=prev[j],y=row[j],v=row[u],w0=prev[u];
        m.triN(x,y,v,x.n,y.n,v.n,x.c,y.c,v.c,M.rock);
        m.triN(x,v,w0,x.n,v.n,w0.n,x.c,v.c,w0.c,M.rock);
      }
      prev=row;
    }
    if(bell){
      if(!lipOnly)travertine(m,bands);
      // 井喉在琥珀庭拱顶最窄处内收，出井口向外翻卷后继续长回真正的拱顶。
      // 此处下方要能抬头仰望，不能从这一面看见井壁和顶层之间的细缝。
      const anchorage=prev.map((q,j)=>{
        const a=q.angle-PI,r=max(hypot(p[0]-q[0],p[1]-q[1])+.849,9.954+.558*sin(5*a+2.569)+1.073*cos(3*a+.781));
        const x=p[0]+r*cos(a),y=p[1]+r*sin(a);
        const z=b[2]+20.291+1.286*sin(7*a)+1.569*sin(3*a);
        return [[x,y,z],[x+.91*cos(a),y+.91*sin(a),b[2]+53]];
      });
      for(let j=0;j<N;j++){
        const i=(j+1)%N,x=prev[j],y=prev[i],[a,u]=anchorage[j],[b,v]=anchorage[i];
        const n=norm(cos(x.angle),sin(x.angle),-1.149),l=norm(cos(y.angle),sin(y.angle),-1.149);
        const s=norm(-n[0],-n[1],-.326),t=norm(-l[0],-l[1],-.326);
        m.triN(x,a,b,n,s,t,x.c,x.c,y.c,M.rock);
        m.triN(x,b,y,n,t,l,x.c,y.c,y.c,M.rock);
        m.triN(a,u,v,s,s,t,x.c,x.c,y.c,M.rock);
        m.triN(a,v,b,s,t,t,x.c,y.c,y.c,M.rock);
      }
    }
    if(lipOnly)return;
    // 铜承边垫在活动踏缘下方。上下两端都留很小的伸缩缝，缝下也有实面。
    for(const hub of [p,b]){
      const z=bell&&hub===p?.237:-.094;
      for(let i=0;i<48;i++){
        const a=i*TAU/48,c=(i+1)*TAU/48;
        m.quad(V(hub,a,2.186,z),V(hub,a,2.263,z),V(hub,c,2.263,z),V(hub,c,2.186,z),patina,M.metal);
      }
    }
    for(let j=0;j<2;j++){
      const s=j?1:-1;
      const beam=[p[0],p[1]+s*D.hoop.guide,p[2]+12.697];
      rod(m,[[p[0],p[1]+s*D.hoop.guide,b[2]-.412],beam],.077,iron,M.metal,6);
      for(let i=0;i<8;i++){
        // 井口的灯挂到人头以上，膝前不伸出横杆。深处的灯仍沿绳索每八分之一程布置。
        const q=[p[0],p[1]+s*D.hoop.guide,p[2]-span*i*.125+(i===0?9.846:1.2)];
        rod(m,[V(q,s*PI/2,.081),V(q,s*PI/2,.574)],.067,patina,M.metal,4);
        if(i%2!==j)lantern(m,V(q,s*PI/2,.507,-.3),.17,bell?'#9cd7d1':'#e2bf72');
      }
    }
    rod(m,[[p[0],p[1]-4.217,p[2]+12.723],[p[0],p[1]+4.217,p[2]+12.723]],.223,cedar,M.bark,7);
    const q=[p[0],p[1],p[2]+11.849];
    rod(m,[V(q,PI/2,.663),V(q,-PI/2,.663)],.388,iron,M.metal,7);
    for(const s of [-1,1])rod(m,[V(q,PI/2,.692*s),V(q,PI/2,.72*s)],.616,s>0?'#665448':'#584b43',M.metal,7);
  }
  // 舱身泊在岸外。两端平缆前后留一小段交接，先走上栈桥再乘船。
  const dock=k=>k===1?4.786:5.414;
  function vessel(k,f){
    const r=runs[k];if(r.deep)return f;
    const d=min(f,1-f)*r.len,p=dock(k),a=.226;
    const x=d<=p-a?p:d>=p+a?d:p+(d-p+a)**2/(4*a);
    return f>.5?1-x/r.len:x/r.len;
  }
  function board(m,F,x,y,r,z,w,d,c){
    const p=F(x,y-w,z),q=F(x,y+w,z),a=F(r,y-w,z),b=F(r,y+w,z);
    m.quad(p,a,b,q,c,M.plank);
    const u=F(x,y-w,z-d),v=F(x,y+w,z-d),l=F(r,y-w,z-d),h=F(r,y+w,z-d);
    for(const strip of [[p,q,v,u],[a,l,h,b],[l,u,v,h],[p,u,l,a],[q,b,h,v]])m.quad(...strip,bark,M.plank);
  }
  function landing(m,spot,k,sign){
    const raft=k===2,span=dock(k)-2.524-(raft?.658:1.809);
    const F=(x,y,z)=>spot(-x*sign,y,z),edge=raft?'#474e4a':'#604f43';
    // 榫底和两道退台垫到完整的岩面下方，站在船上低头也能看见潮痕和吃力的支架。
    for(let i=-5;i<=5;i++){
      const y=i*1.147,d=.076*rnd(i,k)-.145,z=.411*sin(i*.594)-2.43;
      const c=tone(edge,.898+.176*rnd(i,522));
      for(const [lo,hi,off]of [[-6.71,z,-.06],[z,.018,0]]){
        const a=F(d+off,y-.594,lo),b=F(d+off,y+.594,lo),u=F(d+off,y-.594,hi),v=F(d+off,y+.594,hi);
        m.quad(a,u,v,b,lo<-6?tone(c,.816):c,M.rock);
        m.quad(u,F(d-.251,y-.594,hi),F(d-.251,y+.594,hi),v,c,M.rock);
        m.quad(a,F(d-.251,y-.594,lo),F(d-.251,y-.594,hi),u,c,M.rock);
        m.quad(v,F(d-.251,y+.594,hi),F(d-.251,y+.594,lo),b,c,M.rock);
      }
    }
    for(const side of [-1,1]){
      const y=side*1.006;
      rod(m,[F(-.472,y,-.278),F(span-.134,y,-.278)],.081,cedar,M.bark,6);
      rod(m,[F(-.344,y,-1.452),F(span*.638,y,-.278)],.092,bark,M.bark,5);
      const end=F(-.214,side*2.111,1.851);
      rod(m,[F(-.214,side*2.111,-3.784),end],.151,cedar,M.bark,7);
      for(let j=0;j<3;j++){
        const h=end[2]-j*.184-.379;
        m.cyl(end[0],end[1],h,h+.108,.173,.173,cord,M.cloth,6);
      }
      rod(m,[F(-.214,side*2.111,1.267),F(-.314,side*2.968,.888),F(-.297,side*4.409,1.617)],.047,cord);
      rod(m,[F(-.297,side*4.409,-1.412),F(-.297,side*4.409,1.888)],.122,bark,M.bark,6);
    }
    const n=raft?10:4;
    for(let j=0;j<n;j++){
      const x=mix(-.297,span,j/n),u=mix(-.297,span,(j+1)/n)-.003;
      board(m,F,x,0,u,.019,1.153,.199,tint('#85573f','#b08552',.123+.754*rnd(72,j)));
      if(j===0||j===n-1)for(const y of [-.976,.976])m.cyl(...F((x+u)*.5,y,.016),F(0,0,.051)[2],.049,.049,patina,M.metal,5);
    }
  }
  const beam=k=>k===1?19.813:13.38;
  const gauge=k=>k===1?.073:.054;
  const spans=k=>k===1?34:42;
  const anchors={1:[1,17,33],2:[1,7,18,29,41]};
  const sheave=(k,f)=>{
    const r=runs[k],dx=.00042,dy=(cab(k,f+dx).z-cab(k,f-dx).z)/K;
    return atan2(dy,dx*2*r.len);
  };
  // 两端都留到台内一段。中点弯曲处和两段缓坡细分，钢索与绳轮使用同一条线路。
  function wires(m,k,r,angle){
    const h=beam(k),n=k===1?148:100,pad=.917/r.len,radius=gauge(k);
    const path=[-pad,...Array.from({length:n+1},(_,i)=>i/n),1+pad].map(f=>{
      const base=cab(k,f);return [base.u,base.v,base.z+h];
    });
    rod(m,path,radius,iron,M.metal,7);
    for(const end of [-1,1]){
      const post=at(pt(cab(k,end<0?-pad:1+pad)),angle);
      // 两端岩顶不等高。承力件从索头一直打进拱顶，压住锚座的是分层铜领与木楔。
      const soffit=(k===1?[27.81,24.97]:[25.303,26.52])[end<0?0:1];
      rod(m,[post(0,0,h),post(0,0,h+1.316),post(0,0,soffit+.689)],.136,iron,M.metal,5);
      const band=(z,t,d,e,c)=>m.cyl(...post(0,0,soffit+z),post(0,0,soffit+t)[2],d,e,c,M.metal,7);
      band(-1.489,-1.192,.186,.269,'#5c6058');
      band(-1.206,-.395,.264,.433,patina);
      band(-.416,.598,.689,.597,iron);
      for(const side of [-1,1]){
        rod(m,[post(0,side*.727,h+.633),post(0,0,h+2.042)],.078,bark,M.bark,4);
      }
      rod(m,[post(0,-.869,h+.601),post(0,.869,h+.601)],.226,cedar,M.bark,7);
      rod(m,[post(0,-.297,h),post(0,.297,h)],.219,patina,M.metal,6);
    }
  }
  function railArch(m,spot,k,f,drop){
    const water=k===2,y=water?4.123:4.749,wire=beam(k),high=wire+3.795;
    for(const side of [-1,1]){
      const head=side*y,foot=head+side*.264,p=spot(0,head,high+.326);
      const height=-drop-1.897;
      rod(m,[spot(0,foot,height),p],.228,cedar,M.bark,7);
      const upright=h=>mix(foot,head,(h-height)/(high+.326-height));
      rod(m,[spot(0,upright(high-4.915),high-4.915),spot(0,side*1.264,high)],.152,bark,M.bark,6);
      const cap=high-1.178;
      for(const h of [cap,cap-.343,cap-.687]){
        const t=spot(0,upright(h),h);
        m.cyl(...t,t[2]+.182,.284,.284,cord,M.cloth,7);
      }
      const hook=water?side*3.456:side*4.298,z=water?7.027:8.118;
      const shelf=z+2.173;
      rod(m,[spot(0,upright(shelf),shelf),spot(0,hook-side*.144,shelf)],.108,bark,M.bark,5);
      rod(m,[spot(0,upright(shelf+.963),shelf+.963),spot(0,hook,shelf)],.064,patina,M.metal,5);
      rod(m,[spot(0,hook,shelf),spot(0,hook,z+.766)],.037,iron,M.metal,4);
      lantern(m,spot(0,hook,z),.334,water?'#bdd19d':'#ebc277');
    }
    rod(m,[spot(0,-y-.369,high),spot(0,y+.369,high)],.217,bark,M.bark,7);
    // 受力的下托从左边绕至索下，右侧留给移动吊架。托座按该点的缆绳切向倾斜。
    const d=sheave(k,f),gap=gauge(k)+.044;
    const cradle=y=>spot(gap*sin(d),y,wire-gap*K*cos(d));
    rod(m,[spot(0,-.612,high),spot(0,-.612,wire+.144),cradle(-.548),cradle(.083)],.068,iron,M.metal,6);
    rod(m,[spot(0,-.466,high),spot(0,-.769,high)],.267,patina,M.metal,6);
  }
  function roller(m,spot,k,f){
    const wire=beam(k),a=sheave(k,f),r=k===1?.258:.19;
    const offset=r+gauge(k)*.937,x=-sin(a)*offset,z=wire+K*cos(a)*offset;
    const boss=y=>spot(x,y,z);
    rod(m,[boss(-.114),boss(.114)],r,iron,M.metal,14);
    rod(m,[boss(-.166),boss(.364)],r*.381,patina,M.metal,8);
    const tether=spot(0,0,wire-1.916);
    rod(m,[boss(.338),spot(0,.338,wire-.866),tether],.071,patina,M.metal,6);
    // 可辨识的一根轮缘铜钉，滚动方向跟随沿绳路程，不在停车时自转。
    const step=runs[k].metres/D.scale*f/r;
    const mark=y=>spot(x+cos(step)*r*.671,y,z+K*sin(step)*r*.671);
    rod(m,[mark(.107),mark(.133)],r*.143,pinCopper,M.metal,4);
    return tether;
  }
  // 水道保留筏身的纵倾，脚下短板用双耳轴水平承重。整排木料沿同一刚体转动。
  function raftDeck(m,spot,r,f){
    const d=2.521/r.len,fall=(cab(2,f+d).z-cab(2,f-d).z)*ease(0,3.091,min(f,1-f)*r.len-dock(2));
    const a=atan2(fall,5.042*K),c=cos(a),s=sin(a),height=1.491;
    const at=(x,y,z)=>spot(c*x-s*z/K,y,x*s*K+c*z-height);
    for(const y of [-.821,.821]){
      rod(m,[at(-.026,y,-.262),at(-.026,y,.655)],.132,cedar,M.bark,6);
      rod(m,[spot(0,y,-height+.319),spot(0,y,-.234)],.109,patina,M.metal,6);
      rod(m,[spot(-.61,y,-.361),spot(.61,y,-.361)],.071,bark,M.bark,4);
    }
    rod(m,[spot(0,-.998,-height+.336),spot(0,.998,-height+.336)],.116,iron,M.metal,6);
    for(let i=0;i<5;i++){
      const x=(i-2)*.261;
      board(m,spot,x-.131,0,x+.131,.009,1.084,.214,i%2?cedar:'#a57943');
    }
    return at;
  }
  function viewSafe(k,f,h,x,y,z){
    // x、y、z 为玩家到机位的位移。桥架附近收肩，离开桥架后自然放开，到达前不推镜头进站台。
    const r=runs[k],a=x*r.tx+y*r.ty,b=abs(y*r.tx-x*r.ty),run=f*r.len+a,water=k===2;
    const distance=min(run,r.len-run),t=clamp((run-2.524)/(r.len-5.048));
    const n=spans(k),s=ease(0,.139,t)*ease(1,.842,t);
    let w=3.987+2.58*s*ease(.056,.193,min(t,1-t));
    const step=(r.len-5.048)/n;
    for(const i of anchors[k]){
      const gap=abs(run-2.524-i*step);
      if(gap<2.323)w=min(w,(water?2.612:3.539)+4.08*ease(.763,2.323,gap));
    }
    const berth=abs(run-r.len*vessel(k,f));
    if(b>w||!water&&berth<2.658&&b<4.18&&z>8.774)return false;
    if(!water&&berth<2.28){
      if(b>1.138&&b<2.025&&z<2.966)return false;
      const step=clamp((z-1.979)/9.251);
      if(hypot(berth-mix(1.41,.704,step),b-mix(1.621,1.256,step))<.416)return false;
    }
    // 俯看时视线容易沿牵引绳擦入索结。最后一段绳位于船身外侧，护住机位前的近裁范围。
    if(water&&berth<.507&&z>6.639){
      const end=1.777*(1-ease(8.754,11.501,z));
      if(abs(b-end)<.422)return false;
    }
    const deck=cab(k,clamp(run/r.len)).z-h;
    if(z>deck+beam(k)-2.621)return false;
    if(distance<2.891&&abs(distance-2.31)<.621&&b>1.576&&z<deck+2.483)return false;
    if(distance<(water?5.263:3.767))return z>deck+.935;
    return water?z>deck+(b>3.277?2.609:-.437):z>deck-3.517-29.372*s;
  }
  // 雨冠林的石罅向下开成一座背风谷。四围沿破口实边续接，回程能看到同一条低鞍和松梢。
  function windVale(m,r,open){
    if(!open.length)return;
    const g=open.at(-1),h=open[0],middle=cab(1,.5);
    const contour=[...open.map(row=>row[3]),g[4],...open.slice().reverse().map(row=>row[5]),h[4]];
    const rim=[];
    for(let j=0;j<contour.length;j++){
      const a=contour[j],b=contour[(j+1)%contour.length];
      const count=Math.ceil(hypot(b[0]-a[0],b[1]-a[1])/2.733);
      for(let k=0;k<count;k++)rim.push(k?a.map((x,l)=>mix(x,b[l],k/count)):a);
    }
    function pine(p,i,height,elder){
      const lean=-.604+.637*sin(i*4.236),spread=.7+.453*rnd(853,i);
      const lateral=height*(elder?.11:.049),offset=i*.537;
      const trunk=t=>V(p,lean+.283*sin(t*3.664+offset),lateral*t*t,height*t);
      rod(m,[trunk(-.097),trunk(.044),trunk(.493),trunk(.957)],height*.0213,'#58483b',M.bark,4,height*.0049);
      const evergreen=tint('#2d4846','#5a6e4c',rnd(261,i));
      const whorls=elder?5:4,ns=elder?8:6;
      for(let j=0;j<whorls;j++){
        const age=j/(whorls-1),length=spread*height*(.124-.057*age),t=.198+age*.641+.029*cos(i+j*2.91);
        const core=trunk(t),high=trunk(t+.142+.076*(1.-age)),pit=trunk(t-.053);
        const hue=tone(evergreen,.891+.228*age);
        const bough=Array.from({length:ns},(_,k)=>{
          const a=k*TAU/ns+j*2.671+offset;
          const room=.773+.245*cos(lean-a)+.142*sin(3.21*j+a);
          const feather=rnd(k+i,j*17);
          const tip=V(core,a,length*room*((k%2?.729:1.038)+feather*.168),height*(.066*feather-.081-.019*cos(a)));
          return {tip,c:tone(hue,.891+.258*feather)};
        });
        for(let k=0;k<ns;k++){
          const a=bough[k],b=bough[(k+1)%ns];
          m.tri(high,a.tip,b.tip,k%3===0?hue:b.c,M.moss);
          m.tri(pit,b.tip,a.tip,tone(a.c,.711),M.moss);
        }
      }
    }
    const n=rim.length;
    const rounded=(q,t)=>q.map((p,i)=>{
      const a=q[(i+n-1)%n],b=q[(i+1)%n];
      return p.map((x,j)=>mix(x,.5*(a[j]+b[j]),t));
    });
    const guide=rounded(rounded(rounded(rim,.68),.68),.502);
    const ridge=rim.map((base,i)=>{
      const p=guide[i],x=p[0]-middle.u,y=p[1]-middle.v,u=x*r.tx+y*r.ty,v=y*r.tx-x*r.ty;
      const angle=atan2(y,x),len=hypot(x,y),s=atan2(v,u);
      const summit=(h,w)=>Math.exp(-((s-h)**2)/(w*w));
      const hum=.5+.21*sin(.217*i)+.284*cos(.589*i+.27);
      const saddle=ease(.21,.99,abs(s-.087));
      const crest=max(p[2]+22.817,r.from[2]-17.31+67.62*saddle+31.614*summit(-.31,.26)+
        47.731*summit(.63,.30)+5.7*sin(i*.83)+5.482*sin(.273*i)+4.345*rnd(i,27));
      const point=(d,o,t,dz,w=1)=>{
        const stretch=d*(1.-.526*ease(.294,.837,-y/len))*(.984+.129*cos(3.47*angle)+.048*sin(9.453*angle));
        return [mix(base[0],p[0],w)+x*stretch/len-y*o/len,mix(base[1],p[1],w)+y*stretch/len+x*o/len,
          mix(mix(base[2],p[2],w),crest,t)+dz];
      };
      const k=.62*sin(6.*angle)+.547*cos(10.*angle),b=.983*rnd(882,i);
      return [base,point(.387,.107,.028,.824,.184),point(2.612,.41,.036,1.437*b,.663),
        point(3.493+1.162*k,.38,.162+.066*hum,.677*b),point(5.821+1.673*k,.33,.196+.065*hum,1.393*b),
        point(6.174+1.91*k,.44,.262+.065*hum,1.732*b),point(9.273+2.663*k,.484,.304+.066*hum,1.026*b),
        point(10.511+3.106*k,.596,.46+.061*hum,1.967*b),point(13.718+3.443*k,.742,.547+.044*hum,1.851*b),
        point(17.636+3.116*k,1.261,.584+.061*hum,1.776*b),point(25.216+2.949*k,1.229,.828+.061*hum,1.543*b),
        point(29.173+2.336*k,1.543,.958+.017*hum,1.478*b),point(34.771+3.337*k,2.185,1,.941*b)];
    });
    // 林线和崖面共用一张网。边线来自实地切口，内壁向外退台，最远山脊由中间点补出起伏。
    const rows=ridge.flatMap((column,i)=>{
      const a=ridge[(i+n-1)%n],b=ridge[(i+1)%n],c=ridge[(i+2)%n];
      const mid=column.map((p,j)=>p.map((v,l)=>.5*(v+b[j][l])+(j?.0625:0)*(v+b[j][l]-a[j][l]-c[j][l])));
      return [column,mid];
    });
    const facet=(p,q,r)=>{
      const x=q[0]-p[0],y=q[1]-p[1],z=(q[2]-p[2])/K;
      const u=r[0]-p[0],v=r[1]-p[1],w=(r[2]-p[2])/K;
      const n=P.DEPTH_ART.normal(y*w-z*v,z*u-x*w,x*v-y*u);
      const sign=n[0]*(p[0]-middle.u)+n[1]*(p[1]-middle.v)>0?-1:1;
      return n.map(v=>v*sign);
    };
    const turf=[0,.095,.362,.02,.056,.207,.664,.021,.077,.48,.021,.27,.447];
    const data=rows.map((col,i)=>col.map((p,j)=>{
      const a=rows[(i+rows.length-1)%rows.length][j],b=rows[(i+1)%rows.length][j];
      const c=col[max(j-1,0)],e=col[min(j+1,col.length-1)];
      const normal=facet(a,b,e.map((x,k)=>a[k]+x-c[k]));
      const variegated=.486+.342*sin(i*.177+j*.427)+.202*cos(i*.119-j);
      const color=tint('#5c4d46','#80705f',.293+.473*variegated);
      const base=tint(color,'#697b79',.657*ease(4.87,12,j));
      const mat=tint(base,j<4?'#54604c':'#627959',turf[j]*clamp(.312+variegated));
      return {n:normal,p,c:tone(mat,.89+.12*rnd(i,j)+.143*sin(j*.873+i*.191))};
    }));
    for(let i=0;i<data.length;i++){
      const a=data[i],b=data[(i+1)%data.length];
      for(let j=0;j<a.length-1;j++){
        const A=a[j],B=a[j+1],C=b[j+1],E=b[j];
        m.triN(A.p,B.p,C.p,A.n,B.n,C.n,A.c,B.c,C.c,M.rock);
        m.triN(A.p,C.p,E.p,A.n,C.n,E.n,A.c,C.c,E.c,M.rock);
        // 树基取自同一三角形内点，底边伸进石缝，根肩盖住迎风侧的碎砾。
        if((j!==5&&j!==8&&j!==11)||i%2||rnd(i,j)<.794-.094*sin(i*.324+j))continue;
        const p=A.p.map((x,k)=>x*.251+B.p[k]*.384+C.p[k]*.365);
        const scale=(j>8?11.218:8.612)*(.483+.624*rnd(21,i+j));
        const root=V(p,i,.032,.071*scale);
        for(const [U,V]of [[A,B],[B,C],[C,A]])m.tri(U.p,V.p,root,tone('#50604a',.909+.107*rnd(i,j)),M.moss);
        pine(p,i+j*12,scale,j<=8&&scale>5.701);
      }
    }
  }
  // 背阴面的石搁板。每块都插进剖面，底面回收到同一条石缝里，湿润的前端生出垂叶。
  function wetLedge(m,p,angle,w,h,i,foliage,night){
    const F=at(p,angle),back=.52+1.28*rnd(i+517,16),shear=.543*cos(i*.734);
    const toe=F(-.629*w*back,shear*w,-h*(1.189+.657*rnd(i+851,15)));
    const top=F(.193*w,.137*w,h*.521),green=.577+.233*sin(i*.396);
    const face=tint('#645846','#45585b',green);
    const cap=tint(face,night?'#517477':'#708248',foliage?.838:.318);
    const old=m.sway;
    let prev;
    for(let j=0;j<=7;j++){
      const a=(j%7)*TAU/7-.131,thin=.537+.328*rnd(j%7,i),grain=.877+.278*rnd(i,j%7);
      const x=cos(a)*w*thin*(cos(a)<0?1+back:1),y=sin(a)*w*grain*(1.015+.687*rnd(i,726)),shift=y*.464*cos(i*.792);
      const lo=F(x-.201*w,y+shear*.433*w,shift-h*.369),mid=F(x+.109*w,y*.949,shift+h*.182),hi=F(x*.76+.139*w,y*.842,shift+h*.314);
      if(prev){
        m.sway=-994;
        m.tri(toe,lo,prev.lo,tone(face,.691),M.rock);
        m.quad(prev.lo,lo,mid,prev.mid,tone(face,grain),M.rock);
        m.quad(prev.mid,mid,hi,prev.hi,tone(cap,.868*grain),M.rock);
        m.tri(prev.hi,hi,top,cap,foliage?M.moss:M.rock);
      }
      prev={lo,mid,hi};
    }
    m.sway=old;
    if(!foliage)return;
    const plant=blend(p,top,.821);
    if(!night)P.BOTANY.thicket(m,plant,.786+.719*w,i,hex('#304d45'),hex('#91975e'),3+floor(1.427*rnd(i,119)),.18+1.047*rnd(i+37,716));
    // 峡口浮雾里有羽叶和细长的水蕨。冠叶先向外探，湿重的叶背绕轴翻转并垂向溪床。
    // 叶轴与切口共用同一套风权重和深度轮廓，藤果只接在不随风飘动的孢子叶末端。
    const n=night?3:3+floor(3.164*rnd(39,i+579));
    for(let j=0;j<n;j++){
      const bearing=angle+(j/(n-1)-.5)*(1.844+.773*rnd(i,9))+.44*sin(i)+.149*cos(j*1.681);
      const drift=.062+.278*cos(i*.376+j*.771);
      const a=bearing+.692*drift,len=w*(.731+.521*rnd(i,j)),drop=h*(.626+1.186*rnd(j,i))+.516;
      const bud=night&&j===1,seed=i*13+51*j,shade=rnd(117,seed);
      const form=bud?1:shade<.41?0:shade<.608?1:3;
      const lo=tint(night?'#335c5b':'#2c4939',night?'#477373':'#49654a',rnd(i,j));
      const hi=tint(night?'#72abb1':'#608353',night?'#a4b6a2':'#acb36f',rnd(j,i+814));
      const width=len*(form===3?.179+.12*shade:.365+.086*rnd(5,seed));
      const first=m.w.length,arch=drop*(1.37+.229*cos(seed))+.422*w;
      P.BOTANY.leaf(m,plant,a,len,-drop,arch,width,lo,hi,seed,form,form===0||bud?3:2,bud?0:3);
      if(bud){
        // 用叶轴已提交的四个节点承托末端。真茎一直伸到岩面里，剔掉叶片时果荚仍有支撑。
        const spine=[plant];let v=0;
        for(let k=first;k<m.w.length;k++){
          const code=m.w[k],t=code>>8&255;
          if((code&255)!==128||t<=v)continue;
          spine.push(m.p.slice(3*k,3*k+3));v=t;
        }
        rod(m,spine,.049,'#476356',M.bark,4,.025);
        const end=spine.at(-1),capsule=V(end,a,.027,-.179);
        m.ball(...capsule,.115,.409,'#89aa9c',M.glow,3,5);
      }
    }
  }
  // 两岸谷底不沿缆绳的坡度铺出一道斜墙。泉水从上口右侧岩罅跌下，穿过数道缓台，
  // 到下口前收进碎石洼地。横截面两端复用真实切口，露出的石层和台上的植物共用锚点。
  function ravineRow(m,spot,row,w,t,i,angle,drop,prev){
    const terrace=ease(.02,.199,t)*ease(.953,.815,t),mask=ease(0,.124,t)*ease(1,.839,t);
    const flow=ease(.03,.126,t)*ease(.779,.662,t);
    const pool=.487+.242*sin(t*21.67)+.277*sin(16.14*t+.845);
    const axis=mask*(3.814*cos(t*7.901)-1.527*sin(t*28.867));
    const wide=(1.419+3.173*pool+.642*cos(t*61.71))*flow;
    const wet=-drop+2.874;
    const levels=[[.132,.915],[.193,.888],[.207,.775],[.361,.813],[.436,.686],[.483,.674],[.514,.759],
      [.676,.581],[.697,.488],[.842,.447],[.871,.331],[.922,.182],[.952,.141],[.978,.072],[1,0]];
    const bank=side=>{
      const edge=side<0?0:8,head=row[edge===0?1:7],margin=row[edge];
      const start=5.422,bank=axis+side*(wide+2.017);
      const col=[head];
      for(let j=0;j<levels.length;j++){
        const [l,d]=levels[j],v=sin(t*12.7+j*.547+side)+.547*cos(j*1.164-t*27.89+side)+.253*sin(t*61.216);
        const grain=.718+rnd(i+201*side,j)*.714,rare=.169*sin(i*.918+side);
        const line=bank+d*(w*side-bank)+side*(v*1.876*min(1,d*5)+.175*grain+.37*sin(i));
        const z=mix(start,wet,l)+(1.26*v+rare+.451*grain)*min(1,d*4.7);
        const maxDepth=min(z,3.12-drop*.158-side*.438);
        const p=spot((.438*sin(2.262*j+side)+.314*cos(1.739*j+i))*min(1,d*2.41),line,abs(line)<7.174?maxDepth:z);
        const anchor=blend(head,margin,l);
        const b=blend(anchor,p,mask);
        const fold=rnd(i*4+side*117,j+195);
        if(terrace>.2&&d>.134&&(abs(line)>9.381||b[2]<head[2]-30.4)&&
           (fold>.904&&j>2||t<.326&&fold>.821&&j>8)){
          const r=terrace*(1.969+1.548*rnd(i+j,6+side)),rise=r*(1.022+grain);
          const toward=angle-side*PI*(t<.342?.105:.422);
          wetLedge(m,b,toward,r,rise,41*i+j*side,true,false);
        }
        col.push(b);
      }
      col.push(blend(margin,spot(0,axis+side*(wide+.238),wet+.439),mask));
      col.push(blend(blend(margin,row[9],.62),spot(0,axis+wide*side*.681,wet-1.229),mask));
      col.push(blend(row[9],spot(0,axis,-drop),mask));
      return col;
    };
    const out=[bank(-1),bank(1)];
    if(prev){
      const old=m.sway;
      for(let j=0;j<2;j++){
        const current=out[j],last=prev[j];
        for(let l=1;l<current.length;l++){
          const flat=[3,6,9,11,13,15,16].includes(l),dust=.249*sin(l*.679+t*15.119)+.326*rnd(i,j*35+l);
          const tintRock=tint('#6f5c4e','#455256',clamp(.241+.018*l+dust));
          const patch=.39+.283*sin(t*18.71+.76*l)+.277*sin(l*.502-i*1.246);
          const hue=tint(tintRock,l<9?'#797652':'#537353',clamp(patch)*(flat?.769:.432));
          m.sway=l>11?-994:-995;
          m.quad(last[l-1],last[l],current[l],current[l-1],tone(hue,.847+.254*rnd(l+j,i)+.064*cos(t*16.451)),M.rock);
          // 沿落差纹理留出湿润、压暗的岩唇，相邻顶点直接用作老树根和石齿的落点。
          if(l>2&&l<16&&t>.04&&t<.73&&(flat||rnd(i,j*39+l)>.693)){
            const corner=blend(last[l-1],current[l],.293+.317*rnd(i,l));
            const ledge=V(corner,angle+.741*sin(t*6.3+l),.823+1.171*rnd(319*i,l),-.646);
            const tooth=V(ledge,angle,.245,-1.821-2.321*rnd(j+19*i,l));
            const a=last[l],b=current[l],c=current[l-1];
            m.tri(a,ledge,b,tone(hue,.68),M.rock);
            m.tri(ledge,c,b,tone(hue,.927),M.rock);
            m.tri(ledge,tooth,b,tone(hue,.518),M.rock);
            m.tri(ledge,a,tooth,tone(hue,.804),M.rock);
          }
        }
      }
      m.sway=old;
    }
    if(terrace>.45){
      for(const side of [-1,1]){
        const p=out[side<0?0:1][15],r=.776+rnd(i,267+side)*1.036;
        if((i-side)%3!==0)wetLedge(m,p,angle-i*.099*side,r*1.486,3.13*r,i+44*side,i%4===1,false);
      }
    }
    const ripple=[-1,-.74,-.23,.31,.89,1].map((b,j)=>spot(0,axis+max(.02,wide)*b,wet+.129*sin(18.39*t+j)));
    if(terrace>.485&&t<.46&&i%4!==0){
      const p=ripple[i%2?1:4],d=1.24+1.427*rnd(791,i);
      wetLedge(m,p,angle+.57*sin(i),d,2.598*d,77*i,i%3===1,false);
    }
    out.water=ripple;
    if(i>=2&&i<=26){
      for(let l=1;l<ripple.length;l++){
        const a=prev.water[l-1],b=prev.water[l],c=ripple[l],d=ripple[l-1];
        const hue=l===1||l===5?'#9cbdb1':'#5b9293';
        m.quad(a,d,c,b,tone(hue,.858+.219*rnd(i,l)),M.lake);
        const steep=ease(3.045,13.847,b[2]-c[2]);
        if(steep>.037){
          const front=(x,z=0)=>V(x,angle,.088+.152*steep,z);
          const u=.213+.536*rnd(i,l+266),mid=front(blend(blend(a,b,u),blend(d,c,u),.317+.284*rnd(82,i)));
          m.tri(a,mid,blend(a,b,u),l%2?'#bed8c7':'#89ada9',M.lake);
          m.tri(mid,front(blend(d,c,u+.119)),d,'#9cbbb0',M.lake);
          m.tri(mid,front(blend(d,c,u-.021)),front(blend(d,c,u+.07)),'#d6ded1',M.lake);
          // 涌出时水舌从坡面外抛，收束到同一股下游。底沿在下一级岩台碎成更白的水沫。
          const width=.188+.307*rnd(i,173*l);
          const tongue=V(mid,angle,steep*(.417+width),-.168);
          const foot=front(blend(d,c,u),.13);
          m.tri(blend(a,b,u*.63),tongue,blend(a,b,u+width*.55),'#91c4c2',M.lake);
          m.tri(blend(a,b,u*.63),foot,tongue,'#87b2ba',M.lake);
          m.tri(tongue,foot,front(blend(d,c,u+.19)),'#b4d9d4',M.lake);
          if(i===5||i===7||i===11||i===12){
            const foam=V(foot,angle,.252+.43*width,.571+1.612*rnd(i,9*l));
            m.tri(foam,d,foot,'#a0c7c7',M.lake);
            m.tri(foam,foot,front(c,.21),'#d3e6dc',M.lake);
          }
        }
        if(rnd(i,561+l)>.266+steep*.561)continue;
        const u=.18+.632*rnd(i+219,l),p=blend(a,b,u,.134),q=blend(d,c,u-.069,.14);
        m.tri(p,blend(d,c,u+.098,.119),q,steep>.52?'#d0dcce':'#9dc6be',M.lake);
      }
    }
    return out;
  }
  // 横担藏在承柱下，斜梁埋进两侧崖缝。中间让出水道和回望的视野。
  function bridgeFoot(m,spot,w){
    for(const side of [-1,1]){
      const rest=side*4.98,ledge=side*w*1.337;
      for(const x of [-.29,.29]){
        rod(m,[spot(x,side*4.38,-13.84),spot(x,ledge,-13.84)],.222,cedar,M.bark,6);
        rod(m,[spot(x,rest,-13.87),spot(x,ledge,-37.75)],.207,bark,M.bark,6);
      }
      for(let k=0;k<3;k++){
        const y=side*(4.84+k*.799);
        rod(m,[spot(-.642,y,-13.518),spot(.642,y,-13.518)],.213,cedar,M.bark,5);
      }
      const q=spot(0,rest,-14.472);
      m.cyl(...q,q[2]+1.747,.548,.376,'#766958',M.rock,7);
      for(const dz of [.735,.991])m.cyl(q[0],q[1],q[2]+dz,q[2]+dz+.137,.458,.458,patina,M.metal,7);
    }
  }
  // 水槽先砌迎水的礁石，再沿水位变化留下浅矿带与深色湿痕。护缘分段退台，
  // 旧青铜包角只用在承缆架折口，不在整条河沿排一模一样的灯或草束。
  function spillBank(m,spot,last,a,b,side,i){
    const seed=i+51*side,old=m.sway;
    const h=1.621+.09*sin(i*2.173+side)+.168*rnd(seed,44),x=.097*rnd(seed,41);
    const t=side*3.621,y=side*(3.477+x),v=side*(4.292+.123*sin(i*.78));
    const stain=sin(i*1.57+side*7)*.139+.134*rnd(i,458);
    const profile=[[3.66,-4.272],[3.619,-1.877],[3.572,-1.471+stain],[3.609,-1.29+stain],[3.604,-.612],
      [3.639,-.511],[abs(y)+.03,.237],[abs(y)+.024,h-.247],[abs(y)+.127,h],[abs(v),h-.087]];
    const base=last(0,t,1.491),top=spot(0,t,1.491);
    m.sway=-995;
    m.quad(last(0,t,-4.163),spot(0,t,-4.163),top,base,'#4e5351',M.rock);
    m.quad(base,top,b,a,'#60664e',M.rock);
    const ledge=(f,d,z)=>f(0,d*side,z),lastRow=[],nextRow=[];
    const pigments=['#314c50','#55675f','#ac9c76','#70725d','#433f3a','#665f4e','#796e5c','#9c8569','#87805f'];
    const vein=.847+.172*rnd(seed,2),seam=min(.024+.029*rnd(seed,5),.058);
    const green=.117+.482*clamp(.222+.677*sin(i*.734+side*94)+.41*rnd(seed,44));
    for(let l=0;l<profile.length;l++){
      const [d,z]=profile[l],front=ledge(last,d,z),end=ledge(spot,d,z);
      const left=blend(front,end,seam*.31),right=blend(end,front,.007);
      if(l){
        const color=tone(tint(pigments[l-1],'#738258',l>=7?green:green*.17),vein);
        m.sway=l<4?-994:-995;
        m.quad(lastRow[l-1],nextRow[l-1],right,left,color,M.rock);
      }
      lastRow.push(left);nextRow.push(right);
    }
    for(const bank of [lastRow,nextRow]){
      const p=bank[9].slice();p[2]-=1.864;
      for(let j=8;j>=5;j--)m.tri(bank[j],bank[j+1],p,'#61584b',M.rock);
    }
    const under=[lastRow[9],nextRow[9]].map(([x,y,z])=>[x,y,z-1.871]);
    m.quad(lastRow[9],nextRow[9],under[1],under[0],'#5a5543',M.rock);
    m.sway=old;
    if(anchors[2].includes(i)){
      const q=spot(0,side*4.33,1.993);
      m.cyl(q[0],q[1],q[2]-2.341,q[2],.398,.347,'#635850',M.rock,7);
      m.cyl(...q,q[2]+.278,.346,.313,patina,M.metal,7);
    }else if(green>.217&&i>2&&i<40){
      const root=blend(lastRow[9],nextRow[9],.271+.457*rnd(seed,123),-.137);
      P.BOTANY.thicket(m,root,.864+.891*rnd(seed,8),71*seed,hex('#405441'),hex('#87935d'),6,1.146);
    }
    // 涌水退入岩角的弧线，水面自身流速由共用湖面材质处理。
    if(rnd(seed,71)>.392){
      const a=last(0,side*3.556,-1.667),b=spot(0,side*3.586,-1.666);
      const edge=blend(last(0,side*(3.317-.28*rnd(seed,78)),-1.63),b,.352);
      m.tri(blend(a,b,.207),edge,blend(a,b,.879),'#94b8aa',M.lake);
    }
  }
  // 引水槽上方从湿地泥层过渡到石灰岩。分段岩齿和水蚀凹口沿实际顶面的边缘附着，
  // 立柱附近减少中央垂坠高度，避开钩绳与滑轮的连续轨迹。
  function flutes(m,last,row,i){
    const N=i<4||i>38?7:8,cut=1.822+.39*cos(i),r=runs[2];
    const gap=p=>{
      const u=p[0]-r.from[0],v=p[1]-r.from[1];
      const deck=cab(2,(u*r.tx+v*r.ty)/r.len).z;
      const sway=abs(v*r.tx-u*r.ty);
      return max(0,p[2]-deck-(sway<5.164?18.231:10.623));
    };
    let prior;
    for(let j=-N;j<=N;j++){
      const f=abs(j)/N,side=j<0?-1:1;
      const a=blend(last[4],last[4+side],f),b=blend(row[4],row[4+side],f);
      const seed=i*547+j,phase=.5+.14*sin(j*.737+i);
      const x=blend(a,b,phase-.21),y=blend(a,b,phase+.21);
      const shade=.753+.629*cos(.441*j-1.163*i)+.723*rnd(seed,17);
      const rise=(.409+.763*f)*cut*max(.28,shade)+(.469+f*2.113)*rnd(seed,9);
      x[2]-=min(.52*rise,gap(x));
      y[2]-=min(rise,gap(y));
      const hue=tint('#445458','#626a60',rnd(327,seed));
      if(prior){
        const [A,X,Y,B]=prior;
        m.quad(A,a,x,X,tone(hue,.858+.092*shade),M.rock);
        m.quad(X,x,y,Y,tone(hue,.783+.168*shade),M.rock);
        m.quad(Y,y,b,B,tone(hue,.631+.121*shade),M.rock);
      }
      prior=[a,x,y,b];
    }
  }
  function sling(m,r,k){
    const water=k===2,H=24.86,T=5.336;
    const angle=atan2(r.ty,r.tx),n=spans(k);
    wires(m,k,r,angle);
    const open=[];
    let prev,prevG,rill;
    for(let i=0;i<=n;i++){
      const t=i/n,f=mix(2.524/r.len,1.-2.524/r.len,t),q=cab(k,f);
      const spot=at(pt(q),angle),s=ease(0,.139,t)*ease(1,.842,t);
      const w=T+s*(11.861+4.076*sin(4.83*t)+1.74*sin(26.14*t));
      const spill=.274*ease(.014,.077,t)+.316*ease(.102,.172,t)+.41*ease(.205,.319,t);
      // 溪谷底部在风穗坡上方，先越过低处回绕的山路顶，再跌进下游碎石槽。
      const base=26.991-19.461*t-8.441*ease(.411,.572,t)-48.041*ease(.642,.729,t);
      const bed=mix(r.from[2]-6.31,r.to[2]+base,spill);
      const drop=water?5.374+3.451*s:mix(q.z-bed,6.31,ease(.779,1,t));
      const clearance=H+s*(24.852+sin(8.717*t)*12.543);
      // 木筏经过高岸下方。岩顶低于上层湿地的土底，走近不会仰看一片倒悬草皮。
      const h=water?mix(H,min(clearance,max(20.317,r.from[2]+8.276-q.z)),ease(0,.073,t)):clearance;
      const profile=[[-w,-drop],[-1.215*w,5.413],[ -1.062*w,h*.631],[-w,h],[0,h],[w,h],[1.067*w,h*.74],[1.128*w,6.731],[w,-drop],[0,-drop]];
      const row=profile.map(([v,z],j)=>{
        const x=v+(rnd(i,j)-.5)*s*2.673,level=z+(rnd(i+703,j)-.5)*s*4.317;
        // 引水口左上方是浅滩。侧拱向下收在泥炭底床之下，中部仍留吊钩的高度。
        const low=r.from[2]-q.z+6.637+.414*sin(.37*x);
        return spot(0,x,water&&x< -10.177&&t<.258?min(level,low):level);
      });
      if(!water&&t>.102&&t<.886){
        if(!open.length)open.push(prev);
        open.push(row);
      }
      if(prev)for(let j=0;j<row.length;j++){
        if(!water&&(j===0||j>=7||t>.102&&t<.886&&(j===3||j===4)))continue;
        if(water&&(j===3||j===4)&&(i<15||i%3===0||i>=37)){
          if(j===3)flutes(m,prev,row,i);
          continue;
        }
        const u=(j+1)%row.length;
        const dye=water?'#485760':j<5?'#785f53':'#6d645a';
        m.quad(prev[j],prev[u],row[u],row[j],tone(dye,.732+.277*rnd(i,j)),M.rock);
      }
      if(i>1&&i<n-1){
        for(const j of [1,2,6,7]){
          const turn=angle+(j<3?1:-1)*(1.46+.391*cos(i+j*6.667));
          const fold=rnd(271*i+j,73);
          if(fold<.756+.114*sin(t*17.622-.557*j))continue;
          const width=(1.85+2.327*rnd(i+423,j))*(.66+s*.34);
          const rise=width*(1.029+1.429*rnd(j+522,i));
          wetLedge(m,row[j],turn,width,rise,i*73+j,true,water&&t>.468);
        }
      }
      if(!water)rill=ravineRow(m,spot,row,w,t,i,angle,drop,rill);
      if(water){
        // 漂槽连在旧石堰上。出发和到岸的一小段放平，近岸可看清水从矮坝上溢出。
        const lip=[-3.678,-1.931,0,1.931,3.678].map(y=>spot(0,y,-1.718));
        if(prevG){
          for(let j=1;j<lip.length;j++){
            m.quad(prevG[j-1],prevG[j],lip[j],lip[j-1],j===1||j===4?'#78a79e':'#4b7882',M.lake);
          }
        }
        prevG=lip;
        for(const side of [-1,1]){
          if(prev){
            const a=prev[side<0?0:8],b=row[side<0?0:8];
            const last=at(pt(cab(k,f-(1-5.048/r.len)/n)),angle);
            spillBank(m,spot,last,a,b,side,i);
          }
        }
      }
      // 拱脚收窄到真实切口。端面的围边覆进岩体，能在向下看时遮住站台背面。
      if(i===0||i===n){
        const sign=i===0?-1:1;
        landing(m,spot,k,sign);
        const rest=profile.map(([w,z],j)=>spot(.572*sign,w===0?0:(w>0?1:-1)*(T-.572),
          j===0||j>=8?-4.362:j>=3&&j<=5?H-.632:z));
        const outer=profile.map(([w,z],j)=>spot(.772*sign,w===0?0:(w>0?1:-1)*(T+2.88),
          j===0||j>=8?-5.124:j>=3&&j<=5?H+4.728:z));
        for(let j=0;j<10;j++){
          const b=(j+1)%10,c=water?'#535959':'#766555';
          m.quad(row[j],row[b],rest[b],rest[j],tone(c,.729+.176*rnd(j,i)),M.rock);
          m.quad(rest[j],rest[b],outer[b],outer[j],tone(c,.941+.097*rnd(i,j)),M.rock);
        }
      }
      if(anchors[k].includes(i)){
        const perched=k===1&&i===17;
        railArch(m,spot,k,f,perched?12.137:drop);
        if(perched)bridgeFoot(m,spot,w);
      }
      prev=row;
    }
    if(!water)windVale(m,r,open);
  }
  // 停靠时从井沿滑出的铜木踏缘。升降刚开始即向外收回，随高度连续变化，空舱不留板。
  function sill(m,r,k,f){
    const upper=f<.5,h=abs(r.rise)*min(f,1-f);
    if(h>=.692)return;
    const hub=upper?r.from:r.to,lift=upper&&k===3,open=ease(.009,.692,h);
    const outer=2.202,inner=mix(1.756,outer,open);
    const row=i=>{
      const a=i*TAU/48;
      return [inner,mix(inner,outer,.173),outer].map((d,j)=>V(hub,a,d,
        (lift?D.wellPad(d,0):0)+(j===1?.079:.071)));
    };
    let last=row(0);
    for(let i=1;i<=48;i++){
      const edge=row(i);
      const base=tone('#8b693f',.891+.181*rnd(418,i));
      m.quad(last[0],last[1],edge[1],edge[0],'#665844',M.metal);
      m.quad(last[1],last[2],edge[2],edge[1],base,M.plank);
      const lip=([x,y,z])=>[x,y,z-.051];
      m.quad(last[0],edge[0],lip(edge[0]),lip(last[0]),'#504942',M.metal);
      last=edge;
    }
  }
  function carriage(m,k,f,travel,t){
    if(k===0&&f<.18)reel(m,f);
    f=vessel(k,f);
    const r=runs[k],p=pt(cab(k,f)),a=r.deep?0:atan2(r.ty,r.tx),spot=at(p,a),bell=k===3,raft=k===2;
    const wood=raft?'#ad8355':bell?'#7b6852':'#967552';
    m.pk(7860+k);
    if(r.deep){
      sill(m,r,k,f);
      m.cyl(...p.slice(0,2),p[2]-.486,p[2]+.033,1.843,1.922,bark,M.plank,14);
      for(let j=-5;j<=5;j++){
        const y=j*.312;
        const d=Math.sqrt(1.855**2-y*y);
        m.quad(spot(-d,y-.148,.043),spot(d,y-.148,.043),spot(d,y+.148,.043),spot(-d,y+.148,.043),
          tone(wood,.846+.234*rnd(j,6)),M.plank);
      }
      const rim=Array.from({length:26},(_,i)=>i*TAU/25);
      const gap=D.hoop.open;
      for(const a of [gap,-gap,PI-gap,gap-PI]){
        const foot=V(p,a,1.799,-.291),tab=V(p,a,1.853,3.12);
        rod(m,[foot,tab],.087,bell?patina:bark,M.metal);
        const crown=V(p,a,bell?1.778:1.887,8.574);
        rod(m,[tab,crown,V(p,a,.193,10.236)],.046,cord,M.cloth,5);
        if(a>0){
          const hook=V(p,a,1.969,3.253);
          rod(m,[tab,hook],.064,patina,M.metal,4);
          lantern(m,hook,.169,bell?'#bdd7b5':'#f7d189');
        }
      }
      for(const s of [-1,1]){
        for(const z of [.267,1.414,2.879]){
          const line=rim.map(v=>V(p,s*(gap+(.5-gap/PI)*v),1.808,z));
          rod(m,line,.057,bell?patina:z<1?bark:cord,bell?M.metal:M.cloth,4);
        }
      }
      // 四股吊索嵌进同一只铆接承力套。滑轮绳穿过套筒中心，收束处也能从舱底看清。
      m.cyl(p[0],p[1],p[2]+10.018,p[2]+10.297,.231,.268,patina,M.metal,7);
      m.cyl(p[0],p[1],p[2]+10.267,p[2]+10.388,.292,.148,pinCopper,M.metal,7);
      if(!bell)rod(m,rim.map(a=>V(p,a,1.879,8.576)),.052,cedar,M.bark,5);
      if(bell){
        for(let j=1;j<rim.length;j++){
          const x=rim[j-1],y=rim[j];
          const moss=tone(patina,.946+.083*cos(j*1.129));
          // 卷边压在伞骨外侧，内沿的暖色反光从站台上也看得到。
          m.quad(V(p,x,1.894,8.397),V(p,y,1.894,8.397),V(p,y,1.962,8.412),V(p,x,1.962,8.412),'#4f453f',M.metal);
          m.quad(V(p,x,1.962,8.412),V(p,y,1.962,8.412),V(p,y,1.939,8.583),V(p,x,1.939,8.583),tone('#745543',.906+.069*cos(j)),M.metal);
          m.quad(V(p,x,1.939,8.583),V(p,y,1.939,8.583),V(p,y,1.618,9.592),V(p,x,1.618,9.592),moss,M.metal);
          m.tri(V(p,x,1.618,9.592),V(p,y,1.618,9.592),spot(0,0,10.396),tone('#5d6963',.9+.1*sin(j)),M.metal);
        }
      }else{
        for(const j of [-1,1])for(let i=0;i<8;i++){
          const line=Array.from({length:8},(_,s)=>V(p,j*(gap+(PI-2*gap)*s/7),1.829+.032*cos((i+s)*PI),.239+i*.157));
          rod(m,line,.039,i%2?'#ba8a51':'#a07442',M.bark,3);
        }
      }
      rod(m,[spot(0,0,10.199),[p[0],p[1],r.from[2]+11.724]],.086,cord,M.cloth,7);
    }else{
      const deck=raft?raftDeck(m,spot,r,f):spot;
      for(let j=-4;j<=4;j++){
        const y=j*.374;
        const off=.053*sin(j*3.98)+(raft?1.-j*j*.042:0.);
        if(raft)rod(m,[deck(-1.791-off,y,-.386),deck(1.791+off,y,-.386)],.186,tone(wood,.924+.095*sin(j*1.615)),M.bark,7);
        else board(m,deck,-1.786,y,1.786,.009,.187,.421,tone(wood,.924+.095*sin(j*1.615)));
      }
      for(const x of [-1.41,1.41]){
        rod(m,[deck(x,-1.684,raft?-.118:-.422),deck(x,1.684,raft?-.118:-.422)],.127,bark,M.bark,5);
        for(const y of [-1.621,1.621]){
          rod(m,[deck(x,y,-.52),deck(x,y,1.979)],.074,cedar,M.bark,6);
        }
      }
      for(const y of [-1.621,1.621])for(let i=0;i<2;i++){
        const z=1.791-i*.92;
        rod(m,[deck(-1.41,y,z),deck(0,y,z-.24),deck(1.41,y,z)],.064,cord);
      }
      lantern(m,deck(1.421,-1.621,2.176),.212,raft?'#afd5c9':'#f4c988');
      const hook=roller(m,spot,k,f);
      if(raft){
        // 下行为水推，上行由岸上绞轮沿悬索牵回。吊缆从船头两侧引出。
        for(const side of [-1,1])rod(m,[deck(1.31,side*1.553,.824),spot(.0,side*1.777,8.781),hook],.038,cord);
      }else{
        // 弧形翅帆把迎风的面积分给两翼。中央在吊杆两侧收腰，仰望时看得见上方岩缝与水源。
        const wave=.16*sin(1.728*t+f*8.334);
        const sail=(a,y,dz=0)=>{
          const s=abs(y)/3.768,w=.59+1.736*ease(.081,.914,s)-.223*s**5;
          const x=w*a+.164*s*s;
          const billow=.192*sin(2.234*t+s*4.879)*s;
          return spot(x,y,11.969-1.939*s**1.271-.234*a*a-.086*x*x+
            wave*y*.258+billow*(1-a*a)+dz);
        };
        const pole=spot(0,0,12.694);
        rod(m,[pole,hook],.069,patina,M.metal,6);
        rod(m,[spot(0,-.384,12.692),spot(0,.384,12.692)],.246,iron,M.metal,7);
        rod(m,[spot(0,0,11.486),pole],.075,iron,M.metal,6);
        const cuts=[-1,-.91,-.72,0,.72,.91,1];
        for(const s of [-1,1]){
          for(let j=0;j<6;j++){
            const y=s*j*.628,v=s*(j+1)*.628;
            const rose=j===4||!j?'#9d503c':'#b87749';
            const ochre=j===4?'#bb8753':'#f2cd8a';
            const linen=j===4?'#914838':j===5?'#c59c67':j%2?'#eed19b':'#e3c08b';
            for(let u=0;u+1<cuts.length;u++){
              const a=cuts[u],b=cuts[u+1];
              m.quad(sail(a,y),sail(b,y),sail(b,v),sail(a,v),u===0||u===5?rose:u===1||u===4?ochre:linen,M.cloth);
            }
            // 木肋走帆布接缝。两翼卷起的窄边在竹肋之间缝一排浅色的短脚。
            rod(m,[-1,-.72,0,.72,1].map(a=>sail(a,v,-.017)),.023,bark,M.bark,3);
            for(const side of [-1,1]){
              const outer=t=>blend(sail(side,y),sail(side,v),t,-.015);
              const edge=t=>blend(sail(.91*side,y),sail(.91*side,v),t,-.015);
              m.tri(outer(.164),edge(.164),blend(outer(.743),edge(.743),.549),'#f0ce89',M.cloth);
              if(j===1){
                const tie=sail(.72*side,v),low=deck(1.41*side,s*1.621,1.979);
                const top=deck(.224*side,s*.249,12.572);
                rod(m,[low,tie,top],.052,cord);
                rod(m,[blend(tie,low,.037),blend(tie,top,.083)],.086,'#765345',M.metal,5);
              }
            }
          }
          rod(m,[sail(0,s*3.768),pole],.032,cord);
        }
      }
    }
    m.pk(0);
  }
  function build(m,k){
    if(k===0)throatMesh(m);
    if(runs[k].deep)shaft(m,runs[k],k);
    else sling(m,runs[k],k);
    return m;
  }
  // 从最远一口热泉仍能看见平台顶上的内凹口。远端保留同样的最后一圈承口，
  // 只占 144 面。进站和离开时两份位置、法线与颜色相同，连倒影也没有剖面或缺口。
  const wellLip=m=>shaft(m,runs[3],3,true);
  P.DEPTH_LINKS={build,walkTiles,neckPoint,carriage,vessel,viewSafe,at,lantern,routeLights,wellLip};
  (P.geometryModules||={}).depthLinks=loadDepthLinks;
})();
