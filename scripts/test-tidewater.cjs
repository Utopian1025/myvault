// node scripts/test-tidewater.cjs [证据目录]
// 检查海面波形、绘制坐标、轨边、轮缘和镜像投影。只用正式线路和岛屿，全程不读写玩家数据。
'use strict';
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
require('node:os').setPriority(16);
const ctx=vm.createContext({window:{},performance,Date,console});
const P=require('./load-landscapes.cjs')(ctx),read=name=>fs.readFileSync(path.join(__dirname,'../renderer/js',name+'.js'),'utf8');
for(const name of ['airways','tideway','tideStop','tideCar','tideBridge','tideRails','tideMarks','skiff3d','mooring'])vm.runInContext(read(name),ctx,{filename:name});
vm.runInContext(read('skylands').replace('P.SKYLANDS={','P.SKYLANDS={islandFaces,'),ctx);
vm.runInContext(read('tidewater')
 .replace('P.TIDEWATER={','P.TIDEWATER={chart,height,net,ripples,spray,CELL,STEP,visible,pack,wharves,shoreline,points,landing,setPier,MW,MH,MSide,frameShape,target,outlets,plume,dropLimit,airFrame,states,shown,')
 .replace('const h=height(x,y,t-age,wind);','if(j===0&&age<1e-8)window.checkContact?.(i,side,x,y);const h=height(x,y,t-age,wind);'),ctx);
const A=P.AIRWAYS,T=P.TIDEWAY,C=P.TIDE_CAR,W=P.TIDEWATER;
const {abs,sin,cos,min,max,hypot,round,tan,ceil}=Math,out=process.argv[2];
const chart=W.chart(T.line),K=A.K,mesh=W.net(51),fine=W.ripples(128);
const report={line:T.line.length,stops:T.stops.length,tracks:0,along:0,across:0,overlap:0,changes:0,
  frames:0,waves:0,limit:0,maxFloat:0,errorZ:0,emissions:0,drops:0,inAir:0,still:0,projections:0,
  planes:mesh.faces.length/3,contacts:0,maxContact:0,models:{},textures:chart.data.byteLength+chart.index.byteLength+fine.byteLength};
