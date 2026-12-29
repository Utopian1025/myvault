// node scripts/test-lake-capacity.cjs OUT
// 复测湖底、开口、鱼的回旋空间与鱼群消长。水体格数是游戏空间，不能换算现实养殖量。
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const dir=path.resolve(process.argv[2]);fs.mkdirSync(dir,{recursive:true});
const frame=vm.createContext({window:{},console,performance}),P=require('./load-landscapes.cjs')(frame);
for(const name of ['aqua3d','angling','watershed','biome'])
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../renderer/js/'+name+'.js'),'utf8'),frame,{filename:name});
const D=P.DEST,L=P.BASINS,F=P.FISHERY,B=P.BIOME,R=P.RIVER_LIFE,W=P.WATERSHED,DX=P.FISHDEX;
const {stats,castGrid,survey}=require('./survey-fisheries.cjs'),id='lake',shape=L.sites[id],water=D.B[id].wl;
// 对存盘期间没有推进的观测、重新读回、连日风雨分别取样。
const save={watershed:W.create(17439,1968421)};P.G={save:{econ:{metro:save}}};
const q=stats(P,id),grid=castGrid(P,id),width=L.width,one=1/L.n,xy=j=>[L.min+(j%width+.5)*one,L.min+(Math.floor(j/width)+.5)*one];
const {min,max,floor,ceil}=Math,round=n=>+n.toFixed(5),K=2.83/1.155;
assert.deepEqual(q.shape,JSON.parse(JSON.stringify(shape)), '水系表过期');
assert.equal(W.atlas.lake.pond,shape.capacity);
const live=save.watershed.sites[id],reserve=F.reserve(id),seasons=['spring','summer','autumn','winter'],phases=['dawn','day','dusk','night'];
const species=Object.values(DX.BY).filter(f=>f.size&&f.eff!=='junk'&&f.eff!=='letter'&&
  seasons.some(s=>phases.some(p=>R.active(f,id,p,s)))&&F.room(F.place(id),f,reserve)>0);
const output={shape:{...shape,spans:shape.spans.length},stages:[],swimming:{},bank:{},live:{},evolution:[],checks:0};
const report=()=>fs.writeFileSync(path.join(dir,'capacity.json'),JSON.stringify(output,null,2)+'\n');
const band=new Set([...L.levels,6.4,7.8,11,15,18]),main=survey(grid,.25),label=main.groups[0].id;
for(const depth of band){
  const rec=survey(grid,depth),top=rec.groups[0];
  output.stages.push({depth,count:rec.groups.length,total:rec.total,area:top?.area||0,low:top?.low});
}
const basin=main.groups[0],g=.45;
output.scale={metrePerTile:g,horizontalArea:round(basin.area*g*g),maxDepth:round(basin.top*g/K),
  meanDepth:round(basin.volume*g/(K*basin.area)),volume:round(basin.volume*g**3/K)};
