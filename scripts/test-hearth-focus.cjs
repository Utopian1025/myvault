// node scripts/test-hearth-focus.cjs <证据目录>
// 从城堡的实际窗座和餐椅出发。餐点除验证两次送显外，逐点测量器具原网格到嘴唇的最短距离。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const out=process.argv[2];if(!out)throw Error('需要输出路径');
fs.mkdirSync(out,{recursive:true});
const F=require("./inspect-traveler.cjs")(),{P,pet,make,draw,pair,project}=F;
const C=require('./isolated-castle.cjs')(),S=C.P.FORT;C.econ.bag={d_carrotsoup:7};P.econ.E=()=>C.econ;
P.CIV={st:()=>({water:1,reserve:2})}; // 隔离世界供水充足，走正常注水入口
function probe(id,number=143,dish='d_carrotsoup',tm=.674,view=[.0,-.312],status){
 const pr=structuredClone(S.FIX.find(q=>q.id===number));if(pr?.spot){
   pr.spot.z=S.Z[pr.lv]+pr.spot.dz;
   pr.spot.yaw+=pr.F?.rot||0;
 }
 if(!pr)throw Error('prop '+number);
 const p=typeof id==='string'?pet(id):id;p.action='fp';p.d.id='sample';p.n={hunger:1,energy:36,fun:41,thirst:7};P.G.pets=[p];
 const pt=pr.chairs?.[0]||pr.spot||{u:pr.at[0],v:pr.at[1]};
 const fp={p,q:{u:pt.u,v:pt.v-.091,z:S.Z[pr.lv],lv:pr.lv},yaw:view[0],pitch:view[1],keys:new Set()};
 P.HEARTH.start(fp,{k:'prop',pr},{yaw:fp.yaw,pitch:fp.pitch,eye:[13,12,7]});
 const h=fp.hearth;if(!h)throw Error('missing action '+number);
 h.time=tm;h.t=1.61+tm;
 if(h.meal){h.dish=dish;h.state=status||(tm>0?'bite':'plate');h.contact=tm>=.891;}
 if(h.kind==='drink'){h.state=status||'pour';h.liquid=.52;}
 const a=make(fp,{t:1.417+tm},{snap:true}),f=a.frame;
 return {a,f,h,p,fp,pr};
}

const stats={species:0,frames:0,paired:0,meals:0,panes:0,tea:0,worst:{},issues:[]},K=2.83/1.155;
const metric=(name,value,k,max=true)=>{
 const a=stats.worst[name];
 if(!a||(max?value>a[0]:value<a[0]))stats.worst[name]=[value,k];
};
const need=(ok,...args)=>{if(!ok)stats.issues.push(args);};
function gap(model,tip){
 const {at,transform:T,shape,scale}=model,{r,k}=T,V=shape.P;
 let d=Infinity;
 for(let i=0;i<V.length;i+=3){
   const x=V[i]*(T.sx??1),y=V[i+1],z=V[i+2]*(T.sz??1);
   const u=at[0]-tip[0]+k*scale*(r[2]*x+r[5]*y+r[8]*z);
   const v=at[1]-tip[1]+k*scale*(r[0]*x+r[3]*y+r[6]*z);
   const w=at[2]-tip[2]+k*scale*(r[1]*x+r[4]*y+r[7]*z);
   d=Math.min(d,u*u+v*v+w*w);
 }
 return Math.sqrt(d);
}
function screen(a,model){
 return project(a,P.EQUIPMENT.world(a.frame,model.at),1040,602,1.063);
}
for(const sp of Object.keys(P.SPECIES)){
 const p=pet(sp);
 stats.species++;
 for(const meal of ['d_carrotsoup','d_milkbread','d_lavendertea'])for(const t of [.018,.366,.686,.89,.891,1.241,1.438]){
   const {a,f,h}=probe(p,143,meal,t),id=[sp,meal,t].join('/'),s=f.rig.style.scale;
   if(t===.89){pair(a);stats.paired++;}
   assert(h.meal&&h.seat&&h.chair&&a.objects.length,id);
   stats.frames++;stats.meals++;
   const plate=a.objects[0],scr=screen(a,plate);
   metric('dishCenter',Math.abs(scr.v-.5),id);
   if(t<.68||t>1.22)need(scr.seen&&scr.v>.21&&scr.v<.795,id,'餐点未入画',scr);
   const hold=Math.max(...a.contact);
   metric('grip',hold,id);
   need(hold<.004,id,'握点脱离',hold);
   if(t===.89||t===.891){
     const shown=plate.key==='beaker'?plate:a.objects.find(q=>q.key==='spoon')||
       a.objects.filter(q=>q.key==='piecemilkbread').at(-1);
     if(t===.89||shown.key!=='piecemilkbread'){
       const d=gap(shown,f.mouth)/s;
       metric('touch-'+shown.key,d,id);
       need(d<.124,id,'实际网格没有触及嘴边',d);
     }
     metric('anchor',a.toMouth/s,id);
     need(a.toMouth<.067*s,id,'口鼻和入口点不合',a.toMouth);
   }
 }
 for(const room of [110,112]){
   const {pr,f,a,h,fp}=probe(p,room);
   assert(h.window&&a.gaze&&h.chair,sp+' 窗座');
   const yaw=pr.spot.yaw-Math.PI/2,id=sp+'/'+room;
   const side=-(a.eyeWorld[0]-pr.spot.u)*Math.sin(yaw)+(a.eyeWorld[1]-pr.spot.v)*Math.cos(yaw);
   const center=-(f.origin[0]-pr.spot.u)*Math.sin(yaw)+(f.origin[1]-pr.spot.v)*Math.cos(yaw);
   metric('postDistance',Math.abs(side),id,false);
   need(Math.abs(a.gaze.yaw-yaw)<.001,id,'视线朝向错误',yaw,a.gaze.yaw);
   need(Math.abs(side)>.205&&Math.abs(side)<.685,id,'窗柱或花架遮住视线',side);
   need(Math.abs(side-center)<.155&&Math.abs(center)<.716,id,'身体没坐在窗边',center,side);
   fp.yaw+=.394;fp.pitch+=.214;
   const b=make(fp,{t:2.15},{snap:true});
   need(Math.abs(b.gaze.yaw-a.gaze.yaw-.394)<.003&&Math.abs(b.gaze.pitch-a.gaze.pitch-.214)<.003,id,'不能自由看窗外');
   stats.frames+=2;stats.panes++;
 }
 const {a,h}=probe(p,114,null,.934);
 const glass=screen(a,a.objects[0]);assert(h.kind==='drink'&&h.state==='pour');
 metric('teacupCenter',Math.abs(glass.v-.5),sp);
 need(glass.seen&&glass.v>.271&&glass.v<.824,sp,'茶杯不在画面内',glass);
 stats.tea++;stats.frames++;
}
fs.writeFileSync(path.join(out,'focus.json'),JSON.stringify(stats,null,2));
console.log(JSON.stringify({...stats,issues:stats.issues.slice(0,3),errors:stats.issues.length}));
assert.equal(stats.species,45);assert.equal(stats.issues.length,0);
