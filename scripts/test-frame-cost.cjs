// 实测玩家主循环和 GPU 提交。帧率窗口内不主动读像素，不以提交耗时代替显示节拍。
// node scripts/test-frame-cost.cjs out [castle,workshop,forest,lake,...] [900x600] [ms] [play,still,third,map,orbit,crystal,spinning,bench,air]
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const [out,ids='castle,forest,lake,sea,metro,brook',size='900x600',duration='3750',runs='play,bench']=process.argv.slice(2);
const [width,height]=size.split('x').map(Number);
assert(+duration>=600&&width>=380&&height>=258);
if(out)fs.mkdirSync(out,{recursive:true});
runPlaytest(async page=>{
  const spec=await page.evaluate(async()=>{
    const P=window.PP,I=P.isle,G=P.g3;
    if(!G.init()||!await G.fullWorld())throw Error('WebGL unavailable');
    const gl=G.canvas().getContext('webgl2');
    const debug=gl.getExtension('WEBGL_debug_renderer_info');
    const driver=gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL||gl.RENDERER);
    if(/swiftshader|software|warp|llvmpipe|basic render/i.test(driver))throw Error(driver);
    const S=P.G.save.settings;
    P.season=()=>'summer';
    const env=P.env.get();
    P.env.get=()=>({...env,time:{...env.time,phase:'day'},fx:{}});
    Object.assign(S,{fpHands:true,fpMouse:false,fpMap:true,fpFull:true,fpKeysHide:true,fpDist:0,islePix:false,fpQ:'fine'});
    if(!P.JOURNEY.enter(true))throw Error('展开游戏失败');
    const now=()=>performance.now();
    const run=window.cost={rows:null,phase:'',scene:null};
    const back=I.renderBack,draw=G.draw,upload=G.upload;
    let row=null;
    G.draw=function(s,o){
      if(row&&(o.fp||o.crystal)&&!o.pickAt&&!o.occ&&!o.mode&&!o.scissor){
        run.scene=[s,o];row.w=o.w;row.h=o.h;row.msaa=!!o.msaa;
        row.contact=o.contactShadows!==false;
        row.third=o.fp?.third||0;
        const triangles=u=>{
          const spans=o.crystal&&u?.globeRanges?.[o.crystal.submerged?'wet':'dry'];
          return spans?spans.reduce((n,v)=>n+v.n,0):(u?.count||0);
        };
        row.tri=s.reduce((n,u)=>n+triangles(u)+(u?.actors||[]).reduce((v,t)=>v+t.shape.count,0),0)/3;
        row.motion=s.filter(u=>u?.stream).reduce((n,u)=>n+u.count+(u.actors||[]).reduce((v,t)=>v+t.shape.count,0),0)/3;
      }
      if(!row)return draw.apply(this,arguments);
      const t=now(),ret=draw.apply(this,arguments);
      if(o.pickAt){row.pick+=now()-t;row.picks++;}
      else{row.submit+=now()-t;row.draws++;}
      return ret;
    };
    G.upload=function(){
      if(!row)return upload.apply(this,arguments);
      const t=now(),ret=upload.apply(this,arguments);row.upload+=now()-t;return ret;
    };
    const wrap=(obj,key,name)=>{
      const fn=obj?.[key];
      if(!fn)return;
      obj[key]=function(){
        if(!row)return fn.apply(this,arguments);
        const t=now(),ret=fn.apply(this,arguments);row[name]+=now()-t;return ret;
      };
    };
    for(const obj of [P.DEST,P.FORT])wrap(obj,'dyn','dyn');
    for(const method of ['panel','border','base','edge','pilot','badge','route'])wrap(P.ATLAS,method,'atlas');
    I.renderBack=function(ctx){
      if(!run.rows||!I.fpState())return back.apply(this,arguments);
      const f=I.fpState(),start=now();
      row={start,w:0,h:0,msaa:null,tri:0,motion:0,submit:0,draws:0,pick:0,picks:0,dyn:0,upload:0,atlas:0};
      if(['play','third'].includes(run.phase))f.yaw=run.facing+.48*Math.sin((start-run.begin)*.0022);
      if(run.phase==='spinning'){
        const dt=(start-run.begin)*.00147;
        P.G.save.settings.crystalAngle={yaw:-.28+dt,pitch:.24+.361*Math.sin(dt)};
      }
      if(run.phase==='orbit'){
        const dt=(start-run.begin)*.00147;
        I.orbit({yaw:-.28+dt,pitch:-.24+.361*Math.sin(dt)});
      }
      const ret=back.apply(this,arguments);
      row.cpu=now()-start;
      if(f._herr)throw Error(f._herr);
      row.other=row.cpu-row.submit-row.pick-row.dyn-row.upload-row.atlas;
      run.rows.push(row);row=null;
      return ret;
    };
    return {driver,viewport:[innerWidth,innerHeight],dpr:devicePixelRatio,samples:gl.getParameter(gl.MAX_SAMPLES)};
  });
  console.error('PLAYTEST frame spec',JSON.stringify(spec));
  const report=[];
  for(const id of ids.split(',')){
    const data=await page.evaluate(async ({name,ms,runs})=>{
      const P=window.PP,I=P.isle,G=P.g3,D=I.fpDebug,S=P.G.save.settings,run=window.cost;
      const id=(name==='castle'||name==='workshop')?null:name;
      const gl=G.canvas().getContext('webgl2');
      const now=()=>performance.now(),round=x=>Math.round(x*100)/100;
      const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
      const delay=async n=>{const end=now()+n;while(now()<end)await frame();};
      const valid=()=>{const code=gl.getError();if(code||gl.isContextLost())throw Error(name+' WebGL error '+code);};
      if(D.mapState())D.mapToggle();
      S.fpDist=0;
      await Promise.all([P.HORIZON.prepare(id).ready,P.ATLAS.warm(id,1).ready]);
      const t0=now();
      I.travel(id);D.rebuild();
      const prep=now()-t0;
      const f=I.fpState();f.freeMouse=false;f.mx=f.my=null;f.keys.clear();f.auto=null;
      if(name==='workshop'){
        // 实际站在操作台前，包含悬灯、晾架、器皿与透过外廊的远景。
        const u=35.32,v=2.39,{z}=D.surf(u,v,P.FORT.Z[1]+.7);
        if(!Number.isFinite(z)||D.blocked(u,v,z))throw Error('workshop bench blocked');
        Object.assign(f.q,{u,v,z,lv:1});
        Object.assign(f,{safe:{...f.q},okUV:[u,v,z],yaw:Math.atan2(1.87-v,37.47-u),pitch:-.092,
          swim:false,air:false,under:false,glide:false,pose:null,stuckT:0,lastP:null,vz:0,camD:0});
      }
      const current=f.yaw,summary={name,setupMs:round(prep),runs:[]},raw={};
      if(name==='workshop')summary.eye={...f.q,yaw:current,pitch:f.pitch};
      const percentile=(xs,q)=>round([...xs].sort((a,b)=>a-b)[Math.min(xs.length-1,Math.floor(q*xs.length))]||0);
      const avg=xs=>round(xs.reduce((a,b)=>a+b,0)/Math.max(xs.length,1));
      const settled=async()=>{
        const start=now();
        while(P.WORLD_WINDOW?.transition?.()){
          if(now()-start>18000)throw Error(name+' stuck in transition');
          await delay(35);
        }
      };
      await settled();await delay(920);valid();
      for(const phase of runs.split(',')){
        if(phase==='bench')continue;
        const globe=phase==='crystal'||phase==='spinning';
        if(f.orbit)I.orbit(null);
        if(globe!==!!S.planetView){I.crystalView(globe);await settled();}
        if(!!D.mapState()!==(phase==='map'))D.mapToggle();
        S.fpDist=phase==='third'?11:phase==='orbit'?7:0;
        f.yaw=current;run.facing=current;
        run.phase=phase;run.begin=now();run.rows=[];
        await delay(phase==='third'?1180:690);
        const startSamples=P.CRYSTAL?.report?.samples||0;
        run.begin=now();run.rows=[];
        await delay(ms);
        const rows=run.rows;run.rows=null;
        if(rows.length<4)throw Error(name+' '+phase+' only '+rows.length+' frames');
        if((I.dest()||null)!==id||I.fpState()!==f||f.swim)throw Error(name+' changed world during measure');
        valid();
        const delta=rows.slice(1).map((r,i)=>r.start-rows[i].start);
        const fps=(rows.length-1)*1000/(rows.at(-1).start-rows[0].start);
        const count=key=>rows.reduce((n,r)=>n+r[key],0);
        const modes={};
        for(const r of rows){
          const o=r.w?r.w+'x'+r.h+(r.msaa?' AA':'')+(r.contact?' AO':''):'cache';
          modes[o]=(modes[o]||0)+1;
        }
        const costs=Object.fromEntries(['cpu','dyn','upload','submit','pick','atlas','other','tri','motion','third'].map(k=>[k,avg(rows.map(r=>r[k]||0))]));
        const line={phase,fps:round(fps),p50:percentile(delta,.5),p95:percentile(delta,.95),p99:percentile(delta,.99),max:percentile(delta,1),slow:delta.filter(t=>t>52).length,stalls:delta.filter(t=>t>100).length,n:rows.length,modes,costs,draws:count('draws'),picks:count('picks')};
        if(globe){
          line.modelRate=round(1000*rows.filter(q=>q.w).length/(ms||1));
          line.castRate=round(1000*((P.CRYSTAL.report.samples||0)-startSamples)/(ms||1));
          if(line.modelRate<1)throw Error(name+' 水晶球停止更新');
        }
        summary.runs.push(line);raw[phase]=rows;
        console.log('PLAYTEST cadence',name,phase,JSON.stringify(line));
      }
      if(D.mapState())D.mapToggle();
      if(f.orbit)I.orbit(null);
      if(S.planetView){I.crystalView(false);await settled();}
      f.yaw=current;S.fpDist=0;
      if(runs.split(',').some(key=>key==='bench'||key==='air')){
        // 同一已上传场景、静止镜头，锁住对象与光照。每组末尾才读一个像素，包含 GPU 完成时间。
        run.phase='still';run.rows=[];
        await delay(730);run.rows=null;
        const [scene,opts]=run.scene;
        if(!scene||!opts.fp)throw Error(name+' missing render');
        const pixel=new Uint8Array(4);
        const wait=()=>gl.readPixels(1,1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
        const options=[
          ['current',{}],
          ['native',{w:innerWidth,h:innerHeight,msaa:true}],
          ['native-no-ao',{w:innerWidth,h:innerHeight,msaa:true,contactShadows:false}],
          ['native-no-aa',{w:innerWidth,h:innerHeight,msaa:false}],
          ['native-no-predepth',{w:innerWidth,h:innerHeight,msaa:true,preDepth:false}],
          ['native-no-move',{w:innerWidth,h:innerHeight,msaa:true,motionShadows:false}],
          ['85pct',{w:Math.round(.85*innerWidth),h:Math.round(.85*innerHeight),msaa:true}],
          ['ssaa',{w:Math.round(1.5*innerWidth),h:Math.round(1.5*innerHeight),msaa:true}]
        ];
        if(runs.split(',').includes('air')){
          // 同一站位、同一批模型和光照。在同一个渲染上下文内轮换次序，单独测云层与群岛。
          await P.AIRWAYS.warm(P.isle.dest());
          const L=P.SKYLANDS,paint=L.draw,eye=L.globalEye;
          const sets={full:[],cloud:[],old:[]};
          const labels=Object.keys(sets);
          const o={...opts,msaa:true,w:innerWidth,h:innerHeight};
          try{
            for(let j=0;j<10;j++){
              for(let n=0;n<3;n++){
                const k=labels[(j+(j%2===1?-n:n)+3)%3];
                L.draw=k==='full'?paint:()=>{};
                L.globalEye=k==='old'?()=>null:eye;
                G.draw(scene,o);wait();valid();
                const t0=now();
                for(let r=0;r<5;r++)G.draw(scene,o);
                wait();
                if(j)sets[k].push(round((now()-t0)/5));
              }
            }
          }finally{L.draw=paint;L.globalEye=eye;}
          summary.air=Object.keys(sets).map(k=>({k,p50:percentile(sets[k],.5),p75:percentile(sets[k],.75),values:sets[k]}));
          console.log('PLAYTEST air',name,JSON.stringify(summary.air));
          if(!runs.split(',').includes('bench'))options.length=0;
        }
        const bench=[];
        for(const [label,patch] of options){
          const o={...opts,...patch};
          G.draw(scene,o);G.draw(scene,o);wait();valid();
          const vals=[];
          for(let i=0;i<3;i++){
            const start=now();
            for(let j=0;j<4;j++)G.draw(scene,o);
            wait();vals.push(round((now()-start)/4));
          }
          valid();bench.push({label,ms:percentile(vals,.5),vals,w:o.w,h:o.h});
        }
        G.draw(scene,opts);wait();valid();
        summary.bench=bench;
        console.log('PLAYTEST gpu',name,JSON.stringify(Object.fromEntries(bench.map(b=>[b.label,b.ms]))));
      }
      run.scene=null;
      return {raw,summary};
    },{name:id,ms:+duration,runs});
    if(out)fs.writeFileSync(path.join(out,id+'.json'),JSON.stringify({spec,...data},null,2));
    report.push(data.summary);
  }
  if(out)fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify({spec,report},null,2));
  return {spec,report};
},{viewport:{width,height}}).catch(e=>{console.error(e);process.exitCode=1;});
