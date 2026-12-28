// node scripts/test-hearth-play.cjs <输出目录> 864 864 --seats --fine [--night] [--ids=140,144,146,...] [--orbit] [--species=snowleopard] [--fittings=cat,dragon,...] [--fabric] [--close] [--follow] [--sequence] [--challenge] [--timeline] [--v-key] [--distance=4] [--passages] [--jamb] [--gallery] [--scan] [--postcards]
// 用隔离存档放在家具前的落脚点，再用准星、键盘和游戏实际摄像机取景。
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
module.exports=async function seats(page,out,snap,checks){
  const passages=process.argv.includes('--passages');
  const ids=(process.argv.find(x=>x.startsWith('--ids='))?.split('=')[1]||'140,146,113,110,112,159,168,169,120,144,166').split(',').map(Number);
  const night=process.argv.includes('--night'),states=[],issues=[];
  const species=process.argv.find(x=>x.startsWith('--species='))?.split('=')[1];
  const fittings=process.argv.find(x=>x.startsWith('--fittings='))?.split('=')[1]?.split(',');
  const distance=+(process.argv.find(x=>x.startsWith('--distance='))?.split('=')[1]||4);
  await page.evaluate(([night,species,distance])=>{
    const {V,f}=window.hk,e=PP.econ.E();
    window.hk.change=kind=>{
      const coat=PP.SPECIES[kind].coats[0],adopted=PP.Pet.create(kind,coat,'试穿');
      f.p.d.species=kind;f.p.d.coat=coat;f.p.pal=adopted.pal;
    };
    if(species)window.hk.change(species);
    if(night){
      const env=PP.env.get();
      PP.env.get=()=>({...env,time:{...env.time,phase:'night',hour:22,minute:17},fx:{}});
    }
    e.fort.fuel=42;V.water=47;V.reserve=20;
    const settings=PP.G.save.settings;
    window.hk.view=orbit=>{
      PP.isle.orbit(Array.isArray(orbit)?{yaw:(f.hearth?.face??f.yaw)+orbit[0],pitch:orbit[1]}:null);
      settings.fpDist=Array.isArray(orbit)?orbit[2]||distance:orbit?distance:0;f.camD=settings.fpDist;
      f._cam=f._camT=null;
    };
  },[night,species,distance]);
  const placed=await page.evaluate(()=>window.hk.D.props().filter(p=>['rocker0','rocker','armchair','bed'].includes(p.f)).map(p=>p.id));
  if(!process.argv.some(x=>x.startsWith('--ids='))){
    if(passages)ids.splice(0,ids.length,...await page.evaluate(()=>PP.FORT.PASS.map((p,i)=>i)));
    else ids.push(...placed);
  }
  if(passages&&process.argv.includes('--gallery')){
    const extra=await page.evaluate(()=>{
      const F=PP.FORT,L=F.LIFT,yaw=L.yaw,look=(a,b)=>Math.atan2(b[1]-a[1],b[0]-a[0]);
      const [x,y]=F.RM.store.c,path=PP.CITY.WALKWAYS.find(p=>p.key==='east').pts;
      const here=(p,lv,b)=>({p,lv,b});
      const marks=[...L.stops.map(lv=>here(L.at(9.918,0),lv,yaw)),here([x,y],2,look([x,y],[L.cu,L.cv])),
        ...[-1,1].map(m=>here(L.at(9.592,m*2.117),2,yaw-m*.752)),
        ...path.slice(0,-1).map((p,i)=>here(p,1,look(p,path[i+1])))];
      window.hk.vistas=marks;
      return marks.map((_,i)=>80+i);
    });
    if(!process.argv.some(x=>x.startsWith('--ids=')))ids.push(...extra);
  }
  const save=()=>fs.writeFileSync(path.join(out,'seats.json'),JSON.stringify({ids,night,checks,states,issues},null,2));
  for(const test of fittings||[null])for(const id of ids){
    if(test)await page.evaluate(sp=>window.hk.change(sp),test);
    const key=key=>page.keyboard.press(key),room=(test?test+'-':'')+(passages?'door'+id:String(id));
    const side=[1.91,-.428],face=[Math.PI,-.434],upper=[2.36,-.783];
    async function shot(tag,orbit,step=0){
      const name=room+'-'+tag;
      await page.evaluate(([orbit,step])=>{const{tick,view}=window.hk;if(step)tick(step);view(orbit)},[orbit,step]);
      const pic=await snap(name,[]);
      if(process.argv.includes('--postcards')&&['02-seat','03-seat-first','03-passage'].includes(tag)){
        const card=await page.evaluate(async()=>{
          const {paint,check}=window.hk;
          paint();const src=PP.journal.art.worldShot();
          check(PP.journal.picnic.imageData(src),'取景失败');
          const im=new Image();im.src=src;await im.decode();
          const c=document.createElement('canvas'),g=c.getContext('2d');c.width=c.height=24;
          g.drawImage(im,0,0,24,24);const pix=g.getImageData(0,0,24,24).data;
          let lo=765,hi=0;
          for(let i=0;i<pix.length;i+=4){
            const light=pix[i]+pix[i+1]+pix[i+2];
            lo=Math.min(lo,light);hi=Math.max(hi,light);
          }
          check(hi-lo>48,'照片缺少实际画面');
          return src;
        });
        fs.writeFileSync(path.join(out,name+'.webp'),Buffer.from(card.split(',')[1],'base64'));
      }
      const q=await page.evaluate(()=>{
        const {f,D,check}=window.hk,cam=D.camera(),a=f._hero,v=a.frame,B=PP.FOLK_RIG.bind,s=v.rig.style;
        let err=0;
        const arm=(u,w,d)=>err=Math.max(err,Math.abs(Math.hypot(...u.map((x,i)=>x-w[i]))-d*s.scale));
        for(const i of [0,1]){
          arm(v.shoulders[i],v.elbows[i],B.upper*s.sleeve);
          arm(v.elbows[i],v.wrists[i],(B.lower-B.paw)*s.sleeve);
          arm(v.wrists[i],v.fore[i],B.paw*s.sleeve);
          arm(v.hips[i],v.knees[i],B.thigh);
          arm(v.knees[i],v.ankles[i],B.leg);
        }
        check(err<.00001,'角色肢体变长或断开 '+err);
        const outfit=v.mesh?.t?.outfit;
        const expected=f.hearth?.quilt?'night':f.hearth?.basin||f.hearth?.steam?'bath':'travel';
        check(outfit===expected,'实物衣装不符 '+[outfit,expected]);
        const hem=a.bath?.hem?.map(p=>p[2]-f.hearth.waterLine);
        return {name:a.who,outfit,hem,q:{...f.q},dist:cam.third,camera:cam,orbit:f.orbit,origin:v.origin,eye:a.eyeWorld,
          pose:v.anim,seat:v.rig.seat,lie:v.rig.lie,err,tools:a.objects.map(o=>o.key),
          chair:f.hearth?.chair,pr:f.hearth?.pr?.id,heat:f.hearth?.hot};
      });
      states.push({name,...q,frame:name});
      if(test)assert.equal(q.name,test,'角色切换没有生效');
      if(orbit&&q.dist<.52)issues.push([name,'third camera close',q.dist]);
      if(!orbit&&q.dist>.1)issues.push([name,'first person distance',q.dist]);
      save();
      return pic;
    }
    try{
      if(passages){
        const at=await page.evaluate(id=>{
          const {f,view,check,D,tick}=window.hk,F=PP.FORT,p=F.PASS[id];
          const s=window.hk.vistas?.[id-80];
          const [a,b,c,d]=p?.r||[],lv=s?.lv??p.lv,[u,v]=s?s.p:F.toW(p.F,(a+c)/2,(b+d)/2);
          const {z}=D.surf(u,v,F.Z[lv]+1.38);
          check(Number.isFinite(z)&&!D.blocked(u,v,z),'该门洞中心不能站立 '+id);
          const bearing=(r,t)=>Math.atan2(t[1]-r[1],t[0]-r[0]);
          const at=[u,v],from=r=>bearing(F.RM[r].c,at);
          const yaw=s?s.b:p.F?p.F.rot+(c-a<d-b?Math.PI/2:0):
            id===16?from('kitchen'):id===17?from('bedroom'):id===18?from('hall'):
            id===19?bearing(at,F.RM.green.c):id===20?from('green'):id===22?from('kitchen'):
            id===23?from('dining'):bearing(F.CEN,at);
          f.keys.clear();view(null);Object.assign(f.q,{u,v,z,lv});
          Object.assign(f,{camZ:z,vz:0,yaw,pitch:-.123,air:false,swim:false,auto:null,bankAim:null,safe:{...f.q},lastP:null});
          tick(.055);return {...f.q};
        },id);
        if(process.argv.includes('--jamb')){
          // 实按 A、D 走到左右门柱。站住后慢转一圈，跟随视角始终沿用原始输入。
          const home=await page.evaluate(()=>window.hk.f.yaw);
          for(const key of ['a','d']){
            await page.evaluate(({at,home})=>{
              const {view,f,tick}=window.hk;
              Object.assign(f.q,at);
              f.yaw=home;f.camZ=at.z;f.lastP=null;f.wallView=null;
              view('follow');tick(.057);
            },{at,home});
            await page.keyboard.down(key);
            await page.evaluate(()=>window.hk.tick(.338));
            await page.keyboard.up(key);
            const route=[];
            for(let j=0;j<=8;j++){
              const next=await page.evaluate(({home,key,j})=>{
                const {f,D,tick}=window.hk,rows=[];
                for(let i=j?(j-1)*24+1:0;i<=j*24;i++){
                  f.yaw=home+(key==='a'?1:-1)*Math.PI*i/96;
                  f.last+=1000/60;f._cam=null;tick(1/60);
                  const cam=D.camera();
                  const avatar=f._hero;
                  rows.push({i,q:{...f.q},goal:f.yaw,yaw:cam.yaw,pitch:cam.pitch,third:cam.third,eye:cam.eye,
                    origin:[...avatar.frame.origin],eyes:[...avatar.eyeWorld],bound:D.bodyHits(avatar.eyeWorld[0],avatar.eyeWorld[1],avatar.eyeWorld[2]-.16,.292)});
                }
                return rows;
              },{home,key,j});
              route.push(...next);
              await shot('jamb-'+key+'-'+j,'follow');
              // 渲染实拍也会推进一帧。把这一帧计入统计，不能把前后的两次
              // 输入累加当成单帧变化，也不能漏掉真正在窗口显示的那一帧。
              const snap=states.at(-1);
              route.push({i:j*24+.5,q:snap.q,goal:next.at(-1).goal,yaw:snap.camera.yaw,
                pitch:snap.camera.pitch,third:snap.dist,eye:snap.camera.eye,origin:snap.origin,eyes:snap.eye});
            }
            let step=0,tilt=0,turn=0,first=0,body=0,eye=0,inside=0;
            for(let i=0;i<route.length;i++){
              const a=route[i],b=route[Math.max(0,i-1)];
              step=Math.max(step,Math.hypot(a.eye[0]-b.eye[0],a.eye[1]-b.eye[1],(a.eye[2]-b.eye[2])*1.155/2.83));
              tilt=Math.max(tilt,Math.abs(a.pitch-b.pitch));
              turn=Math.max(turn,Math.abs(Math.atan2(Math.sin(a.goal-a.yaw),Math.cos(a.goal-a.yaw))));
              if(!(a.third>.74))first++;
              if(a.bound)inside++;
              body=Math.max(body,Math.hypot(a.origin[0]-b.origin[0],a.origin[1]-b.origin[1]));
              eye=Math.max(eye,Math.hypot(a.eyes[0]-b.eyes[0],a.eyes[1]-b.eyes[1]));
            }
            const match=await page.evaluate(()=>{
              const {f,view,D}=window.hk;
              const old=f._hero;
              view(null);f._hero=null;const cam=D.camera(),avatar=f._hero;
              const gap=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
              return {feet:gap(old.frame.origin,avatar.frame.origin),eye:gap(old.eyeWorld,cam.eye),third:cam.third};
            });
            const report={id,key,step,tilt,turn,first,body,eye,inside,match,at,route};
            fs.writeFileSync(path.join(out,room+'-jamb-'+key+'.json'),JSON.stringify(report));
            if(first||turn>.0001||step>.55||tilt>.139)issues.push([room,key,step,tilt,turn,first]);
            if(inside||body>.16||eye>.16||match.feet>.008||match.eye>.008||match.third)issues.push([room,key,body,eye,inside,match]);
          }
          save();continue;
        }
        await shot('00-view',null);
        await shot('01-left',[1.489,-.314]);
        await shot('02-right',[-1.489,-.314]);
        await shot('03-passage',[Math.PI,-.38]);
        const follow=process.argv.includes('--follow');
        if(follow)await shot('03-follow','follow',.097);
        else await page.evaluate(()=>window.hk.view(null));
        await page.keyboard.down('w');await page.evaluate(()=>window.hk.tick(.092));await page.keyboard.up('w');
        await shot('04-stride',follow?'follow':[.07,-.28]);
        const p=states.at(-1).q;
        assert(Math.hypot(p.u-at.u,p.v-at.v)>.06,'向前走没有移动 '+id);
        continue;
      }
      if(process.argv.includes('--nearby')){
        // 在实际按键能退开的方向上离开落脚点，重新用准星选中同一件家具。
        for(const mode of ['walk','cancel','orbit']){
          let hit;
          for(const [key,seconds]of [['s',.498],['a',.412],['d',.413],['s',.251],['d',.228],['a',.234],['s',.146],['a',.125],['d',.125]]){
            await page.evaluate(id=>{
              const {view,begin,tick}=window.hk;
              view(null);begin(id,false);tick(.168);
            },id);
            await page.keyboard.down(key);await page.evaluate(t=>window.hk.tick(t),seconds);await page.keyboard.up(key);
            hit=await page.evaluate(id=>{
              const {f,D,aimAt,paint,tick,check}=window.hk;
              tick(.064);
              const pr=D.props().find(p=>p.id===id),[x,y,lv]=pr.at;
              if(f.q.lv!==lv||f.air||Math.hypot(f.q.u-x,f.q.v-y)<.482)return null;
              // 阁楼窗座须人在小间里才可使用。隔着另一间房看见，仍应先走进门。
              if(D.fpRange({k:'prop',pr})){
                if(D.hot()?.pr?.id===id){
                  D.use();check(!f.auto&&!f.hearth,'隔房穿墙使用家具 '+id);
                }
                return null;
              }
              paint();
              if(D.hot()?.pr?.id!==id&&!aimAt(pr))return null;
              const track=[];
              for(let j=0;j<=18;j++){
                const u=f.q.u+(x-f.q.u)*j/18,v=f.q.v+(y-f.q.v)*j/18;
                const g=D.surf(u,v,PP.FORT.Z[lv]+1.061);
                track.push([g.z,g.lv,D.blocked(u,v,g.z)]);
              }
              return {at:[x,y,lv],q:{...f.q},track};
            },id);
            if(hit)break;
          }
          assert(hit,'从家具前走开后无法对准 '+id);
          await key('e');
          const active=await page.evaluate(()=>{
            const {f,tick}=window.hk;tick(.043);
            return {goal:f.auto?.rest?.pr.id,main:f.hearth?.pr?.id,q:{...f.q}};
          });
          assert.equal(active.goal,id,'没有进入实走对齐 '+JSON.stringify([hit,active]));
          if(mode!=='walk'){
            if(mode==='cancel'){
              await page.keyboard.down('s');await page.evaluate(()=>window.hk.tick(.069));await page.keyboard.up('s');
            }else await page.evaluate(()=>window.hk.view([.411,-.36]));
            const stop=await page.evaluate(()=>{
              const {f,tick}=window.hk;
              const q={...f.q};tick(.852);
              return {stopped:!f.auto&&!f.hearth,d:Math.hypot(f.q.u-q.u,f.q.v-q.v)};
            });
            assert(stop.stopped&&stop.d<.03,'手动按键没有终止短途行走 '+id);
            await shot('rest-'+mode,null);
          }else{
            // 转入主动围看会如实取消自动行走，跟随途中沿用原镜头。
            await shot('rest-walk',null);
            const arrival=await page.evaluate(({at,q})=>{
              const {f,check,D,tick}=window.hk;
              const [x,y,lv]=at;
              let n=0,step=0;
              while(f.auto&&n<300){
                const p={...f.q};
                tick(1/60);n++;
                step=Math.max(step,Math.hypot(p.u-f.q.u,p.v-f.q.v));
                check(f.q.lv===lv&&!f.air&&Math.abs(f.q.z-q.z)<.83,'居家对齐跳步或离层');
                check(!D.blocked(f.q.u,f.q.v,f.q.z),'居家对齐踏入硬物');
              }
              return {q:{...f.q},d:Math.hypot(f.q.u-x,f.q.v-y),step,n,id:f.hearth?.pr?.id};
            },hit);
            console.log('settle',id,JSON.stringify({hit,arrival}));
            assert(arrival.id===id&&arrival.d<.016&&arrival.step<.151,'未在正面落脚 '+JSON.stringify(arrival));
            await shot('rest-ready',side,.184);
          }
        }
        if(process.argv.includes('--approach-only'))continue;
      }
      if([140,146,166].includes(id)){
        await page.evaluate(id=>{const {view,begin,tick}=window.hk;view(null);begin(id,false);tick(.13);},id);
        await page.keyboard.down('s');
        await page.evaluate(()=>window.hk.tick(.167));await page.keyboard.up('s');
        await shot('walk-back',[1.745,-.314,4]);
        await page.keyboard.down('w');
        await page.evaluate(()=>window.hk.tick(.154));await page.keyboard.up('w');
        await shot('walk-near',[-1.411,-.347,4]);
      }
      const enter=await page.evaluate(id=>{
        const {begin,f,view,check,tick,paint,D}=window.hk;
        view(null);begin(id,false);tick(.16);paint();
        if(D.hot()?.pr?.id!==id){
          // 初放角色的统一眼高只用于找物件，落地后必须用实际身高重新瞄准可见表面。
          const pr=D.props().find(p=>p.id===id);
          check(window.hk.aimAt(pr),'实际眼高无法瞄准 '+id);
          tick(.056);paint();
        }
        check(D.hot()?.pr?.id===id,'落地后准星偏移 '+id);
        return {...f.q};
      },id);
      if(process.argv.includes('--sequence')){
        // 先在第三人称下对准实体再按 E。保持原视角，一直拍到恢复步行。
        const timeline=[];
        async function still(tag,t){
          if(!process.argv.includes('--timeline'))return shot('seq-'+tag,'follow',t);
          const interval=await page.evaluate(t=>{
            const {f,D,tick,view}=window.hk,n=Math.ceil(t*60),rows=[];
            view('follow');
            for(let i=0;i<n;i++){
              f.last+=t*1000/n;
              tick(t/n);f._cam=null;f._hero=null;
              const cam=D.camera();
              rows.push({yaw:cam.yaw,pitch:cam.pitch,dist:cam.third,eye:cam.eye,origin:f._hero.frame.origin,
                state:f.hearth?.state,into:f._hero.frame.rig.seat});
            }
            return rows;
          },t);
          timeline.push(...interval.map(r=>({...r,tag})));
          const result=await shot('seq-'+tag,'follow'),snap=states.at(-1);
          timeline.push({tag:tag+'-render',...snap.camera,dist:snap.dist,origin:snap.origin});
          return result;
        }
        await still('00-before',.127);
        if(process.argv.includes('--challenge')){
          const checks=await page.evaluate(id=>{
            const {D,f,view,paint,check}=window.hk,g=PP.g3,draw=g.draw,goal=f.yaw;
            const results=[];
            let records=[];
            g.draw=function(s,o){
              const value=draw.apply(this,arguments);
              if(o?.pickAt)records.push({value,third:o.fp.third,yaw:o.fp.yaw,pitch:o.fp.pitch});
              return value;
            };
            try{
              for(const mode of ['manual','reverse','plain']){
                f.yaw=goal+(mode==='reverse'?Math.PI:0);
                view(mode==='manual'?[Math.PI,-.339,4]:'follow');
                paint();records=[];
                const picked=D.hot(),normal=D.hotFromId(records[0]?.value);
                check(records.length>0&&records.length<3,'拾取次数不对 '+id);
                if(mode==='manual'||normal){
                  check(records.length===1,'手动视角或原目标被覆盖 '+id);
                  check(picked?.k===normal?.k,'替换了原始物件 '+id);
                }
                if(records.length===2){
                  check(!normal&&records[0].third>0&&records[1].third===0,'眼位不符 '+id);
                  if(mode==='reverse')check(records[1].value!==id,'转身仍使用原物件 '+id);
                }
                results.push({mode,records:[...records],id:picked?.pr?.id,kind:picked?.k});
              }
            }finally{
              g.draw=draw;f.yaw=goal;view('follow');paint();
            }
            return results;
          },id);
          fs.writeFileSync(path.join(out,room+'-picks.json'),JSON.stringify(checks,null,2));
        }
        const pick=await page.evaluate(()=>window.hk.D.hot()?.pr?.id);
        assert.equal(pick,id,'第三人称落脚后准星偏走');
        await key('e');
        const first=await still('01-start',.021);
        assert.notEqual(first.state,'-','落座失败');
        if(id===144){
          await still('02-dip',.411);await key('e');
        }
        await still('03-step',.087);
        await still('04-turn',.198);
        await still('05-drop',.177);
        await still('06-settle',.194);
        let state=(await still('07-sit',.448)).state;
        if(process.argv.includes('--v-key')){
          const modes=[];
          for(const kind of ['eyes','high','follow']){
            await key('v');
            const batch=await page.evaluate(kind=>{
              const {f,D,tick,check}=window.hk,s=PP.G.save.settings;
              const mode=s.worldHigh?'high':s.fpDist<.5?'eyes':'follow';
              check(mode===kind,'实际 V 键没有进入 '+kind);
              const rows=[],q={...f.q};
              for(let i=0;i<41;i++){
                f.last+=1000/60;tick(1/60);f._hero=f._cam=null;
                const cam=D.camera(),a=f._hero;
                const drift=Math.hypot(q.u-f.q.u,q.v-f.q.v,q.z-f.q.z);
                check(drift<.0001&&f.hearth,'换视角导致起身或脚下移动');
                check(cam.eye.every(Number.isFinite),'切换视角时没有正常坐标');
                const mismatch=Math.hypot(...cam.eye.map((v,i)=>v-a.eyeWorld[i]));
                if(!cam.third)check(mismatch<.00001,'第一视角没有落在真身双眼');
                rows.push({i,kind,at:a.frame.origin,eye:cam.eye,yaw:cam.yaw,pitch:cam.pitch,third:cam.third,mismatch,drift});
              }
              return rows;
            },kind);
            await snap(room+'-v-'+kind,[]);
            modes.push(...batch);
            const end=batch.at(-1);
            if(kind==='eyes'?end.third>.1:!(end.third>.74))issues.push([room,'V 键切换不完整',kind,end.third]);
          }
          fs.writeFileSync(path.join(out,room+'-views.json'),JSON.stringify(modes));
        }
        if(id===166){
          await key('e');await still('08-cover',.448);
          await still('09-rest',.781);await key('e');
          await still('10-wake',.542);await still('11-up',.382);
        }else if(id===144){
          await key('e');await still('08-wash',.632);
          await still('09-towel',.544);await key('e');
        }else if(id===120){
          await key('e');await still('08-water',.227);
          await still('09-scoop',.246);await still('10-pour',.23);
          await still('11-vapor',1.419);await key('Escape');
        }else{
          if(state==='sit'){
            await key('e');state=(await still('08-open',.624)).state;
          }
          for(let n=0;n<3&&state==='read';n++){
            await key('e');state=(await still('09-flip-'+n,n===2?.52:.728)).state;
          }
          if(state==='empty'||state==='lookout')await key('e');
        }
        await still('12-lift',.087);await still('13-turn',.237);
        await still('14-step',.184);
        const end=await still('15-back',.247);
        assert.equal(end.state,'-','未恢复步行');
        const q=states.at(-1).q;
        assert(Math.hypot(enter.u-q.u,enter.v-q.v,enter.z-q.z)<.052,'进出家具后站点偏移');
        if(timeline.length){
          const stats={step:0,tilt:0,turn:0,first:0};
          for(let i=1;i<timeline.length;i++){
            const a=timeline[i],b=timeline[i-1];
            a.step=Math.hypot(a.eye[0]-b.eye[0],a.eye[1]-b.eye[1],(a.eye[2]-b.eye[2])*1.155/2.83);
            a.tilt=Math.abs(a.pitch-b.pitch);
            a.turn=Math.abs(Math.atan2(Math.sin(a.yaw-b.yaw),Math.cos(a.yaw-b.yaw)));
            for(const k of ['step','tilt','turn'])stats[k]=Math.max(stats[k],a[k]);
            if(!(a.dist>.74))stats.first++;
          }
          fs.writeFileSync(path.join(out,room+'-motion.json'),JSON.stringify({stats,timeline}));
          if(stats.first||stats.step>.55||stats.turn>.174||stats.tilt>.139)issues.push([room,'操作切换',stats]);
        }
        await shot('seq-16-switch',null);
        continue;
      }
      await shot('00-before',null);
      await key('e');
      let state;
      if(id===144){
        const dip=await shot('00-dip',null,.421);assert.equal(dip.state,'dip');await key('e');
        await shot('01-a-turn',side,.291);
        await shot('01-b-water',upper,.229);
        await shot('01-enter',side,.121);
        const wet=await shot('01-immersed',null,.149);
        assert.equal(wet.state,'rub');
        assert(Math.min(...states.at(-1).hem)<-.04,'送显毛巾没有实际入水');
        assert(Math.abs(dip.w-wet.w-2)<.01,'浸湿后耗水异常');
        await shot('01-immersed-side',side);
        await shot('01-c-waves',face,.089);
        state=await shot('02-seat',face,.42);
        assert.equal(state.state,'soap');
      }else{
        await shot('01-enter',side,.311);
        state=await shot('02-seat',face,.547);
      }
      assert.notEqual(state.state,'-','未启动实际家居动作 '+id);
      if(process.argv.includes('--orbit')){
        const frames=await page.evaluate(()=>{
          const {f,D,view}=window.hk;
          const time=f.last,prev=f.boomTime;
          const list=[];
          for(let i=0;i<=120;i++){
            const yaw=i*Math.PI/60;
            f.last=time+i*1000/60;view([yaw,-.432,4]);const c=D.camera();
            const gap=(p,b)=>Math.hypot(p[0]-b[0],p[1]-b[1],(p[2]-b[2])/2.45);
            const step=i?gap(c.eye,list.at(-1).eye):0;
            list.push({i,yaw,actual:c.yaw,pitch:c.pitch,third:c.third,step,near:gap(c.eye,f._hero.eyeWorld),eye:c.eye});
          }
          f.last=time;f.boomTime=prev;f.wallView=null;
          return list;
        });
        const closes=frames.filter(c=>c.third<.6||c.near<.74);
        if(closes.length)issues.push([id,'近身或藏起主角',closes[0],closes.length]);
        const steps=frames.map(c=>c.step).sort((a,b)=>a-b);
        console.log('orbit',id,steps.at(-1),steps[114],closes.length);
        fs.writeFileSync(path.join(out,'camera-'+room+'.json'),JSON.stringify(frames));
        if(steps.at(-1)>.55)issues.push([id,'相机跳转',steps.at(-1)]);
        const bad=frames.find(c=>Math.cos(c.actual-frames[0].actual-c.yaw)<.999999);
        if(bad)issues.push([id,'实际围看方位不随输入',bad]);
        const delta=frames[0].eye.map((v,i)=>(frames.at(-1).eye[i]-v)/(i===2?2.45:1));
        if(Math.hypot(...delta)>.24)issues.push([id,'围看一周未闭合',delta]);
      }
      await shot('03-seat-first',null);
      await shot('04-shoulder',upper);
      if(process.argv.includes('--follow'))await shot('04-f-auto','follow');
      if(process.argv.includes('--close')){
        await shot('04-a-neck',[0,-.311,2.79]);
        await shot('04-b-hip',[1.369,-.22,2.79]);
        await shot('04-c-seat',[-1.614,-.147,2.79]);
        await shot('04-d-page',[.619,-.253,3.517]);
        await shot('04-e-fingers',[Math.PI,-.335,3.21]);
      }
      if(process.argv.includes('--scan'))for(let i=0;i<8;i++)await shot('04-rotate-'+i,[i*Math.PI/4,-.432]);
      await page.evaluate(()=>window.hk.view(null));
      await key('e');
      if(id===166){
        if(process.argv.includes('--fabric')){
          await shot('05-a-fold',upper,.255);await shot('05-b-paws',null,.169);
          await shot('05-recline',side,.106);await shot('05-c-bow',upper,.167);
          await shot('05-d-cover',face,.157);await shot('06-blanket',face,.348);
          await shot('06-b-hem',[1.673,-.31]);await shot('06-c-tail',[-1.694,-.688]);
        }else{
          await shot('05-recline',side,.53);await shot('06-blanket',face,.672);
        }
        await shot('07-sleep-first',null);await key('e');
        await shot('08-wake',side,.441);await shot('09-rise',face,.806);
      }else if(id===144){
        await shot('05-wash',face,.529);await shot('05-wash-side',side);
        await shot('05-wash-first',null);await shot('06-clean',null,.729);await key('e');
        await shot('07-leave',side,.262);
      }else if(id===120){
        await shot('05-a-lift',face,.133);
        await shot('05-b-water',null,.113);
        await shot('05-c-scoop',upper);
        await shot('05-d-clear',null,.151);
        await shot('05-e-reach',side,.132);
        await shot('05-f-pour',null,.16);
        await shot('05-ladle',face,.027);await shot('06-steam',null,1.25);
        for(const [frame,key] of [['05-b-water','steam-source'],['05-d-clear','steam-scoop'],['05-ladle','steam-arc']]){
          assert(states.find(o=>o.frame===room+'-'+frame).tools.includes(key),'缺少实物 '+key);
        }
      }else if(id===110||id===112){
        await shot('05-rise',side,.316);
      }else await shot('05-read',side,.439);
      if(![110,112,144,166].includes(id))await key('Escape');
      const done=await shot('10-back',null,.992);
      assert.equal(done.state,'-','动作未退出 '+id);
      const last=states.at(-1).q;
      assert(Math.hypot(enter.u-last.u,enter.v-last.v,enter.z-last.z)<.052,'起身后移位 '+id);
    }catch(e){
    await page.keyboard.up('w');await page.keyboard.up('s');
    const png=await page.evaluate(()=>window.hk.copy()).catch(()=>null);
    if(png)fs.writeFileSync(path.join(out,room+'-error.png'),Buffer.from(png,'base64'));
    const reason=await page.evaluate(()=>{const {f,D}=window.hk,cam=D.camera(),v=f._hero?.frame;return {cam:{eye:cam.eye,third:cam.third,pitch:cam.pitch,yaw:cam.yaw},v:v&&{origin:v.origin,head:!!v.face?.headMesh,mesh:!!v.mesh,valid:v.mesh?.P.every(Number.isFinite)},dist:f.camD,orbit:f.orbit,q:{...f.q}}}).catch(()=>null);
    issues.push([room,e.message,reason]);console.log('review',id,e.message);save();
    }
  }
  const hits=await page.evaluate(()=>window.hk.hits);
  save();
  assert.deepEqual(issues,[],'有镜头或操作待复核 '+JSON.stringify(issues));
  return {frames:states.length,hits,maxJointError:Math.max(...states.map(x=>x.err))};
};
