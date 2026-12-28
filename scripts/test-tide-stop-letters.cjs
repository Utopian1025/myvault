// node scripts/test-tide-stop-letters.cjs
// 延续旧站牌的测试入口。检查实际三角形净空、站徽、钟针、六站近景和远景。车票另测真实中文和窄窗排版。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const P={},ctx=vm.createContext({window:{PP:P}});
const read=n=>fs.readFileSync(path.join(__dirname,'../renderer/js',n+'.js'),'utf8');
const text=read('tideStop');
assert.doesNotMatch(text,/inscriptions|stationName|station-letters|nameTrim|fillText|drawImage/);
assert.match(read('tideTicket'),/title\(st\)/);
for(const n of ['isle3d','airways','tideway'])vm.runInContext(read(n),ctx);
vm.runInContext(text.replace('  P.TIDESTOP=',`
  P.testKit=(id,low)=>{
    const k=kit(id,{},dock);
    const f=shade(k,low);
    const edge=k.m.p.length;
    landmark(k,f,low);
    const mark=kit(id,{},dock);seal(mark,0,0,0);
    return {p:k.m.p,edge,shape:f,s:mark.m.p};
  };
  P.axis=clock;
  P.TIDESTOP=`),ctx);
const photos=[],sections=new Set(),portraits=new Set(),icons=new Set(),S=P.TIDESTOP,T=P.TIDEWAY;
let rows=0,points=0,clock=0,wear=0;
const {min,max,abs,hypot,round,PI}=Math;
for(const st of T.stops)for(const low of [false,true]){
  const id=st.key,{p,edge,shape,s}=P.testKit(id,low);
  const unique=a=>a.map(v=>round(v*100)).join('/');
  if(!low){
    sections.add(unique(Array.from({length:17},(_,i)=>shape(i/16,0)[2])));
    icons.add(unique(s));
    for(let i=0;i<s.length;i+=3)assert(hypot(s[i],s[i+2]/T.K)<.28&&abs(s[i+1])<.111,id+' 釉面站徽出界');
  }
  // 对实物的整个走廊逐三角形检查，避免一块脸高的薄牌重新挡住海。
  const seen=new Set();
  for(let j=0;j<p.length;j+=9){
    const x=[p[j],p[j+3],p[j+6]],y=[p[j+1],p[j+4],p[j+7]],h=[p[j+2],p[j+5],p[j+8]];
    if(min(...h)<12.3&&max(...y)>3.67&&min(...y)<7.27){
      // 在栏前裁断斜撑，勿以同一个包围盒最低的柱端代替人头上的另一端。
      for(let i=0;i<3;i++){
        if(y[i]>=7.27)continue;
        assert(h[i]>=12.3,id+' 视线受阻 '+[j,x,y,h]);
        for(let a=0;a<3;a++)if(y[a]>7.27)
          assert(h[i]+(h[a]-h[i])*(7.27-y[i])/(y[a]-y[i])>=12.3,id+' 斜梁太低');
      }
    }
    if(min(...x)>3&&j>=edge&&min(...h)>5.2)
      for(let i=0;i<3;i++)seen.add(round(x[i]*3)+','+round(h[i]*1.21));
    points+=3;
  }
  assert(seen.size>5,id+' 没有从车窗可辨别的实物');
  const key=Array.from(seen).sort().join('|');
  portraits.add(key);rows++;
  const b=S.mesh(id,{side:st.side,lod:low,height:st.height}),planks=[];
  for(let i=0;i<b.w.length;i++)if(b.w[i]< -64&&b.w[i]>-128)planks.push(i);
  if(!low){
    assert(planks.length>=324,id+' 甲板实木纹缺失');
    for(const i of planks)assert(abs(b.p[3*i+2]-T.FLOOR)<1e-5);
    wear+=planks.length;
  }
  photos.push({id,low,signature:seen.size});
}
// 按正式透视相机 rx=-x*sin(yaw)+y*cos(yaw) 投影时针和分针针尖，含镜像、换向和跨日。
const axis=P.axis;
for(const sign of [1,-1])for(let time=0;time<1440;time++){
  const {p}=S.hands(sign,time),yaw=sign*PI/2;
  for(const hour of [true,false]){
    const z=axis.z,front=hour?.311:.357,pts=[];
    for(let i=0;i<p.length;i+=3)if(abs(p[i+1]*sign-axis.y+front)<1e-5){
      const x=-(p[i]-axis.x)*Math.sin(yaw),u=(p[i+2]-z)/T.K;
      pts.push({r:hypot(x,u),x,u});
    }
    const {x,u,r}=pts.sort((a,b)=>b.r-a.r)[0],angle=(hour?(time%720)/720:(time%60)/60)*2*PI;
    assert(abs(r-(hour?.657:.965))<1e-6);
    assert(hypot(x/r-Math.sin(angle),u/r-Math.cos(angle))<1e-5);
    clock++;
  }
}
assert.equal(sections.size,6);assert.equal(portraits.size,12);assert.equal(icons.size,6);
console.log({rows,points,wear,clock,photos});
