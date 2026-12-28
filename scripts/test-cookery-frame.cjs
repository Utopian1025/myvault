// node scripts/test-cookery-frame.cjs [输出目录] [all|cat,chick,…]
// 只读当前人物、厨具和岛屿相机。所有角度均由正式 fpCam 求得，测试仅投影和计量。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const F=require('./inspect-traveler.cjs')(),castle=require('./isolated-castle.cjs')();
const {P,pet,make}=F;P.FORT=castle.P.FORT;
F.load('cookery');F.load('cookery3d');
const C=P.COOKERY,{local}=P.EQUIPMENT,{sub}=P.FOLK_RIG.math;
const [out='',names='all']=process.argv.slice(2),species=names==='all'?Object.keys(P.SPECIES):names.split(',');
if(names==='all')assert.equal(species.length,45);
const source=fs.readFileSync(path.resolve(__dirname,'../renderer/js/island.js'),'utf8').replace(/\r\n/g,'\n');
function fn(name){
 const i=source.indexOf('  function '+name+'('),j=source.indexOf('\n  }',i);
 assert(i>=0&&j>i,'缺少正式方法 '+name);return source.slice(i,j+4);
}
const camAt=vm.runInNewContext(`(function(fp,L,PP,deg){
 const ZK3=2.83/1.155,U={clamp:(v,a,b)=>Math.max(a,Math.min(b,v))};
 const S=()=>PP.G.save.settings,fpDist=()=>0,fpFov=()=>deg*Math.PI/180,destId=()=>null;
 ${fn('cookEase')} ${fn('kitchenFrame')} ${fn('cookView')} ${fn('fpCam')} ${fn('fpCam1')}
 return fpCam();
})`,{Math});
const K=2.83/1.155,rad=Math.PI/180;
function camera(shot,vw,vh,deg=78){
 const {fp,a}=shot;
 fp._hero=a;a.lookInput=fp.pitch;fp.last=1000;fp.camD=0;fp._camT=fp._cam=null;
 const cam=camAt(fp,{vw,vh},P,deg);
 assert(cam.eye===a.eyeWorld&&cam.third===0&&cam.fov>=deg*rad-1e-8&&cam.fov<=110*rad+1e-8,'第一视角眼位或视野范围有误');
 return cam;
}
const recipe=C.recipe("carrotsoup");
function scene(p,k,n=0,opt={}){
 const at=C.station(p,"carrotsoup");
 const q={u:at.u,v:at.v,z:.25,lv:at.lv};
 const t=n,clock=(opt.t??(k==='unfold'?0:2.7))+t;
 const h={kind:'cook',at:[q.u,q.v,q.z],face:at.face,yaw:at.face,pitch:-.4,scale:at.scale,t:clock,time:t,recipe:opt.food||recipe,state:k,still:!!opt.still};
 h.tools=C.pose(h);
 p.action="fp";const fp={p,q,hearth:h,yaw:at.face,pitch:opt.pitch??-.4,keys:new Set()};
 const a=make(fp,{t:clock},{snap:true}),f=a.frame;
 const T=h.tools,style=f.rig.style;
 const rim=local(f,T.rim),dish=local(f,T.dish),tip=local(f,T.tip);
 return {a,f,T,h,fp,style,rim,dish,tip};
}

function points(shot){
 const {f,T,style}=shot,s=style.scale;
 const mesh=P.FOLK_BODY.clothPose(f),t=mesh.t;
 const labels=t.slots.map(n=>n.match(/^(paw|finger|thumb)([LR])/));
 const sets={l:[],r:[],L:[],R:[],left:[],right:[],rim:[]};
 for(let i=0;i<t.muscle.length;i++){
   const d=labels[t.muscle[i]];if(!d)continue;
   const q=sub([mesh.P[i*3],mesh.P[i*3+1],mesh.P[i*3+2]],f.eye);
   sets[d[2]].push(q);if(d[1]!=="paw")sets[d[2].toLowerCase()].push(q);
 }
 const l=local(f,T.left),r=local(f,T.right);
 sets.left.push(sub(l,f.eye));sets.right.push(sub(r,f.eye));
 for(let j=0;j<16;j++){const a=j*Math.PI/8;sets.rim.push(sub([shot.rim[0]+.657*Math.cos(a),shot.rim[1]+.657*Math.sin(a),shot.rim[2]],f.eye))}
 return sets;
}

// 用烘盖绘制函数提交的铜沿、把手和铰链实模核对上下界。其他器具不计入这组顶点。
const ovenDraw=vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../renderer/js/cookery3d.js'),'utf8')
 .replace('P.COOKERY.draw=draw;','return (m,h)=>hearthLid(tools(m,h.tools),h);'),{window:{PP:{g3:P.g3}}});
function lid(shot){
 const m=new P.g3.Mesh(),g=[];
 ovenDraw(m,shot.h);
 assert(m.p.length>1000);
 for(let i=0;i<m.p.length;i+=3)g.push(sub(local(shot.f,m.p.slice(i,i+3)),shot.f.eye));
 return g;
}
const views=[[240,240,50],[686,687,78],[602,388,78],[406,268,50],[1134,704,78],[1920,1036,78],
 [902,712,78],[1366,724,110],[600,800,78],[680,812,78],[705,744,78]];
