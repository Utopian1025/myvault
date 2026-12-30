// 山海与奇境。布局、交互编号和地形仍由 DEST 提供。
// 静态网格只依赖 PP.g3 和参数，可在建模线程使用。高度轴与甲板每格的比例不同。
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
      // 群生的细触手只在最后一节收成尖端。根部嵌在口盘里，省掉完全藏住的端面。
      if(A&&cap==='bud'&&i===path.length-1){
        const point={p:[p[0],p[1],p[2]],n:T,c:base};
        for(let j=0;j<n;j++)tri(m,A[j],A[(j+1)%n],point,mat);
        return;
      }
      for(let j=0;j<n;j++){
        const t=TAU*j/n,c=cos(t),s=sin(t);
        // 老树根际宽窄不齐，纵棱沿干身缓缓偏转，截面不再是等距直槽。
        const old=path.flute;
        const lobe=old?(.526*cos(3*t+old-i*.738)+.472*sin(5*t-old+i*.31)+.27*sin(2*t+i*.981)):0;
        const R=p[3]*(1-(j%2)*rib*(old?.43:1)+(old?lobe*(i<2?.124:.067):0));
        const u=U[0]*c+V[0]*s,v=U[1]*c+V[1]*s,w=U[2]*c+V[2]*s;
        B.push({p:add(p,R*u,R*v,K*R*w),n:norm(u+slope*T[0],v+slope*T[1],w+slope*T[2]),
          c:rib?tone(base,old?1.004+.108*lobe-(j%2)*rib*.56:j%2?1-rib*1.55:1.025):base});
      }
      if(skin)skin.push(B);
      if(A)strip(m,A,B,mat);
      if(cap&&cap!=='bud'&&(i===0||i===path.length-1)){
        // 圆枝端面的颜色、标高和法线共用整个截面。凸截面从周缘剖分，棱茎仍从中心分瓣。
        if(!rib)for(let j=1;j<n-1;j++)m.tri(B[0].p,B[j].p,B[j+1].p,base,mat);
        else for(let j=0;j<n;j++)m.tri(B[j].p,B[(j+1)%n].p,p,base,mat);
      }
      A=B;
    }
  }
  // 主干、分枝和根颈共用曲面。每个结点的切面过渡到下一个结点，树皮沿生长方向连续。
  // 宽阔的枝领从老枝内部生出，稍压低后再抬梢，枝底被老皮裹住，树梢的亮部要细些。
  function timber(m,path,col,n=8,rib=.05){
    tube(m,path,col,M.bark,n,rib);
  }
  function crownFork(m,a,b,c,r,s,col,steps){
    const path=[];
    for(let i=0;i<=steps;i++){
      const t=i/steps,p=mid(mid(a,b,t),mid(b,c,t),t);
      p[2]-=r*.619*sin(2*Math.PI*t)*(1-t);
      const d=lerp(r,s,t)*(1+.31*(1-t)**6+.116*sin(t*3.14159));
      path.push([...p,d,tone(col,.893+.159*t)]);
    }
    tube(m,path,col,M.bark,5,.023);
    return path;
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
      if(cap&&(i===0||i===profile.length-1))for(let j=1;j<n-1;j++)m.tri(ring[0].p,ring[j].p,ring[j+1].p,color,mat);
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
      if(W[i]>=524288&&W[i]<1048576)continue; // 同簇的草茎自带固定根线与风量
      let dx=P[j]-x,dy=P[j+1]-y,dz=(P[j+2]-z)/K;
      if(bough){
        // 低层松针共用两段木枝。沿枝向投影，雪脊、松针和主枝相接的位置在强风里仍贴合。
        const t=clamp(dx*bough.u+dy*bough.v),k=t<.589?t/.589:(1-t)/.411;
        dx-=bough.x*t+bough.bx*k;dy-=bough.y*t+bough.by*k;dz-=bough.z*t+bough.bz*k;
      }
      const t=min(1,(dx*dx+dy*dy+dz*dz)*inv);
      const wind=.001+amount*t*(1.81-.81*t);
      // 经过叶面着色的顶点保留 UV 和品种，只换风权重。
      W[i]=W[i]>=1048576&&W[i]<2097152?
        1048576+(W[i]%65536)+min(15,Math.round(24*wind))*65536:wind;
    }
  }
  const outline={oak:'oak',birch:'birch',jungle:'jungle',willow:'willow',oval:'oval'};
  // 枝序、叶脉和叶缘沿同一条弯曲主脉展开。大簇用错生短枝，眼前的小叶有
  // 独立的弯曲叶面。两侧顶点共用中脉的颜色法线，避免背光时出现亮白刀口。
  function broadLeaf(m,p,a,len,rise,width,arch,sd,base,tip,shape,mat,silk=false,kind){
    const x=cos(a),y=sin(a),twist=.407*sin(sd*2.317),drift=width*.531*cos(sd*3.17);
    const slope=-rise/(len*K),bow=arch/(len*K),facing=sin(sd+1.471);
    const species=kind||shape;
    const oak=species==='oak',birch=species==='birch',willow=species==='willow',jungle=species==='jungle';
    const green=mat===M.leaf,tassel=len>(willow?.32:birch?.398:jungle?.851:.507);
    const style=tassel?(birch?4+(sd&1):willow?7+(sd&1):jungle?9:6):
      birch?10:oak?11:willow?12:jungle?13:15;
    const handed=H(sd,16)>.5?1:-1;
    const spread=width*(green?tassel?willow?1.764:birch?1.439:jungle?1.281:1.446:1.113:1);
    const top=tone(tip,green?silk?1.027:1.08:1),angle=(.31+H(sd,171)*.312)*.167;
    const at=(t,sg,uv,shade=1)=>{
      const edge=sg*spread*(1+sg*facing*.118),curve=4*t*(1-t);
      const u=.734*(slope+bow*(t-.5)*5),side=.342*sg+twist*(.447+t);
      return {p:t===0?p:xyz(p,a,len*t,rise*t+arch*curve*(1-.18*abs(sg))+
        edge*(twist*t-.173*sg)+len*angle*sin(t*Math.PI)*sg,drift*t*t+edge),
        n:norm(x*u-y*side,y*u+x*side,.981),c:tone(mix(base,top,.126+.84*t),shade),
        uv:[handed*sg,uv]};
    };
    const face=(u,v,w)=>{
      tri(m,u,v,w,mat);
      if(green)m.crownUV(style,u.uv,v.uv,w.uv);
    };
    const A=at(0,0,0),B=at(1,0,1),rib=shape&&at(.459,0,.45,1.037);
    for(const sg of [-1,1]){
      const L=at(.154+.033*sg*facing,sg,.138,.923+.053*sg);
      const R=at(.737+.059*sg*facing,sg,.796,.964-.052*sg);
      if(rib){
        face(A,L,rib);face(L,R,rib);face(rib,R,B);
      }else{
        face(A,L,R);face(A,R,B);
      }
    }
  }
  // 每片树冠由一组高低不同的短枝组成。叶柄顶端向两侧错生叶片，枝间留透光孔。
  function spray(m,p,r,h,col,seed,lite=false,snow=false,kind='oak',direction=0,refine=false,silk=false){
    const begin=m.w.length;
    const acacia=kind==='acacia',birch=kind==='birch',willow=kind==='willow',jungle=kind==='jungle';
    const count=lite?2:3,n=acacia?lite?6:7:lite?5:6,spin=TAU*H(seed,36)+direction;
    const shade=mix(col,jungle?'#235450':'#384e48',silk?.168:.241);
    const sun=mix(col,acacia?'#ffe387':jungle?'#c1df70':birch?'#ffe58d':'#f2df8a',.405);
    const down=willow?1.052:birch?silk?.814:.566:acacia?.133:jungle?.498:.346;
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
        const start=tone(under,(silk?.962:.818)+.208*H(j,sd+41));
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
        const wide=width*(.93+.238*H(key,31))*(silk?.791:1),primary=len*(1.057-t)*(silk?.763:1);
        const detailed=(refine||silk)&&(!lite||j%2===0);
        const rim=detailed?outline[kind]:!lite||j===0?outline.oval:null;
        broadLeaf(m,joint,a,primary,rise*(1-t)-arch*.66,wide*primary,arch,key,base,end,
          rim,mat,silk,kind);
        if(silk&&!lite&&j===0)vergeLeaf(m,joint,a-.351*sg,primary*.914,
          rise*.821-len*.557,key,under,end,outline[kind]||outline.oval);
        const side=mid(center,joint,.317+.385*H(key,13)),b=a+sg*(.629+.632*H(key,14));
        const length=len*(.591+.283*H(key,16))*(silk?.713:1),dip=rise*.549-z*down*(.121+.562*H(key,41));
        broadLeaf(m,side,b,length,dip,wide*length*.91,arch*.836,key+17,base,
          mix(base,end,.671+.307*H(key,21)),detailed&&j%2?outline.oval:null,mat,silk,kind);
        if(!lite||refine){
          const c=a-sg*(.768+.598*H(key,15)),small=len*(.459+.241*H(key,8))*(silk?.709:1);
          broadLeaf(m,joint,c,small,rise*.28+z*(H(key,17)-.58),small*wide,arch*.537,key+31,
            start,mix(col,hue,.592),null,M.leaf,silk,kind);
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
  function winterSprig(m,p,a,r,h,sd,bark,lite,birch,snow,small=false){
    const begin=m.w.length;
    const count=small?2:lite?3:5;
    for(let i=0;i<count;i++){
      const seed=sd*13+i,dir=a+TAU*i/count+.481*H(i,sd),span=r*(.612+.638*H(sd,37+i));
      const rise=h*(.394+.921*H(i,sd+5)),sign=H(i,sd+44)<.47?1:-1;
      const lift=birch?.148:.062,curve=(H(sd,i+81)-.5)*.37;
      const control=xyz(p,dir,span*(.586+curve),rise*(lift+.371*H(i,sd+27)),span*.184*sign);
      const tip=xyz(p,dir,span,rise,.172*span*sin(sd+i));
      const sample=t=>mid(mid(p,control,t),mid(control,tip,t),t);
      const joint=sample(.307),q=sample(.646);
      const sp=xyz(q,dir+sign*(.731+.613*H(seed,55)),span*.434,rise*(.326+.311*H(seed,77)));
      const c=tone(bark,.667+.23*H(sd,i+317));
      const path=[[...p,.038*r],[...joint,.031*r],[...q,.022*r],[...tip,.0048*r]];
      tube(m,path,c,M.bark,lite?4:5);
      m.stem(q,sp,.021*r,.005*r,c,M.bark,3);
      if(snow&&!small&&(i%2===0||H(sd,i+37)>.51))loadSnow(m,path,seed,true);
      if(!small&&(!lite||i===1)){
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
            const russet=rgb('#9b592f'),straw=rgb('#c68e53');
            broadLeaf(m,sp,dir,.126*r,-.293*r,.058*r,.063*r,seed,russet,straw,false,M.leaf,false,'oak');
            broadLeaf(m,sp,dir+.774,.109*r,-.199*r,.059*r,.083*r,seed+1,russet,straw,false,M.leaf,false,'oak');
          }
        }
      }
    }
    flex(m,begin,p,r*1.317,snow?.073:.127);
  }
  // 苔先在一两道潮湿的根沟里结垫，靠干的一侧留出落叶与木质。积雪厚一些，压向背风坡。
  function footing(m,p,r,a,sd,floor,ice){
    const prev=m.sway;
    m.sway=.001;
    const drift=ice?-.793+.653*(H(sd,208)-.5):a+.587+H(sd,71);
    const count=ice||r>.286?3:2;
    for(let j=0;j<count;j++){
      const seed=sd+29*j,corner=H(seed,56),second=j===1;
      const dir=drift+(second?1.194+.862*corner:j?-.818-1.812*corner:0);
      const turn=dir+(j===0?.856:second?-.474:.195)+.52*(H(seed,114)-.5);
      const center=xyz(p,dir,r*(1.664+.311*H(seed,75)));
      const length=r*(j===0?1.393:1.094)*(.917+.416*H(seed,76));
      const width=r*(ice?.943:.665)*(.742+.502*corner);
      const height=r*(ice?1.061:.539)*(.646+.632*H(seed,77));
      const dim=ice?'#99b5c7':mix('#463f32','#31473a',.287+.621*corner);
      const tip=ice?'#e1eff5':mix('#647941','#8c9246',.16+.51*H(seed,17));
      const centerZ=floor(center[0],center[1]);
      const crown={p:[center[0],center[1],centerZ+height],n:norm(.16*cos(dir),.16*sin(dir),1),c:tip};
      const inner=[],rim=[],n=j===0?8:6;
      for(let i=0;i<n;i++){
        const t=i*TAU/n+.516*corner,fold=.807+.371*H(seed,121+i);
        const dx=cos(t)*length*fold,dy=sin(t)*width*(fold+.192*sin(t*3+sd));
        const g=H(seed,188+i),ct=cos(turn),st=sin(turn);
        const at=(k,h,s,c)=>{
          const q=xyz(center,turn,dx*k,0,dy*k);
          q[2]=floor(q[0],q[1])+h;
          const tx=cos(t)*s*width/length,ty=sin(t)*s;
          return {p:q,n:norm(tx*ct-ty*st,tx*st+ty*ct,1),c:mix(dim,tip,c)};
        };
        inner.push(at(.599+.074*g,height*(.623+.268*g),.51,.38+.461*g));
        rim.push(at(1,-.046,1.13,.08+.16*g));
      }
      const mat=ice?M.snow:M.moss;
      strip(m,rim,inner,mat);
      for(let i=0;i<n;i++)tri(m,inner[i],inner[(i+1)%n],crown,mat);
    }
    m.sway=prev;
  }
  // 根颈从树干内部隆起。左右低边各自贴在坡面下，中脊随地势弯折，
  // 沿横截面展宽，渐渐埋回土中。根顶不与树枝共用锥体尖端。
  function rootFan(m,p,rad,angle,bark,sd,floor,flange=false){
    const roots=rad<.244?3:rad>.422&&H(sd,62)>.543?5:4;
    const stem=(q,a,length,width,lift,bend,k,branch)=>{
      const c=cos(a),s=sin(a);
      let prev;
      const rich=lift>.611||flange;
      const base=mix(bark,'#5a4637',rgb(bark)[1]>.68?.434:.081);
      const cove=mix('#42362f','#3f4a36',H(k,141));
      const rings=branch?[0,.42,.839,1]:rich?[0,.242,.476,.678,.888,1]:[0,.283,.539,.859,1];
      for(const t of rings){
        const curve=sin(t*3.372)*(.393+t)+.257*sin(t*8.28);
        const center=xyz(q,a,t*length,0,bend*curve);
        const w=width*(1.093-.656*t+.133*sin(7.27*t+k));
        const toe=sin(t*9.78+k)*.172*width;
        const h=lift*(1-t)*(.106+.894*(1-t))+.125*w+toe*t;
        const shade=(branch?.952:.903)+.083*sin(k+3.052*t);
        // 板根向上托住雨林树干，普通根颈在近地处压扁，顶棱偏向一侧。
        const ring=[],bias=.22*sin(k*3.467+t*2.93);
        const level=floor(center[0],center[1]);
        for(const x of rich?[-1,-.61,.073,.71,1]:[-1,-.29,.477,1]){
          const side=x+w*.019,edge=abs(x)===1;
          const v=xyz(center,a,0,0,(side+bias*(1-abs(side)))*w);
          const bottom=floor(v[0],v[1]),rise=edge?0:Math.sqrt(1-x*x);
          const crest=h*rise;
          v[2]=edge||t===1?bottom-.124:lerp(bottom,level,.46*rise)+crest-.141*t*t*t;
          const uphill=lift*(1.263-t)/(length*K);
          const lean=x*(flange?2.94:1.373),light=edge?.794:1.037-.094*x;
          const soak=clamp(.172+.563*t+.397*abs(x)-.18*sin(k-x*2.581+t*8.371));
          ring.push({p:v,n:norm(c*uphill-s*lean,s*uphill+c*lean,.97-abs(x)*.738),
            c:tone(mix(base,cove,.836*soak),light*shade)});
        }
        if(prev)for(let j=1;j<ring.length;j++){
          tri(m,prev[j-1],ring[j-1],ring[j],M.bark);
          tri(m,prev[j-1],ring[j],prev[j],M.bark);
        }
        prev=ring;
      }
    };
    for(let i=0;i<roots;i++){
      const a=angle+i*TAU/roots+(H(sd,i)-.5)*.763;
      // 一条主根驮住重心，次根绕石头斜走。可以在沟口露出一截又埋回土里。
      const long=i===0,buried=i===roots-1&&!flange;
      const reach=flange?2.733:long?4.31:buried?2.314:2.841;
      const d=min(1.713,rad*(reach+H(i,sd)*(long?1.521:1.751)));
      const w=rad*((long?.691:.433)+H(sd,i+8)*.318);
      const bend=rad*(.386+.548*H(sd,i+6))*(H(sd,i+13)<.5?-1:1);
      const start=xyz(p,a,rad*.541);
      const height=rad*(flange?5.71+1.996*H(sd,i+27):buried?1.66:2.027+1.151*H(sd,i+60));
      stem(start,a,d-rad*.541,w,height,bend,sd+i,false);
      if(!flange&&rad>.352&&i<2&&H(sd,4+i)>.274){
        const cutting=xyz(start,a,(d-rad*.541)*.419,0,bend*.802);
        stem(cutting,a+.748*(i%2?1:-1),.533*d,.476*w,rad*.572,-.433*bend,79+i,true);
      }
    }
  }
  // 林下幼藤先长整缘心形叶，较高的大叶才不对称地开裂。叶脉沿折面内部取点，边缘随叶面翻卷。
  function vineLeaf(m,p,a,size,c,sd,tropical){
    const curl=H(sd,71)*.32-.16,len=size*(.752+.274*H(sd,72));
    const width=size*(tropical?.411:.366)*(.941+.129*H(sd,73));
    const wide=size>.279,old=tropical&&size>.367;
    const light=mix(c,'#c5ca77',.247),deep=mix(c,'#163f39',.269);
    const bend=H(sd,179)*.289-.151,drop=.848+.184*H(sd,180);
    const point=(t,v,shade)=>{
      const w=sin(t*3.23),roll=v*v*(.103+.046*sin(7.3*t+sd));
      const x=len*(.422*t+.183*w-roll+.061*v*sin(t*4.7+sd));
      const z=(-drop*t+.107*w+v*(bend+.044*w)-.038*v*v)*K*size;
      const arc=a+v*(.386+.378*t)+t*curl;
      return {p:xyz(p,a,x,z,width*(v+curl*t*t)),n:norm(cos(arc),sin(arc),.413+.536*cos(3.15*t)+.103*v),
        c:mix(deep,light,shade)};
    };
    const root=point(0,0,.136),midrib=point(.384,0,.873),tip=point(1,0,.565+.395*H(sd,153));
    for(const side of [-1,1]){
      const size0=side*(.898+.138*H(sd,side)),roll=.065*(H(sd,side+394)-.5);
      const edge=(t,v,k)=>point(t+roll*v,v*size0,.034+.801*k+.071*H(sd,k+side));
      const rim=[root,edge(-.074,.312,.306)];
      if(wide)rim.push(edge(-.07,.576,.42));
      rim.push(edge(.047,.853,.531),edge(.238,1,.519));
      if(old&&H(sd,side+274)>.303){
        const gap=.277+.311*H(sd,side+11);
        rim.push(edge(.362,.958,.516),edge(.367,.799,.617),edge(.494,gap,.321),edge(.459,.886,.712));
      }
      rim.push(edge(.556,.819,.686),edge(.717,.552,.744));
      if(wide)rim.push(edge(.846,.261,.892));
      rim.push(tip);
      for(let i=1;i<rim.length;i++)tri(m,rim[i-1],rim[i],midrib,M.leaf);
      // 中脉窄到叶尖，侧脉只挑其中几个受光的折面，不画平行横杠。
      const vein=mix(c,'#becc73',.348),offset=size*.0096;
      const raised=q=>({p:add(q.p,offset*q.n[0],offset*q.n[1],offset*q.n[2]*K),n:q.n,c:vein});
      const R=raised(root),T=raised(tip),A=raised(midrib);
      const ride=(l,r,t,w,fade=0)=>({p:add(mid(mid(l.p,r.p,t),midrib.p,w),offset*cos(a),offset*sin(a),.23*offset),
        n:l.n,c:mix(vein,c,fade)});
      const j=rim.length-1;
      // 这一侧的脉连成一条，叶尖的颜色跟着叶片变淡。
      const B=ride(rim[1],rim[1],0,.918);
      const C=ride(rim[j-1],rim[j-1],0,.944);
      tri(m,R,B,A,M.leaf);tri(m,A,B,C,M.leaf);
      tri(m,A,C,{...T,c:tip.c},M.leaf);
      if(wide){
        const r=rim[2],s=rim[3];
        tri(m,A,ride(r,s,.231,.913),ride(r,s,.88,.117,.789),M.leaf);
        if(old)tri(m,A,ride(rim[j-3],rim[j-2],.14,.921),ride(rim[j-3],rim[j-2],.52,.174,.894),M.leaf);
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
    // 老树皮纵裂窄而弯曲，裂隙上缘朝阳发浅。白桦嫩皮上的横纹随表面着色。
    if(!birch)for(let j=0;j<(pine?14:25);j++){
      const i=H(sd,j)*n,t=.641+2.288*H(sd,j+51);
      const span=.056+H(sd,j+112)*.061;
      const h=.201*(.474+.751*H(sd,j+92));
      const c=tone(bark,j%5?.701:1.134);
      let previous;
      for(let u=0;u<=4;u++){
        const k=u*.5-1,thick=u===0||u===4?.073:.52+.381*H(sd+j,u);
        const center=(u%2?-.271:.313)+.337*sin(j+u);
        const point=sg=>at(i+span*(center+thick*sg),t+h*k,.008);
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
    // 多孔菌沿一道旧裂缝侧生。老菌的锈棕环带压暗，刚长出的薄缘暖白。
    // 树皮上先找同一处伤口，按真实高度错开各朵，避免在高树上排成等距的几层台阶。
    if((id==='forest'||id==='jungle')&&H(sd,113)>.307){
      const wet=H(sd,204),side=face+(.774+1.674*H(sd,134))*sign;
      const heave=skin[2][0].p[2]-skin[1][0].p[2],origin=1+(.51+1.092*H(sd,110))/heave;
      const colony=wet>.69?4:wet>.392?2:wet>.144?3:1;
      const chestnut=H(sd,207)>.642;
      const heart=chestnut?'#683f36':'#55403c',wine=chestnut?'#9e5d3c':'#84614c';
      const young=chestnut?'#cd8651':'#ae825c';
      for(let k=0;k<colony;k++){
        const seed=sd*5+k,offset=[0,.527,-.553,.138][k];
        const u=side+offset*(.82+.413*H(seed,108))*sign;
        const h=origin+([0,.265,-.197,-.518][k]+.08*(H(seed,308)-.5))/heave;
        const p=at(u,h,-.017),normal=at(u,h,.22),a=Math.atan2(normal[1]-p[1],normal[0]-p[0]);
        const s=(.252+.117*H(sd,9))*[1,.564,.473,.712][k]*(.869+.277*H(seed,52));
        const span=2.48+.85*H(seed,141),lean=.414*(H(seed,72)-.5),w=.741+.369*H(seed,82);
        const n=k?8:13,tint=H(seed,333);
        const top={p:xyz(p,a,0,.323*s),n:[0,0,1],c:heart};
        const base={p:xyz(p,a,0,-.418*s),n:[0,0,-1],c:'#80624b'};
        let prev;
        for(let j=0;j<=n;j++){
          const t=j/n-.5,b=t*span;
          const knot=H(seed,j+125),flute=sin(b*6.31+seed*.32),rise=sin(b*5.71+sd)*.098+.053*knot+t*lean;
          const breadth=(.793+.153*cos(b+.421)+.064*flute+.081*knot);
          const rim=(r,z,lift,c)=>{
            const d=r*s*breadth,angle=a+b;
            const q=xyz(p,a,d*cos(b),s*(z+rise*r),w*d*sin(b));
            return {p:q,n:norm(cos(angle)*lift,sin(angle)*lift,1-.396*lift+.181*flute),c:tone(c,.878+.127*knot+.04*flute)};
          };
          const A=rim(.43+.071*flute,.33,.106,mix(wine,heart,.331*tint));
          const B=rim(.741+.063*knot,.168,.617,mix(wine,young,.554+.176*flute));
          const C=rim(.904,.114,.451,mix(wine,heart,.148));
          const D=rim(1,.046,1.548,mix('#ecd5a8','#c99b6b',tint*.74));
          const E=rim(.953,-.094,1.661,'#e3c89c');
          E.n=norm(E.n[0],E.n[1],-.892);
          const row=[top,A,B,C,D,E,base];
          if(prev)for(let i=1;i<row.length;i++){
            if(i!==1)tri(m,prev[i-1],prev[i],row[i-1],M.flat);
            if(i!==row.length-1)tri(m,row[i-1],prev[i],row[i],M.flat);
          }
          if(!j||j===n)for(let i=1;i<row.length-1;i++)tri(m,base,row[i],row[i-1],M.flat);
          prev=row;
        }
      }
    }
  }
  // 垂柳沿细枝分布披针叶，雨林气根在向光处偶尔抽出宽叶。
  // 水气蒸腾时的雨林有攀枝、心叶和贴着气根的小白花。将粗折线换成两侧
  // 各有扭转的悬链，并控制最下端，绕到树前不会把眼睛埋进一整张叶片。
  function rootlet(m,p,a,r,h,tint,sd,willow){
    const start=m.w.length,n=willow?8:11,tau=H(sd,7)*TAU;
    const at=t=>xyz(p,a,r*(.041*t+.421*(1-Math.exp(-t*6.17)))+.064*sin(4*t+tau)*t,
      -h*(.877+.123*t)*t,.178*sin(5.394*t+tau)*t-.115*sin(tau)*t);
    const stalk=[];
    for(let j=0;j<=n;j++)stalk.push([...at(j/n),lerp(.015,.006,j/n)]);
    tube(m,stalk,willow?'#617053':'#566041',M.leaf,3);
    for(let j=1;j<n;j+=willow?1:2){
      const root=stalk[j],dir=a+2.399*j;
      const s=(.189+.116*H(j,sd))*(1-.241*j/n);
      const green=mix(tint,willow?'#9aa957':'#819957',.187+.274*H(j+14,sd));
      if(willow){
        broadLeaf(m,root,dir,s*.79,-s*3.366,s*.192,s*.064,sd+j,tone(green,.674),tone(green,1.109),outline.willow,M.leaf);
      }else{
        const q=xyz(root,dir,.047,-.031);
        beam(m,root,q,.009,'#537044',M.leaf,.007,3);
        vineLeaf(m,q,dir,s,green,sd+j,true);
        if(j===5&&H(sd,22)<.549){
          const center=xyz(root,dir+2.967,.063,-.064);
          beam(m,root,center,.011,'#47644d',M.leaf,.006,3);
          for(let k=0;k<5;k++){
            const b=k*TAU/5;
            m.quad(center,xyz(center,b-.584,.037,.035),xyz(center,b,.084,.023),xyz(center,b+.594,.043,.057),
              k%2?'#c9bbac':'#e3d7aa',M.flat);
          }
          m.ball(...add(center,0,0,.035),.016,.043,'#bf7954',M.flat,3,4);
        }
      }
    }
    flex(m,start,p,h/K+.266,willow?.427:.338);
  }
  // 同一簇的老叶、小叶、嫩芽按相同光向分层。远侧树冠继续用原有的轻网格。
  function vergeLeaf(m,p,a,len,rise,sd,start,end,shape){
    const branch=[p,xyz(p,a,len*.533,rise*.536+len*.24),xyz(p,a,len,rise)];
    const stem=mix(start,'#514b36',.287);
    for(let i=0;i<2;i++){
      const root=branch[i],tip=branch[i+1];
      beam(m,root,tip,len*(.022-i*.006),stem,M.leaf,len*(.009-i*.004),3);
      const pair=mid(root,tip,.472+.311*H(i,sd));
      for(const j of [-1,1]){
        const dir=a+j*(.741+.382*H(sd+j,i)),w=len*(.409+.112*H(sd+i,j));
        const hue=mix(start,end,.537+.355*H(i+j,sd));
        const n=i>0&&j>0?shape:outline.oval;
        broadLeaf(m,pair,dir,w,rise*.239-len*(.124+.473*H(i,sd+j)),w*.369,w*.216,
          sd+5*i+j,tone(start,1.057),hue,n,M.leaf,true);
      }
    }
    const q=branch[2],w=len*.294;
    broadLeaf(m,q,a+.187,w,w*.911,w*.337,w*.231,sd,end,tone(end,1.163),outline.oval,M.leaf,true);
  }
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
      // 垂枝用连续的实心细梗，不借用缩到一个点的冠内叶柄。
      beam(m,last,q,willow?.016:.021,c,M.leaf,willow?.014:.019,3);
      if(willow||H(sd,i+23)>.212){
        const p=mid(last,q,H(i,sd+2)),side=i%2?1:-1;
        const reach=(willow?.224:.328)*(.573+.872*H(sd,i+47));
        const a=angle+side*(.684+H(sd,i+17));
        const length=reach*(willow?4.011:2.178);
        broadLeaf(m,p,a,reach,-length,reach*(willow?.339:.548),reach*.23,
          sd*17+i,tone(tint,.833),tone(tint,1.097),willow?outline.willow:outline.oval,M.leaf,true);
      }
      last=q;
    }
    flex(m,begin,branch,len/K+.247,willow?.53:.364);
  }
  function bough(m,p,sp,h,span,sd,o,floor,id){
    const birch=sp==='birch',tropic=sp==='jungle',flat=sp==='acacia',lake=id==='lake'&&!birch&&H(sd,82)>.24;
    const autumn=o.season==='autumn',frost=o.snowy||o.season==='winter',bloom=o.season==='spring';
    const broadleaf=id==='forest';
    const bark=broadleaf?(birch?'#e0dac5':'#725647'):id==='savanna'?'#84513e':id==='jungle'?'#705f4e':
      birch?'#e7e1c9':flat?'#875338':tropic?'#786344':'#846047';
    // 同一片林子用叶种区分冷暖。迎风侧透一点天色，树干背光处留下烟青。
    const fleck=H(sd,72);
    const color=frost?'#93a5a2':
      broadleaf&&autumn?(birch?'#dbb34a':fleck>.57?'#c76a42':fleck>.27?'#d39748':'#8d8c53'):
      id==='forest'?(birch?bloom?'#adc05d':'#91ad5e':bloom?fleck>.4?'#7da659':'#608562':fleck<.4?'#456d56':'#6c8e51'):
      id==='savanna'?(fleck>.6?'#939854':'#9c9c4d'):
      id==='jungle'?(fleck>.66?'#6e954b':fleck>.32?'#438456':'#346f5a'):
      autumn?(birch?'#edb939':H(sd,72)>.57?'#d16636':'#d79938'):
      id==='coffee'?(p[1]<13?H(sd,72)>.5?'#6d9d77':'#7fa884':'#3e8552'):
      tropic?(H(sd,72)>.6?'#539645':'#3b8753'):flat?'#a1a347':lake?'#88af69':
      id==='academy'&&!birch?(bloom?'#efacbe':H(sd,72)<.45?'#798ba7':'#82aa89'):
      birch?(bloom?'#b3c960':'#95b54f'):bloom?'#8cba5b':H(sd,72)<.4?'#508856':'#669844';
    const a0=TAU*H(sd,2),rad=min(birch?.32:tropic?.57:.51,h*(birch?.0145:.022));
    const reach=o.glade?3.67:span*(birch?.57:1),lean=min(reach*.29,(.3+.58*H(sd,1))*(flat?1.5:1));
    const start=xyz(p,a0,0,-.54),base=xyz(p,a0,lean*.03,1.16),fork=xyz(p,a0,lean*.49,h*(flat?.38:.52),.24*sin(sd));
    const neck=xyz(p,a0,lean*.82,h*.69),head=xyz(p,a0,lean,h*.94,lean*.25);
    const close=p[1]>27&&p[0]>13&&p[0]<36&&!['garden','farm','orchard','pasture','coffee'].includes(id);
    const atGate=id==='lake'&&p[0]>14&&p[0]<26&&p[1]<6;
    const skin=close||atGate?[]:null;
    const stem=[[...start,rad*1.522,birch?mix(bark,'#473b2f',.86):tone(bark,.667)],[...base,rad*1.099],[...mid(base,fork,.49),rad*.951],
      [...fork,rad*.79],[...neck,rad*.56],[...head,rad*.12]];
    if(!birch)stem.flute=sd*.763+.12;
    tube(m,stem,bark,M.bark,birch?10:12,birch?.025:.104,false,skin);
    rootFan(m,p,rad,a0,bark,sd,floor,tropic);
    if(o.snowy||tropic||id==='forest'||id==='lake')footing(m,p,rad,a0,sd,floor,o.snowy);
    if(close||atGate)climb(m,skin,sd,sp,o.season,frost,id,bark,o.view);
    // 白桦的横皮孔直接在树皮着色，仰看或贴近时不再有暗色的凸起碎片。
    const kind=lake?'willow':sp;
    // 门廊、湖岸与主坡中央保留完整叶序，山脊和海角外沿减少短枝分叉。
    const near=p[1]>22&&p[0]>8&&p[0]<39||p[1]>12&&p[0]>15&&p[0]<32;
    const fringe=id==='forest'&&birch&&!near;
    const count=near?(birch?6:flat?5:tropic?7:6):(tropic?6:5);
    const refine=close||near&&(id==='forest'||id==='academy')||id==='coffee'&&p[1]>29;
    const young=!flat&&(id==='jungle'||id==='forest'||id==='academy'||id==='lake')&&near;
    for(let k=0;k<=count;k++){
      const a=a0+k*2.4+H(sd,k)*.53,t=k/count,last=k===count;
      const origin=last?neck:mid(fork,neck,t);
      const layer=flat?.83+.09*H(sd,k+37)+.07*t:.69+.25*t+(H(sd,k+37)-.5)*.16;
      const d=last?0:reach*(.41+.32*H(sd,k+11))*(flat?1.06:1-t*.29);
      const tip=last?head:xyz(origin,a,d,h*(layer-lerp(flat?.38:.52,.69,t)));
      const bend=add(mid(origin,tip,.53),.23*cos(a+1),.18*sin(a+1),-h*(flat?.039:.055));
      if(!last){
        const limb=crownFork(m,origin,bend,tip,rad*.49,.043,bark,o.snowy?5:4);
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
          else spray(m,sprout,leafScale*.557,height*.602,tone(tint,.947),sd*7+k,true,false,kind,a-.95,false,young&&p[1]>31);
        }
        if(o.snowy){
          loadSnow(m,[[...node,rad*.22],[...mid(node,sprout),rad*.11+.0135],[...sprout,.027]],sd+k,true);
          m.stem(sprout,xyz(sprout,a-.7,.31,.72),.042,.008,bark,M.bark,4);
        }
      }
      if(frost)winterSprig(m,tip,a,leafScale,height*.842,sd*13+k,bark,!near,birch,o.snowy);
      else{
        const lite=near?tropic&&k%2===0:!fringe||k%2===1;
        const silk=young&&(o.glade||k===0||k===1||close||p[1]>31);
        const leaf=silk?mix(tint,birch?'#a5b28a':tropic?'#82ab84':'#789a7f',autumn?.03:.237):tint;
        spray(m,tip,leafScale,height,tone(leaf,.9+.18*H(sd,k+18)),sd*13+k,lite,false,kind,a,refine,silk);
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
          if(young&&close){
            const depth=min(len,tip[2]-p[2]-(lake?6.83:8.62));
            if(depth>.727)rootlet(m,tip,a+j*2.381,leafScale,depth,tone(tint,.937),seed,lake);
          }else hanging(m,tip,a+j*2.381,leafScale,len,lake,tone(tint,.861),seed);
        }
      }
    }
  }
  // 冷杉的末级侧枝沿承重的中轴生长，叶尖外翻，侧轮廓上错开两簇长短。
  function needles(m,p,a,len,rise,width,sd,base,tip,mat=M.leaf,detail=false){
    const x=cos(a),y=sin(a),slope=rise/(len*K),curve=.12+.175*H(sd,281);
    const twist=.496*(2*H(sd,182)-1),mist=mat===M.snow;
    const style=Math.floor(H(sd,119)*4),direction=H(sd,43)>.5?1:-1;
    const width0=width*(mist?.824:1.378),depth=mist?.19:.63;
    const vertex=(t,v,u,s,lit)=>{
      const f=t*(1-t),bend=.157*len*twist*t*t,roll=v*twist;
      const d=.36*curve*(2*t-1)-slope*.742,w=v*.497-twist*.42;
      return {p:t===0?p:xyz(p,a,len*t,rise*t+len*curve*(.903*t**4-1.39*f)+
        width0*(roll-depth*abs(v))*(.816+.36*t),v*width0+bend),
        n:norm(x*d-y*w,y*d+x*w,.962),c:mix(base,tip,lit),uv:[direction*u,s]};
    };
    const face=(u,v,w)=>{
      tri(m,u,v,w,mist?M.leaf:mat);
      m.crownUV(style,u.uv,v.uv,w.uv);
    };
    const root=vertex(0,0,0,0,.167),midrib=vertex(.43,0,0,.459,.626);
    const end=vertex(1,0,0,1,.99);
    for(const sg of [-1,1]){
      const k=H(sd,173+sg),b=H(sd,78+sg);
      const a=vertex(.126+.084*k,sg*(.739+.157*k),sg,.143,.28+.174*b);
      const c=vertex(.697+.113*b,sg*(.567+.187*b),sg,.793,.689+.225*k);
      face(root,a,midrib);
      if(detail){
        const f=vertex(.426+.062*b,sg*(.942+.179*k),sg,.456,.391+.298*k);
        face(midrib,a,f);face(midrib,f,c);
      }else face(midrib,a,c);
      face(midrib,c,end);
    }
  }
  // 承雪处在真实分杈点。迎风侧露出针尖，另一侧顺着斜伸的细枝压低。
  // 横截面收回枝下，雪不沿整根主枝抹成一条硬脊。
  function firSnow(m,axis,a,len,spread,sd,k,forks){
    const x=cos(a),y=sin(a),bright='#eff5f7',shadow='#94afc7';
    const second=k<2&&H(sd,307)>.538;
    const n=k===0?10:9;
    for(let j=0;j<=(second?1:0);j++){
      const s=sd+223*j,side=H(s,51)>.5?1:-1;
      const t0=second?.282+.338*j:.294+.338*H(s,135);
      const closest=sg=>forks.reduce((best,f)=>f.side===sg&&(!best||abs(f.t-t0)<abs(best.t-t0))?f:best,null);
      const left=closest(-1),right=closest(1);
      const t=.37*t0+.315*(left.t+right.t),core=axis(t);
      const R=len*(second?.089:.106)*(.927+.277*H(s,211));
      const depth=min(1.243,R*1.781)*(.572+.349*H(s,317));
      const lean=side*.164,phase=TAU*H(s,321),salt=.875+.245*H(s,74);
      const peak={p:xyz(core,a,-R*.081,depth*.927,R*lean),n:norm(-x*.184,-y*.184,1),c:bright};
      const low={p:add(core,0,0,-.153*depth),n:[0,0,-1],c:shadow};
      // 从下沿叉出的针簇托着雪团，即便贴近枝下仰望，仍能看清相同的木质分杈。
      for(const arm of [left,right]){
        const len=min(R*1.68,arm.L*.827);
        const angle=arm.dir+.413*arm.side;
        const color=arm.side===side?'#90b3b2':'#a1c0bf';
        needles(m,core,angle,len,-.861*len+.37*arm.drop*len/arm.L,R*.614,
          s+37*arm.side,'#30585a',color);
      }
      let prev;
      for(const [r,z,nz] of [[.589,.812,.834],[1,.388,.018],[.796,.031,-.638]]){
        const ring=[];
        for(let i=0;i<n;i++){
          const u=phase+TAU*(i+.192*H(s,i+97))/n;
          const f=cos(u),g=sin(u),arm=g>0?right:left;
          const width=min(spread*.296,arm.L*.492,R*1.213);
          const bulge=.985+.099*cos(3*u+phase)+.062*sin(5*u-s)+.083*side*g;
          const offset=width*g*r*bulge;
          const along=R*f*r*salt*bulge+abs(offset)*cos(arm.dir-a)*.571;
          const rest=axis(clamp(t+along/len));
          const drop=arm.drop*abs(offset)/arm.L*.577;
          const loft=depth*(z+.103*(H(s,i+39)-.5)+.063*g*side-.055*f);
          ring.push({p:xyz(rest,a,0,loft+drop,offset+width*lean*(1-r)),
            n:norm(x*f*r-y*g*r,y*f*r+x*g*r,nz-.17*g*side-.09*f),
            c:mix(shadow,bright,clamp(z+.224-.154*g*side+.103*sin(s+u)))});
        }
        for(let i=0;i<n;i++){
          const l=(i+1)%n;
          if(!prev)tri(m,peak,ring[i],ring[l],M.snow);
          if(nz<-.5)tri(m,low,ring[l],ring[i],M.snow);
        }
        if(prev)strip(m,ring,prev,M.snow);
        prev=ring;
      }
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
    // 只有离线导出器收集剖面和侧枝。行车远景也沿原树的低枝、枝肩与上翘嫩梢。
    const sheet=m.firSurvey?.(p);
    const near=shore||lane||p[1]>27&&p[0]>11&&p[0]<39,skin=near||sheet?[]:null;
    tube(m,[[...add(p,0,0,-.4),1.48*r,'#5f483c'],[...trunk(.2),r],[...trunk(.54),.75*r,'#885f4c'],
      [...trunk(.8),r*.41],[...trunk(1),.032,'#6f4e3e']],'#805b45',M.bark,10,.095,false,skin);
    if(sheet){sheet.bark=skin;sheet.base=m.w.length;}
    rootFan(m,p,r,a0,'#825e47',sd,floor);
    if(snow||id==='forest'||id==='lake')footing(m,p,r,a0,sd,floor,snow);
    if(near){
      const sw=m.sway;m.sway=.001;
      climb(m,skin,sd,'pine',o.season,snow,id,'#805b45',o.view);
      m.sway=sw;
    }
    if(sheet)sheet.crown=m.w.length;
    const sun=snow?'#aecbb7':spring?'#c9dd79':'#a7c779';
    for(let k=0;k<7;k++){
      const start=.269+.098*k+lane*.137*max(0,1-k*.25),branches=7-Math.floor(.616*k);
      for(let j=0;j<branches;j++){
        const seed=sd*39+k*7+j,a=a0+j*TAU/branches+k*2.149+H(seed,6)*.46;
        const edge=shore*clamp(.91+.71*cos(a-toLake));
        const clear=edge*max(0,1-k*.174);
        const P=trunk(start+.079*H(seed,1)+.29*clear);
        const weight=snow&&H(seed,51)>(k<3?.371:.48);
        const len=span*(.766+H(seed,3)*.371)*(1-k*.116)*(1-.128*clear),b=TAU/(branches*2);
        const lift=h*(.078+.083*H(seed,4)),sign=H(seed,5)>.5?1:-1;
        const flexion=weight?.118+.156*H(seed,139):0;
        const axis=t=>xyz(P,a,len*t,lift*(.827*t*t-1.177*t)+len*.308*t**4-len*flexion*t+h*.0187*max(0,k-3)*t,
          sign*.117*sin(t*3.14));
        const end=axis(1),joint=axis(.589);
        if(k<3)tube(m,[[...P,.071],[...joint,.048],[...end,.012]],'#644936',M.bark,4);
        // 每根侧枝都在实体木枝的两段折线上取根，避免主枝弯折时悬空。
        const spine=t=>t<.589?mid(P,joint,t/.589):mid(joint,end,(t-.589)/.411);
        const begin=m.w.length,spread=len*sin(b);
        const forks=weight&&k<3&&(k===0||H(seed,49)>.249)?[]:null;
        const deep=tone(color,.792+k*.034),light=mix(color,sun,.315+k*.044);
        const midtone=mix(deep,light,.447),T=norm(-cos(a)*.116,-sin(a)*.116,1);
        const root={p:P,n:T,c:deep},tip={p:end,n:T,c:light};
        // 窄脊将左右侧枝连到木质主枝。靠下层的长枝分叉较多，顶层收拢成顶芽。
        for(const side of [-1,1]){
          const ridge={p:xyz(joint,a,0,-len*.087,side*spread*.361),
            n:norm(-sin(a)*side*.681,cos(a)*side*.681,.754),c:midtone};
          const crest={p:joint,n:T,c:tone(midtone,1.18)};
          const plane=seed%4;
          tri(m,root,ridge,crest,M.leaf);
          m.crownUV(plane,[0,0],[side,.56],[0,.56]);
          tri(m,crest,ridge,tip,M.leaf);
          m.crownUV(plane,[0,.56],[side,.56],[0,1]);
          const count=k<3?near&&k===0?5:4:k<5?3:2;
          for(let i=0;i<count;i++){
            const key=seed*17+2*i+(side>0?1:0);
            const t=.061+.775*(i+.081+.421*H(key,79))/count;
            const origin=spine(t),L=spread*(.553+.399*sin(t*3.631))*(.741+.491*H(key,8));
            const dir=a+side*(1.42-.841*t+.257*(H(key,7)-.5));
            const drop=L*((weight?-1.598:-1.412)+.627*t+.823*H(key,81));
            const width=len*(.309+.113*H(key,14))/count;
            const tint=mix(midtone,light,.418+.578*H(key,43));
            needles(m,origin,dir,L,drop,width,key,deep,tint,M.leaf,near?k<3:k===0&&i%2===0);
            if(forks)forks.push({side,t,L,drop,dir});
            // 背风面下缘有几簇下垂的短穗，与同一着生点的主穗交叉，仰看仍能见到针丛。
            if(weight&&k<4&&i>0&&i<count-1&&H(key,417)>.268){
              needles(m,origin,dir+side*.361,L*.671,drop*.812-L*.447,width*.847,
                key+43,deep,mix(tint,'#b3ced7',.381));
            }
          }
        }
        const head=spine(.656);
        needles(m,head,a+.114*sign,len*.497,end[2]-head[2]-.073*len,spread*.227,seed,deep,light,M.leaf,true);
        sheet?.arms.push({base:P,joint,end,a,len,first:begin,last:m.w.length,k});
        if(forks)firSnow(m,spine,a,len,spread,seed,k,forks);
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
      sheet?.tips.push({base,a,len,first:begin,last:m.w.length,k:7});
      if(frost)needles(m,base,a+.146,len*.883,rise*.934+.115,len*.267,seed+13,
        '#6f939f','#c7dbe2',M.snow);
      flex(m,begin,base,len+.183,frost?.109:.249);
    }
    if(sheet)sheet.limit=m.w.length;
  }
  // 椰树先朝光弯曲再向上抽梢。叶肋贯通，羽片从弧线上连续分出。
  // 枝条按叶序绕冠心展开。椰子的羽片逐根下垂，蕉叶沿侧脉开裂，沙漠椰枣的叶刺更短也更挺。
  function palm(m,p,h,span,sd,floor,id){
    const coast=id==='sea'||id==='beach',date=id==='desert',plantain=!coast&&!date&&H(sd,401)>.264;
    const a0=H(sd,51)*TAU,bend=min(1.94,h*(.04+.088*H(sd,44))),rad=min(.31,h*.016);
    const at=t=>xyz(p,a0,bend*t*t*(2.6-1.6*t),h*t,sin(t*3.14)*.2);
    // 蕉是包叠叶鞘，海椰有细叶痕，枣椰才留下粗厚菱形叶基。没有乔木的外伸板根。
    const wood=plantain?'#70764b':date?'#846048':mix('#776253','#8d7560',H(sd,14));
    const n=plantain?12:date?8:coast?9:8,rows=[];
    const rings=plantain?7:date?7:coast?min(15,max(8,Math.round(h*.714))):9;
    function section(t,index,scar=0){
      const q=at(t),point=t<0?add(p,0,0,h*t):q;
      const lower=at(t-.01),upper=at(t+.01),z=h*.02;
      const c=plantain?mix(wood,'#a2a96a',.714*t*t):
        date?mix('#876e57','#53412f',.22+.53*t):
        mix(wood,'#d5bd9a',.26+.188*H(sd,index+65)+.112*sin(t*3));
      const r=rad*(.986-(plantain?.242:.307)*t+.322*Math.exp(-max(t,0)*6));
      const ring=[],step=TAU/n;
      for(let j=0;j<n;j++){
        const b=H(sd,j+483),v=H(sd,j+164),d=H(index+j*6,sd);
        const a=a0+step*(j+.098*(v-.5)+(plantain?.761*t:0)+(date&&(index&1)?.5:0));
        const C=cos(a),S=sin(a),dh=(upper[0]-lower[0])*C+(upper[1]-lower[1])*S;
        const k=plantain?sin(j*2.094+sd)*.036:date?(d-.5)*.071:(b-.5)*.056;
        const size=r*(1+k+scar*.027);
        const offset=t<=0||t>=1?0:plantain?.064*sin(a*3+index):
          date?.094*(d-.5):.071*sin(a+index*1.543)+.043*(v-.5);
        const f=plantain?.82+.26*v+(j%4===1?.14:j%4===0?-.14:0):
          date?.74+.169*d:(.94+.11*b)*(scar?.791:1.057);
        const aN=a+(plantain?.162*(j%4===1?1:-.4):.039*(b-.5));
        const x=xyz(point,a,size,offset);
        ring.push({p:x,n:norm(cos(aN),sin(aN),-dh*K/z+(scar?.078:0)),c:tone(c,f)});
      }
      rows.push(ring);
    }
    section(-.481/h,-1);
    for(let i=0;i<=rings;i++){
      const f=i/rings,t=f+.098*f*(1-f);
      section(t,i);
      if(!plantain&&!date&&i<rings)section(t+.083/rings,i,1);
    }
    section(1+.406/h,rings+1);
    const collar=rows.at(-1);
    if(date){
      // 上一圈相差半个叶基，枯叶基两侧棱角较深，底边已经被风沙磨圆。
      for(let i=1;i<rows.length-1;i++)for(let j=0;j<n;j++){
        const k=(j-((i-1)&1)+n)%n,A=rows[i-1][j],B=rows[i][k],C=rows[i+1][j],D=rows[i][(k+1)%n];
        const f=H(i+38,sd+17*j);
        const E={p:add(mid(A.p,C.p),A.n[0]*(.028+.012*f),A.n[1]*(.028+.012*f),.054),
          n:norm(A.n[0],A.n[1],A.n[2]+.183),c:mix('#8c6849','#c1a073',f*.826)};
        tri(m,A,D,E,M.bark);tri(m,A,E,B,M.bark);tri(m,B,E,C,M.bark);tri(m,C,E,D,M.bark);
        if(i===1)tri(m,A,rows[0][(j+1)%n],D,M.bark);
        if(i===rows.length-2)tri(m,C,D,collar[(j+1)%n],M.bark);
      }
    }else for(let i=1;i<rows.length;i++)strip(m,rows[i-1],rows[i],M.bark);
    if(plantain){
      // 撕开的叶鞘只悬在已有包边处。老鞘垂向地面，颜色由青转赭。
      for(let k=0;k<3;k++){
        const j=k*4+1,i=2+Math.floor(H(sd,k+92)*5);
        const A=rows[i][j],B=rows[i][j-1],C=rows[i-1][j];
        const tip=(R,s,r,w)=>({p:add(R.p,R.n[0]*r,R.n[1]*r,-s),n:R.n,c:mix('#827249','#c7a978',w)});
        const d=tip(C,.146,.056,.23),e=tip(rows[i-1][j-1],.046,.028,.436);
        const f=tip(C,.514+.871*H(sd,k+52),.097,.632);
        tri(m,A,B,e,M.bark);tri(m,e,d,A,M.bark);tri(m,d,e,f,M.bark);
      }
    }
    const roots=plantain?8:7;
    for(let j=0;j<roots;j++){
      const a=a0+j*TAU/roots+.283*H(sd,j+236),l=rad*(1.461+1.165*H(sd,j+893));
      const base=xyz(p,a,.763*rad,.293+.329*H(sd,j)),b=xyz(p,a,l*.655),e=xyz(p,a,l,0,.064*sin(sd+j));
      b[2]=floor(b[0],b[1])+.081;e[2]=floor(e[0],e[1])-.135;
      const r=rad*(.169+.118*H(sd+38,j));
      tube(m,[[...base,r],[...b,r*.748],[...e,r*.387]],tone(wood,.64+.267*H(sd,j+113)),M.bark,3);
    }
    const top=at(1),w=m.sway,apex={p:add(top,0,0,.476),n:[0,0,1],c:tone(wood,.682)};
    for(let i=0;i<n;i++)tri(m,collar[i],collar[(i+1)%n],apex,M.bark);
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
      // 果梗从叶腋向外折下，几根小梗上长出的果实有不同成熟度。
      const stalk='#93704a',pitch=H(sd,221);
      for(let k=0;k<2;k++){
        const a=a0+k*2.399,q=xyz(top,a,.638,-1.084-.293*H(sd,k+34));
        tube(m,[[...top,.043],[...xyz(top,a,.451,-.173),.036],[...q,.033]],stalk,M.bark,3);
        for(let j=0;j<3;j++){
          const b=a+j*2.399,tip=xyz(q,b,.157,-.723-.413*H(j,sd+k));
          beam(m,q,tip,.019,stalk,M.bark,.011,3);
          for(let d=0;d<2;d++){
            const stem=mid(q,tip,d?.964:.413),r=.083+.014*H(sd,k*3+j+d+178);
            const col=mix('#9c4931','#cb8942',.138+.51*pitch+.29*H(sd,d*3+j));
            const up={p:stem,n:[0,0,1],c:tone(col,.71)},low={p:xyz(stem,b,r*.472,-r*4.213),n:[0,0,-1],c:tone(col,.641)};
            const axis=mid(up.p,low.p),ring=[];
            for(let v=0;v<5;v++){
              const t=b+v*TAU/5;
              ring.push({p:xyz(axis,t,r),n:[cos(t),sin(t),0],c:tone(col,1+.14*cos(t-a))});
            }
            for(let v=0;v<5;v++){
              const A=ring[v],B=ring[(v+1)%5];
              tri(m,A,B,up,M.flat);tri(m,A,low,B,M.flat);
            }
          }
        }
      }
    }
    const count=(plantain?11:date?16:coast?13:12)+Math.floor(H(sd,251)*3);
    for(let j=0;j<count;j++){
      const seed=sd*23+j,tier=(j+.17*H(seed,41))/count,old=tier<.115;
      const a=a0+j*2.399963+.32*H(seed,93),D=cos(a),E=sin(a);
      // 同侧受过风的叶先倒，只让最下层的叶轴折垂。冠顶嫩叶仍收在梢心。
      const wave=sin(a-a0-.68),gust=H(seed,137),rank=clamp(tier+.077*wave+.092*(gust-.5));
      const age=1-rank,turn=TAU*H(seed,159),furl=clamp((rank-.726)*3.19);
      const L=span*(.714+H(sd,10+j)*.289)*(plantain?old?.624:tier>.82?.763:1:old?.783:1.064-.201*furl);
      const limp=min(1,max(.32,(h-7.07)/(L*2.961)));
      const dy=date?4.253*rank-1.681:4.492*rank-2.342;
      const up=plantain?(tier-.718)*L*(old?2.43:2.09):L*dy*(dy<0?limp:1);
      const arch=L*(.513+.362*H(seed,71))*(plantain?1:date?.831+.237*rank:.931+.327*sin(rank*3.43));
      const spread=1.027-.545*age**4-.391*furl+.108*(gust-.5);
      const curve=.063*sin(turn)+wave*(.05+.093*age);
      const hue=plantain?mix('#215242','#296047',H(sd,23)):date?'#415e56':coast?mix('#23594f','#325c47',H(sd,25)):'#325a4b';
      const fading=old&&(date||coast)&&j>0;
      const color=fading?mix(hue,'#897846',.196+.371*H(seed,81)):
        old?mix('#705345','#ba9051',H(seed,81)*.613):
        mix(hue,plantain?'#729443':date?'#91ab77':'#729651',tier*.486+.17*H(seed,83));
      const bright=mix(color,old?'#c49364':'#b6b463',plantain?.389:.298);
      const q=add(top,0,0,(tier-.35)*.483);
      const wind=(coast?.219:.133)*sin(sd+j*2.399),scale=H(seed,17);
      const curved=coast||date;
      const n=old?(plantain?6:curved?19:8):plantain?9:curved?21:10,center=[],rib=[],positions=[];
      // 陡岸上老梢易擦头。只抬迎坡的整片叶轴，入鞘的第一小段保持原位。
      const reach=max(.001,L*(plantain?1:spread));
      const turnAt=(x,y)=>clamp(((x-q[0])*D+(y-q[1])*E)/reach-.116);
      let lift=0;
      const vertex=(p,n,c)=>{
        if(tier<.49&&p[2]-q[2]<-.094){
          const t=turnAt(p[0],p[1]);
          if(t>.117)lift=max(lift,(floor(p[0],p[1])+7.571-p[2])/(t*(2-t)));
        }
        return {p,n,c:rgb(c)};
      };
      function clearBank(){
        if(lift<=0)return;
        for(let k=begin*3;k<m.p.length;k+=3){
          const t=turnAt(m.p[k]-m.ox,m.p[k+1]-m.oy);
          if(t<=0)continue;
          m.p[k+2]+=lift*t*(2-t);
          const g=2*lift*(1-t)*m.n[k+2]/(K*reach);
          const n=norm(m.n[k]-D*g,m.n[k+1]-E*g,m.n[k+2]);
          m.n[k]=n[0];m.n[k+1]=n[1];m.n[k+2]=n[2];
        }
      }
      for(let i=0;i<=n;i++){
        // 羽片沿主轴分束。风压最长的一段略向下弯，疏密的变化在叶轴两侧连续。
        const b=plantain||!i||i===n?0:(curved?.246:.163)*sin(turn+i*1.094)+.099*(H(seed,i+178)-.5);
        const t=(i+b)/n,slope=(up+arch*3.02*cos(3.02*t))/(L*K);
        const p=plantain?xyz(q,a,L*t*(1.119-.119*t),up*t+arch*sin(t*3.02),wind*L*t*t):
          xyz(q,a,L*spread*t*(1.293-.293*t),up*t+arch*sin(t*3.02),
            L*t*(wind*t+curve*sin(3.42*t)));
        positions.push(t);
        const width=min(rad*.379,.017*L)*(1-t*.916);
        const N=norm(-D*slope,-E*slope,1);
        center.push(p);
        rib.push([vertex(xyz(p,a,0,0,-width),N,bright),vertex(xyz(p,a,0,0,width),N,tone(color,.798+.179*t))]);
      }
      const begin=m.w.length;
      // 叶柄下侧构成凹槽，凹槽下缘在茎心内生根。上扬的各侧根点与实际中脉共用。
      const socket=vertex(xyz(q,a,rad*.223,-.386-.231*(1-tier)),[D,E,0],
        mix(wood,color,tier*.518));
      const under=vertex(add(center[1],0,0,-.075),[D,E,0],tone(color,.721));
      for(let k=0;k<2;k++){
        const A=rib[0][k],B=rib[1][k];
        tri(m,socket,A,B,M.leaf);tri(m,socket,B,under,M.leaf);
      }
      for(let i=0;i<n;i++){
        const [A,B]=rib[i],[J,O]=rib[i+1];
        tri(m,A,B,J,M.leaf);tri(m,J,B,O,M.leaf);
      }
      for(let side=0;side<=1;side++){
        // 叶肉和柄共用整条中脉边，风权相同。蕉叶只在受损处由叶缘顺脉开裂。
        const sg=side?1:-1;
        if(plantain){
          const limb=(i,tear=0)=>{
            const t=i/n,profile=sin(Math.PI*(.047+.918*t))**.694;
            const f=H(seed,sg*(i+92)),crease=.061*sin(t*9.238+sd)+.041*(f-.5);
            const width=L*profile*(.164+.034*scale+crease*.416)*(1-abs(tear)*.163);
            const sweep=width*(-.092+.417*t+crease+tear*.135);
            const fall=width*(.266+.781*t+.392*sin(seed+sg*1.77+t*6.28)+abs(tear)*.49);
            const N=rib[i][side].n,tilt=sg*(.201+.384*t+1.59*crease+tear*.05);
            return vertex(xyz(center[i],a,sweep,-fall,sg*width),
              norm(N[0]-E*tilt,N[1]+D*tilt,N[2]),tone(color,.888+.138*t+.117*f));
          };
          const first=limb(1);
          const heel=vertex(xyz(center[0],a,rad*.458,-.211,rad*.383*sg),
            norm(D-.418*sg*E,E+.418*sg*D,.142),tone(color,.753));
          tri(m,heel,under,rib[1][side],M.leaf);tri(m,heel,rib[1][side],first,M.leaf);
          let last;
          for(let i=1;i<n;i++){
            const torn=i>2&&i<n-1&&H(seed*sg,13+i)<(old?.39:.126);
            const A=rib[i][side],B=rib[i+1][side],C=limb(i+1),F=torn?limb(i,1):last||first;
            tri(m,A,B,C,M.leaf);tri(m,A,C,F,M.leaf);
            if(torn){
              const root=vertex(mid(A.p,mid(last.p,F.p),.291),A.n,tone(color,.799));
              tri(m,A,last,root,M.leaf);tri(m,A,root,F,M.leaf);
            }
            last=C;
          }
          const tip=vertex(xyz(center[n],a,L*.048,-L*.071),rib[n][side].n,tone(color,.858));
          tri(m,rib[n][side],last,tip,M.leaf);
        }else{
          // 羽片共有近轴的叶基，外段由水平渐转垂落。梢端较软，有先后弯曲，折光随叶面转动。
          for(let i=1;i<n;i++){
            const f=H(seed,i*2+sg*.25),t=(positions[i]+positions[i+1])*.5;
            if(old&&f<.159&&i+1<n)continue;
            const A=rib[i][side],B=rib[i+1][side],N=A.n;
            // 风先推弯整片叶，再让一簇小叶合拢，下一簇翻出背面。枣椰比海椰更挺。
            const roll=sin(turn+3.757*t)+.631*wave*t;
            const tuft=sin(turn+(curved?.831:1.096)*i+.817*sg),curl=H(seed,sg*41+i);
            // 从中脉两侧看，同株相邻几枚的长度和开展方向更接近。老叶失水后向背风侧偏倒。
            const lean=curved?sin(.627*i+turn+1.734*sg)+.455*sin(1.406*i+sg*.8):0;
            const fray=f<age*.17&&i>1?.599+.197*curl:1;
            const length=L*(sin(Math.PI*t)**.531)*(date?.216:.246)*
              (.859+.276*f+.107*tuft+.056*sg*roll+.077*lean)*(1-.251*furl)*fray;
            const fall=date?(old?.791:-1.014)+.917*t+.38*f+.962*age*age:
              .096+t*1.158+.538*curl+1.238*age*age;
            const pitch=(fall+sg*roll*(date?.447:.641)+.192*tuft+.189*lean)*limp;
            const bend=length*((date?.281:.227)+.456*t+.197*tuft+.173*f-.151*sg*wave-.132*lean);
            const arc=length*(.041*sin(turn+sg)-.059-.028*curl-.052*lean);
            const leaf=(u,v,w)=>{
              const tilt=sg*(.166+pitch*v*.616);
              const x=bend*v+arc*4*v*(1-v),twist=sg*roll*.114*v;
              const p=xyz(mid(center[i],center[i+1],u),a,x,-length*pitch*v*(.458+.542*v),sg*length*v*(1-twist));
              return vertex(p,norm(N[0]-E*tilt,N[1]+D*tilt,N[2]*(1-v*.364)),tone(color,w+.086*f+.064*tuft));
            };
            // 每枚羽片贴在叶轴上。用已有狭叶的外缘和细脉控制卷边，根部沿叶轴
            // 保留一段重叠，中段受弯，梢端留软弧，背光处不再露出三角锯齿。
            const sweep=(curl-.5)*.339+(curved?.383*sin(turn+sg*1.124+t*3.777):0);
            const turnOver=curved?sin(turn+sg*1.38+.967*i)>.27:(i+j)%3===0;
            const flip=turnOver?-sg:sg;
            const shape=curved?(coast?.814:.863)+.075*tuft:.897;
            const ua=[-shape*flip,.216],ub=[shape*flip,.216];
            // 用相邻的真实轴段分担羽片，避免同一叶根成对盖住中间的透光缝。
            // 最柔软的长叶由中段向下折。短叶随背风束偏转，尖端接近成簇。
            const narrow=curved?i/n<.184||i/n>.814||fray<1||curl>(old?.61:.31):i/n<.152||i/n>.827||fray<1;
            if(narrow){
              const e=curved?leaf(.057+sweep,.989,.829):leaf(.221+sweep,.971,.799);
              const g=curved?leaf(.942+sweep,1.018,.928):leaf(.864+sweep,1.024,.938);
              const ue=curved?[-.878*flip,.963]:[-.856*flip,.988],ug=[-ue[0],ue[1]];
              tri(m,A,B,g,M.leaf);m.crownUV(12,ua,ub,ug);
              tri(m,A,g,e,M.leaf);m.crownUV(12,ua,ug,ue);
            }else{
              const e=leaf(.053+sweep,.468,.839),g=leaf(1.032+sweep,.522,.937);
              const tail=leaf(.193+1.551*sweep,1.031,.879),tip=leaf(.809+1.602*sweep,1.064,.947);
              const ue=[-shape*flip,.603],ug=[shape*flip,.603];
              tri(m,A,B,g,M.leaf);m.crownUV(12,ua,ub,ug);
              tri(m,A,g,e,M.leaf);m.crownUV(12,ua,ug,ue);
              tri(m,e,g,tip,M.leaf);m.crownUV(12,ue,ug,[flip*.743,.982]);
              tri(m,e,tip,tail,M.leaf);m.crownUV(12,ue,[flip*.743,.982],[-flip*.743,.982]);
            }
          }
        }
      }
      if(!plantain){
        const fork=date||coast;
        const tip=fork?add(mid(center[n],center[n-1],-.914),0,0,-L*.021):
          xyz(center[n],a,L*.052,-L*(.086+.161*age),L*.056*wind);
        const apex=vertex(tip,rib[n][1].n,color);
        const edge=s=>vertex(fork?xyz(mid(center[n],tip,.463),a,0,L*.011,(s?1:-1)*L*.014):
          xyz(center[n],a,L*.041,-L*(.044+.059*age),(s?1:-1)*L*.017),rib[n][s].n,tone(color,s?.911:.767));
        const left=edge(0),right=edge(1);
        tri(m,rib[n][0],rib[n][1],right,M.leaf);
        if(fork)m.crownUV(12,[-.172,.217],[.172,.217],[.928,.553]);
        tri(m,rib[n][0],right,left,M.leaf);
        if(fork)m.crownUV(12,[-.172,.217],[.928,.553],[-.928,.553]);
        tri(m,left,right,apex,M.leaf);
        if(fork)m.crownUV(12,[-.928,.553],[.928,.553],[0,.976]);
        clearBank();
        flex(m,begin,q,L*1.043,.184+.062*scale);
        // 叶轴与贴图羽片的风幅需要按同一刻度取整，否则一阵风会撕开叶根。
        for(let x=begin;x<m.w.length;x++)if(m.w[x]<1)m.w[x]=.001+Math.round(m.w[x]*24)/24;
        continue;
      }
      // 这里是一片可辨认的长叶，不能套整团树冠的光斑。复用阔叶的局部叶脉，
      // 在轮廓内留边，提前深度、投影、取物和本色始终共用完好的实面。
      clearBank();
      for(let i=begin,k=3*i;i<m.w.length;i++,k+=3){
        const dx=(m.p[k]-m.ox-q[0])/L,dy=(m.p[k+1]-m.oy-q[1])/L;
        const t=clamp(dx*D+dy*E),v=.109+.791*t;
        const x=(D*dy-E*dx-wind*t*t)/(plantain?.278:.342);
        const side=min(.675,v*2.31,(1-v)*2);
        const u=min(side,max(-side,x)),sway=Math.round((5.08+1.91*scale)*t*t*(1.763-.763*t));
        m.w[i]=2097152+3*65536+Math.round(128+u*127)+256*Math.round(v*255)+262144*sway;
      }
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
  // 荒漠的掌片、球柱与弯臂大柱分开塑形。刺座取自真实外皮的顶点，株高和倾斜变化时不悬空。
  function cactus(m,p,h,sd,floor,clearance){
    const kind=H(sd,4),a=TAU*H(sd,1),v=H(sd,11);
    const hue=v>.82?'#768854':v>.61?'#788f72':v>.31?'#59816b':'#4d8274';
    const base=mix('#513a32',hue,.548),sun=mix(hue,'#c6bc6b',.325),col=mix(hue,'#819959',.07);
    const space=min(1.27,max(.53,clearance*.932));
    const bloom=(q,size,key,large=false)=>{
      const n=large?10:8,color=H(sd,key)>.461?'#d77469':'#e6ad58';
      const tip=mix(color,'#fff3c0',.49),dark=mix(color,'#80324b',.655),l=size*(large?1.08:.89);
      const origin=add(q,0,0,-l*.238);
      for(let j=0;j<n;j++){
        const a=key+TAU*j/n,f=1+.176*sin(j*5.21+key);
        const point=(t,h,w=0)=>xyz(origin,a,l*t,l*h*f,l*w);
        const joint=point(.11,.382),left=point(.57,.732,-.281),right=point(.57,.732,.281);
        const apex=point(1,1.249),trough=point(.693,.589);
        const N=norm(-.43*cos(a),-.43*sin(a),1),U=[0,0,1];
        m.triN(origin,left,joint,N,N,U,dark,color,dark,M.flat);
        m.triN(origin,right,joint,N,N,U,dark,color,dark,M.flat);
        m.triN(joint,left,trough,U,N,U,dark,color,color,M.flat);
        m.triN(joint,right,trough,U,N,U,dark,color,color,M.flat);
        m.triN(trough,left,apex,N,U,U,color,color,tip,M.flat);
        m.triN(trough,right,apex,N,U,U,color,color,tip,M.flat);
        if(j%2)blade(m,origin,a+.173,l*.686,l*1.43,l*.279,l*.35,tip,M.flat);
      }
      turn(m,origin,[[.153*l,0],[.297*l,l*.779,'#e7b15d'],[.168*l,l*1.21,'#e8c578']],dark,M.flat,7);
    };
    const thorn=(node,j,size,tuft)=>{
      const {p:P,n}=node;
      const b=Math.atan2(n[1],n[0]),Q=xyz(P,b,.021*size,.034*size);
      // 浅羊毛团只在迎光边缘挑三根长短不同的刺。背光处留暖褐色的根部。
      const coat=tuft?'#dbc88c':'#c1b17a',warm='#a0885a';
      for(let k=0;k<(tuft?3:1);k++){
        const c=b+k*1.689+j*.057,len=size*(k?.069:.106);
        const tip=xyz(Q,b,len*(k?.584:1),len*(k===1?-.9:k===2?1.96:1.17),len*sin(c-b)*.684);
        const r=.017*size,A=xyz(P,b,0,-r*.68,-r),B=xyz(P,b,.004,r,r*.714);
        m.triN(A,B,tip,n,n,n,warm,coat,coat,M.flat);
      }
    };
    const fruit=(P,k,r)=>{
      const q=xyz(P,k,.098*r,.627*r),berry=mix('#8f3445','#c95955',H(sd,k));
      tube(m,[[...add(P,0,0,-.144*r),.166*r],[...mid(P,q,.482),.24*r,berry],[...q,.163*r,'#d47365']],sun,M.flat,7,0,true);
      for(let j=0;j<3;j++)blade(m,q,j*2.4,.141*r,.206*r,.072*r,.03*r,'#93453a',M.flat);
      return q;
    };
    if(kind<.311){
      // 扁平掌片的中轴偏向阳面。肩部接下一片，果实与新芽分居两侧。
      const pad=(q,b,size,tilt,prime)=>{
        const section=[[0,.14],[.087,.366],[.233,.666],[.387,.882],[.538,1],[.719,.921],[.871,.693],[.965,.347],[1,.041]];
        const n=prime?14:12,skin=[];
        for(let i=0;i<section.length;i++){
          const [t,d]=section[i],lo=section[max(0,i-1)],hi=section[min(i+1,section.length-1)];
          const slope=(hi[1]-lo[1])/(hi[0]-lo[0]);
          const center=xyz(q,b,size*(tilt*t+.073*sin(t*3.124)),size*t*3.301);
          const ring=[];
          for(let j=0;j<n;j++){
            const a=j*TAU/n,F=cos(a),D=sin(a),w=.586+d*.066,r=.267-.061*t;
            const side=d*(.962+.057*H(sd+i,j)),span=size*side;
            const point=xyz(center,b,F*w*span,.027*size*H(sd+j,i),D*r*span);
            const u=F/w,v=D/r;
            const N=norm(cos(b)*u-sin(b)*v,sin(b)*u+cos(b)*v,-(slope+u*tilt)*K/3.301);
            const C=mix(col,sun,clamp(.382+.571*t+.317*cos(a*3+t*2.81)));
            const swatch=mix(base,C,.43+clamp(t*2.466)*.57);
            ring.push({p:point,n:N,c:tone(swatch,.939+.128*H(j+sd,i))});
          }
          if(i)strip(m,skin.at(-1),ring,M.leaf);
          if(!i||i===section.length-1)for(let j=0;j<n;j++)m.tri(center,ring[j].p,ring[(j+1)%n].p,i?sun:base,M.leaf);
          if(i>1&&i<7)for(let j=i%2;j<n;j+=2)thorn(ring[j],i,size*.806,!(j%3));
          skin.push(ring);
        }
        return {top:skin.at(-1)[0].p,left:skin[6][n/2].p,right:skin[6][0].p};
      };
      const size=min(.863,h*.157),scale=min(1.113,space/(size*1.843));
      const first=pad(add(p,0,0,-.17),a,size,.073,true);
      const left=pad(add(first.left,0,0,-.19*size),a-.384,size*.782,-scale*(.681+.573*H(sd,91)),true);
      const right=pad(add(first.right,0,0,-.176*size),a+.257,size*.911,scale*(.578+.737*H(sd,92)),true);
      if(kind>.183){
        const bud=pad(add(right.left,0,0,-.13*size),a-.571,size*.519,scale*.736,false);
        bloom(bud.top,size*.237,sd);
      }else fruit(right.right,sd+1,size*.732);
      if(H(sd,63)>.423)bloom(left.top,size*.269,sd+7,true);
      else for(const [j,P] of [left.top,left.left].entries())fruit(P,sd+j+13,size*.727);
      if(H(sd,36)>.413){
        const shoot=pad(add(first.left,0,0,-.81*size),a+1.47,size*.466,.922*scale,false);
        fruit(shoot.top,sd,size*.478);
      }
    }else{
      const barrel=kind>.786,rad=barrel?.518+.171*H(sd,83):.273+.158*H(sd,54);
      function column(path,k,n,thorns,crown){
        const skin=[];
        tube(m,path,col,M.leaf,n,.127,true,skin);
        for(let i=1;i<skin.length-2;i++){
          if(!thorns&&i%2)continue;
          for(let j=0;j<n;j+=2){
            const node=skin[i][j];
            if(node.p[2]>p[2]+.253)thorn(node,j,.762+.324*H(k+i,j),thorns&&!(i%3));
          }
        }
        const last=path.at(-1);
        if(crown)bloom(last,crown,k,crown>.18);
        return last;
      }
      if(barrel){
        // 矮球纬度越高，棱线向内卷得越快，花盘窝在顶部浅凹中。
        const orb=(P,r,k,dense)=>{
          const h=r*K*(.821+.517*H(sd+k,41)),skin=[];
          const path=[[-.24,.611],[.026,.894],[.366,1],[.691,.926],[.845,.836],[.965,.649],[1,.442],[.941,.269],[.884,.091]];
          for(const [t,w] of path){
            const c=mix(base,t>.6?sun:col,clamp(.579+.597*t));
            skin.push([...xyz(P,a,r*t*.081,h*t),r*w,c]);
          }
          const top=column(skin,k,dense?28:16,dense,dense?.242:.111);
          if(dense)for(let j=0;j<3;j++)fruit(xyz(top,sd+j*2.4,r*.38,.095*r),k+j,r*.495);
        };
        orb(p,rad,sd,true);
        if(kind>.907&&space>.881)for(let j=0;j<(kind>.962?3:1);j++){
          const pt=xyz(p,a+j*1.023,rad*1.243);pt[2]=floor(pt[0],pt[1])-.094;
          orb(pt,rad*(.396+.154*H(j,sd+13)),sd+j+7,false);
        }
      }else{
        const drift=(H(sd,226)-.5)*.37,lean=(H(sd,515)-.5)*.256;
        const pole=t=>xyz(p,a,drift*t*t, t*h-.092,lean*sin(2.883*t));
        const shaft=[[-.081,.593],[.039,.714],[.163,.847],[.271,.982],[.416,1],[.536,.976],[.673,1],[.803,.935],[.916,.89],[.964,.683],[.997,.344],[1.021,.042]];
        const trunk=shaft.map(([t,r])=>[...pole(t),r*rad,mix(base,t>.728?sun:col,clamp(.514+t*1.36))]);
        const top=column(trunk,sd,24,true,kind>.652?.24:0);
        if(kind<.462)fruit(xyz(top,a,rad*.21,-.017),sd+2,rad*.784);
        const count=kind>.671?3:kind>.541?2:1;
        for(let j=0;j<count;j++){
          const b=a+j*2.803,d=min(space,.76+.318*H(sd,28+j));
          const t=.241+.267*H(sd,149+j),P=pole(t),r=rad*(.473+.198*H(sd,388+j));
          const rise=h*(.261+.253*H(sd,521+j));
          const curve=[[.171,0,.97],[.434,.056,.99],[.66,.144,1],[.798,.231,.989],[.927,.38,1],
            [.972,.571,.953],[.99,.728,.898],[1,.879,.813],[1,.967,.471],[1,1,.074]];
          const arm=curve.map(([u,v,rad])=>[...xyz(P,b,u*d,rise*v+.132*d*u,.069*sin(2.871*u)),
            r*rad,mix(col,sun,clamp(v*.891))]);
          const cap=column(arm,sd+j+373,16,false,j===0&&kind<.563?.172:0);
          if(j===1)fruit(cap,sd+316,r*1.071);
        }
      }
    }
    // 下部棕色残叶和风积沙向阳面留白。根石和刺座沿用同一个采集编号。
    for(let i=0;i<7;i++){
      const b=a+.583+i*2.411,R=(kind>.786?.794:.389)+.361*H(sd,7+i),pt=xyz(p,b,min(space,R));
      pt[2]=floor(pt[0],pt[1]);
      if(i%3)cobble(m,pt,b,.093+.147*H(sd,i+91),.097,'#bd875b',sd+i,floor,M.rock);
      else edgeTuft(m,{floor},pt,b,sd+i,.516+.327*H(sd,3+i),'#806641','#b49a59','#d5b276',true);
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
    const cap=flared?'#565c76':bell?'#80526b':H(sd,7)<.48?'#886676':'#5c536e';
    const pale=flared?'#739f96':bell?'#b79a80':'#988699',fiber=mix('#a9a2af',pale,.21),r=min(.53,h*.0397);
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
  // 岸边的燕鸥尾叉深，山谷里的隼翼宽，林梢的雨燕翼尖细长。
  // 前向沿真实飞行轨迹。外翼后掠时腕部先转，翼尖迟半拍，滑翔时有轻微内倾。
  const flockFeathers={
    tern:['#95a8aa','#445765','#e0d9bf','#e8e2cf','#c8793d'],
    hawk:['#825738','#544033','#b18a69','#d7b997','#cc9250'],
    swift:['#5b7481','#3e475c','#a98168','#c5c5b6','#98785f'],
    swallow:['#3f5568','#2e354b','#b85f3b','#e6dbc3','#655041'],
    palmSwift:['#4c6363','#323c4b','#cbab85','#ded6c1','#514741'],
    kite:['#985a39','#483d3d','#bd8461','#d3c9aa','#ad7c41'],
    falcon:['#836656','#4d433b','#a47447','#efd5a4','#dbad59'],
    eagle:['#654736','#3e3738','#a87245','#aa8a68','#d2a14d'],
    gyr:['#b7c2cc','#505765','#84919d','#f9f6ec','#d6b265'],
    polarTern:['#939eaf','#303543','#c7d0d4','#eff3f4','#cf5230']
  };
  const wingTypes={forest:'swallow',jungle:'palmSwift',savanna:'kite',
    mountain:'eagle',desert:'falcon',snow:'gyr',antarctic:'polarTern'};
  const birds=new Map();
  // 每种轮廓记录一次身体剖面、羽片与翅骨的关系。胸腹共用曲面法线，羽片两面和
  // 羽尖保留分裂法线。转身、俯冲、三段扑翼仍逐帧解算，不采样离散关键帧。
  function prepareBird(sea,raptor,weight,type){
    const nodes=[],flat=[],tips=[],eyes=[],colors=[],indices=[],layers=[];
    let pass=0;
    function q(f,s,r,w=0,v=0,g=0,wing=false){
      const p={f,s,r,w,v,g,wing,org:[0,0,0],offset:-1,axis:null};
      nodes.push(p);return p;
    }
    function joint(t,side,f,h){
      return q(f,side,.031+h,min(t,.317),min(max(t-.317,0),.268),max(0,t-.585),true);
    }
    function vertex(color,depth=0){
      const col=rgb(color);
      colors.push(col[0],col[1],col[2]);
      return layers.push(depth)-1;
    }
    function smooth(p,n,col){
      if(p.offset<0){p.offset=3*vertex(col);p.axis=n;}
      indices.push(p.offset/3);
    }
    function triangle(a,b,c,col,mat,depth=0){
      flat.push({a:a.org,b:b.org,c:c.org,j:colors.length});
      indices.push(vertex(col,depth),vertex(col,depth),vertex(col,depth));
    }
    function eye(p){
      const cell=new PP.g3.Mesh();
      cell.ball(0,0,0,.013*weight,.036*weight,'#252234',M.flat,3,6);
      eyes.push({mid:p.org,j:colors.length,cell});
      for(let j=0;j<cell.m.length;j++)indices.push(vertex('#252234'));
    }
    const recorder={
      tri:triangle,
      quad(a,b,c,d,col,mat){
        pass++;triangle(a,b,c,col,mat,pass);triangle(a,c,d,col,mat,pass);
      },
      triN(a,b,c,na,nb,nc,ca,cb,cc){smooth(a,na,ca);smooth(b,nb,cb);smooth(c,nc,cc);},
      stem(a,b,r,R,col,mat,n){
        tips.push({a:a.org,b:b.org,r,R,col,mat,n,j:colors.length});
        for(let k=0;k<n*6;k++)indices.push(vertex(col));
      }
    };
    feather(recorder,q,(f,s,r)=>[f,s,r],joint,eye,sea,raptor,weight,type);
    const P=new Float32Array(colors.length),N=new Float32Array(colors.length),C=new Float32Array(colors);
    const I=new Uint16Array(indices),materials=new Uint8Array(indices.length/3),variants=[];
    const shape={P,N,C,I,M:materials};
    const stem=PP.g3.Mesh.prototype.stem;
    // 与普通网格共用喙尖以竖轴选取切向的规则。眼球随头移动，竖向半径保持不变。
    let out=0,ox=0,oy=0,oz=0;
    function facet(a,b,c,j){
      const ax=(b[0]-a[0])*2.83,ay=(b[1]-a[1])*2.83,az=(b[2]-a[2])*1.155;
      const bx=(c[0]-a[0])*2.83,by=(c[1]-a[1])*2.83,bz=(c[2]-a[2])*1.155;
      const x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx,h=hypot(x,y,z)||1;
      for(let k=0;k<3;k++){
        const p=k===0?a:k===1?b:c;
        P[j]=p[0]+ox;P[j+1]=p[1]+oy;P[j+2]=p[2]+oz;
        N[j]=x/h;N[j+1]=y/h;N[j+2]=z/h;j+=3;
      }
    }
    const nib={tri(a,b,c){facet(a,b,c,out);out+=9;}};
    return (m,x,y,z,u,v,c,d,U,V,wrist,arm,finger,span)=>{
      ox=m.ox;oy=m.oy;oz=m.oz;
      const A=cos(wrist),B=cos(arm),D=cos(finger),E=sin(wrist),F=sin(arm),G=sin(finger);
      for(let k=0;k<nodes.length;k++){
        const n=nodes[k],p=n.org;
        let s=n.s,h=n.r;
        if(n.wing){
          s*=.042+span*(n.w*A+n.v*B+n.g*D);
          h+=span*(n.w*E+n.v*F+n.g*G);
        }
        const a=n.f*U-h*V,b=n.f*V+h*U,t=c*s-d*b;
        p[0]=x+weight*(u*t-v*a);p[1]=y+weight*(v*t+u*a);p[2]=z+weight*(d*s+c*b)*K;
        if(n.offset>=0){
          const j=n.offset,l=n.axis;
          const front=l[0]*U-l[2]*V,rise=l[0]*V+l[2]*U,side=c*l[1]-d*rise;
          P[j]=p[0]+ox;P[j+1]=p[1]+oy;P[j+2]=p[2]+oz;
          N[j]=u*side-v*front;N[j+1]=v*side+u*front;N[j+2]=d*l[1]+c*rise;
        }
      }
      for(let k=0;k<flat.length;k++){
        const f=flat[k];facet(f.a,f.b,f.c,f.j);
      }
      for(const h of tips){
        out=h.j;stem.call(nib,h.a,h.b,h.r,h.R,h.col,h.mat,h.n);
      }
      for(const {mid,j,cell} of eyes){
        for(let k=0;k<cell.p.length;k+=3){
          P[j+k]=mid[0]+cell.p[k]+ox;P[j+k+1]=mid[1]+cell.p[k+1]+oy;P[j+k+2]=mid[2]+cell.p[k+2]+oz;
        }
        N.set(cell.n,j);
      }
      // 羽面沿用原来每片的深度先后。形态各自至多 13 个开头，颜色与连接只存一份。
      const start=m._bk||0;
      const t=variants[start]||={...shape,windingDepth:Float32Array.from(layers,k=>k?-(1+(start+k)%13):0)};
      if(!m.capturePet(t,P,N,32*m.pick))return false;
      m._bk=(start+pass)%13;
      return true;
    };
  }
  function glide(m,id,t,i,x,y,z,a,climb=0){
    const sea=id==='beach'||id==='sea'||id==='antarctic',raptor=id==='mountain'||id==='desert'||id==='savanna'||id==='snow';
    const species=wingTypes[id],type=species||(sea?'tern':raptor?'hawk':'swift');
    const u=cos(a),v=sin(a),weight=raptor?(type==='eagle'?1.086:type==='kite'?.941:.862):
      sea?(type==='polarTern'?.778:.916):species?.669:.865;
    // 穿林的燕成串急拍，隼短振之后收腕，鹰在热气流里长时间展翼。迎着山风爬升时先抬肩。
    const phase=t*(raptor?.696:sea?.981:1.358)+2.313*i,effort=clamp(.374*climb+.621*sin(phase)+.617);
    const beat=type==='eagle'?3.927:raptor?6.042:sea?7.201:11.352;
    const speed=t*(species?beat:sea?5.521:7.117)+i*5.79+(species?.391*sin(phase):0);
    const lift=species?.021+.117*max(0,climb)+effort*effort*(raptor?.323:sea?.427:.469):
      (.287+.259*sin(t*.899+2.313*i))*(sea?1:1.183);
    const pitch=.046+.039*sin(speed-.719)+.637*Math.atan(climb/K),roll=.087+.067*sin(t*1.87+i);
    const c=cos(roll),d=sin(roll),U=cos(pitch),V=sin(pitch);
    const wrist=.137+lift*sin(speed),arm=.037+lift*sin(speed-.541),finger=-.077+lift*1.186*sin(speed-1.047);
    const span=raptor?.963:sea?1.084:1.161;
    if(m.capturePet&&!m.sway&&!m.nFn){
      if(!birds.has(type))birds.set(type,prepareBird(sea,raptor,weight,type));
      if(birds.get(type)(m,x,y,z,u,v,c,d,U,V,wrist,arm,finger,span))return;
    }
    const N=(f,s,r)=>{
      const F=f*U-r*V,R=f*V+r*U,S=c*s-d*R;
      return [u*S-v*F,v*S+u*F,d*s+c*R];
    };
    const q=(f,s,r)=>{
      const a=N(f,s,r);
      return [x+weight*a[0],y+weight*a[1],z+weight*a[2]*K];
    };
    const joint=(pos,sg,f,H)=>{
      const w=min(pos,.317),z=min(max(pos-.317,0),.268),r=max(0,pos-.585);
      const reach=span*(w*cos(wrist)+z*cos(arm)+r*cos(finger));
      return q(f,sg*(.042+reach),.031+H+span*(w*sin(wrist)+z*sin(arm)+r*sin(finger)));
    };
    const eye=p=>m.ball(...p,.013*weight,.036*weight,'#252234',M.flat,3,6);
    feather(m,q,N,joint,eye,sea,raptor,weight,type);
  }
  function feather(m,q,N,joint,eye,sea,raptor,weight,type){
    const eagle=type==='eagle',falcon=type==='falcon'||type==='gyr',kite=type==='kite',tern=type==='polarTern';
    const fork=type==='swallow'||type==='palmSwift',width=eagle?1.329:falcon?1.067:kite?1.193:sea?.982:.849;
    const [back,quill,mantle,breast,bill]=flockFeathers[type];
    // 长轴上连续七段截面，颈根稍瘦，胸腹向下收圆；喙根插入脸部而非贴在表面。
    const sections=[[-.366,.014,.019,.017],[-.146,.082,.067,.008],[.041,.117,.102,.008],
      [.141,.101,.091,.016],[.211,.069,.067,.043],[.272,.085,.079,.067],
      [.337,.058,.053,.071],[.368,.017,.019,.056]];
    let last;
    for(let j=0;j<sections.length;j++){
      const [f,w,h,r]=sections[j],row=[];
      const prev=sections[j-1]||sections[0],next=sections[j+1]||sections[j];
      const slope=(prev[1]-next[1])/(next[0]-prev[0]);
      for(let k=0;k<10;k++){
        const b=k*TAU/10,ny=cos(b),nz=sin(b);
        const throat=j>3&&nz<-.42;
        const col=tern&&j>4&&nz>=0?quill:eagle&&j>=4&&j<=5&&nz>0?mantle:
          fork&&throat?mantle:falcon&&throat?breast:type==='gyr'&&j>3?breast:
          nz<-.42?breast:nz<.05?mantle:j>4?quill:back;
        row.push({p:q(f,w*ny,h*nz+r),n:N(...norm(slope,ny,nz)),c:col});
      }
      if(last)strip(m,last,row,M.flat);
      last=row;
    }
    const bridge=fork?.379:.41;
    beam(m,q(.329,0,.058),q(bridge,0,.066),weight*(eagle?.04:.033),bill,M.flat,weight*.019,6);
    beam(m,q(bridge-.011,0,.066),q(raptor?.429:fork?.401:.469,0,raptor?.026:.048),weight*.021,
      raptor?quill:bill,M.flat,weight*.003,6);
    const fan=raptor?(kite?.248:.217):sea?.213:fork?.192:.143;
    for(let k=0;k<5;k++){
      const at=(s,r)=>{
        const w=(k+s-2.5)*.4;
        const len=(sea?.513:raptor?kite?.511:.656:fork?.461:.512)+abs(w)*(kite?.191:raptor?-.058:sea?.249:fork?.321:.185);
        return q(lerp(-.148,-len,r),w*(.029+fan*r),.014+r*(.023+.024*abs(w)));
      };
      const col=tern?breast:k%2?back:quill;
      if(falcon||kite){
        const a=at(.015,.723),b=at(.989,.731);
        m.quad(at(0,0),at(1,0),b,a,kite?back:mantle,M.flat);
        m.quad(a,b,at(.975,.917),at(.052,.939),quill,M.flat);
      }else m.quad(at(0,0),at(1,0),at(.975,.917),at(.052,.939),col,M.flat);
      m.tri(at(.052,.939),at(.975,.917),at(.474,1),k%2?quill:mantle,M.flat);
    }
    const leading=r=>.149+(sea?.169:falcon?.178:.124)*sin(Math.PI*r)-(falcon?.178:raptor?.105:sea?.21:.327)*r*r;
    const breadth=r=>width*(raptor?.351-.114*r-.151*r*r:sea?.281-.076*r-.194*r*r:.286-.15*r-.124*r*r);
    for(const sg of [-1,1]){
      eye(q(.268,.082*sg,.072));
      m.tri(q(.217,.067*sg,.094),q(.283,.086*sg,.099),q(.322,.063*sg,.088),eagle?bill:tern?quill:breast,M.flat);
      if(raptor){
        // 眉弓下的颊斑，趾尖蜷在腹羽下。从下方能看到夹在胁羽之间的两点赭色。
        m.tri(q(.249,.085*sg,.072),q(.288,.087*sg,.058),q(.245,.077*sg,.009),quill,M.flat);
        m.tri(q(-.035,.047*sg,-.065),q(-.187,.041*sg,-.054),q(-.208,.074*sg,-.064),bill,M.flat);
        m.tri(q(-.029,.041*sg,-.071),q(-.174,.063*sg,-.057),q(-.186,.071*sg,-.046),quill,M.flat);
      }
      const outer=(r,k,h=0)=>{
        const f=leading(r),chord=breadth(r);
        return joint(r,sg,f-k*chord,h+(.096*sin(k*3.127)-.021*k)*(1-r)*.571);
      };
      // 两层曲翼共用前缘。在内侧露出暖色覆羽，主飞羽从未封死的后缘自然分叉。
      let A;
      for(let j=0;j<=9;j++){
        const s=j/9,C=[outer(s,0),outer(s,.319),outer(s,1),outer(s,.368,-.073*(1-.747*s))];
        if(A)for(let k=0;k<4;k++){
          const b=(k+1)%4;
          const bars=falcon&&k===2&&(j===2||j===4||j===6);
          const window=kite&&j>4&&j<8&&k===2;
          const color=bars?quill:window?breast:j>7?quill:k>1?(k===2?mantle:breast):j===5&&k?mantle:back;
          m.quad(A[k],C[k],C[b],A[b],color,M.flat);
        }
        A=C;
      }
      for(let j=0;j<9;j++){
        const s=j/9,u=s+1/9,c=.5*(s+u),primary=j>=5;
        const p=outer(s,.783),b=outer(u,.787);
        const delta=primary?(raptor?.081:sea?.064:.065):.015+.035*c;
        const t=c+delta;
        const length=primary?(eagle?.236:falcon?.147:raptor?.201:sea?.126:.084)*(.86+.137*sin(4.3*j)):.087+.073*c;
        const f=leading(min(t,1))-breadth(min(t,1))-length;
        const edge=primary&&raptor?.038:.063;
        const P=(u,v)=>joint(t+edge*u,sg,f+length*v,-.046-.013*cos(5.433*s)-v*.011);
        const cut=P(-.347,.033),tip=P(.429,0),a=P(-1.423,.257),e=P(1.061,.314);
        const ink=tern&&j<7?mantle:j%2?quill:mix(quill,back,.22);
        m.quad(p,b,e,a,ink,M.flat);
        m.quad(a,e,tip,cut,j%2?ink:quill,M.flat);
      }
    }
  }
  function tree(m,id,sp,p,height,clearance,sd,o,floor){
    const roll=H(sd,193+id.length);
    const entry=p[1]>34&&(p[0]>14&&p[0]<33||['forest','lake','academy','jungle'].includes(id)&&p[0]>8&&p[0]<39);
    const tall=sp==='jungle'||id==='forest',low=id==='savanna';
    const hero=roll>.78&&p[1]<33;
    const scale=(tall?1.24:low?.9:1)*(hero?1.36:1);
    const h=min(34,max(entry?17:10,(height+4.52)*scale*(.9+roll*.27)));
    const lowLimit=sp==='oak'||sp==='acacia'||sp==='jungle'?max(1.561,h*.128):1.32;
    const span=min(h*(sp==='acacia'?.294:sp==='pine'?.163:sp==='palm'?.25:.205),max(lowLimit,clearance*.824));
    if(sp==='pine')fir(m,p,h*1.11,span,sd,o,floor,id);
    else if(sp==='palm')palm(m,p,h,span,sd,floor,id);
    else if(sp==='cactus')cactus(m,p,height*.42,sd,floor,clearance);
    else if(sp==='shroom')mushroom(m,p,h*(entry?.8:hero?.93:.52+.21*H(sd,5)),span*(entry?.81:1),sd);
    else bough(m,p,sp,h,span,sd,o,floor,id);
  }
  // 只在每个独立的封闭岩体内部成对取交点，拱腹、两石之间、屋内和矿穴不接到地面。
  // 在删隐面之前算，工作线程只需交回很短的竖向区间，不必保留另一份碰撞网格。
  function solidRock(m,parts,lids){
    const cell=PP.g3.VOXEL,inv=1/cell,lines=new Map();
    const centerX=.500013,centerY=.499991; // 格心微偏，避免整列射线落在共享棱上
    function face(x,y,z,a,b,c,d,e,f){
      a-=x;b-=y;c-=z;d-=x;e-=y;f-=z;
      const det=a*e-b*d;
      if(abs(det)<1e-11)return;
      const first=Math.ceil((x+min(0,a,d))*inv-centerX),last=Math.floor((x+max(0,a,d))*inv-centerX);
      const lo=Math.ceil((y+min(0,b,e))*inv-centerY),hi=Math.floor((y+max(0,b,e))*inv-centerY);
      for(let j=lo;j<=hi;j++){
        const dy=(j+centerY)*cell-y;
        for(let i=first;i<=last;i++){
          const dx=(i+centerX)*cell-x;
          const s=(dx*e-dy*d)/det,t=(dy*a-dx*b)/det;
          if(s<0||t<0||s+t>1)continue;
          const key=j*2048+i,alt=z+s*c+t*f;
          const row=lines.get(key);
          if(row)row.z.push(alt);else lines.set(key,{i,j,z:[alt]});
        }
      }
    }
    const P=m.p;
    for(let j=0;j<parts.length;j+=2)for(let i=parts[j];i<parts[j+1];i+=9)
      face(P[i],P[i+1],P[i+2],P[i+3],P[i+4],P[i+5],P[i+6],P[i+7],P[i+8]);
    // 地下根部与石拱的两端用真实末圈闭合。冰锥、苔和表面裂纹不参与内外判定。
    for(const end of lids){
      const n=end.length;let x=0,y=0,z=0;
      for(const p of end){x+=p[0];y+=p[1];z+=p[2];}
      x=x/n+m.ox;y=y/n+m.oy;z=z/n+m.oz;
      for(let j=0;j<n;j++){
        const a=end[j],b=end[(j+1)%n];
        face(x,y,z,a[0]+m.ox,a[1]+m.oy,a[2]+m.oz,b[0]+m.ox,b[1]+m.oy,b[2]+m.oz);
      }
    }
    const data=m.rockSpans||=[];
    for(const {i,j,z} of lines.values()){
      if(z.length%2)continue;
      z.sort((a,b)=>a-b);
      for(let k=0;k<z.length;k+=2){
        const first=Math.ceil(z[k]*inv-.5),stop=Math.ceil(z[k+1]*inv-.5);
        if(stop>first)data.push(i,j,first,stop);
      }
    }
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
  // 一侧是旧裂面，另一侧磨圆并吃进泥层。斜坡上碎石的体积沿着地面法向抬起，
  // 避免坡下漏出一排黑色直边。最外侧的灰壳延续石色，只在积水的一角长细苔。
  function woodlandChip(m,p,r,h,sd,F,cool){
    const n=r>.246?9:6,angle=H(sd,83)*TAU,dir=sd*1.57;
    const body=mix(cool?'#484e4a':'#645d51',cool?'#777263':'#988879',H(sd,49));
    const foot=tone(body,.746),plane=mix(body,cool?'#ada986':'#c6b794',.311);
    const broad=.608+.304*H(sd,62),high=h*(.593+.148*H(sd,97)),v=F.floor;
    const gx=(v(p[0]-r,p[1])-v(p[0]+r,p[1]))/(K*r*2),gy=(v(p[0],p[1]-r)-v(p[0],p[1]+r))/(K*r*2);
    const up=norm(gx,gy,1),peak={p:xyz(p,dir,.147*r,high,.058*r),n:up,c:plane};
    const shape=Array.from({length:n},(_,i)=>{
      const t=(i+.337*H(sd,i+54))*TAU/n,a=t+dir,chip=.5+.5*sin(2*t+angle);
      return {x:cos(t),y:sin(t),a,chip,rad:(.813+.226*H(sd,i)+.086*sin(3*t+sd))};
    });
    const shell=[];
    for(let j=0;j<4;j++){
      const row=shape.map(({x,y,a,chip,rad},i)=>{
        const value=[-.514,.132,.547+.202*chip,.852+.108*chip][j];
        const width=[.948,1,.855+.092*chip,.449+.173*chip][j]*rad;
        const q=xyz(p,dir,r*(x*width+.147*value),0,r*(y*width*broad+.058*value));
        const z=v(q[0],q[1]),u=clamp(value*(.347+.176*chip)),tilt=[-.271,.467,1.11,3.112][j];
        q[2]=j?lerp(z,p[2],u)+high*(value-.062*(1-chip)):z-.119-.263*r;
        const N=norm(cos(a)+tilt*up[0],sin(a)+tilt*up[1],tilt*up[2]);
        return {p:q,n:N,c:tone(mix(foot,plane,clamp(value+.126*chip)),.912+.148*H(sd,64+i))};
      });
      if(j)strip(m,shell[j-1],row,M.rock);
      shell.push(row);
    }
    const top=shell.at(-1);
    for(let i=0;i<n;i++)tri(m,top[i],top[(i+1)%n],peak,M.rock);
    if(r<.188||H(sd,56)<.243)return;
    const k=sd%n,at=barkPoint(shell);
    for(let j=0;j<2;j++){
      const root=at(k+j*.648,2.494+.363*H(sd,j+24),-.002);
      if(root[2]<v(root[0],root[1]))continue;
      pincushion(m,root,top[k].n,r*(j?.132:.201),dir+j,sd+j,cool?'#597346':'#78814c',true);
    }
  }
  function stone(m,p,r,h,seed,colors,form='slab',mt=M.rock,aspect=.76,land=null){
    const start=m.p.length;
    // 细砾逐角落到可走三角面。厚度向坡下收窄，露在外面的冠部仍有独立的劈理。
    // 只对林道和湿岸的散石加苔。家具、海底礁群和叠在母岩上的碎片保留它们的局部坐标。
    const damp=land&&form==='chips'&&(colors===strata.forest||colors===strata.jungle||colors===strata.lake);
    const roots=land?.floor,anchored=!!roots;
    if(damp&&h<1.8)return woodlandChip(m,p,r,h,seed,land,colors===strata.jungle);
    let bottom;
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
        const q=xyz(p,dir,x*f+lean*t,h*(t+dz*(.35+.77*d)),y*f);
        if(anchored){
          const rockZ=roots(q[0],q[1]),delta=rockZ-p[2];
          if(!i)q[2]=min(q[2],rockZ-.096-.129*r);
          else q[2]+=delta*(.714-.638*t);
        }
        row.push(q);
      }
      if(!i)bottom=row;
      if(i)for(let j=0;j<n;j++){
        const k=(j+1)%n,c=tone(col,.88+.215*H(seed+j,27));
        m.quad(prev[j],prev[k],row[k],row[j],c,mt);
      }
      if(i===top){
        const q=xyz(p,dir,lean,h*1.014);
        for(let j=0;j<n;j++)m.tri(q,row[j],row[(j+1)%n],tone(colors.at(-1),.96+H(seed,j+8)*.08),form==='glacier'?M.snow:mt);
      }
      prev=row;
    }
    if(h>=1.8&&r>.341&&m.sway<=0)solidRock(m,[start,m.p.length],[bottom]);
  }
  // 门后这一侧在斜看和转身时几乎占半个画面。让坡面长出岩层、草毡和根须，
  // 不改岸线的行走边界，也不在门扇与往返的落脚面上放高起物。
  // 依次为深层、剥蚀断层、表皮、背阴植被、向光末梢。
  const vergeColors={
    forest:['#464746','#786654','#749058','#285849','#8aa555'],
    jungle:['#32434b','#5d6454','#7c995a','#186258','#8aba66'],
    savanna:['#6f5148','#ae7356','#c49966','#73653c','#d6bf86'],
    desert:['#75504a','#af7353','#d7ad83','#426263','#8da26f'],
    lake:['#415356','#737569','#87975b','#49755e','#9fb876'],
    beach:['#525a61','#9a8576','#e1c7a0','#558670','#97ad72'],
    sea:['#455968','#758d8c','#dbd0b3','#2f7470','#75a283'],
    mountain:['#4a5364','#777d83','#96a67c','#315a50','#96b098'],
    snow:['#516679','#8aa8b8','#d0dfe6','#4a645e','#adc6be'],
    antarctic:['#3e6687','#6999b7','#d7e6e9','#6d9db5','#c6e0ec'],
    academy:['#514459','#8b736f','#748958','#5f725b','#b198ca'],
    garden:['#574d42','#816344','#829e5b','#557746','#b6bb6d'],
    orchard:['#544947','#976d50','#95a55c','#4f7443','#d9ac8f'],
    pasture:['#535144','#928064','#8fa55f','#5a793e','#9ac274'],
    farm:['#62544d','#97704a','#abad64','#75804c','#dbc28c'],
    coffee:['#4d4144','#945e4a','#889764','#205847','#94a667'],
    brook:['#535551','#868070','#8da769','#396b52','#a6b973']
  };
  function fallingIvy(m,id,p,a,k){
    // 门口的短根随断面生长。其余背坡的野藤叶柄贴着茎，着色和长度随水土变化。
    const palette=vergeColors[id];
    if(!palette||Math.abs(a-Math.PI/2)<.57||id==='savanna'||id==='snow'||id==='antarctic')return;
    const [,rock,,shade,bright]=palette,oil=id==='jungle'||id==='coffee',sw=m.sway;
    const n=3+Math.floor(H(k,23)*3),b=.11+.22*H(k,2);
    m.sway=.16;
    for(let j=0;j<n;j++){
      const t=j/n,next=xyz(p,a,.054+.115*(1-t),-.41-.349*H(k,j),.11*sin(j+k));
      const radius=.034*(1-.78*t);
      m.stem(p,next,radius,radius*.833,mix(rock,shade,.472),M.leaf,3);
      const dir=a+(j%2?1:-1)*(1.296+.357*sin(k+j)),r=(.17+.159*H(k,j+8))*(oil?1.19:.923);
      blade(m,next,dir,r,-r*1.42,r*.337,.064,mix(shade,bright,b*1.3));
      if(oil||!j)blade(m,next,dir+Math.PI,r*.743,-r*1.211,r*.276,.041,shade);
      p=next;
    }
    m.sway=sw;
  }
  function verge(m,id,o,radius,floor,wl,surface=null){
    const palette=vergeColors[id];
    if(!palette)return;
    // 原有群落的分布按旧编号稳定，不随地点增删而改变。
    const seed=({forest:1,jungle:2,savanna:4,desert:5,lake:6,beach:7,sea:8,mountain:9,snow:10,antarctic:11,academy:13,garden:15,orchard:16,pasture:17,farm:18,coffee:19,brook:20}[id]||0)*1871;
    const sea=id==='sea'||id==='beach',pole=id==='antarctic'||id==='snow';
    const frost=pole||o.snowy,fall=!frost&&o.season==='autumn';
    const tropical=id==='jungle'||id==='coffee',arid=id==='desert'||id==='savanna',grain=id==='farm';
    const [root,stoneTint,skin,green,light]=palette;
    const top=frost?'#d3e1e7':fall?mix(skin,'#b98651',.514):skin;
    const bark=frost?mix(stoneTint,'#718697',.492):stoneTint;
    const nearWet=p=>wl!=null&&p[2]<wl+.136;
    // 横截面向内插入原坡。雪檐偏圆、冰缝后退，旱地让岩层沿风向翘起。
    // 海边只处理露出水线的短岬，不改变鱼道、暗礁和可游的深槽。
    const origin=[24,24,0],reef=id==='sea',span=reef?3.819:sea?17.39:13.882,N=reef?31:sea?112:89;
    function sample(d,edge=0){
      const a=Math.PI*.5-d/25;
      const p=xyz(origin,a,radius(a)+edge);
      p[2]=floor(p[0],p[1]);
      return p;
    }
    // 森林南岸的苔皮原先在栈桥右边戛然而止，侧视正好露出下方的岩缝。
    // 沿同一弧长向右多铺到岬角脚下。原有的采样位置、苔色和地面不移动。
    const carry=id==='forest'?16:0;
    let prev;
    for(let i=0;i<=N+carry;i++){
      const d=(2*i/N-1)*span,a=Math.PI*.5-d/25,edge=sample(d);
      const rem=span-abs(d)+(d>0?2*span*carry/N:0);
      const fade=clamp(rem*.896)*clamp(wl==null?1:(edge[2]-wl+.251)*1.97);
      if(!carry&&fade<.036){prev=null;continue;}
      const tuck=carry?clamp(1-rem*.568):0;
      const buried=tuck?min(edge[2],sample(d,-.837)[2],sample(d,-1.287)[2])-.587:0;
      const h=H(seed,i),b=sin(d*2.41+seed),q=sin(.933*d+seed*.518);
      const lift=fade*((frost?.231:.116)+.076*b+.079*q+.072*h),roof=max(.029,lift);
      const wear=sin(d*3.463-seed)*(sea?.047:.071)+q*.093+(h-.5)*(frost||sea?.047:.097);
      const out=fade*((frost?.373:sea?.282:.283)+wear),lip=min(.525,out+.058);
      const foot=max(.049,fade*(.404+q*.147+h*.103));
      const shade=.988+.031*h+.025*b+.024*q;
      const grass=surface?surface(edge).color:top;
      const capTone=mix(grass,top,.118+.066*q);
      const section=[];
      const put=(r,z,tr,up,c,mat)=>{
        const p=r>=0?xyz(edge,a,r,z):sample(d,r);
        if(r<0)p[2]+=z;
        if(tuck){
          // 末梢反折进地皮，上、下两条边都在岛壳内，斜看不会出现一张直立的封口板。
          const i=section.length,amt=tuck*tuck*(3-2*tuck);
          const inner=[-1.287,-1.199,-1.066,-.942,-.847,-.837,-.864,-.976,-1.241][i];
          const drop=[.261,.121,.062,.077,.15,.299,.53,.753,.838][i];
          p[0]=lerp(p[0],edge[0]+inner*cos(a),amt);
          p[1]=lerp(p[1],edge[1]+inner*sin(a),amt);
          p[2]=lerp(p[2],buried-drop,amt);
        }
        section.push({p,n:norm(cos(a)*tr,sin(a)*tr,up),c:tone(c,shade),mat});
      };
      const cap=frost?M.snow:sea||arid?M.soil:M.grass;
      put(-foot,-.109,.017,1,grass,cap);
      put(-foot*.372,roof*.633,.041,1,grass,cap);
      put(out*.74,roof*.736,.33,.91,capTone,cap);
      put(lip,roof*.165-.119,.723,.644,mix(capTone,bark,frost?.115:.219),cap);
      put(out+.011,-.472+.118*b,.98,.095,mix(bark,capTone,.287),M.rock);
      put(out-.053,-.761+.11*b,.91,.167,mix(bark,root,.316),M.rock);
      put(out+.039,-1.163+.179*q,1,.192,mix(bark,capTone,.096),M.rock);
      put(out-.13,-1.911+.22*b-.28*h,1,-.19,bark,M.rock);
      put(-.746,-3.73+q*.411,1,-.37,root,M.rock);
      if(prev)for(let j=1;j<section.length;j++){
        const A=prev[j-1],B=prev[j],C=section[j],D=section[j-1];
        tri(m,A,D,C,C.mat);tri(m,A,C,B,C.mat);
      }
      if(carry&&(i===0||i===N+carry)){
        const c=xyz(edge,a,-1.061,buried-edge[2]-.394);
        for(let j=0;j<section.length;j++)m.tri(c,section[j].p,section[(j+1)%section.length].p,root,M.rock);
      }
      prev=section;
    }

    const temper=id==='forest'||id==='brook'||id==='orchard'||id==='pasture'||id==='garden';
    const reeds=id==='lake'||id==='brook',violet=id==='academy';
    const sw=m.sway;
    // 垂直断面只在转身和绕到门侧时可见。冻土下垂冰锥，湿地长苔根，干旱地露出风蚀砾。
    for(let i=0;i<(reef?2:18);i++){
      const k=seed+i*23,d=(i+.072+.861*H(k,9))*(reef?4.021:1.316)-(reef?3.417:11.83);
      if(H(k,16)<(frost?.19:.33))continue;
      const a=Math.PI*.5-d/25,p=sample(d,.093);
      if(nearWet(p))continue;
      const h=.567+.982*H(k,12);
      if(frost){
        for(let j=0;j<2+(i%3===1);j++){
          const q=xyz(p,a,.009*H(k,j),-.113-.091*H(k,j+3),.147*(j-.73));
          const len=h*(.57+.623*H(k,j+11)),r=.06+.092*H(k,j+7),c=frost?'#86b1c7':'#596370';
          tube(m,[[...q,r],[...xyz(q,a,.035,-.348*len),r*.69],[...xyz(q,a,.059,-len),.007]],c,M.rock,5);
        }
      }else if(tropical||temper||reeds){
        const q=xyz(p,a,-.076,-.276),s=.029+.019*H(k,34);
        const points=[[...q,s],[...xyz(q,a,.367,-.277),s*.88],[...xyz(q,a,.425,-.796,.087),s*.64],
          [...xyz(q,a,.391,-h-.83,.231),.011]];
        tube(m,points,tropical?'#625747':root,M.bark,5);
        m.sway=.19;
        for(let j=0;j<6;j++){
          const from=mid(points[1],points[2],j*.137);
          blade(m,from,a+(j%2?1:-1)*1.18,.19+.111*H(k,j),-.357,.081,.029,j%2?green:light);
        }
        m.sway=sw;
      }else{
        stone(m,add(p,0,0,-.427),.215+.183*H(k,7),.416,k,[root,bark,mix(bark,top,.451)],'chips');
      }
    }
    function coastShell(p,a,r){
      // 小螺壳向一侧旋入。沿地表放平开口，内圈比风晒的外棱暗。
      const curve=[];
      for(let j=0;j<13;j++){
        const t=j/12,angle=a+t*8.03,width=r*(.46-.427*t),size=r*(.581-.535*t);
        curve.push([...xyz(p,angle,size,r*(.413+.767*t)),width,tone('#f3d3ac',.91+.076*sin(5*angle))]);
      }
      tube(m,curve,'#dec395',M.rock,5,.061,true);
    }
    // 碎石埋进坡脚，风化圆角在一条条色层之间过渡。大小与埋入角分别取样。
    function pebble(p,a,r,h,colors,k){
      const n=r>.202?8:6,dx=cos(a),dy=sin(a),aspect=.617+.214*H(k,61);
      let prev;
      for(const [level,w,nz,c] of [[-.737,.73,-.181,0],[.214,1,.112,1],[.786,.693,.694,1.412],[.94,.296,.951,1.772]]){
        const row=[];
        for(let j=0;j<n;j++){
          const t=(j+.143*H(k,j))*TAU/n,f=(.896+.231*H(k,j+42))*w*r,x=cos(t),y=sin(t);
          const q=xyz(p,a,x*f+.131*level*r,h*(level+.116*H(j,k+11)*w),y*f*aspect);
          const shade=c<1?colors[0]:mix(colors[1],colors[2],c-1);
          row.push({p:q,n:norm((x*dx-y*dy)*(1-nz),(x*dy+y*dx)*(1-nz),nz),c:tone(shade,.94+.122*H(j,k))});
        }
        if(prev)strip(m,prev,row,frost?M.snow:M.rock);
        prev=row;
      }
      const center={p:add(p,0,0,h),c:colors[2],n:[0,0,1]};
      for(let i=0;i<n;i++)tri(m,center,prev[i],prev[(i+1)%n],frost?M.snow:M.rock);
    }
    if(reef){
      // 没入浪线的一对小礁，转角处有盐白边和藻斑。尖端朝向浅滩，离开门轴和原有通路。
      for(const sg of [-1,1]){
        const chalk=['#485f63','#778e88','#c6c3a5'];
        for(let j=0;j<5;j++){
          const x=24+sg*(3.287+.187*cos(j*1.327)),y=47.98-.28*j,z=floor(x,y);
          const q=[x,y,z-.238],r=.256+.17*H(sg,j);
          pebble(q,j*1.737,r,r*(j===1?3.38:1.268+.838*H(sg,j+7)),chalk,j+11*sg);
        }
      }
    }
    // 迎风草毡到石面逐渐变稀，矮叶沿岩缝往下探。叶形和花穗按当地水土分组。
    const fringe=reef?7:sea?27:43;
    for(let j=0;j<fringe;j++){
      const k=seed+771+j,sg=j%2?1:-1;
      const d=sg*(reef?2.963+.684*H(k,138):2.631+9.963*H(k,133));
      const depth=reef?.913+3.415*H(k,191):.066+H(k,142)**2*1.327;
      const a=Math.PI*.5-d/25,p=sample(d,-depth);
      if(abs(p[0]-24)<(reef?2.469:2.683)||nearWet(p))continue;
      const scale=.157+.336*H(k,317);
      if(frost||arid||sea){
        if(!reef&&(frost||H(k,71)>.46)){
          const colors=frost?[bark,'#bacbd7',top]:[root,mix(bark,top,.432),top];
          const r=scale*(frost?.516:.367);
          pebble(p,a,r,r*(.842+H(k,2)),colors,k);
        }
        if(frost||id==='desert'||sea&&H(k,11)>.483)continue;
      }
      const along=a+(H(k,98)-.5)*1.611,down=depth<.332;
      const count=4+Math.floor(H(k,133)*6);
      const stem=fall?mix(green,'#ba7144',H(k,53)*.714):green;
      m.sway=tropical?.129:.244;
      const start=add(p,0,0,-.047),grainBase=m.w.length;
      for(let n=0;n<(tropical?max(3,Math.floor(count*2/3)):count);n++){
        const r=scale*(.473+.821*H(n,k+13)),theta=along+(H(n,k)-.534)*(down?1.937:5.472);
        const l=down?.133+r:r*(reeds?.752:1.004),h=(down?.195:(reeds||grain||id==='savanna')?1.832:.846)*r;
        // 水岸叶鞘沿坡扇开，叶身有中脉和透光窄边。用一簇的面数画少量较宽的真叶。
        if(tropical){
          const shade=mix(stem,'#375739',.536),sun=mix(light,'#8ba857',.695);
          broadLeaf(m,start,theta,l,h,min(.138,l*(.283+.123*H(n,k+211))),min(.211,l*.54),k*7+n,
            shade,mix(shade,sun,.482+.413*H(n,k+511)),'jungle',M.leaf,true);
        }else{
          const w=sea?.043:(reeds||grain||id==='savanna')?.021:.057;
          blade(m,start,theta,l,h,w,down?.224:.089,mix(stem,light,H(n,k+211)*.657));
        }
      }
      if(tropical)flex(m,grainBase,start,scale*.866,.096);
      if(temper&&!down&&H(k,71)>.54){
        const q=xyz(p,along,.148,.226+scale*.511);
        beam(m,p,q,.011,green,M.leaf,.009,4);
        for(let n=0;n<5;n++)blade(m,q,TAU*n/5,.097,.054,.038,.034,id==='orchard'?'#dea697':'#e1d8b6');
      }
      m.sway=sw;
    }
    // 石簇避免等距分布。远处只保留轮廓，门侧放较小的嫩叶、螺壳和细碎矿物。
    for(const sign of [-1,1])for(let i=0;i<(reef?2:6);i++){
      const k=seed+sign*(i*53+9),near=i<3;
      const d=sign*(reef?2.884+.607*i+.139*H(k,6):[3.285,4.732,6.057,7.87,9.71,11.514][i]+1.086*(H(k,29)-.38));
      const t=Math.PI*.5-d/25,deep=reef?1.256+i*1.517:(i%2?.561:1.497)*(.551+H(k,5));
      const p=sample(d,-deep);
      if(nearWet(p)||abs(p[0]-24)<(sea?2.181:2.702))continue;
      const wide=reef?.183:.204+.237*H(k,34),size=(near?.928:1.107)*(.818+.358*H(k,101));
      const scale=wide*size;
      const colors=[root,bark,mix(bark,top,.77)];
      const crystal=frost;
      if((!reef||i!==1)&&H(k,4)>.061){
        const h=scale*(crystal?2.81:1.119+.61*H(k,18)),u=xyz(p,t,.138);
        u[2]=floor(u[0],u[1])-.077;
        if(crystal&&i%2)stone(m,u,scale,h,k,colors,'quartz',frost?M.snow:M.rock);
        else pebble(u,t+H(k,6)*2,scale,h,colors,k);
        for(let j=0;j<1+Math.floor(H(k,9)*3);j++){
          const q=xyz(p,t,(H(k,j+6)-.504)*.531,0,scale*(j%2?1.161:-1.061)*(.873+.851*H(k,j)));
          q[2]=floor(q[0],q[1]);
          if(!nearWet(q))pebble(q,t+j,scale*(.259+.297*H(k,37+j)),h*(.126+.213*H(k,j)),colors,k+j+23);
        }
      }
      if(frost){
        // 迎风坡横向淤积的碎雪，南端高纬没有植被。北面留少量针叶落枝。
        if(id!=='antarctic'&&i%2===0){
          const q=xyz(p,t,-.19),ang=t+.72;
          q[2]=floor(q[0],q[1])-.057;
          for(let j=0;j<8;j++)blade(m,q,ang+j*.561,.294,.178+.076*cos(j),.032,.15,j%2?'#6b816f':'#97aa95');
        }
        continue;
      }
      if(sea){
        const q=xyz(p,t,-.237,-.053);
        q[2]=floor(q[0],q[1])-.009;
        if(!nearWet(q)&&(!reef||i===1))coastShell(q,t+.452,.12+.091*H(k,17));
      }
      const q=xyz(p,t,-.274,0,.152*sign);
      q[2]=floor(q[0],q[1])-.064;
      if(nearWet(q)||abs(q[0]-24)<(sea?2.186:2.5))continue;
      const color=fall?mix(green,'#af7744',.647):green;
      const wind=grain||arid||reeds;
      m.sway=wind?.251:tropical?.11:.176;
      const num=tropical?6:arid||grain?12:8,start=m.w.length;
      for(let j=0;j<num;j++){
        const a=t+2.399*j+.26*H(k,j),r=(.332+.207*H(k,j+42))*size;
        if(tropical){
          const shade=mix(color,'#305344',.521),tip=mix(light,'#88ab5f',.672);
          broadLeaf(m,q,a,r+.023,r*(.323+.582*H(j,k)),.157*size,.28*size,k*13+j,shade,
            mix(shade,tip,.367+.607*H(j,k+31)),'jungle',M.leaf,true);
        }else{
          const leaf=id==='desert'?.078:wind?.026:.061;
          const wilt=temper?.287:.097,height=id==='desert'?1.84:wind?2.147:1.06;
          blade(m,q,a,r+(wind?.102:.023),r*height*(.42+.767*H(j,k)),leaf*size,wilt*size,
            mix(color,light,.104+.642*H(j,k+31)));
        }
      }
      if(grain||reeds||id==='savanna'){
        for(let j=0;j<3;j++){
          const a=t+j*1.491,r=(.351+.192*H(k,j))*size;
          const tip=xyz(q,a,r,1.94*r+.463);
          beam(m,q,tip,.011,color,M.leaf,.009,4);
          if(reeds){
            beam(m,tip,xyz(tip,a,r*.116,.437),.038,'#9d6b47',M.leaf,.027,6);
          }else for(let u=0;u<5;u++){
            const from=mid(q,tip,.737+.048*u);
            blade(m,from,a+(u%2?.793:-.739),.111,.243,.032,.051,light);
          }
        }
      }else if((violet||temper||tropical)&&i%2===(sign>0?0:1)){
        const q0=xyz(q,t+.61,.179,near?.502:.746);
        beam(m,q,q0,.015,color,M.leaf,.012,5);
        if(id==='coffee'||id==='forest'){
          for(let j=0;j<3;j++)m.ball(...xyz(q0,j*2.39,.061,j*.067),.057,.148,id==='forest'?'#98454a':'#ad5349',M.leaf,3,5);
        }else{
          const c=violet?'#ad90bb':id==='jungle'?'#dc8562':id==='orchard'?'#edbeac':'#d8ce9f';
          for(let j=0;j<6;j++)blade(m,q0,t+1.0472*j,.126,violet?.16:.043,.053,.046,c);
          m.ball(...add(q0,0,0,.059),.042,.138,'#b67b3a',M.leaf,3,5);
        }
      }
      if(tropical)flex(m,start,q,.631*size,.1);
      m.sway=sw;
    }
    m.sway=sw;
  }
  const strata={
    forest:['#66635a','#988c73','#8b9e5a'],jungle:['#384e4a','#65735e','#699441'],
    savanna:['#71433d','#9e634d','#bd885d','#be7c55','#dcaf72'],
    desert:['#7a4c43','#a3654b','#c4875f','#a86141','#d4a06d','#e5be81'],
    lake:['#626960','#809580','#a0b28c'],beach:['#78665b','#ad9377','#e4c497'],
    sea:['#345971','#6d969b','#dec399'],mountain:['#5b6873','#897f74','#acaaa0'],
    snow:['#596780','#8ba7b9','#dce4e7'],antarctic:['#446c83','#6c97ad','#99c9d5','#6791ac','#b2d4dc','#d4e4e9','#e9eeef'],
    academy:['#685467','#a18180','#beb198']
  };
  // 贴合已剖分的地面，在石片之间露出土缝。小碎石只保留顶面和断面。
  // 砾石和承台的楔片共用坡度。宽边吃进坡脚，亮面在迎光的一侧偏心，避免俯看是等边硬币。
  function cobble(m,p,a,w,d,c,sd,floor,mat=M.rock,n=6){
    const ring=[],edge=[],h=min(.132,w*.319)+.022;
    const r=max(.036,min(w,d)),x=p[0],y=p[1],u=floor(x-r,y)-floor(x+r,y),v=floor(x,y-r)-floor(x,y+r);
    const N=norm(u,v,2*K*r),key=.217+.419*H(sd,41);
    const crown=xyz(p,a,w*(key-.469),0,d*(.431-H(sd,52))*.58);
    crown[2]=floor(crown[0],crown[1])+h;
    const top={p:crown,n:N,c:tone(c,1.076)};
    for(let i=0;i<n;i++){
      const b=(i+.282*H(sd,51+i))*TAU/n,k=.729+.292*H(sd+1,i)+.116*sin(3*b+sd);
      const x=k*w*cos(b),y=k*d*sin(b),q=xyz(p,a,x,0,y),low=xyz(p,a,x*1.137,0,y*1.137);
      const face=t=>norm(N[0]+t*cos(b+a),N[1]+t*sin(b+a),N[2]-.412*t);
      q[2]=floor(q[0],q[1])+h*(.488+.258*H(sd,i+13));
      low[2]=floor(low[0],low[1])-.043;
      ring.push({p:q,n:face(.529),c:tone(c,.821+.174*H(sd,i+79))});
      edge.push({p:low,n:face(1.047),c:tone(c,.632)});
    }
    strip(m,edge,ring,mat);
    for(let i=0;i<n;i++)tri(m,top,ring[i],ring[(i+1)%n],mat);
  }
  function crystal(m,p,s,sd,id){
    const frost=id==='snow'||id==='antarctic',amethyst=id==='academy';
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
  // 原野里只有根线贴在真实坡面才长出散叶。斜坡上正反两面都用同一组朝天法线，
  // 大、中、小叶相互错开，留出能看见林床和晨光的细缝。岩缝里用带中脉的莲座。
  function undergrass(m,F,p,s,a,sd,lo,green,gold,habit,grain=false,cut=false){
    if(s<=.056)return;
    if(!F){
      const start=m.w.length;
      for(let i=0;i<4;i++){
        const b=a+i*2.39,l=s*(.66+.368*H(sd,i+28));
        broadLeaf(m,p,b,l*.36,l*.572,l*.097,l*.247,sd+i,lo,mix(green,gold,.379),'oval',M.leaf);
      }
      flex(m,start,p,.591*s,.236);
      return;
    }
    const [x,y]=p,tread=F.workGap?.(x,y)??Infinity;
    if(tread<.734)return;
    const bent=habit===1,silver=habit===2,spike=habit===3;
    const wind=a+1.571+.563*(H(sd,51)-.5);
    const clump=spike?1:silver||cut?2:s>.649?3:2;
    const lush=clamp((tread-.922)/.65);
    const tint=mix(green,gold,silver?.571:bent?.46:.321);
    for(let i=0;i<clump;i++){
      const t=H(sd,54+i),dir=wind+i*2.367;
      const reach=(i?.103+.134*t:0)*s;
      const X=x+cos(dir)*reach,Y=y+sin(dir)*reach;
      if(F.wl!=null&&F.floor(X,Y)<F.wl+.037)continue;
      const fall=i?.536+.388*t:1,sz=s*fall*(.182+.818*lush);
      const h=sz*(spike?1.562:cut?.423:bent?.615:silver?.97:.879)*(.779+.342*H(sd,i+9));
      if(h<.078)continue;
      const style=spike?5:grain&&!i&&lush>.65?3:silver&&!i?4:!i&&(!bent&&t>.57||cut)?6:Math.floor(H(sd,i+13)*3);
      const w=(.083+sz*(spike?.297:silver?.401:.534))*(.833+.351*H(sd,i+27));
      const root=mix(lo,green,.188+.166*t),tip=spike?gold:tone(tint,.859+.244*H(sd,i+11));
      m.sprig(F.floor,X,Y,dir,w,h,style,root,tip,spike?.229:bent?.296:.149+.085*t,
        .052+min(.36,h*.162));
    }
  }
  function grasses(m,F,p,s,seed,c,grain=false){
    undergrass(m,F,p,s,H(seed,1)*TAU,seed,tone(c,.654),c,mix(c,'#ffd690',.61),0,grain);
  }
  // 林下的蕨丛沿着弧形叶轴分生。每轴的七对小羽片与嫩梢共用风和叶脉，
  // 折面沿中脉左右起伏，越靠外圈越低垂，靠中心的小叶还没完全舒展。
  function fern(m,p,size,sd,wide=false){
    const begin=m.w.length,count=5+Math.floor(H(sd,61)*3);
    for(let j=0;j<count;j++){
      const inner=j===count-1,a=sd+j*2.399,reach=H(sd,j),tall=H(sd,73+j);
      const radius=size*(.657+.402*reach),sweep=.136*sin(sd+j*2.121);
      const young=inner||tall>.626;
      const color=wide?j%2?'#42805d':'#336d56':young?'#668849':'#497754';
      const tip=mix(color,wide?'#9aba63':'#afbc58',young?.362:.257);
      const shaft=radius*(inner?.47:1),rise=(wide?1.492:inner?1.14:.834)+.46*tall;
      const turn=inner?1.368:2.319+.557*reach;
      const breadth=(wide?.394:.207+.059*reach)*(inner?.618:1);
      const n=wide?6:7,hand=H(sd,j+11)>.5?1:-1;
      const face=(a,b,c)=>{tri(m,a,b,c,M.leaf);m.crownUV(wide?13:14,a.uv,b.uv,c.uv);};
      let last;
      for(let k=0;k<=n;k++){
        const t=k/n,fade=1-t*t*.347;
        const bend=turn*t,axis=sin(bend)*rise*radius;
        const half=breadth*radius*(.22+.78*min(1,t*6))*fade;
        const d=-cos(bend)*rise*turn*radius/(shaft*K)*.746;
        const twist=.322*sin(sd*3.17+j*1.421+t*2.347);
        const tint=mix(tone(color,.746),tip,.134+.85*Math.sqrt(t));
        const now=[-1,0,1].map(side=>{
          const dy=half*side;
          const z=axis+dy*(twist-side*.384);
          const normal=side*.292-twist;
          return {p:xyz(p,a,shaft*t,z,dy+radius*sweep*t*t),
            n:norm(d*cos(a)-normal*sin(a),d*sin(a)+normal*cos(a),1),
            c:tone(tint,side?.952+side*twist*.118:1.104),uv:[side*hand,t]};
        });
        if(last)for(let k=0;k<2;k++){
          face(last[k],last[k+1],now[k+1]);face(last[k],now[k+1],now[k]);
        }
        last=now;
      }
    }
    flex(m,begin,p,.986*size,.34);
  }
  // 莲座的内轮抱拢，外轮叶肩趋平、老叶在砂面自然反卷。手指宽的切口以内颜色稍浅。
  // 横截面为两侧薄、中脊下沉、背面储水鼓起的舟形。芦荟的齿偏白，叶身长于龙舌兰。
  function waxRosette(m,p,s,sd,floor,aloe,large){
    const begin=m.w.length,b=sd*2.4,heart=add(p,0,0,-.083),n=large?15:12;
    if(floor){
      // 黄叶从根冠反卷在砂砾上，旧叶基层层压缩成一圈低矮的纤维鞘。
      const heel=[],shoulder=[],n=9;
      for(let i=0;i<n;i++){
        const a=b+TAU*(i+.22*H(i,sd))/n,out=s*(.106+.052*H(sd,i+321)),r=xyz(p,a,out);
        const foot=floor(r[0],r[1]),tip=xyz(p,a,.031*s,(.141+.051*H(sd,i))*s);
        r[2]=Number.isFinite(foot)?foot-.023:p[2]-.084;
        const nrm=norm(cos(a),sin(a),1.514);
        heel.push({p:r,n:nrm,c:tone('#af9063',.89+.107*H(sd,17+i))});
        shoulder.push({p:tip,n:nrm,c:tone('#827041',.916+.184*H(sd,29+i))});
      }
      strip(m,heel,shoulder,M.leaf);
    }
    const grey=H(sd,251)>.626,alive=aloe?'#547244':grey?'#557879':'#537560';
    const bud=aloe?'#8ba84c':grey?'#9bb59c':'#97ae83',rim=aloe?'#c7b772':'#9e8a56';
    for(let i=0;i<n;i++){
      const f=i/(n-1),dry=i===0||i===2&&H(sd,i+47)<.534,k=sd+i*37.81;
      const a=b+i*2.399+.214*(H(i,sd)-.5),twist=(H(k,35)-.5)*.553;
      const length=s*(.781+H(k,67)*.194)*(aloe?.921:1),live=1-f;
      const height=s*(aloe?1.771:1.446)*(.314+.689*f)*(.841+.223*H(sd,7+i));
      let reach=length*(.899-.774*f);
      if(floor&&i<8){
        const [u,v]=xyz(heart,a,reach),dz=floor(u,v)-p[2];
        if(dz>s*.486)reach*=max(.35,.486*s/dz);
      }
      const width=s*(aloe?.074:.106)*(.728+.321*sin(Math.PI*f));
      const body=dry?'#876042':mix(alive,bud,.047+.422*f+.077*H(k,159));
      const border=dry?'#a07b56':mix(body,rim,aloe?.11:.229);
      const base=tone(body,dry?.62:.512),gloss=mix(body,'#c4d4c2',dry?.08:.177);
      const crease=H(k,218)*.247+.137,grit=H(k,213);
      const section=t=>{
        const q=sin(Math.PI*t),flank=1-.57*f;
        const r=reach*t*(1-flank*crease*q+.154*f*(1-t))+s*.073*live*(1-t);
        const z=height*(t+(.121+live*.331)*q)-s*(.146+grit*.066)*t*t*live;
        const angle=a+twist*t*t,centre=xyz(heart,a,r,z,twist*reach*.216*q);
        if(floor&&t>.172&&i<8){
          const ground=floor(centre[0],centre[1]);
          if(Number.isFinite(ground))centre[2]=max(centre[2],ground+s*(.094+.118*q));
        }
        const bloom=aloe?.697-.591*t+.507*q:.484-.297*t+.727*q;
        const w=width*bloom*(1-.107*t*t),kink=w*live*(.172+.162*grit)*t;
        const wash=mix(body,gloss,.452+.343*q),inside=mix(base,wash,clamp(t*2.166));
        const burn=dry?.838:t>.841&&grit<.312?.441:.018;
        const roll=sin(t*2.59+.41),up=.634+.431*q;
        const front=norm(-cos(angle)*(.176+.647*f),-sin(angle)*(.176+.647*f),up);
        const back=front.map(x=>-x);
        const row=[-1,0,1].map(j=>{
          const leaf=xyz(centre,angle,-abs(j)*.166*w,abs(j)*w*.391*roll+kink*j,j*w);
          const N=norm(front[0]+j*.46*sin(angle),front[1]-j*.46*cos(angle),front[2]);
          const ink=j?mix(mix(base,border,clamp(t*2.72)),'#bb8339',burn):inside;
          return {p:leaf,n:N,c:tone(ink,j<0?.939:j?1.038:1.082)};
        });
        row.push({p:xyz(centre,angle,.114*w,-w*(.284+.141*q)),n:back,c:tone(inside,.802)});
        return row;
      };
      let prev=section(0);
      const slices=large?[.212,.417,.628,.812,.940]:[.36,.668,.883];
      for(const t of slices){
        const next=section(t);
        for(let j=0;j<4;j++){
          const g=(j+1)%4;
          tri(m,prev[j],prev[g],next[g],M.leaf);
          tri(m,prev[j],next[g],next[j],M.leaf);
        }
        if(large&&t>.328&&t<.86&&i<11&&!dry)for(const side of [-1,1]){
          const j=side+1,u=prev[j],v=next[j];
          const tooth={p:xyz(mid(u.p,v.p,.578),a,.014*s,.018*s,.119*width*side),n:v.n,
            c:aloe?'#e7d397':'#765238'};
          tri(m,u,v,tooth,M.leaf);
        }
        prev=next;
      }
      const end=section(1)[1],tip={p:end.p,n:end.n,c:dry?'#805839':aloe?'#d18c4e':'#815339'};
      for(let j=0;j<4;j++)tri(m,prev[j],prev[(j+1)%4],tip,M.leaf);
    }
    flex(m,begin,p,1.07*s,aloe?.083:.061);
  }
  function leafBed(m,p,s,sd,id,F,aloe=false){
    const begin=m.w.length;
    const dry=id==='desert'||id==='savanna',sea=id==='beach'||id==='sea';
    if(sea)return screwPalm(m,p,s,sd);
    if(dry){
      const near=id==='desert'&&hypot(p[0]-15,p[1]-18)<7.32;
      if(near&&F)(F.oasisHeads||=[]).push([p[0],p[1],s*.669]);
      const close=near||!!F&&(F.dist(p[0],p[1])<3.605||p[1]>33);
      return waxRosette(m,p,s,sd,F?.floor,aloe,close);
    }
    const n=10;
    for(let i=0;i<n;i++){
      const a=i*2.399+sd,r=s*(.417+H(sd,i)*.397),h=s*(.42+i*.117);
      const color=i%2?'#7eb759':'#4f8748';
      const q=xyz(p,a,r*(1-i*.029),h),width=.158*s;
      const ridge=xyz(mid(p,q),a,0,s*.46),light=mix(color,'#e8d87b',.516);
      const N=norm(-cos(a),-sin(a),.63),T=norm(.254*cos(a),.254*sin(a),1);
      const middle=mix(color,light,.391),shade=tone(color,.724);
      for(const sg of [-1,1]){
        const A=xyz(mid(p,ridge,.77),a,.021,-.081*s,sg*width),B=xyz(mid(ridge,q,.446),a,.019,-.103*s,sg*width*.754);
        const R=norm(-.338*cos(a)-sg*.753*sin(a),-.338*sin(a)+sg*.753*cos(a),.702);
        m.triN(p,A,ridge,N,R,T,shade,color,middle,M.leaf);
        m.triN(A,B,ridge,R,R,T,color,color,middle,M.leaf);
        m.triN(ridge,B,q,T,R,T,middle,color,light,M.leaf);
      }
    }
    flex(m,begin,p,.749*s,.257);
  }
  const flowers={
    wayside:['#ff9479','#fff7df','#eab346','#ca9ade'],jungle:['#d83d36','#ff9a38','#fbcc53','#f96576'],
    forest:['#fce5bf','#a583ce','#f5b349','#e86d57'],lake:['#9e8bdc','#afcbe2','#fff3c2','#f9bbbc'],
    mountain:['#6a8bd9','#d9b9ff','#fff6d9','#f3d375'],academy:['#c4abed','#ea9eb9','#ffe6ac','#b770ca']
  };
  // 水岸的野花从基部成簇，花心、花瓣的凹面和向阳的背脉各自受光。近路压低叶鞘。
  function waysideBloom(m,p,s,sd,cool=false){
    const start=m.w.length,a=sd*2.398,sun=.17+.26*H(sd,6);
    const h=s*(.781+.364*H(sd,74)),r=s*(.102+.055*H(sd,31));
    const low=xyz(p,a+.34,.047*s,h*.513),q=xyz(p,a,.108*s,h);
    const edge=H(sd,116),ink=cool?(edge<.263?'#aaa6c6':edge<.618?'#7491ba':'#e6d7b0'):
      edge<.28?'#8581b2':edge<.61?'#d58c8a':'#eddaa0';
    const light=mix(ink,'#fffceb',.651),dark=mix(ink,'#6c4059',.357);
    const muted=H(sd,57)>.42?'#658556':'#548065';
    m.stem(add(p,0,0,-.043),low,cool?.021:.015,cool?.014:.011,muted,M.leaf,3);
    m.stem(low,q,cool?.014:.011,cool?.01:.007,'#829362',M.leaf,3);
    for(let i=0;i<4;i++){
      const b=a+i*2.47;
      blade(m,mid(p,low,.174+i*.176),b,s*(.148+.083*H(sd,i+15)),s*(.204+i*.037),
        .034*s,.067*s,i%2?muted:'#7d9958');
    }
    const n=edge<.28?5:6,center=add(q,0,0,.319*r),tip=add(q,0,0,.624*r);
    for(let j=0;j<n;j++){
      const b=a+TAU*j/n,t=r*(.954+.134*H(sd,j)),w=r*(.378+.093*H(sd,j+20));
      const lean=sun*sin(b-.917)+.145*H(sd,j+33);
      const petal=(x,y,z,c)=>{const tilt=.339+lean+z*.117;
        return {p:xyz(q,b,x*t,(z+x*lean)*t,w*y),n:norm(-cos(b)*tilt-sin(b)*y*.32,-sin(b)*tilt+cos(b)*y*.32,1),c:rgb(c)};};
      const C=petal(0,0,0,dark),D=petal(.578,0,.296,ink),lip=petal(.956,0,.537,light);
      for(const sign of [-1,1]){
        const wing=petal(.54,sign,.431,mix(ink,light,.53)),lobe=petal(.915,sign*.593,.782,light);
        tri(m,C,D,wing,M.flat);tri(m,D,wing,lobe,M.flat);tri(m,D,lobe,lip,M.flat);
      }
      const A=xyz(center,b,.298*r),B=xyz(center,b+TAU/n,.298*r);
      m.tri(A,B,tip,j%2?'#ffdf78':'#ecac46',M.flat);
      m.tri(q,A,B,'#a86432',M.flat);
      const fleck=xyz(A,b,.018*r,.244*r);
      m.tri(A,mid(A,B,.411),fleck,'#ffca5f',M.flat);
    }
    flex(m,start,p,s*.477,.27);
  }
  function bankSedge(m,p,s,sd,dry,floor){
    // 湿地细叶一丛从泥里错开，湾内留几支带穗的老茎。草脚顺坡，
    // 侧看有空隙，风吹只动上部。与岸外矮草共用同一层叶脉和遮罩。
    const base=dry?'#765239':'#354d42',tip=dry?'#caa777':'#94ae68';
    const stem=H(sd,32),h=s*(.698+.532*H(sd,31)),copies=stem>.683?3:2;
    const turn=H(sd,23)*TAU;
    for(let j=0;j<copies;j++){
      const a=turn+1.935*j,f=s*(j?.067+.051*H(sd,j):0);
      const size=j?.618+.241*H(sd,j+17):1,w=s*(.264+.183*H(sd,42+j));
      const type=j===0?(stem>.708?5:4):j===1?6:2;
      m.sprig(floor,p[0]+cos(a)*f,p[1]+sin(a)*f,a,w,h*size,type,
        tone(base,.912+H(j,sd+11)*.173),tone(tip,1.003-.111*j),.067+.095*H(sd,j+3),.194*s);
    }
  }
  function wildflower(m,p,s,sd,id){
    if(id==='lake')return waysideBloom(m,p,s,sd,p[0]<=19||p[1]<=29);
    const begin=m.w.length;
    const high=id==='coffee',torch=id==='jungle'||high;
    const colors=torch?flowers.jungle:flowers[id]||flowers.forest,clr=colors[Math.floor(H(sd,116)*colors.length)];
    const tall=id==='academy'||torch,light=mix(clr,'#fffad9',.411),shade=tone(clr,.743);
    const q=xyz(p,sd,.141*s,s*(torch?plumeHeight(sd):.643+.486*H(sd,74)));
    if(!torch)m.stem(p,q,.021,.012,'#517849',M.leaf,3);
    for(const sg of [-1,1]){
      const A=mid(p,q,sg>0?.28:.49),a=sd+sg*1.48;
      if(torch)broadLeaf(m,A,a,.24*s,.42*s,.086*s,.119*s,sd+sg,high?'#35594c':'#326244',high?'#849867':'#7fa84e','jungle',M.leaf,true);
      else blade(m,A,a,.19*s,.36*s,.078*s,.12*s,'#76a74f');
    }
    if(tall){
      const stage=H(sd,98),n=torch?(stage>.817?5:stage>.291?4:3):4;
      const top=xyz(q,sd,.149*s,(torch?.816+.166*(n-3):.947)*s);
      if(torch)tube(m,[[...p,.031*s],[...q,.024*s,'#916034'],[...top,0,'#b47142']],'#716437',M.leaf,3,0,'bud');
      else m.stem(q,top,.032,.016,'#6c9344',M.leaf,3);
      if(torch){
        // 基部展开、轴顶含苞。咖啡园林缘这几株是雾坡野花，与树上白色咖啡花无关。
        const blush=mix(clr,high?'#ae5142':'#c33e31',high?.721:.447);
        for(let i=0;i<n;i++){
          const t=i/(n-1),a=.732*sin(sd)+.292+i*Math.PI+.22*sin(i*1.62+sd);
          const base=mid(q,top,.033+.958*t+.147*t*(1-t));
          riverSpathe(m,base,a,s*(1.069-.515*t*t),sd*11+i,mix(blush,'#d69244',t*t*.53));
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
      const wayside=id==='wayside',cup=id==='mountain'||id==='lake',n=wayside?8:5;
      const r=s*(.154+.059*H(sd,31));
      const center=add(q,0,0,r*.272),eye=add(center,0,0,r*.288);
      for(let j=0;j<n;j++){
        const a=sd+j*TAU/n,t=r*(.919+.137*H(sd,j)),width=r*(wayside?.381:.537);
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
  // 林下小菌从幼小的团帽长到摊开的厚伞。菌柄弯向偏心的盖，
  // 管孔、卷边和起伏的栗色表皮共用环线。不同植株不共用一条白边。
  function toadstool(m,p,s,sd,glow=false){
    const a=TAU*H(sd,2),age=H(sd,6),ripe=H(sd,71),height=s*(.516+.191*ripe);
    const width=s*(.211+.113*age),lean=s*(.052+.094*H(sd,93));
    const q=xyz(p,a,lean,height);
    const under=glow?'#bca5bd':mix('#ebdab2','#cdb672',age*.793);
    const shade=glow?'#856e8e':'#997250',warm=H(sd,83);
    const color=glow?(H(sd,4)>.55?'#80e3d4':'#ce9fe9'):mix('#8e482b','#c57539',warm);
    const smooth=s>.624;
    tube(m,[[...add(p,0,0,-.112),.084*s,shade],
      [...xyz(p,a,.146*lean,.247*height),(.092+.024*age)*s,under],
      [...xyz(p,a,.638*lean,.736*height),.067*s,'#d3b989'],
      [...q,.048*s,shade]],under,M.flat,smooth?7:5);
    const n=smooth?17:12,bulge=.42-.18*age;
    const rim=mix(color,under,.592),dome=mix(color,'#e89351',.146);
    const curve=[[.11,-.121,-1.54,shade],[.768,-.122,-.701,under],[.931,-.084,-.182,rim],
      [1,.012,.203,color],[.871,.139+.026*(1-age),.885,dome],[.55,bulge*.857,1.593,color],[.224,bulge,3.214,dome]];
    const rings=[];
    for(const [w,h,slope,c] of curve){
      const ring=[];
      for(let j=0;j<n;j++){
        const t=TAU*j/n+a,b=sin(t*3.0+.614*sd),rough=H(sd,j+724)-.5;
        const r=width*w*(.979+.053*b+.074*rough+.039*cos(2*t));
        const dh=(.058*sin(t-a+.361)+.027*b+.049*rough)*w;
        const P=xyz(q,t,r,s*(h+dh));
        const N=norm(cos(t)+.167*b,sin(t)+.108*rough,slope);
        ring.push({p:P,n:N,c:tone(c,.987+.203*rough+.042*b)});
      }
      if(rings.length)strip(m,rings[rings.length-1],ring,glow?M.glow:M.flat);
      rings.push(ring);
    }
    const apex={p:add(q,0,0,s*(bulge+.011)),n:[0,0,1],c:color};
    const last=rings[rings.length-1];
    for(let j=0;j<n;j++){
      const k=(j+1)%n;
      tri(m,last[j],last[k],apex,glow?M.glow:M.flat);
      if(!glow&&smooth&&H(sd,j+232)>.44){
        // 局部褪色夹在帽面的一个三角内，不穿过弯曲处。
        const i=H(sd,j+38)>.6?5:4,A=rings[i][j],B=rings[i+1][k],C=rings[i][k];
        const mark=(u,v)=>add(mid(A.p,mid(B.p,C.p,v),u),0,0,.0024);
        const dye=mix(color,'#f5da99',.274+.283*H(j,sd));
        m.triN(mark(.28,.286),mark(.749,.461),mark(.66,.167),A.n,C.n,B.n,dye,dye,rim,M.flat);
      }
    }
  }
  // 靠岸回头时眼高会落在香蒲叶丛里。带状叶向外分蘖，基部宽、叶腹微卷、端部弯细。
  // 在叶片转弯处共用左右两侧的法线和颜色，近水面不用一个直三角撑到梢顶。
  // 河岸的蒲叶卷曲成浅槽，叶背朝天时也会接光。中脊和卷边同根扭转，老叶在过水处软垂。
  function ribbon(m,p,a,r,h,ink,sd,dry=false,floor){
    const drift=H(sd,143)-.5,age=H(sd,684),w=r*(.047+.018*H(sd,366));
    const twist=(.614+.815*H(sd,133))*(drift>0?1:-1);
    const root=mix(dry?'#76663a':'#527851',ink,.412),top=mix(ink,dry?'#e4c77e':'#c1b86a',.277+.081*age);
    // 暴露在风口的老叶先倒伏，贴水内叶保留一两片直立的新芯。尖端从叶绿过渡到晒黄。
    const lift=dry?.721+.262*age:.683+.271*age,fold=dry?.135+.464*(1-age):.312+.199*(1-age);
    const path=t=>{
      const curve=sin(t*3.61);
      const z=h*lift*t*(1+.132*curve-fold*t*t*t);
      return xyz(p,a,r*(.12*t+(1.398-.431*age)*t*t),z,drift*r*(1.154*t*t-(dry?.181:.241)*curve));
    };
    // 小坡跨过地面三角的斜边时，沿中心方向量坡仍会漏掉被侧风拧向山坡的叶梢。
    // 按实际曲线转折处复量一次，整条中脊平顺地抬起，不逐顶点硬折。
    let correction=0;
    if(floor)for(const t of [.491,.721,.913,1]){
      const [x,y,z]=path(t);
      correction=max(correction,(floor(x,y)+.071-z)/(t*t));
    }
    const section=(t,width)=>{
      const turn=a+twist*t*t,curve=sin(t*3.61);
      const mid=path(t);mid[2]+=correction*t*t;
      const dye=mix(root,top,t),tilt=.842+.163*t;
      const gloss=dry?mix(dye,'#d39e53',clamp((t-.72)*2.21)*(1-age)):dye;
      return [-1,0,1].map(side=>{
        const offset=width*w*side;
        const L=xyz(mid,turn,0,offset*(.238+.147*curve)*twist-abs(offset)*.237,offset);
        const k=side===0?1.161:side<0?.951:1.028;
        return {p:L,n:norm(-.457*cos(turn)-side*.568*sin(turn),-.457*sin(turn)+side*.568*cos(turn),tilt),c:tone(gloss,k)};
      });
    };
    let last=section(0,.378);
    for(const [t,w] of [[.224,.819],[.491,1],[.721,.956],[.913,.783],[.989,.438]]){
      const next=section(t,w);
      for(let j=0;j<2;j++){
        tri(m,last[j],last[j+1],next[j+1],M.leaf);tri(m,last[j],next[j+1],next[j],M.leaf);
      }
      last=next;
    }
    const tip=section(1,0)[1];
    for(let j=0;j<2;j++)tri(m,last[j],last[j+1],tip,M.leaf);
  }
  // 在背阴河滩上混生，主脉两侧错开次脉，泥面残叶和地下根茎使用同一根点。
  // 这里的叶片能从侧后方看见，不裁切成一排朝向固定的草簇。
  function dewLeaf(m,base,a,L,h,bow,width,sd,shade,tip,spent){
    const c=cos(a),s=sin(a),drift=width*(.336+.237*sin(sd));
    const hand=H(sd,91)>.5?-1:1,twist=(H(sd,117)-.5)*.797;
    const point=(t,y)=>{
      const arch=t*(1-t)*4;
      const side=width*y*(1+.163*sin(t*9+sd)+y*.082);
      const z=h*t+bow*arch-.355*abs(side)+side*(twist*(t-.249)+.19*sin(4*t));
      const p=xyz(base,a,L*t,z,side+drift*arch*hand);
      const slope=-(h+bow*4*(1-2*t))/(L*K),bank=.42*y-twist*t;
      const n=norm(slope*c-bank*s,slope*s+bank*c,1);
      const dry=.061+.452*sin(t*4+sd)*sin(t*4+sd);
      let color=mix(shade,tip,.68*t+.148+.192*arch);
      color=mix(color,spent?'#996439':'#a99b49',dry*(spent?.623:.167));
      return {p,n,c:tone(color,y===0?1.13:.862+.123*sin(t*9.2+y)),u:hand*y,t};
    };
    const packet=q=>0x200000+0x10000+min(15,Math.round(7*q.t*q.t))*0x40000+
      256*Math.round(q.t*255)+128+Math.round(127*q.u);
    const emit=(u,v,w)=>{
      tri(m,u,v,w,M.leaf);
      const n=m.w.length;m.w[n-3]=packet(u);m.w[n-2]=packet(v);m.w[n-1]=packet(w);
    };
    const b=point(0,0),r=point(.362,0),q=point(.703,0),end=point(1,0);
    for(const i of [-1,1]){
      const x=point(.176+i*.044,.64*i),y=point(.52-.044*i,i),z=point(.822+.034*i,.661*i);
      emit(b,x,r);emit(r,x,y);emit(r,y,q);emit(q,y,z);emit(q,z,end);
    }
  }
  function riverRoom(F,p,r,h,plant){
    if(!F.basin)return true;
    const {shoots,boulders}=F.basin;
    // 沿坡高程分开检验，根下的砂砾允许托住土，不能从已出土的茎中央生出石心。
    const block=plant?boulders:shoots;
    if(block.some(v=>abs(v[0]-p[0])<r+v[3]&&abs(v[1]-p[1])<r+v[3]&&
       p[2]+h>v[2]-.038&&v[2]+v[4]>p[2]-.038&&hypot(p[0]-v[0],p[1]-v[1])<r+v[3]))return false;
    (plant?shoots:boulders).push([...p,r,h]);return true;
  }
  // 陡岸草丛沿着下坡方向偏生，不平摊在岩心。
  function bankCups(m,p,k,s,F,green){
    const r=.168*s,v=F.floor(p[0],p[1]);
    if(v<F.wl+.046||s<.32||(F.workGap?.(p[0],p[1])??Infinity)<.973||
       !riverRoom(F,p,.254*s,.415*s,true))return;
    const gx=F.floor(p[0]-r,p[1])-F.floor(p[0]+r,p[1]);
    const gy=F.floor(p[0],p[1]-r)-F.floor(p[0],p[1]+r);
    const a=Math.atan2(gy,gx)+.532*(H(k,279)-.5),n=3+(k%2);
    const w=m.sway;
    m.sway=.002;
    const foot=add(p,0,0,v-p[2]-.068),root=mix(green,'#213a37',.621);
    const heart=xyz(foot,a,.026*s,.205*s+.041);
    m.stem(foot,heart,.042*s,.027*s,root,M.leaf,4);
    // 湿叶下积着上一轮枯黄的细叶。沿实际坡面铺到石屑里，不把一块黑圆片当成阴影。
    const dead=H(k,15)>.369;
    if(dead){
      const tail=a+(.334+.547*H(k,38))*(k%2?-1:1);
      m.litterLeaf(F.floor,p[0],p[1],tail,.319*s,.055*s,'#3d4130','#8f713d',.016,k);
    }
    for(let j=0;j<n;j++){
      const t=j/n,az=a+(j%2===0?1:-1)*(t*1.68+.38*H(k,j));
      const length=s*(.177+.185*H(k+4,j)),rise=s*(.172+.366*H(k+85,j))*(1-.519*t);
      const old=dead&&j===n-1,lip=mix(green,'#b0bd66',.074+.154*t);
      const joint=mid(foot,heart,.445+.499*(1-t)),base=xyz(joint,az,.066*s,rise*.34+.094*s);
      m.stem(joint,base,.014*s,.009*s,mix(root,'#9b934e',.384),M.leaf,3);
      dewLeaf(m,base,az,length,rise*(old?.071:.839),length*(.372+.195*t),
        length*(.224+.071*H(k,j+3)),4129+k*3+j,root,lip,old);
    }
    m.sway=w;
  }
  function bankLeaf(m,p,a,r,h,ink,sd,rain=false,floor){
    if(rain)return ribbon(m,p,a,r,h,ink,sd,rain==='oasis',floor);
    const curl=H(sd,31),rot=(H(sd,55)-.5)*1.462,bend=.051+.251*H(sd,54);
    const width=r*(.049+.039*H(sd,412));
    // 靠岸老叶在株丛外侧先伏下来，徒长的新叶从内圈抽出。中段略反曲，近水低头时能看过叶肩。
    const crown=H(sd,7);h*=.721+.273*crown;r*=1.054+(1-crown)*.217;
    const turn=t=>a+rot*t;
    const center=t=>xyz(p,a,r*(.19*t+.771*t*t*t),h*t*(1+bend*t*(1-t)-.198*curl*t*t),rot*r*t*t*.53);
    const root=mix('#3b573b',ink,.104),base=mix(ink,'#577460',.426),tip=mix(base,'#c2bd80',.257);
    const rim=(t,w,d)=>{
      const b=turn(t),P=xyz(center(t),b,0,0,d*width*w);
      const n=norm(-cos(b)-d*.274*sin(b),-sin(b)+d*.274*cos(b),.298+.714*t);
      return {p:P,n,c:tone(t<.52?mix(root,base,t/.52):mix(base,tip,(t-.52)/.48),.968+d*.068)};
    };
    const L=[[0,.574],[.263,.943],[.61,.952],[.823,.632],[.969,.182]];
    let last;
    for(const [t,w] of L){
      const left=rim(t,w,-1),right=rim(t,w,1);
      if(last){
        tri(m,last[0],last[1],left,M.leaf);tri(m,left,last[1],right,M.leaf);
      }
      last=[left,right];
    }
    tri(m,...last,rim(1,0,0),M.leaf);
  }
  function reeds(m,p,s,sd,season='summer',bank='lake',floor){
    const begin=m.w.length,w=m.sway;m.sway=.32;
    const basin=bank==='desert',gorge=bank==='jungle',out=basin||gorge;
    // 旱谷的蒲穗更疏，旧穗先蓬开灰黄的绒。林下抽出的新叶避开岸坡，青穗也长得略低。
    const count=out?1+(H(sd,1042)>(basin?.226:.364)?1:0):3;
    for(let i=0;i<8;i++){
      // 绿洲香蒲一簇抽自一条根茎，外层枯叶贴沙。视线顺坡时不应出现一圈没有根颈的碎片。
      const a=sd+i*2.4+(basin?.824*(H(sd,742+i)-.5):0),h=s*(.63+.4*H(sd,i)),r=s*.19;
      const base=xyz(p,a,r*(out?.054:.41),out?-.098:-.16);
      if(out&&floor){
        const ground=floor(base[0],base[1]);
        base[2]=ground-.105;
      }
      const dry=basin&&(i===4||H(sd,i+612)>.771);
      const ink=basin?(dry?'#af8a52':i%2?'#868844':'#a9aa58'):
        gorge?(i%2?'#558056':'#88ac61'):season==='autumn'?'#ad924f':i%2?'#65814b':'#9ca459';
      let span=basin?(i%3===0?.495:.733)+.279*H(63+i,sd):gorge?1.19:1;
      let reedH=h*(dry?.78:1);
      if(gorge&&floor){
        // 陡岸的背坡上叶子应向上迎光，向溪的一面才会披垂。避免贴地向外钻进泥里又从坡顶冒出来。
        const near=xyz(base,a,r*.793),far=xyz(base,a,r*1.398);
        const rise=max(0,floor(far[0],far[1])-base[2]-.105,
          1.828*(floor(near[0],near[1])-base[2]-.105));
        const lift=clamp(rise/(h*.71));
        span=1.19-(.724+.079*H(i,sd))*lift;
        reedH=h*(1+.18*lift);
      }
      bankLeaf(m,base,a,r*span,reedH,ink,sd+i*13,basin?'oasis':gorge,floor);
      if(basin&&dry){
        // 枯鞘从同一根颈弯下来。基部低于沙面，外侧展开后渐褪成麦色。
        const A=xyz(base,a,.021,.301,.017),B=xyz(base,a,.034,.270,-.030);
        const C=xyz(base,a,.07,.466,.048),D=xyz(base,a,.114,.453,-.008);
        const tip=xyz(base,a,.212,.427,.069);
        m.tri(base,A,B,'#7f6035',M.leaf);
        m.tri(A,C,B,'#947a40',M.leaf);m.tri(B,C,D,'#ad8845',M.leaf);
        m.tri(C,tip,D,'#b69554',M.leaf);
      }
      if(i%3!==0||i>=count*3)continue;
      const tip=xyz(base,a,r*.56,h*(gorge?.978:1.12));
      // 曲柄顺着植株外倾，蒲棒下段深、上端轻。与观鱼点新植株同种。
      const d=.018+.054*H(sd,i+61),x=d*cos(a),y=d*sin(a);
      const spent=basin&&(i===3||season==='autumn');
      const color=spent?'#a7764a':gorge&&i===3?'#7d7544':i===0?'#775134':i===3?'#875d35':'#8d663f';
      const len=.184+.213*H(sd,i+71);
      m.stem(base,tip,.016,.011,basin?'#a49354':gorge?'#788848':'#919849',M.leaf,4);
      turn(m,tip,[[.012,-.081,'#60412e'],[.031,-.042,color,x*.06,y*.06],
        [.034,len*.316,color,.28*x,.28*y],[.029,len-.046,mix(color,'#c48940',.264),.81*x,.81*y],
        [.011,len,'#b28149',x,y]],color,M.leaf,7);
      const hair=add(tip,x*1.37,y*1.37,len+.084+.107*H(i,sd));
      m.stem(add(tip,x,y,len-.014),hair,.009,.003,'#c7a36c',M.leaf,4);
      if(spent){
        for(let j=0;j<5;j++){
          const b=a+j*2.4,t=.24+.52*H(sd,j+17),A=add(tip,t*x,t*y,len*t);
          const tip1=xyz(A,b,.053,.014),tip2=xyz(A,b+.51,.049,.057),lip=xyz(A,b,.033,.101);
          m.tri(A,tip1,tip2,'#bf9e6e',M.leaf);m.tri(A,tip2,lip,'#d8bf90',M.leaf);
        }
      }else if(i===3){
        for(const e of [-1,1]){
          const b=a+1.24*e,A=add(tip,.57*x,.57*y,len*.6);
          m.tri(A,xyz(A,b,.04,.057),xyz(A,b,.061,.139),'#d5b57a',M.leaf);
        }
      }
    }
    flex(m,begin,p,s*.635,basin?.247:.294);
    m.sway=w;
  }
  // 扇贝的壳脊随半径张开，文蛤稍圆，螺壳沿生长轴扭转。基部埋入细沙。
  function shell(m,p,s,sd,close=false){
    const a=sd*2.39996,f=H(sd,13),small=s<.188;
    const c=f>.754?'#b87454':f>.477?'#db9371':f>.175?'#d2a995':'#a8929d';
    const lip=mix(c,'#fff2c1',.721),detail=s>.394||close&&s>.202;
    if(f>.675&&s>.167){
      // 冲上沙滩的碎壳只剩两圈残脊。壳唇、最后一圈和手边大螺仍有完整断面。
      const n=detail?25:s<.229?8:s<.359?10:13,path=[];
      for(let i=0;i<=n;i++){
        const t=i/n,R=s*(.066+.267*t*t),angle=a+t*11.13;
        const q=xyz(p,angle,R*1.243,s*(.863-.504*t));
        const bell=i===n?1.156:i===n-1?1.054:1;
        path.push([...q,R*bell,tone(mix(c,lip,.177+.633*t),i%4===1?.841:1)]);
      }
      const end=path.at(-1),inside=mid(end,path.at(-3),.559);
      path.push([...mid(end,path.at(-2),.13),s*.278,lip],[...inside,s*.156,tone(c,.413)]);
      tube(m,path,c,M.flat,detail?9:s<.32?4:5,.092,false);
      return;
    }
    // 扇贝的螺肋从铰合部向外放射，壳缘收薄，上卷后重新贴进沙里。
    const n=small?6:detail?26:s<.324?8:10,w=f>.32?1.109:1.327;
    const org=xyz(p,a,-.319*s,s*.031),d=f>.32?1.08:.931;
    const profile=small||s<.326&&!detail?[.517,.935,1]:detail?[.137,.289,.467,.682,.799,.888,.934,.978,1]:[.467,.876,.958,1];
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
  function under(m,o,k,u,v,z,sd,F){
    const p=[u,v,z],s=.68+H(sd,122)*.48;
    if(k==='mush')return toadstool(m,p,s*.68,sd);
    if(k==='flower')return wildflower(m,p,s,sd,'wayside');
    if(k==='grass')return grasses(m,F,p,s*.73,sd,o.dry?'#bd9e50':'#75a052');
    if(k==='bush')return spray(m,add(p,0,0,.46),.67,.72,o.leaf[sd%o.leaf.length],sd,true,o.snowy);
    if(k==='fern'||k==='bigleaf')return fern(m,p,s,sd,k==='bigleaf');
    if(k==='reed')return reeds(m,p,s*2.2,sd,o.season,F.id,F.floor);
    if(k==='rock')return stone(m,p,s*.83,s*.71,sd,strata.mountain);
    if(k==='glow')return toadstool(m,p,s*.65,sd,true);
  }
  // 循着与地图一致的折线划分路段。每段的中点坐标和朝向都按弧长计算。
  const pathTints={
    coffee:['#866949','#b39166'],forest:['#866451','#c1a274'],jungle:['#77594c','#bc9d72'],
    savanna:['#a77759','#c9ae83'],desert:['#a8856c','#ceb590'],lake:['#8b806c','#cbae85'],
    beach:['#caab84','#e5ce9f'],sea:['#ddc59c','#edd5b3'],mountain:['#947b6d','#cac19f'],
    snow:['#afbaca','#dce2e3'],antarctic:['#90b7bd','#d2e0de'],
    academy:['#998e88','#d9c6ac']
  };
  // 窄物件也可能横跨两块坡面。沿每格地表的同一条对角线裁切图案，保留顶点色。
  // 微起伏只用于把泥色、蹄印和印口分层，不靠漂在草地上方的平面掩盖坡度。
  function imprint(m,F,o,id){
    const mat=o.snowy?M.snow:M.soil,tiles=new Map();
    // 柔化边缘需要插值地表法线，但材质通道仍应等于原地表。用草皮材质覆盖沙地会
    // 在夕照与晴天形成黄纸片状的硬边，尤其出现在潮声海螺前和沙丘的向阳坡。
    const cover=o.snowy?M.snow:['desert','beach','sea'].includes(id)?M.soil:M.grass;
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
        if(cover===M.grass&&F.groundCode)
          cell.film=[F.swatch(u,v).thin,F.swatch(u+1,v+1).thin,F.swatch(s>0?u+1:u,s>0?v:v+1).thin];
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
          const P=[],normal=[],thin=[];
          for(const [x,y,col,dz] of A){
            const a=x-u,b=y-v;
            P.push([x,y,h+a*dx+b*dy+(dz??lift)]);
            if(grass){
              normal.push(interpolate(cell.A,cell.B,cell.C,a,b));
              // 贴着岩土画的笔触也要继承脚下坡面的草盖。只把凸起的泥心磨短，
              // 轮廓仍然接回原草地，不会在同一路面出现两套纹理。
              if(cell.film){
                const [l,r,t]=cell.film;
                const prior=l*(1-max(a,b))+r*min(a,b)+t*abs(a-b);
                const weight=clamp(((dz??lift)-.005)/max(.004,lift-.005));
                thin.push(lerp(prior,max(prior,clamp((col[0]-col[1]+.027)*7.138)),weight));
              }
            }
          }
          for(let i=1;i<P.length-1;i++){
            const [x,y]=P[0],[a,b]=P[i],[c,d]=P[i+1];
            if(abs((x-a)*(d-b)-(y-b)*(c-a))<1e-7)continue;
            m.triN(P[0],P[i],P[i+1],normal[0]||N,normal[i]||N,normal[i+1]||N,
              A[0][2],A[i][2],A[i+1][2],grass?cover:mat);
            if(thin.length)F.groundCode(thin[0],thin[i],thin[i+1]);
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
      const sway=width*.174*sin(2.2*d);
      const depth=.583+.218*sin(.882*d+.35)+.159*cos(d*1.36);
      const tint=tone(color,.867+.173*H(seed,77)+.082*depth);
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
        }else{
          const amount=clamp(.563+.262*depth+.187*H(seed,j+15));
          q[2]=mix(turf(F,q[0],q[1]),tint,fade*amount);
        }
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
    if(!['forest','jungle','savanna','desert','snow','antarctic','mountain'].includes(id))return;
    const [first,second]=F.dens,mark=imprint(m,F,o,id);
    const cold=o.snowy,dry=id==='desert'||id==='savanna';
    const soil=cold?'#a9c6db':id==='forest'?'#988062':'#c89760';
    const ink=cold?'#7096b8':dry?'#ab693a':id==='forest'?'#69513c':'#77522f';
    const trail=(way,kind,step,r)=>{
      const firstTrack=m.p.length;
      tracks(mark,way,kind,step,r,ink,soil,F.seed*83+way.length,!cold&&id!=='desert');
      if(cold)F.pathLayer?.('snow',firstTrack,m.p.length);
    };
    if(id==='forest'){
      tread(mark,F,F.way,.627,soil,73,.032);
      const fox=[[18.74,41.35],[21.34,40.27],[23.38,38.84],[25.13,37.23],second];
      tread(mark,F,fox,.319,cold?soil:'#747e48',55,.057);
      trail(fox,'paw',.57,.139);
      trail([[24.36,36.61],[25.12,35.23],[25.71,33.44],first],'hoof',.715,.178);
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
  function tuft(m,F,p,s,a,sd,palette,grain,cut=false){
    undergrass(m,F,p,s,a,sd,...palette,0,grain,cut);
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
  // 一段归入林床的枯枝。断面、年轮和菌托共用树皮上的点，触碰时归到旁边桦树的拾柴位。
  // 小片丝藓伏在真实石面或木纤维上。先铺能吃进缝里的深色根毡，
  // 再做贴住背光面的偏冠。各层共用锯齿边线，不能在下面露出整圈平切口。
  function pincushion(m,p,N,r,a,sd,col,low=false){
    const v=norm(...N),tilt=abs(v[2])>.8?[1,0,0]:[0,0,1];
    const x=norm(...cross(v,tilt)),y=cross(v,x),n=low?5:8;
    const span=.492+.461*H(sd,61),rise=(low?.34:.471)*(.673+.619*H(sd,27));
    const at=(u,w,h)=>{
      const dx=u*cos(a)-w*sin(a),dy=u*sin(a)+w*cos(a);
      const d=k=>r*(x[k]*dx+y[k]*dy+h*v[k]);
      return add(p,d(0),d(1),d(2)*K);
    };
    const c=mix(col,'#7a9851',H(sd,49)*.202);
    const peak={p:at(.097,.086,rise),n:v,c:tone(c,1.112)};
    const skirt=[],tufts=[];
    for(let i=0;i<n;i++){
      const t=(i+H(sd,14+i)*.257)*TAU/n,d=.718+.443*H(i,sd);
      const u=d*cos(t),w=d*sin(t)*span,amount=.522+.246*H(sd,6+i);
      const shoulder=at(u*amount,w*amount,rise*(.518+.294*H(i,sd+41)));
      const diff=at(u,w,0).map((q,i)=>(q-p[i])/(i===2?K:1)/r);
      const side=k=>norm(...v.map((z,j)=>z+diff[j]*k));
      skirt.push({p:at(u,w,-.194),n:side(2.713),c:tone(c,.562+.106*H(sd,81+i))});
      tufts.push({p:shoulder,n:side(.852),c:tone(c,.832+.254*H(i,sd+19))});
    }
    strip(m,skirt,tufts,M.moss);
    for(let i=0;i<n;i++)tri(m,peak,tufts[i],tufts[(i+1)%n],M.moss);
  }
  // 倒木上的湿面有缺口，亮面爬上树皮的纵裂，贴土的一头比另一头厚。
  function nurseryLog(m,skin,at){
    for(let j=0;j<53;j++){
      const sd=513+j,h=.417+7.09*H(3,sd);
      const i=(j%3===0?3.147:4.862)+sin(h*2.7)*.739+(H(sd,17)-.5)*2.674;
      if(h>2.17&&h<3.28&&i<4.87||h>6.411&&i>4.189)continue;
      const p=at(i,h,-.003),n=skin[Math.floor(h)][Math.round(i)].n;
      const r=(.051+.123*H(sd,41))*(j%3===0?1:.714);
      const c=mix('#365344','#91a652',.086+.557*H(sd,81)+.134*cos(2.15*h));
      pincushion(m,p,n,r,.314+.53*H(sd,74),sd,c,j%3!==0);
      if(j%7!==0)continue;
      // 朽木上偶尔萌发的小叶。先扎在绒层里，再向上收束。
      const start=m.w.length;
      const stem=add(p,0,0,.172);
      beam(m,p,stem,.009,'#777948',M.leaf,.006,3);
      for(let k=0;k<3;k++){
        const b=sd+2.4*k,w=.073+.083*H(sd,k+5);
        broadLeaf(m,mid(p,stem,1-.218*k),b,w,.11,w*.423,.078,sd+k,'#4b7250','#a5ba63','oval',M.leaf);
      }
      flex(m,start,p,.273,.103);
    }
  }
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
        const damp=clamp((sin(b)-.17)*(.613+.358*cos(j*1.83+i*.59)));
        const col=ice?'#ddeef6':mix(i%4===0?'#8d6345':bark,'#465739',damp);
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
    if(!cold)nurseryLog(m,skin,at);
    for(let j=0;j<61;j++){
      const i=.214+6.789*H(j,316),h=.414+7.01*H(j,533),green=i>1.43&&i<5.62&&H(j,43)<.571;
      const d=(green?.227:.672)*(.497+.831*H(j,55)),w=(green?.363:.098)*(.473+.806*H(j,42));
      const upper=at(i,h-d,.007),lower=at(i+.094,h+d,.007);
      const A=at(i-w,h+.089,.011),B=at(i+.081,h-.093,.018),C=at(i+w,h,.007);
      const dark=green?cold?'#c6d7de':'#43492d':'#452d25',pale=green?cold?'#eef6f3':'#829348':'#a8704a';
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
    if(F.workGap?.(x,y)<.843+s)return;
    const w=.237+.131*H(sd,14),u=x+s*.447*cos(a),v=y+s*.447*sin(a);
    m.litterLeaf(F.floor,u,v,a,s,s*w,tone(color,.796),mix(color,'#ecd594',.32),.059*s+.016,sd);
  }
  // 落果沿坡滚到叶间。侧躺的橡实只有小端接一截梗，粗纹的壳斗包住果肩。
  function fallenAcorn(m,F,p,a,sd){
    const s=.775+.24*H(sd,83),x=p[0],y=p[1],z=F.floor(x,y);
    const low=xyz(p,a,-.104),high=xyz(p,a,.104),grade=(F.floor(high[0],high[1])-F.floor(low[0],low[1]))/.208;
    const tip=mix('#874927','#ae622b',H(sd,19)),husk=mix('#563a28','#856334',H(sd,34));
    const at=(d,r,c)=>[x+d*s*cos(a),y+d*s*sin(a),z+s*(.091+grade*d),s*r,c];
    const shell=[at(-.107,.006,'#593528'),at(-.094,.023,tip),at(-.062,.05,tip),
      at(-.011,.062,tone(tip,1.162)),at(.027,.06,tip),at(.024,.068,tone(husk,.862)),
      at(.048,.071,husk),at(.084,.046,tone(husk,1.248)),at(.106,.012,husk)];
    tube(m,shell,tip,M.flat,7,.021,true);
    const stalk=xyz(p,a,.134*s,.107*s+.14*grade*s,.017);
    m.stem(shell.at(-1).slice(0,3),stalk,.012*s,.007*s,'#664e30',M.bark,4);
  }
  // 呼应屋侧的滴水线。流水从露岩下绕开人脚，湿侧先长地钱与蓑衣蕨，坡顶留出透光的空隙。
  function forestDrip(m,o,F){
    const places=[[9.35,29.41,.951],[9.896,29.33,.746],[10.227,29.979,.638],[10.21,29.32,.574],
      [10.684,30.238,.781],[10.55,30.873,.687],[11.06,31.067,.574],[11.412,30.99,.624],
      [11.574,31.62,.454],[11.97,31.018,.647],[12.45,32.219,.648],[12.832,32.117,.521],
      [12.602,32.984,.63],[13.151,33.149,.43],[9.624,28.414,.47],[9.32,27.939,.727]];
    const snow=o.snowy;
    for(const [i,[x,y,s]] of places.entries()){
      if(F.dist(x,y)<.89+s*.383||roomGap('forest',F,x,y)<.479+s*.213||F.workGap?.(x,y)<1.314)continue;
      const k=i+52,p=[x,y,F.floor(x,y)-.042],g=F.floor;
      const c=g(x-.15,y)-g(x+.15,y),d=g(x,y-.15)-g(x,y+.15);
      const a=Math.atan2(d,c);
      if(!snow){
        // 每片贴地落叶由地表取高，边缘被根系掀起。不给陡坡盖上一排圆垫。
        for(let j=0;j<3;j++){
          const t=a+.64*(j-1),u=xyz(p,t,s*H(k,j)*.407);
          litter(m,F,u[0],u[1],t+H(k,j+43)*2.09,s*(.132+.124*H(k,68+j)),k*37+j,
            o.season==='autumn'?j===2?'#c7853c':'#a06023':j===1?'#867244':'#7b794a');
        }
      }
      if(snow){
        if(i%3===1)winterSedge(m,p,s*.73,a,k);
      }else if(i===0||i===4||i===9||i===15)fern(m,p,s*.767,k+437);
      else {
        const start=m.w.length;
        for(let j=0;j<6;j++){
          const b=a+(j-2.5)*1.192,l=s*(.328+.287*H(k,j+12)),z=l*(.412+H(j,k+76));
          const down=max(0,cos(b-a))*.736;
          broadLeaf(m,p,b,l,z-down*l,.361*l,.459*l,k+j,'#354934',
            j===0?'#839142':j&1?'#82a345':'#618149','oval',M.leaf,true);
        }
        flex(m,start,p,.39*s,.169);
      }
    }
  }
  function forestFloor(m,o,F){
    forestDrip(m,o,F);
    const cold=o.snowy,fall=o.season==='autumn';
    const herb=fall?['#69402b','#996439','#e2ac31']:['#214c42','#5e923e','#afbf56'];
    const moss=cold?['#758ba0','#91aec1','#d2e6f1','#edf5fa']:['#403e36','#5a5747','#68714d','#738655'];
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
        ledge(m,'forest',o,F,p,1.357*j,r,r*(.746+.783*H(43,j)),152+j);
        for(let g=0;g<4;g++){
          const s=j*17+g,q=xyz(p,s,r*(.54+.521*H(s,4)));
          q[2]=F.floor(q[0],q[1])-.037;
          const d=.186*r+.114*H(s,7);
          if(!cold&&g%2)pincushion(m,add(q,0,0,.039),[0,0,1],d*1.23,s+.41,s+67,moss[2],true);
          else if(cold)frostTalus(m,q,d,.117+.117*H(s,5),s+67,F);
          else stone(m,q,d,.117+.117*H(s,5),s+67,moss,'chips',M.rock,.76,F);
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
          if(F.open(x,y)<.036||j>1||roomGap('forest',F,x,y)<1.2||F.workGap?.(x,y)<1.09)return;
        if(i<2&&abs(y-37.7-(x-22.53)*.393)<.43&&x>19.92&&x<22.73)return;
          if(j===0&&H(sd,73)>.876)berryBush(m,p,s*1.27,sd,o);
          else if(j===1&&H(sd,63)>.242)winterSedge(m,p,s*.84,-.23,sd);
        });
      }
      for(const [k,[x,y,s]] of [[19.13,37.53,1.36],[22.39,36.27,1.03],[26.89,40.51,1.34],
        [27.22,39.92,1],[16.07,39.1,1.16],[14.04,36.36,.96]].entries()){
        // 雪沿偃松从根部斜出三四小枝，最长的针叶会扫进护林人换班时的小腿。
        // 按枝梢向人行侧的最大伸展留一段风量，不把根推到石路上。
        const room=((F.workGap?.(x,y)??Infinity)-.894)/.818;
        if(room>.481)brushTip(m,[x,y,F.floor(x,y)-.051],min(s,room),861+k,F);
      }
    }else for(const [i,way] of banks.entries()){
      swath(F,way,i===4?1.4:.842,517+i*29,(p,size,sd,j,t)=>{
        const [x,y]=p,open=F.open(x,y);
        const s=size*(.427+.674*clamp(.62+open));
        if(i<2&&abs(y-37.7-(x-22.53)*.393)<.24&&x>19.92&&x<22.73)return;
        tuft(m,F,p,s,.836,sd,herb,false);
        if(F.workGap?.(x,y)<1.067+.653*s)return;
        if(j===0&&H(sd,3)>.368&&open>.327){
          if(i===4||i===1||i===0||i===3){
            for(let h=0;h<3;h++)broadLeaf(m,p,sd+2.4*h,s*(.351+.093*H(sd,h)),s*.58,s*.123,s*.212,sd+h,
              herb[0],h?herb[h]:herb[1],'oval',M.leaf,true);
          }else if(i===5||i===6)toadstool(m,p,s*.766,sd);
        }
        if(j===2&&open>-.656&&H(sd,3)>.358){
          const col=fall?'#ed9553':o.season==='spring'?'#fff9de':i%2?'#aba9ed':'#f6dc87';
          fieldBloom(m,p,s*(.582+.361*t),sd,1,col,herb[1]);
        }
      });
    }
    if(!cold)for(const [j,[x,y,s]] of [[21.58,36.7,.758],[23.17,37.42,.804],[19.61,37.5,.936],
      [20.67,34.37,1.172],[27.484,41.682,.974],[28.76,38.38,.834],[20.58,43.65,.943],
      [15.74,38.07,.742],[14.63,34.19,.693],[13.23,36.11,.881]].entries()){
      if(F.workGap?.(x,y)<1.064+1.193*s)continue;
      fern(m,[x,y,F.floor(x,y)-.052],s,301+j);
    }
    // 叶片顺坡压在弯道外侧，少量碎壳留在栎树下。雪天只有倒木和苔石露出。
    if(!cold)for(const [i,[x,y,r]] of [[22.52,37.41,2.84],[25.69,39.76,2.65],
      [17.87,39.37,1.81],[14.05,35.85,1.97],[20.84,42.32,1.48]].entries()){
      for(let j=0;j<(fall?75:48);j++){
        const sd=i*127+j,a=j*2.4,d=r*H(sd,93),u=x+cos(a)*d,v=y+sin(a)*d;
        const p=[u,v,F.floor(u,v)+.061],s=.092+.211*H(sd,81);
        if(F.workGap?.(u,v)<.57+s)continue;
        const color=fall?mix('#b34525','#e7a03a',H(sd,51)):mix('#80603f','#b6a858',H(sd,73));
        if(i===3&&j%9===0){
          fallenAcorn(m,F,p,a+H(sd,46),sd);
        }else litter(m,F,u,v,a+2.318*H(sd,53),s,sd,color);
      }
    }
  }
  // 被雪压弯的干穗和伏在地面的杜松。雪留在枝条上缘，种粒沿着弧线成对下垂。
  // 冬季的苔草只留一束折腰的干秆。籽壳顺同一根穗轴向下，弯叶各自从雪里探出。
  function winterSedge(m,p,s,a,sd){
    const w=m.w.length,brown='#937049',bleach='#d6bd8c';
    a+=.51*H(sd,47)-.19;
    const bow=xyz(p,a,s*.108,.61*s),bend=xyz(p,a,s*.286,.987*s),tip=xyz(bend,a,.317*s,-.029*s);
    tube(m,[[...p,.017*s],[...bow,.012*s],[...bend,.009*s],[...tip,.004*s]],brown,M.grass,3);
    for(let k=0;k<6;k++){
      const root=mid(bend,tip,(k+.52)/6),side=k%2?1:-1,L=s*(.067+.04*H(sd,k));
      const end=xyz(root,a,L,-L*(1.26+.637*H(k,sd)),L*.62*side);
      const shoulder=xyz(mid(root,end,.42),a,.012*s,.022*s),n=norm(-cos(a),-sin(a),.59);
      const A={p:root,n,c:brown},B={p:end,n,c:bleach};
      for(const sign of [-1,1]){
        const c=side>0?'#bc995e':'#c5a36b';
        const C={p:xyz(shoulder,a,0,0,.018*s*sign),n:norm(-sin(a)*sign,cos(a)*sign,.67),c};
        const D={p:add(shoulder,0,0,.039*s),n:[0,0,1],c:bleach};
        tri(m,A,C,D,M.grass);tri(m,D,C,B,M.grass);
      }
    }
    for(let i=0;i<3;i++){
      const angle=a+(i-1)*(.82+H(sd,i)*.648),l=s*(.28+H(i,sd+1)*.196);
      const h=s*(.33+.371*H(sd,11+i)),turn=sin(sd+i)*.075*s;
      let last;
      for(let j=0;j<5;j++){
        const t=j*.25,v=1-t,sg=cos(t*1.71+.15),e=t*t*(2-t);
        const q=xyz(p,angle,l*e,h*t*(2.14-1.44*t),turn*t);
        const row=[-1,1].map(side=>({p:xyz(q,angle,0,(1-sg)*side*.023*v*s,.018*s*side*(.036+.964*v)),
          n:norm(-cos(angle)*(1-1.66*t),-sin(angle)*(1-1.66*t),.13+.84*e),c:mix(brown,bleach,t*.785+.078*(side+1))}));
        if(last){tri(m,last[0],last[1],row[1],M.grass);tri(m,last[0],row[1],row[0],M.grass);}
        last=row;
      }
    }
    flex(m,w,p,.581*s,.138);
  }
  // 雪面把偃松的老枝埋掉，只留压向下风的短梢。迎风一面有褐色芽鳞，
  // 针叶由各自的短枝出发，侧生的长针和轴上的密针共用风权重。
  function brushTip(m,p,s,sd,F){
    const begin=m.w.length,a0=-.542+.687*(H(sd,1)-.5),slope=.147+.29*H(sd,3);
    const bark='#76513c',dark='#253e36',base='#475b40';
    const tint=mix('#99a15f','#98afa1',H(sd,94)*.871);
    for(let k=0;k<5;k++){
      const seed=sd*37+k,sg=k%2?1:-1;
      const a=a0+(k-2)*.404+.337*(H(seed,37)-.5),d=s*(.361+.322*H(seed,57));
      const root=xyz(p,a0,-s*(.113+H(seed,92)*.164),-s*.245,s*(k-2)*.128);
      const h=s*(.443+.284*H(seed,76)+slope*(k===2?.921:.289));
      const bend=xyz(root,a,d*.483,h*.541,-sg*s*.046),tip=xyz(root,a,d,h,.034*s*sg);
      const bud=xyz(tip,a,.047*s,.049*s);
      tube(m,[[...root,.031*s],[...bend,.018*s],[...tip,.016*s,'#815634'],[...bud,.003*s,'#bb9259']],bark,M.bark,4,0,'bud');
      const leafy=mix(base,tint,H(seed,27)*.394),colour=mix(leafy,tint,.659);
      for(let i=0;i<9;i++){
        const f=(i+.53)/9,j=seed*13+i,t=.27+.71*f;
        const q=t<.483?mid(root,bend,t/.483):mid(bend,tip,(t-.483)/.517);
        const side=(i%2?1:-1)*(1.13-.784*t),angle=a+side+.155*(2*H(j,48)-1);
        const l=s*(.243+.133*H(j,15))*(1-.282*t),lift=l*(.357+.929*f+.578*H(j,61));
        // 每一束都收拢到新芽，间或向旁边分叉。两侧轮廓由长针构成，细梢随末段上翻。
        needles(m,q,angle,l*.883,lift,.103*l,j,dark,mix(leafy,colour,.284+.589*f));
        for(let v=0;v<4;v++){
          const phase=H(j,72+v),r=l*(.66+.659*phase),az=angle+(v-1.5)*.216+.237*phase;
          const height=lift*(.473+.836*H(j,v+31))+.034*s*v;
          const N=norm(-cos(az)*.415,-sin(az)*.415,.863),roll=(.25+.847*phase)*sg;
          const point=xyz(q,az,r,height);
          const A={p:q,n:N,c:dark},B={p:point,n:N,c:mix(colour,'#dabe67',.139+.379*phase)};
          const shoulder=(t,sign)=>{
            const width=sign*s*(.011-.006*t);
            const pt=xyz(mid(q,point,t),az,-.079*r*sin(t*3.14),width*roll+.041*s*sin(t*3.14),width+side*.014*s);
            return {p:pt,n:N,c:mix(leafy,B.c,t)};
          };
          const C=shoulder(.346,-1),D=shoulder(.346,1),E=shoulder(.763,-1),F=shoulder(.763,1);
          tri(m,A,C,D,M.leaf);tri(m,C,D,F,M.leaf);tri(m,C,F,E,M.leaf);tri(m,E,F,B,M.leaf);
        }
      }
    }
    flex(m,begin,p,s*.692,.046);
    // 根旁被风拖出缓坡。坡脚贴合实际凹凸，最外侧沉入雪层。
    const under=F.floor;
    for(let k=0;k<2;k++){
      const q=xyz(p,a0,s*(k?.102:-.172),0,s*(k?.16:-.164));
      const r=s*(k?.314:.38),z=s*(.112+.094*H(sd,41+k));
      const top=xyz(q,a0,r*.048,z);
      top[2]=max(top[2],under(top[0],top[1])+z*.654);
      let last;
      for(const [f,u] of [[1,-.163],[.823,.087],[.54,.517],[.256,.953]]){
        const ring=[];
        for(let i=0;i<11;i++){
          const a=TAU*i/11,X=cos(a),Y=sin(a),l=r*f*(.878+.259*H(i,sd+k)+.101*sin(sd+3*a));
          const pt=xyz(top,a0,l*X*1.411-(1-u)*r*.364,0,l*Y*.906);
          const weight=u<0?0:clamp(u+.036*X*sin(3*a));
          pt[2]=lerp(under(pt[0],pt[1]),top[2],weight)+(u<0?-.047:0);
          const slope=sin(f*Math.PI)*.156;
          const n=norm(cos(a+a0)*slope,sin(a+a0)*slope,1);
          ring.push({p:pt,n,c:mix('#e0e9f0','#eff6fc',weight)});
        }
        if(last)strip(m,last,ring,M.snow);
        last=ring;
      }
      const cap={p:top,n:[0,0,1],c:'#eff6fc'};
      for(let i=0;i<11;i++)tri(m,last[i],last[(i+1)%11],cap,M.snow);
    }
  }
  // 雨林的竹道两侧聚着凤梨和蝎尾蕉。虎迹处的阔叶向外倒，露出踩湿的泥土。
  function jungleEdge(m,F){
    const sites=PP.FIELDWORK?.sites?.('jungle')||[];
    const shade=['#244737','#468246','#a5be53'];
    for(const [i,[x,y,s]] of [[17.98,39.76,1.24],[19.82,38.04,.713],[23.13,39.93,.563],
      [25.76,39.18,.786],[29.28,41.34,1.12],[26.76,45.19,.923],[21.04,43.13,1.18],
      [18.02,36.72,.943],[21.89,35.52,.54],[30.13,42.97,.88]].entries()){
      if(atCraft(sites,x,y,s*1.184))continue;
      const z=F.floor(x,y);
      rosette(m,[x,y,z-.08],i*.37,s,i+411,false);
      if(s>.731){
        const u=x-.296*s,v=y+.232*s;
        wildflower(m,[u,v,F.floor(u,v)-.064],s*.931,i+147,'jungle');
      }
      for(let j=0;j<9;j++){
        const sd=i*11+j,u=x+cos(sd*2.4)*s*H(sd,17),v=y+sin(sd*2.4)*s*H(sd,23);
        if(atCraft(sites,u,v,.508)||F.dist(u,v)<1.211||F.lamps.some(([x,y])=>hypot(x-u,y-v)<.664))continue;
        const p=[u,v,F.floor(u,v)-.047];
        if(j%4===1)leafBed(m,p,s*.511,sd,'jungle');
        else tuft(m,F,p,s*.619,sd,sd,shade,false);
      }
    }
    for(const [i,way] of [
      [[18.09,35.72],[18.81,37.94],[20.04,39.42],[21.54,40.61],[22.27,42.78]],
      [[26.89,37.37],[25.59,39.03],[23.26,39.84],[21.04,37.39]],
      [[26.41,44.44],[28.16,43.02],[30.46,42.86],[32.77,42.72]]
    ].entries()){
      swath(F,way,.827,256+i*101,(p,size,sd,j)=>{
        const [x,y]=p,s=size*(.361+.446*clamp(F.open(x,y)+.37));
        if(atCraft(sites,x,y,.418)||F.dist(x,y)<1.155||roomGap('jungle',F,x,y)<1.232)return;
        tuft(m,F,p,s,sd,sd,shade,false);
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
  function flagstone(m,id,at,step,sd,left,right,col,small,snowy,workGap){
    const alpine=id==='mountain',forest=id==='forest',mat=snowy?M.snow:M.rock;
    const n=small?7:10,round=forest?.897:alpine?.691:.814,phase=TAU*H(sd,143);
    const half=(right-left)*.5,v=left+half,len=step*(small?.287:.471),u=(step*.46-len)*(H(sd,29)*2-1);
    // 常搬木炭的小径踏石已压入地表。用整块石的长短轴留出平整的踩踏面，
    // 避免一块石头在鞋底中央突然折弯，冬天的压雪同样如此。
    const [x0,y0]=at(u,v),gap=(workGap?.(x0,y0)??Infinity)-hypot(len,half);
    const height=(small?.069:alpine?.124:.101)*(.837+.297*H(sd,42));
    const rise=lerp(.019,height,clamp((gap-.919)*1.275)),base=at(u,v,rise);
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
  // 湖岸用顺路架起的长木道。相邻段共用转角的斜截面，板缝沿纤维走，转弯处不张成扇形。
  // w 复用引擎的锯板横纹坐标。纹理只在自己这块板上长，不会再在板心切出假接缝。
  function sawnFace(m,a,b,c,d,tint,row,lo=0,hi=1){
    const k=m.w.length,code=-64-row*2-.2;
    m.quad(a,b,c,d,tint,M.plank);
    m.w[k]=m.w[k+1]=m.w[k+3]=code-lo;
    m.w[k+2]=m.w[k+4]=m.w[k+5]=code-hi;
  }
  // 挤在托木旁的老丛宽、伸向步道的嫩芽矮。每一簇都有自己的稀疏带，给搬桶和小动物留出通路。
  function deckBank(m,o,F,at){
    const dry=o.season==='autumn',ice=o.snowy,plots=PP.FIELDWORK?.sites('lake')||[];
    const left=ice?'#b8b598':dry?'#95724f':'#49695a',head=ice?'#ebeee1':dry?'#d1ad6e':'#a0b973';
    const wet=ice?['#696963','#9eb1b7','#d3deda']:['#544d46','#766d59','#928771'];
    const patch=(j,t,side,runs)=>{
      const sd=j*73+side*41+t*1024;
      for(let k=0;k<runs;k++){
        const seed=sd+k*41,h=H(seed,4),lane=H(seed,7),s=lane*.55+.43;
        // 近木缘的叶弓按与整条折线的最短距离收窄，内角不能扫进另一段的板面。
        const [x,y]=at(j,t+(h-.5)*.507,side*(1.199+.882*lane),0);
        const d=F.dist(x,y);
        if(d<1.184||F.lamps.some(([a,b])=>hypot(a-x,b-y)<.439)||
           atCraft(plots,x,y,.168)||roomGap('lake',F,x,y)<.27||nearPier(x,y,.19))continue;
        const p=[x,y,F.floor(x,y)-.032],r=min(d-1.07,.13+.316*s);
        if(p[2]<F.wl+.055)continue;
        if((k%9===3||ice&&k%7===3)&&d<1.67){
          stone(m,p,min(r,.074+.086*h),.172+.162*h,seed,wet,'chips');continue;
        }
        if(ice&&h>.36)continue;
        const start=m.w.length,size=s*(ice?.65:1)*(1-.646*abs(h-.5));
        const hue=mix(left,head,.178+.512*H(seed,9));
        if(k%4===1&&!ice){
          // 匙形阔叶向外翻，迎光的一面只在叶脊提亮。
          for(let i=0;i<6;i++){
            const f=.43+.552*H(seed,23+i);
            blade(m,p,seed+i*2.399,r*f,.49*size*(1.27-f),.066*size,.285*size,hue);
          }
        }else{
          // 莎草的剑形叶从同一叶鞘抽出，外叶倒伏，内叶竖直。
          const z=size*(.86+.47*H(seed,14));
          for(let i=0;i<8;i++){
            const a=seed+2.4*i,wide=(i+1)/8,t=H(seed,i+82),w=size*(.017+.019*t);
            const len=r*(.14+.83*wide),rise=z*(.93+.052*t-.58*wide);
            const base=xyz(p,a,min(.057,len*.294),-.048);
            const f=xyz(p,a,len*.448,rise*(.716+.298*wide),-w),g=xyz(p,a,len*.448,rise*.787,w);
            const end=xyz(p,a,len,rise,.034*size),N=norm(-cos(a),-sin(a),wide+.35);
            const T=norm(-cos(a),-sin(a),wide*2.1+.65),c=tone(hue,.93+.229*t);
            m.triN(base,f,g,N,N,T,tone(left,.782),c,hue,M.grass);
            m.triN(f,g,end,N,T,T,c,hue,mix(c,head,.62),M.grass);
          }
        }
        flex(m,start,p,r,.149);
      }
    };
    for(const a of [[1,.54,-1,14],[1,.759,1,17],[2,.47,1,17],[2,.41,-1,12],[3,.574,-1,19],
      [3,.71,1,13],[4,.39,1,17],[5,.633,-1,13],[5,.51,1,17],[6,.57,1,12],[6,.32,-1,14]])patch(...a);
  }
  function marshDeck(m,o,F,offsets){
    const {way,floor,seed}=F,widths=[-1.024,-.614,-.236,.179,.601,1.024];
    const crossAt=(i,t,v,z)=>{
      const a=way[i-1],b=way[i],u=offsets[i-1],w=offsets[i];
      const x=lerp(a[0],b[0],t)+v*lerp(u[0],w[0],t);
      const y=lerp(a[1],b[1],t)+v*lerp(u[1],w[1],t);
      return [x,y,floor(x,y)+z];
    };
    deckBank(m,o,F,crossAt);
    for(let j=1;j<way.length;j++){
      const a=way[j-1],b=way[j],dx=b[0]-a[0],dy=b[1]-a[1],length=hypot(dx,dy);
      const n=Math.ceil(length/.419),along=abs(dx)>abs(dy)?0:32,sd=seed*719+j*17;
      const sample=(u,v,z)=>crossAt(j,u/length,v,z);
      // 托木位于斜接处和板身下方，横过五块板，桩头贴到土面。外缘留出修补与换板的着力处。
      const sleepers=Math.ceil(length/1.99);
      for(let i=j===1?0:1;i<=sleepers;i++){
        const u=length*i/sleepers,cap=1.117+.088*H(sd,i+98),beam='#634c3e';
        for(let p=0;p<6;p++){
          const left=cap*(p/3-1),right=cap*((p+1)/3-1);
          m.stem(sample(u,left,.015),sample(u,right,.015),.091,.091,beam,M.plank,5);
        }
        for(const side of [-1,1]){
          const foot=sample(u,(cap-.055)*side,.067);
          m.cyl(foot[0],foot[1],foot[2]-.48,foot[2]+.018,.088,.076,'#765c47',M.plank,7);
        }
      }
      for(let k=0;k<5;k++){
        const id=sd+k,edge=k===0||k===4,repair=j===3&&k===1||j===5&&k===4;
        const from=widths[k]+.006,to=widths[k+1]-.006;
        const level=.198+.017*(H(id,8)-.5)+(repair?.012:0);
        const base=repair?'#b48a5b':mix('#765a48','#ae9072',.216+.638*H(id,7));
        const tint=repair?base:mix(base,edge?'#837c69':'#b5aaa1',edge?.205:.276);
        const shadow=tone(base,.605),row=along+1+Math.floor(H(id,12)*30);
        const at=(u,s,z=0)=>sample(u,lerp(from,to,s),level+z);
        let L,R;
        for(let i=0;i<=n;i++){
          const end=i===0||i===n,u=i===0?.0075:i===n?length-.0075:i*length/n;
          const left=at(u,0,end?-.009:0),right=at(u,1,end?-.009:0);
          if(i){
            sawnFace(m,L,left,right,R,tint,row);
            for(const [p,q] of [[L,left],[right,R]])m.quad(p,add(p,0,0,-.184),add(q,0,0,-.184),q,shadow,M.plank);
          }
          if(end){
            m.quad(left,right,add(right,0,0,-.184),add(left,0,0,-.184),tone(base,.752),M.plank);
            const sign=i===0?1:-1,hole=.362+H(id,i+24)*.276;
            const pin=at(u+sign*.117,hole,-.008);
            m.cyl(pin[0],pin[1],pin[2]-.051,pin[2]+.014,.028,.024,repair?'#544e44':'#635345',M.metal,6);
            if(!repair&&H(id,32+i)<.47){
              const v=.19+H(id,9+i)*.62,reach=.24+H(id,18+i)*.18;
              const E=at(u+.009*sign,v,.002),D=at(u+sign*.144,v-.024,.006),C=at(u+sign*reach,v+.047,.009);
              m.tri(E,at(u+.011*sign,v+.049,.002),D,tone(base,.441),M.flat);
              m.tri(D,at(u+sign*.085,v+.022,.005),C,tone(base,.586),M.flat);
            }
          }
          L=left;R=right;
        }
      }
    }
  }
  // 老雪路直接切入地面的三角网。雪橇的两只滑脚共用一道缓和弯，
  // 风抹平槽口的速度随地形变化。观测站送货与林屋脚夫的步迹分开。
  function sledway(id,way,gauges){
    const camp=id==='snow',offset=camp?.632:.568,spans=[],grid=new Map(),steps=[];
    let previous,length=0;
    const push=(x,y)=>{
      if(previous){
        const u=previous[0],v=previous[1],dx=x-u,dy=y-v,len=hypot(dx,dy);
        if(len<1e-6)return;
        const segment={u,v,x:dx/len,y:dy/len,len,d:length};
        spans.push(segment);
        length+=len;
        for(let i=Math.floor(min(u,x)-3.09);i<=max(u,x)+3.09;i++)
          for(let j=Math.floor(min(v,y)-3.09);j<=max(v,y)+3.09;j++){
            const key=i*128+j;
            if(!grid.has(key))grid.set(key,[]);
            grid.get(key).push(segment);
          }
      }
      previous=[x,y];
    };
    push(...way[0]);
    for(let i=1;i+1<way.length;i++){
      const A=way[i-1],B=way[i],C=way[i+1];
      const knot=Q=>min(.488,1.437/hypot(Q[0]-B[0],Q[1]-B[1]));
      const u=knot(A),v=knot(C);
      for(let k=0;k<=17;k++){
        const t=k/17,a=u*(1-t)**2,b=v*t*t;
        push(B[0]+a*(A[0]-B[0])+b*(C[0]-B[0]),B[1]+a*(A[1]-B[1])+b*(C[1]-B[1]));
      }
    }
    push(...way[way.length-1]);
    if(camp){
      // 脚夫牵引雪橇时步幅略短，左右掌交替，靴尖外展。靴印不与主角的实时爪印共用缓存。
      for(let d=.928,j=0;d<length-.126;d+=.557+.143*H(48,j++)){
        const s=spans.find(t=>t.d+t.len>=d),sg=j%2?-1:1;
        const shift=sg*(.107+.045*H(22,j))+.061*sin(d*1.73);
        const a=Math.atan2(s.y,s.x)+sg*(.041+.19*H(21,j));
        steps.push({u:s.u+(d-s.d)*s.x-s.y*shift,v:s.v+(d-s.d)*s.y+s.x*shift,
          x:cos(a),y:sin(a),sg,k:.89+.142*H(24,j),weight:.61+.33*H(59,j)});
      }
    }
    const near=(x,y)=>grid.get(Math.floor(x)*128+Math.floor(y));
    const ease=t=>clamp(t)**2*(3-2*clamp(t));
    // 高差、受压深浅、粉雪亮边与离细节的距离。零值落回原网格的插值。
    const field=(x,y)=>{
      const lines=near(x,y);
      if(!lines)return null;
      let side=0,d=0,best=1e4;
      for(const s of lines){
        const a=x-s.u,b=y-s.v,t=min(s.len,max(0,a*s.x+b*s.y));
        const dx=a-s.x*t,dy=b-s.y*t,d2=dx*dx+dy*dy;
        if(d2<best){best=d2;side=s.x*b-s.y*a;d=t+s.d;}
      }
      if(best>8.6)return null;
      const delta=side-.049*sin(d*.821)-.016*sin(d*2.318);
      const edge=abs(delta)-offset,rad=abs(edge);
      let reach=abs(Math.sqrt(best)-offset);
      const fade=ease((d-.113)/.658)*ease((length-d)/.779);
      let z=0,shade=0,lit=0;
      if(rad<.339&&fade>0){
        const r=d+(delta<0?.613:0);
        const cover=clamp(.688+.212*sin(r*1.693)+.167*sin(r*3.673)+.116*cos(r*8.19));
        let pressure=fade*(.375+.634*cover);
        for(const p of gauges){
          const s=(x-p.u)**2+(y-p.v)**2;
          if(s<1.44)pressure*=ease((s-.193)/.858);
        }
        const spall=.587+.154*cos(r*18.44)+.132*sin(r*34.89+3*edge)+.101*cos(r*8.37);
        const width=.051+.012*spall,cut=ease((width+.029-rad)/.042);
        const rim=1/(1+((rad-width-.038-.023*spall)*22.6)**2);
        const powder=rim*(.48+.624*spall+.18*sin(48*edge));
        z=pressure*(.066*powder-.089*cut)*ease((.299-rad)/.131);
        // 受压槽底能接到天光，狭窄的侧壁更冷。雪脊沿着弯道断续隆起。
        shade=pressure*(.321*cut+.621/(1+((rad-width)*52)**2))*ease((.241-rad)/.104);
        lit=pressure*powder*ease((.264-rad)/.129);
      }
      if(camp&&best<1.982){
        for(const foot of steps){
          const a=x-foot.u,b=y-foot.v;
          if(abs(a)>1.514||abs(b)>1.514)continue;
          const l=a*foot.x+b*foot.y,w=(b*foot.x-a*foot.y)*foot.sg;
          const march=hypot(l-clamp((l+.107)/.224)*.224+.107,w);
          reach=min(reach,march-.043);
          if(march>.248)continue;
          // 靴尖与鞋跟之间留薄薄的足弓，雪粒在身体蹬出的方向碎开。
          const u=l/foot.k,v=w/foot.k;
          const toe=hypot((u-.071)*.716,v-.009)-.096;
          const heel=hypot((u+.128)*.928,v+.007)-.074;
          const angle=Math.atan2(w,l);
          const feather=.009*sin(6*angle+foot.u)+.006*sin(13*angle);
          const limit=min(toe,heel)+feather;
          const tread=ease((.037-limit)/.068);
          const pivot=clamp(.6+.33*sin(13*u)+.118*sin(78*u)+.061*foot.sg);
          const crunch=1/(1+((limit-.039)*26.513)**2)*ease((.108-limit)/.067);
          const bank=crunch*(.312+.391*pivot+.194*sin(8.773*angle+foot.u));
          const force=foot.weight*fade;
          z+=force*(.071*bank-tread*(.099+.034*pivot));
          shade+=force*(.423*tread+.76/(1+((limit+.013)*35)**2))*ease((.074-limit)/.054);
          lit+=force*bank;
        }
      }
      return {z,shade,lit,reach};
    };
    // 细分只看网格边中点到轨线的真实距离，避免扰动宽度让相邻格在同一条边分出不同的点。
    // 1.217 大于 (1 + √2) / 2。子边需要二分时，父边必然已二分；最窄步距为 1/32 格。
    // 渲染、脚底和测尺共用同一个决策。
    const cells=new Map();
    const point=(x,y)=>{
      const key=x*262144+y*64;
      if(cells.has(key))return cells.get(key);
      const p={x,y,s:field(x,y)};
      cells.set(key,p);
      return p;
    };
    const cut=(b,c,len)=>{
      if(len<.086)return;
      const mid=point((b.x+c.x)*.5,(b.y+c.y)*.5);
      if(mid.s&&mid.s.reach<.006+len*1.217)return mid;
    };
    const raise=(u,v)=>{
      if(!near(u,v))return 0;
      const x=Math.floor(u),y=Math.floor(v);
      let a=u-x>v-y?point(x+1,y):point(x,y+1);
      let b=point(x,y),c=point(x+1,y+1);
      for(let len=Math.SQRT2;len>.06;len*=Math.SQRT1_2){
        const mid=cut(b,c,len);
        if(!mid)break;
        if((u-mid.x)*(b.x-c.x)+(v-mid.y)*(b.y-c.y)>0)c=a;else b=a;
        a=mid;
      }
      const mixB=((u-a.x)*(b.x-a.x)+(v-a.y)*(b.y-a.y))/((b.x-a.x)**2+(b.y-a.y)**2);
      const mixC=((u-a.x)*(c.x-a.x)+(v-a.y)*(c.y-a.y))/((c.x-a.x)**2+(c.y-a.y)**2);
      return (a.s?.z||0)*(1-mixB-mixC)+(b.s?.z||0)*mixB+(c.s?.z||0)*mixC;
    };
    function mesh(m){
      const shaded=new Map(),slope=(x,y)=>field(x,y)?.z||0;
      function vertex(t,z,base,normal){
        if(shaded.has(t))return shaded.get(t);
        const {x,y,s}=t;
        let n=normal,c=base;
        if(s&&s.reach<.342){
          const d=.023;
          const dx=(slope(x+d,y)-slope(x-d,y))/(2*K*d);
          const dy=(slope(x,y+d)-slope(x,y-d))/(2*K*d);
          n=norm(normal[0]-.94*dx,normal[1]-.94*dy,normal[2]);
          const crushed=mix(base,'#90a9bf',clamp(s.shade));
          c=mix(crushed,'#fbfcfc',.773*clamp(s.lit));
        }
        const v={p:[x,y,z+(s?.z||0)],n,c,t,z,base,normal};
        shaded.set(t,v);return v;
      }
      function press(a,b,c,len){
        const q=cut(b.t,c.t,len);
        if(!q)return tri(m,a,b,c,M.snow);
        const mid=vertex(q,(b.z+c.z)*.5,mix(b.base,c.base,.5),midpoint(b.normal,c.normal));
        press(mid,c,a,len*Math.SQRT1_2);
        press(mid,a,b,len*Math.SQRT1_2);
      }
      const midpoint=(a,b)=>[(a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5];
      return (verts,samples)=>{
        const v=verts.map(([x,y,z],j)=>vertex(point(x,y),z,samples[j].color,samples[j].normal));
        // 原地形沿左上、右下对角线剖分。把直角顶点排在最前，不翻转绕序。
        const k=verts[1][1]===verts[0][1]?1:2;
        press(v[k],v[(k+1)%3],v[(k+2)%3],Math.SQRT2);
      };
    }
    return {near,mesh,raise};
  }
  function trail(m,id,o,F){
    if(F.court)return meridian(m,o,F);
    const {floor,way}=F;
    const board=id==='beach'||id==='jungle',sled=id==='snow'||id==='antarctic';
    const dry=id==='desert'||id==='savanna';
    const stoneColors=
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
    if(id==='lake')return marshDeck(m,o,F,offsets);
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
          // 云雾园的山径用当地剥落的扁石修补，间或出现挪来的旧陶砖；中央常走，边上留长苔的缝。
          const stone=(left,right,n,core)=>{
            const seed=sd+n*128,t=H(seed,11),tilt=.031*(H(seed,12)-.5);
            const old=H(seed,4)>.883,col=old?mix('#9d6554','#c88e68',t):mix('#957d66','#c6a77c',t);
            const height=(core?.062:.049)+H(seed,13)*.019;
            const block=(l,v,z)=>at(step*(l*.492+tilt*(v-.5)),lerp(left,right,v),z);
            const center=block(.003,.492,height);
            const pts=[[-.977,.336],[-.716,.093],[-.314,.034],[.638,.059],[.842,.21],
              [.939,.644],[.773,.919],[.302,.975],[-.427,.966],[-.896,.736]];
            const rim=pts.map(([x,y],index)=>block(x*(.868+.148*H(seed,index)),y,height-.017-.013*H(seed,index+17)));
            for(let j=0;j<rim.length;j++){
              const a=rim[j],b=rim[(j+1)%rim.length];
              m.tri(a,b,center,tone(col,.943+.082*H(seed,j+83)),M.rock);
              m.quad(a,b,add(b,0,0,-.074),add(a,0,0,-.074),tone(col,.745),M.rock);
            }
          };
          const bias=.104*sin(.897*count),offset=.31*(H(sd,4)-.42);
          if(count%3===2)stone(-.549+bias,.569+bias,1,true);
          else{
            if(count%5!==1)stone(-.75+bias,offset-.032,3,true);
            stone(offset+.021,.729+bias,4,true);
          }
          for(const sign of [-1,1]){
            const p=H(sd,21+sign);
            if(p>.732)stone(sign*.821+bias,sign*1.06+bias,sign*5,false);
            else if(p>.416)grasses(m,F,at(step*.159,sign*.947+bias,.012),.212,sd+sign,'#72834d');
          }
        }else if(board){
          // 栈道横跨坡面时分成六段贴合地形，端头削斜，其下露出托木。海边只铺一段旧船板。
          const beach=id==='beach',bamboo=id==='jungle';
          if(beach&&(j===1||j===way.length-1))continue;
          const wd=(beach?.89:.84)+roll*.078,h=bamboo?.108:.138;
          const wood=beach?mix('#998063','#d9c6a5',roll*.881):mix('#735b32','#b29253',roll*.753);
          const len=step*(beach?.476:.471),offset=(H(sd,52)-.5)*(beach?.012:.009);
          const row=(abs(s)>abs(c)?0:32)+1+count%30;
          const point=(u,v,z=h)=>at(u+offset*v,v,z);
          const low=tone(wood,.628),sidewall=(p,q)=>m.quad(p,q,add(q,0,0,-.247),add(p,0,0,-.247),low,M.plank);
          let left,right;
          for(let k=0;k<=6;k++){
            const v=wd*(k/3-1),corner=k===0||k===6,mark=corner?.945:1;
            const A=point(-len*mark,v),B=point(len*mark,v);
            if(k){
              sawnFace(m,A,left,right,B,wood,row);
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
          // 送货辙与旧脚印已压入雪面，碎雪不再另铺蓝色面片。
          continue;
        }else if(id==='sea'){
          if(i%2===0)shell(m,at(.12,roll*1.6-.8),.17+roll*.13,sd);
        }else if(!dry&&(id!=='forest'||j>=way.length-3)&&(roll>.15||id==='mountain')){
          const width=(id==='mountain'?.911:.824)*(.911+.089*H(sd,463));
          const side=count%2?-1:1,seam=.142+.254*H(sd,42),pair=roll>.41;
          const firstPaver=m.p.length;
          const tile=(left,right,small)=>flagstone(m,id,at,step,sd+(small?58:0),
            side>0?left:-right,side>0?right:-left,stoneColors[(sd+(small?1:0))%3],small,o.snowy,F.workGap);
          tile(pair?-seam:-width*(.612+.347*H(sd,81)),width,false);
          if(pair)tile(-width,-seam-.037,true);
          F.pathLayer?.('stone',firstPaver,m.p.length);
        }
        for(let q=0;q<(dry?7:3);q++){
          const dir=q%2?1:-1,y=dir*(.86+H(sd,q+40)*.59),u=H(sd,q+70)*.55-.26;
          const p=at(u,y),r=.037+H(sd,q+23)*.104;
          if(id==='sea'||id==='beach'){
            if(H(sd,q+7)>.56)shell(m,p,r*1.58,sd+q);
          }else if(id==='forest'){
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
  // 冬芽、短梗和宿果。叶落后只剩小的交互枝和芽鳞，不把整条叶脉留下当棘刺。
  function berryTwig(m,p,a,reach,rise,s,key){
    const start=xyz(p,a,0,-.052*s),knee=xyz(p,a,reach*.404,rise*.539,.073*s);
    const node=xyz(p,a,reach*.771,rise*.843,-.027*s),end=xyz(p,a,reach,rise,-.051*s);
    const top=xyz(end,a+.372,s*.042,.087*s,.023*s);
    tube(m,[[...start,.026*s],[...knee,.021*s],[...node,.013*s],[...end,.014*s,'#965d41'],
      [...top,.007*s,'#bd7954']],'#725240',M.leaf,4,0,'bud');
    for(let j=0;j<3;j++){
      const dir=a+(j%2?-1:1)*(1.273-.274*H(key,18+j)),h=s*(.071+.115*H(key,13+j));
      const foot=j===0?mid(start,knee,.831):j===1?mid(knee,node,.427):mid(node,end,.387);
      const near=xyz(foot,dir,h*.436,h*.369),bud=xyz(near,dir-.492,h*.263,h*.563);
      tube(m,[[...foot,.01*s],[...near,.008*s,'#825435'],[...bud,.013*s,'#aa7050'],
        [...xyz(bud,dir,.014*s,.043*s),.001*s,'#553426']],'#634833',M.leaf,3,0,'bud');
    }
    return end;
  }
  // 每枚核果沿自身短梗挂下。上面有一小圈失水的褐萼，轮廓和颜色过渡共用法线。
  function drupe(m,node,dir,r,key,tint,bare){
    const R=r*K,h=R*(bare?.963+.087*H(key,4):.891+.074*H(key,4)),lean=.109+.097*H(key,5);
    const tip=xyz(node,dir,1.656*r,-h*(.395+.883*H(key,1)));
    const p=xyz(tip,dir,lean*r,-h*.894);
    const knot=xyz(mid(node,tip,.631),dir,0,.18*h,r*.133);
    const stalk=[[...node,r*.116],[...tip,r*.131,'#663e2d']];
    if(bare)stalk.splice(1,0,[...knot,r*.089]);
    tube(m,stalk,'#80523c',M.flat,3);
    const foot={p:add(p,0,0,-.969*h),n:[0,0,-1],c:tone(tint,.549)};
    const nub={p:tip,n:[0,0,1],c:rgb('#60432a')};
    // 夏秋果实藏在叶下，短梗直出，两圈交错的纬线就有十余个轮廓点。
    // 雪季枝条外露，再见到萼片、果肩和一点渐细的短蒂。
    const steps=bare?11:8,turn=dir*.735,edge=[],split=H(key,19);
    const arcs=bare?[[-.688,.711],[-.053,1],[.627,.772],[.942,.335]]:[[-.391,.921],[.388,.916]];
    for(const [row,[u,bend]] of arcs.entries()){
      const ring=[];
      for(let j=0;j<steps;j++){
        const a=turn+(j+(row%2?.473:0))*TAU/steps,cf=cos(a),sf=sin(a);
        const lip=row===3?cos(5*a):0;
        const depth=u+.038*lip,str=bend*(1+.028*sin(turn+3*a)+.233*lip);
        const sun=max(0,.84*cf-.525*sf);
        let c=ingrain(bare?row:2*row,sun,tint,split);
        if(!bare){
          // 茂叶的背阴反光也有凉暖面，不能在红果背后齐平变成同一块色。
          const cool=.047+.041*sin(a+turn*.893)+.009*cf;
          c=mix(c,row?'#c1d9da':'#463246',cool);
        }else if(row===3)c=mix(c,'#5e422d',.527-.222*lip);
        ring.push({p:xyz(p,a,str*r,h*depth),n:norm(cf*bend,sf*bend,depth),c});
      }
      if(row)strip(m,edge[row-1],ring,M.flat);
      edge.push(ring);
    }
    for(let i=0;i<steps;i++){
      const j=(i+1)%steps;
      tri(m,foot,edge[0][j],edge[0][i],M.flat);
      tri(m,nub,edge[edge.length-1][i],edge[edge.length-1][j],M.flat);
    }
    function ingrain(row,sun,c,t){
      if(!row)return tone(c,.635+.143*t+.06*sun);
      if(row===1)return tone(c,.942+.118*sun);
      return mix(c,'#ffd3a3',.07+t*.041+sun*sun*sun*.296);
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
      const q=bare?berryTwig(m,p,a,reach,rise,s,key):
        shoot(m,p,a,reach,rise,.379*s,key,tone(hue,.88+.293*H(key,3)));
      if(spring&&!bare&&k%2===0)blossom(m,q,.107*s,key,'#fff2d4',5);
      else if(!spring&&k===1){
        for(let j=0;j<3;j++){
          const r=s*(.057+.017*H(key,j+91)),t=H(key,j+15);
          const tint=bare||autumn?mix('#962637','#dc5a35',t):mix('#494b7c','#8484a6',t);
          drupe(m,q,a+j*2.094+.12*(t-.5),r,key*7+j,tint,bare);
        }
      }
      flex(m,begin,p,s,bare?.097:.222);
    }
  }
  // 干季先从芦荟叶丛抽出花轴。下面成熟的橘红筒花下垂，顶端是还没张开的黄绿花苞。
  // 轴上每朵花都由细裂缝色的苞柄过渡到膨大的花筒，成熟的下倾，内侧花药沿喉口露出。
  // 只在花序下部保留张开的喉口。花梢还是渐次收小的青黄圆苞。
  function coralFloret(m,base,a,t,sd,s){
    const age=H(sd,1),bloom=t<.584+.064*age;
    const body=s*(.913+.13*age)*(1-.373*t*t);
    const curl=clamp((t-.157)*1.29);
    const stem=xyz(base,a,(.076+.013*sin(Math.PI*t)-.036*t)*body,body*(.009+.149*curl));
    const angle=-1.447+2.85*(curl+.044*H(sd,3));
    const hue=t>.804?mix('#bd5230','#dc9e48',clamp((t-.804)*4.846)):
      mix('#b13a1e','#da5d36',.139+.413*t+.361*age);
    const shade=mix('#6e703c',hue,.617);
    const radius=body*(.020+.006*H(sd,4)),reach=(.116+.036*H(sd,5))*body;
    const nose=xyz(stem,a,reach*cos(angle),reach*K*sin(angle));
    const belly=xyz(mid(stem,nose,.571),a,.007*body,.024*body*(1-curl));
    const skin=[],tip=mix(hue,'#ffb452',bloom?.286:.116);
    const neck=[[...base,radius*.417,shade],[...stem,radius*.786,hue],[...belly,radius,tip]];
    if(!bloom)neck.push([...mid(belly,nose,.612),radius*.714,mix('#f8a849',tip,.727)]);
    neck.push([...nose,bloom?radius*.862:.001,bloom?'#fac36d':tip]);
    tube(m,neck,hue,M.leaf,5,.041,bloom?false:'bud',skin);
    if(!bloom)return;
    const lip=skin.at(-1),N=norm(cos(a)*cos(angle),sin(a)*cos(angle),sin(angle));
    const pit={p:mid(nose,belly,.281),n:N,c:'#823917'};
    for(let j=0;j<lip.length;j++)tri(m,lip[j],lip[(j+1)%lip.length],pit,M.leaf);
    if(t<.371&&age>.337){
      const stamen=xyz(nose,a,.031*body*cos(angle),.031*K*body*sin(angle));
      tube(m,[[...pit.p,.0048*s],[...stamen,.0064*s,'#f2cc72']],'#c47f27',M.leaf,3,0,true);
    }
  }
  function aloe(m,F,x,y,s,sd,id='savanna'){
    const p=[x,y,F.floor(x,y)-.071];
    leafBed(m,p,s,sd,id,F,true);
    const start=m.w.length,a=sd*.81;
    for(let j=0;j<2;j++){
      const h=s*(2.179-j*.481+.141*H(sd,51+j)),dir=a+j*2.813;
      const foot=xyz(p,dir,.157*s,h*.633),base=xyz(foot,dir,.113*s,h*.367);
      const tip=xyz(base,dir,.034*s,(.863+.143*H(sd,j))*s);
      tube(m,[[...p,s*.035,'#375032'],[...foot,s*.026],[...base,s*.017],
        [...tip,s*.011,'#b59c39']],'#79833b',M.leaf,5);
      const count=38+Math.floor(7*H(sd,11+j))-j*6;
      for(let i=0;i<count;i++){
        const k=sd*97+j*37+i,t=i/(count-1),angle=a+i*2.399+.201*H(k,771);
        coralFloret(m,mid(base,tip,t),angle,t,k,s*(1-.113*j));
      }
    }
    flex(m,start,p,1.32*s,.097);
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
    const watering=PP.FIELDWORK?.sites?.('savanna')||[];
    const straw=['#88502f','#c68b3e','#f7df86'],green=['#745137','#a4a450','#ead689'];
    for(const [i,way] of clumps.entries()){
      swath(F,way,i===4?.896:1.163,141+i*53,(p,s,sd,j,t)=>{
        const [x,y]=p,open=F.open(x,y),short=i===4||open<.037;
        if(roomGap('savanna',F,x,y)<1.84||short&&j>3||atCraft(watering,x,y,.533*s))return;
        const worn=i===1&&abs(y-38.13-(x-25.21)*.49)<.713;
        if(worn&&j%3!==1)return;
        const dry=short||worn||i===0&&t<.28||i===2&&t>.47;
        const h=s*(dry?.47:.74+.326*sin(3.14*t)+.409*sin(9*t+i)),a=.076+.372*sin(.792*x-.233*y)+.259*(H(sd,91)-.5);
        tuft(m,F,p,h,a,sd,i===3||j===1||i===0&&t>.61?green:straw,!dry&&j<2,dry);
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
          if(j===1&&sheltered)frostTalus(m,p,.328*s,.312*s,sd,F);
        }else{
          tuft(m,F,p,s*(sheltered?.798:.47),.529,sd,sage,false);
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
        if(cold)brushTip(m,p,s,j+313,F);
        else stone(m,p,s*.65,s*.971,731+j,moss,'slab',M.rock);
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
  // 从站位经手指到手艺台都留一条视线。看向低处时，紧贴水槽的芭蕉叶也会盖住机关。
  function atCraft(sites,x,y,spread=0){
    for(const q of sites){
      const dx=q.x-q.u,dy=q.y-q.v,u=x-q.u,v=y-q.v;
      const k=clamp((u*dx+v*dy)/(dx*dx+dy*dy||1));
      if(hypot(u-k*dx,v-k*dy)<1.038-.517*k+spread)return true;
    }
    return false;
  }
  // 片岩被雪坡埋住一端，风口露出斜向破面，另一面的积雪顺着石肩接回雪坡。
  // 落脚处的小石也要有迎风面、磨圆的旧棱、低处暗缝，避免每一块都做成同高的小晶体。
  function frostTalus(m,p,r,h,sd,F,polar=false){
    const a=.587+H(sd,54)*2.48,theta=H(sd,12)*TAU;
    const x=cos(a),y=sin(a),chunk=h>r*1.369,axis=(.418+H(sd,84)*.442)*(chunk?1:.837);
    const thick=.183+H(sd,93)*.412,soft=H(sd,38)>.377,side=H(sd,112)>.5?1:-1;
    const n=chunk?12:8,face=H(sd,53),under=polar?'#7796aa':'#646f7e';
    const rock=mix(under,polar?'#829bbd':'#9c9992',face*.75),frost='#e9f3fa';
    const pad=r*(.89+H(sd,49)*.303),rise=h*(chunk?.612+.456*H(sd,91):.632+.318*H(sd,21));
    const profile=chunk?[[.83,-.344],[1,.142],[.923,.499],[.786,.734],[.686,.813],[.551,.927],[.293,.98]]:
      [[.874,-.421],[1,.226],[.841,.522],[.673,.746],[.399,.931]];
    const top=profile.length-1,lip=chunk?3:2;
    const outline=Array.from({length:n},(_,j)=>{
      const t=TAU*(j+.359*H(sd,j+13))/n+theta;
      const u=cos(t),v=sin(t),l=.947+.119*cos(3*t+sd)+.164*(H(sd,j)-.5);
      const X=clamp((1+u*l*.963)*.5)*2-1,Y=v*l*(.902+.211*H(j,sd));
      const stain=.834+.158*H(sd,j+87)+.106*u;
      return {X,Y,light:stain,t,c:cos(t+a),s:sin(t+a),notch:H(j,sd*3)};
    });
    const shift=side*(.051+H(sd,73)*.194),lean=.141+.186*H(sd,23);
    let prev;
    for(let i=0;i<=top;i++){
      const [width,level]=profile[i],mixSnow=clamp((i-lip)/(top-lip));
      const band=outline.map(({X,Y,light,t,c,s,notch},j)=>{
        const end=clamp(.53-X*side*.537),flank=i<lip;
        const scale=width*(.982+.062*H(sd+i,j))*(1+(level>.29?end*mixSnow*thick:0));
        const along=X*scale+level*shift-.086*mixSnow;
        const across=Y*axis*scale*(.928+.112*notch);
        const t0=level*(1+lean*side*X*width+.071*width*sin(t*2+sd));
        const relief=level>0?(notch-.49)*.134*(flank?1:.46):0;
        const drape=soft?min(.451,end*thick)*sin(.961*Math.PI*max(level,0)):.061;
        const point=xyz(p,a,pad*along,rise*(t0+relief-drape-.063),pad*across);
        const z=F.floor(point[0],point[1]);
        if(!i)point[2]=min(point[2],z-.142);
        const cap=clamp((mixSnow-.127)*1.22+end*mixSnow*thick);
        const lightness=light*(.769+.304*clamp(level+.134));
        const colour=mix(tone(rock,lightness),frost,cap*(soft?.98:.426));
        const tilt=1.45*(i===top?.283:width)*(soft?.88:1);
        const normal=norm(c*tilt-x*lean*side,s*tilt-y*lean*side,.083+level*(i>=lip?1.74:.663));
        return {p:point,n:normal,c:colour};
      });
      if(prev)strip(m,prev,band,soft&&i>lip?M.snow:M.rock);
      prev=band;
    }
    const point=xyz(p,a,pad*(shift-.086),rise*(soft?1.012:.978));
    const crest={p:point,n:norm(-x*lean*side,-y*lean*side,1),c:soft?frost:mix(rock,frost,.421)};
    for(let j=0;j<n;j++)tri(m,prev[j],prev[(j+1)%n],crest,soft?M.snow:M.rock);
  }
  function grove(m,id,o,F){
    const plots=PP.FIELDWORK?.sites?.(id)||[];
    const {floor,valid,trees,seed,dist,inside,wl}=F;
    const ice=o.snowy,dry=id==='savanna'||id==='desert',coast=id==='sea'||id==='beach';
    const forest=id==='forest'||id==='jungle';
    const field=id==='savanna';
    const shades=dry?['#ae7338','#d4aa56','#e6c574']:
      o.season==='autumn'?['#a7954b','#b98249','#d89c49']:id==='jungle'?['#357743','#4f9850','#78a94e']:
      id==='mountain'?['#628456','#9cb362','#9bab6d']:['#568649','#80ab4b','#9bbd5e'];
    const colors=ice?strata.snow:strata[id];
    // 大群落之间留草地。沿动物常走的空地仅铺短草，脚底轮廓可读。
    const blocked=(x,y,pad=0)=>F.workGap?.(x,y)<1.03+pad?true:F.dens?.length?
      (F.open&&F.open(x,y)<.46+pad)||(coast&&shoreView(F,x,y,pad))||F.dens.some(([u,v])=>hypot(x-u,y-v)<2.648+pad):
      x>15.7-pad&&x<24.6+pad&&y>28.8-pad&&y<36.1+pad;
    // 缺口里的花会顺着湿地往亮处长。以花冠展开、叶片和风中偏转后的尺度留间距，
    // 树根、门槛与工位禁止安放。原位置太近时仍在母株附近找土缝，保留团簇层次。
    const blossoms=[];
    const seedBloom=(P,size,source,bunch=false)=>{
      const tall=id==='jungle'||id==='academy';
      const wet=id==='lake',a=H(source,84)*TAU;
      for(let i=0;i<14;i++){
        const d=i===0?0:i<7?.671:1.117,turn=a+i*2.4;
        const x=P[0]+d*cos(turn),y=P[1]+d*sin(turn);
        const s=(wet?min(size,1.617+.274*H(source,96)):size)*(i<7?1:.79),r=.046+s*(tall?.396:wet?.201:.237);
        if(!inside(x,y,.756+r)||dist(x,y)<(wet?1.213:1.014)+r*.643||blocked(x,y,.533*r)||
           roomGap(id,F,x,y)<.968+r||gateMargin(id,x,y)<1.076+r)continue;
        if(wet&&nearPier(x,y,.67+r)||F.court&&hypot(x-F.court[0],y-F.court[1])<6.23+r)continue;
        if(F.lamps.some(([u,v])=>hypot(u-x,v-y)<1.21+r)||atCraft(plots,x,y,r+.183))continue;
        if(trees.some(([u,v,sp])=>hypot(u-x,v-y)<(sp==='birch'?.493:sp==='jungle'?.964:.786)+r+.104*s))continue;
        const z=floor(x,y);
        if(z<(wl??-99)+.186||Math.abs(P[2]-z)>.662)continue;
        const axis=wet?source*2.398:source;
        const bend=(wet?.108:tall?.219:.141)*s;
        const X=x+bend*cos(axis),Y=y+bend*sin(axis),Z=z+s*(wet?.781+.364*H(source,74):id==='jungle'?plumeHeight(source):.643+.486*H(source,74));
        // 育苗工位视线低。即使花离树一格，沿着角色、花和树的直线也会像从树皮伸出。
        // 在走到两岸可自然停住的位置，给近邻的树脚留一道能看到地面的缝。
        if(wet&&plots.some(q=>{
          const dx=X-q.x,dy=Y-q.y,d=hypot(dx,dy);
          if(d>5.92||d<.775)return false;
          return trees.some(([u,v])=>{
            const a=u-q.x,b=v-q.y,h=hypot(a,b);
            return h>d-.13&&h<d+2.389&&Math.abs(a*dy-b*dx)/h<r+.295&&a*dx+b*dy>0;
          });
        }))continue;
        if(blossoms.some(b=>Math.abs(b.z-Z)<.41+.57*(r+b.r)&&hypot(X-b.x,Y-b.y)<r+b.r))continue;
        blossoms.push({x:X,y:Y,z:Z,r});
        wildflower(m,[x,y,z],s,source,id);
        if(bunch&&i===0){
          parakeetFans(m,[x,y,z],s,source,floor);
          return true;
        }
        break;
      }
    };
    const gallery=id==='academy'||id==='forest'||id==='mountain'||id==='savanna';
    const samples={forest:757,academy:647,jungle:1101,mountain:654,savanna:657,
      desert:897,snow:869,antarctic:914}[id]||1040;
    for(let i=0;i<samples;i++){
      const k=i+seed*911,x=2+44*H(k,1),y=2+44*H(k,2),d=dist(x,y);
      if(d<1.1||gateMargin(id,x,y)<.847||!inside(x,y,1)||roomGap(id,F,x,y)<.99)continue;
      if(id==='lake'&&(nearPier(x,y,.72)||d<1.375))continue;
      if(F.court&&hypot(x-F.court[0],y-F.court[1])<6.23)continue;
      if(F.lamps.some(([u,v])=>hypot(u-x,v-y)<1.264))continue;
      const z=floor(x,y),P=[x,y,z];
      if(z<(wl??-99)+.17)continue;
      const noise=sin(.61*x+.18*y)*cos(.48*y+2)+.42*sin(.24*x-.83*y);
      const quiet=blocked(x,y)||atCraft(plots,x,y,id==='jungle'?.912:.39),close=y>34&&d<6,roll=H(k,63);
      if(!quiet&&noise<-.44&&!close)continue;
      if(ice||coast||id==='desert'||roll<.072){
        if(roll<.16&&!quiet){
          const r=(.06+.43*H(k,4))*(close?.57:1);
          if(id==='jungle'&&abs(y-24-4*sin(.25*x))<5.42){
            riverShingle(m,P,r,r*(.446+.543*H(k,6)),k,F);
            continue;
          }
          if(id==='desert'&&hypot(x-15,y-18)<7.32){
            // 绿洲的碎砂岩被水蚀圆，埋在一侧沙坡里。石心不再叠画另一束直草。
            riverShingle(m,[x,y,z-.037],r,r*(.478+.396*H(k,6)),k,F,true);
            continue;
          }
          if(ice)frostTalus(m,P,r,r*(.44+H(k,6)),k,F,id==='antarctic');
          else stone(m,P,r,r*(.44+H(k,6)),k,colors,'chips',M.rock,.76,F);
        }
        if(ice){
          if(!quiet&&roll>.991&&noise>0&&d>1.69)crystal(m,P,.27*(.54+.92*H(k,9)),k,id);
          continue;
        }
        if(coast&&roll>.77){if(!quiet)shell(m,P,.086+.14*H(k,9),k);continue;}
        if((id==='desert'||coast)&&roll>.27)continue;
        if(coast&&quiet&&shoreView(F,x,y))continue;
      }
      // 动手时长尾会在脚后摆出半个身位。保留踩短的草，不让长茎穿过尾巴。
      const trampled=!quiet&&plots.some(q=>(x-q.x)*(q.x-q.u)+(y-q.y)*(q.y-q.v)>0&&hypot(x-q.x,y-q.y)<1.603);
      const s=(quiet||trampled?.25:.52+H(k,71)*.6)*(close?1.08:1)*(field?1.17:.92);
      const color=shades[k%3];
      if(id==='lake')bankSedge(m,P,s,k,o.season==='autumn',floor);
      else if(id==='jungle'&&!quiet&&!trampled&&abs(y-24-4*sin(.25*x))<5.12)bankCups(m,P,k,s,F,color);
      else grasses(m,F,P,s,k,color,(field||coast)&&!quiet&&!trampled&&H(k,51)>.53);
      if(quiet||ice||roll<.59)continue;
      const bunch=id==='jungle'&&roll>(y>26?.953:.986);
      const opened=!dry&&!coast&&roll>(field?.71:.926)&&seedBloom(P,s*1.31,k,bunch);
      if(bunch&&!opened)fern(m,P,s*1.17,k,roll>.974);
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
      for(let i=0;i<(ice?4:10);i++){
        const sd=seq*13+i,a=turn+2.4*i,d=s*(.15+.92*H(sd,42));
        const X=x+cos(a)*d,Y=y+sin(a)*d,Z=floor(X,Y);
        if(blocked(X,Y,.25)||gateMargin(id,X,Y)<1.327||dist(X,Y)<1.23||!inside(X,Y,.97)||Z<(wl??-99)+.14)continue;
        if(id==='lake'&&(nearPier(X,Y,.86)||dist(X,Y)<1.423))continue;
        if(roomGap(id,F,X,Y)<1.17||F.lamps.some(([u,v])=>hypot(u-X,v-Y)<1.39))continue;
        const P=[X,Y,Z],size=s*(.52+H(sd,2)*.6);
        if(atCraft(plots,X,Y,size*(forest&&i<2?1.249:.692)))continue;
        if(ice){
          // 南极站入口的雪道会被压实，近处只露出碎石尖，后方仍保留整块冰岩。
          const scale=id==='antarctic'&&Y>34?lerp(.32,1,clamp((dist(X,Y)-1.57)/1.32)):1;
          frostTalus(m,P,size*.43*scale,size*.75*scale,sd,F,id==='antarctic');
        }else if(coast||dry){
          if(i===1||i===4)leafBed(m,P,size,sd,id,F);
          else if(coast&&i%2)shell(m,P,.41*size,sd);
          else grasses(m,F,P,size,sd,shades[sd%3],true);
        }else if(i<2&&forest)fern(m,P,size,sd,id==='jungle'&&i===0);
        else if(i<6)seedBloom(P,size*(id==='jungle'?1.389:1.68),seq*17+i);
        else if(id==='lake')bankSedge(m,P,size,sd,o.season==='autumn',floor);
        else grasses(m,F,P,size,sd,shades[sd%3],field);
      }
    }
    // 菌柄从枯叶层钻出。先让出根颈、拾柴位置和邻株菌盖，把明亮的小块颜色留在根沟旁。
    const sprouted=[];
    const bundles=forest?trees.map((tree,i)=>woodSpot(id,i,tree,floor)).filter(Boolean):[];
    function fertile(u,v,s){
      if(trees.some(([x,y,sp])=>hypot(x-u,y-v)<(sp==='birch'?.956:1.43)+.278*s))return false;
      if(sprouted.some(([x,y,r])=>hypot(x-u,y-v)<(r+s)*.364))return false;
      if(bundles.some(b=>hypot(u-b.center[0],v-b.center[1])<.577+.309*s))return false;
      sprouted.push([u,v,s]);
      return true;
    }
    // 树根物件继续沿用对应的拾取号。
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
          if(atCraft(plots,u,v,1.338)||!valid(u,v,tall?1.428:.841)||blocked(u,v,tall?1.428:.891)||F.lamps.some(([x,y])=>hypot(x-u,y-v)<2.063))continue;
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
          m.litterLeaf(floor,pt[0],pt[1],a+1.137,.229+.089*H(sd,j),.078,tone(tint,.714),tint,.051,sd+j);
        }
      }
      for(let j=0;j<(near?7:3);j++){
        const a=(j*2.4)+sd,r=.66+H(sd,j)*1.31,u=x+cos(a)*r,v=y+sin(a)*r;
        if(!valid(u,v,.16)||F.workGap?.(u,v)<(j?1.091:1.967))continue;
        if(atCraft(plots,u,v,.731)||(id==='lake'&&nearPier(u,v,.91)))continue;
        const p=[u,v,floor(u,v)],s=.56+.56*H(sd,j+51);
        if((F.open&&F.open(u,v)<.43)||(coast&&blocked(u,v,.39)))continue;
        if(j===0&&near&&(forest||id==='lake'))fern(m,p,s,sd);
        else if(j%3===1&&forest){
          if(fertile(u,v,s))toadstool(m,p,s*.764,sd+j,false);
        }
        else if((coast||dry)&&j===0)leafBed(m,p,s,sd,id,F);
        else grasses(m,F,p,s,sd+j,shades[j%3]);
      }
      m.pk(0);
    }
  }
  // 群峰只从可见陆缘向上长，不在背景前另摆一圈树。用厚断面保留洞口与贯穿的游路。
  const passages={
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
  // 冰挂只在真实拱腹的下表面起生。沿冰舌找一段能接住根颈的低边，
  // 再按下滴速度和小冰脊的聚拢程度分出主针与短须。对面的砂岩拱不生成这一层。
  function iceFringe(m,F,sides,seed){
    const slabs=[],drops=[],count=sides[0].length;
    function patch(a,b,c){
      const u=b[0]-a[0],v=b[1]-a[1],w=c[0]-a[0],h=c[1]-a[1],det=u*h-w*v;
      if(abs(det)<1e-9)return;
      slabs.push({a,u,v,w,h,det,dz:b[2]-a[2],dh:c[2]-a[2],l:min(a[0],b[0],c[0]),r:max(a[0],b[0],c[0]),
        top:min(a[1],b[1],c[1]),end:max(a[1],b[1],c[1])});
    }
    for(let i=1;i<sides.length;i++)for(let j=0;j<count;j++){
      const k=(j+1)%count,a=sides[i-1][j].p,b=sides[i-1][k].p,c=sides[i][k].p,d=sides[i][j].p;
      patch(a,b,c);patch(a,c,d);
    }
    function under(x,y){
      let z=Infinity;
      for(const s of slabs){
        if(x<s.l||x>s.r||y<s.top||y>s.end)continue;
        const u=x-s.a[0],v=y-s.a[1],b=(u*s.h-v*s.w)/s.det,c=(v*s.u-u*s.v)/s.det;
        if(b>=-1e-8&&c>=-1e-8&&b+c<=1.00000001)z=min(z,s.a[2]+b*s.dz+c*s.dh);
      }
      return z;
    }
    const profile=[[0,1.18],[.059,.861],[.221,.727],[.417,.554],[.485,.568],[.667,.351],[.875,.173],[.974,.071]];
    const silver=[[0,1.117],[.128,.688],[.379,.53],[.717,.319],[.946,.11]];
    function freeze(x,y,r,limit,sd,main){
      const roof=under(x,y),floor=F.floor(x,y),length=min(limit,roof-floor-10.464);
      if(!Number.isFinite(roof)||length<.316)return;
      for(const d of drops)if(hypot(x-d[0],y-d[1])<1.234*(r+d[2]))return;
      const n=main?8:6,angle=TAU*H(sd,6),lean=r*(H(sd,12)-.46),skew=.066*H(sd,34);
      const tip=roof-length,root=[],az=[];
      for(let j=0;j<n;j++){
        const a=angle-TAU*(j+.119*H(sd,j+23))/n;
        const u=cos(a),v=sin(a),thick=.924+.124*H(sd,j+16),z=under(x+u*r*1.18*thick,y+v*r*1.18*thick);
        if(!Number.isFinite(z)||abs(z-roof)>min(.371,.258*length))return;
        if(F.floor(x+u*r,y+v*r)+10.31>tip)return;
        root.push(z);az.push([u,v,thick]);
      }
      drops.push([x,y,r]);
      const color=mix('#477593','#80b4c6',H(sd,17)),opacity=.528+.29*H(sd,81);
      let old;
      for(const [t,size] of main?profile:silver){
        const ring=az.map(([a,b,thick],j)=>{
          const w=r*thick*size;
          const p=[x+w*a+lean*t,y+w*b+skew*r*t,lerp(root[j],tip,t)];
          if(!t)p[2]+=.059;
          else if(t<.381)p[2]=min(p[2],under(p[0],p[1])-.016,old[j].p[2]-.02);
          const frost=.085*cos(angle*2+j*1.37)+.12*H(sd+j,9)+(t===.485?.153:0);
          const c=mix(color,'#d2eaed',clamp(t*opacity+frost+.048));
          return {p,c,n:norm(a,b,-r*K/length*(t<.104?1.7:.8))};
        });
        if(old)strip(m,old,ring,M.pice);
        old=ring;
      }
      const end={p:[x+lean,y+skew*r,tip],n:[0,0,-1],c:'#e2f1f1'};
      for(let j=0;j<n;j++)tri(m,old[j],old[(j+1)%n],end,M.pice);
    }
    for(let i=7;i<sides.length-7;i++){
      const sd=seed*173+i*41;
      if(H(sd,27)<.167)continue;
      const j=7+Math.floor(5*H(sd,8));
      const a=mid(sides[i][j].p,sides[i-1][j+1].p,.169+.614*H(sd,7));
      const r=.057+.049*H(sd,4),reach=.847+2.41*H(sd,61);
      freeze(a[0],a[1],r,reach,sd,true);
      const fall=H(sd,102)>.427?2:1;
      for(let k=0;k<fall;k++){
        const t=TAU*H(sd,46)+k*(1.309+2*H(sd,1));
        const dist=(1.918+.943*H(sd,k+55))*r;
        freeze(a[0]+dist*cos(t),a[1]+dist*sin(t),r*(.372+.299*H(sd+1,k)),
          reach*(.31+.451*H(sd,k)),sd+k+9,false);
      }
    }
  }
  // 天生桥的剖面随岩性变化。冰拱从受光面卷成蓝色冰舌，砂岩拱受风蚀变薄。
  function vault(m,F,id,x,y,width,height,angle,radius,sd){
    const P=[x,y,F.floor(x,y)],ice=id==='antarctic';
    const n=38,k=22,rear=ice?1.112:.851;
    const palette=ice?['#296da1','#458cb6','#7dbcd7','#b9e4ee','#f1f7f9']:
      ['#803d34','#9f4f37','#d58349','#e79456','#efbc7a'];
    const axis=t=>{
      const u=width*(cos(t)+.096*sin(2*t+.311)+.044*cos(3*t+.081));
      const v=height*(sin(t)+.072*sin(t*4+.716)+.093*sin(2*t+.473));
      return xyz(P,angle,u,v-.86,.863*sin(t*3.75+.3));
    };
    const sides=[],parts=[];
    for(let i=0;i<=n;i++){
      const t=i*(Math.PI+.426)/n-.213,q=axis(t),A=axis(t-.01),B=axis(t+.01);
      const du=(A[0]-B[0])*cos(angle)+(A[1]-B[1])*sin(angle),dz=(B[2]-A[2])/K;
      const normal=hypot(du,dz),along=dz/normal,up=du/normal;
      const radiusAt=radius*(.969+.161*sin(5*t+sd)+.069*cos(13*t)+.137*H(sd,i));
      const ring=[];
      for(let j=0;j<k;j++){
        const a=j*TAU/k,rx=cos(a),ry=sin(a);
        const halo=.927+.174*H(sd+j,413)+.103*sin(a*4+2*t)+.136*H(sd+i,j);
        const scale=radiusAt*halo*(ice?1.13-.13*abs(rx):1+.1*sin(a*7+t));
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
        ring.push({p:point,n:N,c:tone(hue,value)});
      }
      if(i){
        const first=sides.at(-1);
        parts.push(m.p.length);
        for(let j=0;j<k;j++){
          const next=(j+1)%k,cap=ice&&ring[j].n[2]>.48;
          const mat=cap?M.snow:ice?M.pice:M.rock;
          tri(m,first[j],first[next],ring[next],mat);
          tri(m,first[j],ring[next],ring[j],mat);
        }
        parts.push(m.p.length);
      }
      sides.push(ring);
    }
    if(ice)iceFringe(m,F,sides,sd);
    solidRock(m,parts,[sides[0].map(q=>q.p),sides.at(-1).map(q=>q.p)]);
  }
  // 冰塔的主裂隙自上而下切开，露过水的地方透蓝。各竖壁沿同一条裂纹开合，
  // 顶部被风削向不同的方向，雪只覆盖向上的肩，不在侧面绕成一整条夹层。
  // 海冰和积雪交接处的背风坡。只在迎得住雪的凹边抬高，余下边缘没入真实斜坡。
  // 取与足下相同的三角面颜色，最外带的明暗和法线都连续回到地面。
  function snowApron(m,p,a,r,h,sd,F,kind){
    const tower=kind===2,large=r>1.11;
    // 海冰封冻后积雪附在冰盖上，不能继续沿水底铺一圈。仍以未冻结的岸坡为准过渡。
    const seal=F.polar&&p[1]<16+r*1.74;
    const foot=seal?(x,y)=>{const z=F.floor(x,y);return y<16?max(z,F.wl):z;}:F.floor;
    const brash=seal&&F.driftTint&&p[1]+r*1.954<16&&F.floor(p[0],p[1])<F.wl-.49;
    const n=large?32:18,h0=tower?min(1.113,r*.714):min(.947,h*.641,r*.772);
    const cooling=H(sd,247),stretch=tower?.885:.774;
    const line=Array.from({length:n},(_,i)=>{
      const f=TAU*(i+.197*H(i,sd+17))/n;
      const x=cos(f),y=sin(f),back=.5-.5*x;
      const hollow=.22*cos(3*f+sd)+.153*sin(5*f+sd*2.381)+.09*H(sd+24,i);
      const run=.933+.539*hollow+.099*cos(2*f+sd);
      const lip=tower?clamp(.439+.346*cos(f+sd)+hollow):clamp(.213+back*.824+hollow);
      return {x,y,run,lip,f};
    });
    let prev;
    const shoulder=tower?1.432:1.53;
    if(seal){
      // 从浮冰过渡到岸坡时，原来的大三角会平跨两者之间的凹角，露出一条折起的暗片。
      // 保留冰脊的原始多瓣形状，只有靠近岸线的边补中间点，重新按真实坡度算雪脚。
      const rim=line.slice(),shore=[];
      for(const {x,y,run} of rim){
        let lo=Infinity,hi=-Infinity;
        for(const k of [1.48,1.23,.95,.72]){
          const q=xyz(p,a,(run*x*k-(tower?.017:.176))*r,0,run*y*k*r*stretch);
          const d=F.floor(q[0],q[1])-F.wl;
          lo=min(lo,d);hi=max(hi,d);
        }
        shore.push([lo,hi]);
      }
      line.length=0;
      for(let i=0;i<n;i++){
        const j=(i+1)%n,A=rim[i],B=rim[j];
        line.push(A);
        if(min(shore[i][0],shore[j][0])>.59||max(shore[i][1],shore[j][1])<-.476)continue;
        const gap=B.f-A.f+(j?0:TAU),parts=min(8,Math.ceil(gap*r*1.57/.145));
        for(let u=1;u<parts;u++){
          const t=u/parts,f=A.f+gap*t;
          line.push({x:cos(f),y:sin(f),run:lerp(A.run,B.run,t),lip:lerp(A.lip,B.lip,t),f});
        }
      }
    }
    for(const [width,level,slope] of [[shoulder,-.052,0],[shoulder-.068,.023,.022],[1.204,.147,.086],[1.046,.384,.167],
      [.844,.862,.173],[.698,1,-.067],[.486,.729,-.198],[.177,-.173,0]]){
      const ring=line.map(({x,y,run,lip,f})=>{
        const swell=run*width*(1+.086*sin(f*4+sd+level));
        const X=cos(f+a),Y=sin(f+a);
        const q=xyz(p,a,(swell*x-(tower?.017:.176))*r,0,r*swell*y*stretch);
        const bed=foot(q[0],q[1]),ice=seal?clamp((F.wl+.13-bed)*7.77):0;
        const edge=clamp((F.dist(q[0],q[1])-.997)*2.13);
        // 浮冰上的是贴地的松雪。肩部向冰柱根部聚拢，最高处仍让出凿冰、脚步和投竿。
        const drift=ice*clamp(.693+.331*cos(2*f+sd)+.137*sin(f*5+.37*sd));
        const rise=lerp(h0,min(.224,h0),ice)*lip*edge;
        const sweep=clamp(2.146*lip+.016);
        // 接上半透明薄雪。最外圈埋进冰坡，贴水的浅色窄带让给岸线本身，避免两套雪块抢同一层深度。
        const seam=seal?clamp(1.209-abs(F.floor(q[0],q[1])-F.wl)*2.669):0;
        const taper=seam*clamp(1.689-2.836*level);
        const fade=level<0?(width>1?-.014:-.142):level*rise-.041*(1-sweep);
        q[2]=bed+lerp(fade,level<0?min(fade,-.042):-.036,taper)-(seal&&edge<.01?.013:0);
        const nx=(foot(q[0]-.035,q[1])-foot(q[0]+.035,q[1]))/(.07*K);
        const ny=(foot(q[0],q[1]-.035)-foot(q[0],q[1]+.035))/(.07*K);
        const tilt=slope*rise*1.336/r;
        const tint=clamp(level)*lip*edge*(.452+.224*cooling);
        const c=ice?mix(mix(turf(F,q[0],q[1]),'#97bdc9',ice),'#e1eced',
          clamp((.33+.64*drift)*clamp((level+.06)*1.57)+tint)):mix(turf(F,q[0],q[1]),'#e7eff5',tint);
        const base=brash?F.driftTint(q[0],q[1],F.wl-F.floor(q[0],q[1])):seam?mix(c,'#c8d8e0',seam*.691):c;
        return {p:q,n:norm(nx+tilt*X,ny+tilt*Y,1),c:base};
      });
      if(prev){
        // 厚雪仍落在岸坡。完全处于冻结海面上的一圈薄雪从冰纹慢慢积白。
        const old=m.sway;
        if(brash)m.sway=-976;
        strip(m,prev,ring,brash?M.pice:M.snow);
        m.sway=old;
      }
      prev=ring;
    }
  }
  function iceTower(m,p,r,h,sd,F){
    const polar=F?.polar&&p[1]<16+r*1.44;
    const near=r>1.33,n=near?34:20,a=TAU*H(sd,317),bend=.324*H(sd,87)-.173;
    // 海缘受挤压的一面留下斜裂缝和蓝色的硬肩；背风面被积雪接平，窄塔的尖端沿旧断层错开。
    const rake=polar?H(sd,193)*TAU:0,shave=polar?H(sd,894):0;
    // 近一半以上埋在海冰下的坎，雪团会填掉被磨圆的沟，不再有高崖那种深直裂隙。
    const buried=polar?clamp(((F.wl-p[2])/h-.461)*4.421):0;
    const ratio=.663+.245*H(sd,111),wind=TAU*H(sd,2),slip=.146+.248*H(sd,43);
    const dark='#426987',low='#6091a8',cold='#84b4c4',milk='#bad8e3';
    const profile=[[-.55,.85,dark],[.024,.983,low],[.169,.952,cold],[.324,.877,low],
      [.511,.834,cold],[.638,.795,'#95c3d2'],[.747,.748,'#9bbdce'],[.855,.737,milk],
      [.913,.695,'#cae0e8'],[.956,.61,'#dce8ef'],[.992,.376,'#e9f0f3']];
    const folds=Array.from({length:near?6:4},(_,i)=>({
      az:(i+.21+.539*H(i,sd+12))*TAU/(near?6:4),
      depth:.061+.253*H(sd+61,i),width:.131+.158*H(i,sd+45),
      toe:.043+.6*H(sd+47,i),split:.089+.574*H(i,sd)
    }));
    const line=Array.from({length:n},(_,j)=>{
      const t=TAU*(j+.343*(H(sd,j+2)-.5))/n;
      const X=cos(t),Y=sin(t);
      const extent=.832+.098*cos(t*3+sd)+.082*sin(t*4+wind)+.081*H(sd,j+3);
      let fissure=0,root=0;
      for(const f of folds){
        const k=1-clamp(abs(2*sin((t-f.az)*.5))/f.width);
        fissure+=f.depth*k;
        root+=k*(f.toe-.23)*f.split;
      }
      const front=cos(t-wind),edge=sin(t*3+sd*.341);
      const grade=1+(front-1)*slip*.412+edge*.043+(.5-H(sd,j+104))*.085;
      return {x:Math.sign(X)*abs(X)**.81,y:Math.sign(Y)*abs(Y)**.813,
        extent,front,fissure,root,grade,t,weather:.867+.187*H(sd,j+751)};
    });
    const rows=profile.map(([u,size,col],k)=>line.map(({x,y,t,fissure,root,extent,grade,front,weather},j)=>{
      const f=max(0,u),high=clamp((u-.69)*3.34);
      const lee=sin(t*3.11+sd*.371)*.184+sin(t*5-.629)*.123;
      const step=clamp((f+lee-.287)*3.87);
      const hollow=fissure*(step*.784+.147)+.038*cos(t*6+sd+4*f);
      const l=size*(extent-hollow+.033*H(sd+j,k)+root*(1-f));
      const R=.073*sin(t*3+2.14*f+sd)*f;
      const X=x*l+bend*f+R,Y=ratio*y*l+f*(.058*cos(sd)+.031*sin(t*6));
      const cross=.065*sin(t+wind*.31)*sin(f*3.14159);
      const height=k?u*grade-fissure*(.096+.437*high)+cross+.021*(H(sd+j,k+39)-.5)
        +.066*max(0,front)*high-.061*root*(1-f):u;
      const point=xyz(p,a,X*r,height*h,r*Y);
      let vane=0;
      if(polar&&k){
        const bank=sin(t-rake)+.27*cos(t*3+sd)+.127*(1-f);
        const pocket=clamp((.39-abs(bank-.25*sin(t+rake)))*2.56);
        const shield=(.423+.487*shave)*clamp(.4+.548*cos(t-rake));
        const broken=clamp(fissure*4.38+pocket*.486);
        const edge=clamp((f-.45)*2.16),loft=clamp((f-.6)*2.85);
        const tilt=(.071+.15*shave)*bank-.104*broken+.076*(.5-front);
        point[2]+=h*loft*tilt;
        const plate=.063*edge*(.26+.74*shield)+.049*sin(f*7.7+t)*shield;
        const loss=.195*broken*clamp(f*2)+.094*high*(1-shield);
        // 断裂只沿各自的棱线凿入。风蚀不能把一条棱推过邻棱，尤其是收口处的小雪盖。
        const lean=clamp(f/.892),cx=bend*lean,cy=.064*cos(sd)*lean,dy=ratio*y;
        const scar=.115*shield*loft-.043*edge;
        const along=X-cx+cos(t)*(plate-loss)+cos(rake)*scar;
        const side=Y-cy+sin(t)*(plate-loss)+sin(rake)*scar;
        const cut=(along*x+side*dy)/(x*x+dy*dy);
        // 冰腰随盛行风轻磨。只收半腰，保留埋脚、雪冠和贴近水面的潮沟尺度。
        const scoured=1-.067*sin(Math.PI*f)*(.925+.075*(1-shield));
        const raw=max(size*(.268+.051*front+.042*shield),lerp(cut,l,high*.437))*scoured;
        // 低矮残冰的沟在雪下消隐。斜风贴着一侧越过硬肩，露出连续的背风面。
        const bankWidth=size*(.73+.062*cos(t*2+wind)+.04*cos(t*3-rake)-.071*sin(t+wind));
        const reach=lerp(raw,bankWidth,clamp(buried*1.28)*clamp((f-.411)*4.71));
        const shoulder=xyz(p,a,r*(cx+x*reach),0,r*(cy+dy*reach));
        point[0]=shoulder[0];point[1]=shoulder[1];
        const mantle=.918*f+.101*cos(t-rake)*size-.029*sin(2*t+sd)*size-.028*fissure;
        point[2]=lerp(point[2],p[2]+h*mantle,clamp(buried*1.14)*clamp((f-.431)*3.64));
        vane=.457*broken*(1-high)+.194*edge*broken;
      }
      const shadow=clamp(fissure*2.282+.058*sin(t*2.33+sd+k*.56)+vane);
      const windLip=buried*(1-.5*front)*clamp(2.116*(1-f)+.083);
      const warm=clamp(high*(1.344-2.67*fissure)-.046-windLip);
      const colour=polar?mix(col,'#3d94ac',vane*.59):col;
      const c=mix(tone(mix(colour,dark,shadow),weather+.076*H(sd,j+k)), '#edf3f5',warm);
      const glaze=windLip?mix(c,'#548ea5',clamp(windLip*.814)):c;
      return {p:point,c:glaze,sharp:(.173+.284*shadow+.183*H(sd+j,118)*(1-high))*(1-.36*buried)};
    }));
    const peak={p:xyz(p,a,r*bend,h*(1.039-slip*.335),.064*r*cos(sd)),c:'#ebf3f8',coastal:polar};
    if(polar){
      // 积雪随硬冰的倾斜略微磨圆，环段之间保留真实厚度。
      for(let k=2;k<rows.length;k++){
        const f=profile[k][0],tip=clamp((f-.716)*3.62),ring=rows[k].map(q=>q.p[2]);
        const z0=ring.reduce((u,v)=>u+v,0)/n;
        for(let j=0;j<n;j++){
          const q=rows[k][j].p,above=rows[k-1][j].p[2];
          const near=.5*ring[j]+.25*(ring[(j+1)%n]+ring[(j+n-1)%n]);
          const rounded=lerp(lerp(ring[j],near,.85*tip),z0,.588*tip*tip);
          q[2]=max(rounded,above+h*.19*(f-profile[k-1][0]));
        }
      }
      const top=rows.at(-1);
      const crown=top.reduce((z,q)=>z+q.p[2],0)/n+lerp(.055,.012,buried)*h;
      peak.p[2]=lerp(peak.p[2],crown,.722+.278*buried);
    }
    iceSkin(m,rows,peak,r,h,9);
    if(F&&r>.476)snowApron(m,p,a,r,h,sd,F,2);
  }
  // 高山保留深色的基岩，冰原和寒带冰崖使用独立的纵裂结构。
  function serac(m,p,r,h,seed,id,snowy,F){
    if(id!=='mountain')return iceTower(m,p,r,h,seed,F);
    const start=m.p.length,n=10,az=TAU*H(seed,317),bend=.298*H(seed,87)-.187;
    const colors=['#344352','#58616b','#646c72','#868b89','#a7a293','#e7eff2'];
    const levels=[[-.471,.939],[.106,1],[.244,.912],[.376,.747],[.513,.693],[.692,.438],[.844,.306],[.968,.115]];
    const seam=Array.from({length:n},(_,i)=>{
      const a=(i+.274*H(seed,i))*TAU/n,shape=.814+.259*H(seed+1,i)+.143*cos(a*3+seed);
      return [a,shape,.177*H(seed+2,i)-.071];
    });
    let previous,bottom;
    for(let j=0;j<levels.length;j++){
      const [t,w]=levels[j],ring=[];
      for(let i=0;i<n;i++){
        const [a,d,bias]=seam[i],reach=r*d*(w+.061*H(seed+i,j));
        const rise=h*(t+bias*.479+.079*sin(a+seed)*t+.016*H(i,j)*t);
        const q=xyz(p,az,reach*cos(a)+bend*t*r,rise,reach*sin(a)*.86);
        const polar=clamp(t*.94+.087*H(i,seed)),f=polar*4,l=min(3,Math.floor(f));
        const c=tone(mix(colors[l],colors[l+1],f-l),.792+.338*H(seed,i));
        const cap=(snowy||q[2]>12.42)&&t>.519+.248*H(seed+1,i);
        ring.push({p:q,c:cap?mix('#afcad7','#f2f7fa',clamp(t+.241*H(seed,i)-.263)):c,cap});
      }
      if(previous)for(let i=0;i<n;i++){
        const k=(i+1)%n,A=previous[i],B=previous[k],C=ring[k],D=ring[i];
        m.tri(A.p,B.p,C.p,mix(A.c,C.c,.32),A.cap&&C.cap?M.snow:M.rock);
        m.tri(A.p,C.p,D.p,mix(C.c,D.c,.536),D.cap&&C.cap?M.snow:M.rock);
      }
      else bottom=ring.map(q=>q.p);
      previous=ring;
    }
    const point=xyz(p,az,bend*r,h*1.062),high=snowy||point[2]>13;
    for(let i=0;i<n;i++)m.tri(previous[i].p,previous[(i+1)%n].p,point,high?colors[5]:colors[4],high?M.snow:M.rock);
    if(h>=1.8&&r>.341&&m.sway<=0)solidRock(m,[start,m.p.length],[bottom]);
  }
  // 迎风面缓、尾缘陡的细沙纹和风蚀雪脊。间距和曲率在岩石背面变化。
  // 铺灯时在下坡侧塞入扁石，沙雪则在灯后积成斜着拖开的尾脊。根脚和风痕都按
  // 地表真实折面取高，土缝留在向风一面。与灯分开拾取，点草地不误开灯。
  function lampGround(m,id,o,F){
    const sand=id==='desert',wood=id==='forest',alpine=id==='mountain',snow=o.snowy;
    if(!sand&&!wood&&!alpine&&id!=='snow'&&id!=='antarctic')return;
    const {floor}=F,held=m.pick;
    m.pk(0);
    for(const [i,[x,y]] of F.lamps.entries()){
      const g=F.seed*17+i*741,p=[x,y,floor(x,y)];
      const dx=floor(x-.27,y)-floor(x+.27,y),dy=floor(x,y-.27)-floor(x,y+.27);
      const low=Math.atan2(dy,dx);
      if((alpine||wood)&&!snow){
        const stones=wood?['#676154','#85765c','#756855']:['#817a68','#a79e86','#8b8c73'];
        // 不在杆脚排一圈石子。楔石宽端压在承台下，边角掉下的薄片顺坡散落。
        for(const [j,[along,across,w,d]] of [
          [.352,-.061,.166,.211],[.387,.206,.136,.105],[.549,-.096,.097,.078],
          [.697,-.227,.067,.036],[.586,.276,.047,.055],[.453,-.324,.062,.065],
        ].entries()){
          if(j>1&&H(g,j)<.19)continue;
          const q=xyz(p,low,along,0,across*(.79+.346*H(g,21)));
          q[2]=floor(q[0],q[1]);
          if(F.dist(q[0],q[1])<.434||F.workGap?.(...q)<.656)continue;
          const a=low+(H(g,j+18)-.5)*(j>1?.968:.233);
          cobble(m,q,a,w,d,stones[(i+j)%3],g+j,floor,M.rock,j<2?8:5);
        }
        if(wood){
          for(let j=0;j<8;j++){
            const a=low+2.18+H(g,j)*1.413;
            const q=xyz(p,a,.268+.361*H(g+1,j));
            litter(m,F,q[0],q[1],a-1.246+H(g,j+17),.119+.127*H(g,j+25),g+j,
              o.season==='autumn'?'#b77839':j%2?'#9e783b':'#88703f');
          }
        }
      }
      if(!sand&&!snow)continue;
      const base=id==='snow'?.226:id==='antarctic'?.127:wood?.261:.305;
      const wind=(sand?-.496:id==='antarctic'?.413:.374)+.243*(H(g,3)-.5);
      const shift=.436*(H(g,26)-.5);
      const rows=[],count=alpine?15:26;
      const apron=m.p.length;
      const profile=alpine?[0,.146,.273,.439,.715,.923,1]:[0,.088,.142,.201,.321,.415,.573,.74,.886,.952,1];
      const mat=sand?M.soil:M.snow;
      for(let k=0;k<count;k++){
        const a=TAU*k/count,flow=cos(a+shift),along=sin(a);
        const tail=clamp(flow),crest=clamp(.503+.399*flow+.238*sin(a*2+g)+.073*cos(4*a+i));
        const scallop=.059*sin(a*7.17+i)+.024*cos(a*13.7);
        const span=(sand?.576:.737)*(.424+.856*tail+scallop+.18*crest);
        const h=(sand?.198:alpine?.188:.331)*(.228+.937*crest+.123*along+.789*scallop);
        const axis=wind+a;
        const line=[];
        for(const t of profile){
          const shoulder=t-.228+.136*flow+.048*sin(3*a+g);
          const ridge=1/(1+26*shoulder*shoulder);
          const taper=1-t*t*(3-2*t);
          const lean=.276*t*t*tail+.054*t*sin(g+4*a);
          const q=xyz(p,axis,base*.792+t*span,0,lean*span);
          const rise=h*taper*(.629*ridge+.38)*(1+.075*sin(t*17.968+3*a+g));
          q[2]=floor(q[0],q[1])+rise-.016;
          const under=turf(F,q[0],q[1]),sun=sand?'#e7c79b':'#f3f7fc',shadow=sand?'#ba895e':'#afc7dd';
          const tint=mix(shadow,sun,clamp(.284+.647*ridge+.151*tail));
          const cover=clamp((rise-.016)/(sand?.089:.141));
          line.push({p:q,c:mix(under,tint,cover*(sand?.59:.932)),cover});
        }
        rows.push(line);
      }
      const delta=(a,b)=>[b.p[0]-a.p[0],b.p[1]-a.p[1],(b.p[2]-a.p[2])/K];
      for(const [k,line] of rows.entries())for(let j=0;j<line.length;j++){
        const across=delta(line[max(0,j-1)],line[min(j+1,line.length-1)]);
        const along=delta(rows[(k+count-1)%count][j],rows[(k+1)%count][j]);
        const N=norm(...cross(across,along)),A=line[j],f=.34+.66*A.cover;
        A.n=norm(N[0]*f,N[1]*f,lerp(1,N[2],f));
      }
      for(const [k,line] of rows.entries()){
        const next=rows[(k+1)%count];
        for(let j=1;j<line.length;j++){
          tri(m,line[j-1],line[j],next[j],mat);
          tri(m,line[j-1],next[j],next[j-1],mat);
        }
      }
      // 只标记这一圈受风的雪或沙。楔石、树木和地面仍各自参与通行检查。
      F.lampFoot?.(i,apron,m.p.length,mat);
    }
    m.pk(held);
  }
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
    const mat=sand?M.soil:M.snow,lit=sand?'#ead3a7':'#f8fdff',shade=sand?'#af805a':'#7ca9c4';
    for(const [index,[x,y,r,a]] of banks.entries()){
      const n=(sand?5:3)+Math.floor(3*H(F.seed,317+index));
      for(let k=0;k<n;k++){
        const sd=index*73+k+F.seed*711;
        const shift=(k-n*.5+.392*H(sd,12))*(sand?.241:.347),span=r*(.421+.247*H(sd,2)+.292*sin(k*Math.PI/n));
        let prev;
        const steps=sand?19:10;
        for(let j=0;j<=steps;j++){
          const t=j*2/steps-1,d=span*(t+.389*(H(sd,63)-.5)),sweep=.184*sin(d*1.51+.36*k)+.193*d*d;
          const P=xyz([x,y,0],a,d,0,shift+sweep);
          const [X,Y]=P;
          if(F.dist(X,Y)<1.234||roomGap(id,F,X,Y)<1.329||!F.inside(X,Y,.541)
            ||F.lamps.some(([u,v])=>hypot(u-X,v-Y)<.694)
            ||F.dens.some(([u,v])=>hypot(u-X,v-Y)<1.896)){prev=null;continue;}
          const u=1-t*t,h=u*(.051+.059*H(sd,93)),w=(sand?.163:.218)*(.577+.423*u);
          const make=(v,z,l,c,f)=>{
            const q=xyz(P,a,0,0,w*v);
            q[2]=F.floor(q[0],q[1])+z;
            return {p:q,n:norm(-sin(a)*l,cos(a)*l,1),c:mix(turf(F,q[0],q[1]),c,f*u)};
          };
          const row=sand?[
            make(-1.246,-.034,-.016,shade,.021),make(-.761,h*.307,-.121,lit,.211),
            make(-.283,h*.921,-.089,lit,.446),make(-.089,h,.058,lit,.318),
            make(.194,h*.463,.267,shade,.396),make(.413,-.038,.021,shade,.086)
          ]:[make(-1.16,-.028,-.113,shade,.111),make(-.187,h,-.128,lit,.662),
            make(.446,-.021,.221,shade,.577)];
          if(prev)for(let i=0;i<row.length-1;i++){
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
        brushTip(m,[u,v,F.floor(u,v)-.124],s,171+k,F);
        for(let i=0;i<5;i++){
          const [x,y]=xyz([u,v,0],2.4*i,.379+.47*H(k,i));
          if(F.dist(x,y)>1.057)winterSedge(m,[x,y,F.floor(x,y)-.081],s*.643,.247,k*51+i);
        }
      }
    }
    if(sand){
      for(const [i,[u,v,s]] of [[18.57,38.62,1.16],[19.06,38.11,.667],[27.18,36.81,.817],
        [33.24,39.22,1.217],[33.89,38.91,.698],[16.74,32.68,.936]].entries()){
        if(F.open(u,v)>.511&&F.dist(u,v)>1.34&&F.lamps.every(([x,y])=>hypot(x-u,y-v)>1.447))aloe(m,F,u,v,s,351+i,'desert');
      }
    }
  }
  const ridges={
    // x、y、半径、相对地表高度、岩性、次峰数
    forest:[[11,12,2.31,7,'slab',4],[23.1,15.4,2.86,5,'slab',5],[38.4,15.6,3,7,'slab',5],[7.1,30,2.04,4,'slab',3]],
    jungle:[[18.8,15.9,2.76,16,'strata',6],[23.7,14.2,1.8,10,'strata',4],[36.4,17.4,2.12,12,'strata',4],[8.2,29.2,1.9,4,'slab',3]],
    savanna:[[9.9,25.4,3.72,9.53,'slab',6],[18.7,10.8,3.23,6.24,'slab',4],[34.4,15.24,3.69,11.29,'strata',5]],
    desert:[[9.25,12.4,2.37,11.47,'strata',5],[24.1,12.2,2.22,16.7,'strata',5],[36.2,15.2,2.49,13.8,'strata',6],[11,28,1.31,3.4,'slab',3]],
    lake:[[35.98,15.4,2.07,4.88,'slab',4],[9.26,26.34,1.47,3.16,'slab',4],[23.62,11.87,1.84,3.36,'slab',3]],
    // 东侧岩群的西北角贴住浅滩外沿，给外圈鱼群留出转弯和摆尾的空间。
    beach:[[8.42,12.74,2.56,6.26,'strata',5],[34.98,10.11,3.1,8.4,'strata',5],[37.59,13.33,1.7,5.3,'slab',4]],
    sea:[[18.1,8.72,2.23,16.43,'strata',4],[22.75,5.66,1.49,12.26,'strata',3],[37.66,17.92,2.54,10.5,'strata',4]],
    mountain:[[10.42,12.69,3.28,19.39,'needles',7],[23.81,15.43,2.637,20.15,'needles',5],[24.23,12.85,1.71,11.19,'needles',5],[37.47,16.12,2.44,12.73,'needles',4]],
    snow:[[11.74,12.62,2.72,11.23,'needles',6],[20.75,17.5,2.18,6.8,'slab',4],[35.89,15.19,2.4,5,'glacier',4]],
    antarctic:[[8.92,16.52,3.38,18.71,'glacier',6],[18.35,11.93,2.62,9.46,'glacier',4],[29.8,6.74,4.27,12,'glacier',5],[38.91,14.5,4.42,21.22,'glacier',6],[12.24,28.2,1.83,4.1,'glacier',3]],
    academy:[[8.1,15.3,1.97,2.31,'slab',4],[36.61,13.42,2.62,5.37,'slab',5]],
  };
  // 破冰的肩部有圆钝旧裂口，内侧保留新断面。邻面按实际变形后的相交棱接光，
  // 不能把每一圈都刻成水平深线。收口后才计算实心区间，外露的冰锥不在其中。
  function iceSkin(m,rows,peak,r,h,snowStart){
    const begin=m.p.length,n=rows[0].length,faces=[];
    const vector=(a,b)=>[b.p[0]-a.p[0],b.p[1]-a.p[1],(b.p[2]-a.p[2])/K];
    const face=(a,b,c,k)=>{
      const normal=norm(...cross(vector(a,b),vector(a,c)));
      faces.push([a,b,c,k,normal]);
      for(const p of [a,b,c]){
        const N=p.N||=[0,0,0];
        N[0]+=normal[0];N[1]+=normal[1];N[2]+=normal[2];
      }
    };
    for(let k=1;k<=rows.length;k++){
      const A=rows[k-1],B=rows[k];
      for(let i=0;i<n;i++){
        const j=(i+1)%n;
        if(!B)face(A[i],A[j],peak,k);
        else{
          face(A[i],A[j],B[j],k);face(A[i],B[j],B[i],k);
        }
      }
    }
    for(const [a,b,c,k,N] of faces){
      const snow=k>=snowStart,blend=snow?.116:k===snowStart-1?.247:.434;
      for(const point of [a,b,c]){
        let t=point.sharp??blend;
        if(!point.normal)point.normal=norm(...point.N);
        const A=point.normal;
        if(peak.coastal&&snow){
          // 迎风裂隙两侧都需要有受光面，不能让窄楔处的平均法线穿到冰内。
          const facing=A[0]*N[0]+A[1]*N[1]+A[2]*N[2];
          if(facing<.16)t=max(t,(.16-facing)/(1-facing));
        }
        point.n=norm(lerp(A[0],N[0],t),lerp(A[1],N[1],t),lerp(A[2],N[2],t));
      }
      tri(m,a,b,c,snow?M.snow:M.pice);
    }
    if(h>=1.8&&r>.341&&m.sway<=0)solidRock(m,[begin,m.p.length],[rows[0].map(q=>q.p)]);
  }
  function iceTeeth(m,root,len,width,sd){
    const tilt=.074*width;
    const mid=add(root,tilt*cos(sd),tilt*sin(sd),-len*.259);
    const tip=add(root,.38*width*cos(sd),.38*width*sin(sd),-len);
    const neck=add(root,0,0,.46*width);
    tube(m,[[...neck,width*1.097,'#86adbc'],[...mid,width*.651,'#c4e4eb'],
      [...tip,.001,'#e1eff2']],'#aaceda',M.pice,5,.022,'bud');
  }
  // 风浪将薄冰推向同一条挤压线。后半片陷在雪里，前半片抬升，才有垂下来的融水。
  function pressureShelf(m,p,r,h,sd,a,F,major){
    const n=major?22:14,width=.513+H(sd,31)*.341,tilt=H(sd,9)*.337-.16;
    const push=major?.437+.19*H(sd,17):.271+.223*H(sd,17);
    const soft=.31+.344*H(sd,789),gouge=.331+H(sd,39)*.476;
    // 薄而宽的碎片会被背风面的积雪吞没。仅露出迎风端和被挤高的断面。
    const thin=major?0:clamp((1.301-h/r)*2.137)*clamp((r-.41)*2.76);
    const profile=[
      [-.62,.66,-.231,'#405f75'],[.076,.693,-.201,'#557d91'],
      [.344,.736,-.193,'#71a5b4'],[.471,.848,.038,'#a4ced5'],
      [.496,.957,.036,'#81b4bd'],[.641,.994,.023,'#99cbd1'],
      [.786,.987,.011,'#c2dcdf'],[.857,.947,.006,'#c9dee4'],
      [.94,.819,0,'#e6f0f4'],[.993,.539,0,'#ebf4fa'],[1,.238,0,'#ebf2f8']
    ];
    const outline=Array.from({length:n},(_,j)=>{
      const b=TAU*(j+.326*H(sd,j+13))/n,dx=cos(b),dy=sin(b);
      const jag=H(sd+3,j),chip=H(j,sd+127),slit=clamp((.189-jag)*5.29);
      const q=.935+.071*cos(3*b+sd)+.113*chip;
      const u=Math.sign(dx)*abs(dx)**.69*q,v=Math.sign(dy)*abs(dy)**.731*q;
      const front=clamp(.5+u*.562);
      return {b,u,v,front,slit,jag,chip};
    });
    const rows=profile.map(([level,size,over,colour],k)=>outline.map(({b,u,v,front,slit,jag,chip},j)=>{
      const top=k>=7,heel=k<4;
      const flake=k===5||k===6,crust=top?1-(level-.858)*5.341:0;
      const shear=.068*(.5-H(sd+j,k))+.042*sin(3*b+k*.53+sd);
      const radius=size*(1+shear-(flake?.144:.086)*slit);
      const stretch=major?1.34:1.122;
      const X=stretch*(u*radius+over-.148*(1-front)*(1-size));
      const Y=v*radius*width+tilt*(1-size);
      const wave=.037*sin(b*3+sd)+.063*chip-.056*slit;
      const tuck=(.5-front)*.145*max(0,1-level);
      const fissure=flake?-.057*slit+.062*(jag-.581):0;
      const lean=(push*X*.787+tilt*Y);
      const bury=major?0:.392-.328*H(sd,115)+.193*(1-front)+.206*thin*(1-.811*front);
      const shoulder=level*(major?.498:.725)+lean+tuck+(wave+fissure)*radius-bury;
      const blanket=top?crust*(.034*cos(2*b+sd)+.027*H(sd+j,83)):.0;
      const point=xyz(p,a,r*X,h*(shoulder+blanket),r*Y);
      if(!k)point[2]=min(point[2],F.floor(point[0],point[1])-.183);
      const worn=tone(colour,(top?.964:.924)+(top?.079:.154)*chip-(top?.028:.112)*slit);
      const salt=mix(worn,'#d3e6e9',(.153+.133*H(sd+j,k))*(heel?.393:soft));
      return {p:point,c:salt,sharp:flake?.272+.344*slit:top?.087:undefined};
    }));
    const summit=major?.524:.238+.328*H(sd,115)-.123*thin;
    const peak={p:xyz(p,a,-.026*r,h*summit,tilt*r),c:'#ecf6fb'};
    iceSkin(m,rows,peak,r,h,8);
    // 细碎的薄片共用大冰脊后的雪窝，逐片加整圈小雪包会形成同心的暗环。
    if(major||r>.847)snowApron(m,p,a,r,h,sd,F,1);
    if(!major&&H(sd,94)<gouge)return;
    // 只从伸出下托的真实折角垂冰。每群之间留出缺口，朝雪面渐短。
    for(let j=0;j<n;j++){
      const k=(j+1)%n,A=rows[4][j].p,B=rows[4][k].p;
      const front=(outline[j].front+outline[k].front)*.5;
      if(front<.791||H(j+3,sd+211)<.361)continue;
      const beads=major?1+Math.floor(5*H(sd,j+387)):1;
      const source=.121+.299*H(sd,j+773);
      for(let i=0;i<beads;i++){
        const seed=129*sd+13*j+i,t=(i+.186+.563*H(seed,97))/beads;
        const start=mid(A,B,t);
        const reach=min(start[2]-F.floor(start[0],start[1])-.009,h*source*(.312+.843*H(seed,94)));
        if(reach<.163)continue;
        iceTeeth(m,start,reach,min(.076*reach,r*(.012+.017*H(seed,36))),seed);
      }
    }
  }
  // 岩台旁的蓝冰压力脊依附于可站立的一侧。
  function frontLedges(m,id,F){
    const plots=PP.FIELDWORK?.sites?.(id)||[];
    const loci=
      [[12.99,32.63,1.39],[15.34,38.346,2.101],[31.541,39.744,1.531],[37.281,33.371,2.073],[16.136,20.155,3.781],
       [32.518,12.28,3.48]];
    for(let j=0;j<loci.length;j++){
      const [x,y,s]=loci[j],axis=-.289+.772*sin(j*2.117);
      for(let i=0;i<13;i++){
        const seed=1817+j*37+i,t=i/12;
        const [u,v]=xyz([x,y,0],axis,s*(t-.5)*2.186,0,s*.369*(H(seed,1)-.5));
        const z=F.floor(u,v),q=[u,v,z-.071];
        const r=.137+s*(.11+.341*H(seed,2))*(.284+.774*sin(Math.PI*t));
        if(!F.inside(u,v,r+1.26)||gateMargin(id,u,v)<r+.467||F.dist(u,v)<r+1.773||roomGap(id,F,u,v)<r+1.452)continue;
        if(F.dens?.some(([a,b])=>hypot(u-a,v-b)<r+2.302)||F.lamps.some(([a,b])=>hypot(u-a,v-b)<r+1.673))continue;
        if(atCraft(plots,u,v,r*1.13+.614))continue;
        const central=i===6||i===3||i===10,tall=central&&r>.446;
        const facing=axis+(i===6?(j%2?2.779:-.21):i%3===0?.89:-.397)+(H(seed,9)-.5)*.879;
        const lift=r*(tall?2.143+H(seed,25)*1.299:.527+1.347*H(seed,77));
        if(i%4===0||r<.258)frostTalus(m,q,r,lift*.674,seed,F,true);
        else pressureShelf(m,q,r,lift,seed,facing,F,tall);
      }
    }
  }
  // 雨林的石唇滴水处。沿已建好的节理选生长缝，不按理想山顶高度埋三团整齐的叶冠。
  // 只在真实岩片的公共棱边上铺腐殖层。两侧泥皮沿各自的三角面延伸，
  // 色深处留一道洗出来的细缝，苔芽在受光一侧，叶丛与底下的石头有可辨的接点。
  function seepPatch(m,spine,lip,west,east,sd,small){
    const t0=small?.147:.064,t1=small?.881:.891;
    const rise=small?.016:.044,midpoint=H(sd,638)*.212+.389;
    const seat=mid(spine,lip,midpoint),rim=tone('#62743f',.724+.241*H(sd,629));
    for(const side of [-1,1]){
      const corner=side<0?west:east;
      const lift=(t,fade,across)=>{
        const grade=across===0?rise*.294:across===1?rise*fade:-.003;
        const acrossF=across===0?0:across===1?.097:.267;
        const width=acrossF*fade*(side<0?.937:1.125)*(.832+H(sd+side,477+t)*.687);
        const base=mid(spine,lip,t);
        const pt=add(mid(base,corner,width),0,0,grade);
        const N=norm(...cross([lip[0]-spine[0],lip[1]-spine[1],(lip[2]-spine[2])/K],
          [corner[0]-base[0],corner[1]-base[1],(corner[2]-base[2])/K]));
        const c=across===0?'#33332a':across===1?mix('#49452e',rim,fade):'#424e35';
        return {p:pt,n:N[2]<0?N.map(v=>-v):N,c};
      };
      let last;
      for(const [t,f] of [[t0,.086],[midpoint*.743,.691],[midpoint,1],[midpoint+.169,.719],[t1,.062]]){
        const row=[lift(t,f,0),lift(t,f,1),lift(t,f,2)];
        if(last)for(let j=0;j<2;j++){
          tri(m,last[j],last[j+1],row[j],M.flat);
          tri(m,row[j],last[j+1],row[j+1],M.flat);
        }
        last=row;
      }
    }
    return add(seat,0,0,-.011);
  }
  function mossRift(m,rock,center,sd,size,F){
    const {n,bands,summit}=rock,ledge=bands[bands.length-2],top=bands.at(-1);
    const K0=sd%n,a=seepPatch(m,summit,top[K0],top[(K0+n-1)%n],top[(K0+1)%n],sd,false);
    const span=.43+.108*size;
    riverFan(m,a,sd,span,true);
    for(const side of [-1,1]){
      const b=side<0?top[(K0+n-1)%n]:top[(K0+1)%n];
      const heel=mid(a,b,.065),angle=Math.atan2(b[1]-a[1],b[0]-a[0]);
      broadLeaf(m,heel,angle,span*.248,.11*span,.067*span,span*.073,sd+side,
        '#344032',side<0?'#8b7743':'#6a7c43','oval',M.leaf,true);
    }
    const segments=size>1.36?4:2;
    for(let j=0;j<segments;j++){
      const index=(K0+j*5)%n,P=ledge[index],pitch=Math.atan2(P[1]-center[1],P[0]-center[0]);
      const root=mid(P,ledge[(index+1)%n],.246),twig=.422+.363*H(sd,j+41);
      if(F.workGap?.(root[0],root[1])<1.299||F.dist(root[0],root[1])<1.47)continue;
      const w=m.sway,begin=m.w.length;
      let last=root;
      m.sway=.172;
      for(let i=1;i<6;i++){
        const t=i/5,d=twig*(1-Math.exp(-t*6)),A=xyz(root,pitch,.562*d,-twig*(.277*t+1.64*t*t),.194*t*sin(sd+j));
        if(A[2]<F.floor(A[0],A[1])+.223)break;
        m.stem(last,A,.022-.011*t,.019-.011*t,'#526339',M.leaf,3);
        for(const sg of [-1,1]){
          const b=pitch+sg*(.914+.314*sin(j+i+sd));
          const L=(1-.436*t)*(.168+.094*H(sd+sg,i+j));
          broadLeaf(m,mid(last,A,sg>0?.481:.83),b,L,-L*(.631+.724*t),
            L*.497,L*.478,14*sd+j+i+sg,'#2d513f',sg<0?'#83a04c':'#69954b','jungle',M.leaf,true);
        }
        last=A;
      }
      flex(m,begin,root,twig*1.193,.148);m.sway=w;
    }
  }
  // 湿林露出的花岗岩。层理只在一侧切开，圆肩、裂谷、斜背和风化软壳沿同一个石核生长。
  // 根部埋进真实坡面。朝上的凹处积土蓄藓，排水的凸棱留浅石色。厚苔和蕨用石面的重心坐标落脚。
  function woodlandCrag(m,o,F,p,r,h,sd){
    const begin=m.p.length,win=o.snowy,high=r>1.5,midSize=r>.829;
    const n=high?20:midSize?15:11,a=H(sd,81)*TAU,lean=(H(sd,38)-.47)*.471;
    const cut=H(sd,55)*TAU,split=H(sd,65)*TAU,shelter=cut+1.077,wide=.684+.282*H(sd,37);
    const tilt=.119+.147*H(sd,58),drop=.108+.084*H(sd,9),depth=.096+.139*H(sd,18);
    const rock=mix('#796e61','#827e71',H(sd,76)),under=mix('#413e3b','#544e42',H(sd,52));
    const moss=win?'#d9dfe1':mix('#748544','#657c46',H(sd,82));
    const geometry=Array.from({length:n},(_,i)=>{
      const u=(i+.37*(H(sd,i)-.5))*TAU/n,x=cos(u),y=sin(u);
      const shelf=clamp(-.076+.819*cos(u-cut)+.342*sin(3*u+sd)-.153*cos(u*5+cut));
      const neck=clamp((cos(u-split)-.841)*6.35);
      const dip=clamp(.312+.412*cos(u-shelter)+.16*sin(4*u+sd)+.319*H(sd,113+i));
      const outline=.893+.107*sin(3*u+cut)+.066*cos(5*u+sd)+.128*(H(sd,i+59)-.5)-neck*.235;
      const l=tilt*x-drop*y+.052*sin(u*4+sd)+.054*(H(sd,77+i)-.42);
      return {x,y,shelf,neck,dip,l,outline};
    });
    const surface=[],shoulder=H(sd,75)*.126;
    const levels=[[-.214,.911],[.061,1],[.233,.972],[.373,.932],[.415,.916],[.487,.914],
      [.632,.815+shoulder],[.762,.717+shoulder],[.868,.581+shoulder],[.951,.418],[.991,.197]];
    const top=levels.length-1,local=high?.119:.091;
    for(let j=0;j<=top;j++){
      const [t,d]=levels[j];
      const row=geometry.map(({x,y,shelf,neck,dip,l,outline},i)=>{
        const reach=clamp((t-.3)*1.583),line=j===3?.337:j===4?1:j===5?.143:0;
        const roll=d*(outline+reach*(.098*sin(i+sd)+.064*dip)-line*shelf*depth+.068*(H(sd+i,189+j)-.5));
        const dx=roll*x+lean*t,dy=roll*y*wide-.081*t;
        const q=xyz(p,a,dx*r,0,dy*r),bed=F.floor(q[0],q[1]);
        const seam=line*shelf,stain=clamp(.694*dip+.173*neck+.184*seam);
        const wet=clamp((t-.814+.634*dip+.187*neck+.263*seam)*4.162)*clamp(.267+dip*1.127+.319*neck);
        const rug=win?clamp((t-.725+.079*dip)*4.8):wet;
        const weather=(.116*neck-.144*shelf+.062*x*y)*(1-abs(t-.416)*1.49);
        const crown=t+l*(.947-.712*reach)*d+weather+.027*(H(sd+i,j)-.46)+rug*local*reach*(.361+.52*H(i,sd+12));
        q[2]=j?lerp(p[2],bed,clamp(.618-.987*t))+h*crown:min(p[2],bed)-max(.584,.271*h);
        const stone=tone(mix(under,rock,clamp(.282+t*.751+.311*x-.281*stain)),1-.224*seam+.167*H(sd,i+17));
        const ivy=win?moss:mix('#3a4836',moss,clamp(.317+.541*reach+.156*H(sd,i+11)));
        return {p:q,n:[0,0,0],c:mix(stone,ivy,rug),rug};
      });
      surface.push(row);
    }
    const crown={p:xyz(p,a,lean*r,h*(1.013+.438*local),-.081*r),n:[0,0,0],c:mix(rock,moss,win?1:.721),rug:1};
    const normals=[],face=(A,B,C)=>{
      const diff=q=>[q.p[0]-A.p[0],q.p[1]-A.p[1],(q.p[2]-A.p[2])/K];
      const N=norm(...cross(diff(B),diff(C)));
      for(const node of [A,B,C])for(let k=0;k<3;k++)node.n[k]+=N[k];
      normals.push([A,B,C,N]);
    };
    for(let j=1;j<=top;j++)for(let i=0;i<n;i++){
      const A=surface[j-1],B=surface[j],k=(i+1)%n;
      face(A[i],A[k],B[k]);face(A[i],B[k],B[i]);
      if(j===top)face(B[i],B[k],crown);
    }
    for(const row of [...surface,[crown]])for(const v of row)v.n=norm(...v.n);
    for(const [A,B,C,N] of normals){
      const wet=(A.rug+B.rug+C.rug)/3,amount=wet>.38?.095:.274;
      const lift=q=>norm(...mid(q.n,N,amount));
      m.triN(A.p,B.p,C.p,lift(A),lift(B),lift(C),A.c,B.c,C.c,wet>.649?(win?M.snow:M.moss):M.rock);
    }
    if(h>=1.8&&r>.341&&m.sway<=0)solidRock(m,[begin,m.p.length],[surface[0].map(v=>v.p)]);
    if(win)return;
    const at=barkPoint(surface);
    let ferned=false;
    for(let i=0;i<n;i++){
      const {dip,neck}=geometry[i],k=sd+i*43;
      if(dip+.173*neck<.391)continue;
      const t=min(9.361,8.631-2.806*dip+1.726*H(k,16)),N=surface[Math.round(t)][i].n;
      const root=at(i,t,-.004),s=min(.346,r*(.089+.083*H(k,81)));
      if(N[2]<-.046||root[2]<F.floor(root[0],root[1])+.142)continue;
      const shade=mix('#465733',moss,.357+.627*H(k,62));
      pincushion(m,root,N,s,a+i,k,shade,!high);
      if(dip>.662)pincushion(m,at(i+.461,t+.234,-.004),N,s*.674,a+.459,k+7,shade,true);
      if(high&&!ferned&&dip>.527&&N[2]>.227){
        const bud=at(i+.211,t+.193,-.017);
        if(F.dist(bud[0],bud[1])>1.773&&roomGap('forest',F,bud[0],bud[1])>.983){
          fern(m,bud,.436+.187*H(k,47),k);ferned=true;
        }
      }
    }
  }
  function geology(m,id,o,F){
    const {floor,trees,seed,inside}=F;
    const ice=id==='antarctic'||id==='snow',frost=id==='mountain'||ice;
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
        if(id==='forest'){
          woodlandCrag(m,o,F,base,size,height,sd+j);
          continue;
        }
        if(id==='jungle'&&j<2){
          const colors=['#263943','#384f55','#496063','#5b7460','#8c9a5c'];
          const crest=outcrop(m,base,size,height,sd+j,colors,.133*sin(sd),.971);
          if(j===0)mossRift(m,crest,base,sd,size,F);
          continue;
        }
        if(id==='sea'||id==='beach')headland(m,base,size,height,sd+j,F.wl,id==='sea',!j,floor);
        else if(frost)serac(m,base,size,height,sd+j,id,o.snowy,F);
        else if(id==='desert'||id==='savanna'){
          const hues=colors.length>5?[colors[0],colors[1],colors[2],colors[4],colors[5]]:colors;
          outcrop(m,base,size,height,sd+j,hues,.17*sin(sd+j),j?.812:.957);
        }else stone(m,base,size,height,sd+j,colors,type,M.rock,j?.79:.97,F);
      }
    }
    if(id==='antarctic'){
      frontLedges(m,id,F);
      vault(m,F,id,13.19,15.2,5.339,19.388,.14,1.62,79);
    }else if(id==='desert'){
      vault(m,F,id,30.31,11.757,5.53,18.92,.212,1.355,83);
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
    const col=light?'#e8afbb':'#bf6c8c',top=light?'#f6e7d6':'#f0becc';
    const stamen={p:core,c:rgb('#85394f'),n:[0,0,1]},inside=[],rim=[];
    for(let j=0;j<15;j++){
      const b=a+j*TAU/15,n=norm(-.823*cos(b),-.823*sin(b),1);
      inside.push({p:xyz(core,b,r*.475,r*.759),n,c:rgb(j%3?'#a84b6e':col)});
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
    const dark=mix('#3e6757','#718e50',H(sd,13)),tip=mix(dark,'#c0ca72',.603);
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
  function tideSeam(m,id,F){
    // 高潮线只留下少许碎贝和风干褐藻。每一折都重新量坡度，退潮线不会像一根直绳离地。
    const spans=id==='sea'?[[21.978,37.216,.438,2.38],[25.716,34.019,-.394,1.909],[31.784,36.925,-.641,2.743],
      [22.118,26.231,1.613,2.341],[33.431,26.451,.633,2.09]]:
      [[26.26,33.11,-.295,2.483],[18.311,33.4,.565,2.698],[19.917,23.711,.229,2.912],[30.391,22.23,-.471,3.023],
        [15.322,17.886,.088,2.968],[8.821,22.982,.68,2.967]];
    for(const [i,[x,y,a,len]]of spans.entries()){
      for(let j=0;j<11;j++){
        const k=37*i+j,along=(j/10-.5)*len,offset=.253*sin(2.91*along+i)+.221*H(k,41);
        const u=x+along*cos(a)-offset*sin(a),v=y+along*sin(a)+offset*cos(a);
        const z=F.floor(u,v),wet=z-F.wl;
        if(wet<.051||wet>1.12||!F.inside(u,v,1.16)||F.dist(u,v)<.882||
           F.lamps.some(([x,y])=>hypot(x-u,y-v)<.914)||F.dens.some(([x,y])=>hypot(x-u,y-v)<2.612))continue;
        const tip=a+.747*sin(k*3.117),w=.062+.088*H(k,18);
        const p=(d,s,h=0)=>{
          const px=u+w*(d*cos(tip)-s*sin(tip)),py=v+w*(d*sin(tip)+s*cos(tip));
          return [px,py,F.floor(px,py)+.017+w*h];
        };
        if(j%4===2){
          for(const sg of [-1,1]){
            const base=p(-.774,0,-.114),c=sg===1?'#79694c':'#8a7a53';
            const axis=t=>p(t*2.863-.774,.257*sin(t*6.48+k),.094+.414*sin(t*Math.PI));
            for(let l=0;l<4;l++){
              const q=axis(l/4),r=axis((l+1)/4);
              const e=p(l*.716-.417,.576*sg+.141*sin(k+l),.09+.664*H(98,k+l));
              m.tri(l?q:base,e,r,l%2?c:'#95845c',M.flat);
              m.tri(e,r,p(l*.716+.008,.989*sg,.04),l%2?'#756248':c,M.flat);
            }
          }
        }else{
          const q=p(-.34,0,.468),c=H(i,j)<.36?'#b17a65':H(j,97)>.6?'#989690':'#d4c1a2';
          const edge=n=>{
            const t=-1.043+n*.26;
            return p(.882*cos(t),.712*sin(t),.158+.106*(n%2));
          };
          for(let l=0;l<8;l++){
            m.tri(q,edge(l),edge(l+1),l%2?c:mix(c,'#eedbc2',.473),M.flat);
            m.tri(edge(l),edge(l+1),p(0,0,-.131),tone(c,.721),M.flat);
          }
        }
      }
    }
  }
  function dunes(m,id,F){
    const groups=dunesAt[id],plots=PP.FIELDWORK?.sites?.(id)||[];
    tideSeam(m,id,F);
    // 沙藤会沿海滩横生。给站直或俯身时向后扫过的长尾留空，不能让花伸进后腰。
    const place=(x,y,r)=>F.inside(x,y,.89+r)&&F.floor(x,y)>F.wl+.196&&!atCraft(plots,x,y,.986+r)&&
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
  // 浅水亭前的睡莲，叶缘不是锯齿围成的圆盘。叶脉沿凹口外展，根系向下接到泥底。
  function marshLeaf(m,root,wl,a,r,sd,bloom,autumn){
    const old=m.sway,p=add(root,0,0,wl-root[2]+.061+.026*H(sd,3));
    const high=autumn?'#b1a45d':'#98ad62',low=autumn?'#685e3e':'#376658';
    const blade0=mix(low,high,.09+.21*H(31,sd)),light=mix(high,'#e1d18e',.18);
    const n=22,edge=(i,t,z=0)=>{
      const az=a+.247+i*(TAU-.566)/n;
      const roll=.041*sin(3*az+sd)+.046*cos(5*az-sd);
      const w=r*(.94+roll+.069*cos(az*2+.737))*t;
      const lift=t*t*r*(.112+roll+.143*sin(az-a+sd))+.061*t*t;
      return xyz(p,az,w,z+lift,.049*r*t*sin(t*5+sd));
    };
    const root2=xyz(root,a,.098,.184),stem=mid(root2,p,.614);
    m.sway=.001;
    tube(m,[[...add(root,0,0,-.062),.033],[...root2,.027],[...xyz(stem,a,.081),.022],[...p,.015]],low,M.leaf,5);
    m.sway=.054;
    const prev={p,n:[0,0,1],c:blade0};
    let A,B;
    for(let i=0;i<=n;i++){
      const theta=a+i*TAU/n,N=norm(-.17*cos(theta),-.236*sin(theta),1);
      const color=mix(blade0,high,.38+.23*H(sd,i));
      const C={p:edge(i,.812),n:N,c:color},D={p:edge(i,1),n:N,c:mix(color,light,.401)};
      if(A){
        tri(m,prev,A,C,M.leaf);tri(m,A,B,C,M.leaf);tri(m,B,D,C,M.leaf);
      }
      A=C;B=D;
      if(i>1&&i<n-1&&i%3===1)m.tri(add(p,0,0,.009),edge(i-.112,.801,.012),edge(i+.104,.703,.016),light,M.leaf);
    }
    if(bloom){
      const q=xyz(p,a,.106,.175),pink=sd%2===1;
      const shade=pink?'#ab6570':'#c28268',midPetal=pink?'#e2aaa0':'#e6cfae',porcelain=pink?'#f5d8c8':'#fff1d6';
      tube(m,[[...p,.026],[...q,.039]],'#7a854f',M.leaf,5);
      for(let i=0;i<20;i++){
        const az=a+i*2.3999,level=i/20,tipRise=.407+.863*level;
        const length=r*(.596-.414*level)*(.92+.11*H(sd,i)),w=r*(.119-.058*level);
        const at=(t,u)=>xyz(q,az,length*t,r*(tipRise*t*t+.101*t+u*u*.096),u*w);
        const filled=(t,u)=>({p:at(t,u),n:norm(-cos(az)*t-u*sin(az)*.39,-sin(az)*t+u*cos(az)*.39,.851-.316*level),
          c:mix(shade,t>.85?porcelain:midPetal,.097+t*.881)});
        const P=filled(.016,0),Q=filled(.531,0),R=filled(1,0);
        for(const side of [-1,1]){
          const U=filled(.348,side*.871),V=filled(.716,side*.691);
          tri(m,P,Q,U,M.flat);tri(m,U,Q,V,M.flat);tri(m,V,Q,R,M.flat);
        }
      }
      turn(m,q,[[r*.093,-.038],[r*.174,r*.233],[r*.126,r*.373]],'#cc873a',M.flat,8);
      for(let i=0;i<13;i++){
        const b=a+i*2.399,s=r*(.061+.073*H(i,44)),h=r*(.424+.196*H(sd,i));
        const v=xyz(q,b,s,h);
        m.tri(xyz(q,b-.201,s,.039),xyz(q,b+.217,s,.055),v,i%3?'#efbc5e':'#cea058',M.flat);
      }
    }
    m.sway=old;
  }
  function hatcheryMarsh(m,o,F){
    const {floor,wl}=F,autumn=o.season==='autumn';
    const free=[],sites=PP.FIELDWORK?.sites('lake')||[];
    const clusters=[[20.493,26.813,1.7],[23.666,27.257,2.34],[16.951,20.429,.041],
      [19.916,17.341,-1.107],[24.283,16.71,.733],[26.824,21.46,2.584],[26.45,24.72,.183]];
    for(const [i,[x,y,a]] of clusters.entries()){
      for(let j=0;j<6;j++){
        const sd=171+i*17+j,b=a+j*2.399,r=(j?.189+.182*H(i,j):.441+.086*H(sd,74));
        const dx=j===0?0:r+.493+.218*H(i,j);
        const u=x+dx*cos(b),v=y+dx*sin(b),z=floor(u,v),depth=wl-z;
        if(depth<.39||depth>3.977||nearPier(u,v,r+.114)||F.dist(u,v)<r+.653)continue;
        if((u-22)**2/(3.47+r)**2+(v-22)**2/(3.03+r)**2<1)continue;
        if(sites.some(s=>s.wu!=null&&hypot(s.wu-u,s.wv-v)<1.223+r))continue;
        if(free.some(([x,y,s])=>hypot(x-u,y-v)<.999*(r+s)))continue;
        marshLeaf(m,[u,v,z],wl,b,r,sd,j===0&&(!autumn||i%3===0),autumn);
        free.push([u,v,r]);
      }
    }
  }
  // 水稍深的泥里留蒲秆，靠岸的窄台上才有小蕨。不让薄叶从穗轴正中间长出来。
  // 先落蒲丛再给每株蕨选同一段岸的湿砂，保留原有数量和高低错落。
  function oasisShade(m,F,sedges,fronds){
    const used=[],wl=F.wl;
    for(const {p,s,sd} of fronds){
      const a=Math.atan2(p[1]-18,p[0]-15);
      let spot,score=Infinity;
      for(let j=0;j<=492;j++){
        const along=j?((j-1)%41-20)*.166:0,rise=j?-.303+.156*Math.floor((j-1)/41):0;
        if(rise*rise+along*along>=score)continue;
        const q=xyz(p,a,rise,0,along),[u,v]=q;
        const z=q[2]=F.floor(u,v);
        if(z<wl-.116||z>wl+.294||F.dist(u,v)<2.21||F.workGap?.(u,v)<.932||
          roomGap('desert',F,u,v)<1.19||F.dens?.some(([x,y])=>hypot(u-x,v-y)<2.32))continue;
        if(sedges.some(([x,y,r])=>hypot(x-u,y-v)<r)||used.some(([x,y])=>hypot(x-u,y-v)<.45)||
          F.oasisHeads?.some(([x,y,r])=>hypot(x-u,y-v)<r+.133))continue;
        const dz=z-wl-.033+.061*H(sd,52),cost=rise*rise+along*along+3.01*dz*dz;
        if(cost<score){spot=q;score=cost;}
      }
      if(!spot)continue;
      used.push(spot);fern(m,spot,s,sd);
    }
  }
  function shore(m,id,o,F){
    const {floor,wl,inside,seed}=F;
    if(wl==null||o.snowy)return;
    if(id==='sea'||id==='beach')dunes(m,id,F);
    const lake=id==='lake',wet=lake||id==='desert'||id==='jungle';
    const sedges=[],fronds=[];
    if(lake)hatcheryMarsh(m,o,F);
    const cx=lake?22:id==='desert'?15:24,cy=lake?22:id==='desert'?18:24;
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
      // 观察口沿站脚到鱼巢的线段，而不只绕着水中落点画圆。窄口两侧仍有成簇老香蒲。
      if(lake&&PP.FIELDWORK?.sites('lake')?.some(q=>{
        if(q.wu==null)return false;
        const a=q.x-q.wu,b=q.y-q.wv,X=x-q.wu,Y=y-q.wv;
        const u=max(0,min(1,(a*X+b*Y)/(a*a+b*b)));
        return hypot(X,Y)<1.283||hypot(X-a*u,Y-b*u)<1.143-.354*u;
      }))continue;
      const z=floor(x,y),depth=wl-z;
      if(wet&&depth>-.31&&depth<.66){
        if(i%2===0){
          // 闪开西口的大块叠岩。只在同侧、同高水线附近的泥岸挪根，保留河中观察和游路。
          let base=[x,y,z];
          if(id==='jungle'&&ridges.jungle.some(([u,v,r])=>hypot(u-x,v-y)<r+.511)){
            const side=y<24+4*sin(.25*x)?-1:1;
            for(let j=1;j<=24;j++){
              const X=x+.191*j,Y=24+4*sin(.25*X)+side*1.997,Z=floor(X,Y);
              if(!inside(X,Y,1.34)||F.dist(X,Y)<2.3||Z<wl-.426||Z>wl+.138||
                ridges.jungle.some(([u,v,r])=>hypot(u-X,v-Y)<r+.795))continue;
              base=[X,Y,Z];break;
            }
          }
          const size=1.77+H(sd,3)*1.1;
          if(id==='desert')sedges.push([base[0],base[1],.331+.095*size]);
          reeds(m,base,size,sd,o.season,id,floor);
        }
        else if(id==='desert')fronds.push({p:[x,y,z],s:.68,sd});
        else fern(m,[x,y,z],.68,sd);
      }else if(id==='sea'||id==='beach'){
        tideDrift(m,x,y,z,sd,F);
      }else if(!wet&&depth>-.61&&depth<.02){
        shell(m,[x,y,z],.31,sd);
        const P=[x+.42,y,floor(x+.42,y)+.037];
        starfish(m,P,.344,sd);
      }
    }
    if(fronds.length)oasisShade(m,F,sedges,fronds);
  }
  // 湿岩外轮廓由几组大折面传给各层。节理随层面起伏，潮带、苔衣和裂纹共用断面坐标。
  const wetSlate=['#233c48','#335356','#496968','#57816d','#92a84b'];
  const limestone=['#35495b','#53757a','#819495','#b3ad90','#e0c796'];
  // 大礁的下段原本从砂里直拔到潮线。先看实际海床，露出水底的部分才凿出流槽。
  // 两端仍用原来的环，槽脊和凹缝共边。水线密集的切口向两侧错开，背流面渐浅。
  function scour(surface,cuts,sd,r,h,wl,floor,reef){
    const n=surface[0].length;
    if(r<.59||h<1.643)return;
    for(let j=1;j<=2;j++){
      const A=surface[j-1],B=surface[j],foot=B.map(b=>floor(...b.p));
      const head=max(...B.map((b,i)=>min(b.p[2],wl+.451)-max(A[i].p[2],foot[i])));
      if(head<.287)continue;
      const deep=head>1.229&&r>.967;
      // 剖面从宽的潮槽、较硬的石灰缘再收回到软岩。距底很近的端面不多切一层。
      const profile=deep?[[.144,.287,.942,.33],[.324,-.453,.74,-.214],[.549,-.996,.629,-.327],
        [.624,-.319,1.177,-.71],[.728,.386,1.386,.277],[.898,.147,1.02,.47]]:
        [[.26,-.727,.682,-.451],[.512,-.498,.822,-.526],[.714,.181,1.194,.47]];
      const bed=[];
      for(let i=0;i<n;i++){
        const a=A[i],b=B[i],dir=Math.atan2(a.n[1]+b.n[1],a.n[0]+b.n[0]);
        const depth=b.p[2]-a.p[2],phase=dir*3+sd+1.623*j;
        const spread=.479+.394*sin(phase)+.382*H(sd,i);
        const scale=min(.223,.134*r,.113*head)*spread;
        const wave=.119*sin(phase+1.34)+.079*cos(dir*2+sd)+.148*(H(sd+j,i)-.5);
        const start=j===1?.887*clamp((foot[i]-.32-a.p[2])/max(.01,depth)):0;
        const patina=.258+.151*sin(phase+sin(dir*5))+H(sd*7+j,i)*.207;
        const lime=reef?mix('#9bbb9e','#ccc09e',H(sd+71,i)):mix('#baa688','#decb9f',H(sd,i+9));
        bed.push(profile.map(([s,dr,light,slope],k)=>{
          const t=lerp(start,1,s+max(-.25,min(.25,wave))*4*s*(1-s));
          const worn=clamp((head*.726+.243)*(.126+.922*spread))*(.436+.616*H(sd+k,i));
          const z=mid(a.p,b.p,t);
          const rough=dr<0?clamp((wl-z[2]+.914)*.849):1;
          const shift=scale*(dr*(.55+.579*worn)+.531*(H(i,k+sd)-.5))*rough;
          const angle=dir+.264*(H(i+k,sd)-.5),N=norm(cos(angle),sin(angle),slope*spread*.881);
          const base=mix(a.c,b.c,t);
          const warm=H(i,j+k+sd)>.691?'#92665c':'#669587';
          const pale=light>1.14?mix(base,lime,patina*worn*.686):mix(base,reef?warm:'#7a8067',patina*.417);
          return {p:xyz(z,dir,shift),n:N,c:tone(pale,1+(light-1)*worn*.72)};
        }));
      }
      cuts[j]=bed;
    }
  }
  // 只在静态造礁时反投影。按实面求壳根位置与朝向，不让外挑的岩槽穿过壳顶，
  // 也不把相邻两列间的平直插值当作真正表面。侧向距离与高度恰好是二维重心坐标的两个轴。
  function reefSkin(m,first){
    const p=m.p,end=p.length;
    return (q,a)=>{
      const x=q[0],y=q[1],z=q[2],c=cos(a),s=sin(a);
      let pos=-.389,N;
      for(let i=first;i<end;i+=9){
        const h=p[i+2]-z,h1=p[i+5]-z,h2=p[i+8]-z;
        if(h<0&&h1<0&&h2<0||h>0&&h1>0&&h2>0)continue;
        const dx=p[i]-x,dy=p[i+1]-y,bx=p[i+3]-p[i],by=p[i+4]-p[i+1],bz=h1-h;
        const cx=p[i+6]-p[i],cy=p[i+7]-p[i+1],cz=h2-h;
        const u=s*dx-c*dy,b=c*by-s*bx,t=c*cy-s*cx,det=b*cz-t*bz;
        if(abs(det)<1e-9)continue;
        const v=(u*cz+t*h)/det,w=(-b*h-u*bz)/det;
        if(v<0||w<0||v+w>1)continue;
        const d=(dx+v*bx+w*cx)*c+(dy+v*by+w*cy)*s;
        if(d<pos||d>.38)continue;
        const sign=det>=0?1:-1;
        N=norm(sign*(by*cz-bz*cy),sign*(bz*cx-bx*cz),sign*K*(bx*cy-by*cx));
        pos=d;
      }
      if(!N||N[0]*c+N[1]*s<.37)return;
      return {p:xyz(q,a,pos),n:N};
    };
  }
  // 向流面上的海扇从扁根伸出。主枝迎光上扬，侧枝在根以上逐级分叉，
  // 每一条新枝都从母枝的真实节间起笔，钙质骨骼不随水草摇摆。
  function seaPlume(m,p,a,s,sd){
    const old=m.sway;
    m.sway=.001;
    const warm=H(sd,13)>.41,col=warm?'#c6804f':'#c96a65';
    const pale=warm?'#ffd489':'#efbea0',base=tone(col,.636);
    const root=xyz(p,a,-s*.139),heel=xyz(p,a,s*.414,s*.298);
    const bend=.694+.336*H(sd,41),knot=xyz(heel,a,s*.189,s*.96,s*(.63-bend));
    const bud=xyz(knot,a,s*.146,s*1.02,s*(.81-bend));
    // 在拐弯前后各取一节，幼枝先保留钙质芯，再在短短的一段内收圆，不长成硬刺。
    const knee=mid(root,heel,.677),neck=mid(heel,knot,.197),head=mid(knot,bud,.918);
    const bright=mix(col,pale,.534);
    tube(m,[[...root,s*.104,base],[...knee,s*.082],[...neck,s*.051],[...knot,s*.034],
      [...head,s*.019,bright],[...bud,0,pale]],col,M.flat,4,0,'bud');
    for(let i=0;i<4;i++){
      const sg=i%2?1:-1,t=.067+.203*i+.112*(H(sd+12,i)-.5),reach=1.13-t*.561;
      const joint=mid(neck,knot,t);
      const elbow=xyz(joint,a,s*(.122+H(sd,7+i)*.178),s*(.237+.716*t+.26*H(sd,11+i)),sg*s*reach*(.377+.36*H(sd,i)));
      const tip=xyz(elbow,a,.126*s,s*(.546+.66*H(i,sd)),sg*s*reach*(.153+.274*H(sd+9,i)));
      const fork=xyz(mid(elbow,tip,.542),a,-.069*s,0,s*sg*(H(sd+i,78)-.474)*.342);
      const lo=mid(joint,elbow,.716),hi=mid(elbow,fork,.319);
      const crown=tone(bright,.926+.145*H(i,sd+17));
      tube(m,[[...joint,s*.036],[...lo,s*.031],[...hi,s*.028],[...fork,s*.024],
        [...mid(fork,tip,.901),s*.015,crown],[...tip,0,pale]],col,M.flat,3,0,'bud');
      const sprout=(start,end,width)=>{
        tube(m,[[...start,width*s],[...mid(start,end,.919),s*.014,crown],[...end,0,pale]],col,M.flat,3,0,'bud');
      };
      const twig=xyz(elbow,a,.044*s,s*(.347+.387*H(i+1,sd)),sg*s*reach*.317);
      sprout(mid(lo,hi,.481),twig,.022);
      if(i%2) sprout(fork,xyz(tip,a,s*.079,s*(H(i,sd+88)-.556)*.473,sg*s*.268),.019);
    }
    m.sway=old;
  }
  // 靠近水面的硬岩由卷叶珊瑚占住浅槽。活体的根跟着岩面走，伸出的软缘不改变游道。
  function tideColonies(m,p,bands,wl,sd,skin,floor,reef){
    const n=bands[0].length;
    for(let i=0;i<n;i++){
      const key=sd*97+i;
      const fan=reef&&(sd+i)%5===3&&(n>14?i<n-2:i>=n*.5);
      if(!fan&&(H(key,24)<(reef?.629:.814)||i>0&&H(key-1,24)>.636))continue;
      const A=bands[1][i],B=bands[10][i];
      const low=max(A[2]-.238,floor(...A)+.39),high=min(wl-.639,B[2]);
      if(high-low<.513)continue;
      const aim=lerp(low,high,.152+(fan?.596:.738)*H(key,45));
      let j=1;
      while(j<10&&bands[j][i][2]<aim)j++;
      const lo=bands[j-1][i],hi=bands[j][i],a=Math.atan2(lo[1]-p[1],lo[0]-p[0]);
      const q=mid(lo,hi,clamp((aim-lo[2])/max(.012,hi[2]-lo[2])));
      let hit=skin(q,a);
      // 倒悬的部位不硬贴。往下半掌寻找朝外、有光的节间。
      if(!hit||hit.n[2]<-.412)hit=skin(add(q,0,0,-.394),a);
      if(!hit||hit.n[2]<-.451||floor(...hit.p)>hit.p[2]-.278)continue;
      const dir=Math.atan2(hit.n[1],hit.n[0]);
      const r=.18+.171*H(key,6);
      if(fan){
        seaPlume(m,hit.p,dir,min(.427,(wl-hit.p[2]-.173)*.372,r*1.379),key);
        // 留在扇根迎流一侧的小壳逐个贴住岩面，不能跟着海扇悬在水里。
        const flank=H(key,91)<.5?-1:1;
        for(let k=0;k<2;k++){
          const pt=skin(xyz(hit.p,dir,0,-.12-.13*k,flank*(.139-.072*k)),dir);
          if(pt&&abs(pt.n[2])<.724&&floor(...pt.p)<pt.p[2]-.193)barnacle(m,{...pt,deep:true},.073-.026*k,key+k);
        }
      }else reefShelf(m,hit.p,dir,r,key);
    }
  }
  // 退潮露出的中空藤壶。壳顶沿岩面法线长出，底环略压进石灰层。
  function barnacle(m,hit,r,sd){
    const {p,n:N,deep}=hit,n=deep?(r>.053?7:6):r>.109?7:r>.079?6:r>.057?5:4;
    const a=Math.atan2(N[1],N[0]),s=hypot(N[0],N[1]),tilt=.284*H(sd,63);
    const phase=TAU*H(sd,17);
    const at=(i,t)=>{
      const b=i*TAU/n+phase,f=(1-.518*t)*r*(1+.077*cos(5*b+sd));
      const k=r*((deep?1.187:1.262)*t-.329+.074*t*sin(3*b+sd)),h=f*cos(b)+t*r*tilt;
      return xyz(p,a,s*k-h*N[2],K*(N[2]*k+h*s),f*sin(b));
    };
    const cavity=deep?.389:.58;
    const top=xyz(p,a,r*s*cavity,r*K*(N[2]*cavity+.115));
    const lip=tone(deep?'#d7c8a7':'#fbebc3',.829+.219*H(sd,64));
    const flank=deep?(H(sd,16)>.61?'#8b7b71':'#839685'):H(sd,16)>.61?'#b49c85':'#c3b484';
    // 水下近看时，放射状壳板围成不规则的小开口。背光的口沿有暗面，不能像截断的方管。
    const inside=v=>mid(v,top,.379);
    for(let i=0;i<n;i++){
      const A=at(i,0),B=at(i+1,0),C=at(i+1,1),D=at(i,1);
      // 壳板根部浸暗，尖缘迎光。单片壳内使用同一色坡，避免将连接三角形显成拼块。
      const f=tone(flank,i%2?.736:.887),g=tone(lip,i%2?.871:1);
      const u=(A[2]-C[2])/K,v=(A[2]-B[2])/K;
      const normal=norm((B[1]-A[1])*u-(C[1]-A[1])*v,(C[0]-A[0])*v-(B[0]-A[0])*u,
        (C[0]-A[0])*(B[1]-A[1])-(B[0]-A[0])*(C[1]-A[1]));
      const nrm=normal[0]*N[0]+normal[1]*N[1]+normal[2]*N[2]>0?normal:normal.map(x=>-x);
      m.triN(A,B,C,nrm,nrm,nrm,f,f,g,M.flat);
      m.triN(A,C,D,nrm,nrm,nrm,f,g,g,M.flat);
      if(deep){
        const E=inside(C),F=inside(D);
        m.quad(C,D,F,E,i%2?lip:tone(lip,.736),M.flat);
        m.tri(E,F,top,i%2?'#584c47':'#392d32',M.flat);
      }else m.tri(C,D,top,i%2?'#655247':'#362f34',M.flat);
    }
  }
  function intertidal(m,p,bands,wl,sd,n,h,skin){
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
        const count=steep&&H(key,11)>.683?4:H(key,46)<.313?2:3;
        for(let l=0;l<count;l++){
          const u=l===0?0:2.399*l+H(key,l)*.44;
          const r=l===0?size:size*(.376+.389*H(key+73,l));
          const shift=l===0?0:(size+r)*.93;
          const base=mid(L,R,.081);
          const hit=skin(xyz(base,a,0,K*shift*sin(u),shift*cos(u)),a);
          if(hit)barnacle(m,hit,r,key+l);
        }
      }else{
        const hit=skin(mid(L,R,.113),a);
        if(!hit)continue;
        const origin=hit.p;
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
    const corners=[A,B,C,D],lip=[],bowl=[];
    const average=(P,Q,t)=>({p:mid(P.p,Q.p,t),n:norm(...mid(P.n,Q.n,t)),c:mix(P.c,Q.c,t)});
    const tile=(u,v)=>average(average(A,B,u),average(D,C,u),v);
    const u=.365+.298*H(seed,25),v=.329+.331*H(seed,11),cap=tile(u,v);
    const dist=(a,b)=>hypot(a.p[0]-b.p[0],a.p[1]-b.p[1],(a.p[2]-b.p[2])/K);
    const w=min(.831*min(u,1-u),.197+.127*H(seed,2)),h=.16+.09*H(seed,7),s=min(dist(A,B)+dist(C,D),dist(A,D)+dist(B,C));
    const depth=min(.129,.226*s)*(.671+.437*H(seed,32)),tint=mix(cap.c,wet?'#1e4754':'#715744',.39);
    const base={p:xyz(cap.p,az,-depth,.141*depth),n:cap.n,c:tone(tint,.517)};
    for(let j=0;j<8;j++){
      const angle=(j-3)*Math.PI/4,scale=.857+.236*H(seed,j+17);
      const a=cos(angle)*scale,b=sin(angle)*scale;
      const outer=tile(u+w*a,v+h*b),inside=tile(u+.74*w*a,v+.65*h*b);
      const tangent=az+Math.PI/2,n=cap.n;
      const facing=f=>norm(n[0]-f*a*cos(tangent),n[1]-f*a*sin(tangent),n[2]-f*b);
      lip.push({p:xyz(outer.p,az,depth*.068),c:tone(outer.c,1.074+.033*b),n:facing(.277)});
      bowl.push({p:xyz(inside.p,az,-depth*(.51+.277*H(seed,j))),c:tone(tint,.772-.112*b),n:facing(.836)});
    }
    // 外沿四边没有弯度，直接把孔口八瓣接到真角点，删去与相邻岩面不共享的中点。
    for(let j=0;j<8;j+=2){
      const a=corners[j/2],b=corners[(j/2+1)%4],c=lip[j+1];
      tri(m,a,b,c,M.rock);tri(m,a,c,lip[j],M.rock);tri(m,b,lip[(j+2)%8],c,M.rock);
    }
    strip(m,lip,bowl,M.rock);
    for(let j=0;j<8;j++)tri(m,bowl[j],bowl[(j+1)%8],base,M.rock);
  }
  function outcrop(m,p,r,h,sd,colors,tilt=0,aspect=.78,beaten=false,wl=.4,floor){
    const start=m.p.length;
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
        let c=hue;
        if(wet<1){
          const dye=.5+.331*cos(phase*3+sd+j*.241)+.133*H(sd+j,i);
          const wash=colors===limestone?mix('#3d6476','#73a396',dye):mix('#465d59','#b1a275',dye);
          c=mix(wash,hue,.416+.584*wet);
        }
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
      if(r<(beaten&&p[2]+h<wl+.36?.513:.798)||h<2.013)continue;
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
    if(beaten)scour(surface,cuts,sd,r,h,wl,floor,colors===limestone);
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
    if(h>=1.8&&r>.341)solidRock(m,[start,m.p.length],[bands[0]]);
    if(beaten){
      const skin=reefSkin(m,start);
      tideColonies(m,p,bands,wl,sd,skin,floor,colors===limestone);
      intertidal(m,p,bands,wl,sd,n,h,skin);
    }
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
  // 雨林里同一个根颈上曾经同时挤着一朵高花和一整丛蕨。花有足够生长空间
  // 时，把蕨的面数还给它自己从叶鞘伸出的叶柄。若花迁到另一处，原位仍留蕨。
  function plumeHeight(sd){return .823+.424*H(sd,74);}
  function parakeetFans(m,p,s,sd,bed,high=false){
    const start=m.w.length,ax=H(sd,93)*TAU;
    const joint=xyz(p,sd,.141*s,s*plumeHeight(sd));
    for(let j=0;j<6;j++){
      const r=j/5,old=j===0&&H(sd,508)>.47;
      const a=ax+j*2.399+.199*sin(sd+j*1.419)-.329*r*r;
      const length=s*(high?.777:1)*(.528+.185*H(j,sd+412)-.195*r);
      const base=mid(p,joint,.241+.374*r),heel=xyz(base,a,.117*s,s*(.165+.096*r));
      heel[2]=max(heel[2],bed(heel[0],heel[1])+.051*s);
      const shade=old?'#5b5833':mix('#204f43',high?'#42705a':'#407047',r);
      const light=old?'#92854b':mix('#589356',high?'#829e69':'#91a854',.148+.447*r+.126*H(sd,j));
      const arch=s*(.288-.101*r+.055*sin(sd+j)),rise=s*((old?-.255:-.118)+r*r*.44);
      // 接到叶心共点。两根细柄直接拼筒时，转折处会露出截面的三角孔。
      tube(m,[[...base,.021*s],[...heel,0]],shade,M.leaf,3,0,'bud');
      floodLeaf(m,heel,a,length,rise,length*(.306+.053*H(sd+23,j)),arch,sd*5+j,shade,light,bed);
    }
    flex(m,start,p,.956*s,.347);
  }
  // 蝎尾蕉的苞片从抱轴的窄基部展开成小舟。两边向里卷，露出一朵从腹部
  // 生出的浅黄色小花，末端是青萼。苞和花共用底点，风里不会各自摆开。
  function riverSpathe(m,p,a,s,sd,ink){
    const warm=mix(ink,'#b4472b',.297),age=H(sd,298),hue=mix(warm,'#ea7133',.102+.232*age);
    const scale=s*(.873+.147*H(sd,138)),lift=.923+.226*H(sd,87),lean=.124*sin(sd*2.04);
    const patch=(t,height,side,w,bright,lip=0)=>{
      const d=.306*t*scale,z=height*lift+lean*side*.097;
      const sprawl=.077*side*w+.117*lean*t*t;
      const slope=.18+.796*t+lip*.241,roll=side*(1.102-lip*.842);
      return {p:xyz(p,a,d,z*scale,scale*sprawl),
        n:norm(-slope*cos(a)-roll*sin(a),-slope*sin(a)+roll*cos(a),side?.657:.981),
        c:tone(mix(hue,'#f5bb62',clamp(.016+.413*t*t+.351*lip)),bright)};
    };
    const A=patch(0,0,0,0,.62),B=patch(.264,-.032,0,0,.709),C=patch(.668,.047,0,0,.867);
    const D=patch(1,.372,0,0,1.087);
    for(const sign of [-1,1]){
      const dx=sign*.041*sin(sd+1.267);
      const root=patch(.083+dx,.126,sign,.782,.879),rim=patch(.379+dx,.156,sign,1,1.086);
      const high=patch(.744+dx,.19,sign,.676,1.088),inside=patch(.417+dx,.137,sign,.557,.886,1);
      tri(m,A,B,root,M.flat);tri(m,root,B,rim,M.flat);tri(m,B,C,rim,M.flat);
      tri(m,rim,C,high,M.flat);tri(m,C,D,high,M.flat);
      tri(m,root,rim,inside,M.flat);tri(m,inside,rim,high,M.flat);
    }
    if(H(sd,77)>.276){
      const tip=xyz(B.p,a,.074*scale,scale*(.337+.064*age),.022*scale*cos(sd)),stalk=mid(B.p,tip,.811);
      const throat={p:tip,n:norm(.306*cos(a),.306*sin(a),1),c:'#6d783c'},ring=[];
      for(let i=0;i<3;i++){
        const b=a+i*TAU/3;
        ring.push({p:xyz(stalk,b,.03*scale,.009*scale*cos(b)),n:norm(cos(b),sin(b),.224),c:i===0?'#ffdd83':'#f0b242'});
      }
      for(let j=0;j<3;j++){
        const c=ring[j],d=ring[(j+1)%3];
        tri(m,B,d,c,M.flat);tri(m,c,d,throat,M.flat);
      }
    }
  }
  // 叶鞘两侧与中脉逐点取实际泥坡，向坡上长的叶向光弯，不让整张叶片被岸线切成两半。
  // 外沿与中脊共用风幅，以本片叶的两侧和前后截面计算法线。每片 8 面，沿用湿热阔叶的脉纹。
  function floodLeaf(m,p,a,len,rise,width,arch,sd,base,tip,bed){
    if(!bed)return broadLeaf(m,p,a,len,rise,width,arch,sd,base,tip,'jungle',M.leaf,true);
    const bow=.372*sin(sd*2.317),drift=width*.411*cos(sd*3.17),hand=H(sd,16)>.5?1:-1;
    const points=[0,.238,.713,1].map((t,j)=>{
      const w=width*(j===1?.773:.929),bend=4*t*(1-t);
      const middle=rise*t+arch*bend;
      const side=sg=>{
        const edge=sg*w*(1+.099*sg*sin(sd)),twist=edge*(bow*t-.196*sg);
        const q=xyz(p,a,len*t,middle+twist,drift*t*t+edge);
        if(t>0){
          const z=bed(q[0],q[1]);
          if(Number.isFinite(z))q[2]=max(q[2],z+.047+len*t*.124);
        }
        return {p:q,c:tone(mix(base,tip,.067+.92*t),sg?.938+sg*.046:1.062),uv:[hand*sg,t]};
      };
      const ridge=side(0);
      return j===0||j===3?[ridge,ridge,ridge]:[side(-1),ridge,side(1)];
    });
    // 伸过整格或地面三角形的对角线时，两端都露在外面也可能在中间蹭进石坡。
    // 只在真正跨过的棱上求交。保留根颈不动，向上弯曲的是根以上的叶身。
    let lift=0;
    const check=(a,b,root)=>{
      const line=(x,y)=>{
        if(Math.floor(x)===Math.floor(y))return;
        for(let k=Math.floor(min(x,y))+1;k<max(x,y);k++){
          const t=(k-x)/(y-x);
          if(root&&t<.439)continue;
          const i=lerp(a[0],b[0],t),j=lerp(a[1],b[1],t);
          const z=bed(i,j)-lerp(a[2],b[2],t);
          if(z>-.012)lift=max(lift,(z+.018)/(root?t:1));
        }
      };
      line(a[0],b[0]);line(a[1],b[1]);line(a[0]-a[1],b[0]-b[1]);
    };
    for(let k=0;k<3;k++)for(let j=0;j<3;j++)check(points[j][k].p,points[j+1][k].p,!j);
    for(const k of [0,2]){
      for(const j of [1,2])check(points[j][1].p,points[j][k].p,false);
      check(points[1][1].p,points[2][k].p,false);
    }
    if(lift>0){
      for(const j of [1,2])for(const v of points[j])v.p[2]+=lift;
      points[3][1].p[2]+=lift;
    }
    for(let j=0;j<4;j++){
      const row=points[j],end=j===0||j===3;
      const near=points[j===0?1:j===3?2:j];
      for(let k=end?1:0;k<(end?2:3);k++){
        const low=points[max(0,j-1)][k].p,high=points[min(3,j+1)][k].p;
        const L=near[max(0,k-1)].p,R=near[min(2,k+1)].p;
        const N=norm(...cross([high[0]-low[0],high[1]-low[1],(high[2]-low[2])/K],
          [R[0]-L[0],R[1]-L[1],(R[2]-L[2])/K]));
        row[k].n=N[2]<0?N.map(x=>-x):N;
      }
    }
    const face=(u,v,w)=>{
      tri(m,u,v,w,M.leaf);
      m.crownUV(13,u.uv,v.uv,w.uv);
    };
    for(const sg of [0,2]){
      const [A,B,C,D]=points;
      face(A[1],B[sg],B[1]);
      face(B[sg],C[sg],B[1]);
      face(B[1],C[sg],C[1]);
      face(C[sg],D[1],C[1]);
    }
  }
  // 同一丛出自一个埋进苔石的叶鞘。老叶向水面垂，内圈保留窄而浅的新卷叶。
  function riverFan(m,q,sd,s,cling=false,buds,bed){
    const w=m.sway,begin=m.w.length;
    m.sway=.16;
    const n=cling?6:7,ax=H(sd,21)*TAU,flare=H(sd,716);
    // 近水根茎连成一丛，留一株结花。邻株留在展叶期，避免岸坡每半格长出同样的红穗。
    const bloom=sd%3===1&&!buds?.some(([x,y,z,size])=>abs(z-q[2])<2.339&&
      hypot(x-q[0],y-q[1])<1.077+.555*(s+size));
    if(bloom)buds?.push([...q,s]);
    const heart=xyz(q,ax,s*.044,s*(.293+.12*flare));
    const root=mix('#305940','#526438',H(sd,13));
    if(!bloom)m.stem(q,heart,.049*s,.031*s,root,M.leaf,4);
    for(let i=0;i<n;i++){
      const t=i/(n-1),a=ax+2.399*i+.18*H(sd+37,i),r=s*(.622-.367*t+.152*H(sd+11,i));
      const base=mid(q,heart,.34+.61*t),heel=xyz(base,a,r*.163,r*(.377+.28*t));
      if(bed)heel[2]=max(heel[2],bed(heel[0],heel[1])+.032+s*.057);
      const fall=cling&&i<2,old=i===0&&flare>.521;
      const h=s*((fall?-.584:old?-.153:.038)+.753*t*t+.198*H(sd,i+254));
      const lit=old?'#a89452':mix('#427d52','#96ac58',clamp(.173+.394*t+.307*H(sd,i+68)));
      const shade=old?'#605a30':mix('#264b43','#3f6c45',.18+.562*t);
      tube(m,[[...base,.018*s],[...heel,0]],shade,M.leaf,3,0,'bud');
      floodLeaf(m,heel,a,r,h,s*(.119-.058*t+.041*H(sd+29,i)),s*(.335-.194*t),sd+i*3,shade,lit,bed);
    }
    if(bloom){
      const young=H(sd,73)<.297,count=young?2:cling||flare>.65?3:4;
      const top=xyz(heart,ax,(.076+.17*flare)*s,(1.014+.469*H(sd,277)+.157*(count-2))*s);
      const color=young?'#bc8834':mix('#a3372b','#db8241',flare);
      tube(m,[[...q,.049*s],[...heart,.031*s],[...top,0,'#879447']],root,M.leaf,4,0,'bud');
      for(let j=0;j<count;j++){
        const a=ax+Math.PI*(j%2)+.141*j,at=j/(count-1);
        riverSpathe(m,mid(heart,top,(.986-.497*(1-at))),a,(1-.366*at)*s*(young?.789:1),sd+j,color);
      }
    }
    flex(m,begin,q,s*.89,.16);m.sway=w;
  }
  // 卵石下层沿实际三角面逐点埋进砂里。露到水边的截面先深后浅，只有一小片受荫石肩长苔。
  function riverShingle(m,p,r,h,sd,F,desert=false){
    if(!riverRoom(F,p,r*.934,1.05*h,false))return;
    const n=(desert?7:8)+(sd%3),a=TAU*H(sd,61),axis=.617+.211*H(sd,58);
    const scale=.82+.29*H(sd,91),pale=H(sd,82);
    const rock=desert?mix('#7e5a44','#b28962',.14+.72*pale):mix('#374d55','#756f60',.17+.66*pale);
    const sand=mix(rock,desert?'#e0bc8c':'#99966c',desert?.391:.279);
    const row=[];
    for(let j=0;j<n;j++){
      const b=TAU*(j+.251*H(sd,j+12))/n,d=r*(.814+.246*H(sd,j)),x=d*cos(b),y=d*sin(b)*axis;
      row.push({b,dx:x*cos(a)-y*sin(a),dy:x*sin(a)+y*cos(a),light:.875+.211*H(j+3,sd)});
    }
    const top=add(p,r*.126*cos(a),r*.126*sin(a),h);
    let prev;
    for(let layer=0;layer<4;layer++){
      const radius=[.928,1,.812,.493][layer],rise=[-.12,.36,.683,.916][layer];
      const ring=row.map(({b,dx,dy,light},j)=>{
        const lean=.049*layer*layer/3;
        const pt=add(p,radius*dx+r*lean*cos(a),radius*dy+r*lean*sin(a),h*(rise+.107*cos(b)+.084*H(sd,j+333)));
        if(!layer)pt[2]=min(pt[2],F.floor(pt[0],pt[1])-.092);
        const up=layer*.421;
        const edge=layer<2?rock:sand;
        return {p:pt,n:norm(dx/r,dy/r,up),c:tone(edge,scale*light*(layer===0?.601:layer===1?.819:1))};
      });
      if(prev)strip(m,prev,ring,M.rock);
      prev=ring;
    }
    const crest={p:top,c:tone(sand,scale*1.036),n:norm(.14,-.11,1)};
    const moss=!desert&&H(sd,435)>.571&&top[2]>F.wl+.019&&r>.224;
    for(let j=0;j<n;j++){
      const A=prev[j],B=prev[(j+1)%n];
      tri(m,A,B,crest,M.rock);
      if(!moss||j!==sd%n)continue;
      // 苔皮仅在片石背阴间隙。沿同一三角形铺苔，苔芽也在此处出土。
      const shoot=seepPatch(m,top,A.p,prev[(j+n-1)%n].p,B.p,sd,true);
      const b=a+j*2.4;
      for(let k=0;k<3;k++){
        const len=r*(.163+.137*H(j+sd,k));
        broadLeaf(m,shoot,b+1.63*k,len,(k===1?.717:.402)*len,.332*len,.279*len,
          sd+j+k,'#273e30',k===2?'#658243':'#536938','oval',M.leaf,true);
      }
    }
  }
  // 河流转弯处的根垫与冲积滩。先求每一条实测等水线，再在背水一侧留几粒被细根卡住的河砾。
  // 石头不围成一圈，水草的新叉顺流转，开口留给过河、投竿和观察鱼群。
  function braidBank(m,F){
    const {inside,floor,wl}=F;
    const shore=(u,sign,height)=>{
      const center=24+4*sin(u*.25);
      let a=1.118,b=3.651;
      if(floor(u,center+sign*a)>=height||floor(u,center+sign*b)<=height)return null;
      for(let j=0;j<8;j++){
        const t=.5*(a+b);
        if(floor(u,center+sign*t)>height)b=t;else a=t;
      }
      const v=center+sign*(a+b)*.5;
      return [u,v,floor(u,v)];
    };
    const beds=PP.FIELDWORK?.sites('jungle')||[];
    const quiet=(u,v)=>inside(u,v,1.291)&&F.dist(u,v)>1.882&&
      !beds.some(p=>hypot(u-p.x,v-p.y)<1.691||p.wu!=null&&hypot(u-p.wu,v-p.wv)<1.189)&&
      !F.dens?.some(([a,b])=>hypot(a-u,b-v)<2.93)&&
      !ridges.jungle.some(([a,b,r])=>hypot(a-u,b-v)<r*.914);
    for(let k=0;k<42;k++){
      const sign=k%2?1:-1,sd=4137+k;
      const u=4.62+1.823*Math.floor(k/2)+1.179*H(sd,41),p=shore(u,sign,wl+.046);
      if(!p||!quiet(p[0],p[1])||H(sd,812)<.164)continue;
      const tangent=Math.atan(cos(u*.25)),s=.72+.313*H(sd,67);
      // 顺水变小的叠石，迎水侧少苔、背水侧偏暖。底环逐顶点压在砂里。
      const n=3+(sd%3);
      for(let j=0;j<n;j++){
        const along=(j-1)*(.256+.083*H(sd,j+7))*s,side=sign*(H(sd,j+44)-.473)*.29;
        const x=p[0]+along*cos(tangent)-side*sin(tangent),y=p[1]+along*sin(tangent)+side*cos(tangent);
        const z=floor(x,y),r=(j===1?.268:j===0?.147:.081+.039*H(sd,j))*s;
        if(z<wl-.385||z>wl+.674||!quiet(x,y))continue;
        riverShingle(m,[x,y,z-.045],r,r*(.531+.433*H(sd+141,j)),sd*5+j,F);
      }
      // 主要石肩占去原来的茎位时，沿同高湿线向两侧寻泥缝。旱坡和深槽不补种。
      let at;
      for(const shift of [-.198,.389,-.427,.593,-.688]){
        const foot=shore(u+shift,sign,wl+.189);
        if(!foot||!quiet(foot[0],foot[1]))continue;
        if(F.basin?.shoots.some(v=>abs(foot[2]-v[2])<.581&&hypot(foot[0]-v[0],foot[1]-v[1])<.108+v[3]))continue;
        if(riverRoom(F,foot,.083,.315,true)){at=foot;break;}
      }
      if(!at)continue;
      const w=m.sway,begin=m.w.length;
      // 小块伏在泥里的浅根，露出水的节点才长窄叶。斜坡上叶柄随岸形下探，不会跨过一段水面悬着。
      const wet=tangent-sign*1.399;
      // 陡岸的一整节可能已经潜入水里。母株从岸沿的根颈抽起，下一枝才沿坡面匍匐。
      m.sway=.147;
      const origin=add(at,0,0,-.029);
      if(sd%3===0){
        for(const direction of [-.533,.368])bankLeaf(m,origin,wet+direction,.217*s,.706*s,'#829856',sd*3+11);
      }else{
        for(let j=0;j<3;j++)broadLeaf(m,origin,wet+.873*(j-1),(.156+.118*H(sd,j))*s,(.213+.219*H(sd+77,j))*s,
            (.068+.026*H(k,j))*s,.137*s,sd*22+j,'#31554c',j===1?'#92a45e':'#78935e','oval',M.leaf,true);
      }
      let base=add(at,0,0,-.049);
      for(let j=1;j<=5;j++){
        const next=xyz(at,wet,.138*s*j,0,.106*sin(j*1.06+sd));
        next[2]=floor(next[0],next[1])+.058*sin(j*.724)-.033;
        if(next[2]<wl-.537)break;
        m.sway=0;
        m.stem(base,next,.029*(1.13-.144*j),.027*(1.102-.142*j),j===1?'#715e42':'#645339',M.bark,4);
        base=next;
        if(j>2)continue;
        m.sway=.147;
        const a=wet+.324*sin(sd+j);
        for(let i=0;i<3;i++){
          const length=s*(.181+.159*H(sd+74,i+j));
          const angle=a+(i-1)*1.059;
          const h=.248+(.764-.297*j)*H(sd+481,i+j);
          if((sd+j)%3===1)bankLeaf(m,next,angle,length,h*1.26,'#80904f',sd*6+3*j+i);
          else broadLeaf(m,next,angle,length,h*(i===1?.522:.187),length*.312,length*.486,
             sd+i+j*3,'#294d43',i===2?'#889e5c':'#699452','oval',M.leaf,true);
        }
      }
      flex(m,begin,at,.86,.113);m.sway=w;
    }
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
    const plant=(q,sd,s,cling=false)=>{
      if(cling||riverRoom(F,q,.153*s,.823*s,true))riverFan(m,q,sd,s,cling,cling?null:F.basin?.buds,cling?null:F.floor);
    };
    const bluff=(x,y,r,h,sd,tilt=0)=>{
      const foot=floor(x,y)-.233,stone=outcrop(m,[x,y,foot],r,h,sd,wetSlate,tilt,.936);
      plant(stone.summit,sd,.76,true);
      for(let j=0;j<stone.n;j++){
        const q=stone.bands[6][j];
        if(j%3===0)plant(q,j+sd,.617,true);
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
      if(i%3===1)riverShingle(m,q,s*.613,.548*s,i,F);
      if(i%4!==0){
        // 并生的叶丛从石旁长出，根不夹在石心，开花时苞鞘留在岩面外。
        const u=x+(i%3===1?.422*s:0),v1=v+(i%3===1?.337*s*side:0);
        plant([u,v1,floor(u,v1)-.084],i+173,s);
      }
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
        else grasses(m,F,q,s,seed,'#719e49');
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
      if(distance<.819)grasses(m,F,spot,.593*s,j,'#90af48');
      else if(j%5===0)fern(m,spot,s,sd,true);
      else if(j%3===1)wildflower(m,spot,1.137*s,sd,'jungle');
      else if(j%2)plant(spot,sd,.784*s);
      else fern(m,spot,s*.713,sd);
    }
  }

  // 暖海喀斯特孤峰和浅滩砂岩。盐蚀的迎风面更浅，背风的肩部积土，少量草从裂隙向海伸展。
  function headland(m,p,r,h,sd,wl,tall,main,floor){
    const rock=tall?limestone:['#564f55','#7c776e','#ac9671','#cfb985','#e3d5aa'];
    const {bands,n,summit}=outcrop(m,p,r,h,sd,rock,.255*cos(sd),main?.956:.77,true,wl,floor);
    for(let i=0;i<n;i++){
      const a=i*TAU/n,sd2=sd*11+i,b=bands[11][i],q=mid(b,summit,.07+.73*H(i,sd));
      if(q[2]<wl+.26){
        // 没入水中的峰顶不长陆草，带叶从实际峰顶三角面生根，不穿出水面。
        if(q[2]<wl-.821&&i%5===1)ribbonGrass(m,q,min(wl-q[2]-.278,.91+.94*H(i,sd)),sd2,true);
      }else if(H(i,sd+210)<(tall?.73:.43)){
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
  // 一块草坡先有背光面，亮叶只从迎风的一面冒出。每地沿不同地貌铺开，
  // 收到动物脚边时逐渐降矮；道路和活动地点不栽硬物。色斑依照承载它的
  // 地面三角形逐片裁开。下坡处看不到一半悬空、一半埋进坡面的方块。
  const washes={
    forest:['#34564d','#8d9f60',[
      [[18.91,43.57],[21.34,42.01],[22.07,40.39],[21.82,38.79],[19.87,37.84]],
      [[24.32,39.83],[25.73,38.17],[24.67,36.87],[24.52,35.32],[25.84,33.17]],
      [[29.98,41.81],[28.96,39.13],[29.64,38.09],[30.88,36.16],[32.92,33.41],[33.74,30.93]],
      [[25.35,29.51],[26.88,28.79],[29.52,28.97],[31.88,27.46],[34.21,25.88]],
      [[12.47,38.92],[13.19,36.14],[14.88,34.53],[14.6,32.74]]
    ]],
    jungle:['#24615c','#95ac72',[
      [[10.51,34.78],[13.72,33.29],[17.06,33.19],[17.79,30.31],[16.84,27.21]],
      [[18.4,38.68],[20.36,37.16],[22.34,37.5],[23.98,37.79],[26.72,38.97]],
      [[19.71,41.69],[21.09,43.97],[23.02,44.98]],
      [[29.36,44.76],[29.76,43.15],[32.58,42.33],[35.92,41.94]],
      [[23.68,30.55],[24.52,32.72],[26.81,33.26],[27.59,31.57]]
    ]],
    savanna:['#8e6440','#d2b373',[
      [[13.88,32.09],[15.64,34.37],[17.08,36.5],[19.21,37.27],[21.46,37.12]],
      [[17.57,40.19],[20.66,41.39],[21.67,42.62],[20.94,44.82]],
      [[22.22,26.73],[24.68,27.96],[26.74,28.14],[29.61,29.47]],
      [[28.38,42.86],[31.61,41.72],[34.32,40.57],[35.58,37.98],[38.08,34.09]],
      [[24.18,38.94],[25.71,37.47],[26.76,35.42],[26.91,32.29]]
    ]],
    desert:['#925c3f','#eacda7',[
      [[14.86,33.26],[17.86,33.87],[19.72,35.48],[20.66,38.71],[19.87,40.93]],
      [[23.12,44.03],[24.26,40.33],[25.64,38.13],[28.84,36.76],[31.19,38.24]],
      [[30.49,30.71],[33.71,31.34],[35.86,31.57],[38.84,29.1]],
      [[18.64,25.39],[20.53,26.21],[22.39,28.33],[24.91,29.36],[26.67,26.41]],
      [[28.18,45.61],[29.86,43.42],[31.74,42.79],[34.19,42.23]]
    ]],
    lake:['#355553','#93ae75',[
      [[12.76,32.86],[16.36,31.66],[17.21,33.96],[17.63,36.22],[19.72,38.84]],
      [[24.41,29.61],[25.78,32.93],[25.56,35.71],[23.24,38.38],[21.51,40.33]],
      [[29.52,41.28],[32.71,40.09],[34.94,38.72],[36.47,36.38],[37.54,32.22]]
    ]],
    mountain:['#475d58','#a6b280',[
      [[14.13,35.72],[15.23,37.91],[17.15,39.81],[19.86,41.16],[23.17,41.43]],
      [[20.46,37.21],[22.14,35.24],[21.95,32.78],[23.27,30.73],[26.17,30.13]],
      [[29.73,38.27],[27.77,37.76],[26.94,35.48],[28.26,33.59],[30.84,32.14]],
      [[11.02,30.56],[14.27,30.06],[15.87,28.69],[16.14,25.14]]
    ]],
    academy:['#526974','#a7b982',[
      [[12.55,34.47],[15.86,35.07],[17.37,37.51],[19.6,39.19],[20.34,41.78]],
      [[28.84,42.49],[30.89,40.59],[30.08,37.33],[33.19,36.14],[36.29,36.61]],
      [[21.54,29.73],[17.81,29.87],[15.44,28.87],[13.09,26.03]],
      [[27.44,29.38],[30.31,28.97],[33.55,26.72],[35.28,23.69]]
    ]],
    snow:['#79929e','#dfe7e7',[
      [[12,33],[15,37],[14.6,40],[19.4,42],[21.6,44]],
      [[19,32],[22,31.3],[24,32.5],[25,34],[26.7,38.7]],
      [[32,27],[33.5,31],[33,33.6],[32,36],[32.6,39.9]],
      [[21,37],[24,39],[27,42],[28,43.5]]
    ]],
    antarctic:['#728ea1','#dae6ea',[
      [[9,33.4],[11,36.1],[15.5,37.1],[18,38.5],[21,41]],
      [[22,29.1],[24.1,31],[25.8,33.5],[25.5,36.1],[24.6,39.3]],
      [[29.6,42.1],[31.7,39.6],[34.2,37.3],[34.1,36],[37.6,31.6]],
      [[12.7,20.6],[17.1,26.2],[20.1,27.8],[22.7,27.2]]
    ]],
    sea:['#977e6a','#daccab',[
      [[17.88,34.66],[20.14,35.28],[21.46,37.8],[20.76,39.17]],
      [[24.98,42.25],[26.83,40.37],[28.67,39.81],[30.4,37.11]]
    ]],
    beach:['#a88d6f','#e1cfa9',[
      [[17.41,40.11],[17.84,42.55],[20.44,43.38],[22.47,45.55]],
      [[26.58,43.3],[29.67,41.04],[29.22,39.58],[31.14,37.43]]
    ]]
  };
  function edgeTuft(m,F,root,a,sd,size,low,midTone,top,bent=false){
    undergrass(m,F,root,size,a,sd,low,midTone,top,bent?1:0);
  }
  function shamrock(m,root,a,s,sd,c,bud,shape){
    const p=xyz(root,a,.062*s,.244*s),start=m.w.length;
    beam(m,root,p,.014*s,c,M.leaf,.009*s,3);
    const leaves=shape==='lily'?5:3;
    for(let k=0;k<leaves;k++){
      const b=a+TAU*k/leaves,w=s*(.124+.053*H(k,sd));
      const t=tone(c,.869+.257*H(k,sd));
      const tip=shape==='lily'?.84:1;
      const pt=(u,v,r)=>xyz(p,b,w*u,w*r,w*v);
      for(const sg of [-1,1]){
        const edge=pt(.734,.517*sg,.294),q=pt(1.184,.267*sg,.854+H(k,sd)*.271);
        const heart=pt(.614,0,.387),cut=pt(1.073*tip,0,.472);
        m.tri(p,edge,heart,t,M.leaf);m.tri(heart,edge,q,tone(t,1.176),M.leaf);
        m.tri(heart,q,cut,tone(t,.941),M.leaf);
      }
    }
    if(bud){
      const end=xyz(p,a,.094*s,.33*s);
      beam(m,p,end,.009*s,c,M.leaf,.006*s,3);
      const r=s*(.076+.026*H(sd,44));
      for(let j=0;j<6;j++){
        const b=j*TAU/6+sd;
        m.quad(end,xyz(end,b,r*.61,.138*r,-r*.314),xyz(end,b,r,.338*r),xyz(end,b,r*.591,.138*r,r*.314),
          j%3?bud:tone(bud,.841),M.leaf);
      }
      m.ball(...add(end,0,0,.223*r),r*.267,r*.628,'#c19348',M.flat,3,5);
    }
    flex(m,start,root,.521*s,.173);
  }
  // 每一笔中段加深，外缘随坡面的原色消失。相邻笔触错开抬高量，避免在斜视时闪动。
  function touch(mark,F,x,y,a,l,w,c,t,d){
    // 一块厚度恒定的地色在低角度日照下会留下六边形的细暗线。
    // 保留中心的轻微隆起，让边缘顺着三角面逐渐贴回原地。
    const q=(u,v,s)=>[x+l*u*cos(a)-w*v*sin(a),y+l*u*sin(a)+w*v*cos(a),s,d];
    const pigment=mix(turf(F,x,y),c,t);
    const stroke=(u,v)=>{
      const [a,b]=q(u,v);
      return [a,b,turf(F,a,b),.0042];
    };
    const h=q(-.086,.116,pigment),points=[stroke(-1,-.073),stroke(-.412,-.886),stroke(.35,-.639),
      stroke(1,.163),stroke(.252,.841),stroke(-.472,.794)];
    for(let i=0;i<6;i++)mark([h,points[i],points[(i+1)%6]],d,true);
  }
  // 凸缘的两头和两翼都埋入地面，亮面迎光，背风的半坡留浅青。
  // 每条脊按实地坡向弯曲，不在同一片平面上叠一圈有厚度的色纸。
  function windLip(m,F,root,a,len,wide,sd,ice){
    const firstRipple=m.p.length;
    const snow=ice?M.snow:M.soil,angle=a+.213*sin(sd*1.787);
    const c=cos(angle),s=sin(angle),shift=sin(sd+1.71)*.273;
    const base=ice?'#f2f7fc':'#e4c096',shade=ice?'#a4bed8':'#b28154';
    const span=len*(.503+.224*H(sd,113)),radius=wide*(.712+.546*H(sd,121));
    const h=(.087+.061*H(sd,101))*radius;
    let prev;
    for(let j=0;j<=7;j++){
      const k=j/7,t=2*k-1,v=1-t*t;
      const x=t*span,y=radius*(shift*t*t+.114*sin(4.54*k+sd));
      const breadth=radius*(.28+v*.72)*(.795+.312*H(sd,j+73));
      const row=[];
      for(const [side,level,slope] of [[-1,-.23,0],[-.468,.316,-.034],[.114,1,-.031],[.327,.526,.157],[.718,-.353,0]]){
        const yy=y+side*breadth;
        const u=root[0]+x*c-yy*s,w=root[1]+x*s+yy*c;
        const z=F.floor(u,w)+(level<0?-.033:level*v*h-.027*(1-v)**3);
        const i=Math.floor(u),l=Math.floor(w),b=u-i,d=w-l;
        const N=interpolate(F.swatch(i,l).normal,F.swatch(i+1,l+1).normal,F.swatch(b>d?i+1:i,b>d?l:l+1).normal,b,d);
        const n=norm(N[0]-s*slope*v,N[1]+c*slope*v,N[2]);
        const ink=side<.324?base:shade;
        row.push({p:[u,w,z],n,c:mix(turf(F,u,w),ink,v*clamp(level+.157)*(ice?.42:.26))});
      }
      if(prev)for(let i=1;i<row.length;i++){
        tri(m,prev[i-1],row[i-1],row[i],snow);
        tri(m,prev[i-1],row[i],prev[i],snow);
      }
      prev=row;
    }
    if(ice)F.pathLayer?.('snow',firstRipple,m.p.length);
  }
  function landscapeBrush(m,id,o,F){
    const data=washes[id];if(!data)return;
    const [dark,light,paths]=data,mark=imprint(m,F,o,id);
    const salt=id==='sea'||id==='beach',ice=o.snowy||id==='snow'||id==='antarctic';
    const dune=id==='desert',savanna=id==='savanna';
    const field=id==='mountain',jungle=id==='jungle';
    const sites=PP.FIELDWORK?.sites?.(id)||[];
    const usable=(x,y)=>{
      if(!F.inside(x,y,1.246)||F.dist(x,y)<.956||roomGap(id,F,x,y)<1.237)return false;
      if(F.workGap?.(x,y)<.93||id==='forest'&&abs(x-20.364)<2.119&&abs(y-34.515)<2.913)return false;
      if(hypot(x-24,y-45.73)<3.026)return false;
      if(id==='academy'&&hypot(x-24,y-34.67)<4.312)return false;
      if(F.lamps.some(([u,v])=>hypot(x-u,y-v)<1.117)||F.dens.some(([u,v])=>hypot(x-u,y-v)<1.412))return false;
      if(atCraft(sites,x,y,.913))return false;
      return !(F.wl!=null&&F.floor(x,y)<F.wl+.241);
    };
    const base=ice?'#738da8':o.season==='autumn'&&!jungle&&!salt&&!dune?mix(dark,'#775635',.31):dark;
    const bright=ice?'#dbe7e9':o.season==='autumn'&&!jungle&&!salt&&!dune?mix(light,'#cf954b',.38):light;
    const green=mix(base,bright,field?.548:.486);
    // 工作点附近是常有人踩踏的小块地面。只铺贴地和伏生的形体，不在手与器具之间再长出一片高草。
    for(const q of sites){
      const angle=Math.atan2(q.y-q.v,q.x-q.u),key=227*F.seed+51*q.i;
      const shade=ice?'#7a97aa':jungle?'#47533e':dune?'#b28158':'#746148';
      for(let j=0;j<14;j++){
        const k=key+j,a=angle+(.376+H(k,12)*1.52)*(j%2?-1:1);
        const reach=.73+H(k,14)*1.156;
        const x=q.u+reach*cos(a),y=q.v+reach*sin(a),z=F.floor(x,y);
        if(z<(F.wl??-99)+.148||!F.inside(x,y,.827)||F.dist(x,y)<.917)continue;
        const size=.349+.748*H(k,43);
        const wash=j%4===1?bright:shade;
        if(ice||dune){
          if(j%3===1)windLip(m,F,[x,y,z],ice?.245:-.31,.752*size,.29*size,k,ice);
        }else if(!salt)touch(mark,F,x,y,a+.417,.533*size,.267*size,wash,.327,.026+.006*H(k,7));
        else if(j%3!==1){
          // 湿沙不堆起宽厚的草甸笔触。让两三行细小的回水痕附着在沙坡本身。
          const r=.194+.084*size;
          for(let n=0;n<2;n++){
            const q=t=>{
              const dx=t*r,dy=.116*r*t*t+n*.046;
              const u=x+dx*cos(a)-dy*sin(a),v=y+dx*sin(a)+dy*cos(a);
              return [u,v,F.floor(u,v)+.007];
            };
            const A=q(-.824+.187*n),B=q(-.147),C=q(1-.311*n),D=add(B,-.009*sin(a),.009*cos(a),.036);
            m.tri(A,B,D,n?'#c3a77e':'#ba9976',M.soil);
            m.tri(B,C,D,n?'#e7cfac':'#c7b290',M.soil);
          }
        }
        if(ice||salt||dune||j%3===0)continue;
        const seed=[x,y,z-.037];
        if(jungle&&j%2&&reach>1.262){
          const sw=m.sway;
          m.sway=.03;
          for(let k=0;k<4;k++){
            const b=a+k*2.4,d=.166+.171*H(j,k+71);
            blade(m,seed,b,d,.093+.046*k,.309*d,.142,k===2?'#758542':'#456a3c',M.leaf);
          }
          m.sway=sw;
        }else edgeTuft(m,F,seed,a+.587,k,size*.514,base,green,bright,true);
      }
    }
    const flowers=id==='academy'?['#b08593','#9283ae']:
      id==='forest'?['#bc9eac','#b1c6b8']:['#d7d6c3','#d6b684'];
    for(const [j,path] of paths.entries()){
      for(let k=1;k<path.length;k++){
        const A=path[k-1],B=path[k],sweep=Math.atan2(B[1]-A[1],B[0]-A[0]);
        const count=Math.ceil(hypot(B[0]-A[0],B[1]-A[1])*(salt?1.48:ice?1.908:2.29));
        for(let i=0;i<count;i++){
          const sd=F.seed*1601+193*j+31*k+i,t=(i+.81*H(sd,1))/count,w=(H(sd,7)-.53)*1.143;
          const x=lerp(A[0],B[0],t)-w*sin(sweep),y=lerp(A[1],B[1],t)+w*cos(sweep);
          if(!usable(x,y))continue;
          const near=F.open?clamp(.236+.74*F.open(x,y)):1;
          const root=[x,y,F.floor(x,y)-.043],r=.41+.629*H(sd,118);
          const wind=savanna?.527:dune?-.122:ice?.236:field?.42:.637*cos(y*.782);
          const a=wind+(H(sd,3)-.5)*(ice||dune?.41:1.019);
          const len=r*(ice||dune?1.628:salt?1.041:.713),wide=r*(ice?.283:dune?.26:.463);
          if(id==='snow'&&F.lamps.some(([u,v])=>hypot(x-u,y-v)<.729+len))continue;
          if(ice||dune||salt){
            // 风痕顺沙雪堆起，碎砾才有实体。空处由地表自身的纹理和光线填充。
            if(!salt&&H(sd,39)>.352)windLip(m,F,root,a,len,wide,sd,ice);
            if(!ice&&H(sd,83)>.37){
              const [u,v]=xyz(root,a,(H(0,sd+47)-.49)*len,0,(H(sd,41)-.466)*wide);
              const d=(.023+.061*H(sd,61))*r;
              cobble(m,[u,v,F.floor(u,v)],a,d,d*.724,dune?'#b4805f':'#c4ac93',sd,F.floor,M.rock,5);
            }
            continue;
          }
          touch(mark,F,x,y,a,len,wide,base,.396,.014+.004*H(sd,38));
          touch(mark,F,x+.26*wide,y+.81*wide,a+.128,len*.657,wide*.323,bright,.416,.021+.006*H(sd,44));
          const height=r*(.29+.487*near)*(savanna?1.741:1);
          edgeTuft(m,F,root,a,sd,height,base,green,bright,savanna||field);
          for(let h=0;h<2;h++){
            const [u,v]=xyz(root,sd+2.413*h,r*(.28+.403*H(sd,h)));
            if(!usable(u,v))continue;
            const p=[u,v,F.floor(u,v)-.043];
            if(savanna){
              edgeTuft(m,F,p,wind,sd+h,height*.767,base,green,bright,true);
              if(h&&near>.43&&i%3===1)tuft(m,F,p,height*.974,a,sd+33,[base,green,bright],true);
            }else if(jungle){
              for(let k=0;k<5;k++){
                const t=sd+2.4*k,r=height*(.327+.238*H(sd+k,h));
                blade(m,p,t,r,.173+.224*H(sd+h,k),r*.213,r*.681,k%2?'#54744f':'#527f61');
              }
            }else if(h===0&&H(sd,j)>.357||h&&H(sd,k)<.277){
              const flower=H(sd+h,29)<.418?flowers[j%2]:null;
              shamrock(m,p,a+sd,.613+.487*height,sd,green,flower,field?'lily':'heart');
            }else edgeTuft(m,F,p,a,sd+33,height*.536,base,green,bright,true);
          }
        }
      }
    }
  }
  // 从岛心向外量方位角。只在画面需要中景的几段岸坡长出断崖，门口和眺望远山的谷隙留空。
  // 各数组项依次为起止角、峰高及露出岩层的比例。半径随真实岸线起伏，分层山脚埋回同一岛基。
  const capes={
    forest:[[-3.216,-2.393,4.446,.789],[-2.334,-1.719,8.864,.816],[-1.522,-.762,4.371,.464],[-.556,-.113,6.729,.673],[.27,.984,3.553,.44]],
    jungle:[[-2.597,-1.869,7.662,.811],[-1.763,-.68,9.137,.72],[.372,.907,4.133,.328],[2.311,2.642,2.33,.537]],
    savanna:[[-3.227,-2.578,5.887,.624],[-2.372,-1.913,7.581,.911],[-1.508,-1.093,5.576,.876],
      [-.994,-.229,9.186,.887],[-.174,.427,3.375,.442],[.669,1.175,3.537,.487],[2.369,2.876,2.719,.697]],
    desert:[[-3.423,-2.759,6.329,.816],[-2.737,-2.506,3.913,.713],[-2.457,-1.869,7.459,.81],[-1.756,-1.347,10.179,.914],
      [-1.17,-.659,6.72,.938],[-.637,.17,4.491,.451],[.493,1.112,3.627,.536],[2.108,2.703,4.37,.598]],
    snow:[[-3.082,-2.246,5.423,.56],[-2.156,-1.468,7.344,.562],[-1.414,-.611,4.611,.23],
      [-.358,.32,4.763,.389],[.533,1.083,3.336,.31],[2.318,3.122,2.766,.359]],
    mountain:[[-3.155,-2.474,8.122,.781],[-2.285,-1.639,12.842,.738],[-1.252,-.477,8.177,.841],[-.311,.28,6.78,.718],[.492,1.002,4.457,.531]],
    antarctic:[[-3.371,-2.863,6.958,.547],[-2.792,-2.181,4.463,.485],[-1.764,-1.147,8.356,.741],[-.611,-.035,3.87,.397],[.36,1.01,3.466,.45],[2.419,2.87,3.762,.461]],
    academy:[[-3.386,-2.65,4.781,.738],[-2.543,-1.91,6.924,.616],[-1.392,-.581,6.918,.741],[-.386,.314,3.259,.584],[.716,1.132,2.346,.363]]
  };
  const escarpments={
    // 横断面由岛内到外。每组为相对岸线的位置、高度比例、取色及材质。最外沿直落到岛基内，背面没有可卡脚的窄台。
    sand:[[-1.076,0,0],[-.687,.073,3],[-.537,.214,2],[-.513,.283,1],[-.331,.319,3],[-.219,.354,2],
      [-.107,.537,1],[.039,.594,2],[.097,.628,1],[.184,.798,3],[.213,.842,4],[.34,.897,3],[.561,.986,4],[.842,1,5]],
    ice:[[-1.169,0,0],[-.819,.059,2],[-.593,.119,1],[-.487,.237,2],[-.38,.29,1],[-.237,.47,3],
      [-.1,.571,2],[.078,.678,2],[.133,.761,3],[.247,.826,4],[.38,.944,4],[.544,.982,5],[.758,1,5]],
    turf:[[-.889,0,0],[-.644,.137,2],[-.461,.252,1],[-.374,.384,0],[-.174,.461,2],[-.095,.518,1],
      [.069,.586,2],[.16,.676,3],[.302,.837,4],[.474,.946,4],[.689,1,5]]
  };
  function cape(m,id,o,F){
    const coasts=capes[id];if(!coasts)return;
    const sand=id==='desert'||id==='savanna',ice=id==='snow'||id==='mountain'||id==='antarctic';
    const polar=id==='antarctic',dune=id==='desert',grove=id==='forest'||id==='jungle',fall=o.season==='autumn'&&id!=='jungle';
    const profile=sand?escarpments.sand:ice?escarpments.ice:escarpments.turf;
    const stone=polar?['#3a657e','#55869b','#80a7b6','#a2c6ce','#ccdce3','#e2e8ec']:
      ice?['#51586b','#727d91','#8e9ba7','#a9b8c4','#ced9e1','#e3e9ee']:
      dune?['#795047','#955542','#b76d53','#c48959','#d89b69','#e6b581']:
      sand?['#60483d','#805342','#a46546','#b07954','#c09064','#d3aa73']:
      grove?['#344447','#525b58','#656958','#656940','#7a884d','#9aab68']:
      id==='academy'?['#4a4455','#746574','#9b807c','#5f6955','#729061','#8ca77d']:
      ['#494847','#756858','#9e8f72','#697444','#85a354','#a5bd77'];
    if(!sand&&!ice){
      if(o.snowy)stone.splice(3,3,'#7d8b99','#b7c8d3','#dce5e9');
      else if(fall)stone.splice(3,3,'#726839','#988146','#b2a155');
    }
    const plots=PP.FIELDWORK?.sites?.(id)||[],N=profile.length;
    for(const [index,[start,end,h,layer]] of coasts.entries()){
      const n=Math.ceil(54*(end-start)),sd=F.seed*443+index*97,sections=[];
      for(let j=0;j<=n;j++){
        const t=j/n,a=lerp(start,end,t),ca=cos(a),sa=sin(a);
        // 使用与主地面一致的岸线。未注册 DEST 的独立网格测试仍可由 inside 算回边界。
        let r=PP.DEST?.coastRadius?.(a,id);
        if(!r){
          let l=13,b=32;
          for(let k=0;k<12;k++){
            const mid=(l+b)/2;
            if(F.inside(24+mid*ca,24+mid*sa))l=mid;else b=mid;
          }
          r=l;
        }
        const X=24+r*ca,Y=24+r*sa;
        const pad=atCraft(plots,X,Y,1.63)||gateMargin(id,X,Y)<2.934||roomGap(id,F,X,Y)<2.054||F.dist(X,Y)<3.251;
        const floor=F.floor(X-.193*ca,Y-.193*sa);
        const water=F.wl!=null&&floor<F.wl+.36;
        const peak=pad||water?0:Math.pow(max(0,sin(Math.PI*t)),sand?.578:.994);
        const swell=sin(a*17.53+sd)*.158+cos(9.36*a+sd)*.141+sin(27.1*a-1.317)*.129;
        // 陶帐远侧的风蚀砂岩。原来每隔半格换一次高度，逆光时像锯齿。
        // 沿着岸线让同一道节理切过几个剖面，近处仍可分辨风磨的短裂。
        const notch=dune?.52+.34*cos(a*35+sd)+.12*sin(a*53-sd):H(sd+32,Math.floor(t*n*.336));
        const joint=dune?.47+.39*sin(a*16.7+sd)+.11*cos(a*11.8-sd):H(sd,Math.floor(t*n*.163));
        const split=dune?.057*cos(23.5*a+sd)-.354*clamp((notch-.661)*3.32)**2:
          (sand?.36:ice?.288:.131)*(H(j+sd,27)-.5);
        const peakZ=h*peak*max(.173,.673+swell+.228*joint+split+.116*notch);
        sections.push({a,ca,sa,X,Y,floor,swell,notch,joint,peakZ});
      }
      for(const [j,section] of sections.entries()){
        const {a,ca,sa,X,Y,floor,swell,notch,joint,peakZ}=section;
        // 岬角收尖时整块逐渐退进母岩。工坊、坡道和水口中断处也留过渡，
        // 不让高度已经归零的草皮仍向外伸出一块垂直剖面。
        let expose=min(1,peakZ/.954,j*.25,(n-j)*.25);
        for(let d=1;d<4&&expose>d*.25;d++){
          if(!sections[j-d]?.peakZ||!sections[j+d]?.peakZ)expose=d*.25;
        }
        expose*=expose*(3-2*expose);
        const tail=1-expose;
        const cut=tail?min(floor,F.floor(X-.823*ca,Y-.823*sa),F.floor(X-1.059*ca,Y-1.059*sa),
          F.floor(X-1.312*ca,Y-1.312*sa))-.674:floor;
        const col=[],wave=.614+.183*layer+.071*sin(a*8.12+sd)+.099*notch;
        const toneK=.853+joint*.098+.074*H(sd,j);
        // 低坡由土壤、碎石和植被盖住断层，只有高出地面的岩台露出深层暗色。
        const turf=sand?0:clamp((2.328-peakZ)*.837);
        for(const [k,[d,f,grade]] of profile.entries()){
          const u=k/(N-1),skew=.861+.164*joint+.118*notch;
          const z0=F.floor(X+min(-.09,d)*ca,Y+min(-.09,d)*sa);
          const G=.023*sin(sd+27*a+u*3.71)+.041*(H(sd+j,Math.floor(k*.44))-.5);
          const f0=f+(wave-.914+G)*4*f*(1-f);
          const rise=peakZ*f0-(k? .128:.673);
          const reach=lerp(d*skew,-1.312+.489*u,tail);
          const pos=[X+reach*ca,Y+reach*sa,lerp(z0+rise,cut-.261*(1-u),tail)];
          const base=turf?mix(stone[grade],stone[k<N-3?4:5],turf*.817):stone[grade];
          const c=tone(base,toneK*(.977+.079*H(sd+k,j)));
          col.push({p:pos,c});
        }
        // 向外最顶一行兼作垂直崖面的轮廓，截住下层的透光缝。
        const top=col[N-1].p;
        if(id==='snow'&&start>2){
          // 朝向停艇处的低冰檐受融雪修圆。冻土托到檐口下方后再向内收，
          // 斜看不再露出一整条逆坡的黑色剖面。
          const roll=expose*(.092+.033*notch+.026*joint);
          col.push({p:[top[0]+roll*ca,top[1]+roll*sa,lerp(floor+.137*peakZ,cut-.366,tail)],c:tone(stone[4],toneK)});
          col.push({p:[top[0]+.68*roll*ca,top[1]+.68*roll*sa,lerp(floor-1.843,cut-.693,tail)],c:tone(stone[2],toneK)});
          col.push({p:[top[0]+.65*roll*ca,top[1]+.65*roll*sa,lerp(floor-3.97,cut-.993,tail)],c:tone(stone[2],toneK)});
        }else col.push({p:[top[0],top[1],lerp(floor-1.219,cut-.693,tail)],c:tone(stone[1],toneK)});
        const back=.697+.499*tail;
        col.push({p:[X-back*ca,Y-back*sa,lerp(floor-4.663,cut-1.217,tail)],c:tone(stone[0],.719)});
        section.col=col;section.cut=cut;section.expose=expose;
      }
      if(dune){
        // 土面本身由整格高差插值。只在真正露出的岩冠上减小锯折，保留底边、
        // 地面标高、封边两端和原有的开口，海面侧的背墙复用该岩冠顶点。
        const heights=sections.map(({col})=>col.map(v=>v.p[2]));
        for(let j=2;j<n-1;j++){
          const {col,expose}=sections[j];
          const exposed=min(expose,sections[j-1].expose,sections[j+1].expose);
          if(exposed<.86)continue;
          for(let k=3;k<N;k++){
            const ridge=(heights[j-2][k]+4*heights[j-1][k]+6*heights[j][k]+4*heights[j+1][k]+heights[j+2][k])/16;
            const f=profile[k][1],polish=exposed*clamp((f-.162)*1.23);
            col[k].p[2]=lerp(heights[j][k],ridge,polish);
          }
        }
      }
      // 斜着看草坡时，若只取向海一轴的坡度，沿岸的下坡会被当作背面而翻黑。
      // 按真实等比网格取横纵两根切线，草皮到外崖拐角分别使用各自的单侧坡度。
      const delta=(a,b)=>[a[0]-b[0],a[1]-b[1],(a[2]-b[2])/K],frost=ice||o.snowy;
      let last;
      for(const [j,section] of sections.entries()){
        const {a,ca,sa,X,Y,col,cut,peakZ,expose}=section;
        const before=sections[max(j-1,0)].col,after=sections[min(j+1,n)].col;
        for(let k=0;k<col.length;k++){
          const r=k<N?min(k+1,N-1):min(k+1,col.length-1);
          const radial=delta(col[r].p,col[max(k-1,0)].p),along=delta(after[k].p,before[k].p);
          col[k].n=norm(...cross(radial,along));
        }
        if(last){
          for(let i=1;i<col.length;i++){
            const top=i<N&&(i>=N-3||!sand&&i>2&&max(peakZ,sections[j-1].peakZ)<1.461);
            const mat=top&&frost?M.snow:top&&!sand?M.grass:M.rock;
            tri(m,last[i-1],last[i],col[i],mat);
            tri(m,last[i-1],col[i],col[i-1],mat);
          }
        }
        if(!j||j===n){
          const center=[X-1.059*ca,Y-1.059*sa,cut-.641];
          for(let i=1;i<col.length;i++)m.tri(center,col[i-1].p,col[i].p,stone[0],M.rock);
          m.tri(center,col.at(-1).p,col[0].p,stone[0],M.rock);
        }
        if(last)m.quad(last[0].p,last.at(-1).p,col.at(-1).p,col[0].p,stone[0],M.rock);
        last=col;
        if(peakZ<.832||expose<.827||ice||o.snowy||dune)continue;
        const root=add(col[N-2].p,0,0,-.077),s=.391+.623*H(sd+17,j);
        if(!sand||j%3===0)edgeTuft(m,null,root,a+.192,sd+j,s,stone[2],stone[4],stone[5],sand);
        if(grove&&j%6===2){
          const stem=col[N-1].p,begin=m.w.length;
          let prev=stem;
          for(let k=0;k<7;k++){
            const next=xyz(stem,a,.41*sin(.281*k)+.14,-.547*(k+1),.11*sin(k*.94));
            m.stem(prev,next,.025,.013,stone[3],M.bark,4);
            blade(m,next,a+(k%2?1:-1)*1.267,.273,.071,.095,.097,stone[k%2?4:5]);
            prev=next;
          }
          flex(m,begin,stem,2.11,.107);
        }
      }
    }
  }
  // 近、中景的侧坡。地物不围满一圈，岩床向一侧出露，另一侧让给远景和路口。
  // 每个断面从大块母岩递减到碎屑，依次为 圆心、半径、落差、走向、碎片数。
  const outcrops={
    forest:[[34.38,30.71,2.18,4.36,-.782,5],[29.73,25.21,1.42,3.97,.319,4],
      [9.31,35.87,1.96,3.29,.553,6],[31.88,40.21,1.11,1.29,-.613,3],[35.1,8.1,1.09,2.17,.375,3]],
    jungle:[[9.09,36.05,2.31,5.76,.727,6],[13.25,39.59,1.82,4.69,.138,5],[20.38,40.09,.651,1.47,.215,4],
      [27.38,27.96,1.93,4.42,1.126,4],[39.94,21.38,2.43,7.18,.972,6],[22.73,11.91,1.81,6.17,-.632,2]],
    savanna:[[14.25,35.15,2.04,3.99,.619,5],[10.19,37.18,1.78,2.83,-.498,4],[22.22,19.84,2.41,6.27,-.634,7],
      [39.56,30.86,2.19,3.46,1.047,6],[36.74,36.43,1.24,2.75,.928,4],[18.87,18.61,1.52,2.89,.277,3]],
    desert:[[40.02,21.72,2.76,8.52,.847,5],[37.14,26.47,2.46,11.86,1.141,6],[39.97,33.29,1.26,5.47,1.242,5],
      [15.23,32.73,2.13,3.47,.733,6],[12.34,36.34,2.23,3.31,-.446,5],[28.77,39.57,.753,1.28,.673,3]],
    mountain:[[10.67,35.63,2.63,6.89,.745,7],[15.81,26.59,2.34,6.18,-.719,7],[19.35,15.46,3.16,8.21,.316,5],
      [40.42,26.5,2.08,8.33,-.867,5],[39.68,30.11,1.13,5.37,-.521,4],[18.93,40.86,1.16,2.12,.614,3]],
    snow:[[8.54,30.72,2.47,5.12,.845,6],[11.12,38.42,2.02,3.17,.147,5],[27.53,24.75,2.03,4.68,.417,6],
      [34.04,36.61,1.63,3.84,.399,5],[30.78,40.73,1.32,1.74,.488,5],[18.24,16.23,1.84,5.32,.688,6]],
    antarctic:[[8.11,31.46,2.29,6.29,.666,5],[11.36,34.42,2.74,3.37,.335,6],
      [22.62,20.51,2.47,6.53,.733,6],[39.87,28.47,2.32,12.74,.596,6],[36.22,35.13,2.61,8.53,.378,8],
      [28.61,42.03,1.13,2.08,.671,5]],
  };
  // 深部、断面、风化带、岩顶、朝光边缘。冬季积雪覆盖上风侧，背阴面仍能读出原来的岩性。
  const ledgeColors={
    forest:['#303938','#535951','#786e57','#6d8751','#a8ae64'],
    jungle:['#193c3f','#325154','#5d6d53','#507442','#8d9b4c'],
    savanna:['#554245','#85533e','#b87b53','#9e6646','#d3a66b'],
    desert:['#73493f','#a1654e','#cf996d','#c28861','#eab97d'],
    mountain:['#3a474f','#546675','#80827b','#958e7d','#baba9e'],
    snow:['#445368','#546b80','#79939f','#aec9dc','#ebf1ee'],
    antarctic:['#365367','#54819b','#80b3be','#b5d3dd','#e3efed'],
  };
  // 外露山岩是折面相交的岩片。用侧面自己的法线区分光面与背光面，
  // 顺着岩脉，在不同断面上保留一两道未风化的薄岩层。一端由沙砾遮住。
  function fault(m,id,o,F,p,a,r,h,sd){
    const dry=o.dry,frost=o.snowy||id==='mountain'&&p[2]+h>10.86;
    const [base,rock,tint,crown,sun]=ledgeColors[id];
    const stone=M.rock,parts=[m.p.length];
    let baseRing;
    const light=frost?'#dbe7f3':mix(crown,sun,.695),
      lip=frost?'#adc9dd':mix(rock,tint,.84),slate=mix(rock,base,.417);
    const ledge=.24+.457*H(sd,126),tail=H(sd,43)*.193+.314;
    const profile=[[1,-.35,base],[.95,.167,rock],[.816,ledge-.063,tint],[.779,ledge-.019,slate],
      [.856,ledge,lip],[.826,ledge+.025,tint],[.649,.821,rock],[.684,.931,lip],[.603,1,light]];
    // 断面缺口位置以石头为单位，而非以高度为单位。上方岩块与下方的断面自然对齐。
    const ends=[[1,-.173],[.886,.543],[.316,.942],[.085,.898],[-.317,1],[-.783,.762],[-.938,.317],[-1,-.087],[-.639,-.821],[-.293,-.926],[.336,-.867],[.694,-.792]];
    const corners=ends.map(([x,y],i)=>{
      const u=x+.239*(H(sd,182+i)-.5),v=y+.238*(H(sd,119+i)-.5);
      const z=u*(dry?.166:.352)+v*.047+.082*(H(sd,i)-.5);
      return {u,v,z,c:.852+.227*H(sd,i+16),recess:i===2||i===9?.192:.016*H(sd,26+i)};
    });
    const n=r>1.12?corners.length:6;
    const shape=n===6?corners.filter((q,i)=>i%2===0):corners;
    const normal=(a,b,c)=>norm(...cross([(b[0]-a[0])*K,(b[1]-a[1])*K,b[2]-a[2]],
      [(c[0]-a[0])*K,(c[1]-a[1])*K,c[2]-a[2]]));
    const band=H(sd,72),angle=a+(band-.5)*.81;
    const scar=band<.49?-1:1;
    let last;
    for(let j=0;j<profile.length;j++){
      const [radius,t,col]=profile[j];
      const row=shape.map(({u,v,z,c,recess},i)=>{
        const k=radius*(1-recess*max(0,t))*(1+.044*(H(sd+j+66,i)-.5));
        const q=xyz(p,angle,r*(u*k+t*.175),0,r*tail*(v*k+scar*.071*t));
        const g=F.floor(q[0],q[1]);
        const side=clamp((-.94*u-.164*v+.171)*1.346);
        q[2]=!j?min(g,p[2])-.715:
          lerp(g,p[2],clamp(t*1.193))+h*(t+(z-.061)*(t*.248+.752)-side*clamp(t)*.206);
        return {p:q,c:tone(col,c)};
      });
      if(!j)baseRing=row.map(q=>q.p);
      if(last)for(let i=0;i<n;i++){
        const k=(i+1)%n,L=last[i],R=last[k],A=row[i],B=row[k],N=normal(L.p,R.p,B.p);
        const mt=frost&&j===8?M.snow:stone;
        const weather=j===4||j===8?.22:.075;
        const f=(p,tint)=>mix(p.c,tint,weather);
        const lo=f(L,base),hi=f(R,col),left=f(A,sun),right=f(B,tint);
        m.triN(L.p,R.p,B.p,N,N,N,lo,hi,right,mt);
        m.triN(L.p,B.p,A.p,N,N,N,lo,right,left,mt);
        // 严寒或干燥造成的碎隙止于下一道层纹。
        if(r>.816&&(j===2||j===6||j===7)&&H(sd+j,i+117)>.466){
          const pt=(s,t)=>{const q=mid(mid(L.p,R.p,s),mid(A.p,B.p,s),t);
            return add(q,N[0]*.008,N[1]*.008,N[2]*.018);};
          const t=.269+.563*H(sd+j,i+176);
          const q=pt(t-.119,.23),tip=pt(t,.81),b=pt(t+.114,.942),end=pt(t+.119,.996);
          const ink=mix(slate,rock,.116);
          parts.push(m.p.length);
          m.triN(q,tip,b,N,N,N,ink,ink,rock,stone);
          m.triN(q,b,end,N,N,N,ink,ink,rock,stone);
          parts.push(m.p.length);
        }
      }
      last=row;
    }
    const peak=xyz(p,angle,.175*r,.991*h,scar*.071*r*tail);
    for(let i=0;i<n;i++){
      const q=last[i],t=last[(i+1)%n],N=normal(q.p,t.p,peak);
      m.triN(q.p,t.p,peak,N,N,N,q.c,t.c,light,frost?M.snow:stone);
    }
    parts.push(m.p.length);
    if(h>=1.8&&r>.341&&m.sway<=0)solidRock(m,parts,[baseRing]);
  }
  // 草甸的母岩在树根下磨圆。湿面收冷，坡顶是晒到光的暖苔。

  function ledge(m,id,o,F,p,a,r,h,sd){
    if(id==='antarctic'){
      if(h>r*2.39)return serac(m,p,r,h,sd,id,true,F);
      if(r<.637||h<.636)return frostTalus(m,p,r,h,sd,F,true);
      return pressureShelf(m,p,r,h,sd,a+(H(sd,29)>.49?2.917:-.196),F,r>1.371);
    }
    if(o.dry||id==='mountain'||id==='snow')return fault(m,id,o,F,p,a,r,h,sd);
    const begin=m.p.length;
    const snow=o.snowy,jungle=id==='jungle';
    const [foot,core,pale]=ledgeColors[id];
    const n=r>1.58?14:r>.618?11:8;
    const slant=.313*(H(sd,17)-.524),width=.547+.361*H(sd,4);
    const wet=H(sd,59)*TAU,tilt=.114+.17*H(sd,49);
    const shape=Array.from({length:n},(_,i)=>{
      const t=TAU*(i+.348*(H(sd,i)-.5))/n,k=.78+.187*H(sd,61+i);
      const x=k*cos(t),y=k*sin(t),shade=.5+.5*cos(t-wet);
      const dip=clamp(.164+.478*shade+.211*cos(t*3+wet)+.389*H(sd,i+32));
      const shoulder=.78+.418*H(i,sd+192);
      return {x,y,l:tilt*x-.124*y+.138*(H(sd,i+68)-.5),dip,shoulder};
    });
    const cold=snow?'#b5c6d2':jungle?'#315240':'#394b39';
    const green=snow?'#ebf4f7':jungle?'#669050':'#7b9753';
    const profile=[[.94,-.191,foot],[1,.204,core],[.839,.44,pale],[.931,.516,core],
      [.823,.692,pale],[.59,.888,core],[.274,.984,pale]];
    const shell=[];
    // 岩层歪斜与凹边先决定积土的位置。厚藓绕过最突出的脊，沿着阴面淌到石缝深处。
    for(let j=0;j<profile.length;j++){
      const [radius,t,col]=profile[j];
      const row=shape.map(({x,y,l,dip,shoulder},i)=>{
        const cap=clamp((t-.379)*1.471);
        const s=radius*(.916+.123*H(sd+j,i+33)+cap*.643*(shoulder-1));
        const dx=s*x+slant*t,dy=s*y*width;
        const v=xyz(p,a,r*dx,0,r*dy);
        const floor=F.floor(v[0],v[1]),z=lerp(floor,p[2],clamp((t+.036)*.991));
        const tuft=clamp((t-.87+dip*.694)*3.174);
        const patch=clamp((dip-.136)*1.473+.056);
        const weight=tuft*patch;
        v[2]=j===0?min(floor,p[2])-.6:z+h*(t+l*(.78-.347*t)+.046*H(sd,j+i)+weight*.081);
        const q=x*cos(a)-y*sin(a)/width,w=x*sin(a)+y*cos(a)/width;
        const N=norm(q-tilt*cos(a),w-tilt*sin(a),.087+cap*cap*2.413+.286*weight);
        const tint=mix(cold,green,.262+.293*dip+.317*cap);
        return {p:v,n:N,c:tone(mix(col,tint,weight),.879+.199*H(sd,i+17)),weight};
      });
      if(j)for(let i=0;i<n;i++){
        const k=(i+1)%n,A=shell[j-1],moss=row[i].weight+row[k].weight>.733;
        const mt=moss?snow?M.snow:M.moss:M.rock;
        tri(m,A[i],A[k],row[k],mt);tri(m,A[i],row[k],row[i],mt);
      }
      shell.push(row);
    }
    const peak={p:xyz(p,a,r*slant,h*1.012),n:norm(-tilt*cos(a),-tilt*sin(a),1),c:mix(pale,green,.498)};
    const tips=shell.at(-1);
    for(let i=0;i<n;i++)tri(m,tips[i],tips[(i+1)%n],peak,snow?M.snow:M.rock);
    if(h>=1.8&&r>.341&&m.sway<=0)solidRock(m,[begin,m.p.length],[shell[0].map(q=>q.p)]);
    if(!snow&&r>.289){
      const at=barkPoint(shell);
      for(let i=0;i<n;i++){
        const k=sd+53*i,shade=shape[i].dip;
        if(shade<.433)continue;
        const h=4.05+1.876*H(k,16);
        const anchor=at(i,h,-.005),N=shell[Math.round(h)][i].n;
        const tint=mix(cold,green,.383+.524*H(k,65));
        const scale=min(r,1.378)*(.114+.176*H(k,58));
        pincushion(m,anchor,N,scale,a+H(k,41),k,tint,r<.612);
        if(r>.793&&shade>.614){
          const bud=at(i+.257,h-.361,-.004);
          pincushion(m,bud,N,scale*.631,a+1.492,k+5,tint,true);
          if(i%3===1)tuft(m,null,bud,min(.437,r*.34),a+1.31,k,[core,cold,green],false);
        }
      }
    }
    return peak.p;
  }
  function rockBed(m,id,o,F,sites){
    const report=outcrops[id];
    const fits=(x,y,w)=>{
      if(!F.inside(x,y,w+.632)||gateMargin(id,x,y)<w+.6||roomGap(id,F,x,y)<w+1.23
        ||F.dist(x,y)<w+1.42||F.open(x,y)<w+.347||atCraft(sites,x,y,w+.391))return false;
      if((F.wl??-999)+.422>F.floor(x,y)||F.lamps.some(([u,v])=>hypot(x-u,y-v)<w+.823))return false;
      if(F.dens.some(([u,v])=>hypot(x-u,y-v)<w+3.99)||F.trees.some(([u,v])=>hypot(x-u,y-v)<w*.757+.343))return false;
      return true;
    };
    for(const [i,[x,y,size,high,a,n]] of report.entries()){
      const s=i*135+F.seed*234,base=[x,y,F.floor(x,y)];
      for(let j=0;j<=n;j++){
        const sd=s+j*11,tail=j%3===0?-1:1,t=j/n;
        const p=j?xyz(base,a,tail*size*(.69+t*.82),0,(H(sd,15)-.5)*size*1.32):base;
        const r=j?size*(.647-.493*t)*(.697+.619*H(sd,8)):size;
        const h=j?high*(.637-.561*t)*(.684+.348*H(sd,12)):high;
        if(!fits(p[0],p[1],r))continue;
        p[2]=F.floor(p[0],p[1]);
        ledge(m,id,o,F,p,a+.377*(H(sd,41)-.5),r,h,sd);
      }
    }
  }
  // 风先掠过一片，再叠到下一片。相邻长草同向倒伏，只有迎风的一层有浅色穗。
  // 这些长条地块只顺着坡脚、树隙、林窗和水缘铺，地表留出完整的亮面。
  // [中心，风向，长短半径，草高，分株数]
  const sweepPlants={
    forest:[[26.45,26.65,-.351,3.31,1.37,1.38,24],[31.95,29.85,-.378,3.43,1.3,1.49,35],
      [35.27,33.39,-.604,3.71,1.51,1.64,38],[31.72,39.11,.438,3.54,1.48,1.36,43],
      [22.39,38.62,.762,2.08,.928,.921,25],[10.45,38.27,.589,2.97,1.03,1.48,38]],
    jungle:[[11.64,35.82,.824,3.89,1.22,2.22,47],[16.24,39.04,.118,3.58,1.061,1.93,33],
      [21.88,41.58,.921,1.31,.56,1.22,22],[25.11,28.45,-.594,3.62,1.561,1.76,34],
      [37.63,28.17,-.713,3.61,1.411,2.33,48],[39.19,20.44,1.167,4.51,1.92,1.84,48]],
    savanna:[[13.42,32.83,.441,4.38,1.551,2.44,167],[15.03,37.72,.377,3.86,1.42,2.09,166],
      [23.64,24.63,-.384,6.271,1.841,2.11,149],[35.99,33.53,1.19,4.617,1.66,2.39,139],
      [33.49,40.21,.245,4.32,1.186,1.98,146],[24.39,36.56,.461,2.178,1.132,1.04,78],
      [9.67,22.14,-.628,3.42,1.382,1.67,93]],
    desert:[[14.12,34.04,-.823,4.519,1.091,1.5,58],[16.17,38.34,-.814,2.321,1.132,1.14,41],
      [34.56,38.03,.426,2.056,.739,1.34,35],[37.32,27.81,.784,4.87,1.29,1.6,61],
      [13.87,22.9,-.689,4.83,1.4,1.65,77],[11.07,16.39,.973,3.38,1.213,1.53,51]],
    mountain:[[13.94,34.15,.811,4.076,1.121,1.49,112],[16.43,39.24,.646,3.92,1.323,1.74,136],
      [19.53,27.69,-.788,5.656,1.892,1.56,149],[29.61,34.96,.841,3.721,1.413,1.57,105],
      [38.07,34.41,1.016,3.89,1.203,1.49,104],[15.08,19.26,.012,3.952,1.813,1.41,98]],
    snow:[[13.29,38.18,.496,3.19,1.081,.96,36],[33.65,38.07,.39,3.42,1.389,1.04,41],
      [27.82,26.43,.41,2.41,.98,.93,38],[8.87,32.46,.618,3.52,1.28,1.16,31]],
  };
  // 远近一致的野百合。朝外舒展的花被裂片分作内外两轮，尖端反卷，瓣根压进深色喉部。
  function hillLily(m,p,a,s,sd,color){
    const base=m.w.length,stem='#536435',pollen='#dfa641';
    const neck=xyz(p,a,.047*s,.79*s),cup=xyz(neck,a,.083*s,.243*s);
    const shaft=xyz(cup,a,.074*s,.166*s),n=norm(cos(a),sin(a),1);
    m.stem(p,neck,.013*s,.0092*s,stem,M.leaf,4);
    m.stem(neck,cup,.0092*s,.0082*s,stem,M.leaf,4);
    for(let i=0;i<4;i++)blade(m,mid(p,neck,.18*i),sd+2.32*i,.243*s,.289*s,.037*s,.184*s,stem);
    const gold=mix(color,'#de873b',.47),lit=mix(color,'#fff5c3',.411);
    for(let k=0;k<6;k++){
      const v=a+TAU*k/6,size=s*(k%2?1:.823);
      const belly=xyz(shaft,v,.097*size,.122*size);
      const end=xyz(belly,v,.096*size,(-.088-.089*cos(v-a))*size);
      const L=xyz(belly,v,.018*size,-.038*size,-.063*size),R=xyz(belly,v,.018*size,-.038*size,.063*size);
      const b=norm(-cos(v),-sin(v),1),e=norm(cos(v),sin(v),.823);
      m.triN(cup,L,belly,n,b,b,gold,color,lit,M.flat);
      m.triN(cup,belly,R,n,b,b,gold,lit,color,M.flat);
      m.triN(L,end,belly,b,e,b,color,color,lit,M.flat);
      m.triN(belly,end,R,b,e,b,lit,color,color,M.flat);
      if(k%2){
        const tip=xyz(shaft,v,.043*s,.229*size);
        m.tri(cup,tip,xyz(tip,v,-.016*s,-.101*s),pollen,M.flat);
        m.tri(tip,xyz(tip,v,.013*s,-.074*s,-.016*s),xyz(tip,v,.028*s,.011*s,.019*s),'#903a21',M.flat);
      }
    }
    flex(m,base,p,s*.45,.277);
  }
  // 叶鞘包在茎外。每个穗因成熟度不同，沿风向轻轻弯头，内侧一排籽粒先见光。
  function plume(m,F,p,a,s,sd,colors){
    undergrass(m,F,p,s,a,sd,...colors,3);
  }
  function silverGrass(m,F,p,a,s,sd,colors){
    undergrass(m,F,p,s,a,sd,...colors,2);
  }
  function meadowLight(m,id,o,F,sites){
    const bands=sweepPlants[id];
    if(!bands)return;
    const warm=o.dry,autumn=o.season==='autumn',winter=o.snowy,flower=id==='mountain';
    const colors=winter?['#695d57','#aaa394','#dfd8c5']:
      id==='jungle'?['#234343','#397955','#88a857']:warm?['#705031','#b48d4a','#ead28f']:
      autumn?['#5e462f','#9e7e44','#ddba70']:id==='mountain'?['#345441','#759252','#c6cc87']:
      id==='forest'?['#213b38','#486c43','#99b55f']:['#3c5a31','#81973e','#d5c567'];
    for(const [k,[x,y,a,l,w,h,n]] of bands.entries()){
      const count=winter?Math.ceil(n*.32):n;
      for(let j=0;j<count;j++){
        const sd=137*F.seed+317*k+j,b=2*H(sd,16)-1,t=H(sd,44)*2-1;
        const across=w*(t+.362*sin(b*4.14)+.271*b+.059*b*b);
        const u=x+cos(a)*l*b-sin(a)*across,v=y+sin(a)*l*b+cos(a)*across;
        if(F.dist(u,v)<1.334||!F.inside(u,v,.779)||F.open(u,v)<.413||roomGap(id,F,u,v)<1.227
          ||atCraft(sites,u,v,.566)||F.lamps.some(([x,y])=>hypot(u-x,v-y)<1.164))continue;
        const space=min(...F.dens.map(([x,y])=>hypot(u-x,v-y)));
        if(space<2.79||F.workGap?.(u,v)<.97)continue;
        const z=F.floor(u,v);
        if(z<(F.wl??-99)+.08||z>10.417&&id==='mountain')continue;
        const strength=clamp(1-.48*b*b-.642*t*t+.16*sin(b*7+.427*t));
        const s=h*(.55+.673*H(sd,17))*(.379+.621*strength)*clamp((space-2.1)*.608);
        const wind=warm?.391:id==='mountain'?.891:a;
        const p=[u,v,z-.046],d=wind+.313*sin(b*4.73+2.47*t)+.516*(H(sd,6)-.5);
        if(winter){
          if(j%3===1)tuft(m,F,p,s*.439,d,sd,colors,false,true);
          else plume(m,F,p,d,s*.539,sd,colors);
        }else if(id==='jungle'){
          const begin=m.w.length;
          for(let i=0;i<5;i++){
            const dir=i*2.397+sd,k=(.663+.421*H(sd,i))*s;
            const height=.427+.405*H(i,sd+18),reach=.583-.273*height;
            floodLeaf(m,p,dir,reach*k,height*k,.099*k,.184*k,sd+i,colors[0],
              mix(colors[1],colors[2],.106+.634*H(i,sd)),F.floor);
          }
          flex(m,begin,p,s*.516,.193);
          if(j%8===2&&s>1.241)hillLily(m,p,d,s*.927,sd,'#de7741');
        }else{
          silverGrass(m,F,p,d,s,sd,colors);
          if(flower&&j%9===2&&s>1.071)hillLily(m,p,d,s*.963,sd,'#ded7cc');
          else if(id==='savanna'?j%2===1:flower?j%4===1:j%5===1)plume(m,F,p,d,s*.848,sd,colors);
        }
      }
    }
  }
  function ground(m,id,o,F){
    F={...F,polar:id==='antarctic',workGap:PP.CRAFTYARDS?.district(id)?.workGap};
    if(id==='jungle')F.basin={shoots:[],boulders:[],buds:[]};
    lampGround(m,id,o,F);
    cape(m,id,o,F);
    landscapeBrush(m,id,o,F);
    spoor(m,id,o,F);
    trail(m,id,o,F);grove(m,id,o,F);geology(m,id,o,F);shore(m,id,o,F);
    if(F.court)starGarden(m,o,F);
    if(id==='forest')forestFloor(m,o,F);
    if(id==='jungle')jungleEdge(m,F);
    if(id==='savanna')windplain(m,F);
    if(id==='mountain')alpineSlope(m,o,F);
    if(id==='snow'||id==='antarctic'||id==='desert')windRipples(m,id,F);
    if(id==='jungle'){rainforestFalls(m,F);braidBank(m,F);}
    if(outcrops[id]){
      const beds=PP.FIELDWORK?.sites?.(id)||[];
      rockBed(m,id,o,F,beds);meadowLight(m,id,o,F,beds);
    }
  }
  // 工作场地的形体和光落在同一组局部坐标。半宽为负时用圆形室内光。
  // [半宽，半深，净高，透光系数，灯 x，灯 y，灯高]
  const roomSpec={
    forest:[3.48,2.9,11.5,1,-1.376,-1.21,9.746],
    jungle:[3.58,3,12,.57,-1.436,-1.21,10.936],
    savanna:[-4.2,4.2,12,.44,1.944,-.85,10.386],
    desert:[4.5,3.08,11,.55,-2.182,-.61,10.206],
    lake:[4.75,2.72,11,.51,0,-1.32,9.68],
    beach:[4.73,2.65,11,.32,-.6,-1.36,9.28],
    sea:[4.25,3,10,.24,-1.91,-1.32,8.94],
    mountain:[3.35,2.8,11.2,1,1.313,-1.21,9.883],
    snow:[-3.35,3.35,14,1,-1.419,-.571,9.771],
    antarctic:[3.8,2.94,11.64,1,1.628,-1.183,10.768],
    academy:[-3.35,3.35,14,1,1.263,-.917,10.428],
  };
  // 透光率决定屋檐投影，不能当作灯的亮度旋钮。用烛面积和火色分别决定灯芯和墙面反光。
  const roomLight={
    forest:[.64,.758],jungle:[.849,.747],savanna:[.58,.717],
    desert:[.88,.752],mountain:[.664,.781],snow:[.612,.726],
    antarctic:[.714,.707],academy:[.641,.787]
  };
  function room(id,x,y,z){
    const [w,d,h,cover,u,v,high]=roomSpec[id];
    const light=roomLight[id];
    const indirect=!light?1:cover<.58?1.126:cover===1?.876:.941;
    return {a:[x,y,1,0],b:[w,d,z,z+h],height:z+high,cover,light,indirect,bulb:[x+u,y+v,z+high]};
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
  // 室内梁高、穹窿和布篷下摆各异。沿灯链向上找本栋已建好的第一层实面，
  // 与灯光位置共用局部坐标。这样灯能绕开正在操作的双手，吊钩也不会穿出屋瓦。
  function fixtureHeight(m,x,y,z,ceiling){
    const p=m.p,u=x+m.ox,v=y+m.oy;
    let height=Infinity;
    for(let k=p.length-9;k>=0;k-=9){
      const ax=p[k],ay=p[k+1],bx=p[k+3],by=p[k+4],cx=p[k+6],cy=p[k+7];
      if(u<min(ax,bx,cx)||u>max(ax,bx,cx)||v<min(ay,by,cy)||v>max(ay,by,cy))continue;
      const det=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);
      if(abs(det)<1e-8)continue;
      const a=((u-ax)*(cy-ay)-(v-ay)*(cx-ax))/det,b=((v-ay)*(bx-ax)-(u-ax)*(by-ay))/det;
      if(a<0||b<0||a+b>1)continue;
      const h=p[k+2]*(1-a-b)+p[k+5]*a+p[k+8]*b-m.oz;
      if(h>z+.543&&h<height)height=h;
    }
    return height<Infinity?height:ceiling;
  }
  // 灯身光色是小面积提示。深色罩沿遮住向上的眩光，下面朝工作台的一面露出灯芯。
  function workLight(m,id,ceiling){
    const [,,,,x,y,z]=roomSpec[id],q=[x,y,z];
    const woven=id==='jungle',marine=id==='antarctic',sand=id==='savanna'||id==='desert';
    const winter=id==='snow',flame=id==='forest',braced=id==='mountain'||marine;
    const top=fixtureHeight(m,x,y,z,ceiling);
    const ink=marine?'#354d59':id==='mountain'?'#414856':winter?'#694e4b':
      sand?'#694637':woven?'#875335':'#553b38';
    const trim=marine?'#b09067':woven?'#c69156':winter?'#cca17f':sand?'#b48150':'#956944';
    const light=id==='jungle'?'#ffe6ae':winter?'#ffcf8f':marine?'#f7e5b3':'#ffdb99';
    const r=marine?.199:winter?.229:id==='jungle'?.298:flame?.271:.248;
    const wide=sand?.93:braced?1.397:woven?1.023:winter?1.34:1.58;
    const count=id==='desert'?8:marine?10:12;
    const mt=woven?M.plank:M.metal;
    turn(m,[x,y,top],[[.034,-.186],[.061,-.118],[.121,-.097,trim],[.126,.062]],ink,mt,8);
    beam(m,[x,y,top-.083],[x,y,z+.576],woven?.014:.023,ink,woven?M.cloth:mt,.026,5);
    if(top-z>1.324)hoop(m,[x,y,z+.763],.058,.014,trim,mt,'y',11);
    const side=marine?.391:woven?.254:flame?.211:.308;
    const glass=winter?[[.133,-.197],[.226,-.116],[.204,.128],[.146,.258]]:
      [[r*.614,-side-.062],[r*.849,-side],[r*.791,.133],[r*.57,.329]];
    turn(m,q,glass,light,M.glow,count);
    const crown=[.094,.461],lid=r*wide;
    if(woven){
      // 竹篾由肩部交编至收口，背后仍可读到灯纸。
      turn(m,q,[[r*.931,.189],[r*1.027,.266,trim],[.154,.413],crown,[.074,.606]],ink,mt,count);
      for(let k=0;k<count;k++){
        const b=k*TAU/count;
        const A=xyz(q,b,r*.713,-side),B=xyz(q,b+.36,r*1.106,.027),C=xyz(q,b+.591,r,.248);
        beam(m,A,B,.012,trim,mt,.017,4);beam(m,B,C,.017,ink,mt,.013,4);
        if(id==='jungle')beam(m,A,xyz(q,b-.496,r,.241),.012,ink,mt,.014,4);
      }
      hoop(m,q,r*1.088,.016,ink,mt,'z',count);
    }else{
      if(sand){
        turn(m,q,[[r,.201],[r*1.242,.277,trim],[r*.848,.349],[.117,.543,trim],[.069,.61]],ink,mt,count);
        turn(m,q,[[.069,-.682],[r*.641,-.488,ink],[r,-side-.079],[r*.967,-side,trim]],ink,mt,count);
      }else{
        turn(m,q,[[r*.749,.157],[lid,.195],[lid*1.047,.267,trim],[lid*.927,.312],
          [.118,winter?.413:.488],[.069,.633,trim]],ink,mt,count);
      }
      for(let j=0;j<(braced?4:6);j++){
        const b=j*TAU/(braced?4:6)+.322;
        const k=xyz(q,b,r*.971,-side+.014),p=xyz(q,b,r*.897,.232);
        beam(m,k,p,.016,ink,mt,.017,4);
        if(marine){
          const B=xyz(q,b+.396,r,.018),C=xyz(q,b+.575,r,.226);
          beam(m,k,B,.011,trim,mt,.011,4);beam(m,B,C,.011,trim,mt,.011,4);
        }
      }
      if(braced)hoop(m,add(q,0,0,-.117),r*.977,.013,ink,mt,'z',12);
    }
    turn(m,q,[[r*.612,-side-.114],[r*.91,-side-.083],[r,-side-.026,trim],[r*.974,-side+.035]],ink,mt,count);
    if(!sand){
      turn(m,q,[[r*.384,-side-.149],[r*.625,-side-.119],[r*.642,-side-.087]],light,M.glow,count);
    }
  }
  function hungLamp(m,id,ceiling,finish,glass){
    if(outcrops[id])return workLight(m,id,ceiling);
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
        m.tri(point(j,.94,.81),point(j+1,.94,.81),add(p,0,0,h*.81),typeof water==='string'?water:'#78b9ba',M.water);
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
  // 育苗棚的木鱼。肩背比尾柄厚，腹缘往后收起，尾鳍在同一张木坯上剖出浅叉。
  function shoreCarving(m,p,s,green,roofAt){
    const old=m.sway,edge='#936049',umbral='#364b4b',milk='#d9c59a',ink='#252f36';
    // 挂点略背向进门侧，正面微俯，仰望也能见到鱼眼和漆线。
    const pitch=-.248;
    const lean=(x,y,z)=>[x,cos(pitch)*y-sin(pitch)*z,sin(pitch)*y+cos(pitch)*z];
    const at=(x,h,v=0)=>{const [u,y,z]=lean(x,v,h);return add(p,u*s,y*s,z*s*K);};
    // 轴向、上背、下腹、半宽、向背面回弯
    const cuts=[
      [-1.57,.145,.083,.039,.024],[-1.493,.226,-.036,.106,.003],
      [-1.287,.343,-.196,.191,-.025],[-1.04,.405,-.291,.227,-.044],
      [-.754,.438,-.394,.257,-.063],[-.43,.436,-.469,.298,-.064],
      [-.091,.378,-.481,.286,-.047],[.213,.259,-.418,.242,-.011],
      [.547,.157,-.304,.184,.037],[.842,.093,-.181,.112,.084],
      [1.05,.104,-.107,.069,.109],[1.234,.229,-.122,.056,.087],
      [1.413,.432,-.207,.039,.017],[1.473,.565,-.263,.024,-.019]
    ];
    function point(i,a){
      const [x,top,low,w,curve]=cuts[i],c=cos(a),l=sin(a),split=i===13?.398:i===12?.174:0;
      return [x+split*abs(c)**1.55+.016*l,curve+l*w,(top+low+c*(top-low))*.5];
    }
    const diff=(a,b)=>a.map((v,i)=>v-b[i]),sides=10,last=cuts.length-1;
    m.sway=-64.694;
    const grain=cuts.map((row,i)=>Array.from({length:sides},(_,j)=>{
      const a=j*TAU/sides,[x,v,z]=point(i,a),y=cos(a);
      const axis=diff(point(min(last,i+1),a),point(max(0,i-1),a)),lat=diff(point(i,a+.012),point(i,a-.012));
      const n=lean(...norm(...cross(axis,lat)));
      const side=mix(green,'#97a482',.37*(1-y));
      const flake=mix(mix(side,milk,clamp(.187-y*1.42)),umbral,clamp((y-.516)*1.67));
      const stain=i<3&&y<.05?.264:i>=10?clamp((i-10)*.22+.088*sin(2*a)):.09;
      return {p:at(x,z,v),n,c:tone(mix(flake,edge,stain),.95+.075*H(i,j))};
    }));
    for(let i=0;i<last;i++)for(let j=0;j<sides;j++){
      const a=grain[i],b=grain[i+1],k=(j+1)%sides;
      tri(m,a[j],b[j],b[k],M.plank);
      tri(m,a[j],b[k],a[k],M.plank);
    }
    for(let j=0;j<sides;j++){
      const k=(j+1)%sides;
      m.tri(at(-1.58,.111,.024),grain[0][j].p,grain[0][k].p,edge,M.plank);
      m.tri(at(1.483,.131,-.021),grain[last][k].p,grain[last][j].p,edge,M.plank);
    }
    // 在每个已有三角片上求重心坐标。刷纹和眼眶随削面贴合，侧看没有外悬的小平圆。
    function wood(u,v,side,raise=.0046){
      const w=side>0?v:sides-v,i=Math.floor(u),j=Math.floor(w),a=u-i,b=w-j;
      const sample=(x,y)=>grain[i+x][(j+y)%sides].p;
      const A=sample(0,0),B=sample(1,1),C=a>b?sample(1,0):sample(0,1);
      const q=A.map((x,i)=>x*(1-max(a,b))+B[i]*min(a,b)+C[i]*abs(a-b));
      q[1]+=side*raise*s*cos(pitch);q[2]+=side*raise*s*K*sin(pitch);
      return q;
    }
    function blade(path,crest,pale,dusk){
      for(let i=0;i<path.length;i++){
        const a=path[i],b=path[(i+1)%path.length];
        m.tri(a,b,crest,i%2?dusk:pale,M.plank);
      }
    }
    for(const side of [-1,1]){
      const paint=(x,y,h)=>wood(x,y,side,h);
      function dab(x,y,w,h,col,depth=.005,n=7){
        const stroke=i=>paint(x+w*cos(i*TAU/n),y+h*sin(i*TAU/n),depth);
        for(let i=0;i<n;i++)m.tri(stroke(i),stroke(i+1),paint(x,y,depth+.003),col,M.plank);
      }
      // 眼白用桦木本色，瞳仁是墨蓝嵌木，亮点与眼眶均不自发光。
      dab(2.555,2.176,.393,.591,ink,.007,10);
      dab(2.537,2.158,.343,.492,'#eadbb7',.011,10);
      dab(2.461,2.147,.216,.327,ink,.016,9);
      dab(2.383,2.141,.067,.117,'#fffbdf',.021,6);
      for(let j=0;j<4;j++){
        const t=4.912+j*1.204;
        dab(t,2.203+.155*sin(j*2.21),.178-.016*j,.429-.062*j,mix(green,umbral,.22),.009,9);
        dab(t+.39,1.819-.152*cos(j*1.477),.074,.127,milk,.01,5);
      }
      function cut(q,col){
        // 墨痕沿曲线法向取宽，嘴角接近水平时仍能留下一丝笑意。
        let last;
        for(let i=0;i<q.length;i++){
          const [x,y,d]=q[i],a=q[i-1]||q[i],b=q[i+1]||q[i];
          const dx=b[0]-a[0],dy=b[1]-a[1],r=d/hypot(dx,dy);
          const A=paint(x-r*dy,y+r*dx,.01),B=paint(x+r*dy,y-r*dx,.01);
          if(last)m.quad(last[0],last[1],B,A,col,M.plank);
          last=[A,B];
        }
      }
      cut([[3.073,1.416,.009],[3.424,1.836,.057],[3.733,2.404,.083],[3.913,2.946,.081],
        [3.856,3.31,.052],[3.669,3.696,.014]],umbral);
      cut([[.118,2.809,.102],[.598,3.171,.134],[1.073,3.293,.132],[1.557,3.255,.117],
        [1.913,3.112,.078],[2.19,2.856,.011]],ink);
      cut([[.639,3.514,.01],[1.132,3.6,.105],[1.662,3.504,.078],[1.978,3.228,.013]],milk);
      for(const v of [-1,1])
        cut([[10.683,2.47+v*.292,.007],[11.44,2.514+v*.766,.087],
          [12.053,2.52+v*1.297,.079],[12.847,2.52+v*1.7,.014]],mix(edge,milk,.35));
      blade([paint(4.021,2.856,-.005),paint(4.327,3.331,-.011),at(-.299,-.304,side*.309-.054),
        at(-.109,-.336,side*.341-.054),at(-.173,-.232,side*.332-.054),paint(4.809,2.748,-.012)],
        at(-.475,-.173,side*.358-.057),'#af7753','#8e5543');
    }
    const crest=[at(-.3,.392,-.058),at(-.037,.533,-.051),at(.042,.613,-.038),at(.162,.469,-.024),
      at(.377,.321,.012),at(.545,.117,.04)];
    for(const d of [-1,1])blade(crest,at(.097,.341,d*.044-.031),green,'#577b6f');
    // 固定在门脸最外侧的弯梁上。左右受力点随削出的肩背定位，绳端没入木坯。
    m.sway=old;
    for(const i of [4,8]){
      const [x,h,,,y]=cuts[i],a=at(x,h-.044,y);
      const b=add(roofAt(.5+x*s/10.58,.994),0,0,-.378);
      beam(m,a,b,.018,'#95785a',M.cloth,.019,5);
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
      else grasses(m,F,p,s,i,'#79a060');
    }
    // 西侧留给园圃和工序。草地中间的动物散步区只留低矮、可穿行的地被。
    const plumes=[];
    for(let i=0;i<482;i++){
      const x=18.61+H(i,919)*24.93,y=17.51+H(i,920)*26.89;
      if(x<21.9&&y<29.83||x<19.031||!inside(x,y,1.28)||hypot(x-F.landmark.u,y-F.landmark.v)<5.631)continue;
      const d=F.dist(x,y);
      if(d<1.176||F.lamps.some(([u,v])=>hypot(x-u,y-v)<.641))continue;
      const p=[x,y,floor(x,y)],near=x<25.14&&y<38.61;
      const roll=H(i,921),patch=sin(.892*x-.53*y)*cos(.336*x+.782*y);
      if(near){
        if(patch>.137)grasses(m,F,p,.224+.213*roll,765+i,'#738f58');
      }else if(patch>.16||d<2.973){
        if(roll>.964&&d>1.777)fern(m,p,.589+.322*H(i,922),i,true);
        else if(roll>.857&&d>1.903){
          const s=.697+.231*H(i,923);
          // 两支开花的苞顶相近时，根茎边的小苗只展叶，避免交错的一团红块。
          if(plumes.some(([u,v,r])=>hypot(u-x,v-y)<.493*(s+r)))grasses(m,F,p,.473*s,i,'#779355');
          else {
            plumes.push([x,y,s]);
            wildflower(m,p,s,938+i,'coffee');
            if(F.lamps.every(([u,v])=>hypot(x-u,y-v)>1.29))parakeetFans(m,p,s,938+i,floor,true);
          }
        }
        else grasses(m,F,p,.337+roll*.79,i,roll>.577?'#5e8c59':'#809653');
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
  // 窗外的堇菜。两枚上瓣稍向后翻，侧瓣前叠，宽下瓣托住花心。
  // 在等比例空间里先向光转头，再抬起花梗。侧面也能读到萼、瓣背和略卷的边。
  function viola(m,p,r,axis,pitch,k,col){
    const x=cos(axis),y=sin(axis),z=sin(pitch),h=cos(pitch);
    const V=[x*h,y*h,z],U=[-y,x,0],W=[-x*z,-y*z,h];
    const at=(u,v,t)=>{
      const d=i=>r*(u*U[i]+v*W[i]+t*V[i]);
      return add(p,d(0),d(1),d(2)*K);
    };
    const N=(u,v,t)=>norm(...V.map((a,i)=>a*t+U[i]*u+W[i]*v));
    const roll=.572*(H(k,31)-.5),ink=mix(col,'#493550',.731),sun=mix(col,'#fff5d5',.337);
    for(const [i,[theta,length,width]] of [[1.061,1,.552],[2.092,.974,.583],[.036,.949,.48],
      [3.039,.971,.461],[4.697,1.007,.661]].entries()){
      const a=theta+roll+.093*(H(k,i)-.5),c=cos(a),s=sin(a),upper=i<2;
      const lift=.032*i,stem=upper?-.132:.073,gain=length*(.941+.123*H(k,i+4));
      const foot=upper?tone(col,.69):ink;
      const petal=(t,u,b,shade)=>{
        const axial=t*gain,bias=u*width;
        return {p:at(c*axial-s*bias,s*axial+c*bias,lift*t+stem*t*t+b),
          n:N(-s*u*.336-c*t*stem,c*u*.336-s*t*stem,1),c:shade};
      };
      const heart=petal(.527,.057,.084,upper?col:mix(foot,col,.826));
      const rim=[petal(.013,0,0,foot),petal(.357,-.768,.037,mix(col,foot,.407)),
        petal(.684,-.937,.1,col),petal(.94,-.635,.058,sun),petal(.992,.042,.081,sun),
        petal(.913,.727,.058,mix(col,sun,.826)),petal(.657,.946,.108,col),
        petal(.352,.796,.053,mix(col,foot,.463))];
      for(let j=0;j<rim.length;j++)tri(m,heart,rim[j],rim[(j+1)%rim.length],M.flat);
    }
    const center={p:at(0,-.021,.197),n:V,c:'#ffdb61'},back={p:at(0,0,-.136),n:V,c:'#415438'};
    for(let i=0;i<8;i++){
      const a=TAU*i/8,b=a+TAU/8;
      const spot=t=>({p:at(.166*cos(t),.151*sin(t),.082),n:V,c:i%3?'#f2b12e':'#ffd766'});
      const A=spot(a),B=spot(b);
      tri(m,center,A,B,M.flat);tri(m,back,B,A,M.flat);
    }
  }
  function sillSprig(m,p,i,k,snow){
    const start=m.w.length,side=H(k,4)-.53;
    const a=1.491+1.336*side,h=.583+.392*H(k,24)-.114*abs(i);
    const tip=xyz(p,a,.135+.019*cos(k),h);
    const leaf=j=>j===3?'#90a457':j%2?'#4f7c56':'#778844';
    for(let j=0;j<8;j++){
      const b=.217+j*2.401+k*.871,l=.196+.112*H(k,j+67);
      const len=sin(b)<-.279?l*.66:l;
      const height=sin(b)>.48&&j<3?-.15+j*.053:.228+.201*H(k,j+17);
      broadLeaf(m,p,b,len,height,len*.461,.174+.131*H(k,j+61),k+j,
        '#273b2e',snow?'#456040':leaf(j),'oval',M.leaf,true);
    }
    if(snow){
      m.stem(p,tip,.016,.011,'#564131',M.bark,4);
      for(let j=0;j<4;j++){
        const node=mid(p,tip,.663+.103*j),q=xyz(node,j*2.41,.068,.056);
        m.stem(node,q,.009,.006,'#693d32',M.bark,3);
        m.ball(...q,.046,.116,j%2?'#bc4a33':'#a93b2e',M.flat,3,6);
      }
    }else{
      const shade=['#705394','#a881ac','#e9c77e','#b9add0','#675394'][i+2];
      for(let j=0;j<3;j++){
        if(j===2&&k%3===1)continue;
        const angle=j===0?1.583+side*.814:1.573+(j===1?.487:-.429)+side*.29;
        const span=j===0?.129:j===1?.249:.341;
        const height=j===0?h+.213:j===1?.302+.224*H(k,j):.089+.265*H(k,j);
        const end=xyz(p,angle,span,height),elbow=xyz(p,angle,.424*span,.655*height+.143);
        const size=(j===0?.151:j===1?.114:.099)*(.914+.183*H(k,97+j));
        const c=j===0?shade:j===1?mix(shade,'#e8dbfa',.51):i%2?'#e8dda9':'#8f7bb4';
        tube(m,[[...p,.018],[...elbow,.014],[...end,.012]],'#50633a',M.leaf,3);
        const lift=j===0?.517+.246*H(k,74):j===1?.347:.061+.182*H(k,59);
        viola(m,end,size,angle,lift,k*17+j,c);
      }
    }
    flex(m,start,p,.441,.137);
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
      // 木箱留在两根窗柱之间。旧铜箍从前板折回端板，窄带和凸钉均有实际木头承托。
      const w=half+.016;
      const boxColor='#81543a',strap='#5f4c43';
      m.box(x-w,y+.229,base-.971,x+w,y+.551,base-.396,'#603e2b',M.plank);
      for(let i=0;i<4;i++){
        const u=x-w+i*.5*w;
        m.box(u+.004,y+.515,base-.958,u+.5*w-.004,y+.582,base-.34,
          mix(boxColor,'#aa7750',H(i,19)*.731),M.plank);
      }
      const rail=base-.342;
      m.box(x-w-.016,y+.202,rail-.049,x+w+.016,y+.611,rail+.092,'#976747',M.plank);
      for(const side of [-1,1]){
        const u=x+side*w,t=x+side*(w-.131);
        m.box(u-.021,y+.205,base-.951,u+.021,y+.577,base-.361,'#795238',M.plank);
        m.box(t-.039,y+.583,base-.959,t+.039,y+.599,base-.376,strap,M.metal);
        for(const h of [base-.824,base-.507])m.disc(t,y+.602,h,.023,'v','#cb9d5c',M.metal,7);
        m.box(t-.078,y+.176,base-1.071,t+.078,y+.556,base-.959,walnut,M.plank);
        beam(m,[t,y+.053,base-1.729],[t,y+.447,base-1.028],.058,walnut);
      }
      // 箍带的端部贴在木板上，沿箱底绕回；只有沿口压在前板上方。
      m.box(x-w-.033,y+.233,base-.957,x+w+.033,y+.593,base-.882,strap,M.metal);
      if(snow)m.box(x-w+.016,y+.252,base-.259,x+w-.016,y+.572,base-.176,'#e2ecef',M.snow);
      // 窗格里的斜铅条只分割上半部，靠下留通透玻璃观察屋内。
      for(const side of [-1,1]){
        const u=x+side*half*.494,h=lerp(base,high,.791);
        const Q=(j,w,t=0)=>[u+cos(j*Math.PI/2)*w,y-.035+t,h+K*sin(j*Math.PI/2)*w];
        for(let j=0;j<4;j++){
          beam(m,Q(j,.353),Q(j+1,.353),.013,'#5f5143',M.metal,.013,5);
          m.tri(Q(j,.318),Q(j+1,.318),Q(j,0),j%2?'#517872':'#88a184',M.glass);
        }
        m.disc(u,y-.006,h,.053,'v','#c8a96d',M.metal,8);
      }
      if(!snow)m.box(x-w+.041,y+.247,base-.257,x+w-.041,y+.547,base-.225,'#443425',M.soil);
      for(let i=-2;i<=2;i++){
        const k=51+i+(x>0?71:0);
        const q=[x+i*w*.379+.044*(H(k,4)-.5),y+.386+.062*H(k,62),base-.258];
        sillSprig(m,q,i,k,snow);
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
    const low=add(p,-.031,.057,-1.396),cord='#b3905c';
    for(const sg of [-1,1])m.stem(add(p,.011*sg,0,0),add(low,.009*sg,0,0),.011,.012,cord,M.cloth,4);
    for(let j=0;j<4;j++){
      const eye=mid(p,low,.058+.312*j),b=j*2.448+sd;
      const knot=add(eye,0,0,-.064);
      beam(m,eye,knot,.046,cord,M.cloth,.041,6);
      for(let i=0;i<3;i++){
        const key=sd*5+j*37+i*7,a=b+2.094*i+.164*(H(key,2)-.42);
        const s=1-.068*j,r=s*(.069+.017*H(key,3)),h=s*(.827+.317*H(key,76));
        const stem=xyz(eye,a,(.119+.032*H(key,5))*s,-.105-.102*H(key,16));
        const neck=xyz(stem,a,.018,-h*.069),bulge=xyz(stem,a,.049,-h*.271);
        const bend=.109*(H(key,22)-.38),curved=j===3?-.066:.032;
        const body=xyz(stem,a,.052,-h*.571,.018),point=xyz(stem,a,curved,-h*.861,bend+.02),tip=xyz(point,a,-.02,-h*.134,.043);
        const ripe=H(key,4),color=ripe>.929?'#d9822f':ripe>.52?'#b93a20':'#97352a';
        tube(m,[[...eye,.013],[...mid(eye,stem,.697),.014],[...stem,.024]],'#787034',M.bark,4);
        tube(m,[[...stem,r*.422,'#75502c'],[...neck,r*.932,tone(color,.836)],[...bulge,r,color],
          [...body,r*.727,tone(color,1.083)],[...point,r*.359,color],[...tip,.005,tone(color,1.134)]],color,M.flat,7,.047,'bud');
        for(let t=0;t<5;t++){
          const u=a+t*1.257;
          m.tri(stem,xyz(neck,u,r*.914),xyz(neck,u+.61,r*1.116,-.061),t%2?'#73642d':'#787132',M.flat);
        }
      }
    }
    for(let i=0;i<3;i++)broadLeaf(m,p,i*2.107,.147,-.174,.061,.086,i+sd,'#50442b','#988447','oval',M.leaf,true);
  }
  // 熏肉干燥后从束口收窄。麻线与凹进去的环共用断面，纵线沿左右两排结点绕回，
  // 斜看时不会悬在肉面外，也不会整圈陷入熏皮。
  function tiedCoppa(m,p,k){
    const n=14,side='#914221',bark='#692d1f',amber='#b05d34',thread='#d3b47e';
    const rows=[[.014,.053],[.133,.121],[.228,.149],[.304,.073],[.474,.169],[.652,.212],
      [.817,.225],[.964,.252],[1.084,.243],[1.226,.267],[1.354,.248],[1.496,.254],
      [1.612,.239],[1.771,.251],[1.914,.219],[2.014,.198],[2.163,.126],[2.226,.041]];
    const shell=[];
    for(let j=0;j<rows.length;j++){
      const [h,r]=rows[j],tie=j>=6&&j<=14&&!(j%2),t=h/2.23;
      const dr=(rows[min(j+1,rows.length-1)][1]-rows[max(j-1,0)][1])/.102;
      const row=[];
      for(let i=0;i<n;i++){
        const a=TAU*i/n+.16*sin(t*3.146),d=r*(1+.036*sin(3*a-t*3.6)+.027*sin(5*a+2*t));
        const x=cos(a),y=sin(a),w=.047*sin(3.941*t)-.01;
        const q=add(p,x*d+w,y*d*.907+.021*t,-h+.023*sin(2*a+.72*j));
        const c=mix(j<4?side:bark,amber,.11+.601*H(k,34+i)+.122*sin(t*5.15+a));
        row.push({p:q,n:norm(x,y/.907,dr),c:tone(c,(tie?.77:1)*(.939+.109*H(k+i,j)))});
      }
      if(j)strip(m,row,shell[j-1],M.flat);
      if(tie||j===3){
        const cord=row.map(b=>[...b.p,.009]);
        tube(m,[...cord.slice(-1),...cord],thread,M.cloth,4);
      }
      shell.push(row);
    }
    for(const j of [0,rows.length-1]){
      const row=shell[j];
      for(let i=1;i<n-1;i++)tri(m,row[0],row[i],row[i+1],M.flat);
    }
    for(const i of [1,5,9,12]){
      const cord=shell.slice(3).map(row=>[...row[i].p,.009]);
      tube(m,cord,thread,M.cloth,4);
    }
    const knot=add(p,0,.057,-.314);
    tube(m,[[...knot,.015],[...add(knot,.063,.067,.007),.021],[...add(knot,.142,.039,-.124),.009]],thread,M.cloth,4);
  }
  // 烟熏肠两端束在同一只铜钩上，弯管沿悬垂方向挠曲，在扎线处收窄。
  function cureLoop(m,p,sd){
    hoop(m,add(p,0,.028,-.108),.084,.018,brass,M.metal,'y',11);
    for(let i=0;i<2;i++){
      const q=add(p,i?.044:-.031,i?-.011:.074,-.184);
      const r=i?.071:.062,a=i?.056:.49,path=[];
      const at=t=>{
        const drop=sin(t*Math.PI),turn=sin(t*TAU);
        const x=(i?.232:.162)*Math.sign(turn)*abs(turn)**.716+.014*sin(3*t*TAU+sd)*drop;
        const slack=i?.021:.144;
        return xyz(q,a,x,-(1.725+.728*i)*drop**.93,slack*drop+.029*cos(t*TAU));
      };
      for(let k=0;k<=26;k++){
        const t=k/26,f=min(1,min(t,1-t)*12+.137),color=i?'#9c412b':'#743324';
        const h=f*(.941+.084*H(sd,k)-.103*(k%6===1));
        path.push([...at(t),r*h,tone(color,.847+.236*H(k,i+sd))]);
      }
      tube(m,path,'#9b4a33',M.flat,7,.033,true);
      for(const t of [.078,.912]){
        const a=at(t),b=at(t+.008);
        beam(m,a,b,r*1.07,ivory,M.cloth,r*1.07,9);
        beam(m,mid(a,b),add(q,0,0,.103),.012,ivory,M.cloth,.012,4);
      }
    }
  }
  // 花托向外，先铺六片浅外瓣，再收成内层漩涡。小花也有可从侧面辨出的弧形萼。
  function hedgeRose(m,p,s,sd,red){
    const dir=sd*.251,petal=mix(red,'#fce2ba',.24),dark=tone(red,.64);
    const P=(t,r,h)=>add(p,s*r*cos(t),s*(h-.209*r*sin(t)),s*K*(r*sin(t)+h*.326));
    for(let j=0;j<5;j++){
      const a=j*TAU/5+dir;
      m.tri(P(a-.645,.363,.075),P(a+.645,.363,.075),P(a,1.04,-.073),'#567145',M.leaf);
    }
    for(let j=0;j<10;j++){
      const a=2.4*j+dir,r=1-j*.071,h=.263+.071*j;
      const center=P(a-.417,.18,.35),left=P(a-.871,r*.664,h-.119),right=P(a+.442,r*.876,h+.079);
      const lobe=P(a-.438,r,h+.263),curl=P(a+.134,r*.981,h+.222);
      const C=mix(petal,red,j*.108);
      m.tri(center,left,lobe,dark,M.flat);
      m.tri(center,lobe,curl,C,M.flat);
      m.tri(center,curl,right,tone(C,.86),M.flat);
      m.tri(lobe,curl,P(a-.191,r*.79,h+.144),mix(C,'#f3c1a0',.37),M.flat);
    }
  }
  // 枝条的叶和花都从同一截面发出，低处压暗，转角留一段没有叶的老藤。
  function eglantine(m,path,sd,n,s,snow){
    tube(m,path,'#544a2b',M.bark,6);
    for(let i=0;i<n;i++){
      const t=(i+.336)*(path.length-1)/n,k=Math.floor(t);
      const root=mid(path[k],path[k+1],t-k),sg=i%2?1:-1;
      const a=1.57+sg*(.458+H(sd,i)*.798),size=s*(.743+.376*H(i,sd));
      const tip=xyz(root,a,size*.564,size*K*(.626*sin(i*1.62)+.215));
      beam(m,root,tip,.014,'#536240',M.leaf,.008,3);
      for(let b=0;b<3;b++){
        const c=mix('#305044','#91a25a',H(sd+b,i)*.779);
        vineLeaf(m,b===0?tip:mid(root,tip,.65),b===0?a:a+(b===1?1.17:-1.17),size*(b===0?1:.718),c,sd+17*i+b,false);
      }
      if(snow){
        if(i%3===0)m.ball(...add(tip,0,.056,.041),size*.337,size*.391,'#c3d7db',M.snow,3,6);
      }else if(H(i+7,sd)>.63){
        const end=add(tip,0,size*.156,.071);
        hedgeRose(m,end,size*(.293+.186*H(sd,i+3)),sd+i,i%3?'#c4766b':'#c88c74');
      }
    }
  }
  function forestWindow(m,p){
    // 内圈用琥珀色和松石色镶片做一枚松果。外圈的矿青花窗由圆弧相交，不再使用图标。
    const at=(t,r,d)=>add(p,r*cos(t),d,K*r*sin(t));
    beam(m,add(p,0,-.164,0),add(p,0,.092,0),1.019,'#483529',M.plank,1.031,32);
    m.disc(...add(p,0,.11,0),.94,'v','#273d41',M.flat,36);
    hoop(m,add(p,0,.119,0),.945,.041,'#b78951',M.metal,'y',36);
    hoop(m,add(p,0,.133,0),.822,.016,'#7f9f85',M.metal,'y',36);
    for(let j=0;j<10;j++){
      const a=(j-2.5)*TAU/10;
      for(const side of [-1,1]){
        const v=(t,r,d)=>at(a+side*t,r,d);
        const base=v(0,.236,.14),tip=v(0,.804,.14),q=v(.228,.48,.14),u=v(.169,.691,.14);
        m.tri(base,q,tip,side===1?'#658376':'#41696c',M.flat);
        m.tri(q,u,tip,side===1?'#96ac8d':'#698e87',M.flat);
        tube(m,[[...base,.019],[...q,.022],[...u,.016],[...tip,.014]],'#4b4030',M.metal,4);
      }
      m.disc(...at(a,.888,.144),.025,'v',brass,M.metal,7);
    }
    m.disc(...add(p,0,.192,0),.384,'v','#486566',M.flat,24);
    hoop(m,add(p,0,.211,0),.384,.031,bronze,M.metal,'y',24);
    for(let j=0;j<5;j++)for(let k=0;k<3+(j%2);k++){
      const h=.221-j*.101,x=(k-1-(j%2)*.5)*(.139-.017*abs(j-2));
      const q=add(p,x,.266+j*.009,h*K);
      m.tri(add(q,-.074,0,.085),add(q,.074,0,.085),add(q,0,.012,-.191),j%2?'#e9be79':'#ce9053',M.metal);
      m.tri(add(q,0,0,.212),add(q,-.074,0,.085),add(q,.074,0,.085),'#976339',M.metal);
    }
  }
  // 檐口向门洞中央拱起。两根挑梁从立柱往外延伸，下方留完整的过门高度。
  function hood(m,d,snow){
    const at=(u,v,h=0)=>[u*(1.992+.196*v),d+.109+v*1.212,
      10.553+1.147*(1-u*u)-1.093*v+.253*v*v+.143*u+h];
    panel(m,(u,v)=>at(2*u-1,v,-.118),18,4,'#674028',M.plank);
    for(const v of [.043,.961]){
      const rib=Array.from({length:19},(_,j)=>[...at(j/9-1,v,-.184),.097]);
      tube(m,rib,'#774b31',M.plank,7,.056,true);
      if(v>.5)tube(m,rib.map(([x,y,z])=>[x,y+.102,z+.001,.021]),'#b99356',M.metal,5);
    }
    for(const side of [-1,1]){
      const x=1.455*side;
      const top=at(side*.677,.946,-.202),post=[x,d+.184,8.993];
      beam(m,[x,d-.124,top[2]],top,.105,walnut);
      arc(m,post,[x,d+.864,top[2]-.116],top,.119,.089,'#7d4a31',M.plank,7,7);
      m.disc(...add(top,0,.073,0),.065,'v',brass,M.metal,8);
    }
    for(let i=0;i<17;i++)for(let j=0;j<4;j++){
      const u=i*2/17-1,r=u+2/17,v=j/4,b=v+.265+.024*H(i,j);
      const A=at(u,v,.047),B=at(r,v,.047),C=at(r,b,.132),D=at(u,b,.132),F=at((u+r)*.5,b+.052,.128);
      const color=mix('#284c4a','#64917b',H(i,j+42));
      m.quad(A,B,C,D,color,M.tile);m.tri(D,C,F,tone(color,.921),M.tile);
      for(const P of [D,C])m.quad(P,F,add(F,0,0,-.161),add(P,0,0,-.161),tone(color,.63),M.tile);
    }
    if(snow)snowCap(m,(u,v)=>at(u*2-1,v,.136),(u,v)=>.13+.117*v+.077*sin(22*u+v*5),21,5);
  }
  // 铁灶向门厅开一面有圆拱和炉箅的炉门。拱脚到烟道砌体有实心的连接。
  function ironStove(m){
    const P=[2.397,-.193,2.219];
    const Q=(x,h,d=0)=>add(P,x,d,h);
    m.box(1.987,-.237,.964,2.811,-.166,2.276,'#383337',M.metal);
    for(let j=0;j<16;j++){
      const at=(u,r,d)=>Q(cos(u*Math.PI/16)*r,sin(u*Math.PI/16)*r*K,d);
      m.tri(P,at(j,.379,.024),at(j+1,.379,.024),'#382d29',M.flat);
      m.quad(at(j,.342,.037),at(j+1,.342,.037),at(j+1,.453,.043),at(j,.453,.043),
        j%2?'#654e42':'#705240',M.metal);
    }
    for(const sg of [-1,1]){
      const x=P[0]+.392*sg;
      m.box(x-.048,-.169,.976,x+.048,-.121,2.234,'#705240',M.metal);
      for(const h of [-.933,-.223,.459]){
        const q=Q(sg*.423,h,.093);
        beam(m,q,add(q,.124*sg,-.042,0),.046,bronze,M.metal,.058,6);
        m.disc(...add(q,0,.039,0),.031,'v',honey,M.metal,7);
      }
    }
    m.box(1.934,-.257,1.029,2.863,-.052,1.302,'#715241',M.metal);
    for(let j=0;j<6;j++){
      const x=(j-2.5)*.117,h=.792*cos(x*3.072);
      const a=Q(x,-.694,.121),b=Q(x,h,.121);
      beam(m,a,b,.017,'#473738',M.metal,.022,5);
      m.disc(...add(a,0,.017,.027),.019,'v','#a17540',M.metal,7);
    }
    for(const h of [-.677,-.062]){
      beam(m,Q(-.379,h,.127),Q(.379,h,.127),.027,'#5d463a',M.metal,.034,6);
    }
    for(let i=0;i<4;i++){
      const c=i%2?'#743e27':'#a45127',v=Q(-.107+.073*i,-.786+.063*i,.072);
      beam(m,add(v,-.176,0,.135*sin(i)),add(v,.165,0,.147*cos(i)),.054,c,M.bark,.068,7);
      m.disc(...add(v,-.124,.02,.092),.026,'v','#d28a4e',M.glow,8);
    }
    // 上沿的台阶托住厚炉板，盘脚落在铸铁圈内。
    m.box(1.731,-1.974,3.657,3.114,-.143,3.833,'#8c7566',M.stone);
    m.box(1.693,-1.984,3.826,3.132,-.113,4.029,'#6b5a52',M.stone);
  }
  // 两处铁炉共用炭火，风门大小和正面方向各异。火根贴炭，腰部偏斜，火尖的光色是连续的。
  function cinders(m,p,t,count=7,scale=1,sideways=false){
    for(let j=0;j<count;j++){
      const a=1.482*j+t*(4.122+.51*H(18,j)),d=(j-(count-1)*.5)*.077*scale;
      const height=scale*(.529+.217*cos(a)+.143*cos(.73*a));
      const N=sideways?[1,0,0]:[0,1,0],depth=.0035*sin(4*j);
      const at=(x,h)=>sideways?add(p,depth,x,h):add(p,x,depth,h);
      let last;
      for(let k=0;k<5;k++){
        const f=k*.25,width=scale*(k===0?.047:k===1?.064:k===2?.043:k===3?.023:.001);
        const x=d+f*scale*(.041*sin(a-f*3.24)+.021*cos(t*3.41+.754*j));
        const y=height*f-.054+.043*cos(a);
        const c=['#f38732','#ffcb69','#ffb044','#f8772b','#a73d23'][k];
        const edge=tone(c,.686+.093*cos(a+f));
        const points=[-1,0,1].map(b=>({p:at(x+b*width,y+.017*f*b),n:N,c:b?edge:c}));
        if(last)for(let i=0;i<2;i++){
          tri(m,last[i],last[i+1],points[i+1],M.glow);
          tri(m,last[i],points[i+1],points[i],M.glow);
        }
        last=points;
      }
    }
  }
  // 壶嘴和热锅的蒸汽很薄。每片汽羽的轮廓完全消隐，抬头靠近炉边也不会看见白色玻璃片。
  function hearthVapour(m,o,q,size){
    const eye=o.viewer||o.player,dx=eye?eye.u-m.ox-q[0]:0,dy=eye?eye.v-m.oy-q[1]:3;
    const side=Math.atan2(dy,dx)+Math.PI*.5,d=hypot(dx,dy);
    if(d<.48||d>11)return;
    const prev=m.sway;
    for(let j=0;j<7;j++){
      const f=(o.t*.612+j/7)%1,a=j*2.38+o.t*1.776;
      const c=add(q,size*f*(.126+.083*cos(a)),size*f*.076*sin(a),size*(.137+1.531*f));
      const r=min(d*.112,size*(.069+.158*f));
      const w=clamp(.739*sin(f*Math.PI)*clamp((d-.48)*2.41)*clamp((11-d)*.517));
      const edge=k=>{
        const b=k*Math.PI/4;
        return xyz(c,side,r*(cos(b)+.36*sin(b)*cos(a)),r*3.17*sin(b));
      };
      m.sway=-997;
      let u=edge(0);
      for(let k=1;k<=8;k++){
        const v=edge(k);
        m.tri(c,u,v,'#f4e7d1',M.glass);
        m.w[m.w.length-3]=-997-w;
        u=v;
      }
    }
    m.sway=prev;
  }
  // 晾架与返台都有可见的底面，承重横枋与立柱相接。横枋外侧留一道编绳经过的浅槽。
  // 木方只设在墙边和原有器具的占地内，门到作业面的过道保持空闲。
  function openRack(m,x,y,w,d,levels,frame,grain,cane=false){
    const top=levels[levels.length-1];
    for(const j of [-1,1]){
      const Y=y+j*(d-.127);
      for(const i of [-1,1]){
        const X=x+i*(w-.103);
        if(cane)beam(m,[X,Y,.11],[X,Y,top-.091],.066,frame,M.plank,.057,7);
        else m.box(X-.053,Y-.058,.105,X+.053,Y+.058,top-.111,frame,M.plank);
        for(const h of levels)turn(m,[X,Y,h-.35],[[.081,-.074],[.088,.034],[.071,.101]],cane?'#b49a68':bronze,cane?M.cloth:M.metal,7,false);
      }
      for(const h of levels)m.box(x-w,Y-.059,h-.316,x+w,Y+.059,h-.123,frame,M.plank);
    }
    const n=cane?8:4;
    for(const z of levels)for(let i=0;i<n;i++){
      const X=x-w+i*2*w/n,c=tone(grain,.91+.134*H(i,z)),L=d+.041*H(13,i);
      if(cane)beam(m,[X+w/n,y-L,z-.129],[X+w/n,y+d,z-.129],.063,c,M.plank,.057,6);
      else m.box(X,y-L,z-.156,X+2*w/n-.009,y+d,z,c,M.plank);
    }
    // 单侧斜撑。另一侧敞开取物。
    const X=x+Math.sign(x)*(w-.103);
    beam(m,[X,y-d+.122,.585],[X,y+d-.108,top-.406],.044,frame,M.plank,.057,5);
  }
  // 细茎都穿过绳结，顶端转到横杆上。只用植物本身的褪色区分刚挂与晾透的叶束。
  // 几根裸茎先束拢，再借重力垂散。叶子沿同一根茎向下卷起，穗和花萼留在最末一节。
  function aromaticSheaf(m,p,sd,s,leaf,bud,large=false){
    const n=large?8:6,glow=mix(leaf,'#dbb772',.398),stem=mix(leaf,'#816043',.54);
    for(let j=0;j<n;j++){
      const k=sd*11+j,theta=j*2.4+sd,r=s*(.083+.079*H(k,13))*(large?1.196:1);
      const start=xyz(p,theta,.022*s,.116*s+.157*H(k,2));
      const joint=xyz(p,theta,.031*s,-.121*s),drop=s*(1.048+.477*H(k,61))*(large?1.129:1);
      const end=xyz(p,theta,r,-drop,.033*s*sin(k));
      const q=mid(joint,end,.493);
      tube(m,[[...start,.011],[...joint,.012],[...end,.006]],stem,M.plank,3);
      const spiked=(sd+j)%3===1,shade=mix(leaf,'#474635',H(k,8)*.533);
      for(let i=0;i<(large?5:4);i++){
        const t=.067+i*(large?.192:.227)+.062*H(k,i);
        const base=mid(joint,end,t),a=theta+(i%2?1:-1)*(.43+.641*H(k,i+81));
        const flat=.64+.326*H(k,i+23),l=s*(large?.204:.135)*(1.153-.373*t)*flat;
        broadLeaf(m,base,a,l,-l*(2.274+.777*H(k,i+17)),l*(.383+.239*H(k,i+52)),l*.379,k*13+i,
          tone(shade,.784),i%2?tone(leaf,.976):mix(glow,leaf,.343),'oval',M.leaf,true);
      }
      if(spiked){
        const crown=mid(q,end,.754),toe=xyz(end,theta,.022*s,-.221*s);
        tube(m,[[...crown,.012],[...end,s*.038,bud],[...mid(end,toe,.544),s*.029,tone(bud,1.181)],
          [...toe,.005,glow]],bud,M.flat,6,.237,'bud');
        for(let i=0;i<3;i++){
          const b=i*2.119+theta,stem=mid(crown,end,.64+.111*i);
          blade(m,stem,b,.046,-.126,.027,.019,i%2?glow:shade,M.flat);
        }
      }
    }
    turn(m,p,[[.052,-.137*s],[.067,-.116*s],[.061,-.069*s],[.064,-.013],[.054,.006]],'#bea06c',M.cloth,7);
    const string=add(p,.019,.043,-.05);
    tube(m,[[...string,.014],[...add(string,.064,.055,.011),.015],[...add(string,.083,.067,-.241),.008]],
      '#d0b077',M.cloth,4);
  }
  function driedSprig(m,p,s,sd,foliage,bud){
    const knot=add(p,0,0,-.659*s);
    const rope=t=>[...add(p,.107*cos(t),.097*sin(t),.045*sin(t)),.012];
    tube(m,[[...knot,.018],rope(0),rope(1.53),rope(3.19),rope(4.75),[...knot,.016]],'#c6aa7e',M.cloth,4);
    aromaticSheaf(m,knot,sd,s,foliage,bud);
  }
  // 仅成垛柴木用等比例截面。细杆原语的竖轴刻度不同，横放时会被压成椭圆，层间漏空。
  function billet(m,a,b,r,c,seed){
    const skin=[];
    tube(m,[[...a,r],[...b,r]],c,M.bark,12,.011,false,skin);
    // 木口外缘沿用树皮最后一圈的原点。晴天心材稍浅，树心偏轴，密年轮随切口轻轻偏折。
    const alongY=a[0]===b[0],grain=mix('#b98256','#d7a874',H(seed,29));
    const center=(x,z,d)=>alongY?add(b,r*x,d,-K*r*z):add(b,d,r*x,K*r*z);
    const point=(j,f,d)=>{
      const t=TAU*j/12,A=f*(1+(1-f)*.08*sin(3*t+seed));
      return center(A*cos(t)+(1-f)*.137*cos(seed),A*sin(t)+(1-f)*.12*sin(seed),d);
    };
    const core=point(0,0,-.006),ring=.478+.161*H(19,seed),centerR=.229+.108*H(seed,32);
    const layers=[[.836,.004,c],[ring,-.001,grain],[ring-.056,-.003,'#815736'],[centerR,-.004,grain]];
    if(r>=.2)layers.push([centerR-.048,-.005,'#895d3d']);
    const N=alongY?[0,1,0]:[1,0,0];
    for(let i=0;i<12;i++){
      const k=(i+1)%12,A=skin[1][i].p,B=skin[1][k].p;
      m.tri(a,skin[0][k].p,skin[0][i].p,c,M.plank);
      const f=.961+(A[2]-b[2])/(K*r)*.121;
      let p=A,q=B;
      for(const [radius,dv,ink] of layers){
        const u=point(i,radius,dv),v=point(k,radius,dv),col=tone(ink,f);
        m.tri(p,q,v,col,M.flat);m.tri(p,v,u,col,M.flat);
        p=u;q=v;
      }
      // 越小的木心，年轮越挨得近，内圈由髓心到边界的色差合画。
      const rim=tone(grain,f*(r<.2?.571:.873));
      m.triN(p,q,core,N,N,N,rim,rim,tone(grain,1.023),M.flat);
    }
  }
  // 林屋案下的盐罐和浅碟。先把一层舂碎的底料留在器皿里，再照堆面的高度嵌入盐晶和椒粒。
  function curingSpice(m,p,r,h,kind){
    const jar=kind==='jar',pepper=kind==='pepper',n=jar?13:pepper?16:15;
    const sand=pepper?'#704836':'#ddcfb3',grain=pepper?'#8a5143':'#f1e5cd';
    if(jar)turn(m,p,[[.326,.711],[.259,.934],[.061,1.126]],sand,M.flat,13);
    else {
      // 外沿压在盘口内侧。顶层以下不重复画几十个完整的小球。
      const center=add(p,0,0,h*.938),q=j=>xyz(p,j*TAU/16,.739*r,h*.556);
      for(let j=0;j<16;j++)m.tri(center,q(j),q(j+1),tone(sand,.94+.055*H(j,n)),M.flat);
    }
    const z=d=>jar?1.126-max(0,d-.061)*.97:h*(.938-.382*d/(r*.739));
    for(let i=0;i<n;i++){
      const a=2.4*i+n,t=r*(.117+.052*H(n,i)),d=r*.573*Math.sqrt(i/n);
      const x=d*cos(a),y=d*sin(a),s=z(d),col=tone(grain,.846+.229*H(i,77));
      const rim=(j,f,u)=>{
        const b=j*TAU/5+a,w=x+t*f*cos(b),v=y+t*f*sin(b);
        return add(p,w,v,z(hypot(w,v))+t*u);
      };
      if(pepper){
        // 顶端的蒂痕压暗。下半边收进粗磨的椒粒里，侧面只露一圈暗红。
        const A={p:add(p,x,y,s+t*1.632),c:tone(col,.716),n:[0,0,1]};
        const edge=j=>({p:rim(j,1,-.46),n:norm(cos(j*TAU/5+a),sin(j*TAU/5+a),.18),c:tone(col,.853)});
        const top=j=>({p:rim(j,.889,1.34),n:norm(cos(j*TAU/5+a),sin(j*TAU/5+a),.797),c:tone(col,1.19)});
        for(let j=0;j<5;j++){
          const L=edge(j),R=edge(j+1),T=top(j);
          tri(m,L,R,T,M.flat);
          tri(m,T,R,top(j+1),M.flat);
          tri(m,A,T,top(j+1),M.flat);
        }
      }else{
        const top=add(p,x+t*.122,y-t*.301,s+t*(.94+H(i,35)*.97));
        for(let j=0;j<5;j++)m.tri(top,rim(j,1,-.489),rim(j+1,1,-.489),tone(col,.92+.148*H(i,j)),M.flat);
      }
    }
  }
  function curingWing(m){
    // 炉火以外的冷边处理盐和香枝。湿木只进外面柴棚，劈开且晾透的柴才收在案下。
    const x=-2.682;
    openRack(m,x,-1.275,.519,1.217,[.827,3.282],'#634537','#9d7151');
    for(let j=0;j<3;j++)for(let i=0;i<4-j;i++){
      const cy=-2.094+(i+j*.5)*.322,cz=1.215+j*.673;
      billet(m,[-3.006+.023*H(i,21),cy,cz],[-2.29+.085*H(i,j),cy,cz],.161,
        j%2?'#82614c':'#644435',31+7*j+i);
    }
    const salt=[x,-1.834,3.282];
    turn(m,salt,[[.23,0],[.301,.084],[.393,.862],[.405,.994,'#9a6952'],[.357,1.016],[.317,.632]],'#735156',M.flat,13);
    curingSpice(m,salt,.368,1.126,'jar');
    beam(m,add(salt,-.069,-.084,1.01),add(salt,-.302,-.26,1.664),.044,oak,M.plank,.041,6);
    saucer(m,[x,-.791,3.282],.324,.311,'#597473','#dfbf8a');
    curingSpice(m,[x,-.791,3.282],.324,.311,'pepper');
    for(const y of [-2.523,.145])beam(m,[-3.429,y,8.429],[x,y,8.429],.07,'#55403b');
    beam(m,[x,-2.546,8.429],[x,.211,8.429],.061,'#6d543d');
    for(let k=0;k<4;k++)driedSprig(m,[x,-1.424+.458*k,8.492],1.036+.173*sin(k*1.73),61+k,
      k===1?'#788251':'#85835c',k===2?'#9d4b47':'#a68055');
    // 铜锅前的耐火砖接到烟道。铁支架托住前沿，烟灰集中在收烟的内侧。
    // 炉侧待用的炊具从左依次是小汤勺、漏勺和铲。底端错开，取用时能绕过锅柄。
    const rail=6.872;
    for(const v of [.112,1.749])beam(m,[3.31,v,rail],[3.042,v,rail],.052,iron,M.metal);
    beam(m,[3.042,.083,rail],[3.042,1.798,rail],.042,walnut,M.plank);
    for(let i=0;i<3;i++){
      const a=.42+.494*i,z=rail-2.01+.49*sin(i*2.97+.717);
      const tip=[2.979,a,z],mt=i===1?iron:copper;
      hoop(m,[3.036,a,rail],.089,.021,brass,M.metal,'y',9);
      beam(m,[3.038,a,rail-.078],[3.013,a,rail-.701],.051,oak,M.plank,.049,7);
      beam(m,[3.013,a,rail-.681],tip,.023,mt,M.metal,.041,6);
      if(i===2){
        const f=(y,h)=>[2.979+h*.094,a+y,z+h];
        m.quad(f(-.141,-.547),f(.141,-.547),f(.086,.033),f(-.086,.033),mt,M.metal);
        beam(m,f(-.135,-.546),f(.135,-.546),.017,brass,M.metal);
      }else{
        const center=add(tip,-.012,0,-.291);
        const rim=t=>[2.967,a+.146*cos(t),z-.291+.329*sin(t)];
        for(let k=0;k<13;k++)m.tri(add(center,.081,0,0),rim(k*TAU/13),rim((k+1)*TAU/13),mt,M.metal);
        for(let k=0;k<13;k++)beam(m,rim(k*TAU/13),rim((k+1)*TAU/13),.009,brass,M.metal,.009,4);
        if(i===1)for(let k=0;k<6;k++){
          const t=TAU*k/6;
          m.disc(2.997,a+.071*cos(t),z-.291+.166*sin(t),.019,'u','#302929',M.flat,6);
        }
      }
    }
    for(const y of [-.976,-.276]){
      beam(m,[3.313,y,6.66],[1.823,y,7.45],.042,iron,M.metal);
      beam(m,[3.297,y,7.454],[1.691,y,7.454],.057,iron,M.metal);
    }
    const skirt=(x,y)=>[x,y,7.522],top=(x,y)=>[x,y,9.841];
    for(const [a,b,c,d] of [[skirt(1.658,-1.871),skirt(1.658,-.148),top(2.31,-.926),top(2.31,-1.871)],
      [skirt(1.658,-.148),skirt(3.343,-.148),top(3.343,-.926),top(2.31,-.926)]]){
      m.quad(a,b,c,d,'#8f5844',M.metal);
      m.quad(a,b,mid(b,c,.112),mid(a,d,.112),'#68443b',M.metal);
      beam(m,a,b,.056,'#a87551',M.metal,.048,6);
      for(let i=1;i<=4;i++){
        const p=mid(mid(a,d,.063),mid(b,c,.063),i*.198);
        m.ball(...p,.029,.068,'#b3825a',M.metal,3,5);
      }
    }
  }
  function airingWing(m){
    // 下层沥水，上层以细竹离缝摊放刚摘的叶子。右后角留一只封好的发酵瓮。
    // 前缘两根竹子的半圆凹面在抬头和俯看时都能辨认，接住屋面落水。
    openRack(m,2.593,.712,.638,1.369,[1.075,3.567],'#765136','#b78a56',true);
    for(let i=0;i<3;i++){
      const p=[2.55,-.124+.806*i,3.592],c=i===2?'#95624b':'#738450';
      turn(m,p,[[.292,0],[.348,.038],[.393,.272],[.378,.318],[.343,.127],[.013,.056]],'#ae7d49',M.pthatch,14);
      for(let j=0;j<8;j++){
        const a=j*2.4+i,root=xyz(p,a,.044,.084);
        blade(m,root,a,.274,.188+.161*H(j,i),.093,.188,tone(c,1.136-.242*H(j,54)),M.flat);
      }
      if(i<2)seeds(m,add(p,0,0,.247),.129,.212,i===1?'#ad5845':'#ce9150',11+i,9);
    }
    for(const [y,r,h,col] of [[-.193,.312,.683,'#795544'],[.612,.356,1.034,'#596960'],[1.494,.331,.88,'#906446']]){
      turn(m,[2.52,y,1.075],[[r*.642,0],[r,.306],[r*.91,h*.744],[r*.64,h*.82],[r*.69,h]],col,M.flat,10);
      turn(m,[2.52,y,1.075+h],[[r*.73,0],[r*.74,.078],[r*.136,.201]],'#b48957',M.plank,10);
    }
    for(const y of [-.49,1.864]){
      beam(m,[3.386,y,3.99],[3.386,y,7.871],.049,oak);
      beam(m,[3.386,y,6.061],[2.724,y,7.71],.037,oak);
      beam(m,[3.386,y,7.681],[2.595,y,7.71],.049,oak);
    }
    beam(m,[2.663,-.529,7.71],[2.663,1.969,7.71],.051,'#694633');
    for(let k=0;k<4;k++)driedSprig(m,[2.663,-.264+.623*k,7.746],.835+.243*H(6,k),28+k,
      k<2?'#647452':'#856b4b',k===1?'#89534e':'#c18455');
    const lip=(y,t)=>[4.533+.203*cos(t),y,9.751-.176*y-.423*sin(t)];
    for(let i=0;i<8;i++){
      const a=i*Math.PI/8,b=(i+1)*Math.PI/8;
      m.quad(lip(-2.94,a),lip(-2.94,b),lip(3.136,b),lip(3.136,a),i<4?'#705038':'#937049',M.plank);
    }
    for(const y of [-2.74,0,2.74]){
      const q=lip(y,1.57);
      beam(m,[3.319,y,q[2]-1.272],q,.062,'#856243');
      beam(m,q,[3.325,y,q[2]],.061,'#95704d');
      for(const t of [0,3.14159])beam(m,lip(y,t),[3.319,y,11.391],.021,'#bc9a71',M.cloth,.021,4);
    }
  }
  // 贴着熏灶的墙要常擦，木护墙在这里收口。灰釉砖上的蕨纹沿泥缝断开，近烟道一侧稍深。
  function smokeTiles(m){
    m.box(-.184,-2.657,3.762,2.248,-2.605,6.206,'#897162',M.stone);
    const N=[0,1,0];
    for(let i=0;i<6;i++)for(let j=0;j<3;j++){
      const x=-.179+i*.403,z=3.81+j*.785;
      const lift=(H(i,8+j)-.5)*.016,wear=H(i+113,j+9);
      const q=(u,v,d=0)=>[x+u*.393,-2.59+lift+d,z+v*.761];
      const A=q(.019,.017),B=q(.991,.008),C=q(.975,.991),D=q(.016,.981);
      const body=mix('#c4ae87','#9a826c',clamp(i*.091+j*.062+wear*.23));
      const glaze=mix(body,'#789586',.169+.329*wear);
      const a=tone(glaze,.844+H(i+1,j)*.136),b=tone(glaze,.976+.084*H(i,j+16));
      m.triN(A,B,C,N,N,N,a,glaze,b,M.stone);
      m.triN(A,C,D,N,N,N,a,b,glaze,M.stone);
      m.quad(D,C,q(1,1,-.026),q(0,1,-.026),tone(body,1.065),M.stone);
      m.quad(A,D,q(0,1,-.026),q(0,0,-.026),tone(body,.769),M.stone);
      // 老窑砖上的釉花是烧入的，始终贴住砖面，不再浮一层装饰牌。
      if(i===5||i===0)continue;
      const tip=[0,2.91,1.647,2.62,2.191][i],sgn=i%2?1:-1;
      if(j>tip)continue;
      const finish=clamp(tip-j),ink=mix('#3d594c','#91663e',i%2?.053:.523);
      const stem=(t,w=0)=>q(.5+.139*sin((j+t)*2.27+i)+w,.021+.942*t,.0038);
      for(let k=0;k<7;k++){
        const t=k/7*finish,u=(k+1)/7*finish;
        const w=.023-.016*((j+t)/tip);
        m.quad(stem(t,-w),stem(t,w),stem(u,w),stem(u,-w),ink,M.flat);
      }
      if(finish>.52)for(let k=0;k<(finish<1?2:4);k++){
        const t=.027+.169*k,sg=(k%2?1:-1)*sgn;
        const end=q(.5+(.31+.137*H(k+i,j))*sg,t+.184+.174*H(i-k,4+j),.004);
        const root=stem(t),ridge=mid(root,end,.45);
        const A=add(ridge,-.004*sg,0,.073+.031*H(4*k,j)),B=add(ridge,.024*sg,0,-.043);
        m.tri(root,A,end,tone(ink,1.184),M.flat);
        m.tri(root,end,B,tone(ink,.907),M.flat);
      }
      if(finish<1){
        const bud=stem(finish),c=sgn>0?'#a86e3a':'#b88051';
        for(let k=0;k<6;k++){
          const at=a=>add(bud,.028*cos(a*TAU/6),.004,.061*sin(a*TAU/6));
          m.tri(bud,at(k),at(k+1),k<3?c:tone(c,.85),M.flat);
        }
      }
    }
    m.box(-.199,-2.656,6.159,2.26,-2.55,6.272,'#754537',M.stone);
    m.box(-.185,-2.566,6.212,2.241,-2.541,6.242,'#c29461',M.stone);
  }
  function smokehouse(m,o){
    const w=3.46,d=2.83,eave=10.89,crest=-.54;
    chalet(m,w,d,eave,'#dfc49d','#5d3f31',false,o.snowy);
    pitched(m,w,d,eave,19.7,crest,['#326866','#385b61','#407775','#497572'],'#dfc8a3',walnut,o.snowy);
    // 菱窗及松枝铜徽。半檐向前挑出，偏轴烟道与偏轴屋脊互相平衡。
    forestWindow(m,[crest,d+.157,14.836]);
    hood(m,d,o.snowy);
    for(const side of [-1,1]){
      const p=[side*1.45,d+.04,8.91];
      beam(m,p,add(p,0,.57,.11),.049,bronze,M.metal);
      pendant(m,add(p,0,.51,-1.22),p[2]+.1,bronze,'#ffe29c',.81);
      const e=side*w;
      // 梁底的椽头横向出挑，四角木栓与下沿的手刻接缝交错。
      for(let i=0;i<5;i++){
        const t=.319+i*.172,u=lerp(crest,e,t),z=lerp(19.7,eave,t);
        const q=[u,d+.123,z-.531];
        beam(m,q,add(q,0,.522,0),.093,'#633b27',M.plank,.136,8);
        beam(m,add(q,0,.463,0),add(q,0,.627,0),.147,oak,M.plank,.123,8);
        m.disc(...add(q,0,.633,0),.041,'v','#9f7549',M.metal,8);
      }
      const post=[e,d+.191,8.649];
      const paths=side<0
        ?[[...add(post,-.054,.02,-7.624),.101],[...add(post,-.213,.075,-5.423),.086],
          [...add(post,.019,.112,-1.44),.061],[...add(post,-.229,.572,.808),.043],
          [...add(post,-.116,.594,1.306),.038],[...add(post,.606,.593,4.302),.034],
          [...add(post,1.179,.61,5.452),.011]]
        :[[...add(post,.065,.011,-5.069),.064],[...add(post,.126,.119,-.581),.056],
          [...add(post,-.677,.024,.634),.025],[...add(post,-1.267,.041,.436),.012]];
      eglantine(m,paths,side<0?219:202,side<0?25:14,.418,o.snowy);
      const sill=[side*2.466,d+.412,3.486];
      for(let i=0;i<4;i++){
        const root=add(sill,.389*i-.591+.061*H(i,side),.103,.037);
        vineLeaf(m,root,1.491+sin(i+side)*.4,.322+.145*H(i,47),i%2?'#435939':'#5c7244',321+i,false);
      }
      if(side>0)eglantine(m,[[...add(sill,.79,.106,.041),.037],[...add(sill,.354,.177,-.175),.037],
        [...add(sill,.099,.227,-.557),.028],[...add(sill,-.484,.289,-.882),.026],
        [...add(sill,-.553,.156,-1.443),.014]],726,9,.261,o.snowy);
      for(let j=0;j<2;j++)for(let i=0;i<3;i++){
        const x=side*(1.657+i*.559),h=.049+j*.654;
        m.box(min(x,x+side*.531),d+.044,h,max(x,x+side*.531),d+.117+.086*H(i,j),h+.631,
          i===j?'#87705c':'#aa9280',M.stone);
      }
    }
    // 从右侧炉座一直砌到屋脊以上，叠木靠墙，木纹切口朝外。
    for(let i=0;i<11;i++){
      const dx=i%2?.07:0;
      if(i<2||i>4){
        m.box(2.28-dx,-2.16,i*1.77,3.39+dx,-.91,i*1.77+1.78,i%2?'#9e7254':'#b98b68',M.stone);
        continue;
      }
      // 炉背补砖和烟灰只到罩内，外部烟囱仍用原来的整块石头。
      m.box(2.316,-2.16,i*1.77,3.39,-.954,i*1.77+1.78,'#59473f',M.flat);
      for(let j=0;j<3;j++){
        const shift=(i+j)%2,z=i*1.77+j*.59;
        const brick=ix=>mix(['#94604a','#84604e','#b17d55','#a16952'][(j+ix+i)%4],'#443630',.13+.36*Math.min(1,Math.max(0,(z-4.57)*.457)));
        for(const side of [0,1]){
          const span=side?1.041:1.257,segments=shift===side?[0,.419*span,span]:[0,.247*span,.754*span,span];
          for(let k=1;k<segments.length;k++){
            const a=segments[k-1]+.009,b=segments[k]-.009;
            const d=H(i*3+j,k+31*side)*.026;
            if(side)m.box(2.322+a,-1.064,z+.017,2.322+b,-.914+d,z+.576,brick(k),M.plaster);
            else m.box(2.279-d,-2.16+a,z+.017,2.337,-2.16+b,z+.576,brick(k+1),M.plaster);
          }
        }
      }
    }
    m.box(2.1,-2.32,19.45,3.58,-.79,19.91,'#7a604e',M.stone);
    for(const x of [2.34,3.22])beam(m,[x,-1.51,19.75],[x,-1.51,20.88],.09,bronze,M.metal);
    m.gable(2.09,-2.31,3.59,-.79,20.79,.96,'u','#386666',M.tile,.18);
    // 柴垛离开湿地面一点，垫木横穿下层的四段木材，两端的止木在外侧收口。
    for(const y of [.553,1.514]){
      m.box(3.616,y-.091,-.077,5.253,y+.091,.13,'#664637',M.plank);
      for(const x of [3.606,5.237])m.box(x-.052,y-.104,-.079,x+.052,y+.104,.633,'#654534',M.plank);
    }
    for(let j=0;j<3;j++)for(let i=0;i<4-j;i++){
      const x=3.85+(i+j*.5)*.382,z=.587+j*.791;
      billet(m,[x,.23+.082*H(j,i),z],[x,1.812+.109*H(i+8,j),z],.192,'#775034',i+7*j);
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
    smokeTiles(m);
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
    curingSpice(m,[.53,-1.98,3.53],.319,.512,'salt');
    beam(m,[-2.91,-1.99,9.25],[1.49,-1.99,9.25],.076,walnut);
    for(const x of [-2.81,1.385]){
      beam(m,[x,-2.68,9.25],[x,-1.916,9.25],.086,bronze,M.metal);
      beam(m,[x,-2.67,8.18],[x,-2.041,9.22],.047,bronze,M.metal);
      m.disc(x,-1.894,9.25,.064,'v',brass,M.metal,9);
    }
    for(let j=0;j<6;j++){
      const p=[j===5?1.124:-2.44+j*.684,-1.98,j===5?8.948:8.67-H(j,8)*.74];
      hoop(m,[p[0],-1.98,9.201],.125,.022,brass,M.metal,'x',12);
      beam(m,p,[p[0],p[1],9.04],.021,honey,M.cloth);
      if(j===5)continue;
      if(j===2)pepperBraid(m,p,82);
      else if(j===4)cureLoop(m,p,319);
      else if(j===1)tiedCoppa(m,p,148);
      else aromaticSheaf(m,p,j,1.062,j===0?'#859150':'#557748',j?'#896486':'#b39156',true);
    }
    m.box(1.76,-1.97,.14,3.04,-.194,4.03,'#6a5851',M.stone);
    ironStove(m);
    m.box(1.67,-1.968,3.97,3.13,-.115,4.22,iron,M.metal);
    // 烟道向屋内最前端在 y=-.91，铜锅与灶圈都留在炉板前半。
    const stove=[2.129,-.502,4.228];
    // 两道炉圈。后侧方框支住灶板的空面，烧黑一侧的炉眼收在锅下。
    const trivet=[2.006,-1.284,4.239];
    for(const r of [.178,.264])hoop(m,trivet,r,.024,iron,M.metal,'z',15);
    turn(m,trivet,[[.169,0],[.173,.019]],'#403733',M.flat,12);
    for(let i=0;i<5;i++){
      const a=i*TAU/5;
      beam(m,xyz(trivet,a,.091,.036),xyz(trivet,a,.256,.036),.022,bronze,M.metal,.024,5);
    }
    // 退火盘沿几次打磨的暗圈，锅底积炭，盛汤的内壁仍留着清亮的红铜色。
    const scorch='#483735';
    hoop(m,stove,.327,.028,scorch,M.flat,'z',20);
    hoop(m,stove,.368,.009,'#836654',M.metal,'z',20);
    for(let j=0;j<10;j++){
      const k=j*2.362,r=.313+.058*H(j,29);
      hoop(m,add(stove,0,0,.006),r,.005,j%2?'#ac8052':scorch,M.flat,'z',3,k,k+.176+.351*H(19,j));
    }
    turn(m,stove,[[.151,-.011],[.157,.072],[.216,.141,scorch],[.265,.245,'#854d33'],[.321,.475,copper],
      [.333,.538,'#ba8250'],[.337,.583,brass],[.33,.604,'#edca87'],[.308,.591,copper],
      [.286,.42,'#a86843'],[.25,.294,'#8f5235'],[.151,.164,'#764531']],scorch,M.metal,20);
    beam(m,add(stove,.301,.088,.511),add(stove,.461,.139,.55),.047,brass,M.metal);
    beam(m,add(stove,.441,.135,.55),add(stove,.906,.281,.604),.054,oak,M.plank,.061,8);
    turn(m,add(stove,0,0,.296),[[.253,0],[.271,.068],[.247,.075,'#de8e54'],[.209,.066,'#bf793e']],'#ae6339',M.flat,18);
    for(let i=0;i<7;i++){
      const p=xyz(stove,i*2.414,Math.sqrt(i)*.061,.374);
      m.ball(...p,.032+.018*H(17,i),.053,i%2?'#a33e29':'#e7bd76',M.flat,3,7);
      blade(m,add(p,-.028,.016,.016),i*1.618,.073,.052,.043,.018,i%3?'#809252':'#69733c');
    }
    for(let i=0;i<5;i++){
      const p=xyz(stove,i*2.054,.189,.371);
      hoop(m,p,.016+.014*H(i,22),.005,'#edca7b',M.flat,'z',7);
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
    curingWing(m);
    hungLamp(m,'forest',10.72,copper);
  }
  function orchid(m,p,s,red,sd){
    // 两片宽侧翼、三片萼、下面卷起的唇瓣。花中心向迎光的一边歪。
    const tilt=(H(sd,7)-.5)*.56;
    const at=(a,r,d,w=0)=>add(p,s*(cos(a+tilt)*r-sin(a+tilt)*w),
      d*s,K*s*(sin(a+tilt)*r+cos(a+tilt)*w));
    const base=tone(red,.54),light=mix(red,'#f1dcac',.418);
    for(let j=0;j<5;j++){
      const a=j<3?1.57+j*TAU/3:j===3?.246:2.896,r=j<3?1:.958,w=j<3?.246:.517,z=j<3?.126:.327;
      const root=at(a,.083,.021),tip=at(a,r,z*.698),M0=at(a,r*.634,z*.473);
      for(const sign of [-1,1]){
        const A=at(a,r*.503,z,w*sign),B=at(a,r*.812,z+.06,w*sign*.733);
        m.tri(root,A,M0,sign<0?red:base,M.flat);
        m.tri(A,B,M0,j<3?red:light,M.flat);
        m.tri(B,tip,M0,light,M.flat);
      }
    }
    m.tri(at(-1.57,.163,.238,-.34),at(-1.57,.163,.238,.34),at(-1.57,.452,.545),'#9a4657',M.flat);
    m.tri(at(-1.57,.432,.452,-.32),at(-1.57,.432,.452,.32),at(-1.57,.098,.584),'#d89754',M.flat);
    m.ball(...at(0,0,.364),s*.183,s*.384,'#f9db91',M.flat,3,5);
  }
  function plantain(m,p){
    // 每组香蕉展开成扇，不沿轴心排成一圈。下层果梗绕向背面，相邻两组在空隙间朝上生长。
    const stalk=[[-.031,0,.291,.066],[-.018,.014,.015,.101],[-.106,.039,-.584,.093],
      [-.113,.078,-1.223,.079],[-.067,.139,-1.839,.073],[.023,.165,-2.205,.056],[.092,.142,-2.501,.044]];
    const axis=stalk.map(([x,y,z,r])=>[...add(p,x,y,z),r]);
    tube(m,axis,'#757338',M.flat,7,.042,true);
    for(let i=0;i<4;i++){
      const q=axis[i+1],n=i<2?6:5;
      for(let j=0;j<n;j++){
        const d=j/(n-1)-.5,a=[-.117,3.009,.336,3.476][i]+d*(n-1)*.511+.033*H(j,i);
        const s=1.071-.051*i+.109*H(11+j,i)-.131*abs(d),tilt=(H(i,j+53)-.46)*.234;
        const fruit=mix('#e8c470','#86a15a',i*.216+.141*H(i,j));
        const at=(r,h,w,c)=>[...xyz(q,a,s*r,s*(h+r*tilt),.075*r*r*sin(j+i)),w*s,c];
        const peel=[];
        tube(m,[at(.059,-.024,.011,'#7d833f'),at(.154,-.119,.029),at(.245,-.159,.048),
          at(.352,-.104,.071),at(.444,.054,.082),at(.508,.278,.076),at(.537,.511,.066),
          at(.547,.731,.047,tone(fruit,.961)),at(.545,.819,.022,tone(fruit,.819)),
          at(.543,.869,.013,'#825132')],fruit,M.flat,6,.021,false,peel);
        // 果身和果趾不动，两个近乎平的六边形端面从边缘剖分，省给下方苞片。
        for(const end of [0,peel.length-1]){
          const ring=peel[end];
          for(let k=1;k<5;k++)m.tri(ring[0].p,ring[end?k:k+1].p,ring[end?k+1:k].p,
            end?'#825132':'#7d833f',M.flat);
        }
      }
    }
    // 绳上吊的是一整穗，捆绳坐在两道叶鞘上。穗底保留未展的花心和弯回的紫红苞片。
    for(let j=0;j<2;j++)turn(m,add(p,-.026,0,.09+j*.083),[[.099,-.039],[.107,.004],[.096,.043]],
      j?'#ab8450':'#c69d65',M.cloth,7,false);
    const bud=axis[6];
    // 贴紧的内苞有蜡粉和细长浅脉。下半部旋拢，接缝向底端汇合，避免几层尖片互相穿出。
    const ovate=[
      [.009,-.972,'#6f324b'],[.052,-.856,'#81415b'],[.116,-.623,'#985d70'],
      [.151,-.428,'#aa777e'],[.155,-.321,'#af7b84'],[.132,-.177,'#a76472'],
      [.078,-.058,'#844359'],[.037,.019,'#6a3845']
    ];
    let lower;
    for(let i=0;i<ovate.length;i++){
      const [R,z,base]=ovate[i],band=[],u=1-i/7;
      const [r0,z0]=ovate[max(0,i-1)],[r1,z1]=ovate[min(7,i+1)];
      for(let j=0;j<18;j++){
        const fold=j%6,furrow=fold===0,edge=fold===1;
        const a=j*TAU/18-.053+.25*u+.426*u*u;
        const r=R*(furrow?.924:1+.013*sin(9*j));
        const b=a+(edge?-.187:fold===5?.136:0);
        const c=tone(base,(furrow?.667:edge?1.196:.991)+.077*cos(a*5+u));
        const p=add(bud,.029*u*u+r*cos(b),-.017*u+r*sin(b),z);
        const n=norm(cos(b+.078*(fold-2.94)),sin(b+.078*(fold-2.94)),K*(r0-r1)/(z1-z0));
        band.push({p,c,n});
      }
      if(lower){
        strip(m,lower,band,M.flat);
        if(i>=2&&i<=6)for(let j=0;j<18;j+=6){
          const L=lower[j],B=band[j+1],R=lower[j+1];
          const lip=(a,b,f,d)=>({p:mid(a.p,b.p,f).map((v,k)=>v+.002*B.n[k]),n:B.n,c:tone(B.c,d)});
          tri(m,L,lip(R,L,.569,1.14),B,M.flat);
        }
      }
      if(!i||i===7)for(let k=1;k<17;k++)
        m.tri(band[0].p,band[k].p,band[k+1].p,base,M.flat);
      lower=band;
    }
    // 外苞从花轴剥开，叶面纵向反卷，深红内侧翻向外，细薄的唇边再卷回。
    const lift=(a,n,path,shade)=>{
      const mesh=[];
      for(let j=0;j<path.length;j++){
        const [r,z,w,cup,bend,color]=path[j],row=[];
        for(let i=0;i<=n;i++){
          const t=i*2/n-1,f=t*t,v=j/(path.length-1);
          const b=a+.19*v+.078*t*v;
          const p=xyz(bud,b,r-cup*f,z+bend*f+w*t*(.184+.238*v),w*t);
          const c=tone(color,shade*(1.003-.114*f+.083*cos(t*9)+.104*abs(t)**5));
          row.push({p,c});
        }
        mesh.push(row);
      }
      const T=(a,b)=>[b.p[0]-a.p[0],b.p[1]-a.p[1],(b.p[2]-a.p[2])/K];
      for(let j=0;j<mesh.length;j++)for(let i=0;i<=n;i++){
        const row=mesh[j],q=row[i];
        const da=T(row[max(0,i-1)],row[min(n,i+1)]);
        const db=T(mesh[max(0,j-1)][i],mesh[min(mesh.length-1,j+1)][i]);
        q.n=norm(...cross(db,da));
        if(j&&i){
          const prev=mesh[j-1];
          tri(m,prev[i-1],row[i-1],q,M.flat);
          tri(m,prev[i-1],q,prev[i],M.flat);
        }
      }
    };
    lift(1.171,7,[
      [.028,.049,.045,.016,-.044,'#673347'],[.069,.026,.101,.041,-.063,'#8e3b4c'],
      [.114,.018,.136,.082,-.051,'#b44751'],[.193,.073,.177,.121,-.078,'#ac3749'],
      [.258,.176,.181,.109,-.12,'#923446'],[.29,.283,.163,.067,-.14,'#923342'],
      [.283,.364,.122,.046,-.102,'#be535d'],[.264,.408,.088,.029,-.078,'#d07873'],
      [.244,.417,.065,.016,-.066,'#c77c7a'],[.227,.403,.047,.009,-.042,'#ae6d73'],
      [.218,.384,.028,.005,-.025,'#804355'],[.217,.372,.007,.001,-.004,'#74374c']
    ],1);
    lift(-.927,5,[
      [.026,.034,.033,.012,0,'#643549'],[.089,-.026,.093,.053,-.084,'#813b51'],
      [.158,-.12,.129,.087,-.103,'#954358'],[.204,-.263,.116,.069,-.072,'#a44c5b'],
      [.259,-.322,.097,.036,-.032,'#ac585d'],[.286,-.313,.059,.023,.008,'#bc7069'],
      [.297,-.282,.023,.016,.005,'#d38882'],[.293,-.255,.004,.001,0,'#a95c6b']
    ],.954);
    // 同一苞腋的小花展成弯弧，附着端隐入苞基。粉红管口张开浅黄裂瓣，花托不悬空。
    for(let i=0;i<7;i++){
      const t=i-3,a=.529+t*.304,h=H(i,96);
      const len=.281-.006*t*t+.021*sin(i*2.711)+.059*h,tilt=.004*sin(1.461*i);
      const at=(r,z,w,u,c)=>[...xyz(bud,a,r,.025-z*len,w),u,c];
      const cream=mix('#fee3a1','#f4c17f',h);
      const rose=mix('#953549','#db7c7b',.127+h*.664);
      const rim=at(.201,.937,tilt,.019+.002*sin(i),cream),skin=[];
      tube(m,[at(.056,.02,0,.008,'#e6b086'),at(.095,.195,0,.013,'#e6a187'),
        at(.163,.574,tilt*.39,.022,rose),at(.189,.881,tilt,.019,'#ecaca0'),rim],
        cream,M.flat,5,0,false,skin);
      // 花筒和唇瓣共边。花口收拢，略偏翘的一边留下短小的蜜色蕊尖。
      const edge=skin[4],front=norm(cos(a),sin(a),-.753);
      const cup=edge.map((q,j)=>{
        const r=.614+.193*sin(j*5+i*.477),end=mid(rim,q.p,r);
        const p=xyz(end,a,.012+.006*h,-.018-.027*H(j,i),.004*cos(i+j));
        return {p,c:tone(cream,.966+.121*sin(j+i)),n:norm(...mid(q.n,front,.5))};
      });
      strip(m,edge,cup,M.flat);
      const eye={p:xyz(rim,a,.013,-.039),c:tone(cream,.944),n:front};
      for(let j=0;j<5;j++)tri(m,cup[j],cup[(j+1)%5],eye,M.flat);
      const seed=xyz(rim,a,.017,-.045-h*.016,.003*sin(i));
      m.tri(eye.p,cup[2].p,seed,cream,M.flat);
      m.tri(eye.p,seed,cup[3].p,tone(cream,.875),M.flat);
    }
  }
  function orchidRack(m,p,sd){
    const basket=add(p,0,0,-1.768);
    for(let i=0;i<3;i++)beam(m,p,xyz(basket,i*TAU/3,.483,.167),.017,'#a68a58',M.cloth,.021,4);
    turn(m,basket,[[.178,-.72],[.281,-.547],[.484,.049],[.493,.148],[.479,.197]],'#84553a',M.plank,13);
    for(let j=0;j<6;j++)hoop(m,add(basket,0,0,-.531+.128*j),.317+.036*j,.02,honey,M.cloth,'z',13);
    for(let j=0;j<17;j++){
      const A=j*2.399,P=xyz(basket,A,.309,.214);
      const leaf=mix('#46715c','#78914a',H(j,sd));
      blade(m,P,A,.315+H(sd,j)*.412,H(j,sd)*1.617-.292,.141,.618,leaf);
      if(j%2===0)vineLeaf(m,xyz(basket,A,.46,.038),A,.515,leaf,131+j,true);
    }
    for(let j=0;j<5;j++){
      const a=.279+j*.734,root=xyz(basket,a,.292,.178),V=xyz(root,a,.536,1.466),end=xyz(root,a,.638,.873+H(j,sd));
      arc(m,root,V,end,.021,.01,'#588458',M.leaf,5,5);
      orchid(m,end,.273+.041*H(sd,j),j%2?'#ba808e':'#dfa694',j+sd);
    }
    for(let i=0;i<9;i++){
      const a=i*2.4,root=xyz(basket,a,.437,-.097),v=xyz(root,a,.268,-.461),q=xyz(root,a,.261,-1.14-H(i,sd)*1.35);
      const l=arc(m,root,v,q,.023,.012,'#556944',M.leaf,5,6);
      for(let j=0;j<6;j++)vineLeaf(m,l[j],a+.961*(j%2?1:-1),.249-.011*j,j%2?'#4c6d42':'#748e46',i*7+j,true);
    }
  }
  // 半剖竹檐沟，雨水从低侧折到内墙的两只藤篮。槽底与槽口边线使用同一截面。
  function aqueduct(m,p,q,r,sd){
    const a=Math.atan2(q[1]-p[1],q[0]-p[0]);
    const section=(v,t,f=1)=>xyz(mid(p,q,v),a,0,-r*K*sin(t*Math.PI)*f,r*cos(t*Math.PI)*f);
    for(let j=0;j<8;j++){
      const P=t=>section(0,t),Q=t=>section(1,t),u=j/8,v=u+.125;
      m.quad(P(u),P(v),Q(v),Q(u),j<4?'#9c9059':'#ab995c',M.plank);
      m.quad(section(0,u,.78),section(0,v,.78),section(1,v,.78),section(1,u,.78),'#6f683f',M.plank);
      for(const s of [0,1])m.quad(section(s,u),section(s,v),section(s,v,.78),section(s,u,.78),honey,M.plank);
    }
    for(const t of [0,1])beam(m,section(0,t,.91),section(1,t,.91),r*.136,'#706338',M.plank,r*.137,5);
    for(let j=0;j<sd;j++){
      const at=(j+.29)/sd;
      const band=Array.from({length:9},(_,k)=>[...section(at,k/8,1.041),.024]);
      tube(m,band,'#52603d',M.plank,5);
    }
  }
  function rainRoof(m,at){
    for(const sg of [-1,1]){
      const shade=mix('#5d4f36','#9b7549',sg>0?.29:.78);
      // 弓形门楣与檐梁之间的排竹在内侧接头，不穿过屋面。
      const start=at(.928*sg,1),end=at(0,1);
      const low=add(start,-sg*.54,-.041,-.681),peak=add(end,0,-.11,-2.136);
      arc(m,low,add(start,-sg*2.792,.086,-1.304),peak,.108,.068,shade,M.plank,6,12);
      for(let i=0;i<8;i++){
        const u=(i+.281)/8;
        const a=mid(mid(low,add(start,-sg*2.792,.086,-1.304),u),mid(add(start,-sg*2.792,.086,-1.304),peak,u),u);
        const b=add(at((.901-u*.889)*sg,1),0,0,-.248);
        beam(m,a,b,.053,i%2?'#936635':'#a07343',M.plank,.046,5);
      }
      const x=4.47*sg,y=-2.455;
      const top=[x,3.438,8.993],hinge=[x,y,8.136],endCap=[1.94*sg,y,7.621];
      aqueduct(m,top,hinge,.224,7);
      aqueduct(m,hinge,endCap,.156,4);
      for(let j=-1;j<=1;j++){
        const post=[sg*3.32,j*2.74,6.871],q=mid(top,hinge,.499-j*.437);
        beam(m,post,add(q,0,0,-.496),.082,'#764e32',M.plank,.058,6);
        beam(m,add(q,0,0,-.293),add(q,0,0,.456),.047,bronze,M.metal,.052,6);
      }
      // 后墙通风竹编，竖缝穿过绞绳，水平开口透进林间斑驳天光。
      for(let j=0;j<10;j++){
        const z=.596+.744*j;
        for(let i=0;i<10;i++){
          const v=i*.327;
          const a=[sg*v,-2.678+.122*(i%2?1:-1),z],b=[sg*(v+.327),-2.678-.122*(i%2?1:-1),z];
          m.quad(a,b,add(b,0,0,.373),add(a,0,0,.373),j%2?'#9f7540':'#ad884e',M.pthatch);
        }
      }
      const bow=[sg*.406,-2.588,.179];
      beam(m,bow,add(bow,0,0,8.892),.086,shade);
      beam(m,add(bow,0,0,6.716),[sg*3.253,-2.588,8.023],.047,'#746242');
    }
    beam(m,[-3.345,-2.649,8.541],[3.345,-2.649,8.541],.087,'#816941');
    for(let i=0;i<5;i++){
      const z=7.87-.498*i,w=.376-.055*i;
      const A=[-w,-2.459,z],B=[w,-2.459,z],C=[0,-2.459,z-.546];
      m.tri(A,B,C,i%2?'#55705c':'#805742',M.cloth);
      beam(m,add(A,0,.024,0),add(B,0,.024,0),.022,'#e2c687',M.cloth,.014,5);
      for(const sg of [-1,1]){
        const a=sg<0?A:B,b=add(a,-.043*sg,0,-.513);
        beam(m,a,b,.018,'#8a653d',M.cloth,.013,4);
        if(i===4)beam(m,b,add(b,0,0,-.253),.024,'#986844',M.cloth,.044,6);
      }
    }
    for(let j=0;j<4;j++)beam(m,[.387*j-.58,-2.576,8.558],[.347*j-.518,-2.537,7.842],.021,oak,M.cloth);
  }
  function orchidDrop(m,s,o,far){
    if(far)return;
    const active=PP.FIELDWORK.stream;
    for(const j of [1,2]){
      const water=s.a[0]&&s.a[1]===active(s,1)&&(j===1||s.a[2]===active(s,2));
      if(!water)continue;
      const q=[(j===1?-1:1)*1.941,-2.455,7.382];
      for(let i=0;i<3;i++){
        const t=(o.t*1.667+.387*i)%1,p=add(q,.067*sin(i+o.t),.163*t,-.823*t*t);
        m.ball(...p,.037,.093+.065*t,'#addae0',M.glass,3,5);
      }
    }
  }
  function orchidBloom(m,s){
    if(!s.a[0]||s.a[1]!==PP.FIELDWORK.stream(s,1))return;
    for(let j=1;j<=(s.done?2:1);j++){
      const root=[(j===1?-1:1)*1.94,-2.425,6.492];
      for(let i=0;i<4;i++){
        const angle=.269+i*.81,tip=xyz(root,angle,.472+.145*H(j,i),.218+.498*H(i,j));
        arc(m,root,add(tip,0,0,.392),tip,.022,.012,'#627831',M.leaf,5,5);
        orchid(m,tip,.165+.059*H(i,j),i%2?'#ae7184':'#cba19e',j*7+i);
      }
    }
  }
  function palmCourses(m,at,side){
    // 棕榈叶折过竹片，自檐向脊逐行压搭。每行下口的卷边既压住下一层，也给叶尖留出厚度。
    const n=26;
    const vertex=(u,v,h,c)=>{
      const k=(9.01*.82*Math.pow(max(.032,u),-.18)*side-.41)/(K*4.47);
      return {p:add(at(side*u,v),0,0,h),n:norm(k,-4.72*v/(K*3.48),1),c};
    };
    const patch=(a,b,c,d)=>{
      if(side>0){tri(m,a,b,c,M.pthatch);tri(m,a,c,d,M.pthatch);}
      else {tri(m,a,c,b,M.pthatch);tri(m,a,d,c,M.pthatch);}
    };
    // 屋面下方看得到折过竹檩的叶背。草束沿坡向组织，叶缘暗、叶肋明，
    // 竹檩下的绑绳压住两三束，几片旧叶与新补的浅叶交替。用同一连续网格封住屋背。
    const sections=[0,.065,.125,.19,.276,.369,.482,.54,.596,.675,3.32/4.47,.841,.939,1];
    const bundle=(i,j)=>{
      const u=sections[i],r=H(j+38,side);
      const v=j/15-1+(j&&j<30?.021*sin(2.5*i+j+side):0);
      const tie=i===4||i===8||i===10;
      const rib=j%2,fold=(tie?.063:.128)*rib,age=.067+.59*r+.109*sin(j*.681)+.099*i/13;
      const damp=mix('#dbb377','#654536',age+.111*abs(v)+.088*H(j,i));
      const h=-.278-.052*r+fold-.053*sin(Math.PI*u)**2;
      const q=vertex(u,v,h,damp),fray=(rib?.279:-.287)+.184*sin(u*6+j);
      return {p:q.p,n:norm(-q.n[0],-q.n[1]+fray,-q.n[2]),c:tone(damp,tie?.75:rib?1.192:.973)};
    };
    let last;
    for(let i=0;i<sections.length;i++){
      const line=Array.from({length:31},(_,j)=>bundle(i,j));
      if(last)for(let j=0;j<30;j++){
        const turn=.983+.283*sin(31*j+side*1.91)+.068*cos(i*1.1+j);
        const leaf=q=>({p:q.p,c:tone(q.c,turn),n:q.n});
        const a=leaf(last[j]),b=leaf(line[j]),c=leaf(line[j+1]),d=leaf(last[j+1]);
        const A=side<0?b:d,B=side<0?d:b;
        tri(m,a,A,c,M.flat);tri(m,a,c,B,M.flat);
        if(j%2&&H(i+side,j)>.481){
          // 同一束里的并行纤维贴着叶筋逐渐变淡。随对角线转折，不离开叶背。
          const vein=(p,q,r,t,f)=>({
            p:add(p.p.map((x,k)=>x*(1-t-f)+q.p[k]*t+r.p[k]*f),0,0,-.008),n:p.n,c:tone(p.c,1.286)
          });
          tri(m,vein(a,b,c,.022,.031),vein(a,b,c,.882,.06),vein(a,b,c,.775,.169),M.flat);
          tri(m,vein(a,b,c,.031,.197),vein(a,b,c,.73,.211),vein(a,b,c,.614,.258),M.flat);
        }
      }
      last=line;
    }
    for(const u of [.276,.596,3.32/4.47])for(const y of [-2.74,0,2.74]){
      const q=add(at(side*u,y/3.48),0,0,-.59),wrap=(a,h)=>{
        const s=cos(a)*.174;
        return add(q,s,h,-.039+K*.182*sin(a)-s*side);
      };
      for(let k=0;k<7;k++){
        const a=k*TAU/7,b=(k+1)*TAU/7;
        const edge=(v,h)=>wrap(v,h+.041*sin(v));
        m.quad(edge(a,-.037),edge(a,.037),edge(b,.037),edge(b,-.037),
          k<4?'#79532f':'#c69d6d',M.cloth);
      }
    }
    // 顺着每捆折叶的局部三角面放少数深浅叶脉，不用把世界竖纹强扭成瓦缝。
    const ribs=(A,B,k)=>{
      const faceMix=(u,v,l,r,t)=>l+(r-l)*u+(t-r)*v;
      const line=(u,v,c)=>{
        const a=A[0],b=u>v?A[1]:B[0],d=B[1],nx=a.n;
        const p=a.p.map((v0,k)=>faceMix(max(u,v),min(u,v),v0,b.p[k],d.p[k]));
        return {p:add(p,nx[0]*.006,nx[1]*.006,K*nx[2]*.006),n:nx,c:tone(B[1].c,c)};
      };
      const s=H(k,34),v=.164+.467*s;
      tri(m,line(.192+.38*H(k,21),v,.878),line(.974,v+.094,.681),line(.924,v+.175,.787),M.pthatch);
      if(s<.63)tri(m,line(.317,v+.199,1.04),line(.991,v+.23,1.263),line(.879,v+.36,1.078),M.pthatch);
    };
    for(let i=0;i<8;i++){
      const eave=i===7,u=i/8,b=(i+1)/8;
      const edge=j=>{
        const v=j*2/n-1,roll=H(j*4+side,27+i),drop=H(i+side*9,j+22);
        const t=b+(eave?.004+.017*roll:.021+.021*roll);
        const damp=(eave?.596:.089+.241*(i/7)**2)+.095*sin(v*7+side)+.213*drop;
        const c=mix('#bd935c','#6e5539',damp+.144*roll);
        // 最下一行沿集雨槽内缘错落，小缺口露出下方的收边。上端被前一行盖住，板下没有锯齿。
        const h=eave?.101-.349*drop:(.242+.126*drop)*(1-.358*abs(v)**8);
        return [
          vertex(u,v,i?.008:.059,tone(c,.847)),
          vertex(t,v,h,tone(c,.986+.149*roll)),
          vertex(t-.005,v,h-(eave?.318:.212),tone(c,.587))
        ];
      };
      let a=edge(0);
      for(let j=1;j<=n;j++){
        const d=edge(j);
        patch(a[0],a[1],d[1],d[0]);
        patch(a[1],a[2],d[2],d[1]);
        ribs(a,d,57*i+j+side*5);
        if(eave){
          const t=H(j,side),r=.16+.27*H(side,j),len=.126+.177*t;
          const P=(v,x,h)=>add(mid(a[1].p,d[1].p,v),side*x,.024*x,h);
          // 不是一排等边三角形。外面可见的是收窄、断开或卷曲的短叶，落水线仍在竹槽内。
          const p=P(.018,.004,-.029),q=P(.93,.005,-.031);
          const x=.031+.041*t;
          m.quad(p,q,P(.945-r,x,-.289-len),P(.086,x-.004,-.247-.68*len),
            tone(d[1].c,.805+.296*t),M.pthatch);
          if(t>.37){
            const a=P(.641,.013,-.106),b=P(.937,.014,-.041);
            m.quad(a,b,P(.901,x+.004,-.321-.52*len),P(.823,x,-.29-.631*len),d[1].c,M.pthatch);
          }
        }
        a=d;
      }
    }
    // 藤扎的稀竹檩接实每一根斜椽。檐口内侧露出拢住棕叶的竹骨和较深的小片阴影。
    for(const u of [.276,.596,3.32/4.47]){
      const path=Array.from({length:11},(_,j)=>[...add(at(side*u,j*.2-1),0,0,-.366),.074]);
      tube(m,path,'#87643b',M.plank,5,.018);
    }
    for(let i=0;i<8;i++)for(const sg of [-1,1]){
      const p=add(at(side*i/8,sg),0,0,-.07),q=add(at(side*(i+1)/8,sg),0,0,-.07);
      beam(m,p,q,sg<0?.094:.139,'#69422a',M.plank,.125,6);
      if(sg>0){
        const band=add(mid(p,q,.743),0,0,-.012);
        beam(m,mid(p,band,.938),mid(band,q,.219),.156,i%3?'#ac8352':'#775138',M.cloth,.153,7);
      }
    }
  }
  function rainhouse(m,o,pk,floor){
    // 三榀斜椽直接随坡度弯折，顶部承托合脊，不让竹头穿出斜坡。
    const d=3.48;
    paving(m,3.73,2.96,'#99633f');reedMat(m,0,.51,1.17,1.83,'#bd905b',teal);
    const at=(u,v)=>[u*4.47,v*d,18.72-9.01*Math.pow(abs(u),.82)+v*v*2.36+u*.41];
    for(const side of [-1,1]){
      const seat=(u,v)=>add(at(side*u,v),0,0,-.669-.218*(1-u)**3);
      for(let k=0;k<3;k++){
        const x=side*3.32,y=(k-1)*2.74,v=y/d,leaf=seat(3.32/4.47,v);
        const p=[x,y,-.049];
        beam(m,p,leaf,.153,'#986135',M.plank,.129);
        for(const h of [.94,3.19,6.04,8.23,leaf[2]-.458]){
          const q=[x,y,h];
          turn(m,q,[[.16,-.136],[.176,-.082],[.173,.111],[.15,.15]],h>7?'#644730':'#b88e5c',M.cloth,7);
        }
        const rib=[0,.065,.173,.276,.419,.596,3.32/4.47,.87,.966];
        tube(m,rib.map(u=>[...seat(u,v),.13-.024*u]),'#694429',M.plank,6,.018);
        for(const sg of [-1,1])beam(m,[x,y,8.52],add(seat(3.32/4.47,v+sg*.176),0,0,.29),.064,walnut);
        beam(m,[x,y,8.083],seat(.596,v),.086,'#865737',M.plank,.066,6);
      }
      palmCourses(m,at,side);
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
        if(side>0&&j)continue;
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
      const v=i/7-1,p=at(0,v),q=at(0,v+1/7);
      beam(m,p,q,.162,'#573d2e',M.plank,.163,6);
      beam(m,add(p,0,0,-.812),add(q,0,0,-.812),.122,'#7f5935',M.plank,.127,6);
      if(i%3===0)beam(m,mid(p,q,.297),mid(p,q,.447),.192,'#aa7d4a',M.cloth,.179,6);
    }
    for(const sg of [-1,1]){
      arc(m,at(0,sg),add(at(0,sg),0,.545*sg,1.068),add(at(0,sg),0,.913*sg,.992),.143,.071,'#754930',M.plank,6,6);
      const p=[sg*2.56,2.72,8.41];
      const anchor=add(at(p[0]/4.47,p[1]/d),0,.02,-.695);
      if(sg<0){
        for(const s of [-1,1])
          beam(m,add(p,s*.08-.026,0,.143),add(anchor,.026*s,0,0),.022,'#ac7c50',M.cloth,.021,5);
        plantain(m,p);
      }else{
        beam(m,p,anchor,.034,bronze,M.cloth);
        orchidRack(m,p,442);
      }
      // 出水口下留一片长叶，余下只在滴水溅回的柱脚长出嫩株。让过取水人常走的一侧。
      const patches=sg<0?[[4.401,-2.227,1.308,411],[4.829,-1.482,.854,429],[4.248,2.14,.92,413]]:
        [[4.465,-2.36,1.143,451],[4.27,.371,.78,474]];
      for(const [x,y,h,k] of patches)fern(m,[sg*x,y,floor(sg*x,y)-.044],h,k,h>1);
    }
    rainRoof(m,at);
    for(const sd of [-1,1]){
      const end=add(at(.596*sd,-1.21/d),0,0,-.468);
      beam(m,[0,-1.21,13.86],end,.13,'#79482f');
      beam(m,add(end,0,0,-.19),add(at(3.32/4.47*sd,0),0,0,-.672),.087,oak);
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
        if(side>0&&j)continue;
        const z=.16,s=1.36+H(j,side)*.38,r=.385*s,h=1.954*s,q=[side*2.498,1.616*j-1.73,z];
        for(const l of [.678,.719])turn(m,q,[[r*.961,h*l],[r*.962,h*l+.036]],j%2?ivory:honey,M.flat,12,false);
        for(let i=0;i<12;i++){
          const a=i*TAU/12,b=a+TAU/12;
          const A=xyz(q,a,r*.966,h*.648),B=xyz(q,b,r*.966,h*.648),C=xyz(q,(a+b)*.5,r*.997,h*.539);
          m.tri(A,B,C,i%2?ivory:tone1,M.flat);
        }
      }
    }
    airingWing(m);
    hungLamp(m,'jungle',13.86,teal);
  }
  // 轮作示范园。四组地块之间留十字走道，后排是车轮籽架与一座草编晾种台。
  // 桌旁的小麦。每一穗一根弯秆，粒和芒从同一秆分出，用两侧明暗写出成熟方向。
  function barley(m,p,sd,s,tied=false){
    const a=sd*.465,r=.177*s,H0=(1.176+.444*H(sd,2))*s;
    const origin=xyz(p,a,r*.27),waist=tied?add(p,0,0,1.13):xyz(p,a,r*.428,H0*.511);
    const root=xyz(p,a,r,H0),head=xyz(root,a,.11*s,.543*s);
    const pale=mix('#b69957','#c5b777',H(sd,6)),dark=mix('#756235','#9d8541',H(sd,9));
    tube(m,[[...origin,.012*s],[...waist,.016*s],[...root,.012*s],[...head,.007*s]],dark,M.leaf,4);
    for(let j=0;j<3;j++){
      const q=mid(waist,root,.22+j*.174),dir=a+j*2.732;
      blade(m,q,dir,s*(.147+.124*H(sd,j)),s*(.146-.193*j),.048*s,.237*s,j%2?'#97874e':'#a39959');
    }
    for(let j=0;j<9;j++){
      const q=mid(root,head,j*.107),ang=a+j*2.399;
      const at=(d,h,w=0)=>xyz(q,ang,d*s,h*s,w*s);
      const spine=at(.048,.127),left=at(.017,.075,.032),right=at(.017,.075,-.032),tip=at(.046,.206);
      m.tri(q,left,spine,dark,M.leaf);m.tri(q,right,spine,pale,M.leaf);
      m.tri(left,tip,spine,pale,M.leaf);m.tri(right,tip,spine,tone(pale,1.117),M.leaf);
      m.tri(spine,at(.078,.317),at(.043,.168,.012),pale,M.leaf);
    }
  }
  // 室外石洼的添水记录留在水窖檐下。每根麻绳上的陶鸟朝向对应石洼，
  // 汲水后把陶环往上挪一节，左边一节，右边两节。桶与雨槽各自有独立水源。
  function waterTokens(m,s){
    for(const j of [1,2]){
      const sg=j===1?-1:1,p=[sg*1.181,-2.415,9.728];
      for(let i=0;i<j;i++){
        const high=s.a[j]>i;
        const k=add(p,0,0,-(high?.331*i+.213:1.31-.314*i));
        turn(m,k,[[.067,-.139],[.097,-.06],[.094,.053],[.067,.137]],high?'#48736c':'#ac7946',M.flat,9);
        hoop(m,add(k,0,0,.056),.091,.012,'#e3bf85',M.flat,'z',9);
      }
      const W=add(p,0,0,-2.067);
      const color=s.a[j]===j?'#5e8580':'#b1764a';
      const perch=(x,d,z)=>add(W,sg*x,d,z);
      // 水鸟陶哨。长喙从额头收成尖端，翅膀前缘刻有两道划痕。
      turn(m,W,[[.102,-.428],[.179,-.316],[.204,-.064],[.169,.173],[.067,.311]],color,M.flat,12);
      tube(m,[[...perch(.138,0,.096),.119],[...perch(.174,0,.385),.067],
        [...perch(.089,0,.567),.062],[...perch(.111,0,.731),.087]],color,M.flat,6);
      m.ball(...perch(.158,0,.811),.109,.219,color,M.flat,4,7);
      beam(m,perch(.247,0,.843),perch(.49,0,.736),.052,'#4c4232',M.flat,.009,6);
      m.disc(...perch(.204,.113,.849),.018,'v',iron,M.flat,8);
      tube(m,[[...perch(.056,.143,-.078),.106],[...perch(-.117,.138,-.078),.083],
        [...perch(-.322,.078,.049),.014]],'#dfbd83',M.flat,7);
      for(let i=0;i<4;i++){
        const a=perch(-.187+i*.073,.206+.034*i,.029),b=perch(-.251+i*.079,.206+.034*i,-.149);
        beam(m,a,b,.009,'#85562e',M.flat,.004,4);
      }
    }
  }
  function lily(m,p,a,s,flower){
    const base=add(p,0,0,.037),n=19;
    const pt=(i,r=1,h=0)=>{
      const th=a+i*5.753/n,rad=r*s*(.923+.081*sin(2.1*i));
      return xyz(base,th,rad,.018*cos(2.3*th)+h);
    };
    for(let i=0;i<n;i++){
      const c=mix('#477360','#9baf61',.314+.253*sin(a+i*.341));
      m.tri(base,pt(i),pt(i+1),c,M.leaf);
      if(i%3===2)m.tri(add(base,0,0,.012),pt(i,.841,.011),pt(i+.341,.758,.012),'#819657',M.leaf);
    }
    if(!flower)return;
    const q=add(base,0,0,.079);
    for(let i=0;i<21;i++){
      const t=i*2.399,l=s*(.642-.015*i);
      const tip=xyz(q,t,l,s*(.487+.078*i)),center=xyz(q,t,l*.579,s*(.148+.023*i));
      for(const k of [-1,1]){
        const rim=xyz(q,t,l*.76,s*(.281+.044*i),k*.133*s);
        m.tri(q,center,rim,i>13?'#bd9055':'#c38976',M.flat);
        m.tri(center,rim,tip,i>13?'#e9b65e':i%2?'#e4c1a8':'#dfa288',M.flat);
      }
    }
  }
  // 宽阔荫棚下保留空的取水沿。湿土向外裹住石脚，只有积水较深的背阴角长出睡莲。
  function courtRim(m,center,sg,floor){
    const point=(a,r,z)=>xyz(center,sg<0?Math.PI-a:a,r,z);
    for(let i=0;i<4;i++){
      const d=sg>0?.254:0,theta=.363+i*.134-d;
      lily(m,point(theta,2.759+.241*(i%2),1.914),i+sg,.236+.069*H(i,sg),i===1);
    }
    for(let i=0;i<26;i++){
      const a=-.872+i*.069,b=a+.062;
      const h=.079*H(sg,i)+.692,r=3.952+.084*H(sg,i+31);
      const c=mix('#9e6841','#c4a064',H(21,i));
      m.quad(point(a,3.894,h),point(b,3.894,h),point(b,r,h-.172),point(a,r,h-.172),c,M.stone);
      m.quad(point(a,r,h-.172),point(b,r,h-.172),point(b,r+.032,-.131),point(a,r+.032,-.131),tone(c,.84),M.stone);
    }
    for(let i=0;i<(sg<0?11:3);i++){
      const u=sg<0?.847-.158*i:-.741-.069*i,q=point(u,4.287+.211*H(i,sg),0);
      q[2]=floor(q[0],q[1]);
      for(let j=0;j<13;j++){
        const a=2.399*j+u,root=xyz(q,a,.191*H(i+31,j));
        const c=mix('#657040','#bec072',H(i,j));
        blade(m,root,a,.195+.265*H(i+7,j),.287+.937*H(i+3,j),.062,.343,c);
        if(j%5===0){
          const b=xyz(root,a,.24,.663+1.597*H(j,21));
          beam(m,root,b,.023,'#8a8b51',M.leaf,.013,4);
          turn(m,b,[[.035,0],[.046,.221],[.043,.493],[.016,.626]],'#93603e',M.leaf,6);
        }
      }
    }
  }
  function canopy(m,center){
    const ring=(r,h,thick,c)=>{
      const path=Array.from({length:49},(_,j)=>[...xyz(center,j*TAU/48,r,h),thick]);
      tube(m,path,c,M.plank,6);
    };
    ring(4.248,10.414,.112,'#74462b');
    ring(2.97,12.715,.13,'#69442a');
    ring(1.883,14.863,.087,'#845032');
    beam(m,[-1.839,-2.427,12.491],[1.839,-2.427,12.491],.087,oak,M.plank,.087,8);
    for(const sg of [-1,1]){
      const x=sg*1.181;
      beam(m,[x,-2.415,12.491],[x,-2.415,7.644],.023,'#a37d49',M.cloth,.021,5);
      turn(m,[x,-2.415,9.728],[[.043,0],[.131,.102],[.109,.198],[.043,.276]],'#985836',M.flat,8);
    }
    // 六跨之间只给迎晒的两侧落布，收系在柱腰。人从前后都能取水。
    for(let j=0;j<6;j++){
      const A=j*TAU/6,L=(j+1)*TAU/6;
      const left=xyz(center,A,4.238,10.329),right=xyz(center,L,4.238,10.329);
      const at=(u,d=0)=>xyz(mid(left,right,u),A+.524,.165*sin(Math.PI*u)+d,-.873*sin(Math.PI*u));
      const header=Array.from({length:21},(_,i)=>[...at(i/20),.038]);
      tube(m,header,'#805132',M.cloth,5);
      if(j===1||j===4)continue;
      const tie=xyz(center,j===5||j===2?L:A,4.241,6.363);
      const pos=(u,v)=>{
        const top=at(u),t=(j===5||j===2)?u:1-u;
        const lower=xyz(tie,A+.524,.142*cos(t*17),.737*t,.329*t);
        return xyz(mid(top,lower,v),A+.524,.182*sin(v*Math.PI)*cos(23*t),-.831*sin(v*Math.PI)*t);
      };
      panel(m,pos,26,8,(i,k)=>i%7===0?'#995c3b':i%7===1?'#d7b383':k===6?'#776141':'#7a7351',M.cloth);
      turn(m,tie,[[.257,-.142],[.237,.116],[.246,.32]],'#9b7449',M.cloth,11);
    }
    // 每束稻草都沿屋坡往下，自然参差的末梢打散规整的锯齿。
    for(let i=0;i<187;i++){
      const a=i*TAU/187,r=4.984+.11*H(i,7);
      const root=xyz(center,a,4.526,10.476+.128*cos(a*9)),tip=xyz(center,a+.007,r,9.511+.639*H(i,14));
      const C=mix('#897044','#c39557',H(14,i));
      m.tri(root,tip,xyz(root,a,.227,-.162,.094),C,M.pthatch);
      m.tri(root,tip,xyz(root,a,.197,-.116,-.099),tone(C,.84),M.pthatch);
    }
  }
  function roofRain(m,s,o,far){
    const fx=PP.env?.get?.()?.fx||{},rain=PP.WEATHER3D?.climate?.('savanna',fx)?.rain??fx.rain??0;
    if(far||rain<.035)return;
    for(const sg of [-1,1]){
      const q=[3.26*sg,0,3.99];
      const point=(t)=>add(q,sg*.106*(1-Math.pow(1-t,3)),0,-2.042*t*t);
      if(rain>.309){
        const path=Array.from({length:7},(_,i)=>[...point(i/6),.056-.023*i/6]);
        tube(m,path,'#83b2af',M.water,5);
      }
      for(let i=0;i<4;i++){
        const u=(o.t*1.79+i*.228)%1,pt=point(u);
        m.ball(...add(pt,.053*cos(i+o.t),.044*sin(i*2.1),0),.041,.119,'#b9e7d9',M.glass,3,5);
      }
      for(let i=0;i<2;i++){
        const u=(o.t*1.272+.5*i)%1;
        hoop(m,point(1),.083+u*.161,.016-.013*u,i?'#bdd9c3':'#8fc6c3',M.flat,'z',13,.314+i,5.2+i);
      }
    }
  }
  function sedimentBed(m,side,point){
    // 集水槽的第一道有粗砂和滤石，第二道留开口看浮标。两道槽的水线以下加深。
    for(let i=0;i<31;i++){
      const a=-.853+i*.054,b=a+.045+.007*H(i,31);
      for(const r of [2.246,3.564]){
        const at=(t,h)=>point(t,r,h);
        const low=1.912,hi=1.981+.054*H(i,r);
        m.quad(at(a,low),at(b,low),at(b,hi),at(a,hi),i%5?'#61766b':'#6b7760',M.stone);
      }
    }
    if(side<0){
      for(const a of [-.199,.189]){
        beam(m,point(a,2.096,2.374),point(a,3.811,2.374),.079,'#81583e');
        // 两端的楔榫落在厚石沿。筛架下的水面留暗，石槽的浅边亮出来。
        for(const r of [2.137,3.691]){
          const p=point(a,r,2.248);
          turn(m,p,[[.099,0],[.117,.066],[.103,.124]],'#774c33',M.plank,8);
          turn(m,p,[[.047,.177],[.059,.265]],bronze,M.metal,7);
        }
        beam(m,point(a,2.319,2.571),point(a,3.43,2.571),.046,'#76573c');
      }
      for(let i=0;i<12;i++){
        const r=2.327+.096*i;
        beam(m,point(-.224,r,2.471),point(.218,r,2.471),.046,i%2?'#9e804f':'#987042',M.plank,.046,6);
      }
      for(const r of [2.257,3.459]){
        beam(m,point(-.219,r,2.622),point(.215,r,2.622),.068,'#846042');
      }
      // 筛石在进水侧叠得密，出口处让人能看清斜向的木条。
      for(let j=0;j<5;j++)for(let i=0;i<4;i++){
        if(i===0&&(j===1||j===4)||i===1&&j===3)continue;
        const a=(j-2)*.071+(H(j,i)-.5)*.026;
        const p=point(a,2.429+i*.247+.07*sin(j*2.425+i),2.627);
        const c=mix('#6a645b','#b39875',H(i,71+j));
        m.ball(...p,.071+.041*H(i+2,j),.116+.105*H(i,j),c,M.rock,3,7,.155,i+j*13);
      }
    }else{
      const p=point(0,3.256,1.924);
      for(let i=0;i<4;i++)hoop(m,add(p,0,0,.011*i),.081+.103*i,.007,
        i%2?'#a8c1ab':'#c9c9a1',M.flat,'z',14,1.778*i,1.778*i+.617+1.212*H(i,27));
      for(const a of [-.226,-.396,.648]){
        const at=point(a,3.427,1.913);
        for(let i=0;i<5;i++){
          const t=2.399*i+a,q=xyz(at,t,.071,0);
          blade(m,q,t,.185,.151+.19*H(i,a),.082,.19,i%2?'#64855e':'#858f55');
        }
      }
    }
    for(let j=0;j<5;j++){
      const a=-.66+j*.319;
      const p=point(a,2.079,2.274);
      for(let k=0;k<4;k++){
        const q=xyz(p,j*5.409+k*.691,.08*H(j,k),.004*k);
        m.tri(xyz(q,a+.913,.049),xyz(q,a-.981,.037),xyz(q,a+3,.053),'#bfab86',M.stone);
      }
    }
  }
  function clayLoft(m,blue,sand,bowls){
    // 烧成的釉器与生坯分开。斗架靠阴面，下层素胚顺阴风干，上层倒扣陶碗。
    openRack(m,-3.594,-.246,.594,1.623,[1.154,3.559,5.812],'#684537','#a6744d');
    const clay='#a76c54',ware='#644944',chalk='#d7cba5';
    for(const [y,s,h] of [[-1.337,.327,1.086],[-.346,.441,1.572],[.721,.395,1.234]]){
      const q=[-3.578,y,1.154];
      turn(m,q,[[s*.532,0],[s*.701,.11],[s,h*.56],[s*.899,h*.864],
        [s*.76,h*.904],[s*.841,h],[s*.707,h],[s*.63,h*.669]],clay,M.flat,14);
      for(const k of [.142,.204])turn(m,add(q,0,0,h-k),[[s*.871,-.027],[s*.883,.013]],'#bb8666',M.flat,14,false);
    }
    bowls([-3.53,-1.336,3.559],5);
    jar(m,[-3.618,-.352,3.563],.371,1.924,blue,chalk,3,2);
    jar(m,[-3.612,.761,3.561],.396,1.617,chalk,blue,2,1);
    for(let i=0;i<4;i++){
      const q=[-3.498,-1.406+.736*i,5.817];
      turn(m,q,[[.342,0],[.329,.089],[.294,.263],[.166,.379],[.153,.431],[.131,.451]],
        i%2?blue:ware,M.flat,15);
      turn(m,q,[[.334,.059],[.331,.11]],sand,M.flat,15,false);
    }
    // 灰蓝压边在棚口收窄，陶板的透孔和墙上织毯共用斜向折线。
    const high=[3.566,.336,7.996];
    for(const y of [-1.261,1.926]){
      const q=[high[0],y,high[2]];
      beam(m,q,sailCut(.5+high[0]/9.62,.5+y/6.64),.027,'#af8961',M.cloth,.027,5);
    }
    beam(m,add(high,0,-1.896,0),add(high,0,1.861,0),.054,'#75513f');
    for(const [i,y] of [-.949,.076,1.451].entries()){
      const q=[high[0],y,high[2]-1.184-.27*i];
      beam(m,add(q,0,0,.776),[high[0],y,high[2]],.023,sand,M.cloth,.022,4);
      const at=(a,b)=>add(q,.018,a,b*K);
      for(let k=0;k<12;k++){
        const A=k*Math.PI/6,B=A+Math.PI/6;
        const p=(a,r)=>at(cos(a)*r,sin(a)*r);
        m.quad(p(A,.329),p(B,.329),p(B,.088),p(A,.088),k%2?clay:'#ac7857',M.flat);
        m.tri(add(p(A,.16),-.013,0,0),add(p(B,.16),-.013,0,0),add(p(A+.261,.284),-.013,0,0),i===1?blue:sand,M.flat);
      }
      hoop(m,q,.318,.018,chalk,M.flat,'x',20);
    }
  }
  function waterCourt(m,o,pk,floor){
    // 两道半月形集水槽向南让出过道。檐沟汇水，经柱旁陶管流进石砌槽。
    const center=[0,0,.03];
    canopy(m,center);
    for(const side of [-1,1]){
      courtRim(m,center,side,floor);
      const point=(i,r,h)=>xyz(center,side>0?i:Math.PI-i,r,h);
      sedimentBed(m,side,point);
      for(let i=0;i<14;i++){
        const a=lerp(-.89,.91,i/14),b=lerp(-.89,.91,(i+1)/14);
        for(const [r,R] of [[1.94,2.23],[3.59,3.91]]){
          const A=point(a,r,2.26),B=point(b,r,2.26),C=point(b,R,2.26),D=point(a,R,2.26);
          const stone=i%2?'#b78c5d':'#a57554';
          m.quad(A,B,C,D,ivory,M.rock);
          m.quad(A,B,point(b,r,-.06),point(a,r,-.06),stone,M.stone);
          m.quad(C,D,point(a,R,-.06),point(b,R,-.06),stone,M.stone);
          m.quad(point(a,R+.012,1.73),point(b,R+.012,1.73),point(b,R+.012,2.03),point(a,R+.012,2.03),'#387d84',M.flat);
        }
        for(const [r,R,col] of [[2.216,2.332,'#3e685b'],[2.332,3.411,'#547c69'],[3.411,3.603,'#476f62']]){
          const dark=side<0&&abs(a)<.21?.79:1;
          m.quad(point(a,r,1.91),point(b,r,1.91),point(b,R,1.91),point(a,R,1.91),tone(col,dark),M.water);
        }
      }
      for(const a of [-.89,.91]){
        const A=point(a,1.94,2.26),B=point(a,3.91,2.26),offset=a<0?-.08:.08;
        m.quad(A,B,point(a+offset,3.91,2.26),point(a+offset,1.94,2.26),ivory,M.rock);
        m.quad(point(a+offset,1.94,2.26),point(a+offset,3.91,2.26),point(a+offset,3.91,0),point(a+offset,1.94,0),'#a57951',M.stone);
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
      const a=i*TAU/6,A=xyz(center,a,4.07),B=xyz(center,a,4.248,10.414),Q=xyz(center,a,2.97,12.715);
      beam(m,A,B,.17,walnut,M.bark,.121);
      beam(m,add(B,0,0,-3.59),Q,.091,honey);
      for(const h of [1.29,6.27,8.07,9.56]){
        const q=mid(A,B,h/10.414);
        turn(m,q,[[.169,-.27],[.189,-.17,ivory],[.19,.034],[.186,.17,ivory],[.16,.27]],i%2?'#8a4c3f':'#48685a',M.cloth,8);
      }
      if(i%3===0){
        const q=xyz(center,a,3.26,3.96);
        arc(m,xyz(center,a,4.27,10.41),xyz(center,a,4.14,3.91),q,.156,.146,copper,M.metal,7,8);
        beam(m,add(q,0,0,-.041),add(q,0,0,.073),.162,'#754837',M.metal,.179,10);
        hoop(m,add(q,0,0,-.062),.142,.027,'#c59558',M.metal,'z',12);
      }
    }
    const tiers=[[4.98,10.11,2.61,13.82],[3.42,13.61,1.31,15.67],[2.18,15.71,.19,18.53]];
    for(let i=0;i<52;i++)for(let j=0;j<tiers.length;j++){
      const [r,z,R,Z]=tiers[j],next=i+1;
      const pt=(i,t)=>xyz(center,i*TAU/52,lerp(r,R,t),lerp(z,Z,t)-.64*sin(Math.PI*t)+.11*cos(i*6.283*9/52));
      const c=mix('#834d2e','#e3c48a',.24+.55*H(i,13+j));
      m.quad(pt(i,0),pt(next,0),pt(next,.46),pt(i,.46),c,M.pthatch);
      m.quad(pt(i,.46),pt(next,.46),pt(next,1),pt(i,1),tone(c,.89),M.pthatch);
      m.tri(pt(i,0),pt(next,0),add(pt(i+.59,0),0,0,-.193-H(i,j)*.314),tone(c,.917),M.pthatch);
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
    // 井口与辘轳固定，木桶、提绳和摇柄由同一根轴带动。
    turn(m,[0,-2.54,.013],[[.749,0],[.719,.083],[.694,.217],[.631,.267],[.552,.271],[.546,.086]],
      '#987151',M.stone,16);
    hoop(m,[1.47,-2.76,6.35],.58,.081,brass,M.metal,'x');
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
  // 陶篷的两处顶杆、裁片和活动丝带共用一条帐顶曲面。布只从檐角和受力杆拉紧。
  const caravanPoles=[[.2473,.539],[.7401,.339]];
  function sailCut(u,v){
    const x=(u-.5)*9.62,y=(v-.5)*6.64;
    const rise=(a,b,h)=>h*Math.exp(-.681*hypot(x-a,(y-b)*1.276));
    const relief=.147*cos(53*u+3.19*v)+.094*sin(17*u+6*v)+.068*cos(39*v+8*u);
    const z=10.851+rise(-2.43,.26,7.946)+rise(2.31,-1.07,4.41)+.392*(v-.5)
      +.341*cos(u*6.28)+relief-1.037*sin(Math.PI*u)*sin(Math.PI*u);
    return [x,y,z];
  }
  function sailTies(m,at,red,blue,sand){
    // 前檐和顶布共用 64 段边线。垂下的一幅布压住束帘，底边向里卷回。
    const hem=(i,t)=>{
      const q=at(i/64,1),a=i*Math.PI/32;
      const h=.768+.182*cos(a)+.044*sin(5*a)+.036*sin(8*a);
      return add(q,0,t*(.127+.012*sin(6*a))+.028*sin(Math.PI*t),-t*h);
    };
    const bands=[0,.226,.332,.724,.814,.968,1];
    for(let i=0;i<64;i++){
      const edge=min(i,63-i),c=edge<5?'#77473b':edge<9?'#494e54':'#8e5041';
      const palette=['#6a4338','#bc926a',c,'#bb956e',blue,'#443533'];
      for(let j=0;j<bands.length-1;j++){
        const a=bands[j],b=bands[j+1];
        m.quad(hem(i,a),hem(i+1,a),hem(i+1,b),hem(i,b),palette[j],M.cloth);
      }
      const a=hem(i,1),b=hem(i+1,1);
      m.quad(a,b,add(b,0,-.063,.035),add(a,0,-.063,.035),'#5e3933',M.cloth);
      // 染纹顺着小幅布的接缝，菱形由四个邻近经线上的半格接成，不伸出底边。
      if([6,7,16,17,30,31,32,33,46,47,56,57].includes(i)){
        const stitch=(k,t)=>add(mid(hem(k,.332),hem(k,.724),t),0,.008,0);
        const j=i%2;
        m.tri(stitch(i+j,.1),stitch(i+j,.9),stitch(i+1-j,.5),sand,M.cloth);
      }
    }
    for(const sg of [-1,1]){
      const x=sg*4.81,edge=sg>0?1:0;
      const post=at(edge,1),tie=[x-sg*.054,3.383,4.127];
      // 束帘从屋檐收紧进布扣，再从同一条腰线自然放垂。厚重的织物在近地处只微微偏向下风。
      const cut=(i,j)=>{
        const u=i/36,a=sg>0?64-i*.5:i*.5,b=Math.floor(a),k=u-.5;
        const head=mid(at(b/64,1),at(Math.ceil(a)/64,1),a-b);
        const below=j>12,t=below?(j-12)/9:1-j/12;
        const fold=cos(25.13*u+.39*sin(9*u)+.39*sg*t+.41*t);
        const waist=add(tie,-sg*(.042+k*.147),.089+.026*fold,.038*sin(11*u));
        if(below){
          const d=t*t*(2-t),w=lerp(.147,.742,d);
          const fall=3.063+.159*sg+.057*fold+.119*sin(u*5.3);
          return [tie[0]-sg*(.042+k*w+.161*d)+.055*d,
            waist[1]+(.092*fold+.084)*d+.073*sin(Math.PI*t),waist[2]-t*fall];
        }
        const belly=sin(Math.PI*t)**2;
        return [lerp(waist[0],head[0],t*t*(2.43-1.43*t))-sg*(.091+.349*u)*belly,
          lerp(waist[1],head[1],t)+(.084+.106*fold)*belly,
          lerp(waist[2],head[2],t)-.282*u*belly];
      };
      const pts=Array.from({length:22},(_,j)=>Array.from({length:37},(_,i)=>cut(i,j)));
      const tint=(i,j)=>{
        if(j===20||i===35)return '#634039';
        if([2,31,34].includes(i)||j===19)return '#c5a376';
        if(i===1||i===32||i===33||j===18)return red;
        return tone('#ac7956',.91+.129*cos(i*.692+.31*sg)+.034*sin(i*1.505+j*.197));
      };
      for(let j=0;j<21;j++)for(let i=0;i<36;i++){
        const a=pts[j][i],b=pts[j][i+1],c=pts[j+1][i+1],d=pts[j+1][i];
        if(sg<0)m.quad(a,b,c,d,tint(i,j),M.cloth);
        else m.quad(b,a,d,c,tint(i,j),M.cloth);
      }
      for(let i=0;i<36;i++){
        const a=pts[21][i],b=pts[21][i+1];
        m.quad(a,b,add(b,0,-.021,.026),add(a,0,-.021,.026),'#5e3e32',M.cloth);
      }
      turn(m,tie,[[.237,-.276],[.253,-.158],[.244,.166],[.25,.268]],blue,M.cloth,14);
      for(const h of [-.209,.192])hoop(m,add(tie,0,0,h),.25,.018,sand,M.cloth,'z',14);
      const knot=add(tie,.094*sg,.214,-.011);
      turn(m,knot,[[.067,-.117],[.096,.031],[.062,.162]],'#ad7754',M.cloth,7);
      for(const k of [-1,1]){
        const p=add(knot,.073*k,.087,-.477),end=add(p,.042*k,.045,-.271-.108*k);
        beam(m,knot,p,.031,'#b89063',M.cloth,.026,5);
        beam(m,p,end,.03,blue,M.cloth,.068,6);
      }
      // 帐壁下边埋进砂袋，系绳固定在下垂的横边和四角木柱上。
      const foot=add(post,0,0,-post[2]+.234);
      for(let j=0;j<8;j++){
        const q=add(foot,sg*.077,-.429-j*.811,0);
        const path=[[-.365,.058],[-.261,.149],[.166,.189],[.375,.083]];
        tube(m,path.map(([y,r])=>[...add(q,.064*sin(j+y),y,.051),r]),j%2?'#947653':'#a28560',M.cloth,7,.094,true);
      }
      const eye=add(post,0,0,-1.563),back=[x,-3.32,7.866];
      arc(m,eye,add(eye,-sg*.736,-1.771,-4.103),back,.026,.02,'#956b43',M.cloth,5,11);
      for(const p of [eye,back])hoop(m,p,.124,.026,'#b99768',M.cloth,'z',9);
    }
  }
  function pennants(m,s,o){
    const downwind=(s.key+1)*Math.PI*.5;
    const wx=PP.env?.get?.()?.fx?.wind??.23;
    for(const [i,[u,v]] of caravanPoles.entries()){
      const p=add(sailCut(u,v),0,0,.926);
      const at=(x,y)=>{
        const t=o.t*(1.986+wx*1.137)-x*5.388+i;
        return xyz(p,downwind,x*(1.461+.368*wx),y*(1.076-x*.591)+.167*x*sin(t*1.36)-x*.372,
          x*(.192+.196*wx)*cos(t));
      };
      panel(m,at,8,4,(j,k)=>k===0||k===3?'#b68c5e':i?'#466364':'#914c42',M.cloth);
      const q=at(1,.5),tail=add(q,.136*cos(downwind),.136*sin(downwind),-.037);
      m.tri(at(1,0),tail,at(1,1),i?'#44615b':'#87483e',M.cloth);
    }
  }
  function slips(m,s){
    // 在晾陶架上为每片芦帘留一片试釉陶板。迎住风沙才可把风纹烧成釉色。
    for(let j=0;j<3;j++){
      const p=[2.631,-3.051,6.617+j*1.153],ok=s.a[j]===s.key;
      beam(m,add(p,0,-.261,.124),add(p,0,.02,0),.029,'#835340',M.plank,.023,5);
      beam(m,add(p,0,-.049,0),p,.348,ok?'#506b66':'#ad7145',M.flat,.333,19);
      m.disc(...p,.334,'v',ok?'#506b66':'#ad7145',M.flat,19);
      hoop(m,add(p,0,.016,0),.298,.019,'#dac185',M.flat,'y',18);
      const a=(s.a[j]-1)*Math.PI*.5;
      const pt=(x,y)=>add(p,x*cos(a)+y*sin(a),.023,K*(y*cos(a)-x*sin(a)));
      m.tri(pt(.239,0),pt(-.183,.108),pt(-.109,0),'#d9ad73',M.flat);
      m.tri(pt(.239,0),pt(-.183,-.108),pt(-.109,0),ok?'#ead0a6':'#754932',M.flat);
    }
  }
  function caravan(m,o,pk,floor){
    const red='#954f40',blue='#465e70',sand='#c4a376',purple='#6d5050';
    const at=sailCut;
    const fabric=['#ae825a','#bd9466','#c59a69','#b48a63','#b1875e','#bb9368'];
    panel(m,at,64,36,(i,j)=>i%16===0?'#574c48':i%16===1?'#886553':j===1||j===34?red:fabric[Math.floor(i/3)%6]);
    sailTies(m,at,red,blue,sand);
    for(const [u,v] of [...caravanPoles,[0,0],[0,1],[1,0],[1,1]]){
      const q=at(u,v),[x,y,z]=q,tall=u>0&&u<1;
      beam(m,[x,y,floor(x,y)-.05],add(q,0,0,.24),tall?.168:.113,walnut,M.plank,.107);
      // 杆头用旧皮垫分散拉力。四角保留绳套，只有两根主柱伸出布面举旗。
      turn(m,q,[[.227,-.13],[.236,.052],[.176,.22],[.161,.308]],'#784439',M.cloth,11);
      turn(m,q,[[.134,.226],[.142,.419],[.12,.678],[.086,.754]],'#674535',M.plank,9);
      for(const h of [.278,.37])hoop(m,add(q,0,0,h),.153,.031,'#af865a',M.cloth,'z',10);
      if(tall){
        turn(m,q,[[.061,.665],[.037,2.099],[.069,2.171],[.047,2.327]],'#805439',M.plank,8);
        for(const h of [1.62,6.474,9.131]){
          const P=add(q,0,0,h-z);
          turn(m,P,[[.171,-.194],[.163,-.13],[.169,.07],[.151,.138]],'#976446',M.plank,10);
          hoop(m,add(P,0,0,.064),.176,.02,'#b18b62',M.cloth,'z',11);
        }
      }else{
        const a=[x*1.32,y*1.14,floor(x*1.32,y*1.14)-.322];
        const b=add(a,x*.039,y*.021,1.651),tie=mid(a,b,.694);
        beam(m,a,b,.124,'#694737',M.plank,.09,7);
        beam(m,add(q,0,0,.327),tie,.031,'#a17b54',M.cloth,.029,5);
        beam(m,mid(a,b,.611),mid(a,b,.768),.138,'#976d49',M.cloth,.127,8);
        const ring=mid(a,b,.869);
        beam(m,ring,b,.105,'#79483a',M.plank,.107,7);
        turn(m,add(b,0,0,-.058),[[.102,-.072],[.106,.032],[.087,.108,'#996844']],'#754637',M.plank,8);
      }
    }
    // 帐壁的顶点逐针与顶布相接。皱折长在中段，靠近杆脚和缝口时收平。
    for(const sg of [-1,1]){
      const side=(u,v)=>{
        const q=at(sg>0?1:0,u);
        return add(q,sg*(.159*sin(u*19+.67*v)+.082*sin(u*36))*sin(Math.PI*v)*sin(Math.PI*u),0,(.131-q[2])*v);
      };
      panel(m,side,36,11,(i,j)=>j===1||j===10?sand:j<3?blue:i%9===6?'#6c4740':i%9===7?purple:'#945345');
    }
    const rear=(u,v)=>{
      const q=at(u,0);
      return add(q,0,-.068*sin(u*46)*sin(Math.PI*v)*sin(Math.PI*u),(.107-q[2])*v);
    };
    panel(m,rear,64,5,(i,j)=>j===4?'#735343':i%16===1?'#9a6d50':i%16<5?blue:purple);
    // 染织挂毯上的太阳和连绵沙丘。底部两串陶珠压住流苏。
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
      for(let j=0;j<3;j++)m.ball(...t(x,-.873-j*.104,.035),.045,.109,j%2?'#ab6444':blue,M.flat,3,7);
    }
    for(const h of [-.83,.871])beam(m,t(-1.34,h,.04),t(1.34,h,.04),.037,'#79543a',M.plank);
    star(m,t(0,.2,.023),14,.492,sand,M.flat);
    m.disc(...t(0,.2,.031),.222,'v',ivory,M.flat,18);
    // 太阳下面绣出沙脊曲线。线头顺刺绣方向收，挂毯从正面和侧面看都贴在同一块布上。
    const dune=(u,k)=>-.133-.081*k-.091*cos(u*3.829+k*.348)-.11*sin(u*4.574-k*.419);
    for(let j=0;j<3;j++){
      const low=(x,b=0)=>t(x,dune(x,j*2)-b,.053+.004*j);
      const color=j===0?'#c59964':j===1?'#737754':'#436258';
      for(let i=0;i<41;i++){
        const x=i*2.177/41-1.088,y=x+2.177/41;
        m.quad(low(x),low(y),low(y,.038),low(x,.038),color,M.cloth);
        const band=add(mid(low(x),low(y)),0,.003,-.039);
        if(i%2===0)m.tri(low(x,.045),low(y,.045),add(band,.036,0,-.176),j===0?sand:color,M.cloth);
      }
    }
    for(let j=-4;j<=4;j++){
      const c=j*.233;
      const q=t(c,-.821,.067),r=t(c,-.926-.043*cos(j*1.3),.068);
      beam(m,q,r,.018,'#bb956e',M.cloth,.024,4);
      turn(m,r,[[.057,-.066],[.041,.041],[.022,.071]],j%2?sand:blue,M.flat,6);
      for(const sg of [-1,1])beam(m,r,add(r,.031*sg,0,-.278),.018,ivory,M.cloth,.009,4);
    }
    paving(m,4.59,3.16,'#c08959');
    const rug=(x,y,z=.184)=>[x,.62+y,z];
    m.quad(rug(-2.019,-2.481),rug(2.019,-2.481),rug(2.019,2.481),rug(-2.019,2.481),'#724642',M.cloth);
    for(let j=-1;j<=1;j++){
      const p=(a,r,h)=>rug(r*cos(a),j*1.387+r*.914*sin(a),.194+h);
      for(let i=0;i<14;i++){
        const a=i*TAU/14;
        const A=p(a,.19,.012),B=p(a+.254,.279,.012),C=p(a+.412,.517,.012),D=p(a,.581,.012);
        m.quad(A,B,C,D,i%2?'#9d6752':'#b68a59',M.cloth);
        m.tri(A,D,p(a-.23,.316,.012),i%2?blue:'#815650',M.cloth);
      }
      for(const side of [-1,1]){
        const A=(x,y,h)=>rug(side*x,j*1.387+y,.201+h);
        m.quad(A(.69,0,0),A(1.191,.58,0),A(1.577,0,0),A(1.191,-.58,0),blue,M.cloth);
        m.quad(A(.807,0,.008),A(1.174,.41,.008),A(1.438,0,.008),A(1.174,-.41,.008),'#ac7656',M.cloth);
        for(let i=-1;i<=1;i++){
          m.tri(A(1.166,i*.113-.05,.019),A(1.312,i*.123,.019),A(1.166,i*.113+.05,.019),sand,M.cloth);
        }
      }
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
    beam(m,[-.743,-2.583,4.826],[-1.765,-2.671,4.681],.051,'#98773d',M.plank,.044,7);
    beam(m,[-1.765,-2.671,4.681],[-1.765,-2.671,4.571],.047,bronze,M.metal,.036,7);
    jar(m,[1.64,-2.616,3.19],.382,2.025,ivory,blue,1,1);
    bowls([2.697,-2.632,3.19],2);
    clayLoft(m,blue,sand,bowls);
    bench(m,3.516,.24,.639,1.98,2.46,'#985f41');
    bowls([3.509,-1.063,2.46],3);
    jar(m,[3.568,.158,2.46],.508,2.633,purple,sand,1,2);
    jar(m,[3.462,1.539,2.46],.477,1.623,'#b47848',blue,0,1);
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
      const x=sg*3.466;
      pendant(m,[x,2.633,7.437],at(.5+x/9.62,.897)[2],blue,'#e6bd79',1.156);
    }
    // 作坊东侧晾陶，西侧给骆驼和行人的相遇处留出空间。
    // 晾陶在坡脚，不把罐底一点当作整个底圈。就地从硬土压出稍高的平托，高处能承重，低侧没有悬边。
    for(const [x,y,r,h,mode] of [[4.28,4.53,.605,3.1,1],[3.03,4.085,.471,1.757,0],[3.24,5.371,.541,2.317,2]]){
      const base=r*[.57,.41,.29][mode]+.096;
      let level=floor(x,y);
      const toe=[];
      for(let i=0;i<14;i++){
        const angle=TAU*i/14,rad=base*(1.22+.137*H(i,mode+23));
        const u=x+rad*cos(angle),v=y+rad*sin(angle);
        level=max(level,floor(x+base*cos(angle),y+base*sin(angle)));
        toe.push([u,v,floor(u,v)-.091]);
      }
      const top=[x,y,level+.093];
      for(let i=0;i<14;i++){
        const a=xyz(top,TAU*i/14,base),b=xyz(top,TAU*(i+1)/14,base);
        m.tri(a,b,top,'#a57449',M.soil);
        m.quad(a,toe[i],toe[(i+1)%14],b,'#976443',M.soil);
      }
      jar(m,add(top,0,0,-.012),r,h,mode===1?blue:red,sand,mode,2);
    }
    for(const x of [-1.709,2.681]){
      const q=[x,-2.649,x<0?3.977:3.677];
      turn(m,q,[[.277,-.119],[.329,.027],[.237,.091]],'#594133',M.soil,14);
      for(let i=0;i<14;i++){
        const b=xyz(q,i*2.4,.114,.013),d=.143+.199*H(i,15);
        const a=i*2.4+x,rise=.215+.438*H(i,7),w=.066+.041*H(i,x);
        const leaf=mix('#466244','#96a065',H(i,x));
        blade(m,b,a,d,rise,w,.217,leaf);
      }
    }
    hungLamp(m,'desert',at(.5,.408)[2],blue);
  }
  function net(m,p,w,h,color){
    // 每个结点同时承担左右两股网线，外缘进框收头，底端的石坠拉住一道湿网。
    const nx=22,ny=14;
    function at(i,j){
      const t=i/nx,r=j/ny;
      return add(p,w*(t-.5),.124*sin(t*9+r)*sin(Math.PI*t),-h*(r+.11*sin(Math.PI*t))+.074*r*cos(t*19));
    }
    for(let j=0;j<ny;j++){
      for(let i=j%2;i<=nx;i+=2){
        const q=at(i,j);
        for(const sg of [-1,1]){
          if(i+sg>=0&&i+sg<=nx)beam(m,q,at(i+sg,j+1),.0121,
            sg<0?color:tone(color,.831),M.cloth,.011,3);
        }
        if(i%4===0&&j%4===2)m.ball(...q,.022,.054,oak,M.cloth,3,5);
      }
    }
    for(const i of [0,nx]){
      const rim=Array.from({length:8},(_,j)=>[...at(i,j*2),.021]);
      tube(m,rim,'#8a643b',M.cloth,5);
    }
    for(const j of [0,ny]){
      const row=Array.from({length:12},(_,i)=>[...at(i*2,j),j?.018:.034]);
      tube(m,row,color,M.cloth,5);
      for(let i=0;i<=nx;i+=4){
        const q=at(i,j);
        if(!j){
          turn(m,q,[[.082,-.182],[.108,-.06],[.108,.066],[.065,.187]],i%8?'#ae593d':'#ceb88e',M.plank,8);
          hoop(m,add(q,0,0,.053),.108,.012,'#b48652',M.cloth,'z',8);
        }else{
          beam(m,q,add(q,0,0,-.087),.016,'#916f52',M.cloth,.014,4);
          turn(m,add(q,0,0,-.077),[[.055,-.181],[.069,-.054],[.019,0]],'#606067',M.stone,7);
        }
      }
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
  // 幼鱼的眼圈和鳃从同一个躯干截面取点。尾柄要落进尾鳍根部，转向时不能和身体脱开。
  function fry(m,p,a,s,shade,wag=0,smoked=false){
    const full=s>1,n=smoked?16:full?12:7;
    const bend=d=>wag*max(0,d+.093)**2;
    const point=(d,y,z)=>xyz(p,a,d*s,z*s,(y+bend(d))*s);
    const tint=mix(shade,smoked?'#e6ad74':'#b5dfcf',.654),gold=mix(shade,'#cb9251',.471);
    const dark=tone(shade,.592),gill=mix(shade,'#613829',.614);
    const profile=[[-.284,.009,.027,.049],[-.247,.041,.076,.066],[-.184,.065,.123,.082],
      [-.096,.085,.142,.087],[.009,.077,.133,.081],[.104,.046,.077,.073],
      [.173,.021,.046,.068],[.204,.017,.036,.067]];
    // 熏架离眼近，腹线取原断面之间的圆弧。活鱼的摆尾与水下取样不走这一支。
    const rows=smoked?profile.flatMap((q,j)=>{
      if(!j)return [q];
      const x=profile[j-1],lo=profile[max(0,j-2)],hi=profile[min(j+1,profile.length-1)];
      return [x.map((v,k)=>k===0?.5*(v+q[k]):.5625*(v+q[k])-.0625*(lo[k]+hi[k])),q];
    }):profile;
    let previous;
    for(const [x,r,h,z] of rows){
      const ring=[];
      for(let j=0;j<n;j++){
        const b=TAU*j/n,u=cos(b),v=sin(b);
        const C=smoked?
          mix(v<0?tint:shade,v<0?shade:dark,v<0?clamp(v+1.08):clamp(.097+v*.843)):
          v<-.14?mix(tint,shade,max(0,v+.8)):mix(shade,dark,v*.557);
        const slant=x<-.201?-.595:x>.044?.331:0;
        const N=norm(-sin(a)*u+cos(a)*slant,cos(a)*u+sin(a)*slant,v*1.388);
        ring.push({p:point(x,r*u,z+h*v),n:N,c:C});
      }
      if(previous)strip(m,previous,ring,M.flat);
      if(x===profile[0][0]||x===profile.at(-1)[0]){
        for(let j=0;j<n;j++)m.tri(ring[j].p,ring[(j+1)%n].p,point(x,0,z),dark,M.flat);
      }
      previous=ring;
    }
    // 眼睛的中心略埋进眉骨，别让嘴和眼在低面数的小鱼上悬空。
    for(const sg of [-1,1]){
      const pt=(x,y,z)=>point(x,sg*y,z);
      if(full){
        const at=(d,r=.023,t=.061)=>pt(-.204+r*cos(d)*(smoked?.715:1),t,.124+K*r*sin(d)*(smoked?.715:1));
        for(let j=0;j<10;j++){
          const t=j*TAU/10,b=(j+1)*TAU/10;
          m.quad(at(t,.029,.047),at(b,.029,.047),at(b,.023,.063),at(t,.023,.063),gold,M.flat);
          m.tri(at(t,.023,.063),at(b,.023,.063),pt(-.204,.07,.124),iron,M.flat);
        }
        m.ball(...pt(-.213,.068,.145),smoked?.003:.005,smoked?.007:.013,smoked?'#d7a254':ivory,M.flat,3,5);
        const g=[pt(-.173,.043,.153),pt(-.138,.077,.136),pt(-.126,.077,.073),pt(-.146,.061,.016)];
        const inner=g.map((q,i)=>add(q,.007*cos(a),.007*sin(a),-.011+i*.004));
        for(let j=0;j<3;j++)m.quad(g[j],g[j+1],inner[j+1],inner[j],gill,M.flat);
        if(smoked){
          // 切纹随着朝向翻面，阴面和阳面各一笔，不能透出鱼腹。
          const skin=(x,t,h=.0015)=>{
            const j=rows.findIndex(q=>q[0]>x),A=rows[j-1],B=rows[j];
            const f=(x-A[0])/(B[0]-A[0]),r=lerp(A[1],B[1],f),w=lerp(A[2],B[2],f);
            return pt(x,h+r*cos(t),lerp(A[3],B[3],f)+w*sin(t));
          };
          for(let k=0;k<4;k++){
            const cut=(l,w)=>skin(-.109+.057*k+.039*l+w*sin(Math.PI*l),.83-l*1.008);
            for(let l=0;l<6;l++){
              const t=l/6,u=(l+1)/6;
              m.quad(cut(t,0),cut(t,.008),cut(u,.008),cut(u,0),'#653824',M.flat);
              m.quad(cut(t,0),cut(t,-.007),cut(u,-.007),cut(u,0),'#d7a468',M.flat);
            }
          }
        }else for(let j=0;j<5;j++){
          const x=-.087+.042*j,r=.086-.008*j-.014*j*j*.09;
          const u=pt(x,r,.098);
          m.tri(u,pt(x+.024,r-.008,.123),pt(x+.038,r-.009,.092),j%2?gold:tint,M.flat);
        }
      }else m.ball(...pt(-.197,.052,.118),.017,.039,iron,M.flat,3,5);
      const root=pt(-.108,.078,.072),c=pt(-.014,.112,.003),d=pt(.058,.103,.032);
      m.tri(root,c,d,gold,M.flat);m.tri(root,pt(-.036,.079,.079),d,shade,M.flat);
    }
    for(const sg of [-1,1]){
      const tail=(x,h,y=0)=>point(x,y,.067+sg*h);
      const root=tail(.161,.01),A=tail(.197,.023),B=tail(.31,.194,.009),C=tail(.267,0,-.016);
      m.tri(root,A,B,shade,M.flat);m.tri(root,B,C,gold,M.flat);
      m.tri(root,tail(.264,.106,.001),tail(.276,.117,.002),dark,M.flat);
    }
    const fin=[point(-.106,0,.207),point(-.023,0,.323),point(.078,0,.211),point(.094,0,.111)];
    m.quad(...fin,dark,M.flat);
  }
  function reedVault(m,roofAt,o){
    const driftwood='#65452e',ochre='#987849',green='#466756';
    for(const v of [.028,.416,.817,.994]){
      const path=Array.from({length:37},(_,j)=>[...add(roofAt(j/36,v),0,0,-.378),.137]);
      tube(m,path,driftwood,M.plank,7,.096,true);
      if(v>.951)tube(m,path.map(([x,y,z])=>[x,y+.142,z-.06,.042]),ochre,M.plank,5);
    }
    for(let i=0;i<36;i++){
      for(let j=0;j<4;j++){
        const u=i/36,v=j*.25;
        const edge=(t,s,h=0)=>add(roofAt(u+t/36,v+s*.25),0,0,h);
        const color=mix('#806445','#c3a367',H(i,j));
        const lip=j===0?.216:.162;
        const A=edge(0,0,lip),B=edge(1,0,lip),C=edge(1,1,.041),D=edge(0,1,.041);
        m.quad(A,B,C,D,j===3||i%9===0?mix(green,color,.531):color,M.pthatch);
        m.quad(A,B,add(B,0,0,-lip-.048),add(A,0,0,-lip-.048),tone(color,.769),M.pthatch);
      }
      const root=roofAt(i/36,1),next=roofAt((i+1)/36,1);
      for(let j=0;j<6;j++){
        const t=.15*j+.079,p=mid(root,next,t);
        const q=add(p,-.04+.074*H(j,i),.131+.123*H(i,j),-.554-.58*H(31+i,j));
        const c=mix('#6d6241','#c6ab6d',H(j+3,i));
        m.tri(add(p,-.043,0,0),q,add(p,.047,0,-.046),c,M.pthatch);
        m.tri(add(p,.047,0,-.046),q,add(q,.028,-.032,.416),tone(c,.83),M.pthatch);
      }
    }
    for(const sg of [-1,1]){
      const edge=sg<0?0:1,front=roofAt(edge,1);
      const b=add(front,sg*.153,.394,.892);
      const hip=Array.from({length:11},(_,i)=>[...add(roofAt(edge,i*.1),0,0,-.096),.132]);
      hip.push([...b,.072],[...add(b,-sg*.107,.158,.417),.038]);
      tube(m,hip,'#60422b',M.plank,7,.093,true);
      // 沿湖侧的风帘留三分之二敞开，迎风面压一道铜色折边。绑绳从上梁收至腰横木。
      const q=(u,v)=>[sg*(4.288+.14*sin(u*8+v*5)+.091*v),-2.541+u*4.998,
        10.112+u*2.73-v*((sg<0?1.951:3.863)+1.467*sin(u*3.142))+.089*cos(u*33)];
      panel(m,q,23,8,(i,j)=>j===7?'#946446':i%5<2?'#657860':'#75866b',M.pthatch);
      for(let i=0;i<12;i++){
        const u=i/11;
        beam(m,q(u,0),add(roofAt(.5+sg*.401,.124+.739*u),0,0,-.126),.019,'#926c49',M.cloth,.021,4);
      }
      // 给靠门两根柱补斜撑、毡带和一串暖色网漂。
      const post=[sg*4.31,2.59,8.388],tip=add(roofAt(.5+sg*.213,.817),0,0,-.342);
      arc(m,post,[sg*3.784,2.548,11.994],tip,.116,.098,driftwood,M.plank,6,8);
      const cable=arc(m,add(post,0,.146,.924),[sg*3.26,2.972,8.417],[sg*2.389,2.658,12.416],
        .036,.032,'#865e3d',M.cloth,5,11);
      for(let i=1;i<cable.length-1;i++)if(i%2===1){
        const p=cable[i];
        turn(m,p,[[.063,-.263],[.101,-.116],[.116,.069],[.072,.239]],
          i%4===1?'#e1bc7a':'#a65135',M.plank,8);
        hoop(m,add(p,0,0,-.053),.117,.013,'#ece0b2',M.cloth,'z',8);
      }
      if(!o.snowy){
        const x=sg*4.31;
        const pattern=[[x,2.666,2.557,.048],[x+sg*.163,2.693,4.486,.053],
          [x-sg*.063,2.666,7.182,.038],[x+sg*.089,2.687,8.769,.016]];
        eglantine(m,pattern,481+sg,sg<0?14:9,.343,false);
      }
    }
    if(o.snowy)snowCap(m,roofAt,(u,v)=>.214+.132*sin(17*u+v*6)+.207*u*sin(9*v),32,12);
  }
  // 一排发酵罐摆在量鱼台上方，挂网背后仍能透光。外侧几根管束只占靠墙的一条。
  function pickleShelf(m){
    const a=-2.343;
    m.box(-1.423,-2.61,5.177,.151,-2.103,5.362,'#8b643d',M.plank);
    for(const x of [-1.335,.043]){
      for(const y of [-2.561,-2.16]){
        beam(m,[x,y,5.201],[x,-2.597,9.83],.023,'#8c6944',M.cloth,.017,4);
      }
      m.disc(x,-2.095,5.267,.037,'v','#bf9055',M.metal,6);
    }
    jar(m,[-.491,a,5.373],.262,1.274,'#5b7267','#ccad73',3);
    jar(m,[-1.041,a,5.373],.226,1.032,'#ac774e','#d2b177',3);
    turn(m,[-1.041,a,6.411],[[.163,0],[.177,.085],[.115,.151],[.054,.197]],honey,M.plank,11);
    for(let i=0;i<8;i++)blade(m,[-.491,a,6.421],2.398*i,.134,.071+.095*H(i,8),.061,.118,
      i%2?'#697843':'#949453');
  }
  function bayRoots(m,s){
    for(const side of [-1,1]){
      const j=side<0?2:1,stage=s.a[j]||s.grown?.[j];
      if(!stage)continue;
      const q=[side*3.218,-1.648,1.634];
      for(let i=0;i<11;i++){
        const a=i*2.398+side,p=xyz(q,a,.232*H(i,j));
        blade(m,p,a,.17+.297*H(i,29),.746+.876*H(i,j),.048,.277,i%2?'#577949':'#8f9b54');
        if(i%3===1){
          const b=xyz(p,a,.193,.631+1.646*H(j,i));
          beam(m,p,b,.019,'#728454',M.leaf,.014,4);
          turn(m,b,[[.032,0],[.04,.393],[.027,.562]],'#895946',M.leaf,6);
        }
      }
      if(stage===2)lily(m,[side*3.319,-1.124,1.613],side*2.76,.273,true);
    }
  }
  function hatchlings(m,s,o,far){
    if(far)return;
    const time=o.t,a=current('lake');
    // 后排两只养根桶慢游，右手的浅水分苗槽先见小鱼，再到后排桌上的量尺。
    for(const sg of [-1,1]){
      const center=[sg*2.68,-1.13,1.591];
      for(let i=0;i<2;i++){
        const t=time*(.566+.157*H(0,sg))+Math.PI*i+sg*1.55;
        const r=.496+.103*sin(2.39*t+.217*sg);
        const p=xyz(center,t,r,.017*cos(time*2.2+i));
        fry(m,p,t-1.571,.74-.046*i,i?'#a0603e':'#48777c',.577*sin(time*8.11+i));
        if(!i)hoop(m,add(p,0,0,.023),.214+.036*sin(time*2.071),.009,'#a6cbbe',M.flat,'z',13,t-.918,t+.693);
      }
    }
    for(let i=0;i<3;i++){
      const t=time*.787+i*TAU/3+.137*sin(time*1.795+i),r=.369+.027*i;
      const p=[2.632+.823*cos(t),1.147+r*sin(t),2.227+.022*sin(2.71*t)];
      const angle=Math.atan2(-r*cos(t),.823*sin(t));
      fry(m,p,angle,.571-i*.048,i===1?'#a9593b':'#486571',.675*sin(time*12.21+i));
      if(i===1)hoop(m,add(p,0,0,.031),.093,.009,'#c0d5b4',M.flat,'z',9,angle-.891,angle+.921);
    }
    const slide=a.key==='stocking'?a.peak:0;
    // 到量程末端，滑尺落在青鱼尾端。两尾鱼各留出摆尾和转身的长度。
    for(const i of [-1,1]){
      const x=i<0?.239+.056*slide:1.093-.066*slide,y=-2.487+.023*sin(time*1.716+i);
      const theta=.109*sin(time*.872+i);
      fry(m,[x,y,3.438],theta,1.055,i>0?'#b36a43':'#4c777b',.633*sin(time*7.761+i));
    }
    // 两端滑脚在木沿上同步移动，窄铜桥越过背鳍。销轴和短柄仍沿原来的弧线拨动。
    const x=gaugePin(slide)[0];
    tube(m,[[x,-2.748,3.675,.017],[x,-2.748,3.831,.016],
      [x,-2.72,3.898,.014],[x,-2.679,3.917,.011],
      [x,-2.295,3.917,.011],[x,-2.254,3.898,.014],
      [x,-2.226,3.831,.016],[x,-2.226,3.675,.017]],'#ae834e',M.metal,6);
    for(const y of [-2.748,-2.226]){
      turn(m,[x,y,3.591],[[.041,-.044],[.049,-.016],[.032,.086],[.024,.143]],'#9a733d',M.metal,6);
    }
    // 前沿有一根短柄拨尺。滑销卡在长臂的槽里，短臂只需转动一小段，
    // 不必把一条前肢从水槽的最左端生拉到最右端。
    const fulcrum=[.2205,-2.112,3.673],knob=gaugeLever(slide),pin=gaugePin(slide);
    const outside=mid(fulcrum,pin,1+.027/hypot(pin[0]-fulcrum[0],.114));
    beam(m,[.22,-2.193,3.341],fulcrum,.029,bronze,M.metal,.022,6);
    beam(m,knob,fulcrum,.024,bronze,M.metal,.031,6);
    for(const sg of [-1,1]){
      const d=.026*sg,t=Math.atan2(pin[1]-fulcrum[1],pin[0]-fulcrum[0]);
      const edge=p=>add(p,-sin(t)*d,cos(t)*d,0);
      beam(m,edge(fulcrum),edge(outside),.009,brass,M.metal,.011,4);
    }
    m.ball(...fulcrum,.035,.061,brass,M.metal,4,8);
    turn(m,knob,[[.023,-.041],[.043,.009],[.041,.084],[.027,.119]],'#865334',M.plank,8);
    const lift=a.key==='ferment'?a.peak:0;
    const lid=pickleLid(lift);
    turn(m,lid,[[.181,0],[.191,.077],[.118,.148],[.054,.188]],
      '#865436',M.plank,9);
    liftBow(m,lid,workstations.lake.ferment.contact({peak:lift})[0]);
  }
  function sortingRace(m){
    // 一条窄长槽能看清同批幼鱼的体长，蓝纱分隔的浅端晾着浸湿的抄袋。
    const x=2.635,y=1.236,wood='#966443',rim='#4b6a64',weft='#c59f70';
    bench(m,x,y,1.209,.864,1.179,wood);
    const side=(s,z,d=0)=>[x+s*(1.061+z*.128+d),y,z+1.161];
    for(const s of [-1,1]){
      for(let i=0;i<6;i++){
        const a=1.427*i/6,b=1.427*(i+1)/6,u=side(s,a),v=side(s,b);
        const l=.777+.039*a,r=.777+.039*b;
        m.quad(add(u,0,-l,0),add(v,0,-r,0),add(v,0,r,0),add(u,0,l,0),i%3?wood:'#7f583d',M.plank);
        const p=add(u,0,-l,0),q=add(u,0,l,0);
        beam(m,p,q,.027,'#63483b',M.plank,.026,4);
        const h=add(side(-s,a),0,l*s,0),t=add(side(-s,b),0,r*s,0);
        m.quad(add(u,0,l*s,0),add(v,0,r*s,0),t,h,i%2?wood:'#a0734f',M.plank);
      }
      const top=side(s,1.427);
      beam(m,add(top,0,-.907,0),add(top,0,.907,0),.055,rim,M.plank,.056,7);
      beam(m,add(top,0,.829*s,0),add(side(-s,1.427),0,.829*s,0),.054,rim);
      for(const d of [-.811,.811]){
        beam(m,add(side(s,-.021),0,d,0),add(top,0,d,.133),.067,'#61493f');
      }
      for(const dx of [-.823,.78]){
        beam(m,[x+dx,y+.872*s,1.126],[x+dx,y+.866*s,2.667],.031,'#5a5a54',M.metal,.042,5);
      }
    }
    const water=(u,v)=>[x+(u-.5)*2.398,y+(v-.5)*1.617,2.235+.009*sin(17*u+6*v)];
    panel(m,water,14,6,(i,j)=>j===5?'#78968d':(i+j)%5?'#66928b':'#7f9d91',M.water);
    for(let i=0;i<5;i++){
      const q=water(.713-i*.121,.344+.063*(i%3));
      m.tri(q,add(q,.187,.038,.028),add(q,.077,.091,.018),'#a1bcaa',M.flat);
    }
    const net=(u,v)=>[x-1.193+u*2.394,y+.566+v*.261,2.602-.489*sin(v*Math.PI)*sin(u*Math.PI)];
    for(let i=0;i<=22;i++)for(let j=0;j<3;j++){
      const u=i/22,v=j/3;
      beam(m,net(u,v),net(u,v+1/3),.009,weft,M.cloth,.009,3);
      if(i<22)beam(m,net(u,v),net(u+1/22,v),.01,rim,M.cloth,.009,3);
    }
    for(const u of [0,1])beam(m,net(u,0),net(u,1),.032,walnut);
    for(const v of [0,1])beam(m,net(0,v),net(1,v),.023,weft,M.cloth,.021);
    for(const i of [1,6,15,20]){
      const p=net(i/22,0);
      turn(m,p,[[.042,-.079],[.066,-.021],[.066,.11],[.047,.138]],i<12?'#a55c3e':ivory,M.plank,7);
    }
    // 左边是能抬到栈桥上的放流筐。湿帆布坠向中间，肩杠穿过四角的麻绳，入口不设槛。
    const q=[-2.725,1.434,.181],span=.604;
    const sling=(u,v)=>add(q,(u-.5)*1.88,(v-.5)*span*2,
      2.849-(1.714+.477*sin(Math.PI*u)-.087*sin(15*u+v*2.17))*sin(Math.PI*v));
    for(const sg of [-1,1]){
      const r=add(q,sg*.822,0,0);
      for(const s of [-1,1]){
        const p=add(r,.067*s,s*.811,0);
        beam(m,p,add(r,-.058*s,-s*.609,2.923),.072,oak,M.plank,.077);
      }
      beam(m,add(r,0,-.731,.341),add(r,0,.731,.341),.052,walnut);
    }
    for(const v of [0,1]){
      const h=sling(0,v);
      beam(m,add(h,-.234,0,0),add(h,2.139,0,0),.068,walnut,M.plank,.065);
      for(const u of [.074,.92]){
        const p=sling(u,v);
        beam(m,add(p,-.056,0,0),add(p,.062,0,0),.093,'#b78b57',M.cloth,.094,8);
      }
    }
    panel(m,sling,19,17,(i,j)=>i===1||i===17?rim:i===2||i===16?'#a86746':j>6&&j<12?'#9b9c7f':'#cfbd92');
    for(const u of [0,1])for(let j=0;j<17;j++)beam(m,sling(u,j/17),sling(u,(j+1)/17),.018,rim,M.cloth,.02,4);
  }
  // 放流口的东脚跨在深槽一侧。斜撑分别托住两条龙骨，背流处的卵石缝给小鱼留出躲藏空间。
  function wetPierFoot(m,x,y,deck,water,floor){
    const foot=floor(x,y),node=[x,y,foot+.913];
    // 旧桩用一根削过的硬木。泡水发乌、干湿交替的苔线和出水木纹都落在同一层表皮。
    const profile=[[foot-.24,.151,'#304238'],[foot+.22,.142,'#485344'],
      [foot+1.134,.134,'#594937'],[water-1.15,.127,'#63503e'],[water-.463,.121,'#485443'],
      [water-.185,.128,'#697048'],[water+.085,.122,'#898050'],[water+.242,.116,'#7c543c'],
      [deck+.35,.1,walnut]];
    tube(m,profile.map(([z,r,c])=>[x,y,z,r,c]),walnut,M.bark,10,.046,true);
    for(const [dx,dy] of [[-2.043,0],[-.077,2.9]]){
      const end=[x+dx,y+dy,deck-.325],start=add(node,0,0,dy?.21:0);
      const mark=mid(start,end,clamp((water-.31-start[2])/(end[2]-start[2])));
      const pin=mid(start,mark,.837);
      tube(m,[[...start,.111,'#433933'],[...pin,.101,'#565346'],[...mark,.107,'#686442'],
        [...end,.087,'#845b3e']],walnut,M.plank,7,.037);
      beam(m,[x,y,pin[2]],pin,.063,'#535445',M.bark,.06,6);
      beam(m,add(pin,dy?-.109:0,dy?0:-.109,0),add(pin,dy?.109:0,dy?0:.109,0),
        .04,'#776448',M.metal,.042,6);
    }
    turn(m,node,[[.126,-.202,'#383533'],[.158,-.139,'#8b7650'],[.163,-.107,'#535345'],
      [.154,.256,'#43463e'],[.153,.286,'#86714d'],[.122,.321]],'#494735',M.metal,10,false);
    for(const a of [-.714,.374,1.77,3.11]){
      const p=xyz(node,a,.132,.069);
      beam(m,p,xyz(p,a,.046),.035,'#896a43',M.metal,.029,6);
    }
    // 薄壳从窄根沿生长纹张开，浅色唇缘向外，靠桩的一瓣埋入木缝。
    for(let i=0;i<6;i++){
      const a=[-.59,-.91,.238,.374,1.583,3.941][i],p=xyz(node,a,.117,
        [-.353,-.64,.646,.956,-.381,.623][i]);
      const s=.032+.028*H(i,259),d=cos(a)*s,e=sin(a)*s;
      turn(m,p,[[s*.25,-s*2.574,'#394538'],[s*.831,-s*.617,'#544f3b',d*.49,e*.49],
        [s,s*.967,'#6d5d3f',d*.762,e*.762],[s*.917,s*1.367,'#ad9970',d*.804,e*.804],
        [s*.393,s*1.493,'#504435',d*.94,e*.94]],walnut,M.flat,6);
    }
    // 东脚实际落在陡坡上。卵石边沿逐点压进泥里，不能用轮廓完全等高的薄片。
    for(let i=0;i<12;i++){
      const a=i*2.374+1.68,d=.214+.643*H(i,444),q=xyz(node,a,d);
      const w=.083+.171*H(i,146),h=w*(.94+.348*H(i,431)),n=i<6?7:5;
      const ink=mix('#465c56','#a99e75',H(i,47)),axis=a+.41;
      q[2]=floor(q[0],q[1]);
      const top={p:add(q,0,0,h),n:[0,0,1],c:tone(ink,1.173)},rim=[],base=[];
      for(let j=0;j<n;j++){
        const b=TAU*j/n+.119*H(j,i),r=w*(.853+.221*H(i+41,j));
        const p=xyz(q,axis,r*cos(b),0,r*.724*sin(b));
        p[2]=floor(p[0],p[1])-.095;
        const edge=mid(q,p,.841);
        edge[2]=floor(edge[0],edge[1])+h*(.351+.26*H(j,i+5));
        const dx=p[0]-q[0],dy=p[1]-q[1];
        base.push({p,n:norm(dx,dy,.012),c:tone(ink,.514)});
        rim.push({p:edge,n:norm(dx,dy,r*.674),c:tone(ink,.784+.172*H(i+57,j))});
      }
      strip(m,base,rim,M.rock);
      for(let j=0;j<n;j++)tri(m,rim[j],rim[(j+1)%n],top,M.rock);
      if(i%3===0){
        const shoot=xyz(q,axis+.176,w*.873);
        shoot[2]=floor(shoot[0],shoot[1])-.051;
        for(let j=0;j<6;j++){
          const b=j*2.39+a,stem=.314+.736*H(i+51,j);
          blade(m,shoot,b,.132+.123*H(j,i+23),stem,.031+.031*H(i,j),.143,
            mix('#396047','#91af6e',H(i+71,j)));
        }
      }
    }
    const old=m.sway;
    for(let i=0;i<15;i++){
      const a=i*.414,p=xyz(node,a,.104,2.589+.209*sin(a*1.707)+.14*H(i,53));
      m.sway=.019;
      blade(m,p,a,.046+.053*H(i,82),-.181-.568*H(24,i),.027,.117,
        mix('#495532','#89a85f',H(11,i)));
    }
    m.sway=old;
  }
  // 旧码头西侧通往补苗泥台，东侧只有靠陆的一截是去浅滩的石阶。
  // 沿着斜岸量实际高度，保留东边水下的桩脚与鱼道。底面压进土中，磨圆的顶面也是碰撞面。
  const pierSteps=[
    [-1,-.373,.592,1.159,1.748,1.306,52],
    [-1,.644,1.538,1.171,1.874,1.334,426],
    [-1,1.608,2.558,1.153,1.994,1.454,136],
    [-1,2.634,3.736,1.157,1.772,1.596,99],
    [1,2.617,3.704,1.162,1.742,1.313,451],
    [1,3.776,4.731,1.158,1.809,1.457,651]
  ];
  function pierGap(u,v){
    const x=u-pier.x,y=v-pier.y;
    if(abs(x)>3.3||y<-1.5||y>pier.length+1.5)return 3;
    let gap=hypot(max(0,abs(x)-pier.half),max(0,-y,y-pier.length));
    for(const [s,a,b,,end] of pierSteps){
      if(x*s<0)continue;
      gap=min(gap,hypot(max(0,abs(x)-end-.046),max(0,a-y-.04,y-b-.04)));
    }
    return gap;
  }
  function pierSill(m,o,floor,x0,y0){
    const mark=m.pick,old=m.sway;
    m.pk(0);m.sway=-64;
    // 压在平板下的窄边、断口和对着泥岸的圆肩各不相同，相邻两石沿同一条斜缝咬合。
    // 坐标是每块踏脚石自身的宽、深比例，不把码头方向硬套在踏石长边上。
    const cuts=[
      [-.22,.14,[[.13,.04],[.49,-.03],[.81,.03],[1.07,.27],[.92,.7],[.72,.98],[.13,1],[0,.69],[-.06,.28]]],
      [.14,-.15,[[.2,0],[.79,.01],[1.09,.15],[.94,.41],[.91,.79],[.69,1],[.15,1],[-.08,.66],[0,.26]]],
      [-.15,.124,[[.11,0],[.7,.01],[.91,.16],[.9,.33],[1.04,.56],[.86,.9],[.69,1],[.12,1],[.01,.77],[-.052,.19]]],
      [.124,-.087,[[.12,0],[.59,.01],[.94,.09],[.99,.56],[.83,.87],[.61,1.06],[.24,.93],[-.08,.74],[-.02,.22]]],
      [.154,-.11,[[.04,.16],[.52,0],[.94,.1],[1.046,.44],[.77,.95],[.65,1],[.06,.96],[-.1,.61]]],
      [-.11,.158,[[.2,.06],[.79,0],[1,.16],[.89,.34],[.92,.7],[.53,.95],[.1,.92],[0,.61],[-.05,.25]]]
    ];
    function block(index,side,from,to,start,end,level,sd){
      const hue=H(sd,3),stone=mix('#898679','#b0a189',hue),width=end-start;
      const top=level-o.z0,pale=tone(stone,1.071),up=[0,0,1];
      const cap=[x0+side*(start+width*(.43+H(sd,56)*.107)),y0+lerp(from,to,.508),top];
      const [rake,run,ring]=cuts[index],N=ring.length;
      const corners=ring.map(([f,g],i)=>{
        const u=x0+side*(start+width*f),v=y0+lerp(from,to,g)+lerp(rake,run,g)*(f-.5);
        const sun=H(sd,i+93),exposed=H(i,sd+66);
        const p=[u,v,top-.092-sun*.132],b=mid(p,cap,-.219-.137*sun);
        const rim=mid(p,cap,.059+.189*exposed);
        rim[2]=top-.013-.044*sun;
        b[2]=min(p[2]-.17,floor(b[0],b[1])-.32);
        const wet=clamp(.14+.343*(v<cap[1])+.271*H(sd,i+577));
        const weather=mix(stone,o.snowy?'#798383':'#788557',wet*(f>.58?.68:.43));
        // 石根略向外放脚，湿土从石根内侧向外没入原坡，顺带填平根部两石之间的通缝。
        const mud=mid(p,cap,.024),heel=mid(p,cap,-(.372+.297*H(i,sd+8)));
        mud[2]=min(top-.237-.144*exposed,p[2]-.067,H(sd,i+216)*.183+floor(u,v)+.312);
        heel[2]=min(mud[2]-.109,floor(heel[0],heel[1])-.11);
        const foot=mix(o.snowy?'#725f4b':'#837052',o.snowy?'#a9afac':'#7f8e56',wet);
        const n=norm(u-cap[0],v-cap[1],.556);
        const crest=norm(n[0],n[1],1.523);
        return {
          base:{p:b,n,c:tone(stone,.773)},edge:{p,n,c:mix(stone,weather,.63)},
          rim:{p:rim,n:crest,c:weather},mud:{p:mud,n:crest,c:foot},heel:{p:heel,n:up,c:mix(foot,'#6b8048',o.snowy?.04:.752)}
        };
      });
      if(side<0)corners.reverse();
      for(let i=0;i<N;i++){
        const a=corners[i],b=corners[(i+1)%N],w=H(sd,i+63);
        tri(m,a.base,b.base,b.edge,M.stone);tri(m,a.base,b.edge,a.edge,M.stone);
        tri(m,a.edge,b.edge,b.rim,M.stone);tri(m,a.edge,b.rim,a.rim,M.stone);
        m.triN(a.rim.p,b.rim.p,cap,a.rim.n,b.rim.n,up,a.rim.c,b.rim.c,pale,M.stone);
        tri(m,a.heel,b.heel,b.mud,M.soil);tri(m,a.heel,b.mud,a.mud,M.soil);
        // 小卷叶只在裂缘堆起的泥皮上扎根，长短有别，踏面不留漂浮的绿色薄片。
        if(o.snowy||side*(a.mud.p[0]-x0)<1.47||w<.32)continue;
        const knot=mid(mid(a.mud.p,b.mud.p,.413),a.heel.p,.231);
        const green=mix('#586139','#899e4c',w);
        m.sway=0;
        for(let j=0;j<4;j++){
          const t=j*2.139+i,r=.037+.049*H(j,i+sd),h=r*(.58+H(i,sd+j));
          const A=xyz(knot,t,r*.57,h*.702,r*.248),B=xyz(knot,t,r*.521,h*.89,-r*.314);
          const C=xyz(knot,t,r,h);
          m.triN(knot,A,B,up,up,up,tone(green,.634),green,green,M.leaf);
          m.triN(A,B,C,up,up,up,green,green,tone(green,1.23),M.leaf);
        }
        m.sway=-64;
      }
    }
    pierSteps.forEach((p,i)=>block(i,...p));
    m.sway=old;m.pk(mark);
  }
  function hatchery(m,o,pk,floor,at){
    // 窄船屋朝湖的一侧悬挑。鱼苗桶边缘的双色绳与漂子标示放流方向。
    const reed='#b79059',green='#3d625b';
    paving(m,4.48,2.78,'#a57b56');
    sortingRace(m);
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
      {
        const q=[sg*2.68,-1.13,.16];
        tub(m,q,1.167,1.78,sg,'#668d87');
        hoop(m,add(q,0,0,1.83),1.16,.041,green,M.plank,'z');
      }
      for(let j=0;j<2;j++){
        const x0=sg*(4.016+j*.273),y=1.441+j*.532;
        const P=[x0,y,.219],Q=[x0+sg*.277,y+.281,8.74-j*.651];
        beam(m,P,Q,.046,walnut);
        const edge=mid(P,Q,.222);
        m.quad(add(P,-.09,0,0),add(P,.08,0,0),add(edge,.17,0,0),add(edge,-.16,0,0),green,M.plank);
      }
    }
    function roofAt(u,v){
      const x=(u-.5)*10.58,y=(v-.5)*6.76;
      return [x,y,11.41+y*.52+2.77*(1-(x/5.29)**2)+.071*sin(x*6)+.711*(x/5.29)**8];
    }
    reedVault(m,roofAt,o);
    // 湖侧芦帘只遮住养根桶上方的斜阳，底边向入口卷起。站在中道依旧看得见栈桥。
    const hem=(u,v)=>[-4.305-.145*sin(Math.PI*v),-2.413+2.276*u,10.33-(2.83+1.592*(1-u)**2)*v];
    for(let j=0;j<21;j++){
      const v=j/20;
      for(let i=0;i<7;i++){
        const a=hem(i/7,v),b=hem((i+1)/7,v);
        m.quad(a,b,add(b,0,0,-.116),add(a,0,0,-.116),j===18||j<2?green:j%2?'#aa8257':'#b28b60',M.pthatch);
        if(j===20||j===0)beam(m,a,b,j===20?.097:.066,j===20?'#aa8257':oak,M.plank,undefined,6);
      }
    }
    for(const y of [-2.45,-.105]){
      const p=roofAt(.5-4.305/10.58,.5+y/6.76);
      beam(m,p,[-4.305,y,10.33],.049,walnut);
    }
    for(const u of [.061,.343,.898]){
      const b=hem(u,1);
      for(let k=0;k<9;k++)beam(m,add(hem(u,k/9),.029,0,0),add(hem(u,(k+1)/9),.03,0,0),.019,green,M.cloth,.019,5);
      beam(m,add(b,0,-.042,0),add(b,0,.041,0),.114,green,M.cloth,.112,6);
    }
    for(let j=0;j<36;j++){
      const a=roofAt(j/36,1),b=roofAt((j+1)/36,1);
      m.quad(a,b,add(b,0,0,-.45),add(a,0,0,-.45),green,M.plank);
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
    // 端木和两侧滑轨同高，滑脚归零时仍落在相同的平面。
    for(const x of [-.233,1.573])m.box(x-.041,-2.762,3.267,x+.045,-2.214,3.547,oak,M.plank);
    m.quad([-.228,-2.746,3.439],[1.575,-2.746,3.439],[1.575,-2.239,3.439],[-.228,-2.239,3.439],'#71b0b7',M.water);
    pickleShelf(m);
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
    shoreCarving(m,[0,3.41,13.323],.768,green,roofAt);
    hungLamp(m,'lake',10.52,green);
    // 原湿地栈桥单独留岸口；没有栏杆封住水面。
    const xx=pier.x-at.u,yy=pier.y-at.v,z=max(floor(xx,yy+6)+.225,2.13-o.z0);
    for(const sg of [-1,1]){
      const x=xx+sg*.983;
      beam(m,[x,yy,z-.325],[x,yy+6.275,z-.325],.114,walnut);
    }
    pierSill(m,o,floor,xx,yy);
    for(let j=0;j<11;j++){
      const y=yy+j*.58,seed=H(j,17),top=z-.014*H(j,462);
      const l=xx-1.19-.053*seed,r=xx+1.19+.081*H(j,33),v=y+.564;
      const c=j===6?'#ac8858':mix('#92755f','#b89c7f',.153+.527*H(j,56));
      const a=[l,y,top],b=[r,y,top],p=[r,v,top],q=[l,v,top],grain=1+Math.floor(H(j,71)*30);
      // 这段横板长边沿东西。磨损的端木较暗，板缝和横向年轮由真实板边界给出。
      sawnFace(m,a,b,p,q,c,grain);
      // 树脂褪去后的小裂口只开到端面一侧，方向沿木纹。
      if(j===1||j===4||j===7||j===9){
        const sign=j%2?1:-1,x=sign>0?l:r,at=(t,v)=>[x+t*sign,y+v,top+.005];
        const s=.118+.251*H(j,24),g=tone(c,.628);
        m.tri(at(.019,s),at(.271,s+.017),at(.015,s+.022),g,M.plank);
        m.tri(at(.029,s+.005),at(.399,s-.019),at(.112,s+.009),g,M.plank);
      }
      const side=tone(c,.742);
      for(const [A,B] of [[a,b],[b,p],[p,q],[q,a]]){
        m.quad(A,add(A,0,0,-.19),add(B,0,0,-.19),B,side,M.plank);
      }
      m.quad(add(q,0,0,-.19),add(p,0,0,-.19),add(b,0,0,-.19),add(a,0,0,-.19),side,M.plank);
      if(j%5)for(const sg of [-1,1])m.cyl(xx+sg*.981,y+.225,top-.007,top+.02,.037,.03,bronze,M.metal,6);
      if(j%5===0)for(const sg of [-1,1]){
        const x=xx+sg*1.06;
        if(j===0&&sg>0)wetPierFoot(m,x,y,z,PP.DEST.B.lake.wl-o.z0,floor);
        else beam(m,[x,y,floor(x,y)-.24],[x,y,z+.35],.13,walnut,M.plank,.1);
        // 双股麻绳套在桩顶，不用封顶的浅色圆片盖掉木纹。
        turn(m,[x,y,z],[[.106,.077],[.136,.139],[.124,.181],[.138,.231],[.109,.291]],
          j===10?'#aa976d':'#96835f',M.cloth,9,false);
        turn(m,[x,y,z],[[.119,.241],[.119,.338],[.098,.368,'#957552']],oak,M.bark,8);
      }
    }
  }
  // 晒盐台的细粒会沿迎风坡滚下来，盐堆的底部沾湿发青，顶面比较松白。
  // 每粒只露出三张晶面；铺在盘里的小样也按同一组坡度落地。
  function saltCake(m,p,r,h,sd,lite=false,slope=0){
    const n=lite?8:15,tiers=lite?3:5;
    const lower='#afbab2',upper='#ede4ce';
    const radius=(a,t)=>r*(1-t*.939)*(.942+.078*cos(a*3+sd)+.038*cos(a*7-sd));
    const at=(a,t)=>{
      const q=xyz(p,a,radius(a,t),h*(t+.043*cos(a*3+sd+t)*sin(Math.PI*t)));
      q[2]+=slope*(q[0]-p[0]);return q;
    };
    const C=(a,t)=>mix(lower,upper,clamp(.077+.895*Math.sqrt(t)+.073*sin(a*3+sd)));
    let previous;
    for(let j=0;j<=tiers;j++){
      const t=j/tiers,ring=[];
      for(let i=0;i<n;i++){
        const a=i*TAU/n;
        ring.push({p:at(a,t),c:C(a,t),n:norm(cos(a)+.216,sin(a),.547*K*r/h+t*.313)});
      }
      if(previous)strip(m,previous,ring,M.flat);
      if(j===tiers)for(let i=0;i<n;i++){
        m.tri(ring[i].p,ring[(i+1)%n].p,add(p,0,0,1.02*h),upper,M.flat);
      }
      previous=ring;
    }
    const count=lite?4:36;
    for(let j=0;j<count;j++){
      const t=.047+.861*H(sd,j),a=2.399*j+sd;
      const q=at(a,t),s=r*(.039+.074*H(j,sd)),c=C(a,t);
      const f=(x,y,z)=>xyz(q,a,s*x,s*K*z,s*y);
      const A=f(-.501,-.651,.357),B=f(-.671,.512,.237),D=f(.402,-.376,.361),E=f(.212,.571,.251);
      m.quad(A,B,E,D,mix(c,'#fcf8df',.414),M.flat);
      m.quad(D,E,f(.648,.443,-.845),f(.613,-.435,-.636),tone(c,.853),M.flat);
      m.quad(D,A,f(-.514,-.33,-.74),f(.613,-.435,-.636),tone(c,.912),M.flat);
    }
  }
  function shadeEdge(m,post,shade){
    const wet='#506360',flax='#c0a778';
    const p=add(post,0,0,16.236);
    for(let j=0;j<32;j++){
      const a=shade(j/32,0),b=shade((j+1)/32,0);
      m.tri(a,b,p,j%3?flax:'#86623d',M.cloth);
    }
    for(const j of [0,1]){
      const q=shade(j,1),sg=j?1:-1;
      const cable=Array.from({length:11},(_,k)=>[...add(shade(j,k*.1),.034*sg,0,-.143),.048]);
      tube(m,cable,wet,M.cloth,5);
      for(let i=0;i<5;i++){
        const a=i*.137,b=a+.093;
        const P=add(shade(j,a),0,0,-.143),Q=add(shade(j,b),0,0,-.143);
        const u=add(P,0,0,-.413),v=add(Q,0,0,-.411);
        m.quad(P,Q,v,u,i%2?'#c58a53':'#a8694e',M.cloth);
      }
      // 帆角有线眼、绳套和压绳木，角杆从湿盐面之外上挑到受力点。
      const knot=add(q,0,0,-.409);
      turn(m,knot,[[.117,-.281],[.154,-.224],[.146,.421],[.093,.514]],'#80523a',M.plank,9);
      for(let k=0;k<5;k++)hoop(m,add(knot,0,0,k*.089),.151,.012,'#bda574',M.cloth,'z',8);
      const anchor=shade(.5+sg*.361,.898);
      beam(m,add(knot,0,0,-2.274),anchor,.076,'#795437',M.plank,.046,6);
      const strop=add(knot,sg*.188,.113,-.741);
      beam(m,knot,strop,.023,'#946d4b',M.cloth,.027,5);
      arc(m,strop,add(strop,.294,.087,-1.87),add(strop,.018,.061,-2.326),.026,.021,flax,M.cloth,5,7);
      turn(m,add(strop,.018,.061,-2.341),[[.066,-.227],[.119,-.091],[.11,.113],[.038,.226]],wet,M.plank,8);
    }
    // 后横梁从主桅拉向绳端。只在一侧挂起卷帘，把远岸和海面留出来。
    const end=[2.774,-3.293,8.706];
    beam(m,add(post,0,0,8.706),end,.091,'#6d5640',M.plank,.081,7);
    beam(m,add(post,0,0,16.487),end,.034,'#9e7e54',M.cloth,.031,5);
    beam(m,end,[2.774,-3.293,-.064],.098,'#4d6666',M.plank,.124,7);
    for(let i=0;i<18;i++){
      const x=-3.694+.126*i,z=6.21+.256*sin(.363*i);
      beam(m,[x,-3.296,z],[x,-3.296,8.791],.057,i%3?'#af8758':'#b9965e',M.pthatch,.056,4);
    }
    for(let i=0;i<3;i++){
      const q=[-3.751,-3.216,6.707+.684*i];
      beam(m,q,add(q,2.271,0,.044),.027,'#796541',M.cloth,.031,5);
    }
    for(const x of [-1.287,1.747]){
      beam(m,[x,-3.292,8.694],[x,-3.106,6.598],.028,'#8f6746',M.cloth,.025,4);
    }
    beam(m,[-1.394,-3.106,6.598],[1.889,-3.106,6.598],.056,'#745034',M.plank,.061,6);
  }
  // 干制时交替展平两翼。线环、横杆和鱼片共用顶点，夹扣拉开后能看清盐渍纹。
  function filletPoint(p,s,phase,sd,u,t,back=0){
    const curl=.064*sin(sd+phase*2.3);
    const a=abs(u),b=.613*sin(2.974*t+.334)+.397*(1-t)+.162*t;
    const width=max(.066,b)*(.271+.087*phase);
    const h=.104*sin(t*3.149)+a*a*.031+curl*a*t-back*(.973-.572*a);
    return add(p,s*(u*width+.029*sin(t*3.937+sd)*t),s*h,-s*(1.263*t-.054*a*(1-t)));
  }
  function saltedFillet(m,p,s,phase,sd){
    // 鱼从鳃下割开。晒过的两片肉顺肌节收窄，翻过来露出的背皮有另一套明暗。
    const skin=sd%2?'#576d6c':'#685f54';
    const flesh=mix('#ad6750','#c29b6b',H(sd,112));
    const cut=(u,t,back)=>filletPoint(p,s,phase,sd,u,t,back);
    const n=7;
    for(const sg of [-1,1]){
      const rim=(x,t,d=0)=>cut(x*sg,t,d);
      for(let j=0;j<n;j++){
        const a=j/n,b=(j+1)/n;
        const c=tone(flesh,.961+.158*H(sd+j,3));
        const A=rim(.849,a),B=rim(.849,b),C=rim(1,a),D=rim(1,b);
        m.quad(rim(0,a),A,B,rim(0,b),c,M.flat);
        m.quad(A,C,D,B,mix(flesh,skin,.297),M.flat);
        m.quad(C,D,rim(1,b,.048),rim(1,a,.048),skin,M.flat);
        m.quad(rim(0,a,.048),rim(1,a,.048),rim(1,b,.048),rim(0,b,.048),
          tone(skin,.926+.174*H(sd+j,11)),M.flat);
        const u=a+.027,v=a+.099;
        m.quad(rim(.053,u,-.011),rim(.781,v,-.011),rim(.749,v+.021,-.011),
          rim(.067,u+.026,-.011),'#deb491',M.flat);
        const P=rim(.263,u,.056),Q=rim(.741,v,.056);
        m.tri(P,Q,rim(.363,v,.056),j%2?'#947f68':'#857668',M.flat);
      }
      for(const j of [0,1])m.quad(rim(0,j),rim(1,j),rim(1,j,.048),rim(0,j,.048),skin,M.flat);
      const tail=cut(0,1);
      for(let j=0;j<4;j++){
        const q=t=>add(tail,s*sg*(.029+.112*t),-.017*s+.026*s*sin(t*3.139),-s*(.143+.157*t));
        m.tri(tail,q(j/4),q((j+1)/4),j%2?skin:'#947452',M.flat);
      }
      const joint=add(tail,sg*.108*s,0,-s*.257);
      m.tri(tail,joint,rim(1,.833,.022),skin,M.flat);
      m.tri(rim(.966,.326,.016),rim(1,.549,.017),add(rim(1,.327),.076*sg*s,-.026*s,-.228*s),skin,M.flat);
    }
    const axis=Array.from({length:n+1},(_,i)=>[...cut(0,i/n,-.016),.014*s*(1-.514*i/n)]);
    tube(m,axis,'#dfbb88',M.flat,4);
    beam(m,add(p,0,0,.166),add(p,.026,0,-.072),.026,'#704d38',M.plank,.039,5);
  }
  function saltHarvest(m,s){
    if(s.a[2])saltCake(m,[.773,-2.739,3.61],.147,.166,208);
    if(s.load===2){
      const p=[.249,-2.764,3.643];
      turn(m,p,[[.104,.003],[.147,.037]],'#6e9994',M.water,8);
    }
  }
  function sieve(m,s,o,far){
    if(far)return;
    const a=current('beach'),shaking=a.key==='salt'?a.peak:0,dry=a.key==='drying'?a.peak:0;
    const rack=[2.039,-2.609,4.621],slope=.671+shaking*sin(21.77*a.t)*.734;
    const edge=(t,r)=>sieveEdge(t,r,a);
    for(let i=0;i<18;i++){
      const A=i*TAU/18,B=(i+1)*TAU/18;
      beam(m,edge(A,.622),edge(B,.622),.027,'#855f39',M.plank,.036,5);
      m.tri(rack,edge(A,.614),edge(B,.614),i%2?'#b47d47':'#be9859',M.pthatch);
      if(i%3===0)beam(m,edge(A,.621),edge(A,.554),.023,ivory,M.cloth,.021,4);
    }
    saltCake(m,add(rack,0,0,-.033),.298,.477,17,false,slope);
    if(shaking>.03)for(let i=0;i<12;i++){
      const t=(i*.317+a.t*6.069)%1;
      m.ball(...add(rack,.437*sin(i),.217*cos(i),-.086-1.07*t*t),.017,.037,'#ede1c8',M.flat,3,4);
    }
    for(let i=0;i<4;i++){
      const p=[-.976+i*.767,-3.108,6.466],size=.774+.207*H(i,3);
      saltedFillet(m,p,size,i===2?dry:0,i);
      if(i===2){
        // 只展平手中这一片。竹夹从肌节两边夹住，另一端落在案前。
        const q=dryingTong(dry);
        for(const sg of [-1,1]){
          const side=filletPoint(p,size,dry,i,sg,4/7);
          beam(m,side,q,.024,honey,M.plank,.018,5);
          beam(m,add(side,0,0,-.083),add(side,0,0,.083),.026,walnut,M.plank,.031,6);
        }
        beam(m,add(q,-.124,0,0),add(q,.124,0,0),.049,walnut,M.plank,.049,8);
      }
    }
  }
  // 浅池里的盐从砖边向内结。新卤看得见陶底，刮过的池子只剩碎壳和耙齿的弧线。
  function crystallisePan(m,x,y,w,d,side,row){
    const sd=91*side+37*row,young=side<0&&!row,washed=side>0&&row;
    const rake=side<0?.099:-.173;
    const point=(u,v,h)=>[x+u,y+v,h];
    for(const sg of [-1,1]){
      for(const across of [false,true]){
        const count=across?11:7,size=across?w:d;
        const edge=(u,v,h)=>across?point(u,(d-v)*sg,h):point((w-v)*sg,u,h);
        let off=-size;
        for(let i=0;i<count;i++){
          const k=sd+sg*31+i*57+(across?5:0),end=i+1===count?size:-size+size*2*(i+1+(H(k,1)-.5)*.397)/count;
          const p=(t,v,h)=>edge(lerp(off+.009,end-.009,t),v,h);
          const top=.576+.044*H(k,12),cap=top+.017*H(k,5);
          const warm=mix('#96654b','#c79d71',.253+.704*H(k,4));
          const salt=mix(warm,'#e8d8b8',.58+.36*H(k,7));
          const u=p(0,-.071,top),v=p(1,-.071,cap),b=p(1,.105,cap-.028),a=p(0,.105,top-.033);
          m.quad(u,v,b,a,i%5===0?'#9c7661':salt,M.flat);
          m.quad(u,v,p(1,-.102,.316),p(0,-.102,.316),warm,M.flat);
          m.quad(a,b,p(1,.134,.321),p(0,.134,.321),tone(warm,.894),M.flat);
          const crust=t=>p(t,.119+H(k,Math.floor(t*9))*(young?.063:.238),.374+.011*H(k,6));
          m.quad(a,b,crust(1),crust(0),i%3?'#cbd0ba':'#d6c6aa',M.flat);
          if(H(k,4)>.43)m.tri(crust(.03),crust(.74),p(.51,.301+H(k,13)*.166,.381),'#e8e0c9',M.flat);
          off=end;
        }
      }
    }
    for(let j=0;j<(young?3:washed?13:7);j++){
      const sd0=j+31*sd,w0=.019+H(sd0,23)*.039;
      const center=t=>point(-1.292+j*.166+.177*Math.sin(1.98*t+sd)+rake*t,
        -.784+.213*H(sd0,17)+t*(.877+.174*H(sd0,11)),.368+.024*H(sd0,7));
      for(let i=0;i<4;i++){
        const a=center(i/4),b=center((i+1)/4);
        const l=add(a,w0,0,.022),r=add(b,w0*.89,0,.016);
        m.quad(a,l,r,b,mix('#92aea9','#dfded0',.26+.421*H(i,j+sd)),M.flat);
        if(i!==3)m.quad(l,r,add(r,w0*.64,0,-.017),add(l,w0*.561,0,-.019),'#88a3a0',M.flat);
      }
    }
    // 结晶的晶簇集中在半干区。边缘分向两色，留出大片平静的反光。
    for(let j=0;j<(young?4:washed?16:29);j++){
      const k=sd*17+j,t=H(k,61),q=point((t-.5)*2.61,.17+.277*H(k,8)+rake*(t-.5)*2,.357);
      const s=.021+.061*H(k,7),a=H(k,14)*TAU,peak=xyz(q,a,s*.49,s*1.86);
      for(let i=0;i<4;i++){
        const l=xyz(q,a+Math.PI*i*.5,s),r=xyz(q,a+Math.PI*(i+1)*.5,s);
        m.tri(l,r,peak,['#e7eddb','#c4cbca','#a5beba','#e7dcbc'][i],M.flat);
      }
    }
  }
  function brineFall(m,floor){
    // 海风穿过三层疏枝，浓卤从最下面的木槽折入西北浅盘。顺盐棚左缘排，不挤正中的刮盐道。
    const x=-4.68,back=-3.59,head=-.99,twig='#795032',salt='#e5dabd',sea='#405d65';
    const foot=[x,back,floor(x,back)-.23],crown=[x,back,9.18];
    beam(m,foot,crown,.114,sea,M.plank,.097,8);
    beam(m,[x,back,7.58],[x,back+.74,8.88],.068,oak);
    beam(m,[x,back,8.946],[x,head,8.946],.088,walnut);
    for(const y of [back,head]){
      for(const z of [1.19,4.01,8.85]){
        turn(m,[x,y,z],[[.117,-.148],[.153,-.093],[.151,.036],[.123,.147]],'#c3a46d',M.cloth,8,false);
      }
      const p=[x,y,8.579];
      for(const side of [-1,1])beam(m,p,add(p,.367*side,0,-.362),.048,oak,M.plank,.05,5);
    }
    // 上水槽、漏口、逐级外撇的枝梢。枝捆上面晒白，深处保留海藻的青灰。
    for(const z of [1.081,8.878]){
      const start=z<2?head+.339:head+.037;
      m.box(x-.293,back-.121,z-.122,x+.293,start,z,oak,M.plank);
      for(const s of [-1,1]){
        const u=x+s*.28;
        m.box(u-.037,back-.121,z-.116,u+.037,start,z+.307,sea,M.plank);
      }
      m.quad([x-.25,back,z+.171],[x+.25,back,z+.171],[x+.25,start,z+.171],[x-.25,start,z+.171],'#698f8e',M.water);
      m.box(x-.313,back-.147,z-.086,x+.313,back-.09,z+.316,walnut,M.plank);
      if(z>8)m.box(x-.313,head-.05,z-.086,x+.313,head+.055,z+.316,walnut,M.plank);
    }
    for(let j=0;j<3;j++){
      const z=2.03+2.261*j,d=j%2?-.092:.092;
      for(const y of [back+.028,head-.028]){
        beam(m,[x-.36,y,z+.574],[x+.36,y,z+.574],.061,oak,M.plank,.058,5);
      }
      for(const s of [-1,1]){
        const p=[x+d+s*.189,back,z+.559];
        beam(m,p,[p[0],head,p[2]],.054,walnut,M.plank,.046,6);
        for(let i=0;i<24;i++){
          const y=back+.185+(head-back-.362)*(i+.244*H(i,58))/24;
          const a=[x+d+s*.061,y,z+1.915-.228*H(i,j)];
          const b=[x+d+.174*s,y+.09*sin(i),z+.698];
          const tip=[x+d+s*(.319+.129*H(i,j+44)),y+.155*sin(i+.49),z-.192-.239*H(i,j+85)];
          const c=mix(twig,'#b49662',H(i,41+j));
          const edge=(p,k)=>add(p,0,k,0);
          m.quad(edge(a,-.037),edge(a,.038),edge(b,.032),edge(b,-.031),i%3?c:'#827055',M.bark);
          m.tri(edge(b,-.031),edge(b,.032),tip,i%4?mix(c,salt,.24):salt,M.bark);
          m.tri(b,edge(tip,.042),add(tip,-.105*s,.124,.146),mix(c,salt,.457),M.bark);
          // 细枝在绳上分叉。前后有不等宽的缺口，接卤的外梢比捆心的湿枝白。
          const fork=add(b,s*(.076+.06*H(i,j+12)),.044*sin(i),-.324);
          const spur=add(fork,s*(.043+.089*H(i,72+j)),.113*sin(1.93*i+j),-.313-.299*H(i,11));
          m.tri(edge(b,-.026),edge(b,.026),fork,mix(twig,c,.571),M.bark);
          m.tri(edge(fork,-.017),edge(fork,.022),spur,mix(c,salt,.31+.367*H(i,j)),M.bark);
          if(i%3!==1){
            const shiver=add(spur,-.045*s,.054*sin(3.81*i+j),-.085-.159*H(i,j+18));
            m.tri(edge(spur,-.022),edge(spur,.024),shiver,i%3?salt:'#9d8d65',M.bark);
          }
          if(i%4===j){
            beam(m,a,b,.022,twig,M.bark,.017,4);
            beam(m,b,tip,.017,'#b29973',M.bark,.009,4);
          }
        }
      }
    }
    // 窄口石唇让水落在池内。三股细流错位，光斑顺着落差走。
    const p=[x,head+.331,1.243];
    for(const sg of [-1,0,1]){
      const film=(u,v)=>add(p,.062*(u-.5)+.091*sg+.034*sin(v*3+sg)+.28*v,.184*v-.006*u,-.913*v*v);
      panel(m,film,1,6,(i,j)=>j%4===sg+1?'#bccebd':'#82a79f',M.water);
    }
    for(const v of [.113,.21])hoop(m,[x+.28,head+.549,.356],v,.012,'#c5d3bc',M.flat,'z',11,-.99,1.471);
  }
  function saltworks(m,o,pk,floor){
    // 晒盐面要见阳光，遮棚只覆北侧的刮盐台。半扇篷的褶线向后收在同一根桅杆上。
    const ochre='#9e5c43',sun='#c59d60',blue='#3f5a67';
    brineFall(m,floor);
    const post=[-3.83,-3.49,0];
    beam(m,post,add(post,0,0,16.83),.149,blue,M.plank,.113);
    const shade=(u,v)=>{
      const t=u*2-1,d=.035+.965*v;
      return [lerp(post[0],t*4.68,d),lerp(post[1],.97-t*t*1.96,d),
        15.98-d*(4.15+1.78*t*t)+.21*cos(u*TAU*8)-.71*sin(v*Math.PI)];
    };
    panel(m,shade,32,7,(i,j)=>j===5?blue:i%12===0?ochre:i%12===1?sun:i%4===2?'#ddc89d':'#d3bc91');
    shadeEdge(m,post,shade);
    for(let i=0;i<=16;i++){
      const a=shade(i/16,1);
      if(i<16){
        const b=shade((i+1)/16,1);
        const end=add(mid(a,b),0,.029,-.493);
        const p=add(a,0,.012,-.273),q=add(b,0,.012,-.273);
        const c=i%4===0?ochre:i%4===1?blue:'#c49d6b';
        m.quad(a,b,q,p,c,M.cloth);m.tri(p,q,end,tone(c,.816),M.cloth);
        beam(m,a,b,.044,blue,M.cloth);
        if(i%4===1){
          beam(m,end,add(end,0,0,-.273),.014,'#ad8047',M.cloth,.016,4);
          turn(m,add(end,0,0,-.319),[[.071,-.08],[.043,.029],[.037,.068]],'#b17447',M.cloth,6);
        }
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
      const brine=side<0?(j?'#809d98':'#628b8b'):(j?'#aab5a5':'#9ba99d');
      m.quad([x-w,y-d,.346],[x+w,y-d,.346],[x+w,y+d,.346],[x-w,y+d,.346],brine,M.water);
      for(const sg of [-1,1]){
        beam(m,[x-w,y+sg*d,.39],[x+w,y+sg*d,.39],.091,'#e5d6ad',M.rock);
        beam(m,[x+sg*w,y-d,.39],[x+sg*w,y+d,.39],.091,'#e5d6ad',M.rock);
      }
      crystallisePan(m,x,y,w,d,side,j);
      const clumps=side<0?(j?8:3):(j?4:6);
      for(let i=0;i<clumps;i++){
        const k=i+17*side+41*j,u=i/(clumps-1),r=.131+.121*sin(u*Math.PI)+.181*H(k,7);
        const p=[x+2.413*(u-.5)+.087*sin(i*1.571),y+.494+.163*sin(i+side+j),.317];
        saltCake(m,p,r,r*(.65+.853*H(k,1)),k,true);
      }
    }
    for(let j=0;j<3;j++){
      const x=5.029+.19*H(j,31),y=-1.327-j*.928;
      saltCake(m,[x,y,floor(x,y)-.066],.982+.182*H(j,61),1.414+j*.423,j+81);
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
    const p=[-1.895,-2.617,3.48];
    tub(m,p,.467,1.09,18);
    saltCake(m,add(p,0,0,1.058),.423,.816,1);
    arc(m,add(p,-.459,0,.877),add(p,0,-.065,3.684),add(p,.459,0,.877),.027,.027,bronze,M.metal,5,16);
    const base=[-.405,-2.641,3.48];
    saucer(m,base,.461,.396,blue,sun);
    saltCake(m,add(base,0,0,.193),.364,.531,3);
    for(const [x,y,angle] of [[.259,-2.764,.04],[.773,-2.739,-.39]]){
      const q=[x,y,3.481];
      saucer(m,q,.192,.241,honey,oak,M.plank);
      beam(m,xyz(q,angle,.171,.204),xyz(q,angle,.487,.318),.041,oak);
    }
    for(const sg of [-1,1]){
      beam(m,[2.039,-2.609+sg*.327,3.478],[2.039,-2.609+sg*.491,4.621],.057,walnut,M.plank,.051,6);
    }
    beam(m,[2.039,-3.179,4.621],[2.039,-2.036,4.621],.029,bronze,M.metal,.033,6);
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
  // 半张帆上的海燕：只缝沿帆面走的缎带，逆光时留出帆布自己的浅色。
  function sailStitch(m,at,side,mast,top){
    const seam=(u,v)=>add(at(u,v),0,.037,0);
    for(const j of [0,1]){
      const path=Array.from({length:17},(_,i)=>[...add(at(i/16,j),0,j?.021:.001,j?.028:-.059),j?.031:.041]);
      tube(m,path,j?'#8c734f':'#694833',j?M.cloth:M.plank,5);
    }
    for(let j=0;j<=8;j++){
      const v=j/8,p=at(0,v);
      const q=mid(mast,top,.426+v*(side>0?.51:.38));
      arc(m,add(p,0,.017,0),add(q,.179*side,.221,-.116),add(q,0,.066,0),.019,.014,'#b88952',M.cloth,4,4);
    }
    beam(m,at(1,1),top,.022,'#9d7446',M.cloth,.027,4);
    if(side<0)return;
    const curve=(A,B,C,width,c)=>{
      const pos=(t,w)=>{const u=lerp(lerp(A[0],B[0],t),lerp(B[0],C[0],t),t);
        const v=lerp(lerp(A[1],B[1],t),lerp(B[1],C[1],t),t);
        return seam(u,v+w*width*(.113+sin(Math.PI*t)));};
      panel(m,pos,16,1,c,M.cloth);
    };
    curve([.102,.649],[.311,.658],[.483,.409],.061,'#5b756d');
    curve([.483,.409],[.709,.584],[.902,.503],.063,'#527169');
    curve([.227,.604],[.353,.542],[.499,.341],.022,'#a67853');
    curve([.499,.341],[.647,.482],[.83,.469],.021,'#a67853');
    const p=seam(.476,.452);
    for(let i=0;i<17;i++){
      const q=i*TAU/17,r=q+TAU/17;
      const P=t=>seam(.481+.066*cos(t),.628+.057*sin(t));
      m.tri(seam(.481,.628),P(q),P(r),'#b87d4b',M.cloth);
    }
    m.tri(p,seam(.387,.443),seam(.562,.493),'#537069',M.cloth);
  }
  function caulking(m,hull){
    // 舷内的座板支承在纵向护条上，留间隙排水。木楔和手绳都顺着船身。
    for(let i=0;i<14;i++){
      const a0=-.924+i*.132,a1=a0+.121;
      const at=(t,j,d=0)=>add(hull(t,.324,j),0,0,.049+d);
      const c=mix('#7d5237','#ae764d',H(i,489));
      m.quad(at(a0,-1),at(a0,1),at(a1,1),at(a1,-1),c,M.plank);
    }
    for(const side of [-1,1]){
      for(let i=0;i<5;i++){
        const x=(i-2)*.27;
        const q=hull(x,.674,side);
        const lower=add(hull(x,.346,side),0,-.058*side,0);
        const rim=add(hull(x,.942,side),0,-.043*side,0);
        tube(m,[[...lower,.059],[...add(q,0,-.081*side,0),.052],[...rim,.073]],'#714930',M.plank,6,.06,true);
      }
      const lo=side<0?-.716:.33,hi=side<0?-.383:.719;
      const P=add(hull(lo,.964,1),0,.067,.064),Q=add(hull(hi,.964,1),0,.089,.051);
      const line=arc(m,P,add(mid(P,Q),0,.367,-1.938),Q,.027,.025,'#a57b45',M.cloth,6,14);
      for(let i=2;i<14;i+=3){
        const p=line[i];
        turn(m,p,[[.053,-.228],[.098,-.129],[.104,.146],[.048,.221]],i%2?'#a75f44':'#c3a777',M.plank,8);
        hoop(m,p,.099,.017,'#674936',M.cloth,'z',8);
      }
    }
  }
  // 礁区收回的两段线各自绕上木片。都交回海螺处后把合成的羽毛拟饵别在架角。
  // 主晾架沿左舷立起，迎着海风，也正对上岸时的操作者。
  // 由同一对基向量换到船体坐标，静止架、挂线、手中鱼片和支脚共点。
  const rackPoint=(u,v)=>[v-3.603,-u-2.508];
  function faceDeck(m,begin){
    const {p,n,ox,oy}=m;
    for(let k=begin;k<p.length;k+=3){
      const [x,y]=rackPoint(p[k]-ox,p[k+1]-oy),nx=n[k];
      p[k]=x+ox;p[k+1]=y+oy;
      n[k]=n[k+1];n[k+1]=-nx;
    }
  }
  function mend(m,s){
    const k=m.p.length;
    coilTwine(m,s);
    faceDeck(m,k);
  }
  function coilTwine(m,s){
    for(const i of [1,2]){
      if(!(s.a[i]||s.grown?.[i]))continue;
      const p=[i===1?-3.844:-1.852,.943,3.069];
      const c=i===1?'#7b684a':'#84583c';
      m.box(p[0]-.138,.866,2.529,p[0]+.138,1.017,3.528,c,M.plank);
      for(let j=0;j<8;j++){
        const base=add(p,0,0,-.236+j*.064);
        const q=Array.from({length:11},(_,k)=>[...add(base,.167*cos(k*TAU/10),.114*sin(k*TAU/10),.048*sin(k*TAU/5+j)),.011]);
        tube(m,q,i===1?'#8c9b92':'#ac8f60',M.cloth,3);
      }
      m.disc(...add(p,0,.083,.344),.027,'v',brass,M.metal,6);
    }
    if(!s.done&&!s.grown)return;
    const p=[-2.814,.999,3.388];
    beam(m,p,add(p,0,0,-.541),.017,bronze,M.metal,.012,5);
    arc(m,add(p,0,0,-.543),add(p,.026,0,-.934),add(p,.173,0,-.464),.015,.009,bronze,M.metal,5,9);
    for(let i=0;i<5;i++){
      const q=add(p,0,0,-.153);
      blade(m,q,i*2.399,.158,-.538,.062,.141,i%2?'#bf7553':'#52877f',M.flat);
    }
    turn(m,p,[[.049,-.116],[.079,.047],[.044,.128]],'#a78655',M.metal,8);
  }
  function reefRack(m){
    // 竹篾的缝隙可通海风，靠中央的绳束止住左右摇晃的托杆。
    const plank=(u,v,x)=>[-2.855+u,.731+.023*cos(v*2.03+x),3.531+3.393*v];
    for(let i=-7;i<=7;i++){
      const w=i===0?.101:.031+.027*H(i,71),mid=i*.158;
      const at=(u,v)=>plank(mid+(u-.5)*w,v,i);
      panel(m,at,1,5,i%3?'#a38b63':'#98744f',M.pthatch);
    }
    for(let i=0;i<4;i++){
      const v=.11+i*.229;
      beam(m,plank(-1.166,v,0),plank(1.166,v,0),.016,'#895937',M.cloth,.017,5);
    }
    for(const u of [-1.411,0,1.411]){
      for(const z of [3.492,6.914])beam(m,[-2.855+u,.578,z],[-2.855+u,.963,z],.044,oak,M.plank,.051);
    }
    // 晾架的低横档挂断线，高横档上架鱼。两条纵向的斜腿与工作面留开。
    const a=[-4.198,.93,3.489],b=[-1.478,.93,3.489];
    beam(m,a,b,.071,'#745035',M.plank,.078);
    for(const x of [-4.198,-1.478]){
      beam(m,[x,.93,4.591],[x+Math.sign(-2.721-x)*.512,.93,3.487],.061,
        '#885a35',M.plank,.044,5);
      for(let j=0;j<3;j++)turn(m,[x,.93,3.358+j*.096],[[.123,-.037],[.13,.076]],
        '#bda574',M.cloth,7,false);
    }
    for(let i=0;i<3;i++){
      const x=-3.591+i*.736;
      beam(m,[x,.93,6.927],[x,.93,6.041],.026,'#b78954',M.cloth,.016,4);
      const q=[x,.93,6.18];
      hoop(m,q,.085,.018,'#a87b43',M.metal,'y',10);
    }
  }
  function sailAtReef(m,s,o,far){
    const t=o.t;
    const flag=[-1.36,-2.43,21.95];
    const at=(u,v)=>add(flag,u*1.931,u*.329*sin(u*6.9-t*2.551),
      -.078-.861*v-.314*u+.191*u*cos(u*4.648-t*2.142));
    panel(m,at,10,3,(i,j)=>j===0?'#d09d64':i>7?'#7a4a3d':'#aa563e',M.cloth);
  }
  function reefDry(m,s,o,far){
    if(far)return;
    const a=current('sea'),begin=m.p.length;
    for(let i=0;i<3;i++){
      const x=-3.591+i*.736,b=Math.max(0,a.peak-.119*i)*.743;
      const q=[x,.93,6.079],bar=add(q,0,.357*b,-.417+.144*b);
      beam(m,q,bar,.017,'#744f36',M.cloth,.024,5);
      // 鱼片围着吊绳旋转，活动时向人侧抽出，腾开竹篾。
      const k=m.p.length;
      beam(m,add(bar,-.256,0,0),add(bar,.256,0,0),.026,'#75503b',M.plank,.021,4);
      saltedFillet(m,add(bar,0,0,-.113),1.044-.048*i,b,i+81);
      if(b>.0001){
        const theta=b*3.769,c=cos(theta),r=sin(theta),{p,n}=m;
        const X=bar[0]+m.ox,Y=bar[1]+m.oy;
        for(let j=k;j<p.length;j+=3){
          const x=p[j]-X,y=p[j+1]-Y,nx=n[j],ny=n[j+1];
          p[j]=X+x*c-y*r;p[j+1]=Y+x*r+y*c;
          n[j]=c*nx-r*ny;n[j+1]=c*ny+r*nx;
        }
      }
      if(i===1){
        // 用短竹夹翻中间的鱼片，夹头在鱼尾、柄在外侧。手不会穿进肉里或被鱼背遮住。
        const {pin,grip}=deckTongs(a.peak);
        beam(m,add(pin,-.066,0,0),add(pin,.066,0,0),.024,bronze,M.metal,.024,5);
        for(const sg of [-1,1]){
          const neck=add(grip,sg*.064,-.057,.012);
          beam(m,add(pin,sg*.047,0,0),neck,.017,honey,M.plank,.021,5);
          beam(m,neck,add(grip,sg*.077,0,0),.021,brass,M.metal,.018,5);
        }
        beam(m,add(grip,-.103,0,0),add(grip,.103,0,0),.033,walnut,M.plank,.033,7);
      }
    }
    faceDeck(m,begin);
  }
  // 补帆人把上色的布角晾在前支索上。不同的裁口给出风向，湿布略向索心下坠。
  // 绳的两个端点直接复用主桅和晾架，最低的布尾仍在走路的视线之上。
  function reefLanyard(m,mast,top){
    const ink='#355663',terra='#a95339',straw='#dac38e',shell='#ecdbb0';
    const P=mid(mast,top,.643),Q=[4.207,.93,10.119],old=m.sway;
    beam(m,[4.2,.93,6.872],add(Q,0,0,.41),.068,walnut,M.plank,.089,7);
    beam(m,[3.294,.93,6.936],[4.204,.93,8.779],.047,honey,M.plank,.043,6);
    for(const b of [P,Q]){
      const r=b===P?.161:.109;
      for(let j=0;j<3;j++)turn(m,add(b,0,0,j*.118-.127),[[r,-.052],[r+.018,.02],[r,.071]],j===1?ink:straw,M.cloth,7,false);
    }
    const rope=t=>add(mid(P,Q,t),0,.393*sin(t*Math.PI),-1.187*sin(t*Math.PI));
    tube(m,Array.from({length:31},(_,i)=>[...rope(i/30),.022]),'#ae8755',M.cloth,5);
    const hues=[terra,shell,ink,'#4c887c',straw,'#b85c42',ink,shell];
    for(let i=0;i<hues.length;i++){
      const t=(i+.65)/8.3,w=.061+.026*H(74,i),h=.872+.569*H(i,62);
      const at=(u,v)=>{
        const f=t+w*(u-.5),p=rope(f);
        const hem=i%3===0?.571*abs(2*u-1):i%3===1?.237*(1-abs(2*u-1)):.071*cos(Math.PI*u);
        return add(p,-v*(.18+.097*sin(4*u+i)),v*(.143+.068*cos(i+u*7)),-v*h*(1-hem));
      };
      // 每块用同一条索定位。按离开缝口的长度分配摆幅，缝口不脱线。
      const n=i%3===0?4:6,c=hues[i],edge=i%4===2||i%4===0?shell:ink;
      for(let j=0;j<n;j++)for(const [a,b,g] of [[0,.108,straw],[.108,.74,c],[.74,.836,edge],[.836,1,c]]){
        const u=j/n,v=(j+1)/n;
        const first=m.w.length;
        m.quad(at(u,a),at(v,a),at(v,b),at(u,b),tone(g,.961+.084*cos(u*7+i)),M.cloth);
        for(const [k,d] of [a,a,b,a,b,b].entries())m.w[first+k]=.001+.491*d*d;
      }
      if(i%3!==1)continue;
      const bead=rope(t-w*.5);
      beam(m,bead,add(bead,.007,.119,-.726),.011,'#926b42',M.cloth,.015,4);
      turn(m,add(bead,.007,.119,-.727),[[.034,-.091],[.067,-.034],[.063,.119],[.027,.158]],i===1?terra:straw,M.cloth,6);
    }
    m.sway=old;
  }
  function reefMending(m,floor){
    // 借用右舷晒架最外一根桩。补片和收起的短帆贴架，和左边穿鱼的绳位分开。
    const x=4.2,back=-1.254,rust='#a25c43',bale='#ccbb94',lead='#3e6163';
    beam(m,[x,back,floor(x,back)-.213],[x,back,7.86],.098,'#765238',M.plank,.079);
    beam(m,[x,back-.158,7.593],[x,1.095,7.035],.074,walnut);
    beam(m,[x,back,5.936],[x,back+.728,7.375],.05,oak,M.plank,.064,5);
    const at=(u,v,w=0)=>[x+.196*sin(v*Math.PI)+.059*sin(12*u+v)*v+w,back+.192+1.621*u,
      7.509-.406*u-(2.941-.847*u+.326*sin(u*Math.PI))*v];
    panel(m,at,18,9,(i,j)=>j===0||i===0?lead:i===16||j===8?rust:i%4?'#d0bf9a':bale);
    for(const u of [0,.286,.812,1])beam(m,add(at(u,0),0,0,.075),at(u,.157),.03,walnut,M.cloth,.026,5);
    for(const shift of [-.016,.016]){
      const patch=(u,v,w=0)=>at(.321+.318*u-.057*v,.41+.339*v+.05*u,shift+w);
      panel(m,patch,6,4,shift<0?'#547574':'#769187');
      for(const v of [0,1])for(let i=0;i<5;i++){
        const a=patch(i/5,v,shift*.6),b=patch((i+.663)/5,v,shift*.6);
        beam(m,a,b,.011,ivory,M.cloth,.011,4);
      }
    }
    // 台面只占舷侧一臂宽。小木梭内插补线，木辊接住软帆的余边。
    m.box(x-.467,back+.068,3.059,x+.061,.732,3.275,'#956847',M.plank);
    for(const [y,post] of [[back+.256,back],[.548,.93]])
      beam(m,[x,post,1.726],[x-.374,y,3.105],.071,oak,M.plank,.061,6);
    for(let j=0;j<9;j++)beam(m,at(j/9,1),at((j+1)/9,1),.058,bale,M.cloth,.058,5);
    for(const [y,tint] of [[-.881,lead],[-.63,rust],[-.343,bale]]){
      const p=[x-.197,y,3.277];
      turn(m,p,[[.092,0],[.095,.067],[.078,.083],[.076,.541],[.098,.549],[.097,.599],[.023,.636]],'#945e3c',M.plank,7);
      turn(m,p,[[.079,.131],[.087,.193],[.089,.416],[.069,.462]],tint,M.cloth,7,false);
    }
  }
  function outrigger(m,o,pk,floor){
    const sea='#385762',wave='#4b756e',sail='#e0d0ad',orange='#a15c43';
    reefMending(m,floor);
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
    caulking(m,hull);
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
    reefLanyard(m,mast,top);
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
      panel(m,sailAt,32,20,(i,j)=>j===1||j===18?orange:i>30?wave:i===0?sea:j===2&&side<0?wave:
        i%7===1?'#d7c59f':sail);
      sailStitch(m,sailAt,side,mast,top);
      for(let j=0;j<10;j++){
        beam(m,sailAt(1,j/10),sailAt(1,(j+1)/10),.046,sea,M.cloth);
        if(j%3===1)for(let i=0;i<9;i++)beam(m,sailAt(i/9,j/10),sailAt((i+1)/9,j/10),.019,'#d2a772',M.cloth);
      }
      const p=sailAt(1,0);
      beam(m,sailAt(0,0),p,.069,walnut);
      beam(m,p,hull(side*.96,1,1),.035,bronze,M.cloth);
      beam(m,top,hull(side*.96,1,-1),.034,honey,M.cloth);
    }
    // 晾晒架分开立在两舷，盐渍鱼用细绳穿过尾端。中央可进入操作。
    for(const side of [-1,1]){
      const begin=m.p.length;
      if(side<0)reefRack(m);
      for(const x of [1.47,4.2]){
        const X=side*x;
        const z=side<0?floor(...rackPoint(X,.93)):floor(X,.93);
        beam(m,[X,.93,z-.16],[X,.93,7.27],.114,oak);
        for(const z of [1.48,6.32])turn(m,[X,.93,z],[[.122,-.18],[.137,-.15],[.131,.18]],ivory,M.cloth,7,false);
      }
      beam(m,[1.23*side,.93,6.91],[4.39*side,.93,6.91],.088,walnut);
      if(side>0)for(let i=0;i<4;i++){
        const x=side*(1.792+.662*i),a=H(i,side)*.477;
        const A=[x,.93,6.86],q=add(A,.074*sin(i),0,-1.12-a),s=.78+a;
        beam(m,A,q,.022,honey,M.cloth);
        const at=(u,v,w=0)=>add(q,u*s,w*s,v*s);
        const color=i%2?'#c4b89c':'#a2b5ab',back=i%2?'#6d786b':'#4a766c';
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
          for(let j=0;j<7;j++){
            const h=-1.193+.111*j,w=.084-.029*(j/6),rad=.097-.011*j;
            m.tri(at(-w,h,sg*rad),at(.074,h+.066,sg*rad),at(.011,h+.099,sg*(rad+.005)),
              j%2?mix(color,back,.411):mix(color,ivory,.36),M.flat);
          }
          const eye=at(-.042,-1.456,sg*.074);
          m.disc(...eye,.031*s,'v',brass,M.flat,8);
          m.disc(...add(eye,0,.007*sg,0),.021*s,'v',iron,M.flat,8);
        }
        turn(m,q,[[.051*s,-.133*s],[.057*s,-.044*s]],honey,M.cloth,7,false);
      }
      if(side<0){
        faceDeck(m,begin);
        creel(m,[-3.782,.106,floor(-3.782,.106)+.021],.613,1.853);
      }
      else tub(m,[3.106,2.033,.03],.51,.99,53,true);
      const p=[side*3.839,1.806,.131],rope=[];
      for(let k=0;k<=92;k++){
        const t=k/92,a=t*TAU*5.32;
        rope.push([...xyz(p,a,.113+.329*t,t*.067),.032]);
      }
      tube(m,rope,'#bb874d',M.cloth,5);
      const foot=side<0?rackPoint(-4.199,.93):[4.199,.93];
      arc(m,rope.at(-1),add(p,.34,-.379,.06),[...foot,1.458],.033,.029,honey,M.cloth,5,8);
    }
    const [,,,,x,y,z]=roomSpec.sea;
    beam(m,[-1.63,-2.43,10.44],[x,y,10.44],.068,walnut);
    hungLamp(m,'sea',10.44,sea);
  }
  const wheel=[-3.53,3.581,4.39];
  const drive=[[-2.447,-2.053,6.836],[-1.033,-2.053,7.293],[.354,-2.053,6.689]];
  // 轮槽中有一层浅水。两端收口在碎石间，内外各有一道固定防护圈，停轮后仍会挡住人。
  function wheelRun(m,floor){
    const limestone='#756555',elm='#774b32';
    for(const sg of [-1,1]){
      const y=wheel[1]+sg*.411,x=wheel[0];
      const cradle=(a,r,h=0)=>[x+cos(a)*r,y+sg*h,wheel[2]+sin(a)*r*K];
      const rim=Array.from({length:33},(_,j)=>[...cradle(j*TAU/32,1.704),.056]);
      tube(m,rim,elm,M.plank,7,.056);
      for(let j=0;j<8;j++){
        const a=j*TAU/8;
        const p=cradle(a,1.704);
        beam(m,p,cradle(a,1.484),.053,limestone,M.metal,.036,6);
        m.disc(...add(p,0,sg*.056,0),.039,'v',brass,M.metal,8);
      }
      const edge=y+.121*sg;
      for(let j=0;j<8;j++){
        const u=x-1.94+j*.484;
        m.box(u,edge-.071,floor(u,edge)-.178,u+.471,edge+.071,.726+.144*H(j,sg),
          j%2?limestone:'#83715d',M.stone);
      }
    }
    const X=wheel[0];
    m.quad([X-1.866,3.062,.211],[X+1.866,3.062,.211],[X+1.866,4.089,.211],[X-1.866,4.089,.211],
      '#608795',M.water);
    for(const sg of [-1,1]){
      const x=X+sg*1.898;
      m.box(x-.097,2.952,-.173,x+.097,4.171,.783,limestone,M.stone);
      const post=[X+sg*.853,4.079,.479];
      beam(m,post,add(wheel,0,.487,0),.083,'#855137',M.plank,.116,7);
    }
    beam(m,add(wheel,0,-1.42,0),add(wheel,0,.527,0),.18,iron,M.metal,.183,10);
    m.disc(...add(wheel,0,.551,0),.281,'v','#814230',M.metal,16);
    hoop(m,add(wheel,0,.562,0),.221,.029,brass);
    // 斜屋面收融雪，水从后角的石臼和短槽流向轮斗。接水口略低于瓦面。
    for(let i=0;i<16;i++){
      const x=-4.259+i*.531,z=10.846+i*.013;
      const p=[x,-3.561,z],q=[x+.531,-3.561,z+.013];
      m.quad(p,q,add(q,0,-.218,.111),add(p,0,-.218,.111),elm,M.plank);
      m.quad(add(p,0,-.218,.111),add(q,0,-.218,.111),add(q,0,-.251,.389),add(p,0,-.251,.389),elm,M.plank);
      m.quad(add(p,0,-.131,.224),add(q,0,-.131,.224),add(q,0,-.246,.224),add(p,0,-.246,.224),'#719798',M.water);
    }
    tube(m,[[-4.113,-3.671,11.021,.128],[-4.161,-3.717,10.726,.112],[-4.093,-3.617,10.07,.117],
      [-3.997,-3.281,9.964,.119],[-3.967,-3.092,9.927,.098]],'#765340',M.metal,9,.081);
    beam(m,[-3.967,-3.091,9.934],[-3.963,-2.99,9.618],.079,'#7d9e9e',M.water,.061,6);
    for(const x of [-4.257,-3.636]){
      beam(m,[x,-3.123,9.831],[x,3.287,9.187],.056,'#987046',M.plank,.052,6);
    }
  }
  // 三轮齿距相同。让相邻两轮沿连心线一侧是齿尖、另一侧是齿谷。
  // 按齿数取相反的角速度，持续旋转不会从错开逐渐变成相撞。
  function cog(m,p,n,rot){
    const pitch=.03948*n,d=TAU/n;
    const P=(a,r,y=0)=>add(p,cos(a)*r,y,sin(a)*r*K);
    const inner=pitch-.174;
    for(let i=0;i<n;i++){
      const a=d*i+rot;
      const profile=[[-.5,-.075],[-.311,-.073],[-.16,.039],[.16,.039],[.311,-.073],[.5,-.075]];
      for(let j=1;j<profile.length;j++){
        const [u,r]=profile[j-1],[v,R]=profile[j];
        const A=P(a+u*d,pitch+r,.089),B=P(a+v*d,pitch+R,.089);
        const C=P(a+v*d,inner,.089),D=P(a+u*d,inner,.089);
        m.quad(A,B,C,D,i%2?'#ad7840':'#98663d',M.plank);
        m.quad(A,B,add(B,0,-.169,0),add(A,0,-.169,0),j===3?'#c49154':'#6d492c',M.plank);
      }
      const a0=P(a-d*.5,inner,.089),a1=P(a+d*.5,inner,.089);
      m.quad(a0,a1,add(a1,0,-.168,0),add(a0,0,-.168,0),'#6b4633',M.plank);
      if(i%3===0){
        const B=P(a,pitch-.094,.018),width=d*.254;
        m.quad(P(a-.263,.101,.052),P(a+.263,.101,.052),
          P(a+width,inner+.024,.052),P(a-width,inner+.024,.052),'#b88549',M.plank);
        m.disc(...add(B,0,.087,0),.021,'v',brass,M.metal,6);
      }
    }
  }
  function cogTrain(m,angle){
    const center=drive[1];
    const r=-5*angle/7;
    cog(m,center,21,r);
    for(const k of [0,2]){
      const p=drive[k];
      const a=Math.atan2((p[2]-center[2])/K,p[0]-center[0]);
      cog(m,p,15,a+Math.PI-(Math.PI-21*(a-r))/15);
    }
  }
  function turnWheel(m,angle){
    const pt=(a,r,y)=>add(wheel,r*cos(a),y,r*K*sin(a));
    for(let j=0;j<18;j++){
      const a=TAU*j/18+angle,b=a+TAU/18;
      for(const sg of [-1,1]){
        const y=sg*.303;
        m.quad(pt(a,1.548,y),pt(b,1.548,y),pt(b,1.317,y),pt(a,1.317,y),j%2?'#9f6941':'#804b32',M.plank);
        m.quad(pt(a,1.548,y),pt(b,1.548,y),pt(b,1.548,y-.05*sg),pt(a,1.548,y-.05*sg),'#54392c',M.plank);
        if(j%2===0){
          const P=pt(a-.19,.16,y),Q=pt(a+.19,.16,y);
          const A=pt(a-.041,1.381,y),B=pt(a+.041,1.381,y);
          m.quad(P,A,B,Q,'#ac7543',M.plank);
          m.quad(P,A,add(A,0,-.114*sg,0),add(P,0,-.114*sg,0),walnut,M.plank);
          if(sg>0)m.disc(...pt(a,1.414,.319),.029,'v',brass,M.metal,6);
        }
      }
      const p=(t,y)=>pt(a+t*.178,1.271+t*.394,y);
      m.quad(p(0,-.305),p(1,-.305),p(1,.305),p(0,.305),j%2?'#78462c':'#ab774d',M.plank);
    }
  }
  function alpineTimber(m,roof,peak){
    const cream='#d2b981',wood='#66422e';
    const z=10.527;
    // 入口连成带挑梁的锯花檐。积雪和冰凌只在淌水较慢的边角露出。
    for(let j=0;j<12;j++){
      const x=-4.281+j*.714;
      const q=[x,3.597,z-.608];
      beam(m,q,[x,2.914,z-.921],.078,wood,M.plank,.092,6);
      beam(m,[x,3.596,z-.619],[x,3.613,z+.338],.097,'#744c31',M.plank,.113,7);
      const left=add(q,0,.092,.367),right=add(left,.714,0,0);
      const midPt=add(mid(left,right),0,.038,-.373);
      m.tri(left,right,midPt,j%2?'#704634':'#815138',M.plank);
      beam(m,left,midPt,.029,cream,M.plank,.024,5);
      beam(m,midPt,right,.023,cream,M.plank,.024,5);
      m.disc(...add(midPt,0,.027,.19),.034,'v','#b3925b',M.metal,7);
    }
    shutterSnow(m,[-3.961,3.716,10.982],[-1.643,3.716,10.982],.428,16);
    shutterSnow(m,[1.734,3.716,10.982],[4.133,3.716,10.982],.366,36);
    for(const side of [-1,1]){
      const edge=side*4.384;
      const path=Array.from({length:15},(_,j)=>{
        const y=(j-7)*.514;return [...add(roof(edge,y),0,0,-.077),.091];
      });
      tube(m,path,wood,M.plank,7,.039,true);
      const x=1.47+.964*side;
      const run=[x,1.943,14.631];
      beam(m,run,add(run,0,-.088,2.973),.076,wood);
      if(side>0)shutterSnow(m,add(peak,-1.187,1.297,-.43),add(peak,1.187,1.297,-.43),.21,55);
    }
    // 风削陡顶由斗角压住四张斜瓦，钟顶的风标才有受力点。
    const crown=add(peak,0,0,3.461);
    const at=(i,u)=>xyz(peak,i*TAU/4+.7854,1.834*(1-u)+.076,-.54+4.036*u-.693*sin(Math.PI*u));
    for(let j=0;j<4;j++){
      const rib=[];
      for(let i=0;i<7;i++){
        const t=i/7,r=t+1/7;
        const A=at(j,t),B=at(j+1,t),C=at(j+1,r),D=at(j,r);
        m.quad(A,B,C,D,i%2?'#8b4836':'#985a40',M.tile);
        m.quad(A,B,add(B,0,0,-.11),add(A,0,0,-.11),wood,M.tile);
        rib.push([...A,.062]);
      }
      rib.push([...crown,.049]);
      tube(m,rib,'#78523c',M.metal,6,.038);
    }
    turn(m,crown,[[.153,-.099],[.141,.142],[.086,.251],[.058,.563]],'#ac7e49',M.metal,10);
  }
  function grainChute(m){
    const oak='#855431';
    const p=[1.548,-2.075,6.289];
    turn(m,p,[[.086,0],[.123,.273],[.164,.533],[.414,1.018],[.422,1.739],[.452,1.836],
      [.413,1.941]],oak,M.plank,12);
    for(const h of [1.071,1.638])turn(m,add(p,0,0,h),[[.436,0],[.439,.073]],iron,M.metal,12,false);
    for(const sg of [-1,1]){
      beam(m,add(p,sg*.31,0,1.377),add(p,sg*.352,-.549,1.402),.067,iron,M.metal);
      beam(m,add(p,sg*.32,0,1.377),add(p,sg*.366,-.491,2.267),.048,iron,M.metal);
    }
    beam(m,add(p,0,-.353,1.699),[.456,-2.421,6.922],.109,'#725038',M.plank,.119,7);
    turn(m,add(p,0,0,.177),[[.143,0],[.161,.174]],bronze,M.metal,10);
    beam(m,add(p,0,0,.189),add(p,.361,0,.189),.031,bronze,M.metal,.038,6);
    turn(m,add(p,.351,0,.057),[[.079,0],[.069,.235]],'#995738',M.plank,8);
  }
  function millLoad(m,s){
    if(!s.a[0])return;
    const q=[.901,-2.003,3.353];
    saucer(m,q,.226,.323,'#967350','#ddb177',M.plank);
    seeds(m,add(q,0,0,.114),.136,.281,'#ca9e58',53,8);
    if(s.a[1]===s.key+1)for(let i=0;i<3;i++){
      const p=[.683+.111*i,-2.144,3.521];
      barley(m,p,i*11,.689);
    }
    if(s.a[2])turn(m,[1.548,-2.075,4.667],[[.279,0],[.312,.116],[.281,.206],[.144,.388],[.053,.461]],'#dcc69e',M.flat,13);
  }
  function millWork(m,s,o,far){
    const angle=o.t*.528;
    turnWheel(m,angle);
    if(far)return;
    cogTrain(m,angle);
    const a=current('mountain');
    const dial=[1.548,-1.758,3.961],theta=-1.553+(s.a[2]?2.041:0)+a.peak*(s.a[2]?.767:1.925);
    beam(m,dial,add(dial,.137*sin(theta),0,.349*cos(theta)),.013,'#92442d',M.metal,.009,4);
    // 扶稳接粉的小铜盘，掌托受力时略向下偏。不要直接去碰活动的秤针。
    const lever=scaleGrip(a.peak);
    beam(m,[1.441,-1.791,4.607],lever,.029,bronze,M.metal,.038,7);
    beam(m,add(lever,-.077,0,0),add(lever,.077,0,0),.041,walnut,M.plank,.044,7);
    if(a.peak>.016){
      for(let j=0;j<19;j++){
        const v=(a.t*6.31+j*.17)%1,sp=(.061+.083*v)*a.peak;
        const q=[1.548+sp*cos(3.43*j+v),-2.075+sp*sin(2.39*j),6.281-(s.a[2]?1.152:1.563)*v*v];
        m.ball(...q,.031,.087,'#d8bd92',M.flat,3,5);
      }
      if(!s.a[2])turn(m,[1.548,-2.075,4.659],
        [[.129,0],[.17+.091*a.peak,.076],[.097,.083+.261*a.peak]],'#dcc8a3',M.flat,9);
    }
    // 卸粉后露出磨纹。磨盘和侧面的水轮共用时间，条纹沿磨眼转动。
    for(let i=0;i<19;i++){
      const A=i*TAU/19-angle*.72,q=[-2.251,.127,3.098];
      m.tri(xyz(q,A,.236),xyz(q,A+.248,.732),xyz(q,A+.302,.734),'#66584c',M.rock);
    }
  }
  function flourWing(m){
    // 背墙通轴先入枕木再到铜轴承。背板和瓦口后退，给三个转动齿圈让出实际厚度。
    for(let j=0;j<12;j++){
      const x=-3.297+j*.394;
      // 石墙内沿 y=-2.63，护板前端比齿轮轴承后退 .24，不能陷在石墙里。
      m.box(x,-2.656,4.821,x+.387,-2.581,9.523+.14*H(j,12),j%2?'#625046':'#654c41',M.plank);
    }
    for(const [i,p] of drive.entries()){
      const x=p[0],z=p[2],col=i===1?'#955f3d':'#724735';
      m.box(x-.243,-2.609,z-.491,x+.243,-2.323,z+.491,col,M.plank);
      beam(m,[x,-2.354,z],[x,-2.216,z],.249,'#514048',M.metal,.229,12);
      hoop(m,[x,-2.207,z],.189,.038,'#b57d4b',M.metal,'y',17);
      for(const s of [-1,1])m.disc(x+.193*s,-2.311,z+.378*s,.034,'v',brass,M.metal,6);
    }
    beam(m,[-3.252,-2.47,9.553],[1.387,-2.47,9.553],.104,'#715140');
    // 称粮前从筛下取空量筒，余下的粗麸收在低层。靠窗的斜料匣单独留出加料口。
    const x=2.803,y=-.934;
    openRack(m,x,y,.419,.537,[.764,3.034],'#644638','#9e6e47');
    const body=(dx,dy,z)=>[x+dx,y+dy,z];
    for(const [w,h,H,c] of [[.311,.764,1.668,'#77614c'],[.371,3.041,1.421,'#a77541']]){
      const p=body(0,0,h);
      turn(m,p,[[.83*w,0],[.936*w,H*.14],[w,H*.937],[1.036*w,H],[.92*w,H],[.866*w,.219]],c,M.plank,13);
      for(const t of [.157,.861])turn(m,add(p,0,0,H*t),[[w*(.958+.086*t),0],[w*(.96+.086*t),.077]],iron,M.metal,14,false);
      if(h<1){
        turn(m,p,[[w*.879,H*.746],[w*.736,H*.938],[w*.327,H*1.03]],'#b3966e',M.flat,14);
        seeds(m,add(p,0,0,H*.871),.231,.31,'#b29364',57,9);
      }else{
        const a=add(p,-w+.008,.071,1.264),b=add(p,-w+.026,.071,.302);
        arc(m,a,add(mid(a,b),-.409,0,.043),b,.039,.037,bronze,M.metal,6,8);
        for(let i=0;i<5;i++){
          const q=xyz(p,2.424,w*(.972+.013*i),.492+.142*i);
          beam(m,q,xyz(q,.855,i%2?.057:.13),.011,'#5b4534',M.plank,.009,4);
        }
      }
    }
    // 面筛的织面透光，叠放时能看见另一张筛的内圈。它们由挂钩托住，不贴墙悬浮。
    for(const [Y,z,r] of [[-.241,7.653,.57],[1.083,6.844,.481]]){
      const hub=[3.124,Y,z];
      beam(m,[3.394,Y,z+r*K],[2.93,Y,z+r*K],.039,bronze,M.metal);
      beam(m,[2.945,Y,z+r*K],[2.942,Y,z+r*K+.223],.031,iron,M.metal);
      for(const u of [-.044,.044])hoop(m,add(hub,u,0,0),r,.036,'#ad8156',M.plank,'x',23);
      for(let i=0;i<22;i++){
        const a=i*TAU/22,b=(i+1)*TAU/22;
        const p=(t,x)=>add(hub,x,cos(t)*r,sin(t)*r*K);
        m.quad(p(a,-.046),p(b,-.046),p(b,.046),p(a,.046),i%6?'#9e7048':'#765446',M.plank);
      }
      for(let i=-6;i<=6;i++){
        const a=i*r/7,b=Math.sqrt(r*r-a*a);
        beam(m,add(hub,.009,-b,K*a),add(hub,.009,b,K*a),.007,'#b79268',M.pthatch,.007,3);
        beam(m,add(hub,-.008,a,-b*K),add(hub,-.008,a,b*K),.007,'#ba945f',M.pthatch,.007,3);
      }
    }
  }
  function alpineMill(m,o,pk,floor){
    const blue='#485c6d',red='#8d4e39',eave=11.18;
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
    alpineTimber(m,roof,peak);
    beam(m,[.4,.92,20.71],[2.57,.92,20.71],.11,walnut);
    beam(m,add(peak,0,0,2.41),add(peak,0,0,4.92),.051,bronze,M.metal);
    m.tri(add(peak,0,0,4.91),add(peak,0,0,3.52),add(peak,1.65,.31,4.07),red,M.cloth);
    // 水轮双环、榫接辐条与独立斜斗。中轴从左肩墙伸出，轮缘留出门洞。
    wheelRun(m,floor);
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
    for(const p of drive){
      beam(m,add(p,0,-.644,0),add(p,0,.11,0),.147,bronze,M.metal);
      m.disc(...add(p,0,.133,0),.127,'v',brass,M.metal,9);
      m.disc(...add(p,0,.142,0),.071,'v',iron,M.metal,6);
    }
    for(const h of [5.646,8.427])m.box(-3.316,-2.638,h-.133,1.557,-2.485,h+.149,walnut,M.plank);
    for(const x of [-2.521,-1.047,.289,.964]){
      m.box(x-.103,-2.567,5.648,x+.103,-2.416,8.54,oak,M.plank);
    }
    grainChute(m);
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
    // 料斗的麦粒卧在粮面上。用长短、垄痕和麦皮颜色区分，别像整袋圆薯。
    for(let i=0;i<75;i++){
      const f=Math.sqrt(i/75),a=i*2.399,q=xyz(hopper(.981-.038*f),a,.548*f);
      const turn=a+1.164*H(i,77),l=.038+.028*H(7,i),r=.014+.012*H(i,29);
      const p=xyz(q,turn,-l),u=xyz(q,turn,l);
      const c=mix('#b98c4e','#e2c887',H(19,i));
      beam(m,p,q,r*.25,c,M.flat,r,5);
      beam(m,q,u,r,c,M.flat,.003,5);
      if(i%4===0)beam(m,add(p,0,0,.015),add(q,0,0,r*K),.005,'#9e784b',M.flat,.003,3);
    }
    for(const s of [-1,1])beam(m,add(stoneP,s*.137,.853,1.419),add(stoneP,s*.159,1.316,.961),.054,honey);
    m.quad(add(stoneP,-.136,.804,1.431),add(stoneP,.136,.804,1.431),
      add(stoneP,.156,1.32,.967),add(stoneP,-.156,1.32,.967),oak,M.plank);
    saucer(m,add(stoneP,0,1.434,0),.492,.681,honey,oak,M.plank);
    turn(m,add(stoneP,0,1.434,0),[[.284,.349],[.403,.569],[.206,.83],[.069,.926]],'#ead4ae',M.flat,12);
    // 桌上是布袋、秤盘和量勺。左侧束口，右边能看到粉面和斜插的木勺。
    bench(m,.81,-2.075,1.676,.543,3.341);
    // 小齿轮最低的齿尖在 5.142，收口降到 4.90 以下。用布褶围住麻绳，不留直截的饼盖。
    const sack=(p,s,k)=>{
      const color=k?'#bca880':'#bd925c';
      const at=(b,r,h)=>xyz(p,b,r*s*(1+.038*sin(5*b+k)+.046*cos(3*b)),s*(h+.041*sin(b*4+h)));
      turn(m,p,[[.312,0],[.433,.211],[.455,.597],[.412,1.209],[.394,1.244],[.286,1.553],[.177,1.642]]
        .map(([r,h])=>[r*s,h*s]),color,M.cloth,15);
      for(let j=0;j<17;j++){
        const a=j*TAU/17,b=a+TAU/17;
        const pt=(t,u,h)=>at(t,u*(1+.191*sin(7*t)),h+.074*sin(5*t));
        const A=pt(a,.246,1.913),B=pt(b,.246,1.913);
        const tint=tone(color,.839+.23*H(j,k));
        m.quad(at(a,.183,1.609),at(b,.183,1.609),B,A,tint,M.cloth);
        m.tri(add(p,0,0,1.603*s),A,B,tone(tint,.676),M.cloth);
        if(j%2===0)m.tri(at(a,.173,1.625),at(b,.178,1.634),at(a,.448,1.056),tone(color,.779),M.cloth);
      }
      for(let i=0;i<3;i++)hoop(m,add(p,0,0,s*(1.554+.063*i)),s*(.269-.029*i),.017,'#915238',M.cloth,'z',17);
      for(const sg of [-1,1]){
        const q=add(p,.064*sg,.163*s,1.599*s);
        arc(m,q,add(q,.152*sg,.123,.198),add(q,.014*sg,.168,-.406),.018,.011,'#894534',M.cloth,5,7);
        const path=[[.341,.119],[.459,.537],[.427,1.12],[.366,1.31],[.267,1.529]];
        tube(m,path.map(([r,h])=>[...at(sg<0?2.881:.274,r,h),.016]),'#927452',M.cloth,4);
      }
      const patch=(u,v,h=.017)=>{
        const b=1.571+(u-.5)*1.152,r=.463-.031*v;
        return at(b,r+h,.349+.816*v);
      };
      panel(m,patch,7,4,k?'#734739':'#4c6261',M.cloth);
      for(const t of [.05,.95])for(let i=0;i<6;i++)beam(m,patch(.04+i*.152,t,.028),patch(.132+i*.152,t,.028),.007,
        '#c4aa7c',M.cloth,.007,3);
      const ink='#e2c38a';
      if(k){
        beam(m,patch(.533,.144,.043),patch(.431,.877,.042),.011,ink,M.flat,.007,4);
        for(let i=0;i<4;i++)for(const sg of [-1,1]){
          const y=.214+i*.131,x=.55-y*.141;
          m.tri(patch(x,y,.041),patch(x+sg*.187,y+.221,.042),patch(x+.126*sg,y+.034,.043),ink,M.flat);
        }
      }else{
        const p=patch(.5,.46,.036);
        hoop(m,p,.061,.012,ink,M.flat,'y',13);
        for(let j=0;j<8;j++){
          const a=j*TAU/8;
          beam(m,add(p,.088*cos(a),0,.219*sin(a)),add(p,.116*cos(a),0,.277*sin(a)),.009,ink,M.flat,.006,3);
        }
      }
    };
    sack([-.385,-2.076,3.341],.819,1);sack([.349,-2.046,3.341],.749,0);
    const scale=[1.548,-2.075,3.341];
    turn(m,scale,[[.334,0],[.371,.149],[.284,.271],[.216,.759],[.123,.864],[.092,1.153]],blue,M.metal,12);
    const dial=add(scale,0,.295,.62);
    m.disc(...dial,.214,'v',ivory,M.flat,14);
    hoop(m,add(dial,0,.009,0),.219,.026,brass,M.metal,'y',15);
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
    flourWing(m);
    hungLamp(m,'mountain',10.86,red);
  }
  // 环拱砌块有前、后、内、外四面和两道砖缝。拱心保留真空隙。
  // 内衬在拱石的厚度中央闭合，灰缝仍能看见，只有预留的中央天窗透光。
  function archBacking(m,p,r,h,t,d,mat,color,n){
    const point=(i,v)=>add(p,(r+.491*t)*cos(i*Math.PI/n),v*d*.959,(h+.428*t*K)*sin(i*Math.PI/n));
    for(let j=0;j<n;j++){
      m.quad(point(j,-1),point(j,1),point(j+1,1),point(j+1,-1),color,mat);
    }
  }
  function arch(m,p,r,h,t,d,color,mat=M.stone,n=17){
    const mortar=typeof color==='function'?color(0):color;
    archBacking(m,p,r,h,t,d,mat,tone(mortar,.653),n);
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
  // 物品的局部坐标和拾取编号沿用原工作台。靠近才可喝茶和读气象记录。
  // 小器物的尺度在不同建筑里相同。结绳先找木钉再垂落，衣绳和旧皮具贴住自己的支点。
  function hank(m,p,s=1,c='#bd8d54',sd=0){
    const g=(x,y,z)=>add(p,x*s,y*s,z*s);
    beam(m,g(0,-.285,.117),g(0,.159,.195),s*.041,bronze,M.metal,s*.034,7);
    m.ball(...g(.001,.154,.193),.053*s,.119*s,brass,M.metal,4,7);
    for(let k=0;k<4;k++){
      const cord=[];
      for(let j=0;j<=17;j++){
        const a=j*TAU/17,h=.216+.073*k,x=.189+.014*k;
        const z=(.202+h)*cos(a)-h-.03*k;
        cord.push([...g((x*sin(a)*(.888-.218*cos(a))+.021*k-.037)*.884,-.043+.047*k+.023*sin(a*3+sd+k),z*1.83-.17),.0227*s]);
      }
      tube(m,cord,c,M.cloth,5);
    }
    for(let j=0;j<3;j++){
      const h=-.086-.068*j;
      arc(m,g(-.103,.069,h),g(.013,.198,h+.012),g(.106,.07,h-.023),
        .021*s,.019*s,'#81553e',M.cloth,5,5);
    }
    const end=[g(.005,.071,-.234),g(.16,.129,-.52),g(.153,.123,-.849),g(.063,.145,-1.158),
      g(.139,.151,-1.526),g(.263,.113,-1.613)];
    tube(m,end.map(q=>[...q,.024*s]),c,M.cloth,6);
  }
  function shutterSnow(m,p,q,h,sd=0){
    const at=(t,k)=>add(mid(p,q,t),.035*sin(12*t),.082*k+.095*sin(t*6.17+sd),.027+h*(.6+.32*sin(8*t+sd)+.23*cos(21*t)-.32*k*k));
    const snow='#d4dee3',shade='#a7bfce';
    for(let j=0;j<15;j++){
      const a=j/15,b=(j+1)/15;
      for(const side of [-1,1])m.quad(at(a,0),at(b,0),at(b,side),at(a,side),snow,M.snow);
      const A=at(a,1),B=at(b,1);
      m.quad(A,B,add(B,0,-.023,-.154),add(A,0,-.023,-.144),shade,M.snow);
      if(H(j,sd)<.634)continue;
      const t=.047+.071*H(sd,j);
      tube(m,[[...A,t],[...add(A,0,.013,-.134),t*.61],[...add(A,.025,.016,-.247-.59*H(sd+7,j)),.006]],
        '#bad4dc',M.pice,6);
    }
  }
  function snowshoe(m,p,s,sd){
    const at=(x,y,h)=>add(p,x*s+.101*h*sd,y*s,.83*h*s);
    const base='#805033',fib='#bd9666',tip='#734333';
    const edge=(u,g=0)=>at(.361*sin(u)*(.904-.331*cos(u)),g,2.06*cos(u)-1.892);
    const loop=[];
    for(let i=0;i<=20;i++)loop.push([...edge(TAU*i/20),.041*s]);
    tube(m,loop,base,M.plank,7,.039);
    for(const h of [.804,1.715,2.486]){
      beam(m,edge(h),edge(-h),.022*s,h<1?tip:fib,M.plank,.023*s,6);
    }
    for(let i=0;i<8;i++){
      const a=.394+i*.279;
      beam(m,edge(a),edge(-a-.316),.008*s,fib,M.cloth,.009*s,4);
      beam(m,edge(-a),edge(a+.316),.008*s,fib,M.cloth,.009*s,4);
    }
    for(const side of [-1,1]){
      arc(m,edge(side*.904),at(.091*side,.241,-1.627),edge(side*1.97),.037*s,.032*s,tip,M.cloth,6,6);
    }
    beam(m,edge(.181),edge(-.181),.026*s,tip,M.cloth,.026*s,6);
    beam(m,at(0,-.2,.104),at(0,.191,.18),.064,iron,M.metal,.059,6);
  }
  function northernWeave(m){
    // 毛毯上留出大块夜色。极光从树顶后方透出，松枝连在各自的树干上。
    const sky='#234b51',wool='#d8c69a';
    const at=(x,h,d=0)=>[x,-2.704+d,h];
    const ridge=(u,z)=>6.653+.349*cos(3.613*u+z)+.113*sin(5.369*u+1.151*z);
    for(let j=0;j<3;j++){
      const offset=j*.003;
      const A=(x,t)=>at(x,ridge(x,j)+.317-.341*j-.152*t,offset);
      panel(m,(u,v)=>A(1.976*u-.988,v),36,1,j===0?'#628d85':j===1?'#a3bca0':wool,M.cloth);
    }
    for(let k=0;k<3;k++){
      const q=(u,v)=>{
        const x=1.935*u-.967;
        const h=8.571+.292*sin(x*2.957-.634)+.216*cos(x*4.917)+k*.089;
        return at(x,h-v*(.317+.183*cos(u*16.143+1.433*k)),.013+k*.005);
      };
      panel(m,q,36,1,(i)=>mix(k>0?'#619f92':'#5f947d',sky,.346+.261*sin(12.373*i)),M.cloth);
    }
    for(let i=0;i<5;i++){
      const x=(i-2)*.381;
      const p=at(x,6.088+.313*H(i,2),.036+i*.009);
      const height=1.113+H(i,28)*.526+(i===2?.337:0);
      const A=(u,h,d=0)=>add(p,u,d,h*height);
      beam(m,p,A(0,1.157),.013,wool,M.cloth,.008,4);
      for(let j=0;j<8;j++){
        const h=.126+j*.125,w=.247*(1-.71*h);
        for(const sg of [-1,1]){
          const off=sg*.016;
          m.quad(A(0,h),A(w*sg,h-.143),A(sg*w*.48,h+.061,off),A(0,h+.223,off),
            i%2?'#699680':'#91ae87',M.cloth);
          m.tri(A(.021*sg,h+.197,.012),A(sg*w*.741,h-.039,.015),
            A(sg*w*.291,h+.113,.021),wool,M.cloth);
        }
      }
    }
    for(let i=0;i<19;i++){
      const p=at(-.93+1.85*H(14,i),8.038+1.172*H(i,4),.067);
      star(m,p,4,.019+.014*H(i,31),wool,M.cloth);
    }
  }
  function snowPorch(m){
    const pine='#684630',frost='#c3d6d8';
    // 室外滑板从木架起，前端用一条连续弧线向外翘起。只用门洞右边那块雪地。
    for(const x of [2.136,3.429])beam(m,[x,3.059,-.117],[x,3.054,4.517],.079,pine);
    for(const z of [1.184,3.679])beam(m,[2.057,3.052,z],[3.557,3.052,z],.073,pine);
    for(let j=0;j<2;j++){
      const x=2.394+.581*j;
      const at=(t,w)=>[x+.236*t+w,3.212+.362*(1-t)**3+.127*t**8,6.623*t];
      const color=j?'#875036':'#794731';
      for(let i=0;i<14;i++){
        const u=i/14,v=u+1/14,r=.139-.061*u**7,R=.139-.061*v**7;
        m.quad(at(u,-r),at(u,r),at(v,R),at(v,-R),color,M.plank);
        m.quad(at(u,-r),at(v,-R),add(at(v,-R),0,-.046,0),add(at(u,-r),0,-.046,0),
          '#533c2b',M.plank);
        beam(m,at(u,0),at(v,0),.011,'#cda769',M.plank,.012,4);
      }
      for(let i=0;i<3;i++){
        const p=at(.703+.071*i,0);
        m.quad(add(p,-.127,.01,0),add(p,.128,.01,0),add(p,.127,.012,.216),add(p,-.127,.012,.216),
          i%2?'#396566':'#d4b87c',M.cloth);
      }
      const p=at(.398,0);
      arc(m,add(p,-.139,-.031,0),add(p,0,.493,.377),add(p,.139,-.034,0),.029,.034,'#845338',M.cloth,6,7);
      // 滑板依靠上方横杆，绳套在厚雪天仍把板身拢在架上。
      const a=at(3.686/6.623,0);
      const strap=[add(a,-.178,-.197,-.011),add(a,-.152,.029,-.099),
        add(a,.136,.024,-.039),add(a,.182,-.201,.041)];
      tube(m,strap.map(q=>[...q,.026]),'#6c4129',M.cloth,5);
    }
    shutterSnow(m,[2.073,3.056,3.794],[3.526,3.056,3.794],.218,126);
    // 六枝霜花嵌在蓝釉木章里，木石以外的金属只用于受力扣件。
    const med=[0,4.657,11.153];
    beam(m,[0,4.217,11.153],med,.291,pine,M.plank,.384,16);
    m.disc(...med,.367,'v','#436163',M.flat,22);
    hoop(m,add(med,0,.031,0),.343,.021,'#7c5038',M.plank);
    for(let i=0;i<6;i++){
      const a=i*TAU/6+.524;
      const q=(r,t=0)=>add(med,r*cos(a)-t*sin(a),.049,K*(r*sin(a)+t*cos(a)));
      beam(m,q(.017),q(.288),.013,frost,M.flat,.011,4);
      for(const sg of [-1,1])beam(m,q(.139),q(.197,.073*sg),.012,frost,M.flat,.007,4);
    }
    turn(m,[0,4.67,12.442],[[.077,-.114],[.096,.087],[.073,.219],[.058,.271]],pine,M.plank,8);
  }
  function iceTinder(m,p,sd,spread=1){
    for(let i=0;i<18;i++){
      const a=2.398*i+sd;
      const q=xyz(p,a,spread*(.19+.042*H(sd,i)),.034+.045*H(i,sd));
      blade(m,q,a,.123*spread,(.168+.097*H(i,2))*spread,.041*spread,.084*spread,i%3?'#8e804c':'#a79767',M.flat);
    }
    for(let i=0;i<5;i++){
      const a=i*2.389,q=xyz(p,a,.134*spread,.017),r=(.057+.054*H(sd,i))*spread;
      turn(m,q,[[r*.717,0],[r,.127],[r*.92,.216],[r*.317,.249]],
        i%2?'#a3c5cc':'#bcd4d6',M.pice,6);
    }
  }
  function coldBox(m){
    const p=[-1.004,-2.087,3.794],r=.478;
    // 双层木筒，外层裹毛毡，盖下苔草和碎冰是分开的。
    turn(m,p,[[.366,0],[.448,.082],[r,.311],[r,.867],[.457,1.058],[.373,1.059],
      [.379,.824],[.231,.654]],'#8b5c3d',M.plank,18);
    for(let k=0;k<3;k++){
      const z=.157+.332*k;
      turn(m,add(p,0,0,z),[[.484,0],[.489,.074],[.481,.132]],k===1?'#5a6554':'#b18b58',M.cloth,18,false);
    }
    for(let i=0;i<18;i++){
      const a=i*TAU/18,b=(i+1)*TAU/18;
      m.tri(xyz(p,a,.482,.537),xyz(p,b,.482,.537),xyz(p,(a+b)/2,.491,.768),
        i%2?'#c7a674':'#55705c',M.cloth);
    }
    iceTinder(m,add(p,0,0,.809),432);
    for(const sg of [-1,1]){
      const q=add(p,sg*.436,0,.863);
      hoop(m,q,.119,.021,brass,M.metal,'x',12);
      beam(m,q,add(q,sg*.088,0,0),.031,bronze,M.metal,.022,6);
    }
  }
  function cabinTea(m,s){
    const p=[-1.092,-2.498,3.793];
    if(s.a[0]){
      for(let i=0;i<2;i++){
        const q=add(p,-.441,.127+.592*i,.057);
        for(let k=0;k<16;k++){
          const a=2.417*k,r=.104*Math.sin(.251+k*.162);
          const A=xyz(q,a,r*.34,k*.031),B=xyz(q,a,r,.076+k*.031);
          m.tri(xyz(A,a,.001,0,.034),xyz(A,a,.001,0,-.034),B,k%2?'#a96637':'#72442c',M.flat);
        }
      }
    }
    if(s.a[1]){
      const q=[-.282,-1.756,3.802];
      for(let j=0;j<7;j++){
        const b=xyz(q,j*2.4,.083,.018);
        blade(m,b,j*2.4,.139,.094,.047,.061,j%2?'#637849':'#8f8a5b');
      }
      hedgeRose(m,add(q,-.014,0,.092),.117,137,'#ae756a');
    }
    if(s.a[2]){
      for(let i=0;i<s.pours;i++){
        const c=[1.047+.169*i,-1.673,3.797];
        turn(m,c,[[.053,0],[.061,.019],[.078,.161],[.069,.181],[.062,.132,'#956337']],
          '#e3ceac',M.flat,9);
      }
    }
  }
  function polarFlags(m,s){
    // 记录样本木塞的指向。观察架、左旗、右旗各管一枚，未动过的塞子留白。
    for(let j=0;j<3;j++){
      if(!s.a[j])continue;
      const q=[-1.202+.398*j,-2.06,4.829+.123*j];
      const a=((j?s.a[j]-1:s.key)-1)*Math.PI/2;
      const C=j&&s.a[j]!==s.key+1?'#934736':'#355957';
      const at=(x,y)=>xyz(q,a,x,0,y);
      m.tri(at(.129,0),at(-.061,-.073),at(-.031,0),C,M.flat);
      m.tri(at(.129,0),at(-.061,.073),at(-.031,0),C,M.flat);
      m.quad(at(-.119,-.014),at(.038,-.014),at(.038,.014),at(-.119,.014),C,M.flat);
      const knot=add(q,.085,.141,-.364);
      m.tri(add(knot,-.056,.021,0),add(knot,.056,.021,0),add(knot,.031,.038,-.136),C,M.cloth);
    }
  }
  function iceLids(m,s,o,far){
    if(far)return;
    const a=current('snow');
    const p=[-1.004,-2.087,4.843],u=a.peak;
    const q=feltLid(u);
    turn(m,q,[[.418,0],[.481,.086],[.487,.159],[.382,.311],[.119,.392],
      [.079,.457],[.101,.514]],'#946744',M.plank,17);
    hoop(m,add(q,0,0,.182),.463,.017,'#c69653',M.metal,'z',18);
    const grip=workstations.snow.icehouse.contact(a)[0];
    for(const sg of [-1,1]){
      const A=add(q,sg*.071,.467,.181),B=add(grip,sg*.087,0,0);
      beam(m,A,B,.024,'#855140',M.cloth,.021,5);
    }
    beam(m,add(grip,-.11,0,0),add(grip,.11,0,0),.045,walnut,M.plank,.052,7);
    // 提起时露出一角毡布，布尾仍留在筒口。
    const cloth=(f,t)=>{
      const top=add(q,.376+(f-.5)*.093,(f-.5)*.477,.028);
      const end=add(p,.411,.441*(f-.5),-.133);
      return add(mid(top,end,t),.041*sin(t*Math.PI),0,-.143*sin(t*Math.PI));
    };
    panel(m,cloth,9,8,i=>i===1||i===7?'#ac8151':'#5e786b',M.cloth);
  }
  function teaSteam(m,s,o,far){
    if(far)return;
    cinders(m,[-1.87,-.29,1.759],o.t,6,.958,true);
    if(s.a[2]&&s.pours)hearthVapour(m,o,[1.517,-2.061,4.928],.613);
  }
  // 盖、箱板和铜轴共用两端位置。把传动连杆放在木箱侧面，握柄伸出到掌心，
  // 大爪闭合时也不需要穿过侧板。脚印、提手中心与完整的开合行程保持不变。
  const southChest={left:.596,right:1.189,bands:[.705,1.08],steps:16};
  function iceChest(m,s,o,far){
    if(far)return;
    const {left,right,bands,steps:n}=southChest;
    const a=current('antarctic'),beta=a.peak*1.126,y=-2.37,cb=cos(beta),sb=sin(beta);
    // 后沿套在横轴上。窄皮带顺拱面弯折，压边和黄铜铆钉跟着一起转动。
    const at=(x,i,r=0)=>{
      const u=Math.PI*i/n,dy=.31+(.31+r)*cos(u),dz=(.492/K+r)*sin(u);
      return [x,y+dy*cb-dz*sb,4.403+K*(dy*sb+dz*cb)];
    };
    for(let i=0;i<n;i++){
      m.quad(at(left,i),at(right,i),at(right,i+1),at(left,i+1),'#8b573d',M.cloth);
      for(const x of [left,right])m.tri(mid(at(x,0),at(x,n)),at(x,i),at(x,i+1),walnut,M.plank);
      for(const x of bands){
        const p=(j,d,r)=>at(x+d,j,r);
        m.quad(p(i,-.032,.009),p(i,.032,.009),p(i+1,.032,.009),p(i+1,-.032,.009),'#654133',M.cloth);
        for(const d of [-.032,.032])
          m.quad(p(i,d,-.002),p(i,d,.009),p(i+1,d,.009),p(i+1,d,-.002),walnut,M.plank);
      }
    }
    for(const x of bands)for(const j of [2,14])m.ball(...at(x,j,.009),.016,.033,brass,M.metal,3,6);
    m.quad(at(left,0),at(right,0),at(right,n),at(left,n),'#533d2e',M.plank);
    // 上轴铆在盖上，下轴落在边板。平行连杆向前托住横向的枣木柄。
    const grip=chestGrip(a.peak),hinge=[right+.044,y,4.403],low=add(hinge,0,.261,-.171);
    const end=[hinge[0],grip[1],grip[2]],joint=add(end,0,-.261,.171);
    for(const p of [hinge,low])beam(m,add(p,-.081,0,0),p,.029,bronze,M.metal,.038,7);
    for(const [p,q]of [[hinge,joint],[joint,end],[low,end]]){
      beam(m,p,q,.022,bronze,M.metal,.022,6);
      m.ball(...p,.034,.079,brass,M.metal,4,7);
    }
    const root=add(end,.036,0,0),tip=add(grip,.12,0,0);
    beam(m,end,root,.044,bronze,M.metal,.041,9);
    beam(m,root,tip,.038,walnut,M.plank,.045,10);
    beam(m,tip,add(tip,.019,0,0),.048,brass,M.metal,.041,10);
  }
  function polarTable(m,south,pk){
    const back=-2.06,wood=walnut,trim=south?'#604939':'#285477',cream=ivory;
    const box=(x,y,a,X,Y,b,c,mt=M.plank)=>m.box(x,y,a,X,Y,b,c,mt);
    const rod=(x,y,a,b,r,R,c,mt=M.metal,n=10)=>m.cyl(x,y,a,b,r,R,c,mt,n);
    const span=(x,y,a,X,Y,b,r,c)=>beam(m,[x,y,a],[X,Y,b],r,c,M.metal);
    for(const x of [-1.37,1.37])for(const y of [back-.29,back+.29]){
      box(x-.09,y-.09,.15,x+.09,y+.09,3.48,south?trim:wood,M.plank);
      if(south)for(const h of [.158,2.911])rod(x,y,h,h+.239,.144,.141,'#9f774f');
    }
    box(-1.67,back-.47,3.48,1.67,back+.47,3.79,south?'#b0794b':'#b38050',M.plank);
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
      northernWeave(m);
      coldBox(m);
      for(const [x,c] of [[-.754,brass],[.749,'#8bb8c1']])star(m,[x,-2.669,8.989],6,.149,c,M.cloth);
      {
        const i=2,x=-.257,h=.847;
        const q=[x,back,3.79],tone='#7c4251';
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
      // 南端观测屋的两枚指针用真实风力与上次记录。纸卷的刻度只读，不写存档。
      const ink='#444547',paper='#ebd2a2',twill='#436056',carmine='#a44937',amber='#c79352';
      m.pk(pk.station);
      const face=[0,-2.548,7.394];
      for(const s of [-1,1]){
        const x=s*1.134;
        beam(m,[x,-2.697,5.43],[x,-2.75,9.616],.081,wood);
        beam(m,[x,-2.682,5.905],[s*.732,-2.539,3.71],.058,wood);
        m.disc(x,-2.566,8.623,.047,'v',amber,M.metal,9);
      }
      box(-1.239,-2.724,5.752,1.239,-2.64,9.174,wood);
      panel(m,(u,v)=>[-1.113+2.226*u,-2.618+.031*sin(v*Math.PI)+.007*sin(u*17+v),5.866+v*3.16],
        14,7,(i,j)=>tone(paper,.968+.029*H(i,j)),M.cloth);
      for(const h of [5.734,9.031]){
        const x=1.148;
        beam(m,[-x,-2.595,h],[x,-2.595,h],.086,paper,M.cloth,.086,15);
        for(const s of [-1,1]){
          beam(m,[s*x,-2.595,h],[s*1.286,-2.595,h],.057,oak);
          beam(m,[s*1.142,-2.595,h],[s*1.174,-2.595,h],.091,amber,M.metal);
          m.ball(s*1.293,-2.595,h,.061,.158,bronze,M.metal,4,7);
        }
      }
      m.disc(0,-2.571,7.394,.603,'v',paper,M.cloth,40);
      hoop(m,face,.613,.036,bronze,M.metal,'y',36);
      hoop(m,add(face,0,.003,0),.609,.019,amber,M.metal,'y',36);
      hoop(m,face,.548,.006,ink,M.flat,'y',36);
      const at=(k,r)=>[r*cos(k),-2.542,7.394+r*K*sin(k)];
      for(let i=0;i<=20;i++){
        const a=windPointer(i/20),large=i%5===0;
        m.quad(at(a-.017,.531),at(a+.017,.531),at(a+.011,large?.434:.489),at(a-.011,large?.434:.489),
          i>=16?carmine:ink,M.flat);
      }
      // 三道风痕和一小段浪尖，最外圈是风力，中心铆钉是转轴。
      for(let j=0;j<3;j++){
        const y=-2.528,h=6.962-j*.089,t=.141+j*.052;
        arc(m,[-t,y,h],[0,y,h+.188],[t,y,h],.009,.008,twill,M.flat,4,6);
      }
      star(m,[0,-2.535,6.46],4,.077,carmine,M.flat);
      for(const s of [-1,1]){
        for(let j=0;j<3;j++){
          const p=[s*.892,-2.553,6.33+j*1.068];
          star(m,p,4,.098,j%2?twill:ink,M.flat);
          hoop(m,p,.135,.007,carmine,M.flat,'y',10);
        }
      }
      m.pk(pk.lmk);
      // 带霜的冰样、手写的木牌、系绳地图和包边皮匣。
      for(const x of [-1.37,1.37])beam(m,[x,back-.29,1],[x,back+.29,1],.069,wood);
      beam(m,[-1.37,back,1],[1.37,back,1],.074,wood);
      box(-1.536,back+.379,3.306,1.536,back+.479,3.611,oak);
      box(-1.419,back-.315,3.795,.213,back+.292,3.967,wood);
      for(let i=0;i<4;i++){
        const x=-1.202+i*.398,h=4.73+.123*i;
        const foot=[x,back,3.956],blue=i%2?'#78959b':'#7794a8',d=h-3.956;
        // 湿样封蜡，干样包麻绳。签面按上岸处的风、雪、浪、海草分辨。
        turn(m,foot,[[.116,0],[.134,.043],[.146,.168],[.141,d-.291],[.117,d-.164],
          [.096,d-.13],[.096,d-.063],[.109,d]],blue,M.pice,15);
        for(const t of [.106,d-.061])hoop(m,add(foot,0,0,t),t<.15?.136:.103,.012,t<.15?bronze:amber,M.metal,'z',17);
        turn(m,add(foot,0,0,d-.037),[[.084,0],[.089,.035],[.127,.051],[.131,.121],[.11,.133]],
          i%2?'#8d563a':'#805044',M.bark,13);
        for(let j=0;j<3;j++)hoop(m,add(foot,0,0,d-.157+j*.028),.109,.008,honey,M.cloth,'z',14);
        const q=add(foot,0,.143,.361),P=(x,y,k=.028)=>add(q,x,k-1.913*x*x,y);
        panel(m,(u,v)=>P(.205*(u-.5),.346*(v-.5),.021),5,1,paper,M.cloth);
        if(i===0){
          for(let j=0;j<3;j++){
            const z=.077-j*.066;
            arc(m,P(-.067,z),P(-.018,z+.042),P(.064-.013*j,z-.019),.008,.006,twill,M.flat,3,5);
          }
        }else if(i===1){
          for(let j=0;j<3;j++){
            const t=j*1.047+.52;
            beam(m,P(-.058*cos(t),-.144*sin(t)),P(.058*cos(t),.144*sin(t)),.008,ink,M.flat,.006,3);
          }
        }else if(i===2){
          for(const k of [-1,1]){
            arc(m,P(-.068,.038*k),P(-.041,.141+.038*k),P(.023,k*.038),.007,.009,twill,M.flat,3,5);
            arc(m,P(.023,.038*k),P(.042,-.076+.038*k),P(.064,.038*k),.009,.006,twill,M.flat,3,4);
          }
        }else for(const k of [-1,1]){
          m.tri(P(0,-.141),P(.016*k,.037),P(.066*k,.119),twill,M.flat);
          m.tri(P(0,-.141),P(-.012*k,.016),P(.017*k,.148),ink,M.flat);
        }
      }
      const leather='#955335',{left,right,bands}=southChest;
      box(left,back-.31,3.795,right,back+.31,4.061,leather,M.cloth);
      for(const sg of [-1,1]){
        const y=back+sg*.281,x=sg<0?left+.031:right-.031;
        box(left,y-.031,4.039,right,y+.031,4.402,leather,M.cloth);
        box(x-.031,back-.291,4.051,x+.031,back+.281,4.402,wood);
        span(x,back-.31,4.403,x-.096*sg,back-.31,4.403,.035,amber);
      }
      iceTinder(m,[(left+right)*.5,back,4.067],33,.617);
      for(const x of bands){
        box(x-.032,back+.307,3.8,x+.032,back+.328,4.4,wood,M.cloth);
        box(x-.049,back+.325,4.123,x+.049,back+.342,4.311,amber,M.metal);
      }
      for(let i=0;i<2;i++){
        const x=.309+i*.182;
        beam(m,[x,back-.338,4.022],[x,back+.293,4.022],.087,paper,M.cloth,.086,13);
        beam(m,[x,back-.079,4.022],[x,back-.025,4.022],.09,carmine,M.cloth,.09,11);
        hoop(m,[x,back+.299,4.022],.053,.014,wood,M.flat,'y',10);
      }
    }
  }
  function teaWing(m){
    // 顺冰墙弧线排茶具。脚下是松木窄板，贴墙处铺双层粗毡。内圈到茶案前留出转身的空隙。
    const at=(a,r,h)=>[r*cos(a),r*sin(a),h],oak='#885a3e';
    for(let j=0;j<10;j++){
      const a=-.756+j*.067,b=a+.064;
      const col=j%2?'#ac7857':'#9f6d4f';
      m.quad(at(a,2.323,2.114),at(b,2.323,2.114),at(b,3.433,2.114),at(a,3.433,2.114),col,M.plank);
      m.quad(at(a,2.323,2.114),at(b,2.323,2.114),at(b,2.323,1.813),at(a,2.323,1.813),oak,M.plank);
      m.quad(at(a,3.387,1.98),at(b,3.387,1.98),at(b,3.387,4.149),at(a,3.387,4.149),tone(oak,.866),M.plank);
      if(j%3===0){
        for(const r of [2.478,3.179])beam(m,at(a,r,.165),at(a,r,2.1),.078,oak);
        beam(m,at(a,2.458,1.75),at(a,3.349,1.75),.083,'#603f32');
      }
    }
    for(const a of [-.756,-.093]){
      m.quad(at(a,2.323,1.813),at(a,2.323,2.114),at(a,3.442,2.114),at(a,3.442,1.813),oak,M.plank);
    }
    // 来客续水时用的小杯，壶在主案上。杯底都坐进木托内缘。
    for(const a of [-.255,-.514]){
      const q=at(a,2.799,2.117);
      saucer(m,q,.313,.187,'#8a563e','#ce9c68',M.plank);
      turn(m,add(q,0,0,.068),[[.119,0],[.142,.093],[.193,.242],[.208,.599],[.174,.602],[.169,.451],[.081,.124]],
        a<-.35?'#597b7b':'#bb9d7d',M.flat,13);
      turn(m,add(q,0,0,.068),[[.204,.515],[.213,.569]],'#e0c8a1',M.flat,13,false);
    }
    const point=(i,j,k=0)=>at(-.739+i*.075,3.351-k,2.215+j*1.707+.064*cos(i*1.5));
    for(let j=0;j<8;j++)for(let i=0;i<8;i++){
      const c=j===1||j===6?'#caa46b':i%3?'#885149':'#6c484b';
      m.quad(point(i,j/8),point(i+1,j/8),point(i+1,(j+1)/8),point(i,(j+1)/8),c,M.cloth);
      if(j===3)m.tri(point(i,.372,.024),point(i+1,.372,.024),point(i+.5,.618,.024),'#d3ccae',M.cloth);
    }
    // 将朝向炭火的半块地板换成散热开缝的暗色石板。
    for(let j=0;j<5;j++){
      const x=-3.184+j*.323;
      m.box(x,-1.133,.119,x+.309,.638,.164,j%2?'#544d50':'#625856',M.rock);
    }
  }
  // 厚羊皮纸在桌面受镇物压平，离开桌缘才顺重力下垂，旧的卷边拱向书写者。
  // 坐标写进静态顶点。正反面用同一张纸的法线，海岸和方位花随纸折过边沿。
  function surveySheet(m){
    const edge=-2.116,top=3.471,flat=1.168,rad=.111,len=1.864;
    const fold=rad*Math.PI*.5;
    const point=(t,u)=>{
      const hang=clamp((t-flat-fold)/(len-flat-fold));
      const side=Math.max(0,2*abs(u-.5)-.612);
      const curl=hang**5*(.068+.02*sin(9*u)+.533*side*side);
      const s=clamp((t-flat)/fold)*1.570796;
      const lip=t<flat?t-flat:sin(s)*rad;
      const drop=(1-cos(s))*rad+max(0,t-flat-fold);
      const x=edge+lip+curl+hang*(.018*sin(13*u+t)+.012*sin(24*u-t))*hang;
      const y=-1.015+u*1.695+.078*t+.01*sin(4*t+2.351*u)+
        (1-2*u)**7*(.007*sin(24*t)+.0031*cos(74*t+.27));
      const lifted=t<flat?.022*(1+sin(u*9+t*5))*sin(2.683*t)**2+.146*side*side:0;
      const rim=(.071*sin(6.71*u)+.027*cos(17*u)+.021*sin(51*u))*hang**3;
      const z=top-drop*K+lifted+rim+curl*.58+.011*(1+cos(u*13.457+t*3.2));
      return [x,y,z];
    };
    const ticks=[0,.087,.249,.41,.61,.824,.99,1.091,flat];
    for(let i=1;i<=6;i++)ticks.push(flat+fold*i/6);
    for(let j=1;j<=9;j++)ticks.push(flat+fold+(len-flat-fold)*j/9);
    const n=28;
    const face=(a,b,c)=>{
      tri(m,a,b,c,M.cloth);
      const k=m.w.length;
      m.w[k-3]=a.ink;m.w[k-2]=b.ink;m.w[k-1]=c.ink;
    };
    let prev;
    for(const t of ticks){
      const ring=Array.from({length:n+1},(_,i)=>{
        const u=i/n,p=point(t,u);
        const diff=(a,b)=>[a[0]-b[0],a[1]-b[1],(a[2]-b[2])/K];
        const along=diff(point(min(len,t+.008),u),point(max(0,t-.008),u));
        const wide=diff(point(t,min(1,u+.02)),point(t,max(0,u-.02)));
        const ink=-458752-Math.round(255*(1-u))-256*Math.round(255*t/len);
        return {p,n:norm(...cross(along,wide)),c:'#d6bd99',ink};
      });
      if(prev)for(let i=0;i<n;i++){
        face(prev[i],ring[i],prev[i+1]);face(prev[i+1],ring[i],ring[i+1]);
      }
      prev=ring;
    }
    return point;
  }
  // 蘸水笔的硬杆、左右两片不等宽的羽片和刮去绒毛的握处共享弯曲羽轴。
  function chartPen(m,q){
    const ink='#263644',tin='#786249';
    turn(m,q,[[.139,0],[.175,.043],[.183,.221],[.17,.322],[.124,.414],[.113,.511],
      [.132,.554,tin],[.136,.601,'#b58d57'],[.092,.616],[.084,.553,ink],[.086,.449,ink]],'#3a5b67',M.flat,19,false);
    turn(m,q,[[.086,.451],[.038,.46]],'#2d2834',M.flat,13);
    turn(m,q,[[.179,.11],[.185,.142],[.184,.164,brass]],tin,M.metal,17,false);
    const shaft=t=>add(q,.027-.147*t+.16*t*t,.009+.236*t+.082*t*t,lerp(.459,2.303,t)-.093*t**3);
    const axis=[];
    for(let i=0;i<=10;i++)axis.push([...shaft(i*.1),.014-.0103*i*.1]);
    tube(m,axis,'#cda364',M.flat,6);
    const base='#887366',cool='#c8c7bc';
    for(let side of [-1,1]){
      const limb=(t,x)=>{
        const k=(t-.366)/.634;
        const width=(side<0?.088:.133)*Math.pow(max(.0006,sin(Math.PI*k)),.728);
        const len=x*width*side;
        return add(shaft(t),.491*len-.038*x*x,.858*len,
          x*(.169+.166*k)*(1-k**4)+.097*len);
      };
      for(let i=0;i<20;i++){
        const a=.366+.634*i/20,b=.366+.634*(i+1)/20;
        const split=i>1&&i<18&&H(i,side+114)<.217;
        const tone=side>0?mix(cool,ivory,.18+H(i,94)*.367):mix(base,cool,.596+H(i,294)*.313);
        const A=limb(a,0),B=limb(b,0),C=limb(b,.472),D=limb(a,.472);
        m.quad(A,B,C,D,mix(tone,base,.143),M.flat);
        m.quad(D,C,limb(b-(split?.017:0),.952+.091*H(i,side)),limb(a,.941+.1*H(i+4,side)),tone,M.flat);
        if(i%3===2)beam(m,add(A,.004,0,0),add(limb(a,.846),.004,0,0),.0026,'#ecd6aa',M.flat,.0011,3);
      }
    }
  }
  function chartWing(m){
    // 近窗的图桌。尺和便笺围着工作面，留出抬臂的空间，备用卷收回正下方。
    const frame='#624538',cherry='#925f43',cover='#834339',ink='#365565';
    openRack(m,-2.759,.316,.643,1.438,[1.117,3.456],frame,cherry);
    const page=surveySheet(m);
    const roll=(x,y,floor,r,d,c,strap)=>{
      const z=floor+r*K;
      const p=(t,l)=>[x,y+t,z,l];
      tube(m,[p(0,r*.964),p(.052,r),p(d-.086,r*.96),p(d,r)],c,M.flat,17,.015);
      for(const s of [-1,1]){
        const v=y+(s>0?d+.003:-.003);
        m.disc(x,v,z,r*.991,'v','#926750',M.flat,17);
        const at=(t,k)=>{
          const a=t*TAU*1.536+.87,f=r*(.292+.562*t+k);
          return [x+f*cos(a),v+.003*s,z+f*K*sin(a)];
        };
        for(let i=0;i<29;i++){
          const a=i/29,b=(i+1)/29;
          m.quad(at(a,0),at(b,0),at(b,.13),at(a,.13),c,M.flat);
        }
      }
      for(const t of [.181,.811]){
        const a=d*t,rim=r+.009;
        tube(m,[p(a,rim),p(a+.063,rim)],strap,M.cloth,16);
        tube(m,[p(a+.013,rim+.002),p(a+.023,rim+.002)],'#c09556',M.metal,16);
      }
    };
    for(let i=0;i<4;i++)roll(-3.141+.256*i,-.816+i*.118,1.117,.101,1.95-i*.063,
      i%2?'#b69871':'#c8ae81',i>1?cover:ink);
    roll(-3.218,-1.024,3.481,.106,1.842,'#d8bf92',cover);
    // 墨胆下垫一小片染过色的旧革。窄册横放，暗红皮脊朝向站立的读者。
    const q=[-2.899,1.224,3.507];
    turn(m,add(q,0,0,-.051),[[.23,0],[.237,.024],[.232,.051]],frame,M.cloth,16);
    chartPen(m,q);
    const ledger=(x,y,z,l,w,h,cloth)=>{
      m.box(x+.017,y+.016,z+.05,x+l-.023,y+w-.018,z+h-.051,'#c0a47b',M.flat);
      for(const base of [z,z+h-.056])m.box(x,y,base,x+l,y+w,base+.056,cloth,M.cloth);
      tube(m,[[x+l-.019,y,z+h*.5,h*.507/K],[x+l-.019,y+w,z+h*.5,h*.507/K]],cloth,M.cloth,12,0,true);
      for(const s of [.085,.151,.781,.832]){
        const a=y+s*w;
        tube(m,[[x+l-.019,a,z+h*.5,h*.539/K],[x+l-.019,a+.017,z+h*.5,h*.539/K]],'#be925b',M.metal,11);
      }
      for(let j=0;j<3;j++){
        const v=z+.091+j*(h-.182)*.5;
        m.quad([x+.044,y+.013,v],[x+l-.052,y+.013,v],[x+l-.052,y+.013,v+.009],[x+.044,y+.013,v+.009],
          j%2?'#dbc196':'#967150',M.flat);
      }
    };
    ledger(-2.574,.879,3.456,.379,.625,.282,ink);
    ledger(-2.529,.94,3.738,.334,.521,.228,cover);
    // 红陶镇纸压住西北角，桌面上没有悬空的线条。
    const weight=page(.303,.929);
    turn(m,add(weight,0,0,-.016),[[.083,0],[.097,.051],[.093,.13],[.069,.184],[.035,.196]],'#964132',M.flat,15);
    turn(m,weight,[[.098,.062],[.099,.081]],'#bd8445',M.metal,15,false);
    // 桌边磨亮的黄铜量规。两根杆的张角取决于测点间距，支足都落在纸上。
    const joint=add(page(.882,.08),0,0,.086);
    for(const p of [page(.597,.039),page(.538,.154)]){
      const tip=mid(p,joint,.243);
      tube(m,[[...p,.004],[...tip,.012],[...joint,.018]],'#9a6039',M.metal,6,0,true);
      tube(m,[[...p,.005],[...tip,.013]],'#e0af64',M.metal,6);
    }
    turn(m,joint,[[.027,-.042],[.037,0],[.03,.035]],'#c5884b',M.metal,10);
  }
  // 从踏雪面直接弯到最下排的雪块。不让两张颜色和法线不同的皮在墙脚相遇。
  // 门口和柴架留空。风口一段贴地平缓，背风侧起高，雪脊沿风横向起伏。
  function settleSill(rows,floor){
    const n=rows[0].length-1;
    for(let i=1;i<n;i++){
      const weight=clamp((min(i,n-i)-3.29)*.224);
      if(weight<=0)continue;
      const crest=rows[3][i].p,a=Math.atan2(crest[0],crest[1]);
      const wind=.613-.253*sin(a)+.084*cos(5*a);
      const rad=4.167+wind*(.751+.156*sin(9*a)+.118*cos(13*a));
      const foot=[rad*sin(a),rad*cos(a)];
      foot.push(min(crest[2]-.637,floor(...foot)-.149));
      for(let k=0;k<3;k++){
        const q=rows[k][i],u=[0,.386,.782][k],s=.523*u+.477*sin(Math.PI*.5*u);
        const p=mid(foot,crest,s);
        p[2]=lerp(foot[2],crest[2],.146*u+.854*u*u)+
          sin(Math.PI*u)*(.081*sin(14*a+2*u)+.054*cos(17*a-3*u));
        q.p=mid(q.p,p,weight);
        const shade=.969+.024*cos(9*a-3*u)+.016*sin(7*a+6*u);
        q.c=mix(q.c,tone(mix('#c8daea','#e8f3f4',u),shade),weight*(1-u));
      }
    }
  }
  function shelterEntry(m,sg){
    // 拱脚下是连续压实的底雪，面层让缝错开。入门处磨圆方角，外护木在拱脚下接实。
    const X=(d,y,z)=>[sg*d,y,z];
    m.box(sg>0?1.381:-1.927,2.676,-.084,sg>0?1.927:-1.381,4.297,8.109,'#c1d1db',M.snow);
    for(let j=0;j<4;j++){
      const z=.007+j*2.013;
      const seam=3.512+.284*(j%2?-1:1);
      for(const [lo,hi] of [[2.64,seam],[seam,4.32]]){
        const a=lo+.005,b=hi-.005,base=j===0?'#c2d1d9':j===1?'#ccdae0':'#d9e5e9';
        const corner=(d,y,h)=>X(d,y,z+h);
        for(const [d,dir] of [[1.35,1],[1.955,-1]]){
          const l=corner(d,a+.044,.103),r=corner(d,b-.044,.103);
          const s=corner(d,b-.044,1.935),t=corner(d,a+.044,1.935);
          const u=d+dir*.049;
          const L=corner(u,a,.005),R=corner(u,b,.005),S=corner(u,b,2.008),T=corner(u,a,2.008);
          m.quad(l,r,s,t,base,dir===1?M.plaster:M.snow);
          m.quad(L,l,r,R,tone(base,.934),M.snow);
          m.quad(T,t,s,S,tone(base,1.034),M.snow);
          m.quad(l,L,T,t,tone(base,.952),M.snow);m.quad(r,R,S,s,base,M.snow);
        }
        const y=lo===2.64?a:b;
        m.quad(corner(1.399,y,.005),corner(1.906,y,.005),
          corner(1.906,y,2.008),corner(1.399,y,2.008),base,M.snow);
      }
    }
    beam(m,X(1.485,2.647,.082),X(1.485,2.647,8.092),.111,'#72513e',M.plank,.117,8);
    for(const z of [.334,1.437,7.594]){
      beam(m,X(1.485,2.647,z),X(1.485,2.647,z+.146),.127,'#493b33',M.metal,.126,8);
    }
    for(const h of [.272,1.207]){
      const s=X(1.342,2.666,h),t=X(1.342,4.224,h);
      beam(m,s,t,.061,'#674537',M.plank,.057,6);
    }
    m.quad(X(1.347,2.67,.279),X(1.347,4.222,.279),X(1.347,4.222,1.21),X(1.347,2.67,1.21),'#865b42',M.plank);
    for(const u of [1.754,1.919]){
      const yz=(y,z)=>X(u,y,z),h=12.353-u*1.37;
      m.quad(yz(2.718,8.057),yz(4.308,8.057),yz(4.308,h),yz(2.718,h),'#7d5138',M.plank);
    }
    for(const y of [2.718,4.308]){
      const pt=(x,z)=>X(x,y,z);
      m.quad(pt(1.754,8.052),pt(1.919,8.052),pt(1.919,9.729),pt(1.754,9.951),'#835639',M.plank);
    }
  }
  // 暖炉小屋外的雪块并不靠一道厚灰缝支撑。切块向上错落收紧，细雪嵌进块间，
  // 在背风腰线和墙脚逐渐掩掉刀口。入口朝 +v，背风侧跟脚下的积雪一致。
  function packedShell(m,rings,floor){
    const open=72,n=88,q=.52,span=TAU-2*q,rows=[];
    for(let row=0;row<=44;row++){
      const j=min(10,Math.floor(row/4)),t=[0,.103,.536,.922,1][row-4*j];
      const [R,Z]=rings[j],[r,z]=rings[j+1],h=lerp(Z,z,t),radius=lerp(R,r,t);
      const line=[];
      for(let i=0;i<=(row<24?open:n);i++){
        const a=i<=open?q+i*span/open:TAU-q+(i-open)*(2*q)/(n-open);
        const rim=clamp(min(abs(a-q),abs(a-TAU+q))*3.84);
        const pressure=clamp(.445-.364*sin(a)+.17*sin(4*a-.267*h)+.196*cos(3*a+h*.642));
        const cover=lerp(pressure,.97,clamp((h-10.38)*.21));
        const flow=sin(h*1.932-.64*sin(a*3)+.669*cos(a*2-.723*h));
        const shift=.039*sin(3*a+.503*h)+.012*cos(8*a-.56*h);
        const seam=(i+(j%2)*2+4)%4,center=seam>0&&t>0&&t<1;
        // 弧面不是四周同样清楚的砖缝。背风处有些填平，迎风面只露出一截被风磨过的切边。
        const sharp=clamp(1.079-1.285*cover+.186*sin(2*a-.692*h)+.129*sin(8*a-h*.684));
        const edgeWarp=seam===1?-.028:seam===3?.028:0;
        const theta=a+rim*(shift+edgeWarp*(.86+.14*sharp)*(center?1:0));
        const furl=clamp((h+.11)/1.43)*clamp((15.47-h)/3.49);
        const rise=furl*rim*(.237*sin(2*a+.784*h)+.117*cos(a*7-h*.761)+.082*cos(a*11+h));
        const warped=lerp(rise,.253*rise,clamp((h-12)*.339));
        const index=Math.floor((i+(j%2)*2)/4);
        const cut=center?(.629+.36*H(j,index))*(.118+.82*sharp)*clamp(h*.572)*clamp((14.85-h)*.433):0;
        const round=sin(t*3.14159)*sin(seam*TAU/8);
        const melt=clamp(.24+.54*cover+.251*flow);
        const toe=clamp((min(abs(a-q),abs(a-TAU+q))-.29)*2.131)*(1-clamp(h/2.495));
        const bank=(.079+.036*flow)*pressure*(1-clamp(h*.127))+.013*cover+
          toe**2*(.092+.117*pressure+.026*sin(8*a));
        const grain=sin(15*a+h*2.77)+.56*cos(21*a-1.124*h);
        const rad=radius+rim*(bank+.012*grain*furl+.013*flow)+(.043+.024*round)*cut;
        const p=[rad*sin(theta),rad*cos(theta),h+warped];
        const dry=mix('#d4e6ec','#fcf9ed',.423+.272*cos(theta+.44)+.134*flow);
        const frost=mix('#d1e3e9','#f6faf4',.354+.291*sin(a)+.155*flow);
        const polish=clamp(1-(h-11.58)*.271)*clamp((h-.74)/1.21);
        const edgeTone=.983-.201*sharp*polish*(center?.142:1);
        const c=tone(mix(dry,frost,melt),edgeTone+.074*cut+.02*grain+.013*round+.011*toe);
        line.push({p,c});
      }
      if(row>=24)line[n]=line[0];
      rows.push(line);
    }
    settleSill(rows,floor);
    const tangent=(a,b)=>[b.p[0]-a.p[0],b.p[1]-a.p[1],(b.p[2]-a.p[2])/K];
    const sw=m.sway;m.sway=-.0001;
    for(let j=0;j<rows.length;j++){
      const here=rows[j],last=here.length-1;
      for(let i=0;i<=(last===n?n-1:last);i++){
        const left=here[i-1]||here[last===n?n-1:0],right=here[min(i+1,last)];
        const prev=rows[j-1]?.[i]||here[i],next=rows[j+1]?.[i]||here[i];
        const normal=norm(...cross(tangent(prev,next),tangent(left,right)));
        // 在窄灰缝两侧保留轻微冰压反光。共点过渡，避免上下层轮廓露出锯齿或黑缝。
        const ridge=clamp((j-38)/6);
        here[i].n=norm(normal[0]*(1-ridge*.5),normal[1]*(1-ridge*.5),normal[2]+.044*ridge);
      }
    }
    for(let j=0;j<44;j++){
      const row=rows[j],next=rows[j+1];
      for(let i=0;i<row.length-1;i++){
        tri(m,row[i],next[i],next[i+1],M.snow);tri(m,row[i],next[i+1],row[i+1],M.snow);
      }
      if(j<24){
        const jamb=(a,k)=>{
          const l=Math.floor(k/4),f=[0,.103,.536,.922][k%4],r=lerp(rings[l][0],rings[l+1][0],f)-.337;
          return [r*sin(a),r*cos(a),lerp(rings[l][1],rings[l+1][1],f)];
        };
        m.quad(jamb(q,j),jamb(q,j+1),next[0].p,row[0].p,'#deebed',M.snow);
        m.quad(jamb(-q,j),row[open].p,next[open].p,jamb(-q,j+1),'#d7e5e8',M.snow);
      }
    }
    const head=i=>[2.951*sin(-q+(i-open)*2*q/(n-open)),2.951*cos(-q+(i-open)*2*q/(n-open)),11.141];
    for(let i=open;i<n;i++)m.quad(head(i),rows[24][i].p,rows[24][i+1].p,head(i+1),'#d8e7ea',M.snow);
    const top={p:[-.056,0,15.529],n:[0,0,1],c:rgb('#f5f9f5')};
    for(let i=0;i<n;i++)tri(m,rows[44][i],top,rows[44][i+1],M.snow);
    m.sway=sw;
  }
  function arcticLodge(m,o,pk,floor){
    const brick='#d5e5e9',pine='#754635',red='#924838',sky='#a2b7c7';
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
        // 冰屋内壁是压实的砌雪，不能套用露天地表的逐点闪光，否则会在直墙上拉成斜白线。
        // 外壳照旧受雪光。内壁改用细灰泥和略凹的灰缝，沿穹顶一块块接起来。
        const packed=mix('#bdccd4','#e2e6df',.359+.549*H(j,73+i));
        const A0=at(a,0,-.337),B0=at(b,0,-.337),C0=at(b,1,-.337),D0=at(a,1,-.337);
        m.quad(A0,B0,C0,D0,'#a6b6be',M.plaster);
        const inner=(t,u)=>{
          const p=mid(mid(A0,B0,t),mid(D0,C0,t),u);
          return [p[0]*.995,p[1]*.995,p[2]-.008];
        };
        if(b-a>.011)m.quad(inner(.005,.017),inner(.995,.017),inner(.995,.983),inner(.005,.983),packed,M.plaster);
        if(j<2){
          // 旧内衬只在灰面内挪了 .015，弧面加细后反而藏在灰面之后。护木内移，仍与原压条相接。
          const plank=j?'#8b6649':'#684938';
          m.quad(at(a,0,-.386),at(b,0,-.386),at(b,1,-.386),at(a,1,-.386),tone(plank,.946+.09*H(j,i)),M.plank);
          beam(m,at(a,1,-.391),at(b,1,-.391),.047,j?'#704933':'#583a2b',M.plank,.047,6);
        }
      }
    }
    // 门洞的上缘在顶圈之下。补足雪壳截面与木门楣之间的月牙，不封住拱下走道。
    packedShell(m,rings,floor);
    for(let i=0;i<16;i++){
      const seal=(k,r,high)=>{
        const a=(k/8-1)*.52,x=r*sin(a);
        return [x,r*cos(a),high?11.191:8.11+2.412*Math.sqrt(max(0,1-(x/1.448)**2))];
      };
      for(const r of [3.012,3.314]){
        m.quad(seal(i,r,false),seal(i,r,true),seal(i+1,r,true),seal(i+1,r,false),r<3.1?sky:brick,M.snow);
      }
    }
    m.cyl(0,0,-.17,.15,3.61,3.61,'#b17650',M.plank,32);
    // 隧道的棱木伸到主屋内。木槛齐地，冰挂全部留在门洞两边。
    for(const sg of [-1,1]){
      const x=sg*1.64;
      shelterEntry(m,sg);
      for(const y of [3.12,4.33]){
        beam(m,[x,y,.01],[x,y,8.51],.213,pine,M.plank,.169,9);
        for(const z of [.43,6.94,7.68])m.cyl(x,y,z,z+.15,.229,.228,z>7?'#544239':'#714333',z>7?M.metal:M.plank,9);
      }
      const slope=(t,y)=>[sg*t*2.27,y,12.39-3.12*t];
      const A=slope(0,2.81),B=slope(0,4.74),C=slope(1,4.74),D=slope(1,2.81);
      m.quad(A,B,C,D,'#d4e0de',M.snow);
      snowCap(m,(u,v)=>slope(u,2.81+1.93*v),(u,v)=>.136+.244*u+.226*v+.106*sin(u*15+v*3),21,14);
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
    arch(m,[0,2.649,8.02],1.364,2.29,.156,.085,'#724733',M.plank,13);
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
    snowPorch(m);
    m.box(-1.49,2.31,-.12,1.49,4.34,.15,'#b17650',M.plank);
    // 弧形墙边码柴，靠近屋身的几段从背后截短，避免柴端穿进屋内。
    for(let j=0;j<3;j++)for(let i=0;i<5-j;i++){
      const x=-4.27+i*.435+j*.2175,z=.481+j*.909;
      const y0=max(2.613,Math.sqrt(max(0,3.91**2-(abs(x)-.219)**2))+.039);
      const y=3.929+.133*(H(j+14,i)-.5);
      billet(m,[x,y0,z],[x,y,z],.218,pine,68+i+8*j);
    }
    // 积雪跨过顶层的两道槽，向锯口错落回收，底缘藏进圆木的侧上方。
    const frost=(i,j)=>{
      const u=i/26,v=j/9;
      const x=-4.017+1.227*u+.023*cos(9*v+13*u);
      const y=lerp(2.744+.279*u+.038*sin(11*u),3.894+.069*cos(12*u)+.036*sin(21*u),v);
      const d=abs(x+3.4-.435*Math.round((x+3.4)/.435));
      const shoulder=2.299+K*Math.sqrt(max(0,.218**2-d*d));
      const taper=clamp(min(u*8,(1-u)*9,v*7,(1-v)*4.88));
      const crest=shoulder+.041,dust=2.561+.324*taper+.089*sin(11*u+v)+.047*sin(8*v+4*u);
      const z=max(crest,dust)+max(0,.128-abs(crest-dust))**2/.512;
      return [x,y,z];
    };
    const all=Array.from({length:27},(_,i)=>Array.from({length:10},(_,j)=>frost(i,j)));
    // 一层薄雪沿树皮的弧度吹过木垛，先按实际高度求切面，别让拼片在正午反出尖三角。
    const tops=all.map((column,i)=>column.map((p,j)=>{
      const tangent=(a,b)=>[b[0]-a[0],b[1]-a[1],(b[2]-a[2])/K];
      const u=tangent(all[max(0,i-1)][j],all[min(26,i+1)][j]);
      const v=tangent(column[max(0,j-1)],column[min(9,j+1)]);
      return {p,n:norm(...cross(u,v)),c:tone('#dae5e9',.939+.064*clamp((p[2]-2.56)*2.48))};
    }));
    const drape=(a,b)=>{
      const fold=p=>add(p,(p[0]+3.4)*-.037,.039*(3.29-p[1]),-.327);
      m.quad(a,b,fold(b),fold(a),'#bfced4',M.snow);
    };
    for(let i=0;i<26;i++)for(let j=0;j<9;j++){
      const a=all[i][j],b=all[i+1][j],c=all[i+1][j+1],d=all[i][j+1];
      const old=m.sway;m.sway=-.0001;
      tri(m,tops[i][j],tops[i+1][j],tops[i+1][j+1],M.snow);
      tri(m,tops[i][j],tops[i+1][j+1],tops[i][j+1],M.snow);
      m.sway=old;
      if(j===0)drape(a,b);
      if(j===8)drape(c,d);
      if(i===0)drape(d,a);
      if(i===25)drape(b,c);
    }
    // 铸铁暖炉旁收拢茶桶，真烟道贯穿穹壳与变径雨帽。
    const oven=[-2.42,-.29,.167];
    turn(m,oven,[[.51,0],[.61,.34],[.53,.47],[.52,3.12],[.58,3.26],[.58,3.46],[.21,3.58]],iron,M.metal);
    for(const h of [.618,2.918,3.109])turn(m,add(oven,0,0,h),[[.543,0],[.548,.09]],'#70594a',M.metal,14,false);
    const hot=add(oven,.511,0,1.814);
    m.box(hot[0]-.188,hot[1]-.328,hot[2]-.823,hot[0]+.011,hot[1]+.328,hot[2]+.871,bronze,M.metal);
    // 炭床在炉门后，低处红热，上部烟灰积成暗色。夹缝里可见风门透进的火光。
    const g=(y,z,d=.017)=>add(hot,d,y,z);
    const coal=[[-.724,'#6f392e'],[-.491,'#c35f33'],[-.268,'#a24c2c'],[.199,'#633329'],[.687,'#392c30']];
    const n=[1,0,0];
    for(let k=1;k<coal.length;k++){
      const [a,lo]=coal[k-1],[b,hi]=coal[k];
      m.triN(g(-.268,a),g(.268,a),g(.268,b),n,n,n,lo,lo,hi,M.glow);
      m.triN(g(-.268,a),g(.268,b),g(-.268,b),n,n,n,lo,hi,hi,M.glow);
    }
    for(let i=0;i<9;i++){
      const a=-.267+i*.059,b=-.677+H(i,3)*.06,c=-.506+.234*H(18,i);
      m.quad(g(a,b,.028),g(a+.056,b,.026),g(a+.064,c,.026),g(a+.011,c+.063,.028),
        i%3?'#572e25':'#74412d',M.bark);
      m.tri(g(a+.006,c-.078,.032),g(a+.06,c-.148,.034),g(a+.042,c-.052,.031),i%2?'#e2823c':'#d35f32',M.glow);
    }
    for(const h of [-.752,.735]){
      beam(m,g(-.305,h,.074),g(.305,h,.074),.022,bronze,M.metal,.026,7);
      for(const sg of [-1,1])beam(m,g(sg*.299,h,.008),g(sg*.299,h,.096),.024,brass,M.metal,.018,6);
    }
    for(let i=0;i<5;i++)beam(m,add(hot,.071,(i-2)*.104,-.776),add(hot,.078,(i-2)*.104,.712),.018,iron,M.metal,.022,6);
    beam(m,add(hot,.137,.348,.443),add(hot,.143,.352,-.347),.041,brass,M.metal);
    for(const h of [.442,-.347])beam(m,add(hot,.137,.348,h),add(hot,0,.234,h),.039,brass,M.metal);
    for(const z of [4.278,7.543,9.526])turn(m,add(oven,0,0,z),[[.217,0],[.239,.036],[.239,.111],[.217,.17]],bronze,M.metal,10);
    // 细烟道的支撑杆只锚入内壁。上圈已内收，固定长度会露在外面。
    for(const h of [4.328,9.586]){
      const x=h<5?-3.541:-3.292;
      beam(m,add(oven,0,0,h),[x,-.349,h+.167],.047,bronze,M.metal);
    }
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
    teaWing(m);
    hungLamp(m,'snow',14.94,bronze,'#ffd38b');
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
  const windPointer=t=>Math.PI*(.856-.712*max(0,min(1,t)));
  // 以当前地点气候结算后的风力驱动读数，褐色游标保留上次按 E 时的数据。
  // 模型仍属于原记录仪，遥望、开门、重绘均不会改变玩家的上次观测。
  function weatherHand(m,at,z,pk,t,wind,last){
    const {ox,oy,oz,pick}=m;
    m.at(ox+at.u,oy+at.v,oz+z).pk(pk.station);
    const h=7.394;
    const atDial=(a,r,s,y)=>[r*cos(a)-s*sin(a),y,h+K*(r*sin(a)+s*cos(a))];
    if(Number.isFinite(last)){
      const a=windPointer(last);
      m.tri(atDial(a,.557,-.045,-2.526),atDial(a,.557,.045,-2.526),atDial(a,.475,0,-2.525),'#754633',M.flat);
    }
    const a=windPointer(wind);
    m.quad(atDial(a,.523,0,-2.497),atDial(a,0,.033,-2.497),atDial(a,-.141,0,-2.497),atDial(a,0,-.033,-2.497),
       '#ac4132',M.metal);
    m.disc(0,-2.471,h,.049,'v','#c9954e',M.metal,10);
    // 风杯绕舷边的长铜管转动，杯口朝同一切向。
    m.pk(pk.lmk);
    const ax=[-3.461,2.552,18.442],r=.773;
    for(let i=0;i<3;i++){
      const a=t*wind*5.231+i*TAU/3,p=xyz(ax,a,r);
      beam(m,ax,p,.023,bronze,M.metal,.02,5);
      const rim=j=>xyz(p,a,.213*cos(j*TAU/8),.213*K*sin(j*TAU/8));
      const b=xyz(p,a,0,0,.259);
      for(let j=0;j<8;j++)m.tri(rim(j),rim(j+1),b,i===1?'#a7523f':'#b38653',M.metal);
    }
    m.at(ox,oy,oz).pk(pick);
  }
  // 船上的测绘柜后来加了外沿、封签和铜制提手。抽屉收在止挡的后面，环是立体的。
  function chartDrawers(m){
    const dark='#574139',cedar='#96563d',oak='#97603b',sea='#395463';
    const X=-2.623,Y=-1.391;
    for(const x of [-3.193,-2.11]){
      const edge=x+.069;
      m.box(x-.068,-2.641,.124,x+.068,-1.379,6.648,dark,M.plank);
      // 柜板顺着侧面压了窄棱，常靠近图桌的一侧有加固的铜护角。
      for(const y of [-2.607,-1.427]){
        m.box(x-.082,y-.037,.194,edge+.017,y+.037,6.659,'#794d37',M.plank);
        for(const z of [.448,3.574,6.263]){
          m.box(edge+.015,y-.061,z-.124,edge+.029,y+.061,z+.064,bronze,M.metal);
          m.disc(edge+.031,y,z-.021,.021,'u',brass,M.metal,9);
        }
      }
    }
    for(let j=0;j<4;j++){
      const z=.483+j*1.529,rim=j%2?sea:cedar,wood=j%2?'#566a6c':'#af7152';
      const tilt=(H(j,38)-.5)*.111,yo=Y+.018*H(j,48);
      m.box(-3.241,-2.714,z,-2.077,-1.319,z+.136,oak,M.plank);
      m.box(-3.088,-2.516,z+.14,-2.199,yo,z+1.317,rim,M.plank);
      m.box(-2.932,yo,z+.279,-2.331,yo+.022,z+1.178,mix(wood,dark,.196),M.plank);
      for(const h of [z+.294,z+1.147])m.box(-2.959,yo+.014,h-.031,-2.302,yo+.037,h+.022,wood,M.plank);
      for(const u of [-2.951,-2.312]){
        m.box(u-.017,yo+.015,z+.287,u+.019,yo+.037,z+1.166,wood,M.plank);
        for(const h of [z+.339,z+1.09])m.disc(u,yo+.041,h,.014,'v','#bc895b',M.metal,10);
      }
      const Z=z+.938;
      const p=[X,yo+.033,Z];
      m.disc(...p,.071,'v','#643f33',M.metal,17);
      tube(m,[[...p,.056],[X,yo+.087,Z,.041],[X,yo+.122,Z,.053]],'#a27042',M.metal,12,0,true);
      const loop=[];
      for(let i=0;i<=22;i++){
        const t=TAU*i/22;
        loop.push([X+.113*sin(t),yo+.116+.029*(1-cos(t))+.031*sin(t+tilt),Z-.236+.211*cos(t),
          .012+.007*(1-cos(t)),i%8===0?'#bf884a':'#976139']);
      }
      tube(m,loop,bronze,M.metal,7);
      // 石墨封签和逐年加盖的朱印，避开提环的扫掠。
      const x=-2.911,y=yo+.027,z0=z+.589;
      m.quad([x,y,z0],[x+.123,y,z0+.024],[x+.123,y,z0+.288],[x,y,z0+.281],'#ceb58a',M.flat);
      for(let i=0;i<=j;i++)m.disc(x+.029+.021*i,y+.003,z0+.212,.007,'v',dark,M.flat,5);
      m.disc(x+.058,y+.007,z0+.093,.022,'v','#8a3a30',M.flat,7);
    }
    m.box(-3.241,-2.714,6.573,-2.077,-1.319,6.718,oak,M.plank);
    // 卷筒按圆径靠在台面和彼此上，留出棉线系紧的余量。
    jar(m,[-2.722,-2.341,6.718],.213,.818,sea,oak,1,1);
    for(let i=0;i<3;i++){
      const x=[-2.855,-2.588,-2.721][i],z=i===2?7.557:7.019,y=-1.269-.019*i;
      tube(m,[[x,-2.014,z,.117],[x,y-.047,z,.119],[x,y,z,.126]],'#ccac79',M.cloth,14);
      for(const v of [-1.91,-1.49])tube(m,[[x,v,z,.128],[x,v+.046,z,.127]],i%2?sea:cedar,M.cloth,13);
      m.disc(x,y+.001,z,.125,'v','#775338',M.flat,16);
      hoop(m,[x,y+.004,z],.086,.012,'#d9b784',M.flat,'y',17);
      hoop(m,[x,y+.005,z],.047,.009,'#ebcf9a',M.flat,'y',12);
    }
  }
  // 屋前雪窝和顺墙雪脊。有风的一侧留出扫空露石的间隙，另一侧沿墙脚聚厚。
  // 常年风向决定主体，入口被铲开，由门槛向坡角逐渐恢复。模型不随瞬时阵风跳变。
  function hutDrifts(m,s,X,Y,floor,swatch){
    const site=PP.DEST.landmark('antarctic');
    const grade=t=>clamp(t)**2*(3-2*clamp(t));
    const layer={swatch};
    for(const facing of [false,true]){
      const sd=facing?41+s:98+s,n=facing?34:52;
      const at=(t,r)=>{
        const phase=t*(facing?1:1.729);
        const squall=.65+.27*sin(phase*5.87+sd)+.166*sin(phase*13.4+s*2)+.053*cos(phase*26.13+sd);
        const lee=s<0?.828:1.113;
        const pile=clamp(.557*squall+(facing?.437*t:.329))*(.996+.062*cos(sd+phase*20));
        const sweep=facing?grade((t-.014)*3.97):grade((t+.021)*5.13);
        const fade=grade((1-t)*(facing?5.76:8.19));
        const edge=sweep*fade;
        const hole=clamp(1.247*squall);
        const width=(facing?.581:.675)*lee*(.747+.531*pile)*(.636+.361*edge);
        const wave=.051*cos(t*18.3+sd+1.93*r)+.036*sin(t*33.9+2.775*r);
        const reach=(facing?.047:.087)+r*width*(1+wave);
        const along=r*(.078*sin(phase*8.531+sd)+.063*s);
        const x=facing?s*(1.447+2.803*t+along):s*(X+reach);
        const y=facing?Y+reach:lerp(-Y-.31,Y+.656,t)+along;
        const base=floor(x,y);
        const lip=.311+.133*cos(8.371*phase+sd)+.094*sin(phase*16.671);
        const ridge=1/(1+((r-lip)*3.93)**2);
        const hollow=clamp((r+.026)*3.61)*(.871+.153*hole);
        const span=clamp((1-r)*2.13);
        const apron=span*span*(3-2*span);
        const alongWind=s>0?.543+.457*hollow:.189+.811*hollow;
        const shoulder=(.326+.674*ridge)*alongWind*apron;
        const curl=.037*cos(8.931*r+5*phase+sd)+.017*sin(21.17*r+3.417*phase);
        const height=lee*(facing?.993:1.175)*pile*edge*shoulder*(1+curl);
        const z=base+height-(t<=.001||t>=.999||r>=1?.009:r===0?.073:0);
        const cover=grade((z-base)/.318);
        const c=mix('#c0d2e1','#edf3f8',clamp(.127+.57*span*hole+.332*ridge));
        const soil=swatch?turf(layer,x+site.u,y+site.v):'#c1ced2';
        return {p:[x,y,z],cover,c:mix(soil,c,cover*.936)};
      };
      const rows=[];
      for(let i=0;i<=n;i++){
        const t=i/n,line=[];
        for(const r of [0,.073,.127,.219,.286,.357,.444,.589,.741,.862,.964,1]){
          const pt=at(t,r);
          line.push(pt);
        }
        rows.push(line);
      }
      for(let i=0;i<=n;i++)for(let j=0;j<rows[i].length;j++){
        const dx=(a,b)=>[b.p[0]-a.p[0],b.p[1]-a.p[1],(b.p[2]-a.p[2])/K];
        const A=rows[i][j],d=rows[i].length-1;
        const across=dx(rows[i][max(0,j-1)],rows[i][min(d,j+1)]);
        const along=dx(rows[max(0,i-1)][j],rows[min(n,i+1)][j]);
        const N=norm(...cross(across,along));
        // 支持点还在同一块缓坡上，外沿向真实雪地的法线和色温过渡。
        const sign=N[2]<0?-1:1;
        A.n=norm(sign*N[0]*A.cover,sign*N[1]*A.cover,lerp(1,abs(N[2]),A.cover));
        if(i&&j){
          const B=rows[i-1][j-1],C=rows[i][j-1],D=rows[i-1][j];
          tri(m,A,B,C,M.snow);tri(m,A,D,B,M.snow);
        }
      }
    }
  }
  function weatherStation(m,o,pk,floor){
    const bone='#d8c1a4',brine='#435d61',keel='#774333',cedar='#aa5b42',worn='#a97248',
      pitch='#58413a',iron='#554f4e',amber='#c89254',frost='#d8e5eb',glaze='#88adb1',slate='#667c83';
    const X=3.697,Y=2.91,eave=9.792;
    const board=(x,y,z,X,Y,Z,c,t=M.plank)=>m.box(x,y,z,X,Y,Z,c,t);
    const pane=(x,y,z,w,h,shade,t=M.plaster)=>m.quad([x,y,z],[x+w,y,z],[x+w,y,z+h],[x,y,z+h],shade,t);
    const beamLine=(p,q,r,c=keel,mt=M.plank)=>beam(m,p,q,r,c,mt,r,7);
    // 沿海漂来的旧船，舷板翻过去成了抗风屋顶。长边比屋脊低，船艏伸到门外。
    const hull=(s,t,v,lift=0)=>{
      const x=4.269*t,y=7.563*v-3.606;
      const h=eave+6.475*(1-t*t*.659-t*.341)+(.406+.989*(1-t))*Math.pow(v*2-1,4);
      return [s*x,y+.87*(1-t)*Math.pow(v,4),h+lift];
    };
    paving(m,X,Y,'#966545');
    for(const s of [-1,1]){
      // 船腹告别平板。先做连续底板，再让细窄的压缝条、白霜与雪沿着木板变化。
      const at=(t,v)=>hull(s,t,v);
      panel(m,at,14,12,(i,j)=>tone(i%3?brine:'#627375',.94+.057*H(i,j)),M.plank);
      panel(m,(u,v)=>hull(s,u,v,-.267),14,12,(i,j)=>tone(i%3?pitch:keel,.928+.074*H(i,j)),M.plank);
      for(const v of [0,1]){
        const rib=[];
        for(let j=0;j<=14;j++){
          const t=j/14,p=hull(s,t,v),q=add(p,0,0,-.279);
          if(j>0)m.quad(p,hull(s,(j-1)/14,v),hull(s,(j-1)/14,v,-.279),q,cedar,M.plank);
          rib.push([...hull(s,t,v,-.316),.097]);
        }
        tube(m,rib,keel,M.plank,7);
      }
      for(let j=0;j<12;j++){
        const a=j/12,b=(j+1)/12;
        m.quad(hull(s,1,a),hull(s,1,b),hull(s,1,b,-.279),hull(s,1,a,-.279),keel,M.plank);
        beamLine(hull(s,1,a,-.251),hull(s,1,b,-.251),.088,worn);
        if(j%3===0){
          const q=hull(s,1,a,-.22);
          // 檐托在外墙上止住。端头留在卯座中，不在屋里露出两条脱开的黑边。
          const y=q[1]+.125;
          if(abs(y)>Y+.045)continue;
          const x=s*(X+.077);
          board(min(s*X,x),y-.142,8.154,max(s*X,x),y+.142,8.637,pitch);
          arc(m,q,add(q,-s*.087,.131,-.539),[x,y,8.316],.078,.094,keel,M.plank,6,5);
        }
      }
      for(let i=1;i<14;i+=2)for(let j=0;j<12;j++){
        beamLine(hull(s,i/14,j/12),hull(s,i/14,(j+1)/12),.041,worn);
      }
      snowCap(m,at,(u,v)=>.513-.51*u+.126*sin(14*v+6*u+s)+.131*cos(v*26-u*7)+.137*(1-u),33,26);
      for(let i=0;i<29;i++){
        const v=(i+H(i,6))*.0336,p=hull(s,1,v,-.075);
        if(.1+.132*sin(v*14+6+s)+.124*cos(v*26-7)<.111)continue;
        const q=add(p,s*.029,0,-.429-.89*H(i,783));
        tube(m,[[...p,.053],[...mid(p,q,.225),.076],[...q,.006]],'#b9d5df',M.pice,6);
      }
      // 屋内可见肋架，屋脊荷载经弯肘落到木柱和宽底石座，门口不落立柱。
      for(const v of [.091,.294,.497,.708,.865]){
        const ribs=[];
        for(let j=0;j<=14;j++)ribs.push([...hull(s,j/14,v,-.412),.098]);
        tube(m,ribs,worn,M.plank,6);
      }
      // 檐下风雪板，侧面留一对舷窗，木窗格有可分辨的厚度。
      const side=s*X;
      const flank=(y,z,w,h,t,c)=>{
        const pp=(a,b)=>[side,a,b];
        m.quad(pp(y,z),pp(y+w,z),pp(y+w,z+h),pp(y,z+h),c,t);
      };
      flank(-Y,-.167,Y*2,3.752,M.stone,'#928376');
      flank(-Y,3.585,Y*2,1.186,M.plank,cedar);
      flank(-Y,7.937,Y*2,4.49,M.plank,cedar);
      for(const [v,w] of [[-Y,1.951],[-.959,2.012],[1.053,Y-1.053]]){
        flank(v,4.771,w,3.166,w>2?M.glass:M.plank,w>2?glaze:cedar);
      }
      for(const y of [-2.889,-1.096,1.175,2.89]){
        board(side-.131,y-.125,.017,side+.131,y+.125,11.157,pitch);
        for(const h of [.636,3.396,8.377]){
          beamLine([side+s*.139,y,h],[side+s*.139,y,h+.328],.102,iron,M.metal);
        }
      }
      for(const z of [3.577,4.745,7.968,9.48])
        board(side-.158,-Y,z-.121,side+.13,Y,z+.117,z>5?keel:worn);
      for(const y of [-.478,0,.522])beamLine([side-.018,y,4.713],[side-.018,y,8.069],.048,keel);
      for(const h of [5.803,6.971])beamLine([side,-1.044,h],[side,1.13,h],.028,bronze,M.metal);
      for(let j=0;j<6;j++){
        const y=-2.48+j*.957,z=floor(side+s*.271,y);
        board(side-.246,y-.451,z-.21,side+.247,y+.451,.919+.16*H(j,6),j%2?'#8b827c':'#786a62',M.stone);
      }
      hutDrifts(m,s,X,Y,floor,o.swatch);
      // 立面与侧墙分开收口。窗外的护板斜向上掀开，撑杆接在梁上。
      const box=(a,y,z,b,d,h,c,t)=>board(s>0?a:-b,y,z,s>0?b:-a,d,h,c,t);
      box(1.393,Y-.127,-.193,X,Y+.081,3.519,'#8b7967',M.stone);
      box(1.393,Y-.131,3.519,X,Y+.081,4.688,cedar);
      box(1.393,Y-.125,8.116,X,Y+.064,10.138,cedar);
      const f=(x,z,y=Y+.083)=>[s*x,y,z];
      m.quad(f(1.444,4.674),f(3.646,4.674),f(3.646,8.157),f(1.444,8.157),glaze,M.glass);
      for(const x of [1.484,3.616,2.094,2.579,3.069]){
        beamLine(f(x,4.617),f(x,8.21),x<1.9||x>3.3?.105:.039,keel);
      }
      for(const z of [5.843,7.133])beamLine(f(1.42,z),f(3.629,z),.037,keel);
      for(const z of [3.516,8.242,4.653]){
        box(1.407,Y-.047,z-.138,X,Y+.241,z+.134,pitch);
        if(z>3.8)box(1.551,Y+.096,z+.12,3.601,Y+.276,z+.226,frost,M.snow);
      }
      for(let i=0;i<5;i++){
        const a=1.674+.362*i,b=a+.351;
        m.quad(f(a,8.773),f(b,8.773),f(b,8.287,3.63),f(a,8.287,3.63),i%2?cedar:'#884938',M.plank);
      }
      for(const x of [1.73,3.379])beamLine(f(x,8.318,3.61),f(x,7.128,3.071),.037,bronze,M.metal);
      beamLine(f(1.617,8.297,3.637),f(3.491,8.297,3.637),.064,worn);
      box(1.286,2.761,.095,1.56,3.533,10.392,keel);
      box(1.349,3.526,1,1.489,3.601,9.461,worn);
      for(const h of [.928,2.014,8.746,9.462]){
        box(1.245,3.492,h-.125,1.611,3.627,h+.123,pitch);
        m.disc(s*1.426,3.636,h,.046,'v',amber,M.metal,8);
      }
      for(const y of [Y+.09,-Y-.018]){
        const rim=[];
        const line=u=>[s*X*u,y,eave+.286+5.786*(1-u*u*.576-u*.424)];
        for(let j=0;j<12;j++){
          const a=j/12,b=(j+1)/12;
          m.quad([s*X*a,y,9.876],[s*X*b,y,9.876],line(b),line(a),j%3?cedar:'#9b5341',M.plank);
          rim.push([...line(a),.117]);
          if((j+1)%3===0)beamLine([s*X*a,y,9.844],line(a),.067,keel);
        }
        rim.push([...line(1),.117]);
        tube(m,rim,keel,M.plank,8);
      }
    }
    pane(-X,-Y,.047,2*X,10.21,bone);
    for(const x of [-1.57,1.57])beamLine([x,-2.84,.15],[x,-2.84,10.115],.086,pitch);
    pane(-1.48,Y,9.324,2.96,.729,keel,M.plank);
    board(-3.948,2.826,9.573,3.948,3.288,10.171,pitch);
    board(-1.768,3.221,9.532,1.768,3.733,10.227,brine);
    board(-1.838,3.661,10.111,1.838,3.803,10.361,frost,M.snow);
    for(const y of [-2.879,-1.875,.183,1.794,2.767]){
      beamLine([-X,y,10.279],[X,y,10.279],.133,keel);
      for(const s of [-1,1]){
        beamLine([s*X,y,8.312],[s*2.69,y,10.281],.122,pitch);
        beamLine([s*2.13,y,10.281],[s*.481,y,15.235],.089,keel);
      }
    }
    // 从栈板上走入观测屋，最末一排积雪已经被靴子踩薄。
    for(let j=0;j<7;j++){
      const y=Y+.18*j,h=.162-.017*j;
      board(-1.247,y,h-.137,1.247,y+.177,h,tone(worn,.918+.11*H(j,12)));
      for(const s of [-1,1])m.cyl(s*1.09,y+.08,h,h+.026,.029,.026,iron,M.metal,6);
    }
    // 船艏的星形透风孔。靠近时能看清铅条和放射状的小格。
    const hub=[0,Y+.377,12.437];
    beamLine([0,Y+.081,10.14],[0,Y+.081,15.667],.154,keel);
    m.disc(...hub,1.05,'v',pitch,M.plank,30);
    m.disc(...add(hub,0,.012,0),.919,'v',brine,M.glass,30);
    hoop(m,add(hub,0,.024,0),.921,.056,amber,M.metal,'y',30);
    star(m,add(hub,0,.04,0),8,.76,ivory,M.plaster,0);
    star(m,add(hub,0,.047,0),4,.547,cedar,M.plank,Math.PI/4);
    for(let j=0;j<8;j++){
      const a=(j+.5)*TAU/8,p=add(hub,.699*cos(a),.054,.699*K*sin(a));
      m.disc(...p,.058,'v',frost,M.glass,8);
    }
    const spine=[];
    for(let i=0;i<=12;i++)spine.push([...hull(1,0,i/12,.454),.152]);
    tube(m,spine,pitch,M.plank,9);
    const mast=[-3.461,2.552,0];
    beamLine(add(mast,0,0,8.11),add(mast,0,0,18.856),.138,pitch);
    turn(m,add(mast,0,0,18.112),[[.194,0],[.187,.213],[.123,.298],[.126,.687],[.151,.754],[.012,.994]],
      bronze,M.metal,10);
    for(let j=0;j<4;j++){
      const h=13.067+1.291*j;
      turn(m,add(mast,0,0,h),[[.14,0],[.161,.046],[.151,.229],[.141,.272]],j%2?amber:bone,M.cloth,10);
    }
    for(const [u,v] of [[.651,.178],[.574,.934],[.105,.763]]){
      const eye=hull(-1,u,v,.092);
      beamLine(add(mast,0,0,17.808),eye,.022,walnut);
      m.ball(...eye,.101,.256,bronze,M.metal,4,6);
    }
    shutterSnow(m,[-1.824,3.732,10.323],[1.812,3.732,10.323],.243,19);
    for(const s of [-1,1]){
      shutterSnow(m,[s*1.674,3.612,8.344],[s*3.518,3.612,8.344],.217,s>0?4:12);
      for(let j=0;j<6;j++){
        const h=3.691+.168*(j%2),u=(1.812+j*.307)*s;
        star(m,[u,3.007,h+.309],4,.081,amber,M.metal);
      }
    }
    snowshoe(m,[2.337,3.264,4.421],.983,.65);
    snowshoe(m,[3.027,3.281,4.386],1.007,-.36);
    // 绳带和窄帆都有受力点。挂在左檐的渔网留着修补痕迹。
    for(let j=0;j<8;j++){
      const x=-3.539+j*.278;
      const a=[x,3.258,4.448],b=[x+.127,3.394,2.014+.252*H(8,j)];
      beamLine(a,b,.011,bone,M.cloth);
      if(j===0||j===7)continue;
      for(let k=0;k<6;k++){
        const y=mid(a,b,(k+.195)/6);
        beamLine(y,add(y,.293,0,.21),.009,k===3?cedar:bone,M.cloth);
      }
    }
    hank(m,[-2.347,3.353,4.327],1.18,'#be8d53',4);
    hank(m,[-3.101,3.319,4.276],.886,'#b97548',9);
    // 弯木衬带接在船舷两侧，外缘薄铜条与绑钉在近景可见。
    for(const s of [-1,1]){
      const tail=[];
      for(let i=0;i<15;i++){
        const q=hull(s,i/14,1,-.415);
        tail.push([...add(q,0,.063,0),.028]);
        if(i%2===1)m.disc(...add(q,0,.105,.208),.034,'v',amber,M.metal,7);
      }
      tube(m,tail,amber,M.metal,6);
    }
    // 侧柜按冰芯的层位收纳，在铜环下悬一叠旧海图。
    pressureRecorder(m,2.529,pitch,brine,bone,cedar);
    chartDrawers(m);
    polarTable(m,true,pk);
    textile(m,0,.612,1.069,1.634,brine,worn);
    chartWing(m);
    hungLamp(m,'antarctic',16.192,bronze,'#f2d5a3');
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
  // 四季历是一本真正可翻的书。书套包住两叠纸，顶边压出的槽沿着弧线走。
  // 以书脊为轴逐段抬起整页，文字和插图与每一小段纸用同一局部坐标。
  const folioBlue='#3c4d5d',folioRust='#954936';
  function leafPoint(u,v,side,h=0){
    return [-.107+side*.573*u,-2.046+.725*v,
      3.984+.124*sin(Math.PI*u)+.014*u*u*sin(v*7.11)-.052*v+h];
  }
  function bookCloth(m){
    m.box(-.722,-2.073,3.715,.508,-1.299,3.798,'#543935',M.cloth);
    for(const side of [-1,1]){
      const p=(u,v,t)=>{const q=leafPoint(u,v,side);q[2]=lerp(q[2],3.792,t);return q;};
      for(const j of [0,1]){
        panel(m,(u,v)=>p(u,j,v),16,1,'#c1a57a',M.flat);
        for(const t of [.229,.446,.856])panel(m,(u,v)=>add(p(u,j,t+.045*v),0,(j-.5)*.008,0),16,1,'#907252',M.flat);
      }
      panel(m,(u,v)=>p(1,u,v),7,1,'#cbb58c',M.flat);
      m.box(-.107+side*.534-.044,-1.382,3.797,-.107+side*.534+.044,-1.298,3.831,brass,M.metal);
    }
    // 有缺口的丝带从下层横压过书脊，垂到桌边，下方留出腿的位置。
    const P=(d,t)=>[-.357+d,-1.324+.289*sin(t*1.814),3.853-.548*t*t];
    panel(m,(u,v)=>P((u-.5)*.071,v),1,7,folioRust,M.cloth);
    for(const j of [-1,1])m.tri(P(0,1),P(j*.036,1),add(P(j*.032,1),0,0,-.113),'#843631',M.cloth);
  }
  function vignette(m,p,period,botanical){
    const red=['#ac6153','#446b67','#ac6b37','#6b6987'][period],ink=folioBlue;
    // 图记外框与绣线。线条的宽度和每笔虚实沿纸面变化，保持在同一垂直面上。
    const line=(x,y,a,b,c,w=.013,h=.008)=>{
      const d=hypot(a-x,b-y)||1,u=w*(b-y)/d*.5,v=w*(x-a)/d*.5;
      m.quad(p(x+u,y+v,h),p(a+u,b+v,h),p(a-u,b-v,h),p(x-u,y-v,h),c,M.flat);
    };
    for(const v of [.104,.871])for(let j=0;j<7;j++)line(.116+j*.11,v,.227+j*.11,v,red,.006);
    for(const u of [.113,.882])line(u,.103,u,.87,red,.006);
    for(let j=0;j<4;j++){
      const u=j%2?.883:.113,v=j>1?.868:.105;
      m.quad(p(u-.024,v,.009),p(u,v-.019,.009),p(u+.024,v,.009),p(u,v+.019,.009),red,M.flat);
    }
    const pen=(x,v,w,n,c,sd)=>{
      for(let i=0;i<n;i++){
        const u=x+i*w/n,k=(.59+.61*H(sd,i))*w/n;
        line(u,v-.013*H(i,sd),u+k*.127,v+.014,c,.011);
        line(u,v+.006,u+.82*k,v-.014*H(i,sd),c,.008);
        if(i%3)line(u+.42*k,v-.021*H(sd+6,i),u+.46*k,v+.011,c,.008);
      }
    };
    if(botanical){
      const pt=t=>[.357+.243*t+.058*sin(4.7*t),.732-.467*t];
      const axis=(t,delta=0)=>p(...pt(t),.011+delta);
      for(let j=0;j<8;j++){
        const t=j*.125,[x,y]=pt(t);
        line(x,y,...pt(t+.125),ink,.012,.014);
        if(!j)continue;
        const sg=(j%2?1:-1),w=(.194+.096*H(period,j))*(1-.39*t),tip=p(x+w*sg,y-.067-.046*t,.015);
        const joint=axis(t),top=p(x+w*sg*.51,y-.102,.012),low=p(x+w*sg*.49,y-.014,.015);
        m.tri(joint,top,tip,period<2?'#4d7161':red,M.flat);
        m.tri(joint,low,tip,period<2?'#798348':'#825147',M.flat);
      }
      for(const [t,r] of [[1,.079],[.628,.042],[.291,.039]]){
        const [x,y]=pt(t),center=axis(t,.015);
        for(let i=0;i<5;i++){
          const a=i*TAU/5,q=(r0,b)=>p(x+r*r0*cos(a+b),y+r*r0*.79*sin(a+b),.022);
          m.quad(center,q(.669,-.496),q(1.12,0),q(.661,.423),red,M.flat);
        }
      }
      pen(.234,.799,.556,8,red,49+period);
    }else{
      pen(.174,.193,.556,8,red,46+period);
      for(let j=0;j<3;j++)pen(.178,.273+j*.067,.517+.136*H(j,period),11,ink,31*j+period);
      // 尺规绘制的月相圆以及当季星座的连线。
      const q=(a,d)=>[.499+d*cos(a),.627+.811*d*sin(a)];
      for(let i=0;i<24;i++){
        const a=i*TAU/24,b=a+TAU/24;
        line(...q(a,.218),...q(b,.218),red,.009);
        if(i%3===0)line(...q(a,.197),...q(a,.243),red,.012);
      }
      let last;
      for(let j=0;j<6;j++){
        const [x,y]=q(j*TAU/6+period,.06+.124*H(period,j+73));
        if(last)line(...last,x,y,ink,.007,.015);
        m.quad(p(x-.027,y,.023),p(x,y+.026,.023),p(x+.027,y,.023),p(x,y-.028,.023),ink,M.flat);
        last=[x,y];
      }
    }
  }
  // 翻页和指尖从同一条书脊曲面取点，书页弯曲时也不跟着屏幕走。
  function folioTurn(a,u,v,h=0){
    const b=a.x*Math.PI+.162*a.peak*(.483-v)+.095*a.peak*(1-u),p=leafPoint(u,v,1,.031);
    p[0]=-.107+.573*u*cos(b)-h*sin(b)/K;
    p[2]+=.573*u*K*sin(b)+h*abs(cos(b));
    return p;
  }
  function leafThrough(m,s,o,far){
    if(far)return;
    const a=current('academy'),period=(s.key+a.step)%4,old=(period+3)%4;
    const paint=(pos,season,left)=>{
      panel(m,(u,v)=>pos(u,v),18,4,(i,j)=>i<1?'#d1b284':j===3?'#dfc9a3':'#ebd6ab',M.flat);
      vignette(m,pos,season,left);
    };
    for(const side of [-1,1])paint((u,v,h=0)=>leafPoint(u,v,side,h),side<0&&a.t<1?old:period,side<0);
    if(a.t>=1)return;
    paint((u,v,h)=>folioTurn(a,u,v,h),a.x<.5?old:period,a.x>.5);
  }
  // 野外日、月、星三个仪盘的调校结果直接投到正中的季轮上。
  function orbits(m,s){
    const point=(a,r,d=0)=>[r*cos(a),-2.718+d,7.187+K*r*sin(a)];
    for(const i of [0,1,2]){
      const theta=Math.PI*(.5-.5*s.a[i])+(i-1)*.066;
      const c=s.a[i]===s.key?'#e4d5a9':['#dc9c57','#a3bdd7','#cb9c99'][i];
      const d=i*.027,r=.737-.193*i;
      // 即使三个仪盘归到同一节气，太阳、月牙和星仍在三条独立轨道上。
      m.quad(point(theta,-.094,d),point(theta+.078,.264,d),point(theta,r,d),point(theta-.078,.264,d),c,M.metal);
      const q=point(theta,r,d+.014);
      if(i===2)star(m,q,5,.081,c,M.metal,1.57);
      else{
        m.disc(...q,.064,'v',c,M.metal,17);
        if(i)m.disc(...add(q,.027,.007,.036),.051,'v','#293849',M.flat,17);
        else hoop(m,add(q,0,.006,0),.081,.007,c,M.metal,'y',19);
      }
    }
    const A=[0,-2.593,7.187];
    m.ball(...A,.097,.226,s.done?'#cbcaa0':brass,s.done?M.glow:M.metal,4,8);
    if(s.done)for(let j=0;j<4;j++)star(m,point(j*1.571+.79,.246,.044),4,.038,'#99b5a9',M.glow);
  }
  // 接在檐端的八枚小浑仪。环和坠星均与真实悬丝相交，交替错落而不遮挡主塔尖。
  function zodiac(m,p,a,sd){
    const h=.798+.44*H(sd,52),r=.119+.084*H(sd,96),q=add(p,0,0,-h);
    beam(m,p,add(q,0,0,r*K*.914),.014,bronze,M.metal,.017,5);
    const orbit=[];
    for(let j=0;j<=14;j++){
      const b=j*TAU/14;
      orbit.push([...xyz(q,a,0,r*K*cos(b),r*sin(b)),.014]);
    }
    tube(m,orbit,brass,M.metal,5);
    turn(m,q,[[.018,-r*K],[.039,-.107],[.066,.013],[.03,.139],[.011,r*K]],
      sd%2?'#b6b98a':'#d2b376',M.metal,8);
    m.ball(...q,.042,.109,'#e4c898',M.glow,4,7);
    if(sd%3!==1){
      const from=add(q,0,0,-r*K);
      beam(m,from,add(from,0,0,-.276),.013,bronze,M.metal,.009,4);
      turn(m,from,[[.008,-.52],[.042,-.318],[.027,-.229]],sd%3?teal:brass,M.metal,6);
    }
  }
  function moonvine(m,path,sd,snow,steps=22){
    tube(m,path,'#655333',M.bark,6,.126);
    for(let j=0;j<steps;j++){
      const t=(j+.051)*(path.length-1)/steps,i=Math.floor(t);
      const p=mid(path[i],path[i+1],t-i),a=1.62+(j%2?-1:1)*(.391+.896*H(sd,j)),s=.147+.206*H(j,sd);
      const q=xyz(p,a,s*.63,.371*s*sin(j*6.92));
      beam(m,p,q,.018,'#51603e',M.leaf,.009,3);
      for(let k=0;k<3;k++){
        const dir=a+(k-1)*.994;
        const root=k===1?q:mid(p,q,.643);
        vineLeaf(m,root,dir,(k===1?1:.693)*s,mix('#34514d','#78965d',H(sd+j,k)),sd+3*j+k,false);
      }
      if(j%4===3)continue;
      if(snow){
        if(j%4===2)m.ball(...q,.113,.105,'#baccd2',M.snow,3,7);
      }else if(j%3!==1){
        const c=add(q,0,.072,.011),r=s*.391;
        beam(m,q,c,.016,'#6a793f',M.leaf,.011,4);
        for(let k=0;k<6;k++){
          const b=k*TAU/6+j*.518;
          const pt=(t,w,d)=>add(c,r*(cos(b)*t-sin(b)*w),r*d,K*r*(sin(b)*t+cos(b)*w));
          m.quad(c,pt(.497,.288,.313),pt(1,0,.239),pt(.522,-.283,.272),
            k%2?'#bebcca':j%3?'#dbcebc':'#958fb4',M.flat);
        }
        m.ball(...add(c,0,r*.108,0),r*.166,r*.467,'#d7a05c',M.flat,3,5);
      }
    }
  }
  function portico(m,o,floor){
    // 平直刻线渐变为腰圆窗花，券石分担铜环与细梁。卷须只借承重柱，不横过门洞。
    const root=[0,3.695,8.624];
    for(const side of [-1,1]){
      const x=side*1.621;
      for(let i=0;i<7;i++){
        const a=TAU*(i+.471)/7,r=.221,p=xyz([x,3.244,2.037],a,r);
        beam(m,p,add(p,0,0,5.49),.026,'#b18c66',M.stone,.023,5);
        for(const h of [2.129,7.393])m.ball(p[0],p[1],h,.041,.211,'#b18c66',M.stone,3,6);
      }
      // 反向弯勾把券顶两边的弧梁锁在外柱上。
      const A=add(root,side*1.85,-.267,.203),B=add(root,side*2.613,-1.043,.991),C=add(root,side*1.784,-.574,3.909);
      const join=add(root,side*2.127,-.432,2.878);
      arc(m,A,B,join,.091,.164,'#917054',M.plank,7,8);
      arc(m,join,add(join,-.156*side,.099,.683),C,.123,.069,'#a28262',M.plank,7,6);
      beam(m,B,join,.089,'#815f47',M.plank,.129);
      const pt=(a,r,d)=>add(root,side*r*cos(a),d,(2.98+(r-1.39)*K)*sin(a));
      const path=[];
      for(let j=0;j<19;j++)path.push([...pt(1.279*j/18,1.767,.012),.023]);
      tube(m,path,bronze,M.metal,5);
      for(let j=0;j<6;j++){
        const t=.047+j*.193;
        m.quad(pt(t,1.619,.012),pt(t+.079,1.677,.012),pt(t+.152,1.619,.012),pt(t+.079,1.564,.012),
          j%2?brass:'#4e6968',M.metal);
      }
    }
    const a=[-2.367,3.054,floor(-2.367,3.054)-.173];
    moonvine(m,[[...a,.119],[-2.671,3.012,1.479,.11],[-2.896,2.928,3.189,.096],[-2.737,2.898,5.062,.083],
      [-2.615,2.797,7.467,.071],[-2.003,3.463,8.373,.067],[-1.812,3.685,9.473,.048],
      [-1.666,3.697,10.785,.046],[-1.287,3.664,11.835,.043],[-.819,3.531,12.438,.027],[-.337,3.605,13.242,.018]],
    861,o.snowy,38);
    moonvine(m,[[-2.012,3.432,8.383,.043],[-1.851,3.552,8.034,.031],[-1.762,3.431,7.523,.021],
      [-1.887,3.57,6.271,.014]],19,o.snowy,9);
    moonvine(m,[[2.571,2.971,floor(2.571,2.971)-.127,.096],[2.513,2.942,2.461,.077],[2.781,2.914,3.752,.054],
      [2.951,2.776,4.927,.038],[3.018,2.46,6.726,.021]],567,o.snowy,16);
    for(const [x,y] of [[-2.233,3.156],[2.433,3.219],[-2.88,3.174]])for(let i=0;i<8;i++){
      const a=TAU*i/8;
      blade(m,[x,y,floor(x,y)-.083],a,.491+.353*H(i,x),.443+.613*H(y,i),.116,.538,'#65775a');
    }
  }
  // 星历厅下方是日常翻书的地方，上方才是采光的高窗。不在塔颈留一整块封死光井的圆板。
  function scholarVault(m,o){
    const edge='#7e6048',old='#624641',shade='#435067',ink='#364057',rim='#b09065';
    // 十二片外窄内宽的拱腹压在墙顶，曲木肋顶住高窗下方的收口圈。
    const profile=[[3.441,12.886],[3.258,13.551],[2.945,14.338],[2.563,15.017],
      [2.114,15.611],[1.657,16.373],[1.374,17.159],[1.276,18.188]];
    const inner=(a,r,h)=>[r*sin(a),r*cos(a),h];
    for(let i=0;i<12;i++){
      const a=i*TAU/12;
      for(let j=0;j<3;j++){
        const phi=a+j*TAU/36,next=phi+TAU/36;
        for(let k=1;k<profile.length;k++){
          const p=profile[k-1],q=profile[k];
          const base=k===1?edge:k<5?shade:ink;
          m.quad(inner(phi,...p),inner(next,...p),inner(next,...q),inner(phi,...q),
            tone(base,.915+.092*H(i,j)+.045*H(k,31)),k===1?M.plank:M.flat);
        }
      }
      const rib=profile.map(([r,h],j)=>[...inner(a,r-.044,h-.021),j<2?.117:j<5?.079:.054,j<2?old:edge]);
      tube(m,rib,edge,M.plank,8);
      const p=inner(a,3.317,11.691),q=inner(a,2.851,14.151);
      arc(m,p,inner(a,3.241,13.669),q,.128,.074,edge,M.plank,7,6);
      const at=(j,d=.5)=>inner(a+d*TAU/12,profile[j][0]-.043,profile[j][1]-.063);
      // 麦叶镶嵌沿穹顶曲面从肋间长向星井。以各段原截面为基底，避免吊在空中。
      for(const sg of [-1,1]){
        const seed=i*41+sg+8;
        const leaf=(t,side)=>{
          const j=2.731+2.562*t,k=Math.floor(j),dx=.068*sin(Math.PI*t)**.76;
          const d=.5+sg*((.213+.057*H(seed,11))*(1-t)**1.63+dx*side-.022*sin(t*6.284));
          const q=mid(at(k,d),at(k+1,d),j-k);
          q[2]-=side?0:.029;
          return q;
        };
        for(let j=0;j<7;j++)for(const edge of [-1,1]){
          const t=j/7,u=(j+1)/7;
          const hue=i%3===0?(edge<0?'#719590':'#5c7775'):(edge<0?'#b39164':'#816049');
          const A=leaf(t,0),B=leaf(t,edge),C=leaf(u,edge),D=leaf(u,0);
          if(j!==0)m.tri(A,B,C,hue,M.metal);
          if(j!==6)m.tri(A,C,D,hue,M.metal);
        }
      }
      for(let j=0;j<3;j++){
        const d=.263+j*.221+.037*sin(i+j),t=at(j===1?2:5,d);
        m.ball(...t,.024,.058,'#ecd4a1',M.glow,3,5);
      }
    }
    // 从高处也能看见的真实透空灯楼。窗台在顶层瓦片的收口以下，避免往侧面看见天缝。
    turn(m,[0,0,13.46],[[3.412,-.813],[3.344,-.719],[3.317,-.41],[3.419,-.184],
      [3.762,-.13],[3.904,.237],[4.288,.45],[4.486,.689]],'#a38368',M.stone,36,false);
    turn(m,[0,0,18.2],[[1.276,-.174],[1.263,.581,edge],[1.276,.956,rim],[1.531,.956],
      [1.647,.736],[1.738,.533],[1.689,-.246],[1.619,-.708]],'#947558',M.stone,30,false);
    for(let i=0;i<10;i++){
      const pt=(t,z,r=1.41)=>inner((i+t)*TAU/10,r,z);
      const A=pt(0,19.023),B=pt(0,22.737);
      beam(m,A,B,.104,edge,M.plank,.092,8);
      for(const z of [19.175,22.571])beam(m,pt(0,z-.069),pt(0,z+.083),.138,rim,M.metal,.132,8);
      m.quad(pt(0,19.019),pt(1,19.019),pt(1,22.81),pt(0,22.81),'#87a7b7',M.glass);
      const C=mid(pt(0,22.581),pt(1,22.581));
      for(const t of [0,1]){
        beam(m,pt(t,21.296),C,.043,rim,M.metal,.042,6);
        beam(m,pt(t,19.071),mid(pt(0,20.191),pt(1,20.191)),.029,edge,M.metal,.026,5);
      }
      // 窗格角上只有很小一片琥珀，在日间也能辨出里面的天空。
      for(const side of [0,1]){
        const corner=pt(side,22.765),bottom=pt(side,21.316);
        m.tri(corner,bottom,add(C,0,0,.19),side?'#b9925d':'#d4b67a',M.metal);
      }
    }
    turn(m,[0,0,22.723],[[1.385,-.092,shade],[1.522,.031],[1.612,.331,rim],
      [1.728,.672],[1.784,.778]],edge,M.plank,30);
    // 星井中央朝下的铜质梁扣，与门前星芒和案前季轮相呼应。窗格仍在其下方透光。
    const cap=[0,0,22.568];
    for(const [r,w,c]of [[.251,.017,'#bf925b'],[.767,.011,'#ac8259'],[.997,.036,'#63868a'],[1.115,.021,rim]])
      hoop(m,cap,r,w,c,M.metal,'z',40);
    for(let i=0;i<10;i++){
      const a=i*TAU/10,t=i%2?.652:.921;
      const p=(d,r,h=0)=>xyz(cap,a+d,r,h);
      const q=p(0,.173,-.194),tip=p(0,t,-.004);
      for(const s of [-1,1])
        m.tri(q,p(.286*s,.366,-.049),tip,s<0?'#a07351':'#ceac77',M.metal);
      const v=p(.314,.612,-.023);
      m.ball(...v,.029,.072,'#e9d5a6',M.glow,3,5);
    }
    turn(m,cap,[[.027,-.283],[.11,-.259],[.187,-.158],[.183,-.061,rim],[.174,.067]],'#d7ba80',M.metal,12);
  }
  function scholarLamp(m){
    const [,,,,x,y,z]=roomSpec.academy,p=[x,y,z],ink='#605057',pewter='#9d7959';
    const top=fixtureHeight(m,x,y,z,16.392);
    const line=h=>add(p,0,0,h);
    beam(m,line(.929),[x,y,top+.031],.019,ink,M.metal,.025,6);
    turn(m,[x,y,top-.049],[[.036,-.359],[.085,-.114],[.181,-.053],[.19,.053]],pewter,M.metal,10);
    turn(m,p,[[.025,-1.021],[.074,-.852],[.121,-.748],[.255,-.551],[.349,-.361],
      [.311,-.219]],ink,M.metal,10);
    turn(m,p,[[.241,-.387],[.311,-.213],[.312,.117],[.235,.516]],'#ffe1a4',M.glow,10);
    turn(m,p,[[.373,.369],[.384,.452,pewter],[.246,.603],[.142,.891],[.069,.931],
      [.093,1.059]],ink,M.metal,10);
    for(let j=0;j<5;j++){
      const at=(a,r,h)=>xyz(p,(j+a)*TAU/5,r,h),root=at(0,.319,-.321);
      for(const side of [-1,1]){
        const A=at(side*.286,.334,.032),B=at(0,.298,.423);
        beam(m,root,A,.016,pewter,M.metal,.018,5);
        beam(m,A,B,.018,pewter,M.metal,.015,5);
      }
    }
  }
  function starRoof(m,p,r,h,n,tiles,snowy,lantern=false){
    // 瓦片沿圆锥顶的经线排布，屋檐略微向上翻卷。
    const at=(i,t,offset=0)=>xyz(p,i*TAU/n,r*(.041+.959*(1-t)**1.32)+offset,h*(t-.14*sin(t*Math.PI))+.16*cos((i%n)*2.9)*(1-t));
    for(let i=0;i<n;i++){
      for(let j=0;j<(lantern?5:8);j++){
        const a=j/8,b=(j+1)/8,d=.027+.014*H(n,j);
        const A=at(i,a,d),B=at(i+1,a,d),C=at(i+1,b),D=at(i,b);
        const c=tiles[Math.floor(H(i+24,j)*tiles.length)];
        m.quad(A,B,C,D,c,M.tile);
        m.quad(A,B,add(B,0,0,-.16),add(A,0,0,-.16),tone(c,.67),M.tile);
        if(i%5===0)beam(m,at(i,a,.048),at(i,b,.048),.038,brass,M.metal);
      }
      beam(m,at(i,0,.016),at(i+1,0,.016),.076,brass,M.metal);
      const A=at(i,0),B=at(i+1,0),C=at(i+1,.074,-.36),D=at(i,.074,-.36);
      m.quad(add(A,0,0,-.113),add(B,0,0,-.113),C,D,i%2?'#825d46':'#966d4b',M.plank);
      if(i%2===0)beam(m,add(A,0,0,-.146),add(D,0,0,-.155),.053,oak,M.plank,.107);
      if(i%5===0)zodiac(m,A,i*TAU/n,i/5);
    }
    if(snowy)snowCap(m,(u,v)=>at(u*n,v*.538,.038),(u,v)=>
      .339+.109*sin(u*TAU*7-3*v)+.078*cos(u*TAU*11+5*v)-.64*v,n*2,8);
  }
  // 镜筒中心穿过西窗上半幅的无铅条区，两端镜片落在同一条光轴上。
  function meridianScope(m){
    const p=[-2.091,.377,6.284],axis=[-.836,.549,2.135],aim=t=>add(p,...axis.map(n=>n*t));
    const blued='#364962',hide='#704939',brass='#bb8859',bronze='#685046';
    const band=(x,y,r,c=brass,R=r)=>beam(m,aim(x),aim(y),r,c,M.metal,R,16);
    for(let j=0;j<3;j++){
      const a=j*TAU/3+.291,foot=xyz(p,a,.811,.157-p[2]),neck=xyz(p,a,.136,-.246);
      const elbow=mid(foot,neck,.46);
      beam(m,foot,neck,.059,hide,M.plank,.096,7);
      beam(m,foot,mid(foot,neck,.085),.092,bronze,M.metal,.076,8);
      beam(m,mid(foot,neck,.422),mid(foot,neck,.487),.091,brass,M.metal,.093,8);
      beam(m,elbow,add(p,0,0,-3.549),.027,bronze,M.metal);
    }
    turn(m,p,[[.038,-3.661],[.086,-3.454],[.041,-3.123],[.031,-.726]],bronze,M.metal,10);
    turn(m,p,[[.192,-.751],[.276,-.605],[.264,-.424,brass],[.231,-.272]],hide,M.plank,14);
    const tangent=norm(-axis[1],axis[0],0);
    for(const s of [-1,1]){
      const cheek=d=>add(p,s*tangent[0]*d,s*tangent[1]*d,0);
      beam(m,add(cheek(.187),0,0,-.542),cheek(.226),.069,brass,M.metal);
      beam(m,cheek(.157),cheek(.303),.066,bronze,M.metal,.124,10);
      beam(m,cheek(.296),cheek(.319),.081,brass,M.metal,.067,8);
    }
    for(const [a,b,r,c] of [[-.939,-.57,.088,bronze],[-.58,-.13,.128,blued],
      [-.15,.31,.173,hide],[.284,.884,.193,blued]]){
      band(a,b,r,c,r+.012);
      band(a+.011,a+.051,r+.022);
      band(b-.081,b-.031,r+.026);
      band(b-.022,b-.012,r+.027,bronze);
    }
    band(-1.038,-.929,.122,hide,.099);
    band(-1.051,-1.017,.129,bronze);
    band(-1.056,-1.046,.092,'#4b7990');
    band(.859,.954,.221,bronze,.236);
    band(.937,.976,.239);
    // 物镜为有曲率的玻璃，接入黄铜压圈，保留中间的透射光。
    const n=norm(axis[0],axis[1],axis[2]/K),v=cross(n,tangent);
    const glass=(a,r)=>{
      const q=aim(.963+.038*(1-r*r)),u=.213*r*cos(a),w=.213*r*sin(a);
      return add(q,u*tangent[0]+w*v[0],u*tangent[1]+w*v[1],K*v[2]*w);
    };
    for(let j=0;j<20;j++){
      const a=j*TAU/20,b=a+TAU/20;
      m.tri(glass(a,0),glass(a,.64),glass(b,.64),'#83acb1',M.glass);
      m.quad(glass(a,.64),glass(b,.64),glass(b,1),glass(a,1),'#456782',M.glass);
    }
  }
  function scriptorium(m){
    const walnut='#725047',ash='#9c7252',edge='#bf9869',brass='#b88756',ink='#443638';
    const x=.856,y=-1.683,h=3.713;
    // 前沿保留手指能摸到的圆口，裁成三板。桌脚和横撑落在书桌腹内，中央是翻书站位。
    for(let j=0;j<3;j++){
      const v=y-.531+j*.354;
      m.box(-.914,v,h-.222,.914,v+.353,h,[walnut,'#966645',ash][j],M.plank);
    }
    for(const s of [-1,1]){
      beam(m,[-.909,y+s*.531,h-.117],[.909,y+s*.531,h-.117],.051,walnut,M.plank,.051,8);
      for(const d of [-1,1]){
        const p=[s*.737,y+d*.412,.16];
        turn(m,p,[[.103,0],[.094,.151],[.059,.28],[.048,.924],[.063,1.181],
          [.081,1.284,ash],[.069,1.412],[.092,2.604],[.121,2.797,ash],[.089,3.361]],
        walnut,M.plank,9);
        arc(m,add(p,0,0,2.211),add(p,-.038*s,0,3.053),add(p,-.471*s,0,3.207),.047,.064,ash,M.plank,6,6);
      }
      beam(m,[.737*s,y-.412,1.12],[.737*s,y+.412,1.12],.036,walnut);
    }
    m.box(-.764,y+.304,2.975,.764,y+.477,3.487,walnut,M.plank);
    m.box(-.537,y+.468,3.048,.537,y+.493,3.406,ink,M.plank);
    m.box(-.527,y+.486,3.065,.527,y+.507,3.386,ash,M.plank);
    for(const s of [-1,1]){
      const p=[s*.32,y+.524,3.231];
      m.disc(...p,.046,'v',brass,M.metal,10);
      hoop(m,add(p,0,.029,-.106),.048,.011,brass,M.metal,'y',12);
      m.box(x*s-.067,y+.44,h-.223,x*s+.067,y+.584,h-.019,'#77624c',M.metal);
      beam(m,[x*s,y+.577,h-.127],[x*s,y+.592,h-.127],.016,edge,M.metal,.019,6);
    }
    // 左手处的布套只覆盖桌角，右手边留给墨瓶。缝线在侧边随折痕一起垂落。
    const P=(u,t)=>{
      const v=.284*(u-.5),s=t<.641?0:(t-.641)/.359;
      return [-.765+v,-2.155+1.034*Math.min(t/.641,1)+.081*sin(min(1,s*3)*1.571)+.023*sin(4*s),
        h+.033+.013*sin(5*u+2*t)-s*s*(.581+.037*cos(4*u))];
    };
    panel(m,P,6,14,(i,j)=>i===0||i===5?'#6a6262':j%5?'#596479':'#656b83',M.cloth);
    for(let j=0;j<12;j++)for(const u of [.182,.817]){
      const thread=t=>add(P(u,t),0,t>.641?.013:0,t<.742?.026:.004);
      beam(m,thread(j/12),thread((j+.56)/12),.0048,'#d0ae86',M.flat,.0048,4);
    }
  }
  function almanacDock(m,p){
    const ink='#293849',green='#688080',gold='#bf9461',wood='#765340',pale='#ccbaa0';
    const at=(a,r,d=0)=>add(p,r*cos(a),d,r*K*sin(a));
    // 墙面承板、上吊环与两枚沿侧边落下的配重。重锤不落在笔尖和翻书的轨迹上。
    beam(m,add(p,0,-.582,0),add(p,0,-.012,0),.21,wood);
    // 竖向按塔内的格高换算。盘侧与盘面必须同圆，斜看时不留下半月形的空隙。
    for(let j=0;j<48;j++){
      const a=j*TAU/48,b=(j+1)*TAU/48;
      const lathe=(r,d,R,D,c,mat)=>m.quad(at(a,r,d),at(b,r,d),at(b,R,D),at(a,R,D),c,mat);
      lathe(1.093,-.154,1.089,-.017,wood,M.plank);
      lathe(1.089,-.017,1.055,.011,j%4?gold:wood,M.metal);
      m.tri(add(p,0,.011,0),at(a,1.055,.011),at(b,1.055,.011),ink,M.flat);
      m.tri(add(p,0,-.154,0),at(b,1.093,-.154),at(a,1.093,-.154),wood,M.plank);
    }
    hoop(m,add(p,0,-.029,2.918),.168,.028,gold,M.metal,'y',21);
    beam(m,add(p,0,-.279,3.206),add(p,0,.057,3.206),.047,wood,M.plank,.063,7);
    beam(m,add(p,0,-.029,2.517),add(p,0,-.029,2.792),.072,gold,M.metal,.043,8);
    for(const s of [-1,1]){
      const x=.832*s,z=s<0?4.615:5.034;
      beam(m,[x,-2.855,z],[x,-2.855,6.636],.01,wood,M.metal,.011,5);
      turn(m,[x,-2.855,z],[[.022,-.418],[.087,-.189],[.096,.029,green],[.076,.111],[.031,.198]],
        gold,M.metal,9);
    }
    for(const [r,width,c]of [[.161,.01,green],[.358,.006,green],[.568,.007,green],
      [.788,.009,gold],[.924,.01,gold],[1.017,.013,wood],[1.041,.025,gold]])
      hoop(m,add(p,0,.019,0),r,width,c,M.metal,'y',58);
    // 黄道与赤道偏心相交。窗格、古铜指星针、细小蚀刻分层，给三根活动针留出读数空间。
    for(const s of [-1,1]){
      const C=add(p,s*.219,.026,.21*s);
      hoop(m,C,.541,.008,green,M.metal,'y',49);
      for(let j=0;j<8;j++){
        const a=(j+.384)*TAU/8,q=add(C,.541*cos(a),.004,.541*K*sin(a));
        const l=.059+.132*H(j,s);
        m.tri(add(q,.028*cos(a),0,.028*K*sin(a)),add(q,-.023*cos(a),0,-.023*K*sin(a)),
          add(q,-l*sin(a),0,l*K*cos(a)),j%3?green:gold,M.metal);
      }
    }
    for(let j=0;j<72;j++){
      const a=TAU*j/72;
      const start=j%9===0?.792:j%3===0?.836:.882,w=j%3?.0049:.0112;
      m.quad(at(a-w,start,.038),at(a+w,start,.038),at(a+w,.921,.038),at(a-w,.921,.038),
        j%9?gold:pale,M.metal);
      if(j%9===0)star(m,at(a,.976,.044),4,.048,ivory,M.metal,.255);
      else if(j%3===0)m.disc(...at(a,.976,.039),.014,'v',green,M.metal,7);
    }
    // 星点只落在盘面内。近读能辨出弧与针尖，远看三种星色不会和窗框连成一整块金边。
    for(let i=0;i<33;i++){
      const q=at(H(i,18)*TAU,.216+.543*H(i,22),.035);
      if(i%6===1)star(m,q,5,.034,pale,M.flat,1.48);
      else m.disc(...q,.005+.01*H(i,91),'v',i%2?pale:green,M.flat,6);
    }
  }
  // 石窗有实际厚度。两面墙之间补拱顶、侧壁和挑出的木窗台，防止斜看时钻进空心墙。
  function scholarWindow(m,cell,point,inner,outer){
    const at=(x,r,z)=>mid(point(cell,r,z),point(cell+1,r,z),x);
    const seal='#7a594b',sill='#a17658',returning='#b29d84',patina='#517276';
    for(const left of [0,1]){
      m.quad(at(left,inner,4.56),at(left,outer,4.56),at(left,outer,10.69),at(left,inner,10.69),
        left?returning:'#ae9382',M.stone);
      m.quad(at(left,inner,9.61),at(left,outer,9.61),at(.5,outer,10.68),at(.5,inner,10.68),seal,M.plank);
      for(const d of [inner-.011,outer+.011]){
        m.tri(at(left,d,9.62),at(left,d,10.72),at(.5,d,10.72),returning,M.stone);
        const mark=.206+.588*left,s=-.093+left*.186;
        m.quad(at(mark,d,5.891),at(mark+s,d,5.559),at(mark,d,5.223),at(mark-s,d,5.559),
          cell%2?'#b68a65':patina,M.glass);
      }
    }
    const lip=inner-(cell===4?.419:.127);
    for(const z of [4.391,4.588]){
      m.quad(at(-.067,lip,z),at(1.067,lip,z),at(1.067,outer+.079,z),at(-.067,outer+.079,z),sill,M.plank);
    }
    for(const r of [lip,outer+.079]){
      m.quad(at(-.067,r,4.389),at(1.067,r,4.389),at(1.067,r,4.59),at(-.067,r,4.59),seal,M.plank);
      beam(m,at(-.081,r,4.562),at(1.081,r,4.562),.027,sill,M.plank,.027,6);
    }
    for(const q of [-.067,1.067])m.quad(at(q,lip,4.389),at(q,outer+.079,4.389),
      at(q,outer+.079,4.59),at(q,lip,4.59),seal,M.plank);
    if(cell!==4)return;
    const pot=at(.378,lip+.199,4.592);
    turn(m,pot,[[.107,0],[.119,.059],[.155,.401],[.182,.448],[.179,.517],
      [.148,.53],[.143,.436,'#604c3a']],patina,M.flat,14);
    hoop(m,add(pot,0,0,.534),.165,.01,'#c69d63',M.metal,'z',20);
    const ori=add(pot,0,0,.45);
    for(let j=0;j<13;j++){
      const a=j*2.39,r=.117+.179*H(j,41);
      blade(m,ori,a,r,1.129-1.934*r,.048,.17,j%3?'#638062':'#98a36c');
    }
    // 标本与案上植物册相呼应，花只向有光的窗外探出，不侵入行走带。
    for(let i=0;i<3;i++){
      const t=xyz(ori,.581+i*1.94,.102,1.003+.313*H(81,i));
      arc(m,ori,mid(add(ori,.077,0,.224),t),t,.009,.006,'#819461',M.flat,4,4);
      for(let j=0;j<5;j++){
        const a=j*TAU/5;
        m.quad(t,xyz(t,a-.51,.045,.037),xyz(t,a,.08,.031),xyz(t,a+.51,.05,.039),i?'#d7c5cf':'#dab59d',M.flat);
      }
      m.ball(...t,.023,.059,'#d7a562',M.flat,3,6);
    }
  }
  function scholarMat(m){
    // 入口内侧是磨边的靛灰织席，收针到两侧。地面仍能辨出勘星刻度，不和墙上的季轮争视线。
    const C=[0,.761,.168],w=1.231,v=1.357;
    const edge=(a,s,h=0)=>add(C,w*cos(a)*s,v*sin(a)*s,h);
    for(let i=0;i<56;i++){
      const a=TAU*i/56,b=TAU*(i+1)/56;
      m.tri(C,edge(a,.836),edge(b,.836),mix('#474f68','#5a6473',.361+.212*cos(8*a)),M.cloth);
      for(const [u,t,c]of [[.836,.858,'#baa17b'],[.858,.917,'#524d5b'],[.917,.981,'#74514c'],[.981,1,'#463d42']]){
        m.quad(edge(a,u),edge(a,t),edge(b,t),edge(b,u),c,M.cloth);
      }
      const middle=(a+b)*.5;
      if(i%2===0)m.quad(edge(a,.886,.006),edge(middle,.947,.008),edge(b,.886,.009),
        edge(middle,.915,.007),'#ccb38e',M.flat);
      if(abs(sin(middle))>.471)for(let k=0;k<2;k++){
        const at=lerp(a,b,.17+.414*k);
        const P=edge(at,1,.005),tip=add(P,.011*sin(i),Math.sign(sin(at))*(.087+.063*H(i,k)),.001);
        m.quad(P,tip,add(tip,.016,.003,0),edge(at+.019,1,.005),k?'#a79277':'#947a65',M.cloth);
      }
    }
    const p=[0,C[1],.18];
    for(let i=0;i<8;i++){
      const a=i*TAU/8,b=a+Math.PI/8,l=i%2?.371:.693;
      const tip=edge(a,l,.013),left=edge(a-.321,.182,.013),right=edge(a+.321,.182,.013);
      m.tri(p,tip,left,i%2?'#8d8c92':'#beac88',M.cloth);
      m.tri(p,right,tip,i%2?'#73717b':'#a08366',M.cloth);
      m.tri(edge(a,.714,.011),edge(b,.541,.011),edge(a+.785,.714,.011),'#595e73',M.cloth);
    }
    hoop(m,p,.376,.009,'#b79a74',M.cloth,'z',40);
  }
  function observatory(m,o,pk,floor,at){
    const pearl='#dbcdb6',trim='#936f59',tile=['#525d77','#555872','#60627c','#465873'],window='#7da1ad';
    const n=24,wall=3.62,r=wall-.24;
    const point=(i,d,h)=>[d*sin(TAU*i/n),d*cos(TAU*i/n),h];
    m.cyl(0,0,-.14,.16,wall,wall,'#a48677',M.stone,n);
    for(let i=0;i<n;i++){
      const door=i<2||i>21,glass=!door&&i%3===1&&i!==10&&i!==13;
      const band=(a,b,d,c,mat)=>m.quad(point(i,d,a),point(i+1,d,a),point(i+1,d,b),point(i,d,b),c,mat);
      if(door){
        // 上墙沿券拱内外两圈之间收边。平直过梁会穿进拱心，在入口露出锯齿白墙。
        for(const d of [wall,r]){
          const lower=j=>{
            const q=mid(point(i,d,0),point(i+1,d,0),j/10);
            q[2]=8.435+3.624*Math.sqrt(max(0,1-(q[0]/1.604)**2));
            return q;
          };
          for(let j=0;j<10;j++){
            const a=lower(j),b=lower(j+1);
            m.quad(a,b,[b[0],b[1],13.82],[a[0],a[1],13.82],pearl,M.stone);
          }
        }
      }else{
        for(const d of [r,wall]){
          if(glass){
            band(.11,4.57,d,pearl,M.stone);band(10.68,13.81,d,pearl,M.stone);
            band(4.56,10.69,d,window,M.glass);
          }else band(.11,13.82,d,pearl,M.stone);
          band(.18,1.79,d===wall?d+.027:d-.027,trim,M.stone);
        }
        if(glass){
          scholarWindow(m,i,point,r,wall);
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
    portico(m,o,floor);
    const center=[0,3.721,12.24];
    m.disc(...center,.589,'v',tile[0],M.metal,24);
    star(m,add(center,0,.044,0),8,.504,brass);
    hoop(m,add(center,0,.058,0),.544,.027,ivory);
    // 高窗小阁接在收分的屋面上，塔尖以弯月收尾。
    scholarVault(m,o);
    starRoof(m,[0,0,14.21],4.87,8.35,40,tile,o.snowy,true);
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
            // 卷轴由两条束带承重，横截面按格高换算，第二层落在下层之间的凹槽上。
            const radius=.147,gap=.158;
            const p=[x-.316+(i%3)*.316+gap*(i>2),-1.807-.042*H(i,sg),
              z+K*(radius+(i>2?Math.sqrt(4*radius*radius-gap*gap):0))];
            const at=(a,d,r)=>add(p,r*sin(a),d,r*K*cos(a));
            const paper=i%2?'#dbb784':'#e9d4a7';
            for(let k=0;k<14;k++){
              const a=k*TAU/14,b=(k+1)*TAU/14;
              const side=(y,Y,r,c,mat)=>m.quad(at(a,y,r),at(b,y,r),at(b,Y,r),at(a,Y,r),c,mat);
              side(0,-.675,.141,paper,M.flat);
              m.tri(p,at(a,0,.141),at(b,0,.141),ivory,M.flat);
              for(const d of [-.072,-.481])side(d,d-.046,radius,i%2?teal:'#92604c',M.cloth);
            }
            const spiral=(k,r)=>at(k*TAU/13+i,.005,.034+.0039*k+r);
            for(let j=0;j<24;j++)
              m.quad(spiral(j,0),spiral(j+1,0),spiral(j+1,.008),spiral(j,.008),'#ad8652',M.flat);
            m.disc(...add(p,0,.006,0),.031,'v','#81583b',M.flat,8);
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
    const clock=[0,-2.789,7.187],sky='#364761';
    almanacDock(m,clock);
    scriptorium(m);
    bookCloth(m);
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
    meridianScope(m);
    scholarMat(m);
    scholarLamp(m);
    // 保留林间原有露天浑仪。台座依地形落脚，不改变树林和居民坐标。
    const u=15-at.u,v=23-at.v,q=[u,v,floor(u,v)];
    turn(m,q,[[2.29,-1.46],[2.31,.08],[2.14,.23],[1.98,.42]],'#cfb690',M.stone,24);
    armillary(m,add(q,0,0,.42),1.08);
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
  function seaFan(m,p,a,s,sd,col,detail=false){
    const tip=mix(col,'#ffb876',.48),dark=tone(col,.672);
    if(detail){
      const begin=m.w.length;
      const line=(u,t)=>xyz(p,a,s*(.076+.135*t*t+.024*sin(u*7.74+6*t))*t,
        s*t*(1.632+.147*cos(6*u+sd)),s*u);
      for(let j=0;j<5;j++){
        const w=(j-2)*.329,v=1-.627*w*w;
        const stem=[[...p,.039*s],[...line(w*.113,.173*v),.034*s],
          [...line(w*.348,.428*v),.026*s],[...line(w*.75,.742*v),.02*s,col],[...line(w,v),.008*s,tip]];
        tube(m,stem,dark,M.flat,5);
        for(let i=0;i<4;i++){
          const start=mid(stem[1+(i%2)],stem[2+(i%2)],i<2?.287:.729);
          const lateral=(i<2?-.118:.151)+.038*H(j+sd,i);
          const midrib=xyz(start,a,s*.039,s*.167,lateral*s*.887);
          const point=xyz(midrib,a,s*.064,s*(.12+.124*H(sd+i,j)),s*lateral*.716);
          tube(m,[[...start,s*.017],[...midrib,s*.014],[...point,s*.006,tip]],col,M.flat,4);
          const bud=xyz(midrib,a,s*.018,.175*s,-s*lateral*.363);
          m.stem(midrib,bud,.011*s,.005*s,tip,M.flat,3);
        }
      }
      flex(m,begin,p,.739*s,.047);
      return;
    }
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
    // 小管身在中段只留一个曲率转折，口沿保留内外两道卷边与暗色内壁。
    const n=s<.47?6:s<.821?7:8,petites=s<.387,clusters=petites?3:4+Math.floor(2*H(sd,27));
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
        [[0,.56,base],[.35,.752,tint],[.714,.933,mix(col,tip,.214)],
          [.935,1.047,col],[1,.943,rim],[.982,.747,tip],[.626,.554,base]];
      let band;
      for(let j=0;j<profile.length;j++){
        const [t,r,hue]=profile[j],row=[],center=at(t),inward=j>=profile.length-(petites?1:2);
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
    const base=xyz(p,az,.084*s,.168*s);
    tube(m,[[...p,.142*s],[...base,.181*s]],stem,M.flat,7);
    turn(m,base,[[.092*s,-.217*s],[.16*s,-.026*s],[.207*s,.101*s],
      [.192*s,.176*s],[.174*s,.218*s,mix(hue,pale,.322)]],stem,M.flat,s<.6?9:12);
    for(let i=0;i<n;i++){
      const a=twist+TAU*i/n,b=a+.393*sin(seed*.861+i*2.19);
      const r=s*(.102+.137*H(i,seed+2)),h=s*(.467+.477*H(seed*3,i));
      const root=xyz(base,a,r*.741,.131*s),knuckle=xyz(root,a,r*.419,h*.484);
      const midrib=xyz(knuckle,b,r*.646,h*.387);
      const point=xyz(midrib,az+.648,r*.361,h*.139,r*.11);
      const tip=xyz(point,b,r*.301,h*.084);
      const tint=mix(hue,pale,.139+.521*H(i+1,seed));
      tube(m,[[...root,.056*s],[...knuckle,.063*s],[...midrib,.049*s,tint],
        [...point,.058*s,pale],[...tip,0,pale]],hue,M.flat,s<.636?4:5,0,'bud');
    }
  }
  function coral(m,p,sd,s){
    const w=m.sway;m.sway=.0001;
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
          tube(m,[[...mid(b,c,.45),.064*s],[...d,.051*s],[...e,0,tip]],col,M.flat,5,0,'bud');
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
  // 湖底的苦草从同一株根茎分出。新叶紧贴株心，老叶的近梢转向下游，根与泥点锚定。
  function lakeRibbon(m,p,h,sd,cold){
    if(h<.137)return;
    const w=m.sway,begin=m.w.length,n=(cold?4:5)+Math.floor(H(sd,62)*3);
    const flow=1.206+.557*sin(.743*p[0]+.283*p[1]),age=H(sd,423);
    const root=cold?'#555747':age>.64?'#575740':'#334f45';
    const leaf=cold?'#878959':age>.64?'#9b9953':age<.32?'#698f67':'#97aa60';
    m.sway=.011;
    for(let i=0;i<n;i++){
      const a=i*2.399+sd,old=i/n,pointed=H(i,sd),ageTip=old>.51&&pointed>.47;
      const height=(.981-.447*old)*h*(.77+.279*H(i,sd+27))*(cold?.684:1);
      const radius=min(.561,height*.263)*(.231+.973*old),drift=min(.359,height*.164);
      const width=(.042+.036*H(i,sd+17))*(.931+.243*old);
      const tip=ageTip?mix(leaf,cold?'#a87546':'#b97150',.254+.414*age):rgb(leaf);
      const cuts=height<.79?5:height<1.63?7:9;
      let last;
      for(let j=0;j<=cuts;j++){
        const t=j/cuts,f=t*t,tilt=sin(t*3.917+a)*.274;
        const az=a+.497*tilt,turn=a+t*(2.4*H(i,sd+74)-1.2)+tilt;
        const arch=old*.264+(ageTip?.154:.018),lift=t*(1+.348*arch)-arch*t*f;
        const start=xyz(p,az,(.019+radius*t*(1.538-.617*t)),height*lift-.107,tilt*t*.218);
        const mid=xyz(start,flow,drift*f,.011*sin(8.631*t+sd)*f);
        const l=width*(.451+.536*sin(Math.PI*t*.782)+.054*sin(a+t*11.44))*(1-.827*f*f);
        const hue=mix(root,tip,.135+.865*t*(1.773-.773*t));
        const row=[-1,0,1].map(side=>{
          const n=turn-side*.327;
          const N=norm(-cos(n),-sin(n),.391*old+t*(.282+.179*tilt));
          return {p:xyz(mid,turn,l*.292*abs(side),side?0:.029*l,side*l),
            n:N,c:tone(hue,side?(.827+.074*side):1.146)};
        });
        if(last)for(let b=0;b<2;b++){
          tri(m,last[b],last[b+1],row[b],M.leaf);
          tri(m,row[b],last[b+1],row[b+1],M.leaf);
        }
        last=row;
      }
    }
    flex(m,begin,p,max(.339,h/K),cold?.127:.243);
    m.sway=w;
  }
  function ribbonGrass(m,p,h,sd,marine,cold=false){
    if(!marine)return lakeRibbon(m,p,h,sd,cold);
    const w=m.sway,begin=m.w.length,kelp=H(sd,132)>.513;
    m.sway=.32;
    const warm=H(sd,131)>.53,stems=6;
    const base='#365957',tip=warm?'#91b57b':'#84b3a6';
    for(let j=0;j<stems;j++){
      const a=j*2.4+sd,lean=.12+H(sd,j)*.397,hh=h*(.489+.5*H(sd,j+7));
      const breadth=.073+.062*H(sd,j+12),twist=sin(j+sd)*1.557;
      const stem=t=>{
        const v=sin(t*4.23+sd+j*.773)*(.023+.087*t)*t,d=(.054+lean*t*(.791+.228*t))*min(.873,hh*.497);
        const root=xyz(p,a,d,hh*t-.062,v);
        // 根部固定，叶带顺水流弯曲。长叶上若有分生的小叶，叶柄也随同一节间运动。
        const current=t*t*min(1,hh*.719);
        return add(root,.136*current*sin(p[1]*.539),-.154*current,0);
      };
      let prev;
      const n=hh<.573?3:hh<.912?4:hh<1.44?5:hh<2.153?6:abs(twist)>.856?9:7;
      for(let i=0;i<=n;i++){
        const t=i/n,b=a+twist*t,center=i===0?p:stem(t);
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
        prev=[A,B];
      }
    }
    const r=min(.118,h*.139);
    turn(m,p,[[r*.61,-r],[r,.074*r],[r*.68,r*.966]],base,M.leaf,5);
    flex(m,begin,p,max(.37,h/K),.427);
    m.sway=w;
  }
  // 礁壁上附着的卷叶珊瑚。各层从同一个岩缝向外展开，亮边随叶缘起伏，下面是暗色骨片。
  function reefShelf(m,p,a,s,sd){
    const w=m.sway,tone0=['#e17d63','#ad73ad','#ddb251','#4eaa97','#9887cd'][sd%5];
    m.sway=.001;
    const lip=mix(tone0,'#ffefbe',.756),base=tone(tone0,.463);
    const count=H(sd,49)>.64?3:2;
    for(let j=0;j<count;j++){
      const seed=sd*5+j,az=a+.64*sin(sd+j*2.399);
      const r=(.791+.241*H(seed,1)-.161*j)*s,fall=.249+.246*H(seed,9);
      // 按每一片的实半径取样，缩进母叶下的幼芽不用沿用最外侧大盘的分段。
      const n=r<.213?4:r<.37?5:r<.464?6:r<.583?7:r<.686?8:9;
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
      '#304e65','#516b76','#3a5369','#344759']:['#b4a183','#ab9781','#c3af91',
      '#967567','#887566','#806958','#695e5b','#5d6160','#4c565b','#45515a'];
    const ribs=Array.from({length:n},(_,i)=>edge(i));
    // 同一礁台两侧平滑转折，颜色和法线延续至下一截，石阶边沿仍保留明暗层次。
    const diff=(a,b)=>[a[0]-b[0],a[1]-b[1],(a[2]-b[2])/K];
    for(let i=0;i<n;i++){
      const A=ribs[i],L=ribs[(i+n-1)%n].points,R=ribs[(i+1)%n].points;
      // 岩唇外壁也按同一剖面传递明暗。浪痕上方保留盐白积层，
      // 下凹的潮线偏冷，避免从门后看见原来一排黄黑三角拼面。
      const west=ribs[(i+n-1)%n].rim,east=ribs[(i+1)%n].rim;
      A.outer=A.rim.map((p,j)=>{
        const along=diff(east[j],west[j]);
        const wall=diff(A.rim[min(j+1,A.rim.length-1)],A.rim[max(0,j-1)]);
        const [x,y,z]=norm(...cross(wall,along));
        const a=A.a,splash=clamp((wl+.38-p[2])*.991);
        const N=norm(x+.213*cos(a),y+.213*sin(a),z+.07);
        const fossil=mix(rock[min(j,rock.length-1)],marine?'#638983':'#716f65',.093+.123*H(i,27));
        const shade=.917+.074*H(i,55)+.057*sin(7*a-j)+.068*cos(31*a+j*.414);
        const color=mix(fossil,'#50636a',splash*(marine?.211:.383));
        return {p,n:N,c:tone(color,shade*(j===3?.873:j===5?.829:1))};
      });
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
        const a=A.outer[j],b=B.outer[j],c=B.outer[j+1],d=A.outer[j+1];
        tri(m,a,b,c,M.rock);
        tri(m,a,c,d,M.rock);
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
          if(head>1.892&&i%(marine?11:26)===2)coral(m,p,1553+i,min(head*.371,.903));
          else if(pool<.261&&head>.92)ribbonGrass(m,p,min(head*.83,2.46),i*3+93,true);
          const layer=pool<.37?2:4+Math.floor(H(i,108)*4);
          const q=mid(A.points[layer],B.points[layer]),space=wl-q[2];
          const bloom=marine?.286+.218*sin(i*.271)+.141*cos(i*.398):.541+.237*sin(i*.271)+.138*cos(i*.398);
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
  // 硬骨盘从短柄舒展成杯。上下两面闭合在同一圈浅色生长缘，叶缘高度沿一条曲线连续变化。
  function scrollCoral(m,base,az,s,seed,col){
    // 放射纹与唇边保留完整色阶。短卷叶按弧长采样，小叶下面不再多设一圈暗棱。
    const n=s<.421?15:s<.638?18:22,tip=mix(col,'#f8ecc5',.761),ink=mix(col,'#454056',.417);
    const hub={p:base,n:norm(-.346*cos(az),-.346*sin(az),1),c:ink};
    const arc=.937+.316*H(seed,17),alpha=az+(H(seed,39)-.5)*.439;
    let prev;
    for(let i=0;i<=n;i++){
      const t=i/n,a=alpha+(2*t-1)*arc,x=cos(a),y=sin(a),w=sin(t*Math.PI);
      const bow=.19*sin(a*3.276+seed)+.087*sin(7.937*a-seed)+.038*cos(a*15.713);
      const d=s*(.736+.253*w+.119*sin(5*a+seed)+.046*cos(11*a-seed));
      const h=u=>s*u*(.343+bow+u*(.361+.141*sin(5*a+seed))+.086*sin(u*4.178));
      const ring=(u,z,N,paint)=>({p:xyz(base,a,d*u,h(u)+z*s),n:norm(x*N[0],y*N[0],N[1]),c:paint});
      const line=[ring(.436,.026,[-.116,1],tone(col,.823+.054*cos(i*2.672))),
        ring(.821,.015,[-.258,1],col),ring(.966,.006,[-.305,1],mix(col,tip,.69)),
        ring(1,-.038,[.66,.521],tip),ring(.977,-.117,[.919,-.433],tone(col,.927))];
      if(s>.538)line.push(ring(.679,-.139,[.127,-1],ink));
      if(prev){
        tri(m,hub,prev[0],line[0],M.flat);
        for(let j=1;j<line.length;j++){
          tri(m,prev[j-1],prev[j],line[j],M.flat);tri(m,prev[j-1],line[j],line[j-1],M.flat);
        }
        tri(m,hub,line.at(-1),prev.at(-1),M.flat);
      }
      if(!i||i===n)for(let j=1;j<line.length;j++)tri(m,hub,line[j-1],line[j],M.flat);
      prev=line;
    }
  }
  // 礁洞由外环和内环间的石灰岩脊长期冲刷形成。直接在洄游线的极坐标系内取断面，
  // 沿水流留下前后贯通、底部通沙的拱洞。两端根基伸进海床，生物随岩面在不同深度附着。
  // 悬垂的杯珊瑚从穹顶向下开，杯心暗，卷口接到蓝色环境光。只在岩檐两肩生长。
  function grottoCups(m,node,seed){
    const {p,n}=node,w=m.sway,A=norm(...cross(abs(n[2])>.927?[1,0,0]:[0,0,1],n)),B=cross(n,A);
    const tint=seed%3===1?'#a06e78':'#c2744c';
    const edge=mix(tint,'#ffc98a',.697);
    const normal=(a,r,h)=>norm(...n.map((v,i)=>v*h+(cos(a)*A[i]+sin(a)*B[i])*r));
    const offset=(q,v,d)=>add(q,v[0]*d,v[1]*d,v[2]*d*K);
    m.sway=.001;
    const count=seed%2?3:4;
    for(let i=0;i<count;i++){
      const a=2.4*i+seed,r=.033+.036*H(seed,i),height=.081+.071*H(seed,i+43);
      const lean=normal(a,i?.44:.131,1);
      const start=offset(p,n,-.028),end=offset(p,lean,height),base=offset(start,normal(a,1,0),r*.514);
      const lip=offset(end,normal(a,1,0),r*.472);
      let prev;
      for(const [j,[d,t,c,slope]]of [[.447,0,tone(tint,.62),-.317],[1,.822,tint,-.402],
          [.981,1,edge,.320],[.483,.927,tone(tint,.77),.914]].entries()){
        const ring=[];
        for(let b=0;b<7;b++){
          const angle=TAU*b/7+a,radial=normal(angle,1,0);
          const wave=.122*sin(angle*3+seed)+.062*cos(angle*5+i),point=mid(base,lip,t+wave*.14);
          ring.push({p:offset(point,radial,r*d*(1+wave)),n:normal(angle,j===3?-.8:1,slope),
            c:tone(c,b%3===0?.93:1.054)});
        }
        if(prev)strip(m,prev,ring,M.flat);
        prev=ring;
      }
      const bud={p:mid(base,lip,.717),n:lean,c:tone(tint,.387)};
      for(let j=0;j<7;j++)tri(m,prev[j],prev[(j+1)%7],bud,M.flat);
    }
    m.sway=w;
  }
  function grotto(m,center,floor,wl){
    const origin=[...center,0],base=-1.723,n=90,k=48;
    const palette=['#2d4961','#365d64','#487077','#678983','#809b8a','#b4b07e'];
    const point=(i,j)=>{
      const s=lerp(-3.89,3.54,i/n),a=base+s/3.42,t=j*TAU/k;
      const joint=.154*cos(2.659*s-.381)+.073*sin(7.513*s)+.052*sin(17*s+t);
      const score=.956+.038*sin(13*t+s)+.086*cos(s*5.15+t);
      const side=s<0?-1:1,centerline=3.382+.064*sin(s*1.88);
      const w=.609+.131*sin(s*2-.73)+.048*sin(9*t+s*.483);
      let r=centerline+w*cos(t)*score+.066*sin(t*7+s);
      const bearing=a+side*joint*.016+.023*sin(t*4+s);
      let q=xyz(origin,bearing,r);
      const sand=floor(q[0],q[1]);
      const opening=clamp(1.26-(abs(s-.056+joint*.311)/(side<0?1.604:1.832))**2.37);
      const vault=lerp(sand-.863,-2.605+.547*joint,opening);
      const summit=-1.071+.357*sin(3.8*s+1.1)+.31*cos(6*s)+.56*joint;
      const cap=lerp(min(wl-.372,summit),sand-.689,clamp((abs(s+.175)-2.666)/.972)**2);
      const rise=.5+.5*sin(t),height=lerp(vault,cap,rise)+.049*sin(s*19+5*t);
      // 在近砂层拓宽崩蚀的岩脚。洞心仍可整段潜过，浅色沉积顺岩面起伏。
      const ledge=clamp(1.-opening*2.411)*clamp((cap-sand)*.581);
      const foot=clamp(1-(height-sand)/1.722);
      const stripe=.493+.208*sin(s*11.17+.63*cos(t*3))+.197*cos(5*s+2*t)+.081*sin(21*s);
      if(ledge>0&&foot>0){
        // 碎礁堆在背流的外沿，内弯急流冲刷到岩脚，给贴底寻岸留出一道深槽。
        r+=ledge*foot*cos(t)*clamp(.393+1.348*cos(t))*(.087+.191*stripe);
        q=xyz(origin,bearing,r);
      }
      const tone=clamp(.083+.68*rise+.129*joint+.103*sin(2.145*s+3*t));
      const f=tone*(palette.length-1),l=min(palette.length-2,Math.floor(f));
      q[2]=height;
      const baseHue=mix(palette[l],palette[l+1],f-l);
      const salt=clamp(.832-abs(height-sand-.784*stripe)*.911)*ledge;
      return {p:q,c:mix(baseHue,'#8da993',salt*.526),r,t,a};
    };
    // 两组相邻断面共同决定法线。波纹随岩层延续，弱化原来每个小三角面独立着色的折线。
    const grid=Array.from({length:n+1},(_,i)=>Array.from({length:k},(_,j)=>point(i,j)));
    const difference=(L,R)=>[R[0]-L[0],R[1]-L[1],(R[2]-L[2])/K];
    for(let i=0;i<=n;i++){
      const ring=grid[i],left=grid[max(0,i-1)],right=grid[min(n,i+1)];
      for(let j=0;j<k;j++){
        const e=ring[j],{a,t}=e,radial=[cos(a)*cos(t),sin(a)*cos(t),sin(t)];
        const U=difference(left[j].p,right[j].p),V=difference(ring[(j+k-1)%k].p,ring[(j+1)%k].p);
        const v=norm(...cross(U,V)),s=v[0]*radial[0]+v[1]*radial[1]+v[2]*radial[2];
        e.n=norm(...v.map((x,n)=>x*(s<-.106?-1:1)+radial[n]*.439));
      }
    }
    for(let i=1;i<=n;i++)for(let j=0;j<k;j++){
      const next=(j+1)%k,A=grid[i-1][j],B=grid[i][j],C=grid[i][next],D=grid[i-1][next];
      tri(m,A,B,C,M.rock);
      tri(m,A,C,D,M.rock);
    }
    // 两边洞脚落下的碎礁沿流向变小。外侧留给穿行的海龟，宽口内侧是鲷群的通道。
    for(const [row,face,amount] of [[12,30,4],[22,30,6],[18,42,3],[73,30,5],[81,29,3],[78,42,4]]){
      const node=grid[row][face],side=cos(node.t)<0?-1:1;
      const palette=side<0?['#355461','#587778','#66837d','#839776']:['#434f62','#746963','#896c59','#a1896e'];
      for(let j=0;j<amount;j++){
        const sd=100*row+face+j*33,d=j/amount,az=node.a-.076+d*.197;
        const radius=node.r+side*(.107+.134*H(sd,31));
        const q=xyz(origin,az,radius),r=(.173+.124*H(sd,75))*(1-.57*d);
        q[2]=floor(q[0],q[1])-.376*r;
        stone(m,q,r,r*(1.314+.611*H(sd,9)),sd,palette,'chips',M.rock,.843);
      }
    }
    // 取真正生成过的顶点，附着器一端穿入石内，另一端接到生物基部。支持枝从侧壁伸向水流。
    const swing=m.sway;
    const bond=(node,R,target,hue)=>{
      const {p,n}=node,r=max(.023,min(.117,R*.276));
      const u=norm(...cross(abs(n[2])>.927?[1,0,0]:[0,0,1],n)),v=cross(n,u);
      const dark=mix(node.c,hue,.141),soft=mix(node.c,hue,.587);
      let last;
      m.sway=.0001;
      const sides=r<.081?6:r<.113?8:10;
      for(let j=0;j<=sides;j++){
        const t=j*TAU/sides,tilt=t+node.a;
        const radial=n.map((_,k)=>u[k]*cos(t)+v[k]*sin(t));
        const span=r*(1+.128*cos(3*tilt)+.213*sin(5*tilt));
        const line=(a,d,s,tint)=>{
          const b=radial.map((x,k)=>x*span*a+d*r*n[k]);
          return {p:add(p,b[0],b[1],b[2]*K),n:norm(...n.map((x,k)=>x+radial[k]*s)),c:tint};
        };
        const strip=[line(1.419,-.46,.734,dark),line(.982,-.017,.531,node.c),line(.571,.222,.259,soft)];
        if(last){
          for(let k=0;k<2;k++){
            tri(m,last[k],last[k+1],strip[k],M.flat);
            tri(m,last[k+1],strip[k+1],strip[k],M.flat);
          }
          tri(m,last[2],strip[2],{p:target,n,c:hue},M.flat);
        }
        last=strip;
      }
      m.sway=swing;
    };
    for(const [i,j]of [[27,30],[28,31],[31,37],[34,32],[47,34],[48,35],[52,38],[57,29],[59,36],[61,34],[64,31]]){
      const e=grid[i][j];
      if(e.p[2]-floor(...e.p)>.791&&e.r>2.81&&e.r<3.875)grottoCups(m,e,17*i+j);
    }
    // 浪涌直冲的冠顶只留下低矮生长点。深槽两肩长出层层向光的叶状珊瑚。
    for(let i=0;i<23;i++){
      const row=6+Math.floor(H(i,941)*33),sample=grid[row*2][12+Math.floor(H(i,781)*3)*2];
      const s=min(.137+.301*H(i,673),(wl-sample.p[2])*.397);
      if(s>.141){
        const root=add(sample.p,0,0,.017);
        bond(sample,s,root,'#886873');
        coral(m,root,1732+i,s);
      }
    }
    // 洞壁交错的海扇、杯状群和伞盘不沿圆周排成一圈。向水道生长时限定壳体到洄游带的距离。
    for(const [row,face,hue] of [[8,10,'#da7965'],[11,13,'#a776b0'],[10,1,'#bda075'],
      [15,12,'#d88950'],[15,2,'#bd9963'],[30,10,'#80b8a5'],[33,12,'#de7a67'],[37,9,'#ac83a4'],[36,1,'#72ab9b']]){
      const N=3+Math.floor(H(row,face)*5);
      for(let j=0;j<N;j++){
        const seed=382+row*57+j,q0=grid[2*(row+j%3-1)][(2*(face+j))%k],p=q0.p;
        const outward=cos(q0.t)>0,az=q0.a+(outward?0:Math.PI);
        const room=wl-p[2],width=outward?4.284-q0.r:q0.r-2.441;
        if(p[2]<floor(p[0],p[1])+.319||room<.512||width<.153)continue;
        const span=min(width,.317+H(j,seed)*.368);
        const root=xyz(p,az,.021,.029);
        bond(q0,span,root,hue);
        m.sway=.0001;
        if(j===1&&room>1.36){
          seaFan(m,root,az,min(.643,room*.407),seed,tone(hue,1.077),true);
        }else if(j===2&&room>1.23){
          anemone(m,root,az,min(span*1.086,room*.59),seed,hue);
        }else{
          scrollCoral(m,root,az,span*.864,seed,hue);
        }
        m.sway=swing;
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
    // 顺泥沟分成几丛。南边近岸有一处落叶窝，中间的浅沙露出来，主水道在两丛间拐弯。
    const hollows=[[-2.021,3.121,4,.806,1.382],[1.433,4.302,2,.529,.858],
      [2.211,.961,4,1.035,2.284],[-2.491,-1.617,3,.687,2.212],[3.477,-3.182,2,.583,1.517]];
    for(const [i,[dx,dy,count,r,h]] of hollows.entries()){
      const sd=321+i*71;
      for(let k=0;k<count;k++){
        const angle=2.4*k+sd,space=r*Math.sqrt(k/count),x=cx+dx+.862*space*cos(angle),y=cy+dy+space*sin(angle);
        const z=floor(x,y),depth=wl-z;
        if(depth<.63)continue;
        const q=[x,y,z],top=min(depth*.684,h*(.646+.613*H(sd,k)));
        lakeRibbon(m,q,top,sd+k,cold);
        const old=m.sway;
        m.sway=.001;
        const lot=i===0||season==='autumn'?6:2;
        for(let j=0;j<lot;j++){
          const off=xyz(q,angle+j*2.397,.116+.743*H(sd+k,j+37));
          off[2]=floor(off[0],off[1]);
          if(off[2]<wl-.48)marshLitter(m,off,angle+.214*j,.121+.113*H(j,k+sd),sd+k*8+j,floor,season==='autumn');
        }
        m.sway=old;
      }
    }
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
  // 潜水口往外看是两丛不同年龄的礁柱。潮水冲出的斜面逐渐接到海砂中。
  // 基部是可碰撞的石灰岩，羽扇和摆动的带草按软体生物画。中央留出回游和潜泳水道。
  function coralBanks(m,floor,wl){
    const banks=[
      [8.733,37.117,.978,2.463,-.341,90],[7.556,36.283,.793,1.768,.216,52],
      [9.167,38.084,.712,1.429,.712,65],[9.445,40.298,.663,1.537,.659,101],
      [14.761,44.497,.856,2.026,-1.44,16],[15.88,44.854,.603,1.348,-1.994,87],
      [13.386,45.516,.564,1.021,-1.86,45],
      [3.831,22.987,1.102,2.525,.475,33],[6.24,31.764,.912,1.431,-.266,42],
      [17.981,3.77,.91,2.884,1.662,18],[25.384,3.692,.842,2.451,2.367,46],
      [31.799,42.845,.714,.956,-1.543,114],[36.861,40.524,.66,.661,-2.118,63]
    ];
    const colors=['#ed9064','#c2726b','#58a397','#dfa955','#9a86b1'];
    const old=m.sway;
    for(const [u,v,r,h,az,seed] of banks){
      const z=floor(u,v),head=wl-z;
      if(head<h+.41)continue;
      const col=colors[seed%5],warm=colors[(seed+3)%5];
      const origin=[u,v,z],n=11;
      let last;
      const stem=t=>xyz(origin,az+.316,r*(.21*t-.113*sin(4.271*t)),t*h);
      // 靠水流的一侧凹入，背水侧堆砌层板。顶端从同一截面抽出花枝。
      m.sway=0;
      for(const [j,[t,span,slope]]of [[-.662,.931,-.217],[.149,1.064,-.063],[.376,.81,.572],
        [.507,.734,-.344],[.598,.917,.029],[.787,.74,.17],[.941,.456,.814],[1.03,.124,.992]].entries()){
        const root=stem(t),row=[];
        for(let i=0;i<n;i++){
          const a=az+i*TAU/n,w=span*(.863+.226*H(seed,i)+.091*sin(a*3.423+seed+t));
          const p=xyz(root,a,r*w,h*span*(.081*cos(2*a+t*1.112)+.137*(H(seed+7,i)-.52)));
          if(j===0)p[2]=min(floor(p[0],p[1])-.312,p[2]);
          const cold=mix('#253d56','#4c777c',.16+.217*t+.37*H(i,seed));
          const hue=mix(cold,'#99b094',clamp(slope*.717+.25*H(j,i)));
          const axis=norm(cos(a),sin(a),slope*1.9);
          const A={p,n:axis,c:hue};row.push(A);
        }
        if(last)for(let k=0;k<n;k++){
          const f=(k+1)%n;
          tri(m,last[k],last[f],row[f],M.rock);tri(m,last[k],row[f],row[k],M.rock);
        }
        if(j===7)for(let i=0;i<n;i++)
          tri(m,row[i],row[(i+1)%n],{p:root,n:[0,0,1],c:row[i].c},M.rock);
        last=row;
      }
      const tip=stem(1.027);
      m.sway=.0001;
      const span=min(r*1.21,(head-h-.27)*.413);
      if(span>.17)seaFan(m,tip,az+.621,span,seed,col);
      for(let i=0;i<3;i++){
        const a=az+(i-1)*1.682,t=.298+.243*i,s=r*(.797-.07*i);
        const base=xyz(stem(t),a,s*.673);
        if(i===0)scrollCoral(m,base,a,s*1.201,seed+i,warm);
        else reefShelf(m,base,a,s*1.154,seed+i);
      }
      const q=xyz(origin,az+1.99,r*1.033);q[2]=floor(q[0],q[1])-.049;
      ribbonGrass(m,q,min((wl-q[2])*.848,h*1.614),1488+seed,true);
      const p=xyz(origin,az-.715,r*1.146);p[2]=floor(p[0],p[1])-.063;
      anemone(m,p,az,.607*r,seed,warm);
    }
    m.sway=old;
  }
  // 浅水带的贝砂。沿南湾的斜坡和北洞两肩留下断续冲痕，错开拱洞、游线和原有的底栖动物。
  // 壳缘逐点顺着海床三角面落下，根部埋进土里。软草沿叶尖轻摆，碎壳不增加硬碰撞。
  function shellBanks(m,floor){
    const old=m.sway;
    m.sway=.0001;
    function settle(begin){
      // 相邻面共享坐标，坡度只在同一个落点求一次，壳缘两面的法线分别贴坡。
      const p=m.p,n=m.n,bed=new Map();
      for(let i=3*begin;i<p.length;i+=3){
        const x=p[i],y=p[i+1];
        let h=bed.get(x);
        if(!h||h.y!==y){
          h={y,z:floor(x,y),dx:floor(x+.06,y)-floor(x-.06,y),dy:floor(x,y+.06)-floor(x,y-.06)};
          bed.set(x,h);
        }
        p[i+2]+=h.z;
        const nx=n[i]-n[i+2]*h.dx/(.12*K),ny=n[i+1]-n[i+2]*h.dy/(.12*K);
        const s=1/hypot(nx,ny,n[i+2]);
        n[i]=nx*s;n[i+1]=ny*s;n[i+2]*=s;
      }
    }
    // 砂纹直接晕染在原海床上，保留同一套折光、细砂与潮纹。沿水流轻提浅岸，背流处略暗。
    const bed=m.globeLayers?.wet?.[0],bars=[
      [11.61,37.61,.61,1.93],[13.84,38.91,.48,2.07],[15.09,40.63,.61,1.53],[12.39,43.01,-.269,1.25],
      [6.73,13.18,-.33,1.89],[11.24,12.89,.58,1.34],[13.66,7.28,-.98,1.57],
      [4.84,8.09,-1.07,1.49],[11.41,4.15,.09,1.42]
    ].map(([x,y,a,l])=>[x,y,cos(a),sin(a),l]);
    if(bed)for(let i=bed[0];i<bed[1];i++){
      const j=i*3,x=m.p[j],y=m.p[j+1];
      if(m.m[i]!==M.soil||m.p[j+2]>-.78||x<3||x>18||y>16&&y<35)continue;
      let tint=0;
      for(const [u,v,c,s,l]of bars){
        const a=x-u,b=y-v;
        if(abs(a)>2.45||abs(b)>2.45)continue;
        const d=(a*c+b*s)/l,h=b*c-a*s-.25*d*d;
        const width=1-d*d-h*h*.673;
        if(width>0)tint+=width*width*(.046-.223*h);
      }
      tint=max(-.105,min(.105,tint));
      for(let k=0;k<3;k++)m.c[j+k]=min(1,m.c[j+k]*(1+tint*(1.225-.294*k)));
    }
    // 破碎的钙质薄片，一面较陡，磨平的边缘只露出几粒。亮壳集中在两处，别处以青灰过渡。
    function chip(p,a,r,sd){
      const c=mix('#8fa492',sd%3?'#d9be94':'#ba9181',.38+.61*H(sd,17));
      const at=(x,y,h)=>xyz(p,a,r*x,h,r*y);
      const A=at(-.36,-.05,.69*r),B=at(.32,.04,.53*r),base=[];
      for(let i=0;i<6;i++){
        const t=TAU*i/6,d=.78+.34*H(sd,i);
        base.push(at(cos(t)*d,sin(t)*d*.63,-.048));
      }
      for(let i=0;i<6;i++){
        const edge=base[(i+1)%6];
        m.tri(base[i],edge,i>=1&&i<=3?A:B,tone(c,.721+.264*H(sd,i+6)),M.flat);
      }
      m.tri(base[1],A,B,c,M.flat);
      m.tri(base[4],B,A,c,M.flat);
    }
    for(const [x,y,a,s,seed] of [
      [11.11,38.29,.72,.312,39],[13.89,39.62,.43,.393,16],[12.6,43.39,-.32,.285,11],
      [15.43,39.61,.66,.24,26],[16.84,43.69,-.8,.232,4],
      [7.15,13.58,-.36,.379,44],[11.69,12.6,.51,.287,21],
      [14.13,6.68,-.93,.313,32],[11.61,4.77,.25,.295,24],[5.09,8.93,-1.22,.263,27]
    ]){
      const begin=m.w.length,p=[x,y,-.063*s];
      shell(m,p,s,seed);
      // 细窄的生长带沿铰合部向外扩散，在壳缘内侧收出一圈淡赭，保留原扇肋的明暗。
      const hinge=xyz(p,seed*2.39996,-.319*s),reach=s*(H(seed,13)>.32?1.08:.931);
      for(let i=3*begin;i<m.p.length;i+=3){
        if(m.n[i+2]<.18)continue;
        const t=hypot(m.p[i]-hinge[0],m.p[i+1]-hinge[1])/reach;
        const band=clamp(1-abs(t-.846)/.105),edge=clamp(1-abs(t-.955)/.061);
        for(let k=0;k<3;k++)m.c[i+k]=min(1,m.c[i+k]*(1-band*(.094+.072*k)+.087*edge));
      }
      for(let j=0;j<4;j++){
        const d=(j%2?1:-1)*(.328+.38*s+.32*(j>>1));
        const q=xyz([x,y,0],a,d,0,.3*(H(seed,j)-.5));
        chip(q,a+(H(j,seed)-.5)*1.72,(.073+.55*s)*(.53+.346*H(seed,j+7)-.081*j),seed*7+j);
      }
      settle(begin);
    }
    // 贴底的海藻比上方的长带草宽短，留出孔道中间的水光。
    for(const [x,y,s,sd] of [
      [10.76,38.24,.83,2],[13.64,39.26,1.12,3],[12.42,43.82,.81,4],[16.96,43.41,.69,5],
      [7.49,13.91,.93,6],[8.08,12.48,.81,7],[11.96,12.33,.84,8],
      [14.49,6.89,1.01,9],[6.04,7.12,.91,10],[11.29,4.58,.73,11]
    ]){
      // 根盘外缘埋入砂里，每片短叶从同一个露出砂面的芽心长出。
      const begin=m.w.length,p=[x,y,.052*s];
      for(let i=0;i<5;i++){
        const a=sd+TAU*i/5,b=sd+TAU*(i+1)/5;
        const A=xyz(p,a,s*.046,-.015),B=xyz(p,b,s*.046,-.015);
        const c=mix('#335f51','#53865c',H(sd,i));
        m.tri(A,B,p,c,M.leaf);
        m.quad(xyz(p,a,s*.082,-.153),xyz(p,b,s*.082,-.153),B,A,tone(c,.74),M.leaf);
      }
      for(let i=0;i<6;i++){
        const a=sd+i*2.417,r=H(sd+11,i);
        const c=mix('#376e66',sd%3?'#95b974':'#62ae9e',.26+.739*H(i,sd+21));
        blade(m,p,a,s*(.117+.247*r),s*(.657-.381*r)-.085,s*(.042+.048*r),.124*s,c);
      }
      flex(m,begin,p,.38*s,.063);
      settle(begin);
    }
    m.sway=old;
  }
  function dive(m,id,{center,floor,inside,wl,radius,season='summer',snowy=false}){
    if(id!=='lake'){
      const rim=m.w.length;
      fringeReef(m,id,wl,radius,floor,center);
      // 天然礁环属于海床实景；水晶球单独收矮背向海水的一层，给原来的鱼道让出视线。
      const wet=m.globeLayers?.wet||[[0,-1]];
      wet[wet.length-1][1]=rim;
      wet.push([rim,m.w.length,2],[m.w.length,-1]);
      m.globeLayers={wet};
    }
    const [cx,cy]=center,marine=id!=='lake',cold=!marine&&(season==='winter'||snowy);
    if(id==='sea'){grotto(m,center,floor,wl);coralBanks(m,floor,wl);}
    else if(id==='lake')submergedRoots(m,center,floor,wl,cold?'winter':season);
    else if(id==='beach')tidalBars(m,center,floor,wl,inside);
    // 盐水峡口两缘生境不同。湖里的浅草带沿泥沟走，见 submergedRoots。
    if(marine)for(let i=0;i<13;i++){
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
    if(id==='sea')shellBanks(m,floor);
  }
  // 只有动态层取玩家的工艺记录。远处只保留外景，室内的小件按可见状态复用。
  // 正在走进门和刚出门时各有一次远景，细节不能让门户背面的远景重新造一遍工坊。
  const samples={forest:pressedLeaves,jungle:orchidBloom,savanna:waterTokens,desert:slips,lake:bayRoots,beach:saltHarvest,sea:mend,mountain:millLoad,
    snow:cabinTea,antarctic:polarFlags,academy:orbits};
  function hearth(m,s,o,far){
    if(!far){
      cinders(m,[2.397,-.105,1.687],o.t);
      hearthVapour(m,o,[2.129,-.502,4.642],.786);
    }
  }
  const kinetic={jungle:orchidDrop,savanna:roofRain,desert:pennants,
    forest:hearth,sea:sailAtReef,snow:teaSteam};
  const alwaysMoving={mountain:true,lake:true};
  // 与树下拾柴共用同一个时间判定。休眠后再次打开、重访和暂停时，近景与提示均直接取现有记录。
  const bareTree=(id,i,now=Date.now())=>now-(PP.G?.save?.econ?.branchTimes?.[id+'.'+i]||0)<1800000;
  // 风折的枝干沿年节分叉。母枝、侧枝与断口在掌中和落地时共用，左右手从同一段取锥度。
  const twigBark=sp=>sp==='birch'?'#85685e':sp==='cactus'?'#855342':'#684737';
  const twigForms=Array.from({length:7},(_,kind)=>{
    const s=kind%2?-1:1,k=kind+153,a=H(k,1),b=H(k,2),c=H(k,3);
    // x 贴着主枝，y 指向树心。z 是沿等比例空间测量的高差，粗端和次枝最外一点着地。
    const points=[[-.482-.076*a,s*(.03+.061*b),-.009],[-.103-.063*b,s*(.031-.068*a),.007+.026*a],
      [.326+.068*c,-s*(.026+.101*c),-.021],[.434+.087*a,s*(.051-.149*c),-.041],
      [.093+.044*b,s*(.091+.068*c),.01+.062*b],[.228+.081*a,s*(.196+.081*c),-.033],
      [.361+.077*a,s*(.231+.068*c),-.049],[-.447+.016*a,-s*(.019+.056*b),.017+.033*c],
      [-.386-.057*a,-s*(.139+.097*b),.052+.086*c],[.376+.013*a,-s*(.17+.057*c),.024+.037*a],
      [-.531-.077*a,s*(.028+.03*b),-.003]];
    const runs=[
      [[0,1,2,3],[.049,.039,.022,.008]],
      [[1,4,5,6],[.025,.018,.011,.004]],
      [[0,10],[.037,.009],'#bd905a']
    ];
    if(kind%3!==1)runs.push([[0,7,8],[.026,.018,.007]]);
    if(kind%3!==0)runs.push([[2,9],[.018,.006]]);
    const links=[];
    for(const [chain,r] of runs)for(let i=1;i<chain.length;i++)links.push([chain[i-1],chain[i],r[i-1],r[i]]);
    return {points,links,runs,bark:twigBark,kind};
  });
  const twigModel=twigForms[0],twigForm=k=>twigForms[k]||twigModel;
  function woodSpot(id,i,tree,floor){
    if(!tree)return null;
    const [x,y,sp]=tree,seed=i*331+id.length*37;
    const base=[x,y,0],wet=PP.DEST.B[id].wl,sites=PP.FIELDWORK?.sites?.(id)||[];
    const near=sp==='cactus'?.838:sp==='shroom'?.987:sp==='birch'?1.251:1.458;
    const angle=Math.atan2(43.5-y,24-x)+.864*(H(seed,8)-.5);
    const variant=Math.floor(H(seed,41)*twigForms.length);
    const model=twigForm(variant),active=new Set(model.runs.flatMap(l=>l[0]));
    const neighbours=PP.DEST.trees(id).filter(([u,v])=>hypot(x-u,y-v)<3.764&&hypot(x-u,y-v)>.02);
    let best=null,value=-Infinity;
    for(let k=0;k<8;k++){
      const a=angle+2.4*k,q=xyz(base,a,near+.078*H(k,seed));
      if(id==='forest'&&abs(q[0]-20.364)<2.47&&abs(q[1]-34.515)<3.09)continue;
      if(!PP.DEST.inside(q[0],q[1],.759,id)||atCraft(sites,q[0],q[1],.63)||wet!=null&&floor(...q)<wet+.21)continue;
      const turn=a+.743*(H(seed,k+25)-.5);
      const center=[q[0],q[1],floor(q[0],q[1])+.152];
      const points=model.points.map(([l,d,h])=>{
        const p=xyz(q,turn,-d,0,l);
        p[2]=floor(p[0],p[1])+.152+K*h;
        return p;
      });
      if(points.some(([u,v,z])=>wet!=null&&z<wet+.067||!PP.DEST.inside(u,v,.08,id)||hypot(x-u,y-v)>2.099))continue;
      // 树脚陡坡和朝着另一株干身的窄缝优先让开，采集仍绑在原拾取号上。
      let slope=0,gap=2;
      for(const idx of active){
        const [u,v,z]=points[idx];
        slope=max(slope,abs(z-center[2]-K*model.points[idx][2]));
        gap=min(gap,hypot(u-x,v-y));
        for(const other of neighbours)gap=min(gap,hypot(u-other[0],v-other[1]));
      }
      const score=min(.03,gap-near+.174)-max(0,slope-.137)-k*.069;
      if(score>value){
        best={id,i,sp,variant,points,center};
        value=score;
      }
      if(score>.009)break;
    }
    return best;
  }
  function twigs(m,id,i,tree,floor){
    const data=woodSpot(id,i,tree,floor);
    if(!data)return;
    const form=twigForm(data.variant),skin=twigBark(data.sp);
    for(const [chain,r,breakage] of form.runs){
      const trace=chain.map((j,k)=>{
        const col=breakage||mix(skin,'#b89767',k*.061);
        return [...data.points[j],r[k],col];
      });
      tube(m,trace,skin,M.bark,r[0]>.04?7:5,.061,true);
    }
  }
  function firewood(m,id,pk,o){
    // 门槛两边用同一个观察距离。viewer 只有投影位置，不会启动拾柴动作。
    const q=o.player||o.viewer;if(!q||!o.floor||!PP.g3.detail)return;
    const trees=PP.DEST.trees(id),now=Date.now();
    for(let i=0;i<trees.length;i++){
      const tree=trees[i],dx=tree[0]-q.u,dy=tree[1]-q.v;
      const act=o.gather;
      const lifting=act&&act.id===id&&act.i===i&&o.t*1000-act.t0<act.hit*act.dur;
      if(dx*dx+dy*dy>64||(!lifting&&bareTree(id,i,now)))continue;
      const key='twig/'+id+'/'+i+'/'+tree.join('/');
      PP.g3.detail(m,key,piece=>twigs(piece,id,i,tree,o.floor),pk.tree+i);
    }
  }
  function motion(m,id,at,z,pk,o){
    firewood(m,id,pk,o);
    const show=samples[id],move=kinetic[id];
    const demo=benchMoves[id];
    if(!show&&!move&&!demo)return;
    const player=o.player||o.viewer,far=player?hypot(player.u-at.u,player.v-at.v)>18:!!o.remote;
    const s=PP.FIELDWORK.state(id,Date.now(),PP.G?.save?.econ?.fieldwork||{});
    if(!s)return;
    const {ox,oy,oz,pick,sway}=m,x=ox+at.u,y=oy+at.v,h=oz+z;
    if(show&&!far){
      // 只保留画面本身所需的几种组合，不能按帧号或动作次数把缓存撑满。
      const key=['wild',id,x,y,h,s.a.join(''),s.grown?.join(''),s.key,s.code,!!s.done,s.count,s.pours,s.load].join('/');
      const make=piece=>show(piece.at(x,y,h),s);
      if(PP.g3.detail)PP.g3.detail(m,key,make,pk.lmk);
      else make(m.pk(pk.lmk));
    }
    if(move)move(m.at(x,y,h).pk(pk.lmk),s,o,far);
    if(demo){
      // 熏房的火、帆尾和茶汽独立更新。其余工具停手后落到固定形状，
      // 使用小件缓存，让镜头转开再转回来时不用每帧重算书页、吊桶和陶轮。
      const live=alwaysMoving[id],a=!far&&!live?current(id):null;
      if(a?.t===1&&PP.g3.detail){
        const frame=id==='academy'?(s.key+a.step)%4:0;
        const key=['tool',id,x,y,h,frame].join('/');
        PP.g3.detail(m,key,piece=>demo(piece.at(x,y,h),s,o,false),pk.lmk);
      }else if(live||!far)demo(m.at(x,y,h).pk(pk.lmk),s,o,far);
    }
    m.at(ox,oy,oz).pk(pick);
    m.sway=sway;
  }
  // 两张蜡纸分别收阳坡与林下的拓印。空框保留种子轮廓，补种会覆盖原来的标本。
  function pressedLeaves(m,s){
    for(const j of [1,2]){
      const x=-2.865+.687*(j-1),y=-2.583,h=4.903;
      const kind=s.a[j]||s.grown?.[j];
      m.box(x-.328,y-.059,h-.976,x+.328,y,h+.976,'#68462d',M.plank);
      m.box(x-.283,y+.005,h-.851,x+.283,y+.02,h+.851,j===1?'#dfc492':'#d5c59c',M.cloth);
      const P=[x,y+.038,h-.571],ink=kind?'#476044':'#ac8056';
      m.disc(x,y+.039,h+.78,.028,'v',brass,M.metal,7);
      if(kind===2){
        const p=a=>add(P,.137*a*a-.048,0,a*1.228);
        tube(m,[0,.45,.79,1].map(t=>[...p(t),.016-.012*t]),ink,M.leaf,4);
        for(let i=0;i<6;i++)for(const sg of [-1,1]){
          const t=.12+.143*i,q=p(t);
          // 叶片贴在纸面上，叶轴向外弯。
          const tip=add(q,sg*(.193-.105*t),.005,.241),a=add(q,.017,0,.184);
          m.tri(q,tip,a,i%2?'#708250':'#506246',M.flat);
          m.tri(q,tip,add(tip,-sg*.06,.002,-.14),'#495f3a',M.flat);
        }
      }else if(kind===1){
        const p=t=>add(P,.102*sin(t*3)-.038,0,t*1.173);
        tube(m,[0,.44,.83,1].map(t=>[...p(t),.016-.011*t]),ink,M.leaf,4);
        for(let i=0;i<5;i++){
          const d=i%2?1:-1,q=p(.073+i*.135);
          const tip=add(q,d*(d===1?.146:.234),.014,.355);
          for(const sg of [-1,1]){
            const a=add(mid(q,tip),sg*.063,0,-sg*.11*d);
            m.tri(q,a,tip,sg>0?'#657445':'#4a5732',M.flat);
          }
        }
      }else{
        const at=add(P,-.025,0,.529);
        hoop(m,at,.107,.009,ink,M.flat,'y',14);
        beam(m,add(at,0,0,.264),add(at,.072,0,.493),.012,ink,M.flat,.008,4);
        for(let i=0;i<3;i++)beam(m,add(at,-.14,0,-.412-i*.092),add(at,.147-.038*i,0,-.412-i*.092),.007,ink,M.flat,.006,4);
      }
    }
  }
  // 手艺点不借工坊按钮远程触发。只有靠近案面且高度相同才能观看，
  // 从檐角、屋后、阁顶或地图点选时，先把室内站位交给原有的地面寻路。
  // 同一件工具同时给出原模型上的支点、可站的地面和动作轨迹。右手为主，
  // 左手只在确实需要压纸、扶桶或收坯时出现。距离按地面 U/V 量，Z 是格高。
  const workstations={
    academy:{almanac:{feet:[-.079,-.66],contact:a=>[
      // 越过书脊后指尖顺着纸面向内收，避免两只前爪在左下角叠在一起。
      folioTurn(a,.478-.396*soft((a.x-.412)/.588),.929,.005),leafPoint(.572,.949,-1,.015)
    ]}},
    forest:{
      smoke:{feet:[1.076,-1.122],contact:a=>[[1.657,-1.57,4.559-.621*a.peak]]},
      compost:{feet:[1.03,-1.122],contact:a=>[mulchTip(6,a.peak)]}
    },
    jungle:{ferment:{feet:[1.231,-1.216],contact:a=>[pestle(a).grip]}},
    savanna:{cistern:{feet:[0,-1.314],contact:a=>[3,5].map(j=>{
      const p=k=>xyz([0,-2.54,bucketHeight(a.peak)+1.76],k*TAU/18,.54);
      return mid(p(j),p(j+1),j===3?.431:.569);
    })}},
    desert:{
      pottery:{feet:[.456,-1.546],contact:a=>[1,-1].map(sg=>clayNeck(sg,a.peak))},
      cistern:{feet:[-.605,-1.482],contact:a=>[add(cisternPlug(a.peak),0,.463,-1.443)]},
      drip:{feet:[-1.744,-1.554],contact:a=>[dripLever(a.peak)]}
    },
    lake:{
      stocking:{feet:[.137,-1.412],contact:a=>[gaugeLever(a.peak)]},
      ferment:{feet:[-.432,-1.293],contact:a=>[add(pickleLid(a.peak),0,.369,-2.473)]}
    },
    beach:{
      salt:{feet:[1.917,-1.374],contact:a=>[sieveEdge(5*TAU/18,.622,a)]},
      drying:{feet:[.519,-1.571],contact:a=>[dryingTong(a.peak)]}
    },
    sea:{drying:{feet:[-1.79,.347],contact:a=>[deckClip(a.peak)]}},
    mountain:{mill:{feet:[1.417,-.95],contact:a=>[scaleGrip(a.peak)]}},
    snow:{icehouse:{feet:[-1.147,-.898],contact:a=>[add(feltLid(a.peak),0,.512,-.787)]}},
    antarctic:{icehouse:{feet:[1.304,-1.071],contact:a=>[chestGrip(a.peak)]}},
  };
  const defaultStation=Object.create(null);
  for(const [id,ws]of Object.entries(workstations)){
    const keys=Object.keys(ws);
    if(keys.length===1)defaultStation[id]=ws[keys[0]];
  }
  function station(id,next){
    if(defaultStation[id])return defaultStation[id];
    const ws=workstations[id];
    if(!ws)return null;
    const key=(!next&&workSamples.get(id)?.key)||lesson(id,PP.ROUTES?.lesson?.(id)?.key||Object.keys(ws)[0]);
    return ws[key];
  }
  function stance(id,next=true){
    const ws=station(id,next);
    if(!ws)return null;
    const {u,v}=PP.DEST.landmark(id);
    return {u:u+ws.feet[0],v:v+ws.feet[1]};
  }
  // 相机和脚踏对齐工具行程中央，不追着筛盘颠簸。单爪握柄稍偏向右肩，
  // 让前臂从肩自然往前探，不必斜着越过整个胸口。
  function samplePlace(id,next=false){
    const ws=station(id,next);
    if(!ws)return null;
    if(!ws.center){
      let n=0,x=0,y=0,lo=Infinity,hi=-Infinity;
      for(let j=0;j<=24;j++){
        const a=workPhase(j/24);
        for(const p of ws.contact(a)){
          x+=p[0];y+=p[1];lo=min(lo,p[2]);hi=max(hi,p[2]);n++;
        }
      }
      x/=n;y/=n;
      const dir=Math.atan2(y-ws.feet[1],x-ws.feet[0]);
      const off=ws.contact(workPhase(0)).length===1?(id==='sea'?.042:id==='snow'?.123:.105):0;
      ws.center=[x+off*sin(dir),y-off*cos(dir),.5*(lo+hi)-.08];
    }
    const {u,v}=PP.DEST.landmark(id),[x,y,h]=ws.center;
    return {u:u+x,v:v+y,z:PP.DEST.workroom(id).b[2]+h};
  }
  // 按实际动件给掌心受力面和小指至食指的方向；向量在等比例的世界坐标里。
  // 对细柄另给出两端位置，以手柄木段为准，不用悬空导线或轴端推测袖口的净距。
  function benchTools(id,a){
    const plate=(normal,close=.282,type='support')=>({type,close,normal:norm(...normal)});
    const stick=(axis,r,aim,span,close=.915,type='wrap')=>{
      axis=norm(...axis);
      const normal=norm(...cross(axis,cross(aim,axis)));
      return {type,axis,radius:r*K,normal,close,span};
    };
    const crossbar=(r,w)=>stick([-1,0,0],r,[0,-.94,.315],[-w*K,w*K]);
    const lift=()=>crossbar(.043,.112);
    let right,left;
    if(id==='academy'){
      const b=a.x*Math.PI;
      right=plate([-.629*sin(b),-.186,-.36-.641*abs(cos(b))],.291,'flat');
      left=plate([.032,-.136,-1],.216,'flat');
    }else if(id==='forest'&&a.key==='compost'){
      right=plate([-.214,-.31,-.836],.402);
    }else if(id==='forest'){
      right=stick([0,0,1],.046,[-.273,-1,0],[-.203,.213]);
    }else if(id==='jungle'){
      const {top,base}=pestle(a);
      right=stick([(top[0]-base[0])*K,(top[1]-base[1])*K,top[2]-base[2]],.0485,[-.758,-1,0],[-.195,.221]);
    }else if(id==='savanna'){
      // 提梁承担重量，双掌贴桶箍外周稳住，不把手指送进桶内。
      right=plate([-.368,-.926,-.103],.577);
      left=plate([.368,-.926,-.103],.577);
    }else if(id==='desert'&&a.key==='pottery'){
      const down=-K*(.307-.171*a.peak)/(1.814-.408*a.peak)/.15;
      right=plate([-.459,-.888,down],.262,'flat');
      left=plate([.459,-.888,down],.262,'flat');
    }else if(id==='desert'&&a.key==='drip'){
      right=stick([0,0,1],.046,[-.653,-1,0],[-.105,.105],.81,'pinch');
    }else if(id==='lake'&&a.key==='stocking'){
      right=stick([0,0,1],.042,[-.514,-1,0],[-.041,.119],.737,'pinch');
    }else if(id==='beach'&&a.key==='salt'){
      const t=5*TAU/18,slope=.671+a.peak*sin(21.77*a.t)*.734;
      right=stick([-sin(t),cos(t),-sin(t)*slope/K],.035,[.173,-.911,-.234],[-.349,.349]);
    }else if(id==='beach'){
      right=crossbar(.049,.124);
    }else if(id==='sea'){
      right=stick([0,1,0],.033,[-1,0,.228],[-.103*K,.103*K]);
    }else if(id==='mountain'){
      right=crossbar(.043,.077);
    }else if(id==='snow'){
      right=crossbar(.049,.11);
    }else if(id==='antarctic'){
      right=crossbar(.044,.12);
    }else if(id==='desert'||id==='lake'){
      right=lift();
    }
    return [left||null,right||null];
  }
  function grasp(id,q){
    if(!q||!workSamples.has(id))return null;
    const a=current(id);
    if(!a.key||a.t>=1)return null;
    const ws=workstations[id]?.[a.key];
    if(!ws)return null;
    const {u,v}=PP.DEST.landmark(id),z=PP.DEST.workroom(id).b[2];
    if(hypot(u+ws.feet[0]-q.u,v+ws.feet[1]-q.v)>.357||abs(q.z-z)>1.477)return null;
    const [right,left]=ws.contact(a).map(([x,y,h])=>[x+u,y+v,z+h]);
    // 一旦走开立即放手。槽沿的两只爪都在可及范围内才托起整桶。
    if(hypot(q.u-right[0],q.v-right[1])>1.05||left&&hypot(q.u-left[0],q.v-left[1])>1.05)return null;
    // 从屋内按 E 走近时也留出跃上脚踏的时间，落脚后才完全压住器具。
    const r=soft((a.t-.147)/.106)*soft((1-a.t)/.127);
    const l=left?soft((a.t-.135)/.109)*soft(id==='academy'?(.603-a.t)/.115:(1-a.t)/.113):0;
    return {right,left,r,l,tools:benchTools(id,a)};
  }
  function approach(id,q){
    if(!q)return null;
    const at=stance(id);
    if(!at)return null;
    const {u,v}=PP.DEST.landmark(id),z=PP.DEST.workroom(id).b[2];
    const near=abs(q.u-u)<2.619&&q.v>v-2.48&&q.v<v+2.237&&abs(q.z-z)<1.477;
    if(near&&hypot(q.u-at.u,q.v-at.v)<.063)return null;
    return {id,...at,lv:1,learn:true,atBench:near};
  }
  function benchFacing(id,fp,next=false){
    if(!fp)return null;
    const p=samplePlace(id,next);
    if(!p)return null;
    const at=stance(id,next),{q,_hero:hero,deskFocus:lock}=fp;
    // 双肩沿脚印朝向行程中央。到位后眼睛仍要随上踏前移，保持同一次对准的基准，
    // 避免在等待 E 的途中又要求主角转一次身。
    const dx=p.u-at.u,dy=p.v-at.v,yaw=Math.atan2(dy,dx);
    if(lock?.id===id&&abs(lock.yaw-yaw)<.001&&hypot(q.u-at.u,q.v-at.v)<.069)return {yaw,pitch:lock.pitch};
    // 刚进门或从侧面转过来时，上一帧的眼睛并不属于案前的姿势。
    const start=hero?.at,eye=hero?.eyeWorld,heading=hero?.frame?.move?.yaw;
    const current=eye&&start&&(!hero.id||hero.id===id)&&hypot(start[0]-q.u,start[1]-q.v)<.028&&
      abs(start[2]-q.z)<.045&&(heading==null||cos(heading-yaw)>.999);
    const h=current?eye[2]-q.z:(fp.p?.d?.species&&PP.PROTAGONIST?.eyeLevel?.(fp.p))||fp.eyeH||5.25;
    const gap=max(.48,K*hypot(dx,dy)-h*.19);
    return {yaw,pitch:max(-1.232,min(.87,Math.atan2(p.z+.19-q.z-h,gap)))};
  }
  function faceBench(id,fp,next=true){
    const aim=benchFacing(id,fp,next);
    if(!aim)return false;
    fp.yaw=aim.yaw;
    fp.pitch=aim.pitch;
    fp.deskFocus={id,yaw:aim.yaw,pitch:aim.pitch};
    fp._cam=fp._camT=fp.aim=fp.waitPick=null;fp.aimT=-Infinity;
    PP.g3.cancelHover?.();
    return true;
  }
  // 脚印给双肩定向；眼睛还会随上踏、探身前移。看向器具静止时的握点，
  // 站稳后把行程一半纳入取景，给握柄上方的连杆和刻度留位置。不追着拨杆或书页摇头。
  function benchLook(fp,actor,cam,aspect){
    const {id,bench}=actor,lock=fp.deskFocus;
    if(!lock||lock.id!==id||!workstations[id]||fp.sampleFocus||fp.orbit||cam.third)return false;
    const {q}=fp,base=PP.DEST.landmark(id);
    let ws=station(id,false);
    // 同一座森林工坊的两个控制点挨得很近，以当前双肩对应的实际工位为准。
    if(!ws.center||base.u+ws.center[0]!==bench.target[0])ws=station(id,true);
    if(!ws?.center)return false;
    const [u,v]=ws.feet;
    const turn=fp.yaw-lock.yaw,tilt=fp.pitch-lock.pitch;
    // 键鼠一动就以刚才看到的方向为起点。保留原输入零点，避免下一帧将手动抬头
    // 当成初始姿势并重新吸回桌面。转向室内、离开脚印时稍缓地退回普通视线。
    const distance=hypot(q.u-base.u-u,q.v-base.v-v);
    if(lock.manual||abs(turn)+abs(tilt)>.0001||distance>.069||fp.auto||fp.mapGoal){
      lock.manual=true;
      const yawWeight=1-soft((abs(turn)-.056)/1.052),near=1-soft((distance-.069)/.347);
      const weight=near*yawWeight;
      const travel=tilt>0?1.3-lock.pitch:1.3+lock.pitch;
      const remain=1-clamp((abs(tilt)-.038)/max(.326,travel-.038));
      cam.yaw=fp.yaw+(lock.pan||0)*weight;
      cam.pitch=max(-1.3,min(1.3,fp.pitch+((lock.dip??lock.pitch)-lock.pitch)*weight*remain));
      cam.fov+=(lock.wide||0)*weight*remain;
      return true;
    }
    const rest=ws.rest||(ws.rest=ws.contact(workPhase(0)));
    const aim=rest.length===2?mid(rest[0],rest[1]):rest[0],k=.48*bench.up;
    const ex=cam.eye[0]-base.u,ey=cam.eye[1]-base.v,ez=cam.eye[2]-PP.DEST.workroom(id).b[2];
    const dx=(lerp(aim[0],ws.center[0],k)-ex)*K,dy=(lerp(aim[1],ws.center[1],k)-ey)*K;
    const dz=lerp(aim[2],ws.center[2]+.108,k)-ez;
    const a=cos(lock.yaw),b=sin(lock.yaw),front=dx*a+dy*b,side=dy*a-dx*b;
    // 尽量把转动留给眼睛。大本子平摊的两角比单手握柄宽，允许稍向右看。
    const limit=id==='academy'?.299:.184;
    const offset=max(-limit,min(limit,.76*Math.atan2(side,max(.19,front))));
    const pitch=max(-1.099,min(.52,Math.atan2(dz,max(.218,front*cos(offset)+side*sin(offset)))+.192));
    // 踏上垫台的一瞬，肩膀会调整到发力点。不要在这一帧把视线一起猛压下去。
    const dt=(fp.last-lock.at)*.001;
    const ease=dt>=0&&dt<.24?1-Math.exp(-dt*14):1;
    lock.pan=lerp(lock.pan??offset,offset,ease);
    lock.dip=lerp(lock.dip??pitch,pitch,ease);
    lock.at=fp.last;
    cam.yaw=fp.yaw+lock.pan;
    cam.pitch=lock.dip;
    lock.wide=0;
    // 方窗里近看的双手略放宽，避免书页外角刚好贴边。手动改变俯仰、转身时立刻跟随输入。
    if(rest.length===2&&aspect<1.19){
      const c=cos(lock.yaw+lock.pan),s=sin(lock.yaw+lock.pan);
      let fit=0;
      for(const [x,y,z]of rest){
        const du=(x-ex)*K,dv=(y-ey)*K;
        const depth=(du*c+dv*s)*cos(lock.dip)+(z-ez)*sin(lock.dip);
        fit=max(fit,abs(dv*c-du*s)/max(.013,depth*.906*aspect));
      }
      lock.wide=min(.119,max(0,2*Math.atan(fit)-cam.fov));
      cam.fov+=lock.wide;
    }
    return true;
  }
  // 翻页过脊、量尺靠边时准星可能短暂对空。仅在同一工位真实对准时补全命中。
  function aimedAtBench(id,fp){
    if(!fp?.q||!workstations[id]||abs(fp.q.z-PP.DEST.workroom(id).b[2])>1.477)return false;
    for(const next of [false,true]){
      const at=stance(id,next);
      if(!at||hypot(fp.q.u-at.u,fp.q.v-at.v)>.268)continue;
      const aim=benchFacing(id,fp,next);
      if(fp._hero?.bench?.id===id&&fp._hero?.focus&&cos(aim.yaw-fp.yaw)>.954)return true;
      if(cos(aim.yaw-fp.yaw)>.96&&abs(aim.pitch-fp.pitch)<.348)return true;
    }
    return false;
  }
  // 观察与真正的野外手艺分开。按 E 只演示一件工艺，离开可直接中断，
  // 记入手记和首学奖励仍由 CIV 决定，不用再点数次才能解锁。
  const benchActs={
    forest:{smoke:'翻动熏架',compost:'揭开覆叶'},
    jungle:{ferment:'捣香叶入瓮'},savanna:{cistern:'提桶验水'},
    desert:{pottery:'在陶轮上收口',cistern:'打开储水罐',drip:'试滴水管'},
    lake:{stocking:'量一量鱼苗',ferment:'揭开腌菜罐'},beach:{salt:'筛盐花',drying:'展平鱼片'},
    sea:{drying:'翻动晾架'},mountain:{mill:'接一盘面粉'},
    snow:{icehouse:'掀开苔毡盖'},antarctic:{icehouse:'打开藏冰箱'},academy:{almanac:'翻到下一季'}
  };
  const workSamples=new Map();
  function lesson(id,next){
    if(!benchActs[id]?.[next]||!PP.CIV?.has?.(next))return next;
    const current=workSamples.get(id);
    if(!current)return next;
    const names=Object.keys(benchActs[id]),i=names.indexOf(current.key);
    return names[(i+1)%names.length];
  }
  function label(id,k){
    return benchActs[id]?.[k];
  }
  function observe(id,k){
    if(!label(id,k))return null;
    const prev=workSamples.get(id);
    const sample={key:k,index:((prev?.index||0)+1)%12,start:performance.now()*.001};
    workSamples.set(id,sample);
    return sample;
  }
  function soft(t){t=clamp(t);return t*t*(3-2*t);}
  function workPhase(t){
    // 留出探爪和收爪的时间。还没触到器具时，器具不能自己动起来。
    const x=soft((t-.265)/.601);
    return {t,x,peak:x>0&&x<1?sin(Math.PI*x):0};
  }
  function current(id){
    const state=workSamples.get(id);
    const t=state?clamp((performance.now()*.001-state.start)/2.617):1;
    return {key:state?.key,step:state?.index||0,...workPhase(t)};
  }
  // 够不到高处的转轴时，用棘绳带动。行程终点是木销，不是空中的预设点。
  function drawCord(m,hub,handle){
    const guide=[handle[0],handle[1],hub[2]];
    beam(m,hub,guide,.021,bronze,M.metal,.024,6);
    hoop(m,guide,.044,.013,brass,M.metal,'z',10);
    beam(m,guide,handle,.011,honey,M.cloth,.015,4);
    // 磨亮的绞绳握柄给短指留窄腰，两端黄铜止滑圈让手感受拉力方向。
    turn(m,handle,[[.031,-.227],[.056,-.207],[.062,-.186],[.061,-.162],[.046,-.145],
      [.046,.134],[.051,.165],[.062,.177],[.059,.204],[.036,.226]],'#94573c',M.plank,10);
    for(const t of [-.19,.177])turn(m,handle,[[.064,t],[.063,t+.018]],brass,M.metal,10,false);
  }
  // 高瓶的提梁跨过器皿外缘再垂到桌边。梁、提手和盖子随同一支点移动。
  function liftBow(m,p,grip){
    const q=add(p,0,0,.119);
    const elbow=[grip[0],grip[1],q[2]-.054];
    const a=add(q,0,(grip[1]-p[1])*.71,.21);
    arc(m,q,a,elbow,.023,.019,bronze,M.metal,5,7);
    beam(m,elbow,grip,.019,bronze,M.metal,.027,6);
    beam(m,add(grip,-.112,0,0),add(grip,.112,0,0),.041,walnut,M.plank,.043,7);
    for(const s of [-1,1]){
      beam(m,add(grip,s*.087,0,0),add(grip,s*.106,0,0),.044,brass,M.metal,.046,7);
    }
  }
  function mulchTip(i,u){
    const t=i*2.4;
    return xyz([1.221,-2.061,3.874],t,.279-.064*u,.087+u*(.394+.181*sin(i)));
  }
  function pestle(a){
    const lift=a.peak*(.51+.469*sin(a.t*22.72)),dx=sin(a.x*TAU)*.319;
    const base=[1.069,-2.102,4.179+lift*.519];
    // 维持原先的接触点，让细柄靠近掌心，宽杵头仍在臼内。
    const grip=add(add(base,.072,.04*lift,.419),0,.113,0);
    const neck=add(grip,0,-.057,0),top=add(neck,.071+.327*dx,.036*lift,.341);
    return {base,neck,top,grip:neck,tip:add(top,.024+.072*dx,.011*lift,.101)};
  }
  function clayNeck(sg,u){
    const h=1.814-.408*u,r=.189+.171*u;
    return xyz([.456,-2.701,3.376],Math.PI*(sg>0?.348:.652),lerp(.496,r,.184),h*lerp(.744,.894,.184));
  }
  function cisternPlug(u){return [-.692+u*.236,-2.562,5.653+u*.689];}
  function dripLever(u){return [-1.765+.137*u,-2.338,4.682-.21*u];}
  function gaugePin(u){return [-.181+.803*u,-2.226,3.679];}
  function gaugeLever(u){
    const a=Math.atan2(.4015-.803*u,.114);
    return [.2205+.103*sin(a),-2.112+.103*cos(a),3.671];
  }
  function pickleLid(u){return [-.491+u*.142,-2.343,6.653+u*.578];}
  function sieveEdge(t,r,a){
    const slope=.671+(a.key==='drying'?0:a.peak*sin(21.77*a.t)*.734);
    return xyz([2.039,-2.609,4.621],t,r,r*slope*cos(t));
  }
  function dryingTong(u){return [.558,-2.293+.166*u,4.536-.227*u];}
  function deckTongs(u){
    const b=max(0,u-.119)*.743,theta=b*3.769;
    const x=-2.855,y=.93+.357*b,z=5.662+.144*b;
    const p=filletPoint([0,0,0],.996,b,82,0,6.5/7);
    const pin=[x+p[0]*cos(theta)-p[1]*sin(theta),y+p[1]*cos(theta)+p[0]*sin(theta),z-.113+p[2]];
    return {pin,grip:add(pin,-.037,.214,-.042)};
  }
  function deckClip(u){
    const {grip}=deckTongs(u);
    return [...rackPoint(grip[0],grip[1]),grip[2]];
  }
  function scaleGrip(u){return [1.387,-1.526,4.582-.104*u];}
  function feltLid(u){return [-1.004-.16*u,-2.087-.017*u,4.843+.701*u];}
  function chestGrip(u){
    const b=u*1.126;
    return [1.397,-2.109+.171*cos(b),4.232+K*.171*sin(b)];
  }
  function smoker(m,s,o,far){
    if(far)return;
    const a=current('forest'),spin=a.key==='smoke'?(a.x<.5?a.peak:1)*TAU:0;
    const p=[1.124,-1.98,8.948];
    const hook=add(p,0,0,-1.713);
    beam(m,p,hook,.028,iron,M.metal,.017,6);
    drawCord(m,add(hook,0,0,.449),
      workstations.forest.smoke.contact(a.key==='smoke'?a:{peak:0})[0]);
    turn(m,hook,[[.051,-.013],[.084,.051],[.056,.168]],brass,M.metal,8);
    for(const sg of [-1,1]){
      const bar=xyz(hook,spin,.437*sg);
      beam(m,hook,bar,.025,bronze,M.metal,.019,5);
      beam(m,bar,xyz(hook,spin,.314*sg,-.797),.015,honey,M.cloth,.011,4);
      arc(m,xyz(hook,spin,.314*sg,-.744),xyz(hook,spin,.378*sg,-1.311),
        xyz(hook,spin,.218*sg,-1.016),.014,.011,bronze,M.metal,4,5);
    }
    // 木棒下的腌鱼绕绞扣翻面。下方接住油滴的盐叶盘与旁边的落叶盘彼此分开。
    fry(m,add(hook,0,0,-1.107),spin,1.584,'#a06546',0,true);
    const press=[1.221,-2.061,3.533],open=a.key==='compost'?a.peak:0;
    saucer(m,press,.319,.348,'#765437','#b89776');
    turn(m,add(press,0,0,.152),[[.183,0],[.253,.084],[.169,.169]],'#554132',M.soil,9);
    for(let i=0;i<9;i++){
      const ang=i*2.4;
      const p=xyz(press,ang,.046,.341);
      blade(m,p,ang,.233-.064*open,.087+open*(.394+.181*sin(i)),.112,.146,
        i%3?'#927647':'#99885b',M.leaf);
    }
  }
  function bruise(m,s,o,far){
    if(far)return;
    const a=current('jungle'),q=[1.069,-2.102,3.5],{base,neck,top,tip}=pestle(a);
    // 圆底收成窄腰，末梢留一圈略宽的护手。磨亮的木色只落在握持处。
    const foot=add(base,-.026,0,-.077);
    const d=[top[0]-base[0],top[1]-base[1],top[2]-base[2]];
    const span=hypot(d[0]*K,d[1]*K,d[2]),shaft=t=>add(neck,d[0]*t/span,d[1]*t/span,d[2]*t/span);
    tube(m,[[...foot,.081,'#774631'],[...add(base,-.019,0,.017),.128,'#935733'],
      [...mid(base,neck,.287),.098,'#a86b40'],[...shaft(-.218),.066],
      [...shaft(-.179),.0485,'#d2a565'],[...neck,.0485,'#dfba82'],[...shaft(.208),.0485,'#c18b56'],
      [...shaft(.231),.047,'#bf8652'],[...top,.052,'#9e603d'],
      [...mid(top,tip,.327),.061,'#784327'],[...mid(top,tip,.721),.063,'#b27c49'],
      [...tip,.05,'#d6a467']],'#b7824e',M.plank,12,.008,true);
    for(let i=0;i<12;i++){
      const A=i*2.4,p=xyz(q,A,.068,.57);
      blade(m,p,A,.162,.386+.25*H(i,2)-.195*a.peak,.082,.183,i%2?'#658248':'#8b8b46');
    }
    if(a.peak>.13)for(let k=0;k<4;k++){
      const t=(a.x*7+k*.357)%1;
      const P=xyz(q,k*2.43,.133+t*.28,.611+.471*sin(t*3.14));
      m.ball(...P,.018,.036,'#c7b472',M.flat,3,5);
    }
  }
  function bucketHeight(lift){return 1.9+.951*lift;}
  function catchment(m,s,o,far){
    // 提起到井沿已有绳索承重，验水只需双爪再往上托一小段。
    const a=current('savanna'),h=bucketHeight(a.peak),draw=h-bucketHeight(0);
    const dx=[1.47,-2.76,6.35],r=.573,tilt=-draw/(.227*K);
    // 桶托到最高时，提梁仍在辘轳下方。绳头接到实际弧顶两段之间。
    const bail=arc(m,[-.52,-2.54,h+1.671],[0,-2.54,h+4.12],[.52,-2.54,h+1.671],.043,.043,iron,M.metal,5,9);
    beam(m,[0,-2.54,6.3],add(mid(bail[4],bail[5]),0,0,-.041),.037,'#b18a50',M.cloth);
    tub(m,[0,-2.54,h],.54,1.76,44,true);
    for(let i=0;i<8;i++){
      const t=i*TAU/8+tilt,q=add(dx,0,r*cos(t),r*K*sin(t));
      beam(m,dx,q,.044,honey);
      if(i===2)beam(m,q,add(q,.47,0,0),.073,walnut,M.plank,.095,8);
    }
    if(far)return;
    hoop(m,[0,-2.54,h+1.442],.298+.021*a.peak,.013,'#a0cdc0',M.flat,'z',14);
    // 瓢身随水浮动，柄斜靠桶沿后侧，避开提梁与两只爪子。缠带和木柄共用截面。
    const dip=[-.181,-2.47,h+1.391+.014*sin(22*a.x)*a.peak];
    saucer(m,dip,.206,.316,'#ae713e',honey,M.plank);
    const joint=xyz(dip,-1,.187,.248),rest=xyz([dip[0],dip[1],h+1.875],-1,.652);
    const stick=(t,r,c)=>[...mid(joint,rest,t),r,c];
    tube(m,[stick(0,.027,oak),stick(.14,.039,honey),stick(.47,.04,honey),
      stick(.48,.044,teal),stick(.55,.044,teal),stick(.557,.044,ivory),stick(.608,.044,ivory),
      stick(.616,.044,teal),stick(.683,.044,teal),stick(.696,.044,honey),
      stick(1,.044,honey),stick(1.211,.051,honey),stick(1.246,.044,oak)],honey,M.plank,8,0,true);
  }
  function potter(m,s,o,far){
    if(far)return;
    const a=current('desert'),turning=a.key==='pottery'?a.peak:0;
    const center=[.456,-2.701,3.205];
    turn(m,center,[[.399,0],[.501,.067],[.477,.164]],'#825235',M.plank,18);
    // 泥胚的胎壁从下往上收窄，口沿折回内壁。转台的深色拉痕也跟着走。
    const h=1.814-.408*turning,r=.189+.171*turning,p=add(center,0,0,.171);
    const body=[[.186,0],[.276,.129],[.466,.497],[.517,h*.492],[.496,h*.744],[r,h*.894],
      [r+.028,h*.963],[r+.024,h,'#d09972'],[r-.009,h,'#9a6947'],[r-.023,h*.913],[r*.911,h*.681]];
    turn(m,p,body,'#b5724d',M.flat,23);
    for(let i=0;i<13;i++){
      const b=(a.key==='pottery'?a.x*TAU*2:0)+i*TAU/13;
      m.tri(xyz(p,b,.519,h*.51),xyz(p,b+.39,.519,h*.51),xyz(p,b+.224,.506,h*.721),i%2?'#905537':'#965c36',M.flat);
      beam(m,xyz(center,b,.487,.143),xyz(center,b,.371,.176),.012,'#b6845b',M.plank,.014,4);
    }
    const up=a.key==='cistern'?a.peak:0;
    const lid=cisternPlug(up);
    turn(m,lid,[[.127,-.076],[.174,.024],[.143,.129],[.048,.177],[.058,.256]],teal,M.flat,12);
    liftBow(m,lid,workstations.desert.cistern.contact({peak:up})[0]);
    const tip=[-1.765,-2.671,4.681],handle=dripLever(a.key==='drip'?a.peak:0);
    beam(m,tip,handle,.027,bronze,M.metal,.042,6);
    m.ball(...handle,.046,.105,teal,M.flat,5,10);
    if(a.key==='drip'&&a.peak>.074){
      for(let i=0;i<3;i++){
        const u=(a.x*4+.333*i)%1;
        m.ball(...add(tip,.048*sin(i),.021*cos(i),-.766*u*u),.034,.089,'#a5c6c4',M.glass,3,6);
      }
    }
  }
  const benchMoves={forest:smoker,jungle:bruise,savanna:catchment,desert:potter,lake:hatchlings,beach:sieve,sea:reefDry,mountain:millWork,
    snow:iceLids,antarctic:iceChest,academy:leafThrough};
  const builders={
    forest:smokehouse,jungle:rainhouse,
    savanna:waterCourt,
    desert:caravan,
    lake:hatchery,
    beach:saltworks,
    sea:outrigger,
    mountain:alpineMill,
    snow:arcticLodge,
    antarctic:weatherStation,
    academy:observatory,
  };
  function workshop(m,id,o,at,pk,floor){
    const {ox,oy,oz,pick,sway}=m;
    m.at(ox+at.u,oy+at.v,oz+o.z0).pk(pk.lmk);
    builders[id](m,o,pk,(x,y)=>floor(x+at.u,y+at.v)-o.z0,at);
    m.at(ox,oy,oz).pk(pick);
    m.sway=sway;
  }
  // 视线越过爪尖会让书页上下颠倒。给长吻和衣袖留出空间，保持足底和桌边的真实距离。
  function placeHands(id,next=true){
    // 量鱼苗的滑尺贴岸，粗肩的伙伴需站近一点。翻晾架时鱼面会向自己倾过来。
    const advance=id==='lake'?.728:id==='sea'||id==='beach'?.831:.797;
    return stance(id,next)?{advance,drop:.184}:null;
  }
  PP.WILDLANDS=Object.freeze({sledway,glide,verge,pierGap,fallingIvy,bareTree,woodSpot,twigModel,twigForm,tree,timber,winterSprig,loadSnow,under,spray,ground,pathTints,highland,copperLight,workshop,room,dive,duneTint,weatherHand,motion,approach,faceBench,benchFacing,benchLook,aimedAtBench,stance,samplePlace,placeHands,grasp,lesson,label,observe});
  (PP.geometryModules ||= {}).wildlands3d = loadWildlands3d;
})();
