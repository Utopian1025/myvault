// 崖口长在现有岩壁上。只在有岩芯、高过行人的地方悬挑，轮廓、植被和湿痕沿同一条断层延续。
(function loadDepthAir(){
  'use strict';
  const P=window.PP,D=P.DEPTH_LAND,B=P.BOTANY,A=P.DEPTH_ART,{MAT:M,hex}=P.g3;
  const {rnd,TAU,PI,ease,mix,clamp,K}=D,{sin,cos,hypot,floor,min,max,abs}=Math;
  const {V,normal,tint,tone,rocklet}=A;
  const add=(p,x,y,z)=>[p[0]+x,p[1]+y,p[2]+z];
  const along=(p,a,d,r,h)=>[p[0]+d*cos(a)-r*sin(a),p[1]+d*sin(a)+r*cos(a),p[2]+h];
  const rope=(m,pts,r,R,c,mat=M.bark,n=4)=>P.CITY.rootLine(m,pts,r,R,c,mat,n);
  const stone=[
    ['#35373b','#6c6962','#99927b','#c2bd99'],
    ['#544641','#a87659','#bd9974','#ebe1bd'],
    ['#37313e','#625c76','#9d92a7','#c6b3ac'],
    ['#3a383b','#77625e','#ab8b70','#cfb592'],
    ['#4b4747','#847b69','#bab396','#f4e6c6'],
    ['#494849','#7e6f68','#9e877b','#c2b197'],
    ['#453638','#805149','#bc805c','#eea876'],
    ['#2d2a42','#45485b','#85799f','#bdc4db']
  ];
  const herbage=[
    ['#2d3a2e','#4f6944','#91a75b','#c6d288'],
    ['#564543','#8c5a43','#c38243','#e6b067'],
    ['#263838','#38514d','#496965','#8daba3'],
    ['#313b39','#455951','#6e7b6a','#aba981'],
    ['#475538','#6c7c42','#b2af56','#ede08c'],
    ['#2f403a','#597251','#96a367','#c0c880'],
    ['#462f36','#68423e','#9e7853','#d3ab71'],
    ['#22263a','#353e5e','#546184','#98adc6']
  ];
  function hang(m,p,len,r,a,k,pal,n,wet=false){
    const old=m.sway;
    const mid=V(p,a+.418,r*.149,-.227*len),c=V(mid,a-.684,r*.087,-.301*len);
    const end=V(c,a+.706,r*.131,-.472*len);
    rope(m,[p,mid,c,end],min(.071,.024*r),.011,pal[0],M.bark,3);
    const t=k*.722;
    m.sway=4;
    for(let i=0;i<n;i++){
      const f=(i+rnd(k,i)*.506)/n,side=i%2?1:-1;
      const v=f<.227?p:f<.528?mid:c,w=f<.227?mid:f<.528?c:end;
      const u=f<.227?f/.227:f<.528?(f-.227)/.301:(f-.528)/.472;
      const base=v.map((x,j)=>mix(x,w[j],u));
      const b=a+.384*cos(i+t)+side*1.354;
      const size=r*(.323+.192*rnd(k+4,i))*(1-.536*f);
      const point=V(base,b,size,-size*(wet?3.:1.64));
      const crease=V(base,b-.211*side,size*.533,-size*.288);
      const left=V(crease,b-1.44,size*.268,-size*.266);
      const right=V(crease,b+1.44,size*.29,-size*.219);
      const leaf=tone(pal[i%4===2?2:1],.784+.523*rnd(k+2,i));
      A.lamina(m,base,left,crease,right,point,pal[0],leaf,4);
    }
    m.sway=old;
  }
  // 岩台的背缘始终留在同一条壁缝内。下部与深色泥岩连成一片，上部硬岩伸出，
  // 外沿露出被风割掉的小角。过渡到回流岩阶后石台变薄，节理开始垂下吸水的细根。
  function spur(m,p,a,r,h,k,green,index,support){
    const wet=index===3,[base,high]=support,n=7+floor(2*rnd(k,19));
    const sig=rnd(k,261),bend=rnd(k,7)-.5,old=m.sway;
    const width=r*(wet?.831:1.018)*(.931+.674*sig),face=r*(.55+.518*rnd(k,509));
    const ledge=wet?.683:.547+.212*rnd(k,361),bias=.15*sin(k*.638);
    const contour=[[0,.21,.33],[ledge-.258,.458,.66],[ledge-.133,.563,.846],[ledge-.058,.522,.863],
      [ledge+.073,1.037,1],[ledge+.187,.948,1.08],[1,.878,.991]];
    const paint=wet?['#314344','#53716a','#6a7c72','#a4a18a']:['#4f4644','#755a4c','#9f8064','#c4a279'];
    const underside=normal(.14*cos(a),.14*sin(a),-1),up=normal(-.127*cos(a),-.127*sin(a),1);
    const link=(x,y,z,k=1)=>m.triN(x.pt,y.pt,z.pt,x.n,y.n,z.n,tone(x.c,k),tone(y.c,k),tone(z.c,k),M.rock);
    const foot={pt:base,n:underside,c:hex(paint[0])},heel={pt:high,n:up,c:hex(paint[1])};
    let last;
    m.sway=-995;
    for(let i=0;i<contour.length;i++){
      const [t,reach,span]=contour[i],axis=base.map((v,j)=>mix(v,high[j],min(1,t*1.37)));
      const row=[];
      for(let s=0;s<=n;s++){
        const w=s/n*2-1,groove=rnd(s,k);
        const slit=.036*sin(t*7.54+s*1.53)+.037*cos(s*2.581+k);
        const aim=w+.072*(groove-.5)+.033*sin(k+i*.58);
        const flap=1.-abs(aim)**2.351;
        const inset=s===0||s===n?-.37*r:0;
        const u=face*((.882+.082*groove+slit)*reach*flap-.168*(1.-t))+inset;
        const v=width*(span*aim+bend*(t-.62)*.738+.052*slit);
        const z=p[2]+(t-1)*h+.047*r*sin(s*2.78+k)+r*(bias*w+.247*bend*w+.088*slit*t);
        const tip=along(axis,a,u,v,z-axis[2]);
        const depth=t*.564+.171*groove+.08*w,col=i===0?hex(paint[0]):i===3?hex(paint[1]):
          tint(paint[1],paint[i===5?3:2],clamp(depth+slit));
        const x=cos(a)-1.28*w*sin(a),y=sin(a)+1.28*w*cos(a);
        const q=i===0?-.86:i===3?-.668:i===4?-.41:i===6?.76:.098;
        const b={pt:tip,n:normal(x,y,q+.197*groove),c:col};row.push(b);
        if(!s)continue;
        if(!last)link(foot,row[s],row[s-1],.806);
        else{
          const illum=i===4?.766:i===3?.846:1;
          link(last[s-1],last[s],b,illum);link(last[s-1],b,row[s-1],illum);
        }
      }
      if(last){
        for(const s of [0,n]){
          const back=i<4?foot:heel;
          link(back,last[s],row[s],.778);
          if(i===4)link(foot,last[s],heel,.786);
        }
      }
      last=row;
    }
    const c=along(high,a,.144*face,.157*bend*width,p[2]-high[2]+.049*r);
    const cap={pt:c,n:up,c:hex(paint[2])},front=last[floor(n/2)].pt;
    for(let j=0;j<n;j++)link(last[j],last[j+1],cap);
    link(heel,last[n],cap,.93);link(heel,cap,last[0],.93);
    m.sway=old;
    if(green||sig>.47){
      const herbs=wet?['#293f3e','#587760','#8ea26f','#c3bc82']:['#3e493c','#667240','#a0a45e','#caba7a'];
      const k0=1+floor(rnd(k,16)*(n-2));
      for(let j=0;j<5;j++){
        const q=last[1+(k0+j*2)%(n-1)].pt,u=a+(j-2)*.712;
        const l=min(r,2.68)*(.127+.227*rnd(k,j));
        B.leaf(m,q,u,l,(.284+.411*rnd(k,j+615))*l,l*1.294,l*.282,herbs[0],herbs[2],k+j,wet?0:1,2,3);
      }
      if(rnd(k,926)>.361&&h>5.9){
        const q=last[k0].pt,g=min(h*.611,(wet?.912:.718)*r+.522);
        hang(m,q,g,r*.357,a,k,herbs,7,wet);
      }
    }
    return {front,top:c};
  }
  // 在实际岩壁三角面上找一段横向节理。只跟随这条背棱附近连续的岩面。
  // 遇到崖转角或风口，先缩短半幅，再把岩舌的薄边逐渐埋回壁内。
  function wallSection(L,base,ca,sa,half,h){
    const {points:q,refs,offsets,nx,ny,ox,oy,row,tile}=L.wallRibs;
    const [x,y,z]=base,size=half*1.41+2.25,panels=[];
    const x0=max(0,floor((x-ox-size)/tile)),x1=min(nx-1,floor((x-ox+size)/tile));
    const y0=max(0,floor((y-oy-size)/tile)),y1=min(ny-1,floor((y-oy+size)/tile));
    const seen=new Set();
    function add(i,j,k){
      const a=q[i+2],b=q[j+2],c=q[k+2];
      if(min(a,b,c)>z+h*1.263||max(a,b,c)<z-.253*h)return;
      const u=(q[i]-x)*ca+(q[i+1]-y)*sa,v=(q[i+1]-y)*ca-(q[i]-x)*sa;
      const w=(q[j+1]-y)*ca-(q[j]-x)*sa,p=(q[k+1]-y)*ca-(q[k]-x)*sa;
      if(min(v,w,p)>half*1.357||max(v,w,p)<-half*1.357)return;
      const det=(w-v)*(c-a)-(p-v)*(b-a);
      if(abs(det)<1e-7)return;
      const du=(q[j]-q[i])*ca+(q[j+1]-q[i+1])*sa,dv=(q[k]-q[i])*ca+(q[k+1]-q[i+1])*sa;
      panels.push({a,u,v,du,dv,i,j,k,lo:min(v,w,p),hi:max(v,w,p),x:(c-a)/det,y:(v-p)/det,z:(a-b)/det,t:(w-v)/det});
    }
    for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++){
      const g=j*nx+i;
      for(let t=offsets[g];t<offsets[g+1];t++){
        const b=refs[t]*row;
        if(seen.has(b))continue;
        seen.add(b);
        for(let e=b;e<b+row-6;e+=6){
          add(e,e+3,e+9);add(e,e+9,e+6);
        }
      }
    }
    // 仅在壁面和断肩相交的地带取原岩色。使用命中的同一三角面，
    // 不额外投线，也不以另一侧同高度的岩壁替代。临时色卡随本块岩肩释放。
    const shades=new Map();
    const swatch=i=>{
      let c=shades.get(i);
      if(!c){c=A.cliffTint(L.wallRibs,i);if(c)shades.set(i,c);}
      return c;
    };
    return (v,z,u=0,wall)=>{
      let near=Infinity,out,side,beta,gamma;
      for(const p of panels){
        if(v<p.lo||v>p.hi)continue;
        const s=v-p.v,h=z-p.a;
        const b=p.x*s+p.y*h,c=p.z*s+p.t*h;
        if(b<-.0001||c<-.0001||b+c>1.0001)continue;
        const x=p.u+b*p.du+c*p.dv,d=abs(x-u);
        if(d<near&&d<.755*half+.978){near=d;out=x;side=p;beta=b;gamma=c;}
      }
      if(side&&wall){
        const a=swatch(side.i),b=swatch(side.j),c=swatch(side.k);
        if(a&&b&&c){
          const channel=(x,y,z)=>x+(y-x)*beta+(z-x)*gamma;
          wall.c=a.c.map((x,i)=>channel(x,b.c[i],c.c[i]));
          wall.n=a.n.map((x,i)=>channel(x,b.n[i],c.n[i]));
        }
      }
      return out;
    };
  }
  // 遇湿后先剥落的是夹在厚岩层里的软带。岩舌两端逐渐没入同一侧母岩，
  // 节理在不同厚度间延续，才不会从低处仰望时读成一只只尖底的圆石碗。
  function shelf(m,p,a,r,h,k,clay,green,level,support,L){
    const [base,high]=support,ca=cos(a),sa=sin(a),wet=level===0||level===5;
    const basin=level===6,n=(basin?10:8)+floor(2*rnd(k,5)),skew=rnd(k,187)-.5,breakAt=2+floor(rnd(k,12)*(n-3));
    const half=r*(1.104+.609*rnd(k,14)),nose=r*(.519+.379*rnd(k,16));
    const sample=wallSection(L,base,ca,sa,half,h),rim=base[2]+.564*h;
    const breadth=side=>{
      let reach=0,depth=0;
      for(let i=1;i<=12;i++){
        const edge=half*i/12,q=sample(edge*side,rim,depth);
        if(q==null||abs(q-depth)>.746*nose+.16)break;
        reach=edge;depth=q;
      }
      const upper=level===4||level===0||level===5;
      if(!upper)return max(.431*half,reach);
      // 薄层从崖肩转向石缝。中段仍有石壁，岩帽所在的高度却可能已经转过了弯。
      // 因此上沿单独找连续的支承，不能用更低处的岩宽横搭过空处。
      let width=0,last=0;
      for(let i=1;i<=12;i++){
        const y=half*i/12*side;
        const z=p[2]+h*(.461*abs(y)/half-.497)*.239;
        const edge=sample(y,z,last);
        if(edge==null||abs(edge-last)>.392*nose+.16||abs(edge)>.519*r)break;
        width=abs(y);last=edge;
      }
      return max(.269*half,min(reach,width));
    };
    const left=breadth(-1),right=breadth(1);
    const weak=.357+.351*rnd(k,9),toe=.093+.242*rnd(k,8);
    const tilt=(.498*rnd(k,24)-.247)*h,flare=.621+.428*rnd(k,814);
    const slip=.093*sin(k*.647),vein=.372*rnd(k+5,17);
    const old=m.sway,rows=[],cold=level===2||level===7;
    // 梯野与热泉的岩架原先是一枚平整圆片，俯仰都很难看出它从墙里长出来。
    // 强断层半侧受压，另一侧沿裂隙后退。各段仍从实测壁面起算，岩根不向过路处下伸。
    const shoulder=level===4||level===0||level===6;
    const fault=breakAt<n*.51?-1:1;
    const crest=wet?.612:.443,cut=wet?.273:cold?.187:shoulder?.329:.137;
    const layers=[
      // 岩层相对高程、前探、漫反色亮度
      [.032,0,.676],[weak*.598,toe,.949],[weak-.071,flare*.564,1.04],
      [weak,flare*.429,.837],[weak+.056,flare,.798],
      [weak+.131,.934,1.046],[.953,.821,1.098],[1,.623,1.074]
    ];
    m.sway=-995;
    for(const [i,[t,face,lit]] of layers.entries()){
      const center=base.map((v,b)=>mix(v,high[b],min(1,t*1.26))),row=[];
      const offset=(center[0]-base[0])*ca+(center[1]-base[1])*sa;
      for(let j=0;j<=n;j++){
        const joint=rnd(j,k+7),s=2*(j+.422*(joint-.5))/n-1,crown=max(0,1-abs(s)**1.839);
        const fold=sin(5.1*s+k*.443)*.091+.209*(joint-.5);
        const shift=(t-.501)*skew*.322,side=s+shift+.049*cos(i*.764+j+k*.384);
        // 同一条裂缝横穿上下两层，端面被削掉一角，避免水平等距齿纹和环带。
        const chip=j===breakAt?cut:j===breakAt+1?cut*.416:0;
        const crack=.117*(rnd(i+11,k+j)-.5)-chip;
        // 窑区的软夹层沿热缝崩落。宽岩肩留在裂缝上方，薄边没进母岩，不悬一整片整齐平台。
        const seam=basin?clamp(1.-abs(s-.208*skew+.203*sin(k*.455)-.179+.107*cos(.38+i*.47))*3.73):0;
        const split=basin?clamp(1.-abs(fault*.648+s-.079*cos(k*.541))*6.27):0;
        const terrace=basin?.652+.348*clamp(.441+.682*sin(1.36*k+s*4.18+t*1.261)+.283*joint):1.;
        const broad=basin?(.509+.137*joint+.283*sin(k+.769*s)*sin(k+1.296*s)-.139*seam-.411*split)*terrace:1.;
        const extend=face*(.971+fold+crack+skew*s*.417)*broad;
        const y=(side<0?left:right)*(side*(.883+.096*t)+fold*.039);
        const step=slip*(j<breakAt?-.5:.5),wear=.043*cos(k+j*1.722)*crown+.029*fold;
        const drop=shoulder?(.735+.265*t)*(.123*(joint-.4)+.107*fault*s+.027*cos(3*s+k)-.286*chip):0;
        const breakage=basin?(.064*sin(k+3.012*s)-.159*seam*(1.-.713*t)+.143*split*(1.-.671*t)+.072*joint-.032)*crown:0;
        const z=p[2]+h*(mix(.571,t,.223+.777*Math.sqrt(crown))-1+fold*.212+wear+step+drop+breakage)+tilt*s;
        const wall=level===4||level===0||level===5?{}:null;
        const faceAt=sample(y,z,offset,wall),end=j===0||j===n;
        if(wall?.c)wall.depth=faceAt;
        const x0=faceAt==null?offset-.273*r:mix(offset,faceAt,end?1:.949);
        const foot=i<=1?-.068*(2-i):0;
        const spine=shoulder?clamp(1.-abs(.71*fault+1.34*s+fold)*1.166):0;
        const root=i<4&&shoulder?(basin?.611*spine+.539*seam:spine)*(i===0?.187:i===1?.476:.306):0;
        const swept=shoulder?.123*(1.-joint)+.218*chip+.25*spine*t:0;
        let x=x0+nose*((extend+foot+root-swept)*crown-(shoulder?.044:.092)*(1-t))-(end?(level===4||level===0||level===5?.194:.283)*r:0);
        // 垂直壁棱贴墙不代表侧面也在墙里。沿斜拉到两锚的边检验实际壁面，
        // 只退让穿出的侧缝，锚点、外侧挑檐、承重面和脚下的坡面保持原样。
        if(end||i===0){
          let inset=0;
          for(let q=i>3?1:0;q<=(i<3?0:1);q++){
            const anchor=q?high:base,dx=anchor[0]-base[0],dy=anchor[1]-base[1];
            const u=dx*ca+dy*sa,v=dy*ca-dx*sa;
            for(const t of [.07,.14,.29,.47,.66,.81,.94]){
              const edge=mix(u,x,t),face=sample(mix(v,y,t),mix(anchor[2],z,t),edge);
              if(face!=null&&face<edge)inset=max(inset,(edge-face)/t+.087);
            }
          }
          x-=min(inset,.924*r);
        }
        const pt=along(base,a,x,y,z-base[2]);
        let tone0=tint(clay[1],clay[2],clamp(.085+.173*t+.129*joint+.247*fold));
        if(i===0||i===3)tone0=tint(tone0,clay[0],.246);
        // 灰白析出沿一侧裂隙往下淌，石灰岩近滴水处比迎光的整面更凉。
        if(wet&&i>0&&i<6){
          const seepage=clamp(1-abs(s-skew+.162*cos(k*.81+i*.914))*2.546);
          const line=i===4&&s*.36<vein?clamp(.068+.517*joint):0;
          tone0=tint(tint(tone0,green[0],seepage*.316),clay[3],line);
        }
        if(i>=6&&green)tone0=tint(tone0,green[i===6?0:1],clamp(crest+fold+chip));
        if(shoulder){
          // 新崩口吃光，断口旁的暗棱向下汇成同一条湿缝。
          const patina=clamp((.5-fold)*.24+joint*.34+chip*.55-spine*.24);
          tone0=tint(tone0,clay[0],patina*(i>4?.215:.716));
          if(i>=5)tone0=tint(tone0,clay[3],clamp(.641*fold+.148*joint+.054*spine));
        }
        if(basin){
          // 潮晕沿断面往下渗。石肩两端颜色要接回同层受热的岩壁。
          const weather=ease(-.07,.561,(x-x0)/max(nose,.063))*ease(.037,.519,crown);
          const ash=tint('#423339','#6b5959',.246+.138*joint+.216*fold+.183*t);
          const salt=tint('#837363','#c6a985',.446*seam+.376*joint);
          tone0=tint(ash,tone0,.057+.412*weather);
          tone0=tint(tone0,salt,clamp(.534*seam*seam+.178*(i===5&&joint<.719?1:0)-.196*split)*weather);
        }
        const col=tone(tone0,lit*(1.-chip*.541+.077*sin(k+2.381*j)+spine*(i<2?-.126:.054)));
        row.push({pt,col,wall:wall?.c?wall:null});
      }
      if(level===4||level===0||level===5){
        // 越过折角时，即使上下两条支承线都在墙上，中间某个断面也可能换到另一片远壁。
        // 向左右各削一次突长的尖角，绝不把凹处向玩家面前填高。
        const trim=(p,q)=>{
          const d=ca*(q[0]-p[0])+sa*(q[1]-p[1])-.716*r;
          if(d>0){q[0]-=d*ca;q[1]-=d*sa;}
        };
        for(let j=1;j<=n;j++)trim(row[j-1].pt,row[j].pt);
        for(let j=n-1;j>=0;j--)trim(row[j+1].pt,row[j].pt);
        // 风化过的折角不只向坡内收，还随两侧岩层渐薄。岩帽切面在软层断开处折回，
        // 侧端的锚、根颈及原有的背面封口均不离开母体。
        if(i>=4){
          const before=row.map(node=>node.pt);
          for(let j=1;j<n;j++){
            const q=before[j],a=before[j-1],b=before[j+1];
            const x=(a[0]+b[0])*.5,y=(a[1]+b[1])*.5;
            const bend=ca*(q[0]-x)+sa*(q[1]-y);
            const dz=q[2]-(a[2]+b[2])*.5;
            const hard=ease(.034,.479,abs(bend)/r+.264*abs(dz)/r);
            if(!hard)continue;
            const inset=max(0,bend)*hard*.574;
            const roll=(.391+.092*(i-4))*hard;
            const h0=max(rows[i-1][j].pt[2]+.051,q[2]-roll*dz-.146*r*hard*(i-4)/3);
            row[j].pt=[q[0]-ca*inset,q[1]-sa*inset,h0];
          }
        }
      }
      rows.push(row);
    }
    const foot={pt:base,n:normal(.36*ca,.36*sa,-1),col:hex(clay[0])};
    const heel={pt:high,n:normal(ca,sa,.083),col:hex(clay[1])};
    const link=(b,c,d)=>m.triN(b.pt,c.pt,d.pt,b.n,c.n,d.n,b.col,c.col,d.col,M.rock);
    for(let i=0;i<rows.length;i++){
      const row=rows[i],prior=rows[i-1];
      for(let j=0;j<=n;j++){
        const q=row[j],l=row[max(0,j-1)].pt,r0=row[min(n,j+1)].pt;
        const u=rows[max(0,i-1)][j].pt,v=rows[min(rows.length-1,i+1)][j].pt;
        const dx=r0[0]-l[0],dy=r0[1]-l[1],dz=(r0[2]-l[2])/K;
        const x=v[0]-u[0],y=v[1]-u[1],z=(v[2]-u[2])/K;
        q.n=normal(dy*z-dz*y,dz*x-dx*z,dx*y-dy*x);
        if((level===4||level===0||level===5)&&i>=6){
          const bend=i===7?.63:.21;
          q.n=normal(q.n[0]+.128*ca,q.n[1]+.128*sa,mix(q.n[2],.774,bend));
          q.col=tone(q.col,i===7?.836:.917);
        }
        if(q.wall){
          // 风化断面越靠根部，越和壁面同色、同走向。保留岩唇高光和愈合处的湿痕。
          const w=q.wall,px=(q.pt[0]-base[0])*ca+(q.pt[1]-base[1])*sa;
          const d=(q.pt[2]-base[2])/h;
          const dark=ease(-.447,.133,d)*ease(.79,.39,d);
          const blend=ease(.565,.017,(px-w.depth)/nose);
          if(blend>.001){
            const c=tone(w.c,1.-(level===5?.113:.231)*dark);
            q.col=tint(q.col,c,blend*.873);
            const f=.759*blend;
            q.n=normal(mix(q.n[0],w.n[0],f),mix(q.n[1],w.n[1],f),mix(q.n[2],w.n[2],f));
          }
        }
        if(!j)continue;
        if(!prior)link(foot,q,row[j-1]);
        else{
          link(prior[j-1],prior[j],q);
          link(prior[j-1],q,row[j-1]);
        }
      }
      if(prior)for(const j of [0,n]){
        if(i===4)link(foot,prior[j],heel);
        link(i<4?foot:heel,prior[j],row[j]);
      }
    }
    const lip=rows.at(-1),at=floor(n*.5+.411*skew),front=rows[5][at].pt;
    const crownZ=(level===4||level===0||level===5)?-.118*h:.012*h;
    const top=along(high,a,.131*nose,skew*.233*half,p[2]-high[2]+crownZ);
    const cap={pt:top,n:normal(.02*ca,.02*sa,1),col:hex(green?green[1]:clay[2])};
    if(level===4||level===0||level===5)cap.col=tone(cap.col,.817);
    for(let j=0;j<n;j++)link(lip[j],lip[j+1],cap);
    link(heel,lip[n],cap);link(heel,cap,lip[0]);
    m.sway=old;
    if(green){
      if(rnd(k+7,19)>.21){
        for(let j=-2;j<=2;j++){
          const root=lip[at+j].pt,u=a+j*.832+.317*sin(k+j);
          const l=min(r,2.617)*(.154+.264*rnd(k,j+57));
          B.leaf(m,root,u,l,(.244+.405*rnd(k,j+615))*l,l*1.389,l*.242,
            green[0],green[j%2===0?1:2],k+j,wet?0:1,2,3);
        }
      }
      if(wet&&rnd(k,501)>.285){
        // 贴唇的短叶靠在实际折角上，背阴的一面显青。只在露水沿断缝汇集的湿层生长。
        for(let j=0;j<5;j++){
          const q=rows[4][breakAt+(j%3)-1].pt,u=a+(j-2)*.537;
          const l=min(2.71,r)*(.072+.109*rnd(k,j+374));
          B.leaf(m,q,u,l,-(1.344+.784*rnd(k,j+17))*l,l*.897,l*.198,
            green[0],green[j%3===0?2:1],k+j+724,0,2,2);
        }
      }
      if(r>2.21&&rnd(k+51,37)>.29){
        for(let j=0;j<3;j++){
          const root=rows[5][at+j-1].pt;
          hang(m,root,min(h*.747,(.573+2.41*rnd(j,k+16))*r)*(level===4?.647:1),
            r*(.174+.343*rnd(j+4,k)),a,j+k,green,8,level===0);
        }
      }
    }
    return {front,top,join:shoulder?{base,high,a,half,h,skew,fault}:null};
  }
  // 溶蚀岩帘从一整条压在崖内的节理伸出。中央保留上下两个实面锚点，
  // 其余位置横向追踪同一片墙，转角和侧洞边自动缩进，不能悬成孤立的托盘。
  function calcareous(m,a,r,h,k,canopy,support,L){
    const [toe,top]=support,half=1.167*r,wet=toe[0]<-15||toe[1]>160;
    const rc=18,nv=15,mesh=[],sw=m.sway;
    const lo=wet?'#273336':'#413933',dry=wet?'#787768':'#907764',ash=wet?'#938d79':'#9e8b74';
    const core=wet?'#466250':'#776649';
    const deep=.491+.627*rnd(53,k);
    for(let j=0;j<=nv;j++){
      const f=j/nv,axis=toe.map((x,i)=>mix(x,top[i],f));
      const row=[],taper=sin(PI*f)**.619;
      for(let i=0;i<=rc;i++){
          const theta=i===rc?-PI:TAU*(i/rc-.5),t=sin(theta),grain=4.326*theta-.429*f+k;
          const side=t*half*(.933+.126*cos(k+2.76*f+theta))*taper;
          const lift=t*taper*(.281*sin(k)+.247*sin(grain*.731));
          const d=sin(grain*2.1)+.413*cos(grain*5.32)+.368*sin(grain*1.248+.34*f);
          const seam=.638+.281*sin(grain+5.59*f)+.257*sin(18.93*f+.361*d)-.192*cos(f*27.017+grain*.241);
          const shape=sin(PI*f),lip=.517+.41*seam+.16*d;
          // 以贯入崖体的闭合横断面取代背面多处相交的悬片，正面侵蚀，背面收进壁内。
          const reach=taper*((.48+r*.576*deep*lip)*cos(theta)-.223);
          const q=!j||j===nv?axis:along(axis,a,reach,side,lift);
          const layer=clamp(.377+.212*d+.231*seam);
          const mineral=tint(tint(lo,dry,layer),ash,ease(.61,1.,seam)*.323);
          const c=tint(mineral,core,ease(.531,.948,f)*clamp(.46+.462*d));
          row[i]={q,c:tone(c,.798+.21*shape+.137*f)};
      }
      mesh.push(row);
    }
    m.sway=-992;
    for(let j=0;j<=nv;j++)for(let i=0;i<=rc;i++){
      const s=mesh[j][(i+rc-1)%rc].q,t=mesh[j][(i+1)%rc].q;
      const b=mesh[max(0,j-1)][i].q,u=mesh[min(nv,j+1)][i].q;
      const x=t[0]-s[0],y=t[1]-s[1],z=(t[2]-s[2])/K;
      const h=u[0]-b[0],w=u[1]-b[1],v=(u[2]-b[2])/K;
      const n=!j?[0,0,-1]:j===nv?[0,0,1]:normal(y*v-z*w,z*h-x*v,x*w-y*h);
      const {q,c}=mesh[j][i];mesh[j][i].n=n;
      if(!j||!i)continue;
      const A=mesh[j-1][i-1],B=mesh[j-1][i],C=mesh[j][i-1];
      if(j>1)m.triN(A.q,B.q,q,A.n,B.n,n,A.c,B.c,c,M.rock);
      if(j<nv)m.triN(A.q,q,C.q,A.n,n,C.n,A.c,c,C.c,M.rock);
    }
    if(canopy)for(let i=3;i<rc-3;i+=2){
      const f=rnd(i,k);
      if(f<.433)continue;
      const root=mesh[7+floor(f*4)][i].q;
      hang(m,root,(.151+.223*rnd(k,i))*h,.46+.778*f,a+i*.19,k+i,canopy,5+floor(f*4),true);
    }
    m.sway=sw;
    return {front:mesh[8][rc/2].q,top};
  }
  function ridge(m,p,a,r,h,k,clay,green,level,cold,support,L){
    if(level===3&&support)return calcareous(m,a,r,h,k,green,support,L);
    if(support&&h<r*5.627){
      if(level===1)return spur(m,p,a,r,h,k,green,level,support);
      return shelf(m,p,a,r,h,k,clay,green,level,support,L);
    }
    const f=rnd(83,k),d=r*(.58+.497*rnd(k,16));
    const n=8+floor(3*rnd(k,5));
    const nose=r*(.105+.345*f),v=1.257*(rnd(15,k)-.5);
    const bands=[[0,.337,-.21],[.175,.649,-.164],[.233,.81,-.14],[.32,.836,-.141],
      [.341,.783,-.145],[.599,.981,-.06],[.642,.921,-.034],[.767,1,.05],[.892,.929,.093],[1,.737,.084]];
    // 逐层剥离的舌形断崖。棱线错开，透出下面更深的沉积层。
    const ring=(j,i)=>{
      const [t,wide,shift]=bands[i];
      const b=TAU*(j+rnd(j,k+2)*.276)/n+.047*sin(k+8.37*t),x=cos(b),y=sin(b);
      const w=wide*(.657+.346*rnd(j,k)+.088*sin(4*x-7*y+i*.634));
      const height=(t-1)*h+.199*r*(x+v*y)+.37*r*(rnd(j,k+6)-.5);
      const pt=along(p,a,nose*t+shift*r+w*d*x,r*(w*y+v*t*.27),height);
      const value=.766+.136*y+.029*x+.056*sin(i*2.92+j*.519)+.153*t;
      const color=tone(i===0||i===4?clay[0]:i===8?tint(clay[1],clay[2],.678):tint(clay[1],clay[2],.11+.447*f),value);
      const lo=i===4?-.43:i===1?-.143:i===8?.314:i===9?.774:.056;
      return {pt,color,n:normal(cos(a+b),sin(a+b),lo+.215*cos(i+b))};
    };
    const old=m.sway;m.sway=-995;
    let prior;
    for(let i=0;i<bands.length;i++){
      const dots=[];
      for(let j=0;j<n;j++)dots.push(ring(j,i));
      if(prior)for(let j=0;j<n;j++){
        const next=(j+1)%n,l=prior[j],b=prior[next],u=dots[next],v=dots[j];
        const light=i===4||i===7?.688:1;
        m.triN(l.pt,b.pt,u.pt,l.n,b.n,u.n,tone(l.color,light),tone(b.color,light),tone(u.color,light),M.rock);
        m.triN(l.pt,u.pt,v.pt,l.n,u.n,v.n,tone(l.color,light),tone(u.color,light),tone(v.color,light),M.rock);
      }
      if(support&&i===0){
        const base=support[0],roof=support[1],down=normal(.158*cos(a),.158*sin(a),-1);
        const ink=tone(clay[0],.86);
        for(let j=0;j<n;j++){
          const v=dots[j],u=dots[(j+1)%n];
          m.triN(base,u.pt,v.pt,down,u.n,v.n,ink,u.color,v.color,M.rock);
        }
        // 背面的沉积根沿着向外翻卷的岩弧插入墙根，避免悬在岩壁外。
        const back=dots.map((x,j)=>({x,j})).filter(({j})=>cos(j*TAU/n)<-.206);
        for(let j=1;j<back.length;j++){
          const l=back[j-1],r=back[j],v=ring(l.j,5),u=ring(r.j,5);
          m.triN(roof,u.pt,v.pt,down,u.n,v.n,ink,u.color,v.color,M.rock);
          if(j!==1&&j!==back.length-1)continue;
          const x=j===1?l.x:r.x,y=j===1?v:u;
          m.triN(x.pt,y.pt,roof,x.n,y.n,down,x.color,y.color,ink,M.rock);
          m.triN(x.pt,roof,base,x.n,down,down,x.color,ink,ink,M.rock);
        }
      }
      prior=dots;
    }
    const top=along(p,a,nose,r*v*.237,.18*r),up=[0,0,1];
    let ledge=prior[0];
    for(let j=0;j<n;j++){
      const x=prior[j],y=prior[(j+1)%n];
      if((x.pt[0]-ledge.pt[0])*cos(a)+(x.pt[1]-ledge.pt[1])*sin(a)>0)ledge=x;
      const color=green?green[1]:clay[2],tip=green?green[2]:clay[3];
      m.triN(x.pt,y.pt,top,x.n,y.n,up,x.color,tint(y.color,color,.468),tip,M.rock);
      if(green){
        const root=add(top,0,0,.066*r),q=add(x.pt,0,0,.077*r),s=add(y.pt,0,0,.064*r);
        const m1=add(x.pt,(x.pt[0]-top[0])*.048,(x.pt[1]-top[1])*.048,-r*(.056+.164*rnd(j,k)));
        const m2=add(y.pt,(y.pt[0]-top[0])*.048,(y.pt[1]-top[1])*.048,-r*(.056+.164*rnd((j+1)%n,k)));
        m.triN(q,s,root,x.n,y.n,up,color,tip,green[1],M.leaf);
        m.triN(q,m1,m2,x.n,x.n,y.n,color,green[0],green[0],M.leaf);
        m.triN(q,m2,s,x.n,y.n,y.n,color,green[0],tip,M.leaf);
      }
    }
    m.sway=old;
    const front=ledge.pt;
    if(green){
      if(rnd(k+7,19)>.21)B.thicket(m,top,r*.599,k,green[0],green[3],5,.483);
      if(r>2.21&&rnd(k+51,37)>.29){
        for(let j=0;j<3;j++){
          const i=prior.indexOf(ledge),l=j===1?ledge:prior[(i+n+j-1)%n];
          hang(m,l.pt,min(h*.81,(.573+2.41*rnd(j,k+16))*r)*(level===4?.647:1),r*(.164+.339*rnd(j+4,k)),a,j+k,green,8,cold);
        }
      }
    }
    return {front,top};
  }
  // 峡风与岩阶的低处可以抬头看见岩舌底面。寻找与真实岩壁接触的两个根，
  // 只在当前格附近的岩唇中取样，不把整片悬台连到最近的另一条支谷。
  function socket(L,p,a,r,h){
    const index=L.wallRibs;if(!index)return null;
    const {points:u,row,offsets,refs,nx,ny,ox,oy,tile}=index;
    const i=floor((p[0]-ox)/tile),j=floor((p[1]-oy)/tile);
    const x=p[0]-.276*r*cos(a),y=p[1]-.276*r*sin(a);
    const wanted=p[2]-.813*h;
    let low,high,best=Infinity;
    for(let b=max(0,j-1);b<=min(ny-1,j+1);b++)for(let f=max(0,i-1);f<=min(nx-1,i+1);f++){
      const cell=b*nx+f;
      for(let j=offsets[cell];j<offsets[cell+1];j++){
        const start=refs[j]*row;
        const at=z=>{
          let q=start;
          while(q<start+row-12&&u[q+8]<z)q+=6;
          const t=max(0,min(1,(z-u[q+2])/(u[q+8]-u[q+2])));
          const v0=i=>u[q+i]+t*(u[q+i+6]-u[q+i]);
          return [v0(0),v0(1),v0(2)];
        };
        const root=at(wanted),d=(root[0]-x)**2+(root[1]-y)**2+((root[2]-wanted)*.409)**2;
        if(d>=best)continue;
        low=at(p[2]-h*.947);high=at(p[2]-.287*h);best=d;
      }
    }
    return low&&[low,high];
  }
  // 移动镜头只能看到岩棚轮廓。上方岩唇不进入脚下的碰撞层，在同一空间格中
  // 单独留出镜头的高度范围。换季重造先清除上次的附加轮廓，保留岩壁、路灯与浅滩。
  function beginFrame(L){
    const r=L.wallRibs;
    if(!r||!P.DEPTH_WIND?.hardLimit)return;
    if(!Array.isArray(r.caps))r.caps=Array.from(r.caps);
    if(r.cavern!=null)r.caps.length=r.cavern;
    r.cavern=r.caps.length;
    delete r.plants;
  }
  // 岩唇的中心常在坡脚，尖端却跨到另一段陡坡。从投影下的真实落脚高度
  // 反算整块石头要往上让多少，保留玩家托高物件、跑动和贴岩转身的净高。
  function ledgeRoom(m,L,start){
    const p=m.p;
    let lift=0;
    function test(x,y,h){
      if(L.edge(x,y)<-.77)return;
      const g=L.ground(x,y),water=L.water(x,y);
      if(g!=null)lift=max(lift,max(g,water==null?g:water-4.36)+12.521-h);
    }
    for(let i=start*3;i<p.length;i+=9){
      const x=p[i],y=p[i+1],z=p[i+2];
      for(let j=i;j<i+9;j+=3){
        const u=p[j],v=p[j+1],h=p[j+2];
        test(u,v,h);
        test(u+.58,v,h);test(u-.58,v,h);test(u,v+.58,h);test(u,v-.58,h);
        const next=j<i+6?j+3:i,dx=p[next]-u,dy=p[next+1]-v,dh=p[next+2]-h;
        const edge=dx*dx+dy*dy;
        if(edge<2.26){test(u+dx*.5,v+dy*.5,h+dh*.5);continue;}
        // 背棱两端都埋在岩内，中间的三角形长边仍可能掠过另一侧的陡坡。
        // 在长边上补采肩宽，留出起跳后完整的头顶净空。
        const n=Math.ceil(Math.sqrt(edge)/.503);
        for(let k=1;k<n;k++){
          const f=k/n,a=u+dx*f,b=v+dy*f,q=h+dh*f;
          test(a,b,q);test(a+.714,b,q);test(a-.714,b,q);test(a,b+.714,q);test(a,b-.714,q);
        }
      }
      test((x+p[i+3]+p[i+6])/3,(y+p[i+4]+p[i+7])/3,(z+p[i+5]+p[i+8])/3);
    }
    return lift;
  }
  // 光柱照到谷底的高岸后，侧芽沿斜光接替折断的老枝。主树伸向天光，
  // 两株萌蘖沿积土偏到背面，露根随坡下潜。把脚下和镜头的阻挡都留在实物上。
  function cragHazel(m,L,data){
    const [cx,cy]=L.eyes[0],old=m.sway,stats=data.hazel={trees:[],roots:[],faces:0};
    const from=m.m.length,wood='#5f4938',dark='#43392b',edge='#91714a';
    const at=(p,z=0)=>[p[0],p[1],(L.ground(...p)??p[2])+z];
    const dye=[['#193e32','#476e38','#afbf55'],['#214231','#658247','#ded66d'],['#1d413b','#597c4b','#abc566']];
    function shoot(x,y,wide,h,k,aim,branches){
      const z=L.ground(x,y),g=[x,y,z];
      if(z==null||L.clear(x,y)<wide+2.472||L.water(x,y)!=null||
        L.solids.some(p=>hypot(p.u-x,p.v-y)<p.r+wide+.083))return;
      const from=m.m.length,head=V(g,aim,wide*.478,3.178);
      const bend=V(head,aim-.627,wide*.711,.187*h),fork=V(g,aim+.236,wide*1.638,.604*h);
      const high=V(fork,aim-.136,wide*1.519,.186*h),tip=V(high,aim+.594,wide*.701,.132*h);
      const trunk=[add(g,0,0,-.357),head,bend,fork,high,tip];
      rope(m,trunk,wide,.049,wood,M.bark,12);
      for(let j=0;j<8;j++){
        const a=j*TAU/8+.213*k,rough=trunk.slice(0,5).map((p,i)=>V(p,a+.083*sin(i+j),wide*(.869-i*.187)));
        rope(m,rough,.036,.012,j%3===0?edge:dark,M.bark,4);
      }
      for(let j=0;j<10;j++){
        const a=2.392*j+.362*k,len=wide*(2.597+1.646*rnd(k,57+j));
        const root=[V(g,a,wide*.41,wide*(1.72+.594*rnd(84+j,k)))];
        for(let i=1;i<=9;i++){
          const f=i/9,p=V(g,a+.24*sin(j+f*4.61),wide*.284+len*f);
          const q=at(p,i===9?-.117:.147+.134*cos(f*7.411+j));
          if(L.clear(...q)<1.683||L.ground(...q)==null)break;
          root.push(q);
        }
        if(root.length<3)continue;
        root.at(-1)[2]=L.ground(...root.at(-1))-.058;
        rope(m,root,wide*.313,.013,j%3?wood:dark,M.bark,6);
        stats.roots.push(root.at(-1));
        if(j%3===0){
          const p=root[2],v=at(V(p,a+.877,.43),-.064);
          rope(m,[p,at(V(p,a+.493,.192),.169),v],.08,.021,dark,M.bark,4);
          B.fern(m,p,.383+wide*.426,a,k+j*317,true,false,5);
        }
      }
      const shoots=[];
      for(let j=0;j<branches;j++){
        const seed=k+j*177,t=j/branches,b=aim+2.367*j+.336*rnd(seed,j);
        const origin=j<3?fork:j<branches*.81?high:tip;
        const l=wide*(1.273+(1.-t)*1.637+.961*rnd(seed,164));
        const a=V(origin,b+.211,l*.392,h*.161),c=V(a,b-.361,l*.327,h*(.062+.142*rnd(71,seed)));
        const d=V(c,b,l*.34,h*(.027+.074*rnd(seed,31)));
        const reach=min(L.roof(...d)??z+h,d[2]+3.747);
        if(reach<d[2]+1.147||L.ground(...d)==null||L.ground(...d)+14>d[2])continue;
        rope(m,[origin,a,c,d],.21*wide,.036,wood,M.bark,7);
        const pal=dye[(j+2*k)%3];
        for(let n=0;n<4;n++){
          const v=b+(n-1.36)*1.647,f=.793+.244*rnd(k+j,n);
          const start=n<2?c:d;
          const twig=V(start,v,f*wide,(.841+rnd(k+371,n))*.718);
          if(twig[2]+1.661>(L.roof(...twig)??z))continue;
          rope(m,[start,V(start,v+.396,f*wide*.643,.39),twig],.058,.011,wood,M.bark,4);
          const r=f*wide*(.946+.876*rnd(k+n,169+j));
          B.crown(m,twig,r,v,seed+73*n,...pal.map(c=>hex(c)),7,.116,true);
          if(n===1&&j%3===0)hang(m,twig,1.951+1.638*rnd(k,j),.627+wide*.427,b,k+j,pal.concat('#d2c671'),7,true);
          shoots.push(twig);
        }
      }
      const obstacle={u:x+wide*.364*cos(aim),v:y+wide*.364*sin(aim),z:z-1.268,
        h:h*.671+1.84,r:wide*1.417,windFeature:true};
      L.solids.push(obstacle);stats.trees.push({root:g,branches:shoots.length});
      P.DEPTH_WIND?.hardLimit?.(m,L,from,2.338,true);
    }
    shoot(49.062,162.858,.659,20.65,781,Math.atan2(cy-163,cx-49),12);
    shoot(49.674,169.128,.469,17.125,687,Math.atan2(cy-169,cx-50),8);
    shoot(51.483,166.27,.379,16.167,1223,Math.PI*.926,6);
    stats.faces=(m.m.length-from)/3;m.sway=old;
  }
  // 侧谷上方有两道窄小的坍口，岩唇由实际切出来的边长、倾角与高度决定。
  // 先包住原来的截面，再从湿润阴面的凹口抽出几束交叠的根帘。高处向阳，背缘露出砂土。
  function rillGlade(m,L,data){
    const surface=L.rillLips;
    if(!surface?.length)return;
    const old=m.sway,base=m.m.length,canopy=['#233b31','#537246','#a1b960','#e0cf83'];
    const tally={rim:[0,0],tendrils:0,lowest:Infinity,faces:0};
    const half=(p,high)=>{
      const [x,y,z]=p,[cx,cy]=L.eyes[x>0?0:1],a=Math.atan2(cy-y,cx-x);
      const d=sin(x*2.196-y*.518)+.349*cos(.314*x+y*1.095);
      const seam=.31+.193*d+.083*cos(x*3.5+y*3.7),f=cos(y*.978+x*.489);
      const deposit=.437+.32*f+.19*d,wear=tint('#695741','#a19266',deposit);
      const mud=tint('#394336','#49634a',.49+.29*d);
      const tuck=V(p,a,.387+.131*d,-1.753-.381*d);
      const flare=V(p,a,.39+seam,-.761+.217*f);
      const band=V(p,a,.271+seam,1.044+.251*d);
      const pocket=V(p,a,.141+.391*seam,1.681+.37*f);
      const head=V(high,a,.097+.423*seam,-1.351+.331*d);
      const turf=V(high,a,.173+seam,1.114+.561*f);
      const crown=V(high,a,.424*seam,2.696+.949*d);
      const n=h=>normal(cos(a),sin(a),h);
      return [[p,n(-.781),tone('#41515a',.849+.137*d)],[tuck,n(-.849),tone('#48413a',.931+.216*f)],
        [flare,n(-.386),tone(tint(mud,wear,clamp(deposit)),.931+.123*d)],[band,n(.156),tone(wear,1.12)],
        [pocket,n(.082),tone(mud,.97)],[head,n(-.215),tone(wear,1.196)],
        [turf,n(.486),tint('#65793d','#9f9c56',deposit)],[crown,n(.656),tint('#a5a957','#dac27d',deposit)],
        [high,n(.781),tone('#85775b',.796+.09*d)]];
    };
    m.sway=-992;
    for(const [j,[p,q,Q,P]] of surface.entries()){
      const mark=p[0]>0?0:1,az=half(p,P),bz=half(q,Q),k=767+j*47;
      for(let i=1;i<az.length;i++){
        const [a,d,e]=az[i-1],[b,f,g]=bz[i-1],[c,h,l]=bz[i],[u,v,w]=az[i];
        m.triN(a,b,c,d,f,h,e,g,l,M.rock);m.triN(a,c,u,d,h,v,e,l,w,M.rock);
      }
      tally.rim[mark]++;
      const width=hypot(p[0]-q[0],p[1]-q[1]);
      if(width<.287)continue;
      const [x,y]=L.eyes[mark],a=Math.atan2(y-p[1],x-p[0]);
      const root=az[2][0],reach=L.ground(root[0],root[1]),size=max(0,root[2]-(reach??root[2])-16.3);
      const wet=clamp(.332+.42*sin(p[1]*.53-p[0]*.814)+.243*rnd(k,4));
      if(wet>.193&&size>3.9){
        const from=m.m.length,bunch=1+floor(4*wet);
        for(let i=0;i<bunch;i++){
          const u=i/(bunch+.817),r=rnd(k,i+48),d=a+.714*(r-.52);
          const base=root.map((v,t)=>mix(v,bz[2][0][t],u));
          const length=min(size,2.6+(mark?17.636:10.729)*wet*r+1.113*wet);
          hang(m,base,length,.484+.969*wet+.148*r,d,k+i,canopy,5+floor(length*.59),true);
        }
        let lowest=Infinity;
        for(let j=3*from;j<m.p.length;j+=3){
          const z=L.ground(m.p[j],m.p[j+1]);
          if(z!=null)lowest=min(lowest,m.p[j+2]-z);
        }
        if(lowest<13.059){
          m.p.length=m.c.length=m.n.length=3*from;m.m.length=m.w.length=from;
        }else{
          tally.lowest=min(tally.lowest,lowest);tally.tendrils+=bunch;
        }
      }
      const high=az[6][0],bunch=3+floor(4*rnd(k,47));
      for(let i=0;i<bunch;i++){
        const d=a+1.216*sin(i*2.381+k),size=.214+.697*rnd(k,i+46);
        const s=i/bunch,v=high.map((x,n)=>mix(x,bz[6][0][n],s));
        B.leaf(m,v,d,.723*size,size*(.463+.661*rnd(k,i)),2.872*size,size*.113,
          '#43532b',i%2?'#dbcf78':'#98ba58',k+i,3,1,3);
      }
    }
    tally.faces=(m.m.length-base)/3;
    data.glade=tally;m.sway=old;
    P.DEPTH_WIND?.hardLimit?.(m,L,base,2.7);
  }
  // 岩架嵌回本层硬壁。接触阴影只写进已有壁面颜色，不复制墙、遮挡拾取或给远层加实体。
  function wallTone(m,stop,joins){
    if(!joins.length)return;
    const bins=new Map(),coord=v=>floor(v*.125),key=(x,y)=>x*1024+y;
    for(const j of joins){
      const [x,y]=j.base,r=j.half*1.39+1;
      j.ca=cos(j.a);j.sa=sin(j.a);
      for(let u=coord(x-r);u<=coord(x+r);u++)for(let v=coord(y-r);v<=coord(y+r);v++){
        const k=key(u,v),list=bins.get(k)||[];
        list.push(j);bins.set(k,list);
      }
    }
    for(let i=0;i<stop;i++){
      if(m.w[i]!==-995||m.m[i]!==M.rock)continue;
      const t=i*3,x=m.p[t],y=m.p[t+1],z=m.p[t+2],list=bins.get(key(coord(x),coord(y)));
      if(!list)continue;
      let wet=0,dark=0;
      for(const {base,high,h,half,skew,fault,ca,sa} of list){
        const d=(z-base[2])/h;
        if(d<-.67||d>1.09)continue;
        const travel=clamp(d*1.31),dx=x-mix(base[0],high[0],travel),dy=y-mix(base[1],high[1],travel);
        const face=abs(dx*ca+dy*sa);
        if(face>2.12)continue;
        const side=(dy*ca-dx*sa)/half-.133*skew;
        if(abs(side)>1.29)continue;
        const pocket=ease(1.29,.57,abs(side))*ease(2.12,.413,face);
        const depth=ease(-.447,.133,d)*ease(.79,.39,d);
        const seam=ease(.48,.041,abs(side+fault*.521+.131*sin(d*3.28+skew)));
        wet=max(wet,seam*pocket*ease(-.67,-.06,d)*ease(.835,.114,d));
        dark=max(dark,depth*pocket);
      }
      m.c[t]*=1.-.311*dark-.166*wet;
      m.c[t+1]*=1.-.274*dark-.107*wet;
      m.c[t+2]*=1.-.237*dark-.171*wet;
    }
  }
  function build(m,L){
    const {step,nx,ny,xmin,ymin,seed,index:id}=L;
    const {rim,elev,track,roofH}=L.raw;
    const cold=id===0,top=id===4,wet=id===5||cold,steep=id===1;
    const hollow=id===2||id===7;
    const ledge=hollow||wet||top||id===6||id===3;
    if(ledge&&!hollow&&id!==3)beginFrame(L);
    const clay=stone[id],fern=herbage[id];
    const v=L.airData={peaks:[],wisps:[],seeds:[]};
    const desired=top?128:cold?99:steep?73:id===3?38:53;
    const occupied=[],joins=[],before=m.m.length;
    const chance=(i,j)=>rnd(31*seed+i,j);
    const cells=[];
    for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){
      const h=i+j*nx,t=rim[h];
      if(t<0||t>.771||roofH[h]-elev[h]<21.83||track[h]<4.283)continue;
      const x=xmin+step*i,y=ymin+step*j;
      if(A.outside(L,x,y,true))continue;
      if(L.pins.some(p=>hypot(x-p.u,y-p.v)<5.151))continue;
      const dx=rim[h+1]-rim[h-1],dy=rim[h+nx]-rim[h-nx];
      if(hypot(dx,dy)<.62)continue;
      const a=Math.atan2(dy,dx);
      cells.push({h,a,t,x,y,bearing:chance(9,h)});
    }
    cells.sort((a,b)=>a.bearing-b.bearing);
    for(const {h,a,x,y,t} of cells){
      if(occupied.length>=desired)break;
      const f=chance(h,1),wide=chance(2,h),tall=chance(4,h);
      const peak=(top||steep)&&f>.642;
      const r=peak?3.236+wide*3.157:1.865+2.446*wide;
      if(occupied.some(s=>hypot(x-s.x,y-s.y)<(s.r+r)*.868))continue;
      occupied.push({x,y,r});
      const ground=elev[h],gap=roofH[h]-ground;
      const reach=peak?gap+5.46+42.373*tall:mix(16.511,gap-.416,tall);
      const p=V([x,y,ground+reach],a,-t+r*(peak?-.226:-.102));
      const green=(wet||top&&chance(9,h+39)>.182||id===3&&f>.411||steep&&f>.825)?fern:null;
      const height=min(reach-9.2,peak?max(reach-gap+15.,r*11.):r*(2.228+2.633*f));
      const at=m.m.length;
      let support,q;
      for(let attempt=0;attempt<4;attempt++){
        support=socket(L,p,a,r,height);
        if(ledge&&L.wallRibs&&!support)break;
        q=ridge(m,p,a,r,height,h,clay,green,id,cold,support,L);
        // 鸣风峡也要检查跨坡的岩肩下缘，不能只按中央岩脊的净高放行。
        if(!ledge&&!steep)break;
        const lift=ledgeRoom(m,L,at);
        if(lift<.001)break;
        // 陡崖上方的横切面与脚下不同。重新向岩层取两个锚，不沿原坐标把根拉悬。
        m.p.length=m.n.length=m.c.length=at*3;
        m.w.length=m.m.length=at;
        p[2]+=lift+.039;q=null;
      }
      if(!q){occupied.pop();continue;}
      if(q.join)joins.push(q.join);
      if(support){
        P.DEPTH_WIND?.hardLimit?.(m,L,at,ledge?2.24:4.392);
        (v.supports??=[]).push(support);
      }
      if(hollow&&!support)P.DEPTH_WIND?.hardLimit?.(m,L,at,3.97);
      if(peak)v.peaks.push([...q.top,a,r,h]);
      if(f>.17&&f<.641&&wet)v.wisps.push([...q.front,h]);
      if(green&&tall>.451)v.seeds.push([...q.front,h]);
    }
    wallTone(m,before,joins);
    if(id===3){rillGlade(m,L,v);cragHazel(m,L,v);}
    if(steep||id===3)P.DEPTH_WIND?.vault?.(m,L,v);
    P.DEPTH_WIND?.frameGrid?.(L);
    P.DEPTH_ART.setWayLights?.(L);
  }
  // 裂谷的朝天缺口。天幕只在能够看见天空的层绘制，山石与林冠仍然写深度。
  // 以眼位为球心，天气、太阳和时刻由真实世界的同一组参数提供。
  function aperture(m,eye,layer){
    // 岩阶本身没有天窗，但两端石门都能仰见邻层的天空。即便离开邻区，天幕仍由同一个眼位绘制一次。
    if(!eye||![0,1,3,4,5].includes(layer))return;
    const old=m.sway;m.sway=-992;
    // 云沼台从一面石壁能看见 120 格外的另一侧。天幕退到山脊之后，
    // 给倒影的最深翻转保留 2 × 49 高度，仍在 600 / 2.83 格的相机远面内。
    const radius=170.67;
    const at=(i,s)=>{
      const d=TAU*i/14;
      return [eye[0]+radius*cos(s)*cos(d),eye[1]+radius*cos(s)*sin(d),eye[2]+radius*K*sin(s)];
    };
    const a=[.1,.2,.7];
    // 从雨冠林向下可透过滑帆索道俯看远处的云谷。俯角越过地平线时仍需完整的下半球。
    const steps=[-PI*.5,-1.112,-.617,-.227,.092,.536,1.142,PI*.5];
    for(let i=0;i<14;i++)for(let j=1;j<steps.length;j++){
      const h=steps[j],b=steps[j-1];
      m.quad(at(i,b),at(i,h),at(i+1,h),at(i+1,b),a,M.wallpaper);
    }
    m.sway=old;
  }
  function dyn(m,L,{eye,t,eco,primary=true}){
    const d=L.airData;if(!d||!eye)return;
    const old=m.sway;
    if(primary)aperture(m,eye,L.index);
    const wet=eco?.wet??.461;
    let lights=0;
    m.sway=-993;
    for(const [x,y,z,k] of d.seeds){
      if(hypot(x-eye[0],y-eye[1])>30||lights>36)continue;
      for(let j=0;j<3;j++){
        const time=(t*(.039+.047*rnd(23,k))+k*.314+j*.32)%1;
        const p=[x+3.719*time+1.667*sin(9.*time+k+j),y+1.97*cos(4*time+j+k),z-2.193-11.313*time];
        const r=.025*.97*min(1,time*11,(1-time)*13);
        const q=V(p,t+k,r,.01),b=V(p,t+k+PI,r,0),a=V(p,t+1.63+k,.63*r,.043);
        m.tri(a,b,q,L.id==='meadow'?'#efcc8e':'#b4dbad',M.flat);
        lights++;
      }
    }
    if(wet>.29)for(const [x,y,z,k] of d.wisps){
      if(hypot(x-eye[0],y-eye[1])>22)continue;
      const f=(.48*t+.116*k)%1;
      const p=[x+.293*sin(k),y+.221*cos(k),z-.025-11.737*f*f];
      m.tri(V(p,.77,.017),V(p,.77,-.017),add(p,0,0,.079+.132*f),'#92b6ba',M.flat);
    }
    m.sway=old;
  }
  P.DEPTH_AIR={build,dyn,aperture,hang,beginFrame};
  (P.geometryModules||={}).depthAir=loadDepthAir;
})();
