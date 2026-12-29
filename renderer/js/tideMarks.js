// 潮线沿轨工具。远处先辨认外形和警示色；近处再看检修梯、拍锤、吃水印和枕挡缓冲筒。
(function tideMarks(){
  'use strict';
  const P=window.PP,G=P.g3,M=G.MAT,K=2.83/1.155;
  const {cos,sin,PI}=Math,T=2*PI,signs=[-1,1];
  const iron='#414b50',black='#2e393e',zinc='#6f807e',patina='#496e6c',light='#ffd278';
  const rust='#885341',red='#994f3c',wood='#886049',oak='#bb8b61',brass='#946849',rim='#b08f68';
  function mesh(kind,side,lod=0){
    const m=new G.Mesh(),d=side<0?-1:1,low=!!lod;
    const box=(x,y,z,X,Y,Z,c,k=M.metal)=>m.box(x,y,z,X,Y,Z,c,k);
    const beam=(a,b,r,c=iron,n=4,k=M.metal)=>m.stem(a,b,r,r,c,k,n);
    // 旋成件默认围绕垂线。信号透镜和止动筒沿 x 轴，半径仍以水平格表示。
    function spin(x,y,z,rows,n=8,sight=false){
      const p=(i,row)=>sight?[x+row[0],y+cos(i*T/n)*row[1],z+K*sin(i*T/n)*row[1]]:
        [x+cos(i*T/n)*row[1],y+sin(i*T/n)*row[1],z+row[0]];
      for(let i=0;i<n;i++)for(let j=0;j<rows.length-1;j++){
        const a=rows[j],b=rows[j+1],c=a[2],k=a[3]??M.metal;
        const A=p(i,a),B=p(i+1,a),C=p(i+1,b),D=p(i,b);
        // 车窗会从信号灯旁经过。铸壳按圆周传法线，前端的玻璃、
        // 检修压圈和尾盖各自收边，不把透镜和折角磨成一个光球。
        if(sight&&!low&&kind==='entry'&&a[1]&&b[1]){
          const dx=b[0]-a[0],dr=a[1]-b[1],l=Math.hypot(dx,dr);
          const normal=v=>[dr/l,dx*cos(v*T/n)/l,dx*sin(v*T/n)/l];
          const u=normal(i),v=normal(i+1);
          m.triN(A,B,C,u,v,v,c,c,c,k);
          m.triN(A,C,D,u,v,u,c,c,c,k);
        }else if(!b[1])m.tri(A,B,C,c,k);
        else if(!a[1])m.tri(A,C,D,c,k);
        else m.quad(A,B,C,D,c,k);
      }
    }
    function wash(r,n){
      for(let i=0;i<16;i++){
        const a=T*i/16,h=.087+.19*(.5+.5*sin(7*i));
        const p=(t,q,z)=>[q*cos(a+t),q*sin(a+t),z];
        const edge=t=>(r-.003)*cos(PI/n)/cos((a+t+T)%(T/n)-PI/n);
        m.tri(p(-.221,edge(-.221),-.371),p(.159,edge(.159),-.302),p(.018,r+.017,h),i%3?'#536755':'#6e7557',M.moss);
        if(i%3===0)m.tri(p(.021,edge(.021),-.04),p(.097,r+.046,.038),p(.134,edge(.134),.091),'#cec29e',M.stone);
      }
    }
    if(kind==='entry'){
      if(low){
        spin(0,0,0,[[-1.79,.42,iron],[1.18,.4,patina],[6.396,.16,iron],[8.677,.411,iron],[9.137,0]],6);
        spin(0,0,7.374,[[-.537,0,light,M.glow],[-.458,.367,rim],[-.418,.449,black],[.317,.473,iron],[.409,0]],7,true);
        box(-.661,-.441,8.393,.309,.441,8.667,black);
        box(.226,-.481,5.893,.529,.481,6.714,iron);
        const y=-d*.485;
        m.quad([.329,y,6.016],[.501,y,6.016],[.501,y,6.52],[.329,y,6.52],light,M.glow);
      }else{
        spin(0,0,0,[[-2.86,.437,'#414d49',M.rock],[-.422,.431,'#475d56',M.stone],
          [.266,.429,'#858773',M.stone],[1.193,.39,iron],[1.379,.449,zinc],[1.571,.449,iron],
          [1.601,.312,patina],[2.089,.25,iron],[2.19,.234,zinc],[2.333,.198,iron],
          [5.096,.145,brass],[5.331,.23,iron],[6.511,.246,iron],[6.525,0]],9);
        wash(.43,9);
        for(let j=0;j<6;j++){
          const a=T*j/6,q=r=>[r*cos(a),r*sin(a)];
          beam([...q(.199),2.236],[...q(.148),5.027],.022,patina);
        }
        // 面向来车的一面是带压圈的凸面玻璃，背板留检修铰耳。弧形遮檐只盖上半圈。
        const z=7.374;
        spin(0,0,z,[[-.542,0,'#ffe9b3',M.glow],[-.513,.185,light,M.glow],[-.451,.365,'#d08e39',M.glow],
          [-.423,.398,rim],[-.445,.42,brass],[-.417,.487,black],[-.36,.512,zinc],[-.274,.514,iron],
          [.263,.496,zinc],[.309,.512,patina],[.423,.339,iron],[.449,0]],24,true);
        const edge=(a,x,r)=>[x,r*cos(a),z+r*K*sin(a)];
        // 半圆遮檐与外壳第八圈共用十二条边，低视线下也不会互相切出锯齿。
        for(let i=0;i<12;i++){
          const a=PI*i/12,b=PI*(i+1)/12,t=a=>-.586-.32*sin(a);
          m.quad(edge(a,-.274,.514),edge(b,-.274,.514),edge(b,t(b),.556),edge(a,t(a),.556),black,M.metal);
          beam(edge(a,t(a),.556),edge(b,t(b),.556),.029,patina);
        }
        for(let i=0;i<8;i++){
          const a=T*i/8;
          beam(edge(a,-.438,.455),edge(a,-.479,.455),.026,rim,5);
        }
        // 后盖有两枚铸耳和锁舌，沿梯上来能打开。凸缘只在下沿留两道雨痕。
        for(const s of signs){
          box(.335,.234*s-.041,7.181,.435,.234*s+.041,7.565,patina);
          beam([.421,.234*s,7.148],[.421,.234*s,7.592],.026,s>0?zinc:brass,6);
          const a=-PI*.5+s*.492;
          m.tri(edge(a-.046,.259,.497),edge(a+.041,.259,.497),edge(a,.035,.506),'#395250',M.metal);
        }
        box(-.157,-.108,8.54,.113,.119,8.762,patina);
        spin(-.037,0,8.711,[[0,.136,iron],[.24,.091,brass],[.462,0]],7);
        // 朝向线路的小侧窗让离站者也能辨出灯是否亮着。
        // 检修信号的侧灯罩，雨盖上出檐、下缘倒角，焦点留给透光窗。
        const sill=[[.331,6.61],[.365,6.738],[.53,6.738],[.581,6.61],
          [.551,6.025],[.5,5.886],[.379,5.886],[.333,5.961]];
        const panel=(i,s)=>[sill[i%8][0],s*.494,sill[i%8][1]];
        for(let i=0;i<8;i++){
          m.quad(panel(i,-1),panel(i,1),panel(i+1,1),panel(i+1,-1),i===1?zinc:i===2?patina:iron,M.metal);
          for(const s of signs)m.tri([.433,s*.494,6.33],panel(i,s),panel(i+1,s),iron,M.metal);
        }
        const y=d*-.509;
        box(.369,y-.024,6.016,.519,y+.024,6.522,light,M.glow);
        beam([0,0,5.456],[.427,0,6.179],.069,zinc,5);
        // 转到背面可以沿整架短梯检查透镜，梯脚落在铸铁圈上。
        for(const v of signs){
          const y=v*.197;
          beam([.511,y,1.341],[.511,y,7.066],.039,iron,5);
          beam([.511,y,7.043],[.376,y,7.106],.037,iron,5);
          for(const z of [1.434,3.921,5.467])beam([.037,.421*y,z],[.512,y,z],.038,zinc);
        }
        for(let i=0;i<7;i++)beam([.504,-.201,1.896+.714*i],[.504,.201,1.896+.714*i],.029,i%2?zinc:brass);
      }
    }else if(kind==='sound'){
      if(low){
        spin(0,0,0,[[-1.477,.744,iron],[.511,.839,red],[1.687,.389,iron],[1.84,0]],6);
        for(const a of signs)box(-.081,a*.291-.078,1.356,.08,a*.291+.079,5.831,iron);
        spin(0,0,0,[[3.27,.328,brass],[5.05,.112,patina],[5.81,.416,patina],[6.674,0]],6);
        beam([0,0,5.977],[0,0,8.084],.067,iron);
      }else{
        // 钟筒浮在海面，浮力筒有足够吃水，水线在深浅两色的交界上。
        spin(0,0,0,[[-1.617,.502,iron],[-.81,.878,black],[-.337,.932,'#4b5148'],[.183,.937,red],
          [.618,.924,rust],[.787,.877,zinc],[.843,.832,patina],[1.536,.631,iron],[1.666,.599,zinc],[1.682,0]],12);
        wash(.936,12);
        for(let i=0;i<4;i++){
          const a=T*i/4+.773,p=(r,h)=>[cos(a)*r,sin(a)*r,h];
          beam(p(.579,1.646),p(.444,5.691),.066,iron,5);
          beam(p(.561,1.762),p(.541,2.122),.091,brass,5);
          beam(p(.433,5.469),p(.119,5.62),.054,zinc,5);
          beam(p(.776,.968),p(.593,1.567),.021,rim,4);
          beam(p(.552,1.989),p(.373,1.627),.034,rust,5);
          beam(p(.461,5.044),p(.571,5.509),.026,brass,5);
        }
        spin(0,0,0,[[3.539,.191,patina],[3.214,.328,brass],[3.062,.374,rim],[3.192,.427,brass],
          [3.411,.342,brass],[3.856,.278,patina],[4.412,.258,brass],[4.681,.199,rim],[4.716,0]],11);
        beam([-.362,-.354,5.54],[.362,.354,5.54],.094,iron,5);
        beam([0,0,4.662],[0,0,5.743],.083,iron,5);
        beam([0,0,4.711],[.089,-.036,2.769],.041,iron);
        spin(.092,-.035,2.643,[[-.148,0,zinc],[-.034,.133,iron],[.167,.124,zinc],[.27,0]],7);
        spin(0,0,0,[[5.453,.22,iron],[5.474,.663,brass],[5.581,.684,patina],[6.172,.242,iron],
          [6.254,.141,brass],[6.313,.093,iron],[7.973,.042,rim],[8.094,0]],10);
      }
      // 浮钟的旗上下两片共用一条中缝。固定边埋入实桅，远近保留同一对有风的旗角。
      const p=(s,h)=>{
        const t=s-Math.max(0,s-.663)*(1-Math.abs(h))*.934;
        return [[.024+t*.984,d*t*(.136*sin(t*5.943+h*.446)-.264),
          7.067-.311*t-.109*sin(PI*t)+h*.691*(1-.509*t)],.145*t];
      };
      const count=low?3:8;
      for(let j=0;j<count;j++)for(const h of [-1,0]){
        const a=j/count,b=(j+1)/count,A=p(a,h),B=p(b,h),C=p(b,h+1),F=p(a,h+1);
        m.quad(A[0],B[0],C[0],F[0],j===1&&!low?rim:red,M.cloth);
        let i=m.w.length-6;
        for(const v of [A,B,C,A,C,F])m.w[i++]=v[1];
      }
    }else if(kind==='end'){
      box(-.213,-2.29,2.677,.259,2.29,3.967,low?red:wood,M.plank);
      for(const v of signs){
        const y=v*1.48;
        box(-.352,y-.179,0,1.82,y+.18,.381,iron);
        box(-.11,y-.138,.269,.172,y+.138,3.811,iron);
        beam([1.663,y,.329],[.038,y,3.466],.17,zinc,4);
        if(low)box(-.527,y-.228,2.65,-.218,y+.228,3.833,black);
        else{
          spin(0,y,3.295,[[-.917,0,iron],[-.933,.245,zinc],[-.863,.279,iron],[-.778,.267,black],
            [-.713,.173,zinc],[-.493,.167,iron],[-.44,.223,iron],[-.24,.223,rust],[-.182,.261]],10,true);
          for(const z of [.381,1.88,2.598])box(-.151,y-.164,z,.197,y+.168,z+.161,brass);
          for(const x of [-.18,.314,1.658]){
            for(const s of signs)beam([x,y+.12*s,.324],[x,y+.12*s,.53],.056,rim,6);
          }
          // 扭力销连着背撑与铁枕座，正面的榉木缓冲梁可以换下。
          for(const x of [1.598,.058]){
            const z=x>1?.557:3.37;
            beam([x,y-.252,z],[x,y+.248,z],.102,rust,7);
          }
        }
      }
      box(-.184,-.379,3.924,.181,.374,5.019,iron);
      if(low){
        m.quad([-.191,-.281,4.195],[-.191,-.281,4.813],[-.191,.279,4.813],[-.191,.279,4.195],red,M.flat);
        for(let j=0;j<5;j++){
          const y=-2.109+j*.861;
          m.quad([-.219,y,2.776],[-.219,y+.389,2.776],[-.219,y+.67,3.818],[-.219,y+.28,3.818],'#e4c998',M.flat);
        }
      }
      if(!low){
        box(-.192,-.441,4.957,.192,.446,5.17,brass);
        box(-.211,-.281,4.195,-.179,.279,4.813,red);
        for(const v of signs){
          const y=v*2.107;
          box(-.263,y-.071,2.673,.278,y+.071,3.978,iron);
          for(const h of [2.966,3.699])spin(0,y,h,[[-.32,0,brass],[-.303,.067,zinc],[-.253,.071]],6,true);
        }
        box(-.249,-2.283,2.77,-.214,2.278,3.828,red);
        for(let j=0;j<9;j++){
          const y=-2.22+j*.493;
          m.quad([-.254,y,2.776],[-.254,y+.237,2.776],[-.254,y+.462,3.818],[-.254,y+.224,3.818],'#e4c998',M.flat);
        }
        box(-.217,-.278,4.366,-.204,.278,4.543,'#ffb461',M.glow);
        for(const v of signs)beam([1.448,v*1.48,.448],[.203,-v*1.48,2.693],.048,iron);
      }
    }else throw Error('未知航标 '+kind);
    return m;
  }
  P.TIDEMARKS={mesh};
  (P.geometryModules||={}).tideMarks=tideMarks;
})();
