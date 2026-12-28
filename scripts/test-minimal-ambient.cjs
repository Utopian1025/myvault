// node scripts/test-minimal-ambient.cjs
// 独立进程固定在晚九点，同时复现蝴蝶、流星、夜间萤火与节日。测试生产代码而非副本。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
let minimal=false,season='spring',deco='hearts',scene=false,stars=0;
const draws=[];
const P={
  U:{rand:(a,b)=>(a+b)/2,clamp:(v,a,b)=>Math.max(a,Math.min(b,v)),pick:a=>a[0]},
  SPR:{iconSize:()=>[8,8],drawIcon:(ctx,icon)=>draws.push(icon)},
  F:{main:()=>({x:413,d:{scene:'forest'}})},
  events:{shootingStar:()=>stars++},env:{at:()=>({fx:{snow:season==='winter'},season})},
  isMinimal:()=>minimal,scene:{active:()=>scene},season:()=>season,holiday:()=>({deco})
};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../renderer/js/world.js'),'utf8'),{
  window:{PP:P},Date:class extends Date{getHours(){return 21;}},
  Math:Object.assign(Object.create(Math),{random:()=>0})
});
const G=P.G,A=G.ambient,ctx={fillRect(){draws.push(this.fillStyle);}};
G.save={settings:{mode:'mini'}};
function draw(){draws.length=0;P.world.renderAmbient(ctx);P.world.renderParticles(ctx);return draws.slice();}
const cases=[];
for(const [s,k] of Object.entries({spring:'leaf',summer:'firefly',autumn:'leaf',winter:'snow'})){
  for(const h of ['hearts','confetti']){
    minimal=scene=false;season=s;deco=h;
    G.particles.length=0;A.nextStar=A.nextBug=0;A.bug=null;
    const count=stars;
    P.world.updateAmbient(.05);
    const b=A.bug;assert(b);assert.equal(stars,count+1);
    const expected=[k,h==='hearts'?'icon':h,'star'];
    assert.deepEqual(Array.from(G.particles,p=>p.kind),expected);
    assert(G.particles.every(p=>p.ambient));assert(draw().length>8);
    // 模式切换与下次 update 可能相隔一帧，不得先露出上一个场景的环境。
    minimal=true;assert.deepEqual(draw(),[]);
    A.nextStar=A.nextBug=0;
    for(let i=0;i<200;i++){P.world.updateAmbient(.05);P.world.updateParticles(.05);}
    assert.equal(A.bug,null);assert.equal(stars,count+1);assert.deepEqual(draw(),[]);
    assert.equal(G.particles.length,0);
    P.puff(10,10,1);P.hearts(45,80);assert.deepEqual(draw(),['#ffffff','heart']);
    minimal=false;scene=true;P.world.updateAmbient(.05);
    assert.equal(A.bug,b);assert(!G.particles.some(p=>p.kind===k));
    assert(draw().length>8);
    cases.push([s,h]);
  }
}
console.log('通过季节与节日',cases.length,'组，极简静置',cases.length*200,'帧，原始互动爱心和粒子均仍可见');
