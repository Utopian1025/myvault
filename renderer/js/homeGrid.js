// 城堡的结构层只包含地板、门、墙、楼梯和固定陈设。拖动时只在副本上盖一层家具。
(function(){
  'use strict';
  const P=window.PP;
  const step=.5,origin=-20,width=184,size=width*width;
  const at=i=>origin+i*step;
  // 结构层由 scripts/test-home-grid.cjs --write 使用完整的实际规则生成。每对数字为起点和长度。
  function makeBase(area){
    const g=area.z.map(()=>new Uint8Array(size)),floor=area.petFloor||area.inF;
    for(let lv=0;lv<g.length;lv++)for(let j=0;j<width;j++)for(let i=0;i<width;i++){
      const u=at(i),v=at(j);
      if(floor(lv,u,v)&&floor(lv,u+.45,v)&&floor(lv,u-.45,v)&&floor(lv,u,v+.45)&&floor(lv,u,v-.45)&&
        // 盘梯上的移动单独安排。谷底有真实步道，不能连同上面几层的井口一起裁掉。
        !area.ramps.some(r=>r.spiral?lv!==0&&(u-r.cu)**2+(v-r.cv)**2<(r.r1+.3)**2:
          u>r.u0-.3&&u<r.u1+.3&&v>r.v0-.3&&v<r.v1+.3))g[lv][j*width+i]=1;
    }
    return mask(g,area.obst());
  }
  function mask(g,objects){
    for(const q of objects){
      const a=g[q[0]],circle=q[1]==='c',radius=circle?q[4]+.3:0;
      if(!a)continue;
      const x0=circle?q[2]-radius:q[1]-.45,x1=circle?q[2]+radius:q[3]+.45;
      const y0=circle?q[3]-radius:q[2]-.45,y1=circle?q[3]+radius:q[4]+.45;
      const i0=Math.max(0,Math.floor((x0-origin)/step)),i1=Math.min(width-1,Math.ceil((x1-origin)/step));
      const j0=Math.max(0,Math.floor((y0-origin)/step)),j1=Math.min(width-1,Math.ceil((y1-origin)/step));
      for(let y=j0;y<=j1;y++)for(let x=i0;x<=i1;x++){
        const u=at(x),v=at(y);
        if(circle?Math.hypot(u-q[2],v-q[3])<radius:u>x0&&u<x1&&v>y0&&v<y1)a[y*width+x]=0;
      }
    }
    return g;
  }
  function decode(rows){
    return rows.map(r=>{
      const map=new Uint8Array(size);
      for(let i=0;i<r.length;i+=2)map.fill(1,r[i],r[i]+r[i+1]);
      return map;
    });
  }
  let base;
  function copy(objects){
    if(!base)base=P.walkableRooms?decode(P.walkableRooms):makeBase(P.FORT.AREA);
    return mask(base.map(level=>level.slice()),objects);
  }
  P.HOME_GRID={copy,makeBase,decode,width,step,origin};
})();
