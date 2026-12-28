// 从原有岸口接到塔顶的弯栈桥。和行走共用沿桥距离及切线，不能用一块直的碰撞板抄近路。
(function build_tideBridge(){
  'use strict';
  const P=window.PP,T=P.TIDEWAY,G=P.g3,M=G.MAT,K=T.K;
  const {sin,cos,hypot,min,max,PI,ceil,floor}=Math;
  const sides=[-1,1],tau=PI*2;
  const colors={
    home:['#794838','#3a5866','#c26943'],brook:['#635041','#4f6763','#aea0bc'],
    metro:['#4a4942','#3f5e61','#b17853'],beach:['#8a5041','#976043','#ca7150'],
    sea:['#65494a','#4a5b77','#d08875'],lake:['#635340','#607055','#cf945f']
  };
  const iron='#384649',bronze='#a56f3f',rim='#cc995d',wood='#806048',rope='#ac8a62';
  const old='#604637',wax='#d1ab75',bone='#f0dfb3',shadow='#493935',hot='#ffd891';
  const hue=(color,t)=>G.hex(color).map(x=>min(1,x*t));
  function span(m,a,b,r,col,mat,n=4,end=r,cap=false){
    const x=b[0]-a[0],y=b[1]-a[1],z=(b[2]-a[2])/K;
    const d=hypot(x,y),l=hypot(d,z);
    if(l<1e-5)return;
    const h=d>1e-6?x/d:1,j=d>1e-6?y/d:0;
    let p,q;
    for(let i=0;i<=n;i++){
      const v=i*tau/n+(n===4?PI*.25:0),A=cos(v),B=sin(v);
      const u=-j*A-z/l*h*B,t=h*A-z/l*j*B,w=d/l*B*K;
      const f=[a[0]+r*u,a[1]+r*t,a[2]+r*w],g=[b[0]+end*u,b[1]+end*t,b[2]+end*w];
      if(i){
        m.quad(p,f,g,q,col,mat);
        if(cap){m.tri(a,f,p,col,mat);m.tri(b,q,g,col,mat);}
      }
      p=f;q=g;
    }
  }
  function geometry(st){
    const start=st.key==='home'?.48:0,count=max(3,ceil((st.length-start)/2.315)),space=(st.length-start)/count;
    return {start,count,space,a:start+space,b:start+space*2};
  }
  // 门柱、屋徽与提灯固定在同一个断面上。弯桥外侧不能因为半径大而把灯钩和灯芯错开。
  function section(st,d){
    const f=T.bridge(st,d),[x,y]=T.local(st,f.x,f.y),z=f.z-st.z;
    const c=cos(f.yaw-st.yaw),s=sin(f.yaw-st.yaw);
    return (u,v,h=0)=>[x+c*u-s*v,y+s*u+c*v,z+h];
  }
  const lightZ=6.739,lightSide=2.054,cache=new WeakMap();
  function lamps(st){
    if(!cache.has(st)){
      const p=section(st,geometry(st).a);
      cache.set(st,Object.freeze([...p(0,lightSide,lightZ),.945,...p(0,-lightSide,lightZ),.945]));
    }
    return cache.get(st);
  }
  // 大牌让远处的行人认路。走到入口时，第二根栏柱上与肩齐高的副牌仍在视线中。
  function crest(m,at,y,z,r,paint,lod){
    const n=lod?10:r>.5?22:16,W=r*1.991,d=r*.254;
    const p=(side,x,h,k=0)=>at(side*(d+k),y+x*r,z+h*W);
    for(const side of sides){
      const face=(x,h,k=0)=>p(side,x,h,k);
      const ring=(i,t,k=0)=>face(cos(i*tau/n)*t,sin(i*tau/n)*t,k);
      for(let i=0;i<n;i++){
        const a=ring(i,1),b=ring(i+1,1),c=ring(i+1,.881,.021),e=ring(i,.881,.021);
        if(!lod)m.quad(a,b,c,e,i<n*.48?rim:bronze,M.metal);
        m.tri(face(0,0,.021),lod?a:e,lod?b:c,paint,M.flat);
        if(side===1)m.quad(a,b,p(-1,cos((i+1)*tau/n),sin((i+1)*tau/n)),p(-1,cos(i*tau/n),sin(i*tau/n)),old,M.plank);
      }
      if(lod)continue;
      const strip=(x,h,X,H,c,t=.024)=>m.quad(face(x,h,t),face(X,h,t),face(X,H,t),face(x,H,t),c,M.flat);
      strip(-.466,-.213,.466,.431,bone);
      strip(-.528,.35,.528,.475,bone,.027);
      strip(-.535,-.269,.535,-.153,bone,.028);
      for(const u of sides){
        strip(.042*u,.046,.352*u,.278,paint,.028);
        const x=.272*u,h=-.318;
        for(let i=0;i<8;i++){
          const point=i=>face(x+.131*cos(i*tau/8),h+.155*sin(i*tau/8),.029);
          m.tri(face(x,h,.029),point(i),point(i+1),rim,M.flat);
        }
        if(r<.5&&u<0)continue;
        const wave=(j,l)=>face((j-3)*.163,-.567+.062*u+.034*sin(j*1.83)+l,.025);
        for(let i=0;i<6;i++)m.quad(wave(i,0),wave(i+1,0),wave(i+1,.041),wave(i,.041),bone,M.flat);
      }
    }
  }
  // 迎风边用包铜夹片压住灯笼。釉陶罩下是八扇淡琥珀玻璃，底部接油盘，滤烟帽有一圈排气孔。
  function lamp(m,at,side,paint,lod){
    const y=side*lightSide,z=lightZ;
    const p=(i,r,h)=>at(cos(i*tau/8)*r,y+sin(i*tau/8)*r,z+h);
    const profile=lod?[
      [-.63,0,iron],[-.422,.189,hot,M.glow],[.422,.214,paint],[.891,0]
    ]:[
      [-.864,0,rim],[-.78,.062,bronze],[-.648,.106,iron],[-.633,.197,bronze],[-.496,.227,rim],
      [-.459,.169,hot,M.glow],[.459,.204,iron],[.499,.264,rim],[.567,.274,paint],
      [.819,.105,bronze],[.851,.112,iron],[.957,.083,rim],[1.018,.032,iron],[1.019,0]
    ];
    const n=lod?4:8;
    for(let i=0;i<n;i++){
      const a=i*8/n,b=(i+1)*8/n;
      for(let j=1;j<profile.length;j++){
        const [h,r,c,k=M.metal]=profile[j-1],[H,R]=profile[j];
        const A=p(a,r,h),B=p(b,r,h),C=p(b,R,H),D=p(a,R,H);
        if(!r)m.tri(A,C,D,c,k);
        else if(!R)m.tri(A,B,C,c,k);
        else m.quad(A,B,C,D,c,k);
      }
      if(!lod){
        if(i%2===0)span(m,p(i,.166,-.49),p(i,.214,.52),.018,iron,M.metal,4);
        m.quad(p(a+.23,.113,.856),p(a+.77,.113,.856),p(a+.73,.095,.921),p(a+.24,.095,.921),shadow,M.flat);
      }
    }
  }
  // 旗杆与铜卡扣都在廊外。根部固定，旗缝共享顶点风权重，分叉的两角随同一阵风偏向海面。
  function pennant(m,at,st,d,side,silk,lod){
    const y=side*1.588;
    const stick=(v,h,H,r,c,k=M.metal,n=5,t=r,cap=false)=>span(m,at(0,v,h),at(0,v,H),r,c,k,n,t,cap);
    stick(y,2.772,8.257,lod?.068:.059,wood,M.plank,6,.044,true);
    if(!lod){
      stick(y,2.977,3.452,.091,iron,M.metal,7,.074,true);
      for(const h of [3.301,6.196,7.62,8.021])stick(y,h,h+.113,.072,rim,M.metal,7,.074,true);
      stick(y,8.087,8.31,.099,bronze,M.metal,7,.014,true);
    }
    const angle=.762-T.bridge(st,d).yaw;
    const wx=cos(angle),wy=sin(angle),run=min(1.481,.575/Math.max(.05,Math.abs(wy)));
    const depth=st.key==='beach'?1.631:1.513,phase=st.index*.57+.082;
    const pt=(t,v)=>{
      const u=t-max(0,t-.69)*(1-Math.abs(2*v-1))*.882;
      const s=.036+run*u;
      const fold=u*(.083*sin(8.23*u+phase)+.04*sin(6.573*u-2.63*v))+.026*sin(u*6.3);
      const h=7.761-.233*u-v*depth*(1-u*.37)-.185*sin(PI*u)+u*.085*sin(7.793*u+v);
      const p=at(wx*s-wy*fold,y+wy*s+wx*fold,h);
      const sway=.256*u*(.921+.176*v);
      return [p,sway];
    };
    const tx=lod?[0,.42,.69,1]:[0,.024,.111,.145,.311,.435,.587,.69,.845,.966,1];
    const ty=lod?[0,.5,1]:[0,.055,.5,.945,1];
    for(let i=1;i<tx.length;i++)for(let j=1;j<ty.length;j++){
      const a=tx[i-1],b=tx[i],u=ty[j-1],v=ty[j];
      const A=pt(a,u),B=pt(b,u),C=pt(b,v),D=pt(a,v);
      const trim=!lod&&(j===1||j===ty.length-1||i===tx.length-1);
      const col=trim?hue(silk,.743):i===3&&!lod?bone:hue(silk,1.07-.171*v+.059*sin(a*6.671));
      m.quad(A[0],B[0],C[0],D[0],col,M.flat);
      let k=m.w.length-6;
      for(const w of [A,B,C,A,C,D])m.w[k++]=w[1];
    }
  }
  function entrance(m,st,lod,walnut,paint,silk){
    const {a,b}=geometry(st),at=section(st,a),next=section(st,b);
    const arm=(u,v,r,c,k=M.metal,n=5,t=r,cap=false)=>span(m,at(...u),at(...v),r,c,k,n,t,cap);
    const top=11.071;
    for(const side of sides){
      const w=side*1.58;
      arm([0,w,2.077],[0,w,top+.39],.181,walnut,M.plank,lod?4:7,.154,true);
      arm([0,w,8.289],[0,side*2.071,7.921],.064,bronze,M.metal,4);
      arm([0,side*lightSide,7.552],[0,side*lightSide,7.936],.041,iron,M.metal,4);
      lamp(m,at,side,paint,lod);
      if(lod)continue;
      const bind=(z,h,r,t,c)=>arm([0,w,z],[0,w,h],r,c,M.metal,8,t,true);
      bind(3.46,3.697,.197,.187,paint);
      bind(3.683,3.772,.203,.195,bronze);
      bind(7.994,8.428,.178,.194,paint);
      bind(8.411,8.515,.196,.194,rim);
      bind(top-.836,top+.209,.19,.177,paint);
      bind(top+.318,top+.638,.218,.056,rim);
      // 内侧短撑收在 9.5 净空线上方。外侧挑臂落在灯钩上，不跨过行人的肩膀。
      arm([0,w,top-1.123],[0,.926*side,top],.081,walnut,M.plank,4);
      arm([-.093,w,top+.304],[-.093,0,top+1.108],.119,paint,M.plank,4);
      arm([.093,w,top+.304],[.093,0,top+1.108],.118,paint,M.plank,4);
      arm([0,w,7.211],[0,side*1.747,7.789],.036,bronze,M.metal);
      arm([0,side*1.747,7.789],[0,side*1.961,7.983],.035,bronze,M.metal);
      arm([0,side*1.754,8.261],[0,side*1.777,9.793],.036,iron,M.metal);
      arm([0,side*1.778,9.792],[0,side*1.641,10.485],.04,bronze,M.metal);
    }
    arm([0,-1.777,top],[0,1.777,top],.218,paint,M.plank,4,.214,true);
    if(!lod)arm([0,-1.769,top+.263],[0,1.769,top+.263],.081,bronze,M.metal,4);
    crest(m,at,0,top,.652,paint,lod);
    const side=sin(.762-T.bridge(st,b).yaw)<0?-1:1;
    pennant(m,next,st,b,side,silk,lod);
    // 小牌与风旗分居两边。下支承从第二根栏柱抬出，保留整片望海的天空。
    const u=-side*1.816;
    span(m,next(0,-side*1.58,2.684),next(0,u,4.866),.074,walnut,M.plank,lod?4:6);
    if(!lod){
      span(m,next(0,-side*1.58,2.812),next(0,u,3.19),.047,iron,M.metal,4);
      span(m,next(0,u,3.144),next(0,u,4.851),.041,bronze,M.metal,5);
      span(m,next(0,u,4.018),next(0,u,4.255),.093,iron,M.metal,6,.122,true);
    }
    crest(m,next,u,4.91,.357,paint,lod);
  }
  function make(st,{lod=false,snow=false}={}){
    const m=new G.Mesh().pk(8131),L=st.length;
    const [walnut,paint,silk]=colors[st.key],{start,count,space}=geometry(st);
    const coord=(s,w=0,z=0)=>{
      const f=T.bridge(st,s),p=T.point(f,s-f.s,w,z);
      const [x,y]=T.local(st,p.x,p.y);
      return [x,y,p.z-st.z];
    };
    const B=(a,b,r,c=walnut,k=M.plank,t=r,n=4,end=false)=>span(m,coord(...a),coord(...b),r,c,k,n,t,end);
    const head=(s,w,a,b,r,t,c,k=M.metal,n=7)=>{
      const [x,y,z]=coord(s,w);
      m.cyl(x,y,z+a,z+b,r,t,c,k,n);
    };
    function slat(a,b,l,r,height,depth,col,k,full=true){
      const p=coord(a,l,height),q=coord(b,l,height),t=coord(b,r,height),u=coord(a,r,height);
      m.quad(p,q,t,u,col,k);
      if(!full)return;
      const A=coord(a,l,height-depth),D=coord(b,l,height-depth),E=coord(b,r,height-depth),F=coord(a,r,height-depth);
      m.quad(F,E,D,A,old,k);m.quad(A,D,q,p,shadow,k);
      m.quad(F,u,t,E,shadow,k);m.quad(F,A,p,u,old,k);m.quad(D,E,t,q,old,k);
    }
    const n=ceil((L-start)/(lod?1.86:.484)),step=(L-start)/n;
    const planks=['#9f7859','#a67d5a','#9d7657','#967052','#ae855f','#a17d60'];
    // 受风的外侧褪色深一点。每个踏板既有钝过的两边，也有与下方纵梁对正的两颗船钉。
    for(let i=0;i<n;i++){
      const s=start+i*step,b=s+step,p=s+step*.5;
      const cold=snow&&p<L-1.47&&p>1.6;
      const col=cold?'#e2e4e3':planks[(i*7+st.index*3)%planks.length],mat=cold?M.snow:M.plank;
      if(lod){slat(s,b,-1.67,1.67,0,.43,col,mat);continue;}
      const h=.026+.019*sin(i*7.74),w=1.67;
      const first=m.w.length,code=64.2+2*(i%32);
      slat(s+.025,b-.025,-w,w,h,.241,i===n-3&&!cold?'#b7906a':col,mat);
      // 木纹跟着弯桥的每片踏板。人常走在中间，护栏根和旧钉旁留褐色积漆。
      if(!cold){
        for(let a=0;a<6;a++)m.w[first+a]=-code-(a===1||a===2||a===4?.994:.006);
        const x=p+.047*cos(i*3.617),r=.641+.486*cos(i*1.32),wear=st.flat&&i===n-1?.003:.01;
        const c=hue(col,1.095);
        for(const v of sides){
          const q=.128*sin(i*1.73);
          m.tri(coord(x-.013,v*.923+q,h+wear),coord(x+.063,v*.79+q,h+wear),coord(x,v*.77-r*v,h+wear),c,M.flat);
        }
      }
      for(const [a,d,f,g] of [[s+.004,s+.026,h-.053,h],[b-.026,b-.004,h,h-.053]])
        m.quad(coord(a,-w,f),coord(d,-w,g),coord(d,w,g),coord(a,w,f),hue(col,.9),mat);
      slat(s,b,-w,w,h-.061,.071,shadow,M.flat,false);
      for(const side of sides){
        const t=1.28*side;
        if(!cold){
          head(p,t,h-.042,h+.021,.052,.036,'#61554a',M.metal,5);
          if((i+side)%4===0){
            const y=1.14*side;
            m.tri(coord(p-.079,y,h+.003),coord(p-.055,y,h+.003),coord(p-.045,y*.45,h+.003),'#725037',M.flat);
          }
        }
      }
    }
    // 贴着两条板边起弦。受力斜杆逐跨交错，侧面能看出板、楔、梁、横担和斜撑之间的关系。
    for(const side of sides){
      const w=1.58*side,edge=side*1.245;
      for(let i=0;i<=count;i++){
        const s=start+space*i;
        if(st.flat&&i<count){
          // 海边缓坡下用吃水的实桩。潮痕沿同一条水准线，不跟着桥板爬坡。
          const floor=T.bridge(st,s).z-st.z;
          if(lod){
            if(i%2===0)B([s,edge,-1.677-floor],[s,edge,-.224],.294,old);
          }else{
            if(side===1)B([s,-1.707,-.585],[s,1.707,-.585],.155,walnut,M.plank,.153,4,true);
            B([s,edge,-1.919-floor],[s,edge,-.471-floor],.235,old,M.plank,.222,7);
            B([s,edge,-.471-floor],[s,edge,.104-floor],.222,'#52655b',M.metal,.219,7);
            B([s,edge,.104-floor],[s,edge,-.474],.219,old,M.plank,.178,7);
            if(floor>1.075)B([s,edge,-1.092],[s,edge,-.782],.23,iron,M.metal,.227,7);
            if(i&&floor>1.62){
              B([s,edge,max(-2.233,-floor)],[s-space*.779,edge,-.322],.11,wood);
              B([s,edge,max(-2.233,-floor)],[s+space*.742,edge,-.322],.113,wood);
            }
          }
        }else if(!lod&&i!==count){
          if(side===1)B([s,-1.707,-.6],[s,1.707,-.6],.156,walnut,M.plank,.156,4,true);
          if(i>0){
            const low=-1.79-2.17*(1-sin(PI*s/L));
            B([s,edge,-.42],[s,edge,low],.11,old,M.plank,.139);
            B([s-space,edge,-.485],[s,edge,low],.132,walnut);
            B([s,edge,low],[s+space-.155,edge,-.45],.13,wood);
            head(s,edge,low-.096,low+.25,.145,.15,iron,M.metal,6);
          }
        }
        if(i>0){
          // 远模顺着内弯补一段，避免一条直栏杆抄近路，吃进行人净宽。
          const a=s-space,d=lod?(Math.cos(T.bridge(st,s).yaw-T.bridge(st,a).yaw)<.987?2:1):4;
          for(let j=0;j<d;j++){
            const u=a+j*space/d,v=min(L-.135,a+(j+1)*space/d);
            B([u,w,2.43],[v,w,2.43],.124,paint);
            if(lod)continue;
            B([u,edge,-.32],[v,edge,-.32],.184,walnut);
            B([u,w,.198],[v,w,.198],.118,walnut);
            B([u,w,2.587],[v,w,2.587],.059,wood);
            const ropeHeight=k=>1.827-.46*sin(k*PI/d);
            B([u,w,ropeHeight(j)],[v,w,ropeHeight(j+1)],.04,rope,M.flat,.04,5);
          }
        }
        if(!i&&st.key==='home')continue;
        if(i===count)continue;
        const height=i===0?3.42:2.85;
        B([s,w,-.72],[s,w,height],.173,walnut,M.plank,.14,4,true);
        if(lod)continue;
        head(s,w,-.67,.32,.176,.187,iron);
        head(s,w,.321,.413,.19,.183,bronze);
        head(s,w,2.676,height,.147,.183,bronze);
        head(s,w,height,height+.116,.181,.106,rim);
      }
    }
    entrance(m,st,lod,walnut,paint,silk);
    return m;
  }
  P.TIDE_BRIDGE={make,lamps};
  (P.geometryModules||={}).tideBridge=build_tideBridge;
})();
