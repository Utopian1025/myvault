// 用实际地面三角形测量可达水体。以四邻通路判连通，不能只在角上相触。
// node scripts/survey-fisheries.cjs [--write] [--check] [--report=path] [scene,...]
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const out=path.join(__dirname,'../renderer/js/basinSurvey.js');
const n=4,cell=1/(n*n),min=-16,width=(80-min)*n,area=width*width;
const cutoffs=[.25,1.35,3.3];
const round=x=>+x.toFixed(3),xOf=i=>min+(i%width+.5)/n,yOf=i=>min+(Math.floor(i/width)+.5)/n;
function ground(){
  const context=vm.createContext({window:{},console,performance});
  const P=require('./load-landscapes.cjs')(context);
  for(const name of ['fort_city','botany'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../renderer/js/'+name+'.js'),'utf8'),context);
  return P;
}
// 林间泉的水床从泉口延伸到背阴的两翼。水深、连通和容积采样真实水床，
// 明水面则逐边积分同一条岸线，不以外接矩形或地下水床代替。
function daylit(C){
  const edge=C.SHORE;
  assert(edge?.length>=3,'缺少林间泉的真实水岸');
  let twice=0;
  for(let j=0;j<edge.length;j++){
    const [x,y]=edge[j],[u,v]=edge[(j+1)%edge.length];
    twice+=x*v-y*u;
  }
  const area=Math.abs(twice)*.5;
  assert(Number.isFinite(area)&&area>0&&area<(C.POND.u1-C.POND.u0)*(C.POND.v1-C.POND.v0));
  return area;
}
function pool(C,u,v){
  if(!C.inSpring(u,v,.06))return 0;
  return (C.inPond(u,v)?C.WL:C.CEIL)-C.groundZ(u,v);
}
function castGrid(P,id){
  const grid=new Float32Array(area),home=id==='home';
  for(let i=0;i<area;i++){
    const x=xOf(i),y=yOf(i);
    grid[i]=home?pool(P.CITY,x,y):P.DEST.depth(id,x,y);
  }
  return grid;
}
function survey(grid,threshold){
  const visited=new Uint16Array(area),queue=new Uint32Array(area),groups=[];
  let total=0;
  for(let i=0;i<area;i++){
    if(grid[i]<threshold||visited[i])continue;
    const id=groups.length+1;
    let head=0,tail=0,deep=0,volume=0,top=0,refuge=0,nursery=0,largest=i,left=99,right=-99,north=99,south=-99;
    function add(j){if(!visited[j]&&grid[j]>=threshold){visited[j]=id;queue[tail++]=j;}}
    add(i);
    while(head<tail){
      const j=queue[head++],x=xOf(j),y=yOf(j),d=grid[j];
      if(x<left)left=x;if(x>right)right=x;if(y<north)north=y;if(y>south)south=y;
      volume+=d;
      if(d>top){top=d;largest=j;}
      if(d>=7.8)deep++;
      if(d>=4.9)refuge++;
      if(d<2.8)nursery++;
      add(j+1);add(j-1);add(j+width);add(j-width);
    }
    total+=tail;
    groups.push({id,area:tail*cell,volume:round(volume*cell),deep:deep*cell,refuge:refuge*cell,nursery:nursery*cell,
      top:round(top),low:[xOf(largest),yOf(largest)],bounds:[left,north,right,south]});
  }
  groups.sort((a,b)=>b.volume-a.volume);
  return {groups,visited,total:total*cell};
}
function stats(P,id){
  const grid=castGrid(P,id),water=survey(grid,.0001);
  const levels=cutoffs.map(q=>survey(grid,q));
  const main=levels[0].groups[0];
  const spans=[];
  // 只存被地形切断的支汊。主湖和干地用实时水深判别，岸边以保守值限制鱼体。
  for(let i=0;i<area;i++){
    let flag=0;
    for(let k=0;k<levels.length;k++){
      const {groups,visited}=levels[k],ix=visited[i];
      if(ix&&ix!==groups[0].id)flag|=1<<k;
    }
    if(flag){
      const last=spans.at(-1);
      if(last&&last[2]===flag&&last[1]+1===i)last[1]=i;
      else spans.push([i,i,flag]);
    }
  }
  const {area:w,volume,deep,refuge,nursery,top}=main;
  const open=['sea','beach','metro','antarctic'].includes(id),home=id==='home';
  // 集水样地中的可用生境，非公升数。有效水量、光照和水草岸带各自饱和，深槽用于越夏/越冬。
  const space=home?.49:1,sun=home?daylit(P.CITY):w;
  const capacity=round((.51*Math.sqrt(volume*space/1900)+.32*Math.sqrt(sun/360)+.26*Math.sqrt(nursery/149)
    +.19*Math.sqrt(refuge*space/180))*(open?1.1:home?.643:1));
  const shape={area:w,volume,deep,refuge,nursery,top,...(home?{sun:round(sun)}:{}),capacity,open,spans};
  return {id,visible:home?round(sun):water.total,water:water.groups.slice(0,4),channels:levels.map(v=>v.groups.slice(0,7)),shape};
}
const header='// 由 scripts/survey-fisheries.cjs --write 生成。水床取 .25 格采样中心，林间泉日照按岸线面积，断流按 0.25 / 1.35 / 3.3 格分层。\n';
function encode(rows){
  return header+'window.PP.BASINS={n:'+n+',min:'+min+',width:'+width+',levels:'+JSON.stringify(cutoffs)+',sites:{\n'+
    rows.map(row=>'  '+row.id+':'+JSON.stringify(row.shape)).join(',\n')+'\n}};\n';
}
if(require.main===module){
  const P=ground(),args=process.argv.slice(2),only=args.find(x=>!x.startsWith('--')),report=args.find(x=>x.startsWith('--report='));
  const ids=['home',...P.DEST.LIST.filter(id=>P.DEST.B[id].wl!=null)];
  const rows=(only?only.split(','):ids).map(id=>{
    const r=stats(P,id),s=r.shape;
    console.log(id,...[r.visible,s.area,s.deep,s.volume,s.top,s.capacity].map(x=>+x.toFixed(2)),
      'split',s.spans.length,'max',r.water[0].low.join('/'),'paths',r.channels.map(row=>row.map(g=>Math.round(g.area)).join('+')).join(' / '));
    return r;
  });
  if(report)fs.writeFileSync(report.slice(9),JSON.stringify(rows,null,2)+'\n');
  if(args.includes('--write')||args.includes('--check')){
    assert(!only,'cannot bake part of the world');
    const code=encode(rows);
    if(args.includes('--write'))fs.writeFileSync(out,code);
    if(args.includes('--check'))assert.equal(fs.readFileSync(out,'utf8').replaceAll('\r',''),code,'rerun survey after a change in shoreline or depth');
  }
}
module.exports={ground,stats,castGrid,survey,daylit};
