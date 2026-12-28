// 人工控制同伴到达时刻，覆盖同伴出发前以及在路上时，玩家刚刚点了物件或敲了键的情形。
// 使用真实动作生成器和内存宠物，不读本人存档、输入或系统时间线。
'use strict';
const assert=require('node:assert/strict');
global.window={};
for(const file of ['core','sprites','data','beasts','world','pet','actions'])require('../renderer/js/'+file+'.js');
const PP=window.PP,{G,Pet,ACTIONS:A}=PP;
let checked=0,invite=0,finished=0,breaks=0;
PP.diary={add(){},count(p,act){if(act==='social')finished++;}};
PP.hearts=()=>{};
const fail=[];
const busy=[
  ['deskVisit'],['fishDesk'],['knead',{anim:'type'}],['trick'],['emerge'],['enterDoor'],
  ['held',{held:true}],['landing',{airborne:true}],['eat'],['treat'],['toilet'],['drink'],['remind'],
  ['idle',{inDoor:true}],['idle',{peek:true}],['idle',{transit:true}],['idle',{edgePeek:{side:'left'}}],
  ['idle',{inDen:true}],['idle',{sleeping:true}],['idle',{carry:{}}],['idle',{petting:.2}],
  ['idle',{n:{battery:18}}],['idle',{removed:true}]
];
for(const mode of ['mini','band'])for(const [act,flags={}] of [...busy,['idle'],['wander']])for(const stage of ['start','approach']){
  const accept=Object.keys(flags).length===0&&['idle','wander'].includes(act);
  Object.assign(G,{W:1140,H:720,save:{settings:{mode,quiet:true,size:2}},t:2,ground:583});
  const a=Pet.create('sheep',null,'远客',{shiny:false}),b=Pet.create('hedgehog','brown','在家',{shiny:false});
  PP.F={main:()=>b};PP.scene={active:()=>false};
  G.pets=[a,b];G.all=G.pets;
  for(const p of G.pets){
    p.interrupt(true);
    Object.assign(p,{action:'idle',x:p===a?190:615,inDoor:false,inDen:false,sleeping:false,peek:false,transit:false,airborne:false,carry:null});
    p.n.battery=99;
  }
  const occupy=()=>{
    b.action=act;b.gen=(function*(){yield 40;})();b.target=act==='deskVisit'?843:null;
    for(const [key,value]of Object.entries(flags)){
      if(key==='n')Object.assign(b.n,value);
      else if(key==='removed')G.pets=[a];
      else b[key]=value;
    }
  };
  if(stage==='start')occupy();
  const meet=A.social.call(a),first=meet.next();
  if(stage==='approach')occupy();
  const position=b.target,other=b.gen;
  if(!first.done){
    a.x=a.target;a.target=null;
    meet.next();
  }
  if(accept){
    invite++;assert.equal(a.partner,b);assert.equal(b.partner,a);assert.equal(b.action,'with');
    a.d.rel[b.d.id]=58;
    // 走到聊天、追逐或理毛的结束处，检查双方均解除约束。再测中途点选取消。
    const original=Math.random;Math.random=()=>[.2,.61,.93][invite%3];
    try{
      let n=0;
      for(let row=meet.next();!row.done;row=meet.next()){
        assert(++n<40);
        if(typeof row.value==='function'){
          for(const q of [a,b])if(q.target!=null){q.x=q.target;q.target=null;}
          assert(row.value());
        }
      }
    }finally{Math.random=original;}
    assert(!a.partner&&!b.partner);b.step();assert(!b.gen);
    b.action='idle';
    const retry=A.social.call(a);retry.next();a.x=a.target;a.target=null;
    retry.next();assert.equal(a.partner,b);a.interrupt(true);
    assert(!b.partner);b.step();assert(!b.gen);breaks++;
  }else if((stage==='start'&&!first.done)||a.partner||b.partner||b.action!==act||position!==b.target||other!==b.gen){
    fail.push({mode,stage,act,flags:Object.keys(flags),now:b.action,target:b.target});
  }
  checked++;
}
console.log(JSON.stringify({checked,invite,finished,breaks,failed:fail.length,fail}));
assert.equal(fail.length,0);assert.equal(finished,8);assert.equal(breaks,8);
