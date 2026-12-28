// 隔离选饵回归。收到真实落漂点后才搜索抽签区间。体长、水深、库存和收竿仍走正式逻辑。
module.exports=async function seedWaterFish(page,scene,species='caver'){
  return page.evaluate(({scene,species})=>{
    const D=PP.FISHDEX,kind=PP.ANGLING.kindOf(scene),draw=D.rollBait;
    if(!D.lives(D.BY[species],kind))throw Error('鱼种与水域不符 '+[scene,kind,species]);
    const probe=window.qaBaitSample={scene,kind,species};
    D.rollBait=(...args)=>{
      D.rollBait=draw;
      const [bait,water,place,,cast]=args;
      if(bait!=='blood'||water!==kind||place!==scene)throw Error('饵或水域不符 '+[bait,water,place]);
      if(!Number.isFinite(cast?.u+cast?.v))throw Error('缺少真实落漂坐标');
      const here=PP.FISHERY.place(scene,cast);
      if(!PP.FISHERY.room(here,D.BY[species]))throw Error('实际钓点不支持 '+species+' '+JSON.stringify(here));
      const random=Math.random;
      try{
        for(let i=0;i<1024;i++){
          const sample=(i+.5)/1024;
          Math.random=()=>sample;
          const f=draw(...args);
          if(f?.id!==species)continue;
          Object.assign(probe,{sample,u:cast.u,v:cast.v,depth:here.depth});
          return f;
        }
      }finally{Math.random=random;}
      throw Error('真实鱼群中没有 '+species+' '+scene);
    };
    return probe;
  },{scene,species});
};
