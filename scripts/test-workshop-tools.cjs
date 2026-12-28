// node scripts/test-workshop-tools.cjs [--dense]
// 在真实的 2.617 秒教学行程内，对照对应器具、案面和鱼苗的局部三角形。
'use strict';
require('node:os').setPriority(16);
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),frame=vm.createContext({window:{},console,performance:{now:()=>now}});
const P=require(path.join(root,'scripts/load-landscapes.cjs'))(frame),M=P.g3.MAT;
let source=fs.readFileSync(path.join(root,'renderer/js/wildlands3d.js'),'utf8').replace(/\r\n/g,'\n'),now=10000;
// 只在独立构造环境标记网格分段。
const K=2.83/1.155,mesh=()=>new P.g3.Mesh();
function hook(find,key){
 const k=source.indexOf(find);assert.ok(k>0&&source.indexOf(find,k+1)<0,find);
 source=source.replace(find,'PP.mark('+key+',m);'+find);
}
for(const [find,key] of [
 ["fry(m,[x,y,3.","i<0?'left':'right'"],['const x=gaugePin(slide)[0];',"'guide'"],
 ['for(const y of [-2.748,-2.226])',"'caps'"],['const fulcrum=[.2205,-2.112,3.673]',"'lever'"],
 ["const lift=a.key==='ferment'?a.peak:0;", "'end'"],
 ['beam(m,[-1.55,-2.76,6.35]',"'spool'"],['turn(m,[0,-2.54,.013]',"'well'"],
 ['const bail=arc(m,[-.52,-2.54,h+1.671]',"'iron'"],['beam(m,[0,-2.54,6.3]',"'rope'"],['tub(m,[0,-2.54,h]',"'tub'"],
 ['const t=i*TAU/8+tilt,q=add(dx',"'wheel'"],
 ['saucer(m,dip,.206,.316',"'scoop'"],
 ["const a=current('jungle'),q=", "'mallet'"],['const A=i*2.4,p=xyz(q,A,.068,.57)',"'leaves'"],
 ['m.box(-.257,-2.761,3.13',"'tray'"],['pickleShelf(m);',"'lid'"],
 ['turn(m,q,[[.213,0],[.277,.092]',"'mortar'"], ['for(const x of [-3.162,-.496,.496,3.162])',"'rim'"]
])hook(find,key);
const link="saucer(m,dip,.206,.316,'#ae713e',honey,M.plank);";
source=source.replace(link,link+"PP.mark('stick',m);");
source=source.replace('  PP.WILDLANDS=Object.freeze(', '  PP.toolQA={rainhouse,hatchery,waterCourt,current,workstations,benchMoves,pestle,bucketHeight,gaugePin}; PP.WILDLANDS=Object.freeze(');
const tags={};
P.mark=(key,m)=>{tags[key]??=m.w.length;};
vm.runInContext(source,frame,{filename:'wildlands3d'});
const Q=P.toolQA,W=P.WILDLANDS;
function segment(p,q,v,b,c){
 const dx=q[0]-p[0],dy=q[1]-p[1],dz=q[2]-p[2];
 const x=b[0]-v[0],y=b[1]-v[1],z1=b[2]-v[2];
 const X=c[0]-v[0],Y=c[1]-v[1],Z=c[2]-v[2];
 const hx=dy*Z-dz*Y,hy=dz*X-dx*Z,hz=dx*Y-dy*X;
 const det=x*hx+y*hy+z1*hz;if(Math.abs(det)<1e-14)return false;
 const sx=p[0]-v[0],sy=p[1]-v[1],sz=p[2]-v[2];
 const u=(sx*hx+sy*hy+sz*hz)/det;
 if(u<0||u>1)return false;
 const a=sy*z1-sz*y,b1=sz*x-sx*z1,c1=sx*y-sy*x;
 const w=(dx*a+dy*b1+dz*c1)/det;
 if(w<0||w+u>1)return false;
 const t=(X*a+Y*b1+Z*c1)/det;return t>1e-7&&t<.9999999;
}
function hit(a,b,c,p,q,r){return segment(a,b,p,q,r)||segment(b,c,p,q,r)||segment(c,a,p,q,r)||segment(p,q,a,b,c)||segment(q,r,a,b,c)||segment(r,p,a,b,c);}
function box(a,b,c){
 return {a,b,c,x:Math.min(a[0],b[0],c[0]),y:Math.min(a[1],b[1],c[1]),z:Math.min(a[2],b[2],c[2]),
 X:Math.max(a[0],b[0],c[0]),Y:Math.max(a[1],b[1],c[1]),Z:Math.max(a[2],b[2],c[2])};
}
const out=(a,b)=>a.x>b.X||a.y>b.Y||a.z>b.Z||a.X<b.x||a.Y<b.y||a.Z<b.z;
const vsub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
function distance(pt,p){
  let best=Infinity;
  const at=i=>[p[i]-pt[0],p[i+1]-pt[1],(p[i+2]-pt[2])*1.155/2.83];
  function edge(a,b){
    const ab=vsub(b,a),t=Math.max(0,Math.min(1,-dot(a,ab)/(dot(ab,ab)||1)));
    best=Math.min(best,Math.hypot(a[0]+ab[0]*t,a[1]+ab[1]*t,a[2]+ab[2]*t));
  }
  for(let j=0;j<p.length;j+=9){
    const A=at(j),B=at(j+3),C=at(j+6);
    if(A.some((v,k)=>Math.min(v,B[k],C[k])>best||Math.max(v,B[k],C[k])< -best))continue;
    const e=vsub(B,A),f=vsub(C,A);
    const a=dot(e,e),b=dot(e,f),c=dot(f,f),d=-dot(A,e),g=-dot(A,f),den=a*c-b*b;
    if(den>1e-18){
      const u=(c*d-b*g)/den,v=(a*g-b*d)/den;
      if(u>=0&&v>=0&&u+v<=1){
        best=Math.min(best,Math.hypot(...A.map((q,i)=>q+e[i]*u+f[i]*v)));
        continue;
      }
    }
    edge(A,B);edge(B,C);edge(C,A);
  }
  return best;
}

