// node scripts/test-camel-steps.cjs <out>
// 原始骨点测试。直接调用生产绘制函数，记录小腿和脚垫每一笔的中心，检查接触与反折。
'use strict';
const path=require('node:path'),fs=require('node:fs');
const out=path.resolve(process.argv[2]||'../Desktopia-evidence/B9/b112-valley/camel-steps');
const src=name=>fs.readFileSync(path.join(__dirname,'../renderer/js/'+name+'.js'),'utf8');
const PP={G:{isle:false}};
new Function('window',src('sprites'))({PP});
const parts=src('beasts').split('  // ---------- 物种资料 ----------');
if(parts.length!==2)throw Error('核查物种注册入口');
new Function('window',parts[0]+' PP.steps={camelStride,camelStep,camelChew};})();')({PP});
const {camelStride,camelStep,camelChew}=PP.steps;
const report={samples:0,legs:0,stance:0,stops:0,maxSlip:0,minGap:99,minContact:4,worstFold:0,settledError:0,
  settledMasks:0,metrics:{},chew:0,blocked:0,first:{}};
function test(ok,key,frame){
  if(!ok){report.blocked++;report.first[key]??=frame;}
}
function trace(q,f,side,near){
  const strokes=[];
  // 收集正式椭圆路径。leg 最后一次着笔为脚垫。
  camelStep({setOn(){}},{},{ell:(_,x,y,w,h)=>strokes.push({x,y,w,h})},q,f,16+f*(q.sway-2),18.6+q.bob,side,near);
  const pad=strokes.pop(), root=strokes[0], ankle=strokes.at(-1);
  return {pad,root,ankle,strokes};
}
function inspect(q,f,side,near,tag){
  const {pad,root,ankle,strokes}=trace(q,f,side,near);
  report.legs++;
  const A=ankle.y-root.y,B=ankle.x-root.x;
  test(A>1&&Math.abs(ankle.x-pad.x)<.65&&Math.abs(ankle.y-pad.y)<.89,'脚踝',tag);
  for(let i=1;i<strokes.length;i++){
    const p=strokes[i],prev=strokes[i-1];
    const k=f*side*((p.x-root.x)-B*(p.y-root.y)/A);
    report.worstFold=Math.min(report.worstFold,k);
    test(p.y>prev.y&&k>=-1e-8,'膝折',tag);
    test(Math.hypot(p.x-prev.x,p.y-prev.y)<1.96,'小腿中断',tag);
  }
  return pad;
}
const N=720;
for(const run of [false,true])for(const f of [-1,1]){
  const tag=(run?'run':'walk')+'/'+f;
  const base={facing:f,run,move:1},anim=run?'run':'walk';
  const prev=new Map();
  let low=100,high=-100,headNear=100,headFar=-100;
  const phase0=camelStride({deskTravel:base},{walk:true,cycle:0,anim});
  test(camelStride({steady:true,deskTravel:base},{walk:true,anim})===null,'减弱动作',tag);
  for(let i=0;i<=N;i++){
    const u=i/N, q=camelStride({deskTravel:base},{walk:true,cycle:u,anim});
    let contact=0, fore=99,hind=-99;
    report.samples++;
    low=Math.min(low,q.bob); high=Math.max(high,q.bob);
    headNear=Math.min(headNear,q.lean);headFar=Math.max(headFar,q.lean);
    for(const side of [-1,1])for(const near of [false,true]){
      const leg=side+'/'+near,key=tag+'/'+i+'/'+leg;
      const pad=inspect(q,f,side,near,key);
      if(side===1)fore=Math.min(fore,f*pad.x-pad.w);
      else hind=Math.max(hind,f*pad.x+pad.w);
      const planted=Math.abs(pad.y-(near?29.45:28.45))<1e-9;
      const absolute=pad.x+f*q.span*u;
      if(planted){
        contact++;
        if(prev.has(leg)){
          report.stance++;
          const err=Math.abs(prev.get(leg)-absolute);
          report.maxSlip=Math.max(err,report.maxSlip);
          test(err<1e-7,'支撑点滑动',key);
        }
        prev.set(leg,absolute);
      }else prev.delete(leg);
      if(i===N){
        const a=trace(phase0,f,side,near).pad;
        test(Math.hypot(pad.x-a.x,pad.y-a.y)<1e-7,'周期接合',key);
      }
    }
    report.minGap=Math.min(report.minGap,fore-hind);
    test(fore-hind>1.04,'前后足重叠',tag+'/'+i);
    report.minContact=Math.min(report.minContact,contact);
    test(contact>=2,'离地',tag+'/'+i);
    if(i%12===0){
      for(const move of [.98,.81,.62,.4,.22,.05,0]){
        const end=camelStride({deskTravel:{...base,cycle:u,move}},{walk:false,rest:true});
        const idle=camelStride({},{walk:false,rest:true});
        report.stops++;
        for(const side of [-1,1])for(const near of [true,false]){
          const p=inspect(end,f,side,near,tag+'/'+i+'/'+move);
          if(!move){
            const a=trace(idle,f,side,near).pad;
            const err=Math.hypot(p.x-a.x,p.y-a.y);
            report.settledError=Math.max(report.settledError,err);
            test(err<1e-7,'停步末帧',tag+'/'+i);
          }
        }
      }
    }
  }
  report.metrics[tag]={bob:high-low,lean:headFar-headNear,span:phase0.span};
}
for(const [coat,pal] of Object.entries(PP.SPR.PAL.camel))for(const facing of [-1,1]){
  const stamp=deskTravel=>{
    const p={facing,miniDetail:true,anim:'idle',species:'camel',coatKey:coat,pal,t:4.66,deskTravel};
    const frame=PP.SPR.drawPet(p);
    return JSON.stringify(frame.d);
  };
  const base=stamp(null);
  if(!base?.length)throw Error('需要重新核对底稿结构');
  for(const run of [true,false])for(const cycle of [0,.15,.51,.9]){
    test(stamp({facing,run,move:0,cycle})===base,'末帧像素',coat+'/'+facing+'/'+cycle);
    report.settledMasks++;
  }
}
let prev=0,shut=0;
for(let i=0;i<=594;i++){
  const {shut:pull,open}=camelChew({specialStroke:i/594,mouth:'chew'});
  if(prev<.5&&open>=.5)report.chew++;
  prev=open;
  shut=Math.max(shut,pull);
}
test(report.chew===5&&shut>.98,'咀嚼节拍',report.chew);
test(camelChew({specialStroke:null,mouth:'chew'})===null,'其他吃饭',0);
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'steps.json'),JSON.stringify(report,null,2));
console.log(report);
if(report.blocked)process.exitCode=1;
