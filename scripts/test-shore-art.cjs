// 双视图海岸几何。直接解出实绘水面的水深与展开位置，检查岸线、拼缝和航行范围。
// node scripts/test-shore-art.cjs [证据目录] [可选的 bake-atlas 海岸 PNG 目录]
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const P=require('./load-landscapes.cjs')(vm.createContext({window:{},console,performance}));
const D=P.DEST,M=P.g3.MAT,out=process.argv[2];
const {abs,round,min,max,floor,sin,cos,PI,hypot}=Math;
const key=(x,y)=>x*192+y;
const short=x=>+x.toFixed(5);

// 用实际三角面插值，避开恰好落在网格缝上的点。
function inspector(){
  const bins=new Map();
  function add(a,b,c){
    const dx=b.x-a.x,dy=b.y-a.y,ex=c.x-a.x,ey=c.y-a.y,area=dx*ey-dy*ex;
    assert(area>1e-11,'翻面或零面积 '+JSON.stringify([a,b,c]));
    const triangle={a,b,c,dx,dy,ex,ey,area};
    for(let i=floor(min(a.x,b.x,c.x));i<=floor(max(a.x,b.x,c.x));i++){
      for(let j=floor(min(a.y,b.y,c.y));j<=floor(max(a.y,b.y,c.y));j++){
        const k=key(i,j);
        if(!bins.has(k))bins.set(k,[]);
        bins.get(k).push(triangle);
      }
    }
  }
  function pick(x,y){
    const bucket=bins.get(key(floor(x),floor(y)))||[];
    let hit;
    for(const {a,b,c,dx,dy,ex,ey,area} of bucket){
      const q=x-a.x,r=y-a.y;
      const l=(q*ey-r*ex)/area,t=(r*dx-q*dy)/area,j=1-l-t;
      if(min(j,l,t)<-1e-8)continue;
      const margin=min(j,l,t);
      if(hit&&hit.margin>1e-7&&margin>1e-7)throw Error('海面重叠 '+[x,y]);
      hit={margin,depth:a.depth*j+b.depth*l+c.depth*t,edge:a.edge*j+b.edge*l+c.edge*t};
    }
    return hit;
  }
  return {add,pick};
}

