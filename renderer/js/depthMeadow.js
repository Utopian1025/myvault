// 风车坡的旧抽水风车。风轴、偏心销、连杆和井里的活塞共用转角；谷底截住的水回到浅畦。
(function loadDepthMeadow(){
  'use strict';
  const P=window.PP,U=P.DEPTH_UPLAND,D=P.DEPTH_LAND,A=P.DEPTH_ART,B=P.DEPTH_BOUGHS,M=P.g3.MAT;
  const {cos,sin,min,max,abs,hypot,sqrt,PI}=Math,{K,TAU,rnd,ease,clamp,mix}=D;
  const {off,line,blend}=U,{normal,tone,tint,V,rocklet}=A;
  const clay='#985330',wood='#6a462f',under='#47312a',wood2='#9e7546',steel='#414444',brass='#805945',hubAlloy='#966a4c',wetCollar='#60716a',twine='#b89968';
  const point=(s,x,y,h)=>[s.x+s.dx*x-s.dy*y,s.y+s.dy*x+s.dx*y,s.z+h*K];
  function plate(m,o,r,h,a,k,stone){
    const upper=[],lower=[];
    for(let j=0;j<9;j++){
      const t=j*TAU/9+a,u=r*(.844+.259*rnd(k,j)),v=h*(.446+.104*rnd(j,k));
      const top=V(o,t,u,v),low=V(o,t,u*1.06,-v);
      upper.push(top);lower.push(low);
    }
    const hub=off(o,0,0,h*.547);
    for(let j=0;j<9;j++){
      const i=(j+1)%9,col=tone(stone,.838+.211*rnd(j,k));
      m.quad(lower[j],lower[i],upper[i],upper[j],tone(col,.775),M.stone);
      m.tri(upper[j],upper[i],hub,col,M.stone);
    }
  }
  function addMill(m,L){
    // 把叶轮的最低点留在头顶以上，三根柱子落在井围上，不在山路上扣一个看不见的大碰撞盒。
    const x=-2.83,y=115.457,z=L.ground(x,y),a=.639;
    const s=L.meadowData.mill={x,y,z,dx:cos(a),dy:sin(a),top:9.737,r:5.216};
    const Q=(u,v,h)=>point(s,u,v,h),bol=(a,b,r,t,c=wood,n=6,mat=M.bark)=>line(m,[a,b],r,t,c,n,mat);
    const pier=(p,r,h)=>L.solids.push({u:p[0],v:p[1],r,z:p[2]-.624,h:h*K+.624});
    const W=s.top;
    const root=Q(0,0,0);
    B.shade(L,root,4.91,.674);B.shade(L,Q(1.672,-.9,0),3.94,.381);
    pier(root,1.524,4.32);
    const limestone=['#877465','#847765','#897762','#655e54','#7f7864','#79685b','#796f5d'];
    // 堆石井身在坡地上深浅不同，缺角处能看见内圈深色泥灰，顶面有湿过的水痕。
    m.cyl(x,y,z-2.843,z+1.841,1.491,1.352,'#49453f',M.stone,11);
    for(let j=0;j<4;j++){
      const total=15-j%2;
      for(let i=0;i<total;i++){
        const t=(i+j*.458+.059*sin(i+2*j))*TAU/total,q=rnd(i,j+8),rad=1.29-.026*j+.064*q;
        const p=V(root,t,rad);
        const foot=L.ground(p[0],p[1]);
        p[2]=z+.647*j-.274+.058*sin(i+j);
        if(j===0&&foot!=null&&foot<p[2]-.382)rocklet(m,[p[0],p[1],foot-.34],.517,p[2]-foot+.862,t,71*i,'#746959',false);
        plate(m,p,.352+.032*q,.693,t,163+j*81+i,limestone[(j+3*i)%7]);
        if(j<2&&q>.613){
          const moss=V(p,t,.329,.168);
          U.hummock(m,moss,.191+.146*q,.291,.175,i*197+j,['#39342d','#414033','#39442c','#464d32','#506132','#78814b','#97a65c'],M.moss);
        }
      }
    }
    const anchors=[];
    for(let i=0;i<3;i++){
      const angle=TAU*i/3+PI,el=cos(angle),en=sin(angle);
      const post=(level,dist=0)=>Q((1.296-level*.101)*el+dist*en,(1.296-level*.101)*en-dist*el,level);
      const p=post(.563),q=post(W-.062);
      anchors.push({p,q});
      bol(p,q,.188,.131,[wood,'#805433','#5b4332'][i],8);
      for(const h of [.882,1.026,3.94,6.586,W-.591]){
        bol(post(h),post(h+.127),.202-.0048*h,.204-.0048*h,steel,9,M.metal);
        U.ball(m,Q((1.476-h*.108)*el,(1.476-h*.108)*en,h+.062),.058,.113,brass,6,M.metal);
      }
      const foot=V(root,angle+a,1.9);
      const g=L.ground(foot[0],foot[1]);
      if(g!=null){
        foot[2]=g-.372;
        bol(foot,post(1.869),.132,.129,under);
        pier(foot,.198,.612);
        rocklet(m,foot,.469,.879,angle,i*67+713,'#675950',false);
      }
    }
    for(let j=0;j<3;j++){
      const a=anchors[j],b=anchors[(j+1)%3],leg=t=>blend(a.p,a.q,t),next=t=>blend(b.p,b.q,t);
      for(let i=0;i<3;i++){
        const t0=.051+i*.3,t1=t0+.295;
        bol(leg(t1),next(t1),.091,.096,under);
        bol(leg(t0),next(t1),.073,.067,wood2,5);
        if(i<2)bol(leg(t1),next(t0),.047,.049,'#513a30',5);
        const join=blend(leg(t1),next(t0),.506);
        if(i<2)U.ball(m,join,.082,.193,'#84562f',6,M.metal);
      }
    }
    // 迎风的一头留出桨毂，背面挂调向尾舵。片瓦罩住轴瓦与上梁，并有一条换过色的补板。
    bol(Q(-.937,0,W-.239),Q(.824,0,W-.239),.26,.227,under,9);
    bol(Q(-.914,0,W),Q(.738,0,W),.173,.171,steel,9,M.metal);
    for(const t of [-.743,.561])bol(Q(t,0,W),Q(t+.113,0,W),.288,.29,brass,9,M.metal);
    for(const side of [-1,1]){
      for(let j=0;j<7;j++){
        const u=-1+j*.261;
        m.quad(Q(u,.751*side,W+.031),Q(u+.276,.751*side,W+.039),Q(u+.267,0,W+.612),Q(u,0,W+.621),
          tone(j===2&&side===1?'#bb7048':'#824730',.807+.313*rnd(j,42)),M.tile);
      }
    }
    bol(Q(-1.061,0,W+.667),Q(.884,0,W+.667),.088,.064,wood);
    bol(Q(-.555,-.16,W-.304),Q(-4.2,-.182,W+.217),.102,.053,wood);
    const sail=side=>Q(-4.331,-.182,W+side);
    for(let i=0;i<7;i++){
      const a=-.384+i*.161;
      m.quad(sail(a),sail(a+.171),Q(-2.25-a*.046,-.18,W+.226+a*.337),Q(-2.26-a*.046,-.18,W+.169+a*.337),
        i===2||i===4?'#cba760':i===3?'#a55842':'#3b605a',M.plank);
    }
    // 井泵向下接活塞，坡向那一侧的剖半木槽把水送到低处。木槽底部一直嵌在泥土中。
    const pump=Q(.813,0,.775),spout=Q(1.161,0,1.773);
    m.cyl(pump[0],pump[1],pump[2],z+K*2.14,.226,.244,'#39605a',M.metal,10);
    for(const h of [.89,1.859,2.144])m.cyl(pump[0],pump[1],z+h*K-.118,z+h*K+.113,.254,.26,h<1?wetCollar:brass,M.metal,9);
    line(m,[Q(.831,0,1.772),spout,Q(1.396,0,1.722),Q(1.48,0,1.549)],.136,.116,'#706149',9,M.metal);

    const way=s.way=[];
    for(let i=0;i<11;i++){
      const t=i/10,p=Q(1.435+t*3.059,.398*t*t-.814*t,.837-.454*t-.214*t*t);
      const h=L.ground(p[0],p[1]);
      way.push(p);
      if(i%2===0)pier([p[0],p[1],h],.276,.993);
      if(i===2||i===6||i===9){
        bol([p[0],p[1],h-.31],p,.142,.099,'#554535');
        const left=off(p,-s.dy*.31,s.dx*.31,-.097),right=off(p,s.dy*.31,-s.dx*.31,-.097);
        bol(left,right,.084,.082,'#48392a',5);
      }
    }
    for(const side of [-1,1]){
      const lip=way.map((p,i)=>off(p,-s.dy*.211*side,s.dx*.211*side,.223+sin(i)*.023));
      line(m,lip,.089,.076,'#795038',6,M.plank);
      for(let j=1;j<lip.length;j++){
        m.quad(way[j-1],way[j],lip[j],lip[j-1],side===1?'#68523c':'#433f33',M.plank);
        m.quad(lip[j-1],lip[j],off(way[j],0,0,-.231),off(way[j-1],0,0,-.231),side===1?wood2:wood,M.plank);
      }
    }
    const end=way.at(-1);
    // 水头离木唇还有一小段水平速度。按真正落水的平面坐标采样坡面，
    // 不用支脚或水槽中心的高程。喷溅也跟着同一个点，地形重建后位置仍一致。
    const foot=off(end,.212*s.dx,.212*s.dy);
    foot[2]=L.ground(foot[0],foot[1]);s.foot=foot;
    for(let i=0;i<11;i++){
      const c=V(end,TAU*i/11,.327+.485*rnd(i,414));
      const g=L.ground(c[0],c[1]);
      if(g==null)continue;
      rocklet(m,[c[0],c[1],g-.14],.123+.147*rnd(43,i),.26+.32*rnd(85,i),i,i*184,'#787465',true);
    }
    for(let i=0;i<31;i++){
      const t=i*2.399,p=V(root,t,1.688+.772*rnd(i,465));
      p[2]=L.ground(p[0],p[1]);if(p[2]==null)continue;
      const k=i*218+141;
      if(i%4===1)P.BOTANY.fern(m,p,.548+.175*rnd(k,616),t,k,true,false,5);
      else U.tuft(m,L,p,.389+.186*rnd(k,437),k,true);
    }
  }
  // 风帆张在杆和两根拉索之间，帆腹随风弯起。每格的两个端点共享绷紧边，褶线顺风。
  function wheel(m,s,theta,wind,wet,near,t){
    const W=s.top,Q=(x,y,h)=>point(s,x,y,h),C=(x,v,h)=>Q(x,v,W+h);
    const beam=(a,b,r,R,c,n=5,mat=M.bark)=>line(m,[a,b],r,R,c,n,mat);
    const hub=C(1.55,0,0),nose=C(2.667,0,0),count=8;
    beam(C(.681,0,0),nose,.166,.061,steel,7,M.metal);
    beam(C(1.421,0,0),C(1.881,0,0),.463,.307,wood,9);
    beam(C(1.755,0,0),C(1.848,0,0),.368,.348,brass,10,M.metal);
    U.ball(m,nose,.122,.235,hubAlloy,6,M.metal);
    const tilt=theta+.318;
    const pin=C(.818,.365*sin(tilt),.365*cos(tilt));
    const rod=.365*cos(tilt)+W-sqrt(6.28**2-(.365*sin(tilt))**2);
    const slide=Q(.818,0,rod);
    beam(C(.818,0,0),pin,.11,.094,steel,6,M.metal);
    beam(pin,slide,.064,.064,wood2);
    beam(slide,Q(.818,0,2.024),.07,.07,steel,5,M.metal);
    U.ball(m,pin,.132,.289,hubAlloy,7,M.metal);
    U.ball(m,slide,.139,.347,under,7);
    for(let i=0;i<count;i++){
      const a=theta+TAU*i/count,b=sin(a),c=cos(a),r=s.r;
      // 帆骨从毂向外略微前倾。两面相邻帆用同一根桁杆的实际中线：
      // 左缘缝在自己这根杆上，右角经绷索系到下一根杆的麻绳箍上。
      const F=(d,q,dx=0)=>C(1.55+.037*d/r+dx,d*b+q*c,d*c-q*b);
      const corner=.964+.11*sin(i*1.73),C0=tone(i===1?'#e3cca0':i===6?'#d4ac7a':'#f4e8cb',corner);
      const span=near?7:4,cross=near?5:3;
      const sail=(v,w)=>{
        const q=v*w;
        const d=mix(1.013,r-.132,v)-q*.981;
        const l=q*2.351*(1-.111*sin(v*PI));
        const fold=sin(PI*w)*sin(PI*v*.854);
        const depth=-.451*q-.135*fold-.049*sin(11.53*w+.177*sin(t*3+a))*fold*(.361+.89*wind);
        const p=F(d,l,depth);
        const frill=.523+cos(14.18*w-.113*sin(a+t))*fold*.312;
        const N=normal(s.dx+s.dy*.17,s.dy-s.dx*.17,.176*b-.161*c+.239*frill);
        const light=.696+.292*frill+.163*w+.052*v;
        return {p,N,col:tone(C0,light),light};
      };
      const tip=F(r,0),tieRadius=.858*r,delta=TAU/count;
      const tie=F(tieRadius*cos(delta),tieRadius*sin(delta),.037*tieRadius*(1-cos(delta))/r);
      const seam=sail(1,1).p;
      beam(hub,tip,.104,.051,i%3?wood:wood2,5);
      if(near){
        beam(tip,F(r+.144,0),.073,.063,steel,5,M.metal);
        beam(nose,tip,.012,.012,'#5e5143',3);
        beam(F(tieRadius-.048,0),F(tieRadius+.048,0),.077,.073,twine,5);
        beam(tip,seam,.017,.017,under,3);
        beam(seam,tie,.014,.014,twine,3);
      }
      let prev=null;
      // 补过的赭布沿缝边换织片，色块的界线与经纬对齐。
      const patch=tint(C0,'#974a34',.871);
      let cloth=null;
      const color=q=>cloth?tone(cloth,q.light):q.col;
      const tri=(a,b,c)=>m.triN(a.p,b.p,c.p,a.N,b.N,c.N,color(a),color(b),color(c),M.cloth);
      for(let j=0;j<=span;j++){
        const row=[];
        for(let l=0;l<=cross;l++){
          const item=sail(j/span,l/cross);
          if(j&&l){
            cloth=i%3===1&&j===span&&l<cross?patch:null;
            tri(prev[l-1],row[l-1],item);
            if(j>1)tri(prev[l-1],item,prev[l]);
            if(near&&l===cross&&i%3===1)beam(prev[l].p,item.p,.013,.013,'#966444',3,M.cloth);
          }
          row.push(item);
        }
        prev=row;
      }
    }
    if(wet<=.008)return;
    const pulse=.542+.458*cos(tilt+.536),flow=wet;
    if(flow<.006)return;
    const stream=[];
    for(let i=0;i<8;i++){
      const v=i/7;
      stream.push(Q(1.458+.194*v,-.056*v*v,1.566-.666*v*v-.062*v+.032*flow*v));
    }
    line(m,stream,.048*flow*(.929+.145*pulse),.03*flow,'#a3c7bf',5,M.flat);
    const water=.076+.117*flow;
    const lip=(i,side)=>{
      const d=side*.211*water/(.223+.023*sin(i));
      return off(s.way[i],-s.dy*d,s.dx*d,water);
    };
    for(let i=1;i<s.way.length;i++)m.quad(lip(i-1,-1),lip(i,-1),lip(i,1),lip(i-1,1),
      tone('#6d9d99',.886+.217*sin(2.384*i-t*6.681)),M.flat);
    // 木槽末端顺接贴地的砾畦，水头和活塞的脉动错开半程。
    const tip=s.way.at(-1),rim=off(tip,0,0,water);
    const head=off(rim,.146*s.dx,.146*s.dy,-.062);
    const bead=off(s.foot,0,0,.007);
    line(m,[rim,head,bead],.042+.027*flow,.036+.015*pulse,'#99b3aa',5,M.flat);
    if(near){
      for(let j=0;j<4;j++){
        const k=(t*(1.9+j*.17)+j*.374)%1;
        const v=V(bead,j*2.44,.032+.16*k,.336*k*(1-k));
        U.ball(m,v,.031*(1-k)*flow,.078*(1-k)*flow,'#c2ddd2',4);
      }
    }
  }
  // 草甸的大远景由共用底草铺开。这里补人靠近时能看清的分枝、萼、草叶与匍匐茎，
  // 一丛里的茎、叶和枝头以同一高度计风，从地面向上渐强。根不飘，花也不会甩脱茎。
  const UP=normal(0,0,1);
  function leaf(m,p,a,len,bend,h,w,base,light){
    // 叶腹顺主脉折起，外缘用真叶面裁切，斜侧看仍留圆弧。
    const spine=V(p,a,len*.462,h*.539+bend),tip=V(p,a,len,h);
    const l=V(spine,a-PI/2,w,-.34*w),r=V(spine,a+PI/2,w,-.34*w);
    A.lamina(m,p,l,spine,r,tip,base,light,2);
  }
  function bells(m,p,s,a,k){
    // 阳坡的沙参花。竖茎上两节轮生，短梗先上挑再垂下，蓝灰从萼下向外口变浅。
    const stem='#4e6034',low=tone('#35513b',1),hi=tone('#778d58',1);
    const u=V(p,a,.067*s,1.086*s);
    const v=V(u,a+.385,.155*s,.856*s);
    const top=V(v,a+.272,.176*s,.519*s);
    line(m,[p,u,v,top],.017*s,.009*s,stem,3,M.leaf);
    for(let j=0;j<5;j++){
      const center=j<3?u:v;
      leaf(m,center,a+j*2.391+.804,(j<3?.372:.236)*s,.083*s,.147*s*sin(j*4)-.068*s,.082*s,low,hi);
    }
    const pale=tint('#cbd4df','#b6c6da',rnd(k,91));
    const blue=tint('#776ea1','#7d97af',rnd(k,23));
    for(let j=0;j<3;j++){
      const node=j===2?top:v,t=a+j*2.787+.377*sin(k+j);
      const turn=V(node,t,.159*s,.211*s),neck=V(node,t,(.241+.078*rnd(k,j))*s,(.059+.117*rnd(j,k))*s);
      const r=(.091+.027*rnd(71,k+j))*s;
      line(m,[node,turn,neck],.009*s,.006*s,stem,3,M.leaf);
      const inside=V(neck,t,.143*r,-.836*r),mouth=V(neck,t,.789*r,-(2.277+.817*rnd(j,k+21))*r);
      const lip=tint(blue,pale,.547+.122*sin(k+j));
      const upper=i=>V(inside,t+TAU*i/5,.642*r);
      const lower=i=>V(mouth,t+TAU*i/5,r,-.235*r*cos(TAU*i/5));
      const N=i=>normal(cos(t+TAU*i/5),sin(t+TAU*i/5),.458);
      let A=upper(0),C=lower(0),n=N(0);
      for(let i=1;i<=5;i++){
        const theta=t+TAU*(i-.5)/5;
        const B=upper(i),D=lower(i),v=N(i);
        const bract=V(inside,theta,.754*r,-.417*r);
        m.triN(neck,A,B,UP,n,v,low,blue,blue,M.flat);
        m.triN(neck,V(neck,theta+.449,.197*r),bract,UP,n,N(i-.5),low,low,hi,M.leaf);
        m.triN(A,C,B,n,n,v,blue,lip,blue,M.flat);
        m.triN(B,C,D,v,n,v,blue,lip,lip,M.flat);
        const q=V(mouth,theta-.301,1.194*r,-.471*r),l=V(mouth,theta,1.252*r,-(.618+.227*sin(i+j+k))*r);
        const r0=V(mouth,theta+.297,1.199*r,-.528*r);
        m.triN(C,q,l,n,N(i-.741),N(i-.5),lip,pale,pale,M.flat);
        m.triN(C,l,D,n,N(i-.5),v,lip,pale,lip,M.flat);
        m.triN(l,r0,D,N(i-.5),N(i-.293),v,pale,pale,lip,M.flat);
        A=B;C=D;n=v;
      }
      // 略长于花筒的花柱，接到萼底。只在低头近看时显出一根淡色细丝。
      const tip=V(mouth,t,.079*r,-.66*r);
      m.triN(neck,off(tip,.009*s,0),off(tip,-.009*s,0),UP,UP,UP,blue,pale,pale,M.flat);
    }
  }
  function clover(m,p,s,a,k){
    const old=tone('#345338',1),rim=tint('#6f914c','#8ca45d',rnd(k,8)),stripe=tint(rim,'#cfca82',.486);
    const heel=V(p,a,.122*s,.094*s),node=V(heel,a+.42,.049*s,.398*s);
    line(m,[p,heel,node],.013*s,.009*s,'#61783c',3,M.leaf);
    const r=.173*s;
    for(let j=0;j<3;j++){
      const t=a+j*TAU/3;
      const middle=V(node,t,r*.752,.123*s),notch=V(node,t,r*.851,.061*s);
      const center=V(node,t,r*.403,.109*s);
      for(const side of [-1,1]){
        const ex=V(middle,t+side*PI/2,.526*r,-.068*s);
        const base=V(center,t+side*PI/2,.421*r,-.061*s);
        const tip=V(V(middle,t,r*.224),t+side*PI/2,.284*r,-.029*s);
        const norm=normal(-side*.263*sin(t),side*.263*cos(t),1);
        m.triN(node,base,center,UP,norm,UP,old,stripe,old,M.leaf);
        m.triN(center,ex,base,UP,norm,norm,old,rim,stripe,M.leaf);
        m.triN(center,notch,tip,UP,UP,norm,old,rim,rim,M.leaf);
        m.triN(center,tip,ex,UP,norm,norm,old,rim,rim,M.leaf);
      }
    }
  }
  function iris(m,p,s,a,k){
    // 潮湿岸边。内侧新叶窄而挺，朝外的去岁叶倒伏，鞘边保留一两段茶色短穗。
    const lo=tone('#254638',1),hi=tint('#739153','#8eab6e',rnd(k,47));
    for(let j=-3;j<=3;j++){
      const old=abs(j)===3&&rnd(k+j,14)>.325;
      const angle=a+(j>0?PI:0)+.482*sin(k+j*4.2);
      const l=(.114+abs(j)*.159)*s,h=(old?.624:2.324-.365*abs(j)+.361*rnd(k,84+j))*s;
      const colors=old?tone('#b49759',1):hi;
      const mid=V(p,angle,.424*l,(old?.613:.318)*s+.563*h),tip=V(p,angle,l,h);
      const b=V(p,angle-.465,.067*s,-.014*s),lateral=angle+PI/2;
      const bend=V(blend(mid,tip,.558),angle,.013*s,.077*s);
      const nl=normal(-.415*cos(angle),-.415*sin(angle),.632);
      for(const sign of [-1,1]){
        const side=V(mid,lateral,.051*s*sign,-.039*s);
        const top=V(bend,lateral,.031*s*sign,-.029*s);
        const N=normal(nl[0]-sin(angle)*.51*sign,nl[1]+cos(angle)*.51*sign,.653);
        const tint0=tint(lo,colors,.536);
        m.triN(b,mid,side,nl,nl,N,lo,tint0,tint0,M.leaf);
        m.triN(side,mid,bend,N,nl,nl,tint0,tint0,colors,M.leaf);
        m.triN(side,bend,top,N,nl,N,tint0,colors,colors,M.leaf);
        m.triN(top,bend,tip,N,nl,nl,colors,colors,colors,M.leaf);
      }
    }
    if(rnd(k,66)<.291)return;
    const limb=V(p,a+.361,.129*s,1.539*s),top=V(limb,a+1.77,.083*s,.724*s);
    const spike=V(limb,a-.531,.149*s,.483*s);
    line(m,[p,limb,top],.019*s,.006*s,'#708146',3,M.leaf);
    line(m,[limb,spike],.047*s,.032*s,rnd(k,23)<.394?'#926539':'#beaa62',4,M.flat);
  }
  function brake(m,p,s,a,k){
    // 山榆或石根投下的荫带。主脉转向亮处，尾端卷曲，羽片从根部向上缩成小尖。
    const low=tone('#2e503e',1),top=tint('#5f8854','#779e68',rnd(k,93));
    for(let j=0;j<2;j++){
      const t=a+j*2.318,sz=s*(.623+.374*rnd(k,j)),q=V(p,t,.279*sz,1.384*sz);
      const end=V(q,t,.32*sz,-.173*sz);
      line(m,[p,q,end],.012*sz,.006*sz,'#5b7247',3,M.leaf);
      for(let i=0;i<6;i++){
        const b=i<3?blend(p,q,.323+.206*i):blend(q,end,(i-3)*.283);
        const span=(.191-.018*i)*sz;
        for(const side of [-1,1]){
          const v=t+side*1.194;
          const d=V(b,v,span,span*.786),mid=V(b,v-.391*side,span*.654,span*.96);
          m.triN(b,d,mid,UP,normal(cos(v),sin(v),.98),UP,low,top,top,M.leaf);
        }
      }
    }
  }
  function oat(m,p,s,a,k){
    const bend=V(p,a,.146*s,1.423*s),tip=V(bend,a,.257*s,.628*s);
    const dull=tone('#8c7339',1),husk=tint('#c6a661','#ded199',rnd(55,k));
    line(m,[p,bend,tip],.013*s,.007*s,'#9c904a',3,M.leaf);
    for(let j=0;j<7;j++){
      const o=blend(bend,tip,j/7),t=a+1.03*(j%2?-1:1),u=V(o,t,.062*s,.116*s);
      const v=V(o,t,.123*s,.318*s),q=V(u,t+1.57,.03*s);
      m.triN(o,u,q,UP,UP,UP,dull,husk,dull,M.leaf);
      m.triN(q,u,v,UP,UP,UP,dull,husk,husk,M.leaf);
    }
  }
  // 麦芒台背风坡的野麦，先直起，穗轴再沿常风向下弯。每枚小穗
  // 贴在轴上，细芒从护颖尖继续伸出。路边只有疏草，走到台边才成片。
  function awn(m,p,s,a,k){
    const t=.691+.34*sin(a)+.245*sin(k),straw=tint('#947841','#b1a260',rnd(k,23));
    const joint=V(p,t,.044*s,.872*s),base=V(joint,t,.137*s,.975*s);
    const neck=V(base,t,.133*s,.458*s),end=V(neck,t,.197*s,.141*s);
    const stem=tone('#73713a',1),pale=tint('#9e924e','#d5b574',rnd(k,12));
    line(m,[p,joint,base,neck,end],.014*s,.007*s,straw,3,M.leaf);
    leaf(m,joint,t+2.454,.381*s,.403*s,.214*s,.044*s,stem,straw);
    leaf(m,blend(joint,base,.343),t-.636,.383*s,.296*s,.416*s,.029*s,stem,pale);
    for(let i=0;i<8;i++){
      const l=t+(i%2?1:-1)*(1.423-.088*i);
      const r=i<4?blend(base,neck,i*.25):blend(neck,end,i*.25-1);
      const turn=.051+.01*i,height=.236-.019*i;
      const x=V(r,l,.036*s,height*s*.45),lip=V(x,t,turn*s,height*s*.32);
      const side=V(x,l+.952,.034*s),back=V(x,l-.942,.029*s);
      const tip=V(V(lip,l,.049*s),t,(.057+.014*i)*s,height*s*.897);
      m.triN(r,back,side,UP,UP,UP,stem,pale,straw,M.leaf);
      m.triN(back,side,lip,UP,UP,UP,straw,pale,straw,M.leaf);
      m.triN(lip,V(lip,l,.009*s),tip,UP,UP,UP,straw,straw,pale,M.leaf);
    }
  }
  function verge(m,L,sample){
    const {trees,mill}=L.meadowData,seen=[],seed=L.seed+371;
    const steps=[bells,clover,iris,brake,oat],minClear=[1.689,1.159,1.547,1.697,1.537];
    // 靠近可工作植物、拾取点、篮舱和水槽时，先让出脚位、视线与手的运动空间。
    const empty=(p,size)=>{
      if(hypot(p[0]-L.start.u,p[1]-L.start.v)<2.79+size)return false;
      if(L.edge(p[0],p[1])<size+.187||L.roof(p[0],p[1])-p[2]<8.7)return false;
      if(L.pins.some(q=>hypot(p[0]-q.u,p[1]-q.v)<(q.kind==='work'?3.127:q.i===4?4.482:1.99)))return false;
      if(L.solids.some(q=>abs(q.u-p[0])<q.r+size&&abs(q.v-p[1])<q.r+size&&
        q.z<p[2]+3.6&&q.z+q.h>p[2]&&hypot(p[0]-q.u,p[1]-q.v)<q.r+size))return false;
      return !D.inBerth?.(L,p[0],p[1],size);
    };
    function pocket(x,y,id,k,dir,count,q=1,plant=steps[id]){
      for(let j=0;j<count;j++){
        const key=k+j*571,offset=j===0?0:.189+.437*sqrt(j)*rnd(key,15);
        const t=dir+j*2.394+.244*rnd(key,53),u=x+offset*cos(t),v=y+offset*sin(t);
        const z=L.ground(u,v);
        if(z==null||L.clear(u,v)<minClear[id])continue;
        const w=L.water(u,v);
        if(w!=null&&(id!==2||w-z>.297))continue;
        const size=(.796+.377*rnd(key,69))*q;
        const p=[u,v,z-.064];
        if(!empty(p,(id===1?.337:.594)*size))continue;
        if(seen.some(s=>abs(u-s[0])<.136&&abs(v-s[1])<.136))continue;
        seen.push(p);
        const begin=m.w.length;
        plant(m,p,size,t,key);
        const end=m.w.length;
        // 草茎和叶柄按真实高度同相弯曲。叶片还带有脉络、轮廓和卷边，不可整段改写成普通风场。
        for(let n=begin;n<end;n++){
          const tex=m.w[n],weight=Math.round(7*ease(.02,2.242,m.p[3*n+2]-z));
          m.w[n]=(m.m[n]&31)===M.leaf&&tex>=2097152&&tex<4194304?
            2097152+(tex&262143)+weight*262144:weight/64;
        }
        sample?.(id,p,begin,end,key);
      }
    }
    // 降雨从低坡汇入浅滩。只在现有泉盆的真实岸线两边长菖蒲，留出低开口与砂砾滩。
    for(const [i,w] of L.sheets.entries()){
      for(let j=0;j<15;j++){
        const k=seed+311*i+97*j,t=j*TAU/15+.28*sin(i*1.883+j*2.84);
        if(sin(t*2+i*.731)<-.618)continue;
        for(let h=0;h<16;h++){
          const r=.106+.097*h,x=w.x+r*w.rx*cos(t),y=w.y+r*w.ry*sin(t);
          const z=L.ground(x,y);if(z==null||z<w.z-.104||z>w.z+.424)continue;
          pocket(x,y,2,k,t+PI/2,4,1.115);break;
        }
      }
    }
    // 槽边和林下多留素色，靠阴翳与株形区别于明坡的花带。
    const tip=mill.way.at(-1);
    for(const side of [-1,1])pocket(tip[0]+mill.dy*.863*side,tip[1]-mill.dx*.863*side,2,seed+544*side,1.844,3,.774);
    for(const [x,y,z,r,k] of trees){
      const t=.816+k*.751;
      for(let j=0;j<2;j++){
        const a=t+j*2.467,d=r*2+1.383+.761*rnd(k,j);
        pocket(x+d*cos(a),y+d*sin(a),3,k+457*j,a,3,.953);
      }
    }
    const tuft=L.pins.find(p=>p.i===7);
    for(let j=0;j<37;j++){
      const k=seed+137*j,u=tuft.u-4.786+8.561*rnd(k,98),a=(u-tuft.u)*.834;
      const v=tuft.v-3.929+.619*sin(a)+.358*cos(a*2.366)+rnd(k,104)*1.526;
      pocket(u,v,4,k,.793,j%4===0?4:2,.917+.317*rnd(k,41),awn);
    }
    // 先沿实际小径取样，再按地形、树与水判定。每段路各自分出开花处、秣草和低矮的三叶草，
    // 组合在弯道向外延伸，避开道路正中央。
    for(const [row,path] of L.paths.entries())for(let i=1;i<path.length;i++){
      const p=path[i-1],q=path[i],theta=Math.atan2(q[1]-p[1],q[0]-p[0]);
      const long=hypot(q[0]-p[0],q[1]-p[1]);
      const key=seed+i*383+row*2381,n=row?2:4;
      for(let j=0;j<n;j++){
        const k=key+j*79,f=(j+.187+.616*rnd(k,2))/n;
        const sign=sin(k+row*2.19)<0?1:-1;
        const lead=min(.327,3.4/long+.109*rnd(k,86));
        const mid=blend(p,q,j===0?lead:f);
        const side=theta+sign*PI/2;
        const bank=V(mid,side,2.026+2.225*rnd(k,76));
        const [x,y]=bank,shade=L.edge(x,y)<3.084||trees.some(t=>hypot(x-t[0],y-t[1])<3.76);
        const cold=L.sheets.some(w=>hypot((x-w.x)/w.rx,(y-w.y)/w.ry)<1.12);
        const lush=cos(.118*x+.074*y)+.628*sin(.155*y-.138*x);
        const id=shade?3:cold?2:!j||lush>.683?0:4;
        pocket(x,y,id,k,side,id===0?2:id===3?2:4,.838+.253*rnd(k,17));
        if(!shade&&!cold&&j!==n-1){
          const c=V(mid,side,1.446+.777*rnd(k,21));
          pocket(c[0],c[1],1,k+1663,theta,4,.843+.258*rnd(k,19));
        }
      }
    }
  }
  // 侧沟留着村人垒的旱石堤。先在碎坡上找每块基石的落点，再向上交错压缝，
  // 旧堤低端几块落到草地里，下面的过路带与上面供小草扎根的缝都留出来。
  function bank(m,L,obstacles){
    const site=L.pins.find(p=>p.i===2),seed=L.seed+763;
    const colors=['#837663','#817d67','#6c695f','#958572','#736959','#827d73'];
    const stone=(x,y,z,w,d,h,turn,key,old)=>{
      const co=cos(turn),si=sin(turn),r=(a,b,height)=>[x+a*co-b*si,y+a*si+b*co,z+height];
      const shape=[[-1,-.453],[-.571,-.941],[.496,-.933],[1,-.436],[.952,.592],[.44,.974],[-.548,.926],[-1,.332]];
      const slope=.189*sin(key*.693);
      const surface=colors[Math.floor(rnd(key,16)*colors.length)],base=tone(surface,old?.661:.731);
      const top=tint(surface,old?'#71825c':'#bda97f',.288);
      let last;
      for(let j=0;j<3;j++){
        const row=[];
        for(let i=0;i<shape.length;i++){
          const [u,v]=shape[i],k0=rnd(key+i,17),k1=rnd(key+8,j*8+i);
          const f=[.946,1,.864][j]*(.837+.232*k0+.112*k1);
          const p=r(w*(u*f+.179*(k1-.5))+d*.061*j,d*(v*f+.224*(k0-.5)),
            h*([-.157,.736,.994][j]+.157*(k0-.43)+.129*(k1-.65)+u*slope));
          row.push(p);
        }
        if(last)for(let i=0;i<8;i++){
          const l=(i+1)%8,c=tone(j===2?top:base,.773+.368*rnd(key+1,i));
          const a=last[i],b=last[l],d=row[i],e=row[l];
          if(j===2||i<3){m.quad(a,b,e,d,c,M.stone);continue;}
          const rise=.149+.671*rnd(key+2,i);
          const p=off(blend(blend(a,b,.431),blend(d,e,.512),rise),.021,.046+.055*rnd(key+3,i));
          m.tri(a,b,p,tone(c,.867),M.stone);m.tri(d,e,p,tone(c,1.143),M.stone);
          m.tri(b,e,p,tone(c,.936),M.stone);m.tri(d,a,p,c,M.stone);
        }
        last=row;
      }
      const cap=r(w*.119,-.098*d,1.046*h);
      for(let i=0;i<8;i++)m.tri(last[i],last[(i+1)%8],cap,top,M.stone);
      return cap;
    };
    const base=j=>[site.u+(j-5.216)*.837+.124*sin(j*2.861),
      site.v-4.293+.217*cos(j*.784)-.036*(j-6)**2];
    const rows=[1,2,3,4,4,3,4,3,3,2,1,1];
    for(let j=0;j<rows.length;j++){
      const k=seed+771*j,n=rows[j],[x,y]=base(j),h=L.ground(x,y);
      if(h==null)continue;
      let cap;
      for(let i=0;i<n;i++){
        const shift=(i%2?.218:-.051)+.143*sin(i+j*2.971);
        const wide=(.417+.189*rnd(k,i+2))*(i===0?1.168:1);
        const seam=h=>.212*sin(k+h*3.881)+.047*sin(.783*k);
        const low=i?h+.782*i-.029+seam(i):h-.36,high=h+.782*(i+1)+seam(i+1);
        const p=stone(x+shift,y-.069*i,low,wide,.433-.019*i,high-low+.047,
          .049*(6-j)+.231*cos(j*4.42+i),k+93*i,i!==1);
        if(i>0&&i!==n-1&&rnd(k,i)>.312){
          const root=off(p,-.094,.223,-.146);
          for(let l=0;l<5;l++)leaf(m,root,.604+.513*l,.223+.193*rnd(k+l,i),.152,-.348+.264*sin(k+l),
            .052,tone('#2c4126',1),tone('#7d8949',1));
        }
        cap=p;
      }
      obstacles.push({u:x+.119,v:y-.088,z:h-.44,h:cap[2]-h+.523,r:.645,bank:true});
      B.shade(L,[x,y,h],1.663,.429);
      if(j%3===1){
        const root=off(cap,.036,.049,-.048);
        for(let l=0;l<6;l++)leaf(m,root,.603+2.446*l,.159+.144*rnd(k,l),.302,.263+.248*sin(k+l),
          .047,tone('#48522a',1),tone('#9eaa55',1));
      }
      if(j%3===0){
        const c=U.sit(L,x-.184,y+.543,.081);
        if(c)rocklet(m,c,.278,.44,j*1.87,k,'#777868',false);
      }
      if(j===1||j===7||j===9){
        const c=U.sit(L,x+.157,y+.576,.096);
        if(c)brake(m,c,.835+.239*sin(k),1.947,k+7);
      }
      if(j===4||j===8){
        const p=off(cap,.019,.173,-.162);
        brake(m,p,.603,1.568,k+2);
      }
    }
  }
  // 废鸟台只剩一根用木楔撑过的旧桩。歪斜的横木在头顶以上，不给路面放一整堵空气墙。
  function roost(m,L,obstacles){
    const site=L.pins.find(p=>p.i===6),b=U.sit(L,site.u+2.414,site.v+2.259,.168);
    if(!b)return;
    const k=L.seed+768,C=['#795238','#674737','#84614a','#867053','#684d36'];
    const top=off(b,-.074,.131,8.937),foot=off(b,0,0,-.411);
    const turn=1.237,a=V(top,turn,1.228),d=V(top,turn,-1.117,-.074);
    const rod=(a,b,w,c=wood,r=w,n=6,mat=M.bark)=>line(m,[a,b],w,r,c,n,mat);
    line(m,[foot,off(b,.049,-.01,2.666),off(b,-.081,.094,6.096),top],.265,.182,C[1],8);
    const along=(x,y,h)=>off(top,cos(turn)*x-sin(turn)*y,sin(turn)*x+cos(turn)*y,h);
    const slat=(x,y,z,w,h,len,c)=>{
      const side=s=>[along(x-len,y-w,z),along(x+len,y-w,z+.077),along(x+len*.94,y+w,z+.035),along(x-len+.114,y+w,z-.028)].map(p=>off(p,0,0,h*s));
      const p=side(-1),q=side(1);
      m.quad(...p,tone(c,.713),M.plank);m.quad(...q,tone(c,1.123),M.plank);
      for(let j=0;j<4;j++)m.quad(p[j],p[(j+1)%4],q[(j+1)%4],q[j],c,M.plank);
    };
    for(let i=0;i<9;i++){
      const p=V(b,2.399*i,.371+.094*rnd(k,i));p[2]=L.ground(...p)-.047;
      rocklet(m,p,.181+.094*rnd(i,k),.578+.362*rnd(i+3,k),i,k+i,'#756755');
    }
    for(let j=0;j<2;j++){
      const c=off(blend(foot,top,.433+.036*j),.075,-.044);
      rod(c,off(c,0,0,.162),.257,'#645239',.259,9,M.metal);
    }
    // 斜撑抱住主杆，青铜抱箍有两处磨亮的扣子，旧木与后来换上的木楔不同色。
    for(const side of [-1,1]){
      const p=along(.413*side,-.37,-.226),q=along(.413*side,.364,-.226);
      rod(along(0,0,-2.204),p,.104,side===1?C[2]:C[0],.089);
      rod(along(0,0,-2.017),q,.086,C[2],.077);
      rod(along(.413*side,-.94,-.224),along(.413*side,.843,-.224),.098,C[1]);
      U.ball(m,off(p,.079,0,.061),.034,.091,hubAlloy,5,M.metal);
    }
    rod(d,a,.114,C[1],.087);
    for(let j=-3;j<=3;j++)slat(.044*sin(j*2.19),j*.217,.058,.116,.069,
      j===-3?.543:j===2?.814:1.128+.074*rnd(k,j+8),C[(j+3)%5]);
    for(let j=0;j<4;j++){
      const h=7.613+.092*j;const p=blend(foot,top,h/9.348);
      rod(p,off(p,0,0,.087),.229,j%2?'#9a7848':'#b2966a',.224,10,M.cloth);
    }
    const nest=along(.021,.04,.206);
    const rim=[];
    for(let j=0;j<=84;j++){
      const t=j*TAU/14,r=.201+.439*sqrt(j/84),h=.021+.666*j/84+.024*sin(j*1.573);
      rim.push(V(nest,t,r,h));
    }
    line(m,rim,.068,.051,'#5c402b',4);
    for(let j=0;j<44;j++){
      const t=j*2.381,r=.192+.459*sqrt(j/44),a=V(nest,t,r,.028+j*.0155);
      const u=V(a,t+.612*PI,.427+.268*rnd(k,j),.027+.264*rnd(k+44,j));
      const v=V(a,t-.428*PI,.452+.269*rnd(j,88),.237*rnd(k+64,j));
      line(m,[u,a,v],.023+.016*rnd(k,j),.015,C[j%5],4);
    }
    // 内壁泥、草、枝层相接。高处的旧巢既没有假入口也没有不可拾的蛋。
    U.hummock(m,nest,.637,.518,.367,k,['#47382e','#4d3629','#645033','#796040','#8a663c','#926e49','#997c54'],M.flat);
    for(let j=0;j<13;j++){
      const a=j*2.448,p=V(nest,a,.249,.231),q=V(p,a,.684+.289*rnd(k,j),.781+.306*rnd(k,j+26));
      line(m,[p,V(nest,a,.48,.465),q],.027,.008,j%3?'#c2a06c':'#93623a',3,M.flat);
    }
    const stump=V(b,turn+1.57,.245,.741),chip=V(stump,turn+.92,.039,1.07);
    rod(stump,chip,.123,'#685838',.071);
    for(let j=0;j<8;j++){
      const a=2.349*j,r=.346+rnd(j,k)*.322,p=V(b,a,r);
      p[2]=L.ground(...p)-.063;
      if(j%3===0)brake(m,p,.623,a,k+j);else clover(m,p,.86,a,k+j);
    }
    obstacles.push({u:b[0],v:b[1],z:b[2]-.379,r:.443,h:9.183,roost:true},
      {u:top[0],v:top[1],z:top[2]-.521,h:2.072,r:1.331,roost:true});
    B.shade(L,b,1.723,.412);
  }
  function overhead(L,s){
    // 跟随镜头能从山路向上摆到风帆里。限界随扫掠圆逐列收窄，最低点高于站立净高。
    // 留出柱间和帆下的空地，避开主路植树、铺草和拾取的判断。
    const rib=(x,y,h,r,d)=>{
      const [u,v,z]=point(s,x,y,h);
      L.solids.push({u,v,z,r,h:d*K,mill:true});
    };
    const radius=s.r+.287;
    for(let i=-8;i<=8;i++){
      const y=i*.688,a=max(0,abs(y)-.407),half=sqrt(radius*radius-a*a);
      rib(1.928,y,s.top-half,1.082,2*half);
    }
    rib(0,0,4.293,.813,s.top-3.55);
    for(let i=1;i<=5;i++)rib(-i*.79,-.175,s.top-.451,.47,1.221);
  }
  function build(m,L){
    U.build(m,L);
    const stones=[];
    bank(m,L,stones);roost(m,L,stones);
    L.meadowData={field:U.field(m,L,false,stones)};
    addMill(m,L);
    const start=m.m.length;
    L.solids.push(...stones);
    B.build(m,L);
    B.buildCrown(m,L,start);
    verge(m,L);
    overhead(L,L.meadowData.mill);
  }
  function dyn(m,L,o){
    U.dyn(m,L,o);
    U.closeField(m,L.meadowData?.field,o);
    const s=L.meadowData?.mill;
    if(!s||!o.eye)return;
    const t=o.t||0,eco=o.eco,wind=clamp(eco?.wind??.18);
    const flow=eco?.pump??(eco?.ready?0:.312);
    const d=hypot(s.x-o.eye[0],s.y-o.eye[1],(s.z+s.top*K-o.eye[2])/K);
    // 用同一根轴驱动，风向稳定时有微风脉动。重复画同一帧、回到桌面再展开都不倒转。
    const rpm=3.968*max(0,wind-.018)*(.94+.091*sin(t*.427)+.089*cos(t*.194+.88));
    const dt=s.t==null?0:clamp(t-s.t,0,.512);
    s.omega??=rpm;
    s.omega+=(rpm-s.omega)*(1-Math.exp(-dt*1.418));
    s.theta=((s.theta??.43)+s.omega*dt)%TAU;
    s.t=t;
    if(d<97.4)wheel(m,s,s.theta,wind,flow,d<32,t);
  }
  P.DEPTH_MEADOW={build,dyn,verge,aim:U.aim};
  (P.geometryModules||={}).depthMeadow=loadDepthMeadow;
})();
