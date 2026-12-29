// node scripts/test-shore-reed-live.cjs OUT 记录目录 [desert,jungle,lake] [月份] [--rosette] [--old-dry=目录]
// 从实测叶丛向岸上寻找足宽且不涉水的站位。定点落地后用同一相机观察新旧模型。
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {runPlaytest}=require('./playtest-browser.cjs');
const [out,points,list='desert,jungle,lake',month='7']=process.argv.slice(2);
assert(out&&points);fs.mkdirSync(out,{recursive:true});
const rosette=process.argv.includes('--rosette'),old=process.argv.find(s=>s.startsWith('--old-dry='))?.slice(10);
const setup=async page=>{
  if(old){
    // 只复用早前一项造型，保留今天的光照、地形、内存策略及互动。
    assert(rosette&&process.argv.includes('--report'));
    const local=fs.readFileSync(path.resolve(__dirname,'../renderer/js/wildlands3d.js'),'utf8');
    const previous=fs.readFileSync(path.resolve(old,'wildlands3d.js'),'utf8');
    const part=/  function leafBed\([\s\S]*?\n  }\r?\n/;
    const legacy=previous.match(part)?.[0];assert(legacy&&local.match(part));
    const bloom=/  function aloe\([\s\S]*?\n  }\r?\n/;
    const flowers=previous.match(bloom)?.[0];assert(flowers&&local.match(bloom));
    const body=local.replace(part,legacy).replace(bloom,flowers);
    await page.route('**/js/wildlands3d.js',r=>r.fulfill({contentType:'text/javascript',body}));
  }
  page.setDefaultTimeout(146000);
  await page.addInitScript(month=>{
    window.requestAnimationFrame=()=>0;
    const Native=Date,start=+new Native(2026,+month-1,18,11,36);
    window.Date=class extends Native{
      constructor(...a){super(...(a.length?a:[start+performance.now()]));}
      static now(){return start+performance.now();}
    };
    let seed=2072;
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  },month);
};
async function run(page){
  const driver=await page.evaluate(async()=>{
    const P=PP,I=P.isle,g=P.g3;
    if(!g.init())throw Error('WebGL2');
    Object.assign(P.G.save.settings,{quiet:true,sound:false,ambient:false,fpKeysHide:true,fpFull:true,fpHands:true,
      fpDist:0,fpMouse:false,isleBg:true,fpQ:'fine',fpAdaptive:false,islePix:false});
    P.setView('isle');I.sync();I.fpStart();
    if(!await g.fullWorld()||g.worldStage()!=='full')throw Error('需要完整材质');
    const gl=g.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
    return gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER);
  });
  assert(!/software|swiftshader/i.test(driver));
  const result=[];
  for(const id of list.split(',')){
    const src=JSON.parse(fs.readFileSync(path.join(points,id+'-summer.json'),'utf8'));
    const list=rosette?src.rows.filter(g=>(id==='desert'?[2926,351,356]:[374,95,96]).includes(g.seed))
      .map(g=>({p:g.p,sd:g.seed,height:g.kind==='aloe'?g.s*2.26:g.hi})):
      src.groups.filter(g=>[967,1063,1095,408,450,492,1369,1415,1477].includes(g.sd));
    const rows=await page.evaluate(async({id,list,rosette})=>{
      const P=PP,I=P.isle,D=I.fpDebug,B=P.DEST,g=P.g3;
      const gl=g.canvas().getContext('webgl2');
      const surface=document.createElement('canvas');
      surface.width=P.G.W;surface.height=P.G.H;
      const ctx=surface.getContext('2d');
      if(P.HORIZON)await P.HORIZON.prepare(id).ready;
      I.travel(id);const f=I.fpState();D.rebuild();D.nav();
      f.keys.clear();f.auto=null;f.mx=f.my=null;f.fade=0;f.orbit=null;
      for(let j=0;j<18;j++)D.tick(1/30);
      const paint=()=>{
        f.last=performance.now();ctx.clearRect(0,0,surface.width,surface.height);
        I.renderBack(ctx);I.renderFront(ctx);
        if(f._err||f._herr||gl.getError()||gl.isContextLost())throw Error(f._err||f._herr||'GL ERROR');
      };
      const result=[];
      for(const {p,sd,height} of list){
        let best;
        for(const r of [2.05,2.82,4.1])for(let i=0;i<32;i++){
          const a=i*2*Math.PI/32,x=p[0]+r*Math.cos(a),y=p[1]+r*Math.sin(a);
          if(!B.inside(x,y,.7,id)||B.depth(id,x,y)>.012)continue;
          const z=D.surf(x,y,B.bed(id,x,y)+1.4)?.z;
          if(!Number.isFinite(z)||(!rosette&&(z<B.B[id].wl-.016||z>B.B[id].wl+3))||D.bodyHits(x,y,z,7.8))continue;
          const score=r*.72+Math.abs(z-p[2])*.7+Math.sin(i*sd)*.1;
          if(!best||score<best.score)best={u:x,v:y,z,a,score};
        }
        if(!best)throw Error('无干地 '+sd);
        const q={u:best.u,v:best.v,z:best.z,lv:1};
        Object.assign(f.q,q);Object.assign(f,{yaw:best.a+Math.PI,pitch:-.51,air:false,swim:false,under:false,
          crouch:false,crouchT:0,vz:0,camZ:q.z,bankAim:null,_hero:null,_cam:null,_camT:null,aim:null,waterPose:null,eyeH:null});
        for(let j=0;j<8;j++)D.tick(1/30);
        paint();
        const K=2.83/1.155,eye=D.cam().eye;
        f.pitch=Math.atan2(p[2]+.627*height-eye[2],K*Math.hypot(eye[0]-p[0],eye[1]-p[1]));
        f.yaw=Math.atan2(p[1]-eye[1],p[0]-eye[0]);
        for(let j=0;j<4;j++)D.tick(1/30);
        paint();
        if(f.swim||f.air||f.under)throw Error('落地错误 '+sd);
        result.push({id,sd,p,where:{...f.q},yaw:f.yaw,pitch:f.pitch,eye:D.cam().eye,w:g.canvas().width,h:g.canvas().height,fov:D.cam().fov,
          image:g.canvas().toDataURL('image/jpeg',.967).split(',')[1]});
      }
      return result;
    },{id,list,rosette});
    for(const {image,...row} of rows){
      fs.writeFileSync(path.join(out,id+'-'+row.sd+'.jpg'),Buffer.from(image,'base64'));
      result.push(row);
    }
    fs.writeFileSync(path.join(out,'places.json'),JSON.stringify(result,null,2));
    assert(rows.length===3);
  }
  return {driver,views:result.length};
}
runPlaytest(run,{nativeGPU:true,viewport:{width:880,height:611},setup}).catch(e=>{console.error(e);process.exitCode=1;});
