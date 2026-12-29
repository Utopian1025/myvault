// node scripts/test-companion-profile.cjs OUT [camel,camel/bactrian,camel/shiny,tiger,tiger/white,snowleopard] [--previous=目录] [--fallback] [--report]
// 识别真实提交的颈圈、枕骨过渡、鼻孔开口和上唇。每帧读变形后的实面，不把动画标签当作接触。
'use strict';
const fs=require('fs'),vm=require('vm'),path=require('path'),assert=require('assert/strict');
const [out,kinds='camel,camel/bactrian,camel/shiny,tiger,tiger/white,snowleopard']=process.argv.slice(2).filter(x=>!x.startsWith('--'));
const src=process.argv.find(x=>x.startsWith('--previous='))?.slice(11)||path.resolve(__dirname,'../renderer/js');
const {P,pet,ctx}=require('./companion-fixture.cjs')();
fs.mkdirSync(out,{recursive:true});require('os').setPriority(16);
let code=fs.readFileSync(path.join(src,'pets3dm.js'),'utf8');
// 仅附加正式建模过程中用过的控制圈索引。实际渲染的面、颜色、法线和最终坐标不变。
function tag(anchor,extra){
  const i=code.indexOf(anchor);assert(i>=0&&i===code.lastIndexOf(anchor),'找不到唯一定位 '+anchor);
  code=code.slice(0,i)+extra.replace('@@',anchor)+code.slice(i+anchor.length);
}
tag('const muzzleRows=feline||otter||hare?[]:null;',`@@
    t.specimen={upper:upper.slice(-10),skull:[],nares:[],jaw:[],R,neck:sp.neck};`);
tag('if(muzzleRows&&d>=.717)','t.specimen.skull.push(row);@@');
tag('const noseBridge=g.point(coord(0,0),mask(1,0,0),head,0);','@@t.specimen.nose=noseBridge;');
tag('const center=g.point(lip(s*uy,vz,.018),pit,head,0);','@@const specimen={center,loops:[]};t.specimen.nares.push(specimen);');
tag('if(!row)g.triangle(center,next[i],next[j]);else g.face(row[i],next[i],next[j],row[j]);','@@if(!i)specimen.loops.push(next);');
tag('tube(t,line,.014*R,.01*R,shade,m,5);','@@t.specimen.jaw=line;');
tag('const result={t:packed,zmax,rig:t.rig?packRig(t):null,head:t.head,binds:bindIndices(t)};',`@@
    if(t.specimen){
      const {upper,skull,nose,nares,jaw,R}=t.specimen,id=v=>t.ids.get(v.p),rows=a=>a.map(r=>r.map(id));
      packed.profile={upper:rows(upper),skull:rows(skull),nose:id(nose),R,
        nares:nares.map(n=>({center:id(n.center),loops:rows(n.loops)})),jaw};
    }`);
