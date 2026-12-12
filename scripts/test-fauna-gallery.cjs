// node scripts/test-fauna-gallery.cjs <证据目录> [逗号分组/all/coats/catalog] [all|dock|dock3|studio] [near] [idle|walk|fly|sit|sleep] [时刻] [blink]
// 同一批临时伙伴分别看主岛实景和固定棚灯三视图。岛上的原住动物另跑 test-resident-atlas。
const fs=require('node:fs'),path=require('node:path');
const {runPlaytest}=require('./playtest-browser.cjs');
const out=path.resolve(process.argv[2]||'dist/fauna-gallery'),which=process.argv[3],mode=process.argv[4]||'all';
if(!['all','dock','dock3','studio'].includes(mode))throw Error('未知的拍摄场地 '+mode);
const groups={
  desert:['camel','camel/bactrian','deer','deer/buck','zebra','antelope'],
  field:['cow','cow/jersey','yak','sheep','sheep/blackface','alpaca','pig'],
  den:['cat','dog','fox','arcticfox','fennec','rabbit','arctichare'],
  woods:['tiger','snowleopard','lion','brownbear','polarbear','otter','capybara'],
  small:['monkey','meerkat','hamster','marmot','hedgehog','porcupine','bat'],
  birds:['parrot/blue','parrot','chick','duck','penguin','seagull','albatross'],
  coast:['dragon','hippo','octopus','seal','frog','crab','turtle','shark','gardeneel']
};
const main=Object.keys(groups);
const pose=process.argv[6]||'idle',time=Number(process.argv[7]??.25),blink=process.argv[8]==='blink';
if(!Number.isFinite(time))throw Error('无效的动作时刻');
const variants={
  color:['cat/mackerel','cat/siamese','cat/black','cat/tux','dog/black','dog/white','fox/arctic','fox/silver'],
  field2:['rabbit/gray','rabbit/dutch','pig/black','pig/spotty','capybara/honey','cow/brown','yak/white','alpaca/brown'],
  woods2:['lion/lioness','tiger/white','brownbear/honey','arcticfox/blue','antelope/tibet','hippo/pygmy','hedgehog/white'],
  small2:['hamster/silver','hamster/pudding','monkey/golden','bat/fruit','chick/brown','chick/white','duck/mallard','duck/yellow'],
  sea:['penguin/fluffy','penguin/emperor','parrot/green','seal/pup','octopus/orange','octopus/purple','shark/whale'],
  creek:['frog/tree','frog/dart','turtle/hawks','crab/hermit','crab/blue','gardeneel/orange']
};
Object.assign(groups,variants,{
  step:['deer','deer/buck','tiger','cat/siamese','cow','yak','camel/bactrian','sheep'],
  flight:['albatross','seagull','duck/mallard','parrot','dragon','bat/fruit'],
  flight2:['duck','duck/yellow','parrot/green','parrot/blue','bat']
});
const names=which==='catalog'?[...main,...Object.keys(variants)]:which==='coats'?Object.keys(variants):which&&which!=='all'?which.split(','):main;
for(const key of names)if(!Object.hasOwn(groups,key))throw Error('未知分组 '+key);
fs.mkdirSync(out,{recursive:true});
const opts={viewport:{width:900,height:620},nativeGPU:process.env.DESKTOPIA_GPU==='1',async setup(page){
  page.setDefaultTimeout(120000);
  await page.addInitScript(()=>{
    let state=147916;
    Math.random=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296);
    window.requestAnimationFrame=()=>0;
  });
}};
runPlaytest(async page=>{
  const renderer=await page.evaluate(async ({dock,near})=>{
    if(!PP.g3.init())throw Error('WebGL2 未初始化');
    const gl=PP.g3.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
    const env=PP.env.get();
    PP.env.get=()=>({...env,time:{...env.time,phase:'day'},fx:{}});
    PP.season=()=>'summer';
    Object.assign(PP.G.save.settings,{fpKeysHide:true,fpFull:true,fpHands:true,fpMouse:false,fpDist:0,fpQ:'fine',pet3d:true,islePix:false});
    PP.setView('isle');PP.isle.sync();
    if(dock){
      await PP.HORIZON.prepare(null).ready;
      PP.isle.fpStart();
      const I=PP.isle,f=I.fpState();
      I.fpDebug.rebuild();
      Object.assign(f.q,{u:24.21,v:near?50.76:52.38,z:.25,lv:1});
      Object.assign(f,{yaw:-Math.PI/2,pitch:near?-.312:-.245,camD:0,air:false,fade:0,auto:null,swim:false,under:false,atPond:false});
    }
    return gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER);
  },{dock:mode!=='studio',near:process.argv[5]==='near'});
  const report={renderer,pose,time,blink,groups:{},species:new Set()};
  const save=(name,image)=>fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(image,'base64'));
  for(const type of (mode==='all'?['dock','studio']:[mode]))for(const key of names){
    const data=await page.evaluate(({ids,type,pose,time,blink})=>{
      const I=PP.isle,g=PP.g3,G=PP.G;
      const triple=type==='dock3',dock=type==='dock'||triple,W=dock?406:392,H=dock?273:258,cols=type==='dock'?2:3;
      const dst=document.createElement('canvas'),ctx=dst.getContext('2d');
      dst.width=cols*W;dst.height=H*(type==='dock'?Math.ceil(ids.length/2):ids.length);
      ctx.fillStyle='#eeede5';ctx.fillRect(0,0,dst.width,dst.height);
      ctx.textAlign='center';ctx.font='14px sans-serif';
      const gl=g.canvas().getContext('webgl2'),rows=[];
      const label=(x,y,id)=>{
        ctx.fillStyle='#334943';ctx.fillText(id,x+W/2,y+H-6);
        if(gl.isContextLost()||gl.getError())throw Error(id+' WebGL 失败');
      };
      for(const [i,id] of ids.entries()){
        const [sp,coat]=id.split('/'),p=PP.Pet.create(sp,coat||PP.SPECIES[sp].coats[0],sp,{shiny:false});
        p.d.lop=false;p.anim=pose;p.t=time;p.blinking=blink?.063:0;
        const flying=pose==='fly'||pose==='glide';
        if(flying)p.airborne=true;
        const title=PP.SPECIES[sp].name+' · '+id;
        if(dock){
          const y=(triple?i:Math.floor(i/cols))*H;
          const canvas=document.createElement('canvas'),c=canvas.getContext('2d');
          canvas.width=G.W;canvas.height=G.H;
          const f=I.fpState(),u=23.83,v=46.53,z=I.fpDebug.surf(u,v,1.13).z;
          const front=Math.atan2(f.q.v-v,f.q.u-u);
          const views=triple?[front,front+Math.PI/4,front+Math.PI/2]:[2.29];
          Object.assign(p,{ip:{u,v,z,lv:1}});
          const oldAll=G.all,oldPets=G.pets;
          try{
            G.all=[f.p,p];G.pets=[f.p,p];
            for(const [view,yaw] of views.entries()){
              const x=(triple?view:i%cols)*W;
              p._3dYaw=yaw;p._3d=false;
              for(let j=0;j<2;j++){f.last=performance.now();I.renderBack(c);I.renderFront(c);}
              if(!p._3d||f._herr||!Number.isFinite(z)||Math.abs(p._3dYaw-yaw)>1e-5)throw Error(id+' 主岛绘制失败 '+f._herr+' '+z);
              const r=I.rect();
              ctx.drawImage(canvas,r.vx0,r.vy0,r.vw,r.vh,x+2,y+2,W-4,H-24);
              label(x,y,title);
            }
            rows.push({sp,coat:p.d.coat,q:[u,v,z],views,rendered:p._3d,homeScale:PP.PET3DM.homeScale?.(sp)??1});
          }finally{G.all=oldAll;G.pets=oldPets;}
        }else{
          for(const [j,yaw] of [Math.PI*.25,.09,-Math.PI*.25].entries()){
            const x=j*W,y=i*H,m=new g.Mesh();
            PP.PET3DM.put(m,p,0,0,flying?1.2:0,yaw,5);
            if(flying&&m.feet?.length)throw Error(id+' 飞行时仍有足印');
            if(!m.p.length||!m.p.every(Number.isFinite))throw Error(id+' 网格异常');
            const n=m.m.length;
            // 镜头沿用 isle3d 正交投影。只以动物当帧的顶点取景，避免飞羽与长尾被切掉。
            let xl=Infinity,xh=-Infinity,yl=Infinity,yh=-Infinity;
            for(let a=0;a<m.p.length;a+=3){
              const u=m.p[a],v=m.p[a+1],z=m.p[a+2];
              const px=2*(u-v),py=(u+v)*.32-z*1.34;
              xl=Math.min(xl,px);xh=Math.max(xh,px);yl=Math.min(yl,py);yh=Math.max(yh,py);
            }
            m.cyl(0,0,-.16,-.055,2.12,2.12,'#d4d9c8',g.MAT.flat,64);
            const gpu=g.upload(m);
            try{
              const w=Math.round(W*1.4),h=Math.round((H-22)*1.4);
              const k=Math.min(w/(xh-xl),h/(yh-yl))*.896;
              const cv=g.draw([gpu],{w,h,k,ox:w*.5/k-(xl+xh)*.5,oy:h*.5/k-(yl+yh)*.5,camC:[0,0],center:[0,0,2.5],radius:18,yaw:0,pitch:[.32,1.34],sun:[.55,-.32,.8],sunCol:[.78,.74,.66],sky:[.65,.68,.75],gnd:[.48,.44,.42],shadow:true,msaa:true,vox:false});
              ctx.fillStyle='#f8f6f0';ctx.fillRect(x+2,y+2,W-4,H-4);ctx.drawImage(cv,x,y,W,H-22);
              label(x,y,title+' · '+n);
              if(!j)rows.push({sp,coat:p.d.coat,vertices:n});
            }finally{g.release(gpu);}
          }
        }
      }
      return {png:dst.toDataURL().split(',')[1],rows};
    },{ids:groups[key],type,pose,time,blink});
    save(type+'-'+key,data.png);
    report.groups[type+'-'+key]=data.rows;
    for(const row of data.rows)report.species.add(row.sp);
    console.error(type,key,data.rows.length);
  }
  report.species=[...report.species];
  if(which==='catalog'){
    const expected=await page.evaluate(()=>Object.keys(PP.PET3DM.SP)
      .flatMap(sp=>PP.SPECIES[sp].coats.map(coat=>sp+'/'+coat)).sort());
    report.catalog={};
    for(const type of (mode==='all'?['dock','studio']:[mode])){
      const seen=Object.entries(report.groups).filter(([key])=>key.startsWith(type+'-'))
        .flatMap(([,rows])=>rows.map(r=>r.sp+'/'+r.coat)).sort();
      if(JSON.stringify(seen)!==JSON.stringify(expected))throw Error(type+' 常规毛色覆盖有缺失或重复');
      report.catalog[type]=seen.length;
    }
  }
  fs.writeFileSync(path.join(out,'gallery-'+mode+'.json'),JSON.stringify(report,null,2));
  return {renderer,pose,time,blink,groups:Object.keys(report.groups).length,species:report.species.length,catalog:report.catalog};
},opts).catch(e=>{console.error(e);process.exitCode=1;});
