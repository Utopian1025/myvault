// node scripts/test-depth-portal-live.cjs OUT [all|wind,spill] [896x544] [.93] [--before] [--near] [--bench] [--lumen]
// 按自然地形的中心线、前阈和转角观察全部双向石门。首次打开只上传本层，随后才加载邻层。
// 固定真实光照、同分辨率重拍，近景窗后台上传完成前后都不应露出矩形天空。
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const [out,scope='all',spec='896x544',day='.93']=process.argv.slice(2),[width,height]=spec.split('x').map(Number);
const before=process.argv.includes('--before'),near=process.argv.includes('--near'),lumen=process.argv.includes('--lumen'),audit=process.argv.includes('--bench');
fs.mkdirSync(out,{recursive:true});
const report={scope,spec,day,before,near,audit,lumen,frames:[],errors:[]};
function write(){fs.writeFileSync(path.join(out,'portico.json'),JSON.stringify(report,null,2));}
async function render({w,h,day,layers,near,before,audit,lumen}){
  const P=window.PP,G=P.g3,D=P.DEPTH_LAND,W=P.DEPTH_WALK;
  const time=performance.now.bind(performance),sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const {max,min,PI,atan2,hypot,abs}=Math;
  const room=P.DEPTH_CACHE.create(),stats={links:0,frames:0,first:0,ready:0,noScene:[],cells:0};
  Object.assign(P.G.save.settings,{fpQ:'fine',fpAdaptive:false,islePix:false,sound:false,reduceMotion:false,quiet:true,
    weather:'clear',seasonFix:'spring'});
  if(!G.init())throw Error('WebGL');
  G.warmDepth();
  const gl=G.canvas().getContext('webgl2'),tmp=document.createElement('canvas');
  tmp.width=w;tmp.height=h;const ctx=tmp.getContext('2d',{willReadFrequently:true});
  async function enter(ids){
    const start=time();
    do{
      room.prepare(ids);
      await sleep(7);
      if(time()-start>85000||room.debug.issues.length)throw Error('载入超时 '+ids+JSON.stringify(room.debug));
    }while(!ids.every(room.ready));
    stats.cells=max(stats.cells,room.cells.size);
  }
  function angles(L,j){
    const list=[],basis=j.side===1?L.main:[...L.main].reverse();
    function add(x,y,label,target=0,offset=.139,look=5.2){
      const z=L.ground(x,y);if(z==null)return;
      const ori=j.side===1?1:-1,pu=x-j.x,pv=y-j.y;
      const range=hypot(pu,pv);
      const X=j.x+target*j.X*ori,Y=j.y+target*j.Y*ori;
      const yaw=atan2(Y-y,X-x),pitch=atan2((j.z+look)-(z+5.21),2.45*range)-offset;
      list.push({label,player:{u:x,v:y,z},range,cam:{eye:[x,y,z+5.21],yaw,pitch,fov:1.327,third:0}});
    }
    for(const d of near?[.472,1.53,3.07,5.29,9.31]:[1.53,5.29]){
      add(j.x+j.X*j.side*d,j.y+j.Y*j.side*d,'v'+Math.round(d*100));
    }
    for(let i=1;i<(near?5:4)&&i<basis.length;i++){
      const q=basis[i],d=hypot(q[0]-j.x,q[1]-j.y);
      if(abs(q[2]-j.z)>65||d>68)continue;
      add(q[0],q[1],'path'+i,0,.087);
    }
    return list;
  }
  function metric(screen){
    ctx.drawImage(screen,0,0,w,h);
    const s=Math.round(h*.15),k=s*2,p=ctx.getImageData(Math.floor(w/2)-s,Math.floor(h/2)-s,k,k).data;
    let light=0,sky=0,blank=0,same=0;
    for(let i=0;i<p.length;i+=4){
      const a=p[i],b=p[i+1],c=p[i+2],L=(.299*a+.587*b+.114*c);
      light+=L;if(min(a,b,c)>180&&max(a,b,c)-min(a,b,c)<43)sky++;
      if(L<6)blank++;
      if(i&&abs(a-p[i-4])+abs(b-p[i-3])+abs(c-p[i-2])<3)same++;
    }
    return {light:light/k/k,blank:blank/k/k,sky:sky/k/k,same:same/k/k};
  }
  function bench(batch,opts,item){
    // 从 Worker 发送的索引复原同一份普通网格。逐通道核实 8 张实机画面，再交错查询提交耗时。
    const {info,gpu}=item,{vertices:v,order:r}=info.packed,u=v.length/11,n=info.cornerCount,raw={};
    if(!gpu.corners||gpu.count!==n||gpu.transparent!==(info.indices?.length||0))throw Error('门后索引计数错误');
    for(const [key,offset,size] of [['p',0,3],['n',3,3],['c',6,3],['m',9,1],['w',10,1]]){
      const a=raw[key]=new Float32Array(size*n);
      for(let i=0;i<n;i++)for(let j=0;j<size;j++)a[size*i+j]=v[offset*u+r[i]*size+j];
    }
    const alt=G.upload(raw),other=batch.map(g=>g===gpu?alt:g);
    if(!other.includes(alt)||alt.corners)throw Error('对照网格不独立');
    const test=a=>{
      const img=G.draw(a,opts);
      ctx.drawImage(img,0,0,w,h);return ctx.getImageData(0,0,w,h).data;
    };
    const A=test(batch),B=test(other);
    let maxDiff=0,diff=0;
    for(let i=0;i<A.length;i++)if(A[i]!==B[i]){diff++;maxDiff=max(maxDiff,abs(A[i]-B[i]));}
    const stamps={original:[],packed:[]};
    for(const k of ['packed','original','original','packed','original','packed','packed','original']){
      const t=time();
      for(let i=0;i<3;i++)G.draw(k==='packed'?batch:other,opts);
      gl.finish();stamps[k].push((time()-t)/3);
    }
    G.release(alt);
    if(gl.isVertexArray(alt.vao)||gl.getError())throw Error('对照缓冲未能释放');
    return {stamps,diff,maxDiff,triangles:n/3,vertices:u,pixels:A.length/4};
  }
  // 锁住实际两块网格，唯一变量是从门里哪一侧读环境。先量旧单层各自读数的跳变，
  // 再量正走、倒退、靠边侧视、原地停留。动态和透明面按实际调换主层后的次序补查一次。
  function compare(a,b){
    let peak=0,color=0,pixels=0;
    for(let i=0;i<a.length;i+=4){
      const r=abs(a[i]-b[i]),g=abs(a[i+1]-b[i+1]),q=abs(a[i+2]-b[i+2]);
      const m=max(r,g,q);peak=max(m,peak);color+=r+g+q;if(m)pixels++;
    }
    return {peak,color:color/(w*h*3),pixels};
  }
  async function lampAudit(i,j,key){
    const other=j.link,raw={key,frames:0,views:[],performance:{from:[],mixed:[]}};
    for(const dy of [-2.63,0,2.63]){
      const q={u:j.x-dy*j.Y,v:j.y+dy*j.X,z:j.z};
      const fp={eye:[q.u,q.v,j.z+5.21],yaw:atan2(-j.Y*j.side,-j.X*j.side)-dy*.108*j.side,pitch:-.113,fov:1.327,third:0};
      function build(p){
        const L=room.cells.get(p).L,eco=P.DEPTH_ECO.read(p),{batch,dm,seam}=W.landscape(room,{index:p,work:null},L,q,fp,19.224,eco);
        if(seam?.land.index!==(p===i?other:i)||seam.air!==1||seam.light!==1)throw Error('石门光照权重不连续 '+key);
        const live=dm.p.length?G.upload(dm):null;
        if(live){live.noShadow=true;batch.push(live);}
        return {L,eco,seam,batch,live};
      }
      const A=build(i),B=build(other),o={fp,day,w,h,k:1,ox:0,oy:0,time:19.224,msaa:true,immersed:false,vox:false,fullMesh:false,
        preDepth:true,bulbs:[],center:fp.eye.slice(),radius:50,contactShadows:true,lake:[0,0,0,-2200],lit:0,
        sun:[-.45,.315,.835],sunCol:[.932,.852,.719],sky:[.484,.529,.577],gnd:[.319,.306,.287]};
      function light(a,mix,opts){return P.DEPTH_LIGHT.apply(opts,a.L,q,a.eco,mix?a.seam:undefined);}
      function snap(which,mix,world=A){
        const opts=light(which,mix,{...o}),view=G.draw(world.batch,opts);
        ctx.drawImage(view,0,0,w,h);
        const pix=ctx.getImageData(0,0,w,h).data,frame=dy===0?tmp.toDataURL('image/jpeg',.96).split(',')[1]:'';
        raw.frames++;
        return {pix,frame,vale:JSON.parse(JSON.stringify(opts.vale))};
      }
      const old=snap(A,false),alt=snap(B,false),mix=snap(A,true),back=snap(B,true),reverse=snap(B,true,B),hold=snap(A,true);
      const test={dy,old:compare(old.pix,alt.pix),mixed:compare(mix.pix,back.pix),reverse:compare(mix.pix,reverse.pix),stop:compare(mix.pix,hold.pix),
        from:mix.vale,to:back.vale};
      raw.views.push(test);
      if(dy===0){
        for(const [k,s] of Object.entries({source:old,destination:alt,joined:mix,crossed:reverse}))
          await lightFrame(key+'-'+k,s.frame);
        for(let k=0;k<24;k++){
          const mix=k%4===1||k%4===2,start=time();
          for(let n=0;n<96;n++)light(n%2?A:B,mix,o);
          raw.performance[mix?'mixed':'from'].push((time()-start)/96);
        }
      }
      for(const lane of [A,B])if(lane.live)G.release(lane.live);
      if(gl.getError()||gl.isContextLost())throw Error('门侧光读回异常 '+key);
    }
    return raw;
  }
  let stream;
  for(const i of D.order){
    const id=D.defs[i].id;
    if(layers!=='all'&&!layers.split(',').includes(id))continue;
    for(const j of D.doors[i].filter(x=>!x.cable)){
      const key=id+'-'+D.defs[j.link].id;
      stats.links++;
      await enter([i]);const L=room.cells.get(i).L,tasks=angles(L,j),eco=P.DEPTH_ECO.read(i);
      let vao;const single=room.cells.get(i).aprons?.[j.link];
      for(const stage of ['first','ready']){
        if(stage==='ready'){
          await enter([i,j.link]);
          if(lumen)(stats.lights||=[]).push(await lampAudit(i,j,key));
        }
        if(vao&&(single.gpu||gl.isVertexArray(vao)))throw Error('门后上传时没有释放原预览 '+key);
        if(room.ready(j.link)!==(stage==='ready'))throw Error('邻层已加载 '+key);
        for(const {label,player,range,cam} of tasks){
          const timer=time(),name=key+'-'+label+'-'+stage;
          const {batch,dm,used,aprons,seam}=W.landscape(room,{index:i,work:null},L,player,cam,19.224,eco);
          const assemble=time()-timer;
          const ghost=!!aprons?.has(j.link),target=used.has(j.link);
          if(dm.p.length){stream=G.upload(dm,stream,true);stream.noShadow=true;batch.push(stream);}
          const opts={fp:cam,day,w,h,k:1,ox:0,oy:0,time:19.224,msaa:true,immersed:false,vox:false,fullMesh:false,
            preDepth:true,bulbs:[],center:cam.eye.slice(),radius:50,contactShadows:true,lake:[0,0,0,-2200],lit:0,
            sun:[-.45,.315,.835],sunCol:[.932,.852,.719],sky:[.484,.529,.577],gnd:[.319,.306,.287]};
          P.DEPTH_LIGHT.apply(opts,L,player,eco,seam);
          const frame=G.draw(batch,opts),m=metric(frame),img=tmp.toDataURL('image/jpeg',.96).split(',')[1];
          if(gl.getError()||gl.isContextLost()||img.length<4200)throw Error('失去画布 '+name);
          const missing=!ghost&&!target,frameInfo={key,label,stage,name,range,player,cam,ghost,target,ms:time()-timer,...m};
          frameInfo.assemble=assemble;
          if(ghost&&single?.gpu)vao=single.gpu.vao;
          if(ghost&&audit&&label==='v153'){
            const pair=frameInfo.pixels=bench(batch,opts,single);
            if(pair.diff)stats.differ=(stats.differ||0)+1;
          }
          await photo(frameInfo,img);
          if(missing&&W.seamVisible(j,player))stats.noScene.push(name);
          if(ghost&&target)throw Error('远门和近门重叠 '+name);
          if(!before&&range<6&&(!ghost&&stage==='first'||!target&&stage==='ready'))throw Error('门后无地形 '+name);
          stats.frames++;stats[stage]++;
        }
      }
    }
  }
  if(stream)G.release(stream);
  room.dispose();if(room.cells.size)throw Error('门册未释放');
  return {...stats,debug:room.debug};
}
runPlaytest(async page=>{
  await page.exposeFunction('photo',(info,img)=>{
    fs.writeFileSync(path.join(out,info.name+'.jpg'),Buffer.from(img,'base64'));
    report.frames.push(info);write();
    if(info.label==='v153')console.log(info.key,info.stage,info.light.toFixed(3),info.sky.toFixed(3));
  });
  if(lumen)await page.exposeFunction('lightFrame',(name,img)=>fs.writeFileSync(path.join(out,'light-'+name+'.jpg'),Buffer.from(img,'base64')));
  const s=report.result=await page.evaluate(render,{w:width,h:height,day:+day,layers:scope,before,near,audit,lumen});
  write();assert(s.links&&s.first===s.ready);assert(s.cells<=2);if(!before)assert(!s.noScene.length);
  if(lumen){
    assert.equal(s.lights.length,s.links);
    for(const l of s.lights)for(const v of l.views){
      assert.equal(v.mixed.pixels,0,l.key+' 主层切换光线误差');
      assert.equal(v.stop.pixels,0,l.key+' 原地停步误差');
      assert(v.reverse.color<.15,l.key+' 透明面或动态物体突然变化');
    }
  }
  if(audit){assert.equal(report.frames.filter(f=>f.pixels).length,s.links);assert(!s.differ,'对照画面不一致');}
  return {links:s.links,frames:s.frames,missing:s.noScene.length,cells:s.cells};
},{viewport:{width,height},setup:p=>p.addInitScript(()=>{window.requestAnimationFrame=()=>0;})})
.catch(e=>{report.errors.push(String(e.stack||e));write();console.error(e);process.exitCode=1;});
