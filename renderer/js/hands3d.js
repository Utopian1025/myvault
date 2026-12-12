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

  // 编织外套按伙伴的栖地配色。保留亮色翻边和深色徽章，让细窄的小窗口也能看清前肢。
  const wardrobes={
    home:    ['284e58','518a8a','9bbcaf','f7e4bc','d8a259','27656a','ridge'],
    grove:   ['284a42','577961','a8b68a','f4e2b8','dfa459','40583f','vine'],
    prairie: ['5d3942','a34f3f','dc8661','fce5bf','f6b75f','6c3740','ridge'],
    forest:  ['35403d','536957','b3a773','e5d5ab','bf904d','474b38','vine'],
    arctic:  ['29465e','527493','a6c8d5','ecf4f1','adafd8','374b69','snow'],
    harbor:  ['183448','285270','6ca6b2','f6e6c3','d8a14b','1d465a','wave'],
    lagoon:  ['194353','287476','79bbb4','f1d8ae','df8c5b','265e6c','wave'],
    marsh:   ['345c4f','74956a','bccb83','f8e8b5','f4b453','3e614d','leaf'],
    meadow:  ['744536','bd7951','e8a965','ffe3aa','ce7d37','854532','bud'],
    flower:  ['6a485c','b47370','ebb194','ffebc7','dfa386','784657','bud'],
    nocturne:['302a49','57426a','a489a7','e9d6b5','bea6d9','3d3553','star'],
    cloud:   ['536675','8eacc1','b2d8d4','fff9e3','f2c575','406277','snow']
  };
  function uniform(sp,c){
    if(c.coat==='shiny')return 'cloud';
    if(/^(polarbear|arcticfox|arctichare|snowleopard|penguin)$/.test(sp))return 'arctic';
    if(/^(seagull|albatross|shark|seal|otter)$/.test(sp))return 'harbor';
    if(/^(parrot|crab|octopus|gardeneel|turtle)$/.test(sp))return 'lagoon';
    if(/^(frog|duck|capybara|dragon)$/.test(sp))return 'marsh';
    if(/^(chick|hamster|meerkat|fennec)$/.test(sp))return 'meadow';
    if(/^(rabbit|pig|alpaca|sheep)$/.test(sp))return 'flower';
    if(/^(bat|hedgehog|porcupine)$/.test(sp))return 'nocturne';
    if(/^(tiger|lion|camel|antelope|zebra|hippo)$/.test(sp))return 'prairie';
    if(/^(deer|monkey|marmot|fox|brownbear)$/.test(sp))return 'grove';
    if(/^(yak|cow)$/.test(sp))return 'forest';
    return 'home';
  }
  const sleeves=new Map();
  function knit(crest,c){
    const kind=uniform(c.sp,c),id=kind+'/'+crest;
    if(sleeves.has(id))return sleeves.get(id);
    const s=new Shape(),tones=wardrobes[kind];
    const [c0,c1,c2,rib,trim,enamel]=tones.slice(0,6).map(rgb),motif=tones[6];
    const dim=mix(trim,c0,.453),button=mix(cream,trim,.526);
    // 斜向密针与肘部大褶分开，翻边的压线稍向里收。纯顶点色，不采样会随视角漂移的世界纹理。
    const fabric=[[-8,.873],[-4.81,.708],[-3.602,.677],[-3.227,.601],[-2.893,.654],[-2.294,.614],
      [-1.828,.554],[-1.534,.582],[-1.328,.559],[-1.235,.522],[-1.124,.578],[-.852,.511],[-.686,.502],[-.602,.515],[-.537,.462]];
    loft(s,fabric,18,(p,a,i,j)=>{
      const crease=i===6||i===9||i===12;
      const shine=.43+.134*cos(4*a-.396*i)+.093*sin(7*a+i*.437)+.054*cos(j*PI+i*1.93);
      const face=mul(mix(c0,c1,shine+.11),crease?.746:1);
      if(i===12)return mix(face,c2,.283);
      return mix(face,c2,.047+.113*ramp(-.7,.94,-sin(a))+.072*cos(a*11-.411*i));
    },cloth,(p,a,i)=>{
      const k=1+.034*cos(5*a+sin(i))+.011*cos(8*a-.473*i);
      const d=i<11?.108:i<14?.029:0;
      return [k*p[0],p[1]+d*(.624*cos(a+i*.451)+.379*sin(3*a+i*.326)),k*p[2]];
    });
    loft(s,[[-.605,.469],[-.559,.497],[-.503,.489],[-.471,.487],[-.418,.475],[-.386,.462]],20,
      (p,a,i)=>[c0,c1,c2,trim,dim,c0][i],cloth);
    loft(s,[[-.411,.453],[-.378,.458],[-.132,.424],[-.102,.415]],36,
      (p,a,i,j)=>mix(dim,rib,(i===0||i===3?.314:.793)+(j%2===0?.181:-.148)),cloth,
      (p,a,i,j)=>{const k=j%2===0?1.008:.985;return [p[0]*k,p[1],p[2]*k];});
    // 旧内口止于半径 .326 的悬空圆环，翻腕时能从羽根旁边望见地面。
    // 双层回折把开口收至腕心，下面的柔性腕围与这个内衬相交。
    const edge=[[-.147,.426],[-.116,.452],[-.082,.455],[-.036,.447],[.014,.407],[.038,.369],[.014,.329],[-.058,.29],[-.099,0]];
    const yarn=[dim,enamel,trim,button,c1,c2,c0,shadow,shadow];
    loft(s,edge,20,(p,a,i)=>yarn[i],cloth);
    const badge=[0,-.277,-.439];
    oval(s,badge,[.144,.137,.036],trim,steel,14,4);
    oval(s,[0,-.272,-.456],[.128,.12,.029],enamel,cloth,14,4);
    const stitch=(x,y,w,d,a=0,col=button)=>oval(s,[x,-.277+y,-.481],[w,d,.013],col,0,7,4,a);
    if(crest==='hoof'){
      for(const d of [-1,1]){stitch(d*.037,.004,.029,.063,d*.29);stitch(.059*d,-.059,.013,.015,0,rib);}
    }else if(crest==='wing'){
      for(let i=0;i<3;i++)stitch(-.036+.039*i,.014-.021*i,.022,.057,.45+.163*i,i===2?button:rib);
    }else if(crest==='fin'){
      stitch(-.021,0,.049,.036,0,rib);stitch(.051,.023,.017,.039,-.56);stitch(.051,-.023,.017,.039,.56);
    }else if(crest==='leaf'){
      for(const d of [-1,1])stitch(.043*d,-.008,.022,.054,d*.72,rib);
      stitch(0,.04,.024,.051);
    }else if(crest==='star'){
      for(let i=0;i<5;i++)stitch(.039*sin(i*TAU/5),.039*cos(i*TAU/5),.02,.047,-i*TAU/5,rib);
      stitch(0,0,.023,.023);
    }else{
      stitch(0,-.028,.054,.04);
      for(let i=-1;i<=1;i++)stitch(i*.051,.044-.018*abs(i),.02,.026,-i*.43,rib);
    }
    for(const side of [-1,1]){
      const at=(a,y)=>{
        const r=.455-(y+.354)*.098;
        return [side*sin(a)*r,y,-cos(a)*r];
      };
      if(motif==='wave'||motif==='vine'){
        const pts=Array.from({length:11},(_,j)=>at(.432+j*.083,-.27+.034*sin(1.156*j)));
        tube(s,pts,.013,enamel,cloth,5,false);
        for(let i=0;i<2;i++){
          const a=.591+i*.463;
          line(s,at(a,-.326),at(a+.095,-.301),.014,dim,cloth,5,false);
        }
      }else if(motif==='snow'||motif==='star'||motif==='bud'){
        const a=.651;
        line(s,at(a,-.202),at(a,-.338),.014,enamel,cloth,5,false);
        line(s,at(a-.163,-.267),at(a+.163,-.267),.014,enamel,cloth,5,false);
        if(motif==='snow'){
          line(s,at(a-.11,-.223),at(a+.11,-.314),.011,enamel,cloth,4,false);
          line(s,at(a+.11,-.223),at(a-.11,-.314),.011,enamel,cloth,4,false);
        }
        for(let i=0;i<2;i++)line(s,at(.96+i*.22,-.296),at(1.046+i*.22,-.239),.014,dim,cloth,5,false);
      }else for(let j=0;j<3;j++){
        const a=.455+j*.284,b=a+.112;
        const t=motif==='leaf'&&j%2?dim:enamel;
        line(s,at(a,-.319),at(b,-.228),.014,t,cloth,5,false);
        line(s,at(b,-.228),at(b+.118,-.319),.014,t,cloth,5,false);
      }
    }
    const cuff=s.done();
    if(sleeves.size>=8)sleeves.delete(sleeves.keys().next().value);
    sleeves.set(id,cuff);
    return cuff;
  }
  // 腕围由同一个腕心延伸到前肢内侧。下圈埋在袖口衬里，上圈埋在翅膀、鳍或掌骨里，
  // 以手臂方向画近端，以前肢方向画远端。转掌、持物与划水时也保留一整圈遮挡。
  function joinWrist(c,crest){
    const s=new Shape(),fleece=c.a.wool&&c.sp==='sheep'?rgb(c.a.wool):c.base;
    const hue=c.sp==='seagull'?c.mark:c.sp==='albatross'?mix(c.wing,c.base,.413):fleece;
    const r=crest==='wing'?.388:.35;
    const cuff=[[-.126,0],[-.103,.329,.309],[-.016,r*.983,.357],[.052,r,.351],[.114,r*.945,.319],
      [.173,r*.818,.269],[.227,r*.592,.197],[.271,0]];
    loft(s,cuff,16,(p,a,i)=>{
      const glow=.814+.177*ramp(-.078,.168,p[1])+.041*cos(6*a-.31*i);
      return mul(mix(hue,c.light,.064+.057*sin(3*a)),glow);
    },0,(p,a,i)=>[p[0],p[1]+.016*cos(5*a)*sin(i*.439),p[2]]);
    return s.done();
  }
  const profiles={
    cat:[.5,.56,.18],dog:[.455,.62,.152],fox:[.414,.626,.139],arcticfox:[.456,.566,.157],fennec:[.405,.525,.143],
    rabbit:[.41,.65,.151],arctichare:[.43,.699,.162],lion:[.562,.61,.207],tiger:[.558,.584,.2],snowleopard:[.584,.55,.215],
    polarbear:[.61,.564,.181,5],brownbear:[.573,.58,.166,5],otter:[.48,.63,.137,5],
    capybara:[.431,.592,.125],marmot:[.427,.55,.128],porcupine:[.412,.589,.112],hedgehog:[.392,.517,.114,5],
    hamster:[.375,.48,.108],meerkat:[.397,.626,.117],monkey:[.433,.73,.12],frog:[.394,.711,.084],dragon:[.476,.639,.176,3]
  };
  function palette(sp,a,coat,fallback) {
    const base=rgb(a.base||fallback?.[0]||'#e88b3d'),light=rgb(a.light||fallback?.[1]||'#f9d7ad'),dark=rgb(a.dark||fallback?.[2]||'#b8592a');
    const paw=rgb(a.paw||a.base||fallback?.[0]),sole=rgb(a.inner||'#ea9595');
    const pad=/^(dog|fox|arcticfox|fennec|polarbear|brownbear|otter|lion|meerkat|tiger|snowleopard|marmot|porcupine)$/.test(sp)
      ?mix(shadow,dark,.26):mix(sole,rgb('#da786d'),.4);
    return {sp,a,coat,base,light,dark,paw,pad,sole,pattern:a.pattern,
      wing:rgb(a.wing||a.tail||a.dark||a.base),mark:rgb(a.tail2||a.light||a.base)};
  }
  // 翼膜、鳍、触腕连续弯曲，鳞斑、骨线、吸盘等细节沿用同一弧长坐标。
  // 变形仅修改模型自带的暂存区，投影输出完成后另一侧立即复用，避免每帧拷贝全部属性。
  function bendPoint(q,start,k){
    if(!k||q[1]<=start)return q;
    const a=k*(q[1]-start),r=1/k-q[2];
    return [q[0],start+r*sin(a),1/k-r*cos(a)];
  }
  function bend(g,start,k){
    if(abs(k)<.0001)return g;
    const temp=g.curve||(g.curve={...g,P:g.P.slice(),N:g.N.slice()});
    const {P,N}=g,inv=1/k;
    for(let i=0;i<P.length;i+=3){
      const y=P[i+1]-start;
      if(y<=0)continue;
      const a=k*y,r=inv-P[i+2],s=sin(a),c=cos(a);
      temp.P[i+1]=start+r*s;temp.P[i+2]=inv-r*c;
      const nx=N[i],ny=N[i+1]/max(.16,1-k*P[i+2]),nz=N[i+2],w=1/sqrt(nx*nx+ny*ny+nz*nz);
      temp.N[i]=nx*w;temp.N[i+1]=(c*ny-s*nz)*w;temp.N[i+2]=(s*ny+c*nz)*w;
    }
    return temp;
  }
  // 毛色斑块直接写入表面顶点，不另贴图层或放一排小球。
  function flecks(points,x,y,edge=.46){
    let d=2;
    for(const [a,b,w,h=w] of points)d=min(d,((x-a)/w)**2+((y-b)/h)**2);
    return 1-ramp(1-edge,1+edge,d);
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
  // 长短飞羽从掌骨向翼尖放射，外片狭窄、内片弧宽。覆羽的尖端错开，
  // 近侧羽片始终覆盖主羽根部，展翼和持物分别改变扇面和卷曲角度。
  function wing(s,c,bones) {
    const {sp,a:raw,coat,base,dark,light,wing,mark}=c;
    const chick=sp==='chick',parrot=sp==='parrot',duck=sp==='duck',
      gull=sp==='seagull',ocean=sp==='albatross',mallard=duck&&!!raw.head;
    // 数量、外缘长、腕宽、翎尖宽、外掠、张开角
    const [count,L,W,tip,sweep,fan]=chick?[4,.649,.403,.765,.034,.426]:
      duck?[6,.883,.448,.539,.081,.471]:parrot?[7,1.034,.398,.359,.152,.369]:
      gull?[7,1.122,.426,.308,.14,.414]:[8,1.303,.393,.267,.23,.318];
    // 海鸟翼面有白色后缘与深色初级飞羽，绿头鸭收翅时仍露出蓝色翼镜。
    const root=ocean?mix(wing,base,.413):gull?mark:base;
    const primary=gull?mix(wing,shadow,.138):chick?mix(base,dark,.335):duck?mix(base,dark,.631):wing;
    const pale=mix(light,ivory,chick?.046:.18);
    const speculum=mallard?mix(rgb('#264d9a'),rgb(raw.head),.154):primary;
    const shade=ocean?mix(shadow,wing,.684):mix(shadow,dark,.754);
    loft(s,[[-.246,0],[-.106,.334,.273],[.064,.381,.308],[.186,W*1.025,.287,.01],
      [.379,W*1.032,.251,.033],[.551,W*.982,.197,.045],[.686,W*.676,.127,.084],[chick?.779:.844,0,0,.123]],19,
      (p,a,i)=>mix(mix(root,pale,max(0,sin(a))*.87),shade,.037+.272*ramp(.19,.78,p[1])));
    function feather(g,layer,T,l,r,at,angle){
      const long=layer===0,cx=cos(angle),sx=sin(angle);
      const arch=long?(chick?.023:.055):.044;
      const bend=long?sweep*(.75+.372*T):.026;
      const sub=layer===2,taper=long?tip:chick?.86:.673,cl=long?.072:sub?.059:.068;
      const rows=long?[[-.111,0],[0,r*.617,cl*.808],[l*.221,r*.921,cl],
        [.481*l,r,cl*.863],[.646*l,r*.962,cl*.777],[.79*l,r*(.643+.374*taper),cl*.693],
        [.901*l,r*(.36+.514*taper),cl*.558],[.966*l,r*taper*.723,cl*.316],[l,0]]:
        [[-.059,0],[0,r*.591,cl*.82],[.284*l,r*.952,cl],[.614*l,r,cl*.968],
          [.837*l,r*(.455+.689*taper),cl*.725],[.95*l,r*.483,cl*.465],[l,0]];
      const ink=(p,a,j)=>{
        const q=rows[j][0]/l,ridge=abs(cos(a)),underside=max(0,sin(a));
        let hue=long?primary:sub?root:parrot?mark:ocean?mix(wing,base,.183):mix(root,primary,.147);
        if(long){
          if(gull){
            const slate=mix(mark,base,.333);
            hue=mix(slate,primary,ramp(.436,.842,q+.214*T));
            hue=mix(hue,pale,ramp(.898,.958,q+.081*(T>.694?1-ridge:0)));
          }else if(ocean){
            hue=mix(mix(wing,shadow,.174),base,.149*(1-T)+.382*underside);
          }else if(mallard){
            const blue=ramp(.361,.478,q)*(1-ramp(.651,.79,q));
            hue=mix(hue,speculum,blue);
            if(j===5||j===2)hue=mix(hue,pale,.846);
          }else if(duck){
            hue=mix(hue,pale,.537*ramp(.684,.95,q));
          }else if(parrot){
            hue=mix(hue,shade,.325*ramp(.743,.992,q));
            hue=mix(hue,raw.crest?rgb(raw.crest):mark,.087*ridge);
          }
        }else if(gull)hue=mix(hue,pale,.327+.523*ramp(.667,.954,q));
        else if(mallard&&!sub)hue=mix(hue,rgb('#fcf6e9'),.882*ramp(.783,.95,q));
        else if(ocean)hue=mix(hue,mark,sub?.134:.075);
        const edge=ramp(.594,.999,ridge),darken=(long?.194:.141)*edge+.168*(1-ramp(.061,.518,q));
        const down=max(0,-sin(a)),fleck=.034*cos((13*q+3*T)*PI+cos(a)*1.746);
        return mul(mix(mix(hue,shade,darken),pale,.081*down+.091*underside),
          .946+.098*ramp(.324,.851,q)+fleck+.036*cos(8.151*T));
      };
      loft(g,rows,long?8:7,ink,0,(p,a,j)=>{
        const q=max(0,p[1]/l),x=p[0]*(1-.171*cos(a))+bend*q*q,y=p[1]-.021*cos(a)*q,z=p[2]+arch*(q*q-.71*q)-.027*sin(q*PI);
        return [at[0]+x*cx-y*sx,at[1]+x*sx+y*cx,at[2]+z+.034*p[0]/r];
      });
      if(long&&!chick){
        const h=mix(primary,pale,ocean?.201:.291);
        tube(g,[[.003,.19*l,-cl-.012],[bend*.2,.46*l,-cl-.032],[bend*.493,.712*l,-cl*.84-.018],
          [bend*.79,.89*l,-cl*.511+.004]],[.012,.009,.007,.002],h,0,4,false);
      }
    }
    for(let i=0;i<count;i++){
      const t=i/(count-1),x=(t-.5)*W*1.501,b=new Shape();
      const q=chick?1-.284*(t-.474)**2:duck?.806+.221*t-.087*(t-.586)**2:
        parrot?.647+.409*t-.112*(t-.521)**2:.561+.496*t-.061*t*t;
      const l=L*q,r=W/count*(chick?1.857:1.797),extra=(t-.4)*fan;
      feather(b,0,t,l,r,origin,0);
      bones.push({p:[x,.317-.045*cos(t*PI),-.038+.112*(t-.539)**2],g:b.done(),fan:extra,curl:.577+.224*t,plume:t});
      for(let layer=1;layer<=2;layer++){
        const sub=layer===2;
        if(sub&&i===count-1)continue;
        const turn=-(t-.41)*(sub?.383:.289)+.069-.127*t;
        const baseX=x*(sub?.74:.886)+(sub?.052:.012);
        const y=(sub?-.008:.17)+.034*t;
        const z=(sub?-.196:-.152)+.122*(t-.36)**2;
        const blade=(sub?.557:.636)+.098*t-.14*(t-.571)**2+(chick?-.087:0);
        feather(s,layer,t,blade,r*(sub?1.053:.961),[baseX,y,z],turn);
      }
    }
    return {contact:[.022,chick?.587:.687,.213],style:'feather'};
  }
  // 蝙蝠翼的四根长指之间是一整张翼膜。弧形后缘在两根长指之间内收，
  // 近腕的小拇指单独弯曲，避免把蝙蝠误画成鱼鳍。
  function membrane(s,c){
    const {base,dark,wing,light,paw}=c,vein=mix(base,light,.179),fold=mix(wing,shadow,.446);
    loft(s,[[-.235,0],[-.118,.322,.255],[.088,.339,.228],[.245,.299,.175,-.071],
      [.396,.197,.145,-.195],[.644,.119,.114,-.353],[.777,0,0,-.359]],16,
      (p,a,j)=>mix(base,dark,.27*ramp(.137,.71,p[1])+.16*cos(3*a)));
    const rays=[[-.433,1.399,.086],[-.107,1.297,.008],[.22,1.163,-.018],[.528,.945,-.019],[.599,.541,-.013]];
    function ray(i,t){
      const [x,y,z]=rays[i],u=i/4;
      const elbow=.072*sin(PI*t);
      return [lerp(-.231+.436*u,x,t)-.082*sin(t*PI)+.035*sin(TAU*t),
        lerp(.252-.09*u,y,t)+elbow*.61,lerp(-.072,z,t)-elbow*.496];
    }
    for(let i=0;i<rays.length;i++){
      const line=Array.from({length:9},(_,j)=>ray(i,j/8));
      tube(s,line,[.083,.074,.057,.05,.046,.041,.033,.029,.018],
        (j,k,a)=>mix(dark,vein,.561+.194*sin(3*a)+.181*j/8),0,7,false);
      if(i===rays.length-1)continue;
      // 一前一后的薄膜在末端缝合。弦与指关节共享端点，持物弯曲不拉开膜面。
      const grid=Array.from({length:9},(_,j)=>{
        const t=j/8,l=line[j],r=ray(i+1,t);
        return Array.from({length:7},(_,n)=>{
          const h=n/6,v=sin(PI*h),p=mix(l,r,h);
          p[1]-=.144*v*t**3;
          p[2]+=.045*v*(.825+.175*t)-.014*sin(2*PI*h);
          return p;
        });
      });
      const faces=[];
      for(const side of [-1,1]){
        const face=[];
        for(let j=0;j<grid.length;j++){
          const ids=[];
          for(let n=0;n<=6;n++){
            const y=sub(grid[min(j+1,8)][n],grid[max(0,j-1)][n]);
            const x=sub(grid[j][min(n+1,6)],grid[j][max(n-1,0)]);
            const normal=mul(unit(cross(x,y)),side);
            const col=mix(fold,mix(wing,light,.284),.118+.709*sin(n*PI/6)+.091*cos(j*.966));
            ids.push(s.vertex(add(grid[j][n],[0,0,side*.011]),normal,col,0));
            if(j&&n){
              const a=face[j-1][n-1],b=face[j-1][n],c=ids[n],d=ids[n-1];
              if(side>0)s.I.push(a,b,c,a,c,d);else s.I.push(a,c,b,a,d,c);
            }
          }
          face.push(ids);
        }
        faces.push(face);
      }
      for(let j=0;j<6;j++){
        const a=faces[0][8],b=faces[1][8];
        s.I.push(a[j],a[j+1],b[j],b[j],a[j+1],b[j+1]);
      }
    }
    tube(s,[[-.27,.464,-.039],[-.437,.478,-.083],[-.617,.608,-.116],[-.658,.697,-.064],[-.623,.746,.003]],
      [.108,.094,.061,.031,.006],(i,j)=>i<2?mix(base,paw,.273):mix(dark,ivory,.224*i),0,8,false);
    return {flex:[.243,.076,1.258,.067],contact:[-.031,.679,.071],style:'winglet'};
  }
  const blotches=[[-.557,.17,.138,.074],[.289,.216,.156,.061],[.021,.287,.07,.048],
    [-.776,.338,.114,.076],[-.234,.453,.184,.086],[.631,.368,.11,.074],[.123,.532,.098,.063],
    [-.608,.684,.131,.083],[.47,.718,.144,.078],[-.086,.771,.133,.046],[.326,.871,.097,.049]];
  function flipper(s,c) {
    const {sp,a:raw,coat,base,light,dark,paw}=c;
    if(sp==='bat')return membrane(s,c);
    const turtle=sp==='turtle',shark=sp==='shark',eel=sp==='gardeneel',seal=sp==='seal',penguin=sp==='penguin';
    const whale=shark&&coat==='whale',orange=eel&&coat==='orange',baby=penguin&&raw.baby;
    // 从腕端到鳍尖的侧移、宽度与厚度采样。海龟前鳍有明显肩峰，鲨鱼胸鳍前直后弯。
    const profile=turtle?[[0,.323,.231,0],[.146,.351,.207,-.056],[.303,.434,.175,-.051],
      [.466,.423,.141,.018],[.694,.346,.11,.137],[.872,.248,.088,.228],[.965,.134,.068,.281],[1,0,0,.286]]:
      shark&&!whale?[[0,.32,.228,0],[.135,.389,.193,.013],[.299,.434,.147,.081],[.486,.361,.108,.203],
        [.684,.246,.074,.358],[.876,.129,.047,.498],[.964,.067,.028,.563],[1,0,0,.597]]:
      whale?[[0,.337,.231,0],[.237,.411,.199,.027],[.413,.43,.167,.073],[.621,.37,.123,.147],
        [.823,.279,.093,.241],[.962,.141,.059,.312],[1,0,0,.361]]:
      eel?[[0,.321,.208,0],[.151,.298,.149,-.023],[.284,.313,.117,-.016],[.503,.323,.096,.033],
        [.728,.262,.082,.113],[.901,.165,.048,.168],[.979,.072,.028,.201],[1,0,0,.216]]:
      seal?[[0,.316,.244,0],[.131,.311,.216,-.048],[.297,.347,.182,-.021],[.652,.453,.153,.042],
        [.844,.432,.11,.058],[.947,.376,.094,.027],[.988,.264,.069,-.03],[1,0,0,-.097]]:
      [[0,.329,.229,0],[.161,.336,.192,-.039],[.315,.369,.149,-.011],[.597,.348,.117,.086],
        [.776,.293,.098,.174],[.913,.211,.074,.236],[.979,.098,.052,.284],[1,0,0,.303]];
    const L=turtle?1.394:shark?whale?1.328:1.448:eel?.977:seal?1.156:baby?1.02:1.327;
    const ink=mix(dark,shadow,.298),rim=mix(light,ivory,.18),plating=raw.shell?mix(base,rgb(raw.shell),.324):base;
    const rows=[[-.251,0],[-.114,.313,.248]];
    for(let i=1,index=1;i<=24;i++){
      const t=i/24;
      while(index<profile.length-1&&profile[index][0]<t)index++;
      const lo=profile[index-1],hi=profile[index],r=(t-lo[0])/(hi[0]-lo[0]);
      const w=lerp(lo[1],hi[1],r)*(baby?1.105:1);
      rows.push([L*t,w,lerp(lo[2],hi[2],r),lerp(lo[3],hi[3],r),.051*sin(t*3.732)-.023]);
    }
    const inkAt=(p,a,j)=>{
      const y=max(0,rows[j][0]/L),u=cos(a),f=-sin(a),edge=abs(u);
      const front=ramp(-.016,.372,f),belly=ramp(-.131,.299,-f);
      let color=mix(base,dark,.089+.183*y);
      if(turtle){
        // 背鳍镶嵌状角质鳞片，格点随前缘弯曲。颜色写在皮肤上，不会出现悬空颗粒。
        const h=5.377*y+.118*cos(3*u)+.063*cos(8*u),v=(u+.01*sin(7*h))*(2.04-.936*y*y)+.182*y;
        let cell=Infinity,index=0;
        for(let row=Math.floor(h)-1;row<=Math.floor(h)+1;row++){
          const shift=(row&1)*.5,col=Math.round(v-shift);
          const dist=(v-shift-col)**2+1.195*(h-row)**2;
          if(dist<cell){cell=dist;index=row*7.18+col*2.35;}
        }
        const plate=mix(mix(plating,ink,.437+.259*cos(2.11*index)),light,.101+.116*sin(index));
        color=mix(plate,mix(rim,plating,.15),ramp(.117,.298,cell));
        color=mix(color,base,.889*(1-ramp(.039,.149,y))+.387*(1-front));
      }else if(shark){
        color=mix(base,ink,.348*edge+.246*y);
        if(whale){
          const n=Math.round(y*6),d=(y*6-n)**2+(u*(2.76-.894*y)+.436*(n%2)-Math.round(u*(2.76-.894*y)+.436*(n%2)))**2;
          color=mix(color,rim,(1-ramp(.025,.092,d))*ramp(.023,.153,y)*front);
        }else{
          color=mix(color,ink,.714*ramp(.692,.936,y+.123*u));
          color=mix(color,rim,.717*ramp(.924,.974,y+.027*u));
        }
      }else if(eel){
        const mark=orange?1-ramp(.129,.241,abs((y-.134*u)*2.37-Math.round((y-.134*u)*2.37))):flecks(blotches,u,y,.58);
        color=mix(base,dark,.98*mark);
        color=mix(color,light,.288*abs(cos(u*12.276+.207*y))*ramp(.268,.811,y));
      }else if(seal){
        const d=cos((u+1)*PI*2.5+.49*y);
        color=mix(base,ink,.219*ramp(.436,.835,y)*d+.137+.08*edge);
        const spots=coat==='pup'?.211:.631;
        color=mix(color,ink,spots*flecks(blotches,u,y,.81));
      }else{
        // 企鹅翅膀短而硬。白色的内侧沿后缘翻上翼尖，幼鸟保留蓬松灰绒。
        const white=ramp(.801,.962,u+.152*ramp(.521,.987,y)+.193*ramp(.802,.987,y));
        color=mix(mix(base,dark,.193+.249*y),rim,white);
        color=mix(color,baby?light:base,.045+.083*cos(19*u+3*y)*cos(37*y));
      }
      color=mix(color,mix(rim,base,seal?.566:.089),belly);
      return mul(color,.916+.132*max(0,f)+.061*y-.121*edge+.03*cos(13*u+.07*j));
    };
    loft(s,rows,turtle||whale?36:26,inkAt,0,(p,a,i)=>{
      const v=max(0,p[1]/L),x=cos(a);
      if(i<2||i===rows.length-1)return p;
      if(seal){
        const scallop=cos(PI*2.5*x+.49*v);
        p[1]+=ramp(.747,1,v)*(.047*scallop-.136*x);
        p[2]-=.014*scallop*ramp(.473,.912,v);
      }else if(eel)p[1]+=.049*sin(10*x+v)*ramp(.411,1,v);
      else if(shark)p[1]+=.056*x*ramp(.09,.476,v);
      else p[1]-=(turtle?.104:.067)*x*ramp(.116,.786,v);
      if(baby)p[0]*=1+.02*sin(a*14+v*11);
      return p;
    });
    if(seal)for(let i=0;i<5;i++){
      const x=(i-2)/2,y=L-.256-.104*x;
      loft(s,[[y,0,0,x*.384+.033,-.096],[y+.074,.029,.031,x*.384+.032,-.099],
        [y+.154,.019,.016,x*.401+.024,-.091],[y+.189,0,0,x*.402+.021,-.078]],
        7,(p,a,j)=>mix(mix(paw,ink,.65),ivory,j/5.4));
    }
    if(turtle){
      tube(s,[[-.412,.319,.03],[-.492,.411,.01],[-.533,.466,-.014],[-.529,.526,-.043]],
        [.056,.044,.027,.005],(j)=>mix(ink,rim,j*.273+.116),0,7,false);
    }
    const rate=shark?.739:penguin?.853:turtle?.934:seal?1.252:1.547;
    return {flex:[.229,.092,rate,shark?.038:.082],contact:[shark?.117:.04,.623,seal?.218:.192],
      style:seal?'seal':turtle?'turtle':penguin?'penguin':'fin'};
  }
  // 腕宽、掌骨长、趾端宽、蹄长、冠带厚度、蹄尖收束、趾数。
  const hooves={
    pig:     [.365,.644,.368,.354,.259,.683,2],
    antelope:[.289,.726,.318,.441,.214,.426,2],
    deer:    [.321,.67,.353,.423,.232,.514,2],
    cow:     [.406,.643,.465,.48,.332,.806,2],
    yak:     [.451,.696,.481,.451,.343,.759,2],
    sheep:   [.356,.672,.351,.387,.259,.612,2],
    alpaca:  [.351,.701,.378,.429,.258,.638,2],
    camel:   [.393,.658,.483,.46,.29,.676,2],
    hippo:   [.474,.569,.521,.441,.324,.679,4],
    zebra:   [.347,.614,.423,.519,.325,.93,1]
  };
  function hoof(s,c,bones){
    const {sp,base,dark,paw,light,coat,a:raw}=c;
    const [w,l,width,len,d,taper,count]=hooves[sp];
    const pig=sp==='pig',cow=sp==='cow',yak=sp==='yak',sheep=sp==='sheep',alpaca=sp==='alpaca',
      zebra=sp==='zebra',hippo=sp==='hippo',deer=sp==='deer',swift=sp==='antelope'||deer;
    const padfoot=alpaca||sp==='camel'||hippo,shag=alpaca||yak||sheep;
    const hoofColor=pig?mix(paw,strap,.41):padfoot?mix(paw,shadow,.19):mix(paw,shadow,.396);
    const rim=mix(hoofColor,cream,pig?.34:swift?.226:.305),hock=mix(base,dark,hippo?.09:.264);
    const horn=raw.patch?rgb(raw.patch):dark;
    // 关节处前后不等高。野生蹄类有短袜和浅色边，奶牛保留从腿上延伸的色块。
    const hair=(p,a,i,j)=>{
      const x=cos(a),f=-sin(a),q=p[1]/l+.047*cos(3*a)+.028*sin(7*a);
      let h=mix(base,light,.21*max(0,-f));
      if(zebra){
        const line1=q-.224*sin(1.37*a+.941),line2=q-.119*cos(2*a-1.2);
        h=mix(h,dark,clamp(1-ramp(.092,.149,abs(line1-.232))+1-ramp(.055,.135,abs(line2-.643))));
      }else if(cow&&raw.patch){
        const r=(x+.512+.17*cos(q*6.921))**2+(q-.211)**2*1.76;
        h=mix(h,horn,1-ramp(.536,.633,r));
      }else if(pig&&coat==='spotty'){
        h=mix(h,horn,flecks([[-.26,.48,.538,.26],[.47,.625,.127,.168],[.767,.16,.449,.193]],x,q));
      }else if(swift){
        const white=ramp(.44,.77,q+(deer?.13:.255)*x+.091*f);
        h=mix(h,light,(deer?.715:.966)*white);
        const stripe=deer?max(0,-f):ramp(.467,.846,q)*ramp(.552,.939,f);
        h=mix(h,dark,.622*stripe);
        if(deer&&raw.spots)h=mix(h,ivory,.932*flecks([[-.424,.159,.165,.086],[-.624,.342,.132,.077],[.309,.378,.138,.086],[.134,.143,.118,.07]],x,q));
      }else if(hippo)h=mix(h,light,.338*ramp(.326,.902,q)+.119*cos(a*2.841));
      const crease=.108*ramp(.123,.199,q)*(1-ramp(.227,.343,q));
      h=mix(h,hock,.297*ramp(.727,1.014,q));
      return mul(h,.926+.115*ramp(-.12,.539,q)-crease-.172*ramp(.748,1.061,q)+.059*f+.032*cos(j*2+i*.267));
    };
    const rows=[[-.23,0],[-.118,.338,.26],[.031,.328,.264],[.104,lerp(.328,w*.855,.56),lerp(.264,d,.461)],[.163,w*.876,d*.993],
      [.261,w*.876,d*.977],[.336,w*.857,d*.963],[.407,w*.871,d*.991],[.485,w*.884,d*1.016],
      [.563,w*.917,d*1.044],[.62,w*.974,d*1.103],[.723,w*1.022,d*1.142],[.82,w*1.031,d*1.153],
      [.9,w*1.021,d*1.132],[.975,width*.906,d],[1.128,width*.71,d*.772],[1.262,0]];
    for(let i=3;i<rows.length;i++)rows[i][0]*=l;
    loft(s,rows,26,hair,0,(p,a,i)=>{
      const f=sin(a),g=ramp(.072,.369,p[1]);
      p[1]+=g*(.037*cos(a*3)+.042*f);
      p[2]+=g*(.037+.013*cos(3*a));
      return p;
    });
    // 对蹄动物两瓣蹄间有一道窄缝，后缘高于蹄尖。软脚趾的角质甲只包住远端。
    for(let i=0;i<count;i++){
      const side=(i+.5)*2/count-1,edge=abs(side);
      const wi=width/count*(count===4?1.137:.986),size=len*(hippo?1.099-.297*edge:1);
      const b=new Shape(),tint=mix(base,paw,alpaca?.293:hippo?.203:.386);
      const shoe=(p,a,j)=>{
        const f=-sin(a),stripe=.042*sin(a*9+.4*j),inner=clamp(-Math.sign(side)*cos(a));
        const tip=ramp(.416,.843,p[1]/size+.118*f-.106*abs(cos(a)));
        let h;
        if(padfoot)h=mix(tint,hoofColor,tip*ramp(-.412,.44,f));
        else h=j<3?mix(dark,hoofColor,.852):j===3?rim:hoofColor;
        const gloss=ramp(.724,.967,cos(a*1.78+.755))*ramp(.046,.315,p[1])*ramp(.113,.596,f);
        h=mix(h,rim,(padfoot?.166:.47)*gloss+(j===8?.176:0));
        h=mix(h,shadow,(count>1?.318:0)*inner**3+.269*ramp(.55,.916,-f));
        return mul(h,.887+.19*ramp(0,.379,p[1])+.062*f+stripe);
      };
      loft(b,[[-.187,0],[-.114,wi*.693,d*.737],[-.043,wi*.94,d*.896],
        [.024,wi*.992,d*.973],[.063,wi*.984,d*.984],
        [size*.323,wi*(zebra?1.019:.982),d*.958],[size*.589,wi*(.756+.249*taper),d*.879],
        [size*.811,wi*(.494+.482*taper),d*.755],[size*.921,wi*taper,d*.569],
        [size*.977,wi*taper*.694,d*.323],[size,0]],zebra?22:hippo?11:15,shoe,0,(p,a,j)=>{
          const q=ramp(0,size,p[1]);
          // 蹄心两侧较平，前缘比中央长，蹄冠略鼓。外缘弧面使受光连续。
          if(count===2&&side*p[0]<0)p[0]*=1+.273*(1-abs(cos(a)));
          p[0]+=side*q*(hippo?.036:swift?.136:.079);
          p[1]+=(j<10?.044:.015)*sin(a)*q+.018*sin(2*a)*ramp(-.128,.066,p[1]);
          p[2]+=(swift?.075:.031)*q;
          return p;
        });
      if(padfoot){
        oval(b,[0,.553*size,.177],[wi*.841,.372*size,d*.359],
          (x,y,z)=>mix(mix(paw,shadow,.244),light,.154+.117*y+.064*cos(x*7)),0,9,5,side*.136,.031);
      }
      bones.push({p:[side*width,l-(hippo?.076*edge:0),.007],g:b.done(),
        fan:side*(hippo?.176:swift?.089:.052),curl:padfoot?.51:swift?.36:.334});
    }
    if(!hippo&&!padfoot&&!zebra)for(const side of [-1,1]){
      loft(s,[[l*.493,0,0,side*w*.722,d*.545],[l*.637,.089,.087,side*w*.816,d*.663],
        [l*.756,.073,.084,side*w*.851,d*.711],[l*.874,0,0,side*w*.877,d*.831]],8,
        (p,a,j)=>mix(hoofColor,light,j===2?.276:.108));
    }
    if(shag){
      // 绵羊卷毛、羊驼顺毛、牦牛长鬃用不同披覆轮廓。异色绵羊在腿上也保留云蓝外套。
      const wool=rgb(raw.wool||raw.base||'#e1ceb5'),dim=rgb(raw.woolShade||raw.dark||'#8c7054');
      const n=yak?13:alpaca?9:11;
      const fleece=(p,a,i,j)=>{
        const wave=cos(n*a+.476*sin(3*a)+p[1]);
        const lightness=.51+.228*wave+.093*cos(5*a)+.118*sin(2.816*j);
        return mix(mix(dim,wool,lightness),light,ramp(.402,.876,p[1])*.196);
      };
      loft(s,[[-.092,.314,.256],[.023,.386,.326],[.171,w*1.216,d*1.416],[.319,w*1.28,d*1.53],
        [.453,w*1.265,d*1.531],[.567,w*1.127,d*1.329],[.592,w*.852,d*.93]],n*4,fleece,0,(p,a,i)=>{
        const wave=cos(n*a+.476*sin(3*a)+p[1]),k=ramp(.046,.487,p[1]);
        p[0]*=1+.076*k*wave;p[2]*=1+.073*k*wave;
        p[1]+=k*((yak?.116:alpaca?.05:.026)*wave+.07*sin(3*a)-.051*sin(a)+(yak?.087:alpaca?.043:-.06));
        return p;
      });
      if(sheep){
        for(let i=0;i<n;i++){
          const a=TAU*i/n,r=.368+.036*cos(3*a);
          oval(s,[r*cos(a),.284+.042*sin(4*a),r*.883*sin(a)],[.129,.18,.128],
            (x,y,z)=>mix(dim,wool,.631+.154*cos(6*x-2*y)+.176*sin(6*y-2*z)),0,7,4,a*.415);
        }
      }else if(yak){
        for(let i=0;i<8;i++){
          const a=TAU*i/8,ex=cos(a),ez=sin(a),r=w*1.016;
          loft(s,[[.068,0,0,ex*r*.731,ez*r*.631],[.313,.102,.12,ex*r,ez*r*.823],
            [.596,.073,.086,ex*r*1.023,ez*r*.882],[.736+.133*sin(i*5),0,0,ex*r*.948-.047,ez*r*.877]],
            7,(p,u,j)=>mix(dim,wool,.611+.199*cos(u)+.16*sin(3*a+j)));
        }
      }
    }
    return {contact:[0,l+.086,d+.093],style:swift?'nimble':'solid'};
  }
  function pinch(s,c,bones){
    const {sp,base,dark,paw,light,coat}=c;
    if(sp==='octopus'){
      // 吸盘沿触腕内侧螺旋排成两行。伸手时前端自然内卷，握杆时整条腕绕接触处弯曲。
      const ink=mix(dark,shadow,.171),tint=mix(ivory,light,.569);
      const tip=1.544;
      const lineAt=t=>[-.124*sin(t*4.311)+.025,.293*(1-t)**.872+.021,.884+.132*t];
      const rows=[[-.266,0],[-.12,.327,.276]];
      for(let i=0;i<=20;i++){
        const t=i/20,[x,r,f]=lineAt(t);
        rows.push([t*tip,r,r*f,x,0]);
      }
      rows.push([tip+.029,0,0,lineAt(1)[0],0]);
      loft(s,rows,20,(p,a,i)=>{
        const t=p[1]/tip,side=cos(a-2.64-.784*t);
        let k=mix(mix(base,dark,.199+.129*cos(3*a+.276*i)),tint,.827*ramp(.382,.873,side));
        const dots=flecks(blotches,cos(a),t,.489)*max(0,-sin(a));
        k=mix(k,ink,.501*dots);
        return mul(k,.947+.156*ramp(-.123,.321,t)+.046*cos(4*a+i*.267));
      });
      for(let i=0;i<9;i++)for(const side of [-1,1]){
        const t=.103+.094*i+side*.023,[x,r,f]=lineAt(t),a=2.512+.947*t+side*.483;
        const nx=cos(a),nz=sin(a);
        const w=.062*(1-.657*t)+.003,at=[x+nx*(r+.011),tip*t,nz*(r*f+.01)];
        const ac=mix(tint,base,.211+.158*cos(i*2.111));
        ring(s,at,w,w*.327,ac,0,8,[[nz,0,-nx],Y],4);
        // 中央凹下的短碟与边缘同锚，弯腕时不会在皮肤上方悬空。
        const disk=[];
        const center=s.vertex([at[0]-.003*nx,at[1],at[2]-.003*nz],[nx,0,nz],mix(ink,paw,.456),0);
        for(let j=0;j<8;j++){
          const a=j*TAU/8;
          const p=[at[0]+.916*w*cos(a)*nz,at[1]+.916*w*sin(a),at[2]-.916*w*cos(a)*nx];
          disk.push(s.vertex(add(p,[.005*nx,0,.005*nz]),[nx,0,nz],mix(ac,dark,.437),0));
        }
        s.join([center],disk);
      }
      return {flex:[.12,.826,1.517,.213],contact:[-.137,.783,.308],style:'arm'};
    }
    // 螯掌与固定指共用颜色和曲线，活动指绕基节闭合。寄居蟹的大螯比普通蟹更圆。
    const hermit=coat==='hermit',w=hermit?.503:.45;
    const shell=mix(base,light,.14),border=mix(paw,shadow,.177);
    loft(s,[[-.226,0],[-.101,.311,.258],[.021,.286,.246],[.117,.334,.254],[.165,.321,.217],
      [.188,.349,.234],[.264,w*.915,.247],[.383,w,.279],[.506,w*1.027,.278],
      [.594,w*.92,.248,.026],[.673,w*.691,.176,.056],[.736,w*.422,.132,.081],[.781,0,0,.117]],
      26,(p,a,i,j)=>{
        const y=p[1],f=-sin(a);
        const tone=mix(mix(base,border,i===4?.639:.144*abs(cos(a))),light,.433*max(0,-f));
        const shine=.216*ramp(.253,.544,y)*max(0,f)+.113*(i===5);
        const stipple=(j%3===0&&i%2===0?.274:0)*ramp(.263,.489,y)*max(0,f);
        return mix(mix(tone,light,shine+stipple),dark,ramp(.649,.752,y)*.31);
      });
    for(const side of [-1,1]){
      const b=new Shape(),outer=side===1,reach=outer?.739:.635;
      const width=outer?.197:.163,depth=outer?.175:.156;
      loft(b,[[-.176,0],[-.127,width*.77,depth*.874],[.014,width,depth],
        [.247*reach,width*.947,depth*.896,side*.051],[.464*reach,width*.762,depth*.766,side*.078],
        [.652*reach,width*.573,depth*.655,side*.045],[.793*reach,width*.417,depth*.423,-side*.022],
        [.901*reach,width*.3,depth*.327,-side*.106],[reach,0,0,-side*(outer?.227:.196)]],
        13,(p,a,i)=>{
          const f=(outer?-1:1)*cos(a),inside=ramp(.296,.911,f);
          const hue=mix(mix(base,border,.142),light,.394*inside+.085*i/8);
          const to=hermit?mix(dark,shadow,.499):mix(ivory,light,.256);
          return mix(hue,to,ramp(.567,.959,p[1]/reach+.058*sin(a*3)));
        });
      for(let j=0;j<3;j++){
        const h=.152+j*.118;
        oval(b,[-side*(.123-.012*j),h,.016],[.045,.054,.077],mix(shell,ivory,.317),0,6,4);
      }
      bones.push({p:[side*(outer?.228:.216),outer?.502:.548,0],g:b.done(),pinch:side,lever:outer?.196:1});
    }
    return {contact:[-.053,.978,.103],style:'claw'};
  }
  const animals=new Map();
  function anatomy(p,backup){
    const d=p?.d||{},sp=d.species||'cat',table=PP.SPR?.PAL?.[sp];
    const raw=p?.pal||(d.custom&&PP.SPR?.customPal?.(sp,d.custom))||(d.shiny&&table?.shiny)||table?.[d.coat]||{};
    const coat=d.custom?'custom':d.shiny||raw===table?.shiny?'shiny':d.coat||PP.SPECIES?.[sp]?.coats?.[0]||'';
    // 同色异种、异色羊毛与玩家调色均会换模板，不能只看前三个色值。
    const key=[sp,coat,raw.pattern,raw.base,raw.paw,raw.light,raw.dark,raw.inner,raw.wing,raw.tail,raw.tail2,
      raw.wool,raw.woolShade,raw.patch,raw.mane,raw.spots,raw.shell,raw.rim,raw.head,...(!raw.base&&backup||[])].join('|');
    if(animals.has(key))return animals.get(key);
    const s=new Shape(),bones=[],c=palette(sp,raw,coat,backup);
    const fn=/^(duck|chick|parrot|seagull|albatross)$/.test(sp)?wing:
      /^(penguin|turtle|seal|shark|gardeneel|bat)$/.test(sp)?flipper:
      /^(yak|sheep|alpaca|cow|camel|pig|antelope|hippo|deer|zebra)$/.test(sp)?hoof:
      /^(crab|octopus)$/.test(sp)?pinch:rounded;
    const info=fn(s,c,bones)||{};
    const crest=fn===wing||sp==='bat'?'wing':fn===hoof?'hoof':fn===flipper?'fin':fn===pinch?'star':
      sp==='frog'||sp==='dragon'?'leaf':'paw';
    const sizes={hamster:.857,hedgehog:.903,chick:.888,meerkat:.93,fennec:.919,rabbit:.938,frog:.932,
      lion:1.041,tiger:1.046,polarbear:1.059,brownbear:1.049,hippo:1.062,yak:1.049,otter:.96};
    const model={body:s.done(),bones,shape:fn,sp,cuff:knit(crest,c),socket:joinWrist(c,crest),size:sizes[sp]||1,...info};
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
    honey:'#d38631',d_grapejuice:'#713d88',d_lavendertea:'#b991c0',d_melonslush:'#d44148',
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
      (p,a,i)=>i>7?hue:i===6||i===3?gold:i===4?teal:ivory,steel);
    ring(s,[0,h-.085,0],r*.99,.012,brass,steel,18);
    for(let i=0;i<(drink?4:13);i++){
      const a=i*2.4,k=r*(.18+.123*(i%5));
      oval(s,[k*cos(a),h-.04,k*sin(a)],[.068,.045,.048],drink?mix(hue,cream,.61):[hue,cream,leaf,gold,berry][i%5],0,7,4,a);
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
      default:
        if(name.startsWith('crop/'))crop(s,name.slice(5));
        else if(name.startsWith('meal/'))meal(s,name.slice(5));
        else produce(s,name);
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
    const contact=pet.contact||(pet.shape===flipper?[0,.714,.221]:pet.shape===wing?[0,.697,.254]:
      pet.shape===hoof?[0,.702,.344]:pet.shape===pinch?[0,.847,.129]:[0,.641,.468]);
    const curvature=(side,grip)=>pet.flex?pet.flex[1]+pet.flex[2]*clamp(grip)+
      (pet.flex[3]||0)*(1-clamp(grip))*sin(t*(fp.swim?3.3:1.937)+side*1.31):0;
    fp._tip=null;
    function paw(side,pos,turn,pitch,roll,grip=0,k=1,splay=0,cuffTurn=turn) {
      // 每次操作只有一个起落过程。短任务按完成比例分配时间，避免短于一秒的动作只演到一半。
      if(blend<1){
        const rest=side>0?position(idleX,idleY):position(-idleX+.124,leftY);
        pos=mix(rest,pos,blend);pos[1]-=.27*sin(blend*PI);
        turn=lerp(side>0 ? .48:.577,turn,blend);cuffTurn=lerp(.481,cuffTurn,blend);pitch=lerp(side>0 ? .538:.7,pitch,blend);
        roll=lerp(side>0?-.404:-.667,roll,blend);grip=lerp(.122,grip,blend);
      }
      const size=k*pet.size;
      const arm=orient(pos,max(-.47,min(.89,cuffTurn)),max(.02,min(.43,.163+pitch*.24)),roll*.128,side,size);
      const hand=orient(pos,turn,pitch,roll,side,size);
      const skin=pet.flex?bend(pet.body,pet.flex[0],curvature(side,grip)):pet.body;
      emit(pet.cuff,arm);emit(pet.socket,arm);emit(skin,hand);
      for(const b of pet.bones){
        let r=b.r || ID,p=b.p;
        if(b.thumb){
          // 非持物时狼爪贴在前掌内侧，翻手才露出小肉垫。
          const tuck=(1-ramp(.16,.6,grip))*(1-ramp(1.39,2.421,abs(roll)));
          p=add(p,[.129*tuck,.051*tuck,.078*tuck]);
          r=rotation(.17-.55*grip,.23+.67*grip,.51*grip);
        }
        if(b.curl){
          const plume=b.plume!=null;
          const loose=(1-clamp(grip))*(plume?.041:.029);
          const flutter=loose*sin(t*(fp.swim?5.31:2.103)+b.fan*8+side);
          const arc=plume?.123+.187*(1-b.plume):0;
          r=rotation(-b.fan*(.94+splay*.93-grip*.42),(.034+grip*1.17+flutter+arc)*b.curl,b.fan*.4+flutter*.275);
        }
        if(b.pinch)r=rotation(b.pinch*b.lever*(grip*.395-.385),.21*grip,.056*splay);
        emit(b.g,child(hand,p,r));
      }
      return hand;
    }
    const held=(side,p,turn,pitch,roll,g=1,k=1,cuff=turn)=>{
      const r=orient(origin,turn,pitch,roll,side,k*pet.size);
      const here=pet.flex?bendPoint(contact,pet.flex[0],curvature(side,g)):contact;
      return paw(side,sub(p,pt(r,here)),turn,pitch,roll,g,k,0,cuff);
    };
    function tool(name,f){emit(prop(name),f);}
    const work=fp.work,action=kind==='eat'?kind:(work&&dur&&work.verb)||kind;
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
      const keepStroke=fp.swim&&state&&t>=state.t&&t-state.t<=1.5;
      state=keepStroke?{t:state.t,p:fp.p,stroke:state.stroke,speed:state.speed}:{t,p:fp.p};
      history.set(fp,state);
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
        const paddle=pet.style==='penguin'||pet.style==='turtle';
        const phase=state.stroke+(side<0&&!paddle?PI:0);
        const sweep=.5-.5*cos(phase),stroke=sin(phase);
        const x=min(hx-.873,1.32+sweep*(1.965+.604*float));
        const y=1.31+stroke*(.255+.41*float)-.235*sweep;
        const flare=paddle?.31:pet.style==='feather'?.136:0;
        paw(side,position(side*x,y,.18+.35*stroke),.51-(.8+flare)*sweep,.73+.25*stroke,
          -.23-sweep*(1.51+flare),.09-.05*stroke,.963,.8,.34-.41*sweep);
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
        const [item,scale,width=.351]=logs?['logs',1,.734]:portion(eat&&fp.p?.fpFood);
        const cup=/(juice|tea|slush|honey|milk|hive)$/.test(item);
        const f=orient(p,.037*tremor,.142+(cup ? .582:.152)*bite,logs?-.211:0,1,eat?(1.17-.362*u)*scale:1);
        tool(item,f);
        for(const side of [-1,1]){
          const pos=pt(f,[side*width,logs?-.279:-.116/scale,-.164/scale]);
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
