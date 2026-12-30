// node scripts/test-town-canopy.cjs 输出目录 [--gpu] [--prior=本地旧版isle3d.js]
// 静态远冠和缓存近梢应服从同一阵风、角色遮挡和拾取逻辑。取真实枝梢，另用已知前后顺序的两片色板验显卡。
// 只有 --gpu 需要临时浏览器。前一版仅作诊断，不把它发生过的失败保留为当前行为。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
require('node:os').setPriority(16);
const out=process.argv[2],prior=process.argv.find(s=>s.startsWith('--prior='))?.slice(8);
assert(out);fs.mkdirSync(out,{recursive:true});
const gpu=process.argv.includes('--gpu');
const source=prior?fs.readFileSync(prior,'utf8'):fs.readFileSync(path.join(__dirname,'../renderer/js/isle3d.js'),'utf8');
const ctx=vm.createContext({window:{},console,performance});
const P=require('./load-landscapes.cjs')(ctx);
vm.runInContext(source.replace('  PP.g3 = {','  PP.qa={actorShape,details,get bytes(){return detailBytes;}};PP.g3 = {'),ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname,'../renderer/js/coveRooms.js'),'utf8'),ctx);
const G=P.g3,M=G.MAT;
const report={prior,peak:0,count:0,plant:0,vertices:0,moved:0,markers:0,missing:0,allBytes:0,dynamic:0,rows:[],errors:[]};
const check=(ok,label,e)=>{if(!ok&&report.errors.length<16)report.errors.push({label,e});};
function inspect(tag,raw,m,pk,t,code){
  const n=raw.w.length,shape=P.qa.actorShape(t);
  const row={tag,n,miss:0,direct:0,mat:0,plant:0,markers:0,bytes:t.bytes,depth:t.windingDepth?.byteLength||0};
  const ordered=t.mixed||t.revision!==undefined;
  const bytes=(t.fixed?1:2)*(t.P.byteLength+t.N.byteLength)+t.C.byteLength+t.I.byteLength+t.M.byteLength+row.depth;
  check(bytes===t.bytes,'漏计模板字节',{tag,bytes});
  check(P.qa.actorShape(t)===shape&&shape.w.length===n&&shape.count===n,'显卡实际读取的权重长度不匹配',tag);
  check(t.I.BYTES_PER_ELEMENT===(n>65535?4:2),'索引宽度错误',tag);
  for(let k=0;k<n;k++){
    const w=raw.w[k];
    const expected=Math.fround(ordered||w>0||w< -13?w:0);
    if(w>0)row.plant++;
    if(w< -13)row.markers++;
    if(expected!==shape.w[k])row.miss++;
    if(expected!==Math.fround(m.w[k]))row.direct++;
    const mat=pk===null?raw.m[k]:32*pk+raw.m[k]%32;
    if(m.m[k]!==mat||shape.mat[k]+code!==mat||t.I[k]!==k)row.mat++;
  }
  check(!row.mat&&!row.miss&&!row.direct,'模板与逐面绘制的语义不一致',row);
  report.count++;report.vertices+=n;report.plant+=row.plant>0;
  report.moved+=row.plant;report.markers+=row.markers;report.missing+=row.miss;
  report.allBytes+=row.bytes;report.dynamic+=row.depth;
  report.peak=Math.max(report.peak,P.qa.bytes);
  report.rows.push(row);
}
P.isle={dest:()=>'metro'};
const cache=G.detail,seen=new Set();
function exercise(tag,make,pk=0,revision,transform){
  if(seen.has(tag))return;
  seen.add(tag);
  const target=new G.Mesh(),direct=new G.Mesh();
  let raw,shape,code,builds=0;
  const capture=(t,p,n,k)=>{shape=t;code=k;return true;};
  target.capturePet=capture;
  const render=m=>cache(m,'qa-'+tag,q=>{raw=q;builds++;make(q);},pk,revision,transform);
  if(!render(target))return;
  render(direct);
  check(builds===1,'第二次绘制又重建模板',tag);
  inspect(tag,raw,direct,pk,shape,code);
}
// 逐站使用正式工坊、林冠、脚边草和花圃，不重新手写植物模型。
G.detail=(_m,tag,...args)=>{exercise(tag,...args);return true;};
for(const season of ['summer','winter']){
  for(const [u,v] of [[42.66,8],[50,8],[16.5,51.5],[-7.23,25],[23,24],[11,15],...P.METRO3D.sites.map(s=>s.stand)]){
    const player={u,v,z:P.COVE.walkZ(u,v)},o={t:11,season,snow:season==='winter',player};
    const m=new G.Mesh();
    P.METRO3D.dyn(m,o);P.CRAFTYARDS.port(m,o,{port:{spring:{head:323},tools:{hull:87}},pool:{river:22,wood:24,grain:26}});
  }
}
G.detail=cache;
const a=[0,0,1],b=[0,1,1],c=[0,1,2],d=[0,0,2];
const plate=(q,w,k,pk=0)=>{q.pk(pk);q.sway=w;q.quad(a,b,c,d,'#c8b186',k);};
const mixed=q=>{
  plate(q,0,M.stone,71);plate(q,-62,M.plank,72);plate(q,.159,M.leaf,73);
  plate(q,-33.2,M.lake,74);plate(q,-.0001,M.snow,75);plate(q,0,M.glass,76);
};
exercise('临港标牌',mixed,72);
exercise('不同拾取号',mixed,null);
exercise('会开合的门片',mixed,281,0);
exercise('转动的百叶',mixed,285,1,(p,n,P,N)=>{p.set(P);n.set(N);});
// 只有旋转、全部顶点权重都为零时，不会分配 windingDepth。检验逐面/实例两路，
// 同时确保仅主体角色沿用 -1，带叠层的部件仍能应用 -1、-2 的深度顺序。
const rigid=(p,n,P,N)=>{p.set(P);n.set(N);};
exercise('不带叠层的风铃',q=>{q.tri(a,b,c,'#c8b186',M.stone);q.tri(a,c,d,'#c8b186',M.stone);},285,1,rigid);
exercise('不带版本的活动件',q=>plate(q,0,M.plank),285,undefined,rigid);
exercise('带叠层的铃口',q=>{plate(q,-1,M.stone);plate(q,-2,M.metal);},285,1,rigid);
const moving={P:new Float32Array(9),C:new Float32Array(9),M:new Uint8Array([M.stone]),I:new Uint16Array([0,1,2]),fixed:false};
check(P.qa.actorShape(moving).w.every(x=>x===-1),'活动角色的深度偏移被覆盖');
exercise('潮线',q=>plate(q,-32.5,M.lake),57);
exercise('檐下木骨',q=>plate(q,-62,M.plank),58);
exercise('金属件',q=>plate(q,0,M.metal),61);
exercise('索引达到三十二位',q=>{for(let i=0;i<10925;i++)plate(q,.121,M.leaf);},89);
const keys=report.rows.filter(s=>s.tag.startsWith('needle-'));
const hardwood=report.rows.filter(s=>s.tag.startsWith('grove-'));
check(hardwood.length>=8&&hardwood.every(s=>s.plant/s.n>.73),'阔叶树近梢不随远冠',hardwood.map(s=>[s.tag,s.plant,s.n]));
check(keys.length===8&&keys.every(p=>p.n===p.plant),'真实柏梢未全部进入检验',keys);
check(report.peak<=12*1024*1024&&P.qa.bytes===[...P.qa.details.values()].reduce((s,t)=>s+t.bytes,0),'缓存没有按实际字节淘汰',P.qa.bytes);
report.beforeExit=P.qa.bytes;
P.isle.dest=()=>null;
cache(new G.Mesh(),'out',q=>plate(q,.044,M.leaf));
report.after=P.qa.bytes;
check(report.after<=5*1024*1024,'离港后未收回余量',report.after);
function save(){
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
  const {rows,errors,...rest}=report;
  console.log({...rest,errors:errors.length,first:errors[0]});
}
save();
if(!gpu&&!prior)assert.equal(report.errors.length,0);

