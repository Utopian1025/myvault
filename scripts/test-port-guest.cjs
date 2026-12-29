// node scripts/test-port-guest.cjs OUT forest [winter,summer] [shark,cat,polarbear|all] [实走/walk.json ...]
// 站在委托台前，用实际角色鞋筒、掌、头和衣物网格判断野花、枝条和硬物。风动另留实机图验证。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {box,tree,query}=require('./nearby-triangles.cjs');
const [out,id='forest',seasons='winter,summer',names='shark,cat,polarbear',...routes]=process.argv.slice(2);
let now=80100;
const {P,castle,QA,pet,K,DEST:D}=require('./bench-view-fixture.cjs')(()=>now);
const post=castle.P.CRAFTYARDS.district(id),materials=castle.P.g3.MAT,{min,max,sin,cos}=Math;
assert(post);
const types=names==='all'?Object.keys(P.SPECIES):names.split(',');
const expected=post.stand;
const actual=routes.map(file=>JSON.parse(fs.readFileSync(file,'utf8')).sites[id].legs.find(l=>l.name==='stall').samples.at(-1));
const run={id,types:types.length,expected,live:actual[0]??null,extra:actual.slice(1),checks:0,issues:[],rows:[]};
const places=[expected,...actual.map(item=>item.at.slice(0,2))];
for(const season of seasons.split(',')){
  const winter=season==='winter',mesh=D.build(id,{season,snow:winter,snowy:winter,finishes:{},deco:[],furn:[]});
  QA.ready(mesh,id);
  const faces=[],ground=(u,v)=>D.bed(id,u,v);
  // 新铺的踏石上方在冬天可能数格都没有枝叶，从各实走站位的并集扩到柜脚。
  // 取三角形覆盖的区间，避免略过三个顶点都在采样窗外的斜穿长杆。
  const panel=4.56,[left,front]=[0,1].map(axis=>min(...places.map(p=>p[axis]))-panel);
  const [right,back]=[0,1].map(axis=>max(...places.map(p=>p[axis]))+panel);
  for(let j=0;j<mesh.p.length;j+=9){
    const p=mesh.p,mt=mesh.m[j/3]&31;
    if(max(p[j],p[j+3],p[j+6])<left||min(p[j],p[j+3],p[j+6])>right||
       max(p[j+1],p[j+4],p[j+7])<front||min(p[j+1],p[j+4],p[j+7])>back)continue;
    const tri=box(p.slice(j,j+3),p.slice(j+3,j+6),p.slice(j+6,j+9));
    if(max(...[tri.a,tri.b,tri.c].map(([u,v,z])=>z-ground(u,v)))<.085)continue;
    tri.mat=Object.keys(materials).find(s=>materials[s]===mt)||mt;
    tri.soft=mt===materials.grass||mt===materials.leaf;tri.index=j/9;tri.pk=mesh.m[j/3]>>5;
    faces.push(tri);
  }
  assert(faces.length,'没有装入站位周围的实面');
  const body=tree(faces);
  const row={season,geometry:mesh.p.length/9,soles:0,lo:10,hi:-10,shade:0,solid:0,peak:0,faces:faces.length,first:{},blocked:[]},seen=new Set();
  const fail=(msg,detail)=>{if(!row.first[msg]){row.first[msg]=detail;run.issues.push([season,msg,detail]);}};
  for(const [k,[u,v]]of places.entries())for(const kind of types){
    const p=pet(kind);p.action='fp';now+=29;
    const surf=QA.surf(u,v,D.walkZ(id,u,v)+.99),q={u,v,z:surf.z,lv:surf.lv||1};
    const yaw=k?actual[k-1].yaw:post.yaw;
    const settings={p,q,yaw,pitch:post.pitch,bob:0,keys:new Set(),last:now,auto:null};
    const {a}=QA.run(settings,0,678,443),{t,P:pos}=P.FOLK_BODY.clothPose(a.frame);
    const [x,y,z]=a.frame.origin,C=cos(a.frame.yaw)/K,S=sin(a.frame.yaw)/K;
    const feet=[Infinity,Infinity],boot=['bootL','bootR'].map(name=>t.slots.indexOf(name));
    const point=i=>[x+pos[i*3]*C-pos[i*3+1]*S,y+pos[i*3]*S+pos[i*3+1]*C,z+pos[i*3+2]];
    const verts=Array.from({length:pos.length/3},(_,i)=>{
      const p=point(i),j=boot.indexOf(t.muscle[i]);
      if(p[0]<=left||p[0]>=right||p[1]<=front||p[1]>=back)fail('站位越界',{place:k,kind,p});
      if(j>=0)feet[j]=min(feet[j],p[2]-ground(...p));
      return p;
    });
    for(let j=0;j<t.I.length;j+=3){
      const A=t.I[j],B=t.I[j+1],C=t.I[j+2];
      query(body,box(verts[A],verts[B],verts[C]),edge=>{
        const top=min(edge.Z,max(verts[A][2],verts[B][2],verts[C][2]))-z;
        row.peak=max(row.peak,top);
        if(edge.soft&&top<.409){row.shade++;return;}
        row.solid++;
        const match={place:k,kind,u,v,z,slot:t.slots[t.muscle[A]],top,material:edge.mat,pick:edge.pk,index:edge.index,point:edge.a};
        // 同一处秸秆会碰到鞋内外几十个三角面。按场景实面留一个实例，别让第一只靴遮住后来的问题。
        if(!seen.has(edge.index)){seen.add(edge.index);row.blocked.push(match);}
        fail('交叠',match);
      });
    }
    for(const h of feet){
      assert(Number.isFinite(h));row.lo=min(row.lo,h);row.hi=max(row.hi,h);row.soles++;
      if(h<-.085||h>.103)fail('脚底',{place:k,kind,u,v,z,h});
    }
    run.checks++;
  }
  run.rows.push(row);
  console.log(season,row.soles,row.lo,row.hi,row.shade,row.solid,row.first);
}
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'guest.json'),JSON.stringify(run,(_,x)=>typeof x==='number'?+x.toFixed(6):x,2));
assert.deepEqual(run.issues,[]);
