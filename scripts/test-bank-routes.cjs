// node scripts/test-bank-routes.cjs [summer,winter]
// 沿正式地图用同一套碰撞和水域判定遍历。实地移动与按 L 使用 test-bank-walk.cjs。
'use strict';
const assert=require('node:assert/strict');
const {P,econ,load,context}=require('./isolated-castle.cjs')(),F=P.FORT;
require('./load-landscapes.cjs')(context);
for(const n of ['coffee3d','basinSurvey','fisheries','fishdex','aqua3d','angling'])load('js/'+n);
const actor=require('./shared-pose-fixture.cjs')();P.PROTAGONIST=actor.A;
load('art/walkableRooms');load('js/homeGrid');
load('js/island',src=>src.replace('  function voxels() {','  function voxels() { if(vox)return vox;').replace('  PP.isle = {', '  PP.footQA={start(id,m){S().dest=id;const b=voxStart(m,id);fillVox(b,null);vox=b.V;navC=null;navB=null;fp={q:{lv:1},keys:new Set(),p:{d:{species:"cat"}}};return nav();},navFree,navPath,navLos,navH,gu,gi,GN,clearCast,openWater,surf,blocked,waterAt,get fp(){return fp}}; PP.isle = {'));
const D=P.DEST,T=P.footQA;

let count=0,legs=0,casts=0;
const names=new Set();
for(const season of (process.argv[2]||'summer,winter').split(',')){
  const o={season,snow:season==='winter',furn:[],finishes:{},deco:[]};
  for(const id of [null,...D.LIST]){
    const isHome=!id,b=id?D.B[id]:{wl:F.LAKE.z},s=id||'home',z=b.wl,ice=!!b.ice;
    const markers=P.ANGLING.bankList(id);
    if(z==null){assert.equal(markers.length,0,s+' has no open water');continue;}
    assert.ok(markers.length>0&&P.ANGLING.kindOf(s),s+' no shore');
    T.start(id,id?D.build(id,o):F.build(o));
    const sp=id?D.spawn(id):{u:F.GATEI.front[0],v:F.GATEI.front[1]};
    let cur=[sp.u,sp.v];
    for(const a of markers){
      const {name,u,v}=a;
      assert(!names.has(season+'/'+name),'duplicate shoreline '+name);
      names.add(season+'/'+name);
      const t=a.stand||[u,v];
      const path=T.navPath(1,cur,t),end=path?.at(-1)||[NaN,NaN];
      const q=T.fp.q={u:t[0],v:t[1],z:T.navH(1,...t),lv:1};
      assert.ok(T.navFree(1,...t)&&Math.hypot(end[0]-t[0],end[1]-t[1])<.52,s+'/'+name+' path '+JSON.stringify({t,end,q}));
      assert.ok(!T.blocked(t[0],t[1],q.z,7.8),name+' standing height');
      const cast=(x,y)=>T.openWater(s,x,y,z,ice,ice?.49:.32)&&T.clearCast(x,y,z,ice);
      if(isHome)assert.ok(!cast(25.35,4.29),'池桥底下不能当作钓位');
      if(a.aim){
        const [x,y]=a.aim;
        assert.ok(cast(x,y),s+'/'+name+' aim blocked');
        casts++;
      }
      const angle=a.yaw;
      assert.ok([4.5,3.7,5.5,2.6,6.5,2,7.8,8.8,1.4,10.1,11.3].some(d=>cast(q.u+d*Math.cos(angle),q.v+d*Math.sin(angle))),name+' no cast along facing direction');
      cur=t;count++;legs+=path.length;
    }
  }
  console.log(season,count+' 累计岸位，'+legs+' 导航折点，'+casts+' 指定落点');
}
