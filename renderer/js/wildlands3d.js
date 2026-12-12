// 山海与奇境的静态网格。布局、交互编号和地形仍由 DEST 提供。
// 只依赖 PP.g3 和参数，可直接在建模线程使用。高度轴与甲板每格的比例不同。
(function loadWildlands3d() {
  'use strict';
  const PP=window.PP, M=PP.g3.MAT, K=2.83/1.155, TAU=2*Math.PI;
  const {sin,cos,hypot,abs,min,max}=Math;
  const H=(s,k)=>{const v=sin(s*127.1+k*311.7)*43758.5453;return v-Math.floor(v);};
  const clamp=t=>min(1,max(0,t)), lerp=(a,b,t)=>a+(b-a)*t;
  const xyz=(p,a,d,h=0,w=0)=>[p[0]+cos(a)*d-sin(a)*w,p[1]+sin(a)*d+cos(a)*w,p[2]+h];
  const add=(p,x,y,z)=>[p[0]+x,p[1]+y,p[2]+z];
  const mid=(p,q,t=.5)=>[lerp(p[0],q[0],t),lerp(p[1],q[1],t),lerp(p[2],q[2],t)];
  const norm=(x,y,z)=>{const r=hypot(x,y,z);return r?[x/r,y/r,z/r]:[0,0,1];};
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const rgb=c=>{
    if(typeof c!=='string')return c;
    const n=parseInt(c.slice(1),16);
    return [(n>>16)/255,(n>>8&255)/255,(n&255)/255];
  };
  const tone=(c,f)=>{const a=rgb(c);return [min(1,a[0]*f),min(1,a[1]*f),min(1,a[2]*f)];};
  const mix=(c,d,t)=>{const a=rgb(c),b=rgb(d);return [lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)];};
  const tri=(m,a,b,c,mat)=>m.triN(a.p,b.p,c.p,a.n,b.n,c.n,a.c,b.c,c.c,mat);
  const strip=(m,A,B,mat)=>{
    for(let i=0,n=A.length;i<n;i++){
      const j=(i+1)%n;
      tri(m,A[i],A[j],B[j],mat);tri(m,A[i],B[j],B[i],mat);
    }
  };
  // 在等比例空间中沿中线传递截面，转折处共用法线，分枝和根须不会从侧面变成纸条。
  // path 的每个点是 [x,y,z,半径,可选颜色]。较细的截面允许发出叶片和分枝。
  function tube(m,path,col,mat=M.bark,n=6,rib=0,cap=false,skin=null){
    let U,A;
    for(let i=0;i<path.length;i++){
      const p=path[i],a=path[i-1]||p,b=path[i+1]||p;
      const x=b[0]-a[0],y=b[1]-a[1],z=(b[2]-a[2])/K,L=hypot(x,y,z)||1,T=[x/L,y/L,z/L];
      if(!U)U=abs(T[0])<.88?[1,0,0]:[0,1,0];
      const V=norm(...cross(T,U));
      U=cross(V,T);
      const slope=(a[3]-b[3])/L,base=rgb(p[4]||col),B=[];
      for(let j=0;j<n;j++){
        const t=TAU*j/n,c=cos(t),s=sin(t),R=p[3]*(1-(j%2)*rib);
        const u=U[0]*c+V[0]*s,v=U[1]*c+V[1]*s,w=U[2]*c+V[2]*s;
        B.push({p:add(p,R*u,R*v,K*R*w),n:norm(u+slope*T[0],v+slope*T[1],w+slope*T[2]),
          c:rib?tone(base,j%2?1-rib*1.55:1.025):base});
      }
      if(skin)skin.push(B);
      if(A)strip(m,A,B,mat);
      if(cap&&(i===0||i===path.length-1))for(let j=0;j<n;j++)m.tri(B[j].p,B[(j+1)%n].p,p,base,mat);
      A=B;
    }
  }
  function arc(m,a,b,c,r,s,col,mat=M.bark,n=5,steps=4){
    const path=[];
    for(let i=0;i<=steps;i++){
      const t=i/steps,p=mid(mid(a,b,t),mid(b,c,t),t);
      path.push([...p,lerp(r,s,t)]);
    }
    tube(m,path,col,mat,n);
  }
  // 折面叶，根部压暗，主脉和末梢留太阳色。双面渲染，一片只需四个三角面。
  function blade(m,p,a,len,rise,width,arch,col,mat=M.leaf,facing=null){
    const c=cos(a),s=sin(a),t=rise/max(.02,len*K),w=width;
    const N=facing||norm(-c*t,-s*t,1),T=facing||norm(c*(arch*1.5/(len*K)-t),s*(arch*1.5/(len*K)-t),1);
    const C=rgb(col),A={p,n:N,c:tone(C,.7)},B={p:xyz(p,a,len,rise),n:T,c:tone(C,1.15)};
    const D={p:xyz(p,a,len*.48,rise*.49+arch),n:N,c:tone(C,1.04)};
    for(const sg of [-1,1]){
      const E={p:xyz(p,a,len*.46,rise*.42+arch*.57-.33*w,w*sg),
        n:facing||norm(N[0]-sg*s*.45,N[1]+sg*c*.45,N[2]),c:tone(C,.84+sg*.062)};
      tri(m,A,E,D,mat);tri(m,D,E,B,mat);
    }
  }
  // 以轴线为准车出圆器、花苞和灯罩。相邻两层的横截面可沿高度连续偏移。
  function turn(m,p,profile,col,mat=M.flat,n=12,cap=true){
    let last;
    for(let i=0;i<profile.length;i++){
      const [radius,h,color=col,dx=0,dy=0]=profile[i],ring=[];
      const [r0,z0]=profile[i-1]||profile[i],[r1,z1]=profile[i+1]||profile[i];
      const dr=r1-r0,dz=(z1-z0)/K;
      for(let j=0;j<n;j++){
        const a=TAU*j/n;
        ring.push({p:add(p,dx+cos(a)*radius,dy+sin(a)*radius,h),n:norm(cos(a)*dz,sin(a)*dz,-dr),c:rgb(color)});
      }
      if(last)strip(m,last,ring,mat);
      if(cap&&(i===0||i===profile.length-1))for(let j=0;j<n;j++)m.tri(ring[j].p,ring[(j+1)%n].p,add(p,dx,dy,h),color,mat);
      last=ring;
    }
  }
  // 从真实枝梢分叉，不封整个树冠。小枝中心受暗，各自的叶缘向太阳一侧摊开。
  // 阔叶六面，松散枝梢用四面；枝梢细节按距离分配，保留可见空隙。
  function spray(m,p,r,h,col,seed,lite=false,snow=false,kind='oak',direction=0){
    const w=m.sway;m.sway=.323;
    const acacia=kind==='acacia',birch=kind==='birch',willow=kind==='willow',jungle=kind==='jungle';
    const count=lite?2:3,n=lite?7:8;
    const spin=TAU*H(seed,36)+direction;
    const shade=mix(col,'#244b46',jungle?.37:.26),tip=mix(col,acacia?'#e5c65d':'#c8db7a',.186);
    for(let k=0;k<count;k++){
      const sd=seed*7+k,angle=spin+k*TAU/count+.63*(H(sd,8)-.5);
      const lift=(k+.191)/count,upper=k===count-1;
      const dx=r*(.357+.183*H(sd,7))*(upper&&!acacia?.513:1)*(lite?.947:1);
      const dz=h*((acacia?.67:1.08)*lift-.297+.164*(H(sd,81)-.5));
      const center=xyz(p,angle,dx,dz),size=r*(.555+.157*H(sd,4))*(acacia?1.089:birch?.96:willow?1.107:1)*(lite?1.091:1);
      const z=h*(.293+.198*H(sd,32)),a0=angle+H(sd,61)*TAU;
      const top=add(center,0,0,z*.904),base=add(center,0,0,-z*.696);
      const under=mix(shade,col,.34*lift),hue=mix(col,tip,.27+.58*lift);
      const upperNode={p:top,c:snow?rgb('#eaf4fb'):tone(hue,1.051),n:norm(cos(angle)*.367,sin(angle)*.367,1.7)};
      const lowNode={p:base,c:tone(under,.83),n:norm(cos(angle)*.589,sin(angle)*.589,-1)};
      // 枝端先弯再抬，部分枝梢透过邻簇之间的空隙露出。
      m.stem(p,center,max(.013,.031*r),max(.009,.014*r),tone(under,.641),M.leaf,3);
      const rings=[];
      for(let j=0;j<n;j++){
        const a=a0+(j+H(sd,j+14)*.441)*TAU/n;
        const cosA=cos(a),sinA=sin(a);
        const radial=size*(.509+.375*H(sd+2,j+3));
        const edge=xyz(center,a,radial,z*(.196+.837*(H(j,sd)-.5)));
        const tint=tone(mix(under,hue,.457+.347*H(j,sd+8)),.872+H(sd,j+23)*.238);
        const outward=norm(cosA+.514*cos(angle),sinA+.514*sin(angle),.48+.284*lift);
        const node={p:edge,c:snow?rgb('#c8dbe9'):tint,n:outward};
        rings.push(node);
        const length=size*(.694+.365*H(sd,j+51))*(willow?.739:1);
        const side=j%2?1:-1,b=a+side*(.107+.613*H(j,sd+61));
        const l=lite?.59:.69;
        const start=mid(upperNode.p,edge,.437),arch=z*(.436+.576*H(sd,j+48));
        const slope=z*((acacia?-.284:willow?-1.616:birch?-1.181:-.623)+1.116*(H(j,sd+7)-.5));
        const width=length*(.243+.112*H(j,sd+11))*(jungle?1.341:birch?.882:1);
        const A={p:start,c:tone(under,.873),n:upperNode.n};
        const N=norm(cosA*.73+outward[0],sinA*.73+outward[1],.981);
        const C={p:xyz(start,b,.509*length,slope*.461+arch,.052*width),c:tone(tint,1.142),n:N};
        const B={p:xyz(start,b,length,slope,side*width*.221),c:tone(hue,1.097),n:outward};
        const mt=snow&&j%3?M.snow:M.leaf;
        if(mt===M.snow){A.c=rgb('#acbed2');C.c=rgb('#dfedf8');B.c=rgb('#edf7f9');}
        for(const sg of [-1,1]){
          const lean=sg*(.773+.379*H(sd+j,sg+41)),height=slope*.457+arch*.567;
          const corner={p:xyz(start,b,length*l,height,lean*width*.819),
            c:tone(C.c,.899+.053*sg),n:norm(N[0]-sg*.31*sinA,N[1]+sg*.31*cosA,N[2])};
          if(!lite||j%2===1){
            const notch={p:xyz(start,b,length*(.251+.133*H(sd+j,sg)),arch*.431+slope*.278,lean*width),
              c:tone(C.c,.84),n:corner.n};
            tri(m,A,notch,C,mt);tri(m,notch,corner,C,mt);
          }else tri(m,A,corner,C,mt);
          tri(m,C,corner,B,mt);
        }
        if(!lite&&j%3===0||lite&&j===0){
          // 外缘落下一对细托叶。用轻重不同的叶色分开叠在一起的枝条。
          const lobes=acacia?3:2;
          for(let i=0;i<lobes;i++){
            const a=b+(i-.57)*1.079,s=length*(.239+.288*H(sd+j,63+i));
            blade(m,mid(start,edge,.89),a,s,willow?-s*2.881:-s*(.764+.738*H(j+i,sd)),
              s*(acacia?.381:.273),s*.32,tone(tint,.923+.119*H(j,sd+i)),M.leaf,N);
          }
        }
      }
      for(let j=0;j<n;j++){
        const A=rings[j],B=rings[(j+1)%n];
        if(j%3!==1||snow)tri(m,upperNode,A,B,snow?M.snow:M.leaf);
        if(!birch||j%4!==2)tri(m,lowNode,B,A,M.leaf);
      }
    }
    m.sway=w;
  }
  function rootFan(m,p,rad,angle,bark,sd,floor,flange=false){
    for(let i=0;i<5;i++){
      const a=angle+i*1.257+H(sd,i)*.33,d=min(1.65,rad*(2.2+H(i,sd)*1.9));
      const q=xyz(p,a,d),e=floor(q[0],q[1]);
      q[2]=e-.08;
      const bend=xyz(p,a,d*.49,max(.06,(e-p[2])*.6)+rad*.39,.13*(H(sd,i+6)-.5));
      const start=xyz(p,a,rad*.61,rad*(flange?7:2.08));
      tube(m,[[...start,rad*.48],[...bend,rad*.35],[...q,.018]],bark,M.bark,5);
      if(flange){
        const l=xyz(p,a,rad*.63,-.24,rad*.46),r=xyz(p,a,rad*.63,-.24,-rad*.46);
        m.quad(l,start,bend,q,bark,M.bark);m.quad(r,start,bend,q,tone(bark,.85),M.bark);
      }
    }
  }
  // 藤叶以叶柄为原点。双侧分开拟合心形基部和向上翻卷的叶尖，细叶脉沿曲面分叉。
  function vineLeaf(m,p,a,size,c,sd,tropical){
    const twist=H(sd,71)*.564-.282,len=size*(.571+.432*H(sd,72));
    const width=size*(tropical?.438:.372),A=.273+.438*H(sd,73);
    const N=norm(cos(a),sin(a),.445),deeper=mix(c,'#22422d',.286),edge=mix(c,'#bbca62',.331);
    const at=(t,v,off=0)=>{
      const fold=(1-v*v)*.087*sin(Math.PI*t)-.051*v*v;
      const forward=len*(.173+.513*t+.086*sin(Math.PI*t))+fold*size;
      return xyz(p,a,forward-.173*len+off,(-t+.157*sin(t*2.641)+.083*v*twist)*K*size,
        width*(v+twist*t*t));
    };
    const center={p:at(.394,0),c:tone(c,1.111),n:N},root={p:at(0,0),c:deeper,n:N},tip={p:at(1,0),c:edge,n:N};
    for(const side of [-1,1]){
      const n=norm(cos(a+side*A),sin(a+side*A),.343),scale=.876+.174*H(sd,side);
      const point=(u,v,k)=>({p:at(u,v*side*scale),c:tone(c,k),n});
      const rim=[root,point(-.127,.411,.787),point(.036,.833,.851),point(.334,1,.93)];
      if(tropical)rim.push(point(.429,.548,.84),point(.477,.88,.975));
      rim.push(point(.659,.541,1.046),tip);
      for(let i=1;i<rim.length;i++)tri(m,rim[i-1],rim[i],center,M.leaf);
      const vein=mix(c,'#afc873',.393);
      m.tri(at(.026,.032*side,.011),at(.447,.034*side,.012),at(.923,0,.006),vein,M.leaf);
      for(const [t,v,x] of [[.24,.344,.92],[.454,.634,.491]]){
        m.tri(at(t,0,.014),at(t+.038,.034*side,.012),at(v,x*side,.009),vein,M.leaf);
      }
    }
  }
  // 近景叶柄、鳞片和菌耳直接从树皮三角面取点。每条藤向光生长，春夏叶形和秋叶暖色分开。
  function climb(m,skin,sd,sp,season,snow,id,bark,view){
    const n=skin[0].length,tropic=sp==='jungle',birch=sp==='birch',autumn=season==='autumn';
    const at=(i,h,lift=0)=>{
      h=min(skin.length-1.001,max(.007,h));
      const u=Math.floor(i),v=Math.floor(h),j=(u%n+n)%n,k=(j+1)%n,A=skin[v],B=skin[v+1];
      const x=i-u,y=h-v;
      const sample=key=>{
        const a=A[j][key],b=B[k][key],c=x>y?A[k][key]:B[j][key];
        return a.map((q,t)=>q*(1-max(x,y))+b[t]*min(x,y)+c[t]*abs(x-y));
      };
      const p=sample('p'),[dx,dy,dz]=sample('n');
      return add(p,lift*dx,lift*dy,lift*dz*K);
    };
    // 横皮孔绕着白桦的弧度收尖。老树皮窄而弯曲，裂隙上缘朝阳发浅。
    for(let j=0;j<(birch?26:32);j++){
      const i=H(sd,j)*n,t=.641+2.288*H(sd,j+51);
      const span=birch?.364+H(sd,j+111)*.741:.056+H(sd,j+112)*.061;
      const h=(birch?.028:.201)*(.474+.751*H(sd,j+92));
      const c=birch?j%3?'#8e836e':'#6f5d50':tone(bark,j%5?.701:1.134);
      let previous;
      for(let u=0;u<=4;u++){
        const k=u*.5-1,thick=u===0||u===4?.073:.52+.381*H(sd+j,u);
        const center=(u%2?-.271:.313)+.337*sin(j+u);
        const point=sg=>birch?at(i+span*k,t+h*(center+thick*sg),.013):at(i+span*(center+thick*sg),t+h*k,.013);
        const a=point(-1),b=point(1);
        if(previous)m.quad(previous[0],previous[1],b,a,c,M.flat);
        previous=[a,b];
      }
    }
    if(snow||id==='savanna')return;
    // 入口附近将一段枝蔓转到开阔向光侧，仍按种子选择它的方向、长度与侧枝数。
    const root=skin[0][0].p,azimuth=Math.atan2((view?.v??44)-root[1],(view?.u??24)-root[0]);
    let face=0,nearest=-Infinity;
    for(let i=0;i<n;i++){
      const [x,y]=skin[2][i].n,alignment=x*cos(azimuth)+y*sin(azimuth);
      if(alignment>nearest){nearest=alignment;face=i;}
    }
    const sw=m.sway;m.sway=.067;
    function trail(center,steps,base,top,drift,seed){
      let previous;
      const high=top-base;
      for(let j=0;j<=steps;j++){
        const t=(j+(j===0||j===steps?0:(H(seed,j)-.5)*.713))/steps;
        const u=center+(base+high*t-1.923)*drift+.344*sin(j*.655+seed)+.247*cos(j*.342);
        const altitude=base+high*t;
        const q=at(u,altitude,.025),normal=at(u,altitude,.19),a=Math.atan2(normal[1]-q[1],normal[0]-q[0]);
        if(previous){
          const midU=(previous.u+u)*.5,midH=(previous.h+altitude)*.5;
          tube(m,[[...previous.q,.018],[...at(midU,midH,.026),.021],[...q,.018]],'#687240',M.leaf,4);
        }
        const nodes=H(seed,j+51)>.81?2:H(seed,j+47)>.371||abs(altitude-1.93)<.29?1:0;
        for(let k=0;k<nodes;k++){
          const sign=(j+k)%2?1:-1,a0=a+sign*(.86+.421*H(seed,j+k*17)),leaf=seed*31+j*2+k;
          const length=(tropic?.403:.257)*(.607+.774*H(leaf,1))*(k?.694:1);
          const r=xyz(q,a0,length*.761,length*(.342+.526*H(leaf,4)));
          const petiole=add(mid(q,r,.491),0,0,length*.167);
          tube(m,[[...q,.013],[...petiole,.011],[...r,.007]],'#779149',M.leaf,3);
          const c=autumn?mix('#bd6231','#dfb14e',H(leaf,3)):
            tropic?mix('#347c48','#76b94a',H(leaf,3)):mix('#50814d','#a5b850',H(leaf,3));
          vineLeaf(m,r,a+sign*(.092+.792*H(leaf,7)),length,c,leaf,tropic);
        }
        previous={q,u,h:altitude};
      }
    }
    const sign=H(sd,177)>.5?1:-1;
    trail(face,tropic?19:15,.52,3.298,sign*(1.984+H(sd,692)),sd);
    if(tropic||id==='forest'&&H(sd,141)>.461)trail(face+4.492,13,.638,2.497,-sign*2.946,sd+137);
    m.sway=sw;
    if((id==='forest'||id==='jungle')&&H(sd,113)>.226){
      // 菌耳的扇面贴着一侧树皮，薄边、轮纹、伞褶共用扇形断面。
      const side=face+1.292*sign;
      for(let k=0;k<3;k++){
        const u=side+.471*sin(k*1.839),h=1.034+k*.206;
        const p=at(u,h,.021),normal=at(u,h,.244),a=Math.atan2(normal[1]-p[1],normal[0]-p[0]);
        const s=.307-.057*k;
        const mark=(i,r,z=0)=>xyz(p,a+(i/10-.5)*2.762,s*r,s*(z+.066*sin(i*1.581)));
        const cap=['#9b5841','#bb7346','#cb904e','#e7b56f'];
        for(let i=0;i<10;i++){
          for(let j=0;j<4;j++){
            const rim=(i,j)=>{const r=.021+.24475*j;return mark(i,r,.359-.374*r*r);};
            m.quad(rim(i,j),rim(i+1,j),rim(i+1,j+1),rim(i,j+1),cap[j],M.flat);
          }
          m.tri(add(p,0,0,-s*.412),mark(i,1,-.015),mark(i+1,1,-.015),i%2?'#debd85':'#ae7751',M.flat);
        }
      }
    }
  }
  // 垂柳沿细枝分布披针叶，雨林气根在向光处偶尔抽出宽叶。
  function hanging(m,branch,angle,r,len,willow,tint,sd){
    const phase=TAU*H(sd,1),sway=.146+.222*H(sd,2);
    const n=4+Math.floor(H(sd,3)*4),curve=t=>{
      const d=r*(.129*t+.412*(1-Math.exp(-t*7)));
      const twist=(sin(phase+t*6.938)-sin(phase))*sway;
      return xyz(branch,angle,d+.212*twist,-len*t,twist);
    };
    let last=branch;
    for(let i=1;i<=n;i++){
      const t=i===n?1:(i+H(sd,i+12)*.57-.23)/n,q=curve(t);
      const c=willow?'#788c4c':'#5c7637';
      m.stem(last,q,willow?.012:.021,willow?.01:.019,c,M.leaf,3);
      if(willow||H(sd,i+23)>.212){
        const p=mid(last,q,H(i,sd+2)),side=i%2?1:-1;
        const reach=(willow?.186:.279)*(.487+.872*H(sd,i+47));
        const a=angle+side*(.684+H(sd,i+17));
        const N=norm(cos(angle),sin(angle),.344);
        const length=reach*(willow?4.783:2.178),w=reach*(willow?.263:.616);
        const node={p,n:N,c:tone(tint,.753)};
        const tip={p:xyz(p,a,reach,-length,.186*side*reach),n:N,c:tone(tint,1.121)};
        const middle={p:xyz(p,a,reach*.774,-length*.393),n:N,c:tone(tint,1.037)};
        for(const side of [-1,1]){
          const A={p:xyz(p,a,reach*.387,-length*.176,w*side),n:N,c:tone(tint,.861)};
          const B={p:xyz(p,a,reach*.741,-length*.579,.849*w*side),n:N,c:tone(tint,.917)};
          tri(m,node,A,middle,M.leaf);tri(m,A,B,middle,M.leaf);tri(m,middle,B,tip,M.leaf);
        }
      }
      last=q;
    }
  }
  function bough(m,p,sp,h,span,sd,o,floor,id){
    const birch=sp==='birch',tropic=sp==='jungle',flat=sp==='acacia',lake=id==='lake'&&!birch&&H(sd,82)>.24;
    const autumn=o.season==='autumn',frost=o.snowy||o.season==='winter',bloom=o.season==='spring';
    const bark=birch?'#e7e1c9':flat?'#875338':tropic?'#786344':'#846047';
    const color=frost?'#93a5a2':autumn?(birch?'#edb939':H(sd,72)>.57?'#d16636':'#d79938'):
      id==='coffee'?(p[1]<13?H(sd,72)>.5?'#6d9d77':'#7fa884':'#3e8552'):
      tropic?(H(sd,72)>.6?'#539645':'#3b8753'):flat?'#a1a347':lake?'#88af69':
      id==='academy'&&!birch?(bloom?'#efacbe':H(sd,72)<.45?'#798ba7':'#82aa89'):
      birch?(bloom?'#b3c960':'#95b54f'):bloom?'#8cba5b':H(sd,72)<.4?'#508856':'#669844';
    const a0=TAU*H(sd,2),rad=min(birch?.32:tropic?.57:.51,h*(birch?.0145:.022));
    const reach=span*(birch?.57:1),lean=min(reach*.29,(.3+.58*H(sd,1))*(flat?1.5:1));
    const start=xyz(p,a0,0,-.54),base=xyz(p,a0,lean*.03,1.16),fork=xyz(p,a0,lean*.49,h*(flat?.38:.52),.24*sin(sd));
    const neck=xyz(p,a0,lean*.82,h*.69),head=xyz(p,a0,lean,h*.94,lean*.25);
    const close=p[1]>27&&p[0]>13&&p[0]<36&&!['garden','farm','orchard','pasture','coffee'].includes(id);
    const skin=close?[]:null;
    tube(m,[[...start,rad*1.58,tone(bark,.63)],[...base,rad*1.15],[...mid(base,fork,.49),rad*.91],
      [...fork,rad*.79],[...neck,rad*.56],[...head,rad*.12]],bark,M.bark,birch?10:12,birch?.025:.104,false,skin);
    rootFan(m,p,rad,a0,bark,sd,floor,tropic);
    if(close)climb(m,skin,sd,sp,o.season,frost,id,bark,o.view);
    else if(birch){
      // 横向皮孔贴在树干曲面上，没有悬空的黑方片。
      for(let i=0;i<17;i++){
        const t=(i+.25)/17,a=2.4*i+a0,R=rad*lerp(1.17,.785,t),q=mid(base,fork,t);
        const at=(w,z)=>xyz(q,a+w,R*1.04,z);
        m.tri(at(-.44,-.07),at(.63,.019),at(.16,.21),i%3?'#877261':'#514638',M.bark);
      }
    }
    const kind=lake?'willow':sp;
    const near=p[1]>24||p[0]>13&&p[0]<31;
    const count=near?(birch?6:flat?5:tropic?7:6):(tropic?6:5);
    const wind=m.sway;
    for(let k=0;k<=count;k++){
      const a=a0+k*2.4+H(sd,k)*.53,t=k/count,last=k===count;
      const origin=last?neck:mid(fork,neck,t);
      const layer=flat?.83+.09*H(sd,k+37)+.07*t:.69+.25*t+(H(sd,k+37)-.5)*.16;
      const d=last?0:reach*(.41+.32*H(sd,k+11))*(flat?1.06:1-t*.29);
      const tip=last?head:xyz(origin,a,d,h*(layer-lerp(flat?.38:.52,.69,t)));
      const bend=add(mid(origin,tip,.53),.23*cos(a+1),.18*sin(a+1),-h*(flat?.039:.055));
      if(!last)arc(m,origin,bend,tip,rad*.49,.043,bark,M.bark,6,3);
      const leafScale=reach*(flat?.44:birch?.53:.48)*(.8+.29*H(sd,29+k));
      const height=leafScale*(flat?.77:birch?2.42:1.57);
      const tint=mix(color,birch?'#e3dc58':'#b5cd64',.11*t),node=mid(mid(origin,bend),mid(bend,tip)),sprout=xyz(node,a-.95,d*.42,h*(flat?.074:.099));
      if(!last){
        m.stem(node,sprout,rad*.22,.027,bark,M.bark,5);
        if((!frost||k%2===0)&&(near||k%2===0))spray(m,sprout,leafScale*.55,height*.63,tone(tint,.91),sd*7+k,true,frost,kind,a-.95);
        if(frost){
          const limb=add(node,0,0,.14);
          m.stem(limb,add(tip,0,0,.13),.058,.029,'#ddebf8',M.snow,5);
          m.stem(sprout,xyz(sprout,a-.7,.31,.72),.042,.008,bark,M.bark,4);
        }
      }
      spray(m,tip,leafScale*(frost?.72:1),height*(frost?.64:1),tone(tint,.9+.18*H(sd,k+18)),sd*13+k,!near||tropic&&k%2===0,frost,kind,a);
      // 水边枝条柔细。雨林藤蔓挂在枝梢，跨过树冠之间真实的空隙。
      if((lake||tropic)&&!frost&&!last){
        m.sway=lake?.46:.26;
        const chains=lake?(near?3:2):near?2:1;
        for(let j=0;j<chains;j++){
          const seed=sd*31+k*7+j;
          const len=min(tip[2]-3-p[2],(lake?.41:.34)*h*(.487+H(sd,j+k*5+62)));
          if(len<1)continue;
          hanging(m,tip,a+j*2.381,leafScale,len,lake,tone(tint,.861),seed);
        }
        m.sway=wind;
      }
    }
  }
  // 高山冷杉的各轮枝干独立倾斜，积雪附在枝背，迎风处仍露出针叶。
  function fir(m,p,h,span,sd,o,floor){
    const a0=TAU*H(sd,11),r=min(.42,.018*h),color=H(sd,99)>.51?'#427365':'#497a58';
    const trunk=t=>xyz(p,a0,.82*t*t,t*h);
    const snow=o.snowy||p[2]>8;
    tube(m,[[...add(p,0,0,-.4),1.48*r],[...trunk(.2),r],[...trunk(.54),.75*r],
      [...trunk(.8),r*.41],[...trunk(1),.032]],'#825e47',M.bark,10,.095);
    rootFan(m,p,r,a0,'#825e47',sd,floor);
    const w=m.sway;
    for(let k=0;k<7;k++){
      const start=.29+.103*k,branches=7-Math.floor(.61*k);
      for(let j=0;j<branches;j++){
        const seed=sd*39+k*7+j,a=a0+j*TAU/branches+k*2.19+H(seed,6)*.29;
        const P=trunk(start+.06*H(seed,1));
        const len=span*(.79+H(seed,3)*.28)*(1-k*.131),b=TAU/(branches*2);
        const lift=h*(.048+.094*H(seed,4)),sgn=H(seed,5)>.5?1:-1;
        const end=xyz(P,a,len,-lift*.35),joint=xyz(P,a,len*.6,-lift*.55);
        if(k<3)tube(m,[[...P,.076],[...joint,.052],[...end,.018]],'#644936',M.bark,4);
        m.sway=.25;
        const deep=tone(color,.8+k*.045),light=mix(color,'#bad396',.17+k*.053);
        // 一道弯曲的中脉，两边错生短枝。末端略抬起。
        for(const side of [-1,1]){
          let prev,prevEdge;
          for(let i=0;i<5;i++){
            const t=i/4,x=len*t,width=len*sin(b)*sin(Math.PI*t)*(.65+.28*H(seed,i+13));
            const z=lift*(.6-t*2.4+1.68*t*t);
            const q=xyz(P,a,x,z,sgn*.066*sin(t*3.14));
            const edge=xyz(P,a,x+.21*width,z-width*.91-.12,side*(width+.035));
            if(i){
              const n=norm(cos(a+side*.85),sin(a+side*.85),1.13),nt=norm(cos(a)*.33,sin(a)*.33,1);
              const c=snow&&H(seed,9)>.07?'#e1eff8':light;
              m.triN(prev,prevEdge,edge,nt,n,n,c,deep,deep,M.leaf);
              m.triN(prev,edge,q,nt,n,nt,c,snow?'#b3cee0':deep,c,snow?M.snow:M.leaf);
              for(let l=0;l<(i<3&&k<4?2:1);l++){
                const f=H(seed,i+l+18)*.19+(l?.56:.13),o=mid(prevEdge,edge,f);
                const scale=len*(.16+.12*H(seed,i+70+l));
                blade(m,o,a+side*(.35+.5*(1-t)),scale,len*(-.14+.12*t),
                  scale*.39,len*.12,snow&&l===0?'#bdd5e1':light,M.leaf,n);
              }
            }
            prev=q;prevEdge=edge;
          }
          blade(m,prev,a+side*.16,len*.27,len*.053,len*.086,len*.11,light);
        }
        m.sway=w;
      }
    }
    m.sway=.3;
    for(let j=0;j<12;j++){
      const t=j/12,base=trunk(.87+t*.122);
      blade(m,base,j*2.4+sd,(1-t*.94)*span*.27,h*.12,.17,.15,snow?'#dae7f2':'#7fa36b');
    }
    m.sway=w;
  }
  // 椰树先朝光弯曲再向上抽梢。叶肋贯通，羽片从弧线上连续分出。
  function palm(m,p,h,span,sd,floor,id){
    const a0=H(sd,51)*TAU,bend=min(1.95,h*(.04+.088*H(sd,44))),rad=min(.31,h*.016);
    const at=t=>xyz(p,a0,bend*t*t*(2.6-1.6*t),h*t,sin(t*3.14)*.2),path=[];
    const wood=id==='desert'?'#97613d':'#997054';
    path.push([...add(p,0,0,-.45),rad*1.5,tone(wood,.64)]);
    for(let i=0;i<=14;i++){
      const t=i/14,r=rad*(.98-.31*t+.28*Math.exp(-t*6));
      path.push([...at(t),r,wood],[...at(t+.009),r*1.08,tone(wood,.68)]);
    }
    tube(m,path,wood,M.bark,8,.035);
    rootFan(m,p,rad,a0,wood,sd,floor);
    const top=at(1),w=m.sway;
    for(let k=0;k<4;k++){
      const a=a0+k*2.4;
      turn(m,xyz(top,a,.29,-1.34+H(sd,k)*.36),[[.093,.01],[.23,.32],[.19,.77],[.076,.98]],
        k%2?'#bf913b':'#91612e',M.flat,7);
    }
    m.sway=.32;
    for(let j=0;j<14;j++){
      const a=a0+j*2.4,tier=j/14,dry=j<2;
      const length=span*(.75+H(sd,10+j)*.22)*(dry?.53:tier>.8?.69:1);
      const up=(tier-.81)*length*1.45,arch=length*(.48+.4*H(sd,j+71));
      const leafColor=dry?'#ad7a3e':mix(id==='jungle'?'#36775a':'#458058','#afbf4d',tier*.69);
      const rib=t=>xyz(top,a,length*t,up*t+arch*sin(t*2.96),.11*sin(t*4+sd));
      let prev=top;
      for(let i=0;i<10;i++){
        const t=(i+1)/10,next=rib(t);
        m.stem(prev,next,.038-t*.022,.035-t*.023,tone(leafColor,1.23),M.leaf,3);
        for(const side of [-1,1]){
          const b=mid(prev,next,side<0?.29:.07),s=length*(.127+.156*sin(t*3.14));
          const left=xyz(b,a,length*.16,-s*(.28+.51*t),s*side);
          const right=xyz(next,a,length*.142,-s*(.37+.57*t),s*side*(.74+H(sd+i,j+2)*.24));
          const face=norm(cos(a+side*.81),sin(a+side*.81),1.17);
          const tip=tone(leafColor,.83+.22*H(sd+j,i)),back=tone(leafColor,.76);
          m.triN(b,next,right,face,face,face,leafColor,leafColor,tip,M.leaf);
          m.triN(b,right,left,face,face,face,leafColor,tip,back,M.leaf);
        }
        prev=next;
      }
      blade(m,prev,a,length*.21,-.54,.107,.07,leafColor);
    }
    m.sway=w;
  }
  function blossom(m,p,size,sd,col,petals=6){
    const s=size;
    for(let i=0;i<petals;i++){
      const a=sd+i*TAU/petals;
      blade(m,p,a,s,.69*s,.43*s,.35*s,col,M.flat);
    }
    turn(m,p,[[.19*s,0],[.3*s,s*.49],[.105*s,s*.72]],'#ffc340',M.flat,5);
  }
  function cactus(m,p,h,sd){
    const kind=H(sd,4),a=TAU*H(sd,1),col=H(sd,11)>.48?'#739951':'#528e76';
    const crown=(p,s)=>blossom(m,p,s,sd,H(sd,9)>.56?'#fd8266':'#ffd270',7);
    if(kind<.28){
      // 扁平掌片沿前一片的肩部出芽。背光边缘点上短刺与红果。
      const pad=(q,b,size,tilt)=>{
        const at=(t,w=0,d=0)=>xyz(q,b,size*(tilt*t+w),size*t*3.34,d);
        let last;
        for(let i=0;i<=6;i++){
          const t=i/6,v=.18+.84*sin(t*Math.PI),ring=[];
          for(let j=0;j<10;j++){
            const g=j*TAU/10;
            ring.push({p:at(t,cos(g)*.66*v,size*sin(g)*.23*v),
              n:norm(cos(b)*cos(g)-sin(b)*sin(g)*2,sin(b)*cos(g)+cos(b)*sin(g)*2,t*2-1),
              c:tone(col,.87+t*.31)});
          }
          if(last)strip(m,last,ring,M.leaf);
          last=ring;
          if(i&&i<6)for(const sg of [-1,1]){
            const u=at(t,sg*.64*v);
            m.tri(add(u,-.018,-.018,-.05),add(u,.018,.018,.06),xyz(u,b,.1*sg,.097),'#f0db9e',M.flat);
          }
        }
        return at(.98);
      };
      const r=h*.146,q=pad(add(p,0,0,-.16),a,r,.12);
      for(const sg of [-1,1]){
        const b=pad(xyz(q,a,r*.18*sg,-.28),a+.23*sg,r*.89,sg*1.22);
        if(sg>0)pad(xyz(b,a,0,-.23),a-.54,r*.62,.64);else crown(b,.19);
      }
      return;
    }
    const barrel=kind>.78,rad=barrel?.61:.36,base=barrel?h*.58:h;
    const trunk=(path,q,r)=>{
      path.push([...add(q,0,0,-r*1.55),r],[...add(q,0,0,-r*.65),r*.79],[...q,r*.31],
        [...add(q,0,0,.06),.018]);
      tube(m,path,col,M.leaf,18,.19,true);
    };
    const top=add(p,0,0,base);
    trunk([[...add(p,0,0,-.18),rad*.67],[...add(p,0,0,base*.32),rad,tone(col,.83)]],top,rad);
    if(barrel||kind>.54)crown(add(top,0,0,.05),.23);
    if(!barrel)for(let j=0;j<(kind>.5?2:1);j++){
      const b=a+j*3.14,u=add(p,0,0,h*(.28+H(sd,j+2)*.24)),d=.65+H(sd,20+j)*.49;
      const shoulder=xyz(u,b,d,.54),bud=xyz(u,b,d+.12,1.59+h*H(sd,j+41)*.37);
      trunk([[...u,.19],[...xyz(u,b,d*.77,.15),.238],[...shoulder,.241]],bud,.213);
      if(j||kind<.39)crown(add(bud,0,0,.045),.17);
    }
    for(let j=0;j<9;j++){
      const a=j*TAU/9;
      for(let i=0;i<6;i++){
        const t=.25+i*.111,P=xyz(p,a,rad*.96,base*t);
        m.tri(xyz(P,a,0,-.057,-.018),xyz(P,a,0,.03,.018),xyz(P,a,.103,.12),'#ede29e',M.flat);
      }
    }
  }
  function mushroom(m,p,h,span,sd){
    const a=TAU*H(sd,24),flared=H(sd,5)>.49,angle=H(sd,9)*.24;
    const top=xyz(p,a,h*.051,h),cap=flared?'#925e9b':H(sd,7)<.5?'#c57188':'#6564a4';
    const pale=flared?'#559ba6':'#c28fbe',fiber='#bec8bf',r=min(.49,h*.041);
    tube(m,[[...add(p,0,0,-.24),r*1.52,'#827999'],[...add(p,0,0,h*.16),r],
      [...xyz(p,a,-.21,h*.45),r*.71],[...xyz(p,a,h*.035,h*.81),r*.6],
      [...add(top,0,0,-.47),r*1.35],[...top,r*1.41]],fiber,M.flat,12,.117);
    const n=28,ring=(i,t,d)=>{
      const b=i*TAU/n,R=t*span*(.97+.066*sin(b*5+sd)+.05*cos(3*b));
      return xyz(top,b,R,d*span+R*(angle*cos(a+b)+.19*sin(4*b+a)));
    };
    const profile=flared?[[.07,-.54],[.53,-.17],[.93,.23],[1,.34],[.96,.47],[.63,.39],[.31,.2],[.012,.09]]:
      [[.07,-.55],[.53,-.29],[.93,-.21],[1,.01],[.9,.42],[.69,.79],[.38,1.17],[.012,1.23]];
    let prev;
    for(let k=0;k<profile.length;k++){
      const [t,z]=profile[k],band=[];
      for(let i=0;i<n;i++){
        const b=i*TAU/n,P=ring(i,t,z),color=k<=2?mix(fiber,pale,i%2?.67:.36):
          k===3?pale:k===4?mix(cap,pale,.48):tone(cap,1.36-k*.056);
        band.push({p:P,n:norm(cos(b),sin(b),k<3?-1.7:k===3?.06:k===4?.78:3),c:color});
        if(k===2&&i%2===1){
          const P0=ring(i,.12,-.57),q=ring(i,.6,flared?-.21:-.36);
          m.tri(P0,P,q,pale,M.glow);
          if(i%4===1){
            const tip=add(P,0,0,-.32-H(sd,i+12)*.73);
            m.stem(P,tip,.023,.014,cap,M.flat,3);
            turn(m,tip,[[.021,-.139],[.064,-.011],[.027,.18]],pale,M.glow,5);
          }
        }
      }
      if(prev)strip(m,prev,band,k===3?M.glow:M.flat);
      prev=band;
    }
    for(let j=0;j<10;j++){
      const k=4+j%3,i=j*2.7+sd;
      const q=ring(i,...profile[k]);
      const d=.065+H(sd,j+7)*.1;
      turn(m,q,[[d*.8,-.09],[d,.06],[d*.6,.12]],j%2?'#ffe3b4':pale,M.flat,6);
    }
  }
  // 同一处树根保留编号，树高和横展分别计算，入口视平线与主路上方留出净空。
  function tree(m,id,sp,p,height,clearance,sd,o,floor){
    const roll=H(sd,193+id.length);
    const entry=p[1]>34&&p[0]>14&&p[0]<33;
    const tall=sp==='jungle'||id==='forest',low=id==='meadow'||id==='savanna';
    const hero=roll>.78&&p[1]<33;
    const scale=(tall?1.24:low?.9:1)*(hero?1.36:1);
    const h=min(34,max(entry?17:10,(height+4.52)*scale*(.9+roll*.27)));
    const span=min(h*(sp==='acacia'?.29:sp==='pine'?.163:sp==='palm'?.25:.196),max(1.32,clearance*.8));
    if(sp==='pine')fir(m,p,h*1.11,span,sd,o,floor);
    else if(sp==='palm')palm(m,p,h,span,sd,floor,id);
    else if(sp==='cactus')cactus(m,p,height*.42,sd);
    else if(sp==='shroom')mushroom(m,p,h*(entry?.8:hero?.93:.52+.21*H(sd,5)),span*(entry?.81:1),sd);
    else bough(m,p,sp,h,span,sd,o,floor,id);
  }
  // 岩块按岩性设置剥落断面。底端向土中延长，裂隙和浅色界层沿同一组断裂线走。
  const formations={
    chips:[[-.48,.8],[.14,1],[.8,.68],[1,.33]],
    slab:[[-.47,.93],[.13,1],[.74,.89],[.92,.72],[1,.38]],
    quartz:[[-.22,.71],[.08,1],[.71,.78],[.79,.75],[1,.055]],
    glacier:[[-.7,.93],[.12,1],[.58,.93],[.63,.84],[.89,.84],[.98,.82],[1,.62]],
    needles:[[-.52,.83],[.13,1],[.5,.67],[.76,.42],[.94,.18],[1,.044]],
    strata:[[-.48,.92],[.11,1],[.22,.91],[.3,.73],[.56,.66],[.61,.75],[.74,.82],[.83,.78],[.96,.72],[1,.49]]
  };
  function stone(m,p,r,h,seed,colors,form='slab',mt=M.rock,aspect=.76){
    const profile=formations[form],n=form==='quartz'?6:form==='chips'?5:9;
    const top=profile.length-1,lean=r*(H(seed,35)-.53)*.69;
    const dir=seed*1.57,flat=form==='slab'||form==='chips';
    const outline=Array.from({length:n},(_,j)=>{
      const a=j*TAU/n+H(seed,j+54)*.25,s=r*(.82+.3*H(seed,j));
      return [s*cos(a),s*sin(a)*aspect,(H(seed,j+11)-.5)*(flat?.32:.19)];
    });
    let prev;
    for(let i=0;i<profile.length;i++){
      const [t,d]=profile[i],row=[],col=colors[min(colors.length-1,Math.floor((i+.2)*colors.length/profile.length))];
      for(let j=0;j<n;j++){
        const [x,y,dz]=outline[j],f=d*(.91+.14*H(seed+j,i));
        row.push(xyz(p,dir,x*f+lean*t,h*(t+dz*(.35+.77*d)),y*f));
      }
      if(i)for(let j=0;j<n;j++){
        const k=(j+1)%n,c=tone(col,.88+.215*H(seed+j,27));
        m.quad(prev[j],prev[k],row[k],row[j],c,mt);
      }
      if(i===top)for(let j=0;j<n;j++){
        const q=xyz(p,dir,lean,h*1.014);
        m.tri(q,row[j],row[(j+1)%n],tone(colors[colors.length-1],.96+H(seed,j+8)*.08),
          form==='glacier'?M.snow:mt);
      }
      prev=row;
    }
  }
  const strata={
    forest:['#66635a','#988c73','#8b9e5a'],jungle:['#384e4a','#65735e','#699441'],
    meadow:['#948370','#bba17a','#c5b789'],savanna:['#894737','#ae6745','#d79259','#cc7041','#f1b677'],
    desert:['#8c4231','#ae593c','#d87e46','#b45732','#e49b58','#f0bb75'],
    lake:['#626960','#809580','#a0b28c'],beach:['#78665b','#ad9377','#e4c497'],
    sea:['#345971','#6d969b','#dec399'],mountain:['#5b6873','#897f74','#acaaa0'],
    snow:['#526688','#82aac6','#dcecf4'],antarctic:['#336b9d','#629fc6','#95d3ec','#5b96bf','#add9eb','#d6e9f5','#f5fcff'],
    cave:['#30394c','#505262','#645968','#4e6174','#659295'],
    academy:['#685467','#a18180','#beb198'],undergrove:['#343652','#4b485f','#714b70','#608681']
  };
  // 贴合已剖分的地面，在石片之间露出土缝。小碎石只保留顶面和断面。
  function cobble(m,p,a,w,d,c,sd,floor,mat=M.rock,n=6){
    const ring=[],edges=[],h=min(.11,w*.24)+.018;
    for(let i=0;i<n;i++){
      const b=i*TAU/n+.23*H(sd,i),k=.84+.2*H(sd+1,i);
      const x=k*w*cos(b),y=k*d*sin(b),q=xyz(p,a,x,0,y),z=floor(q[0],q[1]);
      q[2]=z+h*.71;
      ring.push(q);edges.push(xyz(p,a,x*1.1,z-p[2]-.025,y*1.1));
    }
    const edge=tone(c,.71);
    for(let i=0;i<n;i++){
      const j=(i+1)%n;
      m.tri(add(p,0,0,h),ring[i],ring[j],c,mat);
      m.quad(ring[i],edges[i],edges[j],ring[j],edge,mat);
    }
  }
  function crystal(m,p,s,sd,id){
    const frost=id==='snow'||id==='antarctic',amethyst=id==='undergrove'||id==='academy';
    const colors=frost?['#cee5f2','#8ec5df','#e3f9ff']:amethyst?['#4a375d','#9878c2','#66adbb','#d3c5f3']:
      H(sd,7)>.79?['#785558','#e0934f','#ffbb64','#ffe9a5']:['#36487b','#41859e','#50bfca','#b7fcda'];
    for(let i=0;i<5;i++){
      const a=sd+i*2.4,b=xyz(p,a,s*.41*i/5,-.18*s),r=s*(.084+H(sd,i)*.16),h=s*(.76+1.24*H(sd,i+42));
      const rim=xyz(b,a,.25*s,h*.76),tip=xyz(rim,a,r*.65,h*.29);
      const point=(q,j,t)=>xyz(q,j*TAU/6+a,r*t);
      for(let j=0;j<6;j++){
        const k=j+1,c=colors[(j%2)+1],A=point(b,j,1),B=point(b,k,1),C=point(rim,k,.77),D=point(rim,j,.77);
        const n=norm(cos(a+(j+.5)*TAU/6),sin(a+(j+.5)*TAU/6),.17);
        m.triN(A,B,C,n,n,n,colors[0],colors[0],c,M.pice);
        m.triN(A,C,D,n,n,n,colors[0],c,c,M.pice);
        m.tri(D,C,tip,colors[colors.length-1],j%3||frost?M.pice:M.glow);
      }
    }
  }
  function grasses(m,p,s,seed,c,grain=false){
    const w=m.sway,N=[0,.36,.93],tip=mix(c,'#ffe69b',.43),shade=tone(c,.69);
    m.sway=.29;
    const lean=H(seed,1)*1.11;
    for(let i=0;i<7;i++){
      const a=seed+i*2.4,r=s*(.04+.25*H(seed,i)),len=s*(.6+.56*H(i,seed));
      const b=xyz(p,a,r*.54,-s*.13),pivot=xyz(b,a,r*.43,len*.6);
      const top=xyz(xyz(b,a,r,len),lean,s*.23,s*.08);
      const left=xyz(b,a,0,0,-s*.048),right=xyz(b,a,0,0,s*.048);
      const D=xyz(pivot,a,0,0,s*.033),E=xyz(pivot,a,0,0,-s*.033);
      m.triN(left,right,D,N,N,N,shade,shade,c,M.grass);
      m.triN(left,D,E,N,N,N,shade,c,c,M.grass);
      m.triN(E,D,top,N,N,N,c,c,tip,M.grass);
      if(grain&&i<2){
        const high=xyz(top,lean,.07,s*.55);
        m.stem(top,high,.032,.017,'#b39854',M.grass,3);
        for(let j=0;j<5;j++)blade(m,mid(top,high,j/6),j*2.4+a,.087,s*.28,.038,.053,tip,M.grass);
      }
    }
    m.sway=w;
  }
  function fern(m,p,size,sd,wide=false){
    const w=m.sway;m.sway=.33;
    for(let j=0;j<6;j++){
      const a=sd+j*2.4,R=size*(.64+.42*H(sd,j)),color=wide?j%2?'#4d9b50':'#317852':j%2?'#669749':'#84ae58';
      let last=p;
      for(let i=1;i<=6;i++){
        const t=i/6,q=xyz(p,a,R*t,R*sin(t*2.5)*(wide?2.18:1.2));
        m.stem(last,q,.019,.016,tone(color,1.29),M.leaf,3);
        for(const sg of [-1,1]){
          const len=R*(.09+.28*sin(t*2.93))*(wide?1.2:.72);
          if(wide){
            const at=(point,b)=>xyz(point,a,len*.29,-len*.56,sg*len*b);
            m.quad(last,q,at(q,.66),at(last,.96),tone(color,.97+.09*H(sd+i,j)),M.leaf);
          }else blade(m,q,a+sg*.9,len,len*.41,.06*R,len*.28,color);
        }
        last=q;
      }
    }
    m.sway=w;
  }
  function leafBed(m,p,s,sd,id){
    const w=m.sway;m.sway=.27;
    const sea=id==='beach'||id==='sea',dry=id==='desert'||id==='savanna';
    for(let i=0;i<13;i++){
      const a=2.4*i+sd,r=s*(.43+H(sd,i)*.42),h=s*(.42+i*.117);
      const color=dry?i%2?'#7ca186':'#5c8d76':sea?i%2?'#74a471':'#558458':i%2?'#7eb759':'#4f8748';
      blade(m,p,a,r*(1-i*.029),h,s*(dry?.117:.172),s*(dry?.23:.58),color);
    }
    m.sway=w;
  }
  const flowers={
    meadow:['#ff9479','#fff7df','#eab346','#ca9ade'],jungle:['#d83d36','#ff9a38','#fbcc53','#f96576'],
    forest:['#fce5bf','#a583ce','#f5b349','#e86d57'],lake:['#9e8bdc','#afcbe2','#fff3c2','#f9bbbc'],
    mountain:['#6a8bd9','#d9b9ff','#fff6d9','#f3d375'],academy:['#c4abed','#ea9eb9','#ffe6ac','#b770ca']
  };
  function wildflower(m,p,s,sd,id){
    const w=m.sway;m.sway=.34;
    const colors=flowers[id]||flowers.forest,clr=colors[Math.floor(H(sd,116)*colors.length)];
    const q=xyz(p,sd,.12*s,s*.87);
    m.stem(p,q,.023,.014,'#517849',M.leaf,3);
    for(const sg of [-1,1])blade(m,mid(p,q,sg>0?.28:.49),sd+sg*1.48,.19*s,.36*s,.078*s,.12*s,'#79aa50');
    if(id==='jungle'||id==='academy'){
      for(let i=0;i<7;i++){
        const a=sd+i*2.4;
        blade(m,xyz(q,a,0,.107*s*i),a,(.18-.009*i)*s,s*.34,s*.1,s*.032,i%2?tone(clr,.88):clr,M.flat);
      }
      m.stem(q,add(q,0,0,.63*s),.038,.02,'#649244',M.leaf,3);
    }else blossom(m,q,.185*s,sd,clr,id==='meadow'?7:5);
    m.sway=w;
  }
  function toadstool(m,p,s,sd,glow=false){
    const a=TAU*H(sd,2),color=glow?(H(sd,4)>.55?'#80e3d4':'#ce9fe9'):H(sd,6)>.5?'#d46035':'#cc8743';
    const q=xyz(p,a,s*.08,s*.67);
    m.stem(p,q,s*.083,s*.045,'#f1dfbf',M.flat,5);
    const profile=[[.07*s,-s*.19],[s*.27,-s*.083],[s*.29,0,'#f4daba'],[s*.2,s*.23,color],[s*.05,s*.29,color]];
    turn(m,q,profile,'#d5bea8',glow?M.glow:M.flat,8);
  }
  function reeds(m,p,s,sd){
    const w=m.sway;m.sway=.32;
    for(let i=0;i<8;i++){
      const a=sd+i*2.4,h=s*(.63+.4*H(sd,i)),r=s*.19,base=xyz(p,a,r*.41,-.16);
      blade(m,base,a,r,h,r*.11,h*.21,i%2?'#619142':'#97ac53');
      if(i%3===0){
        const tip=xyz(base,a,r*.56,h*1.12);
        m.stem(base,tip,.021,.017,'#9aa355',M.leaf,3);
        turn(m,tip,[[.044,-.21],[.074,-.1],[.068,.37],[.04,.44]],'#9a5433',M.flat,5);
      }
    }
    m.sway=w;
  }
  function shell(m,p,s,sd){
    const a=sd*2.4,c=H(sd,1)>.45?'#f6b497':'#d8906e',origin=add(p,0,0,.02);
    for(let i=0;i<10;i++){
      const point=j=>xyz(origin,a+(j-5)*.188,s*(j%2?.92:1),s*(.12+.32*sin(j*.31)));
      const q=point(i),r=point(i+1);
      m.tri(origin,q,r,i%2?c:'#f8dfb4',M.flat);
      m.quad(q,r,add(r,0,0,-s*.48),add(q,0,0,-s*.48),c,M.flat);
    }
  }
  // 田园的灌丛和地被只替换形体，仍由原来的站位避让逻辑落点。
  function under(m,o,k,u,v,z,sd){
    const p=[u,v,z],s=.68+H(sd,122)*.48;
    if(k==='mush')return toadstool(m,p,s*.68,sd);
    if(k==='flower')return wildflower(m,p,s,sd,'meadow');
    if(k==='grass')return grasses(m,p,s*.73,sd,o.dry?'#bd9e50':'#75a052');
    if(k==='bush')return spray(m,add(p,0,0,.46),.67,.72,o.leaf[sd%o.leaf.length],sd,true,o.snowy);
    if(k==='fern'||k==='bigleaf')return fern(m,p,s,sd,k==='bigleaf');
    if(k==='reed')return reeds(m,p,s*2.2,sd);
    if(k==='rock')return stone(m,p,s*.83,s*.71,sd,strata.mountain);
    if(k==='glow')return toadstool(m,p,s*.65,sd,true);
  }
  // 循着与地图一致的折线划分路段。每段的中点坐标和朝向都按弧长计算。
  const pathTints={
    coffee:['#a46b49','#efc180'],forest:['#997045','#dbb47a'],jungle:['#845938','#ba9663'],meadow:['#9fa855','#d1bb78'],
    savanna:['#ba703d','#e7b36d'],desert:['#d89761','#edc481'],lake:['#918572','#e1b875'],
    beach:['#e2b780','#f3d899'],sea:['#edd29a','#f8e0b1'],mountain:['#947b6d','#cac19f'],
    cave:['#54474a','#9b7669'],snow:['#b0c7db','#d7e6ed'],antarctic:['#8bafc8','#d5ebee'],
    academy:['#998e88','#d9c6ac'],undergrove:['#384354','#658997']
  };
  function trail(m,id,o,F){
    const {floor,way}=F;
    const board=['lake','beach','jungle'].includes(id),sled=id==='snow'||id==='antarctic';
    const dry=id==='desert'||id==='savanna',moon=id==='academy',ore=id==='cave'||id==='undergrove';
    const stoneColors=moon?['#cec7be','#a6abbd','#dcc6a8']:ore?['#83758c','#81747a','#575463']:
      o.snowy?['#b1cadd','#b9cddd','#dae4ec']:id==='mountain'?['#a69b88','#908783','#b6b19a']:
      ['#b0a182','#c6a574','#99866e'];
    // 两侧边线在相邻路段的平分线上相接，弯道不再出现重叠的扇形踏板。
    const offsets=way.map(([x,y],j)=>{
      const prev=way[j-1],next=way[j+1];
      const a=prev?Math.atan2(y-prev[1],x-prev[0]):Math.atan2(next[1]-y,next[0]-x);
      const b=next?Math.atan2(next[1]-y,next[0]-x):a;
      const angle=Math.atan2(sin(a)+sin(b),cos(a)+cos(b)),k=1/max(.6,cos(angle-a));
      return [-sin(angle)*k,cos(angle)*k];
    });
    let count=0;
    for(let j=1;j<way.length;j++){
      const a=way[j-1],b=way[j],dx=b[0]-a[0],dy=b[1]-a[1],len=hypot(dx,dy);
      const ang=Math.atan2(dy,dx),n=Math.ceil(len/(board?.48:moon?.94:id==='coffee'?.591:.77)),step=len/n;
      for(let i=0;i<n;i++,count++){
        const sd=j*100+i+F.seed*1000,roll=H(sd,3);
        const l=(i+.5)*step,c=cos(ang),s=sin(ang);
        const at=(x,y,z=0)=>{
          const t=(l+x)/len,A=offsets[j-1],B=offsets[j];
          const X=a[0]+(x+l)*c+y*lerp(A[0],B[0],t),Y=a[1]+(x+l)*s+y*lerp(A[1],B[1],t);
          return [X,Y,floor(X,Y)+z];
        };
        // 木踏板随坡折转，湖区用整栈，沙滩是隔开的旧船板，雨林用竹条。
        if(id==='coffee'){
          // 红陶烧砖和茶青陶边隔行错缝。多个坡面接缝都使用同一组横向偏移。
          const brick=(left,right,col)=>{
            const points=[[-.933,left+.037],[-.783,left],[.783,left],[.933,left+.037],
              [.933,right-.037],[.783,right],[-.783,right],[-.933,right-.037]];
            const z=.069+.011*H(sd,left),mid=at(0,(left+right)/2,z);
            const tile=([x,y])=>at(x*step*.5,y,z);
            for(let k=0;k<8;k++){
              const a=tile(points[k]),b=tile(points[(k+1)%8]);
              m.tri(a,b,mid,col,M.rock);
              m.quad(a,b,add(b,0,0,-.109),add(a,0,0,-.109),tone(col,.71),M.rock);
            }
          };
          const tint=i=>mix('#b97655','#dda56a',H(sd,i)*.74);
          if(count%2){
            brick(-.712,-.021,tint(3));brick(.021,.712,tint(5));
          }else{
            brick(-.713,-.399,tint(6));brick(-.362,.362,tint(2));brick(.399,.713,tint(4));
          }
          for(const sg of [-1,1])brick(sg>0?.751:-.923,sg>0?.923:-.751,count%4<2?'#567c69':'#ae785b');
          if(count%6===0){
            for(const sg of [-1,1]){
              const q=(x,y)=>at(x*step*.451,y*.233,.103);
              m.quad(q(-.65,0),q(-.117,sg*.677),q(.653,sg*.943),q(.337,sg*.234),'#f2c385',M.flat);
            }
          }
        }else if(board&&(id==='lake'||(id==='beach'?i%2===0:j!==3&&roll>.2))){
          const wd=(id==='lake'?1.13:.86)+roll*.14,h=.11;
          const wood=id==='beach'?mix('#b88050','#f2d2a5',roll*.75):
            id==='lake'?mix('#80593e','#d39e63',roll):mix('#755c37','#c0a253',roll*.84);
          const length=step*.464,offset=(H(sd,52)-.5)*.014;
          const point=(u,v,z=h)=>at(u+offset*v,v,z);
          const a=point(-length,-wd),b=point(length,-wd),c=point(length,wd),d=point(-length,wd);
          m.quad(a,b,c,d,wood,M.plank);
          for(const [p,q] of [[a,b],[b,c],[c,d],[d,a]])m.quad(p,q,add(q,0,0,-.21),add(p,0,0,-.21),tone(wood,.63),M.plank);
          if(id==='jungle')for(const sg of [-1,1]){
            const u=sg*length*.46;
            m.stem(point(u,-wd),point(u,wd),.061,.061,wood,M.plank,6);
          }
          for(const side of [-1,1]){
            const p=point(0,wd*.78*side);
            if(id==='jungle'){
              for(const shift of [-.036,.036])m.stem(at(-length,wd*.78*side+shift,.24),at(length,wd*.78*side+shift,.24),.025,.025,'#5b4531',M.cloth,4);
            }else m.cyl(p[0],p[1],p[2]-.035,p[2]+.03,.041,.041,'#494c4d',M.metal,6);
          }
        }else if(sled){
          for(const sg of [-1,1]){
            const w=sg*(id==='antarctic'?.57:.67),k=step*.465;
            const start=at(-k,w-.057,.029),end=at(k,w-.057,.029);
            m.quad(start,end,at(k,w+.057,.029),at(-k,w+.057,.029),'#98b8ce',M.snow);
            if(id==='antarctic')for(let t=0;t<5;t++){
              const q=k*(t*.42-.89),v=t%2?.06:-.017;
              m.quad(at(q,w-.122,.054),at(q+.057,w-.122,.054),at(q+v+.057,w+.122,.054),at(q+v,w+.122,.054),'#cbdeea',M.snow);
            }
          }
          if(id==='snow'){
            const w=(i%2?.15:-.16)+.12*sin(count*.52);
            cobble(m,at(-.17,w),ang,.185,.108,'#93b6cb',sd,floor,M.snow,8);
            cobble(m,at(.095,w),ang,.09,.102,'#accadd',sd+12,floor,M.snow,6);
          }
        }else if(moon){
          const w=.87,k=min(.43,step*.476);
          const p=(x,y,z=.076)=>at(x*k,y*w,z);
          for(const sg of [-1,1]){
            const col=stoneColors[(count+(sg===1?1:0))%3];
            m.quad(p(-1,0),p(0,.59*sg),p(1,0),p(0,.94*sg),col,M.stone);
            m.tri(p(-1,.008),p(0,.59*sg),p(1,.008),tone(col,.95),M.stone);
            m.quad(p(-1,sg*.93),p(1,sg*.93),p(1,sg),p(-1,sg),'#c19e57',M.metal);
          }
          if(count%3===0){
            const q=at(0,0,.092);
            for(let l=0;l<8;l++){
              const a=ang+l*TAU/8;
              m.tri(q,xyz(q,a,l%2?.117:.265,.01),xyz(q,a+TAU/8,l%2?.265:.117,.01),'#d6ad60',M.metal);
            }
          }
        }else if(id==='sea'){
          if(i%2===0)shell(m,at(.12,roll*1.6-.8),.17+roll*.13,sd);
        }else if(!dry&&(roll>(id==='meadow'?.69:.15)||id==='mountain')){
          const scale=id==='mountain'?1.21:ore?.83:1;
          const side=(i%2?-1:1);
          cobble(m,at(0,side*.21),ang+(roll-.5)*.68,.43*scale,.55*scale,stoneColors[sd%3],sd,floor,ore?M.rock:M.stone,7);
          if(roll>.41)cobble(m,at(.17,-side*.53),ang,.28,.25,stoneColors[(sd+1)%3],sd+58,floor);
        }
        for(let q=0;q<(dry?7:3);q++){
          const dir=q%2?1:-1,y=dir*(.86+H(sd,q+40)*.59),u=H(sd,q+70)*.55-.26;
          const p=at(u,y),r=.037+H(sd,q+23)*.104;
          if(id==='sea'||id==='beach'){
            if(H(sd,q+7)>.56)shell(m,p,r*1.58,sd+q);
          }else if(id==='forest'||id==='meadow'){
            const col=o.snowy?'#d2e1e6':o.season==='autumn'?q%2?'#dc6844':'#f1ae3e':q%2?'#a48346':'#b2a851';
            blade(m,add(p,0,0,.026),sd+q,r*1.72,.018,r*.67,r*.27,col,M.flat);
          }else if(!sled)cobble(m,p,sd+q,r,r*.62,dry?mix(strata[id][1],strata[id][2],roll):stoneColors[(sd+q)%3],sd+q,floor,M.rock,5);
        }
      }
    }
  }
  function grove(m,id,o,F){
    const {floor,valid,trees,seed,dist,inside,wl}=F;
    const ice=o.snowy,dry=id==='savanna'||id==='desert',coast=id==='sea'||id==='beach';
    const cave=id==='cave',magic=id==='undergrove',forest=id==='forest'||id==='jungle',ore=cave||magic;
    const field=id==='meadow'||id==='savanna',dense=id==='jungle'||id==='forest'||id==='meadow';
    const shades=magic?['#448d90','#537f88','#82bdab']:dry?['#ae7338','#d4aa56','#e6c574']:
      o.season==='autumn'?['#a7954b','#b98249','#d89c49']:id==='jungle'?['#357743','#4f9850','#78a94e']:
      id==='mountain'?['#628456','#9cb362','#9bab6d']:['#568649','#80ab4b','#9bbd5e'];
    const colors=ice?strata.snow:strata[id];
    // 大群落之间留草地。沿动物常走的空地仅铺短草，脚底轮廓可读。
    const blocked=(x,y,pad=0)=>x>15.7-pad&&x<24.6+pad&&y>28.8-pad&&y<36.1+pad;
    for(let i=0;i<(dense?1480:1040);i++){
      const k=i+seed*911,x=2+44*H(k,1),y=2+44*H(k,2),d=dist(x,y);
      if(d<1.1||!inside(x,y,1)||hypot(x-F.landmark.u,y-F.landmark.v)<5.92)continue;
      if(F.lamps.some(([u,v])=>hypot(u-x,v-y)<.93))continue;
      const z=floor(x,y),P=[x,y,z];
      if(z<(wl??-99)+.17)continue;
      const noise=sin(.61*x+.18*y)*cos(.48*y+2)+.42*sin(.24*x-.83*y);
      const quiet=blocked(x,y),close=y>34&&d<6,roll=H(k,63);
      if(!quiet&&noise<-.44&&!close)continue;
      if(ice||ore||coast||id==='desert'||roll<.072){
        if(roll<.16&&!quiet){
          const r=(.06+.43*H(k,4))*(close?.57:1);
          stone(m,P,r,r*(.44+H(k,6)),k,colors,'chips',ice?M.snow:M.rock);
        }
        if(id==='cave'||magic||ice){
          if(!quiet&&roll>(ice?.991:.956)&&noise>0&&d>1.69)crystal(m,P,(ice?.27:.63)*(.54+.92*H(k,9)),k,id);
          if(magic&&noise>.09&&roll<.27)toadstool(m,P,.3+H(k,93)*.51,k,true);
          if(!magic)continue;
        }
        if(coast&&roll>.77){shell(m,P,.086+.14*H(k,9),k);continue;}
        if((id==='desert'||coast)&&roll>.27)continue;
      }
      const s=(quiet?.25:.52+H(k,71)*.6)*(close?1.08:1)*(field?1.17:.92);
      const color=shades[k%3];
      grasses(m,P,s,k,color,(field||coast)&&!quiet&&H(k,51)>.53);
      if(quiet||ice||roll<.59)continue;
      if(id==='jungle'&&roll>(y>26?.953:.986))fern(m,P,s*1.17,k,roll>.974);
      if(!dry&&!coast&&!ore&&roll>(field?.71:.926))wildflower(m,P,s*1.31,k,id);
    }
    // 靠近地面的花和草按株距生长。灯根、近景转角、院角用细节过渡到空地。
    for(const [j,[x,y,s]] of [
      [20.1,39.23,.71],[21.4,40.57,1.09],[21.9,41.7,.62],[26.78,38.36,1.18],
      [27.41,40.2,.88],[29.87,38.85,1.3],[15.43,31,1.13],[14.2,34.4,1.5],
      [34.92,33.71,.78],[35.72,31.4,1.2],[12.62,23.02,1.48],[12,16,1.6],
      [24,24,.9],[36.1,20.61,1.04],[21,12.4,.81],[38.26,15.34,1.19],
      [17.43,25.71,.85],[42.2,29.2,1.2],[18.64,37.46,.84]
    ].entries()){
      const seq=seed*43+j,turn=H(seq,51)*TAU;
      for(let i=0;i<(ice||cave?4:10);i++){
        const sd=seq*13+i,a=turn+2.4*i,d=s*(.15+.92*H(sd,42));
        const X=x+cos(a)*d,Y=y+sin(a)*d,Z=floor(X,Y);
        if(blocked(X,Y,.25)||dist(X,Y)<1.23||!inside(X,Y,.97)||Z<(wl??-99)+.14)continue;
        if(hypot(X-F.landmark.u,Y-F.landmark.v)<4.9||F.lamps.some(([u,v])=>hypot(u-X,v-Y)<.96))continue;
        const P=[X,Y,Z],size=s*(.52+H(sd,2)*.6);
        if(ice||cave||magic){
          if((i===0||i===2)&&!ice)crystal(m,P,size*(ice?.58:1),sd,id);
          else if(magic)toadstool(m,P,size*1.12,sd,true);
          else stone(m,P,size*.43,size*.75,sd,colors,'slab',ice?M.snow:M.rock);
        }else if(coast||dry){
          if(i===1||i===4)leafBed(m,P,size,sd,id);
          else if(coast&&i%2)shell(m,P,.41*size,sd);
          else grasses(m,P,size,sd,shades[sd%3],true);
        }else if(i<2&&forest)fern(m,P,size,sd,id==='jungle'&&i===0);
        else if(i<6)wildflower(m,P,size*1.68,seq*17+i%2,id);
        else grasses(m,P,size,sd,shades[sd%3],field);
      }
    }
    // 朽木上的菌落和林下草丛。树根物件继续沿用对应的拾取号。
    for(const [index,[x,y,sp]] of trees.entries()){
      if(ice||sp==='cactus')continue;
      const near=y>28;
      const sd=seed*91+index;
      m.pk(F.treePK+index);
      for(let j=0;j<(near?7:3);j++){
        const a=(j*2.4)+sd,r=.66+H(sd,j)*1.31,u=x+cos(a)*r,v=y+sin(a)*r;
        if(!valid(u,v,.16))continue;
        const p=[u,v,floor(u,v)],s=.56+.56*H(sd,j+51);
        if(j===0&&near&&(forest||id==='lake'))fern(m,p,s,sd);
        else if(j%3===1&&(forest||magic))toadstool(m,p,s*.85,sd+j,magic);
        else if((coast||dry)&&j===0)leafBed(m,p,s,sd,id);
        else grasses(m,p,s,sd+j,shades[j%3]);
      }
      m.pk(0);
    }
  }
  // 群峰只从可见陆缘向上长，不在背景前另摆一圈树。用厚断面保留洞口与贯穿的游路。
  function vault(m,F,id,x,y,width,height,angle,radius,sd){
    const P=[x,y,F.floor(x,y)],colors=strata[id],ice=id==='antarctic',cave=id==='cave';
    const n=18,rear=ice?.94:cave?1.37:.77;
    let prev;
    for(let i=0;i<=n;i++){
      const t=i*Math.PI/n,r=radius*(.73+.54*H(sd,i)),q=xyz(P,angle,width*cos(t),height*sin(t)-.66,.32*sin(t*3.75));
      const normal=hypot(height*cos(t)/K,width*sin(t));
      const along=height*cos(t)/(K*normal),up=width*sin(t)/normal;
      const ring=[];
      for(let j=0;j<12;j++){
        const a=j*TAU/12,scale=r*(.89+.26*H(sd+i,j));
        ring.push(xyz(q,angle,along*scale*cos(a),K*scale*up*cos(a),rear*scale*sin(a)));
      }
      if(prev)for(let j=0;j<12;j++){
        const k=(j+1)%12,c=colors[cos(j*TAU/12)>.52?colors.length-1:cos(j*TAU/12)<-.43?1:2];
        m.quad(prev[j],prev[k],ring[k],ring[j],tone(c,.9+.16*H(sd+i,j)),ice?M.pice:M.rock);
      }
      if(cave&&i>3&&i<15){
        const q=ring[5],r=.18+H(sd,i)*.39;
        tube(m,[[...add(q,0,0,.33),r],[...add(q,.07,.04,-1.6),r*.61],
          [...add(q,.08,.17,-1.9-H(i,59)*2),.016]],i%2?'#586375':'#527b7e',M.rock,6,.055);
        if(i%3===0)crystal(m,ring[3],.72,sd+i,id);
      }
      if(ice)for(let j=0;j<2;j++){
        const q=ring[2+j],end=add(q,0,0,-.77-H(sd+i,j)*2.8);
        m.stem(q,end,.19,.017,'#b7e0f1',M.pice,6);
      }
      prev=ring;
    }
  }
  const ridges={
    // x、y、半径、相对地表高度、岩性、次峰数
    forest:[[11,12,2.31,7,'slab',4],[23.1,15.4,2.86,5,'slab',5],[38.4,15.6,3,7,'slab',5],[7.1,30,2.04,4,'slab',3]],
    jungle:[[18.8,15.9,2.76,16,'strata',6],[23.7,14.2,1.8,10,'strata',4],[36.4,17.4,2.12,12,'strata',4],[8.2,29.2,1.9,4,'slab',3]],
    meadow:[[10.1,16.1,1.94,2.6,'slab',3],[16.4,26.2,1.42,2.7,'chips',3],[32.8,8.1,1.39,3.18,'slab',4]],
    savanna:[[9.9,25.4,3.72,9.53,'slab',6],[18.7,10.8,3.23,6.24,'slab',4],[34.4,15.24,3.69,11.29,'strata',5]],
    desert:[[9.25,12.4,2.37,11.47,'strata',5],[24.1,12.2,2.22,16.7,'strata',5],[36.2,15.2,2.49,13.8,'strata',6],[11,28,1.31,3.4,'slab',3]],
    lake:[[35.98,15.4,2.07,4.88,'slab',4],[9.26,26.34,1.47,3.16,'slab',4],[23.62,11.87,1.84,3.36,'slab',3]],
    beach:[[8.42,12.74,2.56,6.26,'strata',5],[33.79,8.85,3.1,8.4,'strata',5],[37.59,13.33,1.7,5.3,'slab',4]],
    sea:[[18.1,8.72,2.23,16.43,'strata',4],[22.75,5.66,1.49,12.26,'strata',3],[37.66,17.92,2.54,10.5,'strata',4]],
    mountain:[[10.42,12.69,3.28,19.39,'needles',7],[19.09,16.7,2.56,17.31,'needles',5],[24.23,12.85,1.71,11.19,'needles',5],[37.47,16.12,2.44,12.73,'needles',4]],
    cave:[[6.1,21.4,3.3,21.7,'needles',7],[12.2,12.3,2.3,15.5,'needles',5],[20.61,21.24,2.47,8,'slab',5],[35.44,14.75,3.4,17.4,'needles',7],[41.2,25.1,2.7,22.48,'needles',6]],
    snow:[[11.74,12.62,2.72,11.23,'needles',6],[20.75,17.5,2.18,6.8,'slab',4],[35.89,15.19,2.4,5,'glacier',4]],
    antarctic:[[8.92,16.52,3.38,18.71,'glacier',6],[18.35,11.93,2.62,9.46,'glacier',4],[29.8,6.74,4.27,12,'glacier',5],[38.91,14.5,4.42,21.22,'glacier',6],[12.24,28.2,1.83,4.1,'glacier',3]],
    academy:[[9.86,15.42,2.28,3.25,'slab',4],[36.61,13.42,2.62,5.37,'slab',5]],
    undergrove:[[10.51,13.32,2.1,12,'needles',4],[23.78,13.61,2.55,14,'needles',5],[37.38,17.62,2.81,21,'needles',6]]
  };
  function geology(m,id,o,F){
    const {floor,trees,seed,inside}=F;
    const ice=id==='antarctic'||id==='snow',frost=id==='mountain'||ice,woods=id==='forest'||id==='jungle',cave=id==='cave'||id==='undergrove';
    for(const [i,[x,y,r,h,type,num]] of ridges[id].entries()){
      const sd=i*41+seed*113;
      for(let j=0;j<num;j++){
        const a=sd+j*2.4,d=j?r*(.54+.88*H(sd,j)):0,u=x+cos(a)*d,v=y+sin(a)*d,z=floor(u,v);
        let size=j?r*(.31+.39*H(sd,15+j)):r;
        const height=j?h*(.24+.56*H(sd,j+23)):h;
        if(!inside(u,v,size*.7))continue;
        for(const [a,b] of trees)size=min(size,hypot(a-u,b-v)*.89-.34);
        if(size<.39||size<height*.049)continue;
        const colors=strata[id].slice(),top=z+height;
        if(frost&&top>10)colors.push('#d5e3ea','#e9edf1');
        stone(m,[u,v,z],size,height,sd+j,colors,type,ice?M.pice:M.rock,j?.79:.97);
        if(woods&&j%2===0){
          for(let k=0;k<3;k++){
            const q=xyz([u,v,top],k*2.4+sd,size*.17,-.14*height);
            spray(m,q,size*.31,.65,'#749747',k+sd,true,o.snowy);
          }
        }
        if(cave&&j%2===0){
          // 尖峰的中心会随风化倾斜，矿晶从有厚度的山脚出露。
          const foot=xyz([u,v,z],.86,size*.93);
          foot[2]=floor(foot[0],foot[1])-.09;
          crystal(m,foot,.91,sd+j,id);
        }
      }
    }
    if(id==='cave'){
      vault(m,F,id,13.4,21.8,6.76,18,.03,2.04,49);
      vault(m,F,id,29,12.6,6.46,21,.1,2.38,81);
      for(let j=0;j<14;j++){
        const a=3.33+j*.181,x=24+cos(a)*19,y=24+sin(a)*19;
        stone(m,[x,y,floor(x,y)],1+H(j,7)*1.72,6+H(j,8)*11,j+947,strata.cave,'needles');
      }
    }else if(id==='antarctic'){
      vault(m,F,id,13.19,15.2,4.93,14.2,.14,1.62,79);
    }else if(id==='desert'){
      vault(m,F,id,30.65,15.3,5.52,12.6,-.29,1.48,83);
    }else if(id==='undergrove'){
      // 地底菌林间几根天然板根从同一处出土；垂下的菌索点亮根底。
      const trunk=[8,30,floor(8,30)],target=[22,17,floor(22,17)],p=add(mid(trunk,target),-3,1.5,33);
      for(let j=0;j<4;j++){
        const A=add(trunk,j*.71,j*.29,-.41),C=add(target,j*.52,-.52*j,-.37);
        arc(m,A,add(p,j*.62,-j,1.2*j),C,1.14-j*.18,.4,'#5b445d',M.bark,8,14);
      }
      for(let j=0;j<9;j++){
        const t=.19+j*.073,Q=mid(mid(trunk,p,t),mid(p,target,t),t);
        const d=H(j,51)*4.3+1.3;
        for(let k=0;k<4;k++){
          const a=add(Q,.14*sin(k),0,-d*k*.25),b=add(Q,.14*sin(k+1),0,-d*(k+1)*.25);
          m.stem(a,b,.036,.026,'#5c7582',M.leaf,4);
          blade(m,b,k*2.4+j,.22,-.46,.12,.14,'#70d5d5',k%2?M.glow:M.leaf);
        }
      }
    }
  }
  function shore(m,id,o,F){
    const {floor,wl,inside,seed}=F;
    if(wl==null||o.snowy)return;
    const lake=id==='lake',wet=lake||id==='desert'||id==='jungle';
    const cx=lake?22:id==='desert'?15:24,cy=lake?22:id==='desert'?18:24;
    const w=m.sway;
    for(let i=0;i<148;i++){
      const sd=seed*193+i,a=sd*2.4;
      let x,y;
      if(lake||id==='desert'){
        const r=(lake?5.1:3.1)+H(i,3)*(lake?3:1.8);
        x=cx+r*cos(a);y=cy+r*sin(a);
      }else if(id==='jungle'){
        x=4+40*H(sd,72);y=24+4*sin(x*.25)+(H(i,6)-.5)*3.9;
      }else{
        x=5+39*H(sd,41);y=4+38*H(sd,64);
      }
      if(!inside(x,y,1.34)||F.dist(x,y)<2.3||hypot(x-F.landmark.u,y-F.landmark.v)<6.6||x>15.9&&x<19.3&&y>24.37)continue;
      const z=floor(x,y),depth=wl-z;
      if(wet&&depth>-.31&&depth<.66){
        if(i%2===0)reeds(m,[x,y,z],1.77+H(sd,3)*1.1,sd);
        else fern(m,[x,y,z],.68,sd);
      }else if(lake&&depth>.76&&depth<2.75&&i%3){
        // 睡莲叶的楔形缺口朝岸，贴在水面上方。花梗随水深下接淤泥。
        const center=[x,y,wl+.073],r=.26+H(sd,20)*.41;
        m.sway=.083;
        for(let j=0;j<14;j++){
          const p=k=>xyz(center,a+k*.41,r,.047+.066*cos(k*3));
          m.tri(center,p(j),p(j+1),j%2?'#89b254':'#77a858',M.leaf);
        }
        if(i%4===0){
          m.stem([x,y,z],center,.021,.016,'#5a8948',M.leaf,3);
          for(let j=0;j<3;j++)blossom(m,add(center,0,0,.079*j),.34-.083*j,j*1.63,j===0?'#ea829d':'#fff0e3',7);
        }
        m.sway=w;
      }else if(!wet&&depth>-.61&&depth<.02){
        shell(m,[x,y,z],.31,sd);
        const P=[x+.42,y,floor(x+.42,y)+.037];
        for(let j=0;j<5;j++)blade(m,P,a+j*TAU/5,.34,.05,.094,.063,'#eb804f',M.flat);
      }
    }
  }
  function ground(m,id,o,F){
    trail(m,id,o,F);grove(m,id,o,F);geology(m,id,o,F);shore(m,id,o,F);
  }
  // 工作场地的形体和光落在同一组局部坐标。半宽为负时用圆形室内光。
  // [半宽，半深，净高，透光系数，灯 x，灯 y，灯高]
  const roomSpec={
    forest:[3.48,2.9,11.5,1,0,-1.21,9.65],
    jungle:[3.58,3,12,.57,0,-1.21,10.67],
    meadow:[3.8,3.2,10,.26,-1.73,-2,10.04],
    savanna:[-4.2,4.2,12,.44,0,-.85,10.2],
    desert:[4.5,3.08,11,.55,0,-.61,9.86],
    lake:[4.75,2.72,11,.51,0,-1.32,9.68],
    beach:[4.73,2.65,11,.32,-.6,-1.36,9.28],
    sea:[4.25,3,10,.24,-1.91,-1.32,8.94],
    mountain:[3.35,2.8,11.2,1,0,-1.21,9.65],
    cave:[4.6,3.7,11,.66,1.429,-1.24,10.258],
    snow:[-3.35,3.35,14,1,0,-1.21,9.65],
    antarctic:[3.8,2.94,11.64,1,0,-1.21,9.65],
    academy:[-3.35,3.35,14,1,0,-1.21,9.65],
    undergrove:[4.6,3,12,.57,0,-1.13,9.77]
  };
  function room(id,x,y,z){
    const [w,d,h,cover,u,v,high]=roomSpec[id];
    return {a:[x,y,1,0],b:[w,d,z,z+h],height:z+high,cover,bulb:[x+u,y+v,z+high]};
  }
  const walnut='#6e3927',oak='#995733',honey='#c48a4b',brass='#dfa853',ivory='#fbe6b9',
    bronze='#845135',iron='#45414a',copper='#bc6c3b',teal='#326969',chestnut='#793a29';
  function beam(m,a,b,r,col=walnut,mat=M.plank,R=r,n=7){
    m.stem(a,b,r,R,col,mat,n);
  }
  function hoop(m,p,r,width,c,mat=M.metal,axis='y',n=24,begin=0,end=TAU){
    const at=(a,d)=>{
      const x=cos(a)*d,s=sin(a)*d;
      return axis==='y'?add(p,x,0,s*K):axis==='x'?add(p,0,x,s*K):add(p,x,s,0);
    };
    for(let i=0;i<n;i++){
      const a=lerp(begin,end,i/n),b=lerp(begin,end,(i+1)/n);
      m.quad(at(a,r-width),at(b,r-width),at(b,r+width),at(a,r+width),c,mat);
    }
  }
  function star(m,p,n,r,c=brass,mat=M.metal,a0=0){
    for(let i=0;i<n;i++){
      const q=(offset,len)=>{const a=TAU*(i+offset)/n+a0;return add(p,cos(a)*len,0,sin(a)*len*K);};
      const tip=q(0,r);
      m.tri(p,tip,q(.5,r*.35),c,mat);m.tri(p,q(-.5,r*.35),tip,tone(c,.76),mat);
    }
  }
  // 用薄片曲面织布、铺板，垂边和封边共用采样点。
  function panel(m,at,along,across,color,mat=M.cloth){
    for(let i=0;i<along;i++)for(let j=0;j<across;j++){
      const u=i/along,v=j/across,s=(i+1)/along,t=(j+1)/across;
      m.quad(at(u,v),at(s,v),at(s,t),at(u,t),typeof color==='function'?color(i,j):color,mat);
    }
  }
  function pendant(m,q,ceiling,finish=bronze,glass='#ffdc87',size=1){
    const s=size,r=size*.273;
    if(ceiling>q[2]+1.01*s)beam(m,add(q,0,0,.78*s),[q[0],q[1],ceiling],.034*s,finish,M.metal);
    turn(m,q,[[.06*s,-.97*s],[r*.86,-.61*s],[r*1.09,-.42*s],[r*1.09,-.32*s]],finish,M.metal,8);
    turn(m,q,[[r*.86,-.39*s],[r*1.04,.18*s],[r*.85,.46*s]],glass,M.glow,8);
    turn(m,q,[[r*1.33,.38*s],[r*1.54,.45*s,brass],[r*.87,.68*s],[r*.39,.85*s],[.06*s,.91*s]],finish,M.metal,8);
    for(let j=0;j<6;j++){
      const a=j*TAU/6;
      beam(m,xyz(q,a,r,-.39*s),xyz(q,a,r*1.16,.47*s),.022*s,finish,M.metal,.026*s,4);
    }
  }
  function hungLamp(m,id,ceiling,finish,glass){
    const [,,,,x,y,z]=roomSpec[id];
    pendant(m,[x,y,z],ceiling,finish,glass,1.17);
  }
  function paving(m,w,d,c,mat=M.plank,top=.16){
    const n=Math.ceil(d*3.27);
    for(let i=0;i<n;i++){
      const y=-d+i*2*d/n;
      m.box(-w,y,-.17,w,y+d*2/n-.011,top,tone(c,.94+.094*H(i,51)),mat);
    }
  }
  function brace(m,p,a,s,c=walnut){
    const corner=xyz(p,a,s,0);
    beam(m,add(p,0,0,-s*2.07),corner,.085,c);
    arc(m,add(p,0,0,-s*1.91),xyz(p,a,s*.31,-.32),corner,.051,.051,honey,M.plank,5,6);
  }
  function bench(m,x,y,w,d,h,c=oak,mat=M.plank){
    m.box(x-w,y-d,h-.28,x+w,y+d,h,c,mat);
    for(const side of [-1,1]){
      const u=x+side*(w-.21);
      for(const end of [-1,1]){
        const v=y+end*max(.11,d-.16);
        m.box(u-.081,v-.081,.015,u+.081,v+.081,h-.15,tone(c,.77),mat);
      }
      beam(m,[u,y-d+.1,1.06],[u,y+d-.1,1.06],.07,tone(c,.67),mat);
    }
  }
  function tub(m,p,r,h,sd,water=false){
    const n=18;
    const point=(i,d,z)=>xyz(p,i*TAU/n,r*d,z*h);
    for(let j=0;j<n;j++){
      const c=mix(oak,honey,H(sd,j)*.72);
      m.quad(point(j,.91,0),point(j+1,.91,0),point(j+1,1,1),point(j,1,1),c,M.plank);
      m.quad(point(j,1,1),point(j+1,1,1),point(j+1,.94,1),point(j,.94,1),tone(c,1.22),M.plank);
      if(water){
        m.quad(point(j,.94,1),point(j+1,.94,1),point(j+1,.9,.14),point(j,.9,.14),tone(c,.59),M.plank);
        m.tri(point(j,.94,.81),point(j+1,.94,.81),add(p,0,0,h*.81),'#78b9ba',M.water);
      }else m.tri(point(j,.94,.98),point(j+1,.94,.98),add(p,0,0,h*.98),honey,M.plank);
    }
    for(const t of [.15,.81])m.cyl(p[0],p[1],p[2]+t*h,p[2]+(t+.073)*h,r*(.936+.086*t),r*(.944+.086*t),iron,M.metal,n,false);
  }
  function textile(m,x,y,w,d,c,c2,base=.175){
    const q=(a,b,h=.017)=>[x+w*a,y+d*b,base+h];
    m.quad(q(-1,-1,0),q(1,-1,0),q(1,1,0),q(-1,1,0),c,M.cloth);
    for(const sg of [-1,1]){
      for(const a of [.78,.925]){
        m.quad(q(a*sg,-1),q((a+.035)*sg,-1),q((a+.035)*sg,1),q(a*sg,1),c2,M.cloth);
        m.quad(q(-1,a*sg),q(1,a*sg),q(1,(a+.035)*sg),q(-1,(a+.035)*sg),c2,M.cloth);
      }
      for(let j=0;j<17;j++){
        const t=j*.116-.921;
        m.tri(q(t-.038,sg),q(t+.045,sg),q(t,sg*1.075),j%2?c2:c,M.cloth);
      }
    }
    for(let j=-1;j<=1;j++)for(const s of [-1,1])for(const t of [-1,1]){
      const b=.458*j;
      m.tri(q(0,b),q(.5*s,b),q(0,b+.2*t),s*t>0?c2:ivory,M.cloth);
    }
  }
  // 盘的底足、内壁和翻边共用轮廓，开口可从侧视看到。样品从盘心向外逐渐降低。
  function saucer(m,p,r,h,body,edge=ivory,mat=M.flat){
    turn(m,p,[[r*.46,0],[r*.49,h*.17],[r*.73,h*.36],[r,h*.88],[r,h,edge],
      [r*.93,h,edge],[r*.79,h*.61],[r*.49,h*.36]],body,mat,16);
  }
  function seeds(m,p,r,h,c,sd,n=15){
    for(let i=0;i<n;i++){
      const d=Math.sqrt(i/n),q=xyz(p,i*2.401+sd,r*d,h*(1-d*.51)),s=r*(.143+H(sd,i)*.094);
      turn(m,q,[[s*.7,-1.86*s],[s,-.34*s],[s*.83,.86*s],[s*.41,s*1.37]],tone(c,.86+H(i,sd)*.3),M.flat,5);
    }
  }
  // 沿器身的锥度画三角纹、翻折海浪和折角花边，不把纹样穿入釉面。
  function glazeBand(m,p,r,R,h,n,c,c2,zig=false){
    const at=(i,t)=>xyz(p,i*TAU/n,lerp(r,R,t),t*h);
    for(let i=0;i<n;i++){
      if(zig){
        m.quad(at(i,0),at(i,.29),at(i+.5,1),at(i+.5,.71),c,M.flat);
        m.quad(at(i+.5,1),at(i+.5,.71),at(i+1,0),at(i+1,.29),c2,M.flat);
      }else{
        m.tri(at(i,0),at(i+.5,.92),at(i+1,0),c,M.flat);
        m.tri(at(i,1),at(i+.5,.29),at(i-.5,.29),c2,M.flat);
      }
    }
  }
  // 从瓶底沿外壁翻过唇沿，再切回内腔。左右耳根据瓶肩到颈部的距离调弯。
  function jar(m,p,r,h,glaze,edge,mode,ears=0){
    const neck=[.48,.24,.33,.66][mode],base=[.57,.41,.29,.72][mode],rise=[.35,.46,.53,.24][mode],
      shoulder=rise+.18,lip=neck+.085,dark=tone(glaze,.53);
    const ring=(q,t,c)=>[q*r,t*h,c];
    turn(m,p,[ring(base,0),ring(base,.038,edge),ring(base+.043,.076),ring(.86,rise*.61),
      ring(1,rise),ring(1,shoulder),ring(.89,shoulder+.086,edge),ring(neck,.831),
      ring(neck,.934),ring(lip,.949),ring(lip,1,edge),ring(neck-.023,1,edge),
      ring(neck-.052,.88,dark),ring(neck-.048,.726,dark)],glaze,M.flat,20);
    glazeBand(m,add(p,0,0,h*rise),r*1.018,r*1.018,h*.178,10,edge,tone(glaze,.67),mode%2);
    for(let i=0;i<ears;i++){
      const sd=i?-1:1,at=(x,t)=>add(p,sd*r*x,0,h*t);
      const path=[[neck-.01,.862,.105],[neck+.32,.92,.097],[1.01,.894,.097],[1.17,.79,.091],
        [1.14,.67,.09],[.955,shoulder,.113]].map(([x,t,w])=>[...at(x,t),w*r]);
      tube(m,path,glaze,M.flat,7);
    }
  }
  function reedMat(m,x,y,w,d,color,c2){
    for(let i=0;i<28;i++){
      const v=(i/14-1)*d+y;
      m.box(x-w,v,.164,x+w,v+d/14-.005,.213,tone(color,.87+.19*H(i,7)),M.plank);
    }
    for(const sg of [-1,1])for(const q of [.89,.96]){
      const u=x+sg*q*w;
      for(let i=0;i<14;i++){
        const v=(i/7-1)*d+y;
        m.quad([u-.018,v,.225],[u+.018,v,.225],[u+.018,v+d/9,.225],[u-.018,v+d/9,.225],i%2?c2:ivory,M.cloth);
      }
    }
  }
  // 木鱼风标。先放样背、腹、鳃，再收至分叉的尾柄。双面均有眼及胸鳍。
  function windsock(m,p,s,back,belly,trim){
    const at=(x,h,v=0)=>add(p,x*s,v*s,h*s*K);
    const profile=[[-1.58,0,-.058,.023],[-1.29,.236,-.28,.14],[-.91,.376,-.42,.238],
      [-.45,.48,-.45,.273],[.11,.415,-.395,.224],[.58,.288,-.23,.147],[1.06,.095,-.12,.079]];
    for(const side of [-1,1]){
      let prev;
      for(const [x,b,a,w] of profile){
        const section=[at(x,b),at(x,b*.68,side*w*.76),at(x,.03,side*w),at(x,a*.72,side*w*.73),at(x,a)];
        if(prev)for(let j=0;j<4;j++)m.quad(prev[j],section[j],section[j+1],prev[j+1],
          [tone(back,.79),back,mix(back,belly,.64),belly][j],M.plank);
        prev=section;
      }
      const center=at(1.06,-.019,side*.079);
      for(const t of [-1,1]){
        const outer=at(1.88,t*.512,side*.039),inner=at(1.57,.01,side*.083);
        m.quad(center,at(1.066,t*.096),outer,inner,back,M.plank);
        m.tri(center,at(1.86,t*.49,side*.05),at(1.644,t*.11,side*.081),trim,M.plank);
      }
      const eye=at(-1.073,.097,side*.212);
      m.disc(...eye,.104*s,'v',trim,M.metal,11);
      m.disc(...add(eye,0,side*.016*s,0),.068*s,'v',iron,M.flat,10);
      m.disc(...add(eye,-.018*s,side*.023*s,.053*s),.018*s,'v',ivory,M.glow,6);
      arc(m,at(-.81,.39,side*.084),at(-.46,.051,side*.52),at(-.83,-.392,side*.101),
        .022*s,.015*s,trim,M.metal,4,6);
      m.tri(at(-.58,-.131,side*.242),at(-.29,-.436,side*.341),at(.084,-.148,side*.226),back,M.plank);
    }
    for(let j=0;j<4;j++){
      const x=-.55+j*.186;
      m.tri(at(x,.398),at(x+.223,.713-.044*j),at(x+.29,.369),j%2?trim:back,M.plank);
    }
  }
  // 沿真实屋面插值雪线。融雪边缘收至薄层，越过檐口时才露出下方的厚度。
  function snowCap(m,point,depth,n=34,k=13){
    const sample=(i,j)=>{
      const u=i/n,v=j/k,p=point(u,v),d=depth(u,v);
      // 令临界采样避开零，防雪线恰掠过一个顶点时切出针尖面。
      const h=d>0?max(d,.003):min(d,-.003);
      return {p,h,q:add(p,0,0,.022+max(h,0))};
    };
    const split=(a,b)=>{
      const p=mid(a.p,b.p,a.h/(a.h-b.h));
      return {p,h:0,q:add(p,0,0,.022)};
    };
    const clip=(a,b,out,fascia)=>{
      const positive=a.h>0;
      if(positive)out.push(a.q);
      if(positive!==(b.h>0)){
        const seam=split(a,b);
        out.push(seam.q);
        if(positive)b=seam;else a=seam;
      }else if(!positive)return;
      if(fascia)m.quad(a.p,b.p,b.q,a.q,'#c8d9df',M.snow);
    };
    let row=Array.from({length:n+1},(_,i)=>sample(i,0));
    for(let j=0;j<k;j++){
      const next=Array.from({length:n+1},(_,i)=>sample(i,j+1));
      for(let i=0;i<n;i++){
        const a=row[i],b=row[i+1],c=next[i+1],d=next[i],face=[];
        clip(a,b,face,j===0);clip(b,c,face,i===n-1);
        clip(c,d,face,j===k-1);clip(d,a,face,i===0);
        const C=tone('#e5eef1',.982+.025*H(i,j));
        for(let t=2;t<face.length;t++)m.tri(face[0],face[t-1],face[t],C,M.snow);
      }
      row=next;
    }
  }
  // 咖啡园。工作站和常驻动物前方保留完整空地；浅色叶缘将坡地接进雾中的天际线。
  function highland(m,F){
    const {floor,inside,trees}=F;
    const ledges=['#48645c','#6d8374','#81a58e','#92b88e'];
    for(const [j,[x,y,r,h]] of [[12,9,2.7,9],[19.3,10,2,6],[26.8,6.4,2.69,8],[35.8,11,2.4,7],[7,18,2.27,4]].entries()){
      for(let i=0;i<4;i++){
        const u=x+sin(4.2*i)*r,v=y+cos(i*2.4)*r*.61;
        let s=r*(i?.58:1);
        for(const [a,b] of trees)s=min(s,hypot(u-a,v-b)*.77);
        if(s<1||!inside(u,v,s*.8))continue;
        const z=floor(u,v),height=h*(.45+.63*H(j,i));
        stone(m,[u,v,z],s,height,773+j*4+i,ledges,'strata');
      }
    }
    for(let i=0;i<205;i++){
      const u=4+40*H(i,913),v=3+14*H(i,914);
      if(!inside(u,v,1.33))continue;
      const s=.7+.75*H(i,915),p=[u,v,floor(u,v)];
      if(i%7===0)fern(m,p,s,i,true);
      else if(i%5===0)spray(m,add(p,0,0,.56*s),s,s*1.66,'#53935c',i,true);
      else grasses(m,p,s,i,'#79a060');
    }
    // 西侧留给园圃和工序。草地中间的动物散步区只留低矮、可穿行的地被。
    for(let i=0;i<686;i++){
      const x=18.61+H(i,919)*24.93,y=17.51+H(i,920)*26.89;
      if(x<21.9&&y<29.83||x<19.031||!inside(x,y,1.28)||hypot(x-F.landmark.u,y-F.landmark.v)<5.631)continue;
      const d=F.dist(x,y);
      if(d<1.176||F.lamps.some(([u,v])=>hypot(x-u,y-v)<.641))continue;
      const p=[x,y,floor(x,y)],near=x<25.14&&y<38.61;
      const roll=H(i,921),patch=sin(.892*x-.53*y)*cos(.336*x+.782*y);
      if(near){
        if(patch>.276)grasses(m,p,.193+.159*roll,765+i,'#83a95d');
      }else if(patch>.16||d<2.973){
        if(roll>.964&&d>1.777)fern(m,p,.589+.322*H(i,922),i,true);
        else if(roll>.857&&d>1.903)wildflower(m,p,.697+.231*H(i,923),938+i,'jungle');
        else grasses(m,p,.337+roll*.79,i,roll>.577?'#6c9a55':'#87a85b');
      }
    }
    trail(m,'coffee',{},F);
  }
  function copperLight(m,p){
    turn(m,p,[[.32,-.125],[.29,.36],[.173,.49],[.102,2.71],[.21,2.81,brass],[.165,3,teal],
      [.33,3.28,teal],[.33,3.36,brass],[.217,3.43]],walnut,M.metal,8);
    turn(m,p,[[.35,4.03],[.46,4.1,brass],[.506,4.22],[.37,4.39],[.28,4.43,brass],[.225,4.61],
      [.143,4.86],[.082,4.97,brass]],teal,M.metal,8);
    for(let i=0;i<6;i++){
      const a=i*TAU/6;
      beam(m,xyz(p,a,.29,3.31),xyz(p,a,.348,4.08),.023,teal,M.metal,.023,4);
    }
    for(const sg of [-1,1]){
      arc(m,add(p,.18*sg,0,2.96),add(p,.752*sg,0,3.13),add(p,.277*sg,0,3.89),.038,.041,brass,M.metal,4,7);
      blade(m,add(p,0,0,4.81),sg>0?0:Math.PI,.24,.41,.117,.12,'#739559',M.metal);
    }
  }
  // 窗洞按实际墙厚切开。横档、外翻百叶与托架各有独立断面。
  function sash(m,x,y,base,high,half,frame,flower=false,snow=false){
    m.box(x-half,y-.091,base,x+half,y-.07,high,'#97c9c1',M.glass);
    for(const k of [-1,0,1]){
      const u=x+k*half,r=k?.081:.036;
      m.box(u-r,y-.21,base-.096,u+r,y+.16,high+.094,frame,M.plank);
    }
    for(const t of [0,.56,1]){
      const h=lerp(base,high,t);
      m.box(x-half-.12,y-.23,h-.102,x+half+.12,y+.19,h+.105,frame,M.plank);
    }
    m.box(x-half-.21,y-.21,base-.28,x+half+.21,y+.3,base-.102,oak,M.plank);
    if(flower){
      const w=half+.23;
      m.box(x-w,y+.075,base-.98,x+w,y+.54,base-.3,oak,M.plank);
      for(const t of [.94,.46])m.box(x-w-.04,y+.05,base-t,x+w+.04,y+.56,base-t+.092,bronze,M.metal);
      for(const sg of [-1,1])beam(m,[x+sg*half,y,base-1.7],[x+sg*half,y+.41,base-.98],.069,walnut);
      if(snow)m.box(x-w,y+.13,base-.3,x+w,y+.53,base-.19,'#e2ecef',M.snow);
      for(let i=-2;i<=2;i++){
        const q=[x+i*w*.34,y+.36,base-.31];
        if(snow){
          for(let j=0;j<7;j++)blade(m,q,j*2.4,.227,.24+j*.086,.068,.16,j%2?'#39614d':'#648963');
          for(let j=0;j<3;j++)m.ball(...xyz(q,j*2.1,.086,.51),.057,.134,'#b94239',M.flat,3,5);
        }else wildflower(m,q,.76+H(i,x)*.31,99+i,'forest');
      }
    }
  }
  function chalet(m,w,d,eave,wall,frame,rock,snow=false){
    const mt=rock?M.stone:M.plaster;
    paving(m,w,d,'#c59368');
    m.box(-w,-d,-.13,w,-d+.19,eave,wall,mt);
    for(const sg of [-1,1]){
      const x=sg*(w-.11),outer=sg*(w+.03),cx=sg*(w+1.44)*.5;
      m.box(x-.11,-d,0,x+.11,d,eave,wall,mt);
      const left=sg===-1?-w:1.46,right=sg===-1?-1.46:w;
      m.box(left,d-.2,.07,right,d,3.74,wall,mt);
      m.box(left,d-.2,8.02,right,d,eave,wall,mt);
      const half=(w-1.46)*.5-.15;
      for(const u of [left+.078,right-.078])m.box(u-.078,d-.2,3.74,u+.078,d,8.02,frame,M.plank);
      sash(m,cx,d,3.74,8.02,half,frame,!rock,snow);
      m.box(left,d-.21,.04,right,d+.046,1.54,'#9d886e',M.stone);
      for(const v of [-d,d,0]){
        m.box(outer-.139,v-.116,0,outer+.139,v+.116,eave+.13,frame,M.plank);
      }
      for(const side of [-1,1]){
        const v=side*(d-.13);
        beam(m,[outer,v,6.7],[outer,v*.36,eave-.31],.116,frame);
      }
      for(const h of [1.27,8.35,eave-.44]){
        m.box(outer-.096,-d-.09,h,outer+.096,d+.09,h+.19,frame,M.plank);
        m.box(left,d+.009,h,right,d+.144,h+.19,frame,M.plank);
      }
      const post=sg*1.46;
      m.box(post-.12,d-.23,0,post+.12,d+.184,9.93,frame,M.plank);
      m.box(post-.177,d-.27,.11,post+.177,d+.23,1.15,'#a2917b',M.stone);
      for(const h of [1.16,8.55,9.27]){
        m.box(post-.139,d-.25,h,post+.139,d+.21,h+.168,honey,M.plank);
        m.disc(post,d+.219,h+.079,.025,'v',brass,M.metal,7);
      }
      brace(m,[post,d+.07,9.73],sg>0?Math.PI:0,.63,frame);
    }
    m.box(-1.46,d-.22,9.56,1.46,d,eave,wall,mt);
    m.box(-w-.2,d-.27,9.54,w+.2,d+.21,9.96,frame,M.plank);
    for(const v of [-d+.26,-1.21,d-.21])beam(m,[-w,v,eave-.25],[w,v,eave-.25],.123,frame);
  }
  // 高山脊和林地木屋的檩条方向不同。椽头、厚檐板与逐片起伏的瓦顶同坡。
  function pitched(m,w,d,eave,ridge,crest,tiles,wall,wood,snow){
    for(const sg of [-1,1]){
      const y=d*sg;
      m.tri([-w,y,eave],[w,y,eave],[crest,y,ridge],wall,M.plaster);
      for(let j=-3;j<=3;j++){
        const x=j*w*.27,edge=x<crest?-w:w;
        const end=lerp(ridge,eave,(x-crest)/(edge-crest));
        beam(m,[x,y+.083*sg,eave-.22],[x,y+.083*sg,end],.058,wood,M.plank,.068,6);
      }
      for(const side of [-1,1])beam(m,[side*w,y+.1*sg,eave],[crest,y+.1*sg,ridge],.137,wood);
    }
    for(const side of [-1,1]){
      const dx=side*w-crest,drop=ridge-eave;
      const pt=(t,y,raise=0)=>[crest+dx*t,y*(d+.69),ridge-drop*t+raise];
      panel(m,(u,v)=>pt(u*1.17,2*v-1,-.12),3,4,wood,M.plank);
      for(let j=0;j<9;j++){
        const y=j*.25-1;
        beam(m,pt(0,y,-.32),pt(1.21,y,-.32),.092,wood);
      }
      for(const sg of [-1,1]){
        const A=pt(0,sg,-.17),B=pt(1.21,sg,-.17);
        beam(m,A,B,.141,wood,M.plank,.142,8);
        beam(m,add(A,0,.095*sg,.12),add(B,0,.095*sg,.12),.061,honey);
        m.disc(B[0],B[1]+sg*.109,B[2],.079,'v',brass,M.metal,8);
      }
      for(let i=0;i<9;i++)for(let j=0;j<14;j++){
        const u=i/9*1.18,v=j/7-1,tip=(i+1)/9*1.18;
        const color=tiles[Math.floor(H(i,j+82)*tiles.length)],h=H(i,j+11)*.064+.055;
        const A=pt(u,v,.024),B=pt(u,v+.143,.024),C=pt(tip,v+.143,h),D=pt(tip,v,h);
        m.quad(A,B,C,D,color,M.tile);
        m.quad(C,D,add(D,0,0,-.146),add(C,0,0,-.146),tone(color,.62),M.tile);
      }
      if(snow)snowCap(m,(u,v)=>pt(v*1.182,2*u-1,.093),(u,v)=>
        .433*v+.203*sin(13*u+v*6)+.047*cos(u*42-v*7)+.111*sin(u*16-v*12)-.013,30,12);
    }
    beam(m,[crest,-d-.82,ridge],[crest,d+.82,ridge],.19,tiles[0],M.tile,.19,10);
  }
  function smokehouse(m,o){
    const w=3.46,d=2.83,eave=10.89,crest=-.54;
    chalet(m,w,d,eave,'#ebc492','#673522',false,o.snowy);
    pitched(m,w,d,eave,19.7,crest,['#326866','#385b61','#407775','#497572'],'#efc995',walnut,o.snowy);
    // 菱窗及松枝铜徽。半檐向前挑出，偏轴烟道与偏轴屋脊互相平衡。
    const P=[crest,d+.157,14.69];
    m.disc(...P,.857,'v','#3b504e',M.metal,28);
    hoop(m,add(P,0,.029,0),.853,.086,honey);
    hoop(m,add(P,0,.046,0),.724,.016,brass);
    for(let j=0;j<3;j++){
      const s=.47-.091*j,z=-.78+.48*j;
      m.tri(add(P,-s,.057,z),add(P,s,.057,z),add(P,0,.057,z+1.04),j%2?'#a2c371':'#efd078',M.flat);
    }
    for(const side of [-1,1]){
      const p=[side*1.45,d+.04,8.91];
      beam(m,p,add(p,0,.57,.11),.049,bronze,M.metal);
      pendant(m,add(p,0,.51,-1.22),p[2]+.1,bronze,'#ffe29c',.81);
      for(let j=0;j<8;j++){
        const u=side*(2.29+H(j,13)*1.15),e=side*w;
        const a=side*2+j*1.23,q=[u,d+.68,lerp(19.7,eave,(u-crest)/(e-crest))-.32];
        arc(m,q,add(q,.17,.21,-.47),add(q,.23,.04,-1.73),.026,.015,'#48714c',M.leaf,4,4);
        for(let i=0;i<4;i++)blade(m,add(q,.17,.09,-.39*i),a+1.86*i,.24,-.28,.146,.084,i%2?'#729641':'#598753');
      }
    }
    // 从右侧炉座一直砌到屋脊以上，叠木靠墙，木纹切口朝外。
    for(let i=0;i<11;i++){
      const dx=i%2?.07:0;
      m.box(2.28-dx,-2.16,i*1.77,3.39+dx,-.91,i*1.77+1.78,i%2?'#9e7254':'#b98b68',M.stone);
    }
    m.box(2.1,-2.32,19.45,3.58,-.79,19.91,'#7a604e',M.stone);
    for(const x of [2.34,3.22])beam(m,[x,-1.51,19.75],[x,-1.51,20.88],.09,bronze,M.metal);
    m.gable(2.09,-2.31,3.59,-.79,20.79,.96,'u','#386666',M.tile,.18);
    for(let j=0;j<3;j++)for(let i=0;i<4-j;i++){
      const x=3.85+i*.38+j*.197,z=.52+j*.78;
      beam(m,[x,.23,z],[x,1.86,z],.196,'#775034',M.bark,.192,8);
      m.disc(x,1.87,z,.19,'v','#deaf76',M.plank,10);
      hoop(m,[x,1.88,z],.128,.01,'#ac7744',M.flat,'y',10);
    }
    // 熏架、香草束、红陶盐罐与灶膛。右侧活动炉边和正中走道互不穿插。
    bench(m,-.3,-1.99,1.81,.52,3.51);
    textile(m,-.17,.73,1.14,1.56,'#406254','#dda65e');
    // 盐钵、圆木砧板和切过的熏品。
    const board=[-.42,-1.94,3.52];
    turn(m,board,[[.49,0],[.51,.126],[.48,.183]],honey,M.plank,17);
    hoop(m,add(board,0,0,.194),.43,.014,oak,M.flat,'z');
    for(let i=0;i<6;i++){
      const q=add(board,-.264+.103*i,.03*sin(i),.194);
      turn(m,q,[[.088,0],[.089,.21],[.078,.26,ivory],[.077,.387,'#b34b2c']],i%2?'#963d28':'#b85e3a',M.flat,7);
    }
    jar(m,[-1.61,-2.02,3.53],.343,1.467,'#b06037',ivory,1,1);
    beam(m,[-1.59,-2,4.77],[-1.36,-2.26,5.57],.032,honey);
    saucer(m,[.53,-1.98,3.53],.319,.512,teal);
    seeds(m,[.53,-1.98,3.69],.207,.36,'#ffedcd',37);
    for(let i=0;i<3;i++){
      const p=[1.123,-2.1+i*.19,3.62];
      tube(m,[[...add(p,-.21,.076,0),.068],[...p,.084],[...add(p,.19,0,.025),.061]],'#ac4730',M.flat,6,0,true);
      blade(m,add(p,.176,0,.038),.52,.178,.14,.05,.094,'#93a452');
    }
    beam(m,[-2.91,-1.99,9.25],[1.49,-1.99,9.25],.076,walnut);
    for(const x of [-2.81,1.385]){
      beam(m,[x,-2.68,9.25],[x,-1.916,9.25],.086,bronze,M.metal);
      beam(m,[x,-2.67,8.18],[x,-2.041,9.22],.047,bronze,M.metal);
      m.disc(x,-1.894,9.25,.064,'v',brass,M.metal,9);
    }
    for(let j=0;j<6;j++){
      const p=[-2.44+j*.684,-1.98,8.67-H(j,8)*.74];
      hoop(m,[p[0],-1.98,9.201],.125,.022,brass,M.metal,'x',12);
      beam(m,p,[p[0],p[1],9.04],.021,honey,M.cloth);
      if(j===1||j===2||j===4){
        const s=.74+.28*H(j,6);
        // 棉线交叉勒住成捆的熏品，束头和每一匝固定在同一断面。
        turn(m,p,[[.084,-2.48*s],[.21,-2.27*s],[.274,-1.91*s],[.269,-.86*s],[.184,-.43*s],
          [.06,-.27*s],[.102,-.19*s],[.113,0]],j===4?'#aa5230':'#954127',M.flat,12);
        for(let k=0;k<4;k++){
          const z=(-.94-k*.29)*s;
          turn(m,add(p,0,0,z),[[.278,-.027],[.282,.028]],k===2?brass:ivory,M.cloth,12,false);
        }
        for(const k of [-1,1])arc(m,add(p,k*.085,.022,0),add(p,k*.133,.461,-1.88*s),
          add(p,k*.03,.17,-2.32*s),.012,.011,ivory,M.cloth,4,7);
        beam(m,add(p,0,0,-.19*s),p,.12,bronze,M.cloth);
      }else{
        for(let k=0;k<8;k++){
          const stem=xyz(p,TAU*k/8,.155,-.56-H(k,j)*.71);
          beam(m,p,stem,.018,'#a9955a',M.leaf);
          for(let i=0;i<3;i++)blade(m,mid(p,stem,.38+i*.26),k*2.4+i,.24,-.59-H(j,k)*.46,.107,.126,
            j%2?'#568457':'#94a85a');
        }
        m.cyl(p[0],p[1],p[2]-.38,p[2]-.29,.116,.114,'#b26a35',M.cloth,6);
      }
    }
    m.box(1.76,-1.97,.14,3.04,-.194,4.03,'#6a5851',M.stone);
    m.box(1.99,-.229,.88,2.81,-.164,3.22,iron,M.metal);
    for(let i=0;i<4;i++)m.box(2.07+i*.183,-.164,1.51,2.133+i*.183,-.144,2.92,'#ed9752',M.glow);
    for(const x of [2.046,2.746]){
      for(const z of [1.031,3.063])m.disc(x,-.134,z,.041,'v',brass,M.metal,8);
      beam(m,[x,-.16,1.21],[x,-.16,2.87],.026,bronze,M.metal);
      beam(m,[x,-.16,1.21],[x,-.087,1.21],.028,brass,M.metal);
    }
    beam(m,[2.046,-.087,1.21],[2.746,-.087,1.21],.039,brass,M.metal);
    m.box(1.67,-1.968,3.97,3.13,-.115,4.22,iron,M.metal);
    // 烟道向屋内最前端在 y=-.91，铜锅与灶圈都留在炉板前半。
    const stove=[2.129,-.502,4.228];
    hoop(m,stove,.363,.025,walnut,M.metal,'z',20);
    saucer(m,stove,.328,.588,copper,brass,M.metal);
    beam(m,add(stove,.301,.088,.511),add(stove,.461,.139,.55),.047,brass,M.metal);
    beam(m,add(stove,.441,.135,.55),add(stove,.906,.281,.604),.054,oak,M.plank,.061,8);
    turn(m,add(stove,0,0,.296),[[.179,0],[.207,.049]],'#cf8235',M.flat,12);
    for(let i=0;i<4;i++){
      const p=xyz(stove,i*2.414,i*.044,.349);
      m.ball(...p,.051,.061,i%2?'#af4931':'#f1c478',M.flat,3,6);
    }
    tub(m,[-2.46,.53,.16],.54,2.69,1);
    hungLamp(m,'forest',10.72,copper);
  }
  function rainhouse(m){
    // 两排弯竹合成船脊。相叠棕榈叶的下缘顺雨线下垂，屋面两头翘起。
    const d=3.48;
    paving(m,3.73,2.96,'#ad7043');reedMat(m,0,.51,1.17,1.83,'#ce9856',teal);
    const at=(u,v)=>[u*4.47,v*d,18.72-9.01*Math.pow(abs(u),.82)+v*v*2.36+u*.41];
    for(const side of [-1,1]){
      for(let k=0;k<3;k++){
        const y=k-1,x=side*3.32,leaf=at(.74*side,.78*y);
        const p=[x,y*2.74,0];
        beam(m,p,leaf,.153,'#a36934',M.plank,.129);
        for(const h of [.94,3.19,6.04,8.23,10.53]){
          const q=mid(p,leaf,h/leaf[2]);
          turn(m,q,[[.161,-.14],[.183,-.09],[.175,.12],[.15,.15]],h>7?bronze:honey,M.cloth,7);
        }
        arc(m,add(p,0,0,8.51),[x,p[1],12],at(0,y*.79),.157,.102,walnut,M.plank,6,7);
        for(const sg of [-1,1])beam(m,[x,p[1],8.52],at(side*.74,y*.8+sg*.19),.064,walnut);
      }
      for(let i=0;i<8;i++){
        const u=i/8*side,u2=(i+1)/8*side;
        for(let j=0;j<22;j++){
          const v=j/11-1,v2=v+.091;
          const c=mix('#967033','#dba64e',H(i,j)*.66);
          const a=at(u,v),b=at(u,v2),q=at(u2,v),r=at(u2,v2);
          m.quad(a,b,r,q,c,M.pthatch);
          m.tri(q,r,add(mid(q,r),.124*side,0,-.52-H(i,j)*.38),tone(c,.87),M.pthatch);
        }
        const a=at(u,1),b=at(u2,1);
        beam(m,a,b,.143,'#764524',M.plank);
        beam(m,add(a,0,.083,-.28),add(b,0,.083,-.28),.064,brass,M.metal);
        m.tri(a,b,add(mid(a,b),0,.09,-1.23),i%2?teal:'#c44732',M.cloth);
      }
      // 编竹半墙与背后通风窗。屋内留一条贯穿前后的通道。
      const x=side*3.41;
      for(let j=0;j<13;j++){
        const z=.31+j*.33;
        beam(m,[x,-2.71,z],[x,2.71,z],.077,j%2?honey:'#945d2c',M.plank,.077,5);
      }
      for(let i=0;i<12;i++){
        const y=-2.63+i*.47;
        beam(m,[x,y,.22],[x,y,4.51],.044,walnut,M.plank);
      }
      for(let i=0;i<10;i++){
        const x=side*(3.34-i*.31);
        const q=[x,-2.71,8.3+.44*H(i,31)];
        beam(m,[x,-2.71,.15],q,.107,i%2?'#bb8751':'#ae7744',M.plank);
      }
      // 收口发酵瓮，压盖用藤索十字交叉固定。
      for(let j=0;j<3;j++){
        const x=side*2.498,y=j*1.616-1.73,s=1.36+H(j,side)*.38;
        const q=[x,y,.16],r=.385*s,h=1.954*s;
        turn(m,q,[[r*.776,0],[r*.96,h*.138],[r,h*.488],[r*.93,h*.73],
          [r*.61,h*.871],[r*.61,h*.934],[r*.68,h*.97],[r*.67,h]],j%2?'#b26139':'#376b64',M.flat,12);
        turn(m,q,[[r*.696,h],[r*.75,h+.109],[r*.63,h+.172],[.09,h+.193]],honey,M.plank,12);
        for(let k=0;k<5;k++){
          const a=k*TAU/5+j;
          const rope=(d,t,of=0)=>[...xyz(q,a+of,d*r,t*h),.018];
          tube(m,[rope(1.033,.46),rope(.976,.736),rope(.746,1,.12),rope(.76,1.05,.12),rope(.068,1.069)],ivory,M.cloth,4);
        }
        for(const t of [.43,.48,.914])turn(m,q,[[r*(t>.8?.657:1.047),h*t],[r*(t>.8?.657:1.048),h*t+.052]],honey,M.cloth,12,false);
        m.cyl(x,y,.28+h,.43+h,.14,.135,oak,M.plank,8);
      }
    }
    for(let i=0;i<14;i++){
      const v=i/7-1;
      beam(m,at(0,v),at(0,v+1/7),.161,bronze);
    }
    for(const sg of [-1,1]){
      arc(m,at(0,sg),add(at(0,sg),0,.67*sg,1.79),add(at(0,sg),0,1.17*sg,1.4),.143,.025,brass,M.metal);
      const p=[sg*2.56,2.72,8.41];
      beam(m,p,at(p[0]/4.47,p[1]/d),.034,bronze,M.cloth);
      beam(m,p,add(p,0,0,-1.94),.075,'#536d34',M.leaf);
      for(let i=0;i<4;i++)for(let k=0;k<6;k++){
        const a=TAU*k/6+i;
        const q=add(p,0,0,-i*.54),ripe=i%2?'#f1ba48':'#d99a33';
        const at=(r,h,w,c)=>[...xyz(q,a,r,h),w,c];
        tube(m,[at(.018,0,.05,'#87923d'),at(.26,-.48,.093),at(.485,-.621,.105),
          at(.639,-.49,.076),at(.657,-.369,.045),at(.652,-.321,.026,walnut)],ripe,M.flat,5,0,true);
      }
      for(let i=0;i<4;i++)fern(m,[sg*(4.39+.47*H(i,sg)),2.21-i*1.34,0],1.52,411+i,true);
    }
    for(const sd of [-1,1]){
      const end=at(.596*sd,-1.21/d);
      beam(m,[0,-1.21,13.86],end,.13,'#79482f');
      beam(m,add(end,0,0,-.19),at(.73*sd,0),.087,oak);
    }
    bench(m,0,-2.1,1.67,.46,3.5);
    for(let i=0;i<3;i++){
      const q=[-1.103,-2.064,3.5+i*.406];
      turn(m,q,[[.398,0],[.419,.049,oak],[.423,.34],[.412,.415,bronze]],i%2?'#dbad5e':honey,M.plank,15);
      for(let j=0;j<8;j++){
        const a=j*TAU/8+.244*i;
        beam(m,xyz(q,a,.421,.033),xyz(q,a,.426,.349),.017,walnut,M.cloth,.017,4);
      }
    }
    arc(m,[-1.27,-2.08,4.715],[-1.104,-2.08,5.157],[-.937,-2.08,4.715],.03,.03,oak,M.plank,5,6);
    saucer(m,[.016,-2.09,3.5],.448,.352,teal);
    for(let i=0;i<8;i++){
      const a=i*2.404,q=xyz([.016,-2.09,3.769],a,i*.039,(7-i)*.056);
      const orange=i%3?'#e6902d':'#b84134';
      turn(m,q,[[.109,-.138],[.133,.013],[.109,.172],[.061,.224]],orange,M.flat,7);
      if(i%2)blade(m,add(q,0,0,.19),a,.188,.144,.054,.047,'#63844b');
    }
    const q=[1.069,-2.102,3.5];
    turn(m,q,[[.213,0],[.277,.092],[.34,.894],[.311,1.03,brass],[.245,1.03],[.201,.49]],'#87472a',M.plank,11);
    tube(m,[[...add(q,-.03,0,.676),.163],[...add(q,.072,0,1.095),.116],
      [...add(q,.275,0,1.835),.076],[...add(q,.34,0,2.036),.116]],honey,M.plank,8,0,true);
    for(const x of [-3.162,-.496,.496,3.162]){
      beam(m,[x,-2.71,7.24],[x+Math.sign(x)*.186,-2.71,7.44],.029,bronze,M.cloth);
    }
    for(const sd of [-1,1])for(const h of [1.53,6.54,7.13]){
      beam(m,[sd*.506,-2.635,h],[sd*3.34,-2.635,h],.043,honey,M.cloth);
    }
    hungLamp(m,'jungle',13.86,teal);
  }
  // 轮作示范园。四组地块之间留十字走道，后排是车轮籽架与一座草编晾种台。
  function seedhouse(m,o,pk,floor){
    for(const side of [-1,1])for(const back of [-1,1]){
      const x=side*3.03,y=back*2.19,soil=back>0?'#8e5334':'#6b4029';
      m.box(x-1.41,y-1.49,-.19,x+1.41,y+1.49,.19,soil,M.soil);
      if(o.snowy){
        m.box(x-1.35,y-1.47,.19,x+1.35,y+1.47,.255,'#dfeaf3',M.snow);
        for(let j=0;j<4;j++){
          const u=x+(j-1.5)*.669;
          for(let i=0;i<6;i++){
            const v=y+(i-2.5)*.447;
            const p=[u,v,.256];
            for(let k=0;k<5;k++){
              const a=k*2.4+.37*j;
              beam(m,xyz(p,a,.117,-.03),xyz(p,a,.157,.163+.348*H(i*57+k,j)),.019,honey,M.pthatch,.012,4);
            }
            if(i%2===0)m.ball(...p,.24,.116,'#f0f5fa',M.snow,3,6);
          }
        }
      }
      for(const sg of [-1,1]){
        beam(m,[x+sg*1.37,y-1.54,.21],[x+sg*1.37,y+1.54,.21],.075,honey);
        beam(m,[x-1.37,y+sg*1.49,.21],[x+1.37,y+sg*1.49,.21],.075,honey);
      }
      if(o.snowy)continue;
      for(let j=0;j<16;j++){
        const sd=j+side*53+back*91;
        const p=[x+(j%4-1.5)*.66,y+(Math.floor(j/4)-1.5)*.73,.22];
        if(back<0){
          if(side>0)wildflower(m,p,1.63+.29*H(sd,53),j,'meadow');
          else grasses(m,p,1.83+H(sd,62),sd,'#b5a546',true);
        }else if(side>0){
          leafBed(m,p,.88,sd,'meadow');
          if(j%2)turn(m,add(p,0,0,.38),[[.16,0],[.225,.22],[.202,.53],[.071,.68]],'#dd7845',M.flat,7);
        }else{
          for(let k=0;k<10;k++)blade(m,p,k*2.4+j,.37,.43+k*.067,.187,.37,k%2?'#7eae57':'#a3c44f');
        }
      }
    }
    // 两座角柱支撑叶脉状开扇的草席。拱脊高于头顶。
    for(const sg of [-1,1]){
      const p=[sg*2.74,-3.23,0];
      beam(m,p,add(p,0,0,12.89),.142,oak,M.plank,.123);
      beam(m,add(p,0,0,11.47),add(p,0,1.227,11.688),.103,walnut);
      brace(m,add(p,0,0,11.46),sg>0?Math.PI:0,1.28);
      for(let i=0;i<4;i++){
        const v=[sg*(2.98+i*.29),-3.61,0];
        const end=at(sg>0?.817+i*.043:.183-i*.043,.934);
        arc(m,add(p,0,0,9.08),[v[0],-1.82,11.78],end,.107,.076,walnut,M.plank,6,6);
      }
      for(let i=0;i<3;i++){
        const q=[sg*(4.16+.15*i),-2.9+i*1.14,floor(sg*(4.16+.15*i),-2.9+i*1.14)];
        for(let k=0;k<9;k++)grasses(m,xyz(q,k*2.4,.24),2.41+.61*H(i,k),k*81+i,'#dbad51',true);
        m.cyl(q[0],q[1],q[2]+1.04,q[2]+1.27,.41,.41,bronze,M.cloth,7,false);
      }
    }
    function at(u,v){
      const t=2*u-1;return [t*(3.8+.59*v),-4.1+4.33*v,11.52+3.85*(1-t*t)-v*(1.32+1.54*t*t)+.076*sin(u*54)];
    }
    panel(m,at,32,5,i=>i%6===0?'#b36b31':mix('#ba8337','#efc45f',H(i,83)*.9),M.pthatch);
    for(let j=0;j<32;j++){
      const a=at(j/32,1),b=at((j+1)/32,1);
      beam(m,a,b,.074,walnut);
      m.tri(a,b,add(mid(a,b),0,.09,-.63-H(j,3)*.59),j%4===0?'#ab412e':'#efbe65',M.cloth);
    }
    beam(m,[-2.74,-3.23,11.47],[2.74,-3.23,11.47],.122,walnut);
    beam(m,[-2.74,-2,11.67],[2.74,-2,11.67],.136,walnut);
    for(const sd of [-1,1]){
      beam(m,[sd*2.686,-2,11.67],at(.5+sd*.27,.485),.097,oak);
      beam(m,[sd*.637,-2,11.68],at(.5,.485),.091,honey);
    }
    bench(m,0,-3.23,1.68,.45,3.41);hungLamp(m,'meadow',11.72,bronze);
    for(let j=0;j<4;j++){
      const q=[-1.272+j*.849,-3.207,3.41];
      const color=['#ac5530','#739657','#55302a','#e0a03b'][j],h=.461+j*.049;
      saucer(m,q,.361,h,j%2?honey:oak,ivory,M.plank);
      turn(m,q,[[.19,.16],[.312,h*.86],[.19,h+.118],[.071,h+.18]],color,M.flat,11);
      seeds(m,add(q,0,0,h-.12),.267,.331,color,j*8+3,21);
    }
    const q=[0,-3.14,7.46];
    beam(m,add(q,0,-.256,-4.23),add(q,0,-.256,0),.094,walnut);
    beam(m,add(q,0,-.31,0),add(q,0,.116,0),.103,bronze,M.metal);
    m.disc(...add(q,0,-.028,0),1.052,'v',walnut,M.plank,24);
    for(let j=0;j<24;j++){
      const pt=k=>add(q,1.04*cos(k*TAU/24),0,2.52*sin(k*TAU/24));
      const col=['#497b50','#e3b643','#bb6642','#a15a39'][Math.floor(j/6)];
      m.tri(q,pt(j),pt(j+1),col,M.cloth);
    }
    hoop(m,add(q,0,.025,0),1.031,.086,honey);
    hoop(m,add(q,0,.041,0),.883,.017,ivory);
    star(m,add(q,0,.064,0),8,.378,brass,M.metal);
    m.disc(...add(q,0,.139,0),.117,'v',bronze,M.metal,10);
    for(let j=0;j<4;j++){
      const a=(j+.5)*TAU/4,u=.601*cos(a),v=.601*sin(a);
      const p=add(q,u,.043,v*K),at=(x,h)=>add(p,x,0,h*K);
      if(j===0){
        beam(m,at(-.107,-.191),at(.076,.142),.014,ivory,M.flat);
        m.tri(at(.027,.074),at(-.183,.174),at(-.142,.013),ivory,M.flat);
        m.tri(at(-.017,-.039),at(.193,.156),at(.163,-.009),ivory,M.flat);
      }else if(j===1){
        star(m,p,9,.213,ivory,M.flat);
        m.disc(...at(0,0),.071,'v',ivory,M.flat,12);
      }else if(j===2){
        beam(m,at(-.096,-.218),at(.088,.213),.015,ivory,M.flat);
        for(let k=0;k<6;k++){
          const t=(k-3)*.047,x=.42*t,sd=k%2?1:-1;
          m.tri(at(x,t),at(x+.133*sd,t+.134),at(x-.017*sd,t+.098),ivory,M.flat);
        }
      }else{
        for(let k=0;k<6;k++)beam(m,p,at(.187*cos(k*1.047),.187*sin(k*1.047)),.016,ivory,M.flat,.017,4);
      }
    }
    // 海棠大花不侵入转弯道。
    for(let j=0;j<12;j++){
      const s=j%2?1:-1,x=s*(4.76+.45*H(j,11)),y=-3.8+j*.61;
      if(o.snowy)grasses(m,[x,y,floor(x,y)],.91+H(j,27),j,'#b79261',true);
      else wildflower(m,[x,y,floor(x,y)],1.85+H(j,66),j,'meadow');
    }
  }
  function waterCourt(m,o,pk,floor){
    // 两道半月形集水槽向南让出过道。檐沟汇水，经柱旁陶管流进石砌槽。
    const center=[0,0,.03];
    for(const side of [-1,1]){
      const point=(i,r,h)=>xyz(center,side>0?i:Math.PI-i,r,h);
      for(let i=0;i<14;i++){
        const a=lerp(-.89,.91,i/14),b=lerp(-.89,.91,(i+1)/14);
        for(const [r,R] of [[1.94,2.23],[3.59,3.91]]){
          const A=point(a,r,2.26),B=point(b,r,2.26),C=point(b,R,2.26),D=point(a,R,2.26);
          const stone=i%2?'#cb8a4e':'#ba7643';
          m.quad(A,B,C,D,ivory,M.rock);
          m.quad(A,B,point(b,r,-.06),point(a,r,-.06),stone,M.stone);
          m.quad(C,D,point(a,R,-.06),point(b,R,-.06),stone,M.stone);
          m.quad(point(a,R+.012,1.73),point(b,R+.012,1.73),point(b,R+.012,2.03),point(a,R+.012,2.03),'#387d84',M.flat);
        }
        m.quad(point(a,2.2,1.91),point(b,2.2,1.91),point(b,3.6,1.91),point(a,3.6,1.91),'#69afa8',M.water);
      }
      for(const a of [-.89,.91]){
        const A=point(a,1.94,2.26),B=point(a,3.91,2.26),offset=a<0?-.08:.08;
        m.quad(A,B,point(a+offset,3.91,2.26),point(a+offset,1.94,2.26),ivory,M.rock);
        m.quad(point(a+offset,1.94,2.26),point(a+offset,3.91,2.26),point(a+offset,3.91,0),point(a+offset,1.94,0),'#c48249',M.stone);
      }
    }
    for(let i=0;i<6;i++){
      const a=i*TAU/6,A=xyz(center,a,4.07),B=xyz(center,a,4.28,11.64),Q=xyz(center,a,2.97,11.93);
      beam(m,A,B,.17,walnut,M.bark,.121);
      beam(m,add(B,0,0,-3.59),Q,.091,honey);
      for(const h of [1.29,6.27,8.07,9.56]){
        const q=mid(A,B,h/11.64);
        turn(m,q,[[.169,-.27],[.189,-.17,ivory],[.19,.034],[.186,.17,ivory],[.16,.27]],i%2?'#a5322d':'#34655f',M.cloth,8);
      }
      if(i%3===0){
        const q=xyz(center,a,3.26,3.96);
        arc(m,xyz(center,a,4.27,10.41),xyz(center,a,4.14,3.91),q,.156,.146,copper,M.metal,7,8);
        const n=xyz(q,a,.191,-2.09);
        arc(m,q,xyz(q,a,.193,-.343),n,.074,.045,'#86caca',M.water,7,7);
        const impact=add(n,0,0,.055);
        for(let i=0;i<3;i++){
          const r=.092+i*.128;
          hoop(m,add(impact,0,0,.012*i),r,.014,i===1?'#d5f1d0':'#92d6cf',M.flat,'z',16,.69*i,5.31+i*.59);
          m.ball(...xyz(impact,a+2.12*i,.079,.118*i),.041,.104,'#ade0ce',M.water,3,5);
        }
      }
    }
    const tiers=[[4.98,10.11,2.61,13.82],[3.42,13.61,1.31,15.67],[2.18,15.71,.19,18.53]];
    for(let i=0;i<52;i++)for(let j=0;j<tiers.length;j++){
      const [r,z,R,Z]=tiers[j],next=i+1;
      const pt=(i,t)=>xyz(center,i*TAU/52,lerp(r,R,t),lerp(z,Z,t)-.64*sin(Math.PI*t)+.11*cos(i*6.283*9/52));
      const c=mix('#a65325','#ffd177',.24+.55*H(i,13+j));
      m.quad(pt(i,0),pt(next,0),pt(next,.46),pt(i,.46),c,M.pthatch);
      m.quad(pt(i,.46),pt(next,.46),pt(next,1),pt(i,1),tone(c,.89),M.pthatch);
      m.tri(pt(i,0),pt(next,0),add(pt(i+.59,0),0,0,-.45-H(i,j)*.52),c,M.pthatch);
      if(i%4===0)beam(m,pt(i,0),pt(i,1),.051,walnut);
      if(!j){
        beam(m,pt(i,.086),pt(next,.086),.081,walnut);
        beam(m,pt(i,.23),pt(next,.23),.096,'#438989');
      }
    }
    turn(m,[0,0,18.05],[[.34,0],[.31,.46],[.21,.65],[.16,1.34],[.03,1.91]],copper,M.metal,10);
    beam(m,[-3.1,-.85,12.65],[3.1,-.85,12.65],.096,honey);
    hungLamp(m,'savanna',12.65,bronze);
    // 手摇辘轳与提水桶。
    for(const sg of [-1,1])beam(m,[sg*1.21,-2.76,0],[sg*1.21,-2.76,6.95],.151,oak);
    beam(m,[-1.55,-2.76,6.35],[1.55,-2.76,6.35],.19,walnut);
    for(let j=0;j<15;j++){
      const x=-.5+j*.072;
      beam(m,[x,-2.76,6.35],[x+.056,-2.76,6.35],.268,honey,M.cloth,.268,7);
    }
    beam(m,[0,-2.54,6.3],[0,-2.54,3.23],.037,honey,M.cloth);
    arc(m,[-.52,-2.54,1.73],[0,-2.54,4.82],[.52,-2.54,1.73],.043,.043,iron,M.metal,5,9);
    tub(m,[0,-2.54,.06],.54,1.76,44,true);
    const hand=[1.47,-2.76,6.35];
    hoop(m,hand,.58,.081,brass,M.metal,'x');
    for(let i=0;i<8;i++){
      const p=add(hand,0,.578*cos(i*.785),.578*K*sin(i*.785));
      beam(m,hand,p,.044,honey);
      if(i===2)beam(m,p,add(p,.47,0,0),.073,walnut,M.plank,.095,8);
    }
    hoop(m,[0,-2.54,1.502],.298,.013,'#9adfd2',M.flat,'z',14);
    for(const sg of [-1,1]){
      const q=[sg*1.217,-2.759,6.371];
      turn(m,q,[[.155,-.84],[.167,-.733],[.173,-.692],[.156,-.59]],brass,M.metal,9);
      turn(m,q,[[.147,.453],[.183,.63],[.135,.829],[.037,1.179]],honey,M.plank,9);
      for(const z of [1.47,4.63])turn(m,[q[0],q[1],z],[[.156,-.197],[.173,-.131],[.179,.127],[.153,.218]],'#457672',M.cloth,8);
    }
    for(let i=0;i<4;i++){
      const x=4.67+H(i,35)*.35,y=1.813-i*1.373;
      jar(m,[x,y,floor(x,y)],.438+.13*H(i,2),1.81+H(i,5),i%3?copper:teal,ivory,i,i%3);
    }
  }
  function caravan(m,o,pk,floor){
    const red='#b4432f',blue='#1b777b',sand='#f4be71',purple='#67334c';
    // 戈壁上的双顶长篷。两侧立杆错开，布料从缆绳拉点向里垂下。
    const at=(u,v)=>{
      const x=(u-.5)*9.62,y=(v-.5)*6.64;
      const rise=(a,b,h)=>h*Math.exp(-.64*hypot(x-a,(y-b)*1.38));
      const z=10.74+rise(-2.43,.26,8.33)+rise(2.31,-1.07,5.38)+.39*(v-.5)+.25*cos(u*6.28);
      return [x,y,z];
    };
    const fabric=['#992e2b','#b7422f','#d98139','#eeac55',ivory,blue];
    panel(m,at,32,20,(i,j)=>j===16||j===18?i%2?blue:ivory:i%8===3?red:i%8===4?purple:fabric[(i%8)%3]);
    for(const [u,v] of [[.2473,.539],[.7401,.339],[0,0],[0,1],[1,0],[1,1]]){
      const q=at(u,v),[x,y,z]=q,tall=u>0&&u<1;
      beam(m,[x,y,floor(x,y)-.05],add(q,0,0,.24),tall?.168:.113,walnut,M.plank,.107);
      turn(m,q,[[.18,.093],[.21,.35],[.14,.61],[.09,.74],[.025,1.32]],brass,M.metal,8);
      if(tall){
        const p=add(q,0,0,.96);
        m.tri(p,add(p,1.47,-.17,.51),add(p,0,0,1.14),red,M.cloth);
      }else{
        const end=[x*1.32,y*1.14,floor(x*1.32,y*1.14)];
        beam(m,q,end,.024,honey,M.cloth,.028,5);
        beam(m,end,add(end,.084,0,1.3),.091,walnut);
      }
    }
    for(const sg of [0,1]){
      for(let j=0;j<24;j++){
        const a=at(j/24,sg),b=at((j+1)/24,sg);
        const C=add(a,0,.031,-1.02),D=add(b,0,.031,-1.02),E=add(mid(C,D),0,0,-.633);
        m.quad(a,b,D,C,j%2?red:purple,M.cloth);
        m.tri(C,D,E,j%3?ivory:sand,M.cloth);
        beam(m,C,D,.029,brass,M.metal);
        if(j%2===0)turn(m,E,[[.046,-.27],[.069,-.14],[.034,.078]],blue,M.flat,6);
      }
      const x=sg?1:0;
      const p=(u,v)=>{const q=at(x,u*.98+.01);return add(q,(sg?1:-1)*.12*sin(u*19),0,(.21-q[2])*v);};
      panel(m,p,18,10,(i,j)=>j%7===1?ivory:i%2?purple:red);
    }
    for(let i=0;i<20;i++){
      const a=at(i/20,0),b=at((i+1)/20,0),c=i%10;
      m.quad(a,b,[b[0],b[1],.11],[a[0],a[1],.11],c===4||c===5?blue:c===3||c===6?sand:purple,M.cloth);
    }
    // 染织挂毯的太阳和阶梯形沙丘。底部两串陶珠压住流苏。
    const center=[0,-3.239,7.286];
    const t=(x,z,h=0)=>add(center,x,h,z*K);
    m.quad(t(-1.282,-.839),t(1.282,-.839),t(1.282,.867),t(-1.282,.867),red,M.cloth);
    for(const i of [-1,1]){
      const x=i*1.271;
      beam(m,t(x,.891),at(.5+x/9.62,0),.024,honey,M.cloth);
      for(let j=0;j<8;j++){
        const z=-.824+j*.201;
        m.tri(t(x,z,.019),t(i*1.142,z+.097,.019),t(x,z+.193,.019),j%2?ivory:sand,M.cloth);
      }
      beam(m,t(x,-.78,.029),t(x,-1.129,.032),.013,ivory,M.cloth);
      for(let j=0;j<3;j++)m.ball(...t(x,-.873-j*.104,.035),.045,.109,j%2?brass:blue,M.flat,3,7);
    }
    for(const h of [-.83,.871])beam(m,t(-1.34,h,.04),t(1.34,h,.04),.033,brass,M.metal);
    star(m,t(0,.2,.023),14,.492,sand,M.flat);
    m.disc(...t(0,.2,.031),.222,'v',ivory,M.flat,18);
    for(let i=0;i<19;i++){
      const x=(i-9)*.112;
      const level=k=>-.126-.099*Math.round(2.13+1.734*sin(k*.61));
      for(let j=0;j<2;j++){
        const h=level(i)-j*.163;
        m.quad(t(x-.057,h,.042),t(x+.056,h,.042),t(x+.056,h-.163,.042),t(x-.057,h-.163,.042),j?blue:sand,M.cloth);
      }
      m.tri(t(x-.054,-.83,.017),t(x+.054,-.83,.017),t(x,-.941,.017),i%2?ivory:sand,M.cloth);
    }
    paving(m,4.59,3.16,'#c08959');
    const rug=(x,y,z=.184)=>[x,.62+y,z];
    m.quad(rug(-2.019,-2.481),rug(2.019,-2.481),rug(2.019,2.481),rug(-2.019,2.481),'#903536',M.cloth);
    for(let j=-2;j<=2;j++)for(let i=-1;i<=1;i++){
      const q=(x,y,h)=>rug(x+i*1.128,y+j*.848,.197+h);
      const rhombus=(s,h,c)=>m.quad(q(-s*.532,0,h),q(0,s*.412,h),q(s*.532,0,h),q(0,-s*.412,h),c,M.cloth);
      rhombus(1,0,(i+j)%2?sand:ivory);rhombus(.887,.008,blue);rhombus(.67,.016,purple);
      rhombus(.442,.024,red);rhombus(.224,.033,ivory);
    }
    for(const sd of [-1,1])for(let i=0;i<27;i++){
      const p=(x,y)=>rug(sd*(1.763+x),(i-13)*.173+y,.197);
      m.tri(p(-.072,0),p(.164,-.086),p(.164,.086),i%2?ivory:blue,M.cloth);
      const q=(x,y)=>rug((i-13)*.147+x,sd*(2.246+y),.197);
      m.quad(q(-.072,-.076),q(.072,-.076),q(.072,.113),q(-.072,.113),i%2?sand:blue,M.cloth);
      beam(m,q(0,.112),q(.033,.327),.018,ivory,M.cloth,.027,5);
    }
    const bowls=(p,n)=>{
      for(let i=0;i<n;i++)saucer(m,add(p,0,0,.154*i),.417+i*.009,.412,i%2?ivory:blue,i%2?blue:sand);
    };
    bench(m,0,-2.64,3.38,.52,3.19);
    jar(m,[-2.726,-2.641,3.19],.416,1.517,'#778348',ivory,0,2);
    bowls([-1.753,-2.689,3.19],4);
    jar(m,[-.692,-2.562,3.19],.423,2.431,blue,ivory,1,2);
    jar(m,[.456,-2.701,3.19],.523,1.807,'#bb562b',sand,2);
    jar(m,[1.64,-2.616,3.19],.382,2.025,ivory,blue,1,1);
    bowls([2.697,-2.632,3.19],2);
    for(const sd of [-1,1]){
      const x=sd*3.516;
      bench(m,x,.24,.639,1.98,2.46);
      bowls([x,-1.063,2.46],sd===1?3:5);
      jar(m,[x,.158,2.46],.508,2.633,sd===1?purple:blue,sand,sd===1?1:3,2);
      jar(m,[x,1.539,2.46],.477,1.623,sd===1?'#d78a40':ivory,blue,sd===1?0:2,1);
    }
    // 低矮陶轮上留着一件尚未上釉的生坯。
    const wheel=[-2.42,2.76,.18];
    turn(m,wheel,[[.71,.03],[.69,.23],[.16,.42],[.16,1.27],[.77,1.32],[.79,1.61]],walnut,M.plank,14);
    turn(m,add(wheel,0,0,1.61),[[.382,0],[.439,.071],[.552,.674],[.571,1.381],[.513,1.827],
      [.441,2.021],[.407,2.069],[.361,2.026],[.419,1.77],[.332,.59]],'#ba6440',M.flat,20);
    for(let i=0;i<3;i++){
      const q=add(wheel,0,0,2.344+i*.227);
      turn(m,q,[[.567,-.029],[.58,.014],[.576,.046]],'#be7147',M.flat,20,false);
    }
    for(const sg of [-1,1]){
      const x=sg*4.61;
      pendant(m,[x,3.05,7.43],10.88,blue,'#ffb159',1.44);
    }
    // 作坊东侧晾陶，西侧给骆驼和行人的相遇处留出空间。
    for(const [x,y,r,h,mode] of [[4.94,4.313,.643,3.233,1],[3.47,4.119,.489,1.769,0],[4.032,5.667,.586,2.345,2]]){
      jar(m,[x,y,floor(x,y)],r,h,mode===1?blue:red,sand,mode,2);
    }
    hungLamp(m,'desert',at(.5,.408)[2],blue);
  }
  function net(m,p,w,h,color){
    const at=(t,r)=>add(p,w*(t-.5),.16*sin(t*9+r),-h*(r+.12*sin(t*Math.PI)));
    for(let j=0;j<2;j++){
      for(let i=0;i<19;i++){
        const start=(j?0:-.5)+i/12;
        let prev;
        for(let k=0;k<=12;k++){
          const u=start+(j?-1:1)*k/27;
          if(u<0||u>1)continue;
          const q=at(u,k/12);
          if(prev)beam(m,prev,q,.0095,color,M.cloth,.0095,3);
          prev=q;
        }
      }
    }
    for(let i=0;i<12;i++){
      const t=i/12;
      beam(m,at(t,0),at(t+1/12,0),.029,color,M.cloth);
      if(i%2===0)turn(m,at(t,0),[[.062,-.17],[.107,.056],[.061,.19]],i%4===0?ivory:'#c85f37',M.flat,6);
    }
  }
  function creel(m,p,r,h){
    const at=(i,v,off=0)=>xyz(p,TAU*i/18,r*(.813+.184*sin(v*3.61)-.29*v**6+off),v*h);
    for(let j=0;j<12;j++){
      const t=j/12,end=(j+1)/12;
      for(let i=0;i<18;i++){
        const u=(i+j)%2?.036:0;
        m.quad(at(i,t,u),at(i+1,t,.036-u),at(i+1,end,.036-u),at(i,end,u),
          (j+i)%2?'#ac713c':'#daa967',M.pthatch);
        if(j===0)beam(m,at(i,0),at(i,.29),.012,oak);
        if(j===11){
          beam(m,at(i,1),at(i+1,1),.034,honey);
          m.tri(at(i,t),at(i+1,t),add(p,0,0,.721*h),'#493532',M.flat);
        }
      }
    }
    for(const j of [2,7,9,16]){
      for(let i=0;i<8;i++)beam(m,at(j,i/8,.031),at(j,(i+1)/8,.031),.024,teal,M.cloth,.024,4);
    }
    arc(m,at(2,.78),add(p,0,.74,h*1.97),at(7,.78),.041,.041,'#754730',M.cloth,5,12);
  }
  function fry(m,p,a,s,shade){
    const at=(d,y,h=0)=>xyz(p,a,d*s,h*s,y*s);
    const A=at(-.284,0,.047),B=at(-.147,.063,.038),C=at(-.116,-.062,.029),D=at(.162,.018,.042);
    const top=at(-.101,0,.127);
    for(const side of [B,C]){
      m.tri(A,top,side,shade,M.flat);m.tri(D,top,side,shade,M.flat);
    }
    m.tri(D,at(.258,.102,.064),at(.268,-.07,.048),mix(shade,brass,.62),M.flat);
    m.tri(top,at(.053,.011,.143),D,shade,M.flat);
    m.ball(...at(-.174,.031,.096),.019*s,.036*s,iron,M.flat,3,5);
    for(const y of [-1,1]){
      m.tri(at(-.053,y*.047,.041),at(.048,y*.119,.049),at(.057,y*.031,.071),tone(shade,.84),M.flat);
    }
  }
  function hatchery(m,o,pk,floor,at){
    // 窄船屋朝湖的一侧悬挑。鱼苗桶边缘的双色绳与漂子标示放流方向。
    const reed='#cb9d53',green='#3b7663';
    paving(m,4.48,2.78,'#af8259');
    for(const sg of [-1,1]){
      const x=sg*4.31;
      for(const t of [-1,0,1]){
        const y=t*2.59;
        beam(m,[x,y,floor(x,y)-.29],roofAt(.5+x/10.58,.5+y/6.76),.126,walnut,M.plank,.11,8);
        for(const z of [1.54,2.51,7.94]){
          const p=[x,y,z];
          turn(m,p,[[.135,-.116],[.169,-.084],[.17,.067],[.139,.136]],ivory,M.cloth,7);
        }
      }
      beam(m,[x,-2.71,2.45],[x,2.71,2.45],.069,oak);
      for(const t of [-1,1])brace(m,[x,t*2.54,10.83+t*1.37],sg>0?Math.PI:0,1.19,walnut);
      for(let j=0;j<2;j++){
        const q=[sg*2.68,j*2.52-1.13,.16];
        tub(m,q,1.167,1.78,j,true);
        hoop(m,add(q,0,0,1.83),1.16,.041,green,M.plank,'z');
        // 水面细环沿鱼尾扩散。模型仅作展示，真正的鱼群仍使用独立游动路线。
        for(let i=0;i<6;i++){
          const a=i*2.401+j+sg*.48;
          const p=xyz(q,a,.168+i*.124,1.444);
          fry(m,p,a+1.37,.544+.312*H(i,j+sg),i%3?'#447885':'#c17139');
          if(i%2===0)hoop(m,add(p,0,0,.018),.276,.012,'#b1e3db',M.flat,'z',10,a+.223,a+1.364);
        }
      }
      for(let j=0;j<2;j++){
        const x0=sg*(3.61+j*.36),y=1.44;
        const P=[x0,y,.34],Q=[x0+sg*.64,y,8.74];
        beam(m,P,Q,.046,walnut);
        const edge=mid(P,Q,.222);
        m.quad(add(P,-.09,0,0),add(P,.08,0,0),add(edge,.17,0,0),add(edge,-.16,0,0),green,M.plank);
      }
    }
    function roofAt(u,v){
      const x=(u-.5)*10.58,y=(v-.5)*6.76;
      return [x,y,11.41+y*.52+2.77*(1-(x/5.29)**2)+.071*sin(x*6)];
    }
    panel(m,roofAt,36,10,(i,j)=>j===8?green:i%9<2?mix(green,reed,.36):mix(reed,'#efcc72',H(i,73)*.63),M.pthatch);
    for(let j=0;j<36;j++){
      const a=roofAt(j/36,1),b=roofAt((j+1)/36,1);
      m.quad(a,b,add(b,0,0,-.45),add(a,0,0,-.45),green,M.plank);
      for(const u of [0,.53]){
        const q=mid(a,b,u);
        m.tri(q,add(q,.16,0,0),add(q,.09,.033,-.55-H(j,u)*.43),reed,M.pthatch);
      }
      if(j%4===0)beam(m,roofAt(j/36,0),roofAt(j/36,1),.09,honey);
    }
    for(const y of [-2.6,-1.32,2.6]){
      beam(m,[-4.42,y,11.13+y*.52],[4.42,y,11.13+y*.52],.143,walnut);
      for(const s of [-1,1])for(const k of [0,1]){
        beam(m,[s*(4.31-1.79*k),y,11.13+y*.52],roofAt(.5+s*(.378-.200*k),.5+y/6.76),.087,walnut);
      }
    }
    for(const x of [-4.225,-.455])beam(m,[x,-2.67,8.68],[x,-2.6,9.99],.027,'#dbbb83',M.cloth);
    net(m,[-2.34,-2.67,8.71],3.77,5.17,'#dbbb83');
    bench(m,.28,-2.45,1.43,.385,3.13);
    creel(m,[-.743,-2.446,3.13],.338,1.079);
    m.box(-.257,-2.761,3.13,1.586,-2.213,3.286,reed,M.plank);
    for(const sy of [-2.761,-2.214])m.box(-.257,sy-.038,3.282,1.586,sy+.038,3.547,green,M.plank);
    for(let i=0;i<=16;i++){
      const x=-.172+.101*i,h=i%4?.107:.188;
      m.box(x,-2.174,3.523-h,x+.022,-2.167,3.524,ivory,M.flat);
    }
    for(const x of [-.233,1.573])m.box(x-.041,-2.762,3.267,x+.045,-2.214,3.568,oak,M.plank);
    m.quad([-.228,-2.746,3.439],[1.575,-2.746,3.439],[1.575,-2.239,3.439],[-.228,-2.239,3.439],'#71b0b7',M.water);
    for(const i of [-1,1])fry(m,[.682+i*.439,-2.471,3.435],.097*i,1.296,i>0?'#d17238':'#406777');
    const ring=[1.374,-2.573,7.187];
    beam(m,[.508,-2.581,9.847],[1.717,-2.582,9.847],.065,oak);
    beam(m,add(ring,0,0,1.33),[1.374,-2.584,9.881],.023,honey,M.cloth);
    beam(m,add(ring,.043,0,-1.399),[1.712,-2.306,3.266],.049,walnut);
    hoop(m,ring,.605,.043,honey,M.plank,'y',20);
    for(let i=-3;i<=3;i++){
      const x=.151*i,r=Math.sqrt(.588**2-x*x);
      for(let j=0;j<2;j++){
        const a=j?add(ring,x,0,-r*K):add(ring,-r,0,x*K),b=j?add(ring,x,0,r*K):add(ring,r,0,x*K);
        arc(m,a,add(mid(a,b),0,-.481*r/.588,-.19),b,.012,.012,ivory,M.cloth,4,5);
      }
    }
    // 悬挂的木鱼风标。透过分叉的尾鳍看得见湖光。
    const q=[0,3.41,13.62];
    for(const sg of [-1,1]){
      const p=add(q,sg*.67,0,0);
      beam(m,p,add(p,0,0,2.236),.026,bronze,M.cloth);
    }
    windsock(m,q,.986,green,ivory,brass);
    hungLamp(m,'lake',10.52,green);
    // 原湿地栈桥单独留岸口；没有栏杆封住水面。
    const xx=17.6-at.u,yy=25-at.v,z=max(floor(xx,yy+6)+.225,2.13-o.z0);
    for(const sg of [-1,1]){
      const x=xx+sg*.983;
      beam(m,[x,yy,z-.325],[x,yy+6.275,z-.325],.114,walnut);
    }
    for(let j=0;j<11;j++){
      const y=yy+j*.58;
      m.box(xx-1.19-.053*H(j,17),y,z-.19,xx+1.19+.081*H(j,33),y+.55,z,j%2?'#b18254':'#bd9966',M.plank);
      if(j%5)for(const sg of [-1,1])m.cyl(xx+sg*.981,y+.225,z,z+.026,.025,.023,bronze,M.metal,6);
      if(j%5===0)for(const sg of [-1,1]){
        const x=xx+sg*1.06;
        beam(m,[x,y,floor(x,y)-.24],[x,y,z+.35],.13,walnut,M.plank,.1);
        turn(m,[x,y,z],[[.108,.11],[.14,.17],[.141,.25],[.12,.28]],ivory,M.cloth,7);
      }
    }
  }
  function saltworks(m,o,pk,floor){
    // 晒盐面要见阳光，遮棚只覆北侧的刮盐台。半扇篷的褶线向后收在同一根桅杆上。
    const ochre='#e9793c',sun='#ffce61',blue='#326986';
    const post=[-3.83,-3.49,0];
    beam(m,post,add(post,0,0,16.83),.149,blue,M.plank,.113);
    const shade=(u,v)=>{
      const t=u*2-1,d=.035+.965*v;
      return [lerp(post[0],t*4.68,d),lerp(post[1],.97-t*t*1.96,d),
        15.98-d*(4.15+1.78*t*t)+.21*cos(u*TAU*8)-.71*sin(v*Math.PI)];
    };
    panel(m,shade,32,7,(i,j)=>j===5?blue:i%4===0?ochre:i%4===1?sun:ivory);
    for(let i=0;i<=16;i++){
      const a=shade(i/16,1);
      if(i<16){
        const b=shade((i+1)/16,1);
        const end=add(mid(a,b),0,0,-.79);
        m.tri(a,b,end,i%2?ochre:ivory,M.cloth);
        beam(m,a,b,.044,ochre,M.cloth);
      }
      for(let j=0;j<7;j++)beam(m,shade(i/16,j/7),shade(i/16,(j+1)/7),.031,bronze);
      if(i%5===0||i===16)beam(m,[post[0],post[1],16.58],a,.024,ivory,M.cloth);
    }
    for(const t of [0,1]){
      const p=shade(t,1);
      beam(m,[p[0],p[1],floor(p[0],p[1])],p,.091,blue);
      for(const z of [3,7.31])turn(m,[p[0],p[1],z],[[.123,-.23],[.124,.29]],ivory,M.metal,7);
    }
    for(const side of [-1,1])for(let j=0;j<2;j++){
      const x=side*3.06,y=.19+2.32*j,w=1.69,d=1.09;
      m.box(x-w,y-d,-.08,x+w,y+d,.25,'#ceb18a',M.stone);
      m.quad([x-w,y-d,.346],[x+w,y-d,.346],[x+w,y+d,.346],[x-w,y+d,.346],j?'#b9dee6':'#7fc1bf',M.water);
      for(const sg of [-1,1]){
        beam(m,[x-w,y+sg*d,.39],[x+w,y+sg*d,.39],.091,'#e5d6ad',M.rock);
        beam(m,[x+sg*w,y-d,.39],[x+sg*w,y+d,.39],.091,'#e5d6ad',M.rock);
      }
      for(let i=0;i<8;i++){
        const p=[x+2.78*(H(i,j+91)-.5),y+.71+H(i,j)*.19,.37];
        stone(m,p,.26+.31*H(i,9),.37+.63*H(i,4),j*31+i,['#d8d5c7','#fff9e0'],'chips',M.flat);
      }
    }
    for(let j=0;j<4;j++){
      const x=4.715+.51*H(j,31),y=-.71-j*.86;
      stone(m,[x,y,floor(x,y)],.8+H(j,61)*.33,2.12+j*.34,j+81,['#c2d6de','#f5f5ef','#fffaf0'],'needles',M.flat);
    }
    bench(m,.19,-2.64,2.87,.44,3.48,'#c18647');
    // 沥卤的竹筛向海倾斜，盐晶只从筛孔向盘心慢慢堆高。
    const salt=(p,r,h,sd)=>{
      turn(m,p,[[r,-.084],[r*.869,h*.253],[r*.454,h*.743],[r*.13,h]],'#f1f2e2',M.flat,11);
      for(let i=0;i<29;i++){
        const t=Math.sqrt(i/29),q=xyz(p,i*2.401+sd,t*r,h*(1-.862*t));
        const u=(.042+H(i,sd)*.089)*r;
        turn(m,q,[[u,-.066],[u*.75,.041+H(sd,i)*.101],[u*.34,.105+H(sd,i)*.146]],i%3?'#f5f7ff':'#c9dce5',M.flat,4);
      }
    };
    const p=[-1.895,-2.617,3.48];
    tub(m,p,.467,1.09,18);
    salt(add(p,0,0,1.058),.423,.816,1);
    arc(m,add(p,-.459,0,.877),add(p,0,-.065,3.684),add(p,.459,0,.877),.027,.027,bronze,M.metal,5,16);
    const base=[-.405,-2.641,3.48];
    saucer(m,base,.461,.396,blue,sun);
    salt(add(base,0,0,.311),.387,.49,3);
    for(const [x,y,angle] of [[.259,-2.764,.04],[.773,-2.739,-.39]]){
      const q=[x,y,3.481];
      saucer(m,q,.192,.241,honey,oak,M.plank);
      beam(m,xyz(q,angle,.171,.204),xyz(q,angle,.487,.318),.041,oak);
    }
    const rack=[2.039,-2.609,4.621],edge=(t,r)=>xyz(rack,t,r,r*.676*cos(t)+r*.169*sin(t));
    for(let i=0;i<22;i++){
      const a=i*TAU/22,b=(i+1)*TAU/22;
      beam(m,edge(a,.622),edge(b,.622),.043,oak);
      m.tri(rack,edge(a,.614),edge(b,.614),i%2?honey:'#d6975b',M.pthatch);
      if(i%2===0)beam(m,edge(a,.626),edge(a,.564),.023,ivory,M.cloth);
    }
    for(const sd of [-1,1]){
      const q=edge(sd<0?Math.PI:0,.53);
      beam(m,[q[0],q[1],3.48],q,.045,walnut);
    }
    salt(add(rack,0,0,.026),.279,.441,17);
    // 两支盐耙靠在工作架上。握杆下端与梳齿板的中心用木楔相连。
    for(const side of [-1,1]){
      const x=side*3.183;
      const P=[x,-1.216,.368],Q=[x-.248*side,-2.691,7.282];
      const q=mid(P,Q,.676),rest=[q[0],q[1]-.087,q[2]];
      beam(m,P,Q,.049,oak);
      beam(m,add(P,-.622,0,0),add(P,.622,0,0),.087,blue);
      for(let i=-5;i<=5;i++)beam(m,add(P,i*.11,.017,0),add(P,i*.11,.158,-.284),.026,oak);
      beam(m,[rest[0],rest[1],.084],add(rest,0,0,.388),.083,walnut);
      beam(m,add(rest,-.309,0,0),add(rest,.31,0,0),.063,oak);
      beam(m,add(Q,-.193,0,0),add(Q,.193,0,0),.051,honey);
      beam(m,add(P,-.33,0,0),mid(P,Q,.111),.035,blue);
      beam(m,add(P,.33,0,0),mid(P,Q,.111),.035,blue);
    }
    const [,,,,x,y,z]=roomSpec.beach;
    beam(m,[post[0],post[1],12.83],[x,y,z+1.53],.067,blue);
    beam(m,[x,y,z+1.53],shade(1,1),.071,blue);
    beam(m,[x,y,z+1.53],[post[0],post[1],16.66],.025,ivory,M.cloth);
    hungLamp(m,'beach',z+1.53,blue);
    for(let j=0;j<5;j++){
      const x=5.81,y=1.54+.49*j;
      shell(m,[x,y,floor(x,y)],.63,j+93);
    }
  }
  function outrigger(m,o,pk,floor){
    const sea='#236584',wave='#328d91',sail='#f8edcb',orange='#e46a43';
    // 船被拖到沙洲上的木托。两端逐渐收尖，舷侧沿龙骨连续弯曲。
    const hull=(t,level,side)=>{
      const f=Math.pow(max(.001,1-t*t),.67),x=4.79*t;
      return [x,-2.48+f*side*(.49+.76*level),.51+1.19*t*t+2.23*level+.89*level*t*t];
    };
    for(const sg of [-1,1]){
      for(let i=0;i<28;i++){
        const a=(i-14)/14,b=(i-13)/14;
        for(let j=0;j<6;j++){
          const lo=j/6,hi=(j+1)/6;
          m.quad(hull(a,lo,sg),hull(b,lo,sg),hull(b,hi,sg),hull(a,hi,sg),
            [sea,sea,wave,sail,orange,sea][j],M.plank);
        }
        beam(m,hull(a,1,sg),hull(b,1,sg),.082,honey);
        if(sg>0)m.quad(hull(a,.31,-1),hull(b,.31,-1),hull(b,.31,1),hull(a,.31,1),honey,M.plank);
        if(i%4===2&&sg===1){
          beam(m,hull(a,.93,-1),hull(a,.93,1),.098,oak);
          for(const sd of [-1,1]){
            const p=hull(a,.934,sd);
            beam(m,add(p,0,0,.162),add(p,0,0,.507),.041,bronze,M.metal);
            beam(m,add(p,-.147,0,.491),add(p,.147,0,.491),.039,brass,M.metal);
          }
        }
        if(i%3===0){
          for(const v of [.431,.882]){
            const p=add(hull(a,v,sg),0,.017*sg,0);
            m.disc(...p,.021,'v',brass,M.metal,7);
          }
        }
      }
      const x=sg*3.12;
      for(const side of [-1,1]){
        const p=hull(x/4.79,.396,side);
        beam(m,[x,-2.48,.173],p,.12,oak);
        beam(m,[x,p[1],.173],p,.079,walnut);
        beam(m,[x,-2.48,.141],[x,-2.48+side*1.184,.141],.081,walnut);
        if(side>0)for(let j=0;j<6;j++){
          const k=j/6;
          const u=hull(sg,k,side),v=hull(sg,k+1/6,side);
          m.quad(u,v,hull(sg,k+1/6,-side),hull(sg,k,-side),sea,M.plank);
        }
      }
      beam(m,hull(sg,0,1),add(hull(sg,1,1),0,0,.441),.071,oak);
    }
    const mast=[-1.9,-2.43,1.14],top=add(mast,.54,0,20.81);
    beam(m,mast,top,.169,walnut,M.plank,.088);
    for(let j=0;j<7;j++){
      const a=mid(mast,top,.15+j*.117);
      turn(m,a,[[.15,-.19],[.161,-.14],[.164,.21]],j%2?orange:ivory,M.cloth,7,false);
    }
    // 主帆沿桅杆上窄下宽，前帆反向外张，帆脚与索边均有厚度。
    for(const side of [-1,1]){
      const sailAt=(u,v)=>{
        const l=side>0?5.91:2.71,t=side>0?.188:.104;
        const root=mid(mast,top,.426+v*(side>0?.51:.38));
        return add(root,side*(.19+u*l*(1-v*(1-t))),.74*sin(Math.PI*u)*sin(Math.PI*v)+u*.44,
          (side>0?1.67:.44)*u-.46*sin(Math.PI*u));
      };
      panel(m,sailAt,14,10,(i,j)=>j===1||j===8?orange:i>12?wave:i===0?sea:j===2&&side<0?wave:sail);
      for(let j=0;j<10;j++){
        beam(m,sailAt(1,j/10),sailAt(1,(j+1)/10),.046,sea,M.cloth);
        if(j%3===1)for(let i=0;i<9;i++)beam(m,sailAt(i/9,j/10),sailAt((i+1)/9,j/10),.019,'#d2a772',M.cloth);
      }
      const p=sailAt(1,0);
      beam(m,sailAt(0,0),p,.069,walnut);
      beam(m,p,hull(side*.96,1,1),.035,bronze,M.cloth);
      beam(m,top,hull(side*.96,1,-1),.034,honey,M.cloth);
    }
    m.tri(top,add(top,0,0,-1.26),add(top,2.67,.29,-.74),orange,M.cloth);
    // 晾晒架分开立在两舷，盐渍鱼用细绳穿过尾端。中央可进入操作。
    for(const side of [-1,1]){
      for(const x of [1.47,4.2]){
        const X=side*x;
        beam(m,[X,.93,floor(X,.93)-.16],[X,.93,7.27],.114,oak);
        for(const z of [1.48,6.32])turn(m,[X,.93,z],[[.122,-.18],[.137,-.15],[.131,.18]],ivory,M.cloth,7,false);
      }
      beam(m,[1.23*side,.93,6.91],[4.39*side,.93,6.91],.088,walnut);
      for(let i=0;i<5;i++){
        const x=side*(1.79+.51*i),a=H(i,side)*.48;
        const A=[x,.93,6.86],q=add(A,.074*sin(i),0,-1.12-a),s=.78+a;
        beam(m,A,q,.022,honey,M.cloth);
        const at=(u,v,w=0)=>add(q,u*s,w*s,v*s);
        const color=i%2?'#c8d4cb':'#97bbc0',back=i%2?'#698692':'#48808a';
        const profile=[[-1.688,.026,.016],[-1.547,.116,.064],[-1.277,.175,.099],
          [-.99,.188,.098],[-.674,.146,.091],[-.184,.043,.029],[.033,.035,.024]];
        for(const sg of [-1,1]){
          let last;
          for(const [h,u,w] of profile){
            const pts=[at(-u,h),at(-u*.436,h,w*sg*.911),at(.016,h,w*sg),at(u*.59,h,w*sg*.881),at(u,h)];
            if(last)for(let j=0;j<4;j++)m.quad(last[j],pts[j],pts[j+1],last[j+1],
              [back,mix(back,color,.31),color,ivory][j],M.flat);
            last=pts;
          }
          m.tri(at(-.014,-.184,.011*sg),at(sg*.156,.316),at(sg*.009,.113),back,M.flat);
          if(sg>0)m.tri(at(-.162,-1.099),at(-.234,-.617),at(-.114,-.562),back,M.flat);
          m.tri(at(.017,-1.211,sg*.094),at(.119,-.778,sg*.128),at(.109,-1.139,sg*.081),back,M.flat);
          arc(m,at(-.139,-1.347,sg*.046),at(.034,-1.181,sg*.199),at(.138,-1.422,sg*.032),
            .011,.006,back,M.flat,4,5);
          const eye=at(-.042,-1.456,sg*.074);
          m.disc(...eye,.031*s,'v',brass,M.flat,8);
          m.disc(...add(eye,0,.007*sg,0),.021*s,'v',iron,M.flat,8);
        }
        turn(m,q,[[.051*s,-.133*s],[.057*s,-.044*s]],honey,M.cloth,7,false);
      }
      if(side<0)creel(m,[-2.869,2.133,.031],.613,1.853);
      else tub(m,[3.106,2.033,.03],.51,.99,53,true);
      const p=[side*3.839,1.806,.131],rope=[];
      for(let k=0;k<=92;k++){
        const t=k/92,a=t*TAU*5.32;
        rope.push([...xyz(p,a,.113+.329*t,t*.067),.032]);
      }
      tube(m,rope,'#bb874d',M.cloth,5);
      arc(m,rope.at(-1),add(p,.34,-.379,.06),[side*4.199,.93,1.458],.033,.029,honey,M.cloth,5,8);
    }
    const [,,,,x,y,z]=roomSpec.sea;
    beam(m,[-1.63,-2.43,10.44],[x,y,10.44],.068,walnut);
    hungLamp(m,'sea',10.44,sea);
  }
  function alpineMill(m,o,pk,floor){
    const blue='#45627b',red='#a54330',white='#eee8d5',eave=11.18;
    chalet(m,3.41,2.82,eave,'#caba9e','#854737',true);
    // 高山石磨坊。屋脊沿等高线，前坡开一座钟亭，轮槽从西侧檐沟接水。
    const roof=(x,y)=>[x,y,17.74-abs(y)*1.874];
    for(const sg of [-1,1]){
      m.tri([sg*3.39,-3.5,eave],[sg*3.39,3.5,eave],[sg*3.39,0,17.74],'#f2d5ae',M.plaster);
      for(let i=0;i<20;i++)for(let j=0;j<8;j++){
        const at=(a,b)=>roof(-4.33+a*.433,sg*b*.453),A=at(i,j),B=at(i+1,j),C=at(i+1,j+1),D=at(i,j+1);
        m.quad(A,B,C,D,tone(blue,.84+.25*H(i,j)),M.tile);
        m.quad(C,D,add(D,0,0,-.105),add(C,0,0,-.105),tone(blue,.762),M.tile);
      }
      snowCap(m,(u,v)=>roof(-4.33+8.66*u,sg*v*3.624),(u,v)=>
        (o.snowy?.389:.162)+.173*v-.39*(1-v)+.168*cos(12*u+v*6)+
        .127*sin(19*u-v*3+sg)+.053*cos(57*u-v*13)+.107*sin(12*u-v*13),44,18);
      beam(m,roof(-4.46,sg*3.61),roof(4.46,sg*3.61),.166,walnut);
      for(let j=0;j<13;j++){
        const x=-4.29+j*.714;
        beam(m,add(roof(x,0),0,0,-.31),add(roof(x,sg*3.68),0,0,-.31),.106,oak);
      }
    }
    beam(m,[-4.51,0,17.75],[4.51,0,17.75],.207,red,M.tile);
    const peak=[1.47,.92,21.37];
    m.box(.53,-.03,14.71,2.41,1.88,17.78,'#ecd8ba',M.plaster);
    m.box(.421,-.17,17.591,2.519,1.987,17.848,walnut,M.plank);
    m.box(.382,-.24,17.85,2.557,2.041,17.991,red,M.plank);
    for(const sg of [-1,1]){
      const x=1.47+sg*.976;
      beam(m,[x,-.019,17.61],[x,1.903,17.61],.067,honey);
      beam(m,[x,-.027,17.62],[x,1.901,14.387],.074,walnut);
      beam(m,[x,1.901,14.364],[x,1.901,17.66],.094,walnut);
      beam(m,[x,1.901,17.498],[1.47,1.944,15.094],.061,walnut);
      beam(m,[x,1.903,14.659],[1.47,1.903,14.659],.091,walnut);
      for(let i=1;i<4;i++){
        const q=[x,-.02+i*.57,17.62];
        beam(m,q,add(q,0,0,-.827*i),.025,bronze);
      }
    }
    const seal=[1.47,1.947,16.177];
    m.disc(...seal,.482,'v',red,M.plank,16);
    hoop(m,add(seal,0,.023,0),.421,.035,brass);
    star(m,add(seal,0,.042,0),6,.385,ivory,M.metal);
    for(const sg of [-1,1])for(const end of [-1,1]){
      const x=peak[0]+.83*sg,y=peak[1]+.84*end;
      beam(m,[x,y,16.13],[x,y,20.98],.112,red);
      const q=[x,y,20.89];
      for(const p of [add(q,-sg*1.66,0,0),add(q,0,-end*1.68,0)]){
        beam(m,q,mid(q,p),.078,honey);
        beam(m,add(q,0,0,-1.12),mid(q,p,.302),.073,red);
      }
      for(const z of [18.087,20.386])turn(m,[x,y,z],[[.14,0],[.152,.087],[.123,.212]],brass,M.metal,8);
    }
    turn(m,[1.47,.92,18.23],[[.55,0],[.57,.17],[.43,.44],[.36,1.12],[.28,1.39],[.098,1.61],[.091,2.74]],brass,M.metal,14);
    m.ball(1.47,.92,18.1,.105,.26,bronze,M.metal,4,7);
    for(let j=0;j<4;j++){
      const a=TAU*j/4+.785,b=a+1.571,q=add(peak,0,0,2.76);
      m.tri(xyz(peak,a,1.87,-.52),xyz(peak,b,1.87,-.52),q,red,M.tile);
    }
    beam(m,[.4,.92,20.71],[2.57,.92,20.71],.11,walnut);
    beam(m,add(peak,0,0,2.41),add(peak,0,0,4.92),.051,bronze,M.metal);
    m.tri(add(peak,0,0,4.91),add(peak,0,0,3.52),add(peak,1.65,.31,4.07),red,M.cloth);
    // 水轮双环、榫接辐条与独立斜斗。中轴从左肩墙伸出，轮缘留出门洞。
    const axle=[-3.53,3.39,4.39],R=1.62;
    const pt=(a,r,y)=>add(axle,r*cos(a),y,r*K*sin(a));
    beam(m,add(axle,0,-1.42,0),add(axle,0,.71,0),.18,iron,M.metal);
    for(let j=0;j<20;j++){
      const a=TAU*j/20,b=TAU*(j+1)/20;
      for(const sg of [-1,1]){
        beam(m,pt(a,R,sg*.34),pt(b,R,sg*.34),.082,walnut);
        if(j%2===0)beam(m,add(axle,0,sg*.34,0),pt(a,R,sg*.34),.084,honey);
        beam(m,pt(a,R-.28,sg*.34),pt(b,R-.28,sg*.34),.042,copper,M.metal);
        if(sg===1)m.disc(...pt(a,R,.437),.039,'v',brass,M.metal,7);
      }
      const p=(t,y)=>pt(a+t*.12,R-.26+t*.43,y);
      m.quad(p(0,-.34),p(1,-.34),p(1,.34),p(0,.34),j%2?oak:honey,M.plank);
    }
    m.disc(axle[0],axle[1]+.45,axle[2],.33,'v',red,M.metal,12);
    hoop(m,add(axle,0,.483,0),.246,.034,brass);
    for(const sg of [-1,1])beam(m,[-3.95+sg*.35,-3.13,9.71],[-3.95+sg*.35,3.28,9.07],.127,walnut);
    m.quad([-4.31,-3.13,9.531],[-3.59,-3.13,9.531],[-3.59,3.25,8.897],[-4.31,3.25,8.897],walnut,M.plank);
    for(let j=0;j<5;j++){
      const q=[-4.215+.137*j,3.32,8.988];
      arc(m,q,add(q,0,.192,-.304),add(q,.037*sin(j),.172,-.854-H(j,77)*.62),
        .047,.017,j%2?'#aee2dc':'#88b7c3',M.water,4,6);
    }
    m.quad([-4.3,-3.13,9.64],[-3.6,-3.13,9.64],[-3.6,3.28,9],[-4.3,3.28,9],'#83b6bc',M.water);
    m.quad([-4.3,3.28,9],[-3.6,3.28,9],[-3.66,3.39,8.18],[-4.21,3.4,8.13],'#a8d8e3',M.water);
    for(const y of [-2.81,2.43]){
      const x=-4.14;
      beam(m,[x,y,floor(x,y)],[x,y,9.42],.112,walnut);
    }
    // 正立面檐下悬挂磨轮木牌和厚围巾。
    const emblem=[2.53,3.14,8.78];
    m.disc(...emblem,.52,'v',red,M.plank,18);
    hoop(m,add(emblem,0,.022,0),.41,.044,ivory);
    star(m,add(emblem,0,.028,0),8,.357,ivory,M.flat);
    for(const sg of [-1,1]){
      const p=[sg*1.53,3.23,8.2];
      beam(m,add(p,0,0,1.67),add(p,0,.16,.6),.04,bronze,M.metal);
      pendant(m,p,9.36,red,ivory,.86);
    }
    // 水轮轴穿过西侧山墙，木齿轮副带动后墙的辊轴。每个齿面随轮缘转向。
    const axleEnd=[-3.464,-2.18,4.39];
    beam(m,[-3.53,2.39,4.39],axleEnd,.153,bronze,M.metal);
    for(const y of [-2.26,.53,2.54]){
      m.box(-3.806,y-.145,2.426,-3.174,y+.141,4.99,walnut,M.plank);
      beam(m,[-3.491,y,2.89],[-3.467,y,1.071],.131,walnut);
    }
    const gear=(p,r,n)=>{
      const at=(a,d,v=0)=>add(p,d*cos(a),v,K*d*sin(a));
      const next=TAU/n;
      for(let i=0;i<n;i++){
        const a=next*i;
        for(let j=0;j<4;j++){
          const u=a+j*next/4,v=u+next/4,R=r+(j===1||j===2?.076:0),S=r+(j===0||j===1?.076:0);
          const A=at(u,R,.091),B=at(v,S,.091);
          m.quad(A,B,at(v,r-.138,.091),at(u,r-.138,.091),i%2?oak:honey,M.plank);
          m.quad(A,B,at(v,S,-.105),at(u,R,-.105),walnut,M.plank);
        }
        if(i%3===0){
          beam(m,p,at(a,r-.035),.068,honey);
          m.disc(...at(a,r-.076,.096),.027,'v',brass,M.metal,7);
        }
      }
      beam(m,add(p,0,-.644,0),add(p,0,.11,0),.147,bronze,M.metal);
      m.disc(...add(p,0,.133,0),.127,'v',brass,M.metal,9);
      m.disc(...add(p,0,.142,0),.071,'v',iron,M.metal,6);
    };
    for(const h of [5.646,8.427])m.box(-3.316,-2.638,h-.133,1.557,-2.485,h+.149,walnut,M.plank);
    for(const x of [-2.521,-1.047,.289,.964]){
      m.box(x-.103,-2.567,5.648,x+.103,-2.416,8.54,oak,M.plank);
    }
    gear([-2.447,-2.053,6.836],.578,15);
    gear([-1.033,-2.053,7.293],.792,21);
    gear([.354,-2.053,6.689],.526,15);
    for(const sd of [-1,1]){
      beam(m,add(axleEnd,sd*.23,0,-sd*.531),[-2.447+sd*.327,-2.11,6.836-sd*.794],.029,iron,M.metal);
    }
    // 进料斗从方形口收至磨眼，上下磨片以铁箍固定，出粉嘴接入下方木盘。
    const stoneP=[-2.251,.127,.16];
    turn(m,stoneP,[[.91,0],[.937,.41],[.691,.57],[.697,1.053],[.939,1.113],[.962,1.403]],oak,M.plank,17);
    for(let j=0;j<2;j++){
      const q=add(stoneP,0,0,1.398+j*.766);
      turn(m,q,[[.756,0],[.829,.071],[.838,.671],[.772,.759]],j?'#af9d89':'#8e8073',M.rock,21);
      turn(m,q,[[.854,.241],[.857,.452]],iron,M.metal,21,false);
      for(let i=0;i<12;i++)m.ball(...xyz(q,i*.524,.852,.346),.029,.065,brass,M.metal,3,6);
    }
    for(let i=0;i<26;i++){
      const a=i*TAU/26,q=add(stoneP,0,0,2.938);
      m.tri(xyz(q,a,.247),xyz(q,a+.229,.751),xyz(q,a+.264,.751),'#645449',M.rock);
    }
    for(const sd of [-1,1]){
      const q=add(stoneP,.747*sd,-.623,0);
      beam(m,q,add(q,0,0,5.893),.082,walnut);
      beam(m,add(q,0,0,5.301),add(q,0,1.298,5.301),.067,oak);
      beam(m,add(q,0,0,3.806),add(q,0,.971,5.307),.064,oak);
    }
    const hopper=t=>add(stoneP,0,-.046,3.026+t*2.738);
    turn(m,hopper(0),[[.107,0],[.122,.809],[.179,1.354]],bronze,M.metal,8);
    for(let i=0;i<4;i++){
      const point=(i,t)=>xyz(hopper(t),Math.PI*.25+TAU*i/4,lerp(.166,.971,(t-.457)/.543));
      const A=point(i,.457),B=point(i+1,.457),C=point(i+1,1),D=point(i,1);
      m.quad(A,B,C,D,i%2?oak:honey,M.plank);
      beam(m,A,D,.049,walnut);beam(m,C,D,.067,walnut);
      m.tri(point(i,.932),point(i+1,.932),hopper(.97),'#d8ad54',M.flat);
    }
    seeds(m,hopper(.927),.582,.207,'#e6bb67',93,33);
    for(const s of [-1,1])beam(m,add(stoneP,s*.137,.853,1.419),add(stoneP,s*.159,1.316,.961),.054,honey);
    m.quad(add(stoneP,-.136,.804,1.431),add(stoneP,.136,.804,1.431),
      add(stoneP,.156,1.32,.967),add(stoneP,-.156,1.32,.967),oak,M.plank);
    saucer(m,add(stoneP,0,1.434,0),.492,.681,honey,oak,M.plank);
    turn(m,add(stoneP,0,1.434,0),[[.284,.349],[.403,.569],[.206,.83],[.069,.926]],'#ead4ae',M.flat,12);
    // 桌上是布袋、秤盘和量勺。左侧束口，右边能看到粉面和斜插的木勺。
    bench(m,.81,-2.075,1.676,.543,3.341);
    const sack=(p,s,k)=>{
      const profile=[[.276,0],[.421,.241],[.398,1.246],[.318,1.527],[.146,1.769],[.123,1.824],[.245,2.121]];
      turn(m,p,profile.map(([r,h])=>[r*s,h*s]),k?'#ceb98b':'#d5a55e',M.cloth,12);
      turn(m,p,[[.148*s,1.756*s],[.161*s,1.856*s]],red,M.cloth,9);
      const mark=add(p,0,.418*s,.889*s);
      m.disc(...mark,.212*s,'v',red,M.cloth,13);
      star(m,add(mark,0,.016,0),6,.164*s,ivory,M.flat);
    };
    sack([-.385,-2.076,3.341],.824,1);sack([.396,-2.046,3.341],.876,0);
    const scale=[1.548,-2.075,3.341];
    turn(m,scale,[[.334,0],[.371,.149],[.284,.271],[.216,.759],[.123,.864],[.092,1.153]],blue,M.metal,12);
    const dial=add(scale,0,.295,.62);
    m.disc(...dial,.214,'v',ivory,M.flat,14);
    hoop(m,add(dial,0,.009,0),.219,.026,brass,M.metal,'y',15);
    beam(m,add(dial,0,.021,0),add(dial,.095,.021,.278),.012,red,M.metal);
    saucer(m,add(scale,0,0,1.118),.445,.318,copper,brass,M.metal);
    const sack2=[2.287,.391,.163];
    turn(m,sack2,[[.43,0],[.665,.42],[.693,1.812],[.581,2.718],[.603,2.862],
      [.542,2.933],[.536,2.611]],'#cdb686',M.cloth,15);
    turn(m,sack2,[[.524,2.593],[.36,2.735],[.124,2.839]],'#f7e5bc',M.flat,14);
    beam(m,add(sack2,-.061,0,2.597),add(sack2,.429,0,3.934),.048,oak);
    for(const h of [.583,.776,2.37])turn(m,sack2,[[h<2?.681:.631,h],[h<2?.695:.63,h+.076]],blue,M.cloth,15,false);
    m.disc(2.287,1.097,1.594,.264,'v',blue,M.cloth,18);
    star(m,[2.287,1.106,1.594],6,.193,ivory,M.flat);
    hungLamp(m,'mountain',10.86,red);
  }
  // 环拱砌块有前、后、内、外四面和两道砖缝。拱心保留真空隙。
  function arch(m,p,r,h,t,d,color,mat=M.stone,n=17){
    for(let i=0;i<n;i++){
      const a=(i+.013)*Math.PI/n,b=(i+.987)*Math.PI/n;
      const c=typeof color==='function'?color(i):tone(color,.91+.14*H(i,r));
      const q=(u,v,w)=>add(p,(r+u*t)*cos(v),w*d,(h+u*(t*K+(i===(n>>1)?.22:0)))*sin(v));
      const end=v=>[q(0,v,-1),q(0,v,1),q(1,v,1),q(1,v,-1)];
      const A=end(a),B=end(b);
      m.quad(...A,tone(c,.76),mat);m.quad(...B,tone(c,.74),mat);
      for(let j=0;j<4;j++){
        const k=(j+1)%4;
        m.quad(A[j],A[k],B[k],B[j],tone(c,[.81,1,1.08,.94][j]),mat);
      }
    }
  }
  function kiln(m,o,pk,floor){
    const stoneColor='#705358',ceramic='#b6673e',slate='#544e59',cinder='#41343c';
    // 开敞的石窑作坊。长条形岩板从拱顶插入两侧立柱，正面不封窗。
    paving(m,4.43,3.11,'#896e62',M.rock);
    for(const sg of [-1,1]){
      const x=sg*4.17;
      for(const end of [-1,1]){
        const y=end*2.92;
        for(let j=0;j<6;j++){
          const r=j===0?.51:j===5?.56:.42+.067*H(j,9);
          m.box(x-r,y-r,j*1.41,x+r,y+r,j*1.41+1.39,j%2?slate:stoneColor,M.rock);
        }
        for(const z of [1.43,6.88])m.box(x-.56,y-.5,z,x+.56,y+.5,z+.19,copper,M.metal);
      }
      for(const z of [.79,7.75])m.box(x-.29,-3.14,z,x+.29,3.14,z+.54,slate,M.stone);
      for(let j=0;j<5;j++){
        const x=sg*(4.31+H(sg,j)*.82),y=2.96-j*1.39;
        const r=.49+.19*H(j,0);
        stone(m,[x,y,floor(x,y)],r,.84+H(j,131)*1.2,j,strata.cave,'chips');
      }
    }
    for(const y of [-2.93,.11,2.93]){
      arch(m,[0,y,8.41],3.78,4.71,.81,.41,i=>i%4===1?'#96674e':i===9?'#af7857':slate,M.rock,19);
    }
    // 只铺左右两侧，穹顶中间让烟道穿出，并给拱券内侧留一线天光。
    for(const sg of [-1,1])for(let j=0;j<8;j++){
      const at=(i,y)=>[sg*4.51*cos(i*.147),y,8.38+6.47*sin(i*.147)];
      m.quad(at(j,-3.29),at(j+1,-3.29),at(j+1,3.29),at(j,3.29),tone(slate,.9+.15*H(sg,j)),M.rock);
      beam(m,at(j,-3.48),at(j,3.48),.058,j%2?iron:bronze,M.metal);
    }
    const p=[.21,-2.94,.16];
    // 胚体预留一条开口，明火与木炭都在炉腹内。铁带与拉坯轮的轴销均依实体直径定位。
    const profile=[[1.55,.16],[1.689,1.177],[1.66,4.13],[1.43,6.19],[1.11,7.55],[.57,8.47],[.54,9.43]];
    const at=(a,r,h)=>[p[0]+r*sin(a),p[1]+r*cos(a),h];
    const point=(i,j)=>{
      const [r,h]=profile[j];
      const gap=Math.asin(.763/r);
      const a=lerp(gap,TAU-gap,i/23);
      return at(a,r,h);
    };
    for(let j=0;j<3;j++)for(let i=0;i<23;i++){
      m.quad(point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1),
        tone(ceramic,.929+.11*H(i,j)),M.rock);
    }
    turn(m,[p[0],p[1],0],profile.slice(3),ceramic,M.rock,25,false);
    const radius=z=>{
      for(let i=1;i<profile.length;i++){
        const [r,a]=profile[i-1],[R,b]=profile[i];
        if(z<=b)return lerp(r,R,(z-a)/(b-a));
      }
      return .54;
    };
    const front=(x,h)=>[p[0]+x,p[1]+Math.sqrt(radius(h)**2-x*x),h];
    const mouth=[p[0],-1.134,2.94];
    const top=i=>front(.763*cos(i*Math.PI/14),2.94+1.904*sin(i*Math.PI/14));
    for(let i=0;i<14;i++){
      const a=top(i),b=top(i+1);
      m.quad(a,b,front(b[0]-p[0],6.19),front(a[0]-p[0],6.19),ceramic,M.rock);
      m.quad(a,b,[b[0],-2.284,b[2]],[a[0],-2.284,a[2]],cinder,M.rock);
      m.tri([p[0],-2.284,2.939],[b[0],-2.284,b[2]],[a[0],-2.284,a[2]],'#3f2022',M.rock);
    }
    for(const z of [1.11,3.814,5.727,7.613]){
      const r=radius(z)+.048,gap=z<4?.625:0;
      const pt=(t,d,h)=>at(lerp(gap,TAU-gap,t),r+d,z+h);
      for(let i=0;i<24;i++){
        const a=i/24,b=(i+1)/24;
        m.quad(pt(a,.026,0),pt(a,.009,.218),pt(b,.009,.218),pt(b,.026,0),iron,M.metal);
        if(i%2===1)m.ball(...pt(a,.032,.116),.051,.118,copper,M.metal,3,7);
        m.quad(pt(a,.009,.218),pt(b,.009,.218),pt(b,-.157,.222),pt(a,-.157,.222),bronze,M.metal);
      }
    }
    arch(m,mouth,.712,1.89,.253,.351,i=>i%2?'#765244':'#9d684b',M.stone,13);
    arch(m,add(mouth,0,.362,0),.711,1.89,.057,.031,i=>i%3?copper:brass,M.metal,13);
    for(const sg of [-1,1]){
      const x=p[0]+sg*.839;
      for(let i=0;i<3;i++){
        const z=.358+.861*i;
        m.box(x-.126,-1.622,z,x+.126,-.781,z+.851,i%2?'#805041':'#935441',M.stone);
      }
      const X=p[0]+sg*.763;
      m.box(X-.071,-2.303,.552,X+.071,-1.442,2.954,cinder,M.rock);
      for(const z of [1.04,2.695])beam(m,[x,-.789,z],[x,-.704,z],.071,bronze,M.metal);
    }
    m.box(p[0]-.857,-2.317,.496,p[0]+.857,-2.284,2.943,'#371e20',M.rock);
    m.box(p[0]-1.091,-2.413,.153,p[0]+1.091,-.629,.618,slate,M.rock);
    const fireAt=(i,j)=>[p[0]-.581+i*.163,-1.181-j*.226,.789];
    for(let j=0;j<4;j++)for(let i=0;i<8;i++){
      const q=fireAt(i,j),sd=i+j*7;
      stone(m,q,.119,.289+H(sd,i)*.179,sd,['#542a22','#b34825','#f98235'],'chips',i%3?M.rock:M.glow);
      if(j===1||j===3){
        const h=.761+H(sd,38)*1.858,lean=Math.cos(sd)*.112;
        turn(m,add(q,0,0,.181),[[.102,0],[.132,.27*h,'#ffba50'],[.073,.511*h,'#ed8134',lean],
          [.038,.763*h,'#e35824',lean*.472],[.008,h,'#c04023',lean*1.167]],'#ffdf89',M.glow,6);
      }
    }
    for(let i=0;i<9;i++){
      const x=p[0]-.656+i*.164;
      beam(m,[x,-.802,.764],[x,-.802,2.521],.023,iron,M.metal);
      m.disc(x,-.724,2.471,.025,'v',brass,M.metal,8);
    }
    for(const z of [.764,2.464])beam(m,[p[0]-.786,-.797,z],[p[0]+.786,-.797,z],.059,iron,M.metal);
    for(const sg of [-1,1]){
      const x=sg*1.031+p[0];
      beam(m,[x,-1.504,2.308],[x,-1.204,2.308],.051,bronze,M.metal);
      hoop(m,[x,-1.126,1.932],.184,.032,iron,M.metal,'y',15);
    }
    const rosette=[p[0],-1.424,6.564];
    m.disc(...rosette,.396,'v',iron,M.metal,19);
    hoop(m,add(rosette,0,.031,0),.361,.031,brass);
    star(m,add(rosette,0,.042,0),7,.272,copper,M.metal);
    tube(m,[[...add(p,0,0,8.71),.46],[.21,-2.94,10.72,.49],[-.28,-3.52,11.91,.46],
      [-.53,-3.87,12.63,.42],[-.53,-3.87,17.96,.42]],iron,M.metal,12);
    turn(m,[-.53,-3.87,17.31],[[.46,0],[.59,.44],[.62,.61],[.42,.65],[.38,.15]],copper,M.metal,12,false);
    // 右手的拉坯转盘，左侧晾陶架按实际器皿尺寸错层摆开。
    const wheel=[2.54,.23,.16];
    turn(m,wheel,[[.74,0],[.83,.46],[.83,.72],[.123,.81],[.13,2.72],[.73,2.79],[.74,3.06]],oak,M.plank,17);
    for(const r of [.32,.48,.69])hoop(m,add(wheel,0,0,3.08),r,.017,ivory,M.flat,'z',22);
    turn(m,add(wheel,0,0,3.061),[[.297,0],[.336,.12],[.369,1.361],[.459,1.713],[.443,1.831],
      [.393,1.841],[.383,1.749],[.322,.685]],'#bb7657',M.flat,19);
    for(let i=0;i<6;i++){
      const r=.344+.004*i;
      turn(m,add(wheel,0,0,3.381+i*.176),[[r,-.031],[r+.012,0],[r,.032]],'#ba6946',M.flat,18,false);
    }
    for(const z of [.172,2.702])turn(m,wheel,[[z<1?.848:.218,z],[z<1?.849:.213,z+.128]],bronze,M.metal,17,false);
    for(const x of [-3.763,-1.743])for(const y of [-1.989,-1.209]){
      beam(m,[x,y,.15],[x,y,7.663],.064,oak);
      for(const z of [1.051,5.417,7.473])turn(m,[x,y,z],[[.082,0],[.083,.116]],bronze,M.metal,7);
    }
    beam(m,[-3.763,-1.989,.921],[-1.743,-1.989,5.423],.051,walnut);
    beam(m,[-1.743,-1.989,.921],[-3.763,-1.989,5.423],.051,walnut);
    for(let j=0;j<3;j++){
      const z=1.1+j*2.17;
      m.box(-3.821,-2.097,z-.22,-1.638,-1.069,z,oak,M.plank);
      if(j===2){
        jar(m,[-3.201,-1.631,z],.319,1.891,teal,brass,1,1);
        jar(m,[-2.209,-1.566,z],.417,1.367,teal,ivory,3,0);
      }else if(j===1){
        for(let k=0;k<4;k++){
          const x=-3.417+k*.452,q=[x,-1.386,z];
          turn(m,q,[[.12,0],[.143,.11],[.187,.73],[.196,.83,ivory],[.159,.812],[.124,.139,walnut]],k%2?'#905643':'#b4683f',M.flat,10);
          hoop(m,add(q,0,0,.471),.168,.007,brass,M.metal,'z',11);
        }
      }else for(let k=0;k<2;k++)for(let i=0;i<4+k;i++)
        saucer(m,[-3.216+k*.949,-1.581,z+i*.168],.351+.022*i,.341,k?'#ad6341':'#89503f',ceramic);
    }
    tub(m,[-2.64,.81,.16],.63,1.84,12,true);
    for(let j=0;j<4;j++){
      const q=[-2.491,.852,1.066];
      beam(m,q,add(q,.34*(j-1),.228,2.41+H(j,61)),.037,honey);
    }
    beam(m,[-2.611,-1.24,11.86],[2.611,-1.24,11.86],.074,iron,M.metal);
    for(const s of [-1,1])beam(m,[s*2.597,-1.24,11.86],[s*3.49,-1.24,12.523],.064,iron,M.metal);
    hungLamp(m,'cave',11.86,copper,'#ffa44b');
  }
  // 物品的局部坐标和拾取编号沿用原工作台。靠近才可喝茶和读气象记录。
  function polarTable(m,south,pk){
    const back=-2.06,wood=walnut,trim='#285477',cream=ivory;
    const box=(x,y,a,X,Y,b,c,mt=M.plank)=>m.box(x,y,a,X,Y,b,c,mt);
    const rod=(x,y,a,b,r,R,c,mt=M.metal,n=10)=>m.cyl(x,y,a,b,r,R,c,mt,n);
    const span=(x,y,a,X,Y,b,r,c)=>beam(m,[x,y,a],[X,Y,b],r,c,M.metal);
    for(const x of [-1.37,1.37])for(const y of [back-.29,back+.29]){
      box(x-.09,y-.09,.15,x+.09,y+.09,3.48,south?trim:wood,south?M.metal:M.plank);
      if(south)for(const h of [.158,2.911])rod(x,y,h,h+.239,.144,.141,'#7897ad');
    }
    box(-1.67,back-.47,3.48,1.67,back+.47,3.79,south?'#95baca':'#b38050',south?M.metal:M.plank);
    if(!south){
      // 蜂蜜、果酱和茶壶放在木案上，墙上留一幅针叶林挂毯。
      box(-1.15,-2.85,5.84,1.15,-2.76,9.42,'#215851',M.cloth);
      for(const h of [5.84,9.42])span(-1.29,-2.73,h,1.29,-2.73,h,.046,brass);
      for(const s of [-1,1]){
        span(s*.919,-2.733,9.446,s*.766,-3.159,10.151,.023,bronze);
        for(let i=0;i<10;i++){
          const h=6.036+i*.342,x=s*1.046;
          m.tri([x,-2.749,h],[x,-2.749,h+.221],[x-s*.104,-2.748,h+.119],i%2?brass:cream,M.cloth);
        }
      }
      for(let i=0;i<14;i++){
        const x=-1.064+.163*i;
        beam(m,[x,-2.741,5.791],[x,-2.741,5.567-.096*H(i,27)],.014,i%2?brass:cream,M.cloth,.023,4);
      }
      for(const x of [-.65,0,.65])for(let i=0;i<3;i++){
        const h=6.25+i*.58+(x?0:.56),w=.39-i*.069;
        const y=-2.701+.019*i+(x===0?.068:0);
        m.tri([x-w,y,h],[x+w,y,h],[x,y,h+1.02],i%2?'#9ecda9':'#f7dfa1',M.cloth);
      }
      for(const [x,c] of [[-.754,brass],[.749,'#8bb8c1']])star(m,[x,-2.669,8.989],6,.149,c,M.cloth);
      for(let i=0;i<3;i++){
        const x=-1.271+i*.507,h=.796+.247*(i%2);
        const q=[x,back,3.79],tone=['#923335','#c2742a','#7c3456'][i];
        turn(m,q,[[.166,0],[.192,.074],[.198,h*.72],[.17,h*.844],[.161,h*.988]],tone,M.flat,13);
        turn(m,q,[[.197,.213],[.201,.547]],cream,M.cloth,13,false);
        turn(m,q,[[.199,h*.961],[.21,h+.058],[.198,h+.125]],i===1?walnut:brass,M.metal,13);
        m.disc(x,back+.202,4.163,.058,'v',tone,M.flat,8);
        m.tri([x,back+.213,4.257],[x+.029,back+.213,4.36],[x+.087,back+.213,4.353],teal,M.flat);
        if(i!==1){
          for(let j=0;j<10;j++){
            const a=TAU*j/10,b=TAU*(j+1)/10;
            m.tri(xyz(q,a,.181,h-.078),xyz(q,b,.181,h-.078),xyz(q,(a+b)*.5,.238,h-.219-.076*H(i,j)),
              j%2?cream:'#de8d6b',M.cloth);
          }
        }
      }
      saucer(m,[.164,-1.814,3.79],.177,.172,teal,brass);
      turn(m,[.164,-1.814,3.953],[[.09,0],[.091,.061],[.142,.313],[.121,.339],[.113,.286,'#845039']],ivory,M.flat,10);
      m.pk(pk.tea);
      m.ball(.8,back,4.35,.38,.68,'#568e80',M.metal,6,12);
      rod(.8,back,4.89,5.02,.29,.2,brass);
      rod(.8,back,5.02,5.18,.072,.06,wood);
      tube(m,[[1.022,back,4.217,.141],[1.196,back,4.342,.117],[1.308,back,4.681,.081],
        [1.419,back,4.886,.062],[1.515,back,4.912,.061],[1.532,back,4.926,.081,brass]],'#568e80',M.metal,10);
      for(const x of [.438,1.167])m.disc(x,back+.046,4.582,.061,'v',brass,M.metal,9);
      for(let i=0;i<10;i++){
        const p=j=>[.8+.37*Math.cos(j*Math.PI/10),back,4.58+1.04*Math.sin(j*Math.PI/10)];
        m.stem(p(i),p(i+1),.04,.04,wood,M.plank,5);
      }
      hoop(m,[.8,back+.37,4.35],.108,.016,brass,M.metal,'y',14);
      star(m,[.8,back+.389,4.36],6,.089,ivory);
      m.pk(pk.lmk);
    }else{
      // 气象记录仪、分层冰芯和样本箱。
      m.pk(pk.station);
      for(const x of [-1.21,1.21]){
        span(x,-2.761,6.084,x,-2.852,5.291,.042,trim);
        span(x,-2.852,5.291,x,-2.479,3.69,.043,trim);
      }
      box(-1.28,-2.91,5.85,1.28,-2.61,9.16,'#19364e',M.metal);
      box(-1.16,-2.61,6.18,1.16,-2.57,8.89,'#29607a',M.flat);
      for(let i=0;i<7;i++){
        const x=(i-3)*.322;
        box(x-.004,-2.565,6.31,x+.004,-2.561,8.72,'#5891a4',M.flat);
      }
      for(let i=0;i<5;i++){
        const z=6.39+.538*i;
        box(-1.016,-2.564,z-.009,1.016,-2.56,z+.009,'#6296af',M.flat);
      }
      for(let i=0;i<12;i++){
        const at=j=>[-1.07+j*.176,-2.54,7.44+.59*Math.sin(j*1.4)+.22*Math.cos(j*.7)];
        m.stem(at(i),at(i+1),.025,.025,'#87fcdb',M.glow,4);
      }
      for(let i=0;i<3;i++)box(-1+i*.24,-2.61,5.95,-.88+i*.24,-2.55,6.08,i?'#f5c265':'#80eff4',M.glow);
      for(const x of [-1.219,1.219])for(const h of [6.021,8.954])m.disc(x,-2.585,h,.027,'v',cream,M.metal,7);
      for(let i=0;i<4;i++){
        const x=.516+i*.176;
        m.disc(x,-2.587,5.991,.047,'v',i===2?'#d65f38':trim,M.metal,9);
      }
      for(let j=0;j<5;j++){
        const x=-1.03+j*.108;
        box(x,-2.582,9.019,x+.064,-2.574,9.051,'#73ced3',M.glow);
      }
      m.pk(pk.lmk);
      for(const x of [-1.37,1.37]){
        span(x,back-.29,.913,x,back+.29,.913,.055,trim);
        span(x,back+.29,3.31,x*.724,back+.29,3.458,.069,trim);
      }
      box(-1.524,-1.608,3.269,1.525,-1.572,3.557,trim,M.metal);
      for(let k=0;k<19;k++){
        const x=-1.299+k*.143;
        box(x,-1.564,3.353,x+.019,-1.548,3.479,'#142f42',M.metal);
      }
      box(-1.47,back-.34,3.79,.35,back+.3,4.03,trim,M.metal);
      for(let i=0;i<4;i++){
        const x=-1.21+i*.41,h=4.88+i*.21;
        rod(x,back,4.03,h,.134,.134,'#89dbe6',M.pice,8);
        for(const level of [4.28,4.52,h])rod(x,back,level,level+.085,.144,.144,level===h?'#dc743e':'#effbff',M.metal,8);
      }
      box(.55,back-.36,3.79,1.49,back+.33,4.97,'#d76e32',M.metal);
      box(.51,back-.39,4.93,1.53,back+.36,5.1,trim,M.metal);
      for(const x of [.73,1.31]){
        box(x-.05,back+.33,4.73,x+.05,back+.39,5.04,cream,M.metal);
        box(x-.046,back-.077,5.101,x+.046,back+.073,5.19,trim,M.metal);
        span(x,back,5.146,x,back,5.397,.034,trim);
      }
      span(.73,back,5.407,1.31,back,5.407,.043,trim);
      box(.732,back+.337,4.099,1.309,back+.341,4.461,'#eaf6f5',M.flat);
      for(let i=0;i<11;i++){
        const x=.769+i*.043;
        box(x,back+.343,4.154,x+.016+.014*H(i,14),back+.35,4.396,trim,M.flat);
      }
    }
  }
  function arcticLodge(m,o,pk){
    const brick='#dce9ed',pine='#7a4330',red='#af4133',sky='#a6c4db';
    // 半椭圆的雪块穹壳，逐层收小且灰缝交错，外皮分块、内壁完整挡风。
    const rings=[[3.89,-.11],[3.91,1.86],[3.85,3.9],[3.76,5.96],[3.64,7.83],[3.52,9.75],
      [3.32,11.14],[2.96,12.55],[2.51,13.66],[1.91,14.67],[1.16,15.26],[.48,15.47]];
    for(let j=0;j<rings.length-1;j++){
      const open=j<6,n=open?18:j<8?20:15,step=(open?TAU-1.04:TAU)/n;
      const edge=open?.52:0,offset=j%2?step*.49:0;
      for(let i=0;i<n+(open&&offset?1:0);i++){
        const a=open?max(edge,edge+i*step-offset):i*step-offset;
        const b=open?min(TAU-edge,edge+(i+1)*step-offset):(i+1)*step-offset;
        const at=(t,l,d=0,z=0)=>{
          const [r,h]=rings[j+l];
          return [sin(t)*(r+d),cos(t)*(r+d),h+z];
        };
        const c=mix('#ccdfea','#f8f8ee',.29+.67*H(j,i)),rr=H(j,i+21)*.045;
        m.quad(at(a,0,-.332),at(a,1,-.332),at(b,1,-.332),at(b,0,-.332),i%2?'#e5eeed':'#e3e8e4',M.snow);
        m.quad(at(a,0,-.061),at(a,1,-.061),at(b,1,-.061),at(b,0,-.061),sky,M.snow);
        const A=at(a+.004,0,rr,.025),B=at(b-.004,0,rr,.025),C=at(b-.004,1,rr,-.024),D=at(a+.004,1,rr,-.024);
        m.quad(A,B,C,D,c,M.snow);
        m.quad(A,D,at(a,1,-.333),at(a,0,-.333),brick,M.snow);
        m.quad(B,C,at(b,1,-.333),at(b,0,-.333),brick,M.snow);
        m.quad(C,D,at(a,1,-.334),at(b,1,-.334),brick,M.snow);
        if(j<2){
          m.quad(at(a,0,-.352),at(b,0,-.352),at(b,1,-.352),at(a,1,-.352),j?oak:pine,M.plank);
          beam(m,at(a,1,-.389),at(b,1,-.389),.042,j?honey:walnut);
        }
        if(j===0||j===3)m.quad(at(a,0,.049,.14),at(b,0,.049,.14),at(b,0,.036,.45),at(a,0,.036,.45),j?red:pine,M.cloth);
      }
    }
    turn(m,[0,0,15.37],[[.52,-.36],[.57,.14],[.29,.24]],brick,M.snow,15);
    m.cyl(0,0,-.17,.15,3.61,3.61,'#b17650',M.plank,32);
    // 隧道的棱木伸到主屋内。木槛齐地，冰挂全部留在门洞两边。
    for(const sg of [-1,1]){
      const x=sg*1.64;
      m.box(x-.29,2.72,.01,x+.29,4.31,8.01,brick,M.snow);
      for(const y of [3.12,4.33]){
        beam(m,[x,y,.01],[x,y,8.51],.213,pine,M.plank,.169,9);
        for(const z of [.43,6.94,7.68])m.cyl(x,y,z,z+.15,.239,.239,z>7?brass:red,M.metal,9);
      }
      const slope=(t,y)=>[sg*t*2.27,y,12.39-3.12*t];
      const A=slope(0,2.81),B=slope(0,4.74),C=slope(1,4.74),D=slope(1,2.81);
      m.quad(A,B,C,D,'#eaf2f0',M.snow);
      for(const side of [0,1])beam(m,side?B:A,side?C:D,.173,red);
      for(const side of [0,1])beam(m,side?A:D,side?B:C,.136,oak);
      for(let i=0;i<6;i++){
        const q=slope(.64+.067*i,4.78);
        beam(m,q,add(q,.017*sg,0,-.71-H(i,sg)*1.27),.085,sky,M.pice,.015,6);
      }
      beam(m,[x,4.32,7.52],[x,4.91,7.71],.047,bronze,M.metal);
      pendant(m,[x,4.83,6.76],7.77,red,'#ffb54a',.79);
    }
    arch(m,[0,3.48,8.02],1.35,2.32,.556,.876,'#e5edef',M.snow,13);
    arch(m,[0,4.375,8.02],1.39,2.29,.218,.103,pine,M.plank,13);
    // 门楣只填上缘三角，圆拱下的净空延伸到外侧。
    for(const y of [2.726,4.31]){
      for(let i=0;i<14;i++){
        const point=(i,top)=>{
          const x=(i/7-1)*1.761;
          const h=top?12.313-abs(x)*1.364:10.544-1.091*(x/1.761)**2;
          return [x,y,h];
        };
        m.quad(point(i,false),point(i+1,false),point(i+1,true),point(i,true),red,M.plank);
      }
    }
    star(m,[0,4.589,11.231],6,.237,ivory);
    beam(m,[0,4.251,11.189],[0,4.587,11.213],.062,pine);
    m.box(-1.49,2.31,-.12,1.49,4.34,.15,'#b17650',M.plank);
    for(let j=0;j<3;j++)for(let i=0;i<5-j;i++){
      const x=-4.27+i*.435+j*.22,z=.483+j*.91;
      beam(m,[x,2.61,z],[x,3.91,z],.216,pine,M.bark,.215,9);
      m.disc(x,3.923,z,.174,'v','#e4aa6a',M.plank,10);
      hoop(m,[x,3.936,z],.11,.011,pine,M.flat,'y',10);
    }
    // 铸铁暖炉旁收拢茶桶，真烟道贯穿穹壳与变径雨帽。
    const oven=[-2.42,-.29,.167];
    turn(m,oven,[[.51,0],[.61,.34],[.53,.47],[.52,3.12],[.58,3.26],[.58,3.46],[.21,3.58]],iron,M.metal);
    for(const h of [.618,2.918,3.109])turn(m,add(oven,0,0,h),[[.543,0],[.548,.09]],brass,M.metal,14,false);
    const hot=add(oven,.511,0,1.814);
    m.box(hot[0]-.188,hot[1]-.328,hot[2]-.823,hot[0]+.044,hot[1]+.328,hot[2]+.871,bronze,M.metal);
    m.box(hot[0]+.045,hot[1]-.268,hot[2]-.724,hot[0]+.066,hot[1]+.268,hot[2]+.687,'#ed7741',M.glow);
    for(let i=0;i<5;i++)beam(m,add(hot,.071,(i-2)*.104,-.776),add(hot,.078,(i-2)*.104,.712),.018,iron,M.metal,.022,6);
    beam(m,add(hot,.137,.348,.443),add(hot,.143,.352,-.347),.041,brass,M.metal);
    for(const h of [.442,-.347])beam(m,add(hot,.137,.348,h),add(hot,0,.234,h),.039,brass,M.metal);
    for(const z of [4.278,7.543,9.526])turn(m,add(oven,0,0,z),[[.217,0],[.239,.036],[.239,.111],[.217,.17]],bronze,M.metal,10);
    for(const h of [4.328,9.586])beam(m,add(oven,0,0,h),[-3.626,-.349,h],.047,bronze,M.metal);
    m.cyl(oven[0],oven[1],3.55,17.61,.213,.213,iron,M.metal,10);
    turn(m,add(oven,0,0,16.97),[[.24,0],[.37,.11],[.37,.31],[.23,.39],[.23,.99],[.48,1.14],[.12,1.69]],red,M.metal);
    polarTable(m,false,pk);
    // 狭长斜纹毯，织进与门楣相同的雪晶图案。炉旁一角留出耐热地砖。
    const weave=(x,y,h=.176)=>[x,y+.596,h];
    m.quad(weave(-1.066,-1.794),weave(1.066,-1.794),weave(1.066,1.794),weave(-1.066,1.794),red,M.cloth);
    for(const sd of [-1,1]){
      for(const d of [.712,.781,.923]){
        const p=(w,y)=>weave(sd*(d+w),y,.196);
        m.quad(p(0,-1.786),p(.048,-1.786),p(.048,1.786),p(0,1.786),d>.8?sky:ivory,M.cloth);
      }
      for(let i=0;i<16;i++){
        const x=(i-7.5)*.128;
        m.tri(weave(x-.059,sd*1.72,.204),weave(x+.059,sd*1.72,.204),weave(x,sd*1.946,.204),i%2?sky:ivory,M.cloth);
      }
    }
    for(let j=-1;j<=1;j++)for(let i=0;i<6;i++){
      const q=weave(0,j*1.079,.208),a=TAU*i/6+.524;
      beam(m,q,xyz(q,a,.473),.014,ivory,M.cloth,.016,4);
      for(const sd of [-1,1])beam(m,xyz(q,a,.263),xyz(q,a,.379,0,.108*sd),.013,ivory,M.cloth,.017,4);
    }
    // 挂在壁杆上的羊毛手套。拇指从掌根向外弯，织带和扣环跟随手套倾角。
    const left=[1.67,-2.576,8.33],right=[2.893,-1.023,8.33];
    beam(m,left,right,.071,oak);
    for(const q of [left,right])beam(m,q,add(q,.241,-.281,.024),.047,bronze,M.metal);
    for(const sd of [-1,1]){
      const start=mid(left,right,.496+sd*.164),p=add(start,-.103,.124,-1.89);
      const accent=sd<0?red:'#497d8e';
      arc(m,add(p,.06,.04,1.292),add(start,-.079,.068,.303),start,.027,.027,honey,M.cloth,5,6);
      turn(m,p,[[.041,-.193],[.157,-.065],[.196,.259],[.168,.875],[.131,.991],
        [.176,1.073,ivory],[.169,1.324,ivory]],accent,M.cloth,12);
      const x=.106*sd;
      tube(m,[[...add(p,x,0,.881),.091],[...add(p,x*1.897,.068,.649),.097],
        [...add(p,x*2.393,.082,.451),.061],[...add(p,x*2.449,.093,.391),.018]],accent,M.cloth,7,0,true);
      star(m,add(p,-.024,.187,.547),6,.108,ivory,M.cloth);
    }
    // 编篮中的劈柴露出横切面，篮沿与熏房的箍桶不同。
    const basket=[2.263,.629,.172];
    turn(m,basket,[[.523,0],[.612,.231],[.732,1.599],[.683,1.737],[.617,1.516],[.476,.291]],honey,M.pthatch,19);
    for(let i=0;i<15;i++){
      const a=TAU*i/15;
      beam(m,xyz(basket,a,.592,.202),xyz(basket,a,.719,1.599),.024,walnut);
    }
    for(const h of [.416,1.431,1.602]){
      const r=.611+h*.076;
      turn(m,add(basket,0,0,h),[[r,0],[r+.009,.086]],oak,M.plank,18,false);
    }
    for(let i=0;i<8;i++){
      const a=i*2.401,q=xyz(basket,a,.136+i*.046,.364);
      const p=xyz(q,a,.224,1.454+H(i,33)*1.174);
      beam(m,q,p,.116,pine,M.bark,.124,8);
      beam(m,p,add(p,0,0,.046),.113,ivory,M.plank,.111,8);
    }
    hungLamp(m,'snow',14.94,bronze,'#ffce72');
  }
  function weatherStation(m,o,pk,floor){
    const white='#e2edf0',orange='#e65c2b',steel='#386581',midnight='#223e59',ice='#a0d8eb';
    // 抗风外壳在上下角各切去一道斜面，门前的平台和室外观察窗朝向主路。
    const cut=[[2.93,.15],[3.83,2.38],[3.83,9.37],[2.97,11.69]];
    const side=(s,j,y)=>[s*cut[j][0],y,cut[j][1]];
    paving(m,3,2.95,'#9dbdc9',M.metal);
    for(const sg of [-1,1]){
      for(let i=0;i<3;i++){
        for(let j=0;j<8;j++){
          const a=-2.92+.733*j,b=a+.733;
          m.quad(side(sg,i,a),side(sg,i+1,a),side(sg,i+1,b),side(sg,i,b),i===0?steel:i===2?white:j<2||j>5?orange:white,M.metal);
        }
        for(const y of [-2.92,-1.42,.09,1.62,2.95]){
          beam(m,side(sg,i,y),side(sg,i+1,y),y===2.95?.119:.069,midnight,M.metal);
        }
        beam(m,side(sg,i,-2.91),side(sg,i,2.97),.083,orange,M.metal);
      }
      const panelEnd=(j,y,h)=>[sg*(j?3.82:1.43),y,h];
      for(const y of [-2.91,2.93]){
        for(const j of [0,2]){
          const a=side(sg,j,y),b=side(sg,j+1,y);
          m.quad([sg*1.39,y,a[2]],a,b,[sg*1.39,y,b[2]],j?white:steel,M.metal);
        }
        if(y<0)m.quad(panelEnd(0,y,2.38),panelEnd(0,y,9.37),panelEnd(1,y,9.37),panelEnd(1,y,2.38),white,M.metal);
        else{
          for(const [a,b,col,mat] of [[2.38,4.58,orange,M.metal],[4.58,8.41,ice,M.glass],[8.41,9.37,orange,M.metal]])
            m.quad(panelEnd(0,y,a),panelEnd(0,y,b),panelEnd(1,y,b),panelEnd(1,y,a),col,mat);
          for(const u of [1.58,3.67]){
            const x=sg*u;
            m.box(x-.17,y-.03,2.39,x+.17,y+.048,9.37,orange,M.metal);
          }
          for(const u of [1.74,2.61,3.51])beam(m,[sg*u,y,4.57],[sg*u,y,8.48],.074,midnight,M.metal);
          for(const z of [4.49,8.43])beam(m,[sg*1.61,y,z],[sg*3.6,y,z],.088,midnight,M.metal);
        }
      }
      // 门洞使用一对分段密封肋，橙色防滑坡面与冰面齐平。
      const x=sg*1.44;
      m.box(x-.137,2.81,.01,x+.137,3.53,9.54,midnight,M.metal);
      m.box(x-.146,3.47,.82,x+.146,3.58,8.91,orange,M.metal);
      for(let i=0;i<3;i++){
        const z=1.19+i*3.38;
        m.box(x-.164,3.44,z,x+.164,3.629,z+.38,white,M.metal);
      }
      m.box(x-.059,3.61,4.13,x+.059,3.66,6.43,'#96f1ff',M.glow);
      beam(m,[x,3.54,8.89],[x*1.67,3.14,11.2],.12,steel,M.metal);
      beam(m,[x,3.48,.23],[x,4.37,.14],.066,midnight,M.metal);
      for(const y of [-2.39,2.47]){
        const p=[sg*4.21,y,floor(sg*4.21,y)-.13],q=[sg*3.78,y,4.29];
        turn(m,p,[[.46,0],[.48,.34],[.34,.41],[.27,.7]],midnight,M.metal,8);
        beam(m,add(p,0,0,.47),q,.17,steel,M.metal);
        beam(m,mid(p,q,.325),mid(p,q,.63),.214,orange,M.metal);
        beam(m,mid(p,q,.27),[sg*3.06,y,.53],.084,midnight,M.metal);
      }
    }
    m.box(-1.44,-2.929,.09,1.44,-2.86,11.69,white,M.metal);
    m.box(-1.52,2.89,9.35,1.52,3.07,11.68,steel,M.metal);
    m.box(-1.73,2.69,9.41,1.73,3.78,9.96,orange,M.metal);
    for(const sg of [-1,1])m.box(sg*.81-.57,3.77,9.56,sg*.81+.57,3.8,9.84,'#ffedbb',M.glow);
    m.box(-2.97,-2.95,11.49,2.97,2.99,11.86,white,M.metal);
    for(const x of [-2.91,2.91])beam(m,[x,-2.91,11.76],[x,2.93,11.76],.153,orange,M.metal);
    for(let j=0;j<7;j++){
      const y=2.93+j*.205,h=.149-.019*j;
      m.box(-1.41,y,h-.13,1.41,y+.2,h,j%2?steel:orange,M.metal);
    }
    // 南极测风杆、分段风向袋和风杯。背面的防风索固定在露出雪面的支座上。
    const mast=[4.71,1.21,.01];
    m.cyl(...mast,15.11,.091,.063,midnight,M.metal,9);
    for(let j=0;j<7;j++)m.cyl(mast[0],mast[1],.28+j*1.84,1.21+j*1.84,.103,.092,j%2?white:orange,M.metal,9);
    beam(m,add(mast,0,0,11.13),[3.78,1.21,8.25],.047,steel,M.metal);
    const windsock=t=>add(mast,.27+t*2.86,.37*t,13.98-.47*t-1.37*t*t);
    for(let j=0;j<7;j++){
      const t=j/7,b=(j+1)/7;
      beam(m,windsock(t),windsock(b),.419-.282*t,j%2?white:orange,M.cloth,.419-.282*b,12);
    }
    for(const sg of [-1,1])beam(m,add(windsock(0),0,sg*.36,0),add(mast,0,0,14.39),.026,steel,M.metal);
    for(let j=0;j<3;j++){
      const p=add(mast,0,0,15.05),q=xyz(p,j*TAU/3,.47,0);
      beam(m,p,q,.023,midnight,M.metal);
      m.ball(...q,.124,.214,orange,M.metal,5,8);
    }
    // 倾斜的抛物面接收器，边缘有支杆伸向焦点。
    const base=[-1.82,-.42,11.88],center=add(base,-.13,0,3.76);
    turn(m,base,[[.64,0],[.61,.55],[.22,.77],[.21,3.89]],steel,M.metal,12);
    const dish=(u,r)=>{
      const t=TAU*u,x=r*1.69*cos(t),y=r*1.69*sin(t),z=.56*r*r;
      return add(center,x,.45*y+.892*z,K*(.45*z-.892*y));
    };
    panel(m,(u,v)=>dish(u,.07+v*.93),32,5,(i,j)=>j===4?ice:i%4?white:'#c0d3de',M.metal);
    const focus=add(center,0,1.42,1.54);
    for(let i=0;i<32;i++){
      const p=dish(i/32,1);
      beam(m,p,dish((i+1)/32,1),.045,steel,M.metal);
      if(i%8===4)beam(m,p,focus,.042,steel,M.metal);
    }
    m.ball(...focus,.18,.38,orange,M.metal,5,9);
    for(const sg of [-1,1]){
      const x=sg*2.68;
      m.box(x-.45,-2.59,.13,x+.45,-1.33,6.27,steel,M.metal);
      for(let j=0;j<4;j++){
        const z=.91+1.31*j;
        m.box(x-.36,-1.34,z,x+.36,-1.3,z+1.08,j%2?ice:white,M.metal);
        m.box(x-.14,-1.3,z+.66,x+.14,-1.23,z+.79,orange,M.metal);
        m.box(x-.172,-1.284,z+.204,x+.17,-1.256,z+.484,midnight,M.metal);
        m.box(x-.151,-1.25,z+.241,x+.148,-1.247,z+.442,'#ecf5df',M.flat);
        for(let i=0;i<=j;i++)m.box(x-.119+i*.067,-1.244,z+.291,x-.076+i*.067,-1.235,z+.387,steel,M.flat);
      }
      // 柜顶保温箱与温度表连在同一块面板上，橙色管线沿墙面进入壳顶。
      const face=[x,-1.691,6.931];
      m.box(x-.364,-2.485,6.265,x+.364,-1.697,7.472,midnight,M.metal);
      m.disc(...face,.189,'v',white,M.flat,16);
      hoop(m,add(face,0,.018,0),.195,.026,orange,M.metal,'y',16);
      beam(m,add(face,0,.033,0),add(face,sg*.119,.033,.209),.014,midnight,M.metal);
      for(let i=0;i<7;i++){
        const a=i*Math.PI/6,q=(r)=>add(face,cos(a)*r,.031,K*r*sin(a));
        beam(m,q(.143),q(.182),.008,i===0?orange:steel,M.flat,.006,4);
      }
      const side=sg*3.746;
      const plate=(x,y,z,d,h,c,mt=M.metal)=>m.box(x-.038,y-d,z-h,x+.038,y+d,z+h,c,mt);
      plate(side,.253,6.216,1.134,1.61,midnight);
      plate(side-sg*.044,.253,6.218,1.064,1.506,sg>0?steel:white);
      if(sg>0){
        for(let i=0;i<8;i++)plate(side-sg*.098,.253,5.031+i*.329,.928,.061,midnight);
        for(const y of [-.646,1.133])plate(side-sg*.119,y,6.198,.032,1.324,white);
      }else{
        for(let i=0;i<5;i++){
          const y=-.504+i*.306;
          plate(side-sg*.094,y,7.333,.118,.057,i%2?orange:steel);
          for(let j=0;j<4;j++)plate(side-sg*.098,y,6.903-j*.442,.11,.081,((i+2*j)%6===0)?orange:ice);
        }
      }
      const line=[...Array(5)].map((_,i)=>[sg*(2.59+.53*sin(i*.79)),-2.31-.26*cos(i*.79),5.94+i*1.29,.068]);
      tube(m,line,orange,M.metal,7);
      beam(m,line.at(-1),[sg*2.61,-2.09,11.61],.069,orange,M.metal);
    }
    for(const x of [-.99,.99])beam(m,[x,-2.91,7.09],[x,-2.67,7.09],.082,midnight,M.metal);
    polarTable(m,true,pk);
    hungLamp(m,'antarctic',11.55,steel,'#bbfaff');
  }
  function armillary(m,p,s){
    const stoneColor='#dfbc88',azure='#5286a4';
    const q=(x,y,z)=>add(p,x*s,y*s,z*s);
    turn(m,p,[[.98,-.31],[1,.16],[.76,.39],[.82,.63],[.54,.78],[.47,1.83],[.74,2.09],[.77,2.27]]
      .map(([r,h])=>[r*s,h*s]),stoneColor,M.stone,16);
    const center=q(0,0,5.87);
    m.ball(...center,s*.49,s*.49*K,azure,M.flat,8,13);
    beam(m,q(0,0,2.11),center,s*.081,bronze,M.metal);
    for(const [j,[u,v,r]] of [[1.43,.18,1.91],[.23,1.16,1.73],[-.56,1.23,1.53],[.17,.48,1.24]].entries()){
      const pt=t=>xyz(center,u,r*s*cos(t),K*r*s*sin(t)*sin(v),r*s*sin(t)*cos(v));
      for(let i=0;i<36;i++){
        const a=i*TAU/36,P=pt(a);
        beam(m,P,pt(a+TAU/36),s*(j?.041:.072),j%2?brass:bronze,M.metal,.039*s,5);
        if(i%3===1&&j===0)beam(m,P,mid(center,P,.83),.024*s,brass,M.metal);
        if(i===7+6*j)m.ball(...P,s*(.19-.031*j),s*K*(.19-.031*j),[ivory,teal,'#bb7858',brass][j],M.metal,5,8);
      }
    }
    for(let i=0;i<8;i++){
      const q=xyz(p,i*TAU/8,s*.545,1.24*s);
      m.ball(...q,.046*s,.142*s,brass,M.metal,3,6);
    }
  }
  function starRoof(m,p,r,h,n,tiles,snowy){
    // 瓦片沿圆锥顶的经线排布，屋檐略微向上翻卷。
    const at=(i,t,offset=0)=>xyz(p,i*TAU/n,r*(.041+.959*(1-t)**1.32)+offset,h*(t-.14*sin(t*Math.PI))+.16*cos(i*2.9)*(1-t));
    for(let i=0;i<n;i++){
      for(let j=0;j<8;j++){
        const a=j/8,b=(j+1)/8,d=.026+.016*H(i,j);
        const A=at(i,a,d),B=at(i+1,a,d),C=at(i+1,b),D=at(i,b);
        const c=tiles[Math.floor(H(i+24,j)*tiles.length)];
        m.quad(A,B,C,D,c,M.tile);
        m.quad(A,B,add(B,0,0,-.16),add(A,0,0,-.16),tone(c,.67),M.tile);
        if(i%5===0)beam(m,at(i,a,.048),at(i,b,.048),.038,brass,M.metal);
      }
      beam(m,at(i,0,.016),at(i+1,0,.016),.076,brass,M.metal);
      if(i%5===0){
        const A=at(i,0);
        beam(m,A,add(A,0,0,-.91),.025,bronze,M.metal);
        turn(m,add(A,0,0,-.87),[[.027,-.33],[.107,0],[.031,.47]],'#ffe094',M.glow,6);
      }
    }
    if(snowy)snowCap(m,(u,v)=>at(u*n,v*.538,.038),(u,v)=>
      .339+.109*sin(u*TAU*7-3*v)+.078*cos(u*TAU*11+5*v)-.64*v,n*2,8);
  }
  function observatory(m,o,pk,floor,at){
    const pearl='#ebdbbf',trim='#9f7352',tile=['#50558c','#574c83','#525a95','#405181'],window='#53a8bf';
    const n=24,wall=3.62,r=wall-.24;
    const point=(i,d,h)=>[d*sin(TAU*i/n),d*cos(TAU*i/n),h];
    m.cyl(0,0,-.14,.16,wall,wall,'#a48677',M.stone,n);
    for(let i=0;i<n;i++){
      const door=i<2||i>21,glass=!door&&i%3===1&&i!==10&&i!==13;
      const band=(a,b,d,c,mat)=>m.quad(point(i,d,a),point(i+1,d,a),point(i+1,d,b),point(i,d,b),c,mat);
      if(door){
        band(10.68,13.82,wall,pearl,M.stone);
        band(10.68,13.82,r,pearl,M.stone);
      }else{
        for(const d of [r,wall]){
          if(glass){
            band(.11,4.57,d,pearl,M.stone);band(10.68,13.81,d,pearl,M.stone);
            band(4.56,10.69,d,window,M.glass);
          }else band(.11,13.82,d,pearl,M.stone);
          band(.18,1.79,d===wall?d+.027:d-.027,trim,M.stone);
        }
        if(glass){
          for(const d of [wall+.019,r-.03]){
            const A=h=>point(i,d,h),B=h=>point(i+1,d,h),C=h=>mid(A(h),B(h));
            for(const p of [A,B]){
              beam(m,p(4.56),p(9.6),.092,trim,M.stone);
              beam(m,p(9.6),C(10.72),.084,trim,M.stone);
              beam(m,p(5.97),C(8.14),.033,brass,M.metal);
              beam(m,p(8.89),C(8.14),.032,brass,M.metal);
            }
            beam(m,A(4.57),B(4.57),.098,trim,M.stone);
            beam(m,C(4.57),C(10.75),.029,brass,M.metal);
            for(const sg of [-1,1]){
              const middle=C(8.16),q=mid(middle,sg<0?A(8.161):B(8.161),.32);
              m.tri(add(middle,0,0,.582),add(middle,0,0,-.583),q,sg>0?'#e7b564':'#f6d997',M.glow);
            }
          }
        }
      }
      for(const h of [1.79,11.21,12.94,13.38]){
        if(door&&h<10)continue;
        band(h,h+.159,wall+.052,h>13?brass:trim,M.stone);
      }
      if(i%3===0&&i!==0){
        const q=point(i,wall+.07,.09);
        turn(m,q,[[.48,0],[.49,.57],[.41,1.22],[.29,1.43],[.241,11.31],[.34,11.49],[.5,12.47],[.51,13.52]],
          trim,M.stone,10);
        for(const h of [1.49,11.23])m.cyl(q[0],q[1],h,h+.14,.366,.365,brass,M.metal,10);
        turn(m,point(i,3.99,11.94),[[.27,0],[.54,1.09],[.61,1.46]],trim,M.stone,8);
      }
    }
    // 星图厅的铜弧券、双色柱脚、真实窗洞和向外张开的书页形门花。
    for(const sg of [-1,1]){
      const x=sg*1.62,p=[x,3.245,.17];
      turn(m,p,[[.39,0],[.43,.32],[.37,.77],[.37,1.28],[.23,1.63],[.218,8.06],[.319,8.24],[.36,8.57]],trim,M.stone,12);
      for(const h of [1.71,7.72])m.cyl(x,3.245,h,h+.29,.281,.292,brass,M.metal,12);
      beam(m,[x,3.28,8.12],[x,3.84,8.18],.043,bronze,M.metal);
      pendant(m,[x,3.76,7.13],8.29,bronze,'#ffdf86',.78);
    }
    arch(m,[0,3.28,8.61],1.39,2.98,.469,.364,i=>i%2?trim:'#c49765',M.stone,17);
    arch(m,[0,3.677,8.61],1.451,3.19,.079,.038,brass,M.metal,17);
    const center=[0,3.721,12.24];
    m.disc(...center,.589,'v',tile[0],M.metal,24);
    star(m,add(center,0,.044,0),8,.504,brass);
    hoop(m,add(center,0,.058,0),.544,.027,ivory);
    // 高窗小阁接在收分的屋面上，塔尖以弯月收尾。
    turn(m,[0,0,13.52],[[3.75,-.19],[3.91,.21],[4.29,.41],[4.48,.62]],trim,M.stone,32);
    starRoof(m,[0,0,14.21],4.87,8.35,40,tile,o.snowy);
    turn(m,[0,0,17.98],[[1.66,0],[1.53,.85],[1.43,1.04],[1.43,4.88],[1.62,5.1],[1.77,5.4]],pearl,M.stone,20);
    for(let j=0;j<10;j++){
      const a=TAU*j/10,A=xyz([0,0,18.99],a,1.443);
      beam(m,A,add(A,0,0,3.83),.113,trim,M.stone);
      const u=xyz([0,0,19.61],a+.314,1.438),t=add(u,0,0,2.5);
      beam(m,u,t,.177,'#ffe1a3',M.glow,.178,8);
    }
    starRoof(m,[0,0,23.27],2.3,7.21,25,['#357680','#2b666b','#405e79'],o.snowy);
    turn(m,[0,0,30.07],[[.12,0],[.22,.34],[.28,.73],[.18,1.07],[.073,1.43],[.057,2.29]],brass,M.metal);
    const peak=[0,0,33.67];
    for(let j=0;j<23;j++){
      const q=(i,d)=>{const a=.81+i*(TAU-1.62)/23;return add(peak,.98*cos(a)+d*.394,0,2.44*sin(a)*(1-d*.12));};
      m.quad(q(j,0),q(j+1,0),q(j+1,1),q(j,1),brass,M.metal);
    }
    star(m,add(peak,.49,0,.08),5,.37,'#ffeaa9',M.glow,Math.PI*.5);
    // 装订册错开高度，书脊包到书页前缘。卷筒与平放的线装册留出三个空档。
    for(const sg of [-1,1]){
      const x=sg*1.681;
      for(const end of [-1,1]){
        const edge=x+end*.689;
        beam(m,[edge,-2.042,.174],[edge,-2.042,9.017],.072,walnut);
        turn(m,[edge,-2.042,8.828],[[.104,0],[.118,.112],[.059,.211],[.096,.284],[.04,.523]],brass,M.metal,9);
        for(let j=0;j<3;j++){
          const z=2.794+j*2.125;
          beam(m,[edge,-2.046,z-.674],[edge-end*.229,-2.021,z-.162],.032,bronze,M.metal);
        }
      }
      for(let j=0;j<4;j++){
        const z=.713+j*2.127;
        m.box(x-.782,-2.406,z-.19,x+.783,-1.899,z,oak,M.plank);
        m.box(x-.773,-1.906,z-.139,x+.77,-1.887,z-.112,honey,M.plank);
        const seed=j*53+129*sg;
        if(j===2&&sg<0||j===1&&sg>0){
          for(let i=0;i<5;i++){
            const p=[x-.316+(i%3)*.316+.16*(i>2),-1.816,z+.352+.666*(i>2)];
            beam(m,p,add(p,0,-.764,0),.141,i%2?'#d7b27b':ivory,M.flat,.141,9);
            m.disc(...add(p,0,.005,0),.123,'v',ivory,M.flat,11);
            hoop(m,add(p,0,.009,0),.082,.017,honey,M.flat,'y',11);
            beam(m,add(p,0,-.108,0),add(p,0,-.049,0),.147,teal,M.cloth,.148,9);
          }
          continue;
        }
        if(j===3&&sg>0){
          for(let i=0;i<4;i++){
            const u=x+.086*sin(i*2.24),h=z+i*.387;
            const c=[teal,walnut,tile[0],'#a45347'][i];
            m.box(u-.481,-2.383,h+.061,u+.481,-1.91,h+.326,'#eed7ae',M.flat);
            for(const t of [0,.325])m.box(u-.529,-2.41,h+t,u+.531,-1.863,h+t+.063,c,M.cloth);
            m.box(u-.51,-2.41,h,u-.482,-1.891,h+.382,c,M.cloth);
          }
          continue;
        }
        let cursor=x-.607;
        for(let i=0;i<9;i++){
          const w=.121+.135*H(i,seed),h=1.036+.696*H(seed,i),y=-1.916+.066*H(seed+1,i);
          const u=cursor+.5*w;
          if(cursor+w>x+.618)break;
          const col=['#635a93','#943c48',teal,walnut,'#3e586a'][Math.floor(H(seed,i+32)*5)];
          m.box(cursor+.019,-2.294,z+.062,cursor+w-.016,y-.059,z+h-.086,'#e9d8aa',M.flat);
          for(const b of [cursor,cursor+w-.017])m.box(b,-2.319,z,b+.017,y,z+h,col,M.cloth);
          const at=(a,t)=>[u+w*.51*cos(a),y+.032*sin(a),z+t];
          for(let k=0;k<5;k++){
            const a=k*Math.PI/5,b=(k+1)*Math.PI/5;
            m.quad(at(a,0),at(b,0),at(b,h),at(a,h),col,M.cloth);
            for(const s of [h-.164,.203])m.quad(...[at(a,s),at(b,s),at(b,s+.051),at(a,s+.051)].map(q=>add(q,0,.009,0)),brass,M.metal);
          }
          if(w>.19)star(m,[u,y+.043,z+h*.544],5,.053,brass);
          cursor+=w+.016;
        }
      }
    }
    // 计时盘刻出二十四节气，沿不同轨道分布月相、星体和指针。铜轴连到圆塔背墙。
    const clock=[0,-2.789,7.187],sky='#34466d';
    const hand=(a,r,d=0)=>add(clock,r*cos(a),d,r*K*sin(a));
    beam(m,add(clock,0,-.571,0),clock,.219,walnut);
    m.disc(...clock,1.067,'v',sky,M.flat,40);
    for(const r of [.376,.774,.916,1.041])hoop(m,add(clock,0,.019,0),r,r>1?.038:.009,brass,M.metal,'y',48);
    for(let i=0;i<24;i++){
      const a=TAU*i/24;
      beam(m,hand(a,i%3?.813:.769,.035),hand(a,.923,.035),.009,brass,M.metal,.012,4);
      if(i%3===0)star(m,hand(a,.613,.038),6,.061,ivory,M.glow);
      else m.disc(...hand(a,.974,.046),.016,'v',brass,M.metal,7);
    }
    for(const [a,r,w,c] of [[.929,.869,.035,brass],[-2.419,.713,.046,ivory]]){
      m.quad(hand(a,-.212,.075),hand(a+.11,w*6,.075),hand(a,r,.075),hand(a-.11,w*6,.075),c,M.metal);
    }
    m.ball(...add(clock,0,.081,0),.094,.236,'#edb867',M.metal,5,9);
    bench(m,0,-1.687,.896,.516,3.713);
    for(const sg of [-1,1]){
      const at=(u,v,z=0)=>[sg*u*.572-.111,-1.679+(v-.5)*.712,3.991+sin(u*3.113)*.161-.201*v+z];
      panel(m,(u,v)=>at(u,v,-.162),12,3,walnut,M.cloth);
      panel(m,(u,v)=>at(u,v),12,3,ivory,M.flat);
      for(const j of [0,1])panel(m,(u,v)=>at(u,j,-v*.161),12,1,'#dac69e',M.flat);
      panel(m,(u,v)=>at(1,u,-v*.161),4,1,'#dfc7a3',M.flat);
      const ink=sg>0?sky:trim;
      for(let j=0;j<6;j++){
        const v=.131+j*.143,u=.731+H(j,sg)*.117;
        for(let k=0;k<7;k++){
          const t=.171+k*u/8;
          if(sg<0&&j<4&&k<4)continue;
          beam(m,at(t,v,.022),at(t+.078,v,.022),.006,ink,M.flat,.007,3);
        }
      }
      if(sg<0)for(let k=0;k<5;k++){
        const q=at(.176+H(k,341)*.314,.217+.29*H(k,99),.018);
        m.ball(...q,.016,.036,sky,M.flat,3,6);
      }
    }
    const well=[.667,-1.768,3.713];
    turn(m,well,[[.112,0],[.148,.243],[.104,.319],[.103,.388,brass],[.064,.381],[.059,.301]],sky,M.metal,10);
    const nib=add(well,0,0,.311),tip=add(nib,.326,.022,1.704);
    beam(m,nib,tip,.012,honey,M.flat,.006,4);
    for(let i=0;i<11;i++){
      const t=.198+i*.072,w=.126*sin(Math.PI*t);
      m.quad(mid(nib,tip,t),mid(nib,tip,t+.072),add(mid(nib,tip,t+.136),-w,0,.051),
        add(mid(nib,tip,t+.061),-w,0,.036),i%2?ivory:'#f3ce88',M.flat);
      m.tri(mid(nib,tip,t),mid(nib,tip,t+.111),add(mid(nib,tip,t+.079),w,0,.033),ivory,M.flat);
    }
    // 望远镜从三脚架向西侧的高窗倾斜。右侧放空以利转身。
    const pivot=[-2.211,.386,6.153],aim=t=>add(pivot,-.843*t,.646*t,1.747*t);
    for(let j=0;j<3;j++){
      const p=xyz(pivot,j*TAU/3+.291,.756,-5.991);
      beam(m,p,pivot,.074,oak,M.plank,.088);beam(m,mid(p,pivot,.472),add(pivot,0,0,-3.423),.037,bronze,M.metal);
    }
    m.ball(...pivot,.231,.557,bronze,M.metal,6,9);
    for(let j=0;j<4;j++){
      const a=j*.485-.934,r=.091+j*.058;
      beam(m,aim(a),aim(a+.491),r,j%2?sky:bronze,M.metal,r+.032,14);
      beam(m,aim(a+.379),aim(a+.481),r+.042,brass,M.metal,r+.047,14);
    }
    beam(m,aim(-.936),aim(-1.056),.145,walnut,M.metal,.152,14);
    beam(m,aim(-1.055),aim(-1.074),.117,window,M.glass,.116,13);
    const seal=[0,.712,.189];
    m.cyl(0,.712,.159,.179,1.381,1.381,sky,M.stone,48);
    for(const r of [.357,1.029,1.263])hoop(m,seal,r,.017,brass,M.metal,'z',48);
    for(let i=0;i<12;i++){
      const a=TAU*i/12;
      m.tri(xyz(seal,a,.152,.011),xyz(seal,a+.163,.887,.011),xyz(seal,a+.347,.207,.011),i%2?ivory:'#aca2e7',M.flat);
      m.cyl(...xyz(seal,a,1.148,.011),.232,.034,.034,brass,M.metal,7);
    }
    hungLamp(m,'academy',13.58,brass,'#ffdc8c');
    // 保留林间原有露天浑仪。台座依地形落脚，不改变树林和居民坐标。
    const u=15-at.u,v=23-at.v,q=[u,v,floor(u,v)];
    turn(m,q,[[2.29,-1.46],[2.31,.08],[2.14,.23],[1.98,.42]],'#cfb690',M.stone,24);
    armillary(m,add(q,0,0,.42),1.08);
  }
  // 菌床的子实体近在眼前，单独制作弯曲菌柄、菌环、伞缘、伞褶和顶面的浅色斑。
  function sporeFruit(m,p,s,sd,young=false){
    const a=H(sd,53)*TAU,lean=(.04+.13*H(sd,3))*s*(young?.45:1);
    const cap=xyz(p,a,lean,(.81+.49*H(sd,8))*s);
    const v=H(sd,21),hue=young?'#8de2d8':v<.28?'#d1875c':v<.61?'#ae709c':'#b34e66';
    const width=(.18+.158*H(sd,17))*s,rise=(.18+.421*H(sd,19))*s;
    const stem=[[...add(p,0,0,-.031),.11*s],[...xyz(p,a+.73,lean*.887,.223*s),.091*s],
      [...xyz(mid(p,cap,.581),a,-.072*s),.056*s],[...cap,.051*s]];
    tube(m,stem,'#edcdb3',M.flat,7,.031);
    const collar=mid(stem[2],cap,.51);
    turn(m,collar,[[.108*s,-.021*s],[.114*s,.056*s],[.049*s,.167*s]],'#e0b79d',M.flat,9);
    const at=(i,t,h)=>{
      const b=i*TAU/13,offset=.113*sin(4*b+sd)+.081*sin(2*b);
      return xyz(cap,b,width*t*(1+offset),rise*(h+(offset-.031)*t*t));
    };
    const rim=young?'#c6ffea':'#efc795';
    for(let i=0;i<13;i++){
      const l=at(i,.886,-.289),r=at(i+1,.886,-.289),A=at(i,1,-.104),B=at(i+1,1,-.104);
      m.tri(add(cap,0,0,-.103*s),l,r,i%2?'#98808c':'#d39a7d',M.flat);
      m.tri(l,at(i,.207,-.103),at(i+.006,.789,-.488),rim,M.flat);
      m.quad(l,r,B,A,rim,young?M.glow:M.flat);
      const c=at(i,.774,.541),d=at(i+1,.774,.541);
      m.quad(A,B,d,c,tone(hue,.96+.096*H(i,sd)),M.flat);
      m.tri(c,d,add(cap,0,0,rise),tone(hue,1.091),young?M.glow:M.flat);
      if((i+sd)%3===0){
        const q=at(i,.498,.742);
        m.ball(...q,.026*s,.038*s,rim,M.flat,3,5);
      }
    }
  }
  function nursery(m,o,pk,floor){
    const trunk='#694663',heart='#bc886d',purple='#775d93',cyan='#74c9bd',coral='#d084a9';
    // 树根绕过操作区，在中央上方合拢，扭转的木纹接到菌伞的放射伞褶。
    const hub=[.46,-.27,15.4],rim=t=>1+.071*cos(t*7)+.055*sin(t*4);
    const canopy=(a,t,delta=0)=>{
      const r=rim(a)*t,f=.17*sin(a*14)*t;
      return add(hub,r*5.37*cos(a),r*3.87*sin(a),delta-3.41*t*t+1.08*t*cos(7*a)+f);
    };
    for(let j=0;j<6;j++){
      const a=TAU*j/6,dx=3.91*cos(a),dy=2.39*sin(a),p=[dx,dy,floor(dx,dy)-.31],b=canopy(a,.53,-.29);
      // 沿入口两边外偏，避开身高和回转范围。
      const A=add(p,.43*cos(a),.59*sin(a),3.72),B=add(A,-.17*sin(a),-.34*cos(a),3.17),C=canopy(a,.66,-2.12);
      tube(m,[[...p,.51],[...A,.286],[...B,.21],[...C,.177],[...b,.24]],trunk,M.bark,10,.13);
      for(let i=0;i<3;i++){
        const u=a+(i-1)*.81,d=1.05+H(i,j)*.56,x=p[0]+cos(u)*d,y=p[1]+sin(u)*d;
        const tip=[x,y,floor(x,y)-.12];
        arc(m,A,xyz(p,u,.41,.41),tip,.174,.064,trunk,M.bark,6,7);
      }
      for(let i=0;i<4;i++){
        const dir=a+1.226*i;
        const q=xyz(mid(A,B,i*.225),dir,.239);
        const r=.213+H(i,j+11)*.213;
        turn(m,q,[[.099,-.31],[r*.848,-.116],[r,.035,cyan],[r*.844,.146],[.069,.34]],i%2?coral:purple,M.flat,11);
        hoop(m,add(q,0,0,.026),r*.987,.019,cyan,M.glow,'z',13);
        for(let k=0;k<7;k++){
          const t=dir+(k-3)*.44;
          m.tri(add(q,0,0,-.292),xyz(q,t,r*.891,-.043),xyz(q,t,r*.637,-.203),heart,M.flat);
        }
      }
    }
    const n=56;
    for(let i=0;i<n;i++){
      const a=i*TAU/n,b=(i+1)*TAU/n;
      for(let j=0;j<8;j++){
        const t=j*.125,l=t+.125,A=canopy(a,t),B=canopy(b,t),C=canopy(b,l),D=canopy(a,l);
        const tint=mix(j%3===1?'#795e9d':'#826092','#bf7dae',.58*(1-l)+.2*sin(7*a));
        if(!j)m.tri(hub,C,D,tint,M.flat);else m.quad(A,B,C,D,tint,M.flat);
        const rib=(x,k)=>canopy(x,k,-.56*(1-k)-.4);
        if(i%2===0){
          m.quad(A,D,rib(a,l),rib(a,t),j%2?purple:'#9774af',M.flat);
          beam(m,rib(a,t),rib(a,l),.043,i%4?coral:cyan,i%4?M.flat:M.glow,.034,4);
        }
        if(j===7){
          m.quad(D,C,rib(b,1),rib(a,1),i%2?coral:purple,M.flat);
          beam(m,rib(a,1),rib(b,1),.076,cyan,M.glow,.067,5);
        }
      }
      // 靠近出入口的菌丝缩短，其他位置垂低并结成发亮的孢囊。
      if(i%2===0){
        const q=canopy(a,.984,-.27),short=abs(q[0])<1.66&&q[1]>.17;
        const len=short?.54:1.36+H(i,23)*3.84,t=add(q,.28*sin(i),.36*cos(i),-len);
        arc(m,q,add(mid(q,t),.16,-.2,-.16),t,.031,.02,purple,M.flat,4,6);
        turn(m,t,[[.027,-.52],[.127,-.29],[.142,-.03],[.039,.34]],i%4?cyan:'#e2a3df',M.glow,7);
      }
    }
    // 伞柄上生出二次菌盖和脊状菌丝，微光由近到远减弱。
    const tip=add(hub,0,0,1.48);
    turn(m,hub,[[1.14,-.01],[1,.49],[.78,.57],[.53,1.04],[.47,1.71]],purple,M.flat,18);
    for(let j=0;j<5;j++){
      const a=TAU*j/5,p=xyz(tip,a,.38,-.44),q=xyz(tip,a,.79+H(j,6),.81+H(j,17)*2.78);
      arc(m,p,add(mid(p,q),0,0,-1.26),q,.174,.094,purple,M.bark,8,8);
      turn(m,q,[[.12,-.27],[.78,-.08],[.87,.22,coral],[.64,.91],[.33,1.38],[.061,1.6]],j%2?purple:cyan,M.flat,13);
      hoop(m,add(q,0,0,.13),.854,.056,cyan,M.glow,'z',16);
    }
    // 段木床架从切口看得到年轮和树皮，培养瓶置于后墙工作台。
    for(const sg of [-1,1]){
      for(const y of [-1.12,1.26])beam(m,[sg*1.49,y,.17],[sg*3.46,y,.17],.19,walnut);
      for(let j=0;j<2;j++)for(let i=0;i<3-j;i++){
        const x=sg*(1.76+.641*i+.32*j),z=1.12+1.28*j;
        const a=[x,-1.66,z],b=[x,1.78+H(i,j)*.18,z];
        beam(m,a,b,.327,trunk,M.bark,.339,12);
        m.disc(...add(b,0,.016,0),.288,'v',heart,M.plank,14);
        for(let k=0;k<3;k++)hoop(m,add(b,0,.029+.002*k,0),.069+.074*k,.009,k%2?walnut:oak,M.flat,'y',14);
        if(j)for(let k=0;k<6;k++){
          const seed=i*136+k+sg*56+134,q=add(mid(a,b,k*.154+.059),.112*cos(k+seed),0,.721);
          const s=.553+.526*H(seed,sg);
          sporeFruit(m,q,s,seed,k%4===2);
          if(k%3===1)sporeFruit(m,add(q,.146,.171,-.108),s*.477,seed+93,true);
          for(let path=0;path<4;path++){
            const y=(path%2?.315:-.315)*H(seed,path);
            const end=path>1?-.264:.264;
            arc(m,q,add(q,end*.616,y,.046),[x+end,q[1]+y,z+.416],.012,.003,'#d4a89d',M.flat,3,4);
          }
        }
      }
    }
    bench(m,.23,-2.35,1.9,.44,3.37,trunk);
    const jars=[[-1.182,.323,2.153],[-.395,.266,1.826],[.412,.413,2.851],[1.332,.313,2.354]];
    for(const [j,[x,r,h]] of jars.entries()){
      const q=[x,-2.34,3.378],liquid=j%2?purple:'#35978d';
      const profile=[[r*.83,0],[r,.258],[r,h*.678],[r*.877,h*.814],[r*.613,h*.866],[r*.567,h*.971]];
      turn(m,q,profile,'#bce5e6',M.glass,14,false);
      turn(m,q,[[r*.963,0],[r*1.038,.107],[r*1.013,.216]],bronze,M.metal,14);
      turn(m,q,[[r,.197],[r,.263,j===2?cyan:brass],[r*.923,.293]],bronze,M.metal,14,false);
      turn(m,q,[[r*.913,.237],[r*.914,.663],[r*.854,.697]],liquid,M.flat,14);
      hoop(m,add(q,0,0,.701),r*.884,.012,cyan,M.glow,'z',16);
      sporeFruit(m,add(q,0,0,.683),.629*r/.312,j*347+3,true);
      for(let k=0;k<4;k++){
        const u=xyz(q,k*2.401,r*.533,.741+.436*H(k,j));
        m.ball(...u,.021,.054,j%2?coral:cyan,M.glow,3,6);
      }
      for(const t of [.84,.891]){
        const rr=r*(t<.849?.819:.689);
        turn(m,add(q,0,0,t*h),[[rr,-.042],[rr+.017,.018],[rr,.079]],brass,M.metal,14,false);
      }
      turn(m,q,[[r*.541,h*.926],[r*.724,h*.973],[r*.716,h+.166],[r*.427,h+.216]],heart,M.bark,13);
      const lead=xyz(q,1.099,r*.667,h*.859),label=add(q,r*.238,r+.041,h*.599);
      beam(m,lead,label,.009,honey,M.cloth,.008,4);
      m.quad(add(label,-.096,0,.047),add(label,.096,0,.041),add(label,.064,0,-.316),
        add(label,-.124,0,-.276),ivory,M.cloth);
      star(m,add(label,-.016,.017,-.127),j+3,.051,trunk,M.flat);
    }
    // 背面用分枝线记录菌丝扩展。支撑晶片的两根细藤落在工作架上。
    const mark=[.231,-2.931,7.763],amber='#f1be83';
    for(const side of [-1,1]){
      const q=add(mark,side*.873,0,0),root=[side*1.737+.223,-2.724,3.13];
      arc(m,root,add(root,-side*.123,-.377,3.606),q,.053,.039,heart,M.bark,6,9);
    }
    m.disc(...mark,.849,'v','#413d5d',M.metal,22);
    hoop(m,add(mark,0,.031,0),.867,.047,heart,M.metal);
    hoop(m,add(mark,0,.036,0),.781,.012,amber,M.glow);
    for(let i=0;i<8;i++){
      const a=i*TAU/8-.311;
      const t=(angle,r)=>add(mark,cos(angle)*r,.061,K*r*sin(angle));
      const start=t(a,.021),midpoint=t(a,.427);
      beam(m,start,midpoint,.016,cyan,M.glow,.01,5);
      for(const direction of [-1,1]){
        const p=t(a+direction*.187,.623+.079*H(i,direction));
        beam(m,midpoint,p,.009,amber,M.metal,.008,4);
        m.disc(...p,.024,'v',i%2?cyan:coral,M.glow,7);
      }
    }
    m.disc(...add(mark,0,.083,0),.067,'v',amber,M.glow,7);
    for(const sg of [-1,1]){
      const start=[sg*3.78,-.23,.19];
      for(let j=0;j<11;j++){
        const a=j*2.4;
        blade(m,xyz(start,a,.14),a,1.16,.46+H(j,sg)*2.26,.33,.81,j%2?'#4e9682':'#6fb7ba');
      }
    }
    const [,,,,x,y,z]=roomSpec.undergrove;
    beam(m,[x,y,z+.19],hub,.045,trunk,M.bark);
    turn(m,[x,y,z],[[.043,-1.11],[.346,-.43],[.41,.19],[.33,.82],[.081,1.33]],'#9ef9da',M.glow,13);
    for(let j=0;j<6;j++){
      const a=TAU*j/6,p=[x,y,z+.95];
      arc(m,p,xyz(p,a,.84,-.71),[x,y,z-1.02],.041,.029,trunk,M.bark,5,7);
    }
  }
  // 软珊瑚和水草可拨开游过。硬礁由岛上实际网格生成碰撞。
  function coral(m,p,sd,s){
    const w=m.sway;m.sway=.058;
    const col=['#db7566','#aa7aaa','#d5ad68','#6bbcae','#de956e'][sd%5],tip=mix(col,'#fff19a',.47);
    const kind=Math.floor(H(sd,81)*4);
    if(kind===0){
      // 沿着半球的纬线生长，脑珊瑚表面的不规则褶带有实体厚度。
      const at=(u,v)=>{
        const a=TAU*u,t=(.59*v-.101)*Math.PI,r=s*(.63+.049*sin(8*a+9*v))*cos(t);
        return xyz(p,a,r,s*(.44+1.02*sin(t)));
      };
      panel(m,at,21,9,(i,j)=>tone(col,.76+j*.035),M.flat);
      for(let j=1;j<8;j++){
        let prev;
        for(let i=0;i<=32;i++){
          const t=i/32,q=at(t,j/8+.037*sin(t*TAU*6+j));
          q[2]+=.034*s;
          if(prev)beam(m,prev,q,.032*s,tip,M.flat,.031*s,3);
          prev=q;
        }
      }
    }else if(kind===1){
      // 鹿角珊瑚在每处生长点继续分叉，末端比基部更浅。
      for(let j=0;j<6;j++){
        const a=j*2.4+sd,b=xyz(p,a,.32*s,.67*s),c=xyz(b,a,.18*s,(.47+H(sd,j)*.48)*s);
        tube(m,[[...p,.126*s],[...b,.089*s],[...c,.054*s,tip]],col,M.flat,6);
        for(const k of [-1,1]){
          const d=xyz(c,a+k*.91,.24*s,.24*s),e=add(d,0,0,.31*s);
          tube(m,[[...mid(b,c,.45),.064*s],[...d,.051*s],[...e,.018*s,tip]],col,M.flat,5,0,true);
        }
      }
    }else if(kind===2){
      // 叶状珊瑚层层舒展，叶片从短茎连续过渡到波浪边缘。
      turn(m,p,[[.23*s,-.23],[.19*s,.52*s],[.11*s,1.04*s]],col,M.flat,8);
      for(let j=0;j<5;j++){
        const q=xyz(p,2.4*j,.128*s,s*(.34+j*.15)),r=s*(.61-j*.046);
        const at=(a,t)=>xyz(q,a,r*t*(1+.133*sin(6*a+j)),s*t*(.51+.19*sin(a*4+j)));
        for(let i=0;i<14;i++){
          const a=i*TAU/14,b=(i+1)*TAU/14;
          m.tri(q,at(a,.82),at(b,.82),tone(col,.73+j*.069),M.flat);
          m.quad(at(a,.82),at(b,.82),at(b,1),at(a,1),tip,M.flat);
          m.quad(at(a,1),at(b,1),add(at(b,1),0,0,-.11*s),add(at(a,1),0,0,-.11*s),col,M.flat);
        }
      }
    }else{
      for(let i=0;i<6;i++){
        const a=i*2.4,q=xyz(p,a,s*(.07+i*.065),-.13*s),h=s*(1.49-H(sd,i)*.79);
        turn(m,q,[[.143*s,0],[.16*s,.69*h],[.21*s,h],[.15*s,h+.04,tip],[.102*s,.78*h,'#69425a']],col,M.flat,9);
      }
    }
    m.sway=w;
  }
  function ribbonGrass(m,p,h,sd,marine){
    const w=m.sway;m.sway=.32;
    for(let j=0;j<6;j++){
      const a=j*2.4+sd,r=.41+H(sd,j)*.42,hh=h*(.56+.43*H(sd,j+7));
      const at=(u,v)=>xyz(p,a,(.08+r*u)*min(.69,hh*.29),hh*u-.058,
        sin(u*6.18+j)*.117+(v-.5)*(.17-.14*u));
      panel(m,at,7,1,(i,k)=>mix(marine?'#336e67':'#4f7046',marine?'#93cea5':'#bbc460',i*.12),M.leaf);
      if(marine&&j%2)for(let k=1;k<6;k++){
        const q=at(k/7,.5);
        blade(m,q,a+(k%2?.91:-.91),.248,.3,.084,.09,k%2?'#65a268':'#759364');
      }
    }
    m.sway=w;
  }
  // 仅外侧约半格为硬质礁。鱼群最远到距岛沿一格的位置，其内的海扇和带草不参与体素碰撞。
  function fringeReef(m,id,wl,radius,floor){
    const n=192,marine=id==='sea',tints=marine?['#315369','#508282','#658e89','#7db4a0']:
      ['#346f71','#65958b','#86b3a1','#c9bd98'];
    const ref=[24,24,wl];
    function edge(i){
      i=i%n;
      const a=i*TAU/n,r=radius(a),at=(inset,h=0)=>xyz(ref,a,r-inset,h);
      const q=at(.27),h=wl-floor(q[0],q[1]);
      const roll=.51+.23*sin(a*8+1)+.16*sin(a*15-1)+.19*sin(a*4);
      const cap=min(.67,roll*1.61-.74+.46*(H(i,17)-.5));
      const level=min(h-.24,.042+max(.01,.26-cap)*2.34);
      const section=(bias,v,k)=>{
        const inset=bias+.123*H(i,k);
        const top=max(-h-.09,-level);
        return at(inset,lerp(-h-.41,top,v));
      };
      const points=[section(.512,0,72),section(.453,.229,71),section(.226,.431,45),
        section(.308,.667,24),section(.178,.908,74),section(.097,1,84),at(-.016,-level-.112)];
      return {h,a,cap,at,r,points};
    }
    let A=edge(0);
    for(let i=0;i<n;i++){
      const B=edge(i+1);
      if(min(A.h,B.h)>.29){
        for(let j=0;j<6;j++){
          const a=A.points[j],b=B.points[j],c=B.points[j+1],d=A.points[j+1];
          const color=tone(tints[j>>1],.83+H(i,j)*.33);
          m.tri(a,b,c,color,M.rock);m.tri(a,c,d,mix(color,tints[(j+1)>>1],.53),M.rock);
        }
        if(A.cap>.074&&A.h>1.4&&i%3!==1){
          const sd=1501+i,r=.295+.117*H(i,71),p=A.at(.164,-.859);
          stone(m,p,r,.78+A.cap,sd,tints,'slab',M.rock,1.02);
          if(A.cap>.26&&i%4===0){
            const p2=A.at(.075,-.747);
            stone(m,p2,.281,1.086+A.cap,sd+11,tints,'quartz');
          }
        }
        if(A.h>1.44){
          const place=2+Math.floor(H(i,44)*2);
          const p=add(A.points[place],-cos(A.a)*.119,-sin(A.a)*.119,-.091);
          const head=wl-p[2];
          if(i%7===2&&head>1.07)coral(m,p,1553+i,min(head*.38,.867));
          if(i%3===1&&head>.79)ribbonGrass(m,p,min(head*.91,2.61),i*3+93,true);
        }
        // 涨潮时外缘的短浪，泡沫沿潮线断开。水面材质在波动时仍与主水面同向。
        if(A.h>1.02&&H(i,131)>.247){
          const r=.442+.589*H(i,13),w=.146*H(i,12)+.061;
          const p=A.at(r,.041),q=mid(p,B.at(r+.12,.037),.39+H(i,218)*.593);
          const c=mid(p,q,.503),tip=xyz(c,A.a,-w,.084);
          m.tri(p,q,tip,'#84d3cf',M.water);
          m.tri(p,q,xyz(c,A.a,w*.57,.051),'#cfede5',M.water);
          if(H(i,121)>.452)m.tri(A.at(r+w*2.31,.038),mid(p,tip,.39),xyz(c,A.a,-w*2.11,.013),'#a6dad4',M.water);
        }
      }
      A=B;
    }
  }
  function dive(m,id,{center,floor,inside,wl,radius}){
    if(id!=='lake')fringeReef(m,id,wl,radius,floor);
    const [cx,cy]=center,marine=id!=='lake';
    // 峡口两缘生境不同，中段留出连通深浅水域的水道。
    for(let i=0;i<13;i++){
      const v=cy-2.76+i*.417,u=cx+(i%2?-1:1)*(2.34+.487*sin(1.19*i+.8));
      const q=[u,v,floor(u,v)],depth=wl-q[2];
      if(depth<.62||!inside(u,v,1.1))continue;
      if(id==='sea'&&i%3)coral(m,q,117+i,min(depth*.363,.889));
      else if(id==='beach'&&i%2)shell(m,q,.27+.124*H(i,91),199+i);
      else ribbonGrass(m,q,min(depth*.71,1.173+H(i,73)),481+i,marine);
    }
    for(let i=0;i<160;i++){
      const group=Math.floor(i/5),gx=24+(H(group,1201)-.5)*46,gy=24+(H(group,1202)-.5)*46;
      const x=gx+(H(i,1203)-.5)*4,y=gy+(H(i,1204)-.5)*4,z=floor(x,y),depth=wl-z;
      if(!inside(x,y,1.3)||depth<.8||hypot(x-cx,y-cy)<3.8)continue;
      const q=[x,y,z];
      if(i%3===0||hypot(x-cx,y-cy)<5.88)ribbonGrass(m,q,min(depth*.72,2.4+H(i,1210)*1.9),i+1200,marine);
      else if(marine&&i%3===1)coral(m,q,i,min(1,depth*.39));
      else{
        stone(m,q,.45+H(i,1211)*.38,.31,1311+i,strata[id],'chips');
        for(let j=0;j<4;j++){
          const e=xyz(q,2.4*j,.39+.35*H(i,j));
          e[2]=floor(e[0],e[1]);
          if(marine)shell(m,e,.19+.12*H(j,i),i*4+j);
          else m.ball(...e,.12,.11,j%2?'#cec8b3':'#9e91a0',M.flat,3,5);
        }
      }
    }
  }
  const builders={
    forest:smokehouse,jungle:rainhouse,
    meadow:seedhouse,
    savanna:waterCourt,
    desert:caravan,
    lake:hatchery,
    beach:saltworks,
    sea:outrigger,
    mountain:alpineMill,
    cave:kiln,
    snow:arcticLodge,
    antarctic:weatherStation,
    academy:observatory,
    undergrove:nursery
  };
  function workshop(m,id,o,at,pk,floor){
    const {ox,oy,oz,pick,sway}=m;
    m.at(ox+at.u,oy+at.v,oz+o.z0).pk(pk.lmk);
    builders[id](m,o,pk,(x,y)=>floor(x+at.u,y+at.v)-o.z0,at);
    m.at(ox,oy,oz).pk(pick);
    m.sway=sway;
  }
  PP.WILDLANDS=Object.freeze({tree,under,spray,ground,pathTints,highland,copperLight,workshop,room,dive});
  (PP.geometryModules ||= {}).wildlands3d = loadWildlands3d;
})();
