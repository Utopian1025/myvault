// node scripts/test-depth-hearth.cjs 输出目录 [--dense] [--shots] [--views=water-inside,fire,ash]
// 读取正式地形、材质、标号、工位和可见的碰撞体。定点渲染只说明机位画面，不能代替主线实走。
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
require('node:os').setPriority(16);
const args=process.argv.slice(2),out=args.find(a=>!a.startsWith('--')),dense=args.includes('--dense');
if(out)fs.mkdirSync(out,{recursive:true});
const save=a=>{if(out)fs.writeFileSync(path.join(out,'depth-hearth.json'),JSON.stringify(a,null,2));};
const {hypot,PI,sin,cos,min,max,abs}=Math;
async function shots(){
  assert(out,'需要输出目录');
  const {runPlaytest}=require('./playtest-browser.cjs');
  const wanted=args.find(a=>a.startsWith('--views='))?.slice(8).split(/[,\s]+/);
  const [width,height]=(args.find(a=>/^\d+x\d+$/.test(a))||'1024x672').split('x').map(Number);
  const result={width,height,shots:[]};
  return runPlaytest(async page=>{
    const info=await page.evaluate(async ({w,h})=>{
      const P=window.PP,G=P.g3,D=P.DEPTH_LAND,L=D.level('hearth'),W=P.DEPTH_HEARTH;
      if(!G.init()||!await G.fullWorld())throw Error('材质没有完成载入');
      const gl=G.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
      const m=new G.Mesh();P.DEPTH_ART.build(m,L);
      const base=m.p.length/9,data=W.build(m,L),mesh=G.upload(m),views={};
      const p=(u,v,z=0)=>[u,v,L.ground(u,v)+z],at=(b,a,z=0)=>[b[0]+a[0],b[1]+a[1],b[2]+z];
      const sight=(eye,target,fov=1.083,t=4.378,at,progress)=>({eye,target,fov,t,at,progress});
      const work=L.pins.filter(p=>p.kind==='work');
      for(const pin of work){
        const {at:i,u,v,z}=pin,name=['crust','fire','ash'][i],focus=[u,v,z+[2.69,2.47,1.57][i]];
        views[name]=sight(p(u-2.2,v,5.12),focus,.991,1.03);
        views[name+'-act']=sight(p(u-2.2,v,5.12),focus,.991,3.02,i,.527);
        views[name+'-side']=sight(p(u-4.76,v+.811,4.96),focus,1.086,3.247);
        views[name+'-path']=sight(p(u-9.714,v+3.111,5.142),[u,v,z+4.916],1.14,4.846);
      }
      for(const [j,r] of data.homes.entries()){
        const name=['water','market','fungus'][j];
        const pt=(x,y,z)=>p(r.p[0]-x*Math.sin(r.a)+y*Math.cos(r.a),r.p[1]+x*Math.cos(r.a)+y*Math.sin(r.a),z);
        views[name]=sight(pt(-1.03,-14.455,5.16),pt(.01,-2.451,6.5),1.027);
        views[name+'-porch']=sight(pt(1.83,-10.157,5.224),pt(.081,-2.534,6.22),1.22);
        views[name+'-door']=sight(at(r.porch,[0,0],5.321),pt(.049,.146,4.276),1.185);
        views[name+'-inside']=sight(at(r.gate,[0,0],5.213),pt(-.05,.868,3.994),1.323);
        views[name+'-craft']=sight(pt(-.09,-1.666,5.244),pt(-2.651,.237,3.792),1.083,3.295);
        views[name+'-room']=sight(pt(-.462,-.25,5.261),pt(2.897,1.17,3.517),1.181);
        views[name+'-exit']=sight(pt(.021,1.418,5.176),at(r.gate,[0,0],4.987),1.143);
      }
      for(const [j,r] of data.yards.entries()){
        const pt=(x,y,z)=>p(r.p[0]-x*Math.sin(r.a)+y*Math.cos(r.a),r.p[1]+x*Math.cos(r.a)+y*Math.sin(r.a),z);
        views['s'+j]=sight(pt(1.753,8.374,5.19),pt(.11,-.327,4.78),1.378);
        views['s'+j+'-work']=sight(pt(.176,1.589,5.19),pt(2.312,-.989,3.669),1.279);
      }
      for(const [j,a,x,y] of [[0,.674,0,0],[1,1.575,0,0],[2,2.543,0,0],[3,-.222,-5,4],[4,3.929,0,0],
        [5,.953,0,0],[6,-.171,-5,2],[7,.079,0,0],[8,2.395,0,0],[9,2.42,1,0],[10,-.814,-4,2],
        [11,-.78,0,0],[12,2.43,-4,1]]){
        const {u,v}=L.pins[j],eye=p(u+x,v+y,5.132);
        views['site'+j]=sight(eye,at(eye,[12*Math.cos(a),12*Math.sin(a)],-.712),1.076);
      }
      for(let i=1;i<L.main.length;i++){
        const a=L.main[i-1],b=L.main[i],eye=p(.67*a[0]+.33*b[0],.67*a[1]+.33*b[1],5.124);
        views['walk'+i]=sight(eye,p(b[0],b[1],5.057),1.23,3.772*i);
      }
      // 复用 test-depth-scenery 的 p1 / p5 / p9 原相机。单独渲染岩地和作坊，
      // 与完整水面、停用倒影两版对照，排查泉边蒸汽淡出前的硬边。
      for(const pin of L.pins.filter(q=>[1,5,9].includes(q.i))){
        const distance=s=>Math.hypot(s.a[0]-pin.u,s.a[1]-pin.v);
        const s=L.seg.reduce((a,b)=>distance(a)<distance(b)?a:b);
        const a=Math.atan2(s.dy,s.dx),d=5.37;
        const eye=p(pin.u-d*Math.cos(a),pin.v-d*Math.sin(a),5.18);
        views['p'+pin.i]=sight(eye,[pin.u,pin.v,eye[2]+d*D.K*Math.tan(-.21)],1.327,21.613);
      }
      P.worldTime.flush();
      const ambient=P.DEPTH_ECO?.read('hearth')||{};
      window.kilnView=name=>{
        const {eye,target,fov,t,at,progress}=views[name],d=new G.Mesh(),a=work[at];
        const player={u:eye[0],v:eye[1],z:L.ground(eye[0],eye[1])};
        if(player.z==null)throw Error('视角在岩外 '+name+' '+eye);
        const o={eye,t,eco:ambient,player,work:a?{...a,t:progress}:null};
        const stamp=performance.now();
        W.dyn(d,L,o);
        const gesture=performance.now()-stamp;
        const live=d.m.length?G.upload(d):null;
        const fp={eye,fov,third:0,yaw:Math.atan2(target[1]-eye[1],target[0]-eye[0]),
          pitch:Math.atan2(target[2]-eye[2],D.K*Math.hypot(target[0]-eye[0],target[1]-eye[1]))};
        const opts={fp,w,h,k:1,ox:0,oy:0,time:t,msaa:true,immersed:false,vox:false,fullMesh:false,preDepth:true,
          bulbs:[],center:eye,radius:50,contactShadows:true,lake:[0,0,0,-8000],
          lit:0,sun:[-.45,.315,.835],sunCol:[.932,.852,.719],sky:[.484,.529,.577],gnd:[.319,.306,.287]};
        P.DEPTH_LIGHT.apply(opts,L,player,ambient);
        const image=G.draw(live?[mesh,live]:[mesh],opts).toDataURL('image/jpeg',.96).split(',')[1];
        if(live)G.release(live);
        return {image,eye,target,fov,t,gesture,err:gl.getError(),faces:d.m.length/3};
      };
      return {driver:gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER),base,extra:m.p.length/9-base,
        names:Object.keys(views),ambient};
    },{w:width,h:height});
    Object.assign(result,info);
    for(const id of wanted||info.names){
      assert(info.names.includes(id),'不存在的机位 '+id);
      const {image,...frame}=await page.evaluate(id=>kilnView(id),id);
      assert.equal(frame.err,0,id+' WebGL 异常');
      fs.writeFileSync(path.join(out,id+'.jpg'),Buffer.from(image,'base64'));
      result.shots.push({id,...frame});save(result);
    }
    console.log(result.shots.length+' 张实机位 '+result.driver+' · '+result.extra+' 面');
    return {shots:result.shots.length,driver:result.driver};
  },{nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport:{width,height},setup:page=>{
    page.setDefaultTimeout(120000);return page.addInitScript(()=>window.requestAnimationFrame=()=>0);
  }});
}
if(args.includes('--shots'))shots().catch(e=>{console.error(e);process.exitCode=1});
else cpu();
function cpu(){
  const {P,load}=require('./inspect-traveler.cjs')();
  for(const f of ['fort_city','botany','depthLand','depthRelief','depthMap','depthHearth'])load(f);
  const G=P.g3,D=P.DEPTH_LAND,L=D.level('hearth'),H=P.DEPTH_HEARTH,Mesh=G.Mesh;
  const report={seed:L.seed,rooms:[],issues:[],frames:0,points:0,nav:{},peak:0,head:1e5,gate:1e5,margin:1e5,body:1e5};
  const check=(ok,name,detail)=>{if(!ok)report.issues.push({name,detail});};
  const inspect=(m,dynamic)=>{
    assert.equal(m.pick,0);assert.equal(m.p.length,m.n.length);assert.equal(m.p.length,m.c.length);
    assert.equal(m.p.length,m.m.length*3);assert.equal(m.p.length,m.w.length*3);
    report.points+=m.m.length;
    const keys={};let valid=0,bad=0;
    for(let i=0;i<m.p.length;i+=3){
      const j=i/3,x=m.p[i],y=m.p[i+1],z=m.p[i+2],pk=m.m[j]>>5;
      const n=hypot(m.n[i],m.n[i+1],m.n[i+2]);
      const floor=L.ground(x,y),roof=L.roof(x,y);
      const color=m.c[i]+m.c[i+1]+m.c[i+2];
      if(floor==null||roof==null||roof<z-.031||!Number.isFinite(x+y+z+n+color+m.w[j])||
         abs(n-1)>.002||![0,7800,7801,7802,65536].includes(pk)){
        if(bad++<2)check(false,'顶点、岩盖或拾取异常',{dynamic,i,x,y,z,n,floor,roof,color,pk});
        continue;
      }
      valid++;
      report.head=min(report.head,roof-z);
      keys[pk]=(keys[pk]||0)+1;
      if(!dynamic){
        report.gate=min(report.gate,hypot(L.start.u-x,L.start.v-y),hypot(L.end.u-x,L.end.v-y));
        if(pk===0&&z>floor+1.004&&z<floor+8.07)report.margin=min(report.margin,L.clear(x,y));
      }
      if(pk>=7800&&pk<=7802&&z>floor+.39&&z<floor+7.89){
        const pin=L.pins.find(p=>p.at===pk-7800);
        const r=hypot(x-pin.u+2.2,y-pin.v);
        report.body=min(report.body,r);
      }
    }
    check(valid===m.m.length,'网格未全部通过',{bad,valid});
    return keys;
  };
  const relief=new Mesh();P.DEPTH_ART.build(relief,L);
  const before=performance.now(),body=new Mesh(),data=H.build(body,L);
  report.build=performance.now()-before;report.faces=body.m.length/3;
  const keys=report.picks=inspect(body,false);
  for(const id of [7800,7801,7802])check(keys[id]>0,'无工位拾取面',id);
  // 重砌砖拱后不能挤占既有的过道、窑口和握柴轨迹。各面的包围盒给出保守的净距下界。
  const kiln=report.kiln={radius:0,height:0,free:1e5,glow:[]},fire=L.pins.find(p=>p.kind==='work'&&p.at===1);
  const wall=L.solids.find(s=>hypot(s.u-fire.u,s.v-fire.v)<.001&&s.hearth);
  const steps=dense?120:20,grips=Array.from({length:steps+1},(_,j)=>H.aim(L,fire,j/steps));
  for(let j=0;j<body.m.length;j+=3){
    if(body.m[j]>>5!==7801)continue;
    const q=j*3,lo=[1e5,1e5,1e5],hi=[-1e5,-1e5,-1e5];
    for(let k=q;k<q+9;k+=3){
      kiln.radius=max(kiln.radius,hypot(body.p[k]-fire.u,body.p[k+1]-fire.v));
      kiln.height=max(kiln.height,body.p[k+2]-fire.z);
      for(let d=0;d<3;d++){lo[d]=min(lo[d],body.p[k+d]);hi[d]=max(hi[d],body.p[k+d]);}
    }
    for(const [x,y,z] of grips)kiln.free=min(kiln.free,
      hypot(max(0,lo[0]-x,x-hi[0]),max(0,lo[1]-y,y-hi[1]),max(0,lo[2]-z,z-hi[2])/D.K));
  }
  check(wall&&kiln.radius<=wall.r&&kiln.height<=wall.h&&kiln.free>.327,'窑壁超过预留空间',{kiln,wall});
  check(data.peeps.length===2,'窑火应照到两侧灰口');
  for(const [heat,t] of [[0,0],[0,.716],[1,0]]){
    const d=new Mesh(),eye=[fire.u-2.13,fire.v,fire.z+5.134];
    const eco={ash:.486,mineral:.431,channel:.539,heat,litter:.823,shelter:.723,humus:.447};
    H.dyn(d,L,{eye,t:1.092,eco,work:t?{at:1,t}:null});
    const warm=[];
    for(const [[x,y,z],...ring] of data.peeps){
      let n=0,total=0;
      for(let j=0;j<d.m.length;j+=3){
        if(d.m[j]>>5!==7801||(d.m[j]&31)!==G.MAT.glow)continue;
        if(hypot(d.p[j*3]-x,d.p[j*3+1]-y,d.p[j*3+2]-z)>.0001)continue;
        total+=d.c[j*3];n++;
      }
      check(n===ring.length&&n>0,'灰口未完整透光',{x,y,z,n,heat,t});warm.push(total/n);
    }
    kiln.glow.push(warm);
  }
  for(let i=0;i<2;i++)check(kiln.glow[0][i]<kiln.glow[1][i]&&kiln.glow[1][i]<kiln.glow[2][i],
    '添柴动作未反映到灰口和余烬',kiln.glow);
  report.solids=L.solids.length;report.marks=L.marks.length;
  const old=structuredClone(data),dup=new Mesh();L.hearthData=old;H.build(dup,L);
  check(L.solids.length===report.solids&&L.marks.length===report.marks&&dup.m.length===body.m.length,
    '重建层后灯、障碍或静态面数改变',{solids:L.solids.length,marks:L.marks.length});
  report.core=relief.m.length/3;
  check(report.faces<184000&&report.faces+report.core<310000&&report.gate>8.092,
    '全层预算或入口净距',{faces:report.faces,core:report.core,gate:report.gate});
  for(const m of [relief,dup])for(const a of ['p','m','w','n','c'])m[a].length=0;
  const pass=(u,v,r=.475)=>{
    const z=L.ground(u,v);
    if(!Number.isFinite(z)||L.edge(u,v)<r||L.roof(u,v)-z<8)return false;
    for(const p of L.solids){
      const w=p.r+r;
      if(abs(p.u-u)>=w||abs(p.v-v)>=w||p.z>z+8||p.z+p.h<=z+.09)continue;
      if((p.u-u)**2+(p.v-v)**2<w*w)return false;
    }
    return true;
  };
  function flood(){
    const step=dense?.309:.503,w=Math.ceil(L.nx*L.step/step),h=Math.ceil(L.ny*L.step/step);
    const seen=new Int32Array(w*h),queue=new Int32Array(w*h);
    const cell=(u,v)=>Math.round((u-L.xmin)/step)+w*Math.round((v-L.ymin)/step);
    const pos=n=>{const u=L.xmin+n%w*step,v=L.ymin+Math.floor(n/w)*step;return {u,v,z:L.ground(u,v)};};
    const start=cell(L.start.u,L.start.v);
    seen[start]=-1;queue[0]=start;
    let placed=1;
    for(let k=0;k<placed;k++){
      const n=queue[k],p=pos(n);
      for(const d of [1,-1,w,-w]){
        const idx=n+d;
        if(seen[idx]||idx<0||idx>=seen.length)continue;
        const q=pos(idx);
        if(!pass(q.u,q.v)){seen[idx]=-2;continue;}
        if(abs(q.z-p.z)>.09+step*2.029)continue;
        seen[idx]=n;queue[placed++]=idx;
      }
    }
    report.nav.cells=placed;
    const anchors=[...L.pins.map(p=>({p:[p.u-(p.kind==='work'?2.2:0),p.v],pin:p,name:p.name})),
      ...data.homes.flatMap(r=>['gate','inside','porch'].map(k=>({p:r[k],name:r.name+k}))),
      ...data.yards.flatMap((r,j)=>['front','inside','edge'].map(k=>({p:r[k],name:'泉街'+r.job+j+k})))];
    report.nav.links=0;
    for(const a of anchors){
      const [u,v]=a.p,n=cell(u,v),covered=seen[n]>0||n===start;
      check(pass(u,v)&&covered,'入口洪泛到不了实位',{name:a.name,u,v,n,value:seen[n]});
      if(!covered)continue;
      report.nav.links++;
      if(!a.pin||a.pin.kind!=='work')continue;
      // 进出三处器具，记录真实行走的格子后，再独立沿足迹返回。路径不依赖内部地标顺序。
      const path=[];
      for(let i=n;i>0;i=seen[i])path.push(pos(i));
      const step=(L,a,b)=>pass(b.u,b.v,.333)&&abs(b.z-a.z)<=.092+2.064*hypot(b.u-a.u,b.v-a.v);
      const note={},map=P.DEPTH_MAP.create({book:note,canStep:step});
      for(let i=path.length-1;i>=0;i--)map.observe(L,path[i]);
      const restored=P.DEPTH_MAP.create({book:JSON.parse(JSON.stringify(note)),canStep:step});
      const home=restored.path(L,path[0],L.pins[0]);
      const back=restored.path(L,path.at(-1),a.pin),target=back?.at(-1);
      const gap=target?hypot(target.u-a.pin.u,target.v-a.pin.v):0;
      check(home?.length&&gap>=1.75&&gap<=2.41,'实物挡住时地图站位不可用',{a,home:home?.length,gap});
    }
  }
  flood();
  for(const a of data.homes){
    const results={name:a.name,points:0,blocked:0,roof:1e4,proxies:0};
    const co=cos(a.a),si=sin(a.a);
    const axis=(a.gate[1]-a.p[1])*co-(a.gate[0]-a.p[0])*si;
    // 截取正中及左右实走带，按 8 高和半径 .48 复查，同时检查门楣、遮阳棚、桁杆吊件。
    for(let i=0;i<=78;i++){
      const y=-6.918+i*.086;
      for(const s of [-.64,0,.64]){
        const x=axis+s;
        const u=a.p[0]+co*y-si*x,v=a.p[1]+si*y+co*x,z=L.ground(u,v);
        results.points++;
        if(!pass(u,v,.492))results.proxies++;
        for(let j=0;j<body.p.length;j+=3){
          if(abs(u-body.p[j])>.488||abs(v-body.p[j+1])>.488)continue;
          const r=hypot(u-body.p[j],v-body.p[j+1]),d=body.p[j+2]-z;
          if(r<.489&&d>.459){
            results.roof=min(results.roof,d);
            if(d<8.01){
              if(!results.blocked)results.first=[u,v,z,body.p.slice(j,j+3)];
              results.blocked++;
            }
          }
        }
      }
    }
    report.rooms.push(results);check(results.blocked===0&&results.proxies===0,'门洞或室内碰撞',results);
  }
  report.street={tests:0,margin:1e5,low:1e5};
  check(data.yards.length===7&&data.runs.length===3,'沿街工棚或泉槽数量改变');
  for(const [i,r] of data.yards.entries()){
    const a=r.a,pt=(x,y)=>[r.p[0]-x*Math.sin(a)+y*Math.cos(a),r.p[1]+x*Math.cos(a)+y*Math.sin(a)];
    for(let k=0;k<2;k++){
      const [u0,v0]=k?[0,.871]:[-2.563,.859], [u1,v1]=k?[0,3.196]:[2.563,.859];
      const steps=dense?38:12;
      const [x0,y0]=pt(u0,v0),[x1,y1]=pt(u1,v1);
      for(let j=0;j<=steps;j++){
        const x=x0+(x1-x0)*j/steps,y=y0+(y1-y0)*j/steps,z=L.ground(x,y);
        check(pass(x,y,.514),'棚内通路被阻挡',{i,k,j,x,y,z});
        report.street.tests++;
      }
      const near=(u,v)=>{
        const t=min(1,max(0,((u-x0)*(x1-x0)+(v-y0)*(y1-y0))/((x1-x0)**2+(y1-y0)**2)));
        return [x0+t*(x1-x0),y0+t*(y1-y0)];
      };
      for(let j=0;j<body.p.length;j+=3){
        const x=body.p[j],y=body.p[j+1],z=body.p[j+2];
        if(abs(x-r.p[0])>4||abs(y-r.p[1])>4)continue;
        const [u,v]=near(x,y),d=hypot(u-x,v-y),dz=z-L.ground(u,v);
        if(dz>.514&&dz<8.02)report.street.margin=min(report.street.margin,d);
        if(d<.52&&dz>.514)report.street.low=min(report.street.low,dz);
      }
    }
  }
  check(report.street.margin>.52&&report.street.low>8.02,'檐下净空不足',report.street);
  // 晾坯巷中通行不靠隐藏衣布。对照柱脚、绳索拖低的中跨，以及真实网格上的地形高差。
  const racks=report.drying={ids:data.lines.map(r=>r.index),steps:0,clearance:1e5,cloth:0,opening:1e5,overlap:0};
  for(const {index,posts:[a,b]} of data.lines){
    for(const [x,y,z] of [a,b]){
      check(z<=L.ground(x,y)&&!pass(x,y,.135),'晾架柱脚未落地或可穿透',{index,x,y,z});
    }
    const dx=b[0]-a[0],dy=b[1]-a[1],length=hypot(dx,dy);
    for(let j=0;j<=24;j++){
      const t=.5+(j/12-1)*2.49/length,x=a[0]+dx*t,y=a[1]+dy*t;
      racks.steps++;
      check(pass(x,y,.534),'晾架中跨通路不畅',{index,t,x,y});
    }
    for(let j=0;j<body.p.length;j+=3){
      const x=body.p[j],y=body.p[j+1],z=body.p[j+2];
      const along=((x-a[0])*dx+(y-a[1])*dy)/length;
      if(abs(along-length/2)>2.839||abs((x-a[0])*dy-(y-a[1])*dx)>.773*length)continue;
      const h=z-L.ground(x,y);
      if(h>.621)racks.clearance=min(racks.clearance,h);
      if(body.m[j/3]%32!==G.MAT.cloth)continue;
      racks.opening=min(racks.opening,abs(along-length/2));
      racks.cloth++;
      // 回程站在第二个转角时，晾布曾挡住头顶和双眼。用原跟随镜头和眼位附近
      // 的实际空间作保守包围盒检查。去掉整根绳不能让测试通过。
      if(index!==2||j%9!==0)continue;
      const cam=[-34.92530744,55.00031889,-1183.80727636],eye=[-42.32797684,55.05318188,-1189.06729057];
      let lo=0,hi=1;
      for(let k=0;k<3;k++){
        const u=body.p[j+k],v=body.p[j+k+3],w=body.p[j+k+6];
        const d=eye[k]-cam[k],pad=k===2?1.87:.655;
        const a=(min(u,v,w)-pad-cam[k])/d,b=(max(u,v,w)+pad-cam[k])/d;
        lo=max(lo,min(a,b));hi=min(hi,max(a,b));
      }
      if(hi>=lo)racks.overlap++;
    }
  }
  check(racks.ids.join()=== '2,6,12,40'&&racks.clearance>8.006+17.51**2/(2*44.8)&&
    racks.cloth>0&&racks.opening>1.09&&racks.overlap===0,'晾架缺失或遮挡主路',racks);
  // 原 p1 亮四边形在无倒影时仍可见。逐个泉眼检查升腾的顶点和玻璃板，
  // 取景点在游到雾柱旁边与从岸上迎着看两个极端，含原机位。
  const steam=report.steam={views:0,faces:0,near:1e5,high:0};
  const source=[[-54.23248072088,90.20749555097,-1193.53273064445]];
  for(const w of L.sheets)for(const y of [-.351,-4.733]){
    source.push([w.x+.36,w.y+y,w.z+4.39]);
  }
  for(const eye of source)for(const channel of [.1,.65,1]){
    const haze=new Mesh(),eco={channel,heat:.698,ash:.343,humus:.483,mineral:.915,litter:.741,shelter:.537};
    const t=21.613;
    H.dyn(haze,L,{eye,eco,t});
    check(haze.sway===0&&haze.pick===0,'蒸汽属性泄漏',{eye,sway:haze.sway});
    report.peak=max(report.peak,haze.m.length/3);
    steam.views++;
    for(let j=0;j<haze.m.length;j+=3){
      if(haze.w[j]>-997||(haze.m[j]&31)!==5)continue;
      const u=haze.p[j*3]-eye[0],v=haze.p[j*3+1]-eye[1],z=haze.p[j*3+2]-eye[2];
      const distance=hypot(u,v,z/D.K);
      steam.near=min(steam.near,distance);steam.high=max(steam.high,-997-haze.w[j]);steam.faces++;
      check(haze.w[j]<-997&&haze.w[j]>=-998&&haze.w[j+1]===-997&&haze.w[j+2]===-997,
        '水汽边缘未渐隐',{eye,j,w:haze.w.slice(j,j+3)});
    }
  }
  check(steam.faces>100&&steam.near>2.379&&steam.high<1.001,'蒸汽触眼或没有渲染',steam);
  const timings=[];
  const views=[...L.pins.map(p=>[p.u-(p.kind==='work'?2.2:0),p.v,p.at]),...data.homes.map(r=>r.gate.slice(0,2))];
  for(const [u,v,i] of views){
    const z=L.ground(u,v),n=dense?37:6;
    for(let j=0;j<=n;j++){
      const d=new Mesh(),f=j/n,eco={ash:1-f,mineral:1-f,channel:f,heat:f,litter:f,shelter:f,humus:f,glow:.43};
      const o={eye:[u,v,z+5.263],t:24.118*f,eco,player:{u,v,z},work:i==null?null:{at:i,t:f}};
      const a=performance.now();H.dyn(d,L,o);timings.push(performance.now()-a);
      const c=inspect(d,true);
      if(i!=null)check(c[7800+i]>0,'动态工位拾取缺失',{i,j});
      report.peak=max(report.peak,d.m.length/3);report.frames++;
    }
  }
  report.p95=timings.sort((a,b)=>a-b)[Math.floor(timings.length*.95)];
  check(report.peak<=6000,'动态面数超过限额',report.peak);
  check(report.body>.459&&report.margin>2.609,'通路或角色净空不足',{margin:report.margin,body:report.body});
  report.pass=!report.issues.length;save(report);
  console.log(JSON.stringify({...report,issues:report.issues.slice(0,2)}));
  if(!report.pass)process.exitCode=1;
}
