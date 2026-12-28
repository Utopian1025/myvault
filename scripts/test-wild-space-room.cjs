// node scripts/test-wild-space-room.cjs 证据目录 [--routes=路网JSON] [--ids=brook,metro] [--charge] [--fast] [--pause] [--strict]
// 检查普通环境里的实心表面。先沿走动范围筛出静态三角面，再在实绘模型上检测边穿面。
// 贴地砂石和软质树叶不参与，地表脚点、喂食位置以及与玩家的接近距离另测。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const [out,...args]=process.argv.slice(2);assert(out);
const arg=k=>args.find(s=>s.startsWith('--'+k+'='))?.slice(k.length+3);
const H=require('./wild-space-fixture.cjs')(arg('prior')),{P,D,stand,herds,shape}=H;
const ids=arg('ids')?.split(',')||D.LIST,hz=+(arg('hz')||15),season=arg('season')||'summer';
const fast=args.includes('--fast'),preferred=fast?30:12;
const paths=arg('routes')?JSON.parse(fs.readFileSync(path.resolve(arg('routes')),'utf8')):[];
const {min,max,abs,hypot,cos,sin,PI,floor}=Math;
const M=P.g3.MAT,hard=new Set([M.tile,M.plank,M.stone,M.glass,M.plaster,M.metal,M.pstone,M.pplank,
  M.proof,M.pice,M.pcrys,M.pbrick,M.rock,M.bark,M.moss]);
