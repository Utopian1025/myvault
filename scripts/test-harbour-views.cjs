// node scripts/test-harbour-views.cjs [目录] [cat,turtle,polarbear | all] [rooms | coast | residents | orbit | field=garden] [--motion]
// 直接把人放在地图给的落脚点。测正式眼点和实网格之间的视线，不在这里重跑脚步、光栅化或经济流程。
'use strict';
require('node:os').setPriority(16);
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {runPlaytest}=require('./playtest-browser.cjs');
const folder=process.argv[2]&&path.resolve(process.argv[2]),choice=process.argv[3]||'all';
const options={nativeGPU:false,viewport:{width:832,height:570},
  async setup(page){
    page.setDefaultTimeout(240000);
    await page.addInitScript(()=>{
      const RealDate=Date,base=new RealDate(2026,6,16,11,27).getTime();
      window.Date=class extends RealDate {constructor(...v){super(...(v.length?v:[base]));}static now(){return base;}};
      window.requestAnimationFrame=()=>0;
      let seed=517;
      Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    });
  }};
runPlaytest(async page=>{
  const result=await page.evaluate(({choice,section,motion})=>{
    const P=PP,I=P.isle,D=I.fpDebug,M=P.METRO3D,Q=P.QUARTER,S=P.G.save.settings,K=2.83/1.155;
    const {min,max,hypot,cos,sin,abs}=Math,r=x=>+x.toFixed(4),round=p=>p.map(r);
    if(!P.g3.init())throw Error('缺少 WebGL2');
    Object.assign(S,{sound:false,quiet:true,fpFull:true,fpKeysHide:true,fpMouse:false,fpDist:0,worldHigh:false,isleBg:true,reduceMotion:true});
    const field=section.startsWith('field=')?section.slice(6):'',world=field||'metro';
    P.setView('isle');I.sync();I.fpStart();I.travel(world);
    const f=I.fpState();
    f.keys.clear();D.rebuild();D.nav();f._actorProbe=true;
    const mesh=D.cpu(),p=mesh.p,mat=mesh.m,bins=new Map();
    const L=P.TOWNLIFE,live=new Map(),orbit=section==='orbit',outdoor=!orbit&&section!=='rooms';
    if(section==='residents')L.show(new P.g3.Mesh(),'metro',{t:26.041,player:f.q});
    const stations=field?[P.CRAFTYARDS.district(field)].filter(Boolean):section==='coast'?[...M.extras,Q.arch,...L.quays]:
      section==='residents'?L.visible('metro').filter(s=>!s.walking).map(s=>L.find(s.pk)):[...M.sites,...Q.homes];
    if(!stations.length)throw Error(section+' 没有可查验的目标');
    function surfaceInUse(s,player){
      let dynamic=live.get(s.id);
      if(dynamic&&section!=='residents')return dynamic;
      const m=new P.g3.Mesh(),opts={t:26.041,player:{...player},phase:'day',season:'summer'};
      if(!field)M.dyn(m,opts);
      L.show(m,world,opts);
      // 动态人物与工件是实际三角形，只保留本处需要检查的部分。
      const a=[],b=[];
      const x=s.cx??s.u,y=s.cy??s.v;
      for(let i=0;i<m.p.length;i+=9){
        if(abs(m.p[i]-x)>7.51||abs(m.p[i+1]-y)>7.51||m.p[i+2]<s.z-.79||m.p[i+2]>s.z+15.41)continue;
        for(let j=0;j<9;j++)a.push(m.p[i+j]);
        b.push(m.m[i/3],m.m[i/3+1],m.m[i/3+2]);
      }
      dynamic={p:new Float32Array(a),m:new Int32Array(b),idx:Uint32Array.from({length:b.length/3},(_,i)=>i*9)};
      live.set(s.id,dynamic);return dynamic;
    }
    const rows=[],issues=[],counts={},species=choice==='all'?Object.keys(P.PET3DM.SP).filter(k=>P.SPECIES[k]?.coats):choice.split(',');
    const bars=stations.map(s=>[s.id,s.d]);
    const check=(test,what,subject,data)=>{
      if(test)return;
      counts[what]=(counts[what]||0)+1;
      issues.push({what,subject,data});
    };
    // 光线从真实眼点向瞄准点发射，单独验证面板、横梁、店招和雕花纸条是否抢先遮住目标。
    function probe(s,eye,to,far=1.002){
      let bucket=bins.get(s.id);
      if(!bucket){
        const x=s.cx??s.u,y=s.cy??s.v;
        bucket=[];
        for(let j=0;j<p.length;j+=9)if(abs(p[j]-x)<8.3&&abs(p[j+1]-y)<8.3&&p[j+2]>s.z-.57&&p[j+2]<s.z+20.71)bucket.push(j);
        bins.set(s.id,bucket);
      }
      const still=ray(p,bucket,eye,to,far,false,mat),active=live.get(s.id);
      if(!active)return still;
      const front=ray(active.p,active.idx,eye,to,far,false,active.m);
      return front.d<still.d?{...front,moving:true}:still;
    }
    function avatarMesh(actor){
      const frame=actor.frame,m=new P.g3.Mesh();
      if(!P.PROTAGONIST.draw(m,f.p,actor,false)||!m.p.length)throw Error('缺少第三人称的真实网格');
      const points=new Float32Array(m.p.length);
      for(let i=0;i<points.length;i+=3)points.set(P.EQUIPMENT.local(frame,m.p.slice(i,i+3)),i);
      return {frame,points,idx:Uint32Array.from({length:points.length/3},(_,i)=>i)};
    }
    function bodyProbe({frame,points,idx},eye,to){
      return ray(points,idx,P.EQUIPMENT.local(frame,eye),P.EQUIPMENT.local(frame,to),1,true);
    }
    function ray(p,idx,eye,to,far,indices,ids){
      const dx=to[0]-eye[0],dy=to[1]-eye[1],dz=to[2]-eye[2];
      let at=far,pk=null;
      for(let k0=0;k0<idx.length;k0+=indices?3:1){
        const i=indices?idx[k0]*3:idx[k0],j=indices?idx[k0+1]*3:i+3,l=indices?idx[k0+2]*3:i+6;
        const ax=p[i],ay=p[i+1],az=p[i+2];
        const ex=p[j]-ax,ey=p[j+1]-ay,ez=p[j+2]-az;
        const fx=p[l]-ax,fy=p[l+1]-ay,fz=p[l+2]-az;
        const x=dy*fz-dz*fy,y=dz*fx-dx*fz,z=dx*fy-dy*fx;
        const det=ex*x+ey*y+ez*z;if(abs(det)<1e-10)continue;
        const h=eye[0]-ax,k=eye[1]-ay,w=eye[2]-az;
        const a=(x*h+y*k+z*w)/det;if(a<-.00001||a>1.00001)continue;
        const ux=k*ez-w*ey,uy=w*ex-h*ez,uz=h*ey-k*ex;
        const b=(dx*ux+dy*uy+dz*uz)/det;if(b<-.00001||a+b>1.00001)continue;
        const q=(fx*ux+fy*uy+fz*uz)/det;
        if(q<.00001||q>=at)continue;
        at=q;pk=indices?1:ids[i/3]>>5;
      }
      return {pk,d:r(at)};
    }
    // 检查实际可见身体的顶点和桌板。桌面有角度，圆桌使用真正的半径，柜台中央是让出的送货槽。
    function table(s,{frame:f,points:data}){
      const o=f.origin,c=cos(f.yaw)/K,b=sin(f.yaw)/K;
      let frame;
      if(s.home){
        const q=s.desk.f(0,0,0),x=s.desk.f(1,0,0),y=s.desk.f(0,1,0);
        frame={q,xx:x[0]-q[0],xy:x[1]-q[1],yx:y[0]-q[0],yy:y[1]-q[1]};
      }
      let n=0,first,front=Infinity;
      for(let i=0;i<data.length;i+=3){
        const h=o[2]+data[i+2]-s.z;if(h>4.315||h<.11)continue;
        const x=o[0]+c*data[i]-b*data[i+1],y=o[1]+b*data[i]+c*data[i+1];
        const u=(x-s.cx)*s.dy-(y-s.cy)*s.dx,v=(x-s.cx)*s.dx+(y-s.cy)*s.dy;
        if(v<front)front=v;
        let overlap=false;
        if(frame){
          const {q,xx,xy,yx,yy}=frame;
          const l=(x-q[0])*xx+(y-q[1])*xy,d=(x-q[0])*yx+(y-q[1])*yy;
          if(s.id==='potter')overlap=h>=2.493&&h<2.807&&hypot(l,d)<1.043-.011*(h-2.493)/.314;
          else if(s.id==='glazier')overlap=h>=2.557&&h<2.898&&hypot(l,d)<1.064+.139*(h-2.557)/.341;
          else {
            const ellipse=['courtyard','quay','cistern'].includes(s.id);
            const onDesk=ellipse?hypot(l/s.desk.tw,d/s.desk.td)<1:abs(l)<s.desk.tw&&abs(d)<s.desk.td;
            overlap=h>=2.516&&h<=2.902&&onDesk||s.pk>7462&&h>=2.902&&h<=2.99&&abs(l)<.665&&abs(d)<.357;
          }
        }else if(v<-.034&&v>-1.269&&u>-1.75&&u<1.693){
          overlap=h<=4.3&&h>=3.966&&(v<-.846||u<-.524||u>.156)||
            v<-.152&&v>-1.201&&h<3.966&&(u<-.608||u>.232)&&[7401,7402,7405].includes(s.pk);
        }
        if(overlap){
          n++;if(!first)first=round([u,v,h]);
        }
      }
      return {n,first,front:r(front)};
    }
    for(const hero of species){
      const info=P.SPECIES[hero];
      if(!info?.coats)throw Error('物种不存在 '+hero);
      if(f.p?.d?.species!==hero){
        const pet=P.Pet.create(hero,info.coats[0],'量体');
        Object.assign(pet.d,{id:'qa-shop-'+hero,wild:false,ownHome:'castle'});
        P.addPet(pet);P.menuRun('pet:'+pet.d.id+':main');
      }
      if(f.p?.d?.species!==hero)throw Error('物种没有生效 '+JSON.stringify({hero,current:f.p?.d?.species,main:S.mainId,mode:S.mode,selected:P.F.main()?.d?.species,pets:P.G.pets.map(p=>p.d.id),actual:I.fpState().p?.d?.species}));
      const player=f.p;
      for(const s of stations){
        const point=field?s.stand:M.footPlace(s,f),[u,v]=point;
        const z=D.surf(u,v,(field?P.DEST.walkZ(field,u,v):P.COVE.walkZ(u,v))+1.13).z;
        const tag=hero+'/'+s.id;
        Object.assign(f,{_hero:null,eyeH:null,auto:null,mapGoal:null,swim:false,air:false,vz:0,crouch:false,glide:false,pose:null,
          _actorProbe:true,_cam:null,_camT:null,camZ:null,last:26041,lastP:null,bob:0,bankAim:null,highTilt:0,shoulder:null,boom:0,camD:0,mx:null,my:null});
        Object.assign(f.q,{u,v,z,lv:1});f.keys.clear();
        Object.assign(S,{fpDist:0,worldHigh:false});
        if(orbit){
          // 支持瞄准后转身和任意停步，保留跟随镜头的缓动。不要以某一个完全退到墙边的画面代替运动途中。
          const row={hero,id:s.id,at:round([...s.local(...point),z-s.z]),angles:[]};
          rows.push(row);
          Object.assign(S,{reduceMotion:false,fpDist:0});D.faceAddress(s);
          f.yaw+=.122;D.cam();
          check(!f.bankAim?.desk,'unlock',tag);
          for(const distance of [0,5.25,-5.25])for(let j=0;j<18;j++){
            const i=distance<0?17-j:j;
            Object.assign(S,{fpDist:abs(distance)});
            Object.assign(f,{_cam:null,_camT:null,yaw:s.yaw+i*Math.PI/9,pitch:-.227});
            const c=D.cam(),[x,y,h]=c.eye;
            const body=!!D.bodyHits(x,y,h-.093,.186);
            const brief={i,distance,d:r(c.third),eye:round([...s.local(x,y),h-s.z]),body};
            row.angles.push(brief);
            check(!body&&c.eye.every(Number.isFinite),'orbit',tag,brief);
          }
          continue;
        }
        surfaceInUse(s,f.q);
        const where=typeof s.local==='function'?s.local:((x,y)=>[x-s.u,y-s.v]);
        D.faceAddress(s);
        const target=M.shopFocus(section==='residents'?L.find(s.pk):s,f),hit=D.hotFromId(s.pk),why=D.fpRange(hit);
        check(hit?.pk===s.pk&&!why,'range',tag,why);
        check(D.navFree(1,u,v)&&!D.bodyHits(u,v,z+.096,7.68),'stand',tag,point);
        const a=D.cam(),actor=f._hero;
        if(f._herr||!actor?.eyeWorld)throw Error(f._herr||tag+' 没有真实眼点');
        const heroMesh=avatarMesh(actor),mesh=outdoor?{n:0}:table(s,heroMesh);
        check(!mesh.n,'desk',tag,mesh);
        const base=P.PROTAGONIST.report(actor).signature;
        const row={hero,id:s.id,at:round(where(...point)),mesh,eye:round([...where(...a.eye),a.eye[2]-z]),angles:[]};rows.push(row);
        for(const [mode,d,high] of [['first',0,false],['between',2.045,false],['third',5.25,false],['high',5.25,true],['return',0,false]]){
          Object.assign(S,{fpDist:d,worldHigh:high});
          f._cam=f._camT=null;
          // 等肩后避障结束再检查停留点。未引入额外动画时间。
          if(d)for(let k=0;k<31;k++){
            const old=f.shoulder;D.cam();f._cam=f._camT=null;
            if(old!=null&&abs(old-f.shoulder)<.0001)break;
          }
          const cam=D.cam(),{eye,third}=cam;
          const same=P.PROTAGONIST.report(f._hero).signature===base;
          const eyeGap=hypot(...eye.map((v,i)=>v-actor.eyeWorld[i]));
          const depth=outdoor?0:where(...eye)[1]-s.d;
          const clear=!D.bodyHits(eye[0],eye[1],eye[2]-.093,.186);
          // 商贩摊位不一定锁定镜头。用中央像素的实际方向追到桌后，验收准星落点和遮挡分开。
          const reach=field?hypot(eye[0]-target[0],eye[1]-target[1],(eye[2]-target[2])/K):0;
          const aim=field?[eye[0]+reach*cos(cam.yaw)*cos(cam.pitch),eye[1]+reach*sin(cam.yaw)*cos(cam.pitch),eye[2]+reach*K*sin(cam.pitch)]:target;
          const surface=mode==='return'&&!field?row.angles[0].surface:probe(s,eye,aim,1.053);
          const aligned=hypot(cos(cam.yaw)*cos(cam.pitch)-(aim[0]-eye[0])/hypot(aim[0]-eye[0],aim[1]-eye[1],(aim[2]-eye[2])/K),
            sin(cam.yaw)*cos(cam.pitch)-(aim[1]-eye[1])/hypot(aim[0]-eye[0],aim[1]-eye[1],(aim[2]-eye[2])/K));
          const brief={mode,eye:round([...where(...eye),eye[2]-z]),third:r(third),depth:r(depth),surface};
          row.angles.push(brief);
          check(f.p===player&&same&&f.q.u===u&&f.q.v===v&&f.q.z===z,'body',tag,brief);
          check(clear,'lens',tag,brief);
          if(field){
            brief.offset=r(hypot(...target.map((q,i)=>(q-eye[i]-(aim[i]-eye[i])*surface.d)/(i===2?K:1))));
            brief.axis=r(hypot(...target.map((q,i)=>(q-aim[i])/(i===2?K:1))));
            check(brief.axis<.0001,'aim-post',tag,brief);
          }else check(aligned<.0001,'aim',tag,{aligned,brief});
          check(surface.pk===s.pk,'pick',tag,brief);
          if(!d)check(eyeGap<.0001,'eye',tag,brief);
          if(mode==='third'||high){
            check(third>1.75,'third',tag,brief);
            check(depth<.723,'door',tag,brief);
            const body=bodyProbe(heroMesh,eye,field?aim.map((q,i)=>eye[i]+(q-eye[i])*surface.d):aim);
            brief.body=body;
            check(body.pk==null,'self',tag,brief);
          }
          if(field&&mode==='return'){
            f.yaw+=.09;
            f._cam=f._camT=null;
            D.cam();
            check(!f.bankAim,'unlock',tag);
          }
          if(!outdoor&&!s.home&&(mode==='first'||mode==='third')){
            const target=s.pt(0,s.pk===7402?-1.999:s.pk===7404?-2.052:-2.158,6.769);
            const owner=probe(s,eye,target,.988);
            brief.owner=owner;
            check(owner.pk==null||owner.pk===s.pk,'owner',tag,brief);
            if(third){
              brief.face=bodyProbe(heroMesh,eye,target);
              check(brief.face.pk==null,'face',tag,brief);
            }
          }
        }
        if(field&&motion){
          // 保留真实的一阶跟随。看向商贩时只收退距，转动准星后让玩家立即接管且不突然换肩。
          Object.assign(S,{reduceMotion:false,fpDist:5.25,worldHigh:false});
          D.faceAddress(s);
          const sample=()=>{
            f.last+=1000/60;f._cam=f._camT=null;
            const c=D.cam(),[x,y,h]=c.eye;
            return {eye:c.eye,shoulder:f.shoulder||0,lock:!!f.bankAim?.desk,back:f.camD,
              clip:!!D.bodyHits(x,y,h-.093,.186),third:c.third};
          };
          let prev;
          for(let i=0;i<34;i++)prev=sample();
          const a=prev,move=row.release={before:r(a.back),kept:a.lock,max:0,clips:0,middle:0};
          f.yaw+=.09;
          for(let i=0;i<36;i++){
            const b=sample();
            if(i===0)check(!b.lock,'unlock-third',tag,b);
            const dist=hypot(b.eye[0]-prev.eye[0],b.eye[1]-prev.eye[1],(b.eye[2]-prev.eye[2])/K);
            if(r(dist)>move.max){
              move.max=r(dist);move.peak={i,side:[r(prev.shoulder),r(b.shoulder)],from:prev.eye.map(r),to:b.eye.map(r)};
            }
            if(b.clip)move.clips++;
            if(b.third<1.75)move.middle++;
            prev=b;
          }
          move.after=r(prev.back);
          check(move.kept&&move.after===5.25&&!move.clips&&!move.middle&&move.max<1.06,'release',tag,move);
          Object.assign(S,{reduceMotion:true,fpDist:0,worldHigh:false});
        }
      }
      console.log('PLAYTEST '+hero+' '+rows.length+' '+JSON.stringify(counts));
    }
    return {species,bars,views:rows.length*(orbit?54:5),rows,issues,counts};
  },{choice,section:process.argv[4]||'rooms',motion:process.argv.includes('--motion')});
  const {rows,issues,counts,species,views}=result;
  if(folder){fs.mkdirSync(folder,{recursive:true});fs.writeFileSync(path.join(folder,'views.json'),JSON.stringify(result,null,2));}
  console.log(JSON.stringify({species:species.length,stations:rows.length,views,counts,examples:issues.slice(0,4)}));
  assert.equal(issues.length,0,'山港视角回归');
  return {species:species.length,stations:rows.length,views,counts};
},options).catch(e=>{console.error(e);process.exitCode=1;});
