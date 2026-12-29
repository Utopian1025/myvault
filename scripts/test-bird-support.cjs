// node scripts/test-bird-support.cjs <out> [--air] [--observe]
// 在内存中复制本地绘图函数并在第一次描边前读取底稿。不能靠厚描边掩盖悬空的腿或离散羽尖。
'use strict';
const fs=require('node:fs'),path=require('node:path');
const out=path.resolve(process.argv[2]||'../Desktopia-evidence/B9/b112-valley/birds-support');
const observe=process.argv.includes('--observe'),source=fs.readFileSync(path.join(__dirname,'../renderer/js/sprites.js'),'utf8');
const entry='function outlineSel(b) {';
if(source.split(entry).length!==2)throw Error('需要重新核对描边位置');
const PP={G:{isle:false}},report={observe,poses:0,planes:0,blocked:0,byPose:{},examples:[]};
let pose='',tag='',seen=false;
const used=new Uint8Array(12000),todo=new Int32Array(12000);
function scan(b){
  const {w,d}=b,groups=[];
  if(d.length>todo.length)throw Error('底稿范围扩大');
  used.fill(0,0,d.length);
  for(let i=0;i<d.length;i++)if(d[i]&&!used[i]){
    const sample=i;
    let count=1;
    used[i]=1;todo[0]=i;
    for(let j=0;j<count;j++){
      const k=todo[j];
      for(let q=0;q<4;q++){
        const v=k+(q===0?-1:q===1?1:q===2?-w:w);
        if(d[v]&&!used[v]){used[v]=1;todo[count++]=v;}
      }
    }
    groups.push({count,x:sample%w-b.inset,y:(sample/w|0)-b.ty});
  }
  report.planes++;
  if(groups.length!==1){
    const rec=report.byPose[pose]||(report.byPose[pose]={count:0,worst:0,first:null});
    const second=groups.sort((a,b)=>b.count-a.count)[1];
    const sample={tag,grid:b.res?64:32,second};
    rec.count++;report.blocked++;
    if(!rec.first)rec.first=sample;
    if(second?.count>rec.worst){rec.worst=second.count;rec.sample=sample;}
    if(report.examples.length<10)report.examples.push(sample);
  }
}
function capture(b){if(!seen){seen=true;scan(b);scan(b.fine);}}
new Function('window','capture',source.replace(entry,entry+'capture(b);'))({PP},capture);
const air=process.argv.includes('--air');
if(air){
  const beasts=fs.readFileSync(path.join(__dirname,'../renderer/js/beasts.js'),'utf8');
  const cut=beasts.split('  // ---------- 物种资料 ----------');
  if(cut.length!==2)throw Error('需重新核对飞行动画入口');
  new Function('window',cut[0]+'})();')({PP});
}
const ids=air?['parrot','seagull','albatross','bat']:['chick','duck','penguin'];
for(const id of ids)for(const side of [-1,1])for(const [coat,pal] of Object.entries(PP.SPR.PAL[id])){
  const p={species:id,pal,coatKey:coat,miniDetail:true,eyes:'open',look:[side*.82,.09],facing:side};
  function check(kind,j,frame){
    pose=id+'-'+kind;tag=[id,coat,side,kind,j].join('/');
    seen=false;PP.SPR.drawPet({...p,t:12.6+j/30,...frame});
    if(!seen)throw Error('未测到底稿 '+tag);
    report.poses++;
  }
  if(air){
    for(let i=0;i<=64;i++){
      const t=i/64;
      if(id==='bat'){
        check('hang',i,{anim:'hang',hang:true});
        for(const run of [false,true]){
          const deskTravel={move:t,cycle:t,run,facing:side};
          check(run?'rush':'lift',i,{anim:run?'run':'walk',stepCycle:t,deskTravel});
          check(run?'tuck':'settle',i,{anim:'idle',t:35.65-.25*t,deskTravel});
          check(run?'flyFast':'fly',i,{anim:run?'run':'walk',stepCycle:t,deskTravel:{...deskTravel,move:1}});
        }
      }else{
        check('hop',i,{anim:t<.31?'jump':t<.62?'fall':'land',hopCycle:t});
        check('fan',i,{anim:'idle',flying:true,wingTime:t});
        check('dance',i,{anim:'dance'});
      }
      check('carry',i,{anim:'held',stretch:.23+.75*t,swing:(t-.5)*6});
      check('sleep',i,{anim:'sleep',eyes:'closed'});
    }
  }else for(const run of [false,true]){
    const anim=run?'run':'walk';
    for(let j=0;j<64;j++)check(anim,j,{anim,stepCycle:j/64});
    // 在互换、单脚承重或迈步的不同位置刹住。
    for(let j=0;j<8;j++)for(let i=1;i<8;i++)
      check('stop-'+anim,j+'-'+i,{t:1+i/7,anim:'idle',deskTravel:{cycle:j/8,move:i/8,run,facing:side}});
  }
  for(let j=0;j<=32;j++){
    check('look',j,{anim:'idle',greeting:{side,t:j/32},headX:side,headY:j<16?-1:1});
    check('wake',j,{anim:'stretch',stretchAt:j/32,fromNap:true});
  }
}
report.ok=report.blocked===0;
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,air?'feathers.json':'contact.json'),JSON.stringify(report,null,2));
const {poses,planes,blocked}=report;
console.log({poses,planes,blocked});
if(blocked&&!observe){console.error(report.examples[0]);process.exitCode=1;}
