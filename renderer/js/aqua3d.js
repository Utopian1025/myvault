// 水生动物的立体模型：图鉴里每一种鱼按它自己的身形、颜色、花纹、鳍做成光滑的 3D 模型，
// 还有虾、螃蟹、田螺、河蚌、乌龟、青蛙、蝌蚪、桃花水母；以及钓上来的靴子、漂流瓶。
// 按物种、远近和外观缓存模板。泉底鱼群走 GPU 实例，伙伴、目的地水域和碰撞检查也支持 CPU 展开。
// 坐标：x 朝前（头），y 朝左，z 朝上；鱼的模板身长 1。
(function loadAqua3d() {
  const PP = (window.PP = window.PP || {});
  const pigments = new Map();
  const hex = h => {
    let rgb = pigments.get(h);
    if (!rgb) {
      const n = parseInt(h.slice(1),16);
      rgb = [((n>>16)&255)/255, ((n>>8)&255)/255, (n&255)/255];
      pigments.set(h,rgb);
    }
    return rgb;
  };
  const C = (c) => (typeof c === 'string' ? hex(c) : c);
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const sm = (e0, e1, x) => { const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  const hs = (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
  const MAT = () => PP.g3.MAT;

  // 一个模板：一串三角形（每个顶点自己的法线和颜色）
  let distant=false,resting=false,blinking=false;
  function T() { return { low:distant, rest:resting, p: [], n: [], c: [], m: [], tri(a, b, c, na, nb, nc, ca, cb, cc, mt) { this.p.push(a, b, c); this.n.push(na, nb, nc); this.c.push(ca, cb, cc); this.m.push(mt); } }; }
  // 伙伴用很小的分组索引标出运动关节。腿、螯、头与躯干在空间上有重合，
  // 按顶点所在的部件分组可以避免迈步时拉扯甲壳，睡觉时压扁眼球。
  const LEG=1, HEAD=2, CLAW=3, PINCER=4;
  function joint(t,first,tag){
    (t.joints||(t.joints=[])).push([first,t.p.length,tag]);
  }
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nrm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const TAU=2*Math.PI, cream=C('#fff3d5'), ink=C('#24233b');
  const blendPoint=(a,b,u)=>a.map((v,k)=>v+(b[k]-v)*u);
  // 各顶点只调用一次着色函数。开口薄膜的端点用单侧切线，极点取相邻环的轴向。
  function grid(t,P,Cf,mt,closeJ=true,flip=true){
    const ni=P.length,nj=P[0].length;
    const colors=P.map((r,i)=>r.map((_,j)=>Cf(i,j)));
    const N=P.map((row,i)=>{
      const fore=P[Math.min(ni-1,i+1)],aft=P[Math.max(0,i-1)];
      const pole=closeJ&&row.every(q=>Math.abs(q[0]-row[0][0])+Math.abs(q[1]-row[0][1])+Math.abs(q[2]-row[0][2])<1e-9);
      if(pole){
        // 极点延用相邻环的绕序。尤其龟甲盾片有正反两种绕序，按中心线猜法线会在中央留下黑点。
        const ring=i?aft:fore,sum=[0,0,0];
        for(let j=0;j<nj;j++){
          const area=cross(sub(ring[j],row[0]),sub(ring[(j+1)%nj],row[0]));
          for(let k=0;k<3;k++)sum[k]+=area[k];
        }
        const axis=nrm(mul(sum,(i?-1:1)*(flip?-1:1)));
        return row.map(()=>axis);
      }
      return row.map((_,j)=>{
        const c=row[j+1]||(closeJ?row[0]:row[j]),d=row[j-1]||(closeJ?row[nj-1]:row[j]);
        const dir=flip?sub(d,c):sub(c,d);
        const n=cross(sub(fore[j],aft[j]),dir);
        return Math.abs(n[0])+Math.abs(n[1])+Math.abs(n[2])<1e-11?[0,0,1]:nrm(n);
      });
    });
    const tri=(i,j,k,l,m,n,mat)=>{
      const a=P[i][j],b=P[k][l],c=P[m][n];
      const ax=b[0]-a[0],ay=b[1]-a[1],az=b[2]-a[2],bx=c[0]-a[0],by=c[1]-a[1],bz=c[2]-a[2];
      if(Math.abs(ay*bz-az*by)+Math.abs(az*bx-ax*bz)+Math.abs(ax*by-ay*bx)<2e-11)return;
      t.tri(a,b,c,N[i][j],N[k][l],N[m][n],colors[i][j],colors[k][l],colors[m][n],mat);
    };
    for(let i=0;i+1<ni;i++)for(let j=0;j<(closeJ?nj:nj-1);j++){
      const k=(j+1)%nj,mat=typeof mt==='function'?mt(i,j):mt;
      if(flip){
        tri(i,j,i+1,k,i+1,j,mat);tri(i,j,i,k,i+1,k,mat);
      }else{
        tri(i,j,i+1,j,i+1,k,mat);tri(i,j,i+1,k,i,k,mat);
      }
    }
  }
  // 椭球（光滑），可以给一个上色函数 cf(local dir)
  function ell(t, c, r, cf, mt, la = 7, lo = 12, rot) {
    if(t.low){la=Math.max(3,Math.floor(la*.57));lo=Math.max(5,Math.floor(lo*.56));}
    const P = []; for (let i = 0; i <= la; i++) { const ph = -Math.PI / 2 + (i / la) * Math.PI, row = []; for (let j = 0; j < lo; j++) { const th = (j / lo) * 6.2832; let d = [Math.cos(ph) * Math.cos(th), Math.cos(ph) * Math.sin(th), Math.sin(ph)]; let q = [d[0] * r[0], d[1] * r[1], d[2] * r[2]]; if (rot) q = rot(q); row.push([c[0] + q[0], c[1] + q[1], c[2] + q[2]]); } P.push(row); }
    const D = (i, j) => { const ph = -Math.PI / 2 + (i / la) * Math.PI, th = (j / lo) * 6.2832; return [Math.cos(ph) * Math.cos(th), Math.cos(ph) * Math.sin(th), Math.sin(ph)]; };
    grid(t, P, (i, j) => C(cf(D(i, j))), mt, true, true);
  }
  // 细管（触须、腿、胡子）：沿一串点
  function tube(t, pts, r0, r1, col, mt, n = 5) {
    sweep(t,pts.map((p,i)=>[...p,r0+(r1-r0)*i/(pts.length-1)]),()=>col,n,pts.length>2?2:1,mt);
  }
  // 三次样条沿中轴放样。把上一截面的横轴投影到新截面，避免转弯处法线突然翻转。
  function sweep(t,keys,color,sides=12,steps=3,mt=MAT().flat){
    if(t.low){steps=Math.max(1,Math.ceil(steps/3));sides=Math.max(4,Math.ceil(sides*.51));}
    const curves=keys.map(([x,y,z,w,h=w])=>[x,y,z,w,h]),path=[];
    for(let i=0;i<curves.length-1;i++)for(let j=0;j<steps;j++){
      const s=j/steps,A=curves[Math.max(0,i-1)],B=curves[i],D=curves[i+1],E=curves[Math.min(i+2,curves.length-1)];
      path.push(B.map((b,k)=>b+.5*s*(D[k]-A[k]+s*(2*A[k]-5*b+4*D[k]-E[k]+s*(3*b-A[k]-3*D[k]+E[k])))));
    }
    path.push(curves.at(-1));
    let side;
    const rings=path.map((p,i)=>{
      const axis=nrm(sub(path[Math.min(i+1,path.length-1)],path[Math.max(0,i-1)]));
      if(!side)side=Math.abs(axis[1])<.9?[0,1,0]:[1,0,0];
      const up=nrm(cross(axis,side));side=cross(up,axis);
      return Array.from({length:sides},(_,j)=>{
        const a=j*2*Math.PI/sides,w=Math.max(.0002,p[3])*Math.cos(a),h=Math.max(.0002,p[4])*Math.sin(a);
        return side.map((v,k)=>p[k]+v*w+up[k]*h);
      });
    });
    grid(t,rings,(i,j)=>C(color(i/(path.length-1),j*Math.PI*2/sides,path[i])),mt);
  }
  // 由鳍根向鳍缘展开，按鳍条弯曲膜面。片元着色器会修正背光面的法线，
  // 不再铺两张完全共面的三角网，避免交替抢深度。
  function film(t,A,B,col,edge=cream,curve=0,steps=3,mt=MAT().flat,accent=null){
    const base=C(col),rim=C(edge),n=A.length-1,N=t.low?1:steps;
    const P=Array.from({length:N+1},(_,i)=>A.map((a,j)=>{
      const f=i/N,q=blendPoint(a,B[j],f);
      q[1]+=Math.sin(f*Math.PI)*curve*(.52+.48*Math.sin(j/n*Math.PI));
      q[0]-=Math.sin(f*Math.PI)*Math.abs(curve)*.47;
      return q;
    }));
    const dark=mul(base,.68);
    grid(t,P,(i,j)=>{
      const f=i/N,u=j/n;
      const line=t.low?0:(j%2?-.085:.105)*(.6+.4*f);
      const wash=mix(dark,base,sm(0,.64,f));
      const c=mix(wash,rim,.066+line+.18*f+.26*sm(.79,1,f)+.21*Math.pow(Math.abs(u*2-1),6));
      return accent?accent(c,u,f):c;
    },mt,false);
  }

  // 陷在眼窝里的眼球，一圈暖色虹膜、瞳孔下沿的冷反射与两枚角膜高光。
  function eye(t,c,r,out,hue='#f2ad4d',lid=null,fish=false){
    const normal=nrm(out),right=nrm(cross([0,0,1],normal)),up=cross(normal,right);
    // 鱼的角膜贴着颊弧，避免在头顶形成凸出的整颗彩球。岸上动物保留原眨眼拓扑。
    const depth=fish?.756:1;
    const point=(x,y,z)=>c.map((v,k)=>v+r*(right[k]*x+up[k]*y+normal[k]*z*depth));
    if(t.rest&&lid){
      // 闭眼时眼皮压住眼球，在原来的眼窝上留一道随球面弯曲的细线。
      ell(t,c,[r,r*.935,r*.787],q=>mix(lid,cream,.067+.114*q[1]),MAT().flat,7,12,
        q=>[0,1,2].map(k=>right[k]*q[0]+up[k]*q[1]+normal[k]*q[2]));
      const line=Array.from({length:11},(_,i)=>{
        const x=(i-5)*.172,y=-.118+.26*x*x;
        return [...point(x,y,.792*Math.sqrt(1-x*x-y*y)),r*(.064-.031*x*x)];
      });
      sweep(t,line,()=>ink,5,1);
      return;
    }
    const low=t.low,segs=low?7:r>.058?20:r>.042||fish?16:14;
    const lens=low?[[0,1.04],[.69,.76],[.94,.38],[1,0],[0,-.8]]:
      [[0,1.07],[.52,.91],[.652,.814],[.696,.77],[.845,.571],[.889,.505],[.987,.212],[.981,-.131],[0,-.84]];
    const iris=C(hue),black=C('#14132b'),shade=C('#463142'),shell=C('#fff2dc');
    const P=lens.map(([w,z])=>Array.from({length:segs},(_,i)=>point(w*Math.cos(i*TAU/segs),w*Math.sin(i*TAU/segs),z)));
    const start=t.p.length;
    grid(t,P,(i,j)=>{
      const y=Math.sin(j*TAU/segs),bounce=sm(.05,-.89,y);
      if(fish){
        if(low)return i===0||i===1?mix(black,C('#54727c'),.35*bounce):
          i===2?mix(iris,shell,.33+.29*bounce):mix(shade,shell,.57);
        if(i<3)return mix(black,C('#6690a0'),i===1?.54*bounce:.18*bounce);
        if(i<5)return mix(shade,iris,(i===3?.766:.924)*sm(.91,-.67,y)*(.822+.167*(j%2)));
        if(i===5)return mix(ink,shade,.42);
        return i===6?mix(shell,C('#887167'),.59*sm(-.21,.79,y)):mix(shade,shell,.327);
      }
      if(low)return i<2?black:i===2?mix(iris,shell,.42):shade;
      if(i<3)return mix(black,C('#486577'),i===1?.68*bounce:.12*bounce);
      if(i<5)return mix(shade,iris,(i===3?.8:.98)*sm(.8,-.48,y));
      if(i===5)return shade;
      if(lid&&i>5)return mix(i===6?shell:shade,lid,i===6?.57:.85);
      if(i<8)return mix(shell,C('#ba8a77'),sm(.03,.89,y)*.76);
      return mix(shade,shell,.35);
    },MAT().flat,true,false);
    if(low)return;
    const spot=(x,y,size,k,color)=>{
      const z=(a,b)=>1.092-.50*(a*a+b*b),center=point(x,y,z(x,y));
      const ring=Array.from({length:k},(_,j)=>{
        const a=x+Math.cos(TAU*j/k)*size,b=y+Math.sin(TAU*j/k)*size;
        return point(a,b,z(a,b));
      });
      for(let j=0;j<k;j++)t.tri(center,ring[j],ring[(j+1)%k],normal,normal,normal,color,color,color,MAT().glow);
    };
    spot(-.207,.294,fish?.169:.195,12,C('#fffefb'));spot(.255,fish?-.132:.035,fish?.063:.072,6,C('#bdeafb'));
    if(blinking&&lid){
      // 用相同拓扑的眼皮收住视线。前几圈合成睫缘，中圈撑起弧面，外圈保持在眼窝上。
      const shut=new Map();
      for(let i=0;i<lens.length;i++)for(let j=0;j<segs;j++){
        const a=TAU*j/segs,depth=[0,.027,.039,.108,.45,.76,.987,.981,0][i];
        const x=Math.cos(a)*[0,.57,.733,.771,.855,.92,.987,.981,0][i];
        const y=Math.sin(a)*depth-(i<6?.087*(1-(x/.935)**2):0);
        const z=i>=6?lens[i][1]:.81*Math.sqrt(Math.max(0,1-x*x-y*y));
        const axis=nrm(right.map((v,k)=>v*x+up[k]*y+normal[k]*z));
        const pigment=i<3?ink:i===3?mix(lid,ink,.21):mix(lid,cream,.067+.069*y);
        shut.set(P[i][j],[...point(x,y,z),...axis,...pigment]);
      }
      const data=new Float32Array((t.p.length-start)*9);
      // 高光在闭合时藏到眼皮下面，避免整颗眼珠缩扁后还挂着白点。
      const hidden=[...point(0,-.087,.56),...normal,...ink];
      for(let i=start;i<t.p.length;i++)data.set(shut.get(t.p[i])||hidden,(i-start)*9);
      (t.lids||(t.lids=[])).push({start,end:t.p.length,data});
    }
  }

  // 贴在皮肤上的局部色斑，限定在小面积内，法线随体表，无额外贴图和抽签噪点。
  function dot(t,c,n,r,h,col,mt=MAT().flat){
    if(t.low)return;
    const norm=nrm(n),side=nrm(cross(norm,Math.abs(norm[2])>.91?[0,1,0]:[0,0,1])),up=cross(norm,side);
    const point=(x,y)=>c.map((v,k)=>v+side[k]*r*x+up[k]*h*y);
    const rim=Array.from({length:8},(_,i)=>point(Math.cos(i*TAU/8),Math.sin(i*TAU/8)));
    const paint=C(col);
    for(let i=0;i<8;i++)t.tri(c,rim[i],rim[(i+1)%8],norm,norm,norm,paint,paint,paint,mt);
  }
  // 鲨鱼。礁鲨的吻尖和鲸鲨的扁宽上颚使用不同截面，鳃裂贴着侧面下切。
  function sharkT(coat){
    const t=T(),whale=coat==='whale',pink=coat==='shiny',mt=MAT().flat;
    const top=C(pink?'#b94d77':whale?'#23395c':'#365779'),flank=C(pink?'#f897ae':whale?'#567e9d':'#709fc1');
    const belly=C(pink?'#ffe6e1':'#ecf1e7'),shade=mix(top,ink,.63);
    const heights=whale?[32,66,89,127,151,168,151,128,86,38,0]:[32,56,91,139,173,166,134,101,63,27,0];
    const widths=whale?[22,37,74,124,179,224,238,225,193,146,0]:[23,35,71,116,156,165,148,112,71,35,0];
    const middle=whale?[0,0,0,12,19,9,4,-6,-17,-19,-21]:[0,0,9,22,31,17,3,-3,-4,-8,-9];
    function point(s,a,d,e=0){
      const w=profile(widths,s)+e,h=profile(heights,s)+e;
      return [1.104*s-.54,d*w*Math.cos(a),profile(middle,s)+h*Math.sin(a)];
    }
    const N=t.low?12:28,S=[];
    for(let i=0;i<10;i++){
      const count=t.low?1:i===9?1:4;
      for(let j=0;j<count;j++)S.push(stations[i]+(stations[i+1]-stations[i])*j/count);
    }
    S.push(1);
    const P=S.map(s=>Array.from({length:N},(_,j)=>point(s,j*TAU/N,1)));
    grid(t,P,(i,j)=>{
      const y=Math.sin(j*TAU/N),s=S[i];
      let c=mix(belly,flank,sm(-.45,-.08,y+.13*Math.sin(10*s)));
      c=mix(c,top,sm(.04,.94,y));
      const k=.038*Math.sin(14*s)+.116*sm(.56,.941,s);
      if(whale){
        // 鲸鲨的浅色横带用不等间距的弧线，背上留三条纵脊。
        const bent=s+.027*Math.sin(3.8*y+.067*Math.cos(s*17));
        const bar=sm(.472,.998,Math.cos(56*bent+2.71))*sm(-.149,.311,y);
        const ridge=sm(.61,.981,Math.cos(12*y-.483))*sm(.812,.548,s);
        c=mix(c,belly,.317*bar+.153*ridge);
      }else{
        const line=sm(.115,.008,Math.abs(y+.099+k))*sm(.877,.726,s);
        const blade=sm(.519,.972,Math.cos(27*s-3*y))*sm(.211,.887,y)*sm(.694,.419,s);
        c=mix(mix(c,shade,.381*blade),belly,.489*line);
      }
      if(!whale&&s>.74)c=mix(c,C('#e49785'),.42*sm(.88,.74,s)*sm(.06,-.25,y)*sm(-.77,-.29,y));
      return c;
    },mt);
    // 鳍用封闭的梭形截面，侧面能看见厚度。尾叶下短上长。
    function blade(keys,side=0){
      const count=t.low?6:10;
      const P=keys.map(([x,z,w,r,dy])=>Array.from({length:count},(_,i)=>{
        const a=i*TAU/count;
        return side?[x+w*Math.cos(a),side*dy,z+r*Math.sin(a)]:[x+w*Math.cos(a),-r*Math.sin(a),z];
      }));
      grid(t,P,(i,j)=>{
        const u=i/(P.length-1),edge=sm(.75,1,u),band=side?Math.sin(j*TAU/count):0;
        const c=mix(top,flank,.23+.41*(1-u));
        const pigment=mix(c,belly,.89*sm(0,-.6,band));
        const tip=whale?flank:mix(ink,top,.438);
        const pale=whale?.066:.533*sm(.637,.776,u)*sm(.929,.81,u);
        return mix(mix(pigment,belly,pale),tip,.919*edge);
      },mt,true,side?side===1:false);
    }
    blade(whale?[[-.093,.093,.189,.046],[-.123,.161,.161,.039],[-.139,.203,.095,.032],
      [-.169,.264,.079,.025],[-.213,.321,.068,.017],[-.251,.352,.039,.011],[-.277,.366,0,0]]:
      [[-.009,.096,.157,.041],[-.041,.169,.139,.035],[-.061,.231,.082,.026],[-.098,.288,.067,.021],
      [-.138,.341,.056,.016],[-.181,.378,.037,.011],[-.201,.389,.022,.009],[-.228,.399,0,0]]);
    // 尾柄收细，后缘在叉口内凹，上叶有一个小缺口。
    blade([[whale?-.739:-.703,whale?-.239:-.183,0,0],[-.667,-.148,.026,.008],
      [-.602,-.098,.047,.014],[-.544,-.047,.061,.019],[-.509,.003,.066,.027],
      [-.529,.031,.067,.023],[-.578,.084,.071,.019],[-.634,.149,.072,.015],
      [-.663,.186,.053,.013],[-.683,.207,.048,.012],[-.694,.214,.051,.011],
      [-.737,.246,.034,.008],[-.764,.261,.019,.006],[-.792,.278,0,0]]);
    blade([[-.345,.037,.061,.018],[-.358,.077,.041,.012],[-.403,.115,0,0]]);
    const eyeAt=whale?.879:.847;
    for(const d of [-1,1]){
      blade([[.101,-.023,.142,.038,.08],[.058,-.045,.136,.033,.173],[-.007,-.065,.112,.024,.245],
        [-.094,-.093,.094,.016,.353],[-.179,-.105,.042,.011,.425],[-.247,-.099,0,0,whale?.509:.466]],d);
      blade([[-.24,-.04,.079,.021,.026],[-.298,-.059,.054,.009,.103],[-.376,-.069,0,0,.143]],d);
      eye(t,point(eyeAt,.257,d,-.009),whale?.042:.048,[whale?.49:.62,d,.23],'#5ebfc9',flank);
      if(t.low)continue;
      for(let i=0;i<5;i++){
        const s=.613+i*.024;
        const line=Array.from({length:7},(_,j)=>{
          const a=j*.125-.296;
          return [...point(s+.027*(a-.01)**2,a,d,.0014),.001+.0036*Math.sin(j*Math.PI/6)];
        });
        sweep(t,line,(f,a)=>mix(shade,top,.322*Math.sin(f*Math.PI)),4,1);
        sweep(t,line.map(([x,y,z,r])=>[x+.005,y,z,r*.622]),()=>mix(flank,belly,.426),4,1);
      }
      if(whale)for(let j=0;j<4;j++)for(let i=0;i<8;i++){
        const s=.174+i*.094+(j%2)*.038,a=.087+j*.413+.121*(hs(i,j)-.5);
        const r=.007+.006*hs(i,j+4);
        dot(t,point(s,a,d,.0013),[0,d*Math.cos(a),Math.sin(a)],r,r*.94,'#d9f3e7');
      }
      const nostril=point(whale?.964:.944,-.14,d,.0011);
      dot(t,nostril,[.72,d,-.16],.012,.005,shade);
    }
    const lip=Array.from({length:25},(_,i)=>{
      const u=i/12-1,a=Math.abs(u),s=whale?.996-.092*a**3:.984-.14*a**2;
      const angle=-1.57+1.435*Math.pow(a,.65);
      return [...point(s,angle,u<0?-1:1,.0033),.003+.004*(1-u*u)];
    });
    sweep(t,lip,()=>C('#543449'),5,1);
    return t;
  }
  function gardenT(coat){
    const t=T(),orange=coat==='orange',shine=coat==='shiny';
    const shade=C(orange?'#d76836':shine?'#3281a2':'#483b3d'),light=C(shine?'#a5e3e7':'#fff0c9');
    const stem=[[0,0,0,.048],[0,0,.129,.068],[0,0,.286,.066],[orange?-.047:-.076,.009,.467,.063],
      [orange?-.066:-.125,0,.661,.069],[orange?-.054:-.094,0,.807,.074],[.009,0,.928,.083],[.111,0,.979,.097,.09],
      [.189,0,.985,.093,.082],[.257,0,.984,.067,.061],[.293,0,.969,0]];
    // 尾根露出沙面时也有弧形收口，低角度观察不再看见空心断面。
    if(!t.low){
      const bottom=[[0,-.008],[.034,-.005],[.048,0],[.0481,.003]].map(([r,h])=>
        Array.from({length:18},(_,j)=>[r*Math.cos(TAU*j/18),r*Math.sin(TAU*j/18),h]));
      grid(t,bottom,(i,j)=>mix(light,shade,.815-.183*i+.021*Math.sin(j)),MAT().flat);
    }
    sweep(t,stem,(s,a)=>{
      const upper=Math.sin(a),mask=sm(-.74,.35,upper);
      if(orange){
        const band=sm(-.34,-.11,Math.sin(36.41*s-.651*upper))*(1-sm(.696,.768,s));
        const rim=sm(.163,.015,Math.abs(Math.sin(36.41*s-.66*upper)+.211));
        const hue=mix(C('#ff9a42'),shade,.428*(1-mask)+.512*rim);
        return mix(light,hue,Math.max(band,sm(.742,.793,s)*mask));
      }
      const c=mix(light,shade,.117*mask);
      if(s<.755){
        // 两个标志性侧斑刻在皮肤上，背向一侧另有细密的错列小点。
        const x=Math.cos(a),lateral=sm(.51,.966,Math.abs(x));
        const b=sm(1.14,.567,Math.hypot((s-.614)/.044,upper/.567))*lateral;
        const l=sm(1.19,.618,Math.hypot((s-.323)/.04,upper/.644));
        const small=sm(.677,1,Math.cos(71*s+3*a)*Math.cos(6*a-11*s));
        return mix(c,shade,Math.max(.912*b,.979*l,.974*small));
      }
      return mix(c,C('#ff9c73'),sm(-.86,-.29,upper)*sm(.14,-.12,upper)*.64);
    },t.low?16:26,t.low?4:8);
    const A=stem.slice(0,7).map(([x,y,z,r],i)=>[x-r*.86,y,z+i*.004]);
    film(t,A,A.map(([x,y,z],i)=>[x-.041*Math.sin(i/6*Math.PI),y,z+.016]),mix(shade,light,.64),light,.01,2);
    if(!t.low)for(const d of [-1,1]){
      const fin=[[.078,.076*d,1.006],[.093,.084*d,.982],[.104,.078*d,.954]];
      film(t,fin,[[.056,.102*d,1.012],[.041,.132*d,.961],[.079,.124*d,.934]],mix(shade,light,.467),light,.011*d,3);
    }
    for(const d of [-1,1]){
      eye(t,[.191,d*.079,1.007],.043,[.58,d,.23],orange?'#ffbd54':'#5fb6be',light);
      dot(t,[.254,d*.047,1.026],[.62,d,.72],.007,.005,shade);
      for(let i=0;i<3;i++)dot(t,[.099+i*.018,d*.091,.994-i*.013],[0,d,0],.0054,.0054,light);
    }
    tube(t,[[.226,-.08,.955],[.265,-.052,.951],[.287,0,.944],[.265,.052,.951],[.226,.08,.955]],.004,.004,'#563745',MAT().flat);
    return t;
  }

  /* ---------- 鱼 ---------- */
  // 每种鱼按尾柄、腰、肩、鳃盖、前额和口裂单独塑形。h、z、w 依次为半身高、
  // 中线高和半宽，单位是体长的千分之一。背线和腹线可以独立折向，不把截面等比缩放。
  // 各行末尾是眼窝位置和大小、背鳍前后端/高度/后倾、尾鳍长/半展/轮廓、胸鳍长/展宽。
  const stations=[0,.095,.21,.39,.58,.735,.84,.914,.97,.994,1];
  const fishPlans={
    crucian:[
      [46,76,147,218,233,191,142,92,46,22,0],[0,2,7,17,25,16,10,4,0,-2,-3],
      [20,31,50,78,93,89,76,55,33,17,0],[.846,.28,.049],[.708,.223,.129,.103],[.275,.206,'fan'],[.185,.12]],
    carp:[
      [54,78,131,179,207,174,134,94,58,32,0],[0,3,12,41,47,23,0,-18,-27,-32,-35],
      [27,43,63,94,119,118,97,75,47,28,0],[.853,.31,.043],[.725,.162,.119,.113],[.322,.204,'fork'],[.197,.131]],
    goldcarp:[
      [39,61,99,161,182,152,118,87,51,28,0],[0,4,21,62,73,48,26,7,-7,-13,-16],
      [24,33,56,97,115,109,96,68,46,27,0],[.854,.30,.049],[.745,.248,.155,.168],[.407,.253,'lyre'],[.251,.156]],
    koi:[
      [40,64,101,144,165,165,135,99,61,34,0],[0,1,1,9,22,17,9,-3,-6,-11,-13],
      [30,45,76,117,134,138,123,95,59,34,0],[.844,.33,.053],[.674,.252,.079,.11],[.331,.213,'veil'],[.22,.17]],
    bitterling:[
      [43,64,149,263,271,202,139,91,49,22,0],[0,2,4,-5,7,16,15,20,27,28,29],
      [21,25,46,68,81,85,71,59,36,22,0],[.837,.32,.061],[.598,.243,.159,.178],[.238,.181,'dart'],[.155,.085]],
    goldfish:[
      [59,103,198,291,321,287,226,161,94,45,0],[0,17,28,24,14,-7,-25,-34,-32,-30,-28],
      [38,57,128,201,239,228,197,147,82,45,0],[.839,.22,.088],[.692,.254,.214,.137],[.501,.315,'double'],[.192,.177]],
    sakura:[
      [31,57,122,194,217,188,142,90,47,23,0],[0,0,-10,-16,-8,4,6,5,6,5,4],
      [18,31,48,76,97,93,83,66,42,24,0],[.845,.25,.06],[.695,.404,.17,.143],[.34,.268,'petal'],[.206,.117]],
    // 潮纹虾虎鱼。宽扁前额，略上翘的吻，伏在石面时腹鳍在胸鳍正下方支撑。
    goby:[
      [56,62,77,85,107,118,105,78,49,23,0],[0,-5,-3,-9,-8,-3,4,8,12,20,22],
      [23,33,55,78,105,125,116,94,65,28,0],[.868,.78,.04],[.675,.494,.074,.041],[.216,.114,'round'],[.216,.122]],
    mackerel:[
      [37,41,74,98,110,113,105,86,62,31,0],[1,1,0,7,9,11,6,0,-5,-11,-15],
      [17,20,36,62,76,74,72,52,31,15,0],[.872,.39,.032],[.603,.41,.104,.076],[.231,.162,'fork'],[.156,.064]],
    snapper:[
      [59,63,141,195,221,218,194,142,80,38,0],[0,4,18,41,51,56,39,25,3,-21,-32],
      [28,34,54,82,103,97,85,65,34,17,0],[.825,.31,.043],[.783,.15,.111,.087],[.276,.20,'fork'],[.244,.086]],
    char:[
      [56,47,89,122,138,144,113,83,51,31,0],[0,-2,1,9,8,6,7,4,0,-1,8],
      [20,21,41,73,89,86,71,48,31,13,0],[.883,.31,.033],[.571,.335,.105,.105],[.244,.145,'round'],[.133,.087]],
    silvercod:[
      [39,46,73,109,139,150,137,96,71,41,0],[0,3,12,16,20,24,23,22,15,11,1],
      [26,24,43,67,83,87,89,65,51,23,0],[.861,.48,.043],[.741,.198,.094,.092],[.216,.15,'round'],[.163,.105]],
    caver:[
      [59,64,91,121,143,144,134,91,63,24,0],[3,5,4,8,11,22,25,21,14,8,-2],
      [33,34,50,62,79,83,89,78,61,27,0],[.887,.28,.025],[.512,.352,.099,.061],[.194,.149,'fork'],[.148,.071]],
    darter:[
      [41,43,69,101,116,130,116,93,61,37,0],[1,1,0,3,4,8,10,17,18,26,36],
      [25,31,42,68,72,79,73,54,34,13,0],[.842,.48,.041],[.538,.355,.087,.068],[.29,.189,'fork'],[.183,.095]],
    reef:[
      [45,69,173,271,291,244,175,112,59,25,0],[0,-2,-4,25,57,42,16,-4,-16,-24,-27],
      [19,29,51,83,98,89,74,54,32,19,0],[.817,.42,.059],[.799,.116,.145,.171],[.24,.19,'round'],[.194,.109]],
    grass:[
      [51,71,95,113,129,132,123,113,73,34,0],[0,3,7,11,17,17,14,12,9,6,4],
      [28,43,66,98,108,106,93,78,53,29,0],[.851,.29,.038],[.552,.397,.098,.107],[.292,.162,'fork'],[.181,.1]],
    minnow:[
      [32,45,64,89,103,90,71,48,28,15,0],[0,-3,-4,1,9,4,0,-4,-5,-4,-3],
      [21,29,35,47,58,61,55,39,29,15,0],[.841,.25,.038],[.568,.367,.095,.069],[.244,.135,'dart'],[.133,.072]],
    medaka:[
      [57,69,93,126,127,109,87,60,29,13,0],[0,6,14,17,21,29,42,54,64,69,71],
      [21,26,41,56,66,74,66,51,32,18,0],[.819,.25,.053],[.311,.148,.078,.063],[.193,.13,'fan'],[.132,.073]],
    icefish:[
      [23,34,46,63,75,83,73,62,43,21,0],[0,-3,-8,-11,-8,5,17,23,29,32,34],
      [14,21,30,44,51,55,56,48,34,21,0],[.832,.33,.036],[.388,.257,.07,.084],[.241,.117,'dart'],[.145,.069]],
    trout:[
      [49,77,111,147,153,134,109,86,56,28,0],[0,2,4,4,9,6,3,0,-1,-4,-6],
      [27,40,52,78,94,96,81,63,42,20,0],[.854,.35,.043],[.604,.386,.105,.08],[.224,.173,'trout'],[.165,.093]],
    glowfish:[
      [25,54,106,159,189,151,121,77,38,19,0],[0,-10,-12,-20,-21,-11,-2,9,18,23,26],
      [15,29,44,73,91,93,81,57,37,19,0],[.842,.27,.058],[.496,.263,.149,.181],[.339,.243,'lyre'],[.171,.118]],
    mandarin:[
      [57,83,141,202,224,206,174,133,86,37,0],[0,3,15,52,54,35,22,17,18,21,24],
      [30,43,68,105,128,132,126,104,73,43,0],[.809,.403,.053],[.788,.141,.128,.068],[.25,.16,'round'],[.201,.12]],
    puffer:[
      [29,54,148,261,304,289,249,184,104,51,0],[0,-4,-14,-38,-44,-35,-16,0,9,12,14],
      [21,42,127,236,281,276,231,172,99,56,0],[.827,.43,.074],[.341,.212,.106,.075],[.186,.124,'round'],[.18,.116]],
    yellowcat:[
      [36,52,86,125,138,127,112,96,65,32,0],[0,-1,-3,16,29,9,0,-8,-12,-16,-18],
      [23,33,57,91,121,142,134,113,79,41,0],[.829,.436,.045],[.684,.485,.157,.082],[.239,.15,'fork'],[.182,.151]],
    catfish:[
      [29,48,74,106,122,113,99,81,58,31,0],[0,-7,-9,-11,-13,-18,-17,-8,-1,4,7],
      [23,35,47,67,115,155,181,166,114,73,0],[.847,.487,.041],[.674,.565,.064,.051],[.19,.094,'round'],[.15,.166]],
    loach:[
      [37,48,65,81,87,79,68,55,37,21,0],[0,-3,-6,-6,0,4,-3,-10,-19,-26,-29],
      [20,25,44,59,67,72,68,53,35,21,0],[.865,.48,.029],[.509,.358,.078,.06],[.181,.09,'round'],[.115,.068]],
    mooneel:[
      [3,17,34,47,59,62,65,62,44,24,0],[0,-3,-4,-4,-1,0,2,4,0,-1,-3],
      [2,11,24,36,47,51,54,46,36,21,0],[.909,.297,.028],[.719,0,.052,.021],[0,0,'ribbon'],[.088,.05]]
  };
  // 保形三次插值。口唇与尾柄附近的站距短，直接等距样条容易把下颚拉出尖刺。
  function profile(row,s){
    let i=0;
    while(i<stations.length-2 && stations[i+1]<s)i++;
    const gap=stations[i+1]-stations[i],u=(s-stations[i])/gap;
    const slope=j=>(row[j+1]-row[j])/(stations[j+1]-stations[j]);
    const tan=j=>{
      if(j===0||j===stations.length-1)return slope(i);
      const a=slope(j-1),b=slope(j);
      return a*b<=0?0:2*a*b/(a+b);
    };
    return (row[i]+(row[i+1]-row[i])*u*u*(3-2*u)+gap*u*(1-u)*((1-u)*tan(i)-u*tan(i+1)))*.001;
  }
  // 背、侧、陶瓷白腹线、鳍膜、鳍缘。保留图鉴的主色，通过鳃边暖反光和背部冷色分开体积。
  const washes={
    crucian: ['#495c68','#9cb5b3','#f8edda','#78949b','#ffd99f'],
    carp:    ['#76442d','#dba050','#fff0b3','#bb6637','#ffdda0'],
    goldcarp:['#ab542e','#fac43e','#fff7bc','#d98226','#fff5b4'],
    koi:     ['#92adb5','#f0ede6','#fff5db','#ed9e83','#fff6e6'],
    bitterling:['#436388','#95bbd3','#ffe9de','#e16877','#ffe6af'],
    goldfish:['#cf4424','#fc983a','#ffecaf','#ef5733','#ffecab'],
    sakura:  ['#aa5183','#f293b1','#fff0e3','#ec7394','#ffe8e6'],
    mackerel:['#233954','#53868b','#e2e9dd','#425b72','#f8eacc'],
    snapper: ['#8e4846','#dc9076','#f7e3d4','#a34a3e','#f6ccaa'],
    goby:    ['#66503e','#bf9964','#fff0c7','#9d7361','#ffdda1'],
    char:    ['#27354c','#6f857d','#ff9965','#a44039','#fff8e5'],
    silvercod:['#34485c','#7fa3ad','#f4fbfa','#60838a','#e0eee6'],
    caver:   ['#b4768c','#edbcae','#ffeae0','#e7a7aa','#fff1e8'],
    darter:  ['#374758','#769e99','#f6deae','#b1693e','#f8dbab'],
    reef:    ['#253e5c','#3d8993','#fae6b5','#d6754b','#f4d987'],
    grass:   ['#3f5943','#9ca563','#f8edc6','#85734d','#f6cd84'],
    minnow:  ['#575440','#c1b37a','#fff3d6','#93775b','#ffe1a3'],
    medaka:  ['#5b8d89','#b8dbc7','#fff8de','#84b9b3','#ffdfaa'],
    icefish: ['#7faccd','#d3f2f4','#fffdfa','#78abcf','#eeffff'],
    trout:   ['#406056','#8bb4ae','#fff2db','#b96060','#ffddba'],
    glowfish:['#283766','#298aa3','#c1f5ea','#167996','#85ffea'],
    mandarin:['#465133','#b2a456','#ffecb3','#826336','#ffc359'],
    puffer:  ['#526649','#c0a95f','#f7ebd4','#d39752','#f6ddac'],
    yellowcat:['#604539','#d0a248','#f1dba9','#a86d43','#f3c678'],
    catfish: ['#282838','#525976','#e8c4ad','#393551','#e0a982'],
    loach:   ['#66422d','#bc8752','#ffe2a8','#94623e','#ffc476'],
    mooneel: ['#22154b','#4359a4','#a2cdf8','#5d7ae0','#aaffff']
  };
  function pigment(id,colors){
    const [back,flank,belly,,rim]=colors,rose=C('#f7946f'),shine=C('#fffbdd');
    const red=C('#e24732'),warm=C('#f77437'),dark=C('#272744'),mint=C('#8afde1');
    return (s,a,j)=>{
      const y=Math.sin(a),side=Math.cos(a);
      const root=sm(.08,.31,s)*(1-sm(.69,.8,s));
      const line=y-.048+.08*Math.sin(s*5);
      const band=(x,w,soft=.08)=>1-sm(w,w+soft,Math.abs(x));
      const dab=(x,z,w,h)=>sm(1.08,.64,((s-x)/w)**2+((y-z)/h)**2);
      const cheek=dab(.79,-.23,.109,.38);
      let color=mix(belly,flank,sm(-.68,-.04,y));
      color=mix(color,back,sm(.28,.95,y)*.88);
      color=mix(color,shine,root*.19*band(line-.32,.055,.2));
      color=mix(color,rose,cheek*.43);
      const stripe=(c,k)=>{color=mix(color,c,sm(0,.94,k));};
      switch(id){
        case 'koi': {
          // 三段朱砂和不规则墨斑跨过脊背，两侧错位。
          const offset=.038*side+.023*Math.sin(a*4+s*11)+.013*Math.cos(7*a+s*16);
          const rust=Math.max(dab(.163+offset,.81,.099,.86),dab(.298+offset,.76,.097,.66),dab(.586+offset,.73,.125,.73),dab(.542-offset*.4,.269,.085,.47),dab(.817,.89,.094,.5));
          color=mix(color,mix(red,warm,.37*(1-y*y)),rust);
          stripe(dark,Math.max(dab(.366+side*.06,.36,.059,.41),dab(.706+side*.038,.51,.047,.47),dab(.223,-.11,.032,.17)));
          break;
        }
        case 'goldfish':stripe(red,.76*sm(.21,.92,y+.23*Math.sin(11*s)));stripe(shine,.64*dab(.51,-.61,.31,.47));break;
        case 'goldcarp':stripe(rim,.76*band(line-.13,.09)*root);break;
        case 'bitterling':stripe(C('#e36392'),.89*band(line+.085,.13,.22)*sm(.07,.4,s)*(1-sm(.6,.81,s)));stripe(C('#1c6a89'),.77*band(line-.069,.096,.14)*(1-sm(.14,.43,s)));break;
        case 'sakura':stripe(C('#c54571'),.54*band(line+.083,.09,.22)*root);stripe(shine,.73*sm(.34,.95,Math.cos(27*s+3.3*y))*sm(.13,.67,y));break;
        case 'reef':{
          const warp=s+.05*y+.024*Math.cos(y*4+s*9);
          const nearest=Math.min(Math.abs(warp-.159),Math.abs(warp-.457)*.73,Math.abs(warp-.779));
          stripe(back,sm(.112,.074,nearest)*sm(-.8,-.29,y));
          stripe(C('#eab45d'),sm(.079,.041,nearest)*sm(-.58,.027,y));
          stripe(C('#163c56'),.87*dab(.26,.455,.083,.481));
          break;
        }
        case 'mackerel':{
          const arc=.19+.105*Math.sin(5.13*s-1.62);
          stripe(back,.43*sm(.173,.652,y-arc+.071*Math.sin(42*s+y*3)));
          stripe(shine,.58*band(y-arc+.17,.041,.167)*root);
          break;
        }
        case 'snapper':
          stripe(C('#af5850'),.48*sm(.52,.976,y-.247*Math.cos(23*s))*root);
          stripe(shine,.46*band(y+.32*Math.sin(4*s-.9),.08,.33)*root);
          break;
        case 'darter':
          stripe(back,.59*band(line,.103,.117)*root);
          stripe(C('#b46d42'),.53*band(line+.347,.079,.218)*root);
          break;
        case 'minnow':stripe(back,.84*band(line-.01,.122,.22)*(1-sm(.72,.9,s)));stripe(shine,.58*band(line-.29,.088,.12));break;
        case 'goby':{
          const x=s+.018*Math.sin(7*a+8*s);
          const saddle=sm(.14,.99,Math.cos(36*x-2.26))*(1-sm(.73,.88,s));
          stripe(mix(back,dark,.25),saddle*(.22+.62*sm(.03,.52,y))+.44*band(line,.08,.15)*root);
          stripe(shine,.52*band(line+.29,.018,.14)*sm(.05,.21,s));
          stripe(C('#a45d36'),.64*dab(.743,.02,.094,.43));
          break;
        }
        case 'medaka':stripe(shine,.65*band(line-.15,.087,.23));stripe(C('#d59b67'),.75*band(line+.13,.069,.16)*root);break;
        case 'icefish':stripe(C('#629dc5'),.8*band(line,.062,.26)*sm(.06,.25,s)*(1-sm(.65,.84,s)));stripe(shine,.91*band(line-.26,.072,.16));break;
        case 'trout':stripe(C('#e36577'),.82*band(line+.089,.117,.267)*sm(.015,.25,s)*(1-sm(.72,.844,s)));break;
        case 'glowfish':stripe(C('#22426c'),.8*band(line-.066,.29,.32));stripe(mint,band(line-.108,.094,.16));break;
        case 'yellowcat':stripe(back,.89*sm(.21,.77,Math.sin(24*s+1.2*y+Math.sin(7*y+5*s)*.45))*sm(-.44,.46,y));break;
        case 'catfish':stripe(C('#997675'),.52*band(line+.23,.067,.18)*root);break;
        case 'mandarin':stripe(C('#383621'),sm(.09,.68,Math.sin(25*s+y*1.14+Math.sin(6*s-5*y))*Math.cos(y*3.7+s*11))*sm(-.68,-.07,y));stripe(back,.86*band(s-.745-y*.138,.038,.052));break;
        case 'puffer':stripe(back,.7*sm(.28,.75,y-.136*Math.cos(29*s)));stripe(shine,.79*sm(-.03,-.43,y));break;
        case 'loach':stripe(C('#623726'),.85*band(line,.127,.26));stripe(shine,.58*band(line-.37,.116,.13));break;
        case 'mooneel':stripe(C('#a5f7f9'),.73*band(line-.25,.081,.22));break;
      }
      // 交错的笔触在体表低对比地起伏。近看的实鳞和星点另按皮肤坐标落笔。
      const scale=hs(Math.round(s*33)+j%2,j);
      return mul(color,1+(.094*scale-.051)*root-(.049+.06*root)*sm(.78,.983,y)).map(v=>Math.min(1,v));
    };
  }
  function fishT(id,look,lod=1){
    const [heights,midline,widths,orbit,dorsal,tail,flipper]=fishPlans[id]||fishPlans.crucian;
    const t=T(),M=MAT(),low=!lod;
    const colors=(washes[id]||[look[0],look[0],look[1],look[2],'#fce8c5']).map(C);
    const [back,body,belly,finColor,rim]=colors;
    const section=s=>[s-.5,profile(midline,s),profile(heights,s),profile(widths,s)];
    const slender=heights[4]<177 && id!=='koi';
    const count=low?8:slender?16:id==='koi'?24:20;
    const subdiv=low?[1,1,1,1,1,1,1,1,1,1]:
      slender?[2,2,3,3,3,3,3,2,2,1]:id==='koi'?[3,4,7,7,6,4,3,2,2,1]:[2,3,4,4,3,3,3,2,2,1];
    const S=[-.009];
    for(let i=0;i<subdiv.length;i++)for(let j=0;j<subdiv[i];j++)
      S.push(stations[i]+(stations[i+1]-stations[i])*j/subdiv[i]);
    S.push(1);
    const P=S.map(s=>{
      const [x,z,h,w]=section(Math.max(0,s));
      return Array.from({length:count},(_,j)=>{
        if(s<0)return [s-.5,0,0];
        const a=j*TAU/count,up=Math.sin(a);
        const spread=id==='catfish'?.3*sm(.59,.9,s):id==='puffer'?-.11:.045;
        return [x,Math.cos(a)*w*(1+up*up*spread),z+h*up];
      });
    });
    const dye=pigment(id,colors);
    grid(t,P,(i,j)=>dye(S[i],j*TAU/count,j),M.flat);
    // 从已三角化的体表取点，按同一条对角线插值。鳃线、眉点和嘴唇不会悬在圆弧外。
    function skin(s,a,d,offset=.0014){
      let i=0;
      while(i<S.length-2&&s>S[i+1])i++;
      const f=(s-S[i])/(S[i+1]-S[i]);
      const j0=((d<0?Math.PI-a:a)/TAU+1)*count,j=Math.floor(j0)%count,k=(j+1)%count,g=j0-Math.floor(j0);
      const A=P[i][j],B=P[i+1][k],D=f<g?P[i][k]:P[i+1][j];
      const q=[0,1,2].map(c=>(1-Math.max(f,g))*A[c]+Math.min(f,g)*B[c]+Math.abs(f-g)*D[c]);
      q[0]+=offset*sm(.71,1,s);q[1]+=d*offset*Math.cos(a);q[2]+=offset*Math.sin(a);
      return q;
    }
    const [socket,az,eyeR]=orbit;
    const gilded=['carp','goldcarp','goldfish','grass','crucian'].includes(id);
    const glow=id==='mooneel'||id==='glowfish';
    for(const d of [-1,1]){
      const center=skin(socket,az,d,-eyeR*(id==='goldfish'||id==='medaka'?.323:.247));
      const hue=glow?'#84d2d1':id==='sakura'?'#cb8d9b':gilded?'#d59a55':
        id==='catfish'||id==='loach'?'#b9966d':id==='bitterling'||id==='minnow'?'#87aba2':'#d4aa72';
      if(id!=='caver')eye(t,center,eyeR,[id==='catfish'?.237:.374,d,id==='goby'?.672:id==='catfish'?.481:.231],hue,null,true);
      if(low)continue;
      // 鳃盖外侧细线随颊弧渐收，前缘压上一笔反光。
      const cut=socket-(id==='mooneel'?.093:id==='mandarin'?.184:id==='catfish'?.16:.147);
      const edge=(w,o)=>Array.from({length:17},(_,j)=>{
        const a=-.775+j*.1015,s=cut+.057*(a-.1)**2+w*(.13+.87*Math.sin(j*Math.PI/16));
        return skin(s,a,d,o);
      });
      const seam=mix(mix(back,ink,.43),body,.22),reflect=mix(belly,rim,.5);
      const gillA=edge(-.004,.0031),gillB=edge(.004,.0031),gillC=edge(.012,.0031);
      grid(t,[gillA,gillB,gillC],(i,j)=>mix(i===2?reflect:seam,body,Math.abs(j-8)*.076),M.flat,false,d===1);
    }
    if(!low){
      // 整条口线从一侧绕到另一侧，中点沿下颌兜过吻端，避免左右嘴角在正面断开。
      const start=({goby:.878,mandarin:.822,catfish:.807,puffer:.965,mooneel:.924,loach:.928,
        medaka:.939,minnow:.933,trout:.877,reef:.942,grass:.897,goldfish:.928})[id]||.91;
      const corner=({goby:-.21,catfish:-.175,mandarin:-.143,grass:-.142,loach:-.067,medaka:.058,puffer:.014})[id]||-.049;
      const radius=Math.min(.0073,eyeR*.119);
      const lip=Array.from({length:21},(_,i)=>{
        const u=i*.1-1,v=Math.abs(u),s=.998-(.998-start)*u*u;
        const a=-Math.PI*.5*sm(.25,0,v)+corner*(1-sm(.25,0,v))-.197*Math.sin(v*Math.PI);
        return [...skin(s,a,u<0?-1:1,.0024),radius*(1-.62*sm(.77,1,v))];
      });
      sweep(t,lip,()=>mix(ink,back,.25),4,1);
    }
    // 用少数顺着身体起伏的小色片画鳞光、雀斑、鳃盖暖点。每片落在蒙皮的同一面。
    function mark(s,a,d,w,h,c,shine=false,style='spot'){
      const center=skin(s,a,d,.0021),pt=(x,z)=>skin(s+x*w,a+z*h,d,.0021);
      const norm=nrm(mul(cross(sub(pt(0,.5),center),sub(pt(.5,0),center)),d));
      const n=style==='spot'?9:4;
      const dots=Array.from({length:n},(_,j)=>{
        const u=j*TAU/n,x=Math.cos(u),z=Math.sin(u);
        return pt(x+(style==='petal'?z*.48:0),z*(style==='petal'?1+x*.53:1));
      });
      const shade=mul(c,.88);
      for(let j=0;j<n;j++)t.tri(center,dots[j],dots[(j+1)%n],norm,norm,norm,c,c,shade,shine?M.glow:M.flat);
    }
    for(const d of [-1,1]){
      if(!low){
        if(id!=='mooneel'&&id!=='icefish'){
          const freckle=mix(rim,cream,.54);
          for(let k=0;k<3;k++)mark(socket-.087+.018*k,-.11-.105*(k%2),d,.0065,.039,freckle,false,'glint');
        }
        if(id==='goby'){
          for(let i=0;i<22;i++){
            const x=.073+.038*i+.016*hs(i,d),a=-.256+.81*hs(d,i);
            mark(x,a,d,.007+.009*hs(i,6),.079,i%3?cream:back,false,'glint');
            if(i%4===0)mark(x+.018,a+.42,d,.018,.129,back);
          }
        }
        if(gilded||id==='bitterling'||id==='koi'){
          const scale=mix(body,cream,id==='goldcarp'?.69:.53);
          for(let j=0;j<3;j++)for(let i=0;i<8;i++){
            const s=.235+.052*i+.027*(j%2),a=.014+j*.236+.041*Math.sin(11*s);
            if(hs(j,i)>.82||id==='koi'&&i%3!==0)continue;
            const q=skin(s-.012,a,d,.0015);
            const n=[0,d*Math.cos(a),Math.sin(a)];
            const tint=mix(scale,body,.17+.46*hs(i,j));
            for(const k of [-1,1])t.tri(q,skin(s+.002,a+.082*k,d,.0013),skin(s-.005,a,d,.0015),n,n,n,tint,body,tint,M.flat);
          }
        }
        if(id==='sakura'){
          for(const [x,a,r] of [[.187,.05,.013],[.31,.35,.02],[.375,.18,.013],[.555,.532,.027],[.631,.29,.016],[.649,-.21,.011]]){
            mark(x,a,d,r,r*6.3,C('#ffeedc'),false,'petal');
          }
        }
        if(['trout','puffer','mandarin','loach','catfish','minnow','yellowcat'].includes(id)){
          const n=id==='trout'?17:id==='minnow'?6:id==='puffer'?13:9;
          const c=mix(ink,back,.33);
          for(let i=0;i<n;i++){
            const x=.138+i*.582/n+.021*hs(9,i);
            const a=id==='minnow'?.1:.22+.73*hs(i,8+d);
            const w=(.008+.01*hs(1,i))*(id==='puffer'?1.63:1);
            mark(x,a,d,w,Math.min(.214,w/heights[4]*1080),c);
          }
        }
        if(id==='mackerel')for(let k=0;k<13;k++){
          // 青花鲭的波带沿背脊分叉向侧线变窄。两道折边替代一串独立圆片。
          const x=.119+.044*k;
          const flank=(v,side)=>{
            const curve=.344+.994*v+.093*Math.sin(4*k+.673);
            const along=x+.008*Math.sin(v*8.447+k)+.012*v*v;
            const w=.0011+.0098*(.25+.75*Math.sin(v*2.042));
            const a=skin(along+side*w,curve,d,.0018);
            return [a,[0,d*Math.cos(curve),Math.sin(curve)]];
          };
          const c=mix(body,back,.807+.173*hs(k,11));
          for(let j=0;j<7;j++){
            const [a,n]=flank(j/7,-1),[b]=flank(j/7,1),[e,h]=flank((j+1)/7,-1),[f]=flank((j+1)/7,1);
            t.tri(a,b,e,n,n,h,c,c,back,M.flat);
            t.tri(e,b,f,h,n,h,back,c,c,M.flat);
          }
          if(k%4===1)mark(x+.014,.365,d,.006,.07,mix(cream,belly,.38),false,'petal');
        }
        if(id==='snapper'||id==='char'||id==='silvercod'){
          const glaze=id==='snapper'?C('#90c9cf'):id==='char'?C('#ffecc7'):mix(back,body,.23);
          for(let k=0;k<24;k++)mark(.195+(k%8)*.064+.016*Math.sin(52*k),.044+Math.floor(k/8)*.326+.137*Math.cos(25.6*k),d,.008+.004*(k%2),.063,glaze);
        }
        if(id==='darter')for(let k=0;k<8;k++){
          const x=.176+.064*k;
          mark(x,.08+.061*Math.sin(k),d,.018+.006*hs(k,d),.27+.187*hs(k,23),k%2?C('#36647c'):C('#d68c58'),false,'petal');
          if(k%2)mark(x+.011,.571,d,.008,.083,mix(rim,belly,.521),false,'glint');
        }
        if(id==='reef'){
          // 假眼有一圈浅色鳞，鼻梁保留细蓝线。深水也能辨别尾端和眼的方向。
          mark(.26,.481,d,.052,.306,ink);
          for(let k=0;k<13;k++){
            const a=k*TAU/13;
            mark(.26+.066*Math.cos(a),.481+.369*Math.sin(a),d,.009,.057,k%3?rim:belly,false,'glint');
          }
          for(let k=0;k<4;k++)mark(.733+.007*k,-.399-.106*k,d,.012,.071,back,false,'petal');
        }
      }
      if(glow){
        // 自发光只留在排灯和尾尖，暗处也可以看见鱼体自身的曲率。
        const spots=low?4:12;
        for(let k=0;k<spots;k++){
          const s=.082+.635*k/spots;
          mark(s,.15+.16*Math.cos(5*s),d,.0065+.003*(k%3===0),id==='mooneel'?.108:.061,C('#97ffea'),true,low?'star':'spot');
        }
      }
    }
    function median(start,end,height,tilt,type='back'){
      const spike=type==='crest',bottom=type==='anal',fat=type==='adipose',eel=type==='ribbon';
      const dir=bottom?-1:1;
      const steps=low?6:spike?22:eel||id==='mooneel'?20:fat?6:12,A=[],B=[];
      for(let i=0;i<=steps;i++){
        const f=i/steps,s=start+(end-start)*f,[x,z,h]=section(s),base=z+h*dir;
        let rise=Math.pow(Math.sin(f*Math.PI),.61)*(1.25-.78*f);
        let sweep=tilt*Math.sin(Math.PI*f)**.69;
        if(spike)rise*=low?.9:i%2?1:.66;
        if(id==='reef'||id==='puffer'||id==='catfish'&&bottom)rise=.93*Math.sin(f*Math.PI)**.57;
        if(id==='medaka'&&bottom)rise=(.62+.54*f)*Math.sin(f*Math.PI)**.25;
        if(id==='bitterling')rise=(1.24-.64*f)*Math.sin(f*Math.PI)**.39;
        if(id==='grass'||id==='trout'&&!bottom)rise*=1.25-.64*f;
        if(id==='mooneel'){
          rise=(.92+.085*Math.sin(f*TAU*2))*Math.sin(f*Math.PI)**.48;
          sweep=.018*f;
        }
        const drape=low?1:(i%2?1:.977);
        A.push([x,0,base-.012*dir]);
        B.push([x-sweep,.004*Math.sin(f*Math.PI),base+height*rise*drape*dir]);
      }
      const bar=id==='reef'||id==='mandarin'||id==='bitterling';
      const pigment=fat?mix(finColor,body,.67):finColor;
      film(t,A,B,pigment,rim,.013,low?1:3,M.flat,(c,u,f)=>{
        if(id==='goby'&&f>.44&&f<.91)return mix(c,back,.46+.27*Math.sin(u*28));
        if(bar&&f>.51&&f<.84)return mix(c,back,.89);
        if(id==='goldfish'||id==='koi')return mix(c,cream,sm(.41,1,u)*.37);
        if(glow)return mix(c,rim,.43*f);
        return c;
      });
    }
    // 背、臀鳍各有不同的起止。鳜鱼是真正的硬棘和第二背鳍，鳗是连续的裙边。
    if(id==='mandarin'){
      median(.788,.411,.136,.059,'crest');
      median(.411,.14,.1,.074);
    }else if(id==='goby'){
      median(...dorsal);
      median(.452,.133,.093,.051);
    }else median(...dorsal,id==='mooneel'?'ribbon':'back');
    if(id==='trout'||id==='yellowcat')median(id==='yellowcat'?.374:.226,.117,id==='trout'?.041:.054,.048,'adipose');
    const [from,to,rise,tilt]=({
      goby:[.442,.143,.06,.045],catfish:[.541,.009,.084,.044],loach:[.317,.181,.041,.066],mooneel:[.535,0,.036,.013],
      reef:[.519,.129,.092,.143],bitterling:[.535,.208,.152,.148],medaka:[.508,.12,.083,.069],
      puffer:[.313,.199,.079,.062],mandarin:[.409,.17,.103,.077],goldfish:[.336,.154,.121,.141],
      sakura:[.472,.179,.113,.136],glowfish:[.478,.111,.114,.119]
    })[id]||[.336,.211,heights[4]*.00047,.073];
    median(from,to,rise,tilt,'anal');
    const [reach,span,style]=tail;
    if(style!=='ribbon'){
      // 按射线展开尾叶，凹口、长叶、圆扇以及两片分向两侧的裙尾都保留完整的尾柄连接。
      const [notch,peak,tip,arc]=({
        round:[.91,.976,.22,.75],trout:[.85,1.25,.34,.77],fan:[.76,1.17,.37,.71],
        fork:[.51,1.29,.27,.69],dart:[.397,1.31,.18,.68],lyre:[.38,1.36,.24,.682],
        veil:[.648,1.34,.37,.708],petal:[.53,1.26,.23,.65],double:[.761,1.275,.38,.669]
      })[style];
      const layers=style==='double'?[-1,1]:[1],rayCount=low?10:style==='double'?24:20;
      for(const d of layers){
        const A=[],B=[];
        for(let j=0;j<=rayCount;j++){
          const u=j/rayCount*2-1,a=Math.abs(u),wave=style==='double'||style==='veil';
          let r=a<arc?notch+(peak-notch)*sm(-.057,arc,a):peak+(tip-peak)*sm(arc,1.16,a);
          r*=1+(style==='lyre'?.125:.047)*u;
          if(wave)r*=1+.046*Math.cos(u*12);
          if(!low)r*=j%2?1:.965;
          const angle=u*1.153;
          const x=-.5-reach*r*Math.cos(angle),z=span*Math.sin(angle)*r;
          const y=d*(style==='double'?.113*(1.2-.38*Math.cos(u*4))*(1-.4*a):.012*Math.cos(4*u));
          A.push([-.48,.002*d,heights[0]*.00097*u]);
          B.push([x,y,z]);
        }
        film(t,A,B,finColor,rim,d*(style==='double'?.071:.024),4,M.flat,(c,u,f)=>{
          if(id==='koi')return mix(c,cream,.68*sm(.21,.94,f)+.19*sm(.48,.98,u));
          if(style==='double')return mix(c,cream,.52*sm(.41,.98,f));
          if(id==='reef'&&f>.64&&f<.95)return back;
          if(glow)return mix(c,rim,f*f*.78);
          return c;
        });
      }
    }
    // 胸鳍不离开鳃盖，薄膜随鳍条向体后弯。河豚的胸鳍更接近小扇子。
    for(const d of [-1,1]){
      const [l,w]=flipper,N=low?3:8,A=[],B=[];
      const s0=socket-(id==='mooneel'?.124:id==='mandarin'?.191:.174);
      const fan=id==='puffer'||id==='goby'||id==='goldfish'||id==='koi';
      for(let i=0;i<=N;i++){
        const u=i/N,f=Math.sin(u*Math.PI)**.69;
        const q=skin(s0+.028*u,-.398+.51*u,d,-.005);
        A.push(q);
        B.push([q[0]-l*(.368+.55*f+.117*u),q[1]+d*w*(.45+.53*f),q[2]-l*((fan?.714:.521)-u*(fan?.671:.312))]);
      }
      film(t,A,B,finColor,rim,d*w*.197,3);
      if(id!=='puffer'&&id!=='mooneel'){
        const A=[],B=[],size=id==='reef'?.166:id==='bitterling'?.12:l*.552;
        for(let j=0;j<=(low?2:4);j++){
          const u=j/(low?2:4),v=Math.sin(u*Math.PI);
          const q=skin((id==='goby'?.657:id==='mandarin'||id==='reef'?.586:.435)+.069*u,-1.38+.35*u,d,-.006);
          A.push(q);
          B.push([q[0]-size*(1.01+.19*v-.41*u),q[1]+d*(.018+.035*u),q[2]-size*(.46+.21*v+.27*u)]);
        }
        film(t,A,B,finColor,rim,d*.012,2);
      }
    }
    // 肉须从口角后掠，长须有独立弧度，短须贴近下颌。
    const whiskers=({carp:[.114,.052],koi:[.098,.054],goldcarp:[.126,.048],catfish:[.39,.2],yellowcat:[.272,.17,.095],loach:[.094,.085,.069]})[id];
    if(whiskers)for(const d of [-1,1])for(const [i,L] of whiskers.entries()){
      if(low&&i)continue;
      const q=skin(.957+i*.012,-.21-i*.401,d,-.004),curl=(id==='catfish'||id==='yellowcat')&&i===0;
      const arc=(f,u,h)=>[q[0]+L*f,q[1]+d*L*u,q[2]+L*h];
      const pts=[q,arc(.253,.296,.032-i*.202),
        arc(curl?.281:.413,.664,-.082-i*.234),arc(curl?-.083:.219,.967,-.399-i*.226)];
      const stem=mix(back,body,.25);
      if(low)tube(t,pts,.0078,.0012,stem,M.flat,4);
      else sweep(t,pts.map((p,j)=>[...p,[.0078,.0063,.0046,.0009][j]]),
        (u,a)=>mix(stem,body,.284*u+.133*(.5+.5*Math.cos(a))),5,curl?6:4,M.flat);
    }
    if(id==='puffer'){
      // 背部点斑和浅腹细刺分开，刺根藏在体表下面。
      for(const d of [-1,1])for(let i=0;i<(low?7:19);i++){
        const s=.257+.535*hs(4,i),a=-.27-1.14*hs(7,i);
        const q=skin(s,a,d,-.004),out=nrm([(s-.596)*2.7,d*Math.cos(a),Math.sin(a)]);
        tube(t,[q,q.map((x,k)=>x+out[k]*.037)],.012,.0008,mix(belly,body,.37),M.flat,low?3:4);
      }
    }
    return t;
  }
  /* ---------- 河虾和小龙虾 ---------- */
  function shrimpT(look,clawed=true){
    const t=T(),mt=MAT().flat;
    const base=C(look[0]),back=C(clawed?'#ad3431':'#598889'),bright=C(clawed?'#ff9264':'#d2ece1');
    const belly=C(clawed?'#ffbb8d':'#ffe8c2'),feet=mix(back,bright,.48);
    const body=[[-.438,0,-.1,.025,.025],[-.351,0,-.033,.052,.044],[-.242,0,.031,.066,.061],
      [-.128,0,.072,.082,.076],[.016,0,.088,.09,.094],[.143,0,.071,.096,.108],
      [.25,0,.062,.086,.091],[.328,0,.068,.055,.056],[.413,0,.116,0]];
    if(clawed)for(const q of body){q[3]*=1.27;if(q[4])q[4]*=1.1;}
    // 让下一片腹甲压住上一片，亮边、暗缝直接在主网格上，避免游动时分离。
    const keys=[];
    for(let i=0;i<8;i++){
      const p=body[i],q=body[i+1];
      keys.push(p);
      if(i<5&&!t.low){
        const mid=blendPoint(p,q,.46),edge=blendPoint(p,q,.804);
        edge[3]+=.007;edge[4]+=.006;
        keys.push(mid,edge,blendPoint(p,q,.936));
      }
    }
    keys.push(body.at(-1));
    sweep(t,keys,(s,a)=>{
      const y=Math.sin(a),c=mix(belly,mix(base,back,sm(.35,1,y)*.64),sm(-.82,-.07,y));
      const glint=sm(-.12,.96,Math.sin(14*s+2*y))*sm(-.35,.57,y);
      if(!t.low&&s<.854){
        const band=Math.round(s*(keys.length-1))%4;
        if(band===2)return mix(c,bright,.8);
        if(band===3)return mix(c,back,.71);
      }
      return mix(c,bright,.081+.47*glint);
    },14,t.low?2:1);
    for(let i=-2;i<=2;i++){
      const k=Math.abs(i);
      if(t.low&&k===1)continue;
      sweep(t,[[-.367,i*.008,-.047,.014,.008],[-.476+.014*k,i*.042,-.107,.045,.017],
        [-.561+.021*k,i*.066,-.129,.035,.009],[-.583+.023*k,i*.067,-.134,0]],
        (u,a)=>mix(back,bright,.32+.58*sm(.53,.96,u)+.065*Math.sin(3*a)),7,2);
    }
    for(const d of [-1,1]){
      tube(t,[[.275,d*.032,.086],[.328,d*.064,.131]],.022,.021,base,mt);
      eye(t,[.338,d*.068,.134],.031,[1,d*.77,.35],clawed?'#f9b151':'#68c8c3');
      for(let i=0;i<(t.low?1:2);i++){
        const l=i?.6:1;
        tube(t,[[.323,d*.019,.078],[.402,d*.056,.115],[.351+.283*l,d*.134,.214-i*.12],
          [.361+.471*l,d*.232,.178-i*.134],[.352+.63*l,d*.312,-.021-i*.066]],.0058,.0013,i?feet:back,mt,4);
      }
      for(let k=0;k<4;k++){
        const x=.193-k*.068;
        tube(t,[[x,d*.036,.014],[x+.022,d*.11,-.014],[x+.03-k*.016,d*.145,-.089],[x+.061-k*.044,d*.168,-.134]],.012,.003,feet,mt,4);
      }
      if(clawed){
        const limb=(s,a)=>s>.85?belly:mix(back,base,sm(-.26,.8,Math.sin(a)));
        sweep(t,[[.197,d*.063,.034,.038],[.268,d*.183,.009,.031],[.395,d*.238,.026,.038],
          [.516,d*.23,.029,.071,.064],[.618,d*.18,.063,.045,.039],[.693,d*.122,.094,0]],limb,9,2);
        sweep(t,[[.532,d*.176,.05,.03],[.576,d*.125,.026,.032],[.642,d*.097,.035,.022],[.68,d*.093,.066,0]],limb,7,2);
      }
    }
    return t;
  }
  /* ---------- 螃蟹与寄居蟹 ---------- */
  function crabT(coat){
    const t=T(),mt=MAT().flat,hermit=coat==='hermit',blue=coat==='blue';
    const col=C(({blue:'#4c9ece',hermit:'#e57e51',red:'#ee6340',shiny:'#ffa940'})[coat]||'#b96d40');
    const dark=mix(col,ink,.53),light=mix(col,cream,.54),underside=C('#ffd59d');
    const shape=[[0,.034],[.7,.048],[.91,.072],[1,.102],[1.014,.127],[.948,.151],[.713,.216],[.374,.246],[0,.25]];
    const n=t.low?14:48;
    const shell=shape.map(([r,z])=>Array.from({length:n},(_,j)=>{
      const a=j*TAU/n,x=Math.cos(a),y=Math.sin(a),rim=sm(.76,1,r);
      const knife=.068*(j%2)*sm(.62,1,Math.abs(y))*rim;
      const spine=blue?.211*sm(.924,.997,Math.abs(y))*rim:0;
      const bump=sm(.157,.239,z)*Math.sin(r*Math.PI);
      const boss=.021*(1-.51*Math.cos(7*a))*bump;
      const brow=.018*Math.cos(a*14)*sm(.871,.986,x)*rim;
      return [.22*r*x+.017*r*(1-x*x)+brow,.279*r*y*(1+.1*x+knife+spine),z+boss+.008*Math.sin(3*a)*r*.24];
    }));
    grid(t,shell,(i,j)=>{
      const a=j*TAU/n;
      if(i<3)return mix(underside,col,i*.18);
      if(i===3)return dark;
      if(i===4)return light;
      const rust=mix(dark,col,.617+.222*Math.cos(4*a+.8*i)+.116*Math.cos(9*a+i));
      const star=sm(.681,.989,Math.cos(11*a-3*i))*sm(4,6,i)*sm(8,7,i);
      return mix(rust,light,.714*star);
    },mt);
    if(hermit){
      // 斜挎在身后的卷壳，大开口靠背，尖顶朝后。
      const steps=t.low?22:43;
      const spiral=Array.from({length:steps+1},(_,i)=>{
        const f=i/steps,a=-1.16+f*TAU*2.18,r=.177*(1-f)**1.15;
        const x=r*Math.cos(a)-.168*f,y=-.225*f;
        return [-.135+.853*x-.522*y,.018+.522*x+.853*y,.326+r*Math.sin(a),.159*(1-f)**.86];
      });
      sweep(t,spiral,(s,a)=>{
        const ridges=.5+.5*Math.cos(a*3+.518*Math.sin(14*s));
        const vein=.5+.5*Math.sin(s*61+2.17*Math.sin(a*2)+.483*Math.cos(5*a));
        return mix(C('#965446'),C('#ffe6b8'),.179+.509*ridges+.257*vein);
      },13,1);
    }
    const limbColor=(s,a)=>{
      const joint=sm(.182,.89,Math.cos(17*s+.613*Math.sin(a)));
      const limb=mix(dark,col,.341+.641*sm(-.66,.58,Math.sin(a)));
      return mix(limb,light,.674*joint);
    };
    for(const d of [-1,1]){
      // 复眼从前甲两侧的眼窝探出。眼柄上段略微外张，给横举的上螯留出视线。
      sweep(t,[[.139,.077*d,.149,.041],[.168,.089*d,.225,.039],[.172,.094*d,.249,.031],
        [.179,.10*d,.278,.032],[.183,.106*d,.312,.043]],
        (s,a)=>mix(mix(col,dark,.322*sm(.7,.987,s)),light,
          (.091+.321*sm(.38,.656,s)*sm(.873,.642,s))*(.788+.211*Math.cos(a))),9,1);
      eye(t,[.186,d*.109,.338],.057,[1,d*.366,.253],'#ffce6c',col);
      for(let j=0;j<4;j++){
        const a=.05+j*.25;
        dot(t,[.132-j*.025,.152*d,.188+a*.034],[.38,.72*d,.65],.009,.008,light);
      }
      if(!t.low){
        // 触须从两眼内侧长出，口器收进甲缘下方。
        const bases=[[.175,.058*d,.186],[.193,.047*d,.211],[.229,.036*d,.225]];
        const arch=hermit?[.274,.109*d,.241]:[.244,.047*d,.246];
        const end=hermit?[.318,.287*d,.307]:[.294,.063*d,.269];
        tube(t,[...bases,arch,end],hermit?.007:.005,.0017,mix(col,light,.318),mt,6);
        tube(t,[[.193,.076*d,.081],[.222,.061*d,.106],[.229,.023*d,.116]],.014,.004,light,mt,6);
      }
      const count=hermit?3:4;
      for(let i=0;i<count;i++){
        const x=.093-i*.071,y=.152*d,first=t.p.length;
        const leg=[[x,y,.102,.029],[x,.266*d,.108,.034],
          [x+.038-i*.048,.356*d,.157,.026],[x+.039-i*.049,.379*d,.157,.033],
          [x+.062-i*.071,.429*d,.104,.023],[x+.081-i*.08,.463*d,.069,.018],
          [x+.097-i*.09,.479*d,.034,.013],[x+.091-i*.083,.493*d,.002,0]];
        if(blue&&i===3){
          leg[5][3]=.041;
          leg[6][3]=.067;
          leg[6][4]=.018;
        }
        sweep(t,leg,(s,a)=>s>.856?dark:limbColor(s,a),9,2);
        joint(t,first,d*(i%2?LEG:-LEG));
      }
      const claw=(s,a)=>{
        const fleck=sm(.52,.94,Math.cos(a*5+s*14))*sm(.331,.601,s);
        const grain=sm(.727,.963,Math.cos(11*a+1.82*s))*sm(.34,.526,s)*sm(.689,.51,s);
        const color=mix(limbColor(s,a),light,.261*sm(.41,.79,s)+.361*fleck+.474*grain);
        return mix(color,cream,sm(.697,.899,s));
      };
      const scale=hermit?(d>0?.732:1.204):blue?.907:1;
      let first=t.p.length;
      // 掌节贴近沙滩，钳指向内收拢，白点长在甲片上，随关节一起转。
      sweep(t,[[.077,.145*d,.088,.039],[.181,.298*d,.093,.042],[.291,.339*d,.126,.054],
        [.35,.316*d,.144,.079*scale,.092*scale],[.406,.253*d,.137,.059*scale,.064*scale],
        [.447,.209*d,.123,.035*scale],[.455,.183*d,.127,.028*scale],[.472,.156*d,.142,.014*scale],[.476,.148*d,.162,0]],claw,13,2);
      joint(t,first,d*CLAW);
      first=t.p.length;
      sweep(t,[[.351,.287*d,.187,.045*scale],[.374,.262*d,.226,.045*scale],[.416,.214*d,.237,.031*scale],
        [.448,.176*d,.222,.022*scale],[.461,.155*d,.205,.009*scale],[.465,.15*d,.194,0]],claw,11,2);
      joint(t,first,d*PINCER);
    }
    tube(t,[[.213,-.064,.15],[.225,0,.135],[.213,.064,.15]],.0045,.0045,dark,mt);
    return t;
  }
  /* ---------- 田螺 ---------- */
  function snailT(){
    const t=T(),mt=MAT().flat,brown=C('#75442e'),amber=C('#dc9b54'),skin=C('#92aa82');
    // 外唇压在软足上，绕横向偏轴收尖，正面、侧面都能看到螺线向里转。
    const n=t.low?25:51,rings=t.low?7:13,P=[];
    for(let i=0;i<=n;i++){
      const f=i/n,a=-.82+f*TAU*2.33,r=.164*(1-f)**1.18,w=.166*(1-f)**.83;
      const center=[-.056+Math.cos(a)*r-.144*f,.091-.318*f,.28+Math.sin(a)*r+.103*f];
      P.push(Array.from({length:rings},(_,j)=>{
        const b=TAU*j/rings;
        return [center[0]+w*Math.cos(b)*Math.cos(a),center[1]+w*Math.sin(b),center[2]+w*Math.cos(b)*Math.sin(a)];
      }));
    }
    grid(t,P,(i,j)=>{
      const f=i/n,b=j*TAU/rings;
      if(!i)return cream;
      const c=mix(brown,amber,.58+.24*Math.cos(4*b+i*.13)+.151*Math.cos(f*99));
      return mix(c,cream,.66*sm(.42,.89,Math.cos(b*3-.41+i*.13)));
    },mt,true,false);
    // 螺口露出的软足有独立的侧褶与浅腹。
    sweep(t,[[-.334,0,.048,0],[-.191,0,.051,.128,.049],[.052,0,.067,.165,.069],
      [.179,0,.098,.123,.097],[.274,0,.123,.095,.071],[.328,0,.118,0]],
      (s,a)=>Math.sin(a)<-.42?cream:mix(skin,brown,.24*sm(.15,.91,Math.sin(a))),14,3);
    for(const d of [-1,1]){
      tube(t,[[.249,.049*d,.147],[.303,.071*d,.206],[.359,.101*d,.253]],.019,.008,skin,mt);
      eye(t,[.358,.101*d,.253],.023,[.83,d*.55,.42],'#e7b960',skin);
      tube(t,[[.282,.058*d,.109],[.326,.087*d,.121],[.366,.132*d,.108]],.009,.002,skin,mt);
    }
    return t;
  }
  /* ---------- 河蚌 ---------- */
  function musselT(){
    const t=T(),mt=MAT().flat,back=C('#18334c'),sea=C('#4c9891'),n=t.low?14:28;
    // 每圈从壳顶向外长。两瓣在底部合拢，上缘外张，奶白珍珠层只露出窄边。
    const levels=t.low?[0,.42,.82,1,1.014,.944,.54,0]:[0,.15,.22,.33,.395,.48,.56,.67,.74,.82,.884,.931,.969,1,1.014,.97,.85,.67,.4,0];
    for(const d of [-1,1]){
      const P=levels.map((r,i)=>Array.from({length:n},(_,j)=>{
        const a=j*TAU/n,x=Math.cos(a),y=Math.sin(a);
        const shellX=-.148+.144*r+.298*x*r;
        const shellZ=.077+.127*y*r*(1+.36*x*r)+.041*x*r;
        const rim=.001+.041*sm(-.014,.18,shellZ);
        const bulge=i>levels.length*(t.low?.53:.72)?.78:1;
        const shellY=rim+.083*Math.sqrt(Math.max(0,1-r*r))*bulge;
        return [shellX,d*shellY,shellZ];
      }));
      grid(t,P,(i,j)=>{
        const a=j*TAU/n;
        if(i>levels.indexOf(1))return i===levels.indexOf(1)+1?C('#c1ebd3'):C('#ecceb5');
        const k=.33+.22*Math.sin(a-.27)+.142*Math.cos(a*5)+.338*(i%2);
        return mix(back,sea,Math.max(0,Math.min(.98,k)));
      },mt,true,d<0);
    }
    ell(t,[.095,0,.192],[.051,.042,.049],q=>mix(C('#d695ac'),cream,.54+.41*q[2]),mt,6,9);
    return t;
  }
  /* ---------- 草龟与玳瑁 ---------- */
  function turtleT(coat){
    const t=T(),mt=MAT().flat,hawks=coat==='hawks',shiny=coat==='shiny';
    const skin=C(hawks?'#d9934f':shiny?'#70c7c7':'#72b588'),dark=C(hawks?'#693a31':shiny?'#305974':'#254c46');
    const light=C(hawks?'#ffdb86':'#f9df9d'),edge=mix(skin,light,.56);
    const peak=hawks?.177:.216;
    const shell=(x,y,z)=>[x*.436,y*.326*(1+.096*x),z];
    const dome=(x,y)=>.098+peak*Math.max(.001,1-x*x-y*y)**.718;
    const n=t.low?18:32;
    const bands=[[0,.005],[.711,.017],[.935,.047],[1.01,.078],[1.023,.098],[.951,.125],[.927,.132],
      [.867,0],[.77,0],[.644,0],[.47,0],[.31,0],[0,0]];
    const P=bands.map(([r,z],i)=>Array.from({length:n},(_,j)=>{
      const a=j*TAU/n,x=r*Math.cos(a),y=r*Math.sin(a);
      const scallop=j%2===0&&i>=3&&i<=5?1-(hawks?.062:.026)*sm(.78,-.517,x):1;
      return shell(x*scallop,y*scallop,i<7?z:dome(x,y)-(t.low?0:.013));
    }));
    grid(t,P,(i,j)=>{
      if(i<3)return mix(light,dark,.114);
      if(i===3)return light;
      if(i<6)return mix(dark,edge,j%2?.76:.32);
      if(t.low)return mix(dark,skin,.66+.22*Math.sin(j*3+i));
      return dark;
    },mt);
    if(!t.low){
      // 甲桥、肋盾和中央脊盾沿曲率独立隆起。每块的生长环在中部略偏后。
      const plate=(outline,index)=>{
        const center=[0,1].map(k=>outline.reduce((s,a)=>s+a[k],0)/outline.length);
        const path=outline.flatMap((q,i)=>[q,blendPoint(q,outline[(i+1)%outline.length],.5)]);
        const paint=mix(dark,skin,.49+.23*hs(index,22));
        const patch=[.967,.924,.804,.672,.524,.416,.238,0].map((r,i)=>path.map(q=>{
          const [x,y]=blendPoint(center,q,r);
          const crown=(index<5?(hawks?.024:.009):.003)*(1-r);
          return shell(x-.043*(1-r),y,dome(x,y)+[0,.004,.006,.008,.007,.011,.012,.014][i]+crown);
        }));
        grid(t,patch,(i,j)=>{
          const sun=hs(index,j);
          const bronze=mix(paint,light,hawks?.324:.203);
          const tint=[mix(dark,paint,.29),bronze,paint,mix(paint,skin,.374),mix(paint,dark,.26),
            mix(paint,light,.177),mix(skin,paint,.333),mix(ink,paint,.872)];
          return mul(tint[i],i===7?1:.817+.208*sun+.116*Math.cos(3*j-index*.816));
        },mt,true,false);
      };
      const xx=[-.904,-.552,-.218,.174,.527,.904],yAt=i=>i===0||i===5?.117:i===1||i===4?.286:.341;
      for(let i=0;i<5;i++){
        const a=xx[i],b=xx[i+1],c=(a+b)*.5,y=Math.max(yAt(i),yAt(i+1))+.071;
        const X=yAt(i),Y=yAt(i+1);
        plate([[a,-X],[c,-y],[b,-Y],[b,Y],[c,y],[a,X]],i);
        for(const d of [-1,1]){
          const q=(u)=>[.938*Math.cos(Math.acos(xx[i]/.938)*(1-u)+Math.acos(xx[i+1]/.938)*u),
            d*.938*Math.sin(Math.acos(xx[i]/.938)*(1-u)+Math.acos(xx[i+1]/.938)*u)];
          plate([[a,d*X],[c,d*y],[b,d*Y],q(1),q(.5),q(0)],9+i);
        }
      }
    }
    let first=t.p.length;
    sweep(t,[[.228,0,.079,.111,.061],[.362,0,.112,.092,.078],[.467,0,.153,.089,.083],
      [.548,0,.179,.134,.115],[.617,0,.174,.129,.108],[.691,0,.16,.086,.061],
      [hawks?.742:.728,0,hawks?.135:.155,0]],(s,a)=>{
        const up=Math.sin(a);
        if(up<-.28)return light;
        const mask=sm(.368,.52,s)*(1-sm(.736,.882,s));
        const scales=sm(.27,.928,Math.cos(a*9+3*s)*Math.cos(38*s+Math.cos(5*a)));
        const depth=.231*sm(.34,.94,up)+.526*scales*sm(.29,.692,s);
        return mix(mix(skin,dark,depth),edge,mask*.77*sm(.45,.063,Math.abs(up-.114)));
      },24,4);
    joint(t,first,HEAD);
    for(const d of [-1,1]){
      first=t.p.length;
      eye(t,[.622,d*.108,.204],.045,[.68,d,.21],hawks?'#ed935c':'#85cd9c',skin);
      dot(t,[.693,d*.043,.208],[.66,d*.33,.82],.008,.006,dark);
      dot(t,[.52,d*.127,.192],[0,d,0],.018,.012,hawks?cream:'#f1a15a');
      joint(t,first,HEAD);
      // 前后鳍的局部坐标以不同的桡侧为起点，腹色需始终朝下。
      const hue=sign=>(s,a)=>{
        const ventral=-Math.sin(a)*sign;
        const scales=Math.cos(25*s+1.4*Math.cos(7*a))*Math.cos(5*a+3*s);
        const patch=mix(skin,dark,(hawks?.846:.477)*sm(.067,.821,scales));
        return mix(patch,light,.899*sm(.321,.813,ventral));
      };
      if(hawks){
        first=t.p.length;
        sweep(t,[[.21,.142*d,.081,.079,.052],[.249,.319*d,.066,.103,.04],[.179,.466*d,.053,.103,.034],
          [.046,.586*d,.023,.061,.021],[-.101,.649*d,.005,0]],hue(-d),18,5);
        joint(t,first,d*LEG);
        first=t.p.length;
        sweep(t,[[-.159,.117*d,.055,.08,.046],[-.25,.25*d,.049,.09,.033],
          [-.365,.333*d,.032,.065,.028],[-.451,.315*d,.008,0]],hue(-1),16,4);
        joint(t,first,-d*LEG);
      }else{
        for(const hind of [false,true]){
          first=t.p.length;
          const x=hind?-.207:.236,y=hind?.308:.339,s=hind?-1:1;
          sweep(t,[[x*.7,.146*d,.074,.068,.047],[x,.259*d,.078,.078,.063],
            [x+s*.053,y*d,.051,.064,.049],[x+s*.122,d*(y+.043),.031,.058,.03],
            [x+s*.17,d*(y+.074),.021,0]],hue(s),14,3);
          if(!t.low)for(let i=-1;i<=1;i++){
            const u=x+s*.129-i*.013,v=d*(y+.04)+.026*i;
            tube(t,[[u,v,.03],[u+.038*s,v+d*.027,.027],[u+.062*s,v+d*.038,.009]],.0125,.001,light,mt,4);
          }
          joint(t,first,d*s*LEG);
        }
      }
    }
    first=t.p.length;
    tube(t,[[.624,-.116,.145],[.678,-.092,.13],[.706,-.057,.124],[.72,0,.125],
      [.706,.057,.124],[.678,.092,.13],[.624,.116,.145]],.0045,.0045,'#604135',mt,5);
    joint(t,first,HEAD);
    tube(t,[[-.32,0,.071],[-.47,.014,.058],[-.556,.059,.041]],.042,.001,skin,mt);
    return t;
  }
  /* ---------- 蛙：让眼眶从颅顶延伸出来，横向口缝、鼓膜、前掌趾垫和后足蹼互相错开 ---------- */
  function frogT(coat){
    const t=T(),mt=MAT().flat,dart=coat==='dart',tree=coat==='tree';
    const g=C(({tree:'#4ac28f',dart:'#4ba4da',shiny:'#fac861'})[coat]||'#8cbf57');
    const shade=C(dart?'#1e244b':tree?'#265950':'#40714a'),belly=C('#fff1bc'),toes=C(tree?'#ffb354':dart?'#82d5dd':'#bdd177');
    const outline=[[-.261,.086,0,0],[-.185,.113,.117,.098],[-.101,.13,.145,.123],
      [-.041,.141,.158,.126],[.02,.136,.161,.119],[.101,.147,.179,.132],
      [.17,.154,.199,.14],[.215,.148,.202,.137],[.256,.143,.193,.127],
      [.298,.138,.166,.108],[.331,.139,.129,.077],[.354,.144,.078,.042],[.365,.146,0,0]];
    const N=t.low?outline:outline.flatMap((p,i)=>i<outline.length-1?[p,blendPoint(p,outline[i+1],.5)]:[p]);
    const n=t.low?12:40,P=N.map(([x,z,w,h])=>Array.from({length:n},(_,j)=>{
      const a=j*TAU/n,y=Math.cos(a),up=Math.sin(a);
      const brow=sm(.067,.19,x)*(1-sm(.217,.319,x))*sm(.27,.72,up)*sm(.16,.63,Math.abs(y));
      const band=sm(-.249,-.138,x)*sm(.192,-.004,x);
      const spine=sm(.143,.021,Math.abs(Math.abs(y)-.639))*sm(.049,.563,up);
      const bulk=tree?-.078:dart?-.136:.039;
      return [x,w*y*(1+bulk*band),z+h*up+brow*.07+band*(spine*.018+.026*up*bulk)];
    }));
    grid(t,P,(i,j)=>{
      const a=j*TAU/n,y=Math.sin(a),s=i/(P.length-1);
      let hue=mix(belly,g,sm(-.28,-.061,y));
      const mask=sm(.09,.378,s)*(1-sm(.716,.935,s))*sm(.347,.068,Math.abs(y-.289));
      hue=mix(hue,shade,mask*(tree?.921:.786));
      const spots=Math.sin(s*33+1.1*Math.cos(2*a))*Math.cos(8*a+s*6);
      if(dart&&s<.711&&y>0)hue=mix(hue,shade,.947*sm(.048,.51,spots));
      if(!dart&&s<.63&&y>.361){
        hue=mix(hue,shade,(tree?.394:.678)*sm(.236,.785,spots));
        const stripe=sm(.086,.011,Math.abs(Math.abs(Math.cos(a))-.632));
        const spine=sm(.132,.009,Math.abs(Math.cos(a)));
        hue=mix(hue,belly,(tree?.863*stripe:.376*stripe+.586*spine)*sm(.609,.457,s));
      }
      const cheek=sm(.147,.031,Math.abs(y-.032))*sm(.169,.517,s)*sm(.814,.689,s);
      return mix(hue,belly,(tree?.683:.416)*cheek);
    },mt);
    for(const d of [-1,1]){
      eye(t,[.245,d*.126,.27],tree?.071:.066,[1,d*.499,.218],dart?'#89beeb':tree?'#f49347':'#ebb051',g);
      dot(t,[.322,.064*d,.221],[.775,.31*d,.721],.01,.0065,shade);
      if(!t.low){
        // 鼓膜嵌在眼后。由暗边、浅褶和半凹的膜心组成。
        const disc=[[1,.177],[.897,.183],[.706,.187],[.572,.184],[0,.181]].map(([k,r])=>
          Array.from({length:16},(_,j)=>{
            const a=j*TAU/16,x=.034*k*Math.cos(a),z=.032*k*Math.sin(a);
            return [.126+x,d*(r+.174*x-.208*z),.18+z];
          }));
        grid(t,disc,(i,j)=>[shade,mix(g,belly,.276),mix(g,shade,.306),shade,mix(g,shade,.492)][i],mt,true,d>0);
      }
      const palm=tree?.071:dart?.049:.057;
      sweep(t,[[.081,.091*d,.141,.064],[.063,.17*d,.106,.05],[.131,.212*d,.061,.038],
        [.198,.23*d,.026,.02],[.235,.223*d,.023,.022,.018],[.253,.217*d,.016,0]],
        (s,a)=>mix(g,toes,.63*sm(.56,.95,s)),8,2);
      for(let j=-1;j<=1;j++){
        const u=.278-.014*Math.abs(j),v=(.219+j*palm)*d;
        tube(t,[[.216,.227*d,.026],[.243,(.222+j*.023)*d,.022],[u,v,.015]],.011,.007,g,mt,4);
        if(!t.low)ell(t,[u,v,.012],[tree?.021:.015,tree?.019:.013,.01],q=>mix(toes,belly,.352*sm(.261,.994,q[2])),mt,4,8);
      }
      const fold=(s,a)=>{
        const light=mix(g,belly,.441);
        const band=Math.cos(26*s-1.059*Math.sin(a*3))*Math.cos(a*4-1.118*s);
        const patches=mix(g,shade,(dart?.929:tree?.346:.603)*sm(.124,.681,band));
        return mix(patches,light,.817*sm(-.58,-.946,Math.sin(a)));
      };
      // 大腿前收、胫部折回，跗部延伸到脚蹼。最前一节压在躯干里面。
      sweep(t,[[-.18,.056*d,.11,.059],[-.148,.123*d,.134,.089],[-.092,.178*d,.153,.096],
        [-.037,.229*d,.12,.062],[-.082,.261*d,.081,.049],[-.201,.251*d,.046,.041],
        [-.284,.222*d,.033,.027],[-.343,.246*d,.019,.021]],fold,16,4);
      const A=[],B=[];
      for(let i=-2;i<=2;i++){
        const q=[-.414+.009*i*i,(.243+i*.036)*d,.011];
        A.push([-.309,(.236+i*.006)*d,.021]);
        B.push(q);
        if(!t.low)tube(t,[[-.321,.237*d,.021],q,[q[0]-.021,q[1]+.01*i*d,.011]],.007,.004,toes,mt,4);
      }
      film(t,A,B,g,toes,d*.004,1);
    }
    tube(t,[[.268,-.189,.158],[.308,-.159,.149],[.339,-.118,.14],[.359,-.068,.137],[.366,0,.134],
      [.359,.068,.137],[.339,.118,.14],[.308,.159,.149],[.268,.189,.158]],.0042,.0042,'#4a3c38',mt);
    return t;
  }
  function tadpoleT(){
    const t=T(),body=C('#473d47'),belly=C('#d9b474'),mt=MAT().flat;
    const keys=[[-.391,0,-.016,0],[-.272,0,.019,.008,.017],[-.157,0,.029,.015,.028],
      [-.061,0,.018,.034,.04],[.027,0,.014,.083,.079],[.114,0,.021,.096,.089],
      [.181,0,.014,.066,.058],[.218,0,.009,0]];
    sweep(t,keys,(s,a)=>mix(belly,body,sm(-.79,-.24,Math.sin(a))),16,3);
    for(const d of [-1,1]){
      const A=keys.slice(0,5).map(([x,y,z])=>[x,y,z]);
      const B=A.map(([x,y,z],i)=>[x,y,z+d*[.002,.033,.066,.064,.056][i]]);
      film(t,A,B,body,belly,d*.012,3);
      eye(t,[.157,.071*d,.046],.033,[.63,d,.41]);
      dot(t,[.11,.094*d,.023],[0,d,0],.011,.007,'#c78d70');
    }
    tube(t,[[.192,-.053,.004],[.218,0,.001],[.192,.053,.004]],.003,.003,ink,mt,4);
    return t;
  }
  function jellyT(){
    const t=T(),M=MAT(),blue=C('#6db4cc'),coral=C('#e780ae'),light=C('#ffe9df');
    const count=t.low?16:40,rings=t.low?6:11;
    const bell=Array.from({length:rings+1},(_,i)=>{
      const f=i/rings;
      return Array.from({length:count},(_,j)=>{
        const a=j*TAU/count,petal=Math.cos(8*a);
        const r=.224*Math.sin(f*1.827)*(1+.044*petal*f**1.6);
        return [r*Math.cos(a),r*Math.sin(a),.183*Math.cos(f*1.715)+f**6*.016*petal];
      });
    });
    // 外伞有八道放射纹与乳白色波边。下方另有一圈内翻伞缘和四束褶皱口腕。
    grid(t,bell,(i,j)=>{
      const f=i/rings,a=j*TAU/count;
      const spoke=.5+.5*Math.cos(8*a);
      const c=mix(blue,coral,.396+.387*Math.cos(4*a)*Math.sin(f*Math.PI));
      return i===rings?light:mix(c,light,.24+spoke**3*sm(.05,.41,f)*.42+.23*(1-f)**3);
    },M.flat,true,false);
    const rim=bell.at(-1);
    const inner=[rim,rim.map(([x,y,z])=>[x*.926,y*.926,z-.014]),rim.map(([x,y])=>[x*.71,y*.71,.013]),rim.map(()=>[0,0,.049])];
    grid(t,inner,(i,j)=>i===1?C('#f9bfd8'):mix(blue,coral,.52+.29*Math.cos(j*TAU/count*8)),M.flat,true,false);
    for(let k=0;k<4;k++){
      const a=TAU*k/4+.37;
      const arm=(t.low?[0,.25,.65,1]:[0,.16,.27,.36,.47,.59,.73,.84,1]).map(f=>{
        const angle=a+f*1.34,r=.033+.041*f+.013*Math.sin(f*14);
        const w=(1-f)*(.032+.009*Math.cos(f*34));
        return [Math.cos(angle)*r+.043*f,Math.sin(angle)*r,.048-.274*f,w,w*.75];
      });
      sweep(t,arm,(s,b)=>mix(coral,light,.29+.32*sm(.16,.84,s)+.21*Math.cos(b*3)),7,1);
    }
    for(let k=0;k<16;k++){
      if(t.low&&k%2)continue;
      const p=rim[Math.round(k*count/16)],a=Math.atan2(p[1],p[0]);
      if(k%2===0&&!t.low)ell(t,p,[.009,.009,.011],()=>light,M.glow,3,5);
      const n=t.low?4:8;
      const tendril=Array.from({length:n+1},(_,j)=>{
        if(j===0)return [...p,.0057];
        const f=j/n,angle=a+.28*f+.113*Math.sin(7*f+a),r=.21-.052*f+.018*Math.sin(10*f+a);
        return [r*Math.cos(angle)+.06*f*f,r*Math.sin(angle),p[2]-f*(k%2?.214:.341),.0056-.0042*f];
      });
      sweep(t,tendril,s=>mix(k%2?coral:blue,light,.45*s),4,1,k%4?M.flat:M.glow);
    }
    return t;
  }
  function duckT(male){
    const t=T(),mt=MAT().flat;
    const dark=C(male?'#273945':'#5b3c31'),body=C(male?'#bab6a5':'#ac7645'),bill=C(male?'#e8ad47':'#c87639');
    const head=C(male?'#1c765f':'#b38356'),cream=C('#ffebbb');
    sweep(t,[[-.418,0,.207,0],[-.321,0,.161,.079,.058],[-.149,0,.131,.173,.128],
      [.062,0,.124,.194,.153],[.181,0,.142,.164,.134],[.234,0,.202,.102,.083],
      [.237,0,.291,.076,.077],[.249,0,.362,.114,.114],[.314,0,.411,.107,.108],
      [.372,0,.41,.071,.066],[.393,0,.392,0]],
      (s,a)=>{
        const z=Math.sin(a);
        if(s>.61){
          if(male)return mix(head,C('#164357'),.29+.25*Math.cos(a*3+s*17));
          return mix(mix(head,cream,.5*sm(.51,.03,z)),dark,.88*sm(.32,.04,Math.abs(z-.22)));
        }
        if(s>.569&&male)return cream;
        if(s>.327&&male)return mix(C('#804433'),body,sm(-.49,-.91,z));
        if(s<.179)return dark;
        return mix(body,cream,sm(-.42,-.91,z)*.71);
      },18,4);
    sweep(t,[[.299,0,.369,.041,.033],[.375,0,.367,.057,.024],
      [.428,0,.361,.059,.018],[.476,0,.356,.044,.014],[.492,0,.357,0]],
      (s,a)=>s>.901?dark:mix(bill,cream,.37*sm(.22,.916,Math.sin(a))),12,2);
    for(const d of [-1,1]){
      eye(t,[.328,d*.093,.434],.033,[.58,d,.26],'#f9bd68',head);
      dot(t,[.411,d*.028,.378],[.22,.43*d,.836],.008,.004,dark);
      tube(t,[[.351,.052*d,.357],[.408,.059*d,.354],[.468,.046*d,.353],[.488,.018*d,.353]],.0025,.002,dark,mt,4);
      const feather=(s,a)=>{
        if(s<.3)return dark;
        if(s<.45)return C('#3e5985');
        if(s<.53)return cream;
        return mix(body,dark,.38+.24*Math.cos(a*6+s*16));
      };
      sweep(t,[[-.328,.071*d,.167,0],[-.224,.144*d,.168,.037,.048],[-.084,.163*d,.17,.052,.082],
        [.096,.145*d,.173,.046,.067],[.152,.099*d,.187,0]],feather,12,3);
      if(!t.low){
        for(let i=0;i<3;i++){
          const z=.113+i*.043,y=.2-.009*Math.abs(i-1);
          sweep(t,[[-.264,d*.13,z,0],[-.164,d*(y-.014),z,.018,.029],
            [-.042,d*(y+.004),z+.017,.017,.026],[.051,d*.176,z+.033,0]],feather,6,2);
        }
        tube(t,[[-.032,.071*d,.037],[-.023,.089*d,-.035],[-.077,.106*d,-.073]],.015,.012,bill,mt,5);
        const web=Array.from({length:5},(_,i)=>[-.19+.021*(i%2),(.10+(i-2)*.032)*d,-.08]);
        film(t,web.map((_,i)=>[-.059,(.097+i*.004)*d,-.063]),web,bill,bill,.013,1);
      }
    }
    if(male)tube(t,[[-.251,0,.181],[-.349,0,.223],[-.377,0,.274],[-.325,0,.253]],.021,.004,dark,mt);
    return t;
  }
  /* ---------- 靴子、漂流瓶 ---------- */
  // 图鉴里的两件旧物同样使用连续截面，卷口和瓶颈都接在主体上。
  function bootT(){
    const t=T(),mt=MAT().flat,steps=t.low?8:16;
    const levels=[
      [-.021,.042,0,0,'#393240'],[-.021,.042,.315,.127,'#302538'],
      [.007,.042,.329,.133,'#b27648'],[.028,.042,.328,.134,'#4f3029'],
      [.041,.042,.315,.126,'#683626'],[.091,.049,.308,.123,'#a46135'],
      [.139,.047,.289,.113,'#b37348'],[.161,.018,.235,.105,'#ba7a4e'],
      [.179,-.058,.179,.096,'#8d5134'],[.202,-.112,.133,.102,'#75412c'],
      [.229,-.121,.141,.107,'#a6623c'],[.252,-.122,.128,.106,'#76452c'],
      [.443,-.114,.146,.126,'#b47549'],[.458,-.111,.155,.136,'#5c392b'],
      [.506,-.11,.164,.145,'#8c422e'],[.521,-.11,.163,.145,'#f0bb77'],
      [.527,-.11,.133,.113,'#db9854'],[.491,-.11,.128,.108,'#3e2725'],
      [.345,-.11,.111,.092,'#261e2c'],[.345,-.11,0,0,'#251d2a']];
    const P=levels.map(([z,x,w,r])=>Array.from({length:steps},(_,j)=>{
      const a=j*TAU/steps;
      return [x+w*Math.cos(a),r*Math.sin(a),z];
    }));
    grid(t,P,(i,j)=>mul(C(levels[i][4]),.92+.067*Math.cos(3*j*TAU/steps+i*.22)),mt);
    if(!t.low)for(const d of [-1,1]){
      tube(t,[[-.236,d*.031,.477],[-.267,d*.06,.538],[-.243,d*.047,.563],[-.204,d*.041,.541],[-.199,d*.047,.483]],.013,.011,'#a45b35',mt);
      for(let j=0;j<3;j++)dot(t,[-.112,d*(.116+.007*j),.3+j*.054],[0,d,0],.011,.009,'#ecc983');
    }
    return t;
  }
  function bottleT(){
    const t=T(),mt=MAT().flat,n=t.low?9:18;
    const levels=[[-.338,0,'#4d8d97'],[-.356,.103,'#53808b'],[-.338,.129,'#9de5da'],
      [-.305,.135,'#43879a'],[-.269,.131,'#72b5b2'],[-.25,.127,'#a1dad3'],
      [.156,.127,'#92d4c5'],[.189,.128,'#6cbeb9'],[.218,.119,'#caeade'],
      [.274,.069,'#79babb'],[.301,.056,'#99d4ce'],[.389,.056,'#55918e'],
      [.392,.071,'#509ba1'],[.433,.071,'#95e3d6'],[.441,.047,'#ecc77f'],
      [.473,.05,'#ae6c3d'],[.508,.052,'#bc8a58'],[.515,.05,'#e9b37b'],[.515,0,'#c38850']];
    const P=levels.map(([x,r])=>Array.from({length:n},(_,i)=>[x,r*Math.cos(i*TAU/n),r*Math.sin(i*TAU/n)]));
    grid(t,P,(i,j)=>mix(C(levels[i][2]),cream,i<14?.52*Math.max(0,Math.sin(2*j*TAU/n))**5:.059*hs(i,j)),mt);
    if(!t.low)for(const d of [-1,1]){
      const slip=Array.from({length:6},(_,i)=>Array.from({length:8},(_,j)=>{
        const a=(j/7-.5)*1.46;
        return [-.202+.053*i+.044*a,d*.129*Math.cos(a),.129*Math.sin(a)];
      }));
      grid(t,slip,(i,j)=>i===0||i===5||j===0||j===7?C('#c89b59'):cream,mt,false,d>0);
      dot(t,[-.065,d*.131,0],[0,d,0],.041,.041,'#b64734');
      dot(t,[-.065,d*.132,0],[0,d,0],.017,.019,'#e8b660');
    }
    return t;
  }

  const cache = Object.create(null);
  const builders = {
    shark:sharkT,gardeneel:gardenT,crab:crabT,snail:snailT,mussel:musselT,turtle:turtleT,
    frog:frogT,tadpole:tadpoleT,jelly:jellyT,duckM:()=>duckT(true),duckF:()=>duckT(false),
    shrimp:()=>shrimpT(['#c8d0c0','#e8ece0','#a8b4a8'],false),
    boot:bootT,bottle:bottleT
  };
  const templateKey=(id,lod,coat='',rest=false,avatar=false)=>id+':'+lod+':'+coat+(rest?':rest':avatar?':avatar':'');
  // 只接收伙伴模板。已在本帧同步生成的网格继续沿用，图鉴和水中鱼群的缓存独立。
  function avatar(id,coat,rest,ready){
    const key=templateKey(id,1,coat,rest,true);
    if(ready&&!cache[key])cache[key]=ready;
    return cache[key];
  }
  function releaseAvatars(){
    for(const k in cache)if(k.endsWith(':avatar')||k.endsWith(':rest'))delete cache[k];
    positions=new Float32Array(0);normals=new Float32Array(0);
  }
  // 伙伴常态沿用三角形顺序与分裂法线。材质或花色不同的接缝仍走完整展开。
  function actorShape(t,eyeColors=false){
    const count=t.src.length,Index=count<=65536?Uint16Array:Uint32Array;
    const P=new Float32Array(count*3),N=new Float32Array(count*3),C=new Float32Array(count*3);
    const unique=new Index(t.n),I=new Index(t.n);
    for(let i=0;i<count;i++){
      const b=t.src[i];unique[b/3]=i;
      for(let j=0;j<3;j++){
        P[i*3+j]=t.P[b+j];N[i*3+j]=t.N[b+j];C[i*3+j]=t.C[b+j];
      }
    }
    for(let i=0;i<t.n;i++){
      const b=t.index[i],c=i*3;
      if(t.M[(i/3)|0]!==t.M[(b/9)|0]||t.C[c]!==t.C[b]||t.C[c+1]!==t.C[b+1]||t.C[c+2]!==t.C[b+2])return null;
      I[i]=unique[b/3];
    }
    const result={P,N,C,I,M:t.M};
    // 岸蟹变色只在两段眼皮上。先检查共用顶点是否落在同一只眼中，
    // 睁眼与闭眼的顶点颜色都相同时才走小范围更新。
    if(eyeColors&&t.lids?.length){
      const spans=[];
      for(const lid of t.lids){
        let lo=count,hi=0;
        for(let i=lid.start;i<lid.end;i++){lo=Math.min(lo,I[i]);hi=Math.max(hi,I[i]);}
        const target=new Float32Array(3*(hi-lo+1));
        for(let i=lo;i<=hi;i++){
          const j=t.src[i]/3;
          if(j<lid.start||j>=lid.end)return result;
          for(let c=0;c<3;c++)target[3*(i-lo)+c]=lid.data[(j-lid.start)*9+6+c];
        }
        for(let i=0;i<t.n;i++)if(I[i]>=lo&&I[i]<=hi){
          if(i<lid.start||i>=lid.end)return result;
          for(let c=0;c<3;c++)if(target[3*(I[i]-lo)+c]!==lid.data[(i-lid.start)*9+6+c])return result;
        }
        spans.push({start:3*lo,target});
      }
      result.eyelids=spans;
    }
    return result;
  }
  function tpl(id,lod=1,coat='',rest=false,avatar=false){
    const k=templateKey(id,lod,coat,rest,avatar);
    if(cache[k])return cache[k];
    const look=PP.FISHDEX?.BY?.[id]?.look;
    let t;
    distant=!lod;resting=rest;blinking=avatar&&!rest;
    try{
      if(Object.prototype.hasOwnProperty.call(builders,id))t=builders[id](coat);
      else if(look?.[4]==='c')t=shrimpT(look,true);
      else t=fishT(id,look||['#9aa8a0','#d8dccc','#7a8a84'],lod);
    }finally{
      distant=false;
      resting=false;
      blinking=false;
    }
    // 保留原始几何用于碰撞和图鉴；相同曲面顶点在一帧中只变换一次。
    const Index=t.p.length*3<65536?Uint16Array:Uint32Array;
    const used=new Map(),src=[],index=new Index(t.p.length);
    for(let i=0;i<t.p.length;i++){
      const prev=used.get(t.n[i]);
      if(prev!=null && t.p[prev]===t.p[i])index[i]=prev*3;
      else{used.set(t.n[i],i);src.push(i*3);index[i]=i*3;}
    }
    const n = t.p.length, P = new Float32Array(n * 3), N = new Float32Array(n * 3), Cc = new Float32Array(n * 3), Mt = new Uint8Array(n / 3); let x0=Infinity,x1=-Infinity,base=Infinity;
    const joints=t.joints?new Int8Array(n):null;
    if(joints)for(const [start,end,tag] of t.joints)joints.fill(tag,start,end);
    for(let i=0;i<n;i++){
      const b=i*3,p=t.p[i],normal=t.n[i],color=t.c[i];
      P[b]=p[0];P[b+1]=p[1];P[b+2]=p[2];
      N[b]=normal[0];N[b+1]=normal[1];N[b+2]=normal[2];
      Cc[b]=color[0];Cc[b+1]=color[1];Cc[b+2]=color[2];
      if(p[0]<x0)x0=p[0];if(p[0]>x1)x1=p[0];if(p[2]<base)base=p[2];
    }
    Mt.set(t.m);
    const model={P,N,C:Cc,M:Mt,n,x0,x1,base,joints,lids:t.lids,src:Index.from(src),index};
    if(avatar)model.actor=actorShape(model,true);
    return cache[k]=model;
  }
  // 同一姿态直接交给实例绘制和 CPU 碰撞复核。相位为 phase - k*x，
  // 鱼头在 +x，故 k 取负值让体波从头流向尾。利用平滑的滑行间隔错开一群鱼的摆尾。
  function swim(id,p,len,time,seed=0){
    const size=Math.max(.16,len),wind=time*.84+seed*2.2;
    const drift=.5+.5*Math.cos(wind+.28*Math.sin(wind*1.9));
    const cruise=.41+.59*sm(.09,.89,drift);
    const beat=(rate)=>seed+time*rate+.49*Math.sin(wind+.43);
    if(id==='jelly'){
      p.wag=0;
      p.phase=beat(2.21);
      p.squash=.087*Math.sin(p.phase)+.012*Math.sin(2*p.phase-.92);
      p.pitch=(p.pitch||0)*.52;
    }else if(id==='turtle'||id==='frog'||id==='crab'||id==='mussel'||id==='snail'){
      p.wag=0;
      p.phase=beat(id==='turtle'?2.14:1.39);
      if(id==='frog')p.squash=.021*Math.sin(p.phase);
    }else if(id==='shrimp'||id==='crayfish'){
      p.phase=beat(4.32);
      p.k=-2.8;
      p.wag=Math.min(p.wag||0,.009+.041*sm(.68,.99,drift));
    }else{
      const ribbon=id==='mooneel'||id==='loach',swish=id==='goldfish'||id==='sakura'||id==='koi';
      // 鲭鱼躯干稳定、尾柄细；马口鱼短促窜动；蝶鱼日间停游交替，避免给整群套同一段循环。
      const rush=sm(.49,.94,drift);
      const speed=id==='goby'?12.63:id==='tadpole'?13.4:id==='puffer'?6.2:ribbon?5.44:
        id==='darter'?10.19:id==='reef'?6.57:id==='mackerel'?8.46:id==='snapper'?6.64:7.8/(.73+.52*size);
      p.phase=beat(speed*(1+.054*Math.cos(seed*1.74)));
      p.k=id==='loach'?-4.71:ribbon?-6.49:id==='tadpole'?-6.07:swish?-2.48:id==='puffer'?-3.29:
        id==='reef'?-2.65:id==='mackerel'?-3.09:id==='darter'?-4.08:-3.56;
      const strength=id==='goby'?.006+.035*sm(.74,.98,drift):id==='loach'?.079:ribbon?.124:id==='tadpole'?.132:id==='puffer'?.026:swish?.047:
        id==='mackerel'?.043:id==='reef'?.025+.021*rush:id==='darter'?.031+.025*rush:.057;
      p.wag=Math.min(p.wag||0,strength*(.48+cruise*.52));
    }
    // 数值限制在一周以内，长时间运行的单精度着色器仍与 CPU 同步。
    p.phase%=TAU;
    return p;
  }

  // 咬钩时保留俯身、受惊甩尾与逃开节律。钓鱼给的是挣扎强度，不能直接当作侧移量。
  function bitePose(b,time){
    const input=b.wag??.2;
    const p=swim(b.id,{lod:1,wag:input,pitch:b.pitch||0},b.len,time,0);
    if(b.id==='boot'||b.id==='bottle')p.wag=0;
    const rush=sm(.18,.45,input);
    p.wag=Math.min(input,.139,p.wag*(1.09+.69*rush));
    p.phase=(time*9.91+.34*Math.sin(time*4.21))%TAU;
    return p;
  }

  /* 把一个模板放进网格：位置 (u,v,z)、朝向 yaw（俯仰 pitch、横滚 roll）、大小 s；wag 是尾巴摆（鱼身从头到尾一条 S 形的波），
     tint 是整体染色（水下深处更蓝、夜里更暗由着色器管，这里只给「看不清的影子」用） */
  const ZK = 2.83 / 1.155; // 场景坐标里竖直 1 格 = 水平 0.41 格那么长
  // 鱼缸的十个摆尾姿态按需烘成小图，直接走下方实景鳍尾形变。私有哨兵从不加入主画面。
  const bowl={};
  let positions=new Float32Array(0), normals=new Float32Array(0);
  // 走完接桥前分帧复用这个入口。蛙和蟹的落脚关节与悬游模板不同，不能只凭名字建模。
  function bodyForm(id,o={}){
    return tpl(id,o.lod??1,o.coat,!!(o.grounded&&o.rest),!!o.grounded);
  }
  function put(m, id, u, v, z, yaw, s, o = {}) {
    const T0=bodyForm(id,o);
    const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(o.pitch||0),sp=Math.sin(o.pitch||0);
    const cr=Math.cos(o.roll||0),sr=Math.sin(o.roll||0),ph=o.phase||0,sq=o.squash||0;
    const glider=o.grounded&&id==='shark';
    const wag=(o.wag||0)*(glider?.59:1),k=glider?-3.21:o.k||7;
    const tint = o.tint, pk = 32 * (m.pick || 0), sw = o.sway != null ? o.sway : -1, ox = m.ox || 0, oy = m.oy || 0, oz = m.oz || 0;
    const {P,N,C:colors,M,src,index}=T0, count=P.length;
    if(positions.length<count){positions=new Float32Array(count);normals=new Float32Array(count);}
    // 只有家养伙伴的轻触反馈使用这一脉冲。螯沿关节微收，龟只从颈部探头，穴口和四足仍留在原位。
    const response=o.avatar&&!o.rest&&!o.walking&&o.grounded?o.reaction||0:0;
    const bend=id==='gardeneel' ? (o.rest?.029:.102)*Math.sin(ph*.68)+response*.083:0;
    const flap=id==='turtle' ? .085*Math.sin(ph):0;
    const sx=1-sq*.3;
    const grounded=!!o.grounded,crab=grounded&&id==='crab',crabStep=crab&&o.walking;
    const pad=grounded&&!glider?T0.base:0;
    // 两侧的上螯各绕自己的关节开合，停下时偶尔收拢一下。
    const pincer=side=>{
      const a=.235*sm(.12,.98,Math.cos(ph*(crabStep?.72:.58)+side*1.2))+response*(side>0?.148:.074);
      return [Math.cos(a),Math.sin(a),.011*Math.sin(ph+side*.53)+response*(side>0?.031:.017)];
    };
    const left=crab&&!o.rest&&pincer(1),right=crab&&!o.rest&&pincer(-1);
    const heightScale=o.rest&&id==='frog'?.817:1;
    const retreat=id==='gardeneel'&&o.rest;
    const kick=o.grounded&&id==='frog'&&o.walking?Math.max(0,Math.sin(ph)):0;
    const crawl=o.grounded&&id==='turtle'&&o.walking;
    const foot=Math.sin(ph),step=Math.cos(ph);
    const now=ph/(o.walking?7:o.rest?1:3),offset=grounded?(id.charCodeAt(0)*.19+(o.coat||'').length*.38)%1.18:0;
    const breath=grounded?Math.sin(now*(o.rest?1.76:2.91)+offset):0;
    const throat=grounded&&id==='frog'&&!o.walking?(.011+.009*breath)*(o.rest?.56:1)+response*.021:0;
    const nod=grounded&&id==='turtle'?breath*(o.rest?.005:.012)+response*.038:0;
    const blink=T0.lids?1-sm(.018,.132,Math.abs((now+offset)%4.07-1.67)):0;
    const closing=blink?sm(.28,.95,blink):0;
    // 只有支持局部变色的角色批次才能接管眨眼。图鉴、指定染色和旧提交函数继续展开。
    const compatible=!closing||T0.actor?.eyelids&&m.capturePet?.eyelids;
    const actor=(o.avatar||crab)&&m.capturePet&&compatible&&!tint&&sw===-1&&T0.actor;
    let lidIndex=0,lid=blink?T0.lids[0]:null;
    const tuck=id==='turtle'&&o.rest;
    for(let j=0;j<src.length;j++){
      const b=src[j];
      let x=P[b],y=P[b+1],h=P[b+2]-pad,nx=N[b],ny=N[b+1],nz=N[b+2];
      const tag=grounded&&T0.joints?T0.joints[b/3]:0;
      if(lid&&b>=lid.end*3)lid=T0.lids[++lidIndex];
      if(lid&&b>=lid.start*3){
        const i=3*(b-lid.start*3),q=lid.data;
        x+=(q[i]-x)*blink;y+=(q[i+1]-y)*blink;h+=(q[i+2]-pad-h)*blink;
        nx+=(q[i+3]-nx)*blink;ny+=(q[i+4]-ny)*blink;nz+=(q[i+5]-nz)*blink;
      }
      if(throat&&x>0&&h<.156){
        const sac=sm(.079,.248,x)*sm(.16,.092,h)*sm(.14,.04,Math.abs(y));
        x+=sac*.62*throat;h-=sac*throat*sm(.021,.056,h);
      }
      if(nod&&tag===HEAD){
        const reach=sm(.237,.555,x);
        h+=reach*nod;x+=reach*nod*.51;
      }
      if(crabStep&&Math.abs(tag)===LEG){
        const gain=sm(.251,.481,Math.abs(y));
        x+=gain*.043*tag*foot;
        h+=gain*.053*Math.max(0,step*tag);
      }
      if(crab&&o.rest&&Math.abs(tag)>=CLAW)h+=.005*breath*sm(.148,.34,x);
      if(crab&&!o.rest&&Math.abs(tag)>=CLAW){
        const hinge=tag>0?left:right;
        if(Math.abs(tag)===PINCER){
          const dx=x-.351,dz=h-.187,a=hinge[0],b=hinge[1],n=nx;
          x=.351+dx*a+dz*b;h=.187+dz*a-dx*b;
          nx=n*a+nz*b;nz=nz*a-n*b;
        }
        h+=sm(.137,.321,x)*hinge[2];
      }
      if(tuck&&tag===HEAD){
        const u=Math.max(0,Math.min(1,(x-.228)/.304)),retire=u*u*(3-2*u);
        const slope=6*u*(1-u)/.304;
        x-=.145*retire;h-=.022*retire;
        nx=(nx+.022*slope*nz)/(1-.145*slope);
      }
      h*=heightScale;nz/=heightScale;
      if(retreat){
        // 花园鳗缩回洞里时保留头部高度，只把靠下的细长部分收短。
        h-=.63*Math.min(.754,h);
        if(P[b+2]<.754)nz/=.37;
      }
      if(kick){
        const leg=sm(-.102,-.352,x)*sm(.123,.217,Math.abs(y));
        x-=leg*.124*kick;
        h-=leg*.093*kick;
      }
      if(crawl&&Math.abs(tag)===LEG){
        const gain=sm(.188,.39,Math.abs(y));
        x+=gain*.053*tag*foot;
        h+=gain*.041*Math.max(0,step*tag);
      }
      if(wag&&x<.35){
        const back=.35-x,angle=ph-x*k,amp=wag*2.4*back,swim=Math.sin(angle);
        y+=amp*back*swim;
        nx+=ny*amp*(2*swim+k*back*Math.cos(angle));
      }
      if(bend){y+=bend*h*h;nz-=2*h*bend*ny;}
      if(!grounded&&id==='turtle'&&Math.abs(y)>.3){
        const slope=flap*2;
        h+=slope*(Math.abs(y)-.3);ny-=nz*Math.sign(y)*slope;
      }
      if(sq){const sz=1+sq*(h>0?1:.3);h*=sz;x*=sx;nx/=sx;nz/=sz;}
      const yl=y*cr-h*sr,hl=y*sr+h*cr,xl=x*cp-hl*sp;
      const dst=actor?j*3:b;
      positions[dst]=u+(xl*cy-yl*sy)*s+ox;
      positions[dst+1]=v+(xl*sy+yl*cy)*s+oy;
      positions[dst+2]=z+(x*sp+hl*cp)*s*ZK+oz;
      const nn=1/(Math.sqrt(nx*nx+ny*ny+nz*nz)||1),l=ny*cr-nz*sr,h0=ny*sr+nz*cr,x0=nx*cp-h0*sp;
      normals[dst]=(x0*cy-l*sy)*nn;normals[dst+1]=(x0*sy+l*cy)*nn;normals[dst+2]=(nx*sp+h0*cp)*nn;
    }
    if(m===bowl){
      // 预览使用模型本来的等比坐标。同步绘完即弃，不能缓存对逐帧临时数组的引用。
      for(const b of src)positions[b+2]/=ZK;
      return {...T0,P:positions.subarray(0,count),N:normals.subarray(0,count)};
    }
    if(actor&&m.capturePet(actor,positions,normals,pk,closing))return;
    lidIndex=0;lid=blink?T0.lids[0]:null;
    for(let i=0;i<T0.n;i++){
      const b=actor?actor.I[i]*3:index[i],c=i*3;
      m.p.push(positions[b],positions[b+1],positions[b+2]);m.n.push(normals[b],normals[b+1],normals[b+2]);
      if(lid&&i>=lid.end)lid=T0.lids[++lidIndex];
      if(lid&&i>=lid.start){
        const q=lid.data,start=(i-lid.start)*9+6;
        for(let k=0;k<3;k++){
          const v=colors[c+k]+(q[start+k]-colors[c+k])*closing;
          m.c.push(tint?v*tint[k]:v);
        }
      }else if(tint)m.c.push(colors[c]*tint[0],colors[c+1]*tint[1],colors[c+2]*tint[2]);
      else m.c.push(colors[c],colors[c+1],colors[c+2]);
      m.m.push(M[(i/3)|0]+pk);m.w.push(sw);
    }
  }
  // 图鉴与钓获卡共用实际网格。逐像素比较深度，细须、贴身胸鳍和嘴角才不会被
  // 后方三角形的平均深度遮没。只在第一次打开这种尺寸的卡片时计算。
  const pcache = new Map();
  function paint(id,W=360,H=200,o={}) {
    const yaw=o.yaw??.42, pit=o.pitch??.2, coat=o.coat||'';
    const key=[id,W,H,yaw,pit,coat,+!!o.dark].join(':');
    if(Number.isInteger(o.catchStep)&&W<=268&&H<=162&&id!=='boot'&&id!=='bottle'){
      const step=(o.catchStep%8+8)%8,phase=step*Math.PI/4;
      return previewModel(()=>put(bowl,id,0,0,0,0,1,{coat,phase,roll:.036*Math.sin(phase+.36),
        wag:id==='goldfish'?.047:.063,k:5.8}),key+':creel'+step,W,H,yaw,pit,o);
    }
    if((id==='medaka'||id==='goldfish')&&Number.isInteger(o.bowlStep)&&W<=144&&H<=96){
      const step=(o.bowlStep%10+10)%10,phase=step*Math.PI/5;
      return previewModel(()=>put(bowl,id,0,0,0,0,1,{coat,phase,roll:.032*Math.sin(phase+.3),
        wag:id==='goldfish'?.048:.069,k:id==='goldfish'?5.2:6.1}),key+':tank'+step,W,H,yaw,pit,o);
    }
    if(pcache.has(key)){
      const hit=pcache.get(key);pcache.delete(key);pcache.set(key,hit);return hit;
    }
    return previewModel(tpl(id,1,coat),key,W,H,yaw,pit,o);
  }
  // 同一深度与顶点法线处理供图鉴和手作预览共用，预览与实景直接读同一组面。
  function previewModel(t,key,W,H,yaw,pit,o={}){
    if(pcache.has(key)){
      const hit=pcache.get(key);pcache.delete(key);pcache.set(key,hit);return hit;
    }
    if(typeof t==='function')t=t();
    const cv=document.createElement('canvas');
    cv.width=W;cv.height=H;
    const ctx=cv.getContext('2d'),img=ctx.createImageData(W,H);
    const aa=W*H<=150000?2:1,w=W*aa,h=H*aa;
    const depth=new Float32Array(w*h).fill(-Infinity), rgb=new Uint8ClampedArray(w*h*3);
    const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pit),sp=Math.sin(pit);
    const V=new Float32Array(t.P.length),L=new Float32Array(t.P.length);
    let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
    for(const b of t.src){
      const x=t.P[b],y=t.P[b+1],z=t.P[b+2],d=x*sy-y*cy;
      const X=V[b]=x*cy+y*sy,Y=V[b+1]=d*sp-z*cp;
      V[b+2]=d*cp+z*sp;
      x0=Math.min(x0,X);x1=Math.max(x1,X);y0=Math.min(y0,Y);y1=Math.max(y1,Y);
      const nx=t.N[b]*cy+t.N[b+1]*sy,nd=t.N[b]*sy-t.N[b+1]*cy;
      const ny=t.N[b+2]*cp-nd*sp,nz=nd*cp+t.N[b+2]*sp;
      const warm=.23*nx+.79*ny+.56*nz;
      const lit=.66+.46*Math.max(0,warm),rim=.13*(1-Math.abs(nz))**3;
      L[b]=lit+.08*ny+rim;
      L[b+1]=lit+.03*ny+rim;
      L[b+2]=lit+.075-.05*ny+rim;
    }
    const scale=Math.min(w*.87/(x1-x0),h*.82/(y1-y0));
    const ox=(w-(x0+x1)*scale-1)*.5,oy=(h-(y0+y1)*scale-1)*.5;
    for(const i of t.src){V[i]=ox+V[i]*scale;V[i+1]=oy+V[i+1]*scale;}
    for(let j=0;j<t.n;j+=3){
      const a=t.index[j],b=t.index[j+1],c=t.index[j+2];
      const x=V[a],y=V[a+1],bx=V[b]-x,by=V[b+1]-y,cx=V[c]-x,cy=V[c+1]-y,det=bx*cy-by*cx;
      if(Math.abs(det)<1e-7)continue;
      const left=Math.ceil(x+Math.min(0,bx,cx)),right=Math.floor(x+Math.max(0,bx,cx));
      const top=Math.ceil(y+Math.min(0,by,cy)),bottom=Math.floor(y+Math.max(0,by,cy));
      const glow=t.M[j/3]===MAT().glow?.36:0;
      for(let yy=top;yy<=bottom;yy++)for(let xx=left;xx<=right;xx++){
        const s=((xx-x)*cy-(yy-y)*cx)/det,r=((yy-y)*bx-(xx-x)*by)/det,q=1-s-r;
        if(s<-.00001||r<-.00001||q<-.00001)continue;
        const z=q*V[a+2]+s*V[b+2]+r*V[c+2],p=yy*w+xx;
        if(z<depth[p])continue;
        depth[p]=z;
        if(o.dark)continue;
        for(let k=0;k<3;k++){
          const l=j*3+k;
          rgb[p*3+k]=255*(q*t.C[l]*(L[a+k]+glow)+s*t.C[l+3]*(L[b+k]+glow)+r*t.C[l+6]*(L[c+k]+glow));
        }
      }
    }
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){
      let r=0,g=0,b=0,n=0;
      for(let i=0;i<aa;i++)for(let j=0;j<aa;j++){
        const p=(y*aa+i)*w+x*aa+j;
        if(depth[p]===-Infinity)continue;
        n++;r+=rgb[p*3];g+=rgb[p*3+1];b+=rgb[p*3+2];
      }
      if(!n)continue;
      const idx=(y*W+x)*4;
      img.data[idx]=o.dark?43:r/n;img.data[idx+1]=o.dark?48:g/n;img.data[idx+2]=o.dark?65:b/n;
      img.data[idx+3]=255*n/(aa*aa);
    }
    ctx.putImageData(img,0,0);
    if(pcache.size>=72)pcache.delete(pcache.keys().next().value);
    pcache.set(key,cv);
    return cv;
  }
  // 潜泳靠近时，鱼沿原有洄游线的法平面绕开视线。保留物种、节拍与网格，不瞬移到另一段水路。
  // 临时偏移跟随当前主角，岸上、隔门和图鉴没有自己的受惊鱼群。
  const veers=new WeakMap(),routes=Array.from({length:8},(_,i)=>[Math.cos(i*TAU/8),Math.sin(i*TAU/8)]);
  function veer(batch,id,q,t,water){
    if(!q||!Number.isFinite(q.z))return;
    let memory=veers.get(q);
    const wet=q.z<water+.08;
    if(!wet&&!memory)return;
    if(!memory||memory.id!==id||memory.t>t||t-memory.t>.68){
      if(!wet){veers.delete(q);return;}
      memory={id,t:null,offsets:[],probes:[]};veers.set(q,memory);
    }
    const first=memory.t===null,dt=first?0:Math.min(.18,t-memory.t);
    const moving=dt>0?Math.min(1,Math.hypot(q.u-memory.u,q.v-memory.v,(q.z-memory.z)/ZK)/(dt*1.16)):0;
    memory.u=q.u;memory.v=q.v;memory.z=q.z;memory.t=t;
    const eye=q.z+.75,solid=PP.isle?.aquaCollision?.()?.solid;
    let active=0;
    for(const [k,a] of batch.entries()){
      const index=a.index??k,prev=memory.offsets[index],r=a.size;
      const dx=a.u-q.u,dy=a.v-q.v,dz=(a.z-eye)/ZK;
      const old=memory.probes[index]||={};
      const vx=Math.cos(a.yaw),vy=Math.sin(a.yaw);
      const rx=dt&&old.x!=null?(dx-old.x)/dt:vx,ry=dt&&old.y!=null?(dy-old.y)/dt:vy;
      const rz=dt&&old.z!=null?(dz-old.z)/dt:0;
      old.x=dx;old.y=dy;old.z=dz;
      if(!prev&&(!wet||dx*dx+dy*dy+dz*dz>5.88))continue;
      // 面对横向穿行的游泳者，根据双方相对速度预判交汇点。避让方向位于相对速度的垂面上。
      const flat=Math.hypot(rx,ry),speed=Math.hypot(flat,rz);
      const nx=flat>.001?-ry/flat:-vy,ny=flat>.001?rx/flat:vx;
      const hz=speed>.01?flat/speed:1,vertical=speed>.01?rz/speed:0;
      const hx=-ny*vertical,hy=nx*vertical;
      const along=(ny*dx-nx*dy)*hz+vertical*dz;
      const side=dx*nx+dy*ny,lift=dx*hx+dy*hy+dz*hz;
      const margin=.235+.299*r+moving*(.074+.147*r);
      const front=1.056+.461*r+Math.min(1.086,moving*speed*.413);
      const ask=wet&&Math.hypot(side,lift)<margin?1-sm(.361*r,front,Math.abs(along)):0;
      if(!ask&&!prev)continue;
      const s=prev||{x:0,y:0,z:0,bend:0,rise:0};
      const safe=(x,y,z,cushion=.508)=>{
        const u=a.u+x,v=a.v+y,h=a.z+z*ZK;
        if(h+ZK*r*.263>water-.043)return false;
        for(const b of batch){
          if(a===b)continue;
          const l=u-b.u,m=v-b.v,n=(h-b.z)/ZK;
          if(l*l+m*m+n*n<(cushion*(r+b.size))**2)return false;
        }
        if(!solid)return true;
        for(const d of [-.35,0,.35]){
          const i=u+vx*d*r,j=v+vy*d*r,f=h+ZK*d*r*Math.sin(a.pitch),w=r*(d?.157:.215);
          if(solid(i,j,f)||solid(i,j,f-ZK*w)||solid(i,j,f+ZK*w)||
            solid(i-vy*w,j+vx*w,f)||solid(i+vy*w,j-vx*w,f))return false;
        }
        return true;
      };
      let tx=0,ty=0,tz=0,best=-Infinity;
      if(ask)for(const [u,h] of routes){
        const ax=u*nx+h*hx,ay=u*ny+h*hy,az=h*hz;
        const proj=side*u+lift*h,prior=s.x*ax+s.y*ay+s.z*az;
        const score=proj+prior*.815-.031*Math.abs(h);
        if(score<=best)continue;
        const gap=Math.min(.574,(margin-proj)*ask),x=ax*gap,y=ay*gap,z=az*gap;
        if(safe(x,y,z,.594)){best=score;tx=x;ty=y;tz=z;}
      }
      // 与帧率无关的短冲刺。原泳道开始受阻时，先收回至可通过的偏移。
      const distance=Math.hypot(tx-s.x,ty-s.y,tz-s.z);
      const rate=first?1:Math.min(1-Math.exp(-dt*(8.42+3.09*moving)),dt*(1.16+.591*moving)/(distance||1));
      let x=s.x+(tx-s.x)*rate,y=s.y+(ty-s.y)*rate,z=s.z+(tz-s.z)*rate;
      if(!safe(x,y,z)){
        // 鱼群缓慢会合时只收回必要的一段，避免高刷新率下相邻两帧之间忽然缩短五分之一。
        let valid=0,blocked=1;
        for(let j=0;j<8;j++){
          const f=(valid+blocked)*.5;
          if(safe(x*f,y*f,z*f))valid=f;
          else blocked=f;
        }
        x*=valid;y*=valid;z*=valid;
      }
      // 鱼身有长度。中心躲开了眼位，横过近处时摆尾仍会扫到镜头。
      // 在本帧剩余的游速内，按头、躯干和尾柄实际方向侧移。仍保留原来的游线和邻鱼间距。
      if(wet&&(x+dx)**2+(y+dy)**2+(z+dz)**2<(.57*r+.327)**2){
        const pitch=a.pitch+s.rise,yaw=a.yaw+s.bend;
        const ax=Math.cos(yaw)*Math.cos(pitch),ay=Math.sin(yaw)*Math.cos(pitch),az=Math.sin(pitch);
        for(const l of [0,-.327,.327]){
          const fx=dx+x+l*r*ax,fy=dy+y+l*r*ay,fz=dz+z+l*r*az;
          const d=Math.hypot(fx,fy,fz),space=.153+r*(l<0?.108:l>0?.16:.207);
          if(d>=space||d<.000001)continue;
          const f=(space-d)/d,tx=x+fx*f,ty=y+fy*f,tz=z+fz*f;
          const mag=Math.hypot(tx-s.x,ty-s.y,tz-s.z);
          const k=first?1:Math.min(1,dt*1.974/(mag||1));
          const px=s.x+k*(tx-s.x),py=s.y+k*(ty-s.y),pz=s.z+k*(tz-s.z);
          if(safe(px,py,pz)){x=px;y=py;z=pz;}
        }
      }
      if(dt>0){
        const yaw=.362*Math.tanh(((y-s.y)*vx-(x-s.x)*vy)*2/dt);
        const pitch=.272*Math.tanh((z-s.z)*2/dt);
        const turn=1-Math.exp(-dt*6.42);
        s.bend+=(yaw-s.bend)*turn;s.rise+=(pitch-s.rise)*turn;
      }
      if(Math.abs(x)+Math.abs(y)+Math.abs(z)+Math.abs(s.bend)+Math.abs(s.rise)<.0001){
        memory.offsets[index]=null;continue;
      }
      s.x=x;s.y=y;s.z=z;memory.offsets[index]=s;active++;
      a.u+=x;a.v+=y;a.z+=z*ZK;a.yaw+=s.bend;a.pitch+=s.rise;
      a.kick=Math.min(1,Math.hypot(s.bend,s.rise)*3);
    }
    if(!active&&!wet)veers.delete(q);
  }
  // 水域统一使用近景鱼身，游到镜头前不替换网格。每种模板只上传一次，实例按整个姿势的包围盒剔除。
  // 贴地、翻滚和有独立装饰关节的动物仍由原来的逐点姿态控制。
  function ambient(m,instanced,id,u,v,z,yaw,len,pose){
    if(!instanced||pose.grounded||pose.roll||pose.sway!=null||id==='gardeneel')
      return put(m,id,u,v,z,yaw,len,pose);
    const template=bodyForm(id,pose);
    (m.school||=[]).push({id,u:u+(m.ox||0),v:v+(m.oy||0),z:z+(m.oz||0),yaw,len,pose,template,
      shape:{r:1.19*len,down:2.67*len,up:2.67*len},pick:m.pick||0});
  }
  // 林间泉与各地共用同一支木漂。高度用 z，半径用格，第三列是这圈到下一圈的色带。
  // 线端在 .3，漂肩以下是浅木腹。夜钓只有尖端和一圈上肩的朱色夜标发亮，没入水中时只看漂尖。
  const cork=[
    [-.35,0,'#45464b'],[-.324,.016,'#45464b'],[-.14,.019,'#987249'],
    [-.091,.065,'#cda06a'],[-.03,.101,'#ddbb88'],[.048,.119,'#f7edce'],
    [.113,.122,'#4e4440'],[.137,.121,'#bd4735'],[.196,.112,'#cf5137'],
    [.258,.078,'#de6942'],[.286,.047,'#553d35'],[.30,.032,'#574841'],
    [.33,.019,'#504543'],[.469,.016,'#f4edcf'],[.544,.017,'#d14127'],
    [.57,.029,'#f25e2a'],[.70,.030,'#ff8245'],[.732,.021,'#ffa967'],[.742,0]
  ];
  const corkSides=12,corkSection=Array.from({length:corkSides},(_,j)=>[Math.cos(TAU*j/corkSides),Math.sin(TAU*j/corkSides)]);
  const waterUp=[0,0,1],corkUnit=2.83/1.155;
  function woodFloat(m,dip,bearing,tilt,night){
    const e=Math.cos(bearing),s=Math.sin(bearing),cb=Math.cos(tilt),sb=Math.sin(tilt);
    let prev;
    for(let i=0;i<cork.length;i++){
      const [h,r]=cork[i],lo=cork[i-1]||cork[i],hi=cork[i+1]||cork[i];
      const [nr,nz]=nrm([(hi[0]-lo[0])/corkUnit,lo[1]-hi[1],0]);
      const row=corkSection.map(([x,y])=>{
        const f=r*x*cb+(h-.3)*sb/corkUnit,w=x*nr*cb+nz*sb;
        return {p:[e*f-s*y*r,s*f+e*y*r,.3-dip+(h-.3)*cb-x*r*sb*corkUnit],
          n:[e*w-s*y*nr,s*w+e*y*nr,nz*cb-x*nr*sb]};
      });
      if(prev){
        // 倾斜后离水最低的一端决定漂肩还有多少夜标可见。水纹、冰孔和木头不共用发光色。
        const dry=.3-dip+(lo[0]-.3)*cb-lo[1]*Math.abs(sb)*corkUnit;
        const band=night&&lo[0]===.196?sm(.017,.116,dry):0;
        const tip=night&&lo[0]>=.544;
        const mat=tip||band>0?MAT().glow:MAT().flat;
        const col=tip?mix(C(lo[2]),C('#ffad79'),.54):band?mix(C('#50282a'),C('#ef6f4c'),band):C(lo[2]);
        for(let j=0;j<corkSides;j++){
          const k=(j+1)%corkSides,a=prev[j],b=prev[k],c=row[k],d=row[j];
          if(lo[1])m.triN(a.p,b.p,c.p,a.n,b.n,c.n,col,col,col,mat);
          if(r)m.triN(a.p,c.p,d.p,a.n,c.n,d.n,col,col,col,mat);
        }
      }
      prev=row;
    }
  }
  // 仅在已经承重的冰盖上画孔心、内侧湿痕、凿碎的霜沿。冰屑随位置确定，不随风、时间或鱼讯挪动。
  function iceLip(m,u,v){
    const n=33,seed=hs(u,v)*TAU,core=[0,0,.019],deep=C('#1b4251');
    const rim=[];
    for(let j=0;j<n;j++){
      const noise=k=>hs(seed*77+k,j),a=TAU*(j+.36*noise(1))/n;
      const dx=Math.cos(a),dy=Math.sin(a),to=(r,h)=>[r*dx,r*dy,h];
      const r=.35+.013*Math.sin(4*a+seed)+.009*Math.cos(7*a-seed)+.012*noise(2);
      const drift=.5+.5*Math.cos(a-seed),lift=.13+.7*drift*drift+.16*noise(3);
      const dr=.032+.026*noise(4)+.021*drift,moist=.5+.42*Math.sin(5*a+seed)+.08*noise(5);
      const sheen=.5+.43*Math.cos(a+.9)+.07*noise(5);
      rim.push({
        lip:to(r,.019),water:mix(C('#1a485a'),C('#387182'),sheen),
        wet:to(r+.014,.042+.016*noise(6)),shade:mix(C('#316782'),C('#74adbd'),.45*noise(7)+.55*moist),
        peak:to(r+dr,.047+lift*.079),frost:mix(C('#6ba2bc'),C('#e4f2f0'),.18+.5*lift+.21*moist+.11*noise(8)),
        base:to(r+dr+.046+.046*noise(9),-.014),baseCol:mix(C('#669aae'),C('#add3dc'),.3*noise(10)+.7*moist),
        slope:nrm([dx*.41,dy*.41,1]),inner:nrm([-dx*.46,-dy*.46,1])
      });
    }
    for(let j=0;j<n;j++){
      const a=rim[j],b=rim[(j+1)%n];
      m.triN(core,a.lip,b.lip,waterUp,waterUp,waterUp,deep,a.water,b.water);
      // 凿刀划湿的竖壁和积霜的斜面分开受光，水面不跟随碎冰起伏。
      m.tri(a.lip,a.wet,b.wet,a.shade);m.tri(a.lip,b.wet,b.lip,b.shade);
      m.triN(a.wet,a.peak,b.peak,a.inner,waterUp,waterUp,a.shade,a.frost,b.frost);
      m.triN(a.wet,b.peak,b.wet,a.inner,waterUp,b.inner,a.shade,b.frost,b.shade);
      m.triN(a.peak,a.base,b.base,a.slope,waterUp,waterUp,a.frost,a.baseCol,b.baseCol);
      m.triN(a.peak,b.base,b.peak,a.slope,waterUp,b.slope,a.frost,b.baseCol,b.frost);
    }
    for(let k=0;k<13;k++){
      const a=seed+(hs(k,seed)-.5)*(k<8?2.1:TAU),c=Math.cos(a),s=Math.sin(a);
      const r=.449+.09*hs(seed+1,k),w=.016+.033*hs(seed+2,k),h=w*(1.17+hs(seed+3,k));
      const q=(x,y,z=-.005)=>[(r+w*x)*c-w*y*s,(r+w*x)*s+w*y*c,z];
      const a0=q(-.85,-.48),a1=q(.34,-.82),a2=q(.66,.51),a3=q(-.43,1.14);
      const b0=q(-.37,-.23,h),b1=q(.21,.49,h*.71);
      m.tri(a0,a1,b0,'#8ab8ca');m.tri(a1,b1,b0,'#c1e2eb');m.tri(a1,a2,b1,'#9ac8d6');
      m.tri(a2,a3,b1,'#bfdde1');m.tri(a3,b0,b1,'#e5f6f6');m.tri(a3,a0,b0,'#9bcbd9');
    }
  }
  function bobber(m,b,t=0,o={}){
    const {u,v,z,dip=0,ice}=b,ox=m.ox,oy=m.oy,oz=m.oz,pk=m.pick,sway=m.sway;
    m.at(u,v,z).pk(0);m.sway=0;
    try{
      const env=PP.env?.get?.();
      const speed=Math.max(0,Math.min(1,o.wind??env?.fx?.wind??0));
      const yaw=o.windYaw??Math.atan2(-.33,-.45)+.24*Math.sin(t*.24);
      const tug=sm(.04,.28,dip),tilt=(ice?.62:1)*(.08+speed*.19+(.051+.036*speed)*Math.sin(t*2.1))-.088*tug;
      if(ice)iceLip(m,u,v);
      woodFloat(m,dip,yaw,tilt,o.night??(env?.time?.phase==='night'));
      // 短弧末端渐细，向背风面拖长，冰孔内实际水面限制了波纹的传播范围。
      // 用连贯相位，试探和黑漂只加强波高，不让旧涟漪在咬钩瞬间变成新的一圈。
      for(let k=0;k<2;k++){
        const phase=t*(ice?.83:.64)+.5*k,p=phase-Math.floor(phase),fade=sm(0,.18,p)*(1-sm(.6,1,p));
        if(fade<.01)continue;
        const r=ice?.138+p*.163:.158+p*.86,z0=ice?.035:.064;
        const col=C(ice?'#78aab4':'#a6cfcf');
        for(let j=0;j<2;j++){
          let last,edge;
          for(let i=0;i<=10;i++){
            const f=i*.1,a=yaw+j*3.17-.97+1.36*f+.22*Math.sin(p*3.6+k)+.16*k;
            const wave=r*(1+.028*Math.sin(a*3+p*4.1)+speed*(ice?.031:.087)*Math.cos(a-yaw));
            const w=fade*(.011+.012*tug+.004*speed)*(ice?.51:1)*Math.sin(Math.PI*f);
            const point=d=>[d*Math.cos(a),d*Math.sin(a),z0+.08*w];
            const left=point(wave-w),right=point(wave+w);
            if(i>1)m.tri(last,edge,right,col);
            if(i&&i<10)m.tri(last,right,left,col);
            last=left;edge=right;
          }
        }
      }
    }finally{m.at(ox,oy,oz).pk(pk);m.sway=sway;}
  }
  PP.previewModel=previewModel;
  PP.AQUA = { tpl, bodyForm, put, paint, swim, bitePose, avatar, releaseAvatars, ambient, veer, bobber };
  (PP.geometryModules||={}).aqua3d=loadAqua3d;
})();
