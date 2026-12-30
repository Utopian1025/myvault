// 由关卡实物生成远处实体外壳及飞行净空格。离线工具用 meshoptimizer 1.3.0。
// npm install --ignore-scripts --prefix <工具目录> meshoptimizer@1.3.0，再设置 NODE_PATH。
// node --expose-gc --max-old-space-size=6556 scripts/bake-skylands.cjs renderer/art/flight [home,farm,...]
// 不复制贴图，也不把简化器、关卡大网格或高度图的原始数组带进安装包。
'use strict';
const fs=require('node:fs'),path=require('node:path'),{gzipSync}=require('node:zlib');
const {MeshoptSimplifier:opt}=require('meshoptimizer/simplifier');
const {tintPages,envelope,filterShell}=require('./skyland-surface.cjs');
const {context,load}=require('./isolated-castle.cjs')(),P=require('./load-landscapes.cjs')(context);
load('js/coffee3d');
const names=['home',...Object.keys(P.DEST.B)];
const folder=path.resolve(process.argv[2]||'renderer/art/flight');
const K=2.83/1.155;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const asByte=x=>clamp(Math.round(x*255),0,255);
const dim=88;
function geometry(id){
  const o={season:'spring',snow:false,deco:[],tripping:false,finishes:{},furn:[],pots:null,livePots:true,thermostat:0};
  return id==='home'?P.FORT.build(o):P.DEST.build(id,o);
}
const firs=require('./skyland-crowns.cjs')(P,K);
// 阔叶树按现有叶面聚类。
// 每一蓬以现有叶缘的支撑点围合。源自原树的三维位置、颜色和梢部朝向，
// 随视角互相遮挡，也出现在海里的倒影中。只在离线构建时运行。
function crowns(tree,xyz,tag,c,n,extra){
  const all=xyz.length/3,ids=tree.ids;
  const willow=tree.kind==='willow',acacia=tree.kind==='acacia';
  const count=Math.min(acacia?24:willow?17:15,4+Math.ceil(Math.sqrt(ids.length)*(acacia?.161:.077)));
  const axis=.882;
  const dist=(q,i)=>{
    const x=xyz[i*3]-q[0],y=xyz[i*3+1]-q[1],z=xyz[i*3+2]-q[2];
    return x*x+y*y+z*z*axis;
  };
  const add=i=>[xyz[3*i],xyz[3*i+1],xyz[3*i+2]];
  const cells=[],best=new Float32Array(ids.length).fill(1e6);
  const high=ids.reduce((p,i)=>xyz[p*3+2]>xyz[i*3+2]?p:i);
  let pick=high;
  for(let k=0;k<count;k++){
    const base=add(pick);cells.push({base});
    let far=0;
    for(let j=0;j<ids.length;j++){
      const i=ids[j],v=best[j]=Math.min(dist(base,i),best[j]);
      if(v>far){pick=i;far=v;}
    }
    if(far<.38)break;
  }
  for(let pass=0;pass<4;pass++){
    for(const q of cells){q.set=[];q.x=0;q.y=0;q.z=0;}
    for(const i of ids){
      let choose,near=Infinity;
      for(const q of cells){
        const d=dist(q.base,i);
        if(d<near){choose=q;near=d;}
      }
      choose.set.push(i);
      choose.x+=xyz[3*i];choose.y+=xyz[3*i+1];choose.z+=xyz[3*i+2];
    }
    for(const q of cells){
      const l=q.set.length;
      if(l)q.base=[q.x/l,q.y/l,q.z/l];
    }
  }
  const faces=[],mix=(a,b,t)=>a.map((x,j)=>x+(b[j]-x)*t);
  for(let k=0;k<cells.length;k++){
    const q=cells[k],set=q.set;
    if(set.length<18)continue;
    const middle=q.base,mean=[0,0,0],range=[0,0,0];
    for(const i of set)for(let t=0;t<3;t++){
      const d=xyz[3*i+t]-middle[t];range[t]+=d*d;mean[t]+=c[i*3+t];
    }
    for(let t=0;t<3;t++){range[t]=Math.max(.03,Math.sqrt(range[t]/set.length));mean[t]/=set.length;}
    const tip=(x,y,z)=>{
      const normal=[x,y,z];
      let reach=-1e7,chosen;
      for(const i of set){
        const a=(xyz[3*i]-middle[0])/range[0],b=(xyz[3*i+1]-middle[1])/range[1],d=(xyz[3*i+2]-middle[2])/range[2];
        const score=x*a+y*b+z*d-.111*(a*a+b*b+d*d);
        if(score>reach){chosen=i;reach=score;}
      }
      const d=add(chosen),mixPoint=middle.map((v,t)=>v+normal[t]*range[t]*1.66);
      const hue=mix(mean,c.slice(chosen*3,chosen*3+3),acacia?.519:.35);
      // 合欢的透光来自一簇簇细叶间的间隙。大伞盖不能把低处的枯枝也染成荧黄色。
      const tint=hue.map((a,t)=>Math.min(1,a*(acacia?.926+.116*z:1.028+.14*z+(t===1?.036:0))));
      const p=mix(d,mixPoint,acacia?.621:.544);
      // 伞形合欢高处遇光，枝间留天。簇顶向外展开，各簇下缘向自己的枝心收进，
      // 不能把所有离散羽片之间的空处一起封起来。只改远行的离线网格。
      if(acacia){
        const phase=tag*12.41+k*5.73;
        const spread=.823+.061*Math.sin(phase)+.062*Math.sin(x*6.32+y*7.813+phase);
        const pull=z<-.9?.56:spread;
        p[0]=middle[0]+pull*(p[0]-middle[0]);
        p[1]=middle[1]+pull*(p[1]-middle[1]);
        p[2]=middle[2]+(z<-.9?.677:.853)*(p[2]-middle[2]);
      }
      if(z===-1&&!acacia){
        p[0]+=(tree.root[0]-24-p[0])*.52;
        p[1]+=(tree.root[1]-24-p[1])*.52;
      }
      const N=mix(normal,n.slice(chosen*3,chosen*3+3),.265);
      N[2]+=.396;
      if(p.some((v,j)=>Math.abs(v-middle[j])>3.6))return -1;
      return all+extra.push({p,tint,N})-1;
    };
    const top=tip(0,0,1),low=tip(0,0,-1),count=7,ring=[];
    for(let j=0;j<count;j++){
      const a=j*2*Math.PI/count+tag*4.723+k*3.614;
      ring.push(tip(Math.cos(a),Math.sin(a), .181*Math.sin(a*3.-k)));
    }
    if(top<0||low<0||ring.some(q=>q<0))continue;
    for(let j=0;j<count;j++){
      const a=ring[j],b=ring[(j+1)%count];
      if(!acacia){faces.push(a,b,top,b,a,low);continue;}
      const t=(j+3*k+tag)%count;
      if(t!==2)faces.push(a,b,top);
      if(t!==2&&t!==5)faces.push(b,a,low);
    }
  }
  return faces;
}

