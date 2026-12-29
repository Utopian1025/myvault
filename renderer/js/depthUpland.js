// 两层向阳坡，手碰到的植物、种床、朽木和水沟均是沿原地形生长出的实物。
// 坐标用地图格，高度用骨架单位。工作端与模型的花心、沟底、落果口共用同一条曲线。
(function loadDepthUpland(){
  'use strict';
  const P=window.PP,D=P.DEPTH_LAND,B=P.BOTANY,M=P.g3.MAT;
  const {K,rnd,TAU,ease,mix,clamp}=D,{sin,cos,min,max,hypot,PI}=Math;
  const {V,tint,tone,normal,rocklet}=P.DEPTH_ART;
  const off=(p,x,y,z=0)=>[p[0]+x,p[1]+y,p[2]+z];
  const blend=(a,b,r)=>[mix(a[0],b[0],r),mix(a[1],b[1],r),mix(a[2],b[2],r)];
  const line=(m,pts,r,R,c,n=6,mat=M.bark)=>P.CITY.rootLine(m,pts,r,R,c,mat,n);
  const ball=(m,p,r,h,c,n=7,mat=M.flat)=>m.ball(...p,r,h,c,mat,4,n);
  function sit(L,x,y,drop=.04){
    const z=L.ground(x,y);
    return z==null?null:[x,y,z-drop];
  }
  const footLevel=(L,pin)=>L.ground(pin.u-2.13,pin.v);
  function aim(L,p,t){
    const h=footLevel(L,p),x=p.u,y=p.v,u=ease(.294,.718,t),lift=sin(u*PI);
    if(L.id==='meadow'){
      if(!p.at)return [x-.682-.177*u,y+.122-.196*u,h+1.073+.106*lift];
      if(p.at===1)return [x-.725+.032*sin(TAU*u),y+.073*cos(TAU*u),h+2.44-.127*lift];
      return [x-.715-.145*u,y-.172+.289*u,h+1.56-.185*lift];
    }
    if(!p.at)return [x-.777-.137*u,y-.136+.232*u,h+1.672-.099*lift];
    if(p.at===1)return [x-1.422+.042*(1-u),y+.128-.052*u,h+2.298+.228*(1-u)];
    return [x-.54-.074*u,y+.204-.369*u,h+2.193+.236*lift];
  }
  // 碎瓣有背光的薄边、颜色较深的瓣根和独立弯曲方向。近景能看到低垂的花萼。
  function flower(m,center,r,k,kind=0,detail=0){
    const warm=['#dca655','#c78254','#ae7378','#bb8847','#8296be'][kind];
    const pale=['#fff9dd','#f2cb9d','#efc6c6','#f5e4a5','#c2d2e9'][kind];
    const n=kind===3?9:kind===0?6:5;
    const face=(a,u,v,z)=>off(center,r*(cos(a)*u-sin(a)*v),r*(sin(a)*u+cos(a)*v),z*r*K);
    const low=tone(warm,.891),bright=tone(pale,1.035),pollen=tint('#925928','#d99d3d',rnd(k,21));
    for(let j=0;j<n;j++){
      const a=k+TAU*(.058*rnd(j,k)+j)/n;
      const reach=.817+.147*rnd(k,j+5),w=(1.779+.365*rnd(j,k+3))/n;
      const lift=.066+.226*rnd(j+7,k)+.137*cos(a+.771*k);
      const tip=face(a,reach,.037,lift),base=face(a,.071,0,-.051);
      const L=face(a,.646,w,lift*.67+.131),R=face(a,.59,-w,lift*.73+.089);
      const normal0=normal(-.56*cos(a),-.56*sin(a),.813),up=[0,0,1];
      if(!detail){
        m.triN(base,R,tip,normal0,up,up,low,pale,bright,M.flat);
        m.triN(base,tip,L,normal0,up,up,low,bright,pale,M.flat);
        continue;
      }
      const C=face(a,.528,0,lift*.503-.031),e=face(a,reach-.064,w*.438,lift+.091),f=face(a,reach-.056,-w*.438,lift+.027);
      const c=tint(warm,pale,.764);
      const points=[base,R,f,tip,e,L,base],colors=[warm,pale,pale,bright,bright,pale,warm];
      for(let i=0;i<6;i++){
        m.triN(C,points[i],points[i+1],normal0,up,up,c,colors[i],colors[i+1],M.flat);
      }
    }
    if(!detail)return;
    ball(m,off(center,0,0,r*.062),r*.239,r*.281,pollen,8);
    for(let j=0;j<9;j++){
      const a=k+j*2.395,h=r*(.275+.147*sin(j*4));
      const p=V(center,a,.19*r,h),q=V(center,a,.07*r,-.17*r);
      line(m,[q,p],r*.026,r*.018,'#dfb05a',4);
      m.ball(...p,r*.043,r*.099,'#ffdb76',M.flat,3,5);
    }
  }
  function herb(m,L,base,top,r,k,kind=0,detail=1){
    const mid=V(blend(base,top,.569),k,.627*r,.051);
    line(m,[base,mid,off(top,0,0,L.id==='meadow'?-.076*r:-.034)],r*.052,r*.031,'#53683a',detail?6:4);
    if(detail){
      for(let j=0;j<3;j++){
        const a=k+2.423*j,p=blend(base,mid,.36+.284*j);
        B.leaf(m,p,a,r*(1.451-.139*j),r*(.33+.219*j),r*2.32,r*.302,'#415843','#98a956',j+k,1,4,1);
      }
      for(let j=0;j<5;j++)B.leaf(m,off(top,0,0,-r*.309),k+j*TAU/5,r*.434,r*.274,-r*.446,r*.102,'#465542','#a1a456',j+k,1,2,0);
    }
    flower(m,top,r,k,kind,detail);
    if(!detail&&L.id==='meadow'){
      // 小花也要让花梗接到花托，近看时花瓣下方不能透出一圈缺口。
      m.ball(...top,r*.192,r*.449,'#c0984d',M.flat,3,5);
    }
  }
  function tuft(m,L,p,r,k,cold){
    const a=TAU*rnd(k,31);
    for(let j=0;j<8;j++){
      const q=V(p,a+j*.813,r*(.089+.151*rnd(j,k+2)),0),h=r*(.617+.512*rnd(k+7,j));
      const b=a+j*2.404;
      B.leaf(m,q,b,h*(j%2?.426:.819),h*(j%2?.855:.26),h*2.02,h*.157,
        cold?'#203f3e':'#3e4933',cold?(j%2?'#749556':'#809c74'):j%2?'#879d49':'#c1b45d',j+k,1,3,2);
    }
  }
  // 层理随剖面倾斜，在冲刷处露出内侧和细根。顶盖颜色沿真实边缘褪成干土。
  function hummock(m,p,r,dy,h,seed,colors,soil=M.soil){
    const n=15,cs=colors.map(v=>tone(v,1));
    let prev;
    for(const [i,[w,z]] of [[.93,-.51],[1,.194],[.957,.533],[.83,.787],[.659,.924],[.31,.99],[.002,1]].entries()){
      const ring=Array.from({length:n},(_,j)=>{
        const a=j*TAU/n,rad=w*(.975+.061*sin(a*3+seed)+.079*sin(a*5+.128*seed)+.047*rnd(j+seed,i*2));
        const b=a+i*.023,c=cs[i];
        const pos=off(p,r*rad*cos(b),dy*rad*sin(b),h*(z+w*(.069*cos(a*2-seed)+.027*rnd(j,seed+i))));
        const N=normal(w*cos(b),w*sin(b),i===1?.09:.133+i*i*.066);
        return {pos,N,c:tone(c,.899+.213*rnd(j*2+i,seed))};
      });
      if(prev)for(let j=0;j<n;j++){
        const a=prev[j],b=prev[(j+1)%n],d=ring[j],c=ring[(j+1)%n];
        for(const [v,g,f] of [[a,b,c],[a,c,d]])m.triN(v.pos,g.pos,f.pos,v.N,g.N,f.N,v.c,g.c,f.c,soil);
      }
      prev=ring;
    }
  }
  // 朝向任意的截断树干。髓心偏斜，年轮与树皮共享同一圈半径。
  function log(m,a,b,r,seed,young=false,n=11,fallen=false){
    const s=(p,x,y,z)=>off(p,x,y,z*K);
    const A=normal(b[0]-a[0],b[1]-a[1],(b[2]-a[2])/K);
    const U=normal(A[1],-A[0],0),V=normal(-U[1]*A[2],U[0]*A[2],U[1]*A[0]-U[0]*A[1]);
    const at=(p,k,d,h=0)=>{
      const angle=TAU*k/n+seed,C=cos(angle),S=sin(angle),R=d*r*(1+.079*cos(angle*3+.062*seed)+.039*sin(angle*5));
      return s(p,...A.map((e,i)=>R*(U[i]*C+V[i]*S)+e*h));
    };
    const bark=young?'#6d5439':'#544439',light=young?'#d6b27c':'#b78354';
    let last,previous;
    for(const [t,r0] of [[0,1],[.18,1.041],[.731,.93],[1,.819]]){
      const center=blend(a,b,t);
      const ring=Array.from({length:n},(_,j)=>at(center,j,r0,r*(rnd(j,seed)-.5)*.241));
      if(last)for(let i=0;i<n;i++){
        const j=(i+1)%n;
        if(!fallen)m.quad(last[i],last[j],ring[j],ring[i],tone(bark,.739+.517*rnd(i,seed)),M.bark);
        else{
          // 朽木横卧在泥中。按树干的真实轴线剥出翘曲的树皮，不能套垂直木柱的纹理。
          const f=.37+.231*rnd(seed,i+87);
          const edge=blend(last[i],last[j],f),end=blend(ring[i],ring[j],f);
          const raise=(v,w,t)=>off(v,(v[0]-w[0])*t,(v[1]-w[1])*t,(v[2]-w[2])*t);
          const old=raise(edge,previous,.077),next=raise(end,center,.077);
          const c=tint('#3c2d21','#8d623f',rnd(seed,i+2));
          // 翘皮内外缘扎回木纹中。高光沿原面剖开，避免用平行薄片飘在树干上。
          let low=last[i],high=ring[i];
          for(let j=0;j<4;j++){
            const l=j===3?1:.145+.309*j+.163*rnd(i,j);
            const r=j===3?1:.127+.281*j+.213*rnd(seed+i,j);
            const L=blend(last[i],old,l),R=blend(ring[i],next,r);
            const root=blend(blend(low,L,.612),blend(high,R,.219),.124+.717*rnd(i,j+3));
            const spot=raise(root,blend(previous,center,.42),j%2?.081:.012);
            const cc=tint(c,j%2?'#31211a':'#bc8958',.392*rnd(i+2,j));
            m.tri(low,L,spot,tone(cc,1.124),M.flat);
            m.tri(L,R,spot,tone(cc,.853),M.flat);
            m.tri(R,high,spot,tone(cc,1.095),M.flat);
            m.tri(high,low,spot,tone(cc,.723),M.flat);
            low=L;high=R;
          }
          m.quad(old,last[j],ring[j],next,c,M.flat);
          if(t===.18)m.tri(last[i],last[j],old,bark,M.flat);
          if(t===1)m.tri(ring[i],ring[j],next,bark,M.flat);
        }
      }
      last=ring;previous=center;
    }
    for(const k of [0,1]){
      let rim;
      const center=k?b:a;
      for(const [j,w] of [1,.871,.714,.648,.381,.342,0].entries()){
        const outer=w*(k?.819:1);
        const bevel=fallen&&!j?0:(k?1:-1)*.027;
        const tube=Array.from({length:n},(_,i)=>at(center,i,outer,r*(bevel+(rnd(i,seed)-.5)*.241*w)));
        if(rim)for(let i=0;i<n;i++){
          const l=(i+1)%n;
          m.quad(rim[i],rim[l],tube[l],tube[i],j===1?bark:j%2?tone(light,.824):light,M.plank);
        }
        rim=tube;
      }
    }
  }
  const wet=['#393532','#443431','#5e493b','#836947','#796345','#696041','#87765b'];
  const moss=['#43372c','#514235','#5b4735','#4c5130','#576238','#767e3d','#908a44'];
  const loam=['#433933','#674739','#715342','#907350','#9d7d56','#746048','#624b37'];
  function build(m,L){
    const shade=L.id==='canopy';
    const data=L.workData=[];
    for(const pin of L.pins)if(pin.kind==='work'){
      const i=pin.at,k=L.seed+i*39,z=footLevel(L,pin);
      const p=[pin.u,pin.v,pin.z-.135],q=aim(L,pin,.5);
      const mark=7800+i;data[i]={p,q,k,z};
      m.pk(mark);
      // 留出身后的回转余地。小枝散在石埂里，土埂和树兜留在角色实际够得到的地方。
      L.solids.push({u:p[0]-(shade&&i===1?.628:.218),v:p[1],r:shade&&i===1?.931:.979,z:p[2]-.3,h:3.82});
      if(i===0){
        const h=shade?.832:.573;
        const Z=q[2]-h;
        hummock(m,[p[0]-.199,p[1],p[2]-.129],1.38,1.017,Z-p[2]+.16,k,wet);
        for(let j=0;j<12;j++){
          const a=TAU*(j+.19)/12;
          const c=off(q,.526+.871*cos(a),.854*sin(a),-.597-.22*rnd(k,j));
          const r=.17+.25*rnd(j,k);
          rocklet(m,c,r,r*(1.047+rnd(j,k+9)),a,j+29,j%3?'#796953':'#655b54',true);
          if(j!==6&&j%3!==1)tuft(m,L,c,.283+.274*rnd(k,4+j),k+j,shade);
        }
        for(let j=0;j<4;j++){
          const a=off(q,.104+j*.172,.562,-.421);
          line(m,[a,off(a,-.24,.151,-.315),off(a,-.322,.285,-.699)],.029,.006,shade?'#554435':'#896344',5);
        }
        if(shade){
          const a=off(q,.96,-.531,-.12);
          log(m,a,off(a,-.25,1.018,.243),.169,k);
          B.fern(m,off(a,.039,.301,.129),.658,.762,k,true,false,7);
        }
      }else if(!shade&&i===1){
        hummock(m,p,1.265,.941,.827,k,moss);
        data[i].base=off(p,-.525,.072,.68);
        for(let j=0;j<17;j++){
          const a=j*2.401,r=.292+.617*rnd(k,j);
          const root=V(p,a,r,.496-.148*r);
          tuft(m,L,root,.302+.476*rnd(k+3,j),j+k,false);
          if(j%4===1)continue;
          const top=V(root,a+.27,.129,.629+1.034*rnd(k+1,j));
          if(top[0]-p[0]<-.42&&Math.abs(top[1]-p[1])<.5)continue;
          herb(m,L,root,top,.096+.105*rnd(j+5,k),j,j%3?0:4,j%3===1);
        }
        for(let j=0;j<5;j++)B.leaf(m,data[i].base,j*2.401,.507,.659,1.573,.112,'#374b31','#859753',j,1,5,1);
      }else if(shade&&i===1){
        // 落果床就在倒木吸满雨水的掏空处，能看见原来的心材和湿泥。
        const center=off(p,-.565,0,-.149);
        const h=q[2]-center[2]-.301;
        hummock(m,center,1.269,1.154,h,k,['#29231f','#4a3729','#504031','#63533e','#505637','#837440','#756340'],M.bark);
        for(let j=0;j<17;j++){
          const a=TAU*j/17,r=.802+.121*rnd(j,k);
          const b=V(center,a,r,h*.561);
          const tip=V(center,a,r*.883,h*(.932+.128*sin(a*3))-.21*max(0,-cos(a)));
          line(m,[V(center,a,r*1.576,-.017),b,tip],.136,.043,j%3?'#4d3d33':'#665337',5);
          if(j%3!==0)B.fern(m,tip,.262+.173*rnd(k+37,j),j,k+j,true,false,4);
        }
        const bed=off(q,.158,0,-.583);
        hummock(m,bed,.532,.528,.332,k,wet);
        for(let j=0;j<21;j++){
          const a=TAU*(j+.224)/21,r=.165+.297*rnd(k,j);
          const b=V(q,a,r,-.363-.281*r+.138*cos(a));
          rocklet(m,b,.09+.053*rnd(k+1,j),.221,j,j+18,'#645240',true);
          if(j%3!==1)B.sedge(m,b,.17+.149*rnd(k+2,j),j,false,true,4);
        }
        for(let j=0;j<5;j++){
          const top=off(q,.602+.11*cos(j*2),.294*sin(j),.036+.209*rnd(j,k));
          line(m,[off(top,0,.039,-.816),off(top,0,0,-.027)],.019,.036,'#bca788',6);
          ball(m,top,.094,.129,j%2?'#a9643f':'#c5955a',9);
        }
        const stick=off(q,.588,-.184,-.112);
        log(m,stick,off(stick,.739,-.271,.665),.217,k);
        B.fern(m,off(stick,.241,-.093,.342),.729,1.432,k,true);
      }else if(shade){
        hummock(m,p,1.211,1.137,1.32,k,moss);
        const base=off(p,.239,.016,.343);
        log(m,base,off(q,.553,.158,-.29),.279,k);
        for(let j=0;j<11;j++){
          const a=j*2.401,b=off(q,.404+.427*cos(a),.59*sin(a),-.327+.157*sin(a*2));
          line(m,[off(base,.168*cos(a),.225*sin(a),0),b,off(b,-.048,.059,.34)],.045,.018,j%2?'#6d4a34':'#46352a',5);
          if(j%4===1)B.fern(m,b,.371,a,k+j,true,false,4);
        }
        B.fern(m,off(base,-.386,.409,.627),.881,.96,k,true,false,7);
      }else{
        hollow(m,L,pin,data[i]);
      }
      m.pk(0);
      for(let j=0;j<27;j++){
        const a=j*2.398,r=.834+1.336*rnd(j,k);
        const g=sit(L,p[0]+r*cos(a),p[1]+r*sin(a));
        if(!g||g[0]-p[0]<-.923&&Math.abs(g[1]-p[1])<.629)continue;
        const w=L.water(g[0],g[1]);
        if(j%4===2)rocklet(m,g,.104+.21*rnd(k+1,j),.278,a,k+j,shade?'#746659':'#96806a',w!=null);
        if(w!=null&&w-g[2]>.677)continue;
        if(shade)B.sedge(m,g,.314+.396*rnd(k+2,j),j+k,false,true,4);
        else{
          // 镜头贴近三处工位时，泥土边用真正卷曲的窄叶替换锯齿状草梳。
          const r=.215+.287*rnd(k+2,j);
          for(let l=0;l<5;l++){
            const a=j*2.486+l*2.399,t=r*(.51+.639*rnd(j+k,l));
            B.leaf(m,g,a,.614*t,1.016*t,t*1.521,.094*t,'#34492b',j%4===0?'#b4a557':'#739047',k+j+l,1,2,3);
          }
        }
      }
    }
  }
  // 浅畦不是浮在泥上的几片白光。土唇、砾石和水膜共用横断面，
  // 小锄沿着湿泥推出石子。活水宽度反映蓄水状况，断流时能看见暗色沟底。
  function furrow(m,d,v,t,u,tip){
    const {q,k}=d;
    const open=clamp((v.channel||0)+u*.007/.024),wet=clamp(v.wet??.537);
    const flow=clamp(2.24*wet)*(.428+.572*open),pulse=.007*sin(3.115*t);
    const bed='#54402d',silt='#705039',mud=tint(silt,'#464132',.641*flow);
    const gleam=tint('#6e7a61','#7baca3',.326+.651*flow);
    const sample=s=>{
      const x=-.442+1.391*s,y=.039*sin(s*3.27)-.004;
      const z=-.187+.137*(s-.39)+.021*sin(4.771*s);
      const h=(.167+.025*sin(17.33*s)+.108*open)*(.648+.352*sin(PI*s));
      const edge=(side,w,d)=>off(q,x,y+side*h*w,z+d);
      const section=side=>[
        edge(side,0,-.133),edge(side,.777,-.054),edge(side,1.066,.084+.029*cos(s*9+side)),
        edge(side,1.697,.071+.062*sin(s*22-side)),off(q,x,y+side*.66,-.797)
      ];
      const water=side=>edge(side,(.621+.328*flow)*(.722+.278*sin(PI*s)),-.046+.076*flow+pulse);
      return {left:section(-1),right:section(1),water:[water(-1),water(1)]};
    };
    let a=sample(0);
    for(let i=1;i<=13;i++){
      const b=sample(i/13);
      for(const key of ['left','right']){
        const u=a[key],v=b[key];
        for(let j=0;j<4;j++){
          const tone0=j===0?bed:j===1?mud:j===2?'#836145':'#66462f';
          m.quad(u[j],v[j],v[j+1],u[j+1],tone(tone0,.817+.231*rnd(i+32,j)),M.soil);
        }
      }
      if(wet>.021){
        const c=tone(gleam,.856+.157*sin(t*2.55+i*.843));
        m.quad(a.water[0],b.water[0],b.water[1],a.water[1],c,M.flat);
      }
      if(i===1||i===13){
        const edge=i===1?a:b;
        for(let k=1;k<=3;k++){
          m.quad(edge.left[k],edge.right[k],edge.right[k+1],edge.left[k+1],k===3?bed:mud,M.soil);
        }
      }
      a=b;
    }
    for(let j=0;j<25;j++){
      const side=j%2?1:-1,s=rnd(k+2,j),shape=sample(s);
      const h=shape[side===1?'right':'left'],r=.052+.093*rnd(k,j);
      const p=blend(h[2],h[3],.143+.643*rnd(j+8,k));p[2]-=.441*r;
      const n=rnd(k+16,j);
      rocklet(m,p,r,r*(.662+.719*n),j*1.143,k+j,n<.341?'#83634b':n>.688?'#998367':'#615b50',true);
    }
    // 干燥的泥结与剥落的草根在刀刃前挤成一小道，挖开后随宽度沉在两侧。
    for(let j=0;j<7;j++){
      const side=j%2===0?1:-1,r=.041+.035*rnd(k+9,j);
      const p=off(tip,.093*cos(j*2.392),side*(.031+.043*rnd(j,k)+.174*open),-.061-.097*u);
      rocklet(m,p,r,.078,j*1.233,k+j+5,j%2?silt:bed,true);
    }
    if(wet>.021)for(let j=0;j<7;j++){
      const s=1-((.432*t+.127*j+.154*rnd(k,j))%1);
      const w=sample(s).water,z=sample(s+.043).water,b=.218+.531*rnd(k+2,j);
      const p=off(blend(...w,b),0,0,.011),tail=off(blend(...z,b),0,0,.01);
      m.tri(off(p,0,-.009),off(p,0,.009),tail,tone('#c5d2ac',.725+.234*sin(PI*s)),M.flat);
    }
  }
  // 腐木上尚存的云纹薄菌拥在背坡的裂口。菌脚和苔尖先在树皮的三角面上
  // 找位置，再向外展开。向耙子的这一侧只留疏松的碎木和混着黑土的沟。
  function hollow(m,L,pin,d){
    const {p,q,k}=d,a=off(q,.172,-.828,-.682),b=off(q,.279,.761,-.913);
    const start=m.p.length;
    log(m,a,b,.349,k,false,15,true);
    const end=m.p.length;
    const onBark=(x,y)=>{
      const X=m.p;
      let h=-Infinity;
      for(let i=start;i<end;i+=9){
        const u=X[i],v=X[i+1],dx=X[i+3]-u,dy=X[i+4]-v,ax=X[i+6]-u,ay=X[i+7]-v;
        const area=dx*ay-dy*ax;if(Math.abs(area)<1e-8)continue;
        const l=((x-u)*ay-(y-v)*ax)/area,r=(dx*(y-v)-dy*(x-u))/area;
        if(l<0||r<0||l+r>1)continue;
        h=max(h,X[i+2]*(1-l-r)+X[i+5]*l+X[i+8]*r);
      }
      return Number.isFinite(h)?[x,y,h]:null;
    };
    for(let i=0;i<13;i++){
      const t=.092+.846*rnd(i,k+21),root=blend(a,b,t);
      const c=onBark(root[0]+.166*rnd(k+1,i),root[1]);if(!c)continue;
      const seed=i+33*k;
      rocklet(m,off(c,0,0,-.043),.043+.047*rnd(i,k),.097,seed*.138,seed,i%3?'#4c542d':'#666333',true);
      for(let j=0;j<3;j++){
        const f=j*2.438+seed;
        B.leaf(m,c,f,.079,.061,.093+.083*rnd(i,j),.023,'#37432b',j?'#90954e':'#5b793d',seed,1,2,3);
      }
    }
    for(const [s,side,r] of [[.094,-1,.156],[.171,-1,.119],[.176,1,.109],[.771,1,.103],[.875,1,.152],[.932,-1,.089]]){
      const root=blend(a,b,s),base=onBark(root[0]+.212*side,root[1]);if(!base)continue;
      let last;
      const colors=['#54342a','#855231','#b08354','#885030','#d2bd8a'];
      for(let j=0;j<=9;j++){
        const t=(j/9-.5)*2.431,c=cos(t),v=sin(t),row=[];
        const radial=r*(.957+.114*sin(j*1.563+s*29));
        for(let h=0;h<6;h++){
          const z=h*.2;
          row.push(off(base,c*side*radial*z,v*radial*z,r*(sin(z*2.855)*.49-.21+.188*v)));
        }
        if(last){
          for(let h=0;h<5;h++){
            const color=colors[h];
            if(h)m.quad(last[h],row[h],row[h+1],last[h+1],color,M.flat);
            else m.tri(base,row[1],last[1],color,M.flat);
          }
          const under=off(base,0,0,-.087);
          m.tri(under,last[5],row[5],'#9a754d',M.flat);
        }
        last=row;
      }
    }
    hummock(m,off(p,-.253,0,-.167),1.18,1.241,1.072,k,loam);
    // 弯曲破口的内缘与耙头轨迹重合，木屑随耙齿向外滑入这道松土。
    let last;
    for(let j=0;j<=12;j++){
      const tip=aim(L,pin,.294+.424*j/12),h=rnd(j,k+56);
      const c=off(tip,.118+.033*h,.046*h,-.132);
      const inside=off(tip,.277,.014,-.391),back=off(tip,.032,0,-.538);
      if(last){
        const [x,y,z,w]=last;
        m.quad(x,y,c,tip,j%3?'#835432':'#986039',M.flat);
        m.quad(y,z,inside,c,'#6b452a',M.flat);
        m.quad(w,x,tip,back,'#533722',M.flat);
      }
      last=[tip,c,inside,back];
    }
    const mud=d.mud=off(q,-.176,.037,-.824);
    hummock(m,mud,.294,.734,.351,k+41,['#302c20','#413826','#45352b','#5b402a','#574330','#66482d','#795736']);
    for(let i=0;i<37;i++){
      const t=2.396*i,b=V(q,t,.455+.474*rnd(i,k));
      const z=L.ground(...b);if(z==null||b[0]<q[0]-.512)continue;
      b[2]=z-.039;rocklet(m,b,.132+.131*rnd(k,i),.356+.561*rnd(i,k),t,k+i,
        i%4===0?'#5d462e':i%4===2?'#624f3b':'#78603b',true);
    }
  }
  function splinter(m,p,t,r,h,c){
    const a=V(p,t,-r,-.039),b=V(p,t,r,.042),d=V(p,t+1.57,.327*r),e=V(p,t-1.57,.389*r);
    const peak=off(p,0,0,h);
    m.tri(a,d,peak,tone(c,.841),M.flat);m.tri(peak,d,b,tone(c,1.138),M.flat);
    m.tri(b,e,peak,c,M.flat);m.tri(a,e,peak,tone(c,.723),M.flat);m.quad(a,d,b,e,c,M.flat);
  }
  function crumble(m,d,v,u,a){
    const {mud,k}=d,hum=v.humus??.314,raw=v.litter??.421;
    // 土床上未破碎的棕色木片和已腐成黑土的细渣分别由现有腐叶和菌土量控制。
    for(let j=0;j<31;j++){
      const t=j*2.369,r=.759*Math.sqrt((j+.31)/31);
      const root=off(mud,.251*r*cos(t),.671*r*sin(t),.322-.088*r*r+.033*hum);
      const radius=(.034+.073*rnd(j,k+7))*(.691+.451*raw);
      const c=tint('#493521',j%2?'#ba8652':'#967749',.871*raw+.123-.103*hum);
      splinter(m,root,t+k,radius,.054+.047*rnd(k,j),c);
    }
    if(u<=.002||u>=.999)return;
    // 小片在木中剥开而后散落，不从空中凭空出现，落进土面后才消失。
    for(let j=0;j<12;j++){
      const t=j*2.397,h=rnd(j+17,k);
      const open=ease(.035*h,.196+.13*h,u),drop=ease(.19+.39*h,.83+.16*h,u);
      if(!open||drop>=1)continue;
      const tip=off(a,.008+.109*cos(t)*open,(j-5.5)*.036,-.137+.173*open);
      const target=off(mud,.13*cos(t)-.038,.313*sin(t),.092);
      const p=blend(tip,target,drop);
      p[0]-=.144*sin(drop*PI);p[2]+=.287*sin(drop*PI);
      splinter(m,p,t+drop*3.871,(.065+.036*h)*open,.079,j%3?'#ad7844':'#b99a6a');
    }
  }
  function dyn(m,L,o){
    if(!L.workData)return;
    const shade=L.id==='canopy',v=o.eco||{};
    for(const pin of L.pins)if(pin.kind==='work'){
      const i=pin.at,d=L.workData[i],t=o.t;
      if(!d||o.eye&&hypot(o.eye[0]-pin.u,o.eye[1]-pin.v)>38)continue;
      const {q,k}=d,r=o.work?.pin===pin?o.work.t:0;
      const u=ease(.294,.718,r),a=aim(L,pin,r),stroke=sin(PI*u);
      m.pk(7800+i);
      if(!i&&!shade)furrow(m,d,v,t,u,a);
      else if(!i){
        const f=clamp((v.channel||0)*.84+.59*u);
        for(let j=0;j<28;j++){
          const side=j%2?1:-1,dist=.013+.58*rnd(j,k),length=.562-rnd(j,k+12)*.777;
          const pt=off(q,length,side*(dist+.206*f),-.343+.117*rnd(k,j)-.11*dist);
          rocklet(m,pt,.096+.09*rnd(k+5,j),.147+.217*rnd(j,k+3),j*1.143,k+j,shade?'#5e5949':'#947253',true);
        }
        for(let j=0;j<24;j++){
          const h=(t*(.504+.565*f)+rnd(k,j))%1;
          const p=off(q,.72-1.134*h,(rnd(j,k+1)-.52)*(.109+.289*f)+.035*sin(h*11+j),-.157-.19*h*h);
          const r=.018*sin(h*PI);
          m.tri(off(p,.093,0,.021),off(p,0,-r,.009),off(p,-.086,r,0),j%3?'#a5beaa':'#e7e7c7',M.flat);
        }
      }else if(i===1&&!shade){
        herb(m,L,d.base,a,.267,k,0,1);
        if(u>0&&u<1)for(let j=0;j<19;j++){
          const f=(j*.338+t)%1;
          ball(m,V(a,k+j*1.719,f*.337,f*.714),.007*stroke,.023*stroke,'#f8d687',4);
        }
      }else if(i===1){
        const root=off(q,-.057,.037,-.152),s=clamp(.41*(v.cover||.12)+.63*ease(.692,.928,r));
        line(m,[off(root,0,0,-.334),root],.018,.011,'#93753a',5);
        B.leaf(m,root,-.937,.096+.142*s,.193*s,.474*s,.061,'#687637','#adbc62',k,1,4,2);
        B.leaf(m,root,1.39,.089+.08*s,.297*s,.41*s,.046,'#658445','#afbd78',k+1,1,4,2);
      }else if(!shade){
        crumble(m,d,v,u,a);
      }else{
        const f=clamp((v.shelter||.1)*.443+.55*u);
        for(let j=0;j<18;j++){
          const t0=rnd(j,k),s=(j%2?1:-1);
          const p=off(q,.173+.255*rnd(j,k+4)-.118*f,(t0-.5)*1.121,-.263+.276*rnd(k,j));
          const b=off(p,.173-.121*f,.373*s,.163*cos(j*1.517));
          if(j===0)line(m,[off(q,.454,-.223,-.197),a,off(a,.069,.244,.036)],.041,.017,'#9d7751',6);
          line(m,[p,b,off(b,.063,.095*s,.104)],.047,.016,j%2?'#916d48':'#685139',5);
        }
        if(stroke>0)for(let j=0;j<7;j++){
          const p=V(a,j*2.31,stroke*.161,-.132+.297*stroke);
          B.leaf(m,p,j,.089,.042,.028,.042,'#776039','#a9804a',j,1,2,0);
        }
      }
      m.pk(0);
    }
  }
  // 风吹过的是一片草浪。根部扎进与脚下相同的三角网，背阴处密而暗，
  // 手工拔下的苇丛和人常踩的路心自然露土。花穗沿保水的山脊成片而非均匀撒点。
  // 叶丛沿坡面定根。每段下缘实取地表高度；中层和远层也保留相同轮廓和风向。
  function cover(m,L,p,t,a,b,width,height,k,kind){
    const quarter=Math.floor(rnd(k,811)*3.999),x=cos(t)*width,y=sin(t)*width;
    const drift=.088+.116*sin(k),shift=height*(.077+.063*sin(t*2.32));
    const stem=(side,f,u,v)=>{
      const xx=p[0]+x*side,yy=p[1]+y*side;
      const z=L.ground(xx,yy);
      if(z==null||Math.abs(z-p[2])>height*.71+.307)return null;
      const zz=z-height*.112-.038+height*f*(1+.193*side*sin(.21*k));
      const dx=shift*f*f,dy=.7*dx+.109*side*y*f+.14*f*y;
      const q=[xx+dx+.391*side*x*f+drift*y*f,yy+dy+.27*side*y*f,zz];
      const code=8388608+1+quarter*32+30*u+v*128+(f?kind===2?3:5:0)*16384+kind*2097152;
      const N=normal(.344*sin(t)-.23*side,.264*cos(t)+.26*side,.702+f*.34);
      return {q,code,N,c:f?tone(b,1+side*.099):a};
    };
    const l=stem(-1,0,0,126),r=stem(1,0,1,126),u=stem(-1,1,0,1),v=stem(1,1,1,1);
    if(!l||!r||!u||!v)return;
    const tri=(a,b,c)=>{
      m.triN(a.q,b.q,c.q,a.N,b.N,c.N,a.c,b.c,c.c,M.leaf);
      const i=m.w.length;
      m.w[i-3]=a.code;m.w[i-2]=b.code;m.w[i-1]=c.code;
    };
    if(L.id==='meadow'||L.id==='canopy'){
      // 临近脚边的草不排成一道平直截面。偏斜的折面让草丛从旁边看也有厚度。
      const lo=stem(0,0,.5,126),hi=stem(0,1,.5,1);
      if(lo&&hi){
        const d=(rnd(k,91)<.5?-1:1)*(.272+.446*rnd(k+9,710));
        lo.q=off(lo.q,-y*d,x*d);
        const h=L.ground(...lo.q);
        if(h!=null&&Math.abs(h-p[2])<.627){
          lo.q[2]=h-height*.119-.044;
          hi.q=off(hi.q,-y*d*.481,x*d*.481,height*(-.053+.39*rnd(k,611)));
          const sink=Math.max(B.rootDepth(L,l.q,lo.q),B.rootDepth(L,lo.q,r.q));
          if(sink<Math.min(.177,height*.246)){
            lo.q[2]-=sink;l.q[2]-=sink;r.q[2]-=sink;
            tri(l,lo,u);tri(u,lo,hi);tri(lo,r,hi);tri(hi,r,v);return;
          }
        }
      }
    }
    const sink=B.rootDepth(L,l.q,r.q);
    if(sink>=Math.min(.177,height*.246))return;
    l.q[2]-=sink;r.q[2]-=sink;
    tri(l,r,u);tri(u,r,v);
  }
  function field(m,L,cold=false,structures){
    const hill=L.id==='meadow';
    const {seed,xmin,ymin,step,nx,ny}=L,bud=[],tops=[];
    const hue=(x,y)=>.412*sin(x*.224+y*.169)+.273*cos(y*.481-x*.29)+.192*cos(y*.82+x*.142);
    const rim=next=>next?[-.109,.167,.981]:[.199,.183,.962];
    const blade=(p,a,l,z,w,lo,hi,weight)=>{
      const x=sin(a)*w,y=cos(a)*w,end=off(p,l*cos(a),l*sin(a),z);
      const u=off(p,-x,y),v=off(p,x,-y);
      const N=normal(-cos(a)*z,-sin(a)*z,l*K+.47);
      m.triN(u,v,end,N,N,rim(a>2),lo,lo,hi,M.leaf);
      const i=m.w.length;
      // 草丘的单面三角也要从叶鞘分开，和林下莎草共用七枚细叶轮廓。
      const leaf=2097152+2*65536;
      m.w[i-3]=leaf+1;m.w[i-2]=leaf+255;m.w[i-1]=leaf+65536-128+weight*262144;
    };
    const white=tone('#e8e6c9',1),cream=tone('#e5c278',1),chicory=tone('#9ba8c9',1);
    const walk=L.raw.track,edge=L.raw.rim;
    for(let iy=1;iy<ny-1;iy++)for(let ix=1;ix<nx-1;ix++){
      const k=iy*nx+ix;
      if(edge[k]<-.285)continue;
      const x=xmin+step*(ix+rnd(k,seed)-.5),y=ymin+step*(iy+rnd(seed+1,k)-.5);
      const p=sit(L,x,y,.091);
      if(!p||cold&&D.inBerth(L,x,y,2.772))continue;
      if(hill&&hypot(x-L.start.u,y-L.start.v)<4.819)continue;
      if(structures?.some(q=>q.z<p[2]+3&&Math.abs(q.u-x)<1.216&&Math.abs(q.v-y)<1.216&&
         hypot(q.u-x,q.v-y)<q.r+.356))continue;
      const h=hue(x,y),q=rnd(k+3,seed),g=rnd(seed+3,k),dir=k*1.817;
      const trail=ease(.516+.187*h,2.79+.386*h,walk[k]);
      const water=L.water(x,y),wet=water==null?0:water-p[2];
      if(wet>.896||trail<.048||g>min(.985,trail*.616+.322+h*.218)||g<(cold?.357:.039))continue;
      const meadow=clamp(.578+.531*h-.117*g);
      const side=L.raw.rim[k]<3.517||cold||wet>0;
      const warm=!side&&(sin(.06*x+.19*y)+.71*cos(y*.42-x*.12)>.665);
      const a=tint(side?'#243c36':'#3f5030',side?'#476146':'#6f783a',.13+.441*meadow);
      // 谷口的亮部留给实花和结穗，底草分出水边青绿、向阳草黄、丘侧灰绿。
      const b=hill?tone(side?tint('#406450','#7f9e65',meadow):warm?tint('#857c49','#c0a963',meadow):
        tint('#557440','#a5ab60',meadow),.796+.24*q)
        :tone(side?tint('#557a54','#8eaa63',meadow):warm?tint('#969556','#d5bb74',meadow):
        tint('#718a4f','#b8b864',meadow),.838+.285*q);
      const height=(.358+.483*q+.337*meadow+min(.524,wet))*(.56+.519*trail);
      const patch=sin(.293*x+.046*y)+.723*cos(.128*x-.32*y)+.421*sin(y*.364+x*.258);
      // 草原的花有站得住的梗，不把一张大白花贴在草片上挡眼前的帆。
      const inBloom=!hill&&!cold&&patch>.612&&wet<=.014;
      const spots=cold?1+(q>.219?1:0):hill?2+(q>.817?1:0):3+Math.floor(trail*2.831);
      if(trail>.133)for(let j=0;j<spots;j++){
        const l=k+937*j,theta=dir+j*2.393,sh=rnd(l,9),az=theta+sh;
        const c=V(p,theta,(.136+.859*sh)*(.667+.429*q));
        c[2]=L.ground(c[0],c[1]);if(c[2]==null)continue;
        if(cold&&L.water(c[0],c[1])!=null)continue;
        if(hill&&(L.clear(c[0],c[1])<.98||j>=4||j>=3&&q<.37))continue;
        const type=cold&&sh>.397?2:inBloom&&sh>.571?3:warm&&sh>.228?1:0;
        const rise=height*(cold?1.111+.344*rnd(l,59):hill?1.462:1.668)*(.553+.854*rnd(l,29));
        const width=(cold?.384+.112*rnd(l,60):hill?.471:.416)*(.646+.644*rnd(l,44))*(.539+.513*trail);
        const high=type===3?tint('#929d55','#b7bb73',sh):type===2?tint('#456245','#9aa857',sh*.826):b;
        cover(m,L,c,az,a,high,width,rise,l,type);
      }
      if(cold&&wet>.023){
        // 从实际潭床长出的卷叶。贴水薄叶外弯，深处收窄让出泉眼。
        const reach=.824+.473*q+.22*g;
        if(g>.624&&wet<.678)for(let n=0;n<3;n++){
          const a=dir+n*2.398,l=reach*(.277+.316*rnd(k,n+7));
          const r=wet+.184+(.831+.577*rnd(n,k))*l;
          B.leaf(m,p,a,l,r,l*3.213,l*(.147+.084*rnd(k,41+n)),
            '#243f3a',n===1?'#779057':'#4e8061',k+n,3,3,3);
        }
        if(g<.536)B.sedge(m,p,reach*.739,k,false,true,2);
        continue;
      }
      const count=cold?(g>.59?1:0):hill?2:3;
      for(let j=0;j<count;j++){
        const t=dir+j*2.395,sh=rnd(k,j+13);
        const r=(.121+.409*rnd(k+4,j))*(.87+.61*q);
        const c=V(p,t,r);
        c[2]=L.ground(c[0],c[1]);if(c[2]==null)continue;
        c[2]-=.077;
        blade(c,t+.23,.149+.363*sh,height*(.499+.715*sh),(hill?.083+.061*sh:cold?.029+.047*sh:.064+.094*sh)*height,
          a,tone(b,.758+.337*sh),2+Math.floor(3*sh));
      }
      if(g>.904&&cold){
        B.fern(m,p,height*.684,dir,k,true,false,wet>.03||h>.261?5:4);
      }else if(g>.949&&trail>.573){
        B.sedge(m,p,height*.934,k,warm,cold,5);
      }else if(q>(hill?.831:.617)&&trail>.34&&wet<=.014){
        if(cold&&patch<1.145||!cold&&patch<-.195)continue;
        const top=V(p,dir,.171,height*1.294+.056);
        const z=patch>.66?0:cos(.061*x+y*.075)>.27?1:2;
        const color=[white,cream,chicory][z];
        const spread=.079+.046*(h+1);
        if(g>.896&&!cold&&tops.length<86){
          herb(m,L,p,top,spread*1.222,k,[0,3,4][z],0);
          tops.push(top);
        }else{
          const knee=V(p,dir+PI*.5,.025);
          m.triN(p,knee,top,rim(false),rim(false),rim(false),a,a,b,M.leaf);
          const tip=off(top,0,0,.07);
          for(let j=0;j<6;j++){
            const angle=dir+j*TAU/6,far=V(tip,angle,spread,.035+.057*sin(angle+k));
            m.triN(top,V(far,angle-1.57,spread*.379,-.013),V(far,angle+1.57,spread*.422),rim(false),rim(true),rim(false),
              cream,color,color,M.flat);
          }
        }
        if(g>.503)bud.push([...top,z]);
      }
    }
    return {bud,tops};
  }
  // 地面附近只补相机能分辨的花蕊和拂动的种子。根、茎和花盘常驻，不随镜头离开突然消失。
  function closeField(m,d,o){
    const {eye,t}=o;if(!d||!eye)return;
    const old=m.sway;
    let count=0;
    for(const p of d.bud){
      if(hypot(p[0]-eye[0],p[1]-eye[1])>9.43)continue;
      const f=1-ease(4.16,9.43,hypot(p[0]-eye[0],p[1]-eye[1]));
      if(f<.08)continue;
      const core=off(p,0,0,.041);
      m.ball(...core,.036*f,.082*f,'#deaa4f',M.flat,3,6);
      if(count++>20)break;
    }
    m.sway=old;
  }
  P.DEPTH_UPLAND={aim,build,dyn,field,closeField,line,ball,hummock,log,tuft,herb,flower,off,blend,sit};
  (P.geometryModules||={}).depthUpland=loadDepthUpland;
})();
