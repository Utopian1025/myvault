(function worldTime(){
  'use strict';
  const P=window.PP;
  let running=false;
  // 所有地点读同一个时刻。各自把已结算到的时间写进存档，回拨和重入都不从头算。
  // 不依赖镜头、场景或帧数。开档、唤醒、改变天气前要补齐最近的一小段。
  function advance(at=Date.now(),flush=false,cityNow=flush){
    if(running||!P.G?.save||!Number.isFinite(at))return;
    running=true;
    try{
      // 第一次真正开档时居民就开始生活。预览图和地图读取不会启动、刷新或重抽世界。
      if(P.BIOME)P.METRO?.inhabit?.(at);
      // 已有城镇的旧档不会重新建镇。深层在第一次真正推进世界时就从本岛分账，
      // 即使一个小时还没走完，也能照常进入；地图和摄影预览不执行这一步。
      const m=P.G.save.econ?.metro;
      if(P.DEPTH_ECO&&m?.watershed&&m.watershed.sites?.home?.depths?.v!==2&&P.BIOME?.found?.(m))P.save?.soon?.();
      P.ECO?.advance?.(at,flush);
      P.METRO?.advance?.(at,cityNow);
    }finally{running=false;}
  }
  // 长途离开后允许城市把旧货单分批补完。切换气候之前必须按旧条件全部收口。
  function resume(){advance(Date.now(),true,false);}
  function flush(){advance(Date.now(),true);}
  function change(apply){
    flush();
    apply();
    P.env?.invalidate?.();
  }
  P.worldTime={advance,resume,flush,change};
})();
