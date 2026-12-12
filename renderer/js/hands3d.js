// 第一人称的爪、翼、鳍和随身物件。只在第一次遇见角色/道具时放样。
// 腕关节在原点，x 朝右、y 指向趾尖、z 朝掌心，1 单位约等于前掌宽。
// 皮毛、肉垫和袖口各有自己的轮廓和顶点色，不在世界坐标里采样移动的毛纹。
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
        M:new Uint8Array(this.M),I:new Uint16Array(this.I)};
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
  let stream, tmpP=new Float32Array(0), tmpN=new Float32Array(0), outCount=0;
  function reserve(size) {
    if(stream&&stream.m.length>=size)return;
    let n=8192;while(n<size)n*=2;
    const next={p:new Float32Array(n*3),n:new Float32Array(n*3),c:new Float32Array(n*3),
      m:new Float32Array(n),w:new Float32Array(n)};
    if(stream)for(const a of ['p','n','c','m'])next[a].set(stream[a]);
    stream=next;
  }
  const MU=2.83,MZ=1.155,D=2.35,depth=13.2;
  function project(cam,H) {
    outCount=0;
    const cy=cos(cam.yaw),sy=sin(cam.yaw),cp=cos(cam.pitch),sp=sin(cam.pitch);
    const [ox,oy,oz]=cam.eye,scale=2*D*Math.tan(cam.fov*.5)/H,d=D/depth;
    const ux=-cy*sp,uy=-sy*sp,fx=cy*cp,fy=sy*cp;
    function emit(g,f) {
      const {P,N,C,M,I}=g;
      if(tmpP.length<P.length){tmpP=new Float32Array(P.length);tmpN=new Float32Array(P.length);}
      reserve(outCount+I.length);
      const r=f.r,k=f.k,sx=f.sx||1,[px,py,pz]=f.p;
      for(let j=0;j<P.length;j+=3){
        const a=P[j]*k*sx,b=P[j+1]*k,c=P[j+2]*k;
        const x=(px+r[0]*a+r[3]*b+r[6]*c)*scale,y=(py+r[1]*a+r[4]*b+r[7]*c)*scale,z=D+(pz+r[2]*a+r[5]*b+r[8]*c)*d;
        tmpP[j]=ox+(-sy*x+ux*y+fx*z)/MU;
        tmpP[j+1]=oy+(cy*x+uy*y+fy*z)/MU;
        tmpP[j+2]=oz+(cp*y+sp*z)/MZ;
        const na=N[j],nb=N[j+1],nc=N[j+2],nx=r[0]*na+r[3]*nb+r[6]*nc,ny=r[1]*na+r[4]*nb+r[7]*nc,nz=r[2]*na+r[5]*nb+r[8]*nc;
        tmpN[j]=-sy*nx+ux*ny+fx*nz;
        tmpN[j+1]=cy*nx+uy*ny+fy*nz;
        tmpN[j+2]=cp*ny+sp*nz;
      }
      const dst=stream;
      for(let i=0;i<I.length;i++){
        const index=I[i],a=index*3,b=(outCount+i)*3;
        dst.p[b]=tmpP[a];dst.p[b+1]=tmpP[a+1];dst.p[b+2]=tmpP[a+2];
        dst.n[b]=tmpN[a];dst.n[b+1]=tmpN[a+1];dst.n[b+2]=tmpN[a+2];
        dst.c[b]=C[a];dst.c[b+1]=C[a+1];dst.c[b+2]=C[a+2];
        dst.m[outCount+i]=M[index];
      }
      outCount+=I.length;
    }
    return emit;
  }
  function result() {
    const m=new PP.g3.Mesh();
    if(outCount)for(const a of ['p','n','c','m','w'])m[a]=stream[a].subarray(0,outCount*(a==='m'||a==='w'?1:3));
    return m;
  }

  // 暖白的翻边、扭绳、压脚、针织罗纹。胸针落在袖子外层，腕部转动时不会穿过皮毛。
  let sleeve;
  function knit(){
    if(sleeve)return sleeve;
    const s=new Shape(),c0=rgb('#295b62'),c1=rgb('#538b8b'),c2=rgb('#91b6ad'),rib=rgb('#f7e4bc'),dim=rgb('#ba9263');
    loft(s,[[-8,.873],[-4.8,.708],[-3.607,.651],[-3.13,.682],[-2.88,.627],[-2.174,.623],[-1.578,.566],[-1.313,.581],[-1.128,.535],[-1.028,.556],
      [-.837,.516],[-.681,.546],[-.612,.532],[-.541,.458]],18,
      (p,a,i)=>mul(mix(mix(c0,c1,.48+.246*cos(4*a+i*.42)),c2,.154+.11*cos(9*a)),.927+.113*sin(i*1.962+a)),cloth,
      (p,a,i)=>{const k=1+.033*cos(5*a+sin(i)),w=i<11 ? .115:0;return [k*p[0],p[1]+w*cos(a+i*.4),k*p[2]];});
    const border=[[-.6,.467],[-.565,.496],[-.49,.491],[-.47,.492],[-.418,.476],[-.39,.47]];
    loft(s,border,20,(p,a,i)=>[c0,c0,c1,gold,brass,c0][i],cloth);
    loft(s,[[-.411,.453],[-.378,.458],[-.132,.424],[-.102,.415]],40,
      (p,a,i,j)=>mix(dim,rib,(i===0||i===3 ? .21:.636)+(j%2===0 ? .33:-.211)),cloth,
      (p,a,i,j)=>{const k=j%2===0?1.011:.984;return [p[0]*k,p[1],p[2]*k];});
    loft(s,[[-.148,.423],[-.112,.452],[-.095,.454],[-.08,.454],[-.022,.44],[.002,.397],[-.018,.326]],22,
      (p,a,i)=>[dim,teal,gold,gold,c1,c2,shadow][i],cloth);
    // 绣在袖口上的小爪，分散的针脚绕到两侧，透视下仍有层次。
    const badge=[0,-.277,-.442];
    oval(s,badge,[.132,.136,.032],gold,steel,12,4);
    oval(s,[0,-.272,-.456],[.117,.118,.029],teal,cloth,12,4);
    oval(s,[0,-.305,-.482],[.051,.038,.012],gold,0,8,4);
    for(let i=-1;i<=1;i++)oval(s,[i*.051,-.234-.018*abs(i),-.48],[.019,.025,.012],cream,0,6,4,-i*.43);
    for(const side of [-1,1])for(let j=0;j<3;j++){
      const a=.49+j*.29,b=a+.1;
      line(s,[side*sin(a)*.459,-.318,-cos(a)*.459],[side*sin(b)*.446,-.24,-cos(b)*.446],.013,teal,cloth,5,false);
      line(s,[side*sin(b)*.446,-.24,-cos(b)*.446],[side*sin(b+.1)*.459,-.318,-cos(b+.1)*.459],.013,teal,cloth,5,false);
    }
    return sleeve=s.done();
  }
  const profiles={
    cat:[.5,.56,.18],dog:[.455,.62,.152],fox:[.414,.626,.139],arcticfox:[.456,.566,.157],fennec:[.405,.525,.143],
    rabbit:[.41,.65,.151],arctichare:[.43,.699,.162],lion:[.562,.61,.207],tiger:[.558,.584,.2],snowleopard:[.584,.55,.215],
    polarbear:[.61,.564,.181,5],brownbear:[.573,.58,.166,5],otter:[.48,.63,.137,5],
    capybara:[.431,.592,.125],marmot:[.427,.55,.128],porcupine:[.412,.589,.112],hedgehog:[.392,.517,.114,5],
    hamster:[.375,.48,.108],meerkat:[.397,.626,.117],monkey:[.433,.73,.12],frog:[.394,.711,.084],dragon:[.476,.639,.176,3]
  };
  function palette(p,fallback) {
    const a=p.pal || {},sp=p.d?.species||'cat';
    const base=rgb(a.base||fallback?.[0]||'#e88b3d'),light=rgb(a.light||fallback?.[1]||'#f9d7ad'),dark=rgb(a.dark||fallback?.[2]||'#b8592a');
    const paw=rgb(a.paw||a.base||fallback?.[0]),sole=rgb(a.inner||'#ea9595');
    const pad=/^(dog|fox|arcticfox|fennec|polarbear|brownbear|otter|lion|meerkat)$/.test(sp)
      ?mix(shadow,dark,.24):mix(sole,rgb('#da786d'),.4);
    return {sp,base,light,dark,paw,pad,sole,pattern:a.pattern,wing:rgb(a.wing||a.tail||a.dark||a.base),mark:rgb(a.tail2||a.light||a.base)};
  }
  // 趾根藏在圆掌内部，屈趾以掌指交界为轴。每根趾有独立的趾垫和外展幅度。
  function rounded(s,c,bones) {
    const {sp,base,light,dark,paw,pad,pattern}=c;
    const [w,l,b,count=4]=profiles[sp]||profiles.cat;
    const hare=sp==='rabbit'||sp==='arctichare',frog=sp==='frog',dragon=sp==='dragon';
    const wild=/^(polarbear|brownbear|meerkat|marmot|porcupine|hedgehog|capybara|dragon|dog|otter)$/.test(sp);
    const tabby=pattern==='tabby'||pattern==='mackerel'||sp==='tiger';
    const furry=!(frog||dragon),sock=pattern==='point'||pattern==='tux'||pattern==='dutch'||pattern==='urajiro'||/fox|fennec/.test(sp);
    const stem=sock?mix(base,paw,.2):base;
    const edge=mix(paw,light,tabby ? .32:hare ? .62:.1),shade=mix(dark,shadow,.17);
    const thick=w*.65,upper=hare ? .695:.636;
    const coat=(p,a,i,j,n)=>{
      const h=p[1],side=abs(cos(a)),back=max(0,-sin(a)),y=h+.042*sin(a*3+.7)+.019*cos(7*a);
      const sockline=pattern==='point' ? .34:pattern==='urajiro' ? .48:.54;
      let color=mix(stem,edge,sock?ramp(sockline-.09,sockline+.02,y):.64*ramp(.36,.86,y));
      if(tabby){
        const m=sp==='tiger' ? .98:.958;
        const length=.51+.39*side+.18*cos(a*5)+.23*(i===3?sin(4*a+.9):-sin(4*a+.1));
        if(i===3||i===6)color=mix(color,mix(dark,shadow,.11),clamp(m*length));
        if(i===4||i===7)color=mix(color,light,.147*length);
      }else if(sp==='snowleopard'){
        const q=sin(j*1.47+i*.43)*cos(i*1.52);
        color=mix(color,dark,.77*ramp(.32,.62,q));
      }
      color=mix(color,light,.43*max(0,sin(a))+.09*back);
      const tips=furry ? .049*cos(13*a+i*.51)+.033*sin(8*a-i*.33):0;
      return mul(color,.72+.28*ramp(-.06,.27,h)+.083*back+tips-.121*side-.043*ramp(.57,.77,h));
    };
    const rows=[[-.24,0],[-.118,.32,.275],[.035,.342,.281],[.102,w*.782,thick*.92],
      [.17,w*.819,thick*.969],[.269,w*.88,thick*1.015],[.326,w*.922,thick*1.032],
      [.379,w*.965,thick*1.045],[.48,w,thick*1.055],[.59,w*.986,thick*.983],
      [.684,w*.932,thick*.858],[.767,w*.748,thick*.602],[.815,w*.46,thick*.4],[.847,0]];
    loft(s,rows,28,coat,0,(p,a,i)=>{
      if(i>1&&i<12){
        const scallop=sin(a*3+.3)*(i<8 ? .036:.016)+.013*cos(7*a)+.021*sin(2*a+.219*i);
        // 上下两簇毛从掌面的网格连续生长，内层法线沿掌背过渡。
        if(furry&&i>=3&&i<=7){
          const tip=(i===4||i===6);
          const weight=Math.pow(abs(cos(a)),8);
          const wisp=weight*(tip ? .055:-.003);
          p[0]+=wisp*cos(a);p[2]+=wisp*sin(a);p[1]-=tip?weight*.081:0;
        }
        p[1]+=scallop+(i>7 ? .045*(1-2*abs(cos(a))):0);
        p[2]+=.026*cos(4*a)*ramp(.25,.62,p[1])-.018;
      }
      return p;
    });
    if(!hare&&!frog){
      // 掌垫上缘有两瓣，腕端有三瓣，轮廓依附隆起的掌底。
      const bean=dragon?mix(dark,paw,.55):pad;
      const rim=mix(bean,shadow,.44);
      const center=[0,.433,thick+.012];
      const padMesh=new Shape();
      loft(padMesh,[[-.086,0],[-.03,.29,.235],[.008,.294,.222],[.061,.258,.197],[.085,.198,.158],[.093,0]],
        26,(p,a,i)=>i<2?rim:i===2?mix(bean,rim,.34):i===3?bean:mix(bean,ivory,.19+.09*cos(a)),0,
        (p,a)=>{
          const u=abs(cos(a)),v=sin(a),q=v<0?u:u-.399;
          const d=1-(v<0 ? .168:.153)*Math.exp(-q*q*(v<0?15:31))+.056*cos(4*a);
          return [p[0]*(.883+.129*v)*d*w/.5,p[1],p[2]*.912*d];
        });
      bones.push({p:center,r:rotation(0,PI/2),g:padMesh.done()});
      oval(s,[0,.135,thick*.904],[.077,.046,.029],mix(bean,rim,.46),0,8,4);
    }
    for(let i=0;i<count;i++){
      const a=i*2/(count-1)-1,outer=abs(a),x=w*a*(count===5 ? .728:count===3 ? .601:.667);
      const toe=new Shape(),length=l*(1.06-.226*outer*outer),width=b*(1.055-.136*outer);
      const tint=mix(edge,light,tabby ? .38:hare ? .48:0);
      const color=(p,angle,j)=>{
        const deep=abs(cos(angle)),toeK=ramp(-.01,.3,p[1]);
        let c0=mix(mix(stem,edge,sock ? .958:.59),tint,toeK);
        c0=mix(c0,shade,(.23-.065*toeK)*deep*deep*deep);
        const sheen=.07*max(0,-sin(angle))+.082*ramp(.67,.92,p[1]/length);
        return mul(c0,.969+.023*toeK+sheen+.028*sin(4*angle+j*.41));
      };
      loft(toe,[[-.185,0],[-.094,width*.69,width*.9,0,-.012],[.017,width*.942,width*1.146,0,-.012],
        [length*.29,width,width*1.137,0,-.021],[length*.52,width*1.028,width*1.033,0,-.017],
        [length*.734,width*.937,width*.923,0,.022],[length*.9,width*.69,width*.654,0,.055],[length*.972,width*.384,width*.386,0,.068],[length,0,0,0,.073]],10,color);
      if(!frog){
        // 趾根由共用的掌背法线逐渐转向独立趾尖，避免每根趾套一圈硬边。
        for(let j=0;j<toe.P.length;j+=3){
          const v=toe.P[j+1],a=toe.N[j],b=toe.N[j+1],z=toe.N[j+2];
          if(v>length*.533)continue;
          const m=ramp(-.118,length*.489,v);
          const n=unit(mix([a*.34+.45*outer*Math.sign(x),b*.287+.078,z*.52+Math.sign(z)*.47],[a,b,z],m));
          toe.N[j]=n[0];toe.N[j+1]=n[1];toe.N[j+2]=n[2];
        }
      }
      if(!hare&&!frog){
        const bean=dragon?mix(dark,paw,.4):pad;
        oval(toe,[0,length*.692,width*.923],[width*.64,width*.85,width*.395],
          (x,y,z)=>mix(mix(bean,shadow,.32),mix(bean,ivory,.28),clamp(z+.28*y-.22*x)),0,9,5,a*.14,.23);
      }
      if(wild){
        const nail=mix(dark,shadow,.58);
        loft(toe,[[length*.796,0,0,0,.012],[length*.882,.053,.059,0,.024],[length*1.034,.039,.05,0,.067],
          [length*(dragon?1.24:1.128),0,0,0,.119]],7,(p,z,j)=>mix(nail,cream,dragon ? .65:j===1 ? .06:.2));
      }else if(frog)oval(toe,[0,length-.02,.077],[.109,.109,.081],mix(paw,light,.23),0,10,5);
      bones.push({p:[x,upper-.058*outer*outer,-.09+.08*outer*outer],g:toe.done(),fan:a*(frog ? .452:.141),curl:.987-.138*outer});
    }
    if(!hare&&!frog&&sp!=='dragon'){
      const th=new Shape();
      oval(th,[0,.059,.094],[.127,.163,.145],(x,y,z)=>mix(mix(stem,paw,.47),edge,ramp(-.78,.98,y)),0,9,6,.35,.46);
      oval(th,[-.012,.104,.202],[.077,.083,.043],pad,0,8,4,-.13,-.2);
      bones.push({p:[-w*.741,.341,.128],g:th.done(),thumb:true});
    }
  }
  // 鸟翼有长短两层飞羽，涉水伙伴有连续的鳍缘；钳、触腕、蹄各自单独放样。
  function wing(s,c,bones) {
    const {sp,base,dark,light,wing,mark}=c;
    const chick=sp==='chick',parrot=sp==='parrot',duck=sp==='duck';
    const L=chick ? .84:sp==='albatross'?1.23:1;
    loft(s,[[-.246,0],[-.106,.313,.23],[.09,.369,.244],[.356,.471,.251,.051],
      [.57,.411,.203,.098],[.8,.266,.128,.155],[.942,0,0,.153]],20,
      (p,a,i)=>mix(base,light,max(0,sin(a))*.61+i*.03));
    const count=chick?4:6;
    for(let i=0;i<count;i++){
      const t=i/(count-1),x=(t-.5)*.73,b=new Shape();
      const l=L*(.718+.317*t-.11*t*t),w=chick ? .172:.134;
      loft(b,[[-.16,0],[0,w*.9,.078],[l*.28,w,.09],[l*.78,w*.877,.065,.052],[l*.955,w*.574,.04,.081],[l,0,0,.102]],9,
        (p,a,j)=>mix(mix(wing,light,chick ? .37:duck ? .11:.02),dark,abs(cos(a))*.37+(j===1 ? .2:0)));
      line(b,[0,.18,-.081],[.067,l*.89,-.04],[.013,.004],mix(wing,light,.38),0,4,false);
      bones.push({p:[x,.334,-.031-abs(t-.5)*.035],g:b.done(),fan:(t-.45)*.47,curl:.574});
      for(let j=0;j<2;j++){
        const hue=j===1?base:parrot?mark:mix(base,wing,.46);
        oval(s,[x*(j ? .81:1),.58+.12*t-j*.24,-.151-.058*j+.082*abs(t-.5)],
          [w*1.183,.245-.028*j,.078],(x,y,z)=>mix(hue,light,.29*clamp(y+.4)+.085*abs(z)),0,9,6,.03-.25*t,-.01);
      }
    }
  }
  function flipper(s,c,bones) {
    const {sp,base,light,dark}=c;
    const turtle=sp==='turtle',shark=sp==='shark',eel=sp==='gardeneel',seal=sp==='seal',bat=sp==='bat';
    const L=shark||bat?1.32:eel ? .87:1.13,W=bat ? .55:eel ? .29:.39;
    loft(s,[[-.26,0],[-.1,.334,.255],[.07,.343,.216],[.25,W,.187],[.49*L,W*1.14,.157,.055],
      [.789*L,W*.94,.131,.117],[.953*L,W*.64,.085,.172],[1.076*L,W*.32,.058,.213],[1.126*L,0,0,.242]],
      20,(p,a,i,j)=>mix(mix(base,dark,.18+ramp(.35,1,p[1])*.43),light,ramp(-.13,.22,sin(a))*.88),
      0,(p,a,i)=>[p[0]+(shark?max(0,p[1]-.42)*.31:0),p[1]+(i>4&&bat ? .102*cos(5*a):0),p[2]+(i>3 ? .068*sin(p[1]*3):0)]);
    if(turtle||seal||eel)for(let i=0;i<5;i++)for(let j=0;j<3;j++){
      const x=(j-1)*.159+.027*i+.041*sin(2*i+j),y=.18+i*.153+.028*cos(j*6+i);
      oval(s,[x,y,-.209+i*.036+.014*abs(j-1)],[turtle ? .086:.039,.069,.03],mix(dark,base,.19+.1*((j+i)%3)),0,7,4,.13*j,.21);
    }
    if(bat)for(let i=-2;i<3;i++){
      line(s,[0,.15,-.193],[i*.174+.15,1.23-abs(i)*.08,-.101],[.036,.015],dark,0,6,false);
    }
  }
  function hoof(s,c,bones){
    const {sp,base,dark,paw,light}=c;
    const shag=/^(alpaca|sheep|yak)$/.test(sp),zebra=sp==='zebra',hippo=sp==='hippo';
    const n=zebra?1:hippo?4:2,coal=mix(paw,shadow,sp==='pig' ? .28:.35);
    loft(s,[[-.15,0],[-.121,.318,.235],[.095,.331,.245],[.18,.349,.254],[.249,.355,.27],
      [.386,.341,.29],[.488,.38,.32],[.528,.404,.316],[.561,.397,.315],[.727,.289,.248],[.803,0]],22,
      (p,a,i)=>mix(i>7?dark:zebra&&[3,6].includes(i)?dark:base,light,.27*max(0,sin(a))));
    for(let i=0;i<n;i++){
      const off=(i+.5)/n-.5,k=max(.67,1-.57*abs(off)),w=(zebra ? .415:hippo ? .14:.223);
      const b=new Shape();
      loft(b,[[-.17,0],[-.067,w*.822,.231],[0,w,.292],[.093,w*1.013,.291],
        [.34*k,w,.26,off*.115],[.492*k,w*.89,.222,off*.146],[.53*k,w*.725,.206,off*.129],[.547*k,0,0,off*.116]],
        14,(p,a,j)=>mix(coal,light,.055+.16*ramp(.3,.4,-sin(a))+.064*cos(5*a)+.041*j*(j%2)));
      bones.push({p:[off*.83,.559,.01],g:b.done(),fan:off*.171,curl:.61});
    }
    if(shag)for(let i=0;i<9;i++){
      const a=TAU*i/9;
      oval(s,[cos(a)*.324,.43+.048*sin(3*a),sin(a)*.252],[.148,.181,.137],mix(base,light,.15+.12*cos(3*a)),0,8,5);
    }
  }
  function pinch(s,c,bones){
    const {sp,base,dark,paw,light}=c;
    if(sp==='octopus'){
      loft(s,[[-.27,0],[-.12,.31,.255],[.1,.331,.25],[.25,.334,.224],[.524,.277,.191,-.052],
        [.76,.204,.166,-.14],[.98,.154,.138,-.183],[1.17,.107,.107,-.125],[1.266,.084,.088,.02],[1.242,.051,.063,.172],[1.17,0,0,.233]],
        18,(p,a)=>mix(mix(base,dark,.17),light,ramp(-.24,.62,cos(a))*.7),
        0,(p,a,i)=>{if(i>5){const k=(i-5)*.415;p[1]-=cos(a)*.101*sin(k);}return p;});
      for(let i=0;i<6;i++){
        const a=[.205,.177,.121,.017,-.057,-.07][i];
        ring(s,[a,.174+i*.17,-.168+i*.008],.069-i*.004,.024,mix(paw,light,.55),0,10,[X,Y],5);
      }
    }else{
      loft(s,[[-.226,0],[-.051,.293,.246],[.127,.337,.24],[.362,.486,.286],[.538,.462,.267],[.663,.317,.213],[.728,0]],20,
        (p,a)=>mix(base,dark,.31*abs(cos(a))));
      for(const side of [-1,1]){
        const b=new Shape();
        loft(b,[[-.2,0],[-.076,.165,.166],[.057,.209,.195,side*.04],[.312,.159,.142,side*.109],
          [.568,.1,.087,side*.026],[.676,.041,.054,-side*.069],[.708,0,0,-side*.176]],12,
          (p,a,i)=>mix(mix(base,dark,.14),light,ramp(.31,.699,p[1])*.67));
        bones.push({p:[side*.226,.51,0],g:b.done(),pinch:side});
      }
    }
  }
  const animals=new Map();
  function anatomy(p,backup){
    const raw=p.pal||{},sp=p.d?.species||'cat';
    const key=[sp,raw.pattern,raw.base,raw.paw,raw.light,raw.dark,raw.inner,raw.wing,raw.tail,raw.tail2,...(backup||[])].join('|');
    if(animals.has(key))return animals.get(key);
    const s=new Shape(),bones=[],c=palette({d:p.d,pal:raw},backup);
    const fn=/^(duck|chick|parrot|seagull|albatross)$/.test(sp)?wing:
      /^(penguin|turtle|seal|shark|gardeneel|bat)$/.test(sp)?flipper:
      /^(yak|sheep|alpaca|cow|camel|pig|antelope|hippo|deer|zebra)$/.test(sp)?hoof:
      /^(crab|octopus)$/.test(sp)?pinch:rounded;
    fn(s,c,bones);
    const model={body:s.done(),bones,shape:fn};
    if(animals.size>=6)animals.delete(animals.keys().next().value);
    animals.set(key,model);return model;
  }
  // 道具的几何坐标直接以受力点为原点。只缓存有限的道具名称，水珠、谷粒共用一个小模型。
  const props=new Map(),nozzle=[-3.016,.795,.026],rodEnd=[.16,4.481,1.39],reelAxis=[-.343,.734,-.165];
  function sprig(s,p,accent,size=1){
    const [x,y,z]=p;
    for(let i=0;i<3;i++)for(const side of [-1,1]){
      const a=.065*size*side;
      oval(s,[x+a,y+(.089*i-.114)*size,z],[.037*size,.095*size,.014*size],accent,0,6,4,-side*.71);
    }
    line(s,[x,y-.201*size,z],[x,y+.158*size,z],[.013*size,.008*size],accent,0,5,false);
  }
  function watering(s){
    const paint=rgb('#34837f'),deep=rgb('#174e51'),edge=rgb('#8dc7aa'),C=-1.125,Z0=.091;
    // 卷边壶身、开口的内壁、压花与提梁。
    const sections=[[-.659,0],[-.653,.622],[-.63,.712],[-.585,.716],[-.532,.69],[-.474,.703],
      [-.412,.699],[.273,.636],[.343,.638],[.41,.618],[.528,.516],[.547,.526],[.586,.526],
      [.596,.464],[.529,.46],[.348,.491],[.346,0]];
    const colors=[deep,deep,brass,gold,deep,gold,paint,paint,edge,deep,paint,brass,gold,brass,deep,deep,deep];
    loft(s,sections.map(([y,w])=>[y,w,w,C,Z0]),24,
      (p,a,i)=>mul(colors[i],.89+.11*max(0,-sin(a))+.052*cos(5*a)),steel);
    ring(s,[C,.278,Z0],.64,.014,gold,steel,24);
    ring(s,[C,-.383,Z0],.702,.016,brass,steel,24);
    oval(s,[C,-.035,Z0-.657],[.244,.249,.034],brass,steel,16,6,0,.083);
    oval(s,[C,-.029,Z0-.672],[.204,.21,.034],deep,steel,14,6,0,.083);
    sprig(s,[C,-.021,Z0-.708],gold,.808);
    // 水壶把手的上下两端都固定在壶身，短趾从外侧绕过软木。
    tube(s,[[C+.455,.396,Z0],[-.451,.512,Z0],[-.167,.549,.024],[-.049,.491,0],[0,.359,0],
      [0,-.362,0],[-.072,-.483,.006],[-.176,-.526,.01],[-.528,-.429,.041]],.064,brass,steel,10,false);
    line(s,[0,-.416,0],[0,.421,0],.102,strap,0,12);
    for(const y of [-.402,.392])ring(s,[0,y,0],.097,.021,gold,steel,12);
    const arch=Array.from({length:13},(_,i)=>[C+.584*cos(i*PI/12),.389+.508*sin(i*PI/12),Z0+.14*sin(i*PI/12)]);
    tube(s,arch,.047,paint,steel,8,false);tube(s,arch.slice(4,9),.064,strap,0,8);
    tube(s,[[-1.602,-.161,Z0],[-1.874,-.103,Z0],[-2.151,.128,Z0],[-2.353,.406,Z0],[-2.572,.606,.076],
      [-2.789,.717,.056]], [.197,.17,.126,.099,.081,.081],(i,j,a)=>mix(deep,paint,.65+.312*sin(a)),steel,12,false);
    const dir=unit([-.95,.33,-.162]),back=t=>sub(nozzle,mul(dir,t));
    line(s,back(.342),back(.257),.098,gold,steel,12);
    line(s,back(.273),back(.049),[.081,.266],brass,steel,16);
    line(s,back(.057),nozzle,.269,gold,steel,16);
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
    const eye=[[reelAxis[0]-.068,reelAxis[1]+.171,reelAxis[2]]];
    for(let j=4;j<cane.length;j++){
      const p=cane[j],offset=.146-.017*(j-4),rad=radii[j],q=[p[0]-offset,p[1],p[2]];
      const tangent=unit(sub(p,cane[j-1]));
      line(s,sub(p,mul(tangent,.073)),p,rad+.012,iron,steel,8);
      line(s,sub(p,mul(tangent,.022)),p,rad+.015,gold,steel,8);
      line(s,sub(p,mul(tangent,.067)),q,.012,silver,steel,5,false);
      ring(s,q,offset*.324,.009,silver,steel,9,[X,unit(cross(X,tangent))],4);eye.push(q);
    }
    tube(s,eye,.005,ivory,0,4,false);
    for(const y of [-.854,-.73,-.57,.461,.551,.871])ring(s,[0,y,max(0,y-.607)*.071],y<.51 ? .096:.075,.017,gold,steel,11);
    line(s,[0,.617,.011],[-.249,.679,-.104],.056,iron,steel);
    line(s,[-.343,.734,-.039],reelAxis,.218,teal,steel,16);
    for(const z of [-.181,-.046]){
      ring(s,[-.343,.734,z],.225,.027,gold,steel,18,[X,Y]);
    }
    line(s,[-.343,.734,-.16],[-.343,.734,-.199],.168,iron,steel,16);
    for(let i=0;i<6;i++){
      const a=i*TAU/6;
      oval(s,[-.343+.122*cos(a),.734+.122*sin(a),-.202],[.029,.029,.008],brass,steel,6,4);
    }
  }
  // 取菜时读取本次劳动对象的实际作物。共用原存档的植物色板，按果实结构区分。
  function crop(s,id){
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
    }else if(id==='corn'||id==='wheat'||id==='rice'||id==='lavender'){
      const corn=id==='corn';
      for(let i=corn?0:-1;i<=(corn?0:1);i++){
        line(s,[i*.065,-.431,0],[i*.167,.379,0],[.019,.009],leaf,0,5,false);
        if(corn){
          oval(s,[0,.082,0],[.172,.342,.174],fruit,0,10,7);
          for(let j=0;j<7;j++)for(let a=0;a<7;a++){
            const t=a*TAU/7,r=.163*(1-.047*(j-3)*(j-3));
            oval(s,[r*cos(t),.081*(j-2),r*sin(t)],[.066,.063,.059],j%2?fruit:mix(gold,cream,.297),0,6,4);
          }
        }else for(let j=0;j<8;j++){
          const d=p.droop ? .128*sin(j*.21):0;
          oval(s,[i*.128+(j%2 ? .035:-.035)+d,j*.048-d*.957,0],[.05,.067,.046],mix(dark,fruit,.4+.077*j),0,6,4,j%2?-.529:.529);
        }
      }
      for(let j=-1;j<=1;j++)oval(s,[j*.099,-.167,-.066],[.079,.194,.059],j?leaf:newLeaf,0,8,4,-j*.575);
    }else if(id==='sunflower'||id==='tulip'||id==='rose'){
      line(s,[0,-.422,0],[0,.247,0],[.019,.011],leaf,0,6);
      for(const j of [-1,1])oval(s,[j*.091,-.134,0],[.056,.151,.044],j===1?leaf:newLeaf,0,8,5,-.758*j);
      if(id==='sunflower'){
        for(let j=0;j<11;j++){
          const a=j*TAU/11;
          oval(s,[-.209*sin(a),.203+.209*cos(a),0],[.069,.127,.037],fruit,0,7,4,a);
        }
        oval(s,[0,.211,-.016],[.174,.167,.075],dark,0,10,6);
      }else for(let j=0;j<7;j++){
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
  function pail(s){
    const lo=rgb('#854a29'),hi=rgb('#d7914a'),tin=rgb('#435b5c');
    loft(s,[[-.433,0],[-.431,.284],[-.387,.332],[.251,.419],[.312,.432],[.327,.391],
      [.264,.379],[.051,.343],[.042,0]],24,(p,a,i,j)=>i>5?strap:mix(lo,hi,.57+.323*cos(j*PI)),cloth,
      (p,a,i,j)=>{const k=j%2?1.018:1;return [p[0]*k,p[1],p[2]*k];});
    for(const [y,r] of [[-.35,.348],[.223,.426],[.31,.437]])ring(s,[0,y,0],r,.028,tin,steel,16);
    for(let i=0;i<12;i++){
      const a=i*TAU/12;
      oval(s,[.443*cos(a),.224,.443*sin(a)],[.021,.02,.019],gold,steel,6,4);
    }
    const arc=Array.from({length:14},(_,j)=>[.446*cos(j*PI/13),.23+.439*sin(j*PI/13),.192*sin(j*PI/13)]);
    tube(s,arc,.021,tin,steel,7);
    tube(s,arc.slice(4,10),.04,strap,0,8);
    for(let j=0;j<6;j++)oval(s,[.219*sin(j*2.4),.132,.193*cos(j*2.4)],[.139,.112,.123],mix(lo,strap,.54+.21*sin(j)),0,7,4);
  }
  function earthworm(s){
    const pts=Array.from({length:17},(_,i)=>{
      const f=i/16;return [.105*sin(7.718*f),-.253+.53*f,-.05+.037*cos(f*7.4)];
    });
    const r=pts.map((_,i)=>i===0||i===16 ? .013:i===5||i===6 ? .056:.038+.006*sin(i));
    tube(s,pts,r,(i,j,a)=>mix(rgb('#aa4841'),rgb('#ffb385'),.33+.49*(i===5||i===6)-.181*sin(a)+.073*cos(i*PI)),0,8);
  }
  function basket(s){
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
    const handle=Array.from({length:17},(_,i)=>[.684*cos(PI*i/16),.784*sin(PI*i/16),.416*sin(PI*i/16)]);
    tube(s,handle,.056,rim,0,9,false);
    tube(s,handle.slice(4,13),.063,reed,0,9);
    for(const x of [-.674,.674])oval(s,[x,.033,-.027],[.079,.092,.051],gold,steel,8,4);
  }
  function sack(s,flour){
    const linen=rgb('#d4ab77'),dye=flour?rgb('#397580'):rgb('#a45435');
    loft(s,[[-.584,0],[-.571,.266],[-.484,.429],[-.243,.486],[.04,.46],[.19,.362],[.29,.337],
      [.412,.381],[.483,.435],[.492,.41],[.432,.374],[.373,.324],[.369,0]],24,
      (p,a,i)=>i>9?strap:mul(linen,.87+.128*sin(a*7+i*.51)+.099*cos(a*5)),cloth,
      (p,a,i)=>{const k=1+.042*sin(5*a-i*.34)+.016*cos(9*a);return [p[0]*k,p[1]+.039*sin(3*a)*ramp(.26,.47,p[1]),p[2]*k];});
    ring(s,[0,.239,0],.354,.033,dye,cloth,16);
    ring(s,[0,.303,0],.341,.019,gold,0,16);
    oval(s,[0,-.069,-.468],[.189,.18,.034],dye,cloth,14,5);
    sprig(s,[0,-.064,-.499],ivory,.685);
    if(flour)oval(s,[0,.425,0],[.37,.166,.363],ivory,0,14,6);
    else for(let i=0;i<26;i++){
      const a=i*2.4,r=sqrt(i/26)*.309;
      oval(s,[cos(a)*r,.49-.185*r,sin(a)*r],[.064,.068,.073],i%3===0?honeyColor:gold,0,7,4,a);
    }
  }
  const honeyColor=rgb('#cc7927');
  function produce(s,name) {
    const apple=rgb('#d5452e'),green=rgb('#57934b'),red=rgb('#e85e43');
    if(name==='egg'){
      loft(s,[[-.307,0],[-.287,.092],[-.237,.169],[-.16,.22],[-.051,.241],[.058,.229],[.181,.189],[.263,.143],[.321,.081],[.34,0]],
        16,(p,a,i)=>mix(rgb('#bd8353'),ivory,.165+.631*ramp(-.3,.21,p[1])+.129*cos(a)));
      for(let j=0;j<13;j++){
        const a=j*2.4,y=-.202+.026*j,r=.246-.58*(y+.034)*(y+.034);
        oval(s,[r*cos(a),y,r*sin(a)],[.014,.014,.011],brass,0,5,3);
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
      loft(s,[[-.469,0],[-.463,.263],[-.41,.323],[-.11,.314],[.157,.307],[.216,.297],[.32,neck],[.41,neck],[.416,0]],
        16,(p,a,i)=>mul(paint,.813+.14*max(0,-sin(a))+.119*cos(4*a)),steel);
      loft(s,[[.37,neck*.92],[.402,neck*1.085],[.471,neck*1.091],[.476,neck*.866],[.42,neck*.806],[.418,0]],14,
        (p,a,i)=>i>3?(milk?mix(teal,ivory,.54):strap):i===3?gold:milk?teal:brass,steel);
      ring(s,[0,.385,0],neck*1.081,.023,gold,steel,14);
      oval(s,[0,-.069,-.312],[.192,.166,.028],milk?teal:cream,cloth,14,6);
      if(milk)oval(s,[0,-.062,-.342],[.064,.103,.013],ivory,0,8,4);
      else{
        oval(s,[0,-.072,-.345],[.083,.053,.013],honeyColor,0,8,4);
        for(const x of [-.029,.029])line(s,[x,-.121,-.36],[x,-.026,-.36],.013,strap,0,5,false);
        for(const x of [-.051,.051])oval(s,[x,.017,-.35],[.05,.032,.013],gold,steel,6,4);
      }
    }else if(name==='fleece'){
      line(s,[0,-.613,0],[0,.115,0],.079,wood,0,10);
      ring(s,[0,-.54,0],.085,.023,gold,steel,10);
      oval(s,[0,.271,.02],[.346,.41,.111],wood,0,14,7);
      oval(s,[0,.271,.086],[.317,.373,.093],strap,0,14,7);
      for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
        if(abs(i)+abs(j)>3)continue;
        line(s,[i*.092,.27+j*.108,.123],[i*.098,.27+j*.11,.289],.03,cream,0,5);
      }
      oval(s,[0,.325,-.089],[.129,.155,.021],brass,steel,12,5);
      sprig(s,[0,.341,-.114],gold,.581);
    }else if(name==='wool'){
      for(let i=0;i<8;i++)oval(s,[cos(i*2.4)*.153,(i%4)*.085-.119,sin(i*2.4)*.129],[.182,.17,.159],mix(cream,ivory,i%2),0,9,5);
    }else if(name==='wheat'||name==='feed'){
      const feed=name==='feed',blade=feed?rgb('#60833c'):rgb('#c9832c');
      for(let j=0;j<9;j++){
        const a=j*2.4,x=.361*cos(a),z=.235*sin(a),h=.538+.043*(j%4);
        tube(s,[[.52*x,-.449,.6*z],[.314*x,-.041,.22*z],[x,h,z],[x*1.15,h+.297,z]],
          [.028,.024,feed ? .066:.013,.005],mix(blade,feed?green:gold,.21+.082*j),0,5,false);
        if(!feed)for(let i=0;i<5;i++){
          const side=i%2?1:-1;
          oval(s,[x*(1+i*.031)+side*.034,h+.063*i,z],[.046,.098,.053],mix(blade,cream,.197+.045*i),0,6,4,-side*.428);
        }
      }
      for(const y of [-.19,-.11])ring(s,[0,y,0],.186,.028,strap,0,14);
    }else if(name==='bun'){
      oval(s,origin,[.506,.357,.417],(x,y,z)=>mix(rgb('#ce7740'),cream,.09+.812*ramp(.046,-.835,y)),0,18,10);
      for(let i=0;i<13;i++){
        const a=i*2.4,r=.11+.049*(i%5);
        oval(s,[r*cos(a),.25-.22*r+r*.35*sin(a),-.301+.381*r+.058*sin(a)],[.021,.037,.014],ivory,0,6,4,a);
      }
    }else if(name==='logs'){
      for(let i=0;i<3;i++){
        const y=i===2 ? .243:-.107,z=i===2?0:.23*(i?1:-1),x=.917+.079*i;
        line(s,[-x,y,z],[x,y,z],.242,(j,k)=>mix(wood,strap,.42+.41*sin(k*3.6)),0,13,false);
        for(const side of [-1,1]){
          const p=[x*side,y,z],q=[(x+.017)*side,y,z];
          line(s,p,q,.23,rgb('#ddad73'),0,13);ring(s,q,.148,.012,brass,0,13,[Y,Z],4);
        }
      }
      for(const x of [-.518,.518]){
        const points=Array.from({length:18},(_,i)=>[x,.067+.43*sin(TAU*i/18),.469*cos(TAU*i/18)]);
        tube(s,points,.042,brass,0,6,false,true);
      }
    }
  }
  function prop(name){
    if(props.has(name))return props.get(name);
    const s=new Shape();
    switch(name){
      case 'can':watering(s);break;
      case 'pail':pail(s);break;
      case 'trowel':trowel(s);break;
      case 'worm':earthworm(s);break;
      case 'soil':
        for(let j=0;j<7;j++)oval(s,[.096*sin(j*2.4),.181*cos(j*2.4),-.025+.013*sin(j*3.8)],
          [.104,.141,.064],mix(wood,shadow,.324+.213*cos(j*1.854)),0,7,4,j);
        break;
      case 'drop':oval(s,origin,[.028,.073,.029],(x,y,z)=>mix(rgb('#58b5d2'),rgb('#e8ffff'),.54+.411*y),steel,6,4);break;
      case 'grain':oval(s,origin,[.036,.056,.033],gold,0,6,4,.38);break;
      case 'pouch':case 'flour':sack(s,name==='flour');break;
      case 'basket':basket(s);break;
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
      case 'dipper':
        line(s,[-.47,0,0],[.596,0,0],.049,wood,0,10);
        for(let j=-2;j<=2;j++){
          line(s,[-.487+j*.068,0,0],[-.441+j*.068,0,0],.154-.013*abs(j),honeyColor,0,11);
        }
        line(s,[-.604,0,0],[-.321,0,0],.096,wood,0,11);
        oval(s,[-.535,-.13,0],[.048,.092,.053],gold,steel,8,5);break;
      case 'dropMilk':oval(s,origin,[.038,.107,.039],ivory,0,7,5);break;
      case 'nectar':oval(s,origin,[.042,.077,.042],gold,steel,7,5);break;
      case 'cup':
        loft(s,[[-.253,0],[-.25,.236],[-.198,.271],[.221,.323],[.26,.327],[.241,.284],[.192,.281],[.183,0]],
          14,(p,a,i)=>i>5?ivory:i===4?gold:teal,steel);
        tube(s,[[.255,.193,0],[.437,.142,0],[.477,.02,0],[.433,-.139,0],[.244,-.151,0]],.052,gold,steel,7,false);
        ring(s,[0,-.178,0],.274,.017,brass,steel,14);break;
      case 'handle':
        line(s,[0,0,-.029],[-.213,0,-.059],.034,brass,steel);
        line(s,[-.211,0,-.039],[-.211,0,-.271],.058,strap,0);
        oval(s,[0,0,-.067],[.062,.062,.018],gold,steel,8,5);break;
      default:if(name.startsWith('crop/'))crop(s,name.slice(5));else produce(s,name);
    }
    const g=s.done();props.set(name,g);return g;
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
  let coffeeModels;
  function coffeeKit(){
    return coffeeModels ||= PP.COFFEE_HANDS?.({Shape,loft,line,oval,tube,ring,sprig,rgb,rotation,frame,orient,
      pt,child,cross,unit,add,sub,mul,mix,clamp,lerp,ramp,steel,cloth,origin,X,Y,Z,ID});
  }
  function build(ps,cam,fp){
    const {w,h,x0=0,y0=0,t=0,el=0,dur=0,kind='hand',R}=ps;
    const H=7.52*max(1,h/w),W=H*w/h,hx=W*.5,hy=H*.5;
    const emit=project(cam,H),pet=anatomy(fp.p,ps.pal);
    const position=(x,y,z=0)=>[x,y-hy,z];
    const xy=(x,y)=>[W*(x/100-.5),H*(.5-y/100),0];
    // 场景里的实体器具先投影至镜头平面，统一用手部模型坐标抓握。
    function worldPoint(point){
      if(!point)return null;
      const x=(point[0]-cam.eye[0])*MU,y=(point[1]-cam.eye[1])*MU,z=(point[2]-cam.eye[2])*MZ;
      const a=cos(cam.yaw),b=sin(cam.yaw),c=cos(cam.pitch),d=sin(cam.pitch);
      const fwd=x*a+y*b,D=fwd*c+z*d;
      if(!(D>.28))return null;
      const k=hy/(D*Math.tan(cam.fov/2)),dx=k*(a*y-b*x),dy=k*(z*c-fwd*d);
      if(abs(dx)>hx+.673||abs(dy)>hy+.516||!Number.isFinite(dx+dy))return null;
      return [max(-hx+.382,min(hx-.382,dx)),max(-hy+.833,min(hy-.613,dy)),0];
    }
    function sitePoint(point,id){
      const site=work?.site;
      if(!point||site?.u==null||!PP.DEST?.surfZ)return null;
      const z=PP.DEST.surfZ(id||(site.kind==='mill'?'farm':'garden'),site.u,site.v);
      return worldPoint([site.u+point[0],site.v+point[1],z+point[2]]);
    }
    // 翼缘、鳍和钳口都比趾垫更薄。按各自的接触面贴住同一把手。
    const contact=pet.shape===flipper?[0,.714,.221]:pet.shape===wing?[0,.697,.254]:
      pet.shape===hoof?[0,.702,.344]:pet.shape===pinch?[0,.847,.129]:[0,.641,.468];
    fp._tip=null;
    function paw(side,pos,turn,pitch,roll,grip=0,k=1,splay=0,cuffTurn=turn) {
      // 每次操作只有一个起落过程。短任务按完成比例分配时间，避免短于一秒的动作只演到一半。
      if(blend<1){
        const rest=side>0?position(idleX,idleY):position(-idleX+.124,leftY);
        pos=mix(rest,pos,blend);pos[1]-=.27*sin(blend*PI);
        turn=lerp(side>0 ? .48:.577,turn,blend);cuffTurn=lerp(.481,cuffTurn,blend);pitch=lerp(side>0 ? .538:.7,pitch,blend);
        roll=lerp(side>0?-.404:-.667,roll,blend);grip=lerp(.122,grip,blend);
      }
      const arm=orient(pos,max(-.47,min(.89,cuffTurn)),max(.02,min(.43,.163+pitch*.24)),roll*.128,side,k);
      const hand=orient(pos,turn,pitch,roll,side,k);
      emit(knit(),arm);emit(pet.body,hand);
      for(const b of pet.bones){
        let r=b.r || ID,p=b.p;
        if(b.thumb){
          // 非持物时狼爪贴在前掌内侧，翻手才露出小肉垫。
          const tuck=(1-ramp(.16,.6,grip))*(1-ramp(1.39,2.421,abs(roll)));
          p=add(p,[.129*tuck,.051*tuck,.078*tuck]);
          r=rotation(.17-.55*grip,.23+.67*grip,.51*grip);
        }
        if(b.curl)r=rotation(-b.fan*(.94+splay*.93-grip*.42),(.034+grip*1.17)*b.curl,b.fan*.4);
        if(b.pinch)r=rotation(b.pinch*(grip*.32-.31),.371*grip,0);
        emit(b.g,child(hand,p,r));
      }
      return hand;
    }
    const held=(side,p,turn,pitch,roll,g=1,k=1,cuff=turn)=>{
      const r=orient(origin,turn,pitch,roll,side,k);
      return paw(side,sub(p,pt(r,contact)),turn,pitch,roll,g,k,0,cuff);
    };
    function tool(name,f){emit(prop(name),f);}
    const work=fp.work,action=(work&&dur&&work.verb)||kind;
    const u=clamp(el/(dur||1)),reach=ramp(0,.245,u)*(1-ramp(.792,1,u)),tremor=sin(t*2.07);
    const swayX=(fp._hlx||0)*.026,swayY=(fp._hly||0)*-.033;
    const tick=ps.ph||0,walk=fp._hwk||0;
    const edge=min(hx*.635,hx-1.013);
    const idleX=edge+swayX,idleY=.749+.036*tremor+swayY-.048*(fp._hdy||0);
    const leftY=.64-.031*sin(t*2.07+.372)+swayY-.042*(fp._hdy||0);
    const tap=ps.tap==null?1:ps.tap;
    // 镜头暂停、换角色或从其他场景返回，不要重新播放上一次的收杆和收伞。
    let state=history.get(fp);
    if(!state||state.p!==fp.p||t-state.t>1.5||t<state.t){
      state={t,p:fp.p};history.set(fp,state);
    }
    const delta=min(.113,t-state.t);
    state.t=t;
    if(!fp.swim)state.stroke=null;
    const flight=trailing(state,t,'leaf',fp.glide,.247,fp.swim||dur||kind!=='hand');
    const fishing=kind==='rod'||kind==='fish';
    const lineOut=trailing(state,t,'line',fishing,.424,fp.swim||fp.glide||dur||kind!=='hand');
    const winding=!fishing&&lineOut>0;
    const carrying=!dur&&kind==='hand'&&fp.cup&&!fp.cup.stowed?fp.cup:null;
    const coffee=(carrying||work?.coffee||dur&&action.startsWith('c'))&&coffeeKit();
    const serving=coffee&&coffee.accepts(action,carrying);
    const lastSip=serving&&action==='sip'&&(work?.coffee?.sips??fp.cup?.sips)===1;
    const blend=lastSip?1-ramp(.841,1,u):dur&&!(serving&&action==='sip')&&!fp.glide&&!fp.swim&&!['hand','use','rod','fish','wood'].includes(action)
      ?ramp(0,.15,u)*(1-ramp(.853,1,u)):1;
    if(flight){
      // 伞绳端点与界面里的横杆位置共用同一支点，3D 横杆可被掌背正确遮挡。
      const pivot=(s,side)=>{
        if(!s||!Number.isFinite(s.x+s.y+s.r))return position(side*1.913,hy+.927);
        const p=xy(s.x,s.y),d=(s.k||1)*7.52*10/82;
        p[0]+=d*sin(s.r);p[1]+=d*cos(s.r);return p;
      };
      const L=pivot(ps.L,-1),B=pivot(R,1),ab=sub(B,L),mid=mix(L,B,.5);
      const theta=Math.atan2(ab[1],ab[0]);
      const open=fp.glide?ramp(0,.312,t-(fp.glideT||0)/1000):flight;
      const bank=.026*sin(1.24*t)+.003*(fp._hlx||0);
      const canopy=orient([.083*sin(t),hy-.29+.037*sin(t*1.62)+1.912*(1-open),.11],bank,0,0);
      canopy.sx=hx*.753*(.65+.35*open)/4.2;
      tool('leaf',canopy);
      const anchor=(u,v)=>{
        const p=leafPoint(u,v);p[0]*=canopy.sx;return pt(canopy,p);
      };
      const rope=(a,b)=>{
        const v=sub(b,a),axis=unit(v),y=unit(cross(Z,axis));
        tool('rope',{...frame(a,[...axis,...y,...cross(axis,y)]),sx:Math.hypot(...v)});
      };
      tool('pole',{...orient(mid,theta,0,0),sx:Math.hypot(ab[0],ab[1])*.5});
      for(const side of [-1,1]){
        const p=side>0?B:L;
        tool('grip',orient(p,theta*side,0,0,side));
        const tail=add(p,[side*.721*cos(theta),side*.721*sin(theta),0]);
        const a=anchor(.803*side,.831),b=anchor(.623*side,-.596);
        const knot=mix(tail,a,.688);
        rope(tail,knot);rope(knot,a);rope(knot,b);
        tool('knot',frame(a));tool('knot',frame(knot));
        held(side,p,.051+theta*side,.095,-.087,.986,.964,.328);
      }
    }else if(fp.swim&&kind==='hand'){
      // 切换前游和踩水只调节划水速度、幅度，沿用当前相位，避免两手瞬移到对侧。
      const target=ps.moving?1:0;
      if(state.stroke==null){
        state.speed=target;state.stroke=t*(target?4.3:1.32);
      }else{
        state.speed=lerp(state.speed,target,1-Math.exp(-delta*6));
        state.stroke=(state.stroke+delta*lerp(1.32,4.3,state.speed))%TAU;
      }
      const float=state.speed;
      for(const side of [-1,1]){
        const phase=state.stroke+(side<0?PI:0);
        const sweep=.5-.5*cos(phase),stroke=sin(phase);
        const x=min(hx-.873,1.32+sweep*(1.965+.604*float));
        const y=1.31+stroke*(.255+.41*float)-.235*sweep;
        paw(side,position(side*x,y,.18+.35*stroke),.51-.8*sweep,.73+.25*stroke,
          -.23-sweep*1.51,.09-.05*stroke,.963,.8,.34-.41*sweep);
      }
    }else if(winding){
      gestures('retract');
    }else if(serving){
      coffee.render({fp,work,action,carrying,t,el,dur,u,state,hx,hy,swayX,swayY,tick,walk,tremor,position,
        emit,held,paw,tool,sitePoint,worldPoint});
    }else if(action==='hand'||action==='use'){
      const idle=(kind==='hand'&&!dur&&!fp.crouch)?1-ramp(0,.661,walk):0;
      const touch=tap<1?ramp(.047,.43,tap)*(1-ramp(.43,.976,tap)):0;
      const wind=tap<1?ramp(0,.116,tap)*(1-ramp(.116,.37,tap)):0;
      const use=dur?reach:0,sniff=use*.109*sin(el*8.3);
      // 两边肩膀反相摆，肘部比腕部稍迟。静止时左肩更低，偶尔单独舒展一侧肉垫。
      for(const side of [-1,1]){
        const right=side>0,phase=(t+(right?0:8.63))%18.36;
        const stretch=idle*ramp(9.96,10.76,phase)*(1-ramp(11.14,12.08,phase))*(1-touch);
        const beat=tick*.5+(right?0:PI),forward=sin(beat)*walk,returning=cos(beat+.38)*walk;
        const breath=sin(t*1.683+(right?0:PI+.13)),raise=right?touch:-.163*touch;
        const x=(right?idleX:edge-.122-swayX)-.743*raise+.086*wind-.392*stretch
          -(right ? .737:.149)*use-.138*forward+.039*returning+.023*breath;
        const y=(right?idleY:leftY)+.327*raise-.131*wind+.338*stretch+use*(right ? .497:.146)
          +(right?sniff:-.42*sniff)-(fp.crouch ? .151:0)-(fp.pose ? .246:0)+.162*forward+.047*returning+.072*walk;
        const steer=side*(fp._hlx||0)/9;
        const r=(right ? .485:.584)+.029*breath+.08*raise+.082*use-.077*stretch+.094*returning-.091*steer;
        const pitch=(right ? .523:.726)+.391*raise+.1*wind+.103*use-.596*stretch+.115*forward-.084*steer;
        const roll=(right?-.405:-.664)-.079*breath-.366*raise-(right?2.221:2.033)*stretch-.269*use+.101*returning+.091*steer;
        const grip=(right ? .113:.069)+.043*breath-.154*raise-.079*stretch+.177*use+.066*walk+.076*steer;
        paw(side,position(side*x,y,(right?0:.146)+raise*.764+.297*forward),r,pitch,roll,grip,
          (right ? .991:.947)-.046*raise+.023*wind-.039*forward,.081+.628*raise+.368*stretch+.214*steer,.469+.081*raise+.068*returning);
      }
    }else{
      gestures(action);
    }
    return result();
    function gestures(a){
      const rise=dur?ramp(0,.232,u)*(1-ramp(.812,1,u)):1,off=1-rise;
      const X0=min(2.319,hx*.61);
      const grip=(target,left=false,g=.86,roll=-1.02,k=.977)=>held(left?-1:1,target,.294,.613,roll,g,k,.54);
      if(a==='water'||a==='can'){
        const flow=a==='can'?0:ramp(.165,.446,u)*(1-ramp(.699,.914,u));
        const shift=sin((u-.261)*TAU);
        const pos=position(X0+.018-.941*rise+.471*flow+.238*shift*flow+swayX,1.36+1.778*flow-1.903*off+swayY,.21);
        const can=orient(pos,.039+.355*flow+.042*shift*flow,-.184,-.159);
        tool('can',can);
        held(1,pos,.162+.397*flow,.984,-1.136,.927,.974,.471+.121*flow);
        const palm=pt(can,[-1.608,-.52,-.118]);
        held(-1,palm,.769,.449,-1.72,.531,.936,.86);
        if(a==='water'){
          // 以倾倒时的喷头为起点，水珠离开喷孔后沿抛物线散落到前排种穴。
          const head=pt(can,nozzle);
          for(let j=0;j<31;j++){
            const k=(el*3.275+j*.40561)%1,birth=u-k*.157;
            if(birth<.327||birth>.697)continue;
            const angle=j*1.776,d=.124+.107*k,side=cos(angle),seed=sin(angle);
            const p=add(head,[-k*(1.479+.25*side),-k*.124-.616*k*k+d*side,d*seed+1.45*k]);
            tool('drop',orient(p,-1.213+.423*k,0,0,1,.594+.294*sin(PI*k)));
          }
        }
      }else if(a==='rod'||a==='fish'||a==='retract'){
        const f=fp.fish||fp.p.fishing||{},bite=f.ph==='nibble'||f.ph==='bite',reel=f.ph==='reel'||winding;
        const since=winding?1:f.t0==null?el:max(0,t-f.t0/1000);
        const cast=1-ramp(.18,.681,since),swing=sin(PI*ramp(.219,.755,since));
        const jerk=(bite ? .107*sin(t*23):0)+.151*ramp(0,.224,since)*cast;
        const pull=winding?sin((1-lineOut)*PI):0;
        const y=1.116+.325*cast-.159*swing+.041*tremor+jerk+.486*pull-1.307*(1-lineOut);
        const pos=position(X0*.721-.319-.367*swing+swayX+.519*pull,y+swayY,.012);
        const rod=orient(pos,.23-.498*cast+.538*swing+.28*Number(!winding&&reel)+.38*jerk-.363*pull,.21+.392*swing-.16*cast+1.137*(1-lineOut),-.011);
        tool('rod',rod);
        const angle=winding?-.395+(1-lineOut)*5.445:reel?t*12.5:-.395+.08*tremor;
        const reelF=child(rod,reelAxis,rotation(angle));
        tool('handle',reelF);
        held(1,pos,.217+.241*swing,.983,-1.241,.986,1,.336);
        held(-1,pt(reelF,[-.211,0,-.219]),.981+.15*swing,.878,-1.123,reel ? .944:.671,.884,.884);
        const tip=pt(rod,[rodEnd[0]-.061,rodEnd[1],rodEnd[2]]),persp=(h/H)/(1+tip[2]/depth);
        if(!winding)fp._tip=[x0+w/2+tip[0]*persp,y0+h/2-tip[1]*persp];
      }else if(a==='pump'){
        const push=sin(3*PI*u)**2;
        const handle=sitePoint(PP.COUNTRY3D?.pumpGrip?.(u))||position(-X0-.453*push,2.671+.562*push);
        held(-1,handle,-.118+.176*push,.691+.161*push,-.941-.143*push,.963,.875,.149+.041*push);
        // 右掌拂过落水，跟着水柱的节奏上下摆，不挡住桶里的涟漪。
        const sip=ramp(.192,.493,u)*(1-ramp(.721,.941,u));
        const toward=sitePoint([.139,0,2.385+.191*push])||position(.333,1.821);
        const p=mix(position(X0-.286,1.214-.131*push),toward,sip);
        held(1,p,.761+.107*push,.873-.279*sip,-.897-1.341*sip,.116+.146*(1-sip),.823,.694);
      }else if(a==='compost'||a==='worm'||a==='mixGrounds'||a==='spreadGrounds'){
        const worm=a==='worm',cycle=u*(worm?1:3),angle=TAU*cycle;
        const turn=worm?ramp(.207,.497,u):.5-.5*cos(angle),lower=worm?ramp(.532,.742,u):0;
        const tip=worm?ramp(.619,.786,u)*(1-ramp(.799,.959,u)):0;
        const bucket=orient(position(-1.67+.219*lower+swayX,1.327+.111*turn-1.982*off+swayY,.026),-.097,-.131,.046);
        if(worm){
          tool('pail',bucket);
          grip(pt(bucket,[-.29,.134,-.098]),true,.812,-1.232);
        }else{
          const lip=sitePoint([-.704,.846,2.129])||position(-1.34,1.807);
          held(-1,lip,.315-.114*turn,.778+.084*turn,-.493,.388+.171*turn,.896,.531);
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
        held(1,rake.p,.413+.42*lower,.811-.153*turn,-1.027-.341*turn,.931,.928,.433+.371*lower);
        const fill=worm?ramp(.246,.344,u)*(1-ramp(.717,.808,u)):ramp(.053,.196,cycle%1)*(1-ramp(.574,.743,cycle%1));
        if(fill>.007)tool('soil',child(rake,blade,ID,fill));
        if(worm&&u>.312){
          const fall=ramp(.686,.776,u);
          const load=mix(pt(rake,[0,1.09,-.053]),pt(bucket,[0,.245,-.113]),fall);
          tool('worm',orient(load,1.098+.188*sin(5*angle),-.12+.516*fall,.052,1,ramp(.312,.371,u)));
        }
      }else if(a==='seed'||a==='sow'||a==='grind'){
        const grind=a==='grind';
        const chute=grind&&sitePoint([1.153,0,1.237]);
        const sack=position(-X0+.264*rise+swayX,1.372-2.262*off+.058*tremor+swayY,.076);
        const focus=chute?add(chute,[-.018,-.517,0]):sack;
        const bag=orient(mix(sack,focus,rise),-.167+.049*tremor,-.258,.093);
        tool(grind?'flour':'pouch',bag);
        grip(pt(bag,[-.324,-.206,.068]),true,.728,-1.276);
        if(grind){
          const k=TAU*ramp(0,1,u);
          const crank=sitePoint(PP.COUNTRY3D?.millGrip?.(u));
          const target=crank||position(.898+.527*cos(k),1.546-.382*sin(k),.23);
          held(1,target,.331-.173*cos(k),.832+.096*sin(k),-1.114,.852,.916,.547-.243*cos(k));
        }else{
          const dip=a==='seed'?0:ramp(.06,.341,u),fling=ramp(.386,.675,u),ret=ramp(.718,.997,u);
          const pinch=dip*(1-ramp(.545,.697,u));
          const target=pt(bag,[.104,.536,-.174]);
          const x=lerp(lerp(idleX-.792,target[0],dip),.655,fling);
          const y=lerp(lerp(1.368,target[1]+hy,dip)+.224*sin(PI*dip),2.39,fling)+.223*sin(PI*fling);
          const p=position(lerp(x,idleX-.441,ret),lerp(y,1.108,ret),-.312+.821*fling);
          held(1,p,.336+.676*dip-.688*fling,.72-.283*dip+.423*fling,-.493-.72*dip+.402*fling,.23+.713*pinch,.916,.43+.408*dip*(1-fling));
          if(a==='sow')for(let i=0;i<10;i++){
            const k=(u-.601-i*.008)/.346;
            if(k<0||k>1)continue;
            tool('grain',orient(position(.349-k*(1.132+.135*i)+.036*i,2.397+sin(k*PI)*(.404+.069*(i%4))-2.3*k*k,.484+1.431*k),k*7+i,0,.043,1,1.064-.511*k));
          }
        }
      }else if(a==='wood'||a==='eat'||a==='snack'){
        const logs=a==='wood',eat=a==='eat',bite=eat?Math.pow(max(0,sin(el*TAU/.82)),3):0;
        const p=position((eat ? .03:logs?0:.424)+swayX,logs ? .942+walk*.084*sin(tick):1.512+.582*bite-.134*tremor-2.413*off+swayY,-.179-.153*bite);
        const f=orient(p,.037*tremor,.142+.152*bite,logs?-.211:0,1,eat?1.17-.362*u:1);
        tool(logs?'logs':'bun',f);
        for(const side of [-1,1]){
          const pos=pt(f,[side*(logs ? .734:.351),logs?-.279:-.116,-.164]);
          held(side,pos,.437,logs ? .651:.522,logs?-1.721:-1.375,logs ? .669:.633,.973,.573);
        }
      }else if(a==='feed'||a==='wheat'){
        const give=a==='feed',scoop=ramp(.284,.584,u),toss=ramp(.493,.773,u);
        const p=position(X0*.884+.341*off-.716*rise-.741*(give?toss:0)+swayX,
          1.292+.428*scoop-1.692*off-.57*(give?toss:1-scoop)+swayY,-.031+.483*toss);
        const bundle=orient(p,.542-.376*scoop+.444*(give?toss:0),.164+.649*(give?toss:0),-.046);
        if(give||u>.184)tool(give?'feed':'wheat',bundle);
        held(1,pt(bundle,[.147,-.011,-.03]),.537,.834,-1.023,.83-.387*(give?toss:0),1,.647);
        held(-1,pt(bundle,[-.163,-.177,-.033]),.639,.663,-1.129,.822-.489*(give?toss:0),.921,.821);
      }else{
        const egg=a==='nest',fruit=a==='fruit',brush=a==='fleece',milk=a==='milk',jar=milk||a==='hive';
        const pick=fruit?'apple':brush?'wool':egg?'egg':jar?a:'carrot';
        let name=pick;
        if(fruit)name=['apple','pear','peach'][work?.site?.i%3]||'apple';
        if(a==='pick'){
          const id=work?.record?.farm?.[work?.site?.i]?.crop;
          name=id&&PP.LIFE?.CROPS_IDS?.includes(id)
            ?(id==='carrot'||id==='tomato'?id:'crop/'+id)
            :/番茄|西红柿/.test(ps.label)?'tomato':'carrot';
        }
        const pull=ramp(.258,.564,u),deposit=ramp(.59,.826,u),release=ramp(.777,.918,u);
        const yLift=fruit?1.524*(1-pull):.07;
        const basketPos=position(-X0+.582*rise+swayX,1.107+.217*deposit-2.493*off+swayY,.076);
        const tray=orient(basketPos,-.107,-.121,0);
        const bottle=add(basketPos,[.924,.136,.012]);
        if(!jar){
          tool('basket',tray);
          grip(pt(tray,[-.525,-.136,-.043]),true,.69,-1.274);
          if(egg)tool('egg',child(tray,[-.27,.133,.17],rotation(.341),.93));
        }else{
          tool(name,frame(bottle));
          grip(add(bottle,[-.187,-.102,-.074]),true);
        }
        const handTarget=position(lerp(X0*.77,.426,pull)+swayX,
          (fruit?1.354:.668)+(.996+.112*fruit)*pull+yLift+.359*sin(PI*pull)+swayY,.09-.358*pull);
        const end=pt(tray,[.157,.237,-.137]);
        let pos=mix(handTarget,end,deposit);
        pos[1]+=.334*sin(PI*deposit);
        if(brush||jar){
          const k=sin(TAU*u*(brush?2.11:2.63));
          pos=position(X0*.669+.265*k-.442*pull+.585*off,1.538+.382*k-.842*off,.062);
          if(brush){
            const f=orient(pos,.381+.113*k,.364,-.21);
            tool('fleece',f);
            if(u>.449)tool('wool',child(tray,[0,.123,0],ID,.831));
            held(1,pt(f,[0,-.284,0]),.412,.803,-1.157,.897,1,.527);
          }else{
            // 旋转杯沿或蜜棒，让液滴从真实工具末端垂直落进瓶里。
            const pour=ramp(.174,.397,u)*(1-ramp(.736,.881,u));
            const f=orient(origin,milk ? .123+.985*pour-.044*k:.634-.137*k,.108,-.057);
            const lip=milk?[-.303,.251,0]:[-.535,-.165,0];
            const aim=add(bottle,[.02,1.015+.139*k,0]);
            f.p=mix(position(X0*.476+swayX,1.787+.211*k-1.344*off,.043),sub(aim,pt(f,lip)),pour);
            tool(milk?'cup':'dipper',f);
            held(1,pt(f,[milk ? .452:.235,.007,.031]),.321,.834,-1.129,.861,1,.543);
            if(u>.382&&u<.756){
              const top=pt(f,lip),base=add(bottle,[0,.441,0]);
              const count=milk?6:3;
              for(let j=0;j<count;j++){
                const v=(u*3.861+j/count)%1;
                tool(milk?'dropMilk':'nectar',frame(mix(top,base,v),ID,.834));
              }
            }
          }
        }else{
          const gripFactor=pull*(1-release);
          const gripPos=add(pos,[.048+.514*release,-.098+.469*release,-.102-.097*release]);
          gripPos[0]+=2.925*ramp(.813,1,u);
          held(1,gripPos,.355+.437*deposit,.787-.293*pull+.456*deposit,-.782-.723*pull+.47*deposit,.183+gripFactor*.54,.942,.473+.354*deposit);
          if(u>.255){
            const k=ramp(.255,.337,u);
            tool(name,orient(add(pos,[0,-.131*release,.094*release]),-.129+.421*deposit,.16,0,1,k*.962));
          }
        }
      }
    }
  }
  PP.HANDS = {build,glider3d:true};
})();
