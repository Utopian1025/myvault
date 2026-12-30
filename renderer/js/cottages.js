// 维洛拉港腹地。墙、屋架、工具和陈列同用一套局部坐标；进门看见一件正在做的事。
// +y 朝街面，地面一格对应 2.45 高度。立墙和台面为实，木构、悬挑和帆骨不侵入视线中央。
(function loadCottages(){
  'use strict';
  const PP=window.PP,M=PP.g3.MAT;
  const {sin,cos,PI,hypot,abs,floor,ceil,max,min}=Math,K=2.83/1.155,tau=2*PI;
  const oak='#805239',nut='#48332c',ash='#a2704c',honey='#c79a5a',linen='#e9d6ad',slate='#425568',
    mist='#a6bdc1',wax='#edc886',rose='#995348',sage='#64775b',iron='#484b48',clay='#a86645',bronze='#a66d43',
    sand='#ad9277',pine='#354a44',plum='#674047',leaf='#566a40',willow='#7b8e49',coal='#3d302b';
  const sides=[-1,1];
  const sample=(i,j=0)=>{const k=sin(i*245.63+j*179.34)*4821.5;return k-floor(k)};
  const mix=(a,b,t)=>{
    a=typeof a==='string'?PP.g3.hex(a):a;b=typeof b==='string'?PP.g3.hex(b):b;
    return a.map((x,i)=>x+t*(b[i]-x));
  };
  const shift=(p,d)=>[p[0],p[1],p[2]+d];
  const at=(a,b,t)=>[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1]),a[2]+t*(b[2]-a[2])];
  // 工匠在自己的梁柱平面里作图。支架和编织带不用一串方块逼近斜边。
  function frame(m,u=0,v=0,z=0,angle=0){
    const c=cos(angle),s=sin(angle);
    const p=(x,y,h)=>[u+c*x-s*y,v+s*x+c*y,z+h];
    const turn=(x,y,h=0,t=0)=>frame(m,...p(x,y,h),angle+t);
    const tri=(a,b,d,col,mt=M.plank)=>m.tri(p(...a),p(...b),p(...d),col,mt);
    const quad=(a,b,d,e,col,mt=M.plank)=>m.quad(p(...a),p(...b),p(...d),p(...e),col,mt);
    const span=(a,b,r,col=nut,mt=M.plank,N=5,R=r)=>m.stem(p(...a),p(...b),r,R,col,mt,N);
    const rod=(x,y,b,t,r,R,col,mt=M.plank,N=8,cap=true)=>m.cyl(...p(x,y,b),z+t,r,R,col,mt,N,cap);
    const ball=(x,y,h,r,R,col,mt=M.plaster,N=8,L=4)=>m.ball(...p(x,y,h),r,R,col,mt,L,N);
    const board=(a,b,q,h,w,col,mt=M.plank)=>quad([a,q,h],[b,q,h],[b,q,w],[a,q,w],col,mt);
    const mat=(a,b,l,r,h,col,mt=M.cloth)=>quad([a,l,h],[b,l,h],[b,r,h],[a,r,h],col,mt);
    const box=(x,y,h,X,Y,H,col,mt=M.plank,ends=3)=>{
      if(!angle&&ends===3){m.box(...p(x,y,h),...p(X,Y,H),col,mt);return}
      board(x,X,Y,h,H,col,mt);board(X,x,y,h,H,col,mt);
      if(ends&1){
        quad([x,y,h],[x,Y,h],[x,Y,H],[x,y,H],col,mt);
        quad([X,Y,h],[X,y,h],[X,y,H],[X,Y,H],col,mt);
      }
      if(ends&2){mat(x,X,y,Y,H,col,mt);mat(X,x,y,Y,h,col,mt)}
    };
    function ring(x,y,h,r,w,col,mt=M.metal,n=15,fill=false){
      const q=(i,d)=>[x+cos(i*tau/n)*d,y,h+K*sin(i*tau/n)*d];
      for(let i=0;i<n;i++){
        if(fill)tri(q(i,r),q(i+1,r),[x,y,h],col,mt);
        else quad(q(i,r),q(i+1,r),q(i+1,r-w),q(i,r-w),col,mt);
      }
    }
    const strap=(a,b,r,d,col,mt=M.plank)=>{
      const x=b[0]-a[0],h=(b[2]-a[2])/K,l=hypot(x,h)||1;
      const q=(p,t,k)=>[p[0]-h*r*t/l,p[1]+k*d,p[2]+K*x*r*t/l];
      quad(q(a,-1,1),q(a,1,1),q(b,1,1),q(b,-1,1),col,mt);
      quad(q(a,1,-1),q(a,-1,-1),q(b,-1,-1),q(b,1,-1),col,mt);
      for(const s of sides)quad(q(a,s,1),q(b,s,1),q(b,s,-1),q(a,s,-1),col,mt);
    };
    const line=(path,t,r,col,mt=M.plank,n=5)=>{
      let a=path(0);for(let i=1;i<=t;i++){const b=path(i/t);span(a,b,r,col,mt,n);a=b}
    };
    return {m,p,turn,tri,quad,box,span,rod,ball,board,mat,ring,strap,line};
  }
  // 材料的断面先定好，再沿车床方向转一圈。保留器口厚度，不用实心圆柱冒充陶杯或木桶。
  function spin(k,x,y,z,s,rows,c,mat=M.plaster,n=13){
    const p=(r,h,i)=>[x+s*r*cos(i*tau/n),y+s*r*sin(i*tau/n),z+s*h];
    for(let j=1;j<rows.length;j++){
      const [r,H]=rows[j-1],[R,h,t,g]=rows[j];
      for(let i=0;i<n;i++){
        if(R)k.quad(p(r,H,i),p(r,H,i+1),p(R,h,i+1),p(R,h,i),t||c,g??mat);
        else k.tri(p(r,H,i),p(r,H,i+1),p(0,h,i),t||c,g??mat);
      }
    }
  }
  const clayPot=[[.154,0],[.172,.073],[.231,.471],[.284,.496],[.282,.676],[.247,.709],[.226,.667],[.216,.585],[0,.573,coal]];
  function urn(k,x,y,z,s,c,shape=0){
    const profile=[clayPot,[[.212,0],[.22,.088],[.314,.344],[.335,.553],[.322,.837],[.18,1.075],[.163,1.206],
      [.213,1.228],[.209,1.337,linen],[.158,1.355],[.133,1.317],[.131,1.175,nut],[0,1.106,coal]],
      [[.155,0],[.16,.073],[.321,.222],[.394,.404],[.389,.557,wax],[.352,.548],[.324,.375],[.217,.201],[0,.186]],
      [[.172,0],[.178,.092],[.235,.559],[.247,.615],[.212,.653],[.192,.56,linen],[.142,.116],[0,.097]]];
    spin(k,x,y,z,s,profile[shape],c,M.plaster,12);
    if(shape===3)k.line(t=>[x+s*(.19+.168*sin(PI*t)),y,z+s*(.35+.212*cos(PI*t))],7,.031*s,c,M.plaster);
    if(shape===1)for(let j=0;j<12;j++){
      const p=(t,r,h)=>[x+s*r*cos((j+t)*tau/12),y+s*r*sin((j+t)*tau/12),z+h*s];
      k.quad(p(0,.342,.626),p(.5,.34,.434),p(1,.342,.626),p(.5,.337,.794),j%2?wax:linen,M.plaster);
    }
  }
  function barrel(k,x,y,z,r=1,cap=true){
    const rows=[[.404,0],[.434,.17],[.487,.706],[.517,1.309],[.496,1.93],[.442,2.37],[.409,2.482]];
    const p=(t,d,h)=>[x+cos(t*tau/13)*r*d,y+sin(t*tau/13)*r*d,z+r*h];
    for(let j=0;j<13;j++){
      const c=mix(ash,nut,.37*sample(j,2));
      for(let i=1;i<rows.length;i++){
        const [d,h]=rows[i-1],[D,H]=rows[i];
        k.quad(p(j,d,h),p(j+.988,d,h),p(j+.988,D,H),p(j,D,H),c);
      }
      k.quad(p(j,.408,2.479),p(j+1,.408,2.479),p(j+1,.352,2.481),p(j,.352,2.481),honey);
      k.quad(p(j,.352,2.48),p(j+1,.352,2.48),p(j+1,.357,1.804),p(j,.357,1.804),oak);
    }
    for(const [i,t] of [[0,.052],[1,.571],[2,1.845],[3,2.289]]){
      const r0=[.431,.486,.512,.461][i],r1=r0+(i<2?.026:-.015);
      k.rod(x,y,z+t*r,z+(t+.176)*r,r*r0,r*r1,iron,M.metal,13,false);
      k.ball(x,y+r*r0,z+(t+.077)*r,r*.031,.073*r,honey,M.metal,6,3);
    }
    const h=z+(cap?2.393:1.829)*r;
    k.rod(x,y,h-.139,h,.376*r,.372*r,cap?ash:coal,M.plank,13);
    if(cap)for(let j=-1;j<=1;j++){
      const a=x+r*.181*j,b=r*(j?.266:.363);
      k.mat(a,a+.009,y-b,y+b,h+.005,nut,M.plank);
    }
  }
  function sprig(k,x,y,z,s,seed,dry=false,buds=true){
    const sign=dry?-1:1;
    for(let j=0;j<8;j++){
      const a=2.392*j+seed,f=.771+.528*sample(j,seed);
      const q=(t,u,v)=>{
        const b=t*(.314+sample(j,seed+123)*.127);
        return [x+s*(b*cos(a)+u*sin(a)),y+s*(b*sin(a)-u*cos(a)),
          z+sign*s*(t*f+v+sin(t*PI)*(dry?.18:.37))];
      };
      const c=j%2?(dry?'#a49052':willow):leaf;
      // 叶脊在叶背上隆起，沿长边有弧度。共用断面，不给盆栽另加纹理。
      const tone=mix(c,dry?sand:'#90a961',sample(j+3,seed)*.357);
      const root=q(0,0,0),tip=q(1.057,0,-.099);
      for(const dir of sides){
        const p=q(.319,dir*.068,-.026),a=q(.339,0,.048);
        const b=q(.731,dir*.083,-.079),v=q(.733,0,.067);
        const dye=dir===1?c:tone;
        k.tri(root,p,a,dye,M.leaf);
        k.quad(a,p,b,v,dye,M.leaf);
        k.tri(v,b,tip,dye,M.leaf);
      }
      if(buds&&j%3===1){
        const [u,v,h]=q(.94,0,.056);
        blossom(k,u,v,h,s*.122,seed+j);
      }
    }
  }
  function blossom(k,x,y,h,r,a){
    const p=(t,R,z)=>[x+r*R*cos(a+t*tau/5),y+r*R*sin(a+t*tau/5),h+r*K*z];
    const c=[linen,'#e5ae8b','#d09484','#b196ae','#dbc27a'][abs(floor(a))%5];
    for(let j=0;j<5;j++)k.quad(p(j,.092,0),p(j-.418,.612,.288),p(j,1,.327+.17*cos(j*2.98)),p(j+.421,.67,.123),c,M.cloth);
    k.tri(p(.01,.367,.13),p(1.713,.401,.121),p(3.323,.354,.138),honey,M.plaster);
  }
  function garland(k,x,y,z,len,bend,seed,o={}){
    const old=k.m.sway;
    const point=(t,u,v)=>[x+len*t,y+.112*sin(t*8.347)+.038*cos(t*17)+u,z+bend*sin(PI*t)+v];
    const n=ceil(abs(len)*4);
    k.line(t=>point(t,0,0),n,.037,oak,M.bark,4);
    k.m.sway=.192;
    for(let i=0;i<n;i++){
      const t=(i+.4)/n,r=sample(i+seed,41);
      if(o.snowy){
        if(i%2===0)k.tri(point(t-.39/n,0,.052),point(t+.63/n,.084,.122),point(t,.135,-.006),'#dbe3e6',M.snow);
        continue;
      }
      for(let j=0;j<4;j++){
        const a=(j%2?-1:1)*(.058+.041*r),b=(j<2?-.591:.479)*(.749+r);
        const c=o.season==='autumn'?[sage,'#ad853d','#a66548',willow][(i+j)%4]:[pine,leaf,willow,sage][(i+j)%4];
        k.quad(point(t,0,.033),point(t-a,.149,b*.396),point(t-a*.2,.255,b),point(t+a*.682,.153,b*.451),c,M.leaf);
      }
      if(r>.61)blossom(k,...point(t,.276,.092),.213,seed+i);
      if(r<.41){
        const [a,b,h]=point(t,.125,-.218);
        k.span([a,b,h],[a+.087,b+.096,h-1.542],.016,oak,M.bark,3);
        for(let j=0;j<4;j++){
          const t=j*.254,p=[a+t*.087,b+t*.092,h-1.542*t],u=j%2?1:-1;
          k.quad(p,[p[0]+.202*u,p[1]+.084,p[2]-.212],[p[0]+.203*u,p[1]+.121,p[2]-.704],[p[0]-.036*u,p[1]+.104,p[2]-.276],j%2?sage:willow,M.leaf);
        }
      }
    }
    k.m.sway=old;
  }
  // 粗凿石脚在窗间连成一段。门外凸沿承接下流的雨水，留出种草的砂浆缝。
  // 窗侧、雨棚下与炉边的石灰墙。破口向墙内退，留出粉层、砂浆、砖芯和室内完整的背面。
  function rubbedWall(k,x,y,h,X,Y,H,color,seed,at,up,wet,w=.612,height=.448,ash=false){
    const L=PP.LIME;
    if(!L||Y-y<.109)return k.box(x,y,h,X,Y,H,color,M.plaster);
    const pt=(q,z,r)=>k.p(x+(X-x)*q,Y+r,z);
    const opt={seed,color,raised:true,small:true,at,up,wet,shade:wet,
      w,h:height,ash,lo:h,hi:H,underSill:wet>.624&&H-h>1.906};
    if(!L.paint(k.m,pt,0,1,h,H,opt))return k.box(x,y,h,X,Y,H,color,M.plaster);
    k.box(x,y,h,X,Y-.09,H,color,M.plaster);
    k.mat(x,X,Y-.097,Y,H,color,M.plaster);
    k.mat(x,X,Y,Y-.097,h,color,M.plaster);
    for(const q of [x,X])k.quad([q,Y-.097,h],[q,Y,h],[q,Y,H],[q,Y-.097,H],color,M.plaster);
    if(H-h>1.96)L.stain(k.m,pt,opt);
  }
  function sillChips(k,L,U,e,D,d,base,seed,grade){
    const span=U-L;
    if(span<.23)return;
    const old=grade?mix(base,'#54644b',.54):mix(base,nut,.211);
    // 下缘旧水线与扁平的壳状地衣。纹理沿同一块石头的裂口生长，避开灰缝。
    const source=L+span*(.28+.449*sample(seed,1)),z=e+(D-e)*(.212+.306*sample(seed,4));
    const size=min(.107,span*.169);
    const mark=(x,h,r,scale,c)=>{
      const pt=i=>{
        const t=i*tau/7,R=r*(.798+.309*sample(seed+11,i%7));
        return [x+R*cos(t),d+.0039,h+R*K*scale*sin(t)];
      };
      const cen=[x,d+.006,h];
      for(let i=0;i<7;i++)k.tri(pt(i),cen,pt(i+1),mix(c,base,.351*sample(seed+51,i)),M.rock);
    };
    mark(source,z,size,.543,old);
    const start=source+.649*size;
    mark(start,z+.128,size*.723,.577,mix(old,'#a6ab6d',grade?.464:.117));
    mark(source-.832*size,z+.133,size*.284,.746,mix(base,linen,.483));
    if(!grade)return;
    for(let i=0;i<4;i++){
      const x=L+span*(.094+i*.218),X=x+span*.247,h=e+.039+.171*sample(i,seed);
      k.tri([x,d+.003,e],[X,d+.003,e],[x+.092*span,d+.004,h],mix(base,old,.561),M.rock);
    }
  }
  function stonework(k,a,b,y,lo,H,n,base=sand){
    k.box(a,y-.191,lo,b,y,H,mix(base,nut,.219),M.stone);
    const rows=max(1,Math.round((H-lo)/1.047));
    for(let j=0;j<rows;j++){
      const z=lo+(H-lo)*j/rows,Z=z+(H-lo)/rows;
      const word=(b-a)/n;
      let x=a;
      for(let i=1;i<=n+1;i++){
        const X=min(b,a+word*(i-(j%2?.417:0)+.214*(sample(i,j)-.5)));
        if(X-x>.146){
          const q=.054+.068*sample(i+2,j),c=mix(base,oak,.166*sample(i+47,j)),r=.035+.019*sample(i+2,j*4);
          const L=x+.008,U=X-.006,e=z+.046,D=Z-.042,d=y+q;
          const seed=37*x+21*y+113*z,grade=lo<.2&&j===0;
          if((grade||j===1)&&sample(seed,51)<(grade?.269:.115))sillChips(k,L+r,U-r,e,D,d,c,seed,grade);
          k.quad([L+r,d,e],[U-r,d,e],[U-r,d,D],[L+r,d,D],c,M.rock);
          for(const [w,t] of [[L,r],[U,-r]]){
            k.quad([w,y,e-.011],[w+t,d,e],[w+t,d,D],[w,y,D+.016],c,M.rock);
          }
          k.quad([L,y,D+.032],[L+r,d,D],[U-r,d,D],[U,y,D+.031],mix(c,linen,.166),M.rock);
          k.quad([L,y,e-.031],[L+r,d,e],[U-r,d,e],[U,y,e-.032],mix(c,nut,.216),M.rock);
        }
        x=X;
        if(x>=b-.024)break;
      }
    }
  }
  function post(k,x,y,h,t,r,c=oak,stone=true){
    k.box(x-r,y-r,h,x+r,y+r,t,c);
    k.box(x-r*1.29,y-r*1.26,t-.544,x+r*1.29,y+r*1.26,t-.09,nut);
    k.box(x-r*1.32,y-r*1.29,t-.509,x+r*1.32,y+r*1.29,t-.41,ash);
    if(stone){
      k.box(x-r*1.298,y-r*1.291,h-.172,x+r*1.298,y+r*1.291,h+.974,'#958270',M.rock);
      k.box(x-r*1.427,y-r*1.387,h+.944,x+r*1.427,y+r*1.387,h+1.134,sand,M.stone);
    }
    for(const z of [h+1.977,t-.977])k.ball(x,y+r,z,.034,.077,iron,M.metal,6,3);
  }
  function bracket(k,x,y,z,d,r,c=nut){
    const curve=t=>[x+d*(.727*t*t+.273*t),y,z-r*(1-t)**1.902];
    k.line(curve,6,.101,c,M.plank,5);
    k.strap([x,y,z-r],[x+d*.78,y,z],.061,.062,oak);
    const [X,Y,H]=curve(.653);
    k.ring(X,Y+.077,H,.108,.035,bronze,M.metal,10);
  }
  function lantern(k,x,y,z,s=1,roof=11.7,c=bronze){
    k.rod(x,y,z+.832*s,roof,.027*s,.032*s,iron,M.metal,5,false);
    spin(k,x,y,z,s,[[.06,-.754],[.081,-.665],[.247,-.579],[.318,-.433],[.303,-.373,honey],
      [.279,-.337],[.362,.369,'#f7cd8a',M.glow],[.413,.393],[.416,.521,honey],[.131,.932],[.113,1.05],[0,1.068]],c,M.metal,8);
    for(let j=0;j<8;j++){
      const p=(t,r,h)=>[x+cos(t*PI/4)*r*s,y+sin(t*PI/4)*r*s,z+h*s];
      k.span(p(j,.296,-.421),p(j,.387,.394),.019*s,iron,M.metal,4);
      k.tri(p(j,.37,.367),p(j+1,.37,.367),p(j+.5,.325,.143),ash,M.metal);
    }
    k.ball(x,y,z-.803*s,.063*s,.166*s,honey,M.metal,7);
  }
  // 玻璃处墙体真正开洞。窗梃与外开百叶略离开玻璃，让侧光在窗台投下影子。
  function light(k,x,y,z,w,h,c,sash=true,shutters=false,bays=0){
    const d=.5*w; const a=x-d,b=x+d;
    k.board(a,b,y,z,z+h,'#a4bbc1',M.glass);
    for(const u of [a,b])k.box(u-.062,y-.128,z-.092,u+.062,y+.132,z+h+.104,nut);
    for(const H of [z,z+h])k.box(a-.073,y-.128,H-.137,b+.073,y+.139,H+.139,nut);
    for(let j=1,n=bays||max(2,Math.round(w/.649));j<n;j++){
      const p=a+w*j/n;
      k.box(p-.034,y-.072,z,p+.034,y+.061,z+h,c);
    }
    k.box(a,y-.075,z+h*.644,b,y+.078,z+h*.644+.119,c);
    if(sash)for(const dir of sides){
      const n=ceil(w/.54);
      for(let i=0;i<n;i++){
        const A=a+i*w/n,B=a+(i+1)*w/n;
        const p=(j,base)=>[j?A:B,y+.036,z+(base+(j?dir:-dir)*.143)*h];
        for(const u of [.174,.477,.819])k.span(p(0,u),p(1,u),.013,iron,M.metal,3);
      }
    }
    if(shutters)for(const t of sides){
      const q=k.turn(x+t*d,y+.131,z,-t*.271);
      q.box(.061*t,-.035,-.077,.634*t,.043,h-.053,c);
      for(const u of [.179,.356,.549])q.board(t*u,t*(u+.016),.047,0,h-.17,nut);
      for(const v of [.419,h-.719])q.box(.04*t,.033,v,.657*t,.104,v+.24,nut);
      q.strap([.12*t,.077,.556],[.562*t,.077,h-.519],.035,.036,ash);
    }
    k.box(a-.18,y-.191,z-.279,b+.181,y+.331,z+.013,oak);
  }
  function roseWindow(k,x,y,z,r,n,c,filled=true){
    k.ring(x,y,z,r,.062,nut,M.plank,27,filled);
    k.ring(x,y+.024,z,r*.912,.031,honey,M.metal,28);
    for(let j=0;j<n;j++){
      const p=(t,d,h=.034)=>[x+cos((t+j)*tau/n)*d*r,y+h,z+sin((t+j)*tau/n)*d*r*K];
      k.quad(p(0,.159),p(.453,.428),p(.014,.812),p(-.453,.428),j%2?c:slate,M.plaster);
      k.tri(p(.093,.836),p(.866,.841),p(.474,.544),j%2?mist:wax,M.plaster);
      k.tri(p(-.522,.148),p(.516,.148),[x,y+.036,z],linen,M.metal);
    }
  }
  // 连续的起翘脊线和覆瓦。瓦在垂直方向一层压一层，近檐有厚度，最下排能看到木底。
  function ridge(k,w,d,base,rise,c,o={},bias=0,sag=.67,depth=.35,cover=M.tile){
    const n=9,L=ceil(d*2.54),cold=o.snowy;
    const tone=cold?'#d9dedb':c,material=cold?M.snow:cover;
    for(const sign of sides){
      const q=(t,b,h=0)=>[bias+(sign*w-bias)*t,d*b,base+rise*(1-t)-sag*sin(t*PI)+.23*b*b+.16*(t-.731)**2*sin(b*5.23)+h];
      for(let i=0;i<n;i++){
        const a=i/n,b=(i+1)/n;
        for(let j=0;j<L;j++){
          const u=j*2/L-1,v=(j+1)*2/L-1,r=sample(i+32*sign,j);
          const col=mix(tone,cold?mist:coal,(cold?.081:.163)*r);
          const lift=.092+r*.059;
          k.quad(q(a,u),q(a,v),q(b,v,lift),q(b,u,lift),col,material);
          k.quad(q(b,u,lift),q(b,v,lift),q(b,v,-.011),q(b,u,-.011),cold?'#bbc4ca':nut,M.plank);
          if(!cold&&cover===M.tile){
            const t=(j+(i%2?.224:.591))*2/L-1;
            k.quad(q(a,t,.016),q(a,t+.019,.021),q(b,t+.019,lift+.033),q(b,t,lift+.036),mix(col,nut,.252),M.tile);
          }
          if(i===n-1)k.quad(q(1,u,.018),q(1,v,.018),q(1,v,-depth),q(1,u,-depth),c,M.plank);
        }
        for(let j=0;j<4;j++){
          const u=j*.5-1,v=u+.5;
          k.quad(q(a,u,-depth),q(b,u,-depth),q(b,v,-depth),q(a,v,-depth),i%2?oak:ash,M.plank);
        }
        for(const side of sides){
          k.quad(q(a,side,.089),q(a,side,-depth),q(b,side,-depth),q(b,side,.089),nut,M.plank);
          k.strap(q(a,side,-depth*.484),q(b,side,-depth*.484),.038,.032,bronze);
        }
      }
      for(let j=0;j<=6;j++){
        const u=j/3-1;
        for(let i=0;i<3;i++)k.strap(q(i/3,u,-depth-.092),q((i+1)/3,u,-depth-.092),.084,.102,nut);
      }
      k.span(q(1,-1,-depth*.65),q(1,1,-depth*.65),.12,nut,M.plank,7);
    }
    k.span([bias,-d-.117,base+rise+.196],[bias,d+.098,base+rise+.176],.133,cold?'#eef1ec':c,material,8);
  }
  function verges(k,w,d,z,h,bias,wall,trim){
    for(const side of sides){
      const g=k.turn(0,side*d,0,side>0?0:PI),dx=bias*side;
      const peak=[dx,0,z+h-.421];
      g.tri([-w,0,z],[w,0,z],peak,wall,M.plaster);
      for(const s of sides){
        const u=dx+(s*w-dx)*.53;
        g.strap([dx,.064,z+.065],[s*w*.563,.064,z+h*.41],.065,.067,trim);
        g.box(u-.067,-.077,z,u+.067,.089,z+h*.475,trim);
        g.strap([s*w,.015,z-.221],peak,.093,.118,trim);
      }
      g.box(-w,-.093,z-.229,w,.168,z+.159,trim);
    }
  }
  // 粮仓门板向两侧打开，拱顶预留完整的 7.8 高度。中间没有看不见的碰撞条。
  function arch(k,x,y,z,r,rise,c,stones=false){
    const roots=(a,t,b)=>[x+(r+.184*t)*cos(PI*a),y+.194*b,z+(rise+.45*t)*sin(PI*a)];
    for(let j=0,n=13;j<n;j++){
      const a=j/n,b=(j+1)/n,d=stones?(j===6?linen:mix(sand,oak,sample(j,3)*.236)):c;
      for(const t of sides){
        k.quad(roots(a,0,t),roots(b,0,t),roots(b,1,t),roots(a,1,t),d,stones?M.rock:M.plank);
      }
      for(const t of [0,1]){
        k.quad(roots(a,t,1),roots(b,t,1),roots(b,t,-1),roots(a,t,-1),t?d:nut,stones?M.rock:M.plank);
      }
      if(stones)k.span(roots(a,.048,1),roots(a,.957,1),.009,nut,M.rock,3);
      if(abs(j-6)===5||j===6)k.ball(...roots(a,.52,1),.038,.087,honey,M.metal,6,3);
    }
  }
  function threshold(k,w,d,top,wall,trim,wide=1.302,stone=false){
    const z=8.501,h=1.561;
    for(let j=0;j<12;j++){
      const p=t=>[wide*cos(t*PI),d-.018,z+h*sin(t*PI)];
      const a=p(j/12),b=p((j+1)/12);
      k.quad(a,b,[b[0],b[1],top],[a[0],a[1],top],wall,M.plaster);
    }
    arch(k,0,d,z,wide,h,trim,stone);
    for(const s of sides){
      post(k,(wide+.105)*s,d,0,z+.156,.119,trim);
      const [a,b]=s<0?[-w,-wide-.133]:[wide+.133,w];
      const x=(a+b)*.5;
      stonework(k,a,b,d+.028,-.18,3.433,3);
      k.box(a,d-.17,3.422,b,d+.028,3.961,wall,M.plaster);
      if(s<0&&!stone)rubbedWall(k,a,d-.17,8.322,b,d+.028,top,wall,w*27+1,.336,.479,.48,.384,.315,true);
      else k.box(a,d-.17,8.322,b,d+.028,top,wall,M.plaster);
      const e=min(.71,(b-a)*.365);
      k.box(a,d-.172,3.823,x-e,d+.028,8.434,trim);
      k.box(x+e,d-.172,3.823,b,d+.028,8.434,trim);
      light(k,x,d-.072,3.987,e*2,4.328,trim);
      k.box(a,d+.022,8.457,b,d+.161,8.782,oak);
      if(stone)stonework(k,s<0?-wide-.351:wide+.023,s<0?-wide-.023:wide+.351,d+.16,.048,8.546,1);
      else bracket(k,s*(w-.189),d+.249,top-.322,-s*.971,1.662);
    }
    k.box(-w,d-.185,top-.228,w,d+.168,top+.119,nut);
    k.box(-1.641,d-.073,-.314,1.645,d+.623,.139,'#af987b',M.stone);
  }
  // 分工之外的共同细节：桁架、横向拉条、门槛磨亮的一端和灯芯所在的实际挂点。
  function shell(k,opts){
    const {w,d,ceiling:top,lamp,cover,plank}=opts;
    k.box(-w-.081,-d-.07,-.687,w+.081,d+.087,.046,'#8e7a65',M.stone);
    k.box(-w,-d,.022,w,d,.152,plank||'#a9794d',M.plank);
    if(!plank)for(let j=1;j<11;j++){
      const a=d*(-1+j/5.5);
      k.mat(-w+.081,w-.063,a,a+.012,.164,oak,M.plank);
    }
    for(const x of sides)for(const y of sides){
      post(k,x*w,y*d,.011,top,.147,oak);
      bracket(k,x*(w-.111),y*d,top-.372,-x*1.432,2.866);
    }
    for(const x of sides)k.box(w*x-.173,-d-.196,top-.49,w*x+.176,d+.199,top+.074,nut);
    for(const y of [-d,lamp[1],d]){
      k.box(-w-.173,y-.103,top-.49,w+.172,y+.101,top-.092,nut);
      for(const x of [-1,1])k.strap([x*w*.741,y,top-.286],[0,y,top+2.385],.071,.092,ash);
    }
    if(cover)k.box(-w,-d,top-.077,w,d,top+.042,oak);
    lantern(k,...lamp,.831,top-.188);
  }
  function table(k,x,y,z,w,d,legs=0){
    for(const a of sides){
      const u=x+a*(w-.158);
      for(const t of sides)k.box(u-.076,y+t*(d-.167)-.082,.076,u+.08,y+t*(d-.165)+.077,z-.17,oak);
      if(legs===1)k.strap([x,y,z-1.148],[u,y,.44],.062,.078,nut);
      k.box(x-w+.036,y+(d-.15)*a-.064,z-.565,x+w-.046,y+(d-.15)*a+.064,z-.197,nut);
      k.box(u-.052,y-d+.107,.548,u+.061,y+d-.103,.814,oak);
    }
    k.box(x-w+.047,y-.118,.511,x+w-.053,y+.116,.813,nut);
    for(let i=0;i<3;i++){
      const v=y+d*(2*i/3-1);
      k.box(x-w,v,z-.244,x+w,v+d*.664,z,i===1?'#a77752':ash);
    }
    for(const a of sides){
      k.box(x+a*(w-.169)-.039,y-d-.01,z-.224,x+a*(w-.169)+.042,y+d+.01,z+.017,iron,M.metal);
      k.ball(x+a*(w-.169),y+d+.018,z-.104,.024,.058,bronze,M.metal,5);
    }
  }
  // 麦粒有一条向内的浅沟。两侧的麦皮向不同方向卷曲，末端插进料面。
  function husk(k,x,y,z,angle,l,w,light){
    const a=cos(angle),b=sin(angle),d=K*w;
    const point=(u,v,n)=>[x+a*l*u-b*w*v,y+b*l*u+a*w*v,z+d*n];
    const head=point(-.994,0,-.289),tail=point(1,0,-.268),fold=point(.093,0,.487);
    for(const s of sides){
      const A=point(-.628,.73*s,.082),B=point(.453,.91*s,.035);
      const top=point(-.067,.44*s,s<0?.669:.794);
      const coat=s>0?light:mix(light,'#9a623b',.252);
      const ridge=mix(light,'#fff0be',.416),heart=mix(light,'#995630',.279);
      k.tri(head,A,top,coat,M.flat);
      k.tri(top,A,B,coat,M.flat);
      k.tri(top,B,tail,coat,M.flat);
      k.tri(top,tail,fold,ridge,M.flat);
      k.tri(head,top,fold,heart,M.flat);
    }
  }
  function pile(k,x,y,z,S,c,fill=false){
    const s=S*(fill?1.036:.963);
    const rows=[[.227,0],[.314,.211],[.362,.58],[.348,.973],[.271,1.367],[.146,1.47],[.153,1.582],[.206,1.814],[.171,1.795],[.128,1.672],[0,1.535]];
    if(fill)rows.splice(4,7,[.275,1.219],[.328,1.289],[.327,1.372],[.27,1.341],[.243,1.218],[0,1.181]);
    const p=(j,r,h)=>{
      const t=j*tau/13,l=r*(1+.074*sin(t*5+h*.834)+.044*cos(t*3+z));
      return [x+s*(l*cos(t)+.077*h*sin(y)),y+s*(l*sin(t)+.055*h*cos(x)),z+s*(h+.034*sin(t*3))];
    };
    for(let i=1;i<rows.length;i++)for(let j=0;j<13;j++){
      const [r,b]=rows[i-1],[R,h]=rows[i],tone=i===6?oak:j===3||j===4?mix(c,oak,.35):c;
      if(R)k.quad(p(j,r,b),p(j+1,r,b),p(j+1,R,h),p(j,R,h),tone,M.cloth);
      else k.tri(p(j,r,b),p(j+1,r,b),p(0,0,h),fill?honey:oak,M.soil);
    }
    if(fill){
      const [a,b,H]=p(0,0,1.301);
      const bed=(u,v)=>H-s*1.407*(u*u+v*v);
      // 小麦从袋口微微拱起，留出缝边。过去袋里少量拳头大的灰白圆球很像一袋卵石。
      for(let j=0;j<13;j++){
        const corner=i=>p(i,.25,1.228);
        k.tri([a,b,H],corner(j),corner(j+1),'#bb8246',M.soil);
      }
      for(let j=0;j<53;j++){
        const t=2.39996*j,r=.219*Math.sqrt((j+.132)/53);
        const u=cos(t)*r,v=sin(t)*r,l=.029+.017*sample(j,17);
        husk(k,a+s*u,b+s*v,bed(u,v)-.009*s,j*5.638,s*l,l*s*.499,
          mix('#c48b47','#ebc983',.147+.843*sample(j,247)));
      }
    }
  }
  function sheaf(k,x,y,z,s,type=0){
    const bunch=k.turn(x,y,z,type*.61);
    for(let j=0;j<11;j++){
      const a=j*2.433+.12*sin(j*2.944),r=.107+.176*sample(j,type+6),h=(1.963+.973*sample(j,4))*s;
      const q=(t,u=0,v=0)=>[s*(cos(a)*r*(t-.298)+u),s*(sin(a)*r*(t-.298)+v),t*h];
      bunch.span(q(0),q(.89),.011*s,'#ad7e3e',M.bark,3);
      for(let n=0;n<4;n++){
        const t=.696+.064*n;
        bunch.tri(q(t),q(t+.036,.061*(n%2?1:-1)),q(t+.128,.019),n%2?wax:honey,M.cloth);
      }
      bunch.tri(q(.934,.041),q(.838,-.027),q(1.152),linen,M.cloth);
    }
    bunch.rod(0,0,.729*s,1.034*s,.093*s,.103*s,rose,M.cloth,7);
  }
  const windAngle=t=>t*.293+.081*sin(t*.74);
  function windSails(m,t,z,x,y,pk,wind){
    const k=frame(m,x+.341,y+4.018,z+22.47),a=windAngle(t),own=m.pick;
    m.pk(pk);
    k.span([0,-2.404,0],[0,.325,0],.218,oak,M.plank,10,.181);
    for(let j=0;j<4;j++){
      const c=cos(a+j*PI*.5),s=sin(a+j*PI*.5);
      const p=(r,d,b=0)=>[c*r-s*d,.182*d+b,(s*r+c*d)*K];
      k.span(p(0,0),p(4.938,0),.112,oak,M.plank,7,.057);
      k.span(p(.684,.094),p(4.849,1.055),.048,nut,M.plank,5,.029);
      for(let i=0;i<11;i++){
        const x=1.104+.338*i,w=.181+.078*i,dy=.091*sin(i*PI/11);
        const q=(r,d,b)=>p(r,d,b+.056*sin((d-.039)*PI+.21)*sin(t*.77+i*.23+j)*(.5+wind));
        const col=i===8?slate:i===9?rose:i%2?linen:'#e0c597';
        k.quad(q(x,.048,dy),q(x+.339,.048,dy+.018),q(x+.339,w+.08,dy+.011),q(x,w,dy),col,M.cloth);
        k.span(p(x,-.132,.117),p(x,w+.114,.117),.023,nut,M.plank,4,.017);
      }
      k.span(p(.35,-.136,.056),p(4.926,-.136,.056),.027,ash,M.plank,4,.023);
    }
    k.ball(0,.183,0,.373,.894,bronze,M.metal,12,6);
    k.ball(0,.41,0,.213,.533,honey,M.metal,11,5);
    m.pk(own);
  }
  // 两轮共享相同的节距，轴心距等于节圆半径之和。只改变旋转角，轴心固定在磨坊后壁。
  // 横轴的截面与齿圈遵循同一高度比例。省略埋在轴帽内的端面。
  function millAxle(k,x,z,v,V,r,R,col,mat,n){
    const edge=(j,b,d)=>[x+d*cos(j*tau/n),b,z+K*d*sin(j*tau/n)];
    for(let j=0;j<n;j++){
      k.quad(edge(j,v,r),edge(j+1,v,r),edge(j+1,V,R),edge(j,V,R),col,mat);
    }
  }
  const millDrive=(()=>{
    const R=hypot(1.498,.646/K)/24;
    const tilt=Math.atan2(-.646/K,1.498);
    const shafts=[[-.526,7.741,15],[.972,7.095,9]];
    // 24° 压力角。短齿的尖端略倒角，齿底收进轮缘。轮距恰为两节圆半径之和。
    function profile(n){
      const r=n*R,pressure=PI/7.5,base=r*cos(pressure);
      const inv=a=>Math.tan(a)-a;
      const half=d=>PI/(2*n)-.0016/r+inv(pressure)-inv(Math.acos(min(1,base/d)));
      const flank=[r-.121,r-.089,r-.046,r,r+.04,r+.083,r+.097];
      const side=flank.map((d,i)=>[half(d)-(i===6?.009/r:0),d]);
      return [...side.map(([a,d])=>[-a,d]),...side.reverse()];
    }
    const teeth={15:profile(15),9:profile(9)};
    const hub=[.341,22.47],rim=.261,track=-2.046;
    // 小轮前的偏心销推拉筛框。销、连杆、套箍和筛框同一时刻共用一对销心。
    function pose(t){
      const spin=windAngle(t),large=tilt+spin,small=tilt+PI+PI/9-spin*15/9;
      const [x,z]=shafts[1],r=.075,l=.905;
      const pin=[x+r*cos(small),-1.998,z+r*K*sin(small)];
      const rod=[.896,pin[1],pin[2]-K*Math.sqrt(l*l-(pin[0]-.896)**2)];
      return {spin,large,small,pin,rod,length:l};
    }
    return {R,tilt,shafts,hub,rim,track,teeth,pose};
  })();
  // 轮圈与齿根共边，牙顶和侧壁都有厚度。每三个齿下有一根榫接的轮辐。
  function millGear(k,x,z,n,a,c){
    const r=n*millDrive.R,profile=millDrive.teeth[n],y=-2.337;
    const at=(theta,d,b=.056)=>[x+d*cos(theta),y+b,z+K*d*sin(theta)];
    const root=r-.121,inner=root-(n===15?.169:.116),width=profile[profile.length-1][0];
    const spoke=n===15?.054:.041;
    for(let j=0;j<n;j++){
      const phi=a+j*tau/n,tint=mix(c,nut,j%2?.273:.084);
      const q=(offset,d,b)=>at(phi+offset,d,b);
      const points=[-PI/n,-width,width,PI/n];
      for(let i=1;i<=3;i++){
        const l=points[i-1],h=points[i];
        k.quad(q(l,inner),q(h,inner),q(h,root),q(l,root),tint);
        k.quad(q(l,inner,-.092),q(l,root,-.092),q(h,root,-.092),q(h,inner,-.092),oak);
        k.quad(q(l,inner),q(l,inner,-.092),q(h,inner,-.092),q(h,inner),nut);
        if(i!==2)k.quad(q(l,root),q(h,root),q(h,root,-.092),q(l,root,-.092),oak);
      }
      const face=profile.map(([angle,d])=>q(angle,d));
      const back=profile.map(([angle,d])=>q(angle,d,-.092));
      for(let v=1,e=face.length;v<e;v++){
        k.quad(face[v-1],face[v],back[v],back[v-1],v===e/2?honey:v<e/2?ash:oak);
        if(v>=e/2)continue;
        const out=v===e/2-1?'#c79356':j%2?'#a67042':'#b37942';
        k.quad(face[v-1],face[e-v],face[e-v-1],face[v],out);
        k.quad(back[v],back[e-v-1],back[e-v],back[v-1],oak);
      }
      if(j%3===0){
        k.strap(q(0,.103,-.016),q(0,inner+.04,-.016),spoke,.057,oak);
        const shoulder=inner-min(.134,.231*r);
        k.quad(q(-.185,inner,.042),q(.185,inner,.042),q(.076,shoulder,.042),q(-.076,shoulder,.042),tint);
        k.ball(...q(0,inner+.049,.071),.021,.051,honey,M.metal,6,3);
      }
    }
    k.ring(x,y+.064,z,inner+.068,.041,iron,M.metal,3*n);
    k.ring(x,y+.066,z,inner+.031,.008,bronze,M.metal,3*n);
    millAxle(k,x,z,y-.132,y+.123,.17,.149,nut,M.plank,12);
    k.ring(x,y+.124,z,.149,0,oak,M.plank,12,true);
    k.ring(x,y+.126,z,.136,.027,bronze,M.metal,12);
  }

  // 两轮等径，带的两根直边取同一对公切线。接缝走直边、半圈、回边和另半圈。
  const millBelt=(()=>{
    const {shafts:[[x,z]],hub:[u,h],track:y,rim:r}=millDrive;
    const a=Math.atan2((h-z)/K,u-x)-PI/2,len=hypot(u-x,(h-z)/K),half=len+PI*r;
    const pt=(x,z,t)=>[x+r*cos(t),y,z+K*r*sin(t)];
    const runs=[[pt(x,z,a),pt(u,h,a)],[pt(u,h,a+PI),pt(x,z,a+PI)]];
    function along(s){
      s=(s%(2*half)+2*half)%(2*half);
      const back=s>=half; if(back)s-=half;
      if(s<len)return at(...runs[+back],s/len);
      const angle=a+(s-len)/r;
      return back?pt(x,z,angle+PI):pt(u,h,angle);
    }
    return {runs,half,along};
  })();
  function millSupports(k){
    const {shafts,hub:[u,h],track:y,rim:r}=millDrive;
    const {runs,half,along}=millBelt;
    // 一直延伸到屋外风帆的水平轴。在房梁处给皮带各加一道收口。
    millAxle(k,u,h,y-.098,1.731,.157,.157,nut,M.plank,10);
    for(const [p,q] of runs){
      k.strap(p,q,.012,.047,'#593932',M.cloth);
      const [x]=at(p,q,(11.7-p[2])/(q[2]-p[2]));
      k.box(x-.098,y-.12,11.644,x+.098,y+.12,11.766,oak);
      k.box(x-.056,y-.081,11.621,x+.056,y+.081,11.651,iron,M.metal);
    }
    for(const [x,z] of [shafts[0],[u,h]]){
      millAxle(k,x,z,y-.092,y+.09,r-.009,r-.009,ash,M.plank,24);
      for(const b of sides){
        millAxle(k,x,z,y+b*.05,y+b*.074,r+.018,r+.018,iron,M.metal,24);
        k.ring(x,y+b*.074,z,r+.018,.031,bronze,M.metal,24);
      }
      k.ring(x,y+.091,z,r-.009,0,oak,M.plank,24,true);
      k.ring(x,y+.093,z,r-.019,.029,'#c19761',M.metal,24);
      k.ring(x,y+.096,z,.136,0,iron,M.metal,14,true);
    }
    for(const b of [0,half]){
      let p=along(b+half-PI*r);
      for(let j=1;j<=12;j++){
        const q=along(b+half-PI*r*(1-j/12));
        k.strap(p,q,.012,.047,'#593932',M.cloth);
        p=q;
      }
    }
    for(const [x,z,n] of shafts){
      k.box(x-.179,-2.733,z-.536,x+.179,-2.497,z+.528,oak);
      k.ring(x,-2.495,z,.166,0,iron,M.metal,12,true);
      for(const b of sides)k.ball(x,-2.487,z+b*.426,.031,.075,bronze,M.metal,6,3);
      millAxle(k,x,z,-2.61,n===15?y:-2.139,.107,.107,iron,M.metal,10);
    }
    for(const x of [-.072,.724]){
      for(const z of [4.536,5.257]){
        k.box(x-.053,-2.723,z-.061,x+.053,-2.264,z+.055,oak);
        k.box(x-.057,-2.344,z-.066,x+.057,-2.276,z+.061,iron,M.metal);
      }
      k.rod(x,-2.311,4.587,5.214,.025,.025,'#94775b',M.metal,7);
    }
    // 接粉碗的圈足、折沿和内壁，圈足落在台板上。
    const teal='#607e7a',x=.312,l=-2.023,c='#e2cfa7';
    const rim=thrown(k,x,l,3.362,1,[[.188,0],[.201,.068,nut],[.196,.111,teal],
      [.278,.158,teal],[.381,.27,teal],[.432,.382,'#73908a'],[.452,.471,c],
      [.459,.526,teal],[.466,.649,'#76958e'],[.482,.672,c],[.478,.731,c],
      [.438,.743,'#efdaad'],[.422,.689,'#bc986a'],[.405,.543,c],[.302,.303,'#c1a26b'],[0,.23,c]],27);
    for(let i=0;i<27;i+=3){
      const p=(j,r,z)=>rim(j,r+.002,z);
      k.quad(p(i,.459,.526),p(i+.72,.463,.593),p(i,.466,.649),p(i-.72,.463,.593),c,M.plaster);
    }
    thrown(k,x,l,3.362,1,[[.414,.557],[.348,.632,'#d6c6a7',linen,M.soil],
      [.23,.681,'#ecddbd',linen,M.soil],[.109,.744,'#ebddbe',linen,M.soil],[0,.758,'#efe2c8',linen,M.soil]],21,.5);
    for(let i=0;i<9;i++){
      const j=sample(7,i),w=.009+.006*sample(4,i);
      husk(k,-.283-.34*j,-1.631-.242*sample(i,9),3.362+K*w*.253,4*j,.029,w,i%2?honey:linen);
    }
  }
  // 每个齿圈只车削一次。齿、铆钉、轮辐和轴帽按同一轴心转动，连杆另算。
  function millRotor(k,x,z,n,theta){
    const m=k.m,make=piece=>millGear(frame(piece),0,0,n,0,n===15?ash:bronze);
    const [u,v,h]=k.p(x,0,z),c=cos(theta),s=sin(theta);
    PP.g3.detail(m,'farm:wheel:'+n,make,m.pick,0,(p,q,P,N)=>{
      for(let i=0;i<P.length;i+=3){
        const dx=P[i],dz=P[i+2]/K;
        p[i]=u+m.ox+c*dx-s*dz;
        p[i+1]=v+m.oy+P[i+1];
        p[i+2]=h+m.oz+K*(s*dx+c*dz);
        q[i]=c*N[i]-s*N[i+2];q[i+1]=N[i+1];q[i+2]=s*N[i]+c*N[i+2];
      }
    });
  }
  function millSifter(k,t,o){
    const {pose,shafts,track:y,rim:r}=millDrive,{spin,large,small,pin,rod}=pose(t);
    for(const [x,z,n] of shafts){
      millRotor(k,x,z,n,n===15?large:small);
      if(n===15){
        k.ring(x,y+.098,z,.092,0,honey,M.metal,7,true);
        k.strap([x,y+.111,z],[x+.159*cos(large),y+.111,z+K*.159*sin(large)],.019,.014,nut);
      }else{
        millAxle(k,x,z,-2.221,-2.112,.147,.147,bronze,M.metal,14);
        k.ring(x,-2.111,z,.148,0,iron,M.metal,14,true);
      }
    }
    // 带身留在静态网格。铜扣沿带身走，速度与轮缘线速一致。
    const {half,along}=millBelt;
    for(let j=0;j<6;j++){
      const [x,v,z]=along(r*spin+j*half/3);
      if(z>11.75)continue;
      k.ball(x,v+.045,z,.024,.058,honey,M.metal,6,3);
    }
    k.strap(pin,rod,.036,.034,oak);
    k.strap([.683,rod[1],rod[2]],rod,.039,.034,iron,M.metal);
    for(const [x,v,z] of [pin,rod]){
      millAxle(k,x,z,-2.133,v+.042,.033,.033,bronze,M.metal,8);
      millAxle(k,x,z,v-.048,v+.044,.069,.069,nut,M.plank,9);
      k.ring(x,v+.046,z,.069,.027,honey,M.metal,9);
      k.ring(x,v+.048,z,.044,0,iron,M.metal,7,true);
    }
    const z=rod[2];
    for(const x of [-.072,.724]){
      k.rod(x,-2.311,z-.084,z+.086,.05,.05,bronze,M.metal,8);
      k.box(x-.036,-2.289,z-.094,x+.036,-1.721,z+.119,oak);
    }
    for(const v of [-2.263,-1.75]){
      k.box(-.068,v-.033,z-.095,.724,v+.033,z+.122,v<-2?nut:ash);
      for(const u of [-.042,.687]){
        k.box(u-.031,v-.041,z-.098,u+.031,v+.04,z+.129,iron,M.metal);
        k.ball(u,v+.047,z+.006,.017,.041,honey,M.metal,6,3);
      }
    }
    for(let i=1;i<14;i++){
      const x=-.062+.056*i;
      k.mat(x-.007,x+.007,-2.256,-1.753,z-.083,'#c39968',M.cloth);
    }
    for(let i=1;i<9;i++){
      const v=-2.264+.057*i;
      k.mat(-.068,.726,v-.007,v+.007,z-.079,'#ad865c',M.cloth);
    }
    // 只有玩家实际推磨时才落粉。取消和结算仍由原有的麦粉配方负责。
    const f=o.work?.verb==='grind'&&o.work.pk===7103?o.progress:0;
    if(f>.215&&f<.987)for(let j=0;j<21;j++){
      const a=(f-.215)*3.42+j/21-.91; if(a<0||a>2)continue;
      const b=a-floor(a),x=.316+.247*sin(j*4.41),v=-2.022+.142*cos(j*1.798);
      const h=z-.088-(z-4.036)*b*b;
      k.tri([x-.009,v,h],[x+.008,v,h],[x,v+.01,h-.039],j%2?linen:'#f1e5c8',M.flat);
    }
  }
  // 半开的翼廊。下面通铺旧木和碎石脚，瓦垄搭在同一层防雨板上，避免从缝隙漏天。
  function shed(k,l,r,d,top,slope,c,mat){
    const z=y=>top-y*slope;
    k.quad([l,-.061,z(-.061)-.097],[r,-.061,z(-.061)-.097],[r,d,z(d)-.097],[l,d,z(d)-.097],oak,M.plank);
    const n=ceil(d/.514);
    for(let i=0;i<n;i++){
      const y=d*i/n,Y=d*(i+1)/n;
      k.quad([l,y,z(y)],[r,y,z(y)],[r,Y,z(Y)+.108],[l,Y,z(Y)+.108],mix(c,coal,i%2?.051:.021),mat);
      k.board(l,r,Y,z(Y)-.096,z(Y)+.112,mat===M.snow?mist:ash,M.plank);
    }
    for(const a of [l+.069,r-.066]){
      k.span([a,-.071,z(-.071)-.099],[a,d,z(d)-.093],.103,nut);
    }
    k.span([l,d,z(d)-.179],[r,d,z(d)-.179],.097,oak);
    const count=ceil((r-l)/.788);
    for(let i=0;i<=count;i++){
      const u=l+(r-l)*i/count;
      k.span([u,.032,top-.236],[u,d,z(d)-.212],.069,nut,M.plank,4);
    }
    for(let i=0;i<6;i++)for(let j=0;j<3;j++){
      const v=.033+.67*j,a=(r-l-.758)/6,x=l+.381+i*a;
      const tint=mix('#857969','#aa9477',sample(i,j));
      k.box(x,v,-.79,x+a-.005,v+.662,.029+.027*sample(i+j+5,2),tint,M.stone);
    }
  }
  // 窗边能低头看见器皿内侧。半圈有一道缓缓抬起的口沿，器足与桌面保持水平。
  // 在水平/垂直等比后求法线，横向连续，纵向保留手捏折边和釉色分界。
  function thrown(k,x,y,z,s,rows,n=24,phase=0){
    const m=k.m,center=k.p(x,y,z);
    const rings=Array.from({length:n},(_,i)=>{
      const a=tau*i/n,b=k.p(x+cos(a),y+sin(a),z);
      return {a,u:b[0]-center[0],v:b[1]-center[1],
        pinch:1+.012*cos(3*a+phase)-.008*sin(5*a-phase),tilt:.006*sin(3*a+phase)+.004*cos(7*a),
        tone:.045*sample(i,phase+8)+.029*(1+cos(4*a+phase))};
    });
    const ring=(r,h)=>rings.map(q=>[center[0]+q.u*s*r*q.pinch,center[1]+q.v*s*r*q.pinch,
      center[2]+(h+q.tilt*min(1,h*2.1)*min(1,r*6))*s]);
    let p=ring(rows[0][0],rows[0][1]);
    for(let j=1;j<rows.length;j++){
      const [R,H]=rows[j-1],[r,h,color,wear=linen,mat=M.plaster]=rows[j],q=ring(r,h);
      const d=hypot(h-H,(R-r)*K),flat=(h-H)/d,up=(R-r)*K/d;
      const ns=rings.map(v=>[v.u*flat,v.v*flat,up]);
      const cs=rings.map(v=>mix(color,wear,v.tone));
      for(let i=0;i<n;i++){
        const a=(i+1)%n;
        if(R)m.triN(p[i],p[a],q[a],ns[i],ns[a],ns[a],cs[i],cs[a],cs[a],mat);
        if(r)m.triN(p[i],q[a],q[i],ns[i],ns[a],ns[i],cs[i],cs[a],cs[i],mat);
      }
      p=q;
    }
    // 纹样沿真实器壁弧面取点，不在陶器外飘一圈平面。
    return (i,r,h)=>{
      const f=((i%n)+n)%n,A=rings[floor(f)],B=rings[(floor(f)+1)%n];
      const edge=(a,b)=>a+(b-a)*(f-floor(f));
      return [x+s*r*edge(cos(A.a)*A.pinch,cos(B.a)*B.pinch),y+s*r*edge(sin(A.a)*A.pinch,sin(B.a)*B.pinch),
        z+s*(h+edge(A.tilt,B.tilt)*min(1,h*2.1)*min(1,r*6))];
    };
  }
  // 粮堆和腐叶土的坡面共用环上的颜色与法线。压暗钵壁附近，中心不留放射形拼缝。
  function raisedBed(k,count,radii,slope,point,tone){
    const axis=k.p(0,0,0);
    const vertex=(a,r,i)=>{
      const p=k.p(...point(a,r)),u=p[0]-axis[0],v=p[1]-axis[1];
      const len=hypot(u*slope,v*slope,K);
      return {p,n:[u*slope/len,v*slope/len,K/len],c:tone(a,r,i)};
    };
    const piece=(a,b,c)=>k.m.triN(a.p,b.p,c.p,a.n,b.n,c.n,a.c,b.c,c.c,M.soil);
    const crown=vertex(0,0,0);
    let prev;
    for(const r of radii){
      const row=Array.from({length:count},(_,i)=>vertex(tau*i/count,r,i));
      for(let i=0;i<count;i++){
        const j=(i+1)%count;
        if(prev){
          piece(prev[i],row[i],row[j]);
          piece(prev[i],row[j],prev[j]);
        }else piece(crown,row[i],row[j]);
      }
      prev=row;
    }
  }
  function branBowl(k){
    const z=3.363,s=1.413;
    const blue='#435965',lip='#87492e',oat='#dfc696';
    const p=thrown(k,0,0,z,s,[
      [.156,0],[.18,.037,'#674534'],[.177,.082,'#8a5e43'],[.28,.157,'#394952'],
      [.355,.259,blue],[.389,.358,'#536c79'],[.399,.461,blue],[.401,.482,'#ac7547'],
      [.403,.507,oat],[.411,.521,'#ae7950'],[.413,.558,lip],[.401,.585,'#bd8154'],
      [.384,.587,'#efdbb4'],[.367,.57,'#bf8355'],[.359,.541,'#d3ad7d'],
      [.36,.521,'#597481'],[.354,.44,'#eee0c3'],[.345,.416,'#ab7753'],
      [.316,.345,'#d6b991'],[.261,.236,'#a97452'],[0,.201,'#8f654a']
    ],32,.61);
    // 釉下小麦。窄窗能看到内沿的短笔触，外壁的麦穗从侧边才看得全。
    for(let j=0;j<32;j++){
      const a=j+.21,ink=j%4===1?'#a96243':'#536a70';
      k.tri(p(a-.28,.354,.453),p(a+.136,.356,.502),p(a+.291,.355,.468),ink,M.flat);
      if(j%4)continue;
      const point=(u,h)=>p(j+u,.391+.01*h,.358+.103*h);
      for(let i=0;i<3;i++)for(const sign of sides){
        const t=.05+i*.247;
        k.quad(point(.015*sign,t),point(.561*sign,t+.081),point(.719*sign,t+.321),
          point(.131*sign,t+.195),i===1?oat:'#cca971',M.flat);
      }
      k.tri(point(-.136,.75),point(.14,.797),point(0,.99),oat,M.flat);
    }
    const fill=(a,r)=>{
      const x=r*cos(a),y=r*sin(a);
      return [s*x,s*y,z+s*(.296+.113*(1-r*r/.097)+.018*cos(7*a)*r+.017*sin(5*a+.1)*r)];
    };
    raisedBed(k,22,[.113,.228,.309],.226/(.097*s),fill,(a,r,i)=>{
      const warmth=.043+.126*sin(a*3+.8)+.167*sample(i,9);
      const flour=mix('#c19459','#edc684',.216+warmth);
      return mix(flour,'#744731',.331*(r/.309)**3);
    });
    // 留一点粗糠，薄片的光面和背脊朝向各异。中间是木勺的位置。
    for(let j=0;j<107;j++){
      const a=j*2.4,r=.286*Math.sqrt((j+.31)/107),[x,y,h]=fill(a,r);
      if(abs(y-.179*x)<.094&&x>-.215)continue;
      const b=tau*sample(j,278),l=.024+.021*sample(j,146),w=l*(.28+.18*sample(j,44));
      husk(k,x,y,h-.002,b,l,w,mix('#d0a165','#efcd8f',sample(j,113)));
    }
  }
  // 量勺由一块木坯削成，拇指处绕两圈线。背面有一块削平的落脚面。
  function branScoop(k,s){
    const shell=(a,u,drop)=>{
      const x=-.046+.142*u*cos(a);
      return [x*s,.088*s*u*sin(a),s*(.469+.193*x-drop)];
    };
    const heel=a=>{
      const q=shell(a,.367,0);
      q[2]=.303*s+.624*q[0];
      return q;
    };
    for(let i=0;i<16;i++){
      const a=i*tau/16,b=(i+1)*tau/16,Q=(r,t,R,T,c)=>k.quad(
        shell(a,r,t),shell(b,r,t),shell(b,R,T),shell(a,R,T),c,M.plank);
      k.tri(heel(b),heel(a),[-.046*s,0,.274296*s],oak,M.plank);
      k.quad(heel(a),heel(b),shell(b,.662,.124),shell(a,.662,.124),oak,M.plank);
      Q(.662,.124,1,.035,i%3?oak:'#8a6040');Q(1,.035,.999,0,'#be8856');
      Q(.999,0,.889,.002,'#edbc7d');Q(.889,.002,.758,.035,'#b88650');
      Q(.758,.035,.49,.051,'#98603c');
      k.tri(shell(a,.49,.051),shell(b,.49,.051),shell(0,0,.052),'#c89960',M.plank);
    }
    const handle=[[.041,.024],[.092,.047],[.14,.034],[.218,.027],[.369,.026],
      [.451,.032],[.462,.034],[.483,.034],[.501,.033],[.54,.037],[.565,.024],[.57,0]];
    const point=([x,r],a)=>[s*x,s*r*cos(a),s*(.407+.624*x+K*r*.939*sin(a))];
    for(let j=1;j<handle.length;j++)for(let i=0;i<10;i++){
      const a=tau*i/10,b=tau*(i+1)/10,P=handle[j-1],Q=handle[j];
      const ink=j===6||j===8?'#6c4938':j===7?'#d9af7a':i===3||i===8?'#a16c46':honey;
      if(Q[1])k.quad(point(P,a),point(P,b),point(Q,b),point(Q,a),ink,M.plank);
      else k.tri(point(P,a),point(P,b),point(Q,b),ink,M.plank);
    }
  }
  // 木勺从桌布上取起，翻过碎叶，原位放回。以柄上的握点为原点，掌心始终跟同一块木头。
  function millScoop(k,L,active){
    const shift=smooth((L-.327)/.346);
    const lift=active?smooth((L-.17)/.158)*(1-smooth((L-.673)/.153)):0;
    const peak=sin(PI*lift),dig=sin(shift*PI);
    const move=(from,to)=>from+(to-from)*lift;
    const grip=[move(.472,.19-.071*dig)+.298*peak,move(.536,.399-.017*dig),
      move(3.4621,4.649+.081*cos(2*PI*shift))+.786*peak];
    const pitch=move(-Math.atan(.624/K),.26+.053*dig),yaw=move(2.897,.818+.83*shift);
    const c=cos(yaw),t=sin(yaw),ca=cos(pitch),ta=sin(pitch),s=.945;
    const tip=p=>{
      const x=p[0]-.42*s,h=p[2]-(.407+.42*.624)*s,d=x*ca-h*ta/K;
      return [grip[0]+c*d-t*p[1],grip[1]+t*d+c*p[1],grip[2]+K*ta*x+ca*h];
    };
    branScoop({
      tri:(a,b,c,t,m)=>k.tri(tip(a),tip(b),tip(c),t,m),
      quad:(a,b,c,d,t,m)=>k.quad(tip(a),tip(b),tip(c),tip(d),t,m)
    },s);
    return grip;
  }
  // 细筛绕左耳的水平销转动。把手、网底与筛框保持相同夹角，收起时把上方让给木勺。
  function seedSieve(k,step,L){
    const close=step===1?smooth((L-.172)/.223):step===2?1-smooth((L-.166)/.156):0;
    const tap=step===1?smooth((L-.394)/.087)*(1-smooth((L-.733)/.082)):0;
    const angle=(1-close)*1.448+tap*(.057+.052*sin(L*8*tau));
    const cx=-.512,Z=4.285,c=cos(angle),s=sin(angle);
    const turn=(x,y,z=0)=>[cx+(x-cx)*c-s*z/K,y,Z+(x-cx)*s*K+z*c];
    const hinge=y=>[cx,y,Z];
    // 铜轴嵌在钵口上，两根短耳把它和筛框接起来。
    k.span(hinge(-.219),hinge(.219),.025,iron,M.metal,9);
    for(const sign of sides){
      const y=.174*sign;
      k.span([cx,y,4.115],hinge(y),.027,bronze,M.metal,7);
      k.ball(...hinge(y),.033,.072,wax,M.metal,7,3);
      k.span(hinge(.092*sign),turn(-.417,.092*sign),.023,bronze,M.metal,6);
      const knob=[.207*sign,.556,4.114];
      k.span([.207*sign,.481,4.079],knob,.043,bronze,M.metal,8);
      k.ball(...knob,.056,.112,nut,M.plank,8,4);
    }
    const rim=(i,r,z)=>turn(r*cos(tau*i/28),r*sin(tau*i/28),z);
    for(let i=0;i<28;i++){
      const side=(r,h,R,H,color,mat)=>k.quad(rim(i,r,h),rim(i+1,r,h),rim(i+1,R,H),rim(i,R,H),color,mat);
      side(.431,-.074,.435,.066,i%3?ash:oak,M.plank);
      side(.435,.066,.438,.094,bronze,M.metal);
      side(.438,.094,.421,.094,honey,M.plank);
      side(.421,.094,.414,-.074,'#864c2e',M.plank);
      side(.414,-.074,.431,-.074,nut,M.plank);
    }
    for(let i=-6;i<=6;i++){
      const x=i*.0619,b=Math.sqrt(.423**2-x*x);
      k.span(turn(x,-b,-.046),turn(x,b,-.046),.0051,linen,M.cloth,3);
      k.span(turn(-b,x,-.052),turn(b,x,-.052),.0048,'#ba9360',M.cloth,3);
    }
    // 浅槽上方绷两条细绳，竖起时叶屑和筛面始终贴在一起。
    for(const x of [-.306,-.226]){
      const b=Math.sqrt(.418**2-x*x);
      k.span(turn(x,-b,.055),turn(x,b,.055),.007,oak,M.plank,4);
    }
    const handle=turn(-.207,.466,.035);
    k.span(turn(-.207,.366,.033),handle,.03,iron,M.metal,7);
    k.span(turn(-.207,.428,.035),turn(-.207,.511,.035),.051,honey,M.plank,9);
    k.ball(...turn(-.207,.509,.035),.053,.097,nut,M.plank,8,3);
    return {handle,turn};
  }
  function seedSample(k,demo,step,L,hold){
    const sieve=seedSieve(k,step,L),spoon=millScoop(k,L,step===2);
    const work=smooth((L-.32)/.382);
    const soil=step<=1?0:step===2?work:1;
    const cover=step===1?smooth((L-.406)/.351):step?1:0;
    // 一层碎叶落在原有麸皮上。沿勺尖的走向露出深色土，最后在同一处试种。

    const surface=(x,y)=>3.951+.123*cover-(.321+.491*cover)*(x*x+y*y);
    if(cover>.001){
      const earth=(a,r)=>{
        const x=r*cos(a),y=r*sin(a);
        return [x,y,surface(x,y)+.014*sin(4*a)*r];
      };
      raisedBed(k,24,[.165,.341,.484],2*(.321+.491*cover),earth,(a,r,i)=>{
        const dark=min(1,max(0,soil*1.6-.31-.301*cos(a)*r/.484));
        const shade=mix('#ae7849','#553c2c',dark);
        const hue=mix(shade,'#b48056',(.121+.072*sin(a*3+.794)+.111*sample(i,19))*r/.484);
        return mix(hue,coal,.335*(r/.484)**3);
      });
    }
    // 筛屉直立时，碎叶沉在靠铰链的浅槽内。放平并轻敲后再散到筛网，依次落下。
    for(let i=0;i<39;i++){
      const t=step<=1?smooth((L-.427-.257*sample(i,63))/.114):1;
      const radius=.357*Math.sqrt((i+.311)/39),x=radius*cos(i*2.39996),y=radius*sin(i*2.39996);
      const a=i*2.731+soil*1.56;
      const color=mix([sage,'#b56332',sand,oak][i%4],i%3?oak:'#ac7441',soil);
      const light=mix(color,'#e9c379',.282);
      const y0=.281*sin(i*4.1),x0=-Math.sqrt(.376**2-y0*y0)+.159*sample(i,19);
      const spread=step>1?1:smooth((L-.337)/.136);
      const u0=x0+(x-x0)*spread,v0=y0+(y-y0)*spread;
      const w=(.049+.027*sample(i,8))*(1-.459*soil)*(1-.56*sin(PI*t))*(.61+.39*spread);
      const at=(u,v,H)=>{
        const X=w*(u*cos(a)-v*sin(a)),Y=w*(u*sin(a)+v*cos(a));
        const ground=surface(x+X,y+Y);
        const zt=-.036+.038*sample(i,73);
        const f=sieve.turn(u0+X,v0+Y,zt+H);
        const level=ground+.005*sin(i*3.986)+H;
        return [f[0]+t*(x+X-f[0]),f[1]+t*(y+Y-f[1]),f[2]+t*(level-f[2])];
      };
      const start=at(-1,0,-.011),end=at(1,.044,.002),back=at(.124,0,.034);
      for(const sign of sides){
        const A=at(-.416,sign*.294,.004),B=at(.226,sign*.345,.016),C=at(.679,sign*.173,.005);
        k.tri(start,A,back,sign>0?color:light,M.soil);
        k.tri(A,back,B,color,M.soil);
        k.tri(back,B,C,color,M.soil);
        k.tri(back,C,end,sign>0?light:color,M.soil);
      }
      if(i%3===0)k.tri(start,at(.18,.04,.041),end,mix(light,wax,.193),M.flat);
    }
    if(!step)return;
    const left=step===3?[-.207,.556,4.114]:sieve.handle;
    const place=smooth((L-.19)/.237),release=smooth((L-.427)/.13);
    const right=step===1?[.207,.556,4.114]:step===2?spoon:
      [.267-.129*place+.142*release,.484-.126*place+.111*release,4.506-.045*place+.106*release];
    if(L<1)demo.grasp={right:k.p(...right),left:k.p(...left),r:hold,l:hold};
    if(step!==3)return;
    if(L>=.164){
      k.ball(right[0]*(1-release),right[1]*(1-release),right[2]*(1-release)+4.089*release+.079*sin(PI*release),.044,.052,honey,M.soil,7,3);
    }
    const green=smooth((L-.574)/.398);
    if(green>.004)wheatBlades(k,0,0,4.078,.834*green,7);
  }
  // 陶盆里刚发芽的冬小麦。种根沉在土下，内圈卷叶竖起，外围老叶弯向窗光。
  function wheatPot(k){
    const x=.83,y=-.164,z=3.363,s=.745;
    thrown(k,x,y,z,s,[
      [.159,0],[.171,.048,'#6e4335'],[.174,.079,'#90503c'],[.192,.093,'#713e30'],
      [.248,.487,'#aa5f41'],[.266,.508,'#914d33'],[.293,.52,'#d07d56'],[.297,.585,'#b36c49'],
      [.292,.611,'#eab980'],[.291,.65,'#b06542'],[.277,.696,'#d58d5c'],[.246,.7,'#e7ac78'],
      [.219,.656,'#9a5c3e'],[.21,.582,'#65402f'],[.17,.14,'#643e30'],[0,.127,'#694032']
    ],22,.927);
    const soil=z+s*.618;
    k.rod(x,y,soil-.129,soil,.162,.166,'#533729',M.soil,22);
    for(let i=0;i<13;i++){
      const a=i*2.4,b=(.073+.069*sample(i,13));
      k.ball(x+b*cos(a),y+b*sin(a),soil-.003,.02,.025,i%2?'#815436':'#926546',M.soil,5,2);
    }
    wheatBlades(k,x,y,soil,1,14);
  }
  function wheatBlades(k,x,y,soil,size,count){
    for(let j=0;j<count;j++){
      const t=(j+.5)/count,angle=2.39996*j+.337,dx=cos(angle),dy=sin(angle),w=.016+sample(j,17)*.013;
      const base=.018+.071*t,reach=.08+t*t*.214,high=(1.253-.605*t)*(.899+.166*sample(j,41));
      const point=(f,side)=>{
        const along=base+reach*f*f,fold=w*(.1+.986*sin(f**.83*PI))*(1-.73*f*f);
        const turn=angle+(.341+sample(j,74))*(f-.42)*(j%2?1:-1);
        const sweep=sin(PI*f)*.058*sin(.65*j);
        return [x+size*(dx*along-dy*sweep-sin(turn)*fold*side),
          y+size*(dy*along+dx*sweep+cos(turn)*fold*side),
          soil+size*(-.042+high*f+.276*sin(PI*f)-.39*t*t*f*f*f-fold*K*.39*abs(side))];
      };
      const tip=j%5===2?'#a49750':'#879659',root='#445339';
      for(let i=0;i<7;i++){
        const u=i/7,v=(i+1)/7,A=point(u,0),B=point(v,0);
        if(i>0&&i<6){
          const a=shift(A,.003),b=shift(B,.003);
          k.quad(a,shift(point(u,-.117),.004),shift(point(v,-.117),.004),b,
            mix('#68773c','#e4d489',.22+.558*v),M.leaf);
        }
        const c=mix(root,tip,.11+.83*u+.056*sample(j,142));
        for(const sign of sides){
          const tint=sign>0?c:mix(c,'#bdbe79',.183);
          if(i===6)k.tri(A,point(u,sign),B,tint,M.leaf);
          else k.quad(A,point(u,sign),point(v,sign),B,tint,M.leaf);
        }
      }
    }
  }
  // 磨坊的东西两间工作区。左边的石磨接入抬高的斗仓，右边的窗台放余糠和育苗陶盆，
  // 余糠台正对东窗，工具挂在手届处。中间给搬袋和转身留出走道。
  function millBay(k,o){
    const seed=k.turn(2.798,-.243,0,PI*.5);
    table(seed,0,0,3.362,1.237,.643);
    seed.box(-1.205,-.609,3.362,1.219,-.56,3.652,'#684937');
    seed.mat(-1.131,1.038,-.542,.619,3.367,'#6e7e74',M.cloth);
    for(let t=0;t<3;t++){
      seed.mat(-1.074+t*.089,-1.038+t*.089,-.538,.471,3.378,t===1?sage:linen,M.cloth);
    }
    branBowl(seed);
    pile(seed,-.909,-.211,3.382,.817,'#ccac74',true);
    wheatPot(seed);
    // 右侧壁橱装刚磨下的麦麸。半开的斜板和不齐的插签只占架子这一边。
    const sideshelf=k.turn(3.47,-2.08,0,PI/2);
    for(const f of [-1,1]){
      sideshelf.box(.436*f-.063,-.175,.11,.436*f+.063,.432,7.636,nut);
      sideshelf.box(.417*f-.079,.385,3.29,.417*f+.073,.498,7.54,oak);
    }
    for(let j=0;j<4;j++){
      const z=.608+j*1.794;
      sideshelf.box(-.505,-.201,z,.507,.472,z+.169,ash);
      if(j===3){
        urn(sideshelf,-.143,.088,z+.174,1.261,'#8a7463',1);
        continue;
      }
      sideshelf.box(-.43,.444,z+.105,.414,.539,z+.684,oak);
      sideshelf.mat(-.403,.395,-.112,.459,z+.58,j===2?'#c49a58':'#b49167',M.soil);
      if(j===0)continue;
      const a=.218-j*.073;
      sideshelf.quad([a-.131,.542,z+.274],[a+.113,.542,z+.295],[a+.132,.560,z+.777],[a-.107,.558,z+.75],linen,M.cloth);
      for(const s of [0,.11])sideshelf.board(a-.081,a+.057,.562,z+.423+s,z+.479+s,'#745545',M.flat);
    }
    sideshelf.box(-.549,-.226,7.411,.563,.541,7.71,'#75563d');
    // 从塔顶往下的传动柱，顶端横梁托住小型斗仓，下方留出插手转磨盘的位置。
    const mill=k.turn(-2.496,-.596);
    for(const s of [-1,1]){
      mill.box(s*.8-.087,-.133,.145,s*.8+.087,.076,11.994,oak);
      mill.strap([s*.8,-.2,7.572],[s*.099,-.19,9.667],.092,.086,nut);
      mill.box(s*.8-.091,-.155,5.716,s*.8+.094,.109,5.932,iron,M.metal);
    }
    mill.box(-.918,-.237,9.645,.889,1.482,10.101,nut);
    mill.box(-.801,.948,9.441,.812,1.193,9.734,ash);
    const mouth=(s,t,f)=>[s*(.169+.587*f),.676+t*(.17+.481*f),6.418+2.683*f];
    for(const f of [0,.394,.839])for(const s of sides){
      const F=f===0?.394:f===.394?.839:1;
      mill.quad(mouth(s,-1,f),mouth(s,1,f),mouth(s,1,F),mouth(s,-1,F),s===1?ash:oak);
      mill.quad(mouth(-1,s,f),mouth(1,s,f),mouth(1,s,F),mouth(-1,s,F),f===.394?'#85583e':'#906045');
      mill.span(mouth(-1,s,f+.007),mouth(1,s,f+.007),.035,iron,M.metal,5);
      mill.span(mouth(s,-1,f+.007),mouth(s,1,f+.007),.038,iron,M.metal,5);
    }
    mill.mat(-.75,.75,.031,1.322,9.074,'#ba9a61',M.soil);
    for(const s of sides){
      mill.span([s*.491,.661,8.307],[s*.656,.659,9.772],.05,iron,M.metal,6);
      mill.span([s*.03,.756,6.438],[s*.035,.899,5.108],.122,ash,M.plank,5,.077);
    }
    // 石磨西边的储粮口。可拿取的磨柄在前方，不让斜撑压手。
    mill.rod(-.06,.651,5.967,6.533,.103,.16,iron,M.metal);
    mill.line(t=>[-.092,.713+t*.411,6.201-1.044*t*t],5,.026,bronze,M.metal,4);
    const rack=k.turn(2.883,1.827);
    barrel(rack,0,0,.146,1.104,false);
    sheaf(rack,0,0,2.159,1.097);
    const floor=k.turn(.27,-1.509);
    // 面粉在出料口下形成短而且不完整的浅弧，来回走动只留下断续边迹。
    for(let i=0;i<39;i++){
      const x=sample(i,45)*2.311-1.362,y=.097+sample(i+17,38)*.684;
      const d=.021+.093*sample(i,53);
      floor.tri([x,y,.174],[x+d,y-.056,.175],[x-.045,y+.032,.174],i%4?'#ba936b':'#d1b78a',M.flat);
    }
  }
  function millOverdoor(k,w,d,z,o){
    // 交货窗和主门分开。棚面只有一扇窗宽，不会擦到风帆扫过的位置。
    const g=k.turn(2.683,d+.123);
    const cover=o.snowy?'#bac9cd':'#556874',rag='#b05c46';
    for(const s of sides){
      g.span([s*.88,-.097,7.986],[s*.884,.853,8.984],.052,nut);
      g.span([s*.87,-.049,10.478],[s*.884,.939,8.859],.062,oak);
      g.span([s*.814,.018,2.912],[s*.814,.63,3.79],.058,oak);
    }
    g.box(-1.013,-.141,3.718,1.008,.709,3.978,'#996842');
    for(let i=0;i<9;i++){
      const x=-1.084+i*.241,c=i===1||i===7?(o.snowy?cover:'#cab18b'):i===2?rag:cover;
      const f=(x,t,b)=>[x,-.074+t*1.163,10.463-t*1.657-.174*sin(t*PI)+b];
      for(let j=0;j<3;j++){
        const t=j/3,r=(j+1)/3;
        g.quad(f(x,t,.033),f(x+.242,t,.031),f(x+.242,r,.025),f(x,r,.037),c,o.snowy?M.snow:M.cloth);
      }
      g.quad(f(x,1,.046),f(x+.242,1,.046),f(x+.242,1,-.314),f(x,1,-.286),c,M.cloth);
      g.tri(f(x,1,-.274),f(x+.241,1,-.311),f(x+.109,1,-.514),c,M.cloth);
    }
    g.span([-1.109,1.017,8.796],[1.113,1.017,8.796],.063,nut);
    // 靠门侧一捆量麦勺和一罐换种的春麦，另一扇窗下的草顺砖缝长。
    urn(g,.462,.373,3.98,.863,'#ae6947');
    sheaf(g,.461,.369,4.537,.575);
    const west=k.turn(-2.666,d+.178);
    west.box(-.939,.029,3.246,.928,.669,3.714,'#956246');
    for(let j=0;j<2;j++){
      const x=j?.751:-.762;
      west.span([x,-.068,2.717],[x,.403,3.303],.051,iron,M.metal,5);
      west.box(x-.05,-.007,3.182,x+.05,.676,3.779,iron,M.metal);
    }
    west.mat(-.884,.884,.047,.616,3.723,o.snowy?'#c7d5d5':'#544033',o.snowy?M.snow:M.soil);
    if(!o.snowy)for(let i=0;i<6;i++)sprig(west,-.756+.291*i,.369,3.691,.511+.331*sample(i,12),i+23,o.season==='autumn');
    for(const u of [-3.56,3.641]){
      const corner=k.turn(u,d+.237);
      if(o.snowy)continue;
      for(let i=0;i<4;i++)sprig(corner,.177*sin(i*4.287),.171+.19*cos(i*2.376),-.053,.821+.321*sample(i,82),i+83,o.season==='autumn');
    }
  }
  function mill(k,o,pk){
    const w=3.817,d=2.928,z=11.829;
    shell(k,{w,d,ceiling:z,lamp:[1.537,-.588,9.464],cover:true});
    threshold(k,w,d,z,'#e4d3b1',oak,1.379,true);
    millOverdoor(k,w,d,z,o);
    // 下层是砌石地窖，偏心磨塔由夹梁坐在上方。入磨坊的门和转臂轴线错开。
    const back=k.turn(0,0,0,PI);
    stonework(back,-w,w,d,.026,4.235,8,'#93826b');
    rubbedWall(back,-w,d-.218,4.185,w,d,z,'#d4c4ac',103,.179,.257,.673,.972,.781);
    for(const s of sides){
      const g=k.turn(0,0,0,-s*PI/2);
      stonework(g,-d,d,w,-.188,3.985,5);
      g.box(-d,w-.184,3.974,d,w,4.491,'#d4ba94',M.plaster);
      g.box(-d,w-.184,8.612,d,w,z,'#d4ba94',M.plaster);
      for(const [a,b] of [[-d,-1.397],[1.405,d]]){
        if(s*a>0)rubbedWall(g,a,w-.183,4.437,b,w,8.637,'#d4ba94',467+s,.29,.635,.546);
        else g.box(a,w-.183,4.437,b,w,8.637,'#d4ba94',M.plaster);
        g.strap([a,w+.082,4.084],[b,w+.084,9.446],.076,.084,oak);
      }
      light(g,.004,w-.059,4.427,2.808,4.18,oak,true,true);
      g.box(-d,w-.207,9.123,d,w+.177,9.67,nut);
      g.box(-d-.211,w-.017,z-.311,d+.211,w+.538,z+.097,nut);
      g.box(-d-.116,w+.087,z-.436,d+.116,w+.511,z-.299,ash);
      for(let j=-2;j<=2;j++){
        g.strap([j*1.036,w+.05,9.171],[j*1.036,w+.492,z-.144],.121,.059,ash);
      }
    }
    // 两坡瓦檐和相对低矮的挑粮棚。
    ridge(k.turn(0,0,z+.35,PI/2),d+.607,w+.579,0,4.846,'#a65d43',o,0,.377,.313);
    verges(k.turn(0,0,0,PI/2),d,w,z+.144,4.416,0,'#d6b486',oak);
    const x=.341,y=-.169;
    const f=k.turn(x,y);
    const radial=(i,r,h)=>[r*sin(i*tau/16),r*cos(i*tau/16),h];
    const mast=(h,H,a,b,c,mt=M.plank)=>{
      f.rod(0,0,h,H,a,b,c,mt,16,false);
    };
    mast(12.79,17.27,2.833,2.306,'#c7a77b',M.plaster);
    mast(17.21,17.784,2.361,2.718,nut);
    mast(17.777,18.005,2.723,2.724,ash);
    mast(18.004,23.613,2.418,2.137,'#dfc69b',M.plaster);
    for(let i=0;i<16;i++){
      f.span(radial(i,2.465,17.839),radial(i,2.176,23.891),.072,oak,M.plank,5);
      f.span(radial(i,2.453,15.278),radial(i,2.729,17.932),.081,nut);
      // 外挑木廊底要收进墙芯，上部木架才有受力点。
      f.quad(radial(i,2.314,17.93),radial(i+1,2.314,17.93),radial(i+1,2.725,17.93),radial(i,2.725,17.93),ash);
      f.span(radial(i,2.864,18.014),radial(i,2.343,18.013),.074,nut);
      f.span(radial(i,2.729,18.062),radial(i,2.731,19.75),.048,nut);
      f.span(radial(i,2.731,19.65),radial(i+1,2.731,19.65),.05,oak);
      f.span(radial(i,2.707,18.653),radial(i+1,2.707,18.653),.031,ash);
      if(i%2===0)f.span(radial(i,2.425,18.164),radial(i+1,2.201,23.55),.054,oak);
      if(i%4===1){
        const g=f.turn(...radial(i+.5,2.298,0),-(i+.5)*tau/16);
        g.board(-.354,.354,.024,20.541,22.818,slate,M.metal);
        for(const t of sides)g.box(.384*t-.029,-.082,20.39,.384*t+.034,.101,22.938,nut);
        for(let j=0;j<4;j++)g.box(-.364,.027,20.433+j*.656,.364,.093,20.592+j*.656,ash);
      }
    }
    const tile=o.snowy?'#dbe4e4':'#86504a',mt=o.snowy?M.snow:M.tile;
    mast(23.354,23.948,2.261,2.713,nut);
    for(let i=0;i<7;i++){
      const r=t=>2.712-2.428*Math.pow(t,.763),h=t=>23.901+t*6.952;
      const a=i/7,b=(i+1)/7;
      mast(h(a),h(b)+.057,r(a)+.083,r(b),mix(tile,nut,.116*sample(i,7)),mt);
      for(let j=0;j<8;j++)f.span(radial(j*2,r(a)+.071,h(a)),radial(j*2,r(b)+.073,h(b)),.044,bronze,M.metal,5);
    }
    f.rod(0,0,30.628,30.924,.427,.223,nut,M.plank,16);
    f.rod(0,0,30.729,33.186,.073,.039,bronze,M.metal,8);
    f.ball(0,0,30.844,.208,.483,honey,M.metal);
    f.tri([0,0,32.835],[1.473,.23,32.041],[.031,.124,31.387],rose,M.cloth);
    f.ring(0,2.22,22.47,.549,.121,nut,M.plank,19);
    // 内侧的面筛、石磨和实际出料口在同一面墙。支承梁刻有量斗的刻度。
    // 两片石盘、磨眼和摇柄归同一操作点绘制，避免双层石壁交叠。
    k.m.pk(7103);
    k.rod(-2.45,.4,.094,.192,.769,.813,'#837565',M.rock,24);
    // 在室内盯着齿隙或接粉碗时，目标同样是磨粉工位，不能穿过齿轮误选试种盆。
    k.m.pk(PP.DEST.PK.millDrive);
    table(k,.082,-2.028,3.362,1.963,.516,1);
    const wall=k.turn(0,-d+.251);
    k.box(-1.866,-2.718,4.202,1.857,-2.698,10.442,'#cebc9f',M.plaster);
    k.box(-1.91,-2.723,4.091,1.909,-2.635,4.237,oak);
    for(const s of sides){
      post(wall,s*1.981,.137,.142,11.388,.117,oak,false);
      wall.strap([s*1.892,.121,8.639],[s*.933,.121,10.381],.085,.102,nut);
      wall.strap([s*3.593,.08,4.002],[s*2.331,.08,9.147],.102,.089,oak);
      sheaf(k,s*1.607,-2.122,3.38,.841,s);
      pile(k,s===1?1.262:-1.176,-2.116,3.381,s===1?.726:.926,s===1?linen:sand,s>0);
    }
    wall.box(-2.411,-.057,10.336,2.391,.239,10.828,oak);
    wall.box(-1.927,-.082,4.896,1.911,.128,5.235,nut);
    millSupports(k);
    k.m.pk(pk);
    pile(k,-2.725,-1.815,.172,1.694,'#b48b5c',true);
    millBay(k,o);
    garland(k,-w,d+.241,10.951,2.963,-.381,17,o);
    for(const s of sides){
      lantern(k,s*1.714,d+.398,7.747,.547,8.928);
      k.span([s*1.714,d+.424,8.94],[s*1.714,d-.057,8.94],.059,iron,M.metal);
    }
    const awning=k.turn(3.79,-.538,0,-PI/2);
    for(const a of sides){
      post(awning,2.058*a,2.207,.009,8.884,.132);
      bracket(awning,2.024*a,2.174,8.536,-a*.797,2.165);
      awning.span([a*2.061,2.201,8.766],[a*2.061,-.082,11.294],.108,oak);
    }
    awning.box(-2.23,2.037,8.583,2.229,2.31,8.923,nut);
    shed(awning,-2.531,2.511,2.526,11.562,1.064,o.snowy?mist:'#824f43',mt);
    pile(awning,-1.334,.822,.03,1.653,linen);barrel(awning,-.163,.911,.027,1.248);
    pile(awning,.987,.936,.03,1.494,sand,true);
  }
  function sprayHead(k,x,y,z,s=1){
    const g=k.turn(x,y,z);
    // 卷口沿压出壶肩，木握把两端铆在侧面。旧壶上横提梁与颈口悬着一条空缝。
    const dye='#607c72',rim='#47645f',metal='#546561';
    spin(g,0,0,0,s,[[.216,0],[.271,.077],[.277,.156],[.262,.848],[.238,.935],
      [.149,.998],[.146,1.097],[.174,1.11,rim],[.175,1.168],[.134,1.177,linen],
      [.117,1.061,rim],[0,.919,'#3b514e']],dye,M.metal,18);
    for(const t of [.181,.824])g.rod(0,0,t*s,(t+.032)*s,(t<.25?.283:.269)*s,(t<.25?.282:.27)*s,rim,M.metal,18,false);
    const grip=t=>[s*(.249+.194*sin(PI*t)+.058*sin(t*2*PI)),0,s*(.521+.327*cos(PI*t))];
    g.line(grip,8,.034*s,'#77644f',M.metal,6);
    for(const t of [0,1])g.ball(...grip(t),.046*s,.096*s,rim,M.metal,6,3);
    g.span([-.176*s,0,.242*s],[-.757*s,0,1.078*s],.07*s,dye,M.metal,9,.046*s);
    const mid=[-.736*s,0,1.052*s],end=[-.821*s,0,1.158*s];
    g.span(mid,end,.053*s,rim,M.metal,10,.113*s);
    g.span(end,[-.843*s,0,1.186*s],.116*s,metal,M.metal,10,.114*s);
    const face=(a,r)=>[s*(-.843+.458*r*sin(a)),s*r*cos(a),s*(1.186+.887*K*r*sin(a))];
    for(let i=0;i<10;i++)g.tri(face(0,0),face(i*tau/10,.114),face((i+1)*tau/10,.114),'#6c8078',M.metal);
    const bail=t=>[s*.256*cos(t*PI),0,s*(.887+.567*sin(PI*t))];
    g.line(bail,12,.023*s,metal,M.metal,5);
    for(const t of [0,1])g.ball(...bail(t),.042*s,.108*s,rim,M.metal,6,3);
    g.line(t=>bail(.346+.308*t),5,.041*s,ash,M.plank,6);
  }
  function planter(k,x,y,h,w,seed,o,nursery=false){
    const g=k.turn(x,y,h);
    g.box(-w,-.241,0,w,.241,.648,ash);
    g.box(-w-.066,-.284,.484,w+.063,.279,.698,oak);
    g.box(-w+.047,-.204,.681,w-.052,.206,.732,o.snowy?mist:coal,o.snowy?M.snow:M.soil);
    for(const s of sides){
      g.box(s*w*.726-.047,-.242,-.104,s*w*.726+.047,.312,.706,iron,M.metal);
      g.strap([s*w*.811,-.097,-.791],[s*w*.728,.222,.114],.048,.058,nut);
    }
    for(let i=0,n=Math.ceil(w*2.711);i<n;i++){
      const q=(i+.5)/n,u=w*(q*2-1);
      if(o.snowy)g.ball(u,0,.694,.224,.198,'#d9dfe1',M.snow);
      else if(nursery)rootedLeaves(g,u,.088,.693,.722+.351*sample(i,seed),i+seed,'window',o.season);
      else sprig(g,u,.011,.697,.744+.463*sample(i,seed),i+seed);
    }
  }
  // 羊皮纸上的木刻压色图。观察轮换作物时从上向下看根和叶，果园则直读接穗切口。
  function engraving(k,graft){
    const at=(x,y,z=0)=>[x,z,y*K];
    const ink=(a,b,r,c=oak,z=.004)=>{
      const [x,y]=a,dx=b[0]-x,dy=b[1]-y,d=hypot(dx,dy);
      if(!d)return;
      const p=(t,s)=>at(x+dx*t+r*dy*s/d,y+dy*t-r*dx*s/d,z);
      k.quad(p(0,-1),p(0,1),p(1,.74),p(1,-.74),c,M.cloth);
    };
    const petal=(x,y,t,r,c)=>{
      const p=(u,v,z)=>at(x+r*(u*cos(t)-v*sin(t)),y+r*(u*sin(t)+v*cos(t)),z);
      for(const a of sides){
        k.quad(p(0,0,.006),p(.274,.229*a,.008),p(.561,.176*a,.01),p(.507,0,.02),a===1?c:leaf,M.cloth);
        k.quad(p(.507,0,.02),p(.561,.176*a,.01),p(.771,.132*a,.013),p(1,.022,.016),a===1?c:leaf,M.cloth);
      }
    };
    if(graft){
      // 两张相邻示意，绑带和芽眼的位置相应朝上。
      for(const s of sides){
        const x=.433*s;
        ink([x,-.416],[x,.067],.059,oak);
        ink([x-.012,-.224],[x+.153,-.057],.035,ash);
        ink([x-.019,.068],[x+.034,-.049],.018,linen,.012);
        const t=s>0?0:.164;
        ink([x+.021,t],[x-.039,t+.295],.028,ash,.018);
        petal(x+.014,t+.102,.819,.246,sage);
        petal(x-.014,t+.149,2.428,.237,willow);
        if(s>0){
          for(let j=0;j<4;j++)ink([x-.078,j*.042-.093],[x+.072,j*.042-.103],.02,j%2?linen:honey,.023);
          petal(x-.051,.235,1.31,.205,'#708452');
        }
      }
    }else{
      for(const r of [.638,.692])k.ring(0,.002,0,r,r<.653?.016:.009,ash,M.cloth,32);
      ink([0,-.106],[-.089,.321],.027,leaf);
      for(const [a,h,v,t,d] of [[2.673,.016,-.029,.493,leaf],[.441,.043,-.009,.481,willow],[.999,.18,-.036,.422,sage],[2.024,.241,-.063,.333,willow]])petal(v,h,a,t,d);
      k.tri(at(-.139,-.103,.012),at(.13,-.079,.012),at(.036,-.56,.012),'#a95337',M.cloth);
      k.quad(at(-.135,-.109,.013),at(-.097,-.023,.013),at(.078,-.019,.013),at(.133,-.093,.013),clay,M.cloth);
      for(const x of sides){
        ink([x*.542,-.139],[x*.216,-.139],.014,ash);
        for(let i=0;i<3;i++){
          const y=-.196-.099*i;
          ink([x*(.091-.023*i),y],[x*(.223-.039*i),y-.087],.008,ash);
        }
      }
    }
  }
  // 豆科的对生幼叶、甘蓝的圆叶和根菜的裂叶。用同一张叶片的叶面与叶背呈现叶脉转折。
  function plantStart(k,x,y,z,s,crop,age,seed){
    const root=/carrot|radish|beet|turnip/.test(crop),round=/cabbage|lettuce|pumpkin|melon/.test(crop);
    const ec=root?'#6b8844':round?'#689176':'#598057',n=2+min(4,age+1);
    const stem=[x+.034*s*sin(seed),y+.033*s*cos(seed),z+s*(.277+.083*age)];
    k.span([x,y,z],stem,.021*s,root?'#a8905d':'#7f964f',M.bark,4,.014*s);
    for(let j=0;j<n;j++){
      const a=seed+j*2.422,span=s*(.233+.138*sample(j,seed)),height=s*(.451+.481*sample(seed,j));
      const r=cos(a),b=sin(a),length=age>1?1:.837;
      const pt=(u,v)=>{
        const d=span*u*length;
        const w=s*v*(root?.061:round?.128:.095)*sin(u*PI);
        return [stem[0]+r*d-w*b,stem[1]+b*d+w*r,
          stem[2]+height*(.337*u+sin(u*PI*.796)*.407)-abs(w)*.646];
      };
      const c=mix(ec,j<2?'#3c6040':'#95af54',.272+.303*sample(j+67,seed));
      for(const sign of sides){
        const p=pt(.324,sign),q=pt(.738,sign);
        const dark=sign>0?c:mix(c,'#b6c579',.246);
        k.tri(stem,p,pt(.322,0),dark,M.leaf);
        k.quad(pt(.322,0),p,q,pt(.74,0),dark,M.leaf);
        k.tri(pt(.74,0),q,pt(1,0),dark,M.leaf);
        if(root&&age>1){
          k.tri(p,pt(.273,2.568*sign),pt(.511,0),c,M.leaf);
          k.tri(q,pt(.696,2.251*sign),pt(.63,0),c,M.leaf);
        }
      }
      if(s>.67){
        const v=pt(.641,0);
        k.tri(shift(stem,.011),shift(pt(.306,.106),.023),shift(v,.017),'#b3c678',M.leaf);
      }
    }
  }
  function seedPouch(k,x,y,z,h,j,t){
    // 折角、线扣、种粒的形状沿用柜内对应批次的笔色。袋身有厚度，背面留纸褶。
    const f=k.turn(x,y,z,t),c=[rose,sage,slate,'#925e49'][j%4],w=.143;
    f.box(-w,-.061,0,w,.059,h,linen,M.cloth);
    f.quad([-w,.064,h],[w,.064,h],[w-.053,.073,h-.163],[-w+.046,.078,h-.227],'#ba9565',M.cloth);
    f.span([-w,.07,h-.136],[w,.074,h-.155],.012,oak,M.cloth,4);
    f.ring(.017,.081,h-.169,.028,.008,c,M.plaster,8,true);
    f.tri([-.056,.066,.208],[.068,.066,.238],[.017,.066,.526],c,M.cloth);
    f.quad([-.112,.068,.401],[.018,.068,.444],[.097,.068,.556],[.017,.068,.514],leaf,M.cloth);
  }
  function seedBank(k){
    // 较大的豆种入粗陶炻罐，小粒带翅的菜籽置蜡纸袋。伸出的底抽屉里还有分拣瓷片。
    const colors=['#946349','#5e7976','#88654d'];
    for(const [j,x]of [-1.693,-1.061,-.451].entries()){
      const scale=[.879,1.118,.794][j];
      const vessel=k.turn(x,-.019,3.219,-.158+j*.162);
      const ware=colors[j];
      spin(vessel,0,0,0,scale,[[.188,0],[.247,.117],[.289,.701],[.264,.817,ware],
        [.179,1.042],[.207,1.137,'#b58d62'],[.212,1.208],[.176,1.236,linen],[.141,1.082,nut],[0,1.059,nut]],ware,M.plaster,16);
      vessel.rod(0,0,1.09*scale,1.35*scale,.13*scale,.164*scale,'#99744c',M.plank,13);
      vessel.rod(0,0,1.346*scale,1.378*scale,.166*scale,.151*scale,'#b08c5e',M.plank,13);
      const tie=2+(j===1?1:0);
      for(let n=0;n<tie;n++){
        const z=1.068+.036*n;
        vessel.rod(0,0,z*scale,(z+.024)*scale,(.198+n*.007)*scale,(.203+n*.007)*scale,
          n?'#b79b75':'#947452',M.cloth,12,false);
      }
      const tone=[willow,'#ab6c53',slate][j];
      // 双线穿过标签孔，纸边略翘。记号沿用袋里的种子色，不另加一圈金边。
      for(const s of sides)vessel.span([.064*s,.19*scale,1.095*scale],[.042,.313*scale,.746*scale],
        .007,'#ae926e',M.cloth,4);
      const tag=(u,t)=>[.041+.104*u+.026*t*(j-1),scale*(.303+.016*t+.013*u*u),scale*(.803-.435*t-.036*u)];
      for(const s of sides)vessel.quad(tag(0,0),tag(s,0),tag(s,1),tag(0,1),s===1?linen:'#e0cdae',M.cloth);
      vessel.ring(.043,.322*scale,.748*scale,.013,.005,nut,M.cloth,6,true);
      vessel.ring(.039,.329*scale,.581*scale,.044,.009,tone,M.cloth,9,true);
    }
    const tray=k.turn(1.268,.044,3.211);
    tray.box(-.693,-.297,.011,.637,.274,.136,'#714d38');
    for(const side of sides)tray.box(-.691,.284*side-.035,.066,.643,.284*side+.035,.37,oak);
    for(const v of [-.651,-.277,.171,.599])tray.box(v-.044,-.263,.011,v+.046,.273,.477,ash);
    for(let j=0;j<3;j++)for(let i=0;i<(j===1?1:2);i++){
      const x=[-.451,-.047,.383][j];
      seedPouch(tray,x,-.117+i*.242,.123,1.026-.231*i+.078*sample(i,j+25),j*2+i,-.066+.248*sample(i,j));
    }
    const chart=k.turn(-1.178,-.383,6.319);
    chart.board(-.802,.792,.014,-1.858,1.967,'#deca9d',M.cloth);
    for(const z of [-1.868,1.967])chart.span([-.886,.041,z],[.875,.04,z],.041,ash,M.plank,7);
    for(const s of sides)chart.span([s*.642,.048,1.976],[s*.24,-.032,2.226],.011,nut,M.cloth,4);
    engraving(chart.turn(0,.024),false);
    const scoop=k.turn(.221,.064,3.214,.257);
    urn(scoop,0,0,0,.923,clay,2);
    for(let j=0;j<13;j++){
      const a=j*2.399,r=.216*Math.sqrt(j/13);
      scoop.ball(r*cos(a),r*sin(a),.194+.039*sample(12,j),.043,.092,j%3?linen:'#ac784b',M.plaster,6,3);
    }
    scoop.span([.023,.027,.221],[.473,.137,.776],.019,oak,M.plank,5,.034);
  }
  // 六格逐一对应户外菜畦。桌子转了九十度，靠门的两格是第一、二畦，奇数在过道一侧。
  const nurseryCell=i=>[-.433-floor(i/2)*.537,i%2?-.214:.211];
  // 洗根槽的上游隔出一个温床，玻璃盖向墙侧支起，面向人行道取苗。
  function nurseryBox(g){
    const A=-1.846,B=-.097;
    g.box(A,-.483,2.726,B,.486,3.703,'#75543c',M.plank);
    for(const y of sides){
      g.box(A-.03,.49*y-.049,3.684,B+.04,.49*y+.049,4.126,'#87613e',M.plank);
      g.box(A-.065,.491*y-.056,4.088,B+.079,.491*y+.056,4.187,'#ad8150',M.plank);
    }
    for(const x of [A,B])g.box(x-.039,-.477,3.694,x+.044,.487,4.176,oak);
    for(let i=0;i<6;i++){
      const [x,y]=nurseryCell(i);
      g.box(x-.256,y-.199,3.692,x+.257,y+.203,4.112,'#59402e',M.soil);
      for(let j=0;j<12;j++){
        const u=x+.454*(sample(21+i,j)-.5),v=y+.321*(sample(j+19,i)-.5);
        g.tri([u-.044,v,4.108],[u+.036,v-.039,4.111],[u+.017,v+.053,4.143],j%2?'#775847':'#4b3427',M.soil);
      }
      const stake=g.turn(x-.189,y-.129,4.041,i*.078-.191);
      stake.box(-.013,-.011,0,.012,.013,.669,ash);
      stake.box(-.061,-.017,.453,.057,.019,.711,linen);
      stake.ring(0,.022,.578,.033,.016,i%3===1?rose:sage,M.cloth,7,true);
    }
    const lip=(x,l)=>[x,-.51+.401*l,4.223+2.03*l];
    for(const x of [A,B]){
      g.span(lip(x,0),lip(x,1),.048,oak,M.plank,6);
      g.span(lip(x,.697),[x,.467,4.123],.022,bronze,M.metal,6);
      g.ball(...lip(x,.697),.034,.081,honey,M.metal,7);
      g.span(lip(x,0),[x,-.494,4.066],.048,iron,M.metal,6);
    }
    for(const l of [0,1])g.span(lip(A,l),lip(B,l),.042,nut,M.plank,7);
    for(let i=0;i<3;i++){
      const a=A+(B-A)*i/3,b=A+(B-A)*(i+1)/3;
      g.quad(lip(a,0),lip(b,0),lip(b,1),lip(a,1),'#a5bab2',M.glass);
      if(i)g.span(lip(a,0),lip(a,1),.026,pine,M.plank,5);
    }
    g.span([-.992,-.113,6.188],[-.992,-.028,6.347],.022,iron,M.metal,6);
    g.span([-1.088,-.029,6.343],[-.897,-.029,6.343],.026,bronze,M.metal,6);
  }
  // 园丁的长屋。西窗换土，北面用作种子库，东侧是一只连着落水管的洗根池。
  // 整间屋子不在门后立展示牌。温床、水迹和架上的香草把人引到能操作的地方。
  // 暖床花房的忍冬、育苗盆和晾种带。梢端按等比长度弯垂，叶柄接在同一个茎节上。
  // 叶缘在彩色、阴影、拾取使用同一笔触。短叶和室内干枝不跟着室外大树一起摆。
  function nurseryLeaf(k,base,a,r,h,lift,c,seed,style=10,wind=.127){
    const m=k.m,cs=cos(a),sn=sin(a),origin=k.p(0,0,0),roll=sample(seed,17)-.5;
    const width=hypot(r,h/K)*(.451+.135*sample(301,seed)),bend=width*(sample(seed,772)-.5)*.607;
    const edge=(t,side)=>{
      const d=r*t,s=width*side+bend*t*t;
      const z=h*t+lift*4*t*(1-t)+s*K*(roll-.323*side);
      const q=k.p(base[0]+d*cs-s*sn,base[1]+d*sn+s*cs,base[2]+z);
      const slope=(h+lift*(4-8*t))/K,v=roll-.563*side;
      const len=hypot(r,slope)||1,x=slope/len;
      const n=k.p(-x*cs+v*sn,-x*sn-v*cs,r/len+.23);
      const tone=mix(c,'#a8ad70',.037+.154*t+.061*side);
      return {q,n:n.map((x,i)=>x-origin[i]),tone,uv:[side,t,wind*t]};
    };
    const tri=(a,b,c)=>m.triN(a.q,b.q,c.q,a.n,b.n,c.n,a.tone,b.tone,c.tone,M.leaf)
      .crownUV(style,a.uv,b.uv,c.uv);
    const p=edge(0,0),t=edge(1,0);
    for(const s of sides){
      const a=edge(.175,s),b=edge(.815,s);
      tri(p,a,b);tri(p,b,t);
    }
  }
  function rootedLeaves(k,x,y,z,r,seed,kind,season){
    const dry=season==='autumn',cut=season==='winter',indoors=kind==='basket'||kind==='starts';
    if(cut&&!indoors)return;
    const small=kind==='starts',n=small?4:dry&&!indoors?8:11;
    for(let j=0;j<n;j++){
      const t=seed*.731+j*2.411,w=sample(seed,j),h=.634+.495*w;
      // 窗箱紧邻玻璃，梢端只向受光的房外展开。避免风一吹便穿过内窗。
      const a=kind==='window'?PI*.5+.99*sin(t):t;
      const L=r*(.723+.366*sample(j+11,seed));
      const low=!small&&j%3===0;
      const tilt=low?.173+.038*w:h,stem=L*(low?.436:.265+.113*w);
      const tone=low&&dry&&!indoors?mix('#806a3e','#966047',w):mix('#315847','#789053',w*.902);
      const style=kind==='basket'&&j%2?14:small?10:j%2?12:15;
      nurseryLeaf(k,[x,y,z],a,stem,L*tilt,L*(low?.172:.122),tone,j+seed,style,indoors?.046:.119);
    }
  }
  function woodbine(k,d,o){
    const snow=o.snowy||o.season==='winter',early=o.season==='spring',late=o.season==='autumn';
    // 扶柱下的石座比木身更宽。沿四面转角贴附，在木头外侧抽出一对叶，间隔露出老茎。
    const x=-3.393,y=d+1.14,n=39;
    const stem=t=>{
      const a=.452+17.79*t+.146*sin(6*PI*t),z=-.113+t*8.073;
      const w=z<1.08?.181:.124;
      const r=(w+.015)/max(abs(sin(a)),abs(cos(a)));
      return [x+r*cos(a),y+r*sin(a),z];
    };
    const knots=Array.from({length:n+1},(_,i)=>stem(i/n));
    for(let j=1;j<=n;j++){
      const r=.023-.012*j/n;
      k.span(knots[j-1],knots[j],r+.003,mix(oak,'#5a6440',j/n),M.bark,4,r+.002);
    }
    if(snow)return;
    const count=early?11:late?10:16;
    for(let i=0;i<count;i++){
      const b=knots[2+floor(i*36/count)],a=Math.atan2(b[1]-y,b[0]-x);
      const scale=(.68+.45*sample(i,21))*(early?.788:1);
      const l=[b[0]+.067*cos(a),b[1]+.067*sin(a),b[2]+.069];
      k.span(b,l,.0095,'#6f6742',M.bark,4,.007);
      for(const s of sides){
        const w=sample(i+71,s),angle=a+s*(.855+.461*w);
        const c=late&&w<.55?mix('#994938','#ad7642',w):mix('#315747',early?'#9fa85a':'#6d8747',w*.926);
        nurseryLeaf(k,l,angle,scale*(.263+.112*w),(.157-.513*sample(i,14+s))*scale,.126*scale,c,7*i+s,i%3?10:15);
      }
      if(!early&&i%5===3&&sin(a)>-.48){
        const q=[l[0]+.122*cos(a),l[1]+.122*sin(a),l[2]+.063];
        k.span(l,q,.009,'#707348',M.bark,4,.006);
        for(let j=0;j<3;j++){
          const t=a+.912*(j-1),c=cos(t),s=sin(t);
          const p=(u,v,h)=>[q[0]+u*c-v*s,q[1]+u*s+v*c,q[2]+h];
          if(late){
            const end=p(.063+.032*sample(i,j),.014,-.063*j);
            k.span(q,end,.006,'#857254',M.bark,4);
            k.ball(...end,.036,.077,j===2?'#b85340':'#893d35',M.plaster,5,3);
          }else{
            // 花管根部淡紫，两片象牙色唇瓣外翻，几支交错露出花蕊。
            const lip=p(.139,0,.216-.091*j);
            k.span(q,lip,.012,'#c48375',M.cloth,5,.024);
            for(const h of sides){
              const end=p(.202+.021*h,.011*h,.224+.125*h-.091*j);
              k.quad(lip,p(.178,-.042,.193+h*.056-.091*j),end,p(.175,.036,.181+h*.049-.091*j),
                h>0?'#efdcbc':'#e6b976',M.cloth);
            }
            k.span(lip,p(.257,0,.169-.091*j),.004,'#e6bd77',M.cloth,3);
          }
        }
      }
    }
    for(let i=0;i<3;i++)rootedLeaves(k,-3.554+i*.294,d+1.365+.137*sin(3*i),-.046,.589+.097*i,37+i,'ground',o.season);
  }
  function sillVines(k,x,y,z,len,o,seed){
    const n=ceil(abs(len)*5),turn=(t)=>[x+len*t,y+.067*sin(9*t)+.163,z-.548*sin(PI*t)-.086*sin(17*t)];
    // 藤蔓由檐梁引出，几根半垂的短梢沿窗顶落下。留出玻璃上的明暗空隙。
    k.line(turn,n,.021,nut,M.bark,4);
    for(const s of [0,1]){
      const [u,v,h]=turn(s);
      k.span([u,v-.251,h+.122],[u,v,h],.013,'#705c49',M.bark,4);
    }
    for(let i=1;i<n&&!o.snowy;i++){
      if(i===3||i===8)continue;
      const b=turn(i/n),a=.612+.79*sample(i,seed),long=sample(i+39,seed);
      const color=o.season==='autumn'?mix('#7d5c39','#b14c42',long):mix('#345545','#6b8046',long);
      const q=[b[0]+.078*cos(a),b[1]+.079*sin(a),b[2]-.109-.241*long];
      k.span(b,q,.008,leaf,M.bark,3);
      for(const s of sides){
        nurseryLeaf(k,b,PI/2+.814*s,.21,.159,.091,color,i+s,10);
        nurseryLeaf(k,q,PI/2+1.04*s,.273+.147*long,-.284-long*.313,.066,color,i+21*s,15);
      }
    }
  }
  function pottingRoom(k,o){
    const dark='#394e49',paint='#597265',ironOxide='#985846',ochre='#c39b61',tan='#ab7c58';
    const terracotta=['#916654','#9e7362','#b3876c','#a47960','#906354','#9b6d58'];
    for(let j=0;j<10;j++)for(let i=0;i<14;i++){
      const x=-3.749+.558*i-(j%2)*.269,y=-2.733+j*.551;
      const a=max(-3.714,x),b=min(3.694,x+.543);
      if(b<=a)continue;
      const c=terracotta[floor(sample(i+89,j)*6)];
      // 烧结红砖上一角缺釉。靠洗槽的砖面沾水，管道处加铜格栅。
      const mat=i>10?mix(c,'#435b57',.314):sample(i+13,j)<.083?mix(tan,c,.56):c;
      const cut=.036+.049*sample(i,j+4);
      const t=y+.537,H=.164;
      k.quad([a,y,H],[b-cut,y,H],[b,t,H],[a,t,H],mat,M.tile);
      k.tri([b-cut,y,H],[b,y+cut,H],[b,t,H],mat,M.tile);
      if(i%5===2&&j%3===1){
        const p=a+.271,q=y+.262;
        k.quad([p-.066,q,H+.009],[p,q-.095,H+.009],[p+.072,q,H+.009],[p,q+.094,H+.009],ochre,M.tile);
      }
    }
    // 西窗的工作面。正在讲解的轮作盆用乳白陶和樱草花边与深色的筒瓦盆做区分。
    const g=k.turn(-2.932,-.384,0,-PI*.5);
    table(g,0,-.026,3.171,2.031,.711,1);
    // 换盆布在木边翻折。纬线和靛青褶子接在同一张布上，旧版同平面另压几条线会随视角断开。
    g.mat(-.803,.881,-.637,.714,3.184,'#4a716d',M.cloth);
    const fold=(u,t)=>{
      const q=PI*u,lift=.729+.022*sin(q*5.14)+.008*sin(q*17);
      return [-.803+1.684*u+.012*t*cos(q*11),.714+t*(.026+.018*cos(q*5.34))+.017*sin(PI*t),
        3.184-t*(lift+.12*sin(q))];
    };
    const band=[0,.071,.783,.81,.881,.934,1];
    for(let j=0;j<15;j++){
      const a=j/15,b=(j+1)/15;
      const hue=mix('#375d5d','#658882',.363+.207*sin(PI*a*7)+.162*sin(PI*a*4));
      for(let i=1;i<band.length;i++){
        const t=band[i-1],u=band[i],tone=i===3||i===5?i===3?'#b8b79a':'#d2c6a4':i===6?'#365d58':hue;
        g.quad(fold(a,t),fold(b,t),fold(b,u),fold(a,u),tone,M.cloth);
      }
    }
    for(let j=0;j<12;j++){
      const a=j/12,angle=j*2.399;
      const x=j%2?-.614-.169*sample(j,2):.51+.293*sample(j,11),y=.129+.431*a;
      const v=(s,t,h)=>[x+s*cos(angle)-t*sin(angle),y+s*sin(angle)+t*cos(angle),3.187+h];
      const r=.017+.014*sample(j,26);
      g.quad(v(-r,-r*.9,0),v(r,-r*.61,0),v(r*.417,r*.673,.013),v(-r*.606,r*.37,.007),
        j%3?'#75523d':'#936849',M.soil);
    }
    spin(g,0,.081,3.179,1,[[.331,.001],[.347,.128],[.473,.788],[.476,.848],[.481,.946,ironOxide],
      [.513,1.013,ochre],[.541,1.17,linen],[.464,1.177,'#f1dfc0'],[.441,.99],[0,.908,'#59412f',M.soil]],'#d2c5a1',M.plaster,22);
    for(let j=0;j<18;j++){
      const a=j*tau/18,qt=(r,h,t)=>[r*cos(a+t),.081+r*sin(a+t),h];
      g.quad(qt(.397,3.531,0),qt(.432,3.694,.123),qt(.472,3.936,0),qt(.433,3.694,-.124),j%3?paint:ironOxide,M.plaster);
    }
    for(let i=0;i<14;i++){
      const a=i*2.398,r=.081+.297*sample(i,215);
      // 沿盆土内坡埋入，只绘到土面的半球。省下的背面给窗边逆光下的叶柄。
      const root=g.p(r*cos(a),.081+r*sin(a),4.067+.186*r);
      g.m.ball(...root,.029+.037*sample(11,i),.083,i%4?'#644936':'#806049',M.soil,2,5,0,0,true);
    }
    sprayHead(g,-1.132,-.114,3.18,.916);
    g.box(1.133,-.563,3.178,1.788,.533,3.433,oak);
    g.mat(1.21,1.728,-.48,.492,3.449,'#483428',M.soil);
    for(let i=0;i<6;i++){
      const x=1.311+.298*(i%2),y=-.334+floor(i/2)*.311;
      g.box(x-.144,y-.142,3.44,x+.144,y+.153,3.536,mix(nut,ash,.33),M.soil);
      rootedLeaves(g,x,y,3.529,.286+.139*sample(i,327),i+12,'starts',o.season);
    }
    for(const x of [1.09,1.798])g.box(x-.033,-.56,3.184,x+.033,.522,3.592,ash);
    for(const x of [-1.441,1.419])pile(g,x,-.331,.161,1.186,linen,x>0);
    // 老南瓜和蕨沿篮唇垂落，笋叶偏向窗外。绳圈仍承在后檐梁上。
    for(const a of [-1,1]){
      const x=1.491*a,base=a>0?7.285:6.441;
      for(let j=0;j<3;j++){
        const q=j*tau/3;
        g.span([x,-.961,10.36],[x+.302*cos(q),-.22+.302*sin(q),base+.334],.013,'#8c7752',M.cloth,4);
      }
      spin(g,x,-.22,base,1,[[.187,0],[.316,.255],[.336,.398,ochre],[.345,.68],[.38,.729],[.376,.813,linen],[0,.77,coal]],a>0?ironOxide:paint,M.plaster);
      rootedLeaves(g,x,-.22,base+.751,1.069,a===1?11:27,'basket',o.season);
      for(let j=0;j<4;j++){
        const q=(j+.481)*PI/4,fall=.717+1.167*sample(j,a+52);
        const point=t=>[x+(.39+.046*sin(PI*2*t))*cos(q)+t*.097,
          -.229+(.42+.081*cos(PI*t))*sin(q),base+.794-t*fall];
        g.span([x,-.219,base+.722],point(0),.014,'#485b37',M.bark,4);
        const n=4+floor(fall*1.931);
        g.line(point,n,.011,'#485b37',M.bark,4);
        for(let i=0;i<n;i++){
          const s=i%2?1:-1,b=point((i+1)/n);
          const hue=mix('#3e6350','#729045',sample(i+198,j));
          const a=q+s*(.91+sample(i,j)*.277),w=.164+.087*sample(j,i),h=-.231+.154*sample(16,j+i);
          // 透过玻璃看出去时，半透明笔触的细梗有时只剩断续的点。补两条交错的小棱，压进叶身。
          const cc=cos(a),ss=sin(a),petiole=(t,u,v)=>[b[0]+w*t*cc-u*ss,b[1]+w*t*ss+u*cc,b[2]+t*h+v];
          for(const [u,v] of [[.0057,0],[0,.0134]])
            g.quad(petiole(0,-u,-v),petiole(0,u,v),petiole(.294,u*.641,v*.641),petiole(.294,-u*.641,-v*.641),hue,M.bark);
          nurseryLeaf(g,b,a,w,h,.081,hue,i+39*j,a===1?12:10,.042);
        }
      }
    }
    // 北面远离水槽和直晒，轮作木刻钉在暖墙上，根菜留种与草药分开。
    const rear=k.turn(.056,-2.318);
    table(rear,0,0,3.213,2.088,.452,1);
    for(let i=0;i<4;i++)for(let j=0;j<2;j++){
      const x=i*.846-1.24,z=.814+j*.869,c=j?'#79624c':'#694a37';
      rear.box(x-.413,-.341,z,x+.419,.322,z+.848,c);
      rear.box(x-.384,.299,z+.07,x+.388,.364,z+.773,j?ash:oak);
      rear.board(x-.141,x+.137,.369,z+.387,z+.669,'#c8b395',M.cloth);
      const dye=[plum,leaf,clay,slate][(i+j)%4];
      rear.tri([x-.074,.376,z+.484],[x+.032,.376,z+.609],[x+.077,.376,z+.457],dye,M.cloth);
      rear.span([x-.083,.353,z+.249],[x+.081,.353,z+.249],.033,bronze,M.metal,6);
      rear.ring(x,.372,z+.208,.069,.018,iron,M.metal,11);
    }
    for(const s of sides){
      post(rear,1.953*s,-.31,3.167,10.357,.076,dark,false);
      rear.strap([1.961*s,-.297,6.731],[1.311*s,-.298,8.49],.066,.066,paint);
    }
    rear.box(-2.219,-.424,8.413,2.218,-.097,8.721,dark);
    rear.span([-2.15,-.162,8.362],[2.076,-.162,8.362],.064,bronze,M.metal);
    for(let i=0;i<4;i++){
      const x=[.103,.579,1.145,1.668][i],y=-.158,f=7.961-.659*sample(i,62),t=i+5;
      rear.span([x,y,8.476],[x,y,f-.296],.019,ash,M.cloth);
      rear.rod(x,y,f-.126,f+.107,.068,.059,i%2?rose:sage,M.cloth,6);
      // 小束倒挂，根部有一截裸茎。包果的外萼与割下来的花穗长短不同。
      for(let n=0;n<5;n++){
        const a=t*1.328+n*2.399,length=.917+.614*sample(n,t);
        const c=i===1?'#b77052':i===2?'#9c84a2':i===3?'#a58b58':'#86915a';
        const b=[x+.201*cos(a),y+.124+.135*sin(a),f-length],p=[x,y,f-.027];
        rear.span(p,b,.009,'#827047',M.bark,4);
        for(let r=0;r<3;r++){
          const h=at(p,b,.43+r*.207),s=r%2?1:-1;
          const color=mix('#57614a',i===1?'#989252':'#88a07a',sample(n+i,r)*.729);
          nurseryLeaf(rear,h,a+s*.781,.124+.055*sample(16,n),-.324+.174*sample(n,r),.081,
            color,n+19*r,i===1?10:i===2?12:15,.033);
        }
        if(i===1||i===2){
          const q=shift(b,-.204-.107*sample(n,i+173));
          rear.span(b,q,.037,c,M.leaf,5,.022);
          for(let j=0;j<4;j++){
            const h=at(b,q,.178+.213*j),dx=.051*cos(2.399*j),dy=.054*sin(2.399*j);
            rear.tri([h[0]-dy*.4,h[1]+dx*.4,h[2]],[h[0]+dx,h[1]+dy,h[2]-.131],
              [h[0]+dy*.61,h[1]-dx*.61,h[2]-.047],mix(c,'#d9b993',.174*j),M.leaf);
          }
        }
      }
    }
    seedBank(rear);
    // 东侧浅池可直接望到外面的陶瓮。铜管从窗台下拐入，有壁箍和笼头。
    const sink=k.turn(3.018,.216,0,PI*.5);
    table(sink,0,0,2.695,2.104,.615,1);
    for(const b of sides){
      sink.box(-1.947,b*.513-.088,2.69,1.927,b*.514+.086,3.573,'#96836b',M.stone);
      sink.box(b*1.851-.084,-.486,2.684,b*1.851+.083,.465,3.555,'#a58f75',M.stone);
      sink.box(b*1.851-.109,-.513,3.554,b*1.851+.111,.512,3.71,'#ac9c7a',M.stone);
      sink.box(-1.969,b*.513-.105,3.571,1.947,b*.514+.106,3.718,'#b8aa87',M.stone);
    }
    nurseryBox(sink);
    sink.mat(-.054,1.764,-.428,.425,3.319,'#759592',M.glass);
    sink.box(-1.783,-.429,2.735,1.776,.433,2.761,'#566865',M.stone);
    sink.span([1.23,-1.037,2.188],[1.23,-.482,2.188],.073,bronze,M.metal,8);
    sink.rod(1.23,-.482,2.188,5.574,.074,.071,bronze,M.metal,8);
    sink.line(t=>[1.23,-.221-.263*cos(t*PI),5.552+.733*sin(t*PI)],9,.071,bronze,M.metal,8);
    sink.rod(1.23,.042,5.291,5.613,.103,.082,iron,M.metal,8);
    for(const z of [3.744,4.885,5.463]){
      sink.rod(1.23,-.482,z-.079,z+.044,.101,.101,honey,M.metal,8);
    }
    sink.span([1.003,-.482,4.851],[1.439,-.482,4.851],.049,iron,M.metal);
    for(let j=0;j<3;j++){
      const x=.108+j*.202;
      sink.box(x-.09,-.591,3.718,x+.09,.596,3.862,j%2?ash:oak);
    }
    urn(sink,.303,.193,3.866,.658,slate,3);
    sink.rod(1.23,-.482,4.091,5.377,.127,.132,'#5e7164',M.metal,10);
    sink.rod(1.23,-.482,5.224,5.327,.146,.146,bronze,M.metal,10);
    sink.span([1.22,-.482,5.149],[1.577,-.482,5.924],.034,iron,M.metal);
    sink.span([1.562,-.48,5.897],[1.813,-.456,6.397],.051,ash,M.plank,6);
    // 水管藏在室外矮墙之下，连接实际收集雨水的陶瓮。
    k.span([4.51,3.328,1.143],[4.512,1.446,1.149],.071,bronze,M.metal,7);
    k.span([4.512,1.446,1.149],[4.043,1.446,2.186],.071,bronze,M.metal,7);
  }
  // 菜园的西坡压青瓦，兼作阴干种荚的避光面。东面两排错层采光，雨水分别沿谷槽和矮檐下落。
  // 榫肩、通风窗轴、玻璃和瓦共用同一条折线。斜面沿木框划分，梁与窗格不会各走一套坐标。
  function nurseryRoof(k,o,w,d,H){
    const D=d+.554,left=-4.421,peak=-1.402,gap=.882,right=4.448;
    const slopes=[
      [[left,10.287],[-3.258,12.739]], [[-3.258,12.739],[peak,18.473]],
      [[peak,18.473],[gap,11.806]], [[gap,15.261],[right,10.445]]
    ];
    const q=(i,t,y,h=0)=>{
      const [[x,z],[X,Z]]=slopes[i],rise=.144*(y/D)**4;
      return [x+(X-x)*t,y,z+(Z-z)*t+rise+h];
    };
    const lintel=(i,t,y,Y,r,c,m=M.plank,h=0)=>k.span(q(i,t,y,h),q(i,t,Y,h),r,c,m,7);
    const transom=(i,y,t,T,w,d,c,m,h=0)=>k.strap(q(i,t,y,h),q(i,T,y,h),w,d,c,m);
    const bays=[-D,-d,-1.787,-.584,.614,1.795,d,D];
    for(let i=0;i<4;i++){
      const slateSide=i<2,n=[4,6,5,6][i];
      for(const [j,y] of bays.entries()){
        const truss=j===1||j===4||j===6;
        transom(i,y,0,1,truss?.093:.046,truss?.106:.052,truss?nut:pine,M.plank,-.071);
        if(j===0||j===7){
          transom(i,y,0,1,.106,.12,nut,M.plank);
          transom(i,y,0,1,.032,.124,ash,M.plank,.134);
        }
      }
      if(slateSide){
        k.quad(q(i,0,-D),q(i,1,-D),q(i,1,D),q(i,0,D),'#70503e',M.plank);
        // 下缘的瓦头有薄厚变化，阴面留少量苔斑。两片瓦面在折坡上用一根压水条收口。
        for(let j=0;j<n;j++){
          const a=j/n,b=(j+1)/n;
          for(let m=0;m<15;m++){
            const y=max(-D,-D+(m-.37*(j%2))*2*D/14),Y=min(D,-D+(m+1-.37*(j%2))*2*D/14);
            if(y>=Y-.023)continue;
            const seed=sample(i*17+j,m),color=mix(o.snowy?'#e0e3db':'#485869',o.snowy?mist:seed>.81?'#7e8e79':'#837267',.416*seed);
            const tile=(s,l,h=0)=>q(i,a+(b-a)*s,y+l*(Y-y),h+.076+.066*(1-s)+seed*.042);
            const A=tile(.067,.012),B=tile(0,.871),C=tile(1,.989),E=tile(1,.009);
            k.quad(A,B,C,E,color,o.snowy?M.snow:M.tile);
            k.quad(A,B,shift(B,-.117),shift(A,-.117),mix(nut,slate,.421),M.tile);
            if(!o.snowy&&seed>.799)k.tri(tile(.073,.12,.015),tile(.476,.594,.015),tile(.094,.72,.015),'#66755a',M.leaf);
          }
        }
        lintel(i,0,-D,D,.084,pine,M.plank,.121);
        continue;
      }
      for(let l=1;l<n;l++)lintel(i,l/n,-D,D,l===n-1?.052:.024,l===n-1?pine:'#72614d',M.metal);
      for(let j=1;j<bays.length;j++){
        const y=bays[j-1],Y=bays[j];
        for(let l=0;l<n;l++){
          const a=l/n,b=(l+1)/n;
          // 晴天掀开高窗，低窗留缝。启闭时连杆两端都扣在框上，雪天关闭迎风面。
          const vent=i===2&&l===1&&(j===3||j===5)||i===3&&l===2&&j===4;
          const lift=vent&&!o.snowy?(i===2?.734:.416):0;
          const point=(u,v)=>{
            const p=q(i,a+(b-a)*u,y+(Y-y)*v);
            p[0]+=u*lift*.314;p[2]+=u*lift;
            return p;
          };
          const A=point(0,0),B=point(0,1),C=point(1,1),E=point(1,0);
          const capped=o.snowy&&(l===n-1||l===n-2&&j%3!==0);
          const color=mix('#88a8a5','#d9e2d4',.168+sample(l+11*i,j)*.346);
          k.quad(A,E,C,B,capped?'#e0e3df':color,capped?M.snow:M.glass);
          if(vent){
            k.span(A,E,.034,oak,M.plank);k.span(B,C,.034,oak,M.plank);
            k.span(C,E,.043,pine,M.plank);k.span(A,B,.044,bronze,M.metal);
            if(lift)for(const v of [.042,.958]){
              const pin=q(i,b,y+(Y-y)*v-.012);
              k.span(pin,point(.917,v),.021,bronze,M.metal,6);
              k.ball(...pin,.042,.103,iron,M.metal,6,3);
            }
          }
        }
      }
    }
    // 侧向气楼在两个坡面之间，不是屋顶另搭一层房。高窄窗下三片外挑的挡雨百叶。
    for(const y of bays)k.strap(q(2,1,y),q(3,0,y),.054,.063,pine);
    const g=k.turn(gap,0,0,PI/2);
    g.board(-d,d,.043,12.137,15.126,'#adc4be',M.glass);
    for(let j=0;j<3;j++){
      const h=12.223+j*.503;
      g.quad([-d,.023,h],[d,.023,h],[d,.209,h-.169],[-d,.209,h-.169],j===1?'#668074':pine);
      g.box(-d,.179,h-.225,d,.227,h-.147,oak);
    }
    for(const [i,t] of [[0,0],[1,1],[2,1],[3,0],[3,1]]){
      const high=i===1||i===3&&t===0;
      lintel(i,t,-D-.088,D+.088,high?.137:.104,high?pine:nut,M.plank,.101);
      if(high){
        lintel(i,t,-D-.089,D+.089,.071,bronze,M.metal,.319);
        for(const y of [-d,-1.787,-.584,.614,1.795,d]){
          k.rod(i===1?peak:gap,y,q(i,t,y)[2]+.061,q(i,t,y)[2]+.547,.081,.045,bronze,M.metal,6);
        }
      }
    }
    const gable=(side)=>{
      const y=side*d,face=y+side*.062,h=H-.13;
      const bands=[[0,(-w-left)/(-3.258-left),1],[1,0,1],[2,0,1],[3,0,(w-gap)/(right-gap)]];
      for(const [i,a,b] of bands){
        const A=q(i,a,y),B=q(i,b,y),tile=i===3;
        k.quad([A[0],y,h],[B[0],y,h],B,A,tile?'#95b0ab':i<2?'#ddc493':'#e8d3aa',tile?M.glass:M.plaster);
        transom(i,face,a,b,.098,.107,pine,M.plank,-.213);
        if(i===3)for(let j=0;j<5;j++){
          const R=q(i,b*j/5,face,-.167);
          k.strap([R[0],face,H-.066],R,.036,.057,pine);
        }
      }
      const front=k.turn(0,face);
      front.box(gap-.092,-.092,H-.233,gap+.073,.093,15.282,pine);
      front.box(-3.341,-.074,H-.199,-3.173,.102,12.697,oak);
      front.box(peak-.105,-.098,H-.187,peak+.092,.101,18.38,pine);
      const eyeZ=14.141;
      for(const sign of sides){
        front.strap([peak+sign*1.873,0,H-.154],[peak+sign*.4,0,eyeZ-.946],.083,.068,oak);
        front.strap([peak+sign*.106,0,16.386],[peak+sign*.664,0,16.069],.053,.065,oak);
      }
      front.strap([gap+.123,0,H-.021],[gap+1.574,0,12.967],.071,.065,pine);
      const roseSide=side>0?front.turn(peak,.123):front.turn(peak,-.123,0,PI);
      roseWindow(roseSide,0,0,eyeZ,.829,8,'#73936f');
      roseSide.ring(0,.031,eyeZ,.873,.059,bronze,M.metal,32);
      // 山墙下一对托臂承檐。端部的木销和柱上托臂共用承力点。
      for(const x of [-3.287,peak,gap,3.412]){
        const t=x===peak?18.361:x===gap?15.184:x<0?12.641:11.813;
        k.span([x,y,t-1.561],[x,side*(D+.021),t-.095],.068,oak);
        k.span([x,y,t-.146],[x,side*(D+.021),t-.096],.089,pine);
      }
    };
    gable(1);gable(-1);
    // 谷槽向北排水，东檐沿口向陶瓮倾斜。西坡落在植藤下的石溅水上。
    for(const [x,h,dir] of [[left,10.127,-1],[gap,11.888,-1],[right,10.315,1]]){
      const low=h-.21,u=x+(x===gap?-.115:Math.sign(x)*.065);
      k.span([u,-dir*(D-.066),h+.089],[u,dir*(D-.161),low],.078,bronze,M.metal,8);
      for(const y of [-d,.614,d])k.span([x,y,h+.266],[u,y,h-.123],.027,iron,M.metal,6);
      if(dir<0){
        k.span([u,-D+.157,low],[u,-D+.173,1.413],.067,bronze,M.metal,7);
        for(const z of [1.961,4.312,7.738,9.816]){
          k.span([u,-D+.173,z],[x===gap?u:-w,-d,z],.029,iron,M.metal,5);
          k.rod(u,-D+.173,z-.052,z+.053,.088,.088,iron,M.metal,7);
        }
        k.line(t=>[u,-D+.173-.332*(1-cos(t*PI*.5)),1.413-.611*sin(PI*t*.5)],5,.072,bronze,M.metal,7);
        k.box(u-.231,-D-.497,-.096,u+.253,-D+.142,.247,'#6e766b',M.rock);
        for(const s of sides)k.box(u+s*.209-.044,-D-.498,.222,u+s*.209+.044,-D+.127,.378,sand,M.stone);
      }
    }
    // 脊首用一枚破壳的豆荚，顺着高窗的方向出芽。
    const tip=k.turn(peak,D);
    tip.rod(0,0,18.613,20.621,.041,.032,bronze,M.metal,7);
    tip.ball(0,0,19.157,.124,.262,pine,M.metal,9);
    for(const s of sides){
      const blade=(u,v)=>[s*(.37*u+.157*sin(u*PI)*v),.036*sin(PI*u)*v,19.318+u*(s<0?1.162:.788)-.133*v*sin(u*PI)];
      for(const t of sides){
        tip.tri(blade(0,0),blade(.47,t),blade(.47,0),t>0?willow:bronze,M.metal);
        tip.tri(blade(.47,0),blade(.47,t),blade(1,0),t>0?willow:bronze,M.metal);
      }
    }
    tip.ball(0,0,20.623,.062,.151,honey,M.metal,8);
  }
  // 暖房前廊。坡玻璃分三扇，由门洞上方窄拱抬起中扇。铜槽向东连续落水，接入釉缸的实管。
  function seedPorch(k,o,d){
    const snow=o.snowy,w=3.607,patina='#42645a',pinewood='#3f5146',warm='#ad7946';
    const arr=[-w,-3.393,-2.471,-1.579,-1.052,-.53,0,.53,1.052,1.579,2.471,3.393,w];
    const rise=x=>abs(x)<1.579?.866*(1-(abs(x)/1.579)**1.773):0;
    const eave=(x,t,h=0)=>[x,d+.115+1.439*t,10.974-1.287*t-.101*sin(PI*t)+rise(x)*t-.074*x/w+h];
    // 两层压条夹住玻璃，拱下在门洞中央留出超过一人的净高。
    for(let i=1;i<arr.length;i++){
      const a=arr[i-1],b=arr[i],e=abs((a+b)*.5),frame=e>3.36;
      const tone=frame?pinewood:i%2?'#b2caba':'#9dbbb1';
      const mt=frame?M.plank:M.glass;
      for(let j=0;j<2;j++){
        const s=j*.5,t=s+.5;
        const p=eave(a,s),q=eave(b,s),r=eave(b,t),z=eave(a,t);
        k.quad(p,q,r,z,tone,mt);
        if(snow&&((e>1.6&&j===1)||frame||i===5&&j===0)){
          k.quad(shift(p,.026),shift(q,.026),shift(r,.057),shift(z,.056),'#dae2e0',M.snow);
        }
        if(i===1)k.span(eave(a,s),eave(a,t),.045,pinewood,M.plank,6);
        k.span(eave(b,s),eave(b,t),frame||abs(b)===1.579?.061:.031,frame?oak:patina,M.metal,6);
      }
      k.span(eave(a,.5),eave(b,.5),.023,pinewood,M.metal,5);
      k.span(eave(a,1),eave(b,1),.062,patina,M.metal,7);
      k.span(eave(a,1,-.19),eave(b,1,-.19),.046,warm,M.metal,6);
      if(e<1.56){
        const y=d+1.536,h=9.489;
        const A=eave(a,1,-.174),B=eave(b,1,-.174);
        k.quad([a,y,h],[b,y,h],B,A,i%2?'#9aac82':'#e2b775',M.glass);
        k.span(B,[b,y,h],.019,bronze,M.metal,5);
        if(e<1.012)k.ball(...B,.046,.111,honey,M.metal,6,3);
      }
    }
    k.box(-3.645,d+.072,10.713,3.645,d+.213,11.019,pinewood);
    k.box(-3.56,d+1.061,9.342,3.56,d+1.203,9.622,pinewood);
    k.box(-3.581,d+1.484,9.267,3.592,d+1.611,9.527,nut);
    for(const s of sides){
      const x=s*1.579;
      k.span([x,d+.072,10.725],[x,d+1.546,9.392],.075,pinewood,M.plank,6);
      k.span([x,d+1.502,9.414],[x,d+1.062,9.494],.082,oak);
    }
    // 槽的下沿和伸出檐口的滴水线分开。右侧落口绕开门灯，贴外柱折至水管。
    const tray=t=>[-w+w*2*t,d+1.624,9.42-.206*t];
    for(let i=0;i<12;i++){
      const a=tray(i/12),b=tray((i+1)/12);
      k.span(a,b,.066,bronze,M.metal,7);
      if(i%2===0)k.span(shift(a,.004),eave(a[0],1,-.11),.02,iron,M.metal,5);
    }
    const pipe=[tray(1),[3.76,d+1.617,9.113],[3.872,d+1.506,8.974],[4.229,d+.674,8.667],[4.517,3.362,8.462]];
    for(let i=1;i<pipe.length;i++)k.span(pipe[i-1],pipe[i],.061,bronze,M.metal,7);
    k.rod(4.515,3.36,8.337,8.604,.109,.136,patina,M.metal,10);
  }
  function garden(k,o){
    const w=3.938,d=2.985,H=10.629;
    const wood='#47584c',clayWall='#dac09a',basalt='#887966';
    // 暖床与人行道共一层砖基。梁头直接落柱，坡脊不再依赖旧圆拱的对称拉条。
    k.box(-w-.081,-d-.07,-.687,w+.081,d+.087,.046,'#8e7a65',M.stone);
    k.box(-w,-d,.022,w,d,.152,'#745846',M.plank);
    for(const x of sides){
      k.box(w*x-.153,-d-.176,H-.49,w*x+.156,d+.198,H+.097,nut);
      for(const y of [-d,-1.787,.614,d]){
        post(k,x*w,y,-.084,H,y===.614?.125:.137,wood);
        bracket(k,x*(w-.115),y,H-.278,-x*1.137,2.121,oak);
      }
      const g=k.turn(0,0,0,-x*PI/2);
      stonework(g,-d,d,w,.018,2.071,7,basalt);
      // 暖床窗台下部湿，西边更容易长斑。东边收水处的破口靠近陶缸。
      rubbedWall(g,-d,w-.233,2.051,d,w,3.191,'#c7b99a',882+x,x<0?.774:.168,.482,.831,.785,.286,true);
      g.box(-d,w-.256,3.099,d,w+.087,3.433,oak);
      g.box(-d,w-.197,9.85,d,w,H+.083,sage);
      light(g,0,w-.051,3.521,2*d-.187,6.403,wood,false,false,6);
      for(let i=0;i<3;i++){
        const a=(i-1)*1.943;
        // 高窗下角留短插销，弧形顶梃略起尖，窗面大处让光照到植床。
        for(const s of sides)g.line(t=>[a+s*.89*(1-t),w+.104,7.497+2.21*(1-(1-t)**1.641)],5,.046,wood);
        g.span([a,w+.102,9.684],[a,w+.132,9.302],.018,iron,M.metal,5);
        g.ring(a,w+.135,9.079,.114,.031,bronze,M.metal,10);
        g.span([a-.061,w+.043,5.086],[a+.176,w+.116,5.075],.029,bronze,M.metal,5);
      }
    }
    for(const y of [-d,.614,d]){
      k.box(-w-.118,y-.104,H-.49,w+.124,y+.101,H-.092,nut);
      k.box(-1.506,y-.082,H-.203,-1.298,y+.096,18.393,wood);
      k.strap([-.422,y,H-.172],[-1.402,y,13.713],.073,.088,oak);
      k.strap([-2.691,y,H-.172],[-1.402,y,13.709],.073,.088,oak);
      k.strap([2.441,y,H-.266],[.882,y,14.414],.086,.091,wood);
      k.box(.808,y-.069,H-.181,.961,y+.087,15.162,wood);
    }
    lantern(k,1.747,.614,9.543,.831,H-.188);
    // 背阴墙给储种抽屉留一段实墙。左边收热采暖，另一半透光到东边发芽箱。
    const rear=k.turn(0,0,0,PI);
    stonework(rear,-w,w,d+.017,.012,3.169,9,basalt);
    rear.box(-w,d-.267,3.141,w,d+.087,3.451,oak);
    rear.box(-w,d-.193,9.818,w,d+.082,H+.095,wood);
    stonework(rear,-.214,2.271,d+.048,3.408,9.921,4,'#b48360');
    rear.box(-.22,d-.242,3.422,2.271,d-.121,9.928,'#d0bb92',M.plaster);
    light(rear,-2.035,d-.051,3.508,3.418,6.433,wood,false,false,5);
    light(rear,3.057,d-.051,3.508,1.279,6.433,wood,false,false,2);
    for(const x of [-.229,2.282]){
      post(rear,x,d,.083,H,.104,wood);
      rear.strap([x,d+.144,6.396],[x<0?1.342:.724,d+.157,9.978],.068,.072,wood);
    }
    nurseryRoof(k,o,w,d,H);
    threshold(k,w,d,H,clayWall,wood,1.443);
    // 低棚只护住入门换靴的石阶，留出正面看到高低两间屋架的空间。
    for(const dir of sides){
      post(k,dir*3.393,d+1.14,-.226,9.595,.123,oak);
      k.span([dir*3.393,d+.022,10.802],[dir*3.393,d+1.516,9.471],.092,nut);
      k.span([dir*3.393,d+1.088,8.276],[dir*3.393,d+1.51,9.438],.074,oak);
      bracket(k,dir*3.386,d+1.139,9.442,-dir*.878,1.596,ash);
      k.span([dir*3.393,d+1.124,8.136],[dir*3.393,d-.054,10.683],.089,wood);
      planter(k,dir*2.485,d+.265,3.229,.66,dir===1?11:5,o,true);
      sillVines(k,dir*3.837,d+.176,9.754,-dir*(dir===1?1.514:2.386),o,dir+4);
      k.span([dir*1.839,d-.122,9.123],[dir*1.839,d+.422,9.123],.052,iron,M.metal);
      lantern(k,dir*1.839,d+.329,7.831,.618,9.128,pine);
    }
    seedPorch(k,o,d);
    // 街上的旧石径比门稍偏东，门前保留三排向人行带磨低的踏石。
    for(let row=0;row<3;row++){
      const edges=[-1.38+.143*row,-.623+.343*(row%2),.295+.211*(row%2),1.307+.056*row];
      for(let j=0;j<3;j++){
        const x=edges[j]+.021,y=d+.649+row*.538,u=edges[j+1]-.014,v=y+.512;
        const seed=j+row*3,r=sample(159,seed),z=.106-.028*row-.016*r;
        const c=mix('#927e6b','#c2ab87',r*.619);
        const rim=[[x+.098,y],[u-.036,y+.016],[u,y+.087],[u-.015,v-.074],[u-.066,v],[x+.04,v-.027],[x,v-.11],[x+.013,y+.064]];
        for(let i=0;i<8;i++){
          const a=rim[i],b=rim[(i+1)%8],top=[...a,z],next=[...b,z];
          k.tri(top,next,[(x+u)/2,y+.249,z+.009],c,M.stone);
          k.quad([...a,-.153],[...b,-.153],next,top,basalt,M.stone);
        }
      }
    }
    woodbine(k,d,o);
    // 东侧从屋面收雨的釉缸，管嘴与浮网之间留一线空气。洗槽用手泵抬水。
    const ware=k.turn(4.514,3.374);
    spin(ware,0,0,.012,1,[[.344,0],[.422,.169],[.478,.218],[.583,1.74],
      [.568,2.163,'#526b64'],[.434,2.722],[.457,2.813,ash],[.514,2.853,oak],
      [.523,3.048,'#5b8176'],[.481,3.119,linen],[.417,3.063],[.397,2.81],[0,2.767,'#61837d']],'#8d5c44',M.plaster,18);
    ware.rod(0,0,2.811,2.836,.397,.399,'#62817c',M.flat,18);
    ware.rod(0,0,2.839,2.851,.399,.401,'#70918c',M.glass,18);
    for(const [a,b,r] of [[.268,2.386,.177],[3.947,5.246,.197],[4.109,5.963,.28]]){
      const q=(t,s)=>[(r+s)*cos(a+t*(b-a)),(r+s)*sin(a+t*(b-a)),2.859];
      for(let i=0;i<6;i++)ware.quad(q(i/6,0),q(i/6,.009),q((i+1)/6,.009),q((i+1)/6,0),'#aac0b1',M.flat);
    }
    for(const z of [.616,1.544,1.651])ware.rod(0,0,z,z+.057,.469+.067*z,.476+.067*z,'#715340',M.plank,18);
    ware.line(t=>[.007-.009*sin(PI*t),.013-.054*sin(t*PI),10.127-6.709*t],7,.082,bronze,M.metal,8);
    for(const z of [4.554,7.412,9.815]){
      ware.rod(.002,0,z-.069,z+.079,.097,.094,iron,M.metal,7);
      ware.span([0,0,z],[-.512,-.364,z],.033,iron,M.metal,6);
    }
    ware.rod(.007,.014,3.362,3.647,.139,.081,bronze,M.metal,9);
    pottingRoom(k,o);
  }
  function fruit(k,x,y,h,r,j=0){
    const c=[rose,'#c98b49','#93a256','#d39064'][j%4];
    k.ball(x,y,h,r,r*(j%4===2?2.824:2.131),c,M.plaster,9,5);
    k.span([x,y,h+r*1.733],[x+r*.233,y,h+r*3.06],r*.074,oak,M.bark,4);
    k.quad([x+r*.153,y,h+r*2.418],[x+r*.381,y-.211*r,h+r*2.797],[x+r*.911,y+r*.134,h+r*2.931],
      [x+.268*r,y+.219*r,h+r*2.829],leaf,M.leaf);
  }
  function hamper(k,x,y,z,R,fill=false){
    const p=(j,r,h)=>[x+R*cos(tau*j/14)*r,y+R*sin(tau*j/14)*r,z+R*h];
    for(let i=0;i<6;i++){
      const r=.319+i*.033,d=r+.034;
      for(let j=0;j<14;j++){
        const c=i===5?oak:(j+i)%2?ash:'#b98953';
        k.quad(p(j,r,i*.174),p(j+1,r,i*.174),p(j+1,d,(i+1)*.174),p(j,d,(i+1)*.174),c,M.cloth);
        if(i===5)k.span(p(j,.516,1.044),p(j+1,.516,1.044),.036*R,honey,M.plank,4);
      }
    }
    for(let j=0;j<14;j++)k.span(p(j,.334,.011),p(j,.527,1.062),.014*R,honey,M.bark,3);
    k.rod(x,y,z+.121*R,z+.243*R,.321*R,.36*R,oak,M.plank,14);
    if(fill)for(let j=0;j<7;j++)fruit(k,...p(j*14/6,j===6?0:.301,j===6?1.302:1.121),R*.153,j+floor(x*x));
    else k.line(t=>[x+cos(t*PI)*.516*R,y,z+R*(1.032+1.046*sin(t*PI))],11,.038*R,ash,M.bark);
  }
  function vitis(k,x,y,z,j,s){
    const c=j%2?plum:'#4f4962';
    k.span([x,y,z+.376],[x+.087,y+.13,z-.163],.018,nut,M.bark,4);
    for(let i=0;i<12;i++){
      const t=i*2.392,r=s*(.181-.127*i/11);
      k.ball(x+cos(t)*r,y+sin(t)*r,z-i*.115*s,.097*s,.233*s,mix(c,mist,.191*sample(i,j)),M.plaster,6,3);
    }
    k.quad([x,y,z+.121],[x-.238,y+.043,z+.474],[x-.433,y+.114,z+.054],[x-.316,y+.137,z-.214],sage,M.leaf);
  }
  // 五间工坊中各留一个辨识度高的主灯。光源位置由房间模型共用，挂环落在实际梁下。
  function orchardLantern(k){
    const ox=.281,oy=-.856,z=9.774;
    const green='#456358',outline='#624633';
    k.span([-1.936,oy,15.379],[1.936,oy,15.379],.079,nut);
    k.span([ox,oy,z+.611],[ox,oy,15.361],.018,outline,M.metal,5);
    for(let j=0;j<5;j++){
      const g=k.turn(ox,oy,z+1.172+j*.647,j%2?1.57:0);
      g.ring(0,0,0,.088,.017,bronze,M.metal,9);
    }
    spin(k,ox,oy,z,.962,[[.023,-1.046],[.13,-.794],[.244,-.691,green],[.231,-.643,honey],
      [.33,-.376,'#ecb86a',M.glow],[.314,.211,'#f9d398',M.glow],[.226,.593,'#f2c27c',M.glow],[.219,.697,outline],
      [.267,.736,bronze],[.233,.885,green],[.113,1.065,green],[.076,1.149,bronze],[0,1.219]],outline,M.metal,17);
    const p=(a,r,h)=>[ox+cos(a)*r,oy+sin(a)*r,z+h];
    for(let i=0;i<8;i++){
      const a=i*PI/4;
      k.line(t=>p(a+.087*sin(PI*t),.224+.121*sin(PI*t),-.636+1.286*t),6,.014,outline,M.metal,4);
      const b=a+.39,h=i%3?.147:.062;
      k.quad(p(b,.214,.932),p(b-.336,.33,.599),p(b,.379,h),p(b+.319,.331,.612),i%2?green:sage,M.metal);
      k.quad(p(b,.227,-.742),p(b-.283,.325,-.473),p(b,.384,-.136),p(b+.251,.326,-.476),i%3?green:bronze,M.metal);
      k.span(p(b,.38,h),p(b,.333,.636),.01,honey,M.metal,4);
    }
    k.ball(ox,oy,z-1.056,.059,.146,bronze,M.metal,9,5);
  }
  function orchard(k,o){
    const w=3.943,d=3.211,h=11.642;
    // 露天果棚。左手是一架压榨机，右手一只装果篓。八边梁柱向屋脊汇合。
    const p=(i,Q=1,z=h)=>[w*Q*cos(PI*(i+.5)/4),d*Q*sin(PI*(i+.5)/4),z];
    // 八根落柱下的石脚和封边沿同一条折线。饱满的接缝和倒角顺着端面收口。
    for(let j=0;j<8;j++){
      const e=(i,h,f=1)=>p(j+i,f,h);
      k.quad(e(0,-.493,1.068),e(1,-.493,1.068),e(1,-.087,1.05),e(0,-.087,1.05),j%3?sand:'#938276',M.stone);
      k.quad(e(0,-.087,1.05),e(1,-.087,1.05),e(1,-.027,1.025),e(0,-.027,1.025),sand,M.stone);
      k.quad(e(0,-.035,1.025),e(1,-.035,1.025),e(1,.134,1.025),e(0,.134,1.025),'#674532');
      k.tri(e(0,.134,1.025),e(1,.134,1.025),[0,0,.134],'#80563a');
      k.quad(e(0,.139,1.025),e(1,.139,1.025),e(1,.14,.971),e(0,.14,.971),j%2?ash:'#88573c');
    }
    const rim=y=>w*cos(PI/8)*.987-w/d*max(0,abs(y)-d*sin(PI/8)*.987);
    for(let j=0;j<17;j++){
      const y=-2.907+j*.342,t=y+.334;
      k.quad([-rim(y),y,.147],[rim(y),y,.147],[rim(t),t,.147],[-rim(t),t,.147],
        mix('#a67c5b','#b98c66',sample(j,13)),M.plank);
    }
    for(let j=0;j<8;j++){
      const [x,y]=p(j),a=p(j),b=p(j+1);
      if(abs(x)>2)post(k,x,y,.074,h,.152,nut);
      else{
        post(k,x,y,.039,h,.144,oak);
        k.rod(x,y,8.818,9.176,.218,.283,bronze,M.metal,8);
      }
      for(const z of [h-.403,h,h+.189])k.span(shift(a,z-h),shift(b,z-h),z<h?.138:.097,z===h?ash:nut,M.plank,5);
      for(const t of [.041,.937])k.span(shift(t>.5?b:a,-2.973),at(a,b,t>.5?.629:.314),.097,oak);
      k.span(p(j,.205,16.921),p(j,.222,19.187),.077,ash,M.plank,6);
      for(let i=0;i<5;i++){
        const t=.204+i*.185,T=t+.185;
        const q=(u,t,H=0)=>at(p(j,t,18.581-7.034*t-.528*sin(t*PI)+H),p(j+1,t,18.581-7.034*t-.528*sin(t*PI)+H),u);
        const c=o.snowy?'#d6dfe2':mix('#875143','#b98557',sample(i,j)*.562);
        k.quad(q(0,t),q(1,t),q(1,T,.236),q(0,T,.236),c,o.snowy?M.snow:M.tile);
        k.quad(q(0,T,.236),q(1,T,.236),q(1,T,-.079),q(0,T,-.079),nut);
        k.span(q(0,t,-.111),q(0,T,-.096),.097,ash,M.plank,6);
        k.span(q(0,t,.087),q(0,T,.111),.064,bronze,M.metal,5);
        if(i===4){
          k.quad(q(0,T),q(1,T),q(1,T,-.412),q(0,T,-.412),ash);
          k.span(q(0,T,-.327),q(1,T,-.327),.077,nut);
        }
      }
      k.quad(p(j,.227,16.693),p(j+1,.227,16.693),p(j+1,.218,19.311),p(j,.218,19.311),mist,M.glass);
      k.span(p(j,.227,16.669),p(j,.219,19.781),.059,oak);
      k.span(p(j,.196,19.093),p(j,.347,19.071),.069,ash);
      k.tri(p(j,.347,19.022),p(j+1,.347,19.022),p(j,0,21.843),o.snowy?mist:slate,o.snowy?M.snow:M.tile);
      k.span(p(j,.347,19.022),p(j+1,.347,19.022),.079,nut);
      const len=hypot(a[0]-b[0],a[1]-b[1]);
      const g=k.turn(b[0],b[1],h,Math.atan2(a[1]-b[1],a[0]-b[0]));
      if(j!==1)garland(g,.051,.086,-.223,len-.094,-.577,24+j,o);
      if(!o.snowy&&j!==1)for(let n=1;n<4;n++){
        const q=n*.25,x=.051+q*(len-.094),y=.086+.112*sin(q*8.347)+.038*cos(q*17),z=-.223-.577*sin(PI*q);
        const fall=.401+.369*sample(j,n);
        if(n===1&&(j%2))continue;
        g.span([x,y,z],[x+.045,.154,z-fall],.023,oak,M.bark,4,.014);
        if(o.season==='spring'){
          for(let r=0;r<(n===2?4:2);r++){
            const a=r*2.4+n,at=[x+.041+.098*cos(a),.167+.081*sin(a),z-fall-.087*r];
            g.span([x+.045,.154,z-fall],at,.011,sage,M.bark,3);
            blossom(g,...at,.098+r*.014,r+j);
          }
        }else vitis(g,x+.045,.154,z-fall,j+n,.594+.299*sample(n+42,j));
      }
    }
    k.rod(0,0,21.371,22.319,.104,.104,bronze,M.metal,7);
    fruit(k,0,0,22.67,.247,1);
    orchardLantern(k);
    // 敞开的八角亭。把嫁接台转向果树，背面不再立挡住山谷的图板。
    // 西边榨汁机独立拾取，归 COUNTRY3D 所有。中间保留手推车的宽度。
    const bench=k.turn(.772,-1.776,0,.367);
    table(bench,0,0,3.141,1.652,.576,1);
    bench.mat(-.731,.766,-.521,.602,3.155,'#82937c');
    bench.quad([-.731,.6,3.155],[.766,.6,3.155],[.768,.659,3.156],[-.731,.654,3.156],'#628378',M.cloth);
    const lip=(x,y)=>[x,.633+.062*y+.019*cos(5*x),3.155-y*(1.265+.123*cos(x*5))];
    for(let i=0;i<9;i++){
      const a=-.714+.162*i,b=a+.162;
      for(const [y,Y,dye] of [[0,.713,'#658477'],[.713,.811,wax],[.811,1,'#4c675a']])
        bench.quad(lip(a,y),lip(b,y),lip(b,Y),lip(a,Y),dye,M.cloth);
      if(i%2===0)bench.tri(lip(a,.856),lip(b,.856),lip(a+.082,1.093),linen,M.cloth);
    }
    // 开口的木质砧木能看清斜切面，绑带跟着操作出现。生芽在同一根树枝上。
    const graft=bench.turn(-.041,.084);
    spin(graft,0,0,3.159,1,[[.334,0],[.361,.076],[.452,.721],[.483,.874,rose],[.499,1.015,'#bc774f'],
      [.506,1.099,sand],[.481,1.157,'#c38e64'],[.421,1.141,'#b0684d'],[.403,.925],[0,.915,'#4e392f',M.soil]],'#955441',M.plaster,18);
    graft.span([.031,-.073,4.029],[-.092,0,4.702],.087,oak,M.bark,9,.078);
    graft.span([-.092,0,4.692],[0,0,5.557],.079,nut,M.bark,8,.059);
    graft.strap([-.077,-.015,5.476],[.039,-.019,5.632],.033,.057,wax);
    for(let j=0;j<4;j++){
      const a=j*2.37;
      graft.span([-.08,0,4.606],[.27*cos(a),.232*sin(a),4.079],.039,nut,M.bark,4,.012);
    }
    graft.span([-.074,0,4.792],[-.374,-.027,5.144],.043,oak,M.bark,7,.012);
    graft.span([-.374,-.027,5.144],[-.513,-.021,5.552],.022,oak,M.bark,4,.01);
    sprig(graft,-.508,-.019,5.527,.422,7,false,false);
    // 嫁接用的木柄小刀、蜂蜡盏、几枝还未用的芽条和麻线卷。
    const tools=bench.turn(1.086,.073,3.161,-.214);
    tools.mat(-.366,.379,-.421,.439,.012,'#764834');
    tools.box(-.339,-.385,.019,.362,-.362,.106,nut);
    tools.span([-.252,.29,.073],[-.237,-.031,.073],.043,oak,M.plank,7);
    tools.span([-.241,-.049,.075],[-.237,.009,.075],.045,bronze,M.metal,8);
    tools.quad([-.289,-.044,.073],[-.199,-.043,.078],[-.189,-.158,.096],[-.227,-.351,.08],'#a1a1a0',M.metal);
    urn(tools,.011,-.167,.023,.432,'#c4a164',2);
    tools.rod(.014,-.157,.152,.221,.115,.121,'#ecc479',M.plaster,9);
    tools.rod(.133,.184,.027,.445,.089,.09,ash);
    for(let j=0;j<8;j++)tools.rod(.133,.184,.071+j*.043,.108+j*.043,.164,.161,j%3?linen:'#c1a379',M.cloth,9);
    urn(bench,-1.226,.018,3.158,1.071,'#657271',1);
    for(let i=0;i<7;i++){
      const a=i*2.394,b=[-1.226,.018,4.329],q=[-1.226+.23*sin(a),.018+.163*cos(a),5.37+.871*sample(i,72)];
      bench.span(b,q,.017,i%3?oak:nut,M.bark,5,.009);
      const p=at(b,q,.728);
      bench.span(p,[p[0]+.11*sin(a),p[1]-.08,p[2]+.319],.01,oak,M.bark,4,.005);
    }
    // 东边临时分拣。小筐沿柱间弧线错开，寒季留空筐和覆盖布。
    const sort=k.turn(2.677,.768,0,PI/2-.229);
    table(sort,0,0,1.633,1.013,.442);
    hamper(sort,.42,0,1.641,.756,!o.snowy);
    hamper(sort,-.433,.042,1.641,.689);
    if(!o.snowy)for(let i=0;i<3;i++)fruit(sort,-.41+.126*cos(i*2.1),.041+.123*sin(i*2.1),2.041,.157,i);
    hamper(sort,.187,.81,.149,.781);
    // 只有压杆旁装一盏低灯。顶灯的横木与八面屋脊相交。
    lantern(k,-2.729,2.091,8.273,.643,11.312);
    const rail=k.turn(0,-2.951);
    rail.span([-1.532,.016,3.386],[1.528,.016,3.386],.061,oak);
    for(const i of [-1,0,1,2,3,4,5]){
      const x=i*.472-1.051;
      rail.span([x,0,3.362],[x,.088,.13],.042,nut);
    }
    // 染过茜草的遮阳帘，绑在分果台后方的一侧，保持侧门可走。
    const [ax,ay]=p(0),[bx,by]=p(1),breeze='#c88b64';
    const voile=(u,t)=>{
      const fold=.117*sin(13*u+1.67*t),g=.231+.769*(1-.914*Math.sin((.177+t*.712)*PI));
      const x=at([ax,ay,h],[bx,by,h],.023+u*g);
      return [x[0]-.033+fold,x[1]-.096+fold*.872,h-.417-t*(8.412+.486*sin(u*13.63))];
    };
    for(let j=0;j<12;j++)for(let i=0;i<11;i++){
      const u=i/11,v=(i+1)/11,t=j/12,T=(j+1)/12;
      let c=j===10?'#905342':j===11?'#c47d56':j===6?'#724439':i%2?'#d6b787':breeze;
      k.quad(voile(u,t),voile(v,t),voile(v,T),voile(u,T),c,M.cloth);
    }
    // 压榨机旁的低棚延向蜂场，藤蔓贴着承重的杆子生长。
    for(const s of sides){
      post(k,5.832,s*1.536,-.044,9.873,.093);
      k.span([3.55,s*1.33,10.699],[6.129,s*1.561,9.843],.121,oak);
    }
    k.span([5.823,-1.724,9.726],[5.823,1.74,9.726],.098,nut);
    for(let j=0;j<6;j++){
      const x=3.711+j*.433,z=10.758-j*.136;
      k.span([x,-1.991,z],[x,1.953,z],.087,oak);
      if(j%2)garland(k.turn(x,0,0,PI/2),-1.787,.128,z,3.517,-.201,j+37,o);
    }
  }
  function comb(k,x,y,h,n,r,col,short=false){
    const g=k.turn(x,y,h,r);
    g.box(-.369,-.069,-.097,.364,.078,.109,col);
    g.box(-.294,.076,-.061,.309,.121,.083,bronze,M.metal);
    if(!short){
      g.rod(0,0,.057,.957,.064,.092,oak,M.plank,7);
      g.ball(0,0,.977,.09,.193,honey,M.plank,7);
    }
    for(let j=0;j<n;j++){
      const u=-.297+j*.595/(n-1);
      g.span([u,.053,-.062],[u,.129,-.56],.014,iron,M.metal,5,.007);
    }
  }
  function skein(k,x,y,z,s,c,standing=false){
    if(!standing){
      for(let i=0;i<4;i++){
        const b=i*1.277;
        k.line(t=>[x+s*.296*cos(t*tau),y+s*(.073*cos(b)+.067*sin(t*tau+b)),
          z+s*(.286+.044*sin(b))*sin(t*tau)+.062*s*cos(t*tau*2+b)],10,.047*s,i%2?mix(c,linen,.153):c,M.cloth,4);
      }
      k.span([x,y,z-.201*s],[x,y,z+.184*s],.077*s,nut,M.cloth,5);
      return;
    }
    // 环线盘成两股，在中段交缠，顺着内外圈作不等长的细丝。
    for(let i=0;i<4;i++){
      const p=t=>{
        const a=t*tau,tilt=sin(a)*2.269+.162;
        const u=s*(.172+.019*i)*cos(a),w=.044*s*sin(i*1.972);
        return [x+u*cos(tilt)+w,y+u*sin(tilt),z+s*(.79+.054*i)*sin(a)];
      };
      k.line(p,16,.047*s,i%2?mix(c,nut,.17):c,M.cloth,4);
    }
    for(const b of [-.112,-.027,.076]){
      k.rod(x,y,z+s*b,z+s*(b+.147),s*.233,s*.215,b<0?ash:nut,M.cloth,7,false);
    }
  }
  function dyedCloth(k,x,y,z,s,hue,j){
    const p=(a,t,b=.016)=>[x+s*(a-.5)+.049*t*sin(t*5.1+j),y+.061*cos(a*16.7+j)+b+.043*t,
      z-(2.579+.311*j)*t-.097*sin(a*PI)+.104*cos(a*17.7)*t];
    const marks=[0,.055,.713,.741,.811,.88,.93,1];
    for(let i=0;i<8;i++){
      const a=i/8,b=(i+1)/8;
      for(let r=1;r<marks.length;r++){
        const u=marks[r-1],v=marks[r];
        k.quad(p(a,u),p(b,u),p(b,v),p(a,v),r===3||r===6?linen:r===1?sand:hue,M.cloth);
      }
      k.tri(p(a,.878,.024),p(b,.878,.024),p((a+b)/2,.769,.024),i%2?wax:linen,M.cloth);
      k.span(p(a,1),p(a,1.093),.015,linen,M.cloth,3);
    }
  }
  function fleece(k,x,y,z,s,c,j){
    for(let i=0;i<8;i++){
      const a=i*2.389+j,b=sample(i,j),r=.171+b*.087;
      const u=x+cos(a)*.213*s,v=y+sin(a)*.276*s;
      const h=z+s*(.374+.343*sample(j,i));
      k.ball(u,v,h,r*s,(.381+.196*b)*s,mix(c,linen,.3*b),M.cloth,7,3);
      k.line(t=>[u+.106*s*cos(t*4.271),v+.109*s*sin(t*4.271),h+.427*s+.056*s*sin(PI*t)],
        4,.016*s,mix(c,sand,.432),M.cloth,3);
    }
    k.ball(x,y,z+.543*s,.287*s,.723*s,c,M.cloth,7,4);
  }
  function smooth(v){v=min(1,max(0,v));return v*v*(3-2*v);}
  const cardTable=k=>k.turn(-.931,-.147,0,-PI*.5);
  // 手摇大纺车。轮心、锭盘等高，两根驱动绳取两圆的外公切线。
  // 大轮转一圈，锭盘转六圈。绳索、手和木柄都从同一角度求位置。
  function threadWheel(k,phase,drive){
    const cx=.658,z=4.037,R=.972,r=R/6,gap=1.915,bx=cx-gap;
    const pt=(x,r,b,y=0)=>[x+cos(b)*r,y,z+K*r*sin(b)];
    const rim=(x,h,ri,ro,n,a,b,col)=>{
      for(let j=0;j<n;j++){
        const t=tau*j/n,T=t+tau/n,p=(r,t,y)=>[x+cos(t)*r,y,h+K*r*sin(t)];
        k.quad(p(ro,t,b),p(ro,T,b),p(ri,T,b),p(ri,t,b),col);
        k.quad(p(ro,t,a),p(ri,t,a),p(ri,T,a),p(ro,T,a),col);
        k.quad(p(ro,t,b),p(ro,t,a),p(ro,T,a),p(ro,T,b),mix(col,ash,.4));
        k.quad(p(ri,t,b),p(ri,T,b),p(ri,T,a),p(ri,t,a),nut);
      }
    };
    const base=[cx,.054,z],small=[bx,.043,z];
    if(!drive){
      // 三条斜腿让大轮在略有起伏的木地板上也能立稳。木梁两侧有锭架。
      for(const [x,u,a,b] of [[-.958,-1.575,0,-.116],[.542,.936,-.192,-.436],[.561,.959,.183,.491]]){
        const sole=[u,b,.117],top=[x,a,1.512];
        k.span(sole,top,.079,nut,M.plank,7,.116);
        k.span(at(sole,top,.072),at(sole,top,.177),.094,oak,M.plank,7);
        k.span(at(sole,top,.641),at(sole,top,.761),.113,ash,M.plank,7);
      }
      k.box(-1.69,-.266,1.193,1.115,.231,1.569,oak);
      k.box(-1.667,-.277,1.444,1.127,.241,1.526,ash);
      for(const x of [bx,cx]){
        const axle=[x,-.179,z];
        k.span([x,-.179,1.488],axle,.103,oak,M.plank,8,.087);
        k.span([x+(x>0?-.418:.444),-.179,1.372],[x,-.179,2.81],.069,nut);
        k.span([x,-.295,z],[x,x>0?.162:.666,z],x>0?.064:.038,iron,M.metal,8);
        k.ball(...axle,.137,.339,ash,M.plank,8);
        k.ball(x,.147,z,x>0?.101:.057,x>0?.242:.137,bronze,M.metal,9);
      }
      for(const side of sides){
        const n=side*Math.acos((r-R)/gap);
        k.span(pt(cx,R,n),pt(bx,r,n),.016,'#d1b17b',M.cloth,5);
      }
      rim(cx,z,R-.064,R+.027,31,-.046,.053,oak);
      rim(cx,z,R-.012,R+.044,31,.04,.074,ash);
      k.ring(cx,.078,z,R-.023,.014,'#d49d5f',M.plank,31);
      rim(bx,z,r-.066,r+.02,13,-.064,.063,bronze);
      for(const [y,w,l,h,c] of [[.26,.044,.157,.161,nut],[.295,.213,.097,.124,linen],[.514,.041,.137,.143,ash]]){
        k.span([bx,y,z],[bx,y+w,z],l,c,c===linen?M.cloth:M.plank,11,h);
      }
      k.span([bx,.656,z],[bx,.741,z],.047,iron,M.metal,7,.01);
      return;
    }
    const a=-tau*phase;
    const knob=pt(cx,.84,a+.317,.171);
    for(let i=0;i<10;i++){
      const b=a+.317+tau*i/10;
      k.span(pt(cx,.051,b),pt(cx,R-.051,b),.036,i%2?oak:ash,M.plank,6,.021);
      k.span(pt(cx,.241,b),pt(cx,.314,b),.047,nut,M.plank,6,.054);
      k.ball(...pt(cx,.856,b),.041,.101,ash,M.plank,6,3);
      k.ball(...pt(cx,R-.024,b,.079),.019,.052,'#dbb271',M.metal,5,3);
    }
    k.span([cx,-.118,z],base,.131,nut,M.plank,10);
    k.span(base,[cx,.113,z],.143,ash,M.plank,11,.122);
    k.span(pt(cx,.84,a+.317),knob,.039,honey,M.plank,7,.045);
    k.ball(...knob,.079,.174,oak,M.plank,8);
    for(let j=0;j<4;j++)k.span(small,pt(bx,r,6*a+j*PI*.5,.036),.02,bronze,M.metal,4);
    k.ball(...pt(bx,.127,6*a,.546),.021,.074,honey,M.metal,5,3);
    // 纺轮侧的矮机头由一条窄皮带连接主轴。摇臂和穿线孔都在前横梁上。
    const high=[.184,.398,z],brass=[.184,.506,z];
    k.span([.118,.137,1.398],[.184,.431,z],.064,oak,M.plank,7,.099);
    k.span([-.743,.22,1.64],[.184,.412,z-.438],.041,ash,M.plank,6,.06);
    k.span([cx,.048,z],[cx,.379,z],.081,ash,M.plank,7,.086);
    k.span(high,brass,.078,nut,M.plank,9);
    for(const c of [.184,cx]){
      k.span([c,.337,z],[c,.405,z],.119,nut,M.plank,12);
      k.span([c,.321,z],[c,.347,z],.132,honey,M.plank,12);
      k.span([c,.392,z],[c,.427,z],.133,bronze,M.metal,12);
    }
    for(const s of sides)k.span([.184,.369,z+s*.275],[cx,.369,z+s*.275],.016,'#52372b',M.cloth,4);
    const grip=pt(.184,.11,a+.371,.603);
    const pin=[grip[0],.508,grip[2]];
    k.span(brass,pin,.032,bronze,M.metal,6);
    k.span(pin,grip,.041,oak,M.plank,7,.057);
    k.ball(...grip,.056,.129,honey,M.plank,7,4);
    const eye=[-.226,.488,z-.127];
    k.span([-.467,.28,2.07],eye,.043,ash,M.plank,6,.025);
    k.line(t=>[eye[0]+.049*cos(t*tau),eye[1],eye[2]+.12*sin(t*tau)],10,.013,bronze,M.metal,4);
    // 大轮一圈带动锭子六圈。毛线沿锥形线轴向里绕，每一圈的最后一点
    // 就是通往引线孔的出线点。线轴、带轮、握把和可见的新线共用相位。
    const loopAt=v=>{
      const y=.481-.161*v;
      const radius=.097+.027*(y-.295)/.213+.004;
      return pt(bx,radius,6*a+tau*6*(phase-v),y);
    };
    const unwound=loopAt(phase);
    if(phase>.0005)k.line(t=>loopAt(t*phase),Math.max(2,Math.ceil(72*phase)),.012,'#f3dfba',M.cloth,4);
    const end=[-.25-.093*phase,.649+.048*phase,z-.119+.117*sin(-a*.5)];
    k.line(t=>shift(at(unwound,eye,t),-.116*sin(t*PI)),12,.014,linen,M.cloth,4);
    k.line(t=>at(eye,end,t),5,.015,linen,M.cloth,4);
    for(let i=0;i<4;i++)k.ball(end[0]-.041*i,end[1]+.011*i,.048*cos(i)+end[2],.051,.118,linen,M.cloth,6,3);
    return [k.p(...grip),k.p(...end)];
  }
  function pasture(k,o){
    const w=4.391,d=3.379,H=11.84;
    shell(k,{w,d,ceiling:H,lamp:[-.573,-1.314,9.938],cover:false});
    const tile=o.snowy?'#d6d9d6':'#a47e4e',mat=o.snowy?M.snow:M.pthatch,bias=-.821;
    // 潮湿牧地用浅石脚托起整排横梁。坡面不做平头美式谷仓，茅草边在转角处垂下一层。
    ridge(k,w+.839,d+.971,H+.59,9.812,tile,o,bias,.543,.746,mat);
    verges(k,w,d,H+.12,8.92,bias,'#d5c39c',nut);
    for(const s of sides){
      const p=(j,r,h=0)=>{
        const a=r*(1-.034*sample(23,j));
        return [s*(w+.857-.154*(1-r)),(d+.994)*(j/42-1),H+.739-a+.234*cos(j*.081)+h];
      };
      for(let j=0;j<84;j++){
        const h=sample(j,s)*.421;
        k.quad(p(j,0),p(j+1,0),p(j+.689,.931,h),p(j+.214,.917,h),mix(tile,nut,.12*sample(s,j)),mat);
      }
    }
    for(let j=1;j<4;j++){
      const a=j===2?w:d,y=j===2?d:w,f=k.turn(0,0,0,PI*j/2);
      stonework(f,-a,a,y,-.08,3.632,ceil(a*1.52),'#998771');
      f.box(-a,y-.206,3.611,a,y,4.311,'#d2b991',M.plaster);
      f.box(-a,y-.207,8.694,a,y,H+.194,'#dbc7a4',M.plaster);
      const W=j===2?1.474:1.944;
      for(const s of sides){
        const l=s<0?-a:W,r=s<0?-W:a;
        if((j===2||j===1)&&s<0)rubbedWall(f,l,y-.22,4.196,r,y,8.718,'#cfb690',452+j,.627,.228,.689,.714,.461,true);
        else f.box(l,y-.22,4.196,r,y,8.718,'#cfb690',M.plaster);
        f.strap([s*W,y+.104,4.241],[s*(a-.128),y+.104,8.764],.097,.1,oak);
      }
      f.box(-a,y-.259,8.517,a,y+.206,9.018,oak);
      light(f,0,y-.06,4.268,2*W,4.376,oak,false,j===2);
      f.box(-a,y-.263,3.621,a,y+.19,4.022,nut);
    }
    for(const x of [-3.619,-2.314,-.856,.738,2.281,3.562]){
      const h=H+9.024*(1-abs(x-bias)/(w-Math.sign(bias-x)*bias));
      k.box(x-.058,d-.113,H,x+.062,d+.111,h,oak);
    }
    // 山墙悬窗及挑出的吊索。摆下整幅梳具的正面留给手艺台。
    k.box(-1.874,d+.104,13.109,.178,d+.282,17.654,nut);
    k.board(-1.779,.077,d+.296,13.382,17.397,'#392e2b');
    for(let j=0;j<6;j++)k.box(-1.779,d+.297,13.451+j*.66,.077,d+.384,13.619+j*.66,ash);
    k.box(-1.032,d+.227,17.549,-.728,d+1.431,18.112,nut);
    k.span([-.913,d+1.141,17.69],[-.913,d+1.141,14.641],.025,bronze,M.cloth);
    k.ring(-.913,d+1.141,14.567,.253,.051,nut,M.metal,15);
    k.span([-.911,d+1.154,14.001],[-.911,d+1.154,13.721],.034,iron,M.metal);
    k.line(t=>[-.787-.136*cos(t*PI),d+1.153,13.793-.291*sin(t*PI)],6,.027,iron,M.metal);
    const above=H-.081;
    for(const s of sides){
      k.box(s<0?-w:1.97,d-.27,.014,s<0?-1.97:w,d+.019,above,'#b3916d',M.plank);
      post(k,s*2.049,d+.038,.061,H,.169,nut);
      k.box(s<0?-w:2.107,d+.031,4.719,s<0?-2.107:w,d+.233,8.672,'#53382e');
      const x=s*3.13;
      for(let i=-2;i<=2;i++)k.box(x+i*.409-.127,d+.218,4.853,x+i*.409+.127,d+.273,8.457,oak);
      for(const h of [4.521,8.437])k.box(s<0?-w:2.07,d+.139,h,s<0?-2.07:w,d+.344,h+.323,nut);
      // 厚门向外打开，反面贴两道扁铁与斜木。
      const g=k.turn(s*1.946,d+.244,0,s*.478);
      const end=s*1.927,a=min(.013*s,end),b=max(.013*s,end);
      g.box(a,-.089,.091,b,.092,4.529,'#74543b');
      for(let j=0;j<6;j++)g.board(a+.319*j,b-(5-j)*.319,.096,.169,4.46,j%2?oak:ash);
      g.strap([a,.161,.241],[b,.161,4.308],.089,.067,nut);
      for(const z of [.393,3.934]){
        g.box(a,.114,z,b,.223,z+.224,iron,M.metal);
        for(const x of [a+.111,(a+b)/2,b-.112])g.ball(x,.208,z+.108,.037,.093,bronze,M.metal,6);
      }
      lantern(k,1.771*s,d+.325,8.621,.819,10.624);
      k.box(s*1.77-.129,d-.106,10.603,s*1.77+.129,d+.579,10.91,nut);
    }
    k.box(-w,d-.197,10.982,w,d+.302,H+.228,nut);
    bracket(k,-1.879,d+.021,11.038,1.352,2.282);
    bracket(k,1.879,d+.021,11.038,-1.352,2.282);
    // 谷仓东翼半开，下方能靠近看见晾线架与草料，围墙边缘依旧能绕行。
    const g=k.turn(w,0,0,-PI/2);
    for(const s of sides){
      post(g,2.177*s,2.062,.024,9.572,.142);
      g.span([2.177*s,2.083,9.572],[2.177*s,-.081,11.137],.111,nut);
    }
    g.span([-2.466,2.061,9.384],[2.458,2.061,9.384],.112,oak);
    shed(g,-2.721,2.716,2.633,11.509,.762,tile,mat);
    for(let j=0;j<3;j++){
      const x=-1.676+j*.597;
      g.span([x,2.039,9.372],[x,2.013,8.634],.022,ash,M.cloth);
      skein(g,x,2.027,7.688,.994,[linen,sage,rose][j],true);
    }
    dyedCloth(g,.266,2.093,9.623,.721,rose,2);
    dyedCloth(g,1.316,2.088,9.619,.996,slate,1);
    barrel(g,-1.211,.737,.021,1.295,false);
    g.rod(-1.206,.736,2.709,2.742,.482,.485,'#5e6d6d',M.glass,13);
    g.span([-1.121,.806,2.336],[-.696,1.039,4.329],.064,oak);
    barrel(g,1.236,.697,.017,.983,false);
    g.rod(1.235,.699,2.091,2.133,.359,.356,'#7b3942',M.glass,13);
    // 西窗下梳理羊毛，北面纺线，东侧是浸染后晾干的色样，留出从门到纺车的视线。
    const card=cardTable(k);
    table(card,-.136,-2.312,3.214,2.217,.669,1);
    card.mat(-1.498,1.337,-2.824,-1.729,3.241,'#65473e');
    for(const a of sides){
      card.mat(-1.492,1.337,-2.279+a*.461,-2.263+a*.461,3.249,'#bc8457');
      for(let i=0;i<11;i++)card.mat(-1.364+.236*i,-1.29+.236*i,-2.273+a*.432,-2.256+a*.432,3.249,'#c5a474');
    }
    hamper(card,-1.661,-2.331,3.251,.944);
    for(const x of [-.1,.021,.12])fleece(card,-1.676+x,-2.362,4.093,.637,'#d3c2aa',3);
    // 成对的梳具收进有止挡的槽。用过的那把归架，另一把留在旁边供对照。
    card.box(.826,-2.724,3.211,1.854,-2.22,3.647,oak);
    card.box(.795,-2.313,3.56,1.877,-2.211,3.751,honey);
    for(const x of [.927,1.708])card.box(x-.061,-2.763,3.546,x+.064,-2.584,4.658,nut);
    card.box(.896,-2.69,4.271,1.774,-2.539,4.468,ash);
    for(const [x,y] of [[1.288,-2.498],[1.409,-2.342]]){
      card.span([x,-2.572,4.321],[x,y,4.298],.037,bronze,M.metal,5);
      card.span([x,y,4.187],[x,y,4.317],.039,bronze,M.metal,5);
    }
    const unit=k.turn(-.067,-2.343,0);
    threadWheel(unit,0,false);
    // 轮后挂有不同粗细的毛线。只在木柱上钉挂杆，后窗完整透光。
    k.box(-3.964,-d+.21,8.104,-1.617,-d+.389,8.405,nut);
    for(let i=0;i<3;i++){
      const x=-3.596+.738*i,s=.902+.144*i;
      k.span([x,-d+.296,8.252],[x,-d+.666,8.252],.048,ash,M.plank,6);
      k.ball(x,-d+.621,8.246,.071,.164,honey,M.plank,6);
      skein(k,x,-d+.504,8.154-.775*s,s,[linen,sage,'#91564e'][i],true);
    }
    // 旧染架上挂了两块短布，窗下搁的是染色提篮和不同工序的线束。
    k.box(1.841,-d+.297,.201,2.009,-d+.497,9.012,oak);
    k.box(3.696,-d+.297,.198,3.861,-d+.503,9.012,oak);
    k.span([1.82,-d+.423,8.703],[3.889,-d+.423,8.703],.067,ash);
    for(let i=0;i<2;i++){
      const x=2.369+.951*i,y=-d+.49;
      k.line(t=>[x-.31+.62*t,y,8.553+.196*sin(t*PI)],6,.042,nut,M.cloth);
      dyedCloth(k,x,y,8.595,.937,i?slate:'#944d40',i+1);
    }
    table(k,3.421,-.488,2.686,.729,2.26);
    for(let n=0;n<5;n++){
      const c=[rose,slate,sage,sand,linen][n];
      skein(k,3.268,-1.706+.143*cos(n*2.94),2.953+.357*n,1.044-.064*n,c);
    }
    hamper(k,3.379,1.09,2.694,1.108);
    k.ball(3.374,1.077,3.289,.366,.614,'#b6ac9e',M.cloth,8,4);
    fleece(k,3.392,1.091,3.466,.866,'#cbbfb2',5);
    for(let i=0;i<5;i++){
      const x=3.179+.458*(i%2),y=-.884+.428*floor(i/2);
      const c=['#455669','#b8945e','#7d8b6a','#8f5144','#b97555'][i];
      spin(k,x,y,2.71,1,[[.152,.009],[.164,.094],[.114,.141],[.129,.292,c],[.127,.769,c],
        [.103,.841,c],[.162,.892,ash],[.167,.971],[.037,.989]],oak,M.cloth,9);
      k.span([x,y,3.643],[x,y,3.949],.041,nut);
    }
    barrel(k,2.749,2.557,.128,.962);
    urn(k,3.39,-2.358,2.738,1.014,'#4c5344',1);
    k.span([3.39,-2.358,3.504],[3.389,-2.339,4.561],.031,sage,M.bark);
    sprig(k,3.389,-2.339,4.451,1.319,5);
  }
  function tasting(m,{u,v,z,w,d,back,box,rod,span}){
    const dark='#382625',jade='#765553', brass='#ac7548', y=-d+.25;
    const P=(x,b,h)=>[u+x,v+b,z+h];
    const line=(x,h,X,H,r,c,dy=.191)=>m.stem(P(x,y+dy,h),P(X,y+dy,H),r,r,c,M.flat,5);
    // 杯缘图样移到窄窗台下，三枚珐琅小样能和手中铜壶对照。墙上方留给山野。
    box(-.058,y-.014,5.954,.058,y+.116,10.44,nut);
    box(-1.797,y-.014,5.251,1.797,y+.049,6.624,'#724835');
    for(let j=-1;j<=1;j++){
      const x=j*.934;
      box(x-.414,y+.046,5.313,x+.414,y+.128,6.594,'#94593d');
      box(x-.382,y+.126,5.372,x+.382,y+.149,6.537,'#d4b387');
      for(const s of sides){
        line(x-.359,5.958+.531*s,x+.359,5.958+.531*s,.011,oak,.159);
        m.disc(u+x+.339*s,v+y+.167,z+5.916,.021,'v','#9e6545',M.metal,7);
      }
    }
    for(const s of sides){
      box(-1.862,y+.026,5.966+s*.669-.052,1.862,y+.183,5.966+s*.669+.051,'#51382f');
      box(s*1.743-.069,y,5.158,s*1.743+.069,y+.051,6.781,nut);
      for(const x of [1.303,1.458,1.618])line(s*(x-.056),5.957,s*(x+.052),5.957,.019,honey,.082);
    }
    const milk='#efdfbe',caramel='#ba7949',cup='#e4ccad',normal=[0,1,0];
    const ink=(a,b,c,hue)=>m.triN(a,b,c,normal,normal,normal,hue,hue,hue,M.flat);
    for(let j=0;j<3;j++){
      const x=(j-1)*.934,H=5.956;
      const at=(a,b,t)=>P(x+a*.169,y+t,H+b*.414);
      const disc=(d,r,c)=>m.disc(u+x,v+y+d,z+H,r*.474,'v',c,M.flat,23);
      // 奶纹宽度沿路径自然收细，侧面所见的厚度小于外框。
      const stroke=(path,r,hue,d,steps=11)=>{
        let prev;
        for(let i=0;i<=steps;i++){
          const t=i/steps,[a,b]=path(t),[l,h]=path(Math.max(0,t-.006)),[L,H]=path(Math.min(1,t+.006));
          const k=r*(.079+.921*Math.sin(Math.PI*t)**.657)/(Math.hypot(L-l,H-h)||1);
          const e=(H-h)*k,f=(L-l)*k,row=[at(a-e,b+f,d),at(a+e,b-f,d)];
          if(prev){
            ink(prev[0],prev[1],row[1],hue);
            ink(prev[0],row[1],row[0],hue);
          }
          prev=row;
        }
      };
      const heart=(h,k,hue,d)=>{
        const center=at(0,h+.079*k,d);
        const edge=t=>{
          const a=t*tau/32;
          return at(k*Math.sin(a)**3,h+k*(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a))/16,d);
        };
        for(let i=0;i<32;i++)ink(center,edge(i),edge(i+1),hue);
      };
      // 杯耳为闭环，杯口、油脂层和内圈的颜色逐层递进。
      stroke(t=>[1.031+.264*Math.sin(t*Math.PI),.227*Math.cos(t*Math.PI)],.082,cup,.164);
      disc(.171,.448,dark);
      disc(.179,.428,cup);
      disc(.186,.381,caramel);
      disc(.191,.351,j===2?'#7d4330':'#91543a');
      if(j===0){
        heart(.092,.71,milk,.2);
        heart(.146,.589,caramel,.208);
        heart(.174,.463,milk,.216);
        for(const side of [-1,1])stroke(t=>[side*(.396+.424*Math.sin(t*Math.PI)),.489-.971*t],.031,milk,.225);
      }else{
        const fern=j===2;
        for(const side of [-1,1])for(let i=0;i<(fern?5:4);i++){
          const width=fern?.624-.038*i-.016*i*i:.731-.118*i;
          const base=fern?-.587+.196*i:-.419+.201*i;
          stroke(t=>[side*(.024+width*(fern?t**.814:Math.sin(t*1.956))),
            base+t*(fern?.381:.456)-(fern?.129:.244)*Math.sin(t*Math.PI)],fern?.074:.091,i%2?milk:linen,.2+i*.006);
        }
        heart(.561,fern?.164:.223,milk,.232);
      }
      stroke(t=>[.014*Math.sin(6*t),.679-1.433*t],.041,milk,.241);
      for(let k=0;k<=j;k++)m.disc(u+x+.049*(k-j*.5),v+y+.186,z+5.491,.011,'v',brass,M.metal,6);
    }
    // 靠墙护板与窄挂具只延伸到原有墙裙，门洞和试饮案前始终留空。
    for(const s of [-1,1]){
      const sx=q=>s*(w-.215-q);
      const rail=(a,b,h,H,r,col,mat=M.plank)=>{
        box(Math.min(sx(0),sx(r)),a,h,Math.max(sx(0),sx(r)),b,H,col,mat);
      };
      for(let i=0;i<15;i++){
        const b=-2.552+i*.34;
        rail(b,b+.335,.11,2.799,.032,i%3?'#76503f':'#845444');
      }
      rail(-2.578,2.587,.124,.473,.076,nut);
      rail(-2.578,2.587,2.698,2.916,.081,nut);
      rail(-2.581,2.589,2.893,2.967,.094,brass,M.metal);
      rail(-2.577,2.59,10.525,11.13,.109,nut);
      for(const b of [-2.501,2.503])rail(b-.088,b+.088,2.943,10.559,.079,nut);
      const pt=(b,h,r=.089)=>P(sx(r),b,h);
      const stamp=(b,h,r,c,t=.093,n=16)=>m.disc(u+sx(t),v+b,z+h,r,'u',c,M.flat,n);
      const wire=(a,b,r,c,mat=M.plank)=>m.stem(a,b,r,r,c,mat,5);
      const swatch=(a,b,c,hue)=>{
        const n=[-s,0,0];
        m.triN(a,b,c,n,n,n,hue,hue,hue,M.flat);
      };
      if(s===1){
        // 另一侧挂五把取样铜匙，由生豆到深烘，连同木挂架、黄铜钩及盛样碟。
        rail(-1.917,1.91,7.921,8.596,.128,nut);
        rail(-1.907,1.907,4.315,4.667,.231,nut);
        for(const h of [8.519,4.601])rail(-1.919,1.919,h,h+.069,h>6?.144:.241,brass,M.metal);
        const beans=['#98aa67','#c4954d','#a35d30','#713e2c','#402320'];
        for(let i=0;i<5;i++){
          const b=(i-2)*.721,H=6.303+(i%2?.171:0);
          wire(pt(b,8.247,.128),pt(b,8.247,.239),.041,brass,M.metal);
          wire(pt(b,8.247,.198),pt(b,H+.401,.169),.039,honey,M.metal);
          stamp(b,8.253,.069,'#fff0b3',.246,7);
          stamp(b,H,.275,brass,.188,20);
          stamp(b,H,.236,'#81512f',.199,18);
          for(let j=0;j<7;j++){
            const r=j?.14:0,t=j*tau/6;
            const by=b+r*Math.cos(t),bh=H+r*2.45*Math.sin(t);
            const bean=(x,z)=>pt(by+x*Math.cos(t)-z*Math.sin(t),bh+2.45*(x*Math.sin(t)+z*Math.cos(t)),.208);
            const shell=a=>bean(.078*Math.cos(a),.062*Math.sin(a));
            for(let o=0;o<10;o++)swatch(bean(0,0),shell(o*tau/10),shell((o+1)*tau/10),beans[i]);
            swatch(pt(by-.056*Math.cos(t),bh-.137*Math.sin(t),.212),pt(by+.056*Math.cos(t),bh+.137*Math.sin(t),.212),
              pt(by-.018*Math.sin(t),bh+.044*Math.cos(t),.212),i<3?'#664126':'#c2824e');
          }
          rod(sx(.125),b,4.666,4.761,.126,.169,jade,M.metal,12);
          rod(sx(.125),b,4.759,4.808,.171,.173,linen,M.flat,12);
          rod(sx(.125),b,4.804,4.884,.149,.109,beans[i],M.flat,12);
        }
      }
    }
    // 品鉴案下的两段支撑。杯托脚下压一块酒红色织带。
    box(-1.658,back-.463,3.787,1.658,back+.464,3.803,'#744338',M.cloth);
    for(const k of [-1,1]){
      box(-1.658,back+k*.419-.012,3.805,1.658,back+k*.419+.012,3.814,brass,M.cloth);
      box(-1.423,back+.294*k-.041,.642,1.423,back+.294*k+.041,.748,nut);
    }
    box(-1.403,back-.294,.811,-1.335,back+.317,1.028,nut);
    box(1.335,back-.294,.811,1.403,back+.317,1.028,nut);
    // 三杯盲品，杯里分别是由浅到深的萃取样本。每杯一小托、一把铜勺。
    for(let j=0;j<3;j++){
      const x=[-.836,0,1.319][j],h=3.778;
      const k=frame(m,u,v,z);
      const tone=[linen,'#ecd9bd','#dfcfb7'][j];
      const rim=j===0?'#758067':j===1?'#97533e':'#536878';
      spin(k,x,back,h+.029,1,[[.164,0],[.192,.044],[.312,.086],[.327,.141,rim],[.317,.164,linen],
        [.286,.141],[.261,.119],[0,.089]],tone,M.plaster,25);
      spin(k,x,back,h+.13,1,[[.114,0],[.134,.042,rim],[.134,.068],[.178,.153],[.213,.266],[.233,.371],
        [.241,.494],[.242,.523,rim],[.245,.549],[.239,.571,wax],[.218,.574,linen],[.213,.557],[.211,.427],[0,.319]],tone,M.plaster,25);
      rod(x,back,h+.533,h+.639,.211,.212,['#b77c47','#8e4d32','#502e23'][j],M.flat,22);
      rod(x,back,h+.635,h+.643,.193,.192,['#a46539','#703d27','#42251f'][j],M.flat,23);
      for(let j=0;j<9;j++){
        const a=1.456+j*.573;
        k.ball(x+.201*cos(a),back+.198*sin(a),h+.649,.003+sample(6,j)*.006,.006,linen,M.flat,5,2);
      }
      k.line(t=>[x+.193+.129*Math.sin(t*PI),back,h+.443+.168*cos(t*PI)],11,.027,tone,M.plaster,7);
      for(let i=0;i<12;i++){
        const stamp=(j,r)=>{
          const dx=r*cos(j*tau/12),dh=.445+r*K*sin(j*tau/12),
            R=dh<.449?.186+(dh-.302)*.313:.232+(dh-.449)*.065;
          return [x+dx,back+Math.sqrt(R*R-dx*dx),h+dh];
        };
        k.quad(stamp(i,.061),stamp(i+1,.061),stamp(i+1,.042),stamp(i,.042),rim,M.plaster);
      }
      m.stem(P(x-.242,back+.241,h+.181),P(x+.272,back+.221,h+.191),.025,.022,brass,M.metal,5);
      m.ball(u+x-.217,v+back+.24,z+h+.212,.055,.049,brass,M.metal,3,7);
    }
    // 左手边一只带烘焙印的扁陶罐，右手边留下一只浅碟，奶壶底圈落在碟内。
    {
      const side=-1,x=side*1.376;
      const s=frame(m,u,v,z);
      spin(s,.504,-1.871,3.806,1,[[.129,0],[.166,.021],[.24,.084],[.244,.117,bronze],
        [.232,.133,linen],[.184,.089],[.163,.066],[0,.064,'#b79574']],slate,M.plaster,19);
      rod(x,back,3.79,4.6,.192,.204,side===1?'#d79752':jade,M.metal);
      rod(x,back,4.6,4.844,.203,.115,brass,M.metal);
      rod(x,back,4.84,4.956,.096,.092,nut,M.plank);
      m.disc(u+x,v+back+.205,z+4.208,.115,'v',linen,M.flat,8);
      const logo=(a,h)=>P(x+a,back+.217,4.195+h);
      for(const s of [-1,1])ink(logo(0,-.055),logo(.079*s,.112),logo(.021*s,.107),jade);
    }
  }

  function pot(k,x,y,z,s,c=bronze){
    spin(k,x,y,z,s,[[.268,0],[.288,.104],[.329,.24],[.29,.765],[.194,1.054],[.233,1.083],[.235,1.137,honey],
      [.161,1.271],[.044,1.307],[.067,1.429,nut],[0,1.478,oak]],c,M.metal,14);
    k.line(t=>[x+s*(.249+.157*sin(PI*t)),y,z+s*(.602+.326*cos(PI*t))],8,.039*s,nut,M.plank);
    k.line(t=>[x-s*(.253+.39*t),y,z+s*(.232+.813*t+.042*sin(t*5.713))],7,.049*s,c,M.metal);
  }
  // 烘豆房顶。四面收坡绕着排热口，盖瓦沿每列排水，挑檐的木构回到四角柱头。
  // 高处窄百叶给热气出路，雨水从铜帽流回大坡。侧边另有独立的炉烟道。
  function roastRoof(k,o,w,d,H){
    const snow=o.snowy,dx=.323,dy=-.12,Y=d+.944,X=w+.83;
    const tile='#9f5444',lip='#613a30',cool='#537371',flue='#775343';
    const corners=[[-X,-Y],[X,-Y],[X,Y],[-X,Y]];
    const inside=corners.map(([x,y])=>[dx+1.236*Math.sign(x),dy+1.231*Math.sign(y)]);
    const verge=(edge,t,s,dz=0)=>{
      const j=(edge+1)%4,a=inside[edge],b=inside[j],c=corners[edge],e=corners[j];
      const end=2*s-1;
      const top=.214*end*end*t*t-.478*sin(PI*t)-.072*t*sin(s*PI*2);
      return [(a[0]*(1-s)+b[0]*s)*(1-t)+(c[0]*(1-s)+e[0]*s)*t,
        (a[1]*(1-s)+b[1]*s)*(1-t)+(c[1]*(1-s)+e[1]*s)*t,H+4.926-4.643*t+top+dz];
    };
    for(let side=0;side<4;side++){
      const courses=7,n=side%2?13:15;
      const p=(t,q,h)=>verge(side,t,q,h);
      for(let r=0;r<courses;r++){
        const a=r/courses,b=(r+1)/courses;
        for(let j=0;j<n;j++){
          const s=j/n,t=(j+1)/n,h=sample(r+side*33,39+j),lift=.115+.058*h;
          const tone=snow?mix('#ebece0','#b8cbd3',.443*h):mix(h>.924?'#af6a51':tile,'#633b38',.287*h);
          k.quad(p(a,s),p(a,t),p(b,t,lift),p(b,s,lift),tone,snow?M.snow:M.tile);
          k.quad(p(b,s,lift),p(b,t,lift),p(b,t,-.023),p(b,s,-.023),snow?'#b1bcc0':lip,M.plank);
          if(r===courses-1)k.quad(p(1,s),p(1,t),p(1,t,-.364),p(1,s,-.364),nut);
          if(!snow){
            const m=(j+.469+.244*Number(r%2))/n;
            k.quad(p(a,m,.029),p(a,m+.011,.033),p(b,m+.011,lift+.037),p(b,m,lift+.037),mix(tone,nut,.38),M.tile);
          }
        }
        for(let j=0;j<4;j++){
          const s=j*.25,t=s+.25;
          k.quad(p(a,t,-.331),p(a,s,-.331),p(b,s,-.331),p(b,t,-.331),r%2?oak:ash);
        }
        k.span(p(a,0,.153),p(b,0,.153),.118,snow?'#f3faf8':'#8e4837',snow?M.snow:M.tile,7);
        k.span(p(a,0,-.38),p(b,0,-.38),.111,nut,M.plank,5);
      }
      for(let i=0;i<8;i++){
        const t=i/8;
        k.span(p(1,t,-.16),p(1,(i+1)/8,-.16),.092,lip,M.plank,6);
        k.span(p(.641,t,-.49),p(1,t,-.441),.076,nut,M.plank,5);
      }
      for(const j of [.125,.5,.875]){
        const t=side%2===0?d:w,at=p(.738,j,-.445);
        const wall=[at[0],at[1],H-1.424];wall[1-side%2]=side===0||side===3?-t:t;
        const tip=p(.972,j,-.476);
        k.span(wall,tip,.087,oak,M.plank,6);
        k.span([wall[0],wall[1],H-.216],tip,.088,nut,M.plank,6);
      }
    }
    // 凿成八角的座圈直接落到脊梁。方枋盖住角隙，上部的一列木百叶可从各个角度读到。
    const g=k.turn(dx,dy,H+4.583);
    g.box(-1.408,-1.367,-.289,1.416,1.376,.223,nut);
    g.box(-1.387,-1.375,.199,1.393,1.361,.457,'#75452f');
    g.rod(0,0,.241,.797,1.426,1.316,flue,M.rock,12);
    g.rod(0,0,.725,.91,1.396,1.399,bronze,M.metal,12);
    g.rod(0,0,.89,2.61,1.183,1.182,coal,M.plank,12);
    const q=(i,r,z)=>[r*cos(i*tau/12),r*sin(i*tau/12),z];
    for(let j=0;j<12;j++){
      g.span(q(j,1.283,.846),q(j,1.291,2.614),.059,oak,M.plank,5);
      for(let n=0;n<3;n++){
        const z=.911+.486*n;
        g.quad(q(j,1.341,z),q(j+1,1.341,z),q(j+1,1.209,z+.368),q(j,1.209,z+.368),
          n===2?'#8f5f48':ash,M.plank);
        g.span(q(j,1.347,z),q(j+1,1.347,z),.022,'#bb875d',M.plank,4);
      }
      // 小瓦披分两段，留下遮风的外挑口。
      const cap=(r,h,f)=>g.quad(q(j,r,h),q(j+1,r,h),q(j+1,...f),q(j,...f),snow?'#e6ebed':cool,snow?M.snow:M.metal);
      cap(1.543,2.829,[1.206,3.193]);cap(1.206,3.193,[.384,5.49]);
      for(const [a,b] of [[[1.533,2.849],[1.206,3.239]],[[1.206,3.239],[.384,5.528]]]){
        g.span(q(j,...a),q(j,...b),.028,snow?'#f7fafa':bronze,snow?M.snow:M.metal,4);
      }
    }
    g.rod(0,0,2.447,2.853,1.297,1.547,nut,M.plank,12);
    g.rod(0,0,2.754,2.86,1.565,1.558,'#b78548',M.metal,12);
    g.rod(0,0,5.352,5.679,.419,.42,nut,M.plank,12);
    // 借烘干屋的风帽做成豆形背鳍。所有开口均在檐口以下，风雨不会直灌。
    const hood=g.turn(0,0,5.524,-.729);
    hood.rod(0,0,.035,.881,.389,.367,'#4f4b40',M.plank,12);
    hood.rod(0,0,.804,1.133,.48,.471,bronze,M.metal,14);
    for(let i=0;i<11;i++){
      const a=t=>[.475*cos(t*.406+.44),.475*sin(t*.406+.44)];
      const p=a(i),r=a(i+1);
      hood.quad([...p,.129],[...r,.129],[...r,1.1],[...p,1.1],linen,M.plaster);
    }
    hood.rod(0,0,1.067,1.829,.476,.052,snow?'#f3f2e7':cool,snow?M.snow:M.metal,14);
    hood.ball(0,0,1.788,.129,.323,honey,M.metal,9,4);
    hood.strap([-.023,.126,1.545],[-.923,.126,1.591],.035,.028,iron,M.metal);
    hood.quad([-.937,.127,1.022],[-.553,.126,1.546],[-.999,.126,2.152],[-.879,.126,1.543],rose,M.plank);
    // 烘豆鼓出口在西山墙内转入排烟立管。下弯和检修带从品鉴屋内可见。
    const bend=[-2.501,-.903,9.083];
    k.ball(...bend,.143,.351,iron,M.metal,9,5);
    k.span(bend,[-2.477,-1.041,11.815],.139,iron,M.metal,9);
    for(const h of [9.106,10.472,11.567]){
      const t=(h-9.066)/2.749;
      k.rod(-2.501+.024*t,-.903-.138*t,h-.048,h+.069,.17,.174,bronze,M.metal,10);
    }
  }
  // 杯测间前的矮砖拱。从两块柱础起券，拱口幅度让开原来的走路、取样和端杯路线。
  function roastPorch(k,o,d){
    const cold=o.snowy,tile='#944939',buff='#c88d63',ashlar='#867263';
    const x=-.166,r=2.862,Y=d+1.808;
    const face=t=>x+r*t;
    const crown=(t,h=0)=>8.538+1.99*Math.pow(Math.max(0,1-t*t),.652)+h;
    for(const s of sides){
      const q=face(s);
      post(k,q,Y,-.054,9.194,.136,oak);
      k.box(q-.191,Y-.176,-.18,q+.191,Y+.176,1.201,ashlar,M.stone);
      k.box(q-.208,Y-.204,1.146,q+.208,Y+.205,1.369,'#ad9172',M.rock);
      k.box(q-.214,Y-.193,8.387,q+.214,Y+.194,8.767,ashlar,M.rock);
      k.box(q-.275,Y-.246,8.714,q+.275,Y+.222,8.93,buff,M.stone);
      k.span([q,d+.055,11.386],[q,Y+.15,9.27],.104,nut);
      k.span([q,Y,6.984],[q,d+.295,10.863],.084,oak);
      k.span([q,d+.154,8.695],[q,Y+.162,8.781],.077,oak,M.plank,6);
      const path=(t,b)=>[q,d+.177+(Y-d-.177)*t,11.423-2.177*t+b];
      k.span(path(0,.032),path(1,.034),.069,ash);
      for(let j=0;j<4;j++){
        const h=1.69+j*1.953;
        k.box(q-.162,Y-.157,h,q+.157,Y+.159,h+.126,iron,M.metal);
        k.ball(q,Y+.155,h+.056,.034,.088,bronze,M.metal,7,3);
      }
    }
    const parts=19;
    const spring=(t,v,u)=>[face(t)+t*u*.166,Y+v,crown(t,u*(.472+.044*t*t))];
    for(let j=0;j<parts;j++){
      const a=sin((j/parts-.5)*PI),b=sin(((j+1)/parts-.5)*PI);
      const block=j===9?'#d2ad78':mix('#976141','#d8ac7e',.213+.572*sample(31,j));
      const v=j===9?.226:.184;
      for(const side of [-v,v])k.quad(spring(a,side,0),spring(b,side,0),spring(b,side,1),spring(a,side,1),block,M.stone);
      k.quad(spring(a,-v,0),spring(a,v,0),spring(b,v,0),spring(b,-v,0),mix(ashlar,block,.224),M.stone);
      k.quad(spring(a,v,1),spring(b,v,1),spring(b,-v,1),spring(a,-v,1),block,M.stone);
      k.span(spring(a,v,.017),spring(a,v,.989),.009,'#765643',M.flat,3);
      k.quad(spring(a,-.081,.914),spring(b,-.081,.914),[face(b),Y-.081,crown(b,.826)],[face(a),Y-.081,crown(a,.826)],'#c19069',M.plaster);
    }
    const shaped=(u,t,h=0)=>[face(u),d+.085+2.084*t,
      11.659+(crown(u,.789)-11.659)*t-.204*sin(PI*t)+h];
    for(let j=0;j<16;j++){
      const a=j/8-1,b=(j+1)/8-1;
      const col=cold?mix('#e1eaeb',mist,.195*sample(j,31)):mix(tile,clay,.399*sample(j,79));
      for(let h=0;h<4;h++){
        const t=h*.25,v=t+.25;
        k.quad(shaped(a,t),shaped(b,t),shaped(b,v,.091),shaped(a,v,.091),col,cold?M.snow:M.tile);
        k.quad(shaped(a,v,.091),shaped(b,v,.091),shaped(b,v,-.019),shaped(a,v,-.019),cold?mist:nut,M.plank);
        k.quad(shaped(b,t,-.228),shaped(a,t,-.228),shaped(a,v,-.228),shaped(b,v,-.228),h%2?oak:nut);
        if(!cold||j%4===0)k.span(shaped(a,t,.085),shaped(a,v,.117),.033,cold?'#e5eaed':'#b26643',cold?M.snow:M.tile,5);
        if(j===0||j===15){
          const i=j===0?a:b;
          k.quad(shaped(i,t,.032),shaped(i,v,.11),shaped(i,v,-.244),shaped(i,t,-.244),nut);
        }
      }
      k.quad(shaped(a,1,.065),shaped(b,1,.065),shaped(b,1,-.237),shaped(a,1,-.237),nut);
      k.span(shaped(a,1,-.086),shaped(b,1,-.086),.032,bronze,M.metal,6);
    }
    k.span([x-3.116,d+.131,11.438],[x+3.136,d+.131,11.438],.112,nut);
    for(const s of sides){
      const pts=[shaped(.97*s,.931,-.168),[x+3.032*s,Y+.115,9.446],spring(s,.132,1)];
      for(let i=0;i<2;i++)k.span(pts[i],pts[i+1],.076,bronze,M.metal,6);
    }
    // 西侧陶烟管的冷凝水在瓦沟收集。门楣中央留铜豆，识别吊牌不占门洞。
    k.ball(x,Y+.212,crown(0,.241),.105,.202,honey,M.metal,10,5);
    k.line(t=>[x-.022*sin(2*PI*t),Y+.306,crown(0,.109+.286*t)],6,.011,nut,M.plank,5);
  }
  function coffee(k,o,pt){
    const {u,v,z}=pt,w=3.35,d=2.8,H=11.737,wall='#d6b085';
    shell(k,{w,d,ceiling:H,lamp:[0,-1.21,9.65],cover:true,plank:'#9f795b'});
    threshold(k,w,d,H,wall,'#71453b',1.385);
    // 山坡迎雨侧整片坡瓦，背风面伸一间见得到火的烘焙间，过渡处吊接杯形木牌。
    for(const s of sides){
      const g=k.turn(0,0,0,s*PI/2);
      stonework(g,-d,d,w,-.174,3.134,6);
      const hatch=s>0;
      if(hatch){
        // 面向烘焙间的传递窗从烟道右侧起。侧光下能看见刚烘好的一盘豆子。
        g.box(-d,w-.202,3.108,d,w,4.154,wall,M.plaster);
        g.box(-d,w-.198,8.776,d,w,H+.184,wall,M.plaster);
        rubbedWall(g,-d,w-.198,4.111,-.473,w,8.832,wall,113,.709,.583,.312,.662,.671,true);
        g.box(1.821,w-.198,4.111,d,w,8.831,wall,M.plaster);
        g.box(-.624,w-.652,3.943,2.009,w+.398,4.238,'#885938');
        g.box(-.635,w-.672,4.102,2.019,w+.424,4.163,ash);
        g.box(-.733,w-.312,8.627,2.037,w+.143,9.035,nut);
        for(const x of [-.481,1.827]){
          g.box(x-.061,w-.286,4.194,x+.064,w+.085,8.742,oak);
          g.span([x,w-.521,3.957],[x,w-.151,3.096],.051,nut);
        }
        const bowl=g.turn(.442,w-.113,4.222);
        spin(bowl,0,0,0,1,[[.213,0],[.305,.101],[.339,.264],[.311,.312,linen],[.286,.19],[0,.133]],clay,M.plaster,13);
        for(let i=0;i<27;i++){
          const a=i*2.385,b=.043*Math.sqrt(i);
          bowl.ball(b*cos(a),b*sin(a),.306-b*.184+.054*sample(i,117),.043,.048,i%2?'#50362e':'#704936',M.soil,5,3);
        }
        const bag=g.turn(1.229,w-.192,4.212,.477);
        pile(bag,0,0,.004,.759,linen,true);
        g.span([-.524,w+.18,8.754],[1.847,w+.18,8.754],.037,bronze,M.metal);
        for(let i=0;i<4;i++){
          const x=.967+i*.211,z=8.565-.403*sample(i,47);
          g.span([x,w+.18,8.758],[x,w+.173,z-.144],.014,nut,M.cloth,4);
          g.span([x,w+.175,z-.106],[x-.065,w+.212,z-.652],.019,sage,M.bark,4);
          for(let j=0;j<7;j++){
            const a=2.387*j,h=z-.214-j*.078,dx=cos(a)*.113,dy=sin(a)*.068;
            g.tri([x-.013,w+.176,h],[x+.014,w+.196,h],[x+dx,w+.18+dy,h-.631],j%2?leaf:sage,M.leaf);
          }
          g.ball(x-.027,w+.18,z-.188,.054,.062,oak,M.cloth,6);
        }
      }else rubbedWall(g,-d,w-.198,3.108,d,w,H+.184,wall,157,.627,.131,.818,.748,.831);
      for(let j=-2;j<=2;j++){
        const x=j*1.261;
        if(!hatch||x<-.47||x>1.83)g.box(x-.047,w-.024,3.108,x+.047,w+.114,11.579,oak);
        else g.box(x-.047,w-.024,8.799,x+.047,w+.114,11.579,oak);
        g.strap([x,w+.042,8.931],[x,w+.713,11.572],.083,.091,nut);
      }
      g.box(-d-.111,w-.034,9.648,d+.111,w+.222,10.116,nut);
      for(let j=0;j<3;j++)g.board(-d,d,w+.034,3.066+.21*j,3.235+.21*j,j===1?slate:rose,M.plaster);
    }
    const back=k.turn(0,0,0,PI);
    stonework(back,-w,w,d,-.133,2.671,6);
    // 深窗台沿坡地开两扇推窗，窗上方的拱肩把重量转给两侧立柱。
    rubbedWall(back,-w,d-.208,2.586,w,d,6.687,'#caa27f',871,.68,.619,.711,.831,.634);
    back.box(-w,d-.208,10.257,w,d,H+.23,'#d5b794',M.plaster);
    for(const s of sides){
      back.box(s<0?-w:1.697,d-.208,6.431,s<0?-1.697:w,d,10.319,'#dec094',M.plaster);
      for(const x of [1.691,2.843])back.strap([s*x,d+.081,2.61],[s*x,d+.081,11.871],.064,.086,oak);
      back.strap([s*1.647,d+.08,2.656],[s*2.809,d+.081,6.388],.062,.064,nut);
      back.strap([s*2.848,d+.074,6.631],[s*1.743,d+.088,10.296],.065,.069,oak);
      k.strap([s*1.689,-d+.317,8.792],[s*.894,-d+.323,10.323],.053,.064,nut);
    }
    light(back,0,d-.04,6.692,3.381,3.597,'#6d4732',false,true,4);
    // 铅条只绕窗头走，不用密网遮住山脊。
    for(let i=-3;i<3;i++){
      const x=i*.563;
      for(const s of sides)k.span([x,-d+.104,9.696+s*.58],[x+.563,-d+.104,9.696-s*.58],.011,iron,M.metal,4);
    }
    k.box(-1.844,-d+.111,6.594,1.832,-d+.551,6.737,ash);
    for(const s of [-1,1]){
      const fol=k.turn(1.39*s,-d+.339,6.714);
      if(s<0){
        urn(fol,0,0,0,.766,'#7f543e',1);
        sprig(fol,0,0,.815,.782,4);
      }else{
        urn(fol,.069,0,0,.566,'#63674b',2);
        urn(fol,-.193,.027,0,.438,'#9c6442',1);
      }
    }
    k.box(-w+.058,-d+.206,10.752,w-.066,-d+.427,11.481,nut);
    roastRoof(k,o,w,d,H);
    // 层叠的旧瓦和陶烟道，不能浮在坡顶上。
    k.box(-2.891,-1.546,11.714,-2.028,-.648,18.819,'#ad785a',M.stone);
    for(const h of [15.457,17.394,18.587])k.box(-2.981,-1.619,h,-1.96,-.608,h+.242,'#87503c',M.rock);
    for(const s of sides){
      spin(k,-2.441+s*.218,-1.087,18.79,1,[[.19,0],[.148,.856],[.213,.981],[.219,1.132],[.143,1.166],[.144,.974,coal],[0,.738,coal]],clay,M.plaster,9);
    }
    garland(k,-3.421,d+.193,11.52,2.612,-.728,9,o);
    garland(k,1.617,d+.271,11.674,1.901,-.448,47,o);
    for(const s of sides){
      planter(k,s*2.279,d+.314,3.202,.686,8+s,o);
      lantern(k,1.672*s,d+.341,7.961,.639,8.876);
      k.span([1.672*s,d+.38,8.846],[1.672*s,d-.164,8.893],.052,nut);
    }
    roastPorch(k,o,d);
    // 门楣上的杯形吊牌。釉面被烟熏成土红，木边由旧铆钉收住。
    k.box(2.804,2.684,10.973,3.111,3.176,12.348,nut);
    k.span([2.967,2.881,12.176],[2.966,5.121,13.32],.072,iron,M.metal,7);
    k.span([2.971,3.017,11.325],[2.967,4.564,13.042],.048,iron,M.metal);
    const plaque=k.turn(2.973,4.928,11.211,.242);
    for(const s of sides)plaque.span([.27*s,.021,1.023],[0,0,2.017],.013,bronze,M.metal,4);
    plaque.span([0,-.111,0],[0,-.003,0],.677,nut,M.plank,21);
    plaque.ring(0,-.114,0,.674,0,nut,M.plank,21,true);
    plaque.ring(0,0,0,.677,0,nut,M.plank,21,true);
    plaque.ring(0,.017,0,.61,.048,honey,M.metal,21);
    plaque.ring(0,.038,0,.559,0,'#684238',M.plank,21,true);
    plaque.ring(.302,.052,-.011,.136,.061,linen,M.plaster,12);
    plaque.quad([-.322,.066,.232],[.264,.066,.232],[.146,.066,-.546],[-.226,.066,-.546],linen,M.plaster);
    plaque.board(-.413,.348,.066,-.669,-.584,linen);
    for(const s of sides)plaque.line(t=>[-.039+.071*s+.037*sin(PI*2.246*t),.07,.367+.577*t],6,.013,wax,M.plaster,4);
    // 三杯盲品、窗下的小样和取样铜匙的正面与手边高度由几何用例独立校验。
    table(k,0,-2.02,3.787,1.684,.479);
    tasting(k.m,{u,v,z,w,d,back:-2.02,box:k.box,rod:k.rod});
    // 把盲品用过的滴滤纸、试味记录和一束豆枝留在左手边的小桌上。
    const note=k.turn(-2.408,-1.934,0,.114);
    table(note,0,0,3.572,.604,.537);
    urn(note,-.273,-.268,3.58,.818,'#854a35',1);
    sprig(note,-.264,-.273,4.598,1.127,53);
    const ledger=note.turn(.06,.179,3.564,-.198);
    ledger.box(-.414,-.224,0,.433,.239,.083,'#5b3931',M.plank);
    for(const s of sides){
      const p=(j,t,H=0)=>[s*j,.234*t,.073+.069*sin(j*7.721)+.049*j+H];
      for(let i=0;i<6;i++){
        const a=i*.067,b=a+.067;
        ledger.quad(p(a,-1),p(b,-1),p(b,1),p(a,1),'#e5cf9f',M.cloth);
        if(s<0&&i>0&&i<5)for(let j=0;j<5;j++){
          const t=-.726+j*.302;
          if(i<4||j%2)ledger.quad(p(a,t,.006),p(b,t,.006),p(b,t+.057,.006),p(a,t+.05,.006),j%2?nut:sand,M.flat);
        }
      }
      if(s>0){
        for(let j=0;j<4;j++){
          const u=.123+j*.046;
          ledger.span(p(u-.039,.622-j*.321,.03),p(u,.301-j*.321,.033),.008,leaf,M.flat,3);
          ledger.ball(...p(u,.476-j*.321,.026),.029,.054,j<2?rose:sage,M.flat,6,3);
        }
      }
    }
    ledger.span([-.429,-.213,.136],[.315,-.164,.182],.021,ash,M.plank,6,.013);
    // 右边的矮柜兼作温杯架。收放分层，杯耳、布巾和陶罐有真实承托。
    const rack=k.turn(2.429,-1.946);
    rack.box(-.657,-.627,.14,.656,.467,3.407,oak);
    for(const j of [-1,1]){
      rack.box(.294*j-.274,.454,.489,.294*j+.274,.503,3.098,'#5c382d');
      rack.box(.294*j-.224,.49,.607,.294*j+.224,.511,2.986,'#885337');
      rack.ball(.107*j,.514,2.36,.054,.133,bronze,M.metal,8);
    }
    rack.box(-.69,-.628,3.268,.706,.524,3.58,ash);
    pot(rack,.216,.109,3.59,1.149);
    urn(rack,-.341,.061,3.594,.749,'#d4be92',3);
    for(const [h,row] of [[5.736,0],[7.874,1]]){
      rack.box(-.616,-.679,h,.601,.027,h+.188,oak);
      rack.box(-.641,-.036,h+.117,.619,.061,h+.196,honey);
      for(const s of sides)rack.strap([s*.491,-.601,h-.859],[s*.491,-.107,h+.056],.06,.049,nut);
      if(!row){
        for(let j=0;j<3;j++)urn(rack,-.408+.364*j,-.252,h+.197,.641,[sage,linen,slate][j],3);
        rack.span([-.479,-.084,h-.106],[.527,-.084,h-.106],.028,bronze,M.metal);
        for(const x of [-.479,.516])rack.span([x,-.084,h-.106],[x,-.115,h+.061],.027,iron,M.metal);
        rack.board(-.187,.323,-.051,h-1.137,h-.101,'#996152',M.cloth);
        rack.board(-.187,.323,-.046,h-1.009,h-.939,linen,M.cloth);
      }else{
        urn(rack,.251,-.242,h+.2,.872,'#755141',1);
        urn(rack,-.252,-.232,h+.199,.646,'#5d6455',1);
      }
    }
    const west=k.turn(-3.399,-.17,0,PI/2);
    for(const x of [-1.969,2.044]){
      post(west,x,2.43,-.092,9.886,.142);
      west.span([x,.029,11.279],[x,2.55,9.775],.115,nut);
      bracket(west,x,2.431,9.61,x<0?.774:-.714,1.948);
    }
    west.span([-2.277,2.43,9.775],[2.244,2.43,9.775],.123,nut);
    shed(west,-2.497,2.479,2.719,11.544,.645,o.snowy?mist:'#9f5844',o.snowy?M.snow:M.tile);
    // 带柄烘豆鼓接入陶烟道，轴帽高于地炉的热床。
    const fire=west.turn(-.733,.833);
    fire.box(-.861,-.613,-.051,.871,.694,2.596,'#9c6c52',M.stone);
    fire.box(-.914,-.65,2.441,.912,.736,2.852,'#776353',M.stone);
    fire.board(-.499,.499,.707,.577,2.071,coal,M.rock);
    for(let i=0;i<7;i++)fire.ball(-.396+i*.138,.731,.946+sample(i,7)*.326,.097,.188,i%2?'#cf7546':'#ab5940',M.glow,6);
    for(const s of sides)fire.span([s*.614,.144,2.713],[s*.325,.123,4.946],.082,iron,M.metal);
    fire.span([0,-.436,4.838],[0,.411,4.814],.512,bronze,M.metal,14,.424);
    fire.ring(0,.429,4.817,.431,0,iron,M.metal,21,true);
    fire.ring(0,.448,4.817,.393,.061,honey,M.metal,21);
    fire.ring(0,.481,4.817,.174,0,bronze,M.metal,14,true);
    fire.span([0,.462,4.815],[.384,.524,5.671],.054,oak);
    fire.span([.389,.484,5.684],[.401,.913,5.672],.061,nut);
    fire.span([0,-.419,4.841],[0,-.884,5.294],.146,iron,M.metal,8);
    fire.span([0,-.881,5.294],[0,-.879,8.217],.138,iron,M.metal,9);
    fire.span([0,-.88,8.199],[0,-1.733,9.083],.135,iron,M.metal,8);
    // 斜穿灰墙的炉套。两端按管轴的坡度算椭圆切口，陶座压住卷边，铜钉铆在陶座上。
    // 火口和里墙使用同一根轴线，环口不随檐下的灯和木梁移动。
    const sleeve=(y,sign)=>{
      const h=8.199-(y+.88)*.884/.853;
      const plane=(a,r,t)=>[cos(a)*r,y+sign*t,h+sin(a)*K*r*1.086];
      const profile=[[.227,-.012,clay],[.22,.024,clay],[.196,.031,'#714737'],[.173,.032,iron],[.161,.058,bronze],[.128,.062,coal]];
      for(let i=0;i<16;i++){
        const a=i*tau/16,b=(i+1)*tau/16;
        for(let j=1;j<profile.length;j++){
          const [r,l]=profile[j-1],[R,L,c]=profile[j];
          fire.quad(plane(a,r,l),plane(b,r,l),plane(b,R,L),plane(a,R,L),c,M.metal);
        }
        if(i%4===2)fire.ball(...plane(a,.185,.032),.016,.041,bronze,M.metal,5,3);
      }
    };
    sleeve(-.882,1);sleeve(-1.08,-1);
    for(const y of [-.42,.397]){
      fire.span([0,y,2.817],[0,y,4.813],.087,iron,M.metal,7);
      fire.span([0,y-.103,4.84],[0,y+.103,4.84],.118,iron,M.metal,8);
    }
    pile(west,1.051,.988,.017,1.684,linen,true);
    garland(west,-2.101,2.533,9.768,4.137,-.431,13,o);
  }
  // 技艺记入原有手记。这里的三步是看得见的样品，不会凭一次观看增加背包里的作物。
  // 重复按键向前换姿态，活动物在松手后自然落稳，永远不拦住出口。
  const lessons={
    farm:['筛落碎叶','翻开腐叶土','在土里试种'],
    garden:['看上一茬根系','换种浅根菜','取苗看新叶'],
    orchard:['插入接穗','用薄麻带包紧','查看合口后的枝叶'],
    pasture:['用宽齿梳解结','顺着纤维细梳','拨动纺轮，引毛成线'],
    coffee:['在杯面落奶','左右摆出叶脉','拉细奶流收尾']
  };
  const demos=new Map();
  function label(id){
    if(!lessons[id])return '';
    const a=demos.get(id),i=!a?0:a.step%3;
    return lessons[id][i];
  }
  // 走廊里能直接看见案板，隔墙、停在屋顶或站在翼廊时，先沿游戏寻路走到看得清的地方。
  // 三维示范实际发生的位置，与从门外寻路的终点分开。外墙中心不是工作目标。
  const demonstrations={
    farm:[2.798,-.243,4.423],garden:[-2.851,-.384,5.121],orchard:[.704,-1.712,5.823],
    pasture:[-2.972,-.147,4.213],coffee:[0,-2.02,4.593]
  };
  // 脚下的落点和案上要碰的东西成对定义。牧场第三步从西案走到后窗纺车前。
  const benches={
    farm:[1.397,-.201],garden:[-1.309,-.341],orchard:[.572,-.241],
    pasture:[-1.474,-.096],wheel:[-.283,-.545],coffee:[0,-.576]
  };
  const wheelStep=(id,next)=>id==='pasture'&&(demos.get(id)?.step||0)===(next?2:3);
  function samplePlace(id,next=false){
    const loc=wheelStep(id,next)?[-.105,-2.343,4.037]:demonstrations[id];
    if(!loc)return null;
    const {u,v}=PP.DEST.landmark(id);
    return {u:u+loc[0],v:v+loc[1],z:PP.DEST.surfZ(id,u,v)+loc[2]};
  }
  function stance(id,next=true){
    if(!lessons[id])return null;
    const loc=benches[wheelStep(id,next)?'wheel':id],{u,v}=PP.DEST.landmark(id);
    return {u:u+loc[0],v:v+loc[1]};
  }
  function approach(id,q){
    if(!lessons[id]||!q)return null;
    const {u,v}=PP.DEST.landmark(id),floor=PP.DEST.workroom(id).b[2];
    const near=abs(q.u-u)<2.377&&q.v>v-1.405&&q.v<v+1.891&&abs(q.z-floor)<1.477;
    const at=stance(id),to=samplePlace(id,true);
    if(near&&hypot(q.u-at.u,q.v-at.v)<.438&&hypot(q.u-to.u,q.v-to.v)<1.994)return null;
    return {id,...at,lv:1,learn:true,atBench:near};
  }
  // 主操作区位于准星偏下，工具与手腕之间留出距离，背景仍能看见窗外。
  // 从近前沿递交工具。摆件、挡沿和握把各用同一工位的局部坐标。
  function placeHands(id,next=false){
    if(!lessons[id])return null;
    const {u,v}=PP.DEST.landmark(id),z=PP.DEST.surfZ(id,u,v);
    const [x,y,h,advance,drop]=wheelStep(id,next)?[-.067,-1.741,4.016,.768,.026]:({
      farm:[2.405,-.243,4.343,.824,.042],
      garden:[-2.531,-.384,4.501,.833,.131],
      orchard:[.801,-1.379,5.783,.803,.031],
      coffee:[.106,-1.752,4.746,.667,.053],
      pasture:[-2.714,-.167,4.148,.788,.056]
    })[id];
    return {target:[u+x,v+y,z+h],advance,drop};
  }
  function benchFacing(id,fp,next=false){
    if(!lessons[id]||!fp)return null;
    const t=samplePlace(id,next),q=fp.q;
    const eye=fp._hero?.eyeWorld,start=fp._hero?.at;
    const settled=eye&&start&&hypot(start[0]-q.u,start[1]-q.v)<.122&&abs(start[2]-q.z)<.218;
    // 侧身看窗外时，上一帧的眼睛仍在肩膀前方。转身后眼睛会随头一起移动，
    // 因此目标朝向从工位到案心求出，与主角落脚、抬手时所用的朝向一致。
    const at=stance(id,next),here=hypot(q.u-at.u,q.v-at.v)<.455;
    const x=t.u-(here?at.u:q.u),y=t.v-(here?at.v:q.v);
    const z=settled?eye[2]:q.z+(fp.eyeH||2.04);
    const reach=settled?hypot(t.u-eye[0],t.v-eye[1]):hypot(x,y);
    const lift=wheelStep(id,next)?.136:id==='orchard'?.284:id==='garden'?.221:id==='coffee'?.175:.183;
    return {yaw:Math.atan2(y,x),pitch:Math.atan2(t.z-z,reach*K)+lift};
  }
  function faceBench(id,fp,next=true){
    const a=benchFacing(id,fp,next);
    if(!a)return false;
    fp.yaw=a.yaw;
    fp.pitch=a.pitch;
    fp.deskFocus={id,yaw:a.yaw,pitch:a.pitch};
    fp._cam=fp._camT=fp.aim=fp.waitPick=null;fp.aimT=-Infinity;
    PP.g3.cancelHover?.();
    return true;
  }
  // 窗、轮辐和盆栽枝杈之间有缝隙。仅允许人在该工位上且正对手中物时补足中线拾取。
  function aimedAtBench(id,fp){
    if(!lessons[id]||!fp?.q)return false;
    const q=fp.q,floor=PP.DEST.workroom(id).b[2];
    if(abs(q.z-floor)>1.33)return false;
    for(const next of [false,true]){
      const at=stance(id,next);
      if(hypot(q.u-at.u,q.v-at.v)>.482)continue;
      const a=benchFacing(id,fp,next);
      if(fp._hero?.bench?.id===id&&fp._hero?.focus&&cos(a.yaw-fp.yaw)>.954)return true;
      if(cos(a.yaw-fp.yaw)>.96&&abs(a.pitch-fp.pitch)<.348)return true;
    }
    return false;
  }
  function observe(id){
    if(!lessons[id])return null;
    const prev=demos.get(id)||{step:0};
    const step=(prev.step%3)+1;
    const state={step,t:performance.now(),name:lessons[id][step-1]};
    demos.set(id,state);return state;
  }
  const dims={
    farm:[3.817,2.928,11.829,1.537,-.588,9.464,.942],
    garden:[3.938,2.985,10.629,1.747,.614,9.543,.613],
    orchard:[3.661,2.968,11.642,.281,-.856,9.774,.501],
    pasture:[4.391,3.379,11.84,-.573,-1.314,9.938,.887],
    coffee:[3.35,2.8,11.737,0,-1.21,9.65,.953]
  };
  function room(id,u,v,z){
    const [w,d,h,x,y,t,cover]=dims[id];
    const [indirect,day,night]=({farm:[1.062,.47,1.033],garden:[1.082,.239,.96],orchard:[1.049,.217,.951],
      pasture:[1.08,.496,1.071],coffee:[1.074,.47,1.032]})[id];
    return {a:[u,v,1,0],b:[w,d,z,z+h],height:z+t,cover,bulb:[u+x,v+y,z+t],indirect,light:[day,night]};
  }
  function build(m,id,pt,o,pk){
    const {u,v,z}=pt;
    const g=frame(m,u,v,z),own=m.pick,sway=m.sway;
    m.pk(pk);
    if(id==='farm')mill(g,o,pk);
    if(id==='garden')garden(g,o);
    if(id==='orchard')orchard(g,o);
    if(id==='pasture')pasture(g,o);
    if(id==='coffee')coffee(g,o,pt);
    m.sway=sway;m.pk(own);
  }
  // 壶从右侧浅碟提起。离开低杯的杯耳后才向左移，沿杯口收尾，回正后落碟。
  function pitcher(k,j,f,a){
    const part=(a,b)=>smooth((f-a)/(b-a));
    const lift=j?part(.023,.193)*(1-part(.807,.979)):0;
    const pass=j?part(.085,.282)*(1-part(.716,.916)):0;
    const play=j?part(.209,.316)*(1-part(.684,.783)):0;
    const progress=part(.274,.721),theta=play*(.386+.243*progress);
    const x=j===2?.083*sin(PI*progress*12)*(1-.26*progress):0;
    const y=j===2?.102-progress*.197:j===3?-.113+.244*progress:-.021;
    const h=4.964+(j===3?.284*progress:.112*cos(progress*PI));
    // 从主杯右侧的浅碟上提壶。起始壶把朝自己，倒奶时向左旋到杯面。
    const az=1.315-.844*pass,offset=.417,low=-.586;
    const home=[.504-offset*cos(1.315),-1.871-offset*sin(1.315)];
    const toe=[home[0]*(1-pass)+x*pass,home[1]*(1-pass)+(-2.02+y)*pass+.094*sin(pass*PI),
      4.457+.979*lift+(h-5.436)*play];
    const spinX=cos(theta),spinZ=sin(theta),ax=cos(az),ay=sin(az);
    const twist=([a,b,z])=>{
      const X=a*spinX-z*spinZ/K;
      return [toe[0]+X*ax-b*ay,toe[1]+X*ay+b*ax,toe[2]+a*K*spinZ+z*spinX];
    };
    const proxy={
      quad:(a,b,c,d,...rest)=>k.quad(twist(a),twist(b),twist(c),twist(d),...rest),
      tri:(a,b,c,...rest)=>k.tri(twist(a),twist(b),twist(c),...rest)
    };
    spin(proxy,offset,0,low,1,[[.104,0],[.146,.022,nut],[.152,.053,bronze],
      [.159,.082,'#d59860'],[.157,.098,'#f7d395'],[.156,.158],[.157,.194,honey],[.148,.366],
      [.136,.463],[.128,.496,'#714331'],[.133,.516,honey],[.141,.531],[.145,.579],
      [.143,.607,wax],[.13,.62,wax],[.119,.593,bronze],[.119,.518],[0,.518,linen]],'#b87551',M.metal,32);
    // 手冲壶的深槽从壶身逐渐收口。口沿留出观察奶流与杯面的位置。
    for(const sign of sides){
      const p=(v,j)=>{
        const x=.343*(1-v),b=(.083-.068*v)*j;
        return twist([x,sign*b,-(.191-.154*j)*Math.pow(1-v,1.29)+.016*j-.027*v]);
      };
      for(let i=0;i<6;i++){
        const t=i/6,u=(i+1)/6;
        k.quad(p(t,0),p(t,1),p(u,1),p(u,0),bronze,M.metal);
        k.quad(p(t,.91),p(t,1),p(u,1),p(u,.91),wax,M.metal);
        if(sign===1){
          const line=(v,s)=>twist([.343*(1-v),s*(.048-.038*v),-.061*(1-v)-.025*v]);
          if(play>.581)k.quad(line(t,-1),line(t,1),line(u,1),line(u,-1),linen,M.plaster);
        }
      }
    }
    const handle=t=>twist([.539+.119*sin(t*PI),0,-.289+.197*cos(t*PI)]);
    k.line(handle,14,.026,nut,M.plank,9);
    for(const s of sides)k.ball(...twist([.558,0,-.289+s*.182]),.034,.069,honey,M.metal,9,5);
    if(a&&f<1){
      const pos=handle(.5);
      a.grasp={right:k.p(...pos),left:k.p(-.158,-1.853,4.154),
        r:part(0,.034)*(1-part(.965,1)),l:lift,tilt:theta};
    }
    if(play>=.997&&j){
      const end=[x,y-2.02,4.445],r=j===3?.0135:.022;
      k.span(toe,end,r,'#f9e8c6',M.plaster,6,.012);
      k.rod(x,y-2.02,4.445,4.46,r*1.5,r*1.618,linen,M.plaster,8);
    }
    return progress;
  }
  // 杯面上逐渐铺出叶片，抬高后收成细线。只在品鉴屋示范，家里做咖啡仍按实际配方。
  function pour(k,j,step,a){
    const f=pitcher(k,j,step,a);
    if(!j)return;
    const phase=j-1+f,prev=(a,b)=>min(1,max(0,(phase-a)/(b-a)));
    const line=(r,u,h)=>[r,-2.02+u,4.425+h];
    const reach=prev(0,1),bloom=prev(1,2),vein=prev(2,3);
    k.rod(0,-2.02,4.422,4.435,.036,.025+.131*reach,'#b07449',M.plaster,15);
    for(let i=0;i<7;i++)for(const s of sides){
      const a=i/7,r=(.129-.069*a)*min(1,max(0,(bloom-a)*8));
      if(r<=.003)continue;
      const v=.113-.207*a;
      k.quad(line(.004*s,v,.013),line(.062*s*r/.129,v+.011,.014),
        line(s*r,v-.036,.015),line(.055*s*r/.129,v-.019,.016),i%2?linen:'#f8e7c8',M.plaster);
    }
    if(vein>.008)k.quad(line(-.012,-.124,.021),line(.012,-.124,.021),line(.003,-.124+.27*vein,.022),line(-.004,-.124+.27*vein,.022),linen,M.plaster);
  }
  function motion(m,id,t,pt,o,pk){
    if(!lessons[id])return;
    const {u,v,z}=pt,player=o.player;
    if(id==='farm')windSails(m,t,z,u,v,pk,o.wind??.213);
    if(!player||hypot(player.u-u,player.v-v)>13.4)return;
    const k=frame(m,u,v,z),prev=m.pick,sw=m.sway;
    m.pk(pk);
    const a=demos.get(id),j=a?.step||0,L=a?min(1,max(0,(performance.now()-a.t)/1641)):0;
    const f=smooth(L),hold=smooth(L*5.6)*(1-smooth((L-.817)*5.5));
    const r=sin(f*PI);
    if(id==='farm'){
      m.pk(PP.DEST.PK.millDrive);
      millSifter(k,t,o);
      m.pk(pk);
      const body=k.turn(2.798,-.243,0,PI*.5);
      seedSample(body,a,j,L,hold);
    }else if(id==='garden'){
      let first=null;
      const bed=k.turn(3.018,.216,0,PI*.5);
      for(const site of PP.COUNTRY3D.sites('garden')){
        if(site.kind!=='plot')continue;
        const p=o.state?.(site);
        if(!p?.crop)continue;
        first??=p;
        const [x,y]=nurseryCell(site.i),stage=p.stage||0;
        if(p.wet)bed.mat(x-.247,x+.247,y-.196,y+.196,4.123,'#38281d',M.soil);
        plantStart(bed,x+.023,y,4.102,.268+.096*stage,p.crop,stage,site.i*1.37);
        if(stage===3){
          const at=[x+.139,y+.093,4.757];
          bed.span([x+.034,y,4.113],at,.01,willow,M.bark,4);
          for(const s of sides)bed.ball(at[0]+s*.017,at[1],at[2]+.021*s,.027,.087,wax,M.leaf,5,3);
        }
      }
      const g=k.turn(-2.851,-.384,4.152+.942*r*(j===1?1:.31),j*1.329+f*.798-PI/2);
      if(a&&L<1){
        const plant=k.turn(-2.851,-.384,0,-PI/2);
        const high=4.289+.733*r*(j===1?1:.31);
        const grip=[.178,.347,high];
        const other=[-.188,.33,4.025];
        plant.span([-.237,.135,3.91],other,.039,oak,M.plank,7);
        plant.span(other,[-.105,.346,4.051],.052,nut,M.plank,7);
        const head=[.036,.073,high-.201];
        plant.span(head,grip,.029,oak,M.plank,7,.047);
        plant.ball(...grip,.057,.108,honey,M.plank,7);
        plant.span([0,.009,high-.342],head,.04,bronze,M.metal,7,.031);
        a.grasp={right:plant.p(...grip),left:plant.p(...other),r:hold,l:hold};
      }
      // 陶瓮接檐下雨，手泵出口只在操作时留几滴余水。闲置时不凭空不断出水。
      const rain=PP.env?.get?.()?.fx?.rain||0;
      if(rain>.033&&!o.snowy)for(let i=0;i<3;i++){
        const d=(t*2.462+i*.328)%1;
        k.ball(4.515+.038*sin(i+d),3.383,3.357-.503*d*d,.026,.081,'#d0e2d7',M.glass,5,3);
      }
      const fall=j&&L<1?L*2.783%1:1,wx=2.976,wy=1.446;
      if(fall<.281)k.ball(wx,wy,5.31-1.993*(fall/.281)**2,.028,.114,'#e4e5d5',M.glass,6,3);
      else if(fall<.686){
        const wet=(fall-.281)/.405;
        for(let i=0;i<11;i++){
          const p=(i,s)=>[wx+s*cos(i*tau/11),wy+s*sin(i*tau/11),3.341+.021*wet];
          const r=.041+.244*wet,width=.013*(1-.677*wet);
          k.quad(p(i,r),p(i+1,r),p(i+1,r+width),p(i,r+width),'#afc7bf',M.glass);
        }
      }
      // 先让玩家看清整株长根，再换成浅根菜苗。新叶从同一茎节展开，不在下课时突然变成果树。
      if(j===1&&r>.037){
        const end=[.044,.026,-.823*r];
        g.span([0,0,.037],end,.091,'#b47943',M.bark,9,.019);
        for(let i=0;i<9;i++){
          const a=i*2.397,d=.146+.069*sample(81,i),h=-r*(.16+.19*sample(34,i));
          const knee=[d*cos(a),d*sin(a),h];
          g.span([.013,.006,h*.649],knee,.019,linen,M.bark,4,.012);
          g.span(knee,[knee[0]+.04*cos(a),knee[1]+.05*sin(a),h-.277*r],.012,ash,M.bark,4,.004);
          if(i%3===1)g.ball(...knee,.043,.079,'#584432',M.soil,6,3);
        }
      }
      if(j===2&&r>.114){
        for(let i=0;i<8;i++){
          const angle=i*2.399;
          const mid=[.15*cos(angle),.142*sin(angle),-.155*r];
          g.span([0,0,.011],mid,.012,'#d9c793',M.bark,4,.005);
        }
      }
      const s=j===1?.804:j===2?.456+f*.115:j===3?.571+.424*f:.661+(first?.stage||0)*.066;
      plantStart(g,0,0,-.049,s,j===1?'carrot':j?'lettuce':first?.crop||'cabbage',j===3?3:j===2?1:2,1.523);
    }else if(id==='orchard'){
      const g=k.turn(.772,-1.776,0,.367).turn(-.041,.084,5.557);
      if(j){
        const h=j===1?(1-f)*.448:0;
        if(L<1){
          // 左钳支承砧木，右钳夹住接穗或压紧带尾。两把短木钳在桌前操作，钳口才向内探。
          const left=[-.188,.315,5.49],right=[.213,.329,5.974+.168*h-.093*r];
          const hand=k.turn(.801,-1.712,0);
          const tip=j===1?[.108+h*.717,.007,.311+h]:j===2?[.061+.065*cos(tau*f*2),.074*sin(tau*f*2),.018+.378*f]:[.273,.017,.892];
          const handles=[hand.p(...left),hand.p(...right)],tips=[g.p(-.042,.026,-.143),g.p(...tip)];
          for(let i=0;i<2;i++){
            const a=tips[i],b=handles[i],c=at(a,b,.673);
            m.stem(c,b,.041,.058,oak,M.plank,7);
            for(const side of sides){
              const jaw=[a[0]+side*.039,a[1],a[2]];
              m.stem(jaw,c,.012,.027,i===1?bronze:ash,M.metal,5);
            }
            m.ball(...c,.035,.062,honey,M.metal,4,6);
          }
          a.grasp={right:handles[1],left:handles[0],r:hold,l:hold};
        }
        g.span([h*.717,0,h],[.375+h*.717,.033,1.141+h],.049,oak,M.bark,6,.028);
        if(j>1){
          for(let n=0;n<7;n++){
            const t=n/7;
            if(j===2&&t>f)break;
            g.rod(.086*t,.002,-.114+.526*t,-.022+.526*t,.091,.09,n%2?linen:honey,M.cloth,8);
          }
        }
        if(j===3){
          sprig(g,.319,.036,1.062,.352+f*.556,7,false,false);
          if(f>.54)fruit(g,.608,.098,1.276,.166*(f-.532)*2,0);
        }
      }
    }else if(id==='pasture'){
      const walk=j===3?max(0,min(1,(L-.298)/.662)):0;
      const phase=walk*walk*(3-2*walk);
      const [handle,yarn]=threadWheel(k.turn(-.067,-2.343,0),phase,true);
      // 粗梳拆开毛结后保留松散纤维，细梳将它们排齐成条。第二步从
      // 第一步完成时的毛面开始，避免换一把梳子又回到乱毛团。
      const g=cardTable(k),clump=j===3?1:j===2?.61+.39*f:j===1?.61*f:0;
      for(let i=0;i<16;i++){
        const size=.139+.027*cos(i*3.373),x=(i-8)*.101,y=-2.144+.173*sin(i*2.411);
        const ze=3.537+.061*cos(i*2.238);
        g.ball(x+.082*sin(i)*(1-clump),y,ze,size,.279,i%4?'#eaddc4':'#cdbfa9',M.cloth,8,3);
        if(i%2===0)g.line(t=>{
          const bend=.074*(1-clump)*sin(t*5.13+i);
          const span=(.077+.232*clump)*(t-.5);
          return [x+bend+.082*sin(i)*(1-clump),y+span,ze+.233+.039*sin(t*3.073)];
        },4,.013,'#dfceae',M.cloth,3);
      }
      const carding=j===1||j===2,p=carding?smooth((L-.086)/.179)*(1-smooth((L-.771)/.204)):0;
      const stroke=smooth((L-.247)/.526);
      // 梳齿贴住羊毛。握木沿案边作短行程，左掌将毛条按在槽内。
      const tx=.212-.186*stroke+.056*sin(stroke*PI*2)*(j===2?1:.49);
      const tz=3.957+.146*(1-sin(PI*stroke));
      const [x,y,h]=at([.249,-2.131,4.148],[tx,-2.063,tz],p);
      const grip=[x+.029,y+.296,h+.373],stem=[x,y,h+.119];
      comb(g,x,y,h,carding&&j===2?11:6,.089+.172*p,honey,true);
      g.span(stem,grip,.046,oak,M.plank,8,.061);
      g.ball(...grip,.068,.134,ash,M.plank,7,4);
      for(const [xx,yy,n] of [[1.288,-2.491,11],[1.409,-2.342,6]])comb(g,xx,yy,4.201,n,.106,oak);
      const rest=[-.195,-1.811,3.82+.069*cos(f*PI*4)];
      for(let i=0;i<5;i++)g.ball(rest[0]+.061*sin(2.4*i),rest[1]-.047*i,3.516+.068*cos(i*tau/5),.123,.337,i%2?linen:'#e9dbc5',M.cloth,7,4);
      if(a&&L<1){
        if(carding)a.grasp={right:g.p(...grip),left:g.p(...rest),r:hold,l:hold};
        else a.grasp={right:handle,left:yarn,r:hold,l:hold};
      }
    }else if(id==='coffee')pour(k,j,f,a);
    m.pk(prev);m.sway=sw;
  }
  function grasp(id,q){
    const sample=demos.get(id);
    if(!q||!sample?.grasp||performance.now()-sample.t>=1641)return;
    const p=samplePlace(id);
    if(!p||hypot(p.u-q.u,p.v-q.v)>2.177||abs(p.z-q.z)>6.677)return;
    return sample.grasp;
  }
  PP.COTTAGES={build,tasting,room,motion,label,observe,grasp,placeHands,approach,faceBench,samplePlace,stance,benchFacing,aimedAtBench};
  (PP.geometryModules||={}).cottages=loadCottages;
})();