const counts={poses:0,frames:0,hands:0,oldMiss:0,oldEdge:0,lids:0,dynamic:0,denseFrames:0,denseHands:0,narrowDense:0};
const widths={},peaks={},issues={};
function metric(k,v,where,max=Infinity){
 const row=peaks[k]??={lo:Infinity,hi:-Infinity};
 if(v<row.lo){row.lo=v;row.min=where;}
 if(v>row.hi){row.hi=v;row.max=where;}
 if(!Number.isFinite(v)||v>max){
  const err=issues[k]??={n:0,first:where,value:v,max};err.n++;
 }
}
function projection(yaw,pitch,aspect,fov){
 const c=Math.cos(yaw),s=Math.sin(yaw),a=Math.cos(pitch),b=Math.sin(pitch);
 const f=Math.tan(fov*.5),w=f*aspect;
 return points=>{
   let worst=0;
   for(let i=0;i<points.length;i++){
    const p=points[i],x=p[0],y=p[1],z=p[2],fw=c*x+s*y,D=a*fw+b*z;
    if(D<.01)return Infinity;
    worst=Math.max(worst,Math.abs(c*y-s*x)/(D*w),Math.abs(a*z-b*fw)/(D*f));
   }
   return worst;
 };
}
// 9:16 超窄全屏单列。测出每一个实际越界点，保留原有 11 组窗口的硬断言。
const portrait={frames:0,hands:0,rimOut:0,lidOut:0,gripOut:0,palmOut:0,fingersOut:0,peak:0,peakGrip:0};
const outside=[];
function edge16(shot,all,bg,where){
 const {f,T}=shot,cam=camera(shot,450,800);
 const project=projection(cam.yaw-f.yaw,cam.pitch,9/16,cam.fov);
 const bowl=project(all.rim),lid=bg?project(bg):0;
 portrait.frames++;
 portrait.rimOut+=Number(bowl>1);portrait.lidOut+=Number(lid>1);
 const out={at:where};
 if(bowl>1)out.rim=bowl;
 if(lid>1)out.lid=lid;
 for(const side of ['l','r'])if(T[side]===1){
   const grip=project(all[side==='l'?'left':'right']),palm=project(all[side.toUpperCase()]),fingers=project(all[side]);
   portrait.hands++;portrait.peak=Math.max(portrait.peak,palm);
   portrait.peakGrip=Math.max(portrait.peakGrip,grip);
   portrait.gripOut+=Number(grip>1);portrait.palmOut+=Number(palm>1);portrait.fingersOut+=Number(fingers>1);
   if(palm>1||grip>1)out[side]={grip,palm,fingers};
 }
 if(out.l||out.r||out.rim||out.lid)outside.push(out);
}
function inspect(shot){
 const {f,h,T}=shot,mark=f.p.d.species+'/'+h.state+'@'+h.time.toFixed(3)+(h.still?'*':'');
 const all=points(shot);
 const bg=h.state==='oven'?lid(shot):null;
 edge16(shot,all,bg,mark);
 const aim=sub(local(f,T.look),f.eye);
 counts.poses++;
 const old=projection(Math.atan2(aim[1],aim[0]),Math.atan2(aim[2],Math.hypot(aim[0],aim[1])),1,78*rad);
 for(const [side,tag]of [['l','left'],['r','right']])if(T[side]===1){
   counts.oldMiss+=Number(old(all[tag])>1);counts.oldEdge+=Number(old(all[side.toUpperCase()])>1);
 }
 for(const [width,height,deg]of views){
  const view=width+'x'+height,cam=camera(shot,width,height,deg);
  const proj=projection(cam.yaw-f.yaw,cam.pitch,width/height,cam.fov);
  const small=width/height<.95,key=small?'portrait':'other',tag=mark+' '+view;
  counts.frames++;
  const row=widths[view]??={lo:110,hi:0,hands:0,crop:0,fingers:0};
  row.hi=Math.max(row.hi,cam.fov/rad);row.lo=Math.min(row.lo,cam.fov/rad);
  metric(key+'.rim',proj(all.rim),tag,1);
  if(bg){counts.lids++;metric(key+'.cover',proj(bg),tag,1);}
  for(const [side,name]of [['l','left'],['r','right']]){
   const grip=T[side];
   if(grip<1)continue;
   const palm=proj(all[side.toUpperCase()]),fingers=proj(all[side]),center=proj(all[name]);
   metric(key+'.grip',center,tag+side,.965);
   metric(key+'.palm',palm,tag+side,1);
   metric(key+'.fingers',fingers,tag+side,1);
   row.hands++;counts.hands++;
   if(palm>1)row.crop++;
   if(fingers>1)row.fingers++;
  }
 }
}
const phases={
 unfold:[.806],prep:[.1,1.4],
 pour:[.21,.33,.46,.52,.66,.79,.89,1,1.08,1.12,1.16,1.24,1.32,1.4,1.54,1.7],
 tend:[.6,1.35],stir:[.22,.38,.52,.66,.8,.95,1.07,1.21,1.32,1.432,1.55,1.583,1.61,1.66,1.74,1.775,1.82,1.88,1.955,2.012,2.126,2.198],
 oven:[.006,.135,.27,.368,.49,.61,.716,1.13,1.521,2.147,2.357,2.643,2.695],
 serve:[.25,1.52],plate:[.15,.46,.62,.87,1.1],finish:[.14,.31,.326]
};
const bread=C.recipe('milkbread');
for(const sp of species){
 const p=pet(sp);
 for(const [m,ts]of Object.entries(phases))for(const t of ts){
   const food=m==='oven'?bread:recipe;
   inspect(scene(p,m,t,{food}));
   if(m==='stir'||m==='plate'||m==='pour'||m==='finish')inspect(scene(p,m,t,{food:bread,still:true,t:1.014}));
 }
}

