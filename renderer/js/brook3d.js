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
    {id:'pier',name:'听瀑栈桥',u:22.25,v:29.25,yaw:-Math.PI/2,aim:[22.25,22.06],eddy:[21.94,24.22,-1.08]},
    {id:'willow',name:'柳荫石',u:12,v:24,yaw:0,aim:[18.73,24.06],eddy:[17.5,24.37,-3.28]},
    {id:'maple',name:'枫叶滩',u:34,v:26,yaw:Math.PI,aim:[27.61,26],eddy:[28.74,25.986,-2.63]}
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
  // 东坡的站口从溪湾入口分岔，贴近来回踩出的实际行走线。
  // 石子和落叶沿边留下，树根和高草在踩踏区外收梢。
  const highPath=[[24,43.25],[26.51,42.31],[28.93,41.162],[31.576,39.89],
    [34.717,39.016],[37.428,38.297],[39.639,37.783],[41.894,37.252],[43.727,34.801],[45.528,33.0]];
  const pathDistance=(x,y)=>min(along(x,y,roads),along(x,y,west),along(x,y,east),
    segment(x,y,24,41.4,23.82,35.04),x>21.4&&y>30.4?along(x,y,highPath)*1.187:Infinity);
  const pierFoot=(side,end)=>[31+side*2.044,end===1&&side<0?37.15:36+end*1.89];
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
      grass:snow?['#b0c2d0','#e7e9df']:winter?['#59695b','#b8af88']:autumn?['#536b50','#cbaa70']:
        spring?['#426c52','#b1bd75']:['#356654','#a0b167'],
      rock:snow?'#97abba':'#999486',moss:snow?'#cedce4':winter?'#828473':autumn?'#908e51':'#779957',
      bank:snow?'#cfdde2':'#c9b697',path:snow?['#abbfce','#dde0da']:['#9b7454','#e8cda0']};
  }

  // 枯叶在树下积成暗圈，根旁和石脚长出冷绿的苔。透过树隙的一侧仍透出草原来的色泽。
  function litter(x,y){
    let shade=0;
    for(const [u,v,sp,,r] of trees){
      const d=(x-u)**2+(y-v)**2;
      if(d>=r*r)continue;
      shade=max(shade,(1-d/(r*r))**2*(sp==='birch'?.61:.91));
    }
    return shade;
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
      const trail=smooth((1.78-r-w*.39)/1.14),path=tint(...o.path,.147+.53*w+.27*trail);
      const base=tint(...o.grass,w*.98+.16*sin(x*.55+y*.31)-.076*cos(y*.82-x));
      const shade=z>0?litter(x,y):0;
      const grass=tint(base,o.snow?'#9fb7c5':o.autumn?'#754d39':'#394f3d',shade);
      const rock=tint('#536b69',o.rock,.33+w*.54);
      const bankCol=tint('#84735d',o.bank,.18+w*.72),gravel=tint('#ceb688','#889682',w);
      const sand=noise(x*.326+sin(y*.72),y*.81,811);
      const channel=1-smooth((abs(x-22.1-2.44*sin(y*.433))-1.62)/3.21);
      const bed=tint(gravel,tint('#37645e','#abaf88',.672*sand+.346*channel),smooth(-z/7.5));
      let col=tint(bed,bankCol,smooth((z+.21)/.69));
      if(!o.snow)col=tint(col,'#5c6f53',.5*(1-smooth(abs(z)/.37))*(1-.79*trail));
      col=tint(col,tint(grass,path,trail),smooth((z-.25)/.76));
      col=tint(col,rock,smooth((rough-1.18)/2.52)*smooth((z+.4)/1.3));
      if(abs(x-31)<5&&abs(y-36)<4){
        // 雨水沿屋瓦从两侧滴落。檐内是被踩实的干土，水沟和柱根留青，箱前一小段例外。
        const eave=smooth((3.27-abs(y-36))/.77);
        const ditch=eave*smooth(1-abs(abs(x-31)-3.16)/.97)*(1-trail);
        const roof=eave*smooth((3.11-abs(x-31))/.98);
        const under=rise(x-31,y-35.23,2.41,1.62);
        col=tint(col,'#b2946e',roof*(.21+.29*trail+.37*under));
        col=tint(col,o.snow?'#829494':'#385346',.68*ditch);
        col=dim(col,1-.23*under);
      }
      const p=vertex([x,y,z],n,col);
      p.rock=rough>2.63;p.trail=trail;p.trodden=trail>.261;p.inside=inBounds(x,y);
      points.set(key,p);return p;
    }
    function waterPoint([x,y,z]){
      const d=smooth(-z/5.12),k=noise(x*.22,y*.17,48);
      return vertex([x,y,water],UP,tint('#93c9ae',tint('#247d91','#42a797',k),d));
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
      const mat=a.rock&&b.rock&&c.rock?M.rock:o.snow&&low>.29?M.snow:low<-.037||a.trodden&&b.trodden&&c.trodden?M.soil:M.grass;
      const whole=a.inside&&b.inside&&c.inside;
      // 草地与泥路的材质取样不同。沿实际踏痕切分两侧，不让路边显出方格的对角线。
      if(whole&&low>.056&&mat===M.grass&&pts.some(p=>p.trodden)){
        const verge=[],trail=[];
        for(let i=0;i<3;i++){
          const p=pts[i],q=pts[(i+1)%3];
          (p.trodden?trail:verge).push(p);
          if(p.trodden===q.trodden)continue;
          const t=(.261-p.trail)/(q.trail-p.trail);
          const P=blend(p.p,q.p,t),N=norm(...blend(p.n,q.n,t)),C=blend(p.c,q.c,t);
          // 在相同坐标共享泥土色，额外压暗很窄的一道草根。
          const dry=dim(C,.951+.044*noise(P[0]*4,P[1]*3,68));
          trail.push(vertex(P,N,dry));verge.push(vertex(P,N,dim(dry,.967)));
        }
        for(const patch of [verge,trail])for(let i=2;i<patch.length;i++)
          tri(m,patch[0],patch[i-1],patch[i],patch===trail?M.soil:M.grass);
        return;
      }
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
    PP.ISLE_ROOTS.build(m,'brook',edges.flat(),{snow:o.snow,season:o.season,wl:water});
  }
  // 连续的枝、根、承重原木和篷绳按真实比例扫一圈，弯折时将上一段的侧向投影到下一段上。
  const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
  // 坡上两棵老树。循树干两片相接的三角面取点，裂口两侧沿木纹收尖。
  // 迎雨的板根旁显示短苔，日晒的高处留浅褐色剥片。
  function rind(m,A,B,C,D,ring,j,seed,ink){
    const k=seed+ring*18.7+j*3.13,h=hash(k,2);
    if(h<.129)return;
    const moss=ring===1&&hash(k,13)>.46;
    const base=moss?tint(ink,'#667744',.664):ink;
    const color=dim(base,moss?1.08:.847+.259*h);
    const shadow=dim(base,moss?.811:.726),light=dim(base,moss?1.393:1.141+.185*h);
    const contact=(u,v,d,c)=>{
      const t=Math.min(u,v),n=norm(...blend(blend(A.n,B.n,u),blend(D.n,C.n,u),v));
      const p=A.p.map((a,i)=>a*(1-max(u,v))+B.p[i]*(u-t)+C.p[i]*t+D.p[i]*(v-t)+d*n[i]*(i===2?K:1));
      return vertex(p,n,c);
    };
    if(seed<0){
      // 白桦的横向皮孔沿同一块树皮生长，跨过对角线的部分在公共边处断开再接。
      const mark=(v,r,l,u)=>{
        const line=dim(ink,.464+.129*h),curl=tint(ink,'#e6ceac',.631);
        const low=contact(l,v,.004,line),high=contact(u,v,.005,line);
        const at=max(l+.02,min(v,u-.02));
        const spine=contact(at,v-r,.012,dim(line,1.31));
        const ridge=contact(at,v+.59*r,.011,dim(line,.791));
        const edge=contact(at,v+r,.009,curl);
        tri(m,low,spine,ridge,M.bark);tri(m,spine,high,ridge,M.bark);
        tri(m,low,ridge,edge,M.bark);tri(m,ridge,high,edge,M.bark);
      };
      mark(.263+.531*hash(k,15),ring===1?.061:.019+.027*hash(k,17),.06+.23*hash(k,37),.676+.294*hash(k,9));
      if(hash(k,13)>.608&&ring>1)mark(.1+.075*h,.017,.273,.367+.571*h);
      if(ring>1)return;
    }
    const origin=.267+.419*hash(k,7),span=.318+.553*hash(k,19),t0=(1-span)*hash(k,29);
    const width=(moss?.201:.058)+.08*hash(k,32);
    const a=contact(origin-.099,t0,.003,shadow);
    const b=contact(origin-width,t0+span*.396,.006,color);
    const c=contact(origin+.127,t0+span,.002,light);
    const d=contact(origin+width,t0+span*.623,.005,light);
    const e=contact(origin,t0+span*.536,.018,shadow);
    tri(m,a,b,e,M.bark);tri(m,b,c,e,M.bark);tri(m,c,d,e,M.bark);tri(m,d,a,e,M.bark);
  }
  function shaft(m,pts,radii,color,mat=M.bark,N=7,cap=true,fissures=0){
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
        if(fissures&&last&&i<=3)rind(m,last[j],last[k],ring[k],ring[j],i,j,fissures,color);
        if(cap&&(i===0||i===pts.length-1))m.tri(ring[j].p,ring[k].p,[x,y,z],dim(color,1.15),mat);
      }
      last=ring;
    }
  }
  // 花梗两端已藏在泥土、花心或蒲穗内，不为每根细梗再做一对封面。
  const pole=(m,a,b,r,R,c,mat=M.bark,N=7)=>shaft(m,[a,b],[r,R],c,mat,N,mat!==M.leaf);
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
    const count=54,rows=[];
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
        ink=tint(ink,'#647a4d',algae*(.16+.67*smooth((vug-.24)*1.74)));
        ink=tint(ink,'#406964',.646*smooth((-1.47-H)/2.46));
        const scuff=smooth((.16-H)/.56)*smooth((H+3.46)/1.478);
        const cut=hash(j+31,j0+71*sign);
        ink=dim(ink,1+scuff*(.347*(cut-.55)+.169*cos(du*5.42+H*8.123)));
        ink=dim(ink,1+split*(.351*(vug-.5)+.138*cos(i*8.98+angle*9.716)));
        ring.push(vertex([x+du,y+dv,H],n,ink));
      }
      rows.push(ring);
    }
    // 贴着水面上岸时能近看整片花岗岩。按真实坡度求法线，浅滩和深处共用一圈顶点。
    const delta=(a,b)=>[a[0]-b[0],a[1]-b[1],(a[2]-b[2])/K];
    for(let i=0;i<rows.length;i++)for(let j=0;j<count;j++){
      const row=rows[i],k=(j+1)%count,v=row[j];
      const u=delta(rows[min(rows.length-1,i+1)][j].p,rows[max(i-1,0)][j].p);
      const w=delta(row[k].p,row[(j+count-1)%count].p);
      const n=norm(u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]);
      v.n=norm(...blend(v.n,n,.84*smooth((.39-v.p[2])/.94)));
    }
    for(let i=1;i<rows.length;i++)for(let j=0;j<count;j++){
      const k=(j+1)%count;
      quad(m,rows[i-1][j],rows[i-1][k],rows[i][k],rows[i][j],M.rock);
    }
    // 细晶脉沿迎水面裂开，水藓在低处的石缝里扎根。石面仍按原来的坡度走，不另垫硬台阶。
    const center=sign>0?24:2,old=m.sway;
    for(const [id,[base,dy,side]]of [[13,-3,1],[16,-1,1],[17,-5,1],[18,5,-1]].entries()){
      for(let step=0;step<3;step++){
        const j=(center+dy+step*side+count)%count,k=(j+1)%count;
        const A=rows[base][j],B=rows[base][k],C=rows[base+1][k],D=rows[base+1][j];
        // 纹理横过地形三角面时，在同一条对角线上折回。边缘沿用母岩的颜色和法线。
        const level=q=>.33+.268*hash(id+133*sign,q);
        const vein=(a,b,t,q,fade)=>{
          const width=.117+.088*hash(q,id+19);
          return [-1,0,1].map(l=>{
            const s=t+l*width,n=norm(...blend(a.n,b.n,s)),c=blend(a.c,b.c,s);
            const p=plus(blend(a.p,b.p,s),.0026*n[0],.0026*n[1],.0064*n[2]);
            const glint=(.313+.177*hash(id+5,q))*fade;
            return vertex(p,n,l?c:tint(c,id===2?'#56684d':'#b3a882',glint));
          });
        };
        const l=level(j),r=level(k),h=(l+r)*.5+.066*sin(j*4.23);
        const left=vein(A,D,l,j,step===(side>0?0:2)?0:1);
        const mid=vein(A,C,h,j+.5,step===1?1:.671);
        const right=vein(B,C,r,k,step===(side>0?2:0)?0:1);
        m.sway=.001;
        for(let i=0;i<2;i++){
          quad(m,left[i],mid[i],mid[i+1],left[i+1],M.rock);
          quad(m,mid[i],right[i],right[i+1],mid[i+1],M.rock);
        }
        if(step!==1||id===0)continue;
        for(let n=0;n<4;n++){
          const root=plus(mid[1].p,.024*sign,0,-.037);
          lance(m,root,(sign>0?PI:0)+(n-1.5)*.584,.113+.062*hash(n,id),
            .024+.014*hash(n,dy),.211+.251*hash(dy,n),.058,n%2?'#688447':'#8c9f53',.031);
        }
      }
    }
    m.sway=old;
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

  const cedar='#7e543d',walnut='#593d32',honey='#b68552',brass='#ac7645',jade='#475c58',cream='#e6cea1';
  // 每块踏板在横档上独立受力，倒角边、年轮、榫钉沿板本身的走向，弯桥处板端顺岸稍错开。
  function plank(m,y0,y1,x0,x1,x2,x3,z,depth,ink,seed,details=true){
    const low=dim(ink,.74),rim=dim(ink,1.083);
    const p=(a,b,h=0)=>[lerp(lerp(x0,x2,b),lerp(x1,x3,b),a),lerp(y0,y1,b),z+h];
    const corners=(padding,drop)=>[[0,0],[1,0],[1,1],[0,1]].map(([x,y])=>p(lerp(.009*padding,1-.009*padding,x),lerp(.07*padding,1-.07*padding,y),drop));
    const top=corners(1,0),e=corners(0,-.052),base=corners(0,-depth);
    // 往来踩磨集中在栈桥中线。钉孔处留深色，饵台避雨，磨损只靠桌沿。
    const bridge=z<2,worn=bridge?'#d6b188':'#c09167';
    const surface=(u,v)=>{
      const step=bridge?smooth(1.21-2.73*abs(u-.51+.036*sin(seed*.78+v*.33))):smooth(v*.78);
      const sheen=tint(ink,worn,(bridge?.47:.29)*step);
      const edge=bridge?smooth((abs(u-.5)-.34)/.16):0;
      return vertex(p(u,v),UP,tint(sheen,'#605541',edge*(.36+.27*hash(seed,39))));
    };
    const knots=[.009,.106,.356,.626,.881,.991];
    for(let i=1;i<knots.length;i++){
      const a=knots[i-1],b=knots[i];
      quad(m,surface(a,.07),surface(b,.07),surface(b,.93),surface(a,.93),M.flat);
    }
    m.quad(...base,low,M.plank);
    for(let j=0;j<4;j++){
      const k=(j+1)%4;
      m.quad(top[j],top[k],e[k],e[j],j<2?rim:ink,M.flat);
      m.quad(e[j],e[k],base[k],base[j],j%2?low:ink,M.plank);
    }
    if(!details)return;
    const knot=.19+.59*hash(seed,11),side=.37+hash(seed,12)*.26;
    const fibers=4+roundDown(hash(seed,63)*4);
    for(let j=0;j<fibers;j++){
      const v=.12+(j+.46*hash(seed+45,j))*.741/fibers;
      const offset=.04+.293*hash(seed,j),end=.544+.421*hash(j,seed+1);
      const grain=dim(tint(ink,worn,bridge?.22:.13),j%2?.902:1.062);
      let prev;
      for(let i=0;i<=10;i++){
        const u=lerp(offset,end,i/10),t=(u-knot)*18;
        const bend=(v<side?-1:1)*max(0,1-abs(t))**2*.086;
        const w=v+.037*sin(i*(.63+.781*hash(seed,j))+j*.67+seed)+bend;
        const a=p(u,w,.009),b=p(u,w+(.021+.024*hash(j,seed))*sin(.05+.301*i),.009);
        if(prev)m.quad(prev[0],prev[1],b,a,grain,M.flat);
        prev=[a,b];
      }
    }
    if(hash(seed,43)<.53)for(let j=0;j<10;j++){
      const curve=(i,k=1)=>p(knot+k*.031*cos(i*tau/10),side+k*.107*sin(i*tau/10),.012);
      m.tri(curve(j),curve(j+1),p(knot+.009,side,.012),dim(ink,.787),M.flat);
      const r=1.26+.089*sin(j*1.31+seed);
      m.quad(curve(j,r),curve(j+1,r),curve(j+1,r+.104),curve(j,r+.104),dim(ink,1.128),M.flat);
    }
    for(const u of [.087,.913])m.cyl(...p(u,.45,.003),z+.031,.042,.035,'#795847',M.metal,6);
    if(bridge&&hash(seed,94)>.22){
      const a=hash(78,seed)>.51?1:-1,v=.237+.538*hash(seed,78);
      const q=(s,k=0)=>p(.5+a*(.491-s),v+k,.013);
      m.tri(q(0,-.058),q(0,.039),q(.106,-.027),low,M.flat);
      m.tri(q(.057,-.039),q(.073,.012),q(.103+.199*hash(1,seed),.027),low,M.flat);
      m.tri(q(0,-.061),q(0,-.112),q(.079,-.043),rim,M.flat);
    }
    if(bridge&&(seed===3||seed===13)){
      // 两头宽、中间窄的蝴蝶榫跨过木裂口。
      const u=seed===3?.77:.24,v=.454+.08*hash(seed,31);
      for(const s of [-1,1]){
        const t=(x,y,k)=>p(u+x,v+y*s,k);
        for(const [d,col,h]of [[1.14,walnut,.016],[1,'#bd946c',.021]]){
          m.quad(t(-d*.019,0,h),t(d*.019,0,h),t(d*.045,d*.226,h),t(-d*.046,d*.22,h),col,M.plank);
        }
      }
    }
  }
  // 三股麻线绞成索。谷底朝另一股偏转，近看分得出捻向，远看仍是连贯的细扶绳。
  function handrope(m,curve,seed){
    const n=30,N=9,turn=.411;
    const tint0=tint('#b58e60','#d6b57b',.377+.342*hash(seed,81));
    let last;
    for(let j=0;j<=n;j++){
      const a=curve(max(0,(j-1)/n)),p=curve(j/n),b=curve(min(1,(j+1)/n));
      const axis=norm(b[0]-a[0],b[1]-a[1],(b[2]-a[2])/K);
      const side=norm(...cross(axis,UP)),up=cross(side,axis),points=[];
      for(let k=0;k<N;k++){
        const angle=tau*k/N+turn*j+seed,groove=k%3===0;
        const r=groove?.045:.056,twist=angle+.18*(k%3===1?-1:k%3===2?1:0);
        const radial=t=>side.map((v,i)=>cos(t)*v+sin(t)*up[i]);
        const dir=radial(angle),pt=plus(p,r*dir[0],r*dir[1],r*K*dir[2]);
        points.push(vertex(pt,radial(twist),dim(tint0,groove?.708:k%3===1?1.042:1.113)));
      }
      if(last)for(let k=0;k<N;k++){
        const s=(k+1)%N;
        quad(m,last[k],last[s],points[s],points[k],M.cloth);
      }
      last=points;
    }
  }
  function lash(m,x,y,top,side,seed){
    const color=tint('#b99163','#ceaa6c',hash(seed,79)),base=[x,y,top-.481];
    // 将结藏在朝水的一面。末端压在最后一圈下，不垂进过道。
    const angle=side===1?0:PI,cord=[];
    for(let j=0;j<=32;j++){
      const a=angle+j*tau/11;
      cord.push(offset(base,a,.155+.003*sin(j*.824),j*.0107+.009*sin(a)));
    }
    shaft(m,cord,cord.map(()=>.0246),color,M.cloth,4,false);
    const tie=[offset(base,angle-.743,.154,.02),offset(base,angle-.32,.19,.081),
      offset(base,angle+.38,.179,.306),offset(base,angle+.624,.142,.335)];
    shaft(m,tie,[.024,.019,.021,.017],dim(color,.884),M.cloth,5,false);
    m.cyl(x,y,top-.12,top+.017,.167,.148,'#8d573c',M.bark,10,true,'#bd8e68');
    // 木口年轮偏心，少量干裂由外缘收尖。
    const p=[x+.009,y-.004,top+.022];
    for(const r of [.042,.093,.12]){
      const pos=(i,t)=>offset(p,tau*i/11,t*(.956+.072*hash(i%11,seed)));
      const ink=dim('#b47d54',r===.093?1.189:.817);
      for(let i=0;i<11;i++)m.quad(pos(i,r),pos(i+1,r),pos(i+1,r-.007),pos(i,r-.007),ink,M.flat);
    }
    const crack=hash(41,seed)*tau;
    m.tri(offset(p,crack,.131,.005),offset(p,crack+.14,.131,.005),offset(p,crack-.194,.031,.005),walnut,M.flat);
  }
  // 水下的桩与露在空气中的栏柱不同。贴着水流背面长短藻，根部有卵石积沙和被水磨白的木筋。
  function pileFoot(m,x,y,low,seed){
    const depth=-low-.26;
    if(depth<.49)return;
    const sway=m.sway;
    m.sway=.013;
    const base=[x,y,low+.26],on=(a,f,r=.164)=>offset(base,a,r,f*depth);
    for(let i=0;i<18;i++){
      const a=i*2.384+seed,h=hash(i,seed),t=.021+.577*hash(i+12,seed);
      const light=tint('#807760','#ab986b',h);
      const mid=on(a+.096,t+.143,.166),end=on(a+.047,min(.973,t+.29+.31*h),.152);
      const start=on(a,t,.152),edge=on(a-.029,t+.19,.163);
      m.tri(start,mid,edge,light,M.flat);m.tri(mid,end,edge,dim(light,.867),M.flat);
    }
    for(let i=0;i<12;i++){
      const a=1.443+(hash(seed+43,i)-.5)*3.451;
      const f=i<8?1-.229*hash(i+3,seed):.936*hash(i,seed+15);
      const p=on(a,f,.137),size=min(depth*.281,.087+.311*hash(i,seed+44));
      const q=offset(p,a,.094,-size*.237),end=offset(q,1.423+.322*hash(i,seed),.114,-size);
      const side=offset(q,a+PI/2,.078,-size*.173);
      const col=tint('#416d53','#b1ac5f',hash(seed,i));
      m.tri(p,side,q,dim(col,.792),M.leaf);m.tri(side,q,end,col,M.leaf);
      if(i%2===1)m.tri(q,offset(q,a-1.57,.062),offset(end,a,.058,.036),dim(col,.744),M.leaf);
    }
    for(let i=0;i<8;i++){
      const a=2.41*i+seed,r=.143+.255*hash(seed+36,i);
      const [u,v]=offset(base,a,r),z=floor(u,v);
      if(z>-.19)continue;
      const s=.062+.074*hash(seed+1,i);
      m.ball(u,v,z-.027,s,s*1.404,i%3?'#817e62':'#697958',M.rock,3,5,.08,a);
      if(i%3===0)for(let j=0;j<4;j++){
        const green=tint('#367865','#9eac60',hash(seed,i+j));
        lance(m,[u,v,z-.047],a+j*1.836,.159+.081*j,.057,min(-z*.749,.349+.131*j),.097,green,.041);
      }
    }
    m.sway=sway;
  }
  function jetty(m,o){
    const pier=(s,v,h)=>[pierX(v)+s*(pierWidth(v)-.216),v,h];
    const rows=[28.75,30.45,32.4,34.64,35.64];
    for(const side of [-1,1]){
      for(let i=0;i<rows.length;i++){
        // 桩和护索高于自动跨步，不能把脚下的绳结误判成一段通向水面的台阶。
        const y=rows[i],[x]=pier(side,y,0),top=i===4?.824:i?4.476:1.87;
        if(i!==4){
          const z=floor(x,y)-.26;
          // 水线上方有潮痕，底端浸水发乌。岸内两根桩不会凭空出现一圈水迹。
          if(z<-.16){
            const stain=.098+.142*hash(x,y),rings=[z,-.086,stain,stain+.347,top];
            const shades=['#71604b','#586448','#745642',cedar];
            for(let j=0;j<4;j++){
              const r=.163-.014*(rings[j]-z)/(top-z),s=.163-.014*(rings[j+1]-z)/(top-z);
              shaft(m,[[x,y,rings[j]],[x,y,rings[j+1]]],[r,s],shades[j],M.bark,9,false);
            }
            pileFoot(m,x,y,z,28*i+17*side);
          }else shaft(m,[[x,y,z],[x,y,top]],[.163,.149],cedar,M.bark,9,false);
          lash(m,x,y,top,side,i+side*17);
        }
        if(i){
          const q=rows[i-1];
          pole(m,pier(side,q-.2,.719),pier(side,y+.12,.719),.106,.105,walnut,M.bark,7);
          if(i===2||i===3){
            const sag=.317+.067*hash(i,side);
            handrope(m,k=>pier(side,lerp(q,y,k),4.134-sag*sin(PI*k)),i+side*13);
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
        tint(cedar,honey,(i===13?.32:.43)+.386*hash(44,i)),i);
    }
    // 桥尾的承台半埋在岸坡内。从石板过渡到木板时，只需跨过半级浅槛。
    for(const [i,x] of [23.174,23.941,24.687].entries()){
      stone(m,x,35.917,1.134+.011*i,.435,.182,.354,.021*(i-1),78+i,'#a28d70',{N:8,flat:true});
    }
    for(const s of [-1,1]){
      const u=23.94+1.227*s,v=35.88+.097*s;
      stone(m,u,v,1.339,.264,.313,.617,.31*s,u,o.rock,{N:7,flat:true,moss:o.moss,pale:o.snow});
      fern(m,u+.224*s,v+.218,.46,u,o);
    }
  }

  function hangingLamp(m,x,y,z){
    const ring=(d,r,R,h,c,material=M.metal)=>m.cyl(x,y,z+d,z+d+h,r,R,c,material,7);
    ring(-.71,.129,.306,.19,jade);ring(-.56,.296,.395,.142,'#634b37');
    ring(-.431,.39,.38,.061,brass);
    for(let j=0;j<7;j++){
      const a=tau*j/7;
      pole(m,offset([x,y,z-.452],a,.306),offset([x,y,z+.39],a,.369),.026,.022,walnut,M.bark,5);
    }
    ring(-.354,.246,.291,.701,'#ffd8a1',M.glow);
    ring(.339,.394,.471,.102,brass);
    ring(.431,.503,.366,.163,'#56443a');
    ring(.584,.361,.144,.39,'#695244');
    ring(.953,.174,.097,.077,brass);
    m.ball(x,y,z+1.096,.079,.145,'#eca956',M.metal,3,6);
  }
  // 听瀑亭。雨水沿两翼排到岸外，视线从宽檐下穿过，朝溪一侧可以看见真正的饵箱。
  function rodRest(m){
    // 收线台借东柱支撑，背后是高处晒网。正对入口的一面留给饵箱和伸手的位置。
    const x=33.044,blue='#425b66',clay='#995740',jute='#cfa66c';
    const stick=(a,b,r,c,R=r,mat=M.plank)=>m.stem(a,b,r,R,c,mat,5);
    // 东侧是去枫叶滩的横贯小路，东柱只留面向门口的短台，不能横梁封住整跨。
    for(const z of [2.046,5.203])stick([x,37.079,z],[x,37.889,z],.063,walnut);
    for(const y of [37.135,37.718]){
      stick([x,y,2.046],[x,y,5.203],.052,cedar);
      stick([x,y,2.046],[x-.376,y,3.614],.061,cedar);
      stick([x-.45,y,3.614],[x+.056,y,3.614],.067,walnut);
    }
    for(const s of [0,1]){
      const u=x-.469+s*.252;
      m.box(u,37.056,3.696,u+.237,37.765,3.832,s?cedar:'#a5744a',M.plank);
    }
    for(let i=0;i<2;i++){
      const y=37.173+i*.16;
      const at=(h,d=0)=>[x-.161+.013*(h-3.831),y+d+.043*(h-3.831),h];
      const top=8.78-.39*i;
      stick(at(3.831),at(4.69),.054,walnut,.05);
      stick(at(4.69),at(top),.044,i===1?blue:jute,.011);
      for(let j=0;j<4;j++){
        const h=4.61+.889*j;
        stick(at(h),at(h+.108),.055-.009*j,(i+j)%2?clay:blue,.051-.008*j,M.cloth);
      }
      stick(at(top),at(4.81,.059),.006,'#dbc398',.006,M.cloth);
    }
    stick([x-.202,37.125,5.19],[x-.202,37.519,5.19],.04,blue);
    for(const y of [37.125,37.519])stick([x-.212,y,5.19],[x,y,5.19],.031,blue);
    // 绕线轴侧对着来人，朱色尾结指向收线的位置。
    {
      const u=x-.301,y=37.573,c=clay;
      m.cyl(u,y,3.832,3.931,.133,.137,walnut,M.plank,9);
      m.cyl(u,y,3.931,4.342,.101,.111,c,M.cloth,9);
      m.cyl(u,y,4.342,4.421,.132,.123,cedar,M.plank,9);
      m.cyl(u,y,4.421,4.491,.038,.029,cream,M.plank,7);
      stick([u-.116,y-.057,4.16],[x-.488,y+.026,3.84],.014,c,.012,M.cloth);
      stick([x-.488,y+.026,3.84],[x-.493,y+.033,3.197],.012,c,.009,M.cloth);
    }
  }
  // 常春藤的叶柄接在攀援茎上。叶脉走到尖端，侧裂片在叶柄两侧外翻。
  function ivy(m,root,a,r,color,seed){
    const c=cos(a),s=sin(a),curl=.24+.66*hash(seed,62),lean=.161*(hash(14,seed)-.5);
    const base=offset(root,a,r*.264,.038);
    const at=(u,v,k=0)=>{
      const along=r*(.532*u+.198*u*u+.107*sin(u*PI)),side=r*(v+lean*u);
      return [base[0]+c*along-s*side,base[1]+s*along+c*side,
        base[2]+r*K*(.121*sin(PI*u)-curl*u-.223*abs(v)+k)];
    };
    shaft(m,[root,base],[.008,.0056],dim(color,.71),M.plank,3,false);
    const border=[[0,0],[-.064,-.421],[.238,-.321],[.491,-.59],[.537,-.29],
      [1.093,0],[.496,.312],[.381,.581],[.264,.354],[-.119,.412]];
    const n=norm(c*curl,s*curl,.777),mid=vertex(at(.409,0,.049),n,dim(color,1.073));
    const points=border.map(([u,v],j)=>{
      const t=1-.128*hash(seed,j+7);
      const up=norm(n[0]-s*v*.51,n[1]+c*v*.51,n[2]+u*.291);
      return vertex(at(u*t,v*t),up,dim(color,.821+.126*u+.127*hash(j,seed)));
    });
    for(let j=0;j<points.length;j++)tri(m,points[j],points[(j+1)%points.length],mid,M.leaf);
    const ink=tint(color,'#e6d19b',.354);
    const stem=plus(base,0,0,.004),p=plus(mid.p,0,0,.01),r1=offset(p,a+PI*.5,.006);
    m.tri(stem,p,r1,ink,M.leaf);
    m.tri(r1,p,plus(points[5].p,0,0,.004),ink,M.leaf);
  }
  // 迎着来路的旧柱沿木纹开裂。补木逐面贴合柱身，横向的铁片在两侧各留一颗铆钉。
  function mendPost(m,x,y,z){
    const q=(a,h,d=0)=>{
      const r=lerp(.189,.18,(h-1.791)/(5.18-z-1.791))+d;
      const j=roundDown(8+a),base=[x,y,z+h],p=k=>offset(base,PI*.5+k*tau/9,r);
      return blend(p(j),p(j+1),8+a-j);
    };
    for(const s of [-1,1]){
      const split='#503938',fill='#936344';
      m.tri(q(0,3.869,.004),q(.08*s,2.333,.004),q(0,1.793,.004),split,M.plank);
      for(const [wide,h,depth,col]of [[.484,0,.008,split],[.431,.049,.012,fill]]){
        m.quad(q(0,1.986+h,depth),q(wide*s,2.074+h,depth),q(.79*wide*s,2.793-h,depth),
          q(0,2.896-h,depth),col,M.plank);
      }
      const t=.122*s;
      m.tri(q(t,2.168,.014),q(t+s*.074,2.262,.014),q(t+s*.037,2.717,.014),'#794c36',M.plank);
      for(const h of [2.16,2.709]){
        m.quad(q(0,h,.017),q(.746*s,h,.017),q(.746*s,h+.091,.017),q(0,h+.091,.017),'#514542',M.metal);
        m.stem(q(.582*s,h+.046,.007),q(.582*s,h+.046,.026),.017,.014,'#a77b51',M.metal,5);
      }
    }
  }
  // 青苔沿受潮石缝爬高。砂岩的三层压边各有接缝，表面的崩口一直延到斜切面。
  function footing(m,x,y,z,side,end,o){
    const seed=571+side*7+end*29,sun=side>0&&end>0;
    const stoneCol=tint('#726455','#9e8971',hash(seed,1));
    const stain=o.snow?'#566664':'#4f6244';
    stone(m,x,y,z+.614,.364,.385,1.141,1,x+y,stoneCol,{N:8,flat:true,moss:tint(stoneCol,stain,sun?.21:.53)});
    const layers=[[.537,.989,.331,'#837565'],[.976,1.269,.308,'#a3937c'],[1.251,1.473,.342,'#8a735e']];
    for(const [i,[low,high,r,ink]]of layers.entries()){
      let last;
      const n=10;
      for(const [j,[h,k]]of [[low,.921],[low+.043,1],[high-.054,.991],[high,.921]].entries()){
        const ring=[];
        for(let a=0;a<n;a++){
          const code=83*i+a,chip=hash(seed,code+5)<.197&&j>1;
          const ang=a*tau/n+.32*hash(i,seed),dx=cos(ang),dy=sin(ang);
          const d=r*k*(.977+.048*hash(code,seed))-(chip?.039:0);
          const p=[x+d*dx,y+d*dy,z+h-(chip&&j===2?.063:0)];
          const wet=(.35-.17*dx+.132*hash(seed,a+15))*(sun?.41:1)*(1-i*.431);
          const base=dim(ink,(chip?.8:.982)*(.928+.101*hash(a,seed)));
          const shade=j===3?1.145:j===0?.69:.842+.113*j;
          ring.push(vertex(p,norm(dx,dy,[-.87,-.08,.27,1.59][j]),dim(tint(base,stain,wet),shade)));
        }
        if(last)for(let a=0;a<n;a++){
          const b=(a+1)%n;
          quad(m,last[a],last[b],ring[b],ring[a],M.rock);
          if(j===3)m.tri(ring[a].p,ring[b].p,[x,y,z+high],dim(ink,1.047),M.rock);
        }
        last=ring;
      }
    }
    const post=[z+1.424,z+1.791,5.18,8.94,11.183].map(h=>[x,y,h]);
    shaft(m,post,[.191,.189,.18,.171,.165],tint(cedar,'#764e39',.33*hash(seed,71)),M.plank,9,false,seed);
    if(side<0&&end>0)mendPost(m,x,y,z);
    if(!sun){
      const a=side<0?(end>0?.11:2.76):.726;
      for(let i=0;i<6;i++){
        const r=.031+.041*hash(seed,i+59),b=a+.196*i;
        const p=offset([x,y,z+.59],b,.302+.017*hash(seed+8,i),.033*sin(b*4.6));
        m.ball(...p,r,r*1.37,tint(stain,o.moss,.127+.52*hash(seed,i)),M.moss,3,5);
      }
    }
    // 旧石外侧有几片贴地的矮草。顺着原本能走的路留白，落叶按脚下坡面卷曲。
    const az=Math.atan2(end*.732,side);
    for(let j=0;j<13;j++){
      const a=az+(j-6)*.277+.117*hash(j,seed),r=.378+.189*hash(seed,j);
      const X=x+cos(a)*r,Y=y+sin(a)*r;
      if(pathDistance(X,Y)<.649)continue;
      const base=[X,Y,floor(X,Y)-.054],gold=o.autumn||o.winter;
      const green=tint(...o.grass,.095+.398*hash(j+4,seed));
      if(j===5&&side<0&&!o.winter)fern(m,X,Y,.681+.281*hash(seed,55),seed+4,o);
      else if(j%4===2)grit(m,X,Y,.074+.044*hash(seed,j),a,.139,seed+j,o.rock);
      else for(let k=-2;k<3;k++){
        const reach=.109+.18*hash(j,k+seed),w=.023+.032*hash(j,seed+k+49);
        const h=(.264+.494*hash(k,seed+j))*(o.snow?.46:sun?.69:1)*(1-.167*abs(k));
        const ink=gold&&k===1?tint(green,'#b88c55',.65):green;
        lance(m,base,a+.73*k,reach,w,h,.094,ink,.18);
      }
      if(j%3!==1||o.snow)continue;
      const q=(u,v,h=0)=>{
        const x=X+u*cos(a)-v*sin(a),y=Y+u*sin(a)+v*cos(a);
        return [x,y,floor(x,y)+.012+h];
      };
      const ink=gold?'#ba7042':'#997847';
      const tip=q(.237,0,.026),heel=q(0,0),fold=q(.126,.008,.04);
      for(const s of [-1,1]){
        const rim=q(.115,.066*s);
        m.tri(heel,fold,rim,dim(ink,1.071+.127*s),M.flat);
        m.tri(rim,fold,tip,dim(ink,.967+.135*s),M.flat);
      }
    }
    if(sun)return;
    // 紧贴柱础的附生藤从泥土向上，绕过出檐和金属环，再沿木柱攀升。
    const lean=side<0?1:-1,base=side<0?(end>0?2.62:-2.89):-1.09;
    const knots=[[0,.391],[.56,.389],[.69,.345],[1.19,.317],[1.27,.362],[1.493,.349],
      [1.547,.221],[1.764,.205],[2.136,.193],[2.79,.182],[3.572,.181],[4.417,.179]];
    if(side>0)knots.length=7;
    if(end<0&&side<0)knots.length=10;
    const stem=knots.map(([h,r],j)=>offset([x,y,z],base+lean*(j*.127+.15*sin(j*.913)),r,h-.039*(j===0)));
    shaft(m,stem,stem.map((_,i)=>.016-i*.00089),'#615839',M.plank,4,false);
    for(let j=1;j<stem.length;j++){
      const p=stem[j],a=Math.atan2(p[1]-y,p[0]-x);
      for(const sign of [-1,1]){
        if(o.winter&&hash(j+sign,seed)<.64)continue;
        const ink=tint(o.autumn?'#875033':'#365a44',o.winter?'#939278':o.moss,.135+.649*hash(j+sign,seed));
        const r=(.121+.093*hash(seed+sign,j))*(1-.021*j),axis=a+sign*(.798+.524*hash(seed+j,sign));
        const root=sign<0?blend(stem[j-1],p,.688):p;
        ivy(m,root,axis,r,ink,seed+j*23+sign);
      }
    }
  }

  // 山墙只封住横梁和斜撑之间，顶端仍通风。深处的篾条托底；石灰层沿破口折回，
  // 面向溪流的一边受风雨更多。裂纹、厚边和底材由同一条边界生成。
  function gable(m,ox,y,end,s){
    const seed=53+41*end+17*s,w=1.513,h=3.709;
    const at=(u,z,d)=>[ox+s*u,y+d,11.053+z];
    const limit=u=>h*(1-u/w);
    const lime=tint('#d1b28c','#efe0b2',.37+.41*hash(seed,2));
    m.tri(at(0,0,0),at(w,0,0),at(0,h,0),'#645248',M.plank);
    for(const face of [-1,1]){
      const out=face===end,n=[0,face,0],skin=.061*face;
      const wet=out?(end<0?s<0?1:.49:s<0?.72:.37):end>0&&s<0?.36:.13;
      const a=.163+.441*hash(seed,face),span=.387+.341*hash(seed,33+face);
      const gap=[[0,0],[a,0]],skew=hash(seed+13,face*2);
      for(let i=1;i<12;i++){
        const k=(i+.181*hash(seed+face,i))/12,u=a+span*k;
        const z=wet*sin(k*PI)**(.462+.649*skew)*(.475+.521*hash(i+5,seed+face)+.221*sin(k*9+skew*PI));
        gap.push([u,min(limit(u)*.728,z)]);
      }
      gap.push([a+span,0],[w,0]);
      const chip='#905f46',lip='#dabc96',core='#645248';
      if(wet>.19){
        // 底材连成一片，露出的细木篾仅在脱落处出现；手抹灰的亮边不会伸入底下。
        for(let j=0;j<6;j++){
          const b=.091+j*.173,c=b+.112;
          const u=min(a+span,w*(1-c/h));
          if(u<=a||b>wet*1.33)break;
          const t=.016*face;
          m.quad(at(a,b,t),at(u,b,t),at(u,c,t),at(a,c,t),j%2?'#996743':'#b68e61',M.plank);
          m.quad(at(a,c,t),at(u,c,t),at(u,c,0),at(a,c,0),core,M.plank);
        }
      }
      const panel=(u,z,bright)=>{
        const wash=dim(lime,bright*(.918+.133*noise(u*5,z*.8,seed))*(out?1:.925));
        return vertex(at(u,z,skin),n,wash);
      };
      const stroke=([u,z])=>{
        const H=limit(u),rise=min(.275+.38*hash(u,seed),H-z);
        return [panel(u,z,.772+.146*hash(u+face,seed)),
          panel(u,z+rise,.974+.066*hash(u+3,seed)),panel(u,H,.911)];
      };
      for(let i=1;i<gap.length;i++){
        const a=gap[i-1],b=gap[i],A=stroke(a),B=stroke(b);
        for(let k=0;k<2;k++){
          if(A[k].p[2]<A[k+1].p[2])tri(m,A[k],B[k],A[k+1],M.plaster);
          if(B[k].p[2]<B[k+1].p[2])tri(m,B[k],B[k+1],A[k+1],M.plaster);
        }
        if(a[1]+b[1]>.01){
          m.quad(at(...a,skin),at(...b,skin),at(...b,0),at(...a,0),i%3?chip:lip,M.plaster);
          const r=.023+.051*hash(i,seed);
          const tip=at((a[0]+b[0])*.5,(a[1]+b[1])*.5+r,skin*1.042);
          m.tri(A[0].p,B[0].p,tip,i%2?lip:'#b49370',M.plaster);
        }
      }
      if(wet>.3){
        // 裂线在抹灰面上逐渐收尖，止于斜撑下方。
        let [u,z]=gap[6],v=skin*1.066;
        for(let j=0;j<5;j++){
          const x=u-.076+.121*hash(j,seed),H=z+.127+.14*hash(seed,j+7);
          if(H>=limit(x)-.12||x<.094)break;
          m.quad(at(u-.007,z,v),at(u+.009,z,v),at(x+.004,H,v),at(x-.003,H,v),'#93755d',M.plaster);
          if(j===2)m.tri(at(x-.011,H,v),at(x+.009,H,v),at(max(.08,x-.203),H+.143,v),'#af9078',M.plaster);
          u=x;z=H;
        }
      }
      if(out){
        // 雨从榫口向下洇，一道旧灰边已干出浅白色。背侧不重复刷这些痕迹。
        for(let k=0;k<5;k++){
          const x=.151+.971*hash(seed+21,k),z=limit(x)-.108;
          const length=min(z-.218,.173+.534*hash(k,seed+8))*wet;
          const w=.019+.041*hash(k,seed+71),d=skin*1.087;
          if(z-length<1.021*wet||length<=.048)continue;
          const base=dim(lime,.86+.053*hash(seed,k));
          m.tri(at(x-w,z,d),at(x+w,z-.076,d),at(x+.008,z-length,d),base,M.plaster);
          m.tri(at(x-w,z,d),at(x-w,z-.106,d),at(x-.011,z-length*.68,d),dim(lime,.968),M.plaster);
        }
      }
    }
  }
  function pavilion(m,o){
    const bias=-.318,w=3.146,d=2.936;
    const ox=31,oy=36;
    const ink='#453a38',plum='#794739',slate='#495764',ash='#8d664f';
    rodRest(m);
    const log=(a,b,r,c=walnut,N=6,R=r,mat=M.plank)=>m.stem(a,b,r,R,c,mat,N);
    const ridge=(side,t,l,dz=0)=>{
      const x=ox+bias+(side*w-bias)*t;
      const alt=18.591-7.397*t-.921*sin(t*PI)+.376*l*l+.263*l*t+dz;
      return [x,oy+d*l,alt];
    };
    // 屋脊偏向水面。瓦面短边错开，板底连续；下面是真正的弓梁和杉木椽。
    for(const side of [-1,1]){
      const r=(t,s,k=0)=>ridge(side,t,s,k);
      for(let i=0;i<8;i++){
        const a=i/8,b=(i+1)/8;
        for(let j=0;j<11;j++){
          const edge=k=>k===0?-1:k===11?1:-1+(k+(i%2?.211:-.191))*2/11;
          const u=edge(j),v=edge(j+1);
          const Q=.147+.059*hash(i,j),snow=o.snow&&i<7;
          const worn=hash(i+side*47,j*3+17);
          const color=snow?tint('#d3d9dc','#e4e6df',hash(j,i)):
            tint(slate,'#79655b',.542*worn+.139*(i===7));
          const mat=snow?M.snow:M.plank;
          const A=r(a,u),B=r(a,v),C=r(b,v-.003,Q),D=r(b,u+.003,Q);
          // 迎风的瓦鼻有小缺口，缺角下方仍能看见木望板。背阴的下排缝边才生斑苔。
          const chipped=!snow&&worn<.147&&i<7;
          if(chipped){
            const left=blend(C,D,.261),right=blend(C,D,.573),nick=blend(blend(C,D,.393),A,.188);
            m.tri(A,B,C,color,mat);m.tri(A,C,left,color,mat);m.tri(A,left,nick,color,mat);
            m.tri(A,nick,right,color,mat);m.tri(A,right,D,color,mat);
            const seam=[C,left,nick,right,D];
            for(let p=1;p<seam.length;p++){
              const l=seam[p-1],r=seam[p];
              m.quad(l,r,plus(r,0,0,-.224),plus(l,0,0,-.224),p===2?'#a18066':ink,M.plank);
            }
          }else{
            m.quad(A,B,C,D,color,mat);
            m.quad(D,C,r(b,v,-.054),r(b,u,-.054),snow?'#a5acb4':ink,M.plank);
          }
          if(!snow&&side<0&&i>2&&j<8&&worn>.443&&worn<.791){
            const q=(a,b,h)=>plus(blend(A,blend(C,D,b),a),0,0,h);
            const ivy=tint('#435644',o.moss,.24+.513*hash(j,i));
            const end=.395+.324*hash(j,i+9);
            m.tri(q(.966,.973,.041),q(end,.946,.019),q(.86,.58,.027),ivy,M.moss);
            m.tri(q(.997,.92,.028),q(.814,.784,.034),q(.963,.371,.019),dim(ivy,.88),M.moss);
          }
          if(i===7)m.quad(r(1,u,.014),r(1,v,.014),r(1,v,-.483),r(1,u,-.483),walnut,M.plank);
        }
        for(let j=0;j<4;j++){
          const u=j*.5-1,v=u+.5;
          m.quad(r(a,u,-.286),r(b,u,-.286),r(b,v,-.286),r(a,v,-.286),i%3===1?ash:cedar,M.plank);
        }
        for(const k of [-1,1]){
          m.quad(r(a,k,.166),r(b,k,.166),r(b,k,-.358),r(a,k,-.358),plum,M.plank);
          log(r(a,k,-.172),r(b,k,-.172),.071,walnut);
          if(k===1)log(r(a,1.024,-.091),r(b,1.024,-.091),.027,honey,5);
        }
      }
      for(const z of [-.94,-.694,-.356,0,.341,.627,.947]){
        for(let i=0;i<4;i++)log(r(i*.25,z,-.371),r((i+1)*.25,z,-.371),.081,walnut);
      }
      for(let j=0;j<4;j++)log(r(1,j*.5-1,-.324),r(1,j*.5-.5,-.324),.099,ink);
      for(const t of [.258,.71])log(r(t,-.974,-.463),r(t,.974,-.463),.108,cedar);
    }
    for(let j=0;j<6;j++){
      const A=ridge(1,0,j/3-1,.067),B=ridge(1,0,(j+1)/3-1,.067);
      log(A,B,.147,o.snow?'#e1e2da':plum,8,.143,o.snow?M.snow:M.plank);
    }
    const bracket=(x,y,dx,dy)=>{
      const p=t=>[x+dx*t,y+dy*t,10.992-2.176*(1-t)**2.076];
      shaft(m,[p(0),p(.272),p(.547),p(.824),p(1)],[.109,.112,.125,.101,.081],ash,M.plank,6);
      log([x,y,8.879],[x+dx*.692,y+dy*.692,10.986],.051,ink,5);
    };
    for(const side of [-1,1]){
      const x=ox+side*2.044;
      for(const end of [-1,1]){
        // 左前柱避开从桥端来的斜路，承托长梁，下面石础埋入实际地面。
        const [,y]=pierFoot(side,end),z=floor(x,y);
        footing(m,x,y,z,side,end,o);
        for(const H of [z+1.571,8.931,10.075])m.cyl(x,y,H,H+.141,.208,.209,ink,M.metal,9);
        m.cyl(x,y,10.236,10.79,.197,.327,walnut,M.plank,8);
        m.cyl(x,y,10.724,10.936,.339,.339,ash,M.plank,8);
        bracket(x,y,0,-end*1.198);
        if(!(end===1&&side<0))bracket(x,y,-side*1.171,0);
        else log([x,y,8.863],[x+.88,37.896,11.039],.091,cedar);
        const px=(x-ox-bias)/(side*w-bias);
        log([x,y,11.014],ridge(side,px,(y-oy)/d,-.167),.137,walnut);
        log([x,y,11.081],ridge(side,.356,(y-oy)/d,-.216),.093,cedar);
      }
      const y=36+side*1.89;
      log([28.28,y,11.071],[33.713,y,11.071],.144,ink,8);
      log([x,33.347,11.179],[x,38.557,11.179],.142,walnut,8);
      log([ox+bias,y,11.041],[ox+bias,y,18.15],.137,ink,7);
      for(const k of [-1,1]){
        gable(m,ox+bias,y,side,k);
        // 外斜撑压在灰面外侧。穿销贯通两道交错的木梁，避免互相切穿或埋入灰面。
        const post=[ox+bias,y+side*.154,11.217];
        const joint=ridge(k,.482,(post[1]-oy)/d,-.146);
        log(post,joint,.089,ash);
        log([ox+bias+k*1.536,y,10.97],[ox+bias,y,14.783],.08,walnut);
        const t=(14.783-post[2])/(joint[2]-post[2]+abs(joint[0]-post[0])*(14.783-10.97)/1.536);
        const pin=blend(post,joint,t);
        log(plus(pin,0,-.232*side,0),plus(pin,0,.124*side,0),.034,ink,7,.037,M.metal);
        log(plus(pin,0,.082*side,0),plus(pin,0,.134*side,0),.047,'#ad8051',6,.042,M.metal);
        // 斜撑靠横梁处的木销与挡雨铜垫。
        const u=ox+bias+k*1.477,z=11.126;
        log([u,y,z],[u,y+.17*side,z],.056,ink,7,.059,M.metal);
        log([u,y+.123*side,z],[u,y+.197*side,z],.037,honey,6);
      }
    }
    log([ox+bias,33.211,18.047],[ox+bias,38.742,18.047],.133,ink);
    log([28.937,35.27,12.283],[33.068,35.27,12.283],.076,walnut);
    for(const s of [-1,1])log([31+s*2.043,35.27,11.179],[31+s*2.043,35.27,12.328],.074,ink);
    log([31,35.27,11.793],[31,35.27,12.322],.034,ink,5);
    hangingLamp(m,...lightRoom.bulb);
    // 吊牌做成流线形的木鳟，薄铜鳞顺水排列。双绳将它挂在前桁架上。
    const trout=(u,v,h)=>[ox+bias+u,38.654+v,13.72+h];
    log([ox+bias-1.427,38.648,15.584],[ox+bias+1.421,38.648,15.584],.08,walnut);
    for(const s of [-1,1]){
      log([ox+bias+1.161*s,38.648,15.584],ridge(s,.326,.919,-.099),.074,ink);
      log(trout(.493*s,0,.647),trout(.493*s,0,1.874),.026,honey,5,.026,M.cloth);
    }
    const contour=[[-1.239,.863],[-.686,.321],[-.422,.589],[-.186,1.084],[.228,.793],
      [.629,.614],[.898,.269],[1.023,-.038],[.667,-.426],[.366,-.657],[-.119,-.831],
      [-.213,-.607],[-.671,-.238],[-1.171,-.901],[-1.068,-.024]];
    for(let j=0;j<contour.length;j++){
      const q=(j,s)=>trout(contour[j][0],s,contour[j][1]),k=(j+1)%contour.length;
      m.quad(q(j,-.08),q(k,-.08),q(k,.084),q(j,.084),ink,M.plank);
      m.tri(q(j,.084),q(k,.084),trout(-.589,.137,0),j<7?'#47615d':'#9a7450',M.plank);
      m.tri(q(k,-.08),q(j,-.08),trout(-.589,-.093,0),walnut,M.plank);
    }
    for(const [r,c,v] of [[.076,cream,.114],[.043,ink,.121]])m.disc(...trout(.701,v,.094),r,'v',c,M.plank,11);
    for(let k=0;k<5;k++){
      const x=.411-.173*k;
      const P=t=>trout(x-.121*sin(PI*t),.155,.454-t*.794);
      for(let j=0;j<5;j++)log(P(j/5),P((j+1)/5),.012,honey,4);
    }
    // 网绳在东侧立柱之间晒干。上端结在横梁，弧底在举手高度之上，四周依旧能走动。
    const net=(k,t)=>[33.046+.21*sin(PI*t)+.024*sin(k*12+t*3),34.176+3.636*k,
      11.181-.874*k*(1-k)-t*(.971+.112*sin(11.91*k))];
    for(let i=0;i<13;i++){
      const a=i/13,b=(i+1)/13;
      log(net(a,0),net(b,0),.021,cedar,5,.021,M.cloth);
      log(net(a,1),net(b,1),.021,walnut,5,.021,M.cloth);
      if(i%2===0)m.ball(...net(a,.079),.077,.172,i%4?plum:honey,M.plank,3,6);
      for(let j=0;j<3;j++){
        const l=j/3,r=(j+1)/3;
        log(net(a,l),net(b,r),.008,'#af8864',3,.008,M.cloth);
        log(net(a,r),net(b,l),.008,'#a88664',3,.008,M.cloth);
      }
    }
    for(const s of [0,1])log(net(s,0),net(s,1),.023,cedar,4);
    // 储饵台的四脚各有垫石。桌腿下端浸水变色，贴桌面处有楔木和旧铆钉。
    for(const side of [-1,1])for(const sign of [-1,1]){
      const x=31+side*1.39,y=35.2+.517*sign,z=floor(x,y);
      stone(m,x,y,z+.208,.223,.192,.439,.32*side,x+y,'#927960',{flat:true,N:7});
      shaft(m,[[x,y,z+.196],[x,y,z+.624],[x,y,4.063]],[.146,.145,.127],cedar,M.plank,7,false,x-3*y);
      m.cyl(x,y,z+.251,z+.343,.149,.15,ink,M.metal,8);
      m.box(x-.139,y-.138,3.178,x+.137,y+.141,3.779,ash,M.plank);
      log([x,y,3.413],[x,y+.162*sign,3.413],.041,ink,7,.049,M.metal);
      if(side*sign<0)for(let j=0;j<6;j++){
        const a=j*.94,r=.188+.081*hash(j,x);
        const p=offset([x,y,z-.061],a,r);
        lance(m,p,a,.162,.037,.196+.157*hash(j,y),.082,tint(...o.grass,.118+.275*hash(j,y)),.086);
      }
      if(sign<0)pole(m,[x,y-.064,1.91],[31+side*.46,y-.064,4.22],.069,.067,honey);
    }
    for(const y of [34.68,35.72])m.box(29.45,y-.094,3.45,32.55,y+.094,4.16,walnut,M.plank);
    for(let i=0;i<4;i++){
      const v=34.421+i*.391;
      plank(m,v,v+.383,29.23,32.77,29.23,32.77,4.218,.193,i%2?'#b78351':'#ae784a',79+i);
    }
    // 箱下摊一层旧麻布，吸水并衬平桌板。只在靠手一面露出叠边。
    m.box(29.364,34.603,4.219,32.636,35.831,4.251,'#745745',M.cloth);
    m.box(29.447,35.795,4.22,32.358,35.862,4.261,'#c2a270',M.cloth);
    for(let i=0;i<17;i++){
      const u=29.488+i*.166+.012*hash(i,31);
      m.quad([u,35.838,4.266],[u+.086,35.838,4.266],[u+.095,35.857,4.266],[u,35.855,4.266],
        i%2?'#885445':'#d6bf93',M.cloth);
    }
  }

  // 实物饵箱直接接收准星。盘内从左到右与菜单顺序一致，分别装蚯蚓、蟋蟀、面团和拟饵。
  function tackle(m){
    m.pk(box.pk);
    const bottom=4.25,back=34.67,front=35.72;
    const liner='#493935';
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
    tray(31,35.195,bottom,1.19,.451,.792,'#8b543e');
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
    const palette=['#a35b46','#dfb579','#719788'];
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
    const fold=.111*sin(l*5.51+k*.51+t*.387)+.054*sin(l*13.03+k*.81-t*.526);
    const spill=(.093+.144*abs(u))*sin(PI*t),drop=t*t*(1.08-.08*t);
    return [lerp(x,X,t)+l+.083*sin(t*3.14+.73*l)+.13*sin(4*t+u)*u*u+spill*fold,
      lerp(y,Y,t)+(.5-v)*.31-.143*u*u-lip*(u*u*.473+.651)+fold*(.381+t*.733),
      lerp(z,Z,drop)+.127*cos(4*l+.63*k)+.286*(v-.5)-lip*(u*u*.79+.31*u)-fold*.34];
  }
  // 溪流顺一组偏斜的石隙冲开，硬层凸出，湿软层下切。沿同组节理布置
  // 上下几层的折角。根部埋入同一座山，不在坡面上垒一圈孤立的圆石。
  function ledgeRock(m,x,y,z,r,d,h,seed,col,o,vines){
    const old=m.sway,compact=h<3.51;
    const n=compact?8:11,lean=hash(seed,81)-.5,bend=.061+.135*hash(seed,29);
    const yaw=-.261+.39*hash(seed,36);
    const co=cos(yaw),si=sin(yaw),sun=hash(seed,23),salt=hash(seed,27);
    const top=[x+r*.11*lean,y-d*.058,z+h*.017],base=min(z-h,floor(x,y)-.323);
    const split=.369+.319*hash(seed,14),delta=.054+.081*hash(seed,59);
    const fault=.273+.712*hash(seed,164);
    const bands=compact?[[0,.661],[.47,.97],[.74,.897],[.92,.635]]:
      [[0,.753],[.256,.979],[split-.034,.917],[split,.918-.098*fault],[split+delta,.947],[.871,.874],[.951,.559+.169*sun]];
    const hard=dim(tint(col,'#73766f',.19),.914+.113*sun),wet=tint(col,'#354b51',.544);
    const scar=hash(seed,9),axis=.119+.426*hash(seed,5),ring=[];
    m.sway=-997;
    const surface=(A,B,C)=>{
      const a=A.p,b=B.p,c=C.p;
      const u=b[0]-a[0],v=b[1]-a[1],w=(b[2]-a[2])/K;
      const U=c[0]-a[0],V=c[1]-a[1],W=(c[2]-a[2])/K;
      const n=norm(v*W-w*V,w*U-u*W,u*V-v*U);
      const soften=(q)=>norm(...blend(n,q.n,.44));
      m.triN(a,b,c,soften(A),soften(B),soften(C),A.c,B.c,C.c,M.rock);
    };
    for(let i=0;i<bands.length;i++){
      const [t,size]=bands[i],row=[];
      const cap=i===bands.length-1,crack=!compact&&i===3;
      for(let j=0;j<n;j++){
        const a=tau*(j+.348*hash(seed,j+8))/n;
        const c=cos(a),s=sin(a);
        const grain=(.861+.207*hash(j,seed+9))/
          ((abs(c)**3.86+abs(s)**3.86)**(1/3.86));
        const cleft=(.538+.458*sin(2*a+salt*6.21))*fault;
        const notch=(.069+.173*hash(seed,j+11))*cleft;
        const f=size*grain*(.967+.067*hash(seed+i,j+4)-(crack?notch:0));
        const b=t*(1-t);
        const dx=(c*f+lean*(.41*t-.213)+.133*b)*r;
        const dy=(s*f+(1.-t)*bend+.329*lean*b)*d;
        const seam=(hash(seed,j+11)-.5)*.142+.091*sin(a*2+salt*6.81);
        const fract=(hash(seed+i,j+23)-.5)*(crack?.016:.041);
        const tilt=dx*axis-.062*dy;
        const pt=[x+co*dx-si*dy,y+si*dx+co*dy,
          lerp(base,z,t)+(t>0?tilt+h*(seam*(cap?.434:1)+fract):-.081)];
        const nrm=norm(c*co-s*si,s*co+c*si,cap?1.132:crack?-.164:.273);
        const rush=1-smooth((pt[2]+.37)/2.16);
        const dark=sin(2.07*a+3.695*salt)*.116+hash(j,seed+19)*.18;
        const moss=clamp(.214+.496*s+.276*hash(j,seed)+dark+.34*t);
        let pigment=tint(hard,wet,.201+.43*rush+.164*(1.-t));
        if(cap||i===bands.length-2||!compact&&i===2)
          pigment=tint(pigment,o.moss,moss*(cap?o.snow?.909:.421:.169));
        const chip=!compact&&i===4?1.033:crack?.941-.332*cleft:cap?1.031:.913;
        row.push(vertex(pt,nrm,dim(pigment,chip*(.861+.157*t+dark))));
      }
      const former=ring[i-1];
      if(former)for(let j=0;j<n;j++){
        const k=(j+1)%n;
        surface(former[j],former[k],row[k]);surface(former[j],row[k],row[j]);
      }
      ring.push(row);
    }
    const rim=ring.at(-1),start=ring[0];
    const crest=vertex(top,UP,tint(hard,o.moss,o.snow?.848:.193+.312*scar));
    for(let j=0;j<n;j++){
      const k=(j+1)%n;
      surface(rim[j],rim[k],crest);
      m.tri([x,y,base-.653],start[k].p,start[j].p,wet,M.rock);
      if(compact||j===0||j>=n*.44||hash(seed,j+22)<.29)continue;
      // 横缝接水，蕨根和藤根从露头上一道实际的边长出。下缘留出瀑口。
      const edge=hash(j,seed+17)>.694?4:bands.length-1;
      const u=ring[edge][j].p,v=ring[edge][k].p;
      const p=blend(u,v,.193+.596*hash(j,seed+67));
      if(p[2]<.67||p[2]<floor(p[0],p[1])-.127)continue;
      const s=(r+d)*(.13+.059*hash(seed,j+53));
      vines.push({p,a:tau*(j+.5)/n+yaw,s,seed:seed*8+j,height:h});
    }
    m.sway=old;
  }

  function hangingGarden(m,o,vines){
    const old=m.sway;
    for(const {p,a,s,seed,height:h} of vines){
      const base=dim(o.moss,.67),sun=tint(o.moss,o.snow?'#f4f6f8':'#a8b866',.42);
      const side=hash(seed,19)>.5?-1:1;
      const root=plus(p,0,0,-.012);
      for(let j=0;j<5;j++){
        const u=seed*5+j,angle=a+(hash(u,72)-.5)*2.614,l=s*(.643+.768*hash(u,42));
        const up=(j<2?.73:-.71)*l*(.83+hash(u,229));
        frond(m,root,angle,l,.309*l,up,.51*l,base,sun,j%2?5:14,u,0,.128,true);
      }
      if(hash(seed,3)<.179||o.snow&&side<0)continue;
      const len=min(h*.661,p[2]-.147,s*(3.11+3.661*hash(seed,17)));
      const n=4+roundDown(4*hash(seed,7));
      let prev=root;
      for(let j=1;j<=n;j++){
        const t=j/n,l=s*(.176+.647*sqrt(t)+.151*sin(seed+7*t));
        const tip=offset(root,a+.21*side*sin(t*6.671),l,-len*t);
        const u=seed*13+j,ink=tint(base,sun,.053+.711*hash(u,81));
        const low=Math.round((j-1)*.22/n*24)/24,wind=Math.round(t*.22*24)/24;
        const width=.021*(1.-.57*t);
        m.tri(prev,offset(prev,a+PI/2,width),tip,'#534f34',M.leaf);
        const k=m.w.length-3;
        m.w[k]=m.w[k+1]=low||.001;m.w[k+2]=wind;
        const size=s*(.388+.374*hash(seed,j))*(1-.577*t);
        frond(m,tip,a+(j%2?-1:1)*1.257,size,size*.514,-.984*size,.157*size,
          dim(ink,.879),sun,15,u,wind,wind+.072);
        prev=tip;
      }
    }
    m.sway=old;
  }

  function cliff(m,o){
    const vines=[],walls=[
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
      ledgeRock(m,x,y,z,w,d,h,seed,tone,o,vines);
      for(let j=0;j<3;j++){
        const a=angle+j*2.1,[u,v]=offset([x,y,z],a,w*.872);
        if(u>15&&u<18.47&&v>7.19&&v<10.71)continue;
        const top=floor(u,v),b=.173+.47*hash(i+47,j);
        ledgeRock(m,u,v,top+b*2.76,b*1.61,b*1.19,b*4.77,seed+j+274,tone,o,vines);
      }
    }
    hangingGarden(m,o,vines);
    for(let k=0;k<falls.length;k++){
      const n=k===3?6:21,point=(u,t)=>{
        const p=cascade(k,u,t),a=cascade(k,u,t-.004),b=cascade(k,u,t+.004);
        const right=cascade(k,u+.004,t),left=cascade(k,u-.004,t);
        const slope=(right[1]-left[1])/max(.0001,right[0]-left[0]);
        const normal=norm((b[2]-a[2])*slope,a[2]-b[2],(b[1]-a[1])*K);
        const fold0=noise(u*3.67,t*.271,73+k),thread=noise(u*13,t*1.83,48+k);
        const foam=smooth((t-.784)/.211);
        const under=smooth(t*6)*.161,fold=.067*cos(u*18.5+k*4+t);
        const c=tint('#354e5c','#d8e5da',clamp(.084+thread*.327+fold0*.314+.437*foam+.046*abs(u)+under+fold));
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
        const d=(.008+.021*hash(k+13,i))*sin(start*PI)*min(1,2*R);
        if(d<.002)continue;
        // 落水沿同一条岩唇开始，在重力作用下拉长。泡沫从深色水舌中分离，接回水潭。
        const a=start*(1-span),l=a+span;
        let prev;
        for(let j=0;j<5;j++){
          const f=j/4,s=lerp(a,l,f),v=u+.011*cos(f*3.39+1.71*i)+.017*sin(i*.836+s*4);
          const p=plus(cascade(k,v,s),0,.062+.043*sin(s*PI),.041);
          const w=d*(.141+.962*sin(PI*f))*(.684+.736*s);
          const strip=[plus(p,-w,.004,0),plus(p,w,-.003,.019)];
          if(prev)m.quad(prev[0],prev[1],strip[1],strip[0],j===4?'#a5d1ca':i%3?'#d7ede4':'#a0cfce',M.flat);
          prev=strip;
        }
      }
      // 泡团贴着真实落点随各股水舌起伏，同一行只建一次公共点。
      // 把泡头打散成大小不同的半月形，前沿渐沉入水，不竖起一道齐整的墙。
      const teeth=k===3?12:29;
      let previous;
      for(let j=0;j<=teeth;j++){
        const u=j/teeth*2-1,point=cascade(k,u,1),x=point[0],y=point[1];
        const F=(k===3?.291:1)*(.139+.861*sin(Math.PI*j/teeth)**.52);
        const plume=.57+.238*sin(7.53*u+2.17*t+k)+.155*cos(17.12*u-2.136*t-k)+.086*sin(32.42*u+3.56*t);
        const little=.21+.28*hash(k+11,j);
        const rise=F*(.073+.348*plume+.09*sin(3.55*t+j*3));
        const arc=F*(.136+.406*plume+little*.27);
        const points=[[x,y-.153,z-.061],[x,y+.112*F,z+rise],
          [x+.093*sin(2*j+.83*t),y+arc,z+.017+rise*.193],
          [x+.036*cos(t+j),y+arc*(1+.708*plume),z-(k?.184:.086)]];
        if(previous){
          const foam=tint('#82b9bf','#f0fff2',.43+.37*plume);
          const n=norm(0,.39,.92);
          const draw=(a,b,A,B)=>m.triN(a,b,A,n,n,UP,foam,foam,'#c6e7de',M.flat)
            .triN(A,b,B,UP,n,UP,'#c6e7de',foam,'#cde5e3',M.flat);
          draw(previous[0],points[0],previous[1],points[1]);
          draw(previous[1],points[1],previous[2],points[2]);
          m.quad(previous[2],points[2],points[3],previous[3],'#96c9ce',M.water);
        }
        previous=points;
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
  // 溪谷的叶肩随枝条翻转，在叶柄和叶尖分别记录风量。短草也有完整的叶缘。
  function frond(m,p,a,len,w,h,bend,base,tip,kind,seed,start=0,end=.25,elbow=false){
    const co=cos(a),si=sin(a),lurch=hash(seed,33)-.5;
    const twist=(.342+.461*hash(seed,38))*lurch;
    const sweep=len*.367*(hash(seed,176)-.5),roll=.123+.415*hash(seed,71);
    const edge=(t,k,lum)=>{
      const v=k*w*(.979+.073*k*lurch),sweepAt=v+sweep*t*t;
      const lift=h*t+4*bend*t*(1-t)+v*twist-abs(v)*roll;
      const point=[p[0]+co*len*t-si*sweepAt,p[1]+si*len*t+co*sweepAt,p[2]+lift];
      const n0=-(h+4*bend*(1.-2*t))/(K*max(.147,len));
      const n=norm(n0*co-si*(k*roll-twist),si*n0+co*(k*roll-twist),1.29);
      return {p:point,n,c:tint(base,tip,lum),ink:[k,t,lerp(start,end,t)]};
    };
    const face=(a,b,c)=>{tri(m,a,b,c,M.leaf);m.crownUV(kind,a.ink,b.ink,c.ink)};
    // 柄两侧沿同一轴对称，常绿针束更低垂，叶尖从前一节向光再翻上来。
    const segment=(a,b)=>{face(a[0],a[1],b[0]);face(a[1],b[1],b[0])};
    const root=[edge(0,-1,0),edge(0,1,0)];
    // 将叶柄中点严格钉回起点，避免翻折和风动使一束叶子飘离枝条。
    const delta=p.map((v,i)=>v-(root[0].p[i]+root[1].p[i])*.5);
    for(const v of root)for(let j=0;j<3;j++)v.p[j]+=delta[j];
    const last=[edge(1,-1,.868+.132*lurch),edge(1,1,1)];
    if(elbow){
      const mid=[edge(.47,-1,.47),edge(.47,1,.54)];
      segment(root,mid);segment(mid,last);
    }else segment(root,last);
  }
  function lance(m,p,angle,reach,w,h,bend,ink,sw=.52,mat=M.leaf){
    const seed=p[0]*8.13+p[1]*6.414-angle;
    const style=w<.056||reach>w*3.2?12:w>.112?15:10;
    if(mat===M.leaf)return frond(m,p,angle,reach,w*1.232,h,bend*.874,dim(ink,.712),
      tint(ink,'#c8dc87',.145),style,seed,m.sway,sw,w>=.086||abs(bend)>.251&&w>.074);
    const L=offset(p,angle+PI/2,w),R=offset(p,angle-PI/2,w);
    const end=offset(p,angle,reach,h),q=offset(p,angle,reach*.416,h*.489+bend);
    const last=m.sway;
    m.sway=sw;
    m.tri(p,plus(q,L[0]-p[0],L[1]-p[1],0),end,ink,mat);
    m.tri(p,end,plus(q,R[0]-p[0],R[1]-p[1],0),dim(ink,.928),mat);
    m.sway=last;
  }
  // 沿真实木枝开出一扇扇透光的复叶。下方保留天空碎隙，不能补封底面。
  // 白桦轻而疏，山茱萸成对平展，枫梢高低错落，垂柳另有下垂的一年枝。
  function foliage(m,p,r,h,ink,seed,o,detail,sp){
    const willow=sp==='willow',birch=sp==='birch',dog=sp==='dogwood',low=sp==='laurel'||sp==='ivy';
    // 细枝和覆盖在它们上的细雪只接软碰撞。冬季的薄雪不能变成一个悬空的踏点。
    const prior=m.sway;
    m.sway=.001;
    const n=detail===2?6:detail?4:3,turn=.27+tau*hash(seed,41);
    const dimSide=tint(dim(ink,.681),'#284651',.255),sun=tint(ink,o.spring&&dog?'#f5d5c0':'#cbdc80',o.spring?.375:.237);
    const bark=birch?'#736956':dog?'#6b4b38':willow?'#575140':'#6d4b39';
    const thin=birch?.86:willow?.938:1;
    for(let i=0;i<n;i++){
      const k=seed+i*12.153,t=(i+.5)/n,b=turn+2.396*i+.426*hash(k,41);
      const len=r*(.348+.175*hash(k,42))*(1.-.118*t);
      const rise=h*(1.172*t-.471+.127*hash(k,73))*(dog?.79:1);
      const joint=offset(p,b,len,rise);
      m.stem(p,joint,max(.013,r*.019),max(.007,r*.009),dim(bark,.821+.221*t),M.leaf,3);
      const base=tint(dimSide,ink,t*.62);
      const high=tint(ink,sun,.579+.421*t);
      const m0=detail===2?5:detail?4:3;
      for(let j=0;j<m0;j++){
        const d=(j%2?1:-1)*((j+.14)/m0),s=k+j*37.14;
        const angle=b+2.729*d+.36*(hash(s,17)-.5);
        const gap=hash(s,65);
        const reach=r*thin*(.492+.476*hash(s,55))*(1.-.26*abs(d));
        let lift=h*((dog?.47:.73)*(t-.443)+.902*(gap-.49)-(willow?.379:birch?.224:.096));
        lift=max(lift,-.898*h-rise+.24*reach);
        if(o.winter&&!low){
          const tip=offset(joint,angle,reach*.829,lift+.294*reach);
          const thin=offset(joint,angle+1.54,.026);
          m.tri(joint,thin,tip,bark,M.leaf);
          if(j%2===0){
            const middle=blend(joint,tip,.622),C=offset(middle,angle+.797,.366*reach,.413*reach);
            m.tri(middle,offset(middle,angle+1.49,.023),C,dim(bark,.79),M.leaf);
            if(o.snow)m.tri(plus(joint,0,0,.009),offset(joint,angle-1.23,.068),plus(tip,0,0,.019),'#c2d3de',M.snow);
          }
          continue;
        }
        const type=willow?(j%2?7:8):birch?4+j%2:dog||low?5:6;
        const width=reach*(willow?.261:birch?.324:dog?.429:.388)*(.873+.229*hash(s,72));
        const hue=o.snow&&low?tint(ink,'#d8e3e8',.28+.61*t):dim(high,(.798+.26*gap+.126*t)*(dog?.947:1));
        const sway=.177+.18*hash(s,14);
        frond(m,joint,angle,reach,width,lift,.233*reach,base,hue,type,s,0,sway,detail===2||!(j%2));
        if(detail===2&&(j===0||j===1)){
          frond(m,joint,angle+(j?.615:-.637),.631*reach,.686*width,.066*reach+.638*lift,.128*reach,
            dimSide,dim(hue,.931),type,s+103,0,.82*sway,false);
        }
      }
    }
    m.sway=prior;
  }
  function willow(m,p,r,h,seed,c,low,winter){
    for(let j=0;j<8;j++){
      const a=tau*(j+.417*hash(j,seed))/8,b=.629+.219*hash(j,seed+41);
      const q=offset(p,a,r*b,-h*.186);
      const lateral=.286+.319*hash(seed,j),steps=5+roundDown(3*hash(seed,j+79));
      const d=min(q[2]-low-.312,h*(1.462+2.011*hash(j,seed+29)));
      if(d<1.09)continue;
      const origin=offset(p,a+.211,.481*r,.137*h),stalk=t=>Math.round((.061+.474*t)*24)/24;
      const wood=dim(winter?'#78654f':'#576544',.832+.177*hash(j,seed));
      m.stem(p,origin,.024,.015,wood,M.leaf,3);
      m.stem(origin,q,.016,.01,wood,M.leaf,3);
      let last=q;
      for(let k=1;k<=steps;k++){
        const t=k/steps,f=offset(q,a+.36*sin(3*t+j),lateral*sin(2.4*t)+.079*t,-d*t);
        const edge=offset(last,a+PI*.46,.024*(1.69-t));
        const phase=stalk(t);
        m.tri(last,edge,f,wood,M.leaf);
        const index=m.w.length-3;
        m.w[index]=m.w[index+1]=k===1?0:stalk((k-1)/steps);
        m.w[index+2]=phase;
        if(!winter)for(const side of [-1,1]){
          const reach=(.183+.169*hash(j+side,k))*(1.16-t*.413);
          const u=a+side*(.98+.483*sin(k+j));
          const hue=tint(c,'#cbd47a',.067+.308*t+.141*hash(k,seed+52));
          const drop=-.431-.316*hash(k+side,seed);
          frond(m,f,u,reach,reach*.286,drop,.035,dim(c,.791),hue,12,seed+k+side,phase,phase+.067);
        }
        last=f;
      }
    }
  }
  const trees=[
    // u、v、树种、主枝最高点、树冠半径、主枝倾向。近岸大树按站位手工避开镜头。
    [16.73,39.71,'willow',17.36,4.31,-.443],[15.837,33.32,'dogwood',13.18,2.68,-.79],
    [7.541,27.138,'willow',16.26,4.04,-.376],[8.68,30.09,'birch',15.28,2.82,-1.51],
    [6.21,17.56,'pine',18.44,2.42,.39],[9.088,15.7,'maple',15.67,3.67,.15],
    [20.71,8.73,'pine',14.6,2.37,1.22],[25.33,11.38,'dogwood',12.62,3.57,1.63],
    [28.82,13.89,'willow',12.92,3.54,1.27],[35.33,12.51,'birch',16.24,2.94,-.316],
    [37.632,24.14,'maple',18.46,3.93,-2.41],[39.83,32.64,'pine',18.28,2.67,-1.53],
    [37.812,36.418,'dogwood',12.41,2.834,-1.72],[30.54,42.33,'birch',20.12,3.36,1.863],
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
    [41.695,33.891,'pine',20.5,2.424,-1.164],[33.931,42.172,'pine',14.46,2.11,2.94],
    [28.77,45.461,'pine',18.367,2.271,-1.95]
  ];

  // 银杉长枝的主轴和侧梢分开，针簇沿短枝下垂。雪落在枝背，缝里仍透光。
  function silverFir(m,p,b,len,droop,seed,c,snow,close){
    const width=(.23+.104*hash(seed,23))*len;
    const root=offset(p,b,len*.48,len*(droop*.48-.192));
    const tip=offset(p,b,len,len*droop);
    const pine=snow?tint(c,'#c4d5dc',.41+.351*hash(seed,24)):c;
    const hue=dim(pine,.844+.173*hash(seed,3)),light=dim(pine,1.138);
    const shape=roundDown(hash(seed,117)*4);
    frond(m,p,b,len*.651,width,droop*.48*len-.237*len,-.164*len,hue,pine,shape,seed,0,.093,true);
    frond(m,root,b,len*.574,width*.893,tip[2]-root[2]+.196*len,-.126*len,pine,light,shape,seed+3,0,.217,true);
    for(const side of [-1,1]){
      const s=seed+side*.947,pitch=.487+.361*hash(s,31);
      const a=b+side*(.418+.811*hash(s,83)),l=len*(.341+.239*hash(s,71));
      frond(m,root,a,l,l*.348,len*(droop*.378-pitch*.687),-.097*len,hue,dim(pine,1.067),
        (shape+1)%4,s,0,.267,close);
      if(close)frond(m,root,a+.41*side,l*.781,l*.311,-len*.748,-.036*len,hue,pine,
        (shape+3)%4,s+31,0,.241,true);
    }
  }
  // 侧枝从真正扫过的主干中心取点。仅按解析曲线定位，弯折处可能露出一段悬空的枝头。
  function sapLine(pts,z){
    let i=1;
    while(i<pts.length-1&&pts[i][2]<z)i++;
    const a=pts[i-1],b=pts[i];
    return blend(a,b,clamp((z-a[2])/(b[2]-a[2])));
  }
  // 板根贴着三角地面外露一条窄脊。两侧一直埋进腐殖土，越到梢端越细、越暗。
  function girthRoot(m,p,axis,seed,b,reach,base,wood,near){
    const end=offset(p,b,reach);
    if(!inBounds(...end.slice(0,2),.13)||abs(p[2]-floor(...end))>1.87||pathDistance(...end)<1.06)return;
    const start=axis(.053),root=offset(start,b,.42*base),bend=(hash(seed,7)-.43)*.651;
    const split=.613+.647*hash(seed,19),mass=base*split,hue=tint(wood,'#60473c',.418);
    const rows=near?[0,.248,.51,.834,1]:[0,.419,.728,1];
    let last;
    for(const u of rows){
      const angle=b+bend*(1-2*u),left=angle+PI/2;
      const anchor=offset(blend(root,end,u),b+PI/2,bend*reach*u*(1-u));
      const w=mass*(.571*(1-u)**1.35+.069),h=mass*K*(1.64*(1-u)**4+.36*(1-u))-.059;
      const crown=dim(tint(hue,'#635e3b',.333*u),.882+.23*hash(seed,3)+.136*(1-u));
      const cut=(v,z,r,lum)=>{
        const [x,y]=offset(anchor,left,w*v);
        const n=norm(cos(left)*r+.291*cos(b),sin(left)*r+.291*sin(b),.936);
        return vertex([x,y,floor(x,y)+z],n,dim(crown,lum));
      };
      const row=[cut(-1,-.183,-1.28,.659),cut(-.19,h,-.32,1.081),cut(.387,h*.701,.529,.978),cut(1,-.177,1.27,.678)];
      if(last)for(let j=0;j<3;j++)quad(m,last[j],row[j],row[j+1],last[j+1],M.bark);
      last=row;
    }
  }
  function pine(m,p,h,r,seed,a,o,near,skyline){
    const bark='#755543',c=seed%2?'#416952':'#446b60';
    const tilt=(.571+.974*hash(seed,73)),pull=hash(seed,29)-.5;
    const knot=t=>offset(offset(p,a+.459*sin(5*t),tilt*t*(1.39-.432*t),h*t),a+1.51,
      pull*(.543*sin(6.94*t)+.221*sin(13.64*t)));
    const stem=[plus(p,0,0,-1.3),knot(.071),knot(.214),knot(.384),knot(.552),knot(.816),knot(1.031)];
    const center=t=>sapLine(stem,p[2]+h*t);
    shaft(m,stem,[.536,.342,.264,.221,.18,.109,.017],bark,M.bark,near?10:8,false,near?seed:0);
    // 挤在林间的幼枝先向下坠，向阳处重新向上翘。背光的断枝留下一小截。
    for(let i=0;i<(near?6:4);i++){
      const b=a+2.399*i+.629*hash(i,seed),t=.143+.059*i+.071*hash(seed,i),s=center(t);
      girthRoot(m,p,center,seed+i*.378,b,.782+.593*hash(seed,i),.321,bark,near);
      const len=.298+.576*hash(i+23,seed),rise=-.312+.729*hash(seed,i+51);
      const cap=offset(s,b+.127,len,rise);
      if(pathDistance(...cap)<1.66||!near&&i%2)continue;
      const collar=offset(s,b,len*.655,rise*.31+.151);
      shaft(m,[s,collar,cap],[.096,.066,.031],dim(bark,1.12),M.bark,5,false);
      shaft(m,[cap,offset(cap,b+.127,.034,.021)],[.031,.022],'#bb9467',M.bark,4,true);
      if(i%2===0){
        const spur=offset(collar,b+.472,.239,.35);
        shaft(m,[collar,spur],[.054,.013],bark,M.bark,4,false);
      }
    }
    const tiers=near?9:7,foot=max(.407,(skyline-p[2]+.716+.274*r)/h);
    for(let i=0;i<tiers;i++){
      const level=i/tiers,start=lerp(foot,1.003,level),n=6-(i>4?1:0)-(i>=tiers-2?1:0);
      const ink=dim(c,.789+.368*level),R=r*(1-.938*level**1.31);
      for(let j=0;j<n;j++){
        const b=seed*1.326+i*2.461+j*tau/n+.203*hash(j+7,seed+i);
        const len=R*(.683+.379*hash(j+seed,i));
        const root=center(start+.481*sin(2*i+j*3)*len/(r*h));
        const pitch=-.31+.298*hash(i,j+seed)+.719*level**2;
        if(i<2)shaft(m,[root,offset(root,b,len*.48,len*(pitch*.48-.192))],[.064,.023],bark,M.bark,4,false);
        silverFir(m,root,b,len,pitch,seed+i*5+j*.77,dim(ink,.893+.174*hash(seed+j,i)),o.snow,near&&i<3);
      }
    }
    for(let j=0;j<8;j++){
      const q=center(.926+.0071*j);
      lance(m,q,a+j*2.419,r*(.177-.016*j),.084,h*.071,.049,o.snow?'#dce6ec':dim(c,1.177),.27);
    }
  }
  // 取枝叶可覆盖的整段坡面。只按树根定高会让上坡一侧的树冠压到眼前。
  function crownFoot(p,r){
    let z=-4;
    const x=p[0],y=p[1],d=(r+.78)**2;
    for(let i=roundDown(x-r);i<=x+r+1;i++)for(let j=roundDown(y-r);j<=y+r+1;j++)
      if((x-i)**2+(y-j)**2<d)z=max(z,walkZ(i,j));
    return z+9.38;
  }
  function tree(m,p,h,r,seed,a,sp,o,near,skyline){
    const weep=sp==='willow',bloom=sp==='dogwood',birch=sp==='birch';
    const wood=birch?'#cfbfa2':weep?'#805f46':'#835a3b';
    const color=o.winter?'#737b72':o.autumn?(weep?'#af914d':birch?'#ca9a58':bloom?'#bd6e4d':'#af563d')
      :o.spring?(bloom?'#e5b39b':birch?'#9fbb70':weep?'#87ae67':'#c28b60')
      :bloom?'#648552':birch?'#77965b':weep?'#769c60':seed%3?'#b66d4c':'#959b58';
    const base=weep?.51:birch?.228:.353;
    const lean=(weep?.94:birch?.587:.71)*(.774+.613*hash(seed,32));
    const knot=t=>{
      const q=offset(p,a+.511*sin(t*5.29+seed*.34),r*lean*(.217*t+.093*t*t+.073*sin(t*4.57)),h*t);
      return offset(q,a+1.82,.237*sin(t*8.41)*lean);
    };
    // 主干两头、板根和主枝末端都埋在别的实体里，不为接合面另做封盖。
    const stem=[plus(p,0,0,-1.31),knot(.093),knot(.247),knot(.381),knot(.626),knot(.812),knot(.977)];
    const at=t=>sapLine(stem,p[2]+h*t);
    shaft(m,stem,[1.94,1.27,.994,.881,.642,.459,.22].map(t=>base*t),wood,M.bark,near?11:8,false,birch?-seed:near?seed:0);
    // 靠水老树从低处就能看见分杈，侧枝贴主干升高，折断处浅色木芯朝上。
    if(near&&!birch)for(let j=0;j<3;j++){
      const b=a+j*2.39+.8,t=.16+.061*j+.092*hash(seed,j),root=at(t);
      const collar=offset(root,b,base*1.06,.67);
      const length=base*(1.54+.35*hash(seed+37,j)),end=offset(root,b+.21,length,1.23+.94*hash(j,seed));
      if(pathDistance(end[0],end[1])<1.59)continue;
      shaft(m,[root,collar,end],[base*.62,base*.42,base*.21],wood,M.bark,6,false);
      shaft(m,[end,plus(end,0,0,.054)],[base*.211,base*.144],'#c29f6c',M.bark,6);
    }
    const roots=near?6:4;
    for(let j=0;j<roots;j++){
      const b=a+j*2.396+.262*hash(seed,j+3),reach=(.79+.663*hash(seed,j))*(weep?1.36:birch?.902:1.04);
      girthRoot(m,p,at,seed+j*.82,b,reach,base,wood,near);
    }
    const total=near?weep?8:7:5;
    for(let j=0;j<total;j++){
      const b=a+2.401*j+.143*hash(seed,j),t=j/total;
      const limit=(skyline-p[2]-.31+.412*t)/h;
      const start=max(.281+.302*t+.061*hash(seed,j),min(limit,.334+.285*t+.123*hash(seed,j+19)));
      const root=at(start),reach=(.926-.528*t)*r*(.732+.276*hash(j,seed));
      const q=offset(at(.649+.351*t),b,reach,h*.076*sin(j*2.3));
      const w=r*(.436+.142*hash(j,seed+3)),height=w*(.944+.25*hash(j,seed+9));
      const floorLine=crownFoot(q,w*1.29);
      q[2]=max(q[2],floorLine+height*1.103+.29*hash(seed,j))+(.19+1.31*t)*hash(j+71,seed);
      const fork=offset(blend(root,q,.52),b-1.267,.113*r,.32);
      if(pathDistance(...fork)<1.18)fork[2]=max(fork[2],floor(fork[0],fork[1])+8.66);
      const node=offset(blend(fork,q,.588),b+.441,.09*r,.267);
      const mid=offset(node,b+1.35,.317*r,1.44);
      const trunk=offset(blend(root,fork,.436),b+.521,.066*r,.439);
      shaft(m,[root,trunk,fork,node,q],[base*.669,base*.561,base*.376,base*.182,base*.058],wood,M.bark,near?7:5,false);
      if(near){
        pole(m,node,mid,base*.237,.024,wood,M.bark,5);
        const branch=offset(fork,b-1.071,.201*r,.412);
        shaft(m,[fork,branch,offset(branch,b+.113,.229*r,1.427)],
          [base*.29,base*.136,.026],wood,M.bark,5);
      }
      const ink=dim(color,.873+.173*hash(seed+5,j)+.138*t);
      foliage(m,q,w,height,ink,seed+j,o,near?2:1,sp);
      if(near&&j%2===0)foliage(m,mid,w*.631,height*.69,dim(ink,1.064),seed+23+j,o,1,sp);
      if(bloom&&near&&p[1]>43&&!o.winter){
        // 溪口山茱萸在枝端对生成簇。四枚苞片只在春天张开，夏秋让出叶脉和新梢。
        for(const sign of [-1,1]){
          const tip=offset(q,b+sign*.899,w*.992,-height*.723);
          const neck=offset(blend(node,tip,.51),b+.097*sign,.126,.121);
          shaft(m,[node,neck,tip],[.041,.028,.014],wood,M.bark,4,false);
          for(let u=0;u<3;u++){
            const stalk=blend(neck,tip,.537+.226*u),d=b+sign*(u===1?1.94:.28);
            lance(m,stalk,d,.176+.135*hash(seed,j*3+u),.091,-.214+.226*hash(j,u),.119,dim(ink,1.13+.071*u),.374);
          }
          if(o.spring&&j%2===0)bud(m,tip,.124,b,'#e9b4af',seed+j,4);
        }
      }
      if(weep&&(!o.winter||j%3===1)){
        const low=pathDistance(q[0],q[1])<1.69?floorLine+1.36:max(3.8,floorLine+.38);
        willow(m,q,w,height,seed+j,dim(ink,.947),low,o.winter);
      }
    }
    foliage(m,at(.958),r*.617,r*.596,dim(color,1.141),seed+74,o,near?2:0,sp);
  }
  function grove(m,o){
    const roots=[];
    trees.forEach(([x,y,sp,h,r,a],i)=>{
      const p=[x,y,floor(x,y)],near=i<16||x>25&&y>44||x>35&&y>31,seed=31+i*19;
      const skyline=crownFoot(p,sp==='pine'?r+.24:r*.789),reach=max(h,skyline-p[2]+(sp==='pine'?7.03:5.316))
        +(sp==='pine'?hash(i,91)*2.84:hash(i,34)*2.571);
      m.pk(PP.DEST.PK.tree+roots.length);
      if(sp==='pine')pine(m,p,reach,r,seed,a,o,near,skyline);
      else tree(m,p,reach,r,seed,a,sp,o,near,skyline);
      roots.push([x,y,sp,p[2]]);
      m.pk(0);
    });
    PP.DEST.restoreTrees('brook',roots);
  }

  function bud(m,p,size,a,ink,seed,N=5){
    const c=cos(a),s=sin(a),old=m.sway,n=norm(.463*c,.463*s,1);
    const low=tint(ink,'#b35b4f',.27),high=tint(ink,'#fff5de',.31);
    m.sway=.413;
    // 栈桥、石阶和亭脚的花会被看到正面。用回卷的叶缘、受光脊和浅色喉部打开花瓣。
    const close=N===5&&size>.162&&(p[1]>37||abs(p[0]-22.4)<5.1&&p[1]>31||p[0]<13.3&&p[1]<21);
    if(close){
      const hub=(t,r,z)=>offset(p,t,r*size,(z-.54*r*cos(a-t))*size);
      const tip=plus(p,.021*size*c,.021*size*s,.508*size);
      for(let j=0;j<N;j++){
        const t=tau*(j+.084*hash(seed,j))/N,height=.42+hash(j,seed+1)*.421;
        const fold=(i,r,z,col,roll=0)=>{
          const b=t+i,lift=(z-.276*r)*.61;
          const face=norm(.246*c-lift*cos(t)-roll*sin(t),.246*s-lift*sin(t)+roll*cos(t),1);
          return vertex(hub(b,r,z),face,col);
        };
        const heart=fold(0,.072,.064,low),rib=fold(.008,.71,.196+.344*height,ink);
        const l=fold(-.553,.632,.76*height+.115,ink,.198),r=fold(.543,.647,.73*height+.13,ink,-.18);
        const u=fold(-.343,.907,height+.05,high,.129),v=fold(.351,.918,height-.052,high,-.124);
        const top=fold(.039,1.042+.036*hash(j,seed),height,high);
        const ring=[heart,l,u,top,v,r,heart];
        for(let k=0;k<6;k++)tri(m,rib,ring[k],ring[k+1],M.flat);
        m.tri(hub(t,.247,.237),hub(t+tau/N,.247,.237),tip,j%2?'#efbf6c':'#c88340',M.flat);
        m.tri(hub(t,.247,.237),hub(t+tau/N,.247,.237),p,'#ae6732',M.flat);
      }
      m.sway=old;return;
    }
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
  // 碎石与路肩相接的每个角都重新取坡面高度。窄湿带只露出一侧，磨圆的石顶能接住亮光。
  function grit(m,x,y,w,a,h,seed,ink){
    const n=w>.184?7:5,top=floor(x,y)+h,tiny=w<.082&&h<.089;
    const c=cos(a),s=sin(a),stretch=.52+.31*hash(seed,53);
    const rim=[],foot=[];
    for(let j=0;j<n;j++){
      const b=tau*(j+.24*hash(j,seed))/n,f=w*(.824+.344*hash(j+17,seed));
      const dx=f*(c*cos(b)-stretch*s*sin(b)),dy=f*(s*cos(b)+stretch*c*sin(b));
      const u=x+dx,v=y+dy,z=floor(u,v);
      // 细砂砾贴地收边，省去极窄的第二圈立面。仍用五个实际落地点和逐点法线留住高光。
      if(tiny){
        rim.push(vertex([u,v,z-.016],norm(dx,dy,w*.842),dim(ink,.737+.171*hash(seed+4,j))));
        continue;
      }
      const exposed=.48+.268*hash(j,seed+8);
      const normal=norm(dx,dy,w*1.23);
      foot.push(vertex([u,v,z-.041],norm(dx,dy,.054),dim(ink,.58)));
      rim.push(vertex([x+dx*.723,y+dy*.723,lerp(top-h,z,.723)+h*exposed],normal,dim(ink,.87+.25*hash(seed+4,j))));
    }
    const apex=vertex([x,y,top],UP,dim(ink,1.09));
    for(let j=0;j<n;j++){
      const k=(j+1)%n;
      if(!tiny)quad(m,foot[j],foot[k],rim[k],rim[j],M.rock);
      tri(m,rim[j],rim[k],apex,M.rock);
    }
  }
  // 门洞的铺石随坡面断续延伸到木栈桥。磨平的石面边缘薄，石缝留出细砾和泥土。
  function trailStone(m,x,y,a,w,d,seed,o){
    const c=cos(a),s=sin(a),low=[],rim=[],top=[];
    const col=tint(o.snow?'#91a6b6':'#92816c',o.snow?'#cad9d9':'#c4b59d',hash(seed,16));
    const at=(u,v,h)=>{
      const f=x+u*c*w-v*s*d,g=y+u*s*w+v*c*d;
      return [f,g,floor(f,g)+h];
    };
    const height=.071+.059*hash(2,seed);
    const tips=[[-1,-.39],[-.814,-.87],[-.27,-1],[.478,-.974],[.946,-.71],[1,.57],[.698,1],[-.71,.93],[-.914,.593]];
    for(const [i,[u,v]]of tips.entries()){
      const j=.753+.246*hash(seed,i+9),n=norm(c*u-s*v,s*u+c*v,.79);
      const stroke=tint(dim(col,.817+.226*hash(i,seed)),o.moss,.22*max(0,u));
      low.push(vertex(at(u*j,v*j,-.032),n,dim(stroke,.665)));
      rim.push(vertex(at(u*j*.974,v*j*.966,height*.437),n,stroke));
      top.push(vertex(at(u*j*.871,v*j*.838,height*.899),UP,dim(stroke,1.09)));
    }
    const center=vertex(at(.054,-.061,height),UP,dim(col,1.093));
    const gouge=roundDown(hash(192,seed)*tips.length);
    for(let j=0;j<tips.length;j++){
      const k=(j+1)%tips.length;
      quad(m,low[j],low[k],rim[k],rim[j],M.rock);
      quad(m,rim[j],rim[k],top[k],top[j],M.flat);
      tri(m,top[j],top[k],center,M.flat);
      // 踏面被磨平，不像高处的整片岩壁长满地衣。旧裂缝从外沿朝中心收尖。
      if(j!==gouge||o.snow)continue;
      const q=(a,b)=>plus(blend(center.p,blend(top[j].p,top[k].p,a),b),0,0,.009);
      if(hash(seed,48)<.47){
        const v=.42+.25*hash(seed+7,j);
        m.tri(q(v-.053,.992),q(v+.079,.992),q(.264,.659),dim(col,.713),M.flat);
        m.tri(q(.228,.768),q(.342,.69),q(.618,.271),dim(col,.76),M.flat);
        m.tri(q(v-.041,.971),q(.19,.719),q(v-.169,.987),dim(col,1.189),M.flat);
      }else{
        m.tri(q(.169,.981),q(.847,.957),q(.36,.775),tint(col,o.moss,.317),M.flat);
      }
    }
  }
  function causeway(m,o){
    const paths=[[24.23,45.46,.59,.31,-.036],[23.26,45.39,.35,.32,.24],[23.538,44.833,.55,.31,-.126],
      [24.658,44.782,.497,.348,.19],[24.137,44.191,.629,.28,-.056],[23.253,44.228,.237,.212,-.42],
      [24.748,43.662,.328,.233,-.351],[23.789,43.673,.589,.228,.022],[23.939,43.103,.401,.183,.34],
      [23.481,42.605,.262,.207,-.22],[24.374,42.324,.483,.226,-.127],
      [22.865,40.118,.369,.261,-.91],[22.657,39.428,.451,.307,-.67],[21.93,38.96,.351,.303,-.27],
      [21.27,38.33,.442,.221,-.194],[20.191,37.745,.417,.296,-.78],
      [24.41,39.617,.274,.372,.123],[25.244,39.541,.321,.279,.16],[26.583,38.89,.248,.14,-.377],
      [27.261,38.928,.359,.348,-.93],[27.933,38.488,.389,.275,.37],
      [23.719,37.77,.492,.329,.15],[24.31,37.206,.46,.269,-.194],[23.58,36.772,.571,.244,-.06],
      [24.518,36.749,.316,.206,.176],[24.067,36.223,.645,.308,-.046]];
    // 从林间过来的石头伸进檐下。傍柱一侧留出潮泥，取物和穿行的两条踏面分开。
    paths.push([28.763,38.557,.372,.286,-.315],[29.427,38.172,.392,.301,-.72],
      [29.973,37.723,.442,.293,-.493],[30.713,37.392,.421,.315,-.174],
      [31.418,37.271,.349,.278,.107],[31.11,36.876,.481,.223,-.247],
      [31.848,36.667,.314,.192,.087],[32.384,36.471,.297,.246,.184],
      [33.331,36.324,.452,.211,-.287],[34.091,36.107,.326,.327,-.137]);
    // 初上坡和临桥的急转处，雨水过沟后露出几片旧石板。坡中较软的部分保留泥径。
    paths.push([24.965,43.017,.197,.289,-.416],[25.574,42.815,.335,.207,1.297],
      [26.082,42.277,.246,.304,-.469],[27.203,42.11,.239,.192,-.346],
      [31.621,39.641,.241,.323,.716],[32.184,39.494,.157,.194,.816],
      [38.967,37.941,.278,.147,-.334],[41.863,37.071,.364,.171,.695],
      [42.165,36.58,.283,.164,.426],[42.609,36.162,.443,.196,.778],
      [42.907,35.745,.282,.182,.551],[43.132,35.047,.176,.115,-.07],
      [44.216,34.407,.298,.217,.961],[44.687,33.83,.364,.241,.834]);
    for(const [i,[x,y,w,d,a]] of paths.entries())trailStone(m,x,y,a,w,d,731+i,o);
  }
  // 林下贯众沿叶轴下弯，水里的羽叶被水流抬起。极短的新叶沿根颈展开。
  function fern(m,x,y,h,seed,o,submerged=false){
    const p=[x,y,floor(x,y)-.039],count=submerged?6:7+roundDown(2*hash(seed,19));
    const base=submerged?'#274e4a':o.autumn?'#785632':o.winter?'#59604b':'#33513d';
    const bud=submerged?'#7aab67':o.autumn?'#d3a55e':o.snow?'#bccbcf':'#a1ba66';
    const turn=tau*hash(seed,3);
    for(let j=0;j<count;j++){
      const k=seed*19+j,t=(j+.47)/count,a=turn+j*2.391;
      const size=h*(.746+.342*hash(k,21))*(1-.516*t**2);
      const reach=size*(.592+.201*hash(k,2)-.419*t)*(submerged?.757:1);
      const rise=size*((submerged?.612:.242)+.611*t+.281*hash(k,7));
      const width=size*(.12+.058*hash(k,8))*(submerged?.816:1);
      const lift=size*(.277+.236*hash(k,11))*(1-.496*t);
      const low=tint(base,bud,.117+.156*t),high=tint(base,bud,.583+.331*t+.081*hash(k,41));
      frond(m,p,a,reach,width,rise,lift,low,high,14,k,0,submerged?.124:.254,true);
    }
  }
  // 支流只在松树的背光侧和侵蚀的凹岸聚生幼木。
  // 低枝和蕨不会封死溪口的视线。嫩枝由折弯处向光抬起。
  function creekShade(m,o){
    const wood='#5f4734',old=m.sway;
    const coords=[[36.93,12.93,3.71,.54],[37.622,12.472,2.06,.73],
      [39.321,10.412,3.34,1.43],[45.127,18.43,3.582,-2.472],[44.777,18.19,2.441,-1.441],
      [43.281,20.654,2.786,.78],[42.881,20.881,1.227,2.84]];
    for(const [i,[x,y,h,a]]of coords.entries()){
      const p=[x,y,floor(x,y)-.084],bend=h*(.086+.111*hash(i,4));
      const q=offset(p,a,bend,.413*h),tip=offset(p,a+.3,bend*.971,h);
      const color=o.snow?'#556454':o.autumn?'#626441':'#33574a';
      const light=o.snow?'#b0bdc1':o.autumn?'#b19a5a':'#88a966';
      m.sway=.003;
      const crown=offset(tip,a-.45,bend*.44,.093);
      shaft(m,[p,q,tip,crown],[.048,.04,.019,.01],wood,M.leaf,4,false);
      const n=roundDown(h*2.73)+4;
      for(let j=0;j<n;j++){
        const t=.17+.789*(j/n),b=a+j*2.391+.449*hash(i,j+2);
        const start=t<.413?blend(p,q,t/.413):blend(q,tip,(t-.413)/.587);
        const l=(.41-.308*t)*h*(.671+.339*hash(i+13,j));
        const dimmed=tint(color,light,.292+.521*t);
        const crotch=offset(start,b,l*.418,l*(.133+.171*t));
        const bud=offset(start,b+.176,l,l*(.184+.376*t));
        pole(m,start,crotch,.024,.012,wood,M.leaf,3);
        frond(m,start,b,l*1.02,l*.336,bud[2]-start[2],-.117*l,color,dimmed,4+j%3,j+71*i,.003,.217,true);
        for(const side of [-1,1]){
          const c=b+side*(.696+.411*hash(j,i));
          frond(m,crotch,c,l*(.5+.233*hash(j+7,i)),l*.236,
            l*(.231+.487*hash(j*side,i)),.06*l,tint(color,dimmed,.294),dimmed,4+j%3,j+31*i+side,.002,.144);
        }
      }
      for(let j=0;j<4;j++)lance(m,crown,a+j*2.48,.207,.089,.271,.164,light,.144);
    }
    m.sway=old;
  }
  function understory(m,o,busy){
    creekShade(m,o);
    const old=m.sway;
    // 阳坡、柳根和枫林下的灌丛成片留出空隙，保留往来和钓位视线。
    const patches=[[13.14,41.08,2.93],[15.49,38.67,2.36],[17.3,42.34,2.61],[18.22,40.61,2.414],
      [19.77,44.58,2.12],[22.05,43.56,1.36],[25.632,44.61,1.64],[28.568,43.75,2.78],
      [31.41,41.58,2.47],[33.813,39.23,1.69],[35.943,37.842,2.93],[37.712,33.481,2.67],
      [29.71,34.07,1.43],[17.12,34.44,1.79],[13.88,34.59,1.614],[11.673,31.833,1.285],
      [9.203,28.442,1.843],[8.319,24.413,2.276],[10.221,18.21,1.786],[13.22,15.784,1.54],
      [23.266,10.7,2.074],[26.89,11.945,2.859],[29.81,14.51,2.46],[31.887,12.443,3.07],
      [36.29,15.427,2.563],[38.957,15.651,1.91],[39.731,20.21,2.092],[42.518,22.33,2.83],
      [36.776,22.11,1.916],[38.777,24.793,2.755],[37.934,28.01,2.527],[32.83,31.06,1.672],
      [32.37,41.8,1.433],[35.741,40.292,1.328],[38.38,35.891,1.237],
      [40.971,34.47,1.731],[42.43,33.229,1.37],[41.342,38.743,1.161],
      [34.42,13.362,2.11],[35.89,13.091,2.47],[36.573,14.281,2.16],[37.93,14.66,1.597],
      [38.631,12.814,2.174],[36.553,11.965,1.617],[41.68,11.53,1.162],
      [45.368,17.83,2.28],[44.83,19.283,2.06],[43.691,20.146,1.89],[42.514,20.371,1.726],
      [41.559,21.271,1.281],[44.86,21.349,2.543]];
    for(const [i,[x,y,h]]of patches.entries()){
      const base=o.snow?'#66756a':o.winter?'#666444':o.autumn?'#986633':'#386149';
      const tips=o.snow?'#dbe2df':o.winter?'#ae915b':o.autumn?'#ce974e':o.spring?'#a9b85f':'#8ea44f';
      for(let j=0;j<5;j++){
        const a=i*1.341+j*2.391,r=h*.298*sqrt(j);
        const u=x+cos(a)*r,v=y+sin(a)*r,z=floor(u,v),d=pathDistance(u,v);
        if(z<.13||d<1.133||busy(u,v,.328)||!inBounds(u,v,1))continue;
        const size=h*(1-.143*j)*(.76+.363*hash(i+3,j));
        if(j===1&&!o.snow){
          fern(m,u,v,min(size,1.968),i*5+j,o);continue;
        }
        const p=[u,v,z-.084];
        const q=offset(p,a-.223,.183*size,.867*size);
        m.sway=.047;
        pole(m,p,q,.033*size,.01*size,dim(base,.72),M.leaf,3);
        for(let k=0;k<8;k++){
          const b=a+2.399*k,t=k/8,at=blend(p,q,.124+.85*t),c=tint(base,tips,.217+.591*t+.131*hash(i,k));
          const length=(.33+.186*hash(i+1,j+k)-.184*t)*size;
          const w=(.224+.192*hash(i+j,k))*length;
          lance(m,at,b,length,w,length*(.39+.492*t),.184*size,c,.264+.176*t);
        }
      }
    }
    m.sway=old;
  }
  function meadow(m,o){
    const colors=o.spring?['#f1ddc7','#d99483','#edc3cb','#ac93ba','#eee4af']:
      o.autumn?['#d7ab5e','#c37849','#d48a4a','#e6c58d','#d29a84']:['#eadaca','#dfad62','#d69282','#ac99c4','#7f99bb'];
    const busy=(x,y,r)=>dens.some(([u,v])=>hypot((x-u)*.81,y-v)<1.48+r)||
      lamps.some(([u,v])=>hypot(x-u,y-v)<.393+r)||onPier(x,y,r)||ledge(x,y,r)||
      abs(x-31)<2.184+r&&abs(y-36)<2.031+r||abs(x-24)<2.35+r&&y>45-r;
    const old=m.sway;
    causeway(m,o);
    // 草丛追随林缘明暗，不把每片草均匀撒在正道上。小径有浅色石英碎砾和零星落叶。
    for(let i=0;i<2940;i++){
      const x=2.25+44*hash(i,51),y=8.13+37.5*hash(i,62);
      const z=floor(x,y),r=pathDistance(x,y);
      if(z<.135||busy(x,y,.14)||!inBounds(x,y,.65))continue;
      const near=x>8.2&&x<39.4&&y>20.5;
      if(r<.833){
        if(i%2&&(r>.28||i%9===0)){
          const ink=tint(o.snow?'#94a4ad':'#88705a',o.snow?'#d8e1e2':'#c8b589',hash(i,43));
          const a=hash(i,72)*tau;
          const rad=(.092+.213*hash(i,21))*(.55+.63*r);
          grit(m,x,y,rad,a,.045+rad*.168,i,ink);
          if(i%3)grit(m,x+.34*cos(a),y+.34*sin(a),rad*.37,a+.63,.05,i+618,dim(ink,1.17));
        }
        continue;
      }
      const patch=noise(x*.572,y*.546,94),edge=r<1.973;
      if(patch<.327&&!edge||!near&&i%2||o.snow&&i%3)continue;
      const c=tint(...o.grass,.361+.316*patch),height=(edge?.316:.231)+.78*patch;
      const shadow=dim(c,.62),tip=dim(tint(c,'#ded372',.236),1.081);
      // 溪边同一片草在窄岸盛开，走道旁低矮；背光的伏叶会贴着树根。
      // 每束叶序有自己的生长方向，根系沿溪岸的实际斜面压入土中。
      const count=edge||near&&patch>.523?2:1,az=tau*hash(i,23);
      for(let j=0;j<count;j++){
        const a=az+j*1.981,size=height*(.636+.31*hash(i,j+11));
        const width=(edge?.372:.519)*(.847+.37*hash(i,j+23));
        const x0=x+.072*j*cos(a),y0=y+.072*j*sin(a);
        const type=z<.87?4:o.autumn&&j===0&&hash(i,21)>.698?5:patch>.553&&j?6:i%3;
        m.sprig(floor,x0,y0,a,width,size*(o.snow?.461:1),type,tint(shadow,c,.351),
          o.snow?tint(c,'#d2dce0',.59):tip,.097+.131*hash(i+4,j+6),.074+.133*patch);
      }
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
        const c=tint(...o.grass,.34+.36*hash(j+71,k));
        const q=offset(p,a,.189,h);
        for(let l=0;l<4;l++)lance(m,p,a+l*2.39,.269+.11*hash(k+j,l),.084,.232+h*.117,.378,c,.391);
        m.sway=.261;
        pole(m,p,q,.021,.013,dim(c,.873),M.leaf,3);
        m.sway=old;
        const size=.094+.166*hash(k+72,j);
        if(o.winter)lance(m,q,a,size*.38,.053,.191,.063,'#c8a265');
        else bud(m,q,size,a,j%6?colors[tone]:'#f6e8c7',12+k+j,j%7?5:4);
      }
    }
    understory(m,o,busy);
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
    // 根茎从潭底向上分散，叶面贴着水线。潜到叶下能顺茎看到扎根的位置。
    const root=offset(p,a+1.64,.28),depth=floor(root[0],root[1]);
    if(depth<-.63){
      root[2]=depth-.068;
      const node=offset(blend(p,root,.57),a+.36,.156);
      m.sway=.021;
      shaft(m,[root,node,p],[.026,.018,.012],dim(c,.61),M.leaf,4,false);
    }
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
        const color=tint('#5e6d65','#c2ae8d',dapple),angle=hash(i,83)*tau;
        if(r>.278)stone(m,x,y,z+r*.817,r*1.083,r*.728,r*2.246,angle,i,color,{N:6});
        else grit(m,x,y,r,angle,r*.778,i,color);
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
    // 洄水的内缘会留下卵石和泡透的枯叶。顺弯处分成三四股，中央仍保留亮沙和游道。
    for(const [j,[x,y,az,length,spread]]of [
      [20.81,20.683,-.419,1.157,.738],[23.692,23.153,.619,1.743,.712],
      [25.449,20.317,.361,1.444,.566],[20.521,25.513,.513,.935,.384],
      [26.012,24.32,-1.781,1.609,.923],[21.954,26.714,-1.336,.961,.451]
    ].entries()){
      const count=11+roundDown(hash(j,51)*15);
      for(let i=0;i<count;i++){
        const angle=tau*hash(i+4,j+7),t=hash(17+j,i+3)**.79;
        const b=cos(angle)*t*length,a=az+.47*t*cos(angle);
        const scatter=sin(angle)*spread*t;
        const u=x+b*cos(a)-scatter*sin(a),v=y+b*sin(a)+scatter*cos(a);
        if(floor(u,v)>-4.8)continue;
        const stoneWidth=(.041+.137*hash(j+5,i+36))*(1-.449*t);
        if(i%6!==3){
          const tone=tint('#5e6967','#bcb68f',hash(i+57,j));
          grit(m,u,v,stoneWidth,a+scatter,stoneWidth*.729,309+j*19+i,tone);
          continue;
        }
        const dir=a+scatter*2;
        const p=(t,d,h=0)=>{
          const x=u+t*cos(dir)-d*sin(dir),y=v+t*sin(dir)+d*cos(dir);
          return [x,y,floor(x,y)+.018+h];
        };
        const low=p(0,0),tip=p(.248,0,.019),mid=p(.139,0,.053);
        const col=tint('#7b6242','#a89053',hash(i,j));
        for(const sign of [-1,1]){
          const L=p(.081,.043*sign,.018),R=p(.152,.069*sign,.006);
          m.tri(low,L,mid,dim(col,sign<0?.87:1.07),M.flat);
          m.tri(mid,L,R,dim(col,sign<0?.79:1.02),M.flat);
          m.tri(mid,R,tip,col,M.flat);
        }
      }
    }
    // 从水下也能认出三处觅食带。栈桥下是一道浅色砾脊，柳荫石有细长的沉叶，
    // 枫叶滩保留卷起的掌状叶。只做贴底薄层，洄游与溯流时都能穿过这条沙道。
    for(const {id,eddy:[x,y]}of spots){
      const willow=id==='willow',maple=id==='maple',axis=willow?-1.27:maple?.82:-.536;
      for(let i=0;i<12;i++){
        const t=i*.196-1.071,swirl=.29*sin(4.21*t)+.474*hash(i,18)-.258;
        const [u,v]=offset(offset([x,y,0],axis,t),axis+PI/2,swirl),z=floor(u,v);
        const angle=axis+.614*sin(i*5.726)+.16;
        if(i%3===0||!willow&&!maple){
          const w=(.234-.087*abs(t))*(.58+.713*hash(31,i));
          const ink=tint('#796d52','#dece98',.348+.652*hash(i,84));
          grit(m,u,v,w,angle,w*.827,i+707,ink);
        }else{
          const leaf=[u,v,z-.017],color=willow?'#a8954b':o.autumn?'#b75f32':'#88543b';
          const s=.73+.457*hash(i,471);
          const blade=(a,r,w)=>{
            const [bx,by]=offset(leaf,a,r*s);
            lance(m,leaf,a,r*s,w*s,floor(bx,by)-z+.042,.047,dim(color,.726+.37*hash(i,61)),.014,M.flat);
          };
          if(willow)blade(angle,.472,.054);
          else for(let b=-2;b<=2;b++)blade(angle+.566*b,.317-.046*abs(b),.071);
        }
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
        const green=tint(i%3===1?'#237569':'#35744f',o.winter?'#74a877':i%3===2?'#bc9958':'#a0b65f',.164+.73*c);
        const tip=tint(green,'#d0ea88',.15+.24*c);
        const length=min(-q[2]-1.16,H*(.67+.45*hash(i,j+62)));
        if(j===2&&i%3!==1){
          fern(m,q[0],q[1],length,i+47,o,true);
          continue;
        }
        for(let k=0;k<6;k++){
          const az=2.386*k+j+hash(i,k),d=(.281+.42*hash(j,k))*(k===5?.53:1);
          const h=length*(.572+.407*hash(k,i+j*4)),w=(.042+.056*hash(i+25*j,k))*(i%3===1?1.24:.86);
          let prev;
          for(let l=0;l<=5;l++){
            const b=l/5,twist=az-.64*b;
            const p=offset(offset(q,az,d*sin(1.957*b),h*b),current,(.28+.32*hash(i,k))*b*b);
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
    // 旧桩四周比浅湾稍暗。浮泥积在水流背面，留出栈桥末端及三条深水通路。
    const bars=[[21.479,30.684,1.032],[23.323,30.726,.81],[24.284,31.501,.88],
      [21.689,28.261,.78],[18.837,27.245,1.39],[16.676,23.529,1.164],
      [16.452,19.836,.87],[20.874,16.88,1.19],[24.732,17.441,.942],
      [28.692,19.764,.85],[29.71,22.024,1.281],[29.406,25.299,.948],[26.951,28.126,1.337]];
    for(const [i,[x,y,w]]of bars.entries()){
      for(let j=0;j<17;j++){
        const a=j*2.399+i,d=w*sqrt(j/12),u=x+cos(a)*d,v=y+sin(a)*d*.612;
        const z=floor(u,v);
        if(z>-.93||onPier(u,v,.018)&&z> -1.45)continue;
        const r=(.236-.187*sqrt(j/18))*(.78+.53*hash(i,j));
        const ink=tint('#527169','#bab285',hash(j,i+271));
        if(j%9===4&&z< -1.56&&!openChannel(u,v)){
          fern(m,u,v,.394+.71*hash(i,j+171),i*22+j,o,true);
        }else grit(m,u,v,r,a,r*(.51+.51*hash(i,j+4)),j+210*i,ink);
      }
    }
    m.sway=old;
  }
  // 溪口转弯处的窄台地。矮蕨沿高水线扎根，石粒沿水流方向越冲越细。
  function tributary(m,o){
    for(let j=1;j<brook.length;j++){
      const [x,y]=brook[j-1],[u,v]=brook[j],a=Math.atan2(v-y,u-x);
      for(let k=0;k<12;k++){
        const t=(k+.4)/12,dir=hash(j,k)>.5?1:-1;
        const r=dir*(1.87+.86*hash(j+11,k)),px=lerp(x,u,t)-.87*r*sin(a),py=lerp(y,v,t)+r*cos(a);
        const z=floor(px,py);
        if(z<-.31||!inBounds(px,py,.86)||pathDistance(px,py)<1.37)continue;
        const w=.207+.476*hash(j+81,k);
        grit(m,px,py,w,a,w*.731,j*71+k,tint('#566255','#999471',hash(j+21,k)));
        if(k%3===0&&z>.05){
          const h=1.121+1.13*hash(j+77,k),dx=px+cos(a)*w*.764,dy=py+sin(a)*w*.764;
          if(!o.snow)fern(m,dx,dy,h,j*11+k,o);
          else grit(m,dx,dy,w*.64,a+.257,w*.87,j*55+k,'#c4d4de');
        }
      }
    }
  }
  // 旋转椭圆的切线定朝向。表层小鱼和深水鲤鲫分流，避免树岸、桩脚和瀑脚乱石。
  const schools=[
    ['darter',21.67,24.68,3.86,2.67,-.187,-1.13,5,20],
    ['minnow',24.96,20.72,3.13,2.34,.238,-2.73,5,16],
    ['crucian',23.431,21.694,4.896,3.627,-.143,-4.55,4,16],
    ['carp',22.349,22.367,3.584,3.14,.107,-6.84,2,42]
  ];
  const feedingFrames=new WeakMap();
  function feedingNear(q,t){
    const frame=feedingFrames.get(q);
    return frame&&t>=frame.at&&t-frame.at<.61?frame.fish:[];
  }
  function foragers(out,t){
    const reaches=PP.ANGLING?.feeding?.();
    if(!reaches?.length)return;
    const now=Date.now();
    for(const [i,a]of reaches.entries()){
      // 取食者穿过洄游带内侧的净空。受惊后贴深水转身，刚落竿的波纹不会招来第二群鱼。
      const elapsed=now-a.landed;
      const dive=a.alarm>0?a.alarm*smooth(elapsed/1470):0;
      const w=t*(.672+.087*i)+i*2.357+.128*sin(t*1.37+i)+dive*2.13;
      const x=.598-.101*dive,y=.463-.137*dive;
      const u=a.u+x*cos(w),v=a.v+y*sin(w);
      const z=a.z+.107*sin(t*.803+i)-dive*(i===1?.36:.72);
      const species=a.target.id;
      out.push({species,u,v,z,yaw:Math.atan2(y*cos(w),-x*sin(w)),
        pitch:.084*cos(t*.803+i),phase:t*7.17+2.849*i,index:16+i,reach:a});
    }
  }
  function fishPose(t,phase='day',player,season=PP.env?.at?.('brook')?.season||'summer'){
    const out=[];
    for(const [k,[species,x,y,a,b,speed,depth,n,limit]]of schools.entries()){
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
        out.push({species:kind,u,v,z,limit,yaw:Math.atan2(dy,dx),
          pitch:Math.atan2(dz/K,hypot(dx,dy)),phase:t*7.17+f});
      }
    }
    foragers(out,t);
    PP.RIVER_LIFE.select('brook',out,phase,season);
    PP.AQUA?.veer?.(out,'brook',player,t,water);
    return out;
  }
  function fish(m,o){
    const A=PP.AQUA;
    if(!A)return;
    const t=o.t||0,q=o.player;
    const school=fishPose(t,o.phase,q,o.season),eye=q?(q.z||0)+(q.z<0?.75:7.2):0;
    if(q&&eye<0)feedingFrames.set(q,{at:t,fish:school.filter(p=>p.reach)});
    for(const [i,p]of school.entries()){
      const pose={phase:p.phase,wag:.173,pitch:p.pitch,lod:1};
      A.swim?.(p.species,pose,p.size,t,p.phase-t*7.17);
      if(p.kick)pose.wag+=.019*p.kick;
      if(A.ambient)A.ambient(m,o.schoolGPU,p.species,p.u,p.v,p.z,p.yaw,p.size,pose);
      else A.put(m,p.species,p.u,p.v,p.z,p.yaw,p.size,pose);
      if(p.reach){
        const a=p.reach;
        if(a.alarm>.56)continue;
        // 水面追饵的双圈纹与底栖鱼翻出的气泡，始终跟随水下那条活鱼。
        for(let j=0;j<2;j++){
          const cycle=(t*(i===16?.391:.316)+i*.217+1-j*.209)%1,r=.143+.82*cycle;
          const x=p.u-.43*cycle*cos(p.yaw),y=p.v-.43*cycle*sin(p.yaw);
          const w=sin(PI*cycle)*(.048-.014*j)*(1-a.alarm);
          if(eye>=0&&w>.005){
            wave(m,x,y,.057+j*.015,p.yaw+.68,r,w,4.973,j?'#c3d7bd':'#c0e3d9',13);
          }else if(eye<0&&hypot(q.u-x,q.v-y)<8&&w>.003){
            const b=lerp(p.z+.12,-.054,cycle);
            m.ball(x,y,b,w*.868,w*2.17,'#a6dcd3',M.glass,3,5);
          }
        }
        continue;
      }
      // 第一群马口鱼贴着水面，头侧短波从后颈向两边散开。
      if(p.species==='darter'&&i%2===0&&eye>=0){
        const life=(t*.328+i*.351)%1,d=.044*sin(PI*life),r=.124+.758*life;
        if(d<.002)continue;
        const x=p.u-.336*life*cos(p.yaw),y=p.v-.336*life*sin(p.yaw);
        wave(m,x,y,.043,p.yaw-1.591,r,d,3.242,'#b2ddda');
      }
    }
  }

  // 水边灌木的矮枝从土里长出，叶片靠近木质茎干，空出平时走动的站位。
  function verdure(m,o){
    const old=m.sway;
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
        if(pathDistance(u,v)<.772+.614*w)continue;
        const p=[u,v,floor(u,v)+w*(1.086-.176*j)];
        m.sway=.001;
        m.stem([u,v,floor(u,v)-.056],p,w*.099,.019,'#644d38',M.leaf,3);
        foliage(m,p,w,w*1.438,tint('#345e46',bush,.973-.131*j),i+61*j,o,0,'laurel');
        if(j===1&&!o.snow&&!o.winter){
          for(let k=0;k<4;k++){
            const q=offset(p,k*1.61,w*.556,w*1.323);
            m.stem(p,q,.016,.007,dim(bush,.758),M.leaf,3);
            bud(m,q,w*.204,k*1.61,(i%3)?'#ee9276':'#efe1b8',29*j+i+k);
          }
        }
      }
      for(let j=0;j<13;j++){
        const a=j*2.398,p=offset([x,y,z-.061],a,r*1.045),l=.331+.38*hash(i+51,j);
        if(pathDistance(p[0],p[1])<.697+l*.52)continue;
        p[2]=floor(p[0],p[1])-.041;
        lance(m,p,a+.61,l,l*.132,l*.77,l*.523,dim(o.moss,.944+.13*hash(j,i)));
      }
    }
    m.sway=old;
  }
  function skimmer(m,p,a,t,i){
    // 复眼分开，前翅窄长，后翅根部有琥珀色斑。翅膀从胸节折起，尾部随盘旋倾斜。
    const ink='#29414b',body=i%2?'#387b80':'#b9613e',rim=i%2?'#75afb0':'#deae67';
    const ca=cos(a),sa=sin(a),wag=.019*sin(2.7*t+i),at=(u,v=0,h=0)=>plus(p,u*ca-v*sa,u*sa+v*ca,h+u*.163);
    const stalk=[at(-.242,wag,-.057),at(-.197,wag*.81,-.043),at(-.159,wag*.58,-.022),
      at(-.123,wag*.31,-.013),at(-.034),at(.017),at(.067)];
    for(let j=1;j<stalk.length;j++){
      const fat=j===5?.032:j===6?.023:.012;
      m.stem(stalk[j-1],stalk[j],fat*.71,fat,j===2?rim:j===4?ink:body,M.flat,4);
    }
    for(const s of [-1,1]){
      const eye=at(.069,.019*s,.026);
      m.ball(...eye,.021,.049,ink,M.flat,3,5);
      m.tri(plus(eye,.009,.007,.047),plus(eye,-.011,.004,.043),plus(eye,.003,-.012,.043),'#e2efe1',M.flat);
      for(const front of [0,1]){
        const beat=.56*sin(t*25.81+i*3.73+front*.937),len=front?.259:.231,w=front?.034:.052;
        const edge=(d,b)=>at((front?.031:-.013)+(front?.063:-.119)*d+w*b,
          s*len*d*cos(beat),.027+len*d*K*sin(beat)+.012*b-.028*d*d);
        const root=edge(0,0),midA=edge(.41,-1),midB=edge(.46,.93),a0=edge(.899,-.61),a1=edge(.97,.319),tip=edge(1,.019);
        m.tri(root,midA,midB,front?'#b6cdcb':rim,M.flat);
        m.quad(midA,a0,a1,midB,front?'#dce9de':'#96c4c0',M.flat);
        m.tri(a0,a1,tip,body,M.flat);
        m.tri(root,a1,edge(.697,.777),ink,M.flat);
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
        skimmer(m,p,a+PI*.5+.177*sin(w*2.66),t,i);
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
    const bed=m.w.length;
    shelvesAt(m,climate);
    cliff(m,climate);
    jetty(m,climate);
    pavilion(m,climate);
    tackle(m);
    for(const [i,[x,y]]of lamps.entries()){
      m.pk(D.PK.lamp+i);
      PP.ATELIER.draw(m,'trail_brook',x,y,height(x,y),1,i*2.648);
      m.pk(0);
    }
    D.doorFrame(m,D.GATE.u,D.GATE.v,D.gateBase(height(D.GATE.u,D.GATE.v-1.5)),D.PK.gate,'brook',o);
    grove(m,climate);
    meadow(m,climate);
    tributary(m,climate);
    const waterPlants=m.w.length;
    riverbed(m,climate);
    m.globeLayers={wet:[[0,bed,5],[waterPlants,m.w.length]]};
    verdure(m,climate);
    return m;
  }
  function dyn(m,o={}){
    spray(m,o.t||0);
    fish(m,o);
    streamLife(m,o);
    return m;
  }
  PP.BROOK={water,habitat,dens,roads,west,east,lamps,lampNames,landmark,box,sites,lightRoom,spots,height,floor,walkZ,onPier,pierX,pierWidth,fishPose,feedingNear,build,dyn};
  (PP.geometryModules ||= {}).brook3d=loadBrook3d;
})();