assert.equal(T.stops.length,6);assert.equal(T.WATER,-56);
assert(chart.w%2===0&&chart.n<65535);
assert(fine.some(t=>t>181)&&fine.some(t=>t<76));
// 实测浅岛的半精度查表。22~29 格范围内 binary16 的相邻值差正好是 1/64 格。
// 节点在纹素中央，跨越 ±π 接缝时也应与地形的半径连续对应。
const shore=W.shoreline(),n=W.points;
const aerial=require('./inspect-airways.cjs')().A;
report.shallows={};report.textures+=shore.length*2;
assert.equal(shore.length,n*2);
for(const s of A.all){
  const src=aerial.shells.get(aerial.get(s.key)),dst=P.SKYLANDS.islandFaces(s,src);
  const st=T.stop(s.id);
  if(!st?.flat){
    assert.equal(dst,src.faces,'深水湖和高岛仍应保留自身水面');
    continue;
  }
  let mixed=0,water=0,j=0;
  const mat=i=>src.nodes[12*src.faces[i]+11]&31;
  for(let i=0;i<src.faces.length;i+=3){
    const a=mat(i),b=mat(i+1),c=mat(i+2);
    if(a===P.g3.MAT.lake&&a===b&&b===c){water++;continue;}
    if(a!==b||a!==c)mixed++;
    for(let k=0;k<3;k++)assert.equal(dst[j++],src.faces[i+k],'保留每一个地形面与混合面的顺序');
  }
  assert.equal(j,dst.length);
  // 特地在同一个三角里放两处水和一处地面，证明不会拉掉整片岸线。
  const tiny={nodes:new Uint8Array(4*12),faces:Uint16Array.from([0,1,2,0,2,3])};
  for(let i=0;i<3;i++)tiny.nodes[12*i+11]=29+(i===0?32:0);
  assert.deepEqual(Array.from(P.SKYLANDS.islandFaces(s,tiny)),[0,2,3]);
  const offset=s.id==='sea'?0:n;
  const radius=i=>round(shore[offset+(i+n)%n]*64)/64;
  let err=0,clearance=Infinity;
  const samples=n*32;
  for(let k=0;k<samples;k++){
    const t=k/samples,d=t*n-.5,i=Math.floor(d),f=d-i;
    const v=P.DEST.coastRadius((t-.5)*Math.PI*2,s.id);
    assert(v>=16&&v<32,'海岸半径改变时需要重新验证纹理精度');
    err=max(err,abs(radius(i)+(radius(i+1)-radius(i))*f-v));
  }
  for(const x of T.line)for(const side of [-1,1]){
    const p=T.point(x,0,side*C.halfGauge);
    const dx=p.x-s.x,dy=p.y-s.y,theta=Math.atan2(dy,dx);
    clearance=min(clearance,hypot(dx,dy)-P.DEST.coastRadius(theta,s.id));
  }
  assert(err<.023,'岸缘查表失真');
  assert(clearance>4.34,'轨道不能进入浅滩的减浪范围');
  const wet={arch:{station:s,shell:0},tide:{}};
  assert.equal(W.landing(wet),2);
  const check={},u={uPier:'ramp',uHarbor:'deck'},gl={uniform4f(id,...v){check[id]=v;}};
  W.setPier(gl,u,wet,s);
  const [x,y,c,b]=check.deck,[length,from,to,present]=check.ramp;
  const [bx,by,bz]=A.toWorld(s,s.berth.u,s.berth.v,s.berth.z);
  assert.equal(present,1);
  assert(hypot(x+b*length-bx,y-c*length-by,from*K+T.WATER-bz)<1e-9,'桥影离开岸侧踏板');
  assert(abs(to*K+T.WATER-s.port[2]-P.SKIFF3D.floor)<1e-9,'桥影没有按登船高度投射');
  W.setPier(gl,u,{tide:{},arch:{station:s,shell:.34,ship:{}}},s);
  assert(abs(check.ramp[3]+.66)<1e-9,'离艇后只保留实景份额的桥影');
  W.setPier(gl,u,{tide:{},arch:{station:s,shell:1}},s);
  assert.equal(check.ramp[3],0);
  assert.equal(W.landing({arch:{station:s,shell:0,ship:{}},tide:{}}),1);
  assert.equal(W.landing({arch:{station:s,shell:1},tide:{}}),0);
  assert.equal(W.landing({horizon:{id:s.id},tide:{}}),2);
  const boat=P.SKIFF3D.reflection(),pier=P.MOORING.walkway(s,true);
  report.models.skiff=boat.w.length/3;report.models['pier/'+s.key]=pier.w.length/3;
  report.shallows[s.key]={water,mixed,kept:j/3,samples,err,clearance};
}
assert.equal(Object.keys(report.shallows).length,2);
// 根据实际片段索引规则恢复世界弧长与横距，逐个比对正式钢轨取点。包括每个弯道和两端直段。
function retrieve(x,y){
  const {x0,y0,w,index,n,data,head}=chart;
  const col=Math.floor((x-x0)/W.CELL),row=Math.floor((y-y0)/W.CELL);
  let j=index[row*w+col]-1;
  assert(j>=0&&j<n);
  const at=k=>({x:data[k*4],y:data[k*4+1],c:data[k*4+2],s:data[k*4+3]});
  const a=at(j);
  j=max(0,min(n-1,j+round(((x-a.x)*a.c+(y-a.y)*a.s)/W.STEP)));
  const b=at(j),dx=x-b.x,dy=y-b.y;
  return {s:head+j*W.STEP+dx*b.c+dy*b.s,v:-dx*b.s+dy*b.c,dx:dx*b.c+dy*b.s};
}
for(const l of T.line)for(const side of [-1,1])for(const off of [-.095,.0,.095]){
  const v=side*(C.halfGauge+off),p=T.point(l,0,v,0),hit=retrieve(p.x,p.y);
  const ex=abs(hit.s-l.s),ey=abs(v-hit.v);
  if(abs(hit.dx)>.39)report.overlap++;
  report.along=max(report.along,ex);report.across=max(report.across,ey);report.tracks++;
}
// 倒影与真景共用视锥。把斜裁剪平面放在物理水位，验证下方的面被裁掉，
// 比水面高的点能用十六位深度恢复距离，不会颠倒前后顺序。
for(const ratio of [.491,1,1.639,2.34])for(const fov of [.84,1.15,1.514]){
  const t=1.28*tan(fov*.5),coef=5.63/hypot(1,t,t*ratio);
  for(const eye of [.245,2.91,11.24,43.1])for(const pitch of [.02,.211,.614,1.084]){
    const lift=sin(pitch);
    let last=-Infinity;
    for(const k of [.8,.992,1,1.06,1.27,1.8,2.1,6.2,64.71]){
      const range=eye/lift*k;
      const z=coef*(lift*range-eye)/(5.66*range);
      if(k<1)assert(z<0);else assert(z>=-1e-7&&z<1);
      assert(z>last);last=z;
      const sample=round(65535*z)/65535;
      const invD=(lift-sample*5.66/coef)/eye;
      report.errorZ=max(report.errorZ,abs(invD-1/range));report.projections++;
    }
  }
}
// 一列车从两端各走一遍。对照左右轮缘的实际触水，检查制动、换向与出现水珠的瞬间。
const drops=new Float32Array(4*W.dropLimit),left=new Float32Array(4),right=new Float32Array(4);
for(const dir of [1,-1]){
  let time=74.318,wasWet=false;
  for(let i=0;i<T.stops.length-1;i++){
    const st=T.stops[dir===1?i:T.stops.length-1-i],leg=T.service(st,dir);
    const seconds=leg.run.duration;
    for(let j=0;j<ceil(seconds*12);j++){
      const t=j/12,car=T.ride(leg,t),clock=time+t;
      const eye=[car.x,car.y,3],wind=.871+.107*sin(clock*.137);
      const count=W.spray(eye,clock,wind,car,drops,left,right);
      const contact=left.some(x=>x>0)||right.some(x=>x>0);
      if(!contact)assert.equal(count,0,'干轮冒水');
      if(contact!==wasWet)report.changes++;
      wasWet=contact;
      if(contact)report.emissions++;
      if(count>0)report.inAir++;
      if(abs(car.speed)<.19){assert.equal(count,0);report.still++;}
      for(let k=0;k<count;k++){
        const x=drops[k*4],y=drops[k*4+1],h=drops[k*4+2]+3;
        const wave=W.height(eye[0]+x,eye[1]+y,clock,wind)/K;
        assert(h>=wave-2e-6,'水珠沉入海面');assert(drops[k*4+3]>0);
        assert(hypot(x,y)<12.43&&h<.22,'喷雾脱离轮对');
        report.drops++;
      }
      if(j%9===0){
        const high=W.spray([car.x,car.y,24],clock,wind,car,drops,left,right);
        assert.equal(high,0,'没有必要在高空投送水珠');
      }
      for(const x of C.axles){
        const q=T.at(car.s+x),z=W.height(q.x,q.y,clock,wind);
        report.limit=max(report.limit,abs(z));report.waves++;
        for(const s of [st.island,leg.next.island]){
          const a=A.toWorld(s,...A.toLocal(s,q.x,q.y,T.WATER+z));
          report.maxFloat=max(report.maxFloat,hypot(a[0]-q.x,a[1]-q.y,a[2]-T.WATER-z));
        }
      }
      report.frames++;
    }
    time+=seconds+6;
  }
}
// 从车模取最低的轮缘截面，不把轨道几何中心误当接触点。
const solid=C.trucks({lod:0}).p;
let low=Infinity;
for(let i=2;i<solid.length;i+=3)low=min(low,solid[i]);
const section=new Map();
for(let i=2;i<solid.length;i+=3)if(abs(solid[i]-low)<1e-7){
  const x=solid[i-2],y=solid[i-1];
  section.set(Math.sign(x)+','+Math.sign(y),[x,y]);
}
assert.equal(section.size,4);
assert(abs((C.radius-C.flange)*K-low)<1e-7);
let marker=null;
ctx.window.checkContact=(axle,side,x,y)=>{
  if(!marker||marker.i!==axle)return;
  const car=marker.car,q=car.trucks[axle>>1];
  const [u,v]=section.get((axle%2?1:-1)+','+side);
  assert(abs(C.halfGauge-C.flangeOffset-abs(v))<1e-7);
  const p=T.point(car,q.x,q.y);
  p.yaw+=q.yaw;
  const truePoint=T.point(p,u,v);
  const error=hypot(x-truePoint.x,y-truePoint.y);
  report.maxContact=max(report.maxContact,error);report.contacts++;
};
for(const dir of [-1,1]){
  for(let j=0;j<1176;j++){
    const car=T.car(T.total*j/1175,dir*9.75,dir);
    for(let i=0;i<4;i++){
      marker={i,car};
      W.spray([car.x,car.y,4],(4871+j-i*.231)*.0268+1e-10,.992,car,drops,left,right);
    }
  }
}
marker=null;
assert.equal(report.contacts,18816);
assert(report.maxContact<1e-6);
// 模拟显卡尚未返回、遮挡、转头和视野重开的顺序。任何未完成查询都不能读取结果。
const view={fp:{pitch:-.55,yaw:1.2}},state={};
let available=false,samples=false;
const device={
  createQuery(){return {};},
  QUERY_RESULT_AVAILABLE:11,QUERY_RESULT:12,
  getQueryParameter(bit,which){
    if(which===11)return available;
    assert(available);assert.equal(which,12);return samples;
  }
};
const covered=(at,h=14)=>W.visible(device,state,view,T.stops[0].island,[64,82,h],1.18,1.042,at);
assert(covered(.01).measure);
state.sight.pending=true;
assert(!covered(.084).measure);
available=true;
assert(covered(.095).block);
view.fp.yaw+=.12;
assert(!covered(.102).block);
state.sight.pending=true;
samples=true;
assert(!covered(.109).block);
assert.equal(covered(.11,2),null);
view.tide={train:{speed:-5}};
assert.equal(covered(.12),null);
for(const st of T.stops){
  const m=P.TIDESTOP.mesh(st.key,{lod:true,side:st.side,height:st.height,flat:st.flat});
  report.models[st.key]=m.p.length/9;
  const b=P.TIDE_BRIDGE.make(st,{lod:true});
  report.models['bridge/'+st.key]=b.p.length/9;
  assert(b.p.length>0&&b.p.every(q=>isFinite(q)&&Math.abs(q)<255));
}
for(const {kind,side} of P.TIDE_RAILS.marks){
  report.models['signal/'+kind+side]??=P.TIDEMARKS.mesh(kind,side,1).p.length/9;
}
const body=C.body({lod:2}),mirror={
  createVertexArray(){return {};},bindVertexArray(){},bindBuffer(){},createBuffer(){},enableVertexAttribArray(){},vertexAttribPointer(){},
  bufferData(target,b){this.bytes=b.byteLength;this.ink=b;}
};
const expected=body.m.filter(m=>(m&31)!==P.g3.MAT.glass).length;
const coach=W.pack(mirror,body,true);
assert.equal(coach.n,expected);
assert.equal(coach.n%3,0);
assert.equal(mirror.bytes,coach.n*16);
assert(mirror.ink.some((v,i)=>i%16===9&&v===255));
report.models.car=coach.n/3;
{
  // 按实际交给 WebGL 的交错字节还原镜面门扇。先核正反两扇的方向与照光面，
  // 再把可过门的左右边线与全精度活动门实测比较，不能只测缓存中的开度。
  const data=new Int8Array(mirror.ink.buffer),pos=new Int16Array(data.buffer);
  const panes=[];
  for(let i=0;i<coach.n;i++){
    const dir=data[i*16+13],side=data[i*16+14];
    if(!dir){assert.equal(side,0);continue;}
    assert.equal(abs(dir),1);assert.equal(abs(side),1);
    assert.equal(Math.sign(data[i*16+11]),side,'倒影门扇朝错面');
    panes.push({dir,side,x:pos[i*8]/128});
  }
  assert.equal(panes.length,body.panes.reduce((n,p)=>n+p.to-p.from,0));
  let maxGap=0,runs=0;
  for(const doorSide of [-1,1])for(let k=0;k<=16;k++){
    const open=k/16;
    const live=C.motion({open,doorSide});
    for(const side of [-1,1]){
      let lo=Infinity,hi=-Infinity;
      for(let j=0;j<live.p.length;j+=3){
        if(side*live.p[j+1]<3.14||live.p[j+2]<2.88||live.p[j+2]>11.22)continue;
        lo=min(lo,abs(live.p[j]));hi=max(hi,abs(live.p[j]));
      }
      for(const dir of [-1,1]){
        const xs=panes.filter(q=>q.side===side&&q.dir===dir)
          .map(q=>dir*q.x+(side===doorSide?1.623*open:0));
        maxGap=max(maxGap,abs(min(...xs)-lo),abs(max(...xs)-hi));
        runs++;
      }
    }
  }
  assert(maxGap<=1/256,'镜面门板与实车偏移超过打包误差 '+maxGap);
  report.doors={runs,vertices:panes.length,maxGap};
}
// 左右两组转向架共享同一份静态顶点。镜像端必须保留轮对，不退回两个方块。
const truck=C.trucks({lod:1}),truckData=W.pack(mirror,truck,false);
assert.equal(truckData.n,truck.p.length/3);
assert.equal(mirror.bytes,truckData.n*16);
report.models.truck=truckData.n/3;
assert(report.models.truck>72);
report.windows=(body.m.length-coach.n)/3;
// 空中同时看两列真车。每个车身一调、每副转向架一调，反向车不能沿用第一列的方向。
{
  const one=T.car(55,4,1),two=T.car(119,-5,-1),eye=[one.x,one.y,T.WATER-5];
  const u={uCoach:'cab',uMove:'move',uTurn:'turn',uDockFade:'shell',uDoor:'door'},cache={shore:{u},models:new Map()};
  const mocks=[P.TIDESTOP,P.TIDE_BRIDGE,P.TIDEMARKS];
  P.TIDESTOP=P.TIDE_BRIDGE=P.TIDEMARKS=null;
  let yaw=0,side=0,rows=[],fade=0,open;
  const gl={...mirror,useProgram(){},uniform4fv(){},uniform3fv(){},uniform2fv(){},uniform3f(){},
    uniform2f(id,x,y){if(id==='turn')yaw=Math.atan2(y,x);if(id==='cab')side=x;if(id==='door')open=x*y;},
    uniform1f(id,x){if(id==='shell')fade=x;},
    drawArrays(mode,first,n){rows.push({n,side,yaw,fade});}};
  const run=tide=>{rows=[];W.wharves(gl,cache,{tide},eye,[cos(one.yaw),sin(one.yaw),1,0],[1,1],{clip:1,plane:1});};
  run({train:one,open:.611,doorSide:-1});assert.equal(rows.length,3);
  assert(abs(open+1.623*.611)<1e-8,'玻璃倒影的门板没有向真实停靠侧打开');
  run({train:one,trains:[one,two]});assert.equal(rows.length,6);
  assert.equal(open,0,'下一列车继承上一列车门开度');
  for(let i=0;i<6;i++){
    const car=i<3?one:two,j=i%3;
    const expected=car.yaw+(j?car.trucks[j-1].yaw:0);
    assert(abs(sin((expected-rows[i].yaw)/2))<1e-8);
    assert.equal(rows[i].side,car.direction);assert.equal(rows[i].n,j?truckData.n:coach.n);
  }
  report.convoy=rows.length;
  // 同一机位逐级切换实景份额，岸桥与船体共用覆盖率，后续常驻车辆不得继承淡出。
  report.moorFades=0;
  for(const key of ['sea','beach']){
    const station=A.get(key),[x,y]=station.port;
    const from=[x,y,T.WATER-5],v=[1,0,1,0];
    const vehicle=T.car(T.stop(key).s,0,1);
    for(const ship of [null,{}])for(const shell of [0,.145,.401,.661,.995,1,.715,.192,0]){
      rows=[];
      W.wharves(gl,cache,{tide:{train:vehicle},arch:{station,shell,ship}},from,v,[1,1],{clip:1,plane:1});
      const n=shell===1?0:ship?1:2;
      assert.equal(rows.length,3+n);
      if(n)assert.equal(rows[0].n/3,report.models['pier/'+key]);
      if(n===2)assert.equal(rows[1].n/3,report.models.skiff);
      for(let i=0;i<rows.length;i++)assert.equal(rows[i].fade,i<n?shell:0,'倒影覆盖率串到下一件模型');
      assert.equal(fade,0);
      report.moorFades++;
    }
  }
  [P.TIDESTOP,P.TIDE_BRIDGE,P.TIDEMARKS]=mocks;
}
{
  // 把方窗横拉竖拉，再来回跨越临界点。无论方向怎么变，只有一份颜色、一份深度、一只帧缓冲。
  let textures=0,buffers=0,uploads=0;
  const gl={createTexture(){return ++textures;},createFramebuffer(){return ++buffers;},
    bindFramebuffer(){},bindTexture(){},activeTexture(){},texParameteri(){},checkFramebufferStatus(){return 9;},
    texImage2D(){uploads++;},framebufferTexture2D(){},FRAMEBUFFER_COMPLETE:9};
  const cache={},changes=[];
  for(const [ratio,expected] of [[1.53,1],[1.34,1],[1.21,1],[1.16,0],[1.35,0],[1,0],[.81,0],[.70,-1],
    [.84,-1],[.81,-1],[.89,0],[.75,0],[1.26,0],[1.41,1],[.66,-1],[1.48,1]]){
    const shape=W.frameShape(ratio,cache.shape);
    assert.equal(shape,expected);
    if(cache.shape!==shape)W.target(gl,cache,shape);
    const {width:w,height:h}=cache;
    assert.equal(Math.sign(w-h),shape);
    assert(abs(w*h/(W.MW*W.MH)-1)<.018);
    assert(!cache.bypass);
    changes.push([ratio,w,h]);
  }
  assert.equal(textures,2);assert.equal(buffers,1);assert.equal(uploads,14);
  report.shapes={textures,buffers,uploads,changes};
}
{
  const s=A.get('metro'),nose=P.METRO3D.breakers[0];
  const eye=[s.x-24+nose[0]+3,s.y-24+nose[1]+4,2];
  const start=128,all=new Float32Array(4*W.dropLimit+4);
  all.fill(16384);
  let least=Infinity,peak=0,samples=0;
  for(let i=0;i<360;i++){
    const n=W.plume(eye,23+i/60,s,W.outlets(eye,s,s,{}),all,start);
    assert(n>start&&n<=W.dropLimit);
    least=min(least,n-start);peak=max(peak,n-start);
    for(let j=start;j<n;j++){
      const off=j*4;
      assert(all[off+3]<0&&hypot(all[off],all[off+1],all[off+2])>.7359);
      assert(all[off+2]+eye[2]>=0);
      samples++;
    }
  }
  assert(all.subarray(0,start*4).every(v=>v===16384),'泄洪口水雾覆盖了已提交的车轮水花');
  assert(all.subarray(W.dropLimit*4).every(v=>v===16384));
  const other=A.get('sea'),far={arch:{shell:1}};
  const loaded=A.shells.has(s),data=A.shells.get(s);
  A.shells.delete(s);
  assert.equal(W.plume(eye,0,s,W.outlets(eye,s,s,far),all,start),start);
  assert.equal(W.plume(eye,0,s,W.outlets(eye,s,other,{}),all,start),start);
  A.shells.set(s,data||{});
  assert(W.plume(eye,0,s,W.outlets(eye,s,other,far),all,start)>start,'飞近已经载入的港口时水雾不能随近景岛屿切换消失');
  assert.equal(W.plume([s.x,s.y,173],0,s,W.outlets(eye,s,other,far),all,start),start);
  if(!loaded)A.shells.delete(s);
  report.mist={least,peak,samples};
}
{
  // 从打包数据还原帆根与翼展，判断左右对称、收展幅度、叶轮组和镜面视野。
  const m=P.SKIFF3D.reflection(true),a=W.pack(mirror,m,false);
  const pos=new Int16Array(mirror.ink.buffer),flags=new Int8Array(mirror.ink.buffer);
  const [root,span]=P.SKIFF3D.spars,frames=[];
  let rotor=0,wings=0;
  for(let i=0;i<a.n;i++){
    const code=flags[16*i+13];
    assert([0,2,3].includes(code));
    if(code===2)wings++;
    if(code===3)rotor++;
  }
  assert(wings>100&&rotor>60);
  for(const wing of [0,.1,.3,.65,1]){
    let lo=0,hi=0;
    for(let i=0;i<a.n;i++)if(flags[16*i+13]===2){
      const y=pos[8*i+1]/128;
      const u=max(0,min(1,(abs(y)-root)/span));
      const tip=Math.sign(y)*(root+u*(.054+.946*wing)*span);
      lo=min(lo,tip);hi=max(hi,tip);
    }
    assert(abs(lo+hi)<.001&&abs(hi-(root+span*(.054+.946*wing)))<.004);
    frames.push({wing,lo,hi});
  }
  const craft={x:8,y:12,z:T.WATER+1.74},o={arch:{craft},fp:{pitch:-.16}};
  assert.equal(W.airFrame(o,[14,12,2.73],1.23,T.WATER),craft);
  assert.equal(W.airFrame(o,[14,12,34],1.23,T.WATER),null);
  assert.equal(W.airFrame({arch:{}},[14,12,2],1.23,T.WATER),null);
  report.models.glider=a.n/3;
  report.air={rotor,wings,frames};
}
{
  // 相机在同一镜像里平移，色图和深度要一起回绑。第二遍透射前保留水底和足迹纹理。
  let active=-1,refused=0;
  const tex=new Map([[6,'水底'],[7,'水深'],[11,'位置'],[13,'脚印'],[14,'细波']]);
  const u={uOceanView:'view',uOceanLens:'lens',uOceanShift:'shift',uOceanZ:'z',uOceanScene:'mirror'};
  const values={},gl={TEXTURE0:128,TEXTURE_2D:12,
    activeTexture(slot){active=slot-this.TEXTURE0;},
    bindTexture(type,handle){assert.equal(type,this.TEXTURE_2D);tex.set(active,handle);},
    uniform4fv(key,vec){values[key]=[...vec];},
    uniform4f(key,...vec){values[key]=vec;},uniform3f(key,...vec){values[key]=vec;},
    uniform1i(key,i){values[key]=i;}};
  const o={fp:{},time:65},eye=[21,40,2],memo={eye:[20,42,2.75],view:[1,0,1,0],angles:[.8,1.4],clip:2.83};
  const cache={color:'色',depth:'深',lastEye:eye,lastTime:o.time,memo};
  W.states.set(gl,cache);W.shown.set(o,eye);
  assert(W.reflect(gl,u,o));assert.equal(active,0);
  assert.deepEqual(values,{view:memo.view,lens:[.8,1.4,2.75,2],shift:[1,-2,.75],z:14,mirror:15});
  assert.deepEqual([...tex.values()],['水底','水深','位置','脚印','深','色']);
  for(const key of ['portTarget','scissor','pickAt','cutPass','occ','immersed','mode','time']){
    const old=o[key];o[key]=true;
    assert(!W.reflect(gl,u,o));assert.deepEqual(values.lens,[0,0,0,0]);o[key]=old;refused++;
  }
  assert(!W.reflect(gl,u,{...o}));refused++;
  assert(W.reflect(gl,u,o));
  W.draw(gl,{mode:1});assert(!W.reflect(gl,u,o));refused++;
  W.states.delete(gl);assert(!W.reflect(gl,u,o));refused++;
  assert(W.reflectionInk.includes('#define OFFSHORE_REFLECTION'));
  report.sharedLens={refused,slots:[values.z,values.mirror]};
}
report.mirror={width:W.MW,height:W.MH,square:W.MSide,bytes:max(W.MW*W.MH,W.MSide**2)*6};
report.bytes=report.textures+Math.ceil(fine.byteLength/3)+mesh.faces.byteLength+mesh.tile.byteLength+
  Object.values(report.models).reduce((a,b)=>a+b,0)*3*16+report.mirror.bytes+drops.byteLength;
