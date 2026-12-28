// node scripts/test-ravine-foot.cjs DIR [--winter]
// 从同一个实景网格分别检查修补前后。只在隔离的 VM 中暂存一层榆木护口，不改实际寻路。
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {P,load,econ}=require('./isolated-castle.cjs')(),G=P.g3,R=P.RAVINE;
const {cos,sin,hypot,max,min,abs,PI}=Math,dir=process.argv[2];
assert(dir);fs.mkdirSync(dir,{recursive:true});
const winter=process.argv.includes('--winter'),season=winter?'winter':'summer';
const out={season,issues:[]},pass=(ok,k,detail)=>{if(!ok)out.issues.push([k,detail]);};
load('js/coffee3d');
load('js/fort',src=>src.replace('if(lv===1)galleryFoot(m,R0,z);',
  'if(lv===1){PP.lip=new PP.g3.Mesh();PP.lip.pk(m.pick);PP.lip.sway=m.sway;galleryFoot(PP.lip,R0,z);}'));
const F=P.FORT;
P.PROTAGONIST=require('./shared-pose-fixture.cjs')().A;
load('js/homePets');
load('art/walkableRooms');load('js/homeGrid');
load('js/island',src=>{
  const at=src.indexOf('    const dst=destId(),roomHere='),end=src.indexOf('\n',src.indexOf('    const here=dst?',at));
  const title=src.slice(at,end);
  assert(at>0&&title.includes('F.precinct('),'小地图题签入口');
  return src.replace('  function voxels() {','  function voxels() { if(vox)return vox;')
    .replace('  PP.isle = {',`  PP.edgeQA={
      name(q,air,fallZ){fp={q,air,fallZ};${title}
        return here;},
      start(mesh){
        S().dest=null;
        const b=voxStart(mesh,null);fillVox(b,null);vox=b.V;
        fp={q:{u:25,v:49.5,z:0,lv:1},keys:new Set(),p:{d:{species:'cat'}}};
        return nav();
      },
      apply(mesh){fillVox({m:mesh,t:0,V:vox},null);navB=navC=null;return nav();},
      view(q,yaw,pitch,k,manual,follow=false){
        S().fpDist=k;S().worldHigh=false;
        const eye=[q.u+.468*Math.cos(yaw)+.036*Math.sin(yaw),q.v+.468*Math.sin(yaw)-.036*Math.cos(yaw),q.z+5.47];
        if(follow)Object.assign(fp,{q,yaw,pitch,last:fp.last+1000/30});
        else fp={q,yaw,pitch,last:740,keys:new Set(),camD:k,orbit:manual?{yaw,pitch}:null,p:{d:{species:'cat'}}};
        const c=fpCam1({eye,yaw,pitch});
        if(!k&&c.eye.some((x,i)=>x!==eye[i]))throw Error('第一视角移离眼位');
        return [c.third,...c.eye,bodyHits(c.eye[0],c.eye[1],c.eye[2]-.113,.236)];
      },
      get fp(){return fp;},
      surf,blocked,fpStepTo,fpPlan,roomFloor,lvAt,BODYH,
    }; PP.isle = {`);
});
const T=P.edgeQA;
assert(T);
const here=(u,v,z,lv=0,fall)=>T.name({u,v,z,lv},fall!=null,fall);
const labels=[
  ['听风岩',22.4186303814,23.8640463653,-5.25],
  ['听风岩',22.4186303814,23.8640463653,-.59,1,-5.25],
  ['滴露台',25.5497296855,23.8768939404,-17.75],
  ['滴露台',25.5497296855,23.8768939404,-13.48,0,-17.75],
  ['沿崖石阶',16.969945,24.138928,-5],['沿崖石阶',31.044819,23.925915,-17.75],
  ['沿崖石阶',33.67,24,-18],['采露人小屋',38.93,23.28,-17.75],
  ['西壁隘口',13.08,24.01,-33.25],['萤石泉',20.751,24.707,-33.25],
  ['崖顶环廊',24,33.6,.25,1],['南坡林道',24.71,31.31,-23],
  ['餐厅',39.9,24,.25,1]
];
for(const [name,...args] of labels)assert.equal(here(...args),name,String(args));
let pairs=0;
for(const x of R.outcrops){
  for(let i=-36;i<=36;i++)for(let j=-36;j<=36;j++){
    const u=24+.125*i,v=24+.125*j,h=F.AREA.floor0(u,v);
    if(h==null||!R.outcrop(u,v,x.z,0)||hypot(u-24,v-24)>4.32)continue;
    assert.equal(here(u,v,x.z+.25),x.nm);
    assert.equal(here(u,v,h+.25),'萤石泉');
    pairs++;
  }
}
assert(pairs>500);
out.labels=labels.length;out.pairs=pairs;
const mesh=F.build({season,snow:winter,furn:econ.layout,deco:[],finishes:{}});
const lip=P.lip;
assert(lip&&lip.p.length>0);
out.triangles=lip.p.length/9;
const map=T.start(mesh);


