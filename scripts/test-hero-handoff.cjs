// node scripts/test-hearth-play.cjs OUT 998 648 --fine --handoff [--realm=flower|depth]
// 同一隔离世界直接用角色簿、视角键和收取菜单。只摆初始站位与时钟，交接经由实际主角按钮。
'use strict';
const fs=require('node:fs'),path=require('node:path');
module.exports=async function heroHandoff(page,out){
  const realm=process.argv.find(x=>x.startsWith('--realm='))?.slice(8)||'both';
  const report={realm,records:[],photos:0};
  const save=()=>fs.writeFileSync(path.join(out,'handoff.json'),JSON.stringify(report,null,2));
  await page.exposeFunction('handoffTrace',(row,data)=>{
    report.records.push(row);
    if(data){
      fs.writeFileSync(path.join(out,row.id+'.jpg'),Buffer.from(data,'base64'));report.photos++;
    }
    if(row.finish||row.error)console.log(row.finish||row.error);
    save();
  });
  try{report.summary=await page.evaluate(sample,realm);console.log(report.summary);}
  catch(e){report.failure=e.message;throw e;}
  finally{save();}
};
async function sample(realm){
  const P=PP,I=P.isle,G=P.G,S=G.save.settings,g=P.g3,L=P.LIFE,C=P.econ;
  const {f,begin,check,paint,D,V,canvas}=window.hk,W=D.vale;
  const real=performance.now.bind(performance),sleep=t=>new Promise(r=>setTimeout(r,t));
  const counts={flower:0,depth:0,changes:0,views:0,frames:0,records:0,visual:0,abandons:0};
  const species=['chick','polarbear','monkey','frog','octopus','tiger'];
  for(const sp of species){
    const p=P.Pet.create(sp,P.SPECIES[sp].coats[0],'同行'+sp);
    p.d.id='relay-'+sp;p.d.wild=false;p.d.ownHome='castle';P.addPet(p);
  }
  P.syncPets();
  Object.assign(S,{fpAutoJump:false,fpMap:false,fpHands:true,reduceMotion:false,quiet:true,sound:false,followDist:6});
  const at=0,seed='lotus',key=(code)=>{for(const type of ['keydown','keyup'])
    window.dispatchEvent(new KeyboardEvent(type,{code,key:code.startsWith('Key')?code.slice(-1).toLowerCase():code,bubbles:true,cancelable:true}));};
  const dist=(a,b)=>Math.hypot(...a.map((x,j)=>x-b[j])),spot=()=>[f.q.u,f.q.v,f.q.z];
  const work=()=>f.depth?f.depth.work:f.work,phase=w=>w?.k==='flower'?(performance.now()-w.t0)/w.dur:w?.t??null;
  const bag=()=>[C.count('r_'+seed),C.count('p_'+seed),V.water],sameBag=(a,b)=>dist(a,b)<.0001;
  let now=real(),date=Date.now();
  Date.now=()=>date;performance.now=()=>now;
  const advance=(dt=1/60)=>{now+=dt*1e3;f.last=now;D.tick(dt);counts.frames++;};
  const to=ratio=>{
    const w=work();check(w,'动作已丢失，无法走到 '+ratio);
    const gap=(ratio-phase(w))*(w.time||w.dur/1e3);
    check(gap>=-1e-7,'倒放动作 '+gap);
    const n=Math.max(1,Math.ceil(gap*60));for(let i=0;i<n;i++)advance(gap/n);
  };
  const moment=async(id,photo=true)=>{
    const draws=window.hk.times.length;
    try{paint();}
    catch(e){
      const fr=f._hero?.frame;
      const part=mesh=>{
        if(!mesh)return '未提交';
        const i=mesh.P.findIndex(x=>!Number.isFinite(x));
        return {n:mesh.P.length,first:i,near:i<0?[]:Array.from(mesh.P.slice(Math.max(0,i-8),i+8))};
      };
      await handoffTrace({error:id,detail:e.message,body:part(fr?.mesh),head:part(fr?.face?.headMesh),
        level:f.depth?.index,pose:fr?.rig?.style?.sp,camera:f._cam,bodyYaw:fr?.move?.yaw,input:f.yaw,builds:window.hk.times.length-draws});
      throw e;
    }
    const w=work(),a=f._hero,fr=a.frame,cm=D.cam(),objs=a.objects.map(o=>o.key);
    const pet=fr.rig.style.sp,sp=f.p.d.species;
    const row={id,sp,pet,at:phase(w),verb:w?.verb,inventory:bag(),objects:objs,tool:a.fieldTool?.tipGap,
      builds:window.hk.times.length-draws,bodyYaw:fr.move.yaw,
      pos:spot(),eye:cm.eye,turn:[cm.yaw,cm.pitch,f.yaw,f.pitch],third:cm.third,fore:fr.fore};
    if(w?.target)row.target=w.target;
    if(a.depthGrip)row.grip=[a.depthGrip.verb,a.depthGrip.target,a.depthGrip.phase];
    const data=photo?canvas.toDataURL('image/jpeg',.962).split(',')[1]:null;
    await handoffTrace(row,data);counts.records++;
    check(pet===sp&&fr.p===f.p,id+' 沿用其他骨架 '+pet+' / '+sp);
    check(row.builds===1,id+' 绘制了相互竞争的主角 '+row.builds);
    check([...row.pos,...row.turn,...cm.eye,...fr.fore.flat()].every(Number.isFinite),id+' 无效镜头和胳膊');
    if(f.depth&&w){
      check(a.depthGrip?.verb===w.verb&&Math.abs(a.depthGrip.phase-w.t)<1e-6,id+' 错过动态握点');
      if(a.fieldTool?.active)check(a.fieldTool.tipGap<.002,id+' 末端脱落 '+row.tool);
    }
    if(w?.k==='flower'){
      const has=k=>objs.includes(k);
      check(has(({water:'can',pollinate:'filbert',pick:'pickerGrip',sow:'pickerGrip'})[w.verb]),id+' 未持具 '+objs);
      if(w.verb==='pick'||w.verb==='sow'){
        const held=has('grain')||has('sprout-'+seed);
        check(has('basket')&&held===(w.verb==='pick'?row.at>=w.hit:row.at<w.hit),id+' 交接物不一致 '+objs);
      }
    }
    return row;
  };
  const change=async(id,sp,wait=.631)=>{
    const before=await moment(id+'-a'),w=work(),old=f.p,items=bag();
    key('KeyY');
    const book=document.querySelector('.actor-book'),btn=book?.querySelector('[data-actor="relay-'+sp+'"]');
    check(btn&&!btn.disabled,'不能更换 '+sp+' '+id);
    const n=Math.ceil(wait*60);for(let i=0;i<n;i++)advance(wait/n);
    const frozen=await moment(id+'-b',false);
    btn.click();
    check(I.fpState()===f&&P.fpOwns(f.p)&&S.mainId==='relay-'+sp&&f.p.d.id===S.mainId&&!document.querySelector('.actor-book'),id+' 菜单交接失败');
    check(!P.fpOwns(old)&&old.action!=='fp'&&!old.tool&&!f._vmPose,id+' 上个主角或手姿还在');
    const after=await moment(id+'-c');counts.changes++;
    check(w&&w===work()&&frozen.verb===before.verb&&after.verb===before.verb&&
      Math.abs(frozen.at-before.at)<1e-6&&Math.abs(after.at-before.at)<1e-6,
      id+' 进度没有留住 '+JSON.stringify([before.at,frozen.at,after.at,before.verb,after.verb]));
    check(sameBag(items,bag())&&dist(before.pos,after.pos)<1e-6&&dist(before.turn.slice(2),after.turn.slice(2))<1e-6,id+' 改变位置、朝向或存货');
    check(!w.owner||w.owner===f.p,id+' 动作仍属于原主角');
    if(before.grip)check(dist(before.grip[1],after.grip[1])<1e-6,id+' 动态握点偏移');
    advance(.0002);
    const next=await moment(id+'-d',false);
    check(w===work()&&next.at>=after.at&&next.at-after.at<.001,id+' 重新接管首帧跳变');
  };
  const turn=async(id)=>{
    const before=await moment(id+'-before',false),mat=P.FOLK_BODY.clothPose(f._hero.frame).P.slice();
    const w=work(),prev=[S.worldHigh,S.fpDist];
    key('KeyV');
    const after=await moment(id+'-after',false),next=P.FOLK_BODY.clothPose(f._hero.frame).P;
    check(prev[0]!==S.worldHigh||prev[1]!==S.fpDist,id+' 视角未切换');
    let shift=0;
    for(let i=0;i<mat.length;i++)shift=Math.max(shift,Math.abs(mat[i]-next[i]));
    check(w===work()&&mat.length===next.length&&shift<1e-6&&dist(before.pos,after.pos)<1e-6,id+' 视角切换影响身体 '+shift);
    counts.views++;
  };
  const restore=async(id)=>{
    check(!work()&&!f.auto,id+' 结束仍保留原动作');
    const u=await moment(id+'-clear'),w=f.yaw;
    key('KeyY');document.querySelector('.actor-book header button')?.click();
    f.yaw=w+.106;
    advance();
    const v=await moment(id+'-turn',false);
    check(Math.abs(f.yaw-w-.106)<1e-5&&!f.bankAim,id+' 接管时转向仍被锁定');
    for(const c of [u,v])check(!c.grip&&!c.objects.some(k=>['pickerGrip','basket','grain','can','filbert'].includes(k)),id+' 上件工具仍在');
    counts.visual++;
  };
  const menu=async(id)=>{
    const w=work(),items=bag(),t=phase(w);
    key('KeyP');
    check(document.querySelector('.jy-actions [data-a="roam0"]'),id+' 菜单未打开');
    for(let i=0;i<132;i++)advance();
    await moment(id+'-menu',false);
    check(w===work()&&Math.abs(t-phase(w))<1e-6&&sameBag(items,bag()),id+' 普通菜单中继续演出');
    key('KeyP');
    advance(.001);
    const a=await moment(id+'-resume');
    check(!document.querySelector('.jy-actions [data-a="roam0"]')&&w===work()&&a.at-t>=-1e-6&&a.at-t<.001&&sameBag(items,bag()),id+' 普通菜单丢失手中物品');
  };
  const pot=(verb,walkOnly=false)=>{
    begin(160+at,false,3.1);D.use();paint();
    const pane=document.querySelector('.herb-page'),s=pane?.querySelector('select');
    if(s){s.value=seed;s.dispatchEvent(new Event('change',{bubbles:true}));}
    const action=pane?.querySelector('[data-herb="'+verb+'"]');
    check(action&&!action.disabled,'菜单未开放 '+verb+' '+pane?.textContent);action.click();
    if(walkOnly)return;
    for(let k=0;k<390&&f.auto?.flower;k++)advance();
    check(f.work?.verb===verb&&!f.auto,'未开始 '+verb+' '+JSON.stringify(spot()));
  };
  if(realm!=='depth'){
    C.E().econBees=false;check(C.give('r_'+seed,2),'无余量');
    P.worldTime.flush();L.setTemp(L.PL[seed].temp);
    const start=bag(),potInfo=()=>L.potInfo(at);
    // 尚在走近时没有交接物，换人不应拿走种子。站稳并收拢夹头后可以换人，再按 Esc 明确撤销。
    pot('sow',true);advance();
    check(f.auto?.flower&&!f.work,'未走近');
    key('KeyY');document.querySelector('.actor-book [data-actor="relay-tiger"]').click();advance();
    check(f.p.d.species==='tiger'&&!f.auto&&!f.work&&!potInfo()&&sameBag(bag(),start),'走近时换人触发播种');
    counts.abandons++;
    pot('sow');to(.376);await change('return-seed','monkey');key('Escape');
    for(let i=0;i<144;i++)advance();
    check(!f.auto&&!f.work&&!potInfo()&&sameBag(bag(),start),'接力后撤销仍消耗种子');
    counts.abandons++;
    pot('sow');await moment('sow-start');to(.24);await turn('sow-eye');to(.352);await change('sow','chick');to(.52);await turn('sow-high');to(.636);await change('plant','polarbear',1.873);
    to(.713);await turn('sow-follow');to(.813);await change('soil','monkey');to(1.014);
    check(potInfo()?.id===seed&&bag()[0]===start[0]-1,'未留住落土的种子');counts.flower++;
    pot('water');to(.517);await change('can','octopus');to(.528);await change('poured','frog');to(1.018);
    check(potInfo()?.wet&&Math.abs(bag()[2]+.5-start[2])<.005,'浇水重复或丢失');counts.flower++;
    date+=L.PL[seed].min*60000*.623;check(potInfo().stage===2,'未到花期');
    pot('pollinate');to(.496);await change('brush','tiger');to(.508);await change('pollen','chick');to(1.016);
    check(potInfo()?.pol,'授粉丢失');counts.flower++;
    date+=L.PL[seed].min*60000*.511;check(potInfo().stage===3,'未成熟');
    pot('pick');await moment('pick-start');to(.576);await change('shear','polarbear');to(.593);
    const booked=bag();
    check(booked[0]>=start[0]&&booked[1]>start[1]&&!potInfo(),'收花没有结算');
    await change('stalk','frog',1.601);await change('return','tiger',0);to(.639);await menu('fresh');to(.684);await turn('stalk-eye');to(.753);
    await change('cradle','chick');to(.794);await turn('stalk-high');to(.866);await change('basket','monkey');to(.918);await turn('stalk-follow');to(.998);await moment('pick-release');to(1.025);await restore('basket');
    check(!work()&&sameBag(bag(),booked)&&L.potBed(at)?.spent&&!L.potHarvest(at),'回篮后重复结算或丢失');counts.flower++;
    await handoffTrace({finish:'花房换角 '+counts.changes,bag:bag()});
  }
  if(realm!=='flower'){
    const Y=P.DEPTH_LAND;
    g.warmDepth();
    for(const [layer,verb,sp] of [['fen','reeds','polarbear'],['grotto','sluice','monkey'],['vortex','skim','chick']]){
      const level=Y.level(layer),read=P.DEPTH_ECO.read(layer),pin=level.pins.find(p=>p.kind==='work'&&read.actions[p.at].verb===verb);
      check(pin,'工位不存在 '+verb);
      const u=pin.u-2.13,v=pin.v,z=level.ground(u,v);
      S.worldPoint={rev:1,dest:null,actor:f.p.d.id,depth:{rev:2,id:layer,u,v,z,yaw:0,pitch:-.27}};
      f.depth=null;W.restore();
      const start=real();check(f.depth,'存档入口失效');
      while(f.depth.pending){
        advance();await sleep(8);
        check(real()-start<65000,'尚未就绪 '+JSON.stringify(W.cache.debug));
      }
      for(let j=0;j<14;j++)advance();
      check(W.nearby()?.pin?.id===pin.id&&W.nearby()?.action?.can,'入位失败 '+verb+' '+W.nearby()?.action?.why);
      const earned=()=>S.depthRecord?.work?.[pin.id]||0;
      const prior=earned();
      key('KeyE');
      for(let j=0;j<80&&!work();j++)advance();
      check(work()?.verb===verb,'未启动 '+verb);
      const first=await moment(verb+'-start');check(first.at<.03,'漏掉起手 '+verb);
      to(.312);await change(verb+'-raise',sp);to(.499);await turn(verb+'-view');
      to(.561);await change(verb+'-held','octopus',2.716);await turn(verb+'-view2');
      to(.794);await change(verb+'-lift','frog');to(.883);await turn(verb+'-view3');
      to(.979);await change(verb+'-stop','tiger');check(earned()===prior,verb+' 提前结算');
      to(.9987);await moment(verb+'-release');
      to(1.016);await restore(verb);
      check(earned()===prior+1,'丢失或重复 '+verb);
      counts.depth++;await handoffTrace({finish:verb+' 接力完成',earned:earned()});
    }
  }
  check(!g.canvas().getContext('webgl2').getError(),'WebGL 状态错误');
  return counts;
}