// 加密手腕最靠近画面边界的倒料与搁碟动作，保留自然呼吸的时差。
function dishEdge(p){
 for(let j=0;j<47;j++){
   const t=.535+.018*j,shot=scene(p,'pour',t,{food:j%2?bread:recipe,still:j%3===0,t:(j*.316)%5});
   const all=points(shot),{f,T}=shot;
   const cam=camera(shot,600,800),proj=projection(cam.yaw-f.yaw,cam.pitch,.75,cam.fov);
   const where=p.d.species+'/'+t.toFixed(3);
   const slim=camera(shot,450,800),slimProj=projection(slim.yaw-f.yaw,slim.pitch,9/16,slim.fov);
   metric('slim.rim',slimProj(all.rim),where,1);
   metric('edge.rim',proj(all.rim),where,1);
   for(const side of ['l','r'])if(T[side]===1){
     metric('edge.grip',proj(all[side==='l'?'left':'right']),where+side,.965);
     metric('edge.palm',proj(all[side.toUpperCase()]),where+side,1);
     const k=side==='l'?'left':'right';
     const tip=slimProj(all[k]),palm=slimProj(all[side.toUpperCase()]),finger=slimProj(all[side]);
     metric('slim.grip',tip,where+side,1);
     if(palm>1||tip>1)outside.push({at:'dense/'+where,side,grip:tip,palm,fingers:finger});
     counts.narrowDense++;counts.denseHands++;
   }
   counts.denseFrames++;
 }
}
for(const sp of species)dishEdge(pet(sp));

// 物件离手时镜头也要自然松开，过渡帧不能跟着手伸缩突然抽动。
const movement=['unfold','prep','pour','tend','stir','oven','serve','plate','finish'];
function travel(p,food,pitch,width,deg){
 const hz=30;
 let last;
 for(const k of movement){
   if(k==='oven'&&!food.oven)continue;
   if(pitch!==-.4&&k!=='unfold'&&k!=='finish')continue;
   if(k==='finish'&&pitch!==-.4)last=null;
   const span=C.duration[k]||.515,n=Math.round(span*hz);
   for(let j=0;j<n;j++){
     const t=span*j/n,shot=scene(p,k,t,{food,pitch});
     const next=camera(shot,Math.round(width*480),480,deg),dt=span/n;
     if(last){
       const turn=Math.atan2(Math.sin(next.yaw-last.yaw),Math.cos(next.yaw-last.yaw));
       const rate=Math.hypot(turn,next.pitch-last.pitch)/rad/dt;
       const id=p.d.species+'/'+k+'@'+t.toFixed(3)+' d'+deg+' '+width.toFixed(2)+' '+pitch;
       metric(pitch===-.4?'followTurn':'wideTurn',rate,id,pitch===-.4?151:266);
       metric('zoom',Math.abs(next.fov-last.fov)/rad/dt,id,95);
     }
     last=next;counts.dynamic++;
   }
 }
}
for(const sp of species.filter(id=>['cat','chick','polarbear','monkey','hippo','penguin','otter','gardeneel'].includes(id))){
 const p=pet(sp);
 travel(p,bread,-.4,1,78);travel(p,recipe,-.4,1.64,50);
 travel(p,bread,-.4,.75,78);travel(p,recipe,-.4,.91,78);
 travel(p,bread,-.4,9/16,78);
 travel(p,bread,1.286,1,50);travel(p,recipe,-1.383,1.64,110);
}
const report={counts,widths,peaks,issues,species,portrait};
console.log(JSON.stringify(portrait));
if(out){fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'outside-9x16.json'),JSON.stringify(outside)+'\n');fs.writeFileSync(path.join(out,'metrics.json'),JSON.stringify(report,null,2)+'\n');}
console.log(JSON.stringify(counts),JSON.stringify(widths));
for(const k in peaks)console.log(k,peaks[k].hi.toFixed(4),peaks[k].max);
for(const k in issues)console.error('FAIL',k,issues[k]);
assert.equal(portrait.rimOut+portrait.lidOut+portrait.gripOut,0,'9:16 全屏下锅、烘盖或握点被裁');
assert.equal(Object.keys(issues).length,0,'取景或镜头衔接有误');
