// 溪湾钓场。地表、水线、岸石、栈桥和地图共用这一份测绘点。
(function loadBrook3d() {
  'use strict';
  const PP=window.PP, {Mesh,MAT:M}=PP.g3;
  const water=0, habitat=[23,23], dens=[[20.9,36.8],[26.9,35.5]];
  const roads=[[24,46],[24,41.4],[25,39.2],[28.2,38.7],[31,36.7]];
  const lamps=[[21.5,40.8],[25.77,33.34],[14.3,30.8]];
  const lampNames=['林口灯','栈桥灯','柳岸灯'];
  const landmark={u:31,v:36}, box={pk:7300,id:'bait',nm:'听瀑亭 · 鱼饵箱',u:31,v:35.2,z:1.13,stand:[31,37.46],yaw:-Math.PI/2,pitch:-.56};
  const sites=[box], lightRoom={a:[31,36,1,0],b:[2.68,2.72,1.13,11.83],height:10.8,cover:.83,bulb:[31,35.27,10.66]};
  const spots=[
    {id:'pier',name:'听瀑栈桥',u:22.25,v:29.25,yaw:-Math.PI/2,aim:[22.25,22.06]},
    {id:'willow',name:'柳荫石',u:12,v:24,yaw:0,aim:[18.73,24.06]},
    {id:'maple',name:'枫叶滩',u:34,v:26,yaw:Math.PI,aim:[27.61,26]}
  ].map(s=>({...s,pitch:-.55}));
  const clamp=t=>Math.max(0,Math.min(1,t)), smooth=t=>clamp(t)**2*(3-2*clamp(t));
  const lerp=(a,b,t)=>a+(b-a)*t;
  const pierV0=28.35, pierV1=35.85, pierZ=1.25;
  const pierX=y=>22.25+1.69*smooth((y-29.1)/6.8);
  const pierWidth=y=>1.17+.61*(1-smooth((y-30.32)/1.45));
  const onPier=(x,y,pad=0)=>y>=pierV0-pad&&y<=pierV1+pad&&Math.abs(x-pierX(y))<=pierWidth(y)+pad;
  const {sin,cos,hypot,abs,max,min,sqrt,PI,floor:roundDown}=Math, tau=2*PI, K=2.83/1.155;
  const hash=(a,b)=>{const f=sin(a*127.1+b*311.7)*43758.5453;return f-roundDown(f);};
  function noise(x,y,s){
    const i=roundDown(x),j=roundDown(y),a=smooth(x-i),b=smooth(y-j);
    return lerp(lerp(hash(i+s,j),hash(i+s+1,j),a),lerp(hash(i+s,j+1),hash(i+s+1,j+1),a),b);
  }
  function segment(x,y,u,v,w,h){
    const a=w-u,b=h-v,t=clamp(((x-u)*a+(y-v)*b)/(a*a+b*b));
    return hypot(x-(u+t*a),y-(v+t*b));
  }
  function along(x,y,path){
    let d=Infinity;
    for(let i=1;i<path.length;i++)d=min(d,segment(x,y,...path[i-1],...path[i]));
    return d;
  }
  const join=(a,b,k)=>min(a,b)-.25*k*max(0,1-abs(a-b)/k)**2;
  const rise=(x,y,rx,ry)=>max(0,1-(x/rx)**2-(y/ry)**2)**2;
  const west=[[24,41.4],[21.9,38.7],[17.2,36.2],[13.9,33.6],[11.1,29.2],[10.5,26.1],[12,24]];
  const east=[[31,36.7],[34.2,36.1],[36.1,32.4],[36.47,29.8],[35.8,27.1],[34,26]];
  const pathDistance=(x,y)=>min(along(x,y,roads),along(x,y,west),along(x,y,east),segment(x,y,24,41.4,23.82,35.04));
  const chute=[[17.1,13.3],[18.1,16.23],[21.8,19.4]];
  const brook=[[30.7,21.2],[35.6,20.2],[38.7,17.31],[41.16,18.35],[43.4,16.18],[42.4,13.65]];
  // 主潭按横断面弯折。瀑脚冲刷成弧，东侧越过第一道岬角后收窄成急溪。
  function bank(x,y){
    const shore=(hypot((x-23-.98*sin((y-23)*.47))/11.78,(y-22.8)/10.23)-1)*10.43;
    const cuts=.43*sin(.74*x+.34*y)+.24*sin(1.18*y-.2*x)+.36*cos(y*.83+.14*x);
    const cape=1.89*rise(x-12,y-18,4.6,3.9)+2.13*rise(x-29,y-13.5,5.9,4.3);
    const d=join(shore+cape+cuts,along(x,y,chute)-2.64,2.84);
    return join(d,along(x,y,brook)-1.69-.32*sin(x*1.13+y*.4),2.35);
  }
  // 每个整数点只量一次。水中由浅到深先缓后陡，岸上保持连续的石滩和游泳出口。
  function relief(x,y){
    const d=bank(x,y),f=noise(x*.251,y*.248,21),g=noise(x*.533,y*.691,46);
    let z;
    if(d<0){
      const bed=1.43*smooth(-d/2.62)+(5.9+2.91*f+1.12*g)*smooth((-d-.78)/6.74);
      z=.28*d-bed-2.67*rise(x-17.7,y-15.3,3.9,4.8)-2.14*rise(x-39,y-17.3,3.7,2.53);
    }else{
      const granite=14*rise(x-11,y-9,9,9)+19*rise(x-17,y-4.2,9.4,10.9)
        +10*rise(x-24,y-8.4,6.8,6)+6*rise(x-37,y-9,10.4,8.2)
        +8*rise(x-42.9,y-11,5.6,4.8)+6*rise(x-48,y-20,6.4,7);
      const hills=7*rise(x-5.6,y-19,8.3,11.2)+3.3*rise(x-6.2,y-33,5.1,7.4)
        +4.72*rise(x-15.4,y-43.5,6.6,8.4)+5.74*rise(x-34.7,y-44.7,8,6.1)
        +7.2*rise(x-44,y-30,7.3,10.4)+3.24*rise(x-30,y-6,7.2,6.34);
      z=.33*min(d,1.6)+(.49+f*.44)*smooth(d/1.27);
      z+=(granite*(.91+.24*f)+hills+.58*(f+g-.9))*smooth(d/3.84);
    }
    // 瀑上浅渠落在两个错开的岩台上。独立瀑面沿湿岩外沿下坠，水从裂隙出来。
    const apr=1-smooth((abs(x-(15.7+.27*(y-8)))-1.5)/1.98);
    const face=14.11-8.4*smooth((y-7.93)/1.91)-6.4*smooth((y-10.1)/1.62);
    z=lerp(z,face,apr*smooth((y-4.77)/2.7)*(1-smooth((y-11.52)/1.98)));
    const deck=.86+.15*smooth((y-33.36)/2.51);
    z=lerp(z,deck,(1-smooth((abs(x-23.95)-.5)/1.54))*smooth((y-33.46)/1.73)*(1-smooth((y-36.8)/1.54)));
    for(const [u,v] of dens) z=lerp(z,1.14,1-smooth((hypot((x-u)*.8,y-v)-1.44)/1.76));
    const workshop=hypot(max(0,abs(x-31)-2.27),max(0,abs(y-36)-2.51));
    z=lerp(z,1.13,1-smooth((workshop-.56)/1.7));
    // 林口稍高。从门前可以越过栈桥看见水面和另一岸的倒影。
    const top=1.25+3.22*smooth((y-37.85)/6.25), pass=abs(x-24);
    return lerp(z,top,(1-smooth((pass-1.72)/4.56))*smooth((y-36.41)/3.9));
  }
  const grid=new Float64Array(4096).fill(NaN);
  function height(x,y){
    if(!Number.isInteger(x)||!Number.isInteger(y)||x< -8||x>55||y< -8||y>55)return relief(x,y);
    const i=(y+8)*64+x+8;
    return Number.isNaN(grid[i])?(grid[i]=relief(x,y)):grid[i];
  }
  function floor(x,y){
    const u=Math.floor(x),v=Math.floor(y),a=x-u,b=y-v;
    return (1-Math.max(a,b))*height(u,v)+Math.min(a,b)*height(u+1,v+1)+Math.abs(a-b)*(a>b?height(u+1,v):height(u,v+1));
  }
  const shelves=[[11.27,24.19,2.19,1.74,1.25,-.23],[34.73,26.05,2.24,1.83,1.25,.35]];
  function ledge(x,y,pad=0){
    for(const [u,v,a,b,z,r] of shelves){
      const dx=(x-u)*cos(r)+(y-v)*sin(r),dy=(y-v)*cos(r)-(x-u)*sin(r);
      if(hypot(dx/(a+pad),dy/(b+pad))<.845)return z;
    }
    return null;
  }
  const walkZ=(x,y)=>onPier(x,y)?pierZ:ledge(x,y)??floor(x,y);
  const inBounds=(x,y,p=0)=>PP.DEST.inside(x,y,p,'brook');
  const plus=([x,y,z],dx,dy,dz)=>[x+dx,y+dy,z+dz];
  const offset=([x,y,z],a,r,h=0)=>[x+cos(a)*r,y+sin(a)*r,z+h];
  const norm=(x,y,z)=>{const l=hypot(x,y,z)||1;return [x/l,y/l,z/l];};
  const blend=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)];
  function rgb(c){
    if(typeof c!=='string')return c;
    const i=parseInt(c.slice(1),16);
    return [(i>>16)/255,((i>>8)&255)/255,(i&255)/255];
  }
  const tint=(a,b,t)=>blend(rgb(a),rgb(b),clamp(t));
  const dim=(a,k)=>rgb(a).map(x=>clamp(x*k));
  const UP=[0,0,1];
  const vertex=(p,n,c)=>({p,n,c});
  const tri=(m,a,b,c,mat)=>m.triN(a.p,b.p,c.p,a.n,b.n,c.n,a.c,b.c,c.c,mat);
  const quad=(m,a,b,c,d,mat)=>{tri(m,a,b,c,mat);tri(m,a,c,d,mat);};
  function weather(o){
    const autumn=o.season==='autumn',spring=o.season==='spring',winter=o.season==='winter',snow=!!o.snow;
    return {autumn,spring,winter,snow,
      grass:snow?['#b1c6d0','#f5f5ed']:winter?['#586f58','#bdbc91']:autumn?['#607d50','#d1b764']:['#487857','#a7c96a'],
      rock:snow?'#9aafba':'#8a958c',moss:snow?'#dbebf0':winter?'#838974':autumn?'#899846':'#749b48',
      bank:snow?'#d1e1e7':'#c2b794',path:snow?['#a9bece','#dde2df']:['#ad855f','#e3c28e']};
  }

  // 地面与水共用切分对角线。相邻水面顶点按深度连续变色，外沿使用地表实际交点封口。
  function terrain(m,o){
    const points=new Map(),edges=[];
    function point(x,y){
      const key=x+64*y;
      if(points.has(key))return points.get(key);
      const z=height(x,y),dx=(height(x+.27,y)-height(x-.27,y))/.54,dy=(height(x,y+.27)-height(x,y-.27))/.54;
      const rough=hypot(dx,dy),n=norm(-dx/K,-dy/K,1);
      const w=.73*noise(x*.246,y*.252,15)+.27*noise(x*.776,y*.732,19),r=pathDistance(x,y);
      const trail=smooth((1.96-r-w*.66)/1.35),path=tint(...o.path,w);
      const grass=tint(...o.grass,w*.95+.11*sin(x*.55+y*.31));
      const rock=tint('#536b69',o.rock,.33+w*.54);
      const bankCol=tint('#b1a98b',o.bank,.36+w*.64),gravel=tint('#ddc398','#91a493',w);
      const bed=tint(gravel,tint('#497974','#589492',w),smooth(-z/7.5));
      let col=tint(bed,bankCol,smooth((z+.21)/.69));
      col=tint(col,tint(grass,path,trail),smooth((z-.25)/.76));
      col=tint(col,rock,smooth((rough-1.18)/2.52)*smooth((z+.4)/1.3));
      const p=vertex([x,y,z],n,col);
      p.rock=rough>2.63;p.inside=inBounds(x,y);
      points.set(key,p);return p;
    }
    function waterPoint([x,y,z]){
      const d=smooth(-z/5.12),k=noise(x*.22,y*.17,48);
      return vertex([x,y,water],UP,tint('#76c5b4',tint('#247c91','#41988f',k),d));
    }
    function clip(a,b){
      let l=0,h=1;
      for(let k=0;k<14;k++){
        const t=(l+h)/2;
        if(inBounds(lerp(a.p[0],b.p[0],t),lerp(a.p[1],b.p[1],t))===a.inside)l=t;else h=t;
      }
      const t=(h+l)/2;
      return vertex(blend(a.p,b.p,t),norm(...blend(a.n,b.n,t)),blend(a.c,b.c,t));
    }
    function cell(a,b,c){
      if(!(a.inside||b.inside||c.inside))return;
      const pts=[a,b,c],cut=[],edge=[],low=min(a.p[2],b.p[2],c.p[2]);
      const mat=a.rock&&b.rock&&c.rock?M.rock:o.snow&&low>.29?M.snow:low<-.037?M.soil:M.grass;
      const whole=a.inside&&b.inside&&c.inside;
      if(!whole)for(let i=0;i<3;i++){
        const p=pts[i],q=pts[(i+1)%3];
        if(p.inside)cut.push(p);
        if(p.inside!==q.inside){const v=clip(p,q);cut.push(v);edge.push(v.p);}
      }
      if(edge.length===2)edges.push(edge);
      const land=whole?pts:cut;
      for(let i=2;i<land.length;i++)tri(m,land[0],land[i-1],land[i],mat);
      if(low>=water)return;
      const wetted=[];
      for(let i=0;i<land.length;i++){
        const p=land[i].p,q=land[(i+1)%land.length].p;
        if(p[2]<water)wetted.push(waterPoint(p));
        if((p[2]<water)!==(q[2]<water))wetted.push(waterPoint(blend(p,q,(water-p[2])/(q[2]-p[2]))));
      }
      for(let i=2;i<wetted.length;i++)tri(m,wetted[0],wetted[i-1],wetted[i],M.lake);
    }
    for(let x=-5;x<53;x++)for(let y=-5;y<53;y++){
      if(!inBounds(x+.5,y+.5,-1.13))continue;
      const a=point(x,y),b=point(x+1,y),c=point(x+1,y+1),d=point(x,y+1);
      cell(a,b,c);cell(a,c,d);
    }
    // 岛根越往下，截面越小，按角度合并石层。避免每一段细碎岸线都拉成四十格长的三角形。
    const angle=([x,y])=>Math.atan2(y-24,x-24);
    let upper=[...new Map(edges.flat().map(p=>[angle(p).toFixed(9),p])).values()].sort((p,q)=>angle(p)-angle(q));
    const strata=[[.999,-1.17,.978,162],[.973,-3.87,.91,118],[.955,-6.58,.78,97],
      [.934,-9.6,.68,87],[.887,-12.64,.6,81],[.858,-15.81,.52,73],[.785,-19.4,.38,65],
      [.721,-22.89,.3,58],[.644,-26.51,.21,51],[.571,-29.88,.16,46],[.468,-33.2,.117,38],
      [.363,-36.4,.077,31],[.228,-39.55,.05,21],[.123,-41.76,.02,13]];
    for(const [i,[r,d,k,n]]of strata.entries()){
      const lower=[];
      for(let j=0;j<n;j++){
        const a=(j+hash(i,j)*.51)*tau/n-PI,R=PP.DEST.coastRadius(a,'brook');
        const x=cos(a)*R,y=sin(a)*R;
        const h=height(24+x,24+y)*k+d;
        const s=r+(hash(12+j,27+i)-.47)*(i?.05:.009);
        lower.push([24+x*s,24+y*s,h+(hash(22+i,j)-.5)*(i?1.64:.23)]);
      }
      const next=(a,j)=>j+1<a.length?angle(a[j+1]):j<a.length?tau+angle(a[0]):Infinity;
      let a=0,b=0;
      while(a<upper.length||b<n){
        const p=upper[a%upper.length],q=lower[b%n];
        const v=next(upper,a)<next(lower,b)?upper[++a%upper.length]:lower[++b%n];
        const c=!i?tint(o.moss,'#756951',.54):tint('#56666d','#9a8c78',noise(p[0]*.21,p[1]*.21,36+i));
        m.tri(p,q,v,c,M.rock);
      }
      upper=lower;
    }
    upper.forEach((p,i)=>m.tri(p,upper[(i+1)%upper.length],[23,24,-43.6],'#57656b',M.rock));
  }
  // 连续的枝、根、承重原木和篷绳按真实比例扫一圈，弯折时将上一段的侧向投影到下一段上。
  const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
  function shaft(m,pts,radii,color,mat=M.bark,N=7,cap=true){
    let last,side;
    for(let i=0;i<pts.length;i++){
      const [x,y,z]=pts[i],a=pts[max(i-1,0)],b=pts[min(i+1,pts.length-1)];
      const axis=norm(b[0]-a[0],b[1]-a[1],(b[2]-a[2])/K);
      side=side||norm(...cross(axis,abs(axis[2])>.92?[1,0,0]:UP));
      const f=norm(...cross(axis,side));
      side=norm(...cross(f,axis));
      const r=radii[i],ring=[];
      for(let j=0;j<N;j++){
        const u=tau*j/N,s=sin(u),c=cos(u);
        const n=[side[0]*c+f[0]*s,side[1]*c+f[1]*s,side[2]*c+f[2]*s];
        const p=[x+r*n[0],y+r*n[1],z+r*n[2]*K];
        const ink=dim(color,(mat===M.bark?.9+.14*sin(3.71*j+.1*i):1)*(.963+.088*n[2]));
        ring.push(vertex(p,n,ink));
      }
      for(let j=0;j<N;j++){
        const k=(j+1)%N;
        if(last)quad(m,last[j],last[k],ring[k],ring[j],mat);
        if(cap&&(i===0||i===pts.length-1))m.tri(ring[j].p,ring[k].p,[x,y,z],dim(color,1.15),mat);
      }
      last=ring;
    }
  }
  const pole=(m,a,b,r,R,c,mat=M.bark,N=7)=>shaft(m,[a,b],[r,R],c,mat,N);
  // 岩层分段收拢，台面和迎水面各有自己的法线。钓位落脚面不抖动，边缘有几道退潮痕。
  function stone(m,x,y,z,A,B,h,angle,seed,col,o={}){
    const {moss=0,flat=false,pale=false,N=9}=o;
    const c=cos(angle),s=sin(angle),dx=hash(seed,18)-.5,dy=hash(seed,24)-.5;
    const profile=flat?[[.78,0],[1.03,.55],[.981,.876],[.897,1]]:[[.61,0],[.97,.38],[.9,.71],[.61,.949]];
    let prev;
    for(let i=0;i<profile.length;i++){
      const [r,w]=profile[i],ring=[];
      for(let j=0;j<N;j++){
        const a=tau*(j+.38*hash(seed+j,44))/N;
        const rad=r*(flat?.983+.057*hash(j,seed):.812+.249*hash(j,seed)+.051*hash(j+i,seed));
        const b=cos(a),d=sin(a),u=A*(b*rad+dx*(1-w)*.36),v=B*(d*rad+dy*(1-w)*.28);
        const up=flat&&i===3?0:(hash(seed+7*j,i)-.56)*[.057,.261,.223,.115][i];
        const pt=[x+u*c-v*s,y+u*s+v*c,z-h*(1-w-up)];
        const steep=i===3?(flat?1.47:1.11):i===2?.48:i===1?-.06:-.6;
        const normal=norm((b*c-d*s)/A,(b*s+d*c)/B,steep*K/h);
        let shade=dim(col,.691+.383*w+.097*hash(seed+i,j)-.089*smooth((.1-pt[2])/.49));
        if(moss&&i>=2)shade=tint(shade,moss,smooth((w-.71+hash(seed,j)*.19)/.32)*(.52+.39*hash(j,seed)));
        ring.push(vertex(pt,normal,shade));
      }
      const top=i===3&&moss?(pale?M.snow:M.moss):M.rock;
      for(let j=0;j<N;j++){
        const k=(j+1)%N;
        if(prev)quad(m,prev[j],prev[k],ring[k],ring[j],M.rock);
        if(i===3){
          const p=vertex([x,y,z],UP,moss||dim(col,1.09));
          const apex=q=>flat?vertex(q.p,UP,q.c):q;
          tri(m,apex(ring[j]),apex(ring[k]),p,top);
        }
        if(!i)m.tri([x,y,z-h],ring[j].p,ring[k].p,col,M.rock);
      }
      prev=ring;
    }
  }
  // 朝潭心这一面从水下缓缓拱起。浮游时身高 1.3，如果出水处有直崖，游泳胶囊会先碰墙而无法找到整块落脚面。
  function shelfSkirt(m,x,y,a,b,z,r,c,sign,o){
    const levels=[[.64,z-.073],[.87,1.04],[1.033,.753],[1.246,.251],[1.441,-.193],
      [1.673,-.726],[1.839,-1.872],[1.94,-4.763],[2.034,-5.52]];
    // 水下的花岗岩边缘有两道冲蚀带。保持每条横断面共边，表面颜色沿湿线连续过渡。
    const count=54;
    let prev;
    for(let j0=0;j0<=24;j0++){
      const i=j0/3,k=min(7,roundDown(i)),t=i-k;
      const rad=lerp(levels[k][0],levels[k+1][0],t),h=lerp(levels[k][1],levels[k+1][1],t);
      const ring=[];
      for(let j=0;j<count;j++){
        const angle=tau*j/count,cc=cos(angle),ss=sin(angle);
        const erode=(hash(roundDown(j/2),31)+hash(roundDown((j+1)%count/2),31))*.5-.45;
        const split=smooth(i-5.56),fold=split*(.138*sin(8*angle+sign)+.074*cos(11*angle+i*1.16));
        const l=rad+.062*erode+.071*sin(3*angle+.43)+fold;
        const dx=a*cc*l,dy=b*ss*l,du=dx*cos(r)-dy*sin(r),dv=dx*sin(r)+dy*cos(r);
        const d=-du*sign,middle=smooth((d-.153)/1.25);
        const vug=noise(du*2.41,dv*3.25,63+sign);
        const level=h-(1-middle)*(2.64+.37*i)+.044*erode+(vug-.47)*(.089+.71*smooth(i-5));
        // 最后一圈压入各自脚下的实绘河床，冲深的石脚也不会留下可钻入的缝。
        const H=i>7?lerp(level,min(level,floor(x+du,y+dv)-.83),smooth(i-7)):level;
        const n=norm(-sign*(.32+vug*.17),dv*.137+.08*sin(j)+fold*1.38,.971-.719*smooth(i-5.06));
        const wet=smooth((.562-H)/.938),dark=dim(c,.718+.271*vug-.22*wet);
        const hue=tint(dark,o.snow&&H<0?'#72a576':o.moss,smooth((abs(dv)-.486)/1.31)*.531);
        const seam=.084*sin(4*angle)+.047*cos(7*angle)+.125*(vug-.51);
        const mark=1-smooth(abs(H+.117-seam)/.173);
        const algae=1-smooth(abs(H+1.02-.181*sin(j))/.54);
        let ink=tint(hue,'#cec7a5',mark*.36);
        ink=tint(ink,'#628e50',algae*(.16+.63*smooth((vug-.24)*1.74)));
        ink=tint(ink,'#406964',.646*smooth((-1.47-H)/2.46));
        ink=dim(ink,1+split*(.351*(vug-.5)+.138*cos(i*8.98+angle*9.716)));
        ring.push(vertex([x+du,y+dv,H],n,ink));
      }
      for(let j=0;j<count;j++){
        const next=(j+1)%count;
        if(prev)quad(m,prev[j],prev[next],ring[next],ring[j],M.rock);
      }
      prev=ring;
    }
  }
  function shelvesAt(m,o){
    shelves.forEach(([x,y,a,b,z,r],i)=>{
      const c=i?'#9d998a':'#858f90';
      stone(m,x,y,z,a,b,5.11,r,31+i,c,{N:17,flat:true,pale:o.snow,moss:o.snow?'#dce6ec':0});
      const sign=i?1:-1;
      shelfSkirt(m,x,y,a,b,z,r,c,sign,o);
      for(let j=0;j<8;j++){
        const t=(j-3.58)*.179,u=x-sign*a*2.079*cos(t),v=y+b*1.928*sin(t);
        const h=.63+1.913*hash(i+11,j),w=.336+.486*hash(j+51,i);
        const base=floor(u,v);
        if(base> -2.66)continue;
        stone(m,u,v,min(-1.97,base+h),w,w*.866,h*2.617,r+t,25+i+j,c,{moss:'#628956',N:8});
      }
      // 迎水的平面磨出几条浅色矿脉，夹杂小片斑驳地衣，全部贴在同一水平面上。
      const old=m.sway;
      m.sway=.0001;
      for(let j=0;j<29;j++){
        const t=2.394*j+.313*hash(i,j),dist=.74*sqrt((j+.22)/29),p=[x+cos(t)*a*dist,y+sin(t)*b*dist,z+.007];
        const size=.034+.045*hash(i,j),pigment=o.snow?'#bbcfd5':j%3?tint(c,'#dbd9b9',.34):tint(c,'#505e53',.34);
        const ray=k=>offset(p,t+tau*k/6,size*(.541+.592*hash(j,k%6)));
        for(let k=0;k<6;k++){
          m.tri(p,ray(k),ray(k+1),pigment,M.rock);
        }
      }
      for(let j=0;j<3;j++){
        const a=-1.371+j*.971,p=offset([x,y,z+.008],a,1.221+.11*j);
        for(let k=0;k<7;k++){
          const angle=a+PI+.48*cos(k*2.17+j),q=offset(p,angle,.128+.079*hash(j,k));
          m.tri(p,q,offset(q,angle+PI/2,.034-.004*k),dim(o.snow?'#e1eef3':c,.817),M.rock);
          p[0]=q[0];p[1]=q[1];
        }
      }
      m.sway=old;
      for(const [du,dv,z0,A,B,H]of [[.94,-1.48,.68,1.38,1.23,2.3],[.65,1.96,.43,1.23,.96,1.62],[-.64,-1.88,.26,.71,.91,2.83]]){
        const u=x+du*sign,v=y+dv;
        stone(m,u,v,z0,A,B,H,du,26+du,c,{moss:o.moss,N:11});
      }
    });
  }

  const cedar='#855338',walnut='#603d32',honey='#c68e59',brass='#c98d49',jade='#377e80',cream='#f5dbaf';
  // 每块踏板在横档上独立受力，倒角边、年轮、榫钉沿板本身的走向，弯桥处板端顺岸稍错开。
  function plank(m,y0,y1,x0,x1,x2,x3,z,depth,ink,seed,details=true){
    const low=dim(ink,.74),rim=dim(ink,1.083);
    const p=(a,b,h=0)=>[lerp(lerp(x0,x2,b),lerp(x1,x3,b),a),lerp(y0,y1,b),z+h];
    const corners=(padding,drop)=>[[0,0],[1,0],[1,1],[0,1]].map(([x,y])=>p(lerp(.009*padding,1-.009*padding,x),lerp(.07*padding,1-.07*padding,y),drop));
    const top=corners(1,0),e=corners(0,-.052),base=corners(0,-depth);
    m.quad(...top,ink,M.flat);m.quad(...base,low,M.plank);
    for(let j=0;j<4;j++){
      const k=(j+1)%4;
      m.quad(top[j],top[k],e[k],e[j],j<2?rim:ink,M.flat);
      m.quad(e[j],e[k],base[k],base[j],j%2?low:ink,M.plank);
    }
    if(!details)return;
    const knot=.19+.59*hash(seed,11),side=.37+hash(seed,12)*.26;
    for(let j=0;j<6;j++){
      const v=.12+j*.143,offset=.04+.186*hash(seed,j),end=.65+.29*hash(j,seed+1);
      const grain=dim(ink,j%2?.902:1.062);
      let prev;
      for(let i=0;i<=10;i++){
        const u=lerp(offset,end,i/10),t=(u-knot)*18;
        const bend=(v<side?-1:1)*max(0,1-abs(t))**2*.086;
        const w=v+.034*sin(i*1.21+j*.67+seed)+bend;
        const a=p(u,w,.009),b=p(u,w+.038*sin(.05+.301*i),.009);
        if(prev)m.quad(prev[0],prev[1],b,a,grain,M.flat);
        prev=[a,b];
      }
    }
    if(hash(seed,43)<.53)for(let j=0;j<9;j++){
      const q=t=>p(knot+.032*cos(t),side+.106*sin(t),.012);
      m.tri(q(j*tau/9),q((j+1)*tau/9),p(knot,side,.012),dim(ink,.76),M.flat);
    }
    for(const u of [.087,.913])m.cyl(...p(u,.45,.003),z+.031,.042,.035,'#795847',M.metal,6);
  }
  function jetty(m){
    const pier=(s,v,h)=>[pierX(v)+s*(pierWidth(v)-.216),v,h];
    const rows=[28.75,30.45,32.4,34.64,35.64];
    for(const side of [-1,1]){
      for(let i=0;i<rows.length;i++){
        const y=rows[i],[x]=pier(side,y,0),top=i===4?.824:i?.39+2.03:1.87;
        if(i!==4){
          const z=floor(x,y)-.26;
          pole(m,[x,y,z],[x,y,top],.163,.149,cedar,M.bark,11);
          for(let j=0;j<3;j++)m.cyl(x,y,top-.48+.119*j,top-.38+.119*j,.166,.166,j===1?'#a97849':'#d4af76',M.cloth,7,false);
          m.cyl(x,y,top-.12,top+.017,.167,.141,'#8d573c',M.bark,7,true,'#c1936c');
          for(let k=0;k<2;k++)m.cyl(x+.008*k,y,top+.021+.005*k,top+.025+.005*k,.109-.044*k,.109-.044*k,k?walnut:'#b27c54',M.flat,7);
        }
        if(i){
          const q=rows[i-1];
          pole(m,pier(side,q-.2,.719),pier(side,y+.12,.719),.106,.105,walnut,M.bark,7);
          if(i===2||i===3){
            const rope=[];
            for(let k=0;k<=9;k++)rope.push(pier(side,lerp(q,y,k/9),2.093-.43*sin(PI*k/9)));
            shaft(m,rope,rope.map(()=>.052),'#bd925d',M.cloth,6);
          }
        }
      }
    }
    const n=19,step=(pierV1-pierV0)/n;
    for(let i=0;i<n;i++){
      const a=pierV0+i*step+.008,b=a+step-.016,z=pierZ-.024*hash(i,23);
      const l=hash(i,31)*.076,r=hash(i,24)*.079;
      plank(m,a,b,pierX(a)-pierWidth(a)-l,pierX(a)+pierWidth(a)+r,
        pierX(b)-pierWidth(b)-l,pierX(b)+pierWidth(b)+r,z,.3,
        tint(cedar,honey,.47+.43*hash(44,i)),i);
    }
  }

  function lantern(m,x,y,z,pendant=false){
    const ring=(d,r,R,h,c,material=M.metal)=>m.cyl(x,y,z+d,z+d+h,r,R,c,material,7);
    if(!pendant){
      const base=floor(x,y);
      stone(m,x,y,base+.44,.41,.37,.8,.8,z,'#938672',{N:7,flat:true});
      pole(m,[x,y,base+.26],[x,y,z-.68],.155,.098,walnut);
      for(const q of [-.8,-.92])ring(q,.146,.146,.085,brass);
    }
    ring(-.71,.129,.306,.19,jade);ring(-.56,.296,.395,.142,'#634b37');
    ring(-.431,.39,.38,.061,brass);
    for(let j=0;j<7;j++){
      const a=tau*j/7;
      pole(m,offset([x,y,z-.452],a,.306),offset([x,y,z+.39],a,.369),.026,.022,walnut,M.bark,5);
    }
    ring(-.354,.246,.291,.701,pendant?'#ffd8a1':'#7c6650',pendant?M.glow:M.flat);
    ring(.339,.394,.471,.102,brass);
    ring(.431,.503,.366,.163,'#376963');
    ring(.584,.361,.144,.39,'#437974');
    ring(.953,.174,.097,.077,brass);
    m.ball(x,y,z+1.096,.079,.145,'#eca956',M.metal,3,6);
  }
  // 听瀑亭。四面敞开，檐下是可以站进去的操作区。木撑贴合弓形篷，卷边压一圈蓝绿色包条。
  function pavilion(m,o){
    const roof=(a,b,t=0)=>{
      const c=1-a*a,fold=.089*sin(a*PI*11+b*.71)*(.21+.79*b*b);
      const z=11.45+3.77*c+.82*b*b+.46*a+.43*a*b+.376*cos(PI*a)*b+fold;
      return [31+a*(2.736+.169*b*b),35.96+b*(2.55+.36*a*a),z+t];
    };
    for(const side of [-1,1]){
      const x=31+side*2.044;
      for(const end of [-1,1]){
        const y=end===1&&side<0?37.15:36+end*1.89,z=height(x,y),top=roof(side*.72,end*.65)[2]-.776;
        stone(m,x,y,z+.73,.374,.394,1.13,1,x+y,'#7f7b69',{N:8,flat:true});
        pole(m,[x,y,z+.52],[x,y,top-.06],.203,.15,cedar,M.bark,9);
        for(const dz of [z+.57,z+.88,9.68,9.97,10.57]){
          m.cyl(x,y,dz,dz+.14,.212,.212,dz===9.97||dz===z+.88?brass:walnut,M.metal,7);
        }
        for(const d of [-1,1]){
          const lower=[x,y,9.675],higher=d===1?[x-.74*side,y,11.49]:[x,y-1.14*end,11.42];
          pole(m,lower,higher,.09,.072,'#a96e43');
        }
      }
      const y=36+side*1.89;
      pole(m,[28.43,y,11.09],[33.57,y,11.09],.132,.134,cedar);
      pole(m,[x,33.45,11.27],[x,38.51,11.27],.133,.13,walnut);
    }
    const struts=[-.94,-.68,0,.68,.94];
    for(const b of struts){
      const beam=[];
      for(let i=0;i<=18;i++)beam.push(roof(i/9-1,b,-.126));
      shaft(m,beam,beam.map(()=>.081),honey,M.plank,7);
      for(const sign of [-1,1]){
        const p=roof(sign*.72,b,-.432);
        pole(m,[31+sign*2.044,p[1],11.21],p,.107,.092,cedar);
      }
      if(abs(b)===.68){
        const p=roof(0,b,-.174);
        pole(m,[31,p[1],11.11],p,.134,.126,walnut);
        for(const sign of [-1,1])pole(m,[31,p[1],11.5],roof(sign*.6,b,-.13),.092,.077,honey);
      }
    }
    const fold=(a,b,h=0)=>{
      const p=roof(a,b,h),l=roof(a-.012,b),r=roof(a+.012,b),s=roof(a,b+.012),t=roof(a,b-.012);
      const n=norm((l[2]-r[2])/(K*.066),(t[2]-s[2])/(K*.06),1);
      const c=o.snow?tint('#b5cbd4','#f2f4e8',.39+.46*n[2]):tint('#24656d','#59a8a1',.63+.31*sin(7*PI*a)+.113*cos(b*8));
      return vertex(p,n,c);
    };
    for(let j=0;j<23;j++){
      const a=j*2/23-1,b=a+2/23;
      for(let k=0;k<14;k++){
        const c=k/7-1,d=c+1/7;
        quad(m,fold(a,c),fold(b,c),fold(b,d),fold(a,d),o.snow?M.snow:M.cloth);
      }
      for(const end of [-1,1]){
        const rim=(t,k=0)=>roof(lerp(a,b,t),end,-.49-.27*sin(PI*t)+k);
        for(let i=0;i<4;i++){
          const t=i/4,f=t+.25;
          const ink=j%4===0?'#ebaa62':'#e3c68e';
          m.quad(roof(lerp(a,b,t),end),roof(lerp(a,b,f),end),rim(f,.095),rim(t,.095),j%4===0?'#b34e37':'#204f5a',M.cloth);
          m.quad(rim(t,.095),rim(f,.095),rim(f),rim(t),ink,M.cloth);
        }
      }
    }
    for(const a of [-1,-.943,-.79,.79,.943,1]){
      const rib=[];
      for(let j=0;j<=16;j++)rib.push(roof(a,j/8-1,abs(a)===1?-.067:.025));
      shaft(m,rib,rib.map(()=>abs(a)===1?.105:.032),abs(a)===1?walnut:cream,abs(a)===1?M.bark:M.cloth,6);
    }
    pole(m,[31,35.27,11.73],[31,35.27,15.3],.026,.023,walnut,M.metal,5);
    lantern(m,...lightRoom.bulb,true);
    // 木作台面接在两根外侧承重柱之间，不放挡路的围栏。
    for(const side of [-1,1])for(const sign of [-1,1]){
      const x=31+side*1.39,y=35.2+.517*sign;
      pole(m,[x,y,.92],[x,y,4.23],.146,.127,cedar);
      if(sign<0)pole(m,[x,y-.064,1.91],[31+side*.46,y-.064,4.22],.069,.067,honey);
    }
    for(const y of [34.68,35.72])m.box(29.45,y-.094,3.45,32.55,y+.094,4.16,walnut,M.plank);
    for(let i=0;i<4;i++){
      const v=34.421+i*.391;
      plank(m,v,v+.383,29.23,32.77,29.23,32.77,4.243,.193,i%2?'#bf8a55':'#ae784a',79+i,false);
    }
  }

  // 实物饵箱直接接收准星。盘内从左到右与菜单顺序一致，分别装蚯蚓、蟋蟀、面团和拟饵。
  function tackle(m){
    m.pk(box.pk);
    const bottom=4.25,back=34.67,front=35.72;
    const liner='#234a50';
    function tray(x,y,z,w,d,depth,c,N=4){
      const top=z+depth,profile=[];
      const circle=(x0,y0,k)=>{
        for(let j=0;j<=N;j++){
          const a=(j/N+k)*PI*.5;
          profile.push([x+x0+.079*cos(a),y+y0+.079*sin(a)]);
        }
      };
      circle(w,d,0);circle(-w,d,1);circle(-w,-d,2);circle(w,-d,3);
      const strip=(p,at,h)=>[x+(p[0]-x)*at,y+(p[1]-y)*at,h];
      const walls=[[.944,z],[1,z+.16],[1,top-.07],[.987,top],[.918,top],[.91,z+.14]];
      for(let i=0;i<profile.length;i++){
        const a=profile[i],b=profile[(i+1)%profile.length];
        for(let j=1;j<walls.length;j++){
          const r=walls[j],s=walls[j-1];
          m.quad(strip(a,...s),strip(b,...s),strip(b,...r),strip(a,...r),j>=5?liner:j>=3?brass:c,j>=3?M.metal:M.bark);
        }
        m.tri(strip(a,.91,z+.14),strip(b,.91,z+.14),[x,y,z+.14],liner,M.cloth);
      }
    }
    tray(31,35.195,bottom,1.19,.451,.792,jade);
    const cover=(a,t,d=0)=>[31+a,back-.349*t+d,4.934+t*2.047+d*.99];
    const panel=(x,y,w,h,d,c,mat)=>m.quad(cover(x,y,d),cover(x+w,y,d),cover(x+w,y+h,d),cover(x,y+h,d),c,mat);
    panel(-1.254,.02,2.508,.98,0,liner,M.cloth);
    for(const s of [-1,1]){
      pole(m,cover(s*1.235,.01),cover(s*1.235,1),.067,.063,honey,M.bark,7);
      pole(m,cover(s*1.182,.53,.039),[31+1.182*s,35.17,4.997],.023,.023,brass,M.metal,6);
      pole(m,cover(s*.83,.026),cover(s*1.16,.026),.074,.074,brass,M.metal,7);
      for(const t of [.149,.814])panel(s>0?.063:-1.142,t,1.076,.031,.014,brass,M.cloth);
      m.box(31+s*1.216-.032,34.922,4.41,31+s*1.216+.035,35.5,4.74,'#d99c56',M.metal);
    }
    for(const t of [0,1])pole(m,cover(-1.257,t),cover(1.257,t),.061,.061,honey,M.bark,7);
    for(const s of [-1,1]){
      const x=31+.827*s;
      m.box(x-.11,front-.041,4.561,x+.11,front+.037,5.11,brass,M.metal);
      m.ball(x,front+.043,4.74,.047,.096,walnut,M.metal,3,6);
    }
    m.box(30.66,front-.026,4.394,31.34,front+.037,4.89,cream,M.metal);
    m.box(30.69,front+.036,4.435,31.31,front+.051,4.856,liner,M.cloth);
    const medallion=[31,front+.066,4.631];
    m.tri(plus(medallion,-.214,0,.148),medallion,plus(medallion,-.214,0,-.148),brass,M.metal);
    for(let j=0;j<10;j++){
      const bead=t=>plus(medallion,.058+cos(t)*.159,0,.137*sin(t));
      m.tri(bead(j*tau/10),bead((j+1)*tau/10),medallion,cream,M.metal);
    }
    const palette=['#cf5733','#fac068','#70b5a9'];
    for(let i=0;i<6;i++){
      const a=(-.965+i*.383),q=(t,r=0)=>cover(a+r,t,.084);
      pole(m,q(.108),q(.91),.012,.016,cream,M.flat,5);
      const z=.51+.103*sin(i*1.32);
      const colors=[cream,palette[i%3],cream,palette[i%3]];
      const knots=[[z-.188,.011],[z-.086,.066],[z-.05,.074],[z+.041,.071],[z+.19,.015]];
      for(let j=0;j<4;j++)pole(m,q(knots[j][0]),q(knots[j+1][0]),knots[j][1],knots[j+1][1],colors[j],M.flat,8);
      for(let j=0;j<2;j++)pole(m,q(.268+j*.476,-.059),q(.268+j*.476,.059),.026,.026,honey,M.bark,5);
    }
    for(let j=0;j<3;j++){
      const x=30.42+j*.58;
      m.box(x-.024,34.784,4.387,x+.024,35.608,5.034,honey,M.plank);
    }
    for(const [i,kind]of ['worm','cricket','dough','lure'].entries()){
      const x=31+(i-1.5)*.586,y=35.185;
      m.cyl(x,y,4.417,4.978,.188,.23,'#c58052',M.flat,8);
      m.cyl(x,y,4.935,5.028,.241,.234,'#f0c68e',M.flat,8);
      m.cyl(x,y,5.028,5.056,.205,.202,'#654033',M.soil,8);
      if(kind==='lure'){
        for(let k=0;k<3;k++){
          const a=[x-.116+.108*k,y-.117,5.14],t=plus(a,.044,.273,.12);
          pole(m,a,t,.027,.041,palette[k],M.metal,7);
          for(let l=0;l<3;l++)m.tri(t,plus(t,(l-1)*.082,.112,.126),plus(t,(l-1)*.077,.163,.029),cream,M.cloth);
        }
      }else if(kind==='worm'){
        for(let k=0;k<6;k++){
          const pts=[];
          for(let j=0;j<=5;j++)pts.push([x-.156+.059*j,y+.033*(k-2.5)+.047*cos(k*1.258+j),5.14+.076*sin(j*.81+k)]);
          shaft(m,pts,[.008,.021,.024,.022,.018,.01],k%2?'#b76245':'#d7745a',M.flat,5);
        }
      }else for(let k=0;k<11;k++){
        const a=k*2.399,r=sqrt(k/11)*.168;
        const p=offset([x,y,5.152-r*.489],a,r);
        if(kind==='dough')m.ball(...p,.055,.119,k%3?'#f6d084':'#e3b976',M.flat,3,6);
        else {
          const q=offset(p,a,.109,.127);
          pole(m,p,q,.019,.036,k%2?'#8f562f':'#ae793c',M.flat,5);
          for(const sign of [-1,1])m.tri(p,q,offset(p,a+.68*sign,.067,.138),'#b78d51',M.flat);
        }
      }
    }
    m.pk(0);
  }

  // 岩缝泉沿两个互相错开的岩唇外抛，第一段溅开后从中间黑石两侧分别落入潭水。
  const falls=[
    [15.91,7.096,14.985,16.68,10.39,5.74,1.644,1.864],
    [15.67,9.86,6.16,15.98,12.64,-.21,1.176,1.013],
    [17.816,9.82,6.137,18.282,13.07,-.21,1.218,1.582],
    [19.09,10.01,4.76,20.024,13.06,-.057,.282,.475]
  ];
  function cascade(k,u,t){
    const [x,y,z,X,Y,Z,r,R]=falls[k],d=lerp(r,R,t);
    const l=u*d,v=noise(u*5.07+9,t*.73,61+k),facing=1-smooth(t*1.97);
    const lip=(k===0?1:.3)*facing;
    return [lerp(x,X,t)+l+.083*sin(t*3.14+.73*l)+.13*sin(4*t+u)*u*u,
      lerp(y,Y,t)+(.5-v)*.31-.143*u*u-lip*(u*u*.473+.651),
      lerp(z,Z,t*t*(1.08-.08*t))+.127*cos(4*l+.63*k)+.286*(v-.5)-lip*(u*u*.79+.31*u)];
  }
  function cliff(m,o){
    const walls=[
      [11.71,7.8,23.76,2.52,2.53,9.8],[13.19,8.5,16.88,1.78,2.281,9.45],
      [13.22,10.83,11.81,1.72,2.882,9.12],[12.57,13.54,7.46,2.26,2.13,7.96],
      [13.26,14.63,3.43,1.17,2.427,5.91],[14.31,13.73,1.17,1.286,1.54,4.17],
      [19.32,7.2,18.65,2.09,2.376,10.2],[20.66,9.18,11.47,2.475,2.4,10.67],
      [19.95,10.74,6.11,.964,1.367,6.33],[20.88,12.03,3.1,.853,1.769,4.57],
      [22.21,12.61,1.84,1.731,1.761,5.38],[23.6,11.24,5.8,2.31,1.96,6.838],
      [24.13,10.1,11.5,2.32,1.6,7.91],[16.751,10.03,5.15,.526,.633,4.386],
      [16.516,12.979,.621,.783,.883,3.74],[20.543,13.71,.536,.557,.761,3.19],
      [7.17,24.76,5.66,1.29,1.53,3.58],[9.472,21.5,4.67,1.47,1.751,5.081],
      [38.71,22,3.29,1.65,1.61,4.38],[39.13,20.41,1.74,1.923,1.616,3.37],
      [41.43,11.28,6.76,1.93,1.736,6.06],[43.68,13.08,2.69,1.51,1.984,4.56],
      [42.61,16.76,.679,.772,1.17,3.89],[37.366,16.411,.556,.844,.731,2.09],
      [29.79,15.08,2.46,1.449,1.693,3.41],[30.54,16.55,.583,1.142,1.167,3.784]
    ];
    for(const [i,[x,y,z,w,d,h]]of walls.entries()){
      const seed=27+i*17,angle=hash(i,52)*tau;
      const tone=tint('#53656a','#9b9a87',hash(i,77));
      stone(m,x,y,z,w,d,h,angle,seed,tone,{N:12,moss:o.moss,pale:o.snow});
      for(let j=0;j<3;j++){
        const a=angle+j*2.1,[u,v]=offset([x,y,z],a,w*.872);
        if(u>15&&u<18.47&&v>7.19&&v<10.71)continue;
        const top=floor(u,v),b=.173+.47*hash(i+47,j);
        stone(m,u,v,top+b*2.76,b*1.61,b*1.19,b*4.77,a,seed+j,tone,{N:8,moss:top>-.3?o.moss:0,pale:o.snow});
      }
    }
    for(let k=0;k<falls.length;k++){
      const n=k===3?6:21,point=(u,t)=>{
        const p=cascade(k,u,t),a=cascade(k,u,t-.004),b=cascade(k,u,t+.004);
        const normal=norm(.51*sin(u*11),a[2]-b[2],(b[1]-a[1])*K);
        const thread=noise(u*13,t*1.83,48+k),foam=smooth((t-.621)/.395);
        const c=tint('#508d99','#defff4',.268+thread*.544+.43*foam+.107*abs(u));
        return vertex(p,normal,c);
      };
      for(let i=0;i<n;i++)for(let j=0;j<9;j++){
        const a=2*i/n-1,b=a+2/n,u=j/9,v=(j+1)/9;
        quad(m,point(a,u),point(b,u),point(b,v),point(a,v),M.water);
      }
      if(k===0){
        for(let j=0;j<20;j++){
          const a=j/10-1,b=a+.101;
          const p=(u,v)=>[16.7+u*1.93,9.77+v*.686+.083*cos(u*8),6.118+.132*sin(u*7)-.167*v*v];
          m.quad(p(a,0),p(b,0),p(b,1),p(a,1),'#b7e5de',M.water);
        }
      }
    }
  }
  function wave(m,x,y,z,a,r,w,h,tint,n=11){
    let prev;
    for(let j=0;j<=n;j++){
      const s=j/n,b=a+s*h,c=cos(b),d=sin(b),q=w*(.083+.917*sin(PI*s));
      const pt=[x+c*r,y+d*r*.54,z];
      const outer=plus(pt,c*q,d*q*.56,.013);
      if(prev)m.quad(prev[0],prev[1],outer,pt,tint,M.flat);
      prev=[pt,outer];
    }
  }
  function spray(m,t){
    for(let k=0;k<falls.length;k++){
      const [,,,X,Y,Z,,R]=falls[k];
      const z=k?.062:6.178;
      const n=k===3?5:24;
      for(let i=0;i<n;i++){
        const start=(t*(.642+.52*hash(k+17,i))+hash(k+47,i))%1;
        const u=2*(i+.718*hash(k,i))/n-1,span=.087+.156*hash(41+k,i);
        const d=(.017+.048*hash(k+13,i))*sin(start*PI)*min(1,2*R);
        if(d<.002)continue;
        const pt=(x,s)=>plus(cascade(k,x,s),0,.054,.042);
        const a=start*(1-span),l=a+span;
        const q=pt(u,a),r=pt(u,l),b=pt(u-d,(l+a)*.5),c=pt(u+d,(l+a)*.5);
        m.quad(q,b,r,c,i%3?'#e3ffff':'#b2ede6',M.flat);
      }
      const foam=j=>[X+R*(j-.5)*2.047,Y+.238*sin(j*8.7),z+.073*sin(4*j+t*2.44)];
      for(let j=0;j<14;j++){
        const a=j/14,b=a+.074,x=foam(a),y=foam(b),f=.253+.066*sin(t*1.6+j*1.3);
        const v=plus(x,0,f,.214+f),w=plus(y,0,f,.228+f);
        m.quad(x,y,w,v,'#e1fdfa',M.water);
        m.quad(v,w,plus(y,0,f*2.64,-.072),plus(x,0,f*2.513,-.078),'#c1e6ed',M.water);
      }
      for(let j=0;j<(k===3?6:16);j++){
        const seed=29*k+j,life=(t*(.66+.62*hash(seed,16))+hash(seed,12))%1;
        const a=hash(seed,19)*PI,u=X+R*(hash(seed,43)-.5)*1.721;
        const x=u+.54*cos(a)*life,y=Y-.19+.93*sin(a)*life;
        const s=sin(PI*life),h=z-.046+s*(.2+hash(j,k)*.99);
        if(s>.12){
          const r=.041*s;
          m.tri([x-r,y,h],[x+r,y,h],[x,y,h+s*.19],'#cceef2',M.flat);
          m.tri([x,y+r,h],[x,y-r,h],[x,y,h+s*.19],'#eaf5ec',M.flat);
        }
        const radius=.18+life*(k?.97:.43);
        if(s>.033)wave(m,u,Y,z+.021*s,a*.39,radius,.11*s,2.53,j%2?'#e5fff7':'#a1d6d7',6);
      }
    }
  }

  // 枝叶的风权重独立于树干。从叶柄到叶尖逐渐松开，成丛的叶片按弧面卷曲。
  function lance(m,p,angle,reach,w,h,bend,ink,sw=.52,mat=M.leaf){
    const c=cos(angle),s=sin(angle),root=m.sway;
    const q=(t,v,k)=>[p[0]+reach*c*t-s*v,p[1]+reach*s*t+c*v,p[2]+h*t+bend*sin(PI*t)+k];
    const low=dim(ink,.704),high=dim(ink,1.106),n=norm(-c*h,-s*h,reach*K);
    const a=vertex(p,n,low),b=vertex(q(.453,-w,0),norm(...blend(n,[s,-c,.47],.34)),ink);
    const d=vertex(q(.531,w,.04*w),norm(...blend(n,[-s,c,.47],.34)),ink);
    const t=vertex(q(1,0,0),n,high),k=vertex(q(.47,0,w*.67),n,high);
    m.sway=sw;
    tri(m,a,b,k,mat);tri(m,a,k,d,mat);tri(m,b,t,k,mat);tri(m,k,t,d,mat);
    // 四面依次为柄左、柄右、尖左、尖右。柄点保留母枝权重。
    if(sw>0){
      const i=m.w.length-12;
      m.w[i]=m.w[i+3]=max(.001,root);
      m.w[i+7]=m.w[i+10]=sw*1.42;
    }
    m.sway=root;
  }
  function foliage(m,p,r,h,ink,seed,o,detail=1){
    const old=m.sway,n=detail?11:8,upper=dim(ink,1.19),low=dim(ink,.682);
    const pale=o.snow;
    m.sway=.245;
    let prev;
    const bands=[[-.81,.414],[-.46,.831],[.047,.997],[.601,.787],[.877,.5]];
    for(const [i,[dz,width]]of bands.entries()){
      const ring=[];
      for(let j=0;j<n;j++){
        const a=tau*(j+.073*i+.271*hash(j,seed))/n;
        const b=sin(3*a+seed)+.84*sin(5*a-2.55*seed);
        const w=width*(.947+.094*b+.134*hash(i+j,seed+71));
        const z=dz+.243*(hash(i*9+j,seed+31)-.5);
        const t=offset(p,a,w*r,z*h);
        const normal=norm(cos(a)*width,sin(a)*width,z*1.26+.094*b);
        const paint=pale&&i>=3?tint('#b4c8d5','#edf5ee',z+.12*hash(seed,j)):tint(low,upper,(z+.876)*.522+.17*hash(i,j));
        ring.push(vertex(t,normal,paint));
      }
      for(let j=0;j<n;j++){
        const k=(j+1)%n;
        if(prev)quad(m,prev[j],prev[k],ring[k],ring[j],pale&&i===4?M.snow:M.leaf);
        if(!i)tri(m,ring[k],ring[j],vertex(plus(p,0,0,-.96*h),[0,0,-1],low),M.leaf);
        else if(i===4)tri(m,ring[j],ring[k],vertex(plus(p,0,0,h),UP,pale?'#ecf2f7':upper),pale?M.snow:M.leaf);
      }
      if((i===1||i===2||i===3&&detail>1)&&detail){
        const old=m.sway;
        for(let j=0;j<n;j++){
          const {p:q,n:normal,c:col}=ring[j],a=Math.atan2(normal[1],normal[0]);
          const len=r*(.153+.171*hash(j+seed,i)),angle=a+.42*sin(seed+j);
          // 紧贴主冠的偏心小叶簇，外圈缺口和明度随光面变化，避免锯齿围成整圆。
          const core=offset(q,angle,len*.274,len*(.461*normal[2]-.144));
          const tip=offset(core,angle,len*.413,len*(.679*normal[2]+.314));
          const v=vertex(tip,norm(...blend(normal,UP,.27)),dim(col,1.026));
          const N=detail>1?6:4;
          let edge;
          m.sway=.291;
          for(let k=0;k<=N;k++){
            const b=k*tau/N,rr=len*(.676+.425*hash(k%N+seed,j));
            const t=offset(offset(core,angle+PI/2,rr*cos(b),rr*sin(b)*1.361),angle,-len*.64,-len*normal[2]);
            const nn=norm(...blend(normal,[cos(a+PI/2)*cos(b),sin(a+PI/2)*cos(b),sin(b)],.39));
            const u=vertex(t,nn,dim(col,.911+.15*sin(b)+.091*hash(k%N,j)));
            if(edge)tri(m,v,edge,u,M.leaf);
            edge=u;
          }
          // 高光边缘才伸出单片叶，叶柄留在母枝。下层枝叶压暗，避免背光面全变成亮绿。
          if(detail===2&&!pale&&i<3&&(j+seed)%3===0){
            const ink=tint(col,upper,.381),size=len*.38;
            for(const sign of [-1,1]){
              const d=a+sign*.836;
              lance(m,tip,d,size*(sign>0?1.34:1.04),size*.337,
                size*(-1.56+.576*sin(j)),size*.46,ink,.48);
            }
          }
        }
        m.sway=old;
      }
      prev=ring;
    }
    m.sway=old;
  }
  function willow(m,p,r,h,seed,c,low){
    const count=10;
    for(let j=0;j<count;j++){
      const a=tau*(j+.14*hash(j,seed))/count,b=.72+.13*hash(j,seed+41);
      const q=offset(p,a,r*b,-h*.285);
      const d=min(q[2]-low,h*(1.12+1.821*hash(j,seed+29)));
      if(d<1.12)continue;
      const lateral=.353+.27*hash(seed,j),w=m.sway;
      m.sway=.578;
      let last=q;
      for(let k=1;k<=7;k++){
        const t=k/7,f=offset(q,a+.36*sin(3*t+j),lateral*sin(2.4*t)+.16*t,-d*t);
        const edge=offset(last,a+PI*.46,.047*(1.42-t));
        m.tri(last,edge,f,dim(c,.74),M.leaf);
        for(const side of [-1,1]){
          const reach=(.142+.122*hash(j,k))*(1.161-t*.47);
          lance(m,f,a+side*(1.21+.347*sin(k+j)),reach,reach*.287,-.37-.43*hash(k,seed),.081,dim(c,.9+.145*t),.617+.332*t);
        }
        last=f;
      }
      m.sway=w;
    }
  }
  const trees=[
    // u、v、树种、主枝最高点、树冠半径、主枝倾向。近岸大树按站位手工避开镜头。
    [16.73,39.71,'willow',17.36,4.31,-.443],[15.837,33.32,'dogwood',13.18,2.68,-.79],
    [8.183,25.71,'willow',16.26,4.04,-.376],[8.68,30.09,'birch',15.28,2.82,-1.51],
    [6.21,17.56,'pine',18.44,2.42,.39],[9.088,15.7,'maple',15.67,3.67,.15],
    [20.71,8.73,'pine',14.6,2.37,1.22],[25.33,11.38,'dogwood',12.62,3.57,1.63],
    [28.82,13.89,'willow',12.92,3.54,1.27],[35.33,12.51,'birch',16.24,2.94,-.316],
    [37.632,24.14,'maple',18.46,3.93,-2.41],[39.83,32.64,'pine',18.28,2.67,-1.53],
    [36.43,38.54,'dogwood',11.85,2.87,1.76],[30.54,42.33,'birch',20.12,3.36,1.863],
    [18.86,43.871,'dogwood',19.13,3.14,2.69],[17.184,45.384,'pine',17.73,2.227,2.861],
    [13.23,42.14,'pine',20.144,2.97,-.736],[10.134,38.771,'maple',12.29,3.346,-2.71],
    [8.754,35.51,'pine',14.871,2.046,2.71],[5.917,33.861,'pine',19.284,2.512,.61],
    [4.39,26.78,'pine',13.234,2.932,2.61],[5.84,22.384,'birch',17.89,3.38,1.43],
    [4.024,14.008,'pine',21.61,2.992,2.861],[9.577,10.71,'pine',12.31,2.181,-1.76],
    [11.685,7.213,'pine',17.4,2.7,1.73],[17.964,5.33,'pine',15.683,2.06,2.09],
    [20.847,4.28,'maple',11.85,2.937,.33],[25.161,7.431,'pine',17.61,2.342,-.53],
    [27.82,4.886,'pine',20.76,2.664,-.97],[31.471,7.464,'pine',15.314,1.75,1.748],
    [34.023,6.357,'birch',16.06,2.053,1.94],[38.512,9.919,'pine',18.01,2.864,.28],
    [41.179,11.338,'pine',16.316,2.27,-1.97],[44.32,20.674,'pine',15.798,2.347,-.963],
    [42.71,25.23,'dogwood',11.721,2.45,-.311],[43.823,29.434,'birch',16.869,2.462,1.8],
    [40.267,35.841,'pine',20.5,2.424,1.12],[33.931,42.172,'pine',14.46,2.11,2.94],
    [28.77,45.461,'pine',18.367,2.271,-1.95]
  ];

  function pine(m,p,h,r,seed,a,o,near){
    const bark='#674e41',c=seed%2?'#42745e':'#386a60';
    const tilt=(.39+.91*hash(seed,73)),center=t=>offset(p,a+.25*sin(5*t),tilt*t*t,h*t);
    const stem=[plus(p,0,0,-1.3),center(.217),center(.57),center(.887),center(1.031)];
    shaft(m,stem,[.393,.236,.156,.067,.015],bark,M.bark,8);
    // 以同一根侧枝作深色下层针叶和亮色迎光扇的中脊。梢顶逐段收细成针尖。
    const tiers=near?11:9;
    for(let i=0;i<tiers;i++){
      const level=i/tiers,start=.298+.714*level,base=center(start),n=6-(i>6?1:0);
      const ink=dim(c,.792+.384*level);
      const R=r*(1-.919*level**1.63),old=m.sway;
      for(let j=0;j<n;j++){
        const b=seed*1.326+i*2.461+j*tau/n+.21*hash(j+7,seed+i);
        const len=R*(.697+.36*hash(j+seed,i));
        const root=plus(base,0,0,.421*sin(2*i+j*3)*len/r);
        const pitch=-.64+.381*hash(i,j+seed)+.69*level**2;
        const tip=offset(root,b,len,pitch*len);
        const mid=offset(root,b,len*.57,(pitch*.82-.293)*len);
        if(i<3)shaft(m,[root,mid],[.057,.024],bark,M.bark,4,false);
        const ridge=plus(mid,0,0,len*.66),baseCol=dim(ink,.661+.14*hash(i,j));
        const top=dim(ink,1.048+.19*hash(j,i)),lit=o.snow?'#e1eef1':top;
        m.sway=.148;
        for(const sign of [-1,1]){
          const side=offset(root,b+sign*.524,len*.806,(pitch-.48)*len);
          const under=plus(mid,0,0,-.23*len);
          const normal=norm(cos(b+sign*.28),sin(b+sign*.28),1.48);
          m.triN(root,side,ridge,normal,normal,UP,ink,baseCol,lit,M.leaf);
          m.triN(tip,ridge,side,normal,UP,normal,top,lit,baseCol,M.leaf);
          m.tri(side,under,tip,dim(baseCol,.946),M.leaf);m.tri(side,under,root,baseCol,M.leaf);
          for(let k=0;k<(near?4:2);k++){
            const t=.236+.207*k;
            const q=blend(root,tip,t),h=len*(.55-.57*t);
            const u=offset(q,b+sign*.874,h*1.26,-h*.686);
            const v=offset(q,b+sign*1.12,h*.666,h*.288);
            const l=blend(q,ridge,.429),end=blend(q,tip,.51);
            const shade=dim(ink,.9+.26*hash(i*6+j,k));
            m.triN(l,v,u,UP,normal,normal,lit,shade,shade,M.leaf);
            m.triN(end,v,u,normal,UP,normal,shade,lit,shade,M.leaf);
          }
        }
        m.sway=old;
      }
    }
    for(let j=0;j<9;j++){
      const q=center(.926+.0063*j);
      lance(m,q,a+j*2.419,r*(.177-.014*j),.084,h*.071,.049,o.snow?'#dce6ec':dim(c,1.177),.27);
    }
  }
  function tree(m,p,h,r,seed,a,sp,o,near){
    const weep=sp==='willow',bloom=sp==='dogwood',birch=sp==='birch';
    const wood=birch?'#bbb09b':weep?'#655247':'#71523c';
    const color=o.winter?'#747c6c':o.autumn?(weep?'#bfa147':birch?'#deac50':bloom?'#cc6642':'#bd4930')
      :o.spring?(bloom?'#efa8a5':birch?'#adc65b':weep?'#a4c85d':'#d98451')
      :bloom?'#709546':birch?'#7fa85a':weep?'#7da64e':seed%3?'#cb6947':'#9fa24c';
    const base=weep?.51:birch?.228:.353;
    const lean=(weep?.94:birch?.587:.71)*(.774+.613*hash(seed,32));
    const at=t=>{
      const q=offset(p,a+.511*sin(t*5.29+seed*.34),r*lean*(.217*t+.093*t*t+.073*sin(t*4.57)),h*t);
      return offset(q,a+1.82,.237*sin(t*8.41)*lean);
    };
    shaft(m,[plus(p,0,0,-1.31),at(.093),at(.247),at(.381),at(.626),at(.812),at(.962)],
      [1.62,1.19,.994,.881,.642,.459,.22].map(t=>base*t),wood,M.bark,near?11:8);
    if(birch)for(let k=0;k<13;k++){
      const t=.076+k*.0446,b=k*2.24+seed,q=at(t),w=base*(1.21-.922*t);
      m.tri(offset(q,b-.641,w,.257),offset(q,b+.886,w,.071),offset(q,b,w*1.06,-.186),'#685444',M.flat);
    }
    for(let j=0;j<(near?6:4);j++){
      const b=a+j*2.396,reach=(.79+.67*hash(seed,j))*(weep?1.36:.89);
      const [x,y]=offset(p,b,reach),z=floor(x,y);
      if(abs(p[2]-z)>2.18||pathDistance(x,y)<.97)continue;
      shaft(m,[plus(p,0,0,1.49),offset(p,b+.166,reach*.381,.249),[x,y,z-.18]],
        [base*.66,base*.489,.034],wood,M.bark,near?7:5);
    }
    const total=near?weep?8:7:5;
    for(let j=0;j<total;j++){
      const b=a+2.401*j+.143*hash(seed,j),t=j/total;
      const start=.272+.311*t+.079*hash(seed,j);
      const root=at(start),reach=(.926-.528*t)*r*(.732+.276*hash(j,seed));
      const q=offset(at(.649+.351*t),b,reach,h*.076*sin(j*2.3));
      const fork=offset(blend(root,q,.52),b-1.267,.113*r,.32);
      if(pathDistance(...fork)<1.18)fork[2]=max(fork[2],floor(fork[0],fork[1])+8.66);
      const node=offset(blend(fork,q,.588),b+.441,.09*r,.267);
      const mid=offset(node,b+1.35,.317*r,1.44);
      const trunk=offset(blend(root,fork,.436),b+.521,.066*r,.439);
      shaft(m,[root,trunk,fork,node,q],[base*.669,base*.561,base*.376,base*.182,base*.058],wood,M.bark,near?7:5);
      if(near){
        pole(m,node,mid,base*.237,.024,wood,M.bark,5);
        const branch=offset(fork,b-1.071,.201*r,.412);
        shaft(m,[fork,branch,offset(branch,b+.113,.229*r,1.427)],
          [base*.29,base*.136,.026],wood,M.bark,5);
      }
      const w=r*(.436+.142*hash(j,seed+3)),height=w*(.944+.25*hash(j,seed+9));
      const ink=dim(color,.873+.173*hash(seed+5,j)+.138*t);
      foliage(m,q,w,height,ink,seed+j,o,near?2:1);
      if(near&&j%2===0)foliage(m,mid,w*.631,height*.69,dim(ink,1.064),seed+23+j,o,1);
      if(weep&&(!o.winter||j%3===1)){
        const low=pathDistance(q[0],q[1])<1.69?9.72:2.38;
        willow(m,q,w,height,seed+j,dim(ink,.947),low);
      }
    }
    foliage(m,at(1),r*.617,r*.596,dim(color,1.141),seed+74,o,near?2:0);
  }
  function grove(m,o){
    const roots=[];
    trees.forEach(([x,y,sp,h,r,a],i)=>{
      const p=[x,y,floor(x,y)],near=i<15,seed=31+i*19;
      m.pk(PP.DEST.PK.tree+roots.length);
      if(sp==='pine')pine(m,p,h,r,seed,a,o,near);
      else tree(m,p,h,r,seed,a,sp,o,near);
      roots.push([x,y,sp,p[2]]);
      m.pk(0);
    });
    PP.DEST.restoreTrees('brook',roots);
  }

  function bud(m,p,size,a,ink,seed,N=5){
    const c=cos(a),s=sin(a),old=m.sway,n=norm(.463*c,.463*s,1);
    const low=tint(ink,'#b35b4f',.27),high=tint(ink,'#fff5de',.31);
    m.sway=.413;
    for(let j=0;j<N;j++){
      const t=tau*(j+.042*hash(seed,j))/N;
      const q=(u,r,z)=>vertex(offset(p,u,r*size,(z-.51*r*cos(a-u))*size),n,r>.54?high:low);
      const f=q(t,.076,0),u=q(t-.531,.642,.254),v=q(t+.532,.674,.28);
      const b=q(t-.26,.991,.678),d=q(t+.24,1,.706);
      tri(m,f,u,b,M.flat);tri(m,f,b,d,M.flat);tri(m,f,d,v,M.flat);
      m.tri(offset(p,t,.263*size,.133*size),offset(p,t+tau/N,.267*size,.133*size),plus(p,0,0,size*.643),
        j%2?'#ffd36b':'#ed9e38',M.flat);
    }
    m.sway=old;
  }
  function meadow(m,o){
    const colors=o.spring?['#f9e0cd','#ef9d90','#f9c3ce','#c497dd','#faf2c5']:
      o.autumn?['#efba4b','#d87542','#ec8b39','#f2cf81','#e59786']:['#f0dfc8','#f4b14e','#ec8f81','#bd97dc','#799cd5'];
    const busy=(x,y,r)=>dens.some(([u,v])=>hypot((x-u)*.81,y-v)<1.48+r)||
      lamps.some(([u,v])=>hypot(x-u,y-v)<.393+r)||onPier(x,y,r)||ledge(x,y,r)||
      abs(x-31)<2.184+r&&abs(y-36)<2.031+r||abs(x-24)<2.35+r&&y>45-r;
    const old=m.sway;
    // 草丛追随林缘明暗，不把每片草均匀撒在正道上。小径有浅色石英碎砾和零星落叶。
    for(let i=0;i<2940;i++){
      const x=2.25+44*hash(i,51),y=8.13+37.5*hash(i,62);
      const z=floor(x,y),r=pathDistance(x,y);
      if(z<.135||busy(x,y,.14)||!inBounds(x,y,.65))continue;
      const near=x>8.2&&x<39.4&&y>20.5;
      if(r<.833){
        if(i%2&&r>.28){
          const ink=tint('#baa181','#dfc696',hash(i,43));
          const a=hash(i,72)*tau;
          for(let j=0;j<2;j++){
            const u=x+j*.159*cos(a),v=y+j*.184*sin(a),p=[u,v,floor(u,v)+.036];
            const rad=hash(i+j,21)*.057+.042;
            for(let k=0;k<5;k++){
              const t=k*tau/5,q=(b)=>offset(p,b,rad,-.051);
              m.tri(q(t),q(t+tau/5),p,ink,M.rock);
            }
          }
        }
        continue;
      }
      const patch=noise(x*.572,y*.546,94),edge=r<1.973;
      if(patch<.327&&!edge||!near&&i%2||o.snow&&i%3)continue;
      const c=tint(...o.grass,.361+.316*patch),height=(edge?.316:.231)+.78*patch;
      const shadow=dim(c,.62),tip=dim(tint(c,'#ded372',.236),1.081);
      const count=edge?7:near?5:3;
      const top=[x,y,z-.054];
      m.sway=.366;
      for(let j=0;j<count;j++){
        const a=j*2.38+3.14*hash(i,23),l=.101+.146*hash(i,j),r=.018+.083*hash(i+63,j);
        const p=offset(top,a,r),q=offset(p,a,l,height*(.443+.456*hash(46+i,j)));
        const n=norm(cos(a),sin(a),.68);
        const tail=offset(p,a+1.4,.071);
        m.triN(p,tail,q,n,n,UP,shadow,shadow,tip,M.leaf);
        m.w[m.w.length-3]=m.w[m.w.length-2]=.011;
      }
      m.sway=old;
    }
    const clusters=[
      [21.2,41.03,.98,1.02,2],[26.56,41.867,.82,.91,4],[19.68,38.79,.952,1.15,3],
      [27,39.85,1.477,.722,1],[29.532,40.22,.797,1.1,2],[32.52,39.33,.961,.791,0],
      [18.187,33.71,1.65,.873,1],[14.83,31.68,.92,.84,2],[12.927,28.12,.743,1.454,4],
      [10.21,22.493,.77,.868,0],[10.147,30.65,.827,1.41,1],[16.05,37.34,1.64,.951,4],
      [35.28,32.506,.61,1.24,3],[38.21,27.037,.87,1.651,1],[34.91,22.156,.815,.941,0],
      [32.371,30.119,.915,.967,2],[19.68,32.796,.87,.571,0],[26.832,33.71,1.316,.849,1],
      [25.67,12.813,1.27,.657,1],[28.157,14.384,1.51,.877,2],[34.22,16.85,1.223,.873,3]
    ];
    if(!o.snow)for(const [k,[u,v,w,d,tone]]of clusters.entries()){
      for(let j=0;j<(o.winter?4:14);j++){
        const a=2.399*j+hash(k,27)*tau,r=sqrt((j+.131)/14),x=u+cos(a)*r*w,y=v+sin(a)*r*d;
        const p=[x,y,floor(x,y)-.072],h=.83+.811*hash(k,j+44)+.58*(1-r);
        if(p[2]<.01||busy(x,y,.183)||pathDistance(x,y)<.73)continue;
        const c=tint(...o.grass,.47+.36*hash(j+71,k));
        const q=offset(p,a,.189,h);
        for(let l=0;l<4;l++)lance(m,p,a+l*2.39,.269+.11*hash(k+j,l),.084,.232+h*.117,.378,c,.391);
        m.sway=.261;
        pole(m,p,q,.021,.013,dim(c,.873),M.leaf,3);
        m.sway=old;
        const size=.129+.153*hash(k+72,j);
        if(o.winter)lance(m,q,a,size*.38,.053,.191,.063,'#c8a265');
        else bud(m,q,size,a,colors[j%5?tone:(tone+1)%colors.length],12+k+j);
      }
    }
    m.sway=old;
  }

  // 浅滩的香蒲、睡莲和河底的苦草。保留三处抛竿扇面和游泳通道。
  function openChannel(x,y){
    return spots.some(({u,v,yaw})=>{
      const a=(x-u)*cos(yaw)+(y-v)*sin(yaw),b=-(x-u)*sin(yaw)+(y-v)*cos(yaw);
      return a>-.71&&a<7&&abs(b)<1.318+a*.218;
    });
  }
  function lily(m,p,r,c,seed,o){
    const old=m.sway,a=seed*2.47,mid=vertex(p,UP,dim(c,.71));
    m.sway=.037;
    const at=j=>{
      const b=a+.18+j*(tau-.36)/11;
      const q=offset(p,b,r*(.924+.121*hash(seed,j)),.038+.043*sin(3*b));
      return vertex(q,norm(-.22*cos(b),-.22*sin(b),1),dim(c,.861+.19*hash(seed,j)));
    };
    for(let j=0;j<11;j++)tri(m,mid,at(j),at(j+1),M.leaf);
    if(seed%5===1&&r>.282&&!o.winter){
      const top=offset(p,a+PI,.087,.253);
      pole(m,p,top,.021,.026,c,M.leaf,5);
      for(let j=0;j<13;j++){
        const t=a+2.39*j;
        lance(m,top,t,j<7?.216:.133,.067,j<7?.234:.43,.041,j<7?'#f2a798':'#fff2d7',.19,M.flat);
      }
      m.ball(...plus(top,0,0,.121),.067,.171,'#e5ad44',M.flat,3,6);
    }
    m.sway=old;
  }
  function riverbed(m,o){
    const old=m.sway;
    for(let i=0;i<3510;i++){
      const x=9.66+35.8*hash(i+91,38),y=11.41+22.4*hash(i+23,69),z=floor(x,y);
      if(z>.28||onPier(x,y,.17)||openChannel(x,y)||ledge(x,y,.45))continue;
      const wet=z<-.894,wave=noise(x*.478,y*.421,6),dapple=noise(x*.806,y*.693,16);
      if(wet&&z< -2.4)continue;
      if(!wet&&wave>.535&&i%2){
        const p=[x,y,z-.094],c=o.winter?'#c2a570':tint('#437345','#c3b450',dapple);
        for(let j=0;j<6;j++){
          const a=i*.47+j*2.393,h=1.06+hash(32+i,j)*1.569;
          lance(m,p,a,.167+.461*hash(i,j),.057,h,.341,dim(c,.814+.26*hash(i+23,j)),.44);
        }
        if(i%3===1){
          const q=offset(p,i,.23,2.14+hash(i,41)),r=offset(q,i,.047,.593);
          m.sway=.329;
          pole(m,p,q,.024,.018,c,M.leaf,4);
          pole(m,q,r,.062,.056,'#93522f',M.bark,6);
          pole(m,r,plus(r,0,0,.17),.017,.009,'#dbac72',M.flat,4);
          m.sway=old;
        }
      }else if(wet&&wave>.414&&dapple>.26&&i%2){
        const h=min(.64+1.743*wave,-z-.162),p=[x,y,z-.073];
        const tone=tint('#337969','#abbd51',wave*.52+dapple*.48);
        m.sway=.096;
        for(let j=0;j<5;j++){
          const a=i*.46+2.39*j,l=h*(.412+.623*hash(i,j));
          let prev;
          for(let k=0;k<=4;k++){
            const b=k/4,q=offset(p,a+.614*b,.293*b,l*b),w=.037*(1.18-.99*b*b);
            q[0]+=.124*sin(b*5.11+i)*b;q[1]+=.32*b*b;
            const c=tint(dim(tone,.46),tone,b);
            const u=offset(q,a+1.57,w),v=offset(q,a-1.57,w);
            if(prev)m.quad(prev[0],prev[1],u,v,c,M.leaf);
            prev=[v,u];
          }
        }
        m.sway=old;
      }else if(i%3===0&&z> -2.9){
        const r=.087+.251*hash(i,71);
        stone(m,x,y,z+r*.999,r*1.083,r*.728,r*2.246,hash(i,83)*tau,i,
          tint('#747d78','#aeab9d',dapple),{N:6});
      }
    }
    for(const [x,y]of [[16.51,28.63],[19.07,30.25],[26.42,30.13],[30.63,27.9],[32.23,22.01],[14.14,21.68],[23.12,15.11]]){
      if(o.snow)break;
      for(let j=0;j<9;j++){
        const r=.247+.194*hash(x,j),a=(j+x)*2.398,d=.236+.44*sqrt(j);
        const u=x+d*cos(a),v=y+d*sin(a);
        if(floor(u,v)<-.8&&!openChannel(u,v)&&!onPier(u,v,.6))
          lily(m,[u,v,.083+.046*hash(j,y)],r,tint('#558959','#8fa94b',hash(y,j)),j+11,o);
      }
    }
    // 潭心留一条透亮的沙道，弯道外侧堆出深浅不一的磨圆砾层。
    for(const [j,[x,y,r]]of [[15.54,20.21,1.34],[19.05,17.89,.81],[25.669,16.75,.997],
      [29.91,20.1,1.158],[28.91,26.73,.911],[17.382,27.38,.74],[18.97,29.137,1.71]].entries()){
      for(let i=0;i<16;i++){
        const a=2.4*i+hash(j,i),b=r*sqrt(i/6),u=x+cos(a)*b,v=y+sin(a)*b;
        const z=floor(u,v),w=r*lerp(.567,.141,sqrt(i/16))*(.677+.387*hash(j,31+i));
        if(z> -1.68||openChannel(u,v)||onPier(u,v,.32))continue;
        const h=w*(1.068+.42*hash(i+31,j));
        stone(m,u,v,z+h,w,w*.707,h*2.42,a,27+i+j,tint('#6e7779','#b8b9a7',hash(i,j+11)),{N:7,moss:i%3?0:'#7b9d61'});
      }
    }
    submergedGarden(m,o);
  }
  // 深水区植被落在卵石滩边。只沿水流方向留长叶，根部折向石缝，远离树桩和主潭洄游线。
  const beds=[
    [15.579,22.929,.587,2.717],[16.114,20.838,.773,2.461],[15.432,19.382,.48,1.47],
    [17.865,17.038,.598,2.011],[20.439,16.661,.793,2.553],[22.093,15.557,.554,2.846],
    [23.888,16.413,.697,3.178],[25.919,17.316,.68,2.084],[28.333,18.548,.577,2.641],
    [29.943,21.632,.867,3.137],[30.368,23.861,.626,3.015],[30.628,26.987,.825,2.918],
    [28.938,27.808,.518,2.944],[26.123,28.897,.827,2.751],[19.133,28.899,.673,2.697],
    [16.528,26.406,.75,1.986],[14.833,25.259,.796,2.347]
  ];
  function submergedGarden(m,o){
    const old=m.sway;
    for(const [i,[x,y,R,H]]of beds.entries()){
      // 苦草的心叶比外圈短，沿水流弯曲，叶缘分明暗两色。
      const flow=.617+.721*sin(i*.391);
      for(let j=0;j<4;j++){
        const q=offset([x,y,0],i+2.398*j,R*sqrt(j*.407));
        q[2]=floor(q[0],q[1])-.074;
        if(q[2]> -1.73||onPier(q[0],q[1],.5))continue;
        const current=flow+.222*hash(i,j),c=hash(i+47,j);
        const green=tint('#367952',o.winter?'#74a877':'#a7bf45',.237+.531*c);
        const tip=tint(green,'#cdf288',.226+.23*c);
        const length=min(-q[2]-1.16,H*(.67+.45*hash(i,j+62)));
        for(let k=0;k<6;k++){
          const az=2.386*k+j+hash(i,k),d=(.318+.43*hash(j,k))*(k===5?.53:1);
          const h=length*(.613+.381*hash(k,i+j*4)),w=.051+.067*hash(i+25*j,k);
          let prev;
          for(let l=0;l<=5;l++){
            const b=l/5,twist=az-.64*b;
            const p=offset(offset(q,az,d*sin(1.957*b),h*b),current,.35*b*b);
            const width=w*(.238+.881*sin(2.964*b))*(1-.791*b*b);
            const hue=tint(dim(green,.5),tip,b),N=norm(-cos(twist),-sin(twist),.22+b*.64);
            const u=vertex(offset(p,twist+PI/2,width),N,hue);
            const v=vertex(offset(p,twist-PI/2,width),N,dim(hue,.771));
            m.sway=.016+b*.147;
            if(prev){
              quad(m,prev[0],prev[1],v,u,M.leaf);
              const n=m.w.length,weight=.016+(b-.2)*.147;
              m.w[n-6]=m.w[n-5]=m.w[n-3]=weight;
            }
            prev=[u,v];
          }
        }
        m.sway=.013;
        if(j<2)for(let k=0;k<4;k++){
          lance(m,q,k*1.59+current,.344,.129,.494+.223*hash(i,k),.12,tint('#307f6c',green,.49),.14);
        }
      }
    }
    m.sway=old;
  }
  // 旋转椭圆的切线定朝向。表层小鱼和深水鲤鲫分流，避免树岸、桩脚和瀑脚乱石。
  const schools=[
    ['darter',21.67,24.68,3.86,2.67,-.187,-1.13,7,.536],
    ['minnow',24.96,20.72,3.13,2.34,.238,-2.73,7,.43],
    ['crucian',23.431,21.694,4.896,3.627,-.143,-4.55,5,.7],
    ['carp',22.349,22.367,3.584,3.14,.107,-6.84,4,.854]
  ];
  function fishPose(t,phase='day'){
    const out=[];
    for(const [k,[species,x,y,a,b,speed,depth,n,r]]of schools.entries()){
      for(let i=0;i<n;i++){
        const f=k*.81+i*2.227,tide=t*.421+f;
        const w=speed*t+k*1.472-Math.sign(speed)*i*.519+.064*sin(tide);
        const pulse=.116*sin(t*.73+f),spread=(i%2?.18:-.17)+pulse;
        const u=x+cos(w)*(a+spread),v=y+sin(w)*(b+spread);
        const z=depth+.096*sin(tide)+.06*sin(.56*t+f)+.052*(i%2);
        const dw=speed+.064*.421*cos(tide),ds=.116*.73*cos(t*.73+f);
        const dx=cos(w)*ds-sin(w)*dw*(a+spread),dy=sin(w)*ds+cos(w)*dw*(b+spread);
        const dz=.096*.421*cos(tide)+.06*.56*cos(.56*t+f);
        const kind=species!=='minnow'||phase==='day'?species:phase==='night'?'yellowcat':'medaka';
        out.push({species:kind,u,v,z,size:r*(.84+.147*hash(i+4,k)),yaw:Math.atan2(dy,dx),
          pitch:Math.atan2(dz/K,hypot(dx,dy)),phase:t*7.17+f});
      }
    }
    return out;
  }
  function fish(m,o){
    const A=PP.AQUA;
    if(!A)return;
    const t=o.t||0,q=o.player;
    const school=fishPose(t,o.phase),eye=q?(q.z||0)+(q.z<0?.75:7.2):0;
    for(const [i,p]of school.entries()){
      const d=q?hypot(q.u-p.u,q.v-p.v,(eye-p.z)/K):7;
      if(d>14.1)continue;
      const pose={phase:p.phase,wag:.173,pitch:p.pitch,lod:d<2.793?1:0};
      A.swim?.(p.species,pose,p.size,t,p.phase-t*7.17);
      A.put(m,p.species,p.u,p.v,p.z,p.yaw,p.size,pose);
      // 第一群马口鱼贴着水面，头侧短波从后颈向两边散开。
      if(i<7&&i%2===0&&eye>=0){
        const life=(t*.328+i*.351)%1,d=.044*sin(PI*life),r=.124+.758*life;
        if(d<.002)continue;
        const x=p.u-.336*life*cos(p.yaw),y=p.v-.336*life*sin(p.yaw);
        wave(m,x,y,.043,p.yaw-1.591,r,d,3.242,'#b2ddda');
      }
    }
  }

  // 瀑边沿湿缝生长的石苔、常青藤和野花。垂叶顺岩台转折，停在下一层石头上方。
  function verdure(m,o){
    const old=m.sway;
    const ledges=[
      [12.68,10.16,16.56,1.287,3.65],[13.21,13.042,10.648,1.201,2.38],
      [12.86,15.049,6.792,1.426,2.21],[13.27,16.254,2.889,.85,1.46],
      [19.29,9.008,17.898,1.13,2.64],[20.5,10.99,10.63,1.684,3.82],
      [21.18,13.058,2.655,.864,1.618],[23.645,12.785,5.32,1.61,2.164],
      [23.91,11.318,10.828,1.76,3.249],[29.25,16.552,1.914,1.068,1.73]
    ];
    for(const [i,[x,y,z,w,h]]of ledges.entries()){
      for(let j=0;j<5;j++){
        const a=j*.5-1,u=x+a*w*.83,v=y-.452*a*a;
        const p=[u,v-.84,z+.13-.22*a*a];
        const tint0=dim(o.moss,.769+.292*hash(i,j));
        foliage(m,p,w*(.247+.116*hash(j,i)),.41+.42*hash(j,i+27),tint0,20*i+j,o,0);
        const l=h*(.616+.757*hash(i+16,j));
        let prev=p;
        if(o.snow&&j%2===1)continue;
        for(let k=0;k<7;k++){
          const t=k/6,ink=tint('#42643f',o.moss,.47+.52*t);
          const q=[u+.281*sin(i+j*.31+t*4.5),v-.327+1.036*sin(2.307*t),z-l*t];
          m.sway=.176;
          m.tri(prev,q,plus(q,.043,0,.032),dim(ink,.691),M.leaf);
          const r=.16+.105*hash(j,k);
          lance(m,q,k%2?.55:2.497,r,r*.476,-r*1.738,.163,ink,.336);
          prev=q;
        }
      }
    }
    m.sway=old;
    const clumps=[
      [11.36,16.98,1.27],[9.58,18.39,1.26],[12.753,18.19,.773],[10.19,21.55,.87],
      [21.64,12.699,.84],[25.682,13.283,.976],[27.584,13.134,.881],
      [32.632,15.178,1.051],[36.631,15.519,.762],[35.519,21.974,.945],[37.871,23.191,.727],
      [8.662,26.263,.79],[15.054,35.936,.634],[17.634,38.021,.774],[18.898,40.014,.883],
      [26.28,42.438,.54],[28.371,40.211,.612],[34.750,34.416,.691],[31.273,30.351,.74]
    ];
    for(const [i,[x,y,r]]of clumps.entries()){
      const z=floor(x,y),bush=o.autumn?'#bf7147':o.winter?'#63736a':'#608658';
      for(let j=0;j<3;j++){
        const a=2.4*j,radius=.41*r*sqrt(j),u=x+radius*cos(a),v=y+radius*sin(a),w=r*(.683+.25*hash(i,j));
        const p=[u,v,floor(u,v)+w*(1.086-.176*j)];
        foliage(m,p,w,w*1.438,tint('#345e46',bush,.973-.131*j),i+61*j,o,0);
        if(j===1&&!o.snow&&!o.winter){
          for(let k=0;k<4;k++){
            const q=offset(p,k*1.61,w*.556,w*1.323);
            bud(m,q,w*.204,k*1.61,(i%3)?'#ee9276':'#efe1b8',29*j+i+k);
          }
        }
      }
      for(let j=0;j<13;j++){
        const a=j*2.398,p=offset([x,y,z-.061],a,r*1.045),l=.331+.38*hash(i+51,j);
        p[2]=floor(p[0],p[1])-.041;
        lance(m,p,a+.61,l,l*.132,l*.77,l*.523,dim(o.moss,.944+.13*hash(j,i)));
      }
    }
  }
  function streamLife(m,o){
    const t=o.t??0;
    if(o.insects){
      for(const [i,[x,y,z]]of [[16.41,28.77,1.36],[29.42,25.881,1.52],[19.86,30.28,.73],
        [26.33,28.84,1.18],[16.8,18.22,1.37],[25.72,16.72,1.82]].entries()){
        const w=t*.49+i*1.27,a=w+sin(w*1.76)*.66;
        const p=[x+1.013*cos(a),y+.82*sin(a),z+.222*sin(t*2.087+i*1.73)];
        const c=i%2?'#4498a2':'#b86536',head=offset(p,a+1.57,.089),tail=offset(p,a-1.57,.224,-.051);
        m.tri(head,tail,plus(p,0,0,.067),c,M.flat);
        m.tri(head,tail,offset(p,a,.029),c,M.flat);
        const flap=.299*sin(t*27.47+i*3);
        for(const sign of [-1,1])for(const side of [-1,1]){
          const u=a+(sign===1?PI:0)+side*.189;
          const wing=offset(p,u,.246,flap),tip=offset(p,u+.257,.181,flap+.054);
          m.tri(p,wing,tip,side===1?'#b9e1dc':'#bee0ed',M.flat);
        }
      }
    }
    if(!o.snowy&&o.phase!=='day'&&o.phase){
      for(let j=0;j<37;j++){
        const a=j*2.398+t*.031;
        const u=22.71+11.37*cos(a),v=23.47+10.319*sin(a),z=max(floor(u,v),0)+1.933+.87*sin(t*1.37+j);
        const light=sin(.924*t+3.121*j)+.2;
        if(light>0)m.ball(u,v,z,.035*light,.09*light,'#dbef85',M.glow,3,5);
      }
    }
    if(o.player?.z<-.88){
      // 附在叶尖的气泡随水流释放。在水下近看才能见到，抵达水线前收缩。
      for(const [j,[x,y,,H]]of beds.entries()){
        if(hypot(o.player.u-x,o.player.v-y)>9.8)continue;
        const start=min(-1.36,floor(x,y)+H*.62);
        for(let k=0;k<3;k++){
          const life=(t*(.114+.246*hash(j,17))+hash(j,28)-k*.078+1)%1;
          const r=(.021+.023*hash(j+18,k))*sin(PI*life),u=x+.189*sin(life*4+j)+.083*k;
          const v=y+.451*life+.123*sin(k*5+j*3),z=lerp(start,-.134,life);
          if(r<.006)continue;
          const ring=[[u+r,v,z],[u,v+r,z],[u-r,v,z],[u,v-r,z]];
          for(let s=0;s<4;s++){
            const a=ring[s],b=ring[(s+1)%4];
            m.tri(a,b,[u,v,z+K*r],s===1?'#e3fffc':'#a9e6dc',M.glass);
            m.tri(b,a,[u,v,z-K*r],'#6cb9b9',M.glass);
          }
        }
      }
    }
    // 雨滴只在露天水面留圆纹，避开站台、桥下和深潜时的视线。
    const rain=clamp(o.rain??PP.env?.get?.()?.fx?.rain??0);
    if(rain>0&&!(o.player?.z<-.88)){
      const count=roundDown(76*rain);
      for(let j=0;j<count;j++){
        const beat=t*(.863+.936*hash(23,j))+hash(j,31),life=beat%1;
        const seed=roundDown(beat),angle=tau*hash(j,seed),d=sqrt(hash(j,seed+41));
        const x=23+12.836*d*cos(angle),y=22.847+10.681*d*sin(angle);
        if(floor(x,y)>-.37||ledge(x,y,.79)||onPier(x,y,.41))continue;
        const r=.073+life*(.183+.244*hash(j,7));
        const w=.028*sin(PI*life);
        if(w>.004)wave(m,x,y,.059,angle,r,w,5.66,'#c8e7e4',8);
      }
    }
  }

  function build(o={}){
    const m=new Mesh(),D=PP.DEST,climate=weather(o);
    terrain(m,climate);
    shelvesAt(m,climate);
    cliff(m,climate);
    jetty(m);
    pavilion(m,climate);
    tackle(m);
    for(const [i,[x,y]]of lamps.entries()){
      m.pk(D.PK.lamp+i);lantern(m,x,y,height(x,y)+3.7);m.pk(0);
    }
    D.doorFrame(m,D.GATE.u,D.GATE.v,height(D.GATE.u,D.GATE.v-1.5),D.PK.gate);
    grove(m,climate);
    meadow(m,climate);
    riverbed(m,climate);
    verdure(m,climate);
    return m;
  }
  function dyn(m,o={}){
    spray(m,o.t||0);
    fish(m,o);
    streamLife(m,o);
    return m;
  }
  PP.BROOK={water,habitat,dens,roads,west,east,lamps,lampNames,landmark,box,sites,lightRoom,spots,height,floor,walkZ,onPier,pierX,pierWidth,fishPose,build,dyn};
  (PP.geometryModules ||= {}).brook3d=loadBrook3d;
})();
