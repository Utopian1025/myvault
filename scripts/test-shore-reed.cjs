// node scripts/test-shore-reed.cjs OUT [desert,jungle,lake] [summer,autumn,winter,spring] [--report] [--old-fans] [--angles=实拍目录]
// 对每个渲染到地图上的香蒲丛记录根、飘动和切面。使用正式场景，不假造水位或散点。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const [out,ids='desert,jungle,lake',seasons='summer']=process.argv.slice(2);
assert(out);fs.mkdirSync(out,{recursive:true});
const {P,context,load}=require('./isolated-castle.cjs')();
require('./load-landscapes.cjs')(context);
let groups=[],blades=0,margins=[],basin=null,sheaths=0;
let terrain=null,starts=[],wide=[];
const oldFans=process.argv.includes('--old-fans');if(oldFans)assert(process.argv.includes('--report'));
P.reedAudit={wide(m,p,sd,len,from){
  // 跳过扎进土里的同一点，仅看叶身和叶梢。再在三角形重心查一次，避免跨格后叶片中段削坡。
  const gap=(u,v,z)=>z-terrain(u,v);
  let lo=Infinity,cross=Infinity,high=-Infinity;
  for(let j=from;j<m.p.length;j+=9){
    let x=0,y=0,z=0;
    for(let k=j;k<j+9;k+=3){
      const a=m.p[k],b=m.p[k+1],c=m.p[k+2];
      x+=a/3;y+=b/3;z+=c/3;
      if(Math.hypot(a-p[0],b-p[1])<1e-6)continue;
      const value=gap(a,b,c);
      lo=Math.min(lo,value);high=Math.max(high,value);
    }
    if(Math.hypot(x-p[0],y-p[1])>.19*len)cross=Math.min(cross,gap(x,y,z));
  }
  wide.push({p,sd,len,lo,cross,high});
},collect(F){basin=F.basin;},begin(){blades=sheaths=0;starts=[];},sheath(){sheaths++;},leaf(m,rain){blades++;if(rain)starts.push(m.w.length);},bank(m,F,u,p,at,i,j){
  const xyz=m.p.slice(i*3,j*3),g=xyz.filter((_,k)=>k%3===2);
  margins.push({u,p,at,n:(j-i)/3,profile:[Math.min(...g),Math.max(...g)],ground:F.floor(at[0],at[1]),
    distance:F.dist(at[0],at[1]),surface:p[2]-F.wl,side:at[2]-F.wl});
},group(m,p,s,sd,mode,first,last){
  const xyz=m.p.slice(first*3,last*3),v=m.w.slice(first,last);
  const n=xyz.length/9,zb=Math.min(...xyz.filter((_,i)=>i%3===2)),zt=Math.max(...xyz.filter((_,i)=>i%3===2));
  const height=zt-p[2],rise=v.map((w,i)=>[xyz[3*i+2]-p[2],w]);
  // 从每片实际中脊的前五段找与显示地面相交的点。低处叶片沿岸坡伸出，
  // 不以装饰物的中心埋到泥里作为底部所有叶片共同着地的证据。
  const emergence=starts.map(i=>{
    const point=idx=>m.p.slice(3*idx,3*idx+3);
    const offset=q=>q[2]-terrain(q[0],q[1]);
    let a=point(i+1);const base=offset(a);
    const mid=[0,1,2,3,4].map(j=>point(i+j*12+2));
    const tip=point(i+20*3+2);
    const last=offset(tip),again=Math.min(...mid.slice(1).map(offset),last);
    for(let s=0;s<5;s++){
      let b=point(i+s*12+2);
      if(offset(b)>0){
        for(let n=0;n<13;n++){
          const c=a.map((x,j)=>(x+b[j])/2);
          if(offset(c)>0)b=c;else a=c;
        }
        return {base,last,again,r:Math.hypot(a[0]-p[0],a[1]-p[1]),at:a};
      }
      a=b;
    }
    return {base,last,again,r:null};
  });
  groups.push({p,s,sd,mode,blades,sheaths,emergence,n,low:zb-p[2],height,
    root:Math.max(...rise.filter(([z])=>z<.06).map(([,v])=>Math.abs(v))),
    sway:Math.max(...rise.map(([,v])=>v))});
  blades=0;
}};
const replay=process.argv.find(a=>a.startsWith('--replay='))?.slice(9);
if(replay)assert(process.argv.includes('--report'),'历史分支仅留诊断数据');
load('js/wildlands3d',s=>(replay?fs.readFileSync(path.resolve(replay,'wildlands3d.js'),'utf8'):s).replace('flex(m,begin,at,.86,.113);','$& PP.reedAudit.bank(m,F,u,p,at,begin,m.w.length);').replace(/function bankLeaf\(m,p,a,r,h,ink,sd[^)]*\)\{/,'$& PP.reedAudit.leaf(m,arguments[7]);')
  .replace('  function floodLeaf(m,p,a,len,rise,width,arch,sd,base,tip,bed){',`
  function floodLeaf(m,p,a,len,rise,width,arch,sd,base,tip,bed){
    const start=m.p.length;
    qaWideImpl(m,p,a,len,rise,width,arch,sd,base,tip,${oldFans?'null':'bed'});
    if(bed)PP.reedAudit.wide(m,p,sd,len,start);
  }
  function qaWideImpl(m,p,a,len,rise,width,arch,sd,base,tip,bed){`)
  .replace('if(bed)heel[2]=max',oldFans?'if(false)heel[2]=max':'$&')
  .replace('braidBank(m,F);','$& PP.reedAudit.collect(F);')
  .replace('if(basin&&dry){','$& PP.reedAudit.sheath();')
  .replace(/function reeds\(m,p,s,sd,[^)]*\)\{/,'$& PP.reedAudit.begin(); const qaN=m.w.length,qaSource=arguments[4];')
  .replace(/(function reeds\(m,p,s,sd,[^)]*\)\{[\s\S]*?m\.sway=w;)/,'$1 PP.reedAudit.group(m,p,s,sd,qaSource,qaN,m.w.length);'));
