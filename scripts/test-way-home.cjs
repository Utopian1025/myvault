// 重走各地入口、地标、路灯及钓点到门前的最后一段。选择实际地图标记，不代按 E。
// 从测试点开始使用游戏的自动步行、真实地面碰撞和按键中断。过门另见 test-doorway-live.cjs。
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs');
runPlaytest(page=>page.evaluate(()=>{
  const P=window.PP,I=P.isle,D=I.fpDebug,W=P.DEST;
  window.requestAnimationFrame=()=>0;P.g3.draw=()=>null;
  Object.assign(P.G.save.settings,{fpSpeed:1,fpFull:true,fpMouse:false,fpDist:0,dest:'sea',sound:false});
  P.setView('isle');I.sync();I.fpStart();
  const f=I.fpState(),canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  const out={routes:0,failures:[],islands:{},ticks:0,lessons:0,interruptions:0};
  function start(id,a,b){
    for(let r=0;r<=3;r+=.5)for(let i=0;i<(r?16:1);i++){
      const u=a+r*Math.cos(i*Math.PI/8),v=b+r*Math.sin(i*Math.PI/8);
      if(!D.navFree(1,u,v))continue;
      const floor=id?W.walkZ(id,u,v):0;
      const {z}=D.surf(u,v,floor+1),w=D.waterAt(u,v);
      if(!isFinite(z)||Math.abs(z-floor)>1.2||D.bodyHits(u,v,z,7.8)||w&&z<w.z)continue;
      return {u,v,z,lv:1};
    }
  }
  function click(id,byList){
    D.mapToggle();
    D.mapRender(ctx,canvas.width,canvas.height);
    const m=D.mapState(),pin=m.stops.find(p=>p.kind==='gate');
    if(!pin)throw Error('缺少门 '+id);
    const row=byList&&m.links?.find(r=>r.p?.kind==='gate');
    if(row)D.mapClick(row.x+row.w*.5,row.y+row.h*.5);
    else D.mapClick(m.r.X(pin.u),m.r.Y(pin.v));
    if(D.mapState())throw Error('没能选中门 '+id);
  }
  function testLesson(id){
    const known=P.CIV.st().know,snapshot={...known};
    const keys=Object.keys(P.CIV.KNOW).filter(k=>P.CIV.KNOW[k].where.includes(id));
    if(!keys.length)return;
    for(const key of keys)delete known[key];
    for(let i=0;i<=keys.length;i++){
      const before=JSON.stringify(known);
      const l=P.ROUTES.lesson(id),k=I.localLesson(id);
      if(!l||k!==l.key||!!known[k]!==l.done||!P.ROUTES.summary(id).includes(l.skill.name)||
         l.done!==(i===keys.length)||JSON.stringify(known)!==before)throw Error('手艺进度不符 '+id+'/'+i);
      if(!l.done){known[k]=true;out.lessons++;}
    }
    P.CIV.st().know=snapshot;
  }
  for(const id of [null,...W.LIST]){
    I.travel(id);D.nav();
    if(id&&!W.local(id)&&!W.B[id].country)testLesson(id);
    const p=D.portalFrame(id),n=id||'castle',sp=id?W.spawn(id):{u:25,v:40};
    const stops=[['入口',sp.u,sp.v]];
    if(id){
      const l=W.landmark(id),sites=W.local(id)?.sites;
      if(sites)for(const s of sites)stops.push([s.nm,...(s.stand||[s.u,s.v])]);
      else stops.push(['地标',l.u,l.v+5.5]);
      W.lamps(id).forEach(([u,v],i)=>stops.push(['路灯'+i,u,v]));
    }
    for(const s of P.ANGLING.bankList(id))stops.push([s.name,s.u,s.v]);
    let valid=0;
    for(const [label,x,y] of stops){
      const a=start(id,x,y);
      if(!a){out.failures.push({id,label,reason:'没有初始站位',x,y});continue;}
      const small=out.routes%2===1;
      canvas.width=small?463:1060;canvas.height=small?397:730;
      f.keys.clear();Object.assign(f.q,a);
      Object.assign(f,{yaw:2.3,air:false,swim:false,under:false,vz:0,pose:null,auto:null,mapGoal:null,safe:{...a},lastP:null,stuckT:0});
      click(id,!small);
      if(!valid){
        D.tick(1/60);window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyA',key:'a'}));
        D.tick(1/60);window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyA',key:'a'}));
        if(f.auto||f.mapGoal)throw Error('手动移动没有接管 '+n);
        out.interruptions++;click(id,small);
      }
      let i=0;const hz=[24,30,60,120][out.routes%4];out.routes++;
      while((f.auto||f.mapGoal)&&i++<hz*36){
        D.tick(1/hz);
        out.ticks++;
        if(f.swim||I.dest()!==id)break;
      }
      const angle=Math.atan2(p.v-f.q.v,p.u-f.q.u)-f.yaw,err=Math.abs(Math.atan2(Math.sin(angle),Math.cos(angle))),l=D.portalLocal(f.q,p);
      if(i>=hz*36||f.swim||f.air||I.dest()!==id||Math.abs(l.side)>.49||l.depth< -3.42||l.depth>-.36||err>.005||D.bodyHits(f.q.u,f.q.v,f.q.z,7.8)){
        out.failures.push({id,label,hz,a,q:{...f.q},local:l,err,i,swim:f.swim,air:f.air});
      }else valid++;
    }
    out.islands[n]=[valid,stops.length];
    console.log('PLAYTEST '+n+' '+valid+'/'+stops.length+' '+JSON.stringify(out.failures.filter(x=>x.id===id)));
  }
  if(out.failures.length||out.interruptions!==W.LIST.length+1)throw Error('回门路线未通过 '+JSON.stringify(out));
  return out;
})).catch(e=>{console.error(e);process.exitCode=1;});