// 无浏览器时用独立生成器检查全部体型的交接。只比较物件在盆中接触的瞬间，
// 身材和臂长改变会移动握柄、托篮，不能把正常的肩膀高度变化误报为花蕊偏移。
function compare(out){
  const {press,modes,point,kit:{P}}=require('./test-flower-contact.cjs');
  const K=2.83/1.155,ids=Object.keys(P.SPECIES),rows=[];
  const coord=(q,v)=>P.EQUIPMENT.world(q.f,v).map((x,i)=>(x-q.target[i])*(i===2?1:K));
  const gap=(a,b)=>Math.hypot(...a.map((p,j)=>p-b[j]));
  function spot(q){
    if(q.verb==='pollinate')return coord(q,point(q.get('filbertTip'),[0,.737,0]));
    if(q.verb==='pick'){
      const [a,b]=q.pad;
      return coord(q,a.at.map((n,j)=>(n+b.at[j])/2));
    }
    if(q.verb==='sow'){
      // 松夹前 0.1 毫秒，定位种子实面最低处。中心自然高于泥面。
      const o=q.held,base=coord(q,o.at);let low=Infinity;
      for(let i=0;i<o.shape.P.length;i+=3)low=Math.min(low,coord(q,point(o,o.shape.P.slice(i,i+3)))[2]);
      return [base[0],base[1],low];
    }
    // 取水流打到盆面弹起的小水珠。仍在下落的水线跟随壶嘴，不该被强行钉在世界里。
    const all=q.all.filter(o=>o.key==='drop').map(o=>coord(q,o.at));
    const F=P.FORT,m=new P.g3.Mesh();
    F.potContents(m,{entries:()=>[[q.i,{id:q.seed,stage:0,wet:true,rise:F.bedRise(q,q.t)}]]});
    const j=m.m.findIndex(mat=>mat%32===P.g3.MAT.water);
    if(j<0||!all.length)throw Error(q.id+' 未绘制浅水或水珠');
    const z=m.p[3*j+2]-q.target[2];
    const p=all.reduce((a,b)=>a[2]<b[2]?a:b);
    return [p[0],p[1],p[2]-z];
  }
  for(const [verb,[duration,hit]] of Object.entries(modes)){
    const time=verb==='sow'?hit-.0001/duration:verb==='water'?.069*8:hit;
    const pts=ids.map(id=>spot(press(id,'lotus',time,verb)));
    const limit={pollinate:.029,pick:.042,sow:.003,water:.00002}[verb];
    const row={verb,time,limit,maxTarget:0,maxGap:0,permutations:0};
    for(const [i,p] of pts.entries()){
      const target=verb==='water'?Math.abs(p[2]):Math.hypot(...p);
      if(!Number.isFinite(target))throw Error('未落在真实表面 '+ids[i]);
      if(target>row.maxTarget){row.maxTarget=target;row.farthest=ids[i];}
      for(const [j,q] of pts.entries())if(j!==i){
        row.permutations++;
        const d=gap(p,q);
        if(d>row.maxGap){row.maxGap=d;row.pair=[ids[i],ids[j]];}
      }
    }
    if(row.maxTarget>limit||row.maxGap>.007)process.exitCode=1;
    rows.push(row);console.log(row.verb,row.maxTarget,row.maxGap,row.permutations);
  }
  if(out)fs.writeFileSync(out,JSON.stringify({ids,rows},null,2));
}