function triangles(m,key,end,skip=-1){
 const a=tags[key],b=end?tags[end]:m.w.length,ts=[];
 assert(a>=0&&b>a,key+'/'+end);
 for(let j=a;j<b;j+=3)if(m.m[j]!==skip)ts.push(box(m.p.slice(j*3,j*3+3),m.p.slice(j*3+3,j*3+6),m.p.slice(j*3+6,j*3+9)));
 return ts;
}
const take=(m,key,end)=>m.p.slice(tags[key]*3,(end?tags[end]:m.w.length)*3);
function overlaps(a,b){
 let n=0;
 for(const p of a)for(const q of b)if(!out(p,q)&&hit(p.a,p.b,p.c,q.a,q.b,q.c))n++;
 return n;
}
function inspect(a,f){
 for(const t of a)for(const v of [t.a,t.b,t.c])f(v);
}
const fixed=mesh();Q.rainhouse(fixed);
const mortar=triangles(fixed,'mortar','rim');
Q.hatchery(fixed,{z0:0},P.DEST.PK,()=>0,P.DEST.landmark('lake'));
const basin=triangles(fixed,'tray','lid',M.water);
const rail=Math.max(...basin.map(t=>t.Z));
Q.waterCourt(fixed,{z0:0},P.DEST.PK,()=>0);
const spool=triangles(fixed,'spool','well');
const dense=process.argv.includes('--dense'),steps=dense?192:48;
const phases=[.265,.5655,.866,...Array.from({length:steps+1},(_,i)=>i/steps)];
const length=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],(a[2]-b[2])/K);
// 提梁在横轴上，木瓢斜搭到后侧。切过桶内沿对应的弦，量柄底离桶沿最低处的高度。
function bearing(shaft,h){
 const a=-7*Math.PI/18;
 const d=p=>p[0]*Math.cos(a)+(p[1]+2.54)*Math.sin(a)-.54*.94*Math.cos(Math.PI/18);
 let gap=Infinity;
 for(const t of shaft)for(const [a,b]of [[t.a,t.b],[t.b,t.c],[t.c,t.a]]){
   const x=d(a),y=d(b);if(x*y>0||x===y)continue;
   const w=x/(x-y);
   gap=Math.min(gap,a[2]+(b[2]-a[2])*w-h-1.76);
 }
 return gap;
}
const rows={};
for(const [id,key]of [['lake','stocking'],['savanna','cistern'],['jungle','ferment']]){
 const r=rows[id]={frames:0,contact:0,hits:0};
 const min=(s,v)=>{r[s]=Math.min(r[s]??Infinity,v);},max=(s,v)=>{r[s]=Math.max(r[s]??-Infinity,v);};
 // 鱼的摇尾用环境时间，独立于教学的发力时钟。改变启动时刻，覆盖不同相位。
 for(const start of (dense?[12.347,14.91,18.16,19.745]:[12.347,18.16])){
  now=start*1000;
  W.observe(id,key);
  for(const t of phases){
   for(const k of Object.keys(tags))delete tags[k];
   now=start*1000+2617*t;
   const a=Q.current(id),m=mesh(),at=id+' '+t;
   Q.benchMoves[id](m,{}, {t:now*.001},false);
   const ts=(s,e,skip)=>triangles(m,s,e,skip);
   const [p,left]=Q.workstations[id][key].contact(a);
   r.frames++;
   max('triangles',m.w.length/3);
   assert.ok(m.p.every(Number.isFinite)&&m.n.every(Number.isFinite),at);
   if(id==='lake'){
    const beam=ts('guide','caps'),slider=ts('guide','lever'),arm=ts('lever','end');
    const blue=ts('left','right'),gold=ts('right','guide'),fry=blue.concat(gold);
    r.hits+=overlaps(blue,gold)+overlaps(fry,slider.concat(arm,basin));
    let high=-Infinity,low=Infinity;
    inspect(fry,([x,y,z])=>{
      high=Math.max(high,z);
      min('floor',z-3.286);min('walls',Math.min(x+.188,1.532-x,y+2.723,-2.252-y));
    });
    inspect(beam,([x,y,z])=>{if(y>=-2.705&&y<=-2.27)low=Math.min(low,z);});
    min('arch',low-high);
    assert(Number.isFinite(low)&&low-high>.09&&r.floor>.01&&r.walls>.03,at+' 量尺或分苗槽余量');
    const angle=Math.atan2(.4015-.803*a.peak,.114);
    assert(length(p,[.2205+.103*Math.sin(angle),-2.112+.103*Math.cos(angle),3.671])<1e-8,at+' 手柄轨迹');
    const caps=ts('caps','lever');
    assert(overlaps(beam,caps)>0,at+' 拱尺未落到滑脚');
    assert(Math.abs(Math.min(...caps.map(t=>t.z))-rail)<1e-7,at+' 滑脚与端木、滑轨不平');
    max('contact',distance(p,take(m,'lever','end')));
   }else if(id==='savanna'){
    const cup=ts('scoop','stick'),pole=ts('iron','rope'),bucket=ts('tub','wheel',M.water),shaft=ts('stick');
    r.hits+=overlaps(pole,spool);
    assert(overlaps(pole,ts('rope','tub'))>0,at+' 提绳未接住提梁');
    r.hits+=overlaps(shaft.concat(cup),pole.concat(bucket));
    const h=Q.bucketHeight(a.peak),seat=bearing(shaft,h);
    min('seatMin',seat);max('seatMax',seat);
    assert(seat>=0&&seat<.002&&overlaps(cup,shaft)>0,at+' 瓢身或桶沿脱离');
    inspect(shaft,([x,y])=>{if(x>.18)min('back',-2.54-.043-y);max('right',x);});
    assert(r.back>.24&&r.right<.35,at+' 提梁侧不净');
    for(const grip of [p,left])max('contact',distance(grip,take(m,'tub','wheel')));
   }else{
    const handle=ts('mallet','leaves');
    r.hits+=overlaps(mortar,handle);
    const {base,neck,tip}=Q.pestle(a);
    const lift=a.peak*(.51+.469*Math.sin(a.t*22.72));
    assert(length(p,[1.141,-2.102+.04*lift+.056,4.598+lift*.519])<1e-8&&length(p,neck)<1e-8,at+' 木杵握柄轴心');
    min('gripFraction',length(base,neck)/(length(base,neck)+length(neck,tip)));
    let radius=Infinity;
    inspect(handle,v=>{radius=Math.min(radius,length(v,neck));});
    min('narrow',radius);max('wide',radius);
    assert(r.gripFraction>.39&&radius>.047&&radius<.061,at+' 杵颈尺度');
    // 新握法以轴心为定位，逐圈核对木表面和闭指半径。不能把杵轴当手背接触面。
    const h=P.WILDLANDS.grasp(id,{...W.stance(id),z:P.DEST.workroom(id).b[2]});
    const modeled=distance(p,take(m,'mallet','leaves'));
    assert(Math.abs(radius-.0485)<.0008,at+' 木柄中心环半径');
    max('contact',Math.abs(radius-modeled));
    if(t<1)assert(h&&Math.abs(h.tools[1].radius/K-radius)<.0008,at+' 虎口与木柄半径不符');
   }
   assert.equal(r.hits,0,at+' 实物交叉');
   assert(r.contact<.013,at+' 触点与实物脱离');
  }
 }
}
console.log(JSON.stringify(rows,(_,v)=>typeof v==='number'?+v.toFixed(6):v));