assert(basin.area===shape.area&&basin.volume===shape.volume&&shape.top>=11&&shape.volume>=1840);
const points=[];
const floorAt=require('./field-ground.cjs')(D,id);
let worst=0;
for(let i=0;i<grid.length;i++)if(main.visited[i]===label){
  const [u,v]=xy(i),h=F.place(id,{u,v});
  worst=max(worst,Math.abs(water-floorAt(u,v)-h.depth));
  points.push({i,u,v,h});
}
output.worst=worst;assert(worst<.00001,'鱼和三角地面的高度不同 '+worst);
for(const place of P.ANGLING.bankList(id)){
  const [u,v]=place.aim,h=F.place(id,{u,v}),[x,y]=place.stand||[place.u,place.v];
  const nearby=points.filter(p=>Math.hypot(p.u-u,p.v-v)<.45);
  const record=output.bank[place.name]={stand:[x,y],at:[u,v],depth:round(h.depth),
    range:[round(min(...nearby.map(p=>p.h.depth))),round(max(...nearby.map(p=>p.h.depth)))],
    eligible:species.flatMap(f=>F.room(h,f,reserve)>0?[f.id]:[])};
  assert(record.range[0]>.4&&!h.closed);
}
// 按各鱼种最小成体和湖内可出现的最大体长，对每个可钓点做一次整尾转向。
// 以半体长为半径加半个采样格的余量。检查圆盘内所有网格，不以最深点替代连通水域。
function fits(f,cm,rooms){
  const gap=cm/90+one/2,reach=ceil(gap/one),offsets=[];
  for(let j=-reach;j<=reach;j++)for(let i=-reach;i<=reach;i++)if(Math.hypot(i,j)*one<=gap)
    offsets.push(j*width+i);
  const turned=new Float32Array(grid.length);
  let area=0;
  for(const p of points){
    if(rooms[p.i]<cm)continue;
    area+=one*one;
    if(offsets.every(d=>rooms[p.i+d]>=cm))turned[p.i]=1;
  }
  const cells=survey(turned,.5),room=cells.groups[0];
  assert(room&&room.area>0,f.id+' 无回旋水域 '+cm);
  return {length:cm,area:round(area),turningArea:round(cells.total),mainTurn:room.area,
    minDepth:round(min(...points.filter(p=>turned[p.i]).map(p=>p.h.depth)))};
}
for(const f of species){
  const room=new Uint16Array(grid.length);let cap=0;
  for(const {h,i} of points){
    const n=F.room(h,f,reserve);room[i]=n;cap=max(cap,n);
    output.checks++;
  }
  const upper=min(cap,f.size[1]);
  assert(upper>=f.size[0],f.id+' 整湖判为可用，实际没有容身处');
  output.swimming[f.id]={name:f.name,length:f.size,small:fits(f,f.size[0],room),large:fits(f,upper,room),minCount:Infinity,maxCount:0};
}
report();
function scan(season,phase,record=false){
  const before=JSON.stringify(save.watershed);
  const batch=D.shoals(id,113.17,phase,season),count={},shoal=save.watershed.sites.lake,margin=W.margin(id,shoal);
  R.substrate(id,113.17,phase,season,(k,u,v,z,yaw,size)=>{
    if(k==='crayfish')batch.push({species:k,u,v,z,cm:Math.round(size*45)});
  });
  for(const p of batch){
    const k=p.species,f=DX.BY[k],h=F.place(id,p),n=count[k]=(count[k]||0)+1,supply=B.fishing(id,f,h,p.cm);
    assert(R.active(f,id,phase,season));
    assert(p.cm<=F.room(h,f)&&p.cm>=f.size[0]&&supply&&!supply.closed&&n<=ceil(supply.remaining),k+' 余量不符');
  }
  assert(margin.basket+margin.count[1]+margin.count[2]<=margin.capacity);
  assert.equal(before,JSON.stringify(save.watershed),'拍照时写入水况');
  if(record){
    for(const [k,s] of Object.entries(output.swimming)){
      s.minCount=min(s.minCount,count[k]||0);s.maxCount=max(s.maxCount,count[k]||0);
    }
  }
  return {shown:batch.length,visible:count,basket:margin.basket,bays:margin.count.slice(1),limit:margin.capacity};
}
for(const s of seasons)for(const p of phases)output.live[s+'-'+p]=scan(s,p,true);
output.singleDayUnseen=Object.entries(output.swimming).filter(([k,a])=>!a.maxCount).map(([k])=>k);
output.days={};
const restore=JSON.stringify(save.watershed);
for(const [k,state] of Object.entries({thin:{air:.02},dry:{pool:0},noAdults:{shoal:0},noFry:{fry:0}})){
  const s=save.watershed.sites[id];Object.assign(s,state);
  const view=output[k]=scan('summer','night');
  if(k!=='noFry')assert.equal(view.shown,0);
  if(k!=='noAdults')assert.equal(view.limit,0);
  save.watershed=JSON.parse(restore);
}
// 按四季各 24 天的昼夜和间歇雨推进。每天重开一次、先读后写，并逐刻检查全网水与营养守恒。
const net={water:0,nutrients:0,sediment:0};
for(let day=0;day<96;day++){
  const season=seasons[Math.floor(day/24)],rain=day%5===1,r=s=>round(save.watershed.sites.lake[s]);
  for(let j=0;j<96;j++){
    const h=floor(j/4);
    W.advance(save.watershed,save.watershed.slot+1,{kind:rain?'rain':'clear',temp:[14,27,11,1][floor(day/24)],wind:.42},season,h);
    if(save.watershed.slot%4===0){
      for(const [k,v] of Object.entries(W.balance(save.watershed)))net[k]=max(net[k],Math.abs(v));
    }
  }
  const visitors=Object.fromEntries(phases.map(phase=>[phase,scan(season,phase,true)]));
  for(const [k,v] of Object.entries(visitors))for(const name of Object.keys(v.visible)){
    (output.days[name]??={})[k]=(output.days[name][k]||0)+1;
  }
  const view=visitors.night,stamp=JSON.stringify(save.watershed);
  save.watershed=JSON.parse(stamp);
  for(const phase of phases)assert.deepEqual(visitors[phase],scan(season,phase));
  output.evolution.push({day,season,air:r('air'),pool:r('pool'),shoal:r('shoal'),fry:r('fry'),shown:view.shown,juvenile:view.limit});
}
output.unseen=Object.entries(output.swimming).filter(([k,a])=>!a.maxCount).map(([k])=>k);
output.net=net;report();
assert.deepEqual(output.unseen,[],'所有湖区鱼种均要有实际可看见的时段');
for(const [name,k,period] of [['sakura','day',24],['goldcarp','dawn',96]]){
  const visits=output.days[name];
  assert.deepEqual(Object.keys(visits),[k]);
  assert(visits[k]>0&&visits[k]<period,name+' 应有能遇到和遇不到的日期');
}
assert(Object.values(net).every(v=>v<1e-7),JSON.stringify(net));
console.log('湖底',output.scale,'通过约束的候选种',species.length,'自然游线未观察到',output.unseen,
  '整尾采样',output.checks,'重启回读',output.evolution.length,'守恒',output.net);
