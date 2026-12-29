// 纵谷内壁、泥沙、破顶和石道从角色脚下的三角网生成。不同层只在同一个物理门槛相接。
(function loadDepthRelief(){
  'use strict';
  const P=window.PP,D=P.DEPTH_LAND,{MAT:M,hex}=P.g3;
  const {rnd,ease,clamp,mix,K,PI,TAU}=D,{sin,cos,abs,min,max,floor,hypot,sqrt}=Math;
  const rgb=c=>typeof c==='string'?hex(c):c;
  const tone=(c,x)=>rgb(c).map(a=>clamp(a*x));
  const tint=(a,b,t)=>{const c=rgb(b);return rgb(a).map((x,i)=>mix(x,c[i],t))};
  const normal=(x,y,z)=>{const k=1/(hypot(x,y,z)||1);return [x*k,y*k,z*k]};
  const V=(p,a,r,h=0)=>[p[0]+cos(a)*r,p[1]+sin(a)*r,p[2]+h];
  // 只在同一次造景里为云沼壁肩保留母岩的法线与色彩，不把临时采样塞进工作线程传输包。
  const rimPalette=new WeakMap(),mistEdges=new WeakMap();
  function cliffTint(ribs,index){
    const strip=rimPalette.get(ribs);if(!strip)return;
    const n=2*(index/3),a=strip[n],c=strip[n+1],u=2/1023;
    return {n:[(a&1023)*u-1,((a>>10)&1023)*u-1,(a>>20)*u-1],
            c:[(c&1023)/1023,((c>>10)&1023)/1023,(c>>20)/1023]};
  }
  const rock=[
    ['#574d42','#7e755c','#bd9767','#564f47','#786958','#b8b2a4','#ac9584','#424341'],
    ['#625149','#8a766b','#c9ac8c','#4d464b','#8b7264','#b9b3a9','#9d7f6c','#544c55'],
    ['#484355','#645963','#ae9588','#424456','#645c6c','#989ca6','#767284','#433c49'],
    ['#514548','#81716c','#ad8a69','#534347','#80675a','#a8937c','#af855d','#46414b'],
    ['#6d5943','#b19a68','#ddc28f','#6f5850','#9c8271','#c3b9a4','#ad9f89','#4a4c45'],
    ['#655951','#877966','#bdab8b','#645858','#87767a','#b7bda9','#9e877b','#464744'],
    ['#414348','#7e6055','#c69266','#443943','#766257','#e4c69c','#885649','#45404a'],
    ['#424254','#665773','#9b879f','#423f59','#67677a','#c2ccd5','#777a8d','#343049']
  ].map(a=>a.map(rgb));
  function rocklet(m,p,r,h,a,seed,base='#7d7468',wet=false){
    const long=.58+rnd(seed,3)*.47,ca=cos(a),sa=sin(a),n=5+floor(rnd(seed,6)*3);
    const c=rgb(base),c0=tone(c,.789),c1=tone(c,1.168);
    const center=V(p,a+.24,r*.175,h);
    const ring=(j,s)=>{
      const t=j*TAU/n,rot=t+s*.081;
      const b=r*(.78+.285*rnd(j,seed))*(s?.47+.215*rnd(seed+6,j):1),x=b*cos(rot),y=b*sin(rot)*long;
      const q=[p[0]+x*ca-y*sa+s*r*.16,p[1]+y*ca+x*sa,p[2]+h*(s?.53+rnd(j+7,seed)*.45:-.56)];
      q.n=normal(x*ca-y*sa,y*ca+x*sa,r*(s?.867:.018));return q;
    };
    const sw=m.sway;m.sway=wet?-994:-995;
    let b=ring(0,0),u=ring(0,1);
    for(let j=1;j<=n;j++){
      const k=j%n,d=ring(k,0),v=ring(k,1);
      m.triN(b,d,v,b.n,d.n,v.n,c0,c0,c,M.rock);
      m.triN(b,v,u,b.n,v.n,u.n,c0,c,c,M.rock);
      m.triN(u,v,center,u.n,v.n,normal(.037,-.061,.9974),c,c,c1,M.rock);
      b=d;u=v;
    }
    m.sway=sw;
  }
  // 回流岩阶。岸上的赤褐碎石和水下磨圆的青灰砾石来自同一层砂页岩。
  // 将原来小路上的三排直壁省成一圈不等厚的钝肩，空出的面留给浅水中的小砾。
  function rillGravel(m,L,p,r,h,a,key,base,track){
    const sample=(u,v)=>L.raw.sample(L.raw.elev,u,v,p[2]);
    const dx=cos(a),dy=sin(a),f=rnd(key,45),roll=rnd(key+21,972),s=V(p,a,.131*r);
    const ground=sample(...s),stage=L.water(p[0],p[1]);
    let tide=stage??ground,trail=stage==null?0:1;
    if(stage==null)for(const sheet of L.sheets){
      const gap=hypot((p[0]-sheet.x)/sheet.rx,(p[1]-sheet.y)/sheet.ry)-1;
      const proximity=(1-ease(.016,1.463,gap*min(sheet.rx,sheet.ry)))*(1-ease(.384,1.569,abs(ground-sheet.z)));
      if(proximity>trail){trail=proximity;tide=sheet.z;}
    }
    const wet=trail*(1-ease(.037,.814,ground-tide));
    const radius=r*(.847+.138*roll);
    const long=.436+.369*f+.103*wet,height=min(.266,r*.876,max(.352*r,h*.789))*(.983-.236*wet);
    const broad=track||r>.128,small=r<.074;
    const round=wet>.227,n=round?(broad?8+floor(3*roll):small?6:8):
      broad?7+floor(2*roll)+(r>.217?1:0):small?5:7;
    const crown=broad?(r>.193?4:3):1;
    const pigment=tint('#785b40','#627256',clamp(.764*rnd(key,118)+.371*wet));
    const oxide=tint(pigment,'#b19972',.136+.431*rnd(key+3,73)**3);
    const quartz=tint(base,oxide,.647+.264*wet);
    const slopeX=(sample(s[0]-radius,s[1])-sample(s[0]+radius,s[1]))/(2*radius*K);
    const slopeY=(sample(s[0],s[1]-radius)-sample(s[0],s[1]+radius))/(2*radius*K);
    function at(i,top){
      const u=top?crown:n,t=(i+.078*sin(i*5.631+key))*TAU/u;
      const cx=cos(t),sy=sin(t),drift=top?.153*(2*f-1):0;
      const taper=top?(crown===1?0:.377+.154*roll):1;
      const rho=taper*(.968+.079*sin(2*t+.083*key)+.049*sin(3*t+.31*key));
      const x=radius*(rho*cx+drift),y=radius*long*sy*rho*(.878+.186*roll+.114*cx);
      const v=[p[0]+x*dx-y*dy,p[1]+x*dy+y*dx];
      const up=top?.94+.06*sin(2*t+key):-.239-.131*rnd(key,i+3);
      const bed=L.ground(...v);if(bed==null)return null;
      v[2]=bed+height*up;
      const bevel=top?(crown===1?0:.213+.093*f):1.218+.376*roll;
      const norm=normal(slopeX+bevel*(dx*cx-dy*sy/long),slopeY+bevel*(dy*cx+dx*sy/long),1.);
      const stain=trail*(1.-ease(-.023,.351,v[2]-tide));
      const rim=top?.989+.153*f+.061*sy:.609+.129*roll;
      const streak=top&&i===1&&roll>.721?.182+.227*f:.043;
      const c=tone(tint(quartz,'#c5ac7d',streak),rim*(1.-stain*.259));
      return {p:v,n:norm,c};
    }
    const foot=Array.from({length:n},(_,j)=>at(j,false));
    const cap=Array.from({length:crown},(_,j)=>at(j,true));
    // 两岸投影偶尔相邻，实际在上下两条石道。砾石不可跨层连成细长石锥。
    const span=.243+3.45*radius;
    if(foot.some(v=>!v||abs(ground-v.p[2])>span)||cap.some(v=>!v||abs(ground-v.p[2])>span))return;
    const tri=(x,y,z)=>m.triN(x.p,y.p,z.p,x.n,y.n,z.n,x.c,y.c,z.c,M.rock);
    const old=m.sway;
    m.sway=wet>.313?-994:-995;
    if(crown===1){
      for(let i=0;i<n;i++)tri(foot[i],foot[(i+1)%n],cap[0]);
    }else{
      let i=0,j=0;
      while(i<n||j<crown){
        const e=foot[i%n],q=cap[j%crown];
        if((i+.5)*crown<=(j+.5)*n){i++;tri(e,foot[i%n],q);}
        else{j++;tri(e,cap[j%crown],q);}
      }
      for(let j=2;j<crown;j++)tri(cap[0],cap[j-1],cap[j]);
    }
    m.sway=old;
  }
  // 小于掌心的砾石从土面起伏。背水侧低，向水的圆肩偏心，石脚逐点埋入原网格。
  // 保留崩塌块、石径、植物根部的承重岩轮廓。细屑不生成地下侧面。
  function shingle(m,L,p,r,h,a,seed,base,wet){
    if(L.index===3)return rillGravel(m,L,p,r,h,a,seed,base,false);
    const f=rnd(seed+33,491),width=.464+.396*f;
    const ca=cos(a),sa=sin(a),n=r<.098?5:6;
    const rise=min(r*1.08,max(r*.423,h*.912));
    const foot=(x,y)=>L.raw.sample(L.raw.elev,x,y,p[2]);
    const head=V(p,a,r*(.127-.338*f));
    head[2]=foot(...head)+rise;
    const center=normal(.073*ca,.073*sa,1);
    const c=rgb(base),edge=tone(c,wet?.669:.751),light=tone(c,1.096+.096*f);
    const rim=j=>{
      const t=TAU*j/n,span=r*(.76+.328*rnd(j+5,seed));
      const x=span*cos(t),y=span*sin(t)*width;
      const q=[p[0]+x*ca-y*sa,p[1]+x*sa+y*ca];
      q[2]=foot(...q)-rise*(.186+.169*rnd(j,seed+12));
      q.n=normal(ca*cos(t)-sa*sin(t),sa*cos(t)+ca*sin(t),.693);
      return q;
    };
    const sw=m.sway;m.sway=wet?-994:-995;
    let b=rim(0),start=b;
    for(let j=1;j<=n;j++){
      const d=j===n?start:rim(j);
      m.triN(b,d,head,b.n,d.n,center,edge,edge,light,M.rock);
      b=d;
    }
    m.sway=sw;
  }
  // 琥珀庭和梯野是浅承窝，星潮窟上端是井口。内圈按舱身与护灯的实测外径留量，
  // 外圈沿岸坡落到真实地面。井中水位略高于篮底，凸起的挡水边要高过水面。
  function wellBorder(m,L,hub,upper){
    const [x,y,z]=hub,N=48,bronze=upper?'#706054':'#574d45',edge=upper?'#526263':'#625342';
    const radii=upper?[2.213,2.317,2.413,2.721,3.09,3.363,3.711,3.987,4.272,4.573,4.783,4.958]:
      [2.213,2.317,2.409,2.738,2.969,3.187,3.487];
    const panel=i=>{
      const a=i*TAU/N,dx=cos(a),dy=sin(a);
      return radii.map((r,j)=>{
        const u=x+r*dx,v=y+r*dy,grade=(L.ground(u,v)??z)-z;
        const worn=j<3?.016:.005+.017*rnd(i,j);
        const lift=upper?D.wellPad(r,grade):mix(0,grade,ease(2.9,3.342,r));
        return [u,v,z+lift+(j===radii.length-1?-.077:worn)];
      });
    };
    let last=panel(0);
    for(let i=1;i<=N;i++){
      const row=panel(i%N);
      const stone=tone(upper?'#62716b':'#725c49',.846+.232*rnd(i,72)+.094*cos(.444*i));
      for(let j=1;j<radii.length;j++){
        const metal=j<=2||j===4;
        const color=metal?j===2?edge:tone(bronze,.83+.22*rnd(i,j)):stone;
        m.quad(last[j-1],last[j],row[j],row[j-1],color,metal?M.metal:M.rock);
      }
      const lip=([u,v])=>[u,v,z-(upper?1.537:.873)];
      const root=([u,v])=>[x+(u-x)*1.321,y+(v-y)*1.321,z-(upper?2.643:.91)];
      m.quad(last[0],row[0],lip(row[0]),lip(last[0]),edge,M.metal);
      m.quad(lip(last[0]),lip(row[0]),root(row[0]),root(last[0]),tone(stone,.818),M.rock);
      if(i%4===1){
        const q=V(hub,i*TAU/N,2.359,upper?.337:-.015);
        m.cyl(...q,q[2]+.069,.055,.035,bronze,M.metal,6);
      }
      last=row;
    }
    if(!upper)m.cyl(x,y,z-1.021,z-.732,2.976,2.976,'#554b40',M.rock,N);
  }
  // 水线远处偶有滴水，真正成片的岩生植物只长在泉壁与沟槽。水平、标高共同限制湿度。
  function seep(L,x,y,z){
    let d=2;
    for(const w of L.sheets){
      const h=abs(w.z-z);
      if(h>10.1||abs(x-w.x)>w.rx*2||abs(y-w.y)>w.ry*2)continue;
      d=min(d,hypot((x-w.x)/w.rx,(y-w.y)/w.ry)+h*.069);
    }
    return 1-ease(.88,1.875,d);
  }
  // 狭长羽轴两侧的卷叶交错萌发。根端与石面共点，逐片接回羽轴，不用漂浮的贴花或风摆平面。
  // 叶柄、叶腹和末端各有一对外缘。与旧菱片同为四面，轮廓用沿叶轴的真椭圆裁切。
  // 中线两端仍落在枝上和指定叶尖，与 picking、提前深度和倒影使用同一套坐标。
  function lamina(m,root,left,spine,right,tip,low,light,wind=2){
    const bend=[right[0]-left[0],right[1]-left[1],(right[2]-left[2])/K];
    const [x,y,z]=bend,b=normal(x,y,z);
    const d0=rgb(low),d1=rgb(light);
    let last;
    for(let i=0;i<3;i++){
      const q=i===0?root:i===2?tip:spine,v=i===2?spine:root,w=i===0?spine:tip;
      const dx=w[0]-v[0],dy=w[1]-v[1],dz=(w[2]-v[2])/K;
      const n=normal(dy*z-dz*y,dz*x-dx*z,dx*y-dy*x),dir=n[2]<0?-1:1;
      const curve=i===0?.581:i===1?1.169:.703,k=i===0?0:i===1?121:255;
      const row=[-1,1].map(s=>{
        const puff=i===1?(s===1?right:left)[2]-q[2]:s*K*z*.5;
        const p=[q[0]+x*s*.5*curve,q[1]+y*s*.5*curve,q[2]+puff*curve];
        const norm=normal(...n.map((a,j)=>a*dir+b[j]*s*(i===1?.381:.216)));
        const c=tone(tint(d0,d1,i===1?.613:i*.5),1+s*(i===1?.077:.031));
        const uv=2097152+3*65536+Math.round(wind*i*.5)*262144+256*k+128+127*s;
        return {p,norm,c,uv};
      });
      if(last){
        for(const [a,b,d] of [[last[0],last[1],row[1]],[last[0],row[1],row[0]]]){
          m.triN(a.p,b.p,d.p,a.norm,b.norm,d.norm,a.c,b.c,d.c,M.leaf);
          const t=m.w.length-3;
          m.w[t]=a.uv;m.w[t+1]=b.uv;m.w[t+2]=d.uv;
        }
      }
      last=row;
    }
  }
  function rockFern(m,p,a,r,seed,hanging,stone=false){
    const saved=m.sway;m.sway=0;
    const fresh=tint('#45604a','#83954f',.137+.643*rnd(seed,67));
    const base=tint('#2e3f34',fresh,.21);
    // 蕨根沿裂缝斜展，几枚匙状苔叶贴住背阴一侧。近水叶新，外缘有卷曲干叶。
    const n=hanging?5:3;
    const lay=(v,d,h)=>V(V(p,a+PI*.5,r*d),a,r*v,r*h);
    for(let i=0;i<7;i++){
      const u=i*TAU/7+.244*seed;
      const d=.094+.093*rnd(i+95,seed),l=.084+.086*rnd(i,seed+91);
      const cup=(t,w,z)=>{
        const x=d*(t*cos(u)+w*sin(u)),y=l*(t*sin(u)-w*cos(u));
        return stone?lay(y,x,z+.038):lay(z+.029,x,1.887*y+.452*x);
      };
      const left=cup(.766,.438,.05),right=cup(.766,-.395,.039);
      const tip=cup(.986,0,.037),bud=cup(.544,0,.084);
      const shade=tint(base,'#899353',.208+.462*rnd(seed+19,i));
      lamina(m,p,left,bud,right,tip,base,shade,0);
    }
    for(let j=0;j<n;j++){
      const dry=rnd(seed+3,j)>.876;
      const c=dry?'#937447':fresh;
      const fan=j/(n-1)-.5;
      const dir=a+(stone?4.218:2.39)*fan+.217*sin(seed+j);
      const size=r*(.647+.458*rnd(j,seed));
      const spread=size*(.278+.066*rnd(j,seed+1));
      const down=hanging&&j>0&&j<n-1;
      const side=dir+PI*.5;
      const height=down?-mix(.875,1.619,rnd(j+18,seed))*size:mix(.241,.787,rnd(j+8,seed))*size;
      const point=t=>V(V(p,dir,spread*(t+.212*sin(PI*t)),t*height+size*.206*sin(PI*t)),side,size*(fan*.468*t+.049*sin((3.82+j)*t)));
      let q=p;
      const steps=down?6:3;
      for(let i=1;i<=steps;i++){
        const t=i/steps,end=point(t),w=size*(.019-.013*t);
        const color=tint(base,c,.189+.775*t);
        m.tri(q,V(q,side,w),end,color,M.leaf);
        m.tri(V(q,side,w),V(end,side,w*.867),end,color,M.leaf);
        if(i<steps)for(const s of [-1,1]){
          const width=(.051+.071*sin(t*PI))*s*size*(.79+.28*rnd(i+seed,j+s));
          const q=t+(.411+.12*s)/steps;
          const tip=V(point(q+.33/steps),side,width,.041*s*size);
          const mid=V(V(point(q-.12/steps),side,.66*width),dir,.028*size,.024*size);
          const lip=V(point(t+.82/steps),side,width*.383,.013*size);
          const tooth=V(point(t+.044/steps),side,width*.417,.046*size);
          lamina(m,end,tooth,mid,lip,tip,color,tint(color,c,.727),1);
        }
        q=end;
      }
    }
    m.sway=saved;
  }
  function surface(m,L,slice){
    const {index:k,xmin,ymin,step:ds,nx,ny,seed,raw:{rim,elev,roofH,track}}=L;
    const narrow=k===3,colors=rock[k],moist=k===0||k===2||k===5;
    // 只留施工时需要的几段实面。天窗卷边与岩顶挂根贴到切口本身，避开运行时重算网格。
    const holes=!slice&&narrow?L.rillLips=[]:null;
    const lip=!slice&&(k===1||k===3)?L.windLips=[]:null;
    // 云沼台用的是成形的天窗口沿。裁切后的前后两条棱只参与本地建模。
    const mist=!slice&&k===5?[]:null;
    const half=2*ds*K,grid=new Array(nx*ny);
    const landing=k===2?L.end:k===4||k===6?L.start:null;
    const slit=L.cleft,ca=slit&&cos(slit[4]),sa=slit&&sin(slit[4]);
    function vertex(i){
      if(grid[i])return grid[i];
      const x=xmin+ds*(i%nx),y=ymin+ds*floor(i/nx);
      const z=elev[i],cap=roofH[i],coast=rim[i];
      const j=D.closest(k,x,y,z);
      // 只在门槛上截断地板。门后 2.42 格的插值余量以外再留一条网格对角线。
      // 更远处的另一股山路会绕回门背，不能让平面剖开隔水的完整崖壁。
      const run=j?D.away(j,x,y):20;
      const cut=j&&run>=-2.42-Math.SQRT2*ds&&abs(D.along(j,x,y))<j.radius+5.?run:20;
      const e=sin(x*.56+y*.27+seed)+sin(x*.275-y*.188)+.56*cos(x*1.53-y*.67);
      const worn=1.-ease(.586+.347*e,2.849+.552*e,track[i]);
      const edge=ease(5.,.15,coast);
      const strength=.79+.027*e+.096*cos(.563*x+.192*y)+.128*rnd(i,seed)-edge*.193;
      let col=tone(tint(tint(colors[1],colors[0],.382+.158*e),colors[2],worn*.731),strength+.137*worn);
      let wet=0,bed=-2e3,level=-2e3,thatch=0;
      for(const w of L.sheets){
        if(abs(x-w.x)>w.rx*1.83||abs(y-w.y)>w.ry*1.83)continue;
        const d=hypot((x-w.x)/w.rx,(y-w.y)/w.ry)+.06*sin(.799*x+.377*y)+.04*cos(.423*x-.561*y+.62*seed);
        const water=min(w.z-z,1.482*(1.137-d));
        if(water<=bed)continue;
        wet=ease(-1.641,.167,water);bed=water;level=w.z;
      }
      if(wet>0)col=tint(col,tint(colors[0],colors[5],.397+.132*e),wet*.956);
      // 低洼和有脚印的位置露出干土。草被、嫩芽与附生苔共用低频的水分和坡向，
      // 一片草地能延伸到相邻山脊，不会在每个可操作道具周围画出一圈绿色。
      if(k===4||k===0){
        const forest=k===0;
        const slope=cos(.14*x-.19*y+1.795)*.23+sin(.109*x+.147*y)*.287+.112*e;
        const tr=ease(.581+.205*e,2.47+.298*e,track[i]);
        const path=tint(forest?'#826c54':'#bfa07a',forest?'#65574a':'#947557',clamp(.385-.36*slope+.12*e));
        const straw=forest?tint('#334840','#617148',clamp(.654+slope*.886)):
          tint('#62774b','#afb062',clamp(.336+slope*.912));
        const grove=tint(straw,forest?'#273e3a':'#465d46',max(edge*.79,wet*.803));
        col=tint(path,grove,(.07+.907*tr)*(1-ease(.19,.98,wet)*.157));
        if(wet>0)col=tint(col,forest?'#48473e':'#76684d',wet*.716);
        col=tone(col,(forest?.902:.94)+.028*e+.088*slope-.142*edge+.037*sin(y*.79+x*1.323));
      }
      if(k===6){
        // 较凉的窑灰沉在岩阴，常踩过的赤土挑亮。青灰色深水、赭褐退水线和明亮泉华来自同一口泉。
        const seam=.51*sin(.095*x+.21*y)+.28*cos(.481*x-.313*y)+.119*e;
        const shale=tint('#3a3842','#77615d',clamp(.479+.311*seam+.146*e));
        const baked=tint('#71473a','#af865d',clamp(.561+.34*seam));
        const press=ease(3.977+.543*e+.198*seam,.787+.428*e,track[i]);
        // 混湿带取自泉池的实测高度和盆地边界。热水里的深蓝与凉岸苔斑分开。
        const bank=L.raw.basin[i];
        if(bank){level=L.sheets[bank-1].z;bed=level-z;}
        else if(level> -1900)bed=min(-.013,bed);
        const breath=level< -1900?0:ease(-1.528,-.158,bed);
        const streambed=cos(.256*x-.118*y+seam)*.33+.224*sin(.933*x+.547*y)+.143*e;
        const ledge=ease(.387,1.667,track[i])*(1-press*.61);
        thatch=clamp(.269*ledge+.822*breath+.267*streambed+.146*edge);
        const moss=ease(.357,.819,thatch)*ease(.271,-.063,bed);
        col=tint(shale,baked,press*.761+.223);
        if(wet>0){
          const chalk=tint('#a87e50','#dae1b8',clamp(.512+.336*seam+.142*e));
          const iron=tint('#5f6754','#a96439',clamp(.561+.357*seam));
          const blue=tint('#28474e','#779e8d',clamp(.338+.401*seam+.098*e));
          const rim=tint(iron,chalk,ease(-1.053,-.31,bed)*ease(.159,-.162,bed));
          col=tint(col,tint(rim,blue,ease(-.088,.416+.13*seam,bed)),wet);
        }
        const velvet=tint('#34423c','#69744d',clamp(.457+.293*e+.263*seam));
        col=tint(col,velvet,moss*ease(.414,3.03,track[i])*.643);
        // 坍石下的灰土接着同一层矿物色。用实际岩缘距离决定堆线，遇水和路口退开。
        const fold=.476*cos(x*.38-y*.651+.16*e)+.41*sin(x*.79+y*.293-.128*z)+.21*e;
        const accretion=ease(3.163+fold*1.713,.141,coast)*ease(1.3,4.066,track[i])*(1-wet);
        const fines=tint('#635252','#b99b6d',clamp(.541+.592*fold+.226*streambed));
        col=tint(col,fines,accretion*.851);
        col=tone(col,.862-(.239-.187*accretion)*edge+.183*press+.071*seam+.033*e);
      }
      if(k===5){
        // 已经淹没的网格点由真实水盆给水深，尤其是水盆轮廓转弯处。露岸才沿用潮湿带。
        const pool=L.raw.basin[i],h=pool?L.sheets[pool-1].z:bed>-.481?L.water(x,y):null;
        if(h!=null){bed=h-z;level=h;wet=ease(-1.641,.167,bed);}
        else bed=min(0,bed);
        // 苔泥上有人来往的地方泛深褐色，淹水的沙床透出灰绿，莎草根垫只在退水线上延伸。
        const bump=.432*cos(.214*x-.153*y)+.367*sin(.117*x+.422*y)+.083*e;
        const width=.71+.571*bump+.266*sin(.193*x+.286*y)+.139*e;
        const growth=thatch=ease(max(.184,.589*width),max(1.51,1.583+width),track[i]);
        const drift=tint('#695247','#967750',clamp(.551+.177*e-.378*bump));
        const turf=tint('#384e40','#96975b',clamp(.56+.482*bump-edge*.271));
        col=tint(drift,turf,growth*(.839+.161*cos(.601*x+.487*y)));
        if(wet>0){
          const peat=tint('#3d4a42','#726445',clamp(.56+.381*bump));
          const clay=tint('#406052','#c3a878',clamp(.439+.151*e-.294*bump));
          col=tint(col,tint(peat,clay,ease(-.144,.745,bed)),wet);
        }
        col=tone(col,.864+.103*bump+.062*e-.124*edge);
      }
      const n=normal(elev[i-1]-elev[i+1],elev[i-nx]-elev[i+nx],half);
      const b=normal(roofH[i+1]-roofH[i-1],roofH[i+nx]-roofH[i-nx],-half);
      const h=normal(rim[i+1]-rim[i-1],rim[i+nx]-rim[i-nx],0);
      let vent=2;
      for(const t of L.eyes)vent=min(vent,hypot((x-t[0])/t[2],(y-t[1])/t[3])-1+.076*e);
      if(slit&&cut>4.07){
        const u=x-slit[0],v=y-slit[1],a=u*ca+v*sa,b=v*ca-u*sa;
        // 开窗沿两组节理延展到原有的崖壁，避免在两扇天窗间留下悬空的窄条。
        const notch=hypot(a/slit[2],(b+1.373*sin(a*.431))/slit[3])-.995+.049*e+.048*sin(.582*a-.313*b);
        vent=min(vent,notch);
        if(k===5){
          // 两道裂隙在岩鞍上方相邻，窗边一旦超出实壁顶线，就会从地面看到一线假天光。
          // 沿鞍部收回较大的窗，将切口下缘重新接在成片的实岩上。
          const saddle=ease(1.,.252,hypot((u+4.83)/8.79,(v-21.917)/6.21));
          vent+=.217*saddle;
        }
      }
      if(k===4&&cut>4.07)vent=min(vent,(2.459+1.216*e+3.09*cos(.112*x-.147*y)-coast)*.178);
      if(k===0&&cut>4.07)vent=min(vent,(8.612+1.279*e+3.28*sin(.132*x-.147*y)-coast)*.217);
      // 井筒和林窗是不同的入口，井筒沿引索抵达地面，中间没有拦在头顶的岩板。
      const shaft=k===4||k===6?hypot(x-L.start.u,y-L.start.v)-6.636:100;
      const hatch=landing?hypot(x-landing.u,y-landing.v)-2.774:100;
      const shade=tone(tint(colors[3],colors[4],clamp(.458+.243*e)),.682+.268*ease(1,.126,vent));
      const stream=[x,y,level];
      return grid[i]={node:i,q:[x,y,z],c:col,w:bed,thatch,stream,n,p:[x,y,cap],b,h,r:coast,cut,vent,shaft,hatch,shade};
    }
    function crossing(a,b,t){
      const blend=(l,r)=>[mix(l[0],r[0],t),mix(l[1],r[1],t),mix(l[2],r[2],t)];
      return {q:blend(a.q,b.q),c:blend(a.c,b.c),n:normal(...blend(a.n,b.n)),p:blend(a.p,b.p),b:normal(...blend(a.b,b.b)),
        h:normal(...blend(a.h,b.h)),r:mix(a.r,b.r,t),cut:mix(a.cut,b.cut,t),w:mix(a.w,b.w,t),thatch:mix(a.thatch,b.thatch,t),stream:[mix(a.q[0],b.q[0],t),mix(a.q[1],b.q[1],t),a.w>0?a.stream[2]:b.stream[2]],
        vent:mix(a.vent,b.vent,t),shaft:mix(a.shaft,b.shaft,t),hatch:mix(a.hatch,b.hatch,t),shade:blend(a.shade,b.shade)};
    }
    // 天窗把岩顶切开后，薄面若不与任何真实崖顶连通，就不应留在空中。
    // 沿当前层实际取用的三角形邻接关系查到岩壁截线，既不封天窗，也不把孤片垂接到地上。
    const ribs=k===4||k===0||k===5?new Uint8Array(grid.length):null;
    const near=[-1,1,-nx,nx,-nx-1,nx+1];
    function rooted(list){
      if(!ribs)return true;
      let start;
      for(const v of list){
        if(v.vent<0||v.shaft<0)continue;
        if(v.r<=1e-6||v.cut<=1e-6)return true;
        start=v.node;
      }
      if(start==null)return true;
      if(ribs[start])return ribs[start]===2;
      const q=[start];
      ribs[start]=1;
      let attached=false;
      for(let i=0;i<q.length;i++){
        const s=q[i],a=vertex(s);
        for(const d of near){
          const n=s+d;
          if(ribs[n]===1)continue;
          if(ribs[n]===2){attached=true;break;}
          const b=vertex(n);
          if(b.r<=0){
            const t=a.r/(a.r-b.r);
            if(mix(a.vent,b.vent,t)>=0&&mix(a.shaft,b.shaft,t)>=0&&mix(a.cut,b.cut,t)>=0){attached=true;break;}
          }else if(b.vent>=0&&b.shaft>=0&&b.cut>=0){
            ribs[n]=1;q.push(n);
          }
        }
        if(attached)break;
      }
      if(attached)for(const n of q)ribs[n]=2;
      return attached;
    }
    function clipped(list,key,lip){
      if(!list.length||list.every(a=>a[key]>=0))return list;
      if(list.every(a=>a[key]<0))return [];
      let a=list.at(-1),hit;
      const arr=[];
      for(const b of list){
        if((a[key]<0)!==(b[key]<0)){
          const p=crossing(a,b,a[key]/(a[key]-b[key]));
          if(lip&&hit)lip(hit,p);
          arr.push(p);hit=p;
        }
        if(b[key]>=0)arr.push(b);
        a=b;
      }
      return arr;
    }
    const tiers=narrow?[0,.061,.109,.183,.252,.339,.391,.447,.513,.629,.688,.742,.782,.852,.912,.957,1]:[0,.103,.218,.449,.527,.701,.918,1];
    // 相机只需要每条岩唇的两个横断面。沿用同一组三角顶点，不复制整层的渲染网格。
    // 按四格见方建稀疏索引；每次只测从角色到机位之间经过的列。
    const verts=[],bands=tiers.length,row=6*bands,tile=4;
    const tintBand=k===5||k===4||k===0?[]:null;
    const pack=(r,g,b)=>floor(clamp(r)*1023+.5)|(floor(clamp(g)*1023+.5)<<10)|(floor(clamp(b)*1023+.5)<<20);
    function finishWalls(){
      const points=new Float32Array(verts),nx=Math.ceil(L.nx*ds/tile)+2,ny=Math.ceil(L.ny*ds/tile)+2;
      const bins=[],offsets=new Uint32Array(nx*ny+1),ox=L.xmin-tile,oy=L.ymin-tile;
      for(let i=0;i<points.length;i+=row){
        let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
        for(let j=i;j<i+row;j+=3){
          const x=points[j],y=points[j+1];x0=min(x0,x);x1=max(x1,x);y0=min(y0,y);y1=max(y1,y);
        }
        for(let y=max(0,floor((y0-oy)/tile));y<=min(ny-1,floor((y1-oy)/tile));y++)
          for(let x=max(0,floor((x0-ox)/tile));x<=min(nx-1,floor((x1-ox)/tile));x++)
            (bins[y*nx+x]||=[]).push(i/row);
      }
      for(let i=0;i<nx*ny;i++)offsets[i+1]=offsets[i]+(bins[i]?.length||0);
      const refs=points.length/row<65536?new Uint16Array(offsets[nx*ny]):new Uint32Array(offsets[nx*ny]);
      for(let i=0;i<nx*ny;i++)if(bins[i])refs.set(bins[i],offsets[i]);
      L.wallRibs={points,refs,offsets,row,nx,ny,ox,oy,tile,caps:[]};
      if(tintBand)rimPalette.set(L.wallRibs,new Uint32Array(tintBand));
      if(mist)mistEdges.set(L.wallRibs,mist);
    }
    function cliff(a,b){
      const dx=b.q[0]-a.q[0],dy=b.q[1]-a.q[1];
      // 切线掠过网格角时也要补上两条崖棱间的窄面。千分之一格的空隙在远景仍会漏出底色。
      if(dx*dx+dy*dy<1e-18)return;
      const along=p=>{
        const [x,y,z]=p.q,top=p.p[2],n=p.h;
        const turn=.138*x+.034*y+PI,blade=sin(.633*x-.456*y+k*.386);
        const hinge=ease(.151,2.128,p.cut);
        const cutback=(narrow?.417:1)*hinge;
        const damp=k===5?seep(L,x,y,z)*hinge:0;
        // 侧壁会掠过斜坡和浅水。沿内法线和两肩取高位落脚面，算进原地起跳最大约 3.43 的上升量。
        // 按本截面的下端判断可否内探，避免跨越数格的斜三角从上一行倒插到人物脸前。
        let bed=z,prev=z;
        for(const [d,s] of [[.614,0],[1.987,0],[1.247,-1.603],[1.247,1.603]]){
          const u=x+d*n[0]-s*n[1],v=y+d*n[1]+s*n[0],g=L.ground(u,v);
          if(g!=null)bed=max(bed,g,(L.water(u,v)??g)-4.36);
        }
        const back=ease(.312,.664,-L.edge(x-.852*n[0],y-.852*n[1]));
        // 原墙脚的跳跃检查只到约两格。静旋渊上层结壳还能多伸近两格，
        // 岩台斜缘的高岸或水面可能在同一条棱的侧方。给整个上段取同一条净空线。
        let shelfBed=bed;
        if(k===7&&hinge>.413&&top-bed>21.8){
          // 急转处相邻两端可各自有净空，中间的壁面却会横穿高岸。用原始网格
          // 的单元角检查崖根高差，墙外无落脚面的顶点同样参与，不把空值当作没有坡度。
          const u=floor((x-xmin)/ds+.5),v=floor((y-ymin)/ds+.5);
          let lower=z,upper=z;
          for(let j=max(0,v-1);j<=min(ny-1,v+1);j++)for(let i=max(0,u-1);i<=min(nx-1,u+1);i++){
            const h=elev[j*nx+i];
            lower=min(lower,h);upper=max(upper,h);
          }
          shelfBed=max(shelfBed,upper+max(0,upper-lower-4.281)*3.68);
          for(const d of [.82,1.97,3.03,4.034])for(const s of [-2.03,-.987,0,.987,2.03]){
            const u=x+d*n[0]-s*n[1],v=y+d*n[1]+s*n[0],g=L.ground(u,v);
            if(g!=null)shelfBed=max(shelfBed,g,(L.water(u,v)??g)-4.36);
          }
        }
        let thermal=.0;
        if(k===6&&hinge>.0)for(const w of L.sheets){
          const d=hypot((x-w.x)/w.rx,(y-w.y)/w.ry);
          const reach=ease(2.261,.787,d)*ease(10.7,2.484,abs(w.z-z));
          thermal=max(thermal,reach);
        }
        const section=tiers.map((f,i)=>{
          const s=sin(f*PI),chip=sin(.418*y+.794*x+15.627*f+seed)+.467*cos(.49*y-1.485*x+3.697*f);
          const lip=min(clamp((f-.211)*6.),ease(11.935,14.677,prev-bed));
          let incise=cutback*s*((.226*chip+.275*blade+.84*sin(6.*PI*f+turn)+.531)*lip-(1.-lip)*.685*back);
          // 凹角的平均法线偶尔指向另一个可走谷口。保留原来的岩脚，不把负退让变成正凸出。
          if(narrow){
            // 下段是冲刷掉的软层，斜向的硬层仅在超过起跳高度后探出岩肩。
            // 横向连续的脊线随地层倾角改变，每一根岩棱同时充当相机和附生植物的实面。
            const fold=sin(.127*y-.282*x+f*8.257)+.62*cos(.265*x+.218*y+f*1.713);
            const core=.638+.235*blade+.286*chip+.446*fold+.38*cos(f*PI*9.43+turn);
            const sill=clamp((top-bed-14.62)/11.6)*(.539+.461*lip);
            incise+=s*hinge*((1.233+.991*core)*lip*sill
              -(.714+.375*blade+.235*chip+.317*cos(f*27.23+turn))*(1.-lip)*back);
          }
          // 云沼台的湿壁。雨水沿竖向的节理冲掉软层，在其上留一圈有倾角的硬岩肩。
          // 只有已高于两侧站地和跳跃范围的同一排实体断面可以向路探出。两端门边退平。
          if(k===5&&lip>.015&&i+1<tiers.length&&hinge>.35){
            const run=sin(.173*x+.219*y+.37*sin(.41*y))+.47*sin(.73*x-.497*y);
            const raised=ease(-.597,.914,run+.417*cos(.081*x-.119*y+turn*.317));
            const apron=ease(.284,.718,sin(f*10.41+.681*blade+turn*.27)+.21*chip);
            const allowance=clamp((top-bed-18.447)/17.59)*hinge*lip;
            const r=incise+allowance*(.234+(.489+1.863*raised)*apron+.338*chip+.29*blade);
            const u=x+n[0]*r,v=y+n[1]*r;
            const h=L.ground(u,v);
            if(h!=null&&L.edge(u,v)>.129&&prev-h>11.935&&L.clear(u,v)>3.29)
              incise=mix(incise,min(r,3.267),ease(11.935,17.75,prev-h));
          }
          // 老窑所在的溶洞。横向碳酸盐硬肩截住矿粉，随地层倾角起伏，不按台阶等分洞高。
          // 只把头顶以上的实壁顶点放出来。夹层、门旁和横穿的路在同一限界内退开。
          if(k===6&&lip>.021&&i+1<tiers.length&&hinge>.524){
            const height=top-bed,fold=.191*x+.277*y+.437*sin(.519*x-.216*y);
            const strike=.516*prev+.171*x-.296*y+.713*chip+.711*blade;
            const bulge=ease(-.842,.596,sin(fold)+.233*cos(.417*x+.341*y));
            const cutoff=ease(-.517,.624,cos(strike)+.431*sin(.471*strike-.219*y));
            const thrust=lip*s*hinge*ease(21.3,37.8,height)*(.237+bulge*2.231)*(.163+.997*cutoff);
            const r=min(2.936,incise+thrust),u=x+n[0]*r,v=y+n[1]*r;
            const base=L.ground(u,v);
            if(r>incise&&base!=null&&L.edge(u,v)>.137&&prev-base>11.935&&L.clear(u,v)>3.871)
              incise=mix(incise,r,ease(11.935,17.621,prev-base));
          }
          // 深部暗河的两次高水位在硬质夹层下方掏空石壁。只有高过跳跃、
          // 让开支路与门的断面能探出。原壁脚、出入口和顶面缝保留原位。
          if(k===7&&prev-shelfBed>13.428&&lip>.01&&hinge>.413&&i+1<tiers.length){
            const angle=.613*x-.204*y+.279*cos(.338*x+.259*y);
            const rib=ease(-.937,.693,sin(.224*x+.343*y)+.38*sin(angle)+.143*blade);
            const erode=cos(.252*prev+.169*x-.086*y+.416*sin(angle)+.212*chip);
            const brow=ease(-.613,.856,erode+.323*cos(f*17.641+.997*blade));
            const block=ease(21.8,36.4,top-bed)*hinge*lip*ease(13.428,19.554,prev-shelfBed);
            const weight=block*(.216+rib*2.874)*(.143+.966*brow+.124*chip);
            const r=min(3.818,incise+weight),u=x+n[0]*r,v=y+n[1]*r;
            const at=L.ground(u,v),base=at==null?null:max(shelfBed,at,(L.water(u,v)??at)-4.36);
            if(r>incise&&base!=null&&prev-base>11.935&&L.edge(u,v)>.074&&L.clear(u,v)>3.461)
              incise=mix(incise,r,ease(11.935,16.631,prev-base));
          }
          if(incise<0&&L.edge(x+n[0]*incise,y+n[1]*incise)>-.029*abs(incise))incise=0;
          const dz=s*cutback*((narrow?1.278:.907)*blade+(narrow?.382:.262)*chip);
          prev=mix(z,top,f)+dz;
          const pt=[x+n[0]*incise,y+n[1]*incise,prev];
          const shift=clamp(.399+.165*chip+.323*cos(f*16.22+turn));
          const col=tint(colors[3],colors[6],shift);
          const light=.767+.211*s+.066*chip+(.041*blade)+(.064*lip);
          let levelColor=moist?tint(col,colors[7],(1.-ease(.036,.548,f))*.645):col;
          if(narrow){
            const grain=clamp(.573+.199*blade+.178*chip+.246*cos(f*29.52+turn));
            const iron=tint('#514131','#a48660',grain);
            const dark=tint('#253c41','#77837b',grain);
            const stain=clamp(.22+.751*ease(25.,-22.,x)+.118*chip-.167*blade);
            levelColor=tint(iron,dark,stain);
          }
          if(k===5){
            const channel=.74*sin(.437*x-.211*y+.369*chip)+.46*sin(.333*x+.643*y+.61*blade);
            const rise=ease(.268,.794,f);
            const grey=tint('#304445','#93806b',clamp(.39+.27*blade+.157*chip+.26*rise));
            const rain=tint('#253a3b','#48604a',.261+.298*lip+.294*rise);
            const crush=tint(grey,rain,ease(.058,1.061,channel+.18*cos(f*9.56+turn)));
            levelColor=tint(levelColor,crush,hinge*.819);
          }
          if(k===6&&f<.717){
            // 泉华自温泉盆地的同一侧熏上岩肩。旧灰沾在排水口下沿，越过湿线露出紫灰色的母岩。
            const depth=prev-z,brine=.479*cos(1.47*x-.577*y)+.39*sin(.271*x-.188*y+f*.697);
            const curl=.412+.137*blade+.286*brine+.135*chip;
            const soot=tint('#44373d','#99816a',clamp(curl));
            const iron=tint('#464452','#c28457',ease(.147,.637,brine+.238*blade));
            const mineral=tint('#4a5745','#c5b079',clamp(.327+.43*brine+.211*chip));
            const flank=tint(iron,mineral,thermal);
            const plume=ease(.6,7.241,depth)*ease(19.887,4.527,depth-.864*brine);
            const dirt=tint(soot,flank,.84*plume);
            levelColor=tint(levelColor,dirt,(.54+.198*brine)*hinge*ease(22.63,3.,depth));
            // 接土面沿水平地层延伸，向石壁上溅的范围随同一段沉积而变。
            const dust=ease(6.238+brine*2.086,.03,depth)*hinge*ease(-.289,-1.393,p.w);
            levelColor=tint(levelColor,tone(p.c,1.024/max(.584,light)),.972*dust);
          }
          if(k===7&&i>0&&i+1<tiers.length){
            const rise=pt[2]-z,sediment=.361*x-.287*y+.188*pt[2]+.617*chip;
            const spring=ease(-.43,.881,cos(.173*x+.261*y)+.371*blade+.24*sin(sediment));
            const heel=ease(18.1,3.41,rise),reef=ease(.116,2.864,incise);
            const stain=tint('#243146','#436271',spring);
            const crust=tint('#66585b','#91a1a1',spring);
            const face=tint(stain,crust,clamp(.112+reef*.396+.215*sin(sediment)+.143*chip-.177*heel));
            levelColor=tint(levelColor,face,hinge*.586);
          }
          if(damp>.001){
            const depth=mix(z,top,f)-z,runoff=sin(1.61*x+.78*y+chip*.36);
            const band=clamp(.346+.274*runoff+.169*blade+.389*cos(depth*.691+.879*blade));
            const peat=tint('#38463b','#6c724a',band);
            levelColor=tint(levelColor,peat,(.164+.754*band)*damp*(1-ease(3.27,19.41,depth)));
          }
          return {pt,n,c:tone(levelColor,light)};
        });
        // 每道崖纹曾按同一高度上的余弦亮暗交替，直立墙也像一排等距阶梯。
        // 取墙面上、下两点的真实切线，水平方向沿本截面平均法线，坡肩保留原有尖转。
        for(let i=0;i<section.length;i++){
          const a=section[max(0,i-1)].pt,b=section[min(bands-1,i+1)].pt,t=section[i];
          const dz=(b[2]-a[2])/K,tilt=-(b[0]-a[0])*n[0]-(b[1]-a[1])*n[1];
          const lean=min(.716,max(-.716,tilt/max(.326,dz)));
          const blade=.116*cos(.576*y-.374*x+.109*t.pt[2])+.041*sin(.735*t.pt[0]+.148*t.pt[2]);
          t.n=normal(n[0]+blade*n[1],n[1]-blade*n[0],.826*lean);
        }
        return section;
      };
      const f=along(a),g=along(b);
      for(let i=0;i<bands;i++){
        verts.push(...f[i].pt,...g[i].pt);
        if(tintBand)for(const p of [f[i],g[i]]){
          const [x,y,z]=p.n;
          tintBand.push(pack(.5+.5*x,.5+.5*y,.5+.5*z),pack(...p.c));
        }
      }
      for(let j=1;j<f.length;j++){
        const l=f[j-1],r=g[j-1],u=g[j],v=f[j];
        m.triN(l.pt,r.pt,u.pt,l.n,r.n,u.n,l.c,r.c,u.c,M.rock);
        m.triN(l.pt,u.pt,v.pt,l.n,u.n,v.n,l.c,u.c,v.c,M.rock);
      }
    }
    function ceiling(a,b,c){
      if(k===3&&lip&&a.cut>10&&a.r>1.433&&a.r<5.644&&a.p[2]-a.q[2]>19.3){
        lip.push([a.p,b.p,c.p]);
      }
      m.sway=-992;
      m.triN(c.p,b.p,a.p,c.b,b.b,a.b,c.shade,b.shade,a.shade,M.rock);
    }
    const up=[0,0,1];
    function film(a,b,c){
      // 红色通道储存地表距水面的厚度，蓝色通道储存所在水盆的冷暖差异。
      // 在片元内按实际厚度做底色与折射，不在岸线套一圈统一的亮边。
      const tintAt=p=>[min(1,max(0,p.w)/16),.34+.436*rnd(seed,k),k===5?.262:k===2?.908:k===7?.976:k===4?.453:.621];
      m.sway=-996;
      m.triN(a.stream,b.stream,c.stream,up,up,up,tintAt(a),tintAt(b),tintAt(c),M.lake);
    }
    function fan(q,fn){for(let j=2;j<q.length;j++)fn(q[0],q[j-1],q[j])}
    // 莎草根毡的疏密和泥滩的淹没高度沿原网格插值。两项各 8 位，门边仍用原土色渐变。
    const sediment=p=>262144+Math.round(p.thatch*255)+256*Math.round(255*clamp((p.w+1.6)/2.6));
    function soil(a,b,c){
      if(narrow&&a.cut>7.31&&b.cut>7.31&&c.cut>7.31){
        // 只在原三角中点取样附着处的反射与阴影，保持与行走网格共面。
        const mid=(x,y)=>x.map((v,i)=>(v+y[i])*.5);
        const at=(s,t)=>({q:mid(s.q,t.q),c:mid(s.c,t.c),n:mid(s.n,t.n)});
        const tile=(x,y,z)=>m.triN(x.q,y.q,z.q,x.n,y.n,z.n,x.c,y.c,z.c,M.soil);
        const u=at(a,b),v=at(b,c),w=at(c,a);
        tile(a,u,w);tile(u,b,v);tile(w,v,c);tile(u,v,w);
        return;
      }
      m.triN(a.q,b.q,c.q,a.n,b.n,c.n,a.c,b.c,c.c,k===4||k===0?M.grass:M.soil);
      if(k===5||k===6){
        const n=m.w.length;
        m.w[n-3]=sediment(a);m.w[n-2]=sediment(b);m.w[n-1]=sediment(c);
      }
    }
    function triangle(i,j,l,mask){
      if(max(rim[i],rim[j],rim[l])<=0)return;
      m.sway=-995;
      const q=clipped(clipped([vertex(i),vertex(j),vertex(l)],'cut'),'r',cliff);
      if(q.length<3)return;
      const pad=clipped(q,'hatch',(a,b)=>{
        const stone=p=>[p.q[0],p.q[1],landing.z-(k===2?4.147:.961)];
        const board=p=>[p.q[0],p.q[1],landing.z-.062];
        m.quad(stone(a),stone(b),board(b),board(a),'#68594c',M.rock);
      });
      if(mask&1)fan(pad,soil);
      const pond=L.raw.basin[i]||L.raw.basin[j]||L.raw.basin[l];
      if(mask&1&&pond&&pad.length){
        const z=L.sheets[pond-1].z;
        const basin=pad.map(p=>({...p,w:z-p.q[2],stream:[p.q[0],p.q[1],z]}));
        fan(clipped(basin,'w'),film);
      }
      m.sway=-995;
      if(mask&2&&rooted(q))fan(clipped(clipped(q,'vent',(a,b)=>{
        const lift=p=>{
          const [x,y,z]=p.p;
          const crack=slit?sin(.326*x-.478*y)+.47*cos(.71*x+.389*y)+.214*sin(x*2.731-.337*y):0;
          if(narrow){
            // 裂隙顺顶面的溶沟一直通到外面的近地草根，外圈向上收口。
            // 不能直接拿朝向走道的侧壁法线，天窗另一边会翻出一排尖板。
            const [a,b,w,h]=L.eyes[x>0?0:1];
            const ledge=.866+.143*sin(.781*x+.429*y);
            return [a+(x-a)*ledge,b+(y-b)*ledge,z+7.174+1.69*sin(.838*x)+1.41*cos(1.214*y)];
          }
          let span=.673+.219*crack,rise=5.633+.974*sin(x)+2.328*crack;
          if(k===4||k===0){
            // 高处的缺口与外壁相接时，能承托顶缘的深度会归零。
            // 原先几厘米的残边也向上翻五六格，远看就是一块悬空薄板。
            const mass=ease(.259,5.157,p.r),wind=sin(.341*x+.197*y)+.53*sin(.684*y-.306*x);
            rise=mix(.131,rise,mass)+.481*wind*mass*(1.-mass);
            span*=mass*.991+.009;
          }
          if(k===5){
            // 云沼台的天窗沿背斜高起，迎风侧露出成组高肩，背侧留一片低口通天。
            const fold=.219*x+.147*y,fore=sin(.242*x-.178*y+.483*cos(.242*y));
            const ramp=ease(-.427,.92,fore+.511*sin(fold)+.273*cos(.398*x+.181*y));
            const crag=.469*cos(.537*x-.259*y)+.411*sin(.487*x+.377*y);
            span*=.834+.918*ramp;
            rise=2.313+1.481*crack+1.271*sin(fold)+1.479*crag+10.384*ramp;
            rise=max(1.43,rise);
            // 东口和西井之间的岩桥，里侧肩高，外侧旧河床缓降。
            // 原口沿沿折叠处突然上抬，斜看近似竖着的一片顶壳。
            const shoulder=slit&&ease(.0,1.,1.856-hypot((x-slit[0]+26.78)/4.17,(y-slit[1]+4.71)/6.93));
            if(shoulder>0){
              const back=sin(.684*x+.343*y+.278*sin(.926*y));
              const spine=ease(195.412,201.89,y+.339*cos(1.368*x+.481*y));
              const shoulderZ=3.287+5.619*spine+.861*back+.567*crag;
              rise=mix(rise,shoulderZ,.93*shoulder);
              span*=1.+shoulder*(.787+.268*back);
            }
          }
          // 坡面很陡时，天窗外缘即使比切口高，也可能伸进邻格的可见天空。
          // 只收窄受影响的岩沿，不抬高山体。镜头贴近顶面仰望时应能看见整条下缘。
          let ledge=span;
          if(slit)for(const f of [.125,.333,.666,1]){
            const g=L.roof(x-p.h[0]*span*f,y-p.h[1]*span*f);
            if(g!=null&&g>z)ledge=min(ledge,span*f*max(0,rise-.746)/(g-z));
          }
          return [x-p.h[0]*ledge,y-p.h[1]*ledge,z+rise];
        };
        const B=lift(b),A=lift(a);
        if(holes)holes.push([a.p,b.p,B,A]);
        if(k===1&&lip)lip.push([a.p,b.p,B,A]);
        if(mist)mist.push([a.p,b.p,B,A]);
        // 断面下沿保留顶板背阴色，外缘露出浅色石英和细薄风化层。
        const upper=p=>{
          const [x,y,z]=p,v=tone(tint(colors[4],colors[6],.624),.903+.224*sin(.391*x-.725*y));
          if(k!==5)return v;
          const lush=ease(-1.,.744,sin(.184*x-.116*y)+.414*cos(.636*x+.249*y)+.294*sin(.91*x-.219*y));
          return tint(v,tint('#b0a874','#455741',lush),.567+.139*sin(.41*x+.394*z));
        };
        const x=b.p[0]-a.p[0],y=b.p[1]-a.p[1],z=(b.p[2]-a.p[2])/K;
        const u=A[0]-a.p[0],v=A[1]-a.p[1],w=(A[2]-a.p[2])/K;
        const n=normal(y*w-z*v,z*u-x*w,x*v-y*u);
        const c=upper(A),d=upper(B);
        if(k===5&&slit){
          // 天窗向暖湿的一侧吃水最深，受滴水剥落的一排石唇须与底板和上缘共边。
          // 旧切口不改位置。两端石面仍用整条边相接，不留 T 形接缝。
          const west=p=>clamp(1.894-hypot((p[0]-slit[0]+26.78)/3.96,(p[1]-slit[1]+4.71)/5.47));
          const rain=p=>max(west(p),clamp(1.72-hypot((p[0]-slit[0]+5.04)/6.68,(p[1]-slit[1]+23.16)/4.41)));
          if(rain(a.p)>0||rain(b.p)>0){
            const band=(p,l,bot,top)=>{
              const [x,y,z]=p,back=west(p)>0,v=rain(p),s=.797+.263*sin(x*1.152-y*.303)+.129*cos(3.69*x-.785*y);
              const rows=[[p,normal(-.096,.223,-1),bot]];
              const lip=(depth,slip,rake,fill,hue)=>{
                const h=v*slip*s,pt=[mix(x,l[0],depth)+(back?.521*h:0),mix(y,l[1],depth)+(back?-.093:1.)*h,mix(z,l[2],depth)];
                const col=tint(tint(bot,top,depth),hue,v*fill);
                rows.push([pt,normal(back?1:.18*cos(.912*x),back?-.266+.283*cos(.85*y):1,rake),tone(col,.919+.084*s)]);
              };
              if(v>0){
                lip(.072,.84,-.813,.255,'#606c4f');
                lip(.247,1.207,.066,.413,'#889167');
                lip(.433,.773,.622,.133,'#9eab80');
              }
              rows.push([l,normal(back?.813:-.17,back?-.127:.965,.286),top]);
              return rows;
            };
            const left=band(a.p,A,a.shade,c),right=band(b.p,B,b.shade,d);
            const join=(f,g,h)=>m.triN(f[0],g[0],h[0],f[1],g[1],h[1],f[2],g[2],h[2],M.rock);
            for(let i=1;i<Math.max(left.length,right.length);i++){
              if(right[i])join(left.length===2?left[0]:left[i-1],right[i-1],right[i]);
              if(left[i]&&left.length>2)join(left[i-1],right[i]||right[1],left[i]);
            }
            if(left.length===2)join(left[0],right.at(-1),left[1]);
            return;
          }
        }
        m.triN(a.p,b.p,B,n,n,n,a.shade,b.shade,d,M.rock);
        m.triN(a.p,B,A,n,n,n,a.shade,d,c,M.rock);
      }),'shaft'),ceiling);
    }
    // 隔门的小块远景走同一条裁切路径。它只供观察，绝不替换真身的岩壁碰撞。
    const left=slice?max(1,floor((slice.x-slice.r-xmin)/ds)):1;
    const top=slice?max(1,floor((slice.y-slice.r-ymin)/ds)):1;
    const right=slice?min(nx-2,1+floor((slice.x+slice.r-xmin)/ds)):nx-2;
    const bottom=slice?min(ny-2,1+floor((slice.y+slice.r-ymin)/ds)):ny-2;
    for(let j=top;j<bottom;j++)for(let i=left;i<right;i++){
      if(slice){
        const x=xmin+(i+.5)*ds,y=ymin+(j+.5)*ds;
        if(D.away(slice.door,x,y)>ds||!slice.mask[j*nx+i])continue;
        if((x-slice.x)**2+(y-slice.y)**2>(slice.r+ds)**2)continue;
      }
      const k=j*nx+i;
      const mask=slice?slice.mask[k]:7;
      triangle(k,k+1,k+1+nx,mask);triangle(k,k+1+nx,k+nx,mask);
    }
    if(!slice)finishWalls();m.sway=0;
    if(landing&&!slice)wellBorder(m,L,[landing.u,landing.v,landing.z],k===2);
  }
  function outside(L,x,y,quiet){
    if(quiet&&L.pins.some(p=>p.kind==='work'&&hypot(x-p.u,y-p.v)<4.85))return true;
    return min(hypot(L.start.u-x,L.start.v-y),hypot(L.end.u-x,L.end.v-y))<(quiet?7.34:3.45)
      ||L.doors.some(j=>abs(j.z-L.raw.sample(L.raw.elev,x,y,999))<23&&D.away(j,x,y)<1.94);
  }
  // 高于一人肩膀的崩石有张开的基脚、受水蚀的肩部和偏向一侧的断面。
  // 仍使用原来的岩心、可站范围和顶点，长在顶部的苔丛不会因改了轮廓而悬空。
  function fallenStone(m,L,p,r,h,a,k,c,wet){
    const shelf=L.index===5,falls=L.index===3;
    const saved=m.sway,n=shelf?10:6,b=V(p,a+.24,r*.175,h-.727);
    m.sway=wet?-994:-995;
    const warm=tint(c,rock[L.index][3],.39),dull=tint(warm,rock[L.index][6],.253);
    const stretch=.806+.189*rnd(k,332),turn=.293+.138*rnd(36,k);
    const damp=shelf?seep(L,...p):0;
    const band=(i,j)=>{
      const dark=rnd(i,k),f=.164*sin(i*3.571+k),t=TAU*(i+.163*dark)/n+turn*[0,.438,1][j];
      const x=cos(t),y=stretch*sin(t),r0=r*(.918+.079*rnd(i,k+1))*[.988,.953,.694+.14*f][j];
      const dx=r0*x+(j?j*.053*r:0),dy=r0*y;
      const u=p[0]+dx*cos(a)-dy*sin(a),v=p[1]+dy*cos(a)+dx*sin(a);
      const level=[0,.341+.131*x+.057*y+f*.477,.786+.085*x+.043*y+f*.306][j];
      const z=j?p[2]+level*(h-.727):min(p[2]-.911,(L.ground(u,v)??p[2])-.367);
      const light=(j===0?.534:j===1?.786:.977)+.183*dark-.042*y;
      let col=tone(j===2?warm:dull,light),dir;
      if(falls){
        // 树荫下的深色崩石和泉口是同一层母岩。棱肩保留较亮的新鲜片理，渗水沿贴地一侧生苔。
        const damp=.54+.41*sin(.114*k+1.234*t)+.151*f;
        const host=tint('#26323b','#56635f',.337+.416*j/2+.123*y);
        const film=tint(host,'#819269',clamp(.081+.271*damp+.124*(j===1)));
        col=tint(col,tone(film,.569+.437*light),.834);
        dir=normal(x*cos(a)-y*sin(a),x*sin(a)+y*cos(a),[.044,.288,.849][j]);
      }
      if(shelf){
        const coat=.15+.85*ease(-.7,.63,sin(3.715*x+1.38*y+.216*k));
        col=tint(col,tone(j===0?'#394036':'#69734d',light),clamp((.178+.746*damp)*coat));
        dir=normal(x*cos(a)-y*sin(a),x*sin(a)+y*cos(a),[.061,.237,.87][j]);
      }
      return {p:[u,v,z],c:col,dir};
    };
    const emit=(a,b,c,light)=>{
      const dx=b.p[0]-a.p[0],dy=b.p[1]-a.p[1],dz=(b.p[2]-a.p[2])/K;
      const ex=c.p[0]-a.p[0],ey=c.p[1]-a.p[1],ez=(c.p[2]-a.p[2])/K;
      const n=normal(dy*ez-dz*ey,dz*ex-dx*ez,dx*ey-dy*ex);
      const shade=v=>shelf||falls?normal(...tint(n,v.dir,shelf?.747:.676)):n;
      if(shelf||falls)light=mix(1,light,.431);
      m.triN(a.p,b.p,c.p,shade(a),shade(b),shade(c),tone(a.c,light),tone(b.c,light),tone(c.c,light),M.rock);
    };
    const bridge=(lo,hi)=>{
      for(let i=0;i<n;i++){
        const k=(i+1)%n,s=.839+.141*abs(sin(a+i*2.186));
        emit(lo[i],lo[k],hi[k],s);
        emit(lo[i],hi[k],hi[i],s+.071*cos(a*1.66+i));
      }
    };
    let lower;
    for(let j=0;j<3;j++){
      const row=Array.from({length:n},(_,i)=>band(i,j));
      if(shelf&&j===2){
        // 岩肩薄层沿节理崩去一角，背水面留浅色石纹，迎水面苔色积在低处。
        const lip=lower.map((q,i)=>{
          const t=.417+.149*cos(i*TAU/n+k)+.107*rnd(i,k),pt=tint(q.p,row[i].p,t);
          const crumb=.128*cos(i*TAU/n*2+k)+.023;
          const dir=normal(q.dir[0],q.dir[1],.373+crumb);
          pt[0]+=.64*r*crumb*dir[0];pt[1]+=.64*r*crumb*dir[1];
          const dry=tint(q.c,'#968772',.317+.291*cos(i*2.442+k));
          return {p:pt,c:tint(dry,dull,damp*.512),dir};
        });
        bridge(lower,lip);
        lower=lip;
      }
      if(lower)bridge(lower,row);
      lower=row;
    }
    const cap={p:b,c:shelf?tint(warm,'#667247',.209+.542*damp):falls?tint(warm,'#72836e',.715):tone(warm,1.081),dir:[0,0,1]};
    for(let i=0;i<n;i++)emit(lower[i],lower[(i+1)%n],cap,.923+.103*sin(1.127*i));
    if(shelf&&damp>.131&&!D.inBerth(L,p[0],p[1],r+.68)){
      // 贴崖一侧会被岩壁贯穿，优先取朝向空地的两片石肩。
      const score=q=>L.edge(q.p[0],q.p[1]);
      const i=lower.reduce((best,q,j)=>score(q)>score(lower[best])?j:best,0);
      for(let j=0;j<(damp>.217?2:1);j++){
        const t=(i+2*j)%n;
        const root=tint(b,tint(lower[t].p,lower[(t+1)%n].p,.697),.886);
        if(L.edge(root[0],root[1])<.075)continue;
        rockFern(m,root,a+t*TAU/n,(.632+.435*damp)*r,k+j,false,true);
      }
    }
    m.sway=saved;
  }
  // 从已完成的实面取羽蕨基点。滞水夹层比光滑岩脊更密，成簇后留出大块露岩。
  function cliffFerns(m,L){
    const {points:p,row}=L.wallRibs;
    const at=i=>[p[i],p[i+1],p[i+2]];
    for(let i=0;i<p.length;i+=row){
      const x=p[i],y=p[i+1],z=p[i+2],dx=p[i+3]-x,dy=p[i+4]-y;
      const d=hypot(dx,dy),seed=13.272*x-17.332*y;
      if(d<.315||D.inBerth(L,x,y,1.17)||L.clear(x,y)<1.735)continue;
      const damp=seep(L,x,y,z);
      const patch=clamp(.524+.311*sin(.735*x+.326*y)+.427*cos(.53*y-.147*x));
      if(rnd(seed,11)>min(1,d)*(.071+(patch*.91+.23)*damp))continue;
      const nx=-dy/d,ny=dx/d;
      const side=L.edge(x+nx*.235,y+ny*.235)>L.edge(x-nx*.235,y-ny*.235)?1:-1;
      const a=Math.atan2(ny*side,nx*side);
      const hanging=rnd(seed,2)<.611;
      const layer=hanging?2:0;
      const q=i+layer*6;
      // 截面四边形的左上角和右下角不共面，沿绘制时同一条对角线做三角插值。
      const t=.112+.741*rnd(seed,14),r=.068+.801*rnd(seed,9);
      const base=at(q),tip=at(q+9),corner=at(t>r?q+6:q+3);
      const root=base.map((v,j)=>v*(1-max(t,r))+corner[j]*abs(t-r)+tip[j]*min(t,r));
      const wet=L.water(root[0],root[1]);
      if(wet!=null&&root[2]<wet-.178)continue;
      const size=hanging?min(2.031,(root[2]-z-.95)*.426):.52+.416*damp;
      if(size<.412)continue;
      if(L.index===5&&hanging){
        // 只让附生蕨长在托得住根系的湿裂口上。苔带沿实际岩层的三条棱铺开，底部压进一小束根须。
        const bruise=tint('#34463b','#5b6d44',patch*.466+.21*damp);
        const outward=d=>V(root,a,d);
        const host=(q,t)=>q.map((v,k)=>mix(root[k],v,t));
        const stem=outward(.056),crown=outward(.163);
        const anchor=[host(base,.478),host(tip,.546),host(corner,.478)];
        const normal0=normal(cos(a),sin(a),-.046),old=m.sway;
        m.sway=-995;
        for(let j=0;j<3;j++){
          const f=anchor[j],g=anchor[(j+1)%3];
          m.triN(f,g,crown,normal0,normal0,normal0,tone(bruise,1.076),tone(bruise,.947),tone(bruise,.736),M.rock);
        }
        m.sway=old;
        rockFern(m,stem,a,size*(.836+.224*rnd(seed,6)),seed,hanging);
      }else rockFern(m,root,a,size*(.727+.269*rnd(seed,6)),seed,hanging);
    }
  }
  // 路边岩屑不承担地形。大于脚背的崩塌块立在岩壁内侧，登记实际阻挡半径。
  function scree(m,L){
    const colors=rock[L.index],grain=L.seed*17;
    const near=L.index===3;
    L.banks=[];
    if(L.index===5)cliffFerns(m,L);
    for(let i=0;i<(near?1527:4036);i++){
      const a=rnd(grain+9,i),b=rnd(i,grain+5);
      const x=L.xmin+a*(L.nx-1)*L.step,y=L.ymin+b*(L.ny-1)*L.step,z=L.ground(x,y);
      if(z==null)continue;
      const edge=L.edge(x,y),track=L.clear(x,y);
      if(track<.37||edge<.167||outside(L,x,y,true))continue;
      const g=rnd(i+2,grain+5),p=rnd(i+17,grain),h=rnd(i,grain+25);
      const ang=TAU*p;
      const rock=edge<1.758&&track>3.9&&g>.57&&z+13.<L.roof(x,y);
      if(!rock&&edge>5.21&&track>3.142&&p<.827)continue;
      const width=rock?.742+.886*h:track>1.98&&edge<3.84?.18+.408*g:.081+.167*g;
      const height=rock?1.815+5.792*p:(width*.873+.07)*(.24+.566*p);
      const wet=L.water(x,y)!=null;
      const color=tone(tint(colors[3],wet?colors[5]:colors[4],.311+.684*p),.791+h*.372);
      const mark=m.p.length;
      if(rock&&(height>1.614*K*width||L.index===5||near)){
        // 云沼台浅岸有大片潮湿泥炭。崩块露出的灰褐岩肩埋回坡面，抑制光滑锥尖的紫白高光。
        const cap=L.index===5?tint(color,wet?'#636656':'#70634c',.623):color;
        fallenStone(m,L,[x,y,z],width,height,ang,i,cap,wet);
      }
      else if(!rock&&width<.325)shingle(m,L,[x,y,z],width,height,ang,i,color,wet);
      else rocklet(m,[x,y,z-(rock?.727:.032)],width,height,ang,i,color,wet);
      if(rock){
        // 同一块石的两侧可能相差整层台阶。圈占只沿原半径延伸到实际石脚，不封掉与低岸间的架空通道。
        let bottom=z-1;
        for(let j=mark+2;j<m.p.length;j+=3)bottom=min(bottom,m.p[j]);
        L.banks.push({u:x,v:y,r:width*.925,z:bottom,h:z+height-bottom});
        L.wallRibs.caps.push(x,y,min(bottom,z-.727-.56*height),z-.727+height,width*1.127);
        if(L.index===0){
          const spot=V([x,y,z-.751],ang+.24,width*.175,height*.981);
          P.BOTANY.thicket(m,spot,.4+.711*g,i,hex('#424831'),hex('#a0af65'),6,.518);
        }
      }
      if((i%4===0||wet)&&!rock)for(let k=1;k<3;k++){
        const q=V([x,y,z],ang+.726*k,(1.+.343*k)*width);
        q[2]=L.ground(q[0],q[1]);if(q[2]==null)continue;
        shingle(m,L,q,width*(.526-.133*k),height*(.35+.07*k),ang+k,i+k,tone(color,.897+k*.151),wet);
      }
    }
    L.solids.push(...L.banks);
  }
  // 水蚀滩上的层状页岩和冲积砾。沿水流同向沉积，但不按网格或步道排队。
  // 所有支点都从同一片三角网取样，石肩不能越出游动带，也不在工位和门槛上生成。
  function alluvium(m,L){
    const k=L.index,fen=k===5,opal=k===2,abyss=k===7;
    if(!(fen||opal||abyss||k===3))return;
    const seed=L.seed*23+796,step=fen?.824:.669;
    const pale=fen?'#c9a782':opal?'#b6b691':k===3?'#b2996c':'#aaa5a8';
    const mud=fen?'#675341':opal?'#615754':k===3?'#62492e':'#554559';
    const slate=fen?'#898373':opal?'#728079':k===3?'#6b7654':'#756b83';
    const sw=m.sway;
    for(let index=0;index<L.sheets.length;index++){
      const w=L.sheets[index],s=seed+277*index;
      let j=0;
      for(let y=w.y-w.ry;y<w.y+w.ry;y+=step)for(let x=w.x-w.rx;x<w.x+w.rx;x+=step){
        const id=s+17771*(j++),u=x+step*rnd(id,73),v=y+step*rnd(id+92,11);
        const z=L.ground(u,v);
        if(z==null||L.edge(u,v)<.417||L.water(u,v)!==w.z)continue;
        const d=w.z-z;
        if(d>4.86||outside(L,u,v,false))continue;
        const track=L.clear(u,v);
        if(track<.338)continue;
        const a=sin(.663*u+.441*v+.4*k),b=cos(.815*v-1.168*u+1.511*a);
        const strata=.478+.315*a+.259*b+.167*sin(u*2.17+v*1.26);
        const toe=ease(.48,1.59,d)*ease(.83,2.762,track);
        // 碎砾聚成一缕一缕浅滩，旧岩层的断面偏向坡下，给中间留出细砂。
        const chance=(.066+.575*clamp(strata)+.19*toe)*(fen?.48:.695);
        if(rnd(id,66)>chance)continue;
        const left=L.ground(u-.231,v),right=L.ground(u+.231,v);
        const down=L.ground(u,v-.231),up=L.ground(u,v+.231);
        if(left==null||right==null||down==null||up==null)continue;
        const dx=right-left,dy=up-down,sl=hypot(dx,dy)/(.462*K);
        if(sl>1.94)continue;
        const l=rnd(id,10),phase=rnd(id,8),ang=sl>.194?Math.atan2(dy,dx)+PI*.49+.927*(phase-.5):.677+.7*b+phase*.833;
        const t=rnd(id,17),chip=toe>.32&&sl<1.337&&t>.626;
        const width=chip?.235+.229*l:.065+(.166+.063*toe)*l*l;
        const pigment=tint(tint(mud,slate,clamp(.527+.633*b)),pale,.025+.445*phase**3);
        const c=tone(pigment,.797+.406*rnd(id,67));
        const point=[u,v,z];
        shingle(m,L,point,width,width*(.44+.332*phase),ang,id,c,true);
        if(t<.64)continue;
        // 细小的崩屑在主石背后沉降，离深水渐远。
        for(let n=1;n<=(chip?2:1);n++){
          const q=V(point,ang+1.57+1.357*(rnd(id,n+47)-.5),width*(.837+.566*n));
          const depth=L.ground(q[0],q[1]);if(depth==null||abs(depth-z)>.966||L.clear(q[0],q[1])<.186)continue;
          q[2]=depth;
          const r=width*(.61-.116*n);
          shingle(m,L,q,r,r*.666,ang-.44+.916*rnd(id,n),id+19*n,tone(c,.834+.37*rnd(id,n+6)),true);
        }
      }
    }
    m.sway=sw;
  }
  // 岩阶沿线没有路牌墙。旧篾灯带遮雨铜帽，出雾的地方安在立木上，干地嵌在矮石上。
  // 明暗两面都有切出箭羽的薄木片，前往云沼台的一头始终指向下一处弯道。
  function rillLamp(m,L,p,a,b,i,preview){
    const [x,y,z]=p,key=1361+i*41,ao=rnd(i,46);
    const water=L.water(x,y),raised=water!=null||i%4===2||i%7===3;
    const stem=P.CITY.rootLine,old=m.sway;
    const h=(water??z)+(raised?2.227+.636*ao:.891+.463*ao);
    const foot=V([x,y,h],b,.094-.159*ao),front=a+(ao-.5)*.11;
    const iron='#443938',brass='#6f5846',wood='#70482d',grain='#80573b';
    const mist=water!=null||i>10;
    const wick=mist?'#ffc572':'#ffda85',inlet=mist?'#cf8c50':'#e9a653';
    if(!preview){
      const stop={u:x,v:y,r:.32,z:z-.37,h:h-z+1.44};
      L.solids.push(stop);L.banks.push(stop);
      L.wallRibs.caps.push(x,y,z-.332,h+1.24,.426);
    }
    m.sway=-995;
    rocklet(m,p,raised?.431:.573,raised?.572:h-z+.039,a,key,raised?'#67594b':'#756553');
    if(raised){
      const ankle=V([x,y,h-(h-z)*.64],a,.087);
      stem(m,[[x,y,z-.061],ankle,foot],.111,.072,wood,M.bark,7);
      stem(m,[V(ankle,a+.984,.051,.06),V(foot,a,.29,-.161)],.068,.031,grain,M.bark,5);
      for(let j=0;j<3;j++){
        const u=j*.053+(h-z)*.64*.036;
        const f=V(ankle,a,-.008*j,.033);
        m.cyl(f[0],f[1],f[2]+u,f[2]+u+.053,.116,.112,j===1?'#745434':'#9f713c',M.bark,7);
      }
    }
    // 底托收蜡，铜帽用压边遮住灯纸。纸沿透光而不把整块轮廓画得过白。
    const disk=(u,v,r,d,c,t=M.metal)=>m.cyl(foot[0],foot[1],h+u,h+v,r,d,c,t,8);
    const tip=V(foot,front,.464,-.014),back=V(foot,front,-.367,-.013);
    stem(m,[back,tip],.082,.078,grain,M.bark,5);
    const q=V(foot,front,.398,-.031);
    for(const side of [-1,1]){
      const r=V(q,front,.193,-.173),s=V(r,front,.262,.174),v=V(r,front,0,.386);
      const f=u=>V(u,b,side*.045);
      m.tri(f(q),f(r),f(s),grain,M.plank).tri(f(q),f(s),f(v),grain,M.plank);
      m.tri(V(q,b,side*.048),V(s,b,side*.048),V(v,b,side*.048),inlet,M.glow);
    }
    disk(-.071,.047,.136,.245,iron);disk(.047,.119,.245,.173,brass);
    disk(.119,.425,.149,.183,inlet,M.glow);disk(.425,.76,.183,.137,wick,M.glow);
    for(let j=0;j<4;j++){
      const d=front+PI*.5*j+PI*.25;
      stem(m,[V(foot,d,.161,.089),V(foot,d,.196,.426),V(foot,d,.16,.803)],.019,.023,iron,M.metal,4);
    }
    disk(.405,.441,.194,.194,wood);disk(.756,.811,.289,.296,iron);
    disk(.811,.856,.295,.24,brass);disk(.856,1.072,.24,.041,iron);
    disk(1.058,1.122,.054,.052,brass);
    m.sway=old;
    L.marks.push([foot[0],foot[1],h+.473,raised?2.77:1.954]);
  }
  // 灯脚从沿路拾来的石块上端开榫，背面留原木色。湿地用铜皮包低角度的檐，
  // 风口压低盖缘，窑市换烧陶和暖玻璃。提灯下的刻叶木签双面可辨，尖头沿下行方向。
  function wayLight(m,L,p,a,i,slice){
    const k=L.index,[x,y,z]=p,wet=L.water(x,y),high=(wet??z)+.29+1.797;
    // 地图、雾中的亮点和门内预览沿用同一处灯芯。离地高度以岸床或水面为准。
    const s=V(V([x,y,high],a,.057),a-.08,-.143,.291),save=m.sway;
    const seeping=k===5||k===0,deep=k===2||k===7,bare=k===1,kiln=k===6;
    const key=L.seed+i*19,wear=rnd(key,23);
    const stone=rock[k][1],low=tint(stone,'#384138',wet!=null?.436:.236);
    // 廊外雨蚀的铜皮在下缘积暗青，干燥风口用油铁，窑旁的罩顶残留窑烟。
    const plate=bare?'#594c42':seeping?'#435f56':kiln?'#754a3e':deep?'#495460':'#685849';
    const trim=tint(kiln?'#634638':seeping?'#607066':deep?'#687475':'#6a5441',plate,wear*.316);
    const beam=tint(deep?'#594950':'#674532',stone,.168+.271*wear),hinge=tint(plate,'#241f21',.505);
    const pane=deep?(k===2?'#a1dec4':'#accebe'):seeping?'#efc478':kiln?'#ebb661':'#ffd384';
    const n=k===2?5:6,turn=PI/n+.179*(wear-.5),ca=cos(a),sa=sin(a);
    const at=(u,v,h)=>[s[0]+ca*u-sa*v,s[1]+sa*u+ca*v,s[2]+h];
    const lo=bare?-.279:-.317,hi=bare?.121:kiln?.16:.194;
    const peak=at(0,0,hi+(seeping?.427:kiln?.408:.356));
    // 罩顶侧脊折向上方，接缝下的绿锈到边缘变为旧铜色。灯框从底盘榫位一直通到上沿。
    const cap=seeping?.236:bare?.192:.223;
    const points=[];
    let depth=0;
    for(let j=0;j<n;j++){
      const b=a+turn+j*TAU/n,d=rnd(j+39,key),edge=V(p,b+.143*d,.224+.068*d);
      edge[2]=(L.ground(...edge)??z)-.132;
      depth=min(depth,edge[2]-z);
      const foot=V(p,b+.078*rnd(key,j),.112+.073*rnd(key,j),.467+.146*d);
      const post=V(s,b,.079,-.477),cup=V(s,b,.176,lo),lip=V(s,b,.143,hi);
      const roof=V(s,b,cap,hi+.082+(j===i%n?.029:0));
      // 框料共用同一圈节点。玻璃夹在两道窄框之间，不靠交叠薄片悬在外面。
      const ferrule=V(p,b,.105+.014*d,.719+.093*d);
      points.push({edge,foot,ferrule,post,cup,lip,roof,d});
    }
    const paneFace=(p,q,r,s,color,kind)=>{
      m.tri(p,q,r,color,kind).gardenUV(3,[-1,0,0],[1,0,0],[1,1,0]);
      m.tri(p,r,s,color,kind).gardenUV(3,[-1,0,0],[1,1,0],[-1,1,0]);
    };
    m.sway=-995;
    for(let j=0;j<n;j++){
      const c=points[j],b=points[(j+1)%n],s=.776+.278*c.d;
      paneFace(c.edge,b.edge,b.foot,c.foot,tone(low,s),M.rock);
      if(k!==2){
        m.quad(c.foot,b.foot,b.ferrule,c.ferrule,tone(tint(trim,hinge,.247),.819+.174*c.d),M.metal);
        paneFace(c.ferrule,b.ferrule,b.post,c.post,tone(beam,.641+.443*c.d),M.bark);
      }else m.quad(c.foot,b.foot,b.post,c.post,tone(stone,.641+.443*c.d),M.rock);
      m.quad(c.post,b.post,b.cup,c.cup,tone(trim,s),M.metal);
      const seam=(x,y)=>x.map((p,n)=>mix(p,y[n],.157));
      const foot=seam(c.cup,b.cup),top=seam(c.lip,b.lip);
      paneFace(foot,b.cup,b.lip,top,tone(pane,.866+.133*c.d),M.glow);
      m.quad(c.cup,foot,top,c.lip,tone(hinge,s),M.metal);
      m.quad(c.lip,b.lip,b.roof,c.roof,tone(trim,.691+.261*c.d),M.metal);
      m.tri(c.roof,b.roof,peak,tone(plate,s),M.metal).gardenUV(3,[-1,0,0],[1,0,0],[0,1,0]);
    }
    // 一块刻叶纹的木签穿过灯架。叶脉的末端沿路朝下一层弯折，背面保留相同的去向。
    const top=.153+.025*wear;
    const rail=(d,v=.046)=>[at(-.177,d*v,-.819),at(.413,d*v,-.811),at(.658,d*v,-.628),
      at(.428,d*v,-.645+top),at(-.18,d*v,-.471)];
    const l=rail(-1),r=rail(1);
    const face=tint(beam,plate,.166);
    for(let j=0;j<5;j++){
      const t=(j+1)%5;
      m.quad(l[j],r[j],r[t],l[t],j>=2?tone(face,j===2?.939:1.119):tone(face,.694),M.plank);
    }
    for(const d of [-1,1]){
      const q=d<0?l:r;
      const a=[-1,0,0],b=[.411,0,0],c=[.421,1,0],e=[-1,1,0];
      m.tri(q[0],q[1],q[3],face,M.plank).gardenUV(3,a,b,c);
      m.tri(q[0],q[3],q[4],face,M.plank).gardenUV(3,a,c,e);
      m.tri(q[1],q[2],q[3],face,M.plank).gardenUV(3,b,[1,.5,0],c);
    }
    m.sway=save;
    L.marks.push([...s,2.6]);
    if(slice)return;
    // 镜头与角色按灯体、木签两处避让。木签沿着主路伸展，路中仍可相向错身。
    const ribs=L.wallRibs,bar=at(.431,0,0),hub=at(.04,0,0);
    const post={u:hub[0],v:hub[1],z:z+depth,r:.282,h:peak[2]-z-depth},tip={u:bar[0],v:bar[1],z:s[2]-.835,r:.238,h:.39};
    (ribs.pickets??=[]).push(post,tip);
    for(const q of [post,tip])ribs.caps.push(q.u,q.v,q.z,q.z+q.h,q.r);
  }
  function setWayLights(L){
    // 等层内植物与工作台定好位置再注册。这一组与可见路牌共用相同的实心范围。
    const posts=L.wallRibs?.pickets;
    if(!posts?.length||L.solids.includes(posts[0]))return;
    L.solids.push(...posts);L.banks.push(...posts);
  }
  function trail(m,L,slice){
    const main=L.main;L.marks=[];
    for(let i=1;i<main.length;i++){
      const a=main[i-1],b=main[i],dx=b[0]-a[0],dy=b[1]-a[1],angle=Math.atan2(dy,dx);
      const side=angle+(rnd(L.seed,i)>.43?1:-1)*PI/2;
      const step=L.index===3?.491+.298*rnd(i,L.seed):.66;
      const offset=L.index===3?2.422+1.846*rnd(171,i):2.051;
      let x=mix(a[0],b[0],step)+cos(side)*offset,y=mix(a[1],b[1],step)+sin(side)*offset,z=L.ground(x,y);
      if(L.index===3&&(z==null||L.edge(x,y)<1.317||L.clear(x,y)<1.96||outside(L,x,y,false))){
        x=mix(a[0],b[0],.66)+cos(side)*2.051;y=mix(a[1],b[1],.66)+sin(side)*2.051;z=L.ground(x,y);
      }
      if(z==null||L.edge(x,y)<1.09||outside(L,x,y,false)||L.clear(x,y)<1.332)continue;
      if(slice){
        const i=floor((x-L.xmin)/L.step),j=floor((y-L.ymin)/L.step);
        if(!slice.mask[i+j*L.nx])continue;
      }
      if(L.index===3){rillLamp(m,L,[x,y,z],angle,side,i,slice);continue;}
      wayLight(m,L,[x,y,z],angle,i,slice);
    }
    if(L.index!==3)return;
    const stem=P.CITY.rootLine;
    // 坡脚冲出的深色碎屑、湿苔与落叶顺水流累积；中线留给实际脚印。
    // 真正能看清的淡色沉积只伏在小石外缘，不在路中央划等距的横线。
    for(const s of L.seg){
      const ang=Math.atan2(s.dy,s.dx),n=floor(s.d*.694);
      for(let j=1;j<n;j++){
        const k=s.j*239+j,a=rnd(271,k);
        const c=(j+.817*a)/n,p=[s.a[0]+c*s.dx,s.a[1]+c*s.dy,0];
        const bend=.663*sin(p[0]*.381+p[1]*.234);
        const r=ang+PI*.5,u=(rnd(k,441)<.476?-1:1)*(1.054+2.641*rnd(k,64));
        const q=V(p,r,bend+u,0),z=L.ground(q[0],q[1]);
        if(z==null||L.edge(q[0],q[1])<1.21||outside(L,q[0],q[1],true))continue;
        if(slice&&!slice.mask[floor((q[0]-L.xmin)/L.step)+L.nx*floor((q[1]-L.ymin)/L.step)])continue;
        q[2]=z-.031;
        const west=s.j<6,water=L.water(q[0],q[1])!=null;
        for(let b=0;b<(a>.481?4:2);b++){
          const f=rnd(k+b,486),d=.193+.612*rnd(k+b,193);
          const v=V(q,ang+.251*sin(k+b*3.676),d*(b-1),0);
          const vz=L.ground(v[0],v[1]);if(vz==null||L.edge(v[0],v[1])<.59)continue;
          v[2]=vz-.046;
          const root=water?'#4b625b':west?'#776752':'#5d5952';
          const pale=water?'#7f8a74':west?'#a88965':'#898778';
          const w=.097+.154*f;
          rillGravel(m,L,v,w,.087+.062*a,ang+.47*f,k+b,tint(root,pale,.623*f),true);
          if(west&&b===0&&f<.461)P.BOTANY.leaf(m,v,ang-.531,w*1.43,.087,.526,.117,'#795734','#b68451',k,1,2,1);
        }
        if(water||L.clear(q[0],q[1])<2.148||rnd(884,k)>.514)continue;
        if(west){
          P.BOTANY.sedge(m,q,.414+.636*a,k,s.j<4,true,5);
          continue;
        }
        const night=s.j>=10;
        for(let b=0;b<3+2*(a>.37);b++){
          const f=rnd(k+64,b),d=k+b*2.469;
          const v=V(q,d,.476*rnd(k,b),0),vz=L.ground(v[0],v[1]);
          if(vz==null||L.water(v[0],v[1])!=null)continue;
          v[2]=vz-.068;
          const h=.304+.377*f,w=.081+.074*f;
          const tip=V(v,d,.079*f,h);
          stem(m,[v,tip],.03,.019,'#7b7e62',M.bark,3);
          // 潮湿坡面的小菌盖稍稍偏向低处。顶心接柄，柔亮的伞缘包住暗色菌褶。
          const count=w>.13?8:6,slant=.084+.217*rnd(k,b+612),tilt=.283+.416*rnd(k,b+837);
          const shell=night?'#778d83':'#9b895e',rim=night?'#b0b197':'#c1a166';
          const dye=tint(shell,rim,rnd(b,k+231)*.342);
          const pole={p:V(tip,d+1.756,slant*w,.881*w),c:dye,n:normal(.147*cos(d),.147*sin(d),1)};
          const stemEnd={p:tip,c:tone(dye,.547),n:[0,0,-1]};
          const shoulder=[],lip=[];
          for(let h=0;h<count;h++){
            const theta=d+h*TAU/count,x=cos(theta),y=sin(theta),u=.87+.197*rnd(k+31*b,h);
            const slope=.189*cos(theta-d)-.286+.16*sin(theta*3.+b);
            shoulder.push({p:V(pole.p,theta,u*.529*w,(slope-.026)*w),
              n:normal(.343*x,.343*y,1),c:tint(dye,rim,.13)});
            lip.push({p:V(tip,theta,u*w,slope*w),n:normal(.875*x,.875*y,tilt),c:tint(dye,rim,.487)});
          }
          const before=m.sway;
          function skin(x,y,z){m.triN(x.p,y.p,z.p,x.n,y.n,z.n,x.c,y.c,z.c,M.flat);}
          for(let h=0;h<count;h++){
            const j=(h+1)%count;
            skin(pole,shoulder[h],shoulder[j]);skin(shoulder[h],lip[h],lip[j]);skin(shoulder[h],lip[j],shoulder[j]);
            if(night&&b===1)m.sway=-993;
            skin(stemEnd,lip[j],lip[h]);m.sway=before;
          }
        }
      }
    }
  }
  // 琥珀庭没有草坪。低岸的矿物壳贴着坡脚折返，伸到水里变薄；高处的碎屑夹着潮湿的薄层菌。
  // 条带跟随真实地表，内外边脚都埋回岩面。热泉上下游各有不同的沉积扇，路中央保持净空。
  function thermalShelves(m,L){
    const budget=m.m.length,sw=m.sway,formed=L.sinter={fans:0,cups:0,rifts:0,grit:0,margin:1e4,hi:0};
    const complete=f=>(m.m.length-budget)/3>f;
    const origin=(x,y)=>{
      const z=L.ground(x,y);
      if(z==null||L.edge(x,y)<.427||L.clear(x,y)<3.271||P.DEPTH_HEARTH?.keptClear(x,y,1.412)||outside(L,x,y,true))return null;
      return [x,y,z];
    };
    const amber=rgb('#b06d39'),peat=rgb('#44353a'),lemon=rgb('#e7d19e'),cyan=rgb('#649584');
    const bronze=rgb('#875838'),slate=rgb('#4e4b4b'),frost=rgb('#c1baa3');
    function embedded(p){
      const z=L.ground(p[0],p[1]);if(z==null)return;
      formed.hi=max(formed.hi,p[2]-z);
      formed.margin=min(formed.margin,L.clear(p[0],p[1]));
    }
    const nests=[];
    function ear(q,a,r,k){
      // 灰褐旧蒂短而暗，薄口向一侧抬起。相邻菌杯留出外翻的卷缘。
      if(nests.some(b=>hypot(b.x-q[0],b.y-q[1])<1.073*(r+b.r)))return;
      const n=r>.284?13:10,t=rnd(k,44),color=tint('#a25c34','#da9f52',t);
      const rim=[],before=m.sway,lip=tint(color,lemon,.297),base=tint(peat,color,.36);
      const wet=tint(color,'#b14c22',.415),water=tint(wet,peat,.577),stem=tint(color,frost,.368);
      const center=V(q,a,.079*r),seat=L.ground(...center);
      if(seat==null)return;
      center[2]=seat+.361*r;
      for(let i=0;i<n;i++){
        const u=i*TAU/n+a+.143*(rnd(i,k)-.5),v=u-a;
        const ear=.189*cos(2*v+.446*k)+.092*sin(3*v+.272*k),reach=r*(.789+ear);
        const bend=.671+.292*sin(v-.582+k)+.193*cos(3*v+.713*k)+.133*ear;
        const root=V(q,u,reach*.453),low=V(center,u,reach*(.916+.092*sin(2*v)));
        const tip=V(center,u,reach);
        const g=L.ground(...root),s=L.ground(...low),h=L.ground(...tip);
        if(g==null||s==null||h==null||L.water(...low)!=null||L.clear(...low)<2.58)return;
        root[2]=g-.134;
        low[2]=s+r*(.267+.494*bend);
        tip[2]=max(low[2]+.067*r,h+r*(.366+.68*bend));
        const side=normal(cos(u),sin(u),-.327+.104*bend),bright=normal(-.48*cos(u),-.48*sin(u),.957);
        const tint0=tone(stem,.748+.233*rnd(i+17,k));
        rim.push({root,low,tip,side,bright,tint0});
      }
      nests.push({x:q[0],y:q[1],r});
      m.sway=-994;
      for(let i=0;i<n;i++){
        const l=rim[i],j=rim[(i+1)%n];
        m.triN(l.root,j.root,j.low,l.side,j.side,j.side,base,base,j.tint0,M.flat);
        m.triN(l.root,j.low,l.low,l.side,j.side,l.side,base,j.tint0,l.tint0,M.flat);
        m.triN(l.low,j.low,j.tip,l.side,j.side,j.bright,l.tint0,j.tint0,lip,M.flat);
        m.triN(l.low,j.tip,l.tip,l.side,j.bright,l.bright,l.tint0,lip,lip,M.flat);
        m.triN(center,l.tip,j.tip,[0,0,1],l.bright,j.bright,water,wet,wet,M.flat);
      }
      m.sway=before;
      formed.cups++;
    }
    // 受热的岩肩沿真实破裂带零散出露，局部裂缝内才积一层白垩。不能给陡坡镶平行宽条。
    function crust(x,y,r,a,k,burnt){
      const p=origin(x,y);
      if(!p||complete(20870))return;
      const n=6+(k%3===2?1:0),seed=rnd(k,71);
      const w=r*(.428+.47*seed),h=min(.573,(.357+.292*seed)*r);
      const arch=V(p,a,.176*r);
      arch[2]=(L.ground(...arch)??p[2])+h;
      const qx=(L.ground(x-.324,y)??p[2])-(L.ground(x+.324,y)??p[2]);
      const qy=(L.ground(x,y-.324)??p[2])-(L.ground(x,y+.324)??p[2]);
      const tilt=normal(qx,qy,.648*K);
      const muddy=tint(peat,burnt?bronze:slate,.459+.286*seed);
      const stone=burnt?tint(slate,bronze,.176+.456*seed):tint(amber,slate,.569+.216*seed);
      const cap=burnt?tint(stone,slate,.674):tint(stone,frost,.321+.506*rnd(51,k));
      const tray=tint(cap,lemon,(burnt?.061:.443)*seed);
      const ring=[];
      for(let i=0;i<n;i++){
        const b=TAU*(i+.133*rnd(k,i))/n,c=.761+.396*rnd(k,i+31);
        const X=r*cos(b)*c,Y=w*sin(b)*c;
        const p0=[x+cos(a)*X-sin(a)*Y,y+sin(a)*X+cos(a)*Y];
        const z=L.ground(...p0);
        if(z==null||abs(z-p[2])>1.986||L.edge(...p0)<.143||L.clear(...p0)<2.587||outside(L,...p0,true))return;
        const f=rnd(i,137+k);
        p0[2]=z-.148-.118*f;
        const d=.611+.257*f,neck=p0.map((v,i)=>v*d+arch[i]*(1-d));
        neck[2]=(L.ground(...neck)??p[2])+h*(.277+.453*f);
        const color=tint(stone,tray,sin(2.413*i+k)>.249?.813:.144);
        const e=normal(.889*cos(a+b)+tilt[0],.889*sin(a+b)+tilt[1],.538);
        const s=normal(tilt[0]+.421*e[0],tilt[1]+.421*e[1],1.);
        ring.push({x:p0,y:neck,n:e,v:s,c:tone(color,.784+.241*f)});
      }
      embedded(arch);
      for(let i=0;i<n;i++){
        const l=ring[i],d=ring[(i+1)%n];
        m.triN(l.x,d.x,l.y,l.n,d.n,l.n,muddy,muddy,l.c,M.rock);
        m.triN(d.x,d.y,l.y,d.n,d.v,l.v,muddy,d.c,l.c,M.rock);
        m.triN(l.y,d.y,arch,l.v,d.v,tilt,l.c,d.c,cap,M.rock);
        embedded(l.y);
      }
      formed.rifts++;
    }
    function streak(points,burnt,seed){
      for(const [i,h] of points.entries()){
        if(!h||complete(21460))continue;
        const {p,a,width}=h;
        const u=rnd(i,seed+419),weather=.326*sin(.447*i+seed)+.673*rnd(i+51,seed);
        const joint=a+.927+.691*rnd(i*9,seed+61);
        if(weather>.118){
          const q=V(p,a,.256*sin(i*4.751+seed));
          const r=(burnt?.631:.866)*width*(.539+.968*weather);
          crust(q[0],q[1],r,joint,seed+i,burnt);
          if(u>.596){
            const tail=V(q,joint+.168,r*.977);
            crust(tail[0],tail[1],r*(.363+.344*weather),joint+.462,seed+i+671,burnt);
          }
        }
        // 潮湿面及松散阴坡会有不规则的小窝杯菌。只有零星矿点带亮色。
        if(u>.817){
          const side=V(p,a,width*(.683+.46*u)),base=origin(side[0],side[1]);
          if(base&&L.water(...base)==null){
            const n=1+floor((burnt?2.54:3.19)*rnd(i+9,seed));
            for(let j=0;j<n;j++){
              const pos=V(base,a+.849+j*2.37,j*.39),q=origin(pos[0],pos[1]);
              if(!q||L.water(...q)!=null)continue;
              const r=.147+.211*rnd(j,seed+i);ear(q,a+j*.761,r,seed+j*5);
            }
          }
        }
        if(u<.371&&weather>.027){
          for(let j=0;j<3;j++){
            const x=V(p,a+2.48+j*.31,width*(.631+.717*rnd(j,seed+69*i)));
            const q=origin(x[0],x[1]);if(!q)continue;
            const r=.068+.191*rnd(i+j,seed);
            shingle(m,L,q,r,.18+r,a,i+j+seed,tint(peat,burnt?bronze:frost,u*1.764),true);
            formed.grit++;
          }
        }
      }
    }
    // 沉积台和岩盖都是石质。岩盖走剖视裁切，干涸盐痕须随坡地保留。
    m.sway=-994;
    // 退水线不封闭成规则环。坡脚朝向换一次，沉积就会偏到另一侧。
    for(const [i,x0,width,count] of [[1,2.97,1.947,4],[4,2.143,2.084,4],[0,1.31,1.66,3],
      [5,.883,1.429,2],[2,3.897,1.327,2],[3,.197,1.318,2]]){
      const w=L.sheets[i];
      for(let j=0;j<count;j++){
        const f=511+i*337+j*71,row=[],n=19+floor(14*rnd(f,74)),b=x0+.217*sin(.731*f);
        for(let k=0;k<=n;k++){
          const u=k/n,a=b+width*(u-.5),rad=1.027+.174*j+.112*sin(a*5.23+i)-.092*sin(a*8.146)+.026*cos(a*15.765);
          const p=origin(w.x+w.rx*rad*cos(a),w.y+w.ry*rad*sin(a));
          const h=p?w.z-p[2]:-100;
          const thickness=(.41+.423*sin(PI*u)+.169*cos(23*u+.786*f))*(1.-j*.094);
          row.push(p&&h>-6.379&&h<.521?{p,a,damp:ease(-2.,.043,h),width:thickness}:null);
        }
        streak(row,false,f);formed.fans++;
      }
    }
    // 涌泉两侧、回烟廊和走窑街的上坡。岩床只在斜坡出露，根部延展回两侧原地面。
    for(const [x,y,a,span] of [[-15,39,.393,13.3],[-16,47,2.029,16.4],[-8,53.6,1.594,13.2],
      [-42,-21,1.15,15.8],[-39,-21.7,.814,12.34],[.77,-63.1,.611,12.137],[-6.7,-56,2.217,13.439],
      [6.17,-58,.83,17.354],[18,5,.138,16.48],[21,9,1.172,17.12],[41.6,12,2.288,13.981]]){
      for(let j=0;j<3;j++){
        const f=1371+floor(61*x+42*y)+j*31,row=[];
        if(complete(21900))break;
        const n=23;
        for(let i=0;i<=n;i++){
          const u=i/n,l=(u-.5)*span;
          const d=1.332*(j-1)+.72*sin(7.8*u+f*.236)+.244*sin(21*u+f*.139);
          const q=origin(x+d*cos(a)-l*sin(a),y+d*sin(a)+l*cos(a));
          row.push(q?{p:q,a,width:.514+.512*sin(PI*u)+.211*sin(17.3*u+f),damp:.023}:null);
        }
        streak(row,true,f);
      }
    }
    // 回烟廊的旧窑路。蒸汽在灰渣下面凝结，沿低处分几段托起旧矿壳。
    // 只长在有落差的坡肩，露头在潮土里压扁，左右两端折回泥面以下。
    function apron(x,y,r,w,k){
      if(complete(23143))return;
      const at=origin(x,y);if(!at||L.water(x,y)!=null)return;
      const dx=(L.ground(x-.491,y)??at[2])-(L.ground(x+.491,y)??at[2]);
      const dy=(L.ground(x,y-.491)??at[2])-(L.ground(x,y+.491)??at[2]);
      if(hypot(dx,dy)<.187)return;
      const a=Math.atan2(dy,dx)+.272*sin(7*k),ax=cos(a),ay=sin(a);
      const bank=tint('#4f4341','#715952',rnd(k,31)),dark=tint(bank,peat,.668);
      const face=tint('#846352','#987966',rnd(k,18)),dew=tint(face,'#aca284',.578+.263*sin(k));
      const joint=tint('#534c4d','#697868',rnd(k,78));
      const n=9+floor(r*2.317),row=[],relief=[.481,.361,.189,-.112,-.44,-.66];
      for(let j=0;j<=n;j++){
        const f=j/n,b=2*f-1,chip=rnd(j,k+1),q=sin(PI*f)**.721;
        const wave=.167*cos(b*6.+k)+.256*sin(2.59*b+.612*k)-.348*b*b;
        const cap=sin(6.477*b+k),darken=.828+.242*chip,colors=[dark,bank,face,cap>.283?dew:face,joint,dark];
        const height=[-.261,.186,.638,1,.381,-.289],shape=[1.,1.,.632,.176,-.157,-.677];
        const band=[];
        for(let l=0;l<6;l++){
          const d=w*(wave+relief[l]*(.697+.385*chip+.214*q));
          const u=x+ax*d-ay*r*b,v=y+ay*d+ax*r*b,p=origin(u,v);
          if(!p||L.water(u,v)!=null)return;
          const heightAt=(.281+.173*chip+.102*cap)*q*height[l]-.28*(1.-ease(.011,.341,q));
          p[2]+=l===0||l===5?-.346:heightAt;
          const c=tone(colors[l],darken*(l===2?.89:1));
          const z=l===1?.312:l===5?.52:.923;
          const normalAt=normal(ax*shape[l]-.191*ay*cap,ay*shape[l]+.191*ax*cap,z);
          band.push({p,n:normalAt,c});
        }
        row.push(band);
      }
      const seal=(p,q,t)=>m.triN(p.p,q.p,t.p,p.n,q.n,t.n,p.c,q.c,t.c,M.rock);
      for(let j=1;j<=n;j++)for(let l=0;l<5;l++){
        const a=row[j-1],b=row[j];
        seal(a[l],b[l],b[l+1]);seal(a[l],b[l+1],a[l+1]);
      }
      for(const band of row)for(const p of band)embedded(p.p);
      formed.ledges++;
    }
    formed.ledges=0;
    for(const [i,p] of [[6.3,-58.97,2.72,1.49],[4.56,-58.24,1.612,1.122],
      [7.437,-55.94,1.83,.887],[-4.83,-51.48,1.791,.969],[-6.627,-52.437,2.169,.932],
      [2.623,-62.763,1.65,1.38],[1.841,-64.614,2.433,1.332],[-39.,-28.27,2.663,1.26],
      [18.48,5.227,2.392,1.276],[41.7,12.17,3.11,1.292],[2.65,57.,2.32,1.27],[-23.143,47.453,2.14,1.22]].entries())
      apron(...p,39+47*i);
    formed.faces=(m.m.length-budget)/3;m.sway=sw;
  }
  function build(m,L){
    const old=L.banks||[];L.solids=L.solids.filter(p=>!old.includes(p));
    const start=m.sway;m.pk(0);
    surface(m,L);scree(m,L);alluvium(m,L);trail(m,L);
    if(L.index===6)thermalShelves(m,L);
    m.pk(0);m.sway=start;
    return L;
  }
  P.DEPTH_ART={cliffTint,mistEdges:r=>mistEdges.get(r),build,surface,trail,setWayLights,lamina,rocklet,V,normal,tint,tone,outside};
  (P.geometryModules||={}).depthRelief=loadDepthRelief;
})();
