/* 风隼艇。船身在自己的等距木工坐标中建造，最后统一换到城堡的格与高度。
 * 静止模板只造一次。驾驶员、翼帆和机械用同一个姿态矩阵，舱内看出去也只去掉自己的头。 */
(() => {
  'use strict';
  const P=window.PP,K=2.83/1.155;
  const {sin,cos,PI,sqrt,max,min,abs,hypot}=Math,T=2*PI;
  const X=[1,0,0],Y=[0,1,0],Z=[0,0,1],O=[0,0,0],sides=[-1,1];
  const sat=(u,a=0,b=1)=>max(a,min(b,u)),soft=u=>(u=sat(u),u*u*(3-2*u));
  const mix=(a,b,t)=>a+(b-a)*t,mul=(a,s)=>[a[0]*s,a[1]*s,a[2]*s];
  const add=(a,b,s=1)=>[a[0]+s*b[0],a[1]+s*b[1],a[2]+s*b[2]];
  const sub=(a,b)=>add(a,b,-1),lerp=(a,b,t)=>add(a,sub(b,a),t);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const norm=a=>mul(a,1/(hypot(...a)||1));
  const point=(p,x,a,y,b)=>add(add(p,x,a),y,b);
  const loop=(n,fn)=>Array.from({length:n+1},(_,k)=>fn(k/n,k));
  const hue=(h,k=1)=>[(h>>16)*k/255,((h>>8)&255)*k/255,(h&255)*k/255];
  const cedar=0x93503c,wood=0x704539,cherry=0xb16a43,dark=0x432e32,oak=0xab7651;
  const ink=0x283745,iron=0x465965,clay=0xa45639,red=0xaa4636,teal=0x467575;
  const sea=0x326170,mist=0x8baba2,cream=0xf1d9ab,linen=0xe6c79b,rope=0xc49461;
  const bronze=0xb8793b,gold=0xdea45d,light=0xf8cc81;
  const cloth=11,metal=12,lit=6;
  // 共享一列点的面片保持连续法线。木缝、两种布和包铜交界分开，材质不串。
  function shop(low=false){
    const p=[],n=[],c=[],ii=[],m=[];
    function vertex(q,N,color){
      const id=p.length/3;
      p.push(...q);n.push(...N);c.push(...(typeof color==='number'?hue(color):color));
      return id;
    }
    function tri(a,b,d,mat=0){ii.push(a,b,d);m.push(mat);}
    function join(a,b,mat=0,open=false){
      for(let j=0;j<a.length-(open?1:0);j++){
        const k=(j+1)%a.length;
        tri(a[j],a[k],b[k],mat);tri(a[j],b[k],b[j],mat);
      }
    }
    function sheet(nx,ny,at,color,mat=0,sign=1){
      let prev;
      for(let j=0;j<=ny;j++){
        const v=j/ny,row=[];
        for(let i=0;i<=nx;i++){
          const u=i/nx,q=at(u,v);
          const a=sub(at(min(1,u+.002),v),at(max(0,u-.002),v));
          const b=sub(at(u,min(1,v+.002)),at(u,max(0,v-.002)));
          const N=norm(cross(a,b)),col=typeof color==='function'?color(u,v,i,j):color;
          row.push(vertex(q,mul(N,sign),col));
        }
        if(prev)join(prev,row,mat,true);
        prev=row;
      }
    }
    function rod(points,r,color,mat=0,count=7,closed=true){
      if(low)count=min(5,count);
      let seam,prev;
      for(let j=0;j<points.length;j++){
        const q=points[j],d=norm(sub(points[min(j+1,points.length-1)],points[max(0,j-1)]));
        if(!seam)seam=abs(d[2])<.86?Z:X;
        const a=norm(cross(d,seam)),b=seam=norm(cross(a,d)),row=[];
        const rad=typeof r==='number'?r:r[j];
        for(let i=0;i<count;i++){
          const angle=i*T/count,N=add(mul(a,cos(angle)),b,sin(angle));
          row.push(vertex(add(q,N,rad),N,typeof color==='function'?color(j,i):color));
        }
        if(prev)join(prev,row,mat);
        if(closed&&(!j||j===points.length-1)){
          const N=mul(d,j?1:-1),h=vertex(q,N,typeof color==='function'?color(j,0):color);
          for(let i=1;i<=count;i++)tri(h,row[i-1],row[i%count],mat);
        }
        prev=row;
      }
    }
    const bar=(a,b,r,c,mat,n)=>rod([a,b],r,c,mat,n);
    const rim=(p,x,y,r,w,c,mat=metal,n=18,k=6)=>rod(loop(low?min(9,n):n,u=>point(p,x,r*cos(T*u),y,r*sin(T*u))),w,c,mat,k,false);
    function egg(at,r,color,mat=0,k=10,l=6){
      if(low){k=min(7,k);l=min(4,l);}
      sheet(k,l,(u,v)=>{
        const a=T*u,b=(v-.5)*3.12,q=cos(b);
        return [at[0]+r[0]*cos(a)*q,at[1]+r[1]*sin(a)*q,at[2]+r[2]*sin(b)];
      },color,mat);
    }
    function done(){
      const idx=p.length/3<65536?Uint16Array:Uint32Array;
      return {P:new Float32Array(p),N:new Float32Array(n),C:new Float32Array(c),I:new idx(ii),M:new Uint8Array(m)};
    }
    return {sheet,rod,bar,rim,egg,done};
  }
  const seat=[-.947,0,2.135],floor=1.05,prop=[-6.14,0,2.916];
  // 脚跟从站立到坐下的全过程落在同一块板面。左右独立升降，不随物种改变槽的位置。
  const tread={x:.309,y:.464,u:.896,v:.375};

  // 先削龙骨，再按肋位排接缝。船头与船尾的起翘不同，舷外压边和舱内衬都取同一张曲面。
  function shell(x,d,v,trim=0){
    const u=x<0?-x/5.76:x/6.56,l=u*u,m=l*l;
    const r=2.05*sqrt(max(.001,1-.364*l-.634*m));
    const keel=.215+m*(x<0?1.946:3.097);
    const rail=3.009+.287*l+m*(x<0?.387:1.488);
    return [x,d*(r*sin(v*1.519)+trim),mix(keel,rail,1-cos(v*1.571))];
  }
  const xx=u=>mix(-5.754,6.552,u);
  // 靠岸时左舷的两片包铜木门向前后滑开。门框以下保留完整龙骨，门内的踏板补到栈桥末端。
  // x 仍朝船头，y 朝右舷。与 mooring.walkway 共用前缘 y=-2.30 与高度 1.05。
  const portA=-1.842,portB=1.727,gateLip=.502;
  const shellRows=low=>low?[ink,sea,teal,teal,sea,red]:[ink,0x31505b,0x356271,0x3f7478,0x34676b,0x315265,red];
  function hatch(low,d){
    const q=shop(low),{sheet,rod,bar,egg}=q,rows=shellRows(low),outer=d<0?portA:portB;
    const x=u=>d<0?mix(outer,0,u):mix(0,outer,u);
    const trim=(v,t,w,c,m)=>rod(loop(low?3:5,u=>shell(x(u),-1,v,t)),w,c,m,low?5:7);
    for(let j=0;j<rows.length;j++){
      const lo=max(j/rows.length,gateLip),top=(j+1)/rows.length;
      if(top<=lo)continue;
      sheet(low?3:5,2,(u,v)=>shell(x(u),-1,mix(lo,top,v)),(u,k,i)=>hue(rows[j],.88+.102*k+.051*cos(i*2.36+j*13.38)));
      if(!low&&j/rows.length>gateLip)trim(lo,.008,.017,j===5?gold:ink);
    }
    sheet(low?2:5,4,(u,v)=>shell(x(u),-1,mix(gateLip,1,v),-.12),wood,0,-1);
    for(const a of [0,outer])sheet(1,4,(u,v)=>shell(a,-1,mix(gateLip,1,v),-.12*u),oak);
    trim(.995,-.061,.129,oak);trim(.961,.029,.032,gold,metal);
    trim(.999,-.043,.151,cedar);trim(.506,.015,.038,bronze,metal);
    if(!low)trim(.914,.024,.029,cream);
    rod(loop(6,v=>shell(d*.061,-1,mix(.504,.976,v),.025)),.047,bronze,metal,6);
    const strike=shell(d*.233,-1,.882,.061);
    egg(strike,[.149,.052,.178],gold,metal,8,4);
    bar(add(strike,Y,-.046),add(strike,Y,-.117),.052,bronze,metal,6);
    return q.done();
  }
  function slidingSeat(low){
    const q=shop(low),{bar,egg,rim}=q;
    bar([seat[0],0,1],[seat[0],0,1.972],.251,bronze,metal,10);
    egg([seat[0]-.097,0,1.919],[.984,1.169,.233],cedar,0,low?10:20);
    rim([seat[0]-.097,0,1.936],X,mul(Y,1.19),.963,.043,rope,0,20);
    return q.done();
  }
  function sill(low){
    const q=shop(low),{sheet,bar}=q;
    for(let j=0;j<5;j++){
      const y=-2.302+j*.201;
      sheet(2,1,(u,v)=>[mix(portA,portB,u),y+(j===4?.178:.196)*v,floor],j%2?oak:cherry);
    }
    sheet(1,1,(u,v)=>[mix(portA,portB,u),-2.304,floor-.124*v],bronze,metal);
    for(const d of sides)bar([d*1.424,-2.31,floor-.046],[d*1.424,-1.226,floor-.046],.057,bronze,metal,6);
    return q.done();
  }
  function hull(low){
    const q=shop(low),{sheet,rod,bar,egg,rim}=q;
    const rows=shellRows(low);
    for(const d of sides){
      // 敞门处不能再铺一层完整的船壳。左右段与门边各用同一条母线，底板连续。
      const spans=d<0?[[-5.754,portA,1],[portA,portB,gateLip],[portB,6.552,1]]:[[-5.754,6.552,1]];
      for(const [a,b,h] of spans){
        const n=max(3,Math.round((b-a)*(low?1:2)));
        const x=u=>mix(a,b,u);
        const trim=(v,t,w,c,m=0)=>rod(loop(n,u=>shell(x(u),d,v,t)),w,c,m,low?5:7);
        for(let j=0;j<rows.length;j++){
          const v=j/rows.length,high=min(h,(j+1)/rows.length);
          if(v>=h)continue;
          sheet(n,2,(u,k)=>shell(x(u),d,mix(v,high,k)),
            (u,k,i)=>hue(rows[j],.88+.102*k+.051*cos(i*2.36+j*13.38)),0,-d);
          if(!low&&j>=2)trim(v,.008,.017,j===5?gold:ink);
        }
        sheet(n,h===1?4:1,(u,v)=>shell(x(u),d,mix(.358,h,v),-.12),wood,0,d);
        if(h<1)continue;
        trim(.995,-.061,.129,oak);trim(.961,.029,.032,gold,metal);
        if(!low)trim(.914,.024,.029,cream);
      }
      for(const x of [-4.7,-3.23,-2.24,d<0?1.893:1.62,3.066,4.93,5.99]){
        const rib=loop(8,v=>shell(x,d,.12+.874*v,.033));
        rod(rib,.063,x<0?wood:clay,0,5);
        if(!low)for(const v of [.63,.831,.95])egg(shell(x,d,v,.093),[.062,.043,.062],gold,metal,6,4);
        if(!low)rod(loop(6,v=>shell(x,d,.44+.55*v,-.147)),.075,oak,0,6);
      }
      const curve=loop(16,u=>shell(mix(2.01,6.4,u),d,.763-.066*sin(u*PI)+.079*u,.072));
      rod(curve,.039,gold,metal,6);
      if(!low){
        for(let i=0;i<5;i++){
          const a=shell(3.46+i*.355,d,.72,.082);
          const b=shell(3.764+i*.35,d,.82+.041*sin(.86*i),.074);
          const c=shell(3.57+i*.379,d,.789,.091);
          rod([a,c,b],[.014,.076,.008],cream,0,6);
        }
      }
      // 成对的雪橇式着陆架，刹车时底面与船底坐标一致。
      const skid=[[-3.99,d*.77,.483],[-3.28,d*.88,.16],[-2.63,d*.933,.099],[2.95,d*.933,.099],[3.72,d*.924,.18],[4.312,d*.839,.709]];
      rod(skid,.099,iron,metal);
      for(const x of [-2.65,2.87])bar([x,d*.933,.155],shell(x,d,.474,.031),.104,bronze,metal);
    }
    rod(loop(low?12:27,u=>shell(xx(u),1,0)),.136,dark,0,8);
    for(const x of [-5.749,6.548]){
      rod(loop(10,v=>shell(x,1,v,-.068)),.147,bronze,metal,8);
      egg(shell(x,1,1,-.066),[.161,.16,.171],gold,metal,8);
    }
    // 脚下只铺到内舷，驾驶席与前后舱盖分开。缝内略沉一层，避开闪烁的共面板。
    const tile=(x,X,y,Y,z,c,material)=>sheet(1,1,(u,v)=>[mix(x,X,u),mix(y,Y,v),z],c,material);
    // 靴底踏板落回两个铜边槽。甲板实切开，踩下与抬起都不会有木板和踏板争用同一深度。
    // 槽边按包铜外缘多留 .009 的竖向导轨间隙。
    const aftEdge=tread.x-tread.u-.052,foreEdge=tread.x+tread.u+.052;
    const inner=tread.y-tread.v-.054,outer=tread.y+tread.v+.054;
    tile(-3.48,2.69,-1.328,1.328,floor-.176,ink);
    for(let i=-3;i<=3;i++){
      const a=(i-.489)*.377,b=(i+.489)*.377,h=hue(oak,.85+.074*cos(i*4.69));
      if(abs(i)>2){tile(-3.51,2.69,a,b,floor,h);continue;}
      tile(-3.51,aftEdge,a,b,floor,h);
      tile(foreEdge,2.69,a,b,floor,h);
      if(!i)tile(aftEdge,foreEdge,-inner,inner,floor,h);
      else if(abs(i)===2)tile(aftEdge,foreEdge,i>0?outer:a,i>0?b:-outer,floor,h);
    }
    for(const d of sides){
      const rail=[d*inner,d*outer];
      tile(aftEdge,foreEdge,min(...rail),max(...rail),floor-.118,dark);
      for(const y of rail)sheet(1,1,(u,v)=>[mix(aftEdge,foreEdge,u),y,floor-.117*v],bronze,metal);
      for(const x of [foreEdge,aftEdge])sheet(1,1,(u,v)=>[x,mix(...rail,u),floor-.117*v],bronze,metal);
    }
    for(const aft of [false,true]){
      const planks=low?4:10;
      for(let j=0;j<planks;j++){
        const x=u=>aft?mix(-5.713,-3.126,u):mix(1.944,6.473,u);
        const cover=(u,v)=>{
          const [a,b,z]=shell(x((j+u)/planks),1,.983,-.097);
          return [a,b*v,z+.092*(1-v*v)];
        };
        sheet(2,5,(u,v)=>cover(u,v*2-1),hue(oak,.811+.116*sin(j*8.207)));
        if(!low)rod(loop(6,v=>cover(0,v*2-1)),.019,dark,0,4);
      }
    }
    // 座靠两侧留出长尾的通道，舱门前缘包软皮。
    for(const d of sides){
      const a=[-1.992,.873*d,2.124],b=[-2.412,d*.949,3.733];
      // 坐垫随滑座前后移动，固定靠背由甲板上的弯木支撑，两侧夹铜箍。
      const heel=[-2.243,.899*d,floor-.032],bend=[-2.057,.872*d,1.436];
      rod([heel,bend,a],[.141,.128,.111],wood,0,low?4:7);
      bar(lerp(heel,bend,.14),lerp(heel,bend,.36),.146,bronze,metal,6);
      bar(lerp(bend,a,.81),a,.133,bronze,metal,6);
      bar(a,b,.118,wood);egg(b,[.134,.141,.128],gold,metal,8,4);
      rod([a,lerp(a,b,.36),lerp(a,b,.81),b],[.133,.291,.263,.086],cedar,0,9);
      rod(loop(d<0?4:12,u=>shell(mix(-2.17,d<0?portA:1.519,u),d,.999,-.043)),.164,cedar,0,9);
      if(low)continue;
      for(let i=0;i<10;i++){
        const x=-2.053+.364*i;if(d<0&&x>portA-.128)continue;
        const a=shell(x,d,.991,.116);
        bar(a,add(a,[.107,-d*.01,.085]),.024,linen,0,4);
      }
    }
    rod([[-2.449,-.951,3.633],[-2.654,0,3.742],[-2.449,.951,3.633]],.105,wood);
    // 尾机的皮带轮、传动轴和成对散热管都接到后舱甲板。
    const engine=[-4.432,0,3.374];
    egg(engine,[1.394,.963,.729],sea,0,low?10:18,8);
    bar(prop,engine,.189,dark,metal,12);
    for(const x of [-5.735,-5.599,-5.276])bar([x,0,2.967],[x+.087,0,3.023],.289,bronze,metal,10);
    for(const d of sides){
      rod([[-4.999,d*.606,3.439],[-4.826,d*1.013,3.772],[-4.013,d*1.066,3.758],[-3.641,d*.666,3.391]],.085,bronze,metal,7);
      if(!low)for(let j=0;j<6;j++){
        const x=-4.984+j*.218;
        bar([x,d*.938,3.36],[x-.128,d*.731,3.857],.067,iron,metal,6);
      }
    }
    for(let j=0;j<5;j++){
      const x=-4.889+j*.238;
      rod(loop(10,u=>[x,.966*cos(u*PI),3.384+.776*sin(u*PI)]),.037,j%2?gold:iron,metal,6);
    }
    // 轻桅和风向标，横索从两个支座收至桅顶。
    const mast=[-3.672,1.546,6.403];
    rod([[-3.633,1.535,3.122],mast],[.112,.061],wood);
    for(const d of sides)bar(shell(-3.863+d*1.062,1,.989,-.048),mast,.031,rope,0,5);
    egg(mast,[.133,.128,.182],gold,metal,8,4);
    // 船艏包铜尖和祈风结。
    const beak=[6.727,0,5.283];
    rod([[5.397,0,3.948],[5.82,0,4.444],[6.253,0,4.838],beak],[.246,.176,.122,.058],gold,metal,9);
    if(!low)for(const d of sides){
      rod([[5.881,0,4.417],[5.423,d*.258,4.747],[5.178,d*.398,4.946]],
        [.105,.2,.021],linen,0,7);
      bar([5.776,0,4.388],shell(3.1,d,1,-.03),.024,rope,0,5);
    }
    return q.done();
  }

  // 翼帆下十节剪式桁架。展开时木撑下沉，折回时同一块布收在支座旁。
  const span=9.16,root=1.882;
  function sailPoint(d,u,v,h=0){
    const f=u*u,a=2.36-.49*u-1.811*f;
    const b=-1.649-1.199*u+.33*f+.162*sin(u*PI*4);
    const x=mix(a,b,v)-.115*sin(v*PI)*u**6;
    const z=3.113+.897*u+.218*f+.488*sin(v*PI)*(1-.381*u)+.085*sin(PI*u);
    return [x,d*(root+u*span),z+h];
  }
  function sail(d,low){
    const q=shop(low),{sheet,bar,rod,egg}=q;
    const skin=(u,v,h)=>sailPoint(d,u,v,h);
    const stops=low?[0,.087,.778,1]:[0,.08,.107,.774,.789,.886,.92,1];
    const colors=low?[teal,linen,red]:[sea,light,linen,gold,cream,red,teal];
    for(let j=1;j<stops.length;j++){
      sheet(low?20:40,j===(low?2:3)?(low?3:5):1,(u,v)=>skin(u,mix(stops[j-1],stops[j],v)),
        (u,v,i)=>hue(colors[j-1],.922+.042*sin(u*93.31)+.032*cos(v*2.71+i)),cloth,d);
    }
    for(const v of [0,1]){
      rod(loop(low?10:20,u=>skin(u,v,.005)),v?.032:.066,v?cedar:gold,metal,6);
    }
    for(let j=0;j<=10;j++){
      const u=j*.1;
      if(low&&j%2)continue;
      rod(loop(low?4:7,v=>skin(u,v,.014)),j===10?.051:.026,j===10?gold:rope,0,5);
      if(!low){
        const a=skin(u,.244,-.502),b=skin(u,.244,-.099);
        egg(a,[.084,.084,.078],gold,metal,6,4);
        if(j){
          bar(skin(u-.1,.244,-.502),b,.043,oak,0,5);
          bar(skin(u-.1,.244,-.1),a,.038,iron,metal,5);
        }
        bar(skin(u,.769,-.117),a,.024,iron,metal,5);
      }
    }
    if(!low){
      // 两翼各一枚顺风燕。几片分染的布沿弧面缝合，保留翼条和挑线。
      function dart(x,y,b,e,w,col){
        sheet(8,2,(u,v)=>skin(mix(x,b,u),mix(y,e,u)+(v-.5)*w*(.082+.918*sin(PI*u)),.043),col,cloth,d);
      }
      dart(.491,.271,.731,.645,.136,sea);
      dart(.677,.543,.866,.402,.109,teal);
      dart(.634,.492,.414,.493,.137,sea);
      dart(.581,.419,.478,.574,.091,teal);
      dart(.632,.505,.547,.396,.064,gold);
      for(let j=0;j<5;j++){
        const u=.173+j*.062;
        rod([skin(u,.156,.026),skin(u+.019,.179,.026),skin(u+.038,.154,.026)],.018,cream,0,4);
      }
      for(let i=1;i<4;i++)bar(skin(.059,.931-i*.249,-.204),skin(.491,.81-i*.215,-.038),.022,rope,0,5);
    }
    return q.done();
  }
  // 轮缘两侧各留一段直柄。拇指和三根趾直接绕实际的桃木圆柱闭合。
  const grip=.867,gripR=.072;
  function helm(low){
    const q=shop(low),{rod,rim,bar,egg}=q;
    for(const d of sides){
      bar([0,d*grip,-.314],[0,d*grip,.314],gripR,wood,0,12);
      for(const h of [-1,1]){
        const z=.312*h;
        bar([0,d*grip,z-.038],[0,d*grip,z+.038],.089,gold,metal,10);
        rod([[0,0,0],[0,.353*d,.092*h],[0,.706*d,.291*h],[0,.833*d,.361*h]],
          [.082,.047,.038,.074],bronze,metal,8);
      }
      // 舵柄朝手心，下面的弯木压向船头。上半留空，从眼位看下来能读到传动柱与双手。
      const curve=u=>[.284*sin(u*1.571),d*grip*cos(u*PI*.5),-.314-.323*sin(u*1.571)];
      rod(loop(low?5:9,curve),.067,cedar,0,low?6:9);
      if(!low)rod(loop(9,u=>add(curve(u),Z,.061)),.018,gold,metal,5);
      rod([[0,d*grip,.314],[.067,d*.824,.433],[.152,d*.732,.482],[.214,d*.572,.466]],
        [.071,.085,.058,.042],cedar,0,8);
      egg([.211,d*.572,.466],[.076,.067,.064],gold,metal,8,4);
      bar([.152,d*.732,.482],[.041,d*.434,.103],.032,bronze,metal,5);
    }
    const face=norm([-.491,0,.871]),up=[face[2],0,-face[0]];
    bar(O,[.282,0,-.631],.057,bronze,metal,8);
    bar(add(O,face,-.07),add(O,face,.071),.235,bronze,metal,14);
    bar(add(O,face,.071),add(O,face,.092),.201,sea,0,18);
    rim(add(O,face,.094),Y,up,.185,.018,light,metal,20);
    for(let i=0;i<4;i++){
      const a=i*PI/2;
      const at=d=>point(add(O,face,.118),Y,d*cos(a),up,d*sin(a));
      rod([at(0),at(.081),at(.146)],[.022,.036,.004],cream,metal,5);
    }
    egg(add(O,face,.132),[.043,.053,.046],gold,metal,8,4);
    return q.done();
  }
  function bladePoint(a,u,v,t=0){
    const w=sin(u*PI)**.57;
    const r=.139+1.765*u,h=(v-.5)*(.123+w*.515)+.198*u*u;
    return [t+.25*h+.055*w*sin(PI*v),cos(a)*r-sin(a)*h,sin(a)*r+cos(a)*h];
  }
  function screws(low){
    const q=shop(low),{sheet,bar,rim,egg}=q;
    for(let i=0;i<3;i++){
      const a=i*T/3;
      const shape=(u,v,t)=>bladePoint(a,u,v,t);
      const row=low?[0,.81,1]:[0,.149,.817,.857,.916,1];
      for(let j=1;j<row.length;j++)sheet(4,2,(u,v)=>shape(mix(row[j-1],row[j],u),v),
        [0,wood,cherry,gold,cream,red][j],0,1);
    }
    egg(O,[.493,.305,.305],sea,0,12,7);
    rim([-.193,0,0],Y,Z,.284,.038,gold);
    bar([.052,0,0],[.481,0,0],.141,iron,metal,9);
    return q.done();
  }

  const dialAxis=norm([-.824,0,.57]),dialUp=norm([.57,0,.824]);
  const gauge=(i)=>[2.024,i*.964,3.799],compass=[2.115,0,3.832];
  function stay(q,d){
    const {bar,rim}=q;
    const hinge=[1.306,1.928*d,3.097];
    bar([1.25,d*1.69,3.056],add(hinge,Y,d*.221),.197,bronze,metal,9);
    rim(hinge,X,Z,.18,.044,gold,metal,11);
    bar(shell(-2.574,d,.998,-.014),[.76,d*1.83,3.195],.033,iron,metal,5);
  }
  function instruments(low){
    const q=shop(low),{rod,bar,rim,egg}=q;
    for(const d of sides){
      rod([[1.929,1.648*d,1.427],[1.997,1.501*d,3.155],[2.391,d*1.286,3.539]],
        [.153,.185,.142],wood);
      // 左翼的根铰和悬索放到单独的刚件上，沿滑轨让出门口。
      if(d>0)stay(q,d);
    }
    rod([[2.349,-1.565,3.222],[2.349,-1.162,3.373],[2.397,0,3.492],[2.349,1.162,3.373],[2.349,1.565,3.222]],
      [.214,.446,.518,.446,.214],dark,0,9);
    for(const i of sides){
      const c=gauge(i);
      bar(add(c,dialAxis,-.316),add(c,dialAxis,.096),.415,bronze,metal,16);
      bar(add(c,dialAxis,.093),add(c,dialAxis,.114),.391,i>0?ink:cream,0,18);
      rim(add(c,dialAxis,.131),Y,dialUp,.377,.032,gold,metal,18,5);
      if(!low)for(let j=-7;j<=7;j++){
        const a=j*.345;
        const at=r=>point(add(c,dialAxis,.135),Y,r*sin(a),dialUp,r*cos(a));
        bar(at(j%2?.293:.245),at(.333),j%2?.009:.017,j>5?red:i>0?cream:ink,0,5);
      }
    }
    // 中间罗盘的北针保持世界北向。旁边的航速和升降表使用不同底色，日夜都能读。
    bar(add(compass,dialAxis,-.32),add(compass,dialAxis,.085),.318,wood,0,16);
    bar(add(compass,dialAxis,.086),add(compass,dialAxis,.116),.295,sea,0,16);
    rim(add(compass,dialAxis,.119),Y,dialUp,.298,.027,bronze,metal,18);
    if(!low){
      rim(add(compass,dialAxis,.125),Y,dialUp,.241,.009,cream,0,24,4);
      for(let i=0;i<8;i++){
        const a=i*PI/4,at=r=>point(add(compass,dialAxis,.139),Y,r*sin(a),dialUp,r*cos(a));
        rod([at(.073),at(.164),at(i%2?.198:.26)],[.006,i%2?.019:.037,.004],gold,metal,5);
      }
      for(const d of sides){
        const center=add(gauge(d),dialAxis,.138);
        // 左表刻风速，右表刻升降。两组红铜铆钉把读数盘压在木架上。
        for(const e of sides){
          const rivet=point(center,Y,e*.178,dialUp,-.141);
          egg(rivet,[.021,.021,.021],d>0?cream:bronze,metal,6,4);
        }
        const draw=(a,b)=>point(center,Y,a,dialUp,b);
        if(d<0){
          for(let j=0;j<2;j++){
            const v=-.142-j*.038;
            rod([draw(-.091,v),draw(.033,v),draw(.065,v+.023),draw(.031,v+.033)],.009,sea,0,4);
          }
        }else{
          rod([draw(-.087,-.169),draw(0,-.111),draw(.087,-.169)],.011,cream,0,5);
          bar(draw(0,-.106),draw(0,-.211),.01,gold,metal,4);
        }
      }
      // 滚边下藏着仪表支架，挡住轴座后方的缝，仍给舵柱留出摆角。
      rod([[2.235,-1.477,3.604],[2.161,-1.131,3.279],[2.109,0,3.137],
        [2.161,1.131,3.279],[2.235,1.477,3.604]],.048,bronze,metal,7);
    }
    // 船艏两盏提灯有实心笼架，只有灯芯随昼夜换亮度。
    for(const d of sides){
      const p=[3.476,d*1.514,3.794];
      bar(add(p,Z,-.556),add(p,Z,-.211),.094,wood);
      for(const h of sides){
        const at=add(p,Z,.225*h);
        bar(add(at,Z,-.044),add(at,Z,.044),.231,bronze,metal,10);
        if(!low)rim(at,X,Y,.224,.017,gold,metal,12,5);
      }
      egg(add(p,Z,.26),[.219,.219,.128],sea,0,9,5);
      if(!low)for(let i=0;i<4;i++){
        const v=point(p,X,.162*cos(i*PI/2),Y,.162*sin(i*PI/2));
        bar(add(v,Z,-.221),add(v,Z,.221),.027,dark,metal,5);
      }
    }
    return q.done();
  }
  const flagPoint=(u,v)=>[-1.857*u+.412*u**6*sin(v*PI),.11*sin(u*PI*2)*u,.574*(v-.5)*(1-.227*u)-.147*u];
  function pennant(low){
    const q=shop(low),{sheet,bar}=q,at=flagPoint;
    for(const [a,b,c] of [[0,.092,gold],[.092,.84,red],[.84,1,linen]]){
      sheet(12,2,(u,v)=>at(u,mix(a,b,v)),c,cloth);
    }
    bar([0,0,-.35],[0,0,.341],.041,bronze,metal,6);
    return q.done();
  }
  function spindle(low){
    const q=shop(low),{bar,rim}=q;
    rim(O,X,Z,.369,.072,bronze,metal,16);
    bar([0,-.153,0],[0,.142,0],.148,iron,metal,9);
    for(let i=0;i<12;i+=low?2:1){
      const a=T*i/12;
      const at=r=>[r*cos(a),0,r*sin(a)];
      bar(at(.402),at(.481),.063,gold,metal,5);
      if(!(i%2))bar(at(.119),at(.378),.047,wood,0,5);
    }
    return q.done();
  }

  function footboard(low){
    const q=shop(low),{sheet,bar,rod}=q;
    const n=low?5:15,{u:a,v:b}=tread;
    for(let i=0;i<n;i++){
      const x=mix(-a,a,i/n);
      sheet(1,1,(u,v)=>[x+u*2*a/n,(v-.5)*2*b,-.001],i%2?oak:cedar);
    }
    for(const d of sides){
      const y=d*(b-.001),x=d*(a+.002);
      bar([-a,y,-.042],[a,y,-.042],.041,bronze,metal,6);
      bar([x,-b-.002,-.042],[x,b+.002,-.042],.041,bronze,metal,6);
    }
    rod([[0,0,-.395],[0,0,-.078],[0,0,-.013]],[.114,.131,.299],iron,metal,8);
    return q.done();
  }
  const cache=[];
  function work(low){
    if(cache[+low])return cache[+low];
    const needle=shop(low),lamp=shop(low),shaft=shop(low);
    needle.rod([[0,0,-.089],[0,0,.081],[0,0,.293]],[.026,.045,.01],red,0,7);
    needle.egg(O,[.046,.046,.047],gold,metal,8,4);
    lamp.egg(O,[.163,.163,.241],0xffce7f,lit,9,5);
    shaft.bar(O,X,.119,iron,metal,9);
    const magnetic=shop(low);
    for(const d of sides)magnetic.rod([O,[0,0,d*.071],[0,0,d*.234]],
      [.025,.06,.005],d>0?red:cream,metal,6);
    magnetic.egg(O,[.038,.039,.039],light,metal,7,4);
    const spindleMesh=spindle(low),dial=needle.done(),glow=lamp.done(),spanMesh=shaft.done();
    const pedal=footboard(low),leftStay=shop(low);stay(leftStay,-1);
    const templates=[hull(low),instruments(low),helm(low),screws(low),pennant(low),sail(-1,low),sail(1,low),
      spindleMesh,spindleMesh,dial,dial,glow,glow,spanMesh,magnetic.done(),pedal,pedal,hatch(low,-1),hatch(low,1),sill(low),slidingSeat(low),leftStay.done()];
    // 所有刚性小件在本地共用一份索引和配色，飞行每帧只传位置和法线。
    const count=templates.reduce((a,g)=>a+g.P.length,0),num=templates.reduce((a,g)=>a+g.I.length,0);
    const a=new Float32Array(count),b=new Float32Array(count);
    const c=new Float32Array(count),m=new Uint8Array(num/3),I=count<65536*3?new Uint16Array(num):new Uint32Array(num);
    const starts=[];let v=0,idx=0;
    for(const g of templates){
      starts.push(v);
      a.set(g.P,v);b.set(g.N,v);c.set(g.C,v);m.set(g.M,idx/3);
      for(let j=0;j<g.I.length;j++)I[idx+j]=g.I[j]+v/3;
      v+=g.P.length;idx+=g.I.length;
    }
    starts.push(v);
    const shape={P:a,N:b,I,C:c,M:m};
    // 展翼、转向与微风共用同一张布。褶的位置、布纹相位和导数只烘焙一次。
    const waves=new Float32Array((starts[7]-starts[5])/3*7),steps=low?20:40;
    for(let j=starts[5],i=0;j<starts[7];j+=3,i+=7){
      const u=(abs(a[j+1])-root)/span,v=sat((2.3-a[j])/4.1);
      const phase=2.11*v-5.13*u;
      const k=Math.floor(u*steps),s=u*steps-k;
      const p=cos(T*10*k/steps),q=cos(T*10*(k+1)/steps);
      waves[i]=u;waves[i+1]=v;
      waves[i+2]=sin(phase);waves[i+3]=cos(phase);
      waves[i+4]=.327-.173*mix(p,q,s);
      waves[i+5]=.173*T*10*sin(T*10*u);
      waves[i+6]=v>0&&v<1?-1/4.1:0;
    }
    return cache[+low]={starts,shape,waves,pos:new Float32Array(count),nrm:new Float32Array(count),
      batch:low?null:P.g3.actorBatch()};
  }
  function attitude(yaw,pitch,roll){
    const c=cos(yaw),s=sin(yaw),a=cos(pitch),b=sin(pitch),u=cos(roll),v=sin(roll);
    return [[a*c,a*s,b],[-s*u+c*b*v,c*u+s*b*v,-a*v],[-s*v-c*b*u,c*v-s*b*u,a*u]];
  }
  const direct=(v,[x,y,z])=>add(add(mul(v[0],x),v[1],y),v[2],z);
  const at=(org,v,q)=>add(org,direct(v,q));
  function flight(o){
    const {u=0,v=0,z=0,yaw=0,pitch=0,roll=0}=o;
    const axes=attitude(yaw,pitch,roll);
    function world(a){
      const [x,y,h]=direct(axes,a);
      return [u+x/K,v+y/K,z+h];
    }
    return {u,v,z,axes,world};
  }
  // 站在栈桥时脚与肩都朝进舱方向。剩两步时先把肩收进舱口，再转身看舵。
  // 离艇前先由 rise 松手起身。脚下走过同一块踏板，肩和步向转朝岸上。
  function crossing(board){
    const prog=sat(board.progress),distance=K*max(1.74,board.offset);
    const facing=board.leaving?0:(board.facing||0);
    if(prog>=1)return null;
    const t=prog<.16?prog*prog/.32:prog>.84?.84-(1-prog)**2/.32:prog-.08;
    // 珊瑚岛岸边的跳板较陡，脚底随船舱地板与岸石之间的真实高度差抬起。
    const sill=board.sill??.48;
    const y=distance*(t/.84-1),incline=(floor+sill)/(distance-2.3);
    // 下艇时眼睛跟着鼻尖一起往岸上走。按时间提前回头，避免第一步加速与转头叠加。
    const turn=board.leaving?1-soft((1-prog)*(.82+.43*board.offset)/.608):soft((y+1.493)/1.466);
    const yaw=(1-turn)*PI*(board.leaving?-.5:.5)+facing;
    const x=(seat[0]+.862)*turn;
    const z=floor+min(0,(y+2.30)*incline),pace=soft(prog/.166)*(1-soft((prog-.786)/.214));
    const tide=soft((-y-1.25)/.838),a=sin(yaw),b=cos(yaw);
    const tread=(x0,y0)=>{
      const edge=y+2.30+x0*a+y0*b,k=sat(.5-edge/.91);
      return {h:floor-z+edge*incline*k,dock:-sill-z,dx:incline*a*k,dy:incline*b*k};
    };
    // 先让外脚转半步，再换脚承重。支撑脚在身体坐标里反转，鞋底不会两只一起沿岸石平旋。
    // 转到一半时交给原有踏板步态，鞋跟再按脚尖所在的真实坡度落下。
    const entry=board.entry||0,span=abs(entry);
    let footing;
    if(span>.16&&abs(facing)>span*.5){
      const u=4*(1-abs(facing)/span),j=u<1?0:1,w=u-j;
      const push=soft((span-.16)/1.14)*(1-pace);
      footing=foot=>{
        const lift=(foot[1]*entry>0)===(j===0);
        const to=lift?2*soft(w):2*j;
        const r=(u-to)*entry*.25*push,ca=cos(r),sa=sin(r),a=foot[0],b=foot[1];
        foot[0]=ca*a-sa*b;foot[1]=sa*a+ca*b;
        if(lift)foot[2]+=.123*push*sin(PI*w)**2;
      };
    }
    return {pos:[x,y,z],walk:{anim:'walk',yaw,tread,footing,treadDrop:pace*(.058+.597*incline*tide),
      tuck:pace,strength:.689*pace,d:(board.leaving?-y:distance+y)/(K*.622)},pace};
  }
  function pilot(p,o){
    const {t=0,steer=0,pitch=0,roll=0}=o,rise=o.docked?0:soft(o.rise??(o.board?0:1));
    const walk=o.board&&rise===0?crossing(o.board):null;
    const f=p&&P.FOLK_BODY.heroPose(p,0,{t,origin:O,yaw:0,anim:'sit',seated:rise,seatZ:seat[2]-floor,
      pitch:-.102+.43*pitch-.293*sat(o.nod||0),lean:.101+.067*rise,raise:rise,cookRoll:.233*roll,strength:0,...walk?.walk});
    const size=f?.rig.style.scale||1,scale=f?f.reach[0]/1.85:1;
    // 登艇时舵柱向前收，手从轮缘外侧落到手柄。握稳之后舵轮和两手共用一根转轴。
    const sit=walk?.pos||[seat[0]+.862*(1-rise),0,mix(floor,seat[2],rise)];
    const recess=o.docked?1:o.board?1-soft(((o.rise??0)-.127)/.577):0;
    const center=[mix(1.329,seat[0]+.197+1.394*scale,soft((rise-.183)/.765))+.798*rise*(1-rise)+.481*recess,0,mix(3.893,seat[2]+2.027*size,rise)];
    const wheel=attitude(0,mix(.142,.296,rise),.449*steer);
    const targets=sides.map(d=>sub(at(center,wheel,[0,grip*d*scale,0]),sit));
    if(f&&walk){
      // 腰包和两袖先收向身前，避免从窄门过时让手掌穿进扶手。
      const w=walk.pace;
      f.contact=[0,0];
      const goals=f.fore.map((p,i)=>lerp(p,[.614*size,(i?1:-1)*.866*size,2.942*size],w));
      P.FOLK_BODY.reachHero(f,goals,w);
    }
    if(f&&!walk){
      const amount=soft((rise-.206)/.758);
      f.contact=[amount,amount];
      f.holds=sides.map(d=>({type:'wrap',normal:norm(direct(wheel,[1,-.23*d,0])),
         radius:gripR*scale,axis:wheel[2],close:.97}));
      const goals=targets.map((q,i)=>{
        const goal=lerp(f.fore[i],q,amount);
        goal[2]+=.217*sin(PI*amount);goal[1]+=.234*sides[i]*sin(PI*amount);
        return goal;
      });
      P.FOLK_BODY.reachHero(f,goals,amount);
    }
    // 座椅固定，踏板由靴底的实际高度顶起。短腿伙伴也能踩住甲板，起身时踏板落平。
    const steps=sides.map((d,i)=>{
      // 两块铜边踏板都沿自己的竖轴起落。脚从后沿踩上去，不能在走完最后一步时横移到鞋心。
      const z=f&&!walk?max(floor,sit[2]+f.hind[i][2]):floor;
      return [tread.x,tread.y*d,z+.001];
    });
    return {f,scale,center,wheel,targets,sit,steps};
  }
  function pack(w,g,h,o){
    const {t=0,steer=0,speed=0,power=0,light=0}=o;
    const opened=o.docked?1:o.board?1-soft(((o.rise??0)-.223)/.723):0;
    const wing=sat(o.wing??0),air=sat(speed/32),length=.054+.946*wing;
    const angle=o.rotor??t*(1.453+16*power+9*air);
    const {starts,shape:{P:a,N:b},pos:p,nrm:n}=w;
    const {axes:r}=g,shut=1-wing,st=sin(t*2.93),ct=cos(t*2.93),{waves}=w;
    function apply(k,origin=O,axes=[X,Y,Z],scale=1,stretch=1){
      const [A,B,C]=axes.map(d=>direct(r,d)),[tx,ty,tz]=g.world(origin);
      const x=A[0],y=A[1],z=A[2],l=B[0],m=B[1],n1=B[2],s=C[0],e=C[1],h=C[2];
      const wingSide=k===5?-1:k===6?1:0;
      const lift=wingSide*steer*.329*wing;
      const flex=(.043+.096*air)*wing;
      for(let j=starts[k],end=starts[k+1];j<end;j+=3){
        let X=a[j]*scale*stretch,Y=a[j+1]*scale,Z=a[j+2]*scale;
        let U=b[j],V=b[j+1],W=b[j+2];
        if(wingSide){
          const l=(j-starts[5])/3*7,u=waves[l],camber=waves[l+1];
          Y=wingSide*(root+length*span*u);
          const gust=flex*(ct*waves[l+2]+st*waves[l+3]),slope=flex*(ct*waves[l+3]-st*waves[l+2]);
          const curl=shut*waves[l+4];
          Z+=u*gust+lift*u*camber*camber+curl*camber;
          // 后缘偏转后连同法线一起转。这样光线沿折痕移动，翼帆收起时不会仍像摊平的布。
          const dx=(2.11*u*slope+2*lift*u*camber+curl)*waves[l+6];
          const dy=wingSide*(gust-5.13*u*slope+lift*camber*camber+shut*waves[l+5]*camber)/span;
          U-=dx*W;V=(V-dy*W)/length;
          if(wingSide<0&&opened>0){
            // 叠好的左翼沿导轨向后移，左舷门和上方头部净空一起让出来。
            const shrink=1-.374*opened;
            X=X*shrink-3.569*opened;U/=shrink;
          }
          const inv=1/sqrt(U*U+V*V+W*W);
          U*=inv;V*=inv;W*=inv;
        }else if(k===4){
          Y+=(-X)*(.251*steer+.095*sin(5.714*t+X*2.326)*(.26+air));
          Z+=X*.328*(1-air);
        }
        p[j]=tx+(x*X+l*Y+s*Z)/K;p[j+1]=ty+(y*X+m*Y+e*Z)/K;p[j+2]=tz+z*X+n1*Y+h*Z;
        n[j]=x*U+l*V+s*W;n[j+1]=y*U+m*V+e*W;n[j+2]=z*U+n1*V+h*W;
      }
    }
    apply(0);apply(1);apply(2,h.center,h.wheel,h.scale);
    apply(3,prop,attitude(0,0,angle));
    apply(4,[-3.662,1.546,5.99]);
    apply(5);apply(6);
    for(let i=0;i<2;i++){
      const d=sides[i];
      apply(7+i,[-4.438,d*1.004,3.552],attitude(0,-.546*angle,0));
      const a=i===0?mix(-2.24,2.24,air):sat((o.pitch||0)*6+steer*.376,-2,2);
      apply(9+i,add(gauge(d),dialAxis,.152),[dialAxis,add(mul(Y,cos(a)),dialUp,-sin(a)),add(mul(Y,sin(a)),dialUp,cos(a))]);
      apply(11+i,[3.476,d*1.514,3.794],[X,Y,Z],.672+.328*sat(light));
    }
    const column=sub([2.359,0,3.36],h.center);
    const back=norm(cross(column,Y));
    apply(13,h.center,[norm(column),Y,back],1,hypot(...column));
    apply(15,h.steps[0]);apply(16,h.steps[1]);
    const slide=soft((opened-.117)/.883),lift=soft(opened/.184);
    apply(17,[-1.893*slide,-.19*lift,.038*lift]);apply(18,[1.798*slide,-.19*lift,.038*lift]);
    apply(19,[0,1.156*(1-opened),-.169*(1-opened)]);
    const stow=o.docked?1:o.board?1-soft(((o.rise??0)-.093)/.653):0;
    apply(20,[-.653*stow,0,0],[X,Y,Z],1,1-.203*stow);
    apply(21,[-3.569*opened,0,0],[X,Y,Z],1,1-.374*opened);
    const bearing=-PI/2-(o.yaw||0);
    apply(14,add(compass,dialAxis,.173),
      [dialAxis,add(mul(Y,cos(bearing)),dialUp,-sin(bearing)),add(mul(Y,sin(bearing)),dialUp,cos(bearing))]);
  }

  // 主角的面部与衣装批次先在船内空间解算。两个视角提交同一份衣装和舵轮，不额外画一双手。
  function submit(mesh,capture,g,h,eyes){
    const [a,b,c]=g.axes,[u,v,z]=g.world(h.sit);
    mesh.capturePet=function(shape,p,n,...args){
      for(let j=0;j<shape.P.length;j+=3){
        const x=p[j]*K,y=p[j+1]*K,w=p[j+2];
        p[j]=u+(a[0]*x+b[0]*y+c[0]*w)/K;
        p[j+1]=v+(a[1]*x+b[1]*y+c[1]*w)/K;
        p[j+2]=z+a[2]*x+b[2]*y+c[2]*w;
        const X=n[j],Y=n[j+1],Z=n[j+2];
        n[j]=a[0]*X+b[0]*Y+c[0]*Z;
        n[j+1]=a[1]*X+b[1]*Y+c[1]*Z;
        n[j+2]=a[2]*X+b[2]*Y+c[2]*Z;
      }
      return capture.call(mesh,shape,p,n,...args);
    };
    P.FOLK_BODY.putHero(mesh,h.f.p,h.f,eyes);
    delete mesh.capturePet;delete mesh.feet;
  }
  function build(p,o={}){
    const w=work(false),g=flight(o),h=pilot(p,o);
    pack(w,g,h,o);
    const mesh=new P.g3.Mesh(),capture=w.batch.begin();
    if(!capture.call(mesh,w.shape,w.pos,w.nrm,0))throw Error('帆翼艇材质分组错误');
    if(h.f)submit(mesh,capture,g,h,!!o.cockpit);
    const eye=h.f?at(h.sit,attitude(h.f.yaw,0,0),h.f.eye):[0,0,5.569];
    return {mesh,eyes:g.world(eye),focus:g.world([.021,0,3.414]),helm:g.world(h.center),
      landing:o.board?g.world(h.sit):null,nod:sat(o.nod||0),
      pilot:h.f,targets:h.targets,grips:h.targets.map(x=>g.world(add(h.sit,x))),
      handle:g.world(add(h.center,h.wheel[1],grip*h.scale)),axis:h.wheel[2],radius:gripR*h.scale,
      ...(o.inspect?{skin:{shape:w.shape,positions:w.pos,normals:w.nrm,starts:w.starts},chair:h.sit,basis:h.wheel,steps:h.steps}:null)};
  }
  function moored(o={}){
    const w=work(true),g=flight(o),h=pilot(null,o);
    pack(w,g,h,o);
    return stationary(w.shape,w.pos,w.nrm);
  }
  function stationary(shape,pos,nrm){
    const mesh=new P.g3.Mesh(),{I,C,M}=shape;
    // 码头是静态网格，保留 Mesh 的普通数组接口，预留写入长度避免连续扩容。
    mesh.p=new Array(3*I.length);mesh.n=new Array(3*I.length);mesh.c=new Array(3*I.length);
    mesh.m=new Array(I.length);mesh.w=new Array(I.length).fill(0);
    for(let j=0;j<I.length;j++){
      const i=3*I[j],k=3*j;
      for(let b=0;b<3;b++){
        mesh.p[k+b]=pos[i+b];mesh.n[k+b]=nrm[i+b];mesh.c[k+b]=C[i+b];
      }
      mesh.m[j]=M[Math.floor(j/3)];
    }
    return mesh;
  }
  // 海面只需看清轮廓和色块。船体沿静泊的肋骨取样，开着的左舷、
  // 靠后的折帆、亮铜舷边与船头的两盏灯都要留在各自的实际位置。
  // 区分停在岸上的折翼与起飞后的展开翼。标志只供倒影打包，和游戏拾取无关。
  const spars=[root/K,span/K,prop[0]/K,prop[2]/K];
  const opening=f=>f.phase==='board'||f.phase==='leave'?1-soft(((f.rise??0)-.223)/.723):0;
  function reflection(flying=false){
    const q=shop(true),{sheet,bar,rod,egg}=q;
    for(const d of sides){
      const runs=d<0&&!flying?[[-5.754,portA,1],[portA,portB,gateLip],[portB,6.552,1]]:[[-5.754,6.552,1]];
      for(const [a,b,h] of runs){
        const cuts=[0,.312,.664,.833,.967,1],color=[ink,sea,teal,red,gold];
        for(let i=0;i<5&&cuts[i]<h;i++){
          const lo=cuts[i],hi=min(h,cuts[i+1]);
          sheet(Math.ceil(b-a),1,(x,v)=>shell(mix(a,b,x),d,mix(lo,hi,v)),color[i],0,-d);
        }
      }
      for(const [lo,hi,c] of [[0,.087,teal],[.087,.778,linen],[.778,1,red]]){
        sheet(8,lo===.087?2:1,(u,v)=>{
          const [x,y,z]=sailPoint(d,u,mix(lo,hi,v));
          if(flying)return [x,y,z];
          const fold=.327-.173*cos(T*10*u);
          return [d<0?x*.626-3.569:x,d*(root+u*span*.054),z+fold*sat((2.3-x)/4.1)];
        },c,flying?cloth+64:cloth,d);
      }
      egg([3.476,d*1.514,3.794],[.11,.11,.162],light,lit,5,3);
      rod([[-3.99,.77*d,.483],[-2.63,.933*d,.099],[2.95,.933*d,.099],[4.312,.839*d,.709]],
        .099,iron,metal,4,false);
      for(const x of [-2.65,2.87])bar([x,d*.933,.155],shell(x,d,.474,.031),.104,bronze,metal,3);
    }
    sheet(1,1,(x,y)=>[mix(-3.51,2.69,x),mix(-1.313,1.313,y),floor],oak);
    rod([[5.397,0,3.948],[5.82,0,4.444],[6.727,0,5.283]],[.246,.176,.058],gold,metal,4);
    const engine=[-4.432,0,3.374];
    egg(engine,[1.394,.963,.729],sea,0,6,3);
    bar(prop,engine,.189,dark,metal,4);
    for(let j=0;j<3;j++)sheet(4,1,(u,v)=>add(prop,bladePoint(j*T/3,u,v)),cherry,flying?96:0);
    rod([[-3.633,1.535,3.122],[-3.672,1.546,6.403]],[.112,.061],wood,0,4);
    sheet(3,2,(u,v)=>{
      const [x,y,z]=flagPoint(u,v);
      return [-3.662+x,1.546+y-x*.0247*sin(x*2.326),5.99+z+x*.328];
    },red,cloth);
    const g=q.done();
    for(let j=0;j<g.P.length;j+=3){g.P[j]/=K;g.P[j+1]/=K;}
    const mesh=stationary(g,g.P,g.N);
    if(flying)mesh.air=true;
    return mesh;
  }
  P.SKIFF3D={build,moored,reflection,floor,spars,opening};
})();
