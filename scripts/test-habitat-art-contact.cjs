// 用游戏实绘顶点检查动物与工坊、路灯、树干的净空。重叠只表示包围盒的交集，需要结合实拍复核。
// node scripts/test-habitat-art-contact.cjs 输出目录 [岛名列表] [summer] [自由活动秒数] [近身绕行秒数] [--rocks]
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),vm=require('node:vm');
const {nature}=require('./test-habitat-art.cjs'),{models}=require('./test-fauna-turns.cjs');
const [out,ids=nature,season='summer',free='45',close='48']=process.argv.slice(2);
assert(out&&+free>=0&&+close>=0);
for(const id of ids.split(','))assert(nature.split(',').includes(id),id);
fs.mkdirSync(out,{recursive:true});
const P=require('./load-landscapes.cjs')(vm.createContext({window:{},Math,performance,console}));
const {SPR,PET3DM}=models(),D=P.DEST,M=P.g3.MAT;
P.SPR=SPR;P.PET3DM=PET3DM;
const {min,max,cos,sin,hypot,floor}=Math;
const rocks=process.argv.includes('--rocks');
const stone=new Set([M.stone,M.rock,M.bark,M.moss,M.snow,M.pice]);
const rounded=q=>Math.round(q*1e4)/1e4;
function bounds(p,from,to){
  let x=Infinity,y=Infinity,z=Infinity,u=-Infinity,v=-Infinity,w=-Infinity;
  for(let i=from;i<to;i+=3){
    x=min(x,p[i]);y=min(y,p[i+1]);z=min(z,p[i+2]);
    u=max(u,p[i]);v=max(v,p[i+1]);w=max(w,p[i+2]);
  }
  return [x,y,z,u,v,w];
}
function distance(a,b){
  const u=max(0,a[0]-b[3],b[0]-a[3]),v=max(0,a[1]-b[4],b[1]-a[4]),z=max(0,a[2]-b[5],b[2]-a[5])*(1.155/2.83);
  return u*u+v*v+z*z;
}
function station(id){
  const staticMesh=D.build(id,{season,snow:season==='winter'}),{m,p,w}=staticMesh;
  const center=D.landmark(id),top=D.surfZ(id,center.u,center.v);
  const animals=D.wildPositions(id).map(a=>({...a,faces:[],closest:null,free:0,close:0,overlap:0}));
  let reach=0,stand=[];
  for(let j=0;j<m.length;j+=3){
    const tag=floor(m[j]/32),mat=m[j]%32;
    if(tag===D.PK.lmk)for(let i=j*3;i<j*3+9;i+=3){
      if(p[i+2]<top+.18||p[i+2]>top+10.5)continue;
      const offset=hypot(p[i]-center.u,p[i+1]-center.v);
      if(offset>reach){reach=offset;stand=[p[i],p[i+1],p[i+2]].map(rounded);}
    }
    if((!tag&&!(rocks&&stone.has(mat)))||w[j]>0||w[j+1]>0||w[j+2]>0||[M.leaf,M.pleaf,M.grass,M.glow,M.water,M.lake].includes(mat))continue;
    const box=bounds(p,j*3,j*3+9);
    if(!tag){
      if(!animals.some(a=>box[0]<=a.u+6&&box[3]>=a.u-6&&box[1]<=a.v+6&&box[4]>=a.v-6))continue;
      // 无拾取号的岩壁和枯干也检查。避开原始地面、雪痕以及贴地碎石本身。
      let high=false;
      for(let k=j*3;k<j*3+9;k+=3)if(p[k+2]-D.surfZ(id,p[k],p[k+1])>.84){high=true;break;}
      if(!high)continue;
    }
    for(const a of animals){
      if(box[0]>a.u+7||box[3]<a.u-7||box[1]>a.v+7||box[4]<a.v-7)continue;
      a.faces.push({tag,box});
    }
  }
  const end=(+free + +close)*4;
  for(let k=0;k<=end;k++){
    const t=k/4,near=t>+free;
    // 绕两只动物各走两圈。内圈触发避让，外圈给它们停下和转身的时间。
    const u=near?(t-free)/close:0,lead=animals[u>.5?1:0],angle=u*Math.PI*8;
    const radius=2.762-2.11*sin(3*angle);
    const player=near?{u:lead.u+radius*cos(angle),v:lead.v+radius*sin(angle)}:{...D.spawn(id)};
    player.z=D.surfZ(id,player.u,player.v);
    let count=0;
    D.dyn(id,{t,season,player,capturePet(mesh,vertices,n,tag){
      // 细部实例也通过这个回调提交。门叶等仍应画入遮挡层，只把本岛居民分入单独检查。
      const pick=floor(tag/32);
      if(!animals.some(a=>a.pk===pick))return false;
      const a=animals[count++],body=bounds(vertices,0,mesh.P.length);
      assert.equal(a.pk,floor(tag/32));
      let closest=Infinity,where;
      for(const q of a.faces){
        const d=distance(body,q.box);
        if(d<closest){closest=d;where=q;}
        if(!d)break;
      }
      if(where&&(!a.closest||closest<a.closest.d))a.closest={d:closest,t,tag:where.tag,box:where.box.map(rounded),body:body.map(rounded)};
      if(!closest)a.overlap++;
      if(near)a.close++;else a.free++;
      return true;
    }});
    assert.equal(count,animals.length,id+' 动物数');
  }
  for(const a of animals){
    a.candidates=a.faces.length;delete a.faces;
    if(a.closest){a.closest.gap=rounded(Math.sqrt(a.closest.d));delete a.closest.d;}
  }
  return {id,season,rocks,reach:rounded(reach),stand,animals};
}
const report=[],bad=[];
for(const id of ids.split(',')){
  const r=station(id);report.push(r);
  fs.writeFileSync(path.join(out,'contact.json'),JSON.stringify(report,null,2));
  console.log(id,r.reach,...r.animals.map(a=>a.species+' '+[a.overlap,a.closest?.gap,a.closest?.tag,a.closest?.t].join('/')));
  if(r.animals.some(a=>a.overlap))bad.push(id);
}
assert.deepEqual(bad,[],'动物外框与建筑、灯或树木的三角面外框相交，需复核 contact.json');
