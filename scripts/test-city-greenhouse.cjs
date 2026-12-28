// 从门厅一侧走穿温室再折回。逐一验证地图站位、整身高度和由真实画面读出的准星编号。
const fs=require('node:fs'),path=require('node:path');
const {runPlaytest}=require('./playtest-browser.cjs');
async function runGreenhouse(page){
  const out=process.env.DESKTOPIA_CITY_SHOTS;
  const walkAll=async prefix=>{
    const report=await page.evaluate(photos=>{
      const check=(ok,msg)=>{if(!ok)throw Error(msg);};
      check(PP.g3.init(),'WebGL 2 未就绪');
      Object.assign(PP.G.save.settings,{fpSpeed:1,fpMouse:false,fpHands:true,fpFull:true,fpKeysHide:true,fpDist:0,islePix:false});
      const F=PP.FORT,I=PP.isle,D=I.fpDebug;
      PP.setView('isle');I.sync();I.fpStart();D.rebuild();
      const [u,v]=F.RM.green.c,f=I.fpState(),t=F.RM.green.deg*Math.PI/180,c=Math.cos(t),s=Math.sin(t);
      const world=(x,y)=>[u+c*x-s*y,v+s*x+c*y];
      const door=Math.atan2(40.4-v,24-u),point=(a,r)=>[u+r*Math.cos(a),v+r*Math.sin(a)];
      const home=point(door,6.39),sea=point(door+.85*Math.PI,6.42);
      const keys=down=>window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code:'KeyW',key:'w',cancelable:true}));
      const canvas=document.createElement('canvas');canvas.width=PP.G.W;canvas.height=PP.G.H;
      const ctx=canvas.getContext('2d'),result=[],pictures={};
      const stand=([a,b],why)=>{
        const {z}=D.surf(a,b,.81);
        check(Math.abs(z)<.72&&!D.blocked(a,b,z),why+' 无可站立表面 '+JSON.stringify([a,b,z]));
        return {u:a,v:b,z,lv:1};
      };
      const start=stand(home,'门厅');
      Object.assign(f.q,start);
      Object.assign(f,{air:false,swim:false,under:false,crouch:false,crouchT:false,auto:null,pose:null,
        safe:start,vz:0,okUV:[start.u,start.v,start.z],stuckT:0,pitch:0});
      f.keys.clear();
      let ticks=0;
      const walk=(target,why)=>{
        const [a,b]=target,far=()=>Math.hypot(a-f.q.u,b-f.q.v);
        f.pitch=0;
        keys(true);
        for(let i=0;i<550&&far()>.131;i++){
          f.yaw=Math.atan2(b-f.q.v,a-f.q.u);
          D.tick(1/90);ticks++;
          check(!f.swim&&!f._herr&&Math.abs(f.q.z)<.89,why+' 脱离走道 '+JSON.stringify(f.q));
        }
        keys(false);
        check(far()<.143,why+' 卡住 '+JSON.stringify({at:f.q,target}));
      };
      const threshold=(a,into)=>{
        for(const r of (into?[5.57,4.55]:[4.55,5.57]))walk(point(a,r),'门槛');
      };
      function visit(id,aim){
        const hot=D.hotFromId(id);
        check(hot?.pr?.at,id+' 没有站位');
        stand(hot.pr.at,id);walk(hot.pr.at,id);
        check(!D.fpRange(hot),id+' 超出交互范围');
        const [a,b,h]=aim;
        f.yaw=Math.atan2(b-f.q.v,a-f.q.u);
        f.pitch=Math.atan2((h-f.q.z-7.2)*1.155/2.83,Math.hypot(a-f.q.u,b-f.q.v));
        f.last=performance.now();f.camZ=null;f.eyeH=null;f._cam=null;f.aimT=-Infinity;
        ctx.clearRect(0,0,canvas.width,canvas.height);
        I.renderBack(ctx);I.renderFront(ctx);
        const gl=PP.g3.canvas().getContext('webgl2'),pick=D.hot();
        check(!gl.getError()&&!f._herr&&pick?.pr?.id===id,id+' 未对准 '+JSON.stringify({from:f.q,aim,got:pick?.pr?.id,error:f._herr}));
        if(photos){
          const l=I.rect(),target=document.createElement('canvas');
          target.width=l.vw;target.height=l.vh;target.getContext('2d').drawImage(canvas,-l.vx0,-l.vy0);
          pictures[id]=target.toDataURL().split(',')[1];
        }
        let card;
        if(id>=160&&id<=163){
          const P=PP.LIFE.potInfo(id-160);
          window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyE',key:'e',cancelable:true}));
          window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyE',key:'e',cancelable:true}));
          const panel=document.querySelector('.potcard');
          check(panel?.textContent.includes(P?P.name:'还空着'),id+' 花房卡片与模型不符 '+panel?.textContent);
          card=P?.id||'empty';
          PP.ui.closePanel();
        }
        result.push({id,card,action:pick.pr.do,at:[f.q.u,f.q.v,f.q.z]});
      }
      const doorOut=door+.85*Math.PI;
      threshold(door,true);
      walk(world(-2.81,-1.49),'窗前转角');
      visit(157,[...world(-1.181,-3.85),3.69]);
      visit(165,[...world(.6,-4.7),3.23]);
      visit(156,[...world(3.4,-2.8),1.32]);
      walk(world(1.32,-.36),'外门前');
      threshold(doorOut,false);stand(sea,'外门');walk(sea,'外门');
      threshold(doorOut,true);
      for(const i of [2,0,1,3])visit(160+i,[...F.GPOTS[i],1.87]);
      walk(world(-2.81,-1.49),'转回门厅');
      threshold(door,false);walk(home,'门厅');
      return {start,sea,end:f.q,result,ticks,pictures};
    },!!out);
    if(out){
      fs.mkdirSync(out,{recursive:true});
      for(const [id,b] of Object.entries(report.pictures))fs.writeFileSync(path.join(out,prefix+'-'+id+'.png'),Buffer.from(b,'base64'));
    }
    delete report.pictures;
    return report;
  };
  const fresh=await walkAll('fresh');
  const before=await page.evaluate(async()=>{
    const {isle:I,save,FORT,FURN}=PP;
    I.fpStop();PP.setView('top');I.sync();
    if(PP.G.isle)throw Error('切出浮岛失败');
    const e=PP.econ.E(),other=e.layout.filter(it=>it.room!=='green');
    if(!other.length)throw Error('没有可比较的非温室家具');
    // 保留一个手动旋转、带小数坐标的旧物。旧温室在中心、外门和花架前分别占位。
    const manual=other.find(it=>FURN.D[it.f]?.flat)||other[0];
    manual.r=(manual.r+1)%4;manual.u+=.01723;manual.v-=.02171;
    const [x,y]=FORT.RM.green.c,t=FORT.RM.green.deg*Math.PI/180;
    const put=(f,a,b,r)=>({f,u:x+Math.cos(t)*a-Math.sin(t)*b,v:y+Math.sin(t)*a+Math.cos(t)*b,room:'green',r});
    const old=[put('seedrack',.42,.37,1),put('flowerstand',3.36,.66,2),put('wcan',-1.36,-2.87,0)];
    const carpet=put('rugsq',0,0,0);
    e.layout=[old[0],...other.slice(0,3),carpet,old[1],...other.slice(3),old[2]];
    e.layoutV=10;delete e.glassWalk;
    const plants=PP.LIFE.RARE_IDS.slice(0,4),now=Date.now();
    e.gh={temp:'warm',pots:plants.map((id,i)=>({id,g:.24+i*.201,pol:'paw',tl:now,wet:now+180000}))};
    save.write();
    if(!await save.load()||PP.econ.E().glassWalk||PP.econ.E().layoutV!==10)throw Error('未读回模拟旧档');
    return {other,old,carpet,pots:e.gh.pots,owned:FURN.owned(e)};
  });
  const migrated=await walkAll('migrated');
  const archive=await page.evaluate(async before=>{
    const {isle:I,save,FURN}=PP,E=()=>PP.econ.E(),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
    const verify=()=>{
      const e=E(),green=e.layout.filter(it=>it.room==='green');
      if(e.glassWalk!==1||e.layoutV!==10)throw Error('温室迁移标志未更新');
      if(!eq(before.other,e.layout.filter(it=>it.room!=='green')))throw Error('改动了其他房间的家具或排列顺序');
      if(!eq(before.owned,FURN.owned(e)))throw Error('仓库拥有权变化');
      if(!green.some(it=>eq(it,before.carpet)))throw Error('温室地毯丢失');
      if(before.old.some(a=>green.some(b=>eq(a,b))))throw Error('温室旧挡路陈设未迁移');
      if(e.gh.temp!=='warm'||before.pots.length!==4||!before.pots.every((a,i)=>{
        const b=e.gh.pots[i];return b&&a.id===b.id&&a.g<=b.g&&a.wet===b.wet&&a.pol===b.pol;
      }))throw Error('花盆顺序或生长进度丢失 '+JSON.stringify({before:before.pots,after:e.gh}));
      return e.layout;
    };
    const record=JSON.stringify(verify());
    I.fpStop();PP.setView('top');I.sync();save.write();
    if(!await save.load())throw Error('迁移后回读失败');
    PP.setView('isle');I.sync();
    if(record!==JSON.stringify(verify()))throw Error('二次进入又改动了家具');
    return {legacy:before.old.length,greenNow:E().layout.filter(it=>it.room==='green').map(it=>it.f),
      otherUnchanged:before.other.length,pots:before.pots.map(p=>p.id),owned:before.owned.length,stable:true};
  },before);
  // 需要实景样张时轮换四盆的成熟品种。每一组仍然从门口走到各盆，查站位、准星、按 E 打开的品种名。
  const mature=[];
  if(out){
    const ids=await page.evaluate(()=>PP.LIFE.RARE_IDS);
    for(let i=0;i<ids.length;i+=4){
      await page.evaluate(group=>{
        const {isle:I,econ}=PP;
        if(I.fpOn())I.fpStop();
        PP.setView('top');I.sync();
        econ.E().gh.pots=group.map(id=>({id,g:1,pol:'paw',tl:Date.now(),wet:Date.now()+600000}));
        I.dirty();
      },Array.from({length:4},(_,k)=>ids[(i+k)%ids.length]));
      const row=await walkAll('mature'+i);
      mature.push(...row.result.filter(x=>x.card).map(x=>x.card));
    }
    if(!ids.every(id=>mature.includes(id)))throw Error('未看到全部成熟植株');
  }
  return {fresh,migrated,archive,mature};
}
module.exports={runGreenhouse};
if(require.main===module)runPlaytest(runGreenhouse,{
  nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport:{width:812,height:548},
  setup:page=>page.addInitScript(()=>{window.requestAnimationFrame=()=>0;})
}).catch(err=>{console.error(err);process.exitCode=1;});
