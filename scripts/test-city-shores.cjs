// 选取传送门前的起点。穿过两座桥、绕开北岸房屋、从池口潜入民居逐层往返都用游戏按键和碰撞。
// 公共建筑及遗物回归另见 test-underwater-city 和 test-city-relics。
'use strict';
async function runCityShores(page){
  return page.evaluate(()=>{
    const {isle:I,FORT:F,CITY:C}=PP,D=I.fpDebug;
    const check=(yes,msg,extra)=>{if(!yes)throw Error(msg+' '+JSON.stringify(extra));};
    Object.assign(PP.G.save.settings,{fpMouse:false,fpSpeed:1,fpFull:true,fpMap:false});
    PP.setView('isle');I.sync();I.fpStart();
    const f=I.fpState(),dt=1/120;
    D.rebuild();
    const stand=(u,v,z)=>{
      Object.assign(f.q,{u,v,z,lv:1});
      Object.assign(f,{air:false,vz:0,swim:false,under:false,auto:null,pose:null,glide:false,
        pitch:0,mx:null,my:null,fade:0,crouch:false,crouchT:false});
      f.keys.clear();
      check(!D.bodyHits(u,v,z,7.8),'起点被占用',f.q);
    };
    let steps=0,land=0,wet=0;
    const go=([x,y,z],swim,name)=>{
      const start=steps;
      for(let i=0;i<1200;i++){
        const {u,v,z:h}=f.q,dx=x-u,dy=y-v,dz=z-h,d=Math.hypot(dx,dy);
        f.keys.clear();
        if(d<.071&&(!swim||Math.abs(dz)<.071&&Math.abs(f.vz)<2.47))return steps-start;
        if(d>=.071){f.yaw=Math.atan2(dy,dx);f.keys.add('f');}
        if(swim)f.keys.add(f.vz<Math.max(-6,Math.min(6,dz*6))?'up':'sink');
        D.tick(dt);steps++;
        const q=f.q;
        if(swim)wet++;
        else land++;
        check(I.fpOn()&&!!f.swim===swim,'意外传送或离开当前介质 '+name,{q,swim:f.swim});
        check(Number.isFinite(q.z)&&(swim||q.z>-.61),'掉出岸面 '+name,q);
        check(!D.bodyHits(q.u,q.v,q.z+(swim?0:1.02),swim?1.3:6.78),'穿进实体 '+name,{q,z:h});
      }
      throw Error(name+' 卡住 '+JSON.stringify({target:[x,y,z],q:f.q,vz:f.vz}));
    };
    // 从传送门前出发，穿过吊桥和池上石桥，到达工坊后再走回传送门。
    const g=F.GATEI,a=C.polar(...g.c)[0];
    const edge=(d,s=0)=>[C.CEN[0]+Math.cos(a)*(g.R0+d)-Math.sin(a)*s,
      C.CEN[1]+Math.sin(a)*(g.R0+d)+Math.cos(a)*s];
    const path=[g.front,edge(-2),...C.SHORE_PATH];
    let checkedWidth=0;
    for(const s of [-.65,0,.65])for(let i=0;i<85;i++){
      const [u,v]=edge(-1.63+i*.095,s),h=D.surf(u,v,1.54).z;
      check(Number.isFinite(h)&&h>-.43&&!D.bodyHits(u,v,h,7.8),'吊桥出现缺口或撞上支架',{s,i,u,v,h});
      checkedWidth++;
    }
    stand(...g.front,D.surf(...g.front,1.54).z);
    for(const p of path.slice(1))go(p,false,'去工坊');
    const outbound=land,workshop={...f.q};
    for(const p of path.slice(0,-1).reverse())go(p,false,'回传送门');
    const shore={outbound,inbound:land-outbound,checkedWidth,workshop,end:{...f.q}};
    check(C.HOUSES.length===5,'民居数量',C.HOUSES.length);
    // 从真实入水点生成连通图。每条边给转向和垂直惯性留量，禁止直接把玩家放进门内。
    D.dive();
    const spawn=[f.q.u,f.q.v,f.q.z],V=I.aquaCollision();
    const n=73,plane=n*n,step=.75,count=plane*30;
    const point=i=>[-3+i%n*step,-3+Math.floor(i/n)%n*step,-25.25+Math.floor(i/plane)*step];
    const offsets=[[0,0]];
    for(let j=0;j<12;j++)offsets.push([.31*Math.cos(j*Math.PI/6),.31*Math.sin(j*Math.PI/6)]);
    const free=([u,v,z])=>{
      if(!C.inBasin(u,v,.665)||z<C.FLOOR+.35||z>C.CEIL-1.65)return false;
      for(const [a,b] of offsets)for(let h=-.15;h<=1.5;h+=.2)if(V.solid(u+a,v+b,z+h))return false;
      return true;
    };
    const distance=(a,b)=>Math.hypot(...a.map((v,k)=>v-b[k]));
    const part=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
    const clear=(a,b)=>{
      const n=Math.max(1,Math.ceil(distance(a,b)/.14));
      for(let j=0;j<=n;j++)if(!free(part(a,b,j/n)))return false;
      return true;
    };
    const cells=new Uint8Array(count),parent=new Int32Array(count).fill(-2),queue=new Int32Array(count);
    let si=-1,best=1.5;
    for(let i=0;i<count;i++){
      const p=point(i);
      if(!free(p))continue;
      cells[i]=1;
      const d=distance(p,spawn);
      if(d<best&&clear(spawn,p)){si=i;best=d;}
    }
    check(si>=0,'池口下潜点不连通',spawn);
    let head=0,tail=1;
    queue[0]=si;parent[si]=-1;
    while(head<tail){
      const i=queue[head++],p=point(i),x=i%n,y=Math.floor(i/n)%n;
      for(const delta of [1,-1,n,-n,plane,-plane]){
        if(delta===1&&x===n-1||delta===-1&&!x||delta===n&&y===n-1||delta===-n&&!y)continue;
        const j=i+delta;
        if(cells[j]&&parent[j]===-2&&free(part(p,point(j),.5))){
          parent[j]=i;queue[tail++]=j;
        }
      }
    }
    const approach=target=>{
      let idx=-1,best=1.3,turn;
      for(let k=0;k<tail;k++){
        const i=queue[k],p=point(i),d=distance(p,target);
        if(d>=best)continue;
        const bend=[p[0],p[1],target[2]];
        if(clear(p,bend)&&clear(bend,target)){best=d;idx=i;turn=bend;}
      }
      check(idx>=0,'池口无法游到民居正门',target);
      const path=[spawn],raw=[];
      for(let j=idx;j!==-1;j=parent[j])raw.push(j);
      raw.reverse();
      for(let i=0;i<raw.length;i++){
        if(!i||i===raw.length-1||2*raw[i]!==raw[i-1]+raw[i+1])path.push(point(raw[i]));
      }
      path.push(turn,target);
      return path;
    };
    const homes=[];
    for(const [i,H] of C.HOUSES.entries()){
      const {door:[a,b,z],hatch:[x,y],u,v,yaw,levels}=H,cs=Math.cos(yaw),sn=Math.sin(yaw);
      const sill=(d,h)=>[a+cs*d,b+sn*d,z+h];
      const start=wet;
      for(const h of [.406,.716])for(let j=0;j<=42;j++){
        const p=sill(1-j*.04,h);
        check(!D.bodyHits(...p),'门楣或门槛太窄',{i,h,j,p});
      }
      // 取两侧有余量的高度。每一层都离开竖井游到房心，再回到竖井。
      const route=[...approach(sill(1.23,.52)),sill(-.728,.52),[u,v,z+.52],[x,y,z+.52]];
      for(const h of levels.slice(1)){
        route.push([x,y,h+.617],[u,v,h+.617]);
        if(h!==levels.at(-1))route.push([x,y,h+.617]);
      }
      if(i)D.dive();
      for(const p of route.slice(1))go(p,true,'民居 '+(i+1)+' 进');
      const top={...f.q};
      for(const p of route.slice(0,-1).reverse())go(p,true,'民居 '+(i+1)+' 出');
      f.keys.clear();f.keys.add('up');f.keys.add('run');
      for(let j=0;j<120;j++)D.tick(1/60);
      f.keys.clear();
      window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyE',key:'e'}));
      check(!f.swim&&!D.bodyHits(f.q.u,f.q.v,f.q.z,7.8),'返航后无法上岸',{i,q:f.q});
      homes.push({i,levels:levels.length,broken:H.broken,waypoints:route.length,ticks:wet-start,top,back:{...f.q}});
    }
    f.keys.clear();
    // 网格测试覆盖了脚趾，场景测试还要确认渲染名额和静态碰撞都允许三只青蛙在原位活动。
    const pads=C.FROG_PADS.map(([u,v])=>({u,v,low:Infinity,high:-Infinity}));
    for(const t of [0,.6,1.2,1.8,2.4,3,3.6,4.2]){
      F.dyn({t,eye:[25,6,3.5],schoolGPU:true});
      const frogs=F.aquaState().poses.filter(p=>p.id==='frog');
      for(const spot of pads){
        const frog=frogs.find(p=>Math.hypot(p.u-spot.u,p.v-spot.v)<.001);
        check(frog&&frog.z>C.WL,'青蛙丢失或被淹没',{spot,t});
        spot.low=Math.min(spot.low,frog.z);
        spot.high=Math.max(spot.high,frog.z);
      }
    }
    check(pads.every(p=>p.high-p.low>.037),'青蛙与莲叶未同向浮动',pads);
    return {shore,homes,steps,land,wet,reachableCells:tail,pads};
  });
}
module.exports={runCityShores};
if(require.main===module)require('./playtest-browser.cjs').runPlaytest(runCityShores,{
  setup:page=>page.addInitScript(()=>{window.requestAnimationFrame=()=>0;})
}).catch(e=>{console.error(e);process.exitCode=1;});
