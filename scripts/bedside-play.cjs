// node scripts/test-hearth-play.cjs OUT 912 664 --fine --bedside
// 从玩家身高瞄准床头灯和墙面拨片。由真实键盘事件交替开关同一盏灯。
'use strict';
const path=require('node:path'),fs=require('node:fs');
module.exports=async(page,out)=>{
  const rec=[];
  const report=()=>fs.writeFileSync(path.join(out,'light.json'),JSON.stringify(rec,null,2));
  const write=(id,{png,...result})=>{
    fs.writeFileSync(path.join(out,id+'.png'),Buffer.from(png,'base64'));
    rec.push({id,...result});report();console.log(id,JSON.stringify(result));return result;
  };
  const boot=await page.evaluate(()=>{
    const {f,D,paint,tick,check,begin}=window.hk,F=PP.FORT;
    const lamp=F.nightLamp,r=F.ROOMS[lamp.room],w=F.switches()[lamp.room];
    check(w.round&&r.id==='bedroom','卧室开关丢失');
    const read=()=>[lamp.id,F.SW_PK+lamp.room].map(id=>D.hotFromId(id));
    const get=()=>{
      const hot=read(),lit=hot.map(h=>h.label.includes('关卧室灯'));
      check(hot.every(h=>h.k==='switch'&&h.i===lamp.room)&&hot[0].bedside&&
        hot[1].label.includes(lit[0]?'关灯':'开灯'),'灯和墙面提示不一致 '+JSON.stringify(hot));
      return {on:lit[0],actions:hot.map(h=>h.label)};
    };
    begin(166,false);
    const ref=get(),z=F.Z[r.lv];
    const sweep=(x,y,Z,side)=>{
      const h=read()[+!side];
      Object.assign(f.q,{u:x,v:y,z:Z,lv:r.lv});
      return D.fpRange(h);
    };
    const [x,y]=lamp.at;
    check(sweep(x-1.58,y+.861,z,true)&&sweep(x+1.64,y,z-12,true)&&sweep(r.c[0],r.c[1],z,true),'隔墙、隔层或超距可操作');
    window.lightTest={get,ref,look:side=>{
      const [x,y]=side?lamp.at:[w.u,w.v],height=side?z+3.126:w.z+4.33;
      const dx=r.c[0]-x,dy=r.c[1]-y,len=Math.hypot(dx,dy);
      const tries=[];
      for(const range of [2.01,2.35,1.72,2.88,3.21])for(const a of [0,.166,-.166,.31,-.31]){
        const dir=(side?0:Math.atan2(dy,dx))+a;
        const u=x+range*Math.cos(dir),v=y+range*Math.sin(dir);
        const q=D.surf(u,v,z+.858);
        if(!q||!Number.isFinite(q.z)||D.blocked(u,v,q.z)||Math.abs(q.z-z)>.45||!F.inRoom(r,u,v,-.12))continue;
        if(sweep(u,v,q.z,side))continue;
        Object.assign(f,{camZ:q.z,eyeH:6.55,yaw:Math.atan2(y-v,x-u),pitch:Math.atan2(height-z-6.55,range*2.45),
          safe:{...f.q},okUV:[u,v,q.z],_cam:null,_hero:null,vz:0,air:false,auto:null,aim:null});
        f.keys.clear();tick(.14);paint();
        for(let i=0;i<3;i++){
          const {eye}=D.cam(),dx=x-eye[0],dy=y-eye[1];
          f.yaw=Math.atan2(dy,dx);f.pitch=Math.atan2(height-eye[2]+[0,.092,-.138][i],Math.hypot(dx,dy)*2.45);
          f._cam=null;paint();
          const target=D.hot();
          if(target?.k==='switch'&&target.i===lamp.room&&Boolean(target.bedside)===side&&!D.fpRange(target))return;
          tries.push([u,v,target?.label]);
        }
      }
      throw Error('实际视线没瞄到 '+(side?'床头灯':'墙面拨片')+' '+JSON.stringify(tries.slice(0,6)));
    }};
    return {ref,x,y,z};
  });
  console.log('start',boot);
  const snapshot=async(id,aim,side,changed)=>write(id,await page.evaluate(({aim,side,changed})=>{
    const {D,f,tick,paint,copy,check}=window.hk,{look,get,ref}=window.lightTest;
    if(aim)look(side);
    tick(.87);paint();
    const h=D.hot(),s=get();
    check(h?.k==='switch'&&Boolean(h.bedside)===side,'瞄准过程中换了对象 '+h?.label);
    check(s.on===(changed?!ref.on:ref.on),'状态错误 '+JSON.stringify(s));
    return {...s,eye:D.camera().eye,hit:h.label,at:f.q,png:copy()};
  },{aim,side,changed}));
  for(let i=0;i<4;i++){
    const side=i===0||i===3;
    await snapshot('pre-'+i,true,side,i%2===1);
    await page.keyboard.press('e');
    await snapshot('post-'+i,false,side,i%2===0);
  }
  return {checks:rec.length,initial:boot.ref.on,final:rec.at(-1).on};
};