function canopies(id,xyz,m,c,n,small,extra,placed){
  const forest=P.DEST.trees(id),first=P.DEST.PK.tree,groups=new Map();
  if(!forest?.length)return small;
  for(let i=0;i<m.length;i++){
    const index=(m[i]>>5)-first,f=forest[index];
    if(!f||!f[2]||(m[i]&31)!==P.g3.MAT.leaf||xyz[3*i+2]*K<(f[3]||0)+4.37)continue;
    if(!groups.has(index))groups.set(index,{kind:f[2],ids:[],tri:0,root:f});
    groups.get(index).ids.push(i);
  }
  for(const i of small){
    const q=groups.get((m[i]>>5)-first);if(q&&(m[i]&31)===8)q.tri+=1/3;
  }
  const parts=[...placed.values()].map(tree=>firs.build(tree,xyz,c,extra));
  for(const [index,q]of groups){
    if(placed.has(index)||q.ids.length<160||q.tri>300&&q.kind!=='birch'&&q.kind!=='acacia')continue;
    const leaves=crowns(q,xyz,index,c,n,extra);
    if(leaves.length)parts.push(leaves);
  }
  const out=new Uint32Array(parts.reduce((z,r)=>z+r.length,small.length));out.set(small);
  let off=small.length;
  for(const r of parts){out.set(r,off);off+=r.length;}
  return out;
}

