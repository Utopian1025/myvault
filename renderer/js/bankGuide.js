// 海岛水下寻岸。只给出游动折点，真正划水和最后一步上岸由 island.js 的运动控制器执行。
(function (P) {
  'use strict';

  const dirs = [[1,0],[0,1],[-1,0],[0,-1],[1,1],[-1,1],[-1,-1],[1,-1]];
  const distance = (a,b) => Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
  const towards = (a,b,t) => [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];

  // 堆内允许旧项。取出时和 best 对比，避免遍历队列去改优先级。
  function push(heap,item) {
    let i = heap.length;
    while (i) {
      const j = (i-1)>>1;
      if (heap[j].rank <= item.rank) break;
      heap[i] = heap[j]; i = j;
    }
    heap[i] = item;
  }
  function pop(heap) {
    const first = heap[0], last = heap.pop();
    if (heap.length) {
      let i = 0;
      while (i*2+1 < heap.length) {
        let j = i*2+1;
        if (j+1 < heap.length && heap[j+1].rank < heap[j].rank) j++;
        if (last.rank <= heap[j].rank) break;
        heap[i] = heap[j]; i = j;
      }
      heap[i] = last;
    }
    return first;
  }

  function* plan(origin,S,goal) {
    if (!S || !Number.isFinite(S.waterZ) || !origin || ![origin[0],origin[1],origin[2]].every(Number.isFinite)) return null;
    const start = origin.slice(0,3), top = S.waterZ-.4;
    if (start[2] > top+.001 || start[2] < top-64 || !S.waterAt(start[0],start[1]) || S.bodyHits(...start)) return null;
    const target = goal && Number.isFinite(goal[0]) && Number.isFinite(goal[1]) ? [goal[0],goal[1]] : null;
    const bias = p => target ? .8*Math.hypot(p[0]-target[0],p[1]-target[1]) : 0;
    // 每段都按角色半径穿过的整列体素扫过去。港区还有船体，湿地边界也可能在两格之间。
    // 规划阶段允许粗采，输出的每段还要按小于一次划动的间距复验。
    const moving = p => S.bodyHits(...p) && S.clear(p,p);
    function clear(a,b,step=.065) {
      if (!S.waterAt(b[0],b[1]) || !S.clear(a,b) || S.bodyHits(...b)) return false;
      const n = Math.ceil(distance(a,b)/step);
      for (let j=1;j<n;j++) {
        const p = towards(a,b,j/n);
        if (!S.waterAt(p[0],p[1]) || S.bodyHits(...p)) return false;
      }
      // 船尾是圆角，中心线两次取样都在船外也可能从中间擦过。
      // 在各小段中点左右多留肩宽余量。静态体素已有整列扫描，不因此堵住窄水道。
      if (S.id==='metro' && n && a[2]===b[2]) {
        const scale=.026/distance(a,b), dx=(b[1]-a[1])*scale, dy=(a[0]-b[0])*scale;
        for (let j=0;j<n;j++) {
          const p=towards(a,b,(j+.5)/n);
          if (moving([p[0]+dx,p[1]+dy,p[2]]) || moving([p[0]-dx,p[1]-dy,p[2]])) return false;
        }
      }
      return true;
    }
    function land(a,b) {
      const floor = S.shoreAt(b[0],b[1]);
      if (!Number.isFinite(floor?.z)) return null;
      // 栈道底下也能探到头顶的地板。先验证起身空间，再检查最后一小步，避免穿板登桥。
      const z = Math.max(a[2],floor.z), up = [a[0],a[1],z];
      if (!S.clear(a,up) || !S.clear(up,[b[0],b[1],z])) return null;
      return [b[0],b[1],floor.z];
    }
    function nearEdge(a,b,stride) {
      // a 可游、b 不可游，二分到最后一划能到的真实落脚点。
      let lo = a, hi = b;
      while (distance(lo,hi) > .053) {
        const mid = towards(lo,hi,.5);
        if (clear(lo,mid,stride)) lo = mid; else hi = mid;
      }
      const end = land(lo,hi) || land(lo,lo);
      return end ? {edge:lo,land:end} : null;
    }

    function* finish(node,edge,end) {
      const points = [edge];
      for (let n=node;n;n=n.parent) if (distance(n.p,points[points.length-1]) > 0) points.push(n.p);
      points.reverse();
      // 只在同一层拉直，保留纯升降段。实际逐帧的水平游动与垂直游动互不抄近路。
      const path = [points[0]];
      for (let i=0;i<points.length-1;) {
        const a = points[i];
        let j = i+1;
        if (points[j][2]===a[2]) {
          while (j+1 < points.length && points[j+1][2]===a[2]) j++;
        } else {
          while (j+1 < points.length && points[j+1][0]===a[0] && points[j+1][1]===a[1]) j++;
        }
        while (j>i) {
          yield;
          if (clear(a,points[j])) break;
          j--;
        }
        if (j===i) return null;
        path.push(points[j]); i = j;
      }
      return {path,land:end};
    }

    function* search(step,limit,base=start) {
      // 格点以当前泳姿为原点，首末层精确包含原深度和水面，不把人吸到邻近的体素中心。
      const stride = step>.25 ? .18 : .065;
      // 七处水域实测可达深度至 12.4 格。桥下被封时也留出先下潜再绕开的空间。
      const levels = [top];
      for (let k=1;k<=Math.ceil(Math.max(top-start[2],13)/step);k++) {
        const z = top-k*step;
        if (Math.abs(z-start[2]) > .001) levels.push(z);
      }
      if (start[2]!==top) levels.push(start[2]);
      levels.sort((a,b)=>b-a);
      const heap = [], best = new Map();
      const key = (i,j,h) => i + 1024*(j+1024*h);
      function add(i,j,h,p,parent,cost) {
        // 先争取露出水面。上方有桥板或水面断开时仍可继续搜索下层。
        const rank = cost+bias(p)+(h ? 12+5*(top-p[2]) : 0);
        const n = {i,j,h,p,parent,cost,rank};
        best.set(key(i,j,h),n); push(heap,n);
      }
      add(0,0,levels.indexOf(start[2]),base,base===start ? null : {p:start},distance(start,base));
      while (heap.length && limit-- > 0) {
        const n = pop(heap);
        // 候选岸点也入队。只有它成为最近出口时，才做代价更高的步行连通性验证。
        if (n.land) {
          yield;
          if (S.dry(...n.land)) return yield* finish(n.parent,n.edge,n.land);
          continue;
        }
        const {i,j,h,p,cost} = n;
        if (best.get(key(i,j,h))!==n) continue;
        yield;
        function offer(edge,ground) {
          if (!ground) return;
          push(heap,{edge,land:ground,parent:n,rank:cost+distance(p,edge)+bias(ground)});
        }
        if (!h) offer(p,land(p,p));
        function next(x,y,k) {
          if (k<0 || k>=levels.length || Math.abs(x)>256 || Math.abs(y)>256) return null;
          const old = best.get(key(x,y,k));
          const q = [base[0]+x*step,base[1]+y*step,levels[k]];
          const c = cost + distance(p,q)*(k===h ? 1 : .6);
          if (old && old.cost <= c+1e-8) return null;
          if (clear(p,q,stride)) add(x,y,k,q,n,c);
          else if (!h && !k) return nearEdge(p,q,stride);
          return null;
        }
        if (h>1) next(i,j,0);
        if (h) next(i,j,h-1);
        for (const dir of dirs) {
          const hit = next(i+dir[0],j+dir[1],h);
          if (hit) offer(hit.edge,hit.land);
        }
        next(i,j,h+1);
      }
      return null;
    }

    // 粗网处理常规绕行。头顶被压住或夹在两块礁石间时再细化到一个碰撞格。
    const route = (yield* search(1,3200)) || (yield* search(.25,26000));
    if (route) return route;
    // 起点偏离体素中心时，窄礁缝可能恰好落在两条采样线之间。
    // 最后一轮从最近的格心再探一次。先查这段能否游过，拉直时仍从原始起点验证。
    const center = x => (Math.floor(x*4)+.5)*.25;
    const q = [center(start[0]),center(start[1]),start[2]];
    if (distance(start,q)<1e-8 || !clear(start,q,.065)) return null;
    return yield* search(.25,26000,q);
  }

  P.BANKGUIDE = Object.freeze({plan});
})(window.PP);
