// node scripts/test-tide-stop.cjs
// 以轨顶为零；舱里和站台上的可行走点采用同一半径。全站锁闭、上下停靠都对真实三角面测量。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const P={},ctx=vm.createContext({window:{PP:P}});
for(const name of ['isle3d','airways','tideway','tideStop','tideMarks','tideBridge'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../renderer/js/'+name+'.js'),'utf8'),ctx);
const L=P.TIDESTOP;
const stations=['home','brook','metro','beach','sea','lake'],D=2.85;
const results={},errors=[];
function check(mesh,name,limit,identity){
  const {p,n,m,c,w}=mesh;
  assert(p.length&&p.length/9<=limit,name+' 面数 '+p.length/9);
  assert(![p,n,m,c,w].some(list=>list.some(x=>!Number.isFinite(x))),name+' 非有限数');
  assert(p.length===n.length&&p.length===c.length&&m.length*3===p.length&&m.length===w.length);
  const group=new Set();
  for(let i=0;i<m.length;i+=3){
    assert(m[i]===m[i+1]&&m[i]===m[i+2]);
    group.add(m[i]>>5);
    const j=i*3;
    if(n[j]*n[j]+n[j+1]*n[j+1]+n[j+2]*n[j+2]<.99&&errors.length<10)errors.push({name,issue:'零面',tri:i/3,p:p.slice(j,j+9)});
  }
  if(identity==='station')assert(group.size===2&&group.has(8131)&&group.has(8132));
  else assert(group.size===1&&group.has(identity==='marker'?0:identity==='bridge'||identity==='shore'?8131:8132));
  return p.length/9;
}
// 先裁到站立高度，再投影。细钢索和边缘朝上的木片可能退化成线段，不能直接略过。
function clip(poly,h,above){
  const out=[];
  for(let i=0;i<poly.length;i++){
    const a=poly[(i+poly.length-1)%poly.length],b=poly[i],yes=above?b[2]>=h:b[2]<=h;
    if((above?a[2]>=h:a[2]<=h)!==yes){
      const t=(h-a[2])/(b[2]-a[2]);
      out.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1]),h]);
    }
    if(yes)out.push(b);
  }
  return out;
}
function obstacles(z,meshes){
  const bins=new Map();
  for(const mesh of meshes){
    const {p}=mesh;
    for(let i=0;i<p.length;i+=9){
      if(Math.max(p[i+2],p[i+5],p[i+8])<=z+.027||Math.min(p[i+2],p[i+5],p[i+8])>=z+9.5)continue;
      const q=clip(clip([p.slice(i,i+3),p.slice(i+3,i+6),p.slice(i+6,i+9)],z+.027,true),z+9.5,false);
      if(q.length<2)continue;
      const xs=q.map(a=>a[0]),ys=q.map(a=>a[1]);
      for(let x=Math.floor(Math.min(...xs)-.4);x<=Math.max(...xs)+.4;x++){
        for(let y=Math.floor(Math.min(...ys)-.4);y<=Math.max(...ys)+.4;y++){
          const k=x*64+y;
          if(!bins.has(k))bins.set(k,[]);
          bins.get(k).push(q);
        }
      }
    }
  }
  return (x,y,r=.4)=>{
    for(const p of bins.get(Math.floor(x)*64+Math.floor(y))||[]){
      let pos=false,neg=false;
      for(let i=0;i<p.length;i++){
        const a=p[i],b=p[(i+1)%p.length],dx=b[0]-a[0],dy=b[1]-a[1];
        const u=x-a[0],v=y-a[1],cross=dx*v-dy*u;
        const t=Math.max(0,Math.min(1,(dx*u+dy*v)/(dx*dx+dy*dy||1)));
        if((u-t*dx)**2+(v-t*dy)**2<r*r-1e-9)return a;
        if(cross>1e-9)pos=true;
        if(cross< -1e-9)neg=true;
      }
      if(pos!==neg)return p[0];
    }
  };
}