function cameraRun(){
  const cams=[];
  const sample=(u,v,z,yaw,manual)=>{
    const q={u,v,z,lv:T.lvAt(z)};
    for(const pitch of [-.67,-.12,.437]){
      for(const dist of [0,4.82,7])cams.push([u,v,z,yaw,manual,pitch,dist,...T.view(q,yaw,pitch,dist,manual)]);
    }
  };
  for(const [u,v,z] of [labels[0].slice(1),labels[2].slice(1)]){
    for(let i=0;i<36;i++)for(const manual of [true,false])sample(u,v,z,i*PI/18,manual);
  }
  for(const r of F.RAMPS)for(let i=0;i<=50;i++){
    const t=i/50,h=F.Z[r.a]*(1-t)+F.Z[r.b]*t,a=r.ang0+t*(r.ang1-r.ang0);
    const x=r.cu+r.mid*cos(a),y=r.cv+r.mid*sin(a),g=T.surf(x,y,h+1.6);
    for(const d of [-1,1])sample(x,y,g.z,a+d*PI*.5,false);
  }
  return cams;
}

function follow(noEase=false){
  const routes=[];
  for(const r of F.RAMPS)for(const direction of [-1,1]){
    const route=[];
    for(let i=0;i<=210;i++){
      const t=direction>0?i/210:1-i/210,h=F.Z[r.a]*(1-t)+F.Z[r.b]*t,a=r.ang0+t*(r.ang1-r.ang0);
      const u=r.cu+r.mid*cos(a),v=r.cv+r.mid*sin(a),g=T.surf(u,v,h+1.6);
      const q={u,v,z:g.z,lv:T.lvAt(g.z)};
      if(noEase&&i)T.fp.stairCam=null;
      route.push(T.view(q,a-direction*PI*.5,-.12,7,false,i!==0));
    }
    routes.push(route);
  }
  return routes;
}


