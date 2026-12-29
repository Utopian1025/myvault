// 星潮窟。地表的水和落叶沿暗河流下来。在避风的湿檐下看丝幕，在浅湾看盲虾。
// 所有半径用横向格，竖向标高沿用地形。静态物件只随地形种子生成一次。
(function loadDepthGrotto(){
  'use strict';
  const P=window.PP,G=P.g3,M=G.MAT;
  const {sin,cos,hypot,PI,min,max,floor,abs,atan2}=Math,K=2.83/1.155,T=2*PI;
  const frac=x=>x-floor(x),rnd=(seed,id=0)=>frac(sin(48.413*seed+137.113*id+3.17)*43973.3931);
  const cut=x=>min(1,max(0,x)),ease=(a,b,x)=>(x=cut((x-a)/(b-a)),x*x*(3-2*x));
  const blend=(a,b,t)=>a+(b-a)*t;
  const color=c=>typeof c==='string'?G.hex(c):c;
  const tint=(c,k)=>color(c).map(x=>min(1,x*k));
  const mix=(a,b,t)=>(b=color(b),color(a).map((v,i)=>blend(v,b[i],t)));
  const point=(p,x,y,z=0)=>[p[0]+x,p[1]+y,p[2]+z];
  const at=(p,a,r,z=0)=>point(p,r*cos(a),r*sin(a),z);
  const place=(p,a)=>(x,y,z)=>point(p,x*cos(a)-y*sin(a),x*sin(a)+y*cos(a),z);
  const delta=(a,b)=>[a[0]-b[0],a[1]-b[1],(a[2]-b[2])/K];
  const unit=([a,b,c])=>{const l=hypot(a,b,c)||1;return [a/l,b/l,c/l];};
  const cross=([a,b,c],[x,y,z])=>unit([b*z-c*y,c*x-a*z,a*y-b*x]);
  const near=(p,q)=>hypot(p[0]-q[0],p[1]-q[1],(p[2]-q[2])/K);
  const floorAt=(L,x,y,d=0)=>{const z=L.ground(x,y);return z==null?null:[x,y,z+d];};
  // 连续曲面。环之间共法线；顶端可缩成单个点。菌褶、螺壳、矿物和虾背不共用外轮廓。
  function rings(m,n,count,coord,shade,mat=M.flat){
    const rows=Array.from({length:count},(_,j)=>Array.from({length:n},(_,i)=>coord(T*i/n,j,i)));
    const normals=rows.map((row,j)=>row.map((p,i)=>{
      const around=(j===0?rows[1]:j===count-1?rows[j-1]:row);
      return cross(delta(around[(i+1)%n],around[(i+n-1)%n]),delta(rows[min(j+1,count-1)][i],rows[max(j-1,0)][i]));
    }));
    const cols=rows.map((row,j)=>row.map((p,i)=>color(typeof shade==='function'?shade(j,i,p):shade)));
    for(let j=1;j<count;j++)for(let i=0;i<n;i++){
      const k=(i+1)%n,A=rows[j-1][i],B=rows[j-1][k],C=rows[j][k],D=rows[j][i];
      const a=normals[j-1][i],b=normals[j-1][k],c=normals[j][k],d=normals[j][i];
      const x=cols[j-1][i],y=cols[j-1][k],u=cols[j][k],v=cols[j][i];
      const mt=typeof mat==='function'?mat(j,i):mat;
      if(A[0]!==B[0]||A[1]!==B[1]||A[2]!==B[2])m.triN(A,B,C,a,b,c,x,y,u,mt);
      if(D[0]!==C[0]||D[1]!==C[1]||D[2]!==C[2])m.triN(A,C,D,a,c,d,x,u,v,mt);
    }
  }
  function dew(m,p,w,h,col,mat=M.glow,n=5){
    rings(m,n,4,(a,j)=>at(p,a,[0,.79,1,0][j]*w,[-1,-.444,.19,1.18][j]*h),
      j=>tint(col,[.715,.933,1,1.15][j]),mat);
  }
  function glint(m,p,w,h,col,mat=M.glow){
    const a=point(p,0,0,h),b=point(p,0,0,-h);
    // 小于一指宽的远处水珠改用三棱双锥，省下的面数给低头可见的潮线和菌群。
    const n=w<.076?3:4;
    for(let i=0;i<n;i++){
      const c=at(p,i*T/n,w),d=at(p,(i+1)*T/n,w);
      m.tri(c,d,a,col,mat);m.tri(d,c,b,tint(col,.855),mat);
    }
  }
  function thread(m,a,b,r,c,mat=M.flat){
    // 两道相交的窄丝从同一锚点落下，侧看也有轮廓。
    m.quad(point(a,-r,0),point(a,r,0),point(b,r*.57,0),point(b,-r*.57,0),c,mat);
    m.quad(point(a,0,r),point(a,0,-r),point(b,0,-r*.57),point(b,0,r*.57),c,mat);
  }
  const tube=(m,path,r,s,col,mat=M.bark,n=6)=>P.CITY.rootLine(m,path,r,s,col,mat,n);
  function stoneShape(p,r,h,seed,n,aspect,land=null){
    const a=seed*.379,k=place(p,a),dx=.161*r*(rnd(seed)-.5);
    return (t,i)=>{
      if(n<=6&&i>1)i++;
      const dist=r*[0,.863,1,.697,0][i]*(1+.113*sin(t*3+seed)+.046*cos(t*5+i*.36));
      const q=k(dist*cos(t)+dx*i,aspect*dist*sin(t),h*([-.167,.018,.49,.887,1][i]+.154*dist/r*cos(t+.34)));
      // 暗槽斜坡上的小石薄平埋入，不用中心海拔把外沿留在斜坡上方。
      if(land){
        const bed=land.ground(q[0],q[1]),mid=land.ground(p[0],p[1]);
        if(bed!=null)q[2]+=bed-mid;
      }
      return q;
    };
  }
  function stone(m,p,r,h,seed,col,n=8,aspect=.717,mat=M.rock,land=null){
    rings(m,n,n<=6?4:5,stoneShape(p,r,h,seed,n,aspect,land),
      (i,j)=>tint(col,[.53,.679,.914,1.078,1.164][i]*(.942+.081*rnd(seed,j))),mat);
  }
  // 裂口卷着的落叶和背脉，老叶被磨掉的缺口不在同一侧。
  function litter(m,p,a,w,s,damp){
    const off=place(p,a),h=.245*w,mid=off(.26*w,0,h),tail=off(-.34*w,.067*w,.025*w);
    const tip=off(.68*w,.12*w,.04*w),col=mix('#a47a50','#644639',damp);
    for(const d of [-1,1]){
      const b=off(.14*w,d*.298*w,.09*w),c=off(-.162*w,d*.205*w,.213*w);
      m.tri(mid,b,tip,tint(col,d>0?1.12:.93),M.flat);
      m.tri(mid,b,c,tint(col,.87+.19*rnd(s,d)),M.flat);
      m.tri(mid,c,tail,tint(col,.713),M.flat);
    }
    m.tri(off(-.56*w,0,.056*w),mid,off(.216*w,-.017*w,h+.022*w),'#c39d60',M.flat);
  }

  // 腐殖质上的星蕈。帽缘有切口，鳃片从菌柄向偏心的帽口放射，顶缘透出湿润珠光。
  function cap(m,p,h,r,a,seed,old=false,n=10){
    const q=at(p,a,.37*r,h*.886),offset=place(q,a);
    const pole=point(q,.075*r,-.08*r,.063*h);
    tube(m,[point(p,0,0,-h*.086),at(p,a+.44,.136*r,h*.401),pole],r*.163,r*.068,'#c9b49a',M.flat,5);
    const xy=(t,j)=>{
      const b=t+seed,dist=r*[0,.047,.37,.887,1,.742,.316,0][j]*(1+.083*cos(t*3+seed)+.054*sin(t*5+seed*.61));
      const x=dist*cos(t),y=.911*dist*sin(t);
      const height=[-.183,-.218,-.187,-.272,-.234,.027,.292,.228][j]*K*r;
      const z=height+.226*x+.139*y+(j===4?.073:.026)*dist*sin(3*b);
      return offset(x,y,z);
    };
    const flesh=old?'#755543':mix('#304e59','#436565',rnd(seed,79)),ivory='#ae9f80',gill=old?'#98623e':'#477465';
    rings(m,n,8,xy,(j,i)=>j===4?ivory:j<4?tint(gill,.762+.213*(i%2)):
      tint(flesh,j===5?1.143:j===6?1.056:.79),j=>j===4&&!old?M.glow:M.flat);
    for(let i=0;i<n;i+=2){
      const angle=T*i/n+.021,e=xy(angle,3);
      m.tri(point(pole,0,0,-.24*r),xy(angle,2),e,tint(ivory,.871),M.flat);
    }
    if(n>11){
      // 老菌边沿磨损发褐，背光及近看时能辨认褶纹、鳃片和分布不均的小斑点。
      for(let j=0;j<n;j++){
        const a=T*j/n,b=T*(j+1)/n,c=tint(ivory,.461+.433*rnd(seed,j));
        const shoulder=point(xy(a,5),0,0,.014*r),mid=point(xy(a,6),0,0,.019*r);
        m.tri(mid,shoulder,point(xy(a,4),0,0,.011*r),c,M.flat);
        m.tri(mid,shoulder,point(xy(a+.039,5),0,0,.012*r),c,M.flat);
        if(j%2===0){
          const x=xy(a,5),w=xy(b,5),u=xy(a,6);
          const patch=(t,d)=>point(x,(w[0]-x[0])*t+(u[0]-x[0])*d,
            (w[1]-x[1])*t+(u[1]-x[1])*d,(w[2]-x[2])*t+(u[2]-x[2])*d+.011*r);
          m.tri(patch(.14,.36),patch(.43,.37),patch(.36,.54),old?'#ad956d':'#a7b99b',M.flat);
        }
      }
    }
    if(n>11&&!old){
      for(let i=0;i<4;i++){
        const b=T*(1+i*2)/n,v=xy(b,6),w=r*(.028+.042*rnd(seed,i+7));
        dew(m,v,w,w*1.13,i?'#bddacd':'#efdaa9',M.flat,4);
      }
    }
  }
  // 潮水退去后留下的螺壳，口沿外翻，螺塔逐圈收紧。近景空壳可以看到内侧褐色壳唇。
  function whorl(m,p,r,a,seed,fine){
    const F=place(p,a),rows=fine?19:10,n=fine?8:5;
    const C=(i,t)=>{
      const f=i/(rows-1),k=.041+.91*f*f,b=9.77*f;
      const tube=k*(.352+.169*ease(.87,1,f)),d=.663*k+tube*cos(t);
      return F(r*d*cos(b),r*d*sin(b),K*r*(.311+.523*(1-f)+.776*tube*sin(t)));
    };
    const lip='#e5d1a7',streak=mix('#cd9068','#a7b1a5',rnd(seed,32));
    rings(m,n,rows,(a,i)=>C(i,a),(i,j)=>i===rows-1?lip:tint(streak,.901+.146*cos(i*2.223+seed)+.053*j/n));
    const q=C(rows-2,1.44);
    for(let i=0;i<n;i++)m.tri(q,C(rows-1,i*T/n),C(rows-1,(i+1)*T/n),i%3?'#704f40':'#99765b',M.flat);
  }
  // 溶滴沿岩褶下行。第一圈逐点嵌进顶板、末梢近似铅垂，水滴从实际尖端落下。
  function tooth(m,L,x,y,d,r,sd,up=false,n=8){
    const sample=up?L.ground:L.roof;
    const h=sample(x,y),base=L.ground(x,y),top=L.roof(x,y);
    if(h==null||top==null||L.edge(x,y)<r*1.47||!berth(L,x,y,r*1.72))return null;
    const len=min(d,top-base-11.29),direction=up?1:-1;
    if(len<.45)return null;
    const root=[x,y,h],yaw=sd*7.517;
    // 极低处的石笋经历多次干湿交替。断面和不对称的石窝会截住水，细尖只在有滴水的地方保留。
    const chip=up?.23+.69*rnd(sd,27):0;
    const end=at(root,yaw,r*(.344+.094*chip),len*direction);
    const shape=(t,j)=>{
      const f=up&&n<=7?[0,.157,.372,.512,.861,.938,1][j]:[0,.132,.371,.594,.856,.943,1][j];
      if(j===6)return end;
      const k=(1+.092*sin(t*3+sd)+.138*cos(t*5+sd*.71)+.046*sin(t*6+sd));
      const radius=r*([1.23,.905,.596,.374,.191,.112][j]+[0,.023,.169,.277,.143,.068][j]*chip)*k;
      const c=at(root,yaw+sin(f*4)*.228,r*f*(.344+.198*chip*sin(f*4.39*PI)-.146*chip*f));
      // 溪岸旧石笋顶端被侧流切去。顺潮一侧光滑，背潮面的矿垢沿外侧留一截厚肩。
      const fall=up&&n<=7?(.681*cos(t+yaw*.26)+.278*cos(2*t+sd)+.338*sin(3*t-sd)):0;
      const shelf=j===3?.379:0;
      const rr=radius*(1.+fall*shelf)+r*(up&&n<=7&&j===4?.141+.083*fall:0);
      let x=rr,u,v,rim;
      // 贴在支洞边缘时按实际洞壁缩短外圈。不能让一枚岩尖越过地形可取样范围。
      for(let k=0;k<10;k++){
        [u,v]=at(c,t,x);rim=sample(u,v);
        if(rim!=null)break;
        x*=.75;
      }
      if(rim==null){u=root[0];v=root[1];rim=h;}
      let z=h+direction*len*f+.077*r*sin(t*3+sd);
      if(chip)z+=len*chip*(.073*sin(t+sd*.177)+.046*cos(3*t-.317*sd))*sin(PI*f);
      if(up&&n<=7&&j)z+=len*(j===3?.091:.056)*fall;
      if(!j)z=(rim??h)-direction*.265;
      else if(rim!=null)z=up?max(z,rim+.07):min(z,rim-.07);
      return [u,v,z];
    };
    const chalk=mix('#a99479','#879fa3',rnd(sd,42)),first=m.m.length;
    rings(m,n,n<=7?5:7,(t,j)=>shape(t,n<=7?[0,1,3,4,6][j]:j),(j,i)=>{
      const c=tint(chalk,[.51,.627,.831,.876,.948,1.15,1.208][j]*(.907+.137*rnd(sd,i)));
      if(!up||n>7)return c;
      const moss=.073+.731*ease(-.642,.943,cos(T*i/n+sd*.728)+.226*sin(sd));
      const pale=mix('#688188','#baaa8d',moss);
      return mix(c,j>2?pale:'#39515c',j>2?.336+.281*moss:j===2?.268*moss:.549);
    },M.rock);
    if(n>=8)for(let i=0;i<n;i+=3){
      const t=T*i/n;
      // 老的亮线是独立针片，倾斜看能看到它离开岩壁。脉纹两头现在共用石笋顶点。
      const W=shape(t,2),B=shape(t,3),D=shape(t,4),span=shape(t+T/n,3);
      const lift=at(mix(B,span,.123+.171*rnd(sd,i)),t,.021*r);
      m.tri(W,lift,B,mix(chalk,'#b5c7ad',.44),M.flat);
      m.tri(B,lift,D,mix(chalk,'#749893',.48),M.flat);
    }
    // 只登记倒挂石牙。每根单独按真实横截面分层，避免把两根石牙之间的净空合并成实心墙。
    if(!up)P.DEPTH_WIND?.hardLimit?.(m,L,first,2.391);
    return end;
  }
  function silk(m,L,plan,x,y,size,seed,n){
    const z=L.roof(x,y),floor=L.ground(x,y);
    if(z==null||z-floor<13||!berth(L,x,y,.56*size+.12))return;
    const base=[x,y,z],col='#506871',a=rnd(seed,20)*T;
    const span=place(base,a),top=(f)=>{
      const p=span((f-.5)*size,.207*size*sin(f*4.33),0),u=L.roof(p[0],p[1]);
      return [p[0],p[1],u??z];
    };
    for(let i=0;i<n;i++){
      const f=(i+.42)/n,start=top(f),h=.821+2.91*rnd(seed,i);
      const end=point(start,0,0,-h),tip=point(start,0,0,-.115);
      if(L.roof(start[0],start[1])==null||end[2]-(L.ground(end[0],end[1])||0)<10.44)continue;
      thread(m,point(start,0,0,.144),end,.011,i%3?col:'#718e91');
      if(i%3!==1){
        const q=point(tip,.039,-.016,-.019);
        glint(m,q,.053,.132,i%4?'#77d0cf':'#b7e9c9',M.glow,4);
        thread(m,tip,q,.024,'#92b491');
        if(i%2===0)plan.lights.push({p:q,s:seed+i*.386});
      }
      glint(m,end,.022+.021*rnd(seed+77,i),.087,'#83b4bb',i%3?M.flat:M.glow,4);
      if(i%4===0)glint(m,point(start,0,0,-.611*h),.026,.056,'#9dc4c6',M.flat,4);
    }
  }

  function prepare(L){
    const plan={lights:[],drips:[],beds:[],stone:[],work:[],lairs:[],threads:[]};
    for(const row of L.pins)if(row.kind==='work'){
      const {u,v,z,at:id}=row,wl=L.water(u,v);
      const p=[u,v,z],aim=[u,v,z+[1.32,1.01,1.33][id]];
      plan.work[id]={...row,wl,p,aim};
    }
    return plan;
  }
  // 一面带青苔的背水面围起缓流，空隙的朝向与流向错开。工作点的中心只用低物。
  function bank(m,L,w){
    const {u,v,z,p}=w;
    for(let j=0;j<8;j++){
      const a=.449+j*2.4,b=at(p,a,.639+.177*rnd(j,5));
      const f=floorAt(L,b[0],b[1],-.051);
      if(f)stone(m,f,.144+.151*rnd(j+76,w.at),.37+.274*rnd(j+55,23),j+117,
        ['#897b6c','#807964','#687073','#a3957d'][j%4],7);
    }
    stone(m,point(p,0,0,-.06),.672,.877,24.91,'#726755',10,.823);
    if(w.at===0){
      const base=[u,v,w.wl],F=place(base,.17);
      // 受水冲磨的漂木，横断口的心材和裂痕连到质地较深的树皮上。
      const A=F(-.228,-.761,.012),B=F(.082,.096,.113),C=F(-.16,.773,.614);
      tube(m,[A,F(-.135,-.42,.061),B,F(-.044,.531,.273),C],.194,.137,'#855940',M.bark,13);
      const old=G.hex('#4e4036');
      for(let i=0;i<7;i++){
        const r=.084+.067*sin(i*3.56);
        tube(m,[F(-.19+r,-.61,.154+i*.033),F(.13+r*.52,.023,.256+i*.033),
          F(-.08+r,.577,.527+i*.019)],.015,.009,i%3?old:'#b18759',M.flat,4);
      }
      for(const e of [A,C]){
        const k=e===A?-1:1;
        const axis=[e,point(e,-.031*k,.093*k,.058*k)];
        tube(m,axis,.146,.144,'#c79f69',M.flat,12);
        for(let i=0;i<3;i++){
          const r=.123-i*.038;
          const end=axis[1],ring=Array.from({length:13},(_,j)=>point(end,r*cos(j*T/12),.011*k,-.062*sin(j*T/12)+K*r*sin(j*T/12)));
          for(let j=1;j<ring.length;j++)thread(m,ring[j-1],ring[j],.004,'#845637');
        }
      }
      for(const [i,[x,y,h]] of [[.43,-.441,.4],[-.486,.286,.354],[.428,.379,.729]].entries()){
        const mid=F(.46*x,.638*y,.316+.41*h),end=F(x,y,h);
        tube(m,[B,mid,end],.117,.041,'#75513c',M.bark,8);
        tube(m,[mid,F(.628*x,y-.087,.19+h),F(.64*x,y-.065,.34+h)],.034,.019,old,M.bark,5);
      }
      for(let i=0;i<8;i++)litter(m,F(.17+.172*rnd(i,9),.16*i-.573,.048),i*.949,.211,i,.96);
    }else if(w.at===1){
      // 小型菌簇沿朽木纤维分叉，空间留给翻动的腐叶。
      const F=place(p,.283);
      tube(m,[F(.142,-.678,.232),F(.253,-.167,.627),F(.202,.258,.685),F(.31,.653,.29)],.319,.283,'#76543d',M.bark,11);
      for(let i=0;i<23;i++){
        const a=i*2.399,s=.2+.694*rnd(i,34),base=at(p,a,s);
        const floor=L.ground(base[0],base[1])??z;
        const h=1.061*max(0,.767-s)+.081;
        const root=[base[0],base[1],floor-.073];
        // 腐叶压在腐殖质上；靠外侧没有木芯的地方补一块泥壳，免得叶尾悬空。
        stone(m,root,.167+.097*rnd(i,9),h+.127,i+71,'#4f4238',6,.778,M.moss,L);
        litter(m,point(root,0,0,h+.071),a,.317+.116*rnd(i),i,.524);
      }
      for(let i=0;i<8;i++){
        const a=i*2.396,pad=at(p,a,.617);
        frost(m,[pad[0],pad[1],L.ground(pad[0],pad[1])+.163],a+.613,.389,.339,i+154,4);
      }
      for(const [i,[x,y,h,r]] of [[.198,.111,1.258,.366],[.275,-.386,.734,.206],
        [.38,.402,.683,.198],[-.153,.299,.846,.272],[-.138,-.191,.448,.149],
        [-.511,-.329,.488,.154],[-.482,.55,.33,.133],[.406,-.571,.581,.117]].entries()){
        const q=F(x,y,.16+.743*cut(1.46-hypot(x,y)*1.83));
        cap(m,q,h,r,i*3.057,i+19,i===3||i===5,i<4?14:9);
      }
      for(let i=0;i<11;i++){
        const a=i*1.836,mid=at(p,a,.326,.732),end=at(p,a+.147,.612,.32);
        tube(m,[point(p,0,0,.817),mid,end,at(p,a+.421,.821,.03)],.012,.005,'#c5b39e',M.flat,3);
        tube(m,[end,at(p,a+.063,.71,.174),at(p,a-.142,.745,.07)],.007,.002,'#bfa888',M.flat,3);
      }
    }else{
      // 浅湾只用有棱的薄石。上下石压住各自的接缝，在水下留低矮的虾洞。
      for(let i=0;i<7;i++){
        const a=.28+(i-3)*.507+.042*sin(i*47),s=at(p,a,.652+.063*sin(5*i));
        const h=L.ground(s[0],s[1]);
        if(h==null)continue;
        stone(m,[s[0],s[1],h-.057],.278,.925+.19*rnd(i,2),i,'#515e63',9,.811);
        const capstone=at(p,a+.119,.67,h+.746-z);
        stone(m,capstone,.191+.052*rnd(i,8),.31+.346*rnd(i,5),18.6+i,i%3?'#847d6a':'#738581',8,.793);
      }
      stone(m,point(p,.032,.036,.681),.434,.782,11,'#90866c',10);
      whorl(m,point(p,.192,.351,1.15),.119,1.62,3,true);
      for(let i=0;i<6;i++){
        const q=at(p,3.462+.288*i,.848,.086+.091*rnd(i));
        stone(m,q,.135,.187,4.12+i,'#b6a384',7);
      }
    }
  }
  // 用同一根枝的节、同一枚枯叶的背脉与同一颗卵石的下沿作为工具支点。
  // 工作中段位置仅由动作时间决定，避免环境数值更新时工具和接触面各自偏移。
  function workPoint(w,t){
    const f=ease(.27,.76,t),h=sin(t*PI),F=place(w.p,.022);
    if(w.at===0){
      const twig=F(-.423-.171*f,-.196+.323*f,w.wl-w.z+.347+.513*h);
      return {twig,aim:point(twig,-.043,0,.003)};
    }
    if(w.at===1){
      const leaf=F(-.661+.344*f,-.152+.143*f,.638+.443*h);
      const dir=-.458+f*.723,angle=place(leaf,dir);
      return {leaf,dir,aim:angle(.26*.384,0,.245*.384)};
    }
    const rock=F(-.409+.346*f,-.177+.189*f,1.084+.569*h+.198*f);
    // 挪动的是同一颗石头，不能把动作进度带进决定切面和重心的随机种子。
    const seed=1.526;
    return {rock,seed,aim:stoneShape(rock,.293,.437,seed,9,.852)(4*T/9,1)};
  }
  function aim(L,pin,t){
    const {u,v,z,at}=pin;
    return workPoint({p:[u,v,z],at,z,wl:pin.wl??L.water(u,v)},cut(t??0)).aim;
  }
  // 每个工位一套小动作。翻起的落叶会露出湿色的菌丝，落石落到本来就有的承托石上。
  function movingWork(m,L,w,eco,work,t){
    const now=work&&work.at===w.at?cut(work.t):0;
    const phase=sin(now*PI),F=place(w.p,.022);
    const hold=ease(.04,.247,now)*(1-ease(.793,.989,now));
    const pause=(a,b)=>a.map((v,i)=>blend(v,b[i],hold)),touch=workPoint(w,now);
    const J=7800+w.at;
    m.pk(J);
    if(w.at===0){
      const z=w.wl-w.z,stream=cut(eco.channel??eco.flow),dy=.279*stream+.365*phase;
      const q=pause(F(-.207,.063+dy,z+.368+.61*phase),touch.twig);
      tube(m,[F(-.214,-.675+dy,z+.123),q,F(-.244,.381+dy*.59,z+.431+.771*phase)],
        .068,.023,'#9a7352',M.bark,7);
      for(let i=0;i<5;i++)litter(m,point(q,-.087,.047*i-.116,.031*i),-1.14+i*.81,.251,i,.815);
      if(phase>.002){
        const [x,y]=q;
        for(let i=0;i<4;i++)dew(m,[x-.049*i,y+.114*(i-2),w.wl+(.21+.187*i)*phase],.024,.086,'#abd1c6',M.flat,4);
      }
    }else if(w.at===1){
      const excess=.126*(1-cut(eco.humus??eco.cover));
      for(let i=0;i<6;i++){
        const u=-.34+.105*sin(i*1.528)+.112*phase,v=(i-2)*.122;
        const idle=F(u,v,.739+excess-.33*abs(v)+.446*phase),b=i*1.621+phase;
        litter(m,i?idle:pause(idle,touch.leaf),i?b:blend(b,touch.dir,hold),.384,i,.45+.45*eco.wet);
      }
      for(let i=0;i<4;i++)dew(m,F(-.21,.407-.197*i,.938+.053*sin(t*1.9+i)),
        .024+.015*eco.bloom,.066,'#87d6c8',M.glow,4);
    }else{
      const x=-.214+.187*phase,v=.114*(1-cut(eco.shelter));
      stone(m,pause(F(x,v,1.236+.431*phase),touch.rock),.293,.437,touch.seed,'#b2a084',9,.852);
      for(let i=0;i<4&&phase>0;i++){
        const r=.134+.402*phase;
        const p=at(w.p,2.61+i*.523,r,w.wl-w.z+phase*.345);
        dew(m,p,.017,.059,'#b9d2c9',M.flat,4);
      }
    }
    m.pk(0);
  }

  // 自然碰撞和寻路使用同一套地标。重复重建、换季或复位不能把障碍叠加到下一轮。
  function obstacle(plan,L,p,r,h){
    const s={u:p[0],v:p[1],r,z:p[2],h};
    plan.stone.push(s);L.solids.push(s);
  }
  // 栈舟滩的斜向水槽和潜钟井各留八格完整净空，按几何外径预留。
  const berth=(L,x,y,r=0)=>min(hypot(x-L.start.u,y-L.start.v),hypot(x-L.end.u,y-L.end.v))>8.01+r&&
    !(L.doors||[]).some(q=>abs(q.z-(L.ground(x,y)??1e4))<23&&
      q.side*((x-q.x)*q.X+(y-q.y)*q.Y)<2.387+r);
  const open=(L,x,y,r)=>berth(L,x,y,2*r)&&L.clear(x,y)>2.11+r&&L.edge(x,y)>r+.167&&
    L.pins.every(q=>hypot(q.u-x,q.v-y)>r+(q.kind==='work'?3.31:2.09))&&
    L.solids.every(s=>hypot(s.u-x,s.v-y)>r+s.r+.34);
  function perch(L,p,a,d,r){
    for(let j=0;j<10;j++){
      const u=p.u+cos(a+.591*j)*(d+.287*j),v=p.v+sin(a+.591*j)*(d+.287*j);
      if(open(L,u,v,r))return floorAt(L,u,v);
    }
  }
  // 一个生境在走近之前先有独特轮廓。支路不用主线反复出现的提示文字。
  function alcoves(m,L,plan){
    for(const p of L.pins){
      if(p.kind==='work')continue;
      const a=1.72+p.i*4.01,seed=37.156*p.i;
      const stoneFan=p.name==='潮汐指骨',flute=p.name==='潮音石室',bell=p.name==='钟乳小径';
      const shell=p.name==='空壳坡',light=p.name==='滴萤顶',end=p.kind==='end',water=p.name==='水镜廊';
      const shrimp=p.name==='盲虾汀';
      const pointCount=stoneFan?7:flute?5:bell?6:water?4:end?6:shell?3:2;
      for(let i=0;i<pointCount;i++){
        const h=rnd(seed+91,i),angle=a+(stoneFan?.267*i:i*2.393);
        const w=.31+.51*h;
        const q=perch(L,p,angle,stoneFan?6.77:4.2+.811*i,w*1.64);
        if(!q)continue;
        const [x,y,z]=q;
        if(stoneFan||flute||bell||end){
          const tall=(end?9.43:stoneFan?14.63:bell?6.717:4.24)*(.547+.483*h)*(bell?.647+.469*rnd(seed,i+7):1);
          const peak=tooth(m,L,x,y,tall,w,seed+i,true,10);
          if(peak){
            obstacle(plan,L,q,w*1.47,tall);
            // 同一滴水线打偏后会在旁边留下细笋，根脚与主笋交叠，全部留在同一个碰撞圆内。
            if(bell||flute)for(let j=0;j<(i%3===2?3:2);j++){
              const a=angle+1.917*j+.269*rnd(seed+i,j),v=at(q,a,w*(.717+.146*j));
              const r=w*(.341-.061*j),depth=L.ground(v[0],v[1]);
              if(depth==null)continue;
              const height=min(tall*(.296+.469*rnd(seed+i+12,j)),q[2]+tall-depth-.117);
              if(height>.49)tooth(m,L,v[0],v[1],height,r,212.171*seed+j*41+i,true,7);
            }
            if(flute||end)dew(m,point(peak,0,0,-.075),.072,.127,'#95dac4',M.glow,5);
          }
        }
        const drape=tooth(m,L,x,y,(L.roof(x,y)-z)*(bell?.561:end?.37+.176*h:.265+.218*h),w*(bell?1.334:1.019),seed+i+44,false,9);
        if(drape){
          const wl=L.water(drape[0],drape[1]);
          if(wl!=null)plan.drips.push({p:drape,z:wl,s:i+seed});
          if(light||end||water||shrimp||i===1)silk(m,L,plan,x+.644,y+.181,2.976+2.32*h,seed+i,light?12:7);
        }
        if(shell){
          for(let j=0;j<6;j++){
            const s=at(q,j*2.4,.34+.21*j);
            const f=floorAt(L,s[0],s[1]);
            if(!f||L.clear(f[0],f[1])<2.09)continue;
            whorl(m,f,j===1?.32:.094+.117*rnd(seed+i,j),.621*j+seed,i*71+j,j===1);
          }
        }
      }
      if(light||bell||water||end){
        for(let i=0;i<6;i++){
          const b=a+i*2.144,R=2.79+i*.691,u=p.u+cos(b)*R,v=p.v+sin(b)*R;
          if(L.edge(u,v)>2.1)silk(m,L,plan,u,v,2.92+.415*i,p.i+73*i,light?13:6);
        }
      }
    }
  }
  function quietBank(m,L,plan){
    // 沿洞道侧身可见的钟乳、风化落石和卷边菌架。连续的石牙绕过实际工作位和所有交叉口。
    let n=0;
    for(const s of L.seg){
      const t=atan2(s.dy,s.dx),count=max(1,Math.round(s.d/12.78));
      for(let i=0;i<count;i++){
        const k=++n,h=rnd(13,k),r=rnd(47,k);
        const f=(i+.251+.479*r)/count,width=blend(s.a[3],s.b[3],f);
        const P0={u:s.a[0]+s.dx*f,v:s.a[1]+s.dy*f};
        const a=t+(k%2?1:-1)*(1.37+.341*h),W=.467+1.021*r;
        const base=perch(L,P0,a,max(4.285,width*(.43+.312*h)),1.385*W);
        if(!base)continue;
        const [x,y,z]=base;
        const stoneColor=mix('#897d71','#536a6f',h);
        const roof=L.roof(x,y),ceil=(roof-z)*(.116+.467*r);
        const tip=tooth(m,L,x,y,ceil,1.109*W,k+112,false,7);
        if(k%5===1&&tip)silk(m,L,plan,x+.657*W,y-.232*W,3.317*W,k+117,5);
        if(k%4===0){
          const height=2.44+W*3.217;
          if(tooth(m,L,x,y,height,.779*W,k+532,true,7))obstacle(plan,L,base,W*1.23,height);
        }else{
          const height=.578+1.79*h;
          stone(m,point(base,0,0,-.261),W,height+.28,k,stoneColor,8);
          obstacle(plan,L,base,W*1.17,height);
          for(let j=0;j<2;j++){
            const b=a+.773*j-.422,side=at(base,b,W*(.65+j*.177)),q=floorAt(L,side[0],side[1],-.12);
            if(!q||L.clear(q[0],q[1])<2.33)continue;
            stone(m,q,W*(.242+.267*rnd(k,j)),.22+.329*rnd(2*k+1,j),k*2+j,tint(stoneColor,.943+.193*j),6,.717,M.flat,L);
          }
          if(k%4===1){
            const origin=at(base,a+PI,.638*W);
            plan.beds.push({p:base,s:k});
            for(let j=0;j<2;j++){
              const v=at(origin,k*.372+j*2.396,W*.334);
              const q=floorAt(L,v[0],v[1],-.041);
              const h=.781+.754*rnd(k,j),r=.176+.218*rnd(7*k,j);
              if(q&&L.clear(q[0],q[1])>2.13+1.47*r&&L.edge(q[0],q[1])>1.669*r){
                cap(m,q,h,r,t,k+j,(k+j)%3===1,7);
                if(h+.47*r>.882)
                  obstacle(plan,L,q,1.47*r,h+.45*r);
              }
            }
          }
        }
      }
    }
  }
  function springs(m,L,plan){
    for(const [i,w] of L.sheets.entries()){
      for(let j=0;j<9;j++){
        const a=T*(j+.66*rnd(i+7,j))/9,f=.662+.132*rnd(i,31+j);
        const x=w.x+f*w.rx*cos(a),y=w.y+f*w.ry*sin(a);
        const p=floorAt(L,x,y,-.044);
        if(!p||!berth(L,x,y,1.2)||L.clear(x,y)<2.1||L.pins.some(q=>q.kind==='work'&&hypot(q.u-x,q.v-y)<3.7))continue;
        const r=.121+.28*rnd(i+12,j);
        stone(m,p,r,.314+.53*r,19*i+j,'#877f70',6,.717,M.flat,L);
        if(j%2===0){
          // 深槽的坡脚不能按石心抬高枯叶，叶尖和叶柄分别落回同一床面的起伏上。
          const from=m.p.length;
          litter(m,point(p,.221,-.144,.096),a,.267,i+j,.87);
          for(let v=from;v<m.p.length;v+=3){
            const bed=L.ground(m.p[v],m.p[v+1]);
            if(bed!=null)m.p[v+2]+=bed-p[2]-.036;
          }
        }
        if(j===1||j===5){
          const v=at(p,a,.794);
          const h=floorAt(L,v[0],v[1]);
          if(h)whorl(m,h,.173,a,i*13+j,false);
        }
      }
      // 一条真落水线必须起于岩尖、终止于这片水面。取最近的水滴时仍共用这批端点。
      for(let j=0;j<2;j++){
        const x=w.x+.316*w.rx*cos(i+PI*j),y=w.y+.377*w.ry*sin(i+2.916*j);
        const z=L.ground(x,y),roof=L.roof(x,y);
        if(z==null||roof==null)continue;
        const tip=tooth(m,L,x,y,(roof-z)*(.246+.109*j),.272+.345*rnd(i,j),31*i+j,false,7);
        if(tip&&L.water(tip[0],tip[1])===w.z)plan.drips.push({p:tip,s:31*i+j,z:w.z});
      }
      // 小虾沿着石堆游走，整段小半径游线均需留在覆盖水的三角网中。
      const count=i===5?6:i===6||i===7?4:3;
      for(let j=0;j<count;j++){
        const a=T*(j+.22*rnd(i+447,j))/count;
        for(let k=0;k<7;k++){
          const f=.214+.049*k,x=w.x+f*w.rx*cos(a),y=w.y+f*w.ry*sin(a);
          if(!berth(L,x,y,1.06)||L.pins.some(p=>p.kind==='work'&&hypot(x-p.u,y-p.v)<2.43))continue;
          if(plan.lairs.some(v=>hypot(v.p[0]-x,v.p[1]-y)<1.69))continue;
          let h=-Infinity,good=true;
          for(let l=0;l<16;l++){
            const u=x+.987*cos(T*l/16),v=y+.987*sin(T*l/16);
            if(L.water(u,v)!==w.z){good=false;break;}
            h=max(h,L.ground(u,v));
          }
          if(!good||h>w.z-.48)continue;
          plan.lairs.push({p:[x,y,w.z-.284],s:i*59+j,r:.36+.126*rnd(72+i,j),phase:a,i,j});
          break;
        }
      }
    }
  }

  function wake(m,p,r,fade,t){
    const col=mix('#547876','#b8ddcb',cut(fade)),F=place(p,t*.41),n=22;
    const v=(i,d)=>F((r+d)*cos(T*i/n),.973*(r+d)*sin(T*i/n),0);
    for(let i=0;i<n;i++)if(i%7!==0&&sin(1.27*i+t*1.67)>-.737)
      m.quad(v(i,0),v(i+1,0),v(i+1,.019*fade),v(i,.017*fade),col,M.flat);
  }
  // 光线微弱的浅汊中用短小无色的虾。触须先探路，虾尾跟随腹节弯转，蹼足分相后划。
  // 防止进入玩家脚部时依赖关闭模型来遮挡，受扰的一侧沿自己的小水域向背面偏航。
  const swimming=new WeakMap();
  function shrimp(m,q,t,player,eco,lod){
    const s=q.s,a=q.phase+t*(.529+.283*rnd(s));
    const previous=swimming.get(q);
    let angle=a+.19*sin(1.87*a+s),r=q.r;
    if(player){
      const dx=player.u-q.p[0],dy=player.v-q.p[1],d=hypot(dx,dy);
      const push=1-ease(.793,1.964,d),side=atan2(-dy,-dx);
      angle+=push*atan2(sin(side-angle),cos(side-angle));
      r=blend(r,.537,push);
    }
    // 玩家恰好经过小湾中心时，朝向不能跟着脚下的向量翻转半圈。
    // 同一显示时刻切镜不推进游动，重进和首次可见时才允许按当前水况初始化。
    if(previous&&t>=previous.t&&t-previous.t<.591){
      const dt=t-previous.t,diff=atan2(sin(angle-previous.angle),cos(angle-previous.angle));
      angle=previous.angle+min(4.1*dt,max(-4.1*dt,diff));
      r=previous.r+min(.427*dt,max(-.427*dt,r-previous.r));
    }
    swimming.set(q,{angle,r,t});
    const origin=at(q.p,angle,r,.046*sin(2*t+s));
    const size=.849+.227*rnd(s,4),tail=sin(t*4.1+q.s)*.017,body=place(origin,angle+1.571+.127*sin(2*t+s));
    const F=(x,y,z)=>body(size*x,size*(y+tail*cut(-x*6)),size*z);
    const x=[-.151,-.11,-.073,-.022,.011,.069,.114,.154,.202];
    const z=[-.058,-.028,.011,.046,.047,.043,.054,.043,.049];
    const w=[.007,.017,.028,.039,.046,.05,.038,.024,0];
    const raw=mix('#b9b1a0','#e8cea5',.257+.527*eco.food);
    rings(m,lod?7:5,9,(a,j)=>F(x[j],cos(a)*w[j],z[j]+sin(a)*w[j]*1.76),
      (j,i)=>j===3||j===1?tint(raw,.844):i===1?'#eddec0':j===6?'#d69464':raw,M.flat);
    for(const d of [-1,1]){
      m.tri(F(-.124,0,-.039),F(-.187,.059*d,-.061),F(-.203,d*.008,-.078),d>0?'#dfc3a0':'#baa584');
      const nose=F(.129,d*.011,.083),knuckle=F(.211,d*.044,.111),end=F(.346,d*(.106+.011*sin(3*t+d)),.027);
      thread(m,nose,knuckle,.0042,'#c69675');
      thread(m,knuckle,end,.0028,'#d2c6af');
      if(!lod)continue;
      for(let i=0;i<5;i++){
        const b=t*9-i*1.869+s,bx=.122-.039*i;
        const knee=F(bx+.026*sin(b),.057*d,-.034),tip=F(bx-.029+.047*sin(b+.5),.071*d,-.113+.031*cos(b));
        m.tri(F(bx,.017*d,.012),F(bx+.008,.016*d,.014),knee,'#cbaf8e');
        m.tri(knee,point(knee,.005,.001),tip,'#d9bda3');
      }
      tube(m,[F(.087,.027*d,.066),F(.152,.087*d,.083),F(.208,.084*d,.012)],.0079,.0032,'#c89d83',M.flat,4);
    }
    if(lod)for(let i=1;i<=4;i++){
      const X=x[i],Y=w[i],Z=z[i];
      m.tri(F(X,Y*.746,Z+1.271*Y),F(X+.009,0,Z+1.83*Y),F(X,-Y*.746,Z+1.271*Y),'#eee4c2');
    }
  }

  // 浅钙华长在沿岸节理上。中心深、边缘浅，两层积水痕随岩面走，避免把白色直接铺在水面。
  function cast(m,L,plan,p,a,r,h,s,through){
    const [x,y,z]=p,A=place(p,a),n=through?12:8;
    // 岩根跨过暗河的陡坡时，沿柱脚周围逐点找最低地表。底环压到坡下，避免水面下露空。
    let toe=z;
    for(let i=0;i<18;i++){
      const v=A(1.42*r*cos(i*T/18),1.21*r*sin(i*T/18),0);
      toe=min(toe,L.ground(v[0],v[1])??z);
    }
    const rows=through?[0,.027,.113,.192,.227,.38,.561,.84,.953,1]:[0,.339,.556,.741,1];
    const age=rnd(s,791),seep=rnd(s,416),crack=s*3.423;
    // 旧柱保留厚重的基座，中段由地下水掏成偏心的凹壁。分层乳白水垢随岩缝转向。
    const waist=through?(age<.37?[1,.793,.471,.583,.394,.304,.413,.611,.631,.921]:
      age>.73?[1,.946,.881,.734,.673,.646,.517,.355,.748,.921]:[1,.862,.691,.55,.479,.361,.333,.511,.726,.921]):[.942,.972-.136*age,.833+.134*seep,.557+.149*age,0];
    const local=(t,k)=>{
      const f=rows[k],bend=f*f*1.273-.894*f+.29*sin(s+3*f)*f;
      const fold=.183*sin(3*t+s+.741*f)+.118*cos(5*t+s*.061+.088*f);
      const scale=(1+fold)*waist[k]*(through?1+.114*sin(4*f+s):.908+.108*cos(t*2.036+crack)-.117*max(0,fold))*r;
      const erosion=through?sin(f*PI)*(.337*cos(t*2+crack)+.142*sin(4*t+.91*s)):0;
      const reach=scale*(1+erosion),angle=t+(through?.557*sin(4*f+s)*sin(f*PI):0);
      const lean=through?sin(f*PI)*(.813*age-.451):0;
      const u=reach*cos(angle)+r*(.427*bend+.096*sin(f*4)+lean);
      const v1=reach*sin(angle)*(.691+.054*cos(s))+r*(.091*f+.324*lean);
      const fit=through?min(1,1.414*r/(hypot(u,v1)||1)):1;
      const v=A(u*fit,v1*fit,h*f);
      const bed=L.ground(v[0],v[1])??z,ceil=L.roof(v[0],v[1])??z+h;
      const accent=r*(.214*sin(3*t+s)+.129*cos(t*2-s));
      if(k===0)v[2]=min(bed-.329,toe-.543);
      else if(through){
        const top=k===rows.length-1;
        v[2]=top?ceil+.35:blend(bed,ceil,f)+accent+
          sin(f*PI)*(.96*cos(t+.62*s)+.84*sin(2*t+crack));
        v[2]=min(ceil-.073+(top?.437:0),max(bed+.13,v[2]));
      }else{
        // 退潮留下的缓斜岩肩只在一侧露出硬壳。中央圆顶仍有落点，四周沟纹向低处汇。
        const worn=cos(t+crack)*(.071+.079*age)+.053*sin(3*t+.927*s);
        const lip=blend(z,bed,.426)+h*(f+.24*fold*f+worn*(k===3?.89:.56));
        v[2]=k===4?z+h*(.837+.116*seep):min(z+.924*h,max(bed+.015,lip));
      }
      return v;
    };
    const core=mix('#304551','#414752',rnd(s,4));
    const old=mix('#6b6661','#617579',rnd(s,7)),silt=mix('#919483','#b0ac94',rnd(s));
    const skin=[m.p.length];
    rings(m,n,rows.length,local,(k,j)=>{
      if(!through){
        const shade=.784+.197*rnd(s,j)+.092*cos(k*3.617);
        const stream=ease(-.18,.86,sin(T*j/n*2+crack+.297*k));
        const iron=mix(old,silt,.383*stream);
        return tint([core,tint(core,.86),mix(core,iron,.481),mix(iron,core,.326),old][k],shade);
      }
      const wet=mix('#425554','#41757a',seep),flint=mix('#6e6052','#719293',age);
      const ledge=[core,wet,flint,core,old,core,core,old,core,core][k];
      const seam=ease(.29,1,cos(T*j/n*3+crack+.328*k))*ease(0,.26,rows[k]);
      return tint(mix(ledge,mix(flint,silt,.63),seam*.694),
        .787+.224*rnd(s,j)+.081*cos(k*3.616));
    },k=>k===1?M.moss:M.rock);
    skin.push(m.p.length);
    const beam=(t,k)=>local(t,k);
    // 裂缝和凝结物顺天然倾角下挂。可从前后两面看到挂帘落入水汽。
    if(through){
      for(let j=0;j<n;j+=2){
        const t=T*j/n,A=beam(t,8),B=beam(t,7),C=beam(t,6),D=beam(t,5);
        const right=beam(t+T/n,8);
        const cusp=point(B,.273*r*cos(a+t),.273*r*sin(a+t),-h*(.063+.174*rnd(s,j)));
        const extra=point(C,.183*r*cos(a+t),.183*r*sin(a+t),-h*.065);
        m.tri(A,B,cusp,core,M.rock);
        m.tri(B,beam(t+T/n,7),cusp,tint(old,.831),M.rock);
        m.tri(A,cusp,right,tint(old,.581),M.rock);
        m.tri(B,extra,D,tint(old,.847),M.rock);
        m.tri(C,D,extra,core,M.rock);
        const dew=cusp;
        const tail=point(dew,.021,-.114,-min(5.87,h*.14));
        const localBed=L.ground(tail[0],tail[1]);
        if(localBed!=null&&tail[2]-localBed>9.7){
          thread(m,cusp,tail,.022,'#859788');
          glint(m,tail,.044,.113,j%3?'#83bab7':'#c7ae86',M.glow);
        }
      }
    }
    const foot=r*(through?1.563:1.353);
    if(through||h>.664)obstacle(plan,L,[x,y,toe-.561],foot,z-toe+h+.831);
    if(through)plan.vault.push({p,r,a,h,skin});
    return skin;
  }
  function talus(m,L,plan){
    plan.vault=[];plan.banks=[];
    // 每个支洞的洞柱围成有缺口的扇面。人从前庭看到一部分，下到水湾才见后面的岩壁。
    for(const pin of L.pins){
      const fluted=pin.i===3||pin.i===4||pin.i===7,spire=pin.i===10||pin.i===8;
      const limit=fluted||spire?4:pin.i===0?2:3;
      let n=0;
      for(let j=0;j<87&&n<limit;j++){
        const s=81.114*pin.i+1.317*j,dir=j*2.394+pin.i*4.091;
        const dist=(pin.i===0||pin.i===11?12.672:7.07)+3.983*rnd(s,5);
        const x=pin.u+cos(dir)*dist,y=pin.v+sin(dir)*dist;
        const r=(1.153+1.04*rnd(s,4))*(fluted?1.34:1);
        if(!open(L,x,y,r*1.733))continue;
        const p=floorAt(L,x,y);
        if(!p||L.roof(x,y)-p[2]<15.38)continue;
        if(plan.lairs.some(q=>hypot(q.p[0]-x,q.p[1]-y)<1.098+1.471*r))continue;
        cast(m,L,plan,p,dir+1.57,r,L.roof(x,y)-p[2],s,true);
        n++;
      }
    }
    const stations=[];
    for(const [i,w] of L.sheets.entries()){
      // 池外缘的高度带由真实水面决定，坡脚与暗槽的位置各异，不沿中心画一圈。
      for(let j=0;j<43;j++){
        const s=i*479+j*.942;
        const a=T*(j+.271*rnd(s,7))/43;
        const e=.984+.143*sin(6*a+i)+.196*rnd(s,33);
        const x=w.x+w.rx*e*cos(a),y=w.y+w.ry*e*sin(a);
        const r=.597+1.079*rnd(s,3);
        if(!open(L,x,y,1.418*r))continue;
        const p=floorAt(L,x,y),h=.698+1.537*rnd(s,4)+.837*r;
        if(!p||abs(p[2]-w.z)>3.664)continue;
        if(plan.lairs.some(q=>near(q.p,p)<1.307+1.214*r))continue;
        const skin=cast(m,L,plan,p,a+1.69,r,h,s,false);
        stations.push({p,a,r,h,s,skin});
        for(let k=0;k<3;k++){
          const b=a+.517*(k-1)+PI,d=r*(.694+.228*k),q=at(p,b,d);
          const base=floorAt(L,q[0],q[1],-.06),v=r*(.21+.119*rnd(s,k));
          if(!base||L.clear(q[0],q[1])<2.236+v||!berth(L,q[0],q[1],1.292*v)||L.edge(q[0],q[1])<1.334*v)continue;
          stone(m,base,v,.345+.193*rnd(s,k),s+k,'#525e5f',6,.829,M.rock,L);
        }
      }
    }
    plan.banks=stations;
  }

  // 洞柱迎潮面长出成层的矿华。琥珀色的里层在湿壁间只露一线，不必给整座洞打橙光。
  function bracket(m,L,plan,p,d,w,seed,ribbed){
    const F=place(p,d),n=ribbed?12:8;
    const cool=rnd(seed,9);
    const upper=mix('#467373','#739895',cool),dark=mix('#293c45','#434440',cool);
    const pearl=cool>.49?'#c4cfa9':'#a1d1c7';
    const form=(b,k)=>{
      const r=[0,.83,1,.947,.718,0][k];
      const lip=1+.093*sin(b*3+.681*seed)+.051*sin(b*6+seed);
      const bend=(.079*sin(3*b+seed)+.147*sin(b))*r;
      const z=[-.29,-.08,.029,.119,.16,.228][k]+bend;
      return F(w*(.241+.564*lip*cos(b)*r),w*.442*lip*sin(b)*r,w*z);
    };
    rings(m,n,6,form,(k,j)=>{
      const col=[dark,dark,upper,pearl,upper,upper][k];
      return tint(col,.763+.253*rnd(seed,j)+.248*cos(T*j/n));
    },k=>k===3&&ribbed?M.glow:k>=4?M.moss:M.flat);
    if(ribbed){
      const q=form(T/n,3);
      plan.embers.push({p:q,s:seed});
      for(let i=0;i<6;i++){
        const b=T*(i+.451)/6,u=form(b,1),v=form(b,2),t=form(b+.199,1);
        m.tri(u,v,t,tint(upper,.817),M.flat);
      }
    }
  }
  // 从洞柱真实表面反求菌托的根部半径。旧算法取固定比率，偏瘦的柱侧会露一线空气。
  function seat(m,q,a,h,w,surface=false){
    const [first,last]=q.skin,[x,y,z]=q.p,c=cos(a),s=sin(a);
    let d=0;
    const p=m.p;
    for(let i=first;i<last;i+=9){
      const A=p[i+2]-z-h,B=p[i+5]-z-h,C=p[i+8]-z-h;
      if(min(A,B,C)>0||max(A,B,C)<0)continue;
      const u=(p[i+1]-y)*c-(p[i]-x)*s,v=(p[i+4]-y)*c-(p[i+3]-x)*s,f=(p[i+7]-y)*c-(p[i+6]-x)*s;
      if(min(u,v,f)>0||max(u,v,f)<0)continue;
      const det=(v-u)*(C-A)-(f-u)*(B-A);
      if(abs(det)<1.e-9)continue;
      const l=(f*A-u*C)/det,b=(u*B-v*A)/det;
      if(l<-.000001||b<-.000001||l+b>1.000001)continue;
      const X=p[i]+l*(p[i+3]-p[i])+b*(p[i+6]-p[i])-x;
      const Y=p[i+1]+l*(p[i+4]-p[i+1])+b*(p[i+7]-p[i+1])-y;
      d=max(d,X*c+Y*s);
    }
    if(d<.017)return null;
    const r=surface?d:max(.017,min(.623*q.r,d-w*.098));
    return at(q.p,a,r,h);
  }
  function colony(m,L,plan){
    plan.embers=[];
    const tiers=[];
    for(const [i,q] of plan.vault.entries()){
      const s=92+i*3.184,root=q.p,a=q.a+1.59;
      let top=0;
      const n=i%4===0?4:i%4===1?1:2;
      for(let j=0;j<n;j++){
        const h=.932+1.15*rnd(s,j)+.684*j;
        const dir=a+.766*j+.477*cos(s+.537*j);
        const w=(.52+.373*rnd(s,24+j))*q.r,base=seat(m,q,dir,h,w);
        if(!base)continue;
        const z=L.ground(base[0],base[1]);
        if(z==null||z>base[2]-.241||h>q.h*.264)continue;
        bracket(m,L,plan,base,dir,w,s+j*2.178,j===0);
        top=max(top,h);
      }
      if(top>0)tiers.push({x:root[0],y:root[1],h:top});
    }
    for(const [i,q] of plan.banks.entries()){
      const s=q.s;
      const root=at(q.p,q.a+PI,q.r*.142,q.h*.711);
      for(let j=0;j<(i%2?1:2);j++){
        const t=q.a+PI+j*1.359+.372*rnd(s,j);
        const h=q.h*(.083+.119*j);
        const w=.488*q.r+.173*rnd(s,j),base=seat(m,q,t,q.h*.387+h,w);
        if(base)bracket(m,L,plan,base,t,w,s+.61*j,i%3===0);
      }
      if(i%3===0){
        const p=point(root,0,0,.231);
        dew(m,p,.109,.214,'#8fc0b9',M.glow,4);
        plan.beds.push({p,s:q.s});
      }
    }
    for(const q of plan.banks)delete q.skin;
    plan.tiers=tiers;
  }
  // 多层丝幕在上方的风隙渐稀，在背潮区下垂得更深。端部留高，从行人角度看轮廓能越过水线。
  function starVeil(m,L,plan){
    const curtains=[];
    for(let i=0;i<L.pins.length;i++){
      const pin=L.pins[i],span=i===1||i===3||i===4||i===7||i===8?3:1;
      for(let j=0;j<span;j++){
        const seed=i*53+j*1.112;
        const a=i*1.523+j*2.283+1.189;
        const width=6.88+7.17*rnd(seed+17);
        const length=7.111+2.163*j+(pin.i===0||pin.i===11?4.627:0);
        const root=at([pin.u,pin.v,pin.z],a,length);
        let valid=0;
        for(let k=0;k<27;k++){
          const f=(k+.77*rnd(seed,k))/27;
          const dist=(f-.5)*width,y=1.16*sin(T*f+.977*i);
          const p=place(root,a+1.571)(dist,y,0),x=p[0],v=p[1];
          const cap=L.roof(x,v),low=L.ground(x,v);
          if(cap==null||low==null||!berth(L,x,v,.561))continue;
          const h=cap-low,drop=min(h-10.596,h*(.193+.347*rnd(seed,k+21)+.203*cos(f*7.37+seed)));
          if(h<13.21||drop<2.04)continue;
          const origin=[x,v,cap+.095],end=point(origin,-.14*sin(a),.067*cos(a),-drop);
          thread(m,origin,end,.011+.011*rnd(seed,k+88),'#465c63');
          const head=point(origin,0,0,-.293);
          if(k%4===1)plan.lights.push({p:head,s:seed+f});
          if(k%2===0)glint(m,head,.071,.138,k%6?'#81b7b7':'#d2caad',M.glow);
          const size=.387+.773*rnd(seed,k+87),lamp=point(end,0,0,.087*size);
          const warm=rnd(seed+k,139),color=mix('#70a8aa',warm>.81?'#e1bd89':'#b5cabc',warm);
          if(size>.93)dew(m,lamp,.046*size,.119*size,color,M.glow,4);
          else glint(m,lamp,.041*size,.173*size,color,k%4?M.glow:M.flat);
          const texture=k%4===1?2:1;
          for(let n=0;n<texture;n++){
            const phase=.17+.481*rnd(seed+k,n+7)+.328*n;
            const q=point(origin,(end[0]-origin[0])*phase,(end[1]-origin[1])*phase,-drop*phase);
            m.tri(point(q,-.046,0,0),point(q,0,0,.133),point(q,.046,0,0),'#aeccc0',M.glow);
            m.tri(point(q,0,-.049,0),point(q,0,0,-.132),point(q,0,.049,0),'#80b3b3',M.flat);
          }
          valid++;
        }
        if(valid>0)curtains.push({p:root,valid});
      }
    }
    plan.curtains=curtains;
  }

  // 背光侧的月霜菌只依附潮线湿缝。边缘悬着几簇短褶和细小的退色菌芽，低处被潮水磨平。
  function frost(m,p,a,r,h,s,n){
    const frame=place(p,a),dark=mix('#27363a','#332f39',rnd(s,73));
    const neutral=mix('#506862','#69605a',rnd(s,3));
    const top=mix('#76a596','#bab186',rnd(s,19));
    // 叶状菌体从一条受潮的深色母脊分叉。每片外翻方向不同，放射脉只在矿物粉附近露白。
    for(let j=0;j<n;j++){
      const b=s+T*j/n+.51*rnd(s,j),h0=h*(.343+.596*rnd(s+2,j));
      const t=(j-n*.5)/(n*.5),edge=r*(.246+.173*rnd(s+5,j));
      const root=frame(.532*t*r,.09*sin(t*3.16)*r,-.084);
      const A=place(root,b);
      const waist=A(.17*edge,0,.498*h0),cup=A(.37*edge,0,h0);
      const left=A((.421+.131*sin(s))*edge,.642*edge,h0*.789),right=A(.723*edge,-.526*edge,h0*.773);
      const lip=A(1.052*edge,.146*edge,.717*h0),back=A(-.46*edge,.074*edge,.918*h0);
      m.tri(root,left,waist,dark,M.flat);
      m.tri(root,waist,right,tint(neutral,.736),M.flat);
      m.tri(cup,left,back,neutral,M.moss);
      m.tri(cup,right,left,tint(neutral,.793),M.moss);
      m.tri(cup,right,lip,mix(top,neutral,.621),M.moss);
      m.tri(cup,lip,left,mix(top,neutral,.381),M.moss);
      m.tri(left,lip,A(1.039*edge,.246*edge,.844*h0),tint(top,.827),j===1&&rnd(s,32)>.566?M.glow:M.flat);
      m.tri(waist,lip,A(.692*edge,.08*edge,.861*h0),top,M.flat);
    }
  }

  function rimstone(m,L,plan){
    const bank=[];
    function crust(x,y,r,a,s,water){
      if(!berth(L,x,y,1.373*r)||L.edge(x,y)<r*1.491||L.clear(x,y)<1.946+r*1.331||
        plan.work.some(w=>hypot(x-w.u,y-w.v)<3.392+r)||bank.some(p=>hypot(x-p[0],y-p[1])<(p[2]+r)*.797))return;
      if(plan.lairs.some(v=>hypot(x-v.p[0],y-v.p[1])<1.214+r))return;
      const p=floorAt(L,x,y,-.027);
      if(!p)return;
      const first=m.w.length;
      const A=place(p,a),n=7;
      const slab=(b,f,h)=>{
        const k=.937+.167*cos(3*b+s)+.161*sin(4*b+s);
        const q=A(k*f*r*cos(b),f*r*(.48+.211*rnd(s,97))*sin(b),0);
        return floorAt(L,q[0],q[1],h)??point(p,0,0,-.01);
      };
      const dark=water?'#293f47':'#41414a';
      const pale=water?'#738883':'#77716a';
      const height=.181+.227*rnd(s,9),top=point(p,0,0,height);
      // 水岸苔斑与脚下石砾不再共用一圈整齐色块。泥线顺坡，少量浅色只在迎水一侧。
      const tilt=b=>.481+.162*sin(2*b+s)+.216*cos(3*b+s);
      const slope=b=>unit([.391*cos(a+b),.391*sin(a+b),.816]);
      const tip=mix(dark,pale,.366+.211*rnd(s,37));
      const edge=b=>mix(dark,pale,.226+.127*cos(2*b+.61*s));
      for(let j=0;j<n;j++){
        const b=T*j/n,d=T*(j+1)/n;
        const left=slab(b,1,-.21),right=slab(d,1,-.21);
        const l=slab(b,.743,height*tilt(b)),u=slab(d,.743,height*tilt(d));
        const aa=slope(b),bb=slope(d),ca=edge(b),cb=edge(d),low=tint(dark,.8);
        m.triN(left,right,u,aa,bb,bb,low,low,cb,M.rock);
        m.triN(left,u,l,aa,bb,aa,low,cb,ca,M.rock);
        m.triN(l,u,top,aa,bb,[0,0,1],ca,cb,tip,M.moss);
        if(j%2===0){
          const f=mix(l,top,.144+.291*rnd(s,j)),z=mix(l,u,.772);
          f[2]+=.011+.029*rnd(s,13+j);
          m.tri(l,f,z,mix(ca,pale,.251),M.rock);
        }
      }
      // 漫水线顺坡脚退向一面。新生菌褶相互遮蔽，老石面留出更深的花斑与退蓝带。
      if(water){
        litter(m,top,s*3.71,.514,s,.81);
        litter(m,slab(a,.422,height*.812),a+1.282,.371,s+.319,.86);
      }
      const shade=water?.841:1;
      const root=point(p,0,0,height*.693);
      frost(m,root,a,.611*r,.487*shade,s,water?6:4);
      // 小滩石不可变成挡腿的浮边，尤其是落叶伸到深槽的一面。
      for(let i=first*3;i<m.p.length;i+=3){
        const z=L.ground(m.p[i],m.p[i+1]);
        if(z!=null)m.p[i+2]=min(m.p[i+2],z+.601);
      }
      bank.push([x,y,r]);
    }
    for(const [i,w] of L.sheets.entries())for(let j=0;j<45;j++){
      const s=i*73+j*.692,a=j*2.393+s*.18;
      const f=.797+.573*rnd(s);
      const x=w.x+cos(a)*w.rx*f,y=w.y+sin(a)*w.ry*f;
      crust(x,y,.434+1.219*rnd(s,19),a+1.571,s,true);
    }
    for(const [i,seg] of L.seg.entries()){
      const a=atan2(seg.dy,seg.dx);
      for(let j=0;j<5;j++){
        const s=i*14+j*.286,f=(j+.331+.313*rnd(s,3))/5;
        const b=a+(j%2===0?-1:1)*1.571,d=3.313+4.946*rnd(s);
        const x=seg.a[0]+f*seg.dx+d*cos(b),y=seg.a[1]+f*seg.dy+d*sin(b);
        crust(x,y,.663+1.288*rnd(s+71),a,s,false);
      }
    }
    plan.crust=bank;
  }

  // 同一条方解石矿脉先渗下数支短小的副芽，再形成细长的月牙刃。
  // 旧的根冠留在潮线，新的白脊只出现在背水侧。所有柱脚共享原来的阻挡轮廓。
  function flutes(m,L,plan){
    const arcs=[];
    for(const [i,q] of plan.vault.entries()){
      const s=i*137.134+114.9,r=q.r;
      const wet=1+floor(3*rnd(s,391));
      for(let j=0;j<wet;j++){
        const dir=s+.693*j+.387*rnd(s,j);
        const p=at(q.p,dir,r*(.774+.106*j)),x=p[0],y=p[1],z=L.ground(x,y),ceil=L.roof(x,y);
        if(z==null||ceil==null||L.clear(x,y)<2.126+.296*r)continue;
        const base=place([x,y,z],dir),h=min((ceil-z)*.547,(1.217+6.411*rnd(s,j+31))*r);
        const radius=(.207+.155*rnd(s,j+27))*r;
        let baseZ=z;
        for(let k=0;k<8;k++){
          const q=base(1.31*radius*cos(k*T/8),1.08*radius*sin(k*T/8),0);
          baseZ=min(baseZ,L.ground(q[0],q[1])??z);
        }
        const entry=(t,k)=>{
          const height=[0,.127,.518,.836,.946,1][k];
          const crack=rnd(s,121+j);
          const size=radius*[1,.871,.573+.23*crack,.283+.217*crack,.077+.363*crack,0][k]*(1+.16*sin(3*t+s));
          const bend=(.117*height-.873*height*height-.243*sin(4.8*height))*radius;
          const v=base(size*cos(t)+bend,size*sin(t)*.773,height*h+size*.273*cos(t+.3*s));
          if(k===0)v[2]=baseZ-.431;
          return v;
        };
        const palette=['#24363c','#30434d','#415762','#5c7981','#93a6a3','#c8caad'];
        rings(m,6,6,entry,(k,t)=>tint(palette[k],.771+.188*cos(t+.3*s)),M.rock);
        if(j===0){
          const w=entry(.56,4),cap=entry(0,5);
          m.tri(w,entry(.841,4),cap,'#bfd6bb',M.glow);
          arcs.push({p:cap,s});
        }
      }
    }
    plan.flutes=arcs;
  }

  // 老潮线的上沿。几片相接的薄矿瓣从同一岩缝伸向水边，低面保持冰蓝，高处退成赭灰。
  // 最里一排顶点埋入矿柱核心，每片外沿用同一组累计角度收拢，不会出现成排悬空的圆片。
  function terraces(m,L,plan){
    for(const [i,q] of plan.vault.entries()){
      const s=179.15*i+91.7;
      let side=q.a+1.428;
      const w=L.sheets.reduce((a,b)=>!a||hypot(q.p[0]-b.x,q.p[1]-b.y)<hypot(q.p[0]-a.x,q.p[1]-a.y)?b:a,null);
      if(w&&hypot(q.p[0]-w.x,q.p[1]-w.y)<18)side=atan2(w.y-q.p[1],w.x-q.p[0]);
      const reach=q.r*1.193,base=at(q.p,side,reach),z=L.ground(base[0],base[1]);
      if(z==null)continue;
      const bank=L.water(base[0],base[1])??z;
      const layers=1+floor(3*rnd(s,43));
      for(let j=0;j<layers;j++){
        const a=side+(j-(layers-1)*.5)*.813+.583*rnd(s,j);
        const h=point(q.p,0,0,max(.423,bank-q.p[2])+.337+1.063*j+1.036*rnd(s,j+9));
        const R=q.r*(1.061+.207*rnd(s,j+14));
        const dark=j?'#424455':'#283938';
        const light=mix('#628778','#b4a783',rnd(s,j+1));
        function profile(k){
          const f=k/6,b=a+(f-.5)*(.782+.321*rnd(s,j+63));
          const r=R*(.722+.252*sin(f*PI)+.048*sin(f*8+s));
          const bend=.326*sin(f*2.36+s*.631)+.117*sin(7.11*f+s)+(.143+.142*rnd(s,j))*(f-.5);
          const z=bend*q.r;
          return [at(h,b,q.r*.126,z-.064),at(h,b,r*.924,z+.092),at(h,b,r,z-.036),
            at(h,b,r*.857,z-.319-.081*rnd(s,k+j)),at(h,b,q.r*.132,z-.506)];
        }
        // 岩片顶面沿矿脊连续受光。底缘做薄，避免等厚玻璃板一样的棱。
        const row=Array.from({length:7},(_,k)=>profile(k));
        const norm=row.map((r,k)=>r.map((p,i)=>cross(
          delta(r[min(4,i+1)],r[max(0,i-1)]),delta(row[min(6,k+1)][i],row[max(0,k-1)][i]))));
        const col=row.map((r,k)=>r.map((p,i)=>{
          const c=[dark,tint(light,.876),tint(light,1.104),mix(light,dark,.621),dark][i];
          return tint(c,.831+.114*sin(s+3.317*k/6)+.062*rnd(s+j,k));
        }));
        for(let k=1;k<=6;k++){
          const A=row[k-1],B=row[k],e=norm[k-1],d=norm[k],l=col[k-1],v=col[k];
          for(let j=0;j<4;j++){
            const mat=j===1?M.flat:M.rock;
            m.triN(A[j],A[j+1],B[j],e[j],e[j+1],d[j],l[j],l[j+1],v[j],mat);
            m.triN(B[j],A[j+1],B[j+1],d[j],e[j+1],d[j+1],v[j],l[j+1],v[j+1],mat);
          }
        }
      }
    }
  }

  // 倾斜的渗水裂隙会养出花边状薄岩帘。用不等距的波折把整座岩厅分成前、中、后景。
  // 底缘和丝线同用最下层的实际顶点，根部插进采样到的天花，走过帘下不会看到悬空的缝。
  function aprons(m,L,plan) {
    const veils=plan.veils=[],seeds=plan.seeds=[];
    function drape(x,y,a,span,s,deep){
      const make=place([x,y,0],a),turn=sin(s*31.742);
      const n=deep?30:24;
      const rows=[],colors=[],phase=3.706*rnd(s),flare=rnd(s,81),warm=rnd(s,27);
      const body=mix('#38546a','#53516a',flare),silver=mix('#a7b3b0','#b3a78a',warm);
      const rim=mix('#90b1ad','#dfa470',warm*warm);
      const wax=mix('#588383','#906454',warm);
      const offs=.11+.143*rnd(s,61);
      for(let i=0;i<=n;i++){
        const t=i/n,u=2*t-1,f=sin(PI*t),zig=phase+(.41+.33*turn)*sin(8.492*t)+t*T*(4.362+flare);
        const fold=.479*sin(zig)+.639*cos(zig*.37)+.064*sin(zig*2.63);
        const pa=span*(t-.5),pb=span*(.082*cos(6.08*t+phase)+.118*turn*u*u)+fold;
        const q=make(pa,pb,0),h=L.roof(q[0],q[1]),z=L.ground(q[0],q[1]);
        if(z==null||h<z+16.2||L.edge(q[0],q[1])<1.33||!berth(L,q[0],q[1],1.53))return;
        const lobe=.046+.78*f+.162*sin(t*6.148+phase);
        const dip=max(.061,lobe)*(.926+.109*sin(zig*.47+phase)+.065*sin(zig*1.623));
        const drape=ease(.048,.919,fold*fold)*.063;
        const bot=blend(h-1,z+9.184,min(.993,(deep?.917:.613)*dip+drape));
        const thick=(.712+.304*f)*(.796+.244*sin(zig*1.61+s)),b=offs+.251*sin(phase+3.88*t);
        const profile=(k,d)=>{
          const p=make(pa+(.21+.232*sin(phase))*u*(1-k),pb+(b+d*thick)*(1-k),0);
          const g=L.ground(p[0],p[1]),r=L.roof(p[0],p[1]);
          if(g==null||r==null||!berth(L,p[0],p[1],.172))return null;
          p[2]=blend(r+.316,max(g+9.171,bot),k);
          return p;
        };
        const step=.027*sin(zig*1.37+.229*phase);
        const row=[profile(0,-.786),profile(.41,-.617),profile(.731+step,-.663),profile(.895+step,-1.267),
          profile(1,0),profile(.894-step,1.071),profile(.639+step,.632),profile(0,.662)];
        if(row.includes(null))return;
        rows.push(row);
        const v=.866+.249*cos(zig)+.137*sin(zig*.316)+.066*turn-.051*rnd(i,s);
        const wet=ease(.039,.891,.447+.353*fold+.116*cos(2*zig));
        const drab=mix(body,silver,.171+.36*wet);
        colors.push([tint(body,.658),tint(body,v),tint(drab,.969*v),tint(wax,.829*v),
          tint(mix(drab,rim,.372+.314*wet),.981*v),tint(drab,.931*v),tint(body,1.119*v),tint(body,.729)]);
      }
      const norm=rows.map((row,i)=>row.map((p,j)=>cross(
        delta(rows[min(n,i+1)][j],rows[max(0,i-1)][j]),delta(row[min(7,j+1)],row[max(0,j-1)]))));
      let lowest=Infinity,filaments=0;
      for(let i=0;i<n;i++){
        const A=rows[i],B=rows[i+1];
        for(let j=0;j<7;j++){
          const d=norm[i],e=norm[i+1],c=colors[i],f=colors[i+1];
          const mat=j===3||j===4?M.flat:M.rock;
          m.triN(A[j],B[j],B[j+1],d[j],e[j],e[j+1],c[j],f[j],f[j+1],mat);
          m.triN(A[j],B[j+1],A[j+1],d[j],e[j+1],d[j+1],c[j],f[j+1],c[j+1],mat);
        }
        const lip=A[4],minZ=L.ground(lip[0],lip[1])+8.82;
        lowest=min(lowest,lip[2]);
        const damp=.54+.32*cos(phase+11.516*i/n)+.21*sin(i*.691-s);
        if(rnd(s,i+293)<.19+.371*damp){
          const larva=point(lip,0,0,-.068);
          glint(m,larva,.043+.039*damp,.135,flare<.48?'#85d0c3':'#b4ca9e',M.glow);
          if(i%5===1&&lip[2]>minZ+1)seeds.push({p:larva,s:s+i*.311});
        }
        if(rnd(i,s+43)>.247+.626*damp)continue;
        const len=min(lip[2]-minZ,.558+(.7+.3*damp)*(.081+.517*rnd(s,i))*span);
        if(len<.408)continue;
        // 捕丝由岩石湿缘下垂，辉光集中在幼体。长丝缀着重力拉长的水珠，不是一排吊灯。
        const base=point(lip,0,0,-len),col=mix('#455e6b','#72968e',damp);
        thread(m,lip,base,.006+.005*rnd(s,i+17),col);
        const bead=i%7?tint('#97c6bb',.647+.23*damp):'#b7a178';
        const wide=.032+.014*damp,length=.178+.071*rnd(s,i);
        const close=base[2]-minZ<2.51&&len>1.12;
        if(close){
          rings(m,4,4,(a,k)=>at(base,a,[0,1,.621,0][k]*wide,[-.449,-.216,.129,.792][k]*length),
            (k,u)=>tint(bead,[.86,1.143,.747,.41][k]+.116*cos(u*T*.25)),k=>k===1?M.glow:M.flat);
        }else glint(m,base,wide*.684,.088,tint(bead,.807),M.flat);
        if(len>2.98){
          const middle=point(lip,0,0,-len*(.246+.438*rnd(s,i+39)));
          glint(m,middle,.033,.068,'#7e9b9b',M.flat);
        }
        filaments++;
      }
      // 两端沿裂口收拢，近仰视看不到镂空的切片。
      for(const i of [0,n])for(let j=1;j<7;j++)m.tri(rows[i][0],rows[i][j],rows[i][j+1],tint(body,.81),M.rock);
      veils.push({p:[x,y,lowest],n,filaments});
      return true;
    }
    for(const [i,g] of L.seg.entries()){
      const dir=atan2(g.dy,g.dx),s=869+i*19.917,side=rnd(s)>.48?1:-1;
      const first=g.row===0&&g.j===1;
      const count=(g.d>29||!g.row)&&rnd(s,7)>.891?2:1;
      for(let j=0;j<count;j++){
        for(let w=0;w<5;w++){
          const k=s+6.35*j+w*.849,f=first?.716:(j?.66:.172)+.246*rnd(k,6);
          const b=side*(j?-1:1)*(2.773+3.041*rnd(k,4));
          const x=g.a[0]+g.dx*f-b*sin(dir),y=g.a[1]+g.dy*f+b*cos(dir);
          if(veils.some(q=>hypot(q.p[0]-x,q.p[1]-y)<5.756))continue;
          const a=dir+(.444+1.636*rnd(k,11))*side;
          if(drape(x,y,a,8.73+6.123*rnd(k,9),k,!j||rnd(k,7)>.54))break;
        }
      }
    }
  }

  // 同一团菌丝从老岩缝里冒出母蕈、半开的幼伞和贴地的菌芽。菌盖液滴只挂在外缘低处。
  function lantern(m,L,p,r,h,a,s,adult,plan) {
    const pale=rnd(s+31,7)>.636,shade=rnd(s+13,3);
    const rind=pale?mix('#586679','#4a8781',shade):mix('#853f39','#c7744b',shade);
    const flesh=pale?'#8fbeb2':mix('#c99554','#e5b373',shade);
    const spores=pale?'#b7dac5':'#e5bb79',low=pale?'#303641':'#543b39';
    const pos=place(p,a),side=.251*sin(s),bend=.281+.21*cos(31*s);
    const foot=pos(r*bend,side*r,h);
    const stem=(t,j)=>{
      const f=[0,.17,.581,.91,1][j],w=[.344,.224,.117,.146,.227][j];
      const v=(1+.123*sin(3*t+4*f+s))*w*r;
      const q=pos(bend*r*f*(2.126-f*1.126)+v*cos(t),side*r*f*f+.85*v*sin(t),h*f);
      if(j===0)q[2]=(L.ground(q[0],q[1])??p[2])-.227;
      return q;
    };
    rings(m,adult?7:5,5,stem,(j,i)=>tint([low,low,rind,flesh,flesh][j],.684+.197*cos(5*i-s)+.242*j/4),M.flat);
    const crown=place(foot,a),n=adult?14:8,fold=.091+.047*shade;
    // 老伞朝上反卷，林下新伞仍像铃。菌裙褶纹和发光边沿同一个缺口绕行，
    // 侧看能读出肉质的厚度，不在伞的外面附加一条独立的光带。
    const age=adult?rnd(s,13):.061+.137*shade;
    const height=.919+.214*rnd(s+19,41)-.268*age;
    const scar=.531*s+.617*rnd(s+71,5);
    const cap=(t,j)=>{
      const u=adult?j:[0,2,3,4,6][j],w=[0,.334,.934,1,.839,.377,0][u];
      const bite=ease(.719,.974,cos(t-scar))*(.031+.137*age);
      const edge=sin(t*3.+s)+.457*cos(t*5+s*.61);
      const rim=r*w*(.963+.069*edge-.073*(1.-age)-bite*w);
      const z=[-.316,-.204,-.083,.131,.617*height,.974*height,height*(1.-.262*age)][u];
      const curl=w*(fold*sin(3*t+s)+.219*cos(t+.39*s)+.087*cos(5*t+1.373*s)+.136*(shade-.427)
        +(age-.488)*.237*w*w+.547*bite);
      return crown(rim*cos(t),(.793+.109*shade)*rim*sin(t),r*(z+curl));
    };
    const top=mix(rind,low,.244);
    const tones=[tint(low,.632),mix(low,flesh,.719),mix(flesh,rind,.461),spores,rind,top,tint(low,1.04)];
    rings(m,n,adult?7:5,cap,(j,i)=>{
      const faded=.693+.161*cos(i*T/n)+.179*rnd(i,s);
      const tilt=adult?j:[0,2,3,4,6][j];
      const soak=ease(.16,.886,.416+.388*sin(2*i*T/n+s)-.185*cos(3*i*T/n));
      const tooth=tilt===3?(pale?.913:.794)*(.647+.512*soak):1.;
      return tint(tones[tilt],faded*tooth);
    },(j,i)=>j===(adult?3:2)?M.glow:j>(adult?3:2)?M.moss:M.flat);
    if(!adult)return;
    // 下侧放射褶直连伞缘，不在单独的水平面上画一圈齿。
    for(let j=0;j<n;j++){
      const t=T*j/n,next=T*(j+1)/n,here=cap(t,1),lip=cap(t,2);
      const mid=point(here,0,0,-r*(.103+.052*sin(3*t+s)));
      m.tri(here,lip,mid,mix(flesh,low,.173+.297*rnd(s,j)));
      m.tri(lip,cap(next,1),mid,mix(rind,flesh,.071+.266*rnd(s,j)));
      if(j%3===0){
        const root=stem(t,3),to=point(root,cos(t+a)*r*.147,sin(t+a)*r*.143,-r*(.316+.196*rnd(s,j+6)));
        m.tri(root,stem(next,3),to,tint(flesh,.873));
      }
      if(j%4===1&&lip[2]<foot[2]-.036)glint(m,point(lip,0,0,-.059),.029,.131,pale?'#9bc5bf':'#e6af68');
    }
    plan.wings.push({p:cap(T*2/n,3),s,a,r,pale});
  }
  // 潮音石室东北侧旱岸是棕熊和豪猪共用的转身处。小半圈砂地延续到爪印和漂木，故意留白。
  const dryRun=(L,x,y,r)=>{
    const p=L.pins[3];
    return hypot(x-p.u-9.19,y-p.v+8.47)<r+6.812;
  };
  function understorey(m,L,plan) {
    const banks=plan.mantle=[];plan.wings=[];
    function roots(x,y,r,a,s,tall){
      const room=1.698*r+.066;
      if(dryRun(L,x,y,room)||!open(L,x,y,room)||hypot(x-L.pins[3].u,y-L.pins[3].v)<room+4.31||plan.lairs.some(q=>hypot(q.p[0]-x,q.p[1]-y)<room+1.06))return;
      const p=floorAt(L,x,y);
      if(!p||(L.water(x,y)??p[2])-p[2]>.073)return;
      const h=(tall?3.477+3.218*rnd(s):1.871+1.272*rnd(s))*r;
      if(p[2]+h+r*1.442+1.463>=L.roof(x,y))return;
      // 幼伞可能长在斜坡比母蕈高的位置。逐一检测足点和水面，再以实际高度登记。
      const ledge={p,r:room,h:h+1.307*r,a,s,children:0};
      lantern(m,L,p,r,h,a,s,true,plan);
      const young=1+floor(3*rnd(s,4));
      for(let i=0;i<young;i++){
        const t=a+1.412+1.924*i+.386*rnd(s,i+8),root=at(p,t,r*(.572+.243*rnd(s,i+63)));
        const q=floorAt(L,root[0],root[1]);
        if(!q||abs(q[2]-p[2])>1.16||(L.water(q[0],q[1])??q[2])-q[2]>.048)continue;
        const w=r*(.217+.228*rnd(s,i+19)),len=w*(2+2.577*rnd(s,i+71));
        lantern(m,L,q,w,len,t,s+i+79.271,false,plan);
        ledge.h=max(ledge.h,q[2]-p[2]+len+w*1.397);ledge.children++;
      }
      const off=at(p,a+2.187,.228*r),bed=floorAt(L,off[0],off[1]);
      if(bed)frost(m,point(bed,0,0,.043),a,r,.772*r,s,6);
      obstacle(plan,L,p,room,ledge.h);
      banks.push(ledge);
      return true;
    }
    for(const [i,g] of L.seg.entries()){
      const a=atan2(g.dy,g.dx);
      for(let j=0;j<2;j++){
        const side=j?1:-1;
        for(let k=0;k<21;k++){
          const s=41.71*i+24.3*j+5.61*k,stem=!j&&k<12||rnd(s,41)>.637;
          const r=(stem?.761:.538)+.447*rnd(s,7);
          const t=.114+.572*rnd(s,32),d=(2.38+r*1.716+4.847*rnd(s,66))*side;
          const x=g.a[0]+t*g.dx-d*sin(a),y=g.a[1]+t*g.dy+d*cos(a);
          if(banks.some(w=>hypot(w.p[0]-x,w.p[1]-y)<5.017))continue;
          if(roots(x,y,r,a-side*(.774+1.25*rnd(s,53)),s,stem))break;
        }
      }
    }
  }

  // 暗河退水后的钙华小堰。外圈压到地面，横过斜坡的内缘跟着每个采样点的坡度，保留原地面和脚路。
  function pools(m,L,plan) {
    const wedges=plan.wedges=[];
    function patch(u,v,a,r,s){
      if(dryRun(L,u,v,r)||hypot(u-L.pins[3].u,v-L.pins[3].v)<4.31+r||!berth(L,u,v,r*1.41)||L.clear(u,v)<1.81+r*1.321||L.edge(u,v)<1.417*r||
        L.solids.some(q=>hypot(u-q.u,v-q.v)<q.r+r*.76)||
        plan.lairs.some(q=>hypot(q.p[0]-u,q.p[1]-v)<1.327+r*1.342)||
        plan.work.some(q=>hypot(q.u-u,q.v-v)<2.754+r)||
        wedges.some(q=>hypot(q[0]-u,q[1]-v)<.756*(q[2]+r)))return;
      const bottom=L.ground(u,v),water=L.water(u,v);
      if(bottom==null||water!=null&&water-bottom>.722)return;
      const F=place([u,v,bottom],a),p=mix('#4b4750','#566c69',rnd(s,9)),rim=mix('#c7aa86','#83b7ac',rnd(s,52));
      const height=.23+.361*rnd(s,11);
      const form=(t,j)=>{
        const r0=r*(1+.163*sin(t*3+s)+.104*cos(t*5)) * [0,.381,.741,.813,1][j];
        const q=F(r0*cos(t),r0*.566*sin(t),0);
        const low=(.511+.459*sin(t+6.177*s))*height;
        q[2]=(L.ground(q[0],q[1])??bottom)+[.042,.048,low,low+.026,-.14][j];
        return q;
      };
      rings(m,10,5,form,(i,j)=>tint([tint(p,.661),p,p,rim,tint(p,.719)][i],.693+.233*cos(j+s)),M.rock);
      for(let j=0;j<2;j++){
        const dust=form(T*(j*5+1)/10,2);
        glint(m,point(dust,0,0,.047),.063,.137,tint(rim,.813),M.flat);
      }
      wedges.push([u,v,r]);
    }
    for(const [i,g] of L.seg.entries()){
      const a=atan2(g.dy,g.dx);
      for(let j=0;j<6;j++){
        const s=i*46.081+j,f=(.17+.591*rnd(s,2)+j)/6;
        const r=.469+1.085*rnd(s,31),d=1.922+1.367*r+3.722*rnd(s);
        const b=a+(j%2?1:-1)*1.571;
        patch(g.a[0]+g.dx*f+cos(b)*d,g.a[1]+g.dy*f+sin(b)*d,a+.387*sin(s),r,s);
      }
    }
  }

  // 水位线上的扁杯菌依附浸水腐殖层。新杯饱满，旧杯缺口朝下游。
  // 菌膜和杯心沿同一处岸坡爬升。浅滩仍能走，不在虾道或伸手的地方刷装饰。
  function cupFungi(m,L,plan){
    const shore=plan.shore=[];
    for(const [i,w] of L.sheets.entries()){
      const before=shore.length;
      for(let j=0;j<103&&shore.length<before+7;j++){
        const s=53.571*i+1.441*j,a=2.3999*j+1.317*i;
        const b=.848+.338*rnd(s,64),r=.527+.312*rnd(s,11);
        const x=w.x+cos(a)*w.rx*b,y=w.y+sin(a)*w.ry*b;
        const p=floorAt(L,x,y);
        if(!p||dryRun(L,x,y,r)||abs(p[2]-w.z)>.641||L.clear(x,y)<r+1.971||L.edge(x,y)<2*r||
          !berth(L,x,y,r*1.46)||hypot(x-L.pins[3].u,y-L.pins[3].v)<r+4.06||
          plan.lairs.some(q=>hypot(x-q.p[0],y-q.p[1])<1.331+r)||
          plan.work.some(q=>hypot(x-q.u,y-q.v)<3.132+r)||
          L.solids.some(q=>hypot(x-q.u,y-q.v)<q.r+.568*r)||
          shore.some(q=>hypot(x-q[0],y-q[1])<1.4*r+.76*q[2]))continue;
        const old=rnd(s,9),outer=mix('#5b3540','#795240',old),
          bowl=mix('#b75841','#b17947',old),lip=mix('#c38a51','#dfc886',old);
        // 两片脉络连接菌杯。薄片飘边各自落地，以实测陆面为准。
        const make=place(p,a),moss=mix('#305452','#705b49',old);
        const on=(v,z)=>(v[2]=(L.ground(v[0],v[1])??p[2])+z,v);
        rings(m,8,3,(t,k)=>on(make(.654*r*k*cos(t)*.5,.572*r*k*sin(t)*(1+.31*sin(3*t+s)),0),[.38,.22,-.063][k]),
          k=>tint(moss,[1.041,.956,.625][k]),M.moss);
        for(let l=0;l<3;l++){
          const axis=at(p,a+1.549+(l?-2.91*l:0),r*(l?.539:.06));
          const n=l?5:9,h=l?.383+.312*rnd(s,l):.741+.111*rnd(s,83);
          const width=(l?.212:.483)*r;
          const body=(t,k)=>{
            const u=l?[0,2,3,5][k]:k,f=[.121,.487,.87,1,.768,0][u];
            const R=f*width*(1+.114*sin(3*t+s)+.107*sin(5*t+s));
            const z=[-.069,.26,.78,.947,.783,.358][u]*h;
            const curl=.097*f*cos(t*3+2*s)+.146*f*sin(t*2+3*s);
            const pos=at(axis,a+t,R,0);
            return on(pos,min(.956,z+curl));
          };
          rings(m,n,l?4:6,body,(k,j)=>{
            const tone=[moss,outer,outer,lip,bowl,tint(outer,.812)][l?[0,2,3,5][k]:k];
            return tint(tone,.816+.166*cos(j*1.336+s));
          },(k,j)=>!l&&k===3&&j%4?M.glow:M.flat);
          if(!l){
            const q=body(0,5);
            for(let e=0;e<4;e++){
              const dir=s+e*2.4,pole=on(at(q,dir,width*(.154+.179*rnd(s,e))),.646+.167*rnd(e,s));
              thread(m,q,pole,.014,tint(lip,.832));
              glint(m,pole,.035,.082,lip,M.glow);
            }
          }
        }
        shore.push([x,y,r]);
      }
    }
  }

  // 湿柱在历史高水位之上留有一圈潮痕。盘菌只从真实裂口往外张开，
  // 大裙盖下面是悬垂的湿褶，矮菌岭则留给攀着泥面的卷叶与子囊。
  function galleries(m,L,plan){
    const first=m.w.length,roots=plan.shelves=[],buds=plan.sprays=[];
    const tintA=['#39454b','#544044','#664647','#6b594a'];
    const tintB=['#4f8074','#ac624d','#a26053','#a18455'];
    const seam=['#8acac0','#e4b377','#eba17a','#c5c296'];
    for(const [index,q] of plan.vault.entries()){
      const s=10.91+61.493*index,base=q.a+PI/2+1.061*(rnd(s,3)-.5);
      const warm=1+floor(3*rnd(s,7)),n=2+floor(3*rnd(s,2)),spin=rnd(s,91)>.5?1:-1;
      const height=.92+1.91*rnd(s,211),cup=.361+.607*rnd(s,181);
      for(let j=0;j<n;j++){
        const a=base+spin*(.501*j+(.41+.24*j)*(rnd(s,j+14)-.5));
        // 贴水层只结矮小的新蕈。宽伞生在高处的老水痕上，伞沿与垂须留在肩后相机之上。
        const low=j===n-1&&rnd(s,17)<.653;
        const h=low?.651+.773*rnd(s,19):min(q.h*.847,9.928+4.672*height*rnd(s,28)+j*(.876+1.09*rnd(s,51)));
        const p=seat(m,q,a,h,0,true);
        if(!p||L.clear(p[0],p[1])<2.02)continue;
        const key=s+j*7.651,d=hypot(p[0]-q.p[0],p[1]-q.p[1]);
        const w=min(low?.63:Infinity,(q.r*1.47-d)*.916,q.r*(j?.331+.373*rnd(key):cup));
        if(w<.217||p[2]-(L.ground(p[0],p[1])??p[2])<w*.871)continue;
        const c=j&&rnd(key,21)<.337?0:warm;
        const b=tintA[c],lo=tintB[c],lip=seam[c];
        const row=(i,t)=>{
          const scallop=.962+.066*sin(8*t+key)+.031*cos(4*t-key);
          const edge=[0,.49,.839,1,.884,0][i],r=w*edge*scallop;
          const z=w*[0,.156,.034,.173,.051,-.201][i]+r*((low?.17:.294)*sin(3*t+key)+
            .147*cos(t+key)+.121*t+(low?0:.53*sin(s))*(i<5?1:0));
          return at(p,a+t*(1.364+.153*cos(key)),r,z);
        };
        const count=j?5:8;
        const rows=Array.from({length:6},(_,i)=>Array.from({length:count+1},(_,k)=>row(i,k*2/count-1)));
        if(rows.some(row=>row.some(([x,y,z])=>{
          const g=L.ground(x,y),roof=L.roof(x,y);
          return g==null||roof==null||z>=roof-.053||(low?z-g>2.27:z-g<8.73);
        })))continue;
        const hue=[b,lo,tint(lo,.806),lip,tint(b,1.247),b],shade=(i,k)=>tint(hue[i],.923+.109*cos(5*k+key));
        for(let i=0;i<5;i++)for(let k=0;k<count;k++){
          const A=rows[i][k],B=rows[i+1][k],C=rows[i+1][k+1],D=rows[i][k+1];
          const face=i===3&&j===0&&rnd(key,k+173)<.213?M.glow:i===4?M.moss:M.flat;
          const n=cross(delta(B,A),delta(i===4?D:C,A));
          if(i!==4)m.triN(A,B,C,n,n,n,shade(i,k),shade(i+1,k),shade(i+1,k+1),face);
          if(i!==0)m.triN(A,C,D,n,n,n,shade(i,k),shade(i+1,k+1),shade(i,k+1),face);
        }
        for(const k of [0,count])for(let i=1;i<=4;i++)m.tri(p,rows[i][k],rows[i+1][k],tint(b,1+.17*i),M.flat);
        roots.push([index,...p,w]);
        // 侧看能看到暗色菌褶从蒂部向外分叉，只有被水浸透的一小截发亮。
        const root=rows[5][0];
        if(!low)for(let u=1;u<count;u++){
          const edge=rows[4][u],next=rows[4][u+1];
          const fold=mix(edge,next,.257+.474*rnd(key,u+35));
          const mid=point(mix(root,fold,.641),0,0,-w*(.069+.094*rnd(key,u+43)));
          const shade=mix(b,lo,.173+.326*rnd(key,u+68));
          const line=mix(shade,lip,.151+.446*rnd(key,u+69));
          m.tri(root,mid,edge,shade,M.flat);
          m.tri(edge,mid,fold,line,M.flat);
          m.tri(fold,mid,next,mix(shade,line,.342),M.flat);
          m.tri(next,mid,root,tint(b,.824),M.flat);
        }
        // 温润的披丝沿菌褶垂下来，缀着的水珠有刚凝成的，也有快坠落的。
        if(!j&&rnd(s,49)>.531)for(let u=1+index%2;u<count;u+=2){
          const node=rows[4][u],bed=L.ground(node[0],node[1]);
          if(bed==null)continue;
          const len=min(.587+2.197*rnd(s,u+11),node[2]-bed-8.48);
          if(len<.34)continue;
          const d=a+(u/count-.5)*3.1;
          const bend=at(node,d,.017+.026*len,-len*.263);
          const drop=at(bend,d-.24,.031,-len*.737);
          const raw=.627+.773*rnd(key,u+61),warm=mix(lip,'#cbb391',rnd(key,u+67)*.46);
          thread(m,node,bend,.026*raw,mix(b,lo,.47));
          thread(m,bend,drop,.0134*raw,mix(lo,warm,.67));
          glint(m,drop,.051*raw,.152*raw,warm,rnd(key,u+76)<.348?M.flat:M.glow);
          if(len>1.45&&rnd(key,u+77)<.419)glint(m,mix(bend,drop,.593),.039,.085,warm,M.flat);
        }
      }
    }
    for(const [i,[x,y,r]] of plan.shore.entries()){
      const seed=97.41*i+2.718,root=floorAt(L,x,y);
      if(!root||i%8===4)continue;
      const count=8+floor(5*rnd(seed));
      const body=mix('#345b52','#6e6561',rnd(seed,7)),edge=mix('#729687','#bba26e',rnd(seed,8));
      // 每一丛弯向不同方向。两侧顺坡下垂，暗面压入土里，近看可分辨主脉和孢子。
      const tilt=seed+.38,over=(a,d,h,b=0)=>{
        const q=at(at(root,a,d),a+1.571,b);
        q[2]=(L.ground(q[0],q[1])??root[2])+h;return q;
      };
      for(let j=0;j<count;j++){
        const a=tilt+(j%2?PI:0)+1.79*(rnd(seed,j+17)-.5),h=.283+.526*rnd(seed,j+39),w=r*(.091+.109*rnd(seed,j));
        const reach=r*(.71+.391*rnd(seed,j+31));
        const A=over(a,r*.288,-.057),B=over(a,reach*.726,h*.52,-w),C=over(a,reach*.659,h*.73),D=over(a,reach*.726,h*.46,w);
        const E=over(a,reach,h*(.561+.49*rnd(seed,j+45)),w*.452);
        const tone=tint(body,.862+.24*rnd(seed,j)),rim=tint(edge,.803+.18*rnd(seed,j));
        const left=cross(delta(B,A),delta(C,A)),right=cross(delta(C,A),delta(D,A));
        m.triN(A,B,C,left,left,left,body,tone,rim,M.flat);
        m.triN(A,C,D,right,right,right,body,rim,body,M.flat);
        m.triN(C,B,E,left,left,left,rim,tone,edge,M.flat);
        m.triN(C,E,D,right,right,right,rim,edge,body,M.flat);
        if(j===0||j===3&&i%2){
          const top=point(E,0,0,.053);
          glint(m,top,.041,.071,'#dbb67e',i%4?M.flat:M.glow);
        }
      }
      buds.push([x,y,r]);
    }
    return (m.w.length-first)/3;
  }

  // 柱缝承接的水先沿岩脊聚成钙膜。最阴湿的柱脚生长卷曲的鹿角菌，
  // 退水以后只剩下翻卷的薄边。所有菌叶从实际岩面的交点长出，不单独散放。
  function fissures(m,L,plan){
    const roots=plan.reefs=[];
    for(const [index,q] of plan.vault.entries()){
      const s=index*73.194+8.112,r=q.r,at0=q.a+PI*.5;
      const old=rnd(s,79),age=rnd(s,184);
      const warm=old>.713,root=mix('#253b47','#584444',old);
      const gill=mix('#477676','#986452',old);
      const pearl=warm?'#e7b776':old>.442?'#acbf9d':'#8dc8bd';
      const wet=1+floor(2.83*rnd(s,9));
      const flesh=1+floor(1.95*rnd(s,15));
      const from=m.w.length;
      // 背光侧能看到折射不同的脊和湿面。每层两侧共享原柱面的网格边，起落处插入裂口内。
      const vertex=(i,j)=>{
        const k=q.skin[0]+18*(12*i+j%12);
        return m.p.slice(k,k+3);
      };
      for(let j=0;j<wet;j++){
        const slit=floor(2.18+3.52*j+2.713*rnd(s,j+13))%12;
        const top=5+floor(2.97*rnd(s,j+11));
        let previous;
        for(let i=1;i<=top;i++){
          const a=vertex(i,slit),b=vertex(i,slit+1),v=mix(a,b,.328+.161*cos(s+2.13*i));
          const p=at(v,atan2(v[1]-q.p[1],v[0]-q.p[0]),r*(.013+.197*sin(PI*(i-1)/(top-1))**.61));
          const tone=mix('#364c54',gill,.419+.31*cos(2*i+s));
          const edge=mix(tone,pearl,.169+.407*rnd(s+i,j));
          if(previous){
            const [u,c,w]=previous;
            m.tri(u,c,p,tone,M.rock);m.tri(u,p,a,mix(tone,edge,.642),M.rock);
            m.tri(c,w,b,mix(root,tone,.513),M.rock);m.tri(c,b,p,mix(root,tone,.951),M.rock);
            if(i===3||i===5){
              const tail=at(mix(p,c,.134),atan2(p[1]-q.p[1],p[0]-q.p[0]),r*.024);
              m.tri(c,tail,mix(p,b,.064+.109*old),edge,M.flat);
            }
          }
          previous=[a,p,b];
        }
      }
      const veins=(m.w.length-from)/3;
      for(let j=0;j<flesh;j++){
        const key=s+117*j,a=at0+(rnd(key,71)-.5)*2.519+.913*j;
        const h=.341+.754*rnd(s,j+18),p=seat(m,q,a,h,0,true);
        if(!p)continue;
        const height=p[2]-(L.ground(p[0],p[1])??p[2]);
        if(height<.19||height>1.631)continue;
        const radius=hypot(p[0]-q.p[0],p[1]-q.p[1]);
        const width=min(r*1.52-radius,r*(.864+.376*rnd(key,11)));
        if(width<.193)continue;
        // 叶片的一侧卷成果囊，背面有暗绿的菌褶，着水面才见浅色边。
        const fronds=5+floor(5*rnd(key,35));
        const start=m.w.length/3;
        for(let i=0;i<fronds;i++){
          const t=(i+.131*rnd(key,i))/fronds,dir=a+2.176*(t-.5);
          const size=width*(.766+.183*rnd(key,i+13))*(.61+.39*sin(.186+.857*PI*t)**.79);
          const up=.979+.769*rnd(key,i+52),flank=(i%2?.334:-.182)*size;
          const bend=age*.618+.347*cos(s+i);
          const line=(f,side=0)=>{
            const b=dir+bend*f*f;
            const span=f<=0?0:size*(.031+.203*sin(PI*f)**.496);
            const z=min(1.94-height,size*up*(.916*f+.331*sin(PI*f*1.211)));
            const stem=at(p,b,size*(.823*f+.157*f**3),z);
            const v=at(stem,b+PI*.5,side*span+flank*f*.64,
              f===0?0:(side===0?.156*span:-span*(.163+.478*old)));
            if(f>0){
              const g=L.ground(v[0],v[1]);
              if(g!=null)v[2]=min(v[2],g+2.112-.053*sin(i));
            }
            return v;
          };
          const row=[0,.31,.658,.883,1].map(f=>[-1,0,1].map(d=>line(f,d)));
          if(row.some(a=>a.some(([x,y,z])=>{
            const g=L.ground(x,y);
            return g==null||z>g+2.28||z<g-.05||hypot(x-q.p[0],y-q.p[1])>1.547*r;
          })))continue;
          const base=mix(root,gill,.221*rnd(key,i)),shade=mix(gill,pearl,.178+.526*rnd(key,3*i+4));
          for(let k=0;k<4;k++)for(let u=0;u<2;u++){
            const c=mix(base,shade,.32*k),d=k===3?pearl:mix(c,shade,.692);
            const A=row[k][u],B=row[k+1][u],C=row[k+1][u+1],D=row[k][u+1];
            const n=cross(delta(B,A),delta(C,A));
            m.triN(A,B,C,n,n,n,c,u===1?d:c,u===1?c:d,k===3&&u===1&&i%3===0?M.glow:M.flat);
            if(k!==0)m.triN(A,C,D,n,n,n,c,d,u===1?c:d,M.flat);
          }
          if(i===2||i===fronds-2){
            const tip=row[4][1],scale=age*.022+.034;
            glint(m,tip,scale,scale*1.617,pearl,i===2&&rnd(key,i+81)>.441?M.glow:M.flat);
          }
        }
        if(m.w.length/3!==start)roots.push([index,...p,start,m.w.length/3,veins]);
      }
    }
  }

  // 空壳坡上，暗河切过旧海床。泥里显露的螺旋断面有厚薄与古老的房隔，
  // 隆起只沿石面走。靠人行道一侧向下收回泥里，不横放一件浮在沙上的摆设。
  function impressions(m,L,plan){
    const out=plan.impressions=[];
    for(const [du,dv,r,a,n] of [[-.106,-4.928,2.391,-1.314,37],
        [3.91,-1.156,1.46,.371,27],[-5.347,-2.389,1.294,1.918,25]]){
      const pin=L.pins[6],x=pin.u+du,y=pin.v+dv;
      const from=m.w.length/3,guide=place([x,y,0],a),bands=[];
      const patina=mix('#56666c','#9f765b',rnd(91,n)),cream=mix('#8ea690','#c59373',rnd(67,n));
      const palette=['#273943',patina,'#908974',cream,'#6d7874','#2f4148'];
      const length=du>0?13.032:du<-1?8.29:11.957;
      const scar=du>0?.662:du<-1?.936:.344;
      for(let i=0;i<=n;i++){
        const f=i/n,t=f*length+.074*sin(14*f);
        const u=.061+.707*(Math.exp(2.167*f)-1)/(Math.exp(2.167)-1);
        const rain=.56+.27*cos(9*f+n)+.081*cos(37*f+n);
        const row=[-1,-.83,-.513,.19,.614,1].map((s,j)=>{
          const angle=t-.051*s;
          const d=r*u*(1+s*(.229+.157*f)+.021*cos(2.83*i));
          const p=guide(d*cos(angle),(du>0?-.814:.867)*d*sin(angle));
          const g=L.ground(p[0],p[1]);
          if(g==null||L.clear(p[0],p[1])<1.879||L.water(p[0],p[1])!=null)return null;
          const buried=1-.721*ease(.43,1,cos(23.4*f+1.678*n))*scar;
          const h=max(0,sin(PI*f))**.218*buried;
          const strut=rain*(i%2?.743:1.195);
          const shape=[-.071,.097,.189,.173,.067,-.144][j];
          p[2]=g+(shape<0?shape:shape*strut*h-.122*(1-h));
          const tone=tint(palette[j],(.56+.23*strut+.221*h)*(i%3===0?.756:1));
          return {p,c:tone};
        });
        bands.push(row.every(Boolean)?row:null);
      }
      let crossSections=0;
      for(let i=1;i<=n;i++){
        const a=bands[i-1],b=bands[i];
        if(!a||!b)continue;
        for(let k=0;k<5;k++){
          const A=a[k],B=a[k+1],C=b[k+1],D=b[k];
          const na=cross(delta(B.p,A.p),delta(D.p,A.p));
          const nb=cross(delta(D.p,C.p),delta(B.p,C.p));
          const mt=k===2&&i%2?M.flat:M.rock;
          m.triN(A.p,B.p,D.p,na,na,na,A.c,B.c,D.c,mt);
          m.triN(B.p,C.p,D.p,nb,nb,nb,B.c,C.c,D.c,mt);
        }
        crossSections++;
      }
      // 石英和岩屑留在断裂处，斑块沿最后一圈的法线逐渐埋回床面。
      const split=m.w.length/3;
      for(let i=0;i<5;i++){
        const s=n*513.147+i;
        const flank=i===2||i===3?3:4;
        const patch=bands[n-(i===2||i===3?floor(n*.287):0)-i]?.[flank];
        if(!patch)continue;
        const pos=at(patch.p,1.147*s,.379*rnd(s,3)),width=.101+.26*rnd(s,2);
        const g=L.ground(pos[0],pos[1]);
        if(g==null||L.clear(pos[0],pos[1])<1.89+width*1.387)continue;
        pos[2]=g-.038;
        stone(m,pos,width,.093+.124*rnd(s,31),s,mix('#384250','#8c7762',rnd(s,1)*.831),5,.476+.287*rnd(s,13),M.rock,L);
      }
      if(crossSections)out.push([x,y,n,crossSections,from,m.w.length/3,split]);
    }
  }

  // 蕈蚊沿伞面气流绕飞。光斑在腹部，收翅和张翅用同一对翅根。
  // 近身改向通过缩短离开母蕈的距离完成，避免点到正前方时从角色眼前穿过。
  function moths(m,L,plan,o,t,eco){
    let count=0;
    for(const q of plan.wings||[]){
      if(count===17)break;
      const d=near(q.p,o.eye);
      if(d>21||rnd(q.s,73)>.311+eco.fauna*.689)continue;
      const s=q.s,dt=t*(.744+.479*rnd(s,4));
      const a=s+dt+.421*sin(2.41*dt+s);
      const rad=.364+.542*(.5+.5*sin(.821*dt+s));
      const z=1.33*q.r+.76+.481*sin(2.567*dt+7*s);
      const flee=o.player?ease(2.79,.91,hypot(q.p[0]-o.player.u,q.p[1]-o.player.v)):0;
      const pos=at(q.p,a,rad*(1-.724*flee),z+1.893*flee);
      const [x,y,h]=pos,bed=L.ground(x,y),cap=L.roof(x,y);
      if(bed==null||cap==null||h>cap-.44||h<bed+.492)continue;
      const r=(.061+.034*rnd(s,91))*ease(21,15,d)*ease(.628,1.53,near(o.eye,pos));
      if(r<.003)continue;
      const f=place(pos,a+1.571),Q=(u,v,h)=>f(u*r,v*r,h*r*K);
      const pulse=.747+.231*sin(s+2*t)*eco.glow;
      const col=tint(q.pale?'#82cebe':'#e6a358',pulse);
      rings(m,5,4,(b,j)=>Q([-1.233,-.51,.173,.451][j],cos(b)*[0,.172,.205,0][j],
        sin(b)*[0,.192,.267,0][j]+.212*j),j=>j<2?col:'#534436',j=>j===1?M.glow:M.flat);
      for(const sign of [-1,1]){
        const ang=.442+.782*sin(t*42.8+3.2*s),c=sign*cos(ang),b=sin(ang),u=Q(0,.04*sign,.362);
        const joint=Q(-.188,.824*c,.46+.882*b),tip=Q(-.481,1.468*c,.64+1.524*b);
        m.tri(u,Q(.236,.698*c,.636+.784*b),joint,'#93b7ad',M.flat);
        m.tri(joint,Q(.236,.698*c,.636+.784*b),tip,'#dbdac1',M.flat);
        m.tri(u,tip,Q(-.819,.948*c,.38+.923*b),q.pale?'#9cbaad':'#d0ad7d',M.flat);
        m.tri(Q(.293,sign*.074,.514),Q(.543,sign*.346,.938),Q(.327,sign*.038,.621),col,M.flat);
      }
      count++;
    }
    for(const {p,s} of plan.seeds||[]){
      const d=near(p,o.eye);if(d>24.571)continue;
      const inc=.473+.28*eco.glow+.197*cos(s+1.711*t);
      const pulse=.092*inc*ease(24.571,18.214,d);
      if(pulse>.011)glint(m,p,pulse,pulse*2.37,tint('#b8eee0',inc));
    }
  }

  // 石阶先落在水文图的真实低处，再延伸一小段曾被水浸过的浅色盐痕。
  // 阴影只随实际柱脚和菌丝簇走，在上坡及缆车、门洞入口收掉；输出仍是原土壤色通道。
  function tideFloor(m,L,plan,stop){
    if(!stop||!L.raw)return;
    const {xmin,ymin,nx,ny,step,sheets,raw,doors}=L,{basin,track,elev,rim}=raw;
    const near=new Float32Array(nx*ny),salt=new Float32Array(nx*ny),dusk=new Float32Array(nx*ny);
    const rusty=new Float32Array(nx*ny);
    for(let index=0;index<basin.length;index++){
      if(!basin[index])continue;
      const v=floor(index/nx),u=index%nx,level=sheets[basin[index]-1].z;
      for(let y=max(0,v-2);y<=min(ny-1,v+2);y++)for(let x=max(0,u-2);x<=min(nx-1,u+2);x++){
        const j=y*nx+x,up=elev[j]-level;
        if(rim[j]<-.3||up>1.842||up<-3.637)continue;
        const reach=1./(1.+(x-u)**2*.421+(y-v)**2*.421);
        near[j]=max(near[j],ease(1.842,-.211,up)*ease(-3.637,-.177,up)*reach);
        salt[j]=max(salt[j],ease(.992,.086,abs(up-.237))*reach);
      }
    }
    // 仅记脚边遮光，不在水上额外生成会穿过鞋底的平片。
    const toes=(p,r,d,t)=>{
      const u=(p[0]-xmin)/step,v=(p[1]-ymin)/step,a=(1.569*r+.781)/step;
      for(let y=max(0,Math.ceil(v-a));y<=min(ny-1,v+a);y++)for(let x=max(0,Math.ceil(u-a));x<=min(nx-1,u+a);x++){
        const j=y*nx+x,k=ease(a*a,0,(x-u)**2+(y-v)**2)*ease(3.271,.798,abs(elev[j]-p[2]));
        dusk[j]=max(dusk[j],d*k);
        rusty[j]=max(rusty[j],t*k);
      }
    };
    for(const q of plan.vault)toes(q.p,q.r,.323,.069);
    for(const q of plan.mantle)toes(q.p,q.r,.327,.378);
    for(const q of plan.beds)toes(q.p,.96,.211,.268);
    const tide=color('#405856'),chalk=color('#928c76'),dust=color('#77533e');
    for(let i=0;i<stop;i++){
      if(m.m[i]!==M.soil)continue;
      const n=i*3,x=m.p[n],y=m.p[n+1],z=m.p[n+2];
      const j=Math.round((x-xmin)/step)+nx*Math.round((y-ymin)/step);
      if(!near[j]&&!dusk[j]&&rim[j]>4.98&&track[j]>4.17)continue;
      let shade=1.;
      for(const q of doors)shade=min(shade,ease(4.724,11.331,hypot(x-q.x,y-q.y)));
      if(shade<.01)continue;
      const sheet=.527*cos(.882*x-.137*y+.161*z)+.283*sin(.457*y+.094*x)+.19*cos(.723*x-.718*y+.094*z);
      const trace=ease(.243,.791,.41+.446*sheet+.23*sin(1.787*x+.795*y));
      const road=ease(3.717+.578*sheet,.581,track[j]);
      const damp=near[j]*(.616+.231*sheet),silt=salt[j]*(.754+.214*trace);
      const oxidised=rusty[j]*(.624+.417*trace);
      const light=.969+.051*sheet+.093*road-.186*ease(4.376,.41,rim[j])-dusk[j]*(.881+.231*sheet);
      for(let c=0;c<3;c++){
        const dry=blend(m.c[n+c],dust[c],oxidised),mud=blend(dry,tide[c],damp);
        const rim=blend(mud,chalk[c],silt*(.394+.361*trace));
        m.c[n+c]=blend(m.c[n+c],min(1,rim*light),shade);
      }
    }
  }
  function build(m,L){
    // 线程传回的定位资料全是纯数字和数组。碰撞另存，按值找回，反序列化后也能安全重建。
    const old=L.grottoData;
    if(old)for(const s of old.stone){
      const i=L.solids.findIndex(q=>q.u===s.u&&q.v===s.v&&q.r===s.r&&q.z===s.z&&q.h===s.h);
      if(i>=0)L.solids.splice(i,1);
    }
    L.marks ||= [];
    if(old?.marks)for(const [x,y,z] of old.marks){
      const idx=L.marks.findIndex(v=>v[0]===x&&v[1]===y&&v[2]===z);
      if(idx>=0)L.marks.splice(idx,1);
    }
    P.DEPTH_AIR?.beginFrame?.(L);
    const plan=prepare(L),sway=m.sway;
    m.sway=0;
    const start=m.w.length,report=plan.stats={};
    let base=start;
    const track=id=>{report[id]=(m.w.length-base)/3;base=m.w.length;};
    for(const w of plan.work){
      m.pk(7800+w.at);
      bank(m,L,w);m.pk(0);
      obstacle(plan,L,w.p,1.126,[1.98,2.29,1.76][w.at]);
      track('work'+w.at);
    }
    alcoves(m,L,plan);track('alcoves');
    quietBank(m,L,plan);track('trail');
    springs(m,L,plan);track('springs');
    talus(m,L,plan);track('talus');
    colony(m,L,plan);track('tiers');
    starVeil(m,L,plan);track('silk');
    rimstone(m,L,plan);track('rim');
    flutes(m,L,plan);track('flutes');
    terraces(m,L,plan);track('terraces');
    report.core=(m.w.length-start)/3;
    const ledges=m.m.length;
    aprons(m,L,plan);track('veils');
    P.DEPTH_WIND?.hardLimit?.(m,L,ledges,3.68);
    understorey(m,L,plan);track('mantle');
    pools(m,L,plan);track('seams');
    cupFungi(m,L,plan);track('shore');
    galleries(m,L,plan);track('galleries');
    fissures(m,L,plan);track('reefs');
    impressions(m,L,plan);track('imprints');
    tideFloor(m,L,plan,start);
    // 灯光来自真实菌盖和檐下光丝。同檐相邻光丝共同照亮一片岩面。
    const marks=plan.marks=[];
    marks.push([...point(plan.work[1].p,.198,.111,1.89),1.814]);
    for(const q of plan.beds)marks.push([...point(q.p,0,0,1.019),1.561]);
    for(const q of plan.embers)if(marks.every(v=>near(v,q.p)>1.92))marks.push([...q.p,2.69]);
    for(const q of plan.lights)if(marks.every(v=>near(v,q.p)>3.716))marks.push([...q.p,2.43]);
    for(const q of plan.wings)if(marks.every(v=>near(v,q.p)>4.214))marks.push([...q.p,1.76]);
    L.marks.push(...marks);
    m.sway=sway;m.pk(0);L.grottoData=plan;
    report.total=(m.w.length-start)/3;
    return plan;
  }
  function dyn(m,L,o){
    const eye=o.eye,plan=L.grottoData;
    if(!eye||!plan)return;
    const t=Number.isFinite(o.t)?o.t:0;
    // 初见地层时生态时钟可能尚未补齐。只在字段缺少时补默认值，保留水涸时的零流量。
    const live=o.eco,eco=live&&live.food!=null&&live.cover!=null&&live.flow!=null&&live.wet!=null&&
      live.glow!=null&&live.shelter!=null&&live.bloom!=null&&live.fauna!=null?live:
      {food:live?.food??.71,cover:live?.cover??.38,flow:live?.flow??.647,wet:live?.wet??.79,
        glow:live?.glow??.54,shelter:live?.shelter??.46,bloom:live?.bloom??.667,fauna:live?.fauna??.61,
        humus:live?.humus,channel:live?.channel};
    for(const w of plan.work)if(near(w.p,eye)<32) movingWork(m,L,w,eco,o.work,t);
    // 所有活物共享当前一份水文，远处只留下静态栖息痕迹。
    const sway=m.sway;
    m.sway=0;m.pk(0);
    for(const q of plan.lairs){
      if(q.j!==0&&rnd(q.s,7)>.367+.633*eco.fauna)continue;
      const d=near(q.p,eye);
      if(d<17.17)shrimp(m,q,t,o.player,eco,d<9.716);
    }
    let n=0;
    for(const q of plan.drips){
      const p=q.p;
      if(near(p,eye)>26||n++>=8)continue;
      const ht=p[2]-q.z,fall=Math.sqrt(max(.001,2*.45*ht/(9.81*K)));
      const dur=fall+2.691-1.796*eco.flow,f=frac(t/dur+q.s*.114)*dur;
      if(f<fall){
        const h=f/fall;
        dew(m,point(p,0,0,-ht*h*h),.038,.094*(1+.87*h),'#afc7be',M.flat,5);
      }else if(f-fall<.871){
        const u=(f-fall)/.871,r=.034+.704*u;
        const local=[p[0],p[1],q.z+.028];
        wake(m,local,r,(1-u)*(.441+.559*eco.wet),q.s+t);
        if(u<.35)dew(m,point(local,0,0,.183*sin(u*PI/.35)),.026,.136,'#aac4b7',M.flat,4);
      }
    }
    n=0;
    for(const q of plan.lights){
      if(near(q.p,eye)>25.71||n++>=18)continue;
      const f=.25+.75*eco.glow,v=.51+.4*cos(q.s+t*.616)+.081*cos(q.s*24+t*1.31);
      dew(m,q.p,.055+.031*v*f,.136+.039*v,tint('#ade4dc',.654+.391*v*f),M.glow,4);
    }
    for(const q of plan.beds){
      if(near(q.p,eye)>12.43)continue;
      for(let j=0;j<3;j++){
        const s=q.s*4+j,k=frac(t*.182+.271*s),r=.024*sin(PI*k)*(.51+.49*eco.bloom);
        const p=point(q.p,cos(s*7.71)+.131*sin(t+s),sin(s*7.71)+.163*cos(.19*t+s),.568+2.156*k);
        if(r>.006)dew(m,p,r,r*K,'#e5c57f',M.glow,4);
      }
    }
    moths(m,L,plan,o,t,eco);
    m.sway=sway;m.pk(0);
  }
  P.DEPTH_GROTTO={build,dyn,aim};
  (P.geometryModules||={}).depthGrotto=loadDepthGrotto;
})();
