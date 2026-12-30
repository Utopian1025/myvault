// 检查真实地形、草根与风尖、踩踏和落脚的关系。
// node scripts/test-sward-profile.cjs <输出目录> [lake,farm] [summer,autumn,winter]
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const P=require('./load-landscapes.cjs')(vm.createContext({console,performance,window:{},Math}));
const D=P.DEST,M=P.g3.MAT;
const roots=P.ISLE_ROOTS.build;
let cutoff;
P.ISLE_ROOTS.build=function(m,...args){
  // 先画地形、再接岩基和地物。仅取真实的地形区间，以免冰雪、牧场的羊毛等同材质
  // 小物件落入所查直线，尤其不能拿距离草根更近的下方装饰片代替地面。
  cutoff=m.w.length;
  return roots.call(this,m,...args);
};
const [dir,sites='lake,farm,forest,garden,pasture,orchard,coffee,academy,savanna,jungle,mountain',period='summer']=process.argv.slice(2);
fs.mkdirSync(dir,{recursive:true});
const phases=[],failures=[],gusts=process.argv.includes('--gusts');
const isSod=w=>w<=-393216&&w>-458752;
function profile(id,season){
  cutoff=null;
  const m=D.build(id,{season,snow:season==='winter'}),{p,m:mt,w}=m;
  if(id==='brook')assert(cutoff<m.globeLayers.wet[0][1],'未分开溪湾地表与岩基');
  assert.ok(cutoff>0&&cutoff<w.length,id+' 无法识别地表范围');
  const t={id,season,triangles:w.length/3,growing:0,mapped:0,swept:0,windGap:Infinity,clipped:0,crossed:0,lowest:Infinity,canopy:0,outside:0,overhang:0,offset:0,calm:0,sod:0,snow:0,roots:0,raised:0,missing:0,max:-Infinity,flowers:0,buried:0,types:{},errors:[]};
  function issue(label,...detail){if(t.errors.length<10)t.errors.push({label,detail});}
  // 用渲染器接收的三角形反查落点。不能拿同一份高度函数自证。
  const cells=new Map();
  function cell(i,j){return i*512+j;}
  for(let v=0;v<cutoff;v+=3){
    const a=v*3,b=a+3,c=a+6,mat=mt[v]%32;
    if(mat===M.snow)t.snow++;
    if(id!=='brook'&&mat===M.grass&&!isSod(w[v]))issue('地形缺失静态编码',v,w[v]);
    if(mat===M.grass&&(isSod(w[v])||id==='brook')){
      t.sod++;
      if(id!=='brook'&&(!isSod(w[v+1])||!isSod(w[v+2])))issue('草坡被误认为软体',v);
    }else if(mat!==M.snow&&!(id==='brook'&&(mat===M.rock||mat===M.soil)))continue;
    const x=p[a],y=p[a+1],u=p[b]-x,r=p[b+1]-y,l=p[c]-x,d=p[c+1]-y;
    const det=u*d-r*l;
    if(Math.abs(det)<1e-9)continue;
    const t0={x,y,u,r,l,d,z:p[a+2],z1:p[b+2]-p[a+2],z2:p[c+2]-p[a+2],det};
    const hi=Math.max(x,p[b],p[c]),hv=Math.max(y,p[b+1],p[c+1]);
    for(let i=Math.floor(Math.min(x,p[b],p[c]));i<=hi;i++)for(let j=Math.floor(Math.min(y,p[b+1],p[c+1]));j<=hv;j++){
      const k=cell(i,j);if(!cells.has(k))cells.set(k,[]);
      cells.get(k).push(t0);
    }
  }
  function support(x,y,z){
    const samples=cells.get(cell(Math.floor(x),Math.floor(y)));
    let dist=Infinity,best;
    if(samples)for(const q of samples){
      const a=((x-q.x)*q.d-(y-q.y)*q.l)/q.det;
      const b=(q.u*(y-q.y)-q.r*(x-q.x))/q.det;
      if(a<-.000002||b<-.000002||a+b>1.000002)continue;
      const h=q.z+q.z1*a+q.z2*b;
      if(Math.abs(h-z)<dist){best=h;dist=Math.abs(h-z);}
    }
    return best;
  }
  for(let v=0;v<w.length;v+=3){
    const code=w[v]-524288;
    if(code<0||code>=524288||mt[v]%32!==M.leaf)continue;
    const i=v*3,j=i+3,k=i+6;
    const key=code>>12&7;
    for(let u=v;u<v+3;u++){
      if((w[u]-524288>>12&7)!==key)issue('笔触编号跨层',v);
      if(!Number.isInteger(w[u]*16)||Math.fround(w[u])!==w[u])issue('风量精度',u,w[u]);
      if(!Number.isFinite(p[3*u]+p[3*u+1]+p[3*u+2]))issue('坐标',u);
    }
    if(key===7){t.flowers++;continue;}
    if((w[v+1]>>6&63)!==0)continue;
    t.growing++;
    t.types[key]=(t.types[key]||0)+1;
    // 正式草簇按根颈和梢部的实宽归一。校验中点折线偏移，防止两片三角面
    // 上的取样变成互相错开的斜刷子。花层与树叶另有自己的形状规则。
    if((w[v]&63)!==1||(w[v+1]&63)!==63){
      const x=k+9;
      const root=Math.hypot(p[i]-p[j],p[i+1]-p[j+1]),rim=Math.hypot(p[k]-p[x],p[k+1]-p[x+1]);
      const ratio=root/rim,sample=((w[v+1]&63)-32)/31;
      if((w[v]&63)+(w[v+1]&63)!==64||w[v+3]!==w[v]||w[v+4]!==w[v+2]||
        (w[v+2]&63)!==63||(w[v+5]&63)!==1)issue('根梢左右错序',v);
      if(!(sample>.17&&sample<.41&&Math.abs(ratio-sample)<=.016132))issue('实际宽度与草簇笔触不合',v,ratio,sample);
      // 草根通过并不代表整片草能舒展。沿两块叶面及它们共用的对角线量坡面，
      // 点在笔触的包络上，包含草尖之间的透明部分，判定比可见部分更严格。
      function beyond(rise,u,U,V,Z){
        // 先检验实际三角形。允许叶尖探出崖边很短一段，不能把内部缺地、悬根和
        // 有效地形上的倒插混到一起。最下方 17 个根样本始终需要真实的支撑面。
        if(rise>.8&&!D.inside(U,V,0,id)&&D.inside(U,V,-.125,id)){
          t.overhang++;t.edge??=[v,rise,u,U,V,Z];return;
        }
        t.outside++;t.gap??=[v,rise,u,U,V,Z];
      }
      let worst=Infinity,anchor;
      for(const rise of [.321,.455,.627,.818,1]){
        for(let u=0;u<=8;u++){
          const b=u<=4?0:(u-4)*.25*(1-rise);
          const d=u<=4?(4-u)*.25*rise:0,a=1-rise-b,c=rise-d;
          const U=a*p[i]+b*p[j]+c*p[k]+d*p[x],V=a*p[i+1]+b*p[j+1]+c*p[k+1]+d*p[x+1];
          const Z=a*p[i+2]+b*p[j+2]+c*p[k+2]+d*p[x+2];
          const g=support(U,V,Z);
          if(g==null){beyond(rise,u,U,V,Z);continue;}
          t.canopy++;
          if(Z-g<worst){worst=Z-g;anchor=[v,rise,u,U,V,Z,g];}
        }
      }
      if(worst<t.lowest){t.lowest=worst;t.worst=anchor;}
      if(worst<-.001)t.crossed++;
      if(gusts){
        let gap=Infinity,spot;
        for(let h=0;h<9;h++){
          // 与主场景风力上限 1 时的顶点位移一致。横纵与高程的相位不同。
          const X=p.slice(i,i+18);
          for(const n of [0,3,6,15]){
            const ph=2.876*h+X[n]*.45+X[n+1]*.33;
            const amp=((w[v+n/3]-524288>>15)/24)*.23;
            X[n]+=Math.sin(ph)*amp;
            X[n+1]+=Math.cos(ph*.83+1.3)*amp*.8;
            X[n+2]+=Math.sin(ph*1.31+X[n+2]*.5)*amp*1.2;
          }
          for(const rise of [.344,.662,1])for(let u=0;u<5;u++){
            const b=u<=2?0:(u-2)*.5*(1-rise),d=u<=2?(2-u)*.5*rise:0,a=1-rise-b,c=rise-d;
            const U=a*X[0]+b*X[3]+c*X[6]+d*X[15],V=a*X[1]+b*X[4]+c*X[7]+d*X[16];
            const Z=a*X[2]+b*X[5]+c*X[8]+d*X[17],g=support(U,V,Z);
            if(g==null){beyond(rise,u,U,V,Z);continue;}
            t.swept++;
            if(Z-g<gap){gap=Z-g;spot=[v,rise,u,h,U,V,Z,g];}
          }
        }
        if(gap<t.windGap){t.windGap=gap;t.windWorst=spot;}
        if(gap<-.001)t.clipped++;
      }
      t.mapped++;t.offset=Math.max(t.offset,Math.abs((1-ratio)/(1+ratio)-(1-sample)/(1+sample))*.5);
    }
    if((w[v]>>15)!==16||(w[v+1]>>15)!==16)issue('草根随风',v);
    if((w[v+2]>>15)===16)t.calm++;
    if(p[k+2]<=p[j+2])issue('尖端倒置',v);
    if(Math.floor(mt[v]/32)===P.g3.PICK_THROUGH&&Math.floor(mt[v+1]/32)!==P.g3.PICK_THROUGH)issue('拾取边界',v);
    for(let q=0;q<=16;q++){
      const f=q/16;
      const x=p[i]+(p[j]-p[i])*f,y=p[i+1]+(p[j+1]-p[i+1])*f,z=p[i+2]+(p[j+2]-p[i+2])*f;
      const ground=support(x,y,z);t.roots++;
      if(ground==null){t.missing++;issue('不在地形上',v,x,y,z);continue;}
      t.max=Math.max(t.max,z-ground);
      if(z>ground+.001){t.raised++;issue('悬根',v,x,y,z,ground);}
      if(ground-z>Math.abs(p[k+2]-p[j+2])*.65+.13)t.buried++;
    }
  }
  if(id==='antarctic'){
    // 冰原终年覆雪。必须有可落脚的雪面，且不能因全局换季长出草甸。
    if(!t.snow||!cells.size||t.sod||t.growing)issue('常年冰原的覆雪或植被异常',t.snow,cells.size,t.sod,t.growing);
  }else if(season!=='winter'){
    if(t.growing&&!t.mapped)issue('缺少沿坡收窄的笔触',t.growing);
    if(!t.sod||!t.growing||t.calm)issue('无主地表或无风',t.sod,t.growing,t.calm);
  }
  if(t.crossed||t.outside)issue('叶簇穿过地面或缺地',t.crossed,t.outside,t.gap||t.worst);
  if(t.clipped)issue('风中插回地面',t.clipped,t.windWorst);
  if(t.triangles>=250000)issue('总面数',t.triangles);
  if(t.errors.length)failures.push(id+'/'+season);
  phases.push(t);fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify(phases,null,2));
  console.log(id,season,t.triangles,t.sod,t.growing,t.roots,t.raised,t.missing,t.buried,t.crossed,t.lowest.toFixed(4),t.max.toFixed(4),t.errors[0]||'通过');
}
for(const id of sites.split(','))for(const s of period.split(','))profile(id,s);
assert.deepEqual(failures,[]);
