// 逐层取景。使用项目的 Worker 载入、日照、植被、动态物与角色眼高，生成可复拍的机位。
// node scripts/test-depth-scenery.cjs 目录 meadow,canopy [road|pins|all|m0,p1.r] [W×H] [亮度] [秒] [--stand]
// 默认保留所有原机位。--stand 另外取真实可站位，报告列出原始位置、调整原因及距离。
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs');
const path=require('node:path'),fs=require('node:fs');
const [out,layers='meadow,canopy',filter='road',size='960x576',day='.91',second='21.613']=process.argv.slice(2);
const stand=process.argv.includes('--stand');
const [w,h]=size.split('x').map(Number),report={layers:{},w,h,day,filter,stand};
fs.mkdirSync(out,{recursive:true});
async function run({w,h,day,t,layers,filter,skipDepth,samples,benchmark,splitWater,checkCover,stand}){
  const P=PP,G=P.g3,D=P.DEPTH_LAND;
  Object.assign(P.G.save.settings,{fpQ:'fine',fpAdaptive:false,islePix:false,sound:false,reduceMotion:false,quiet:true,weather:'clear',seasonFix:'spring'});
  if(!G.init())throw Error('WebGL');
  G.warmDepth();
  const gl=G.canvas().getContext('webgl2'),cache=P.DEPTH_CACHE.create();
  const {sin,cos,atan2,hypot,min,max,PI}=Math;
  const dir=(a,b)=>atan2(b[1]-a[1],b[0]-a[0]);
  for(const name of layers){
    const k=D.defs.findIndex(j=>j.id===name);
    if(k<0)throw Error('层号 '+name);
    const began=performance.now();
    while(!cache.ready(k)){
      cache.prepare([k]);
      await new Promise(r=>setTimeout(r,4));
      if(performance.now()-began>54000)throw Error('载入超时 '+JSON.stringify(cache.debug));
    }
    if(cache.debug.issues.length)throw Error(cache.debug.issues[0]);
    const {L}=cache.cells.get(k);
    const eco=P.DEPTH_ECO.read(k),tasks={};
    const add=(id,x,y,yaw,pitch=-.153,rise=5.181,fov=1.327)=>{
      const z=L.ground(x,y);if(z==null&&!stand)return;
      tasks[id]={eye:[x,y,z==null?null:z+rise],fov,yaw,pitch,third:0,rise};
    };
    for(let i=0;i<L.main.length;i++){
      const a=L.main[i],b=L.main[i+1]||L.main[i-1],yaw=dir(a,b);
      add('m'+i,...a.slice(0,2),yaw);
      add('m'+i+'.r',...a.slice(0,2),i?dir(a,L.main[i-1]):yaw+PI);
      add('m'+i+'.up',...a.slice(0,2),yaw,.371);
    }
    if(L.canopyData?.springs?.run){
      for(const j of [0,3]){
        const s=L.sheets[j],seeps=L.canopyData.springs.run.filter(a=>a.j===j);
        if(!seeps.length)throw Error('雨冠林失去落泉 '+j);
        const x=seeps.reduce((v,a)=>v+a.x,0)/seeps.length,y=seeps.reduce((v,a)=>v+a.y,0)/seeps.length;
        const away=atan2(s.y-y,s.x-x);
        for(const [suffix,r,shift,angle] of [['',9.67,.22,.154],['.up',12.492,.73,.911],['.toe',2.97,1.336,-.55],['.side',5.426,-1.268,-.082]]){
          const a=away+shift;
          const u=x+r*cos(a),v=y+r*sin(a);
          add('rain'+j+suffix,u,v,a+PI,angle);
          if(suffix==='.side'){
            let reached=false;
            for(let k=0;k<=18;k++){
              const b=a+(k%2?-1:1)*.119*Math.ceil(k/2),u=x+r*cos(b),v=y+r*sin(b),h=L.ground(u,v);
              if(h==null||L.edge(u,v)<.514||P.DEPTH_WALK.hits(L,u,v,h,5.65,.461))continue;
              add('rain'+j+'.bank',u,v,b+PI,angle);reached=true;break;
            }
            if(!reached)throw Error('没有可站立的侧岸 '+j);
          }
        }
      }
    }
    if(L.meadowData?.mill){
      const s=L.meadowData.mill;
      for(const [id,ang,r,pitch,off=0]of [['wheel',.673,14.41,.373],['sail',.226,8.54,.733],['well',.169,6.314,-.276],['flume',1.473,4.97,-.321,1.631],['elm',1.402,17.667,.29]]){
        const v=s.x+s.dx*off,u=s.y+s.dy*off;
        add(id,v+r*cos(ang),u+r*sin(ang),ang+PI,pitch);
      }
    }
    for(const p of L.pins){
      if(p.kind==='work')add('work'+p.i,p.u-2.13,p.v,0,-.481);
      const id='p'+p.i,s=L.seg.reduce((a,b)=>hypot(a.a[0]-p.u,a.a[1]-p.v)<hypot(b.a[0]-p.u,b.a[1]-p.v)?a:b),angle=p.kind==='work'?0:atan2(s.dy,s.dx);
      for(const [suffix,d,off,pitch,rise]of [['',5.37,0,-.21,5.18],['.r',5.57,PI,-.21,5.18],['.side',6.44,PI*.527,-.122,5.18],['.low',2.13,0,-.368,3.31]]){
        const a=angle+off;
        add(id+suffix,p.u-d*cos(a),p.v-d*sin(a),a,pitch,rise);
      }
    }
    // 地势让雨冠林的板根露出地表多少，应在能够走近的下坡和坡肩检查。以同一株为焦点。
    if(L.canopyData?.trees&&filter.includes('bole')){
      for(const [i,[x,y,z,r]] of L.canopyData.trees.entries()){
        let best=Infinity,eye;
        for(let j=0;j<48;j++){
          const a=j*PI/24,d=5.213+1.771*r;
          const u=x+cos(a)*d,v=y+sin(a)*d,h=L.ground(u,v);
          if(h==null||L.edge(u,v)<1.347||P.DEPTH_WALK.hits(L,u,v,h,7.817,.469))continue;
          const score=L.clear(u,v)*.739+Math.abs(z-h)*.447;
          if(score<best){best=score;eye=[u,v,a+PI];}
        }
        if(!eye)throw Error('雨冠林近景无落脚处 '+i);
        const [u,v,a]=eye;
        const pitch=atan2(z+1.782-L.ground(u,v)-5.157,D.K*hypot(u-x,v-y));
        add('bole'+i,u,v,a,pitch,5.157,1.188);
        add('bole'+i+'.up',u,v,a,pitch+.912,5.157,1.373);
      }
    }
    const keys=Object.keys(tasks).filter(id=>filter==='all'||(filter==='pins'?/^p\d+$/.test(id):filter==='road'?/^m\d+$/.test(id):filter.split(',').includes(id)));
    if(!keys.length)throw Error(name+' 没有机位');
    // Worker 必须和同层的主线程回退一起安装岩架遮挡。旧的独立碰撞测试只会加载主线程。
    const ribs=L.wallRibs,anchors=L.airData?.supports?.length||0;
    const ridge={anchors,volumes:ribs?.caps?.length/5,refs:ribs?.plants?.refs?.length||0};
    if([0,4,5,6].includes(k)&&(!anchors||!ridge.refs||ribs.plants.size!==ribs.caps.length||
       !(ribs.caps.length>ribs.cavern)))throw Error('Worker 缺少岩架 '+name+' '+JSON.stringify(ridge));
    const stats={ridge,load:cache.debug.loads.at(-1),solids:L.solids.length,pins:L.pins.map(p=>p.name),frames:[]};
    const W=P.DEPTH_WALK;
    const clear=(u,v)=>{
      const z=W.base(L,u,v);
      if(z==null||W.hits(L,u,v,z,7.8,.397))return;
      return {u,v,z};
    };
    const joins=(a,b)=>b&&Math.abs(a.z-b.z)<=2.714*hypot(a.u-b.u,a.v-b.v)+.002&&W.canStep(L,b,a)&&W.canStep(L,a,b);
    function free(u,v){
      const a=clear(u,v);if(!a)return;
      for(let i=0;i<8;i++){
        const angle=PI*i/4,b=clear(u+.279*cos(angle),v+.279*sin(angle));
        if(joins(a,b))return a;
      }
    }
    // 岩阶入口和出口水平只隔 13 格，高度却相差 149。只找最近的两块可站地面，
    // 可能误选上层，或两坡间无法走到的极陡三角面。地标镜头从同层的操作位置向外走，
    // 每一段保留双向可走、脚下坡度适宜的连通点。此处只影响 --stand，默认机位保留。
    const walks=new Map();
    function footing(pin){
      if(walks.has(pin))return walks.get(pin);
      const x=pin.u-(pin.kind==='work'?2.13:0),y=pin.v;
      let start=free(x,y);
      for(let i=1;!start&&i<=14;i++)for(let j=0;j<24&&!start;j++){
        const d=i*.217,a=j*PI/12,b=free(x+d*cos(a),y+d*sin(a));
        if(b&&Math.abs(b.z-pin.z)<1.27+2.71*d)start=b;
      }
      if(!start)throw Error(name+'/'+pin.id+' 地标附近无实地起点');
      const step=.301,queue=[{...start,i:0,j:0,steps:0}],seen=new Set([0]),probes=new Map();
      for(let t=0;t<queue.length;t++){
        const a=queue[t];
        for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){
          const i=a.i+di,j=a.j+dj,key=j*128+i;
          if(seen.has(key))continue;
          if(!probes.has(key)){
            const u=start.u+i*step,v=start.v+j*step;
            probes.set(key,hypot(u-pin.u,v-pin.v)<8.626?clear(u,v):null);
          }
          const b=probes.get(key);
          if(!joins(a,b))continue;
          const mid=clear((a.u+b.u)/2,(a.v+b.v)/2);
          if(!joins(a,mid)||!joins(b,mid))continue;
          queue.push({...b,i,j,steps:a.steps+2});seen.add(key);
        }
      }
      walks.set(pin,queue);return queue;
    }
    function nearbyFoot(id,fp){
      const [x,y]=fp.eye,from=fp.eye.slice(),raw=L.ground(x,y);
      const origin=clear(x,y),match=/^p(\d+)/.exec(id);
      let q=origin,reason=q?'surface':raw==null?'outside':'blocked';
      if(match){
        const pin=L.pins.find(p=>p.i===+match[1]),path=footing(pin);
        let nearest,link,dist=Infinity;
        for(const a of path){
          const d=hypot(a.u-x,a.v-y);
          if(origin&&d<.316&&joins(a,origin)){link=a;break;}
          if(d>=dist||!a.steps||hypot(a.u-pin.u,a.v-pin.v)<1.247)continue;
          nearest=a;dist=d;
        }
        if(!link){
          if(!nearest)throw Error(name+'/'+id+' 无法从地标走到观察位');
          if(q)reason='disconnected';
          q=nearest;
          const fromYaw=fp.yaw;
          fp.yaw=atan2(pin.v-q.v,pin.u-q.u);
          fp.eye=[q.u,q.v,q.z+fp.rise];
          return {from,fromYaw,reason,distance:dist,z:q.z,pin:pin.id,steps:q.steps};
        }
      }
      if(origin&&raw===origin.z)return;
      // 主路节点与物件共坐标时使用真实交互站位。无法站立的旁观位按固定顺序就近找入口。
      const pin=L.pins.find(p=>p.kind==='work'&&hypot(p.u-x,p.v-y)<.184);
      if(!q&&pin){q=free(pin.u-2.13,pin.v);if(q)reason='work';}
      for(let i=1;i<=64&&!q;i++){
        const d=i*.125,n=Math.max(12,Math.ceil(d*34));
        for(let j=0;j<n&&!q;j++)q=free(x+d*cos(j*PI*2/n),y+d*sin(j*PI*2/n));
      }
      if(!q)throw Error(name+'/'+id+' 附近没有可接近的站位 '+JSON.stringify(from));
      fp.eye=[q.u,q.v,q.z+fp.rise];
      return {from,reason,distance:hypot(q.u-x,q.v-y),z:q.z};
    }
    let live;
    for(const id of keys){
      const fp=tasks[id],adjust=stand?nearbyFoot(id,fp):undefined,eye=fp.eye;
      const player={u:eye[0],v:eye[1],z:adjust?.z??L.ground(eye[0],eye[1])};
      const nearby=[k,...L.doors.filter(j=>P.DEPTH_WALK.seamVisible(j,player)).map(j=>j.link)];
      const wait=performance.now();
      while(!nearby.every(cache.ready)){
        cache.prepare(nearby);
        await new Promise(r=>setTimeout(r,3));
        if(performance.now()-wait>45000||cache.debug.issues.length)throw Error('相邻地层 '+nearby+JSON.stringify(cache.debug));
      }
      const begin=performance.now();
      const {batch,dm:d,used,seam}=P.DEPTH_WALK.landscape(cache,{index:k,work:null},L,player,fp,t,eco);
      if(used.size!==nearby.length)throw Error('门后场景丢失 '+id);
      const dynMs=performance.now()-begin;
      if(d.m.length){live=G.upload(d,live,true);live.noShadow=true;batch.push(live);}
      const opts={fp,day,w,h,k:1,ox:0,oy:0,time:t,msaa:samples,immersed:false,vox:false,fullMesh:false,preDepth:true,
        bulbs:[],center:eye.slice(),radius:50,contactShadows:true,lake:[0,0,0,-2200],
        lit:0,sun:[-.45,.315,.835],sunCol:[.932,.852,.719],sky:[.484,.529,.577],gnd:[.319,.306,.287]};
      P.DEPTH_LIGHT.apply(opts,L,player,eco,seam);
      if(skipDepth)opts.preDepth=false;
      const start=performance.now(),frame=G.draw(batch,opts);
      const drawMs=performance.now()-start;
      const jpg=frame.toDataURL('image/jpeg',.972).split(',')[1];
      if(gl.getError()||gl.isContextLost()||jpg.length<5000)throw Error('无效取景 '+id);
      let cover;
      if(checkCover){
        // 同一批模型、同一子像素布局。把逐片元深度结果当作基线，查出前置遮挡错误与整片漏色。
        const old=opts.preDepth;
        const pixels=early=>{
          opts.preDepth=early;G.draw(batch,opts);
          const px=new Uint8Array(w*h*4);
          gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,px);
          if(gl.getError())throw Error('读取遮挡 '+id);
          return px;
        };
        const a=pixels(false),b=pixels(true),sky=opts.skyBot.map(q=>Math.round(q*255));
        let changed=0,holes=0,delta=0;
        for(let i=0;i<b.length;i+=4){
          const d=max(Math.abs(b[i]-a[i]),Math.abs(b[i+1]-a[i+1]),Math.abs(b[i+2]-a[i+2]));
          delta+=d;
          if(d<18)continue;
          changed++;
          if(Math.abs(b[i]-sky[0])<2&&Math.abs(b[i+1]-sky[1])<2&&Math.abs(b[i+2]-sky[2])<2)holes++;
        }
        cover={old,changed,holes,delta:delta/(w*h),samples};
        opts.preDepth=old;
        if(changed>max(30,w*h*.00031)||holes>max(6,w*h*.00003))
          throw Error('前置遮挡与叶面不符 '+name+' '+id+' '+JSON.stringify(cover));
      }
      await savePhoto(name+'-'+id,jpg);
      const mirror=opts.vale?.mirror,bench={off:[],on:[]};
      if(splitWater){
        opts.vale.mirror=null;
        const save=(suffix,items=batch)=>savePhoto(name+'-'+id+'.'+suffix,
          G.draw(items,opts).toDataURL('image/jpeg',.972).split(',')[1]);
        await save('plain');
        await save('dry',batch.map(s=>s&&({...s,transparent:0})));
        opts.vale.mirror=mirror;
        if(gl.getError())throw Error('分层水景检查失败 '+id);
      }
      if(benchmark&&mirror){
        // 着色器已编译。两组用相同镜头，交错运行，同步读取最后一个像素等 GPU 真正做完。
        const pixel=new Uint8Array(4);
        const pass=(kind,count)=>{
          opts.vale.mirror=kind==='on'?mirror:null;
          const then=performance.now();
          for(let j=0;j<count;j++){opts.time=t+j/60;G.draw(batch,opts);}
          gl.readPixels(w>>1,h>>1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
          if(gl.getError())throw Error('显卡提交失败 '+kind);
          return (performance.now()-then)/count;
        };
        pass('off',2);pass('on',2);
        for(const kind of ['off','on','on','off','off','on'])bench[kind].push(pass(kind,6));
        opts.vale.mirror=mirror;
        await savePhoto(name+'-'+id+'-motion',frame.toDataURL('image/jpeg',.972).split(',')[1]);
        console.log('倒影',name,id,...['off','on'].map(kind=>bench[kind].slice().sort((a,b)=>a-b)[1].toFixed(2)));
      }
      const inside=W.hits(L,eye[0],eye[1],player.z,stand?7.8:5.65,.397);
      if(stand&&inside)throw Error(name+'/'+id+' 站位与障碍物重叠');
      stats.frames.push({id,inside,adjust,nearby,eye,pitch:fp.pitch,yaw:fp.yaw,dyn:d.p.length/9,dynMs,drawMs,mirror,bench,cover});
    }
    if(live)G.release(live);
    await saveReport(name,stats);
  }
  cache.dispose();
}
runPlaytest(async page=>{
  await page.exposeFunction('savePhoto',(id,jpg)=>fs.writeFileSync(path.join(out,id+'.jpg'),Buffer.from(jpg,'base64')));
  await page.exposeFunction('saveReport',(name,d)=>{
    report.layers[name]=d;
    const list=d.frames.map(f=>f.dynMs).sort((a,b)=>a-b),peak=Math.max(...d.frames.map(f=>f.dyn));
    console.log(name,d.frames.length,d.load?.triangles,d.solids,peak,list[list.length>>1]);
    fs.writeFileSync(path.join(out,'scenery.json'),JSON.stringify(report,null,2));
  });
  await page.evaluate(run,{w,h,day:+day,t:+second,layers:layers.split(','),filter,stand,checkCover:process.argv.includes('--coverage'),splitWater:process.argv.includes('--decompose'),benchmark:process.argv.includes('--bench'),skipDepth:process.argv.includes('--no-depth'),samples:!process.argv.includes('--no-msaa')});
  return Object.keys(report.layers);
},{viewport:{width:w,height:h},setup:p=>p.addInitScript(()=>{window.requestAnimationFrame=()=>0;})}).catch(e=>{console.error(e);process.exitCode=1});
