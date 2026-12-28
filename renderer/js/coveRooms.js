// 维洛拉 · 窗下。底层陈设保留在 coveHouses，近处再显出各家手艺。
// 用实际旋坯剖面、经纬和布的下垂建模。所有物件都在同一室内坐标中画。
(function(){
  'use strict';
  const P=window.PP,Q=P.QUARTER,C=P.COVE,M=P.g3.MAT;
  const {board,beam,step,screen,post,mix,coin}=Q.kit;
  const {PI,sin,cos,abs,floor,hypot,max,min,pow}=Math,T=2*PI,K=2.83/1.155;
  const ink='#493128',oak='#734d35',alder='#a5704d',wheat='#dda557',bronze='#b8794b',iron='#58504f',
    cream='#efddba',oat='#e7c492',rust='#a2533f',red='#923d33',indigo='#465e76',lagoon='#38766c',
    aqua='#6c9b92',violet='#7d5664',fern='#617348',oil='#424e38',silt='#7c6653',old='#897158';
  const pouch=(m,f,x,y,z,r,R,c,mat=M.cloth,n=9)=>m.ball(...f(x,y,z),r,R,c,mat,5,n);
  const cloth=(m,f,x,y,z,a,b,c,dx=0,h=0)=>m.quad(f(x,y,z),f(x+a,y+dx,z+h),
    f(x+a,y+b+dx,z+h),f(x,y+b,z),c,M.cloth);
  // 车制的腰身、壁厚、釉边与内部阴影共用车床角度。r,z 取模型局部单位。
  function turn(m,f,x,y,z,pts,c,mat=M.plaster,n=14){
    const p=(j,r,h)=>f(x+r*cos(T*j/n),y+r*sin(T*j/n),z+h);
    for(let k=1;k<pts.length;k++){
      const [r,h]=pts[k-1],[R,H,d,a]=pts[k];
      for(let j=0;j<n;j++){
        if(R===0)m.tri(p(j,r,h),p(j+1,r,h),p(j,0,H),d||c,a??mat);
        else m.quad(p(j,r,h),p(j+1,r,h),p(j+1,R,H),p(j,R,H),d||c,a??mat);
      }
    }
  }
  function glaze(m,f,x,y,z,S,c,form=0,loop=false){
    const profile=[
      [[.171,0],[.187,.108],[.188,.136,bronze],[.288,.381],[.304,.558],[.286,.738],
        [.224,.884],[.134,.968],[.124,1.133],[.151,1.16],[.151,1.232,oat],[.128,1.248],[.105,1.2],[.102,1.106,ink],[0,1.02,ink]],
      [[.121,0],[.148,.082],[.277,.183],[.343,.348],[.381,.572],[.397,.624,oat],[.371,.678],
        [.344,.634],[.335,.483],[.266,.25],[0,.188,silt]],
      [[.171,0],[.193,.132],[.249,.662],[.251,.701,cream],[.238,.754],[.211,.752],[.194,.628],[0,.592,ink]],
      [[.073,0],[.216,.208],[.215,.536],[.178,.819],[.061,.947],[.065,1.391],
        [.091,1.406],[.091,1.479,oat],[.084,1.506],[.066,1.519,oak],[.07,1.639,oak],[0,1.654,alder]]
    ][form];
    if(form===3){
      // 玻璃窗的材质会映出整个天空，调色小瓶改画弯月液面和局部反光。
      const level=.286+coin(Math.round(x*11),Math.round(y*8))*.401;
      const py=mix(c,indigo,.152),lt=mix(c,'#fff3d7',.53),high=mix(c,'#fcddb5',.293);
      const bottle=[[.073,0],[.206,.157,py],[.218,level,py],[.218,level+.032,high],[.179,.819,lt],
        [.065,.935,lt],[.063,1.374,lt],[.093,1.389,high],[.094,1.477,lt],[.086,1.497,high],
        [.066,1.506,oak,M.plank],[.071,1.625,oak,M.plank],[0,1.644,alder,M.plank]];
      turn(m,f,x,y,z,bottle.map(([r,h,d,a])=>[S*r,S*h,d,a]),c,M.metal,13);
      const p=(a,r,h)=>f(x+S*r*cos(a),y+S*r*sin(a),z+h*S);
      for(const a of [1.032,2.527,4.521]){
        m.quad(p(a,.216,.498),p(a+.165,.213,.493),p(a+.099,.187,.796),p(a-.017,.189,.748),cream,M.flat);
        m.quad(p(a,.071,1.063),p(a+.237,.071,1.08),p(a+.146,.07,1.347),p(a,.069,1.34),cream,M.flat);
      }
      return;
    }
    turn(m,f,x,y,z,profile.map(([r,h,d])=>[S*r,S*h,d]),c,M.plaster,S>1.27?16:11);
    if(loop){
      const arc=t=>[x+S*(.158+.218*sin(PI*t)),y+.08*S*sin(PI*t),z+S*(.44+.273*cos(PI*t))];
      for(let j=0;j<7;j++)beam(m,f,arc(j/7),arc((j+1)/7),.035*S,c,M.plaster,5);
    }
    if(form===0)for(let j=0;j<14;j++){
      const p=(da,r,h)=>f(x+S*cos((j+da)*T/14)*r,y+S*sin((j+da)*T/14)*r,z+S*h);
      const c=j%3?oat:bronze;
      m.tri(p(.042,.314,.569),p(.521,.304,.437),p(.501,.306,.711),c,M.plaster);
      m.tri(p(.958,.314,.569),p(.521,.304,.437),p(.501,.306,.711),c,M.plaster);
    }
  }
  function willow(m,f,x,y,z,S=1,full=false){
    const n=12,R=.452*S;
    const p=(j,r,h)=>f(x+r*cos(j*T/n),y+r*sin(j*T/n),z+h*S);
    for(let i=0;i<5;i++)for(let j=0;j<n;j++){
      const a=.641+i*.032,b=a+.031,r=R*(a+.017*sin(j*1.77)),q=R*(b+.018*cos(j*.941));
      m.quad(p(j,r,i*.167),p(j+1,q,i*.167),p(j+1,q,(i+1)*.168),p(j,r,(i+1)*.168),
        i===4?alder:coin(i,j)<.45?'#c18c4b':'#b37f44',M.cloth);
    }
    for(let j=0;j<n;j++){
      beam(m,f,[x+R*.62*cos(j*T/n),y+R*.62*sin(j*T/n),z],[x+R*.815*cos(j*T/n),y+R*.815*sin(j*T/n),z+S*.868],.017*S,oat);
    }
    post(m,f,x,y,z+.121*S,.154*S,.254*S,.263*S,silt,M.plank,n);
    if(full)for(let j=0;j<7;j++){
      const a=T*j/6+.82,r=j===6?0:.207*S;
      const [u,v,h]=[x+r*cos(a),y+r*sin(a),z+S*(.791+coin(j)*.087+(j===6?.201:0))];
      pouch(m,f,u,v,h,S*.139,S*.297,[rust,'#a84135',wheat][j%3],M.plaster,7);
      post(m,f,u,v,h+S*.26,.137*S,.02,.015,oak,M.plank,4,false);
    }
  }
  // 与床的长轴同向，负 v 是伸手够得到梯子的一侧。发冠、枕芯、肩线和被角都取这份睡相。
  function pillowPose(bed){
    if(bed.pose)return bed.pose;
    const {index:i,seed}=bed,n=17,k=.906+.096*coin(i,seed);
    const kind=(i*3+seed)%5,a=[-.983,-.438,.063,.773,-.748][kind]+.153*(coin(seed,31+i)-.5);
    const u=1.043+.063*coin(i+231,seed),v=-.118+.057*sin(a)+.028*cos(seed+3*i);
    const yaw=.168*sin(seed+.931*i),edge=j=>.543-.651*(1-cos(T*j/n))+.077*cos(T*j*6/n+i);
    // 让发冠真正压到枕芯上。直接按相同的发圈和仰转角求它的最低点，避免侧睡时面颊陷进枕头。
    let support=0;
    for(let j=0;j<n;j++)for(let h=0;h<=4;h++){
      const t=h/4,l=edge(j)+(PI*.5-edge(j))*t;
      support=min(support,.923*k*(1.061+.061*sin(t*PI))*cos(j*T/n+a)*cos(l));
    }
    const height=.636-support;
    return bed.pose={u,v,yaw,a,k,n,edge,height,bend:sin(a),kind};
  }
  // 布面跟随每家的工种和常用染料。相邻两床把两种底色换位，手缝的收边仍认得出是一家。
  const weaves={
    potter:    ['#965745','#517269','#cb9b74','#d7b782','clay'],
    glazier:   ['#695368','#436e75','#d1af86','#9da6a2','pane'],
    ringer:    ['#485a73','#60756e','#bda27a','#ddbe84','bell'],
    courtyard: ['#97594f','#728366','#d9b48a','#b99e74','leaf'],
    woodside:  ['#64755c','#785244','#c6ad82','#a39873','plain'],
    cistern:   ['#457670','#536784','#c1b7a5','#8faaa5','wave'],
    glen:      ['#977249','#865548','#dbbf94','#b1a080','wool'],
    sheaf:     ['#937054','#556a75','#e0bb83','#c9a46e','leaf'],
    quay:      ['#4a6078','#687c7d','#d8bd92','#aec2b6','sail'],
    stone:     ['#985946','#557058','#c69e74','#b88f70','clay']
  };
  // 厚棉被绕过床沿，床头掀开一折。带经纬色带的图样随布面弯折。
  function blanket(m,s,bed,breath=null){
    const {f:g,z,i,side}=bed,y=-.12;
    const [first,second,line,edge,weave]=weaves[s.id],change=!!i!==(side>0);
    const clr=change?second:first,other=change?first:second;
    const pose=pillowPose(bed),rest=breath!==null,bend=pose.bend;
    const p=(u,t,h=0)=>{
      const w=abs(t),a=.604*min(1,w)+.031*max(0,w-1);
      const z1=.679+.051*cos(u*7.136+t*2.45)+.031*sin(u*13.4+t*4.815)-.111*w*w-.783*max(0,w-.79);
      // 胸廓起伏，侧睡时肩稍抬高，膝盖在同侧顶起一小道褶。枕边的一折给下巴让位。
      let rise=0,fold=0;
      if(rest){
        const drift=bend*(.127+.119*sin(3.241*u)),wide=max(0,1-t*t);
        const knee=.309*abs(bend)*Math.exp(-((u+.62)**2)*11-((t-.387*bend)**2)*4);
        const shoulder=(.831+.136*abs(bend))*Math.exp(-((u-.392)**2)*4.287);
        const feet=.227+.243*sin(1.77*(u+1.461));
        rise=(feet+knee+shoulder*(1+breath))*pow(wide,.678)*(1+.71*drift*t);
        fold=max(0,(u-.374)/.446)*(.152+.072*cos(4.236*t)+.054*bend*t)*wide;
      }
      return g(u+.038*sin(t*2.3+i+.5)+.024*cos(u*5.51+t*3.6)-fold,y+Math.sign(t)*a,z+z1+h+rise);
    };
    const edges=[-1.49,-1.29,-1.03,-.947,-.87,-.79,-.703,-.47,-.24,-.13,.135,.274,.536,.642,.77,.82];
    const row=[-1.638,-1.257,-.91,-.711,-.54,-.26,.012,.16,.346,.512,.732,.917,1.18,1.45];
    // 四方相邻的格子共享布面顶点。动态呼吸时每个交点只求一次。
    const nodes=edges.map(u=>row.map(t=>p(u,t,u>=.642?.155-.434*abs(u-.729):0)));
    // 图案直接织入棉被的网格。两种颜色共用同一条缝，呼吸起伏时不会浮在布面或陷进去。
    for(let l=1;l<edges.length;l++)for(let j=1;j<row.length;j++){
      const a=nodes[l-1][j-1],b=nodes[l][j-1],c=nodes[l][j],d=nodes[l-1][j];
      let color=l===15?line:l>=13?cream:clr;
      if(l<13){
        const rim=j===3||j===12;
        let pattern=false;
        if(weave==='wool'||weave==='plain'){
          if(l===4||l===6)color=weave==='plain'?edge:line;
          else if(l===5||weave==='wool'&&j===11)color=other;
        }else if(weave==='sail'){
          if(j===5||j===10)color=line;
          else if(j===6||j===11)color=other;
          pattern=l===8&&(j===7||j===9);
        }else if(weave==='wave'){
          if(rim)color=line;
          pattern=(l===5||l===9)&&j>2&&j<12;
        }else if(weave==='pane'){
          if(rim||l===5)color=other;
          pattern=l>=7&&l<=10&&j>=5&&j<=10;
        }else if(weave==='leaf'){
          if(l===5||rim)color=line;
          pattern=(l===8||l===9)&&j>3&&j<11;
        }else{
          if(rim||l===4)color=line;
          else if(l===5||l===6)color=other;
          pattern=(weave==='bell'?l===8||l===10:l===7)&&j>=4&&j<=11;
        }
        if(pattern){
          const thread=(l+j)%2?edge:line;
          const flip=weave==='leaf'?l===8:!!((l+j)%2);
          if(flip){m.tri(a,b,c,thread,M.cloth);m.tri(a,c,d,color,M.cloth);}
          else{m.tri(a,b,c,color,M.cloth);m.tri(a,c,d,thread,M.cloth);}
          continue;
        }
      }
      m.quad(a,b,c,d,color,M.cloth);
    }
    for(const dir of [-1,1]){
      const end=dir<0?nodes[0]:nodes[nodes.length-1];
      const lip=v=>[v[0],v[1],g(0,0,z+.268)[2]];
      for(let j=1;j<row.length;j++){
        const v=end[j-1],w=end[j];
        m.quad(v,w,lip(w),lip(v),dir<0?clr:cream,M.cloth);
      }
    }
  }
  function quilt(m,bed){
    const {f:g,z,i}=bed,y=-.12;
    // 两瓣枕面与收口窄滚边。中间留下贴枕的凹口，托住耳后，靠近收口处棉絮薄些。
    const pose=pillowPose(bed);
    const pillow=(a,b,t)=>{
      const u=1.166+a*.319+.048*sin(b*2.4),v=y+b*.474;
      const r=(u-pose.u)**2+(v-pose.v)**2,puff=max(0,min(1,(r-.028)*9.2));
      const top=.631+puff*(.187-.062*a*a-.046*b*b+.017*a);
      return g(u,v,z+(t>0?top:.312+.064*(a*a+b*b)));
    };
    for(let j=-4;j<4;j++)for(let l=-5;l<5;l++){
      const a=j/4,A=(j+1)/4,b=l/5,B=(l+1)/5;
      for(const t of [1,-1])m.quad(pillow(a,b,t),pillow(A,b,t),pillow(A,B,t),pillow(a,B,t),cream,M.cloth);
      for(const v of [a===-1?-1:A===1?1:0])if(v)m.quad(pillow(v,b,1),pillow(v,B,1),pillow(v,B,-1),pillow(v,b,-1),oat,M.cloth);
      if(b===-1||B===1){const v=b===-1?-1:1;
        m.quad(pillow(a,v,1),pillow(A,v,1),pillow(A,v,-1),pillow(a,v,-1),oat,M.cloth);}
    }
    // 迎街端的靠板把枕头挡在窗下。曲边与立柱在同一块板上收口。
    const high=bed.turned?1.328:i?2.211:2.892;
    const tint=bed.turned?alder:oak;
    const edge=(j,u,t=1)=>g(u,y+.568*(j/3-1),z+(t?high+.361*sin(j*PI/6):.88));
    for(let j=0;j<6;j++){
      const a=j+1;
      for(const u of [1.566,1.688])m.quad(edge(j,u),edge(a,u),edge(a,u,0),edge(j,u,0),tint,M.plank);
      m.quad(edge(j,1.566),edge(a,1.566),edge(a,1.688),edge(j,1.688),alder,M.plank);
    }
    for(const j of [0,6])m.quad(edge(j,1.566),edge(j,1.688),edge(j,1.688,0),edge(j,1.566,0),oak,M.plank);
    if(!bed.turned){
      for(const a of [-1,1])beam(m,g,[1.689,y+a*.475,z+.887],[1.689,y+a*.475,z+high-.028],.032,alder);
      for(const t of [1.052,high-.223])beam(m,g,[1.69,y-.49,z+t],[1.69,y+.49,z+t],.026,alder);
    }
    for(const u of [-1.622,1.64]){
      post(m,g,u,y-.559,z+.903,.24,.068,.043,alder,M.plank,6);
      pouch(m,g,u,y-.559,z+1.211,.077,.18,wheat,M.plank,7);
    }
    if(i===1){
      for(let j=0;j<6;j++){
        const h=.81+.907*j,r=-.961+.223*(h-.069)/6.078;
        beam(m,g,[-.365,r,h],[.234,r,h],.041,alder);
      }
      beam(m,g,[-1.618,-.687,z+.898],[-.336,-.687,z+.898],.043,oak);
      beam(m,g,[.212,-.687,z+.898],[1.605,-.687,z+.898],.043,oak);
    }
  }
  function herb(m,f,x,y,z,s,k=0,dry=false){
    const axis=dry?-1:1;
    for(let j=0;j<8;j++){
      const a=2.384*j+1.714*k,l=.68+.47*coin(k,j);
      const u=x+cos(a)*.279*s*l,v=y+sin(a)*.286*s*l,h=z+axis*(.467+.911*coin(k+1,j+7))*s;
      const pt=(t,b,q)=>f(x+(u-x)*t+sin(a)*b*s,y+(v-y)*t-cos(a)*b*s,z+(h-z)*t+axis*q*s);
      const color=[fern,oil,'#818445','#928b56'][j%4];
      m.tri(pt(.15,.015,0),pt(.137,-.022,0),pt(.874,0,0),color,M.leaf);
      m.quad(pt(.18,0,0),pt(.695,-.117,.259),pt(1.185,0,-.198),pt(.64,.1,.192),color,M.leaf);
      if(j%3!==1)pouch(m,f,u,v,h+axis*.05*s,.061*s,.14*s,[oat,violet,red,wheat][k%4],M.cloth,6);
    }
  }
  function tapestry(m,f,x,y,z,w,h,col,mark,rodY,rodZ,short=false){
    const g=step(f,x,y,z);
    const p=(u,v,a=0)=>g(u*w,.03*cos(u*15.37)+.044*sin(u*14.634)*(.72+.28*v)+.006*v*v+a,
      h*v+.119*sin(6.39*u)+.043*cos(u*12.124+v*2.317));
    for(let j=0;j<16;j++){
      const a=j/16,b=(j+1)/16;
      for(const [v,V,c] of [[0,.059,col],[.059,.091,wheat],[.091,.92,col],[.92,.949,cream],[.949,1,col]]){
        m.quad(p(a,v),p(b,v),p(b,V),p(a,V),c,M.cloth);
      }
      if(!short)m.tri(p(a,.018),p(b,.018),p(a+.032,-.046,.014),oat,M.cloth);
    }
    // 布面垂在杆前，窄皮袢越过杆顶。波峰也在杆外，否则夜间会从褶皱处穿出一截木杆。
    for(const j of [1,6,10,15]){
      const u=j/16,v=u+.068/w;
      const loop=(t,a,b)=>g(t*w,rodY-y+a,rodZ-z+b);
      m.quad(loop(u,-.025,.074),loop(v,-.025,.074),p(v,1),p(u,1),oak,M.cloth);
      m.quad(loop(u,-.025,.074),loop(v,-.025,.074),loop(v,-.043,-.044),loop(u,-.043,-.044),alder,M.cloth);
    }
    if(short)return;
    const diamond=(u,v,r,d,c,a=.032)=>m.quad(p(u-r,v,a),p(u,v+d,a),p(u+r,v,a),p(u,v-d,a),c,M.cloth);
    for(let j=0;j<8;j++){
      const u=.0625+.125*j;
      diamond(u,.154,.054,.044,mark);
      diamond(u,.858,.052,.046,oat);
    }
    for(let j=-1;j<=1;j++){
      diamond(.5+j*.258,.5,.125,.196,mark);
      diamond(.5+j*.258,.5,.074,.125,col,.051);
      diamond(.5+j*.258,.5,.047,.066,cream,.067);
    }
    for(const a of [.14,.366,.633,.862])diamond(a,.673,.04,.068,cream);
  }
  function hearth(m,s){
    const {w,d,id,stove,interior:pt}=s,x=w-1.142,y=-d+.916;
    const f=step(pt,x,y);
    // 熏黑的烟喉收进外墙，辐射拱石实际围出炉口。炭床余火跟着灶薪状态变化。
    const arc=(j,r,y)=>f(r*cos(j*PI/11),y,2.364+K*r*sin(j*PI/11)*.837);
    for(let j=0;j<11;j++){
      const c=mix(stove.brick,coin(j,s.pk)<.47?oat:ink,.179);
      m.quad(arc(j,.568,.07),arc(j+1,.568,.07),arc(j+1,.381,.066),arc(j,.381,.066),j===5?oat:c,M.rock);
      m.quad(arc(j,.381,.066),arc(j+1,.381,.066),arc(j+1,.381,-.039),arc(j,.381,-.039),ink,M.rock);
    }
    for(const a of [-1,1])for(let j=0;j<4;j++){
      board(m,f,a*.489-.098,-.065,.492+j*.462,a*.489+.101,.084,.924+.463*j,mix(stove.brick,j%2?oat:ink,.165),M.rock,1);
    }
    screen(m,f,-.396,-.022,.563,.395,2.412,'#291d1c',M.flat);
    board(m,f,-.531,-.09,.391,.514,.253,.593,'#59473e',M.stone);
    for(let j=0;j<5;j++){
      const a=j*.123;
      beam(m,f,[-.352,.082,.635+a],[.347,.212,.651+a*.226],.044,'#422720',M.bark);
    }
    // 生铁栅前留一圈石沿。短挡砖拦住炭末，两翼扣到拱石。家里真断柴时只剩冷炉。
    const frame=(x,t)=>[x,.382-.084*(x/.476)**2,.514+t*(1.759+.536*(1-(x/.476)**2))];
    for(const a of [-1,1]){
      const x=a*.476;
      beam(m,f,frame(x,0),frame(x,1),.032,iron,M.metal,5);
      for(const t of [.051,.844])beam(m,f,[x,.038,frame(x,t)[2]],frame(x,t),.027,iron,M.metal,5);
      beam(m,f,[x,.075,.57],frame(x,1),.019,iron,M.metal,5);
      post(m,f,x,.299,2.219,.188,.048,.061,bronze,M.metal,6);
    }
    for(let j=0;j<=8;j++){
      const x=.119*(j-4);
      if(j>0&&j<8)beam(m,f,frame(x,0),frame(x,1),.016,iron,M.metal,4);
      if(!j)continue;
      for(const t of [.039,1])beam(m,f,frame(x-.119,t),frame(x,t),.027,t===1?bronze:iron,M.metal,5);
      beam(m,f,frame(x-.119,j%2?.238:.037),frame(x,j%2?.037:.238),.014,iron,M.metal,4);
    }
    board(m,f,-.513,.301,.357,.509,.412,.651,'#62524a',M.rock,3);
    const {lip,reach,r,neck}=stove;
    if(stove.hob){
      // 灶房的铁壶、牧人家的奶罐和小院里回温的面包都落在砌好的凹室内。
      if(id==='stone'){
        kettle(m,f,.016,-.068,3.639,1.073,'#495156');
        beam(m,f,[.012,-.069,5.194],[.012,-.069,lip-.225],.024,iron,M.metal);
        for(const a of [-1,1])beam(m,f,[a*.647,.039,3.783],[a*.647,.21,lip-.208],.061,bronze,M.metal);
      }else if(id==='glen'){
        glaze(m,f,-.191,-.218,3.642,.848,'#eee0be',0,true);
        glaze(m,f,.274,.043,3.642,.617,'#907152',1);
      }else{
        turn(m,f,0,-.111,3.639,[[.317,.004],[.489,.206],[.474,.237,wheat],[.453,.195,oak],[.311,.066],[0,.074]],rust,M.plaster,11);
        loaf(m,f,0,-.111,3.854,.951);
      }
      // 抹灰罩有一道接砖，横向收边沿斜面变窄。
      const point=(k,v)=>f(k*(r+(.344-r)*v),reach-.91+(.627-reach)*v,lip-.009+(neck-lip+.009)*v);
      for(let j=0;j<9;j++){
        const a=j/4.5-1,b=a+.215;
        m.quad(point(a,.07),point(b,.07),point(b,.19),point(a,.19),
          j%2?mix(s.accent,stove.hood,.23):oat,M.plaster);
      }
      return;
    }
    if(id==='glazier'||id==='cistern'){
      const cool=id==='cistern',rows=cool?5:4;
      const t=(lip-3.977)/rows;
      const cols=cool?5:4,w=1.278/cols,base=cool?'#618382':'#697e68';
      for(let j=0;j<rows;j++)for(let k=0;k<cols;k++){
        const x=(k-cols*.5)*w,z=3.648+j*t;
        const col=mix(base,(j+k)%2?cream:s.tile,coin(j,k)*.448);
        board(m,f,x,-.051,z,x+w-.016,.01,z+t-.035,col,M.plaster,1);
        if((j+k)%2)continue;
        m.quad(f(x+w*.493,.017,z+t*.859),f(x+w*.819,.017,z+t*.491),
          f(x+w*.493,.017,z+t*.131),f(x+w*.164,.017,z+t*.491),cool?cream:'#c09c69',M.plaster);
      }
      return;
    }
    if(id==='potter'||id==='ringer'){
      const kiln=id==='potter',z=kiln?4.973:4.567;
      board(m,f,-.472,-.067,3.742,.472,.041,z,iron,M.metal);
      const p=(j,r,y)=>f(r*cos(j*PI/11),y,z+r*K*.821*sin(j*PI/11));
      for(let j=0;j<11;j++){
        m.tri(p(j,.47,.039),p(j+1,.47,.039),f(0,.039,z),iron,M.metal);
        m.quad(p(j,.47,.054),p(j+1,.47,.054),p(j+1,.411,.054),p(j,.411,.054),kiln?bronze:wheat,M.metal);
        m.quad(p(j,.47,.054),p(j+1,.47,.054),p(j+1,.47,-.049),p(j,.47,-.049),silt,M.metal);
      }
      for(const a of [-1,1]){
        board(m,f,-.601,.036,z-.243+.33*a,-.246,.088,z-.138+.33*a,bronze,M.metal);
        post(m,f,-.484,.073,z-.326+.33*a,.278,.052,.052,iron,M.metal,6);
        beam(m,f,[.221,.041,z+.263*a],[.221,.183,z+.263*a],.033,bronze,M.metal,5);
      }
      beam(m,f,[.221,.183,z-.277],[.221,.183,z+.273],.05,oak);
      for(let j=0;j<3;j++)screen(m,f,-.188,.05,z-.361+j*.158,.094,z-.276+j*.158,'#302b2a',M.flat);
      if(!kiln){
        for(const a of [-1,1]){
          const point=t=>[a*(r+(.344-r)*t),reach-.916+(.627-reach)*t,lip+(neck-lip)*t];
          beam(m,f,point(0),point(1),.039,bronze,M.metal);
        }
      }
      return;
    }
    if(id==='courtyard'||id==='woodside'){
      const rod=lip-.289;
      for(const a of [-1,1])beam(m,f,[a*.627,-.051,rod],[a*.626,.218,rod],.024,iron,M.metal,5);
      beam(m,f,[-.663,.188,rod],[.664,.188,rod],.032,bronze,M.metal,6);
      if(id==='courtyard'){
        for(const x of [-.367,.026,.352])herb(m,f,x,.194,rod,.445,x>0?0:2,true);
      }else{
        // 夹炭火的钳和拨火钩，钩尖避开炉门。
        for(const a of [-1,1]){
          const x=.306*a;
          beam(m,f,[x,.185,rod+.019],[x-.048,.234,3.814],.029,iron,M.metal,5);
          beam(m,f,[x-.056,.234,3.797],[x+.08,.234,3.903],.028,iron,M.metal,4);
          if(a>0)beam(m,f,[x,.19,rod-.043],[x+.111,.233,3.849],.022,iron,M.metal);
        }
      }
      return;
    }
    // 罗盘只留在引航员家。
    const p=(j,r)=>f(r*cos(j*T/18),.029,5.288+r*K*sin(j*T/18));
    for(let j=0;j<18;j++){
      m.quad(p(j,.337),p(j+1,.337),p(j+1,.279),p(j,.279),j%3?bronze:wheat,M.metal);
      m.tri(p(j,.281),p(j+1,.281),f(0,-.015,5.288),s.accent,M.plaster);
    }
    for(let j=0;j<8;j++){
      const t=j*PI/4;
      const q=(v,k)=>f(cos(t+v)*k,.043,5.288+K*sin(t+v)*k);
      m.quad(q(-.334,.122),q(0,.25),q(.348,.12),q(0,.038),oat,M.flat);
    }
  }
  function flames(m,s,t){
    const f=step(s.interior,s.w-1.142,-s.d+1.003);
    m.pk(0);
    for(let i=0;i<6;i++){
      const a=1.37*i,r=.04+.054*coin(74,i);
      m.ball(...f(.274*cos(a),.146*sin(a),.883),r,.068+.026*sin(t*3.12+a),i&1?'#cd6339':'#f69a56',M.glow,3,6);
    }
    for(let i=0;i<4;i++){
      const phase=t*3.153+i*5.219;
      const x=(i-1.526)*.154,z=(i===1?1.07:i===2?.934:.684)+.304*sin(phase)+.154*cos(phase*2.114);
      // 两道有弯度的薄焰，尖端留尾光，靠炭层的一圈升温。
      for(let j=0;j<2;j++){
        const r=.139-.054*j,y=.004+.066*j,h=z*(j?.651:1);
        const q=(u,a)=>{
          const bend=.154*a*a*sin(phase-a*2.677)+.046*a*cos(1.81*phase-a);
          const w=(.542+.612*sin(a*4.21))*(1-a*.654);
          return f(x+u*r*w+bend,y+.035*sin(a*2.744+phase)+.052*(1-u*u),.816+h*a);
        };
        const color=j?['#ffd997','#ffe4a1','#ffcd82','#ffc079']:['#dc6337','#f38543','#e67f43','#cf6338'];
        for(let k=0;k<4;k++){
          const v=k*.239,w=v+.239;
          if(k===3)m.tri(q(-1,v),q(1,v),q(0,w),color[k],M.glow);
          else m.quad(q(-1,v),q(1,v),q(1,w),q(-1,w),color[k],M.glow);
        }
      }
      const a=(.278*i+t*.459)%1;
      if(a<.762){
        const u=x+.069*cos(phase-a),h=1.186+1.842*a,r=.018*(1-a);
        m.tri(f(u-r,.122,h),f(u+r,.122,h),f(u,.123,h+.09),'#f5b35a',M.glow);
      }
    }
  }
  function bell(m,f,x,y,z,s,shape,c,accent,form=1){
    const a=.884+shape*.12,b=1.17-shape*.327,u=.439*a;
    const rows=[[.17,1.434*b],[.318*a,1.349*b],[.455*a,1.098*b],[.514*a,.766*b],[.55*a,.487*b],
      [.627*a,.212*b],[.654*a,.154*b,oat],[.662*a,.063*b,c],[.621*a,.016*b,accent],[.581*a,.117*b,oak],
      [.475*a,.545*b,ink],[.333*a,1.027*b,silt],[0,1.115*b,silt]];
    // 悬梁小样直径只有手边铃铛的三分之一。近拿的与门廊大铃仍保留完整的二十边口沿。
    turn(m,f,x,y,z,rows.map(([r,h,d])=>[r*s,h*s,d]),c,M.plaster,s<.32?16:20);
    for(let j=0;j<10;j++){
      const p=(t,r,h)=>f(x+cos((j+t)*T/10)*r*a*s,y+sin((j+t)*T/10)*r*a*s,z+h*b*s);
      m.quad(p(.142,.546,.564),p(.497,.64,.245),p(.849,.546,.564),p(.5,.512,.858),j%2===0?accent:oat,M.plaster);
      if(form===2)m.tri(p(.16,.494,.964),p(.79,.494,.964),p(.49,.406,1.22),oat,M.plaster);
    }
    if(!form)return;
    post(m,f,x,y,z+1.368*s*b,.34*s,.092*s,.068*s,bronze,M.metal,6);
    post(m,f,x,y,z-s*.864,1.478*s,.032*s,.024*s,ink,M.cloth,5);
    pouch(m,f,x,y,z-.046*s,.139*s,.356*s,wheat,M.plaster,8);
    const q=(r,j)=>f(x+r*s,y+.082*s*sin(j*3.634),z-s*(.729+1.311*j));
    for(let j=0;j<4;j++){
      const k=j/4,h=k+.25;
      m.quad(q(-.144,k),q(.144,k),q(.144,h),q(-.144,h),j===2?oat:accent,M.cloth);
    }
    m.tri(q(-.15,1),q(.144,1),q(.039,1.234),accent,M.cloth);
  }
  // 彩窗匠在蜡纸上排玻璃样片，图案不靠把窗贴亮来假装透光。
  function rosette(m,f,x,y,z,r,num,c,alt,horizontal=false){
    const pt=(a,q,w=0)=>horizontal?f(x+r*q*cos(a),y+r*q*sin(a),z+w):f(x+r*q*cos(a),y+w,z+r*q*K*sin(a));
    const tip=(j,q,r,h=0)=>pt(T/num*(j+q),r,h);
    for(let j=0;j<num;j++)for(let k=0;k<3;k++){
      const a=j+k/3;
      m.tri(tip(a,0,1.03),tip(a,1/3,1.03),pt(0,0),ink,M.metal);
      m.quad(tip(a,0,.942,.01),tip(a,1/3,.942,.01),tip(a,1/3,1.05,.01),tip(a,0,1.05,.01),bronze,M.metal);
    }
    for(let j=0;j<num;j++){
      const p=(a,b)=>tip(j,a,b,.023);
      m.quad(p(0,.14),p(.47,.373),p(.01,.894),p(-.47,.373),j%2?c:alt,M.plaster);
      m.quad(p(.499,.492),p(.081,.887),p(.499,.903),p(.903,.887),oat,M.flat);
      m.tri(p(-.499,.102),p(.499,.102),pt(0,0,.028),wheat,M.metal);
    }
  }
  function pole(m,f,x,y,z,r,h,c,flag=false){
    beam(m,f,[x,y,z],[x+r,y,z+h],.042,c);
    if(flag)m.tri(f(x+r,y,z+h),f(x+r+.656,y,z+h-.236),f(x+r,y,z+h-.68),rust,M.cloth);
  }
  function boat(m,f,x,y,z,s){
    const g=(a,b,c)=>f(x+s*a,y+s*b,z+c*s);
    const keel=(t,q,k)=>g(t,(1-t*t*.738)*q,k+.376*t*t);
    for(let i=0;i<8;i++){
      const t=i*.25-1,b=t+.25;
      for(const a of [-1,1]){
        m.quad(keel(t,0,.094),keel(b,0,.094),keel(b,a*.185,.611),keel(t,a*.185,.611),silt,M.plank);
        m.quad(keel(t,a*.185,.611),keel(b,a*.185,.611),keel(b,a*.187,.752),keel(t,a*.187,.752),oat,M.plank);
      }
      m.quad(keel(t,-.187,.634),keel(t,.187,.634),keel(b,.187,.634),keel(b,-.187,.634),alder,M.plank);
    }
    pole(m,g,0,0,.627,0,3.09,oak,true);
    for(let j=0;j<5;j++){
      const a=j*.2;
      const p=(t,q)=>g(-.065-t*.893,.032+.092*sin(PI*t),q===1?3.47-t*1.21:1.143+.186*t);
      m.quad(p(a,0),p(a+.2,0),p(a+.2,1),p(a,1),j===3?rust:cream,M.cloth);
    }
    m.tri(g(.074,0,1.085),g(.927,0,1.132),g(.07,0,2.713),indigo,M.cloth);
  }
  function loaf(m,f,x,y,z,S){
    pouch(m,f,x,y,z+.274*S,.344*S,.411*S,'#b86b36',M.plaster,11);
    for(let j=-1;j<=1;j++){
      const p=(i,d)=>f(x+i*.106*S+j*.115*S,y+S*i*.176,z+S*(.69-i*i*.091-j*j*.035+d));
      m.quad(p(-1,0),p(0,.003),p(1,0),f(x+j*.11*S-.064*S,y+.011*S,z+S*.67),oat,M.cloth);
    }
  }
  function kettle(m,f,x,y,z,s,c=iron){
    turn(m,f,x,y,z,[[.28,0],[.363,.17],[.389,.486],[.318,.726],[.339,.781,bronze],
      [.32,.876],[.254,.904,bronze],[.132,1.046],[.043,1.104],[0,1.121]].map(([r,h,d])=>[r*s,h*s,d]),c,M.metal,14);
    const p=j=>[x+s*.366*cos(j/8*PI),y,z+s*(.681+.779*sin(j/8*PI))];
    for(let j=0;j<8;j++)beam(m,f,p(j),p(j+1),.028*s,oak,M.metal,5);
    beam(m,f,[x-.19*s,y,z+.196*s],[x-.525*s,y,z+.841*s],.063*s,bronze,M.metal,7);
  }
  function stack(m,f,x,y,z,k,n){
    for(let l=0;l<n;l++){
      const col=[indigo,oat,rust,fern,old,red][(k+l)%6],h=z+l*.214;
      const g=step(f,x,y,h,.107*cos(l*2.24+k));
      board(m,g,-.418,-.253,0,.443,.277,.197,col);
      screen(m,g,-.336,.279,.022,.396,.168,cream,M.cloth);
      screen(m,g,-.361,.281,.036,-.248,.166,alder,M.plank);
    }
  }
  // 榆木架上三层交错压放。锯切面要封口，树皮、边材和开裂的心材分开画。
  function elmRack(m,g){
    const r=.148,dy=.265*K;
    const split=(x,y,z,a,t,rough)=>{
      const front=y+.009,dir=a*1.92;
      const core=[x+.027*cos(dir),z+K*.021*sin(dir)];
      const wood=mix(oat,'#b98151',t*.91),edge=mix(cream,wheat,.42+t*.46);
      function point(j,u,v=0){
        const b=j*T/9+a,rad=r*(.998-.073*coin(j%9,rough))*u;
        return g(core[0]*(1-u)+x*u+rad*cos(b),front+v,core[1]*(1-u)+z*u+K*rad*sin(b));
      }
      const mid=point(0,0);
      for(let j=0;j<9;j++){
        const p=(u,v=0)=>point(j,u,v),q=(u,v=0)=>point(j+1,u,v);
        const dark=mix(ink,oak,coin(j,rough));
        m.quad(p(1,-.475),q(1,-.475),q(1),p(1),dark,M.bark);
        m.quad(p(1),q(1),q(.874),p(.874),dark,M.bark);
        m.quad(p(.874),q(.874),q(.73),p(.73),edge,M.plank);
        m.tri(p(.73),q(.73),mid,wood,M.plank);
        if(j!==3&&rough%3!==1)m.quad(p(.52,.004),q(.52,.004),q(.456,.004),p(.456,.004),alder,M.plank);
      }
      const k=floor(t*9);
      m.tri(point(k,.114,.009),point(k,.88,.009),point(k+.39,.772,.009),ink,M.plank);
    };
    for(let j=0;j<3;j++){
      const n=[8,7,4][j],u=[-1.188,-1.037,-.58][j];
      for(let k=0;k<n;k++){
        const t=coin(k,j+87);
        split(u+k*.303,.728+.102*t,3.911+dy*j,coin(j,k+.482)*3,t,j*10+k);
      }
    }
    for(const side of [-1,1]){
      const x=side===1?1.202:-1.457;
      board(m,g,x-.055,.309,3.526,x+.054,.767,5.281,oak);
      board(m,g,x-.062,.297,4.95,x+.064,.776,5.095,iron,M.plank);
      pouch(m,g,x,.776,5.026,.022,.052,bronze,M.plank);
    }
  }
  // 后墙不是拼一套层板再换陈列品。窑龛、彩窗和木架各自从同一块矮柜的顶面向上生长。
  function arch(m,g,x,y,z,r,start,c,back){
    const n=16;
    const edge=(j,d=0,k=0)=>g(x+(r+d)*cos(PI*j/n),y+k,z+(r+d)*K*sin(PI*j/n));
    if(back)screen(m,g,x-r,y,start,x+r,z,back,M.plaster);
    for(let i=0;i<n;i++){
      if(back)m.tri(g(x,y,z),edge(i),edge(i+1),back,M.plaster);
      m.quad(edge(i,0,.059),edge(i+1,0,.059),edge(i+1,.098,.059),edge(i,.098,.059),c,M.plank);
      m.quad(edge(i,0,.059),edge(i+1,0,.059),edge(i+1),edge(i),ink,M.plank);
    }
    for(const a of [-1,1]){
      const u=x+(r+.049)*a;
      board(m,g,u-.049,y,start,u+.049,y+.059,z+.036,c);
      board(m,g,u-.081,y-.021,z-.184,u+.081,y+.094,z+.019,bronze,M.metal);
    }
  }
  function leaf(m,g,x,y,z,a,b,h,R,tint){
    const p=(u,w,k)=>g(x+a*u-h*w*.36*R,y+b*u+.049*(1-abs(w))*sin(PI*u)+k,z+h*u+a*w*R*K);
    const c=mix(tint,cream,.205);
    const mid=p(.489,0,.049),tip=p(1,0,0),base=p(0,0,0);
    for(const s of [-1,1]){
      const w=p(.428,s,0),e=p(.747,s*.627,.021),l=p(.196,s*.717,0);
      m.tri(base,l,mid,s<0?tint:c,M.leaf);m.quad(l,w,e,mid,s<0?oil:tint,M.leaf);
      m.tri(mid,e,tip,s>0?c:tint,M.leaf);
    }
  }
  function coil(m,g,x,y,z,r,n=3,c=oat){
    // 绳的圈距沿螺线连续变化，首端搭住木销，收尾自然垂落。
    const p=t=>[x+(r+.041*t)*cos(T*t),y+.012*t+.02*sin(PI*t),z+K*(r+.041*t)*sin(T*t)*1.304];
    const N=Math.round(n*19);
    for(let i=0;i<N;i++)beam(m,g,p(i*n/N),p((i+1)*n/N),.025,i%7===2?wheat:c,M.cloth,4);
    const q=p(n);
    beam(m,g,q,[q[0]-.011,q[1]+.049,z-.859],.026,c,M.cloth,4);
    post(m,g,q[0]-.011,q[1]+.049,z-1,.167,.043,.034,oak,M.cloth,5);
  }
  function cabinet(m,s){
    const {id,interior:f,w,d,tile,lime,accent,pk,dresser:[L,R,Z,Y]}=s;
    const g=s.sideboard,mid=(L+R)/2;
    // 柜底开门、皮带和插销都在横档上。托架在桌面后面收口。
    const closed=['cistern','glazier','ringer','stone'].includes(id);
    if(closed){
      const enter=L+.181,end=R-.181;
      board(m,g,enter,.157,.167,end,Y-.069,Z-.184,oak);
      for(let i=0;i<6;i++){
        const x=enter+(end-enter)*i/6;
        screen(m,g,x+.009,Y-.062,.364,x+(end-enter)/6-.012,Z-.381,i%3?tile:accent,M.plank);
      }
      for(const h of [.342,Z-.549])board(m,g,enter,Y-.116,h,end,Y-.031,h+.156,alder,M.plank,2);
      for(const a of [-1,1])pouch(m,g,mid+a*.126,Y-.011,(Z-.179)*.5,.037,.091,bronze,M.metal,5);
    }else{
      board(m,g,L+.049,.178,.309,R-.049,Y-.034,.494,oak,M.plank,2);
      const count=id==='woodside'?1:2;
      for(let i=0;i<count;i++)willow(m,g,mid+(i-(count-1)*.5)*.816,.486,.497,.842);
    }
    const shelf=(a,b,h,r=.712,c=alder)=>{
      board(m,g,a,.091,h-.167,b,r,h,c);
      screen(m,g,a+.041,r+.003,h-.143,b-.04,h-.11,oat,M.plank);
      for(const x of [a+.148,b-.148])beam(m,g,[x,.088,h-.832],[x,r-.092,h-.159],.049,oak);
    };
    if(id==='potter'){
      // 窑洞墙面两道不等宽的拱，露出晾干、素烧、施釉三种胎色。
      const niches=[[-1.166,.585,7.293,4.967], [.292,.724,8.833,5.443]];
      for(const [x,r,h,deck] of niches){
        arch(m,g,x,.175,h,r,Z,oak,'#644133');
        shelf(x-r-.064,x+r+.064,deck,.784);
      }
      glaze(m,g,-1.127,.544,Z,1.31,rust,0,true);
      glaze(m,g,-1.413,.503,4.967,.828,oat,0);
      glaze(m,g,-.922,.476,4.967,.668,lagoon,0);
      glaze(m,g,.231,.534,Z,1.349,cream,1);
      glaze(m,g,.236,.511,5.443,1.622,'#b46a4a',0,true);
      arch(m,g,.292,.265,8.803,.421,8.226,bronze);
      // 住在这里的花匠把球根晾在窗边，不盖过尚未干透的瓶身。
      const plant=step(g,-2.389,.463);
      beam(m,plant,[0,-.375,9.83],[0,.133,9.83],.037,oak);
      for(const a of [-1,1])beam(m,plant,[0,0,9.806],[a*.294,0,7.493],.017,oat,M.cloth);
      glaze(m,plant,0,0,7.115,.828,accent,1);
      for(let j=0;j<13;j++){
        const a=j*2.39;
        leaf(m,plant,0,0,7.642,.523*cos(a),.219*sin(a),.741*sin(2.89*a)-.21,.279,j%2?fern:'#657c50');
      }
      for(let j=0;j<4;j++)pouch(m,plant,.229*cos(j*1.987),.188*sin(j*1.987),7.899+.34*sin(j*2.21),.081,.174,j%2?wheat:oat,M.cloth,7);
    }else if(id==='glazier'){
      // 成扇形的铅条和彩玻璃嵌在同一副柳叶拱样架上。
      const X=-.395;
      const bead=(x,h,y=.395)=>g(X+x,y,h);
      const violet='#825a62';
      for(const a of [-1,1]){
        board(m,g,X+a*1.108-.055,.182,Z,X+a*1.108+.055,.282,8.818,oak);
        const slope=(t,d=0,y=.297)=>[X+a*(1.094*(1-t**1.68)+d),y,8.447+3.225*t];
        for(let j=0;j<9;j++){
          const t=j/9,h=(j+1)/9;
          beam(m,g,slope(t),slope(h),.074,oak,M.plank,5);
          m.quad(g(...slope(t)),g(...slope(h)),bead(0,8.447+3.225*h,.296),bead(0,8.447+3.225*t,.296),indigo,M.plaster);
        }
        const x=X+a*.527;
        arch(m,g,x,.258,6.775,.456,Z,bronze,ink);
        for(let j=0;j<3;j++)for(const b of [-1,1]){
          const h=4.862+.744*j;
          m.quad(g(x,.369,h-.391),g(x+b*.384,.367,h),g(x,.369,h+.377),g(x+b*.149,.377,h+.035),[aqua,oat,violet][j],M.plaster);
        }
      }
      for(let j=0;j<8;j++){
        const x=-1.043+j*.257;
        m.quad(bead(x,7.029,.291),bead(x+.252,7.029,.291),bead(x+.252,8.448,.291),bead(x,8.448,.291),j%3?indigo:lagoon,M.plaster);
      }
      rosette(m,g,X,.413,8.389,.815,12,aqua,violet);
      rosette(m,g,X,.345,10.626,.182,6,cream,wheat);
      for(let j=0;j<6;j++)glaze(m,g,X-.943+j*.369,.455,Z,.648+.164*coin(j,pk),[red,bronze,fern,aqua,indigo,violet][j],3);
      shelf(-2.59,-1.743,6.82,.533);
      glaze(m,g,-2.198,.375,6.82,.79,indigo,2);
      for(let i=0;i<5;i++)beam(m,g,[-2.198,.378,7.118],[-2.473+.122*i,.37,8.473+coin(7,i)],.024,i%2?oat:alder);
    }else if(id==='ringer'){
      // 曲梁依次吊下三个钟体。铜管以同一根短横木为上止点。
      const arch=(u,h=.0)=>[mid+((R-L)/2-.119)*u,.39,10.955-2.493*u*u+h];
      for(let k=-8;k<8;k++)beam(m,g,arch(k/8),arch((k+1)/8),.103,oak,M.plank,5);
      for(const a of [-1,1]){
        const [x,y,h]=arch(a);
        beam(m,g,[x,.361,Z],[x,y,h],.082,alder);
        beam(m,g,[x,.373,h-1.667],arch(a*.606),.067,oak);
      }
      for(let j=0;j<3;j++){
        const u=(j-1)*.605,[x,y,h]=arch(u),t=j===1?.647:.507,z=7.743+(j===1?.339:j===0?.132:-.282);
        const shape=(j+1)%3;
        beam(m,g,[x,y,h],[x,y,z+t*(1.368*(1.17-shape*.327)+.283)],.018,bronze,M.metal);
        bell(m,g,x,y,z,t,shape,[aqua,wheat,rust][j],tile,1);
      }
      pole(m,g,L+.052,.713,6.058,R-L-.107,0,oak);
      for(const x of [L+.075,R-.071])beam(m,g,[x,.091,6.056],[x,.746,6.056],.048,oak);
      for(let i=0;i<3;i++)bell(m,g,-1.236+i*.884,.441,Z,.483,i%3,[oak,cream,lagoon][i],accent,0);
      beam(m,g,[-2.293,.084,7.142],[-2.293,.523,7.142],.053,oak);
      coil(m,g,-2.293,.304,6.263,.214,2.1,bronze);
    }else domestic(m,s,g,shelf);
  }
  // 其余七户的后墙按一家人的工作留空间，桌上的册子始终能从门边看见。
  function domestic(m,s,g,shelf){
    const {id,accent,dresser:[L,R,Z]}=s;
    if(id==='courtyard'){
      // 树枝顺着编条转过去，绑在庭院背阴处的细木格上。
      const a=-2.058,b=1.364;
      for(let i=0;i<6;i++){
        const x=a+(b-a)*i/5;
        beam(m,g,[x,.264,i?Z:.078],[x,.264,9.417],.043,alder);
        if(i===0||i===5)beam(m,g,[x,.071,9.093],[x,.303,9.084],.033,oak);
      }
      for(let i=0;i<4;i++)beam(m,g,[a-.096,.203,3.332+1.911*i],[b+.081,.203,3.332+1.911*i],.06,oak);
      const branch=t=>[-1.802+2.877*t+.13*sin(13*t),.391+.045*sin(t*21),3.813+5.263*sin(t*2.412)+.354*sin(t*11.811)];
      for(let j=0;j<19;j++){
        const q=branch(j/19),p=branch((j+1)/19);
        beam(m,g,q,p,.049-j*.0017,oak,M.bark,5);
        for(const d of [-1,1]){
          const side=sin(j*3.8+d);
          leaf(m,g,...q,side*.527,.13+.12*cos(j*1.39),d*(.593+.55*coin(14,j)),.275,j%3?fern:'#8e984d');
        }
        if(j%3===1){
          const [x,y,z]=q,t=.115+.078*coin(48,j);
          beam(m,g,q,[x+.074,y+.068,z-.582],.013,fern);
          pouch(m,g,x+.074,y+.078,z-.547,t,t*K,coin(j,33)<.67?'#b34534':'#ce6e41',M.plaster,8);
          for(let k=0;k<4;k++)m.tri(g(x+.038,y+.074,z-.521-t*K),g(x+.086,y+.069,z-.521-t*K),
            g(x+.064+.057*cos(k*1.57),y+.071+.061*sin(k*1.57),z-.655-t*K),red,M.flat);
        }
      }
      glaze(m,g,-1.372,.481,Z,1.21,'#745346',0);
      beam(m,g,[-1.371,.432,Z+1.471],branch(0),.048,oak,M.bark);
      willow(m,g,-.48,.512,Z,1.071,true);
      // 蜂农带来的绞草蜂箱，留一条开口与一道缠带。
      const X=.694,H=2.263,r=j=>.472*Math.sqrt(1-((j+.21)/8.411)**2);
      for(let j=0;j<8;j++)turn(m,g,X,.569,Z+j*H/8,[[r(j)-.013,0],[r(j)+.009,.077],[r(j)-.013,.228],[r(j+1),H/8]],j%2?wheat:'#ba8240',M.cloth,13);
      post(m,g,X,.569,Z+H-.048,.233,.139,.034,alder,M.cloth,7);
      screen(m,g,.578,1.056,Z+.142,.811,Z+.447,ink,M.flat);
      herb(m,g,-2.47,.413,7.946,.857,0,true);
      beam(m,g,[a,.231,7.916],[-2.471,.429,7.946],.041,oak);
    }else if(id==='woodside'){
      // 抬进来的榆木靠在下托上，斜板前是长锯架。留出炭匠和护林人分拣的空当。
      const count=6;
      board(m,g,-2.896,.169,.214,-.855,.921,.476,oak);
      for(let j=0;j<count;j++){
        const x=-2.593+.276*j,u=x+.26+.132*coin(74,j),h=6.792+2.716*coin(j+1,8);
        const p=(a,t,y=0)=>g(x+a+(u-x)*t,.764-.569*t+y,.472+(h-.474)*t+.217*a);
        const c=['#af7750','#c88e59','#d0a367','#b67a48'][j%4];
        m.quad(p(-.103,0),p(.105,0),p(.105,1),p(-.103,1),c,M.plank);
        for(const d of [-.104,.104])m.quad(p(d,0),p(d,1),p(d,1,-.09),p(d,0,-.09),oak,M.plank);
        m.quad(p(-.104,1),p(.104,1),p(.104,1,-.09),p(-.104,1,-.09),oat,M.plank);
        for(const a of [.041,-.074])m.quad(p(a,.073,.003),p(a+.009,.096,.003),p(a+.005,.876,.003),p(a,.837,.003),alder,M.plank);
      }
      for(const a of [-2.86,-.874])beam(m,g,[a,.149,.265],[a,.927,2.681],.053,ink);
      beam(m,g,[-2.873,.877,2.416],[-.854,.877,2.416],.067,oak);
      // 竖压的最上一排少两根，避免木料悬在两根木头的缝外。
      elmRack(m,(x,y,z)=>g(.266+x*.675,y,Z+(z-3.54)*.71));
      const saw=t=>[.523-.429*t,.517,5.133+4.261*t];
      for(let i=0;i<2;i++){
        const [x,y,z]=saw(i);
        beam(m,g,[x-.171,.089,z],[x+.022,y,z],.034,oak);
        beam(m,g,[x-.318,y,z],[x+.389,y,z+.185],.068,alder);
      }
      const p=(u,t)=>g(saw(t)[0]+u,.523,saw(t)[2]);
      beam(m,g,[.249,.516,5.161],[-.184,.51,9.379],.061,oak);
      m.quad(p(.191,.019),p(.342,.02),p(.342,.999),p(.191,.999),iron,M.metal);
      for(let j=0;j<21;j++)m.tri(p(.331,j/21),p(.332,(j+1)/21),p(.389,(j+.361)/21),silt,M.metal);
      for(let j=0;j<5;j++){
        const r=.033+coin(j,51)*.031,z=Z+.016+r*K;
        const q=(t,b)=>g(1.061+.066*j+.058*t+b,.441+.089*j+r*cos(t*8.11),z+K*r*(1-.561*t)*sin(t*8.11));
        for(let i=0;i<11;i++)m.quad(q(i/11,0),q(i/11,.051),q((i+1)/11,.051),q((i+1)/11,0),i%2?oat:wheat,M.plank);
      }
    }else if(id==='cistern'){
      // 守泉人与磨坊主共用的水轮样板。槽辐和桨叶分层，铜标尺在轮旁。
      const wheel=step(g,-.55,.345,6.866);
      const p=(k,r,d=0)=>wheel(r*cos(k*T/32),d,K*r*sin(k*T/32));
      const t=k=>[1.074*cos(k*T/16),0,K*1.074*sin(k*T/16)];
      arch(m,g,-.55,.146,7.14,1.371,Z,alder,'#4f6468');
      for(const r of [.927,1.25]){
        for(let i=0;i<32;i++){
          m.quad(p(i,r),p(i+1,r),p(i+1,r+.077),p(i,r+.077),r>1?bronze:oak,M.plank);
          m.quad(p(i,r),p(i+1,r),p(i+1,r,-.091),p(i,r,-.091),ink,M.plank);
        }
      }
      for(let i=0;i<16;i++){
        if(i%2===0)beam(m,wheel,[0,-.028,0],t(i),.049,alder);
        m.quad(p(2*i,1.191,.033),p(2*i+.424,1.318,.013),p(2*i+.256,1.327,-.176),p(2*i-.269,1.195,-.176),i%2?oak:alder,M.plank);
      }
      rosette(m,g,-.55,.452,6.866,.244,8,lagoon,bronze);
      board(m,g,.974,.169,Z,1.144,.249,9.933,oak);
      for(let i=0;i<15;i++)screen(m,g,1.002,.26,4.356+.331*i,1.137-(i%3===0?0:.059),4.424+.331*i,oat,M.metal);
      glaze(m,g,-1.426,.542,Z,.911,lagoon,0,true);
      glaze(m,g,-.72,.542,Z,.644,indigo,0,true);
      glaze(m,g,.521,.525,Z,1.221,aqua,0,true);
      shelf(-2.787,-2.04,6.347,.585);
      kettle(m,g,-2.404,.386,6.354,.764);
    }else provisions(m,s,g,shelf);
  }
  function bread(m,g,x,z,h,a=0){
    // 烤好的面包伏在底板上，刻痕沿表面曲率向两侧收口。
    const f=step(g,x,.513,z,a);
    const curve=(u,v)=>.598*Math.sqrt(max(0,1-u*u-v*v))+.112;
    const crust=(u,v,k=0)=>f(u*h*.397,v*h*.313,h*curve(u,v)+k);
    const p=(j,i,r=cos(PI*i/8))=>crust(r*cos(T*j/14),r*sin(T*j/14));
    for(let i=0;i<4;i++)for(let j=0;j<14;j++){
      const c=['#a35b30','#c37d43','#da9653','#d49958'][i];
      if(i===3)m.tri(p(j,i),p(j+1,i),crust(0,0),c,M.plaster);
      else m.quad(p(j,i),p(j+1,i),p(j+1,i+1),p(j,i+1),c,M.plaster);
      if(!i)m.quad(p(j,0),p(j+1,0),f(.351*h*cos(T*(j+1)/14),.26*h*sin(T*(j+1)/14),0),f(.351*h*cos(T*j/14),.26*h*sin(T*j/14),0),'#975333',M.plaster);
    }
    for(let j=-1;j<=1;j++)for(let i=-2;i<2;i++){
      const q=(k,d)=>crust(.398*j+k*.118+d*(1-.223*k*k),k*.296,.017);
      m.quad(q(i,-.083),q(i,.083),q(i+1,.083),q(i+1,-.083),oat,M.cloth);
    }
  }
  function provisions(m,s,g,shelf){
    const {id,accent,dresser:[L,R,Z]}=s;
    if(id==='glen'){
      // 用横木压住盛乳凝块的木桶，取下来的熟酪晾在透气木架。
      const X=-.973;
      for(const x of [X-.592,X+.602]){
        board(m,g,x-.064,.186,Z,x+.065,.613,8.531,alder);
        beam(m,g,[x,.679,4.089],[x+(x<X?1:-1)*.466,.663,5.084],.047,oak);
      }
      board(m,g,X-.797,.234,6.766,X+.81,.716,7.245,oak);
      board(m,g,X-.774,.153,8.363,X+.787,.739,8.588,alder);
      post(m,g,X,.468,Z,.955,.371,.447,alder,M.plank,12);
      post(m,g,X,.468,Z+.044,.1,.384,.393,iron,M.metal,12,false);
      post(m,g,X,.468,Z+.709,.098,.437,.447,bronze,M.metal,12,false);
      post(m,g,X,.468,Z+.935,.284,.471,.476,cream,M.cloth,12);
      post(m,g,X,.468,Z+1.184,.235,.452,.439,oak,M.plank,11);
      post(m,g,X,.468,Z+1.405,4.603,.084,.095,oak,M.plank,7);
      for(let i=0;i<9;i++)post(m,g,X,.468,Z+1.575+i*.321,.134,.146,.104,alder,M.plank,7);
      beam(m,g,[X-.562,.481,7.922],[X+.523,.468,7.843],.041,oak);
      shelf(-.187,1.043,5.321,.798);
      for(let i=0;i<2;i++)for(let j=0;j<(i===1?3:2);j++){
        const z=(i?5.327:Z)+j*.562,x=.438+.049*cos(21*j),c='#d09444';
        turn(m,g,x,.508,z,[[.337,0],[.417,.092],[.419,.436],[.36,.536],[0,.543,oat]],c,M.plaster,15);
        turn(m,g,x,.508,z,[[.421,.161],[.422,.338]],cream,M.cloth,15);
      }
      kettle(m,g,X-.251,.419,8.591,.915,iron);
      const x=-2.326;
      beam(m,g,[x,.406,.023],[x,.31,8.403],.041,alder,M.plank,7);
      for(let j=0;j<10;j++){
        const head=k=>[x+.276-.276*cos(PI*k/9),.31,8.403+.825*sin(PI*k/9)];
        beam(m,g,head(j),head(j+1),.039,oak,M.plank,6);
      }
      beam(m,g,[x,.082,4.23],[x,.583,4.24],.028,bronze,M.metal,5);
    }else if(id==='sheaf'){
      const top=6.034;
      shelf(-1.393,1.046,top,.81);
      for(let j=0;j<3;j++){
        bread(m,g,-1.13+j*.778,Z,.849+.032*j,.182*j);
        const x=-1.034+j*.757;
        turn(m,g,x,.513,top,[[.232,0],[.36,.416],[.351,.466,oat],[0,.477,cream]],'#b5824b',M.cloth,12);
        for(let i=0;i<3;i++){
          const r=.262+.046*i;
          turn(m,g,x,.513,top+.054+i*.137,[[r,0],[r+.022,.087]],alder,M.cloth,12);
        }
      }
      beam(m,g,[-1.513,.088,10.416],[-1.511,.452,9.916],.036,oak);
      beam(m,g,[.974,.088,10.416],[.979,.455,9.916],.036,oak);
      pole(m,g,-1.521,.441,9.926,2.501,0,oak);
      for(let j=0;j<2;j++){
        const x=-.842+j*1.164,h=j?7.329:7.821;
        willow(m,g,x,.463,h,1.025);
        for(const side of [-1,1]){
          beam(m,g,[x+side*.344,.477,h+.852],[x,.443,9.927],.017,oat,M.cloth);
          beam(m,g,[x,.213,h+.814],[x+side*.321,.546,h+.843],.022,cream,M.cloth);
        }
        const p=(u,v)=>g(x+.294*u,.563+.318*v+.036*cos(u*14.34),h+.836-.551*v*v+.099*cos(u*9.2+v));
        for(let i=0;i<9;i++){
          const a=i*.22-1,b=a+.22;
          m.quad(p(a,0),p(b,0),p(b,1),p(a,1),i===1||i===7?red:cream,M.cloth);
        }
      }
      // 长面包铲与束好的一小捆麦穗，悬在托架上。
      const X=-2.319;
      board(m,g,X-.338,.261,2.633,X+.339,.351,4.561,alder);
      beam(m,g,[X,.328,4.143],[X,.32,9.116],.039,oak,M.plank,6);
      beam(m,g,[X,.089,8.639],[X,.505,8.635],.034,bronze);
      for(let k=0;k<9;k++){
        const x=X+.185+.598*k/9;
        const b=[x,.398,5.214+.374*coin(k,5)],e=[X-.017+.117*k,.476,6.189+.903*coin(3,k)];
        beam(m,g,b,e,.011,wheat,M.plank,3);
        beam(m,g,e,[e[0],e[1],e[2]+.615],.013,wheat,M.plank,3);
        for(let i=0;i<5;i++){
          const a=i%2?1:-1,u=.118*(i+1);
          m.tri(g(e[0],e[1],e[2]+u-.112),g(e[0]+a*.073,e[1]+.018,e[2]+u+.112),
            g(e[0],e[1],e[2]+u+.039),i%2===0?oat:wheat,M.cloth);
        }
      }
      // 斜挂在两枚墙钉之间，红绳把散落的穗柄压回墙边。
      for(const peg of [X+.012,X+.817])beam(m,g,[peg,.044,5.976],[peg,.563,6.051],.025,oak);
      beam(m,g,[X,.543,6.045],[X+.851,.541,6.071],.029,red,M.cloth);
      beam(m,g,[X,.446,5.985],[X+.851,.449,5.946],.017,wheat,M.cloth);
    }else if(id==='quay'){
      // 针脚不是一把直线。每个绳结同时落在两条下垂的绳索上。
      const x0=-2.817,n=10,H=8;
      const p=(i,j)=>[x0+i*.414+.031*j,.372+.026*cos(i+j),9.984-.591*j-1.379*sin(PI*i/n)-.656*i/n+.103*(i%2)];
      for(let i=0;i<=n;i++){
        if(i>0){
          beam(m,g,p(i-1,0),p(i,0),.023,oat,M.cloth,4);
          beam(m,g,p(i-1,H),p(i,H),.022,silt,M.cloth,4);
        }
        if(i%2===0){
          const [x,y,z]=p(i,0);
          turn(m,g,x,y,z-.312,[[.064,0],[.121,.11],[.121,.344],[.056,.462],[0,.471]],i%4?rust:oat,M.plaster,7);
        }
        if(i<n)for(let j=0;j<H;j++){
          const start=(i+j)%2;
          beam(m,g,p(i+start,j),p(i+1-start,j+1),.018,(i+j)%2?'#6b5041':'#c29b6d',M.cloth,3);
          if(!start&&j>0&&i>0){
            const [x,y,z]=p(i,j);
            post(m,g,x,y,z-.052,.107,.037,.036,silt,M.cloth,4,false);
          }
        }
      }
      for(const i of [0,n]){
        const [x,y,z]=p(i,0);
        beam(m,g,[x,.091,z+.124],[x,y+.078,z],.05,oak);
        beam(m,g,p(i,0),p(i,H),.023,alder,M.cloth);
      }
      const x=-1.875;
      beam(m,g,[x,.086,3.827],[x,.726,3.837],.043,alder,M.plank,6);
      coil(m,g,x,.568,2.694,.286,2.81);
      // 还没出港的船模放在两只带龙骨槽的木墩上。
      for(const a of [-1,1])board(m,g,a*.393-.078,.331,Z,a*.393+.078,.796,Z+.411,oak);
      boat(m,g,0,.624,Z+.182,1.079);
      stack(m,g,.981,.457,Z,4,2);
    }else{
      const wall=step(g,-.324,.155,Z);
      arch(m,wall,0,.069,4.318,1.164,0,oak,'#805746');
      for(let x=-3;x<3;x++)for(let j=0;j<4;j++){
        const a=x*.369,h=j*.96+.026;
        screen(m,wall,a,.107,h,a+.355,h+.923,(x+j)%2===0?'#a5785f':'#be9974');
      }
      pole(m,wall,-1.314,.447,4.909,2.583,0,iron);
      for(let i=0;i<3;i++){
        const x=(i-1)*.714,z=2.737-.207*(i%2),c=i===1?iron:bronze;
        beam(m,wall,[x,.45,z+.421],[x,.432,4.947],.044,c,M.metal,6);
        const p=(k,r,v)=>wall(x+cos(k*T/15)*r,.452+v,z+sin(k*T/15)*r*K);
        for(let j=0;j<15;j++){
          m.quad(p(j,.326,0),p(j+1,.326,0),p(j+1,.244,-.097),p(j,.244,-.097),c,M.metal);
          m.tri(p(j,.247,-.097),p(j+1,.247,-.097),wall(x,.355,z),i%2?iron:'#8e4d36',M.metal);
        }
      }
      for(const x of [-1.488,.726])beam(m,g,[x,.086,Z+4.941],[x,.642,Z+4.943],.038,oak);
      kettle(m,g,-.972,.417,Z,1.083,bronze);
      glaze(m,g,.054,.486,Z,.995,cream,1);
      glaze(m,g,.667,.485,Z,.764,rust,2,true);
      board(m,g,-2.697,.084,5.132,-1.986,.659,5.341,oak);
      herb(m,g,-2.337,.401,5.302,1.028,1,true);
    }
  }
  function workshop(m,s){
    const {interior:f,w,d,id,accent,tile}=s;
    // 睡铺收在带帏幔的高龛，木工架沿墙折回。工作面两侧分别留师傅与访客的位置。
    // 梯在两幅帘之间。白天束起，两张脸都不被布面穿过。
    const postFace=step(f,-w+1.418,s.shifts[0],0,-PI/2);
    const tint=id==='ringer'?accent:id==='stone'?oil:tile;
    for(const a of [-1,1]){
      const x=a<0?-1.771:1.731;
      const q=(u,t,h=0)=>postFace(x-a*(.133+.049*sin(t*6.2)+.28*t*t)*u,
        .143+.023*cos(u*18.85)-.046*sin(t*4.2)+h,1.448+6.784*t+.114*u+.023*sin(u*12.41));
      for(let i=0;i<7;i++)for(let j=0;j<11;j++){
        const u=j/11,r=(j+1)/11,t=i/7,h=(i+1)/7;
        m.quad(q(u,t),q(r,t),q(r,h),q(u,h),i===3?oat:tint,M.cloth);
      }
    }
    // 帘头短穗只在床檐上，不放低垂的布料横过上铺。
    pole(m,postFace,-1.792,.081,8.228,3.541,0,oak);
    tapestry(m,postFace,-1.745,.284,7.701,3.458,.642,tint,wheat,.081,8.228,true);
    const g=step(f,w-.227,0,0,PI/2);
    // 背墙敲小钉，常用工具悬在窗边。
    const h=step(f,0,-d+.092);
    if(id==='potter'){
      const x=w-1.138,j=step(h,x,0);
      const n=16;
      for(let k=0;k<5;k++)for(let i=0;i<n;i++){
        const u=(i+(k%2)*.5)/n;
        const p=(v,y)=>j(.887*cos(PI*v),.54+.694*sin(PI*v),.203+.638*(k+y));
        const a=u+.002,b=min(1,u+.058);
        const c=[rust,'#9f654a','#b57052','#a37154'][floor(coin(k,i)*4)];
        if(i>=5&&i<=10&&k<=2)continue;
        m.quad(p(a,0),p(b,0),p(b,.963),p(a,.963),c,M.rock);
      }
      const q=step(g,2.166,.043);
      for(let i=0;i<3;i++){
        board(m,q,-.441,-.19,2.166+i*1.636,.764,.502,2.316+i*1.636,oak);
        // 深口碗的最大口径比瓶腹大。两只碗之间和转角花架旁都要能留一只手的位置。
        for(let k=0;k<2;k++)glaze(m,q,-.109+k*.563,.258,2.32+i*1.636,(i===2?.723:.54)+.044*coin(k,i),i%2?rust:oat,i===2?0:1);
      }
      for(const a of [-1,1])for(let i=0;i<4;i++){
        const p=(t,j)=>s.desk.f(a*(.726+.021*j),.028+.267*cos(j*2.099),1.366+t);
        m.stem(p(0,i),p(.182+i*.04,i),.017,.043,wheat,M.plank,5);
      }
    }else if(id==='glazier'){
      // 玻璃样板架，侧边几根铜梃在桌面上冲出不同的拱形。
      const q=step(s.desk.f,0,.004,2.925);
      for(let i=0;i<13;i++){
        const a=T*i/13+.122;
        const p=(t,v)=>q(t*cos(a+v),t*sin(a+v),.024);
        m.quad(p(.822,.02),p(.954,.006),p(1.115,.442),p(.893,.447),[indigo,aqua,red,cream,bronze][i%5],M.plaster);
      }
      rosette(m,g,2.037,.061,6.137,.753,12,indigo,red);
      beam(m,g,[2.037,-.167,6.137],[2.037,.058,6.137],.109,oak);
      const a=step(g,2.159,.014);
      board(m,a,-.48,-.164,2.388,.472,.26,2.516,oak);
      for(let i=0;i<8;i++){
        const x=i*.113-.392;
        board(m,a,x,.03,2.51,x+.061,.224,2.87+1.211*coin(i,7),[aqua,'#d59764',rust,indigo][i%4],M.plaster);
      }
    }else if(id==='ringer'){
      // 从房梁垂下的吊样，由长至短；最下一个铃舌仍在头顶之外。
      beam(m,f,[-1.917,-1.49,10.92],[1.764,-1.49,10.92],.067,oak);
      for(const a of [-1,1])beam(m,f,[a*1.669,-1.49,10.94],[a*1.669,-.6*d,s.top-.673],.037,bronze,M.metal,5);
      for(let i=0;i<6;i++){
        const x=-1.576+i*.604,z=9.062+.213*i;
        post(m,f,x,-1.49,z,10.93-z,.017,.019,bronze,M.metal,4,false);
        bell(m,f,x,-1.49,z,.267,i%3,[bronze,accent,aqua][i%3],i%2?cream:rust,1);
      }
      const q=step(h,0,.62,4.739,0);
      for(let n=0;n<9;n++){
        const x=-1.242+.262*n,H=.51+.213*(n%5);
        post(m,q,x,0,.962-H,H,.042,.051,bronze,M.metal,7);
        beam(m,q,[x,0,1.34],[x,0,.911],.011,ink);
        post(m,q,x,0,.968-H,.067,.063,.061,wheat,M.metal,7);
      }
    }else if(id==='stone'){
      // 备餐架。锅、砧板与鲜菜都在实际的账页一侧。
      const q=step(g,2.118,.002);
      for(let i=0;i<3;i++){
        const a=i*.391-.484;
        beam(m,q,[a,-.149,7.52],[a,.253,7.62],.047,oak);
        const p=j=>q(a+.237*cos(j*T/14),.127,5.848+.575*sin(j*T/14));
        for(let j=0;j<14;j++)m.tri(p(j),p(j+1),q(a,.227,5.861),i?bronze:iron,M.metal);
        beam(m,q,[a,.127,6.305],[a,.267,7.661],.053,oak);
      }
      const e=step(s.desk.f,0,0,2.903);
      for(let k=0;k<4;k++)cloth(m,e,-1.31+.071*k,.391,.004,.032,.236,accent);
    }
  }
  function sideLight(m,s,a){
    const {interior:f,w,pk,accent,tile}=s;
    const n=s.bunks(a);
    // 窗的位置随整间反转，帘杆与透光洞共用方向。上铺只挂短帘。
    const q=step(f,0,0,0,-a*PI/2),g=step(q,0,w);
    const center=s.flip*(a*s.flip<0?.316:-.723),high=n>1;
    for(const k of [-1,1]){
      const x=center+.961*k;
      beam(m,g,[x,-.137,3.77],[x,-.137,7.894],.067,oak);
      beam(m,g,[x,-.138,7.798],[center,-.138,9.026],.069,oak);
    }
    board(m,g,center-1.139,high?-.188:-.302,3.756,center+1.133,-.095,4.004,alder);
    beam(m,g,[center,-.057,4.022],[center,-.057,8.92],.039,ink);
    beam(m,g,[center-.932,-.061,6.307],[center+.933,-.061,6.307],.042,oak);
    const airy=['glen','courtyard','glazier','potter'].includes(s.id);
    const blinds=['woodside','quay','ringer'].includes(s.id);
    if(blinds){
      // 沿海用可束起的竹帘。端部挽结与卷芯都靠在上槛。
      const layers=high?3:6, stop=9.53-.231*layers;
      for(let j=0;j<layers;j++){
        const h=stop+j*.231;
        board(m,g,center-1.139,-.211,h,center+1.14,-.137,h+.195,j%2?alder:'#b98758',M.plank,2);
      }
      beam(m,g,[center-1.196,-.239,stop],[center+1.191,-.239,stop],.087,oak,M.plank,7);
      for(const b of [-.73,.724]){
        beam(m,g,[center+b,-.268,stop-.107],[center+b,-.248,9.528],.016,oat,M.cloth);
        beam(m,g,[center+b,-.081,9.524],[center+b,-.279,9.526],.028,iron,M.metal);
      }
    }else{
      beam(m,g,[center-1.197,-.241,9.305],[center+1.197,-.241,9.305],.05,oak);
      for(const b of [-1,1])beam(m,g,[center+1.136*b,-.08,9.243],[center+1.136*b,-.253,9.309],.037,bronze,M.metal);
      if(high||airy){
        const tint=s.id==='glazier'?violet:airy?'#edd7ae':accent;
        const p=(u,t)=>g(center+(2*u-1)*1.132,-.233-.031*cos(u*T*6)-.038*t,9.317-(.743+.605*abs(cos(u*PI*2.273)))*t);
        for(let j=0;j<24;j++){
          const l=j/24,r=(j+1)/24;
          m.quad(p(l,0),p(r,0),p(r,.868),p(l,.868),tint,M.cloth);
          m.quad(p(l,.868),p(r,.868),p(r,1),p(l,1),high?oat:tile,M.cloth);
        }
      }
      if(!high)for(const k of [-1,1]){
        const edge=airy?.411:.601,H=airy?4.24:5.37;
        const p=(j,t)=>g(center+k*(.924+(j-.592)*(edge-.33*sin(t*PI))+.159*sin(3.162*t)),
          -.222-.052*cos(j*20.37)-.121*sin(t*PI),9.318-H*t+.052*sin(j*12.674+t));
        for(let i=0;i<9;i++)for(let j=0;j<8;j++){
          const x=i/9,y=j/8,b=(i+1)/9,t=(j+1)/8;
          m.quad(p(x,y),p(b,y),p(b,t),p(x,t),j===5?wheat:airy?cream:accent,M.cloth);
        }
      }
    }
    if(n===1){
      glaze(m,g,center+.393,-.239,4.008,.511,s.tile,2);
      herb(m,g,center+.393,-.239,4.329,.584,pk);
    }
  }
  // 门旁两扇小窗的内框与街面同一孔。寝具靠窗的下半截挂短帘，其余留作晒种、摆壶或看天。
  function streetLight(m,s,a){
    const {interior:f,w,d,accent,tile,id,pk}=s;
    const x=(w+1.181)*a*.505,g=step(f,x,d,0,PI);
    board(m,g,-.677,.113,3.749,.677,.326,3.991,alder,M.plank,2);
    if(!s.frontCap)board(m,g,-.574,.091,7.583,.574,.187,7.925,oak,M.plank,2);
    else for(const j of [-1,1])beam(m,g,[j*.53,.131,7.79-s.frontCap],[0,.131,7.79],.054,oak);
    if(a<0&&!s.rear||s.bunks(a)>1||id==='cistern'&&a>0){
      // 只有窗下缘做遮挡，立在桌旁仍然看得见门外。
      beam(m,g,[-.71,.181,5.839],[.71,.181,5.839],.033,bronze,M.metal,5);
      for(const k of [-1,1])beam(m,g,[k*.639,.067,5.828],[k*.639,.22,5.828],.018,iron,M.metal);
      const trim=s.work?tile:accent;
      const p=(u,t)=>g((u-.5)*1.217,.201+.031*sin(34*u)+.042*t,5.854-t*(1.421+.097*cos(34*u)));
      for(let j=0;j<17;j++){
        const l=j/17,r=(j+1)/17;
        m.quad(p(l,0),p(r,0),p(r,.854),p(l,.854),j%4===0?oat:cream,M.cloth);
        m.quad(p(l,.854),p(r,.854),p(r,1),p(l,1),trim,M.cloth);
      }
      return;
    }
    // 临街窗台不用每户都堆东西。朝海一侧没有吊草，风进得来。
    if(s.rear||id==='glazier'||id==='glen')return;
    const b=step(g,0,.151);
    board(m,b,-.566,-.063,3.711,.565,.317,3.984,oak);
    glaze(m,b,.219,.105,3.99,.513,tile,2);
    if(id!=='stone')herb(m,b,.219,.105,4.453,.671,pk);
    if(id==='sheaf'||id==='stone'){
      beam(m,b,[-.621,.051,7.94],[.614,.051,7.94],.043,oak);
      for(const x0 of [-.47,.482]){
        beam(m,b,[x0,-.073,7.928],[x0,.203,7.928],.021,bronze,M.metal);
        herb(m,b,x0,.169,7.923,.497,pk+(x0>0?1:0),true);
      }
    }
  }
  function finish(m,s){
    const {interior:f,w,d,accent,tile,pk,top}=s;
    for(const bed of s.beds)quilt(m,bed);
    for(const a of [-1,1]){
      if(!s.rear||a>0)sideLight(m,s,a);
      board(m,f,a*w-.151,-d+.139,2.314,a*w+.151,d-.14,2.585,oak);
      // 梁托、窗角和门边的挂钩，挡住泥墙与立柱的接缝。
      for(const l of [-1,1]){
        const x=(w-.227)*a,y=(d-.218)*l;
        board(m,f,x-.119,y-.121,-.042,x+.119,y+.117,top-.489,oak);
        beam(m,f,[x,y,top-4.286],[x-a*1.272,y,top-.301],.127,oak);
        beam(m,f,[x,y,top-3.676],[x,y-1.141*l,top-.449],.117,oak);
      }
      beam(m,f,[a*1.217,d-.236,8.491],[a*2.734,d-.179,11.024],.109,alder);
      streetLight(m,s,a);
    }
    const l=step(f,...s.lamp);
    if(s.style===1){
      for(let j=0;j<12;j++){
        const p=(u,z,r)=>l(r*cos(u*T/12),r*sin(u*T/12),z);
        m.quad(p(j,-.377,.184),p(j+1,-.377,.184),p(j+1,.384,.287),p(j,.384,.287),
          j%3===0?accent:j%2===1?'#ffdb92':'#e2ab60',j%3===0?M.metal:M.glow);
      }
    }
    turn(m,l,0,0,-.573,[[.053,.022],[.196,.147],[.209,.21],[.169,.247]],bronze,M.metal,8);
    for(let j=0;j<6;j++){
      const x=sin(T*j/6),y=cos(T*j/6),r=s.style===1?.279:.191;
      beam(m,l,[.192*x,.192*y,-.397],[r*x,r*y,.389],.018,iron,M.metal);
    }
    if(s.style===2||s.style===0){
      const col=s.style===0?rust:lagoon;
      turn(m,l,0,0,.301,[[.364,.14],[.474,.024,bronze],[.448,.104,col],[.331,.247,col],[.159,.401,col],[.091,.406,wheat]],s.tile,M.metal,13);
    }
    floorMat(m,s);
    hearth(m,s);cabinet(m,s);
    if(s.work)workshop(m,s);
  }
  function floorMat(m,{interior:f,pk,id,accent}){
    // 灶房和木作间需常扫地。草芯编的圆席、窑前长毡与船舱踏垫随门口空处定尺寸。
    if(id==='woodside'||id==='stone')return;
    const [col,second,line,edge]=weaves[id];
    const xy=step(f,.089,1.119,.093,(coin(31,pk)-.5)*.313);
    const R=(x,y,z=0)=>xy(x*(id==='potter'?.84:id==='glazier'?1.052:1),y*(id==='quay'?.716:id==='ringer'?.866:1),z);
    if(['courtyard','glen','sheaf'].includes(id)){
      const p=(j,r,h=0)=>R(1.098*r*cos(T*j/24),.913*r*sin(T*j/24),h);
      for(let i=0;i<24;i++){
        const j=i+1,k=(i+pk)%3,arm=id==='courtyard'?3:id==='glen'?4:2;
        m.tri(p(i,1),p(j,1),p(0,0),k===1?'#b48b60':'#a77952',M.cloth);
        m.quad(p(i,.831,.007),p(j,.831,.007),p(j,.953,.008),p(i,.953,.008),k?line:second,M.cloth);
        m.quad(p(i,.718,.006),p(j,.718,.006),p(j,.754,.007),p(i,.754,.007),edge,M.cloth);
        if(i%arm===0){
          const a=arm*.5,b=id==='courtyard'?.468:.336;
          m.quad(p(i,.086,.013),p(i+a,b,.013),p(i,.651,.014),p(i-a,b,.013),id==='glen'||k?line:accent,M.cloth);
          if(id==='courtyard')m.quad(p(i,.176,.018),p(i+.556,b,.019),p(i,.525,.021),p(i-.556,b,.019),second,M.cloth);
        }
      }
      return;
    }
    cloth(m,R,-1.195,-.933,0,2.39,1.864,col);
    for(const a of [-1,1]){
      cloth(m,R,-1.191,a*.814,.011,2.386,.034,line);
      cloth(m,R,a*1.084,-.912,.009,.03,1.814,edge);
      for(let i=0;i<19;i++){
        const y=1.838*i/19-.921;
        cloth(m,R,a*1.194,y,0,a*(.048+.056*coin(pk,i)),.047,line);
      }
      if(id==='cistern'||id==='quay'){
        // 水巷的图样像从两边回来的波浪。临海踏垫更短，色带也更稀。
        const n=id==='quay'?3:5;
        for(let i=0;i<n*2;i++){
          const x=i*.978/n-.971,X=x+.978/n;
          const u=a*(i%2?.62:.378),v=a*(i%2?.378:.62);
          m.quad(R(x,u,.017),R(X,v,.017),R(X,v-a*.122,.017),R(x,u-a*.122,.017),line,M.cloth);
        }
      }else for(let j=0;j<7;j++){
        const x=j*.274-.816;
        m.quad(R(x,.697*a,.014),R(x+.085,.597*a,.013),R(x,.484*a,.015),R(x-.085,.597*a,.015),j%2?edge:line,M.cloth);
      }
    }
    if(id==='glazier'){
      // 作坊柜上的花窗在门垫上缩成六片色玻璃。
      const p=(a,r)=>R(cos(a)*r*1.707,sin(a)*r,.019);
      for(let j=0;j<6;j++){
        const a=j*PI/3;
        m.quad(p(a,.023),p(a-.399,.227),p(a,.463),p(a+.399,.227),j%2?line:edge,M.cloth);
      }
      return;
    }
    for(const a of [-1,0,1]){
      const x=a*.637;
      const size=id==='quay'||id==='cistern'?.143:id==='ringer'&&a?.188:.257;
      for(const t of [1,.657,.345]){
        const r=t*size,z=.028-.013*t;
        m.quad(R(x-r,0,z),R(x,r*1.339,z),R(x+r,0,z),R(x,-r*1.339,z),t<.5?edge:t>.8?line:second,M.cloth);
      }
    }
  }
  // 工作台上读到的家账。账页压在木封面上，航图、木样和种苗单横向卷收，近看仍有纸背。
  function ledger(m,s){
    const {desk:{f,tw:w},id,accent}=s;
    const rolled=['quay','woodside','courtyard'].includes(id);
    const sheet=(x,y,h=0)=>f(x,y,3.021+h+(rolled?.022*cos(y*9+x*2):
      .094*sin(PI*abs(x)/.843)+.039*abs(x))+.012*sin(y*13.8+4.32*x));
    const R=rolled?.498:.636,N=14;
    for(let i=0;i<N;i++){
      const x=R*(2*i/N-1),X=R*(2*(i+1)/N-1);
      for(let j=0;j<3;j++){
        const y=-.327+.214*j,Y=y+.214;
        m.quad(sheet(x,y),sheet(X,y),sheet(X,Y),sheet(x,Y),i<7||rolled?'#efdcb1':'#e6c494',M.cloth);
      }
      for(const v of [-.327,.315]){
        m.quad(sheet(x,v),sheet(X,v),f(X,v,2.989),f(x,v,2.989),oat,M.cloth);
      }
    }
    for(const a of [-1,1]){
      if(!rolled){
        m.quad(sheet(a*R,-.327),sheet(a*R,.315),f(a*R,.315,2.989),f(a*R,-.327,2.989),oat,M.cloth);
        continue;
      }
      // 将平纸边连续卷成螺线，正反色取自纸张内外层。收起时卷芯仍可看出厚度。
      const r=id==='courtyard'?.091:.082;
      const spiral=(j,t)=>{
        const v=j*PI/7,step=r*(1-j*.031);
        return f(a*(R+step*sin(v)),t,3.02+(r-step*cos(v))*K+.01*cos(10*t));
      };
      for(let j=0;j<25;j++){
        m.quad(spiral(j,-.33),spiral(j+1,-.33),spiral(j+1,.32),spiral(j,.32),j<7?oat:j<17?cream:'#bf8d5e',M.cloth);
        for(const v of [-.33,.32]){
          const edge=k=>{const p=spiral(k,v);p[2]+=.022;return p;};
          m.quad(spiral(j,v),spiral(j+1,v),edge(j+1),edge(j),alder,M.cloth);
        }
      }
      beam(m,f,[R*a,-.397,3.02+r*K],[R*a,.387,3.02+r*K],.019,bronze,M.metal,6);
    }
    if(id==='quay'){
      const bank=(j,d=0)=>sheet(-.422+.061*j,-.046+.134*sin(4.714*j/14)+.046*sin(11.635*j/14)+d,.023);
      for(let j=0;j<14;j++){
        m.quad(bank(j),bank(j+1),sheet(-.422+.061*(j+1),-.264,.02),sheet(-.422+.061*j,-.264,.02),'#90b3a2',M.cloth);
        m.quad(bank(j),bank(j+1),bank(j+1,.018),bank(j,.018),oak,M.cloth);
      }
      rosette(m,f,-.256,.174,3.096,.103,8,iron,accent,true);
    }else{
      for(const a of [-1,1])for(let j=0;j<(a===1?4:5);j++){
        const y=-.226+j*.102,x=.051*a,X=x+a*R*(.416+.337*coin(j,s.pk));
        m.quad(sheet(x,y,.029),sheet(X,y,.029),sheet(X,y+.017,.029),sheet(x,y+.017,.029),silt,M.flat);
        if((j+s.pk)%3===2)screenTick(j,a,y);
      }
      function screenTick(j,a,y){
        const x=a*R*.831;
        m.tri(sheet(x-.013,y+.018,.034),sheet(x+.015,y-.029,.034),sheet(x+.025,y+.044,.034),rust,M.flat);
      }
      const seal=(j,r,h)=>sheet(R*.622+r*cos(j*T/11),.191+r*sin(j*T/11),h);
      for(let j=0;j<11;j++){
        m.quad(seal(j,.078,.023),seal(j+1,.078,.023),seal(j+1,.073,.066),seal(j,.073,.066),red,M.plaster);
        m.tri(seal(j,.073,.066),seal(j+1,.073,.066),seal(j,0,.049),rust,M.plaster);
      }
    }
    const a=['stone','cistern','woodside'].includes(id)?1:-1,X=(w-.261)*a;
    post(m,f,X,-.041,2.903,.287,.107,.128,iron,M.metal,7);
    post(m,f,X,-.041,3.181,.081,.128,.084,bronze,M.metal,7);
    const tone=id==='quay'||id==='cistern'?'#c3cfcc':id==='glen'||id==='sheaf'?'#dcbd90':'#e4d3b0';
    Q.kit.quill(m,f,X,-.041,3.217,a*(.263+.083*coin(s.pk)), -.073-.084*coin(s.pk,43),1.432,s.pk,tone);
    const u=-X;
    if(id==='stone')bread(m,f,u+.088,2.903,.631,0);
    else if(id==='woodside')glaze(m,f,u,.051,2.903,.679,oil,2,true);
    else if(id==='cistern')glaze(m,f,u,.015,2.903,.652,aqua,3);
    else if(id==='courtyard')pouch(m,f,u,0,3.236,.135,.336,rust,M.plaster,8);
    else if(id==='glen'){
      post(m,f,u,0,2.903,.361,.156,.145,oak,M.plank,7);
      post(m,f,u,0,3.222,.066,.161,.146,cream,M.plaster,7);
    }else if(id==='quay'){
      post(m,f,u,0,2.903,.158,.219,.229,bronze,M.metal,11);
      rosette(m,f,u,0,3.068,.196,8,ink,red,true);
    }else glaze(m,f,u,.029,2.903,.591,accent,1);
  }
  const bodies=['#b96145','#d19168','#995640'],glazes=[lagoon,indigo,'#a3594d'],ties=[rust,wheat,indigo];
  const palette=(d={})=>[d.glaze>=0?glazes[d.glaze]:(bodies[d.form]||bodies[0]),ties[d.tie]||cream];
  function craft(m,s,t,d) {
    const {id,pk,desk:{f}}=s;
    d=P.VILLAGE_BOOK?.preview(id)||d;
    const ready=d?.form>=0,shape=ready?d.form:0;
    const [c,a]=palette(d);
    m.pk(pk);
    if(id==='potter'){
      const k=step(f,0,0,2.821,d?.preview?t*1.794:ready?.137:t*.227);
      turn(m,k,0,0,.017,[[.706,0],[.777,.115],[.701,.175],[0,.183]],alder,M.plank,24);
      turn(m,k,0,0,.192,[[.566,0],[.572,.018],[.632,.018],[.637,0]],oat,M.plaster,24);
      bell(m,k,0,0,.217,.834,shape,bodies[shape],rust,0);
      post(m,k,0,0,1.503-.41*shape,.074,.068,.06,ink,M.plaster,8);
    }else if(id==='glazier'){
      const q=step(f,0,.031,2.923);
      cloth(m,q,-.794,-.47,.007,1.571,.913,'#d5bb8a',.026);
      rosette(m,q,0,.05,.039,.437,7,lagoon,c,true);
      for(let j=0;j<3;j++)glaze(m,q,-.779+j*.774,-.363,.019,.614,glazes[j],3);
      bell(m,q,-.497,.091,.065,.514,shape,ready?c:cream,lagoon,0);
      beam(m,q,[.663,.342,.031],[1.113,-.217,.071],.029,alder);
      beam(m,q,[1.111,-.212,.073],[1.183,-.312,.098],.048,c,M.cloth);
    }else{
      const q=step(f,0,0,2.913);
      for(const x of [-.716,.722]){
        post(m,q,x,-.1,0,3.539,.063,.073,alder,M.plank,7);
        post(m,q,x,-.1,0,.418,.155,.118,oak,M.plank,6);
      }
      beam(m,q,[-.846,-.1,3.481],[.843,-.1,3.481],.074,oak);
      beam(m,q,[0,-.1,3.514],[0,-.1,1.572],.022,cream,M.cloth);
      bell(m,q,0,-.099,1.518,.679,shape,ready?c:bronze,a,1);
      for(let j=0;j<3;j++){
        const x=-1.139;
        post(m,q,x,.139,j*.236,.243,.203,.203,ties[j],M.cloth,10);
        post(m,q,x,.139,j*.236+.207,.064,.227,.227,oat,M.plank,10);
      }
      glaze(m,q,.914,.264,.02,.583,lagoon,1);
    }
    m.pk(0);
  }
  function suspended(m,t,d,hung){
    const f=(x,y,z)=>[Q.arch.u+x,Q.arch.v+y,Q.arch.z+z];
    const [c,a]=palette(d);
    m.pk(Q.arch.pk);
    beam(m,f,[0,0,10.856],[0,0,8.433],.028,bronze,M.metal,5);
    const hit=P.VILLAGE_BOOK?.beat(),lag=hit?(performance.now()-hit.at)/1000:10;
    const impulse=lag>=0?Math.exp(-2.469*lag)*.286:0;
    const sway=sin(t*2.07)*.0184+impulse*sin(lag*14.17);
    const k=(x,y,z)=>{
      const h=(z-8.463)/K;
      return f(x*cos(sway)-h*sin(sway),y,8.463+K*(h*cos(sway)+x*sin(sway)));
    };
    const shape=d?.form??0;
    bell(m,k,0,0,8.436-.871*(1.434*(1.17-shape*.327)+.191),.871,shape,hung?c:cream,hung?a:rust,2);
    m.pk(0);
  }
  function show(m,o){
    const player=o.player||o.viewer,t=o.t||0;
    if(!player||!Number.isFinite(player.u))return;
    const {u,v}=player;
    const state=P.G?.save?.econ?.metro,d=state?.windcraft||{};
    for(const s of Q.homes){
      const dist=hypot(u-s.cx,v-s.cy);
      if(dist>13.682)continue;
      const [x,y]=s.local(u,v);
      if(dist<7.643||y>0&&abs(x)<.43*y+1.43){
        P.g3.detail(m,'interior-'+s.id,g=>finish(g,s));
        if(s.pk<=7462)craft(m,s,t,d);
        else P.g3.detail(m,'book-'+s.id,g=>ledger(g,s),s.pk);
        if(P.TOWNLIFE?.heated?.(s)!==false)flames(m,s,t);
      }
    }
    if(hypot(u-Q.arch.u,v-Q.arch.v)<19.376)suspended(m,t,d.hung,!!d.hung);
    m.pk(0).at(0,0,0);
  }
  // 熄灯后仍在家的人。复用同一户籍、出勤时段和角色外观，休息时不复制街上值勤或返家的人。
  function resting(s,sec,seen){
    return s.household.map((p,i)=>{
      const h=sec/3600,leisure=seen.has(p.id);
      const bed=s.beds[i];
      if(leisure||!(h<bed.wake||h>=bed.sleep))return null;
      return {p,i,bed};
    }).filter(Boolean);
  }
  function dreaming(m,s,obj){
    const {p,i,bed}=obj,{f,z}=bed,[skin,hair,shirt,,pants]=P.METRO3D.appearance(p.id);
    const {u,v,yaw,a,k,n,edge,height,bend}=pillowPose(bed);
    const q=step(f,u,v,z+height,yaw),center=q(0,0,0);
    const curls=['potter','miller','market','courier','boatwright'].includes(p.id);
    const braid=['garden','glazier','tiller','keeper','dairy','charcoal','reaper','cook'].includes(p.id);
    // 面部和额发共用一个枕上转角，耳后留发束的空间。
    const face=(l,c,t=1)=>{
      const theta=c+a;
      return q(.367*k*t*sin(l),.361*k*t*sin(theta)*cos(l),.923*k*t*cos(theta)*cos(l));
    };
    const outward=point=>{
      const x=point[0]-center[0],y=point[1]-center[1],z=(point[2]-center[2])/K,r=hypot(x,y,z)||1;
      return [x/r,y/r,z/r];
    };
    const started=m.nFn;
    m.nFn=outward;
    const vertex=(u,v)=>face(-PI/2+u*PI/10,T*v/n);
    for(let h=0;h<10;h++)for(let j=0;j<n;j++){
      if(h>0)m.tri(vertex(h,j),vertex(h+1,j),vertex(h,j+1),skin,M.flat);
      if(h<9)m.tri(vertex(h,j+1),vertex(h+1,j),vertex(h+1,j+1),skin,M.flat);
    }
    const cap=(j,u)=>face(edge(j)+(PI*.5-edge(j))*u,j*T/n,1.061+.061*sin(u*PI));
    const honey=mix(hair,wheat,.082);
    for(let j=0;j<n;j++){
      for(let h=0;h<3;h++){
        const lo=h/4,hi=(h+1)/4;
        m.quad(cap(j,lo),cap(j+1,lo),cap(j+1,hi),cap(j,hi),h===1?honey:hair,M.flat);
      }
      m.tri(cap(j,.75),cap(j+1,.75),cap(j,1),hair,M.flat);
    }
    for(let j=-3;j<3;j++){
      const tip=face(max(.29,edge(j+.32)-.146-.119*coin(s.pk,j)),T*(j+.674)/n,1.086);
      m.tri(cap(j,.268),cap(j+1,.281),tip,hair,M.flat);
      m.tri(cap(j+.191,.341),cap(j+.298,.322),tip,honey,M.flat);
    }
    // 红晕画在两颊，沿同一曲率向肤色淡出。避免睡着后两颊变成两个硬珠子。
    for(const d of [-1,1]){
      const c=face(-.222,d*.672,1.023),shade=mix(skin,red,.294);
      const cheek=j=>face(-.222+.112*sin(T*j/10),d*.672+.197*cos(T*j/10),1.015);
      for(let j=0;j<10;j++){
        const b=cheek(j),e=cheek(j+1);
        m.triN(c,b,e,outward(c),outward(b),outward(e),shade,skin,skin,M.flat);
      }
    }
    m.nFn=started;
    // 额发与垂在枕头上的松散发束分别塑形。
    if(braid||curls)for(const d of [-1,1])for(let j=0;j<4;j++){
      const r=(braid?.084:.073)*(1-j*.115);
      const pos=q(.058-.058*j, d*(.304+.064*sin(j*1.079)-.008*j),-.253+.018*j);
      m.ball(...pos,r*1.196,r*K,hair,M.flat,4,7);
      if(j===3&&braid)m.ball(...q(-.136,d*.271,-.189),.037,.116,pants,M.cloth,4,7);
    }
    const stitch=(e,rot,w,c,thick)=>{
      const p=t=>face(e-.073*sin(PI*t),rot+(t-.5)*w,1.033);
      for(let j=0;j<4;j++)m.stem(p(j/4),p((j+1)/4),thick*(j===0?.436:1),thick*(j===3?.436:1),c,M.flat,5);
    };
    for(const d of [-1,1]){
      stitch(.024,d*.426,.462,ink,.013);
      stitch(.256,d*.435,.297,hair,.009);
      m.ball(...face(-.124,d*1.38),.058,.17,skin,M.flat,5,7);
    }
    m.ball(...face(-.224,0,1.019),.036,.095,skin,M.flat,5,7);
    stitch(-.438,0,.322,mix(red,hair,.46),.009);
    const g=step(f,.613,v-.034*bend,z,yaw);
    pouch(m,g,.036,0,1.134,.307,.468,shirt,M.cloth);
    for(const d of [-1,1]){
      const lift=.102*bend*d;
      beam(m,g,[.036,.061*bend,1.571],[.119,d*.216,1.459+lift],.032,oat,M.cloth,5);
      beam(m,g,[.034,.061*bend,1.592],[.116,d*.211,1.476+lift],.014,pants,M.cloth,5);
    }
  }
  // 卧室的帘头只遮枕旁一角，避开上铺的梯口。靠街的窗纱收在窗洞内，起身与进门都不用穿过帘子。
  function bedScreens(m,s){
    const color=mix(s.accent,cream,.391),edge=mix(s.tile,ink,.149);
    for(const bed of s.beds){
      const {f,z,i,turned}=bed;
      const start=turned?.737:1.284,end=1.636,y=-.688,top=i&&s.work?2.997:3.389;
      const p=(u,t)=>f(start+(end-start)*u+.069*t*(1-u),y+.023*cos(22.96*u),
        z+top-(top-.801-.329*cos(u*PI)-.034*sin(22.96*u))*t);
      beam(m,f,[end,y,z+.937],[end,y,z+top+.031],.033,alder);
      beam(m,f,[start-.051,y,z+top],[end+.006,y,z+top],.034,oak);
      for(let j=0;j<11;j++){
        const a=j/11,b=(j+1)/11;
        m.quad(p(a,0),p(b,0),p(b,.909),p(a,.909),j%4===1?cream:color,M.cloth);
        m.quad(p(a,.909),p(b,.909),p(b,1),p(a,1),edge,M.cloth);
      }
    }
    for(const a of [-1,1]){
      if((s.rear&&a<0)||!s.bunks(a))continue;
      const g=step(step(s.interior,0,0,0,-a*PI/2),0,s.w),center=s.flip*(a*s.flip<0?.316:-.723);
      const bottom=s.bunks(a)>1?4.124:5.342;
      // 竹帘下和织物帘下都加一层家纺，保留细细的透气缝，海风从上亮进来。
      beam(m,g,[center-.951,-.129,8.024],[center+.951,-.129,8.024],.026,bronze,M.metal);
      for(const k of [-1,1]){
        const p=(u,t)=>g(center+k*(.069+u*.905-.059*t),-.128-.023*sin(u*T*3.7),8.038+(bottom-8.038+.042*cos(u*T*3.7))*t);
        for(let j=0;j<11;j++){
          const a=j/11,b=(j+1)/11;
          m.quad(p(a,0),p(b,0),p(b,.953),p(a,.953),j%5===1?color:oat,M.cloth);
          m.quad(p(a,.953),p(b,.953),p(b,1),p(a,1),edge,M.cloth);
        }
      }
    }
  }
  // 一家人按各自的工时上床，调低屋内反光和灯芯。只动光强，不移动光源或重建空间索引。
  function restLight(s,sec,seen){
    const h=sec/3600;
    let fade=0;
    if(h<7||h>21)for(let i=0;i<s.beds.length;i++){
      if(seen.has(s.household[i].id))continue;
      const bed=s.beds[i];
      const t=max(0,min(1,.5+max(bed.wake-h,h-bed.sleep)*2.73));
      fade+=t*t*(3-2*t);
    }
    const k=fade/s.beds.length;
    const {room,work}=s;
    room.indirect=1.046-.531*k;
    room.light[0]=(work?.462:.414)*(1-.731*k);
    room.light[1]=(work?1.041:.984)*(1-.692*k);
  }
  function sleepers(m,o,sec,workers,villagers){
    if(!o.player)return;
    const seen=new Set(workers.map(a=>a.id));
    for(const a of villagers)seen.add(a.id.replace(/^after_/,''));
    m.at(0,0,0).pk(0);
    for(const s of Q.homes){
      restLight(s,sec,seen);
      const r=hypot(s.cx-o.player.u,s.cy-o.player.v);
      if(r>9.231)continue;
      const asleep=sec>=24701&&sec<76111?[]:resting(s,sec,seen);
      if(asleep.length)P.g3.detail(m,'bed-screens-'+s.id,g=>bedScreens(g,s));
      const unslept=s.beds.filter(b=>!asleep.some(q=>q.bed===b));
      if(unslept.length)P.g3.detail(m,'sheets-'+s.id+'-'+asleep.map(q=>q.i).join(''),g=>{
        for(const b of unslept)blanket(g,s,b);
      });
      for(const q of asleep){
        P.g3.detail(m,'resting-'+q.p.id,g=>dreaming(g,s,q));
        const t=(o.t||0)*(1.219+.498*coin(q.i,s.pk))+s.pk*3.611+q.i*31;
        const breath=.057*sin(t)+.017*sin(t*2+.04);
        blanket(m,s,q.bed,breath);
      }
    }
    m.pk(0);
  }
  P.WINDOWSILLS={sleepers,resting,show,bell,glaze,willow,herb,loaf,boat,kettle,palette,rosette};
})();
