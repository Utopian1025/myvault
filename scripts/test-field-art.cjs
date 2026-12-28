'use strict';
const assert=require('node:assert/strict');
const {P,load,context}=require('./isolated-castle.cjs')();
require('./load-landscapes.cjs')(context);
const F=P.FIELDWORK,D=P.DEST,e=P.econ.E();
let views=0,active=0,movers=0,total=0;
for(const id of Object.keys(F.book)){
  const floor=(u,v)=>D.surfZ(id,u,v);
  let q=F.make(id,Date.now(),'autumn',.36);
  const marks=F.sites(id);
  const check=(site,p,s,o)=>{
    const m=new P.g3.Mesh();
    e.fieldwork={[id]:s};
    const work={k:'field',site,a:o.a,after:F.resolve(site,o,Date.now()).s,id};
    for(const side of [-1,1]){
      const grip=P.FIELD_ART.grip(work,p,side);
      assert(grip.every(Number.isFinite)&&Math.hypot(grip[0],grip[1])<1.1,id+' invalid hand target '+site.kind+' '+grip);
    }
    P.FIELD_ART.moving(m,id,floor,{player:site,t:1.63,work,progress:p});
    for(const x of ['p','n','c','m'])assert.ok(m[x].length&&m[x].every(Number.isFinite),id+' '+site.nm+' '+p+' bad '+x);
    if(p>.5)movers=Math.max(movers,m.p.length/9);
    total+=m.p.length/9;views++;
  };
  for(const site of marks)check(site,.25,q,q);
  for(let j=0;j<40&&!q.done;j++){
    const i=F.guide(id,q),site=marks[i];
    const answer=F.resolve(site,q,Date.now());
    const next=answer.s;
    check(site,.48,q,q);check(site,.73,next,q);
    q=next;active++;
  }
  assert.ok(q.done,id);
  for(const site of marks)check(site,.95,{...q,changed:Date.now()-1500},q);
}
console.log({views,active,movers,average:Math.round(total/views)});
