// node scripts/test-hearth-play.cjs OUT 952 654 --fine --beakers [--species=hippo] [--recipe=melonslush]
// --recipe=onigiri、milkbread 或五种汤。用 --courses=fishsoup,lavendertea --rise --step 同一席连续测试。
// 在正式的餐桌上端起陶盏。转向不推进游戏时间，分别检查两只杯耳、余量与真实镜头。
'use strict';
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
module.exports=async function play(page,out,snap,checks,course){
  const courses=process.argv.find(x=>x.startsWith('--courses='))?.slice(10);
  if(!course&&courses){
    assert(process.argv.includes('--rise')&&process.argv.includes('--step'),'每次换菜之前先验证起身交还');
    const runs=[];
    for(const id of courses.split(',')){
      assert(/^[a-z]+$/.test(id)&&!runs.some(r=>r.dish==='d_'+id));
      const folder=path.join(out,id),begin=checks.length;
      fs.mkdirSync(folder,{recursive:true});
      // 上一餐用左侧跟拍观察起身，视线此时掠过墙边。保持在走道，主动转回眼位后再对桌。
      if(runs.length)await page.evaluate(()=>{
        const {f}=window.hk;
        PP.isle.orbit(null);PP.G.save.settings.fpDist=f.camD=0;f._cam=f._camT=null;
      });
      runs.push(await play(page,folder,(tag,step)=>snap(id+'/'+tag,step),checks,id));
      assert(checks.length>begin);
    }
    return {runs};
  }
  const option=(name,fallback)=>process.argv.find(x=>x.startsWith('--'+name+'='))?.split('=')[1]||fallback;
  const species=option('species','hippo'),dish='d_'+(course||option('recipe','melonslush')),samples=[],start=checks.length;
  const fork=dish==='d_milkbread'||dish==='d_onigiri',soup=/^d_(?:carrotsoup|fishsoup|cornsoup|peasoup|glowstew)$/.test(dish);
  const firstPart=fork?'plate':soup?'bowl':'beaker';
  const bands=process.argv.includes('--digit-bands');
  await page.evaluate(({species,dish,bands})=>{
    // 仅诊断时给真实指面按趾节上色，蓝为手掌、红为拇指，其余由指序区分。
    // 在第一次提交前换成独立模板，坐标、衣料、灯光和控制帧均保持原样。
    if(bands){
      const body=PP.FOLK_BODY,put=body.putHero,copies=new WeakMap();
      function paint(t){
        const c=t.C.slice(),indexes={};
        const colors={paw:[.19,.52,.91],thumb:[.99,.24,.091],finger0:[.22,.82,.31],finger1:[.97,.66,.054],finger2:[.91,.18,.78]};
        const shade=[.92,.375,.819,.357,.749,.277,.72,.889];
        for(let i=0;i<t.muscle.length;i++){
          const k=t.slots[t.muscle[i]],key=k.replace(/[LR]/g,''),rgb=colors[key];
          if(!rgb)continue;
          const start=indexes[k]??=i,n=key==='paw'?16:key==='thumb'?12:10;
          const row=Math.floor((i-start)/n),value=shade[row]??.222;
          for(let j=0;j<3;j++)c[3*i+j]=value*rgb[j];
        }
        const e=t.handEdges;
        for(let i=0;i<e.length;i+=4)for(let j=0;j<3;j++)c[e[i]+j]=.387*(c[e[i+1]+j]+c[e[i+2]+j]);
        const copy={...t,C:c};copies.set(t,copy);return copy;
      }
      body.putHero=(m,p,f,eyes)=>{
        if(!f?.humanoid||p!==f.p)return put(m,p,f,eyes);
        const skin=body.clothPose(f),tmp=skin.t,grip=skin.grip;
        skin.t=copies.get(tmp)||paint(tmp);skin.grip=null;
        try{return put(m,p,f,eyes);}finally{skin.t=tmp;skin.grip=grip;}
      };
    }
    const {f,begin,check}=window.hk;
    // 游戏时间由 D.tick 推进。静止重取第三视角时，读图和写盘耗时不能使呼吸和眨眼先走几帧。
    let now=performance.now();window.hk.advanceCup=d=>{now+=1000*d;};performance.now=()=>now;
    const coat=PP.SPECIES[species].coats[0],adopted=PP.Pet.create(species,coat,'客人');
    Object.assign(f.p.d,{species,coat});f.p.pal=adopted.pal;f.p.n.hunger=0;
    for(const id of Object.keys(PP.LIFE.DISH)){
      const name='d_'+id,n=PP.econ.count(name);
      if(n)check(PP.econ.give(name,-n),'清空实验餐具 '+name);
    }
    delete f.p.d.plate;
    check(PP.econ.give(dish,1),'未装盘 '+dish);begin(143,false);
  },{species,dish,bands});
  if(process.argv.includes('--walk-seats'))await require('./test-meal-walk.cjs')(page,out,snap,dish);
  const turn=rad=>page.evaluate(rad=>{
    const {f}=window.hk;
    PP.isle.orbit(rad?{yaw:f.yaw+rad,pitch:-.459}:null);
    PP.G.save.settings.fpDist=f.camD=rad?3.86:0;
    f._cam=f._camT=null;
  },rad);
  const see=async(name,delta,mode)=>{
    if(delta)await page.evaluate(d=>window.hk.advanceCup(d),delta);
    const item=await snap(name,delta?[delta]:[]);assert.equal(item.state,mode);
    const row=await page.evaluate(()=>{
      const {f,D}=window.hk,a=f._hero,h=f.hearth,cam=D.camera();
      return {time:h.time,clock:h.t,actorTime:a.frame.t,head:a.frame.headMove.pitch,look:[f.yaw,f.pitch],dish:h.dish,half:h.half,contact:h.contact,taste:a.taste,
        grip:a.contact,lip:a.toMouth,mouth:a.mouthWorld,third:cam.third,view:cam.eye,
        cup:a.objects[0]?.at,tools:a.objects.filter(x=>x.key==='spoon'||x.key==='fork').map(x=>x.at),parts:a.objects.map(o=>o.key),origin:a.frame.origin,
        held:PP.econ.tableLeft(f.p)||null,stock:PP.econ.count(h.dish)};
    });
    assert.equal(row.dish,dish);assert.equal(row.parts[0],firstPart);
    if(fork||soup)assert(row.parts.includes(fork?'fork':'spoon'),'右手器具缺失');
    assert(row.grip.every(x=>x<.004),'手没有落在杯把上');
    if(row.taste>=.99){
      if(fork||soup)assert(row.lip>.009&&row.lip<.082,'餐叉或匙口不在嘴边 '+row.lip);
      else assert(row.lip<.04,'双耳盏没有到嘴边 '+row.lip);
    }
    samples.push({name,...row});fs.writeFileSync(path.join(out,'frames.json'),JSON.stringify(samples,null,2));return row;
  };
  const lip=async(name)=>{
    if(fork||soup){
      await see(name+'-reach',.218,'bite');await see(name+'-cut',.121,'bite');
      await see(name+'-lift',.158,'bite');await see(name+'-near',.211,'bite');
    }
    const eyes=await see(name+'-eyes',fork||soup?.164:.872,'bite');assert(eyes.taste>=.99);
    for(const d of [-1,1]){
      await turn(d*1.356);
      const row=await see(name+(d>0?'-right':'-left'),0,'bite');
      assert(row.third>0,'退入双眼');
      for(const key of ['mouth','cup','origin'])assert(Math.hypot(...row[key].map((v,j)=>eyes[key][j]-v))<.001,'侧视漂移 '+key+' '+JSON.stringify({eyes,row}));
    }
    await turn(0);return eyes;
  };
  const step=process.argv.includes('--step');
  await page.keyboard.press('e');
  if(step){
    await turn(1.326);
    for(const [i,d] of [.011,.173,.092,.076,.107,.142].entries()){
      const taking=await see('00-step-'+i,d,'plate');
      assert.equal(taking.stock,1);assert(taking.third,'就座时未使用第三视角');
    }
    await turn(0);
  }
  const table=await see('01-ready',1.136-(step?.601:0),'plate');assert.equal(table.stock,1);
  await page.keyboard.press('e');const first=await lip('02-full');assert.equal(first.stock,1);
  const swallowed=await see('03-sip',.1,'bite');assert.equal(swallowed.stock,0);assert.equal(swallowed.held,dish);
  const half=await see('04-half',.641,'plate');assert(half.half);
  await page.keyboard.press('Escape');
  if(step){
    const carrying=await see('04-half-away',.264,'rise');
    assert(carrying.half&&carrying.held===dish&&carrying.stock===0);
    assert.deepEqual(carrying.parts,half.parts,'离席时食物或餐具先消失');
    const off=await snap('04-half-off',[.395]);assert.equal(off.state,'-');
  }
  await page.evaluate(()=>{const {begin}=window.hk;PP.save.write();begin(143,false);});
  await page.keyboard.press('e');const again=await see('05-resume',1.075,'plate');
  assert(again.half&&again.stock===0&&again.held===dish);
  await page.keyboard.press('e');const final=await lip('06-last');assert(final.half);
  await see('07-sip',.111,'bite');const empty=await see('08-empty',.627,'empty');
  assert.equal(empty.held,null);assert.deepEqual(empty.parts,[firstPart,...(fork||soup?[fork?'fork':'spoon']:[])]);
  if(process.argv.includes('--rise')){
    await page.keyboard.press('e');
    if(step)await turn(-1.326);
    for(const [name,dt] of [['09-away',.182],['10-turn',.196],['11-up',.189]]){
      const leaving=await see(name,dt,'rise');
      assert.deepEqual(leaving.parts,empty.parts);assert.equal(leaving.stock,0);assert.equal(leaving.held,null);
    }
    const done=await snap('12-stand',[.127]);assert.equal(done.state,'-');
    assert(await page.evaluate(()=>!window.hk.f.hearth&&!window.hk.f._hero.objects.some(o=>['plate','bowl','beaker','spoon','fork'].includes(o.key))));
  }
  const result={species,dish,samples,checks:checks.slice(start)};
  fs.writeFileSync(path.join(out,'cup.json'),JSON.stringify(result,null,2)+'\n');
  return {species,dish,shots:samples.length,first:first.lip,last:final.lip};
};