// 位置焊接只服务于简化。回写转折时按岩面朝向重新选原模型同一位置的法线与层色，
// 不能把第一个相逢的上表面法线涂到它下面的阴面。顶点位置、三角形和净空不动。
function splitLedges(small,xyz,n,m,w){
  const rock=P.g3.MAT.rock,touched=new Map();
  const shore=i=>w[i]<-2000&&(m[i]&31)===rock;
  for(const i of small)if(shore(i))touched.set(i,[]);
  if(!touched.size)return;
  const weld=opt.generatePositionRemap(xyz,3);
  for(let i=0;i<m.length;i++)if(shore(i)){
    const group=touched.get(weld[i]);
    if(!group)continue;
    const j=3*i;
    if(group.some(q=>n[j]*n[3*q]+n[j+1]*n[3*q+1]+n[j+2]*n[3*q+2]>.978))continue;
    group.push(i);
  }
  for(let t=0;t<small.length;t+=3){
    if(!touched.has(small[t])&&!touched.has(small[t+1])&&!touched.has(small[t+2]))continue;
    const a=3*small[t],b=3*small[t+1],d=3*small[t+2];
    const X=xyz[b]-xyz[a],Y=xyz[b+1]-xyz[a+1],Z=xyz[b+2]-xyz[a+2];
    const U=xyz[d]-xyz[a],V=xyz[d+1]-xyz[a+1],W=xyz[d+2]-xyz[a+2];
    const x=Y*W-Z*V,y=Z*U-X*W,z=X*V-Y*U,s=1/(Math.hypot(x,y,z)||1);
    const score=q=>Math.abs(x*n[3*q]+y*n[3*q+1]+z*n[3*q+2])*s;
    for(let j=t;j<t+3;j++){
      const group=touched.get(small[j]);
      if(!group||group.length<2)continue;
      let best=score(small[j])+.092;
      if(best>=1)continue;
      for(const q of group){
        const dot=score(q);
        if(dot>best){best=dot;small[j]=q;}
      }
    }
  }
}

