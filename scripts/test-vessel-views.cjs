// node scripts/test-vessel-views.cjs 输出目录 cat-water-54,hamster-pour-55,rabbit-art-71,monkey-bloom-55
// 用正式角色、器具、皮肤和全材质检查同一帧。这里固定演出相位，完整按键过程见 test-hearth-play。
// 饮水动作的时间按百分之一秒，其余咖啡动作按总长百分比。侧面和背面为检查穿模的独立机位。
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const [out,spec='cat-water-54,rabbit-pour-58,monkey-art-71,chick-bloom-75,albatross-sip-68',cams='eyes,front,left,right,back']=process.argv.slice(2);
assert(out,'需要输出目录');fs.mkdirSync(out,{recursive:true});
const w=864,h=608;
async function review(page){
  const device=await page.evaluate(async({w,h})=>{
    const P=window.PP,G=P.g3,A=P.PROTAGONIST,K=2.83/1.155;
    if(!G.init()||!await G.fullWorld())throw Error('未启用完整材质');
    const gl=G.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
    let a,p,t,bench,teaHand;
    window.caseCup=spec=>{
      const [id,verb,clock,recipe]=spec.split('-'),u=Number(clock)/100;
      const coat=P.SPECIES[id].coats[0];
      p={d:{species:id,coat,id:'birch'},pal:P.SPR.PAL[id][coat],anim:'idle',t:.2323};
      t=4+u;
      const fp={p,q:{u:19,v:18,z:0,lv:1},yaw:0,pitch:-.353,keys:new Set()};
      const ps={t,dt:1/48,ph:0,dur:0,el:0,kind:'hand',action:'hand',tap:1,walking:false,moving:false,walk:0};
      const machine=['espresso','steam','tamp'].includes(verb),bar=['raise','lower','loose'].includes(verb);
      const C=P.COFFEE3D,F=P.FORT;
      bench=machine||bar?C.station({do:'coffee',it:F.CAFE}):null;teaHand=false;
      if(['watering','flowerCan','dewCan'].includes(verb)){
        const dew=verb==='dewCan',pot=verb==='flowerCan',dur=dew?1.661:pot?1.864:1.44;
        if(dew){
          const s=P.TRAVEL_KIT.dewStand(p,'bedside');
          fp.q={u:s.u,v:s.v,z:-18,lv:0};fp.yaw=s.yaw;fp.pitch=s.pitch;
          fp.work={k:'dew',key:'bedside',verb:'water',tool:'water',target:P.DEW_HOUSE.targets.bedside};
        }else if(pot){
          const [x,y]=F.GPOTS[0],z=F.Z[1];
          fp.q={u:x-1.832,v:y,z,lv:1};
          fp.work={k:'flower',i:0,seed:'carrot',verb:'water',site:{u:x,v:y},origin:[x-1.832,y,z],target:[x,y,z+1.873],id:null};
        }
        Object.assign(ps,{action:'water',kind:'water',dur,el:u*dur});
      }else if(bar){
        const pr=F.FIX.find(q=>q.id===114),[u0,v0]=pr.at,st=bench,rest=C.teaRest;
        const [x,y]=C.point(st,rest.x,rest.y,rest.floor);
        fp.q={u:u0,v:v0,z:st.z,lv:st.lv};fp.yaw=Math.atan2(y-v0,x-u0);
        const state=verb==='raise'?'scatter':verb==='lower'?'drink':'cup';
        const time=u,t=state==='scatter'?1+time:state==='cup'?time:4+time;
        fp.hearth={kind:'drink',state,time,t,owner:p.d.id,yaw:fp.yaw,pitch:fp.pitch,pr,key:'114',leaf:true,tea:true,hot:true,
          age:3,contact:state==='scatter',pouredAt:state==='drink'?4:undefined,
          liquid:state==='drink'?3:0,amount:state==='drink'?3:0};
        teaHand=P.HEARTH.teaLift(fp.hearth)>0;
      }else if(['water','pour','tea','teaPour'].includes(verb)){
        const tea=verb==='tea'||verb==='teaPour',pour=verb==='pour'||verb==='teaPour',last=u>=.68;
        const amount=Number(recipe||3)-Number(!pour&&last);
        fp.hearth={kind:'drink',state:pour?'pour':'sip',time:u,t:pour?.75+u:2.75+u,
          owner:p.d.id,yaw:fp.yaw,pitch:fp.pitch,seat:false,page:0,opened:false,bed:false,
          liquid:pour?Math.min(3,u*1.75):amount,amount,oldEnergy:4,oldWater:18,key:tea?'114':'142',
          pr:{id:tea?114:142,do:'drink',at:[19,18,3]},leaf:tea,tea,hot:tea,age:4,
          contact:!pour&&last,need:.08,dry:false,pouredAt:pour?undefined:2.708};
      }else{
        const drink=recipe||(verb==='bloom'||verb==='filter'?'filter':'latte');
        const coffee={drink,sips:3,ice:drink==='icedLatte',art:'leaf',roast:'medium',grind:'fine'};
        if(verb==='carry')fp.cup=coffee;
        else{
          const v=verb==='filter'?'pour':verb;
          fp.work={tool:'use',k:'coffee',cafeJob:{verb:v},verb:v,coffee};
          const dur=({espresso:3.1,tamp:1.7,steam:2.3})[v]??2;
          if(machine){
            const [a,b,z]=C.standing(bench),[x,y]=C.point(bench,-.54);
            fp.q={u:a,v:b,z,lv:bench.lv};fp.yaw=Math.atan2(y-b,x-a);
            fp.pitch=Math.atan2(-2.35,K*Math.hypot(x-a,y-b));coffee.station=bench;fp.work.st=bench;
          }
          Object.assign(ps,{action:v,kind:'use',dur,el:u*dur});
        }
      }
      a=A.make(fp,ps,null,{swimEye:.75});
      if(!a?.humanoid||a.who!==id||!a.objects.length)throw Error('未生成手持物 '+spec);
      return {eye:a.eyeWorld,mouth:a.mouthWorld,contact:a.contact,items:a.objects.length,action:a.intent.action};
    };
    window.showCup=cam=>{
      const first=cam==='eyes',m=new G.Mesh();
      if(bench){
        const fixture=new P.FURN.TM(m,0,0,0,0,bench.scale);
        P.COFFEE3D.build(fixture,{teaPK:114});
        if(!teaHand)P.COFFEE3D.build(fixture,{teaPK:114,kettleOnly:true});
        const c=Math.cos(bench.angle),s=Math.sin(bench.angle);
        for(let j=0;j<m.p.length;j+=3){
          const [x,y]=[m.p[j],m.p[j+1]],[a,b]=[m.n[j],m.n[j+1]];
          m.p[j]=bench.u+c*x-s*y;m.p[j+1]=bench.v+s*x+c*y;m.p[j+2]+=bench.z;
          m.n[j]=a*c-b*s;m.n[j+1]=a*s+b*c;
        }
      }
      if(!A.draw(m,p,a,first))throw Error('角色提交失败');
      const aim=cam==='jug'||cam==='lip'?a.objects.find(o=>o.key==='pitcher'):a.objects[0];
      const focus=P.EQUIPMENT.world(a.frame,aim.at),s=a.frame.rig.style.scale;
      let xyz=({front:[3.55,.31,.17],left:[.67,-3.38,.61],right:[.83,3.38,.61],back:[-1.96,1.91,1.49],
        low:[1.65,-1.53,-1.58],under:[1.68,1.86,-1.56],top:[1.02,.59,2.6]})[cam];
      if(cam==='jug'||cam==='lip'){
        // 沿奶缸敞口和世界上方检查奶面与 V 槽的连续性，不能仅从侧面推断内部水量。
        const r=aim.transform.r,K=aim.transform.k*aim.scale/s,top=cam==='lip';
        const u=(top?1.11:2.106)*r[5],v=(top?1.11:2.106)*r[3],c=Math.cos(a.frame.yaw),sn=Math.sin(a.frame.yaw);
        xyz=[K*(u*c-v*sn),K*(u*sn+v*c),K*((top?1.11:2.106)*r[4]+(top?1.66:.254))];
      }
      if(cam==='barLeft'||cam==='barRight'||cam==='barBack'){
        const by=cam==='barLeft'?-1:1;
        const v=cam==='barBack'?[-4.832,4.516,4.82]:[-.367,6.473*by,2.625];
        const c=Math.cos(a.frame.yaw),s=Math.sin(a.frame.yaw);
        const at=1/a.frame.rig.style.scale;
        xyz=[at*(c*v[0]-s*v[1]),at*(s*v[0]+c*v[1]),at*v[2]];
      }
      if(xyz&&a.intent.action==='water'){
        const c=Math.cos(a.frame.yaw),v=Math.sin(a.frame.yaw),[r,s,t]=xyz;
        xyz=[1.29*(c*r-v*s),1.29*(c*s+v*r),1.29*t];
      }
      const eye=first?a.eyeWorld:focus.map((v,i)=>v+xyz[i]*s/(i===2?1:K));
      const yaw=Math.atan2(focus[1]-eye[1],focus[0]-eye[0]);
      const pitch=Math.atan2(focus[2]-eye[2],K*Math.hypot(focus[0]-eye[0],focus[1]-eye[1]));
      const fp={eye,third:0,fov:first?78*Math.PI/180:1.04,yaw:first?a.gaze?.yaw??yaw:yaw,pitch:first?a.gaze?.pitch??pitch:pitch};
      const buffer=G.upload(m);
      const canvas=G.draw([buffer],{fp,w,h,k:1,ox:0,oy:0,time:t,msaa:true,immersed:false,vox:false,
        fullMesh:false,day:.82,preDepth:false,bulbs:[],center:focus,radius:34,contactShadows:false,lake:[0,0,0,-1600],
        lit:.64,sun:[.45,-.315,.834],sunCol:[.744,.711,.637],sky:[.316,.374,.396],gnd:[.22,.191,.159]});
      const image=canvas.toDataURL('image/jpeg',.975).split(',')[1];G.release(buffer);
      return {cam,fp,focus,image,error:gl.getError(),lost:gl.isContextLost()};
    };
    return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
  },{w,h});
  const shots=[];
  for(const name of spec.split(',')){
    assert(/^[a-zA-Z0-9-]+$/.test(name));
    const row=await page.evaluate(k=>caseCup(k),name);
    for(const cam of cams.split(',')){
      const {image,...details}=await page.evaluate(c=>showCup(c),cam);
      assert.equal(details.error,0);assert(!details.lost);
      fs.writeFileSync(path.join(out,name+'-'+cam+'.jpg'),Buffer.from(image,'base64'));
      shots.push({name,...row,...details});
    }
    fs.writeFileSync(path.join(out,'views.json'),JSON.stringify({device,w,h,shots},null,2)+'\n');
  }
  return {device,count:shots.length};
}
runPlaytest(review,{nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport:{width:w,height:h},setup:page=>{
  page.setDefaultTimeout(120000);
  return page.addInitScript(()=>window.requestAnimationFrame=()=>0);
}}).catch(e=>{console.error(e);process.exitCode=1;});