vm.runInContext(code,ctx);
const K=2.83/1.155;
const errors=[],results=[],tallies={actors:0,frames:0,sections:0,loops:0,edges:0,vents:0,templates:0};
function issue(id,key,t,data){if(errors.length<48)errors.push({id,key,t,data});}
const hypot=Math.hypot;
function inspect(id){
  const [sp,coat]=id.split('/'),actor=pet(sp,coat),H=P.HOME_PETS.height(actor);
  const n={id,frames:0,templates:0,tears:0,thin:Infinity,maxBend:0,maxRim:-Infinity,minOpening:Infinity,vents:0,maxLip:0,points:0};
  results.push(n);tallies.actors++;
  const seen=new WeakSet();let time;
  function check(mesh,pos,normal){
    const {P:uv,I,profile:q}=mesh;
    assert(q&&q.upper.length===10&&q.skull.length===20,'头像数据不足 '+id);
    const local=(i,d=0)=>uv[i*3+d],at=(i,d=0)=>pos[i*3+d]/(d===2?K:1);
    const indices=[...q.upper.flat(),...q.skull.flat(),q.nose];
    assert(indices.every(i=>Number.isInteger(i)&&Number.isFinite(at(i)+at(i,1)+at(i,2))));
    n.frames++;tallies.frames++;n.points+=indices.length;
    if(!seen.has(mesh)){
      seen.add(mesh);n.templates++;tallies.templates++;
      const mask=new Set(indices),k=uv.length/3,edges=new Map(),surface=[];
      const edge=(i,j)=>{const m=Math.min(i,j)*k+Math.max(i,j);edges.set(m,(edges.get(m)||0)+1);};
      for(let j=0;j<I.length;j+=3){
        const a=I[j],b=I[j+1],c=I[j+2];
        // 毛色边缘可能有原圈以外的额外插点。与检查边共面的第三点可以是新增顶点，
        // 不能因它不在控制圈内，就把一段完全闭合的颈根误认为开口。
        const A=mask.has(a),B=mask.has(b),C=mask.has(c);
        if(A&&B)edge(a,b);if(B&&C)edge(b,c);if(C&&A)edge(c,a);
        if(A&&B&&C)surface.push(a,b,c);
      }
      for(const [key,count] of edges){
        if(count!==2)n.tears++;
        tallies.edges++;
      }
      if(n.tears)issue(id,'枕骨或颈部断边',time,n.tears);
      // 面部朝向为 +X。隔离口鼻表皮，沿每个鼻孔的底圈、中心和唇线向后与实际头皮求交。
      function gap(x,y,z){
        let hit=-Infinity;
        for(let j=0;j<surface.length;j+=3){
          const a=surface[j],b=surface[j+1],c=surface[j+2];
          const a1=local(a,1),a2=local(a,2),u=local(b,1)-a1,v=local(b,2)-a2,U=local(c,1)-a1,V=local(c,2)-a2;
          const det=u*V-v*U;if(Math.abs(det)<1e-11)continue;
          const h=((y-a1)*V-(z-a2)*U)/det,f=((z-a2)*u-(y-a1)*v)/det;
          if(h<-.0001||f<-.0001||h+f>1.0001)continue;
          hit=Math.max(hit,local(a)*(1-h-f)+local(b)*h+local(c)*f);
        }
        return (x-hit)/q.R;
      }
      const radial=i=>gap(local(i),local(i,1),local(i,2));
      for(const {center,loops} of q.nares){
        assert.equal(loops.length,4);n.vents++;tallies.vents++;
        const tip=radial(center),edge=loops.at(-1).map(radial);
        n.maxRim=Math.max(n.maxRim,...edge);n.minOpening=Math.min(n.minOpening,tip);
        if(!edge.every(Number.isFinite)||edge.every(x=>x>0))issue(id,'鼻翼脱面',time,edge);
        if(!Number.isFinite(tip)||tip<-.02)issue(id,'鼻孔被堵',time,tip);
      }
      for(const p of q.jaw)n.maxLip=Math.max(n.maxLip,Math.abs(gap(...p)));
    }
    for(let r=0;r<q.upper.length;r++){
      const row=q.upper[r],a=row[0],b=row[12];
      const w=hypot(at(a)-at(b),at(a,1)-at(b,1),at(a,2)-at(b,2));
      if(w<.007)issue(id,'颈圈塌缩',time,r);
      n.thin=Math.min(n.thin,w);tallies.loops++;
    }
    for(const side of [6,18]){
      const ids=q.upper.map(r=>r[side]).concat(q.skull.slice(0,5).map(r=>r[side*2]));
      for(let k=1;k<ids.length-1;k++){
        const a=ids[k-1],b=ids[k],c=ids[k+1];
        const u=[0,1,2].map(d=>at(b,d)-at(a,d)),v=[0,1,2].map(d=>at(c,d)-at(b,d));
        const cos=(u[0]*v[0]+u[1]*v[1]+u[2]*v[2])/(hypot(...u)*hypot(...v));
        const angle=Math.acos(Math.max(-1,Math.min(1,cos)))*180/Math.PI;
        if(angle>n.maxBend){
          n.maxBend=angle;n.where={side,k,time};
          if(process.argv.includes('--diagnose'))n.section=ids.map(index=>[0,1,2].map(d=>+at(index,d).toFixed(5)));
        }
        if(!Number.isFinite(angle)||angle>143)issue(id,'颈部反折',time,{side,k,angle});
        tallies.sections++;
      }
    }
    return true;
  }
  const mesh={capturePet:check,m:[],pick:0};check.eyelids=true;
  for(const pose of ['idle','walk','run','sleep','pat']){
    const p={...actor,t:2.153,ip:{u:0,v:0,z:0,lv:1},_3dYaw:0,anim:pose==='pat'?'idle':pose,action:pose==='pat'?'petted':'look',petting:0,blinking:-1};
    if(pose==='pat')P.PET3DM.respond(p,{u:1.732,v:1.657,z:0,lv:1},()=>false);
    for(let i=0;i<(pose==='pat'?51:pose==='sleep'?1:15);i++){
      time=pose+'-'+i;p.t=2.153+i/60;
      if(pose==='walk'||pose==='run')p.iw={d:(pose==='walk'?.09:.142)*i};
      if(pose==='idle')p.blinking=i===7?.066:-1;
      P.PET3DM.put(mesh,p,0,0,0,0,H);
    }
  }
}
for(const id of kinds.split(',')){inspect(id);global.gc?.();}
fs.writeFileSync(path.join(out,'profile.json'),JSON.stringify({tallies,results,errors},null,2));
console.log(JSON.stringify({tallies,errors:errors.length,first:errors[0]}));
if(errors.length&&!process.argv.includes('--report'))process.exitCode=1;
