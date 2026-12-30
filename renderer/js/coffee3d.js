// 咖啡角。默认茶水间和可移动的餐厅家具使用同一台机器与承杯台。
// 平面按城堡的家具比例，立面以柜脚为零点。转向由房间和家具的朝向叠加。
(function loadCoffee3d(){
  'use strict';
  const PP=window.PP,M=PP.g3.MAT,TAU=Math.PI*2;
  const jade='#4a556a', trim='#363845',patina='#998775',wood='#76503b',nut='#503424';
  const ivory='#eed9ba', honey='#c08655',copper='#ab6246',tarnish='#764832',night='#2a2930';
  const metal='#a8b4ad',shine='#ecebd9',coal='#3c4648',clay='#b65136';
  function point(st,x=0,y=0,z=0) {
    const c=Math.cos(st.angle),s=Math.sin(st.angle),k=st.scale||.8;
    return [st.u+(x*c-y*s)*k,st.v+(y*c+x*s)*k,st.z+z];
  }
  function station(pr) {
    if(!pr||pr.do!=='coffee')return null;
    const F=PP.FORT,it=pr.it||F.CAFE;
    if(!it)return null;
    const room=it.room||'living',lv=F.roomLv(room),f=F.frameOf(room);
    const [u,v]=F.toW(f,it.u,it.v);
    return {u,v,z:F.Z[lv],angle:(f?.rot||0)+it.r*Math.PI/2,scale:F.FS,room,lv,id:pr.id};
  }
  // 桌面和手持采用同样的铜胎、氧化暗边及磨亮壶嘴，提起放下不突变成亮黄箍。
  const kettle=Object.freeze({lip:'#ad7147',body:'#ac6040',old:'#774632',bark:'#503629',hem:'#91523c',wear:'#b16f4b'});
  const teaRest=Object.freeze({x:1.571,y:.367,floor:3.787,size:.477,swivel:.719});
  const head=st=>point(st,-.628,.32,5.67);
  const tray=st=>point(st,-.628,.37,3.982);
  const wand=st=>point(st,.66,.516,4.585);
  // 人物肘间正对承杯台，柜沿外侧留出抬手和蒸汽杆旋转的空隙。
  const approaches=[[1.889,-.27],[1.925,.018],[1.976,-.51],[2.071,-.224],[2.066,.156],[2.26,-.232]];
  const standing=(st,d=approaches[0][0],x=approaches[0][1])=>point(st,x,d/st.scale,0);
  function build(t,opts={}) {
    const m=t.m, S=t.s, a=2.83/1.155*S;
    const P=([x,y,z])=>t.q([x,y,z/S]);
    const b=(x,y,z,X,Y,H,c,mat=M.plank)=>t.box(x,y,z/S,X,Y,H/S,c,mat);
    const c=(x,y,z,Z,r,R,col,mt=M.metal,n=12,cap=true)=>t.cyl(x,y,z/S,Z/S,r,R,col,mt,n,cap);
    const ball=(x,y,z,r,h,col,mt=M.metal)=>t.ball(x,y,z/S,r,h/S,col,mt,5,9);
    const rod=(p,q,r,col,mt=M.metal,R=r,n=6)=>m.stem(P(p),P(q),r*S,R*S,col,mt,n);
    const panel=(p,q,v,w,col,mat=M.metal)=>m.quad(P(p),P(q),P(v),P(w),col,mat);
    const tri=(p,q,v,col,mat=M.metal)=>m.tri(P(p),P(q),P(v),col,mat);
    const round=(x,y,z,r,col,mat=M.metal,n=16)=>t.disc(x,y,z/S,r,'v',col,mat,n);
    const path=(pts,r,col,mt=M.metal,n=6)=>{for(let k=1;k<pts.length;k++)rod(pts[k-1],pts[k],r,col,mt,r,n);};
    const arc=(x,y,z,r,from,to,n=12)=>Array.from({length:n+1},(_,j)=>{
      const q=from+(to-from)*j/n;return [x+r*Math.cos(q),y,z+a*r*Math.sin(q)];
    });
    // 水平截面有四段小圆角，转角间是珐琅金属的平整侧板。
    function casing(x,y,w,d,z,Z,r,col,mat=M.metal,n=3) {
      const N=(n+1)*4;
      const edge=(i,h)=>{
        i%=N;const q=Math.floor(i/(n+1)),u=(q+i%(n+1)/n)*Math.PI*.5;
        return [x+(q===0||q===3?w:-w)+Math.cos(u)*r-Math.sign(q===0||q===3?1:-1)*r,
                y+(q<=1?d-r:r-d)+Math.sin(u)*r,h];
      };
      for(let i=0;i<N;i++){
        const A=edge(i,z),B=edge(i+1,z),C=edge(i+1,Z),D=edge(i,Z);
        panel(A,B,C,D,col,mat);tri([x,y,Z],D,C,col,mat);tri([x,y,z],B,A,col,mat);
      }
    }
    function cabinet(){
      for(const x of [-2.046,2.046])for(const y of [-.84,.84]){
        c(x,y,0,.172,.118,.126,tarnish);c(x,y,.172,.716,.126,.163,nut,M.plank,8);
        c(x,y,.299,.363,.149,.148,honey);
      }
      casing(0,0,2.26,.99,.491,.695,.12,nut,M.plank);
      casing(0,-.054,2.205,.964,.691,3.241,.116,wood,M.plank);
      casing(0,-.028,2.277,1.027,3.205,3.415,.121,nut,M.plank);
      casing(0,0,2.323,1.051,3.412,3.517,.123,honey);
      casing(0,0,2.37,1.084,3.514,3.71,.138,'#d6b995',M.stone,5);
      for(const s of [-1,1]){
        const x=s*1.068;
        b(x-.98,.917,.778,x+.98,.986,3.097,'#875339');
        b(x-.862,.981,.954,x+.862,.997,2.918,nut);
        for(let j=0;j<11;j++){
          const u=x+(j-5)*.149;
          b(u-.066,.996,1.02,u+.065,1.016,2.861,j%2?'#975536':'#8b502f');
        }
        const u=x-.712*s;
        rod([u,.976,2.454],[u,1.09,2.454],.041,tarnish,M.metal,.049);
        ball(u,1.09,2.454,.094,.164,honey);
        for(const z of [1.118,2.731])b(2.097*s-.049,.966,z,2.097*s+.049,1.004,z+.223,tarnish,M.metal);
        for(let i=0;i<2;i++){
          const yy=(i?-.634:.644);
          b(s*2.205-.025,yy-.078,.773,s*2.205+.025,yy+.078,3.113,'#885331');
        }
      }
    }
    // 木架托住陶胎，曲颈铜釜靠手柄加压。取代原来的电灯、指针和整块直角箱体。
    function machine(){
      const x=-.628,Y=-.365,cherry='#72402c',bark='#553727',band='#8a5236',clay='#a96749',rim='#bd8757';
      const station=(q,p,z,h,r,R,col,mat=M.metal)=>c(q,p,z,h,r,R,col,mat,22);
      // 机脚和沥水盘，前沿留给人手，出水口与奶缸的握点保持原位。
      casing(x,-.043,1.106,.857,3.71,3.825,.19,bark,M.plank);
      casing(x,.232,1.095,.593,3.807,3.93,.131,band);
      casing(x,.303,1.031,.461,3.919,3.957,.096,night);
      for(let i=-7;i<=7;i++){
        const y=.725-.054*(i/7)**4;
        b(x+i*.129-.048,-.114,3.954,x+i*.129+.047,y,3.982,i%2?'#976e51':'#b78c62',M.metal);
      }
      // 圆腹热罐与收分的肩。蓝灰陶釉能从柜台后面的胡桃木上分开。
      const steps=[[3.79,.523,bark],[4.034,.603,band],[4.12,.638,rim],[4.23,.582,band],
        [4.342,.562,trim],[4.61,.598,jade],[5.413,.628,jade],[5.584,.58,trim],
        [5.72,.554,band],[5.846,.601,copper],[5.994,.602,clay],[6.56,.614,clay],
        [6.84,.579,copper],[7.026,.586,band],[7.12,.614,rim],[7.182,.614,band],
        [7.313,.575,clay],[7.489,.487,copper],[7.615,.343,clay],[7.713,.182,rim],
        [7.765,.137,band],[7.914,.104,bark]];
      for(let i=1;i<steps.length;i++){
        const [z,r]=steps[i-1],[Z,R,col]=steps[i];station(x,Y,z,Z,r,R,col);
      }
      ball(x,Y,7.956,.109,.152,nut,M.plank);
      // 梁头与左右旋木支柱，立面可读出每根梁怎样托住压柄。
      for(const d of [-1,1]){
        const px=x+d*.919;
        for(const [z,Z,r,R,col] of [[3.829,4.211,.181,.133,cherry],[4.21,4.295,.146,.143,rim],
          [4.293,4.521,.14,.083,cherry],[4.52,5.694,.091,.104,bark],[5.687,5.813,.12,.147,band],
          [5.811,6.456,.144,.126,cherry],[6.45,6.641,.177,.163,rim],[6.637,6.874,.153,.094,cherry]]){
            c(px,Y,z,Z,r,R,col,M.plank,10);
          }
        ball(px,Y,6.913,.105,.188,nut,M.plank);
        const pts=arc(x,.009,5.437,.889,d>0?.121:Math.PI-.121,d>0?.943:Math.PI-.943,8);
        path(pts,.05,cherry,M.plank,7);
        path([[px,Y,6.429],[px,.044,6.487],[x+d*.672,.185,6.934],[x+d*.397,.193,7.14]],.056,band);
        // 卷须形手阀，无现代指示灯。
        const ax=x+d*.808;
        rod([ax,Y,6.149],[ax,.064,6.146],.071,copper);
        path(arc(ax,.125,6.15,.157,0,TAU,16),.021,bark,M.plank,5);
        for(let j=0;j<4;j++)rod([ax,.12,6.15],[ax+.151*Math.cos(j*Math.PI/2),.125,6.15+.151*a*Math.sin(j*Math.PI/2)],.021,rim);
        round(ax,.145,6.15,.061,rim);
        const linePts=[[x+d*.351,-.106,6.816],[x+d*.516,.001,6.653],[x+d*.637,.102,6.395],[x+d*.83,.13,5.814]];
        path(linePts,.051,copper);
      }
      // 分水头上方是手压杠杆和陶瓷握把，侧面接通原有打奶管。
      station(x,.32,5.67,5.775,.275,.273,metal);
      station(x,.32,5.771,5.845,.329,.331,rim);
      station(x,.32,5.835,6.14,.322,.211,band);
      station(x,.32,6.14,6.317,.213,.131,copper);
      station(x,.32,6.31,6.562,.117,.113,metal);
      rod([x,.15,6.492],[x,.509,6.492],.158,band,M.metal,.135,14);
      round(x,.519,6.492,.112,rim,M.metal,15);
      round(x,.532,6.492,.061,night,M.metal,12);
      rod([x,.447,6.51],[x-.468,.534,7.236],.044,coal,M.metal,.035,9);
      rod([x-.436,.523,7.191],[x-.76,.56,7.631],.088,bark,M.plank,.079,11);
      ball(x-.735,.553,7.594,.083,.142,cherry,M.plank);
      for(const d of [-1,1]){
        const px=x+d*.82;
        rod([px,-.31,5.841],[px,.187,5.841],.065,copper);
        ball(px,.19,5.84,.087,.158,rim);
      }
      path([[.192,.19,5.84],[.192,.19,5.375],[.473,.388,5.25],[.651,.507,4.913],[.66,.516,4.655]],.043,metal);
      c(.66,.516,4.585,4.691,.053,.07,coal,M.metal);
      rod([.242,.224,5.351],[.449,.366,5.272],.071,night);
      path([[-1.448,.189,5.84],[-1.469,.222,5.434],[-1.572,.521,5.395],[-1.577,.533,5.183]],.044,metal);
      c(-1.577,.533,5.083,5.237,.063,.061,honey,M.metal,9);
    }
    function tea(){
      // 茶壶仍单独可用，不与咖啡杯共用拾取号。
      const pk=m.pick;if(opts.teaPK)m.pk(opts.teaPK);
      // 放回台面的铜壶与手中同一轮廓。横向用家具单位，竖向和手里一样按真实高度计算。
      const {x,y,size:k,swivel,floor}=teaRest,d=k/a,base=floor+.534*k;
      const {lip,body:brick,old,bark,hem,wear}=kettle;
      if(!opts.kettleOnly){
        // 手缝布垫，壶底留下圆形热痕，边沿和靠窗处略褪色。
        casing(x,y,.531,.434,3.71,3.761,.09,'#503e36',M.cloth);
        casing(x,y,.52,.426,3.758,3.787,.087,'#7a5f52',M.cloth);
        for(const r of [.529,.571]){
          const p=Array.from({length:29},(_,i)=>[x+r*d*Math.cos(TAU*i/28),y+r*d*Math.sin(TAU*i/28),3.787]);
          path(p,.0052,r<.55?'#594033':'#967057',M.cloth,4);
        }
        for(const sign of [-1,1])for(const side of [false,true]){
          const span=side?.353:.437,w=side?.478:.386;
          const point=i=>side?[x+sign*w,y+i,3.787]:[x+i,y+sign*w,3.787];
          for(let i=0;i<8;i++){
            const b=-span+i*span/4;
            rod(point(b),point(b+span*.152),.0056,i%3?'#cb9e69':'#b48b63',M.cloth,.0054,4);
          }
        }
      }
      if(opts.kettleOnly||!opts.teaPK){
        const C=Math.cos(swivel),D=Math.sin(swivel);
        const q=([u,v,w])=>[x+(u*C+w*D)*d,y+(u*D-w*C)*d,base+v*k];
        const seg=(p,e,s,S,col,mat=M.metal,n=10)=>rod(q(p),q(e),s*d,col,mat,S*d,n);
        const bead=(p,s,h,col,mat=M.metal)=>ball(...q(p),s*d,h*k,col,mat);
        const bowl=[[-.534,.423],[-.512,.496,old],[-.407,.617,old],[-.308,.679,brick],
          [-.171,.699,brick],[-.154,.725,hem],[-.135,.703,hem],[-.109,.705,brick],[-.092,.714,wear],
          [-.082,.7,brick],[.122,.66,brick],[.298,.568,brick],[.353,.473,wear],
          [.365,.474,hem],[.379,.433,old],[.408,.416,old],[.42,.446,lip],
          [.441,.416,hem],[.481,.363,brick],[.55,.223,brick],[.555,.065,brick]];
        for(let i=1;i<bowl.length;i++){
          const [z,R]=bowl[i-1],[Z,R1,col]=bowl[i];
          c(x,y,base+z*k,base+Z*k,R*d,R1*d,col,M.metal,24,i===bowl.length-1);
        }
        seg([0,.539,0],[0,.654,0],.069,.069,bark,M.plank);
        bead([0,.666,0],.136,.076,bark,M.plank);
        const mouth=[[-.491,-.117,0],[-.76,-.065,0],[-.881,.053,0],[-.948,.296,0],[-1.009,.478,0],[-1.157,.575,0]];
        const width=[.217,.177,.137,.119,.101,.117];
        for(let i=1;i<mouth.length;i++)seg(mouth[i-1],mouth[i],width[i-1],width[i],brick);
        seg([-1.105,.542,0],mouth.at(-1),.127,.127,lip);
        seg(mouth.at(-1),[-1.17,.58,0],.083,.003,bark);
        const h=(b,z)=>[b*Math.sin(.701),.061+b*Math.cos(.701),z];
        for(const j of [-1,1]){
          seg([0,.061,j*.615],[0,.061,j*.788],.087,.087,bark);
          bead([0,.064,j*.782],.094,.094,wear);
          const arc=[[0,.788],[.39,.816],[.74,.759],[1.563,.674],[1.655,.576],[1.689,.487]];
          path(arc.map(([b,v])=>q(h(b,v*j))),.047*d,bark,M.metal,8);
          seg(h(1.689,.426*j),h(1.689,.492*j),.091,.091,lip);
        }
        seg(h(1.689,-.492),h(1.689,.492),.082,.082,bark,M.plank,12);
        for(let i=-2;i<=2;i++)bead([.671*Math.sin(.275*i),.094,-.67*Math.cos(.275*i)],.035,i?.069:.101,old);
      }
      m.pk(pk);
      if(opts.kettleOnly)return;
      // 靠墙的三罐咖啡豆，标签从花蜜色到可可色。
      for(let j=0;j<3;j++){
        const X=.812+j*.535,Y=-.603,Z=4.74+(j%2)*.21;
        c(X,Y,3.711,Z,.242,.232,[patina,jade,trim][j],M.metal,12);
        c(X,Y,Z-.096,Z+.067,.249,.242,honey,M.metal,12);
        c(X,Y,Z+.067,Z+.141,.102,.086,nut,M.plank,8);
        round(X,Y+.24,4.221,.148,ivory,M.flat);
        const ink=['#c7873c','#814832','#522e26'][j];
        round(X,Y+.249,4.221,.111,ink,M.flat);
        path([[X+.067,Y+.264,4.349],[X+.015,Y+.265,4.272],[X+.005,Y+.265,4.153],[X-.069,Y+.264,4.073]],.009,ivory,M.flat,4);
      }
    }
    if(!opts.kettleOnly){cabinet();machine();}
    tea();
  }
  PP.COFFEE3D={station,point,head,tray,wand,standing,approaches,build,teaRest,kettle};
  (window.PP.geometryModules ||= {}).coffee3d=loadCoffee3d;
})();
