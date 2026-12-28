// 观察完整的游戏帧间隔。只改变 3D 像素密度，画布上的地图、字幕、菜单和鼠标坐标不缩放。
(function(){
  'use strict';
  const steps=[1,.9,.81,.73,.66];
  function density(w,h,dpr,tier,adaptive=true){
    const area=Math.max(1,w*h);
    // 精细和自适应均保留四倍多重采样。小窗可以超采样，大屏默认从 1440p 试跑。
    const full=Math.min(2,Math.max(1.5,dpr||1),Math.max(1,Math.sqrt(2020000/area)));
    if(!adaptive)return full;
    const top=Math.min(full,Math.sqrt(3686400/area));
    const low=Math.min(top,Math.max(top*.66,Math.min(.82,Math.sqrt(1210000/area))));
    return Math.max(low,top*steps[Math.min(steps.length-1,Math.max(0,tier|0))]);
  }
  function create(){
    let mode,last=0,tier=0,elapsed=0,count=0,long=0,bad=0,good=0,since=0,retry=0;
    let trials=0,probing=false;
    const reset=()=>{elapsed=count=long=0;};
    return {
      get tier(){return tier;},
      get changes(){return trials;},
      // 切场、查看地图、后台、窗口拖动都不能用来估计转动镜头时的负载。
      sample(now,tag,paused=false,hz=30){
        if(tag!==mode){
          mode=tag;since=last=now;bad=good=tier=retry=0;probing=false;reset();return 0;
        }
        const dt=now-last;last=now;
        if(paused||dt<3||dt>240){
          bad=good=0;reset();return tier;
        }
        if(now-since<760)return tier;
        const goal=1000/hz;
        elapsed+=Math.min(dt,goal*3);
        count++;
        if(dt>goal*1.35)long++;
        if(elapsed<835||count<11)return tier;
        const ratio=elapsed/(count*goal);
        const strained=ratio>1.145&&long/count>.19;
        const steady=ratio<1.026&&long/count<.077;
        bad=strained?bad+1:0;
        good=steady?good+1:0;
        reset();
        let next=tier;
        if(bad>=2&&tier<steps.length-1)next++;
        // 连续约八秒平稳才试探一档更高精度。试探后再次变慢则延长稳定窗口。
        if(good>=9+retry*6&&tier>0)next--;
        if(next!==tier){
          // 只有刚尝试升档便掉帧才延长下次等待。其他场景的历史、初次寻找
          // 合适分辨率时的连续降档，都不能误算成升档失败。
          if(probing&&next>tier&&now-since<5700)retry=Math.min(4,retry+1);
          else if((probing&&next<tier)||now-since>35000)retry=Math.max(0,retry-1);
          probing=next<tier;
          tier=next;trials++;bad=good=0;since=now;
        }
        return tier;
      }
    };
  }
  window.PP.PACE={density,create};
})();