function inspect(id){
  const m=D.build(id,{season:'summer',snow:false}),wl=D.B[id].wl;
  const triangles=m.p.length/9;
  assert(triangles<250000&&triangles>10000,id+' 三角面预算 '+triangles);
  for(const field of ['p','m','c','w','n'])assert(m[field].every(Number.isFinite),id+' '+field);
  const [cx,cy]=D.waterBounds(id),ocean=inspector(),ground=inspector();
  const joints=new Map(),values=new Map(),height=Array(144).fill(-Infinity);
  let body=0,shelf=0,posts=0,vertical=0,maximum=0,maxJoint=0;
  function point(i,bed){
    const x=m.p[i*3],y=m.p[i*3+1],z=m.p[i*3+2];
    if(bed)return {x,y,edge:0,depth:wl-z};
    const r=hypot(x-cx,y-cy),edge=-m.w[i]-32,d=max(0,edge);
    const depth=(.424-m.c[i*3])/.042;
    assert(m.m[i]===M.lake&&edge>=-12.00001&&edge<=28.00001,id+' 海面误带别的交互编号或越界');
    assert(D.inside(x,y,-.12,id),id+' 外延面改变实际浮岛范围 '+[x,y]);
    assert(edge>0?z<wl:abs(z-wl)<.00001,id+' 展开前的液面高程错误');
    const u=x+(x-cx)*d/r,v=y+(y-cy)*d/r;
    const k=round(u*1e5)+','+round(v*1e5);
    const q=values.get(k);
    if(q)maxJoint=max(maxJoint,abs(q.depth-depth),abs(q.edge-edge));
    const a={x:u,y:v,k,depth,edge};
    values.set(k,a);
    return a;
  }
  function link(a,b){
    const dir=a.k<b.k?1:-1,s=dir>0?a.k+'/'+b.k:b.k+'/'+a.k;
    const twin=joints.get(s);
    if(twin){
      assert(!twin.matched&&twin.dir!==dir,id+' 叠边或面方向不一致 '+s);
      twin.matched=true;
    }else joints.set(s,{a,b,dir});
  }
  for(let i=0;i<m.m.length;i+=3){
    const material=m.m[i]%32;
    if(material===M.soil){
      // 海岛表面网格由实际高程生成。滤去瓶罐、地毯等带土壤材质的工坊小件。
      const p=[i,i+1,i+2].map(j=>point(j,true));
      if(p.every(a=>abs(D.surfZ(id,a.x,a.y)+a.depth-wl)<1e-7)){
        const [a,b,c]=p;
        const area=(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
        if(area>1e-10){ground.add(...p);body++;}
      }
    }
    if(material===M.water){
      if(max(m.p[3*i+2],m.p[3*i+5],m.p[3*i+8])-min(m.p[3*i+2],m.p[3*i+5],m.p[3*i+8])>.36)vertical++;
    }
    if(material===M.rock){
      for(let j=3*i;j<3*i+9;j+=3){
        const x=m.p[j],y=m.p[j+1],z=m.p[j+2];
        if(z<wl-2.75||hypot(x-cx,y-cy)<16)continue;
        if(D.inside(x,y,.68,id)||!D.inside(x,y,-.46,id))continue;
        const k=round((Math.atan2(y-cy,x-cx)/2/PI+1)*height.length)%height.length;
        height[k]=max(z-wl,height[k]);
      }
    }
    if(material!==M.lake||m.w[i]>-18)continue;
    const a=point(i),b=point(i+1),c=point(i+2);
    if(max(a.edge,b.edge,c.edge)>0)shelf++;
    else posts++;
    maximum=max(maximum,a.depth,b.depth,c.depth);
    ocean.add(a,b,c);
    link(a,b);link(b,c);link(c,a);
  }
  assert(!vertical,id+' 有整片竖向水帘');
  assert(shelf>291&&posts>500&&body>2000,id+' 液面、背坡或沙床漏绘 '+[shelf,posts,body]);
  let shore=0,open=0;
  for(const {a,b,matched}of joints.values()){
    if(matched)continue;
    if(a.edge>27.99&&b.edge>27.99)open++;
    else if(max(a.depth,b.depth)<1e-5)shore++;
    else throw Error(id+' 液面裂缝 '+JSON.stringify([a,b]));
  }
  assert(shore>51&&open>160,id+' 水边不完整');
  let maxDepth=0,bank=0,dry=0,swim=0;
  for(let i=-8;i<55;i+=.3297)for(let j=-8;j<55;j+=.2776){
    const a=ground.pick(i,j),b=ocean.pick(i,j);
    if(!a)continue;
    if(abs(a.depth)<1e-6)continue;
    if(a.depth<0){
      assert(!b,id+' 上岸后仍有液面 '+[i,j]);dry++;continue;
    }
    if(!b||b.edge>1e-5)throw Error(id+' 漏水 '+[i,j,a.depth]);
    const delta=abs(a.depth-b.depth);
    maxDepth=max(maxDepth,delta);
    if(a.depth<.58)bank++;
    if(a.depth>3.9)swim++;
  }
  let rays=0,drowned=0,crests=0,exposed=0;
  for(let i=0;i<720;i++){
    const a=PI*(i+.5241)/360,c=cos(a),s=sin(a);
    let start=17,end=32;
    while(end-start>.00001){
      const r=.5*(end+start);
      if(D.inside(cx+r*c,cy+r*s,0,id))start=r;
      else end=r;
    }
    for(const d of [.13,.57,1.16,2.1,3.86,7.52,11.72,16.45,21.51,26.31]){
      const x=cx+(end+d)*c,y=cy+(end+d)*s;
      const hit=ocean.pick(x,y);
      if(!hit||hit.edge<0||abs(hit.edge-d)>.144)throw Error(id+' 海天交接段不连续 '+JSON.stringify({x,y,d,hit}));
      rays++;
    }
    const x=cx+(start-.32)*c,y=cy+(start-.32)*s;
    const bed=ground.pick(x,y);
    if(bed&&bed.depth>1.1){
      const h=height[round((i+.5241)/5)%height.length];
      if(h>.087)crests++;
      if(h<-.116)drowned++;
      exposed++;
    }
  }
  const summary={id,triangles,terrain:body,lagoon:posts,fold:shelf,shore,open,maxJoint:short(maxJoint),maxDepthError:short(maxDepth),maxDepth:short(maximum),
    bank,dry,swim,rays,outerReefSamples:exposed,crests,drowned};
  console.log(JSON.stringify(summary));
  assert(maxJoint<.003,id+' 相连的水面顶点属性不一致 '+maxJoint);
  assert(maxDepth<.003,id+' 实绘水深与海底不一致 '+maxDepth);
  assert(bank>179&&swim>530&&dry>800,id+' 浅岸或深槽不足');
  assert(1.0*crests/exposed>.061&&1.0*drowned/exposed>.293,id+' 缺少交替露出和没入水中的礁坡');
  return summary;
}
// 航图的烘焙器用第 0 号调色板索引表示透明。直接读烘焙成果，检查干崖上的细缝。
// 坐标取自 bake-atlas.cjs 的目的地投影，水下落差在纵向有轻微投影偏移。
function checkChart(id,folder){
  const file=path.join(folder,id+'.png'),png=fs.readFileSync(file);
  const w=png.readUInt32BE(16),h=png.readUInt32BE(20),rate=w/62;
  assert(w===h&&Number.isInteger(rate)&&png[24]===8&&png[25]===3,id+' 航图格式');
  const blocks=[];
  for(let i=8;i<png.length;){
    const n=png.readUInt32BE(i),kind=png.toString('ascii',i+4,i+8);
    if(kind==='tRNS')assert.equal(png[i+8],0);
    if(kind==='IDAT')blocks.push(png.subarray(i+8,i+8+n));
    i+=n+12;
  }
  const rows=require('node:zlib').inflateSync(Buffer.concat(blocks));
  assert.equal(rows.length,h*(w+1));
  let land=0,inner=0,gaps=0,first;
  for(let j=0;j<h;j++){
    assert.equal(rows[j*(w+1)],0,'地图 PNG 使用了新的行过滤算法');
    for(let i=0;i<w;i++){
      if(rows[j*(w+1)+1+i]){land++;continue;}
      const x=(i+.5)/rate-7,y=(j+.5)/rate-8;
      if((x-24)**2+(y-24)**2>29**2||!D.inside(x,y,-.052,id))continue;
      if(D.inside(x,y,.733,id))inner++;
      else if(D.surfZ(id,x,y)>=D.B[id].wl+.091)gaps++;
      else continue;
      first??=[i,j];
    }
  }
  const result={id,w,h,land,inner,gaps,first};
  console.log(JSON.stringify(result));
  assert(land>w*h*.36&&!inner&&!gaps,id+' 航图内漏色或干崖外沿断裂 '+JSON.stringify(result));
  return result;
}
const names=['beach','sea'],report=names.map(inspect);
const charts=process.argv[3]&&names.map(id=>checkChart(id,process.argv[3]));
if(out){
  fs.mkdirSync(out,{recursive:true});
  fs.writeFileSync(path.join(out,'mesh.json'),JSON.stringify(report,null,2));
  if(charts)fs.writeFileSync(path.join(out,'charts.json'),JSON.stringify(charts,null,2));
}
