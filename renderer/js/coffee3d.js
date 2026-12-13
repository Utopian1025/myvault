// 咖啡角。默认茶水间和可移动的餐厅家具使用同一台机器与承杯台。
// 平面按城堡的家具比例，立面以柜脚为零点。转向由房间和家具的朝向叠加。
(function loadCoffee3d(){
  'use strict';
  const PP=window.PP,M=PP.g3.MAT,TAU=Math.PI*2;
  const jade='#215e59', trim='#124445',patina='#60978a',wood='#6e3d2a',nut='#4d2c25';
  const ivory='#f8e6c5', honey='#dfa359',copper='#b66035',tarnish='#90522f',night='#222c34';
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
  const head=st=>point(st,-.628,.32,5.67);
  const tray=st=>point(st,-.628,.37,3.982);
  const wand=st=>point(st,.66,.516,4.585);
  const standing=(st,d=2.55,x=0)=>point(st,x,d/st.scale,0);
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
    function controls(){
      // 压力表的针与盘面玻璃独立，短刻度沿弧线排布。
      const x=-.623,h=6.623,y=.312;
      rod([x,.218,h],[x,y+.036,h],.264,trim,M.metal,.254,24);
      round(x,y+.054,h,.239,honey,M.metal,28);
      round(x,y+.067,h,.196,ivory,M.flat,28);
      for(let i=0;i<=10;i++){
        const a0=(i/10*1.44-.22)*Math.PI;
        const tick=r=>[x+r*Math.cos(a0),y+.085,h+r*Math.sin(a0)*a];
        rod(tick(i%5?.138:.112),tick(.171),.0085,i<3?clay:night,M.flat,.008,4);
      }
      rod([x,y+.097,h],[x+.053,y+.097,h+.233],.011,clay,M.flat,.006,5);
      round(x,y+.109,h,.03,coal,M.flat,9);
      for(const sx of [-1,1]){
        const X=x+sx*.697;
        rod([X,.18,h],[X,.316,h],.166,trim,M.metal,.193,14);
        rod([X,.309,h],[X,.371,h],.168,honey,M.metal,.169,16);
        for(let j=0;j<9;j++){
          const t=j*TAU/9;
          rod([X,.34,h],[X+.098*Math.cos(t),.51,h+.098*a*Math.sin(t)],.081,nut,M.plank,.047,6);
        }
        round(X,.52,h,.067,copper);round(X,.53,h,.039,honey);
        const bx=x+sx*.383;
        round(bx,.306,h,.067,trim);round(bx,.322,h,.046,sx>0?'#ade7ad':'#ffe7a3',M.glow,9);
      }
    }
    function machine(){
      const x=-.628;
      // 青釉机身、黄铜腰线、杯托与冲煮头。
      casing(x,-.503,1.102,.416,3.726,6.998,.127,trim);
      casing(x,-.483,1.058,.427,4.129,6.355,.123,jade);
      casing(x,-.326,1.147,.598,6.007,7.201,.152,jade);
      casing(x,-.339,1.155,.634,6.048,6.197,.151,honey);
      casing(x,-.326,1.168,.61,7.149,7.301,.141,tarnish);
      casing(x,-.326,1.18,.616,7.265,7.36,.143,metal);
      for(let i=0;i<12;i++)b(x-1.016+i*.168,-.782,7.355,x-.97+i*.168,.116,7.381,coal,M.metal);
      for(const s of [-1,1]){
        const X=x+s*1.016;
        for(const y of [.16,-.81])rod([X,y,7.36],[X,y,7.673],.026,honey);
        rod([X,.174,7.677],[X,-.869,7.677],.031,honey);
        for(let i=0;i<6;i++){
          const X=x+1.11*s, h=4.79+i*.165;
          b(X-.01,-.691,h,X+.01,-.294,h+.047,night,M.metal);
        }
      }
      rod([x-1.018,-.831,7.676],[x+1.018,-.831,7.676],.031,honey);
      casing(x,-.062,1.116,.857,3.71,3.845,.146,jade);
      casing(x,.232,1.095,.593,3.816,3.93,.117,metal);
      casing(x,.303,1.031,.461,3.931,3.957,.096,night);
      for(let i=-8;i<=8;i++)b(x+i*.115-.039,-.114,3.954,x+i*.115+.039,.732,3.982,metal,M.metal);
      b(x-.32,-.086,5.741,x+.32,.338,6.018,coal,M.metal);
      c(x,.32,5.815,6.138,.325,.311,tarnish,M.metal,20);
      c(x,.32,5.738,5.825,.339,.334,honey,M.metal,20);
      c(x,.32,5.67,5.753,.279,.267,metal,M.metal,20);
      round(x,.64,5.918,.032,night,M.flat);
      for(const s of [-1,1]){
        const X=x+s*.82;
        rod([X,-.128,5.841],[X,.187,5.841],.076,copper);
        ball(X,.19,5.84,.097,.178,honey);
      }
      path([[.192,.19,5.84],[.192,.19,5.375],[.473,.388,5.25],[.651,.507,4.913],[.66,.516,4.655]],.043,metal);
      c(.66,.516,4.585,4.691,.053,.07,coal,M.metal);
      rod([.242,.224,5.351],[.449,.366,5.272],.071,night);
      path([[-1.448,.189,5.84],[-1.469,.222,5.434],[-1.572,.521,5.395],[-1.577,.533,5.183]],.044,metal);
      c(-1.577,.533,5.083,5.237,.063,.061,honey,M.metal,9);
      controls();
    }
    function tea(){
      // 茶壶仍单独可用，不与咖啡杯共用拾取号。
      const pk=m.pick;if(opts.teaPK)m.pk(opts.teaPK);
      const x=1.571,y=.367;
      casing(x,y,.656,.501,3.71,3.787,.106,'#5e8377',M.cloth);
      c(x,y,3.768,4.098,.295,.422,'#bb6638');c(x,y,4.098,4.461,.423,.34,copper);
      c(x,y,4.46,4.572,.339,.214,copper);c(x,y,4.573,4.713,.255,.137,honey);
      c(x,y,4.691,4.788,.053,.04,nut);ball(x,y,4.8,.078,.115,nut);
      const spout=[[x-.24,y,4.055],[x-.45,y,4.106],[x-.551,y,4.251],[x-.582,y,4.481],[x-.62,y,4.674],[x-.692,y,4.724]];
      for(let i=1;i<spout.length;i++)rod(spout[i-1],spout[i],.144-.019*i,copper,M.metal,.125-.019*i,9);
      path(arc(x,y,4.25,.508,-.22,Math.PI+.22),.039,night,M.metal);
      path(arc(x,y,4.25,.508,1.162,1.968,6),.07,nut,M.plank);
      m.pk(pk);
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
    cabinet();machine();tea();
  }
  PP.COFFEE3D={station,point,head,tray,wand,standing,build};
  (window.PP.geometryModules ||= {}).coffee3d=loadCoffee3d;
})();
