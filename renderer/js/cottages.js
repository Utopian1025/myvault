// 田园屋舍。室内行动空间与工作案由 DEST.workshop 定义，外檐、屋架、山墙和灯具在这里绘制。
// u/v 是地面坐标，一格水平距离相当于 2.45 个高度单位。入口中央始终保留通道。
(function loadCottages() {
  const PP=window.PP, M=PP.g3.MAT;
  const tau=2*Math.PI, oak='#78432e',nut='#513931',honey='#deb361',linen='#ffe4ad',slate='#324b51';
  const colors={
    coffee:['#205950','#d6a460','#58392d'],
    farm:['#a6492d','#eaba66','#76442f'],garden:['#3f7866','#b0c466','#254d45'],
    orchard:['#9c3e37','#f8bc58','#6b3b31'],pasture:['#31565b','#f7d08d','#92442e']
  };
  const sample=(i,j=0)=>{const k=Math.sin(i*245.63+j*179.34)*4821.5;return k-Math.floor(k);};

  // 光芯由 DEST.dyn 根据开关绘制，灯骨和底座一直保留。
  function marker(m,id,x,y,z){
    const [c,rim,frame]=colors[id];
    const cyl=(a,b,r,R,co,mt=M.metal,n=7)=>m.cyl(x,y,z+a,z+b,r,R,co,mt,n);
    const ball=(a,r,R,co)=>m.ball(x,y,z+a,r,R,co,M.metal,4,7);
    const pt=(a,r,h)=>[x+Math.cos(a)*r,y+Math.sin(a)*r,z+h];
    const beam=(a,b,r,col)=>m.stem(a,b,r,r,col,M.metal,4);
    cyl(-.19,.26,.31,.26,'#948274',M.rock);
    cyl(.25,.39,.253,.224,frame);
    if(id==='pasture'){
      cyl(.39,3.19,.198,.145,'#b36639',M.plank,4);
      for(const h of [.65,2.61])cyl(h,h+.26,.214,.204,linen,M.plank,4);
      cyl(1.97,2.09,.177,.173,slate,M.metal,4);
    }else{
      cyl(.38,3.1,.14,.103,frame,M.plank);
      cyl(.42,.61,.19,.16,rim);cyl(.59,1.35,.157,.11,c);
      cyl(2.66,2.81,.133,.15,rim);cyl(2.81,3.23,.14,.222,c);
      if(id==='garden')for(let j=0;j<6;j++){
        const a=j*tau/6;
        m.leaf(pt(a,.105,2.65+j*.075),a,.73,.384,j%2?rim:'#668641',0);
      }
    }
    cyl(3.11,3.26,.171,.33,frame);cyl(3.26,3.36,.333,.32,rim);
    cyl(3.36,4.05,.246,.306,'#635453',M.glass,8);
    for(let j=0;j<6;j++){
      const a=j*tau/6;
      beam(pt(a,.267,3.31),pt(a,.343,4.12),.022,frame);
      if(id==='orchard'){
        const b=a+tau/6;
        beam(pt(a,.285,3.62),pt((a+b)/2,.307,3.86),.014,rim);
        beam(pt(b,.285,3.62),pt((a+b)/2,.307,3.86),.014,rim);
      }
    }
    cyl(4.04,4.16,.36,.39,frame);
    if(id==='garden'){
      for(let j=0;j<6;j++){
        const a=j*tau/6;
        m.quad(pt(a,.004,4.79),pt(a+.58,.41,4.19),pt(a,.523,4.06),pt(a-.58,.41,4.19),j%2?c:'#589069',M.metal);
      }
      ball(4.79,.077,.182,honey);
    }else if(id==='orchard'){
      for(let j=0;j<4;j++)cyl(4.14+j*.156,4.33+j*.156,.457-j*.076,.386-j*.076,j===2?c:rim,M.metal,6);
      ball(4.825,.091,.21,c);
    }else{
      const n=id==='farm'?6:4;
      cyl(4.14,4.25,.53,.523,rim,M.metal,n);
      cyl(4.25,4.32,.553,.426,c,M.metal,n);
      cyl(4.31,4.72,.434,.061,c,M.metal,n);ball(4.733,.072,.175,honey);
    }
  }

  function facade(m,id,opts){
    const {u,v,z,w,d,box,rod,span}=opts;
    const point=(x,y,h)=>[u+x,v+y,z+h];
    const pole=(a,b,r,c,mt=M.plank,n=5)=>m.stem(point(...a),point(...b),r,r,c,mt,n);
    const panel=(a,b,c,f,col,mat=M.plank)=>m.quad(point(...a),point(...b),point(...c),point(...f),col,mat);
    const tri=(a,b,c,col,mat=M.plank)=>m.tri(point(...a),point(...b),point(...c),col,mat);
    const ball=(x,y,h,r,rz,col,mt=M.flat)=>m.ball(u+x,v+y,z+h,r,rz,col,mt,4,7);
    const round=(x,y,h,r,col,mt=M.plank,n=20)=>m.disc(u+x,v+y,z+h,r,'v',col,mt,n);
    const ring=(x,y,h,r,radius,col,n=18)=>{
      const p=a=>[x+Math.cos(a)*r,y,h+2.45*r*Math.sin(a)];
      for(let j=0;j<n;j++)pole(p(tau*j/n),p(tau*(j+1)/n),radius,col,M.metal,5);
    };
    const clip=(s,y,h,left,right,t,b,col,mt=M.plank)=>{
      const x1=left*s,x2=right*s;box(Math.min(x1,x2),y,h,Math.max(x1,x2),t,b,col,mt);
    };
    const pip=(x,y,h,r,col)=>{
      for(let j=0;j<5;j++){
        const p=a=>[x+r*Math.cos(a),y+.035,h+r*2.45*Math.sin(a)];
        const a=tau*j/5;
        tri([x,y,h],p(a-.49),p(a+.49),col,M.cloth);
      }
      round(x,y+.04,h,r*.37,'#ffbc44',M.flat,6);
    };
    // 藤蔓沿承重木梁或檐线垂挂。每片叶有中央折痕，花和果实用不同轮廓。
    function vine(x,y,h,count,seed,grapes=false){
      let prev=[x,y,h];
      for(let j=1;j<=count;j++){
        const a=seed+.93*j,xx=x+.118*Math.sin(a),yy=y+.055*Math.cos(a),hh=h-j*.31;
        const p=[xx,yy,hh];
        pole(prev,p,.019,'#657033',M.flat,4);prev=p;
        const k=.18+.145*sample(seed,j),s=j%2?1:-1;
        const tip=[xx+s*k,yy+.063,hh-.51*k*2.45],mid=[xx+s*k*.47,yy+.114,hh-.16*k*2.45];
        for(const b of [-1,1]){
          const side=[xx+s*k*(.42+.22*b),yy+.055,hh+k*(1.16*b-.31)];
          panel(p,side,tip,mid,b===1?(j%3?'#9db64b':'#768a38'):(j%2?'#486d36':'#567f3e'),M.leaf);
        }
        if(j===count-1&&grapes){
          for(let t=0;t<6;t++)ball(xx+Math.cos(t*2.2)*(.115-.013*t),yy+.092+Math.sin(t*2.2)*.089,hh-.081-t*.122,.087,.21,t%2?'#623d61':'#9c5580',M.flat);
        }else if(!grapes&&(j===2||j>3&&j%4===0))pip(xx,yy+.107,hh,.135,j===2?'#ff996c':'#ffd977');
      }
    }
    function lantern(x,y,h,length,tone){
      rod(x,y,h,h+length,.024,.024,nut,M.metal,5);
      rod(x,y,h-.16,h,.29,.068,tone,M.metal,6);
      rod(x,y,h-.26,h-.16,.287,.29,honey,M.metal,6);
      rod(x,y,h-.83,h-.26,.153,.206,'#ffd385',M.glow,6);
      rod(x,y,h-.96,h-.83,.082,.19,tone,M.metal,6);
      for(let j=0;j<4;j++){
        const c=Math.cos(tau*j/4),s=Math.sin(tau*j/4);
        pole([x+c*.163,y+s*.163,h-.84],[x+c*.241,y+s*.241,h-.22],.018,tone,M.metal,4);
      }
    }
    function sill(x,y,pot,leaves){
      box(x-.8,y,3.22,x+.8,y+.458,3.77,pot);
      box(x-.855,y-.02,3.651,x+.855,y+.51,3.816,'#b7814a');
      for(let j=-1;j<=1;j++){
        const a=x+j*.464;
        for(let i=0;i<4;i++)m.leaf(point(a,y+.283,3.81),i*1.57+j,.23+sample(i,j)*.87,.44,i%2?leaves:'#81a851',0);
        pip(a,y+.43,4.18+sample(j)*.28,.142,j?'#ff7d5e':'#ffdfa1');
      }
    }
    if(id==='coffee'){
      // 热带山间的雨棚，深檐散水，抬高的暖色风窗为烘豆散热。门脸以一只
      // 珐琅绿杯为店徽，沿铜皮屋面留出凸肋、滴水线和接缝。
      const dark='#47322d', moss='#255c54', turquoise='#428078',sea='#68a089',sand='#f9dfb2';
      const bronze='#ad6a3c',gold='#f0b868',clay='#be6543';
      const ix=(p,q,t)=>p.map((v,i)=>v+(q[i]-v)*t);
      const band=(a,b,h)=>[[-a,-b,h],[a,-b,h],[a,b,h],[-a,b,h],[-a,-b,h]];
      function hip(bottom,top,n,light=false){
        for(let j=0;j<4;j++){
          const A=bottom[j],B=bottom[j+1],D=top[j],C=top[j+1];
          const N=n-(j%2?2:0);
          const at=(i,t,lift=0)=>{
            const p=ix(ix(A,B,i/N),ix(D,C,i/N),t);
            p[2]+=lift-.34*Math.sin(t*Math.PI);
            return p;
          };
          for(let i=0;i<N;i++){
            for(let row=0;row<3;row++){
              const a=row/3,b=(row+1)/3;
              const tone=light?['#b47547','#c88d5c','#c07c4c']:['#316f6b','#32746b','#3a7770','#3b7c70'];
              panel(at(i,a),at(i+1,a),at(i+1,b),at(i,b),tone[(i+j*2)%tone.length],M.metal);
              if(row)panel(at(i,a,.016),at(i+1,a,.016),at(i+1,a+.022,.016),at(i,a+.022,.016),light?'#925633':moss,M.metal);
              pole(at(i,a,.056),at(i,b,.056),i?.038:.063,i?light?'#d59964':turquoise:light?gold:sea,M.metal,5);
            }
          }
          pole(A,B,.11,dark);pole(at(0,0,.064),at(N,0,.064),.058,light?gold:'#75a690',M.metal);
        }
      }
      hip(band(4.28,3.61,10.81),band(1.96,1.44,14.23),16);
      for(const s of [-1,1]){
        // 每间风窗有独立的木扇和格栅。窗下的檐托各自回接立柱。
        for(let i=0;i<7;i++){
          const x=-1.92+i*.548;
          box(x,Math.min(1.41*s,1.49*s),14.14,x+.536,Math.max(1.41*s,1.49*s),15.83,i%3?'#ffcd82':'#faf1c4',M.glow);
          box(x-.031,1.46*s-.082,14.14,x+.052,1.46*s+.082,15.83,dark);
        }
        for(let i=0;i<5;i++){
          const y=-1.4+i*.566;
          box(s*1.915-.04,y,14.14,s*1.915+.04,y+.556,15.83,'#ffda94',M.glow);
          box(s*1.938-.085,y-.045,14.14,s*1.938+.085,y+.055,15.83,nut);
        }
        for(const e of [14.18,14.88,15.77]){
          box(-2.02,s*1.45-.093,e,2.02,s*1.45+.093,e+.103,oak);
          box(s*1.97-.077,-1.49,e,s*1.97+.077,1.49,e+.128,oak);
        }
        for(const y of [-d,d]){
          pole([s*3.35,y,8.47],[s*4.18,y,10.934],.084,nut);
          pole([s*3.26,y,11.05],[s*4.13,y,10.928],.13,oak);
          box(s*w-.16,y-.159,8.42,s*w+.16,y+.159,8.67,bronze,M.metal);
        }
        for(const y of [-1.78,0,1.78]){
          pole([s*3.91,y,10.85],[s*1.65,y,14.24],.085,nut);
          pole([s*3.217,y,8.633],[s*3.89,y,10.85],.063,oak);
        }
        for(const e of [1.23,2.01,2.8]){
          box(s*w-.135,-d,e,s*w+.135,d,e+.105,oak);
          box(-w,-d-.094,e,w,-d,e+.109,nut);
        }
        // 侧墙的遮雨板，面向侧路也有完整的透气百叶和爬藤。
        for(let i=0;i<2;i++){
          const yy=-1.28+i*2.56;
          box(s*3.365-.048,yy-.775,3.98,s*3.365+.048,yy+.775,8.84,dark);
          for(let j=0;j<10;j++){
            const a=4.14+j*.445;
            panel([s*3.609,yy-.728,a],[s*3.609,yy+.728,a],[s*3.404,yy+.728,a+.442],[s*3.404,yy-.728,a+.442],j%2?moss:turquoise);
          }
          for(const t of [-1,1])box(s*3.51-.133,yy+t*.783-.065,3.924,s*3.51+.133,yy+t*.783+.065,8.8,oak);
          box(s*3.536-.273,yy-.966,3.7,s*3.536+.273,yy+.966,4.044,oak);
          box(s*3.536-.276,yy-.956,8.635,s*3.536+.276,yy+.956,8.953,bronze,M.metal);
        }
        // 深绿窗花，悬挂铜灯，门两侧低矮砖脚。
        sill(s*2.42,d+.06,'#52786b','#80a349');
        vine(s*3.19,d+.32,10.688,s===1?12:8,11+s,true);
        lantern(s*1.72,d+.71,9.061,1.51,bronze);
        pole([s*1.72,d,10.571],[s*1.72,d+.83,10.571],.057,oak);
        for(let j=0;j<4;j++)clip(s,d+.012,j*.47,1.621,3.34,d+.179,j*.47+.431,j%2?'#986448':'#a77151',M.stone);
        for(let i=0;i<3;i++)pole([s*(1.84+i*.528),d+.06,8.55],[s*(1.84+i*.528),d+.51,9.27],.056,oak);
        // 挡雨棚的软边，缝口留在竖框一侧。
        for(let i=0;i<5;i++){
          const x=s*(1.63+i*.336), X=x+s*.335;
          const col=i%2?'#f8d7a1':clay;
          panel([x,d+.145,9.86],[X,d+.145,9.86],[X,d+.866,9.214],[x,d+.866,9.214],col,M.cloth);
          panel([x,d+.866,9.214],[X,d+.866,9.214],[X,d+.867,8.974],[x,d+.867,8.974],col,M.cloth);
          tri([x,d+.867,8.974],[X,d+.867,8.974],[(x+X)/2,d+.866,8.79],col,M.cloth);
        }
      }
      hip(band(2.403,1.963,15.623),band(.943,.281,17.893),10,true);
      box(-.978,-.311,17.876,.978,.311,18.061,dark);
      pole([-1.133,0,18.088],[1.123,0,18.088],.164,bronze,M.metal,8);
      rod(0,0,18.1,19.441,.084,.063,bronze,M.metal);
      ball(0,0,19.365,.174,.401,gold,M.metal);
      for(const s of [-1,1]){
        pole([0,0,19.46],[s*.69,0,20.58],.041,gold,M.metal);
        const blade=[s*.865,.051,20.779],root=[0,0,19.46];
        for(const i of [-1,1])tri(root,[s*(.46+.109*i),-.129,20.137-i*.777],blade,i>0?gold:sand,M.metal);
      }
      // 琥珀招牌在雨棚之上，握把、杯口和两道蒸汽以铜线压出。
      const y=3.594,H=12.353;
      for(const side of [-1,1])pole([side*.63,2.08,13.16],[side*.63,y,12.86],.052,bronze,M.metal);
      round(0,y,H,1.005,dark,M.plank,32);round(0,y+.033,H,.939,moss,M.metal,32);
      ring(0,y+.081,H,.886,.032,honey,32);
      const r=(x,h)=>[x,y+.121,H+h];
      panel(r(-.491,.231),r(.423,.231),r(.302,-.666),r(-.35,-.666),sand,M.flat);
      pole(r(-.491,-.922),r(.438,-.922),.051,gold,M.metal);
      for(let j=0;j<6;j++){
        const handle=i=>r(.366+.225*Math.sin(i*Math.PI/6),-.156+.356*Math.cos(i*Math.PI/6));
        pole(handle(j),handle(j+1),.038,sand,M.metal);
      }
      for(const s of [-1,1])for(let j=0;j<5;j++){
        const steam=i=>r(s*.151+.048*Math.cos(i*1.193),.542+i*.188);
        pole(steam(j),steam(j+1),.023,gold,M.metal);
      }
    }
    if(id==='farm'){
      // 风车轮廓的水平基座，以错缝砖角、木拱券和高处的帆叶错开。
      const clay=['#b6674c','#c37754','#ce875f','#ad6549'];
      for(const s of [-1,1]){
        for(let j=0;j<8;j++){
          const width=.37+(j%2===0?.24:0);
          clip(s,d+.008,j*.425+.058,w-width,w+.165,d+.149,j*.425+.458,clay[(j+(s>0?1:2))%4],M.flat);
          clip(s,d-width,j*.425+.058,w,w+.165,d+.004,j*.425+.458,clay[j%4],M.flat);
        }
        for(let j=0;j<4;j++){
          const h=.04+j*.39;
          clip(s,d-.05,h,1.57,3.12,d+.086,h+.361,j%2?'#d8966b':'#bf7756',M.rock);
        }
        const x=2.39*s;
        sill(x,d+.08,'#754535','#406344');
        span(1.43*s,d+.174,8.19,2.02*s,d+.174,9.64,.124,oak);
        span(1.43*s,d+.176,7.81,.92*s,d+.176,9.45,.088,oak);
        for(let j=0;j<4;j++){
          const p=a=>[s*(1.42+.39*Math.sin(a)),d+.242,8.14+1.44*(1-Math.cos(a))];
          pole(p(j*Math.PI/8),p((j+1)*Math.PI/8),.041,honey);
        }
        pole([x,d,10],[x,d+.59,10],.047,oak);
        lantern(x,d+.447,9.82,.17,nut);
        // 两侧山墙从冷色石脚过渡到交叉木枋。
        for(const y of [-1.31,1.31])clip(s,y-.079,.17,w-.02,w+.096,y+.079,11.08,oak);
        for(const h of [1.35,3.92,8.5,10.78])clip(s,-d,h,w-.025,w+.092,d,h+.241,oak);
        for(const t of [-1,1]){
          span((w+.074)*s,1.39*t,3.98,(w+.074)*s,d*t,8.46,.074,oak);
          span((w+.287)*s,2.57*t,11.22,(w+.287)*s,0,14.59,.073,oak);
        }
        for(let j=0;j<3;j++){
          const y=-1.04+j*.66;
          panel([s*(w+.041),y,4.36],[s*(w+.041),y+.553,4.36],[s*(w+.041),y+.553,8.16],[s*(w+.041),y,8.16],'#485e5b',M.flat);
          for(let i=0;i<4;i++)span(s*(w+.074),y,4.76+i*.901,s*(w+.074),y+.582,4.76+i*.901,.057,clay[0]);
        }
      }
      for(let j=0;j<12;j++){
        const x=-3.57+j*.648;
        for(const s of [-1,1]){
          if(s===1&&Math.abs(x)<1.6)continue;
          pole([x,s*.06,15.21],[x,s*(d+.651),10.92],.039,j%2?'#ab5540':'#bc6246');
        }
      }
      // 磨坊门上的麦穗纹章。
      round(0,d+.29,10.12,.356,nut);ring(0,d+.324,10.12,.348,.032,honey,12);
      for(const s of [-1,1])for(let j=0;j<3;j++)span(0,d+.354,9.64+j*.288,.129*s,d+.354,9.94+j*.288,.035,linen);
    }

    if(id==='garden'){
      // 菜园育苗房，弧形采光顶跨过整间工作室，中央圆窗与棚下苗床共用墨绿漆木。
      const green='#245548',teal='#387966',mint='#79ad88';
      const R=w+.23,top=11.22;
      const curve=(i,a)=>[R*Math.cos(Math.PI*i/14),a,top+5.39*Math.sin(Math.PI*i/14)];
      for(let i=0;i<14;i++){
        const color=i<4?'#82b49a':i<8?'#b4dbc9':'#8db6b5';
        for(const s of [-1,1]){
          const y=s*(d+.16);
          tri([0,y,top],curve(i,y),curve(i+1,y),i%3?teal:green);
          pole(curve(i,s*(d+.269)),curve(i+1,s*(d+.269)),.113,green);
          pole(curve(i,s*(d+.357)),curve(i+1,s*(d+.357)),.031,honey);
        }
        panel(curve(i,-d-.24),curve(i+1,-d-.24),curve(i+1,d+.24),curve(i,d+.24),color,M.glass);
        if(!(i%2))pole(curve(i,-d-.27),curve(i,d+.27),.05,green);
        for(let j=0;j<5;j++){
          const y=-2.33+j*1.165;
          pole(curve(i,y),curve(i+1,y),.043,teal);
        }
      }
      const yy=d+.29;
      round(0,yy,13.58,.983,nut,M.plank,28);
      round(0,yy+.03,13.58,.843,'#b6f3e0',M.glass,28);
      for(const [r,size,col] of [[.943,.065,honey],[.834,.067,green],[.456,.034,mint]])ring(0,yy+.071,13.58,r,size,col,20);
      for(let i=0;i<8;i++){
        const p=(r,a)=>[r*Math.cos(a),yy+.12,13.58+2.45*r*Math.sin(a)],a=i*tau/8;
        pole(p(.166,a),p(.818,a),.025,honey);
        for(const s of [-1,1])pole(p(.474,a),p(.839,a+s*tau/16),.023,green);
      }
      pip(0,yy+.146,13.58,.247,linen);
      for(let i=-1;i<=1;i++){
        const y=i*2.87;
        rod(0,y,16.6,17.643,.076,.024,green,M.metal,6);
        ball(0,y,17.645,.105,.26,honey,M.metal);
      }
      // 波浪檐口随棚布弧度收边，留出进门净高。
      for(let i=0;i<13;i++){
        const x=-3.64+i*.56, t=i%2?linen:'#7dafa0';
        const at=(q,h=0)=>[x+q,d+1.217,10.25+h];
        panel([x,d,11.39],[x+.56,d,11.39],at(.56),at(0),t,M.cloth);
        for(let j=0;j<6;j++){
          const p=k=>at(.56*k/6,-.27-.361*Math.sin(k*Math.PI/6));
          panel(at(.56*j/6),at(.56*(j+1)/6),p(j+1),p(j),t,M.cloth);
        }
      }
      span(-3.645,d+1.19,10.22,3.645,d+1.19,10.22,.055,green);
      for(const s of [-1,1]){
        span(s*3.391,d,8.12,s*3.391,d+1.17,10.12,.062,green);
        lantern(s*1.755,d+.75,9.64,.83,green);
        sill(s*2.39,d+.12,teal,'#65902d');
        for(const y of [-d,0,d]){
          clip(s,y-.052,.15,w-.021,w+.105,y+.052,11.218,green);
          rod((w+.12)*s,y,.16,1.45,.237,.145,teal,M.plank,6);
          rod((w+.12)*s,y,1.29,1.49,.17,.15,honey,M.metal,6);
        }
        for(const h of [1.34,3.85,8.21,10.937])clip(s,-d,h,w-.044,w+.122,d,h+.234,teal);
        for(let i=0;i<6;i++){
          const y=-2.574+i*.866;
          span(s*(w+.14),y,3.89,s*(w+.14),y+.845,5.81,.037,green);
          span(s*(w+.14),y,5.81,s*(w+.14),y+.845,3.89,.037,green);
          span(s*(w+.14),y,5.81,s*(w+.14),y+.845,8.26,.037,green);
          span(s*(w+.14),y,8.26,s*(w+.14),y+.845,5.81,.037,green);
          for(let j=0;j<5;j++){
            const h=4.24+.718*j,dx=s*(w+.161);
            m.leaf(point(dx,y+.216*Math.sin(j*2.484),h),2.3+i,.33,.46,j%2?'#5b8f4a':'#9caf52',0);
          }
        }
        for(let i=0;i<5;i++)vine(s*(3.39-i*.206),d+.557,10.91,i?4+Math.round(7*sample(i,s)):19,i*7+s);
        for(let i=0;i<4;i++)vine(s*(3.11-i*.489),d+.42,11.1+4.976*Math.sin(.385+i*.286),3+Math.floor(sample(i)*5),i*3+s);
        span(1.45*s,d+.186,7.03,1.45*s,d+.186,9.76,.052,mint);
        for(let j=0;j<3;j++)clip(s,d-.04,1.34+j*.94,1.716,3.244,d+.092,1.474+j*.94,teal);
      }
      for(let j=0;j<5;j++)vine(-3.11+j*1.456,-d-.323,11.34,5+j%3,j);
    }

    if(id==='orchard'){
      // 八角蜂蜜亭。底层翘檐覆盖四柱外侧，屋顶分三阶收束，上层以琥珀色小窗透光。
      const gold='#efb14b',fig='#773d3a',amber='#cd7136';
      const poly=(i,r,h)=>{
        const a=tau*(i+.5)/8;
        return [Math.cos(a)*r/.92388,Math.sin(a)*r*.89/.92388,h];
      };
      const rings=[[4.714,11.26,fig],[4.65,11.61,gold],[4.12,11.86,amber],[3.49,12.39,'#bf5726'],
        [2.85,13.28,'#e68537'],[2.3,14.58,'#f4a53c'],[2.35,14.79,fig],[2.04,15.14,gold],
        [1.87,15.03,'#6a3e38'],[1.87,16.53,'#ffcc69'],[2.27,16.67,fig],[2.39,16.99,gold],
        [1.665,17.31,amber],[.724,18.81,'#f5a747'],[.211,20.03,amber]];
      const P=(i,j)=>poly(i,rings[j][0],rings[j][1]);
      for(let i=0;i<8;i++){
        for(let j=0;j<rings.length-1;j++){
          const col=rings[j+1][2];
          panel(P(i,j),P(i+1,j),P(i+1,j+1),P(i,j+1),col,j===8?M.glass:M.flat);
          pole(P(i,j),P(i,j+1),j===8?.078:.045,j===8?nut:j>8?gold:fig);
          if(j===8){
            const mid=(a,b,k)=>a.map((x,l)=>x+(b[l]-x)*k);
            for(let k=1;k<4;k++)pole(mid(P(i,j),P(i+1,j),k/4),mid(P(i,j+1),P(i+1,j+1),k/4),.031,fig);
          }else if(j>1&&j<5){
            // 排瓦，凸出的陶瓦头接住轮廓光。
            for(let k=1;k<7;k++){
              const pt=l=>P(i,l).map((x,b)=>x+(P(i+1,l)[b]-x)*k/7);
              pole(pt(j),pt(j+1),.041,k%3?'#df8843':'#eb9c4b',M.flat,4);
            }
          }
        }
        const [x,y,h]=P(i,0);
        lantern(x*.974,y*.974,h-.294,.401,fig);
        if(i%2===0)vine(x*.952,y*.972,h-.073,7,i,true);
      }
      rod(0,0,19.92,20.73,.217,.108,honey,M.metal,7);
      ball(0,0,20.87,.235,.63,gold,M.metal);
      for(const s of [-1,1]){
        for(const t of [-1,1]){
          const x=s*w,y=t*d;
          rod(x,y,.09,1.02,.311,.267,'#947465',M.rock,7);
          for(const h of [1.02,8.31,10.27])rod(x,y,h,h+.24,.209,.236,gold,M.metal,6);
          span(x,y,8.59,x-s*1.25,y,11.22,.103,fig);
          span(x,y,8.59,x,y-t*1.25,11.22,.103,fig);
        }
        for(const h of [10.35,11.04]){
          span(s*w,-d,h,s*w,d,h,.117,fig);
          span(-w,s*d,h,w,s*d,h,.117,fig);
        }
        for(let j=0;j<8;j++){
          const x=(j*.266+1.56)*s;
          vine(x,d+.193,10.99,3+Math.floor(sample(j,s)*8),s*5+j,j%3===1);
        }
        for(let j=-2;j<=2;j++)vine(s*w,.966*j,11.03,2+Math.floor(sample(j,s)*6),4*j+s,j%2===0);
        lantern(1.57*s,d+.23,9.704,.852,fig);
      }
      // 蜂巢镶板和束绳，位于门洞以上。
      for(let i=-2;i<=2;i++){
        const x=i*.522,h=i%2?11.31:10.57;
        round(x,d+.311,h,.301,i?gold:fig,M.flat,6);
        ring(x,d+.346,h,.301,.026,i?fig:linen,6);
      }
    }
    if(id==='pasture'){
      // 谷仓是纵向折顶，白色收边与红色滑门，前后山墙各有实际的百叶通风口。
      const red='#a84032',chalk='#ffe8ba',indigo='#3b5158';
      const bends=[[0,18.59],[2.87,16.27],[4.06,11.23],[4.47,10.85]];
      for(const s of [-1,1]){
        const pt=(i,y,lift=0)=>[bends[i][0]*s,y,bends[i][1]+lift];
        for(let j=1;j<bends.length;j++){
          for(let i=0;i<10;i++){
            const y=(d+.43)*(i/5-1),Y=y+(d+.43)/5;
            panel(pt(j-1,y),pt(j,y),pt(j,Y),pt(j-1,Y),i%3?'#385563':'#456369',M.metal);
            pole(pt(j-1,y,.045),pt(j,y,.045),.032,'#638080',M.metal,4);
          }
          pole(pt(j,-d-.44),pt(j,d+.44),.076,indigo);
          for(const t of [-1,1]){
            const y=t*d;
            if(j<3)panel(pt(j-1,y),pt(j,y),[bends[j][0]*s,y,11.13],[bends[j-1][0]*s,y,11.13],red);
            pole(pt(j-1,t*(d+.47)),pt(j,t*(d+.47)),.127,chalk);
            pole(pt(j-1,t*(d+.484),.285),pt(j,t*(d+.484),.285),.087,indigo);
          }
        }
        // 侧墙宽木板、包角、闻得到干草的通风格栅。
        for(let j=0;j<12;j++){
          const y=-d+j*d/6;
          clip(s,y,.1,w-.06,w+.049,y+d/6-.022,10.87,j%4?'#aa4431':'#bf5336');
        }
        for(const h of [.06,2.52,8.71,10.91])clip(s,-d,h,w,w+.098,d,h+.284,h<1?'#90796a':chalk);
        for(const t of [-1,1]){
          clip(s,t*1.48-.828,5.12,w+.063,w+.134,t*1.48+.828,8.46,slate);
          for(let i=0;i<4;i++)clip(s,t*1.48-.896,5.584+i*.811,w+.108,w+.209,t*1.48+.896,5.928+i*.811,chalk);
        }
        // 两扇推拉门已向两边滑开。门板高处的玻璃窗和门洞保持通透。
        const x=s*2.764;
        clip(s,d+.119,.18,1.613,4.023,d+.236,4.02,'#932f23');
        for(let j=0;j<6;j++){
          const a=1.623+j*.397;
          clip(s,d+.227,.314,a,a+.373,d+.294,3.841,j%3?'#b0432f':'#c95534');
        }
        for(const h of [.286,3.81,8.13])clip(s,d+.196,h,1.607,4.061,d+.326,h+.25,chalk);
        for(const xx of [1.54,3.937])clip(s,d+.158,.083,xx,xx+.122,d+.323,8.341,chalk);
        for(const j of [-1,1])span(x-j*1.086,d+.317,.64,x+j*1.086,d+.317,3.73,.074,chalk);
        for(const xx of [1.676,3.779]){
          box(xx*s-.052,d+.326,7.71,xx*s+.052,d+.405,8.938,slate,M.metal);
          round(xx*s,d+.438,8.821,.12,slate,M.metal,10);
          round(xx*s,d+.447,8.821,.054,honey,M.metal,8);
          for(const h of [.532,3.929,7.89])round(xx*s,d+.422,h,.043,nut,M.metal,6);
        }
        clip(s,d+.098,8.744,1.49,4.188,d+.412,8.917,nut,M.metal);
        span(s*3.991,d+.231,9.127,s*1.653,d+.151,11.06,.088,chalk);
        lantern(s*1.633,d+.546,8.442,1.28,slate);
        pole([s*1.633,d+.24,9.69],[s*1.633,d+.565,9.69],.041,nut);
      }
      for(const s of [-1,1]){
        const y=d*s;
        for(const h of [11.02,11.491])span(-4.07,y+s*.109,h,4.07,y+s*.109,h,.101,chalk);
        const p=(x,h,t=.09)=>[x,y+t*s,h];
        panel(p(-1.11,12.33),p(1.11,12.33),p(1.11,16.17),p(-1.11,16.17),nut);
        for(const t of [-1,1]){
          pole(p(t*1.14,12.23,.145),p(t*1.14,16.213,.145),.064,chalk);
          pole(p(t*1.18,16.22,.163),p(0,17.29,.163),.087,chalk);
          pole(p(t*3.897,11.38,.143),p(t*1.297,15.526,.143),.101,chalk);
        }
        for(const h of [12.22,16.15])pole(p(-1.23,h,.139),p(1.23,h,.139),.075,chalk);
        for(let j=0;j<5;j++){
          const h=12.55+j*.726;
          panel(p(-1.007,h,.191),p(1.007,h,.191),p(1.007,h+.44,.097),p(-1.007,h+.44,.097),'#c7844a');
        }
      }
      // 屋脊换气塔和手工铁艺风向标。
      box(-.755,-1.1,17.97,.755,.541,20.83,red);
      for(const t of [-1,1]){
        for(let j=0;j<4;j++){
          const h=19.164+j*.454;
          span(-.719,t*.845-.278,h,.719,t*.845-.278,h,.064,chalk);
          span(t*.785,-1.028,h,t*.785,.473,h,.064,chalk);
        }
        for(const s of [-1,1])rod(s*.729,t*.803-.28,18.362,20.95,.075,.07,chalk,M.plank,4);
      }
      m.gable(u-.875,v-1.21,u+.875,v+.65,z+20.9,1.58,'v',indigo,M.metal,.15,chalk,M.plank);
      rod(0,-.27,22.48,25.778,.041,.036,nut,M.metal,6);
      ball(0,-.27,23.83,.136,.316,honey,M.metal);
      pole([-1.13,-.27,24.97],[1.16,-.27,24.97],.036,nut,M.metal,5);
      tri([-1.36,-.27,24.97],[-.775,-.27,25.577],[-.775,-.27,24.355],honey,M.metal);
      panel([.56,-.27,24.97],[.95,-.27,25.59],[1.26,-.27,25.61],[.889,-.27,24.97],honey,M.metal);
      panel([.56,-.27,24.97],[.95,-.27,24.32],[1.26,-.27,24.33],[.889,-.27,24.97],honey,M.metal);
      ball(0,-.27,25.77,.07,.167,honey,M.metal);
    }
  }
  function tasting(m,{u,v,z,w,d,back,box,rod,span}){
    const dark='#382625',jade='#205850', brass='#d8a45a', y=-d+.25;
    const P=(x,b,h)=>[u+x,v+b,z+h];
    const line=(x,h,X,H,r,c,dy=.191)=>m.stem(P(x,y+dy,h),P(X,y+dy,H),r,r,c,M.flat,5);
    // 品鉴墙以咖啡角的心形、郁金香、蕨叶为原型。奶纹在杯里逐层推开，最后一道细流穿过中心。
    box(-1.865,y,5.735,1.865,y+.11,9.557,nut);
    box(-1.76,y+.11,5.962,1.76,y+.141,9.338,jade,M.flat);
    for(const s of [-1,1]){
      line(-1.697,7.64+s*1.47,1.697,7.64+s*1.47,.018,brass);
      line(s*1.69,6.16,s*1.69,9.115,.018,brass);
      line(s*1.38,9.57,s*.27,10.89,.014,nut,.004);
      for(const h of [6.162,9.107])m.disc(u+s*1.69,v+y+.214,z+h,.039,'v',linen,M.metal,8);
    }
    const milk='#fff7df',caramel='#d58645',cup='#f9e8c4',normal=[0,1,0];
    const ink=(a,b,c,hue)=>m.triN(a,b,c,normal,normal,normal,hue,hue,hue,M.flat);
    for(let j=0;j<3;j++){
      const x=(j-1)*1.041,H=7.641;
      const at=(a,b,t)=>P(x+a*.366,y+t,H+b*.897);
      const disc=(d,r,c)=>m.disc(u+x,v+y+d,z+H,r,'v',c,M.flat,36);
      // 线条宽度沿路径自然收细，侧面所见的厚度小于外框。
      const stroke=(path,r,hue,d,steps=11)=>{
        let prev;
        for(let i=0;i<=steps;i++){
          const t=i/steps,[a,b]=path(t),[l,h]=path(Math.max(0,t-.006)),[L,H]=path(Math.min(1,t+.006));
          const k=r*(.079+.921*Math.sin(Math.PI*t)**.657)/(Math.hypot(L-l,H-h)||1);
          const e=(H-h)*k,f=(L-l)*k,row=[at(a-e,b+f,d),at(a+e,b-f,d)];
          if(prev){
            ink(prev[0],prev[1],row[1],hue);
            ink(prev[0],row[1],row[0],hue);
          }
          prev=row;
        }
      };
      const heart=(h,k,hue,d)=>{
        const center=at(0,h+.079*k,d);
        const edge=t=>{
          const a=t*tau/32;
          return at(k*Math.sin(a)**3,h+k*(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a))/16,d);
        };
        for(let i=0;i<32;i++)ink(center,edge(i),edge(i+1),hue);
      };
      // 杯耳为闭环，杯口、油脂层和内圈的颜色逐层递进。
      stroke(t=>[1.031+.264*Math.sin(t*Math.PI),.227*Math.cos(t*Math.PI)],.082,cup,.164);
      disc(.171,.448,dark);
      disc(.179,.428,cup);
      disc(.186,.381,caramel);
      disc(.191,.351,j===2?'#964a2c':'#a2502b');
      if(j===0){
        heart(.092,.71,milk,.2);
        heart(.146,.589,caramel,.208);
        heart(.174,.463,milk,.216);
        for(const side of [-1,1])stroke(t=>[side*(.396+.424*Math.sin(t*Math.PI)),.489-.971*t],.031,milk,.225);
      }else{
        const fern=j===2;
        for(const side of [-1,1])for(let i=0;i<(fern?5:4);i++){
          const width=fern?.624-.038*i-.016*i*i:.731-.118*i;
          const base=fern?-.587+.196*i:-.419+.201*i;
          stroke(t=>[side*(.024+width*(fern?t**.814:Math.sin(t*1.956))),
            base+t*(fern?.381:.456)-(fern?.129:.244)*Math.sin(t*Math.PI)],fern?.074:.091,i%2?milk:linen,.2+i*.006);
        }
        heart(.561,fern?.164:.223,milk,.232);
      }
      stroke(t=>[.014*Math.sin(6*t),.679-1.433*t],.041,milk,.241);
      for(let k=0;k<=j;k++)m.disc(u+x+.078*(k-j*.5),v+y+.186,z+6.358,.023,'v',brass,M.metal,7);
    }
    // 靠墙护板与窄挂具只延伸到原有墙裙，门洞和试饮案前始终留空。
    for(const s of [-1,1]){
      const sx=q=>s*(w-.215-q);
      const rail=(a,b,h,H,r,col,mat=M.plank)=>{
        box(Math.min(sx(0),sx(r)),a,h,Math.max(sx(0),sx(r)),b,H,col,mat);
      };
      for(let i=0;i<15;i++){
        const b=-2.552+i*.34;
        rail(b,b+.335,.11,2.799,.032,i%3?'#784538':'#88523e');
      }
      rail(-2.578,2.587,.124,.473,.076,nut);
      rail(-2.578,2.587,2.698,2.916,.081,nut);
      rail(-2.581,2.589,2.893,2.967,.094,brass,M.metal);
      rail(-2.577,2.59,10.525,11.13,.109,nut);
      for(const b of [-2.501,2.503])rail(b-.088,b+.088,2.943,10.559,.079,nut);
      const pt=(b,h,r=.089)=>P(sx(r),b,h);
      const stamp=(b,h,r,c,t=.093,n=16)=>m.disc(u+sx(t),v+b,z+h,r,'u',c,M.flat,n);
      const wire=(a,b,r,c,mat=M.plank)=>m.stem(a,b,r,r,c,mat,5);
      const swatch=(a,b,c,hue)=>{
        const n=[-s,0,0];
        m.triN(a,b,c,n,n,n,hue,hue,hue,M.flat);
      };
      if(s<0){
        // 手绘植物挂轴。顺着枝条依次辨认花、青果与红果。
        rail(-1.435,1.345,3.982,9.169,.043,'#eed29b',M.cloth);
        for(const h of [3.933,9.197])wire(pt(-1.544,h,.057),pt(1.447,h,.057),.053,nut);
        for(const k of [-1,1])wire(pt(-.04,10.329,.019),pt(-.04+1.219*k,9.199,.026),.012,nut);
        stamp(-.04,10.332,.046,honey,.056,8);
        const stem=[[-.77,4.622],[-.476,5.487],[-.169,6.15],[.127,6.898],[.23,7.617],[.76,8.633]];
        for(let i=1;i<stem.length;i++){
          const [a,h]=stem[i];
          wire(pt(...stem[i-1]),pt(a,h),.023,'#74452c');
          for(const k of [-1,1]){
            const b=a+k*(.527+.311*Math.sin(i*2.17+k*1.21)),H=h+.489+.196*k;
            if(Math.abs(b)>1.327||H>8.917)continue;
            const c=pt(a,h,.119),d=pt(b,H,.119),e=(a+b)/2;
            swatch(c,pt(e-.074*k,h+.791,.119),d,i%2?'#3e7044':'#678548');
            swatch(c,d,pt(e+.086*k,h-.129,.119),i%2?'#275c42':'#386440');
          }
          if(i===5)continue;
          for(let k=0;k<5;k++){
            const b=a+.193*Math.cos(k*1.239),H=h+.323*Math.sin(k*1.239);
            if(i===4){
              stamp(b,H,.131,'#fffce8',.151,6);stamp(b,H,.041,honey,.157,5);
            }else{
              stamp(b,H,.119,i>2?'#71933e':k%2?'#ba422f':'#db4826',.144+.003*k,10);
              stamp(b-.041,H+.093,.021,'#fad787',.167,6);
            }
          }
        }
        stamp(.958,4.806,.213,'#b1432f',.093,10);
        stamp(.958,4.806,.143,linen,.105,10);
        stamp(.958,4.806,.091,'#bb543c',.117,9);
      }else{
        // 另一侧挂五把取样铜匙，由生豆到深烘，连同木挂架、黄铜钩及盛样碟。
        rail(-1.917,1.91,7.921,8.596,.128,nut);
        rail(-1.907,1.907,4.315,4.667,.231,nut);
        for(const h of [8.519,4.601])rail(-1.919,1.919,h,h+.069,h>6?.144:.241,brass,M.metal);
        const beans=['#98aa67','#c4954d','#a35d30','#713e2c','#402320'];
        for(let i=0;i<5;i++){
          const b=(i-2)*.721,H=6.303+(i%2?.171:0);
          wire(pt(b,8.247,.128),pt(b,8.247,.239),.041,brass,M.metal);
          wire(pt(b,8.247,.198),pt(b,H+.401,.169),.039,honey,M.metal);
          stamp(b,8.253,.069,'#fff0b3',.246,7);
          stamp(b,H,.275,brass,.188,20);
          stamp(b,H,.236,'#81512f',.199,18);
          for(let j=0;j<7;j++){
            const r=j?.14:0,t=j*tau/6;
            const by=b+r*Math.cos(t),bh=H+r*2.45*Math.sin(t);
            const bean=(x,z)=>pt(by+x*Math.cos(t)-z*Math.sin(t),bh+2.45*(x*Math.sin(t)+z*Math.cos(t)),.208);
            const shell=a=>bean(.078*Math.cos(a),.062*Math.sin(a));
            for(let o=0;o<10;o++)swatch(bean(0,0),shell(o*tau/10),shell((o+1)*tau/10),beans[i]);
            swatch(pt(by-.056*Math.cos(t),bh-.137*Math.sin(t),.212),pt(by+.056*Math.cos(t),bh+.137*Math.sin(t),.212),
              pt(by-.018*Math.sin(t),bh+.044*Math.cos(t),.212),i<3?'#664126':'#c2824e');
          }
          rod(sx(.125),b,4.666,4.761,.126,.169,jade,M.metal,12);
          rod(sx(.125),b,4.759,4.808,.171,.173,linen,M.flat,12);
          rod(sx(.125),b,4.804,4.884,.149,.109,beans[i],M.flat,12);
        }
      }
    }
    // 品鉴案下的两段支撑。杯托脚下压一块茶青织带。
    box(-1.658,back-.463,3.787,1.658,back+.464,3.803,'#314e49',M.cloth);
    for(const k of [-1,1]){
      box(-1.658,back+k*.419-.012,3.805,1.658,back+k*.419+.012,3.814,brass,M.cloth);
      box(-1.423,back+.294*k-.041,.642,1.423,back+.294*k+.041,.748,nut);
    }
    box(-1.403,back-.294,.811,-1.335,back+.317,1.028,nut);
    box(1.335,back-.294,.811,1.403,back+.317,1.028,nut);
    // 三杯盲品，杯里分别是由浅到深的萃取样本。每杯一小托、一把铜勺。
    for(let j=0;j<3;j++){
      const x=(j-1)*.782,h=3.79;
      rod(x,back,h,h+.111,.254,.321,brass,M.metal,16);
      rod(x,back,h+.111,h+.154,.303,.296,linen,M.flat,16);
      rod(x,back,h+.151,h+.658,.16,.244,'#f3ecd0',M.flat,14);
      rod(x,back,h+.646,h+.69,.213,.22,['#a46539','#7e4327','#452822'][j],M.flat,14);
      const mug=t=>P(x+.208+.105*Math.sin(t),back,h+.416+.165*Math.cos(t));
      for(let i=0;i<6;i++)m.stem(mug(i*Math.PI/6),mug((i+1)*Math.PI/6),.031,.031,linen,M.flat,5);
      m.stem(P(x-.242,back+.241,h+.181),P(x+.272,back+.221,h+.191),.025,.022,brass,M.metal,5);
      m.ball(u+x-.217,v+back+.24,z+h+.212,.055,.049,brass,M.metal,3,7);
    }
    for(const side of [-1,1]){
      const x=side*1.376;
      rod(x,back,3.79,4.6,.192,.204,side===1?'#d79752':jade,M.metal);
      rod(x,back,4.6,4.844,.203,.115,brass,M.metal);
      rod(x,back,4.84,4.956,.096,.092,nut,M.plank);
      m.disc(u+x,v+back+.205,z+4.208,.115,'v',linen,M.flat,8);
      const logo=(a,h)=>P(x+a,back+.217,4.195+h);
      for(const s of [-1,1])ink(logo(0,-.055),logo(.079*s,.112),logo(.021*s,.107),jade);
    }
  }
  PP.COTTAGES={facade,marker,tasting};
  (PP.geometryModules ||= {}).cottages = loadCottages;
})();