// 取真实镜头入口的缓存判定，以有意转头、步移、换角和旧版缺少输入朝向为反例。
// 主角求解一遍后，身体朝向可偏离原视线，不能让相机误判成一次新的输入。
function checkDepth(out){
  const R=require('./depth-pose-fixture.cjs')(),{P,jobs,pose}=R;
  const src=fs.readFileSync(path.join(__dirname,'../renderer/js/island.js'),'utf8');
  const part=(a,b)=>{
    const i=src.indexOf(a),j=src.indexOf(b,i+a.length);
    if(i<0||j<0)throw Error('需更新手势和视角采样入口 '+a);
    return src.slice(i,j);
  };
  const record=new Function('fp','actor',part('actor.lookInput=fp.pitch;','fp.camZ=fp.q.z;'));
  const read=new Function('fp','destId','actInScene',part('function walkingCam(){','let a=fp.bankAim;')+'return actor;} return walkingCam();');
  const ids=Object.keys(P.SPECIES),phases=[0,.084,.273,.503,.716,.891,1];
  const info={ids,phases,rows:{},frames:0,retained:0,turns:0,shifts:0,switches:0,stale:0,example:null};
  const reuses=f=>read(f,()=>null,()=>null)===f._hero;
  for(const [verb] of jobs){
    const row=info.rows[verb]={frames:0,twist:0,old:0,max:0};
    for(const id of ids){
      const p=R.pet(id);
      for(const t of phases){
        const {a,fp}=pose(id,verb,t,{p});
        fp._hero=a;record(fp,a);
        if(!a.depthGrip||!a.frame.rig.style||a.who!==id||a.frame.p!==p)throw Error('错误工位动作 '+verb+' '+id);
        const yaw=fp.yaw,d=Math.abs(a.frame.move.yaw-yaw);
        row.frames++;info.frames++;
        if(!reuses(fp))throw Error('同帧重新生成 '+JSON.stringify([id,verb,t,d]));
        info.retained++;
        if(d>1e-6){
          row.max=Math.max(d,row.max);row.twist++;
          if(!reuses({...fp,_hero:{...a,lookYaw:undefined}})){
            row.old++;info.stale++;
            if(!info.example||d>info.example.d)info.example={d,verb,id,t};
          }
        }
        if(reuses({...fp,yaw:yaw+.005})||reuses({...fp,pitch:fp.pitch-.01}))throw Error('视角被锁 '+verb);
        info.turns+=2;
        if(reuses({...fp,q:{...fp.q,u:fp.q.u+.021}}))throw Error('沿用之前站位 '+verb);
        info.shifts++;
        if(reuses({...fp,p:{d:{species:id==='cat'?'chick':'cat'}}}))throw Error('沿用之前主角 '+verb);
        info.switches++;
      }
    }
    console.log(verb,info.frames,row.twist,row.old);
  }
  if(!info.stale||info.frames!==info.retained)throw Error('未触达已知错例');
  if(out)fs.writeFileSync(out,JSON.stringify(info,null,2));
}
if(require.main===module){
  if(process.argv.includes('--depth'))checkDepth(process.argv[2]);
  else compare(process.argv[2]);
}
