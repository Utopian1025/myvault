// Compare the stream path with fully expanded triangles, including depth, shadows, coats and pick IDs.
'use strict';
const path=require('node:path'),fs=require('node:fs');
const {runPlaytest}=require('./playtest-browser.cjs');
const out=process.argv[2];
if(out)fs.mkdirSync(out,{recursive:true});
runPlaytest(async page=>{
  const info=await page.evaluate(()=>{
    const P=window.PP,g=P.g3,F=P.PET3DM;
    if(!g.init())throw Error('WebGL2');
    const gl=g.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
    const driver=gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER);
    const w=312,h=235,k=31;
    const opts={w,h,k,ox:w*.5/k,oy:h*.5/k+3.21,camC:[0,0],center:[0,0,2.5],radius:18,yaw:0,pitch:[.32,1.34],
      sun:[.55,-.32,.8],sunCol:[.78,.74,.66],sky:[.65,.68,.75],gnd:[.48,.44,.42],day:1,time:21,vox:false};
    const stage=document.createElement('canvas');stage.width=w;stage.height=h;
    const ctx=stage.getContext('2d',{willReadFrequently:true});
    function read(view){
      ctx.clearRect(0,0,w,h);ctx.drawImage(view,0,0);return ctx.getImageData(0,0,w,h).data;
    }
    const stats={driver,rows:[],cases:0,actors:0,changed:0,picks:0,unique:0,expanded:0};
    const batch=g.actorBatch();
    let packed,legacy;
    for(const [i,sp]of Object.keys(F.SP).entries()){
      const coat=P.SPECIES[sp]?.coats?.[0];
      if(!coat)throw Error(sp+' coat');
      const p=P.Pet.create(sp,coat,sp,{shiny:false});
      p.d.lop=false;
      let emitted=0;
      for(const [j,anim]of ['idle','walk','sit'].entries()){
        p.anim=anim;p.t=.46+j*.33;p.blinking=j===2;
        const pk=200+i*3+j,yaw=.09+j*.78;
        const build=stream=>{
          const dm=new g.Mesh();
          if(stream)dm.capturePet=batch.begin();
          dm.pk(pk);F.put(dm,p,0,0,0,yaw,5);
          dm.pk(0);return dm;
        };
        const raw=build(false),cache=build(true);
        const n=raw.m.length;
        if(!n)throw Error(sp+' empty');
        packed=g.upload(cache,packed,true);legacy=g.upload(raw,legacy,true);
        const res=(packed.actors||[]).reduce((n,a)=>n+a.shape.count,packed.count);
        if(res!==n)throw Error(sp+' triangle count '+res+' vs '+n);
        if(packed.actors?.length){
          const shape=packed.actors[0].shape;
          emitted++;stats.actors++;
          stats.expanded+=n;stats.unique+=shape.mat.length;
          if(shape.indices.some(j=>j>=shape.mat.length))throw Error(sp+' invalid index');
        }
        const o={...opts,msaa:j===2};
        const a=read(g.draw([legacy],o)),b=read(g.draw([packed],o));
        let count=0,best=Infinity,hit,max=0,changed=0;
        for(let z=0;z<a.length;z+=4){
          if(a[z+3]>180){
            count++;const x=(z>>2)%w,y=Math.floor(z/4/w),d=Math.abs(x-w/2)+Math.abs(y-h*.54);
            if(d<best){best=d;hit=[x,y];}
          }
          for(let c=0;c<4;c++){
            const diff=Math.abs(a[z+c]-b[z+c]);
            if(diff){max=Math.max(max,diff);changed++;}
          }
        }
        if(count<180||max>0)throw Error(sp+' '+anim+' unexpected pixels '+JSON.stringify({count,max,changed}));
        const pick=g.draw([packed],{...opts,pickAt:hit});
        if(pick!==pk)throw Error(sp+' pick '+pick+' vs '+pk);
        stats.cases++;stats.changed+=changed;stats.picks++;
        const error=gl.getError();
        if(error||gl.isContextLost())throw Error(sp+' WebGL '+error);
      }
      stats.rows.push({sp,emitted});
    }
    const m=new g.Mesh();m.box(0,0,0,1,1,1,'#808284');
    packed=g.upload(m,packed,true);
    if(packed.actors?.length)throw Error('stale actor');
    g.release(legacy);g.release(packed);
    if(stats.rows.length!==45||stats.actors<100)throw Error('coverage '+JSON.stringify(stats));
    stats.ratio=stats.unique/stats.expanded;
    return stats;
  });
  if(out)fs.writeFileSync(path.join(out,'result.json'),JSON.stringify(info,null,2));
  return {...info,rows:info.rows.length,fallback:info.rows.filter(r=>!r.emitted).map(r=>r.sp)};
},{async setup(page){
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
}}).catch(err=>{console.error(err);process.exitCode=1;});
