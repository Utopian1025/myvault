/* 房间里的动作只由操作者推进。身体留在原落脚点，离座时不会把碰撞体留在家具里。 */
(() => {
  'use strict';
  const PP=window.PP, G=PP.G;
  const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)), mix=(a,b,k)=>a+(b-a)*k;
  const ease=(a,b,x)=>{const q=clamp((x-a)/(b-a));return q*q*(3-2*q);};
  const angle=x=>Math.atan2(Math.sin(x),Math.cos(x));
  const E=()=>PP.econ.E(), book=()=>E().hearth||(E().hearth={});
  const point=(f,k,x)=>{f.p.n[k]=clamp(f.p.n[k]+x,0,100);};
  const rest=new Set(['sleep','nap','sit','rock','read','book','steam','view','dine']);
  const sleeping=h=>h.kind==='sleep'||h.kind==='nap';
  function phase(h,s){h.state=s;h.time=0;h.contact=false;}
  const save=()=>PP.save.soon();
  function stop(f,stand=false){
    if(f)f.pierApproach=null;
    const h=f?.hearth;
    if(!h)return;
    // 浇完水后，从高凳起身沿原轨迹回到地面。其他打断、
    // 再次取消、换房或退出窗口仍可立即停止，手动行走不会被重新带回。
    if(stand&&h.steam&&h.state==='steam'&&h.t>=.67){phase(h,'rise');return;}
    // 坐稳后主动离席，把没吃完的餐点随原本的两只手带回走道。再按一次或主动行走随即接管。
    if(stand&&h.kind==='dine'&&h.t>=.67&&['plate','bare','empty'].includes(h.state)){
      h.carryMeal=h.state==='plate';
      phase(h,'rise');return;
    }
    f.hearth=null;f._cam=null;f.aim=null;f.aimT=-Infinity;
    f.mx=f.my=null; // 离开器物时，屏幕边缘原来那次鼠标移动不能再带偏人物镜头。
    f.yaw=h.yaw;f.pitch=h.pitch;f._hyaw=f.yaw;f._hpit=f.pitch;f._vmPose=null;
    if(f.p.action==='fp'){f.p.anim='idle';f.p.eyes='open';}
    save();
  }
  // 瞭望台上的物镜将实景送到架上的观察镜。镜头位置与外侧黄铜镜筒的端面共用。
  const lenses=[1.46,2.14,3.21];
  const arrows=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'];
  function aim(f,key,on){
    const h=f?.hearth;
    if(h?.meal&&['ArrowLeft','ArrowRight'].includes(key)){
      if(on)changeDish(h,key==='ArrowLeft'?-1:1);
      return true;
    }
    if(!h?.glass||!arrows.includes(key))return false;
    if(on)h.arrows.add(key);else h.arrows.delete(key);
    return true;
  }
  function focus(f,direction=1,wrap=false){
    const h=f?.hearth;
    if(!h?.glass&&!h?.meal)return false;
    const now=performance.now();
    if(!wrap&&now-h.wheel<143)return true;
    h.wheel=now;
    if(h.meal){changeDish(h,-direction);return true;}
    h.magnify=wrap?(h.magnify+1)%3:clamp(h.magnify+direction,0,2);
    return true;
  }
  function turnScope(f,h,dt){
    const keys=h.arrows,pow=h.power;
    const spin=(keys.has('ArrowRight')?1:0)-(keys.has('ArrowLeft')?1:0);
    const tilt=(keys.has('ArrowUp')?1:0)-(keys.has('ArrowDown')?1:0);
    h.glassYaw+=spin*dt*1.61/pow+angle(f.yaw-h.lastAngle)*1.07/pow;
    h.glassPitch=clamp(h.glassPitch+tilt*dt*1.09/pow+(f.pitch-h.lastPitch)*1.07/pow,-1.326,1.475);
    h.lastAngle=f.yaw=h.yaw;h.lastPitch=f.pitch=h.pitch;
    h.power=mix(pow,lenses[h.magnify],1-Math.exp(-9.48*dt));
  }
  function lensRing(g,h,w,H){
    g.save();g.translate(0,H*.479);
    const r=Math.min(w*.448,H*.397)*(.904+.096*ease(0,.36,h.t));
    const grad=g.createRadialGradient(0,0,.72*r,0,0,r);
    grad.addColorStop(0,'#30384900');grad.addColorStop(.917,'#1f35483d');grad.addColorStop(1,'#394551a6');
    g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.fillStyle=grad;g.fill();
    g.fillStyle='#1e1b1bfa';g.rect(-w,-H,w*2,H*2);g.fill('evenodd');
    const rim=g.createLinearGradient(-r*.73,-r*.86,r*.72,r);
    for(const [u,c]of [[0,'#a96938'],[.14,'#fedc91'],[.38,'#95623e'],[.56,'#694529'],[.87,'#e1aa61'],[1,'#a7764d']])rim.addColorStop(u,c);
    const circle=(k,line,col)=>{
      g.beginPath();g.arc(0,0,k*r,0,2*Math.PI);g.lineWidth=line;g.strokeStyle=col;g.stroke();
    };
    circle(1.017,r*.036,rim);circle(1.042,1.25,'#634632');circle(1.071,.91,rim);
    const bearing=h.glassYaw+Math.PI*.5;
    g.save();g.rotate(-bearing);
    g.lineCap='round';g.lineWidth=Math.max(.756,r*.0039);g.strokeStyle='#e6ba78c4';
    for(let i=0;i<72;i++){
      const major=i%9===0;
      g.beginPath();g.moveTo(0,-r*(major?1.022:1.041));g.lineTo(0,-r*1.066);g.stroke();
      if(major){g.beginPath();g.moveTo(-r*.012,-r*1.047);g.lineTo(0,-r*1.024);g.lineTo(r*.012,-r*1.047);g.stroke();}
      g.rotate(Math.PI/36);
    }
    g.restore();
    const directions=['北','东北','东','东南','南','西南','西','西北'],b=Math.round(bearing*4/Math.PI);
    g.fillStyle='#ebc48e';g.font='400 '+clamp(r*.072,13,22)+'px "Desktopia Brush",serif';
    g.fillText(directions[(b%8+8)%8]+'  ·  '+lenses[h.magnify].toFixed(1)+' 倍',0,-r*1.135);
    const k=r*.077;
    g.strokeStyle='#ffe6b780';g.lineWidth=1.2;g.shadowColor='#2f1b10';g.shadowBlur=2;
    for(let j=0;j<4;j++){
      g.beginPath();g.moveTo(0,.49*k);g.lineTo(0,k);g.stroke();g.rotate(Math.PI/2);
    }
    g.restore();
  }
  // 点桌边哪个位置，就从自己这一侧最近的凳子入座。图上的公共交互点只用于指路。
  // 走到凳后以前不要取出食物，取消、切换伙伴或退出地图都能原样收住。
  function diningSeat(pr,q){
    let seat=null,d=Infinity;
    for(const s of pr.chairs||[]){
      const n=Math.hypot(s.u-q.u,s.v-q.v);
      if(n<d){seat=s;d=n;}
    }
    if(!seat)return null;
    const {u,v,yaw}=seat;
    return {seat,d,at:[u-1.08*Math.cos(yaw),v-1.08*Math.sin(yaw),pr.at?.[2]??pr.lv]};
  }
  function placeMeal(f,h,opt){
    const {econ}=PP,pickle=h.kind==='taste';
    h.meal=true;h.pickled=pickle;h.walk=opt.walk;h.wheel=-Infinity;
    if(!pickle){
      const selected=diningSeat(h.pr,f.q);
      if(selected&&selected.d<6.371){
        const {seat:closest}=selected;
        h.chair=[closest.u,closest.v,closest.z];h.face=closest.yaw;h.pillow=0;
      }
    }
    const left=!pickle&&econ.tableLeft(f.p);
    h.choices=pickle?(econ.count('pickle')?['pickle']:[]):left?[left]:
      Object.keys(E().bag).filter(id=>econ.ITEMS[id]?.kind==='dish'&&econ.edible(id)&&econ.count(id));
    h.dish=h.choices[0];h.half=!!left;h.pick=0;
    h.baseHunger=f.p.n.hunger;
    phase(h,h.dish?'plate':'bare');
  }
  function changeDish(h,by){
    if(h.state!=='plate'||h.half||h.choices.length<2)return;
    h.pick=(h.pick+by+h.choices.length)%h.choices.length;
    h.dish=h.choices[h.pick];h.time=0;
  }
  function mouthful(f,h){
    if(h.state!=='bite')return;
    // 水果、汤、面包和腌菜都要到入口的这帧才从背包结算。
    if(!h.contact&&h.time>=.891){
      const ok=PP.econ.tableBite(f.p,h.dish,{finish:h.half});
      h.contact=true;
      if(!ok){h.dish=null;phase(h,'bare');return;}
    }
    if(h.time>=1.457){
      if(h.half||h.pickled)phase(h,'empty');
      else{h.half=true;phase(h,'plate');}
    }
  }
  // 水泵前的空地在信箱与木盆之间，角色站稳后才会拿杯。路线与真实走路用同一个碰撞检测。
  function pierPath(from,end,clear){
    const line=(a,b)=>{
      const n=Math.max(1,Math.ceil(Math.hypot(b.u-a.u,b.v-a.v)/.062));
      for(let i=1;i<=n;i++)if(!clear(mix(a.u,b.u,i/n),mix(a.v,b.v,i/n)))return false;
      return true;
    };
    if(line(from,end))return [end];
    const near={u:23.892,v:52.796},head={u:23.892,v:51.436},back={u:23.801,v:53.282};
    for(const route of [[near],[head],[back],[head,near],[back,near]]){
      const next=route.concat(end);
      if(next.every((p,i)=>line(i?next[i-1]:from,p)))return next;
    }
  }
  function approachPier(f,clear){
    if(f.pierApproach)return;
    if(PP.COOKERY.busy(f)||f.cookApproach||f.wheel||f.crouch||f.crouchT){
      PP.ui.toast('站稳脚步，腾出双手再接水。',1.85);return;
    }
    const site=PP.PROTAGONIST.pierStand(f.p);
    const path=f.q.lv===1&&Math.abs(f.q.z-.25)<.52&&pierPath(f.q,site,clear);
    if(!path){PP.ui.toast('走到信箱和木盆之间，再靠近水泵。',2.2);return;}
    f.keys.clear();f.auto=f.mapGoal=f.through=f.pose=f.bankAim=f.sampleFocus=null;
    f.mx=f.my=f._cam=f._camT=f._vmPose=f.aim=null;f.aimT=-Infinity;
    f.pierApproach={path,site,owner:f.p,t:0};
  }
  function pierStep(f,dt,move,speed,stopNow){
    const a=f.pierApproach,q=f.q;
    if(!a)return false;
    if(stopNow||f.p!==a.owner||PP.COOKERY.busy(f)||f.auto||f.mapGoal||a.t>5||
        ['f','b','l','r','jump','tr','tl','crouch'].some(k=>f.keys.has(k))){
      f.pierApproach=null;return false;
    }
    const p=a.path[0],site=a.site,r=clamp(dt,0,.05);
    const du=p.u-q.u,dv=p.v-q.v,d=Math.hypot(du,dv),dist=Math.min(d,r*4.35*speed);
    a.walking=dist>1e-6;
    a.t+=r;
    if(a.walking){
      if(!move(du*dist/d,dv*dist/d)||Math.hypot(q.u-p.u,q.v-p.v)>d-dist+.012||Math.abs(q.z-.25)>.52){
        f.pierApproach=null;
        PP.ui.toast('先让开木盆，走到水泵侧面。',2.05);return false;
      }
      f.bob+=r*8;
    }
    const tilt=-.551;
    f.yaw+=clamp(angle(site.yaw-f.yaw),-r*4.911,r*4.911);
    f.pitch+=clamp(tilt-f.pitch,-r*2.786,r*2.786);
    f._cam=f._camT=f._vmPose=null;
    f.p.anim=a.walking?'walk':'idle';
    if(Math.hypot(q.u-p.u,q.v-p.v)>.0001)return true;
    if(a.path.length>1){a.path.shift();return true;}
    if(Math.abs(angle(site.yaw-f.yaw))>.001||Math.abs(f.pitch-tilt)>.001)return true;
    f.pierApproach=null;
    f.yaw=site.yaw;f.pitch=tilt;
    start(f,{k:'tap'},null,{dock:true});
    return true;
  }
  function start(f,item,cam,opt={}){
    if(f.hearth)return true;
    const pr=item.k==='prop'?item.pr:null,tea=pr?.activity==='tea';
    const kind=tea||item.k==='tap'?'drink':pr?.f==='tub'?'bath':pr?.activity||pr?.do;
    const fire=kind==='wood'||kind==='stoke';
    const atTable=kind==='dine'||kind==='taste';
    if(!rest.has(kind)&&!fire&&!atTable&&!['drink','wash','bath','tele'].includes(kind))return false;
    if(atTable&&(f.cup||f.work&&performance.now()<f.work.t0+f.work.dur)){PP.ui.toast('先腾出双手',1.25);return true;}
    if(f.air||f.glide||f.swim||f.lift||f.cafeManual||f.work?.cafeJob||f.fish||(f.wood&&!fire)||f.p.action!=='fp'){
      PP.ui.toast(f.air||f.glide?'落地后再试':'先收好手里的东西',1.25);return true;
    }
    if(fire){
      if(f.cup||f.work&&performance.now()<f.work.t0+f.work.dur){
        PP.ui.toast('空出两只手，再来抱柴',1.4);return true;
      }
      if(E().fort?.fuel>=99.5&&!f.wood){
        PP.ui.toast('石炉很满，留着干柴过夜吧',1.65);return true;
      }
      if(!f.wood&&opt.stock()<.5){
        PP.ui.toast('干柴用完了，去林子捡落枝吧',1.75);return true;
      }
      if(kind==='stoke'&&!f.wood||kind==='wood'&&f.wood){
        opt.walk(f.wood?'stoke':'wood');return true;
      }
    }
    if(pr?.spot&&G.pets.some(p=>p!==f.p&&(p._usePr?.id===pr.id||p.isleSpot&&Math.hypot(pr.spot.u-p.isleSpot.u,pr.spot.v-p.isleSpot.v)<.72))){
      PP.ui.toast('这儿有伙伴在休息，换个位置吧',1.5);return true;
    }
    const reading=kind==='read'||kind==='book',spot=pr?.sleeper||pr?.spot,q=f.q,base=q.z;
    const h=f.hearth={kind,state:'ready',time:0,t:0,owner:f.p.d.id,cam,yaw:f.yaw,pitch:f.pitch,at:[q.u,q.v,q.z],
      seat:rest.has(kind),page:0,opened:reading,bed:pr?.id===166,pr,hot:opt.hot,liquid:0,pet:f.p,
      oldEnergy:f.p.n.energy,oldWater:f.p.n.thirst};
    h.key=String(pr?.id||'spring');
    if(item.k==='tap'&&opt.dock)h.dock=true;
    if(sleeping(h))h.quilt=h.bed?'loom':kind==='nap'?'nest':E().room?.bed?'rose':'willow';
    if(kind==='taste')placeMeal(f,h,opt);
    else if(kind==='tele'){
      const fixed=PP.FORT.SPYGLASS;
      h.glass=fixed;h.glassYaw=fixed.yaw;h.glassPitch=fixed.pitch;
      h.arrows=new Set();h.magnify=0;h.power=lenses[0];h.wheel=-Infinity;
      h.lastAngle=f.yaw;h.lastPitch=f.pitch=0;phase(h,'scope');
    }else if(fire){
      h.walk=opt.walk;h.stock=opt.stock;h.fire=true;h.gather=kind==='wood';
      h.oldHeat=E().fort.fuel;
      const tier=Math.max(0,Math.min(2,Math.ceil(Math.round(h.stock()*3/35)/3)-1));
      h.target=pr.cuts?.[tier]||pr.target;
      phase(h,h.gather?'pick':'feed');
    }else if(h.seat){
      const near=spot&&Math.hypot(spot.u-q.u,spot.v-q.v)<6&&Number.isFinite(spot.z)&&Math.abs(spot.z-base)<6;
      h.chair=near?[spot.u,spot.v,spot.z]:[q.u,q.v,base+1.6];
      h.face=near&&Number.isFinite(spot.yaw)?spot.yaw:f.yaw;
      // 床尾指向正前方。固定床从窗边朝外，DIY 的小床床头在局部负 X 端。
      // 交互落脚点在床的侧面，用它作朝向会让人斜躺到床外。
      if(near&&h.bed)h.face+=Math.PI;
      h.pillow=near?(h.bed?1.135:kind==='nap'?.216:1.87):0;
      h.name=reading?'梅叶手抄本':sleeping(h)?(h.bed?'阁楼下的卧室':'柔软的枕头'):'在这里歇脚';
      if(kind==='dine')placeMeal(f,h,opt);
      else if(kind==='steam'){
        h.steam=true;h.target=pr.target;h.walk=opt.walk;
        h.face=Math.atan2(h.target[1]-h.chair[1],h.target[0]-h.chair[0]);
        h.hot=E().fort?.fuel>8;h.vapour=-100;phase(h,'steam');
        if(h.hot)checkWater(h);
      }else if(kind==='view'){
        h.window=true;h.face-=Math.PI/2;phase(h,'lookout');
      }else phase(h,reading?'read':'sit');
    }else if(kind==='drink'){
      if(pr?.dew){h.dew=true;h.record=E();h.fill=PP.DEW_KEEPER.read().fill;}
      const n=h.dew?1:book().cups?.[h.key];
      h.amount=h.liquid=Number.isInteger(n)?clamp(n,0,3):0;
      if(tea){
        h.tea=true;
        const leaf=book().tea;
        // 夹起的茶叶不入账。落进杯子后即使放下，人走了仍留在原处。
        h.leaf=leaf?.cup===h.key;
        h.since=h.leaf&&Number.isFinite(leaf.brew)?leaf.brew:0;
        h.sprigs=PP.econ.count('tea');
        h.age=h.since?Math.max(0,(Date.now()-h.since)/1e3):0;
      }
      phase(h,h.dew?'drawDew':h.amount?'drink':h.tea&&!h.leaf&&h.sprigs?'leaves':'cup');
    }else{
      h.bath=kind==='bath';
      h.towel=kind==='bath'&&pr?.f==='tub'?'tub-'+h.key:kind;
      h.wet=!!book()[h.towel];
      if(h.bath){
        const basin=pr.basin||pr.spot;
        if(basin&&Math.hypot(q.u-basin.u,q.v-basin.v)<=6.42&&Math.abs(basin.z-q.z)<5){
          const yaw=Math.atan2(pr.at[1]-basin.v,pr.at[0]-basin.u);
          // basin.z 是水位。臀部坐到缸底，坐高与第一、第三人称共用同一副骨架。
          h.waterLine=basin.z+(pr.f==='tub'?.024*(PP.FORT?.FS||.8):0);
          h.basin=[basin.u-.456*Math.cos(yaw),basin.v-.456*Math.sin(yaw),base+.104];
          h.face=yaw;
        }
      }
      phase(h,h.wet?'soap':'dip');
    }
    if(h.state==='cup'||h.state==='leaves'||h.state==='dip')checkWater(h);
    f.auto=null;f.pose=null;f.bankAim=null;f.keys.clear();f._cam=null;f.mx=f.my=null;
    f.p.anim=h.seat?'sit':'idle';
    return true;
  }
  function cups(h,n){
    const data=book();
    (data.cups||(data.cups={}))[h.key]=h.amount=n;
    if(!n){
      delete data.cups[h.key];
      if(h.leaf)delete data.tea;
    }else if(h.leaf&&!h.since){
      h.since=Date.now();h.age=0;
      data.tea.brew=h.since;
      data.tea.hot=h.hot=E().fort?.fuel>8;
    }
    save();
  }
  function checkWater(h){
    const v=PP.CIV.st();
    h.need=h.kind==='drink'?.08:h.bath?2:h.steam?.16:.45;
    if(v.water+1e-9>=h.need)return;
    h.returnTo=h.steam?'steam':h.kind==='drink'?(h.tea&&!h.leaf&&h.sprigs?'leaves':'cup'):'dip';
    phase(h,'prime');
    if(v.water+v.reserve<h.need){h.warn='储水用完了，等西檐再积些雨露';h.warnTime=3;}
  }
  function pressPump(h){
    if(PP.CIV.st().water>=h.need){phase(h,h.returnTo);return;}
    if(PP.CIV.st().reserve<.001){checkWater(h);return;}
    phase(h,'pump');
  }
  const canPress=h=>h.t>=(h.dock?.48:h.basin&&h.state==='soap'?.67:.28)&&
    !(h.dockFilled&&h.state==='drink'&&h.time<.45);
  const canStopPour=h=>h.stopAt==null&&(h.amount>0||h.time>.39);
  function press(f){
    const h=f?.hearth;
    if(!h||!canPress(h))return;
    h.warnTime=0;
    if(h.kind==='cook')return PP.COOKERY.press(h);
    switch(h.state){
      case 'scope':focus(f,1,true);break;
      case 'plate':phase(h,'bite');break;
      case 'bare':{
        const act=h.pickled?PP.CRAFT.jar():'cookp';
        if(act==='pack'||act==='lift'){h.jar=act;phase(h,'seal');}
        else if(act==='rest')phase(h,'rise');
        else {stop(f);h.walk?.(act);}
        break;
      }
      case 'empty':case 'lookout':phase(h,'rise');break;
      case 'steam':{
        h.hot=E().fort?.fuel>8;
        if(!h.hot){stop(f);h.walk?.('wood');break;}
        checkWater(h);if(h.state==='steam')phase(h,'ladle');
        break;
      }
      case 'carry':stop(f);h.walk('stoke');break;
      case 'prime':pressPump(h);break;
      case 'pump':break;
      case 'leaves':phase(h,'scatter');break;
      case 'cup':
        h.dry=false;
        if(h.tea&&h.t<.741)h.queuedPour=true;
        else phase(h,'pour');
        break;
      case 'pour':
        if(canStopPour(h))h.stopAt=Math.max(.62,h.time);
        break;
      case 'drawDew':h.queued=true;break;
      case 'drink':if(h.dock)h.dockFilled=false;phase(h,'sip');break;
      case 'sit':
        if(h.pr?.id===454)phase(h,'rise');
        else if(sleeping(h))phase(h,'lie');
        else {h.opened=true;phase(h,'open');}
        break;
      case 'lie':
        if(h.time<.185)break;
        h.reclined=recline(h);
        f.p.eyes='open';f.p.anim='sit';phase(h,'wake');break;
      case 'wake':case 'rise':case 'fold':case 'sip':case 'turn':case 'open':case 'rub':case 'finish':case 'wring':break;
      case 'read':if(h.page===2)phase(h,'fold');else phase(h,'turn');break;
      case 'dip':phase(h,'rub');break;
      case 'soap':phase(h,'wring');break;
      case 'clean':phase(h,'finish');break;
    }
  }
  function step(f,dt,blocked=false){
    const h=f.hearth,q=f.q;
    if(blocked||h.dew&&h.record!==E()||h.owner!==f.p.d.id||f.p.action!=='fp'||q.z!==h.at[2]||q.u!==h.at[0]||q.v!==h.at[1]||['f','b','l','r','jump'].some(k=>f.keys.has(k))){
      stop(f);return false;
    }
    dt=clamp(dt,0,.15);h.time+=dt;h.t+=dt;h.warnTime-=dt;
    f._cam=null;
    const t=h.time,s=h.state;
    if(h.kind==='cook')return PP.COOKERY.step(f);
    if(h.dew&&h.amount){
      // 放绳、收绳时只借出一杯，不把动画当成消耗。天气、住户和玩家共用同一口缸。
      const d=PP.DEW_KEEPER.read();
      if(!d.canDraw||d.action==='draw'&&(PP.DEW_KEEPER_ART?.occupies?.(d,'jar')??true)){
        PP.ui.toast(d.pending?d.line:d.frozen?'水缸结了冰。':d.canDraw?'等伊芙舀完再来吧。':'缸里不够一杯了。',1.8);
        stop(f);return false;
      }
      if(s==='drawDew'){
        if(t<1.376)h.fill=d.fill;
        if(t>=3.462)phase(h,h.queued?'sip':'drink');
      }
    }
    if(s==='scope')turnScope(f,h,dt);
    if(s==='bite')mouthful(f,h);
    if(s==='seal'){
      if(!h.contact&&t>=.782){h.contact=true;h.result=PP.CRAFT.tendJar(h.jar);}
      if(t>1.462){
        const take=h.result&&h.jar==='lift';
        if(take){h.dish='pickle';h.choices=['pickle'];}
        h.jar=null;phase(h,take?'plate':'bare');
      }
    }
    // 上一杯撒过茶叶就放回桌上，再次按 E 较快时记住意图，先等提梁入掌。
    if(s==='cup'&&h.queuedPour&&h.t>=.741){h.queuedPour=false;phase(h,'pour');}
    if(s==='scatter'){
      if(t>=.597&&!h.contact){
        h.contact=true;
        if(PP.econ.give('tea',-1)){
          h.leaf=true;book().tea={cup:h.key,brew:0};save();
        }else{
          h.sprigs=0;phase(h,'cup');h.warn='叶罐已空，先喝口清水';h.warnTime=1.45;return true;
        }
      }
      if(t>=1.216){phase(h,'cup');checkWater(h);}
    }
    if(h.leaf&&h.since){
      h.age=Math.max(0,h.age+dt,(Date.now()-h.since)/1e3);
      h.hot=!!book().tea?.hot&&h.age<480;
    }
    if(h.steam){
      h.hot=E().fort?.fuel>8;
      if(s==='ladle'){
        if(t>=.675&&!h.contact){
          h.contact=true;
          if(!h.hot){phase(h,'steam');return true;}
          if(!PP.CIV.useWater(h.need)){phase(h,'steam');checkWater(h);return true;}
          E().fort.fuel=Math.max(0,E().fort.fuel-.36);
          h.vapour=h.t;save();
        }
        if(t>=1.612)phase(h,'steam');
      }
      if(h.t-h.vapour<5.2){point(f,'fun',dt*.88);point(f,'energy',dt*.58);}
    }
    if(s==='pick'){
      if(t>=.51&&!h.contact){
        const take=Math.min(35,h.stock());
        if(take<.5){stop(f);PP.ui.toast('最后一捆已经被抱走啦',1.4);return false;}
        h.contact=true;f.wood=take;
      }
      if(t>=1.07)phase(h,'carry');
    }
    if(s==='feed'){
      if(t>=.675&&!h.contact){
        h.contact=true;
        h.used=PP.CIV.feedFire(f.wood);f.wood=0;save();
        h.heat=Math.round(E().fort.fuel);
      }
      if(t>=1.87)stop(f);
    }
    if(s==='pump'){
      if(t>.43&&!h.contact){h.contact=true;h.moved=PP.CIV.pumpWater();save();}
      if(t>.91){phase(h,h.returnTo);checkWater(h);}
    }
    if(s==='pour'){
      // 杯沿下有三道刻线，每次水流越过一道才从水塔实际取出八十毫升。
      if(!h.dry&&h.amount<3 && t>=.61+h.amount*.355 && (h.stopAt==null||h.stopAt>=.61+h.amount*.355)){
        if(PP.CIV.useWater(.08))cups(h,h.amount+1);
        else h.dry=true;
        // 剩水不足一口时只收壶一次。不能每帧重写停止时间，否则缺水会卡在原地。
        if(h.dry||PP.CIV.st().water+1e-9<.08){
          h.dry=true;h.stopAt??=t;
        }
      }
      if(t>=(h.stopAt??1.45)+.48){
        if(h.dock)h.dockFilled=h.amount>0;
        // 只在第一次收壶时换手。抿下一口回到 drink 后仍用同一只手托住杯子。
        else if(h.amount)h.pouredAt=h.t;
        h.stopAt=null;h.liquid=h.amount;phase(h,h.amount?'drink':'cup');if(!h.amount)checkWater(h);
      }
    }
    if(s==='sip'){
      if(t>=.69&&!h.contact){
        h.contact=true;
        if(h.dew){
          const result=PP.DEW_KEEPER.act('sip');
          if(!result.ok){PP.ui.toast(result.line,1.9);stop(f);return false;}
          h.waterLineText=result.line;
        }else PP.CIV.swallow(.08);
        point(f,'thirst',24);
        if(h.leaf)point(f,'fun',h.age>1.65?3:1);
        if(h.dew)h.amount=0;else cups(h,Math.max(0,h.amount-1));
      }
      if(t>=1.33){if(h.amount)phase(h,'drink');else phase(h,'finish');}
    }
    h.liquid=mix(h.liquid,h.amount,1-Math.exp(-dt*13));
    if(s==='lie'&&t>1.04){
      const rest=Math.min(dt,t-1.04);
      f.p.eyes='closed';f.p.anim='sleep';
      point(f,'energy',rest*(h.kind==='nap'?1.7:3.2));point(f,'fun',rest*.12);
    }else if(h.seat&&!sleeping(h)&&h.t>.7&&s!=='rise'){
      point(f,'energy',Math.min(dt,h.t-.7)*(h.kind==='rock'?.72:.46));
    }
    if(s==='wake'&&t>.89)phase(h,'rise');
    if(s==='open'&&t>.58)phase(h,'read');
    if(s==='turn'&&t>.65){h.page++;point(f,'fun',3);save();phase(h,'read');}
    if(s==='fold'&&t>.48){h.opened=false;phase(h,'rise');}
    if(s==='rub'){
      if(t>=(h.basin?.751:.38)&&!h.contact){
        h.contact=true;
        if(!PP.CIV.useWater(h.need)){
          // 别的用水点先用完了罐里最后一点水。起身跨回压泵处，不把人瞬移到岸上。
          if(h.basin)phase(h,'backToPump');
          else{phase(h,'dip');checkWater(h);}
          return true;
        }
        if(h.basin)h.soakedHere=true;
        book()[h.towel]=h.wet=true;save();
      }
      if(t>1.03)phase(h,'soap');
    }
    if(s==='backToPump'&&t>.51){phase(h,'dip');checkWater(h);}
    if(s==='wring'&&t>1.03){delete book()[h.towel];point(f,'fun',h.bath?(h.hot?10:3):4);save();phase(h,'clean');}
    if((s==='finish'&&t>(h.dew?1.24:.51))||(s==='rise'&&t>.63))stop(f);
    return true;
  }
  const recline=h=>h.state==='lie'?ease(0,1.04,h.time):h.state==='wake'?(h.reclined??1)*(1-ease(0,.89,h.time)):0;
  // 城堡的批次可能先于角色构造。台面与提梁读取同一个时刻，避免第一帧少一壶或多一壶。
  // 收壶结束时右手经过提梁，举杯和低头同步稍候。连续饮用只有第一口可能需要等。
  function sipStart(h){
    if(!h?.tea||h.pouredAt==null)return .03;
    const since=Math.max(0,h.t-h.pouredAt-h.time);
    return Math.max(.03,.237-since);
  }
  function teaLift(h){
    if(!h?.tea)return 0;
    if(h.state==='scatter')return ease(.788,1.046,h.time);
    if(h.state==='pour'||h.state==='cup')return ease(.282,.642,h.t);
    return h.pouredAt==null?0:1-ease(.062,.354,h.t-h.pouredAt);
  }
  const grate=h=>h?.state==='feed'?ease(.027,.419,h.time)*(1-ease(.914,1.468,h.time)):0;
  const entry=h=>ease(0,.67,h.t)*(h.state==='rise'?1-ease(0,.63,h.time):h.state==='finish'?1-ease(h.dew?.83:0,h.dew?1.24:.51,h.time):1);
  // 坐稳后让巾角入水，再提到面前。洗手池仍在岸上就能碰到。
  const immersion=h=>!h?.basin?1:h.state==='rub'?ease(.009,.68,h.time):
    h.state==='backToPump'?1-ease(0,.51,h.time):h.wet?1:0;
  const bathDip=h=>!h?.basin?0:h.state==='rub'?ease(.567,.762,h.time)*(1-ease(.864,1.03,h.time)):
    h.state==='backToPump'?1-ease(0,.159,h.time):0;
  // 杯内径相同，短吻主角的眼睛却离唇近得多。按眼唇距离和窗宽留出
  // 最小的侧边余量，同一杯水三次举杯都不变焦。这里不移动眼位、身体或转头输入。
  function cupView(f,a,cam,aspect,still=false){
    const h=f.hearth,v=f._cupView,now=f.last||0;
    if(still||cam.third||f.orbit||f.air||f.auto||f.swim||f.pose||f.bankAim||f.work){
      f._cupView=null;return cam;
    }
    if(h?.kind==='drink'&&a?.cupRatio>0){
      // 举到见底时，眼睛离杯心比眼唇间距近。按实测最近一口留出约一成七的余量。
      const need=Math.min(1.353+.271*(1-ease(.54,.96,aspect)),2*Math.atan(1.174*a.cupRatio/clamp(aspect,.54,1)));
      const extra=clamp(need-cam.fov,0,.22)*entry(h);
      if(extra>0){
        f._cupView={at:now,who:f.p,extra};
        cam.fov+=extra;
      }else f._cupView=null;
    }else if(v){
      // Esc 取消或物品被切换。余量平缓收回，不影响走动和准星。
      if(h||v.who!==f.p||now<v.at||now-v.at>=432)f._cupView=null;
      else cam.fov+=v.extra*(1-ease(0,432,now-v.at));
    }
    return cam;
  }
  function camera(f,fallback){
    const h=f.hearth;
    if(h.glass){
      const scale=Math.min(1,(G.W||1000)/(G.H||700));
      return {...fallback,eye:[...h.glass.eye],yaw:h.glassYaw,pitch:h.glassPitch,third:0,
        fov:2*Math.atan(.91/(h.power*Math.max(.61,scale)))};
    }
    return fallback;
  }

  function guide(h){
    if(h.kind==='cook')return PP.COOKERY.guide(h);
    if(h.warnTime>0)return ['',h.warn];
    const e='E',s=h.state;
    const gain=(k,o)=>Math.max(0,Math.round(h.pet.n[k]-o));
    if(!canPress(h)&&(h.kind==='drink'||h.meal))return ['',''];
    if(s==='plate'){
      const name=PP.econ.ITEMS[h.dish].name,kind=PP.TABLEWARE?.kind?.(h.dish);
      const sip=kind==='cup'||kind==='soup';
      const verb=h.half?(sip?'喝完':'吃完'):h.pickled?'尝一口':sip?'喝一口':'尝尝';
      return [e,verb+name+
        (!h.half&&h.choices.length>1?'   ·   ← → 换菜':'')];
    }
    if((s==='rise'&&h.meal)||s==='bite')return ['',''];
    if(s==='empty'){
      const n=gain('hunger',h.baseHunger);
      return [e,(h.pickled?'放回小碟':'离席')+(n?'   ·   饱腹值已恢复 '+n+' 点':'')];
    }
    if(s==='bare')return [e,h.pickled?PP.CRAFT.jarHint():'还没有菜，去厨房'];
    if(s==='seal')return ['',h.contact&&!h.result?'再看看坛里的情况':h.jar==='pack'?
      h.contact?'已封坛，半小时后可开':'把卷心菜压紧':h.contact?'取出三碟酸菜':'掀开坛盖'];
    if(s==='lookout')return [e,'离开窗边'];
    if(s==='steam')return [e,h.hot?(h.t-h.vapour<5?'再浇一勺':'舀水，浇在热石上'):'炉石凉了，去柴房'];
    if(s==='ladle')return ['',h.contact?'水汽升起来了':'舀起一勺水'];
    if(s==='scope')return [e,'调焦   ·   方向键转动'];
    if(s==='pick')return ['',h.contact?'抱稳柴捆':'伸手取柴'];
    if(s==='carry')return [e,'走去地窖石炉'];
    if(s==='feed')return ['',h.contact?h.used?'炉火 '+h.heat+'%   ·   '+(h.heat>8&&h.oldHeat<=8?'浴水暖起来了':'添好柴了'):'石炉已满，余柴留在柴房':'把柴送进炉膛'];
    if(s==='prime')return PP.CIV.st().reserve>=.001?[e,'压泵取水   ·   西檐存水 '+PP.CIV.st().reserve.toFixed(1)+' 升']:['','水罐空了，等西檐积起雨露'];
    if(s==='pump')return ['',h.contact?'泵入 '+Math.round(h.moved*1000)+' 毫升':'压下木柄'];
    if(h.kind==='drink'){
      // 只在动作能被接收的那一段提示。举杯、茶叶落水、转腕收壶由手和水面交代。
      if(h.dew){
        if(s==='drawDew'&&!h.queued)return [e,'舀起后喝一口'];
        if(s==='drink')return [e,PP.DEW_KEEPER.read().source==='spring'?'喝一口山泉':'喝一口清水'];
        return ['',''];
      }
      if(s==='leaves')return [e,'拈一撮茶叶'];
      if(s==='cup'&&!h.queuedPour){
        if(h.dock)return [e,'压杆接水'];
        if(h.leaf)return [e,E().fort?.fuel>8?'冲入热水':'炉火已熄，泡凉茶'];
        return [e,h.tea?'倒清水   ·   温室可种茶':'倒水'];
      }
      if(s==='pour'&&canStopPour(h)&&h.amount<3)return [e,h.dock?'松开压杆':'收壶'];
      if(s==='drink'){
        if(h.leaf)return [e,h.hot?'抿一口热茶':'喝口凉茶'];
        return [e,h.amount===1?'喝完这一口':'喝一口'];
      }
      return ['',''];
    }
    if(s==='sit'&&h.pr?.id===454)return [e,'起身'];
    if(s==='sit')return [e,sleeping(h)?'躺下，盖好被子':'翻开手抄本'];
    if(s==='lie')return [e,h.time<1.04?'起身':'起床   ·   '+(h.pet.n.energy>=99.5?'睡饱了':'精力 '+Math.round(h.pet.n.energy))];
    if(s==='read')return [e,h.page===2?'合上书，起身':'翻一页'];
    if(s==='wake'||s==='rise')return ['',gain('energy',h.oldEnergy)?'精力恢复 '+gain('energy',h.oldEnergy):'起身'];
    if(s==='dip')return [e,h.bath?(h.hot?'坐进温水，打湿毛巾':'水有点凉，坐进浴缸'):'把手帕浸湿'];
    if(s==='backToPump')return ['','水罐见底了，去压泵取水'];
    if(s==='soap')return h.basin&&h.t<.67?['','坐进水中']:[e,h.bath?'拧干，擦脸':'把手帕拧干'];
    if(s==='clean')return [e,h.bath?'跨出浴缸，挂好毛巾':'叠好手帕'];
    return ['',''];
  }
  // 把实时笔记排到手中书页的两组局部坐标上，与书脊和视口一起缩放。
  const recipes=[
    ['西檐收雨','细雨顺着瓦当，','从铜管落入水塔。','水少时压下木柄，','还能取些晨露。'],
    ['沿水而行','不妨沿着草岸走，','看看水面下的鱼。','潜入水底后按住 I，','能跟游到浅岸。'],
    ['灯下夜读','天暗了，点一盏灯。','在卧室找一张床，','坐到柔软的毯子上，','再把被子拉好。']
  ];
  let fibre;
  // 文字和纸张使用同一页的世界点。摄像机离开书本正面就停止投字，不能透过后脑显示。
  function paperRay(camera,p){
    if(!camera||!p)return null;
    const {eye,yaw,pitch,fov}=camera;
    const a=Math.cos(yaw),b=Math.sin(yaw),c=Math.cos(pitch),d=Math.sin(pitch);
    const x=2.83*(p[0]-eye[0]),y=2.83*(p[1]-eye[1]),z=1.155*(p[2]-eye[2]);
    const nx=-x*b+y*a,ny=x*a+y*b;
    const depth=z*d+ny*c;
    if(depth<.25)return null;
    const k=.5/(depth*Math.tan(.5*fov));
    return [k*nx,k*(ny*d-z*c)];
  }
  // 书页在三维场景中，字墨由上层画笔描。转到身后时，按本帧头、角和耳朵的真实轮廓裁掉被挡的字，
  // 不能把书页画在读者头上。只做一遍投影，不读回深度缓冲，也不按物种硬编码遮罩。
  function readerShadow(camera,frame){
    const points=frame?.face?.headMesh?.P;
    if(!points||!camera.third)return null;
    const yaw=camera.yaw,pitch=camera.pitch,cs=Math.cos(yaw),sn=Math.sin(yaw);
    const c=Math.cos(pitch),d=Math.sin(pitch),s=.5/Math.tan(.5*camera.fov);
    const a=Math.cos(frame.yaw-yaw),b=Math.sin(frame.yaw-yaw),o=frame.origin,e=camera.eye;
    const x=(o[0]-e[0])*2.83/1.155,y=(o[1]-e[1])*2.83/1.155,z=o[2]-e[2];
    const side=-x*sn+y*cs,front=x*cs+y*sn;
    let L=10,R=-10,T=10,B=-10,A=20,C=-20,D=20,E=-20;
    for(let i=0;i<points.length;i+=3){
      const u=points[i],v=points[i+1],h=points[i+2]+z;
      const q=front+a*u-b*v,depth=q*c+h*d;
      if(depth<.2)continue;
      const k=s/depth,U=(side+b*u+a*v)*k,V=(q*d-h*c)*k;
      if(U<L)L=U;if(U>R)R=U;if(V<T)T=V;if(V>B)B=V;
      if(U+V<A)A=U+V;if(U+V>C)C=U+V;if(U-V<D)D=U-V;if(U-V>E)E=U-V;
    }
    return R>L?[[L,A-L],[A-T,T],[E+T,T],[R,R-E],[R,C-R],[C-B,B],[D+B,B],[L,L-D]]:null;
  }
  function ink(g,h,w,H,camera,frame){
    if(!h.paperWorld||!h.opened||!camera)return;
    const ray=p=>paperRay(camera,p);
    const paper=h.paperWorld.map(({p,ex,ey,...leaf})=>({...leaf,p:ray(p),ex:ray(ex),ey:ray(ey)}));
    const turning=h.flyleafWorld?.map(ray);
    // 用翻起的四角给扉页排字。只取中点附近的切向量时，近侧文字会被夸大到书脊外。
    if(turning?.every(Boolean)&&paper[2]){
      const [a,b,c,d]=turning,leaf=paper[2];
      leaf.p=[0,1].map(j=>(a[j]+b[j]+c[j]+d[j])*.25);
      leaf.ex=leaf.p.map((v,j)=>v+leaf.side*.55*(b[j]+c[j]-a[j]-d[j])/(2*1.452));
      leaf.ey=leaf.p.map((v,j)=>v+.55*(a[j]+b[j]-c[j]-d[j])/(2*1.62));
    }
    if(!fibre&&PP.VELLUM){fibre=new Image();fibre.decoding='async';fibre.src=PP.VELLUM;}
    const fade=h.state==='fold'?1-ease(0,.27,h.time):h.state==='open'?ease(.17,.52,h.time):ease(.18,.58,h.t);
    if(fade<.01)return;
    const k=H,shadow=readerShadow(camera,frame);
    for(const [i,{p,ex,ey,side,page:pg}] of paper.entries()){
      if(!p||!ex||!ey)continue;
      const area=(ex[0]-p[0])*(ey[1]-p[1])-(ex[1]-p[1])*(ey[0]-p[0]);
      if(area*k*k<121)continue;
      const n=recipes[pg];if(!n)continue;
      g.save();g.translate(0,H*.5);g.scale(k,k);
      if(shadow){
        g.beginPath();g.rect(-50,-50,100,100);g.moveTo(...shadow[0]);
        for(let j=1;j<shadow.length;j++)g.lineTo(...shadow[j]);
        g.closePath();g.clip('evenodd');
      }
      // 先遮住被翻页盖住的底稿，再投影纸张当下朝向视点的一面。翻页中不会突然整本褪成白纸。
      if(turning?.every(Boolean)){
        g.beginPath();if(i<2)g.rect(-50,-50,100,100);
        for(const [j,[a,b]] of turning.entries()){
          if(!j)g.moveTo(a,b);else g.lineTo(a,b);
        }
        g.closePath();g.clip('evenodd');
      }
      g.transform((ex[0]-p[0])/55,(ex[1]-p[1])/55,(ey[0]-p[0])/55,(ey[1]-p[1])/55,p[0],p[1]);
      g.globalAlpha*=fade;
      if(fibre?.naturalWidth){
        g.save();g.globalAlpha*=.116;
        g.drawImage(fibre,side<0?0:fibre.naturalWidth*.485,0,fibre.naturalWidth*.492,fibre.naturalHeight,-63,-68,126,136);
        g.restore();
      }
      g.fillStyle='#684731';g.textAlign='center';g.textBaseline='middle';
      const stroke=(path,c='#815537',wid=.92,fill)=>{
        const b=new Path2D(path);g.lineWidth=wid;g.strokeStyle=c;
        if(fill){g.fillStyle=fill;g.fill(b);}g.stroke(b);
      };
      const write=(content,x,y,sz,c)=>{
        g.fillStyle=c;g.font=sz+'px "'+(sz>=16?'Desktopia Brush':'Desktopia Ledger')+'","KaiTi","STKaiti","Microsoft YaHei",serif';
        g.fillText(content,x,y,112);
      };
      const russet='#803a24',deep='#452f26',dawn='#b37c43',water='#739b90';
      if(side===1){
        write(n[0],0,-45,18,russet);
        stroke('M-43 -32H-5M5 -32H43M-3 -32L0 -34L3 -32L0 -30Z',dawn,.9,dawn);
        for(let j=1;j<n.length;j++)write(n[j],0,-40+j*19,13.21,deep);
        write(['I','II','III'][pg],0,55,8.2,russet);
      }else{
        stroke('M-41 39Q-54 26 -53 4M41 39Q54 26 53 4',dawn,1);
        for(const d of [-1,1]){g.save();g.scale(d,1);
          for(let j=0;j<4;j++){g.save();g.translate(53-j*2.33,7+j*8);
            stroke('M0 0Q7 -4 5 -9Q1 -7 0 0M0 0Q-7 -4 -6 -10Q-1 -7 0 0',water,.6,water);g.restore();}
          g.restore();}
        if(!pg){
          stroke('M-38 32H33M-30 30V-10H0V32M-21 30V14Q-16 7 -11 14V30',russet,1.3,'#ddc493');
          stroke('M-41 -8L-18 -34L9 -8H-41Z',russet,1.1,'#a46348');
          for(let i=0;i<3;i++)stroke('M'+(-33+6*i)+' '+(-14-6*i)+'h'+(36-12*i),dawn,.7);
          stroke('M1 -7H12V5H20M13 6V29Q23 35 34 29V6Z',deep,1.6,'#d4ad6e');
          stroke('M13 9Q24 13 34 9M13 23Q24 27 34 23M20 12V28M27 12V28',russet,1.1);
          for(let j=0;j<4;j++){
            g.save();g.translate(j*14-8,-44+Math.sin(j)*5);stroke('M0 -6Q-7 2 0 3Q4 2 0 -6',deep,.5,water);g.restore();}
          write('水塔余量 '+Math.floor(PP.CIV.st().water)+' 升',0,51,9.5,deep);
        }else if(pg===1){
          stroke('M-41 -6Q-24 -29 6 -18L23 -7Q27 -14 39 -24L37 -9L44 2L25 -1Q4 19 -20 12Q-36 7 -41 -6Z',deep,1.2,water);
          stroke('M-21 8Q-15 -3 -25 -16M-9 -19L-12 -29L3 -22L8 -16M0 -3L15 6L-2 7Z',deep,1,dawn);
          stroke('M-36 19Q-26 16 -11 21T17 21T39 18M-19 28Q-8 25 6 28T21 29',water,1);
          g.beginPath();g.arc(-30,-7,2.6,0,2*Math.PI);g.fillStyle=deep;g.fill();
          for(let i=0;i<5;i++)stroke('M'+(i*6-16)+' -12 q6 4 0 8 q6 4 0 8',deep,.64);
          write('寻岸',0,50,10,deep);
        }else{
          stroke('M-23 29H23V23H15L24 -14H-24L-15 23H-23ZM-28 -16H28L17 -24H-16Z',russet,1.6,dawn);
          stroke('M-13 -25Q0 -50 13 -25M-12 22H12M-3 23L-10 -13M4 23L11 -13',deep,1.35);
          stroke('M-3 16Q-17 7 -2 -9Q2 -3 4 3L7 -1Q14 10 4 16Z',russet,.83,'#fff2bd');
          for(let i=0;i<3;i++)for(const d of [-1,1])stroke('M'+(32*d)+' '+(-19+13*i)+'l'+(9*d)+' '+(-6+5*i),dawn,1.18);
          write('炉边',0,51,10,deep);
        }
      }
      g.restore();
    }
  }
  function hud(g,f,l,t,w,H){
    const h=f.hearth;if(!h)return;
    g.save();g.translate(l+w/2,t);g.textAlign='center';g.textBaseline='middle';
    const r=recline(h);
    if(r>.01){
      const shade=g.createRadialGradient(0,H*.48,0,0,H*.48,Math.max(w*.54,H*.64));
      shade.addColorStop(0,'rgba(22,34,53,.12)');shade.addColorStop(1,'rgba(10,20,35,.84)');
      g.globalAlpha=r;g.fillStyle=shade;g.fillRect(-w/2,0,w,H);g.globalAlpha=1;
    }
    if(h.steam&&h.t-h.vapour<6){
      const a=h.t-h.vapour;
      g.save();
      // 水汽只从炉石附近升起，转头就会离开视野。
      const hit=paperRay(f._cam,h.plume),base=hit&&[hit[0],.5+hit[1]];
      if(base){
        for(let i=0;i<16;i++){
          const t=a-i*.077;
          if(t>3.6||t<0)continue;
          const x=base[0]*H+H*(.082+.094*t)*Math.sin(i*2.7+t*.97);
          const y=base[1]*H-H*(.187*t+.042*t*t+.061*Math.cos(i*1.73+t));
          const r=H*(.044+.143*t);
          const glow=g.createRadialGradient(x,y,0,x,y,r);
          glow.addColorStop(0,'rgba(255,245,220,.236)');glow.addColorStop(1,'rgba(253,248,230,0)');
          g.globalAlpha=ease(0,.26,t)*(1-ease(1.1,3.56,t));
          g.fillStyle=glow;g.fillRect(x-r,y-r,2*r,2*r);
        }
      }
      g.restore();
    }
    if(h.bath&&h.wet&&h.hot||h.steam&&h.t-h.vapour<6){
      const mist=entry(h)*(h.steam?ease(0,1.34,h.t-h.vapour)*(1-ease(2.31,6,h.t-h.vapour)):h.state==='rub'?ease(.38,1.04,h.time):1);
      for(const side of [-1,1]){
        const x=side*w*(.47+.035*Math.sin(1.11*h.t+side)),y=H*(.768+.12*Math.cos(.77*h.t+side));
        const r=Math.min(w,H)*.646;
        const glow=g.createRadialGradient(x,y,r*.1,x,y,r);
        glow.addColorStop(0,'rgba(255,239,205,.29)');glow.addColorStop(1,'rgba(255,255,236,0)');
        g.globalAlpha=mist;g.fillStyle=glow;g.fillRect(x-r,y-r,2*r,2*r);
      }
      g.globalAlpha=1;
    }
    if(h.glass)lensRing(g,h,w,H);
    if(h.opened)ink(g,h,w,H,f._cam,f._hero?.frame);
    const [key,action]=guide(h);
    g.restore();
    if(action){
      const suffix=key&&h.state!=='empty'?'   ·   Esc '+(h.glass||h.seat?'离开':'放下'):'';
      PP.ROAM_SETTINGS.prompt(g,l,t,w,H,{key,label:action+suffix,settled:true,
        inHands:!!(h.meal||h.kind==='cook'||h.kind==='drink'||h.bath||h.kind==='wash'||h.fire||h.steam)});
    }
  }
  PP.HEARTH={approachPier,pierStep,diningSeat,start,press,stop,step,camera,cupView,hud,entry,sipStart,teaLift,immersion,bathDip,recline,grate,aim,focus};
})();
