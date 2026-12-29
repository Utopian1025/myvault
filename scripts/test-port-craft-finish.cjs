// node scripts/test-port-craft-finish.cjs [目录]
// 生成真实住家和工艺的网格，包括嵌套的近景批次。使用同一人的三种器形、三道釉与三色绳来回换样。
// 拆出木面、托盘、工作架和坯件，量实际落点，检查口沿与铃口、绳端、纸幡的间距和吊盆叶片接地。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
require('node:os').setPriority(12);
let clock=0;
const ctx=vm.createContext({window:{},performance:{now:()=>clock},console,Date});
const P=require('./load-landscapes.cjs')(ctx),G=P.g3,M=G.MAT;
const read=f=>fs.readFileSync(path.resolve(__dirname,'../renderer/js',f+'.js'),'utf8');
vm.runInContext(read('coveHouses').replace('  PP.QUARTER={','  PP.buildDesk=workbench;PP.QUARTER={'),ctx);
vm.runInContext(read('coveRooms').replace('  P.WINDOWSILLS={','  P.benchQA={craft,finish,suspended};P.WINDOWSILLS={'),ctx);
const Q=P.QUARTER,A=P.benchQA,{hypot,abs,min,max}=Math;
const out=process.argv[2],issues=[],report={batches:[],pieces:[],plants:[],issues};
function check(ok,piece,why,v){if(!ok&&issues.length<35)issues.push({piece,why,v});}
function connectedAtTop(mesh,kind){
  // 下方贯穿钟体的舌绳和上方绕横梁的吊绳用同一种线。只取与最高端点相连的编织段。
  const pieces=[];
  const key=p=>p.slice(0,3).map(x=>Math.round(x*1e5)).join(',');
  let highest;
  for(let i=0;i<mesh.length;i+=3)if(mesh[i][3]===kind){
    const tri=mesh.slice(i,i+3);
    for(const p of tri)if(!highest||highest[2]<p[2])highest=p;
    pieces.push(tri);
  }
  assert(highest,'必须有绳');
  const connected=new Set([key(highest)]),out=[];
  let more=true;
  while(more){
    more=false;
    for(let j=pieces.length-1;j>=0;j--)if(pieces[j].some(p=>connected.has(key(p)))){
      const [tri]=pieces.splice(j,1);
      for(const p of tri){connected.add(key(p));out.push(p);}
      more=true;
    }
  }
  return out;
}
function root(s){
  const f=s.desk.f,o=f(0,0,0),u=f(1,0,0),v=f(0,1,0);
  return (x,y,z)=>[(x-o[0])*(u[0]-o[0])+(y-o[1])*(u[1]-o[1]),(x-o[0])*(v[0]-o[0])+(y-o[1])*(v[1]-o[1]),z-o[2]];
}
function slice(s,m,a=0,b=m.m.length){
  const inv=root(s),out=[];
  for(let i=a;i<b;i++){
    const k=i*3;
    out.push([...inv(m.p[k],m.p[k+1],m.p[k+2]),m.m[i]&31]);
  }
  return out;
}
function cap(mesh,x,y){
  let top=-1e4;
  for(let j=0;j<mesh.length;j+=3){
    const a=mesh[j],b=mesh[j+1],c=mesh[j+2],X=b[0]-a[0],Y=b[1]-a[1],U=c[0]-a[0],V=c[1]-a[1],
      D=X*V-Y*U;
    if(abs(D)<1e-11)continue;
    const dx=x-a[0],dy=y-a[1],u=(dx*V-dy*U)/D,v=(dy*X-dx*Y)/D;
    if(min(u,v,1-u-v)>-1e-6)top=max(top,a[2]*(1-u-v)+b[2]*u+c[2]*v);
  }
  return top;
}
const low=points=>points.reduce((a,b)=>a[2]<b[2]?a:b);
function gap(floor,ceiling){const [x,y,z]=low(ceiling);return z-cap(floor,x,y);}
function ranges(m){
  const parts={},detail=G.detail;
  G.detail=function(g,id,...args){
    const a=g.m.length,ok=detail.call(this,g,id,...args);
    if(g===m)parts[id]=[a,g.m.length];
    return ok;
  };
  return [parts,()=>{G.detail=detail;}];
}
const I=(x,y,z)=>[x,y,z];
for(const id of ['potter','glazier','ringer']){
  const s=Q.find(id),desk=new G.Mesh();P.buildDesk(desk,s);
  const table=slice(s,desk),top=cap(table,0,0),target=root(s)(...s.desk.target);
  check(top>2&&top<3,id,'桌面高度',top);
  for(let form=0;form<3;form++)for(let glaze=0;glaze<3;glaze++)for(let tie=0;tie<3;tie++){
    const stage={form,glaze,tie,preview:tie!==1},name=[id,form,glaze,tie].join('/'),m=new G.Mesh(),[slots,restore]=ranges(m);
    try{A.craft(m,s,form*.457+glaze*.193+tie*.085,stage);}finally{restore();}
    const points=slice(s,m);
    check(m.m.length>=600&&m.p.length===m.n.length&&m.p.length===m.c.length&&m.p.every(Number.isFinite)&&m.n.every(Number.isFinite)&&m.c.every(Number.isFinite),name,'有实际有效面');
    check(m.m.every(tag=>(tag>>5)===s.pk),name,'工件逐面归属',s.pk);
    check(abs(gap(table,points))<.003,name,'工具落桌',gap(table,points));
    const get=k=>{assert(slots[k],name+' 缺送绘 '+k);return slice(s,m,...slots[k]);};
    let machine,work,rest;
    if(id==='potter'){
      const body=new G.Mesh();
      P.WINDOWSILLS.bell(body,I,0,0,0,.834,form,'#874728','#b23b27',0,'raw');
      const cnt=body.m.length;
      machine=points.slice(0,-cnt);work=points.slice(-cnt);
      check(machine.length>900,name,'真实转盘',machine.length);
    }else{
      machine=get('port-bench-'+id);
      work=get(id==='glazier'?'port-glaze':'port-chime');
    }
    if(id==='ringer'){
      rest=low(work)[2]-top;
      check(rest>.064&&rest<.5,name,'纸幡下沿离案面',rest);
      const hook=work.filter(p=>p[3]===M.metal),rope=connectedAtTop(work,M.cloth);
      const high=part=>part.reduce((v,p)=>max(v,p[2]),-1e4);
      const onPin=high(hook)-low(rope)[2],onBeam=cap(machine,0,-.1)-high(rope);
      check(onPin>=0&&onPin<.18&&onBeam>=0&&onBeam<.18,name,'绳上收进梁身，下触铜眼',{onPin,onBeam});
      for(const sign of [-1,1]){
        const feet=machine.filter(p=>p[0]*sign>.63&&p[0]*sign<.802&&abs(p[1]+.1)<.475);
        check(feet.length&&abs(gap(table,feet))<.003,name,'落架 '+sign);
      }
    }else{
      rest=gap(machine,work);
      check(abs(rest)<.002,name,'铃口移出托盘',rest);
    }
    const targetGap=work.reduce((d,[x,y,h])=>min(d,hypot(x-target[0],y-target[1],(h-target[2])*1.155/2.83)),1e3);
    check(targetGap<.674,name,'瞄点距实物',targetGap);
    report.pieces.push({name,top,work:work.length/3,frame:machine.length/3,rest,targetGap});
  }
  const character={u:s.u,v:s.v,z:s.z};
  P.G={save:{econ:{metro:{windcraft:{form:2,glaze:1,tie:2}}}}};
  const m=new G.Mesh(),[slots,restore]=ranges(m);
  try{P.WINDOWSILLS.show(m,{player:character,t:3.721});}finally{restore();}
  const delivered=Object.entries(slots).filter(([k])=>k.includes('port-glaze')||k.includes('port-chime')||k.includes('cove-throw'));
  check(delivered.length&&delivered.some(([k,[i,j]])=>j>i&&m.m[i]>>5===s.pk),id,'实际显示工件',slots);
  report.batches.push({id,faces:m.m.length/3,slots});
}
// 检查下挂的三种成品与光源。真实敲击的钟体、绳、木舌、纸幡各绕不同的轴，不能拿钟壳位置替代整组。
report.chimes=[];report.street=[];
P.VILLAGE_BOOK={beat:()=>({at:0})};
{
  const a=Q.arch,K=2.83/1.155;
  const local=p=>[p[0]-a.u,p[1]-a.v,p[2]-a.z];
  for(const across of [false,true])for(let shape=0;shape<3;shape++){
    const group={form:shape,front:0,bottom:99,reach:0,hook:99,travel:0,samples:0};
    for(let j=0;j<=60;j++){
      const t=(j<=30?j/120:.25+(j-30)/25);
      clock=1000*t;
      const m=new G.Mesh(),[parts,restore]=ranges(m),label=(across?'street-':'gallery-')+shape+'-'+j;
      try{A.suspended(m,t+.571,{form:shape,glaze:1,tie:0},true,across);}finally{restore();}
      const key=across?'-street':'';
      const [wall0,wall1]=parts['chime-gallery'+key],[start,end]=parts['wind-shell'+key];
      assert(start>wall1&&end>start&&m.m.length>end,label+' 垂线、釉身、舌任一不可空');
      const p=m.p,point=i=>local([p[3*i],p[3*i+1],p[3*i+2]]);
      if(!group.samples){
        const lamps=[];
        for(let i=wall0;i<wall1;i++)if((m.m[i]&31)===M.glow)lamps.push(point(i));
        assert(lamps.length>8,label+' 实灯缺少火芯');
        const wick=local(a.light);
        for(let k=0;k<3;k++){
          const edge=lamps.map(q=>q[k]);
          assert(min(...edge)<=wick[k]&&max(...edge)>=wick[k],label+' 点光源不在灯芯里');
        }
      }
      const ferrule=[];let tip=0,lowZ=99,stemZ=99,rim=0,radius=0;
      for(let i=wall1;i<start;i++)stemZ=min(stemZ,point(i)[2]);
      for(let i=start;i<m.m.length;i++){
        const [x,y,z]=point(i);
        if(i>=end&&(m.m[i]&31)===M.metal)ferrule.push([x,y,z]);
        group.front=max(group.front,abs(y));
        group.bottom=min(group.bottom,z);
        group.reach=max(group.reach,abs(x));
        if(z<lowZ){lowZ=z;tip=x;}
        if(i<end){
          const r=hypot(x,y,(a.hook-z)/K);
          if(i===start)radius=r;
          rim=max(rim,r);
          const n=3*i;
          check(abs(hypot(m.n[n],m.n[n+1],m.n[n+2])-1)<.00003,label,'摆动釉面法线变形',n);
        }
      }
      // 挂点附近不能出现轴向空档，刚体的任意两处对轴距离也不随帧改变。
      // 倾斜后，外缘会高过中心。正射杆芯与四个外缘的实面，不能用最高顶点代替。
      const anchor=min(...[[0,0],[.019,0],[0,.019],[-.019,0],[0,-.019]].map(([x,y])=>cap(ferrule,x,y)));
      check(anchor>stemZ,label,'吊头脱开',{anchor,stemZ});
      group.hook=min(group.hook,anchor-stemZ);
      if(!j)Object.assign(group,{radius,rim,tip});
      check(abs(group.rim-rim)<.00003&&abs(group.radius-radius)<.00003,label,'釉身缩放',{radius,rim});
      group.travel=max(group.travel,abs(tip-group.tip));
      group.samples++;
    }
    check(group.bottom-3.151>.69&&group.reach<1.211&&group.front<.71&&group.travel>.41,'gallery-'+shape,'移动时过近或不动',group);
    if(across){
      const near=report.chimes[shape];
      for(const key of ['travel','tip','hook','bottom'])check(abs(group[key]-near[key])<.004,'street-'+shape,'远近摆动断开',key);
      check(abs(group.rim-near.rim)<.018,'street-'+shape,'钟沿大幅缩放',group.rim);
      report.street.push(group);
    }else report.chimes.push(group);
  }
}
for(const s of Q.homes){
  const m=new G.Mesh();A.finish(m,s);
  let longest=0,furthest=0,leaves=0,chart=0;
  for(let i=0;i<m.m.length;i+=3){
    if((m.m[i]&31)!==M.leaf)continue;
    leaves++;
    if(m.w[i]>=1048576&&m.w[i]<2097152)chart++;
    for(let k=0;k<3;k++){
      const j=3*(i+k),r=3*(i+(k+1)%3),p=m.p;
      longest=max(longest,hypot(p[j]-p[r],p[j+1]-p[r+1],(p[j+2]-p[r+2])*1.155/2.83));
      furthest=max(furthest,hypot(p[j]-s.cx,p[j+1]-s.cy));
    }
  }
  if(leaves){
    check(furthest<hypot(s.w,s.d)+1&&longest<1.5,s.id,'室内叶片跨过外墙',{longest,furthest});
    report.plants.push({id:s.id,leaves,chart,longest,furthest});
  }
}
assert.equal(report.pieces.length,81);
if(out){fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'finish.json'),JSON.stringify(report,(k,v)=>typeof v==='number'?+v.toFixed(6):v,2));}
const all=report.pieces.map(r=>r.rest);
console.log({pieces:report.pieces.length,peak:max(...report.batches.map(r=>r.faces)),plants:report.plants,low:min(...all),high:max(...all),issues:issues.length,examples:issues.slice(0,5)});
if(issues.length)process.exitCode=1;
