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
