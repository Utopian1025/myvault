// node scripts/test-tide-shell.cjs [目录] [home,brook,metro,beach,sea,lake] [--audit] [--near]
// 读真实远岛压缩网格，按栈桥路径和车内角色的双眼位置验收入口净空。
// 只测桥头附近的眼高通道。远山、路边树、门拱及后方建筑仍应保留。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {gunzipSync}=require('node:zlib');
const {P,load,pet}=require('./shared-pose-fixture.cjs')();
require('node:os').setPriority(14);
for(const mod of ['airways','tideway','tideStop','tideBridge','tideCar','tideRide','tideView'])load(mod);
const {AIRWAYS:A,TIDEWAY:T,TIDE_VIEW:V,TIDE_RIDE:R,TIDE_CAR:C}=P;
const {cos,sin,abs,max,min,PI}=Math,K=T.K;
const folder=path.resolve(process.argv[2]||'renderer/art/flight');
const tags=new Map(Object.entries(P.g3.MAT).map(([k,i])=>[i,k]));
const selected=(process.argv[3]||T.stops.map(s=>s.key).join(',')).split(',');
const heroes=(process.argv.find(a=>a.startsWith('--pets='))?.split('=')[1]||'cat,chick,polarbear').split(',');
const audit=process.argv.includes('--audit');
function fromIsland(st){
  const {P:W,context,load}=require('./isolated-castle.cjs')();
  require('./load-landscapes.cjs')(context);
  load('js/coffee3d');
  const o={season:'spring',snow:false,deco:[],tripping:false,finishes:{},furn:[],pots:null,livePots:true,thermostat:0};
  const id=st.key,b=st.berth,m=id==='home'?W.FORT.build(o):W.DEST.build(id,o);
  const tri=[],p=j=>[m.p[j],m.p[j+1],m.p[j+2]];
  for(let j=0;j<m.p.length;j+=9){
    const a=p(j),q=p(j+3),c=p(j+6);
    if(min(a[0],q[0],c[0])>b.u+15||max(a[0],q[0],c[0])<b.u-15||
       min(a[1],q[1],c[1])>b.v+15||max(a[1],q[1],c[1])<b.v-15)continue;
    const mat=tags.get(m.m[j/3]&31);
    const lo=a.map((v,i)=>min(v,q[i],c[i])),hi=a.map((v,i)=>max(v,q[i],c[i]));
    tri.push({a,b:q,c,lo,hi,mat,pick:m.m[j/3]>>5});
  }
  return tri;
}
function terrain(s){
  const src=fs.readFileSync(path.join(folder,s.key+'.js'),'utf8');
  const raw=gunzipSync(Buffer.from(src.match(/currentScript\.skyland="([A-Za-z0-9+/=]+)"/)[1],'base64'));
  const {faces,nodes}=A.decode(s,raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length));
  const view=new DataView(nodes.buffer,nodes.byteOffset,nodes.byteLength),tri=[];
  const p=i=>[24+view.getInt16(i*12,true)/128,24+view.getInt16(i*12+2,true)/128,view.getInt16(i*12+4,true)*K/128];
  for(let j=0;j<faces.length;j+=3){
    const a=p(faces[j]),b=p(faces[j+1]),c=p(faces[j+2]);
    const mat=tags.get(nodes[12*faces[j]+11]&31);
    const lo=a.map((v,i)=>min(v,b[i],c[i])),hi=a.map((v,i)=>max(v,b[i],c[i]));
    tri.push({a,b,c,lo,hi,mat});
  }
  return tri;
}
function hit(eye,dir,t){
  const {a,b,c}=t;
  const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],X=c[0]-a[0],Y=c[1]-a[1],Z=c[2]-a[2];
  const i=dir[1]*Z-dir[2]*Y,j=dir[2]*X-dir[0]*Z,k=dir[0]*Y-dir[1]*X;
  const det=i*x+j*y+k*z;
  if(abs(det)<1e-10)return Infinity;
  const u=eye[0]-a[0],v=eye[1]-a[1],w=eye[2]-a[2],s=(u*i+v*j+w*k)/det;
  if(s<0||s>1)return Infinity;
  const h=v*z-w*y,H=w*x-u*z,q=u*y-v*x,r=(dir[0]*h+dir[1]*H+dir[2]*q)/det;
  if(r<0||r+s>1)return Infinity;
  const d=(X*h+Y*H+Z*q)/det;
  return d>.003&&d<=1?d:Infinity;
}
function probe(st){
  const b=st.berth,dx=cos(b.out),dy=sin(b.out);
  const all=process.argv.includes('--near')?fromIsland(st):terrain(st.island);
  const row={key:st.key,tri:all.length,tests:0,blocked:0,hits:{},samples:[],eye:null};
  for(const actor of heroes){
    const p=pet(actor);p.action='fp';
    for(const d of [min(5.8,.59*st.length),3.1,1.3,.06]){
      const f=R.start(st,{auto:false,d,yaw:PI/2,pitch:-.098});
      f.view='eyes';f.exited=f.leaving=true;f.intention='leave';
      const foot=R.frame(f),pose=C.pose(p,{t:31.71,x:foot.x,y:foot.y,z:foot.z,yaw:f.yaw,pitch:f.pitch});
      const lens=V.lens(f,pose,foot,1.32645,{still:true});
      const eye=A.toLocal(st.island,...lens.eye);
      if(!row.eye)row.eye=eye;
      assert(eye.every(Number.isFinite));
      const candidates=all.filter(t=>t.hi[0]>=min(eye[0],b.u)-6&&t.lo[0]<=max(eye[0],b.u)+6&&
        t.hi[1]>=min(eye[1],b.v)-6&&t.lo[1]<=max(eye[1],b.v)+6&&t.hi[2]>min(eye[2],b.z+1.2)&&t.lo[2]<max(eye[2],b.z+8));
      for(let i=-6;i<=6;i++)for(const h of [2.1,3.8,4.65,5.5,6.27,7.36]){
        const end=[b.u-dx*3.96-dy*i*.223,b.v-dy*3.96+dx*i*.223,b.z+h];
        const dir=end.map((x,k)=>x-eye[k]);
        let first,near=Infinity;
        for(const t of candidates){
          const s=hit(eye,dir,t);
          if(s<near){first=t;near=s;}
        }
        row.tests++;
        if(first){
          const mat=first.mat;
          row.blocked++;
          row.hits[mat]=(row.hits[mat]||0)+1;
          if(row.samples.length<4||row.hits[mat]===1)row.samples.push({actor,d,i,h,mat,pick:first.pick,
            spot:dir.map((v,k)=>v*near+eye[k]),bounds:[first.lo,first.hi]});
        }
      }
    }
  }
  return row;
}
const rows=selected.map(id=>probe(T.stop(id)));
console.log(JSON.stringify({rows},(k,v)=>typeof v==='number'?+v.toFixed(4):v));
if(!audit)for(const row of rows)assert.equal(row.blocked,0,row.key+' 车站通道被挡住');