// 只投影井壁和舱门，不把远处的岛、车顶或站台当成遮挡。45 种主角静立双眼
// 距地约 4.67–6.22。加上行进中的俯角与起伏，沿整段行程抽取正反两面的水平视窗。
// 三角形与竖线相交求出实际高度。动态舱门相对舱底量，层门和结构梁相对轨顶量。
function windows(station,cab,height){
  const samples=Array.from({length:25},(_,i)=>({x:(i-12)*.105,face:[[],[]]}));
  for(const m of [station,cab]){
    const {p}=m;
    for(let j=0;j<p.length;j+=9){
      if(m.m[j/3]>>5!==8132)continue;
      const x=[p[j],p[j+3],p[j+6]],z=[p[j+2],p[j+5],p[j+8]];
      const y=Math.abs((p[j+1]+p[j+4]+p[j+7])/3);
      if(y<9.47||y>14.02||y>10.32&&y<13.15)continue;
      const u=Math.min(...x),v=Math.max(...x);
      if(u>1.26||v< -1.26)continue;
      const face=y<11.74?0:1,moved=m===cab&&Math.abs(y-11.74)<1.851;
      for(const s of samples){
        if(u>s.x||v<s.x)continue;
        let lo=Infinity,hi=-Infinity;
        for(let a=0;a<3;a++){
          const b=(a+1)%3;
          if((x[b]-s.x)*(x[a]-s.x)>0||x[a]===x[b])continue;
          const h=z[a]+(z[b]-z[a])*(s.x-x[a])/(x[b]-x[a]);
          lo=Math.min(lo,h);hi=Math.max(hi,h);
        }
        if(hi>=lo)s.face[face].push({moved,lo,hi});
      }
    }
  }
  let all=0,clear=0,central=0,center=0;
  for(const s of samples)for(const face of s.face)for(let j=0;j<11;j++){
    const eye=4.03+j*.268;
    for(let i=0;i<=64;i++){
      const h=eye+D+(height-D)*i/64,c=eye+(height+D)*.5;
      const pass=!face.some(b=>(b.moved?c:h)>=b.lo&&(b.moved?c:h)<=b.hi);
      all++;if(pass)clear++;
      if(Math.abs(s.x)<.17){center++;if(pass)central++;}
    }
  }
  return {all,clear,center,central,portion:+(clear/all).toFixed(4),axis:+(central/center).toFixed(4)};
}
let tested=0,closed=0,pierSteps=0;
function probe(id,phase,obstruct,x,y){
  const hit=obstruct(x,y);tested++;
  if(hit&&errors.length<32)errors.push({id,phase,x,y,hit});
}
// 桥口不是一道平面门。从岛上入口到塔楼，两岸按弯曲中的实际人物中心线量。
// 雪、舱顶和旗都可能动。脚下只略过拼板、镶条和向前一小步的木板坡升量。
function walkway(st,m,lod,snow){
  const T=P.TIDEWAY,bins=new Map(),id=st.key,label='span/'+lod+'/'+snow;
  const n=Math.ceil(st.length/.052);
  for(let i=0;i<=n;i++){
    const d=i*st.length/n,f=T.bridge(st,d),z=f.z-st.z;
    const u=Math.ceil((z+Math.max(.026,T.bridge(st,d+.42).z-f.z,T.bridge(st,d-.42).z-f.z)*1.08)*20)/20+.026;
    if(!bins.has(u))bins.set(u,obstacles(u,[m]));
    const t=Math.min(1,Math.max(0,(st.length-d)/1.1));
    const limit=.89+.078*t*t*(3-2*t);
    for(let j=-12;j<=12;j++){
      const p=T.point(f,0,limit*j/12),[x,y]=T.local(st,p.x,p.y);
      probe(id,label,bins.get(u),x,y);pierSteps++;
    }
  }
}
for(const id of stations){
  const ref=P.TIDEWAY.stops.find(s=>s.key===id),h=ref.height;
  assert(Number.isFinite(h)&&(ref.flat?h===D:h>D+10.4));
  // 入口楼层按实际桥的末端和站板前沿核验，不能让桥的承梁穿入升降舱。
  const span=P.TIDE_BRIDGE.make(ref);
  let front=Infinity;
  for(let i=0;i<span.p.length;i+=3){
    const d=span.p[i+1]*ref.side;
    if(Math.abs(span.p[i])<13.5&&span.p[i+2]<15.55)assert(d>3.36,'接桥下部侵入车道 '+id);
    if(Math.abs(span.p[i])>1.78)continue;
    if(Math.abs(span.p[i+2]-h)<.075)front=Math.min(front,d);
    if(span.p[i+2]<h+.25)assert(d>=13.537,'桥面进入井道 '+id);
  }
  assert(Math.abs(front-13.54)<.012,'桥面和出舱门槛没有接上 '+id);
  const row=results[id]={height:h,tri:0,far:0,cage:0,bridge:0,lowBridge:0};
  for(const lod of [0,1])for(const snow of [false,true]){
    const m=snow||lod?P.TIDE_BRIDGE.make(ref,{snow,lod}):span;
    const k=lod?'lowBridge':'bridge';
    row[k]=Math.max(row[k],check(m,id+'-'+k,lod?1100:13000,'bridge'));
    walkway(ref,m,lod,snow);
  }
  for(const side of [1,-1]){
    const o={side,height:h,season:side<0?'winter':'summer',snow:side<0};
    const dock=L.mesh(id,o),low=L.mesh(id,{...o,lod:1});
    row.tri=Math.max(row.tri,check(dock,id,27000,ref.flat?'shore':'station'));
    row.far=Math.max(row.far,check(low,id,1800,ref.flat?'shore':'station'));
    for(let i=0;i<dock.p.length;i+=3)assert(dock.p[i+1]*side>3.332,'侵入轨道 '+id);
    const cab=z=>L.cage(id,{...o,z,topOpen:1,bottomOpen:1});
    const bottom=cab(D),top=cab(h),mid=cab((h+D)/2);
    if(ref.flat){
      assert(!bottom.p.length&&!mid.p.length&&!top.p.length,'海亭里不应有升降笼 '+id);
      for(const m of [dock,low])for(let i=0;i<m.p.length;i+=3){
        assert(m.p[i+2]<=23,'海亭过高 '+id);
        if(m.p[i+1]*side>10.704)assert(Math.abs(m.p[i])<3.12,'海亭伸到栈台以外 '+id);
      }
    }else{
      row.cage=Math.max(row.cage,check(bottom,id+'-bottom',2600,'lift'));
      check(mid,id+'-mid',2600,'lift');check(top,id+'-top',2600,'lift');
      if(side===ref.side){
        row.window=windows(dock,mid,h);
        assert(row.window.portion>.89&&row.window.axis>.86,'正前方被门锁或梁架遮住 '+id);
      }
    }
    const floor=obstacles(D,side===ref.side?[dock,bottom,span]:[dock,bottom]),bridge=obstacles(h,[dock,top]);
    const quick=obstacles(D,[low,bottom]),summit=obstacles(h,[low,top]);
    if(side===ref.side){
      const landing=obstacles(h+.064,[span]);
      // 桥头栏杆内宽小于舱内，门前最后 1.1 格按行走规则收窄。
      // 临海缓坡仅最后一格同高。其余 0.052 间隔沿实际坡度由 walkway 探测。
      for(let i=-14;i<=14;i++)for(let y=13.11;y<(ref.flat?14.54:15.55);y+=.073){
        const x=i/14*(y<14.64?.89:.968);
        probe(id,'bridge',landing,x,y*side);
      }
    }
    for(let i=-113;i<=113;i++)for(let j=39;j<=99;j++){
      const x=i/10,y=j/10*side;
      const ok=L.clear(id,side,x,y);
      if(Math.abs(x)<=1.26||j<=55&&Math.abs(x)<=11.02)assert(ok,'主路被挡 '+[id,x,y]);
      if(ok){
        probe(id,'platform',floor,x,y);
        probe(id,'waiting',quick,x,y);
      }
    }
    if(ref.flat){
      const arch=obstacles(D,[dock]);
      for(let i=-20;i<=20;i++)for(let y=9.05;y<13.54;y+=.061){
        probe(id,'pavilion',arch,i*.063,y*side);
        probe(id,'distant-pavilion',quick,i*.063,y*side);
        const x=(y<=9.94?1.26:y>12.93?.89:1.18)*(i/20);
        assert(L.clear(id,side,x,y*side),'海亭穿行被挡 '+[id,side,x,y]);
        probe(id,'together',floor,x,y*side);
      }
      continue;
    }
    for(let x=-1.26;x<=1.26;x+=.083)for(let y=9.73;y<13.83;y+=.137){
      if(y<=12.935)probe(id,'board',floor,x,side*y);
      if(y>=10.548)probe(id,'ashore',bridge,x,side*y);
      if(y<=12.935)probe(id,'waiting-board',quick,x,side*y);
      if(y>=10.548)probe(id,'waiting-ashore',summit,x,side*y);
    }
    // 两边都要求开门时，未停靠层和行驶中的舱仍有真正的门挡。
    for(const [z,mesh,y]of [[D,mid,9.776],[h,mid,13.702],[D,top,9.776],[h,bottom,13.702],
      [(D+h)*.5,mid,10.066],[(D+h)*.5,mid,13.414]]){
      const guard=obstacles(z,[mesh]);
      for(let i=-12;i<=12;i++){
        assert(guard(i/10,side*y,.27),id+' 井栏有缺口 '+[side,z,y,i]);closed++;
      }
    }
  }
}
const marks={};
for(const kind of ['entry','sound','end'])for(const side of [1,-1])for(const lod of [0,1]){
  const m=P.TIDEMARKS.mesh(kind,side,lod);
  const tri=check(m,kind,lod?124:1400,'marker');
  let sky=0,wet=0,foot=0,lamp=0;
  for(let i=0;i<m.p.length;i+=3){
    const [x,y,z]=m.p.slice(i,i+3);
    sky=Math.max(sky,z);
    if(kind==='end'){
      assert(x>=-.95&&x<=1.83&&Math.abs(y)<=2.3);
      if(z===0&&Math.abs(Math.abs(y)-1.48)<.181)foot++;
    }else{
      assert(Math.hypot(x,y)<=1.28);
      if(z<-.279)wet++;
      if(kind==='entry'&&x<-.25&&m.m[i/3]===P.g3.MAT.glow)lamp++;
    }
  }
  if(kind==='end')assert(foot&&sky>4&&sky<6);
  else assert(wet&&sky>6&&sky<10&&(kind!=='entry'||lamp));
  (marks[kind]??=[])[lod]=tri;
}
console.log(JSON.stringify({results,tested,pierSteps,closed,marks,errors}));
assert(!errors.length,'身体或净空与站台实物重叠');
