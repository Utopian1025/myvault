// 港镇外景的静态网格、玩家碰撞与自由环看机位。只在测试上下文里导出内部函数。
// 跟实机一样从渲染三角面烘焙体素，然后以正式地形与就近支承取得站立面。
'use strict';
module.exports=function port(winter=false){
  const {P,load,context}=require('./isolated-castle.cjs')();
  require('./load-landscapes.cjs')(context);
  for(const n of ['coffee3d','fishdex','aqua3d','angling','airways','mooring'])load('js/'+n);
  load('art/walkableRooms');load('js/homeGrid');load('js/homePets');
  const body=require('./shared-pose-fixture.cjs')();
  P.PROTAGONIST=body.A;
  load('js/island',s=>s.replace('  function voxels() {','  function voxels() { if(vox)return vox;')
    .replace('  PP.isle = {',`  PP.qaPort={
      start(id,m){
        S().dest=id;
        const b=voxStart(m,id);
        fillVox(b,null);
        vox=b.V;navC=null;navB=null;fp={q:{lv:1},keys:new Set(),p:null};
        return nav();
      },
      navFree,navPath,navLos,navH,blocked,surf,bodyHits,fpCam1,
      get fp(){return fp;},
      get settings(){return S();}
    };
    PP.isle = {`));
  const world='metro',T=P.qaPort,A=P.AIRWAYS,C=P.COVE,D=P.DEST,U=P.METRO3D;
  const opts={season:winter?'winter':'summer',snow:winter,furn:[],finishes:{},deco:[]},m=D.build(world,opts);
  const s=A.get(world),b=s.berth,K=A.K,way=P.MOORING.walkway(s);
  T.start(world,m);T.fp.p=body.pet('cat');
  return {P,body,T,A,C,D,U,s,b,K,way,m,opts};
};
