// node scripts/test-depth-wildlife.cjs [--dense]
// 三处谷地、六种旧档观察号。按游戏本身的地形及动植物网格取样，分别核对日夜和瞄准。
'use strict';
const assert=require('node:assert/strict'),dense=process.argv.includes('--dense');
function observer(L,a,r,offset=0){
  const K=2.83/1.155,pin=L.pins[L.craftData.pin],possibles=[];
  for(let k=0;k<36;k++){
    const turn=a.yaw+offset+Math.PI*k/18,x=a.u+r*Math.cos(turn),y=a.v+r*Math.sin(turn);
    const q={u:x,v:y,z:L.ground(x,y)};
    if(q.z==null||L.edge(x,y)<.766||L.roof(x,y)<q.z+7.5||L.water(x,y)!=null||Math.hypot(x-pin.u,y-pin.v)<4.381)continue;
    if(L.solids.some(s=>s.z<q.z+7&&s.h+s.z>q.z+.097&&Math.hypot(x-s.u,y-s.v)<s.r+.741))continue;
    const yaw=Math.atan2(a.v-y,a.u-x),pitch=Math.atan2(a.z+a.height*.541-q.z-5.836,K*r);
    possibles.push({q,yaw,pitch,turn:Math.abs(Math.atan2(Math.sin(a.yaw+offset-turn),Math.cos(a.yaw+offset-turn)))});
  }
  return possibles.sort((a,b)=>a.turn-b.turn);
}
module.exports={observer};
function test(){
  const {R,P,rooms}=require('./test-depth-craft.cjs')(null,Date,true);
  const models=require('./test-fauna-turns.cjs').models();
  const raw=models.PET3DM.put,tags=[],check={timesteps:0,models:0,species:[],gazes:0,rushes:0,turns:0,peak:0,largest:0};
  R.load('depthWildlife');
  const W=P.DEPTH_WILDLIFE,T=2.83/1.155;
  P.SPR=models.SPR;
  let real=false,phase='day',capture;
  const pet=R.pet('cat');pet.d.id='polly';
  let f={p:pet};
  Object.assign(P.G,{pets:[pet],all:[pet],isle:true,save:{settings:{mainId:'polly'},econ:{}}});
  P.econ={ITEMS:{},E:()=>P.G.save.econ};
  P.isle={dest:()=>null,fpState:()=>f,fpOn:()=>true};P.save={soon(){}};
  R.ctx.window.addEventListener ||=()=>{};
  P.env={get:()=>({fx:{},time:{phase}})};
  R.load('journal');
  P.PET3DM={put:(m,p,...args)=>{
    assert(p.groundAt&&p.pal&&Number.isFinite(p.t)&&Number.isFinite(p.iw.d));
    if(real)raw(m,p,...args);
  }};
  const eco=Object.freeze({air:.74,fauna:.59,food:.55,wet:.44,cover:.51});
  const dist=(a,b)=>Math.hypot(a.u-b.u,a.v-b.v);
  const day={meadow:'deer',undergrove:'rabbit',cave:'brownbear'};
  const night={meadow:'rabbit',undergrove:'hedgehog',cave:'porcupine'};
  for(const [id,{L,pin}] of Object.entries(rooms)){
    const home={u:pin.u,v:pin.v,z:pin.z},far={...home,u:pin.u+61};
    let t=112;
    const tick=(q,dt=1/30,show=false,stock=eco)=>{
      t+=dt;check.timesteps++;real=show;capture=null;
      const m=new P.g3.Mesh();
      m.capturePet=(tpl,pos,ns,pk)=>{
        assert(!capture);check.models++;
        const p=pos.slice(0,tpl.P.length);
        assert(p.every(Number.isFinite));assert(ns.slice(0,p.length).every(Number.isFinite));
        capture={pk,p};return true;
      };
      W.dyn(m,L,{player:q,t,eco:stock,primary:true});
      for(const v of ['p','m','n','w','c'])assert(m[v].every(Number.isFinite));
      const a=W.current(L);
      if(!a){assert(!capture&&m.m.length===0);return null;}
      assert.equal(a.id,id);assert.equal(a.species,phase==='day'?day[id]:night[id]);
      assert(Math.abs(a.z-L.ground(a.u,a.v))<1e-5);
      assert(!L.water(a.u,a.v));assert(L.edge(a.u,a.v)>a.r);
      for(const b of L.solids)if(b.z<a.z+a.height&&b.z+b.h>a.z+.018)assert(dist(a,b)>a.r+b.r-.01,id+' 世界障碍 '+[dist(a,b),a.r,b.r,a.species]);
      if(real){
        assert.equal(capture?.pk,a.pk*32);
        let min=99,high=-99,outer=0;
        const p=capture.p;
        for(let k=0;k<p.length;k+=3){
          const x=p[k],y=p[k+1],z=p[k+2],h=L.ground(x,y);
          assert.notEqual(h,null);
          min=Math.min(min,z-h);high=Math.max(high,z-a.z);outer=Math.max(outer,Math.hypot(x-a.u,y-a.v));
        }
        assert(min>-.218&&min<.249,a.species+' 对地 '+[min,a.vel,a.dodge]);
        assert(high>.55*a.height&&high<1.35*a.height,a.species+' 身高 '+high);
        check.largest=Math.max(check.largest,outer);
      }
      return a;
    };
    for(const hour of ['day','night']){
      phase=hour;
      assert(!tick(far)&&!tick(home,2,true,{...eco,air:.019})&&!tick(home,2,true,{...eco,fauna:.006}));
      const a=tick(home,.11,true),idtag=id+'/'+a.species;
      assert.equal(W.species(id).find(s=>s.species===a.species).pk,a.pk);
      check.species.push(idtag);assert(!tick(far));
      let turn=0,n=0,farthest=0,last=tick(home,1,true);
      for(;n<940;n++){
        const p=tick(home,1/25,n%34===0);
        const d=dist(last,p);
        const yaw=Math.abs(Math.atan2(Math.sin(last.yaw-p.yaw),Math.cos(last.yaw-p.yaw)));
        assert(d<=p.pace*.057&&yaw<.115,idtag+' 日常姿态跳跃 '+[n,d,yaw]);
        if(yaw>.05)turn++;
        farthest=Math.max(farthest,dist(a,p));
        if(n%50===0)assert.deepEqual(tick(home,0),p);
        last=p;
      }
      check.turns+=turn;
      assert(turn>4&&last.walk>3&&farthest>1,idtag+' 终日不动 '+[turn,last.walk,farthest]);
      tick(far);tick(home);
      const poses=observer(L,a,4.913,-.624);
      const pick=poses.find(p=>{
        f={...p,p:pet,depth:{index:L.index}};
        return W.nearby(L,f);
      });
      assert(pick,idtag+' 无法在附近安全观察');
      const orig=W.nearby(L,f);
      for(const key of ['go','request','work','pending','run','arrival']){
        f.depth[key]={};assert(!W.nearby(L,f));delete f.depth[key];
      }
      for(const key of ['swim','air','auto']){
        f[key]=true;assert(!W.nearby(L,f));delete f[key];
      }
      assert(!W.nearby(L,{...f,yaw:f.yaw+.119}));
      assert(!W.nearby(L,{...f,pitch:f.pitch+.179}));
      assert(!W.nearby(L,{...f,q:home,yaw:f.yaw+Math.PI}));
      assert(!W.observe(L,f,{...orig,pk:orig.pk+1}));
      assert(!P.journal.note('observe',{...orig,place:id,id:a.species,pet}));
      const seen=P.journal.memories(pet).length;
      assert(W.observe(L,f,orig,line=>tags.push(line)));
      assert(W.observe(L,f,orig,line=>tags.push(line)));
      assert.equal(P.journal.memories(pet).length,seen+1);
      const list=P.journal.memories(pet).filter(e=>e.pk===a.pk&&e.place===id&&e.id===a.species);
      assert.equal(list.length,1);
      check.gazes++;
      const end=tick(f.q,11.5,true);
      assert(dist(a,end)<.27,idtag+' 切屏后闪现');
      tick(far);
      // 玩家从开阔岸边直冲兽径。检查预测性退让、地面、步幅，再离开现场。
      const paths=observer(L,a,6.1,0);
      let pathsTried=0;
      for(const speed of dense?[3.8,7.2,13.2]:[7.2])for(let i=0;i<paths.length;i+=dense?1:Math.max(1,Math.floor(paths.length/4))){
        const p=paths[i],v={u:Math.cos(p.yaw),v:Math.sin(p.yaw)},start=p.q;
        let prev=tick(start,.614),dodge=0,mind=9;
        for(let j=1;j<=42;j++){
          const u=start.u+j*.18*v.u,vv=start.v+j*.18*v.v;
          const z=L.ground(u,vv);
          if(z==null||L.water(u,vv)!=null||L.solids.some(b=>Math.hypot(b.u-u,b.v-vv)<b.r+.53))break;
          const h={u,v:vv,z},cur=tick(h,.18/speed,j%12===0||dense&&dist(prev,h)<a.r+1.396);
          if(cur.dodge)dodge++;
          mind=Math.min(mind,dist(h,cur));
          const actual=dist(prev,cur)*speed/.18;check.peak=Math.max(check.peak,actual);
          assert(actual<=cur.burst+.001,idtag+' 动物闪移');prev=cur;
          if(capture&&dist(cur,h)<a.r+1.26){
            let near=Infinity;
            for(let k=0;k<capture.p.length;k+=3){
              const x=capture.p[k],y=capture.p[k+1],z=capture.p[k+2]-h.z;
              if(z>=0&&z<6.4)near=Math.min(near,Math.hypot(x-h.u,y-h.v));
            }
            check.skinGap=Math.min(check.skinGap??9,near);
            assert(near>.287,idtag+' 贴近时模型碰到主角 '+[i,j,near]);
          }
        }
        tick(far);pathsTried++;check.rushes++;
        assert(mind>a.width+.42,idtag+' 无侧身余量 '+[i,speed,mind]);
        if(mind<2.5)assert(dodge>0,'贴身未躲避 '+idtag);
        (check.min||={})[idtag]=Math.min(mind,check.min[idtag]||9);
      }
      assert(pathsTried>1);
    }
  }
  assert.equal(check.gazes,6);assert.equal(P.journal.memories(f.p).length,6);
  assert(tags.every(s=>s&&!/undefined|null/.test(s)));assert.equal(tags.length,12);
  console.log(JSON.stringify(check));
}
if(require.main===module)test();
