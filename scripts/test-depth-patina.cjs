// node scripts/test-depth-patina.cjs OUT [hearth|meadow|links|lamps] [--source=改动前目录] [--baseline=改动前结果目录]
// 使用未裁剪的真实三角面。只量原始金属底色及面积，光照、雾、使用痕迹和木刻还须看同机位实景。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const out=process.argv[2],id=process.argv[3]||'hearth';
const arg=k=>process.argv.find(s=>s.startsWith('--'+k+'='))?.slice(k.length+3);
const {P,load}=require('./inspect-traveler.cjs')();
const source=arg('source'),reference=arg('baseline');
for(const key of ['fort_city','botany','depthEco','depthLand','depthRelief','depthLinks','depthAir',
  'depthUpland','depthBoughs','depthMap','depthCraft','depthCache','depthWind','depthMeadow','depthCanopy',
  'depthFen','depthGrotto','depthHearth','depthVortex','depthWildlife','depthWalk']){
  const file=source&&path.join(source,key+'.js');
  if(file&&fs.existsSync(file))new Function('window',fs.readFileSync(file,'utf8'))({PP:P});
  else load(key);
}
const {DEPTH_LAND:D,g3:{Mesh,MAT:M}}=P,{K}=D;
const res={id,source,triangles:0,metalArea:0,bright:0,brightCount:0,groups:{},colors:{},issues:[]};
const round=v=>Math.round(v*1e5)/1e5;
const problem=(type,...v)=>{if(res.issues.length<21)res.issues.push([type,...v]);};
const captures=[];
if(id==='hearth'){
  // 仅在验收环境给正式构建函数记首尾偏移。包括封火后不再冒烟的旧筒。
  const key='P.DEPTH_HEARTH={build,dyn';
  const code=P.geometryModules.depthHearth.toString();
  assert(code.includes(key));
  const marked=code.replace(key,`
    if(typeof stackFoot==='function'&&typeof skirts==='function'){
      const foot=stackFoot,layers=skirts;
      stackFoot=(m,L,p,r,crown,cold)=>{
        const from=m.p.length;
        foot(m,L,p,r,crown,cold);
        captures.push({name:'base',p,from,to:m.p.length,args:[r,crown,cold]});
      };
      skirts=(m,L,before,wells,...weather)=>{
        const from=m.p.length;
        layers(m,L,before,wells,...weather);
        captures.push({name:'rim',from,to:m.p.length,p:wells[0][0],args:wells});
      };
    }
    for(const [name,fn] of [['shaft',stack],['stone',ventStone]]){
      const wrap=(m,L,p,...args)=>{
        const from=m.p.length,result=fn(m,L,p,...args);
        captures.push({name,from,to:m.p.length,p,args});
        return result;
      };
      if(name==='shaft')stack=wrap;else ventStone=wrap;
    }
    P.DEPTH_HEARTH={build,dyn`);
  new Function('window','captures','('+marked+')()')({PP:P},captures);
}
function profile(entry,m,L){
  const caps=L.wallRibs.caps;
  const pillars=entry.towers=[],vents=entry.vents=[];
  const feet=entry.feet=[];
  let missing=0;
  for(const {name,from,to,p:[u,v,z],args} of captures){
    const ground=L.ground(u,v),shaft=name==='shaft';
    if(name==='rim'){
      const raw=entry.skirt={count:args.length,faces:(to-from)/9,base:0,track:Infinity,lim:0,elev:-Infinity,rooted:[]};
      const inside=new Set();
      for(let i=from;i<to;i+=3){
        const x=m.p[i],y=m.p[i+1],h=m.p[i+2],z=L.ground(x,y);
        if(z==null||L.water(x,y)!=null){problem('泉边覆土越岸',x,y);continue;}
        const d=args.map(([[a,b]])=>Math.hypot(a-x,b-y)),r=Math.min(...d);
        raw.track=Math.min(raw.track,L.clear(x,y));
        raw.lim=Math.max(raw.lim,r);raw.elev=Math.max(raw.elev,h-z);
        if(h<z-.021){raw.base++;inside.add(d.indexOf(r));}
      }
      raw.rooted=inside.size;
      if(raw.count!==21||raw.track<1.41||raw.elev>.187||raw.rooted!==raw.count)problem('泉边收口或通行余量',raw);
      continue;
    }
    if(name==='base'){
      const body=L.solids.find(q=>q.hearth&&Math.hypot(q.u-u,q.v-v)<.001);
      const base={u,v,apex:-Infinity,buried:0,span:0,r:body?.r,crown:args[1][2]};
      for(let i=from;i<to;i+=3){
        const x=m.p[i],y=m.p[i+1],h=m.p[i+2];
        base.span=Math.max(base.span,Math.hypot(x-u,y-v));
        base.apex=Math.max(base.apex,h);
        if(h<=(L.ground(x,y)??ground)-.01)base.buried++;
      }
      if(!body||base.span>base.r+.001||base.buried<8||Math.abs(base.apex-base.crown)>.001)
        problem('砖基未入土、悬空或比实体宽',base);
      feet.push(base);continue;
    }
    if(!shaft&&args[5]!==false)continue;
    const body=L.solids.find(p=>p.hearth&&Math.hypot(u-p.u,v-p.v)<.0001&&p.r<=1.15);
    const limits=[];
    for(let i=0;i<caps.length;i+=5)if(Math.hypot(caps[i]-u,caps[i+1]-v)<.001)
      limits.push(caps.slice(i+2,i+5));
    let reach=0,high=-Infinity,low=Infinity,n=0,out=0;
    for(let i=from;i<to;i+=3){
      const x=m.p[i],y=m.p[i+1],h=m.p[i+2];
      const d=Math.hypot(x-u,y-v);
      high=Math.max(high,h);low=Math.min(low,h);
      reach=Math.max(reach,d);
      if(shaft&&!limits.some(([a,b,r])=>d<=r+.001&&a-.001<=h&&h<=b+.001))out++;
      if(!shaft&&h<=(L.ground(x,y)??ground)+.001)n++;
    }
    const row={u,v,low,high,reach,limits:limits.length,out,ground,bodyZ:body&&body.z+body.h};
    if(shaft){
      pillars.push({...row,old:!!args[2]});
      missing+=out;
      if(!source&&out)problem('筒身伸出肩镜约束',u,v,out);
      if(!source&&body&&body.z+body.h<high-.002)problem('露烟囱',u,v,high,body.z+body.h);
    }else{
      vents.push({...row,root:n});
      if(!source&&(n<6||!body||body.z+body.h<high-.003))problem('孔壁悬空或冒出',u,v,n,high,body?.h);
    }
  }
  assert(pillars.length>=10&&vents.length>=4,'未测到完整场景');
  if(!source){
    assert.equal(pillars.length,11);assert.equal(vents.length,18);
    assert.equal(feet.length,3);assert.equal(entry.skirt.count,21);
  }
  entry.cameraOverhang=missing;
}
function sample(key,m,L){
  assert(m.m.length&&m.m.length*3===m.p.length&&m.p.length===m.c.length);
  const entry=res.groups[key]={triangles:m.m.length/3,metal:0,metalArea:0,bright:0,brightCount:0,glass:0,lights:0,lampUV:0};
  res.triangles+=entry.triangles;
  if(L){
    assert(entry.triangles<=313000,id+' 模型总量');
    entry.markers=L.marks.length;entry.solids=L.solids.length;
    if(id==='hearth')profile(entry,m,L);
  }
  for(let i=0;i<m.m.length;i+=3){
    const mat=m.m[i]%32,k=i*3,p=m.p,c=m.c;
    if(mat===M.glass)entry.glass++;
    if(mat===M.glow)entry.lights++;
    if(m.w[i]>=0xe00000&&m.w[i]<0x1000000)entry.lampUV++;
    if(mat!==M.metal)continue;
    const a=p[k+3]-p[k],b=p[k+4]-p[k+1],z=(p[k+5]-p[k+2])/K;
    const x=p[k+6]-p[k],y=p[k+7]-p[k+1],w=(p[k+8]-p[k+2])/K;
    const area=Math.hypot(b*w-z*y,z*x-a*w,a*y-b*x)/2;
    const r=(c[k]+c[k+3]+c[k+6])/3,g=(c[k+1]+c[k+4]+c[k+7])/3,t=(c[k+2]+c[k+5]+c[k+8])/3;
    if(!Number.isFinite(area+r+g+t))problem('数据无效',key,i);
    entry.metal++;entry.metalArea+=area;
    // 明亮、偏黄的铜金近似值。排除低亮铁件和过红陶土，不按名称或三角形数量分类。
    if(r>.602&&g>.409&&r-g>.082&&g-t>.111&&g-t>.39*(r-t)){
      const hex='#'+[r,g,t].map(q=>Math.round(q*255).toString(16).padStart(2,'0')).join('');
      const rec=res.colors[hex]||={n:0,s:0,x:[key,i/3,...p.slice(k,k+3).map(round)]};
      rec.n++;rec.s+=area;
      entry.brightCount++;entry.bright+=area;
    }
  }
  for(const k of ['metalArea','bright','brightCount'])res[k]+=entry[k];
}
if(id==='lamps'){
  for(const n of D.order){
    const L=D.level(n),m=new Mesh();
    P.DEPTH_ART.trail(m,{...L,solids:[],banks:[],wallRibs:{caps:[],points:[],row:12}});
    sample(L.id,m);
  }
}else if(id==='links'){
  for(let i=0;i<4;i++){
    const m=new Mesh();
    P.DEPTH_LINKS.build(m,i);
    sample(i+'-station',m);
    for(const f of [.13,.629]){
      const cart=new Mesh();
      P.DEPTH_LINKS.carriage(cart,i,f,true,12.111);
      sample(i+'-ride-'+f,cart);
    }
  }
}else{
  const L=D.level(id);
  sample(L.id,P.DEPTH_CACHE.assemble(P,L.index).m,L);
}
res.leaders=Object.entries(res.colors).sort((a,b)=>b[1].s-a[1].s).slice(0,16);
delete res.colors;
const name=id+'.json';
if(reference){
  const old=JSON.parse(fs.readFileSync(path.join(reference,name)));
  for(const [key,x] of Object.entries(res.groups)){
    const prev=old.groups[key];
    for(const field of ['lights','glass','lampUV','markers','solids',...(id==='hearth'?[]:['triangles'])])
      if(prev[field]!==x[field])problem('覆盖变化',key,field,prev[field],x[field]);
    if(x.bright>prev.bright+.0001)problem('亮色面积增加',key,prev.bright,x.bright);
  }
  if(old.bright>.15&&res.bright>old.bright*.25)problem('整组亮色面积未降',old.bright,res.bright);
  res.old=old.bright;
}
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,name),JSON.stringify(res,null,2));
console.log(id,res.triangles,round(res.metalArea),res.brightCount,round(res.bright),res.groups.hearth?.towers?.length||0);
assert(!res.issues.length,JSON.stringify(res.issues));
