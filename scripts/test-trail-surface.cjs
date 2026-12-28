// 调试地表。只在隔离页面编译时为片元增加观测出口，正式渲染器不携带调试读回。
// node scripts/test-trail-surface.cjs <out> [sea,beach,forest] [--probe | --rainprobe] [--rain=0.8] [--before=历史isle3d.js]
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {runPlaytest}=require('./playtest-browser.cjs');
const [folder,list='sea',...args]=process.argv.slice(2),out=path.resolve(folder);
const rainprobe=args.includes('--rainprobe'),weather=args.find(a=>a.startsWith('--rain='))?.slice(7);
const probe=args.includes('--probe')||rainprobe,before=args.find(a=>a.startsWith('--before='))?.slice(9);
const mode=rainprobe?['world','outdoor','raw','lighting','lamp','mist','strength','nocolor','before','cover','geo','uv']:['world','surface','material','slope','ao','sun','trace','voxel','light','cloud','kind','depth','wet'];
const UV='(vW.xy-vec2(24.))/104.+.5';
const codes=rainprobe?['lit','vec3(surveyDry)','c','lit','lamps','vec3(sh,L,aoK)',
  'vec3(float(uWetOutside),uRain,uPost)','vec3(length(lit)/max(.01,length(c)))','surveyStart',
  'vec3(clamp(.5+surveyEdge,0.,1.))','vec3(n.z,n.xy*.5+.5)','vec3(fract(('+UV+')*vec2(textureSize(uCanopy,0))),0.)']:['lit','vC','c','n*.5+.5','vec3(aoK)','vec3(sh)','vec3(contact)','vec3(skyV)','vec3(nl)','amb',
  'm==7?vec3(.98,.63,.395):m==4?vec3(.49,.65,.33):m==28?vec3(.275,.298,.211):m==18?vec3(.629,.237,.823):vec3(.168)',
  'vec3(fract(vW.z*.3125))','vec3(float(inWater))'];
