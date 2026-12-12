// 动作、外轮廓和模板开销。可追加一个历史 aqua3d.js 文件，使用同一套物种清单和输入。
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {models,fish}=require('./test-aqua-cards.cjs');
const ids=fish.concat(['frog','turtle','crab','shark','gardeneel','tadpole','duckM','duckF','shrimp','crayfish','jelly','snail','mussel']);
const baseline=process.argv[2],round=x=>Number(x.toFixed(4));
function prepare(old){
  const pp=models();
  if(old){
    const ctx=vm.createContext({window:{PP:pp},Math,console,performance});
    vm.runInContext(fs.readFileSync(baseline,'utf8'),ctx);
  }
  return pp;
}
function bench(old){
  const pp=prepare(old),A=pp.AQUA,out={version:old?'base':'now',ms:{}};
  for(const lod of [0,1]){
    const mode=lod?'near':'far';
    const start=performance.now(),templates=ids.map(id=>A.tpl(id,lod));
    const generated=performance.now()-start;
    const bytes=templates.reduce((n,t)=>n+(t.joints?.byteLength||0)+[t.P,t.N,t.C,t.M,t.src,t.index].reduce((s,a)=>s+a.byteLength,0),0);
    const triangles=templates.reduce((n,t)=>n+t.n/3,0);
    let tiny=0;
    for(const t of templates){
      assert(t.n>0&&t.P.length===t.n*3&&t.N.length===t.P.length&&t.C.length===t.P.length);
      const P=t.P;
      for(let j=0;j<P.length;j+=9){
        const ax=P[j+3]-P[j],ay=P[j+4]-P[j+1],az=P[j+5]-P[j+2],bx=P[j+6]-P[j],by=P[j+7]-P[j+1],bz=P[j+8]-P[j+2];
        if(Math.hypot(ay*bz-az*by,az*bx-ax*bz,ax*by-ay*bx)<1e-11)tiny++;
      }
      if(!old){
        assert(t.C.every(x=>x>=0&&x<=1.001));
        for(const j of t.src)assert(Math.abs(Math.hypot(t.N[j],t.N[j+1],t.N[j+2])-1)<.001);
      }
    }
    if(!old)assert.equal(tiny,0,'存在退化面');
    const durations=[];
    for(let i=-ids.length;i<ids.length*3;i++){
      const t=(i+ids.length)/30,id=ids[(i+ids.length)%ids.length],m=new pp.g3.Mesh();
      const p={lod,wag:.16,pitch:.022,phase:7*t};
      const start=performance.now();
      if(A.swim)A.swim(id,p,.83,t,1.9);
      A.put(m,id,0,0,0,.09,1,p);
      const elapsed=performance.now()-start;
      if(i>=0)durations.push(elapsed);
    }
    durations.sort((a,b)=>a-b);
    out[mode]={triangles,tiny,bytes};
    out.ms[mode]={firstAll:round(generated),cached50:round(durations[49]),cached95:round(durations[94])};
  }
  return out;
}
// 以固定鱼身长度投影三角形，轮廓只保留占用位，不依赖色彩或眼睛高光。
function silhouette(T){
  const w=180,h=105,mask=new Uint8Array(w*h),p=T.P;
  for(let j=0;j<p.length;j+=9){
    const x=p[j]*100+108,y=p[j+2]*100+52;
    const bx=(p[j+3]-p[j])*100,by=(p[j+5]-p[j+2])*100,cx=(p[j+6]-p[j])*100,cy=(p[j+8]-p[j+2])*100;
    const det=bx*cy-by*cx;
    if(Math.abs(det)<1e-7)continue;
    for(let iy=Math.ceil(y+Math.min(0,by,cy));iy<=y+Math.max(0,by,cy);iy++)
      for(let ix=Math.ceil(x+Math.min(0,bx,cx));ix<=x+Math.max(0,bx,cx);ix++){
        const s=((ix-x)*cy-(iy-y)*cx)/det,t=((iy-y)*bx-(ix-x)*by)/det;
        if(s>=0&&t>=0&&s+t<=1)mask[iy*w+ix]=1;
      }
  }
  return mask;
}
function compare(old){
  const {AQUA:A,g3}=prepare(old);
  const sides=fish.map(id=>silhouette(A.tpl(id,1))),pairs=[];
  for(let i=0;i<fish.length;i++)for(let j=0;j<i;j++){
    let inside=0,either=0;
    for(let k=0;k<sides[i].length;k++){
      inside+=sides[i][k]&sides[j][k];either+=sides[i][k]|sides[j][k];
    }
    pairs.push({ids:[fish[i],fish[j]],IoU:round(inside/either)});
  }
  pairs.sort((a,b)=>b.IoU-a.IoU);
  if(!old)assert(pairs[0].IoU<.96,'外轮廓过于相近');
  const frames=120,travel={};
  let bites=0,bitePeak=0;
  if(!old)for(const id of fish.concat(['boot','bottle','crayfish'])){
    const T=A.tpl(id,1);
    for(const input of [.18,.22,.4,.45])for(let i=0;i<frames;i++){
      const b={id,len:1,phase:0,pitch:input===.45?-.35:0,wag:input};
      const pose=A.bitePose(b,i/30);
      const swing=pose.wag*2.4*(.35-T.x0)**2*Math.abs(Math.sin(pose.phase-(pose.k||7)*T.x0));
      assert(pose.pitch===b.pitch&&swing<.53&&pose.wag<=input,id+' 咬钩时尾端失真');
      if(id==='boot'||id==='bottle')assert.equal(pose.wag,0);
      bitePeak=Math.max(bitePeak,swing);bites++;
    }
  }
  for(const id of fish.concat(['tadpole','jelly','shrimp','turtle'])){
    const len=id==='minnow'?.3:id==='carp'?1.6:id==='mooneel'?2.4:1;
    const T=A.tpl(id,1);
    let high=0,fast=0,prev=0,full=0,prevPhase;
    for(let j=0;j<frames;j++){
      const time=j/30,eel=id==='loach'||id==='mooneel';
      const p={lod:1,phase:time*(eel?6:7),wag:id==='turtle'?0:eel?.24:.16,pitch:0,squash:id==='jelly'?.10*Math.sin(time*2):0};
      if(A.swim)A.swim(id,p,len,time,0);
      if(!old&&fish.includes(id))assert(p.k<0&&p.wag>0,id+' 尾波方向');
      if(!old&&id==='jelly')assert.equal(p.wag,0);
      const amp=p.wag*2.4*(.35-T.x0)**2;
      const y=amp*Math.sin(p.phase-(p.k||7)*T.x0);
      if(j){
        fast=Math.max(fast,Math.abs(prev-y));
        const d= Math.atan2(Math.sin(p.phase-prevPhase),Math.cos(p.phase-prevPhase));
        assert(d>.001&&d<.65,id+' 相位断裂');
        full+=d;
      }
      prev=y;prevPhase=p.phase;high=Math.max(high,Math.abs(y));
      if(j%22===0){
        const m=new g3.Mesh();
        A.put(m,id,0,0,0,0,1,p);
        let check=0,span=0;
        for(let b=0;b<m.p.length;b+=3){
          const x=T.P[b];
          if(x>T.x0+.00001)continue;
          const dy=m.p[b+1]-T.P[b+1];
          const expected=p.wag*2.4*(.35-x)**2*Math.sin(p.phase-(p.k||7)*x);
          check=Math.max(check,Math.abs(dy-expected));span++;
        }
        assert(check<1e-5&&span,id+' 实测尾端变形不符');
      }
    }
    if(!old&&fish.includes(id))assert(high<.39&&fast<.078,id+' 横移过大');
    travel[id]={length:len,peak:round(high),step:round(fast),hz:round(full/(2*Math.PI)*30/(frames-1))};
  }
  return {version:old?'base':'now',combinations:pairs.length,maximum:pairs.slice(0,6),mean:round(pairs.reduce((q,p)=>q+p.IoU,0)/pairs.length),frames,bites,bitePeak:round(bitePeak),travel};
}
const stats=[];
for(const old of baseline?[true,false,false,true]:[false]){
  if(global.gc)global.gc();
  stats.push(bench(old));
}
const audits=(baseline?[true,false]:[false]).map(compare);
console.log(JSON.stringify({models:ids.length,stats,audits},null,2));