// 以轨头外缘为界，实际穿过轨道的水花和未接水的空帧都要出现。轨内的水滴不能冒充。
report.sideRain=0;report.dryFrames=0;
for(let k=1;k<=4;k++){
  const car=T.car(T.stops[k].s+73,8.71,1),a=cos(car.yaw),b=sin(car.yaw);
  for(let i=0;i<630;i++){
    const wet=W.spray([car.x,car.y,1],23+i/15,.794+.206*.286,car,drops,left,right);
    if(!wet)report.dryFrames++;
    for(let j=0;j<wet*4;j+=4){
      const x=drops[j],y=drops[j+1];
      const track=T.at(car.s+x*a+y*b);
      const side=abs((car.y+y-track.y)*cos(track.yaw)-(car.x+x-track.x)*sin(track.yaw));
      if(side>C.halfGauge+.096&&drops[j+2]+1>.08)report.sideRain++;
    }
  }
}
assert(report.sideRain>19&&report.dryFrames>21,'车外水花和未接水的空档都应存在');
if(out){
  fs.mkdirSync(out,{recursive:true});
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
}
console.log(JSON.stringify(report));
assert(report.tracks>12000&&report.across<.006&&report.along<.041&&report.overlap===0);
assert(report.errorZ<.0002&&report.limit<=.094&&report.maxFloat<1e-5);
assert(report.frames>3900&&report.changes>30&&report.still>=16&&report.drops>100);
assert(report.planes<24576&&report.bytes<2600000);
