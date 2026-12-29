// node scripts/test-paw-surface.cjs OUT all [--same=原版目录 | --pads=原版目录] [--bench] [--outdoors] [--seams]
// 同帧在实际提交的左右手上查几何、色阶、接触区、封边与时延。第一人称没有替代手。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {P,pet,make,step,pair,draw}=require('./inspect-traveler.cjs')();
const [out,spec='cat,marmot,monkey,hippo,chick,shark,albatross']=process.argv.slice(2).filter(x=>!x.startsWith('--'));
const match=process.argv.find(x=>x.startsWith('--same='))?.slice(7);
const loaded=process.argv.find(x=>x.startsWith('--pads='))?.slice(7);
assert(!(match&&loaded),'轮廓整帧和受力点对照分别运行');
const ids=spec==='all'?Object.keys(P.SPECIES):spec.split(',');
fs.mkdirSync(out,{recursive:true});
const report={n:ids.length,frames:0,pairs:0,vertices:0,anchors:0,isolated:0,closed:0,curve:{pieces:0,sag:0,reverse:0},styles:{},deltas:[],bench:{}};
const refs=(match||loaded)&&JSON.parse(fs.readFileSync(path.resolve(match||loaded,'paws.json'),'utf8'));
if(loaded)report.padTest={fronts:0,backs:0,frontMax:0,backMax:0};
const reference={},norm=(p,k)=>Math.hypot(p[k],p[k+1],p[k+2]);
const checked=new WeakSet();
function verify(t){
  if(checked.has(t))return;
  checked.add(t);
  // 所有掌、指三角形边各用两次且方向相反。法线和颜色即便连续，边上少一片仍会漏光。
  const group=t.slots.map(q=>/^(?:thumb|finger|paw)[LR]/.test(q)),open=new Map();
  // 三维贴图的专用坐标不能借给同材质的领子、衣袖或别的角色部件。
  if(t.handEdges)for(let j=0;j<t.muscle.length;j++){
    const m=t.linen[3*j+2],tag=m>35.1&&m<54.9;
    assert.equal(tag,group[t.muscle[j]],'掌纹越界 '+j);
    if(tag)report.isolated++;
  }
  for(let j=0;j<t.I.length;j+=3){
    const a=t.I[j],b=t.I[j+1],c=t.I[j+2];
    if(!group[t.muscle[a]])continue;
    assert.equal(t.muscle[a],t.muscle[b]);assert.equal(t.muscle[a],t.muscle[c]);
    for(const [x,y] of [[a,b],[b,c],[c,a]]){
      const key=x+y*65536,rev=y+x*65536;
      assert(!open.has(key),'同向重叠的面');
      if(open.has(rev))open.delete(rev);else open.set(key,true);
    }
  }
  assert.equal(open.size,0,'掌、指表皮敞开');report.closed++;
}
const sections=new WeakMap();
function fields(t){
  if(sections.has(t))return sections.get(t);
  const out={};
  for(let q=0;q<t.slots.length;q++){
    const name=t.slots[q];
    if(!/^(?:paw|thumb|finger)[LR]/.test(name))continue;
    const start=t.muscle.indexOf(q),stop=t.muscle.lastIndexOf(q)+1,I=[];
    for(let j=0;j<t.I.length;j+=3)if(t.muscle[t.I[j]]===q){
      for(let i=j;i<j+3;i++)I.push(t.I[i]-start);
    }
    out[name]={start:start*3,stop:stop*3,I:Uint16Array.from(I)};
  }
  sections.set(t,out);return out;
}
function seams(name,m){
  // 手掌和各趾各是闭合实体。直接用完整三角形网格逐对查趾和掌之间的嵌合；
  // 只查两套握点或截面圆心会漏掉转腕后出现的透光缝。
  const {gearCrossing}=require('./vessel-crossings.cjs'),group=fields(m.t);
  const table=report.seams||={n:0,open:0,first:[],min:Infinity};
  const piece=part=>{
    const {start,stop,I}=group[part];
    return {transform:{r:[1,0,0,0,1,0,0,0,1],k:1},at:[0,0,0],scale:1,shape:{P:m.P.subarray(start,stop),I,refit:true}};
  };
  for(const tag of ['L','R']){
    const palm=piece('paw'+tag);
    for(const part of ['thumb'+tag,'finger'+tag+0,'finger'+tag+1,'finger'+tag+2]){
      const cuts=gearCrossing(piece(part),palm);
      table.n++;table.min=Math.min(table.min,cuts.count);
      if(!cuts.count){
        if(table.first.length<36)table.first.push({name,part});
        table.open++;
      }
    }
  }
}
function photo(id,mode,a,dual){
  const f=a.frame,m=P.FOLK_BODY.clothPose(f),t=m.t;
  verify(t);
  if(dual){pair(a);report.pairs++;}
  const key=id+'-'+mode,s=f.rig.style.scale;
  if(process.argv.includes('--seams'))seams(key,m);
  let min=1e8,max=0,count=0;
  const points=[],backs=[];
  for(const tag of ['L','R'])for(const [name,n,k] of [['paw'+tag,16,8],['thumb'+tag,12,6],...Array.from({length:3},(_,i)=>['finger'+tag+i,10,6])]){
    const start=t.muscle.indexOf(t.slots.indexOf(name)),end=start+n*k;
    for(let i=start;i<end;i++){
      const j=i*3;
      const l=.24*t.C[j]+.64*t.C[j+1]+.12*t.C[j+2];
      assert(start>=0&&Number.isFinite(l)&&Number.isFinite(norm(m.P,j)));
      min=Math.min(l,min);max=Math.max(l,max);count++;report.vertices++;
      // 每圈实际承重面与指尖对应的两侧关键点。圆把和摊手方向相反，故两种都取。
      const ix=(i-start)%n;
      if(ix===Math.round(n/4)||ix===Math.round(n*.75)){
        // 先按关节和持物方向标明拇指非受力侧，不能用位移大小倒推受力点。
        const up=f.rig.holds?.[tag==='L'?0:1]?.up;
        backs.push(!!up&&name==='thumb'+tag&&ix===(tag==='L'?3:9));
        points.push(m.P[j],m.P[j+1],m.P[j+2]);
      }
    }
  }
  const rk=t.handEdges;
  if(rk)for(let j=0;j<rk.length;j+=4){
    const [i,p,q]=rk.subarray(j,j+3),x=m.P;
    const d=Math.hypot(...[0,1,2].map(k=>x[i+k]-(x[p+k]+x[q+k])*.5))/s;
    assert(Number.isFinite(d)&&d<.026,'趾尖弧度超限 '+key+' '+d);
    report.curve.pieces++;report.curve.sag=Math.max(d,report.curve.sag);
    const normDot=u=>m.N[i]*m.N[u]+m.N[i+1]*m.N[u+1]+m.N[i+2]*m.N[u+2];
    if(normDot(p)<-.001||normDot(q)<-.001)report.curve.reverse++;
    assert(Math.abs(norm(m.N,i)-1)<.002);
  }
  if(!report.styles[id])report.styles[id]={vertices:t.P.length/3,faces:t.M.length,count,min,max};
  report.anchors+=points.length/3;
  if(refs){
    const original=refs.reference[key];
    assert(original&&points.length===original.length,key+' 旧帧缺失');
    const d=Math.max(...points.map((x,j)=>Math.abs(x-original[j])));
    report.deltas.push({key,d});
    if(match)assert(d<.00002,key+' 原始双侧关键点变化 '+d);
    if(loaded){
      // 掌心、其他手指、拇指腹及未持柄时的拇指背保留原始阈值。
      // 持柄时外侧主动收形，位移不能超过半个指节，也不能靠放宽整只手阈值蒙混过关。
      const r=report.padTest;
      for(let i=0;i<backs.length;i++){
        const k=i*3,y=Math.hypot(points[k]-original[k],points[k+1]-original[k+1],points[k+2]-original[k+2]);
        if(backs[i]){
          r.backs++;r.backMax=Math.max(r.backMax,y/s);assert(y/s<.069,key+' 拇指背缩过半节 '+y/s);
        }else{
          r.fronts++;r.frontMax=Math.max(r.frontMax,y);assert(y<.00002,key+' 内侧或其他手指位移 '+y);
        }
      }
    }
  }
  reference[key]=points;report.frames++;
}
function atSeat(id,k,t=.816){
  const h={kind:'dine',meal:true,dish:'d_'+k,state:'bite',time:t,t:t+2,yaw:.714,pitch:-.353,contact:t>=.891};
  return make({p:pet(id),yaw:h.yaw,pitch:h.pitch,hearth:h},{t:t+2.64,dt:1/48});
}
if(!process.argv.includes('--bench-only'))for(const id of ids){
  const p=pet(id);
  for(const mode of ['idle','swim','water','fleece','rod','sip','art']){
    photo(id,mode,step(id,mode,1.139,.57,{p}).a,mode==='idle'||mode==='art');
  }
  // 外出和制饮与餐桌另计，方便分开对比不同版本的站姿与就座动作。
  if(!process.argv.includes('--outdoors'))for(const dish of ['grapejuice','onigiri','carrotsoup'])photo(id,dish,atSeat(id,dish),dish!=='onigiri');
  global.gc?.();
}
function timeOne(kind){
  const fp={p:pet('cat'),work:kind==='hand'?null:{verb:kind}},a={kind,dur:kind==='hand'?0:1};
  const elapsed=[];
  for(let i=0;i<300;i++){
    a.t=i/60;a.el=a.t%1;a.ph=i*.156;
    const before=performance.now();draw(make(fp,a),true,false);
    if(i>=60)elapsed.push(performance.now()-before);
  }
  elapsed.sort((a,b)=>a-b);
  return {mid:elapsed[120],p95:elapsed[228],max:elapsed[239]};
}
if(process.argv.includes('--bench')||process.argv.includes('--bench-only')){
  for(const k of ['hand','water','sow'])report.bench[k]=timeOne(k);
}
const maxDiff=report.deltas.reduce((a,b)=>a.d>b.d?a:b,{key:'',d:0});
fs.writeFileSync(path.join(out,'paws.json'),JSON.stringify({report,reference})+'\n');
console.log(JSON.stringify({...report,styles:Object.entries(report.styles).slice(0,2),deltas:maxDiff}));
if(report.seams)assert.equal(report.seams.open,0,'掌心与手指脱离');
