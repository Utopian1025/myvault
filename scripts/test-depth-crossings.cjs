// 井架、索道、木筏、潜钟在途中能仰望、俯瞰并转身。另绘一次品红清屏，定位未覆盖的背景。
// 单次从站台至对岸的实走与回头和停靠用 test-depth-cross.cjs。
// node scripts/test-depth-crossings.cjs OUT [all|1,2] [.93] [896x544] [--scan] [--dense] [--audit] [--bench]
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const [out,pick='all',day='.93',spec='896x544']=process.argv.slice(2);
const [w,h]=spec.split('x').map(Number),scan=process.argv.includes('--scan'),dense=process.argv.includes('--dense'),bench=process.argv.includes('--bench');
const keys=pick==='all'?[0,1,2,3]:pick.split(',').map(Number);
const report={keys,w,h,day:+day,scan,dense,bench,links:[],views:[]};
fs.mkdirSync(out,{recursive:true});
const write=()=>fs.writeFileSync(path.resolve(out,'crossings.json'),JSON.stringify(report,(k,v)=>typeof v==='number'?+v.toFixed(6):v,2));
async function run({keys,w,h,day,scan,dense,bench}){
  const P=PP,G=P.g3,D=P.DEPTH_LAND;
  Object.assign(P.G.save.settings,{fpQ:'fine',worldHigh:false,fpAdaptive:false,islePix:false,sound:false,reduceMotion:false,quiet:true,weather:'clear',seasonFix:'spring'});
  if(!G.init()||!await G.fullWorld())throw Error('WebGL');
  G.warmDepth();
  const gl=G.canvas().getContext('webgl2'),cache=P.DEPTH_CACHE.create();
  const {cos,sin,atan2,PI,max,min}=Math;
  const bad=[],summary=[],rides=[];
  const byteCount=vao=>{
    const old=gl.getParameter(gl.COPY_READ_BUFFER_BINDING);let count=0;
    for(const b of vao.bufs){
      if(!b)continue;
      gl.bindBuffer(gl.COPY_READ_BUFFER,b);count+=gl.getBufferParameter(gl.COPY_READ_BUFFER,gl.BUFFER_SIZE);
    }
    gl.bindBuffer(gl.COPY_READ_BUFFER,old);
    return count;
  };
  const pool={},probe=new Uint8Array(4);
  let live;
  try{
    for(const k of keys){
      const r=D.runs[k],both=[r.a,r.b],heading=r.deep?0:atan2(r.ty,r.tx),begin=performance.now();
      while(!both.every(cache.ready)){
        cache.prepare(both);
        await new Promise(a=>setTimeout(a,4));
        if(performance.now()-begin>65000||cache.debug.issues.length)throw Error('载入行程 '+k+JSON.stringify(cache.debug));
      }
      const temp=new G.Mesh(),start=performance.now();P.DEPTH_LINKS.build(temp,k);
      const stats={k,name:r.name,faces:temp.p.length/9,ms:performance.now()-start,views:0,gaps:0,peak:0,dyn:0};
      if(!temp.p.every(Number.isFinite))throw Error('非法坐标 '+r.name);
      if(bench){
        const a=performance.now(),link=cache.link(k);
        stats.upload=performance.now()-a;
        stats.bytes=byteCount(link);
        stats.packed=link.corners;
        stats.bench=[];stats.bytesTested=0;stats.poolBytes=0;
        const cached=cache.debug.transit.filter(x=>x.k===k);
        if(cached.length!==1||cached[0].triangles!==stats.faces||!stats.bytes)throw Error('载具未复用真实线程网格 '+k);
        stats.fromWorker=cached[0];
        rides.push({vao:link.vao,bufs:link.bufs.slice()});
      }
      // 91.3% 处低头曾沿琥珀庭两条崖棱间隙看到一像素底色，密集模式也保留同一机位。
      const fs=dense?[0,.044,.103,.16,.238,.32,.401,.51,.63,.75,.834,.913,.925,.967,1]:[0,.081,.234,.404,.589,.782,.913,1];
      const normal=[['forward',0,-.169],['above',.06,.631],['down',-.012,-.611],['reverse',PI,-.114],
        ['left',1.478,-.051],['right',-1.638,.07],['up',.09,1.25],['low',.28,-1.23]];
      for(const f of fs){
        const set=scan||dense?normal.slice():normal.slice(0,4);
        if(!r.deep)set.push(['ascent',PI,.625],['ascentSide',2.772,.422]);
        if(dense)for(let i=0;i<4;i++)set.push(['round'+i,(i+.5)*PI/2,i%2?.42:-.49]);
        for(const [id,turn,pitch]of set){
          const record=id==='forward'||id.startsWith('ascent')||f===0&&id==='down'||(f===.404||f===.401||f===.589||f===.103||f===1)&&['above','reverse','down','left','right'].includes(id);
          if(!record&&!scan&&!dense)continue;
          const angle=heading+turn,reverse=id==='reverse'||id.startsWith('ascent'),index=reverse?r.b:r.a;
          const q=D.cab(k,f),L=cache.cells.get(index)?.L||null,t=27.632+f*r.duration;
          const state={index,run:{k,f,fromTop:!reverse,sign:reverse?-1:1},work:null};
          const eye=[q.u+.074*cos(angle),q.v+.074*sin(angle),q.z+5.182];
          const fp={eye,yaw:angle,pitch,third:0,fov:1.327};
          const eco=index>=0?P.DEPTH_ECO.read(index):{};
          const {batch,dm,used,seam}=P.DEPTH_WALK.landscape(cache,state,L,q,fp,t,eco,pool);
          if(!r.deep&&used.size<2)throw Error('峡谷实景漏画 '+k);
          stats.dyn=max(stats.dyn,dm.p.length/9);
          if(dm.m.length){live=G.upload(dm,live,true);live.noShadow=true;batch.push(live);}
          const opts={fp,day,w,h,k:1,ox:0,oy:0,time:t,msaa:0,immersed:false,vox:false,fullMesh:false,preDepth:true,
            bulbs:[],center:eye.slice(),radius:50,contactShadows:true,lake:[0,0,0,-2200],
            lit:0,sun:[-.45,.315,.835],sunCol:[.932,.852,.719],sky:[.484,.529,.577],gnd:[.319,.306,.287]};
          P.DEPTH_LIGHT.apply(opts,L,q,eco,seam);
          const name='k'+k+'-'+String(Math.round(1000*f)).padStart(4,'0')+'-'+id;
          if(bench&&id==='forward'){
            const reference=P.DEPTH_WALK.landscape(cache,state,L,q,fp,t,eco).dm;
            for(const attr of ['p','n','c','m','w']){
              const expected=new Float32Array(reference[attr]),actual=dm[attr];
              if(expected.length!==actual.length)throw Error(name+' '+attr+' 漏了动态顶点');
              for(let i=0;i<actual.length;i++)if(!Object.is(actual[i],expected[i]))
                throw Error(name+' '+attr+' 顶点 '+i+' '+actual[i]+' / '+expected[i]);
              stats.bytesTested+=expected.byteLength;
            }
            stats.poolBytes=max(stats.poolBytes,(pool.limit||0)*11*4);
          }
          let jpg;
          if(record)jpg=G.draw(batch,opts).toDataURL('image/jpeg',.966).split(',')[1];
          let pixels=0,box=[w,h,-1,-1];
          if(scan||dense){
            // 用临时 WebGL 清屏色找没有天空、地面或侧壁的像素，照片仍保留正式环境颜色。
            G.draw(batch,{...opts,skyBot:[1,0,1]});
            const raw=new Uint8Array(w*h*4);
            gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,raw);
            for(let i=0;i<raw.length;i+=4){
              if(raw[i]<249||raw[i+1]>3||raw[i+2]<249||raw[i+3]<248)continue;
              const x=(i>>2)%w,y=h-1-Math.floor(i/4/w);pixels++;
              box=[min(box[0],x),min(box[1],y),max(box[2],x),max(box[3],y)];
            }
            if(pixels){
              stats.gaps++;stats.peak=max(stats.peak,pixels);bad.push({name,pixels,box});
              if(!jpg&&stats.gaps<8)jpg=G.draw(batch,opts).toDataURL('image/jpeg',.966).split(',')[1];
            }
          }
          if(bench&&(id==='forward'||id==='ascent')){
            for(let round=0;round<4;round++){
              const now=t+round/30;
              const start=performance.now();
              const built=P.DEPTH_WALK.landscape(cache,state,L,q,fp,now,eco,pool);
              live=G.upload(built.dm,live,true);live.noShadow=true;built.batch.push(live);
              const setup=performance.now();
              G.draw(built.batch,{...opts,time:now});
              const draw=performance.now();
              // 只读一个像素等待 GPU 完成。磁盘、JPEG 编码和整屏诊断都不计入本段。
              gl.readPixels(w>>1,h>>1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,probe);
              const end=performance.now();
              if(round)stats.bench.push({name,round,update:setup-start,submit:draw-setup,wait:end-draw,
                total:end-start,dynBytes:byteCount(live)});
            }
          }
          if(gl.getError()||gl.isContextLost()||jpg&&jpg.length<700)throw Error('取景异常 '+name);
          stats.views++;
          await photo({name,angle,pitch,eye,pixels,box:pixels?box:null,saved:!!jpg},jpg);
        }
      }
      await keep(stats);summary.push(stats);
    }
    return {summary,bad,errors:cache.debug.issues};
  }finally{
    if(live)G.release(live);
    cache.dispose();
    if(rides.some(r=>gl.isVertexArray(r.vao)||r.bufs.some(b=>b&&gl.isBuffer(b))))throw Error('行程网格退出后仍在显存');
  }
}
runPlaytest(async page=>{
  await page.exposeFunction('photo',(item,jpg)=>{
    report.views.push(item);
    if(jpg)fs.writeFileSync(path.resolve(out,item.name+'.jpg'),Buffer.from(jpg,'base64'));
  });
  await page.exposeFunction('keep',item=>{report.links.push(item);write();});
  const result=report.result=await page.evaluate(run,{keys,w,h,day:+day,scan,dense,bench});
  write();
  assert.equal(result.summary.length,keys.length);assert.equal(result.errors.length,0);
  if(!process.argv.includes('--audit'))assert.deepEqual(result.bad.slice(0,3),[]);
  return {views:report.views.length,bad:result.bad.length,links:report.links.map(({bench,...r})=>({...r,samples:bench?.length}))};
},{viewport:{width:w,height:h},setup:p=>p.addInitScript(()=>{window.requestAnimationFrame=()=>0;})}).catch(e=>{write();console.error(e);process.exitCode=1;});
