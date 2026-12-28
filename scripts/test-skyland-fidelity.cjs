// node --expose-gc scripts/test-skyland-fidelity.cjs out [home,farm,metro|all] [dir1,dir2] [--plates]
// 将完整关卡和实际发货网格从相同的角度投影，比较外轮廓、遮挡、色块、法线。
// 诊断平面图只在 --plates 时需要 @napi-rs/canvas。最终效果应以硬件航行实拍为准。
'use strict';
const fs=require('node:fs'),path=require('node:path'),{gunzipSync}=require('node:zlib');
const {context,load}=require('./isolated-castle.cjs')(),P=require('./load-landscapes.cjs')(context);
load('js/coffee3d');load('js/airways');
const [out,list='home,farm,metro',folders='renderer/art/flight']=process.argv.slice(2);
const shots=process.argv.includes('--plates');
const K=2.83/1.155,side=384;
const dirs=folders.split(','),views=[[32,3],[106,18],[227,11],[298,-19],[9,48],[174,58]];
const unpack=(folder,id)=>{
  const file=path.join(folder,id+'.js'),s=fs.readFileSync(file,'utf8');
  const zip=gunzipSync(Buffer.from(/\.skyland="([\w+/=]+)"/.exec(s)[1],'base64'));
  const payload=zip.buffer.slice(zip.byteOffset,zip.byteOffset+zip.byteLength);
  const {ink}=P.AIRWAYS.decode(P.AIRWAYS.get(id),payload);
  const buf=Buffer.from(payload);
  const nv=buf.readUInt32LE(),len=buf.readUInt32LE(4),size=buf.readUInt32LE(8);
  if(!nv||nv>65535||len%3||buf.length<12+nv*12+len*2+size*size*2)throw Error('文件不完整 '+file);
  const p=new Float32Array(nv*3),c=new Float32Array(nv*3),n=new Float32Array(nv*3);
  for(let a=0;a<nv;a++){
    const k=12+a*12,j=a*3;
    for(let q=0;q<3;q++){
      p[j+q]=buf.readInt16LE(k+q*2)/128;
      c[j+q]=buf[k+6+q]/255;
    }
    const x=n[j]=buf[k+9]/127.5-1,y=n[j+1]=buf[k+10]/127.5-1;
    n[j+2]=(buf[k+11]&32?-1:1)*Math.sqrt(Math.max(0,1-x*x-y*y));
  }
  const ix=new Uint16Array(len);
  for(let i=0;i<len;i++){
    ix[i]=buf.readUInt16LE(12+nv*12+i*2);
    if(ix[i]>=nv)throw Error('面索引越界 '+file+' '+i);
  }
  return {p,c,n,ix,ink:process.argv.includes('--plain')?null:ink,bytes:s.length,tri:len/3};
};
function original(id){
  const o={season:'spring',snow:false,deco:[],tripping:false,finishes:{},furn:[],pots:null,livePots:true,thermostat:0};
  const {p:src,c,n}=id==='home'?P.FORT.build(o):P.DEST.build(id,o);
  const p=new Float32Array(src.length),ix=new Uint32Array(p.length/3);
  let radius=0;
  for(let j=0;j<p.length;j+=3){
    p[j]=src[j]-24;p[j+1]=src[j+1]-24;p[j+2]=src[j+2]/K;
    radius=Math.max(radius,Math.sqrt(p[j]*p[j]+p[j+1]*p[j+1]+p[j+2]*p[j+2]));
    ix[j/3]=j/3;
  }
  return {p,c:new Float32Array(c),n:new Float32Array(n),ix,tri:ix.length/3,radius};
}
// 在每个阳面和背面各采一幅二维色表。与 skylands.js 同一深度判据，
// 此处不加入日照、雾和 mip，以免环境亮度掩盖模型自身的色差。
function inkAt(q,j,nx,ny,nz,p,pc){
  const {index,depth,side,low,extent,colors}=q;
  const w=nx*nx+ny*ny+nz*nz;
  if(w<=1e-18)return;
  const X=(p[0]-low[0])/extent[0],Y=(p[1]-low[1])/extent[1],Z=(p[2]-low[2])/extent[2];
  let sum=0,r=0,g=0,b=0;
  function sample(ax,x,y,z,d){
    const mul=d*d/w;
    if(mul<.001)return;
    const u=Math.max(0,Math.min(side-1.001,x*side-.5)),v=Math.max(0,Math.min(side-1.001,y*side-.5));
    const xx=u|0,yy=v|0,t=u-xx,k=v-yy;
    let red=0,green=0,blue=0,h=0;
    const start=(ax+(d<0?0:3))*side*side+yy*side+xx;
    for(let b=0;b<2;b++)for(let a=0;a<2;a++){
      const addr=start+b*side+a;
      const frac=(a?t:1-t)*(b?k:1-k);
      h+=depth[addr]*frac;
      const o=3*index[addr];
      red+=colors[o]*frac;green+=colors[o+1]*frac;blue+=colors[o+2]*frac;
    }
    if(h<.765)return;
    const e=Math.abs((h-1)/254-z)*extent[ax];
    const a=Math.max(0,Math.min(1,(e-.23)/.89));
    const f=(1-a*a*(3-2*a))*mul;
    sum+=f;r+=red*f;g+=green*f;b+=blue*f;
  }
  sample(0,Y,Z,X,nx);sample(1,Z,X,Y,ny);sample(2,X,Y,Z,nz);
  pc[j]+=.94*(r/255-pc[j]*sum);pc[j+1]+=.94*(g/255-pc[j+1]*sum);pc[j+2]+=.94*(b/255-pc[j+2]*sum);
}
function raster(mesh,radius,a,b){
  const {p,c,n,ix}=mesh,verts=p.length/3;
  const yaw=a*Math.PI/180,tilt=b*Math.PI/180;
  const cs=Math.cos(yaw),sn=Math.sin(yaw),ct=Math.cos(tilt),st=Math.sin(tilt);
  const scale=(side-3)/2/radius,mid=(side-1)*.5;
  const sx=new Float32Array(verts),sy=new Float32Array(verts),sz=new Float32Array(verts);
  for(let i=0,j=0;i<verts;i++,j+=3){
    const x=p[j],y=p[j+1],h=p[j+2],t=cs*x+sn*y;
    sx[i]=mid+scale*(cs*y-sn*x);sy[i]=mid+scale*(st*t-ct*h);sz[i]=ct*t+st*h;
  }
  const z=new Float32Array(side*side).fill(-Infinity),pc=new Float32Array(side*side*3),pn=new Float32Array(side*side*3);
  const normals=mesh.ink?new Float32Array(pc.length):null;
  for(let t=0;t<ix.length;t+=3){
    const i=ix[t],j=ix[t+1],k=ix[t+2];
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
      const h=sz[i]*o+sz[j]*q+sz[k]*w,t=row*side+col;
      if(h<=z[t])continue;
      z[t]=h;
      const off=t*3;
      if(normals){
        const a=j*3,b=i*3,c=k*3;
        const ax=p[a]-p[b],ay=p[a+1]-p[b+1],az=p[a+2]-p[b+2],bx=p[c]-p[b],by=p[c+1]-p[b+1],bz=p[c+2]-p[b+2];
        const x=ay*bz-az*by,y=az*bx-ax*bz,h=ax*by-ay*bx;
        const s=x*ct*cs+y*ct*sn+h*st<0?-1:1;
        normals[off]=x*s;normals[off+1]=y*s;normals[off+2]=h*s;
      }
      for(let a=0;a<3;a++){
        const A=i*3+a,B=j*3+a,C=k*3+a;
        pc[off+a]=c[A]*o+c[B]*q+c[C]*w;
        pn[off+a]=n[A]*o+n[B]*q+n[C]*w;
      }
      const sc=1/(Math.hypot(pn[off],pn[off+1],pn[off+2])||1);
      for(let a=0;a<3;a++)pn[off+a]*=sc;
    }
  }
  const tint=!mesh.ink?null:[0,0,0];
  if(tint)for(let y=0;y<side;y++)for(let x=0;x<side;x++){
    const i=y*side+x,d=z[i],j=i*3;
    if(d===-Infinity)continue;
    const lateral=(x-mid)/scale,up=(y-mid)/scale,f=up*st+d*ct;
    tint[0]=f*cs-lateral*sn;tint[1]=f*sn+lateral*cs;tint[2]=-ct*up+st*d;
    inkAt(mesh.ink,j,normals[j],normals[j+1],normals[j+2],tint,pc);
  }
  return {z,pc,pn};
}
function compare(a,b){
  let all=0,both=0,extra=0,holes=0,deep=0,wrongFace=0,dye=0,high=0;
  for(let i=0;i<a.z.length;i++){
    if(a.z[i]===-Infinity&&b.z[i]===-Infinity)continue;
    all++;
    if(a.z[i]===-Infinity){extra++;continue}
    if(b.z[i]===-Infinity){holes++;continue}
    both++;
    const diff=Math.abs(a.z[i]-b.z[i]);
    if(diff>1.32)deep++;
    let dot=0,d=0;
    for(let j=i*3;j<i*3+3;j++){
      dot+=a.pn[j]*b.pn[j];
      d+=Math.abs(a.pc[j]-b.pc[j]);
    }
    if(dot<.574)wrongFace++;
    if(d>.512)high++;
    dye+=d/3;
  }
  if(!all||!both)throw Error('未投影到岛屿');
  return {iou:both/all,holes:holes/all,extra:extra/all,deep:deep/both,wrongFace:wrongFace/both,mae:dye/both,high:high/both};
}
function plate(ctx,x,y,{z,pc,pn}){
  const tile=ctx.createImageData(side,side),dst=tile.data;
  for(let i=0;i<z.length;i++){
    const j=i*3,d=i*4;
    if(z[i]===-Infinity){
      dst[d]=192;dst[d+1]=213;dst[d+2]=217;
    }else{
      const sun=Math.max(0,-pn[j]*.415+pn[j+1]*.483+pn[j+2]*.769);
      const lum=.773+.332*sun+.131*pn[j+2];
      for(let k=0;k<3;k++)dst[d+k]=Math.min(255,255*(pc[j+k]*lum+.016*(k+1)*(1-sun)));
    }
    dst[d+3]=255;
  }
  ctx.putImageData(tile,x,y);
}
function survey(id){
  const full=original(id),shells=dirs.map(p=>unpack(p,id)),rows=dirs.map(()=>[]);
  const canvas=shots&&require('@napi-rs/canvas').createCanvas((dirs.length+1)*side,views.length*side);
  const ctx=canvas&&canvas.getContext('2d');
  for(let j=0;j<views.length;j++){
    const args=[full.radius,...views[j]];
    const anchor=raster(full,...args);
    if(shots)plate(ctx,0,j*side,anchor);
    for(let i=0;i<shells.length;i++){
      const p=raster(shells[i],...args);
      if(shots)plate(ctx,(i+1)*side,j*side,p);
      rows[i].push(compare(anchor,p));
    }
  }
  if(shots)fs.writeFileSync(path.join(out,id+'.png'),canvas.toBuffer('image/png'));
  const results=rows.map((v,i)=>{
    const avg={};
    for(const k of Object.keys(v[0]))avg[k]=+(v.reduce((a,q)=>a+q[k],0)/v.length).toFixed(5);
    const {iou,holes,deep,wrongFace,mae,high}=avg;
    console.log([id,i+1,full.tri,shells[i].tri,shells[i].bytes,iou,holes,deep,wrongFace,mae,high].join(' '));
    return {dir:path.basename(dirs[i]),bytes:shells[i].bytes,tri:shells[i].tri,avg,v};
  });
  return {id,full:full.tri,results};
}
function main(){
  fs.mkdirSync(out,{recursive:true});
  require('node:os').setPriority(13);
  const entries=list==='all'?['home',...Object.keys(P.DEST.B)]:list.split(',');
  const report={dirs:dirs.map(k=>path.basename(k)),views,samples:[]};
  console.log('world set source reduced bytes iou missing depth normal color severe');
  for(const id of entries){
    report.samples.push(survey(id));
    fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
    global.gc?.();
  }
}
main();