function bake(id){
  const mesh=geometry(id),{p,c,m,n,w}=mesh,v=p.length/3;
  const planted=!['home','metro','sea','antarctic'].includes(id),fir=firs.sample(mesh,planted?P.DEST.trees(id):null);
  const xyz=new Float32Array(p.length),zmap=new Uint8Array(dim*dim),low=new Uint8Array(dim*dim);
  const bounds=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity];
  for(let j=0;j<p.length;j++){
    const k=j%3;
    if(!Number.isFinite(p[j]))throw Error(id+' 无效点 '+j);
    bounds[k]=Math.min(bounds[k],p[j]);bounds[k+3]=Math.max(bounds[k+3],p[j]);
    xyz[j]=k===2?p[j]/K:p[j]-24;
  }
  // 保守栅格化所有立面、伞盖和屋顶。格边缘与瘦长三角形同样记录。
  const side=dim/2;
  for(let j=0;j<p.length;j+=9){
    const al=xyz[j]+side,ar=xyz[j+3]+side,at=xyz[j+6]+side;
    const bl=xyz[j+1]+side,br=xyz[j+4]+side,bt=xyz[j+7]+side;
    const left=Math.max(0,Math.floor(Math.min(al,ar,at))),right=Math.min(dim-1,Math.floor(Math.max(al,ar,at)));
    const top=Math.max(0,Math.floor(Math.min(bl,br,bt))),bot=Math.min(dim-1,Math.floor(Math.max(bl,br,bt)));
    const h=clamp(64+Math.ceil(Math.max(p[j+2],p[j+5],p[j+8])),1,255);
    const l=clamp(96+Math.floor(Math.min(p[j+2],p[j+5],p[j+8])),1,255);
    for(let y=top;y<=bot;y++)for(let x=left;x<=right;x++){
      const k=y*dim+x;
      if(h<=zmap[k]&&low[k]&&low[k]<=l)continue;
      if(right-left>2||bot-top>2){
        // 三个边法线投影，去掉包围盒外角的虚假山墙。
        const ax=ar-al,ay=br-bl,bx=at-ar,by=bt-br,cx=al-at,cy=bl-bt;
        const f=ax*(y+.5-bl)-ay*(x+.5-al),g=bx*(y+.5-br)-by*(x+.5-ar),r=cx*(y+.5-bt)-cy*(x+.5-at);
        const s=(ax*by-ay*bx)<0?-1:1;
        if(f*s<-.501*(Math.abs(ax)+Math.abs(ay))||g*s<-.501*(Math.abs(bx)+Math.abs(by))||r*s<-.501*(Math.abs(cx)+Math.abs(cy)))continue;
      }
      zmap[k]=Math.max(h,zmap[k]);low[k]=Math.min(low[k]||255,l);
    }
  }
  const target=Number(process.env.SKY_SHELL_TRIS)||(id==='home'?31600:id==='metro'?17400:9510);
  // 斜檐下的窗可能在离线取景中被雨棚完全遮住。用玻璃材质保住夜间亮窗的完整轮廓。
  const seen=envelope(xyz,opt,id==='home'?j=>(m[j]&31)===P.g3.MAT.glass:null,fir.mask);
  // 贴近海面经过的三个高岸，主城区、岩壁、下垂植物各有自己的误差预算。
  // 以高塔定出的相对误差会把低于树冠的海堤和细小的两条瀑布一起删掉。
  const reserve={metro:[16300,5510,8310],lake:[8850,4100,7730],brook:[9230,2410,2280],home:[28100,5010,1540],
    farm:[7970,2040,1130],orchard:[8030,2140,1490],coffee:[8610,2250,1630],savanna:[9640,2230,1450],
    forest:[7330,2420,1590],jungle:[7390,2390,1420]}[id];
  const reduce=(index,limit,prune=true)=>opt.simplify(index,xyz,3,Math.min(index.length,limit*3),1,
    [...(prune?['Prune']:[]),'RegularizeLight','Permissive','Sparse']);
  let small,error;
  if(reserve){
    const sections=[[],[],[],[]];
    for(let q=0;q<seen.length;q+=3){
      const a=seen[q],b=seen[q+1],d=seen[q+2];
      const lower=[a,b,d].find(i=>w[i]<-2000);
      const mat=lower!=null?m[lower]&31:0;
      // 岩床三角数变化不应让邻区的玻璃面被随机折叠。单独保留城堡整扇窗和温室的边界。
      const pane=id==='home'&&(m[a]&31)===P.g3.MAT.glass;
      const cell=pane?3:lower==null?0:mat===P.g3.MAT.water||mat===P.g3.MAT.bark?3:mat===P.g3.MAT.rock?1:2;
      sections[cell].push(a,b,d);
    }
    const layers=sections.map((ids,i)=>!ids.length||i===3?[Uint32Array.from(ids),0]:
      reduce(Uint32Array.from(ids),reserve[i],i!==2));
    error=Math.max(...layers.map(a=>a[1]));
    small=new Uint32Array(layers.reduce((n,[a])=>n+a.length,0));
    let cursor=0;
    for(const [a] of layers){small.set(a,cursor);cursor+=a.length;}
  }else [small,error]=reduce(seen,target);
  const degree={home:320,metro:288,academy:224,farm:192,garden:192,orchard:192,pasture:192,brook:192,coffee:192}[id]||128;
  const tiles=tintPages(xyz,c,Number(process.env.SKY_SHELL_PIXELS??degree));
  if(!small.length)throw Error(id+' 没有外壳');
  const extra=[];
  if(planted)small=canopies(id,xyz,m,c,n,small,extra,fir.placed);
  splitLedges(small,xyz,n,m,w);
  const remap=new Map(),tri=Buffer.alloc(small.length*2);
  for(let j=0;j<small.length;j++){
    const i=small[j];
    if(!remap.has(i))remap.set(i,remap.size);
    tri.writeUInt16LE(remap.get(i),j*2);
  }
  if(remap.size>65535)throw Error(id+' 远景顶点数过多');
  const count=remap.size,vertex=Buffer.alloc(count*12);
  for(const [i,a] of remap){
    const j=3*i,k=12*a;
    if(i>=v){
      const {p,tint,N,mat=P.g3.MAT.leaf}=extra[i-v];
      for(let q=0;q<3;q++){
        vertex.writeInt16LE(Math.round(p[q]*128),k+2*q);
        vertex[k+6+q]=asByte(tint[q]);
      }
      const h=Math.hypot(...N)||1;
      vertex[k+9]=asByte(.5+.5*N[0]/h);vertex[k+10]=asByte(.5+.5*N[1]/h);
      vertex[k+11]=mat|(N[2]<0?32:0);
      continue;
    }
    for(let q=0;q<3;q++){
      vertex.writeInt16LE(Math.round(xyz[j+q]*128),k+2*q);
      vertex[k+6+q]=asByte(c[j+q]);
    }
    const h=Math.hypot(n[j],n[j+1],n[j+2])||1;
    vertex[k+9]=asByte(.5+.5*n[j]/h);
    vertex[k+10]=asByte(.5+.5*n[j+1]/h);
    vertex[k+11]=(m[i]&31)|(n[j+2]<0?32:0);
  }
  const header=Buffer.alloc(12);
  header.writeUInt32LE(count);header.writeUInt32LE(small.length,4);header.writeUInt32LE(dim,8);
  const zip=gzipSync(filterShell(Buffer.concat([header,vertex,tri,zmap,low,tiles])),{level:9});
  const js='// Generated by scripts/bake-skylands.cjs\ndocument.currentScript.skyland="'+zip.toString('base64')+'";\n';
  fs.mkdirSync(folder,{recursive:true});
  fs.writeFileSync(path.join(folder,id+'.js'),js);
  console.log([id,v/3,small.length/3,count,'fir',fir.placed.size,'err',+error.toFixed(4),bounds.map(x=>+x.toFixed(1)).join('/'),zip.length].join(' '));
}
(async()=>{
  await opt.ready;require('node:os').setPriority(13);
  for(const id of process.argv[3]?.split(',')||names){
    if(!names.includes(id))throw Error(id);
    bake(id);global.gc?.();
  }
})();
