// node scripts/test-crab-sight.cjs [旧版 aqua3d.js]。旧版参数只作对照，正常入口必须通过全部视点。
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const P=require('./test-aqua-cards.cjs').models();
const legacy=process.argv[2];
if(legacy){
  const w=vm.createContext({PP:P,window:{PP:P},console,performance,Math});
  vm.runInContext(fs.readFileSync(legacy,'utf8'),w);
}
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
// 只判断双螯和眼球的遮挡。转到侧面时远侧眼被头部挡住符合预期。
function covers(eye,ray,[a,u,v]){
  const p=cross(ray,v),det=dot(u,p);
  if(Math.abs(det)<1e-10)return false;
  const e=sub(eye,a),f=dot(e,p)/det;if(f<0||f>1)return false;
  const q=cross(e,u),g=dot(ray,q)/det;if(g<0||g+f>1)return false;
  const t=dot(v,q)/det;
  return t>0&&t<1;
}
const summary=[];
for(const coat of ['','red','blue','hermit','shiny']){
  const mdl=P.AQUA.tpl('crab',1,coat,false,true);
  let frames=0,total=0,hidden=0,first;
  for(let phase=0;phase<16;phase++){
    const m=new P.g3.Mesh();
    P.AQUA.put(m,'crab',0,0,0,0,1,{phase,coat,lod:1,grounded:true,walking:phase%2===0});
    assert.equal(mdl.n,m.p.length/3);
    const tips=[],lenses=[[],[]];
    const vertex=j=>[m.p[j],m.p[j+1],m.p[j+2]*1.155/2.83];
    for(let i=0;i<mdl.n;i+=3){
      const a=vertex(i*3);
      if(Math.abs(mdl.joints[i])>=3)tips.push([a,sub(vertex(i*3+3),a),sub(vertex(i*3+6),a)]);
      if(mdl.M[i/3]===P.g3.MAT.glow)lenses[Number(a[1]>0)].push(a);
    }
    assert(lenses.every(list=>list.length>0)&&tips.length>300,'缺少眼球或螯');
    // 两个角膜高光的中心均需可见。近处透视与较远视点，水平到俯视约 30 度。
    const points=lenses.flatMap(v=>[v[0],v.at(-1)]);
    for(const angle of [-.54,-.32,0,.32,.54])for(const pitch of [0,.11,.31,.52])for(const d of [1.24,5.6]){
      const camera=[d*Math.cos(angle)*Math.cos(pitch),d*Math.sin(angle)*Math.cos(pitch),.2+d*Math.sin(pitch)];
      for(const q of points){
        total++;
        const ray=sub(camera,q);
        if(tips.some(tri=>covers(q,ray,tri))){
          hidden++;first??={phase,angle,pitch,d,q};
        }
      }
    }
    frames++;
  }
  summary.push({coat:coat||'sand',frames,total,hidden,first});
}
console.log(JSON.stringify(summary));
if(!legacy)assert.equal(summary.reduce((n,c)=>n+c.hidden,0),0,'蟹螯遮挡复眼');
