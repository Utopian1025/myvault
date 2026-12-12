// 原生水族宠物各毛色、鱼类图鉴和水下生物两个细节等级。
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const ctx=vm.createContext({console,performance,Math});
ctx.window=ctx;
for(const file of ['core','sprites','data','beasts','isle3d','pet','fishdex','aqua3d','pets3dm']){
  if(file==='pet')ctx.PP.G={isle:true,W:1000,pets:[],ground:700};
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../renderer/js',file+'.js'),'utf8'),ctx,{filename:file});
}
const {PP}=ctx;
let cases=0,max=0;
function check(m,id){
  assert(m.p.length>0&&m.p.length===m.n.length&&m.n.length===m.c.length,id);
  assert.equal(m.m.length*3,m.p.length);
  for(const a of [m.p,m.c,m.w,m.m,m.n])assert(a.every(Number.isFinite),id+' 数值异常');
  for(let i=0;i<m.n.length;i+=3){
    const d=Math.hypot(m.n[i],m.n[i+1],m.n[i+2]);
    assert(Math.abs(d-1)<.002,id+' 法线异常 '+i+' '+d);
  }
  max=Math.max(max,m.p.length/9);cases++;
}
const water=Object.keys(PP.PET3DM.SP).filter(id=>PP.PET3DM.SP[id].aqua);
assert.equal(water.length,5);
for(const id of water){
  assert.equal(PP.PET3DM.SP[id].aqua,id);
  for(const coat of [...PP.SPECIES[id].coats,'shiny']){
    const p=PP.Pet.create(id,coat,'验收',{shiny:coat==='shiny'});
    for(const [anim,t] of [['idle',0],['walk',.3],['sit',.75],['sleep',1.5]]){
      p.anim=anim;p.t=t;const m=new PP.g3.Mesh();
      PP.PET3DM.put(m,p,0,0,0,.32,5);check(m,id);
      const zz=m.p.filter((_,i)=>i%3===2);
      assert(Math.min(...zz)>-.16 && Math.max(...zz)<6,id+' 脱离站立空间');
    }
  }
}
const ids=new Set([...Object.keys(PP.FISHDEX.BY).filter(id=>!['boot','bottle'].includes(id)),
  ...water,'shrimp','reef','duckM','duckF','tadpole','jelly','snail','mussel']);
for(const id of ids)for(const lod of [0,1]){
  const m=new PP.g3.Mesh();
  PP.AQUA.put(m,id,0,0,0,.6,1,{lod,phase:.31,pitch:.07,wag:.14});check(m,id);
}
console.log({water,models:ids.size,cases,max});
