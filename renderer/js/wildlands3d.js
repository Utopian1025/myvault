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
    return path;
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
  // 小叶成对附着在叶轴上，前后稍有错落。把叶轴放在树枝上，叶片的下侧直接形成树荫。
  function pinnae(m,p,a,len,rise,h,sd,base,top,lite){
    const x=cos(a),y=sin(a),tangent=.097*sin(sd*2.04),fold=h*(.103+.382*H(sd,281));
    const midpoint=xyz(p,a,len*.519,rise*.519+fold,tangent*.254*len),end=xyz(p,a,len,rise);
    const at=t=>t<.519?mid(p,midpoint,t/.519):mid(midpoint,end,(t-.519)/.481);
    const N=norm(-x*rise/(len*K),-y*rise/(len*K),1);
    const left=xyz(midpoint,a,0,0,.051*len);
    m.triN(p,midpoint,left,N,N,N,base,base,top,M.leaf);
    m.triN(midpoint,end,left,N,N,N,base,top,top,M.leaf);
    const n=lite?3:4;
    for(let i=0;i<n;i++)for(const sg of [-1,1]){
      const t=.057+(i+.147+.196*sg*H(sd,i+27))*.874/n;
      const node=at(t),size=len*(.192+.088*H(sd+i,sg+7))*(1-.236*t*t);
      const lift=h*(.197+.156*H(sd+i,sg+17)-.117*t),lean=len*(.048+.093*H(i+sd,19));
      const width=len*.289/n*(.876+.272*H(sd,48+i*2+sg));
      const nn=norm(-y*sg*.537+.191*x,x*sg*.537+.191*y,.873);
      const endTone=tone(top,.856+.339*H(sd*3+i,sg+8));
      const flesh=mix(base,endTone,.537);
      const root={p:node,n:N,c:base};
      // 每片小叶从同一条叶轴错生，叶尖钝圆，带朝光微卷的外缘。
      const point=(u,w,tilt,shade)=>({
        p:xyz(node,a,lean*u+width*w,lift*u+tilt*size,sg*size*u),
        n:norm(nn[0]-.254*x*w,nn[1]-.254*y*w,nn[2]),c:shade
      });
      const left=point(.37,-.958,-.034,flesh),ahead=point(.818,-.677,-.026,mix(flesh,endTone,.534));
      const far=point(1,.041,.062,endTone),right=point(.407,1,.073,tone(flesh,1.079));
      const rim=point(.814,.744,.096,tone(endTone,1.034));
      const ridge=point(.437,.047,.233,tone(flesh,1.091));
      tri(m,root,left,ridge,M.leaf);tri(m,left,ahead,ridge,M.leaf);
      tri(m,ridge,ahead,far,M.leaf);tri(m,ridge,far,rim,M.leaf);
      tri(m,ridge,rim,right,M.leaf);tri(m,ridge,right,root,M.leaf);
    }
    const t=at(.79),side=xyz(end,a,len*.147,-h*.063);
    for(const sg of [-1,1]){
      const crest=xyz(end,a,0,h*.033,sg*.08*len);
      m.triN(t,crest,side,N,N,N,base,top,top,M.leaf);
    }
  }
  // 风力随枝梢离附着点的距离递增。共用边上的顶点使用同一权重，迎风时不撕开叶脉。
  // 最内端也保留很小的正值，碰撞仍按可穿过的嫩枝处理。硬枝在 begin 之前画。
  function flex(m,begin,p,r,amount,bough){
    const P=m.p,W=m.w,inv=1/max(.001,r*r),x=p[0]+m.ox,y=p[1]+m.oy,z=p[2]+m.oz;
    for(let i=begin,j=3*begin;i<W.length;i++,j+=3){
      let dx=P[j]-x,dy=P[j+1]-y,dz=(P[j+2]-z)/K;
      if(bough){
        // 低层松针共用两段木枝。沿枝向投影，雪脊、松针和主枝相接的位置在强风里仍贴合。
        const t=clamp(dx*bough.u+dy*bough.v),k=t<.589?t/.589:(1-t)/.411;
        dx-=bough.x*t+bough.bx*k;dy-=bough.y*t+bough.by*k;dz-=bough.z*t+bough.bz*k;
      }
      const t=min(1,(dx*dx+dy*dy+dz*dz)*inv);
      W[i]=.001+amount*t*(1.81-.81*t);
    }
  }
  // 以叶柄为原点量到叶尖的距离和半幅。栎叶钝裂，桦叶宽肩，雨林叶缘有水滴尖和侧裂。
  const outline={
    oak:[[.169,.62],[.324,.954],[.446,.714],[.637,1],[.823,.671]],
    birch:[[.139,.673],[.341,1],[.56,.82],[.764,.504]],
    jungle:[[.163,.664],[.393,1],[.516,.943],[.523,.417],[.739,.816],[.814,.566]],
    willow:[[.246,.714],[.521,1],[.784,.517]],
    oval:[[.284,.876],[.649,.938]]
  };
  // 主脉拱起，叶缘略卷。每片叶的中脊、向光边和叶尖分配不同颜色，用连续法线保留明暗笔触。
  function broadLeaf(m,p,a,len,rise,width,arch,sd,base,tip,shape,mat){
    const x=cos(a),y=sin(a),twist=.442*sin(sd*2.317),drift=width*.616*cos(sd*3.17);
    const slope=-rise/(len*K),bow=arch/(len*K),facing=sin(sd+1.471);
    const normal=(t,v=0)=>{
      const u=slope+bow*(t-.5)*5+.218,side=.681*v+twist*(.53+t);
      return norm(x*u-y*side,y*u+x*side,.864);
    };
    // 仰望时主要看见背光的叶底。用共享顶点的颜色画出中脊和错开的卷边，不叠透明贴片。
    const green=mat===M.leaf,tipLight=green?tone(tip,1.218):tip;
    const A={p,n:normal(0),c:base},B={p:xyz(p,a,len,rise,drift),n:normal(1),c:tipLight};
    const C=shape&&{p:xyz(p,a,len*.457,rise*.457+arch,drift*.196),
      n:normal(.457),c:tone(mix(base,tip,.699),green?1.585:1.197)};
    const shoulder=mix(base,tip,green?.323:.396),edge=mix(base,tipLight,green?.846:.796);
    // 中脉本身是左右半叶之间的窄面。即使贴着叶子转头也不会和叶肉重叠闪烁。
    let fold=C;
    if(shape===outline.oval&&green){
      // 侧叶的六个面复用中轴轮廓。把叶脊背风侧颜色压低，暗处也能读出折面。
      fold={p:C.p,n:C.n,c:tone(C.c,.576)};
    }else if(shape&&green){
      fold={p:xyz(C.p,a,0,width*.016,width*.073),n:C.n,c:tone(C.c,.672)};
      const vein=tone(mix(base,tip,.837),1.853);
      m.triN(A.p,C.p,fold.p,A.n,C.n,C.n,shoulder,vein,vein,mat);
      m.triN(C.p,fold.p,B.p,C.n,C.n,B.n,vein,vein,tipLight,mat);
    }
    for(const sg of [-1,1]){
      const widthSide=sg*width*(1+sg*facing*.078);
      const rim=(t,v,c)=>{
        const h=rise*t+arch*3.02*t*(1-t)+widthSide*v*(twist*t-.41*sg);
        const k=green?.967+.194*sg+(t<.47?.104:-.108)*facing:1+.076*sg;
        return {p:xyz(p,a,len*t,h,drift*t*t+widthSide*v),n:normal(t,sg*v),c:tone(c,k)};
      };
      if(shape){
        const rib=sg<0?C:fold;
        let last=A;
        for(const [t,v] of shape){
          const q=rim(t+sg*facing*.024,v,t<.47?shoulder:edge);
          tri(m,last,q,rib,mat);
          last=q;
        }
        tri(m,last,B,rib,mat);
      }else{
        const L=rim(.246+.071*sg*facing,.81,shoulder),R=rim(.664+.043*sg*facing,.837,edge);
        if(green){
          const spine=sg<0?1.343:.727,u=tone(base,spine),v=tone(tipLight,spine);
          m.triN(p,L.p,R.p,A.n,L.n,R.n,u,L.c,R.c,mat);
          m.triN(p,R.p,B.p,A.n,R.n,B.n,u,R.c,v,mat);
        }else{
          tri(m,A,L,R,mat);tri(m,A,R,B,mat);
        }
      }
    }
  }
  // 每片树冠由一组高低不同的短枝组成。叶柄顶端向两侧错生叶片，枝间留透光孔。
  function spray(m,p,r,h,col,seed,lite=false,snow=false,kind='oak',direction=0,refine=false){
    const begin=m.w.length;
    const acacia=kind==='acacia',birch=kind==='birch',willow=kind==='willow',jungle=kind==='jungle';
    const count=lite?2:3,n=acacia?lite?6:7:lite?5:6,spin=TAU*H(seed,36)+direction;
    const shade=mix(col,jungle?'#235450':'#384e48',.241);
    const sun=mix(col,acacia?'#ffe387':jungle?'#c1df70':birch?'#ffe58d':'#f2df8a',.405);
    const down=willow?1.052:birch?.566:acacia?.133:jungle?.498:.346;
    const width=willow?.17:birch?.334:jungle?.322:.379;
    for(let k=0;k<count;k++){
      const sd=seed*7+k,angle=spin+k*TAU/count+.671*(H(sd,8)-.5);
      const lift=(k+.37)/count;
      const dx=r*(.241+.313*H(sd,7))*(k===count-1&&!acacia?.628:1);
      const dz=h*((acacia?.72:1.094)*lift-.291+.296*(H(sd,81)-.5));
      const center=xyz(p,angle,dx,dz);
      const size=r*(.674+.184*H(sd,4))*(acacia?1.116:birch?.927:willow?1.108:1);
      const z=h*(.477+.231*H(sd,32)),a0=angle+H(sd,61)*TAU;
      const under=mix(shade,col,.379*lift),hue=mix(col,sun,.212+.698*lift);
      m.stem(p,center,max(.014,.03*r),max(.007,.012*r),mix(under,'#714e35',.624),M.leaf,3);
      for(let j=0;j<n;j++){
        const key=sd*11+j,a=a0+(j+H(sd,j+14)*.534)*TAU/n;
        const up=H(j,sd+2),len=size*(.917+.449*H(sd,j+51))*(willow?.925:acacia?1.071:jungle?1.126:1);
        const rise=z*((up-.309)*(acacia?.654:1.382)+.418*lift-down*(.469+.627*H(sd+37,j)));
        const tip=tone(mix(col,hue,.296+.695*up),.982+.227*H(sd,j+23));
        const start=tone(under,.818+.208*H(j,sd+41));
        if(acacia){
          pinnae(m,center,a,len,rise,z,key,start,tip,lite);
          continue;
        }
        const arch=len*(.196+.237*H(key,28)),t=.257+.161*H(key,29);
        const joint=xyz(center,a,len*t,rise*t+arch*.66),sg=H(sd,j+21)<.5?-1:1;
        const stem=xyz(center,a,.011*len,-.024*len,sg*.031*len),N=norm(cos(a),sin(a),.893);
        m.triN(center,stem,joint,N,N,N,start,start,under,M.leaf);
        const white=snow&&up>.22,mat=white?M.snow:M.leaf;
        const base=white?rgb('#a2becf'):start,end=white?rgb('#f1f8fa'):tip;
        const wide=width*(.93+.238*H(key,31)),primary=len*(1.057-t);
        const detailed=refine&&(!lite||j%2===0);
        const rim=detailed?outline[kind]:!lite||j===0?outline.oval:null;
        broadLeaf(m,joint,a,primary,rise*(1-t)-arch*.66,wide*primary,arch,key,base,end,
          rim,mat);
        const side=mid(center,joint,.317+.385*H(key,13)),b=a+sg*(.629+.632*H(key,14));
        const length=len*(.591+.283*H(key,16)),dip=rise*.549-z*down*(.121+.562*H(key,41));
        broadLeaf(m,side,b,length,dip,wide*length*.91,arch*.836,key+17,base,
          mix(base,end,.671+.307*H(key,21)),detailed&&j%2?outline.oval:null,mat);
        if(!lite||refine){
          const c=a-sg*(.768+.598*H(key,15)),small=len*(.459+.241*H(key,8));
          broadLeaf(m,joint,c,small,rise*.28+z*(H(key,17)-.58),small*wide,arch*.537,key+31,
            start,mix(col,hue,.592),null,M.leaf);
        }
      }
    }
    flex(m,begin,p,r*1.42,snow?.147:willow?.48:acacia?.292:jungle?.347:.388);
  }
  // 林缘和树冠低处有细小的当年枝，交错的叶柄直接落在弯折的枝轴上。
  function shoot(m,p,a,reach,rise,size,sd,col,bare=false){
    const Q=xyz(p,a,.484*reach,.587*rise+.296*size,.247*size);
    const end=xyz(p,a,reach,rise,-.133*size);
    tube(m,[[...p,.081*size],[...Q,.056*size],[...end,.024*size]],bare?'#916449':'#7d7041',M.leaf,3);
    const shade=mix(col,'#354538',.31),light=mix(col,'#ffdc79',.32);
    for(let j=0;j<7;j++){
      const t=.249+.119*j,side=j%2?1:-1,dir=a+side*(1.52-t)+.411*H(sd,j+28);
      const root=t<.587?mid(p,Q,t/.587):mid(Q,end,(t-.587)/.413);
      const length=size*(.638+.521*H(sd,j+19))*(1-.23*t);
      if(bare){
        if(j%2)continue;
        m.stem(root,xyz(root,dir,length*.461,length),.036*size,.009*size,'#765344',M.leaf,3);
      }else{
        const lift=length*(.812*H(sd,j+7)+(rise<0?-.979:.079));
        broadLeaf(m,root,dir,length,lift,.367*length,.351*length,sd+j,shade,
          tone(light,.817+.302*H(sd,j)),j%2?null:outline.oval,M.leaf);
      }
    }
    return end;
  }
  // 雨林附生丛。靠着枝干的嫩叶向上卷，外侧老叶受重力下弯，叶面一道浅色中脉。
  function rosette(m,p,a,size,sd,clinging){
    const begin=m.w.length;
    for(let j=0;j<7;j++){
      const t=j/6,dir=a+(clinging?sin(sd+j*2.393)*1.27:j*2.399);
      const l=size*(1.091-.573*t)*(.786+.38*H(sd,j));
      const q=xyz(p,dir,l*.162,size*(clinging?.214:.721)*(.4+t));
      const hue=mix('#22664f','#a6ce54',.181+.538*t+.182*H(sd,19+j));
      m.stem(p,q,.038*size,.026*size,'#5d873e',M.leaf,3);
      broadLeaf(m,q,dir,l,size*(2.071*t-(clinging?.843:.377)),l*(.221+.113*H(j,sd)),
        l*.587,sd+j,'#175942',hue,j%3?outline.jungle:outline.oval,M.leaf);
    }
    flex(m,begin,p,size*1.132,.257);
  }
  // 积雪随枝条的坡度和弯曲改变厚度。截面从枝条一侧卷向另一侧，两边都收进树皮。
  function loadSnow(m,path,seed,lite=false){
    const curve=lite?[[-.527,.041],[-1.19,.54],[.081,1.821],[1.177,.559],[.494,.071]]:
      [[-.534,.031],[-1.214,.273],[-1.041,1.112],[-.397,1.678],[.423,1.623],[1.138,.937],[1.299,.252],[.536,.047]];
    const rows=[];
    for(let i=0;i<path.length;i++){
      const p=path[i],q=path[i-1]||p,r=path[i+1]||p,t=i/(path.length-1);
      const axis=norm(r[0]-q[0],r[1]-q[1],(r[2]-q[2])/K);
      const side=norm(-axis[1],axis[0],0),up=cross(axis,side);
      if(up[2]<.06)return;
      const spread=sin(Math.PI*t)**.413,depth=(.893+.312*H(seed,i))*spread*(.38+.666*up[2]);
      const slope=.23*sin(seed+2.311*t),R=p[3],cover=[];
      for(const [w,z] of curve){
        const exposed=z>.121;
        const s=w*R*(.69+depth*.461);
        const h=R*((exposed?.47:.032)+z*.937*depth+w*slope*depth);
        const lateral=norm(side[0]*w+up[0]*z*.637,side[1]*w+up[1]*z*.637,up[2]*z*.637-.23);
        const c=exposed?mix('#9ab8d3','#f1f8fa',clamp(z*.716+H(seed+49,i)*.127)):'#819fad';
        const tip=add(p,side[0]*s+up[0]*h,side[1]*s+up[1]*h,K*up[2]*h);
        cover.push({p:tip,n:lateral,c});
      }
      rows.push(cover);
    }
    for(let i=1;i<rows.length;i++){
      const cover=rows[i],prev=rows[i-1];
      for(let j=1;j<cover.length;j++){
        tri(m,prev[j-1],prev[j],cover[j],M.snow);
        tri(m,prev[j-1],cover[j],cover[j-1],M.snow);
      }
    }
  }
  // 冬季落叶阔叶树只在向上的横枝留雪，树梢分出短芽。白桦挂垂花序，栎树仍有少量枯叶。
  function winterSprig(m,p,a,r,h,sd,bark,lite,birch,snow){
    const begin=m.w.length;
    const count=lite?3:5;
    for(let i=0;i<count;i++){
      const seed=sd*13+i,dir=a+TAU*i/count+.481*H(i,sd),span=r*(.612+.638*H(sd,37+i));
      const rise=h*(.394+.921*H(i,sd+5)),sign=H(i,sd+44)<.47?1:-1;
      const joint=xyz(p,dir,span*.314,rise*(birch?.236:.119),.117*span*sign);
      const q=xyz(p,dir,span*.611,rise*(birch?.661:.327));
      const tip=xyz(p,dir,span,rise,.131*span*sin(sd+i));
      const sp=xyz(q,dir+sign*(.731+.613*H(seed,55)),span*.434,rise*(.326+.311*H(seed,77)));
      const c=tone(bark,.667+.23*H(sd,i+317));
      const path=[[...p,.046*r],[...joint,.039*r],[...q,.031*r],[...tip,.007*r]];
      tube(m,path,c,M.bark,lite?4:5);
      m.stem(q,sp,.021*r,.005*r,c,M.bark,3);
      if(snow)loadSnow(m,path,seed,true);
      if(!lite||i===1){
        const bend=mid(q,tip,.334+.314*H(sd,61+i));
        const end=xyz(tip,dir-sign*.874,.153*r,rise*(.23-.373*H(seed,76)));
        m.stem(bend,end,.017*r,.004*r,c,M.bark,3);
        const bud=xyz(sp,dir+sign*1.314,.146*r,rise*(.037+.177*H(seed,29)));
        m.stem(mid(q,sp,.584),bud,.011*r,.003*r,c,M.bark,3);
        if(H(sd,i+911)>.827){
          if(birch){
            const t0=xyz(sp,dir,.073*r,-.15*r),t1=xyz(sp,dir,.114*r,-.522*r);
            tube(m,[[...sp,.012*r],[...t0,.049*r,'#8b684a'],[...t1,.019*r,'#b49069']],c,M.bark,5);
          }else{
            blade(m,sp,dir,.114*r,-.293*r,.048*r,.063*r,'#a26139',M.flat);
            blade(m,sp,dir+.774,.096*r,-.199*r,.057*r,.083*r,'#9a6c3c',M.flat);
          }
        }
      }
    }
    flex(m,begin,p,r*1.317,snow?.073:.127);
  }
  // 土壤在板根之间隆起。背风面有积雪，阴湿处的苔沿低根向外延伸，最外一圈埋到实际地表下。
  function footing(m,p,r,a,sd,floor,ice){
    const prev=m.sway,A=[],B=[],C=[];
    m.sway=.001;
    const low=ice?'#96b9d3':'#395c3e',high=ice?'#e6f4fa':'#8aa453';
    for(let i=0;i<15;i++){
      const t=a+i*TAU/15,wind=.581+.369*cos(t+.93),side=H(sd,i+179);
      const rise=r*(ice?1.436:.813)*(.181+.649*wind+.761*side);
      const span=min(1.389,r*(1.827+.389*wind+1.056*H(sd,i+113)));
      const sample=(d,z,s,c)=>{
        const q=xyz(p,t,d);
        q[2]=floor(q[0],q[1])+z;
        return {p:q,n:norm(s*cos(t),s*sin(t),1),c:mix(low,high,c)};
      };
      A.push(sample(.93*r,rise,1.12,.349+.481*side));
      B.push(sample((1.278+.417*side)*r,rise*.782,.613,.419+.514*side));
      C.push(sample(span,-.083,.181,.149+.431*side));
    }
    const mat=ice?M.snow:M.moss;
    strip(m,A,B,mat);strip(m,B,C,mat);
    m.sway=prev;
  }
  function rootFan(m,p,rad,angle,bark,sd,floor,flange=false){
    for(let i=0;i<5;i++){
      const a=angle+i*1.257+H(sd,i)*.33,d=min(1.65,rad*(2.2+H(i,sd)*1.9));
      const q=xyz(p,a,d),e=floor(q[0],q[1]);
      q[2]=e-.08;
      const bend=xyz(p,a,d*.49,max(.06,(e-p[2])*.6)+rad*.39,.13*(H(sd,i+6)-.5));
      const start=xyz(p,a,rad*.61,rad*(flange?7:2.08));
      tube(m,[[...start,rad*.48],[...bend,rad*.35,tone(bark,.91)],[...q,.018,tone(bark,.624)]],bark,M.bark,5);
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
  // 近景叶柄、鳞片和菌耳直接从树皮三角面取点。倒木和立木都沿各自的表皮法线抬高。
  function barkPoint(skin){
    const n=skin[0].length;
    return (i,h,lift=0)=>{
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
  }
  function climb(m,skin,sd,sp,season,snow,id,bark,view){
    const tropic=sp==='jungle',birch=sp==='birch',pine=sp==='pine',autumn=season==='autumn';
    const n=skin[0].length,at=barkPoint(skin);
    // 横皮孔绕着白桦的弧度收尖。老树皮窄而弯曲，裂隙上缘朝阳发浅。
    for(let j=0;j<(pine?14:birch?26:32);j++){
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
    if(pine||snow||id==='savanna')return;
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
    if(tropic){
      const u=face+1.783*sign,t=1.812+.539*H(sd,244),q=at(u,t,-.009),N=at(u,t,.15);
      rosette(m,q,Math.atan2(N[1]-q[1],N[0]-q[0]),.537+.297*H(sd,18),sd,true);
    }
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
    const begin=m.w.length;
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
        const reach=(willow?.224:.328)*(.573+.872*H(sd,i+47));
        const a=angle+side*(.684+H(sd,i+17));
        const N=norm(cos(angle),sin(angle),.344);
        const length=reach*(willow?4.783:2.178),w=reach*(willow?.263:.616);
        const node={p,n:N,c:tone(tint,.753)};
        const tip={p:xyz(p,a,reach,-length,.186*side*reach),n:N,c:tone(tint,1.272)};
        const middle={p:xyz(p,a,reach*.774,-length*.393),n:N,c:tone(tint,1.486)};
        for(const side of [-1,1]){
          const angleSide=angle+.722*side;
          const normal=norm(cos(angleSide),sin(angleSide),.12+.196*side);
          const A={p:xyz(p,a,reach*.387,-length*.176,w*side),n:normal,c:tone(tint,.872+.12*side)};
          const B={p:xyz(p,a,reach*.741,-length*.579,.849*w*side),n:normal,c:tone(tint,1.073+.187*side)};
          tri(m,node,A,middle,M.leaf);tri(m,A,B,middle,M.leaf);tri(m,middle,B,tip,M.leaf);
        }
      }
      last=q;
    }
    flex(m,begin,branch,len/K+.247,willow?.53:.364);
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
    const reach=o.glade?3.67:span*(birch?.57:1),lean=min(reach*.29,(.3+.58*H(sd,1))*(flat?1.5:1));
    const start=xyz(p,a0,0,-.54),base=xyz(p,a0,lean*.03,1.16),fork=xyz(p,a0,lean*.49,h*(flat?.38:.52),.24*sin(sd));
    const neck=xyz(p,a0,lean*.82,h*.69),head=xyz(p,a0,lean,h*.94,lean*.25);
    const close=p[1]>27&&p[0]>13&&p[0]<36&&!['garden','farm','orchard','pasture','coffee'].includes(id);
    const skin=close?[]:null;
    tube(m,[[...start,rad*1.58,tone(bark,.63)],[...base,rad*1.15],[...mid(base,fork,.49),rad*.91],
      [...fork,rad*.79],[...neck,rad*.56],[...head,rad*.12]],bark,M.bark,birch?10:12,birch?.025:.104,false,skin);
    rootFan(m,p,rad,a0,bark,sd,floor,tropic);
    if(o.snowy||tropic||id==='forest'||id==='lake')footing(m,p,rad,a0,sd,floor,o.snowy);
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
    // 门廊、湖岸与主坡中央保留完整叶序，山脊和海角外沿减少短枝分叉。
    const near=p[1]>22&&p[0]>8&&p[0]<39||p[1]>12&&p[0]>15&&p[0]<32;
    const fringe=id==='forest'&&birch&&!near;
    const count=near?(birch?6:flat?5:tropic?7:6):(tropic?6:5);
    const refine=close||near&&(id==='forest'||id==='meadow'||id==='academy')||id==='coffee'&&p[1]>29;
    for(let k=0;k<=count;k++){
      const a=a0+k*2.4+H(sd,k)*.53,t=k/count,last=k===count;
      const origin=last?neck:mid(fork,neck,t);
      const layer=flat?.83+.09*H(sd,k+37)+.07*t:.69+.25*t+(H(sd,k+37)-.5)*.16;
      const d=last?0:reach*(.41+.32*H(sd,k+11))*(flat?1.06:1-t*.29);
      const tip=last?head:xyz(origin,a,d,h*(layer-lerp(flat?.38:.52,.69,t)));
      const bend=add(mid(origin,tip,.53),.23*cos(a+1),.18*sin(a+1),-h*(flat?.039:.055));
      if(!last){
        const limb=arc(m,origin,bend,tip,rad*.49,.043,bark,M.bark,6,o.snowy?5:3);
        if(o.snowy)loadSnow(m,limb,sd*7+k);
      }
      // 冬天只剩木质短枝，不能把夏季叶冠的外包高度也算进冬枝长度。
      // 林缘的白桦侧面受光，外梢较长，几层细叶从高枝垂下，树下仍留出开阔的草坡。
      const width=frost?(fringe?.681:birch?.587:.48):flat?.44:fringe?.849:birch?.664:tropic?.495:lake?.519:.462;
      const leafScale=reach*width*(.8+.29*H(sd,29+k));
      const height=leafScale*(frost?(birch?2.013:1.542):flat?.77:birch?2.483:tropic?2.261:lake?1.937:2.173);
      const tint=mix(color,birch?'#e3dc58':'#b5cd64',.11*t),node=mid(mid(origin,bend),mid(bend,tip)),sprout=xyz(node,a-.95,d*.42,h*(flat?.074:.099));
      if(!last){
        m.stem(node,sprout,rad*.22,.027,bark,M.bark,5);
        if((!frost||k%2===0)&&(near||k%2===0)){
          if(frost)winterSprig(m,sprout,a-.95,leafScale*.521,height*.593,sd*7+k,bark,true,birch,o.snowy);
          else spray(m,sprout,leafScale*.557,height*.602,tone(tint,.947),sd*7+k,true,false,kind,a-.95);
        }
        if(o.snowy){
          loadSnow(m,[[...node,rad*.22],[...mid(node,sprout),rad*.11+.0135],[...sprout,.027]],sd+k,true);
          m.stem(sprout,xyz(sprout,a-.7,.31,.72),.042,.008,bark,M.bark,4);
        }
      }
      if(frost)winterSprig(m,tip,a,leafScale,height*.842,sd*13+k,bark,!near,birch,o.snowy);
      else{
        const lite=near?tropic&&k%2===0:!fringe||k%2===1;
        spray(m,tip,leafScale,height,tone(tint,.9+.18*H(sd,k+18)),sd*13+k,lite,false,kind,a,refine);
      }
      if(!frost&&!last&&refine&&!tropic&&!flat&&!lake&&k%2===0){
        const begin=m.w.length,scale=leafScale*(.718+.461*H(sd,89+k));
        shoot(m,tip,a+.697*sin(k+sd),scale*.792,-scale*(birch?1.983:1.393),
          scale*.318,sd*17+k,tone(tint,1.113));
        flex(m,begin,tip,scale*1.068,.403);
      }
      if(bloom&&birch&&!last&&k%2===1){
        const origin=mid(bend,tip,.862);
        for(let j=0;j<3;j++){
          const offset=xyz(origin,a+j*2.4,.061,-.49-.284*H(sd+j,k));
          m.stem(origin,offset,.023,.04,'#c4b054',M.leaf,4);
          m.stem(offset,add(offset,0,0,-.183),.04,.013,'#ddac4f',M.leaf,4);
        }
      }
      // 水边枝条柔细。雨林藤蔓挂在枝梢，跨过树冠之间真实的空隙。
      if((lake||tropic)&&!frost&&!last){
        const chains=lake?(near?3:2):near?2:1;
        for(let j=0;j<chains;j++){
          const seed=sd*31+k*7+j;
          const len=min(tip[2]-3-p[2],(lake?.41:.34)*h*(.487+H(sd,j+k*5+62)));
          if(len<1)continue;
          hanging(m,tip,a+j*2.381,leafScale,len,lake,tone(tint,.861),seed);
        }
      }
    }
  }
  // 冷杉的末级小枝。中脊两侧向下卷，分出长短不同的两束针尖，枝间直接透出天空。
  function needles(m,p,a,len,rise,width,sd,base,tip,mat=M.leaf,detail=false){
    const x=cos(a),y=sin(a),slope=rise/(len*K),curl=.091+.168*H(sd,281);
    const twist=.728*(2*H(sd,182)-1),short=.673+.266*H(sd,93);
    const axis=norm(-x*slope,-y*slope,1);
    const side=(sg)=>norm(-y*sg*.811+x*(.328-slope),x*sg*.811+y*(.328-slope),.745);
    const L=side(-1),R=side(1);
    const point=(t,v,h,n,c)=>({
      p:[p[0]+x*len*t-y*width*v,p[1]+y*len*t+x*width*v,
        p[2]+rise*t+len*h+twist*width*v],n,c
    });
    const green=mat===M.leaf,light=mix(base,tip,.788),shade=mix(base,tip,.334);
    const A={p,n:axis,c:base},D=point(.417,.069,curl,axis,green?tone(light,1.4):light);
    const left=point(.251,-.793,-.069,L,shade),right=point(.319,.812,-.126,R,light);
    const pin=point(short,-1.158,-.191,L,tone(tip,green?1.159:.916));
    const nick=point(.574,-.238,.021,axis,shade),end=point(1,.164,.103,R,green?tone(tip,1.236):tip);
    tri(m,A,left,D,mat);tri(m,D,left,pin,mat);tri(m,D,pin,nick,mat);
    tri(m,D,nick,end,mat);
    if(detail){
      const notch=point(.686,.457,-.036,R,base),side=point(.873,1.243,-.251,R,tip);
      tri(m,D,end,notch,mat);tri(m,D,notch,side,mat);tri(m,D,side,right,mat);
    }else tri(m,D,end,right,mat);
    tri(m,D,right,A,mat);
  }
  // 枝头的雪沿主枝压成一个软脊，截面的两侧滚进松针里。阴面留蓝，迎光处留白。
  const snowRim=[[-.435,-.212],[-1,-.08],[-.697,.188],[.412,.296],[1,.011],[.531,-.205]];
  function firSnow(m,axis,a,len,spread,sd,detail){
    const x=cos(a),y=sin(a),h=min(2.53,len)*(.699+.472*H(sd,72));
    const blue=rgb('#98bace'),snow=rgb('#f2f9fb'),base=axis(.083),tip=axis(.979);
    const A={p:base,n:norm(-x,-y,.47),c:blue},B={p:tip,n:norm(x,y,.451),c:rgb('#bad4e3')};
    const n=detail?4:3;
    let prev;
    for(let k=0;k<n;k++){
      const u=2*k/(n-1)-1,t=.523+.342*u+.048*(H(sd,k+411)-.5),p=axis(t),row=[];
      const size=1-.366*u*u,lean=.284*sin(sd+k*1.781);
      const sideScale=spread*(.409+.356*H(sd,k+83))*size;
      for(const [v,z] of snowRim){
        const w=sideScale*(v+lean*.743),tilt=u*.849;
        const forward=(u*(.054-.124*v*v)+lean*.153*v)*len;
        const normal=norm(x*tilt-y*v,y*tilt+x*v,z*4.6+.19);
        const c=mix(blue,snow,clamp(.367+z*2.47+.188*lean*v));
        row.push({p:[p[0]+x*forward-y*w,p[1]+y*forward+x*w,
          p[2]+h*size*(z+lean*.311*v+.046*sin(sd+k*2.167))],n:normal,c});
      }
      for(let j=1;j<row.length;j++){
        if(prev){
          tri(m,prev[j-1],prev[j],row[j],M.snow);
          tri(m,prev[j-1],row[j],row[j-1],M.snow);
        }else tri(m,A,row[j-1],row[j],M.snow);
        if(k===n-1)tri(m,row[j-1],row[j],B,M.snow);
      }
      prev=row;
    }
  }
  function fir(m,p,h,span,sd,o,floor,id){
    // 门口斜坡上的冷杉留出较高的枝下空间，靠近主路的树能从低枝下看见山坡。
    const lane=id==='mountain'&&o.view?clamp((10-hypot(p[0]-o.view.u,p[1]-o.view.v))/4.73):0;
    // 冰湖岸边先长高、再向开阔的水面伸枝。低枝保留在背水的一侧，给岸边通行及抛竿留出净空。
    const shore=id==='snow'?clamp((10.2-hypot(p[0]-32,p[1]-18))/3.9):0;
    const toLake=shore?Math.atan2(18-p[1],32-p[0]):0;
    h=max(h,19.72*shore);
    const a0=TAU*H(sd,11),r=min(.42,.018*h),shade=H(sd,99);
    const snow=o.snowy||p[2]>8,spring=o.season==='spring';
    const color=snow?mix('#356462','#49776c',shade):mix('#356957','#558251',shade);
    const lean=.647+.459*H(sd,48),trunk=t=>xyz(p,a0,lean*t*t,t*h,.179*sin(t*3.317));
    const near=shore||lane||p[1]>27&&p[0]>11&&p[0]<39,skin=near?[]:null;
    tube(m,[[...add(p,0,0,-.4),1.48*r,'#5f483c'],[...trunk(.2),r],[...trunk(.54),.75*r,'#885f4c'],
      [...trunk(.8),r*.41],[...trunk(1),.032,'#6f4e3e']],'#805b45',M.bark,10,.095,false,skin);
    rootFan(m,p,r,a0,'#825e47',sd,floor);
    if(snow||id==='forest'||id==='lake')footing(m,p,r,a0,sd,floor,snow);
    if(near){
      const sw=m.sway;m.sway=.001;
      climb(m,skin,sd,'pine',o.season,snow,id,'#805b45',o.view);
      m.sway=sw;
    }
    const sun=snow?'#aecbb7':spring?'#c9dd79':'#a7c779';
    for(let k=0;k<7;k++){
      const start=.269+.098*k+lane*.137*max(0,1-k*.25),branches=7-Math.floor(.616*k);
      for(let j=0;j<branches;j++){
        const seed=sd*39+k*7+j,a=a0+j*TAU/branches+k*2.149+H(seed,6)*.46;
        const edge=shore*clamp(.91+.71*cos(a-toLake));
        const clear=edge*max(0,1-k*.174);
        const P=trunk(start+.079*H(seed,1)+.29*clear),weight=snow&&H(seed,51)>.119;
        const len=span*(.766+H(seed,3)*.371)*(1-k*.116)*(1-.128*clear),b=TAU/(branches*2);
        const lift=h*(.078+.083*H(seed,4)),sign=H(seed,5)>.5?1:-1;
        const axis=t=>xyz(P,a,len*t,lift*(.827*t*t-1.177*t)+len*.308*t**4+h*.0187*max(0,k-3)*t,
          sign*.117*sin(t*3.14));
        const end=axis(1),joint=axis(.589);
        if(k<3)tube(m,[[...P,.071],[...joint,.048],[...end,.012]],'#644936',M.bark,4);
        // 每根侧枝都在实体木枝的两段折线上取根，避免主枝弯折时悬空。
        const spine=t=>t<.589?mid(P,joint,t/.589):mid(joint,end,(t-.589)/.411);
        const begin=m.w.length,spread=len*sin(b);
        const deep=tone(color,.694+k*.037),light=mix(color,sun,.382+k*.045);
        const midtone=mix(deep,light,.447),T=norm(-cos(a)*.116,-sin(a)*.116,1);
        const root={p:P,n:T,c:deep},tip={p:end,n:T,c:light};
        // 窄脊将左右侧枝连到木质主枝。靠下层的长枝分叉较多，顶层收拢成顶芽。
        for(const side of [-1,1]){
          const ridge={p:xyz(joint,a,0,-len*.087,side*spread*.361),
            n:norm(-sin(a)*side*.681,cos(a)*side*.681,.754),c:midtone};
          const crest={p:joint,n:T,c:tone(midtone,1.18)};
          tri(m,root,ridge,crest,M.leaf);tri(m,crest,ridge,tip,M.leaf);
          const count=k<3?near&&k===0?5:4:k<5?3:2;
          for(let i=0;i<count;i++){
            const key=seed*17+2*i+(side>0?1:0);
            const t=.061+.775*(i+.081+.421*H(key,79))/count;
            const origin=spine(t),L=spread*(.553+.399*sin(t*3.631))*(.741+.491*H(key,8));
            const dir=a+side*(1.42-.841*t+.257*(H(key,7)-.5));
            const drop=L*((weight?-1.598:-1.227)+.691*t+.862*H(key,81));
            const width=len*(.309+.113*H(key,14))/count;
            const tint=mix(midtone,light,.418+.578*H(key,43));
            needles(m,origin,dir,L,drop,width,key,deep,tint,M.leaf,near?k<3:k===0&&i%2===0);
            // 从主雪脊向背风侧分一小簇，让长枝的青色下缘穿插在积雪间。
            if(weight&&k<2&&side===sign&&i===1+j%2&&H(seed,427)>.231){
              needles(m,origin,dir-side*.047,L*.799,drop*.703+L*.132,width*.841,
                key+43,'#789db6','#ebf6f8',M.snow);
            }
          }
        }
        const head=spine(.656);
        needles(m,head,a+.114*sign,len*.497,end[2]-head[2]-.073*len,spread*.227,seed,deep,light,M.leaf,true);
        if(weight)firSnow(m,spine,a,len,spread,seed,near&&k<3);
        if(!snow&&k<4&&H(sd,j+k*8)>.881){
          const q=spine(.73);
          turn(m,q,[[.021,-.526],[.091,-.36],[.087,-.193],[.031,-.016]],'#9e6749',M.bark,5);
        }
        const load=weight?.113:.228;
        if(k<3){
          const x=end[0]-P[0],y=end[1]-P[1],z=(end[2]-P[2])/K;
          flex(m,begin,P,spread*.958,load,{u:cos(a)/len,v:sin(a)/len,x,y,z,
            bx:joint[0]-P[0]-.589*x,by:joint[1]-P[1]-.589*y,bz:(joint[2]-P[2])/K-.589*z});
        }else flex(m,begin,P,len*1.09,load);
      }
    }
    // 顶端背风的小枝更短。朝上的嫩梢留早春的黄绿，受雪的末梢仍能看到青色下缘。
    for(let j=0;j<25;j++){
      const seed=sd*37+j,t=(j+.563*H(seed,41))/25,base=trunk(.658+.324*t);
      const a=a0+2.399963*j+.243*H(seed,117),len=span*(.493-.424*t)*(.749+.472*H(seed,14));
      const rise=h*(.021+.043*H(seed,79)),frost=snow&&H(seed,47)>.296;
      const begin=m.w.length,shade=tone(color,.898),lit=mix(color,sun,.493+.267*t);
      needles(m,base,a,len,rise,len*.343,seed,shade,lit);
      if(frost)needles(m,base,a+.146,len*.883,rise*.934+.115,len*.267,seed+13,
        '#8bafbd','#ecf4f7',M.snow);
      flex(m,begin,base,len+.183,frost?.109:.249);
    }
  }
  // 椰树先朝光弯曲再向上抽梢。叶肋贯通，羽片从弧线上连续分出。
  // 枝条按叶序绕冠心展开。椰子的羽片逐根下垂，蕉叶沿侧脉开裂，沙漠椰枣的叶刺更短也更挺。
  function palm(m,p,h,span,sd,floor,id){
    const coast=id==='sea'||id==='beach',date=id==='desert',plantain=!coast&&!date&&H(sd,401)>.264;
    const a0=H(sd,51)*TAU,bend=min(1.94,h*(.04+.088*H(sd,44))),rad=min(.31,h*.016);
    const at=t=>xyz(p,a0,bend*t*t*(2.6-1.6*t),h*t,sin(t*3.14)*.2),path=[];
    const wood=coast?mix('#886454','#9b7150',H(sd,14)):date?'#97613d':plantain?'#7a8545':'#946e54';
    path.push([...add(p,0,0,-.45),rad*1.5,tone(wood,.64)]);
    // 椰树下部日晒褪色，树冠附近的旧叶痕收窄，环间留浅色木质部。
    const rings=plantain?8:coast?min(18,max(10,Math.round(h*.91))):13;
    for(let i=0;i<=rings;i++){
      const f=(i+.173*H(sd,i+12))/rings,t=i===rings?1:coast?f+.123*f*(1-f):f;
      const r=rad*(.98-.31*t+.28*Math.exp(-t*6));
      const c=coast?mix(wood,'#dab278',.171+.268*H(sd,i+65)+.147*t*t):
        mix(wood,plantain?'#a9be64':'#c19b6c',.09+.49*t*t);
      path.push([...at(t),r,c],[...at(t+(coast?.152/rings:.01)),r*1.11,tone(wood,.72)]);
    }
    const skin=coast?[]:null;
    tube(m,path,wood,M.bark,coast?8:7,.048,false,skin);
    if(coast)for(let i=0;i<rings;i++){
      const row=skin[2+i*2],j=Math.floor(i*3+sd)%8,A=row[j],B=row[(j+1)%8];
      const d=row[(j+2)%8],s=.074+.103*H(sd+17,i),c=mix(wood,'#ebbf86',.36+.33*H(sd+12,i));
      const tip=(p,t)=>({p:add(p.p,.027*p.n[0],.027*p.n[1],s*t),n:p.n,c});
      const l=tip(B,1),r=tip(d,.414);
      tri(m,A,B,l,M.bark);tri(m,B,d,r,M.bark);tri(m,B,r,l,M.bark);
    }
    rootFan(m,p,rad,a0,wood,sd,floor);
    const top=at(1),w=m.sway;
    const sheath=plantain?'#8eac44':date?'#bf9353':'#806535';
    for(let k=0;k<11;k++){
      const a=a0+k*2.399,p=xyz(top,a,.113,-1.092+.575*H(sd,k));
      blade(m,p,a,.267,.933+.372*H(k,sd),.182,.238,tone(sheath,.761+.38*H(k,sd+91)),M.bark);
    }
    if(coast){
      // 果序从叶鞘内生出。角状花被贴住萼端，每批果实有自己的成熟度。
      const n=3+Math.floor(3*H(sd,41)),ripe=H(sd,85);
      for(let k=0;k<n;k++){
        const a=a0+k*2.399,r=.153+H(sd,k+38)*.052;
        const q=xyz(top,a,.338+.119*H(sd,k+34),-1.512+H(sd,k)*.461);
        const col=mix('#759248','#d99738',clamp(ripe+H(sd,k+671)*.456-.253));
        const calyx=xyz(q,a,-.049,r*3.96);
        arc(m,add(top,0,0,-.214),xyz(top,a,.349,.037),calyx,.032,.024,'#907032',M.bark,4,3);
        const dx=-.049*cos(a),dy=-.049*sin(a);
        turn(m,q,[[.042,.008,tone(col,.581)],[r*.978,r*1.47,col],[r*.882,r*3.31,tone(col,1.184),dx,dy],
          [.047,r*4.141,'#5c7038',dx,dy]],col,M.flat,7);
        for(let j=0;j<3;j++)blade(m,calyx,a+2.094*j,r*.815,-r*1.086,.047,.028,'#7d6b31',M.bark);
      }
    }else if(date){
      for(let k=0;k<3;k++){
        const a=a0+k*2.399,q=xyz(top,a,.52,-1.1);
        beam(m,top,q,.031,'#b4914c',M.leaf,.021,4);
        for(let j=0;j<8;j++){
          const b=j*2.399,q1=xyz(q,b,.157,-.37-.913*H(j,sd+k));
          blade(m,q,b,.16,q1[2]-q[2],.086,.053,j%3?'#ae5926':'#f8a034',M.flat);
        }
      }
    }
    const count=(plantain?11:date?16:coast?13:12)+Math.floor(H(sd,251)*3);
    for(let j=0;j<count;j++){
      const seed=sd*23+j,tier=(j+.17*H(seed,41))/count,old=tier<.115;
      const a=a0+j*2.399963+.32*H(seed,93),D=cos(a),E=sin(a);
      const L=span*(.714+H(sd,10+j)*.289)*(old?.624:tier>.82?.763:1);
      const up=(tier-(date?.614:plantain?.718:.817))*L*(old?2.43:2.09);
      const arch=L*(.513+.362*H(seed,71))*(date?.68:1);
      const hue=plantain?'#276e4b':date?'#4d7954':coast?mix('#1d6658','#3c7850',H(sd,25)):'#397f56';
      const color=old?mix('#886242','#ddac58',H(seed,81)*.713):
        mix(hue,plantain?'#a3ce3d':date?'#bad47b':'#b5c84b',tier*.648+.14*H(seed,83));
      const bright=mix(color,'#e8d869',.498),q=add(top,0,0,(tier-.35)*.483);
      const wind=(coast?.219:.133)*sin(sd+j*2.399),scale=H(seed,17);
      const rib=(t,w=0)=>xyz(q,a,L*t*(1.119-.119*t),up*t+arch*sin(t*3.02),wind*L*t*t+w);
      const begin=m.w.length;
      const n=old?7:plantain?10:coast?14:11;
      for(let i=0;i<n;i++){
        const t=i/n,u=(i+1)/n,b=rib(t),c=rib(u);
        const width=.021*L*(1-t*.866),tip=.021*L*(1-u*.866);
        const slope=(up+arch*3.02*cos(3.02*t))/(L*K),C=tone(color,.791+.167*t);
        const N=norm(-D*slope,-E*slope,1);
        // 浅色中脉在叶片正反两面连续可见。末端留尖，避免重复的截平轮廓。
        const v=(p,n,col)=>({p,n,c:rgb(col)});
        const A=v(rib(t,-width),N,bright),B=v(rib(t,width),N,C);
        const J=v(rib(u,-tip),N,bright),O=v(rib(u,tip),N,color);
        tri(m,A,B,J,M.leaf);tri(m,J,B,O,M.leaf);
        if(i===0)continue;
        for(const sg of [-1,1]){
          const jitter=H(seed,i*2+sg*.25);
          if(!plantain&&old&&jitter<.168)continue;
          const U=(t+u)*.5,profile=sin(Math.PI*U)**.55;
          const s=L*profile*(plantain?.255:date?.187:.244)*(.852+.207*jitter);
          const slit=plantain&&jitter<.764;
          const sideN=norm(N[0]-sg*E*.53,N[1]+sg*D*.53,N[2]);
          const fall=s*(.364+U*(date?.427:1.061)+.302*jitter)*(coast?.882+.263*H(seed,sg*41+i):1);
          const turn=plantain?.037:coast?.072+.086*U+.028*jitter:jitter*.094+.087;
          const P=v(b,N,C),Q=v(c,N,color),f=.815+.269*jitter;
          const glint=tone(color,min(1.34,f+.209));
          if(slit){
            const e=v(xyz(b,a,L*turn,-fall,s*sg),sideN,tone(color,f));
            const g=v(xyz(c,a,L*turn,-fall*.95,s*sg),sideN,glint);
            tri(m,P,Q,g,M.leaf);tri(m,P,g,e,M.leaf);
          }else{
            const e=v(xyz(b,a,L*turn*.437,-fall*.394,s*sg*.556),sideN,tone(color,f));
            const g=v(xyz(c,a,L*turn*.519,-fall*.39,s*sg*.578),sideN,tone(color,f+.098));
            const end=v(xyz(mid(b,c,.415),a,L*turn,-fall,s*sg),
              coast?norm(N[0]-sg*E*.931,N[1]+sg*D*.931,N[2]*.578):sideN,glint);
            tri(m,P,Q,g,M.leaf);tri(m,P,g,e,M.leaf);
            if(coast&&i>1&&i<n-1&&H(seed*sg,i+147)<.237){
              // 老羽片沿平行叶脉撕开。裂口有深浅，远看仍是连续弧线。
              const notch=v(mid(mid(e.p,g.p),end.p,.345),sideN,color);
              const l=v(mid(e.p,xyz(end.p,a,-L*.033,0),.867),end.n,end.c);
              const r=v(mid(g.p,xyz(end.p,a,L*.027,0),.986),end.n,glint);
              tri(m,e,g,notch,M.leaf);tri(m,e,notch,l,M.leaf);tri(m,notch,g,r,M.leaf);
            }else tri(m,e,g,end,M.leaf);
          }
        }
      }
      blade(m,rib(1),a,L*.116,-L*.158,.049*L,.036*L,color);
      flex(m,begin,q,L*1.043,(coast?.349:.274)+.137*scale);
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
  // 菌盖上的残膜沿着实际表面的切平面生长，边缘压入表皮。较成熟的菌盖留下断续的浅色环纹。
  function capFlecks(m,shell,n,span,pale,cap,sd,bell,close){
    const lift=(p,N,d)=>add(p,N[0]*d,N[1]*d,N[2]*d*K);
    const between=(p,q)=>norm(p[0]-q[0],p[1]-q[1],(p[2]-q[2])/K);
    const count=close?22:12,low=bell?10:close?6:0;
    for(let j=0;j<count+low;j++){
      const side=j>=count,k=side?4:5+j%3,seed=sd*37+j;
      const i=(sd+(side?Math.floor((j-count+.213*H(seed,28))*n/low):Math.floor(j*2.399)))%n;
      const fraction=side?.243+.536*H(sd,j+19):0;
      const on=u=>mid(shell[k][u].p,shell[k+1][u].p,fraction);
      const P=on(i),along=between(on((i+1)%n),on((i+n-1)%n));
      const up=between(shell[k+1][i].p,shell[side?k:k-1][i].p);
      const N=norm(...cross(along,up)),tangent=norm(...cross(along,N)),edge=norm(...cross(N,tangent));
      const R=min(span*(.024+.048*H(sd,j+7)),.178)*(k===7?.674:1),depth=R*(bell?.391:.317);
      const size=close?9:6;
      const tint=mix(pale,j%3?'#ffe3ab':'#eee5ed',side?.531:.719),border=mix(cap,tint,.327);
      const center={p:lift(P,N,depth),n:N,c:tone(tint,1.084)};
      let prev;
      for(let b=0;b<=size;b++){
        const a=(b%size)*TAU/size,r=R*(.73+.33*H(seed,b%size)),u=r*cos(a),v=r*sin(a)*1.163;
        const node=(t,h,c)=>{
          const q=lift(lift(lift(P,N,h),edge,u*t),tangent,v*t);
          return {p:q,c,n:norm(...N.map((v,i)=>v+.497*t*(cos(a)*edge[i]+sin(a)*tangent[i])))};
        };
        const lip=node(.74,.748*depth,tint),wall=node(1,-.583*depth,border);
        if(prev){
          tri(m,center,prev.lip,lip,M.flat);
          tri(m,prev.lip,prev.wall,wall,M.flat);tri(m,prev.lip,wall,lip,M.flat);
        }
        prev={lip,wall};
      }
    }
  }
  function mushroom(m,p,h,span,sd){
    const a=H(sd,24)*TAU,type=H(sd,5),flared=type>.61,bell=type<.29;
    const angle=.066+H(sd,9)*.234,top=xyz(p,a,h*.057,h);
    const cap=flared?'#735da5':bell?'#b54e82':H(sd,7)<.48?'#b76f95':'#655895';
    const pale=flared?'#4fc1c7':bell?'#e4a06d':'#c384c9',fiber=mix('#b3a5bf',pale,.17),r=min(.53,h*.0397);
    const base=add(p,0,0,-.359),P=add(p,0,0,h*.149),Q=xyz(p,a,-.259,h*.447),R=xyz(p,a,h*.033,h*.801);
    const stalk=[[...base,r*1.826,'#635979'],[...P,r*1.029],[...Q,r*.692],[...R,r*.633],
      [...add(top,0,0,-.493),r*1.279],[...top,r*1.36]];
    const skin=[];
    tube(m,stalk,fiber,M.flat,12,.139,false,skin);
    // 菌丝沿弯曲的表皮生长，低处束成纵向的细脊，成熟菌褶有浅色的薄裙边。
    for(let i=0;i<12;i++){
      const k=(i+1)%12,b=a+i*TAU/12;
      if(i%3===1){
        const rise=xyz(mid(P,Q,.138),b,r*.83,h*.098);
        const end=xyz(mid(Q,R,.291),b,r*.65,.018);
        tube(m,[[...skin[0][i].p,.096*r],[...rise,.055*r],[...end,.018*r]],mix(fiber,cap,.443),M.flat,3);
      }
      if(bell||i%3!==1){
        const edge=(j,d)=>xyz(R,j*TAU/12,d,-.161*h*(.745+.187*cos(j*2.11)));
        const A=skin[3][i].p,B=skin[3][k].p,C=edge(k,r*1.197),D=edge(i,r*1.197);
        m.quad(A,B,C,D,i%2?tone(fiber,.886):fiber,M.flat);
        m.quad(C,D,add(D,0,0,-.092),add(C,0,0,-.092),tone(pale,.781),M.flat);
      }
    }
    const n=32;
    // 菌盖外缘不是固定圆。杯形边低高起伏，钟形向下收，平展形偶有自然撕裂。
    const ring=(i,t,d)=>{
      const b=i*TAU/n;
      const lobe=flared?.117:.068;
      const R=t*span*(1+lobe*sin(b*5+sd)+.065*cos(b*3+sd)+.036*sin(b*9));
      const ripple=.173*sin(4*b+a)+.071*sin(b*7)+.036*cos(b*11+sd);
      return xyz(top,b,R,d*span+R*(angle*cos(a+b)+ripple*t));
    };
    const profile=flared?[[.07,-.54],[.37,-.386],[.696,-.171],[.941,.187],[1,.296],[.979,.445],[.719,.363],[.381,.158],[.017,.061]]:
      bell?[[.088,-.617],[.326,-.442],[.657,-.473],[.837,-.672],[.875,-.526],[.801,.271],[.616,1.014],[.282,1.589],[.011,1.747]]:
      [[.057,-.557],[.34,-.269],[.618,-.351],[.963,-.284],[1,-.063],[.983,.302],[.768,.746],[.481,1.098],[.009,1.298]];
    const shell=[];
    for(let k=0;k<profile.length;k++){
      const [t,z]=profile[k],band=[];
      for(let i=0;i<n;i++){
        const b=i*TAU/n,P=ring(i,t,z);
        const color=k<4?mix(fiber,pale,i%2?.69:.361):k===4?mix(pale,cap,.284):
          k===5?mix(cap,pale,.261):tone(cap,.963+.179*H(i,sd)+.13*sin(5*b+a));
        const slope=k<4?-1.349:k===4?.183:k===5?.716:k===6?1.227:2.788;
        band.push({p:P,n:norm(cos(b),sin(b),slope),c:color});
      }
      if(k)strip(m,shell[k-1],band,M.flat);
      shell.push(band);
    }
    // 每条菌褶附着在实际菌盖下方，向外缘自然分叉，避免薄片与盖面重叠闪烁。
    for(let i=0;i<n;i++){
      const k=(i+1)%n,A=shell[3][i].p,B=shell[3][k].p;
      const lower=(j,k)=>add(shell[j][k].p,0,0,-span*(j===2?.117:.074));
      let prev;
      for(let j=0;j<4;j++){
        const root=shell[j][i].p,inner=mid(root,shell[j][k].p,.479);
        const q=mid(lower(j,i),lower(j,k),.479),glow=i%3===1;
        if(prev){
          if(glow&&j>1){
            const line=mid(q,root,.14),last=mid(prev.q,prev.root,.141);
            m.quad(prev.root,root,line,last,tone(fiber,.862),M.flat);
            m.quad(prev.q,q,line,last,pale,M.glow);
          }else m.quad(prev.root,root,q,prev.q,tone(fiber,.862),M.flat);
          m.quad(prev.inner,inner,q,prev.q,tone(cap,1.077),M.flat);
        }
        prev={root,inner,q};
      }
      const rimA=add(A,0,0,-.089),rimB=add(B,0,0,-.089);
      const glow=.5+.5*cos(i*TAU/n*5+a);
      m.quad(A,B,rimB,rimA,mix(pale,fiber,.361*glow),glow>.21?M.glow:M.flat);
      if(i%4===1&&H(i,sd+131)>.239){
        const tip=add(A,0,0,-.31-H(sd,i+12)*1.227),s=.64+H(sd,i)*.732;
        m.stem(A,tip,.021,.009,cap,M.flat,3);
        turn(m,tip,[[.019*s,-.167],[.056*s,-.114],[.064*s,-.033],[.047*s,.062],[.011*s,.167]],
          mix(pale,'#ffe2bf',.279),M.glow,6);
      }
    }
    const peak=add(top,0,0,profile.at(-1)[1]*span);
    for(let i=0;i<n;i++)m.tri(peak,shell.at(-1)[i].p,shell.at(-1)[(i+1)%n].p,cap,M.flat);
    capFlecks(m,shell,n,span,pale,cap,sd,bell,p[1]>27&&p[0]>9&&p[0]<39);
    // 树侧的木耳状子实体有扇形边、锯齿褶皱和深浅渐变。
    for(let j=0;j<(bell?1:3);j++){
      const b=a+1.888+j*.789,t=.217+j*.241,q=mid(P,Q,t);
      const size=r*(.872+H(sd,j+87)*1.074);
      const at=(u,v)=>xyz(q,b+u,size*(.451+v*(.823+.102*sin(u*7+sd))),
        size*(.064+.319*v+.131*v*sin(u*4+j)));
      for(let i=0;i<9;i++){
        const u=(i/9-.5)*2.174,v=u+2.174/9;
        const A=at(u,.817),B=at(v,.817),L=at(u,1),T=at(v,1);
        m.tri(q,A,B,cap,M.flat);m.quad(A,B,T,L,pale,M.flat);
        m.quad(L,T,add(T,0,0,-.097),add(L,0,0,-.097),tone(fiber,.783),M.flat);
      }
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
    const lowLimit=sp==='oak'||sp==='acacia'||sp==='jungle'?max(1.561,h*.128):1.32;
    const span=min(h*(sp==='acacia'?.294:sp==='pine'?.163:sp==='palm'?.25:.205),max(lowLimit,clearance*.824));
    if(sp==='pine')fir(m,p,h*1.11,span,sd,o,floor,id);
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
  // 剖露的石英晶洞。外侧基岩有厚度，内壁由玉髓层过渡到从凹面向外生长的晶簇。
  function geode(m,p,s,sd,az){
    const n=17,amber=H(sd,441)>.684;
    const rind=amber?'#ba7953':'#716b8e',rim=amber?'#e3ac75':'#8bbec1';
    const tip=amber?'#ffdc87':'#95e7df',root=amber?'#805451':'#395478';
    const center=add(p,0,0,.859*s);
    const point=(a,r,thrust)=>{
      const dist=r*s*(1+.081*cos(3*a+.412*sd)+.131*cos(5*a+sd));
      return xyz(center,az,s*thrust+.137*dist*sin(a),K*.937*dist*sin(a),dist*cos(a));
    };
    const tiers=[[.09,-.397,'#424353'],[.476,-.334,'#4f4b64'],[.598,-.146,'#5d6272'],[.631,.042,'#535871'],
      [.584,.154,rind],[.538,.126,rim],[.491,.143,rind],[.44,.133,rim],[.39,.087,root],[.296,-.108,root],[.111,-.23,root]];
    const grid=tiers.map(([r,d,c],j)=>Array.from({length:n},(_,i)=>{
      const a=i*TAU/n,noise=(H(i+sd,j)-.547)*(j>3?.029:.081);
      return {p:point(a,r,d+noise),c:tone(c,.821+.248*H(i,sd+j))};
    }));
    for(let j=1;j<grid.length;j++)for(let i=0;i<n;i++){
      const k=(i+1)%n,col=grid[j][i].c;
      m.tri(grid[j-1][i].p,grid[j-1][k].p,grid[j][i].p,col,M.rock);
      m.tri(grid[j][i].p,grid[j-1][k].p,grid[j][k].p,tone(col,1.067),M.rock);
    }
    for(let j=0;j<n;j++){
      m.tri(grid[0][j].p,grid[0][(j+1)%n].p,point(0,0,-.389),'#4f4853',M.rock);
      m.tri(grid.at(-1)[j].p,grid.at(-1)[(j+1)%n].p,point(0,0,-.273),root,M.rock);
    }
    for(let j=0;j<33;j++){
      const row=j<17?8:j<27?9:10,col=j<n?j:Math.floor((j*2.713)%n);
      const A=grid[row][col].p,a=TAU*col/n,k=sd*97+j;
      const len=s*(.129+.194*H(k,55)),r=s*(.039+.031*H(k,2));
      const q=xyz(A,az,len*.556,-sin(a)*K*len*.384,-cos(a)*len*.441);
      const B=xyz(A,az,len,-sin(a)*K*len*.687,-cos(a)*len*.641);
      const at=(p,i,r)=>xyz(p,az,0,K*r*cos(i*TAU/5+a),r*sin(i*TAU/5+a));
      const shade=mix(root,tip,.36+.351*H(k,j));
      for(let i=0;i<5;i++){
        const u=at(A,i,r),v=at(A,i+1,r),x=at(q,i,r*.807),y=at(q,i+1,r*.807);
        m.tri(u,v,x,i%2?shade:root,M.pice);m.tri(x,y,v,shade,M.pice);
        m.tri(x,y,B,i%2?tip:rim,i===1&&j%4===1?M.glow:M.pice);
      }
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
        const light=id==='cave'&&s>.49;
        if(light){
          const t=.347+.214*H(sd,i+18);
          const L=mid(A,D,t),R=mid(B,C,t),x=mid(A,D,t+.043),y=mid(B,C,t+.043);
          const shade=mix(c,colors[0],.618),vein=mix(c,colors.at(-1),.629);
          m.triN(A,B,R,n,n,n,colors[0],colors[0],shade,M.pice);m.triN(A,R,L,n,n,n,colors[0],shade,shade,M.pice);
          m.quad(L,R,y,x,vein,M.pice);
          m.triN(x,y,C,n,n,n,shade,shade,c,M.pice);m.triN(x,C,D,n,n,n,shade,c,c,M.pice);
        }else{
          m.triN(A,B,C,n,n,n,colors[0],colors[0],c,M.pice);
          m.triN(A,C,D,n,n,n,colors[0],c,c,M.pice);
        }
        m.tri(D,C,tip,colors[colors.length-1],j%3||frost?M.pice:M.glow);
      }
    }
  }
  function grasses(m,p,s,seed,c,grain=false){
    const begin=m.w.length,tip=mix(c,'#ffe69b',.43),shade=tone(c,.664);
    const lean=H(seed,1)*1.11,T=norm(.442*cos(lean),.442*sin(lean),1);
    for(let i=0;i<7;i++){
      const a=seed+i*2.4,r=s*(.04+.25*H(seed,i)),len=s*(.6+.56*H(i,seed));
      const b=xyz(p,a,r*.54,-s*.13),pivot=xyz(b,a,r*.43,len*.629);
      const top=xyz(xyz(b,a,r,len),lean,s*(.114+.193*H(seed,i+8)),s*.08);
      const left=xyz(b,a,0,0,-s*.048),right=xyz(b,a,0,0,s*.048);
      const D=xyz(pivot,a,0,0,s*.033),E=xyz(pivot,a,0,0,-s*.033);
      const N=norm(-cos(a),-sin(a),.784),R=norm(-sin(a)*.346,cos(a)*.346,1);
      const color=tone(c,.889+.217*H(seed,i+37));
      m.triN(left,right,D,N,N,R,shade,shade,color,M.grass);
      m.triN(left,D,E,N,R,R,shade,color,c,M.grass);
      m.triN(E,D,top,R,R,T,c,color,tip,M.grass);
      if(grain&&i<2){
        const high=xyz(top,lean,.07,s*.55);
        m.stem(top,high,.032,.017,'#b39854',M.grass,3);
        for(let j=0;j<5;j++)blade(m,mid(top,high,j/6),j*2.4+a,.087,s*.28,.038,.053,tip,M.grass);
      }
    }
    flex(m,begin,p,.587*s,.33);
  }
  function fern(m,p,size,sd,wide=false){
    const begin=m.w.length;
    const count=5+Math.floor(H(sd,61)*3);
    for(let j=0;j<count;j++){
      const a=sd+j*2.399,R=size*(.614+.436*H(sd,j)),sweep=.117*sin(sd+j*2.121);
      const color=wide?j%2?'#44944a':'#257851':j%2?'#619148':'#89af58';
      const vein=mix(color,wide?'#d0d877':'#d3d768',.449),shade=tone(color,.703);
      const rise=wide?1.76+.579*H(sd,j+63):.891+.657*H(sd,j+31);
      const at=(t,b=0,z=0)=>xyz(p,a,R*t,R*(sin(t*2.44)*rise+z),R*(b+sweep*t*t));
      let edge=null;
      for(let i=0;i<=7;i++){
        const t=i/7,l=R*(.186+.213*sin(t*3.14))*(1-t*t*.61);
        const d=-rise*cos(t*2.44),N=norm(d*cos(a),d*sin(a),1);
        const width=wide?.039*Math.sqrt(1.01-t):.017;
        const light=tone(vein,.873+.26*t);
        const A={p:at(t,width),n:N,c:light},B={p:at(t,-width),n:N,c:tone(light,.837)};
        if(!edge){edge=[A,B];continue;}
        tri(m,edge[0],edge[1],B,M.leaf);tri(m,edge[0],B,A,M.leaf);
        for(const sg of [-1,1]){
          if(wide){
            // 中脉向两侧鼓起，外缘缺刻只在较老的叶片中出现，叶尖在末端收束。
            const color0=tone(color,.914+.128*H(sd+i,j+sg));
            const side=sg>0?0:1,root=edge[side],end=side?B:A;
            const sidePoint=(v,f,k)=>{
              const extent=sin(Math.PI*v)**.718*(.31+.086*H(sd,j+81));
              const P=at(v+.097*extent,sg*extent*f,-.61*extent*f);
              return {p:P,n:norm(N[0]-sg*sin(a)*.381,N[1]+sg*cos(a)*.381,N[2]),
                c:mix(shade,color0,k)};
            };
            const cut=(i>1&&i<7&&H(sd*i+sg,j)>.701)?.64:.946;
            const L=sidePoint(t-1/7,cut,.58),Q=sidePoint(t,.961,.94),midEdge=sidePoint(t-.078,1.033,.849);
            if(i>1)tri(m,root,L,midEdge,M.leaf);
            tri(m,root,midEdge,end,M.leaf);
            if(i<7)tri(m,midEdge,Q,end,M.leaf);
          }else if(i>1){
            const c=mix(color,vein,.271*t),P=at(t-(sg>0?.104:.052)),angle=a+sg*(1.273-.657*t);
            blade(m,P,angle,l*.723,l*(.461-.352*t),.057*R,.099*l,c,M.leaf,N);
          }
        }
        edge=[A,B];
      }
      if(!wide)blade(m,at(1),a,.136*R,-.183*R,.051*R,.049*R,vein);
    }
    flex(m,begin,p,.986*size,.34);
  }
  function leafBed(m,p,s,sd,id){
    const begin=m.w.length;
    const dry=id==='desert'||id==='savanna',sea=id==='beach'||id==='sea';
    if(sea)return screwPalm(m,p,s,sd);
    const n=dry?14:10;
    for(let i=0;i<n;i++){
      const a=i*2.399+sd,r=s*(.417+H(sd,i)*.397),h=s*(.42+i*.117);
      const color=dry?i%2?'#84a884':'#5a9077':i%2?'#7eb759':'#4f8748';
      const q=xyz(p,a,r*(1-i*.029),h),width=(dry?.114:.158)*s;
      const ridge=xyz(mid(p,q),a,0,s*(dry?.139:.46)),light=mix(color,'#e8d87b',.516);
      const N=norm(-cos(a),-sin(a),.63),T=norm(.254*cos(a),.254*sin(a),1);
      const middle=mix(color,light,.391),shade=tone(color,.724);
      for(const sg of [-1,1]){
        const A=xyz(mid(p,ridge,.77),a,.021,-.081*s,sg*width),B=xyz(mid(ridge,q,.446),a,.019,-.103*s,sg*width*.754);
        const R=norm(-.338*cos(a)-sg*.753*sin(a),-.338*sin(a)+sg*.753*cos(a),.702);
        m.triN(p,A,ridge,N,R,T,shade,color,middle,M.leaf);
        m.triN(A,B,ridge,R,R,T,color,color,middle,M.leaf);
        m.triN(ridge,B,q,T,R,T,middle,color,light,M.leaf);
        if(dry&&i%2===0){
          const trim=b=>xyz(b,a,-.01,.025*s,-sg*.017*s);
          const U=trim(A),V=trim(B);
          m.tri(A,U,V,light,M.leaf);m.tri(A,V,B,light,M.leaf);m.tri(B,V,q,light,M.leaf);
        }
      }
    }
    flex(m,begin,p,.749*s,dry?.143:.257);
  }
  const flowers={
    meadow:['#ff9479','#fff7df','#eab346','#ca9ade'],jungle:['#d83d36','#ff9a38','#fbcc53','#f96576'],
    forest:['#fce5bf','#a583ce','#f5b349','#e86d57'],lake:['#9e8bdc','#afcbe2','#fff3c2','#f9bbbc'],
    mountain:['#6a8bd9','#d9b9ff','#fff6d9','#f3d375'],academy:['#c4abed','#ea9eb9','#ffe6ac','#b770ca']
  };
  function wildflower(m,p,s,sd,id){
    const begin=m.w.length;
    const colors=flowers[id]||flowers.forest,clr=colors[Math.floor(H(sd,116)*colors.length)];
    const tall=id==='academy'||id==='jungle',light=mix(clr,'#fffad9',.411),shade=tone(clr,.743);
    const q=xyz(p,sd,.141*s,s*(.643+.486*H(sd,74)));
    m.stem(p,q,.021,.012,'#517849',M.leaf,3);
    for(const sg of [-1,1])blade(m,mid(p,q,sg>0?.28:.49),sd+sg*1.48,.19*s,.36*s,.078*s,.12*s,'#76a74f');
    if(tall){
      const top=xyz(q,sd,.149*s,.947*s),n=id==='jungle'?5:4;
      m.stem(q,top,.032,.016,'#6c9344',M.leaf,3);
      if(id==='jungle'){
        // 蝎尾蕉的舟形苞片交互伸出。顺着中脊分出两片翻卷的薄唇，黄花从苞腋里探出。
        const lip=mix(clr,'#ffbc39',.53),end=mix('#ffe45e','#c3c947',H(sd,71));
        for(let i=0;i<n;i++){
          const a=.732*sin(sd)+.292+i*Math.PI+.154*sin(i*1.62+sd),r=s*(1-i*.134),base=mid(q,top,i/n);
          const piece=(x,z,b,c,turn,slope)=>({p:xyz(base,a,x*r,z*r,b*r),
            n:norm(cos(a)-turn*sin(a),sin(a)+turn*cos(a),slope),c:rgb(c)});
          const root=piece(-.019,.01,0,shade,0,-.317);
          const keel=piece(.147,.023,0,shade,0,-2.14);
          const bow=piece(.277,.212,0,clr,0,-1.14);
          const tip=piece(.357-.018*i,.594,0,end,0,.083);
          for(const side of [-1,1]){
            const A=piece(.033,.171,.039*side,clr,2.16*side,1.167);
            const B=piece(.146,.201,.093*side,clr,2.407*side,.338);
            const C=piece(.277-.007*i,.332,.038*side,lip,1.416*side,.231);
            tri(m,root,keel,A,M.flat);tri(m,keel,B,A,M.flat);
            tri(m,keel,bow,B,M.flat);tri(m,bow,C,B,M.flat);tri(m,bow,tip,C,M.flat);
          }
          if(i<3){
            const inner=xyz(base,a,.097*r,.114*r);
            const bud=xyz(inner,a,.026*r,.214*r),spire=xyz(bud,a,.067*r,.113*r);
            const left=xyz(bud,a,0,0,-.036*r),right=xyz(bud,a,0,0,.036*r);
            m.tri(inner,left,right,'#e99e21',M.flat);
            m.tri(left,right,spire,'#ffdf52',M.flat);
            m.tri(inner,bud,spire,light,M.flat);
          }
        }
      }else{
        for(let j=0;j<n;j++){
          const root=mid(q,top,(j+.071)/n),a=sd+j*2.399,r=s*(.157-j*.012);
          const bend=xyz(root,a,r*.731,r*.467),lip=xyz(root,a,r*1.528,-r*.977),tip=add(lip,0,0,-r*.947);
          const upper=xyz(lip,a,-r*.259,r*1.109);
          tube(m,[[...root,.013*s],[...bend,.012*s],[...upper,.011*s]],'#749f62',M.leaf,3);
          const rings=[];
          for(let k=0;k<10;k++){
            const b=a+TAU*k/10,drop=(k%2?-.127:-.563)*r;
            const normal=norm(cos(b),sin(b),.217);
            rings.push([
              {p:xyz(lip,b,r*.686,r*.031),n:normal,c:mix(shade,clr,.796)},
              {p:xyz(lip,b,r*(k%2?.771:1.018),drop),n:normal,c:light}
            ]);
          }
          for(let k=0;k<10;k++){
            const [A,B]=rings[k],[C,D]=rings[(k+1)%10];
            tri(m,{p:upper,n:[0,0,1],c:shade},A,C,M.flat);
            tri(m,A,C,B,M.flat);tri(m,C,D,B,M.flat);
          }
          m.stem(upper,tip,.023*s,.019*s,'#ffe496',M.glow,4);
        }
      }
    }else{
      const meadow=id==='meadow',cup=id==='mountain'||id==='lake',n=meadow?8:5;
      const r=s*(.154+.059*H(sd,31));
      const center=add(q,0,0,r*.272),eye=add(center,0,0,r*.288);
      for(let j=0;j<n;j++){
        const a=sd+j*TAU/n,t=r*(.919+.137*H(sd,j)),width=r*(meadow?.381:.537);
        const lip=xyz(q,a,t,t*(cup?.847:.464)),crest=xyz(q,a,.548*t,t*(cup?.334:.137));
        const L=xyz(q,a,.635*t,(cup?.689:.484)*t,-width),R=xyz(q,a,.635*t,(cup?.689:.484)*t,width);
        m.tri(q,crest,L,shade,M.flat);m.tri(q,R,crest,clr,M.flat);
        for(const sg of [-1,1]){
          const ear=xyz(lip,a,-.071*t,.05*t,sg*width*.551);
          m.tri(crest,sg<0?L:R,ear,clr,M.flat);m.tri(crest,ear,lip,light,M.flat);
        }
        const A=xyz(center,a,.303*r),B=xyz(center,a+TAU/n,.303*r);
        m.tri(A,B,eye,j%2?'#ffbd36':'#e99419',M.flat);
        m.tri(q,A,B,'#b06f2d',M.flat);
      }
    }
    flex(m,begin,p,(tall?.956:.427)*s,.347);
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
  // 扇贝的壳脊随半径张开，文蛤稍圆，螺壳沿生长轴扭转。基部埋入细沙。
  function shell(m,p,s,sd,close=false){
    const a=sd*2.39996,f=H(sd,13),small=s<.157;
    const c=f>.754?'#b87454':f>.477?'#db9371':f>.175?'#d2a995':'#a8929d';
    const lip=mix(c,'#fff2c1',.721),detail=s>.394||close&&s>.202;
    if(f>.675&&s>.167){
      const n=detail?25:17,path=[];
      for(let i=0;i<=n;i++){
        const t=i/n,R=s*(.066+.267*t*t),angle=a+t*11.13;
        const q=xyz(p,angle,R*1.243,s*(.863-.504*t));
        const bell=i===n?1.156:i===n-1?1.054:1;
        path.push([...q,R*bell,tone(mix(c,lip,.177+.633*t),i%4===1?.841:1)]);
      }
      const end=path.at(-1),inside=mid(end,path.at(-3),.559);
      path.push([...mid(end,path.at(-2),.13),s*.278,lip],[...inside,s*.156,tone(c,.413)]);
      tube(m,path,c,M.flat,detail?9:6,.092,false);
      return;
    }
    // 扇贝的螺肋从铰合部向外放射，壳缘收薄，上卷后重新贴进沙里。
    const n=small?8:detail?26:12,w=f>.32?1.109:1.327;
    const org=xyz(p,a,-.319*s,s*.031),d=f>.32?1.08:.931;
    const profile=small?[.48,.941,1]:detail?[.137,.289,.467,.682,.799,.888,.934,.978,1]:[.369,.711,.908,.969,1];
    const point=(i,t)=>{
      const b=(i/n-.5)*2,rib=i%2===0?1:-1,arc=a+b*w*(.857+.143*t),sun=H(sd,i+16);
      const scallop=1+t*t*t*(rib*.023+.026*sin(17*b+.731*sd));
      const u=(1-.109*b*b)*t*scallop,sides=1-.741*b*b;
      const bulge=sin(Math.PI*t),h=(.412*bulge+.057+.047*rib*bulge)*sides-.183*t**41;
      const P=xyz(org,arc,u*d*s,h*s),tilt=(t-.508)*1.921;
      const N=norm(cos(arc)*tilt-sin(arc)*b*.152,sin(arc)*tilt+cos(arc)*b*.152,1.233);
      const streak=.117+.466*t+.216*cos(t*16.47+sun*.409)+.142*sun;
      const hue=tone(mix(c,lip,clamp(t>.9?.962:streak)),.916+.099*rib+.143*sun);
      return {p:P,n:N,c:t===1?tone(c,.784):hue};
    };
    const root={p:org,n:norm(-cos(a),-sin(a),.753),c:tone(c,.809)};
    let last;
    for(const t of profile){
      const row=Array.from({length:n+1},(_,i)=>point(i,t));
      for(let i=0;i<n;i++){
        if(!last)tri(m,root,row[i],row[i+1],M.flat);
        else{
          tri(m,last[i],row[i],row[i+1],M.flat);
          tri(m,last[i],row[i+1],last[i+1],M.flat);
        }
      }
      for(const edge of [0,n]){
        const before=last?last[edge].p:org,after=row[edge].p;
        const floor=q=>[q[0],q[1],p[2]-.089*s];
        m.quad(before,after,floor(after),floor(before),tone(c,.814),M.flat);
      }
      last=row;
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
    coffee:['#a46b49','#efc180'],forest:['#865939','#c3a16d'],jungle:['#845938','#ba9663'],meadow:['#aabb61','#d6c775'],
    savanna:['#ba703d','#e7b36d'],desert:['#d89761','#edc481'],lake:['#918572','#e1b875'],
    beach:['#e2b780','#f3d899'],sea:['#edd29a','#f8e0b1'],mountain:['#947b6d','#cac19f'],
    cave:['#54474a','#9b7669'],snow:['#b0c7db','#d7e6ed'],antarctic:['#8bafc8','#d5ebee'],
    academy:['#998e88','#d9c6ac'],undergrove:['#384354','#658997']
  };
  // 窄物件也可能横跨两块坡面。沿每格地表的同一条对角线裁切图案，保留顶点色。
  // 微起伏只用于把泥色、蹄印和印口分层，不靠漂在草地上方的平面掩盖坡度。
  function imprint(m,F,o){
    const mat=o.snowy?M.snow:M.soil,tiles=new Map();
    // 同一段脚印常在同一格内反复取样。只在跨格时查询地表和三角面法线。
    function tile(u,v,s,grass){
      const key=u*256+v*2+(s>0?1:0);
      let cell=tiles.get(key);
      if(!cell){
        const h=F.floor(u,v),z=F.floor(u+1,v+1);
        const dx=s>0?F.floor(u+1,v)-h:z-F.floor(u,v+1),dy=z-h-dx;
        cell={h,dx,dy,N:norm(-dx/K,-dy/K,1)};
        tiles.set(key,cell);
      }
      if(grass&&!cell.A){
        cell.A=F.swatch(u,v).normal;cell.B=F.swatch(u+1,v+1).normal;
        cell.C=F.swatch(s>0?u+1:u,s>0?v:v+1).normal;
      }
      return cell;
    }
    function clip(src,a,b,c){
      const out=[];
      for(let i=0;i<src.length;i++){
        const p=src[i],q=src[(i+1)%src.length],d=a*p[0]+b*p[1]+c,e=a*q[0]+b*q[1]+c;
        if(d>=0)out.push(p);
        if(d*e<0){
          const t=d/(d-e);
          const pt=[lerp(p[0],q[0],t),lerp(p[1],q[1],t),mid(p[2],q[2],t)];
          if(p.length===4)pt.push(lerp(p[3],q[3],t));
          out.push(pt);
        }
      }
      return out;
    }
    return (src,lift,grass=false)=>{
      let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
      for(const [x,y] of src){
        x0=min(x0,x);y0=min(y0,y);x1=max(x1,x);y1=max(y1,y);
      }
      for(let u=Math.floor(x0);u<x1;u++)for(let v=Math.floor(y0);v<y1;v++){
        let B=src;
        if(x0<u)B=clip(B,1,0,-u);
        if(x1>u+1)B=clip(B,-1,0,u+1);
        if(y0<v)B=clip(B,0,1,-v);
        if(y1>v+1)B=clip(B,0,-1,v+1);
        if(B.length<3)continue;
        for(const s of [1,-1]){
          const A=clip(B,s,-s,s*(v-u));
          if(A.length<3)continue;
          const cell=tile(u,v,s,grass),{h,dx,dy,N}=cell;
          const P=[],normal=[];
          for(const [x,y,,dz] of A){
            const a=x-u,b=y-v;
            P.push([x,y,h+a*dx+b*dy+(dz??lift)]);
            if(grass)normal.push(interpolate(cell.A,cell.B,cell.C,a,b));
          }
          for(let i=1;i<P.length-1;i++){
            const [x,y]=P[0],[a,b]=P[i],[c,d]=P[i+1];
            if(abs((x-a)*(d-b)-(y-b)*(c-a))<1e-7)continue;
            m.triN(P[0],P[i],P[i+1],normal[0]||N,normal[i]||N,normal[i+1]||N,
              A[0][2],A[i][2],A[i+1][2],grass&&!o.snowy?M.grass:mat);
          }
        }
      }
    };
  }
  // 按实际步距采样折线。切角后转弯两侧仍共用接点，覆土和足印都顺着局部方向。
  function strides(points,step){
    const chain=[points[0]];
    for(let i=1;i<points.length-1;i++){
      const p=points[i];
      for(const j of [i-1,i+1])chain.push([lerp(p[0],points[j][0],.18),lerp(p[1],points[j][1],.18)]);
    }
    chain.push(points[points.length-1]);
    const dist=[0];
    for(let i=1;i<chain.length;i++){
      const p=chain[i],q=chain[i-1];
      dist.push(dist[i-1]+hypot(p[0]-q[0],p[1]-q[1]));
    }
    const len=dist[dist.length-1],n=Math.ceil(len/step),out=[];
    for(let j=0,i=1;j<=n;j++){
      const d=j*len/n;
      while(i<dist.length-1&&d>dist[i])i++;
      const t=(d-dist[i-1])/(dist[i]-dist[i-1]),a=chain[i-1],b=chain[i];
      out.push({x:lerp(a[0],b[0],t),y:lerp(a[1],b[1],t),d,t:j/n});
    }
    for(let i=0;i<=n;i++){
      const p=out[max(0,i-1)],q=out[min(n,i+1)];
      out[i].a=Math.atan2(q.y-p.y,q.x-p.x);
    }
    return out;
  }
  const worn=(x,y,a,f,g,col)=>[x+cos(a)*f-sin(a)*g,y+sin(a)*f+cos(a)*g,rgb(col)];
  function interpolate(A,B,C,s,t){
    const a=1-max(s,t),b=min(s,t),c=abs(s-t);
    return [A[0]*a+B[0]*b+C[0]*c,A[1]*a+B[1]*b+C[1]*c,A[2]*a+B[2]*b+C[2]*c];
  }
  // 道肩沿用地表三角面的插色，避免弯道像一条不透光的色带。
  function turf(F,x,y){
    const u=Math.floor(x),v=Math.floor(y),s=x-u,t=y-v;
    return interpolate(rgb(F.swatch(u,v).color),rgb(F.swatch(u+1,v+1).color),
      rgb(F.swatch(s>t?u+1:u,s>t?v:v+1).color),s,t);
  }
  function tread(mark,F,way,width,color,sd,height){
    const path=strides(way,.343);
    const narrow=width<.45;
    let prev;
    for(const [i,p] of path.entries()){
      const {x,y,a,d,t}=p,seed=i+sd;
      const shoulder=narrow?clamp((F.dist(x,y)-.891)*2.231):1;
      if(!shoulder){prev=null;continue;}
      const fade=min(shoulder,min(t,1-t)*13);
      const k=width*(.94+.093*sin(d*1.863)+.18*H(seed,2))*(.172+.828*fade);
      const sway=width*.174*sin(2.2*d),tint=tone(color,.94+.101*H(seed,77));
      const lane=[-1,-.41,.34,1].map((f,j)=>{
        const edge=j===0||j===3;
        const q=worn(x,y,a,0,sway+k*(f+(H(seed,j+37)-.5)*(edge?.269:.127)),tint);
        // 泥色在边缘平缓落回草地。清晨斜光下，平抬的整条路肩会留两道黑边。
        q.push(edge?.005:.005+(height-.005)*fade);
        if(edge)q[2]=turf(F,q[0],q[1]);
        else if(narrow){
          // 踩踏处仍露出草根，背阴的硬地只留零星爪痕。
          const wear=.573+.194*sin(d*2.51+sd)+.133*cos(d*4.83)+.112*H(seed,j);
          q[2]=mix(turf(F,q[0],q[1]),tint,wear*fade);
        }else if(fade<1)q[2]=mix(turf(F,q[0],q[1]),tint,fade);
        return q;
      });
      if(prev)for(let j=1;j<lane.length;j++)mark([prev[j-1],prev[j],lane[j],lane[j-1]],height,true);
      prev=lane;
    }
  }
  // 蹄瓣、肉垫、蹦跳后的前后脚及蹼印各有不同的落足顺序。印口一侧受光，另一侧留泥。
  function tracks(mark,way,kind,stride,size,ink,rim,sd,firm){
    const path=strides(way,stride);
    for(let i=1;i<path.length;i++){
      const {x:x0,y:y0,a}=path[i],sign=i%2?-1:1,j=i+sd;
      if(firm&&i>1&&i<path.length-2&&H(j,44)<.167)continue;
      const lead=stride*(.105*sin(i*1.35)+.134*(H(j,42)-.5));
      const slide=size*(.469*sin(i*.729)+.349*(H(j,2)-.5));
      const x=x0+cos(a)*lead-sin(a)*slide,y=y0+sin(a)*lead+cos(a)*slide;
      const scale=size*(.91+.16*H(j,47)),heading=a+.27*(H(j,23)-.5);
      const shade=mix(tone(ink,.92+.19*H(j,9)),rim,H(j,58)*(firm?.344:.15)),lip=mix(shade,rim,.76);
      function pad(f,g,len,w,bend=0){
        const [u,v]=worn(x,y,a,f*scale,g*scale,shade);
        const ring=[];
        for(let k=0;k<8;k++){
          const t=TAU*k/8,u1=len*cos(t),v1=w*sin(t)*(.93-.15*cos(t));
          ring.push(worn(u,v,heading+bend,scale*u1,scale*v1,k===4||k===5?lip:shade));
        }
        mark(ring,.077);
      }
      const row=sign*(.96+.25*H(j,1));
      if(kind==='hoof'||kind==='camel'){
        const broad=kind==='camel';
        for(const k of [-1,1])pad(.12,row+k*.392,1,broad?.393:.321,-k*(broad?.06:.18));
      }else if(kind==='zebra'){
        // 斑马只有一趾。外缘呈马蹄形，后缘留出蹄叉的缺口。
        const [u,v]=worn(x,y,a,0,row*scale,shade);
        const at=(f,g,col)=>worn(u,v,heading,f*scale,g*scale,col);
        const cleft=at(-.221,0,lip);
        let prev=at(-.817,-.572,lip);
        for(let k=0;k<=9;k++){
          const t=(k/9-.5)*4.128,q=at(.94*cos(t),.846*sin(t),k<4?shade:ink);
          mark([cleft,prev,q],.077);
          prev=q;
        }
        mark([cleft,prev,at(-.817,.572,lip)],.077);
      }else if(kind==='hare'){
        for(const k of [-1,1]){
          pad(.93+.29*k,.745*k,.99,.411);
          pad(-1.31+k*.41,.388*k,.631,.325);
        }
      }else if(kind==='web'){
        const points=[[-.61,0],[.759,-.887],[.532,-.221],[1,0],[.531,.221],[.759,.887]];
        const [u,v]=worn(x,y,a,0,row*scale,ink);
        const at=([f,g])=>worn(u,v,a+sign*.31,f*scale,g*scale,f<0?lip:shade);
        for(let k=2;k<points.length;k++)mark([at(points[0]),at(points[k-1]),at(points[k])],.077);
      }else if(kind==='bear'){
        // 熊用整个脚掌落地，后掌的跟部比前掌长，五枚趾垫在前。
        pad(-.393,row,i%4<2?.84:.573,.789);
        for(let k=-2;k<=2;k++)pad(.637-.065*k*k,row+k*.367,.221,.164,k*-.117);
      }else{
        pad(-.316,row,.559,.716);
        for(let k=0;k<4;k++)pad(k&&k!==3?.631:.316,row+(k-1.5)*.457,.288,.194,(k-1.5)*-.319);
      }
    }
  }
  function spoor(m,id,o,F){
    if(!['forest','meadow','jungle','savanna','desert','snow','antarctic','mountain','cave'].includes(id))return;
    const [first,second]=F.dens,mark=imprint(m,F,o);
    const cold=o.snowy,dry=id==='desert'||id==='savanna',meadow=id==='meadow';
    const soil=cold?'#a9c6db':meadow?'#d8b775':'#c89760';
    const cave=id==='cave',ink=cold?'#7096b8':cave?'#473f48':dry?'#ab693a':meadow?'#927049':'#77522f';
    const trail=(way,kind,step,r)=>tracks(mark,way,kind,step,r,ink,cave?'#94807b':soil,F.seed*83+way.length,!cold&&id!=='desert');
    if(id==='forest'){
      tread(mark,F,F.way,.684,soil,73,.038);
      const fox=[[18.74,41.35],[21.34,40.27],[23.38,38.84],[25.13,37.23],second];
      tread(mark,F,fox,.319,cold?soil:'#747e48',55,.057);
      trail(fox,'paw',.57,.112);
      trail([[24.36,36.61],[25.12,35.23],[25.71,33.44],first],'hoof',.715,.162);
    }else if(meadow){
      const lane=[[22.51,40.66],[20.73,39.14],[18.32,38.19],[16.38,35.89],first];
      tread(mark,F,F.way,.493,soil,32,.038);
      tread(mark,F,lane,.293,cold?soil:'#bda666',51,.057);
      trail(lane,'hoof',.667,.153);
      trail([[17.32,39.75],[18.56,37.68],second],'hare',.824,.116);
    }else if(id==='jungle'){
      const trailway=[[23.06,38.78],[20.71,36.88],[20.22,34.33],first];
      tread(mark,F,trailway,.431,'#878145',763,.039);
      trail(trailway,'paw',.766,.149);
    }else if(id==='savanna'){
      trail([[28.39,39.18],[25.21,38.13],[22.16,36.29],first],'zebra',.819,.188);
      trail([[25.96,35.28],[24.06,33.19],second],'hoof',.72,.156);
    }else if(id==='desert'){
      trail([[24.76,40.32],[23.44,37.36],[20.97,33.94],first],'camel',.903,.212);
      trail([[28.25,40.54],[29.52,39.11],[31.45,38.36],second],'paw',.512,.104);
    }else if(cave){
      trail([[19.62,38.42],[17.59,36.14],[15.86,33.03],first],'bear',.891,.206);
    }else if(id==='snow'){
      trail([[23.74,38.56],[25.63,37.37],first],'paw',.572,.153);
      trail([[28.97,36.13],[31.05,34.26],second],'hare',.905,.125);
    }else if(id==='antarctic'){
      trail([[20.85,40.88],[20.21,39.12],[21.14,37.45],second],'web',.513,.159);
      trail([[14.92,33.16],first],'web',.588,.224);
    }else{
      trail([[17.28,35.51],[19.49,34.79],first],'hoof',.776,.19);
    }
  }
  // 花带随坡曲折。种子在母株周围成簇萌发，保留株间、路肩和小动物觅食的空地。
  function swath(F,way,spread,sd,emit){
    const path=strides(way,.361);
    for(const [i,{x,y,a,t}] of path.entries()){
      const bank=spread*(.44+.56*sin(t*Math.PI)),g=sd+i;
      const u=x+bank*.51*(H(g,12)-.5),v=y+bank*.51*(H(g,13)-.5);
      const amount=3+Math.floor(6*H(g,3));
      for(let j=0;j<amount;j++){
        const k=g*13+j,w=bank*(H(k,7)-.5)*1.91,f=.733*(H(k,8)-.5);
        const X=u+w*sin(a)+f*cos(a),Y=v-w*cos(a)+f*sin(a);
        if(!F.inside(X,Y,1.21)||F.dist(X,Y)<.791||hypot(X-24,Y-47.2)<2.39)continue;
        if(F.lamps.some(([x,y])=>hypot(x-X,y-Y)<.943))continue;
        const size=(.639+.54*H(k,23))*(.96-.242*abs(w/bank));
        emit([X,Y,F.floor(X,Y)-.061],size,k,j,t);
      }
    }
  }
  // 随风倒伏的长草与结实的穗。断茎保留浅色切口，草根、叶尖和穗芒各自受光。
  function tuft(m,p,s,a,sd,palette,grain,cut=false){
    const start=m.w.length,[deep,green,dry]=palette;
    const N=norm(-.32*cos(a),-.32*sin(a),1),T=[0,0,1];
    for(let i=0;i<4;i++){
      const dir=sd+i*2.4,rad=s*(.061+.106*H(sd,i+21));
      const r=xyz(p,dir,rad*.43),width=s*(.039+.028*H(sd,i+2));
      const h=s*(.46+.492*H(sd,i+9))*(cut?.392:1),bend=xyz(r,dir,rad,h*.71);
      const q=xyz(xyz(bend,dir,rad*.49),a,h*(cut?.126:.329),h*.326);
      const left=xyz(r,dir,0,0,-width),right=xyz(r,dir,0,0,width);
      const end=xyz(bend,dir,0,0,width*.482),high=cut?dry:mix(green,dry,.35+.289*H(i,sd));
      m.triN(left,right,end,N,N,T,deep,deep,green,M.grass);
      m.triN(left,end,q,N,T,T,deep,green,high,M.grass);
      if(cut){
        const point=xyz(q,dir,0,-.04,-width*.84);
        m.triN(left,q,point,N,T,N,deep,high,dry,M.grass);
      }
    }
    if(grain){
      const root=xyz(p,a,.112*s,1.123*s),tip=xyz(root,a,.291*s,.612*s);
      m.stem(p,root,.017,.012,green,M.grass,3);
      m.stem(root,tip,.013,.006,dry,M.grass,3);
      for(let i=0;i<7;i++){
        const G=mid(root,tip,i/7),side=i%2?-1:1;
        const left=xyz(G,a,.063*s,.227*s,.081*s*side),right=xyz(G,a,.125*s,.237*s,.06*s*side);
        const awn=xyz(G,a,.232*s,.382*s,.13*s*side);
        m.triN(G,left,right,N,T,T,green,dry,dry,M.grass);
        m.triN(left,right,awn,T,T,T,dry,dry,tone(dry,1.18),M.grass);
      }
    }
    flex(m,start,p,.48*s,.296);
  }
  // 虞美人四片薄瓣在杯口翻卷，矢车菊的裂片深一些，白色的雏菊围一圈蜜黄花心。
  function fieldBloom(m,p,s,sd,kind,col,green){
    const begin=m.w.length,poppy=kind===0,blue=kind===1;
    const height=s*(.912+.492*H(sd,28)),r=s*(poppy?.172:blue?.129:.104);
    const q=xyz(p,.372*sin(sd),s*(.151+.151*H(sd,65)),height);
    m.stem(p,q,.016,.01,green,M.leaf,3);
    for(let k=0;k<2;k++)blade(m,mid(p,q,.216+.241*k),sd+2.7*k,.274*s,.296*s,.069*s,.058*s,green);
    const n=poppy?4:blue?7:8,shade=mix(col,'#59385b',.39),light=mix(col,'#fff7db',.358);
    const eye=add(q,0,0,r*.438),center=poppy?'#4d3444':'#e48f30';
    const N=[0,0,1];
    for(let i=0;i<n;i++){
      const a=sd+i*TAU/n,b=TAU/n;
      const lift=r*((poppy?1.339:blue?.83:.436)+.491*cos(a+sd)+.243*H(sd,i));
      const L=xyz(q,a-b*.502,(poppy?.819:.713)*r,lift*.651);
      const R=xyz(q,a+b*.502,(poppy?.819:.713)*r,lift*.651);
      const tip=xyz(q,a,r,lift),U=norm(-.324*cos(a),-.324*sin(a),1);
      if(poppy){
        const crest=xyz(q,a,.583*r,lift*.284);
        for(const side of [-1,1]){
          const outer=side<0?L:R,lip=xyz(q,a+side*.47,r*1.062,lift*1.153);
          m.triN(q,outer,crest,N,U,U,shade,col,shade,M.flat);
          m.triN(outer,lip,crest,U,U,N,col,light,shade,M.flat);
          m.triN(crest,lip,tip,N,U,U,shade,light,col,M.flat);
        }
      }else if(blue){
        const split=xyz(q,a,.722*r,lift*.831);
        m.triN(q,L,R,N,U,U,shade,col,col,M.flat);
        for(const side of [-1,1]){
          const edge=xyz(q,a+side*.218,r,lift);
          m.triN(side<0?L:R,edge,split,U,N,U,col,light,col,M.flat);
        }
      }else{
        m.triN(q,L,tip,N,U,U,shade,col,light,M.flat);
        m.triN(q,tip,R,N,U,U,shade,light,col,M.flat);
      }
      const A=xyz(q,a,.281*r,.188*r),B=xyz(q,a+b,.281*r,.188*r);
      m.tri(q,B,A,shade,M.flat);
      m.tri(A,B,eye,blue?'#f8d27b':center,M.flat);
    }
    flex(m,begin,p,.546*s,.284);
  }
  // 觅食处中央留短茬和啃过的叶柄，外圈能找到完整三叶草与掉落的碎叶。
  function graze(m,F,palette){
    for(const [k,[x,y]] of F.dens.entries()){
      for(let i=0;i<72;i++){
        const a=2.399*i+k,sd=228+i+71*k,r=.429+1.563*H(sd,6);
        const u=x+cos(a)*r,v=y+sin(a)*r*.671,p=[u,v,F.floor(u,v)-.034];
        tuft(m,p,.55+.213*H(sd,29),a,sd,palette,false,true);
        if(i%3)continue;
        const begin=m.w.length,h=add(p,.061,.019,.146+.145*H(i,91));
        m.stem(p,h,.012,.009,palette[1],M.leaf,3);
        for(let j=0;j<(r<1?1:3);j++){
          const d=a+TAU*j/3;
          for(const side of [-1,1])blade(m,h,d+side*.274,.136,.107,.056,.014,palette[1]);
        }
        flex(m,begin,p,.34,.13);
      }
    }
  }
  function wildMeadow(m,o,F){
    const ice=o.snowy,fall=o.season==='autumn',spring=o.season==='spring';
    const grass=ice?['#8f754f','#c79b62','#e7dec2']:fall?['#745433','#b78e48','#f5c56c']:
      spring?['#306c48','#76b645','#dfe77f']:['#4b703d','#97b742','#f3d579'];
    const colors=spring?['#f79aa4','#7972e0','#fffdf0']:['#f55744','#7063d2','#fffad9'];
    const ribbons=[
      // 门前两肩与西向花坡留出一条被蹄子踩实的窄径。
      [0,1.19,[[15.77,42.44],[18.53,42.15],[20.71,41.62],[22.48,40.81]]],
      [1,1.07,[[26.57,44.25],[25.92,42.12],[26.61,39.83],[26.04,37.64],[24.58,35.56]]],
      [1,1.27,[[8.13,37.93],[10.77,39.21],[13.62,40.02],[17.14,40.08],[19.07,39.48]]],
      [2,.628,[[12.95,38.24],[16.03,38.42],[17.01,38.18],[20.15,38.51]]],
      [0,1.156,[[7.73,32.31],[10.47,33.12],[13.66,32.33],[16.94,32.79],[19.72,34.09]]],
      [2,.814,[[20.98,38.4],[19.51,36.63],[18.78,35.44],[18.48,34.14]]],
      [1,.853,[[21.64,45.93],[21.17,44.46],[21.67,42.69],[22.76,41.7]]],
      [2,1.781,[[23,31.49],[25.38,30.08],[27.48,28.68],[30.93,27.53],[33.34,25.06]]],
      [0,1.26,[[9.47,28.11],[8.46,30.44],[7.69,34.16],[9.16,36.03]]],
      [1,1.196,[[31.29,39.38],[30.71,36.32],[31.26,32.68],[32.07,29.91]]],
      [0,.974,[[9.49,32.63],[11.36,34.89],[13.74,35.13],[15.41,36.62]]],
      [2,.843,[[16.97,32.31],[17.72,33.57],[17.11,35.08],[17.29,36.84]]]
    ];
    if(!ice)graze(m,F,grass);
    for(const [k,[kind,width,way]] of ribbons.entries()){
      swath(F,way,width,911+k*41,(p,size,sd,j,t)=>{
        const [x,y]=p;
        if(roomGap('meadow',F,x,y)<1.68)return;
        const clearance=min(...F.dens.map(([u,v])=>hypot(x-u,y-v)));
        if(clearance<1.666)return;
        const free=F.open(x,y);
        const damp=lerp(clamp(.54+.124*(y-38)),1,clamp((free+.173)/1.22));
        const s=size*min(1,.364+(clearance-1.666)*.532)*max(.261,damp);
        const gust=.176+.527*sin(x*.418+y*.604)+.471*(H(sd,2)-.5);
        const grain=j===1||j===4||fall&&j===0;
        // 冬天旧花带中只有结籽的大株还立在积雪上，风折后的穗成簇倒伏。
        if(ice){
          if(!grain||H(sd,51)<.29||s<.49)return;
          const b=xyz(p,gust,.113,-.068);
          tuft(m,p,s,gust,sd,grass,s>.653);
          tuft(m,b,s*.659,gust+.26,sd+17,grass,false);
          if(s>.782)winterSedge(m,p,s,gust+.34,sd);
          return;
        }
        tuft(m,p,s,gust,sd,grass,grain&&s>.566&&k<7);
        if(!ice&&s>.385&&(!grain||j===4)&&H(sd,4)<(fall?.211:k<7?.63:.374)){
          const c=H(sd,33)<.713?kind:2;
          const tint=mix(fall?'#d79e52':colors[c],c===2?'#ffcd59':'#ffd4d6',H(sd,47)*.264);
          fieldBloom(m,p,s*(.959+.421*t),sd,c,tint,grass[1]);
        }
      });
    }
    // 边缘落种比花带稀，路边保留刚发的小穗与吹落的花瓣。
    if(!ice)for(let i=0;i<236;i++){
      const u=11+18*H(i,99),v=32+13*H(i,128),seed=3162+i;
      const gap=F.dist(u,v);
      if(gap<.719||!F.inside(u,v,1.13)||F.lamps.some(([x,y])=>hypot(x-u,y-v)<.592))continue;
      const h=F.floor(u,v);
      const s=.261+.45*H(i,77);
      tuft(m,[u,v,h-.073],s,.53*cos(.451*u),seed,grass,false);
      if(i%3===0&&gap<4.8){
        const col=colors[i%7<4?0:2];
        blade(m,[u,v,h+.036],seed,.169,.084,.076,.059,col,M.flat);
      }
    }
  }
  // 一段归入林床的枯枝。断面、年轮和菌托共用树皮上的点，触碰时归到旁边桦树的拾柴位。
  function fallenLimb(m,F,o){
    const x=22.53,y=37.7,a=-2.766,len=2.638,n=14,cold=o.snowy;
    const bark='#71503c',pith='#e3bd7b',skin=[],cores=[];
    for(let j=0;j<=8;j++){
      const p=xyz([x,y,0],a,len*j/8,0,.059*sin(.883*j));
      p[2]=F.floor(p[0],p[1])+.197+.054*cos(j*.731);
      cores.push(p);
      const ring=[];
      for(let i=0;i<n;i++){
        const b=TAU*i/n,r=(.276-.009*j)*(.858+.199*H(i,113));
        const rough=(j===0?-.158:j===8?.165:.033)*H(i,j+318),ice=cold&&sin(b)>.63;
        const q=xyz(p,a,rough,r*K*sin(b)+(ice?.058:0),r*cos(b));
        const N=norm(-sin(a)*cos(b),cos(a)*cos(b),sin(b));
        const col=ice?'#ddeef6':sin(b)>.692&&H(i+j,214)<.672?'#637b3c':i%4===0?'#b08558':bark;
        ring.push({p:q,n:N,c:tone(col,.84+.229*H(i,j+31))});
      }
      if(j)strip(m,skin[j-1],ring,M.bark);
      skin.push(ring);
    }
    for(const k of [0,8]){
      const q=xyz(cores[k],a,k?-.019:.016,-.017,.022);
      const rings=[.192,.249,.47,.525,.79,.833,.878,1],hues=['#8a5937',pith,'#ba7939',pith,'#b6783f',pith,'#94613e',bark];
      for(let j=0;j<n;j++){
        const l=skin[k][j].p,r=skin[k][(j+1)%n].p;
        let A,B;
        for(let i=0;i<rings.length;i++){
          const L=mid(q,l,rings[i]),R=mid(q,r,rings[i]),c=hues[i];
          if(!i)m.tri(q,L,R,c,M.flat);else m.quad(A,B,R,L,c,M.flat);
          A=L;B=R;
        }
        if(j===1||j===5){
          const step=k?.012:-.012;
          m.tri(xyz(mid(l,q,.66),a,step),xyz(l,a,step),xyz(mid(l,r,.22),a,step),'#503321',M.flat);
        }
      }
    }
    // 木质纵裂和碎苔沿着倾斜树干爬过结节，树皮翻起处有一条浅边。
    const at=barkPoint(skin);
    for(let j=0;j<61;j++){
      const i=.214+6.789*H(j,316),h=.414+7.01*H(j,533),green=i>1.43&&i<5.62&&H(j,43)<.571;
      const d=(green?.227:.672)*(.497+.831*H(j,55)),w=(green?.363:.098)*(.473+.806*H(j,42));
      const upper=at(i,h-d,.007),lower=at(i+.094,h+d,.007);
      const A=at(i-w,h+.089,.011),B=at(i+.081,h-.093,.018),C=at(i+w,h,.007);
      const dark=green?cold?'#c6d7de':'#454f23':'#503226',pale=green?cold?'#eef6f3':'#9eaf42':'#ac7143';
      m.tri(upper,A,B,dark,M.bark);
      m.tri(lower,A,B,dark,M.bark);
      m.tri(C,upper,B,pale,M.bark);
      m.tri(C,lower,B,tone(pale,.823),M.bark);
    }
    // 侧生多孔菌层层相叠，菌盖外沿发白，内侧是深栗色的同心带。
    for(const [j,k,r] of [[2,6,.205],[3,7,.162],[4,6,.241],[5,6,.213],[6,7,.117]]){
      const root=mid(skin[j][k].p,cores[j],.147),axis=a-Math.PI/2+.185*cos(j);
      const tints=['#653227','#ae5035','#cd7944','#97452e','#f3c988'];
      let prev;
      for(let i=0;i<=11;i++){
        const angle=axis-1.45+i*.2636,w=r*(1+.11*sin(i*1.6+j));
        const q=[.26,.58,.783,.916,1].map((t,h)=>xyz(root,angle,t*w,w*(.471*t-.528*t*t+.226)+(h===4?-.022:0)));
        if(prev){
          m.tri(root,prev[0],q[0],tints[0],M.flat);
          for(let h=1;h<q.length;h++)m.quad(prev[h-1],prev[h],q[h],q[h-1],cold?'#e5e7de':tints[h],M.flat);
          m.tri(add(root,0,0,-.054),q[4],prev[4],i%2?'#dca765':'#e2bd88',M.flat);
        }
        prev=q;
      }
    }
    const branch=(x,y,r)=>[x,y,F.floor(x,y)+r*.78,r];
    const limb=[branch(22.08,37.6,.117),branch(21.7,38.04,.092),branch(21.13,38.32,.049),branch(20.87,38.28,.016)];
    tube(m,limb,'#835336',M.bark,6,.073,true);
    tube(m,[limb[1],branch(21.92,38.4,.036),branch(21.87,38.68,.012)],bark,M.bark,5);
  }
  // 落叶贴着坡面卷起。两侧叶缘在不同位置达到最宽，末梢和叶柄沿着叶脉收细。
  function litter(m,F,x,y,a,s,sd,color){
    const T=[0,0,1],lean=.187*(H(sd,13)-.5),w=.209+.102*H(sd,14);
    const fold=(u,v,l)=>{
      const X=x+s*(u*cos(a)-v*sin(a)),Y=y+s*(u*sin(a)+v*cos(a));
      return [X,Y,F.floor(X,Y)+.047+s*l];
    };
    const root=fold(0,0,0),tip=fold(1,lean,.211),rib=fold(.557,.33*lean,.157);
    const base=tone(color,.633),light=mix(color,'#ecd594',.435),vein=tone(color,1.126);
    for(const side of [-1,1]){
      const front=fold(.213+.068*side,w*side*.833,.056);
      const back=fold(.583-.053*side,w*side+.51*lean,.026+.049*H(sd,16));
      const N=norm(-.394*sin(a)*side,.394*cos(a)*side,1),edge=tone(color,.877+side*.158);
      m.triN(root,front,rib,T,N,T,base,edge,vein,M.flat);
      m.triN(front,back,rib,N,N,T,edge,edge,vein,M.flat);
      m.triN(back,tip,rib,N,T,T,edge,light,vein,M.flat);
    }
    if(s>.158)m.tri(fold(-.274,-.057,.044),fold(.062,-.049,.032),fold(.062,.049,.032),base,M.flat);
  }
  function forestFloor(m,o,F){
    const cold=o.snowy,fall=o.season==='autumn';
    const herb=fall?['#69402b','#996439','#e2ac31']:['#214c42','#5e923e','#afbf56'];
    const moss=cold?['#758ba0','#91aec1','#d2e6f1','#edf5fa']:['#3e4d38','#556333','#718540','#a3ba51'];
    if(F.glade>=0){
      m.pk(F.treePK+F.glade);
      fallenLimb(m,F,o);
      // 老根沿着雨水冲开的坡脚分叉，钻回土里。菌丛朝枯枝的背阴侧生长。
      for(const [i,way] of [
        [[23.24,35.53,.143],[22.71,35.74,.104],[22.38,36.33,.076],[22.07,36.77,.037],[21.68,36.96,.015]],
        [[22.57,35.99,.072],[21.79,36.25,.047],[21.28,36.51,.018]],
        [[23.4,35.64,.111],[23.58,36.01,.086],[23.77,36.49,.035],[23.64,36.94,.014]]
      ].entries()){
        const points=way.map(([x,y,r],j)=>[x,y,F.floor(x,y)+(j===way.length-1?-.064:r*.768),r]);
        tube(m,points,i?'#8f7246':'#a38356',M.bark,6,.118);
      }
      for(const [j,[u,v,r]] of [[21.96,35.54,.558],[22.93,34.95,.386],[20.79,36.73,.465],[22.61,36.65,.54],
        [22.93,37.06,.267],[19.84,37.52,.406],[20.48,36.15,.318],[21.32,37.67,.291]].entries()){
        const p=[u,v,F.floor(u,v)-.043];
        stone(m,p,r,r*.782,152+j,moss,'slab',cold?M.snow:M.moss,.862);
        for(let g=0;g<4;g++){
          const s=j*17+g,q=xyz(p,s,r*(.54+.521*H(s,4)));
          q[2]=F.floor(q[0],q[1])-.037;
          stone(m,q,.186*r+.114*H(s,7),.117+.143*H(s,5),s+67,moss,'chips',cold?M.snow:M.moss);
        }
      }
      if(!cold)for(const [j,[x,y,s]] of [[20.9,37.48,.561],[21.16,37.47,.344],[21.05,37.69,.391],
        [22.3,36.42,.437],[22.11,36.67,.356],[22.8,35.61,.573],[19.98,37.23,.629]].entries()){
        toadstool(m,[x,y,F.floor(x,y)-.037],s,j+776);
      }
      m.pk(0);
    }
    // 从门口的荫坡到林中空地先后出现蕨丛、花簇和食痕，坡顶保留连续的动物身影。
    const banks=[
      [[18.64,38.21],[19.06,36.6],[20.75,35.89],[21.33,34.41],[22.56,33.72]],
      [[22.32,38.29],[23.33,37.43],[23.47,36.29],[23.89,34.83]],
      [[13.19,32.52],[12.62,35.39],[13.42,36.83],[15.99,37.64]],
      [[20.41,44.8],[21.45,43.42],[18.98,41.52],[16.67,40.49],[14.72,39.33]],
      [[26.23,44.85],[26.74,42.84],[27.31,39.93],[29.82,38.32],[31.17,36.8]],
      [[16.89,32.08],[18.41,31.37],[19.89,30.75],[21.52,30.48]],
      [[27.73,33.51],[29.56,32.31],[32.41,31.67],[34.04,32.28]]
    ];
    if(cold){
      for(const [i,way] of banks.entries()){
        swath(F,way,.781,732+i*33,(p,s,sd,j)=>{
          const [x,y]=p;
          if(F.open(x,y)<.036||j>1||roomGap('forest',F,x,y)<1.2)return;
        if(i<2&&abs(y-37.7-(x-22.53)*.393)<.43&&x>19.92&&x<22.73)return;
          if(j===0&&H(sd,73)>.876)berryBush(m,p,s*1.27,sd,o);
          else if(j===1&&H(sd,63)>.242)winterSedge(m,p,s*.84,-.23,sd);
        });
      }
      for(const [k,[x,y,s]] of [[19.13,37.53,1.36],[22.39,36.27,1.03],[26.89,40.51,1.34],
        [27.22,39.92,1],[16.07,39.1,1.16],[14.04,36.36,.96]].entries()){
        brushTip(m,[x,y,F.floor(x,y)-.051],s,861+k);
      }
    }else for(const [i,way] of banks.entries()){
      swath(F,way,i===4?1.4:.842,517+i*29,(p,size,sd,j,t)=>{
        const [x,y]=p,open=F.open(x,y);
        const s=size*(.427+.674*clamp(.62+open));
        if(i<2&&abs(y-37.7-(x-22.53)*.393)<.24&&x>19.92&&x<22.73)return;
        tuft(m,p,s,.836,sd,herb,false);
        if(j===0&&H(sd,3)>.368&&open>.327){
          if(i===4||i===1||i===0||i===3){
            for(let h=0;h<3;h++)blade(m,p,sd+2.4*h,s*.411,s*.808,s*.112,s*.264,herb[h]);
          }else if(i===5||i===6)toadstool(m,p,s*.766,sd);
        }
        if(j===2&&open>-.656&&H(sd,3)>.358){
          const col=fall?'#ed9553':o.season==='spring'?'#fff9de':i%2?'#aba9ed':'#f6dc87';
          fieldBloom(m,p,s*(.582+.361*t),sd,1,col,herb[1]);
        }
      });
    }
    if(!cold)for(const [j,[x,y,s]] of [[21.58,36.7,.758],[23.17,37.42,.804],[19.61,37.5,.936],
      [20.67,34.37,1.172],[26.86,41.21,1.078],[28.76,38.38,.834],[20.58,43.65,.943],
      [15.74,38.07,.742],[14.63,34.19,.693],[13.23,36.11,.881]].entries()){
      fern(m,[x,y,F.floor(x,y)-.052],s,301+j);
    }
    // 叶片顺坡压在弯道外侧，少量碎壳留在栎树下。雪天只有倒木和苔石露出。
    if(!cold)for(const [i,[x,y,r]] of [[22.52,37.41,2.84],[25.69,39.76,2.65],
      [17.87,39.37,1.81],[14.05,35.85,1.97],[20.84,42.32,1.48]].entries()){
      for(let j=0;j<(fall?75:48);j++){
        const sd=i*127+j,a=j*2.4,d=r*H(sd,93),u=x+cos(a)*d,v=y+sin(a)*d;
        const p=[u,v,F.floor(u,v)+.061],s=.092+.211*H(sd,81);
        const color=fall?mix('#b34525','#e7a03a',H(sd,51)):mix('#80603f','#b6a858',H(sd,73));
        if(i===3&&j%9===0){
          turn(m,p,[[.023,-.126],[.076,.063],[.081,.123,'#b07331'],[.088,.182,'#794424'],[.025,.228,'#744227']],'#b47a46',M.flat,6);
        }else litter(m,F,u,v,a+2.318*H(sd,53),s,sd,color);
      }
    }
  }
  // 被雪压弯的干穗和伏在地面的杜松。雪留在枝条上缘，种粒沿着弧线成对下垂。
  function winterSedge(m,p,s,a,sd){
    const w=m.w.length,brown='#a27949',bleach='#dbbd87';
    const bend=xyz(p,a,s*.247,1.041*s),tip=xyz(bend,a,.325*s,.072*s);
    tube(m,[[...p,.022],[...bend,.014],[...tip,.006]],brown,M.grass,3);
    for(let k=0;k<6;k++){
      const root=mid(bend,tip,(k+1)/7),side=k%2?1:-1;
      const lower=xyz(root,a,.114*s,-s*(.069+.148*H(sd,k)),s*.073*side);
      const back=xyz(root,a-.32,.042*s,-.12*s,-.041*s*side);
      m.tri(root,lower,back,side>0?bleach:'#c8a26a',M.grass);
    }
    for(let i=0;i<3;i++)blade(m,p,a+.92*(i-1),.391*s,s*(.239+.317*H(sd,i)),.043*s,.173*s,bleach,M.grass);
    flex(m,w,p,.581*s,.163);
  }
  function brushTip(m,p,s,sd){
    const begin=m.w.length;
    for(let k=0;k<4;k++){
      const a=sd+2.399*k,d=s*(.339+.338*H(sd,k)),h=s*(.411+.656*H(k,sd));
      const tip=xyz(p,a,d,h),bend=xyz(p,a,d*.448,h*.672);
      tube(m,[[...p,.031],[...bend,.019],[...tip,.012]],'#75513e',M.bark,3);
      for(let i=1;i<=5;i++){
        const q=i<3?mid(p,bend,i*.369):mid(bend,tip,(i-3)*.476);
        const r=s*(.284-.021*i),side=i%2?1:-1;
        const needle=xyz(q,a,r,.136*s,.214*s*side),outer=xyz(q,a,r*.418,.241*s,.347*s*side);
        m.tri(q,needle,outer,i%2?'#426e68':'#305957',M.leaf);
        m.tri(q,outer,add(needle,0,0,.137*s),'#8fb8b7',M.leaf);
        m.tri(add(q,0,0,.123*s),add(needle,0,0,.137*s),outer,'#dce8eb',M.snow);
      }
    }
    flex(m,begin,p,s*.592,.063);
  }
  // 雨林的竹道两侧聚着凤梨和蝎尾蕉。虎迹处的阔叶向外倒，露出踩湿的泥土。
  function jungleEdge(m,F){
    const shade=['#244737','#468246','#a5be53'];
    for(const [i,[x,y,s]] of [[17.98,39.76,1.24],[20.35,39.07,.973],[23.13,39.93,.563],
      [25.76,39.18,.786],[27.75,43.08,1.12],[26.66,44.53,.983],[21.04,43.13,1.18],
      [18.02,36.72,.943],[21.89,35.52,.54],[30.13,42.97,.88]].entries()){
      const z=F.floor(x,y);
      rosette(m,[x,y,z-.08],i*.37,s,i+411,false);
      if(s>.731){
        const u=x-.296*s,v=y+.232*s;
        wildflower(m,[u,v,F.floor(u,v)-.064],s*.931,i+147,'jungle');
      }
      for(let j=0;j<9;j++){
        const sd=i*11+j,u=x+cos(sd*2.4)*s*H(sd,17),v=y+sin(sd*2.4)*s*H(sd,23);
        if(F.dist(u,v)<1.211||F.lamps.some(([x,y])=>hypot(x-u,y-v)<.664))continue;
        const p=[u,v,F.floor(u,v)-.047];
        if(j%4===1)leafBed(m,p,s*.511,sd,'jungle');
        else tuft(m,p,s*.619,sd,sd,shade,false);
      }
    }
    for(const [i,way] of [
      [[18.09,35.72],[18.81,37.94],[20.04,39.42],[21.54,40.61],[22.27,42.78]],
      [[26.89,37.37],[25.59,39.03],[23.26,39.84],[21.04,37.39]],
      [[26.41,44.44],[28.16,43.02],[30.46,42.86],[32.77,42.72]]
    ].entries()){
      swath(F,way,.827,256+i*101,(p,size,sd,j)=>{
        const [x,y]=p,s=size*(.361+.446*clamp(F.open(x,y)+.37));
        if(F.dist(x,y)<1.155||roomGap('jungle',F,x,y)<1.232)return;
        tuft(m,p,s,sd,sd,shade,false);
        if(j%2){
          const c=j===1?'#a26c2b':'#8b9c3e';
          blade(m,add(p,0,0,.102),sd,.237,.092,.076,.034,c,M.flat);
        }
      });
    }
  }
  // 学院的石地沿子午线而建。月相由同一条明暗界线推移，一周从新月回到新月。
  // 盘面置于整平的浅台，进出两段石路各自贴地，金线在盘沿收住。
  function meridian(m,o,F){
    const [x,y]=F.court,z=F.floor(x,y),R=3.34,n=96;
    const blue='#495775',ink='#304059',sun='#d6a85d',pearl=o.snowy?'#e0edf4':'#eee6ce';
    const slab=o.snowy?'#c8dade':'#b3b4bb',sand=o.snowy?'#dae2ed':'#d9c7ab';
    const radial=(a,r,h=.117)=>[x+r*cos(a),y+r*sin(a),z+h];
    const sector=(a,b,r,t,h,color,mat=M.stone)=>{
      const A=radial(a,r,h),B=radial(b,r,h),C=radial(b,t,h),D=radial(a,t,h);
      if(r===0)m.tri(A,D,C,color,mat);else m.quad(A,D,C,B,color,mat);
    };
    for(let i=0;i<n;i++){
      const a=i*TAU/n,b=(i+1)*TAU/n;
      sector(a,b,0,1.861,.127,i%12<6?ink:'#3e506a');
      sector(a,b,1.861,1.916,.127,sun,M.metal);
      sector(a,b,1.916,2.809,.127,(i+6)%24<12?'#65748e':blue);
      sector(a,b,2.809,2.859,.127,sun,M.metal);
      sector(a,b,2.859,3.146,.127,i%8<4?pearl:sand);
      sector(a,b,3.146,3.203,.127,blue);
      sector(a,b,3.203,R,.127,i%6<3?slab:sand);
      const A=radial(a,R,.127),B=radial(b,R,.127);
      m.quad(A,add(A,0,0,-.203),add(B,0,0,-.203),B,'#7d7b85',M.stone);
      sector(a-.007,a+.007,2.875,i%4?2.99:3.126,.149,i%4?sun:ink,M.metal);
    }
    const star=(p,r,w,a,tone)=>{
      const center=add(p,0,0,.037);
      for(let i=0;i<16;i++){
        const angle=a+i*TAU/16,l=xyz(p,angle-TAU/32,w),q=xyz(p,angle,r*(i%2?.406:i%4?.734:1)),b=xyz(p,angle+TAU/32,w);
        m.tri(center,l,q,tone,M.metal);m.tri(center,q,b,i%4?sun:'#ffedbe',M.metal);
      }
    };
    star(radial(0,0,.161),1.786,.365,-Math.PI/2,pearl);
    for(let i=0;i<8;i++){
      const angle=TAU*i/8-Math.PI/2,p=radial(angle,2.37,.178),shade=cos(i*TAU/8),flip=i<4?1:-1;
      const moon=(j,t)=>{
        const a=Math.PI*(j/12-.5);
        return add(p,flip*t*.279*cos(a),.279*sin(a),0);
      };
      for(const sign of [-1,1]){
        if(abs(sign-shade)<1e-5)continue;
        for(let j=0;j<12;j++){
          const A=moon(j,shade),B=moon(j,sign),C=moon(j+1,sign),D=moon(j+1,shade);
          const color=sign>0?pearl:ink;
          if(j)m.tri(A,B,C,color,M.flat);
          if(j<11)m.tri(A,C,D,color,M.flat);
        }
      }
      for(let j=0;j<24;j++){
        const a=j*TAU/24,b=(j+1)*TAU/24;
        m.quad(xyz(p,a,.31),xyz(p,a,.34),xyz(p,b,.34),xyz(p,b,.31),sun,M.metal);
      }
      const center=angle+TAU/16;
      for(let j=0;j<4;j++){
        const q=radial(center,2.365,.151);
        m.tri(q,xyz(q,center+j*TAU/4,j%2?.077:.16),xyz(q,center+(j+1)*TAU/4,j%2?.16:.077),'#ffd88b',M.glow);
      }
    }
    // 两端的最后一排砖逐列切入圆沿。先铺九列直砖，再镶弧边与子午线标志。
    for(const side of [-1,1]){
      const start=side>0?F.way[0][1]:F.way[F.way.length-1][1];
      const edge=x=>y+side*(Math.sqrt(R*R-x*x)-.046);
      const cols=[-1.142,-1.024,-.972,-.831,-.049,.049,.831,.972,1.024,1.142];
      const rows=Math.ceil(abs(start-edge(0))/.644);
      for(let j=0;j<rows;j++){
        const point=(u,t,h=.093)=>{
          const v=lerp(start,edge(u),(j+t)/rows);
          return [x+u,v,F.floor(x+u,v)+h];
        };
        for(let i=1;i<cols.length;i++){
          const a=cols[i-1],b=cols[i],k=min(i,10-i);
          const color=k===2||k===5?sun:k===3?blue:k===1?slab:j%2?pearl:sand;
          const gap=k===4?.015:0;
          m.quad(point(a,gap),point(b,gap),point(b,1-gap),point(a,1-gap),color,k===2||k===5?M.metal:M.stone);
          if(k===4&&j%3===1){
            const sign=i<5?-1:1;
            m.quad(point(.067*sign,.292,.122),point(.627*sign,.162,.122),point(.394*sign,.53,.122),
              point(.627*sign,.829,.122),blue,M.stone);
            m.tri(point(.067*sign,.292,.122),point(.067*sign,.715,.122),point(.627*sign,.829,.122),blue,M.stone);
          }
        }
      }
    }
  }
  // 两弯浅色石坛从星盘两侧长出，南北敞开。铃花沿中脊舒展，小花和银叶伏在围石上。
  function starGarden(m,o,F){
    const [x,y]=F.court,z=F.floor(x,y),ice=o.snowy,fall=o.season==='autumn';
    const leaves=ice?['#587674','#86a198','#cfdee7']:fall?['#614a62','#955369','#dc9362']:['#244652','#38756c','#7ba696'];
    const blossoms=o.season==='spring'?['#f9d3de','#e18bbd','#ffefd3']:fall?
      ['#c66b70','#fcb878','#ffeec0']:['#a494eb','#c29ed7','#fff1ce'];
    function starwort(p,s,sd,tall){
      const first=m.w.length,tint=leaves[sd%2];
      const core=add(p,0,0,.232*s);
      for(let k=0;k<5;k++){
        const a=k*2.4+sd,size=(.773+.614*H(sd,k))*s;
        blade(m,p,a,.41*size,(.291+.516*H(sd,k+5))*size,.115*size,.186*size,leaves[k%3]);
      }
      if(!ice&&tall)wildflower(m,p,.953*s,sd,'academy');
      else if(!ice||sd%3===0){
        const q=xyz(core,sd,.157*s,.574*s);
        m.stem(p,q,.021,.013,tint,M.leaf,3);
        const col=ice?'#d45554':blossoms[sd%3];
        if(ice)turn(m,q,[[.052*s,-.185*s],[.096*s,0],[.041*s,.146*s]],col,M.flat,5);
        else{
          const eye=add(q,0,0,.083*s);
          for(let j=0;j<5;j++){
            const a=sd+j*TAU/5,L=xyz(q,a-.5,.092*s,.041*s),R=xyz(q,a+.5,.092*s,.041*s),tip=xyz(q,a,.207*s,.172*s);
            m.tri(L,tip,q,tone(col,.881),M.flat);
            m.tri(q,tip,R,col,M.flat);
            m.tri(L,eye,R,'#ffdc81',M.glow);
          }
        }
      }
      flex(m,first,p,.461*s,.233);
    }
    // 浑仪脚下按二十四个刻度铺出水平脚圈。低花只沿外缘北侧生长，南边留空抬头观测。
    if(F.instrument){
      const [u,v]=F.instrument,level=F.floor(u,v),brass='#d1a25d',stone=ice?'#cddfe5':'#cdb6a3';
      const pt=(a,r,h)=>[u+r*cos(a),v+r*sin(a),level+h];
      const ring=(a,b,r,s,z,h,c,mt)=>m.quad(pt(a,r,z),pt(a,s,h),pt(b,s,h),pt(b,r,z),c,mt);
      for(let i=0;i<24;i++){
        const a=i*TAU/24,b=a+TAU/24,long=i%2===0;
        const cap=ice?.129:.099,ink=long?brass:'#5b5466',mat=ice?M.snow:M.stone;
        ring(a,b,2.236,2.784,cap,cap,tone(stone,.939+.102*H(i,311)),mat);
        ring(a,b,2.784,2.869,cap,cap,'#5e5974',M.stone);
        ring(a,b,2.869,2.963,cap,cap,stone,mat);
        ring(a,b,2.963,3.012,cap,-.172,'#827575',M.stone);
        ring(a-.008,a+.008,long?2.394:2.592,2.85,cap+.016,cap+.016,ink,long?M.metal:M.stone);
        if(i%6===0)m.tri(pt(a-.047,2.516,cap+.021),pt(a,2.741,cap+.021),pt(a+.047,2.516,cap+.021),brass,M.metal);
      }
      for(let i=0;i<18;i++){
        const a=Math.PI+.143+i*.164,d=3.337+.26*H(i,11);
        const [x,y]=pt(a,d,0);
        starwort([x,y,F.floor(x,y)-.039],.62+.291*H(i,42),721+i,false);
      }
    }
    for(const side of [-1,1]){
      const base=side===1?0:Math.PI;
      function where(t,w,h){
        const a=base+1.233*t,sw=1-t*t;
        const r=3.91-.392*sw+w*(.319+1.356*sw);
        return [x+cos(a)*r,y+sin(a)*r,z+h];
      }
      let prev;
      const stone=ice?'#e0edf3':'#cebfac',cover=ice?'#c4d7e6':fall?'#734d52':'#2e5256';
      for(let i=0;i<=36;i++){
        const t=i/18-1,cap=ice?.279:.21;
        const row=[[-.061,-.09],[0,cap],[.129,cap],[.199,.061],[.801,.061],[.871,cap],[1,cap],[1.061,-.09]];
        const edge=row.map(([w,h])=>where(t,w,h));
        if(prev)for(let j=0;j<row.length-1;j++){
          const rim=j===1||j===5;
          const tint=rim?tone(stone,i%3?.953:1.046):j===3?cover:'#827a86';
          m.quad(prev[j],prev[j+1],edge[j+1],edge[j],tint,rim&&ice?M.snow:j===3?M.soil:M.stone);
        }
        if(i===0||i===36){
          const end=where(t,.5,-.115);
          for(let j=0;j<edge.length-1;j++)m.tri(edge[j],edge[j+1],end,stone,M.stone);
        }
        if(i>0&&i<36){
          const sd=429+side*i;
          for(let j=0;j<3;j++){
            const p=where(t+.04*(H(sd,j)-.5),.26+j*.241,.034);
            const open=F.open(p[0],p[1]);
            const s=(.626+.397*H(sd,j+9))*(1-.426*t*t)*(open<.3?.695:1);
            starwort(p,s,sd*3+j,j===1&&i%3===0);
          }
        }
        prev=edge;
      }
      // 弧形石坛在南端分成两条逐渐收细的引路花带，落脚线留空。
      let last;
      for(let i=0;i<=24;i++){
        const t=i/24,r=Math.sin(Math.PI*t),b=38.97+t*6.12;
        const pos=(k,h)=>{
          const u=x+side*(1.848+.27*sin(2*Math.PI*t)+k*(.124+.578*r));
          return [u,b,F.floor(u,b)+h];
        };
        const row=[pos(-1,-.061),pos(-.91,.152),pos(-.77,.152),pos(-.66,.056),
          pos(.66,.056),pos(.77,.152),pos(.91,.152),pos(1,-.061)];
        if(last)for(let k=1;k<row.length;k++){
          const border=k===2||k===6;
          const color=border?(ice?'#d8e5ed':'#cdb78a'):k===4?(ice?'#b7cdda':'#2e5151'):'#706471';
          m.quad(last[k-1],last[k],row[k],row[k-1],color,border&&ice?M.snow:M.stone);
        }
        if(i>0&&i<24){
          const sd=1424+side*i;
          for(let j=0;j<2;j++){
            const p=pos(.33*(j?1:-1),.045);
            starwort(p,(.35+.532*r)*(.687+.415*H(sd,j)),sd+17*j,i%7===2&&j===1);
          }
        }else m.quad(row[0],row[1],row[6],row[7],'#9f9693',M.stone);
        last=row;
      }
      for(const [i,v] of [29.42,28.94,28.43].entries()){
        for(let j=0;j<4;j++){
          const sd=i*43+j+7,u=x+side*(1.738+j*.322+.142*sin(i)),b=v+.339*H(sd,17);
          if(F.lamps.some(([a,c])=>hypot(u-a,b-c)<.92))continue;
          starwort([u,b,F.floor(u,b)-.046],.542+.452*H(sd,4),sd,j===1&&i%3===1);
        }
      }
    }
  }
  // 每块踏石都限制在相邻路段的分角线之间。分别控制圆钝、劈裂的轮廓，
  // 让土缝穿过弯道。石英线从断口向石心变细，跟着切面的真实高度走。
  function flagstone(m,id,at,step,sd,left,right,col,small,snowy){
    const alpine=id==='mountain',forest=id==='forest',mat=snowy?M.snow:alpine||forest?M.stone:M.rock;
    const n=small?6:8,round=forest?.96:alpine?.691:.814,phase=TAU*H(sd,143);
    const half=(right-left)*.5,v=left+half,len=step*(small?.287:.471),u=(step*.46-len)*(H(sd,29)*2-1);
    const rise=(small?.069:alpine?.124:.101)*(.837+.297*H(sd,42)),base=at(u,v,rise);
    const outline=[],top=[],tint=tone(col,.731),worn=tone(col,.944+.169*H(sd,113));
    const radial=x=>Math.sign(x)*abs(x)**round;
    for(let i=0;i<n;i++){
      const a=phase+(i+.29*H(sd,i))*TAU/n,k=.869+.13*H(sd,i+10);
      const x=len*k*radial(cos(a)),y=half*k*radial(sin(a));
      const corner=.784+.162*H(sd,i+51);
      outline.push(at(u+x,v+y,-.057));
      top.push(at(u+x*corner,v+y*corner,rise*(.719+.178*H(sd,i+31))));
    }
    const vein=!small&&!snowy&&H(sd,127)>.513,flake=mix(worn,forest?'#bfcd72':'#e5dfcc',.429);
    for(let i=0;i<n;i++){
      const j=(i+1)%n,a=top[i],b=top[j];
      const edge=mix(tint,worn,H(sd,61+i)*.641);
      m.quad(a,outline[i],outline[j],b,edge,mat);
      m.tri(base,a,b,tone(worn,.963+.077*H(sd,92+i)),mat);
      if(vein&&(i===1||i===2||i===3)){
        const point=(p,t)=>add(mid(base,p,t),0,0,.009);
        const f=i===1?.935:i===2?.672:.527,g=i===1?.672:i===2?.527:.773;
        m.quad(point(a,f),point(b,g),point(b,g+(i===3?.01:.088)),point(a,f+(i===1?.014:.088)),flake,mat);
      }
    }
  }
  function trail(m,id,o,F){
    if(F.court)return meridian(m,o,F);
    const {floor,way}=F;
    const board=['lake','beach','jungle'].includes(id),sled=id==='snow'||id==='antarctic';
    const dry=id==='desert'||id==='savanna',ore=id==='cave'||id==='undergrove';
    const stoneColors=ore?['#83758c','#81747a','#575463']:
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
      const ang=Math.atan2(dy,dx),n=Math.ceil(len/(board?.48:id==='coffee'?.591:.77)),step=len/n;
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
        }else if(board){
          // 栈道横跨坡面时分成六段贴合地形，端头削斜，其下露出托木。海边只铺一段旧船板。
          const beach=id==='beach',bamboo=id==='jungle';
          if(beach&&(j===1||j===way.length-1))continue;
          const wd=(id==='lake'?1.007:beach?.862:.817)+roll*.123,h=bamboo?.108:.138;
          const wood=beach?mix('#b69062','#efdbb1',roll*.817):
            id==='lake'?mix('#875e41','#ce9969',roll):mix('#735b32','#c9a357',roll*.753);
          const len=step*(beach?.423:.466),offset=(H(sd,52)-.5)*(beach?.041:.014);
          const point=(u,v,z=h)=>at(u+offset*v,v,z);
          const low=tone(wood,.628),sidewall=(p,q)=>m.quad(p,q,add(q,0,0,-.247),add(p,0,0,-.247),low,M.plank);
          let left,right;
          for(let k=0;k<=6;k++){
            const v=wd*(k/3-1),corner=k===0||k===6,mark=corner?.823:1;
            const A=point(-len*mark,v),B=point(len*mark,v);
            if(k){
              m.quad(left,right,B,A,wood,M.plank);
              sidewall(right,B);sidewall(A,left);
              if(bamboo){
                for(const sign of [-1,1]){
                  const l=mid(left,right,.5+.228*sign),r=mid(A,B,.5+.228*sign);
                  m.stem(l,r,.051,.051,tone(wood,sign>0?1.1:.947),M.plank,5);
                }
              }else if(k===1||k===6){
                const L=k===1?left:A,R=k===1?right:B;
                const nextL=mid(L,k===1?A:left,.131),nextR=mid(R,k===1?B:right,.131);
                m.quad(L,R,add(nextR,0,0,.043),add(nextL,0,0,.043),tone(wood,1.146),M.plank);
              }
            }
            if(corner)sidewall(A,B);
            left=A;right=B;
          }
          for(const side of [-1,1]){
            const p=point(0,wd*.667*side);
            if(bamboo){
              for(const shift of [-.036,.036])m.stem(at(-len,wd*.667*side+shift,.241),at(len,wd*.667*side+shift,.241),.026,.026,'#62452f',M.cloth,4);
            }else{
              m.cyl(p[0],p[1],p[2]-.036,p[2]+.039,.032,.032,beach?'#776252':'#43474b',M.metal,6);
              const A=point(-step*.501,wd*.747*side,.019),B=point(step*.501,wd*.747*side,.019);
              m.stem(A,B,.039,.039,low,M.plank,4);
            }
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
        }else if(id==='sea'){
          if(i%2===0)shell(m,at(.12,roll*1.6-.8),.17+roll*.13,sd);
        }else if(!dry&&id!=='meadow'&&(id!=='forest'||j>=way.length-3)&&(roll>.15||id==='mountain')){
          const width=(id==='mountain'?.911:ore?.756:.824)*(.911+.089*H(sd,463));
          const side=count%2?-1:1,seam=.142+.254*H(sd,42),pair=roll>.41;
          const tile=(left,right,small)=>flagstone(m,id,at,step,sd+(small?58:0),
            side>0?left:-right,side>0?right:-left,stoneColors[(sd+(small?1:0))%3],small,o.snowy);
          tile(pair?-seam:-width*(.612+.347*H(sd,81)),width,false);
          if(pair)tile(-width,-seam-.037,true);
        }
        for(let q=0;q<(dry?7:3);q++){
          const dir=q%2?1:-1,y=dir*(.86+H(sd,q+40)*.59),u=H(sd,q+70)*.55-.26;
          const p=at(u,y),r=.037+H(sd,q+23)*.104;
          if(id==='sea'||id==='beach'){
            if(H(sd,q+7)>.56)shell(m,p,r*1.58,sd+q);
          }else if(id==='forest'||id==='meadow'){
            if(!o.snowy){
              const col=o.season==='autumn'?q%2?'#dc6844':'#f1ae3e':q%2?'#a48346':'#b2a851';
              litter(m,F,p[0],p[1],sd+q,r*1.94,sd+q,col);
            }
          }else if(!sled)cobble(m,p,sd+q,r,r*.62,dry?mix(strata[id][1],strata[id][2],roll):stoneColors[(sd+q)%3],sd+q,floor,M.rock,5);
        }
      }
    }
  }
  // 对矩形屋角和圆形天文台分别测净距。圆形剔除会漏掉宽工坊的后墙角。
  function roomGap(id,F,x,y){
    const [w,d]=roomSpec[id],u=abs(x-F.landmark.u),v=abs(y-F.landmark.v);
    const room=w<0?hypot(u,v)+w:hypot(max(u-w,0),max(v-d,0));
    return F.instrument?min(room,hypot(x-F.instrument[0],y-F.instrument[1])-3.06):room;
  }
  // 白桦林缘的榛丛从同一个根盘长出几根弯曲的新条，冠幅在脚边草叶和乔木之间。
  function hazel(m,p,s,sd,o){
    const bare=o.snowy||o.season==='winter',autumn=o.season==='autumn';
    const hue=autumn?'#d49a3e':o.season==='spring'?'#a3bb56':'#709544';
    for(let j=0;j<3;j++){
      const begin=m.w.length,key=sd*3+j,a=sd+j*2.399;
      const h=s*(3.409+.979*H(key,111)-.627*j);
      const knee=xyz(p,a,.233*s,h*.453,s*.083);
      const tip=xyz(p,a,(.326+j*.211)*s,h,-.097*s),bark='#80533c';
      tube(m,[[...p,.061*s],[...knee,.043*s],[...tip,.018*s]],bark,M.bark,4);
      shoot(m,knee,a-.671,.517*s,h*.297,.386*s,key,tone(hue,.847),bare);
      if(bare)winterSprig(m,tip,a,.614*s,.899*s,key,bark,true,true,o.snowy);
      else spray(m,tip,.641*s,1.294*s,tone(hue,1.116-.092*j),key,true,false,'birch',a);
      flex(m,begin,p,h/K+.619*s,bare?.104:.242);
    }
  }
  // 林下的第二层。春开米白花，夏秋结小果，入冬后只留短枝和零星红果。
  function berryBush(m,p,s,sd,o){
    const spring=o.season==='spring',autumn=o.season==='autumn',bare=o.snowy||o.season==='winter';
    const hue=autumn?mix('#c04d3f','#e9ac3b',H(sd,517)):spring?'#87b154':mix('#396c4c','#799b45',H(sd,147));
    const count=bare?3:4;
    for(let k=0;k<count;k++){
      const begin=m.w.length,key=sd*7+k,a=sd+k*2.399;
      const reach=s*(.386+.446*H(key,1)),rise=s*(.791+.979*H(key,2));
      const q=shoot(m,p,a,reach,rise,.379*s,key,tone(hue,.88+.293*H(key,3)),bare);
      if(spring&&!bare&&k%2===0)blossom(m,q,.107*s,key,'#fff2d4',5);
      else if(!spring&&k===1){
        const tint=bare||autumn?'#c43932':'#5f649b';
        for(let j=0;j<3;j++){
          const r=s*(.061+.032*H(key,j+91));
          const b=xyz(q,a+j*2.399,r*1.214,-r*(1.73+j*.671));
          m.stem(q,b,r*.147,r*.079,'#6e5636',M.leaf,3);
          turn(m,b,[[r*.129,-2.783*r],[r*.849,-2.061*r],[r,-.746*r,tone(tint,1.287)],[r*.371,0]],tint,M.flat,5);
        }
      }
      flex(m,begin,p,s,bare?.097:.222);
    }
  }
  // 干季先从芦荟叶丛抽出花轴。下面成熟的橘红筒花下垂，顶端是还没张开的黄绿花苞。
  function aloe(m,F,x,y,s,sd){
    const p=[x,y,F.floor(x,y)-.071];
    leafBed(m,p,s,sd,'savanna');
    const start=m.w.length,a=sd*.81;
    for(let stem=0;stem<2;stem++){
      const h=s*(2.37-stem*.573),dir=a+stem*2.381;
      const foot=xyz(p,dir,.166*s,h*.628),base=xyz(foot,dir,.156*s,h*.372);
      const tip=xyz(base,dir,.088*s,.914*s);
      tube(m,[[...p,s*.033],[...foot,s*.026],[...base,s*.017],[...tip,s*.009]],'#828a47',M.leaf,4);
      for(let j=0;j<19;j++){
        const angle=sd+j*2.4,t=j/19,axis=mid(base,tip,t),r=(.049+.093*sin(t*2.91))*s;
        const seat=xyz(axis,angle,r,s*(.076+.197*t)),lip=xyz(seat,angle,r*.142,s*(t*.356-.23));
        const gold=mix('#e45125','#f1d34d',t*t),rim=t>.8?'#d9da73':'#ffac32';
        const A=xyz(seat,angle,0,0,.043*s),B=xyz(seat,angle,0,0,-.043*s);
        const C=xyz(lip,angle,0,-.03*s,-.028*s),D=xyz(lip,angle,0,-.03*s,.028*s);
        const T=norm(cos(angle),sin(angle),.27),N=[0,0,1];
        m.triN(axis,A,B,N,T,T,'#b55a29',gold,gold,M.leaf);
        m.triN(A,B,C,T,T,T,gold,gold,rim,M.leaf);
        m.triN(A,C,D,T,T,T,gold,rim,rim,M.leaf);
      }
    }
    flex(m,start,p,1.32*s,.118);
  }
  function windplain(m,F){
    // 动物循着低洼处聚集，迎风的一面是成片的暖金长草，背风侧露出红土和细茎。
    const clumps=[
      [[16.26,33.42],[17.96,36.27],[20.18,38.42],[21.62,40.27],[22.78,42.52]],
      [[23.45,41.35],[24.61,39.89],[26.51,37.85],[27.92,35.82],[27.69,33.24]],
      [[27.88,43.11],[30.19,42.43],[32.46,40.64],[34.09,39.71],[36.77,38.44]],
      [[13.78,30.47],[15.63,28.98],[18.42,28.97],[22.32,26.68],[24.93,26.38]],
      [[26.12,36.14],[25.28,35.12],[24.66,33.59],[22.19,32.58]]
    ];
    const straw=['#88502f','#c68b3e','#f7df86'],green=['#745137','#a4a450','#ead689'];
    for(const [i,way] of clumps.entries()){
      swath(F,way,i===4?.896:1.163,141+i*53,(p,s,sd,j,t)=>{
        const [x,y]=p,open=F.open(x,y),short=i===4||open<.037;
        if(roomGap('savanna',F,x,y)<1.84||short&&j>3)return;
        const worn=i===1&&abs(y-38.13-(x-25.21)*.49)<.713;
        if(worn&&j%3!==1)return;
        const dry=short||worn||i===0&&t<.28||i===2&&t>.47;
        const h=s*(dry?.47:.74+.326*sin(3.14*t)+.409*sin(9*t+i)),a=.076+.372*sin(.792*x-.233*y)+.259*(H(sd,91)-.5);
        tuft(m,p,h,a,sd,i===3||j===1||i===0&&t>.61?green:straw,!dry&&j<2,dry);
        if(!dry&&j===2&&H(sd,19)>.411)winterSedge(m,p,h*1.11,a-.19,sd);
      });
    }
    for(const [j,[x,y,s]] of [[20.96,39.84,.87],[21.3,40.64,.536],[26.97,37.06,.942],
      [30.89,41.32,1.12],[16.6,33.81,1.167],[27.13,33.42,.744]].entries()){
      if(F.open(x,y)>.51&&F.dist(x,y)>1.371)aloe(m,F,x,y,s,j+93);
    }
  }
  // 高山风口的低矮花垫。狭长的银色苞叶围着金黄花序，外层叶伏在石头背风面。
  function alpineBloom(m,p,s,sd){
    const start=m.w.length;
    const q=xyz(p,sd,s*.086,s*.587),base=mid(p,q,.24);
    m.stem(p,q,.018,.013,'#77956b',M.leaf,3);
    for(let k=0;k<7;k++){
      const d=sd+2.399*k,len=s*(.119+.103*H(sd,k+9));
      if(k<4)blade(m,base,d,1.373*len,.144*s,.058*s,.133*s,k%2?'#508269':'#80a770');
      blade(m,q,d,len,s*(.152+.124*cos(d+sd)),.062*s,.038*s,k%2?'#f4f6eb':'#dce8cf',M.flat);
    }
    for(let i=0;i<3;i++){
      const c=xyz(q,sd+i*2.094,.05*s,.074*s),top=add(c,0,0,s*.096);
      const at=j=>xyz(c,j*TAU/3,.047*s);
      for(let k=0;k<3;k++){
        m.tri(q,at(k),at(k+1),'#d3a340',M.flat);
        m.tri(at(k),top,at(k+1),i%2?'#fbd460':'#eca748',M.flat);
      }
    }
    flex(m,start,p,.389*s,.162);
  }
  function alpineSlope(m,o,F){
    const cold=o.snowy;
    const sage=cold?['#687d84','#c9dddf','#ecf8fd']:['#486454','#789453','#b0bd66'];
    const moss=cold?strata.snow:['#596163','#838978','#919852','#c2c37f'];
    const beds=[
      [[17.86,36.42],[20.31,38.39],[22.18,40.15],[23.41,40.64],[23.23,41.42]],
      [[26.94,39.61],[27.65,38.31],[29.77,36.85]],
      [[26.38,32.57],[24.11,31.49],[20.88,30.75],[17.66,32.17]],
      [[32.67,40.61],[34.97,39.89],[36.43,37.61]]
    ];
    for(const [i,way] of beds.entries()){
      swath(F,way,.774,713+i*47,(p,s,sd,j)=>{
        const [x,y,z]=p;
        const low=z<2.789&&y>39.21,open=F.open(x,y);
        if(!low&&(open<-.429||H(sd,36)<.419)||F.dist(x,y)<1.162||roomGap('mountain',F,x,y)<1.23)return;
        const sheltered=low||open>.523;
        if(cold||z>8.47){
          if(!j&&sheltered)winterSedge(m,p,s*.728,.119,sd);
          if(j===1&&sheltered)stone(m,p,.328*s,.312*s,sd,strata.snow,'chips',M.snow);
        }else{
          tuft(m,p,s*(sheltered?.798:.47),.529,sd,sage,false);
          if(j===0&&sheltered)stone(m,p,.34*s,.536*s,sd,moss,'chips',M.moss);
          else if(j===2&&sheltered)alpineBloom(m,p,s*1.172,sd);
          else if(j===3&&sheltered&&i<2)fieldBloom(m,p,s*.653,sd,1,'#7061cf',sage[0]);
        }
      });
    }
    for(const [j,[x,y,s]] of [[21.51,40.49,1.03],[18.56,35.76,.87],[28.81,37.59,.73],
      [26.04,40.04,.817],[27.41,32.34,1.14],[34.13,39.84,1.03]].entries()){
      const p=[x,y,F.floor(x,y)-.064];
      if(F.open(x,y)>.31&&F.dist(x,y)>1.312){
        if(cold)brushTip(m,p,s,j+313);
        else stone(m,p,s*.65,s*.971,731+j,moss,'slab',M.rock);
      }
    }
  }
  // 地底森林的杯菌从一片菌丝上长出。菌褶通到蕈柄，卷曲边缘只有少量发光的子囊。
  function cupFungus(m,p,s,sd,group){
    const n=13,a=sd*2.399,begin=m.w.length,r=s*(.192+.12*H(sd,44));
    const h=s*(.471+.786*H(sd,47)),tip=xyz(p,a,s*(.108+.192*H(sd,22)),h);
    const knee=xyz(mid(p,tip),a,.067*s,0,.079*s);
    const bark=group?'#67457f':'#407177',silk=group?'#c99ac9':'#81d3bb';
    const gold=group?'#f5c59f':'#b8e3c3',core=group?'#ff9664':'#83dfd9';
    tube(m,[[...p,r*.179],[...knee,r*.116],[...tip,r*.164,silk]],bark,M.leaf,5);
    const profile=[[.127,-.117,bark],[.633,.419,silk],[.936,.812,gold],[1,1.256,core],
      [.954,1.32,gold],[.563,.627,core],[0,.187,silk]];
    let prev;
    for(const [k,[w,z,c]] of profile.entries()){
      const row=[];
      for(let j=0;j<n;j++){
        const t=TAU*j/n,theta=t+a;
        const wave=.164*cos(4*t+sd)+.091*sin(5*t+sd)+.329*cos(t);
        const d=r*w*(1+.121*cos(3*t+sd)),q=xyz(tip,theta,d,r*(z+w*wave));
        const sign=k>3?-1:1,N=norm(sign*cos(theta),sign*sin(theta),sign*(k>2?-1:-.437));
        row.push({p:q,n:N,c:tone(c,k===1&&j%2?.684:.937+.117*H(j,sd))});
      }
      if(prev)for(let j=0;j<n;j++){
        const b=(j+1)%n,mt=k===4&&j%3===0?M.glow:M.flat;
        tri(m,prev[j],prev[b],row[b],mt);
        if(w)tri(m,prev[j],row[b],row[j],mt);
      }
      prev=row;
    }
    flex(m,begin,p,h/K+r,.097);
  }
  // 石英脉沿断层分支，菌丝从母株向外伸展。主线和细脉都嵌回地表三角面，石子逐渐变小。
  function seams(m,id,o,F){
    const magic=id==='undergrove',mark=imprint(m,F,o);
    const runs=magic?[
      [[21.33,42.84],[21.56,41.42],[20.83,40.69],[19.34,40.56],[18.92,39.92]],
      [[26.83,43.96],[26.27,41.93],[26.76,40.25],[26.07,38.66],[27.58,37.51]],
      [[22.64,36.83],[23.27,35.56],[23.94,33.34],[23.76,32.06]],
      [[33.87,36.1],[31.91,37.18],[30.58,38.48],[30.83,40.2],[29.53,41.24]]
    ]:[
      [[18.13,42.11],[20.62,41.74],[21.63,40.79],[22.81,40.42],[23.05,39.24]],
      [[27.1,42.7],[26.35,41.27],[27.78,40.28],[29.44,39.87],[31.1,37.13]],
      [[24.74,37.68],[24.08,36.29],[24.51,34.83],[23.72,33.64],[24.72,31.26]],
      [[11.47,26.44],[10.34,24.19],[11.92,22.64],[11.35,20.62],[13.63,19.48],[15.24,19.76]],
      [[16.54,25.48],[15.98,23.88],[14.77,22.43],[13.51,21.79],[12.78,21.98]],
      [[26.18,15.36],[28.23,14.21],[29.27,14.3],[31.57,12.72],[32.32,10.49]],
      [[25.87,13.37],[27.43,11.53],[28.83,10.34],[31.16,10.96]]
    ];
    const fit=(x,y)=>F.dist(x,y)>1.024&&roomGap(id,F,x,y)>1.461&&F.inside(x,y,1.17)
      &&F.lamps.every(([u,v])=>hypot(x-u,y-v)>1.006);
    function line(path,sd,width,depth,warm){
      const hosts=strides(path,depth?.237:.331);
      const outer=magic?'#3c636b':'#514457',rock=magic?'#526e77':warm?'#735b59':'#495365';
      const light=magic?warm?'#c38db9':'#68b4b3':warm?'#d6af7c':'#739395';
      let prev;
      for(const [j,{x:U,y:V,a,t}] of hosts.entries()){
        const k=j+sd,wave=sin(t*Math.PI);
        const kink=wave*(magic?.163:.287)*(depth?.42:.91)*(H(k,13)-.5);
        const x=U+sin(a)*kink,y=V-cos(a)*kink;
        if(!fit(x,y)){prev=null;continue;}
        const v=width*(.206+1.154*H(k,9))*(depth?1-t:wave);
        const hue=mix(rock,light,H(k,34)**2);
        const center=mix(turf(F,x,y),hue,.23+.716*H(k,51));
        const lane=[[-1,outer],[.024,center],[.91,rock]].map(([b,c])=>worn(x,y,a,0,v*b,c));
        if(prev&&H(k,92)>.091)for(let i=0;i<2;i++)mark([prev[i],prev[i+1],lane[i+1],lane[i]],.066-.017*depth,magic);
        prev=lane;
        if(depth>=2||!v||!j||H(k,75)<(depth?.762:.517))continue;
        const p=[x,y,F.floor(x,y)-.042],b=a+(H(k,1)>.5?1:-1)*(.529+.667*H(k,12)),d=(depth?.427:.862)*(.691+H(k,52));
        const A=xyz(p,b,d*.599),B=xyz(A,b-.647,d*.422);
        line([[x,y],A,B],k*29,width*.529,depth+1,warm);
        if(depth||H(k,62)<.48)continue;
        const margin=min(F.open(x,y),gateMargin(id,x,y)),s=.53+.596*H(k,48);
        if(magic){
          if(margin<-.71&&y<37.09||F.dist(x,y)<1.38)continue;
          const size=s*(margin<.21&&y<38.42?.536:1.12);
          for(let g=0;g<4;g++){
            const [u,v]=xyz(p,b+g*2.399,size*(.097+.218*g));
            if(!fit(u,v))continue;
            const q=[u,v,F.floor(u,v)-.031],r=size*(1-.217*g);
            if(!g||g===1&&warm)cupFungus(m,q,r,sd*13+j+g,warm);
            else toadstool(m,q,r,k+g,true);
          }
        }else if(margin>.05&&F.dist(x,y)>1.462){
          if(H(k,3)>.391)crystal(m,p,s*(margin>.746?.841:.36),k,id);
          else stone(m,p,.368*s,.619*s,k,strata.cave,'slab',M.rock);
          for(let g=0;g<4;g++){
            const [u,v]=xyz(p,b+g*2.399,.259+.441*H(k,18+g));
            if(!fit(u,v)||gateMargin(id,u,v)<.14)continue;
            const r=.171+.237*H(k,g+171);
            stone(m,[u,v,F.floor(u,v)-.057],r,r*.547,k+g,strata.cave,'chips',M.rock);
          }
        }else if(gateMargin(id,x,y)<.04){
          cobble(m,[x,y,F.floor(x,y)],a,.181*s,.092*s,rock,k,F.floor,M.rock,5);
        }
      }
    }
    for(const [i,path] of runs.entries())line(path,241+i*57,magic?.037:.068,0,i%3===0);
    if(magic){
      const leaves=['#31405d','#487e83','#86c9ab'];
      for(const [i,path] of runs.entries()){
        swath(F,path,.772,337+i*33,(p,s,sd,j)=>{
          const [x,y]=p,margin=F.open(x,y);
          if(!fit(x,y)||margin<-.09&&y<38.116||j>2)return;
          tuft(m,p,s*(margin>.621?.919:.617),.751,sd,leaves,false);
          if(!j&&H(sd,46)>.71){
            const h=s*(.519+.719*H(sd,73));
            for(let k=0;k<3;k++){
              const a=sd+2.4*k,r=s*.034;
              const node=xyz(p,a,s*.111,.46*h),end=xyz(node,a,.073*s,h*(.28+.47*H(k,sd)));
              tube(m,[[...p,r],[...node,.781*r],[...end,.411*r,'#f7c9ad']],'#a67cb4',M.leaf,3);
              turn(m,end,[[r*.337,-.074],[r*1.43,.025],[r*.49,.072]],k%2?'#63c3bd':'#e98f87',M.glow,4);
            }
          }
        });
      }
    }else{
      // 洞底方解石在两道拱下沉积，浅色石片外散，通道中央只留贴地的小块。
      for(const [i,path] of runs.entries()){
        swath(F,path,1.021,432+i*19,(p,s,sd,j)=>{
          const [x,y]=p;
          if(j>2||!fit(x,y)||F.open(x,y)<-.782&&y<38.37)return;
          const g=gateMargin(id,x,y),a=sd*.732,r=s*(.066+.142*H(sd,11));
          const c=mix('#493e50',i%3===0?'#b69572':'#819593',H(sd,52));
          cobble(m,[x,y,F.floor(x,y)],a,r,r*.641,c,sd,F.floor,M.rock,5);
          if(j===0&&g>.435&&H(sd,7)>.661)stone(m,p,s*.2,s*.314,sd,strata.cave,'chips',M.rock);
        });
      }
    }
  }
  // 入岛后相机可在行者身前或背后。前景的草和椰根处留出水獭、岸鸟的脚底到头顶。
  function shoreView(F,x,y,pad=0){
    return F.dens?.some(([u,v])=>{
      if(y<v-.46||y>46.93)return false;
      const t=clamp((46.93-y)/(46.93-v));
      return abs(x-lerp(24,u,t))<1.17+1.37*t+pad;
    });
  }
  // 湿地的岸草、香蒲和睡莲都要避开整段栈桥，也给叶片随风弯折留出宽度。
  const pier={x:17.6,y:25,half:1.271,length:6.35};
  function nearPier(x,y,r){
    return abs(x-pier.x)<pier.half+r&&y>pier.y-r&&y<pier.y+pier.length+r;
  }
  function grove(m,id,o,F){
    const {floor,valid,trees,seed,dist,inside,wl}=F;
    const ice=o.snowy,dry=id==='savanna'||id==='desert',coast=id==='sea'||id==='beach';
    const cave=id==='cave',magic=id==='undergrove',forest=id==='forest'||id==='jungle',ore=cave||magic;
    const field=id==='meadow'||id==='savanna';
    const shades=magic?['#448d90','#537f88','#82bdab']:dry?['#ae7338','#d4aa56','#e6c574']:
      o.season==='autumn'?['#a7954b','#b98249','#d89c49']:id==='jungle'?['#357743','#4f9850','#78a94e']:
      id==='mountain'?['#628456','#9cb362','#9bab6d']:['#568649','#80ab4b','#9bbd5e'];
    const colors=ice?strata.snow:strata[id];
    // 大群落之间留草地。沿动物常走的空地仅铺短草，脚底轮廓可读。
    const blocked=(x,y,pad=0)=>F.dens?.length?
      (F.open&&F.open(x,y)<.46+pad)||(coast&&shoreView(F,x,y,pad))||F.dens.some(([u,v])=>hypot(x-u,y-v)<2.648+pad):
      x>15.7-pad&&x<24.6+pad&&y>28.8-pad&&y<36.1+pad;
    const meadow=id==='meadow',gallery=meadow||id==='academy'||id==='forest'||id==='mountain'||id==='savanna'||ore;
    const samples={meadow:495,forest:757,academy:647,jungle:1101,mountain:654,savanna:657,
      cave:788,undergrove:821,desert:897,snow:869,antarctic:914}[id]||1040;
    for(let i=0;i<samples;i++){
      const k=i+seed*911,x=2+44*H(k,1),y=2+44*H(k,2),d=dist(x,y);
      if(d<1.1||gateMargin(id,x,y)<.847||!inside(x,y,1)||roomGap(id,F,x,y)<.99)continue;
      if(id==='lake'&&nearPier(x,y,.72))continue;
      if(F.court&&hypot(x-F.court[0],y-F.court[1])<6.23)continue;
      if(meadow&&y>29&&x>8&&x<30)continue;
      if(F.lamps.some(([u,v])=>hypot(u-x,v-y)<1.264))continue;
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
          if(magic&&!quiet&&noise>.09&&roll<.27)toadstool(m,P,.3+H(k,93)*.51,k,true);
          if(!magic)continue;
        }
        if(coast&&roll>.77){if(!quiet)shell(m,P,.086+.14*H(k,9),k);continue;}
        if((id==='desert'||coast)&&roll>.27)continue;
        if(coast&&quiet&&shoreView(F,x,y))continue;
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
      [34.92,33.71,.78],[35.72,31.4,1.2],[12.62,23.02,1.48],id==='academy'?[20.41,13.61,1.283]:[12,16,1.6],
      [24,24,.9],[36.1,20.61,1.04],[21,12.4,.81],[38.26,15.34,1.19],
      [17.43,25.71,.85],[42.2,29.2,1.2],[18.64,37.46,.84]
    ].entries()){
      if(gallery&&y>27)continue;
      const seq=seed*43+j,turn=H(seq,51)*TAU;
      for(let i=0;i<(ice||cave?4:10);i++){
        const sd=seq*13+i,a=turn+2.4*i,d=s*(.15+.92*H(sd,42));
        const X=x+cos(a)*d,Y=y+sin(a)*d,Z=floor(X,Y);
        if(blocked(X,Y,.25)||gateMargin(id,X,Y)<1.327||dist(X,Y)<1.23||!inside(X,Y,.97)||Z<(wl??-99)+.14)continue;
        if(id==='lake'&&nearPier(X,Y,.86))continue;
        if(roomGap(id,F,X,Y)<1.17||F.lamps.some(([u,v])=>hypot(u-X,v-Y)<1.39))continue;
        const P=[X,Y,Z],size=s*(.52+H(sd,2)*.6);
        if(ice||cave||magic){
          if(cave&&i===0&&j%3===0&&dist(X,Y)>2.11&&size>.497){
            const direction=Math.atan2(43.5-Y,24-X);
            geode(m,P,min(1.344,size*1.36),sd,direction);
          }else if((i===0||i===2)&&!ice)crystal(m,P,size,sd,id);
          else if(magic)toadstool(m,P,size*1.12,sd,true);
          else stone(m,P,size*.43,size*.75,sd,colors,'slab',ice?M.snow:M.rock);
        }else if(coast||dry){
          if(i===1||i===4)leafBed(m,P,size,sd,id);
          else if(coast&&i%2)shell(m,P,.41*size,sd);
          else grasses(m,P,size,sd,shades[sd%3],true);
        }else if(i<2&&forest)fern(m,P,size,sd,id==='jungle'&&i===0);
        else if(i<6)wildflower(m,P,size*(id==='jungle'?1.389:1.68),seq*17+(id==='jungle'?i:i%2),id);
        else grasses(m,P,size,sd,shades[sd%3],field);
      }
    }
    // 朽木上的菌落和林下草丛。树根物件继续沿用对应的拾取号。
    for(const [index,[x,y,sp]] of trees.entries()){
      if(sp==='cactus'||ice&&!forest)continue;
      const near=y>28;
      const sd=seed*91+index;
      m.pk(F.treePK+index);
      // 与主路、动物、灯柱、钓岸留出整株展开后的空隙。沿同一林带成组生长，中间保留开敞地面。
      const tall=id==='forest'&&sp==='birch';
      if(forest&&(tall||H(sd,93)<(near?.891:.486))){
        for(let k=0;k<4;k++){
          const a=sd+k*2.399,r=1.046+.662*H(sd,k+17),u=x+cos(a)*r,v=y+sin(a)*r;
          if(!valid(u,v,tall?1.428:.841)||blocked(u,v,tall?1.428:.891)||F.lamps.some(([x,y])=>hypot(x-u,y-v)<2.063))continue;
          if(trees.some(([x,y])=>hypot(x-u,y-v)<.91))continue;
          const z=floor(u,v);
          if(z<(wl??-99)+.648)continue;
          const base=[u,v,z-.086],s=.838+.39*H(sd,47);
          if(id==='jungle')rosette(m,base,a,s,sd,false);
          else if(tall)hazel(m,base,min(1.123,s),sd,o);
          else berryBush(m,base,s,sd,o);
          break;
        }
      }
      if(ice){m.pk(0);continue;}
      if(o.season==='autumn'&&['oak','birch'].includes(sp)){
        for(let j=0;j<(near?12:7);j++){
          const a=j*2.399+sd*.613,pt=xyz([x,y,0],a,.741+H(j,sd+17)*2.012);
          pt[2]=floor(pt[0],pt[1])+.028;
          if(!inside(pt[0],pt[1],.81)||pt[2]<(wl??-99)+.152||roomGap(id,F,pt[0],pt[1])<1.22)continue;
          if(id==='lake'&&nearPier(pt[0],pt[1],.34))continue;
          const tint=sp==='birch'?j%3?'#cfac32':'#d3bb56':j%2?'#b56537':'#c08b4c';
          blade(m,pt,a+1.137,.229+.089*H(sd,j),.035,.083,.077,tint);
        }
      }
      for(let j=0;j<(near?7:3);j++){
        const a=(j*2.4)+sd,r=.66+H(sd,j)*1.31,u=x+cos(a)*r,v=y+sin(a)*r;
        if(!valid(u,v,.16))continue;
        if(id==='lake'&&nearPier(u,v,.91))continue;
        const p=[u,v,floor(u,v)],s=.56+.56*H(sd,j+51);
        if((F.open&&F.open(u,v)<.43)||(coast&&blocked(u,v,.39)))continue;
        if(j===0&&near&&(forest||id==='lake'))fern(m,p,s,sd);
        else if(j%3===1&&(forest||magic))toadstool(m,p,s*.85,sd+j,magic);
        else if((coast||dry)&&j===0)leafBed(m,p,s,sd,id);
        else grasses(m,p,s,sd+j,shades[j%3]);
      }
      m.pk(0);
    }
  }
  // 群峰只从可见陆缘向上长，不在背景前另摆一圈树。用厚断面保留洞口与贯穿的游路。
  const passages={
    cave:[[13.4,21.8,.03],[29,12.6,.1]],
    antarctic:[[13.19,15.2,.14]],
    desert:[[30.31,11.757,.212]]
  };
  const gateMargin=(id,x,y)=>{
    let gap=Infinity;
    for(const [u,v,a] of passages[id]||[]){
      const side=(x-u)*cos(a)+(y-v)*sin(a),along=(y-v)*cos(a)-(x-u)*sin(a);
      gap=min(gap,hypot(max(0,abs(side)-1.182),max(0,abs(along)-5.13)));
    }
    return gap;
  };
  // 钟乳从顶壁内起根。截面的棱脊沿着同一道滴水槽收束，潮湿的末梢留少量反光。
  function calcite(m,p,r,h,sd,large){
    const n=large?11:7,az=TAU*H(sd,20),d=r*(.076+.373*H(sd,34));
    const gold=H(sd,89)>.772;
    const chalk=gold?'#bd956b':'#73acaf',vein=gold?'#e9bd83':'#9cc4b9';
    const deep=gold?'#66595d':'#465a68',root=gold?'#443d50':'#333c52';
    const profile=large?[
      [-.15,1.22,root],[.021,1.187,root],[.142,.851,deep],[.214,.726,chalk],
      [.269,.681,vein],[.324,.631,deep],[.518,.451,chalk],[.77,.177,vein],[.983,.031,'#a6d8cb']
    ]:[[-.227,1.391,root],[.092,1.136,deep],[.283,.614,chalk],[.386,.538,vein],
      [.599,.293,chalk],[.982,.037,'#a4c7bd']];
    const flank=Array.from({length:n},(_,j)=>{
      const a=az+TAU*(j+.168*H(sd,j))/n;
      return [a,.74+.232*H(j,sd)+(j%2?.162:-.038),.061*sin(3*a+sd)+.054*H(sd,j+8)];
    });
    let prev;
    for(const [k,[t,w,c]] of profile.entries()){
      const bend=clamp(.131+1.137*t),A=profile[max(k-1,0)],B=profile[min(profile.length-1,k+1)];
      const slope=(B[1]-A[1])*r*K/((B[0]-A[0])*h);
      const center=xyz(p,az,d*bend,-t*h+.527*max(0,.92-t*4.2),d*.396*sin(t*3.7));
      const ring=flank.map(([a,f,sag],j)=>{
        const b=a+t*.088,radius=r*f*w*(.97+.098*H(k+j,sd));
        const low=h*min(.937,6*t)*(1-t)*sag;
        const q=xyz(center,b,radius,t>0?low:0);
        const seam=j%2?1:-1,N=norm(cos(b)+.124*sin(b)*seam,sin(b)-.124*cos(b)*seam,slope);
        const tint=mix(c,deep,H(sd,j+27)*.427);
        return {p:q,n:N,c:tone(tint,.852+.121*seam+.191*H(sd,j+61))};
      });
      if(prev)strip(m,prev,ring,M.rock);
      prev=ring;
    }
    const tip=xyz(p,az,d,-h,d*.396*sin(3.7));
    for(let i=0;i<n;i++)m.tri(tip,prev[i].p,prev[(i+1)%n].p,'#98c6c6',M.pice);
    // 水珠的颈部抱住石尖，低处映着洞外的亮光。只有部分较长的钟乳石仍在渗水。
    if(h>2.11&&H(sd,78)>.81){
      const size=(.023+.028*H(sd,92))*(.87+.268*min(1,r*1.94));
      const skin=[[.078,-1.913,'#c4f2ed'],[.547,-1.831,'#87d1d5'],[.881,-1.597,'#407892'],
        [1,-1.169,'#254868'],[.848,-.742,'#6498ad'],[.446,-.327,'#a3d7d2'],[.311,.174,'#629b9d']];
      turn(m,tip,skin.map(([R,Z,c])=>[R*size,Z*size*K,c]),'#84accc',M.pcrys,9);
    }
  }
  // 层叠石幔贴着拱顶内侧的真实三角边生长，条纹沿重力方向弯曲。两处天窗保留天空和远山。
  function curtains(m,F,rings,sd){
    for(const [col,start,end] of [[8,10,18],[9,21,28],[13,15,25]]){
      const amber=col===9,base=amber?'#74585a':'#435468',lit=amber?'#dda873':'#8ab5ac';
      let prev;
      const steps=(end-start)*5;
      for(let k=0;k<=steps;k++){
        const i=start+Math.floor(k/5),t=k/steps;
        const p=mid(rings[i][col].p,rings[i+1][col].p,k%5/5);
        const size=sin(t*Math.PI),flute=k*1.14+.63*sin(k*.39+sd);
        const h=min(p[2]-F.floor(p[0],p[1])-10.318,size*(2.054+.611*cos(flute)+.67*H(sd+k,col)));
        if(h<.236){prev=null;continue;}
        const light=.821+.137*sin(flute-.29);
        const row=[[-.23,base],[.353,base],[.622,mix(base,lit,.521)],[.713,lit],[.772,base],[1,lit]].map(([v,c])=>{
          const d=.206*v*sin(flute),q=add(p,.074*v*cos(flute),d,-h*v+.198*max(0,1-v*3));
          return {p:q,n:norm(-.667*cos(flute),col>=12?-1:1,-.364*v),c:tone(c,light)};
        });
        if(prev)for(let j=0;j<row.length-1;j++){
          tri(m,prev[j],row[j],row[j+1],M.rock);
          tri(m,prev[j],row[j+1],prev[j+1],M.rock);
        }
        prev=row;
      }
    }
  }
  // 天生桥的剖面随岩性变化。冰拱从受光面卷成蓝色冰舌，砂岩拱受风蚀变薄，洞穴内侧有钟乳。
  function vault(m,F,id,x,y,width,height,angle,radius,sd){
    const P=[x,y,F.floor(x,y)],ice=id==='antarctic',cave=id==='cave';
    const n=38,k=22,rear=ice?1.112:cave?1.407:.851;
    const palette=ice?['#296da1','#458cb6','#7dbcd7','#b9e4ee','#f1f7f9']:
      cave?['#252f40','#344657','#46495a','#5b6369','#547d7b']:
      ['#803d34','#9f4f37','#d58349','#e79456','#efbc7a'];
    const axis=t=>{
      const u=width*(cos(t)+.096*sin(2*t+.311)+.044*cos(3*t+.081));
      const v=height*(sin(t)+.072*sin(t*4+.716)+.093*sin(2*t+.473));
      return xyz(P,angle,u,v-.86,.863*sin(t*3.75+.3));
    };
    const sides=[],drops=[];
    for(let i=0;i<=n;i++){
      const t=i*(Math.PI+.426)/n-.213,q=axis(t),A=axis(t-.01),B=axis(t+.01);
      const du=(A[0]-B[0])*cos(angle)+(A[1]-B[1])*sin(angle),dz=(B[2]-A[2])/K;
      const normal=hypot(du,dz),along=dz/normal,up=du/normal;
      const radiusAt=radius*(.969+.161*sin(5*t+sd)+.069*cos(13*t)+.137*H(sd,i));
      const ring=[];
      for(let j=0;j<k;j++){
        const a=j*TAU/k,rx=cos(a),ry=sin(a);
        const halo=.927+.174*H(sd+j,413)+.103*sin(a*4+2*t)+.136*H(sd+i,j);
        const scale=radiusAt*halo*(ice?1.13-.13*abs(rx):cave?1:1+.1*sin(a*7+t));
        const x1=along*scale*rx,y1=rear*scale*ry,z1=K*scale*up*rx;
        const N=norm(cos(angle)*along*rx-sin(angle)*ry,sin(angle)*along*rx+cos(angle)*ry,up*rx);
        const point=xyz(q,angle,x1,z1,y1),level=clamp(.387+.357*rx+.15*H(j,sd)+.063*sin(t*9+a));
        if(i>6&&i<n-6){
          const gap=gateMargin(id,point[0],point[1]);
          const needed=F.floor(point[0],point[1])+12.433-2.155*gap;
          point[2]=max(point[2],needed);
        }
        const f=level*4,l=min(3,Math.floor(f));
        const hue=mix(palette[l],palette[l+1],f-l);
        let value=.846+.123*H(sd+i,j)+.087*sin(point[2]*(ice?.87:.583)+a*.384);
        if(cave)value+=.116*sin(.91*point[2]+.721*a+.318*point[0])+.068*sin(3.97*point[2]+1.719*point[1]);
        ring.push({p:point,n:N,c:tone(hue,value)});
      }
      if(i){
        const first=sides.at(-1);
        for(let j=0;j<k;j++){
          const next=(j+1)%k,cap=ice&&ring[j].n[2]>.48;
          const mat=cap?M.snow:ice?M.pice:M.rock;
          tri(m,first[j],first[next],ring[next],mat);
          tri(m,first[j],ring[next],ring[j],mat);
        }
      }
      sides.push(ring);
      if(i<8||i>n-8)continue;
      if(ice||cave){
        const count=ice?3:4;
        for(let j=0;j<count;j++){
          const seed=sd*137+i*count+j;
          if(H(seed,3)<.368)continue;
          const index=ice?5+(j+i)%6:7+(i+2*j)%9;
          const p=ring[index].p,wet=.619+.429*H(seed,4),r=ice?.073+.109*H(seed,17):.143+.437*H(seed,17);
          const z=min(p[2]-F.floor(p[0],p[1])-10.283,(ice?.729:1.445)+(ice?2.77:5.327)*H(seed,11));
          if(z<.62)continue;
          if(cave){
            if(drops.some(([q,w])=>hypot(p[0]-q[0],p[1]-q[1])<(w+r)*.842))continue;
            drops.push([p,r]);
            calcite(m,p,r,z,seed,z>2.5&&r>.327);
            continue;
          }
          const dr=.138*H(seed,31);
          const root=add(p,0,0,.483),bend=add(p,dr,.036,-z*.387),tip=add(p,dr+.039,.081,-z);
          tube(m,[[...root,r*1.33],[...bend,r*.738],[...tip,.012,'#ebf7fa']],tone('#bee8f2',wet),M.pice,7,.09);
        }
      }
      if(cave&&i%5===2)crystal(m,ring[4].p,.67+.381*H(sd,i),sd+i,id);
    }
    if(cave)curtains(m,F,sides,sd);
  }
  // 冰塔和雪峰从共同的裂隙断面长出。不同高程的冲刷面、阴影冰层和顶端雪檐保持空间连续。
  function serac(m,p,r,h,seed,id,snowy){
    const ice=id!=='mountain',n=ice?11:10,az=TAU*H(seed,317),bend=.298*H(seed,87)-.187;
    const colors=ice?['#275272','#416f93','#6f9bb3','#b1d7e6','#d3eff4','#f7fbff']:
      ['#344352','#58616b','#646c72','#868b89','#a7a293','#e7eff2'];
    const levels=ice?[[-.51,.723],[.072,1],[.266,.956],[.39,.963],[.431,.842],[.473,.869],[.708,.756],
      [.863,.731],[.901,.763],[.928,.664],[.999,.427]]:
      [[-.471,.939],[.106,1],[.244,.912],[.376,.747],[.513,.693],[.692,.438],[.844,.306],[.968,.115]];
    const seam=Array.from({length:n},(_,i)=>{
      const a=(i+.274*H(seed,i))*TAU/n,shape=.814+.259*H(seed+1,i)+.143*cos(a*3+seed);
      return [a,shape,.177*H(seed+2,i)-.071];
    });
    let previous;
    const bands=[];
    for(let j=0;j<levels.length;j++){
      const [t,w]=levels[j],ring=[];
      for(let i=0;i<n;i++){
        const [a,d,bias]=seam[i],reach=r*d*(w+.061*H(seed+i,j));
        const rise=h*(t+bias*(ice?.697:.479)+.079*sin(a+seed)*t+.016*H(i,j)*t);
        const q=xyz(p,az,reach*cos(a)+bend*t*r,rise,reach*sin(a)*.86);
        const polar=clamp(t*.94+.087*H(i,seed)),f=polar*4,l=min(3,Math.floor(f));
        const c=tone(mix(colors[l],colors[l+1],f-l),(.792+.338*H(seed,i))*(ice&&j===4?.823:1));
        const peak=ice?t>.845:snowy||q[2]>12.42;
        const cap=peak&&t>.519+.248*H(seed+1,i);
        ring.push({p:q,c:cap?mix('#afcad7','#f2f7fa',clamp(t+.241*H(seed,i)-.263)):c,cap});
      }
      if(previous)for(let i=0;i<n;i++){
        const k=(i+1)%n,A=previous[i],B=previous[k],C=ring[k],D=ring[i];
        const mat=ice?M.pice:M.rock;
        m.tri(A.p,B.p,C.p,mix(A.c,C.c,.32),A.cap&&C.cap?M.snow:mat);
        m.tri(A.p,C.p,D.p,mix(C.c,D.c,.536),D.cap&&C.cap?M.snow:mat);
        if(ice&&j>1&&j<8&&H(i+seed,13)>.716){
          const a=seam[i][0]+az,q=mid(A.p,D.p,.113),e=mid(A.p,D.p,.853);
          const R=xyz(mid(q,e),a,.062*r,.018*r,-.049*r);
          m.tri(q,e,R,'#356f9b',M.pice);
          m.tri(q,R,mid(A.p,B.p,.168),'#6098b2',M.pice);
        }
      }
      previous=ring;bands.push(ring);
    }
    const point=xyz(p,az,bend*r,h*1.062),high=snowy||point[2]>13;
    for(let i=0;i<n;i++)m.tri(previous[i].p,previous[(i+1)%n].p,point,high?colors[5]:colors[4],high?M.snow:M.rock);
    if(ice&&r>.821){
      for(let j=0;j<3;j++){
        const A=bands[8][(j*3+2)%n].p,B=bands[7][(j*3+2)%n].p;
        const q=mid(A,B,.26),tip=add(q,0,0,-.67-H(j,seed)*1.914);
        m.stem(q,tip,.099,.009,'#b9e5f7',M.pice,6);
      }
    }
  }
  // 迎风面缓、尾缘陡的细沙纹和风蚀雪脊。间距和曲率在岩石背面变化。
  function windRipples(m,id,F){
    const sand=id==='desert',polar=id==='antarctic';
    const banks=sand?[
      [27.78,39.86,2.13,-.438],[17.67,36.56,2.35,-.693],[29.03,32.87,1.62,-.613],
      [32.36,38.53,1.98,-.312],[18.49,29.74,1.77,-.536]
    ]:polar?[
      [21.89,41.28,2.37,.259],[24.48,37.46,1.85,.567],[29.16,38.35,1.54,.131],[17.34,34.96,1.76,.219]
    ]:[
      [27.18,39.63,2.16,.316],[22.73,37.52,1.48,.597],[32.15,36.81,2.13,.173],[18.84,38.12,1.61,.32]
    ];
    const mat=sand?M.soil:M.snow,lit=sand?'#f9d895':'#f8fdff',shade=sand?'#af7040':'#7ca9c4';
    for(const [index,[x,y,r,a]] of banks.entries()){
      const n=(sand?5:3)+Math.floor(3*H(F.seed,317+index));
      for(let k=0;k<n;k++){
        const sd=index*73+k+F.seed*711;
        const shift=(k-n*.5+.392*H(sd,12))*(sand?.241:.347),span=r*(.421+.247*H(sd,2)+.292*sin(k*Math.PI/n));
        let prev;
        for(let j=0;j<=10;j++){
          const t=j*.2-1,d=span*(t+.389*(H(sd,63)-.5)),sweep=.184*sin(d*1.51+.36*k)+.193*d*d;
          const P=xyz([x,y,0],a,d,0,shift+sweep);
          const [X,Y]=P;
          if(F.dist(X,Y)<1.234||roomGap(id,F,X,Y)<1.329||!F.inside(X,Y,.541)
            ||F.lamps.some(([u,v])=>hypot(u-X,v-Y)<.694)
            ||F.dens.some(([u,v])=>hypot(u-X,v-Y)<1.896)){prev=null;continue;}
          const u=1-t*t,h=u*(.057+.067*H(sd,93)),w=(sand?.144:.218)*(.577+.423*u);
          const make=(v,z,l,c,f)=>{
            const q=xyz(P,a,0,0,w*v);
            q[2]=F.floor(q[0],q[1])+z;
            return {p:q,n:norm(-sin(a)*l,cos(a)*l,1),c:mix(turf(F,q[0],q[1]),c,f*u)};
          };
          const row=[make(-1.16,-.028,-.113,shade,.111),make(-.187,h,-.128,lit,.662),
            make(.446,-.021,.221,shade,.577)];
          if(prev)for(let i=0;i<2;i++){
            tri(m,prev[i],row[i],row[i+1],mat);
            tri(m,prev[i],row[i+1],prev[i+1],mat);
          }
          prev=row;
        }
      }
    }
    if(id==='snow'){
      for(const [k,[u,v,s]] of [[21.13,39.26,1.11],[20.48,39.34,.861],[28.74,39.23,1.136],
        [29.11,38.67,.772],[33.72,34.66,1.163],[16.21,38.93,.844]].entries()){
        if(F.open(u,v)<.277||F.dist(u,v)<1.077)continue;
        brushTip(m,[u,v,F.floor(u,v)-.124],s,171+k);
        for(let i=0;i<5;i++){
          const [x,y]=xyz([u,v,0],2.4*i,.379+.47*H(k,i));
          if(F.dist(x,y)>1.057)winterSedge(m,[x,y,F.floor(x,y)-.081],s*.643,.247,k*51+i);
        }
      }
    }
    if(sand){
      for(const [i,[u,v,s]] of [[18.57,38.62,1.16],[19.06,38.11,.667],[27.18,36.81,.817],
        [33.24,39.22,1.217],[33.89,38.91,.698],[16.74,32.68,.936]].entries()){
        if(F.open(u,v)>.511&&F.dist(u,v)>1.34&&F.lamps.every(([x,y])=>hypot(x-u,y-v)>1.447))aloe(m,F,u,v,s,351+i);
      }
    }
  }
  // 风积雪在岩背形成长而低的弧脊，沙丘则留一面长缓坡和一面短陡坡。
  function drifts(m,id,F){
    const sand=id==='desert',seaIce=id==='antarctic';
    const rear=sand?.41:.267,iceColors=seaIce?['#b4d8eb','#f8fcff']:['#b5c6de','#eff6fc'];
    const colors=sand?['#cc8551','#f2cc83']:iceColors;
    const n=seaIce?136:sand?99:64;
    for(let i=0;i<n;i++){
      const seed=F.seed*331+i,x=4+H(seed,25)*40,y=4+H(seed,26)*40;
      const a=(sand?-.611:.304)+.213*sin(.341*x+.126*y);
      const r=.713+(seaIce?2.715:2.153)*H(seed,92),w=rear*r;
      if(!F.inside(x,y,r+.389)||gateMargin(id,x,y)<r+.71||F.dist(x,y)<2.1+r||roomGap(id,F,x,y)<r+1.751)continue;
      if(F.dens?.some(([u,v])=>hypot(u-x,v-y)<r+1.721)||F.lamps.some(([u,v])=>hypot(u-x,v-y)<r+.891))continue;
      const z=F.floor(x,y),wl=F.wl??-99;
      if(z<wl+1.371)continue;
      const h=min(.521,(.11+.181*H(seed,93))*r);
      const at=(u,v)=>{
        const q=xyz([x,y,z],a,r*u,0,w*(v+.253*sin(u*3.17+seed)));
        const span=clamp(1-u*u),f=clamp(1-v*v);
        q[2]=F.floor(q[0],q[1])-.079+h*f*f*span*(v>0?1.039:.787);
        const crest=mix(colors[0],colors[1],clamp(.63+.248*v+.114*span));
        const color=mix(turf(F,q[0],q[1]),crest,f*span*.691);
        return {p:q,n:norm(-sin(a)*v*.371,cos(a)*v*.371,1),c:color};
      };
      let prev;
      for(let j=0;j<=9;j++){
        const ring=[-1,-.347,0,.183,1].map(v=>at(2*j/9-1,v));
        if(j)for(let l=0;l<4;l++){
          tri(m,prev[l],ring[l],ring[l+1],sand?M.soil:M.snow);
          tri(m,prev[l],ring[l+1],prev[l+1],sand?M.soil:M.snow);
        }
        prev=ring;
      }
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
    // 东侧岩群的西北角贴住浅滩外沿，给外圈鱼群留出转弯和摆尾的空间。
    beach:[[8.42,12.74,2.56,6.26,'strata',5],[34.98,10.11,3.1,8.4,'strata',5],[37.59,13.33,1.7,5.3,'slab',4]],
    sea:[[18.1,8.72,2.23,16.43,'strata',4],[22.75,5.66,1.49,12.26,'strata',3],[37.66,17.92,2.54,10.5,'strata',4]],
    mountain:[[10.42,12.69,3.28,19.39,'needles',7],[23.81,15.43,2.637,20.15,'needles',5],[24.23,12.85,1.71,11.19,'needles',5],[37.47,16.12,2.44,12.73,'needles',4]],
    cave:[[6.1,21.4,3.3,21.7,'needles',7],[12.2,12.3,2.3,15.5,'needles',5],[20.61,21.24,2.47,8,'slab',5],[35.44,14.75,3.4,17.4,'needles',7],[41.2,25.1,2.7,22.48,'needles',6]],
    snow:[[11.74,12.62,2.72,11.23,'needles',6],[20.75,17.5,2.18,6.8,'slab',4],[35.89,15.19,2.4,5,'glacier',4]],
    antarctic:[[8.92,16.52,3.38,18.71,'glacier',6],[18.35,11.93,2.62,9.46,'glacier',4],[29.8,6.74,4.27,12,'glacier',5],[38.91,14.5,4.42,21.22,'glacier',6],[12.24,28.2,1.83,4.1,'glacier',3]],
    academy:[[8.1,15.3,1.97,2.31,'slab',4],[36.61,13.42,2.62,5.37,'slab',5]],
    undergrove:[[10.51,13.32,2.1,12,'needles',4],[23.78,13.61,2.55,14,'needles',5],[37.38,17.62,2.81,21,'needles',6]]
  };
  // 两侧溶蚀平台只封住部分洞顶。中段的天窗和两道岩桥之间仍能望见远方的地下河谷。
  function shelfCave(m,F){
    for(const [seed,from,to] of [[93,3.307,4.318],[197,4.917,6.069]]){
      const n=34;
      const palette=['#272f40','#2b3951','#334461','#426373','#487c86','#5f8790'];
      const bands=[[.22,-1.857],[.173,4.983],[1.617,9.711],[2.163,13.466],[1.714,16.639],[3.476,19.61],
        [5.196,20.447],[7.297,19.139],[8.353,20.067],[8.794,22.024],[7.878,24.296],[4.489,27.566],
        [-.194,26.374],[-.826,15.146],[-.477,-1.42]];
      const columns=[];
      for(let i=0;i<=n;i++){
        const u=i/n,a=lerp(from,to,u),wave=.67*sin(32*a)+.82*sin(17*a+seed)+.91*cos(a*8);
        const scale=.653+.204*sin(3.2*u)+.183*sin(7.4*u+seed)+.127*H(i,seed);
        let minR=12,maxR=34;
        for(let k=0;k<11;k++){
          const r=(minR+maxR)/2;
          if(F.inside(24+r*cos(a),24+r*sin(a)))minR=r;else maxR=r;
        }
        const P=xyz([24,24,0],a,minR),base=F.floor(P[0],P[1]);
        const column=[];
        for(let j=0;j<bands.length;j++){
          const [d,h]=bands[j],low=j===0||j===bands.length-1,depth=d*scale+cos(a*27+j)*.366+.33*H(seed+i,j);
          const z=low?base+h-.79:max(base+1.317,h+wave+.733*sin(7.84*u)*j*.273+1.261*H(i+seed,j));
          const point=xyz(P,a,-depth,z,.26*sin(a*15.26+j*.371));
          column.push(point);
        }
        if(i){
          const prev=columns.at(-1);
          for(let j=1;j<column.length;j++){
            const light=clamp(.314+.292*sin(.917*j)+.197*H(i+seed,j)+.064*H(i,seed));
            const shade=light*4.9,k=Math.floor(shade);
            const color=mix(palette[k],palette[k+1],shade-k);
            m.tri(prev[j-1],column[j-1],column[j],color,M.rock);
            m.tri(prev[j-1],column[j],prev[j],tone(color,.853+.229*H(i+j,seed)),M.rock);
          }
        }
        if(i===0||i===n){
          const core=mid(column[2],column[10]);
          for(let j=1;j<column.length;j++)m.tri(column[j-1],column[j],core,palette[2+(j%3)],M.rock);
        }
        columns.push(column);
        if(i%5===0&&i!==0){
          const base=column[3];
          const q=xyz(base,a,-.176,-.403);
          stone(m,add(q,0,0,-.683),.713,.786,seed*37+i,strata.cave,'slab',M.rock,.893);
          crystal(m,q,.673+.631*H(seed,i),i+seed,'cave');
        }
        // 钟乳石在裂隙边缘较密，越出檐口的细柱更短，滴水末端有一小段湿润高光。
        for(let j=0;j<4;j++){
          const key=seed*73+i*5+j,roll=H(key,16);
          if(roll<.249)continue;
          const p=mid(column[5+j],column[6+j],.119+.631*H(key,72));
          const length=1.77+roll*(j===2?5.447:3.763),r=.127+H(key,17)*.651;
          if(r>.428&&j!==0){
            const h=min(length,p[2]-F.floor(p[0],p[1])-9.91);
            if(h>.621)calcite(m,p,r,h,key,false);
            continue;
          }
          const A=add(p,0,0,1.451),B=add(p,-.237,.337,-length*.293);
          const C=add(p,-.273,.292,-length*.822),D=add(p,-.31,.296,-length);
          tube(m,[[...A,r*1.273],[...p,r*1.149],[...B,r*.564],[...C,r*.171,'#55818b'],[...D,.019,'#83b6b2']],
            palette[2+(key%3)],M.rock,8,.142);
          if(roll>.831)turn(m,add(D,0,0,-.119),[[.022,-.071],[.081,0],[.011,.206]],'#90e2dc',M.pice,6);
        }
      }
    }
  }
  // 岩台旁的方解石、低矮晶簇和蓝冰压力脊都依附于可站立的一侧。
  function frontLedges(m,id,F){
    const cave=id==='cave',ice=id==='antarctic';
    const loci=cave?[[9.83,28.77,3.41],[12.616,34.937,1.813],[20.71,23.314,2.65],
      [35.573,34.652,2.835],[38.778,28.151,2.958],[25.16,16.602,2.727]]:
      [[12.99,32.63,1.39],[15.34,38.346,2.101],[29.531,39.944,1.531],[37.281,33.371,2.073],[16.136,20.155,3.781],
       [32.518,12.28,3.48]];
    for(let j=0;j<loci.length;j++){
      const [x,y,s]=loci[j],axis=(ice?-.289:.761)+.772*sin(j*2.117);
      for(let i=0;i<13;i++){
        const seed=(ice?1817:2393)+j*37+i,t=i/12;
        const [u,v]=xyz([x,y,0],axis,s*(t-.5)*2.186,0,s*.369*(H(seed,1)-.5));
        const z=F.floor(u,v),q=[u,v,z-.071];
        const r=.137+s*(.11+.341*H(seed,2))*(.284+.774*sin(Math.PI*t));
        if(!F.inside(u,v,r+1.26)||gateMargin(id,u,v)<r+.467||F.dist(u,v)<r+1.773||roomGap(id,F,u,v)<r+1.452)continue;
        if(F.dens?.some(([a,b])=>hypot(u-a,v-b)<r+2.302)||F.lamps.some(([a,b])=>hypot(u-a,v-b)<r+1.673))continue;
        if(cave){
          stone(m,q,r,.97*r,seed,strata.cave,'slab',M.rock,.836);
          if(i%4===2&&r>.671){
            geode(m,add(q,0,0,.593*r),min(1.731,r*1.289),seed,Math.atan2(42-v,24-u));
          }else if(i%3!==0)crystal(m,add(q,0,0,.741*r),.413+r*.886,seed,id);
          else{
            const hi=r*(2.3+.621*H(seed,44));
            const b=xyz(q,axis,.1*r,hi*.616),tip=xyz(q,axis,.126*r,hi);
            tube(m,[[...q,.57*r],[...b,.317*r,'#679797'],[...tip,.078*r,'#97b8a8']],'#435360',M.rock,11,.13,true);
          }
        }else{
          const h=r*(1.363+1.811*H(seed,77));
          if(i%4===0&&r>.429)serac(m,q,r,h,seed,id,true);
          else stone(m,q,r,h,seed,strata.antarctic,'glacier',M.pice,.467+.37*H(seed,33));
        }
      }
    }
  }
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
        // 让山脚随新修的步道、工坊边角与动物所在空地退让。水下的海岩仍保留自然落点。
        const edge=roomGap(id,F,u,v)-.742;
        size=min(size,gateMargin(id,u,v)*.716,edge*.814,(F.dist(u,v)-1.114)*.777);
        for(const [a,b] of F.dens||[])size=min(size,(hypot(a-u,b-v)-2.133)*.782);
        for(const [a,b] of F.lamps)size=min(size,(hypot(a-u,b-v)-.828)*.823);
        for(const [a,b] of trees)size=min(size,hypot(a-u,b-v)*.89-.34);
        if(size<.39||size<height*.049)continue;
        const colors=strata[id].slice(),top=z+height;
        if(frost&&top>10)colors.push('#d5e3ea','#e9edf1');
        const base=[u,v,z];
        if(id==='sea'||id==='beach')headland(m,base,size,height,sd+j,F.wl,id==='sea',!j);
        else if(frost)serac(m,base,size,height,sd+j,id,o.snowy);
        else if(id==='desert'||id==='savanna'||id==='cave'){
          const hues=colors.length>5?[colors[0],colors[1],colors[2],colors[4],colors[5]]:colors;
          outcrop(m,base,size,height,sd+j,hues,.17*sin(sd+j),j?.812:.957);
        }else if(woods&&j<2)outcrop(m,base,size,height,sd+j,wetSlate,.133*sin(sd),.971);
        else stone(m,base,size,height,sd+j,colors,type,M.rock,j?.79:.97);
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
    if(id==='desert'||id==='snow'||id==='antarctic'||id==='mountain'&&o.snowy)drifts(m,id,F);
    if(id==='cave'){
      shelfCave(m,F);frontLedges(m,id,F);
      vault(m,F,id,13.4,21.8,6.76,22.73,.03,2.04,49);
      vault(m,F,id,29,12.6,6.46,23.41,.1,2.38,81);
      for(let j=0;j<14;j++){
        const a=3.33+j*.181,x=24+cos(a)*19,y=24+sin(a)*19;
        stone(m,[x,y,floor(x,y)],1+H(j,7)*1.72,6+H(j,8)*11,j+947,strata.cave,'needles');
      }
    }else if(id==='antarctic'){
      frontLedges(m,id,F);
      vault(m,F,id,13.19,15.2,5.339,19.388,.14,1.62,79);
    }else if(id==='desert'){
      vault(m,F,id,30.31,11.757,5.53,18.92,.212,1.355,83);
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
  // 海风把露兜幼株的外层叶片压弯，内侧新叶仍顺着螺旋叶序向上生长。
  function screwPalm(m,p,s,sd){
    const begin=m.w.length,n=10+Math.floor(H(sd,24)*3);
    s=min(s,1.046);
    for(let i=0;i<n;i++){
      const t=i/n,a=sd+2.4*i+.216*H(sd,i),dx=cos(a),dy=sin(a);
      const r=s*(1.071-.785*t)*(.744+.328*H(sd,i+24)),h=s*(.228+1.311*t);
      const bend=s*(.699-.515*t),w=s*(.097-.039*t),curl=s*(H(sd,i+78)-.5)*.323;
      const dry=i<2&&H(sd,51)>.44,base=dry?'#b5804b':mix('#2d715b','#7dab45',t);
      const sun=mix(base,'#ffe178',dry?.372:.238+.243*H(sd,i+52));
      const at=(u,edge=0)=>{
        const slope=(h+Math.PI*bend*cos(Math.PI*u))/(r*K);
        const N=norm(-dx*slope-dy*edge*.35,-dy*slope+dx*edge*.35,1);
        const side=edge*w*(1-u*u*.892);
        const q=xyz(p,a,r*u,h*u+bend*sin(Math.PI*u)-.61*abs(side)-.037*s,curl*u*u+side);
        const c=edge?mix(base,sun,edge<0?.026:.522):mix(base,sun,.753);
        return {p:q,n:N,c:tone(c,.587+.543*min(1,u*2.51))};
      };
      const foot=at(0),rib=at(.341),fold=at(.733),tip=at(1);
      for(const edge of [-1,1]){
        const A=at(.278,edge),B=at(.661,edge),C=at(.872,edge);
        tri(m,foot,rib,A,M.leaf);tri(m,rib,A,B,M.leaf);tri(m,rib,B,fold,M.leaf);
        tri(m,fold,B,C,M.leaf);tri(m,fold,C,tip,M.leaf);
      }
    }
    flex(m,begin,p,s,.239);
  }
  // 马鞍藤的喇叭花有五条放射褶。近花面浅，花喉保留腮红和黄色花药。
  function shoreBloom(m,p,a,s,sd){
    const r=(.154+.061*H(sd,89))*s,begin=m.w.length,q=xyz(p,a,.104*s,.397*s);
    const core=xyz(q,a,.071*s,.141*s),light=H(sd,77)>.57;
    tube(m,[[...p,.012*s],[...q,.021*s],[...core,.028*s,'#8b773d']],'#944f54',M.grass,4);
    const col=light?'#f9aac9':'#e766ac',top=light?'#fff2df':'#ffbed2';
    const stamen={p:core,c:rgb('#902951'),n:[0,0,1]},inside=[],rim=[];
    for(let j=0;j<15;j++){
      const b=a+j*TAU/15,n=norm(-.823*cos(b),-.823*sin(b),1);
      inside.push({p:xyz(core,b,r*.475,r*.759),n,c:rgb(j%3?'#bd3876':col)});
      const outside=xyz(core,b,r*(j%3?1:.873),r*(1.102-.379*cos(b-a)+.092*(j%3)));
      rim.push({p:outside,n:norm(.474*cos(a),.474*sin(a),1),c:rgb(j%3?col:top)});
    }
    for(let j=0;j<15;j++)tri(m,stamen,inside[j],inside[(j+1)%15],M.flat);
    strip(m,inside,rim,M.flat);
    for(let j=0;j<3;j++)blade(m,core,a+j*2.094,r*.245,.927*r,.103*r,.093*r,'#ffdf83',M.flat);
    flex(m,begin,p,.434*s,.094);
  }
  // 节间贴住实际沙面。短柄两侧的肉质叶片向上折起，叶尖缺刻分开。
  function shoreVine(m,F,place,x,y,az,s,sd){
    const count=7+Math.floor(5*H(sd,74)),w=m.sway;
    const dark=mix('#316d54','#6d9b45',H(sd,13)),tip=mix(dark,'#cee45d',.647);
    const stem=[];
    m.sway=.001;
    for(let j=0;j<count;j++){
      const t=j/count,key=sd*17+j,heading=az+.764*sin(3.566*t+sd);
      if(!place(x,y,.313*s))break;
      const node=[x,y,F.floor(x,y)+.023];
      stem.push([...node,.014*s]);
      const a=heading+(j%2?1:-1)*(1.097+.647*H(key,11));
      const base=xyz(node,a,s*.098,s*(.11+.088*H(key,39))),begin=m.w.length;
      tube(m,[[...node,.012*s],[...base,.009*s]],'#827538',M.grass,3);
      const r=s*(.224+.155*H(key,41))*(1-.37*t*t),tilt=H(key,17)-.5;
      const c=mix(dark,tip,.76*t),vein=mix(c,'#f4e999',.57);
      const v=(u,l,h,color)=>{
        const n=norm(-.32*cos(a)+l*sin(a),-.32*sin(a)-l*cos(a),1);
        return {p:xyz(base,a,r*u,r*(h+tilt*l),r*l),n,c:rgb(color)};
      };
      const foot=v(0,0,0,tone(c,.681)),crest=v(.479,0,.29,vein),notch=v(.741,0,.461,tip);
      for(const side of [-1,1]){
        const rib=v(.479,.056*side,.272,c);
        const A=v(.126,.253*side,.167,c),B=v(.47,.498*side,.541,tone(c,.916));
        const C=v(.791,.477*side,.634,c),D=v(.986,.318*side,.56,mix(c,tip,.423));
        const E=v(.971,.113*side,.523,tip);
        tri(m,foot,crest,rib,M.leaf);tri(m,crest,rib,notch,M.leaf);
        tri(m,foot,A,rib,M.leaf);tri(m,rib,A,B,M.leaf);tri(m,rib,B,C,M.leaf);
        tri(m,rib,C,D,M.leaf);tri(m,rib,D,E,M.leaf);tri(m,rib,E,notch,M.leaf);
      }
      flex(m,begin,node,.412*s,.054);
      if(j===(sd%3)||j===5&&H(sd,28)>.461)shoreBloom(m,node,a+2.391,s,key);
      const step=s*(.193+.115*H(key,27));
      x+=step*cos(heading);y+=step*sin(heading);
    }
    if(stem.length>1){
      stem.unshift([...add(stem[0],0,0,-.069),.009*s]);
      stem.push([...add(stem.at(-1),0,0,-.082),.007*s]);
      tube(m,stem,'#9b6945',M.grass,3);
    }
    m.sway=w;
  }
  // 海湾沿迎风坡绕过鱼市和钓岸，沙滩沿椰林外缘聚成几片草甸。
  const dunesAt={
    sea:[
      [26.63,39.86,-.36,.77],[30.62,35.48,-.06,.91],[33.55,32.49,-1.21,1.26],
      [36.16,26.86,1.53,1.11],[36.33,21.51,2.61,.96],[33.49,19.37,2.52,1.14],
      [28.23,17.36,2.88,.87],[22.67,18.51,3.31,.78],[18.51,19.63,1.89,1.08],
      [15.88,23.14,1.46,.88],[14.21,26.43,-1.51,1.26],[16.55,32.83,1.05,.91],
      [18.53,35.36,-.25,1.06],[21.43,27.39,-1.86,1.07],[22.72,22.64,3.06,1.13]
    ],
    beach:[
      [28.29,39.11,-.82,1.06],[31.11,39.86,.53,1.22],[31.32,35.88,-.92,1.06],
      [18.64,40.89,1.74,1.16],[13.46,39.41,1.55,1.13],[10.32,35.86,1.71,.93],
      [6.25,30.94,1.26,1.07],[6.78,18.16,2.61,.86],[10.78,15.17,2.06,1.26],
      [16.55,13.04,.32,1.03],[19.53,16.58,.14,.89],[24.39,19.73,-.35,.79],
      [29.74,17.32,2.91,.98],[33.09,18.88,1.53,1.17],[39.24,20.13,2.51,.93],
      [38.99,29.19,2.56,1.13],[34.09,34.31,1.64,1.05],[36.36,39.37,2.81,1.13],
      [29.77,30.42,2.42,1.26],[24.91,28.51,-1.58,1.12],[21.38,32.62,-.76,.98],
      [12.09,20.31,3.49,1.21],[8.71,27.86,2.33,1.12]
    ]
  };
  // 沙丘的草甸和地面的有机质共用一张分布表，顺藤蔓延伸。越近潮线，贝砂越占上风。
  function duneTint(id,x,y){
    let k=0;
    for(const [u,v,a,s] of dunesAt[id]){
      const dx=(x-u)/s,dy=(y-v)/s;
      if(abs(dx)>3.5||abs(dy)>3.5)continue;
      const along=dx*cos(a)+dy*sin(a),side=dy*cos(a)-dx*sin(a);
      k=max(k,1-.087*along*along-.253*side*side);
    }
    return k;
  }
  function dunes(m,id,F){
    const groups=dunesAt[id];
    const place=(x,y,r)=>F.inside(x,y,.89+r)&&F.floor(x,y)>F.wl+.196&&
      roomGap(id,F,x,y)>.857+r&&F.dist(x,y)>1.06+r&&!shoreView(F,x,y,r)&&
      !F.lamps.some(([u,v])=>hypot(u-x,v-y)<.934+r)&&!F.trees.some(([u,v])=>hypot(u-x,v-y)<.373+r)&&
      !F.dens.some(([u,v])=>hypot(u-x,v-y)<2.628+r);
    for(const [j,[x,y,a,s]] of groups.entries()){
      const seed=F.seed*381+j;
      if(!place(x,y,.313*s))continue;
      shoreVine(m,F,place,x,y,a,s,seed);
      shoreVine(m,F,place,x,y,a+2.586,s*.812,seed+741);
      if(j%3!==1&&place(x,y,s*.772))screwPalm(m,[x,y,F.floor(x,y)],s*.837,seed);
    }
  }
  // 轻贝被潮水推向较干的滩脊，海星留在退水的浅洼。五条腕贴住当地沙坡。
  function tideDrift(m,x,y,z,sd,F){
    const depth=F.wl-z;
    if(depth<-.613||depth>.359||F.lamps.some(([u,v])=>hypot(u-x,v-y)<1.07))return;
    const size=H(sd,28),seed=125+Math.floor(1091*H(sd,87));
    if(depth<-.132||H(sd,173)>.581){
      shell(m,[x,y,z],.163+.166*size,seed);
      return;
    }
    const tilt=(u,v)=>[(F.floor(u+.2,v)-F.floor(u-.2,v))*2.5,(F.floor(u,v+.2)-F.floor(u,v-.2))*2.5];
    const [tx,ty]=tilt(x,y),r=hypot(tx,ty)||1;
    const move=min(.498,max(0,(.059-depth+.091*H(sd,93))/r));
    const u=x-tx*move/r,v=y-ty*move/r,h=F.floor(u,v);
    if(h>F.wl+.078||F.dist(u,v)<1.64||F.dens?.some(([x,y])=>hypot(u-x,v-y)<2.516))return;
    const start=m.p.length,[dx,dy]=tilt(u,v);
    starfish(m,[u,v,h+.009],.213+.154*size,seed);
    for(let i=start;i<m.p.length;i+=3)m.p[i+2]+=dx*(m.p[i]-u-m.ox)+dy*(m.p[i+1]-v-m.oy);
  }
  function shore(m,id,o,F){
    const {floor,wl,inside,seed}=F;
    if(wl==null||o.snowy)return;
    if(id==='sea'||id==='beach')dunes(m,id,F);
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
      if(!inside(x,y,1.34)||F.dist(x,y)<2.3||hypot(x-F.landmark.u,y-F.landmark.v)<6.6||F.dens?.some(([u,v])=>hypot(x-u,y-v)<2.71))continue;
      if(lake&&nearPier(x,y,.911))continue;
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
      }else if(id==='sea'||id==='beach'){
        tideDrift(m,x,y,z,sd,F);
      }else if(!wet&&depth>-.61&&depth<.02){
        shell(m,[x,y,z],.31,sd);
        const P=[x+.42,y,floor(x+.42,y)+.037];
        starfish(m,P,.344,sd);
      }
    }
  }
  // 湿岩外轮廓由几组大折面传给各层。节理随层面起伏，潮带、苔衣和裂纹共用断面坐标。
  const wetSlate=['#233c48','#335356','#496968','#57816d','#92a84b'];
  const limestone=['#35495b','#53757a','#819495','#b3ad90','#e0c796'];
  // 退潮露出的淡色藤壶是中空的锥壳。局部坐标的底环压入岩面，附着点落在实际水线。
  function barnacle(m,p,a,r,sd){
    const slope=.123+.383*H(sd,63),n=r>.071?8:6;
    const at=(i,t)=>{
      const b=i*TAU/n,s=(1-.518*t)*r*(1+.077*cos(5*b+sd));
      return xyz(p,a,r*(1.719*t-.534)+slope*s*cos(b),K*(s*cos(b)+.261*r*t),s*sin(b));
    };
    const top=xyz(p,a,r*.813,.313*r),lip=tone('#fbebc3',.829+.219*H(sd,64));
    const flank=H(sd,16)>.61?'#b49c85':'#c3b484';
    for(let i=0;i<n;i++){
      const A=at(i,0),B=at(i+1,0),C=at(i+1,1),D=at(i,1);
      m.tri(A,B,C,i%2?tone(flank,.691):flank,M.flat);
      m.tri(A,C,D,i%2?lip:tone(lip,.81),M.flat);
      m.tri(C,D,top,i%2?'#655247':'#362f34',M.flat);
    }
  }
  function intertidal(m,p,bands,wl,sd,n,h){
    if(p[2]>wl+.67||p[2]+h<wl-.61)return;
    const steep=h>5.43;
    for(let i=0;i<n;i++){
      const k=(i+1)%n,key=sd*193+i;
      if(H(key,69)<(steep?.279:.553))continue;
      const target=wl+H(key,15)*(steep?1.235:.743)+.096;
      let j=1;
      while(j<bands.length&&bands[j][i][2]<target)j++;
      if(j>=bands.length)continue;
      const A=bands[j-1],B=bands[j],t=clamp((target-A[i][2])/max(.012,B[i][2]-A[i][2]));
      const L=mid(A[i],B[i],t),R=mid(A[k],B[k],t),a=Math.atan2(L[1]-p[1],L[0]-p[0]);
      // 壳底压入各列立面，潮线附近的大个体旁长出一批小壳。
      if(H(key,43)>.377){
        const size=(steep?.088:.071)+.027*H(key,31);
        const count=steep?7:4;
        for(let l=0;l<count;l++){
          const u=l===0?0:2.399*l+H(key,l)*.44;
          const r=l===0?size:size*(.376+.389*H(key+73,l));
          const shift=l===0?0:(size+r)*.93;
          const base=mid(L,R,.081);
          const pt=xyz(base,a,-.016+r*.421,K*shift*sin(u),shift*cos(u));
          barnacle(m,pt,a+.391*cos(u),r,key+l);
        }
      }else{
        const origin=mid(L,R,.113);
        for(let t=0;t<6;t++){
          const b=a+1.77*(H(key,t)-.5);
          blade(m,origin,b,.116+.163*H(t,key),-.329-.561*H(t,key+12),.072,.184,
            t%3?'#498068':'#91a648');
        }
      }
    }
  }
  // 潮风剥蚀的小穴直接切进四边形岩面。外沿逐边分段，凹壁和穴底共用同一圈边，远看仅露出一道阴影。
  function weatherPocket(m,A,B,C,D,seed,az,wet){
    const corners=[A,B,C,D],ring=[],lip=[],bowl=[];
    const average=(P,Q,t)=>({p:mid(P.p,Q.p,t),n:norm(...mid(P.n,Q.n,t)),c:mix(P.c,Q.c,t)});
    const tile=(u,v)=>average(average(A,B,u),average(D,C,u),v);
    const u=.365+.298*H(seed,25),v=.329+.331*H(seed,11),cap=tile(u,v);
    const dist=(a,b)=>hypot(a.p[0]-b.p[0],a.p[1]-b.p[1],(a.p[2]-b.p[2])/K);
    const w=min(.831*min(u,1-u),.197+.127*H(seed,2)),h=.16+.09*H(seed,7),s=min(dist(A,B)+dist(C,D),dist(A,D)+dist(B,C));
    const depth=min(.129,.226*s)*(.671+.437*H(seed,32)),tint=mix(cap.c,wet?'#1e4754':'#715744',.39);
    const base={p:xyz(cap.p,az,-depth,.141*depth),n:cap.n,c:tone(tint,.517)};
    for(let j=0;j<8;j++){
      const k=j>>1,next=(k+1)%4;
      ring.push(j%2?average(corners[k],corners[next],.5):corners[k]);
      const angle=(j-3)*Math.PI/4,scale=.857+.236*H(seed,j+17);
      const a=cos(angle)*scale,b=sin(angle)*scale;
      const outer=tile(u+w*a,v+h*b),inside=tile(u+.74*w*a,v+.65*h*b);
      const tangent=az+Math.PI/2,n=cap.n;
      const facing=f=>norm(n[0]-f*a*cos(tangent),n[1]-f*a*sin(tangent),n[2]-f*b);
      lip.push({p:xyz(outer.p,az,depth*.068),c:tone(outer.c,1.074+.033*b),n:facing(.277)});
      bowl.push({p:xyz(inside.p,az,-depth*(.51+.277*H(seed,j))),c:tone(tint,.772-.112*b),n:facing(.836)});
    }
    strip(m,ring,lip,M.rock);strip(m,lip,bowl,M.rock);
    for(let j=0;j<8;j++)tri(m,bowl[j],bowl[(j+1)%8],base,M.rock);
  }
  function outcrop(m,p,r,h,sd,colors,tilt=0,aspect=.78,beaten=false,wl=.4){
    const karst=beaten&&colors===limestone&&h>7.16;
    const n=karst?(r>1.36?22:18):beaten?(r>1.13&&h>4.12?16:11):12,spin=H(sd,43)*TAU;
    const levels=beaten?[[-.37,.77],[.036,.97],[.193,1],[.356,.891],[.435,.802],[.469,.961],[.517,1],
      [.689,.964],[.798,.824],[.836,.926],[.958,.719],[1,.47]]:
      [[-.33,.803],[.09,1],[.252,.92],[.347,.816],[.392,.903],[.68,.937],[.834,.73],[.963,.691],[1,.49]];
    const rim=Array.from({length:n},(_,i)=>{
      const a=(i+H(sd,i+57)*.307)*TAU/n;
      const k=(beaten?.907+.164*H(sd,i+15):.851+.266*H(sd,i+15))+.117*cos(a*3+spin);
      const dip=beaten?.019*sin(a*2+spin)+.012*cos(a*5+sd)+.017*(H(sd+3,i)-.5):H(sd+3,i)*.113-.057;
      return [k*cos(a),k*sin(a),dip];
    });
    const bands=[],surface=[];
    for(let j=0;j<levels.length;j++){
      const [z,s]=levels[j],row=[],nodes=[];
      for(let i=0;i<n;i++){
        const [a,b,bias]=rim[i],phase=i*TAU/n;
        const d=beaten?s+.093*(H(sd+i,j)-.61)+.043*cos(phase*4+z*8.444+sd):s+.139*(H(sd+i,j)-.61);
        const rise=beaten?z+bias+.023*a-.036*b+.012*(H(sd-i,j)-.5)+.018*sin(phase*3+z*5.34+spin):
          z+bias+.037*a-.053*b+.027*(H(sd-i,j)-.5);
        const P=xyz(p,spin,r*(d*a+tilt*z),h*rise,r*d*b*aspect);
        const shadow=j===4||beaten&&j===8,wet=beaten?clamp((P[2]-wl+.47)*.697):1;
        const t=clamp(z*.841+.123*H(sd,i+21)),slot=t*(colors.length-1),index=min(3,Math.floor(slot));
        const col=mix(colors[index],colors[index+1],slot-index),fac=.817+.25*H(sd,i)+.113*H(j,i+3);
        const shade=beaten?.886+.074*cos(phase*4+spin):.802;
        const hue=tone(col,fac*(shadow?shade:1));
        const c=mix('#224951',hue,.53+.47*wet);
        row.push(P);nodes.push({p:P,c});
      }
      bands.push(row);surface.push(nodes);
    }
    const outward=P=>Math.atan2(P[1]-p[1],P[0]-p[0]);
    for(let j=0;j<bands.length;j++){
      const up=bands[min(j+1,bands.length-1)],down=bands[max(0,j-1)];
      for(let i=0;i<n;i++){
        const node=surface[j][i],a=outward(node.p);
        const l=bands[j][(i+n-1)%n],b=bands[j][(i+1)%n];
        const normal=norm(...cross([b[0]-l[0],b[1]-l[1],(b[2]-l[2])/K],
          [up[i][0]-down[i][0],up[i][1]-down[i][1],(up[i][2]-down[i][2])/K]));
        node.n=norm(normal[0]+.15*cos(a),normal[1]+.15*sin(a),normal[2]);
      }
    }
    // 同一柱面的节理由左右相邻的岩片共用。台阶底部回缩，再从裂面上方翻出一条浅色的矿脉。
    const cuts=[];
    for(const j of (beaten?[3,7,10]:[3,6])){
      if(r<.798||h<2.013)continue;
      const bed=[];
      for(let i=0;i<n;i++){
        const A=surface[j-1][i],B=surface[j][i],az=outward(A.p);
        const step=H(sd+i,j+11),phase=az*3+sd+j*.821;
        const t0=beaten?.442+.107*(step-.5)+.121*cos(phase):.326+.239*step+.092*cos(az*4+sd);
        const depth=.047+.124*step,d=min(.141,r*depth)*(.663+.413*cos(beaten?phase:az*3+sd));
        const tint=mix(A.c,B.c,t0),weather=.497+.467*sin(phase+.729*cos(az));
        const highlight=beaten?mix(tint,colors[4],.116+.31*weather):tone(tint,1.153);
        const contour=(t,offset,tone,slope)=>{
          const pt=xyz(mid(A.p,B.p,t),az,d*offset);
          const N=norm(cos(az),sin(az),slope);
          return {p:pt,c:tone,n:N};
        };
        bed.push([
          contour(t0,.161,tone(tint,beaten?.967-.186*weather:.811),.331),
          contour(t0+.077,-.971,tone(tint,beaten?.932-.271*weather:.674),-.183),
          contour(t0+.161,.267,highlight,-.587),
          contour(t0+.299,.421,mix(highlight,tint,.311),.641)
        ]);
      }
      cuts[j]=bed;
    }
    for(let j=1;j<bands.length;j++)for(let i=0;i<n;i++){
      const k=(i+1)%n,A=surface[j-1][i],B=surface[j-1][k],C=surface[j][k],D=surface[j][i];
      const t=H(i+11*sd,j),bias=.32+.35*H(i+91,sd+j);
      const P=mid(mid(A.p,B.p,bias),mid(D.p,C.p,bias),.42+.33*t);
      const az=outward(P),d=(t-.441)*min(.153,r*.12);
      const ctr={p:xyz(P,az,d,.023),c:tone(mix(B.c,D.c,.48),.781+.374*t),n:norm(cos(az),sin(az),d*3.319)};
      const face=(a,b,c,f)=>{
        const N=norm(...cross([b.p[0]-a.p[0],b.p[1]-a.p[1],(b.p[2]-a.p[2])/K],
          [c.p[0]-a.p[0],c.p[1]-a.p[1],(c.p[2]-a.p[2])/K]));
        const corner=q=>({p:q.p,c:tone(q.c,f),n:norm(N[0]+1.293*q.n[0],N[1]+1.293*q.n[1],N[2]+1.293*q.n[2])});
        tri(m,corner(a),corner(b),corner(c),M.rock);
      };
      if(cuts[j]){
        const L=cuts[j][i],R=cuts[j][k];
        let left=A,right=B;
        for(let f=0;f<=L.length;f++){
          const nextL=L[f]||D,nextR=R[f]||C;
          const shade=f===2?.911:1.014;
          face(left,right,nextR,shade);face(left,nextR,nextL,shade);
          left=nextL;right=nextR;
        }
      }else if(beaten&&r>.91&&h>4.112&&j>=3&&j<=10&&H(i+sd*17,j+8)>(karst?.821:.934)){
        weatherPocket(m,A,B,C,D,sd*65+i+j*4781,az,P[2]<wl+2.1);
      }else{
        face(A,B,ctr,.958);face(B,C,ctr,.994);face(C,D,ctr,1.061);face(D,A,ctr,.971);
      }
    }
    const summit=xyz(p,spin,tilt*r,1.017*h),last=bands.at(-1);
    for(let i=0;i<n;i++)m.tri(last[i],last[(i+1)%n],summit,mix(colors[3],colors[4],.37+H(i,sd)*.56),M.rock);
    if(beaten)intertidal(m,p,bands,wl,sd,n,h);
    return {bands,n,summit};
  }
  // 抛物线水帘。外缘水股分开，细流随高度收窄，竖直面使用水材质现有的下落纹理。
  function spill(m,start,end,r,sd,vanish=false){
    const w=m.sway;m.sway=.024;
    const angle=Math.atan2(end[1]-start[1],end[0]-start[0]),length=hypot(end[0]-start[0],end[1]-start[1]);
    const at=(u,t,offset=0)=>{
      const edge=r*u*(1-.18*t)+.051*sin(6.28*t+3*u+sd)*t*t;
      const chute=length*t+(.061*cos(u*8+sd)+.036*sin(u*27))*(.29+t)+offset;
      const drop=(start[2]-end[2])*(.887*t*t+.113*t);
      return xyz(start,angle,chute,-drop+.071*sin(u*7+3*t),edge);
    };
    const n=19,bands=vanish?12:8;
    let prev;
    for(let j=0;j<=bands;j++){
      const t=j/bands,row=[];
      for(let i=0;i<=n;i++){
        const u=i*2/n-1,p=at(u,t);
        const light=H(i,sd)*.21+.31*abs(u)**3+.38*t+.08*sin(i+t*6);
        const c=mix('#499da8','#dff9ee',light);
        const norm0=norm(cos(angle)+.154*sin(i),sin(angle)+.175*cos(i),(.086+length*.27)*(1-t)**3);
        row.push({p,c,n:norm0});
      }
      if(j)for(let i=0;i<n;i++){
        if(vanish&&j>8&&H(i,sd)<(j-8)*.2)continue;
        const A=prev[i],B=prev[i+1];
        tri(m,A,B,row[i+1],M.water);tri(m,A,row[i+1],row[i],M.water);
      }
      prev=row;
    }
    for(let i=0;i<23;i++){
      const u=(i+H(i,sd)*.65)*2/23-1,beg=.773*H(sd,i+41),reach=.115+.28*H(i+93,sd);
      const thickness=.012+.044*H(sd,i+8);
      const pt=(t,d)=>at(u+d,min(1,beg+t*reach),.046);
      const A=pt(0,0),B=pt(.341,thickness),C=pt(.971,0),D=pt(.764,-thickness*.76);
      m.quad(A,B,C,D,i%3?'#addfdd':'#e3f3ea',M.water);
    }
    if(!vanish){
      for(let j=0;j<7;j++){
        const a=H(j,sd)*TAU,seq=sd+j;
        const q=xyz(end,a,r*.41,0);
        const pt=(t,v)=>xyz(q,a+t,r*(.38+.137*j+v+.13*sin(t*6)),.121+.061*sin(3*t+v*4));
        for(let i=0;i<10;i++){
          const t=i*.263;
          if(H(i,seq)<.28)continue;
          m.quad(pt(t,0),pt(t+.259,0),pt(t+.259,.042),pt(t,.104),'#c3eddf',M.water);
        }
      }
      m.sway=.42;
      for(let j=0;j<41;j++){
        const a=2.4*j+sd,s=.429+.762*H(sd,j),q=xyz(end,a,r*H(sd,63+j),.113+.483*H(j,71));
        const b=xyz(q,a,.262*s,.543*s),c=xyz(q,a,.155*s,.43*s,.061*s);
        m.tri(q,b,c,j%3?'#bbe2da':'#d9f6f4',M.water);
      }
    }
    m.sway=w;
  }
  // 西口为跌出岛缘的急流，东口在山岩之间分两级注入浅潭。两侧都留下真实的水路和独立钓位。
  function rainforestFalls(m,F){
    const {inside,floor,wl}=F;
    const edge=(v,side)=>{
      let a=24,b=24+side*32;
      for(let i=0;i<17;i++){
        const u=(a+b)*.5;
        if(inside(u,v))a=u;else b=u;
      }
      return a;
    };
    const plant=(q,sd,s)=>{
      const w=m.sway;m.sway=.19;
      for(let i=0;i<8;i++){
        const a=i*2.399+sd,r=s*(.31+.53*H(sd,i)),p=xyz(q,a,.029,-.038);
        blade(m,p,a,r,s*(.21+H(i,sd+6)*.73),.167*s,.719*s,i%3?'#41804c':'#85b548');
      }
      if(sd%3===1){
        const stem=add(q,-.089,.06,.951*s);
        beam(m,q,stem,.021,'#518451',M.leaf,.014,3);
        for(let i=0;i<5;i++){
          const p=add(stem,0,0,-.141*i*s);
          blade(m,p,i*2.38,.171*s,s*.282,.068*s,.081*s,i<2?'#ffb734':'#d75032');
        }
      }
      m.sway=w;
    };
    const bluff=(x,y,r,h,sd,tilt=0)=>{
      const foot=floor(x,y)-.233,stone=outcrop(m,[x,y,foot],r,h,sd,wetSlate,tilt,.936);
      plant(stone.summit,sd,.76);
      for(let j=0;j<stone.n;j++){
        const q=stone.bands[6][j];
        if(j%3===0)plant(q,j+sd,.617);
        if(j%3===1&&q[2]>wl+1.277){
          const az=Math.atan2(q[1]-y,q[0]-x);
          let prev=q;
          for(let i=1;i<=4;i++){
            const pt=xyz(q,az,.26*r*(1-Math.exp(-i)),i*-.514,.107*sin(i));
            m.stem(prev,pt,.019,.012,'#526e37',M.leaf,3);
            blade(m,pt,az+sin(i*2),.215,-.441,.147,.139,i%2?'#84ae4a':'#507c46');
            prev=pt;
          }
        }
      }
      return stone;
    };
    // 陡峭山肩朝河谷露出宽窄不同的断层，阶间的暗槽承托落水。
    const east=edge(22.51,1);
    for(const [x,y,r,h,tilt,sd] of [
      [.068,22.66,1.37,12.24,.05,109],[-.763,24.47,1.42,13.74,-.21,221],
      [-1.196,25.93,1.19,9.526,.34,408],[-.881,20.875,1.052,8.869,.21,338],
      [-1.34,19.323,.893,5.26,-.034,614],[-2.342,24.028,.947,6.667,.165,739]
    ])bluff(east+x,y,r,h,sd,tilt);
    const ledge=outcrop(m,[east-.974,22.134,-.963],1.273,5.675,341,wetSlate,.068,.887);
    const pool=add(ledge.summit,-.216,-.211,.076);
    spill(m,[east-.631,22.843,10.315],pool,.894,57);
    spill(m,add(pool,-.126,-.041,-.023),[east-2.684,21.355,wl+.011],.911,53);
    spill(m,add(pool,-.028,.426,-.062),[east-2.024,22.351,wl+.011],.303,36);
    const west=edge(21.415,-1);
    bluff(west+.35,19.17,1.17,5.473,494,-.147);
    bluff(west+.646,23.94,1.381,5.691,634,.208);
    bluff(west+1.885,20.284,.974,3.247,541,.142);
    spill(m,[west+.396,21.621,wl+.073],[west-3.791,20.596,-34.337],1.357,99,true);
    spill(m,[west+.274,22.677,wl+.052],[west-3.216,22.131,-29.491],.518,104,true);
    // 顺水线分簇落下湿石和浅滩植物。岸边空地交替出现，不把钓竿和浅水入口围死。
    for(let i=0;i<139;i++){
      const x=1+H(i,132)*45,side=i%2?-1:1;
      const v=24+4*sin(.25*x)+side*(2.02+.936*H(i,61));
      if(!inside(x,v,.64)||F.dist(x,v)<2.1||hypot(x-F.landmark.u,v-F.landmark.v)<5.34)continue;
      if(hypot(x-43.12,v-14.15)<1.364||hypot(x-22.12,v-25.15)<1.328)continue;
      const z=floor(x,v);
      if(z<wl-.154||z>wl+2.851)continue;
      const q=[x,v,z-.093],s=.353+.594*H(i,51);
      if(i%3===1)stone(m,q,s*.673,.514*s,i,wetSlate,'chips');
      if(i%4!==0)plant(q,i+173,s);
    }
    // 乱石和露根只长在河口两肩。河滩中央保持敞开，水面与瞄准线在抛竿时连续可读。
    for(const side of [-1,1]){
      const left=side<0;
      for(let i=0;i<31;i++){
        const seed=(left?2481:3169)+i;
        const y=(i%2===0?14.45:23.861)+H(seed,43)*(i%2===0?5.72:4.419);
        const x=edge(y,side)-side*(.261+H(seed,12)*(left?2.4:3.731));
        const z=floor(x,y);
        if(z<wl-.208||!inside(x,y,.131)||F.dist(x,y)<1.94||roomGap('jungle',F,x,y)<1.241)continue;
        if(!left&&y<19.931&&x>43.694)continue;
        if(F.dens?.some(([u,v])=>hypot(u-x,v-y)<2.861)||F.lamps.some(([u,v])=>hypot(u-x,v-y)<1.21))continue;
        const q=[x,y,z-.114],s=.492+.631*H(seed,77),health=H(seed,36);
        if(health<.371){
          stone(m,q,.541*s,s*(.468+.613*H(i,812)),seed,wetSlate,'slab',M.rock,.83);
          if(i%2)plant(add(q,0,0,.371*s),seed,.742*s);
        }else if(health<.53)fern(m,q,s,seed,i%2===0);
        else if(health<.734)wildflower(m,q,1.267*s,seed,'jungle');
        else grasses(m,q,s,seed,'#719e49');
      }
    }
    // 东口上肩贴着实际岛界生长，远离抛线的地方才有成株蕨叶。露根绕过石唇向下延伸。
    for(let j=0;j<26;j++){
      const sd=4073+j,v=14.114+j*.214+.117*H(sd,61),x=edge(v,1)-.057-H(j,132)*.269;
      const q=[x,v,floor(x,v)-.123],s=.477+.583*H(sd,457);
      if(q[2]<wl-.217)continue;
      const face=H(j,sd)>.493;
      stone(m,q,s*(face?.491:.718),s*(.376+.611*H(sd,82)),sd,wetSlate,'chips',M.rock,.767);
      if(j%2===1){
        const rock=add(q,-.043,.058,s*.311);
        plant(rock,sd,s*.767);
        const end=add(q,.329,.299,-1.967-.963*H(sd,j));
        const path=[q,add(q,.397,.038,-.368),mid(add(q,.454,.076,-.518),end),end];
        tube(m,path.map((pt,i)=>[...pt,.067-.017*i]),'#63583d',M.bark,5);
        for(let k=0;k<3;k++)blade(m,path[k+1],sd+k,.246,-.459,.108,.283,k%2?'#679449':'#48733f');
      }
      const u=x-.549-1.471*H(j,71),y=v+.291*H(sd,51),z=floor(u,y)-.061;
      if(z<wl-.097||!inside(u,y,.379)||hypot(u-43.12,y-14.15)<1.129)continue;
      const distance=abs(.924*(u-43.12)-.383*(y-14.15));
      const spot=[u,y,z];
      if(distance<.819)grasses(m,spot,.593*s,j,'#90af48');
      else if(j%5===0)fern(m,spot,s,sd,true);
      else if(j%3===1)wildflower(m,spot,1.137*s,sd,'jungle');
      else if(j%2)plant(spot,sd,.784*s);
      else fern(m,spot,s*.713,sd);
    }
  }

  // 暖海喀斯特孤峰和浅滩砂岩。盐蚀的迎风面更浅，背风的肩部积土，少量草从裂隙向海伸展。
  function headland(m,p,r,h,sd,wl,tall,main){
    const rock=tall?limestone:['#564f55','#7c776e','#ac9671','#cfb985','#e3d5aa'];
    const {bands,n,summit}=outcrop(m,p,r,h,sd,rock,.255*cos(sd),main?.956:.77,true,wl);
    for(let i=0;i<n;i++){
      const a=i*TAU/n,sd2=sd*11+i,b=bands[11][i],q=mid(b,summit,.07+.73*H(i,sd));
      if(H(i,sd+210)<(tall?.73:.43)){
        const s=.47+.41*H(i,sd2),lime=tall?'#659a52':'#a4ad60';
        const start=add(q,0,0,-.085*s);
        for(let k=0;k<7;k++){
          const dir=k*2.4+a;
          blade(m,start,dir,(.22+.36*H(sd2,k))*s,(.413+.69*H(k,sd2))*s,.115*s,.42*s,tone(lime,.76+H(k,sd+33)*.57));
        }
        if(main&&i%4===2)spray(m,q,.481*s,1.117*s,lime,sd2,true);
      }
      if(tall&&h>7.16&&i%3===1&&H(sd2,37)>.17){
        const bud=bands[9][i],angle=Math.atan2(bud[1]-p[1],bud[0]-p[0]);
        const extent=min(bud[2]-wl-.717,1.58+2.64*H(sd2,58));
        if(extent>1.271){
          // 垂藤绕过突出岩肩，在凹层上方自然悬垂。交错的叶柄略朝向阳面。
          const sw=m.sway,count=5+Math.floor(4*H(sd2,54));
          const shoulder=bands[7][i],lower=bands[6][i],curl=.104+.119*H(sd2,13);
          let prev=bud;
          const paint=H(sd2,19)>.451?'#5e9957':'#709943';
          for(let j=1;j<=count;j++){
            const key=sd2*13+j,t=(j-.367*H(key,71))/count,z=bud[2]-extent*t;
            const hi=z>shoulder[2]?bud:shoulder,lo=z>shoulder[2]?shoulder:lower;
            const skin=mid(hi,lo,clamp((hi[2]-z)/max(.031,hi[2]-lo[2])));
            const sway=curl*(sin(t*4.39+i)-sin(i))*.721;
            const q=xyz(skin,angle,.119*(1-Math.exp(-t*7))+.027*sin(t*9.17),z-skin[2],sway);
            const side=j%2?-1:1,twist=angle+side*(.61+.721*H(sd2,j));
            const size=(.253+.166*H(j,sd2))*(1-.314*t);
            const root=mid(prev,q,.81),petiole=xyz(root,twist,size*.434,-.141*size);
            m.sway=.034+.103*t;
            m.stem(prev,q,.021-.008*t,.018-.009*t,'#52613a',M.leaf,4);
            m.stem(root,petiole,.013,.009,'#789247',M.leaf,3);
            const hue=tone(mix(paint,'#bfd863',.277*H(key,73)+t*t*.231),.848+.24*H(key,55));
            vineLeaf(m,petiole,twist,size,hue,key,false);
            if(j===count||H(key,14)>.842){
              const a=angle-side*.437;
              vineLeaf(m,q,a,.684*size,mix(hue,'#ccdc72',.394),key+17,false);
            }
            prev=q;
          }
          m.sway=sw;
        }
      }
      if(!main||H(sd2,98)<.327)continue;
      const shoulder=bands[6][i],axis=Math.atan2(shoulder[1]-p[1],shoulder[0]-p[0]);
      for(let k=0;k<4;k++){
        const o=mid(shoulder,bands[6][(i+1)%n],H(k,sd2));
        blade(m,o,axis+.669*cos(k*3),.09+.31*H(k,sd2),-.295-.572*H(k+4,sd2),.103,.26,k%3?'#6a9048':'#b7b957');
      }
    }
  }
  function ground(m,id,o,F){
    spoor(m,id,o,F);
    trail(m,id,o,F);grove(m,id,o,F);geology(m,id,o,F);shore(m,id,o,F);
    if(F.court)starGarden(m,o,F);
    if(id==='meadow')wildMeadow(m,o,F);
    if(id==='forest')forestFloor(m,o,F);
    if(id==='jungle')jungleEdge(m,F);
    if(id==='savanna')windplain(m,F);
    if(id==='mountain')alpineSlope(m,o,F);
    if(id==='cave'||id==='undergrove')seams(m,id,o,F);
    if(id==='snow'||id==='antarctic'||id==='desert')windRipples(m,id,F);
    if(id==='jungle')rainforestFalls(m,F);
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
  // 线椒从一根麻绳分出。果实有鼓起的肩、弯曲的尖和五裂的绿色萼片。
  function pepperBraid(m,p,sd){
    const low=add(p,-.039,.057,-1.619);
    beam(m,p,low,.014,honey,M.cloth,.011,5);
    for(let j=0;j<11;j++){
      const t=j/10,a=2.399*j+sd,seed=sd*19+j,origin=mid(p,low,t);
      const top=xyz(origin,a,.162,-.141),h=.617+.392*H(j,sd),r=.068+.036*H(sd,j);
      const bulge=xyz(top,a,.057,-h*.287),point=xyz(top,a,.119,-h*.953,.068);
      const tail=xyz(point,a,-.027,-.031,.126);
      const tint=H(seed,1)>.79?'#e99029':H(seed,27)>.39?'#b43c26':'#d95428';
      beam(m,origin,top,.021,'#6f8043',M.leaf,.013,4);
      tube(m,[[...top,r*.572,tone(tint,.71)],[...bulge,r],[...mid(bulge,point,.431),r*.89],
        [...point,r*.42],[...tail,r*.105,'#f9893c']],tint,M.flat,7,.039,true);
      for(let i=0;i<5;i++){
        const b=TAU*i/5;
        m.tri(add(top,0,0,.024),xyz(top,b,r,-.081),xyz(top,b+.56,r*1.132,-.159),i%2?'#919748':'#75803b',M.leaf);
      }
    }
    for(let j=0;j<4;j++)blade(m,p,j*2.4,.228,-.136,.084,.143,j%2?'#709648':'#659458');
  }
  // 烟熏肠两端束在同一只铜钩上，弯管沿悬垂方向挠曲，在扎线处收窄。
  function cureLoop(m,p,sd){
    hoop(m,add(p,0,.028,-.108),.084,.018,brass,M.metal,'y',11);
    for(let i=0;i<2;i++){
      const q=add(p,i?.018:-.026,.033*i,-.184);
      const r=.083+.017*i,a=i?.36:-.293,path=[];
      const at=t=>{
        const x=(.133+.115*sin(t*Math.PI))*sin(2*Math.PI*t);
        const drop=(1.993+.641*i)*sin(t*Math.PI)**.936;
        return xyz(q,a,x,-drop,.031*cos(t*6.283));
      };
      for(let k=0;k<=26;k++){
        const t=k/26,f=min(1,min(t,1-t)*14+.168),color=i?'#a7422e':'#8c3825';
        path.push([...at(t),r*f*(.836+.168*H(sd,k)),tone(color,.884+.181*H(k,i+sd))]);
      }
      tube(m,path,'#9b4a33',M.flat,7,.033,true);
      for(const t of [.052,.939]){
        const a=at(t),b=at(t+.008);
        beam(m,a,b,r*1.07,ivory,M.cloth,r*1.07,9);
        beam(m,mid(a,b),add(q,0,0,.103),.012,ivory,M.cloth,.012,4);
      }
    }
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
    // 深烟色护墙板到桌面收口，铜钉固定的挂架上方保留暖色灰泥。
    for(let j=0;j<14;j++){
      const x=-3.232+j*.389;
      m.box(x,-2.779,.116,x+.374,-2.641,3.619,j%3?'#7b442a':'#884f30',M.plank);
      m.disc(x+.182,-2.637,3.241,.024,'v',brass,M.metal,8);
    }
    m.box(-3.291,-2.793,3.527,2.256,-2.597,3.821,'#673923',M.plank);
    for(const x of [-1.901,1.299]){
      const c=add([x,-1.641,0],0,0,3.061);
      beam(m,add(c,0,0,-1.26),add(c,-Math.sign(x)*.497,0,.178),.061,'#70412c');
      m.disc(x,-1.548,2.879,.037,'v',brass,M.metal,9);
    }
    textile(m,-.17,.73,1.14,1.56,'#406254','#dda65e');
    // 盐钵、圆木砧板和切过的熏品。
    const board=[-.42,-1.94,3.52];
    turn(m,board,[[.49,0],[.51,.126],[.48,.183]],honey,M.plank,17);
    hoop(m,add(board,0,0,.194),.43,.014,oak,M.flat,'z');
    const ends=[-.273,-.158,-.028,.112,.251];
    // 切面散开的香肠片沿木砧铺开，肠衣、切口和浅色脂粒分别落在圆截面上。
    for(let i=0;i<ends.length;i++){
      const p=add(board,ends[i],.026+.069*sin(i*2.457),.199),r=.129+.014*sin(i*.943);
      const top=.052+.267*(1-i/6),q=add(p,.018,.021,top);
      turn(m,p,[[r*.95,0],[r,.041],[r,top-.014],[r*.94,top,'#cd6b47']],i%2?'#923423':'#ac472c',M.flat,12);
      for(let j=0;j<4;j++){
        const a=j*2.399+i,Q=xyz(q,a,.053+.018*H(i,j),.011);
        m.tri(xyz(Q,a,-.017),xyz(Q,a,.017,0,.011),xyz(Q,a,.013,0,-.014),j%2?'#dda882':'#ead6a7',M.flat);
      }
    }
    for(let i=0;i<4;i++){
      const a=i*2.399,p=add(board,-.064,.248,.196);
      blade(m,p,a,.112+.079*H(i,3),.056,.039,.085,i%2?'#619047':'#98ac55');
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
      if(j===2)pepperBraid(m,p,82);
      else if(j===4)cureLoop(m,p,319);
      else if(j===1){
        const s=.74+.28*H(j,6);
        // 棉线交叉勒住成捆的熏品，束头和每一匝固定在同一断面。
        turn(m,p,[[.084,-2.48*s],[.21,-2.27*s],[.274,-1.91*s],[.269,-.86*s],[.184,-.43*s],
          [.06,-.27*s],[.102,-.19*s],[.113,0]],'#954127',M.flat,12);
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
    // 陶盖旁放一捆阴干的香枝，叶梗由麻绳扎在一起。
    const lid=[-2.46,.53,2.806];
    hoop(m,add(lid,0,0,.013),.39,.029,bronze,M.metal,'z',19);
    for(let i=0;i<7;i++){
      const a=2.399*i,q=xyz(lid,a,.089,.083),tip=add(q,.096*sin(i),.348,.314+.294*H(i,72));
      const end=add(q,.034*cos(i),-.249,.013);
      beam(m,end,tip,.015,honey,M.plank,.008,4);
      for(let k=0;k<3;k++){
        const pt=mid(end,tip,.576+.133*k);
        blade(m,pt,a+k*2.4,.084,.143,.047,.059,k%2?'#92a457':'#698341');
      }
    }
    beam(m,add(lid,0,-.117,.171),add(lid,0,-.076,.193),.112,ivory,M.cloth,.117,9);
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
    // 挡雨竹帘上的分层藤篮晾放香料，几种瓮口釉色对应不同成熟阶段。
    for(const side of [-1,1]){
      const knot=[side*1.94,-2.528,7.19],root=add(knot,0,.106,-1.096);
      const tone1=side>0?'#9b5138':'#bf8836';
      const body=[...root];
      turn(m,body,[[.123,-.153],[.239,-.029],[.327,.466],[.296,.561],[.261,.541],[.194,.118]],tone1,M.plank,12);
      for(let j=0;j<4;j++)hoop(m,add(body,0,0,.081+j*.146),.27+j*.019,.022,honey,M.cloth,'z',12);
      for(const sg of [-1,1]){
        const q=add(root,.29*sg,0,.51);
        beam(m,q,knot,.016,ivory,M.cloth,.016,4);
      }
      for(let i=0;i<8;i++){
        const a=i*2.398+side,q=xyz(body,a,.141,.414);
        blade(m,q,a,.13,.404+.351*H(i,side),.067,.167,i%3?'#506f35':'#b94628',M.flat);
      }
      for(let j=0;j<3;j++){
        const z=.16,s=1.36+H(j,side)*.38,r=.385*s,h=1.954*s,q=[side*2.498,1.616*j-1.73,z];
        for(const l of [.678,.719])turn(m,q,[[r*.961,h*l],[r*.962,h*l+.036]],j%2?ivory:honey,M.flat,12,false);
        for(let i=0;i<12;i++){
          const a=i*TAU/12,b=a+TAU/12;
          const A=xyz(q,a,r*.966,h*.648),B=xyz(q,b,r*.966,h*.648),C=xyz(q,(a+b)*.5,r*.997,h*.539);
          m.tri(A,B,C,i%2?ivory:tone1,M.flat);
        }
      }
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
      // 陶槽里立的量水尺从槽底固定在内壁。右岸为白陶浮标，左岸为竹制刻度尺。
      const a=-.674;
      const at=(r,h,b=0)=>point(a+b,r,h);
      if(side<0){
        const p=at(2.741,1.687),top=at(2.741,4.583);
        beam(m,p,top,.062,honey,M.plank,.057,9);
        beam(m,at(2.176,2.229),at(2.741,2.119),.043,bronze,M.metal);
        turn(m,top,[[.057,-.091],[.084,0],[.062,.124],[.037,.183]],copper,M.metal,9);
        for(let i=0;i<11;i++){
          const q=at(2.741,2.03+.212*i);
          turn(m,q,[[.064,0],[.064,i%5?.033:.086]],i%5?walnut:teal,M.plank,9,false);
        }
      }else{
        const p=at(2.987,1.923);
        turn(m,p,[[.101,-.134],[.136,.031],[.116,.19,ivory],[.081,.24,teal],[.037,.314]],ivory,M.flat,11);
        turn(m,p,[[.041,.314],[.041,.813],[.069,.842]],copper,M.metal,8);
        for(let j=0;j<3;j++){
          const q=add(p,0,0,.019+.019*j);
          hoop(m,q,.183+.123*j,.009,j%2?'#b1ebe1':'#78cbc2',M.flat,'z',21,.674+j,4.927+j);
        }
        const latch=at(2.132,2.267);
        arc(m,latch,add(latch,.247,0,-.435),add(p,0,0,.039),.012,.013,'#c3a05a',M.cloth,4,11);
      }
      // 槽口抹平的边沿与潮湿黏土间有一排手绘陶片，凹凸各自落在同一层弧面。
      for(let j=0;j<26;j++){
        const u=-.834+j*.066,v=u+.051;
        const face=(a,h)=>point(a,1.923,h);
        const shade=j%4===0?'#f0cb74':j%2?'#448281':'#236768';
        const L=face(u,1.782),R=face(v,1.782),Q=mid(face(u,1.572),face(v,1.572));
        m.quad(L,R,face(v,1.976),face(u,1.976),shade,M.flat);
        m.tri(L,Q,R,j%2?'#f2cc81':'#bc7844',M.flat);
        m.tri(L,face(u,1.572),Q,shade,M.flat);m.tri(Q,face(v,1.572),R,shade,M.flat);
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
    // 绳索从左向右盘满半个绞盘，末端与桶的提手共线。
    const coil=[];
    for(let j=0;j<=108;j++){
      const a=j*TAU/12;
      coil.push([-.631+j*.631/108,-2.76+.218*cos(a),6.35+K*.218*sin(a),.034,j%3?honey:'#da995b']);
    }
    tube(m,coil,honey,M.cloth,5,.064,true);
    for(const x of [-.68,.095]){
      beam(m,[x,-2.76,6.35],[x+.044,-2.76,6.35],.296,bronze,M.metal,.296,14);
      hoop(m,[x+.05,-2.76,6.35],.241,.014,brass,M.metal,'x',14);
    }
    for(let i=0;i<7;i++){
      const x=.293+i*.079;
      beam(m,[x,-2.76,6.35],[x+.056,-2.76,6.35],.213,i%2?teal:ivory,M.cloth,.213,12);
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
    // 漂在汲水桶里的葫芦瓢。手柄斜搭桶沿，瓢口的浅色边缘高于水线。
    const dip=[-.181,-2.47,1.483];
    saucer(m,dip,.206,.316,'#b96931',honey,M.plank);
    beam(m,add(dip,.123,0,.186),add(dip,.799,-.079,.618),.041,honey,M.plank,.056,8);
    for(let i=0;i<4;i++){
      const hand=add(dip,.533+i*.041,-.049,.445+i*.027);
      beam(m,hand,add(hand,.028,0,.016),.051,i%2?teal:ivory,M.cloth,.052,6);
    }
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
    // 孵化桶里的教学样本。背、侧线和银白腹部连续过渡，小尾鳍略偏向水面环纹的一侧。
    const at=(d,y,h=0)=>xyz(p,a,d*s,h*s,y*s);
    const tint=mix(shade,'#b5dfcf',.641),gold=mix(shade,brass,.623);
    const profile=[[-.276,.017,.037],[-.186,.063,.069],[-.057,.084,.079],[.087,.054,.07],[.192,.019,.048]];
    let previous;
    for(const [x,t,h] of profile){
      const ring=[];
      for(let j=0;j<7;j++){
        const b=TAU*j/7,u=cos(b),v=sin(b);
        const sideColor=mix(tint,shade,.472+.471*v);
        const sideNormal=norm(-sin(a)*u,cos(a)*u,v);
        ring.push({p:at(x,t*u+.032*sin(x*12)*x,h+t*1.421*v),n:sideNormal,c:sideColor});
      }
      if(previous)strip(m,previous,ring,M.flat);
      previous=ring;
    }
    const tail=at(.187,0,.062),peak=at(-.037,0,.161);
    for(const sg of [-1,1]){
      const edge=at(.293,.107*sg,.092);
      m.tri(tail,edge,at(.254,0,.117),gold,M.flat);
      m.tri(at(-.064,.068*sg,.051),at(.048,.121*sg,.047),at(.071,.038*sg,.054),gold,M.flat);
      const q=at(-.193,.052*sg,.128);
      m.ball(...q,.016*s,.033*s,iron,M.flat,3,5);
    }
    m.tri(peak,at(.094,0,.238),at(.137,0,.116),tone(shade,.761),M.flat);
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
    const xx=pier.x-at.u,yy=pier.y-at.v,z=max(floor(xx,yy+6)+.225,2.13-o.z0);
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
    // 窄蓝边麻巾垫在木勺和盐盘下，越过桌边后带着湿布的重量垂落。
    const wrap=(t,z,c)=>{
      const base=.134+.941*t,fold=.062*cos(7*t+.291)+.023*sin(17*t);
      return [base,-2.149+fold*c,3.493-z*c];
    };
    const N=29;
    for(let i=0;i<N;i++){
      const u=i*2/N-1,v=(i+1)*2/N-1;
      const c=i===1||i===N-2?blue:i===3||i===N-4?sun:i%2?'#e8d6af':'#eadab2';
      const depth=t=>1.033+.119*sin(t*3.17)+.069*cos(t*7.918+.231);
      const A=wrap(u,0,0),B=wrap(v,0,0),C=wrap(v,depth(v),1),D=wrap(u,depth(u),1);
      m.quad(add(A,0,-.861,0),add(B,0,-.861,0),B,A,c,M.cloth);
      const at=(t,q)=>wrap(t,depth(t),q);
      m.quad(A,B,at(v,.152),at(u,.152),c,M.cloth);
      m.quad(at(u,.152),at(v,.152),at(v,.811),at(u,.811),c,M.cloth);
      m.quad(at(u,.811),at(v,.811),at(v,.872),at(u,.872),blue,M.cloth);
      m.quad(at(u,.872),at(v,.872),C,D,c,M.cloth);
      beam(m,mid(C,D),add(mid(C,D),.023*cos(i),-.013,.131*H(i,15)-.249),.011,c,M.cloth,.018,4);
    }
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
    // 台下正在沥卤的麻袋。上口扎束，盐粒的棱角在湿麻下撑出不齐的鼓包。
    for(const side of [-1,1]){
      const q=[side*1.528,-2.422,.082],r=side<0?.435:.397;
      const sack=side<0?'#c9af7c':'#dbcb9d';
      turn(m,q,[[r*.81,0],[r,.39],[r*.884,1.02],[r*.677,1.179],[r*.307,1.421],
        [r*.241,1.482,honey],[r*.389,1.683,sack,.061,0]],sack,M.cloth,12);
      turn(m,q,[[r*.981,.54],[r*.972,.628],[r*.951,.701]],blue,M.cloth,12,false);
      turn(m,q,[[r*.362,1.399],[r*.363,1.497]],walnut,M.cloth,9,false);
      const cord=add(q,0,.126,1.457);
      arc(m,cord,add(cord,.259,.077,.29),add(cord,.211,.066,-.35),.014,.013,honey,M.cloth,4,6);
      for(let i=0;i<2;i++){
        const x=side*(3.233+.799*i),y=-.857;
        const p=[x,y,.362];
        for(let j=0;j<13;j++){
          const point=xyz(p,j*2.399,.058+j*.029,.034);
          const s=.032+.097*H(i+side*3,j);
          turn(m,point,[[s,-.011],[s*.761,.176],[s*.415,.239]],j%2?'#d0e3eb':'#f9f9ea',M.flat,4);
        }
      }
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
    // 两柄木桨横放在舱内的座梁上，桨面有实心厚度、中脊和刷漆的桨尖。
    for(const side of [-1,1]){
      const handle=[-1.317,-2.531+side*.226,3.029],end=[3.499,-2.59+side*.372,3.779];
      const at=(t,w=0,z=0)=>add(mid(handle,end,t),0,w,z);
      beam(m,handle,at(.753),.047,oak,M.plank,.061,10);
      beam(m,at(-.031),at(.016),.074,honey,M.plank,.071,9);
      for(let j=0;j<7;j++)beam(m,at(.068+j*.017),at(.081+j*.017),.055,j%2?ivory:orange,M.cloth,.055,7);
      const profile=[[.698,.047],[.758,.164],[.881,.197],[.956,.194],[1,.147]];
      const body=side<0?'#357482':'#bf6339';
      for(let j=1;j<profile.length;j++){
        const [a,l]=profile[j-1],[b,r]=profile[j],tint=j===3?ivory:body;
        for(const sg of [-1,1]){
          const A=at(a,l*sg),B=at(b,r*sg);
          m.quad(A,B,at(b,0,.069),at(a,0,.084),tint,M.plank);
          m.quad(A,B,add(B,0,0,-.051),add(A,0,0,-.051),walnut,M.plank);
          m.quad(at(a,0,-.08),at(b,0,-.08),add(B,0,0,-.051),add(A,0,0,-.051),tint,M.plank);
        }
      }
      beam(m,at(.689,0,.046),at(.929,0,.063),.031,honey,M.plank,.017,6);
      const dock=hull(side<0?-.573:.571,.99,1);
      for(let j=0;j<3;j++){
        const P=add(dock,.13*j,.041,0),L=add(P,.09,.103,-1.101);
        beam(m,P,L,.025,ivory,M.cloth,.026,5);
        if(j===1)turn(m,L,[[.084,-.227],[.146,.113],[.134,.664],[.087,.841]],side<0?orange:wave,M.cloth,9);
      }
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
    for(let j=0;j<13;j++){
      const a=-2.294+4.588*j/12;
      const mark=r=>add(dial,r*sin(a),.019,r*K*cos(a));
      beam(m,mark(j%3?.156:.122),mark(.178),.0057,j%3?iron:red,M.metal,.007,4);
    }
    m.disc(...add(dial,0,.039,0),.027,'v',bronze,M.metal,9);
    // 按克重递减的砝码放回秤旁的木托，顶端收窄便于抓握。
    const pan=[2.19,-2.079,3.341];
    m.box(1.947,-2.376,3.341,2.428,-1.76,3.447,walnut,M.plank);
    for(let j=0;j<3;j++){
      const s=.123-j*.013,q=add(pan,j%2?.088:-.067,-.159+j*.163,.106);
      turn(m,q,[[s,0],[s,.17],[s*.48,.221],[s*.429,.339],[s*.778,.367],[s*.723,.411]],brass,M.metal,8);
    }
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
  // 气压自记仪。左侧纸鼓带有时间刻线，右边的金属膜盒通过杠杆推动贴在纸面上的记录笔。
  function pressureRecorder(m,x,ink,steel,cream,orange){
    const brass='#d29952',paper='#f7e6bb',trace='#ab463b',back=-1.974;
    const leg=(X,Y,Z,R,C)=>turn(m,[X,Y,0],[[R*1.33,.156],[R*1.39,.31],[R,.404],[R,Z]],C,M.metal,9);
    for(const u of [-.412,.253])for(const v of [-.331,.331]){
      leg(x+u,back+v,3.093,.074,steel);
      beam(m,[x+u,back+v,1.711],[x+.083*Math.sign(u),back+v,3.05],.038,steel,M.metal);
    }
    const slab=(z,h,w,d,c)=>m.box(x-w,back-d,z,x+w,back+d,z+h,c,M.metal);
    slab(.514,.141,.517,.437,ink);
    slab(3.058,.303,.598,.493,ink);
    slab(3.343,.094,.617,.521,brass);
    slab(3.424,.171,.597,.489,steel);
    slab(3.593,.062,.553,.461,cream);
    for(const v of [-.286,.292]){
      // 备用记录纸卷收纳在横撑之间，纸芯留出空隙。
      const p=[x,back+v,1.173];
      beam(m,add(p,-.29,0,0),add(p,.27,0,0),.207,paper,M.flat,.207,16);
      for(const sg of [-1,1]){
        const q=add(p,sg<0?-.295:.279,0,0);
        hoop(m,q,.135,.017,'#c08054',M.flat,'x',16);
      }
      for(const t of [-.157,.131])beam(m,add(p,t,0,0),add(p,t+.047,0,0),.216,orange,M.cloth,.216,15);
    }
    const hub=[x-.193,back,3.651],r=.313;
    turn(m,hub,[[.359,.013],[.373,.176],[.327,.286,steel],[.328,.401,brass],
      [.305,.482],[.309,2.644],[.352,2.681],[.376,2.792,brass],[.322,2.916],
      [.218,2.94],[.109,3.071],[.119,3.142,brass],[.097,3.21]],ink,M.metal,21);
    turn(m,hub,[[r,.437],[r,2.653]],paper,M.flat,32,false);
    for(let i=0;i<=7;i++){
      const z=.581+.266*i;
      turn(m,hub,[[r+.003,z],[r+.003,z+(i%3?.009:.021)]],i%3?'#aca695':'#7298a4',M.flat,32,false);
    }
    const chart=(u,z,f=0)=>xyz(hub,.076+u*(Math.PI-.152),r+f,z);
    for(let i=0;i<14;i++){
      const t=(i+.176)/14;
      beam(m,chart(t,.52,.004),chart(t,2.536,.004),.0023,'#a8a28e',M.flat,.0023,3);
    }
    const penU=.376,path=u=>chart(u,.991+.913*u+.274*sin(u*19)+.071*cos(u*61),.009);
    for(let j=0;j<29;j++){
      const a=lerp(.987,penU,j/29),b=lerp(.987,penU,(j+1)/29);
      beam(m,path(a),path(b),.0091,trace,M.flat,.0091,4);
    }
    const sensor=[x+.314,back-.012,3.653];
    turn(m,sensor,[[.214,0],[.211,.138],[.167,.256],[.139,1.464],[.059,1.507],
      [.056,2.053],[.133,2.112,brass],[.14,2.204,brass]],ink,M.metal,12);
    for(let i=0;i<6;i++){
      const z=.291+i*.187;
      turn(m,sensor,[[.136,z],[.199,z+.06],[.197,z+.124],[.14,z+.171]],i%2?brass:'#c89555',M.metal,14);
    }
    const nib=path(penU),hinge=add(sensor,0,.284,1.918),pivot=add(sensor,0,-.035,1.977);
    beam(m,pivot,hinge,.063,steel,M.metal);
    beam(m,hinge,add(nib,.013,.031,.059),.026,ink,M.metal);
    m.disc(...add(hinge,0,.027,0),.047,'v',brass,M.metal,10);
    beam(m,add(nib,.019,.047,.114),nib,.029,trace,M.metal,.009,6);
    // 机架沿墙的橙色管路接在调节器背面，留出正面观察和换纸的位置。
    const pipe=[2.59,-2.57,5.94];
    tube(m,[[...pivot,.036],[x+.371,-2.332,5.677,.049],[x+.301,-2.531,6.221,.047],[...pipe,.041]],orange,M.metal,6);
    for(const u of [-.432,.451]){
      const p=[x+u,back+.501,3.206];
      m.disc(...p,.058,'v',brass,M.metal,8);
      beam(m,add(p,-.029,.011,0),add(p,.029,.011,0),.011,ink,M.flat,.011,4);
    }
    beam(m,[x-.281,back+.508,3.216],[x+.276,back+.508,3.216],.037,orange,M.metal);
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
      if(sg>0)pressureRecorder(m,2.563,midnight,steel,white,orange);
      else{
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
      // 支架和密封套压在舱壁及顶板内侧，弯管沿一条连续截面引入。
      const entry=sg*2.61;
      const line=Array.from({length:11},(_,i)=>[sg*(2.59+.53*sin(i*.3142)),-2.31-.26*cos(i*.3142),5.94+i*.516,.068]);
      line.unshift([entry,-2.928,5.69,.068],[entry,-2.721,5.723,.068]);
      line.push([entry,-2.086,11.277,.068],[entry,-2.086,11.548,.068]);
      tube(m,line,orange,M.metal,9);
      turn(m,[entry,-2.086,11.087],[[.094,0],[.118,.111],[.118,.195,midnight],[.199,.263,midnight],
        [.206,.314,steel],[.206,.438]],steel,M.metal,14);
      for(let i=0;i<4;i++){
        const a=i*Math.PI/2;
        turn(m,[entry+.163*cos(a),-2.086+.163*sin(a),11.301],[[.018,0],[.026,.027],[.026,.094]],white,M.metal,6);
      }
      for(const i of [4,8,11]){
        const pivot=line[i],beamStart=mid(pivot,line[i-1],.204),beamEnd=mid(pivot,line[i+1],.201);
        beam(m,beamStart,beamEnd,.087,midnight,M.metal,.087,9);
        beam(m,pivot,[pivot[0],-2.919,pivot[2]],.033,steel,M.metal,.033,7);
      }
    }
    for(const x of [-.99,.99])beam(m,[x,-2.91,7.09],[x,-2.67,7.09],.082,midnight,M.metal);
    polarTable(m,true,pk);
    hungLamp(m,'antarctic',11.55,steel,'#bbfaff');
  }
  // 浑仪共用一根横轴。表盘、行星和内外环绕轴心定位，两圈各自保留时间、年相的弧度偏移。
  function armillary(m,p,s,clock=0,annual=0){
    const stoneColor='#dfbc88',azure='#275777',gilt='#edbd67',ink='#1f384e';
    const q=(x,y,z)=>add(p,x*s,y*s,z*s);
    const center=q(0,0,5.87),axis=1.936;
    const base=(profile,c,mat)=>turn(m,p,profile.map(([r,h,tint])=>[r*s,h*s,tint]),c,mat,24);
    base([[.98,-.31],[1,.16],[.924,.27],[.761,.39],[.792,.525],[.792,.632],[.571,.804],
      [.482,1.571],[.498,1.823],[.637,2.022],[.769,2.119],[.77,2.227]],stoneColor,M.stone);
    base([[.796,.519],[.808,.562,gilt],[.814,.622],[.794,.649]],bronze,M.metal);
    base([[.481,1.493],[.522,1.544,gilt],[.535,1.656],[.542,1.769],[.494,1.841]],bronze,M.metal);
    base([[.778,2.096],[.803,2.168,gilt],[.8,2.227,brass],[.723,2.289],[.684,2.302,azure],
      [.449,2.319,ink],[.157,2.344,gilt]],bronze,M.metal);
    // 青铜托臂从基座向两侧弯出，在两个轴颈分担球仪的重量。铜轴穿过三环的交点。
    const at=(r,y=0,z=0)=>xyz(center,axis,r*s,z*s*K,y*s);
    beam(m,at(-1.908),at(1.908),.039*s,gilt,M.metal,.039*s,10);
    for(const sg of [-1,1]){
      const arm=(r,z,width,c=bronze)=>[...xyz(p,axis,sg*r*s,z*s),width*s,c];
      tube(m,[arm(.371,.997,.176),arm(.678,1.31,.131),arm(1.17,1.849,.099,brass),
        arm(1.644,2.921,.065),arm(1.84,4.134,.087,teal),arm(1.89,5.87,.121,gilt)],bronze,M.metal,10,.074);
      tube(m,[arm(.59,2.173,.054),arm(1.023,2.189,.061),arm(1.447,2.627,.043,gilt),
        arm(1.701,3.394,.064)],copper,M.metal,8);
      for(const [x,r] of [[1.815,.162],[1.4,.086],[.952,.077],[.508,.094]]){
        const u=(x-.069)*sg,v=(x+.091)*sg;
        beam(m,at(u),at(v),r*s,brass,M.metal,r*s,12);
      }
      m.ball(...at(1.92*sg),.123*s,.123*s*K,teal,M.metal,7,11);
    }
    // 同一截面沿整圈连续扫过。弧面和倒角共用顶点，避免分段线杆的缝隙与锯口。
    function orbit(radius,tilt,w,edge,body,phase,ticks,n){
      const C=cos(tilt),S=sin(tilt),u=cos(axis),v=sin(axis);
      const point=(a,r=0,h=0)=>{
        const x=cos(a)*(radius+r),y=sin(a)*(radius+r);
        return at(x,y*C-h*S,y*S+h*C);
      };
      const rim=(a,R,H)=>{
        const x=cos(a)*R,y=sin(a)*R*C-H*S;
        return norm(x*u-y*v,x*v+y*u,sin(a)*R*S+H*C);
      };
      const profile=[[-1,-.396,edge],[-.77,-.66,gilt],[.761,-.66,edge],[1,-.396,body],
        [1,.396,body],[.761,.66,edge],[-.77,.66,gilt],[-1,.396,edge]];
      let prev;
      for(let i=0;i<=n;i++){
        const a=TAU*i/n;
        const ring=profile.map(([r,h,c])=>({p:point(a,r*w,h*w),c:rgb(c),n:rim(a,r,h*1.89)}));
        if(i)strip(m,prev,ring,M.metal);
        prev=ring;
      }
      for(let i=0;i<ticks;i++){
        const a=TAU*i/ticks+phase,b=i%3===0?.022:.009,h=w*(i%3===0?.396:.247);
        const edge=(d,z)=>point(a+d,w+.002,z);
        m.quad(edge(-b,0),edge(0,h),edge(b,0),edge(0,-h),i%3===0?ivory:gilt,M.metal);
      }
      return point;
    }
    const outer=orbit(1.81,.117,.079,brass,ink,0,72,72);
    const year=orbit(1.40,1.233,.049,gilt,copper,annual,24,56);
    const day=orbit(.952,-.734,.055,brass,teal,clock,24,48);
    for(let i=0;i<12;i++){
      const a=(i+.5)*TAU/12;
      const mark=outer(a,-.089);
      m.ball(...mark,.046*s,.046*s*K,i%3===0?ivory:teal,M.metal,4,7);
    }
    for(const [pt,t,r,c] of [[year,2.14+annual,.163,'#ffcd6d'],[day,4.272+clock,.128,'#c6e8ef']]){
      const P=pt(t);
      m.ball(...P,r*s,r*s*K,c,M.pcrys,9,16);
      for(let i=0;i<24;i++){
        const a=TAU*i/24;
        const eye=(b,d)=>pt(t,r*1.076*cos(b)*d,r*1.076*sin(b)*d);
        m.quad(eye(a,.89),eye(a,1.09),eye(a+TAU/24,1.09),eye(a+TAU/24,.89),gilt,M.metal);
      }
    }
    // 珐琅天球的纬线、极冠和两带星点。细工集中在观测高度，远处仍能看清日月位置。
    const meridian=[-1.57,-1.31,-1.133,-1.099,-.773,-.652,-.617,-.343,-.038,.038,.343,.617,.652,.773,1.099,1.133,1.31,1.57];
    const colors=[brass,gilt,gilt,azure,ink,brass,azure,azure,brass,gilt,azure,azure,brass,ink,azure,gilt,gilt,brass];
    turn(m,center,meridian.map((a,i)=>[.493*s*cos(a),.493*s*K*sin(a),colors[i]]),azure,M.metal,32,false);
    for(let i=0;i<24;i++){
      const a=i*2.4+clock,lat=(i%2?1:-1)*(.243+.208*H(i,391)),r=i%5?.053:.104;
      const local=(x,y)=>xyz(center,a+x,.496*s*cos(lat+y),.496*s*K*sin(lat+y));
      for(let j=0;j<4;j++){
        const d=j*TAU/4;
        m.tri(local(r*cos(d),r*sin(d)),local(.238*r*cos(d-.78),.238*r*sin(d-.78)),
          local(.238*r*cos(d+.78),.238*r*sin(d+.78)),ivory,M.pcrys);
      }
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
  function brainCoral(m,p,sd,s,col,tip){
    // 蜿蜒沟槽随着珊瑚头的曲面扭动，凸缘在同一张网格内收口，不用悬空的经纬线。
    const n=s<.4?8:13,k=s<.4?9:14;
    const at=(i,j)=>{
      const u=(i%n)/n,v=j/k,low=.931*sin(v*9.4+sd+u*TAU*3),high=.271*cos(24*v+u*TAU*2);
      const a=u*TAU+.179*sin(8*v+sd)+.084*low+.116*high;
      const phi=(.59*v-.091)*Math.PI;
      const ripple=.031*cos(a*3+v*5+sd),r=.588+ripple;
      const N=norm(cos(a)*cos(phi),sin(a)*cos(phi),sin(phi)*1.447);
      return (ridge,swatch)=>{
        const d=(r+ridge)*s*cos(phi),z=s*(.248+(r+ridge)*1.952*sin(phi));
        return {p:xyz(p,a,d,z),n:N,c:swatch};
      };
    };
    let last;
    for(let j=0;j<=k;j++){
      const band=[];
      for(let i=0;i<n;i++){
        const v=j/k,l=at(i,j),r=at(i+.46+.13*sin(i+j*1.41),j);
        const hue=tone(col,.812+v*.223+.088*sin(i+v*3.11));
        band.push(l(-.048,tone(hue,.711)),r(.043*H(i+sd,j)+.047,mix(hue,tip,.611)));
      }
      if(last)strip(m,last,band,M.flat);
      last=band;
    }
    const peak=add(p,0,0,s*1.349);
    for(let i=0;i<last.length;i++)m.tri(last[i].p,last[(i+1)%last.length].p,peak,tip,M.flat);
  }
  // 海扇的细枝从主枝交替分叉，向水面汇合。根部较深，枝端有橙红或粉紫色的生长点。
  function seaFan(m,p,a,s,sd,col){
    const tip=mix(col,'#ffb876',.48),dark=tone(col,.672);
    const line=(u,t)=>xyz(p,a,s*(.152*t*t+.068*sin(u*8+t*5)*t),s*t*(1.886+.142*cos(7*u)),s*u);
    for(let i=0;i<5;i++){
      const u=(i-2)*.357,v=1-.519*u*u;
      const A=line(0,-.058),B=line(u*.39,v*.483),C=line(u*.787,v*.715),D=line(u,v);
      tube(m,[[...A,.043*s],[...B,.032*s],[...C,.021*s],[...D,.007*s,tip]],col,M.flat,4);
      for(let j=0;j<7;j++){
        const t=.37+.523*j/7,b=(j%2?-.092:.171)+.062*H(sd+i,j),end=t+.217;
        const Q=line(u*t+b*.586,end-.112),R=line(u*t+b,end);
        const start=t<.483?mid(A,B,t/.483):t<.715?mid(B,C,(t-.483)/.232):mid(C,D,(t-.715)/.285);
        const edge=xyz(Q,a,.003,-.023*s,.023*s);
        m.tri(start,Q,edge,j%2?dark:col,M.flat);
        m.tri(Q,R,edge,tip,M.flat);
      }
    }
  }
  // 管海绵有狭窄弯曲的根和不等高的排水口。内壁和外壁由同一圈翻折而成。
  function sponge(m,p,s,sd,col,tip){
    const n=s<.354?7:10,petites=s<.387,clusters=petites?3:4+Math.floor(2*H(sd,27));
    const base=tone(mix(col,'#414151',.321),.633);
    for(let i=0;i<clusters;i++){
      const a=i*2.387+sd,b=a+(H(i,sd)-.5)*1.17,rise=.68+.786*H(sd+4,i),h=s*rise;
      const rad=s*(.108+.083*H(sd+8,i)),offset=s*(.067+.067*i),lean=.579+H(i,sd+6)*.839;
      const tint=tone(col,.76+.351*H(i,sd+37)),rim=mix(tip,'#ffc87f',.141);
      const start=xyz(p,a,offset,-.147*s);
      const at=t=>xyz(start,a,lean*s*(.22*t*t+.044*sin(3.741*t)),h*t,s*.039*sin(t*3.976+i));
      // 裸露岩壁上，排水管不能仅靠各自的底边插进沙里。它们共享一片贴壁的基部。
      tube(m,[[...p,.087*s],[...at(0),rad*.621]],base,M.flat,5);
      // 临近口缘略向内卷，内壁深处接近海床的底色。
      const profile=petites?[[0,.61,base],[.49,.87,tint],[.91,1.034,col],[1,.795,rim],[.76,.609,base]]:
        [[0,.56,base],[.251,.681,tint],[.593,.916,col],[.821,.972,mix(col,tip,.277)],
          [.935,1.047,col],[1,.943,rim],[.982,.747,tip],[.849,.679,tone(tint,.663)],[.571,.528,base]];
      let band;
      for(let j=0;j<profile.length;j++){
        const [t,r,hue]=profile[j],row=[],center=at(t),inward=j>=profile.length-(petites?1:3);
        for(let k=0;k<n;k++){
          const angle=b+k*TAU/n,side=angle-a;
          const d=r*rad*(.917+.127*H(sd*17+i,k)+.088*sin(angle*4+2.317*t));
          const ripples=.079*sin(side*3+i)+.041*cos(side*5+sd)+.113*cos(side+.79);
          const q=xyz(center,angle,d,K*rad*t*(ripples-.567*lean*cos(side)));
          const f=inward?-1:1,normal=norm(cos(angle)*f,sin(angle)*f,.43*lean*cos(side)*f+(t>.912?.579:-.19));
          row.push({p:q,n:normal,c:tone(hue,.892+.213*H(i*7+k,sd))});
        }
        if(band)strip(m,band,row,M.flat);
        band=row;
      }
      const foot=at(.319);
      for(let j=0;j<n;j++)m.tri(foot,band[j].p,band[(j+1)%n].p,base,M.flat);
    }
  }
  // 岩缝里的海葵向光照展开。口盘伏在岩壁，触手先向外，再弯向同一股水流。
  function anemone(m,p,az,s,seed,hue){
    const n=11,twist=TAU*H(seed,78),pale=mix(hue,'#fff4ac',.776),stem=tone(hue,.763);
    const base=xyz(p,az,.169*s,.093*s);
    turn(m,base,[[.151*s,-.264*s],[.231*s,.135*s],[.187*s,.244*s,mix(hue,pale,.322)]],stem,M.flat,8);
    for(let i=0;i<n;i++){
      const a=twist+TAU*i/n,b=a+.393*sin(seed*.861+i*2.19);
      const r=s*(.102+.137*H(i,seed+2)),h=s*(.467+.477*H(seed*3,i));
      const root=xyz(base,a,r*.741,.131*s),knuckle=xyz(root,a,r*.419,h*.484);
      const midrib=xyz(knuckle,b,r*.646,h*.387);
      const point=xyz(midrib,az+.648,r*.361,h*.139,r*.11);
      const tip=xyz(point,b,r*.301,h*.084);
      const tint=mix(hue,pale,.139+.521*H(i+1,seed));
      tube(m,[[...root,.056*s],[...knuckle,.063*s],[...midrib,.049*s,tint],
        [...point,.058*s,pale],[...tip,.023*s,pale]],hue,M.flat,5,0,true);
    }
  }
  function coral(m,p,sd,s){
    const w=m.sway;m.sway=.058;
    const col=['#db7566','#aa7aaa','#d5ad68','#6bbcae','#de956e'][sd%5],tip=mix(col,'#fff19a',.47);
    const kind=Math.floor(H(sd,81)*5);
    if(kind===0){
      brainCoral(m,p,sd,s,col,tip);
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
    }else if(kind===3)sponge(m,p,s,sd,col,tip);
    else seaFan(m,p,H(sd,79)*TAU,s,sd,H(sd,7)>.48?'#e35e50':'#ce7396');
    m.sway=w;
  }
  function ribbonGrass(m,p,h,sd,marine,cold=false){
    const w=m.sway,begin=m.w.length,kelp=marine&&H(sd,132)>.513;
    m.sway=.32;
    const warm=H(sd,131)>.53,stems=marine?6:cold?5:7;
    const base=cold?'#445648':marine?'#315c58':'#315940',tip=cold?'#92904e':marine?warm?'#8fc277':'#7dc6ab':warm?'#9cb856':'#a0c96a';
    for(let j=0;j<stems;j++){
      const a=j*2.4+sd,lean=.12+H(sd,j)*.397,hh=h*(.489+.5*H(sd,j+7))*(cold?.701:1);
      const breadth=.073+.062*H(sd,j+12),twist=sin(j+sd)*1.557;
      const stem=t=>{
        const v=sin(t*4.23+sd+j*.773)*(.023+.087*t)*t,d=(.054+lean*t*(.791+.228*t))*min(.873,hh*.497);
        const root=xyz(p,a,d,hh*t-.062,v);
        if(!marine)return root;
        // 根部固定，叶带顺水流弯曲。长叶上若有分生的小叶，叶柄也随同一节间运动。
        const current=t*t*min(1,hh*.719);
        return add(root,.136*current*sin(p[1]*.539),-.154*current,0);
      };
      let prev;
      const n=hh<1.192?6:9;
      for(let i=0;i<=n;i++){
        const t=i/n,b=a+twist*t,center=marine&&i===0?p:stem(t);
        const c=kelp?mix('#315456',warm?'#c4c774':'#6ba18b',t):mix(base,tip,t);
        const width=sin(.023+Math.PI*t)*breadth*.63+.029*(1-t)+.002;
        const N=norm(cos(b),sin(b),.28+.126*t);
        const A={p:xyz(center,b,0,0,-width),n:N,c:tone(c,.861)};
        const B={p:xyz(center,b,0,0,width),n:N,c:tone(c,1.181)};
        if(prev){tri(m,prev[0],prev[1],B,M.leaf);tri(m,prev[0],B,A,M.leaf);}
        if(kelp&&j%2&&i>1&&i<n-1&&i%2){
          const u=sd+2.351*i+.51*j,d=.106+.105*H(sd+j,i);
          blade(m,center,u,d,min(.293,hh*.216),.063,.061,tone(c,1.192));
        }
        if(!marine&&!cold&&warm&&j%2&&i>1&&i<n&&i%2){
          blade(m,center,a+.81*cos(i*1.58),.138+.052*t,.246,.079,.068,tone(c,1.051));
        }
        prev=[A,B];
      }
    }
    if(marine){
      const r=min(.118,h*.139);
      turn(m,p,[[r*.61,-r],[r,.074*r],[r*.68,r*.966]],base,M.leaf,5);
      flex(m,begin,p,max(.37,h/K),.427);
    }
    m.sway=w;
  }
  // 礁壁上附着的卷叶珊瑚。各层从同一个岩缝向外展开，亮边随叶缘起伏，下面是暗色骨片。
  function reefShelf(m,p,a,s,sd){
    const w=m.sway,tone0=['#e17d63','#ad73ad','#ddb251','#4eaa97','#9887cd'][sd%5];
    m.sway=.001;
    const lip=mix(tone0,'#ffefbe',.756),base=tone(tone0,.463),n=9;
    const count=H(sd,49)>.64?3:2;
    for(let j=0;j<count;j++){
      const seed=sd*5+j,az=a+.64*sin(sd+j*2.399);
      const r=(.791+.241*H(seed,1)-.161*j)*s,fall=.249+.246*H(seed,9);
      const hub={p,n:[0,0,1],c:base},shade=tone(tone0,.713+.137*j);
      let U,V,W;
      for(let i=0;i<=n;i++){
        const t=i/n,b=az+2.86*(t-.5),live=.159*sin(3.86*b+sd)+.103*(i%2);
        const d=r*(.597+.386*sin(t*Math.PI)+.138*H(seed,i));
        const h=d*(fall+.397*j+live),N=norm(-cos(b)*.273,-sin(b)*.273,1);
        const A={p:xyz(p,b,.764*d,.649*h),n:N,c:shade};
        const B={p:xyz(p,b,d,h),n:N,c:tone(lip,.779+.226*H(seed+7,i))};
        const C={p:add(B.p,0,0,-.103*s),n:norm(cos(b),sin(b),-.214),c:tone(tone0,.846)};
        if(U){
          tri(m,hub,U,A,M.flat);tri(m,U,V,B,M.flat);tri(m,U,B,A,M.flat);
          tri(m,V,B,C,M.flat);tri(m,V,C,W,M.flat);tri(m,hub,W,C,M.flat);
        }else tri(m,hub,B,C,M.flat);
        U=A;V=B;W=C;
      }
      tri(m,hub,V,W,M.flat);
    }
    m.sway=w;
  }
  // 生境水道旁的硬质礁坡随洄游线收窄，附生海扇和水草仍可穿行。
  function fringeReef(m,id,wl,radius,floor,center){
    const n=272,marine=id==='sea';
    const tints=marine?['#253c57','#3b657a','#528488','#76a39a','#a5b497']:
      ['#405459','#688374','#869f8b','#acae8c','#d4bc94'];
    const ref=[24,24,wl],seed=marine?437:591;
    // 火山珊瑚环的内坡有凹龛、礁台和藤壶附着带，浅海的沙坡更宽。近水道的剖面为鱼群留净空。
    function edge(i){
      i%=n;
      const a=i*TAU/n,r=radius(a),at=(inset,h=0)=>xyz(ref,a,r-inset,h);
      const q=at(.184),h=wl-floor(q[0],q[1]);
      const flux=.46*sin(a*6+1.321)+.31*cos(a*11-.347)+.19*sin(a*29-.61)+.29*sin(a*17-1);
      const tip=at(0),gap=hypot(tip[0]-center[0],tip[1]-center[1]);
      const reach=max(.397,min((marine?2.061:2.431)+1.117*flux+.364*H(i,seed),gap-5.91));
      // 礁顶随海流开合。一段露出，一段潜在水下，不让一条齐平的石沿围住水面。
      const tongue=.517*cos(a*3-.43)+.287*sin(a*8+1.63)+.196*cos(a*13-.66);
      const cap=max(-.69,flux*.83+.307*tongue-.369+.219*H(i,seed+1));
      const level=max(-.67,min(h-.19,cap));
      const foot=at(reach),low=min(floor(...foot)-wl-.25,-h-.46);
      const ramps=marine?[1,.769,.594,.433,.536,.414,.271,.159,.184,.128,.079]:
        [1,.787,.572,.496,.437,.454,.336,.305,.211,.126,.079];
      const heights=marine?[0,.138,.258,.376,.433,.523,.722,.843,.875,.958,1]:
        [0,.104,.21,.362,.554,.625,.757,.809,.883,.974,1];
      const points=ramps.map((stem,j)=>{
        const inset=max(.065,stem*reach+(H(i+seed,j)-.71)*.21);
        const t=lerp(low,level,heights[j]);
        const terrace=sin(heights[j]*Math.PI)*(.69*sin(a*11+1.12)+.47*sin(a*29-.28)+.19*(H(j,i)-.53));
        return at(inset,min(level,t+terrace));
      });
      // 浮岛的背面也是礁层。回望时，内坡的浪蚀口连续转到外壁的石唇、凹层和岩脚。
      const bearing=.75+.191*sin(a*19+.537)+.218*H(i,712);
      const jut=(.98+.35*tongue+.23*flux)*bearing,bed=floor(...tip)-wl;
      const top=h>.031?level-.043:bed-.093;
      const bottom=bed-13.44,notch=H(i,813);
      const rim=[at(-.094,top)],seam=at(.231);
      // 干崖没有水面补边。外层岩片伸到沙层下方，俯瞰与航图都不透缝。
      seam[2]=min(floor(...seam),bed+wl)-.103;
      points.push(rim[0]);
      for(const [k,bias,stage] of [[.052,.63,1],[.084,.82,2],[.148,.76,3],[.198,1,4],
        [.336,1.17,5],[.452,.67,6],[.501,.893,7],[.708,.41,8],[.84,-.29,9],[1,-.62,10]]){
        const shoulder=.11*notch+.24*H(i+seed,stage);
        rim.push(at(-(bias+shoulder-.253)*jut+r*.139*k*k,
          lerp(top,bottom,k)+.418*sin(k*10.58+a*9)*sin(k*Math.PI)+.13*H(seed+i,stage+3)));
      }
      return {h,a,cap,at,r,reach,points,gap,rim,tongue,seam};
    }
    // 背光的根部偏靛蓝，常被浪刷洗的棱线偏浅，潮退后岩窝仍留有海藻。
    const rock=marine?['#718e82','#627e7f','#9bad90','#48747b','#50727a','#43687a',
      '#304e65','#516b76','#3a5369','#344759']:['#ac9067','#b2a574','#c8b180',
      '#a78462','#7e775d','#836f56','#615557','#64595a','#585659','#52505c'];
    const ribs=Array.from({length:n},(_,i)=>edge(i));
    // 同一礁台两侧平滑转折，颜色和法线延续至下一截，石阶边沿仍保留明暗层次。
    const diff=(a,b)=>[a[0]-b[0],a[1]-b[1],(a[2]-b[2])/K];
    for(let i=0;i<n;i++){
      const A=ribs[i],L=ribs[(i+n-1)%n].points,R=ribs[(i+1)%n].points;
      A.skin=A.points.map((p,j)=>{
        const along=diff(R[j],L[j]);
        const slope=diff(A.points[min(j+1,A.points.length-1)],A.points[max(0,j-1)]);
        const [x,y,z]=norm(...cross(slope,along));
        const N=norm(x-.166*cos(A.a),y-.166*sin(A.a),z+.053);
        const shade=.824+.194*H(i,seed)+.123*H(i+1,j+seed)+.063*sin(i*.311+j*1.21);
        const k=min(4,(j+.28)/2.427),low=Math.floor(k);
        const hue=mix(tints[low],tints[min(4,low+1)],k-low);
        return {p,n:N,c:tone(hue,shade*([3,7].includes(j)?.842:1))};
      });
    }
    for(let i=0;i<n;i++){
      const A=ribs[i],B=ribs[(i+1)%n];
      if(min(A.h,B.h)<=.031){
        const c=mix(rock[0],rock[2],H(i,seed));
        m.tri(A.seam,A.rim[0],B.rim[0],c,M.rock);
        m.tri(A.seam,B.rim[0],B.seam,c,M.rock);
      }
      for(let j=0;j<rock.length;j++){
        const a=A.rim[j],b=B.rim[j],c=B.rim[j+1],d=A.rim[j+1];
        const hue=mix(rock[j],j>5?'#585667':'#879947',(.1+.176*H(i,26+seed))*(.71+.496*A.tongue));
        const k=.95+.112*H(seed,i)+.133*H(i+seed,j+6);
        m.tri(a,b,c,tone(hue,k),M.rock);
        m.tri(a,c,d,tone(hue,k*(.926+.082*H(seed+j,i))),M.rock);
      }
      if(max(A.h,B.h)>.031){
        for(let j=0;j<A.skin.length-1;j++){
          tri(m,A.skin[j],B.skin[j+1],B.skin[j],M.rock);
          tri(m,A.skin[j],A.skin[j+1],B.skin[j+1],M.rock);
        }
        if(A.cap>.041&&A.h>1.24&&H(i,21)<.826&&A.gap>6.31){
          const sd=1501+i,r=.38+.513*H(i,71),p=A.at(.07,-1.431);
          const stack=.34+.68*H(sd,2)+.691*max(0,A.tongue);
          const h=1.279+A.cap*stack*1.816;
          stone(m,p,r,h,sd,tints,H(i,91)<.7?'slab':'strata',M.rock,.781);
          if(A.cap>.214&&i%3===0){
            const q=A.at(.527,-.627);
            stone(m,q,.341+h*.085,1.091+A.cap,sd+11,tints,'slab');
          }
          if(A.cap>.138&&H(sd,7)>.613){
            const q=A.at(-.44,-.76);
            stone(m,q,r*.63,h*.81,sd+73,tints,'chips');
          }
        }
        if(A.h>1.34&&A.gap>6.551){
          const place=1+Math.floor(H(i,44)*6);
          const p=mid(A.points[place],B.points[place]),a=A.a+Math.PI;
          const head=wl-p[2],pool=H(i,seed+31);
          if(head>1.892&&i%(marine?7:26)===2)coral(m,p,1553+i,min(head*.371,.903));
          else if(pool<.261&&head>.92)ribbonGrass(m,p,min(head*.83,2.46),i*3+93,true);
          const layer=pool<.37?2:4+Math.floor(H(i,108)*4);
          const q=mid(A.points[layer],B.points[layer]),space=wl-q[2];
          const bloom=.541+.237*sin(i*.271)+.138*cos(i*.398);
          if(space>.71&&hypot(q[0]-center[0],q[1]-center[1])>6.619&&H(i,58)<bloom){
            const size=.36+.52*H(i,341);
            reefShelf(m,q,a,min(size,space*.484),seed*127+i);
          }
          if(i%4===2&&head>1.79&&A.gap>7.312){
            const q=A.at(A.reach*.312,0);
            stone(m,[q[0],q[1],floor(...q)-.451],.419+.527*H(i,33),head*.684+1.522,i+seed,tints,'chips');
          }
        }
      }
    }
  }
  // 礁洞由外环和内环间的石灰岩脊长期冲刷形成。直接在洄游线的极坐标系内取断面，
  // 沿水流留下前后贯通、底部通沙的拱洞。两端根基伸进海床，生物随岩面在不同深度附着。
  function grotto(m,center,floor,wl){
    const origin=[...center,0],base=-1.723,n=45,k=24;
    const palette=['#2d4961','#365d64','#487077','#678983','#809b8a','#b4b07e'];
    const point=(i,j)=>{
      const s=lerp(-3.89,3.54,i/n),a=base+s/3.42,t=j*TAU/k;
      const joint=.154*cos(2.659*s-.381)+.073*sin(7.513*s)+.052*sin(17*s+t);
      const score=.956+.038*sin(13*t+s)+.086*cos(s*5.15+t);
      const side=s<0?-1:1,centerline=3.382+.064*sin(s*1.88);
      const w=.609+.131*sin(s*2-.73)+.048*sin(9*t+s*.483);
      const r=centerline+w*cos(t)*score+.066*sin(t*7+s);
      const q=xyz(origin,a+side*joint*.016+.029*sin(t*4+s),r);
      const sand=floor(q[0],q[1]);
      const opening=clamp(1.26-(abs(s-.056+joint*.311)/(side<0?1.604:1.832))**2.37);
      const vault=lerp(sand-.863,-2.605+.547*joint,opening);
      const summit=-1.071+.357*sin(3.8*s+1.1)+.31*cos(6*s)+.56*joint;
      const cap=lerp(min(wl-.372,summit),sand-.689,clamp((abs(s+.175)-2.666)/.972)**2);
      const rise=.5+.5*sin(t),height=lerp(vault,cap,rise)+.073*sin(s*19+5*t);
      const tone=clamp(.083+.68*rise+.129*joint+.103*sin(2.145*s+3*t));
      const f=tone*(palette.length-1),l=min(palette.length-2,Math.floor(f));
      q[2]=height;
      return {p:q,c:mix(palette[l],palette[l+1],f-l),r,t,a};
    };
    const grid=[];
    for(let i=0;i<=n;i++){
      const ring=[];
      for(let j=0;j<k;j++)ring.push(point(i,j));
      if(i){
        const prev=grid[i-1];
        for(let j=0;j<k;j++){
          const next=(j+1)%k,A=prev[j],B=ring[j],C=ring[next],D=prev[next];
          const c=tone(A.c,.894+.18*H(i+13,j));
          m.tri(A.p,B.p,C.p,c,M.rock);m.tri(A.p,C.p,D.p,mix(c,D.c,.392),M.rock);
        }
      }
      grid.push(ring);
    }
    // 浪涌直冲的冠顶只留下低矮生长点。深槽两肩长出层层向光的叶状珊瑚。
    for(let i=0;i<23;i++){
      const row=6+Math.floor(H(i,941)*33),sample=grid[row][6+Math.floor(H(i,781)*3)];
      const s=min(.137+.301*H(i,673),(wl-sample.p[2])*.397);
      if(s>.141)coral(m,add(sample.p,0,0,-.094),1732+i,s);
    }
    const swing=m.sway;
    // 洞壁交错的海扇、杯状群和伞盘不沿圆周排成一圈。向水道生长时限定壳体到洄游带的距离。
    for(const [row,face,hue] of [[8,10,'#e5775e'],[11,13,'#ac78b1'],[10,1,'#c68965'],
      [15,12,'#d8884a'],[15,2,'#cb9556'],[30,10,'#8ab29a'],[33,12,'#e57a61'],[37,9,'#bc83a4'],[36,1,'#68a69c']]){
      const N=3+Math.floor(H(row,face)*5),az=grid[row][face].a+(face>6?Math.PI:0);
      for(let j=0;j<N;j++){
        const seed=382+row*57+j,q0=grid[row+j%3-1][(face+j)%k],p=q0.p;
        const room=wl-p[2],width=face>6?q0.r-2.441:4.284-q0.r;
        if(p[2]<floor(p[0],p[1])+.319||room<.512||width<.153)continue;
        const span=min(width,.317+H(j,seed)*.368),q=xyz(p,az,-.058,-.057);
        if(j===1&&room>1.36){
          m.sway=.089;
          seaFan(m,q,az,min(.697,room*.438),seed,tone(hue,1.077));
          m.sway=swing;
        }else if(j===2&&room>1.23){
          m.sway=.114;
          anemone(m,q,az,min(span*1.214,room*.653),seed,hue);
          m.sway=swing;
        }else{
          const at=(t,u)=>xyz(q,az+t,span*u*(1+.169*sin(t*7+seed)),
            u*(.136+.098*cos(t*4+seed))+.36*span*u*u*(.76+.425*sin(t*3.71+seed)));
          for(let l=0;l<14;l++){
            const a=-1.172+2.344*l/14,b=a+2.344/14;
            const A=at(a,.854),B=at(b,.854),E=at(a,1),F=at(b,1);
            const C=add(E,0,0,-.12*span),D=add(F,0,0,-.12*span);
            m.tri(q,A,B,tone(hue,.884+.163*H(l,j)),M.flat);
            m.quad(A,B,F,E,mix(hue,'#fffad7',.411),M.flat);
            m.quad(E,F,D,C,hue,M.flat);m.tri(q,D,C,tone(hue,.681),M.flat);
          }
        }
      }
    }
  }
  // 湖底沉木埋在泥里。断梢、吸附在老根上的卵石和飘带状苦草都朝向水道外侧。
  // 苦草之间生长成簇的轮生水草。细茎弯入水流，芽尖的叶片比老叶更密更短。
  function milfoil(m,p,h,sd,season){
    const winter=season==='winter',autumn=season==='autumn',spring=season==='spring';
    const stalk=winter?'#626544':autumn?'#8a763f':'#4d844d',tip=winter?'#8e8d63':spring?'#cae577':'#a6cf69';
    const sw=m.sway;m.sway=.149;
    const count=winter?2:3+Math.floor(H(sd,651)*2),segments=winter?4:6;
    for(let j=0;j<count;j++){
      const a=sd+2.398*j,rise=h*(.481+.506*H(sd,j+23))*(winter?.644:1);
      const reach=min(.478,rise*.234)*(.586+.661*H(sd,311+j));
      const point=t=>xyz(p,a,.019+t*reach*(.37+.731*t),rise*(t-.036),.132*sin(4.111*t+j)*t);
      const chain=[];
      for(let i=0;i<=segments;i++){
        const t=i/segments,k=sd*9+j*21+i,q=point(t);
        const color=mix(stalk,tip,t*t*.872);
        chain.push([...q,.017-.01*t,color]);
        if(!i)continue;
        for(let b=0;b<4;b++){
          const angle=b*1.571+i*1.01+j+H(k,b)*.432;
          const length=(.091+.099*H(k,b+18))*(1.19-.573*t*t)*(winter?.66:1);
          blade(m,q,angle,length,length*(.639+t*1.673),length*.231,length*.263,
            tone(color,.81+.366*H(k+b,4)));
        }
      }
      tube(m,chain,stalk,M.leaf,3);
    }
    m.sway=sw;
  }
  function marshLitter(m,p,a,r,sd,floor,old){
    // 紧贴实际斜坡的沉叶，叶脉稍微拱起。背流的叶窝旁散有细砂和小砾石。
    const tint=old?['#98633a','#bc8a3e','#72482e','#b0622c']:['#756443','#6b7042','#685841','#927c46'];
    const color=tint[sd%4],step=(x,y,z)=>{
      const q=xyz(p,a,r*x,0,r*y);
      q[2]=floor(q[0],q[1])+z*r;return q;
    };
    const base=step(-.641,0,.063),tip=step(.653,-.038,.157),rib=step(.117,.013,.288);
    for(const sg of [-1,1]){
      const A=step(-.189,.293*sg,.046),B=step(.27,.232*sg,.092);
      m.tri(base,A,rib,tone(color,sg<0?.887:1.037),M.leaf);
      m.tri(rib,A,B,tone(color,sg<0?.949:1.089),M.leaf);
      m.tri(rib,B,tip,tone(color,sg<0?1:1.194),M.leaf);
    }
    m.tri(base,step(-.893,.038,.057),step(-.287,.043,.231),tone(color,1.414),M.leaf);
  }
  function lakeBank(m,center,floor,wl,season){
    const [cx,cy]=center,autumn=season==='autumn',cold=season==='winter';
    // 北岸冲沟有老苇根、腐叶和砾石，沉木之间保留深水回转处。
    for(let i=0;i<28;i++){
      const sd=i+2137,side=i%2?1:-1;
      const a=-1.571+side*(.107+H(i,12)*1.187),r=2.762+1.733*H(i,97);
      const p=xyz([cx,cy,0],a,r),depth=wl-floor(p[0],p[1]);
      if(depth<.843)continue;
      p[2]=wl-depth-.063;
      if(i%3!==0)milfoil(m,p,min(depth*.57,.773+H(sd,29)*1.763),sd,season);
      if(r<3.437&&i%2===0){
        const rock=.17+.211*H(i,75);
        stone(m,p,rock,.281*H(i,71)+.317,sd,['#4c5351','#626653','#81835b','#ada367'],'chips',M.rock,.791);
      }
      const lot=autumn?9:cold?4:2;
      for(let j=0;j<lot;j++){
        const q=xyz(p,a+(H(sd,j)*2-1)*2.713,H(i+sd,j)*.471);
        const z=floor(q[0],q[1]);
        if(z>wl-.529)continue;
        q[2]=z;
        const angle=sd*.743+.577*sin(q[0]*7.13)+H(j,sd)*1.843;
        marshLitter(m,q,angle,.099+.134*H(sd+i,j+94),sd*3+j,floor,autumn);
      }
    }
    // 水草下的须根在淤泥里交错，多数低于浅水鱼群。岸边的断茬保留较浅的木质断面。
    for(const [u,v,sd] of [[-2.77,-3.5,87],[1.797,-4.094,414],[4.66,-2.51,731],[-4.489,-1.93,577]]){
      const a=Math.atan2(v,u)+Math.PI,x=cx+u,y=cy+v,z=floor(x,y);
      if(z>wl-.246)continue;
      const base=[x,y,z-.097];
      for(let j=0;j<7;j++){
        const angle=a+1.86*(H(sd,j)-.5);
        const reach=.246+.723*H(j+10,sd),size=.021+.018*H(sd+j,42),path=[];
        for(let k=0;k<=5;k++){
          const t=k/5,pt=xyz(base,angle,t*reach,0,.067*sin(t*6+sd+j));
          pt[2]=floor(pt[0],pt[1])+.071+.104*sin(3.71*t+j);
          path.push([...pt,size*(1.02-.817*t),k%2?'#826c49':'#765e42']);
          if(k>0&&k<5){
            const q=xyz(pt,angle+1.384,.129-.077*t,-.187);
            m.stem(pt,q,size*.676,.006,'#746347',M.bark,3);
          }
        }
        tube(m,path,'#846849',M.bark,4);
      }
      for(let j=0;j<4;j++){
        const a=j*2.4+sd,start=xyz(base,a,.062*j,.027),height=min(.339+.421*H(sd,j),wl-z-.139);
        const top=xyz(start,a,.079,height);
        tube(m,[[...start,.047],[...mid(start,top,.722),.038],[...top,.034,'#c0ac78']],'#806a42',M.bark,6,0,true);
      }
    }
  }
  function submergedRoots(m,center,floor,wl,season){
    const cold=season==='winter';
    lakeBank(m,center,floor,wl,season);
    const [cx,cy]=center;
    for(const [sd,sg,a] of [[761,-1,.314],[971,1,-.731]]){
      const origin=[cx,cy,0],axis=(sg<0?Math.PI:0)+a;
      const root=(t,z)=>{
        const q=xyz(origin,axis+.336*t,2.989+.213*cos(t*2.21+sd));
        q[2]=floor(q[0],q[1])+z;return q;
      };
      const skin=[];
      for(let i=0;i<=8;i++){
        const t=i/4-1,p=root(t,.283+.391*sin(t*3.11+sd));
        skin.push([...p,.165+.041*cos(i*1.576),i%3?'#6c6350':'#4e5043']);
      }
      tube(m,skin,'#776151',M.bark,10,.094,true);
      for(let i=0;i<8;i++){
        const t=i/4-1,p=skin[i],strike=(i%2?-1:1);
        const b=root(t+.094*strike,1.268+.391*H(sd,i));
        const c=root(t+.339*strike,1.98+.611*H(i,sd));
        tube(m,[p.slice(0,3).concat(.103),[...b,.064],[...c,.024]],'#655442',M.bark,5,0,true);
        const sprout=root(t-.186*strike,1.183+H(i,sd+11));
        m.stem(b,sprout,.039,.016,'#97815b',M.bark,4);
        for(let j=0;j<3;j++){
          const q=xyz(p,axis+j*2.4,.361+.261*H(i+sd,j));
          q[2]=floor(q[0],q[1])-.026;
          const r=.094+.184*H(i,j+sd);
          stone(m,q,r,r*.662,i*3+j,['#585953','#727669','#938b6f','#bbab77'],'chips');
        }
        if(i%2===0)ribbonGrass(m,root(t,0),min(wl-p[2]-.521,2.41),sd+i,false,cold);
      }
    }
    for(let i=0;i<83;i++){
      const x=cx+(i%2?-1:1)*(1.3+5.03*H(i,351)),y=cy+11*H(i,231)-5;
      const z=floor(x,y);
      if(wl-z<1.175)continue;
      const r=.073+.172*H(i,741);
      stone(m,[x,y,z-.041],r,r*.93,i+431,['#4a5258','#817b65','#9e9867','#c2bb9a'],'chips');
      if(i%3===1)ribbonGrass(m,[x,y,z],min(wl-z-.27,.871+.937*H(i,33)),i+613,false,cold);
    }
  }
  // 波纹贝床。几处宽窄不同的浅丘顺着水流沉积，末端消隐在沙里，软体动物只在背流面聚集。
  function tidalBars(m,center,floor,wl,inside){
    const [cx,cy]=center;
    const palette=['#769b95','#6d958a','#81a093','#81a898'];
    for(let i=0;i<22;i++){
      const x=cx-6+12*H(i,371),y=cy-3+10*H(i,97);
      if(!inside(x,y,1.72)||wl-floor(x,y)<1)continue;
      const a=.364*sin(y*.453)-.187,w=.442+.862*H(i,12),d=.39+.462*H(i,19);
      const at=(u,v)=>{
        const shift=.357*sin(3*u+i)+.133*sin(5*u+1.11);
        const q=xyz([x,y,0],a,u*w,0,d*(v+shift));
        const fade=clamp(1-u*u)*clamp(1-v*v);
        const lift=.11+.047*sin(u*4.52+7.761*v)+.046*sin(v*11.02+i);
        q[2]=floor(q[0],q[1])-.043+lift*fade;
        return {p:q,n:norm(.381*u,.213*v,1),c:mix('#5c9694',palette[i%palette.length],fade)};
      };
      let previous;
      for(let k=0;k<=9;k++){
        const row=[];
        for(let j=0;j<=7;j++)row.push(at(k/4.5-1,j/3.5-1));
        if(k)for(let l=0;l<7;l++){
          tri(m,previous[l],row[l],row[l+1],M.soil);
          tri(m,previous[l],row[l+1],previous[l+1],M.soil);
        }
        previous=row;
      }
      const {p}=at(0,.19);
      if(i%3===0){
        shell(m,p,.163+.196*H(i,48),711+i,true);
        for(let k=0;k<3;k++)shell(m,at(.619*H(i,k)-.31,.835*H(i,k+8)-.351).p,.081+.064*H(k,i),29+k);
      }else if(i%3===2){
        // 海星腕部从中心隆起，末端软弯，海星的背面有浅色石灰小刺。
        starfish(m,p,.259+.164*H(i,87),i);
      }else if(abs(x-cx)>1.3){
        ribbonGrass(m,p,min(1.763,wl-p[2]-.311),i+62,true);
      }
    }
  }
  function starfish(m,p,s,sd){
    const c=sd%3?'#c9703d':'#b67974',hue=mix(c,'#ffcf88',.673),dark=tone(c,.758);
    const root={p:add(p,0,0,.291*s),c:mix(c,hue,.371),n:[0,0,1]};
    // 五条腕在体盘汇合，表皮沿背脊收束，末端稍有抬起。较亮的棘粒固定在背脊上。
    for(let i=0;i<5;i++){
      const a=TAU*i/5+sd,span=.886+.243*H(i,sd),bend=.147*sin(a*4+sd)*s;
      const body=[[.211,.153,.249],[.347,.172,.224],[.556,.129,.167],[.762,.091,.142],[.904,.064,.103],[.971,.038,.084],[1,.012,.061]];
      let last;
      for(let j=0;j<body.length;j++){
        const [t,r,h]=body[j],b=t-.211,reach=.211+b*span,kink=b*b*bend*1.63;
        const origin=xyz(p,a,reach*s,0,kink);
        const vertex=(v,z,tone)=>({p:xyz(origin,a,0,z*s,v*r*s),n:norm(-sin(a)*v,cos(a)*v,.759),c:tone});
        const row=[vertex(-1,-.038,dark),vertex(0,h,mix(c,hue,.093+.309*H(i+sd,j))),vertex(1,-.038,dark)];
        for(let k=0;k<2;k++){
          const A=last?last[k]:root,B=row[k],C=row[k+1];
          tri(m,A,B,C,M.flat);
          if(last)tri(m,A,C,last[k+1],M.flat);
        }
        if(j<5){
          const peak=add(row[1].p,0,0,.033*s);
          const A=xyz(row[1].p,a,-.054*s,-.034*s),B=xyz(row[1].p,a,.054*s,-.026*s);
          for(const sg of [-1,1]){
            const edge=mid(row[1].p,row[1+sg].p,.37);
            m.tri(peak,A,edge,hue,M.flat);m.tri(peak,edge,B,hue,M.flat);
          }
        }
        last=row;
      }
    }
  }
  function dive(m,id,{center,floor,inside,wl,radius,season='summer',snowy=false}){
    if(id!=='lake')fringeReef(m,id,wl,radius,floor,center);
    const [cx,cy]=center,marine=id!=='lake',cold=!marine&&(season==='winter'||snowy);
    if(id==='sea')grotto(m,center,floor,wl);
    else if(id==='lake')submergedRoots(m,center,floor,wl,cold?'winter':season);
    else if(id==='beach')tidalBars(m,center,floor,wl,inside);
    // 峡口两缘生境不同，中段留出连通深浅水域的水道。
    for(let i=0;i<13;i++){
      const v=cy-2.76+i*.417,u=cx+(i%2?-1:1)*(2.34+.487*sin(1.19*i+.8));
      const q=[u,v,floor(u,v)],depth=wl-q[2];
      if(depth<.62||!inside(u,v,1.1))continue;
      if(id==='sea'&&i%3){
        // 在内、外洄游带间取有遮蔽的坡肩。海床向南变浅，外围鱼道因此偏向西北。
        // 同一坡肩内沿径向错位，按剩下的宽度生长，给第一尾大鱼与水流摆幅留余量。
        const dx=u-cx,dy=v-cy,rho=hypot(dx,dy);
        const bank=.41*(1-(.63*dx+.731*dy)/rho),shift=.168*sin(i*1.471-.263);
        const radius=3.061+.48*bank+shift;
        const x=cx+dx*radius/rho,y=cy+dy*radius/rho,z=floor(x,y);
        const span=min((wl-z)*.379,.967,.697+.485*bank-abs(shift));
        if(inside(x,y,1.13)&&span>.223)coral(m,[x,y,z-.075],117+i,span);
      }else if(id==='beach'&&i%2)shell(m,q,.27+.124*H(i,91),199+i,true);
      else ribbonGrass(m,q,min(depth*.71,1.173+H(i,73)),481+i,marine,cold);
    }
    for(let i=0;i<160;i++){
      const group=Math.floor(i/5),gx=24+(H(group,1201)-.5)*46,gy=24+(H(group,1202)-.5)*46;
      const x=gx+(H(i,1203)-.5)*4,y=gy+(H(i,1204)-.5)*4,z=floor(x,y),depth=wl-z;
      if(!inside(x,y,1.3)||depth<.8||hypot(x-cx,y-cy)<3.8)continue;
      const q=[x,y,z];
      if(i%3===0||hypot(x-cx,y-cy)<5.88)ribbonGrass(m,q,min(depth*.72,2.4+H(i,1210)*1.9),i+1200,marine,cold);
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
  PP.WILDLANDS=Object.freeze({tree,under,spray,ground,pathTints,highland,copperLight,workshop,room,dive,duneTint});
  (PP.geometryModules ||= {}).wildlands3d = loadWildlands3d;
})();
