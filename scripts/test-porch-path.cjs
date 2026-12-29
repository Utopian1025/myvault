// node scripts/test-porch-path.cjs。石桥、两边长凳与门。真实脚掌步进另见 test-castle-route-art.cjs --walk-porch。
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const {P,context,load}=require('./isolated-castle.cjs')();
load('js/fort',s=>s.replace('PP.FORT = {','PP.FORT = {gateIsle,'));
const F=P.FORT,G=F.GATEI,C=Math.cos(G.outward),S=Math.sin(G.outward);
const code=fs.readFileSync(path.join(__dirname,'../renderer/js/island.js'),'utf8').replace(/\r/g,'');
const part=(a,b)=>code.slice(code.indexOf(a),code.indexOf(b,code.indexOf(a)));
const init=vm.runInContext('(()=>{const g3=window.PP.g3;'+code.match(/  const VX = [^\n]+/)[0]+'\n'+
  code.match(/  const BODYC = [^\n]+/)[0]+'\n'+part('function voxStart(','function voxStep(')+
  ';return {BODYC,VX,voxStart,fillVox};})()',context);
const at=(x,y)=>[G.c[0]+x*C-y*S,G.c[1]+x*S+y*C];
const {VX:v,BODYC:samples}=init;
let n=0,bad=0;
for(const season of ['summer','winter']){
 const m=new P.g3.Mesh();
 P.FORT.gateIsle(m,{season,snow:season==='winter'});
 const batch=init.voxStart(m,null);init.fillVox(batch,null);
 const V=batch.V,{g,nx,ny,u0,v0,z0}=V;
 const i=(u,o)=>Math.floor((u-o)/v);
 const idx=(x,y,z)=>(z*ny+y)*nx+x;
 const blocked=(x,y)=>{
   const [a,b]=at(x,y);
   for(const [r,t] of samples){
     const X=i(a+r,u0),Y=i(b+t,v0);
     for(let h=i(1.75,z0);h<=i(8.55,z0);h++){
       if(g[idx(X,Y,h)]!==1)continue;
       return [u0+X*v,v0+Y*v,z0+h*v];
     }
   }
 };
 let checks=0,failed=0;
 function pass(name,[x,y],[a,b]){
   const len=Math.ceil(Math.hypot(x-a,y-b)/.016);
   let hits=0,first;
   for(let k=0;k<=len;k++){
     const u=x+(a-x)*k/len,w=y+(b-y)*k/len,obstacle=blocked(u,w);
     checks++;
     if(obstacle){first??=[+u.toFixed(3),+w.toFixed(3),obstacle];hits++;}
   }
   failed+=hits;
   if(hits)console.log(season,name,hits,first);
 }
 for(const side of [-1,1]){
   for(const d of [-4.27,-4.1,-3.93,-3.78]){
     const rise=[d,.054],end=[-2.302,side*3.581];
     pass('长椅 '+side+' '+d,rise,end);
   }
   const low=[-2.302,side*3.581],middle=[-3.347,side*1.69];
   pass('回廊 '+side,low,middle);
   pass('侧径 '+side,middle,[-3.571,.08]);
   pass('歇脚 '+side,low,[-2.13,side*3.88]);
   for(const y of [0,.257,.543,.751])pass('进门 '+side+' '+y,[-5.372,side*y],[3.031,side*y]);
 }
 console.log({season,checks,failed});
 n+=checks;bad+=failed;
}
assert(n>4000);assert.equal(bad,0,'星环亭路上不应有阻挡');