function tour(){
  const data={stairs:[],paths:[],stepCount:0};
  const travel=(a,b,start,end)=>{
    const f=T.fp;
    f.q={u:start[0],v:start[1],z:T.surf(...start,F.Z[a]+1).z,lv:a};
    f.air=false;
    const path=T.fpPlan(f.q,...end,b);
    const flags=[];
    for(const p of path||[]){
      const q=f.q,x=q.u,y=q.v,n=Math.ceil(hypot(p.u-x,p.v-y)/.087);
      for(let i=1;i<=n;i++){
        const u=x+(p.u-x)*i/n,v=y+(p.v-y)*i/n,z=q.z;
        if(!T.fpStepTo(u,v)||f.air||abs(q.z-z)>1.75){
          flags.push({u,v,z,p:[p.u,p.v],start:[x,y]});
          return {a,b,n:path.length,flags};
        }
        data.stepCount++;
      }
    }
    return {a,b,n:path?.length,miss:hypot(f.q.u-end[0],f.q.v-end[1]),floor:f.q.lv};
  };
  for(const r of F.RAMPS)data.stairs.push(travel(r.a,r.b,r.doorA,r.doorB),travel(r.b,r.a,r.doorB,r.doorA));
  const home={u:25,v:49.5,z:.25,lv:1};
  for(const rm of F.ROOMS){
    const lv=rm.lv;
    if(lv===0)continue;
    const [x,y,u,v]=F.bbox(rm),p=T.roomFloor(lv,(x+u)/2,(y+v)/2,rm.id);
    const route=p&&T.fpPlan(home,...p,lv);
    const q=route?.at(-1);
    const hit=q&&F.roomAt(q.u,q.v,lv)?.id;
    data.paths.push([rm.id,route?.length,hit]);
  }
  return data;
}
function sweep(){
  const rows=[];
  for(const r of F.RAMPS){
    const climb=F.Z[r.b]-F.Z[r.a];
    for(let j=0;j<=750;j++){
      const t=j/750,h=F.Z[r.a]+t*climb,a=r.ang0+t*(r.ang1-r.ang0);
      for(let w=-9;w<=9;w++){
        const d=r.mid+w*.103,x=r.cu+cos(a)*d,y=r.cv+sin(a)*d,g=T.surf(x,y,h+1.51);
        if(abs(g.z-h)>1.76||T.blocked(x,y,g.z,T.BODYH))continue;
        rows.push([x,y,h,g.z]);
      }
    }
  }
  return rows;
}
const before=tour(),stood=sweep(),oldEyes=cameraRun(),oldRoutes=follow();
out.before=before;
const faceMap=T.apply(lip),after=tour(),newEyes=cameraRun(),newRoutes=follow();
out.after=after;out.stood=stood.length;
let lost=0,changed=0;
for(const [x,y,h,z] of stood){
  const g=T.surf(x,y,h+1.51);
  if(g.z!==z)changed++;
  if(T.blocked(x,y,g.z,T.BODYH))lost++;
}
out.lost=lost;out.changed=changed;
let grid=0,height=0;
for(let i=0;i<faceMap.g.length;i++)for(let j=0;j<faceMap.g[i].length;j++){
  if(faceMap.g[i][j]!==map.g[i][j])grid++;
  if(!Object.is(faceMap.h[i][j],map.h[i][j]))height++;
}
out.grid=grid;out.height=height;


const mismatch=[],hit=[];
for(let i=0;i<newEyes.length;i++){
  const q=oldEyes[i],p=newEyes[i];
  if(!p.slice(0,4).concat(p.slice(5,-1)).every(Number.isFinite))throw Error('机位坐标异常 '+p);
  if(!q.at(-1)&&p.at(-1))hit.push(p);
  if(q.slice(7).some((x,j)=>x!==p[j+7]))mismatch.push([q,p.slice(7)]);
}
const difference=([o,n])=>hypot(o[8]-n[1],o[9]-n[2],(o[10]-n[3])*1.155/2.83);
mismatch.sort((a,b)=>difference(b)-difference(a));
const forced=mismatch.filter(([o,n])=>o[7]>.25&&n[0]<.25).length;
out.lens={maxDelta:mismatch.length?difference(mismatch[0]):0,forced,count:oldEyes.length,hit:hit.length,previous:oldEyes.filter(q=>q.at(-1)).length,changed:mismatch.length,examples:mismatch.slice(0,3)};

