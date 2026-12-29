// 观测屋窗台的手测海图。岸线、可触冰缘、站房、南坡步道和三盏灯从同一座岛取。
// 纸面的墨迹不依赖系统字体，不从网络取图。普通地图、测绘图和实际岛形共用地理坐标。
(function stationChart(){
  'use strict';
  const P=window.PP||={},id='antarctic',tau=2*Math.PI;
  const {sin,cos,abs,min,max}=Math;
  function plan(D){
    const xy=(x,y)=>[117+(x-24)*3.53,110+(y-24)*3.31];
    const shore=[];
    for(let j=0;j<216;j++){
      const a=tau*j/216,r=D.coastRadius(a,id);
      shore.push(xy(24+r*cos(a),24+r*sin(a)));
    }
    const station=D.landmark(id),lodge=xy(station.u,station.v);
    const track=D.roads(id).map(([x,y])=>xy(x,y));
    const lamps=D.lamps(id).map(([x,y])=>xy(x,y));
    const edge=[];
    // 顺海崖向内找第一条可承重的冰缘。只取实际测到潮水的纬线。
    for(let j=0;j<=96;j++){
      const x=j*.5;
      let wet=false;
      for(let k=0;k<=72;k++){
        const y=k*.25-3;
        if(D.depth(id,x,y)>.002)wet=true;
        else if(wet&&D.inside(x,y,0,id)){edge.push(xy(x,y));break;}
      }
    }
    return {xy,shore,track,lodge,lamps,edge};
  }

  function paint(c,map){
    let seed=1751;
    const next=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
    const umber='#613f35',blue='#38525b',red='#974536',wheat='#be8749',pale='#ecdcba';
    const path=(ps,ink,width=.8,fill=null,close=false)=>{
      if(!ps.length)return;
      c.beginPath();
      for(const [x,y] of ps)c.lineTo(x,y);
      if(close)c.closePath();
      if(fill){c.fillStyle=fill;c.fill();}
      if(ink){c.lineWidth=width;c.strokeStyle=ink;c.stroke();}
    };
    const disk=(x,y,r,color,ink=null,w=.71)=>{
      c.beginPath();c.arc(x,y,r,0,tau);
      if(color){c.fillStyle=color;c.fill();}
      if(ink){c.lineWidth=w;c.strokeStyle=ink;c.stroke();}
    };
    const rays=(x,y,n,r,fn)=>{
      const fan=(a,k)=>[x+k*r*cos(a),y+k*r*sin(a)];
      for(let i=0;i<n;i++)fn((t=1,da=0)=>fan((i+da)*tau/n,t),i);
    };
    c.save();
    c.lineCap=c.lineJoin='round';
    const g=c.createRadialGradient(132,103,23,122,118,181);
    g.addColorStop(0,'#e6d5b7');g.addColorStop(.69,'#d9c3a2');
    g.addColorStop(.89,'#c5aa87');g.addColorStop(1,'#aa8560');
    c.fillStyle=g;c.fillRect(0,0,256,256);
    // 展开的旧折痕和被拇指磨过的左右下角。保留航标周围干净的纸。
    for(let i=0;i<7;i++){
      const d=45.3*(i%5+1),a=i>4;
      const stroke=k=>Array.from({length:21},(_,j)=>{
        const f=d+1.2*sin(j*.17+i)+k;
        return a?[j*13,f]:[f,j*13];
      });
      path(stroke(0),'#735c4b29',1.7);path(stroke(.97),'#ffedc54d',1.2);
    }
    for(let i=0;i<1167;i++){
      const x=next()*256,y=next()*256,outer=min(x,y,256-x,256-y);
      const old=outer<17;
      disk(x,y,.18+next()**3*(old?2.58:1.22),i%5===1?'#ffefc534':old?'#633c2829':'#653f310e');
    }
    for(let i=0;i<4;i++){
      c.save();c.translate(128,128);c.rotate(i*tau/4);c.translate(-128,-128);
      for(const u of [5,9,12])path([[u,u],[256-u,u+.49]],u===9?red:umber,u===9?1:.73);
      for(let j=0;j<39;j++){
        const x=12+j*6.12;
        path([[x,6.3],[x,j%4===0?13.4:9.5]],umber,j%4===0?.95:.55);
      }
      c.restore();
    }
    c.save();
    c.beginPath();c.rect(12,12,232,232);c.clip();
    // 海岸的薄青色套印和潮线按不同密度起笔。留白让陆地仍比海面亮。
    const {shore,edge,track,lamps,lodge}=map;
    const offset=(dx,dy)=>shore.map(([x,y])=>[x+dx,y+dy]);
    path(offset(.8,1.6),'#46708345',8);
    path(offset(1.1,1.7),'#3c5d6565',3.9);
    path(shore,blue,1.72,'#e8d6af83',true);
    path(offset(-.83,-.73),'#60483797',.66);
    path(edge,'#6083908e',4.11);path(edge,blue,1);
    for(const [x,y] of [[29,37],[210,186],[166,48],[57,161]]){
      rays(x,y,16,300,(q,j)=>path([[x,y],q()],j%2?'#7c302d44':'#53474140',.69));
    }
    // 沿真实海崖加密短的背坡排线。没有混入虚构的航站、路标或岛。
    shore.forEach(([x,y],i)=>{
      const [u,v]=shore[(i+1)%shore.length],k=.43+next()*.84;
      const a=Math.atan2(u-x,y-v),dx=cos(a),dy=sin(a);
      path([[x,y],[x+dx*k*4.2,y+dy*k*4.2]],'#543f32a8',.73);
      if(i%6<4)disk(x-dx*5.4,y-dy*5.4,.51+next()*.33,'#844a3c9b');
    });
    c.setLineDash([2.74,1.43]);path([...track,lodge],red,1.92);c.setLineDash([]);
    lamps.forEach(([x,y])=>disk(x,y,2.08,wheat,umber,.93));
    const [lx,ly]=lodge;
    path([[lx-5,ly-1],[lx,ly-5],[lx+5,ly-1],[lx+4,ly+4],[lx-4,ly+4]],umber,1.17,red,true);
    path([[lx,ly+3],[lx,ly+.24]],pale,2.26);
    const [sx,sy]=track[0];
    disk(sx,sy,3.48,pale,umber,1.12);disk(sx,sy,1.68,red);
    // 图纸的下垂端是测风用的方位花、海里尺和沿山描下的一道冰崖小景。
    const rose=(x,y,r,small)=>{
      disk(x,y,r,pale,umber,.96);
      disk(x,y,r*.88,'#c49b64',red,.63);
      disk(x,y,r*.754,'#e8d8b4',umber,.9);
      rays(x,y,small?16:32,r,(q,k)=>path([q(.9),q(k%4?.78:1.02)],umber,k%4?.59:1.2));
      rays(x,y,8,r,(q,k)=>{
        const reach=k===6?1.152:k%2?.481:.847;
        path([[x,y],q(.172,-.948),q(reach)],k%2?wheat:umber,.7,k%2?wheat:k===6?red:blue,true);
        path([[x,y],q(.162,.921),q(reach)],umber,.68,pale,true);
      });
      disk(x,y,r*.116,red,umber,.72);
    };
    rose(202,198,31.6,false);rose(37,39,14.2,true);
    for(let j=0;j<8;j++){
      const x=27+10*j;
      path([[x,211],[x+10,211],[x+10,215],[x,215]],umber,.71,j%2?pale:umber,true);
      if(j%2===0)path([[x,209],[x,217]],umber,.61);
    }
    const horizon=[[25,199],[35,196],[40,189],[46,191],[50,181],[54,179],[60,171],[65,186],
      [72,182],[75,194],[82,188],[88,193],[94,192],[103,199]];
    path(horizon,blue,1.13,'#748e895a',true);
    for(const [x,y] of horizon.slice(1,-1)){
      path([[x,y+.61],[x-2,198]],'#586257be',.83);
      path([[x+.65,y+2.88],[x+.1,197]],'#6053439e',.66);
    }
    for(let i=0;i<16;i++){
      const x=25+71*next(),y=201+next()*5;
      path([[x,y],[x+4+next()*8,y-.51]],'#3a515baf',.69);
    }
    // 近前保留量角留下的针孔和尺记，远看只读一列不等重的红黑墨点。
    for(let k=0;k<7;k++){
      const x=27+14*k;
      disk(x,227,k%2?.61:1.33,k%3?umber:red);
      path([[x+4,230],[x+6,224],[x+7,227],[x+10,225]],umber,.74);
    }
    c.restore();
    for(const [x,y,rx,ry] of [[15,217,11,18],[201,27,13,8],[114,143,20,3]]){
      for(let i=0;i<27;i++){
        const a=next()*tau,k=.441+.591*next();
        disk(x+rx*k*cos(a),y+ry*k*sin(a),.296+next()*2.23,'#5d34151c');
      }
    }
    c.restore();
  }

  // 每个游戏实例只落笔一次。重建显存时复用像素，和可摆放物件的经纬纹理共用通道。
  let ink=null;
  function pixels(){
    if(ink)return ink;
    const board=document.createElement('canvas');
    board.width=board.height=256;
    const c=board.getContext('2d',{alpha:false});
    paint(c,plan(P.DEST));
    ink=c.getImageData(0,0,256,256).data;
    board.width=board.height=1;
    return ink;
  }
  P.STATION_CHART={plan,paint,pixels};
})();
