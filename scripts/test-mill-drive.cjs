// 磨坊传动链。按实际齿廓求间隙，逐帧核对带速、连杆、滑套和旋转模板。
'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm');
const {context}=require('./isolated-castle.cjs')(),P=require('./load-landscapes.cjs')(context);
const src=P.geometryModules.cottages.toString().replace('PP.COTTAGES={',
  'PP.windQA={frame,millDrive,millBelt,millGear,millRotor,millSupports,millSifter,windAngle,pile};PP.COTTAGES={');
vm.runInContext('('+src+')()',context);
const {frame,millDrive,millBelt,millGear,millRotor,millSupports,millSifter,windAngle,pile}=P.windQA;
const K=2.83/1.155,{hypot,min,max,abs,sin,cos,PI}=Math,tau=2*PI;
const {R,tilt,shafts,teeth,pose,hub,rim,track}=millDrive;
const {runs,half,along}=millBelt;
const stats={samples:0,teeth:0,clear:2,backlash:0,minZ:Infinity,maxZ:0,gears:0,rotationError:0,wheelVerts:0};
function make(){
  const m=new P.g3.Mesh();m.pk(29);
  return frame(m);
}
function check(k){
  const m=k.m;
  for(const xs of [m.p,m.n,m.c,m.m,m.w])assert(xs.every(Number.isFinite));
  assert.equal(m.p.length,m.n.length);assert.equal(m.p.length,m.c.length);
  assert.equal(m.p.length,m.m.length*3);
  assert(m.m.every(c=>Math.floor(c/32)===29));
  return m.p.length/9;
}
const near=(x,y,tol=1e-8)=>assert(abs(x-y)<tol,x+' 与 '+y);
const len=(p,q)=>hypot((q[2]-p[2])/K,q[0]-p[0],q[1]-p[1]);
const A=shafts[0],B=shafts[1];
near(hypot(B[0]-A[0],(B[1]-A[1])/K),R*(A[2]+B[2]));
const lift=[A[0],track,A[1]],crown=[hub[0],track,hub[1]];
for(const [j,[u,v]] of runs.entries()){
  const a=j?crown:lift,b=j?lift:crown;
  near(len(a,u),rim);near(len(b,v),rim);
  near(len(a,b),len(u,v));near(len(u,b),hypot(rim,len(u,v)));
}
near(len(along(0),along(2*half)),0);
const bag=make();pile(bag,1.262,-2.116,3.381,.726,'#e9d6ad',true);
const apex=max(...bag.m.p.filter((v,i)=>i%3===2));
for(let i=0;i<=8192;i++){
  const t=i*.0087,{pin,rod,length,large,small,spin}=pose(t);
  near(large-tilt,windAngle(t));
  near((small-tilt-PI)*9+(large-tilt)*15,PI);
  near(len(pin,rod),length);
  near(pin[0],B[0]+.075*cos(small));near(pin[2],B[1]+.075*K*sin(small));
  near(rod[0],.896);near(rod[1],pin[1]);
  const [u,v,h]=along(spin*rim);
  near(v,track);near(len([u,v,h],along((spin+.001)*rim)),.001*rim);
  stats.minZ=min(stats.minZ,rod[2]);stats.maxZ=max(stats.maxZ,rod[2]);
  stats.samples++;
}
stats.bagGap=stats.minZ-.069*K-apex;
assert(stats.bagGap>.06,'杆端与麦袋 '+stats.bagGap);
assert(stats.minZ-.084>4.597&&stats.maxZ+.086<5.191,'滑套碰到止挡');
assert(stats.minZ-.098>3.362+.77+.39,'筛框没给接粉碗留位置');
assert(stats.maxZ+.129<B[1]-(R*B[2]+.097)*K,'蹭小轮');
const lowerLeft=A[0]+Math.sqrt((R*A[2]+.097)**2-((A[1]-(stats.maxZ+.129))/K)**2);
assert(lowerLeft<-.109,'蹭大轮');

