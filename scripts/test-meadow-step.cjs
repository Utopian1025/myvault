// node scripts/test-meadow-step.cjs <输出目录>
// 使用正式 WebGL 在同一视锥比较逐顶点复核、着地、提脚与上层平台。仅是验证图。
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {runPlaytest}=require('./playtest-browser.cjs');
const dir=path.resolve(process.argv[2]);
fs.mkdirSync(dir,{recursive:true});
runPlaytest(async page=>{
  await page.exposeFunction('keepFrame',(name,png)=>{
    if(!/^[a-z0-9-]+$/.test(name))throw Error('图名');
    fs.writeFileSync(path.join(dir,name+'.png'),Buffer.from(png,'base64'));
  });
  const report=await page.evaluate(async()=>{
    const P=window.PP,G=P.g3,w=472;
    if(!G.init()||!G.gatherGrass)throw Error('无法获取接触点');
    const gl=G.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
    const driver=gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER);
    if(/software|swiftshader|llvmpipe/i.test(driver))throw Error('没有硬件加速');
    const canvas=document.createElement('canvas');canvas.width=canvas.height=w;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    G.primeWorld();if(!await G.fullWorld())throw Error('材质未完成');
    const view={w,h:w,k:1,ox:0,oy:0,camC:[0,0],center:[0,0,4.8],radius:2*2.83,
      fp:{eye:[0,4,4.8],yaw:-Math.PI/2,pitch:0,fov:Math.atan(.37)*2},msaa:false,vox:false,shadow:false,
      sun:[0,1,0],sunCol:[.78,.75,.701],sky:[.69,.731,.786],gnd:[.49,.467,.414],day:1,time:1.912,wind:.82};
    const m=new G.Mesh(),flat=new G.Mesh(),base=[.14,.47,.26],tip=[.43,.88,.279],n=[0,0,1],z=4;
    // 检查狭叶和草簇两条通道。利用地板和草的颜色区分可见面。
    flat.pk(287).quad([-4,-1,-2],[4,-1,-2],[4,-1,11],[-4,-1,11],'#bc3127',G.MAT.flat);
    const tooth=(p,q,r)=>{
      m.pk(912).triN(p,q,r,n,n,n,base,tip,tip,G.MAT.leaf);
      const k=m.w.length;
      for(let i=k-3;i<k;i++)m.w[i]=12+(m.p[i*3+2]-z)*.5;
    };
    for(const x of [-.86,-.59,-.32]){
      const a=[x-.087,0,z],b=[x+.087,0,z],c=[x+.14,.04,z+.76],d=[x-.127,.04,z+.76],e=[x+.08,.1,z+1.43];
      tooth(a,b,c);tooth(a,c,d);tooth(d,c,e);
    }
    m.pk(919).sprig(()=>z,.603,-.11,0,.89,1.381,0,base,tip,.13,.16);
    const back=G.upload(flat),patch=G.upload(m);
    const feet=(load,dz)=>{
      const pts=[[-.6,.071,z+dz,.416,Math.max(0,load)],[.61,-.278,z+dz,.486,Math.max(0,load)]];
      return [[0,0,z,4,0,0,load<0?[]:pts,load<0?pts:null]];
    };
    const diff=(a,b)=>a.reduce((s,x,i)=>s+(x!==b[i]),0);
    const flow=(weight,gap=0)=>G.gatherGrass([{feet:feet(weight,gap)}],view.fp.eye);
    const fixture=points=>{
      const q=new G.Mesh();
      for(const names of ['c','n','m'])q[names]=m[names].slice();
      const pins=[];
      for(let i=0;i<m.w.length;i++){
        const a=m.p.slice(i*3,i*3+3),code=Math.fround(m.w[i]);
        const pos=G.bentGrass(a,code,points,view.wind,view.time);
        if(a[2]===z&&a.some((x,j)=>x!==pos[j]))throw Error('根部移动');
        q.p.push(...pos);
        q.w.push(code<13?0:524288+code%32768);
        if(a[2]!==z)pins.push(a[2]-pos[2]);
      }
      return {mesh:G.upload(q),height:Math.max(...pins)};
    };
    function check(tag){
      const err=gl.getError();
      if(err||gl.isContextLost())throw Error(tag+' GL '+err);
    }
    const snap=async(tag,mesh,fp)=>{
      mesh.feet=fp;
      const cv=G.draw([back,mesh],view);
      check(tag);
      ctx.clearRect(0,0,w,w);ctx.drawImage(cv,0,0,w,w);
      await window.keepFrame(tag,canvas.toDataURL('image/png').split(',')[1]);
      const a=ctx.getImageData(0,0,w,w).data;
      return Uint8Array.from({length:w*w},(_,i)=>a[i*4+1]>a[i*4]?1:0);
    };
    const normal=await snap('wind',patch,[]);
    const counts=a=>[0,1].map(k=>a.reduce((s,x,i)=>s+((i%w>=w*.5)===!!k?x:0),0));
    const rows=[];
    for(const [tag,q,dz] of [['start',0,0],['tap',.52,.531],['heavy',1,0],['lift',-1,.542],['shelf',1,.927],['release',0,0]]){
      const frames=feet(q,dz),preview=fixture(flow(q,dz));
      const gpu=await snap(tag,patch,frames),cpu=await snap(tag+'-cpu',preview.mesh,[]);
      const probes=[];
      for(const sign of [1,0]){
        let count=0;
        for(let y=130;y<348&&count<8;y+=3)for(let x=51;x<w-50&&count<8;x+=4){
          const k=y*w+x;if(gpu[k]!==sign||normal[k]===sign)continue;
          let clear=true;
          for(let n=-2;n<=2;n++)for(let j=-2;j<=2;j++)if(gpu[k+n*w+j]!==sign)clear=false;
          if(!clear)continue;
          const pick=G.draw([back,patch],{...view,pickAt:[x,y]});
          probes.push([x,y,sign,pick]);count++;
        }
      }
      check('拾取');
      rows.push({tag,mask:counts(gpu),changed:diff(normal,gpu),drift:diff(cpu,gpu),height:preview.height,probes});
      G.release(preview.mesh);
    }
    G.release(back);G.release(patch);
    return {driver,normal:counts(normal),rows};
  });
  fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify(report,null,2));
  const {normal,rows}=report;
  const [start,tap,heavy,lift,shelf,release]=rows;
  assert(lift.changed>1000&&lift.height>.56&&lift.height<heavy.height,'无承重的低爪仍要避开草尖');
  assert.equal(start.changed+shelf.changed+release.changed,0,'空载、抬脚或上层仍压草');
  assert(heavy.changed>4000&&tap.changed>1000&&heavy.changed>tap.changed);
  assert(heavy.mask.every((n,i)=>n<normal[i]*.47)&&heavy.height>1.);
  for(const row of rows){
    assert(row.drift<=16,JSON.stringify(row));
    for(const [x,y,sign,pick] of row.probes){
      assert(sign?pick===912||pick===919:pick===287,JSON.stringify([row.tag,x,y,sign,pick]));
    }
  }
  assert(heavy.probes.length>=8);
  return rows.map(({tag,changed,drift,probes})=>[tag,changed,drift,probes.length]);
},{nativeGPU:true,viewport:{width:702,height:566},setup:page=>page.addInitScript(()=>{
  window.requestAnimationFrame=()=>0;
})}).catch(e=>{console.error(e);process.exitCode=1;});
