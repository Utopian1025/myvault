// 户外构件、家具和驾驶室舵轮都使用可嵌套旋转。球面与其余饰材必须保持对齐。
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const world={window:{}};
vm.createContext(world);
for(const id of ['isle3d','isle_models']){
  vm.runInContext(fs.readFileSync(path.resolve(__dirname,'../renderer/js/'+id+'.js'),'utf8'),world,{filename:id+'.js'});
}
const {g3,isleModels:{parts:{warp}}}=world.window.PP;
const check=(n,v,msg)=>assert.ok(Number.isFinite(n)&&Math.abs(n-v)<1e-8,msg+' '+n+' != '+v);
for(const [s,l] of [['#fff','#ffffff'],['#e6a','#ee66aa'],['#304','#330044'],['#000','#000000']])
  assert.deepEqual(g3.hex(s),g3.hex(l));
const mesh=new g3.Mesh();
const offset=[5,1,-1],q=1.155/2.83;
const go=()=>mesh.pk(103).ball(2,0,0,.34,.34/q,'#f83',g3.MAT.metal,4,6);
mesh.at(...offset);
warp(mesh,[0,0,0],Math.PI/2,0,0,()=>warp(mesh,[0,0,0],0,Math.PI/3,0,go));
let min=1,max=0;
for(let i=0;i<mesh.p.length;i+=3){
  const v=[mesh.p[i]-offset[0],mesh.p[i+1]-offset[1]-1,(mesh.p[i+2]-offset[2])*q+Math.sqrt(3)];
  check(Math.hypot(...v),.34,'球体偏移');
  const n=mesh.n.slice(i,i+3);
  check(Math.hypot(...n),1,'法线长度');
  check(n.reduce((d,a,j)=>d+a*v[j],0),.34,'法线没有随工作面旋转');
  assert.equal(mesh.m[i/3],32*103+g3.MAT.metal);
  assert.deepEqual(mesh.c.slice(i,i+3),g3.hex('#ff8833'));
  min=Math.min(min,...v);max=Math.max(max,...v);
}
assert.ok(max>.31 && min<-.31);
assert.equal(mesh.triN,g3.Mesh.prototype.triN);
assert.equal(mesh.tri,g3.Mesh.prototype.tri);
assert.ok(mesh.p.length);
assert.throws(()=>warp(mesh,[0,0,0],1,1,1,()=>{throw Error('cancel');}),/cancel/);
assert.equal(mesh.triN,g3.Mesh.prototype.triN);
console.log(JSON.stringify({passed:true,vertices:mesh.p.length/3,tests:['color','pivot','normal','nested','offset','pick','cleanup']}));
