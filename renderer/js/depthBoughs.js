// 常风中的疏木与林下古树，同一株的根、枝、背光叶簇和地面腐殖层共享位置。
// 不用看向相机的树冠平面。树梢可从天窗、林内与撤回索道上反看。
(function loadDepthBoughs(){
  'use strict';
  const P=window.PP,D=P.DEPTH_LAND,A=P.DEPTH_ART,B=P.BOTANY,U=P.DEPTH_UPLAND,M=P.g3.MAT;
  const {rnd,TAU,ease,mix,K}=D,{PI,sin,cos,max,min,abs,hypot,atan2,floor}=Math;
  const {V,tint,tone,rocklet,normal}=A,{off,sit,blend}=U;
  const line=(m,seq,r,R,c,n=6,mat=M.bark)=>B.twig(m,seq,r,R,c,mat,n);
  const palettes=[
    ['#1d3334','#314944','#526c50','#829252','#b9b365'],
    ['#243531','#395443','#637748','#95a257','#d3c270'],
    ['#293833','#465641','#6d7a46','#9b9853','#caba73'],
    ['#1c2b32','#294440','#3b6451','#6d9455','#a6c45e'],
    ['#232e35','#31464a','#476d5c','#7d9759','#a2b962'],
    ['#2d313e','#404b51','#5f7354','#93a458','#c0c266']
  ].map(row=>row.map(c=>tone(c,1)));
  // 叶序围绕实枝向天光生长，弯曲的小枝共用落点。下垂和迎风两种生长方向。
  function plume(m,p,r,h,a,k,C,heavy=0,hang=false,spur=null){
    const n=heavy?9:5;
    const green=C===palettes[3]||C===palettes[4];
    const atlas=hang?3:C===palettes[2]?2:green?1:0;
    const sw=m.sway;m.sway=0;
    const add=(q,u,v,w,group)=>({q,code:4194304+u+v*256+group*65536+w*262144});
    for(let j=0;j<n;j++){
      const f=rnd(k,j+4),g=rnd(k+2,j),b=a+2.399*j+.414*g;
      // 同一枝上的短柄不是从一个点放射。沿实体枝梢错开芽位，保留最末一枚端芽。
      const root=spur&&j?blend(p,spur,(.053+.786*j/n)*(.641+.479*g)):p;
      const radial=j===0?.533:1.,depth=(.824+.775*f)*r*radial;
      const height=h*(j===0?(hang?-1.221:1.434):hang?-.692-.621*g:(j%3===2?-.451:.708)+.677*(g-.46));
      const col0=tint(C[0],C[1],.29+.633*g),col1=tint(C[2],C[3],.157+.824*g);
      const col2=tint(C[3],C[4],.114+.631*f);
      const length=hypot(depth,height/K);
      const nx=sin(b),ny=-cos(b),wind=heavy?4:2;
      const column=floor(f*(hang?1.999:3.999)),center=column*63+33;
      // 四格中心在真实图集里的像素中心。枝梢线宽有时不到两像素，底边不能偏一支笔。
      const peg=(1+(column+127.5/256)*63.5-center)/31;
      const mid=V(root,b+.163*(g-.5),depth*(.443+.17*g),height*(hang?.288:.637)+length*(hang?-.119:.236));
      const extent=V(root,b+.073,depth,height);
      const width=length*(.423+.211*g);
      const up=normal(cos(b)*.237,sin(b)*.237,.973),fore=normal(cos(b),sin(b),.421);
      const face=(l,v,e,part)=>{
        const rib=part-(v===253?peg:0);
        const side=rib*(.118+.269*sin(k*b+.67*j)+.157*cos(v*.0113+g*6.34));
        const w=width*(v===253?.857:v===1?.681+.215*g:1.);
        const q=off(l,nx*w*rib,ny*w*rib,K*w*side);
        return add(q,center+31*part,v,e,atlas);
      };
      const al=face(root,253,0,-1),ar=face(root,253,0,1),bl=face(mid,126,wind,-1),br=face(mid,126,wind,1);
      const cl=face(extent,1,wind+2,-1),cr=face(extent,1,wind+2,1);
      const tri=(a,b,c,n1,n2,n3,c1,c2,c3)=>{
        m.triN(a.q,b.q,c.q,n1,n2,n3,c1,c2,c3,M.leaf);
        const n=m.w.length;
        m.w[n-3]=a.code;m.w[n-2]=b.code;m.w[n-1]=c.code;
      };
      tri(al,ar,bl,up,up,fore,col0,col0,col1);
      tri(bl,ar,br,fore,up,fore,col1,col0,col1);
      tri(bl,br,cr,fore,fore,up,col1,col1,col2);
      tri(bl,cr,cl,fore,up,up,col1,col2,col2);
    }
    m.sway=sw;
  }
  // 枝节的外缘延续母枝的切线。先沿控制线切角，再让叶轴从末节生出。
  function wood(m,seq,r,R,tint,n){
    const pts=[seq[0]];
    for(let i=1;i<seq.length-1;i++){
      pts.push(blend(seq[i-1],seq[i],.707),blend(seq[i],seq[i+1],.224));
    }
    pts.push(seq.at(-1));
    line(m,pts,r,R,tint,n);
    // 圆角后的木质中轴已经改变，支梢和叶柄必须长在新的轴上。
    const middle=seq.map((q,i)=>i===0||i===seq.length-1?q:blend(pts[2*i-1],pts[2*i],.563));
    return {middle,spur:pts.at(-2)};
  }
  function shoot(m,origin,to,r,k,cold){
    const p=blend(origin,to,.486);
    p[2]+=r*.264;
    line(m,[origin,p,to],r*.074,.011,cold?'#534634':'#6a4b37',cold?3:4);
    return p;
  }
  // 各节拥有共同切线，隆起的纵向树筋从板根延伸到最先分叉处。
  function bole(m,points,widths,seed,pal,n=10,humid=false,skirt=null){
    if(humid||n>9){
      // 用树干自身的纵向曲率补弧，分枝、根和原来的控制点仍接在同一棵树上。
      const arc=[],rr=[];
      for(let i=0;i<points.length-1;i++){
        const a=points[max(0,i-1)],b=points[i],c=points[i+1],d=points[min(points.length-1,i+2)];
        arc.push(b,b.map((v,j)=>(9*(v+c[j])-a[j]-d[j])*.0625));
        rr.push(widths[i],.517*widths[i]+.483*widths[i+1]);
      }
      points=[...arc,points.at(-1)];widths=[...rr,widths.at(-1)];
    }
    let row;
    for(let i=skirt?2:0;i<points.length;i++){
      const p=points[i],t=i/(points.length-1),r=widths[i],set=[];
      const prev=points[max(0,i-1)],next=points[min(points.length-1,i+1)];
      const N=normal(next[0]-prev[0],next[1]-prev[1],(next[2]-prev[2])/K);
      const U=normal(N[2],0,-N[0]),W=normal(N[1]*U[2],N[2]*U[0]-N[0]*U[2],-N[1]*U[0]);
      for(let j=0;j<n;j++){
        const curve=skirt?.56+.44*ease(.125,.55,t):1;
        const a=j*TAU/n+.262*t+.124*curve*cos(seed+j*2.71);
        const b=.972+curve*(.196*rnd(j,seed)-.102+(.19*(1-t)+.106)*cos(5*a+.62*t)+.086*sin(7*a));
        const d=U.map((x,l)=>x*cos(a)+W[l]*sin(a));
        const q=off(p,d[0]*b*r,d[1]*b*r,d[2]*b*r*K);
        const grey=tint(humid?'#393235':'#483934',humid?'#776253':'#997456',.281+.612*rnd(seed,j));
        const bark=tone(grey,.814+.283*rnd(j,seed+22)+.09*d[0]);
        const moss=humid?max(0,.777-t*.97+.3*sin(j*.978+seed)):.21*(1-t);
        set.push({q,d,c:tint(bark,pal[1],moss)});
      }
      if(skirt&&!row)skirt(set);
      if(row)for(let j=0;j<n;j++){
        const l=(j+1)%n,a=row[j],b=row[l],c=set[l],d=set[j];
        m.triN(a.q,b.q,c.q,a.d,b.d,c.d,a.c,b.c,c.c,M.bark);
        m.triN(a.q,c.q,d.q,a.d,c.d,d.d,a.c,c.c,d.c,M.bark);
        B.ridges(m,m.m.length-6,n,j,(i-1)/(points.length-1),t);
      }
      row=set;
    }
  return points;
  }
  function shade(L,p,r,f){
    (L.grove||=[]).push([p[0],p[1],r,f]);
  }
  function cover(m,L,tree,z,r,f){
    const x=tree[0],y=tree[1];
    const ground=L.ground(x,y);
    if(ground==null||z-ground>9.3)return;
    L.solids.push({u:x,v:y,z:z-r*K,r,h:max(1.631,r*K*2.27,f||0)});
  }
  function meadowElm(m,L,p,h,r,k,shadeSide,wet){
    const breeze=-.431+.469*sin(k*1.61)+.661*cos(k*.093);
    const C=palettes[shadeSide?0:rnd(k,4)>.868?2:1];
    const s=V(p,breeze+1.72,r*.44,.272*h),fork=V(p,breeze-.976,r*.941,.494*h);
    const scar=V(fork,breeze,r*2.01,h*.139),crown=V(scar,breeze+.537,r*1.463,.209*h);
    // 山榆根颈的原木断面向下分成几条主根和土间暗槽，朝坡下的一侧伸长。
    const limbs=Array.from({length:5},(_,j)=>({heading:k+j*2.408+.211*sin(j*k),g:rnd(k,j+9)}));
    const stem=bole(m,[off(p,0,0,-r*1.21),s,fork,scar,crown],[1.41*r,.939*r,.731*r,.503*r,.216*r],k,C,11,wet,
      cuff=>flares(m,L,p,r,k,s,cuff,limbs,true));
    cover(m,L,p,p[2],1.279*r,h*.609);
    cover(m,L,s,s[2],r,h*.342);
    shade(L,p,r*3.81,.457);
    const shape=rnd(k,29),nodes=shape<.199?9:11;
    for(let i=0;i<nodes;i++){
      // 侧枝沿真实树干的折线起头，轮生节只保留两条同轴的梢。中下枝不在同一个切面上分叉。
      const order=i/(nodes-1),rank=3.78+4.22*order+(i===nodes-1?0:.103*sin(k+i*3.21));
      const t=min(7,floor(rank)),at=blend(stem[t],stem[t+1],rank-t);
      const a=k+i*2.399,sa=.458+.591*rnd(i,k),span=h/K;
      const bend=V(at,a,span*sa*(.331+.099*order),h*(.137+.064*sin(a*2.861)));
      const near=V(bend,a+.728*sin(a),span*.217,h*(.026+.042*shape));
      const far=V(near,breeze+.513*cos(a),span*.152,h*(.061+.074*rnd(k+4,i)));
      const {middle:[,joint,shootAt],spur}=wood(m,[at,bend,near,far],r*(.396-.162*order),.023,tint('#685242','#846951',.43*order+.31*shape),i<3?6:5);
      const rad=span*(.726+.274*sa)*(.437+.119*rnd(k+3,i));
      plume(m,far,rad,rad*1.619,breeze+.55*cos(a),k+i,C,1,false,spur);
      const lower=V(shootAt,a+1.11,.342*rad,.016*h);
      const twig=shoot(m,shootAt,lower,r,k,false);
      plume(m,lower,rad*.721,rad*1.109,a,k+27+i,C,0,false,twig);
      if(i%3===0)plume(m,joint,rad*.584,rad*1.143,a+2.811,k+91+i,C);
      if(i%2){
        const aux=V(joint,a+1.473,rad*.687,h*.105);
        line(m,[joint,aux],.177*r,.031,'#584936',4);
        plume(m,aux,rad*.834,rad*1.036,a,k+247+i,C,0,false,joint);
      }
    }
  }
  function frond(m,p,k,cold,n){
    const C=palettes[cold?3:1];
    for(let j=0;j<n;j++){
      const a=k+2.399*j,r=.46+.863*rnd(k,j);
      const bud=V(p,a,r*.58,r*(.612+.63*rnd(j,k+3)));
      const stem=off(p,0,0,.471+.311*rnd(j+6,k));
      line(m,[stem,bud],.041,.013,'#5d4e35',3);
      plume(m,bud,r,r*.866,a,k+j,C,0,false,stem);
    }
  }
  // 林下老樟的低处不是八根独立木棍。沿实际土面求出每条根肋被泥土淹没的边，
  // 再用同一圈顶点接到干身。保留根肋间的褐叶暗窝，亮苔只积在迎水的背脊上。
  function flares(m,L,p,r,k,low,cuff,limbs,elm=false) {
    const rings=[],n=cuff.length*4;
    // 悬崖边侧的根颈向内收。干身下一圈直接使用修正后的同一组点。
    for(const a of cuff){
      for(let iter=0;iter<12;iter++){
        if(L.edge(a.q[0],a.q[1])>.567&&L.ground(a.q[0],a.q[1])!=null)break;
        a.q[0]=mix(a.q[0],p[0],.113);a.q[1]=mix(a.q[1],p[1],.113);
      }
    }
    for(let j=0;j<n;j++){
      const v=j/4,i=floor(v),s=v-i;
      const a=cuff[i],b=cuff[(i+1)%cuff.length];
      const tip=blend(a.q,b.q,s),capTint=blend(a.c,b.c,s);
      const t=atan2(tip[1]-low[1],tip[0]-low[0]);
      let rank=0,limb;
      for(const q of limbs){
        const delta=t-q.heading,weight=ease(.449,.018,abs(atan2(sin(delta),cos(delta))));
        if(!limb||weight>rank){rank=weight;limb=q;}
      }
      const seed=rnd(k,j),flank=rank*(.879+.121*rank);
      const cut=elm?1.792+.831*limb.g:min(3.467,1.984+1.728*limb.g);
      let span=r*mix((elm?1.213:1.338)+.166*sin(5*t-k),cut,flank);
      for(let iter=0;iter<9;iter++){
        const q=V(p,t,span);
        const bound=q=>L.edge(q[0],q[1])>.353&&L.clear(q[0],q[1])>2.718;
        if(bound(q)&&bound(blend(q,tip,.327))&&bound(blend(q,tip,.674)))break;
        span*=.822;
      }
      const foot=V(p,t,span),g=L.ground(foot[0],foot[1]);
      foot[2]=g-.328;
      const side=mix(.371,.727,limb.g),damp=ease(.259,.674,.151*seed+.316*rank+.411*sin(t*3.472));
      const bark=tint('#413631','#685245',.513*seed+.443*rank);
      const loam=tint('#272a22','#494333',seed);
      const nap=tint('#384032','#677043',.438*seed+.521*rank);
      const put=(b,q,c)=>{(rings[b]??=[]).push({q,c});};
      put(0,foot,loam);
      let last=g;
      for(let b=1;b<=6;b++){
        const f=[0,.025,.137,.288,.473,.623,.754][b];
        const w=elm?[0,.067,.369,.677,.771,.831,.91][b]:1.-(1.-f)**(1.33+.411*rank+.218*side);
        const q=blend(foot,tip,w);
        const soil=L.ground(q[0],q[1]);
        const h=(.063+.187*rank+.193*seed)*r;
        const drop=elm?.288+.162*rank:.476+.293*rank+.311*flank;
        const coef=f*(drop+(1.-drop)*f);
        const z=mix(soil+h,tip[2],coef);
        q[2]=min(tip[2]-.103*(7-b),max(last+.037,z));
        if(b===1)q[2]=min(q[2],soil+.064+.143*r*rank);
        if(elm&&b<=3)q[2]=soil+[0,.043,.089,.161][b]+.031*seed+.046*r*rank;
        last=q[2];
        const mark=ease(.128,.693,rank+.088*seed);
        const weather=(elm?.61:1)*mark*(.683+.316*damp)*(1.-ease(.173,.901,f));
        const wet=tint(loam,bark,ease(.001,.438,f));
        const c=tint(tint(wet,nap,weather),capTint,ease(.471,1.,f));
        // 原先按每个扇面的第一个点切换苔材，湿度再连续也会在整片根背上切出方格。
        // 保留根冠到根颈连续的湿色，苔边再由表面的坡度和围岩湿气决定。
        put(b,q,c);
      }
      if(rank>(limb.rank||0)){
        limb.rank=rank;limb.graft=rings[2][j].q;
      }
      put(7,tip,capTint);
    }
    for(let b=0;b<rings.length;b++)for(let i=0;i<n;i++){
      const row=rings[b];
      const a=row[(i+n-1)%n].q,c=row[(i+1)%n].q;
      const h=rings[max(0,b-1)][i].q,t=rings[min(7,b+1)][i].q;
      const q=row[i].q;
      const dir=(x,y)=>normal(y[0]-x[0],y[1]-x[1],(y[2]-x[2])/K);
      const [X,Y,Z]=blend(dir(a,q),dir(q,c),.5);
      const [U,V,W]=blend(dir(h,q),dir(q,t),.5);
      row[i].d=b===7?normal(...blend(cuff[floor(i/4)].d,cuff[(floor(i/4)+1)%cuff.length].d,i%4/4)):
        normal(Y*W-Z*V,Z*U-X*W,X*V-Y*U);
    }
    const tri=(a,b,c)=>m.triN(a.q,b.q,c.q,a.d,b.d,c.d,a.c,b.c,c.c,M.bark);
    const base=elm?.25:.20,level=b=>base*b/7;
    // 迎风坡的短根弧度缓，保留四段。潮湿老树的长板根保留七段。
    for(const b of elm?[1,3,6]:[1,2,3,4,5,6])for(let i=0;i<n;i++){
      const prev=elm?b===6?3:b===3?1:0:b-1;
      const v=(i+1)%n,a=rings[prev][i],h=rings[prev][v],c=rings[b][v],d=rings[b][i];
      tri(a,h,c);tri(a,c,d);
      B.ridges(m,m.m.length-6,n,i,level(prev),level(b));
    }
    // 末圈收成原树干的边数。每个边界整边共用，不在长边上追加悬空的交点。
    for(let j=0;j<n;j+=4){
      const row=rings[6],l=rings[7][j],u=rings[7][(j+4)%n];
      tri(row[j],row[j+1],l);tri(row[j+1],row[j+2],l);tri(row[j+2],u,l);
      tri(row[j+2],row[j+3],u);tri(row[j+3],row[(j+4)%n],u);
      // 环颈一边接四条根脊，一边是树干的一条边。五片扇形的木纹沿树干续上。
      const lo=B.ridgeCode(j,n,base),hi=B.ridgeCode(j+4,n,base);
      const w=k=>B.ridgeCode(j+k,n,level(6));
      const e=m.w.length-15;
      for(const [i,value] of [w(0),w(1),lo,w(1),w(2),lo,w(2),hi,lo,w(2),w(3),hi,w(3),w(4),hi].entries()){
        if(m.m[e+i]%32===M.bark)m.w[e+i]=value;
      }
    }
  }
  function pillar(m,L,p,h,r,k,down=false,axes){
    const a=k*.371,side=cos(a)>.14?1:-1,flow=k+.341,sign=down?-1:1;
    const C=palettes[rnd(k,314)>.68?4:3];
    const tilt=(rnd(k,803)-.32)*1.922,turn=(rnd(k,811)-.5)*1.64;
    const lean=(q,u)=>V(q,a+.255+turn,u*r*tilt);
    const straight=rnd(k+17,45);
    const base=V(p,a,0,-sign*1.3*r),low=V(p,a+.723,r*.327,h*.191*sign);
    const knee=lean(V(p,a+1.391,.817*r,h*(.311+.043*straight)*sign),.123);
    const kink=lean(V(p,a+.499+turn,r*(.368+1.23*straight),h*.511*sign),.933);
    const lintel=lean(V(p,a-.274,r*(.361+1.209*straight),h*.681*sign),1.487);
    const head=lean(V(p,a-.736+turn,r*(.987+straight),h*.919*sign),2.317);
    const points=[base,low,knee,kink,lintel,head];
    const limbs=down?null:Array.from({length:8},(_,j)=>({heading:a+j*2.399+.226*side,g:rnd(j,k+21)}));
    bole(m,points,[1.632*r,1.12*r,.938*r,1.04*r,.727*r,.473*r],k,C,13,true,
      down?null:cuff=>flares(m,L,p,r,k,low,cuff,limbs));
    if(!down){
      cover(m,L,p,p[2],r*1.253,h*.581);
      cover(m,L,knee,knee[2],r*.962,h*.636);
      // 根盘和枯叶遮住光，色斑从脚下土里长出来。
      shade(L,p,r*3.781,.682);
    }
    for(let j=0;j<(down?4:8);j++){
      const t=a+j*2.399,g=rnd(j,k+21);
      const foot=V(p,t,r*(1.68+2.772*g)),ankle=V(p,t+.317*side,r*(1.357+.913*g));
      const settle=(q,y)=>down?L.roof(q[0],q[1])??p[2]:L.ground(q[0],q[1])??p[2]-y;
      foot[2]=settle(foot,1.11)-sign*.39;
      ankle[2]=settle(ankle,.341)+sign*r*(.433+.923*rnd(j+3,k));
      const elbow=V(blend(low,ankle,.579),t+PI*.548,r*.285,sign*(.831+g)*r);
      const mid=V(blend(ankle,foot,.276),t+.433,r*.26,sign*.636*r);
      if(down){
        const root=[blend(low,knee,.27*fraction(j)),elbow,ankle,mid,foot];
        wood(m,root,r*(.587+.072*g),.061*r,j%2?'#564537':'#453b34',6);
        continue;
      }
      const graft=limbs[j].graft;
      if(!graft)throw Error('雨冠林根肋失去落点');
      if(g>.38){
        const at=blend(graft,p,.042);
        const end=V(foot,t+1.113,r*(.537+.765*g));
        const ss=L.ground(end[0],end[1]);
        if(ss!=null&&L.clear(end[0],end[1])>2.664&&!D.inBerth(L,end[0],end[1],.811)){
          end[2]=ss-.12;
          const bow=V(blend(at,end,.449),t-.677,r*.269);
          const z=L.ground(bow[0],bow[1]);
          if(z!=null&&abs(z-ss)<2.46){
            bow[2]=z+.278*r;
            line(m,[at,bow,end],r*.197,.026,'#493933',4);
            axes?.push([[at,bow,end],r*.197,.026]);
          }
        }
      }
      // 阻挡点从实际根背取。临崖的一侧比原来的伸展位置短，余下的坡脚仍然可走。
      const flank=blend(p,graft,.61),toe=blend(p,graft,.979);
      const soil=L.ground(flank[0],flank[1]),ledge=L.ground(toe[0],toe[1]);
      if(soil!=null)cover(m,L,flank,soil,.719*r,max(1.19,low[2]-soil));
      if(ledge!=null)cover(m,L,toe,ledge,.463*r,max(.821,graft[2]-ledge+1.45*r));
      if(g>.411)plume(m,graft,r*.651,r*.914,t,j+k,C,1);
    }
    for(let j=0;j<(down?7:11);j++){
      const v=flow+j*2.391,sh=rnd(j+7,k);
      const at=j===0?down?knee:kink:j<5?lintel:head;
      const reach=(.316+.309*rnd(k+6,j))*h/K;
      const bend=V(at,v+.161,reach*.391,sign*h*(.061+.069*sh));
      const mid=V(bend,v-.281,reach*.376,sign*h*.019);
      const tip=V(mid,v+.397,.248*reach,sign*.119*h);
      const {middle:[,joint,shootAt],spur}=wood(m,[at,bend,mid,tip],r*(.231+.186*sh),.041,'#463a37',r>.964&&j<4?5:4);
      const r1=reach*(.495+.152*rnd(k+37,j));
      plume(m,tip,r1,r1*1.519,v,k*17+j,C,1,down,spur);
      const q=V(shootAt,v+1.114,.34*r1,.409*r1*sign);
      const twig=shoot(m,shootAt,q,r,k,true);
      plume(m,q,r1*.876,r1*1.346,v+1.238,k*73+j,C,1,down,twig);
      const fil=V(joint,v-1.415,r1*.783,-.15*r1);
      line(m,[joint,fil],.151*r,.017,'#635644',3);
      plume(m,fil,r1*.681,r1*1.349,v-.98,k*43+j,C,0,down,joint);
      if(!down&&j%3===2)P.DEPTH_AIR.hang(m,shootAt,min(.25*h,h*.136+j*.441),r*.719,v,k+j,C,10,true);
    }
  }
  function fraction(j){return .5+.5*cos(j*7.43);}
  // 把树荫与树根下的接触色落到已有地形网格上，水、手艺台和路灯不参与。
  function occlusion(m,L,end){
    const list=L.grove;
    if(!list?.length)return;
    const map=new Map();
    for(const [x,y,r,v] of list){
      for(let j=floor((x-r)/12);j<=floor((x+r)/12);j++)for(let n=floor((y-r)/12);n<=floor((y+r)/12);n++){
        const id=65536*j+n;
        if(!map.has(id))map.set(id,[]);
        map.get(id).push([x,y,r*r,v]);
      }
    }
    for(let i=0;i<end;i+=3){
      if(m.m[i/3]!==M.grass)continue;
      const x=m.p[i],y=m.p[i+1],cells=map.get(65536*floor(x/12)+floor(y/12));
      if(!cells)continue;
      let intensity=0;
      for(const [u,v,r,h] of cells){
        const t=((x-u)**2+(y-v)**2)/r;
        if(t<1)intensity=max(intensity,h*(1-t)**2);
      }
      if(intensity<=0)continue;
      m.c[i]*=1-.81*intensity;m.c[i+1]*=1-.69*intensity;m.c[i+2]*=1-.417*intensity;
    }
    delete L.grove;
  }
  function build(m,L,axes){
    const start=m.p.length,cold=L.index===0,seed=L.seed*311,spots=[];
    const fields=L[cold?'canopyData':'meadowData'];
    const {nx,ny,xmin,ymin,step}=L;
    const count=cold?27:21;
    const order=[];
    for(let i=0;i<3178;i++){
      const x=xmin+step*rnd(i+4,seed)*(nx-1),y=ymin+step*rnd(seed,i+3)*(ny-1);
      const e=L.edge(x,y),d=L.clear(x,y);
      if(e<1.683||d<3.569||d>10.94||L.water(x,y)!=null||A.outside(L,x,y,true))continue;
      if(L.pins.some(t=>hypot(t.u-x,t.v-y)<5.07))continue;
      const p=sit(L,x,y,.076);
      if(!p)continue;
      const ceiling=L.roof(x,y),maxHeight=ceiling-p[2];
      if(maxHeight<18.938)continue;
      const k=seed+i,h=rnd(k,21),q=rnd(23,k),g=rnd(7,k);
      const height=min(maxHeight-1.762,(cold?23:13)+(cold?19.4:9.2)*h);
      const r=height*(cold?.034:.0261)*(.77+.479*q);
      // 大板根比树干多占两步。岔路需为反向汇入的角色和从工位绕出的人同时留余量。
      if(cold&&(d<3.52+3.056*r||D.inBerth(L,x,y,4.39*r)))continue;
      // 山榆的冠幅远大于树干。为八面帆的扫掠圆和迎风桅留出生长空间。
      const s=fields.mill;
      if(s){
        const X=x-s.x,Y=y-s.y;
        const ahead=X*s.dx+Y*s.dy-1.57,side=-X*s.dy+Y*s.dx;
        if(hypot(ahead,max(0,abs(side)-s.r))<5.35+r*1.7)continue;
      }
      if(L.solids.some(s=>hypot(x-s.u,y-s.v)<s.r+r*1.73))continue;
      const rank=L.main.reduce((v,p)=>min(v,((x-p[0])**2+(y-p[1])**2)),1e6);
      const bias=rank<108?.338:rank<218?.119:0;
      order.push({k,x,y,p,r,height,ceiling,q,g,weight:g+bias-.112*abs(d-6.22)});
    }
    order.sort((a,b)=>b.weight-a.weight);
    for(const p of order){
      if(spots.length>=count)break;
      if(spots.some(a=>hypot(a.x-p.x,a.y-p.y)<(cold?12.518:14.341)))continue;
      spots.push(p);
      if(cold)pillar(m,L,p.p,p.height,p.r,p.k,false,axes);
      else meadowElm(m,L,p.p,p.height,p.r,p.k,p.q<.255,p.q<.15);
    }
    if(cold){
      // 仅在有实际岩板的边缘长倒悬树。枝叶的最低处给路面留足抬头和跳跃空间。
      const roof=[];
      for(const p of order){
        if(roof.length===12)break;
        const depth=p.ceiling-p.p[2],r=L.edge(p.x,p.y);
        if(depth<32||r>4.557||p.q<.308)continue;
        if(L.eyes.some(([x,y,w,h])=>hypot((x-p.x)/w,(y-p.y)/h)<1.328))continue;
        if(roof.some(a=>hypot(a.x-p.x,a.y-p.y)<20.74))continue;
        roof.push(p);
        const h=min(27.647,(depth-13.89)*.65);
        pillar(m,L,[p.x,p.y,p.ceiling+1.14],h,h*.038,p.k+417,true);
      }
    }
    const small=[];
    for(const p of order.slice().reverse()){
      if(small.length>=(cold?79:87))break;
      if(p.g>.718||small.some(b=>hypot(b.x-p.x,b.y-p.y)<6.49))continue;
      const r=p.q*.777+.74;
      if(L.solids.some(s=>hypot(p.x-s.u,p.y-s.v)<s.r+r*.6))continue;
      small.push(p);
      const b=p.p;
      if(p.g<.38){
        rocklet(m,off(b,0,0,-.261),r*1.132,r*1.961,p.k,p.k,cold?'#726a54':'#afa78b',cold);
        cover(m,L,b,b[2],r*.957,r*4.139);
        if(r<=.769)axes?.push([[b,off(b,0,0,1.61*r)],.96*r,.36*r]);
        const u=V(b,p.k+.24,r*.199,r*1.644-.069);
        line(m,[off(b,0,0,.546*r),u],.039,.018,'#594937',3);
        plume(m,u,r*.646,r*.611,p.k,p.k,palettes[cold?4:0],0);
      }else{
        line(m,[b,off(b,0,0,1.346)],.096,.047,'#614533',4);
        frond(m,b,p.k,cold,4);
      }
      shade(L,b,r*2.241,.491);
    }
    occlusion(m,L,start);
    fields.trees=spots.map(p=>[...p.p,p.r,p.k]);
  }
  // 跟随相机抬高后才会碰到的树杈与树冠，不并入地面寻路。相对每一格本地土面，
  // 两字节按位记录 16 个高度带，保留两层树冠之间的空隙，也不把树顶以上封住。
  const crownBase=7.192,crownStep=2.571;
  function buildCrown(m,L,start){
    const {nx,ny,xmin,ymin,step,raw}=L;
    const bits=new Uint16Array(nx*ny),pts=m.p;
    const stamp=(u,v,z)=>{
      const x=Math.round((u-xmin)/step),y=Math.round((v-ymin)/step);
      if(x<0||y<0||x>=nx||y>=ny)return;
      const k=y*nx+x,h=z-raw.elev[k]-crownBase;
      const lo=floor((h-.401)/crownStep),hi=floor((h+.401)/crownStep);
      if(hi>=0&&hi<16)bits[k]|=1<<hi;
      if(lo!==hi&&lo>=0&&lo<16)bits[k]|=1<<lo;
    };
    for(let i=start;i<m.m.length;i+=3){
      if(m.m[i]!==M.bark&&m.m[i]!==M.leaf)continue;
      const j=3*i,x=pts[j],y=pts[j+1],z=pts[j+2];
      const dx=pts[j+3]-x,dy=pts[j+4]-y,dz=pts[j+5]-z;
      const ex=pts[j+6]-x,ey=pts[j+7]-y,ez=pts[j+8]-z;
      // 沿实三角形在长枝和叶片之间插值。只标有东西的格，避免拿树冠半径
      // 把成片空地的镜头都挤回去。短枝和小叶只需三个端点。
      const l=max(abs(dx),abs(dy),abs(ex),abs(ey),abs(dx-ex),abs(dy-ey));
      const h=max(abs(dz),abs(ez),abs(dz-ez));
      const n=max(1,Math.ceil(max(l/(.602*step),h/(.659*crownStep))));
      for(let a=0;a<=n;a++)for(let b=0;b<=n-a;b++){
        stamp(x+(a*dx+b*ex)/n,y+(a*dy+b*ey)/n,z+(a*dz+b*ez)/n);
      }
    }
    (L.index===4?L.meadowData:L.canopyData).crown=bits;
    return bits;
  }
  function inCrown(L,u,v,z){
    const bits=(L.index===4?L.meadowData:L.canopyData)?.crown;
    if(!bits)return false;
    const x=Math.round((u-L.xmin)/L.step),y=Math.round((v-L.ymin)/L.step);
    if(x<0||x>=L.nx||y<0||y>=L.ny)return false;
    const k=y*L.nx+x;
    if(!bits[k])return false;
    const h=floor((z-L.raw.elev[k]-crownBase)/crownStep);
    return h>=0&&h<16&&!!(bits[k]&(1<<h));
  }
  P.DEPTH_BOUGHS={build,plume,bole,meadowElm,pillar,palettes,shade,occlusion,inCrown,buildCrown};
  (P.geometryModules||={}).depthBoughs=loadDepthBoughs;
})();