const diff=(q,p)=>hypot(q[1]-p[1],q[2]-p[2],(q[3]-p[3])*1.155/2.83);
const motion=(a,b)=>{
  const peak=[],more=[],hits=[];
  let n=0,changes=0;
  for(let i=0;i<a.length;i++)for(let j=0;j<a[i].length;j++){
    n++;
    const q=a[i][j],p=b[i][j];
    if(diff(q,p)>.0001)changes++;
    if(!q[4]&&p[4]||q[0]>.25&&p[0]<.25)hits.push([i,j,q,p]);
    if(!j)continue;
    const x=diff(p,b[i][j-1]),y=diff(q,a[i][j-1]);
    if(!peak.length||x>peak[0])peak.splice(0,3,x,i,j);
    if(!more.length||x-y>more[0])more.splice(0,5,x-y,i,j,x,y);
  }
  return {n,changes,peak,more,hits:hits.length,examples:hits.slice(0,3)};
};
out.motion=motion(oldRoutes,newRoutes);
pass(!out.motion.hits,'连续跟随时眼位受阻',out.motion);
// 用相同的楼梯、转向和机臂，只去掉上一帧台阶缓动，避免用不同几何替代前后对照。
const raw=follow(true);
function steps(routes){
  const distances=[];
  for(const run of routes)for(let i=1;i<run.length;i++)distances.push(diff(run[i-1],run[i]));
  const turn=routes[1],local=diff(turn[140],turn[141]);
  distances.sort((a,b)=>a-b);
  const n=distances.length;
  return {n,meanSquare:distances.reduce((a,x)=>a+x*x,0)/n,p95:distances[Math.floor(.95*n)],peak:distances[n-1],local};
}
const ease=out.ease={bare:steps(raw),smooth:steps(newRoutes),hits:motion(raw,newRoutes).hits};
pass(!ease.hits&&ease.smooth.peak<=ease.bare.peak+.001&&ease.smooth.p95<ease.bare.p95&&
  ease.smooth.meanSquare<ease.bare.meanSquare&&ease.smooth.local<ease.bare.local,'连续跟随的阶差或净空未改善',ease);