// --trace 给近点取景定位实际构造器。只在诊断时记首个接近点和调用栈。
let sources={};
if(process.argv.includes('--trace')){
  for(const method of ['tri','triN']){
    const proto=P.g3.Mesh.prototype,fn=proto[method];
    proto[method]=function(...args){
      const result=fn.apply(this,args);
      const {p,c}=this,j=p.length-9;
      if(p[j]<22||p[j]>29||p[j+1]<20||p[j+1]>29||p[j+2]<-.52||p[j+2]>4.65)return result;
      const red=c[j]>.38&&c[j]>1.35*c[j+1]&&c[j+2]>c[j+1];
      const id=[method,Math.round(p[j]*2),Math.round(p[j+1]*2),this.m[j/3]%32,!!red].join('/');
      if(!sources[id])sources[id]={p:p.slice(j,j+3),rgb:c.slice(j,j+3),red,src:new Error().stack.split('\n').slice(2,8)};
      return result;
    };
  }
}
// 可选 --angles=同位实拍目录。以相机投影重放岸边几处暗叶，从真实面追到构造分支。
const gallery=process.argv.find(a=>a.startsWith('--angles='))?.slice(9),rays=[];
if(gallery){
  const cameras=require(path.resolve(gallery,'places.json')).filter(r=>ids.split(',').includes(r.id)&&['desert','jungle'].includes(r.id));
  const marks={1063:[[450,489],[438,582],[403,478],[492,462],[746,564],[633,461]],967:[[331,520],[640,523],[710,283],[811,381]],1095:[[913,411]],408:[[392,640],[408,665],[373,631],[644,481],[609,523],[699,679],[781,114],[697,439],[691,469],[680,421],[680,477],[673,493],[712,390],[145,371],[534,344],[549,224],[601,780],[1292,118]],
    450:[[34,391],[89,656],[84,602],[1054,139],[1011,151],[867,378],[930,347],[896,406],[968,329],[731,593],[785,656],[422,194]],
    492:[[80,786],[94,794],[121,739],[115,698],[202,654],[529,525],[642,139],[628,169],[663,384],[620,414],[600,370],[760,748],[602,302],[653,376],[622,367],[633,342],[602,181],[644,135]]};
  const boxes=cameras.map(c=>{
    const x=Math.cos(c.yaw),y=Math.sin(c.yaw),b=Math.sin(c.pitch),a=Math.cos(c.pitch);
    const eye=c.eye,K=2.83/1.155,f=(c.h||852)/2/Math.tan((c.fov||Math.PI*78/180)*.5);
    const project=(p,j)=>{
      const u=(p[j]-eye[0])*K,v=(p[j+1]-eye[1])*K,z=p[j+2]-eye[2];
      const ahead=u*x+v*y,depth=a*ahead+b*z;
      return [(c.w||1320)/2+f*(v*x-u*y)/depth,(c.h||852)/2-f*(a*z-b*ahead)/depth,depth];
    };
    return {project,marks:marks[c.sd]||[],sd:c.sd,eye,id:c.id};
  });
  const base=P.g3.Mesh.prototype.sprig;
  P.g3.Mesh.prototype.sprig=function(...args){
    const start=rays.length,v=base.apply(this,args);
    for(let i=start;i<rays.length;i++){
      const a=rays[i],j=a.id*3;
      a.style=args[6];a.m=this.m[j];a.encoded=this.w.slice(j,j+3);
    }
    return v;
  };
  for(const method of ['tri','triN']){
    const proto=P.g3.Mesh.prototype,fn=proto[method];
    proto[method]=function(...args){
      const r=fn.apply(this,args),p=this.p,j=p.length-9,n=j/3;
      if((this.m[n]%32!==P.g3.MAT.leaf&&this.m[n]%32!==P.g3.MAT.flat&&this.m[n]%32!==P.g3.MAT.rock)||p[j+2]<-1.86||p[j+2]>5.649)return r;
      for(const {eye,project,marks,sd} of boxes){
        if(Math.abs(eye[0]-p[j])>5.73||Math.abs(eye[1]-p[j+1])>4.372)continue;
        const a=project(p,j),b=project(p,j+3),c=project(p,j+6);
        if(Math.min(a[2],b[2],c[2])<=0)continue;
        const l=Math.min(a[0],b[0],c[0]),h=Math.max(a[0],b[0],c[0]);
        const u=Math.min(a[1],b[1],c[1]),v=Math.max(a[1],b[1],c[1]);
        const active=marks.filter(([x,y])=>x+17>=l&&x-17<=h&&y+17>=u&&y-17<=v);
        if(!active.length)continue;
        const hits=[];
        const area=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);
        for(const [x,y] of active){
          if(Math.abs(area)<1e-8)continue;
          const u=((b[1]-c[1])*(x-c[0])+(c[0]-b[0])*(y-c[1]))/area;
          const v=((c[1]-a[1])*(x-c[0])+(a[0]-c[0])*(y-c[1]))/area;
          if(u<0||v<0||u+v>1)continue;
          const A=u/a[2],B=v/b[2],C=(1-u-v)/c[2],d=1/(A+B+C);
          const at=[0,1,2].map(k=>(p[j+k]*A+p[j+3+k]*B+p[j+6+k]*C)*d);
          hits.push({x,y,d,at});
        }
        rays.push({sd,active,hits,id:j/9,w:this.w[n],p:p.slice(j,j+9),color:this.c.slice(j,j+3),
          uv:[l,h,u,v],fn:new Error().stack.split('\n').slice(2,8)});
      }
      return r;
    };
  }
}
const D=P.DEST;
for(const id of ids.split(','))for(const season of seasons.split(',')){
  sources={};basin=null;groups=[];margins=[];wide=[];blades=0;rays.length=0;
  terrain=require('./field-ground.cjs')(D,id);
  const mesh=D.build(id,{season,snow:season==='winter',furn:[],deco:[],finishes:{}});
  const faces=mesh.p.length/9,shore=groups.reduce((n,g)=>n+g.n,0);
  const report={id,season,faces,shore,groups,margins};
  if(id==='jungle')report.leaves={n:wide.length,bad:wide.filter(x=>x.lo<=0||x.cross<=0),min:Math.min(...wide.map(x=>x.lo)),middle:Math.min(...wide.map(x=>x.cross))};
  if(basin){
    // 三维高程有重合，再量茎丛与河石的最小外径距离。允许在真正的石面上着生。
    const {shoots,boulders}=basin;
    let gap=Infinity,worst,checks=0;
    for(const b of boulders)for(const s of shoots){
      if(s[2]+s[4]<b[2]||b[2]+b[4]<s[2])continue;
      const separation=Math.hypot(s[0]-b[0],s[1]-b[1])-s[3]-b[3];
      checks++;
      if(separation<gap){gap=separation;worst={b,s};}
    }
    report.rootStone={total:[shoots.length,boulders.length],checks,gap,worst};
  }
  if(gallery){
    fs.writeFileSync(path.join(out,id+'-rays.json'),JSON.stringify(rays,null,2));
  }
  if(process.argv.includes('--trace'))fs.writeFileSync(path.join(out,id+'-source.json'),JSON.stringify(sources,null,2));
  fs.writeFileSync(path.join(out,id+'-'+season+'.json'),JSON.stringify(report,null,2));
  console.log({id,season,faces,shore,clumps:groups.length,
    wind:groups[0]?.sway,tip:groups[0]?.height,root:groups[0]?.root});
  if(!process.argv.includes('--report')){
    assert(groups.length>0,'缺少湿岸植株');
    for(const g of groups){
      // 雨林、绿洲的八叶从单面平带改成折出中脊的两片曲面，每叶 9 面变 22 面。
      // 每个真实枯鞘单算 4 面。茎、花穗与绒毛仍保留旧的单丛约束。
      assert(id==='desert'?g.sheaths>0&&g.sheaths<=8:!g.sheaths,'蒲叶残鞘与生境不符');
      const stem=g.n-(['jungle','desert'].includes(id)?g.blades*(22-9):0)-4*g.sheaths;
      assert(g.blades===8&&stem<=(id==='lake'?320:258)&&stem>=154,'缺少层次或单丛预算冲破');
      if(id==='desert'||id==='jungle'){
        assert(g.emergence.length===8&&g.emergence.every(x=>x.base<-.061&&x.r!=null),'蒲叶根须没有实际出入土 '+g.sd);
        assert(g.emergence.every(x=>x.r<.09),'岸边额外冒出单叶 '+g.sd);
        assert(g.emergence.every(x=>x.again>.002),'已出土的蒲叶扎回岸坡 '+g.sd);
      }
      assert(g.low<-.08&&g.height>1.2&&g.height<4.8,'地形外露或倒伏');
      assert(g.root<.05&&g.sway>.09&&g.sway<.34,'根颈和蒲绒风幅错误');
    }
    if(id==='jungle'){
      assert(report.leaves.n>180&&report.leaves.bad.length===0,'阔叶顶点或重心低于显示地表 '+JSON.stringify(report.leaves.bad.slice(0,2)));
      assert(report.rootStone?.checks>0&&report.rootStone.gap>=0,'茎心与岸石相交，或未取得岸石');
      assert(margins.length>=3,'河道两岸缺少实测的小型径流生境');
      for(const g of margins){
        assert(g.n>0&&g.profile.every(Number.isFinite),'缺少实际细根');
        assert(g.profile[0]<g.ground&&g.profile[1]>g.ground,'根股或叶鞘架空');
        assert(g.distance>1.4&&Math.abs(g.surface-.046)<.065&&Math.abs(g.side-.189)<.065,'岸脚植被越界');
      }
    }
    assert(faces<250000,'场景建模超额');
  }
  global.gc?.();
}
