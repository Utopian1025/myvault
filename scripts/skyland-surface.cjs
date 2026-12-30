'use strict';
// 对完整关卡的可见表面沿三根主轴各取正、反两张正射颜色与深度。
// 远景仍画三维三角网格。着色只用于匹配同一深度的表面，例如塔窗和门柱。
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
function swatches(colors){
  // 五位直方图收掉人眼很难分清的重复色，再按出现频率与色差切分。
  const count=new Uint32Array(32768);
  for(const c of colors)if(c!==65535)count[c]++;
  const bins=[];
  for(let i=0;i<count.length;i++)if(count[i])bins.push(i);
  const split=q=>{
    let weight=0;
    const sum=[0,0,0],squares=[0,0,0];
    for(const i of q){
      const times=Math.sqrt(count[i]);
      weight+=times;
      for(let j=0;j<3;j++){
        const v=i>>(j*5)&31;
        sum[j]+=v*times;squares[j]+=v*v*times;
      }
    }
    let score=-1,axis=0;
    for(let j=0;j<3;j++){
      const error=(squares[j]-sum[j]*sum[j]/weight)*(j===1?1.21:1);
      if(score<error){score=error;axis=j*5;}
    }
    return {weight,q,score,axis,avg:sum.map(v=>Math.round(v/weight*255/31))};
  };
  const pal=[split(bins)];
  while(pal.length<256&&pal.length<bins.length){
    let i=-1;
    for(let k=0;k<pal.length;k++){
      if(pal[k].q.length<=1)continue;
      if(i<0||pal[k].score>pal[i].score)i=k;
    }
    if(i<0)break;
    const {q,axis,weight}=pal[i];
    q.sort((a,b)=>(a>>axis&31)-(b>>axis&31));
    let first=0,cut=0;
    do{first+=Math.sqrt(count[q[cut++]]);}while(first<weight*.5&&cut<q.length-1);
    pal[i]=split(q.slice(0,cut));pal.push(split(q.slice(cut)));
  }
  const palette=Buffer.alloc(3*256),bucket=new Uint8Array(32768);
  pal.forEach(({q,avg},j)=>{
    palette.set(avg,j*3);
    for(const i of q)bucket[i]=j;
  });
  return {palette,bucket};
}
function tintPages(p,c,side){
  if(!side)return Buffer.alloc(0);
  const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<p.length;i++){
    const j=i%3;
    lo[j]=Math.min(lo[j],p[i]);hi[j]=Math.max(hi[j],p[i]);
  }
  // 每幅留一格边距，按各岛自身外接框分配像素。
  const span=hi.map((v,i)=>(v-lo[i])*side/(side-2));
  const scale=span.map(n=>side/n);
  lo.forEach((v,i)=>{lo[i]=v-span[i]/side;});
  const pos=new Float32Array(p.length);
  for(let i=0;i<pos.length;i++)pos[i]=(p[i]-lo[i%3])*scale[i%3]-.5;
  const page=side*side,n=6*page,colors=new Uint16Array(n).fill(65535);
  const depth=new Float32Array(n);
  depth.fill(Infinity,0,3*page);
  depth.fill(-Infinity,3*page);
  function tag(j,k,l,s,t){
    const chan=a=>clamp(Math.round(31*(c[j+a]+s*(c[k+a]-c[j+a])+t*(c[l+a]-c[j+a]))),0,31);
    return chan(0)|(chan(1)<<5)|(chan(2)<<10);
  }
  for(let axis=0;axis<3;axis++){
    const a=(axis+1)%3,b=(axis+2)%3;
    for(let i=0;i<p.length;i+=9){
      const X=pos[i+a],Y=pos[i+b],J=pos[i+a+3],K=pos[i+b+3],U=pos[i+a+6],V=pos[i+b+6];
      const x0=Math.ceil(Math.min(X,J,U)),x1=Math.floor(Math.max(X,J,U));
      if(x0>x1)continue;
      const y0=Math.ceil(Math.min(Y,K,V)),y1=Math.floor(Math.max(Y,K,V));
      if(y0>y1)continue;
      const ax=J-X,ay=K-Y,bx=U-X,by=V-Y,det=ax*by-ay*bx;
      if(Math.abs(det)<1e-8)continue;
      const invert=1/det;
      for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
        const s=((x-X)*by-(y-Y)*bx)*invert,t=(ax*(y-Y)-ay*(x-X))*invert;
        if(s<0||t<0||s+t>1)continue;
        const u=axis*page+x+y*side,v=u+3*page;
        const z=pos[i+axis]*(1-s-t)+pos[i+axis+3]*s+pos[i+axis+6]*t;
        if(z>=depth[u]&&z<=depth[v])continue;
        const color=tag(i,i+3,i+6,s,t);
        if(z<depth[u]){depth[u]=z;colors[u]=color;}
        if(z>depth[v]){depth[v]=z;colors[v]=color;}
      }
    }
  }
  const h=Buffer.alloc(28);
  h.write('DT');h.writeUInt16LE(side,2);
  lo.forEach((v,i)=>h.writeFloatLE(v,4+i*4));
  span.forEach((v,i)=>h.writeFloatLE(v,16+i*4));
  const {palette,bucket}=swatches(colors);
  const index=Buffer.alloc(n),z=Buffer.alloc(n);
  for(let i=0;i<n;i++){
    if(colors[i]===65535)continue;
    index[i]=bucket[colors[i]];
    z[i]=1+clamp(Math.round(254*(depth[i]+.5)/side),0,254);
  }
  return Buffer.concat([h,palette,index,z]);
}
// 只去掉被埋住的连通部件。共点的墙、檐、塔身必须整件保留，不能按单片可见性剪孔。
// 合并同位置的角点后再按三维误差收边，原来按体素取近点会把相邻屋顶连成一张皮。
function envelope(xyz,opt,retain,rebuilt){
  const v=xyz.length/3,wr=opt.generatePositionRemap(xyz,3),indices=new Uint32Array(v);
  const group=wr.slice(),seen=new Uint32Array(v),side=416;
  let radius=0;
  const root=i=>{
    while(group[i]!==i)i=group[i]=group[group[i]];
    return i;
  };
  for(let i=0;i<v;i+=3){
    const a=root(i),b=root(i+1),d=root(i+2);
    const min=Math.min(a,b,d);
    group[a]=group[b]=group[d]=min;
  }
  for(let i=0;i<v;i+=3){
    group[i]=root(i);
    const j=3*i;
    radius=Math.max(radius,Math.sqrt(xyz[j]*xyz[j]+xyz[j+1]*xyz[j+1]+xyz[j+2]*xyz[j+2]));
  }
  function expose(a,b){
    const p=xyz,verts=v;
    const yaw=a*Math.PI/180,tilt=b*Math.PI/180;
    const cs=Math.cos(yaw),sn=Math.sin(yaw),ct=Math.cos(tilt),st=Math.sin(tilt);
    const scale=(side-3)/2/radius,mid=(side-1)*.5;
    const sx=new Float32Array(verts),sy=new Float32Array(verts),sz=new Float32Array(verts);
    for(let i=0,j=0;i<verts;i++,j+=3){
      const x=p[j],y=p[j+1],h=p[j+2],t=cs*x+sn*y;
      sx[i]=mid+scale*(cs*y-sn*x);sy[i]=mid+scale*(st*t-ct*h);sz[i]=ct*t+st*h;
    }
    const z=new Float32Array(side*side).fill(-Infinity),cover=new Uint32Array(side*side).fill(0xffffffff);
    for(let t=0;t<v;t+=3){
      const i=t,j=t+1,k=t+2;
      const x=sx[i],y=sy[i],X=sx[j],Y=sy[j],u=sx[k],v=sy[k];
      const l=Math.max(0,Math.ceil(Math.min(x,X,u))),r=Math.min(side-1,Math.floor(Math.max(x,X,u)));
      if(l>r)continue;
      const lo=Math.max(0,Math.ceil(Math.min(y,Y,v))),hi=Math.min(side-1,Math.floor(Math.max(y,Y,v)));
      if(lo>hi)continue;
      const ax=X-x,ay=Y-y,bx=u-x,by=v-y,det=ax*by-ay*bx;
      if(Math.abs(det)<1e-8)continue;
      const f=1/det;
      for(let row=lo;row<=hi;row++)for(let col=l;col<=r;col++){
        const q=((col-x)*by-(row-y)*bx)*f,w=(ax*(row-y)-ay*(col-x))*f,o=1-q-w;
        if(q<-.00001||w<-.00001||o<-.00001)continue;
        const h=sz[i]*o+sz[j]*q+sz[k]*w,pixel=row*side+col;
        if(h<=z[pixel])continue;
        z[pixel]=h;

        cover[pixel]=i;
      }
    }
    for(let j=0;j<cover.length;j++){
      const i=cover[j];
      if(i!==0xffffffff)seen[group[i]]++;
    }
  }

  for(let j=0;j<8;j++){
    expose(j*45,8);expose(j*45+22.5,34);
    if(j%2===0){expose(j*45-9,-24);expose(j*45+9,67);}
  }
  let keep=0;
  for(let j=0;j<v;j+=3){
    if(rebuilt?.[j/3]||seen[group[j]]<2&&!retain?.(j))continue;
    for(let a=j;a<j+3;a++)indices[keep++]=wr[a];
  }
  return indices.subarray(0,keep);
}

// 将同一属性放在一起。第一次出现的顶点依次编号，面表只存它与下个编号之差。
// 正交投影的深度记录与上一行的差值。全部可无损还原，净空格不参与过滤。
function filterShell(raw){
  const count=raw.readUInt32LE(),n=raw.readUInt32LE(4),dim=raw.readUInt32LE(8);
  const offset=12+count*12,pages=offset+n*2+dim*dim*2;
  const pack=Buffer.from(raw);
  pack[11]=1;
  for(let j=0;j<12;j++){
    let k=12+j*count;
    for(let i=12+j;i<offset;i+=12)pack[k++]=raw[i];
  }
  let next=0;
  for(let i=0;i<n;i++){
    const id=raw.readUInt16LE(offset+i*2),delta=next-id;
    if(id>next||id>=count)throw Error('不连续的飞行面表');
    if(id===next)next++;
    pack[offset+i]=delta;pack[offset+n+i]=delta>>>8;
  }
  if(raw.length>pages){
    const side=raw.readUInt16LE(pages+2),first=pages+796+6*side*side;
    for(let i=first+side;i<raw.length;i++)pack[i]=raw[i]-raw[i-side];
  }
  return pack;
}

module.exports={tintPages,envelope,filterShell};
