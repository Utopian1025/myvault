// node scripts/test-harbour-grip.cjs [证据目录] [all | cat,turtle,polarbear] [--sight | --sides | --motion] [--left]
// 从正式入口换角后直接放到柜前落脚点，取拟人骨架、衣袖和手指实网格。寻路和结账由 test-metro-life-ui 另测。
'use strict';
require('node:os').setPriority(16);
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const folder=process.argv[2]&&path.resolve(process.argv[2]),choice=process.argv[3]||'all';
const options={nativeGPU:false,viewport:{width:900,height:600},
  async setup(page){
    page.setDefaultTimeout(230000);
    await page.addInitScript(()=>{
      const RealDate=Date,now=+new Date(2026,6,15,11,7);
      window.Date=class extends RealDate{constructor(...v){super(...(v.length?v:[now]));}static now(){return now;}};
      window.requestAnimationFrame=()=>0;
      let seed=50731;
      Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    });
  }};
runPlaytest(async page=>{
  const out=await page.evaluate(({choice,doSight,doMotion,forceLeft,bothSides})=>{
    const P=PP,D=P.isle.fpDebug,I=P.isle,M=P.METRO3D,S=P.G.save.settings,K=2.83/1.155;
    const {hypot,abs,min,max}=Math;
    if(!P.g3.init())throw Error('缺少 WebGL2');
    Object.assign(S,{sound:false,quiet:true,isleBg:true,fpFull:true,fpMouse:false,fpKeysHide:true,fpDist:0,worldHigh:false,reduceMotion:true});
    P.setView('isle');I.sync();I.fpStart();I.travel('metro');D.rebuild();D.nav();
    const f=I.fpState(),rows=[],issues=[],counts={};
    const species=choice==='all'?Object.keys(P.PET3DM.SP).filter(k=>P.SPECIES[k]?.coats):choice.split(',');
    f.keys.clear();f._actorProbe=true;
    let t=26251;
    Object.defineProperty(performance,'now',{value:()=>t});
    const r=v=>Math.round(v*10000)*.0001;
    const check=(ok,code,data)=>{if(!ok){counts[code]=(counts[code]||0)+1;issues.push({code,...data});}};
    const world=(frame,v)=>P.EQUIPMENT.world(frame,v);
    // 货架、柜顶、拱梁也参与遮挡，五个房间各取一次静态三角面，不改动场景缓冲。
    const stage=doSight?D.cpu().p:null,sets=new Map();
    function walls(s){
      if(!sets.has(s.pk)){
        const [x,y]=s.stand,a=[];
        for(let i=0;i<stage.length;i+=9){
          if(Math.max(stage[i+2],stage[i+5],stage[i+8])<s.z+2.93||Math.min(stage[i+2],stage[i+5],stage[i+8])>s.z+9.54)continue;
          if(Math.max(stage[i],stage[i+3],stage[i+6])<x-3.63||Math.min(stage[i],stage[i+3],stage[i+6])>x+3.63)continue;
          if(Math.max(stage[i+1],stage[i+4],stage[i+7])<y-3.63||Math.min(stage[i+1],stage[i+4],stage[i+7])>y+3.63)continue;
          for(let j=0;j<9;j++)a.push(stage[i+j]);
        }
        if(a.length<54)throw Error('未读到柜台附近的实体 '+s.id);
        sets.set(s.pk,new Float32Array(a));
      }
      return sets.get(s.pk);
    }
    const delta=(a,b)=>hypot((a[0]-b[0])*K,(a[1]-b[1])*K,a[2]-b[2]);
    // 让正式函数只发现左侧空间，模拟狭柜挡住首选右肩。所有场景原有的净空判据保留。
    const baseView=M.parcelView;
    const leftView=(state,from,rise,valid,hits,...args)=>{
      const q=state.q,a=state._hero.frame.yaw,c=Math.cos(a),s=Math.sin(a);
      return baseView(state,from,rise,(u,v,z)=>(v-q.v)*c-(u-q.u)*s<1.75&&valid(u,v,z),hits,...args);
    };
    if(forceLeft)M.parcelView=leftView;
    const visit=(s,id,high=false)=>{
      const hero=f.p.d.species;
      Object.assign(S,{worldHigh:high,fpDist:doMotion?5.25:0});
      const start=t+=4780,tag=hero+'/'+s.id;
      const [u,v]=M.footPlace(s,f),z=D.surf(u,v,P.COVE.walkZ(u,v)+1.14).z;
      Object.assign(f,{_hero:null,eyeH:null,auto:null,mapGoal:null,swim:false,air:false,crouch:false,glide:false,pose:null,bankAim:null,
        _cam:null,_camT:null,camZ:null,last:t,lastP:null,bob:0,boom:0,camD:0,shoulder:null,mx:null,my:null,_actorProbe:true});
      Object.assign(f.q,{u,v,z,lv:1});f.keys.clear();
      D.faceAddress(s);D.cam();
      if(!f._hero?.humanoid||f._herr)throw Error(tag+' 尚未切换为拟人态 '+f._herr);
      // 营业页关闭会释放自动对焦，角色留在柜前原位置。调用正式交接入口，不添加真实库存。
      f.bankAim=null;
      M.wrapOrder(s.pk,id,2);
      const packet=f.metroParcel;
      const m=new P.g3.Mesh(),pk=m.pk.bind(m);
      const markers=[];
      m.pk=k=>{if(k===s.pk)markers.push(m.p.length);return pk(k);};
      const pose=dt=>{
        t=start+dt;f.last=t;f._cam=f._camT=f._hero=null;D.cam();
        if(!f._hero||f._herr)throw Error(tag+' 无身体 '+f._herr);
        return f._hero;
      };
      const load=()=>{
        // 直接取当帧真正提交的木秤盘。上表面六个角包含两条削边，计算各自的半平面并检查袖、掌和手指。
        markers.length=0;
        for(const key of ['p','c','n','m','w'])m[key].length=0;
        M.dyn(m,{player:f.q,t:t*.001,season:'summer',phase:'day'});
        const rim=[],local=(i)=>[...s.local(m.p[i],m.p[i+1]),m.p[i+2]-s.z];
        // 面包炉、蒸锅等也会写入店铺编号。用托板顶面两侧边和厚度辨别它。
        const candidates=markers.filter(j=>{
          if(j+180>m.p.length)return false;
          let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;
          for(let i=j;i<j+180;i+=3){
            const [x,,z]=local(i);
            x0=min(x0,x);x1=max(x1,x);z0=min(z0,z);z1=max(z1,z);
          }
          return abs(x0+.506)<.0001&&abs(x1-.133)<.0001&&abs(z1-z0-.074)<.0001;
        });
        if(candidates.length!==1)throw Error(tag+' 托板无法辨认 '+JSON.stringify({markers,candidates}));
        const [trayAt]=candidates;
        let top=-Infinity,base=Infinity;
        for(let i=trayAt;i<trayAt+180;i+=3){
          const [x,y,h]=local(i);top=max(top,h);base=min(base,h);
          if(!rim.some(q=>hypot(q[0]-x,q[1]-y)<.0001))rim.push([x,y]);
        }
        if(rim.length!==6||abs(top-base-.074)>.0001)throw Error(tag+' 秤盘轮廓不符 '+JSON.stringify({top,base,rim}));
        const edges=rim.map(([x,y],i)=>{
          const [u,v]=rim[(i+1)%rim.length];
          return [x,y,u-x,v-y];
        });
        return {top,base,edges};
      };
      load();
      if(!packet||!packet.mesh||packet.started==null||abs(packet.started-start)>.000001)
        throw Error(tag+' 秤台未启动 '+JSON.stringify({mesh:!!packet?.mesh,start,actual:packet?.started,actor:f._hero.time}));
      const row={hero,id,shop:s.id,z:r(z-s.z),x:r(s.local(u,v)[0]),y:r(s.local(u,v)[1]),samples:[]};
      rows.push(row);
      if(doMotion){
        row.high=high;
        let prior,travel=0,turn=0,dtTravel,dtTurn;
        for(let j=0;j<=166;j++){
          const dt=Math.round(j*1000/60),actor=pose(dt),cam=D.cam(),eye=cam.eye;
          if(j===104||j===137||j===164)load();
          const at={dt,eye:eye.map(r),yaw:r(cam.yaw),pitch:r(cam.pitch),held:!!actor.parcel};
          if(prior){
            const step=delta(prior.eye,eye),yaw=cam.yaw-prior.yaw;
            const spin=hypot(Math.atan2(Math.sin(yaw),Math.cos(yaw)),cam.pitch-prior.pitch);
            at.step=r(step);at.spin=r(spin);
            // 掌心托举时跟随提耳转动视线，镜头本身不应再因头部起伏换一档退距。
            if(dt>=1300&&dt<=1723)check(step<.02,'提起时镜头突然换位',{tag,high,dt,step:r(step)});
            if(step>travel){travel=step;dtTravel=dt;}
            if(spin>turn){turn=spin;dtTurn=dt;}
          }
          check(!D.bodyHits(eye[0],eye[1],eye[2]-.113,.236)&&cam.third>1.75,'接货平移镜头穿入实物',{tag,high,dt,at});
          prior=cam;row.samples.push(at);
        }
        row.travel=r(travel);row.turn=r(turn);row.dtTravel=dtTravel;row.dtTurn=dtTurn;
        check(travel<.39&&turn<.1,'接货机位跳动',{tag,high,step:r(travel),turn:r(turn),dtTravel,dtTurn});
        return;
      }
      // 从手边沿柜台纵深看，找每个头部顶点对应的货品前表面，防止矮个子提货时鼻子和奶瓶碰上。
      function faceRoom(a){
        const {P:p,template:t}=packet.mesh;
        const face=a.face||P.FOLK_FACES.pose(a.p,a.rig.style.width,a.headMove),xyz=face.headMesh.P;
        const item=[];
        let far=-Infinity,hi=-Infinity,lo=Infinity,x0=Infinity,x1=-Infinity;
        for(let i=0;i<p.length;i+=3){
          const [x,y]=s.local(p[i],p[i+1]),h=p[i+2];
          item.push([x,y,h]);far=max(far,y);x0=min(x0,x);x1=max(x1,x);hi=max(hi,h);lo=min(lo,h);
        }
        let closest=.09;
        for(let i=0;i<xyz.length;i+=3){
          const z=xyz[i+2]+a.origin[2];if(z<lo||z>hi)continue;
          const p=world(a,[xyz[i],xyz[i+1],xyz[i+2]]),[x,y]=s.local(...p);
          if(x<x0||x>x1||y>far+closest)continue;
          for(let j=0;j<t.I.length;j+=3){
            const A=item[t.I[j]],B=item[t.I[j+1]],C=item[t.I[j+2]];
            const x1=B[0]-A[0],x2=C[0]-A[0],z1=B[2]-A[2],z2=C[2]-A[2],det=x1*z2-x2*z1;
            if(abs(det)<1e-9)continue;
            const v=((x-A[0])*z2-(z-A[2])*x2)/det;
            if(v<0||v>1)continue;
            const w=((z-A[2])*x1-(x-A[0])*z1)/det;
            if(w<0||v+w>1)continue;
            closest=min(closest,y-A[1]-v*(B[1]-A[1])-w*(C[1]-A[1]));
          }
        }
        return r(closest);
      }
      // 对准两手与货物时，屏幕坐标合格也可能让头发盖住整盒。向头部真实网格发射视线。
      function sight(a,packet,cam,grasp){
        const face=a.face||P.FOLK_FACES.pose(a.p,a.rig.style.width,a.headMove),{P:data,t:sheet}=face.headMesh,idx=sheet.I;
        const local=q=>P.EQUIPMENT.local(a,q),eye=local(cam.eye);
        const blockedBy=(eye,q,data,idx)=>{
          const x=q[0]-eye[0],y=q[1]-eye[1],z=q[2]-eye[2];
          for(let l=0,n=idx?idx.length:data.length/3;l<n;l+=3){
            const i=(idx?idx[l]:l)*3,j=idx?idx[l+1]*3:i+3,k=idx?idx[l+2]*3:i+6;
            const ax=data[i],ay=data[i+1],az=data[i+2];
            const ux=data[j]-ax,uy=data[j+1]-ay,uz=data[j+2]-az;
            const vx=data[k]-ax,vy=data[k+1]-ay,vz=data[k+2]-az;
            const px=y*vz-z*vy,py=z*vx-x*vz,pz=x*vy-y*vx;
            const d=px*ux+py*uy+pz*uz;
            if(abs(d)<1e-10)continue;
            const hx=eye[0]-ax,hy=eye[1]-ay,hz=eye[2]-az;
            const u=(hx*px+hy*py+hz*pz)/d;
            if(u<-.00001||u>1.00001)continue;
            const tx=hy*uz-hz*uy,ty=hz*ux-hx*uz,tz=hx*uy-hy*ux;
            const v=(tx*x+ty*y+tz*z)/d;
            if(v<-.00001||v+u>1.00001)continue;
            const t=(tx*vx+ty*vy+tz*vz)/d;
            if(t>.00001&&t<.99999)return true;
          }
          return false;
        };
        const cut=target=>blockedBy(eye,local(target),data,idx);
        const center=grasp[0].map((v,i)=>(v+grasp[1][i])*.5);
        const building=walls(s),screen=[...grasp,center].map(q=>!blockedBy(cam.eye,q,building));
        const payload=packet.mesh.P;
        let blocked=0,n=0;
        const step=3*max(1,Math.floor(payload.length/42));
        for(let j=0;j<payload.length;j+=step){n++;if(cut([payload[j],payload[j+1],payload[j+2]]))blocked++;}
        return {screen,visible:r((n-blocked)/n),center:!cut(center),hands:grasp.map(q=>!cut(q)),eye:eye.map(r),head:a.head.map(r),target:local(center).map(r),
          camera:!D.bodyHits(cam.eye[0],cam.eye[1],cam.eye[2]-.113,.236),back:r(cam.third)};
      }
      const timeline=[...new Set([0,1024,1090,1146,1211,1258,1298,1352,1491,1608,1723,1727,1802,1945,2028,2300,
        ...Array.from({length:45},(_,i)=>975+Math.round(i*1000/60)),
        ...Array.from({length:23},(_,i)=>1710+Math.round(i*1000/60))])].sort((a,b)=>a-b);
      let prior=null;
      for(const dt of doSight?[1298,1491,1608,1723,2300]:timeline){
        const actor=pose(dt),a=actor.frame;
        const {top,base,edges}=load();
        const target=M.parcelGrip(f,t*.001),grasp=[world(a,a.fore[0]),world(a,a.fore[1])];
        const line={dt,actor:!!actor.parcel,k:r(target?.l||0),eye:r(actor.eyeWorld[2]-z),grasp:grasp.map(v=>[...s.local(...v),v[2]-s.z].map(r))};
        // 先生成主角，再渲染柜台。交接状态恰好在两步之间清除时，双手不能掉下再跳回提耳。
        if(prior&&dt-prior.dt<=20){
          const step=max(...grasp.map((v,j)=>delta(v,prior.grasp[j])));
          line.step=r(step);
          check(step<.379,'交接时手掌跳帧',{tag,dt,step:line.step});
        }
        if(target?.l>.0015&&target?.r>.0015)check(line.actor,'目标仍在而身体已经收手',{tag,dt,k:line.k});
        prior={dt,grasp};
        row.samples.push(line);
        const cloth=P.FOLK_BODY.clothPose(a),{P:xyz,t:rig}=cloth;
        let worst=0,piece=null,num=0,hits=0,under=0;
        for(let i=0;i<rig.muscle.length;i++){
          const key=rig.slots[rig.muscle[i]];
          if(!/^(?:paw|thumb|finger|sleeve|arm)/.test(key))continue;
          const j=i*3,p=world(a,[xyz[j],xyz[j+1],xyz[j+2]]);
          const [x,y]=s.local(...p),h=p[2]-s.z;
          if(edges.some(([a,b,u,v])=>u*(y-b)-v*(x-a)<0))continue;
          num++;
          if(h<top-.002&&h>base+.002)hits++;
          if(h<=base+.002)under++;
          if(top-h>worst){worst=top-h;piece=key;}
        }
        line.below=r(worst);line.part=piece;line.covered=num;line.hits=hits;line.under=under;
        check(!hits&&!under&&worst<.002,'手或袖口与移动秤盘相交',{tag,dt,num,hits,under,below:line.below,piece});
        if(dt>=1298&&dt<=1723){
          check(actor.parcel&&target&&target.l>.999&&target.r>.999,'未接手',{tag,dt});
          if(!target)continue;
          line.err=grasp.map((a,i)=>r(delta(a,i?target.right:target.left)));
          check(max(...line.err)<.043,'双手未到握点',{tag,dt,err:line.err});
          check(num>6&&worst<.047,'手或袖口与秤盘穿插',{tag,dt,num,below:line.below,piece});
          if([1298,1491,1608,1723].includes(dt)){
            line.clear=faceRoom(a);
            check(line.clear>.002,'脸碰到商品',{tag,dt,d:line.clear});
          }
          const sig=P.PROTAGONIST.report(actor).signature;
          for(const [d,high] of [[5.25,false],[5.25,true],[0,false]]){
            Object.assign(S,{worldHigh:high,fpDist:d});f._cam=f._camT=null;
            const cam=D.cam();
            if(doSight&&d&&[1298,1491,1608,1723].includes(dt)){
              const record=(cam,left)=>{
                const v=sight(a,packet,cam,grasp);
                (line.views??={})[(high?'high':'third')+(left?'Left':'')]=v;
                check(v.camera&&v.back>1.75,'收货肩镜没有净空',{tag,dt,high,left,v});
                check(v.screen.every(Boolean),'建筑挡住提货视线',{tag,dt,high,left,v});
                check(v.center&&v.hands.every(Boolean)&&v.visible>=.7,'头部挡住提货视线',{tag,dt,high,left,v});
                if(left)check(v.eye[1]<-3,'左侧备选失效',{tag,high,dt,v});
              };
              record(cam,forceLeft);
              if(bothSides){
                try{M.parcelView=leftView;f._cam=f._camT=null;record(D.cam(),true);}
                finally{M.parcelView=baseView;f._cam=f._camT=null;}
              }
            }
            check(P.PROTAGONIST.report(f._hero).signature===sig,'换镜动作不同',{tag,dt,d,high});
            if(!d)check(delta(actor.eyeWorld,cam.eye)<.0001,'眼点分离',{tag,dt});
          }
          if(doSight&&dt===1491){
            const yaw=f.yaw+.364;
            Object.assign(S,{worldHigh:false,fpDist:5.25});
            f.orbit={yaw,pitch:-.479};f._cam=f._camT=null;
            const free=D.cam();
            line.free=!free.parcelAim&&Math.cos(free.yaw-yaw)>.999999;
            check(line.free&&P.PROTAGONIST.report(f._hero).signature===sig,'自由环看强锁在货物',{tag,dt});
            f.orbit=null;f._cam=f._camT=null;
          }
          if(doSight&&dt===1723){
            const yaw=f.yaw;
            Object.assign(S,{worldHigh:false,fpDist:5.25});
            f.yaw+=.255;
            const turned=pose(1724),cam=D.cam();
            line.manual=!cam.parcelAim&&!turned.parcelFocus;
            check(line.manual,'转头后仍然代管镜头',{tag,dt});
            f.yaw=yaw;f._cam=f._camT=null;
          }
        }
        if(dt>=2028)check(!actor.parcel&&!target&&!f.metroParcel,'已收货仍抓空',{tag,dt});
      }
    };
    for(const hero of species){
      if(f.p?.d?.species!==hero){
        const pet=P.Pet.create(hero,P.SPECIES[hero].coats[0],'递接');
        Object.assign(pet.d,{id:'qa-grip-'+hero,wild:false,ownHome:'castle'});
        P.addPet(pet);P.menuRun('pet:'+pet.d.id+':main');
      }
      if(f.p.d.species!==hero)throw Error('没有选中 '+hero);
      const parcels=[[0,'freshmilk'],[2,'rose'],[3,'kit_glass']];
      if(doSight||doMotion)parcels.push([1,'d_milkbread'],[4,'bait_lure']);
      for(const [idx,id] of parcels){visit(M.sites[idx],id);if(doMotion)visit(M.sites[idx],id,true);}
      console.log('PLAYTEST '+hero+' '+JSON.stringify(counts));
    }
    return {species,counts,rows,issues};
  },{choice,doSight:process.argv.includes('--sight')||process.argv.includes('--sides'),bothSides:process.argv.includes('--sides'),
    doMotion:process.argv.includes('--motion'),forceLeft:process.argv.includes('--left')});
  if(folder){fs.mkdirSync(folder,{recursive:true});fs.writeFileSync(path.join(folder,'grips.json'),JSON.stringify(out,null,2));}
  const report={species:out.species.length,trials:out.rows.length,counts:out.counts};
  console.log(JSON.stringify({...report,examples:out.issues.slice(0,3)}));
  assert.equal(out.issues.length,0,'收货身体接触');
  return report;
},options).catch(e=>{console.error(e);process.exitCode=1;});
