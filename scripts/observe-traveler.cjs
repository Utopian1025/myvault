// 在独立浏览器里记录真实送显路径。只观察传入的角色、器具与批次，不替换相机、交互或动作解算。
'use strict';
module.exports=function observeTraveler(withPigment=false){
  const P=window.PP,A=P.PROTAGONIST;
  if(!A?.draw||!P.TRAVEL_KIT?.kit)throw Error('角色或器具模块尚未就绪');
  const probe=window.travelerProbe={last:null,frames:0},draw=A.draw;
  A.draw=function(m,p,a,eyes){
    const f=P.isle.fpState(),frame=a.frame;
    if(f?._hero!==a)return draw.apply(this,arguments);
    if(p!==f.p||!a.humanoid||p!==frame.p||p.d.species!==a.who)throw Error('当前物种与旅行者不一致');
    const submit=m.capturePet;
    const batches=[];
    if(submit)m.capturePet=function(t,pos,n,pk){
      const result=submit.apply(this,arguments);
      if(result)batches.push(t);
      return result;
    };
    const start=performance.now(),before=m.m.length;
    let ok;
    try{ok=draw.apply(this,arguments);}
    finally{m.capturePet=submit;}
    const ms=performance.now()-start;
    const n=m.m.length-before+batches.reduce((v,t)=>v+t.P.length/3,0);
    if(!ok||!n||!frame.mesh||!frame.face||!frame.fore.every(p=>p.every(Number.isFinite)))throw Error('旅行者缺少手臂或送显数据');
    if(batches.length&&(!batches.includes(frame.mesh.t)||batches.includes(frame.face.headMesh.t)===!!eyes))throw Error('第一和第三视角提交错误');
    const ps=a.intent,r=A.report(a),phase=ps.dur?+(ps.el/ps.dur).toFixed(4):0;
    const action=ps.carrying?'carry':f.swim?'swim':ps.action;
    let digest;
    if(withPigment){
      let hash=2166136261;
      for(const shell of [frame.mesh.t,frame.face.headMesh.t]){
        const {C,muscle,slots}=shell;
        for(let i=0;i<C.length;i+=3){
          if(muscle&&!/^(paw|finger|thumb)/.test(slots[muscle[i/3]]))continue;
          hash=Math.imul(hash^(255*C[i]|0)^(255*C[i+1]<<8)^(255*C[i+2]<<16),16777619);
        }
      }
      digest=(hash>>>0).toString(16);
    }
    probe.last={v:n,n,count:n,kind:ps.kind,action,phase,t:ps.t,frame:probe.frames++,ms:+ms.toFixed(3),
      id:p.d.id,sp:a.who,coat:p.d.custom?'custom':p.d.shiny?'shiny':p.d.coat,eyes:!!eyes,
      air:!!f.air,glide:!!f.glide,flight:a.flight||0,tip:r.tip||null,bob:a.bob||null,contact:a.contact,gear:r.gear.length,
      grip:r.grips,mouthGap:r.mouthGap,digest};
    return ok;
  };
  return true;
};
