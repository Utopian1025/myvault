// node scripts/test-globe-routes.cjs 证据目录 [全部或用逗号分隔的真实岛屿 id]
// 从实体地球仪按 E 打开航册，选定后实际穿过两面的门。按真实地形重新判定落脚处。
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {runPlaytest}=require('./playtest-browser.cjs');
const [folder,subset='all']=process.argv.slice(2);
fs.mkdirSync(folder,{recursive:true});
async function test(page){
  page.setDefaultTimeout(97000);
  const report=await page.evaluate(async()=>{
    const P=window.PP,I=P.isle,D=I.fpDebug,G=P.g3,W=P.DOORWAY;
    if(window.petAPI||!G.init())throw Error('请用隔离浏览器运行');
    const gl=G.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
    const gpu=gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL||gl.RENDERER);
    if(/swiftshader|basic render|software|warp|llvmpipe/i.test(gpu))throw Error(gpu);
    const settings=P.G.save.settings,env=P.env.get();
    P.season=()=> 'summer';
    P.env.get=()=>({...env,time:{...env.time,hour:10.3,phase:'day',light:1},fx:{}});
    Object.assign(settings,{fpKeysHide:true,fpFull:true,fpHands:true,fpMouse:false,fpDist:0,fpMap:false,worldHigh:false,pet3d:true,
      fpAdaptive:false,islePix:false,isleBg:true,fpQ:'fine'});
    await G.fullWorld();P.setView('isle');I.sync();I.fpStart();
    const canvas=document.createElement('canvas');
    canvas.width=P.G.W;canvas.height=P.G.H;
    const ctx=canvas.getContext('2d'),f=I.fpState();
    const sites=P.GLOBE.gatePins().slice(),g=P.FORT.GATEI;
    const marks=[],images=[],recorded=new Map(),detail=G.detail;
    // 静止时复用球钉批次。按真实 revision 回读上一次观测，不伪造网格或干预缓存。
    G.detail=function(mesh,key,make,pk,revision){
      if(key!=='travel-pins')return detail.apply(this,arguments);
      const n=marks.length,reply=detail.apply(this,arguments);
      if(marks.length>n)recorded.set(revision,marks.slice(n));
      else if(recorded.has(revision))marks.push(...recorded.get(revision));
      else throw Error('首次拾取前图钉已被缓存 '+revision);
      return reply;
    };
    const ball=G.Mesh.prototype.ball;
    G.Mesh.prototype.ball=function(u,v,z,r,h,col,mat){
      if(this.pick===P.FORT.PK.globe&&(r===.034&&h===.083||r===.058&&h===.14)){
        marks.push({u,v,z,active:r===.058});
      }
      return ball.apply(this,arguments);
    };
    const orb=P.GLOBE.putOrb;
    P.GLOBE.putOrb=function(mesh,cx,cy,z,rot){
      images.push({cx,cy,z,rot});return orb.apply(this,arguments);
    };
    function render(){
      f.last=performance.now();
      ctx.clearRect(0,0,canvas.width,canvas.height);I.renderBack(ctx);I.renderFront(ctx);
      if(gl.getError()||f._herr)throw Error(String(f._herr||'着色器失败'));
      return canvas.toDataURL('image/jpeg',.968).split(',')[1];
    }
    function setPose(back,dist,side=.12,yaw=0,pitch=-.144){
      const p=D.portalFrame(I.dest()),u=p.u-p.nx*dist-p.ny*side,v=p.v-p.ny*dist+p.nx*side,z=D.surf(u,v,p.z+2.32).z;
      if(!Number.isFinite(z)||D.bodyHits(u,v,z,7.8))throw Error('起点不通 '+[u,v,z,back]);
      f.keys.clear();
      Object.assign(f.q,{u,v,z,lv:1});
      Object.assign(f,{yaw:Math.atan2(p.ny,p.nx)+yaw,pitch,air:false,vz:0,swim:false,under:false,auto:null,pose:null,camZ:null,
        crouch:false,crouchT:false,eyeH:null,bob:0,land:0,fade:0,_cam:null,_camT:null,bankAim:null});
    }
    window.marker={
      // 只指定检验起点。选择本身经正式按键及菜单，进出门由原门槛、加载线程和移动控制器决定。
      atOrb(){
        if(I.dest())throw Error('出发点未回家');
        const a=D.portalFrame(null),[x,y]=g.globe;
        const u=g.c[0]-a.nx*1.075,v=g.c[1]-a.ny*1.075,z=D.surf(u,v,g.z+1.65).z;
        if(!Number.isFinite(z)||D.bodyHits(u,v,z,7.8))throw Error('地球仪落脚点改变');
        Object.assign(f.q,{u,v,z,lv:1});f.keys.clear();
        Object.assign(f,{air:false,vz:0,swim:false,under:false,auto:null,pose:null,
          yaw:Math.atan2(y-v,x-u),pitch:Math.atan2((g.z+5.3-z-6)/2.45,Math.hypot(x-u,y-v)),camZ:null,
          eyeH:null,_hero:null,_cam:null,_camT:null,aim:null,aimT:-1e6});
        marks.length=0;images.length=0;
        render();const image=render();
        const view=images.at(-1),h=D.hot(),selected=settings.gateSel||'forest';
        if(!view||!marks.length||h?.k!=='globe'||D.fpRange(h))throw Error('拾取与实体不符 '+[h?.k,!!view,marks.length,D.fpRange(h)]);
        const actual=marks.slice(-sites.length);
        if(actual.length!==18||actual.filter(p=>p.active).length!==1)throw Error('图钉数量或选中数异常 '+actual.length);
        const labels=actual.map(({u,v,z,active})=>{
          const lat=Math.asin((z-view.z)/(2.45*1.027))*180/Math.PI;
          const lon=(Math.atan2(v-view.cy,u-view.cx)-view.rot)*180/Math.PI;
          const id=sites.find(q=>{
            const [a,b]=P.GLOBE.GEO[q];
            return Math.abs(a-lat)<1e-4&&Math.abs((lon-b+3600+180)%360-180)<1e-4;
          });
          if(!id||active!==(id===selected))throw Error('经纬或主标记不符 '+[lat,lon,id,active,selected]);
          return id;
        });
        if(new Set(labels).size!==18)throw Error('地球仪重叠标记');
        return {selected,labels,image};
      },
      start(id,back){
        if(settings.gateSel!==id||I.dest()!==(back?id:null))throw Error('选择未传给门 '+id);
        setPose(back,2.32);D.doorPush(back);D.doorWalk();
      },
      cross(id,back){
        setPose(back,.365);f.keys.add('f');
        const target=back?null:id;
        let n=0;
        for(;n<90&&I.dest()!==target;n++){D.tick(1/60);D.doorWalk();}
        f.keys.clear();
        if(I.dest()!==target||f.fade||D.bodyHits(f.q.u,f.q.v,f.q.z,7.8))throw Error('门槛落脚冲突 '+id+' '+back);
        const floor=D.surf(f.q.u,f.q.v,f.q.z+.674).z;
        if(!Number.isFinite(floor)||Math.abs(f.q.z-floor)>.78)throw Error('落点无支撑 '+[id,floor,f.q.z]);
        const image=render();
        return {n,at:{...f.q},target,floor,image};
      }
    };
    return {gpu,sites,groups:P.ROUTES.groups.map(x=>x.ids)};
  });
  report.results=[];report.pins=[];
  const sites=subset==='all'?report.sites:subset.split(',');
  assert.equal(report.sites.length,18);
  for(const id of sites){
    const {image,labels,selected}=await page.evaluate(()=>marker.atOrb());
    report.pins.push({selected,labels});
    assert.deepEqual(labels.slice().sort(),report.sites.slice().sort());
    fs.writeFileSync(path.join(folder,'orb-'+selected+'.jpg'),Buffer.from(image,'base64'));
    await page.keyboard.press('e');
    await page.locator('.routebook').waitFor({timeout:5500});
    const group=report.groups.findIndex(ids=>ids.includes(id));assert(group>=0);
    await page.evaluate(({id,group})=>{
      const menu=document.querySelector('.routebook');
      menu.querySelector('[data-group="'+group+'"]').click();
      menu.querySelector('.rt-list [data-dest="'+id+'"]').click();
      menu.querySelector('[data-cmd=choose]').click();
    },{id,group});
    await page.locator('.routebook').waitFor({state:'detached',timeout:6500});
    for(const back of [false,true]){
      await page.evaluate(({id,back})=>marker.start(id,back),{id,back});
      await page.waitForFunction(()=>{
        const s=PP.isle.fpDebug.portalStatus();if(s.error||s.fallback)throw Error(s.error||s.fallback);return s.ready;
      },null,{polling:98,timeout:89000});
      await page.waitForTimeout(989);
      const {image,...loc}=await page.evaluate(({id,back})=>marker.cross(id,back),{id,back});
      report.results.push({...loc,id,back});
      if(!back)fs.writeFileSync(path.join(folder,'door-'+id+'.jpg'),Buffer.from(image,'base64'));
      fs.writeFileSync(path.join(folder,'report.json'),JSON.stringify(report,null,2));
    }
    console.log(id,report.results.length);
  }
  const {image,labels,selected}=await page.evaluate(()=>marker.atOrb());
  assert.equal(selected,sites.at(-1));
  assert.deepEqual(labels.slice().sort(),report.sites.slice().sort());
  report.pins.push({selected,labels});fs.writeFileSync(path.join(folder,'orb-'+selected+'.jpg'),Buffer.from(image,'base64'));
  const observed=new Set(report.pins.map(o=>o.selected));
  sites.forEach(q=>assert(observed.has(q),'实际红旗缺席 '+q));
  fs.writeFileSync(path.join(folder,'report.json'),JSON.stringify(report,null,2));
  return {verified:sites.length,labels:report.sites.length,landings:report.results.length};
}
runPlaytest(test,{viewport:{width:936,height:644},nativeGPU:true,async setup(page){
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
}}).catch(err=>{console.error(err);process.exitCode=1;});
