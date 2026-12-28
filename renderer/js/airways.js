// 云海航图。东为 +u、南为 +v。地图、瞭望、航行、停泊和存档只认这一组坐标。
// 当地原点统一为 [24,24,0]。地表的 z 与格子不等长，所有飞行碰撞沿用角色比例。
(function build_airways(){
  'use strict';
  const P=window.PP=window.PP||{},K=2.83/1.155;
  // [地名索引，东距，南距，浮石层高，岸边落脚点 u/v/z，朝离岸方向的角度，岸线到主龙骨的距离]
  // 悬岛基岩保留透光空隙。湿地、港城、海岸、珊瑚礁四座低岛的岩台直接入海。
  const stations=[
    ['home',           0,    0, 23.5,  16.5,  54.5,   .25,  1.8119, 2.48],
    ['farm',         166,   12,  14,  29.5,  47.5,     1,  1.1739, 4.85],
    ['orchard',      300,  -99,  22,  30.5,  47.5,     1,  1.3009, 3.66],
    ['garden',       313,   74, 4.5,  18.5,    47,  0.75,  1.9725, 3.66],
    ['pasture',      157,  190,  13,    28,    48,   1.5,  1.5726, 3.05],
    ['brook',        -66,  141,  19,  41.5,  40.5,  1.75,   0.756, 3.66],
    ['forest',      -204,   50,  38,  32.5,  46.5,   1.5,  1.2096, 3.66],
    ['lake',        -305,  174, -18,    16,    47,  2.75,  1.7385, 3.05],
    ['metro',       -166,  304,  -4,  16.5,  51.5, 14.75,   1.503, 4.32],
    ['beach',       -327,  336, -56.23,  30.5,  47.5,  4.75,  1.3009, 3.66],
    ['sea',         -474,  232, -56.23,    20,    47,  0.75,   2.244, 4.85],
    ['antarctic',   -196,  494,  33,  16.5,    47,     2,   1.886, 3.05],
    ['coffee',      -376,  -12,  39,    18,    47,   1.5,   1.826, 3.66],
    ['jungle',      -515,   66,  45,  31.5,    47,  3.25,  1.2556, 3.05],
    ['academy',      108, -180,  60,  30.5,  47.5,  1.25,  1.3009, 3.05],
    ['mountain',      15, -350,  85,  29.5,  47.5,  1.25,  1.0069, 3.05],
    ['snow',        -174, -375,  68,  14.5,  46.5,  2.25,  1.9703, 3.05],
    ['savanna',      339,  260,   9,    33,  46.5,     1,  1.5243, 3.05],
    ['desert',       497,  160,  26,  30.5,  47.5,   3.5,  1.3009, 2.48]
  ];
  // 泊位图案按码头识别，航线删站时不挪用邻站的帷色。
  const ensign={home:0,farm:1,orchard:2,garden:3,pasture:4,brook:6,forest:7,lake:8,metro:9,
    beach:10,sea:11,antarctic:12,coffee:13,jungle:14,academy:17,mountain:18,snow:19,savanna:20,desert:21};
  const all=stations.map(([key,x,y,h,u,v,z,out,offset])=>{
    const yaw=Math.atan2(-Math.sin(out),-Math.cos(out));
    const berth={u,v,z,lv:1,yaw,out,offset};
    // 靠左舷登艇。人下船站在岸上，船靠舷悬在岸线外，二者的世界位置不同。
    // 城堡石径比旧岸标低一级。踏板从真实站脚高度起坡，原龙骨高度与飞行航线不变。
    const launch={u:u+offset*Math.cos(out),v:v+offset*Math.sin(out),z:key==='sea'?3.2:key==='home'?.98:z+.48,yaw:out-Math.PI*.5};
    return {key,ensign:ensign[key],id:key==='home'?null:key,x,y,h,berth,launch,port:[x+launch.u-24,y+launch.v-24,h+launch.z],radius:key==='home'||key==='metro'?45:key==='lake'?43:31};
  });
  const byKey=new Map(all.map(s=>[s.key,s]));
  for(const a of all){
    a.change=Math.min(...all.filter(b=>b!==a).map(b=>Math.hypot(b.x-a.x,b.y-a.y)*.496),109);
  }
  const get=id=>byKey.get(id||'home');
  const name=s=>s?.id?P.DEST?.N(s.id)||s.key:'古树城堡';
  function toWorld(s,u,v,z){return [u+s.x-24,v+s.y-24,z+s.h];}
  function toLocal(s,x,y,h){return [x-s.x+24,y-s.y+24,h-s.h];}
  function nearest(x,y,port=false){
    let station,distance=Infinity;
    for(const s of all){
      const dx=x-(port?s.port[0]:s.x),dy=y-(port?s.port[1]:s.y);
      const d=dx*dx+dy*dy;
      if(d<distance){station=s;distance=d;}
    }
    return {station,distance:Math.sqrt(distance)};
  }
  function course(from,s){
    const x=s.port[0]-from[0],y=s.port[1]-from[1],h=s.port[2]-from[2];
    return {yaw:Math.atan2(y,x),d:Math.hypot(x,y),climb:h};
  }
  // 只在进入三维世界时按需解包。图集里每一个三角面都能追溯到对应关卡。
  const shells=new Map(),inflight=new Map();
  function tintSheet(buffer,offset,key){
    if(offset>=buffer.byteLength)return null;
    const view=new DataView(buffer,offset);
    if(view.byteLength<796||view.getUint16(0,false)!==0x4454)throw Error('飞行颜色表损坏 '+key);
    const side=view.getUint16(2,true),pixels=side*side*6;
    if(side<16||side>512||view.byteLength!==796+pixels*2)throw Error('飞行表面尺寸异常 '+key);
    const low=[],extent=[];
    for(let i=0;i<3;i++){
      const a=view.getFloat32(4+i*4,true),size=view.getFloat32(16+i*4,true);
      if(!Number.isFinite(a+size)||size<=0)throw Error('飞行表面边界异常 '+key);
      low.push(a);extent.push(size);
    }
    return {side,low,extent,colors:new Uint8Array(buffer,offset+28,768),
      index:new Uint8Array(buffer,offset+796,pixels),depth:new Uint8Array(buffer,offset+796+pixels,pixels)};
  }
  // 与离线工具 filterShell 互逆。仅还原一次，后续航线共用同一份内存。
  function restoreMesh(buffer,count,n,offset){
    const data=new Uint8Array(buffer,12,count*12+n*2).slice();
    const nodes=new Uint8Array(buffer,12,count*12);
    const faces=new Uint16Array(buffer,offset,n);
    for(let j=0,k=0;j<12;j++)for(let i=j;i<nodes.length;i+=12)nodes[i]=data[k++];
    let next=0;
    for(let i=0;i<n;i++){
      const k=nodes.length+i,id=next-(data[k]+256*data[k+n]);
      if(id<0||id>=count)throw Error('航图顶点索引损坏');
      if(id===next)next++;
      faces[i]=id;
    }
  }
  function decode(s,buffer){
    const [count,n,format]=new Uint32Array(buffer,0,3),offset=12+12*count;
    const dim=format&0xffffff,version=format>>>24;
    if(version>1)throw Error('未知的航图格式 '+s.key);
    if(!count||count>65535||!n||n%3||dim!==88||buffer.byteLength<offset+2*n+dim*dim)throw Error('航图地形不完整 '+s.key);
    const shell={nodes:new Uint8Array(buffer,12,count*12),faces:new Uint16Array(buffer,offset,n),
      z:new Uint8Array(buffer,offset+2*n,dim*dim),dim,
      low:buffer.byteLength>=offset+2*n+2*dim*dim?new Uint8Array(buffer,offset+2*n+dim*dim,dim*dim):null,
      ink:tintSheet(buffer,offset+2*n+2*dim*dim,s.key)};
    if(version===1){
      restoreMesh(buffer,count,n,offset);
      if(shell.ink){
        const {depth,side}=shell.ink;
        for(let i=side;i<depth.length;i++)depth[i]+=depth[i-side];
      }
      new Uint8Array(buffer)[11]=0;
    }
    shells.set(s,shell);
    return shell;
  }
  function load(s){
    if(shells.has(s))return Promise.resolve(shells.get(s));
    if(inflight.has(s))return inflight.get(s);
    const script=document.createElement('script');
    script.src='art/flight/'+s.key+'.js';
    const ready=new Promise((resolve,reject)=>{
      script.onerror=()=>reject(Error('没有装入 '+s.key));
      script.onload=()=>resolve(script.skyland);
    }).then(async str=>{
      let zip;
      if(Uint8Array.fromBase64)zip=Uint8Array.fromBase64(str);
      else{
        const raw=atob(str);
        zip=new Uint8Array(raw.length);
        for(let i=0;i<raw.length;i++)zip[i]=raw.charCodeAt(i);
      }
      const stream=new Blob([zip]).stream().pipeThrough(new DecompressionStream('gzip'));
      return decode(s,await new Response(stream).arrayBuffer());
    }).finally(()=>{inflight.delete(s);script.remove();});
    inflight.set(s,ready);document.head.appendChild(script);
    return ready;
  }
  let prewarming;
  function warm(id){
    if(prewarming||shells.size===all.length)return prewarming;
    const origin=get(id)||get();
    const d=s=>Math.hypot(s.x-origin.x,s.y-origin.y);
    const queue=all.slice().sort((a,b)=>d(a)-d(b));
    const next=async()=>{while(queue.length){
      const s=queue.shift();
      try{await load(s);}catch(e){console.warn('航图仍待补全',s.key,e.message);}
    }};
    prewarming=Promise.all([next(),next(),next()]).finally(()=>{prewarming=null;});
    return prewarming;
  }
  function height(s,x,y,pad=0,below=false){
    const info=shells.get(s),fallback=s.h+78;
    if(!info)return fallback;
    const {dim,z}=info;
    const u=x-s.x+dim/2,v=y-s.y+dim/2;
    const x0=Math.max(0,Math.floor(u-pad)),x1=Math.min(dim-1,Math.floor(u+pad));
    const y0=Math.max(0,Math.floor(v-pad)),y1=Math.min(dim-1,Math.floor(v+pad));
    if(below){
      if(!info.low)return s.h-72;
      let q=256;
      for(let i=y0;i<=y1;i++)for(let j=x0;j<=x1;j++)q=Math.min(q,info.low[i*dim+j]||256);
      return q<256?s.h+q-96:Infinity;
    }
    let q=0;
    for(let i=y0;i<=y1;i++)for(let j=x0;j<=x1;j++)q=Math.max(q,z[i*dim+j]);
    return q?s.h+q-64:-Infinity;
  }
  P.AIRWAYS={all,K,get,name,course,toWorld,toLocal,nearest,shells,decode,load,warm,height};
  (P.geometryModules||={}).airways=build_airways;
})();