fs.mkdirSync(out,{recursive:true});
const time=11,setup=async page=>{
  page.setDefaultTimeout(135000);
  await page.addInitScript(({hour,dbg,snippet})=>{
    window.requestAnimationFrame=()=>0;
    const Native=Date,zero=+new Native(2026,6,18,hour,36);
    window.Date=class extends Native{
      constructor(...a){super(...(a.length?a:[zero+performance.now()]));}
      static now(){return zero+performance.now();}
    };
    let seed=2072;
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    if(!dbg)return;
    const proto=WebGL2RenderingContext.prototype,compile=proto.shaderSource,use=proto.useProgram;
    window.measureLayer=0;window.instrumented=0;const map=new WeakMap();
    proto.shaderSource=function(shader,src){
      if(src.includes('if(uPost>0.0){')&&src.includes('out vec4 o;')){
        src=src.replace('out vec4 o;','uniform highp int uSurvey; out vec4 o;').replace('if(uPost>0.0){',snippet+'\nif(uPost>0.0){');
        src=src.replace('if(uWetOutside &&','vec3 surveyStart=lit;float surveyDry=-.2,surveyEdge=-.6;if(uWetOutside &&')
          .replace('if(outdoor>0.){','surveyDry=outdoor; surveyEdge=176.-256.*textureLod(uCanopy,coverUV,0.).r-vW.z; if(outdoor>0.){');
        window.instrumented++;
      }
      compile.call(this,shader,src);
    };
    proto.useProgram=function(p){
      use.call(this,p);
      if(!p)return;
      if(!map.has(p))map.set(p,this.getUniformLocation(p,'uSurvey'));
      const k=map.get(p);
      if(k)this.uniform1i(k,window.measureLayer);
    };
  },{hour:time,dbg:probe,snippet:codes.slice(1).map((v,i)=>'if(uSurvey=='+(i+1)+' && uPick<.5){o=vec4('+v+',1.);return;}').join('\n')});
  if(before)await page.route('**/js/isle3d.js',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync(before,'utf8')}));
};
async function audit(page){
  const records=[];
  const driver=await page.evaluate(async weather=>{
    const P=PP,I=P.isle;
    if(!P.g3.init())throw Error('WebGL2');
    Object.assign(P.G.save.settings,{quiet:true,sound:false,ambient:false,fpKeysHide:true,fpFull:true,fpHands:true,fpDist:0,
      fpMouse:false,isleBg:true,fpQ:'fine',fpAdaptive:false,islePix:false});
    if(weather!=null){
      const sky=P.env.get(),rain=Number(weather);
      P.env.get=()=>({...sky,fx:{...sky.fx,rain,snow:0,storm:false,wind:0}});
    }
    P.setView('isle');I.sync();I.fpStart();
    const gl=P.g3.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
    if(!await P.g3.fullWorld()||P.g3.worldStage()!=='full')throw Error('完整材质未加载');
    const surface=document.createElement('canvas');
    surface.width=P.G.W;surface.height=P.G.H;
    const ctx=surface.getContext('2d');
    const D=I.fpDebug;
    window.station=async id=>{
      if(P.HORIZON)await P.HORIZON.prepare(id).ready;
      if(I.dest()!==id)I.travel(id);
      const f=I.fpState();
      D.rebuild();D.nav();
      f.keys.clear();f.auto=null;f.mx=f.my=null;f.fade=0;f.orbit=null;
      for(let j=0;j<18;j++)D.tick(1/30);
      let positions=[];
      if(id==='sea'){
        positions.push([17.439,30.409,1.50,-1.976,-.955],[17.439,30.409,1.50,-1.856,-.6],[17.439,30.409,1.50,-1.323,-1.24]);
      }else{
        const [x,y]=P.DEST.roads(id).filter(([x,y])=>y<41&&y>21)[0]||[24,36];
        D.go(x,y,1);
        for(let j=0;j<900&&f.auto;j++)D.tick(1/30);
        for(const y of [f.yaw,f.yaw+2.094,f.yaw+4.188])positions.push([f.q.u,f.q.v,f.q.z,y,-.894]);
      }
      window.cut=(p,l)=>{
        const [u,v,z,yaw,pitch]=positions[p];
        if(l===0){
          Object.assign(f.q,{u,v,z,lv:1});
          Object.assign(f,{yaw,pitch,air:false,swim:false,under:false,crouch:false,crouchT:false,vz:0,camZ:z,bankAim:null,
            _hero:null,_cam:null,_camT:null,waitPick:null,aim:null,waterPose:null,eyeH:null});
          for(let i=0;i<8;i++)D.tick(1/30);
        }
        window.measureLayer=l;
        f.last=performance.now();ctx.clearRect(0,0,surface.width,surface.height);
        I.renderBack(ctx);I.renderFront(ctx);
        if(f._err||f._herr||gl.getError()||gl.isContextLost())throw Error(f._err||f._herr||'GL ERROR');
        const a=P.g3.canvas(),cam=D.camera();
        return {id,p,l,weather:D.wfx(id),where:{...f.q},yaw:f.yaw,pitch:f.pitch,eye:cam.eye,stage:P.g3.worldStage(),width:a.width,height:a.height,
          instrumented:window.instrumented||0,png:a.toDataURL('image/png').split(',')[1]};
      };
      return positions;
    };
    return gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER);
  },weather);
  assert(!/software|swiftshader/i.test(driver));
  for(const id of list.split(',')){
    const stations=await page.evaluate(x=>station(x),id);
    for(let j=0;j<stations.length;j++){
      for(let l=0;l<((!j&&probe)?mode.length:1);l++){
        const {png,...r}=await page.evaluate(([p,l])=>cut(p,l),[j,l]);
        const file=id+'-'+j+'-'+mode[l];
        fs.writeFileSync(path.join(out,file+'.png'),Buffer.from(png,'base64'));
        records.push({...r,file});fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({driver,records},null,2));
        if(probe)assert(r.instrumented>=1);
        assert.equal(r.stage,'full');
        if(l===0)console.log(file,JSON.stringify([r.where,r.yaw,r.pitch,r.eye]));
      }
    }
  }
  return {driver,n:records.length};
}
runPlaytest(audit,{nativeGPU:true,viewport:{width:928,height:754},setup}).catch(e=>{console.error(e);process.exitCode=1;});
