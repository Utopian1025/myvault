// node scripts/test-fauna-portraits.cjs <目录> [地点,地点...]
// 保留自然光、地形与在场居民的实际姿势，只把玩家移到同一高度带拍摄。步行选中另见 test-resident-atlas。
const path=require('node:path'),fs=require('node:fs');
const {runPlaytest}=require('./playtest-browser.cjs');
const out=process.argv[2],names=process.argv[3]?.split(',');
if(!out)throw Error('缺少输出目录');
fs.mkdirSync(out,{recursive:true});
const opts={viewport:{width:1140,height:738},nativeGPU:process.env.DESKTOPIA_GPU==='1',async setup(page){
  page.setDefaultTimeout(120000);
  await page.addInitScript(()=>{
    window.requestAnimationFrame=()=>0;
    let r=91517;
    Math.random=()=>(r=(Math.imul(1664525,r)+1013904223)>>>0)/4294967296;
  });
}};
runPlaytest(async page=>{
  const list=await page.evaluate(()=>{
    const env=PP.env.get();
    PP.season=()=>'summer';PP.env.get=()=>({...env,time:{...env.time,phase:'day'},fx:{}});
    Object.assign(PP.G.save.settings,{fpHands:true,fpMouse:false,fpFull:true,fpKeysHide:true,fpDist:0,fpQ:'fine',pet3d:true,islePix:false});
    PP.setView('isle');PP.isle.sync();PP.isle.fpStart();
    const put=PP.PET3DM.put;
    window.wildSeen=new Map();
    PP.PET3DM.put=function(m,p,u,v,z,yaw,height){
      if(p.wild&&m.pick>=7200&&m.pick<7300)window.wildSeen.set(m.pick,{u,v,z,yaw,height,anim:p.anim,species:p.d.species});
      return put.apply(this,arguments);
    };
    return PP.DEST.LIST;
  });
  const rows=[];
  for(const id of names||list){
    const group=await page.evaluate(async id=>{
      const I=PP.isle,D=I.fpDebug,G=PP.G;
      await PP.HORIZON.prepare(id).ready;I.travel(id);D.rebuild();D.nav();
      const c=document.createElement('canvas');c.width=G.W;c.height=G.H;
      const ctx=c.getContext('2d'),f=I.fpState();
      const draw=()=>{ctx.clearRect(0,0,c.width,c.height);f.last=performance.now();I.renderBack(ctx);I.renderFront(ctx);};
      Object.assign(f,{fade:0,under:false,swim:false,camD:0,auto:null,land:null,air:false,pose:null,bob:0});
      window.wildSeen.clear();
      draw();
      const captured=[];
      for(const a of PP.DEST.wildPositions(id)){
        const samples=[];
        for(const [idx,offset] of [.517,-1.326].entries()){
          const position=window.wildSeen.get(a.pk)||{...a,yaw:-.426,z:PP.DEST.surfZ(id,a.u,a.v)};
          const height=position.height;
          let selected;
          for(const turn of [offset,-offset,offset+.378,offset-.479,offset+1.8]){
            const angle=position.yaw+turn,back=Math.max(height*(a.species==='tiger'?idx?.858:.708:idx?.71:.656),1.387);
            const q={u:position.u+Math.cos(angle)*back,v:position.v+Math.sin(angle)*back};
            q.z=PP.DEST.surfZ(id,q.u,q.v);
            if(!Number.isFinite(q.z)||D.blocked(q.u,q.v,q.z)||Math.abs(q.z-position.z)>1.67)continue;
            selected={q,angle,back};break;
          }
          if(!selected)continue;
          const {q,angle,back}=selected;
          const low=height<3,eye=low?2:3.6;
          Object.assign(f.q,q);
          Object.assign(f,{yaw:angle+Math.PI,pitch:Math.atan2(position.z+height*.465-q.z-eye,2.45*back),
            camZ:q.z,eyeH:eye,pose:low?'lie':null,crouch:!low,aim:null,aimT:-Infinity,_cam:null,_camT:null});
          draw();
          if(f._herr)throw Error(id+' '+f._herr);
          const gl=PP.g3.canvas().getContext('webgl2');
          if(gl.isContextLost()||gl.getError())throw Error(id+' WebGL');
          samples.push({photo:c.toDataURL().split(',')[1],position:window.wildSeen.get(a.pk)||position,view:q,angle});
        }
        captured.push({id,pk:a.pk,species:a.species,coat:a.coat,samples});
      }
      return captured;
    },id);
    for(const item of group){
      for(const [j,s] of item.samples.entries()){
        s.file=item.id+'-'+item.pk+'-'+item.species+'-'+j+'.png';
        fs.writeFileSync(path.join(out,s.file),Buffer.from(s.photo,'base64'));
        delete s.photo;
      }
      rows.push(item);
    }
    console.error(id,group.length);
  }
  fs.writeFileSync(path.join(out,'portraits.json'),JSON.stringify(rows,null,2));
  return {worlds:names?.length||list.length,residents:rows.length,shots:rows.reduce((a,b)=>a+b.samples.length,0)};
},opts).catch(e=>{console.error(e);process.exitCode=1;});
