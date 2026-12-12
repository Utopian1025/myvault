// node scripts/test-fauna-gallery.cjs <证据目录> [逗号分组] [all|dock|studio] [near]
// 同一批临时伙伴分别看主岛实景和固定棚灯三视图。岛上的原住动物另跑 test-resident-atlas。
const fs=require('node:fs'),path=require('node:path');
const {runPlaytest}=require('./playtest-browser.cjs');
const out=path.resolve(process.argv[2]||'dist/fauna-gallery'),which=process.argv[3],mode=process.argv[4]||'all';
const groups={
  desert:['camel','camel/bactrian','deer','deer/buck','zebra','antelope'],
  field:['cow','cow/jersey','yak','sheep','sheep/blackface','alpaca','pig'],
  den:['cat','dog','fox','arcticfox','fennec','rabbit','arctichare'],
  woods:['tiger','snowleopard','lion','brownbear','polarbear','otter','capybara'],
  small:['monkey','meerkat','hamster','marmot','hedgehog','porcupine','bat'],
  birds:['parrot/blue','parrot','chick','duck','penguin','seagull','albatross'],
  coast:['dragon','hippo','octopus','seal','frog','crab','turtle','shark','gardeneel']
};
const names=which&&which!=='all'?which.split(','):Object.keys(groups);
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
  const report={renderer,groups:{},species:new Set()};
  const save=(name,image)=>fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(image,'base64'));
  for(const type of (mode==='all'?['dock','studio']:[mode]))for(const key of names){
    const data=await page.evaluate(({ids,type})=>{
      const I=PP.isle,g=PP.g3,G=PP.G;
      const dock=type==='dock',W=dock?406:392,H=dock?273:258,cols=dock?2:3;
      const dst=document.createElement('canvas'),ctx=dst.getContext('2d');
      dst.width=cols*W;dst.height=H*(dock?Math.ceil(ids.length/2):ids.length);
      ctx.fillStyle='#eeede5';ctx.fillRect(0,0,dst.width,dst.height);
      ctx.textAlign='center';ctx.font='14px sans-serif';
      const gl=g.canvas().getContext('webgl2'),rows=[];
      const label=(x,y,id)=>{
        ctx.fillStyle='#334943';ctx.fillText(id,x+W/2,y+H-6);
        if(gl.isContextLost()||gl.getError())throw Error(id+' WebGL 失败');
      };
      for(const [i,id] of ids.entries()){
        const [sp,coat]=id.split('/'),p=PP.Pet.create(sp,coat||PP.SPECIES[sp].coats[0],sp,{shiny:false});
        p.d.lop=false;p.anim='idle';p.t=.25;p.blinking=0;
        const title=PP.SPECIES[sp].name+' · '+id;
        if(dock){
          const x=i%cols*W,y=Math.floor(i/cols)*H;
          const canvas=document.createElement('canvas'),c=canvas.getContext('2d');
          canvas.width=G.W;canvas.height=G.H;
          const f=I.fpState(),u=23.83,v=46.53,z=I.fpDebug.surf(u,v,1.13).z;
          Object.assign(p,{ip:{u,v,z,lv:1},_3dYaw:2.29});
          const oldAll=G.all,oldPets=G.pets;
          try{
            G.all=[f.p,p];G.pets=[f.p,p];
            for(let j=0;j<2;j++){f.last=performance.now();I.renderBack(c);I.renderFront(c);}
            if(!p._3d||f._herr||!Number.isFinite(z))throw Error(id+' 主岛绘制失败 '+f._herr+' '+z);
            const r=I.rect();
            ctx.drawImage(canvas,r.vx0,r.vy0,r.vw,r.vh,x+2,y+2,W-4,H-24);
            label(x,y,title);
            rows.push({sp,coat:p.d.coat,q:[u,v,z],rendered:p._3d,homeScale:PP.PET3DM.homeScale?.(sp)??1});
          }finally{G.all=oldAll;G.pets=oldPets;}
        }else{
          for(const [j,yaw] of [Math.PI*.25,.09,-Math.PI*.25].entries()){
            const x=j*W,y=i*H,m=new g.Mesh();
            PP.PET3DM.put(m,p,0,0,0,yaw,5);
            if(!m.p.length||!m.p.every(Number.isFinite))throw Error(id+' 网格异常');
            const n=m.m.length;
            m.cyl(0,0,-.16,-.055,2.12,2.12,'#d4d9c8',g.MAT.flat,64);
            const gpu=g.upload(m);
            try{
              const k=Math.min(W/(j===2?14:11.6),H/8.4)*1.4,w=Math.round(W*1.4),h=Math.round((H-22)*1.4);
              const cv=g.draw([gpu],{w,h,k,ox:w*.5/k,oy:h*.5/k+3.3,camC:[0,0],center:[0,0,2.5],radius:18,yaw:0,pitch:[.32,1.34],sun:[.55,-.32,.8],sunCol:[.78,.74,.66],sky:[.65,.68,.75],gnd:[.48,.44,.42],shadow:true,msaa:true,vox:false});
              ctx.fillStyle='#f8f6f0';ctx.fillRect(x+2,y+2,W-4,H-4);ctx.drawImage(cv,x,y,W,H-22);
              label(x,y,title+' · '+n);
              if(!j)rows.push({sp,coat:p.d.coat,vertices:n});
            }finally{g.release(gpu);}
          }
        }
      }
      return {png:dst.toDataURL().split(',')[1],rows};
    },{ids:groups[key],type});
    save(type+'-'+key,data.png);
    report.groups[type+'-'+key]=data.rows;
    for(const row of data.rows)report.species.add(row.sp);
    console.error(type,key,data.rows.length);
  }
  report.species=[...report.species];
  fs.writeFileSync(path.join(out,'gallery-'+mode+'.json'),JSON.stringify(report,null,2));
  return {renderer,groups:Object.keys(report.groups).length,species:report.species.length};
},opts).catch(e=>{console.error(e);process.exitCode=1;});
