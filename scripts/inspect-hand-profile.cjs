// 查看蒙皮后实际三角形，不用图标或相机前的替代物。可从掌心、腕侧检查连接处和遮挡关系。
// node scripts/inspect-hand-profile.cjs out reeds:R,ridge:L,vent:B cat 0.48 360
'use strict';
const fs=require('node:fs'),path=require('node:path');
const {createCanvas}=require('@napi-rs/canvas');
const R=require('./depth-pose-fixture.cjs')();
const {P,M}=R,{add,sub,mul,length,dot,cross,unit}=P.FOLK_RIG.math;
const [out,tests='reeds:R,reeds:L,vent:B,vent:L',id='cat',time='.48',width='316',mode='light']=process.argv.slice(2);
const n=+width,canvas=createCanvas(4*n,tests.split(',').length*n),ctx=canvas.getContext('2d');
const triple=(v,i)=>[v[i],v[i+1],v[i+2]];
const col={f:[.66,.75,.894],i:[.879,.76,.51],t:[.806,.454,.43],p:[.55,.637,.593],s:[.36,.378,.467],a:[.36,.378,.467]};
function geom(actor,hand){
  const f=actor.frame,g=P.FOLK_BODY.clothPose(f),{t}=g,mesh=new M.Mesh(),tris=[];
  const {I,C,muscle,slots}=t;
  for(let j=0;j<I.length;j+=3){
    const a=I[j]*3,b=I[j+1]*3,c=I[j+2]*3,key=slots[muscle[a/3]];
    if(!/^(?:arm|sleeve|paw|thumb|finger)[RL]/.test(key))continue;
    if(hand!=='B'&&!key.includes(hand))continue;
    const dye=key.startsWith('finger')&&key.endsWith('2')?'i':key[0];
    const vertex=r=>[triple(g.P,r),triple(g.N,r),mode==='parts'?col[dye]:triple(C,r)];
    tris.push([vertex(a),vertex(b),vertex(c)]);
  }
  if(actor.fieldTool&&mode!=='bare'){
    P.DEPTH_HANDS.draw(mesh,actor);
    for(let v=0;v<mesh.p.length;v+=9){
      const vertex=k=>[P.EQUIPMENT.local(f,triple(mesh.p,k)),unit(triple(mesh.n,k)),triple(mesh.c,k)];
      tris.push([vertex(v),vertex(v+3),vertex(v+6)]);
    }
  }
  return tris;
}
function render(tris,hub,side,d,scale,sun,label,x,y){
  const depth=new Float32Array(n*n).fill(-23),pic=ctx.createImageData(n,n),out=pic.data;
  const v=unit(d),Z=Math.abs(v[2])>.98?[1,0,0]:[0,0,1],X=unit(cross(v,Z)),Y=unit(cross(X,v));
  const L=unit(add(add(v,Y,.77),X,-.47)),f=n/scale;
  const project=([point,norm,c])=>{
    const a=sub(point,hub),z=dot(a,v);
    const lum=Math.max(.27,.707+.283*dot(norm,L)+.146*dot(Y,norm));
    return [n/2+dot(a,X)*f,n/2-dot(a,Y)*f,z,...c.map(i=>248*i*lum)];
  };
  for(const tr of tris){
    const [a,b,c]=tr.map(project),x0=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),
      x1=Math.min(n-1,Math.ceil(Math.max(a[0],b[0],c[0]))),y0=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),
      y1=Math.min(n-1,Math.ceil(Math.max(a[1],b[1],c[1])));
    if(x0>x1||y0>y1)continue;
    const u=b[0]-a[0],v=b[1]-a[1],w=c[0]-a[0],r=c[1]-a[1],det=u*r-w*v;
    if(Math.abs(det)<1e-7)continue;
    for(let j=y0;j<=y1;j++)for(let k=x0;k<=x1;k++){
      const xx=k+.5-a[0],yy=j+.5-a[1],s=(r*xx-w*yy)/det,t=(u*yy-v*xx)/det,h=1-s-t;
      if(s<0||t<0||h<0)continue;
      const i=j*n+k,z=h*a[2]+s*b[2]+t*c[2];if(z<depth[i])continue;
      depth[i]=z;
      for(let q=0;q<3;q++)out[4*i+q]=a[q+3]*h+b[q+3]*s+c[q+3]*t;
    }
  }
  for(let j=0;j<n;j++)for(let k=0;k<n;k++){
    const i=j*n+k;
    if(depth[i]<=-22){
      out[4*i]=24;out[4*i+1]=36;out[4*i+2]=42;
    }else{
      let ao=0;
      for(const q of [1,-1,n,-n])for(const a of [1,4,9]){
        const t=(depth[i+a*q]-depth[i])*f/a;
        if(t>.82)ao+=Math.min(.074,(t-.82)*.024);
      }
      for(let q=0;q<3;q++)out[4*i+q]*=1-ao;
    }
    out[4*i+3]=255;
  }
  ctx.putImageData(pic,x,y);
  ctx.font='13px Arial';ctx.fillStyle='#eee';ctx.fillText(label,x+8,y+15);
}
for(const [k,str] of tests.split(',').entries()){
  const [verb,hand='R',ts=time]=str.split(':'),{a}=R.pose(id,verb,+ts),f=a.frame;
  const s=f.rig.style.scale,i=hand==='L'?0:1,j=i?1:-1,h=f.rig.holds?.[i];
  const q=hand==='B'?mul(add(...f.fore),.5):add(f.fore[i],sub(f.wrists[i],f.fore[i]),.25);
  const tris=geom(a,hand),size=(hand==='B'?2.033:1.133)*s;
  const angle=sub(f.eye,q),side=h?.normal||[0,-j,.3];
  for(const [l,v] of [angle,side,[-.21,j,.462],[.71,-j,-1.173]].entries()){
    render(tris,q,j,v,size,null,l?'':str,l*n,k*n);
  }
}
fs.mkdirSync(path.dirname(out),{recursive:true});
fs.writeFileSync(out,canvas.toBuffer('image/png'));
