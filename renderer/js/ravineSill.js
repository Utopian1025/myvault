// 雾岬底部的萤石泉和西隘。矿物湿线、灯座与岩脚从最终交给显卡的三角面读高度。
(function loadRavineSill(){
  'use strict';
  const P=window.PP;
  const {sin,cos,max,min,abs,floor,hypot,PI}=Math,K=2.83/1.155,TAU=2*PI,water=-33.886;
  const random=(a,b=0)=>{const k=47564.793*sin(17.33*a+12.09*b+5.714);return k-floor(k);};
  const mix=(a,b,t)=>a+(b-a)*t,clip=x=>min(1,max(0,x));
  const ease=(a,b,x)=>{const t=clip((x-a)/(b-a));return t*t*(3-2*t);};
  const norm=(x,y,z)=>{const k=hypot(x,y,z)||1;return [x/k,y/k,z/k];};
  const rgb=c=>typeof c==='string'?P.g3.hex(c):c;
  const dye=(c,f)=>rgb(c).map(x=>clip(x*f));
  const tint=(a,b,f)=>{const c=rgb(b);return rgb(a).map((x,i)=>mix(x,c[i],f));};
  const radial=(a,r,z)=>[24+r*cos(a),24+r*sin(a),z];
  // 局部投影。横切取第一片实壁，竖切可向上贴顶或向下贴地。
  // 一次只保留这个工位附近的岩面，不依赖网格行号，避免在悬崖的投影内误取上层。
  function section(m,from,to,u,v,angle,left,right,bottom,top,near,far){
    const vertical=angle==null,ca=cos(angle),sa=sin(angle),dir=near<far?1:-1;
    const {p}=m,{rock,moss}=P.g3.MAT;
    const boxes=new Map(),lo=min(near,far),hi=max(near,far);
    const xlo=u+(vertical?left:min(ca*lo,ca*hi)-max(sa*left,sa*right));
    const xhi=u+(vertical?right:max(ca*lo,ca*hi)-min(sa*left,sa*right));
    const ylo=v+(vertical?bottom:min(sa*lo,sa*hi)+min(ca*left,ca*right));
    const yhi=v+(vertical?top:max(sa*lo,sa*hi)+max(ca*left,ca*right));
    const zlo=vertical?lo:bottom,zhi=vertical?hi:top;
    for(let j=from;j<to;j+=9){
      if(max(p[j+2],p[j+5],p[j+8])<zlo||min(p[j+2],p[j+5],p[j+8])>zhi||
         max(p[j],p[j+3],p[j+6])<xlo||min(p[j],p[j+3],p[j+6])>xhi||
         max(p[j+1],p[j+4],p[j+7])<ylo||min(p[j+1],p[j+4],p[j+7])>yhi)continue;
      const mat=m.m[j/3]&31;if(mat!==rock&&mat!==moss)continue;
      const a=p[j]-u,b=p[j+1]-v,c=p[j+3]-u,d=p[j+4]-v,e=p[j+6]-u,f=p[j+7]-v;
      const x=vertical?a:b*ca-a*sa,y=vertical?b:p[j+2],z=vertical?p[j+2]:a*ca+b*sa;
      const X=vertical?c:d*ca-c*sa,Y=vertical?d:p[j+5],Z=vertical?p[j+5]:c*ca+d*sa;
      const g=vertical?e:f*ca-e*sa,h=vertical?f:p[j+8],i=vertical?p[j+8]:e*ca+f*sa;
      const x0=min(x,X,g),x1=max(x,X,g),y0=min(y,Y,h),y1=max(y,Y,h);
      if(x1<left||x0>right||y1<bottom||y0>top||max(z,Z,i)<lo||min(z,Z,i)>hi)continue;
      const dx=X-x,dy=Y-y,du=g-x,dv=h-y,den=dx*dv-dy*du;
      if(abs(den)<1e-9)continue;
      const rec={x,y,z,dx,dy,du,dv,inv:1/den,g:Z-z,h:i-z};
      for(let a=floor(max(x0,left));a<=floor(min(x1,right));a++)
        for(let b=floor(max(y0,bottom));b<=floor(min(y1,top));b++){
          const k=a*512+b;if(!boxes.has(k))boxes.set(k,[]);
          boxes.get(k).push(rec);
        }
    }
    return (x,y)=>{
      let value=far,hit=false;
      for(const r of boxes.get(floor(x)*512+floor(y))||[]){
        const dx=x-r.x,dy=y-r.y,s=(dx*r.dv-dy*r.du)*r.inv,t=(dy*r.dx-dx*r.dy)*r.inv;
        if(s<-.00001||t<-.00001||s+t>1.00001)continue;
        const d=r.z+s*r.g+t*r.h;
        if(d>=lo&&d<=hi&&dir*(d-value)<=0){value=d;hit=true;}
      }
      return hit?value:null;
    };
  }
  // 平滑石皮，两侧各保留一圈埋到原岩中的根。法线按实际画面中的纵横比计算。
  function skin(m,n,steps,wrap,paint,up,mat){
    const cols=n+(wrap?0:1),rows=[];
    for(let j=0;j<=steps;j++){
      const row=[];
      for(let i=0;i<cols;i++)row.push(paint(i/n,j/steps,i,j));
      rows.push(row);
    }
    for(let j=0;j<=steps;j++)for(let i=0;i<cols;i++){
      const r=rows[j],q=r[i],a=r[i?i-1:wrap?n-1:0],b=r[i+1<cols?i+1:wrap?0:i];
      const c=rows[max(0,j-1)][i],d=rows[min(steps,j+1)][i];
      const x=b[0]-a[0],y=b[1]-a[1],z=(b[2]-a[2])/K;
      const u=d[0]-c[0],v=d[1]-c[1],w=(d[2]-c[2])/K;
      const N=typeof up==='function'?up(i/n,q):up;
      let A=y*w-z*v,B=z*u-x*w,C=x*v-y*u;
      const dN=A*N[0]+B*N[1]+C*N[2],s=dN<0?-1:1;
      const l=hypot(A,B,C)||1;
      q.n=norm(s*A/l+.196*N[0],s*B/l+.196*N[1],s*C/l+.196*N[2]);
    }
    for(let j=1;j<=steps;j++)for(let i=0;i<n;i++){
      const k=(i+1)%cols,a=rows[j-1][i],b=rows[j-1][k],c=rows[j][i],d=rows[j][k];
      m.triN(a,b,d,a.n,b.n,d.n,a.c,b.c,d.c,mat);
      m.triN(a,d,c,a.n,d.n,c.n,a.c,d.c,c.c,mat);
    }
    return rows;
  }
  const tintAt=(q,c)=>{q.c=rgb(c);return q;};
  // 晶粒被流水磨成扁钝的棱面。土石交界伸入地表，迎光的矿边只有一侧。
  function chip(m,x,y,z,r,w,h,a,seed,col,N=6,embed=null){
    const ca=cos(a),sa=sin(a),M=P.g3.MAT;
    const rock=tint(col,'#dfd5af',.12+.17*random(seed)),dark=dye(col,.64);
    const contact=(u,v,z)=>embed?embed([u,v,z]):[u,v,z];
    const crown=contact(x+.117*r*ca,y+.131*r*sa,z+h),foot=z-min(.37,.091+h*.51);
    let first,prior;
    for(let i=0;i<=N;i++){
      const u=TAU*i/N;
      const X=r*cos(u)*(.828+.225*random(seed,i)),Y=w*sin(u)*(.795+.338*random(seed+93,i));
      const dx=ca*X-sa*Y,dy=sa*X+ca*Y;
      const side=.516+.238*random(i,seed+148),cut=.537+.251*random(seed+113,i);
      const base=norm(dx/r,dy/w,.135),round=norm(dx/r,dy/w,1.14);
      const p=i===N?first:[contact(x+dx,y+dy,foot),contact(x+dx*side,y+dy*side,z+h*cut),base,round];
      if(!i)first=p;
      else{
        const c=sin(u+.48)>.13?rock:col;
        const hue=dye(c,.911+.145*random(i,seed)),face=M.rock;
        m.triN(prior[0],p[0],p[1],prior[2],p[2],p[3],dark,dark,col,face);
        m.triN(prior[0],p[1],prior[1],prior[2],p[3],prior[3],dark,col,col,face);
        m.triN(prior[1],p[1],crown,prior[3],p[3],[0,0,1],col,col,hue,face);
      }
      prior=p;
    }
  }

  // 顶端压住上臂的铁叶，下面还有一颗铆钉承托斜撑。灯身与焰芯仍由原来的三个灯位拾取。
  function brackets(m,from,to,a,report){
    const M=P.g3.MAT,ca=cos(a.t),sa=sin(a.t);
    const plane=section(m,from,to,a.u,a.v,a.t,-.66,.66,a.z-1.8,a.z+2.42,-.24,2.4);
    // 岩层斜向穿过灯架时按实壁弧长收窄，不让背板沿斜面伸出原挂钉的范围。
    const slope=(plane(.413,a.z)-plane(-.413,a.z))/.826;
    const Q=(w,h,inset)=>{
      w/=hypot(1,slope);
      const d=plane(w,a.z+h);
      if(d==null)throw Error('找不到灯座的实壁 '+a.id);
      return [a.u+(d-inset)*ca-w*sa,a.v+(d-inset)*sa+w*ca,a.z+h];
    };
    const shape=[1.198,1.094,1.005,.929,.865,.809,.687,.319];
    const lift=[-.076,.041,.033,.124,.134,.121,.136,.148];
    const hue=['#465451','#57635d','#3d4843','#62523e','#bb9865','#765d3b','#45443b','#56594b'];
    const N=19,rows=skin(m,N,7,true,(f,t,i,j)=>{
      const g=TAU*f,side=sin(g),high=cos(g),stone=j<2;
      const k=shape[j]*(1+(stone ? .103*random(i,a.id) : 0));
      const h=.381+k*high*(high>0?1.298:1.114)*(.886+.146*abs(high));
      const w=side*k*(.405+.057*high+.027*cos(g*4))*(1-.172*abs(high));
      return tintAt(Q(w,h,lift[j]),dye(hue[j],.926+.136*random(i,a.id+j)));
    },[-ca,-sa,0],M.metal);
    const q=Q(0,.382,.152);
    for(let i=0;i<N;i++)m.tri(rows[7][i],rows[7][(i+1)%N],q,'#565649',M.metal);
    // 冷铆的圆头各自与背板相交，不在斜壁上悬浮。
    for(const [w,h] of [[-.227,.411],[.227,.411],[0,-.352],[0,1.334]]){
      const p=Q(w,h,.215);
      for(let i=0;i<6;i++){
        const tip=(k,d,r)=>Q(w+r*sin(k*TAU/6),h+K*r*cos(k*TAU/6),d);
        const l=tip(i,.193,.047),r=tip(i+1,.193,.047);
        m.quad(tip(i,.108,.061),tip(i+1,.108,.061),r,l,'#725738',M.metal);
        m.tri(l,r,p,i<2?'#c4a063':'#8f7448',M.metal);
      }
    }
    const ox=[0,.143,.171,.071,0],oz=[.978,.86,.474,.265,.41];
    for(const s of [-1,1])for(let i=1;i<ox.length;i++){
      const fix=j=>Q(s*ox[j],oz[j],.158);
      m.stem(fix(i-1),fix(i),.024,.019,'#b89358',M.metal,4);
    }
    const joint=[1.011,.33].map(h=>plane(0,a.z+h));
    report.lights.push({id:a.id,joint});
  }

  function rosette(m,p,a,r,k,drape=false,N=7){
    const leaf=P.BOTANY?.leaf;
    if(!leaf)return;
    for(let i=0;i<N;i++){
      const q=random(i+7,k),s=random(k,19+i),b=(i%2!==0?1:-1)*(.266+1.122*(i+q)/N);
      const young=i===0||q>.763,broad=drape?s>.397:s>.216;
      const l=r*(young?.576:.891)*(.478+.732*s);
      const h=r*(drape?-.589-1.195*s:young?1.012+.377*s:.085+.759*q);
      const arch=r*(drape?1.171+2.228*q:1.316+1.881*s);
      // 贴水的旧叶已转暗黄，内圈浅色新叶释卷，石壁叶垂向水面。
      const start=drape?'#254239':'#314938';
      const end=tint(q<.16?'#948055':'#54775a',young?'#acb46a':'#78a377',.373+.548*s);
      leaf(m,p,a+b+.157*sin(3.44*i+k),l,h,arch,(broad?.241+.091*q:.173+.098*s)*r,
        start,end,i+k,broad?(drape?1:3):0,2,2);
    }
  }
  function passStones(m,from,to){
    const M=P.g3.MAT;
    const under=section(m,from,to,0,0,null,7.2,10.6,22.47,25.32,-32.6,-34.25);
    const pavers=[
      [7.456,-.589,.208,.425,-.039],[7.508,.214,.231,.385,.038],
      [7.94,-.265,.216,.581,.054],[8.047,.756,.253,.251,.103],
      [8.497,.08,.296,.421,-.167],[8.69,-.705,.221,.317,.137],
      [9.18,.112,.308,.367,-.29]
    ];
    // 刚出井道还能辨认人工劈出的平边，最后两块只剩下雨蚀的圆角。
    // 两侧的泥和地衣压住坡脚，磨亮处偏向脚下踩实的路中。
    const level=(x,v,z)=>{
      const foot=under(x,v);
      if(foot==null)throw Error('西隘毛石缺少坡面 '+[x,v]);
      return [x,v,foot+z];
    };
    const triangle=(a,b,c)=>m.triN(a,b,c,a.n,b.n,c.n,a.c,b.c,c.c,M.rock);
    const top=norm(-.541/(2.947*K),0,1);
    for(const [i,[u,y,a,b,slant]] of pavers.entries()){
      const color=tint('#776b56','#998568',.18+.682*random(i+43,81));
      const n=i<3?8:i===4?9:i===5?7:8;
      const pow=i<4?.673:.97,shape=t=>Math.sign(t)*Math.pow(abs(t),pow);
      const ridge=.072+.039*random(i,123),axis=.216+.153*sin(4*i+.631);
      const center=level(u+.065*a,24+y*.952,ridge),edge=[];
      center.n=top;center.c=dye(color,1.031);
      for(let j=0;j<n;j++){
        const t=TAU*j/n+axis+.145*(random(i,j)-.5),sx=shape(cos(t)),sy=shape(sin(t));
        const dx=(a*sx+slant*sy*b)*(.853+.147*random(i,j+25)),dy=b*sy*(.889+.111*random(j,i));
        const bevel=.703+.161*random(i+241,j),damp=clip(.485*abs(y+dy)+.63*random(j+37,i));
        const A=level(u+dx,24+y+dy,-.053);
        const B=level(u+dx*bevel,24+y+dy*bevel,ridge*(.478+.345*random(i+151,j)));
        A.n=norm(sx,sy,.328);
        B.n=norm(.401*sx+top[0],.401*sy,1);
        A.c=tint('#423b32','#4f5436',damp);
        B.c=dye(tint(color,'#6c704d',.481*damp),.847+.119*random(j,i+65));
        edge.push([A,B]);
      }
      for(let j=0;j<n;j++){
        const [A,B]=edge[j],[C,D]=edge[(j+1)%n];
        triangle(A,C,D);triangle(A,D,B);triangle(B,D,center);
      }
    }
  }
  function mouth(m,from,to){
    const M=P.g3.MAT,x0=7.213,b=1.703,H=-34.041+13.42;
    // 与篾篮井相交处，旧拱顶第一剖面两角分别比谷壁低 5.7%。补实两端的斜肩。
    const crown=[x0,24,H],heel=H-.057*13.42;
    for(const side of [-1,1])
      m.triN(crown,[x0,24+side*b,H],[x0,24+side*b,heel],
        norm(-.087,0,-1),norm(-.066,-.499*side,-1),norm(-.066,-.499*side,-1),
        '#3c3736','#554435','#574637',M.rock);
    const face=section(m,from,to,18,24,PI,-4,4,-33.36,-7.2,3.91,11.145);
    const front=(w,z)=>{
      const d=face(-w,z);
      if(d==null)throw Error('西隘侧面没有相接的石床 '+[w,z]);
      return 18-d;
    };
    // 侧棱、湿沟和挑檐已与两侧母岩连成单层曲面，这里只做上方的天然覆岩。
    const ink=m.w.length;
    const vault=skin(m,20,7,false,(f,t,i,j)=>{
      const s=2*f-1,w=s*2.332;
      const flute=.416*sin(s*9.65)+.153*sin(s*24+.173)+.314*random(i,112);
      const z0=-15.837-4.948*s*s+1.02*s+.739*flute;
      const z1=-8.893+.464*flute-.286*s;
      const height=[.129,.039,-.027,.025,.147,.321,.813,1][j];
      const z=mix(z0,z1,height);
      const back=front(w,z0+1.033)-.328,fore=front(w,-11.483);
      const actual=front(w,z);
      // 中心是被冲蚀的凹面，向两岸延伸的叶片石举成偏斜的拱肩，岩端分几段坠落。
      const lip=fore+.251*flute;
      const nose=[back,mix(back,lip,.46),mix(back,lip,.844),lip-.112,
        lip+.258,lip+.362,mix(lip,actual,.397)+.136,actual-.163][j];
      const join=ease(.789,1,abs(s));
      return tintAt([mix(nose,actual-.332,join),24+w,z],dye('#6c6855',.875+.196*flute));
    },[.843,0,-.559],M.rock);
    // 挑檐风化色随原岩方位，对折边外仍能看清同一道水蚀纹。
    for(let k=ink;k<m.w.length;k++){
      const j=k*3,x=m.p[j],y=m.p[j+1],z=m.p[j+2],a=Math.atan2(y-24,x-24);
      const damp=.561+.316*sin(7*a+.844)+.158*sin(17*a)+.233*cos(29*a+3.77+.23*sin(z));
      m.w[k]=-981-(Math.round(127*clip((z+33.5)/12))+128*Math.round(127*clip(damp)))/16384;
    }
    for(const [i,h] of [[4,.57],[6,.371],[17,.89]]){
      const p=vault[4][i].slice();p[0]-=.031;
      rosette(m,p,.476*sin(i),h,i*3,true,7);
    }
    passStones(m,from,to);
    // 叶丛从沟底的砂砾里拱起。侧壁生出的阔叶从井里看只剩黑直的叶背，
    // 这里让新芽向上，老叶向铺石倾倒，落脚处只留潮湿的细砂。
    const toe=section(m,from,to,0,0,null,7.6,10.1,22.29,25.71,-33.432,-34.36);
    const spots=[[-1,9.572,1.521,5],[1,8.835,1.579,6],[1,8.481,1.509,3],[-1,8.527,1.207,4]];
    for(const [i,[s,x,d,n]] of spots.entries()){
      const y=24+s*d,z=toe(x,y);
      if(z==null||!P.BOTANY?.leaf)continue;
      for(let j=0;j<n;j++){
        const k=674+i*11+j,r=random(k,5),fan=(j+.5)/n;
        const a=-s*PI*.5+2.472*(fan-.5)+.534*(r-.5);
        const L=(i===3?.161:.278)*(.427+.661*random(i,k)),rise=.041+.186*(1-abs(fan-.521)*2);
        const old=r<.218;
        P.BOTANY.leaf(m,[x,y,z-.037],a,L,old?.054:rise,.279+.287*r,L*(.175+.061*r),
          old?'#514b31':'#36422e',old?'#ada161':r>.531?'#94b667':'#739f68',k,3,2,1);
      }
    }
    // 沟口左右岸一高一低。低位条带沿原岩起伏，到门边退回实壁。
    const edge=section(m,from,to,18,24,PI,-5.7,5.7,-33.317,-29,5.6,11.19);
    const hue=['#48564d','#546650','#86906c','#6b7760','#a29f7b','#75775d','#475950'];
    const mounds=[];
    for(const s of [-1,1]){
      const height=[-33.26,-32.992,-32.718,-32.477,-32.35,-31.891,-31.596];
      const row=skin(m,17,6,false,(f,t,i,j)=>{
        const w=s*mix(s>0?2.124:1.969,5.4,f);
        const k=.298*cos(13*f+s)+.397*sin(24*f+.6)+.314*random(i,s);
        const edgeWear=.6+.413*cos(15*f+s*3.2)+.164*sin(31*f+s);
        const z=height[j]+(.111+.514*t)*k-.434*(1-edgeWear)*t+.035*f+.148*sin(7*f);
        const d=edge(-w,z);
        const rib=[-.06,.116,.255,.137,.158,.086,-.124][j];
        const offset=(rib*(.666+.481*k)+.12)*(.52+.48*edgeWear)-.12+min(0,sin(PI*f)*.736-.129);
        return tintAt([18-(d??7)+offset,24+w,z],dye(hue[j],.814+.276*k+.069*random(j,i)));
      },[1,0,0],M.rock);
      // 石皮风化落在脚边，只在踏道以外叠出低而钝的折口。
      for(let j=0;j<8;j++){
        const i=1+j*2,q=row[1][i],r=.147+.216*random(j+s,175);
        const color=tint('#625e4c','#78906b',random(j,s*7));
        chip(m,q[0]+.018,q[1],-33.46,r*.839,r*1.144,.119+r*(.814+.784*random(50+j,s)),
          s*(.214+.351*sin(j)),113+s*j,color,6);
      }
      for(const i of s>0?[2,11]:[6,16]){
        const p=row[2][i].slice();p[0]-=.046;
        mounds.push([p,-s*.539,(i===11?.736:.429),i*s]);
      }
    }
    for(const p of mounds)rosette(m,...p);
  }

  function steps(m,ground,report,first=0,limit=12){
    const M=P.g3.MAT,bank=ground;
    for(let i=first;i<limit;i++){
      const u=20.471-i*.691+.059*sin(i*2.62),v=24.18+.273*sin(i*.522)+.213*sin(i*2.18+.76);
      const x=.272+.098*random(i,31),y=.316+.281*random(21,i);
      const skew=.213*sin(i*2.56)-.087,angle=.312*sin(i*2.17)+.152;
      const rise=.077+.063*random(i,33),h=ground(u,v)+rise;
      const slope=(a,b)=>h+.09*a*(random(78,i)-.38)-.062*b;
      const c=tint('#7b6f5b','#ab9b78',random(882,i));
      const seam=tint('#85765d','#7b8462',.5+.45*sin(i*2.71));
      const n=7+(i%3),nodes=[];
      for(let j=0;j<n;j++){
        const a=TAU*j/n+angle+.124*random(i,j),r=.768+.241*random(i,j+52);
        const dx=x*cos(a)*r,dy=y*sin(a)*r+skew*dx;
        const t=.723+.144*random(i+6,j);
        const z=slope(dx,dy);
        nodes.push([[u+dx,v+dy,bank(u+dx,v+dy)-.109],
          [u+dx*.975,v+dy*.975,z-.041-.036*random(i,j+2)],
          [u+dx*t,v+dy*t,z-.014]]);
      }
      for(let j=0;j<n;j++){
        const [a,b,d]=nodes[j],[e,f,g]=nodes[(j+1)%n];
        m.quad(a,e,f,b,dye(seam,.749),M.rock);
        m.quad(b,f,g,d,dye(seam,.891+.211*random(j,71+i)),M.rock);
        m.triN(d,g,[u,v,h],[0,0,1],[0,0,1],[0,0,1],dye(c,.851),dye(c,.924),dye(c,1.043),M.rock);
      }
      report.steps.push({x:u,y:v,bed:ground(u,v),z:h});
      // 路中央被长期踩亮，泥砾和细草只留在外缘。
      if(i%3===1)continue;
      for(let j=0;j<2;j++){
        const a=u+.244*random(i,j),b=v+(i%2?1:-1)*(y+.304+.34*random(j,i));
        const s=.059+.094*random(734+i,j);
        chip(m,a,b,ground(a,b),s,.567*s,s*.652,i+.275*j,i*5+j,j?'#93876d':'#858564',5);
      }
    }
  }

  // 实际水线不等于水片边缘。沿原来的浅滩逐束取根，湿头没入水面，干端长回砂床。
  function spring(m,H,report,slot=-1){
    const R=P.RAVINE,M=P.g3.MAT;
    const rho=[-.056,-.012,.029,.097,.171,.311];
    const coat=['#354e4d','#516962','#898875','#a69876','#757958','#4d6351'];
    const rill=(a,x)=>H(24+cos(a)*x,24+sin(a)*x);
    const N=67,rings=[],start=slot<0?0:slot*5,count=slot<0?N:min(5,N-start);
    const first=i=>(i+start)%N;
    function ring(i){
      if(rings[i])return rings[i];
      const a=TAU*i/N;
      let l=R.cove(a)-.13,h=l+.412;
      for(let j=0;j<10;j++){
        const s=(l+h)*.5;
        if(rill(a,s)>water)h=s;else l=s;
      }
      const r=(l+h)*.5;
      const patch=.467+.298*sin(7*a+1.31)+.328*sin(4*a)+.16*sin(17*a)+.114*random(i,8);
      const growth=ease(.282,.919,patch);
      rings[i]={r,a,growth};
      report.waterError=max(report.waterError,abs(water-rill(a,r)));
      return rings[i];
    }
    const lip=skin(m,count,5,slot<0,(f,t,i,j)=>{
      i=first(i);
      const {a,r,growth}=ring(i);
      const w=.613+.344*random(i,91)+.161*sin(a*9)+.27*growth;
      const rim=[-.113,.013,.082,.112,.063,-.155][j];
      const n=r+rho[j]*w,z=rill(a,n)+rim*(.819+.239*w)*growth-.046*(1-growth);
      const shore=tint('#475755',coat[j],.421+.441*growth);
      const color=tint(shore,'#68714f',.459*ease(.19,.72,sin(5*a+1.1)));
      return tintAt(radial(a,n,z),dye(color,.892+.161*random(i,j+12)));
    },[0,0,1],M.rock);
    // 在汇流洼口处，错开两道更薄的冲积唇。石线在入水前消失。
    for(const [offset,length] of [[3,8],[28,6],[49,9]]){
      const begin=max(offset,start),finish=min(offset+length,start+count);
      if(finish<=begin)continue;
      const rim=['#55584f','#827c63','#948769','#766c55','#4d584e'];
      skin(m,finish-begin,4,false,(f,t,i,j)=>{
        i+=begin-offset;f=i/length;
        const {a,r,growth}=ring(i+offset),p=sin(PI*f);
        const n=r+.197+.141*p*growth+.119*t+.024*cos(5*i);
        const z=rill(a,n)+[-.083,.038,.068,.022,-.106][j]*p-.039*(1-p);
        return tintAt(radial(a,n,z),dye(rim[j],.922+.171*growth));
      },[0,0,1],M.rock);
    }
    for(const [i,s] of [[2,.546],[6,.313],[19,.469],[33,.258],[42,.383],[52,.529],[58,.361]]){
      if(slot>=0&&(i>start+count+1||i+5<start))continue;
      const {a}=ring(i);
      if(slot<0){
        const q=lip[3][i].slice();
        q[2]=rill(a,hypot(q[0]-24,q[1]-24))-.027;
        rosette(m,q,a+PI+.257,s,831+i,false,i===2||i===52?7:i===33||i===6?4:6);
      }
      for(let j=0;j<3;j++){
        const A=a+.073+.184*random(i,j),n=R.cove(A)+.098+.161*random(i+9,j);
        const point=radial(A,n,rill(A,n)),l=(.297+.637*random(i,j+76))*s;
        chip(m,...point,l*.721,l*.516,l*.492,A+.5,195*i+j,j===0?'#575e4c':'#65645b');
      }
    }
    // 两簇泉底水磨石。较深的一簇标出有细涟漪的出水缝，石尖不破水面。
    if(slot>=0)return;
    for(let i=0;i<10;i++){
      const j=i<6?i:i-6,side=i<6?1:-1;
      const x=24+side*(.39+.282*sin(j*2.204)+.076*j),y=24-side*(.897+.369*cos(j*2.204));
      const r=.108+.183*random(i,16);
      chip(m,x,y,H(x,y),r,.736*r,r*1.07,i*.671,i+743,i%3?'#647c70':'#91957c',5);
    }
  }

  // 岩棚与下方泉眼间一条落水断层。最厚的湿褶聚在面水的岩根，干处只有两三条白边。
  function sink(m,from,to){
    const M=P.g3.MAT;
    const wall=section(m,from,to,24,24,0,-3.71,3.71,-33.36,-21.5,3.4,6.48);
    // 行走使用的是岩脊内缘扣掉半格。石笋根和宽石唇沿本地半径收回，避免直弦切到回身处。
    const embed=q=>{
      const x=q[0]-24,y=q[1]-24,r=hypot(x,y);
      const limit=P.RAVINE.yonder(Math.atan2(y,x))-.49+.26+.025*ease(-32.83,-30.7,q[2]);
      if(r>=limit)return q;
      const t=limit/r;
      return [24+x*t,24+y*t,q[2]];
    };
    const wick=(w,z,h,c)=>{
      const y=24+w,d=wall(w,z);
      if(d==null)throw Error('泉池背岩接地点偏离 '+[w,z]);
      return tintAt(embed([24+d-h,y,z]),c);
    };
    // 底沿不是直条。两处冲积扇接到下部的青苔，水从浅色的石唇下面洇开。
    const pal=['#546e60','#6c7956','#718960','#949469','#627358','#5c6d58',
      '#a69e76','#747a63','#536351'];
    const toes=[-33.188,-32.922,-32.583,-32.312,-31.832,-31.631,-31.406,-30.762,-30.171];
    const ledge=skin(m,29,8,false,(f,t,i,j)=>{
      const flute=.237*cos(13*f)+.313*sin(26*f+.82)+.167*cos(9*f)+.369*random(i,41);
      const w=(f-.5)*6.842+.082*sin(t*7.17)*sin(PI*f);
      const z=toes[j]+(.089+.992*t)*flute;
      const dry=clip(.513+sin(13*f)*.385+.236*sin(28*f)+.165*sin(7*f+2*t));
      const u=min(1,6*sin(PI*f)),v=[-.052,.145,.175,.041,.061,.14,.066,.038,-.128][j];
      return wick(w,z,u*(v*(.893+.329*flute)+.227*dry-.116)-.142*(1-u),dye(pal[j],.84+.166*sin(13*f)+.109*flute));
    },[-1,0,0],M.rock);
    // 滴水处的纵向钙华积叶，底部收尖，边缘留出岩色；不另画悬浮薄片。
    skin(m,32,7,false,(f,t,i,j)=>{
      const wet=.319+.301*sin(f*37.43+.892)+.219*sin(f*18.99)+.366*random(i,23);
      const line=wet-.231*cos(7*f);
      const w=(f-.5)*6.732+.115*sin(t*5+f*12)+.082*cos(f*15+6*t);
      const z=mix(-32.438+1.323*(1-line),-22.461-.553*line,t);
      const streak=ease(-.48,.82,wet),lost=ease(0,.168,t)*ease(1,.87,t)*ease(0,.138,f)*ease(1,.831,f);
      const bend=.241*sin(17*f+z*.73)+.142*cos(6.42*f-z*.87);
      const ridge=ease(.13,.756,line+bend+.127*streak);
      const protrude=(.029+.117*ridge+.062*sin(z*2+f*7))*lost-.117*(1-lost);
      const c=tint('#41534c','#927e60',ridge*(.824+.156*sin(t*13+.51)));
      return wick(w,z,protrude,dye(c,.959+.09*random(i,187+j)));
    },[-1,0,0],M.rock);
    for(const i of [2,6,15,21,26]){
      const q=ledge[i%2?6:2][i].slice();
      q[0]+=.015;
      rosette(m,q,PI-.193+.243*sin(i),i===6?.814:.546,i+39,i%2===1);
      const p=ledge[1][i].slice();
      chip(m,p[0],p[1],-33.379,.233,.402,.473+.311*random(i),.336*i,91+i,'#677561',6,embed);
    }
  }

  // 滴露台底面和外缘共用顶点。近水处悬檐经历两轮冲刷，软的石灰质先退，
  // 外缘留下斜向的岩肋。厚度在台根渐回原值，与栈道、板根和足下地面保持原接点。
  function soffit(rows){
    const n=rows.length-1,last=rows[0].length-1;
    for(let i=0;i<=n;i++)for(let j=0;j<=last;j++){
      const p=rows[i][j],[x,y,z]=p;
      const g=(y-23.81)+(x-23.4)*.421,lip=ease(28.833,26.201,x);
      const plane=.143*sin(3.136*g+.74)+.176*sin(g*1.61-.464)+.113*cos(2.421*x+1.78*y);
      p[2]+=lip*max(-24.064-z,(.341+plane)*ease(21.831,24.46,x)+.112*sin(i*4.217+j*3.171));
      const edge=ease(4.771,0,i-n+4)*ease(22.49,24.46,x);
      const eroded=ease(.524,1.171,cos(1.733*g-.372)+plane*1.246);
      const fresh=ease(-.231,.098,plane);
      p.c=dye(tint(tint('#43494a','#856e55',fresh),'#527462',eroded*.588),.873+.362*edge+.217*plane);
    }
    for(let i=0;i<=n;i++)for(let j=0;j<=last;j++){
      const a=rows[min(n,i+1)][j],b=rows[max(0,i-1)][j],c=rows[i][min(last,j+1)],d=rows[i][max(0,j-1)];
      const x=a[0]-b[0],y=a[1]-b[1],z=(a[2]-b[2])/K;
      const X=c[0]-d[0],Y=c[1]-d[1],Z=(c[2]-d[2])/K;
      const k=x*Y-y*X>0?-1:1;
      rows[i][j].n=norm(k*(y*Z-z*Y),k*(z*X-x*Z),k*(x*Y-y*X));
    }
  }
  // 水从斜缝淌下，钙华以不等宽的叠唇包住下沿。先量实顶，逐个将收口环埋回承力面。
  function overhang(m,from,to,report){
    const cap=section(m,from,to,0,0,null,21.4,28.5,19.8,28.55,-24.3,-18.927),M=P.g3.MAT;
    const cores=[
      [23.56,22.83,.559,1.264,1.808],
      [23.992,21.624,.372,.702,1.338],
      [24.113,22.642,.357,1.427,.884],
      [24.915,24.336,.491,1.527,1.164],
      [25.461,24.934,.713,1.872,.889],
      [23.671,26.152,.768,1.533,1.241],
      [25.171,27.089,.441,1.411,.694],
      [22.996,26.463,.246,.587,1.741],
      [26.131,23.745,.661,1.811,.816],
      [26.528,21.917,.557,.828,.655],
      [24.861,26.831,.347,.538,1.217]
    ];
    const rungs=[];
    for(let k=0;k<cores.length;k++){
      const [x,y,w,d,h]=cores[k],z=cap(x,y);
      if(z==null||z< -23.86||z> -20.165)continue;
      const n=7+(k%2),rake=.242+.363*random(k,6);
      const anchor=Array.from({length:n},(_,i)=>{
        const t=TAU*i/n+.088*sin(i*7.147+k),s=.774+.342*random(i,k+6);
        const dy=d*sin(t)*s,dx=w*cos(t)*s-rake*dy;
        return [dx,dy,cap(x+dx,y+dy)];
      });
      if(anchor.some(([a,b,c])=>c==null||abs(c-z)>1.716||c< -24.02))continue;
      const wall=tint('#605a4b','#557269',.852*random(k)),tone=tint('#847964','#c4a678',random(k,33)*.819);
      const rows=skin(m,n,3,true,(f,t,i,j)=>{
        const [a,b,u]=anchor[i],dx=-.129*w*t,dy=.067*d*t;
        const q=[1,1.027,.774,.271][j]*(1+t*(random(i,k+4)-.5)*.378);
        const Z=mix(u,z,t*.936),depth=[-.174,.266,.792,.958][j]*h;
        const color=j===0?dye(wall,.621):j===1?wall:j===2?tone:tint(tone,wall,.396);
        return tintAt([x+a*q+dx,y+b*q+dy,Z-min(depth,(Z+24.134)*(.8+.142*t))],
          dye(color,.833+.239*random(i+7,k+11)+.071*cos(TAU*f)));
      },f=>norm(cos(TAU*f),sin(TAU*f)*.48+rake*cos(TAU*f),-.81),M.rock);
      const ring=rows[3],p=[x-.096*w,y+.053*d,z-min(h,(z+24.126)*.972)];
      for(let j=0;j<n;j++){
        const a=ring[j],b=ring[(j+1)%n];
        m.triN(b,a,p,b.n,a.n,[0,0,-1],b.c,a.c,tone,M.rock);
      }
      rungs.push([x,y,z,p[2],n]);
      if(k===0||k===5||k===7||k===8||k===10){
        const s=rows[1][k===5?3:4].slice();
        rosette(m,s,PI-.479+.359*k,.527+.016*k,433+k,true,3);
      }
    }
    report.rungs=rungs;
  }

  function build(m,o,F,from,to,ceiling){
    const old=m.pick,sw=m.sway,mark=m.p.length;
    const report={lights:[],waterError:0,steps:[],faces:{}};
    m.pk(0);m.sway=0;
    const H=section(m,from,to,0,0,null,11,27,20,28,-30.9,-35.4);
    let start=mark;
    const count=key=>{report.faces[key]=(m.p.length-start)/9;start=m.p.length;};
    for(const a of P.RAVINE.wick)brackets(m,from,to,a,report);
    count('lamps');mouth(m,from,to);
    count('pass');steps(m,H,report);
    count('track');spring(m,H,report);
    count('edge');sink(m,from,to);
    // 老的构建调用没有范围，按原先的全段搜寻。新场景只读同一批次的东檐。
    overhang(m,ceiling?.[0]??to,ceiling?.[1]??mark,report);
    count('back');
    report.triangles=(m.p.length-mark)/9;
    m.pk(old);m.sway=sw;
    return report;
  }
  // 谷底第一道湿线仍在水下。离开泉面后，脚下的亮泥与西侧踏石相接。
  // 内缘的石灰岩只在真正形成陡坡处换成壁面纹路，西隘无高差的地面仍接原步道。
  function bed(a,row,pack){
    const R=P.RAVINE,ledge=R.yonder(a),r=R.cove(a);
    for(let j=0;j<=15;j++){
      const p=row[j],x=p[0]-24,y=p[1]-24,d=hypot(x,y);
      const water=d-r,talus=ledge-d;
      const moss=.32+.17*sin(7*a+.418)+.185*cos(3*a-.9)+.145*sin(17*a+d*2.33);
      const door=ease(-1.24,-3.36,x)*ease(1.72,.617,abs(y-.302-.218*sin(x*1.024)));
      const round=ease(1.44,.46,abs(water-1.522-.316*sin(4*a)))*(.674+.201*sin(2*a-.583));
      const sheen=ease(.984,.211,water)*.518;
      const pressed=max(sheen,door,.166+.21*(1-moss),round);
      const wet=.133+.63*ease(.987,.053,water)+.523*ease(1.418,.207,talus)*moss+.21*moss;
      const shore=ease(-.49,.2,water);
      p.bed=pack(980,mix(.594,pressed,shore),mix(.767,wet,shore));
      if(j>=7){
        // 西隘几乎齐平，越往东越陡。不能按某个三角的最高点把整个扇区换成岩壁。
        // 头尾两圈与相邻路面共用足迹和湿度，各截面单独估算露岩比例。
        const t=(p[2]+33.5)/11.01;
        const wall=ease(.53,3.52,row[15][2]+33.5)*ease(7,9.43,j)*ease(15,13.42,j);
        const level=Math.round(7*wall),u=level/7;
        const mark=j===15?p.track:p.bed,code=Math.round((-mark-980)*16384);
        p.inner=pack(983+level,mix((code%128)/127,.21+.766*t,u),
          mix((code>>7)/127,moss+.196+.203*sin(21*a+j*.149),u));
      }
    }
  }
  // 物理层以体素承重。画面里一只靴子踏在石上，另一只可以落到淤泥上。
  // 索引只含泉沿、十二块踏石和细砾，用与实景相同的构建器，不遍历主岛或查询镜头。
  const pathStones=[],waterStones=[];
  function contact(u,v){
    const base=P.RAVINE_ART?.stoneBed;
    if(!base)return null;
    const z=base(u,v);
    if(z==null)return null;
    // 走到哪个扇区才建哪一段。水下的深石不会托住靴子。
    const d=hypot(u-24,v-24);
    const trail=u>12.31&&u<21.17&&abs(v-24)<1.761;
    if(!trail&&(d>2.728||d<1.316))return z;
    const sector=trail?max(0,min(11,Math.round((20.471-u)/.691))):
      floor(((Math.atan2(v-24,u-24)+TAU)%TAU)*67/TAU/5);
    const shelves=trail?pathStones:waterStones;
    if(!shelves[sector]){
      const m=new P.g3.Mesh();
      if(trail)steps(m,base,{steps:[]},max(0,sector-1),min(12,sector+2));
      else spring(m,base,{waterError:0},sector);
      shelves[sector]=section(m,0,m.p.length,0,0,null,11.95,26.94,20.9,27.1,-32.654,-35.23);
    }
    const rock=shelves[sector](u,v);
    return rock!=null&&rock>z?rock:z;
  }
  // 过门时体素脚位换成连续坡面。脚掌前后会跨两块踏面，弯道内外侧的投影
  // 还会落在相邻组中。沿脚下的弧长按需收集，不因看进洞口就构造整条路。
  let pass;
  const stepsIn=[];
  function landing(i,u,v,withStones){
    const t=P.DEPTH_LINKS.walkTiles(i);
    if(!t)return null;
    if(!stepsIn[i]){
      const at=(a,b)=>section(t,a,b,0,0,null,-6.68,7.24,20.651,36.41,-33.39,-43.461);
      stepsIn[i]=[at(0,t.offset),at(t.offset,t.p.length)];
    }
    const [base,slab]=stepsIn[i];
    return (withStones?slab(u,v):null)??base(u,v);
  }
  function slope(u,v,withStones){
    if(u<7.213){
      const A=P.DEPTH_LINKS,a=A?.neckPoint?.(u,v);
      if(!A?.walkTiles||!a||a.run>8.42)return a?.z??null;
      const index=max(0,floor(a.strip)),next=index+(a.strip-index<.5?-1:1);
      return landing(index,u,v,withStones)??landing(next,u,v,withStones)??a.z;
    }
    const base=withStones?contact:P.RAVINE_ART?.stoneBed;
    if(u>12.46||!P.RAVINE_ART?.passFloor)return base?.(u,v)??null;
    if(!pass){
      const m=new P.g3.Mesh();
      P.RAVINE_ART.passFloor(m);
      const end=m.p.length;
      passStones(m,0,end);
      const at=(a,b)=>section(m,a,b,0,0,null,7.2,12.48,22.25,25.75,-32.6,-34.26);
      pass=[at(0,end),at(end,m.p.length)];
    }
    const rock=withStones?pass[1](u,v):null;
    return rock??pass[0](u,v)??base?.(u,v)??null;
  }
  function support(q,yaw,size=1,priorDrop=0,passage=false,move){
    if(!q||q.z> -32.471)return null;
    if(passage){
      if(q.u>13.67||q.u< -6.842||q.v<21.11||q.v>36.17||q.z< -43.158)return null;
    }else if(q.z< -34.517||q.u<11.81||q.u>30.36||abs(q.v-24)>6.81)return null;
    const h=passage?slope(q.u,q.v,false):P.RAVINE_ART?.stoneBed?.(q.u,q.v);
    if(h==null||abs(q.z-h)>.872)return null;
    const face=passage?(u,v)=>slope(u,v,true):contact;
    const x=cos(yaw)/K,y=sin(yaw)/K,Z=q.z;
    const a=.623*size,b=.336*size,c=.306*size;
    const weight=passage?ease(8.614,8.037,P.DEPTH_LINKS?.neckPoint(q.u,q.v).run??0):
      ease(11.81,13.08,q.u)*ease(30.36,28.71,q.u)*ease(6.81,5.179,abs(q.v-24))*
      ease(-32.63,-33.381,h)*ease(-34.245,-33.748,h)*ease(.872,.643,abs(h-Z));
    if(weight<.0001)return null;
    const tread=(u,v)=>{
      const X=q.u+x*u-y*v,Y=q.v+y*u+x*v,mid=face(X,Y);
      const H=mid==null||abs(mid-h)>.712?h:mid;
      const z=(s,t)=>{
        const f=face(X+x*s-y*t,Y+y*s+x*t);
        return f==null||abs(f-H)>.429?0:f-H;
      };
      const toe=z(a,0),heel=z(-b,0),left=z(0,-c),right=z(0,c);
      const trim=h=>max(-.273,min(.273,h));
      const dx=trim((toe-heel)/(a+b)),dy=trim((right-left)/(2*c));
      // 鞋跟比鞋掌窄，实靴的最低点在前掌，不在鞋尖。按对应鞋楦取样以越过片石缝，
      // 左右靴各自偏转，避免一只脚踩在棱线，另一只也跟着虚抬。
      const side=v>=0?1:-1,ca=.994904,sa=side*.100828;
      const broad=min(1.184,max(.874,.41+1.439*(abs(v)/size-.063)));
      const edge=(l,r,lift)=>{
        const s=(ca*l-sa*r*broad)*size,t=(sa*l+ca*r*broad)*size;
        return z(s,t)-s*dx-t*dy-lift*size;
      };
      const rise=max(-.048,edge(-.369,0,.018),edge(-.304,.168,0),edge(-.304,-.168,0),
        edge(-.227,.219,.015),edge(-.227,-.219,.015),edge(.038,.332,.023),edge(.038,-.332,.023),
        edge(.291,.366,0),edge(.291,-.366,0),edge(.439,.355,.002),edge(.439,-.355,.002),
        edge(.551,.305,.006),edge(.551,-.305,.006),edge(.633,.225,.013),edge(.633,-.225,.013),
        edge(.718,0,.024));
      return {h:weight*max(-.621,min(.513,H+rise-Z)),dx:weight*dx,dy:weight*dy};
    };
    // 身体随连续泥床下沉，抬腿和脚掌分别接触局部碎石，不在换脚时追着石尖弹跳。
    const treadDrop=(1-weight)*priorDrop+weight*min(.469,max(-.29,Z-h+.017))/size;
    const result={tread,treadDrop};
    if(passage&&q.u<8.47&&P.GROUND_STEP?.fitSlope){
      // 下坡时先给低侧的支撑腿留行程，再让脚掌跟着各自的小块踏石转动。
      // 髋部只看鞋底下方更大范围的连续岩床，不追逐单块碎石或每一步的抬腿。
      const d=.428,a=(slope(q.u+d,q.v,false)??h)-(slope(q.u-d,q.v,false)??h);
      const b=(slope(q.u,q.v+d,false)??h)-(slope(q.u,q.v-d,false)??h);
      const angle={travel:move?.travel,crouch:move?.crouch};
      P.GROUND_STEP.fitSlope(angle,(a*x+b*y)/(2*d),(b*x-a*y)/(2*d),weight*ease(8.47,7.339,q.u));
      if(angle.loadSlide)result.loadSlide=angle.loadSlide;
      result.treadDrop+=angle.treadDrop||0;
    }
    return result;
  }
  P.RAVINE_SILL={bed,build,soffit,contact,support};
  (P.geometryModules||={}).ravineSill=loadRavineSill;
})();
