// node scripts/test-ravine-approach.cjs 证据目录 [1060x708] [summer] [--lamps]
// B9-103。隔离存档，在主岛实际入游戏，使用地图热区与方向键。途中不写入玩家坐标。
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const dir=process.argv[2],season=process.argv[4]||'summer';
const [width,height]=(process.argv[3]||'1060x708').split('x').map(Number);
assert(dir);fs.mkdirSync(dir,{recursive:true});
async function play(page){
  const rows=[];
  const write=()=>fs.writeFileSync(path.join(dir,'trail.json'),JSON.stringify(rows,null,2));
  const save=r=>{rows.push(r);write();return r;};
  await page.evaluate(async season=>{
    const P=PP,G=P.G,I=P.isle,D=I.fpDebug,S=G.save.settings;
    if(!P.g3.init()||!await P.g3.fullWorld())throw Error('WebGL 2 未启动');
    Object.assign(S,{fpMouse:false,fpFull:true,fpDist:0,fpMap:true,fpKeysHide:true,fpSpeed:1.5,
      fpQ:'fine',fpAdaptive:false,weather:'clear',seasonFix:season});
    const env=P.env.get();
    P.env.get=()=>({...env,time:{...env.time,hour:11.25,phase:'day',light:1}});
    await document.fonts.ready;
    await P.HORIZON.prepare(null).ready;
    P.setView('isle');I.sync();I.fpStart();D.rebuild();D.nav();
    await Promise.all([0,1].map(l=>P.ATLAS.warm(null,l).ready));
    const {PI,atan2,cos,sin,abs,hypot}=Math;
    const c=document.getElementById('stage'),g=c.getContext('2d');
    const state=()=>I.fpState(),disk=q=>[q.u,q.v,q.z,q.lv],diff=(q,p)=>hypot(q.u-p.u,q.v-p.v,q.z-p.z);
    const az=a=>atan2(sin(a),cos(a));
    const require=(ok,why,data)=>{if(!ok)throw Error(why+' '+JSON.stringify({data,q:state().q,auto:state().auto?.i}));};
    const ui=()=>{const f=state();f.mx=f.my=null;return f;};
    const key=(type,code)=>window.dispatchEvent(new KeyboardEvent(type,{code,key:code.replace(/^Key/,'').toLowerCase(),cancelable:true,bubbles:true}));
    const frame=(rate=60)=>{
      const f=state(),p={...f.q};
      D.tick(1/rate);
      require(!f.swim&&!f.air&&!D.blocked(f.q.u,f.q.v,f.q.z,7.8)&&disk(f.q).every(Number.isFinite),'脱离步道或撞到实体',p);
      const d=hypot(f.q.u-p.u,f.q.v-p.v);
      require(d<.79&&abs(f.q.z-p.z)<1.51,'路上出现位置跳变',p);
      return d;
    };
    const r=P.FORT.RAMPS[0],wind=P.RAVINE.outcrops[0];
    const t=r.ang0+(r.ang1-r.ang0)*wind.gate/r.steps;
    const stand=[r.cu+r.mid*cos(t),r.cv+r.mid*sin(t)];
    window.trailQA={
      snapshot(){
        const f=state();
        f.last=performance.now();f._cam=f._camT=null;f.aimT=-Infinity;
        g.clearRect(0,0,c.width,c.height);I.renderBack(g);I.renderFront(g);
        const gl=P.g3.canvas().getContext('webgl2');
        require(!f._err&&!f._herr&&!gl.getError()&&!gl.isContextLost(),'画面异常',f._err||f._herr);
        const cam=D.cam();
        return {xyz:disk(f.q),yaw:f.yaw,pitch:f.pitch,eye:cam.eye,distance:f.camD,heading:az(f.yaw),
          image:c.toDataURL('image/jpeg',.951).split(',')[1]};
      },
      chart(id){
        const f=ui(),lv=id==='stair'?1:0;
        const paint=()=>{g.clearRect(0,0,c.width,c.height);D.mapRender(g,c.width,c.height);return D.mapState();};
        const press=b=>{require(!!b,'找不到图上按钮',id);D.mapClick(b[0]+b[2]/2,b[1]+b[3]/2);return paint();};
        let m=paint();
        if(m.lv!==lv)m=press(m.tabs.find(t=>t[4]===lv));
        const same=p=>p.hollow===id||id==='stair'&&p.kind==='stair';
        const p=m.stops.find(same);
        require(p,'缺少地图地名',{id,stops:m.stops.map(k=>k.t)});
        const direct=m.r.labels.find(b=>same(b.p))&&!m.overlay;
        if(!direct&&!m.links.length)m=press(m.controls.find(b=>b[4]==='list'));
        if(!direct)for(let n=0;n<m.pages&&!m.links.some(b=>same(b.p));n++)m=press(m.controls.find(b=>b[4]==='next'));
        const b=(direct?m.r.labels:m.links).find(b=>same(b.p));
        require(b,'没有点击热区',p);
        const x=b.x+b.w/2,y=b.y+b.h/2;
        const prev={...f.q};
        f.mx=x;f.my=y;m=paint();
        const route=m.preview;
        require(route?.name===p.t&&diff(prev,f.q)<.001,'地图预览错误',{name:p.t,preview:route?.name,direct,point:[x,y],active:m.hover?.t,requested:D.homeWalkPoint(m,p),warm:D.warmSt()});
        const image=c.toDataURL('image/jpeg',.94).split(',')[1];
        D.mapClick(x,y);
        const a=f.auto?.pts?.at(-1);
        require(!D.mapState()&&a&&hypot(a.u-route.pts.at(-1).u,a.v-route.pts.at(-1).v)<.01,'点击与预览不一致',a);
        f.mx=f.my=null;
        return {id,lv,from:disk(prev),target:[a.u,a.v,a.lv],direct,length:route.length,image};
      },
      checkpoint(){
        const a=state(),q={...a.q},yaw=a.yaw,pitch=a.pitch;I.checkpoint();
        I.fpStop(true);I.fpStart();D.nav();
        const b=ui();
        require(diff(q,b.q)<.018&&abs(az(b.yaw-yaw))<.012&&abs(pitch-b.pitch)<.013,'重进落在错误岩层',q);
        return {from:disk(q),after:disk(b.q),yaw,pitch};
      },
      follow(label){
        const f=ui();
        const done=()=>label==='wind'?hypot(f.q.u-stand[0],f.q.v-stand[1])<.139&&abs(f.q.z-wind.z)<.93:
          label==='dew'?hypot(f.q.u-r.landA[0],f.q.v-r.landA[1])<.164&&abs(f.q.z+18)<1.08:
          label==='slope'?f.q.z<-22.814:!f.auto&&!f.mapGoal;
        let n=0,idle=0,still=0;
        const prev={...f.q};
        while(!done()&&n<4300){
          require(!!(f.auto||f.mapGoal),'在到达之前中断',label);
          const d=frame(30);n++;
          idle=d<.0002?idle+1:0;still=Math.max(still,idle);
          require(idle<7,'拐角长时间停住',label);
        }
        require(done(),'路线超时',label);
        const p=P.RAVINE.places.find(k=>k.id===label);
        if(p)require(diff(f.q,p)<.747,'偏离目的地',p);
        if(label==='pass')require(f.q.u>12.94&&abs(az(f.yaw-PI))<.05,'未停稳面向西壁',f.yaw);
        return {label,frames:n,still,start:disk(prev),end:disk(f.q)};
      },
      visit(west){
        const f=state(),src={...f.q};
        key('keydown','KeyW');frame(90);key('keyup','KeyW');
        require(!f.auto&&!f.mapGoal,'方向键未接管',src);
        const target=west?0:PI,turn=az(target-f.yaw),arr=turn>0?'ArrowRight':'ArrowLeft';
        key('keydown',arr);
        for(let k=0;k<198&&abs(az(target-f.yaw))>.0137;k++)frame(90);
        key('keyup',arr);
        require(abs(az(target-f.yaw))<.016,'无法向岩角转身',f.yaw);
        key('keydown','KeyW');
        let n=0;
        while(abs(f.q.u-24)>1.595&&n++<319)frame();
        key('keyup','KeyW');
        require(n<319&&abs(f.q.v-24)<.482,'台阶开口受阻',src);
        const out=P.RAVINE.outcrop(f.q.u,f.q.v,f.q.z);
        require(out?.frame.id===(west?'wind':'dew'),'不是目标岩台',src);
        return {id:out.frame.id,n,from:disk(src),to:disk(f.q)};
      },
      orbit(distance){
        S.fpDist=distance;
        for(let k=0;k<64;k++){
          frame();
          const f=state();f._cam=f._camT=null;D.cam();
        }
        return state().camD;
      },
      lamp({id,arrive}){
        const f=ui(),a=P.RAVINE.wick.find(w=>w.id===id);
        if(arrive){
          require(D.go(a.u-2.32*cos(a.t),a.v-2.32*sin(a.t),0),'绕不过提灯前脚石',id);
          this.follow('wall');
          for(let k=0;k<19;k++)frame();
        }
        for(let i=0;i<11;i++){
          frame();
          f._cam=f._camT=null;
          const [x,y,z]=D.cam().eye;
          f.yaw=atan2(a.v-y,a.u-x);
          f.pitch=atan2((a.z-z)*1.155/2.83,hypot(a.u-x,a.v-y));
        }
        f.aim=f.aimAt=null;f.aimT=-Infinity;
        const image=this.snapshot(),hit=D.hot();
        return {...image,off:!!P.econ.E().fixtures?.[id],aim:hit?.id,kind:hit?.k,label:hit?.label};
      }
    };
  },season);
  const call=async(fn,arg)=>page.evaluate(([fn,arg])=>window.trailQA[fn](arg),[fn,arg]);
  const shot=async(id,fn='snapshot',arg)=>{
    const {image,...state}=await call(fn,arg);
    fs.writeFileSync(path.join(dir,id+'.jpg'),Buffer.from(image,'base64'));save({id,...state});
  };
  const choose=async(id,to)=>{
    await page.keyboard.press('m');
    await shot(id,'chart',to);
  };
  const follow=async label=>save(await call('follow',label));
  try{
    await shot('00-home');
    await choose('01-map-descent','pass');
    await follow('wind');await shot('02-turn');
    save(await call('visit',true));await shot('03-wind');
    save(await call('checkpoint'));await shot('04-wind-resume');
    await choose('05-map-shelter','shelter');
    await follow('dew');await shot('06-sill');
    save(await call('visit',false));await shot('07-dew');
    save(await call('checkpoint'));await shot('08-dew-resume');
    await choose('09-map-return','shelter');
    await follow('shelter');await shot('10-shelter');
    await choose('11-map-west','pass');await follow('slope');await shot('12-slope');
    await choose('13-map-reverse','shelter');await follow('shelter');await shot('14-reverse');
    await choose('15-map-pass','pass');await follow('pass');await shot('16-west');
    save(await call('checkpoint'));await shot('17-west-resume');
    await call('orbit',7);await shot('18-west-follow');
    await choose('19-map-spring','spring');await follow('spring');await shot('20-spring');
    if(process.argv.includes('--lamps')){
      await call('orbit',0);
      for(const id of [473,474,475]){
        for(const [label,expected] of [['lit',false],['off',true],['back',false]]){
          if(label!=='lit')await page.keyboard.press('e');
          await shot('lamp-'+id+'-'+label,'lamp',{id,arrive:label==='lit'});
          assert.equal(rows.at(-1).aim,id,'灯芯准星误选 '+id+' '+label);
          assert.equal(rows.at(-1).off,expected,'实际按 E 与灯光状态不一致 '+id+' '+label);
        }
      }
    }
    await choose('21-map-retrace','stair');await follow('stair');await shot('22-retrace');
  }catch(error){
    await shot('failure').catch(()=>{});throw error;
  }
  return {entries:rows.length,season};
}
runPlaytest(play,{nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport:{width,height},setup:async page=>{
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
}}).then(r=>console.log(JSON.stringify(r))).catch(e=>{console.error(e);process.exitCode=1;});
