// 三座桥的交接面、压顶、绳栏和石桥附生藤。旧版用 --before=.../metroTerrain.js。
'use strict';
const path=require('node:path'),fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {abs,min,max,hypot}=Math;
const arg=process.argv.slice(2),out=path.resolve(arg[0]),before=arg.find(s=>s.startsWith('--before='))?.slice(9);
const ctx=vm.createContext({window:{},console,Date,performance}),P=require('./load-landscapes.cjs')(ctx);
const file=before||path.resolve(__dirname,'../renderer/js/metroTerrain.js'),M=P.g3.MAT;
vm.runInContext(fs.readFileSync(file,'utf8').replace('  PP.COVE={','  PP.COVE={span,'),ctx,{filename:file});
const C=P.COVE,report={bridges:[],problems:[]};
function vertical(faces,x,y,lo=-Infinity,hi=Infinity){
  let z=-Infinity;
  for(const t of faces){
    const [A,B,D]=t;
    const bx=B[0]-A[0],by=B[1]-A[1],dx=D[0]-A[0],dy=D[1]-A[1],X=x-A[0],Y=y-A[1];
    const det=bx*dy-by*dx;
    if(abs(det)<1e-13)continue;
    const p=(X*dy-Y*dx)/det,q=(Y*bx-X*by)/det;
    if(p< -1e-8||q< -1e-8||p+q>1.00000001)continue;
    const w=A[2]+(B[2]-A[2])*p+(D[2]-A[2])*q;
    if(w>=lo&&w<=hi&&w>z)z=w;
  }
  return z;
}
for(const [index,b] of C.bridges.entries()){
  const m=new P.g3.Mesh(),sides=[],vines=[],posts=[],pads=[];
  const stem=m.stem.bind(m);
  m.stem=(a,d,r,u,col,mat,n)=>{
    const [x,y]=b.local(a[0],a[1]),vertical=hypot(a[0]-d[0],a[1]-d[1])<1e-6,kind=mat%32;
    const q={x,y,a,d,r,u,n};
    if(!b.stone&&kind===M.bark&&vertical&&d[2]-a[2]>2)posts.push(q);
    if(kind===M.moss&&r<.022)vines.push(q);
    if(!b.stone&&kind===M.plank&&!vertical&&abs(y)>b.width-.24&&r>.1){
      const old=m.p.length;stem(a,d,r,u,col,mat,n);
      sides.push([old,m.p.length]);return m;
    }
    if(!b.stone&&kind===M.cloth&&!vertical)pads.push(q);
    return stem(a,d,r,u,col,mat,n);
  };
  C.span(m,b);
  const whole=[],deck=[],beam=[];
  for(let i=0;i<m.p.length;i+=9){
    const t=[0,3,6].map(k=>[...b.local(m.p[i+k],m.p[i+k+1]),m.p[i+k+2]]);
    const kind=m.m[i/3]%32;
    if(sides.some(([a,d])=>i>=a&&i<d))beam.push(t);
    else if(kind===M.plank||kind===M.stone)deck.push(t);
    whole.push(t);
  }
  const row={index,faces:whole.length,length:b.len,holes:0,min:10,max:-10,walkers:0,capMissing:0,posts:posts.length,
    fixtures:0,vines:vines.length,rootGap:0,tops:[],railGap:-1,abutments:[],bushes:0};
  report.bridges.push(row);
  const check=(ok,why)=>{if(!ok)report.problems.push([index,why]);};
  for(let i=0;i<311;i++)for(const y of [-.89,-.41,0,.414,.89]){
    const x=(i+.421)/311*b.len,p=b.pt(x,y),top=vertical(deck,x,y,p[2]-.18,p[2]+.181);
    const d=C.walkZ(p[0],p[1])-top;
    row.walkers++;
    if(!Number.isFinite(top))row.holes++;
    else{row.min=min(row.min,d);row.max=max(row.max,d);}
  }
  check(!row.holes&&row.min>=-.064&&row.max<=.081,'桥板或板缝落脚缺口');
  row.throats=[];
  for(const side of [1,-1]){
    const seat={side,overhang:-10,intrusions:0,transitions:0,step:-10,miss:0,join:0,inside:0};
    const n=b.stone?32:12,gap=b.stone?0:.008;
    for(let j=-31;j<=31;j++){
      const v=j*b.width/31;
      for(let k=0;k<=52;k++){
        const d=gap+k*.018,t=side===1?d:b.len-d,[u,y,h]=b.pt(t,v);
        if(!b.stone&&Math.abs(t-np(t))<gap-.00001)continue;
        function np(t){return b.len*Math.round(n*t/b.len)/n;}
        const top=vertical(deck,t,v,h-.081,h+.076);
        const height=C.floor(u,y)-top;
        if(height>seat.overhang){seat.worst=[u,y,t,v];seat.overhang=height;}
        if(height>.0001)seat.intrusions++;
        seat.inside++;
      }
      let prior;
      if(abs(v)>b.width-.312)continue;
      for(let k=-3;k<25;k++){
        const d=.029*k,t=side===1?-d:b.len+d,[u,y,h]=b.pt(t,v);
        const earth=C.floor(u,y),z=b.z(side===1?0:1),stone=vertical(deck,t,v,z-.627,z+.603);
        const highest=max(earth,stone),step=C.walkZ(u,y);
        if(Math.abs(highest-step)>.071)seat.miss++;
        if(prior!==undefined)seat.step=max(seat.step,abs(prior-highest));
        if(k===4&&stone>earth)seat.join++;
        prior=highest;seat.transitions++;
      }
    }
    row.throats.push(seat);
    check(!seat.intrusions,'地砖穿桥 '+side);
    check(!seat.miss&&seat.step<.29&&seat.join>0,'桥头缺少连续实体承托 '+side);
  }
  if(b.stone){
    for(let i=0;i<vines.length;i++){
      const v=vines[i];
      if(i&&v.a.every((q,k)=>abs(q-vines[i-1].d[k])<.00001))continue;
      row.bushes++;
      const top=vertical(whole,v.x,v.y,v.a[2]+.01,v.a[2]+1.14);
      if(!Number.isFinite(top))row.fixtures++;
      row.rootGap=max(row.rootGap,abs(v.y)-b.width-.115);
    }
    check(row.bushes>0&&!row.fixtures&&row.rootGap<1e-6,'垂藤脱离桥沿');
    continue;
  }
  if(!before){
    // 一次在实桥中段装入，一次从桥头读缓存，一次走出范围。截取交给渲染网格
    // 的线顶和铆钉实面，单独执行建模函数生成的测试副本不算送绘。
    const original=P.g3.detail;
    const scan=([u,v,z])=>{
      let result=null;
      P.g3.detail=(mesh,key,...args)=>{
        const start=mesh.m.length,value=original(mesh,key,...args);
        if(key==='harbour-railing-'+index){
          const points=mesh.p.slice(start*3),labels=mesh.m.slice(start);
          result={faces:points.length/9,bolts:new Set(),wraps:new Set(),air:0,metal:-10,stray:0,pk:0};
          for(let j=0;j<labels.length;j++){
            const id=labels[j],k=j*3,d=points[k+2],[x,y]=b.local(points[k],points[k+1]);
            if(id>=32)result.pk++;
            if(!Number.isFinite(x+y+d))result.stray++;
            else if(id%32===M.metal){
              result.bolts.add((y>0?'R':'L')+Math.floor(x/b.len*12));
              const h=vertical(deck,x,y,d-.15,d+.15),gap=d-h;
              if(!Number.isFinite(h))result.air++;
              result.metal=max(result.metal,gap);
            }else if(id%32===M.cloth){
              const post=posts.find(p=>hypot(p.x-x,p.y-y)<.147);
              if(!post)result.stray++;
              else{
                const height=d-b.z(post.x/b.len);
                if(min(abs(height-1.2),abs(height-2.146))>.198)result.stray++;
                result.wraps.add(2*posts.indexOf(post)+(height>1.71?1:0));
              }
            }
          }
          result.bolts=result.bolts.size;result.wraps=result.wraps.size;
        }
        return value;
      };
      try{C.dyn(new P.g3.Mesh(),{player:{u,v,z},t:2.5});return result;}
      finally{P.g3.detail=original;}
    };
    const live=scan(b.pt(b.len*.5,0)),cached=scan(b.pt(.15,0)),outside=scan(b.pt(b.len+22,0));
    row.detail={live,cached,outside};
    check(live&&live.faces>0&&live.faces<2800&&!outside&&JSON.stringify(cached)===JSON.stringify(live),'近景缓存或远处移除异常');
    check(live&&live.bolts===24&&!live.air&&live.metal<.019,'钉头未咬住踏板');
    check(live&&live.wraps===20&&!live.stray&&!live.pk,'绳结位置或交互号错误');
  }
  for(const p of posts){
    const r=vertical(whole,p.x+.0031,p.y-.0011,p.d[2]-.032,p.d[2]+.39);
    if(!Number.isFinite(r))row.capMissing++;
    if(p.x<.01||p.x>b.len-.01){
      const bed=C.floor(...p.a),gap=p.a[2]-bed;
      row.abutments.push({u:p.a[0],v:p.a[1],gap});
    }
  }
  check(!!posts.length&&!row.capMissing,'木柱上端开洞');
  for(const t of pads)for(const pt of [t.a,t.d]){
    const [x,y]=b.local(...pt),h=pt[2]-b.z(x/b.len);
    if(abs(x*4/b.len-Math.round(x*4/b.len))>.001)continue;
    if(!posts.some(p=>hypot(x-p.x,y-p.y)<p.r&&p.a[2]<=pt[2]&&p.d[2]>=pt[2]&&h>1))row.fixtures++;
  }
  check(!row.fixtures&&pads.length>8,'绳头脱柱');
  for(let i=0;i<12;i++){
    const x=(i+.5)/12*b.len;
    for(const side of [-1,1]){
      const y=side*(b.width-.108),z=b.z(x/b.len),h=vertical(beam,x,y,z-1,z);
      // 从梁向上到实木板底，中间没有薄板可充当支撑。
      const belly=vertical(deck,x,y,z-.354,z-.263);
      if(!Number.isFinite(h)||!Number.isFinite(belly)){row.railGap=100;continue;}
      row.railGap=max(row.railGap,belly-h);
    }
  }
  check(row.railGap<=.006,'搁栅未托住各块踏板');
  check(row.abutments.every(p=>p.gap<.1),'桥台落地异常');
}
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'posts.json'),JSON.stringify(report,(_,x)=>typeof x==='number'?+x.toFixed(6):x,2));
console.log(report.bridges.map(b=>[b.index,b.faces,b.capMissing,b.rootGap,b.railGap,b.abutments.map(a=>+a.gap.toFixed(3))]),report.problems);
if(!before)assert.equal(report.problems.length,0);
