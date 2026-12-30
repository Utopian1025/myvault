// node scripts/test-switch-paths.cjs OUT [--survey]
// 逐间从有落点的室内采样，不把贴在墙上却躲在家具后面的拨片算作可用。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const out=process.argv[2],survey=process.argv.includes('--survey');
fs.mkdirSync(out,{recursive:true});
async function test(page){
  const stats=await page.evaluate(survey=>{
    window.requestAnimationFrame=()=>0;
    PP.g3.draw=()=>null;
    Object.assign(PP.G.save.settings,{fpMouse:false,fpSpeed:1});
    PP.setView('isle');PP.isle.sync();
    const I=PP.isle,F=PP.FORT,D=I.fpDebug;
    I.fpStart();
    const f=I.fpState(),ground=D.cpu();
    const boards=[ground,ground.fitting?.mesh,F.dyn({t:2.4,lights:F.ROOMS.map(()=>0)})].filter(b=>b?.p?.length);
    const {sin,cos,min,max,hypot,abs,PI}=Math;
    const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
    const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
    const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
    const vec=(p,i)=>[p[i],p[i+1],p[i+2]];
    function blockers(x,y,z,pick){
      const rows=[];
      for(const b of boards){
        const p=b.p;
        for(let j=0;j<p.length;j+=9){
          if(min(p[j],p[j+3],p[j+6])>x+5.8||max(p[j],p[j+3],p[j+6])<x-5.8||
             min(p[j+1],p[j+4],p[j+7])>y+5.8||max(p[j+1],p[j+4],p[j+7])<y-5.8||
             min(p[j+2],p[j+5],p[j+8])>z+8.23||max(p[j+2],p[j+5],p[j+8])<z+3.91)continue;
          const m=b.m[j/3],id=m>>5;
          if((m&31)===5||id===pick)continue;
          const a=vec(p,j);
          rows.push({lo:[0,1,2].map(i=>min(p[j+i],p[j+3+i],p[j+6+i])),hi:[0,1,2].map(i=>max(p[j+i],p[j+3+i],p[j+6+i])),a,b:sub(vec(p,j+3),a),c:sub(vec(p,j+6),a),id,mat:m&31});
        }
      }
      return rows;
    }
    function cast(A,B,rows,hit=false){
      const ray=sub(B,A),lo=A.map((v,i)=>min(v,B[i])),hi=A.map((v,i)=>max(v,B[i]));
      let first=.9995,ob=null;
      for(const o of rows){
        if(o.lo[0]>hi[0]||o.lo[1]>hi[1]||o.hi[0]<lo[0]||o.hi[1]<lo[1]||o.lo[2]>hi[2]||o.hi[2]<lo[2])continue;
        const p=cross(ray,o.c),det=dot(o.b,p);
        if(abs(det)<1e-9)continue;
        const move=sub(A,o.a),u=dot(move,p)/det;
        if(u<0||u>1)continue;
        const q=cross(move,o.b),v=dot(ray,q)/det;
        if(v<0||u+v>1)continue;
        const t=dot(o.c,q)/det;
        if(t>.001&&t<first){first=t;ob=o;}
      }
      if(hit)return ob&&{id:ob.id,m:ob.mat,d:+(first*hypot(...ray)).toFixed(4)};
      return ob&&(ob.id+':'+ob.mat+(survey?'@'+(first*hypot(...ray)).toFixed(2):''));
    }
    const cases=[];
    for(const w of F.switches()){
      const i=w.i,r=F.ROOMS[i],z=F.Z[r.lv],pick=F.SW_PK+i;
      const local=w.round?[w.u,w.v]:w.ax==='v'?[w.s,w.at]:[w.at,w.s];
      const [x,y]=w.round?local:F.toW(w.fr,...local);
      const ang=w.round?Math.atan2(r.c[1]-y,r.c[0]-x):(w.fr?.rot||0)+Math.atan2(w.ax==='v'?-w.sg:0,w.ax==='u'?-w.sg:0);
      const hot=D.hotFromId(pick),rows=blockers(x,y,z,pick);
      function locate(a,b,heading,kind){
        const q={id:r.id,kind,pos:[a,b,z],triangles:rows.length,places:0,open:0,front:0,blocked:{},best:null};
        const goal=[a+.087*cos(heading),b+.087*sin(heading),z+4.39];
        const c=cos(heading),s=sin(heading),front=w.round?.051:.067;
        const face=[];
        const delta=r.hut?.081:.113;
        for(const h of [4.36-2.45*delta,4.36,4.36+2.45*delta])for(const x of [-delta,0,delta]){
          face.push([a+front*c-x*s,b+front*s+x*c,z+h]);
        }
        if(kind==='switch'){
          if(survey){
            q.location={x,y,fr:r.rot,at:w.at,s:w.s,c:r.c,pc:F.RM[r.parent]?.c,wall:w.sg,ax:w.ax,rect:r.r};
            q.samples=[];
            for(let k=-27;k<=27;k++){
              const u=.02*k;
              const p=d=>[a+c*d-u*s,b+s*d+u*c,z+4.36];
              const hit=cast(p(.35),p(-.83),rows,true);
              q.samples.push(hit?[hit.m,Math.round(100*(hit.d-.35+front))]:null);
            }
          }
          const pts=[];
          for(const u of [-delta,0,delta])for(const h of [4.36-2.45*delta,4.36,4.36+2.45*delta]){
            const p=d=>[a+c*d-u*s,b+s*d+u*c,z+h];
            const hit=cast(p(front+.035),p(-.80),rows,true);
            pts.push(hit?+(hit.d-.035).toFixed(4):null);
          }
          q.seats=pts;
          q.face=front;
          q.thickness=front+(w.round?.121:.118);
        }
        q.angle=heading;q.width=w.round?r.c[2]:r.r[2]-r.r[0];q.full=0;
        let best=-1;
        for(let k=-8;k<=8;k++)for(let R of [1.25,1.67,2.01,2.54,3.16,3.76,4.38]){
          const t=heading+k*.155,u=a+R*cos(t),v=b+R*sin(t);
          // 向上也查一层。蒸汽房木凳和地窖踏脚的下横档都低于一步，
          // 脚一落地却被送上凳面，不能把下横档误当成稳定地板。
          const g=D.surf(u,v,z+2.14);
          if(!g||abs(g.z-z)>.511||!isFinite(g.z)||D.blocked(u,v,g.z)||!F.inRoom(r,u,v,-.12))continue;
          Object.assign(f.q,{u,v,z:g.z,lv:r.lv});
          if(kind==='switch'&&D.fpRange(hot))continue;
          q.places++;
          const eye=[u-.481*cos(t),v-.481*sin(t),g.z+5.445];
          const tag=cast(goal,eye,rows);
          if(tag){q.blocked[tag]=(q.blocked[tag]||0)+1;continue;}
          q.open++;
          if(abs(k)<4)q.front++;
          const clear=face.filter(p=>!cast(p,eye,rows)).length;
          if(clear===9)q.full++;
          const rank=clear+cos(t-heading)+1.57-.147*abs(R-2.807)-max(1.89-R,0);
          if(rank>best)q.clear=clear;
          if(rank>best){best=rank;q.best=[u,v,g.z,k,R];}
        }
        cases.push(q);
      }
      locate(x,y,ang,'switch');
      if(survey&&!w.round){
        const [u0,v0,u1,v1]=r.r;
        const other=(w.ax==='v'?u0+u1:v0+v1)-w.s;
        for(const flip of [0,1])for(const delta of [-.194,-.11,.088,.151,.245]){
          const edge=w.at-w.sg*(r.id==='hut2'||r.id==='hut3'?.056:0);
          const center=flip?other:w.s,along=center+delta*Math.sign(center-other/2-w.s/2);
          const l=w.ax==='v'?[along,edge]:[edge,along];
          locate(...F.toW(w.fr,...l),ang,(flip?'opp':'same')+delta);
        }
      }
      if(survey&&w.round){
        const d=hypot(x-r.c[0],y-r.c[1]),step=F.wallProfile(r).step;
        for(let k=-6;k<=6;k++){
          if(k===0)continue;
          const next=ang+step*k/4;
          locate(r.c[0]-d*cos(next),r.c[1]-d*sin(next),next,'step'+k);
        }
      }
    }
    return {cases,meshes:boards.map(b=>b.p.length/9)};
  },survey);
  const cold=stats.cases.filter(q=>q.kind==='switch'&&q.front<4);
  fs.writeFileSync(path.join(out,'views.json'),JSON.stringify(stats,null,2));
  console.log('switches',stats.cases.filter(q=>q.kind==='switch').length,'limited',cold.map(q=>[q.id,q.places,q.open,q.front]));
  if(!survey){
    assert.equal(stats.cases.length,26);
    assert.deepEqual(stats.cases.filter(q=>q.open<4||q.full<4||q.clear!==9).map(q=>q.id),[],'正面无法完整看清拨杆');
    assert.deepEqual(stats.cases.filter(q=>!(q.seats[4]>0&&q.seats[4]<q.thickness)||
      q.seats.filter(d=>d>0&&d<q.thickness).length<6).map(q=>[q.id,q.seats]),[],'木座脱开、贴玻璃或面被墙吃掉');
  }
  return {areas:stats.cases.length,limited:cold.length};
}
runPlaytest(test).catch(e=>{console.error(e);process.exitCode=1;});
