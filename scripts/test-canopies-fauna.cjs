// 用 test-canopies-play 的实拍相机检查动物全身与树木的间距。
// node scripts/test-canopies-fauna.cjs ../Desktopia-evidence/B8grove8-final43/shots.json [forest,meadow,snow,desert]
// 仅作辅助测量。正值能排除相交，0 表示包围盒重叠，是否遮挡仍需看实拍。
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const [file,ids='forest,meadow,snow,desert']=process.argv.slice(2);
const source=JSON.parse(fs.readFileSync(file,'utf8'));
const P=require('./load-landscapes.cjs')(vm.createContext({window:{},Math,performance,console}));
const A=require('./test-fauna-turns.cjs').models(),D=P.DEST;
const {sin,cos,min,max,hypot}=Math,K=2.83/1.155;
const bounds=()=>[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity];
function add(b,x,y,z){
  b[0]=min(b[0],x);b[1]=min(b[1],y);b[2]=min(b[2],z);
  b[3]=max(b[3],x);b[4]=max(b[4],y);b[5]=max(b[5],z);
}
function dist(a,b){
  return hypot(max(0,a[0]-b[3],b[0]-a[3]),max(0,a[1]-b[4],b[1]-a[4]),max(0,a[2]-b[5],b[2]-a[5])/K);
}
for(const id of ids.split(',')){
  const row=source.rows.find(q=>q.id===id),view=row?.shots.spawn;
  assert(view&&!view.third&&Math.abs(view.yaw-D.spawn(id).yaw)<1e-6,id+' 请按实际入岛朝向重拍');
  const all=D.build(id,{season:source.season,snow:source.season==='winter'});
  assert.equal(row.triangles,all.p.length/9,id+' 场景版本不符');
  const roots=D.trees(id).map(([,,sp],i)=>({sp,i,b:bounds(),faces:[]}));
  for(let j=0;j<all.m.length;j+=3){
    const r=roots[Math.floor(all.m[j]/32)-D.PK.tree];
    if(!r)continue;
    const box=bounds();
    for(let q=j*3;q<j*3+9;q+=3)for(const b of [r.b,box])add(b,all.p[q],all.p[q+1],all.p[q+2]);
    r.faces.push(box);
  }
  assert(roots.length&&roots.every(r=>r.faces.length),id+' 未找到树木拾取号');
  const [W,H]=view.size,[x,y,z]=view.eye,{pitch,yaw}=view;
  const c=cos(yaw),s=sin(yaw),cp=cos(pitch),sp=sin(pitch),f=H*.5/Math.tan(view.fov*.5);
  const actors={};
  P.SPR=A.SPR;
  P.PET3DM={put(m,p,u,v,...args){
    const kind=p.d.species,r=actors[kind]||={count:0,origin:[u,v],firstWalk:null,
      idle:Infinity,left:Infinity,right:Infinity,top:Infinity,bottom:Infinity,minimum:{},vertices:0};
    if(r.firstWalk===null&&hypot(u-r.origin[0],v-r.origin[1])>1e-4)r.firstWalk=r.count/4;
    const mesh={m:[],pick:m.pick,capturePet(t,V){
      const b=bounds();
      for(let i=0;i<t.P.length;i+=3){
        const a=V[i],v=V[i+1],h=V[i+2];add(b,a,v,h);
        const dx=a-x,dy=v-y,dz=(h-z)/K,w=dx*c+dy*s,d=w*cp+dz*sp;
        assert(d>0,id+' '+kind+' 在镜头后方');
        const px=W*.5+f*(dy*c-dx*s)/d,py=H*.5-f*(dz*cp-w*sp)/d;
        if(r.firstWalk===null)r.idle=min(r.idle,px,W-px,py,H-py);
        r.left=min(r.left,px);r.right=min(r.right,W-px);r.top=min(r.top,py);r.bottom=min(r.bottom,H-py);
      }
      for(const tree of roots){
        const k=tree.sp,prior=r.minimum[k]?.distance??Infinity;
        let nearest=prior;
        if(dist(b,tree.b)>=nearest)continue;
        for(const face of tree.faces)nearest=min(nearest,dist(b,face));
        if(nearest<prior)r.minimum[k]={distance:nearest,index:tree.i,frame:r.count};
      }
      r.count++;r.vertices+=t.P.length/3;
      return true;
    }};
    A.PET3DM.put(mesh,p,u,v,...args);
  }};
  for(let t=0;t<=22;t+=.25)D.dyn(id,{t});
  console.log(JSON.stringify({id,eye:view.eye,yaw,pitch,size:[W,H],actors}));
  assert.equal(Object.keys(actors).length,2,id+' 需要两只常住动物');
  for(const [kind,r] of Object.entries(actors)){
    assert.equal(r.count,89,id+' '+kind+' 未采满 89 帧');
    assert(r.idle>0&&Number.isFinite(r.idle),id+' '+kind+' 停留时身体被裁切');
    if(id==='desert')for(const k of ['cactus','palm']){
      assert(r.minimum[k]?.distance>0,id+' '+kind+' 靠近 '+k+' 需排查');
    }
  }
}