const report={hz,season,preferred,paths:0,frames:0,poses:0,faces:0,checks:0,contact:0,scenes:[],issues:[]};
fs.mkdirSync(out,{recursive:true});
const intersects=(q,x,y,z,u,v,w)=>q.x<=u&&q.u>=x&&q.y<=v&&q.v>=y&&q.z<=w&&q.w>=z;
function tree(rows){
  if(!rows.length)return;
  let x=Infinity,y=x,z=x,u=-x,v=-x,w=-x;
  for(const a of rows){x=min(x,a.x);y=min(y,a.y);z=min(z,a.z);u=max(u,a.u);v=max(v,a.v);w=max(w,a.w);}
  if(rows.length<9)return {x,y,z,u,v,w,rows};
  const [a,b]=(w-z)*.408>max(u-x,v-y)?['z','w']:u-x>v-y?['x','u']:['y','v'];
  rows.sort((l,r)=>(l[a]+l[b])-(r[a]+r[b]));
  const n=rows.length>>>1;
  return {x,y,z,u,v,w,left:tree(rows.slice(0,n)),right:tree(rows.slice(n))};
}
function enters(q,x,y,z,u,v,w){
  if(!q||!intersects(q,x,y,z,u,v,w))return false;
  if(q.rows)return q.rows.some(r=>intersects(r,x,y,z,u,v,w));
  return enters(q.left,x,y,z,u,v,w)||enters(q.right,x,y,z,u,v,w);
}
// 线段和三角形以正反两种绕序均可相交。排除共面和仅在一端轻触的情况。
function cross(p,i,j,a,b,c,d){
  const x=p[i],y=p[i+1],z=p[i+2],r=p[j]-x,s=p[j+1]-y,t=p[j+2]-z;
  const ax=a[b],ay=a[b+1],az=a[b+2];
  const ux=a[c]-ax,uy=a[c+1]-ay,uz=a[c+2]-az,vx=a[d]-ax,vy=a[d+1]-ay,vz=a[d+2]-az;
  const px=s*vz-t*vy,py=t*vx-r*vz,pz=r*vy-s*vx;
  const det=ux*px+uy*py+uz*pz;
  if(abs(det)<1e-11)return false;
  const dx=x-ax,dy=y-ay,dz=z-az,u=(dx*px+dy*py+dz*pz)/det;
  if(u<0||u>1)return false;
  const qx=dy*uz-dz*uy,qy=dz*ux-dx*uz,qz=dx*uy-dy*ux;
  const v=(r*qx+s*qy+t*qz)/det;
  if(v<0||v+u>1)return false;
  const h=(vx*qx+vy*qy+vz*qz)/det;
  return h>.0001&&h<.9999;
}
function touch(node,scene,p,i,j,k,x,y,z,u,v,w){
  if(!intersects(node,x,y,z,u,v,w))return;
  if(!node.rows)return touch(node.left,scene,p,i,j,k,x,y,z,u,v,w)||touch(node.right,scene,p,i,j,k,x,y,z,u,v,w);
  for(const q of node.rows){
    if(!intersects(q,x,y,z,u,v,w))continue;
    const a=q.index,b=a+3,c=a+6;
    report.checks++;
    if(cross(p,i,j,scene,a,b,c)||cross(p,j,k,scene,a,b,c)||cross(p,k,i,scene,a,b,c)||
       cross(scene,a,b,p,i,j,k)||cross(scene,b,c,p,i,j,k)||cross(scene,c,a,p,i,j,k))
      return {at:[x,y,z,u,v,w],wall:q};
  }
}
function test(id){
  herds.clear();
  const {p:scene,m,w}=D.build(id,{season,snow:season==='winter'}),g=H.ground(id);
  const residents=stand(id,0,null).map(a=>({...a,rows:[],contact:0}));
  for(let j=0;j<m.length;j+=3){
    if(!hard.has(m[j]%32)||w[j]>0||w[j+1]>0||w[j+2]>0)continue;
    const i=j*3,A=scene, x=min(A[i],A[i+3],A[i+6]),u=max(A[i],A[i+3],A[i+6]);
    const y=min(A[i+1],A[i+4],A[i+7]),v=max(A[i+1],A[i+4],A[i+7]);
    const z=min(A[i+2],A[i+5],A[i+8]),h=max(A[i+2],A[i+5],A[i+8]);
    for(const a of residents){
      const span=a.height*.59+2.85;
      if(x>a.u+span||u<a.u-span||y>a.v+span||v<a.v-span||z>a.z+a.height+1.65||h<a.z-.98)continue;
      let raised=false;
      for(let n=i;n<i+9;n+=3){
        if(A[n+2]>g(A[n],A[n+1])+.31){raised=true;break;}
      }
      if(!raised)continue;
      a.rows.push({x,y,z,u,v,w:h,index:i,mat:m[j]%32,pk:floor(m[j]/32)});
    }
  }
  const areas=residents.map(a=>({id:a.id,pk:a.pk,faces:a.rows.length,contact:0,frames:0,poses:0,tree:tree(a.rows)}));
  function draw(t,q,route,tag,only){
    const actors=stand(id,t,q,{route});report.frames++;
    for(const [index,a] of actors.entries()){
      if(only!=null&&only!==index)continue;
      const zone=areas[index],node=zone.tree;
      zone.frames++;
      const state=herds.get(id)[index],r=(state.size||a.height*.6)+.196;
      if(!enters(node,a.u-r,a.v-r,a.z-.43,a.u+r,a.v+r,a.z+a.height*1.11))continue;
      const hit=shape(a,(p,len,I)=>{
        zone.poses++;report.poses++;
        let x=99,y=99,z=99,u=-99,v=-99,h=-99;
        for(let n=0;n<len;n+=3){
          const A=p[n],B=p[n+1],C=p[n+2];
          x=min(x,A);y=min(y,B);z=min(z,C);u=max(u,A);v=max(v,B);h=max(h,C);
        }
        if(!enters(node,x,y,z,u,v,h))return;
        for(let n=0;n<I.length;n+=3){
          const i=3*I[n],j=3*I[n+1],k=3*I[n+2];
          const q=touch(node,scene,p,i,j,k,min(p[i],p[j],p[k]),min(p[i+1],p[j+1],p[k+1]),min(p[i+2],p[j+2],p[k+2]),
            max(p[i],p[j],p[k]),max(p[i+1],p[j+1],p[k+1]),max(p[i+2],p[j+2],p[k+2]));
          report.faces++;if(q)return q;
        }
      });
      if(hit){
        report.contact++;zone.contact++;
        if(!zone.first)zone.first={id,pk:a.pk,species:a.id,tag,t,u:a.u,v:a.v,z:a.z,yaw:a.yaw,pass:state.pass&&{...state.pass},
          player:q&&[q.u,q.v,q.z],...hit,material:Object.keys(M).find(k=>M[k]===hit.wall.mat)};
        const sub=zone.events??={};
        sub[tag]=(sub[tag]||0)+1;
      }
    }
  }
  const herdsAt=herds.get(id).map(a=>a.size);
  const seconds=+(arg('free')||24);
  for(let i=0;i<=seconds*6;i++)draw(i/6,null,null,'散步');
  for(const {id:name,from,to,wait,points,sp} of paths)if(id===name){
    report.paths++;
    herds.clear();stand(id,0,null);for(let w=1;w<=wait;w++)stand(id,w*.25,null);
    const q={...from},r={pts:points,i:0},tag=from.label+'→'+to.label+' '+sp;
    let ticks=0;
    for(const end of points){
      const dx=end.u-q.u,dy=end.v-q.v,d=hypot(dx,dy);
      for(let t=0;t<400&&d>.0001;t++){
        draw(wait*.25+ticks++/hz,q,r,tag);
        const pace=D.walkPace?.(id,q,preferred,1/hz,r,dx/d,dy/d)??preferred;
        const a=min(pace/hz,hypot(end.u-q.u,end.v-q.v));if(a<.0001)break;
        q.u+=dx*a/d;q.v+=dy*a/d;q.z=g(q.u,q.v);
      }
      r.i++;
    }
    if(to.verb)D.tend(id,to.verb);
    for(let t=0;t<(to.verb?8.1:.71)*hz;t++)draw(wait*.25+ticks++/hz,q,r,tag);
  }
  if(args.includes('--charge')){
    // 身体可以强行穿过围栏的合成输入，只验被惊动的动物是否会撞进实际结构。
    for(const [n,animal] of residents.entries())for(let k=0;k<8;k++)for(const speed of fast?[15,37.5]:[6.8,12]){
      const c=cos(PI*k*.25),s=sin(PI*k*.25);
      const route=speed===12?{i:0,pts:[{u:animal.u+6*c,v:animal.v+6*s}]}:null;
      herds.clear();
      const q={};let d=-10;
      const pause=args.includes('--pause'),end=pause?-Math.max(1.871,herdsAt[n]+.52):6;
      for(let i=0,after=0;i<=hz*10&&after<=hz*(pause?3.1:1.74);i++){
        const u=animal.u+d*c,v=animal.v+d*s;
        Object.assign(q,{u,v,z:g(u,v)});
        draw(6.625+i/hz,q,d===end?null:route,'穿行'+k+' '+speed,n);
        if(d===end){after++;continue;}
        d=min(end,d+(D.walkPace?.(id,q,speed,1/hz,route,c,s)??speed)/hz);
      }
      assert.equal(d,end,'触发让行后仍须能到达');
    }
  }
  for(const a of areas){delete a.tree;if(a.first)report.issues.push(a.first);}
  report.scenes.push({id,areas});
  console.log(id,report.frames,report.poses,report.contact,areas.map(a=>a.id+' '+a.faces+'/'+a.contact).join(' '));
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,(_,n)=>typeof n==='number'?+n.toFixed(5):n,2));
}
for(const id of ids)test(id);
if(args.includes('--strict'))assert.equal(report.contact,0,'动物和实心表面发生交叉，见 report.json');
