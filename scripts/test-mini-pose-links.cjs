// 桌宠轮廓。截取实际描边前笔触与贴纸成图，在两个朝向、不同步幅和相位检查肢体连接。
// node scripts/test-mini-pose-links.cjs 证据目录 [物种,...] [--fine] [--coats]
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../renderer/js');
const out=process.argv[2],coats=process.argv.includes('--coats'),fine=process.argv.includes('--fine'),n=fine?48:16;
const window={PP:{G:{isle:false,save:{settings:{size:3,mode:'mini'}}}}},P=window.PP;
const mark='if(g.stepBird)groundFeet(b,p,g);';
for(const file of ['data','sprites','beasts']){
  let js=fs.readFileSync(path.join(root,file+'.js'),'utf8');
  if(file==='sprites'){
    assert.equal(js.split(mark).length,2);
    js=js.replace(mark,mark+'PP.scan(b,g,p);');
  }
  new Function('window',js)(window);
}
const {SPR}=P;
const ids=process.argv[3]&&!process.argv[3].startsWith('-')?process.argv[3].split(','):Object.keys(P.SPECIES);
const faults={},results={},seen=new Int32Array(128*128),q=new Int32Array(seen.length);
const report={ids,coats:0,frames:0,pixels:0,faults,results};
let turn=0,current,state,id,direction,t,key;
function fault(what,data){
  const label=id+'/'+state+'/'+what;
  let f=faults[label]||(faults[label]={count:0,samples:[]});
  f.count++;if(f.samples.length<3)f.samples.push([key,direction,Number(t.toFixed(4)),...data]);
}
// 在原尺寸做连通域检查。坐标按游戏内逻辑像素报告，避免把一倍稿与两倍稿误合并。
function shape(b,label,res,diagonal){
  const {w,h,d}=b;
  if(!w||!h||seen.length<d.length)throw Error('缓冲尺寸异常');
  const pass=++turn,parts=[];
  let left=w,right=0,top=h,bottom=0,total=0;
  for(let i=0;i<d.length;i++){
    if(!d[i]||seen[i]===pass)continue;
    seen[i]=pass;
    let r=0,end=1,sumX=0,sumY=0;
    q[0]=i;
    while(r<end){
      const a=q[r++],x=a%w,y=(a-x)/w;
      left=Math.min(left,x);right=Math.max(right,x);
      top=Math.min(top,y);bottom=Math.max(bottom,y);
      sumX+=x;sumY+=y;
      for(let deltaY=-1;deltaY<=1;deltaY++){
        const to=deltaY&&!diagonal?0:1;
        for(let deltaX=-to;deltaX<=to;deltaX++){
          if(x+deltaX<0||x+deltaX>=w)continue;
          const j=a+deltaY*w+deltaX;
          if(!d[j]||seen[j]===pass)continue;
          seen[j]=pass;q[end++]=j;
        }
      }
    }
    total+=end;
    parts.push([end,+(sumX/end/res-b.inset/res).toFixed(2),+(sumY/end/res-b.ty/res).toFixed(2)]);
  }
  if(!total)throw Error('空白画面 '+id);
  if(parts.length>1){
    parts.sort((a,b)=>b[0]-a[0]);fault(label,parts.slice(1,5));
  }
  if(label==='贴纸'){
    report.pixels+=total;
    if(!left||!top||right>=w-1||bottom>=h-1)fault('触边',[left,top,w-1-right,h-1-bottom]);
    const height=(bottom-top+1)/res;
    if(current.prev){
      const d=total>current.prev.px?total/current.prev.px-1:1-total/current.prev.px;
      current.delta=Math.max(current.delta,d);
      if(d>.35)fault('跳帧',[current.prev.px,total]);
    }
    current.prev={px:total,height};
    current.height=[Math.min(height,current.height[0]),Math.max(height,current.height[1])];
  }
}
P.scan=(b,g)=>{
  for(const field of ['bx','by','hx','hy'])if(!Number.isFinite(g[field]))throw Error(id+' '+field);
  for(const [draft,d]of [[b,1],[b.fine,2]])shape(draft,'墨稿'+d,d,true);
};
const states={
  greet:()=>({greeting:{t,side:direction,x:12.91,y:direction>0?22.45:18.46,high:direction===1?6:23},look:[direction*.86,direction*.49]}),
  wake:()=>({anim:'stretch',stretchAt:t,fromNap:true}),
  stretch:()=>({anim:'stretch',stretchAt:t,fromNap:false}),
  walk:()=>({anim:'walk',stepCycle:t}),run:()=>({anim:'run',stepCycle:t}),
  brake:()=>({deskTravel:{cycle:direction>0?.26:.788,move:1-t,run:true,facing:direction}}),
  gather:()=>({deskTravel:{cycle:direction>0?.46:.054,move:1-t,run:false,facing:direction}}),
};
for(id of ids){
  results[id]={};
  const palette=SPR.PAL[id];
  for(key of coats?[...Object.keys(palette),'custom']:Object.keys(palette).slice(0,1)){
    report.coats++;
    const pal=key==='custom'?SPR.customPal(id,{base:'#936449',stripe:'#4d3c43',belly:'#f9ddc5'}):palette[key];
    for(state of Object.keys(states)){
      current=results[id][state]||={height:[Infinity,0],delta:0};
      for(direction of [1,-1]){
        current.prev=null;
        for(let i=0;i<=n;i++){
          t=i/n;
          const b=SPR.drawPet({species:id,pal,custom:key==='custom',coatKey:key,facing:direction,eyes:'open',mouth:'w',look:[0,0],
            t:4.4+t,anim:'idle',miniDetail:true,...states[state]()});
          shape(b.fine,'贴纸',2,true);
          report.frames++;
        }
      }
      delete current.prev;
    }
  }
}
const failures=Object.keys(faults);
if(out){fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'links.json'),JSON.stringify(report,null,1));}
console.log(JSON.stringify({ids:ids.length,coats:report.coats,frames:report.frames,pixels:report.pixels,faults:failures.length,first:failures.slice(0,8)}));
if(failures.length)process.exitCode=1;
