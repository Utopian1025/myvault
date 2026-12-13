// Compare the same walk with different tick lengths, a jump, flooding and a change of protagonist.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const window={PP:{SPR:{HUMAN:new Set(['tester'])}}};
vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../renderer/js/groundTracks.js'),'utf8'),{window});
const T=window.PP.TRACKS;
const f={q:{u:0,v:0,z:0},p:{d:{species:'cat'},action:'fp'}};
function walk(sp,hz,d=7.6,stage='snow',rain=false){
  f.q={u:0,v:0,z:0};f.tracks=null;
  f.p.d.species=sp;
  for(let j=1;j<=hz;j++){
    const {u,v,z}=f.q;
    f.q.u=j*d/hz;f.q.z=f.q.u*.16;
    T.walk(f,stage,u,v,z,1/hz,j*1000/hz,stage==='snow',rain);
  }
  return T.collect(f.tracks,1000);
}
const list='cat dog fox rabbit arctichare hamster marmot pig capybara hedgehog porcupine dragon lion tiger snowleopard polarbear brownbear arcticfox fennec zebra antelope hippo cow yak alpaca deer sheep camel otter meerkat monkey bat seal octopus chick duck penguin parrot seagull albatross frog turtle crab shark gardeneel'.split(' ');
assert.equal(list.length,45);
let steps=0;const kinds=new Set();
for(const sp of list){
  const a=walk(sp,12),b=walk(sp,30),c=walk(sp,60);
  assert(a.count>=5&&a.count<=T.MAX&&a.count===b.count&&b.count===c.count,sp+' density');
  kinds.add(a.marks[0].kind);
  for(const [j,m]of a.marks.entries()){
    assert.ok(Math.abs(m.x-b.marks[j].x)<.0001&&Math.abs(m.x-c.marks[j].x)<.0001,sp+' step');
    assert.ok(Math.abs(m.z-m.x*.16)<.0001);
    assert(m.x>=a.bounds[0]&&m.x<=a.bounds[2]&&m.y>=a.bounds[1]&&m.y<=a.bounds[3]);
    if(j)assert.equal(a.marks[j-1].sign,-m.sign);
    assert.equal(Math.abs(a.data[8*j+6]),T.pattern(sp)[0]+1);
    steps++;
  }
}
assert(kinds.size>=11);
assert.equal(walk('tiger',30,36).count,T.MAX);
assert.equal(walk('cat',30,6.8,'lake'),null);
assert.equal(T.collect(walk('deer',30,7.7,'beach',true),7800),null);
assert.ok(T.collect(walk('deer',30,7.7,'beach',false),7800));
assert.equal(T.collect(f.tracks,30000),null);
assert.equal(T.pattern('tester')[0],11);
for(const condition of ['air','swim','pose','glide']){
  f[condition]=true;assert.equal(walk('cat',30),null);f[condition]=false;
}
walk('cat',30);
const n=f.tracks.count;
f.q.u+=12;T.walk(f,'snow',7.6,0,f.q.z,.033,1010,true,false);
assert.equal(f.tracks.marks.length,n);
f.p.d.species='deer';
const {u,v,z}=f.q;f.q.u+=.13;
T.walk(f,'snow',u,v,z,.033,1050,true,false);
assert.equal(f.tracks.marks.at(-1).kind,1);assert.equal(f.tracks.marks[0].kind,0);
T.walk(f,'desert',f.q.u,v,z,.033,1070,false,false);
assert.equal(f.tracks.marks.length,0);
console.log('45 种，'+kinds.size+' 种动物痕迹，'+steps+' 个步点×12、30、60Hz，离地、下水、过门、更换主角、淡出均通过');
