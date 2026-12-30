// 城堡和远行的实体器具。外形、材料、装配与使用动作供同一个主角使用。
(function () {
  'use strict';
  const PP = window.PP = window.PP || {};
  const {sin, cos, PI, abs, sqrt, max, min} = Math, TAU = PI * 2;
  const clamp = x => max(0,min(1,x)), lerp = (x,y,t) => x + (y-x)*t;
  const ramp = (lo,hi,x) => { const t=clamp((x-lo)/(hi-lo)); return t*t*(3-2*t); };
  const add = (a,b) => [a[0]+b[0],a[1]+b[1],a[2]+b[2]];
  const sub = (a,b) => [a[0]-b[0],a[1]-b[1],a[2]-b[2]];
  const mul = (a,t) => [a[0]*t,a[1]*t,a[2]*t];
  const mix = (a,b,t) => [lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)];
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit = a => { const l=sqrt(a[0]*a[0]+a[1]*a[1]+a[2]*a[2]); return l>1e-9 ? mul(a,1/l) : [0,1,0]; };
  const origin=[0,0,0], X=[1,0,0], Y=[0,1,0], Z=[0,0,1];
  function rgb(color) {
    if (Array.isArray(color)) return color;
    const text=(color || '#888888').replace('#','');
    const v=parseInt(text.length===3?text.replace(/./g,'$&$&'):text,16);
    return [(v>>16&255)/255,(v>>8&255)/255,(v&255)/255];
  }
  const cream=rgb('#ffedcf'), gold=rgb('#efb958'), brass=rgb('#a16b37'), teal=rgb('#246569'),
    shadow=rgb('#2b2233'), ivory=rgb('#fff3d9'), wood=rgb('#96502b'), strap=rgb('#5a3425');
  const steel=12, cloth=11;
  // 同一窑的青灰釉、白釉和红褐露胎共用一套色料。只调既有顶点的颜色，
  // 回转面上的窑变沿经线略微错开，碗足转折处积釉，口沿的抹痕细而不等宽。
  const clay=(()=>{
    const [white,bisque,ash,sage,celadon,iron,ink,cobalt]=
      'ede6d6 b67e5e d3d4bf 94afa4 507c79 885044 395351 4b657a'.split(' ').map(rgb);
    const streak=(a,row=0)=>.5+.225*sin(a*2.0+.17*row)+.18*cos(a*5-.143*row+.65)+.092*sin(a*9+.151*row);
    const wash=(base,glint,a,row=0,amount=.4)=>mix(base,glint,amount*streak(a,row));
    const edge=(base,light,n,seed=0)=>(i,j,b)=>{
      const mark=streak(i*TAU/n+seed,seed);
      return mix(base,light,.098+.603*mark*mark+.157*cos(b-.28)*mark);
    };
    return {white,bisque,ash,sage,celadon,iron,ink,cobalt,wash,edge};
  })();
  // 倒角、渐细、多段弯管都使用同一套横截面。环向接缝共享法线。
  class Shape {
    constructor() { this.P=[];this.N=[];this.C=[];this.M=[];this.I=[]; }
    vertex(p,n,c,m) {
      this.P.push(p[0],p[1],p[2]);this.N.push(n[0],n[1],n[2]);
      this.C.push(clamp(c[0]),clamp(c[1]),clamp(c[2]));return this.M.push(m)-1;
    }
    join(a,b) {
      const n=max(a.length,b.length);
      for(let i=0;i<n;i++){
        const j=(i+1)%n;
        if(a.length>1)this.I.push(a[i],b[i%b.length],a[j]);
        if(b.length>1)this.I.push(a[j%a.length],b[i],b[j]);
      }
    }
    done() {
      return {P:new Float32Array(this.P),N:new Float32Array(this.N),C:new Float32Array(this.C),
        M:new Uint8Array(this.M),I:new Uint16Array(this.I),...(this.W&&{W:new Float32Array(this.W)})};
    }
  }
  // 截面 [离腕距离、宽半径、厚半径、横移、前移、颜色]，两端半径可收成一点。
  function loft(s,rows,n,col,mat=0,warp=null) {
    const end=rows.length-1;
    const rings=rows.map(([y,w,d=w,x=0,z=0],i)=>Array.from({length:n},(_,j)=>{
      const a=TAU*j/n,p=[x+w*cos(a),y,z+d*sin(a)];
      return warp?warp(p,a,i,j):p;
    }));
    let prev;
    for(let i=0;i<=end;i++){
      const row=rows[i],R=rings[i],ids=[],tip=row[1]===0;
      for(let j=0;j<(tip?1:n);j++){
        const a=TAU*j/n,p=R[j],v=sub(rings[min(i+1,end)][j],rings[max(0,i-1)][j]);
        const normal=tip?[0,i===0?-1:1,0]:unit(cross(v,sub(R[(j+1)%n],R[(j+n-1)%n])));
        const c=row[5] || (typeof col==='function'?col(p,a,i,j,normal):col);
        ids.push(s.vertex(p,normal,c,mat));
      }
      if(prev)s.join(prev,ids);
      prev=ids;
    }
  }
  function oval(s,p,r,col,mat=0,n=10,lat=6,turn=0,tilt=0) {
    const c=cos(turn),d=sin(turn),a=cos(tilt),b=sin(tilt);
    const rot=(x,y,z)=>[x*c-(a*y-b*z)*d,x*d+(a*y-b*z)*c,b*y+a*z];
    let prev;
    for(let i=0;i<=lat;i++){
      const ph=PI*(i/lat-.5),l=cos(ph),ids=[];
      for(let j=0;j<(i===0||i===lat?1:n);j++){
        const v=j*TAU/n,x=l*cos(v),y=sin(ph),z=l*sin(v);
        const pos=add(p,rot(x*r[0],y*r[1],z*r[2]));
        const normal=unit(rot(x/r[0],y/r[1],z/r[2]));
        ids.push(s.vertex(pos,normal,typeof col==='function'?col(x,y,z):col,mat));
      }
      if(prev)s.join(prev,ids);
      prev=ids;
    }
  }
  function tube(s,points,r,col,mat=0,n=8,cap=true,loop=false) {
    const last=points.length-1;
    let left,prev,first;
    for(let i=0;i<=last;i++){
      const p=points[i],prevP=points[i===0?(loop?last:0):i-1],nextP=points[i===last?(loop?0:last):i+1];
      const dir=unit(sub(nextP,prevP)),axis=left || (abs(dir[2])>.85?X:Z);
      const right=unit(cross(dir,axis));left=cross(right,dir);
      const w=typeof r==='number'?r:r[i],ids=[];
      for(let j=0;j<n;j++){
        const a=TAU*j/n,normal=add(mul(left,cos(a)),mul(right,sin(a)));
        const c=typeof col==='function'?col(i,j,a):col;
        ids.push(s.vertex(add(p,mul(normal,w)),normal,c,mat));
      }
      if(prev)s.join(prev,ids);
      else first=ids;
      if(!loop&&cap&&(i===0||i===last)) {
        const c=typeof col==='function'?col(i,0,0):col;
        const normal=i===0?mul(dir,-1):dir;
        const center=[s.vertex(p,normal,c,mat)];
        const disk=ids.map(id=>s.vertex(s.P.slice(id*3,id*3+3),normal,c,mat));
        if(i===0)s.join(center,disk);else s.join(disk,center);
      }
      prev=ids;
    }
    if(loop)s.join(prev,first);
  }
  const line=(s,a,b,w,c,m=0,n=8,cap=true)=>tube(s,[a,b],w,c,m,n,cap);
  function ring(s,p,r,w,col,mat=0,n=16,axes=[X,Z],m=5){
    const pts=Array.from({length:n},(_,j)=>add(p,add(mul(axes[0],cos(j*TAU/n)*r),mul(axes[1],sin(j*TAU/n)*r))));
    tube(s,pts,w,col,mat,m,false,true);
  }
  // 正交局部坐标帧。整件物品有自己的坐标帧，抓握点、壶嘴和鱼线均从该坐标帧取位置。
  const ID=[1,0,0,0,1,0,0,0,1];
  function rotation(turn=0,pitch=0,roll=0) {
    const c=cos(turn),d=sin(turn),a=cos(pitch),b=sin(pitch),u=cos(roll),v=sin(roll);
    return [c*u-d*b*v,d*u+c*b*v,-a*v,-d*a,c*a,b,c*v+d*b*u,d*v-c*b*u,a*u];
  }
  const rotate=(r,[x,y,z])=>[r[0]*x+r[3]*y+r[6]*z,r[1]*x+r[4]*y+r[7]*z,r[2]*x+r[5]*y+r[8]*z];
  const compose=(a,b)=>[...rotate(a,b.slice(0,3)),...rotate(a,b.slice(3,6)),...rotate(a,b.slice(6,9))];
  const frame=(p,r=ID,k=1)=>({p,r,k});
  const pt=(f,p)=>add(f.p,mul(rotate(f.r,p),f.k));
  const child=(f,p,r=ID,k=1)=>frame(pt(f,p),r===ID?f.r:compose(f.r,r),k*f.k);
  function orient(p,turn,pitch,roll,side=1,k=1){
    const r=rotation(turn,pitch,roll);
    if(side<0){r[0]*=-1;r[3]*=-1;r[6]*=-1;}
    return frame(p,r,k);
  }
  // 先变换去重过的顶点，再展开至引擎的三角形流。缓冲区由下一帧复用。
  const props=new Map(),nozzle=[-3.016,.795,.026],rodEnd=[.16,4.481,1.39],reelAxis=[-.343,.734,-.165];
  const reelGrip=[-.211,0,-.394];
  function sprig(s,p,accent,size=1){
    const [x,y,z]=p;
    for(let i=0;i<3;i++)for(const side of [-1,1]){
      const a=.065*size*side;
      oval(s,[x+a,y+(.089*i-.114)*size,z],[.037*size,.095*size,.014*size],accent,0,6,4,-side*.71);
    }
    line(s,[x,y-.201*size,z],[x,y+.158*size,z],[.013*size,.008*size],accent,0,5,false);
  }
  // 铜色只落在接缝、铆钉和喷头。供握持的软木、包藤与刷漆板面各自保留材质。
  const pinCopper=rgb('#a96f4d'),tinJoint=rgb('#697672'),roseCopper=rgb('#915138');
  function watering(s){
    const paint=rgb('#557974'),deep=rgb('#304e53'),edge=rgb('#829d8f'),C=-1.125,Z0=.091;
    // 卷边壶身、开口的内壁、压花与提梁。
    const sections=[[-.659,0],[-.653,.622],[-.63,.712],[-.585,.716],[-.532,.69],[-.474,.703],
      [-.412,.699],[.273,.636],[.343,.638],[.41,.618],[.528,.516],[.547,.526],[.586,.526],
      [.596,.464],[.529,.46],[.348,.491],[.346,0]];
    const colors=[deep,deep,tinJoint,deep,deep,paint,paint,paint,edge,deep,paint,deep,tinJoint,paint,deep,deep,deep];
    loft(s,sections.map(([y,w])=>[y,w,w,C,Z0]),24,
      (p,a,i)=>mul(colors[i],.89+.11*max(0,-sin(a))+.052*cos(5*a)),steel);
    ring(s,[C,.278,Z0],.64,.014,paint,steel,24);
    ring(s,[C,-.383,Z0],.702,.016,deep,steel,24);
    oval(s,[C,-.035,Z0-.657],[.244,.249,.034],paint,steel,16,6,0,.083);
    oval(s,[C,-.029,Z0-.672],[.204,.21,.034],deep,steel,14,6,0,.083);
    sprig(s,[C,-.021,Z0-.708],clay.ash,.808);
    // 水壶把手的上下两端都固定在壶身，短趾从外侧绕过软木。
    tube(s,[[C+.455,.396,Z0],[-.478,.51,.154],[-.221,.608,.179],[-.081,.594,.041],[0,.465,0],
      [0,-.465,0],[-.092,-.601,.041],[-.213,-.592,.154],[-.538,-.439,.191]],.064,deep,steel,10,false);
    line(s,[0,-.448,0],[0,.448,0],.102,strap,0,12);
    for(const y of [-.443,.443])ring(s,[0,y,0],.093,.014,pinCopper,steel,12);
    const arch=Array.from({length:13},(_,i)=>[C+.584*cos(i*PI/12),.389+.508*sin(i*PI/12),Z0+.14*sin(i*PI/12)]);
    tube(s,arch,.047,paint,steel,8,false);tube(s,arch.slice(4,9),.064,strap,0,8);
    tube(s,[[-1.602,-.161,Z0],[-1.874,-.103,Z0],[-2.151,.128,Z0],[-2.353,.406,Z0],[-2.572,.606,.076],
      [-2.789,.717,.056]], [.197,.17,.126,.099,.081,.081],(i,j,a)=>mix(deep,paint,.65+.312*sin(a)),steel,12,false);
    const dir=unit([-.95,.33,-.162]),back=t=>sub(nozzle,mul(dir,t));
    line(s,back(.342),back(.257),.098,pinCopper,steel,12);
    line(s,back(.273),back(.049),[.081,.266],roseCopper,steel,16);
    line(s,back(.057),nozzle,.269,clay.edge(pinCopper,tinJoint,2,.7),steel,16);
    const aa=unit(cross(dir,Z)),bb=unit(cross(dir,aa));
    for(let i=0;i<9;i++){
      const a=i*TAU/8,r=i===8?0:.172,p=add(nozzle,add(mul(aa,cos(a)*r),mul(bb,sin(a)*r)));
      line(s,sub(p,mul(dir,.009)),add(p,mul(dir,.005)),.027,deep,0,6);
    }
  }
  function rod(s){
    // 软木手柄和逐节变细的竹色竿身，缠线环贯穿到竿尖。
    const iron=rgb('#29444b'),cedar=rgb('#b46d35'),cork=rgb('#ce9760'),silver=rgb('#ccd2c9');
    const cane=[[0,-.856,0],[0,-.779,0],[0,.492,0],[0,.607,0],[0,1.027,.031],[.014,1.676,.136],
      [.035,2.396,.344],[.074,3.057,.566],[.112,3.726,.907],rodEnd];
    const radii=[.08,.099,.099,.076,.066,.05,.041,.033,.026,.018];
    tube(s,cane,radii,(i,j,a)=>i<3?mix(wood,cork,.61+.29*cos(3*a)):i<5?iron:mix(wood,cedar,.684+.246*sin(a)),0,10);
    const eye=[[reelAxis[0]-.119,reelAxis[1]+.083,-.099],[-.325,1.012,-.083]];
    for(let j=4;j<cane.length;j++){
      const p=cane[j],offset=.146-.017*(j-4),rad=radii[j],q=[p[0]-offset,p[1],p[2]];
      const tangent=unit(sub(p,cane[j-1]));
      line(s,sub(p,mul(tangent,.073)),p,rad+.012,iron,steel,8);
      line(s,sub(p,mul(tangent,.022)),p,rad+.015,pinCopper,steel,8);
      line(s,sub(p,mul(tangent,.067)),q,.012,silver,steel,5,false);
      ring(s,q,offset*.324,.009,silver,steel,9,[X,unit(cross(X,tangent))],4);eye.push(q);
    }
    tube(s,eye,.005,ivory,0,4,false);
    for(const y of [-.854,-.73,-.57,.461,.551,.871])ring(s,[0,y,max(0,y-.607)*.071],y<.51 ? .096:.075,.017,y<-.7||y>.617?pinCopper:iron,steel,11);
    // 卷线在两片薄缘之间。鱼线从卷层的切向离开，经引线口绕开近侧转盘。
    line(s,[0,.621,.026],[-.246,.677,.009],.048,iron,steel);
    tube(s,[[-.343,.734,.084],[-.343,.734,.026],[-.343,.734,-.019],[-.343,.734,-.038]],
      [.087,.149,.235,.231],(i,j,a)=>mix(iron,tinJoint,i<2?.176:.29+.222*sin(3*a)),steel,24);
    const spool=[],width=[],lay=[.137,.143,.147,.145,.146,.143,.138];
    for(let i=0;i<lay.length;i++){
      spool.push([-.343,.734,-.037-i*.021]);width.push(lay[i]);
    }
    tube(s,spool,width,(i,j,a)=>mix(rgb('#987246'),rgb('#ddc395'),.523+.193*cos(i*PI)+.129*sin(a*2)),0,18);
    // 轴肩与转盘相距 .0005，绕轴转动时两片金属端盖不会共面闪烁。
    line(s,[-.343,.734,-.16],[-.343,.734,-.1645],.06,iron,steel,12);
  }
  // 每个孔都有透光的内壁和磨亮的外唇。整块转盘跟随摇柄旋转，绕同一根轴，不另造逐帧顶点。
  function winder(s){
    const gun=rgb('#41525b'),pewter=rgb('#afa792'),ebony=rgb('#48291f'),heart=rgb('#885139');
    const count=12,half=PI/count,step=half*2,w=.0355;
    const rim=[[.238,0],[.238,1],[.19,1],[.141,1],[.141,0],[.141,-1],[.19,-1],[.238,-1]];
    for(let i=0;i<count;i++){
      const a=i*step+half,wear=.53+.174*sin(a*3+.73)+.108*cos(a*7);
      const sides=[],edge=[],color=mix(gun,pewter,wear);
      for(const z of [-.029,0]){
        const face=z?[0,0,-1]:Z,outer=[],hole=[],inside=[];
        for(let j=0;j<8;j++){
          const [r,h]=rim[j],b=a+half*h,t=a+j*TAU/8,x=cos(t),y=sin(t);
          const q=[.19*cos(a)+x*w,.19*sin(a)+y*w,z],p=[r*cos(b),r*sin(b),z];
          const c=j<2||j===7?mix(color,tinJoint,.44):mix(color,gun,.352);
          outer.push(s.vertex(p,face,c,steel));
          hole.push(s.vertex(q,face,mix(pewter,gun,.167+.19*sin(a+j)),steel));
          inside.push(s.vertex(q,[-x,-y,0],mix(gun,pewter,z?.38:.082),steel));
          if(j===7||j<2)edge.push(s.vertex(p,[cos(b),sin(b),0],c,steel));
        }
        if(z)s.join(outer,hole);else s.join(hole,outer);
        sides.push(inside);
      }
      s.join(sides[0],sides[1]);
      for(const [u,v] of [[2,0],[0,1]])s.I.push(edge[u],edge[v],edge[3+u],edge[v],edge[3+v],edge[3+u]);
    }
    line(s,[0,0,0],[0,0,-.029],.141,gun,steel,24);
    ring(s,[0,0,-.031],.121,.008,clay.edge(gun,tinJoint,18),steel,18,[X,Y],4);
    line(s,[0,0,-.03],[0,0,-.046],.083,pinCopper,steel,14);
    tube(s,[[.177,0,-.052],[.109,0,-.048],[0,0,-.049],[-.121,0,-.048],[-.211,0,-.064]],
      [.023,.019,.023,.019,.03],clay.edge(gun,pewter,7),steel,8);
    oval(s,[.161,0,-.055],[.044,.044,.027],pewter,steel,8,4);
    line(s,[0,0,-.065],[0,0,-.077],.038,tinJoint,steel,10);
    line(s,[-.021,0,-.077],[.021,0,-.077],.004,gun,steel,4);
    // 固定铜套与木握柄之间留出指节位置。磨痕顺着掌心转动的方向，尾钉收在木柄之内。
    const knots=[-.066,-.098,-.119,-.153,-.206,-.536,-.556,-.569];
    tube(s,knots.map(z=>[-.211,0,z]),[.042,.054,.043,.048,.058,.058,.054,.039],
      (i,j,a)=>i<2?mix(pinCopper,pewter,.344):mix(ebony,heart,.447+.22*cos(3*a+.221*i)+.156*sin(a+i)),0,12);
    line(s,[-.211,0,-.569],[-.211,0,-.572],.025,pewter,steel,8);
  }
  // 手里近看的苞叶和花舌都有一条折起的中脉。首尾收尖，左右共用中轴顶点。
  function harvestBlade(s,at,base,tip,normal){
    let prior;
    for(let j=0;j<=5;j++){
      const f=j/5,row=[];
      for(const side of j&&j<5?[-1,0,1]:[0]){
        const p=at(f,side),d=sub(at(min(1,f+.01),side),at(max(0,f-.01),side));
        const w=sub(at(min(.99,max(.01,f)),1),at(min(.99,max(.01,f)),-1));
        let n=unit(cross(d,w));
        if(n[0]*normal[0]+n[1]*normal[1]+n[2]*normal[2]<0)n=mul(n,-1);
        const color=mix(base,tip,clamp(.83*f+(side?.01:.179)));
        row.push(s.vertex(p,n,color,0));
      }
      if(prior){
        for(let k=0;k<2;k++){
          if(prior.length>1)s.I.push(prior[k],row[k]??row[0],prior[k+1]);
          if(row.length>1)s.I.push(prior[k+1]??prior[0],row[k],row[k+1]);
        }
      }
      prior=row;
    }
  }
  // 苞尖到穗尾共用一张曲面。籽粒互相贴合，腰间的暗缝由浅沟和光泽变化形成。
  function pickedCob(s){
    const n=10,rows=10,edge=rgb('#be813e'),yellow=rgb('#f2c969'),glaze=rgb('#ffe4a0');
    const profile=[.112,.16,.188,.199,.201,.196,.185,.173,.151,.115,.054];
    const point=(i,j,raise=0)=>{
      const k=Math.floor(j),r=lerp(profile[k],profile[min(rows,k+1)],j-k)+raise;
      const a=TAU*i/n+j*.018,t=j/rows;
      return [r*cos(a)+.051*t*t,-.339+.863*t,r*sin(a)];
    };
    const vertex=(i,j,dx,dy,high,color)=>{
      const p=point(i,j,high),a=TAU*i/n+j*.018;
      const pitch=.89*(j/rows-.348)+dy*.514;
      const normal=unit([cos(a)-.384*dx*sin(a),pitch,sin(a)+.384*dx*cos(a)]);
      return s.vertex(p,normal,color,0);
    };
    for(let i=0;i<n;i++)for(let j=0;j<rows;j++){
      const a=.5+.5*sin(i*12.61+j*2.775),b=.31+.041*j;
      const c=vertex(i+.5,j+.5,0,0,.012,mix(yellow,glaze,.149+.397*a));
      const ring=[];
      for(const [x,y]of [[0,0],[0,.5],[0,1],[.5,1],[1,1],[1,.5],[1,0],[.5,0]]){
        const corner=x!==.5&&y!==.5;
        ring.push(vertex(i+x,j+y,x-.5,y-.5,corner?-.006:0,mix(edge,yellow,b+(corner?-.179:.173))));
      }
      for(let k=0;k<ring.length;k++)s.I.push(c,ring[k],ring[(k+1)%ring.length]);
    }
    for(const j of [0,rows]){
      const p=s.vertex([j?.051:0,j?.546:-.428,0],[0,j?1:-1,0],j?glaze:brass,0);
      for(let i=0;i<n;i++){
        const u=vertex(i,j,0,0,-.006,yellow),v=vertex(i+.5,j,0,0,0,yellow),w=vertex(i+1,j,0,0,-.006,yellow);
        if(j)s.I.push(p,v,u,p,w,v);else s.I.push(p,u,v,p,v,w);
      }
    }
    for(let i=0;i<5;i++){
      const angle=.292+i*TAU/5,tip=[.81,.694,.857,.436,.511][i];
      harvestBlade(s,(t,side)=>{
        const a=angle+side*.732*sin(PI*t)+.257*t*t;
        const r=.066+.163*sin(1.924*t)+.11*t**5+.019*(1-abs(side))*sin(PI*t);
        return [r*cos(a),-.387+tip*t-.146*t**6,r*sin(a)];
      },rgb('#617235'),i%2?rgb('#a9bc64'):rgb('#ced583'),[cos(angle),0,sin(angle)]);
    }
    line(s,[0,-.469,0],[0,-.319,0],[.054,.097],rgb('#99a252'),0,9);
    for(let j=0;j<5;j++){
      const a=j*2.4;
      tube(s,[[.049,.509,0],[.058+.035*cos(a),.59,.023*sin(a)],[.06+.064*cos(a),.583,.067*sin(a)],
        [.062+.108*cos(a),.516-.021*(j%2),.097*sin(a)]],[.011,.009,.006,.002],j%2?brass:rgb('#bd8441'),0,4);
    }
  }
  function pickedSunflower(s){
    const axis=[-.039,.245,.018],leaf=rgb('#526637'),lime=rgb('#91a855');
    const up=[0,cos(.719),-sin(.719)],across=[0,sin(.719),cos(.719)];
    const disk=(a,r,h)=>add(axis,add(mul(X,cos(a)*r),add(mul(across,sin(a)*r),mul(up,h))));
    tube(s,[[0,-.421,0],[.014,-.178,0],[-.008,.092,.071],add(axis,mul(up,-.026))],[.036,.032,.038,.069],leaf,0,8);
    for(const sign of [-1,1])harvestBlade(s,(t,k)=>{
      const w=k*.091*sin(PI*t);
      return [.014+sign*(.214*t-.42*w),-.137+.086*sign+.103*t+w,.024+.072*t+.053*sin(t*PI)];
    },leaf,lime,[0,1,-1]);
    oval(s,axis,[.207,.081,.207],(x,y,z)=>mix(leaf,rgb('#744527'),ramp(-.4,.218,y)),0,16,8,0,-.719);
    for(let j=0;j<30;j++){
      const front=j<17,n=front?17:13,a=(j+.12)*TAU/n;
      const length=(front?.392:.364)+.021*cos(j*1.884);
      harvestBlade(s,(t,k)=>{
        const wide=sin(PI*t)**.711;
        const r=.126+(length-.126)*t;
        const h=(front?.027:-.028)+.043*sin(t*PI)+.029*cos(a*5)*t*t+.017*wide*(1-abs(k));
        return disk(a+(.176+.022*cos(j))*k*wide+.112*t*t,r,h);
      },rgb(front?'#c0822e':'#a17132'),rgb(front?'#f3ce64':'#dda33f'),up);
    }
    for(let i=0;i<51;i++){
      const a=2.399963*i,r=.177*sqrt((i+.26)/51),h=.08*sqrt(1-(r/.207)**2);
      const point=disk(a,r,h);
      oval(s,point,[.016,.011,.016],rgb(['#ad6e33','#cc8e40','#91562e','#d59a4a'][i%4]),0,5,3,0,-.719);
    }
  }
  // 取菜时读取本次劳动对象的实际作物。共用原存档的植物色板，按果实结构区分。
  function crop(s,id){
    if(id==='corn')return pickedCob(s);
    if(id==='sunflower')return pickedSunflower(s);
    const p=PP.LIFE.PL[id];
    const [leaf,newLeaf,fruit,dark]=p.c.map(rgb);
    const petal=(i,h=.257)=>oval(s,[i*.081,h,0],[.061,.164,.036],i?leaf:newLeaf,0,8,4,-i*.552);
    const hue=(x,y,z)=>mix(dark,fruit,.566+.287*y-.103*z);
    if(['berry','potato','radish','onion','eggplant','pepper','pumpkin','melon'].includes(id)){
      const broad=id==='melon'||id==='pumpkin',long=id==='eggplant';
      const root=id==='radish'||id==='onion';
      const w=long ? .193:broad ? .344:.247,h=long ? .347:broad ? .251:.222;
      const rings=[[-1,0],[-.91,.528],[-.746,.772],[-.36,.96],[.1,1],[.44,.929],[.75,.759],[.893,.562],[.972,.358],[1,0]];
      const lobes=id==='pumpkin'?8:id==='pepper'?4:0;
      loft(s,rings.map(([y,r])=>[y*h,r*w,r*w]),lobes?24:16,(p,a,i,j)=>{
        if(id==='melon')return mix(fruit,newLeaf,.891*abs(sin(a*4+.149*i)));
        return hue(p[0],p[1]/h,p[2]);
      },0,(p,a,i)=>{
        const f=id==='berry' ? .99+.231*p[1]/h:long ? .91-.174*p[1]/h:id==='onion' ? .871-.323*p[1]/h:1;
        const k=f*(lobes?1+.091*sin(a*lobes):1);
        return [p[0]*k+(long ? .067*cos(3*p[1]/h):0),p[1],p[2]*k];
      });
      if(root)for(let i=-1;i<=1;i++)petal(i,h+.108);
      if(id==='berry'){
        for(let i=0;i<23;i++){
          const y=(i%7-3)*.044,a=i*2.413,r=w*sqrt(1-y*y/(h*h))*(.98+.231*y/h);
          oval(s,[r*sin(a),y,r*cos(a)],[.011,.019,.009],cream,0,5,3);
        }
      }
      if(id==='potato') {
        for(let j=0;j<7;j++){const a=j*2.09,y=.1*cos(j*.93);oval(s,[.226*sin(a),y,.226*cos(a)],[.035,.029,.015],dark,0,6,4);}
      }else if(!root){
        line(s,[0,h-.04,0],[.05,h+.107,0],[.038,.03],leaf,0,6);
        for(let i=-1;i<=1;i++)oval(s,[i*.083,h+.013,.029],[.113,.028,.053],i?leaf:newLeaf,0,7,4,i*-.318);
      }
    }else if(id==='wheat'||id==='rice'||id==='lavender'){
      for(let i=-1;i<=1;i++){
        line(s,[i*.065,-.431,0],[i*.167,.379,0],[.019,.009],leaf,0,5,false);
        for(let j=0;j<8;j++){
          const d=p.droop ? .128*sin(j*.21):0;
          oval(s,[i*.128+(j%2 ? .035:-.035)+d,j*.048-d*.957,0],[.05,.067,.046],mix(dark,fruit,.4+.077*j),0,6,4,j%2?-.529:.529);
        }
      }
      for(let j=-1;j<=1;j++)oval(s,[j*.099,-.167,-.066],[.079,.194,.059],j?leaf:newLeaf,0,8,4,-j*.575);
    }else if(id==='tulip'||id==='rose'){
      line(s,[0,-.422,0],[0,.247,0],[.019,.011],leaf,0,6);
      for(const j of [-1,1])oval(s,[j*.091,-.134,0],[.056,.151,.044],j===1?leaf:newLeaf,0,8,5,-.758*j);
      for(let j=0;j<7;j++){
        const a=j*TAU/7;
        oval(s,[.096*sin(a),.19,.095*cos(a)],[.116,.181,.096],hue,0,8,6,-.36*sin(a));
      }
    }else if(id==='grape'||id==='blueberry'){
      for(let i=0;i<12;i++){
        const y=(i-6)*.036,a=i*2.421,r=id==='grape' ? .128+.356*y:.157;
        oval(s,[r*sin(a),y,r*cos(a)],[.102,.112,.101],hue,0,8,5);
      }
      petal(1,.236);
    }else if(id==='pea'){
      oval(s,[0,0,0],[.129,.383,.088],leaf,0,10,7,-.194);
      for(let i=-2;i<=2;i++)oval(s,[.024*i,.124*i,-.062],[.074,.074,.067],fruit,0,7,5);
    }else{
      const tea=id==='tea';
      for(let j=0;j<7;j++){
        const a=j*TAU/7;
        oval(s,[.142*sin(a),.032*sin(a*2),.132*cos(a)],[.139,tea ? .313:.271,tea ? .061:.126],mix(leaf,newLeaf,.521+.366*cos(a)),0,8,5,-sin(a)*(tea ? .501:.804));
      }
      if(!tea)oval(s,[0,.05,0],[.249,.234,.239],fruit,0,9,6);
    }
  }
  // 从下方看滑翔叶。中脉向上拱，两侧渐薄，叶脉与绳结都贴着同一张曲面。
  const leafPoint=(u,v)=>{
    const width=sqrt(max(.0001,1-u*u));
    const x=4.2*u,y=-.698*u*u+.247*(1-v*v)*width-.103*v+.037*cos(5*PI*u)*v*v;
    return [x,y,v*width*1.72];
  };
  function canopy(s){
    const pine=rgb('#295b40'),lime=rgb('#8aba48'),cord=rgb('#eaba62'),sap=rgb('#d3cf72');
    const along=22,across=8;
    let prior;
    for(let i=0;i<=along;i++){
      const u=(i*2/along-1)*.998,ids=[];
      for(let j=0;j<=across;j++){
        const v=j*2/across-1;
        const dU=sub(leafPoint(u+.001,v),leafPoint(u-.001,v));
        const dV=sub(leafPoint(u,v+.001),leafPoint(u,v-.001));
        const normal=unit(cross(dU,dV));
        const light=.412+.258*(1-u*u)-.148*v+.092*cos(6*PI*u-.82*v);
        const color=mul(mix(pine,lime,light),.89+.108*abs(v)+.044*cos(i));
        ids.push(s.vertex(leafPoint(u,v),normal,color,cloth));
      }
      if(prior)for(let j=0;j<across;j++)s.I.push(prior[j],ids[j],prior[j+1],prior[j+1],ids[j],ids[j+1]);
      prior=ids;
    }
    for(const side of [-1,1]) {
      const edge=Array.from({length:23},(_,i)=>leafPoint(.998*(i/11-1),side));
      tube(s,edge,.045,pine,cloth,6,false);
      if(side===1)tube(s,edge.map(p=>add(p,[0,-.032,-.017])),.019,cord,0,5,false);
      for(let j=0;j<5;j++){
        const u=(j+.123)/6;
        const path=Array.from({length:6},(_,i)=>{
          const t=i/5;
          return add(leafPoint(side*(u+.229*t),.071+.856*t),[0,-.022,0]);
        });
        tube(s,path,[.039,.034,.03,.025,.02,.011],mix(sap,lime,.24),0,5,false);
      }
    }
    const spine=Array.from({length:21},(_,i)=>add(leafPoint(.997*(i/10-1),.035),[0,-.047,0]));
    tube(s,spine,.071,brass,0,7,false);
    tube(s,spine.map(p=>add(p,[0,-.049,.036])),.032,cord,0,5,false);
  }
  // 园艺铲的钢刃两侧卷起。留出装土的槽，外侧压筋接到木柄上。
  function trowel(s){
    const iron=rgb('#547681'),bright=rgb('#aecac3');
    loft(s,[[-.413,0],[-.407,.098],[-.371,.123],[-.276,.13],[-.094,.116],[.156,.113],
      [.297,.133],[.352,.124],[.396,.066],[.42,0]],12,(p,a,i)=>mix(wood,brass,.453+.281*cos(a*5+i*.231)));
    for(const y of [-.364,.277])ring(s,[0,y,0],.128,.016,gold,steel,12);
    line(s,[0,.316,0],[0,.474,0],.117,teal,steel,12);
    ring(s,[0,.448,0],.112,.018,brass,steel);
    tube(s,[[0,.423,0],[0,.569,0],[0,.734,.078],[0,.972,.106]],[.062,.074,.041,.014],iron,steel);
    loft(s,[[.625,0,0,0,.08],[.681,.153,.042,0,.105],[.732,.206,.043,0,.138],
      [.891,.242,.036,0,.148],[1.091,.252,.034,0,.13],[1.251,.243,.031,0,.12],
      [1.394,.176,.027,0,.076],[1.554,.044,.017,0,.016],[1.569,0,0,0,.009]],14,
      (p,a,i)=>mix(iron,bright,clamp(.37+abs(cos(a))*.481+.159*sin(3*a)+.31*ramp(1.24,1.546,p[1]))),steel,
      p=>[p[0],p[1],p[2]-2.162*p[0]*p[0]]);
    for(const side of [-1,1])tube(s,[[side*.153,.681,.053],[side*.206,.732,.046],
      [side*.242,.891,.018],[side*.252,1.091,-.01],[side*.243,1.251,-.01],
      [side*.176,1.394,.007],[side*.044,1.554,.009]],.011,bright,steel,5,false);
  }
  // 菜园长柄翻土铲。X 是沿木柄的方向，零点在弧形刃口正中。
  // 手指贴在深色握区，刃面的起脊和木柄之间由卷边、管箍和两颗通铆钉接上。
  function gardenSpade(s){
    const iron=rgb('#4c6268'),light=rgb('#b3c0ac'),oak=rgb('#a16b42'),patina=rgb('#627c77');
    // 短横把兼顾两侧手腕，长杆从袖口中间通过。铜榫两侧包两截防滑麻绳。
    line(s,[-8.8,-1.412,0],[-8.8,1.412,0],.099,oak,0,12);
    for(const d of [-1,1]){
      line(s,[-8.8,d*.501,0],[-8.8,d*1.283,0],.121,strap,cloth,11);
      for(const y of [.463,.53,1.226,1.299])ring(s,[-8.8,d*y,0],.117,.013,brass,steel,11,[X,Z],4);
      oval(s,[-8.8,d*1.399,0],[.118,.074,.119],oak,0,9,4);
      tube(s,[[-8.793,d*.375,0],[-8.693,d*.204,0],[-8.48,d*.091,0]],.046,patina,steel,7);
    }
    tube(s,[[-8.915,0,0],[-8.863,0,0],[-8.64,0,0],[-8.59,0,0],[-6.248,0,0],[-6.19,0,0],
      [-4.07,0,0],[-2.13,0,0],[-1.53,0,0],[-1.389,0,0]],
      [.088,.139,.137,.116,.107,.116,.096,.105,.131,.106],
      (i,j)=>mix(i<2?brass:i<5?strap:oak,wood,.093+.066*cos(j*2.64+i*.53)),0,10);
    for(const x of [-8.682,-6.33,-6.237,-2.021])
      ring(s,[x,0,0],x< -8?.131:.113,.012,x< -8?gold:brass,steel,11,[Y,Z],4);
    line(s,[-1.938,0,0],[-1.46,0,0],[.129,.14],patina,steel,11);
    ring(s,[-1.814,0,0],.13,.018,gold,steel,10,[Y,Z],4);
    tube(s,[[-1.536,0,0],[-1.322,0,-.063],[-1.02,0,-.107],[-.54,0,-.093]],
      [.12,.116,.087,.031],iron,steel,10);
    const lip=[[-1.367,0,0,0,-.037],[-1.29,.326,.039,0,-.07],[-1.16,.477,.041,0,-.078],
      [-.783,.495,.043,0,-.091],[-.424,.461,.036,0,-.068],
      [-.17,.395,.031,0,-.048],[-.049,.24,.027,0,-.019],[-.007,.167,.019], [0,0,0]];
    loft(s,lip,16,(p,a,i)=>mix(iron,light,clamp(.27+.38*abs(cos(a))+.46*ramp(-.167,.004,p[0]))),
      steel,p=>[p[1],-p[0],p[2]+p[0]*p[0]*.798]);
    for(const side of [-1,1]){
      const rail=lip.slice(1,-1).map(([x,w,,,z=0])=>[x,side*w,z+.798*w*w]);
      tube(s,rail,.016,light,steel,5,false);
      oval(s,[-1.219,.151*side,-.016],[.048,.047,.033],brass,steel,7,4);
    }
  }
  // 草原陶壶有内釉和可见的内底，唇口向右捏出导流嘴。手搭在左耳上，
  // 两道浅色胎土和深釉口与取水处的固定陶缸同窑。
  function dryJug(s){
    const red=rgb('#ae6148'),ember=rgb('#804238'),sand=rgb('#daa76b'),glaze=rgb('#526d62');
    const rows=[[-.461,0],[-.46,.193],[-.424,.228],[-.391,.212],[-.323,.293],[-.131,.391],
      [.018,.398],[.099,.388],[.118,.382],[.167,.362],[.191,.348],[.291,.274],[.341,.241],
      [.397,.237],[.448,.291],[.477,.277],[.463,.231],[.412,.207],[.348,.202],[.279,.236],
      [.151,.325],[.045,.361],[-.121,.353],[-.271,.273],[-.378,.194],[-.379,0]];
    const colors=[ember,ember,sand,ember,red,red,red,ember,sand,ember,sand,red,ember,glaze,sand,glaze,
      sand,glaze,glaze,glaze,glaze,strap,strap,strap,strap,shadow];
    loft(s,rows,24,(p,a,i,j)=>mul(colors[i],.94+.069*cos(3*a+1.217)+.025*sin(a*11+1.547*i)),0,
      ([x,y,z],a,i)=>{
        const spout=i>=13&&i<=17?ramp(.76,1,cos(a))*(1-.392*abs(i-15)):0;
        return [x+.168*spout,y+.013*spout+.0021*y*sin(3*a),z];
      });
    fieldEars(s,true,ember,sand);
    for(let j=0;j<14;j++){
      const a=j*TAU/14;
      const r=(da,y)=>[(.398-y*.061)*cos(a+da),y,(.398-y*.061)*sin(a+da)];
      tube(s,[r(-.126,.071),r(0,-.015),r(.129,.071)],.009,j%2?sand:ember,0,4,false);
    }
  }

  // 让液面留在容器内。法线从接近重力方向的视图坐标转回局部，极限水位由最低的唇口决定。
  // 手腕倾斜后沿水平截面找出与内壁的交点，靠近陶壶的窄颈和木桶底时自然收窄。
  function liquidDisk(tea){
    const s=new Shape(),count=28;
    const cold=tea==='petal';
    s.vertex(origin,Y,rgb(cold?'#a64841':tea?'#a95322':'#477074'),steel);
    for(let j=0;j<count;j++){
      const glint=j===3||j===4||j===10;
      const dye=cold?'#883b36':tea?'#974523':glint?'#aac6b5':'#769e98';
      s.vertex(origin,Y,rgb(dye),steel);
      if(!tea)s.I.push(0,j+1,(j+1)%count+1);
    }
    if(tea)for(let j=0;j<count;j++){
      const a=j+1,b=(j+1)%count+1;
      const dye=j===3||j===4||j===12?(cold?'#f5c5ac':'#f8cb84'):j===2||j===5||j===11?(cold?'#df9678':'#e9a354'):(cold?'#c4745c':'#c78338');
      s.vertex(origin,Y,rgb(dye),steel);
      s.I.push(0,a+count,b+count,a+count,a,b,b,b+count,a+count);
    }
    return s.done();
  }
  const liquidMesh=liquidDisk(false),teaMesh=liquidDisk(true),petalMesh=liquidDisk('petal');
  function fieldLiquid(f,jug,volume,pitch,bob,tea=false){
    const disk=tea==='petal'?petalMesh:tea?teaMesh:liquidMesh;
    const r=f.r,up=[bob,cos(pitch),sin(pitch)];
    const n=unit([0,3,6].map(i=>r[i]*up[0]+r[i+1]*up[1]+r[i+2]*up[2]));
    const xaxis=unit(cross(n,Z)),zaxis=cross(xaxis,n);
    const empty=tea?-.209:jug?-.374:-.353;
    const h=lerp(empty,tea?.181:jug?.298:.251,clamp(volume*.5));
    const rim=tea?.232:jug?.46:.31;
    const lip=rim*n[1]-(tea?.308:jug?.241:.391)*Math.hypot(n[0],n[2]);
    const spout=jug?.48*n[1]+.435*n[0]:lip;
    // 倾杯后截面中心必须落在实际液体内，不能仍从杯轴往外画一块漂浮的小圆盘。
    // 在与重力同向的剖面内求水平液面与锥形内壁的两个交点，以二者中点作为扇心。
    const plane=tea?min(n[1]*h,lip):min(n[1]*h,lip-.012,spout-.007);
    let center=mul(n,plane);
    if(tea){
      const d=Math.hypot(n[0],n[2]);
      if(d>1e-6){
        const a=.198+.25*.209;
        const lo=max(empty,(plane-a*d)/(n[1]+.25*d));
        const hi=n[1]>.25*d?min(rim,(plane+a*d)/(n[1]-.25*d)):rim;
        const y=(lo+hi)*.5,r=(plane-n[1]*y)/(d*d);
        center=[n[0]*r,y,n[2]*r];
      }
    }
    const wall=y=>tea?.198+.25*(y+.209):jug?y<-.252?.191+(y+.378)*.611:y<-.121?.268+(y+.252)*.61:
      y<.044?.349:y<.153?.349-(y-.044)*.287:y<.348?.318-(y-.153)*.613:.195
      :.287+.121*(y+.355);
    const {P,N}=disk;
    P.set(center);N.set(n);
    for(let j=0;j<28;j++){
      const a=TAU*j/28,v=add(mul(xaxis,cos(a)),mul(zaxis,sin(a)));
      let lo=0,hi=.873;
      for(let i=0;i<(tea?12:9);i++){
        const t=(lo+hi)/2,x=center[0]+v[0]*t,y=center[1]+v[1]*t,z=center[2]+v[2]*t;
        const radius=wall(y);
        if(y<empty||y>(jug?.456:rim)||x*x+z*z>radius*radius)hi=t;
        else lo=t;
      }
      P.set(add(center,mul(v,lo)),3*(j+1));N.set(n,3*(j+1));
      if(tea){P.set(add(center,mul(v,.813*lo)),3*(j+29));N.set(n,3*(j+29));}
    }
    return disk;
  }
  // 湿手提桶时，横跨桶口的提梁会迫使前臂穿过桶沿。两只耳固定在侧板与腰箍上，
  // 左手握缠藤，右掌托在圆头外。陶壶左右错开高度，倾倒时右耳在壶嘴下方。
  const sideGrip=jug=>jug?[-.747,.084,-.081]:[-.742,.052,-.091];
  const sidePad=jug=>jug?[.723,-.087,-.193]:[.658,.056,-.091];
  function fieldEars(s,jug,base,edge){
    const [x,y,z]=sideGrip(jug),[X,Y,Z]=sidePad(jug),h=jug?.116:.131;
    const top=jug?.251:.412;
    const path=[[ -top,.28,.017],[x+.128,.31,z*.358],[x+.043,.274,z*.731],
      [x,y+h,z],[x,y,z],[x,y-h,z],[x+.041,-.173,z*.784],[x+.149,-.232,z*.52],[jug?-.308:-.358,-.218,0]];
    tube(s,path,[.069,.057,.044,.04,.039,.041,.042,.047,.067],base,jug?0:steel,10);
    line(s,[x,y-h,z],[x,y+h,z],jug?.049:.04,strap,cloth,10);
    for(const d of [-1,1])ring(s,[x,y+d*h*.784,z],jug?.051:.042,.0085,edge,0,10);
    const Q=[X,Y,Z];
    const arm=[[jug?.354:.394,.174,0],[X-.065,Y+.161,Z*.723],[X,Y+.078,Z],
      Q,[X-.028,Y-.068,Z],[X-.114,Y-.136,Z*.478],[jug?.282:.359,jug?-.264:-.207,0]];
    tube(s,arm,[.062,.052,.041,.043,.037,.051,.063],base,jug?0:steel,9);
    oval(s,Q,[.056,.089,.061],edge,jug?0:steel,10,6);
    if(!jug){
      // 双耳受力时软提带垂在桶箍外侧。旧拱顶比木桶口高 .15，接鱼苗的水柱会从皮带里穿过去。
      const strapBack=Array.from({length:15},(_,j)=>{
        const a=PI*j/14,k=sin(a);
        return [(.428+.021*k)*cos(a),.217-.238*k,(.476-.035*k)*k];
      });
      tube(s,strapBack,.022,base,steel,7);
      tube(s,strapBack.slice(5,10),.029,strap,cloth,8);
    }
  }
  const pailArc=Array.from({length:14},(_,j)=>[.446*cos(j*PI/13),.23+.439*sin(j*PI/13),.192*sin(j*PI/13)]);
  function pail(s,empty=false){
    const lo=rgb('#854a29'),hi=rgb('#d7914a'),tin=rgb('#435b5c');
    loft(s,[[-.433,0],[-.431,.284],[-.387,.332],[.251,.419],[.312,.432],[.327,.391],
      [.264,.379],...(empty?[[-.287,.303],[-.369,.286],[-.371,0]]:[[.051,.343],[.042,0]])],24,(p,a,i,j)=>i>5?strap:mix(lo,hi,.57+.323*cos(j*PI)),cloth,
      (p,a,i,j)=>{const k=j%2?1.018:1;return [p[0]*k,p[1],p[2]*k];});
    for(const [y,r] of [[-.35,.348],[.223,.426],[.31,.437]])ring(s,[0,y,0],r,.028,tin,steel,16);
    for(let i=0;i<12;i++){
      const a=i*TAU/12;
      oval(s,[.443*cos(a),.224,.443*sin(a)],[.021,.02,.019],pinCopper,steel,6,4);
    }
    if(empty)fieldEars(s,false,tin,pinCopper);
    else{
      tube(s,pailArc,.021,tin,steel,7);
      tube(s,pailArc.slice(4,10),.04,strap,0,8);
    }
    if(!empty)for(let j=0;j<6;j++)oval(s,[.219*sin(j*2.4),.132,.193*cos(j*2.4)],[.139,.112,.123],mix(lo,strap,.54+.21*sin(j)),0,7,4);
  }
  function earthworm(s){
    const pts=Array.from({length:17},(_,i)=>{
      const f=i/16;return [.105*sin(7.718*f),-.253+.53*f,-.05+.037*cos(f*7.4)];
    });
    const r=pts.map((_,i)=>i===0||i===16 ? .013:i===5||i===6 ? .056:.038+.006*sin(i));
    tube(s,pts,r,(i,j,a)=>mix(rgb('#aa4841'),rgb('#ffb385'),.33+.49*(i===5||i===6)-.181*sin(a)+.073*cos(i*PI)),0,8);
  }
  // 采收途中一只手要空出来摘果。篮沿绑一只侧耳，陶瓶烧出带耳，腕部沿同一条直段承重。
  // 托耳下端在侧壁内，与台面、篮底留空。食用和室内摆放仍用各自的器皿。
  const sideEar=(r,a,y)=>({d:r,at:[-r*cos(a),y,-r*sin(a)],axis:[-cos(a),0,-sin(a)],radius:.059});
  const trayEar=sideEar(.987,.593,-.033),jarEar=sideEar(.58,.11,-.048);
  // 宽口采收筐把拎手挪到靠自己这一面，提梁平放，夹杆经过筐口不必穿过提梁。
  const creelScale=1.57,creelEar=sideEar(1.53,.593,-.033);
  const bedSpray={rose:[0,.548,1.869],grip:1.087,r:.071};
  function bedCan(s){
    // 菜圃用双耳矮壶。釉陶壶腹退在掌指前方，两只包藤提耳避开壶口和腕袖。
    const body=rgb('#648589'),deep=rgb('#385761'),bright=rgb('#9db3a9'),reed=rgb('#aa6c42');
    const z=.314,sections=[[-.596,0],[-.595,.413],[-.568,.457],[-.511,.477],[-.473,.459],
      [-.277,.498],[.213,.471],[.288,.457],[.301,.45],[.388,.355],[.438,.275],
      [.486,.279],[.519,.312],[.553,.307],[.573,.245],[.524,.226],[.368,.217],[.363,0]];
    loft(s,sections.map(([y,r])=>[y,r,r,0,z]),22,(p,a,i)=>i>=14?deep:i<3?clay.bisque:i===12?deep:
      i===7||i===13?clay.wash(bright,clay.ash,a,i,.7):clay.wash(body,bright,a,i,.49));
    ring(s,[0,-.47,z],.464,.016,deep,0,20);
    oval(s,[0,-.028,z-.484],[.176,.20,.021],deep,0,13,5);
    sprig(s,[0,-.023,z-.52],ivory,.647);
    const {rose,grip,r}=bedSpray;
    for(const side of [-1,1]){
      const p=(x,y,a=0)=>[x*side,y,a];
      tube(s,[p(.387,.233,.258),p(.788,.432,.131),p(.963,.451,.056),p(1.063,.412,.014),
        p(grip,.361),p(grip,.272),p(grip,-.272),p(grip,-.361),p(1.063,-.414,.014),
        p(.963,-.454,.056),p(.766,-.439,.143),p(.397,-.346,.263)],
        r,i=>i===5?reed:i===4||i===6?strap:clay.bisque,0,12,false);
    }
    tube(s,[[0,-.309,z+.363],[0,-.25,.984],[0,-.123,1.146],[0,.214,1.364],[0,.42,1.552],[0,.491,1.702]],
      [.182,.152,.114,.087,.066,.068],i=>i===1?deep:body,0,12,false);
    const axis=unit([0,.315,1]),back=t=>sub(rose,mul(axis,t));
    line(s,back(.241),back(.041),[.069,.193],roseCopper,steel,14);
    line(s,back(.053),rose,.201,pinCopper,steel,14);
    for(let j=0;j<9;j++){
      const a=j*TAU/8,d=j===8?0:.119;
      const p=add(rose,[d*cos(a),d*sin(a)*axis[2],-d*sin(a)*axis[1]]);
      line(s,p,add(p,mul(axis,.009)),.023,deep,0,6);
    }
  }
  function carryEar(s,e){
    const w=e===creelEar,b=e===trayEar||w,d=e.d,y=e.at[1],h=w?.405:.35;
    const row=[[w?1.053:b?.67:.277,b?.059:.211],[w?1.19:b?.741:.382,.205],[d-.078,y+h+.026],[d-.02,y+h+.018],
      [d,y+h],[d,y+h-.081],[d,y],[d,y-h+.081],[d,y-h],[d-.02,y-h-.018],[d-.078,y-h-.026],
      [w?1.173:b?.701:.379,b?-.319:-.31],[w?.912:b?.549:.291,b?-.344:-.295]];
    const p=row.map(([l,v])=>[l*e.axis[0],v,l*e.axis[2]]);
    const cane=rgb('#af6f40');
    tube(s,p,e.radius,i=>i===2||i===10?b?strap:clay.ink:b?cane:clay.celadon,0,14,false);
  }
  function basket(s,wide=false,folded=false){
    const reed=rgb('#cf914d'),honey=rgb('#efbb71'),rim=rgb('#925631');
    // 深色衬底封住缝隙，藤条随行高交替起伏。
    loft(s,[[-.459,0],[-.449,.499],[-.412,.548],[-.057,.663],[.04,.663],[.046,.603],[-.094,.57],[-.103,0]],24,
      (p,a,i)=>i>=5?strap:rim);
    for(let i=0;i<5;i++) {
      const y=-.445+i*.092,r=.546+i*.031;
      loft(s,[[y,r],[y+.021,r+.018],[y+.069,r+.033],[y+.09,r+.031]],32,(p,a,j,t)=>mix(reed,honey,.193+.078*sin(t*1.72)+.31*(j===2)),
        0,(p,a,j,t)=>{const k=1+((i+t)%2 ? .022:-.022);return [p[0]*k,p[1]+.012*sin(a*6),p[2]*k];});
    }
    for(let i=0;i<16;i++){
      const a=TAU*i/16;
      line(s,[.551*cos(a),-.435,.551*sin(a)],[.689*cos(a),.029,.689*sin(a)],[.024,.028],reed,0,5,false);
    }
    ring(s,[0,.046,0],.666,.051,honey,0,28);
    ring(s,[0,-.424,0],.54,.037,rim,0,24);
    if(wide||folded){
      const bail=Array.from({length:19},(_,i)=>[.714*cos(PI*i/18),.023-.161*sin(PI*i/18),.719*sin(PI*i/18)]);
      tube(s,bail,.029,rim,0,8,false);
      tube(s,bail.slice(6,13),.04,reed,0,8);
      for(const x of [-.699,.699])oval(s,[x,.012,0],[.056,.061,.052],gold,steel,9,5);
      if(wide)for(let j=0;j<s.P.length;j++)s.P[j]*=creelScale;
      return;
    }
    const handle=Array.from({length:17},(_,i)=>[.684*cos(PI*i/16),.784*sin(PI*i/16),.416*sin(PI*i/16)]);
    tube(s,handle,.056,rim,0,9,false);
    tube(s,handle.slice(4,13),.063,reed,0,9);
    for(const x of [-.674,.674])oval(s,[x,.033,-.027],[.079,.092,.051],gold,steel,8,4);
  }
  // 量杯内壁是一圈截锥。根据重力裁出一片水平奶面。只在倒奶这两秒计算十六层圆缺，
  // 到达杯沿时多余的量流走，扶正后用杯里实际剩下的量反求液位。
  const milkBowl={bottom:-.198,base:.231,rim:.241,inner:.284,outer:.327,lip:.26,count:14};
  function milkVolume(up,side,h){
    const b=milkBowl;
    let total=0;
    for(let i=0;i<16;i++){
      const t=(i+.5)/16,y=lerp(b.bottom,b.rim,t),r=lerp(b.base,b.inner,t);
      const c=(h-up*y)/max(.00001,r*side);
      if(c>=1)total+=r*r;
      else if(c> -1)total+=r*r*(.5+(Math.asin(c)+c*sqrt(1-c*c))/PI);
    }
    return total;
  }
  // 奶杯从瓶后往自己这侧倾倒，杯腹让开瓶颈。保持最终的竖直分量，剩下的奶量不变。
  const milkTilt=.68975,milkPitch=-.739;
  let milkDose;
  function milkSurface(f,returning,dose=1){
    const b=milkBowl,r=f.r,N=[r[1],r[4],r[7]],up=N[1],side=Math.hypot(N[0],N[2]);
    if(!milkDose){
      const c=cos(milkTilt)*cos(milkPitch),s=sqrt(1-c*c);
      milkDose=[milkVolume(1,0,.145),milkVolume(c,s,b.rim*c-b.inner*s)];
    }
    const target=milkDose[returning?1:0]*dose;
    let lo=b.bottom*up-b.base*side,hi=b.rim*up-b.inner*side;
    const spill=milkVolume(up,side,hi)<target;
    if(!spill)for(let i=0;i<11;i++){
      const h=(lo+hi)/2;
      if(milkVolume(up,side,h)<target)lo=h;else hi=h;
    }
    const rim=[],shape=new Shape();
    function slice(p,q){
      const y=a=>a[0]*N[0]+a[1]*up+a[2]*N[2];
      const x=y(p),z=y(q);
      if((x<hi)!==(z<hi))rim.push(mix(p,q,(hi-x)/(z-x)));
    }
    const step=TAU/b.count;
    for(let j=0;j<b.count;j++){
      const a=j*step,c=cos(a),s=sin(a),p=[b.base*c,b.bottom,b.base*s];
      slice(p,[b.inner*c,b.rim,b.inner*s]);
      slice(p,[b.base*cos(a+step),b.bottom,b.base*sin(a+step)]);
    }
    const mid=mul(rim.reduce(add,origin),1/rim.length),az=p=>Math.atan2(p[2]-mid[2],p[0]-mid[0]);
    rim.sort((a,b)=>az(a)-az(b));
    shape.vertex(mid,N,ivory,0);
    for(const q of rim)shape.vertex(q,N,mix(cream,ivory,.61+.296*sin(5*az(q))),0);
    for(let j=0;j<rim.length;j++)shape.I.push(0,1+(j+1)%rim.length,j+1);
    return {shape:shape.done(),spill};
  }
  // 量杯的最低点会沿杯沿滑动。沿相邻两段棱的真实端点插值，不突然跳到下一枚顶点。
  function milkOutlet(f){
    const b=milkBowl,step=TAU/b.count,angle=Math.atan2(-f.r[7],-f.r[1])/step;
    const k=Math.floor(angle),a=k*step,t=ramp(.076,.924,angle-k);
    return [b.outer*lerp(cos(a),cos(a+step),t),b.lip,b.outer*lerp(sin(a),sin(a+step),t)];
  }
  // 按果实在篮内落定时的实际最低点定位。长茎斜靠，底端落在深色衬布上。
  const seats=new Map();
  function harvestSeat(name){
    if(seats.has(name))return seats.get(name);
    const cob=name==='crop/corn',sun=name==='crop/sunflower';
    const size=cob?1.224:sun?1.139:.962;
    const turn=sun?.269:.393,pitch=sun?-.058:-.236;
    const r=rotation(turn,pitch),{P}=prop(name);
    let low=Infinity;
    for(let j=0;j<P.length;j+=3)low=min(low,r[1]*P[j]+r[4]*P[j+1]+r[7]*P[j+2]);
    const broad=['tomato','crop/melon','crop/pumpkin','crop/pepper','crop/eggplant'].includes(name);
    const seat={size,turn,pitch,broad,at:[name==='egg'?.211:.047,-.097-low*size,sun?.023:-.069]};
    seats.set(name,seat);
    return seat;
  }
  const jaws=new Map(),carriedFaces=new WeakMap();
  function pickerForm(name,first,shape,axes){
    const key=first?'firstEgg':name;
    const saved=shape?carriedFaces.get(shape):jaws.get(key);
    if(saved&&(!shape||abs(saved.turn[0]-axes[0])+abs(saved.turn[2]-axes[2])<1e-7))return saved;
    const seat=harvestSeat(name),r=rotation(seat.turn,seat.pitch);
    const turn=shape?axes:first?compose(rotation(0,0,-.82),r):r;
    const {P:v}=shape||prop(name),tips=[[99,0,0],[-99,0,0]];
    let width=0,floor=Infinity,back=Infinity;
    // 以真实表面的两条支撑平面定位软夹，左、右夹板的高度和进深并不相同。
    for(let i=0;i<v.length;i+=3){
      const p=rotate(turn,[v[i],v[i+1],v[i+2]]);
      floor=min(floor,p[1]);
      if(shape?.collar>0&&i>=3*shape.collar)continue;
      if(p[0]<tips[0][0])tips[0]=p;
      if(p[0]>tips[1][0])tips[1]=p;
      back=min(back,p[2]);width=max(width,Math.hypot(p[0],p[2]));
    }
    const data={turn,tips,floor,back,width,r:(tips[1][0]-tips[0][0])*.5};
    if(shape)carriedFaces.set(shape,data);else jaws.set(key,data);
    return data;
  }
  function sack(s,flour,mulch){
    const linen=rgb('#d4ab77'),dye=flour?rgb('#397580'):rgb('#a45435');
    loft(s,[[-.584,0],[-.571,.266],[-.484,.429],[-.243,.486],[.04,.46],[.19,.362],[.29,.337],
      [.412,.381],[.483,.435],[.492,.41],[.432,.374],[.373,.324],[.369,0]],24,
      (p,a,i)=>i>9?strap:mul(linen,.87+.128*sin(a*7+i*.51)+.099*cos(a*5)),cloth,
      (p,a,i)=>{const k=1+.042*sin(5*a-i*.34)+.016*cos(9*a);return [p[0]*k,p[1]+.039*sin(3*a)*ramp(.26,.47,p[1]),p[2]*k];});
    ring(s,[0,.239,0],.354,.033,dye,cloth,16);
    ring(s,[0,.303,0],.341,.019,gold,0,16);
    oval(s,[0,-.069,-.468],[.189,.18,.034],dye,cloth,14,5);
    sprig(s,[0,-.064,-.499],ivory,.685);
    if(mulch==='fieldSack')return;
    if(mulch){
      // 把提环缝到袋子近身一侧。食指和拇指绕在提环上，鼓起的袋腹不会挤进袖子。
      tube(s,[[-.28,-.353,-.219],[-.459,-.302,-.443],[-.46,-.267,-.675],
        [-.46,.179,-.675],[-.38,.237,-.424],[-.16,.247,-.278]],
        [.059,.052,.09,.09,.051,.052],strap,cloth,8);
    }
    if(flour)oval(s,[0,.425,0],[.37,.166,.363],ivory,0,14,6);
    else if(mulch&&mulch!=='seedSack'){
      const husk=mulch==='huskSack',shade=husk?rgb('#7a402a'):rgb('#b98b45');
      oval(s,[0,.406,0],[.355,.092,.355],shade,0,13,4);
      for(let i=0;i<33;i++){
        const a=i*2.4,r=sqrt(i/33)*.267,x=cos(a)*r,z=sin(a)*r;
        const y=.497-.154*r+.022*sin(a*5),col=mul(shade,1.08+.447*cos(i*3));
        const u=cos(a*5)*.069,v=sin(a*5)*.069;
        if(husk)tube(s,[[x-u,y+.021,z-v],[x,y,z],[x+u,y+.043,z+v]], [.014,.037,.014],col,0,5);
        else line(s,[x-u,y,z-v],[x+1.73*u,y+.085+.049*sin(a*3),z+v],.014,col,0,5);
      }
    }else fieldSeeds(s);
    }
    function fieldSeeds(s){
      for(let i=0;i<26;i++){
      const a=i*2.4,r=sqrt(i/26)*.309;
      oval(s,[cos(a)*r,.49-.185*r,sin(a)*r],[.064,.068,.073],i%3===0?honeyColor:gold,0,7,4,a);
    }
  }
  const honeyColor=rgb('#cc7927');
  function produce(s,name,open=false) {
    const apple=rgb('#d5452e'),green=rgb('#57934b'),red=rgb('#e85e43');
    if(name==='egg'){
      const start=s.I.length;
      loft(s,[[-.307,0],[-.287,.092],[-.237,.169],[-.16,.22],[-.051,.241],[.058,.229],[.181,.189],[.263,.143],[.321,.081],[.34,0]],
        16,(p,a,i)=>mix(rgb('#bd8353'),ivory,.165+.631*ramp(-.3,.21,p[1])+.129*cos(a)));
      // 在壳面上直接分出颜色斑。不另画凸出的珠子，提起和翻转时不会露出悬空的斑点。
      for(let j=0;j<13;j++){
        const at=start+3*(16+32*(1+j%5)+2*(7*j%16)+j%2),corners=s.I.slice(at,at+3);
        const read=(a,i)=>a.slice(i*3,i*3+3);
        const inside=corners.map((i,k)=>{
          const bary=a=>mix(read(a,i),mix(read(a,corners[(k+1)%3]),read(a,corners[(k+2)%3]),.51),.53+.044*cos(j));
          return s.vertex(bary(s.P),unit(bary(s.N)),mix(brass,bary(s.C),.23+.13*sin(j)),0);
        });
        s.I.splice(at,3,...inside);
        for(let k=0;k<3;k++){
          const l=(k+1)%3;
          s.I.push(corners[k],corners[l],inside[l],corners[k],inside[l],inside[k]);
        }
      }
    }else if(name==='apple'||name==='pear'||name==='peach'||name==='tomato'){
      const pear=name==='pear',peach=name==='peach';
      const hue=pear?rgb('#b3b347'):peach?rgb('#ed8c61'):name==='apple'?apple:red;
      const shoulder=pear ? .363:.197;
      loft(s,[[-.207,0],[-.22,.128],[-.153,.223],[-.037,.273],[.081,.278],
        [.184,pear ? .168:.255],[shoulder+.026,pear ? .099:.169],[shoulder,.059],[shoulder-.041,0]],16,
        (p,a,i)=>mix(hue,pear?cream:peach?ivory:gold,.035+.29*ramp(-.061,.216,p[1])+.089*cos(a)),
        0,(p,a,i)=>{const k=1+.038*cos(5*a);return [p[0]*k,p[1]+.018*sin(5*a),p[2]*k];});
      line(s,[0,shoulder-.04,0],[.042,shoulder+.147,.002],[.024,.019],strap,0,6);
      oval(s,[-.076,shoulder+.118,0],[.129,.048,.033],green,0,9,5,-.521,.2);
      if(name==='tomato')for(let i=0;i<4;i++){
        const a=i*PI/2;
        oval(s,[.07*cos(a),.206,.07*sin(a)],[.099,.022,.075],green,0,7,4,.15*cos(a));
      }
    }else if(name==='carrot'){
      loft(s,[[-.459,0],[-.393,.046],[-.126,.118],[.096,.169],[.166,.149],[.213,0]],11,(p,a,i)=>mix(honeyColor,red,.453+.19*cos(a)));
      for(let j=-1;j<2;j++)oval(s,[j*.078,.296,j*.016],[.061,.171,.034],j?green:mix(green,gold,.26),0,8,5,-j*.529);
    }else if(name==='milk'||name==='hive'){
      const milk=name==='milk',paint=milk?ivory:honeyColor;
      const neck=milk ? .139:.292;
      const top=open?[[.411,neck*.969]]:[[.416,0]];
      loft(s,[[-.469,0],[-.463,.263],[-.41,.323],[-.11,.314],[.157,.307],[.216,.297],[.32,neck],[.41,neck],...top],
        16,(p,a,i)=>mul(paint,.813+.14*max(0,-sin(a))+.119*cos(4*a)),steel);
      const inner=open?[[.432,neck*.817],[.304,neck*.819],[.276,neck*.836],[.262,0]]:[[.42,neck*.806],[.418,0]];
      loft(s,[[.37,neck*.92],[.402,neck*1.085],[.471,neck*1.091],[.476,neck*.866],...inner],14,
        (p,a,i)=>i>3?(open?mul(milk?teal:strap,i>4?.449:.874):milk?mix(teal,ivory,.54):strap):i===3?clay.ash:milk?clay.celadon:strap);
      ring(s,[0,.385,0],neck*1.081,.023,milk?clay.cobalt:clay.bisque,0,14);
      oval(s,[0,-.069,-.312],[.192,.166,.028],milk?teal:cream,cloth,14,6);
      if(milk)oval(s,[0,-.062,-.342],[.064,.103,.013],ivory,0,8,4);
      else{
        oval(s,[0,-.072,-.345],[.083,.053,.013],honeyColor,0,8,4);
        for(const x of [-.029,.029])line(s,[x,-.121,-.36],[x,-.026,-.36],.013,strap,0,5,false);
        for(const x of [-.051,.051])oval(s,[x,.017,-.35],[.05,.032,.013],gold,steel,6,4);
      }
    }else if(name==='fleece'){
      // 柄上留出整掌的直段，尾箍在小指下，不能把铜环压进指垫。
      line(s,[0,-1.081,0],[0,.115,0],.079,wood,0,10);
      ring(s,[0,-1.016,0],.085,.023,pinCopper,steel,10);
      oval(s,[0,.271,.02],[.346,.41,.111],wood,0,14,7);
      oval(s,[0,.271,.086],[.317,.373,.093],strap,0,14,7);
      for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
        if(abs(i)+abs(j)>3)continue;
        line(s,[i*.092,.27+j*.108,.123],[i*.098,.27+j*.11,.289],.03,cream,0,5);
      }
      oval(s,[0,.325,-.089],[.129,.155,.021],brass,steel,12,5);
      sprig(s,[0,.341,-.114],clay.bisque,.581);
    }else if(name==='wool'){
      for(let i=0;i<8;i++)oval(s,[cos(i*2.4)*.153,(i%4)*.085-.119,sin(i*2.4)*.129],[.182,.17,.159],mix(cream,ivory,i%2),0,9,5);
    }else if(name==='husk'){
      // 干果壳一面焦褐、一面浅赭。和播种共用抛撒方向，但保留脱壳后的开口。
      for(const side of [-1,1]){
        tube(s,[[-.069,.021,0],[-.034,-.012,.021*side],[.034,-.011,.029*side],[.063,.021,.019*side]],
          [.006,.019,.024,.004],rgb(side<0?'#b88159':'#835136'),0,5,false);
      }
    }else if(name==='stubble'){
      tube(s,[[-.179,.019,0],[-.041,-.007,.022],[.157,.048,.043]],[.012,.022,.015],gold,0,4,true);
    }else if(name==='wheat'||name==='feed'||name==='strawBunch'||name==='looseStraw'){
      const feed=name==='feed',loose=name==='looseStraw',straw=loose||name==='strawBunch',blade=feed?rgb('#60833c'):straw?rgb('#c3944c'):rgb('#c9832c');
      for(let j=0;j<(loose?19:9);j++){
        const a=j*2.4,x=.361*cos(a),z=.235*sin(a),h=.538+.043*(j%4);
        tube(s,[[(loose?.881:.52)*x,-.449,.6*z],[(loose?.751:.314)*x,-.041,.22*z],[x,h,z],[x*1.15,h+.297,z]],
          [.028,.024,feed ? .066:.013,.005],mix(blade,feed?green:gold,.21+.082*(j%9)),0,5,false);
        if(loose&&j%2===0){
          // 晒干的叶鞘在节上松开，外浅内深。送到较暗的鸡舍里仍能看出叶尖和茎的区别。
          const pale=mix(gold,cream,.231+.131*(j%5));
          tube(s,[[x*.49,.119,z*.42],[x*.87,.351,z*.82],[x*1.216,h-.064,z*.97],[x*1.374,h+.154,z*.92]],
            [.016,.049,.038,.003],pale,0,5,false);
        }
        if(!feed&&!straw)for(let i=0;i<5;i++){
          const side=i%2?1:-1;
          oval(s,[x*(1+i*.031)+side*.034,h+.063*i,z],[.046,.098,.053],mix(blade,cream,.197+.045*i),0,6,4,-side*.428);
        }
      }
      if(!loose)for(const y of [-.19,-.11])ring(s,[0,y,0],.186,.028,strap,0,14);
    }else if(name==='bun'){
      oval(s,origin,[.506,.357,.417],(x,y,z)=>mix(rgb('#ce7740'),cream,.09+.812*ramp(.046,-.835,y)),0,18,10);
      for(let i=0;i<13;i++){
        const a=i*2.4,r=.11+.049*(i%5);
        oval(s,[r*cos(a),.25-.22*r+r*.35*sin(a),-.301+.381*r+.058*sin(a)],[.021,.037,.014],ivory,0,6,4,a);
      }
    }else if(name==='logs'||name==='logs1'||name==='logs2'){
      const pieces=name==='logs1'?1:name==='logs2'?2:3;
      for(let i=0;i<pieces;i++){
        const y=i===2?.243:pieces<3?-.051:-.107,z=i===2||pieces===1?0:.23*(i?1:-1),x=.917+.079*i;
        line(s,[-x,y,z],[x,y,z],.242,(j,k)=>mix(wood,strap,.42+.41*sin(k*3.6)),0,13,false);
        for(const side of [-1,1]){
          const p=[x*side,y,z],q=[(x+.017)*side,y,z];
          line(s,p,q,.23,rgb('#ddad73'),0,13);ring(s,q,.148,.012,brass,0,13,[Y,Z],4);
        }
      }
      if(pieces>1)for(const x of [-.518,.518]){
        const points=Array.from({length:18},(_,i)=>[x,pieces===2?-.051+.29*sin(TAU*i/18):.067+.43*sin(TAU*i/18),.469*cos(TAU*i/18)]);
        tube(s,points,.042,brass,0,6,false,true);
      }
    }
  }
  // 背包进食沿用收获时的实物。半径和握点一起缩放，避免小颗果实落在两掌之间。
  const portions={
    apple:['apple',1.56],pear:['pear',1.46],peach:['peach',1.58],tomato:['tomato',1.55],
    carrot:['carrot',1.25,.134],henegg:['egg',1.43,.203],honeyjar:['hive',1.14,.251],freshmilk:['milk',1.14,.251],
    d_milkbread:['bun',1],d_onigiri:['meal/onigiri',1],biscuit:['meal/biscuit',1],jerky:['meal/jerky',1]
  };
  const meals={
    tuna:'#db8065',d_carrotsoup:'#e48035',d_tomatoegg:'#db482f',d_mash:'#ecd08c',d_salad:'#78a636',
    d_grilledfish:'#c6813d',d_fishsoup:'#f4e3c5',d_fruitcup:'#ffbc79',d_cornsoup:'#e9b94c',d_ratatouille:'#c35539',
    d_peasoup:'#89b34b',d_seagrapebowl:'#73a685',d_glowstew:'#a9a3e3',
    honey:'#d38631',applejuice:'#d49543',d_grapejuice:'#713d88',d_lavendertea:'#b991c0',d_melonslush:'#d44148',
    cake:'#e3ad64',d_pancake:'#d78e45',d_pumpkinpie:'#e58c3c',d_berrycake:'#db6b69',
    d_blueberryjam:'#543375',d_flowerjelly:'#e392ac'
  };
  function portion(id){
    if(!id)return portions.d_milkbread;
    if(Object.hasOwn(portions,id))return portions[id];
    if(PP.LIFE?.CROPS_IDS?.includes(id)){
      const r=id==='pea' ? .119 : id==='corn'||id==='eggplant' ? .188 : id==='melon'||id==='pumpkin' ? .306 : .233;
      return ['crop/'+id,min(1.52,.394/r),r];
    }
    return Object.hasOwn(meals,id)?['meal/'+id,1,.316]:portions.d_milkbread;
  }
  function meal(s,id){
    const crust=rgb('#b76335'),berry=rgb('#da483e'),leaf=rgb('#6da344');
    if(id==='onigiri'){
      loft(s,[[-.31,0],[-.3,.365,.18],[-.231,.447,.231],[-.13,.451,.247],[.053,.365,.222],[.31,.154,.152],[.354,.093,.09],[.369,0]],18,
        (p,a,i)=>i<5&&abs(p[0])<.153&&p[2]<0?shadow:mix(cream,ivory,.55+.28*cos(a)));
      oval(s,[0,-.082,-.217],[.136,.229,.043],rgb('#35443c'),0,10,5);
      for(let i=0;i<7;i++)oval(s,[.152*cos(i*2.39),.17+.063*sin(i*2.39),-.194+.026*sin(i*2.39)],[.018,.031,.012],brass,0,5,3,i);
      return;
    }
    if(id==='biscuit'||id==='jerky'){
      const meat=id==='jerky';
      oval(s,origin,[.47,meat ? .175:.385,.16],(x,y,z)=>mix(meat?rgb('#79312a'):crust,meat?crust:gold,.55+.41*y),0,16,8);
      for(let i=0;i<12;i++){
        const a=i*2.4,r=.135+.041*(i%5);
        oval(s,[r*cos(a),r*sin(a)*(meat ? .359:.778),-.158+.241*r*r],[.038,meat ? .02:.039,.022],meat?cream:strap,0,7,4,a);
      }
      return;
    }
    const hue=rgb(meals[id]);
    if(/cake|pie|jam|jelly/.test(id)){
      loft(s,[[-.238,0],[-.218,.332],[-.168,.413],[-.028,.422],[-.018,.417],[.051,.423],[.176,.419],[.217,.369],[.222,0]],20,
        (p,a,i)=>i===4?ivory:i>6?hue:mix(crust,cream,.245+.258*(i%3)));
      for(let i=0;i<8;i++){
        const a=i*TAU/8;
        oval(s,[.297*cos(a),.225,.297*sin(a)],[.065,.04,.065],ivory,0,7,4);
      }
      oval(s,[0,.264,0],[.121,.074,.119],id.includes('cake')?berry:hue,0,10,5);
      return;
    }
    const drink=/juice|tea|slush|honey/.test(id),h=drink ? .35:.153,r=drink ? .319:.463;
    loft(s,[[-h-.049,0],[-h-.046,.221],[-h,.243],[.04-h,r*.85],[h-.061,r],[h-.025,r],[h,r],[h,r-.036],[h-.039,r-.05],[h-.036,0]],18,
      (p,a,i)=>i>7?hue:i===6?clay.white:i===3?clay.bisque:i===4?clay.celadon:clay.ash);
    ring(s,[0,h-.085,0],r*.99,.012,clay.edge(clay.celadon,clay.ink,18),0,18);
    for(let i=0;i<(drink?4:13);i++){
      const a=i*2.4,k=r*(.18+.123*(i%5));
      oval(s,[k*cos(a),h-.04,k*sin(a)],[.068,.045,.048],drink?mix(hue,cream,.61):[hue,cream,leaf,gold,berry][i%5],0,7,4,a);
    }
  }
  // 每种食物只求一次掌托。球果、面饼和浅碗的口径差异很大，不能套用同一抓距。
  const cradlePoints=new Map();
  function cradle(name,side){
    let pair=cradlePoints.get(name);
    if(!pair){
      const {P}=prop(name);
      pair=[-1,1].map(hand=>{
        let high=-Infinity,index=0;
        for(let i=0;i<P.length;i+=3){
          const x=P[i],y=P[i+1],z=P[i+2];
          const projection=hand*x-.36*y-.24*z-.82*y*y-.36*z*z;
          if(projection>high){high=projection;index=i;}
        }
        return [P[index],P[index+1],P[index+2]];
      });
      cradlePoints.set(name,pair);
    }
    return pair[side<0?0:1];
  }
  // 带回的主花按盆栽同一花被、花萼建模，茎下留出一圈供夹头抓持。
  // 花冠基部贴到短梗顶。变换从世界右手系转入器物的右、上、前坐标。
  function gatheredSprig(s,plant){
    const [deep,lit,light,shade]=plant.c.map(rgb),cut=PP.CITY?.cutBloom?.(plant);
    if(plant.id==='glowshroom'){
      line(s,origin,[0,.532,0],[.11,.069],rgb('#ead5a8'),0,12);
      const cap=rgb('#285e6b'),edge=rgb('#83cdb7');
      loft(s,[[.456,0],[.431,.273],[.41,.311],[.436,.347],[.488,.339],[.59,.237],[.661,.102],[.677,0]],
        18,(p,a,i)=>(i<=1?rgb('#62917f'):i<=3?edge:mix(shade,cap,.226*(i-3)+.117*sin(5*a))));
      for(let j=0;j<12;j++){
        const a=j*TAU/12;
        line(s,[.046*cos(a),.442,.046*sin(a)],[.294*cos(a),.414,.294*sin(a)],.008,edge,0,4);
      }
      return;
    }
    if(plant.id==='mossball'){
      oval(s,[0,.183,0],[.31,.286,.314],(x,y)=>mix(deep,lit,.49+y*.32),0,18,10);
      for(let j=0;j<15;j++){
        const a=2.399*j,y=.54+.4*j/15,r=.289*sqrt(1-y*y);
        const p=[r*cos(a),.18+.274*y,r*sin(a)],q=add(p,[.053*cos(a),.074+.046*cos(a*7),.053*sin(a)]);
        line(s,p,q,.009,lit,0,4);
        oval(s,q,[.016,.029,.016],j%3?light:gold,0,6,4);
      }
      return;
    }
    line(s,[0,-.184,0],[0,.735,0],.037,deep,0,10);
    if(plant.bunch){
      for(let i=0;i<19;i++){
        const f=i/18,a=i*2.39,p=[.114*cos(a),.292+.564*f,.114*sin(a)],r=.103-.031*f;
        line(s,[0,p[1]-.04,0],p,.012,deep,0,5);
        oval(s,p,[r,r*.913,r],(x,y)=>mix(shade,light,.44+.28*f+.17*y),0,8,5);
      }
      return;
    }
    const fern=plant.id==='moonfern';
    for(let j=0;j<(fern?12:3);j++){
      const side=j%2?-1:1,t=j/(fern?11:3),y=.227+t*(fern?.49:.233),l=fern?.25-.135*t:.28-.133*t;
      harvestBlade(s,(f,d)=>[side*f*l,y+f*.106+sin(f*PI)*.035,
        .046*f*side+(d*(fern?.042:.084)+.029*(1-Math.abs(d)))*sin(PI*f)],deep,lit,[0,1,0]);
    }
    if(fern){
      const stem=Array.from({length:14},(_,i)=>{
        const f=i/13,a=PI*(f*2.16-.5),r=.146-.096*f;
        return [cos(a)*r,.879+sin(a)*r,0];
      });
      tube(s,stem,.022,lit,0,6);
      oval(s,stem.at(-1),[.032,.038,.024],light,0,8,5);
      return;
    }
    if(!cut){
      // 独立角色校样未加载场景时仍保留枝端体积。
      oval(s,[0,.746,0],[.188,.178,.211],light,0,9,6);
      return;
    }
    const {m,base,start,end}=cut,K=2.83/1.155;
    let span=0;
    const pos=i=>[(base[0]-m.p[i])*K,m.p[i+2]-base[2],(m.p[i+1]-base[1])*K];
    for(let i=start*3;i<end*3;i+=3)span=max(span,Math.hypot(...pos(i)));
    for(let i=start*3;i<end*3;i+=3){
      const p=mul(pos(i),.412/span);p[1]+=.735;
      const n=unit([-m.n[i],m.n[i+2],m.n[i+1]]);
      const a=s.vertex(p,n,[m.c[i],m.c[i+1],m.c[i+2]],m.m[i/3]%32);
      s.I.push(a);
    }
  }
  function prop(name,twig){
    const key=twig?.kind?name+'/'+twig.kind:name;
    if(props.has(key))return props.get(key);
    const s=new Shape();
    switch(name){
      case 'filbert':{
        // 柳木授粉笔。掌心捏着缠线的短柄，笔管接在拇指上方的小铜珠上。
        line(s,[0,-.466,0],[0,.487,0],.071,wood,0,14);
        for(const y of [-.421,.427])ring(s,[0,y,0],.078,.019,gold,steel,13);
        oval(s,[0,-.47,0],[.081,.069,.081],strap,cloth,10,6);
        tube(s,[[0,.462,0],[0,.548,.059],[0,.58,.178],[0,.58,.314]],.066,brass,steel,10);
        oval(s,[0,.58,.314],[.091,.095,.101],strap,cloth,12,7);
        break;
      }
      case 'filbertTip':{
        // 金箍外深、笔心浅，端点和授粉判定都在轴向 .737。
        line(s,[0,0,0],[0,.379,0],[.066,.093],gold,steel,12);
        for(const y of [.058,.277,.354])ring(s,[0,y,0],y<.14?.067:.088,.012,strap,steel,12);
        loft(s,[[.341,.083],[.412,.104],[.549,.131],[.676,.086],[.737,0]],14,
          (p,a,i,j)=>mix(rgb('#82452e'),rgb('#ffe6a5'),clamp(.142+i*.198+.183*sin(j*2.173))),cloth);
        break;
      }
      case 'can':watering(s);break;
      case 'pail':pail(s);break;
      case 'trowel':trowel(s);break;
      case 'gardenSpade':gardenSpade(s);break;
      case 'worm':earthworm(s);break;
      case 'soil':
        for(let j=0;j<7;j++)oval(s,[.096*sin(j*2.4),.181*cos(j*2.4),-.025+.013*sin(j*3.8)],
          [.104,.141,.064],mix(wood,shadow,.324+.213*cos(j*1.854)),0,7,4,j);
        break;
      case 'drop':oval(s,origin,[.028,.073,.029],(x,y,z)=>mix(rgb('#58b5d2'),rgb('#e8ffff'),.54+.411*y),steel,6,4);break;
      case 'grain':oval(s,origin,[.036,.056,.033],gold,0,6,4,.38);break;
      case 'pouch':case 'flour':sack(s,name==='flour');break;
      case 'fieldSack':sack(s,false,name);break;
      case 'fieldSeeds':fieldSeeds(s);break;
      case 'strawSack':case 'huskSack':case 'seedSack':sack(s,false,name);break;
      case 'basket':basket(s);break;
      case 'pickerGrip':{
        // 胡桃木横柄，板机藏在根部。转轴伸到手背前方，杆头俯仰不会让指节蹭过铜套。
        line(s,[0,-.449,0],[0,.463,0],.071,wood,0,14);
        for(const q of [-.426,.413])ring(s,[0,q,0],.077,.021,gold,steel,14);
        oval(s,[0,-.453,0],[.081,.064,.081],strap,cloth,10,6);
        tube(s,[[0,.439,0],[0,.53,.027],[0,.559,.124],[0,.559,.349]],.071,brass,steel,10);
        line(s,[-.112,.559,.349],[.112,.559,.349],.094,strap,steel,10);
        for(const x of [-.123,.123])oval(s,[x,.559,.349],[.021,.066,.066],gold,steel,9,5);
        break;
      }
      case 'pickingCane':{
        // 四节相扣的竹管。只沿杆轴改变伸出长度，手边木柄和末端软夹的直径保持不变。
        for(let i=0;i<4;i++){
          const r=.056-.007*i,p=i/4,q=p+.25;
          line(s,[0,0,p],[0,0,q],r,i%2?rgb('#c38750'):rgb('#d9ab69'),0,8,false);
          line(s,[0,0,q-.019],[0,0,q],r+.009,i%2?brass:strap,steel,9,false);
          line(s,[0,0,q-.024],[0,0,q-.019],r+.012,gold,steel,9,false);
        }
        break;
      }
      case 'pickerRib':line(s,origin,Z,.022,brass,steel,8);break;
      case 'pickerPad':{
        // 夹板内侧一层厚软布，夹蛋时不会有金属尖刺。
        loft(s,[[-.113,0],[-.105,.034],[-.062,.043],[.053,.043],[.103,.035],[.119,0]],
          10,(p,a,i)=>i===1||i===4?gold:mix(cream,rgb('#c1935b'),.39+.117*cos(7*a)),cloth);
        break;
      }
      case 'pickerPin':oval(s,origin,[.063,.063,.063],gold,steel,8,5);break;
      case 'pickingBasket':basket(s,true);carryEar(s,creelEar);break;
      case 'bedCan':bedCan(s);break;
      case 'woolBasket':basket(s,false,true);carryEar(s,trayEar);break;
      case 'sideBasket':basket(s);carryEar(s,trayEar);break;
      case 'milkJar':case 'honeyJar':produce(s,name==='milkJar'?'milk':'hive');carryEar(s,jarEar);break;
      case 'openMilkJar':case 'openHoneyJar':produce(s,name==='openMilkJar'?'milk':'hive',true);carryEar(s,jarEar);break;
      case 'filledMilk':case 'filledHoney':{
        const milk=name==='filledMilk',r=milk?.114:.24;
        loft(s,[[-.014,r],[0,r],[.004,r*.83],[.006,0]],14,
          (p,a,i)=>milk?mix(cream,ivory,.714+.176*cos(a)):mix(honeyColor,gold,.27+.34*cos(a)+.036*i));
        break;
      }
      case 'leaf':canopy(s);break;
      case 'rope':
        line(s,origin,X,.021,(i,j)=>j%2?rgb('#b17b40'):gold,0,6,false);break;
      case 'knot':
        oval(s,origin,[.074,.087,.078],strap,0,8,5);
        ring(s,[0,.014,0],.067,.022,gold,steel,9,[X,Z],4);break;
      case 'pole':
        line(s,[-1,0,0],[1,0,0],.081,(i,j)=>mix(wood,brass,.382+.326*cos(j*1.889)),0,12,false);
        break;
      case 'grip':
        line(s,[-.428,0,0],[.786,0,0],.103,strap,0,12);
        for(const x of [-.427,-.362,.523,.697,.772]){
          ring(s,[x,0,0],.099,.016,gold,steel,12,[Y,Z]);
        }
        oval(s,[.803,0,0],[.063,.115,.114],brass,steel,10,6);
        break;
      case 'rod':rod(s);break;
      case 'dipper':case 'gatherDipper':{
        const d=name==='gatherDipper'?.373:0;
        line(s,[-.47-d,0,0],[.596,0,0],.049,wood,0,10);
        if(d)for(const x of [-.433,-.381])ring(s,[x,0,0],.052,.013,brass,steel,9,[Y,Z],4);
        for(let j=-2;j<=2;j++){
          line(s,[-.487-d+j*.068,0,0],[-.441-d+j*.068,0,0],.154-.013*abs(j),honeyColor,0,11);
        }
        line(s,[-.604-d,0,0],[-.321-d,0,0],.096,wood,0,11);
        oval(s,[-.535-d,-.13,0],[.048,.092,.053],gold,steel,8,5);break;
      }
      case 'dropMilk':oval(s,origin,[.038,.107,.039],ivory,0,7,5);break;
      case 'nectar':oval(s,origin,[.042,.077,.042],gold,steel,7,5);break;
      case 'fieldSpade':case 'fieldHook':case 'fieldScoop':{
        // X 从握柄指向工作端。刀、钩与浅勺各有独立的刃型。榉木末端包铜，凹槽里一匝旧绳。
        const timber=rgb('#905536'),ferrule=rgb('#b18a57'),iron=rgb('#718281'),light=rgb('#d5cfaf');
        // 刃长随各自工位而定。铜尾只越过小指，不能把铲身的全部伸缩量再接到袖子里。
        const end=name==='fieldHook'?.141:.077,start=end*(name==='fieldHook'?.76:.78);
        line(s,[.004-end,0,0],[.361,0,0],[.054,.046],timber,0,10);
        line(s,[-end,0,0],[-start,0,0],[.057,.061],ferrule,steel,9);
        line(s,[.311,0,0],[.463,0,0],[.054,.037],ferrule,steel,10);
        for(let j=0;j<3;j++)line(s,[.204+.031*j,0,0],[.229+.031*j,0,0],.057,j===1?strap:gold,0,9);
        if(name==='fieldHook'){
          line(s,[.422,0,0],[.698,0,0],[.034,.026],iron,steel);
          for(const side of [-1,1]){
            const y=.068*side;
            tube(s,[[.649,0,0],[.731,y*.84,.018],[.904,y,.051],[.986,y*.477,.021],[1,0,0]],
              [.024,.027,.023,.016,.007],side>0?iron:light,steel,7);
          }
          oval(s,[.688,0,0],[.035,.063,.053],ferrule,steel,7,4);
        }else{
          const small=name==='fieldScoop';
          line(s,[.437,0,0],[.677,0,0],[.033,.024],iron,steel);
          const start=small?.552:.464,w=small?.116:.152;
          for(let n=0;n<2;n++){
            let prev;
            for(let j=0;j<=10;j++){
              const f=j/10,a=start+(1-start)*f,d=sin(PI*f)**.59;
              const now=[];
              for(let i=-3;i<=3;i++){
                const t=i/3,shape=(t*t-.647)*d*(small?.102:.073)-.028*sin(f*PI*2);
                const color=n?iron:Math.abs(i)===3?light:small?rgb('#cd9c63'):rgb('#a4b3ad');
                now.push(s.vertex([a,t*w*d,shape-(n?.017:0)],unit([0,-t*.76,n?-1:1]),color,steel));
              }
              if(prev)for(let i=0;i<6;i++){
                const A=prev[i],B=prev[i+1],C=now[i+1],D=now[i];
                if(n)s.I.push(A,B,D,B,C,D);else s.I.push(A,D,B,B,D,C);
              }
              prev=now;
            }
          }
        }
        break;
      }
      case 'felt':
        tube(s,[[.0585,-1.312,.0367],[.044,-.725,.018],[0,0,0]],.054,rgb('#94623c'),0,9);
        oval(s,[0,0,0],[.177,.213,.168],rgb('#d9b385'),cloth,10,7);
        for(let i=0;i<4;i++)ring(s,[.01,-.265-i*.06,0],.059,.016,i===2?gold:strap,cloth,9);
        break;
      case 'dryPail':pail(s,true);break;
      case 'dryJug':dryJug(s);break;
      case 'fieldFry':{
        const fin=rgb('#c87547'),belly=rgb('#f4bb62');
        oval(s,[0,0,0],[.096,.036,.029],belly,0,8,4);
        oval(s,[-.11,0,0],[.037,.018,.051],fin,0,7,4);
        for(const side of [-1,1])oval(s,[.048,.024,side*.018],[.013,.011,.009],shadow,0,5,3);
        break;
      }
      case 'fieldKelp':case 'fieldBraid':{
        // 新藻束和冲净的断线共用拇指的固定握口。绑上苇绳后才出现绞线。
        const cut=name==='fieldKelp';
        for(let j=0;j<4;j++){
          const y=.016+j*.047;
          oval(s,[.066+.051*cos(3.7*j),y,.109*sin(j*2.417)],[.116,.026,.063],
            rgb(j%2?'#6f9659':'#487d67'),cloth,8,4,.16*j,.29*sin(3.1*j));
        }
        for(let i=0;i<5;i++)ring(s,[0,-.061+i*.033,0],.15+.011*sin(i*2.489),.019,
          cut||i%2?rgb('#52735a'):rgb('#caa46b'),cloth,17);
        tube(s,[[.14,.067,.04],[.165,-.082,.029],[.129,-.193,.051],[.102,-.246,.037]],.018,
          cut?rgb('#7f934a'):strap,cloth,5);
        break;
      }
      case 'fieldSalt':
        for(let j=0;j<5;j++){
          const a=j*2.411;
          oval(s,[.035*cos(a),.023*sin(a)+.005,.029*sin(1.89*j)],[.031,.041,.026],
            j%2?cream:rgb('#c7d7cb'),steel,4,3,.74*sin(a),.43*cos(a));
        }
        break;
      case 'fieldLine':
        for(let i=0;i<7;i++)ring(s,[0,-.071+i*.023,0],.151+.012*sin(i*2.48),.016,i%3?rgb('#cead70'):strap,0,18);
        tube(s,[[.11,.058,-.109],[.101,-.132,-.237],[.06,-.232,-.242],[.01,-.38,-.183]],.013,strap,0,5);break;
      case 'fieldReeds':{
        // 掌握的是麻绳裹紧的秆节。上部折起的叶面和分叉下垂的湿根都从这根束芯延伸。
        const reed=rgb('#728d51'),leaf=rgb('#95a958'),coir=rgb('#b78a54'),pale=rgb('#d8b475');
        const top=rgb('#b0bf60'),deep=rgb('#446949');
        tube(s,[[0,-.345,0],[0,-.224,0],[0,.211,0],[0,.337,0]],
          [.093,.107,.107,.089],(i,j,a)=>mix(i===0?deep:coir,i===3?reed:pale,.318+.19*sin(a*2.09+i)),cloth,12,false);
        for(let j=0;j<7;j++){
          const a=j*2.39996,x=cos(a),z=sin(a),h=.643+.826*(.5+.5*sin(j*4.87+.23));
          const lower=[.068*x,-.279,.068*z],end=[.093*x,-2.341,.094*z];
          tube(s,[lower,[.112*x,-1.399,.124*z],end],[.022,.043,.034],(i,b)=>mix(i?reed:deep,leaf,b%4*.12),0,5,false);
          // 长叶的折线沿中脉，一侧向内卷，末端有不同的下垂量。保留两片浅枯黄的旧叶尖。
          let prev;
          const reach=.292+.46*(.5+.5*cos(a*4.719)),age=j===0||j===5;
          for(let i=0;i<=7;i++){
            const u=i/7,r=.044+reach*(.17*u+.83*u*u),lift=.435+h*u-(.237+.646*reach)*u**4;
            const w=.006+.1*(1-.214*j/7)*sin(PI*(u*.833+.1667))**.8;
            const turn=a+.428*u,dx=cos(turn),dz=sin(turn);
            const row=[-1,0,1].map(side=>{
              const fold=w*abs(side)*.499;
              const normal=unit([dx+.43*dz*side,.021+.677*u,-.43*dx*side+dz]);
              const hue=mix(j%3?deep:reed,age&&i===7?coir:side<0?leaf:top,.281+.674*u);
              return s.vertex([r*x-w*side*dz-fold*dx+.224*u,lift-fold,r*z+w*side*dx-fold*dz+.218*u],normal,hue,0);
            });
            if(prev)for(let k=0;k<2;k++)s.I.push(prev[k],row[k],row[k+1],prev[k],row[k+1],prev[k+1]);
            prev=row;
          }
          const tail=[.172*x,-2.612,.161*z];
          // 从泥芯边缘才分叉。原来一片从茎底直接连到根弯，折向土面时旁缘像一块平直的木片。
          tube(s,[end,[.119*x,-2.479,.108*z],tail,[.201*x-.047*z,-2.783,.183*z+.01*x],[.2*x,-2.931-.058*sin(a),.17*z]],
            [.042,.032,.027,.015,.003],j%2?coir:pale,0,4,false);
        }
        tube(s,[[0,.291,0],[0,.451,0]],.079,reed,0,8,false);
        // 松叶垫把根系挡在外层，中心裹着一小撮深褐湿泥，根尖长过泥芯。
        oval(s,[0,-2.448,0],[.151,.257,.147],rgb('#614f38'),0,8,6);
        for(const y of [-2.299,-2.205,-.329,.321])ring(s,[0,y,0],y<-.7?.114:.102,.019,y<0?strap:coir,cloth,10,[X,Z],4);
        tube(s,[[.013,.291,0],[.057,1.091,.057],[.139,1.617,.177]],.018,reed,0,5,false);
        // 岸上老香蒲才有褐色棒穗。手里的幼苇正在展叶，笋尖卷在一片带浅脉的叶鞘里。
        tube(s,[[.116,1.502,.148],[.12,1.538,.154],[.136,1.641,.173],[.15,1.71,.193],[.158,1.746,.192]],
          [.018,.038,.034,.017,.002],(i,j)=>mix(j===2?deep:reed,j===6?pale:top,.144+.142*i+.106*cos(j+i)),0,7,false);
        break;
      }
      case 'fieldBlend':case 'fieldWrapper':{
        // 松果留作炉下引火，花茶用旧纸折成一小包，细绳束住外翻的两片纸角。
        const paper=rgb('#dec697'),wax=rgb('#99513a'),leaf=rgb('#788855');
        loft(s,[[-.154,0],[-.14,.084,.057],[-.057,.166,.103],[.251,.225,.141],
          [.302,.196,.123],[.194,.151,.088],[.121,0]],11,
          (p,a,i,j)=>i>4?strap:mul(paper,.933+.054*sin(4*a)),cloth,
          ([x,y,z],a,i)=>[x,y+(i===3||i===4?.118*cos(a*3+.442):0),z]);
        for(let j=0;j<3;j++){
          const pts=Array.from({length:14},(_,k)=>[.194*cos(k*TAU/14),.07+.019*j,.122*sin(k*TAU/14)]);
          tube(s,pts,.011,j===1?wax:strap,cloth,4,false,true);
        }
        oval(s,[.053,.078,-.128],[.059,.065,.014],wax,0,9,4);
        if(name==='fieldWrapper')break;
        for(let j=0;j<4;j++){
          const a=j*2.4,h=.296+.137*cos(j*.898),x=.105*cos(a),z=.066*sin(a);
          line(s,[.017,.161,0],[x,h,z],.011,leaf,0,5);
          oval(s,[x*.542,(h+.161)*.5,z*.497],[.077,.028,.034],leaf,0,6,4,.744*cos(a));
          for(let k=0;k<5;k++){
            const b=k*TAU/5;
            oval(s,[x+.053*cos(b),h+.053*sin(b),z],[.048,.032,.031],j%2?ivory:rgb('#c97c73'),0,6,4,b);
          }
          oval(s,[x,h,z-.02],[.036,.039,.036],gold,0,7,4);
        }
        break;
      }
      case 'fieldKernel':
        oval(s,[0,0,0],[.028,.045,.023],gold,0,6,4);break;
      case 'fieldNut':
        oval(s,[0,.019,0],[.119,.192,.125],rgb('#ae683b'),0,11,7);
        oval(s,[0,.136,0],[.127,.092,.132],rgb('#705138'),0,11,5);
        tube(s,[[0,.163,0],[.007,.234,0],[.047,.255,0]],.023,strap,0,5);break;
      case 'dryTwig':case 'duneTwig':case 'birchTwig':{
        const model=twig||PP.WILDLANDS.twigModel;
        const bark=model.bark(name==='birchTwig'?'birch':name==='duneTwig'?'cactus':'oak');
        for(const [chain,r,cut] of model.runs){
          const col=rgb(cut||bark);
          tube(s,chain.map(i=>model.points[i]),r,(k,n,g)=>mix(col,wood,.087+.061*k+.079*sin(g*3)),0,8);
        }
        break;
      }
      case 'fieldBough':
        tube(s,[[.011,-.122,0],[0,.175,0],[.084,.434,.024],[.041,.607,.027]],.015,rgb('#697342'),0,5);
        for(let i=0;i<8;i++){
          const q=i%2?1:-1;
          oval(s,[q*.133+.042,.221+i*.046,.047],[.195-i*.009,.048,.042],rgb(i%2?'#7b934e':'#658446'),0,7,5,q*.396);
        }break;
      case 'fieldCone':{
        // 以指根为原点。手持坐标系里的 Y 是上方，朝前的轴为 -Z。
        const at=(x,y,z)=>[.151*x,-.031+.215*z,-.149*y];
        const face=(a,b,c,col)=>{
          const n=unit(cross(sub(b,a),sub(c,a))),d=rgb(col);
          s.I.push(s.vertex(a,n,d,0),s.vertex(b,n,d,0),s.vertex(c,n,d,0));
        };
        if(PP.FIELD_ART?.pineCone)PP.FIELD_ART.pineCone(at,face,1.4);
        else loft(s,[[-.028,0],[.072,.139],[.217,.14],[.382,.072],[.46,0]],9,wood);
        break;
      }
      case 'fieldTea':{
        const shale=rgb('#344744'),jade=rgb('#527069'),celadon=rgb('#91a28a'),lip=rgb('#d09859');
        const rows=[[-.327,0],[-.325,.183],[-.307,.218],[-.264,.202],[-.251,.209],[-.21,.253],
          [-.164,.283],[-.136,.282],[-.116,.281],[.127,.354],[.147,.36],[.161,.364],[.184,.365],
          [.212,.373],[.238,.368],[.248,.345],[.232,.307],[.217,.303],[.183,.294],
          [.155,.288],[-.074,.231],[-.176,.205],[-.209,.197],[-.211,.163],[-.212,.143],
          [-.213,.127],[-.214,.094],[-.215,.031],[-.215,0]];
        // 浅蜜釉往下连到封底的小花押。避开深青外釉和金属反射造成的空洞感。
        const biscuit=rgb('#e0bc92'),ochre=rgb('#c08f5e'),linen=rgb('#efd3a9');
        const tones=[shale,shale,strap,shale,lip,jade,jade,celadon,shale,jade,celadon,jade,shale,lip,lip,
          rgb('#e0b577'),linen,biscuit,ochre,biscuit,rgb('#d4a47d'),ochre,biscuit,linen,ochre,biscuit,linen,ochre,lip];
        const inner=s.M.length+1+15*28;
        loft(s,rows,28,(p,a,i)=>mul(tones[i],.952+.032*cos(a*4+.067*i)+.021*sin(11*a+1.451*i)),steel,
          (p,a,i)=>{if(i===26){const k=.912+.245*cos(5*a+.41);p[0]*=k;p[2]*=k;}return p;});
        for(let i=inner;i<s.M.length;i++)s.M[i]=0;
        const ear=Array.from({length:14},(_,i)=>{
          const a=i*PI/13;
          return [.286+.041*cos(a)+.226*sin(a),-.012+.172*cos(a),0];
        });
        tube(s,ear,ear.map((p,i)=>.038+.031*(1-sin(i*PI/13))),jade,steel,8,false);
        // 深釉上的一枝雪花，沿杯身弧面起伏。
        const paint=(a,y)=>[(.324+.298*y)*sin(a),y,-(.324+.298*y)*cos(a)];
        tube(s,[paint(.134,-.117),paint(-.051,-.058),paint(-.213,.073)],[.009,.011,.006],celadon,0,5,false);
        for(let k=0;k<4;k++){
          const side=k%2?1:-1,a=.086-k*.076,y=-.095+.038*k;
          tube(s,[paint(a,y),paint(a+side*.114,y+.019),paint(a+side*.211,y+.074)],
            [.005,.023,.002],k<2?celadon:rgb('#c2bf94'),0,5,false);
        }
        for(let j=0;j<5;j++){
          const a=TAU*j/5;
          oval(s,paint(-.198+.122*cos(a),.062+.029*sin(a)),[.031,.017,.014],cream,0,6,4,a);
        }
        oval(s,paint(-.198,.062),[.022,.021,.021],lip,0,6,4);
        break;
      }
      case 'fieldSpring':
        line(s,[-.5,0,0],[.5,0,0],[.023,.022],(i,j,a)=>mix(rgb('#66a7bc'),rgb('#e9f7ef'),
          .49+.418*cos(a+.275)),steel,8,false);
        break;
      case 'teaBloom':
        line(s,[-.5,0,0],[.5,0,0],[.018,.023],(i,j,a)=>mix(rgb('#983733'),rgb('#ecaa7f'),.487+.394*cos(a+.517)),steel,7,false);
        break;
      case 'teaAmber':
        line(s,[-.5,0,0],[.5,0,0],[.018,.023],(i,j,a)=>mix(rgb('#9e4723'),rgb('#e8a74c'),.487+.394*cos(a+.517)),steel,7,false);
        break;
      case 'teaSprig':
        oval(s,[.027,.002,.013],[.063,.008,.025],rgb('#7d813d'),0,8,4);
        oval(s,[-.038,.003,-.014],[.041,.012,.027],rgb('#e29974'),0,7,4);
        oval(s,[-.039,.008,.021],[.049,.009,.016],rgb('#f4cea2'),0,7,4);
        break;
      case 'cup':{
        const b=milkBowl;
        loft(s,[[-.253,0],[-.25,.236],[-.198,.271],[.221,.323],[b.lip,b.outer],[b.rim,b.inner],
          [b.bottom,b.base],[b.bottom,0]],b.count,(p,a,i)=>i<2?clay.bisque:i===2?clay.ink:
            i===3?clay.wash(clay.celadon,clay.sage,a,i,.61):clay.wash(clay.white,clay.sage,a,i,i===4?.67:.33));
        // 量杯耳两头打弯接进杯壁。拇指从釉面外侧绕回，三根指垫握住中间同轴的直段。
        tube(s,[[.301,.189,0],[.364,.207,0],[.502,.374,0],[.557,.36,0],[.574,.339,0],
          [.574,.264,0],[.574,0,0],[.574,-.264,0],[.574,-.339,0],[.557,-.36,0],
          [.502,-.374,0],[.351,-.178,0],[.262,-.139,0]],.052,
            (i,j,b)=>clay.wash(clay.ash,clay.celadon,b,i,i<2||i>9?.73:.22),0,14,false);
        ring(s,[0,-.178,0],.274,.017,clay.edge(clay.ink,clay.celadon,14),0,14);break;
      }
      case 'handle':winder(s);break;
      default:
        if(name.startsWith('sprout-')){
          gatheredSprig(s,PP.LIFE.PL[name.slice(7)]);
          break;
        }
        if(name.startsWith('crop/'))crop(s,name.slice(5));
        else if(name.startsWith('meal/'))meal(s,name.slice(5));
        else produce(s,name);
    }
    const g=s.done();props.set(key,g);return g;
  }
  // 手腕和袖口分开定向。手臂始终朝身体一侧延伸，手掌可以朝上托、向内扣或翻转划水。
  // 只保存活动镜头的动作阶段。低帧率下也从实际收伞、收竿的首帧开始回收。
  const history=new WeakMap();
  function trailing(h,now,key,active,duration,cancel){
    if(active){h[key]=-1;return 1;}
    if(cancel||h[key]==null){h[key]=null;return 0;}
    if(h[key]===-1)h[key]=now;
    const t=now-h[key];
    if(t<0||t>=duration){h[key]=null;return 0;}
    return 1-ramp(0,duration,t);
  }
  // 专项动作共享现有的镜头、握点、材质和缓冲区，首次使用才构造道具模板。
  let coffeeModels,hearthModels;
  function coffeeKit(){
    return coffeeModels ||= PP.COFFEE_HANDS?.({Shape,loft,line,oval,tube,ring,sprig,clay,rgb,rotation,frame,orient,
      pt,child,cross,unit,add,sub,mul,mix,clamp,lerp,ramp,steel,cloth,origin,X,Y,Z,ID});
  }
  // 伞心到外缘沿伞骨起弧。骨间的油纸受拉力微微内凹，里外包边和铜尾珠共用边界。
  const shades=new Map();
  function parasol(key){
    if(shades.has(key))return shades.get(key);
    const s=new Shape(),ink=rgb(({4:'984438',5:'315366',6:'a26931'})[key]||'315366');
    const pale=rgb(({4:'ed9870',5:'8faea9',6:'edb964'})[key]||'8faea9');
    const thread=mix(cream,pale,.16),edge=mix(wood,shadow,.5);
    const sky=(r,a)=>{
      const taut=(1-cos(10*a))*.5;
      return 10.286-3.346*r*r-.112*r-.214*taut*r;
    };
    const at=(r,a,h=0)=>{
      const d=r*(9.364+.227*cos(10*a));
      return [d*cos(a),sky(r,a)+h,d*sin(a)];
    };
    const rings=[0,.41,.618,.735,.793,.888,.91,.927,.935,.951,.96,.979,1];
    loft(s,rings.map(r=>[10.286,r]),80,(p,a,i,j)=>{
      const rib=(j%8)/8,high=(j>>3)%2;
      const k=.206+.242*cos(rib*2*PI)+.066*high+.149*(1-rings[i]);
      let c=mix(ink,pale,k);
      if(i===6||i===10)c=mix(c,thread,.71);
      if(i===7||i===9)c=mix(c,edge,.46);
      if(i===11)c=mix(c,thread,.92);
      if(i===12)c=edge;
      return c;
    },0,(p,a,i)=>at(rings[i],a));
    for(let i=0;i<10;i++){
      const a=i*TAU/10;
      const rib=[0,.41,.618,.735,.793,.888,.91,.96,1].map(r=>at(r,a,-.037));
      tube(s,rib,.049,edge,0,6,false);
      line(s,[0,6.31,0],at(.503,a,-.162),.032,wood,0,5,false);
      oval(s,at(1,a,-.064),[.074,.124,.077],gold,steel,7,4);
      for(let j=0;j<3;j++){
        const b=(i+(j+1)*.25)*TAU/10;
        line(s,at(.966,b-.026,-.01),at(.966,b+.026,-.01),.016,edge,0,4,false);
      }
    }
    const parts=[[-.674,.097,wood],[-.564,.142,brass],[-.488,.141,gold],
      [-.455,.114,strap],[.382,.118,strap],[.455,.139,wood],[.493,.143,brass],[.536,.117,gold],
      [.613,.064,wood],[5.94,.052,wood],[6.019,.106,brass],[6.445,.119,edge],[6.494,.11,brass],
      [6.584,.057,wood],[10.24,.064,wood],[10.4,.115,brass]];
    loft(s,parts.map(([a,r,c])=>[a,r,r,0,0,c]),12,wood);
    for(let i=0;i<8;i++)ring(s,[0,-.374+i*.097,0],.119,.009,mix(wood,strap,.5),0,10,[X,Z],4);
    const hook=Array.from({length:17},(_,i)=>{
      const a=i*.264;
      return [.307*(1-cos(a)),-.663-.358*sin(a),.067*(1-cos(a))];
    });
    tube(s,hook,.093,wood,0,9);oval(s,hook.at(-1),[.092,.109,.094],brass,steel,9,5);
    const model=s.done();shades.set(key,model);
    return model;
  }
    function fieldKit(id,c,task){
      if(!c)return null;
      if(id==='forest')return c===1?'fieldNut':'fieldBough';
      if(id==='lake')return c===1?'fieldReeds':'dryPail';
      if(id==='snow')return c>=2?'fieldBlend':'fieldCone';
      if(id==='sea')return task?.start!=null?(c===1?'fieldKelp':'fieldBraid'):'fieldLine';
      if(id==='savanna'||id==='beach')return 'dryPail';
      if(id==='mountain')return 'pouch';
      return null;
    }
  // 器具的模型轴固定为右、上、前。接触柄是三维点，和相机距离、屏幕尺寸无关。
  function kit(intent,fp,inverse,body){
    const ps=intent,{t,kind,action,el,dur,tap=1,moving,walking}=ps;
    const u=clamp(el/(dur||1)),reach=ramp(0,.245,u)*(1-ramp(.792,1,u)),tremor=sin(t*2.07);
    const tick=ps.ph||0,walk=ps.walk||0,work=fp.work;
    const state=intent.memory;
    const winding=intent.winding, lineOut=intent.lineOut??1;
    const carrying=intent.carrying, coffee=intent.coffee?coffeeKit():null;
    const swayX=.061*walk*sin(tick*.49),swayY=.036*walk*cos(tick);
    const idleX=1.511,idleY=.649,leftY=.609;
    const hy=3.339,hx=3.415; // 提梁的行程边界，由器具装配尺寸决定
    const position=(x,y,z=0)=>[x,y-hy,z];
    const worldPoint=point=>point&&inverse?inverse(point):null;
    function sitePoint(point,id){
      const at=work?.site;
      if(!point||at?.u==null||!PP.DEST?.surfZ)return null;
      const h=PP.DEST.surfZ(id||(at.kind==='mill'?'farm':'garden'),at.u,at.v);
      return worldPoint([at.u+point[0],at.v+point[1],h+point[2]]);
    }
    // 同时触碰同一件工具时两手共用一份位移。拎桶或接茶时由提着器皿的左手主导。
    const grips=[null,null],holds=[null,null],items=[],trace={grips,holds,items,pair:0};
    const emit=(shape,f,key,hand)=>{if(shape?.I?.length&&f.k>.001)items.push({shape,f,key,hand});};
    function tool(name,f,hand=1){
      if(name==='logs'&&fp.wood){
        const n=max(1,Math.round(fp.wood*3/35));
        if(n<3)name+=n;
      }
      emit(prop(name),f,name,hand);
    }
    function scatter(name,f,to,k,lift){
      if(!to||k<0||k>1||f.k<=.001)return;
      tool(name,f);
      items[items.length-1].cast={to,k,lift};
    }
    function fieldPoint(i,n){
      const at=work?.site,p=PP.COUNTRY3D?.fieldContact?.(at);
      if(!p)return null;
      let x=p.u-at.u,y=p.v-at.v,z=p.z;
      if(n){
        // 两面都能从过道铺秸秆。根际绕开树干，给靠近玩家的一侧先铺上。
        const t=(i*7%n)/(n-1)-.5;
        const dx=fp.q.u-at.u,dy=fp.q.v-at.v;
        if(at.kind==='plot'){
          x=2.469*t+.135*sin(i*5.16);
          y=(dy<0?-1:1)*(.398+.472*((i*5)%13)/12);
          z=.563-.18*((abs(y)-.522)*1.916)**2;
        }else{
          const a=Math.atan2(dy,dx)+2.367*t,r=Math.hypot(x,y)+.144*cos(i*4.13);
          x=r*cos(a);y=r*sin(a);
          if(at.kind==='coffeeTree')z=.393-.35*max(0,r-.755);
        }
      }
      return sitePoint([x,y,z],work.id);
    }
    // 和握点共用器具空间。轴向、掌心朝向只应用旋转，半径只带本件缩放。
    const grasp=(side,point,info)=>{
      const i=side<0?0:1;
      grips[i]=point;
      holds[i]=point?info:null;
    };
    const held=(side,point,_turn,_bend,_roll,close=.5)=>grasp(side,point,{type:'loose',close:clamp(close)});
    const pad=(type,close,n,f)=>({type,close:clamp(close),normal:unit(f?rotate(f.r,n):n)});
    const wrap=(f,v,r,n,close,type='wrap')=>{
      const axis=unit(f?rotate(f.r,v):v),dir=f?rotate(f.r,n):n;
      const normal=unit(cross(axis,cross(dir,axis)));
      return {type,axis,normal,radius:r*(f?.k??1),close:clamp(close)};
    };
    const surface=(side,f,p,n,close,type='support')=>grasp(side,pt(f,p),pad(type,close,n,f));
    const relaxed=(side,p,close=.17)=>grasp(side,p,{type:'loose',close:clamp(close)});
    const siteRadius=r=>r*(2.83/1.155)/(body?.scale||1);
    const paw=held;
    const ctx={fp,body,work,action,carrying,t,el,dur,u,state,hx,hy,swayX,swayY,tick,walk,tremor,position,emit,held,paw,grasp,wrap,pad,tool,sitePoint,worldPoint};
    if(fp.hearth?.tea||work?.coffee)ctx.station=fn=>{trace.station=fn;};
    if(fp.hearth||fp.deskPage){
      hearthModels ||= PP.HEARTH_HANDS?.({Shape,loft,line,oval,tube,ring,clay,rgb,rotation,frame,orient,
        pt,child,cross,unit,add,sub,mul,mix,clamp,lerp,ramp,steel,cloth,origin,X,Y,Z,ID});
      const h=fp.hearth||{state:'write',time:t-fp.deskPage.started/1000,t:t-fp.deskPage.started/1000};
      if(!h.glass)hearthModels?.({...ctx,h});
    }else if(ps.lifting)gatherTwigs(fp.twig);
    else if(winding)gestures('retract');
    else if(carriedMug()){}
    else if(coffee?.accepts(action,carrying)){
      // 注水和拉花已经有整段端起、收回曲线。共同保留壶嘴、液线和杯面的相对位置。
      ctx.pourTogether=()=>{trace.held=true;trace.pair=1;};
      coffee.render(ctx);
    }
    else if(dur&&work?.k==='dew'&&work.key==='net'){
      // 木销随轮转，右爪沿固定的轴向合拢。伸手与松开只交给骨架插值一次。
      const point=PP.DEW_HOUSE.crank(t,null,{key:'net',p:u});
      const p=worldPoint(point);
      if(p){
        trace.fixed=[false,true];
        const a=ramp(.048,.157,u)*(1-ramp(.79,.951,u));
        grasp(1,p,wrap(null,[-sin(.491),0,-cos(.491)],siteRadius(.036),[-.77,.488,.412],.904*a));
        relaxed(-1,position(-1.614,-.752+.719*a),.197);
      }
    }
    else if(dur&&work?.k==='dew'){
      // 低矮苗圃从近唇向里浇。先把壶嘴转向花箱，再放低；粒子起点在腕部求解后再取。
      const lift=ramp(.016,.281,u)*(1-ramp(.76,.982,u));
      const tilt=ramp(.191,.399,u)*(1-ramp(.643,.834,u));
      const sweep=work.still?0:.087*sin((u-.302)*10.39);
      const extra=.336*clamp((.933-(body?.handScale??1))/.052);
      const can=orient([1.694-.282*lift,-2.82+(1.275+extra)*lift,-.571+.537*lift],.036,
        -.042+.831*tilt,.81+.259*lift+sweep*tilt,1,.871);
      tool('can',can);
      grasp(1,can.p,wrap(can,Y,.102,[-.96766,0,-.252245],.966));
      relaxed(-1,position(-1.693,.053+.323*lift),.244);
      if(u>.438&&u<.802)trace.dewWater={end:work.target,u,still:work.still};
    }
    else if(dur&&work?.k==='flower')gardener();
    else if(dur&&work?.k==='field')fieldwork();
    else if(action!=='use'&&action!=='hand')gestures(action);
    else if(intent.item)inTransit(intent.item,intent.id,intent.load);
    // 拿壶时两爪先在柄上就位。起落改由整壶的运动控制，不能让壶先穿进松开的掌心再握紧。
    if(items[0]?.key==='can'){
      trace.held=true;
      holds[1].field=true;
      holds[1].opening=.082;
      holds[1].pole=[-.28,1.327,-.385];
      holds[1].watering=true;
      if(holds[0]){
        holds[0].field=true;
        holds[0].pole=[-.913,-.911,-1.74];
        holds[0].watering=true;
      }
    }
    return trace;
    function gatherAt(name,egg,fruit,off){
      // 装篮时以骨架实际算出的左右握心为准，不能让短臂物种把枝上的果实拉向自己。
      const plan=work.gather,which=egg&&u>=.5?1:0,time=egg?clamp((u-.049-.451*which)/.451):plan.feed?1-u:u;
      const spot=sitePoint(plan.spots[which],work.id);
      const up=spot[1]>.414?1:0;
      const lift=ramp(.074,.308,time)*(1-ramp(.422,.74,time));
      const hand=orient(position(1.253+.568*off-.192*lift,
        1.664+(up?1.424:-.236)*lift-.872*off,.038+.237*lift),.028-.092*lift,.227+.058*lift,.123);
      tool('pickerGrip',hand);
      grasp(1,hand.p,wrap(hand,Y,.071,[-.805,0,.817],.946));
      trace.farmCarry.count=2;
      trace.station=(actual,submit)=>{
        const tray=actual('basket'),grip=actual('pickerGrip');
        if(!tray||!grip)return;
        const pivot=pt(grip,[0,.559,.349]);
        const raw=plan.bodies,base=raw&&worldPoint(origin);
        const axes=raw&&[...unit(sub(worldPoint(X),base)),...unit(sub(worldPoint(Y),base)),...Y];
        const form=k=>pickerForm(name,egg&&!k,raw?.[k],axes);
        const beam=(key,a,b)=>{
          const dir=sub(b,a),len=Math.hypot(...dir);
          if(len<.0001)return;
          const z=mul(dir,1/len),x=unit(cross(abs(z[1])>.968?X:Y,z)),y=cross(z,x);
          submit(key,prop(key),{...frame(a,[...x,...y,...z]),sz:len});
        };
        // 装筐、提起、摘下都用同一尺寸。大叶蔬果按可收进筐里的净果宽度计算。
        const place=k=>{
          const f=form(k);
          const scale=raw?1/body.scale:min(.862/f.width,plan.radius*(2.83/1.155)/(body.scale*f.r));
          const y=-.097*creelScale-f.floor*scale;
          return child(tray,egg?[k?.386:-.386,y,k?-.131:.131]:[0,y,0],f.turn,scale);
        };
        if(which)submit(name,raw?.[0]||prop(name),place(0));
        const low=!fruit&&!egg&&plan.spots[which][2]<3.37;
        const end=place(which),reach=ramp(.085,.308,time),shift=ramp(low?.478:.391,.705,time);
        const from=add(pivot,[.377,.276,1.977]),upward=fruit?plan.winter?3.339:.174:1;
        // 先开夹，贴到实物两边再摘离。窝口前沿有木门槛，先竖直提，随后横移。
        const approach=add(mix(from,spot,reach),[0,.492*upward*sin(PI*reach),0]);
        const pluck=ramp(.321,.424,time);
        const start=add(approach,[0,(fruit&&!plan.winter?-.683:egg?.951:.782)*pluck,-.15*pluck]);
        const suspended=add(end.p,[0,.564,.087]);
        const arc=sin(PI*shift);
        // 先沿树冠的外缘垂直放下，再拉近。不能把苹果从高枝直线拉到脸前横穿双眼。
        const stop=add(mix(start,suspended,shift),[.537*arc,(fruit?plan.winter?1.418:-.757:.271)*arc,
          (fruit?plan.winter?-1.587:2.594:egg?.39:.651)*arc]);
        if(low){
          const raised=ramp(.321,.555,time);
          stop[1]=lerp(approach[1],suspended[1],raised)+.387*sin(PI*raised);
        }
        const leafCap=raw?.[which]?.collar>0;
        const open=1-ramp(.219,.311,time)+(leafCap?1.76:1)*ramp(.706,.748,time);
        const retire=ramp(.787,.964,time),at=mix(stop,from,retire);
        // 根茎先从两侧放开，沿篮口向近身一侧退出，绕开竖立的羽叶。矮果直接抬夹。
        if(leafCap&&plan.slot!=null){
          const pull=(plan.straw?ramp(.718,.788,time):ramp(.721,.791,time))*(1-retire);
          at[2]-=.391*pull;
          // 麦芒比扎口高出一整节，收杆前夹臂要先越过穗尖。
          at[1]+=1.653*pull+1.239*sin(PI*retire);
        }else if(leafCap){
          at[2]-=1.251*ramp(.722,.783,time)*(1-retire)+.683*sin(PI*retire);
          at[1]+=.148*sin(PI*retire);
        }else at[1]+=.566*ramp(.73,.79,time)*(1-retire)+.213*sin(PI*retire);
        const fall=ramp(.735,.806,time),position=mix(stop,end.p,fall);
        if(plan.feed){
          // 从提篮夹起整把青草，越过食槽的横板，开夹后才落在铺底的干草上。
          const center=time>=.312?position:add(spot,[0,-1.831*ramp(.691,.853,u)**2/body.scale,0]);
          submit(name,raw[0],{...end,p:center});
        }else if(time>=.312)submit(name,raw?.[which]||prop(name),{...end,p:position});
        // 两枚蛋各有自己的落点。第一枚入篮后，空夹才回窝去取第二枚。
        const shape=form(which),back=shape.back*end.k-.116;
        const hinge=add(at,[0,.353,back]);
        beam('pickingCane',pivot,hinge);
        submit('pickerPin',prop('pickerPin'),frame(hinge));
        for(const side of [-1,1]){
          const pad=add(at,mul(shape.tips[side<0?0:1],end.k));
          pad[0]+=side*(.0433+open*.135);
          const elbow=[pad[0],pad[1]+.063,hinge[2]];
          beam('pickerRib',hinge,elbow);beam('pickerRib',elbow,pad);
          submit('pickerPad',prop('pickerPad'),frame(pad));
        }
      };
    }
    function carriedMug(){
      if(!coffee||!(carrying||action==='sip'))return false;
      // 杯耳、杯底和口沿都在杯自身的坐标系里，端起和倾斜时由同一把手带动。
      const taste=action==='sip'?ramp(.09,.431,u)*(1-ramp(.718,.975,u)):0;
      // 鸟喙先下探到饮面。短吻伙伴把靠近自己的杯沿送到嘴边。
      const beak=PP.FOLK_RIG?.measure(fp.p)?.beaked;
      const tip=taste*(beak?.108:.26+.245*ramp(.388,.789,u));
      const f=orient(position(.019,hy-.06,.074),0,-tip,0);
      const cup=coffee.render({...ctx,action:'vessel',vessel:f});
      if(!cup)return false;
      // 托杯时沿外壁斜率定法向。竖轴和截面半径随同一只杯传入掌垫，避免把杯身当平面。
      function brace(side,q,slope,close){
        const r=Math.hypot(q[0],q[2]);
        const info=pad('support',close,[-q[0],slope*r,-q[2]],f);
        info.curve=r*f.k;info.tangent=f.r.slice(3,6);
        grasp(side,pt(f,q),info);
      }
      if(cup.gripRadius===0)brace(1,cup.grip,.05634,.61);
      else grasp(1,pt(f,cup.grip),wrap(f,cup.gripAxis,cup.gripRadius,[-1,.16,.34],.94));
      brace(-1,cup.carry.point,cup.carry.slope,.55);
      trace.pair=1;
      trace.cup={taste,f,rim:pt(f,beak?[0,cup.h-.027,-cup.r*.082]:[0,cup.h,-cup.r])};
      return true;
    }
    function gatherTwigs(job){
      const phase=clamp((t*1000-job.t0)/job.dur),hit=job.hit;
      const lift=ramp(hit,.701,phase),away=ramp(.718,.938,phase);
      const root=worldPoint(job.center),onScreen=!!root;
      const a=worldPoint(job.points[0]),b=worldPoint(job.points[2]);
      const model=PP.WILDLANDS.twigForm(job.variant);
      const chord=sub(model.points[2],model.points[0]);
      const close=onScreen&&a&&b,span=close?Math.hypot(a[0]-b[0],a[1]-b[1])/Math.hypot(chord[0],chord[1]):.813;
      const tilt=close?Math.atan2(b[1]-a[1],b[0]-a[0])-Math.atan2(chord[1],chord[0]):-.18;
      const size=lerp(max(.317,min(2.61,span)),2.146,lift);
      const pos=mix(root||position(idleX*.613,.092),position(.876,2.092,.469),lift);
      pos[0]+=.233*sin(lift*PI)-.52*away;
      pos[1]+=.246*sin(lift*PI)-3.51*away;
      const sign=cos(tilt)<0?-1:1;
      const want=(sign<0?PI:0)-.166-.227*away,angle=tilt+lift*Math.atan2(sin(want-tilt),cos(want-tilt));
      const stick=orient(pos,angle,.087+.32*lift,.286*lift,1,size);
      if(phase>=hit&&away<.998){
        const key=job.sp==='birch'?'birchTwig':job.sp==='cactus'?'duneTwig':'dryTwig';
        emit(prop(key,model),stick,key,1);
      }
      const supplies=PP.G?.save?.econ?.fieldwork?.[job.id]&&PP.FIELDWORK?.state(job.id);
      const carrying=supplies&&!supplies.done&&fieldKit(job.id,supplies.load,supplies);
      for(const side of [1,-1]){
        const right=side===1;
        if(!right&&carrying){inTransit(carrying,job.id,supplies.load);continue;}
        const aim=right?ramp(.008,hit,phase)*(1-ramp(.857,1,phase)):
          ramp(.389,.676,phase)*(1-ramp(.772,.976,phase));
        const hold=right?ramp(hit-.073,hit+.061,phase):ramp(.56,.723,phase);
        if(!right)trace.pair=aim*(1-ramp(.876,.938,phase));
        const grip=lerp(.117,.938,hold*aim);
        const start=position(right?idleX:-idleX+.124,right?idleY:leftY,right?0:.146);
        // 反向拾枝时也捏在主枝上。主枝有锥度，靠梢的一只手要收得更紧。
        // 两手留在分叉内侧，反着拾也不要捏到芽节。
        const x=right?model.points[1][0]+(sign>0?.219:.135):-sign*.248;
        const [i,j,r0,r1]=model.links[x<model.points[1][0]?0:1];
        const A=model.points[i],B=model.points[j],d=sub(B,A);
        const w=min(.902,max(.16,(x-A[0])/d[0]));
        const touch=mix(start,pt(stick,mix(A,B,w)),aim);
        touch[1]-=.253*sin(PI*aim);
        grasp(side,touch,wrap(stick,mul(d,-side*sign),lerp(r0,r1,w),[0,.5,1],grip));
      }
    }
    function carryPitch(){return -.037;}
    function drawPail(body,id,level,release=0){
      const jug=id==='savanna';
      tool(jug?'dryJug':'dryPail',body,0);
      if(level>.008){
        const water=fieldLiquid(body,jug,level,carryPitch()-.02*walk,.014*tremor);
        emit(water,body,undefined,0);
        if(id==='lake'){
          // 桶身和水面倾角不同。以截面为准，幼鱼在边缘和中心之间转弯，
          // 依次游过桶口。同一条鱼不能同时出现在桶中和水柱中。
          const {P,N}=water,n=N.subarray(0,3),center=P.subarray(0,3);
          for(let j=0;j<3;j++){
            if(release>.382+.102*j)continue;
            const arrival=work?.k==='field'&&work.site.kind==='basket'&&work.after?.load===2&&work.load!==2?.444+.085*j:0;
            if(arrival&&u<arrival)continue;
            const a=j*TAU/3+t*1.716,phase=(a/TAU%1)*28;
            const point=k=>P.subarray((1+k%28)*3,(2+k%28)*3);
            const i=Math.floor(phase),A=point(i),B=point(i+1);
            // 先接上每尾鱼冲进水中的落点，再游向桶壁，避免接力一帧跳过半只桶。
            const scale=(.42+.031*cos(3*a))*(arrival?ramp(arrival,arrival+.055,u):1);
            const q=sub(mix(center,mix(A,B,phase-i),scale),mul(n,.009));
            const trace=unit(sub(B,A));
            const r=[...trace,...n,...cross(trace,n)];
            tool('fieldFry',child(body,q,r,.716),0);
          }
        }
        return Array.from(water.P.subarray(0,3));
      }
      return [0,jug?-.374:-.353,0];
    }
    function pailStep(){
      const phase=sin(tick*.5),bob=.061*walk*cos(tick*.47);
      return position(-min(hx*.433,2.511)+.054*walk*phase,1.259+bob+.021*tremor,.21);
    }
    function pailFrame(pos,jug){
      return orient(pos,.058*walk*sin(tick*.43),carryPitch()+.037*walk*sin(tick*.5),.024,1,jug?1.607:1.721);
    }
    // 同一束苇在苗筒、手中、泥里的秆节是同一个轴。小个子的手臂不必靠拉长去够泥土。
    // 先贴掌，再沿根部的方向提起。种下时反过来，手指松开以后秆节留在土里。
    function carryReeds(seat,there,take=true,display=true){
      const {scale=.619,turn=0,pitch=0,roll=0}=seat||{},p=sin(tick*.5);
      const atWork=!!seat;
      const fold=atWork?ramp(.067,take?.427:.323,u)*(1-ramp(take?.737:.708,.974,u)):0;
      const hold=!atWork?1:take?ramp(.394,.557,u):1-ramp(.594,.726,u);
      const to=position(-1.422+.052*walk*p,1.267+.042*walk*cos(tick*.47)+.026*tremor,.411);
      const axis=atWork?mix(to,there,fold):to;
      if(atWork){
        const out=take?u>=.578:u<.596;
        if(out){
          const lift=take?ramp(.596,.702,u)*(1-ramp(.793,.98,u)):ramp(.008,.181,u)*(1-ramp(.388,.547,u));
          // 苇穗转过耳边时向左让开。提到苗筒口之上即可，不要把长叶抬进鼻尖。
          const side=ramp(.084,.223,u)*(1-ramp(.302,.511,u))*(take?0:1)+
            ramp(.605,.742,u)*(1-ramp(.864,.987,u))*(take?1:0);
          axis[0]-=.752*side;
          axis[1]+=(take?.686:.548)*lift/(body?.scale||.554);
          // 从土穴拔出时，先把迎面的嫩叶顺着掌根向前偏，再随左肘转到肩侧。
          // 不能只抬高左腕，否则幼芽会在转腕前扫过宽胸和短吻。
          const dip=take&&work?.site?.kind==='reed'?ramp(.593,.645,u)*(1-ramp(.671,.747,u)):0;
          axis[2]+=.259*side+.291*dip;
        }else{
          // 拇指和并拢的三指先分开，手背随后沿离开秆面的法线退开。
          const gap=(1-hold)**2;
          axis[0]-=1.467*gap;
          axis[1]+=.056*gap;
          axis[2]-=.506*gap;
        }
      }
      const v=orient(axis,lerp(-.127+.023*walk*p,turn,fold),lerp(.077,pitch,fold),lerp(.131,roll,fold),
        1,scale/(body?.scale||.554));
      if(display)tool('fieldReeds',v,0);
      const hand=wrap(v,Y,.107,[1,.06,.416],.178+.623*hold);
      hand.contact=!atWork?1:take?ramp(.196,.396,u):1-ramp(.724,.884,u);
      hand.opening=.896*(1-hold);
      grasp(-1,v.p,hand);
    }
    function fieldItem(item,there,f=0,tilt=0,stow=0,drain=null,display=true){
      if(item==='fieldReeds')return carryReeds();
      // 收到的材料由左手接住，下一步从同一个握点递出。右手仍能同时拨开草叶或托住器具。
      const bob=.061*walk*cos(tick*.47),phase=sin(tick*.5);
      // 谷袋和纸包绕到左臂外，进站、操作和离开共用这个起点，避开风轮双柄和茶阀。
      const bulky=item==='pouch'||item==='fieldBlend'||item==='fieldWrapper';
      const rest=position(-min(hx*(bulky?.609:.433),2.654)+.054*walk*phase,(bulky?1.612:1.021)+bob+.021*tremor,bulky?-1.519:.21);
      // 花粉捧在掌心偏内的位置。离开花丛后脚步松开，手腕仍能保持同一个托点。
      const reach=there?mix(rest,there,f):rest;
      if(there)reach[1]+=.228*sin(f*PI);
      if(item==='pouch'){
        const pos=add(reach,[.193-.483*stow,.112-1.936*stow,0]);
        const sack=orient(pos,-.241+.739*f+1.296*tilt,.027+.517*f+.504*tilt,.097,-1,.662);
        if(drain!=null){
          tool('fieldSack',sack,0);
          if(drain<1){
            const move={...sack,p:pt(sack,[0,-.191*drain,0])};
            tool('fieldSeeds',move,0);
          }
        }else if(display)tool(item,sack,0);
        surface(-1,sack,[.458,-.071,.04],[-1,.21,0],.739);
        return sack;
      }else{
        const scale=item==='fieldBough'||item==='fieldNut'?1.128:1;
        const v=orient(add(reach,[.123,.167-1.877*stow,.159]),-.453+.066*phase*walk-.297*f-1.392*tilt,
          .429+.327*f-.427*tilt,.21,1,scale);
        if(display)tool(item,v,0);
        const pinch=(p,r,axis=Y)=>grasp(-1,pt(v,p),wrap(v,axis,r,[1,.17,.41],.746,'pinch'));
        if(item==='fieldNut')pinch([0,.019,0],.119);
        else if(item==='fieldCone')pinch([0,.135,0],.141);
        else if(item==='fieldBough')pinch([.0084,-.052,0],.015,[-.011,.297,0]);
        else if(item==='fieldLine'||item==='fieldBraid'||item==='fieldKelp')pinch([-.151,-.002,0],.077,Z);
        else surface(-1,v,[0,-.154,0],Y,.574);
        return v;
      }
    }
    function carryHandle(f,jug,from=null,amount=1,field=false){
      // 菜园仍提原有提梁。水边小桶和陶壶的握点由侧耳剖面决定。
      const p=pt(f,field?sideGrip(jug):mix(pailArc[5],pailArc[6],.416));
      const axis=field?Y:sub(pailArc[5],pailArc[6]);
      const hand=wrap(f,axis,jug?.049:.04,field?[1,0,.39]:[0,1,.3],.261+.559*amount);
      grasp(-1,from?mix(from,p,amount):p,hand);
    }
    function inTransit(item,world,load){
      // 手上拿着的和下一次消耗的是同一份。走路时水面滞后，提梁在掌心转动。
      if(item==='dryPail'){
        const jug=world==='savanna',v=pailFrame(pailStep(),jug);
        drawPail(v,world,PP.FIELD_ART.level(world,load));
        carryHandle(v,jug,null,1,true);
      }else fieldItem(item);
    }
    function fieldwork(){
      const {id,site,load,drinking,hit}=work,k=site.kind;
      const strength=ramp(0,.232,u)*(1-ramp(.812,1,u));
      const press=ramp(.037,hit-.096,u),back=ramp(hit+.127,.967,u),touch=press*(1-back);
      const fieldGrip=side=>sitePoint(PP.FIELD_ART.grip(work,u,side),id)||[0,-.456,0];
      const point=fieldGrip(1);
      const onStand=(x,y,z)=>{
        const d=Math.hypot(site.x-site.u,site.y-site.v)||1,ca=(site.y-site.v)/d,sa=(site.u-site.x)/d;
        return sitePoint([ca*x-sa*y,sa*x+ca*y,z],id)||point;
      };
      const left=position(-idleX+.137,leftY,.2),right=position(idleX,idleY,.2);
      if(drinking){
        // 左手端杯停在下置出水口，右手按阀，回弹后接过杯耳。落水与满杯共用液面。
        const tea=PP.FIELD_ART.teaMotion(work,u);
        const spout=fieldGrip(-1),raise=ramp(.446,.617,u),tilt=tea.sip;
        const fillPoint=sitePoint(PP.FIELD_ART.grip(work,.25,-1),id)||spout;
        const from=add(fillPoint,[0,-.618,-.041]);
        const cup=mix(from,position(.069,hy-1.721+.687*tilt,-.213-.414*tilt),raise);
        cup[1]-=4.292*(1-ramp(.004,.146,u))+3.316*ramp(.843,1,u);
        // 先将杯子从龙头下往回端，再贴近下唇。把手要绕开阀杆，抬杯时不放大杯身。
        const withdraw=ramp(.351,.458,u)*(1-ramp(.465,.562,u));
        cup[0]=lerp(from[0],.042,ramp(.35,.486,u))+.098*ramp(.4,.513,u)*(1-ramp(.573,.647,u));
        // 收杯先送离口鼻，再沿胸甲外面放下，尤其要绕过身短、腹圆的雏鸟。
        const draw=ramp(.011,.079,u)*(1-ramp(.095,.146,u));
        cup[2]+=.352*ramp(.777,.901,u)+.407*draw-.241*withdraw-.247*ramp(.919,.951,u);
        const normal=carryPitch(),f=orient(cup,.015,normal+.027-tea.pour,.007,1,.982);
        tool('fieldTea',f,0);
        let inside=pt(f,[0,-.153,0]);
        if(tea.fill>.0001){
          const water=fieldLiquid(f,false,tea.fill*2,0,0,work.after?.form?'petal':true);
          emit(water,f,undefined,0);
          const {P,N}=water,n=N.subarray(0,3),o=P.subarray(0,3),e=P.subarray(24,27);
          inside=pt(f,o);
          const x=unit(sub(e,o)),z=cross(x,n);
          if(tea.fill>.015){
            const pos=add(mix(o,e,.279+.068*sin(t*5)),mul(n,.014));
            const spin=compose([...x,...n,...z],rotation(0,0,.447+.379*sin(t*3.137)));
            tool('teaSprig',child(f,pos,spin,.211+.789*ramp(.015,.327,tea.fill)),0);
          }
        }
        if(u>.171&&u<.355){
          // 出水有短暂的落差，最后一段在合阀后才落入茶盏。
          const a=mix(spout,inside,ramp(.321,.355,u)),b=mix(spout,inside,ramp(.171,.208,u));
          const axis=unit(sub(b,a)),up=unit(cross(Z,axis)),length=Math.hypot(...sub(a,b));
          if(length>.009)tool(work.after?.form?'teaBloom':'teaAmber',{...frame(mix(a,b,.5),[...axis,...up,...cross(axis,up)]),sx:length},0);
        }
        const press=ramp(.033,.146,u)*(1-ramp(.336,.431,u));
        // 出杯先由左手托起，松杯时让右手先离开杯耳，不能在茶盏收起的下一帧瞬移回身侧。
        trace.pair=(1-press)*ramp(.004,.114,u)*(1-ramp(.852,.987,u));
        if(press===1)trace.fixed=[false,true];
        // 真正的陶耳中心和茶阀木钮。掌厚由骨架处理，握点始终留在实物上。
        const knob=mix(pt(f,[.5104,-.012,0]),point,press);
        // 松手后先向身体方向撤出，绕开茶阀，再去接近杯耳。
        knob[2]-=.68*4*press*(1-press);
        const control=PP.FIELD_ART.control(site,work,u),alpha=control.lean(1);
        const axis=mix(rotate(f.r,[.238,1,0]),[0,cos(alpha),-sin(alpha)],press);
        const palm=mix(rotate(f.r,[-1,.238,.34]),[-.18,sin(alpha),cos(alpha)],press);
        grasp(1,knob,wrap(null,axis,lerp(.0382*f.k,siteRadius(control.radius(1)),press),palm,.831+.072*press));
        // 指腹扶在近身一侧釉带，倾杯时给短吻和茶盏之间留出距离。
        surface(-1,f,[-.26107,-.102,-.10976],[.75,.581,.315],.614);
        return;
      }
      if(k==='stove'&&load===3&&work.after?.done){
        // 掀盖之后抖出花瓣，纸包收在身侧。落花与右手碰到的盖钮分别投影。
        const kettle=fieldGrip(-1),tilt=ramp(.331,.472,u)*(1-ramp(.602,.777,u));
        const at=onStand(-.512,1.081,4.217),reach=ramp(.104,.372,u)*(1-ramp(.646,.838,u));
        const packet=fieldItem(u<hit?'fieldBlend':'fieldWrapper',at,reach,tilt,ramp(.751,.935,u));
        const tip=pt(packet,[0,.307,0]);
        for(let j=0;j<6;j++){
          const v=(u-.36-.0187*j)/.142;
          if(v>0&&v<1){
            const q=mix(tip,kettle,v);
            q[0]+=.105*sin(3.118*j+2.814*v);
            q[1]+=(5.032+.896*sin(1.783*j))*v*(1-v);
            tool('teaSprig',orient(q,v*2.917,.25+2.35*v,j*1.373,1,.834),0);
          }
        }
        // 壶盖抬起时手搭在炉台旁的拉钮上，避免手直接越过滚水追随后铰链。
        const close=ramp(.071,.163,u)*(1-ramp(.829,.929,u));
        trace.fixed=[false,true];
        const c=PP.FIELD_ART.control(site,work,u);
        const alpha=c.lean(1);
        grasp(1,point,wrap(null,[0,cos(alpha),-sin(alpha)],siteRadius(c.radius(1)),
          [-.18,sin(alpha),cos(alpha)],.192+.714*close));
        return;
      }
      const harvest=PP.FIELD_ART.gatheringAt(work);
      const valve=['pipe','rain','screen','star','sun','moon','flag','windmill','mill'].includes(k);
      if(valve){
        const sweep=ramp(.081,.176,u)*(1-ramp(.824,.921,u));
        const feeding=k==='mill'&&load&&!work.a[2]&&work.after?.a[2];
        const food=id==='mountain'&&load;
        if(food){
          if(feeding){
            // 左手先把谷粒倒进磨眼，右手随后转动磨柄。观察风轮时不把谷袋凭空收回。
            const H=PP.FIELD_ART.control(site,work,u).h;

            const bring=ramp(.024,.214,u)*(1-ramp(.591,.776,u));
            const tip=ramp(.141,.257,u)*(1-ramp(.459,.584,u));
            const bag=fieldItem('pouch',onStand(-.499,1.054,H+.448),bring,tip,ramp(.632,.843,u),ramp(.237,.443,u));
            if(u>.229&&u<.538){
              const lip=pt(bag,[-.273,.486,.037]);
              for(let j=0;j<26;j++){
                const grain=PP.FIELD_ART.fallingKernel(j,u);
                if(!grain||grain.f>=1)continue;
                const k=grain.f,q=mix(lip,onStand(...grain.path),k);
                q[0]+=(.402+.066*sin(j*2.469))*k*(1-k);
                q[1]+=.329*k*(1-k);
                tool('fieldKernel',orient(q,t*4+j,.312,t,1,.843),0);
              }
            }
          }else inTransit('pouch',id,load);
        }
        const other=fieldGrip(-1),c=PP.FIELD_ART.control(site,work,u);
        trace.fixed=[!food,true];
        for(const a of [-1,1]){
          if(a<0&&food)continue;
          const at=a>0?point:other,close=.192+.714*sweep;
          if(c.vertical(a)){
            const alpha=c.lean(a);
            grasp(a,at,wrap(null,[0,cos(alpha),-sin(alpha)],siteRadius(c.radius(a)),
              [-a*.126,sin(alpha),cos(alpha)],close));
          }else{
            // 木柄横轴固定朝向站位侧。两手的虎口对着中线，不能随输出轴转到杆底。
            const d=Math.hypot(site.x-site.u,site.y-site.v)||1;
            const dir=[(site.y-site.v)/d,(site.u-site.x)/d,0];
            const end=sitePoint(add(PP.FIELD_ART.grip(work,u,a),dir),id);
            const axis=c.both?sub(point,other):end?sub(end,at):X;
            grasp(a,at,wrap(null,mul(axis,-a),siteRadius(c.radius(a)),[0,-.409,.913],close));
          }
        }
        return;
      }

      const flow=PP.FIELD_ART.waterMotion(work,u),jug=id==='savanna';
      if(!harvest&&(flow.fill||flow.pour||k==='bucket')){
        const has=fieldKit(id,load)==='dryPail';
        if(!flow.moving&&!flow.take){
          // 已满、取水次序不对或刚巡视过的地方都不会把现有存量倒掉。
          if(has)inTransit('dryPail',id,load);
          else relaxed(-1,add(left,[.086,.153,0]),.18);
          relaxed(1,mix(right,add(point,[.197,.167,.016]),touch*.584),.247);
          return;
        }
        const get=flow.take,lift=ramp(.292,.603,u);
        const bend=flow.pour?ramp(.267,.479,u)*(1-ramp(.659,.872,u)):0;
        const dip=flow.fill?ramp(.253,.411,u)*(1-ramp(.583,.743,u)):0;
        const seat=PP.FIELD_ART.bucketSeat,come=ramp(.023,get?seat.release:.317,u),back=ramp(.713,.981,u);
        const carry=pailStep(),stow=position(-1.522,-1.207,.31);
        const waiting=flow.after&&!work.after?.done||get;
        const initial=has?carry:stow,final=waiting?carry:stow;
        // 让桶在肩前倾倒，鱼苗顺着岸边的浅槽入水。东西岸位置相反，不能越过自己往身后倒。
        const target=k==='reed'?onStand(.062,.117,.379):point;
        const pourRise=max(.669,min(1.457,hy-.862-target[1]));
        const middle=k==='reed'?onStand(.062,.376,2.164):
          flow.pour?add(target,[-.115,.88*pourRise+.12*pourRise*bend,-.106]):
          jug?onStand(.031,.879,2.286-.317*dip):
          k==='basket'?onStand(.028,.823,2.369-.293*dip):
          get?onStand(seat.x,seat.y,seat.h+.261*lift):
          add(point,[-.031,.883-.791*dip,.024]);
        const center=mix(get?middle:mix(initial,middle,come),final,back);
        const reach=(get?1:come)*(1-back);
        center[1]+=.443*sin(PI*reach);
        center[0]=max(-hx+1.024,min(hx-1.024,center[0]));
        const rest=pailFrame(center,jug);
        const size=lerp(rest.k,(jug?1.023:seat.scale)/(body?.scale||.554),reach);
        const stowing=(has||get?0:1-come)+(waiting?0:back);
        // 陶壶要向右前方的壶嘴倾。只沿竖轴拧壶会把左耳送进上臂，壶口也留在液面之上。
        const pitch=carryPitch(),turn=get?0:-.055*reach-(jug?1.106:.04)*bend-.016*dip;
        if(jug&&flow.pour)center[1]+=.717*bend;
        const vessel=orient(center,turn,pitch*(get?lift:1)-.064*dip+(jug?.392:1.148)*bend,
          .025*(get?lift:1)-(jug?.226:0)*bend-1.44*stowing,1,size);
        const sink=!get||u>=seat.release?drawPail(vessel,id,flow.held,flow.pour?u:0):null;
        if(stowing>0&&!get)trace.fieldPail=true;
        carryHandle(vessel,jug,get?left:null,get?come:1,true);
        if(jug&&flow.pour&&bend>0){
          // 壶嘴朝右下方时，扶左耳的手肘向身外抬，给陶胎留过臂的空间。
          holds[0].pole=mix([-.59,-.54,-1.24],[-.29,-1.57,1.37],bend);
          holds[0].normal=unit(rotate(vessel.r,[1,0,.39+.782*bend]));
        }
        const R=pt(vessel,add(sidePad(jug),[.056,0,0]));
        const balance=come*(1-back);
        trace.pair=balance;
        grasp(1,mix(right,R,balance),pad('support',.22+.435*balance,[-1,.121,.175],vessel));
        if(get&&come<1){
          // 先从桶的左右靠近，绕过木箍才扣耳。此时桶仍留在架上，不能预先向手腕滑动。
          const arc=4*come*(1-come);
          for(let j=0;j<2;j++)grips[j]=add(grips[j],[(j?1:-1)*1.386*arc,.173*arc,-.483*arc]);
        }
        if(flow.pour&&u>.355&&u<.779){
          // 放鱼时落点固定在苇槽入口，第一股水先到，尾流随腕部抬起。
          trace.fieldWater={head:jug?[.436,.493,0]:[.086,.318,.413],
            end:target,first:ramp(.676,.779,u),last:ramp(.355,.445,u)};
        }else if(flow.fill&&u>.296&&u<.664){
          // 让水束向桶内的真实水面收拢。桶空时先落桶底，沿途越过木箍、提绳和壶颈。
          trace.fieldWater={head:[0,jug?.532:.412,0],sink,inlet:true,
            first:ramp(.603,.664,u),last:ramp(.296,.357,u)};
        }
        return;
      }
      // 两只手沿各自的抓点开合。采集从实物回到掌心，播种、授粉和放养则把手中材料递过去。
      const carrying=fieldKit(id,load,work.after),receiving=!work.after?.done&&fieldKit(id,work.after?.load,work.after);
      const part=u+(id==='lake'?1e-7:0)<hit?carrying:receiving;
      const toolName=harvest?.[3];
      const working=ramp(.081,.414,u)*(1-ramp(.654,.933,u));
      const R=mix(add(right,[.053,.442,-.369]),point,working);
      R[1]+=.734*sin(PI*working);
      const L=mix(left,onStand(-.317,.954,2.237),strength*.59);
      if(harvest&&working>.999)trace.fixed=[false,true];
      if(toolName){
        // 取出时先张开指头向前到位，再收指提柄。放回时顺序相反。
        // 绕开自己的袖口，动作的主段保留精确命中点和原有挖土或勾线的弧度。
        const seat=PP.FIELD_ART.rack(site),there=onStand(seat.x,seat.y,seat.h);
        const load=ramp(.235,.414,u)*(1-ramp(.654,.775,u));
        const hold=ramp(.127,.221,u)*(1-ramp(.788,.882,u)),loose=1-hold;
        const at=mix(there,point,load),end=onStand(...harvest[4]),v=sub(end,point);
        const lift=1-ramp(.294,hit,u)*(1-ramp(hit+.056,.861,u));
        const a=lift*(toolName==='fieldHook'?.487:.797),c=cos(a),s=sin(a);
        const forward=unit([v[0],c*v[1]+s*v[2],c*v[2]-s*v[1]]);
        const axis=unit(mix(seat.axis,forward,load)),side=unit(cross(Y,axis)),up=cross(axis,side);
        const scale=seat.scale/(body?.scale||.554);
        // 盐勺离盘时先上提越过盘沿，沿前方绕回架子，避免抬臂时反手把勺柄送进胸前。
        // 收线钩有后挡箍，先向前送半掌再旋入贝扣，后箍不会刮过宽袖。
        const liftArc=sin(PI*load)/(body?.scale||.554),spoon=toolName==='fieldScoop'&&u>hit;
        at[1]+=(spoon?.982:k==='bed'?.347:.49)*liftArc;
        at[2]+=(spoon?.246:k==='shell'?.189:0)*liftArc;
        const b={...frame(at,[...axis,...side,...up],scale),sx:seat.sx};
        // 末端铜箍半径 0.061，若只按 0.054 木心握紧，小指会嵌进去。
        const h=wrap(b,X,.061,[0,.976,.216],.226+.642*hold);
        h.contact=ramp(.046,.118,u)*(1-ramp(.887,.957,u));
        h.opening=.929*loose;
        const fore=add(at,mul(h.normal,-.694*loose*loose));
        trace.fieldArc=true;
        grasp(1,fore,h);
        if(PP.FIELD_ART.drawingTool(seat,u))tool(toolName,b);
        if(toolName==='fieldScoop'&&u>=hit&&u<.765){
          const q=add(at,mul(axis,seat.sx*scale*.829));
          const pinch=ramp(.722,.765,u);
          tool('fieldSalt',frame(add(q,mul(up,.025)),b.r,1-pinch),1);
        }
      }else if(k==='basket'){
        // 右手握住篓边的藤柄让架子保持平稳，松开时从外侧退出。手里没有柄时保留自然弯曲。
        const pinch=ramp(.283,.411,u)*(1-ramp(.65,.817,u));
        const grip=wrap(null,Y,siteRadius(.033),[-1,.016,.363],.186+.628*pinch);
        grip.contact=ramp(.191,.286,u)*(1-ramp(.817,.927,u));
        grip.opening=.916*(1-pinch);
        const p=add(R,[1.575*(1-pinch),.186*(1-pinch),-.331*(1-pinch)]);
        grasp(1,p,grip);
      }else{
        const radius=k==='stump'?.027:k==='cone'?.058:.033;
        grasp(1,R,wrap(null,Y,siteRadius(radius),[-1,0,.67],.196+.614*working,'pinch'));
      }
      if(part==='dryPail'){
        inTransit(part,id,load);
        return;
      }
      if(id==='lake'&&(carrying==='fieldReeds'||receiving==='fieldReeds')){
        const a=PP.FIELD_ART.reedSeat(site.i);
        carryReeds(a,onStand(a.x,a.y,a.h),receiving==='fieldReeds',part==='fieldReeds');
        return;
      }
      if(carrying||receiving){
        // 接物前让空掌沿同一条弧线就位。交接那一刻才换物，不能等扣账后整条手臂再去追。
        const line=id==='sea',where=onStand(line?-.152:-.349,line?.613:.911,line?2.361:2.341);
        const reach=touch*(line?.857:.663),before=u<hit;
        if(carrying===receiving){fieldItem(part,where,reach);return;}
        const other=before?receiving:carrying;
        if(!other){fieldItem(part,where,reach);return;}
        fieldItem(other,where,reach,0,0,null,false);
        const alternate=grips[0];
        const shift=ramp(hit-.134,hit+.15,u);
        if(!part){
          const w=before?ramp(hit-.186,hit,u):1-ramp(hit,hit+.188,u);
          grasp(-1,mix(L,alternate,w),{...holds[0],contact:w,close:lerp(.263,holds[0].close,w)});
        }else{
          const prop=fieldItem(part,where,reach),a=grips[0];
          const point=before?mix(a,alternate,shift):mix(alternate,a,shift);
          prop.p=add(prop.p,sub(point,a));
          // 从摘下原料到托住包裹时先松指再合拢，交接瞬间保留原来的腕掌关系。
          const w=before?1-ramp(hit-.115,hit,u):ramp(hit,hit+.117,u);
          grasp(-1,point,{...holds[0],contact:w,close:lerp(.247,holds[0].close,w)});
        }
        return;
      }
      relaxed(-1,L,.263);
    }
    function gardener(){
      const target=worldPoint(work.target)||[0,-.26,0],tilt=work.still?0:1;
      const lead=ramp(.048,.316,u)*(1-ramp(.768,.966,u)),tr=1-lead;
      if(action==='water'){
        // 水流由壶嘴的实测位置出发，落点固定在盆口的投影内。
        const pour=ramp(.205,.435,u)*(1-ramp(.621,.861,u)),shift=.206*sin(u*12.88)*tilt;
        const can=orient(origin,.054+.107*pour,-.036+.796*pour,.687+.538*lead+.098*shift,1,.871);
        const above=add(target,[.421+shift,1.382+.076*tremor,-.556]);
        const rest=[1.637,-2.413,-.494],full=sub(above,pt(can,nozzle));
        can.p=mix(rest,[clamp(full[0],.864,1.741),clamp(full[1],-1.887,-1.092),clamp(full[2],-.737,.827)],lead);
        tool('can',can);
        grasp(1,can.p,wrap(can,Y,.102,[-.96766,0,-.252245],.956));
        // 左爪在盆边护住嫩芽，给向前转动的莲蓬头和水线留出位置。
        const edge=add(target,[-min(2.152,hx*.529),-1.279,.037]);
        const toward=[clamp(edge[0],-2.859,-1.831),clamp(edge[1],-2.719,-1.284),clamp(edge[2],-.85,1.23)];
        grasp(-1,mix([-1.661,-2.581,-.619],toward,.686*lead),pad('flat',.249,[.36,-1,.01]));
        trace.roseWater={end:work.target,u,still:!tilt};
        return;
      }
      // 施粉、采花和播种共用盆前工具。承重的木柄先随肩臂解算，再从真实握点接竹管；
      // 身量变化只改变伸出的节数，手、夹头、花粉和花心没有各自独立的位移。
      const brush=action==='pollinate',pick=action==='pick',cut=work.hit??(brush?.502:pick?.578:.777);
      const h=target[1],lift=clamp((h+4.19)/5.59);
      const send=ramp(.069,brush?.415:pick?.478:.712,u)*(1-ramp(cut+.018,brush?.846:pick?.876:.981,u));
      const unroll=sin(PI*send),press=ramp(.006,.148,u)*(1-ramp(.819,.996,u));
      const hand=orient(position(1.634-.46*send+.178*unroll,
        .981+.881*press+send*(-.376+1.628*lift)+.193*unroll,-.482+.51*press+(.185+.247*lift)*send),
        .028-.087*send,.185+.12*send,.087);
      const toolKey=brush?'filbert':'pickerGrip';
      tool(toolKey,hand);
      grasp(1,hand.p,wrap(hand,Y,.071,[-.805,0,.817],.946));
      trace.held=true;
      holds[1].field=true;holds[1].opening=.075;
      if(brush){
        const p=position(-1.877+.31*send,.72+.979*press+.487*send,-.637+.437*press-.2*send);
        grasp(-1,p,pad('flat',.247,[.43,-.911,.117]));
      }else{
        const ready=ramp(.08,.28,u)*(1-ramp(.87,1,u));
        const tray=frame(position(-1.141-.646*send,1.044+.681*ready-.429*send,.204-.678*send));
        emit(prop('woolBasket'),tray,'basket',0);
        grasp(-1,pt(tray,trayEar.at),wrap(tray,Y,trayEar.radius,[1,0,1.156],.908));
        holds[0].field=true;holds[0].opening=.057;
      }
      trace.station=(actual,submit)=>{
        const handle=actual(toolKey),tray=actual('basket');if(!handle||(!brush&&!tray))return;
        const pivot=pt(handle,brush?[0,.58,.314]:[0,.559,.349]);
        const beam=(key,a,b)=>{
          const axis=sub(b,a),size=Math.hypot(...axis);
          if(size<.0001)return;
          const z=mul(axis,1/size),x=unit(cross(abs(z[1])>.968?X:Y,z)),y=cross(z,x);
          submit(key,prop(key),{...frame(a,[...x,...y,...z]),sz:size});
        };
        const home=add(pivot,[.446,.737,1.592]);
        if(brush){
          const dab=ramp(.106,cut-.089,u)*(1-ramp(cut+.115,.91,u));
          const n=work.axis?unit(sub(worldPoint(add(work.target,work.axis)),target)):[0,.716,-.698];
          const tangent=unit(cross(X,n)),across=cross(n,tangent);
          const press=ramp(cut-.106,cut,u)*(1-ramp(cut+.033,cut+.116,u));
          const phase=(u-cut)*24.28*tilt;
          // 在花冠法向下压软毫，接触时压进绒蕊约 0.02 高度单位。抬笔以后再侧移。
          const reach=add(mul(n,.159-.197*press),add(mul(tangent,.027*sin(2*phase)),mul(across,.103*sin(phase))));
          const touch=add(target,reach),tip=add(mix(home,touch,dab),[.363*unroll,.874*sin(PI*dab),0]);
          const travel=unit(sub(tip,pivot));
          const y=unit(mix(travel,mul(n,-1),dab*.927));
          const x=unit(cross(y,abs(y[2])>.951?Y:Z)),z=cross(x,y);
          const collar=sub(tip,mul(y,.737));
          beam('pickingCane',pivot,collar);
          submit('filbertTip',prop('filbertTip'),frame(collar,[...x,...y,...z]));
          if(!work.still&&u>=cut&&u<cut+.191){
            const k=(u-cut)/.191;
            for(let j=0;j<8;j++){
              const a=j*2.319,d=.411*k;
              submit('grain',prop('grain'),orient(add(tip,[d*sin(a),d*(cos(a)+.537)-k*k*.223,0]),j,0,0,1,.282*(1-k)+.07));
            }
          }
          return;
        }
        const name=pick?'sprout-'+work.seed:'grain',seed=prop(name);
        const moss=pick&&work.seed==='mossball',shroom=pick&&work.seed==='glowshroom';
        const grip=moss?[0,.183,0]:shroom?[0,.155,0]:origin,sit=pick?.768:2.286;
        // 篮内衬高 -.103。按每件收成的实际下缘定落点。夹子先松开，退离枝叶以后再提起来。
        const low=moss?-.103:shroom?0:pick?-.184:-.056*cos(.38);
        const stash=pt(tray,[0,(shroom?-.101:-.102)+(grip[1]-low)*sit,.026]);
        const contact=pick?add(target,[0,-.056,0]):add(target,[0,.118,0]);
        const launch=ramp(.037,.158,u);
        const open=ramp(pick?.218:.294,cut-.047,u);
        const grab=pick?ramp(cut-.163,cut,u):ramp(.161,.212,u);
        const release=pick?ramp(cut+.243,cut+.288,u):ramp(cut-.048,cut,u);
        const close=grab*(1-release);
        const prepare=pick?add(pivot,[.341,.662,1.169]):mix(home,stash,launch);
        const end=pick?stash:add(pivot,[.251,.342,1.314]);
        // 先垂直提离篮衬再水平移动。低花落点远低于篮沿，直接斜插会把种子拖过藤条。
        const clear=pick?0:.843*ramp(.212,.309,u)*(1-open);
        let at=add(mix(prepare,contact,open),[.078*sin(PI*open),clear+(.863+1.091*lift)*sin(PI*open),0]);
        if(pick){
          const move=ramp(cut+.073,cut+.242,u);
          // 矮水花的剪切口几乎与提篮齐平，斜线回收会让茎底和软垫扫过藤条。
          // 先把落点送到篮面上方，越过包边以后才顺着最后一段垂直放下。
          const over=.185*move*(1-ramp(.918,1,move));
          at=add(mix(at,end,move),[.173*sin(PI*move),.286*ramp(cut,cut+.073,u)*(1-move)+(.991-.533*lift)*sin(PI*move)+over,.427*sin(PI*move)]);
          at=add(at,[0,1.162*ramp(cut+.32,.966,u),-.372*ramp(cut+.288,cut+.321,u)]);
          at=mix(at,home,ramp(.946,1,u));
        }else{
          const retreat=ramp(cut+.043,.994,u);
          at=add(mix(at,end,retreat),[0,1.379*sin(PI*retreat),0]);
        }
        // 转轴退到花冠后，前段夹杆低于菌盖。夹面只托短梗或苔团，不夹住卷瓣。
        const hinge=add(at,[0,pick?.552:.427,pick?-.49:-.25]);
        beam('pickingCane',pivot,hinge);
        submit('pickerPin',prop('pickerPin'),frame(hinge));
        const reach=pick?(moss?.231:shroom?.073:.026):.085;
        for(const side of [-1,1]){
          const jaw=add(at,[side*(reach+.043+.14*(1-close)),0,0]);
          const joint=[jaw[0],jaw[1]+(pick?.166+.161*ramp(cut+.281,cut+.317,u):.244),hinge[2]];
          beam('pickerRib',hinge,joint);beam('pickerRib',joint,jaw);
          submit('pickerPad',prop('pickerPad'),frame(jaw));
        }
        if(pick?u>=cut:u<cut){
          const carry=pick?mix(at,stash,ramp(cut+.242,cut+.279,u)):mix(stash,at,ramp(.165,.21,u));
          submit(name,seed,frame(sub(carry,mul(grip,sit)),ID,sit));
        }else if(!pick&&u<.948){
          // 松夹后同一颗种子留在落点，浅水中只浸湿下半边。压入土里的种子也不能冲穿陶底。
          const depth=(PP.LIFE.PL[work.seed]?.aquatic?.068:.156)*ramp(cut,.946,u);
          submit('sown',seed,frame(add(contact,[0,-depth,0]),ID,sit));
        }
      };
    }
    function turnSoil(a){
      const worm=a==='worm',gather=worm||a==='spreadGrounds',hit=worm?.308:.236;
      const scale=body.scale,L=body.armUnit/scale,shoulder=body.compostShoulder;
      const base=fieldPoint(),site=work.site,measure=PP.COUNTRY3D.fieldContact(site);
      // 先量脚边到箱里的距离。出铲、入土和翻转过程中整根铲柄等长，打横时只在两掌里换支点。
      const length=(Math.hypot(measure.u-fp.q.u,measure.v-fp.q.v)*(2.83/1.155)-1.093*body.armUnit)/scale;
      const stroke=h=>ramp(h-.14,h,u)*(1-ramp(h+.016,h+.159,u));
      const lift=1-stroke(hit)-(gather?0:stroke(.579));
      const angle=h=>ramp(h+.113,h+.218,u)*(1-ramp(h+.225,h+.329,u));
      const carry=gather?ramp(hit+.032,.576,u)*(1-ramp(.763,.954,u)):0;
      const roll=gather?ramp(.592,.708,u)*(1-ramp(.757,.914,u)):angle(hit)-angle(.579);
      const scoop=gather?u-hit:u-(u<.534?hit:.579);
      const [x,y,z]=PP.COUNTRY3D.earthBasket,pot=sitePoint([x,y,z+.2],work.id);
      const yaw=.211*sin(9.13*u)*lift;
      const from=add(base,[yaw/scale,(.905*lift-.135)/scale,.241*lift/scale]);
      // 先抬过前板再转身。偏头看右边的篓时，铲尖依旧在篓口上方，横把给右袖留空。
      const tip=mix(from,add(pot,[(-.535+.197*yaw)/scale,1.12/scale,.753/scale]),carry);
      const shoulderLine=add(shoulder,[.462*L*carry,-.515*L,1.12*L]);
      const axis=unit(sub(tip,shoulderLine)),wing=unit(cross(Y,axis)),up=cross(axis,wing);
      const twist=-(gather?.584:.426)*roll;
      const side=add(mul(wing,cos(twist)),mul(up,sin(twist)));
      const spade=frame(tip,[...axis,...side,...cross(axis,side)]);
      spade.sx=length/8.8;
      trace.pair=1;trace.fixed=[true,true];
      tool('gardenSpade',spade,0);
      for(const d of [-1,1]){
        const place=pt(spade,[-length,d*.884,0]);
        grasp(d,place,wrap(spade,[0,-d,0],.093,[.973,0,-.091],.869));
      }
      // 叶土贴在钢刃的凹面。翻料时碎屑由箱中原有的土层接住。
      const filled=ramp(.002,.096,scoop)*(1-ramp(gather?.3:.165,gather?.468:.254,scoop));
      const tray=child(spade,[-.61*spade.sx,0,.054],ID,.947);
      if(filled>.007)tool('soil',child(tray,origin,ID,filled),0);
      if(gather){
        const fall=clamp((u-.616)/.167);
        if(worm&&work.showWorm!==false&&u>hit+.015&&u<.934){
          const k=ramp(hit+.015,hit+.09,u)*(1-ramp(.851,.934,u));
          const slip=ramp(.493,.616,u),at=pt(tray,[.108,.762*slip,.211+.056*slip+.073*sin(PI*slip)]);
          const f=orient(at,.587+.239*sin(u*23.7),.546+.602*fall,.036,1,k);
          scatter('worm',f,pot,fall,.245);
        }
        if(!worm)for(let i=0;i<6;i++){
          const k=(u-.568-i*.014)/.175;
          // 沿翻低的一边滑下，不能让土块穿过铲底。
          const at=pt(tray,[.116+.024*sin(3*i),.576+.034*cos(5*i),.206]);
          scatter('soil',orient(at,.741+k*i,i,.251,1,.297-.043*i/6),pot,k,.216);
        }
      }
    }
    function waterBed(){
      const lift=ramp(.027,.231,u)*(1-ramp(.747,.985,u));
      const pour=ramp(.173,.376,u)*(1-ramp(.654,.876,u)),yaw=.139*sin((u-.327)*13.26)*pour;
      const f=orient(position(0,.874+1.213*lift,-.376+.731*lift),.019,.014+.761*pour,yaw);
      const {rose,grip,r}=bedSpray;
      trace.pair=1;
      trace.farmCarry={count:2,align:1,opening:0,gap:0};
      tool('bedCan',f);
      for(const side of [-1,1]){
        const palm=[-.893*side,0,.637];
        grasp(side,pt(f,[side*grip,0,0]),wrap(f,Y,r,palm,.944));
      }
      const s=work.site,side=fp.q.v<s.v?-1:1;
      trace.station=(actual,submit)=>{
        const can=actual('bedCan');
        if(!can||u<.312||u>.921)return;
        const tip=pt(can,rose);
        for(let i=0;i<34;i++){
          const t=(u*5.476+i*.381961)%1,birth=u-t/5.476;
          if(birth<.312||birth>.724)continue;
          const a=i*TAU/8,d=i%9===8?0:.119;
          const from=add(tip,rotate(can.r,[d*cos(a),d*sin(a)*.954,-d*sin(a)*.301]));
          const x=.964*sin((birth-.378)*10.4)+.186*cos(a);
          const to=sitePoint([x,side*(.562+.135*sin(a)),.457],'garden');
          // 每一道细流从解算后的真实莲蓬嘴起，末端落进限高起伏的田垄。
          const p=mix(from,to,t);
          p[1]+=.752*max(.12,from[1]-to[1])*t*(1-t);
          submit('drop',prop('drop'),orient(p,.07,.648*t-.711,0,1,.734+.167*cos(a)));
        }
      };
    }
    function gestures(a){
      if(a==='water'&&work?.k==='country'&&work.site?.kind==='plot')return waterBed();
      const rise=dur?ramp(0,.232,u)*(1-ramp(.812,1,u)):1,off=1-rise;
      const X0=min(2.319,hx*.61);
      if(a==='water'||a==='can'){
        trace.pair=1;
        const flow=a==='can'?0:ramp(.165,.446,u)*(1-ramp(.699,.914,u));
        const shift=sin((u-.261)*TAU);
        const pos=position(X0+.018-.941*rise+.471*flow+.238*shift*flow+swayX,1.741+1.396*flow-.383*off+swayY,.414);
        const can=orient(pos,.039+.39*flow+.042*shift*flow,.073,.465);
        tool('can',can);
        grasp(1,pos,wrap(can,Y,.102,[-.795,0,.614],.927));
        surface(-1,can,[-1.579,-.654,-.314],Y,.465);
        if(a==='water'){
          trace.roseWater={u,still:work?.still};
        }
      }else if(a==='rod'||a==='fish'||a==='retract'){
        trace.pair=1;
        const f=fp.fish||fp.p.fishing||{},bite=f.ph==='nibble'||f.ph==='bite',reel=f.ph==='reel';
        // 玩家随时都能收竿。记下上一帧的倾角、颤动与摇柄相位，连抛竿中途也从原处退回。
        const last=winding&&state?.rodPose,back=1-lineOut,pull=sin(back*PI);
        const since=f.t0==null?el:max(0,t-f.t0/1000);
        const cast=last?last.cast*lineOut:1-ramp(.18,.681,since);
        const swing=last?last.swing*lineOut:sin(PI*ramp(.219,.755,since));
        const jerk=last?last.jerk*lineOut:(bite?.107*sin(t*23):0)+.151*ramp(0,.224,since)*cast;
        const lift=last?last.lift*lineOut:reel?.28:0;
        const angle=last?last.angle+back*4.316:reel?t*12.5:-.395+.08*tremor;
        const curl=last?lerp(last.curl,.944,ramp(0,.335,back)):reel?.944:.827;
        if(!winding&&state)state.rodPose={cast,swing,jerk,lift,angle,curl};
        const y=1.116+.325*cast-.159*swing+.041*tremor+jerk+.486*pull-.243*back;
        const pos=position(X0*.721-.319-.367*swing+swayX+.073*pull,y+swayY,.012);
        const rod=orient(pos,.23-.498*cast+.538*swing+lift+.38*jerk+.12*pull,.21+.392*swing-.16*cast+.018*back,-.011);
        if(lineOut)tool('rod',rod);
        const reelF=child(rod,reelAxis,rotation(angle));
        if(lineOut)tool('handle',reelF);
        // 软木直径仍按实物。手指跨过十边形的棱时为相邻指环间的弦保留余量。
        grasp(1,pos,{...wrap(rod,Y,.099,[-.75,0,.71],.986),padScale:.105/.099});
        // 摇把中心绕轮盘走，手中的自由套管不跟盘面翻腕。其轴线与竿上轮轴平行。
        grasp(-1,pt(reelF,reelGrip),{...wrap(rod,Z,.058,[1,.31,0],curl),winch:true});
        if(!winding)trace.tip=pt(rod,[rodEnd[0]-.061,rodEnd[1],rodEnd[2]]);
      }else if(a==='press'||a==='pump'){
        // 两台机器都先扶稳，再下压。握点来自实物的销轴和导套，手间不作相对平移。
        const pump=a==='pump',C=PP.COUNTRY3D,id=pump?'garden':'orchard',side=pump?-1:1;
        const press=pump?C.pumpGrip(u):C.pressGrip(u),rest=pump?C.pumpRest:C.pressRest;
        const p=sitePoint(press,id)||position(.646*side,1.49+press[2]-3.6);
        const q=sitePoint(rest,id)||position(-.652*side,1.36);
        const end=sitePoint(add(press,pump?X:Y),id);
        const axis=end?sub(end,p):[-side,0,0],close=ramp(.083,.153,u)*(1-ramp(.847,.913,u));
        // 虎口沿横杆朝身体中线，掌根稍靠后，压下时袖口从横杆上方让过。
        const normal=pump?[0,-.47,.882]:[0,-.215,.975];
        grasp(side,p,wrap(null,axis,siteRadius(.044),normal,.174+.783*close));
        grasp(-side,q,wrap(null,Y,siteRadius(.043),[.095*side,0,.997],.173+.741*close));
      }else if(a==='compost'||a==='worm'||a==='mixGrounds'||a==='mixLitter'||a==='spreadGrounds'){
        if(body?.compostShoulder&&fieldPoint())return turnSoil(a);
        const worm=a==='worm',cycle=u*(worm?1:3),angle=TAU*cycle;
        const turn=worm?ramp(.207,.497,u):.5-.5*cos(angle),lower=worm?ramp(.532,.742,u):0;
        const tip=worm?ramp(.619,.786,u)*(1-ramp(.799,.959,u)):0;
        const bucket=orient(position(-1.67+.219*lower+swayX,1.327+.111*turn-1.982*off+swayY,.026),-.097,-.131,.046);
        if(worm){
          tool('pail',bucket,0);
          carryHandle(bucket,false);
        }else{
          const lip=sitePoint([-.704,.846,2.129])||position(-1.34,1.807);
          grasp(-1,lip,pad('flat',.388+.171*turn,[.23,-1,.11]));
        }
        const target=sitePoint([.322+.14*cos(angle),.246,1.866])||position(.448,2.203);
        const dig=add(target,[.144*sin(angle),-.141-.321*cos(angle),.106]);
        const first=position(1.227,1.661-.992*off,-.043);
        const scooped=worm?position(.927,2.464-.032*turn,-.35):position(.933,2.593-.357*cos(angle),-.103);
        const raised=mix(dig,scooped,turn);
        const over=add(bucket.p,[.083,1.096-.23*lower+.254*sin(PI*lower),0]);
        const end=mix(first,mix(raised,over,lower),rise);
        const rake=orient(origin,.493+.234*turn+.496*lower+.592*tip,.674-.439*turn,.579*turn+.976*tip);
        const blade=[0,1.073,.027];
        rake.p=sub(end,pt(rake,blade));
        tool('trowel',rake);
        grasp(1,rake.p,wrap(rake,Y,.115,[-.83,0,.56],.931));
        const fill=worm?ramp(.246,.344,u)*(1-ramp(.717,.808,u)):ramp(.053,.196,cycle%1)*(1-ramp(.574,.743,cycle%1));
        if(fill>.007)tool('soil',child(rake,blade,ID,fill));
        if(worm&&u>.312){
          const fall=ramp(.686,.776,u);
          const load=mix(pt(rake,[0,1.09,-.053]),pt(bucket,[0,.245,-.113]),fall);
          tool('worm',orient(load,1.098+.188*sin(5*angle),-.12+.516*fall,.052,1,ramp(.312,.371,u)));
        }
      }else if(a==='grind'){
        // 装备预览和实体主角指向同一个固定扶柄、同一根摇把。
        const m=PP.COUNTRY3D.millPose(u,work?.turn),k=m.spin;
        const right=sitePoint(m.right)||position(.928+.244*cos(k),1.546-.382*sin(k),.23);
        const left=sitePoint(m.left)||position(-X0,1.105);
        const radius=siteRadius(.037);
        grasp(1,mix(position(X0,1.126),right,m.load),wrap(null,Y,radius,[-1,0,.48],.213+.698*m.grip));
        grasp(-1,mix(position(-X0,1.105),left,m.load),wrap(null,Y,radius,[1,0,.48],.388+.441*m.grip));
      }else if(a==='seed'||a==='sow'||a==='layStraw'||a==='layHusk'){
        const bed=a==='sow'&&work?.seedBed,lay=!!bed||a==='layStraw'||a==='layHusk';
        const offer=lay?ramp(.085,.289,u)*(1-ramp(.483,.746,u)):0;
        const sack=position(-X0+.264*rise+swayX+1.216*offer,1.372-(lay?.373:2.262)*off+.058*tremor+swayY,lay?.22:.076);
        const bag=orient(sack,-.167+.049*tremor,-.258,.093);
        tool(bed?'seedSack':a==='layStraw'?'strawSack':a==='layHusk'?'huskSack':'pouch',bag,0);
        if(lay)grasp(-1,pt(bag,[-.46,-.028,-.675]),wrap(bag,Y,.069,[.973,0,.284],.873));
        else surface(-1,bag,[-.488,-.206,.069],[1,.36,-.13],.728);
        const dip=a==='seed'?0:ramp(.06,.341,u),fling=ramp(.386,.675,u),ret=ramp(.718,.997,u);
          const pinch=dip*(1-ramp(.545,.697,u));
          const target=pt(bag,lay?[.124,.782,-.076]:[.104,.536,-.174]);
          const x=lerp(lerp(idleX-.792,target[0],dip),.655,fling);
          const y=lerp(lerp(1.368,target[1]+hy,dip)+.224*sin(PI*dip),2.39,fling)+.223*sin(PI*fling);
          const p=position(lerp(x,idleX-.441,ret),lerp(y,1.108,ret),
            (lay?lerp(-.312,target[2]-.079,dip*(1-fling)):-.312)+.821*fling);
          if(a==='seed')relaxed(1,p,.23);
          else grasp(1,p,wrap(null,Y,.037,[-1,0,.43],.23+.713*pinch,'pinch'));
          if(lay){
            const n=bed?bed.length:15;
            for(let i=0;i<n;i++){
              const t=i/(n-1),start=.458+.124*t,k=max(0,(u-start)/(.61+.296*t-start));
              if(u<.344||k>1)continue;
              const at=add(p,[-.161+.058*sin(4*i),-.046+.039*cos(3*i),.076+.044*sin(i)]);
              const f=orient(at,i+.415*k,.652*k,1.637*i+3.842*k,1,(1.043-.246*k)*ramp(.344,.424,u));
              if(bed){
                f.k*=1.57;
                scatter('grain',f,sitePoint(bed[i],work.id),k,.416+.133*sin(PI*t));
              }
              else scatter(a==='layHusk'?'husk':'stubble',f,fieldPoint(i,n),k,.183+.123*sin(PI*t));
            }
          }else if(a!=='seed')for(let i=0;i<10;i++){
            const k=(u-.601-i*.008)/.346;
            if(k<0||k>1)continue;
            tool('grain',orient(position(.349-k*(1.132+.135*i)+.036*i,2.397+sin(k*PI)*(.404+.069*(i%4))-2.3*k*k,.484+1.431*k),k*7+i,0,.043,1,1.064-.511*k));
          }
      }else if(a==='wood'||a==='eat'||a==='snack'){
        trace.pair=1;
        const logs=a==='wood',eat=a==='eat',bite=eat?Math.pow(max(0,sin(el*TAU/.82)),3):0;
        const p=position((eat ? .03:logs?0:.424)+swayX,logs ? .942+walk*.084*sin(tick):1.512+.582*bite-.134*tremor-2.413*off+swayY,-.179-.153*bite);
        const [item,scale]=logs?['logs',1]:portion(eat&&fp.p?.fpFood);
        const cup=/(juice|tea|slush|honey|milk|hive)$/.test(item);
        const f=orient(p,.037*tremor,.142+(cup ? .582:.152)*bite,logs?-.211:0,1,eat?(1.17-.362*u)*scale:1);
        tool(item,f);
        const pieces=logs&&fp.wood?max(1,Math.round(fp.wood*3/35)):3;
        for(const side of [-1,1]){
          if(logs)surface(side,f,[side*.734,pieces<3?-.2877:-.3437,pieces===1?0:-.23],Y,.669);
          else surface(side,f,cradle(item,side),[-side,.36,.24],.633);
        }
      }else if(a==='lineNest'){
        // 解开草绳后从两只前爪送出。过门槛时已经躺平，先落到窝沿，再松散进垫层。
        trace.pair=1;trace.fixed=[true,true];
        const push=ramp(.081,.393,u),letGo=ramp(.329,.425,u),open=ramp(.512,.792,u);
        const toss=clamp((u-.358)/.246),back=ramp(.543,.881,u);
        const at=position(.123+swayX,1.071+.742*push-.271*off-.261*back+swayY,.016+1.261*push-.966*back);
        const arms=orient(at,.152,.248+.221*push,-.062);
        const fan=1+.541*ramp(.385,.532,u)*(1-ramp(.552,.67,u));
        const bundle=orient(at,.152+.37*toss,.248+.221*push+.916*toss,-.062+.757*toss,1,(1-.983*open)*fan);
        if(u<.792)scatter('looseStraw',bundle,fieldPoint(),toss,.369);
        if(u>.376&&u<.744)for(let i=0;i<11;i++){
          const a=2.399*i,fall=(u-.376-.014*(i%5))/(.228+.016*(i%6));
          const p=pt(arms,[.172*cos(a),.269+.116*sin(a),.095*cos(a*3)]);
          const r=.455+.071*cos(a*5);
          const end=sitePoint([r*cos(a),.083+.79*r*sin(a),1.788+.149*sin(3*a)],'pasture');
          scatter('stubble',orient(p,a+.819*fall,.359*i,1.057*fall,1,(1.427+.278*cos(3*a))*ramp(.376,.456,u)),end,fall,.536+.131*sin(a));
        }
        for(const side of [-1,1])surface(side,arms,[side*(.246+.323*letGo+.747*back),-.151-.063*side,0],
          [-side,-.14,.111+.376*letGo],.83-.638*letGo);
      }else if(!work?.gather&&(a==='feed'||a==='wheat'||a==='bundle')){
        trace.pair=1;
        const give=a==='feed',scoop=ramp(.284,.584,u),toss=ramp(.493,.773,u);
        const p=position(X0*.884+.341*off-.716*rise-.741*(give?toss:0)+swayX,
          1.292+.428*scoop-1.692*off-.57*(give?toss:1-scoop)+swayY,-.031+.483*toss);
        const target=a==='bundle'?sitePoint([.073,.107,.729],'farm'):
          give?sitePoint([-.129,-.16,2.311],'pasture'):sitePoint([.423,-.167,2.69],'farm');
        const from=give?toss*(1-ramp(.843,.999,u)):rise*(1-scoop);
        const bundle=orient(target?mix(p,target,from):p,.542-.376*scoop+.444*(give?toss:0),.164+.649*(give?toss:0),-.046,1,give?1-.618*ramp(.732,.901,u):1);
        if(give?u<.867:u>.184)tool(a==='bundle'?'strawBunch':give?'feed':'wheat',bundle);
        surface(1,bundle,[.214,-.11,0],[-1,.16,.11],.83-.387*(give?toss:0));
        surface(-1,bundle,[-.214,-.19,0],[1,.23,.11],.822-.489*(give?toss:0));
      }else{
        const egg=a==='nest',fruit=a==='fruit',brush=a==='fleece',milk=a==='milk',jar=milk||a==='hive';
        const pick=fruit?'apple':brush?'wool':egg?'egg':jar||a==='feed'||a==='wheat'?a:a==='bundle'?'strawBunch':'carrot';
        let name=pick;
        if(fruit)name=['apple','pear','peach'][work?.site?.i%3]||'apple';
        if(a==='pick'){
          const id=work?.record?.farm?.[work?.site?.i]?.crop;
          name=id&&PP.LIFE?.CROPS_IDS?.includes(id)
            ?(id==='carrot'||id==='tomato'?id:'crop/'+id)
            :/番茄|西红柿/.test(ps.label)?'tomato':'carrot';
        }
        const pull=ramp(.258,.564,u),deposit=brush||jar?ramp(.59,.826,u):ramp(.558,.806,u),release=ramp(.798,.911,u);
        const yLift=fruit?1.524*(1-pull):.07;
        const asideBasket=brush&&work?.service?ramp(.112,.214,u)*(1-ramp(.674,.836,u)):0;
        const basketPos=position(-X0+.582*rise+swayX-.362*asideBasket,1.107+.217*deposit-2.493*off+swayY,
          .076-.774*asideBasket);
        // 手臂垂下时，让篮绕腕转到胯外。提起后压住外沿，给接物的右手留下入口。
        const wide=!!work?.gather,ear=wide?creelEar:trayEar;
        const carrying=work?.gather?.feed?1-u:u;
        const dodge=wide&&!egg&&!fruit?ramp(.054,.163,carrying)*(1-ramp(.464,.649,carrying)):0;
        const tray=wide?frame(add(basketPos,[.394-.588*dodge,-.087-.417*dodge,.398-.879*dodge])):
          orient(basketPos,-.107+.083*off,-.121+.211*off,-1.816*off);
        // 量杯从桶口方向抬起时，左手先让到外侧。开始倾倒前把瓶口接回杯沿下方。
        const aside=milk?ramp(.01,.176,u)*(1-ramp(.33,.51,u)):0;
        const present=milk?ramp(.328,.496,u)*(1-ramp(.76,.924,u)):0;
        const shelf=a==='hive'&&work?.service?ramp(.014,.106,u)*(1-.694*ramp(.381,.579,u))+.694*ramp(.751,.848,u):0;
        const bottle=add(basketPos,[.924-1.11*aside-.671*shelf,.136-.785*aside+.206*present,.012+1.092*present-.467*shelf]);
        // 开掌对准、贴近、合指依次发生。收手按相反顺序退回，手腕不因器皿出现而突然翻转。
        const contact=(a,b)=>ramp(a,b,u)*(1-ramp(1-b,1-a,u));
        trace.farmCarry={count:brush||jar?2:1,align:contact(0,.057),opening:.839*(1-contact(.076,.127)),
          gap:(brush&&work?.service?.516:wide?.475:.342)*(1-contact(.019,.087))};
        let filled;
        if(!jar){
          emit(prop(wide?'pickingBasket':brush&&work?.service?'woolBasket':'sideBasket'),tray,'basket',0);
          grasp(-1,pt(tray,ear.at),wrap(tray,Y,ear.radius,[1,0,1.156],.908));
          if(egg&&!work?.gather){
            const e=harvestSeat('egg'),tilt=compose(rotation(0,0,-.82),rotation(e.turn,e.pitch));
            tool('egg',child(tray,[-.269,e.at[1],.103],tilt,e.size),0);
          }
        }else{
          // 垂腕的最后几度让瓶底顺着左胯绕向前方，给圆身主角的衣摆留出余地。
          const vial=orient(bottle,0,-.633*ramp(.713,.96,off),-1.636*off);
          emit(prop(work?.service?(milk?'openMilkJar':'openHoneyJar'):milk?'milkJar':'honeyJar'),vial,name,0);
          if(work?.service&&u>(milk?.487:.389)){
            const q=ramp(milk?.487:.389,.754,u);
            filled=child(vial,[0,.272+q*.162-.113*ramp(.806,.978,u),0]);
          }
          grasp(-1,pt(vial,jarEar.at),wrap(vial,Y,jarEar.radius,[1,0,.733],.918));
        }
        if(wide)return gatherAt(name,egg,fruit,off);
        const handTarget=position(lerp(X0*.77,.426,pull)+swayX,
          (fruit?1.354:.668)+(.996+.112*fruit)*pull+yLift+.359*sin(PI*pull)+swayY,
          .09-.358*pull+.45*(1-ramp(.331,.521,u)));
        let pos;
        if(brush||jar){
          const k=sin(TAU*u*(brush?2.11:2.63));
          pos=position(X0*.669+.265*k-.442*pull+.585*off,1.538+.382*k-.842*off,.062);
          const stand=work?.service;
          if(brush&&stand){
            // 梳毛齿着落在活羊外侧。顺毛走两遍，抬梳时离开羊身，最后将松毛送进篮底。
            const [x,y]=stand.at,pass=ramp(.222,.658,u),run=(pass*2)%1;
            const stroke=.5-.5*cos(2*PI*run),lift=ramp(.42,.697,run)*(1-ramp(.799,1,run));
            const touch=ramp(.077,.221,u)*(1-ramp(.675,.825,u));
            const spot=sitePoint([x+.432+.121*lift+.103*stroke+.13*ramp(.68,.754,u),y+.304+.093*stroke,
              2.533-.274*stroke],'pasture');
            // 斜持梳柄，柄尾偏向惯用手，不能从眼位看去只剩一个挡住梳齿的拳头。
            const f=frame(origin,compose(rotation(PI,.036),rotation(-1.023,0)),.872);
            const release=ramp(.619,.838,u),tip=[0,.27,.289];
            const rest=mix(pos,pt(tray,[.43,1.219,.155]),release*(1-ramp(.836,.969,u)));
            f.p=mix(rest,sub(spot,pt(f,tip)),touch);
            tool('fleece',f);
            if(u>.649){
              const arc=ramp(.716,.863,u),from=pt(f,[0,.253,.428]),to=pt(tray,[0,.143,0]);
              tool('wool',frame(add(mix(from,to,arc),[0,.38*sin(PI*arc),0]),tray.r,.831*ramp(.659,.766,u)),1);
              if(items.at(-1)?.key==='wool')items.at(-1).transfer=arc;
            }
            grasp(1,pt(f,[0,-.562,0]),wrap(f,[0,-1,0],.079,[.55,0,.84],.897));
          }else if(brush){
            const point=sitePoint([-.27+.248*k,.179*k,3.715+.206*cos(TAU*u*2.11)],'pasture');
            const f=orient(origin,.461+.169*k,.564,-.416,1,.872);
            f.p=point?mix(pos,sub(point,pt(f,[0,.27,.218])),rise):pos;
            tool('fleece',f);
            if(u>.449)tool('wool',child(tray,[0,.143,0],ID,.831),0);
            grasp(1,pt(f,[0,-.562,0]),wrap(f,Y,.079,[-.55,0,.84],.897));
          }else{
            // 旋转杯沿或蜜棒，让液滴从真实工具末端垂直落进瓶里。
            const pour=ramp(milk?.323:stand?.271:.174,milk?.475:.397,u)*(1-ramp(.75,.919,u));
            trace.pair=ramp(milk?.328:stand?.283:.174,milk?.478:.378,u)*(1-ramp(.76,.917,u));
            const lean=ramp(.371,.713,u)*(1-ramp(.746,.918,u));
            const angle=milk?ramp(.431,.517,u)*(1-ramp(.747,.918,u)):0;
            const gather=stand?ramp(.063,.168,u)*(1-ramp(milk?.29:.268,milk?.38:.355,u)):0;
            const honeyBar=stand&&!milk?.373:0;
            const turn=milk?lerp(.123-.022*k,milkTilt,lean):lerp(.634-.137*k,.337-.087*k,honeyBar?pour:0);
            const park=honeyBar?1-ramp(.092,.161,u)+ramp(.804,.914,u):0;
            const f=orient(origin,lerp(turn,milk?1.321:1.092,gather),lerp(.108,milkPitch,angle),
              lerp(lerp(-.057+1.219*off+(milk?.782:honeyBar?-.313:.164)*pour,-.291,park),milk?-.068:.329,gather));
            const lip=milk?milkOutlet(f):[-.535-honeyBar,-.165,0];
            const aim=add(bottle,[.02,1.077+.139*k,0]);
            const bowl=milk&&sitePoint([-2.034,-.027,2.387],'pasture');
            const keep=honeyBar?.897*(1-ramp(.089,.146,u)+ramp(.799,.903,u)):
              stand?.852*(1-ramp(.103,.156,u)):0;
            const ladle=position(X0*.476+swayX,1.787+.211*k-1.344*off,.043-keep);
            const dip=bowl?mix(ladle,[min(.967,max(-.10,bowl[0])),ladle[1]-.741,min(1.212,max(0,bowl[2]))],
              ramp(.019,.199,u)*(1-ramp(.339,.524,u))):ladle;
            f.p=mix(dip,sub(aim,pt(f,lip)),pour);
            if(stand){
              const [x,y,z]=stand.at,scoop=ramp(.147,.214,u)*(1-ramp(milk?.269:.243,milk?.342:.306,u));
              // 蜜槽只高出液面一小截。抽出时沿槽口放平、转过来，避免先举到自己眼前。
              const over=milk?.634:.634-.338*ramp(.215,.27,u);
              const spot=sitePoint([x-(milk?.033:.088),y+(milk?.084:-.017),
                z+(milk?.092:.004)+over*(1-scoop)],work.id);
              const down=ramp(.071,.154,u)*(1-ramp(.518,.678,u)),clear=sin(PI*pour);
              const scoopAt=milk?spot:sub(spot,rotate(f.r,[-.477-honeyBar,0,0]));
              const place=mix(mix(ladle,scoopAt,down),sub(aim,pt(frame(origin,f.r),lip)),pour);
              const enter=sin(PI*down)*(1-pour);
              f.p=add(place,[0,(milk?.237:.374)*clear+(milk?.883:.957)*enter,-.294*clear]);
            }
            if(honeyBar)emit(prop('gatherDipper'),f,'dipper',1);
            else tool(milk?'cup':'dipper',f);
            if(milk)grasp(1,pt(f,[.574,0,0]),wrap(f,Y,.052,[-1,0,.811],.914));
            else grasp(1,pt(f,[.365,0,0]),wrap(f,[-1,0,0],.049,[0,.44,1],.965));
            const dose=stand?ramp(.204,.318,u):1;
            const surfaceMilk=milk&&dose>.001&&milkSurface(f,u>=.746,dose);
            if(milk?surfaceMilk?.spill&&u>.478&&u<.746:u>.382&&u<.756){
              const top=pt(f,lip),base=add(bottle,[0,.441,0]);
              const count=milk?6:3;
              for(let j=0;j<count;j++){
                const v=(u*3.861+j/count)%1;
                tool(milk?'dropMilk':'nectar',frame(mix(top,base,v),ID,.834));
              }
            }
            if(surfaceMilk)emit(surfaceMilk.shape,f,'measuredMilk',1);
            if(filled)tool(milk?'filledMilk':'filledHoney',filled,0);
          }
        }else{
          const open=ramp(.667,.774,u),gripFactor=pull*(1-open),seat=harvestSeat(name);
          const k=ramp(.255,.337,u),sun=name==='crop/sunflower';
          const end=pt(tray,seat.at);
          pos=mix(handTarget,end,deposit);
          pos[1]+=.644*sin(PI*deposit);
          // 过篮沿时两臂共同避让。果物还在空中时将其交给左臂，松开右手后它随篮移动。
          trace.pair=ramp(.458,.638,u)*(1-ramp(.829,.926,u));
          // 大果从侧下方托起。葵花偏向肩外，别让花瓣从袖筒穿过去。
          const broad=seat.broad?1-pull:0;
          const r=rotation(lerp(sun?-.831:-.023+.314*broad,seat.turn,deposit),
            lerp(sun?.761:.28+.935*broad,seat.pitch,deposit));
          const fruitFrame=frame(pos,compose(tray.r,r),k*seat.size);
          if(k>0)tool(name,fruitFrame,u>=.704?0:1);
          const gripPos=pt(fruitFrame,sun?[.014,-.178,0]:cradle(name,1));
          // 越过提梁时先松掌，沿篮外侧撤回。手指不跟着果实沉入篮子。
          gripPos[0]+=.539*open+.41*release+2.925*ramp(.813,1,u);
          gripPos[1]+=.742*open+.6*release;
          gripPos[2]-=.061*open+.191*release;
          const hold=sun?wrap(fruitFrame,Y,.034,[-1,.06,.28],.198+gripFactor*.704):
            pad('support',.183+gripFactor*.54,[-1,.36,.24],fruitFrame);
          grasp(1,sun?gripPos:add(gripPos,mul(hold.normal,name==='crop/corn'?.092:.056)),hold);
        }
      }
    }
  }

  function stateOf(fp,ps,id){
    const t=ps.t,work=fp.work,kind=ps.kind,dur=ps.dur,action=ps.action;
    let state=history.get(fp);
    if(!state||state.pet!==fp.p||t-state.t>1.5||t<state.t){
      state={pet:fp.p,t};history.set(fp,state);
    }
    state.t=t;
    const flight=trailing(state,t,'leaf',fp.glide,.247,fp.swim||dur||kind!=='hand');
    const fishing=kind==='rod'||kind==='fish';
    // 折返旧岸的收线只在当地完成。跨岛首帧复用同一个 fp 时，不在新场地多画一根竿。
    const bank=id||'home';
    if(fishing)state.lineSite=bank;
    // 424 ms 收线过后，留出一小段空手回落。换岸、入水和新操作直接接管。
    const wind=trailing(state,t,'line',fishing,.664,state.lineSite!==bank||fp.swim||fp.glide||dur||
      kind!=='hand'||fp.hearth||fp.deskPage||fp.cup&&!fp.cup.stowed);
    const elapsed=fishing?0:wind?t-state.line:1;
    const lineOut=1-ramp(0,.424,elapsed),lineGrip=1-ramp(.424,.664,elapsed);
    // 咖啡簿里只借一份只读配方。杯子和两只手照常由同一副骨架装配，合卷不改背包。
    const preview=!dur&&!fp.hearth&&fp.cafePage?.available>=110&&fp.cafePage.q;
    const carrying=preview||(!dur&&kind==='hand'&&fp.cup&&!fp.cup.stowed?fp.cup:null);
    const coffee=!!(carrying||work?.coffee||dur&&action.startsWith('c'));
    const twig=fp.twig,lifting=twig&&twig.pet===fp.p&&twig.id===id&&t*1000>=twig.t0&&
      t*1000<twig.t0+twig.dur&&!dur&&kind==='hand'&&!fp.cup&&!fp.swim&&!fp.glide&&!fp.air&&!fp.hearth;
    const supplies=id&&!dur&&PP.econ?.E?.()?.fieldwork?.[id]&&PP.FIELDWORK?.state(id);
    const item=supplies&&!supplies.done&&fieldKit(id,supplies.load,supplies);
    return {...ps,id,flight,fishing,lineOut,lineGrip,carrying,coffee,lifting,memory:state,winding:!fishing&&lineGrip>0,
      load:supplies?.load,item};
  }
  // 让右肩对正绞柄轴。短臂走近半步，较高的角色为前臂和嘴部留出空间。
  function dewStand(p,key){
    const [x,y]=PP.DEW_HOUSE.targets[key],{scale:s,beaked}=PP.FOLK_RIG.measure(p);
    if(key==='jar')return {u:39.63,v:25.311-.509*(s-1),yaw:PI/2,pitch:-.941};
    const snout=beaked&&s>.865?.077:.037;
    return key==='net'?{u:x-.226*s,v:y+.746+.487*max(0,s-.86)+snout,yaw:-PI/2-.491,pitch:-.806}:
      {u:x+.071*s,v:y-.76-.446*s,yaw:PI/2,pitch:-1.061};
  }
  PP.TRAVEL_KIT={kit,stateOf,prop,parasol,leafPoint,nozzle,frame,orient,rotation,pt,child,fieldKit,portion,dewStand};
})();