// 同一张叶幕放在两条真正的 WebGL 绘制路径上。先遮住后板，再按镜头与眼点的连线让出通道。
// 不用准星颜色代替拾取，颜色、遮挡、拾取号分别读回。用无全屏后处理的机位逐像素比较。
if(gpu){
  const {runPlaytest}=require('./playtest-browser.cjs');
  runPlaytest(async page=>{
    report.hardware=await page.evaluate(async()=>{
      const G=window.PP.g3;
      if(!G.init())throw Error('WebGL 未初始化');
      await G.fullWorld?.();
      const gl=G.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
      const engine=gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER);
      const width=292,height=164,eye=[0,0,7],canopy=[5.1,0,7,.55];
      const back=413,leaf=514;
      const scene=(target,detached,hide,side=false)=>{
        const m=new G.Mesh();
        const board=(q,x,y,h,c,mat,w)=>{
          q.sway=w;
          q.quad([x,-y,7-h],[x,-y,7+h],[x,y,7+h],[x,y,7-h],c,mat);
          q.sway=0;
        };
        m.pk(back);board(m,5.9,11.661,16.242,'#d18345',G.MAT.stone,0);
        const layer=q=>board(q,side?.341:2,.981,2.221,'#428754',G.MAT.leaf,side?.09:.371);
        if(!hide){
          m.pk(leaf);
          if(!target)layer(m);
          else{
            if(detached)m.capturePet=G.actorBatch().begin();
            G.detail(m,side?'贴到眼前的枝条':'带风权的近枝',layer,leaf);
          }
        }
        return G.upload(m);
      };
      const meshes=[scene(false),scene(true,false),scene(true,true),scene(false,false,true)];
      const probes=[[146,82],[105,81],[187,82],[71,80],[230,81],[16,56],[277,150],[146,48],[146,117],[92,82],[200,82],[94,54],[193,129]];
      const rows=[];
      function draw(fade,time,scene){
        const opts={w:width,h:height,k:1,ox:0,oy:0,time,fp:{eye,yaw:0,pitch:0,fov:1.151,canopy:fade?canopy:null},
          wind:.692,shadow:false,contactShadows:false,vox:false,sun:[.51,-.3,.707]};
        const pixels=new Uint8Array(width*height*4);
        G.draw([scene],opts);
        gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
        const picks=probes.map(pickAt=>G.draw([scene],{...opts,pickAt}));
        const center=((height-1-82)*width+146)*4;
        const rgb=Array.from(pixels.slice(center,center+3));
        if(gl.isContextLost()||gl.getError())throw Error('叶幕读回失败');
        return {pixels,picks,rgb};
      }
      const diff=(a,b)=>{
        let n=0;
        for(let i=0;i<a.length;i++)if(a[i]!==b[i])n++;
        return n;
      };
      let latest,blows=0;
      for(const fade of [false,true])for(const time of [.25,.97,1.67]){
        const [ref,raw,batch,open]=meshes.map(s=>draw(fade,time,s));
        if(latest&&time!==.25)blows+=diff(latest,ref.pixels);
        latest=ref.pixels;
        rows.push({fade,time,rgb:ref.rgb,behind:open.rgb,picks:ref.picks,raw:raw.picks,batch:batch.picks,
          pixels:[diff(ref.pixels,raw.pixels),diff(ref.pixels,batch.pixels)],
          pickDiff:[diff(ref.picks,raw.picks),diff(ref.picks,batch.picks)]});
      }
      const margins=[];
      for(const type of [0,1,2]){
        const live=scene(type>0,type===2,false,true);
        const open=draw(true,.337,meshes[3]),edge=draw(true,.337,live),free=draw(false,.337,live);
        margins.push({type,hiddenPixels:diff(edge.pixels,open.pixels),blocked:diff(edge.picks,open.picks),
          active:free.picks.filter(id=>id===leaf).length,bare:open.picks.filter(id=>id===back).length});
        G.release(live);
      }
      // 两片贴近、略有夹角的釉面代表转轴外壳和内侧挂耳。微小的负偏移就会推走
      // 交线，原路应能同时读到两面；经过旋转缓存的颜色和拾取也要逐点吻合。
      const lip=detached=>{
        const m=new G.Mesh(),x=5,y=6,h=10,z=7;
        // quad() 自动分配叠层；这里采用与实物釉面相同的独立三角形。
        const side=(q,a,b,c)=>{
          const p=[[a,-y,z-h],[a,-y,z+h],[b,y,z+h],[b,y,z-h]];
          q.tri(p[0],p[1],p[2],c,G.MAT.stone);q.tri(p[0],p[2],p[3],c,G.MAT.stone);
        };
        m.pk(back);side(m,x,x,'#ae6753');
        if(detached)m.capturePet=G.actorBatch().begin();
        G.detail(m,'转轴釉面',q=>{
          const a=x-.0037,b=x+.0037;
          side(q,a,b,'#496c76');
        },leaf,1,(p,n,P,N)=>{p.set(P);n.set(N);});
        const scene=G.upload(m),pixels=draw(false,1,scene);
        G.release(scene);
        return pixels;
      };
      const A=lip(false),B=lip(true);
      const shell={pixels:diff(A.pixels,B.pixels),picks:diff(A.picks,B.picks),base:A.picks,cached:B.picks};
      meshes.forEach(s=>G.release(s));
      return {width,height,engine,leaf,back,rows,blows,margins,shell};
    });
    const {leaf,back,blows,rows,shell}=report.hardware;
    check(shell.base.includes(leaf)&&shell.base.includes(back)&&!shell.pixels&&!shell.picks,'活动釉面与固定挂耳交线不一致',shell);
    for(const r of rows){
      check(r.picks[0]===(r.fade?back:leaf)&&r.picks.includes(leaf)&&r.picks.includes(back),'针叶和背板的实机拾取关系不符',r);
      const behind=r.rgb.every((c,i)=>c===r.behind[i]);
      check(behind===r.fade,'叶幕已隐去但仍挡住身后的物体',r);
      check(!r.pixels.some(Boolean)&&!r.pickDiff.some(Boolean),'缓存的枝梢没有跟随主冠的颜色、遮挡或拾取',r);
    }
    for(const r of report.hardware.margins)
      check(r.bare>7&&r.active>7&&!r.blocked&&!r.hiddenPixels,'近眼叶片遮住了屏幕角落或拦截了点击',r);
    check(blows>0,'刮风时近梢没有摆动',blows);
    save();
    if(!prior)assert.equal(report.errors.length,0);
    return {engine:report.hardware.engine,count:rows.length,failures:report.errors.length};
  },{nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport:{width:672,height:432},async setup(page){
    page.setDefaultTimeout(96000);
    if(prior)await page.route('**/js/isle3d.js*',r=>r.fulfill({body:source,contentType:'text/javascript'}));
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
  }}).catch(e=>{console.error(e);process.exitCode=1;});
}
