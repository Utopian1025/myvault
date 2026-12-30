// 维洛拉 · 窗下。底层陈设保留在 coveHouses，近处再显出各家手艺。
// 用实际旋坯剖面、经纬和布的下垂建模。所有物件都在同一室内坐标中画。
(function(){
  'use strict';
  const P=window.PP,Q=P.QUARTER,C=P.COVE,M=P.g3.MAT;
  const {board,beam,step,screen,post,mix,coin}=Q.kit;
  const {PI,sin,cos,abs,floor,hypot,max,min,pow}=Math,T=2*PI,K=2.83/1.155;
  const ink='#493128',oak='#734d35',alder='#a5704d',wheat='#dda557',bronze='#88684e',iron='#514e4c',verdigris='#55716c',blackIron='#564b46',polish='#a48964',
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
  // 拉坯与施釉共用闭合的截面。明暗落在坯体上，沿釉口略有积色，侧看没有浮起来的彩片。
  // 从底向上为外面；风铃从穿绳孔起，沿外壁向下，方向反过来。
  function lathe(m,f,x,y,z,S,rows,n,mat,paint,inverted=false){
    const O=f(x,y,z),last=rows.length-1,dir=inverted?-1:1;
    const ring=rows.map(([r,h,c],j)=>{
      const pre=rows[j?j-1:inverted?last-1:0],next=rows[j===last?(inverted?1:last):j+1],
        nr=dir*(next[1]-pre[1]),nz=-dir*(next[0]-pre[0])*K;
      return Array.from({length:n},(_,i)=>{
        const t=T*i/n,C=cos(t),D=sin(t),[tone,dR=0,dZ=0]=paint(t,j===last&&inverted?0:j,c,h,r),
          p=f(x+S*(r+dR)*C,y+S*(r+dR)*D,z+S*(h+dZ)),
          q=f(x+nr*C,y+nr*D,z+nz*K),nx=(q[0]-O[0])*K,ny=(q[1]-O[1])*K,dz=q[2]-O[2],len=hypot(nx,ny,dz)||1;
        return {p,n:[nx/len,ny/len,dz/len],c:tone};
      });
    });
    const tri=(a,b,c)=>m.triN(a.p,b.p,c.p,a.n,b.n,c.n,a.c,b.c,c.c,mat);
    for(let j=1;j<=last;j++)for(let i=0;i<n;i++){
      const k=(i+1)%n,p=ring[j-1][i],q=ring[j][i],r=ring[j][k],u=ring[j-1][k];
      if(inverted){tri(p,q,r);tri(p,r,u);}
      else{tri(p,u,q);if(rows[j][0])tri(q,u,r);}
    }
  }
  function glaze(m,f,x,y,z,S,c,form=0,loop=false,niche=false){
    const phase=4.673*x+2.54*y-.031*z;
    if(form===3){
      // 半透样瓶里液面略翘，细白光走过瓶腹再收于细颈。软木塞仍按木料绘制。
      const level=.341+coin(Math.round(x*11),Math.round(y*8))*.308;
      const py=mix(c,indigo,.152),lt=mix(c,'#fff3d7',.58),high=mix(c,'#fcddb5',.339);
      const bottle=[[.134,0,iron],[.17,.037,py],[.215,.171,py],[.218,level,py],[.218,level+.039,high],[.199,.763,lt],
        [.152,.876,lt],[.073,.931,high],[.061,1.361,lt],[.093,1.389,high],[.094,1.463,lt],[.085,1.502,cream],[.053,1.487,silt]];
      lathe(m,f,x,y,z,S,bottle,14,M.metal,(t,j,tone,h)=>{
        const wave=sin(phase+t*3),shine=pow(max(0,cos(2*t-.7+.225*h)),13);
        return [mix(tone,'#fffbec',shine*(j<2?.06:j===7?.52:.39)),0,j===3||j===4?.015*wave:0];
      });
      post(m,f,x,y,z+1.454*S,.17*S,.057*S,.071*S,oak,M.plank,9);
      post(m,f,x,y,z+1.623*S,.017*S,.071*S,.058*S,alder,M.plank,9);
      return;
    }
    if(!form){
      const bare=mix(oat,c,.682),ash=mix(ink,c,.63),wash=mix(cream,c,.769);
      const wall=[[.167,0,ash],[.185,.028,bare],[.187,.104,bare],[.19,.131,ash],[.203,.17,c],
        [.274,.357,c],[.291,.441,wash],[.301,.536,c],[.301,.579,c],[.299,.6,bare],[.299,.627,c],[.285,.736,c],
        [.233,.859,c],[.14,.957,wash],[.13,.997,ash],[.129,1.029,wash],[.126,1.136,c],[.147,1.158,c],
        [.155,1.202,bare],[.147,1.237,wash],[.119,1.244,bare],[.101,1.207,ash],[.1,1.099,ink],[0,.962,ink]];
      // 壁龛里的成列样罐保留足圈、折肩和内翻唇。细窄车线用间隔的釉色衔接。
      const outline=niche?[0,2,4,5,7,9,10,12,13,15,17,19,20,21,23].map(i=>wall[i]):wall;
      lathe(m,f,x,y,z,S,outline,niche?(S>1.29?20:13):(S>1.29?23:16),M.plaster,(t,j,tone,h,r)=>{
        if(!r)return [tone];
        const firing=sin(2*t+3*h+phase)+.46*cos(5*t+phase-.4*h),
          stain=j>4&&j<14?.045+max(0,firing)*.22:.033,groove=sin(3*t+.5*h+phase);
        return [mix(tone,firing>0?bare:ink,stain),.007*r*groove,j>2?.0031*groove:0];
      });
    }else{
      const wall=form===1?
        [[.121,0,silt],[.15,.088,c],[.277,.183,c],[.345,.37,c],[.372,.539,c],[.391,.612,oat],
          [.378,.664,cream],[.349,.635,c],[.334,.508,c],[.266,.25,c],[0,.188,mix(c,silt,.514)]]:
        [[.171,0],[.193,.132],[.249,.662],[.251,.701,cream],[.238,.754],[.211,.752],[.194,.628],[0,.592,ink]];
      if(form===1)lathe(m,f,x,y,z,S,wall,niche?(S>1.12?17:12):(S>1.12?20:14),M.plaster,(t,j,tone,h,r)=>{
        const w=sin(t*3+phase+h)+.567*cos(t*5+.839);
        return r?[mix(tone,w>0?oat:iron,.038+.082*abs(w)),.008*r*w,j>3?.007*w:0]:[tone];
      });
      else turn(m,f,x,y,z,wall.map(([r,h,d])=>[S*r,S*h,d]),c,M.plaster,11);
    }
    if(loop){
      const jug=form===0,bowl=form===1,n=niche?10:12,o=f(0,0,0),h=jug?.216:bowl?.149:.186;
      // 先掐住器颈，再把泥条贴回腰部。收口段比手指握住的中段宽，接点埋入胎体。
      const section=Array.from({length:n+1},(_,j)=>{
        const t=PI*j/n,C=cos(t),D=sin(t),rad=.032+.02*pow(1-D,2),
          X=(jug?.23:bowl?.268:.163)+(jug?.012:bowl?.044:.014)*C+.197*D,
          H=(jug?.539:bowl?.363:.367)+h*C;
        const dx=.197*C-(jug?.012:bowl?.044:.014)*D,dz=-h*D/K,len=hypot(dx,dz);
        return Array.from({length:8},(_,i)=>{
          const a=T*i/8,u=-dz/len*cos(a),v=sin(a),w=dx/len*cos(a);
          const p=f(x+S*(X+u*rad),y+S*(D*.031+v*rad),z+S*(H+w*rad*K)),d=f(u,v,w),
            normal=[d[0]-o[0],d[1]-o[1],d[2]-o[2]],tone=mix(c,cos(a)>.15?oat:ink,.027+.071*(1-D));
          return {p,n:normal,c:tone};
        });
      });
      const tri=(u,v,w)=>m.triN(u.p,v.p,w.p,u.n,v.n,w.n,u.c,v.c,w.c,M.plaster);
      for(let j=1;j<=n;j++)for(let i=0;i<8;i++){
        const k=(i+1)%8,u=section[j-1],v=section[j];
        tri(u[i],v[i],v[k]);tri(u[i],v[k],u[k]);
      }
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
    const {index:i,seed}=bed,k=.906+.096*coin(i,seed);
    const kind=(i*3+seed)%5,a=[-.983,-.438,.063,.773,-.748][kind]+.153*(coin(seed,31+i)-.5);
    const u=1.043+.063*coin(i+231,seed),v=-.118+.057*sin(a)+.028*cos(seed+3*i);
    const yaw=.168*sin(seed+.931*i);
    const pad=Array.from({length:9},(_,l)=>Array.from({length:11},(_,j)=>{
      const a=(l-4)/4,b=(j-5)/5,t=a**8+b**8;
      const x=1.166+a*.319*(1-.067*b**6)+.044*sin(b*2.4),y=-.12+b*.466*(1-.059*a**6);
      const r=(x-u)**2+(y-v)**2,puff=max(0,min(1,(r-.028)*9.2));
      return [x,y,.631+puff*(.187-.062*a*a-.046*b*b+.017*a-.041*t)];
    }));
    return bed.pose={u,v,yaw,a,k,pad,bend:sin(a),kind};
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
  // 两片填棉的枕套在侧面合一圈细滚边。边角向内卷，底围落在床垫里。
  // 保留睡姿承托高度和中间凹窝，让日常空床与晚间住人用同一片枕面。
  function cotton(m,bed){
    const {f:g,z}=bed,pose=pillowPose(bed),origin=g(0,0,0),L=g(1,0,0),R=g(0,1,0);
    const hand=(L[0]-origin[0])*(R[1]-origin[1])-(L[1]-origin[1])*(R[0]-origin[0])<0?-1:1;
    const nodes=[],tris=[];
    const node=(u,v,h,c)=>{
      const o={p:g(u,v,z+h),n:[0,0,0],c};
      nodes.push(o);return o;
    };
    const clothTri=(a,b,c)=>{
      const [x,y,w]=a.p,X=(b.p[0]-x)*K,Y=(b.p[1]-y)*K,Z=b.p[2]-w;
      const U=(c.p[0]-x)*K,V=(c.p[1]-y)*K,H=c.p[2]-w;
      const dx=Y*H-Z*V,dy=Z*U-X*H,dz=X*V-Y*U,scale=hand/(hypot(dx,dy,dz)||1);
      for(const v of [a,b,c]){v.n[0]+=scale*dx;v.n[1]+=scale*dy;v.n[2]+=scale*dz;}
      tris.push([a,b,c]);
    };
    const quad=(a,b,c,d)=>{clothTri(a,b,c);clothTri(a,c,d);};
    const grid=Array.from({length:9},(_,i)=>Array.from({length:11},(_,j)=>{
      const [u,v,top]=pose.pad[i][j],a=(i-4)/4,b=(j-5)/5;
      const out=[node(u,v,top,cream)];
      if(i===0||j===0||i===8||j===10){
        const around=(r,h,c)=>node(1.166+(u-1.166)*r,-.12+(v+.12)*r,h,c);
        const seam=.519+.021*sin(4.2*a+3.7*b+bed.index);
        out.push(around(1.018,seam+.029,cream),around(1.021,seam,oat),around(.934,.302,oat));
      }
      return out;
    }));
    const seam=(a,b)=>{for(let k=0;k<3;k++)quad(a[k],a[k+1],b[k+1],b[k]);};
    for(let i=0;i<8;i++)for(let j=0;j<10;j++){
      const a=grid[i][j],b=grid[i+1][j],c=grid[i+1][j+1],d=grid[i][j+1];
      quad(a[0],b[0],c[0],d[0]);
      if(j===0)seam(a,b);
      if(i===7)seam(b,c);
      if(j===9)seam(c,d);
      if(i===0)seam(d,a);
    }
    for(const {n}of nodes){const d=hypot(...n)||1;n[0]/=d;n[1]/=d;n[2]/=d;}
    for(const [a,b,c]of tris)m.triN(a.p,b.p,c.p,a.n,b.n,c.n,a.c,b.c,c.c,M.cloth);
  }
  function quilt(m,bed){
    const {f:g,z,i}=bed,y=-.12;
    cotton(m,bed);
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
    // 被手摸亮的榫头。沿端木收口，木节和弧边接在同一根桩上。
    for(const u of [-1.622,1.64]){
      const stain=mix(oak,alder,.127+.529*coin(bed.seed+i,u));
      turn(m,g,u,y-.559,z+.897,[[.081,0],[.075,.091,stain],[.055,.112,oak],
        [.054,.161],[.08,.193,stain],[.079,.249],[.059,.302,mix(stain,oat,.177)],[0,.311,stain]],stain,M.plank,6);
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
  // 窗边的薄荷与炉边晾干的鼠尾草。枝条先从壶口内合拢，才在盆沿以上分杈。
  // 晒药时则把梢捆在杆上，叶片下卷。庭前水泉复用短根，风量留给室外草层。
  function herb(m,f,x,y,z,s,k=0,dry=false){
    const axis=dry?-1:1,grab=dry?-.082:-.106,lean=y<0?-1:1;
    const base=f(x,y,z+grab*s*axis),root=f(x,y,z+.236*s*axis);
    const stalk=dry?'#8a6943':'#4f653b',hue=dry?'#a59961':k%2?'#85a356':'#749869';
    m.stem(base,root,.026*s,.023*s,stalk,M.flat,5);
    if(dry){
      // 双圈麻绳与悬挂横杆交扣，余尾自然垂下。
      for(let i=0;i<2;i++)post(m,f,x,y,z-s*(.222-i*.078),s*.076,.058*s,.056*s,i?oat:silt,M.cloth,6,false);
      beam(m,f,[x,y+.041*s,z-.138*s],[x-.087*s,y+.103*s,z-.433*s],.009*s,oat,M.cloth,3);
    }
    for(let j=0;j<3;j++){
      const rnd=coin(k,j+4),a=j*2.096+2.322*k+.315*(rnd-.47),h=.791+.239*coin(j,k+27)+.182*(j===0);
      const radial=.186+.086*rnd,stem=(t,d=0,w=0,r=0)=>f(
        x+s*(cos(a)*(radial*t+d)-sin(a)*w),
        y+s*(sin(a)*(radial*t+d)*.573+cos(a)*w*.648+lean*.034*t),
        z+axis*s*(.206+t*(h-.206)+r));
      const cap=stem(1);
      m.stem(stem(0),cap,.019*s,.012*s,stalk,M.flat,3);
      for(let i=0;i<2;i++)for(const sign of [-1,1]){
        const at=.258+.281*i+.047*sign,tint=mix(stalk,hue,.317+.369*i+.24*rnd);
        const blade=(t,b)=>stem(at,t*(.046+.061*rnd)+sign*.023*b,
          sign*(.114+.066*i)*t+b*.078,t*(dry?.292:.147)+.133*sin(t*PI)-abs(b)*.084);
        const dot=(u,w)=>({p:blade(u,w),uv:[w,u,0]});
        const foot=dot(0,0),tip=dot(1,0),spine=dot(.487,0);
        const side=(p,q,r,c)=>m.tri(p.p,q.p,r.p,c,M.leaf).crownUV(dry?12:11,p.uv,q.uv,r.uv);
        for(const d of [-1,1]){
          const A=dot(.312,.846*d),B=dot(.717,.917*d);
          side(foot,A,spine,mix(tint,oil,.361));
          side(A,B,spine,tint);side(spine,B,tip,mix(tint,cream,d<0?.085:.159));
        }
      }
      const tint=dry?mix('#a5765a','#a08495',rnd):[oat,'#ab8394','#e5c0b1','#f0dfb7'][k%4];
      const bell=(v,r,b)=>stem(1,r*cos(v),r*sin(v),b);
      for(let i=0;i<5;i++){
        const t=a+T*i/5,q=bell(t+.574,.112,.081),v=bell(t+1.032,.092,.046);
        const b=bell(t+.419,.083,.161+.044*coin(k,i));
        m.tri(cap,q,v,mix(stalk,tint,.382),M.cloth);
        m.tri(q,v,b,mix(tint,cream,i%3===0?.416:.22),M.cloth);
        m.tri(q,b,bell(t-.215,.093,.12),tint,M.cloth);
        m.tri(cap,b,stem(1,0,0,.128),mix(tint,cream,.116),M.cloth);
      }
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
  // 烟罩依据砌好的坡面叠灰。上沿压进烟喉一皮帽砖，下沿留炉灰、补泥和一小段手刷的白边。
  // 新灰没有统一的镀边。窑工重抹过整段，煮酪和暖面包的小灶保留陶土露出的旧角。
  function smokeMantle(m,s,f){
    const {pk,id,top,stove:{lip,neck,r,reach,brick,hood,hob}}=s;
    const base=lip-.009,run=reach-.627,rise=neck-base;
    const half=v=>r+(.344-r)*v,world=(x,v,h)=>f(x*half(v),reach-.916-run*v+h,base+rise*v);
    const O=f(0,0,0),D=f(0,rise,0),norm=hypot(rise,K*run),n=[(D[0]-O[0])/norm,(D[1]-O[1])/norm,K*run/norm];
    const stone=mix(hood,brick,.469),fume=mix(stone,ink,.544),lime=mix(hood,cream,.39);
    const kiln=id==='potter'||id==='glazier'||id==='ringer',C=mix(hood,iron,kiln?.339:.251);
    const line=(u0,u1,a,b,color,tag)=>{
      const z=x=>(x-u0)/(u1-u0),p=(x,h)=>world(x,h,.006);
      let old;
      for(let i=0;i<=6;i++){
        const x=u0+(u1-u0)*i/6,h=a+b*(.07+.93*sin(z(x)*PI))*(.437+.538*coin(i,tag));
        const edge=mix(hood,color,.107*coin(i+1,pk)),base=mix(color,stone,.221*coin(i+4,pk));
        const left=p(x,min(a,h)),right=p(x,max(a,h)),hi=b>0?edge:base,lo=b>0?base:edge;
        if(old){
          m.triN(old.left,left,right,n,n,n,old.lo,lo,hi,M.plaster);
          m.triN(old.left,right,old.right,n,n,n,old.lo,hi,old.hi,M.plaster);
        }
        old={left,right,lo,hi};
      }
    };
    line(-.991,.991,.015,.29,C,pk);
    line(-.989,.989,.968,-.154,fume,pk+57);
    if(hob||id==='quay'){
      // 下沿按失灰处补泥。手扫的白痕绕过原有的渍痕，避开成排的直线。
      const a=coin(pk,154)>.57?1:-1,p=(x,y)=>world(a*x,y,.009);
      const A=p(.939,.127),B=p(.833,.189),D=p(.582,.167),E=p(.411,.101);
      m.tri(A,B,D,lime,M.plaster);
      m.tri(A,D,E,mix(hood,lime,.789),M.plaster);
      m.tri(E,D,p(.267,.134),mix(hood,lime,.423),M.plaster);
    }
    const band=(z,w,h,c)=>board(m,f,-w,-.854,z,w,-.207,z+h,c,M.stone,19);
    band(neck-.079,.411,.241,mix(hood,brick,.53));
    const color=mix(hood,oak,.367);
    // 这一层缝使喉管在天花下收住。两道铆钉对应角箍的重叠面。
    const hot=kiln||id==='stone',z=top-.855;
    if(hot)band(z,.391,.197,mix(iron,brick,.436));
    const seam=hot?z:neck+.034;
    for(const a of [-1,1]){
      const x=a*.296;
      screen(m,f,x-.027,-.203,seam+.046,x+.027,seam+.123,mix(iron,brick,.314),M.metal);
    }
    // 围烟处改用旧砖填缝。让灰泥边线断在烟管两侧，不沿每条砖缝涂满。
    for(let i=0;i<4;i++){
      const a=i%2?-1:1,z=neck+.337+(top-neck-1.531)*(.077+.244*i);
      const u=coin(pk+3,i),v=.087+.168*u,w=.051+.096*coin(pk,i+5);
      m.tri(f(a*.342,-.282,z),f(a*(.341-v),-.282,z+w*.72),f(a*.341,-.282,z+w),mix(color,lime,.53+.21*u),M.plaster);
    }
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
      post(m,f,x,.299,2.219,.188,.048,.061,polish,M.metal,6);
    }
    for(let j=0;j<=8;j++){
      const x=.119*(j-4);
      if(j>0&&j<8)beam(m,f,frame(x,0),frame(x,1),.016,iron,M.metal,4);
      if(!j)continue;
      for(const t of [.039,1])beam(m,f,frame(x-.119,t),frame(x,t),.027,t===1?blackIron:iron,M.metal,5);
      beam(m,f,frame(x-.119,j%2?.238:.037),frame(x,j%2?.037:.238),.014,iron,M.metal,4);
    }
    board(m,f,-.513,.301,.357,.509,.412,.651,'#62524a',M.rock,3);
    const {lip,reach,r,neck}=stove;
    smokeMantle(m,s,f);
    if(stove.hob){
      // 灶房的铁壶、牧人家的奶罐和小院里回温的面包都落在砌好的凹室内。
      if(id==='stone'){
        kettle(m,f,.016,-.068,3.639,1.073,'#495156');
        beam(m,f,[.012,-.069,5.194],[.012,-.069,lip-.225],.024,iron,M.metal);
        for(const a of [-1,1])beam(m,f,[a*.647,.039,3.783],[a*.647,.21,lip-.208],.061,iron,M.metal);
      }else if(id==='glen'){
        glaze(m,f,-.191,-.218,3.642,.848,'#eee0be',0,true);
        glaze(m,f,.274,.043,3.642,.617,'#907152',1);
      }else{
        turn(m,f,0,-.111,3.639,[[.317,.004],[.489,.206],[.474,.237,wheat],[.453,.195,oak],[.311,.066],[0,.074]],rust,M.plaster,11);
        // 饼底平贴中央的盘面，沿口留出两指，停在左近的割纹与案上面包同一刀法。
        bread(m,step(f,0,-.592),0,3.711,.923,-.407,1);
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
        m.quad(p(j,.47,.054),p(j+1,.47,.054),p(j+1,.411,.054),p(j,.411,.054),kiln?blackIron:mix(blackIron,polish,.25+.32*cos(j*.43)),M.metal);
        m.quad(p(j,.47,.054),p(j+1,.47,.054),p(j+1,.47,-.049),p(j,.47,-.049),silt,M.metal);
      }
      for(const a of [-1,1]){
        board(m,f,-.601,.036,z-.243+.33*a,-.246,.088,z-.138+.33*a,iron,M.metal);
        post(m,f,-.484,.073,z-.326+.33*a,.278,.052,.052,iron,M.metal,6);
        beam(m,f,[.221,.041,z+.263*a],[.221,.183,z+.263*a],.033,polish,M.metal,5);
      }
      beam(m,f,[.221,.183,z-.277],[.221,.183,z+.273],.05,oak);
      for(let j=0;j<3;j++)screen(m,f,-.188,.05,z-.361+j*.158,.094,z-.276+j*.158,'#302b2a',M.flat);
      if(!kiln){
        for(const a of [-1,1]){
          const point=t=>[a*(r+(.344-r)*t),reach-.916+(.627-reach)*t,lip+(neck-lip)*t];
          beam(m,f,point(0),point(1),.039,iron,M.metal);
        }
      }
      return;
    }
    if(id==='courtyard'||id==='woodside'){
      const rod=lip-.289;
      for(const a of [-1,1])beam(m,f,[a*.627,-.051,rod],[a*.626,.218,rod],.024,iron,M.metal,5);
      beam(m,f,[-.663,.188,rod],[.664,.188,rod],.032,blackIron,M.metal,6);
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
      m.quad(p(j,.337),p(j+1,.337),p(j+1,.279),p(j,.279),j%3?blackIron:bronze,M.metal);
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
  // 脚轮、施釉与系铃用同一坯。刻花的高低随角度变动，直接分配到胎壁的面上，
  // 用同一条母线的法线着色，转动时没有悬在表皮上、隔一帧就被埋进去的花贴。
  function wheelShell(m,f,x,y,z,s,a,b,c,accent,raw,fine){
    const shoulder=mix(c,cream,raw?.058:.164),copper=mix(c,oak,.294),clay=mix(c,oat,.394),
      slip=raw?mix(c,cream,.147):mix(cream,oat,.292),neck=mix(c,ink,.154);
    const rows=[
      [.042,1.126,ink],[.042,1.434,silt],[.067,1.461,slip],[.134,1.458,shoulder],
      [.226,1.418,c],[.321,1.349,shoulder],[.399,1.235,c],[.445,1.122,c],[.461,1.061,c],
      ...(!fine?[]:raw?[[.464,1.038,neck],[.475,1.018,slip],[.474,.997,copper],[.48,.983,shoulder],
        [.481,.958,copper],[.487,.941,shoulder],[.487,.93,c]]:[[.482,.941,neck],[.488,.929,clay],[.493,.913,shoulder]]),
      [.495,.883,c],[.508,.82,c],[.524,.65,c],[.547,.504,c],[.574,.366,c],
      [.614,.248,c],[.639,.18,copper],[.653,.152,slip],[.66,.118,shoulder],[.656,.063,c],
      [.642,.025,copper],[.623,.011,clay],[.602,.028,clay],
      ...(!fine||raw?[[.58,.146,oak]]:[[.595,.078,slip],[.58,.146,shoulder],
        [.564,.202,c],[.546,.247,clay],[.521,.373,mix(c,ink,.298)]]),
      [.466,.625,ink],[.332,1.029,silt],[.042,1.126,ink]
    ];
    // 案前的手里件和悬在远梁上的掌心小样共用轮廓。细小样片不重复背面磨边。
    const shell=fine?rows:[0,1,3,6,8,11,13,15,17,20,21,22,24,25].map(k=>rows[k]);
    const phase=a*7+b*11,N=fine?(raw?28:32):s<.32?10:14;
    // 朱泥上保留手指带出的车线。烧成品用涨落的釉边与不等长的垂釉，花瓣刻在口沿本身。
    lathe(m,f,x,y,z,s,shell.map(([r,h,t])=>[r*a,h*b,t]),N,M.plaster,(t,j,tone,H,r)=>{
      const h=H/b,k=r/a,lip=k>.557,edge=lip&&h<.275,belly=k>.456&&h>.223&&h<.917&&j<shell.length-(fine?(raw?5:9):4);
      const wet=sin(t*3+.143+phase)*.318+cos(t*7+.91-.306*h)*.163;
      const scallop=pow(.5+.5*cos(5*t-.27),2.1),soft=fine&&!raw;
      const drop=.66+.122*sin(4*t+phase-.067)+.068*cos(7*t+.12)+.108*wet,
        brush=cos(t*6+h*1.774+phase+.52*sin(t*2));
      const edgeRad=edge&&soft?.017*scallop:0,
        rise=edge&&soft?.061*(1-scallop)*max(0,1-h*3.3):0;
      if(!raw&&belly){
        const petal=min(1,max(0,(brush+.041)*1.426)),line=min(1,max(0,1-abs(drop-h)*5.024));
        tone=mix(tone,accent,.041+.369*max(0,(drop-h)*3)*petal);
        tone=mix(tone,slip,line*(.262+.648*petal));
      }
      if(fine&&!raw&&j>rows.length-10&&j<rows.length-3){
        const ripple=pow(max(0,cos(5*t+1.291*h)),2);
        tone=mix(tone,h<.115?cream:slip,h<.115?.631:.057+.516*ripple);
      }
      if(k>.084)tone=mix(tone,wet>0?cream:ink,(.024+abs(wet)*.153)*(raw?.752:1));
      const radial=.009*wet+(raw&&belly?.0026*cos(27*h+t):0);
      return [tone,(edgeRad+radial)*a,min(.93,h*4)*(.009*wet+.0016*sin(t*4+3*h))*b+rise*b];
    },true);
  }
  function bell(m,f,x,y,z,s,shape,c,accent,form=1,hand=false,clink=0,flutter=0){
    const a=.884+shape*.12,b=1.17-shape*.327;
    if(form===2&&hand){
      // 廊下每帧会摆动。釉面只在改器形或颜色时重做，帧间与铃口、绳、舌共用同一转轴。
      const o=f(x,y,z),xx=f(x+1,y,z),yy=f(x,y+1,z),zz=f(x,y,z+1);
      const u=xx.map((v,i)=>v-o[i]),v=yy.map((d,i)=>d-o[i]),w=zz.map((d,i)=>d-o[i]);
      const across=hand==='street';
      P.g3.detail(m,across?'wind-shell-street':'wind-shell',g=>wheelShell(g,(x,y,z)=>[x,y,z],0,0,0,s,a,b,c,accent,false,!across),
        Q.arch.pk,[shape,c,accent,s].join('/'),(V,N,A,B)=>{
          for(let j=0;j<A.length;j+=3){
            const p=A[j],q=A[j+1],r=A[j+2],nx=B[j],ny=B[j+1],nz=B[j+2]*K;
            for(let i=0;i<3;i++){
              V[j+i]=o[i]+u[i]*p+v[i]*q+w[i]*r;
              N[j+i]=(u[i]*nx+v[i]*ny+w[i]*nz)/(i===2?K:1);
            }
          }
        });
    }else wheelShell(m,f,x,y,z,s,a,b,c,accent,hand==='raw',!!hand);
    if(!form)return;
    if(!hand){
      // 小样的吊环嵌进圈口，木舌穿绳并与纸签同轴。和手里件一样保留中空的铃口。
      turn(m,f,x,y,z,[[.086,1.368*b],[.095,1.396*b],[.068,1.368*b+.322],[0,1.368*b+.338]]
        .map(([r,h])=>[r*s,h*s]),bronze,M.metal,6);
      beam(m,f,[x,y,z+1.457*b*s],[x,y,z-.788*s],.021*s,ink,M.cloth,4);
      turn(m,f,x,y,z,[[.022,-.338],[.114,-.152,alder],[.135,-.041,oak],[.096,.132,alder],[.023,.309]]
        .map(([r,h,c])=>[r*s,h*s,c]),oak,M.plaster,6);
      const p=(r,t)=>f(x+s*(r+.039*t*t),y+s*.11*t*sin(t*3.634),z-s*(.696+1.238*t+.152*r*t));
      for(let i=0;i<5;i++)m.quad(p(-.144,i/5),p(.144,i/5),p(.144,(i+1)/5),p(-.144,(i+1)/5),
        i===3?cream:i===4?accent:mix(accent,cream,.236),M.cloth);
      return;
    }
    // 吊环、穿孔和扁舌各有真正的转轴。摆起时线的两个端点随钟体改变，不能只旋转下端。
    turn(m,f,x,y,z,[[.085,1.368*b],[.097,1.409*b],[.091,1.368*b+.232],
      [.064,1.368*b+.322],[0,1.368*b+.338]].map(([r,h])=>[r*s,h*s]),bronze,M.metal,8);
    beam(m,f,[x,y,z+1.457*b*s],[x,y,z+1.113*b*s],.026*s,ink,M.cloth,6);
    const swing=(u,v,h)=>{
      const rise=(h-1.113*b)/K;
      return f(x+s*(u*cos(clink)-rise*sin(clink)),y+s*v,z+s*(1.113*b+K*(rise*cos(clink)+u*sin(clink))));
    };
    beam(m,swing,[0,0,1.124*b],[0,0,-.788],.022*s,ink,M.cloth,6);
    striker(m,swing,0,0,0,1,hand?13:8);
    // 纸幡上端有穿孔纸扣。起笔挂在线尾，沿折痕稍卷，最长一款也不会扫过下面的桌板。
    const l=hand&&form===1?1.151:1.238;
    const q=(r,j)=>swing(r+.039*j*j+flutter*j*j,.11*j*sin(j*3.634)-.122*r*j+flutter*j*sin(2*j)*.426,-(.696+l*j+.152*r*j));
    // 纸签两面沿同一条弧面着色。横向的水纹顺纸身起伏，边线与底色共边，
    // 没有额外浮在面前的图层，近看不出现两块交叉的三角薄片。
    const paper=mix(accent,cream,.231),pale=mix(paper,cream,.78);
    const stroke=(k,d)=>{
      const r=d*.144*(k===7?.942:k===0?.923:1),wave=.051*sin(d*3.748-.608)+.031*d;
      const t=[0,.099,.303,.49+wave,.55+wave+.022*cos(d*3.7),.718+wave*.746,.827+wave*.517,1][k];
      return q(r,t);
    };
    const dye=[mix(ink,accent,.674),mix(paper,cream,.098),paper,pale,
      mix(paper,ink,.114),mix(paper,accent,.738),mix(paper,cream,.241)];
    const slices=hand==='street'?2:5;
    for(let i=0;i<slices;i++){
      const left=i*2/slices-1,right=(i+1)*2/slices-1;
      let A=stroke(0,left),B=stroke(0,right);
      for(let k=0;k<dye.length;k++){
        const L=stroke(k+1,left),R=stroke(k+1,right);
        m.quad(A,B,R,L,dye[k],M.cloth);
        A=L;B=R;
      }
    }
    const eye=q(0,.061);
    m.ball(...eye,.044*s,.079*s,bronze,M.plaster,3,6);
  }
  // 木舌磨圆的腰线比两端浅，接绳下沿留一圈刀口。静悬的小铃和正在试音的大铃共用这段轮廓。
  function striker(m,f,x,y,z,r,n){
    lathe(m,f,x,y,z,r,[[.025,-.338,oak],[.062,-.299,oak],[.078,-.242,alder],
      [.129,-.152,alder],[.136,-.082,mix(alder,oat,.292)],[.127,.012,mix(alder,oat,.242)],
      [.099,.137,alder],[.054,.199,oak],[.051,.269,oak],[.023,.309,ink]],n,M.plaster,
      (t,j,c,h,r)=>[mix(c,oak,.082*(1+sin(t*4+h*7.81))),.017*r*sin(t*5+h*3.31)]);
  }
  // 铅条把样片扣在木模上。切口朝里，外圈留出可以翻边的深灰沟，晶心留一点清亮。
  function rosette(m,f,x,y,z,r,num,c,alt,horizontal=false){
    const pt=(a,q,w=0)=>horizontal?f(x+r*q*cos(a),y+r*q*sin(a),z+w):f(x+r*q*cos(a),y+w,z+r*q*K*sin(a));
    const tip=(j,q,r,h=0)=>pt(T/num*(j+q),r,h);
    for(let j=0;j<num;j++)for(let k=0;k<3;k++){
      const a=j+k/3;
      m.tri(tip(a,0,1.03),tip(a,1/3,1.03),pt(0,0),iron,M.metal);
      const edge=mix(iron,verdigris,.2+.32*coin(j,k));
      m.quad(tip(a,0,.954,.01),tip(a,1/3,.954,.01),tip(a,1/3,1.05,.01),tip(a,0,1.05,.01),edge,M.metal);
    }
    for(let j=0;j<num;j++){
      const p=(a,b)=>tip(j,a,b,.023),glass=j%2?c:alt,lean=(coin(r,j)-.5)*.057;
      const a=p(.024,.14),b=p(.46,.381+lean),d=p(lean,.901),e=p(-.46,.395-lean);
      m.tri(a,b,d,mix(glass,cream,.165),M.plaster);
      m.tri(a,d,e,mix(glass,lagoon,.274),M.plaster);
      m.quad(p(.499,.493),p(.112,.899),p(.499,.913),p(.885,.899),mix(cream,aqua,.24+.22*coin(j,z)),M.flat);
      m.tri(p(-.499,.102),p(.499,.102),pt(0,0,.028),j%2?polish:cream,M.flat);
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
    // 保留原来糕点外部接口的底点，凹槽和颜色改由同一条面包剖面生成。
    bread(m,step(f,0,y-.481),x,z-.137*S,S,-.407,1);
  }
  function kettle(m,f,x,y,z,s,c=iron){
    turn(m,f,x,y,z,[[.28,0],[.363,.17],[.389,.486],[.318,.726],[.339,.781,bronze],
      [.32,.876],[.254,.904,bronze],[.132,1.046],[.043,1.104],[0,1.121]].map(([r,h,d])=>[r*s,h*s,d]),c,M.metal,14);
    const p=j=>[x+s*.366*cos(j/8*PI),y,z+s*(.681+.779*sin(j/8*PI))];
    for(let j=0;j<8;j++)beam(m,f,p(j),p(j+1),.028*s,oak,M.metal,5);
    beam(m,f,[x-.19*s,y,z+.196*s],[x-.525*s,y,z+.841*s],.063*s,blackIron,M.metal,7);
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
      pouch(m,g,x,.776,5.026,.022,.052,alder,M.plank);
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
      board(m,g,u-.081,y-.021,z-.184,u+.081,y+.094,z+.019,iron,M.metal);
    }
  }
  function leaf(m,g,x,y,z,a,b,h,R,tint){
    // 常春藤沿木柱与窗边生长，主脉从节眼伸出。实际剪影交给完整叶形，
    // 让相邻两翼分享中脉和法线，逆光时也不露出扇形三角拼缝。
    const d=max(.001,hypot(a,h/K)),u=-h/(K*d),v=a/d;
    const lean=.184*sin(4*a+h*.93),S=R*1.087,bow=.074*sin(h*2.3+x);
    const shape=h<.033?11:15;
    const p=(t,r)=>{
      const q=r*S,l=sin(t*PI),cradle=.388*l+.084*t;
      return g(x+a*t+u*q,y+b*t+S*cradle+.126*q*lean-.151*r*q,
        z+h*t+v*K*q+S*(.226+bow)*l*K);
    };
    const diff=(p,q)=>[(q[0]-p[0])*K,(q[1]-p[1])*K,q[2]-p[2]];
    const row=t=>[-1,0,1].map(w=>{
      const [l,n,o]=diff(p(t,w-.021),p(t,w+.021)),[r,s,tz]=diff(p(t-.021,w),p(t+.021,w));
      const nx=n*tz-o*s,ny=o*r-l*tz,nz=l*s-n*r,len=hypot(nx,ny,nz)||1;
      const value=.691*t+.068*w+.092*sin(PI*t)+.154;
      const color=mix(mix(oil,tint,.493),mix(tint,'#d4cd8b',.257),value);
      return {p:p(t,w),n:[nx/len,ny/len,nz/len],c:color,uv:[w,t,.043*t*t]};
    });
    const face=(a,b,c)=>m.triN(a.p,b.p,c.p,a.n,b.n,c.n,a.c,b.c,c.c,M.leaf).crownUV(shape,a.uv,b.uv,c.uv);
    let A=row(0);
    for(const t of [.532,1]){
      const B=row(t);
      for(let i=0;i<2;i++){
        face(A[i],A[i+1],B[i]);face(B[i],A[i+1],B[i+1]);
      }
      A=B;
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
      for(const a of [-1,1])pouch(m,g,mid+a*.126,Y-.011,(Z-.179)*.5,.037,.091,polish,M.metal,5);
    }else{
      board(m,g,L+.049,.178,.309,R-.049,Y-.034,.494,oak,M.plank,2);
      const count=id==='woodside'?1:2;
      for(let i=0;i<count;i++)willow(m,g,mid+(i-(count-1)*.5)*.816,.486,.497,.842);
    }
    const shelf=(a,b,h,r=.712,c=alder)=>{
      board(m,g,a,.091,h-.167,b,r,h,c);
      screen(m,g,a+.041,r+.003,h-.143,b-.04,h-.11,oat,M.plank);
      for(const x of [a+.148,b-.148]){
        // 刨厚的榫座嵌进后墙，斜撑上端抵在搁板底，前缘留出侧看时的收头。
        board(m,g,x-.073,.011,h-.962,x+.073,.163,h-.151,oak,M.plank,11);
        board(m,g,x-.06,.123,h-.261,x+.063,r-.046,h-.16,oak,M.plank,11);
        beam(m,g,[x,.119,h-.831],[x,r-.138,h-.218],.054,alder);
        beam(m,g,[x-.077,.143,h-.897],[x+.083,.143,h-.897],.018,iron,M.metal,5);
      }
    };
    if(id==='potter'){
      // 窑洞墙面两道不等宽的拱，露出晾干、素烧、施釉三种胎色。
      const niches=[[-1.166,.585,7.293,4.967], [.292,.724,8.833,5.443]];
      for(const [x,r,h,deck] of niches){
        arch(m,g,x,.175,h,r,Z,oak,'#644133');
        shelf(x-r-.064,x+r+.064,deck,.784);
      }
      glaze(m,g,-1.127,.544,Z,1.31,rust,0,true,true);
      glaze(m,g,-1.413,.503,4.967,.828,oat,0,false,true);
      glaze(m,g,-.922,.476,4.967,.668,lagoon,0,false,true);
      glaze(m,g,.231,.534,Z,1.349,cream,1,false,true);
      glaze(m,g,.236,.511,5.443,1.622,'#b46a4a',0,true,true);
      arch(m,g,.292,.265,8.803,.421,8.226,oak);
      // 住在这里的花匠把球根晾在窗边，不盖过尚未干透的瓶身。
      const plant=step(g,-2.389,.463);
      beam(m,plant,[0,-.375,9.83],[0,.133,9.83],.037,oak);
      for(const a of [-1,1])beam(m,plant,[0,0,9.806],[a*.294,0,7.493],.017,oat,M.cloth);
      glaze(m,plant,0,0,7.115,.828,accent,1,false,true);
      for(let j=0;j<13;j++){
        const a=j*2.39;
        leaf(m,plant,0,0,7.642,.523*cos(a),.219*sin(a),.741*sin(2.89*a)-.21,.279,j%2?fern:'#657c50');
      }
      for(let j=0;j<4;j++){
        const fruit=[.229*cos(j*1.987),.188*sin(j*1.987),7.899+.34*sin(j*2.21)];
        beam(m,plant,[0,0,7.314],fruit,.018,oil,M.plaster,5);
        pouch(m,plant,...fruit,.081,.174,j%2?wheat:oat,M.cloth,7);
      }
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
        arch(m,g,x,.258,6.775,.456,Z,alder,ink);
        for(let j=0;j<3;j++){
          const h=4.864+.744*j,c=[aqua,'#c09a7a',violet][j],k=(a,b,z=0)=>g(x+a,.32+z,h+b);
          const p=[[-.337,0],[-.111,-.263],[0,-.31],[.111,-.263],[.337,0],[.111,.263],[0,.31],[-.111,.263]];
          for(let i=0;i<8;i++){
            const a=p[i],b=p[(i+1)%8],rim=([a,b])=>k(a*.812,b*.781,.025);
            m.quad(k(...a),k(...b),rim(b),rim(a),iron,M.metal);
            m.tri(rim(a),rim(b),k(.019,.004,.047),mix(c,i<3?cream:indigo,.107+.264*coin(i,j)),M.plaster);
          }
          for(const a of [-1,1])beam(m,g,[x+a*.316,.316,h],[x+a*.452,.267,h],.018,iron,M.metal,5);
          beam(m,g,[x,.316,h-.315],[x,.26,h-.428],.016,iron,M.metal,5);
        }
      }
      for(let j=0;j<8;j++){
        const x=-1.043+j*.257;
        m.quad(bead(x,7.029,.291),bead(x+.252,7.029,.291),bead(x+.252,8.448,.291),bead(x,8.448,.291),j%3?indigo:lagoon,M.plaster);
      }
      rosette(m,g,X,.413,8.389,.815,12,aqua,violet);
      rosette(m,g,X,.345,10.626,.182,6,cream,wheat);
      for(let j=0;j<6;j++)glaze(m,g,X-.943+j*.369,.455,Z,.648+.164*coin(j,pk),[red,'#a77055',fern,aqua,indigo,violet][j],3);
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
        beam(m,g,[x,y,h],[x,y,z+t*(1.368*(1.17-shape*.327)+.283)],.018,iron,M.metal);
        bell(m,g,x,y,z,t,shape,[aqua,wheat,rust][j],tile,1);
      }
      pole(m,g,L+.052,.713,6.058,R-L-.107,0,oak);
      for(const x of [L+.075,R-.071])beam(m,g,[x,.091,6.056],[x,.746,6.056],.048,oak);
      for(let i=0;i<3;i++)bell(m,g,-1.236+i*.884,.441,claySeat(Z,.483,i%3),.483,i%3,[oak,cream,lagoon][i],accent,0);
      beam(m,g,[-2.293,.084,7.142],[-2.293,.523,7.142],.053,oak);
      coil(m,g,-2.293,.304,6.263,.214,2.1,alder);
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
          m.quad(p(i,r),p(i+1,r),p(i+1,r+.077),p(i,r+.077),r>1?alder:oak,M.plank);
          m.quad(p(i,r),p(i+1,r),p(i+1,r,-.091),p(i,r,-.091),ink,M.plank);
        }
      }
      for(let i=0;i<16;i++){
        if(i%2===0)beam(m,wheel,[0,-.028,0],t(i),.049,alder);
        m.quad(p(2*i,1.191,.033),p(2*i+.424,1.318,.013),p(2*i+.256,1.327,-.176),p(2*i-.269,1.195,-.176),i%2?oak:alder,M.plank);
      }
      rosette(m,g,-.55,.452,6.866,.244,8,lagoon,rust);
      board(m,g,.974,.169,Z,1.144,.249,9.933,oak);
      for(let i=0;i<15;i++)screen(m,g,1.002,.26,4.356+.331*i,1.137-(i%3===0?0:.059),4.424+.331*i,oat,M.metal);
      glaze(m,g,-1.426,.542,Z,.911,lagoon,0,true);
      glaze(m,g,-.72,.542,Z,.644,indigo,0,true);
      glaze(m,g,.521,.525,Z,1.221,aqua,0,true);
      shelf(-2.787,-2.04,6.347,.585);
      kettle(m,g,-2.404,.386,6.354,.764);
    }else provisions(m,s,g,shelf);
  }
  // 先沿面包长轴分切口和面筋，再把整张外皮贴到同一圈烤边。割纹从皮内裂开。
  function bread(m,g,x,z,h,a=0,type=0){
    const f=step(g,x,.481,z,a),half=h*[.408,.333,.438][type],width=h*[.286,.309,.249][type];
    const lift=h*[.622,.711,.531][type],slots=[[-.481,.152],[0],[-.528,-.047,.434]][type];
    const profile=[[-.934,0],[-.766,0]];
    for(const at of slots)profile.push([at-.117,0],[at-.063,1],[at+.021,2],[at+.115,0]);
    profile.push([.725,0],[.917,0]);profile.sort((a,b)=>a[0]-b[0]);
    const base=type===1?'#914931':type===2?'#b96433':'#a55633',crust=type===1?'#b16b47':type===2?'#cc8650':'#d09758';
    const N=8,origin=f(0,0,0);
    function slice([u,cut]){
      const r=pow(1-u*u,.492),slice=[];
      for(let j=0;j<=N;j++){
        const t=j/N*PI,side=cos(t),dome=sin(t),n=coin(cut+61,j+29);
        const bias=.084*side*(1-u*u)+.017*cos(u*11+side*4);
        const offset=side*width*r*(1+.038*sin(11*u+type));
        const strength=cut?pow(dome,2.17):0;
        const rise=lift*(.154+r*dome*(.975+.034*sin(17*u)+.037*n)-.083*strength);
        const c=mix(base,crust,.861*dome+.122*n);
        const color=mix(c,cut===1?'#edc68f':'#d6a163',strength*.904);
        const pt=f(half*(u+bias),offset,rise),q=f(u*.824,side*r,dome*r*lift/(width*K));
        const Nrm=q.map((v,i)=>v-origin[i]),r0=hypot(...Nrm);
        slice.push({p:pt,n:Nrm.map(v=>v/r0),color});
      }
      return slice;
    }
    const edge=(A,B,C)=>m.triN(A.p,B.p,C.p,A.n,B.n,C.n,A.color,B.color,C.color,M.plaster);
    const curb=q=>f(0,0,0).map((v,i)=>i===2?v:v+.872*(q.p[i]-v));
    const wall=(p,q)=>m.quad(p.p,q.p,curb(q),curb(p),mix(base,ink,.168),M.plaster);
    let prev;
    for(const s of profile.map(slice)){
      if(prev){
        for(let j=0;j<N;j++){
          edge(prev[j],s[j],s[j+1]);edge(prev[j],s[j+1],prev[j+1]);
        }
        wall(prev[0],s[0]);wall(prev[N],s[N]);
      }
      prev=s;
    }
    for(const sign of [-1,1]){
      const ring=slice(profile[sign<0?0:profile.length-1]);
      const t={p:f(sign*half,0,lift*.154),n:f(sign,0,0).map((v,j)=>v-origin[j]),color:base};
      for(let i=0;i<N;i++)edge(ring[i],ring[i+1],t);
      wall(ring[0],t);wall(ring[N],t);
    }
  }
  function banneton(m,g,x,z,i){
    const f=step(g,x,.479,z-.001),r=[.293,.349,.312][i],h=[.641,.454,.527][i],clothColor=i?cream:'#d3b18c';
    // 粗柳条收口，压在筛沿的布向下垂，筛内只留两团面种。
    turn(m,f,0,0,0,[[r*.609,0],[r*.71,.066],[r,h*.923],[r*.944,h,oat],
      [r*.838,h-.017,alder],[r*.684,h*.462,oak],[0,h*.291,oak]],'#966241',M.cloth,11);
    for(let j=0;j<2;j++){
      const rr=r*(.772+.131*j),t=h*(.238+j*.342);
      turn(m,f,0,0,t,[[rr,.008],[rr+.017,.092]],j?alder:oat,M.cloth,11);
    }
    if(i!==2)turn(m,f,0,0,h*.41,[[r*.691,0],[r*.804,h*.527],[r*.483,h*.683],[0,h*.794]],clothColor,M.cloth,12);
    if(i!==1){
      const p=(u,v)=>{
        const a=1.454+u*.723,r0=r*[.859,1.054,1.14][v],fold=.026*sin(u*11);
        return f(r0*cos(a),r0*sin(a),h+[-.017,.051+fold,.144*fold-.227][v]);
      };
      for(let j=0;j<5;j++){
        const u=j*.2-.5;
        for(let v=0;v<2;v++)m.quad(p(u,v),p(u+.2,v),p(u+.2,v+1),p(u,v+1),j===1?rust:clothColor,M.cloth);
      }
    }
  }
  function pressTwist(m,g,x,z){
    const base=z+1.465,top=6.835,count=56;
    // 一条连续的右旋粗牙在木梁内收口。旧的九枚截锥在侧视时像松开的垫片。
    const q=(j,r,t)=>{
      const theta=j*T/9;
      return g(x+cos(theta)*r,.468+sin(theta)*r,base+(top-base)*j/count+t);
    };
    for(let i=0;i<count;i++){
      m.quad(q(i,.082,0),q(i+1,.082,0),q(i+1,.129,.094),q(i,.129,.094),oak,M.plank);
      m.quad(q(i,.129,.094),q(i+1,.129,.094),q(i+1,.081,.185),q(i,.081,.185),alder,M.plank);
    }
  }
  function curds(m,g,x,y,z,r,h,type=0){
    const f=step(g,x,y,z),cut=type===1,n=cut?13:16,skin=type===2?'#d9c39b':type?'#a35935':'#bb8151';
    const inside=type===2?'#efe1b7':'#e0b87a',turn=type===2?.09:.23;
    const angle=j=>cut?1.987+(T-.953)*j/n:turn+j*T/n;
    const point=(j,v,t)=>f(cos(angle(j))*r*v,sin(angle(j))*r*v,t*h);
    for(let j=0;j<n;j++){
      const c=mix(skin,ink,.101*coin(j,type)+.04);
      const p=(a,u,A,b,color)=>m.quad(point(j,a,u),point(j+1,a,u),point(j+1,A,b),point(j,A,b),color,M.plaster);
      p(.875,0,.991,.152,c);p(.991,.152,1,.773,mix(c,cream,.096*coin(j+72,type)));
      p(1,.773,.909,.973,skin);p(.909,.973,.744,1,mix(inside,skin,.472));
      m.tri(point(j,.744,1),point(j+1,.744,1),f(0,0,h),inside,M.plaster);
    }
    if(cut)for(const j of [0,n]){
      // 切面内侧能看到凝乳气孔。下层先落到砧板上，再从同一标高收上边。
      const u=angle(j),towards=j===0?-.004:.004;
      const seam=[[.875,0],[.991,.152],[1,.773],[.909,.973],[.744,1]];
      const c=f(0,0,.5*h);
      for(let i=1;i<seam.length;i++)m.tri(c,point(j,...seam[i-1]),point(j,...seam[i]),inside,M.plaster);
      m.tri(c,f(0,0,0),point(j,.875,0),inside,M.plaster);
      m.tri(c,f(0,0,h),point(j,.744,1),inside,M.plaster);
      for(let i=0;i<5;i++){
        const a=r*(.143+i*.145),b=h*(.252+.432*coin(j,i+12)),w=.014+.007*coin(j,i);
        const p=(v,t)=>f((a+v*w)*cos(u)-sin(u)*towards,(a+v*w)*sin(u)+cos(u)*towards,b+t*w*K);
        m.quad(p(-1,0),p(-.09,-.774),p(.83,.074),p(0,.693),mix(skin,inside,.452),M.plaster);
      }
    }
  }
  // 留作明年种麦的熟穗收拢在一枚墙钉上。束腰、秆与穗轴共用接点，向上分叉，向下剪短。
  function seedSheaf(m,g,x,z){
    const y=.327,u=.078;
    beam(m,g,[x,-.011,z-.086],[x,y+.075,z+.04],.031,oak,M.plank,5);
    for(let k=0;k<7;k++){
      const j=k-3,delta=.21*coin(52,k),sign=j<0?-1:1;
      const X=x+.091*j,Y=y+.023*cos(k*4.7),H=z+.728+delta+.179*cos(3*k);
      const start=[x+.054*j,y-.026*sin(4*k),z-.692+.155*coin(k,5)],knot=[x+.022*j,y-.017*cos(k*9),z];
      const stalk=mix(oat,alder,.29+.318*coin(37,k)),h=.595+.123*coin(k,32);
      const raw=(t,v=0,w=0)=>[X+.079*sign*t+v,Y+.023*t+w,H+h*t];
      beam(m,g,start,knot,.013,stalk,M.plank,3);
      beam(m,g,knot,raw(0),.012,stalk,M.plank,3);
      beam(m,g,raw(-.043),raw(1.098),.009,stalk,M.plank,3);
      for(let q=0;q<6;q++){
        const s=q%2===1?1:-1,t=q*.143,width=.068-.003*q;
        const p=(a,b,c=0)=>g(...raw(t+a,s*width*b,c)),c=mix(stalk,cream,.228+.237*coin(q,k+21));
        const root=p(-.022,0),tip=p(.332,.874),ridge=p(.187,.667,.026);
        m.tri(root,p(.192,1.17),tip,c,M.plaster);
        m.tri(root,ridge,tip,mix(c,alder,.224),M.plaster);
        m.tri(root,tip,p(.177,.097),c,M.plaster);
        if(q>=4)m.tri(ridge,p(.465,1.067),tip,stalk,M.plaster);
      }
    }
    post(m,g,x,y,z-.085,.136,u+.011,u+.014,rust,M.cloth,8,false);
    post(m,g,x,y,z+.008,.073,u+.014,u+.007,oat,M.cloth,8,false);
    for(const s of [-1,1]){
      const p=(t,w)=>g(x+t*(s*.064+.023)+w,y+.093+.042*t,z-.211*t-.094*t*t);
      m.quad(p(0,-.023),p(0,.019),p(.473,.017),p(.473,-.019),rust,M.cloth);
      m.quad(p(.473,-.019),p(.473,.017),p(1,.017),p(.91,-.029),red,M.cloth);
    }
  }
  // 圆下沿伸进面包炉，薄前缘是推入和收回时磨出的颜色。
  function peel(m,g,x){
    const rim=[[-.098,4.567],[.098,4.567],[.312,4.26],[.34,3.816],[.311,3.103],[.202,2.811],[0,2.709],
      [-.192,2.799],[-.292,3.112],[-.316,3.813],[-.288,4.271]];
    const p=(j,y)=>g(x+rim[j][0],y,rim[j][1]);
    for(let i=0;i<rim.length;i++){
      const j=(i+1)%rim.length;
      m.tri(p(i,.34),p(j,.34),g(x,.371,3.72),mix(alder,oak,i>=4&&i<=7?.446:.087),M.plank);
      m.tri(p(j,.271),p(i,.271),g(x,.268,3.741),oak,M.plank);
      m.quad(p(i,.34),p(j,.34),p(j,.271),p(i,.271),i>3&&i<8?old:oak,M.plank);
    }
    beam(m,g,[x,.348,4.138],[x,.32,9.116],.04,oak,M.plank,6);
    beam(m,g,[x,-.011,8.639],[x,.432,8.635],.034,alder);
    for(const h of [4.294,4.435])beam(m,g,[x,.278,h],[x,.39,h],.021,iron,M.metal,5);
  }
  function provisions(m,s,g,shelf){
    const {id,accent,dresser:[L,R,Z]}=s;
    if(id==='glen'){
      // 用横木压住盛乳凝块的木桶，取下来的熟酪晾在透气木架。
      const X=-.973;
      for(const x of [X-.592,X+.602]){
        board(m,g,x-.064,.186,Z,x+.065,.613,8.531,alder);
        // 两根托枋缩回立柱内，斜接承重横梁，给压头和旋轴留出全程空档。
        beam(m,g,[x,.451,5.816],[x+(x<X?1:-1)*.352,.465,6.839],.074,oak);
        for(const z of [5.807,6.967])beam(m,g,[x,.578,z],[x,.727,z],.033,iron,M.metal,5);
      }
      board(m,g,X-.797,.234,6.766,X+.81,.716,7.245,oak);
      board(m,g,X-.774,.153,8.363,X+.787,.739,8.588,alder);

      post(m,g,X,.468,Z,.955,.371,.447,alder,M.plank,12);
      post(m,g,X,.468,Z+.044,.1,.384,.393,iron,M.metal,12,false);
      post(m,g,X,.468,Z+.709,.098,.437,.447,verdigris,M.metal,12,false);
      post(m,g,X,.468,Z+.935,.284,.471,.476,cream,M.cloth,12);
      post(m,g,X,.468,Z+1.184,.235,.452,.439,oak,M.plank,11);
      post(m,g,X,.468,Z+1.405,4.603,.084,.095,oak,M.plank,7);
      pressTwist(m,g,X,Z);
      beam(m,g,[X-.562,.481,7.922],[X+.523,.468,7.843],.041,oak);
      shelf(-.187,1.043,5.321,.798);
      // 酪架前垂下洗净的布。上面两轮阴干，一侧取下，下面刚切过一角。
      curds(m,g,.469,.455,5.319,.322,.617);
      curds(m,g,.437,.452,5.934,.268,.434,2);
      board(m,g,-.097,.131,Z-.012,1.03,.879,Z+.089,alder);
      curds(m,g,.437,.527,Z+.087,.334,.481,1);
      const cloth=(u,j)=>{
        const wave=.033*sin(15*u+.054*j),fall=.066*sin(5.256*u-.64)+.033*cos(10*u);
        return g(.146+.602*u,[.711,.825,.887,.903][j]+wave*[0,.36,.847,1][j],
          [5.323,5.341,4.812,4.759][j]+(j>1?fall:0));
      };
      for(let i=0;i<12;i++){
        const u=i/12,v=(i+1)/12;
        for(let j=0;j<3;j++)m.quad(cloth(u,j),cloth(v,j),cloth(v,j+1),cloth(u,j+1),
          j===2?oat:i===1||i===9?mix(lagoon,cream,.312):cream,M.cloth);
      }
      kettle(m,g,X-.251,.419,8.591,.915,iron);
      const x=-2.326;
      beam(m,g,[x,.406,.023],[x,.31,8.403],.041,alder,M.plank,7);
      for(let j=0;j<10;j++){
        const head=k=>[x+.276-.276*cos(PI*k/9),.31,8.403+.825*sin(PI*k/9)];
        beam(m,g,head(j),head(j+1),.039,oak,M.plank,6);
      }
      beam(m,g,[x,.016,4.23],[x,.476,4.24],.028,iron,M.metal,5);
    }else if(id==='sheaf'){
      const top=6.034;
      shelf(-1.393,1.046,top,.81);
      for(let j=0;j<3;j++){
        bread(m,g,-1.169+j*.796,Z-.002,[.867,.989,.865][j],[-.191,.162,-.069][j],j);
        banneton(m,g,-1.034+j*.757,top,j);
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
      peel(m,g,-2.319);
      seedSheaf(m,g,-1.887,6.062);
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
        const x=(i-1)*.714,z=2.737-.207*(i%2),c=i===1?blackIron:i===2?verdigris:bronze;
        beam(m,wall,[x,.45,z+.421],[x,.432,4.947],.044,c,M.metal,6);
        const p=(k,r,v)=>wall(x+cos(k*T/15)*r,.452+v,z+sin(k*T/15)*r*K);
        for(let j=0;j<15;j++){
          m.quad(p(j,.326,0),p(j+1,.326,0),p(j+1,.244,-.097),p(j,.244,-.097),c,M.metal);
          m.tri(p(j,.247,-.097),p(j+1,.247,-.097),wall(x,.355,z),i%2?iron:'#8e4d36',M.metal);
        }
      }
      for(const x of [-1.488,.726])beam(m,g,[x,.086,Z+4.941],[x,.642,Z+4.943],.038,oak);
      kettle(m,g,-.972,.417,Z,1.083,blackIron);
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
        for(let k=0;k<2;k++)glaze(m,q,-.109+k*.563,.258,2.32+i*1.636,(i===2?.723:.54)+.044*coin(k,i),i%2?rust:oat,i===2?0:1,false,true);
      }
      // 脚盘用轮辐连到桌心，不再将几根漆钉悬在轴的外侧。
      const spindle=s.desk.f;
      post(m,spindle,0,0,.756,.214,.843,.835,oak,M.plank,18);
      post(m,spindle,0,0,.963,.095,.847,.811,alder,M.plank,18);
      for(let j=0;j<7;j++){
        const a=j*T/7;
        beam(m,spindle,[.453*cos(a),.453*sin(a),1.073],[.734*cos(a),.734*sin(a),1.054],.043,oak,M.plank,5);
      }
    }else if(id==='glazier'){
      // 切好的样片跟瓶架放在门口的近景工位；这里只留墙上的花窗和边架。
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
      for(const a of [-1,1])beam(m,f,[a*1.669,-1.49,10.94],[a*1.669,-.6*d,s.top-.673],.037,iron,M.metal,5);
      for(let i=0;i<6;i++){
        const x=-1.576+i*.604,z=9.062+.213*i;
        post(m,f,x,-1.49,z,10.93-z,.017,.019,iron,M.metal,4,false);
        bell(m,f,x,-1.49,z,.267,i%3,[verdigris,accent,aqua][i%3],i%2?cream:rust,1);
      }
      const q=step(h,0,.62,4.739,0);
      for(let n=0;n<9;n++){
        const x=-1.242+.262*n,H=.51+.213*(n%5);
        post(m,q,x,0,.962-H,H,.042,.051,bronze,M.metal,7);
        beam(m,q,[x,0,1.34],[x,0,.911],.011,ink);
        post(m,q,x,0,.968-H,.067,.063,.061,polish,M.metal,7);
      }
    }else if(id==='stone'){
      // 备餐架。锅、砧板与鲜菜都在实际的账页一侧。
      const q=step(g,2.118,.002);
      for(let i=0;i<3;i++){
        const a=i*.391-.484;
        beam(m,q,[a,-.149,7.52],[a,.253,7.62],.047,oak);
        const p=j=>q(a+.237*cos(j*T/14),.127,5.848+.575*sin(j*T/14));
        for(let j=0;j<14;j++)m.tri(p(j),p(j+1),q(a,.227,5.861),i?polish:iron,M.metal);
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
    const out=high?-.188:-.314;
    board(m,g,center-1.139,out,3.756,center+1.133,-.031,4.004,alder);
    if(!high)for(const k of [-1,1]){
      const x=center+.772*k;
      // 在短窗和落地帘的下槛，窗台前缘让出托臂及磨旧的圆角。上铺不占枕边的空间。
      beam(m,g,[x,-.019,3.311],[x,out+.069,3.784],.057,oak,M.plank,5);
      board(m,g,x-.057,out+.034,3.605,x+.057,-.038,3.77,mix(alder,ink,.281),M.plank,11);
    }
    beam(m,g,[center,-.057,3.984],[center,-.057,8.92],.039,ink);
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
        beam(m,g,[center+b,-.026,9.524],[center+b,-.279,9.526],.028,iron,M.metal);
      }
      if(!high){
        const right=a*(pk%2?1:-1),x=center+1.058*right,t=stop-1.585-.121*coin(a,pk);
        beam(m,g,[x,-.009,9.388],[x,-.339,9.388],.034,iron,M.metal,5);
        beam(m,g,[x,-.296,9.391],[x,-.309,t+.172],.014,cream,M.cloth);
        turn(m,g,x,-.309,t,[[.041,-.027],[.057,.062],[.034,.196],[.021,.221]],verdigris,M.metal,6);
      }
    }else{
      beam(m,g,[center-1.197,-.241,9.305],[center+1.197,-.241,9.305],.05,oak);
      for(const b of [-1,1])beam(m,g,[center+1.136*b,-.08,9.243],[center+1.136*b,-.253,9.309],.037,iron,M.metal);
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
        const knots=[0,.144,.283,.438,.533,.587,.723,.869,1],tint=airy?cream:accent;
        const tie=mix(airy?accent:tile,s.lime,.359);
        for(let i=0;i<9;i++)for(let j=0;j<8;j++){
          const x=i/9,y=knots[j],b=(i+1)/9,t=knots[j+1];
          m.quad(p(x,y),p(b,y),p(b,t),p(x,t),j===4?tie:mix(tint,ink,.072*(1-cos((x+b)*10.185))),M.cloth);
        }
        const knot=p(.664,.565);
        for(const b of [-1,1]){
          const edge=(t,r)=>g(center+k*(1.097+.104*b*t+.013*sin(t*4.4+b)+r),-.401-.06*t,9.318-H*.564-(.615+.117*b)*t-.054*b*r);
          m.tri(knot,edge(.417,-.024),edge(.417,.026),tie,M.cloth);
          m.quad(edge(.417,-.024),edge(.417,.026),edge(1,.023),edge(.969,-.019),mix(tie,ink,.159),M.cloth);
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
      beam(m,g,[-.71,.181,5.839],[.71,.181,5.839],.033,verdigris,M.metal,5);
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
    if(id!=='stone')herb(m,b,.219,.105,4.322,.671,pk);
    if(id==='sheaf'||id==='stone'){
      beam(m,b,[-.621,.051,7.94],[.614,.051,7.94],.043,oak);
      for(const x0 of [-.47,.482]){
        beam(m,b,[x0,-.073,7.928],[x0,.203,7.928],.021,verdigris,M.metal);
        herb(m,b,x0,.169,7.923,.497,pk+(x0>0?1:0),true);
      }
    }
  }
  // 同住的驿使、船匠和织网人。矮柜一边晒补好的帆，炉旁收油衣和信袋。
  // 衣物沿后墙悬垂，离上下铺、添柴处和梯子各留一道空隙。
  function pilotsKit(m,s){
    const {w,d,interior:f}=s;
    const g=step(f,.948,-d+.107,0);
    const height=9.649;
    board(m,g,-.974,-.018,height-.118,.994,.403,height,oak);
    board(m,g,-.949,.006,height-.774,.941,.038,height-.21,'#866246');
    for(const x of [-.901,.915]){
      beam(m,g,[x,.01,height-1.117],[x,.323,height-.084],.051,alder);
      beam(m,g,[x,.039,height-.269],[x,.214,height-.416],.031,iron,M.metal,6);
    }
    // 油衣靠颈后的短绳受力，湿的一侧衣摆偏低，住户把右袖口翻到浅色衬布上。
    const shoulder=-.431,ochre='#b68247',seam='#895537',lining='#dbc298';
    for(const x of [shoulder,.476]){
      beam(m,g,[x,.035,9.154],[x,.241,9.207],.041,iron,M.metal,6);
      post(m,g,x,.246,9.182,.085,.052,.044,old,M.metal);
      beam(m,g,[x,.194,9.207],[x,.157,8.984],.016,iron,M.metal);
    }
    const drape=(rows,n,hue,style)=>{
      let bottom;
      for(const [i,[x,y,h,w,d,tilt,fold]]of rows.entries()){
        const ring=Array.from({length:n},(_,j)=>{
          const a=(j+.162)*T/n,r=1+fold*sin(a*3+.488*i)+.062*sin(a*5-.146*i);
          return g(x+w*cos(a)*r,y+d*sin(a)*(1+.198*cos(6*a+.324*i)),
            h+cos(a)*tilt+(.029+abs(tilt)*.244)*sin(a*3+.33*i));
        });
        if(bottom)for(let j=0;j<n;j++){
          const k=(j+1)%n,bias=.046+.148*(.5+.5*sin((j+.317*i)*3*T/n));
          const c=style(i,j,hue),panel=mix(c,ink,bias);
          m.quad(bottom[j],bottom[k],ring[k],ring[j],panel,M.cloth);
        }
        if(i===0||i===rows.length-1){
          const p=g(x,y,h+(i===0?.041:-.051));
          for(let j=0;j<n;j++)m.tri(p,ring[j],ring[(j+1)%n],i===0?'#684630':hue,M.cloth);
        }
        bottom=ring;
      }
    };
    drape([[-.443,.153,5.574,.361,.119,-.132,.146],[-.445,.156,5.681,.359,.12,-.129,.139],
      [-.49,.148,6.683,.274,.115,.114,.127],[-.447,.156,7.272,.247,.103,.074,.073],
      [-.407,.17,8.271,.312,.123,-.027,.048],[-.428,.154,8.646,.263,.091,.057,.071],
      [-.441,.155,8.909,.119,.078,-.023,.061],[-.443,.154,9.104,.064,.044,.02,.027]],
      16,ochre,(i,j,c)=>i===1?seam:i===7?lining:j===3?'#aa5c38':c);
    for(const side of [-1,1]){
      const X=t=>shoulder+side*t;
      const elbow=side<0?.121:.353,y=side<0?.328:.203,z=side<0?6.379:6.602;
      drape([[X(elbow),y,z,.084,.062,.127*side,.019],[X(elbow+.049),y,z+.156,.084,.064,.119*side,.037],
        [X(.339),y-.026,z+.609,.079,.065,-.077*side,.028],[X(.334),.204,7.986,.106,.076,-.031*side,.046],
        [X(.278),.171,8.439,.084,.078,-.081*side,.061],[X(.202),.154,8.644,.048,.037,-.095*side,.037]],
        9,ochre,(i,j,c)=>i===1?(side<0?lining:seam):j===5?'#976234':c);
      const a=g(X(.036),.317,8.441),b=g(X(.191),.284,8.669);
      const c=g(X(.101),.231,8.897),d=g(X(.013),.258,8.742);
      m.quad(a,b,c,d,lining,M.cloth);m.tri(a,b,g(X(.139),.278,8.359),seam,M.cloth);
    }
    for(let j=0;j<3;j++){
      const h=7.543+j*.313;
      beam(m,g,[-.499,.264,h],[-.371,.302,h+.024],.012,seam,M.cloth,4);
      beam(m,g,[-.375,.308,h-.036],[-.384,.307,h+.083],.018,bronze,M.metal,6);
    }
    // 旧信袋的肩带贴着钩头走，拐弯处露出内层皮。袋底的缝和弯曲的搭盖留一点磨亮的边。
    const leather='#704731',dark='#553528',warm='#aa6846',flap='#94543d';
    for(const side of [-1,1]){
      const x=.469+side*.296;
      let a=[.476,.193,9.186];
      for(const b of [[.476+side*.058,.178,9.123],[x-side*.043,.166,8.179],[x,.197,7.619]]){
        const end=(p,c)=>g(p[0]+c*.023,p[1],p[2]+c*.021*side);
        m.quad(end(a,-1),end(a,1),end(b,1),end(b,-1),leather,M.cloth);
        beam(m,g,a,b,.014,dark,M.plaster,4);a=b;
      }
      beam(m,g,[x,.197,7.571],[x,.202,7.741],.032,bronze,M.metal,6);
    }
    const curves=[[6.521,.207,.066],[6.579,.304,.095],[6.786,.337,.102],
      [7.477,.329,.104],[7.724,.281,.091],[7.804,.212,.057]];
    const soft=t=>Math.sign(t)*abs(t)**.54;
    const bag=(k,j)=>{
      const [h,w,d]=curves[k],a=j*T/16;
      return g(.461+w*soft(cos(a)),.17+d*soft(sin(a)),h+.051*cos(a)+.039*sin(3*a)*sin(2*a));
    };
    for(let k=1;k<curves.length;k++)for(let j=0;j<16;j++){
      m.quad(bag(k-1,j),bag(k-1,j+1),bag(k,j+1),bag(k,j),k===1?dark:k===2?mix(leather,dark,.393):leather,M.cloth);
      if(k===1||k===curves.length-1){
        const top=k===1?0:k;
        m.tri(bag(top,j),bag(top,j+1),g(.461,.17,curves[top][0]),dark,M.cloth);
      }
    }
    const cover=(u,k)=>{
      const h=[7.776,7.736,7.478,7.127,7.064][k],w=[.245,.303,.337,.304,.278][k];
      const y=[.179,.254,.303,.309,.304][k];
      return g(.461+u*w,y-.016*u*u,h+.034*u+.223*u*u*(k>=3?1:.209));
    };
    for(let j=0;j<10;j++)for(let k=1;k<=4;k++){
      const a=j/5-1,b=a+.2;
      m.quad(cover(a,k-1),cover(b,k-1),cover(b,k),cover(a,k),k===4?warm:flap,M.cloth);
      if(k===4&&j%2===0)m.stem(cover(a,4),cover(b,4),.006,.006,'#c47f54',M.flat,3);
    }
    board(m,g,.427,.259,6.876,.502,.314,7.459,leather,M.cloth);
    for(const x of [.403,.522])beam(m,g,[x,.321,6.977],[x,.321,7.129],.012,bronze,M.metal,5);
    for(const h of [6.977,7.129])beam(m,g,[.402,.32,h],[.522,.32,h],.012,bronze,M.metal,5);
    for(const [x,h,c] of [[-.691,.607,indigo],[-.178,.422,'#9b5949'],[.611,.371,'#557e74']]){
      glaze(m,g,x,.19,height,h,c,2,true);
    }
    // 织网人从窗前抽出的一小枝薄荷。釉陶底压在耳板上。
    glaze(m,g,.169,.201,height,.53,'#735039',0);
    herb(m,g,.169,.201,height+.533,.468,17);
    // 从炉子到床梯的地板收边留接槎。门心保留原蓝色舱毯。
    for(let k=0;k<14;k++){
      const x=w*((k+.565)/7-1),v=-d*.862+d*1.735*coin(k,441);
      const point=(x,y)=>f(x,y,.069);
      const c=mix(oak,ink,.18+.26*coin(381,k));
      m.quad(point(x,-d+.121),point(x,d-.129),point(x+.017,d-.129),point(x+.014,-d+.121),c,M.plank);
      if(k<13)m.quad(point(x+.02,v),point(x+.02,v+.017),point(x+w/7,v+.015),point(x+w/7,v),c,M.plank);
    }
  }
  // 站在屋内朝街道看。门拱侧边跟随外墙的十块弧段，斜梁终点取实柱心。
  // 长围裙和挑担者常擦到的内竖角留一段浅木本色，不在门心和头上添挂件。
  function doorReturn(m,s){
    const {d,w,top,pk,porch:{arch}}=s,pt=(x,y,z)=>s.pt(x,d+y,z);
    const wood=arch?'#705543':s.style===3?'#775032':'#714732';
    const oakEnd=mix(wood,ink,.412),stone=mix(s.lime,'#6a6862',.611);
    for(const a of [-1,1]){
      const f=(x,y,z)=>pt(x*a,y,z);
      const key=coin(pk,a),z=arch?8.021:8.479,base=arch?stone:wood;
      // 柱顶收一层斗口，斜枋从斗口进墙角的立柱。桁片不再斜着插进门洞。
      board(m,f,1.094,-.311,z-.084,1.421,-.128,z+.169,base,arch?M.rock:M.plank,3);
      const h=min(top-1.364,11.348);
      beam(m,f,[1.311,-.207,z+.137],[w-.225,-.222,h],.109,oak,M.plank,4);
      const cheek=(x,v,y=-.246)=>f(x,y,z+v);
      // 承梁端的销眼，梁端留出旧漆层下露出的木胎。
      const a0=cheek(1.113,-.076),a1=cheek(1.113,-.426),b1=cheek(1.318,-.604),b0=cheek(1.318,-.091);
      m.quad(a0,a1,b1,b0,oakEnd,M.plank);
      beam(m,f,[1.207,-.206,z-.287],[1.207,-.269,z-.287],.043,bronze,M.metal,6);
      // 竖料内侧磨圆，口沿向后斜收进柱身，边缘没有悬空的尖角。
      const corner=(i,t)=>{
        const v=1.302+t*(z-1.812);
        const dz=.026*sin(3*t+key)*(i>1?1:.5);
        return f([1.092,1.094,1.132,1.149][i],[-.181,-.244,-.251,-.226][i],v+dz);
      };
      for(let i=0;i<3;i++)for(let j=0;j<3;j++){
        const A=corner(i,j/3),B=corner(i,(j+1)/3),C=corner(i+1,(j+1)/3),D=corner(i+1,j/3);
        m.quad(A,B,C,D,mix(wood,alder,i===1?.447-.121*j:.166-.063*j),M.plank);
      }
      if(!arch){
        // 木门楣上交钉的一角，明榫压在大枋下，不跨越可通行的门心。
        board(m,f,1.067,-.282,8.729,1.343,-.246,8.968,mix(wood,alder,.17),M.plank,3);
        for(const x of [1.104,1.279])beam(m,f,[x,-.269,8.845],[x,-.298,8.845],.025,ink,M.plank,5);
        continue;
      }
      // 原内径、圈石、外侧砂浆在同一放样角上。正面石楔留的缝后面是真实灰浆。
      const edge=(j,r,y)=>f(r*cos(j*PI/10),y,8.138+.976*r*sin(j*PI/10));
      for(let j=0;j<5;j++){
        const c=mix(stone,s.lime,.314*coin(pk,7*a+j)),t=k=>k===5?.018:0;
        const p=(k,i)=>edge(k,[1.181,1.102,1.137,1.318,1.379][i],[-.142,-.224,-.286-t(k),-.286-t(k),-.213][i]);
        const grout=mix(stone,ink,.374);
        m.quad(edge(j,1.181,.174),edge(j+1,1.181,.174),edge(j+1,1.103,.222),edge(j,1.103,.222),grout,M.rock);
        // 从屋里向上仰望时，还要盖住最外缘石楔的浅色背面。灰缝向外侧收窄，
        // 在圈石前缘下做一道短小的回口。比正对拱肩时多让出略小于一指的深度。
        m.quad(edge(j,1.103,.222),edge(j+1,1.103,.222),edge(j+1,1.093,.233),edge(j,1.093,.233),grout,M.rock);
        m.quad(edge(j,1.093,.233),edge(j+1,1.093,.233),edge(j+1,1.432,.227),edge(j,1.432,.227),grout,M.rock);
        if(!j)m.quad(edge(0,1.181,.174),edge(0,1.103,.222),edge(0,1.432,.227),edge(0,1.432,.174),grout,M.rock);
        for(let i=0;i<4;i++){
          const col=i<2?mix(c,ink,i===0?.273:.1):i===3?mix(c,s.lime,.191):j===4?mix(c,cream,.228):c;
          m.quad(p(j,i),p(j+1,i),p(j+1,i+1),p(j,i+1),col,M.rock);
        }
      }
    }
  }
  function lampSeat(m,s){
    // 第二道承梁留在屋面和挑空两种显示层里。吊灯的杆头、铁箍、木座都坐在这根实梁上。
    const {top,d,interior:f,style,lamp:[x,y]}=s;
    const Y=-.2*d,g=step(f,x,Y,top-.782),tint=style===2?verdigris:style===1?iron:blackIron;
    board(m,g,-.263,-.119,-.164,.279,.126,.027,mix(oak,ink,.334),M.plank,11);
    board(m,g,-.094,-.137,-.197,.112,.139,-.021,tint,M.metal,11);
    post(m,g,0,y-Y,-.355,.185,.06,.086,tint,M.metal,7,false);
    const l=step(f,...s.lamp);
    post(m,l,0,0,-.595,.103,.052,.112,bronze,M.metal,6);
    post(m,l,0,0,style%2?.333:.609,.187,.114,.085,tint,M.metal,7);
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
        board(m,f,x-.119,y-.121,-.042,x+.119,y+.117,top-.438,oak,M.plank,1);
        // 穿柱处沿受力方向留一方枋头。位置随梁和撑的角度而动，端头不戳过外墙。
        board(m,f,x-.146,y-.159,top-.987,x+.146,y+.157,top-.453,mix(oak,ink,.318),M.plank,11);
        beam(m,f,[x,y,top-4.104],[x,y-l*.139,top-4.104],.041,mix(alder,ink,.221),M.plank,5);
        beam(m,f,[x,y,top-4.286],[x-a*1.272,y,top-.301],.127,oak);
        beam(m,f,[x,y,top-3.676],[x,y-1.141*l,top-.449],.117,oak);
      }
      streetLight(m,s,a);
    }
    doorReturn(m,s);
    lampSeat(m,s);
    const l=step(f,...s.lamp);
    if(s.style===1){
      for(let j=0;j<12;j++){
        const p=(u,z,r)=>l(r*cos(u*T/12),r*sin(u*T/12),z);
        m.quad(p(j,-.377,.184),p(j+1,-.377,.184),p(j+1,.384,.287),p(j,.384,.287),
          j%3===0?mix(accent,iron,.53):j%2===1?'#efdab2':'#e2bc90',j%3===0?M.metal:M.glow);
      }
    }
    turn(m,l,0,0,-.573,[[.053,.022],[.196,.147],[.209,.21],[.169,.247]],blackIron,M.metal,8);
    for(let j=0;j<6;j++){
      const x=sin(T*j/6),y=cos(T*j/6),r=s.style===1?.279:.191;
      beam(m,l,[.192*x,.192*y,-.397],[r*x,r*y,.389],.018,iron,M.metal);
    }
    if(s.style===2||s.style===0){
      const col=s.style===0?rust:lagoon;
      turn(m,l,0,0,.301,[[.364,.14],[.474,.024,iron],[.448,.104,col],[.331,.247,col],[.159,.401,col],[.091,.406,verdigris]],s.tile,M.metal,13);
    }
    floorMat(m,s);
    if(s.id==='quay')pilotsKit(m,s);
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
  // 纸上的海湾按实地海岸等高线画，驿站、提灯宅和石屋的点位也来自同一张地图。
  // 锚点在对应的纸面三角形上重心插值，避免墨线从卷起的边缘漂起或埋到纸背。
  // 按纸面原三角形插值，书脊和卷边处的墨迹不会穿到背面。
  function inkSurface(sheet,R,N){
    return (x,y,h=.006)=>{
      const i=(x/R+1)*N*.5,j=(y+.327)/.214;
      const a=min(N-1,max(0,floor(i))),b=min(2,max(0,floor(j))),u=i-a,v=j-b;
      const A=sheet((2*a/N-1)*R,-.327+.214*b),B=sheet((2*(a+1)/N-1)*R,-.327+.214*(b+1));
      const D=u>v?sheet((2*(a+1)/N-1)*R,-.327+.214*b):sheet((2*a/N-1)*R,-.327+.214*(b+1));
      return A.map((z,k)=>z*(1-max(u,v))+B[k]*min(u,v)+D[k]*abs(u-v)+(k===2?h:0));
    };
  }
  // 左边是各户的手艺，右边按同住家人的真实班次留出不同长度的值班行。
  // 只用细小的示意画和分行标记，详细姓名、时间和储量仍由可翻开的家账提供。
  function householdMark(m,s,inkAt,R){
    const {id,pk,household}=s,tone=mix(s.accent,ink,.279),ochre='#bc7955',soft='#ad926f';
    const p=(x,y,h=.014)=>inkAt(R*x,y,h);
    const line=(x,y,X,Y,w,c,h)=>{
      const len=hypot((X-x)*R,Y-y)||1,dx=w*(y-Y)/(R*len),dy=w*(X-x)*R/len;
      // 长笔画必须跟着书脊两边的纸拱。用短线段接笔，共用正反两侧的端点。
      const n=max(1,Math.ceil(len/.096)),edge=(i,a)=>p(x+(X-x)*i/n+dx*a,y+(Y-y)*i/n+dy*a,h);
      let left=edge(0,1),right=edge(0,-1);
      for(let i=1;i<=n;i++){
        const l=edge(i,1),r=edge(i,-1);
        m.quad(left,right,r,l,c,M.flat);
        left=l;right=r;
      }
    };
    const spot=(x,y,w,H,tilt,c,n=10,h=.014)=>{
      const edge=i=>{
        const a=T*i/n,r=w*cos(a),t=H*sin(a);
        return p(x+r*cos(tilt)-t*sin(tilt)/R,y+r*R*sin(tilt)+t*cos(tilt),h);
      };
      const center=p(x,y,h);
      for(let j=0;j<n;j++)m.tri(center,edge(j),edge(j+1),c,M.flat);
    };
    const x=-.521,y=-.035;
    if(id==='cistern'||id==='woodside'){
      // 守泉人记下水车辐条，木工记下树轮与锯口。
      const saw=id==='woodside',r=saw?.231:.265;
      for(let j=0;j<16;j++){
        const a=j*PI/8,b=a+PI/8;
        line(x+r*cos(a),y+R*r*sin(a),x+r*cos(b),y+R*r*sin(b),.008,saw?rust:lagoon);
        if(saw){
          const q=x-.051;
          line(q+.131*cos(a),y+.067*sin(a),q+.131*cos(b),y+.067*sin(b),.005,ochre);
        }else if(j%2===1)line(x,y,x+r*cos(a),y+R*r*sin(a),.005,silt,.009);
      }
      if(saw)line(x+.066,y+.012,x+.271,y+.183,.007,tone,.023);
      else for(let i=0;i<2;i++)for(let j=0;j<8;j++){
        const H=j=>.128+.029*i+.011*cos(j*2.76+.83*i);
        line(-.857+.082*j,H(j),-.857+.082*(j+1),H(j+1),.005,lagoon,.022);
      }
      spot(x-.013,y,.059,.031,0,oak,8,.023);
    }else if(id==='sheaf'){
      // 两枝麦芒。
      for(const direction of [-1,1]){
        const a=direction*.145;
        line(x,.172,x+a,-.159,.008,alder);
        for(let j=0;j<6;j++){
          const side=(j%2?1:-1),u=x+a*(.602+.061*j);
          spot(u+.064*side,-.043-.029*j,.092,.018,.894*side,side<0?oak:ochre,7,.021);
        }
      }
    }else if(id==='courtyard'){
      spot(x,y+.044,.202,.113,0,red,14);
      spot(x+.026,y+.041,.131,.078,0,'#e3a074',11,.022);
      for(let i=0;i<5;i++)spot(x+.023+.076*cos(i*T/5),y+.046+.044*sin(i*T/5),.029,.014,0,red,5,.028);
      line(x-.011,y-.072,x+.083,y-.177,.009,oak);
      spot(x+.138,y-.166,.139,.026,.243,oil,9,.018);
      spot(x-.084,y-.166,.168,.033,.384,fern,9,.02);
    }else if(id==='glen'){
      spot(x,y+.058,.269,.099,0,ochre,15);
      spot(x,y+.017,.274,.107,0,'#d5a257',15,.021);
      for(let i=0;i<5;i++)spot(x-.035+.124*cos(i*T/5),y+.023+.051*sin(i*T/5),.021,.012,0,oak,5,.027);
      line(x,y+.025,x+.231,y-.069,.006,rust,.028);
      line(x,y+.025,x+.278,y+.026,.005,rust,.028);
    }else{
      spot(x,y+.069,.213,.091,0,indigo,14);
      spot(x,y+.019,.216,.046,0,lagoon,13,.019);
      line(x-.296,y+.029,x+.296,y+.029,.014,ink,.021);
      for(let j=0;j<3;j++){
        const a=x-.084+.088*j;
        line(a,y-.003,a+.053,y-.082,.007,silt);
        line(a+.053,y-.082,a-.019,y-.143,.007,silt);
      }
    }
    // 色点、晨昏和一天里外出的区间。翻阅处留出空白。
    for(let j=0;j<2;j++)line(x-.194+.239*j,.203,x-.095+.285*j,.196,.006,ochre);
    const morning=.141,night=.864,clock=h=>morning+(night-morning)*h/24;
    line(morning,-.237,night,-.232,.006,soft,.01);
    for(let i=0;i<5;i++){
      const t=clock(i*6);
      line(t,-.245,t,-.224,.005,ink);
    }
    for(const [j,person]of household.entries()){
      const v=-.156+.386*(j+.133)/household.length;
      const a=clock(person.start),b=clock(person.end),r=coin(pk,j);
      spot(.132,v,.047,.024,r*.77,j%2?rust:tone,7);
      line(a,v,b,v+.008*(r-.5),.006,silt);
      line(a,v-.024,a,v+.008,.008,rust,.018);
      line(b,v-.009,b-.019,v+.018,.006,tone,.019);
      for(let i=0;i<4;i++){
        const left=a+(b-a)*i*.25,y=v+.027+.006*coin(j,i);
        line(left,y,left+.044+.046*coin(pk*i,j),y-.002,.004,soft);
      }
    }
    line(.098,.224,.492,.222,.006,red);
    line(.526,.225,.624,.219,.005,soft);
  }
  function quayChart(m,s,sheet,R,N){
    const xMin=22,xMax=57.75,yMin=-10,yMax=25;
    const inkAt=inkSurface(sheet,R,N);
    const toPaper=(u,v,h,dx=0,dy=0)=>inkAt(.442-.884*(u-xMin)/(xMax-xMin)+dx,-.282+.551*(v-yMin)/(yMax-yMin)+dy,h);
    const cols=24,rows=14,relief=[];
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const x=xMin+i*(xMax-xMin)/cols,y=yMin+j*(yMax-yMin)/rows;
      relief.push([x,y,C.floor(x,y)-.01733]);
    }
    for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
      const p=j*(cols+1)+i,ring=[relief[p],relief[p+1],relief[p+cols+2],relief[p+cols+1]];
      const water=[],cuts=[];
      for(let k=0;k<4;k++){
        const [x,y,h]=ring[k],[u,v,z]=ring[(k+1)%4];
        if(h<=0)water.push(toPaper(x,y,.009));
        if((h<=0)!==(z<=0)){
          const t=h/(h-z),a=x+t*(u-x),b=y+t*(v-y);
          water.push(toPaper(a,b,.009));cuts.push([a,b]);
        }
      }
      const wash=mix('#548782','#9dbbb0',cuts.length?.749:.222+.258*coin(i,j));
      for(let k=2;k<water.length;k++)m.tri(water[0],water[k-1],water[k],wash,M.flat);
      for(let k=1;k<cuts.length;k+=2){
        const [u,v]=cuts[k-1],[a,b]=cuts[k],length=hypot(u-a,v-b)||1;
        const tip=(x,y,t)=>toPaper(x,y,.017,(v-b)*t/length,(u-a)*t/length);
        m.quad(tip(u,v,-.003),tip(a,b,-.003),tip(a,b,.003),tip(u,v,.003),ink,M.flat);
      }
    }
    for(const q of C.homes){
      const u=q.cx,v=q.cy;
      if(u<xMin+1||u>xMax-1||v<yMin+1||v>yMax-1)continue;
      const home=q.id===s.id,r=home?.023:.014;
      const p=(x,y)=>toPaper(u,v,.024,x*r,y*r);
      m.quad(p(-.856,.627),p(.829,.629),p(.829,-.609),p(-.856,-.609),home?red:silt,M.flat);
      m.tri(p(-1.09,-.609),p(0,-1.378),p(1.1,-.609),rust,M.flat);
    }
    const instrument=inkAt(-.294,.174,.011);
    const north=(x,y,z)=>{const p=s.desk.f(x-.294,y+.174,0);return [p[0],p[1],z+instrument[2]];};
    post(m,north,0,0,-.034,.046,.094,.112,bronze,M.metal,15);
    rosette(m,north,0,0,.013,.103,8,iron,s.accent,true);
  }
  // 工作台上读到的家账。账页压在木封面上，航图、木样和种苗单横向卷收，近看仍有纸背。
  function ledger(m,s){
    const {desk:{f,tw:w},id,accent}=s;
    const rolled=['quay','woodside','courtyard'].includes(id);
    const sheet=(x,y,h=0)=>f(x,y,3.026+h+(rolled?.016*cos(y*9+x*2):
      .094*sin(PI*abs(x)/.843)+.039*abs(x))+.009*sin(y*13.8+4.32*x));
    const R=rolled?.498:.636,N=14;
    for(let i=0;i<N;i++){
      const x=R*(2*i/N-1),X=R*(2*(i+1)/N-1);
      for(let j=0;j<3;j++){
        const y=-.327+.214*j,Y=y+.214;
        const paper=rolled?'#ece0c2':i<7?'#ead8b1':'#e5cc9f';
        m.quad(sheet(x,y),sheet(X,y),sheet(X,Y),sheet(x,Y),!rolled&&(i===6||i===7)?mix(paper,silt,.094):paper,M.cloth);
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
        const p=sheet(a*R,t),q=f(a*(R+step*sin(v)),t,0);
        return [q[0],q[1],p[2]+(r-step*cos(v))*K];
      };
      for(let j=0;j<25;j++){
        m.quad(spiral(j,-.33),spiral(j+1,-.33),spiral(j+1,.32),spiral(j,.32),j<7?oat:j<17?cream:'#bf8d5e',M.cloth);
        for(const v of [-.33,.32]){
          const edge=k=>{const p=spiral(k,v);p[2]+=.022;return p;};
          m.quad(spiral(j,v),spiral(j+1,v),edge(j+1),edge(j),alder,M.cloth);
        }
      }
      beam(m,f,[R*a,-.397,3.02+r*K],[R*a,.387,3.02+r*K],.019,blackIron,M.metal,6);
    }
    if(id==='quay'){
      quayChart(m,s,sheet,R,N);
    }else{
      householdMark(m,s,inkSurface(sheet,R,N),R);
      if(!rolled){
        // 从书脊贴着皮封折出的织绦，沿前缘向桌面下垂，不伸入书页。
        const edge=(y,h,w)=>f(-.039+(y-.311)*.377+w,y,h);
        let prev;
        for(const [y,z] of [[.302,2.994],[.342,2.997],[.364,2.98],[.376,2.928],[.398,2.911],[.466,2.909]]){
          const next=[edge(y,z,-.026),edge(y,z,.01),edge(y,z,.022)];
          if(prev){
            m.quad(prev[0],prev[1],next[1],next[0],s.accent,M.cloth);
            m.quad(prev[1],prev[2],next[2],next[1],oat,M.cloth);
          }
          prev=next;
        }
      }
    }
    const a=['stone','cistern','woodside'].includes(id)?1:-1,X=(w-.261)*a;
    // 羽毛笔插进墨口，墨点只落在用笔的这一侧。
    const pot=mix(accent,blackIron,.63);
    turn(m,f,X,-.041,2.901,[[.103,0],[.126,.044],[.139,.181],[.101,.267,pot],
      [.105,.302,lagoon],[.113,.325],[.089,.36,silt],[.073,.344,ink],[.077,.286,ink],[0,.286,'#352b33']],pot,M.plaster,9);
    for(let i=0;i<3;i++){
      const x=X+a*(.093-.083*i),y=.145+.028*coin(i,s.pk),r=.009+.014*coin(i,3);
      for(let j=0;j<6;j++){
        const p=t=>f(x+.87*r*cos(T*t/6),y+r*sin(T*t/6),2.907);
        m.tri(f(x,y,2.907),p(j),p(j+1),i?ink:silt,M.flat);
      }
    }
    const tone=id==='quay'||id==='cistern'?'#c3cfcc':id==='glen'||id==='sheaf'?'#dcbd90':'#e4d3b0';
    Q.kit.quill(m,f,X,-.041,3.169,a*(.263+.083*coin(s.pk)), -.073-.084*coin(s.pk,43),1.432,s.pk,tone);
    const u=-X;
    if(id==='stone')bread(m,f,u+.088,2.903,.631,0);
    else if(id==='woodside')glaze(m,f,u,.051,2.903,.679,oil,2,true);
    else if(id==='cistern')glaze(m,f,u,.015,2.903,.652,aqua,3);
    else if(id==='courtyard')pouch(m,f,u,0,3.236,.135,.336,rust,M.plaster,8);
    else if(id==='glen'){
      glaze(m,f,u,.026,2.901,.579,lagoon,1);
      turn(m,f,u,.026,3.191,[[.196,-.008],[.185,.006],[0,.001]],'#f5e5bd',M.plaster,14);
      m.stem(f(u-.048,-.081,3.173),f(u+.071,.318,3.476),.014,.022,alder,M.plank,6);
    }else if(id==='quay'){
      post(m,f,u,0,2.903,.158,.219,.229,bronze,M.metal,11);
      rosette(m,f,u,0,3.068,.196,8,ink,red,true);
    }else glaze(m,f,u,.029,2.903,.591,accent,1);
  }
  const bodies=['#b96145','#d19168','#995640'],glazes=[lagoon,indigo,'#a3594d'],ties=[rust,wheat,indigo];
  const palette=(d={})=>[d.glaze>=0?glazes[d.glaze]:(bodies[d.form]||bodies[0]),ties[d.tie]||cream];
  // 桌面上可滚动的转盘只传入一次局部顶点。外框不随拉坯一起转。
  const claySeat=(top,s,shape)=>top-.011*s*(1.17-.327*shape);
  function wheel(m,s,t,shape,d){
    const {desk:{f},pk}=s;
    const a=d?.preview?t*1.794:d?.form>=0?.137:t*.227,
      k=step(f,0,0,2.807,a),O=k(0,0,0),U=k(1,0,0),dx=U[0]-O[0],dy=U[1]-O[1];
    const disc=(x,y,z)=>[x,y,z];
    P.g3.detail(m,'cove-throw-'+shape,g=>{
      // 外圈环沟、湿泥和擦去泥浆后的弧痕同高，边缘被擦破，里圈憎水处仍见木色。
      const clay=bodies[shape],seat=mix(clay,alder,.642);
      const turntable=[[.683,0,oak],[.749,.027,ink],[.782,.10,seat],[.789,.169,alder],
        [.782,.202,seat],[.762,.229,mix(oat,seat,.678)],[.733,.228,seat],[.717,.209,seat],
        [.706,.195,oak],[.683,.192,clay],[.658,.195,seat],[.649,.207,seat],[.633,.211,clay],[.121,.211,seat],[0,.211,clay]];
      lathe(g,disc,0,0,0,1,turntable,30,M.plaster,(t,j,color,h,r)=>{
        const trace=.12+.457*max(0,cos(t*2-j*.467)+.371*sin(7*t+j*.209));
        return r?[mix(color,j===10?ink:oat,trace*(j===9||j===11?.463:.269)),0,j>1&&j<12?.003*cos(4*t+j):0]:[color];
      });
      for(let j=0;j<9;j++){
        const t=.033*j+.459*sin(4.614*j)+2.051*(j%3),r=.667+.031*coin(j,4),w=.009+coin(j,22)*.016;
        pouch(g,disc,cos(t)*r,sin(t)*r,.199,w,.014+w*(j%3===1?1.33:.42),j%3?clay:seat,M.plaster,5);
      }
      bell(g,disc,0,0,claySeat(.211,.834,shape),.834,shape,clay,rust,0,'raw');
    },pk,undefined,(V,N,A,B)=>{
      for(let j=0;j<A.length;j+=3){
        V[j]=O[0]+A[j]*dx-A[j+1]*dy;V[j+1]=O[1]+A[j]*dy+A[j+1]*dx;V[j+2]=O[2]+A[j+2];
        N[j]=B[j]*dx-B[j+1]*dy;N[j+1]=B[j]*dy+B[j+1]*dx;N[j+2]=B[j+2];
      }
    });
  }
  // 切剩的彩玻露出有厚度的浅色豁口，斜放在操作者近手一侧。
  function glassCut(m,f,x,y,a,w,h,c){
    const k=step(f,x,y,0,a),corners=[[-w*.61,-h*.34],[w*.117,-h*.68],[w*.642,h*.122],[-w*.297,h*.504]];
    for(let i=0;i<4;i++){
      const u=corners[i],v=corners[(i+1)%4];
      m.quad(k(...u,0),k(...v,0),k(...v,.038),k(...u,.038),mix(c,ink,.36),M.plaster);
      m.quad(k(...u,.038),k(...v,.038),k(v[0]*.893,v[1]*.893,.047),k(u[0]*.893,u[1]*.893,.047),i%3?mix(c,cream,.448):cream,M.plaster);
      m.tri(k(u[0]*.893,u[1]*.893,.047),k(v[0]*.893,v[1]*.893,.047),k(0,0,.048),mix(c,aqua,.067*i),M.plaster);
    }
  }
  function tryGlaze(m,f){
    // 布铺在十边形台面的内接圆内。先放三只颜料瓶，再留两块实作净面给花样与铃身。
    board(m,f,-.891,-.338,0,.719,.528,.018,'#c2aa86',M.cloth);
    for(let j=0;j<3;j++){
      const x=-.679+j*.642,y=-.594+.044*cos(j*2.29),s=.593+j*.044;
      glaze(m,f,x,y,0,s,glazes[j],3);
      const t=.925*j-.8;
      glassCut(m,f,-.589+.374*j,.761-.069*(j===0),t,.198-j*.018,.144+.033*j,[aqua,'#b06650',indigo][j]);
    }
    for(const a of [-.867,.691]){
      cloth(m,f,a,-.325,.019,.011,.826,'#896454');
      for(let j=0;j<20;j++)cloth(m,f,a-.001,-.324+j*.041,.02,.014,.024,cream);
    }
    post(m,f,-.497,.091,.018,.037,.397,.392,oak,M.plank,23);
    post(m,f,-.497,.091,.054,.012,.39,.385,'#a27456',M.plaster,23);
    post(m,f,.306,.079,.018,.051,.361,.357,iron,M.metal,24);
    rosette(m,f,.306,.079,.067,.344,8,lagoon,'#9c5d53',true);
    const p=(t,h)=>[.837+.103*t,.577-.876*t,h];
    beam(m,f,p(0,.032),p(.784,.032),.032,alder,M.plank,8);
    beam(m,f,p(.758,.036),p(.836,.036),.036,verdigris,M.metal,8);
    beam(m,f,p(.834,.029),p(.932,.029),.029,oak,M.cloth,7);
    beam(m,f,p(.919,.023),p(1,.023),.023,indigo,M.cloth,7);
  }
  function chimeStand(m,q){
    for(const x of [-.716,.722]){
      post(m,q,x,-.1,0,3.629,.063,.073,alder,M.plank,9);
      post(m,q,x,-.1,0,.125,.153,.151,oak,M.plank,8);
      post(m,q,x,-.1,.116,.249,.151,.078,oak,M.plank,8);
      for(const h of [.357,.444,3.053,3.324,3.568])post(m,q,x,-.1,h,.072,.082,.082,h===.444?bronze:oak,M.plank,9);
      beam(m,q,[x,-.1,3.112],[x-Math.sign(x)*.196,-.1,3.459],.042,oak);
      for(const a of [-1,1])beam(m,q,[x,-.1,.319],[x,-.106+a*.31,.051],.039,oak);
      board(m,q,x-.113,-.454,0,x+.113,.243,.083,oak);
    }
    beam(m,q,[-.846,-.1,3.481],[.843,-.1,3.481],.074,oak,M.plank,8);
    for(let j=0;j<3;j++)beam(m,q,[-.043+j*.033,-.1,3.481],[-.012+j*.034,-.1,3.481],.087,j===0?rust:oat,M.cloth,8);
    // 丝线缠在同一个木线轴上，最下方的木边压在桌面。浅碗内留数块穿绳的小舌。
    const u=-1.133,v=.139;
    post(m,q,u,v,0,.798,.073,.072,alder,M.plank,9);
    for(let j=0;j<3;j++){
      const z=.019+j*.23;
      post(m,q,u,v,z-.019,.065,.216,.217,alder,M.plank,14);
      for(let k=0;k<4;k++){
        const r=.185+.009*sin(k*.91+2.3*j);
        // 相邻两层线共用一道接缝，内侧看不到独立的两块整圆。
        const next=k===3?r*.994:.185+.009*sin((k+1)*.91+2.3*j);
        post(m,q,u,v,z+.045+k*.045,.045,r,next,k%2?ties[j]:mix(ties[j],oak,.157),M.cloth,14,false);
      }
    }
    post(m,q,u,v,.689,.067,.218,.213,alder,M.plank,14);
    const X=1.032,Y=.29;
    glaze(m,q,X,Y,0,.643,aqua,1);
    for(let i=0;i<4;i++){
      const a=i*T/4;
      pouch(m,q,X+.095*cos(a),Y+.099*sin(a),.271+.078*(i%2),.062,i%2?.214:.137,i%3?oak:'#865445',M.plaster,7);
    }
  }
  function craft(m,s,t,d) {
    const {id,pk,desk:{f}}=s;
    d=P.VILLAGE_BOOK?.preview(id)||d;
    const ready=d?.form>=0,shape=ready?d.form:0;
    const [c,a]=palette(d);
    m.pk(pk);
    if(id==='potter')wheel(m,s,t,shape,d);
    else if(id==='glazier'){
      const q=step(f,0,.031,2.898);
      P.g3.detail(m,'port-bench-glazier',g=>tryGlaze(g,q),pk);
      P.g3.detail(m,'port-glaze',g=>bell(g,q,-.497,.091,claySeat(.066,.514,shape),.514,shape,ready?c:cream,lagoon,0,true),pk,shape+'-'+(ready?c:cream));
    }else{
      const q=step(f,0,0,2.902);
      P.g3.detail(m,'port-bench-ringer',g=>chimeStand(g,q),pk);
      P.g3.detail(m,'port-chime',g=>{
        const eye=1.518+.679*(1.368*(1.17-shape*.327)+.272);
        beam(g,q,[0,-.1,3.469],[0,-.099,eye],.016,ink,M.cloth,6);
        bell(g,q,0,-.099,1.518,.679,shape,ready?c:verdigris,a,1,true);
      },pk,shape+'-'+(ready?c:verdigris)+'-'+a);
    }
    m.pk(0);
  }
  // 拨音台面只留换签、补绳与调音所需。越过中部的铃舌始终能看到海。
  function tuning(m,f){
    const top=3.151,sea='#537972';
    for(const a of [-1,1]){
      const y=a*1.041;
      // 铜销把伸出的门楣钉进榫肩，临海一面留一道磨成银灰的旧箍。
      for(const s of [-1,1]){
        const x=s*1.737;
        board(m,f,x-.098,y-.111,8.926,x+.098,y+.111,9.169,'#89654d');
        board(m,f,x-.11,y-.119,9.087,x+.11,y+.119,9.151,verdigris,M.metal);
        board(m,f,x-.093,y-.113,3.079,x+.093,y+.113,3.487,oak);
        board(m,f,x-.103,y-.117,3.388,x+.103,y+.117,3.461,'#52625f',M.metal);
        for(const h of [3.254,9.249])pouch(m,f,x,y+a*.112,h,.029,.072,bronze,M.metal,6);
        beam(m,f,[x,y,8.662],[x-s*.26,y,9.23],.07,oak);
        beam(m,f,[x-s*.047,y,3.386],[x-s*.306,y,3.137],.046,oak);
        for(const z of [1.259,2.597])pouch(m,f,s*1.49,a*1.077,z,.032,.078,iron,M.metal,6);
      }
      board(m,f,-1.722,y-.119,9.104,1.722,y+.119,9.154,'#9c7454',M.plank,11);
      board(m,f,-1.742,a*1.178-.017,2.776,1.742,a*1.178+.017,2.904,'#503a2e');
      for(let j=0;j<3;j++){
        const x=(j-1)*1.07;
        board(m,f,x-.49,a*1.088-.014,.886,x+.49,a*1.088+.014,2.544,oak,M.plank,7);
        board(m,f,x-.459,a*1.105-.004,.989,x+.459,a*1.105+.004,2.439,'#805c41',M.plank,7);
        beam(m,f,[x-.091,a*1.116,2.273],[x+.091,a*1.116,2.273],.029,iron,M.metal,7);
      }
    }
    // 弯曲的海风外檐按实际瓦面折点布榫，后口和前侧两边都有承托。
    const offset=C.windArch[1]-Q.arch.v,rafter=(a,t,d)=>[a*t*2.786,d,15.873-4.98*t-.694*sin(t*PI)];
    for(const v of [-2.352,-1.446,1.446])for(const a of [-1,1])for(let i=0;i<5;i++)
      beam(m,f,rafter(a,i/5,v+offset),rafter(a,(i+1)/5,v+offset),.104,'#684935');
    for(let j=0;j<3;j++){
      const x=(j-1)*1.359;
      post(m,f,x,0,10.582,.198,.082,.122,'#526360',M.metal,9);
      post(m,f,x,0,10.45,.157,.046,.071,bronze,M.metal,8);
      post(m,f,x,0,10.423,.082,.063,.047,iron,M.metal,8);
      if(j!==1){
        turn(m,f,x,0,7.573,[[.289,.048],[.31,.03],[.302,-.051,oat],[.263,-.049,bronze],[.259,.035,verdigris],[.171,.249,ink],[0,.311,ink]],j?sea:bronze,M.metal,10);
        striker(m,f,x,0,7.496,.697,11);
        pouch(m,f,x,0,6.899,.042,.077,bronze,M.metal,7);
      }
    }
    // 一叠换下的木签扎在盒里，上面的小孔已经被多次抽线磨大。
    const g=step(f,1.037,.26,top,-.231);
    board(m,g,-.333,-.458,0,.331,.456,.09,oak);
    for(const d of [-1,1]){
      board(m,g,d*.326-.023,-.476,.061,d*.326+.023,.467,.308,alder);
      board(m,g,-.322,d*.452-.012,.078,.322,d*.452+.012,.301,'#935f43');
    }
    for(let i=0;i<3;i++){
      const x=(i-1)*.196,shade=[sea,cream,'#ac6544'][i];
      for(let k=0;k<=i;k++)board(m,g,x-.084,-.38,.087+.061*k,x+.084,.386,.148+.061*k,k<i?mix(oat,oak,k*.26):shade);
      const h=.149+.061*i;
      post(m,g,x,.277,h,.006,.025,.024,ink,M.plaster,7);
      for(let k=0;k<3;k++)cloth(m,g,x-.052,-.201+.093*k,h+.001,.079+.017*cos(i+k),.032,i===1?indigo:cream);
    }
    const reel=step(f,-1.092,.227,top,.169);
    post(m,reel,0,0,0,.732,.073,.068,alder,M.plank,10);
    for(const h of [0,.588]){
      post(m,reel,0,0,h,.091,.245,.238,oak,M.plank,16);
      post(m,reel,0,0,h+.019,.034,.252,.251,'#967156',M.plank,16);
    }
    for(let i=0;i<9;i++){
      const r=.19+.007*sin(i*3.1+.13);
      post(m,reel,0,0,.083+i*.057,.061,r,r,([sea,'#668982','#557870'])[i%3],M.cloth,16,false);
    }
    const thread=u=>[.149+.552*u-.192*u*u,-.124+.513*u-.251*sin(T*u),.011+.224*max(0,1-u*6)];
    for(let i=0;i<13;i++)beam(m,reel,thread(i/13),thread((i+1)/13),.011,sea,M.cloth,4);
    for(let i=0;i<3;i++){
      const x=-.83+i*.158,y=-.401+.128*sin(i*2.184);
      post(m,f,x,y,top,.137-.021*i,.063,.076,i?alder:rust,M.plaster,10);
      post(m,f,x,y,top+.135-.021*i,.007,.024,.024,ink,M.plaster,8);
    }
    // 挡风灯用压住台面的陶油胆、窄灯芯和六片挡风玻璃。灯焰和夜间照明取同一点。
    const [U,V,Z]=Q.arch.light,wick=(x,y,z)=>[U+x,V+y,Z+z],base=Q.arch.z+top-Z;
    turn(m,wick,0,0,0,[[.221,base],[.247,base+.063],[.242,base+.137,bronze],
      [.228,-.582,sea],[.197,-.452,sea],[.134,-.408,bronze],[.118,-.293,iron],[0,-.282,alder]],iron,M.metal,14);
    post(m,wick,0,0,-.37,.189,.034,.026,ink,M.cloth,7);
    pouch(m,wick,0,0,-.023,.083,.235,'#f3b374',M.glow,8);
    const pane=(a,r,h)=>[r*cos(a),r*sin(a),h];
    for(let i=0;i<6;i++){
      const a=i*T/6,b=(i+1)*T/6,p=pane(a,.187,-.511),q=pane(a,.176,.343);
      beam(m,wick,p,q,.013,iron,M.metal,5);
      m.quad(wick(...p),wick(...pane(b,.187,-.511)),wick(...pane(b,.176,.343)),wick(...q),'#aab7ae',M.glass);
    }
    turn(m,wick,0,0,0,[[.218,.301],[.218,.379,bronze],[.12,.553,verdigris],[.096,.629,iron],[0,.648]],ink,M.metal,12);
    for(let i=0;i<7;i++){
      const loop=t=>[.096*cos(t*PI),0,.607+.236*sin(t*PI)];
      beam(m,wick,loop(i/7),loop((i+1)/7),.012,bronze,M.metal,5);
    }
    // 右后柱攀上来的一支常春藤只沿柱面生长，不侵入横路和落手区。
    glaze(m,f,1.368,-.739,top,.539,'#9a6650',1);
    post(m,f,1.368,-.739,top+.085,.202,.113,.175,'#4f402e',M.soil,13);
    const tendril=t=>[1.368+.253*min(1,4.336*t)+.042*sin(17*t),-.739-.211*min(1,6*t)+.05*sin(20*t),3.396+4.913*t];
    for(let j=0;j<19;j++){
      const u=tendril(j/19),v=tendril((j+1)/19);
      beam(m,f,u,v,.022-j*.000639,oil,M.bark,5);
      if(j%3||j===0){
        const side=j%2?-1:1,p=.36+sin(j*1.748)*.314;
        const node=[v[0]+side*(.032+.053*p),v[1]+.038+.016*p,v[2]+.061-.028*p];
        beam(m,f,v,node,.01,oil,M.bark,4);
        leaf(m,f,...node,side*(.143+.167*p),.096*cos(j),-.105-.358*p,.089+.109*p,j%2?fern:'#80915f');
        if(p>.376){
          const tip=[node[0]+side*.032,node[1]+.058,node[2]+.032];
          beam(m,f,node,tip,.008,oil,M.bark,4);
          leaf(m,f,...tip,-side*.117,.073,.179-.36*p,.097,'#9ca86c');
        }
      }
    }
  }
  // 从另一条街或工坊窗口能认出台上三样东西。转到近处才画穿绳眼、补漆、线轴的单股绕线和铜销。
  // 盘面高度、挡风罩火芯、挂点和远处铃身摆角与近处实物相同。
  function tuningFromStreet(m,f){
    const top=3.151;
    const q=step(f,1.037,.26,top,-.231);
    board(m,q,-.333,-.458,0,.331,.456,.308,alder,M.plank,7);
    for(let i=0;i<3;i++){
      const x=(i-1)*.196;
      board(m,q,x-.084,-.38,.23,x+.084,.386,.31+.021*i,[lagoon,cream,'#ac6544'][i],M.plank,7);
    }
    turn(m,f,-1.092,.227,top,[[.244,0],[.244,.11],[.197,.11,lagoon],[.194,.61,lagoon],[.238,.61],[.238,.69],[0,.69]],oak,M.plank,8);
    const [U,V,Z]=Q.arch.light,wick=(x,y,h)=>[U+x,V+y,Z+h],base=Q.arch.z+top-Z;
    turn(m,wick,0,0,0,[[.222,base],[.242,base+.134,verdigris],[.134,-.39,lagoon],[0,-.282,alder]],iron,M.metal,6);
    turn(m,wick,0,0,0,[[.217,.301],[.218,.379,bronze],[.096,.627,iron],[0,.649]],iron,M.metal,6);
    post(m,wick,0,0,-.37,.24,.034,.026,ink,M.cloth,4,false);
    pouch(m,wick,0,0,-.023,.083,.235,'#f3b374',M.glow,5);
    for(const side of [-1,1])beam(m,wick,[side*.176,0,-.567],[side*.176,0,.367],.014,iron,M.metal,4);
    turn(m,f,1.368,-.739,top,[[.139,0],[.206,.331],[0,.34,oil]],rust,M.plaster,6);
    let a=[1.368,-.739,top+.309];
    for(let j=1;j<10;j++){
      const d=j/9,b=[1.368+.253*min(1,4.336*d)+.042*sin(17*d),-.739-.211*min(1,6*d)+.05*sin(20*d),3.396+4.913*d];
      beam(m,f,a,b,.018,oil,M.bark,3);
      leaf(m,f,...b,(j%2?1:-1)*.286,.11,-.312,.166,j%3?fern:'#80915f');
      a=b;
    }
  }
  function suspended(m,t,d,hung,across=false){
    const f=(x,y,z)=>[Q.arch.u+x,Q.arch.v+y,Q.arch.z+z];
    const [c,a]=palette(d);
    m.pk(Q.arch.pk);
    P.g3.detail(m,across?'chime-gallery-street':'chime-gallery',g=>across?tuningFromStreet(g,f):tuning(g,f),Q.arch.pk);
    const hook=Q.arch.hook;
    beam(m,f,[0,0,10.856],[0,0,hook-.03],.019,iron,M.metal,6);
    const hit=P.VILLAGE_BOOK?.beat(),lag=hit?(performance.now()-hit.at)/1000:10;
    const impulse=lag>=0?Math.exp(-2.469*lag)*.286:0;
    const sway=sin(t*2.07)*.0184+impulse*sin(lag*14.17);
    const k=(x,y,z)=>{
      const h=(z-hook)/K;
      return f(x*cos(sway)-h*sin(sway),y,hook+K*(h*cos(sway)+x*sin(sway)));
    };
    const shape=d?.form??0;
    const clink=.028*sin(t*2.28+.776)+2.017*impulse*sin(lag*19.04-.088),
      flutter=.062*sin(t*2.931+.217)+.784*impulse*sin(lag*21.88+.58);
    bell(m,k,0,0,hook-.027-.871*(1.434*(1.17-shape*.327)+.191),.871,shape,hung?c:cream,hung?a:rust,2,across?'street':true,clink,flutter);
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
    const archRange=hypot(u-Q.arch.u,v-Q.arch.v);
    if(archRange<19.376)suspended(m,t,d.hung,!!d.hung,archRange>11.693);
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
  // 只在第一次做出这张床的入睡姿态时量一次。枕面与出图共用顶点和对角线，
  // 沿前额、发梢和耳廓背侧压枕，避免用一个固定球心让不同侧脸穿进去。
  function sleepHeight(pose,head){
    if(pose.height)return pose.height;
    let lift=0;
    const {pad,u,v,yaw}=pose,C=cos(yaw),S=sin(yaw);
    function touch(a,b,c,x,y,z){
      const X=b[0]-a[0],Y=b[1]-a[1],U=c[0]-a[0],V=c[1]-a[1],det=X*V-U*Y;
      const r=((x-a[0])*V-(y-a[1])*U)/det,t=((y-a[1])*X-(x-a[0])*Y)/det;
      if(r>=-.00001&&t>=-.00001&&r+t<=1.00001)lift=max(lift,a[2]+r*(b[2]-a[2])+t*(c[2]-a[2])-z);
    }
    for(const [X,Y,Z]of head){
      if(.829-Z<lift)continue;
      const x=u+X*C-Y*S,y=v+X*S+Y*C;
      const l=floor((x-1.166)/.07975)+4,j=floor((y+.12)/.0932)+5;
      for(let i=max(0,l-1);i<=min(7,l+1);i++)for(let k=max(0,j-1);k<=min(9,j+1);k++){
        const a=pad[i][k],b=pad[i+1][k],c=pad[i+1][k+1],d=pad[i][k+1];
        touch(a,b,c,x,y,Z);touch(a,c,d,x,y,Z);
      }
    }
    return pose.height=lift+.011;
  }
  function dreaming(m,s,obj){
    const {p,bed}=obj,{f,z}=bed,[skin,,shirt,,pants]=P.METRO3D.appearance(p.id);
    const pose=pillowPose(bed),{u,v,yaw,a,k,bend}=pose,tilt=cos(a),scale=.814*k;
    const parts=P.METRO3D.restPortrait(p.id),head=[];
    for(const batch of parts)for(let i=0;i<batch.p.length;i+=3){
      const x=batch.p[i],y=batch.p[i+1];
      head.push([scale*batch.p[i+2]/K,scale*(x*tilt+y*bend),K*scale*(y*tilt-x*bend)]);
    }
    const height=sleepHeight(pose,head),q=step(f,u,v,z+height,yaw),center=q(0,0,0);
    let j=0;
    for(const batch of parts)for(let i=0;i<batch.p.length;i+=9){
      const point=t=>q(...head[j+t]),color=t=>batch.c.slice(i+t*3,i+t*3+3);
      const normal=t=>{
        const r=i+t*3,x=batch.n[r],y=batch.n[r+1],z=batch.n[r+2];
        const N=q(z,x*tilt+y*bend,y*tilt-x*bend);
        return [N[0]-center[0],N[1]-center[1],N[2]-center[2]];
      };
      m.triN(point(0),point(1),point(2),normal(0),normal(1),normal(2),color(0),color(1),color(2),M.flat);
      j+=3;
    }
    // 睡衣从被沿以下拢到肩窝，领边口、颈侧和下巴依次叠住。
    const fold=mix(shirt,pants,.366),linen=mix(cream,shirt,.524);
    const rows=[[-.78,.313,-.56,.305,shirt],[-.568,.362,-.489,.442,shirt],
      [-.501,.311,-.416,.491,shirt],[-.453,.224,-.353,.424,fold],
      [-.444,.221,-.339,.442,linen],[-.418,.211,-.331,.426,linen],
      [-.409,.196,-.331,.369,fold],[-.383,.153,-.236,.291,skin],
      [-.289,.151,-.134,.327,skin],[-.221,.147,-.098,.369,skin]];
    const N=12;
    let before;
    for(const [x,r,h,H,tint]of rows){
      const loop=Array.from({length:N},(_,i)=>{
        const t=T*i/N,C=cos(t),S=sin(t),arm=x<-.5?.046*S*bend:0;
        // 枕边允许歪头，胸背却沿着床身放平。肩宽过渡到被面弧线内，呼气时也要把衣口收进被中。
        const tuck=min(1,max(0,(-x-.409)/.371)),drift=(-.12-v-x*sin(yaw))/cos(yaw);
        const p=q(x+.021*S*bend,r*S+tuck*drift,h+H*C+arm),n=q(0,S,C);
        return {p,n:n.map((d,i)=>d-center[i])};
      });
      if(before)for(let i=0;i<N;i++){
        const j=(i+1)%N,A=before[i],B=before[j],C=loop[j],D=loop[i];
        m.triN(A.p,B.p,C.p,A.n,B.n,C.n,tint,tint,tint,M.cloth);
        m.triN(A.p,C.p,D.p,A.n,C.n,D.n,tint,tint,tint,M.cloth);
      }
      before=loop;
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
      beam(m,g,[center-.951,-.129,8.024],[center+.951,-.129,8.024],.026,iron,M.metal);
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
