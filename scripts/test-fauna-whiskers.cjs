// node scripts/test-fauna-whiskers.cjs
// 只在测试虚拟机里记下生成时的索引。距离按 put() 最终提交的顶点逐帧计算。
const assert=require('node:assert/strict');
const {models,sample}=require('./test-fauna-turns.cjs');
const pp=models((name,src)=>name!=='pets3dm'?src:src
  .replace('const follicles=[];',`
    t.probe??={R,rows:a.muzzleRows,roots:[],dots:[]};
    const follicles=[];`)
  .replace('follicles.push(root);','follicles.push(root);t.probe.dots.push(root);')
  .replace('tube(t,[begin,mid,target],R*.0073',`
    t.probe.roots.push({begin,start:t.I.length});
    tube(t,[begin,mid,target],R*.0073`)
  .replace('const result={t:packed,',`
    if(t.probe?.rows){
      const p=t.probe,id=v=>t.ids.get(v);
      const face=p.rows.map(row=>row.row.map(v=>id(v.p)));
      packed.probe={
        dots:p.dots.map(id),
        roots:p.roots.map(({begin,start})=>({dot:id(begin),ring:[0,6,12,18].map(k=>t.I[start+k])})),
        face
      };
    }
    const result={t:packed,`));
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const sub=(a,b)=>a.map((v,k)=>v-b[k]);
const len=v=>Math.sqrt(dot(v,v));
function dist2(q,o,r){
  const d=sub(r,o),b=sub(q,o),t=Math.min(1,Math.max(0,dot(b,d)/dot(d,d)));
  return len(b.map((x,k)=>x-t*d[k]));
}
function dist3(q,o,r,s){
  const a=sub(r,o),b=sub(s,o),d=sub(q,o);
  const aa=dot(a,a),ab=dot(a,b),bb=dot(b,b),da=dot(d,a),db=dot(d,b);
  const det=aa*bb-ab*ab;
  const u=(da*bb-ab*db)/det,v=(db*aa-ab*da)/det;
  if(u>=0&&v>=0&&u+v<=1)return len(d.map((x,k)=>x-u*a[k]-v*b[k]));
  return Math.min(dist2(q,o,r),dist2(q,r,s),dist2(q,s,o));
}
const keys=['tiger','tiger.white','lion','lion.lioness','snowleopard','cat','cat.siamese','otter','rabbit','arctichare'];
const out={models:keys.length,poses:0,roots:0,dots:0,coincident:0,maxSkinGap:0,maxCenterGap:0};
for(const key of keys){
  const pet=sample(pp,key);
  const height=pp.HOME_PETS.height(pet);
  const large=['tiger','lion','snowleopard'].includes(pet.d.species);
  const m={m:[],capturePet(t,P){
    const {dots,roots,face}=t.probe;
    assert.equal(roots.length,6);
    assert.equal(dots.length,large?10:0);
    const point=i=>[P[3*i],P[3*i+1],P[3*i+2]*1.155/2.83];
    const rows=face.map(row=>row.map(point));
    const norm=2.83/1.155/height;
    const checkSkin=q=>{
      let closest=Infinity;
      for(let i=1;i<rows.length;i++)for(let j=0;j<48;j++){
        const k=(j+1)%48,A=rows[i-1][j],B=rows[i-1][k],C=rows[i][k],D=rows[i][j];
        // 先按包围盒排除远离须垫的面。
        if([0,1,2].some(h=>q[h]<Math.min(A[h],B[h],C[h],D[h])-.018||q[h]>Math.max(A[h],B[h],C[h],D[h])+.018))continue;
        closest=Math.min(closest,dist3(q,A,B,C),dist3(q,A,C,D));
      }
      out.maxSkinGap=Math.max(out.maxSkinGap,closest*norm);
      assert(closest*norm<.0009,key+' 离开皮肤 '+closest*norm);
    };
    for(const id of dots){checkSkin(point(id));out.dots++;}
    for(const {ring,dot} of roots){
      const p=ring.map(point);
      const center=[0,1,2].map(a=>p.reduce((s,v)=>s+v[a],0)/4);
      checkSkin(center);
      out.roots++;
      if(large){
        assert(dots.includes(dot),key+' 没有对应毛囊');
        const gap=len(sub(center,point(dot)))*norm;
        assert(gap<.000002,key+' 须根偏移 '+gap);
        out.maxCenterGap=Math.max(out.maxCenterGap,gap);
        out.coincident++;
      }
    }
    out.poses++;
    return true;
  }};
  for(const anim of ['idle','walk','run','sit','sleep'])for(let i=0;i<4;i++){
    Object.assign(pet,{anim,t:.17+i*.752,iw:{d:i*.286}});
    m.feet=[];
    pp.PET3DM.put(m,pet,16.038,12.16,1.853,i*1.41,height);
  }
}
assert.equal(out.poses,keys.length*20);
console.log(JSON.stringify(out,null,2));
