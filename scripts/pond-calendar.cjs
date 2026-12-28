// scripts/test-castle-builder.cjs summer --calendar [--far-gate]
// 在该脚本已经逐体素比过的城堡里推动系统时间。模拟浏览器的 Blob/Worker 外壳，
// 实际消息、数组转移、碰撞网格、生态、鱼种、F.dyn、栖地求解均走游戏原码。
'use strict';
const assert=require('node:assert/strict');
const {Worker}=require('node:worker_threads');
module.exports=async function calendar({window:w,context,load,grid,model,prep,source,season}){
  const P=w.PP,F=P.FORT,B=P.GATE_BUILDER,C=P.CITY,e=P.econ.E();
  const blobs=new Set(),jobs=[],reports=[],active=new Set(),oldBytes=grid.g.byteLength;
  let now=new Date(2028,season==='winter'?0:6,18,0,0,0).getTime();
  class Clock extends Date{
    constructor(...args){super(...(args.length?args:[now]));}
    static now(){return now;}
  }
  class LocalWorker{
    constructor(url){
      assert(blobs.has(url));
      assert.equal(url.script,source);
      this.thread=new Worker(prep+url.script,{eval:true});
      active.add(this.thread);
    }
    postMessage(message,buffers){
      assert(message.pondOnly&&!message.grid.dest);
      assert.equal(buffers.length,1);assert(buffers[0]!==grid.g.buffer);
      const result=new Promise((resolve,reject)=>{
        this.thread.once('error',reject);
        this.thread.once('message',data=>data.error?reject(Error(data.error)):resolve(data));
      });
      const {input,grid:slice}=message;
      this.thread.postMessage(message,buffers);
      assert.equal(slice.g.byteLength,0);assert.equal(grid.g.byteLength,oldBytes);
      jobs.push({worker:this,input,result});
    }
    terminate(){active.delete(this.thread);this.thread.terminate();}
  }
  // 避免测试触发图鉴界面初始化。这里不改项目的日历与生态配置。
  context.setTimeout=()=>{};
  load('js/ecology');
  const overrides={Date:Clock,Worker:LocalWorker,Blob:class{constructor(parts){this.script=parts.join('');}},
    URL:{createObjectURL:b=>{blobs.add(b);return b;},revokeObjectURL:b=>{assert(blobs.delete(b));}}};
  Object.assign(context,overrides,{setTimeout,clearTimeout});Object.assign(w,overrides);
  e.eco=P.ECO.st();e.eco.rs=27182;
  const seasonNow=()=>P.ECO.seasonOf(new Clock().getMonth());
  let rain=0;
  P.env={at:()=>({fx:{rain},season:seasonNow()})};
  const {u0,u1,v0,v1}=C.POND,eye=[(u0+u1)/2,(v0+v1)/2,6];
  let version=grid;
  const collision=()=>({version,cell:model.VX,height:model.VZ,
    solid(){throw Error('已预热的鱼群不应在主线程重新读网格');}});
  P.isle={aquaCollision:collision};
  const opt=()=>({season:seasonNow(),snow:seasonNow()==='winter'});
  const draw=(distance=0)=>{
    const m=F.dyn({...opt(),eye:[eye[0]+distance,eye[1],eye[2]],t:7,schoolGPU:true});
    const {poses,...state}=F.aquaState();
    assert(state.ready&&state.habitats>26&&poses.length>0&&m.school?.length===poses.length);
    if(distance===0){
      assert.equal(poses.some(p=>p.id==='frog'),seasonNow()!=='winter','换季第一帧蛙的冬眠状态错误');
      assert.equal(poses.some(p=>p.id==='tadpole'),['spring','summer'].includes(seasonNow()),'换季第一帧蝌蚪的出没错误');
    }
    return {...state,poses:poses.length,roster:poses.map(p=>p.id).join(',')};
  };
  const saved=[],retain=F.retainHabitats;
  F.retainHabitats=(v,data)=>{saved.push({v,data});return retain(v,data);};
  async function complete(job){
    const data=await job.result;
    assert.equal(data.aquatic.key,job.input.key);
    assert(data.aquatic.paths.length>26);
    assert.equal(typeof job.worker.onmessage,'function');
    job.worker.onmessage({data});
    assert.equal(saved.at(-1).data,data.aquatic);
    job.reply=data.aquatic;
  }
  try{
    const initial=F.waterStock(opt()),base=B.planPond(grid,initial,model.VX,model.VZ);
    F.retainHabitats(grid,base);B.primePond(grid,opt(),model);
    assert.equal(jobs.length,0);
    const baseline=draw();
    let key=initial.key;
    async function expect(label,expectedPhase,change,time=null){
      if(time!=null)now=time;
      const n=jobs.length;
      const phase=P.FISHDEX.phase(),input=F.waterStock(opt());
      assert.equal(phase,expectedPhase,label);
      assert.equal(key!==input.key,change,label+' 鱼群名录变化不符');
      assert(input.live.every(id=>['medaka','goldfish','koi','crucian','bitterling','minnow','loach'].includes(id)),'出现非本地种');
      assert.equal(input.live.includes('minnow'),phase==='day');
      // 通用鱼谱与树根泉池的种群不同，不能把秋冬的虹鳟、春天的樱花鱼带进泉口。
      // 保留两种鱼的季节断言，再核对通用名录、本站可钓物和本帧水族名录。
      const fish=(...args)=>Array.from(P.FISHDEX.pool(...args),([f])=>f).filter(P.FISHERY.animal).map(f=>f.id).sort();
      const calendar=fish('pond');
      assert.equal(calendar.includes('trout'),phase==='dawn'&&['winter','autumn'].includes(input.season));
      assert.equal(calendar.includes('sakura'),phase==='day'&&input.season==='spring');
      assert(!input.live.includes('trout')&&!input.live.includes('sakura'));
      assert.equal(input.live.includes('bitterling'),['spring','summer'].includes(input.season));
      assert(['medaka','crucian','goldfish','loach'].every(id=>input.live.includes(id)),'常住鱼类缺失');
      assert.deepEqual(Array.from(input.live).sort(),fish('pond','home'),label+' 与实际钓场名录不符');
      const first=draw(),second=draw();
      for(const p of F.aquaState().poses)if(p.cm)assert(input.live.includes(p.id),label+' 等待时仍出现不合时令的 '+p.id);
      assert.equal(jobs.length,n+Number(change),label+' 重复准备或未准备');
      assert.equal(first.roster,second.roster,label+' 等待期间旧鱼消失');
      assert.equal(first.calculated,baseline.calculated);
      if(change){
        assert(B.preparing(version),label);
        const far=draw(17);
        assert(far.poses>0,'较远地面不能闪断当前鱼群');
        assert.equal(jobs.length,n+1,label+' 远处重复发起');
        await complete(jobs[n]);assert(!B.preparing(version));
        assert.equal(saved.at(-1).v,version);
        assert.equal(saved.at(-1).data.key,input.key);
      }
      const after=draw(),stable=draw();
      const seen=new Set(F.aquaState().poses.filter(p=>p.cm).map(p=>p.id));
      assert.deepEqual([...seen].sort(),Array.from(input.live).sort(),label+' 当前可钓鱼类没有现身');
      assert.equal(after.restored-first.restored,Number(change),label+' 回填次数不符');
      assert.equal(after.restored,stable.restored);
      assert.equal(stable.calculated,baseline.calculated);
      assert.equal(after.habitats,saved.at(-1).data.paths.length);
      assert.equal(blobs.size+active.size,0,label+' 工作线程未释放');
      reports.push({label,phase,season:input.season,change,paths:after.habitats,synchronous:after.calculated-baseline.calculated});
      key=input.key;
    }
    const midnight=new Date(now).setHours(0,0,0,0),hour=h=>midnight+h*3600000;
    await expect('04:59:59','night',false,hour(5)-1);
    await expect('05:00','dawn',false,hour(5));
    await expect('07:59:59','dawn',false,hour(8)-1);
    await expect('08:00','day',true,hour(8));
    await expect('16:59:59','day',false,hour(17)-1);
    await expect('17:00','dusk',true,hour(17));
    await expect('18:59:59','dusk',false,hour(19)-1);
    // 当前未设仅黄昏可见的鱼。19 时虽换相位，夜鱼延续，不该准备第二批。
    await expect('19:00','night',false,hour(19));
    await expect('23:59:59','night',false,hour(24)-1);
    await expect('00:00','night',false,hour(24));
    rain=.8;await expect('只改变咬钩概率的降水','night',false);rain=0;
    e.luckUntil=now+10000;await expect('只改变概率的好运','night',false);
    const initialMedaka=F.waterStock(opt()).stock.medaka.n;
    P.ECO.caught('medaka');
    await expect('带走青鳉','night',true);
    assert(F.waterStock(opt()).stock.medaka.n<initialMedaka,'带走后水面可见的青鳉没有减少');
    await expect('归档恢复后的同一时刻','night',false);
    // 同一网格的预热测试故意冻结地形。就算改季节比地形重建早一帧，也不应同步读整座城堡。
    for(const [month,day,target,changed] of [
      [0,1,'winter',false],[1,1,'winter',false],[1,29,'winter',false],[2,1,'spring',true],
      [5,1,'summer',true],[7,1,'summer',false],[8,1,'autumn',true],[11,1,'winter',true],[12,1,'winter',false]
    ]){
      const at=new Date(2028,month,day).getTime(),before=at-1,name=(month+1)+'/'+day;
      const prevSeason=P.ECO.seasonOf(new Date(before).getMonth());
      await expect('交界前 '+name,'night',prevSeason!==seasonNow(),before);
      await expect('交界后 '+name,'night',changed,at);
      assert.equal(seasonNow(),target);
      if(changed){
        await expect(target+' 清晨','dawn',false,at+5*3600000);
        await expect(target+' 正午','day',true,at+12*3600000);
        await expect(target+' 傍晚','dusk',true,at+17*3600000);
        await expect(target+' 夜里','night',false,at+20*3600000);
      }
    }
    // 同一轮工作尚未回传时连续跳过两个相位，旧路线保留到最新一批完整可见为止。
    const day=new Date(now).setHours(0,0,0,0),n=jobs.length;
    const residents=()=>F.aquaState().poses.filter(p=>p.category==='bottom'||p.category==='spring'||p.id==='medaka')
      .map(({id,u,v,z,yaw})=>[id,u,v,z,yaw]);
    const before=draw();
    const settled=residents();
    assert(settled.length>26);
    now=day+8*3600000;draw();assert.equal(jobs.length,n+1);assert(B.preparing(grid));
    now=day+17*3600000;
    // 从清晨跳过白天，傍晚又带走三条鲫鱼。最后这次名额既不同于清晨，也不同于白天。
    for(let i=0;i<3;i++)P.ECO.caught('crucian');
    const pending=draw();assert.equal(jobs.length,n+1);assert.equal(pending.restored,before.restored);
    assert.deepEqual(residents(),settled);
    const visible=F.waterStock(opt()).live;
    for(const p of F.aquaState().poses){
      if(p.cm)assert(visible.includes(p.id),'晚间还出现白昼鱼 '+p.id);
    }
    await complete(jobs[n]);
    const skipped=draw();assert.equal(jobs.length,n+2);assert.equal(skipped.roster,pending.roster);
    assert.equal(skipped.restored,before.restored);assert.deepEqual(residents(),settled);
    assert(B.preparing(grid));await complete(jobs[n+1]);
    const latest=draw();
    assert.equal(saved.at(-1).data.key,F.waterStock(opt()).key);
    assert.equal(latest.restored-before.restored,1,'不应向画面提交已过期的白昼鱼群');
    // 换了网格后，先前地图晚到的消息不得覆盖新的路线。重开相同网格也不该同步重算。
    now=day+33*3600000;
    draw();const stale=jobs.at(-1);
    assert(B.preparing(grid));
    version={...grid};
    assert(!F.hasHabitats(version),'栖地缓存串入了另一张网格');
    B.primePond(version,opt(),model);
    const fresh=jobs.at(-1);assert.notEqual(fresh,stale);
    assert(B.preparing(version));
    await complete(fresh);const returned=draw();
    await complete(stale);const retained=draw();
    assert.equal(returned.restored,retained.restored);
    assert.equal(returned.roster,retained.roster);
    assert.equal(saved.at(-1).v,grid);
    assert.equal(saved.at(-2).v,version);
    F.aquaReset();const reopened=draw();
    assert.equal(reopened.restored,retained.restored+1);
    assert.equal(reopened.roster,retained.roster);
    assert.equal(reopened.calculated,baseline.calculated);
    if(process.argv.includes('--far-gate')){
      const gate=[...F.GATEI.front,6],first=jobs.length;
      assert(Math.hypot(gate[0]-eye[0],gate[1]-eye[1])>26,'山风驿已在池区内，请另选远岸');
      const far=ready=>{
        const m=F.dyn({...opt(),eye:gate,t:11,schoolGPU:true});
        const state=F.aquaState();
        assert.equal(state.ready,ready,'门口没有切换到正确的鱼群');
        assert.equal(state.calculated,baseline.calculated,'返程时同步扫描了池区');
        assert(!state.poses.length&&!m.school?.length,'远岸仍绘制了鱼群');
        return state;
      };
      F.aquaReset();
      const home=far(true);
      assert.equal(home.restored,reopened.restored+1);
      assert.equal(far(true).restored,home.restored);
      // 归档时已是次日清晨，中途又跨到白天，较早的回复不得激活。
      now=day+53*3600000;far(false);far(false);
      assert.equal(jobs.length,first+1);
      now=day+56*3600000;await complete(jobs.at(-1));far(false);
      assert.equal(jobs.length,first+2);
      await complete(jobs.at(-1));const today=far(true);
      assert.equal(today.restored,home.restored+1);
      // DIY 改变网格的一帧，不能借用上次仍在画面的路径。
      draw();version={...grid};far(false);B.primePond(version,opt(),model);far(false);
      assert.equal(jobs.length,first+3);
      await complete(jobs.at(-1));const rebuilt=far(true);
      assert.equal(rebuilt.restored,today.restored+1);
      assert.equal(draw().restored,rebuilt.restored);
      console.log(JSON.stringify({farGate:gate,season,crossDate:true,skipped:true,newGrid:true,
        jobs:jobs.length-first,restored:rebuilt.restored-reopened.restored,calculated:rebuilt.calculated-baseline.calculated}));
    }
    assert.equal(active.size+blobs.size,0);
    assert.equal(oldBytes,grid.g.byteLength);
    // 先完成上述异步性断言，最后才主动同步求解做数据对照，避免把测试自身计入运行时统计。
    for(const job of jobs){
      const expected=B.planPond(grid,job.input,model.VX,model.VZ);
      assert.equal(JSON.stringify(job.reply),JSON.stringify(expected),'池区切片结果与全岛碰撞不一致');
    }
    console.log(JSON.stringify({calendar:season,passed:true,cases:reports.length,messages:jobs.length,
      staleDelivery:true,reopen:true,synchronous:reopened.calculated-baseline.calculated,reports}));
  }finally{
    F.retainHabitats=retain;
    for(const th of active)await th.terminate();
  }
};
