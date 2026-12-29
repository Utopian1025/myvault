// node scripts/test-port-stalls.cjs 证据目录 [farm,garden,orchard,pasture] [summer,winter] [--islands]
// 日常货物、工作中手袖与人物请另跑 test-port-life112.cjs --crowded。
// 此处看各摊的静态构件接地、来客净空，--islands 还验完整地形中的树枝、路灯和总预算。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const {detached}=require('./surface-contact.cjs');
const {box,tree,query}=require('./nearby-triangles.cjs');
require('node:os').setPriority(12);
const ctx=vm.createContext({window:{},console,performance,Date});
const P=require('./load-landscapes.cjs')(ctx),G=P.g3,D=P.DEST;
// 同一块石材先调底色，再压暖灰转角。错误地把 RGB 再按十六进制解析会得到黑色。
const mix=P.QUARTER.kit.mix,v=mix('#94784d','#688079',.47);
for(const p of [mix(v,v,.313),mix(v,'#000000',0),mix('#ffffff',v,1)]){
  for(let i=0;i<3;i++)assert(v[i]>.1&&Math.abs(p[i]-v[i])<1e-8,'已混合的色板被改黑');
}
const source=fs.readFileSync(path.join(__dirname,'../renderer/js/country3d.js'),'utf8');
vm.runInContext(source.replace('  PP.COUNTRY3D =','  PP.qaYard=yard;PP.COUNTRY3D ='),ctx);
const read=name=>fs.readFileSync(path.join(__dirname,'../renderer/js/'+name+'.js'),'utf8');
vm.runInContext(read('coveRooms'),ctx);
vm.runInContext(read('craftyards').replace('  P.CRAFTYARDS={','  P.qaGoods=(m,p,n,k)=>bits(m,fix(p,0),p,n,k);P.CRAFTYARDS={'),ctx);
const [out,ids=Object.keys(P.COUNTRY3D.stalls).join(','),seasons='summer,winter']=process.argv.slice(2).filter(s=>!s.startsWith('--'));
const full=process.argv.includes('--islands'),report=[],issues=[];
const round=n=>+n.toFixed(5),list=s=>s.split(',');
if(out)fs.mkdirSync(out,{recursive:true});
// 装到最高一托，逐件保留最终网格。容器的底座允许压在布面及板上，侧壁不可与别的瓶、屋柱、蜂箱相穿。
function containers(root,p,base){
  const stock={farm:[86,4],pasture:[4,5],orchard:[7,4],garden:[3,5]}[p.world];
  const kit=P.WINDOWSILLS,parts=[],bag=new G.Mesh(),saved={};
  for(const key of ['glaze','willow']){
    saved[key]=kit[key];
    kit[key]=function(m,f,x,y,z,...args){
      const j=m.p.length;
      saved[key](m,f,x,y,z,...args);
      const faces=[];
      for(let i=j;i<m.p.length;i+=9)
        faces.push(box(m.p.slice(i,i+3),m.p.slice(i+3,i+6),m.p.slice(i+6,i+9)));
      assert(faces.length);
      parts.push({name:key+parts.length,x,y,bottom:z,faces});
    };
  }
  try{P.qaGoods(bag,p,...stock);}finally{Object.assign(kit,saved);}
  if(p.world!=='garden')assert(parts.length>0);
  const cuts={},examples=[];
  function check(item,other,mesh){
    for(const a of item.faces)query(mesh,a,b=>{
      if(other==='rack'&&Math.min(a.Z,b.Z)<=item.bottom+.026)return;
      const id=item.name+'/'+other;
      if(!cuts[id])examples.push({id,object:a.a.map(round),rack:b.a.map(round),ends:[b.b.map(round),b.c.map(round)]});
      cuts[id]=(cuts[id]||0)+1;
    });
  }
  if(p.world==='garden'){
    const faces=[];
    for(let i=0;i<bag.p.length;i+=9){
      const a=box(bag.p.slice(i,i+3),bag.p.slice(i+3,i+6),bag.p.slice(i+6,i+9));
      if(a.Z>2.862)faces.push(a);
    }
    assert(faces.length,'没有洗净的菜');
    parts.push({name:'crop',bottom:2.797,faces});
  }
  for(let i=0;i<parts.length;i++){
    check(parts[i],'rack',root);
    for(let j=0;j<i;j++)check(parts[i],parts[j].name,tree(parts[j].faces));
  }
  const afloat=detached([...base,...bag.p],.019);
  return {count:parts.length,actual:bag.p.length/9,cuts,examples,detached:afloat.length,first:afloat.slice(0,6)};
}
function site(id,season){
  assert(['spring','summer','autumn','winter'].includes(season),'季节参数无效 '+season);
  const p=P.CRAFTYARDS.district(id);assert(p&&P.COUNTRY3D.stalls[id],'工场不存在 '+id);
  const o={season,snowy:season==='winter',snow:season==='winter'};
  const m=new G.Mesh(),h=()=>0,base=new G.Mesh();
  P.CRAFTYARDS.build(base,id,h,o);P.qaYard(m,id,h,o);
  const on=(a,j)=>(a.m[j/3]>>5)===p.pk;
  const take=(a,j)=>a.p.slice(j,j+9),local=[...base.p];
  let leaves=0,channels=0;
  const vine={roots:0,tips:0,creases:0,curves:0,bad:0,minDot:1},joins=new Map();
  const solid=[];
  for(let j=0;j<m.p.length;j+=9)if(on(m,j)){
    local.push(...take(m,j));
    if((m.m[j/3]&31)===G.MAT.leaf){
      leaves++;if(m.w.slice(j/3,j/3+3).every(a=>a>=1048576&&a<2097152))channels++;
      if(id==='orchard'){
        // 木棚上、立柱旁的小叶都按真实顶点验风量和折面，不用开启材质的正面截图代替。
        const edge=t=>[m.p[j+t]-m.p[j],m.p[j+t+1]-m.p[j+1],(m.p[j+t+2]-m.p[j+2])/(2.83/1.155)];
        const [a,b,c]=edge(3),[x,y,z]=edge(6),A=b*z-c*y,B=c*x-a*z,C=a*y-b*x;
        const size=Math.hypot(A,B,C);
        if(size<1e-8)vine.bad++;
        for(let n=0;n<3;n++){
          const k=j+n*3,[u,v,w]=m.n.slice(k,k+3),key=m.p.slice(k,k+3).join(',');
          const d=(A*u+B*v+C*w)/size;
          vine.minDot=Math.min(vine.minDot,d);
          if(!Number.isFinite(d)||d<=0)vine.bad++;
          const code=m.w[k/3]-1048576,style=(code>>12)&15,t=(code>>6)&63,bend=code>>16;
          if(style!==11)vine.bad++;
          if(t===0){vine.roots++;if(bend)vine.bad++;}
          if(t===63){vine.tips++;if(!bend)vine.bad++;}
          const old=joins.get(key),same=old&&Math.hypot(old[0]-u,old[1]-v,old[2]-w)<1e-5;
          if(old&&!same)vine.creases++;
          if(same)vine.curves++;
          joins.set(key,[u,v,w]);
        }
      }
    }
  }
  const keys=[[p.stand,'visitor'],...p.ids.map(n=>{const w=p.work[n];return [p.uv(w.x,w.y),n];})];
  // 与实际定位无关的灯杆不能充当支撑。只查货摊、屋架本身的接触，不借地垫或路砖填缝。
  assert(local.length>base.p.length&&local.length%9===0);
  const free=detached(local,.019);
  const result={id,season,desk:base.p.length/9,roof:(local.length-base.p.length)/9,leaves,channels,
    detached:free.length,loose:free.slice(0,9),clear:[]};
  if(free.length)issues.push([id,season,'悬空',free.slice(0,3)]);
  if(id==='orchard'&&!o.snowy){
    if(!leaves||channels!==leaves)issues.push([id,season,'葡萄缺少叶脉',leaves,channels]);
    result.vine=vine;
    if(!vine.roots||!vine.tips||!vine.curves||vine.creases||vine.bad)issues.push([id,season,'藤叶风量、法线或折角异常',vine]);
  }
  for(let i=0;i<local.length;i+=9)
    solid.push(box(local.slice(i,i+3),local.slice(i+3,i+6),local.slice(i+6,i+9)));
  const root=tree(solid);
  result.goods=containers(root,p,local);
  if(result.goods.detached)issues.push([id,season,'收成悬空',result.goods.detached]);
  if(result.goods.examples.length)issues.push([id,season,'容器穿过别物',result.goods.cuts]);
  for(const [[u,v],name]of keys){
    const pt=(i,z)=>[u+.43*Math.cos(Math.PI*i/12),v+.43*Math.sin(Math.PI*i/12),z];
    let hits=0;
    for(let j=0;j<24;j++){
      const a=pt(j,.105),b=pt(j+1,.105),c=pt(j+1,7.893),d=pt(j,7.893);
      for(const t of [box(a,b,d),box(b,c,d)])query(root,t,()=>hits++);
    }
    if(hits||P.COUNTRY3D.solid(id,u,v,.21))issues.push([id,season,'工位受阻',name,hits]);
    result.clear.push({name,point:[round(u),round(v)],hits});
  }
  if(full){
    const g=D.build(id,o);
    result.island=g.p.length/9;
    if(result.island>=247000)issues.push([id,season,'静模面数',result.island]);
    const part=[],forest=[],foreign=[],through=[];
    const count=D.trees(id).length,lamps=D.lamps(id).length;
    for(let j=0;j<g.p.length;j+=9){
      const pk=g.m[j/3]>>5;
      if(pk!==p.pk&&(pk<D.PK.tree||pk>=D.PK.tree+count)&&(pk<D.PK.lamp||pk>=D.PK.lamp+lamps))continue;
      const f=box(g.p.slice(j,j+3),g.p.slice(j+3,j+6),g.p.slice(j+6,j+9));
      f.pk=pk;f.face=j/9;f.mat=g.m[j/3]&31;
      (pk===p.pk?part:forest).push(f);
    }
    assert.equal(part.length,local.length/9,id+' 实际装配缺失');
    const assembled=tree(part);
    for(const q of forest)query(assembled,q,k=>{
      const to=q.mat===G.MAT.leaf?through:foreign;
      to.push({pk:q.pk,mat:q.mat,desk:k.face,external:q.face,at:q.a.map(round),work:k.a.map(round),corners:[k.b.map(round),k.c.map(round)]});
    });
    result.external={touched:foreign.length,leaves:through.length,first:foreign.slice(0,5),sprigs:through.slice(0,4)};
    if(foreign.length||through.length)issues.push([id,season,'树木或路灯穿面',result.external]);
  }
  console.log(JSON.stringify(result));report.push(result);
}
for(const id of list(ids))for(const season of list(seasons))site(id,season);
if(out)fs.writeFileSync(path.join(out,'shots.json'),JSON.stringify({report,issues},null,2));
if(issues.length){console.error(JSON.stringify(issues));process.exitCode=1;}
