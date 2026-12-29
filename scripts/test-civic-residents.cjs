// 十八种工装和手持物的索引绘制、CPU 展开以及两脚横向/纵向贴坡。
// 动态网格是复用缓存。测试每帧立刻读完，不把下一帧的顶点当成上一帧。
'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm');
const env=vm.createContext({window:{},console,performance});
const P=require('./load-landscapes.cjs')(env),city=P.METRO3D;
const roster=P.VELLORA.roster.slice(9),lod=[3,8,14,19];
const modes=['working','moving','talk','carry','idle','working-talk'];
const ground=()=>0;
function draw(i,d,t,mode,floor=ground,raw=false){
  const m=new P.g3.Mesh(),bins=[];
  const u=24,v=43.5,z=floor(u,v),player={u:u+d,v,z},pk=7550+i;
  const moving=mode==='moving'||mode==='carry';
  const p={id:roster[i].id,pk,u,v,z,yaw:.67,step:moving?1:0,pace:moving?1.18:0,
    working:mode.startsWith('working'),talk:mode.endsWith('talk'),carry:mode==='carry',ground:floor};
  if(!raw)m.capturePet=(tpl,pos,normal,id)=>{
    bins.push({tpl,pos,normal,id});
    return true;
  };
  assert.equal(city.resident(m,{t,player},p),true,p.id+' 加载');
  return {m,p,bins,pk};
}
function low(pos,p){
  let a=9;
  for(let j=0;j<pos.length;j+=3){
    a=Math.min(a,pos[j+2]-p.ground(pos[j],pos[j+1]));
  }
  return a;
}
assert.equal(roster.length,18);
assert.equal(city.resident(new P.g3.Mesh(),{},{id:'unknown'}),false);
const statistics={roles:roster.length,poses:0,slopes:0,bodyTemplates:0,toolTemplates:0,minZ:10,maxZ:-10,LOD:[]};
const bodies=new Set(),tools=new Set(),limit=[6200,4430,2250,565];
const legacy=process.argv.includes('--legacy');
const times=[.219,.586,.927,1.847];
for(const [index,d] of lod.entries()){
  let min=Infinity,max=0,combined=0;
  for(const [i,r] of roster.entries()){
    const id=r.id,poses={};let peak=0;
    for(const mode of modes){
      const contacts=[];
      for(const t of times){
        const {bins,p,pk}=draw(i,d,t,mode);
        assert.equal(bins.length,p.carry||p.working?2:1,id+' 物件 '+mode);
        const body=bins.at(-1),tool=bins.length===2?bins[0]:null;
        bodies.add(body.tpl);
        if(tool)tools.add(tool.tpl);
        assert(low(body.pos,p)>.014&&low(body.pos,p)<.026,id+' 平地支撑脚离地');
        if(tool)assert(low(tool.pos,p)>0,id+' 手持物埋入地面');
        const total=bins.reduce((s,b)=>s+b.tpl.I.length/3,0);
        min=Math.min(min,total);max=Math.max(max,total);
        peak=Math.max(peak,total);
        if(legacy||index)assert(total<limit[index],id+' 超出近远景预算 '+total+' 面');
        else{
          // 实体工作物独立提交。另由 test-vellora-inhabitants 逐索引量发辫、工具与衣身各自的成本。
          assert(total<6800&&body.tpl.M.length<6600&&(tool?.tpl.M.length||0)<660,id+' 工装与物件过重 '+total+' 面');
        }
        for(const {tpl,pos,normal,id:pick} of bins){
          assert.equal(pick,pk*32,id+' 拾取编号');
          assert.equal(tpl.P.length,pos.length);
          assert.equal(tpl.N.length,normal.length);
          assert.equal(tpl.I.length,tpl.M.length*3);
          assert(pos!==tpl.P&&normal!==tpl.N,id+' 被覆盖的局部模板');
          for(let j=0;j<pos.length;j++)if(!Number.isFinite(pos[j]+normal[j]))assert.fail(id+' 非有限顶点');
        }
        const snap=mode==='working-talk'?body.pos:tool?.pos||body.pos;
        contacts.push(snap.slice());
        if(t===times[0]){
          poses[mode]=body.pos.slice();
          if(mode==='working'){
            const raw=draw(i,d,t,mode,ground,true).m;
            assert.equal(raw.p.length,9*total,id+' CPU 展开数量');
            let k=0;
            for(const b of bins){
              for(const vert of b.tpl.I){
                for(let axis=0;axis<3;axis++,k++){
                  assert.equal(raw.p[k],b.pos[vert*3+axis]);
                  assert.equal(raw.n[k],b.normal[vert*3+axis]);
                }
              }
            }
          }
        }
        statistics.poses++;
      }
      assert(contacts.slice(1).some(q=>contacts[0].some((v,j)=>Math.abs(v-q[j])>.003)),id+' 姿态僵停 '+mode);
    }
    assert(poses.working.some((v,j)=>Math.abs(v-poses['working-talk'][j])>.01),id+' 交谈没有响应');
    combined+=peak;
    assert(poses.moving.some((v,j)=>Math.abs(v-poses.idle[j])>.029),id+' 走动没有步态');
    for(const [a,b] of [[.7,0],[0,-1.23],[.76,.83],[.96,-.79],[-.744,-.61]]){
      const slope=(u,v)=>a*(u-24)+b*(v-43.5);
      for(let j=0;j<20;j++){
        const {p,bins}=draw(i,d,j*.121,'moving',slope),z=low(bins.at(-1).pos,p);
        assert(z>.008&&z<.028,id+' 斜坡脚底 '+z);
        statistics.minZ=Math.min(statistics.minZ,z);statistics.maxZ=Math.max(statistics.maxZ,z);
        statistics.slopes++;
      }
    }
  }
  assert(combined<limit[index]*roster.length,'全员峰值过大 '+combined);
  statistics.LOD.push({distance:d,min,max,combined});
}
statistics.bodyTemplates=bodies.size;statistics.toolTemplates=tools.size;
assert.equal(bodies.size,roster.length*lod.length,'职业共享了同一张人物网格');
assert.equal(tools.size,roster.length*lod.length*2);
console.log(JSON.stringify(statistics));
