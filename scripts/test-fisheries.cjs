// node scripts/test-fisheries.cjs [证据目录]
// 只用隔离存储。湖床来自正式场景，钓获通过真实选种、鱼体、收竿和存档结算。
// 屏幕操作与追鱼网格另见 test-angling.cjs，游程见 test-lake-crossings.cjs。
'use strict';
process.env.TZ='Asia/Shanghai';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {ground,stats}=require('./survey-fisheries.cjs');
const {boot,day}=require('./isolated-habitats.cjs');
const world=ground(),out=process.argv[2];
const r=n=>+n.toFixed(4);
const report={scenes:{},small:{},pressure:{},stale:{}};
const prepare=async opt=>{
  const a=await boot(opt);
  a.P.DEST=world.DEST;a.P.CITY=world.CITY;
  return a;
};
// 明水面的日照面积独立用三角扇积分，并按实际岸线密采样核对。验证九个可站的浅台和钓位。
function spring(P){
  const C=P.CITY,b=P.BASINS.sites.home,[x,y]=[25,4.388];
  const lit=C.SHORE.reduce((sum,[u,v],i)=>{
    const [s,t]=C.SHORE[(i+1)%C.SHORE.length];
    return sum+.5*Math.abs((u-x)*(t-y)-(v-y)*(s-x));
  },0);
  assert(Math.abs(lit-b.sun)<=.00051,'岸线面积已变，需要重烘');
  let samples=0;
  for(let i=0;i<480;i++)for(let j=0;j<300;j++)if(C.inPond(17.5+(i+.5)/32,.25+(j+.5)/32))samples++;
  assert(Math.abs(samples/1024-lit)<.059);
  const row=stats(P,'home');
  assert.deepEqual(JSON.parse(JSON.stringify(b)),row.shape,'水量、底床、深槽与光照需同时重测');
  for(const [u,v,z] of C.SHELVES){
    assert(C.inSpring(u,v));
    assert(Math.abs(C.groundZ(u,v)-z)<.001);
  }
  const {aim}=P.ANGLING.bankList('home')[0];
  assert(C.inPond(...aim,-.31));
  assert(P.FISHERY.place('home',{u:aim[0],v:aim[1]}).depth>1.35);
  report.spring={lit:r(lit),sampled:samples/1024,waterbed:row.water[0],shelves:C.SHELVES.length,aim,capacity:b.capacity};
}
// 盲鱼只在桌面石洞与林下暗潭。必须在实际生成的水面上完成可点水域、食物与体型检查。
// 在主岛的明水、湖、浅洞不能以“已登记”代替实地可钓。
function actualCaves(P,seen){
  const {PP:A,G}=require('./test-desktop-geometry.cjs').models();
  A.FISHERY=P.FISHERY;A.ANGLING={kindOf:P.ANGLING.kindOf};G.pets=[];G.isle=false;
  const F=P.FISHERY,D=P.FISHDEX;
  assert(!seen.has('caver'),'三维场景误放入盲鱼');
  report.caves={};
  for(const id of ['cave','undergrove']){
    G.save.settings.scene=id;
    const {L}=A.scene.layout(),V=L.v,g=A.scene.geo();let clicks=0,chosen;
    for(const n of V.fishPixels){
      const x=V.cx0+V.p*((n%V.cw)+.5),y=g.y0+V.p*(Math.floor(n/V.cw)+.5);
      const hit=A.scene.hot(x,y)?.water;
      if(!hit)continue;
      const cast={...hit,desktop:true},h=F.place(id,cast);
      if(h.closed||!F.room(h,D.BY.caver))continue;
      assert(hit.scene===id&&hit.kind==='cave'&&hit.poolFloor);
      clicks++;
      if(!chosen&&D.pool(hit.kind,id,cast).some(([f,w])=>f.id==='caver'&&w>0)){
        const f=D.BY.caver,fish=D.individual(f,cast);
        assert(fish&&fish.cm>=f.size[0]&&fish.cm<=F.room(h,f));
        assert(!F.room({...h,closed:true},f));
        chosen={u:hit.u,v:hit.v,area:h.area,cm:fish.cm,max:F.room(h,f)};
      }
    }
    assert(chosen&&clicks>=100,'真实桌面找不到洞穴鱼 '+id);
    report.caves[id]={clicks,...chosen};
  }
  seen.add('caver');
}
function physical(a){
  spring(a.P);
  const {P}=a,H=P.FISHERY,D=P.FISHDEX,B=P.BASINS;
  const native=P.env.at,dice=P.ECO.rng,rand=P.U.rand;
  const seasons=['spring','summer','autumn','winter'],hours=['dawn','day','dusk','night'];
  const all=new Set(),seen=new Set();
  assert.deepEqual(Object.keys(B.sites),['home',...world.DEST.LIST.filter(id=>world.DEST.B[id].wl!=null)]);
  // 把尺寸上限和巨型变体都压到最不利的一端。
  P.ECO.rng=()=>.037;
  for(const id of Object.keys(B.sites)){
    const basin=B.sites[id],kind=P.ANGLING.kindOf(id),water=world.DEST.B[id];
    assert.equal(basin.capacity,P.WATERSHED.atlas[id].pond);
    const candidates=D.FISH.filter(f=>H.animal(f)&&D.lives(f,kind));
    const record=report.scenes[id]={kind,area:basin.area,volume:basin.volume,top:basin.top,capacity:basin.capacity,
      wet:0,closed:0,rejected:0,splits:0,sizes:0,limits:{},samples:0,bank:[]};
    const points=new Map(),reserve=H.reserve(id);
    for(let y=-4.875;y<62;y++)for(let x=-14.875;x<65;x++){
      const cast={scene:id,kind,u:x,v:y},h=H.place(id,cast);
      if(!h.depth)continue;
      record.wet++;if(h.closed)record.closed++;if(h.flag)record.splits++;
      if(!points.has([Math.min(12,Math.floor(h.depth)),h.flag].join('/')))points.set([Math.min(12,Math.floor(h.depth)),h.flag].join('/'),cast);
      for(const f of candidates){
        const max=H.room(h,f,reserve);
        if(!max){record.rejected++;continue;}
        assert(!h.closed&&h.depth>=.41&&max>=f.size[0]);
        if(h.depth<1.35||h.flag&2)assert(max<=10);
        if(h.depth<3.3||h.flag&4)assert(max<=22);
        if(id==='desert')assert(f.id==='medaka'&&max<=5);
        if(id==='snow')assert(max<=24&&f.id!=='silvercod');
        if(id==='jungle')assert(max<=21);
        if(f.id==='goby')assert(kind==='sea'&&h.depth<=3.7);
        if(!h.open&&max>=30)assert(h.area>=238&&h.top>=6.4&&h.volume>=732);
        record.limits[f.id]=Math.max(max,record.limits[f.id]||0);
      }
    }
    for(const [first,last,flag] of basin.spans)for(const j of [first,(first+last)>>1,last]){
      const cast={scene:id,kind,u:B.min+((j%B.width)+.5)/B.n,v:B.min+(Math.floor(j/B.width)+.5)/B.n};
      const h=H.place(id,cast);assert.equal(h.flag,flag);
      if(flag&1)assert(!candidates.some(f=>H.room(h,f)));
    }
    for(const b of P.ANGLING.bankList(id)){
      const [u,v]=b.aim,cast={scene:id,kind,u,v},h=H.place(id,cast);
      assert(!h.closed&&h.depth>=(water?.ice?.68:.42),id+' '+b.name+' depth '+h.depth);
      points.set(b.name,cast);record.bank.push([b.name,r(h.depth)]);
    }
    for(const season of seasons)for(const phase of hours){
      P.env.at=()=>({time:{phase},season,fx:{rain:phase==='night'?.7:0}});
      for(const cast of points.values()){
        const h=H.place(id,cast);
        for(const [f,w] of D.pool(kind,id,cast)){
          assert(w>0);
          if(!H.animal(f))continue;
          assert(!h.closed&&D.lives(f,kind));
          assert(!f.season||f.season.includes(season));
          assert(!f.when||f.when===phase||f.when==='night'&&phase==='dusk');
          seen.add(f.id);all.add(kind);
          for(const end of [0,1]){
            P.U.rand=(lo,hi)=>end?hi:lo;
            const body=D.individual(f,cast);
            assert(body&&body.cm>=f.size[0]&&body.cm<=H.room(h,f),id+' '+f.id+' '+JSON.stringify(body));
            if(body.vr==='giant')record.sizes++;
          }
        }
        record.samples++;
      }
    }
    assert(record.wet&&Object.keys(record.limits).length);
  }
  P.env.at=native;P.ECO.rng=dice;P.U.rand=rand;
  assert.equal(all.size,5);
  report.threeD=seen.size;
  actualCaves(P,seen);
  const lacking=D.FISH.filter(f=>H.animal(f)&&!seen.has(f.id)).map(f=>f.id);
  assert(!lacking.length,'不可达鱼种 '+lacking);
  const lake=B.sites.lake;
  assert(lake.area>=698&&lake.deep>=323&&lake.nursery>=104&&lake.top>=21&&lake.refuge>=386);
  assert(lake.capacity>3*B.sites.desert.capacity);
  report.species=seen.size;
}
function desktop(a){
  const {P}=a,H=P.FISHERY;
  // 一座 8 格深的小池，斜角与大湖相触。只在有水的同高通道贯通后才连在一起。
  const n=40,W={ok:(x,y)=>x>=0&&x<n&&y>=0&&y<n,h:new Float32Array(n*n),water:new Float32Array(n*n).fill(NaN)};
  const fill=(x,y,w,h,d)=>{for(let a=x;a<x+w;a++)for(let b=y;b<y+h;b++)W.water[a+n*b]=d;};
  fill(4,4,5,5,8);fill(9,9,26,25,8);fill(0,0,2,1,8);fill(4,25,3,4,.7);
  const cast=(id,x,y)=>({scene:id,kind:P.ANGLING.kindOf(id),desktop:true,u:x,v:y,poolFloor:floor(x,y)});
  let floor=H.surveyDesk(W);
  const small=H.place('lake',cast('lake',6,6)),closed=H.place('lake',cast('lake',0,0)),lake=H.place('lake',cast('lake',17,18));
  const littoral=H.place('beach',cast('beach',5,26)),dry=H.place('lake',cast('lake',3,25));
  assert.equal(small.area,25);assert.equal(lake.area,650);assert.equal(closed.area,2);
  assert(closed.closed&&dry.closed&&!littoral.open&&small.pool!==lake.pool);
  const d=P.FISHDEX.BY,room=(h,id)=>H.room(h,d[id]);
  assert(room(small,'medaka')>=3&&!room(small,'carp')&&room(lake,'carp')>=25);
  assert(!room(closed,'medaka')&&!room(littoral,'snapper')&&room(littoral,'goby'));
  fill(8,9,1,1,3);floor=H.surveyDesk(W);
  assert.equal(floor(6,6).area,25);
  fill(8,9,1,1,8);floor=H.surveyDesk(W);
  assert.equal(floor(6,6).area,676);
  report.small={separate:small.area,deep:small.top,tidal:littoral.area,invalid:closed.area,connected:floor(6,6).area};
  // 单独检查一条深但被截断的支汊和一条与深水区连通的岸边浅滩。
  assert(room({...lake,flag:4},'carp')===0&&room({...lake,flag:2},'mandarin')===0);
  assert(room({...lake,depth:.37},'medaka')===0);
  const shelf={...lake,depth:.81};
  assert(room(shelf,'medaka')>=3&&room(shelf,'loach')<=10&&!room(shelf,'catfish'));
  const full=H.reserve('lake');
  for(const [keys,ids] of [[{prey:0},['catfish','mandarin']],[{cover:0},['grass']],[{food:0},['loach','crayfish']],
    [{air:0},['carp','medaka']],[{depth:0},['medaka']],[{adults:0},['loach']]]){
    for(const id of ids)assert(!H.room(lake,d[id],{...full,...keys}),id);
  }
}
const site={scene:'desert',kind:'lake',u:15.05,v:18.19,firstPerson:true};
function reel(a,release){
  const A=a.P.ANGLING,f=A.start(site,null,0);if(!f)return null;
  assert.equal(f.sp.id,'medaka');
  const got=A.reel(Object.assign(f,{ph:'bite',biteEnd:200,letGo:release}),null,100);
  assert(got&&f.receipt&&got._size===f.body.cm&&got._size<=5);
  assert(!A.reel(f,null,100));
  return got;
}
async function pressure(raw){
  const keep=await prepare({raw}),free=await prepare({raw}),idle=await prepare({raw});
  const stats=a=>{
    const {P,S}=a,s=S.desert,fish=P.FISHDEX.BY.medaka;
    const h=P.FISHERY.place('desert',site),b=P.BIOME.fishing('desert',fish,h);
    return {kept:s.kept,freed:s.freed,adult:r(s.shoal),fry:r(s.fry),alarm:r(s.spooked?.medaka||0),
      missing:r(s.species.medaka||0),remaining:r(b.remaining),open:!!P.FISHDEX.pool('lake','desert',site).length};
  };
  const hist=report.pressure;
  hist.start=stats(keep);let n=0;
  while(n<40&&reel(keep,false)){const f=reel(free,true);assert(f&&f.release);n++;}
  assert(n>0&&n<20);
  hist.keep=stats(keep);hist.free=stats(free);hist.idle=stats(idle);
  assert(!hist.keep.open&&hist.free.open);
  assert(hist.keep.adult<hist.idle.adult&&hist.free.adult===hist.idle.adult);
  assert(!hist.free.kept&&!hist.idle.kept&&!hist.keep.freed&&hist.free.freed===n&&hist.keep.kept===n);
  assert(!free.e.tank?.length&&!free.e.bag?.bait_minnow);
  // 青鳉只饲养，活麦穗鱼另测。缸内每一尾都有这次收竿对应的实际水域。
  assert.equal(keep.e.tank.length,n);
  assert.deepEqual(Array.from(keep.e.tank),Array(n).fill('medaka'));
  assert.equal(keep.e.tankOrigins.length,n);
  assert(keep.e.tankOrigins.every(r=>r.id==='medaka'&&r.site==='desert'&&r.kind==='lake'&&r.cm<=5&&r.cm>=3));
  assert.equal(keep.e.bag.bait_minnow||0,0);
  assert.equal(keep.e.bag.fish_fresh||0,0);
  assert(keep.S.lake.shoal===idle.S.lake.shoal);
  assert.equal(keep.e.dex.medaka.n,n);
  const resume=await prepare({raw:keep.copy(),at:keep.at()});
  assert.deepEqual(stats(resume),hist.keep);
  assert.deepEqual([...resume.e.tank],[...keep.e.tank]);
  assert.deepEqual(JSON.stringify(resume.e.tankOrigins),JSON.stringify(keep.e.tankOrigins));
  hist.days=[];let t=0;
  for(const d of [.25,1,4,8,14,30,60,90]){
    const ms=(d-t)*day;t=d;
    for(const a of [keep,free,idle,resume])a.advance(ms);
    const s=stats(keep);assert.deepEqual(stats(resume),s);
    if(d===1)assert(!s.open&&s.alarm<.05&&s.missing>n*.76);
    hist.days.push({d,...s});
  }
  assert(stats(keep).open&&stats(keep).missing<n*.49);
  for(const a of [keep,free,idle,resume])for(const [k,v]of Object.entries(a.P.WATERSHED.balance(a.b)))assert(Math.abs(v)<1e-5,k+' '+v);
}
async function stale(raw){
  const a=await prepare({raw}),{P,e}=a;
  const A=P.ANGLING;
  P.econ.give('bait_worm',2);
  const f=A.start(site,'worm',0);
  assert(f);
  while(reel(a,false))assert(a.S.desert.kept<30);
  const before=[e.bag.bait_worm,e.dex.medaka.n,a.S.desert.kept,a.S.desert.freed,a.S.desert.shoal];
  Object.assign(f,{ph:'bite',biteEnd:1e8});
  assert(!A.reel(f,null,5000)&&f.closed&&!f.receipt);
  const after=[e.bag.bait_worm,e.dex.medaka.n,a.S.desert.kept,a.S.desert.freed,a.S.desert.shoal];
  assert.deepEqual(before,after);report.stale={before,after};
}
(async()=>{
  const a=await prepare(),raw=a.copy();
  physical(a);
  desktop(a);
  await pressure(raw);
  await stale(raw);
  if(out){fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'fisheries.json'),JSON.stringify(report,null,2));}
  console.log('PASS',report.species,'鱼种',Object.values(report.scenes).reduce((n,s)=>n+s.samples,0),'地点时段',
    report.pressure.keep.kept,'次收获后休养',report.pressure.days.map(s=>[s.d,s.remaining]));
})().catch(err=>{console.error(err);process.exitCode=1;});