// 沿节圆中心连线为横轴，两条折线之间的水平间隙极值落在其中一侧的顶点高度。
function contour(n,a){
  const edge=[];
  for(let i=-2;i<3;i++)for(const [d,r] of teeth[n])
    edge.push([r*cos(d+a+i*tau/n),r*sin(d+a+i*tau/n)]);
  return edge;
}
function clearance(f,g){
  let gap=Infinity;
  for(const [x,y] of f)for(let i=1;i<g.length;i++){
    const [u,v]=g[i-1],[a,b]=g[i];
    if(b===v)continue;
    const t=(-y-v)/(b-v);
    if(t>=0&&t<=1)gap=min(gap,24*R-x-u-(a-u)*t);
  }
  return gap;
}
for(let i=0;i<=256;i++){
  const a=i*tau/256,p=contour(15,a/15),q=contour(9,(PI-a)/9);
  const gap=min(clearance(p,q),clearance(q,p));
  assert(gap>.006&&gap<.012,'齿根或齿顶 '+[i,gap]);
  stats.clear=min(stats.clear,gap);stats.backlash=max(stats.backlash,gap);stats.teeth++;
}
// 验证主路径和 Mesh 回退。换拾取号、相位和模型原点。旋转前后法线保持单位长度。
const close=(a,b)=>{
  const error=abs(a-b);stats.rotationError=max(stats.rotationError,error);
  assert(error<.000005,'刚体转动误差 '+error);
};
for(const [x,z,n] of shafts){
  const home=make();
  millGear(home,0,0,n,0,n===15?'#a2704c':'#a66d43');
  stats.wheelVerts+=check(home)*3;
  const {p:P,n:N,c:C,w:W,m:M}=home.m;
  for(let i=0;i<26;i++){
    const k=make(),phase=i%13,offset=i%2?29:133;
    const u=Math.PI,v=-4,h=6.789,a=spinFor(i,n),c=cos(a),s=sin(a);
    function spinFor(i,n){const sample=pose(2.799*i);return n===15?sample.large:sample.small;}
    k.m.at(u,v,h).pk(offset);k.m._bk=phase;
    let face,count=0;
    k.m.capturePet=(shape,p,q,pk)=>{
      assert.equal(pk,32*offset);assert.equal(shape.fixed,false);
      assert.equal(shape.I.length,M.length);
      assert.equal(shape.windingDepth.length,W.length);
      count++;
      for(let j=0;j<M.length;j++){
        assert.equal(shape.I[j],j);
        assert.equal(shape.M[Math.floor(j/3)],M[j]%32);
      }
      face={p,q};return i>=13;
    };
    millRotor(k,x,z,n,a);
    assert.equal(count,1);assert.equal(k.m._bk,(home.m._bk+phase)%13);
    assert.equal(k.m.p.length,i>=13?0:P.length);
    const p=i>=13?face.p:k.m.p,q=i>=13?face.q:k.m.n;
    for(let j=0;j<P.length;j+=3){
      close(p[j],u+x+c*P[j]-s*P[j+2]/K);
      close(p[j+1],v+P[j+1]);close(p[j+2],h+z+K*s*P[j]+c*P[j+2]);
      close(q[j],c*N[j]-s*N[j+2]);close(q[j+1],N[j+1]);close(q[j+2],s*N[j]+c*N[j+2]);
      if(i<13){
        for(let b=0;b<3;b++)close(C[j+b],k.m.c[j+b]);
        assert.equal(k.m.m[j/3],M[j/3]+32*(offset-29));
        assert.equal(k.m.w[j/3],W[j/3]===0?0:-1-((phase-W[j/3]-1)%13));
      }
    }
    stats.gears++;
  }
}
const wall=make();
millSupports(wall);stats.wall=check(wall);
const run=(verb='',pk=7103,progress=.55)=>{
  const k=make();millSifter(k,4,{work:{verb,pk},progress});return check(k);
};
stats.idle=run();stats.sifting=run('grind');
assert.equal(run('grind',7104),stats.idle);assert.equal(run('grind',7103,0),stats.idle);
assert.equal(run('grind',7103,1),stats.idle);assert(stats.sifting>stats.idle);
assert(stats.wall<3600&&stats.sifting<3400,'传动机构超过近景预算');
console.log(JSON.stringify(stats));