function seam(){
  // 检查原木板内侧逐缝贴合，顶点必须是真正提交到全场网格的边缘。下方伸进岩壁。
  const top=new Set(),grid=(u,v)=>[u.toFixed(7),v.toFixed(7)].join('/');
  const r=R.edge;
  for(let i=0;i<mesh.p.length;i+=3){
    if(mesh.p[i+2]===0&&abs(hypot(mesh.p[i]-24,mesh.p[i+1]-24)-r)<1e-6)top.add(grid(mesh.p[i],mesh.p[i+1]));
  }
  const p=lip.p,edges=new Set(),faces=[];
  for(let i=0;i<p.length;i+=3){
    pass(lip.w[i/3]===0&&(lip.m[i/3]>>5)===0,'占用深度排序或拾取编号',i);
    if(!p[i+2]){
      const key=grid(p[i],p[i+1]);
      pass(top.has(key),'上口偏离踏板',key);
      edges.add(key);
    }
  }
  assert.equal(edges.size,192,'踏板端点数量');
  const sections=G.MAT;
  for(let i=0;i<p.length;i+=9){
    const x=p[i],y=p[i+1],z=p[i+2],ax=p[i+3]-x,ay=p[i+4]-y,az=p[i+5]-z,
      bx=p[i+6]-x,by=p[i+7]-y,bz=p[i+8]-z;
    const n=ay*bz-az*by,l=az*bx-ax*bz,h=ax*by-ay*bx;
    pass(n*(24-x)+l*(24-y)>1e-8,'封边法线未朝井内',i);
    faces.push({x,y,z,ax,ay,az,bx,by,bz,mat:lip.m[i/3]&31});
  }
  const cast=([X,Y,Z],[dx,dy,dz])=>{
    let first=Infinity,mat;
    for(const {x,y,z,ax,ay,az,bx,by,bz,mat:id} of faces){
      const gx=dy*bz-dz*by,gy=dz*bx-dx*bz,gz=dx*by-dy*bx;
      const d=ax*gx+ay*gy+az*gz;
      if(abs(d)<1e-12)continue;
      const cx=X-x,cy=Y-y,cz=Z-z,u=(cx*gx+cy*gy+cz*gz)/d;
      if(u< -1e-7||u>1.0000001)continue;
      const fx=cy*az-cz*ay,fy=cz*ax-cx*az,fz=cx*ay-cy*ax,v=(dx*fx+dy*fy+dz*fz)/d;
      if(v< -1e-7||v+u>1.0000001)continue;
      const t=(bx*fx+by*fy+bz*fz)/d;
      if(t>0&&t<first){first=t;mat=id;}
    }
    return [first,mat];
  };
  const rock=P.RAVINE_ART.earth(new G.Mesh()),base=rock[0].at(-1)[2];
  assert(rock.every(k=>k.at(-1)[2]===base));
  let lo=Infinity,hi=0,n=0,open=0,overlap=Infinity;
  for(let k=0;k<96*9;k++){
    const a=2*PI*k/(96*9),d=[cos(a),sin(a),0];
    for(const z of [-.0001,-.036,-.078,-.136,-.187,-.32,-.421,-.62,-.706,-.758,-.796,-.838,-.984,-1.06,-1.19,base]){
      const [hit]=cast([24,24,z],d);n++;if(!isFinite(hit))open++;
      lo=min(lo,hit);hi=max(hi,hit);
    }
    // 立面根部略压入实际石床。只在背面接合，投影不得平行地留出窄窄一线天光。
    const [join]=cast([24,24,base-.117],d);
    const j=Math.floor(k*rock.length/(96*9)),A=rock[j],B=rock[(j+1)%rock.length];
    const along=(row)=>{const [x,y,z]=row.at(-2);return hypot(x-24,y-24)-r;};
    const over=r+max(along(A),along(B))*.117/min(base-A.at(-2)[2],base-B.at(-2)[2]);
    pass(isFinite(join)&&join>over,'岩根接缝悬空',[k,join,over]);
    overlap=min(overlap,join-over);
  }
  pass(!open&&lo>r-.04&&hi<=r+.0001,'内缘有漏口或探入梯宽',[lo,hi,open]);
  // 复用实拍 03-wind 的眼位与倾角。只遮以前看见餐厅地基的窄带，不挡实际山谷屋面和楼上木梯。
  const eye=[22.8937708083141,23.81380113606887,.22067483384140552];
  const yaw=-.011072242722482365,pitch=-.12,scale=2*Math.tan(39*PI/180)/652;
  const screen=(x,y)=>{
    const a=(x-552)*scale,b=(326-y)*scale,c=cos(pitch)-b*sin(pitch),d=sin(pitch)+b*cos(pitch);
    return cast(eye,[c*cos(yaw)-a*sin(yaw),c*sin(yaw)+a*cos(yaw),d*2.83/1.155]);
  };
  const rays=[];
  for(const y of [39,150,271,281,283,291,295,297,301,303,305,350,380,444]){
    const [d,mat]=screen(552,y);
    const hit=y>=283&&y<=303;
    pass(hit?isFinite(d)&&d<9.42:!isFinite(d),'实际观察位置遮挡或漏光',[y,d]);
    rays.push([y,d,Object.keys(sections).find(k=>sections[k]===mat)]);
  }
  return {top:edges.size,lo,hi,n,open,overlap,rays};
}
out.seam=seam();

pass(lost===0&&changed===0&&grid===0&&height===0,'踏板或通路改变',[lost,changed,grid,height]);
pass(stood.length>18000&&after.stepCount>1800,'试走采样稀疏',stood.length);
for(const step of after.stairs)pass(step.miss===0&&step.floor===step.b,'螺梯未通行',step);
for(const [id,n,target] of after.paths)pass(n&&id===target,'房间失联',[id,target]);
pass(JSON.stringify(before)===JSON.stringify(after),'导航或站位结果不同',after);
pass(!hit.length&&!forced,'视线入墙或被迫第一人称',out.lens);
const file=path.join(dir,'foot-'+season+'.json');
fs.writeFileSync(file,JSON.stringify(out,null,2));
console.log(JSON.stringify({...out,before:undefined,after:undefined,issues:out.issues.slice(0,3)}));
assert(!out.issues.length,'查看 '+file);
