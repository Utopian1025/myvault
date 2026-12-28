// 云雾咖啡园。树、日晒床、脱壳机的拾取位与碰撞归 COUNTRY3D，原料与进度归 COFFEE。
// 三类网格分别放固定器具、随作物阶段更新的物产、每帧变化的机械和劳动动作。
(function loadCoffeeGarden3d() {
  'use strict';
  const PP=window.PP,M=PP.g3.MAT,TAU=Math.PI*2,Z=2.83/1.155;
  const fixtures={},harvest={},motion={};
  const iron='#3f4241',enamel='#784135',jade='#7c6952',cream='#e4cda5',tin='#888775';
  const oak='#825337',mahogany='#5b3728',wood='#a87349',sand='#bb8b59',brass='#a86f42',edge='#d29f5e';
  const blade='#466b43',vein='#95a55d',sienna='#965d42',umber='#664734',straw='#ceae72';
  const rand=(i,s)=>{const u=Math.sin(i*137.231+s*341.137)*36481.173;return u-Math.floor(u);};
  const clamp=t=>Math.min(1,Math.max(0,t));
  const ease=t=>{const u=clamp(t);return u*u*(3-2*u);};
  const phase=(f,a,b)=>ease((f-a)/(b-a));
  const active=(o,s,verb)=>o.work?.verb===verb&&(o.work.pk??o.work.site?.pk)===s.pk;
  const dx=(p,x,y,z)=>[p[0]+x,p[1]+y,p[2]+z];
  const polar=(p,t,r,h=0)=>dx(p,Math.cos(t)*r,Math.sin(t)*r,h);
  const mix=(a,b,f)=>a.map((x,i)=>x+(b[i]-x)*f);
  const tint=(col,f)=>(typeof col==='string'?PP.g3.hex(col):col).map(x=>x*f);
  const unit=(x,y,z)=>{const l=Math.hypot(x,y,z)||1;return [x/l,y/l,z/l];};
  const cross=(a,b)=>unit(a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]);
  const face=(m,a,b,c,mat=M.flat)=>m.triN(a.p,b.p,c.p,a.n,b.n,c.n,a.c,b.c,c.c,mat);
  // 手部与实物都以站点局部坐标表示，沿 v 正半轴站立时，右手在 u 正半轴。
  const turn=f=>Math.PI/2+TAU*2*phase(f,.155,.845);
  const grip=(f,r=.361,v=1.185)=>[.364+r*Math.cos(turn(f)),v,2.49+Z*r*Math.sin(turn(f))];
  function point(verb,progress=0,index=0){
    const f=clamp(progress),left=!!index;
    if(verb==='chull')return left?[-.461,1.202,1.168]:grip(f);
    if(verb==='cpick')return left?[-.15,.82,3.76]:[.37,.67,4.08];
    if(verb==='cplant')return left?[-.334,.296,.374]:[0,.13,.34];
    if(verb==='cturn'){
      if(left)return [-1.121,.951,2.309];
      const q=phase(f,.121,.899),wave=TAU*q;
      return [.26+.711*Math.cos(wave),1.043-.241*Math.sin(2*wave),2.89+.212*Math.sin(wave)**2];
    }
    const q=phase(f,.255,.81),w=Math.sin(q*Math.PI);
    return left?[-.463-.066*w,.672,3.115+.148*w]:[.392+.409*Math.sin(q*TAU),.384-.488*w,2.39+.079*w];
  }

  // 软枝曲面。截面跟随实际的纵横比例，曲线从一个节间延续到下一节间。
  function tube(m,pts,radii,col,mat=M.flat,n=6){
    let tangent,prior;
    for(let i=0;i<pts.length;i++){
      const p=pts[i],lo=pts[Math.max(i-1,0)],hi=pts[Math.min(i+1,pts.length-1)];
      const d=unit(hi[0]-lo[0],hi[1]-lo[1],(hi[2]-lo[2])/Z);
      if(!tangent||Math.abs(tangent[0]*d[0]+tangent[1]*d[1]+tangent[2]*d[2])>.938)
        tangent=Math.abs(d[2])<.82?[0,0,1]:[1,0,0];
      const bitangent=cross(d,tangent);
      tangent=cross(bitangent,d);
      const ring=[];
      for(let j=0;j<n;j++){
        const a=j*TAU/n,x=Math.cos(a),y=Math.sin(a),r=radii[i];
        const N=tangent.map((v,k)=>x*v+y*bitangent[k]);
        ring.push({p:dx(p,N[0]*r,N[1]*r,N[2]*r*Z),n:N,c:tint(col,.921+.081*Math.cos(j*4.13)+.057*i/pts.length)});
      }
      if(prior)for(let j=0;j<n;j++){
        const k=(j+1)%n;
        face(m,prior[j],prior[k],ring[k],mat);
        face(m,prior[j],ring[k],ring[j],mat);
      }
      if(i===0||i===pts.length-1)for(let j=1;j<n-1;j++){
        const a=ring[j].p,b=ring[j+1].p;
        m.tri(ring[0].p,i?a:b,i?b:a,col,mat);
      }
      prior=ring;
    }
  }
  // 错开的两圈三角形给果皮和生豆连续法线。相同大小的果实共用单位网格。
  const unitOrbs=new Map();
  function orb(m,p,r,h,col,n=5,ry=r,gloss=false){
    if(!unitOrbs.has(n)){
      const ring=[];
      for(let j=0;j<n*2;j++){
        const t=TAU*j/(2*n),f=j%2?.439:-.439;
        ring.push(unit(.899*Math.cos(t),.899*Math.sin(t),f));
      }
      unitOrbs.set(n,ring.concat([[0,0,-1],[0,0,1]]));
    }
    const verts=unitOrbs.get(n).map(([x,y,z])=>{
      const c=tint(col,.941+.21*z),shine=gloss?.49*Math.max(0,-.37*x+.671*y+.64*z)**18:0;
      return {p:dx(p,x*r,y*ry,z*h),n:unit(x,y*r/ry,z*r*Z/h),c:shine?mix(c,[1,.881,.654],shine):c};
    });
    for(let j=0;j<2*n;j+=2){
      const a=verts[j],b=verts[j+1],c=verts[(j+2)%(2*n)],d=verts[(j+3)%(2*n)];
      face(m,verts[2*n],c,a);face(m,a,c,b);face(m,b,c,d);face(m,b,d,verts[2*n+1]);
    }
  }
  // 干果和山边碎石的简化外形，底端略藏入承托面。
  function pip(m,x,y,z,r,h,col,angle=0,ratio=.84){
    const a=Math.cos(angle)*r,b=Math.sin(angle)*r,q=[x-a*.22,y-b*.22,z+h];
    const corners=[[x+a,y+b,z],[x-b*ratio,y+a*ratio,z],[x-a,y-b,z],[x+b*ratio,y-a*ratio,z]];
    for(let j=0;j<4;j++)m.tri(corners[j],corners[(j+1)%4],q,j%2?col:tint(col,.86),M.flat);
  }
  function rod(m,a,b,r,col=oak,mat=M.plank,end=r,n=5){
    m.stem(a,b,r,end,col,mat,n);
  }
  function slat(m,a,b,w,h,col,mat=M.plank){
    const d=unit(b[1]-a[1],a[0]-b[0],0);
    const p=(q,s,t)=>dx(q,d[0]*s*w,d[1]*s*w,t*h);
    for(const s of [-1,1]){
      m.quad(p(a,s,-1),p(a,s,1),p(b,s,1),p(b,s,-1),col,mat);
      m.quad(p(a,-1,s),p(b,-1,s),p(b,1,s),p(a,1,s),s>0?tint(col,1.066):tint(col,.809),mat);
    }
    for(const q of [a,b])m.quad(p(q,-1,-1),p(q,-1,1),p(q,1,1),p(q,1,-1),tint(col,.859),mat);
  }
  function tie(m,x,y,z,r,h,loops=3){
    // 两道收紧的内缘抱住桩身，从床下往上也看不到绳圈和木头之间漏出的光。
    m.cyl(x,y,z-h*.319,z,r*.673,r,'#a7713d',M.cloth,7,false);
    for(let i=0;i<loops;i++)m.cyl(x,y,z+i*h,z+(i+.931)*h,r,r,i%2?straw:'#bd944e',M.cloth,7,false);
    m.cyl(x,y,z+(loops-.069)*h,z+(loops+.224)*h,r,r*.673,straw,M.cloth,7,false);
  }
  function woodPost(m,x,y,z,h,r,col=wood){
    m.cyl(x,y,z,h,r,r*.931,col,M.plank,7,true,sand);
    m.cyl(x,y,h-.149,h-.093,r*1.013,r*1.043,tint(col,.846),M.plank,7,false);
  }

  // 咖啡叶沿主脉两侧对生，叶缘轻卷。端部才随风摆动，叶柄留在枝节上。
  const greens=['#40684a','#537645','#416b4a','#588147','#345c47','#607d4f'];
  function leaf(m,p,t,L,W,rise,curve,color,seed,veined=true){
    const c=Math.cos(t),s=Math.sin(t),tilt=.244*Math.sin(seed*4.56);
    const point=(f,w,h=0)=>{
      const arch=Math.sin(f*Math.PI),r=L*f;
      const side=W*w+arch*L*.064*Math.sin(seed);
      return dx(p,c*r-s*side,s*r+c*side,rise*f+curve*arch+W*Z*(w*tilt-.233*Math.abs(w))+h);
    };
    // 同一片叶的脉络与叶肉共用截面。叶脉嵌在叶面里，没有悬浮贴片或迎风裂缝。
    const sheet=(a,b,c,k=0)=>{
      const leafColor=v=>k?mix(v.c,PP.g3.hex(vein),k):v.c;
      m.triN(a.p,b.p,c.p,a.n,b.n,c.n,leafColor(a),leafColor(b),leafColor(c),M.leaf);
      const n=m.w.length;
      m.w[n-3]=a.w;m.w[n-2]=b.w;m.w[n-1]=c.w;
    };
    const lerp=(a,b,f)=>({
      p:mix(a.p,b.p,f),n:unit(...mix(a.n,b.n,f)),c:mix(a.c,b.c,f),w:a.w+(b.w-a.w)*f
    });
    let prev;
    for(let j=0;j<=5;j++){
      const f=j/5,breadth=[0,.682,1,.864,.481,0][j];
      const slope=(rise+curve*Math.PI*Math.cos(f*Math.PI))/(L*Z);
      const row=(side,rib)=>{
        const width=rib?(veined?(.069-.049*f):0):.978+.105*Math.sin(j*3.55+seed+side);
        const w=side*breadth*width,fold=tilt-(rib?0:side*.573);
        const curl=!rib&&breadth?W*.163*Math.sin(j*4.18+seed+.853*side):0;
        return {p:point(f,w,curl),n:unit(-slope*c+s*fold,-slope*s-c*fold,1),
          c:tint(color,(rib?1.059:.843)+.108*f+.048*Math.sin(seed+j)),w:f*f*.103};
      };
      const ribs=[row(-1,true),row(1,true)],edges=[row(-1,false),row(1,false)];
      if(prev){
        if(veined){
          if(j!==1)sheet(prev.ribs[0],prev.ribs[1],ribs[1],.537);
          if(j!==5)sheet(prev.ribs[0],ribs[1],ribs[0],.537);
        }
        for(let i=0;i<2;i++){
          const a=prev.ribs[i],b=prev.edges[i],c=edges[i],d=ribs[i];
          if(j!==1)sheet(a,b,c);
          if(j===5)continue;
          if(veined&&L>.328&&(j===2||j===3)){
            const e=lerp(a,d,.084),g=lerp(d,c,.746);
            sheet(a,e,g,.312);sheet(a,g,c);sheet(e,d,g);
          }else sheet(a,d,c);
        }
      }
      prev={ribs,edges};
    }
  }
  function flower(m,p,theta,r){
    // 花冠从短花筒向外弯，五瓣沿同一方向微卷，黄花心朝向叶腋外侧。
    const t=.48+.284*Math.sin(theta*4.162),u=Math.sin(t),v=Math.cos(t);
    const c=Math.cos(theta),s=Math.sin(theta);
    const q=(a,d,h)=>{
      const x=r*(v*d*Math.cos(a)+u*h),y=r*d*Math.sin(a),z=r*Z*(v*h-u*d*Math.cos(a));
      return dx(p,c*x-s*y,s*x+c*y,z);
    };
    const center=q(0,0,.356);
    for(let i=0;i<5;i++){
      const a=i*TAU/5,cap=q(a+.259,1.036,.626),l=q(a-.441,.724,.573),b=q(a+.596,.712,.457);
      m.tri(p,q(a-.711,.164,.336),q(a+.711,.164,.336),'#e2cea2',M.flat);
      m.tri(center,l,cap,i%2?'#fff3d8':'#f8efd4',M.flat);
      m.tri(center,cap,b,i%2?'#f1dfbc':'#fef8dc',M.flat);
      m.tri(q(a-.786,.248,.415),q(a+.786,.248,.415),q(a,.184,.614),'#eab544',M.flat);
    }
    pip(m,...center,r*.211,r*.499,'#f6cc64',theta);
  }
  const scarlet=['#ae3631','#cf5033','#953241','#ba3e36','#d87a3b','#902f2b'];
  const immature=['#7f8d52','#99a34c','#86a554','#baad55','#749853'];
  const cherryProfiles=new Map(),paintedCherries=new Map();
  function cherry(m,p,r,color,front){
    // 近手的果实保留凹蒂和果脐。复用带法线与蜡质亮斑的剖面，每帧只移动手能摘到的两颗。
    const n=front?10:8;
    let shape=cherryProfiles.get(n);
    if(!shape){
      const rings=front?[[0,2.412],[.568,2.32],[.944,1.112],[.97,-.783],[.68,-2.179],[.291,-2.683],[0,-2.594]]:
        [[0,2.412],[.62,2.16],[.981,.776],[.94,-.899],[.61,-2.312],[0,-2.667]];
      shape=rings.map(([radius,z],j)=>{
        const [l,top]=rings[Math.max(0,j-1)],[u,bottom]=rings[Math.min(rings.length-1,j+1)];
        return Array.from({length:n},(_,i)=>{
          const a=i*TAU/n,x=Math.cos(a),y=Math.sin(a);
          const norm=radius?unit(x*(top-bottom),y*(top-bottom),Z*(u-l)):[0,0,j?-1:1];
          const light=Math.max(0,-.372*x+.822*y+.094*z);
          return {p:[x*radius,y*radius,z],n:norm,k:.953+z*.085,
            shine:light**9*(j===2?.417:j===1?.126:.041)};
        });
      });
      cherryProfiles.set(n,shape);
    }
    const key=n+color;
    let tpl=paintedCherries.get(key);
    if(!tpl){
      tpl=new PP.g3.Mesh();
      let prev;
      for(let j=0;j<shape.length;j++){
        const row=shape[j].map(v=>({p:v.p,n:v.n,c:mix(tint(color,v.k),[1,.926,.752],v.shine)}));
        if(prev)for(let k=0;k<n;k++){
          const b=(k+1)%n;
          if(j>1)face(tpl,prev[k],row[k],prev[b]);
          if(j<shape.length-1)face(tpl,prev[b],row[k],row[b]);
        }
        prev=row;
      }
      paintedCherries.set(key,tpl);
    }
    const x=p[0]+m.ox,y=p[1]+m.oy,z=p[2]+m.oz,tag=m.pick*32+M.flat;
    for(let j=0;j<tpl.p.length;j+=3){
      m.p.push(x+r*tpl.p[j],y+r*tpl.p[j+1],z+r*tpl.p[j+2]);
      m.c.push(tpl.c[j],tpl.c[j+1],tpl.c[j+2]);
      m.n.push(tpl.n[j],tpl.n[j+1],tpl.n[j+2]);
      m.w.push(m.sway);m.m.push(tag);
    }
  }
  function seedling(m,k=1){
    const p=[0,.098,.224],a=dx(p,.072*k,.038*k,1.137*k),b=dx(a,-.114*k,.043*k,.89*k);
    tube(m,[p,a,b],[.046,.032,.022],'#758144',M.flat,5);
    for(const sign of [-1,1]){
      leaf(m,a,sign<0?3.48:.18,.574*k,.197*k,.171*k,.311*k,'#49843c',sign);
      leaf(m,b,sign<0?-1.73:1.39,.419*k,.161*k,.435*k,.267*k,'#91b847',sign*4);
      leaf(m,b,sign<0?2.61:-.683,.247*k,.091*k,.563*k,.102*k,'#b9c34b',sign*3);
    }
  }

  fixtures.coffeeTree=(m,s)=>{
    // 三畦都有排水沟、落叶覆盖的火山土和一支绑苗杆，空畦仍有对应的补种目标。
    const seed=s.i*.691,root=[0,0,.218],N=[0,0,1];
    const ring=(j,r,h,col,slope)=>{
      const a=j*TAU/32,p=polar([0,0,h],a,r*(.981+.037*Math.sin(a*5+seed)+.026*Math.sin(a*9+seed)));
      return {p,n:unit(Math.cos(a)*slope,Math.sin(a)*slope,1),
        c:tint(col,1+.097*Math.sin(a*3+seed)+.066*Math.sin(a*11-seed))};
    };
    const row=j=>[ring(j,.246,.238,umber,-.164),ring(j,.757,.351,sienna,.051),
      ring(j,1.234,.182,'#925033',.287),ring(j,1.421,-.077,'#764131',.54)];
    const start=row(0);
    let prev=start;
    for(let i=0;i<32;i++){
      const a=i*TAU/32,next=i===31?start:row(i+1);
      face(m,{p:root,n:N,c:PP.g3.hex(umber)},prev[0],next[0],M.soil);
      for(let k=0;k<3;k++){
        face(m,prev[k],prev[k+1],next[k+1],M.soil);
        face(m,prev[k],next[k+1],next[k],M.soil);
      }
      const p=mix(prev[1].p,prev[2].p,.09+.783*rand(i,s.i));
      if(i%4===0)pip(m,...dx(p,0,0,-.045),.102,.124,'#b88958',a+i);
      else {
        const b=1.093+2.616*rand(i,s.i+39),center=dx(p,0,0,.003),tip=polar(p,a+b,.152,.027);
        const l=polar(p,a+b+.483,.074,.051),r=polar(p,a+b-.537,.091,.046);
        m.tri(center,l,tip,i%2?'#b96731':'#ce9145',M.flat);
        m.tri(center,tip,r,i%3?'#825031':'#b38a41',M.flat);
      }
      prev=next;
    }
    woodPost(m,-.168,-.151,.061,4.298,.074,'#aa7745');
    tie(m,-.168,-.151,2.042,.096,.068);
    // 深色烧印配对叶与种子实物图案。等级和果实阶段由树本身表达。
    const y=-.011;
    m.box(-.439,y-.087,2.966,.433,y+.034,3.918,'#79432a',M.plank);
    m.box(-.402,y+.023,3.057,.396,y+.063,3.855,'#bf8450',M.plank);
    // 空畦和刚栽的小苗没有枝叶，停步或直起身时准星会越过原来的牌沿。
    // 让标牌有一块与背桩相连的挡雨楣，远处的脱壳机不能抢到这个站点。
    m.box(-.378,y-.087,3.888,.378,y+.037,4.128,'#79432a',M.plank);
    m.box(-.321,y+.028,3.883,.321,y+.063,4.094,'#bf8450',M.plank);
    m.box(-.421,y-.162,4.118,.421,y+.103,4.191,'#573421',M.plank);
    m.disc(0,y+.067,3.966,.061,'v',cream,M.flat,9);
    for(const sign of [-1,1]){
      const p=(x,z)=>[x*sign,y+.067,z];
      m.quad(p(.017,3.488),p(.118,3.736),p(.304,3.765),p(.218,3.542),cream,M.flat);
      m.disc(.322*sign,y+.067,3.441,.028,'v',iron,M.metal,5);
    }
    for(let i=0;i<=s.i;i++)m.disc((i-s.i*.5)*.121,y+.067,3.276,.044,'v',cream,M.flat,7);
  };

  // 整枝压在方便手摘的高度。两株已结果，第三株从小苗开始，采完的老株保留枝叶。
  // 进入或结束收果、脱壳时物产层要和动态层交接。树没有变化，按地块复用上一次的局部顶点。
  // 仅缓存三块田的最后一种形态。离岛时与场景一起释放，背包和时钟始终由 COFFEE 读取。
  const crowns=new Map();
  function release(){crowns.clear();paintedCherries.clear();}
  harvest.coffeeTree=(m,s,state)=>{
    if(!state?.planted){crowns.delete(s.i);return;}
    if(state.cover)PP.COUNTRY3D.mulch(m,s,state.cover);
    if(state.stage===0&&state.sapling){crowns.delete(s.i);seedling(m);return;}
    let tree=crowns.get(s.i);
    if(!tree||tree.stage!==state.stage){
      const mesh=new PP.g3.Mesh();
      drawCrown(mesh,s,state);
      tree={stage:state.stage,p:Float32Array.from(mesh.p),n:Float32Array.from(mesh.n),
        c:Float32Array.from(mesh.c),w:Float32Array.from(mesh.w),mat:Uint8Array.from(mesh.m)};
      crowns.set(s.i,tree);
    }
    const {p,n,c,w,mat}=tree,tag=m.pick*32;
    for(let i=0,j=0;j<w.length;i+=3,j++){
      m.p.push(p[i]+m.ox,p[i+1]+m.oy,p[i+2]+m.oz);
      m.n.push(n[i],n[i+1],n[i+2]);
      m.c.push(c[i],c[i+1],c[i+2]);
      m.m.push(mat[j]+tag);m.w.push(w[j]);
    }
  };
  function drawCrown(m,s,state){
    const stage=state.stage,seed=s.i*11+4;
    // 两处手摘点旁留出果蒂的空间。各叶腋按同一套成熟果径错开，青果转红不换枝。
    const ready=[0,1].map(i=>{
      const q=point('cpick',0,i);
      const group=[];
      for(const sign of [-1,1]){
        group.push([dx(q,.203*sign,-.077,.164*sign),.089,i+1+sign]);
        group.push([dx(q,.106*sign,-.235,-.323),.074,3+sign]);
      }
      return [[q,.126],...group];
    });
    const reserved=ready.flat();
    const free=(p,r)=>reserved.every(([a,R])=>{
      const x=a[0]-p[0],y=a[1]-p[1],z=(a[2]-p[2])/Z;
      return x*x+y*y+z*z>1.139*(r+R)*(r+R);
    });
    const origin=[0,.067,.221],p=(z,t=.0,r=.071)=>[
      r*Math.sin(z*1.44+seed*.491)+t,.074+r*Math.cos(z*1.671+seed),z];
    const heights=[.21,1.136,1.867,2.615,3.373,4.063,4.884,5.587,6.042];
    const stem=heights.map(z=>p(z));
    tube(m,stem,[.184,.116,.101,.082,.074,.062,.054,.041,.029],'#805130',M.flat,8);
    for(let i=0;i<5;i++){
      const a=i*1.251+seed;
      tube(m,[stem[1],polar(origin,a,.175,.318),polar(origin,a,.434,.022)],[.097,.085,.036],'#805434',M.flat,5);
    }
    const shade=['#274f30','#456c39','#385c30'];
    // 先有两侧侧枝，再从成对叶腋伸出花梗与成串果实。
    for(let j=2;j<8;j++)for(const side of [-1,1]){
      const k=(j*2+(side===1?1:0))*17+seed,front=j===4||j===5;
      const a=.826+j*1.416+seed*.033+(side>0?0:Math.PI)+.16*rand(k,1);
      const r=1.486-.102*(j-2)+.158*rand(k,9);
      const line=[0,.212,.429,.646,.822,1].map(f=>polar(stem[j],a+.119*Math.sin(f*3.74+k),
        r*f,.668*f+.281*Math.sin(f*2.931)-.397*f*f+(j<4?.067:0)));
      tube(m,line,[.047,.042,.034,.028,.023,.014],j<5?'#775237':'#68753b',M.flat,5);
      for(let q=1;q<=5;q++){
        const o=line[q],f=q/5,t=a+.717+rand(k,q)*.481;
        for(const sign of [-1,1]){
          if(q===1&&sign===side)continue;
          const angle=a+sign*(t-a),len=(.848-.249*f)*(.846+.211*rand(k+sign,q));
          const dir=angle+.114*Math.sin(j+k+sign);
          // 采收正面略作疏枝，保留前排果簇两侧的伸手空间。
          const center=polar(o,dir,len*.473,.338),z=center[2]-1.45*center[1];
          if(center[1]>.352&&Math.abs(center[0]-.104)<.888&&z>1.294&&z<4.31){
            if(q===5)leaf(m,o,a+sign*.944,.274,.081,-.166,.105,greens[(k+7+sign)%6],k+sign);
            continue;
          }
          const mid=polar(o,dir,.059,.062);
          const c=j>6&&q>3?'#88ad42':greens[(k+q+sign+5)%greens.length];
          rod(m,o,mid,.018,shade[j%3],M.flat,.013,3);
          leaf(m,mid,dir,len,len*(.255+rand(q,k)*.087),
            (j===7?.251:-.316)+.594*rand(q+51,k+sign)-.133*f,.341+.211*rand(k,q+13),c,k+sign,q>=3||j>4);
        }
        if(!stage||j===7||q>3||q<2&&j%2===1)continue;
        const count=stage===1?3:3+(k+q)%2;
        for(let c=0;c<count;c++){
          const t=a+TAU*c/count+k*.637,d=.113+.046*rand(k,c+q);
          if(stage===1){
            const foot=polar(o,t,d,.027);
            rod(m,o,foot,.012,'#8c9e45',M.flat,.014,3);
            flower(m,foot,t,.133+.037*rand(k,q));
          }else{
            const ripe=stage===3,cols=ripe?scarlet:immature,r=.052+.021*rand(k+q,c);
            const fruit=polar(o,t+.419*rand(q+c,k),d,-.177-.231*rand(q+k,c));
            if(!free(fruit,r))continue;
            // 主干脚下和手摘枝周围要疏果。两簇近果有自己的叶幕，别让后排穿出来。
            if(Math.hypot(fruit[0],fruit[1]-.065)<.414)continue;
            if(ready.some(([[p]])=>Math.hypot(fruit[0]-p[0],fruit[1]-p[1],(fruit[2]-p[2]-.417)/Z)<.563))continue;
            reserved.push([fruit,r]);
            const size=r*(ripe?1:.894),top=dx(fruit,0,0,size*2.077);
            rod(m,o,top,.014,'#8b793a',M.flat,.009,3);
            cherry(m,fruit,size,cols[(q+k+c)%cols.length],front&&fruit[1]>.051);
          }
        }
      }
    }
    for(let i=0;i<4;i++)leaf(m,stem[8],i*1.572+seed,.408,.126,.385,.123,i%2?'#93ba4d':'#aeaa4a',i);
    // 数颗近身果实留给采摘动画。果枝和固定簇取同一套接触点。
    for(let i=0;i<2;i++){
      const q=point('cpick',0,i),b=dx(q,0,-.057,.417),a=stem[i?5:6];
      tube(m,[a,mix(a,b,.439),b],[.041,.034,.023],'#836534',M.flat,5);
      for(const sign of [-1,1]){
        const dir=i?(sign<0?3.01:4.28):(sign<0?-1.027:.146);
        leaf(m,b,dir,.556,.168,.119,.261,greens[2+i],i+sign);
        if(stage===1){
          const base=dx(b,.133*sign,.105,-.042);
          rod(m,b,base,.014,vein,M.flat,.011,3);flower(m,base,sign,.153);
          const low=dx(q,sign*.114,.022,.133);
          rod(m,b,low,.013,vein,M.flat,.011,3);flower(m,low,sign+1,.139);
        }
        if(stage>1){
          const colors=stage===3?scarlet:immature;
          for(const [f,r,n] of ready[i].slice(sign<0?1:3,sign<0?3:5)){
            rod(m,b,dx(f,0,0,r*2.039),.019,vein,M.flat,.011,4);
            cherry(m,f,r,colors[n],true);
          }
        }
      }
      if(stage>1)rod(m,b,dx(q,0,0,stage===2?.198:.236),.021,'#708032',M.flat,.016,4);
      if(stage===2)cherry(m,q,.094,immature[i+1],true);
    }
  }

  motion.coffeeTree=(m,s,state,o)=>{
    PP.COUNTRY3D.settleMulch(m,s,o);
    const f=clamp(o.progress||0);
    if(active(o,s,'cplant')&&!state?.planted){
      const k=phase(f,.55,.75);
      if(k>.074)seedling(m,k);
      if(f>.147&&f<.948){
        for(let j=0;j<15;j++){
          const t=j*2.4,q=phase(f,.16+j*.014,.758+j*.011),r=.621-.377*q;
          const z=.312+Math.sin(Math.PI*q)*.199;
          pip(m,Math.cos(t)*r,Math.sin(t)*r,z,.078,.119,j%2?sienna:umber,t);
        }
      }
      return;
    }
    if(state?.stage!==3)return;
    for(let i=0;i<2;i++){
      const q=point('cpick',f,i),t=i?.68:.31,pick=active(o,s,'cpick');
      if(!pick||f<t)cherry(m,q,.126,i?'#ed4329':'#e12d22',true);
      if(pick&&f>t&&f<t+.173){
        const r=(f-t)/.173;
        for(let j=0;j<4;j++){
          const p=polar(q,j*1.61,r*.317,-r*r*1.961);
          pip(m,...p,.024,.058,j%2?'#de9f47':'#96bb5a',j);
        }
      }
    }
  };

  // 竹编日晒床。通风的底网架离地面，横带和侧撑与腿相交，四角有草绳包结。
  // 晒床背后的防雨篷沿两道斜梁滑动。锚点落在原来的立柱上，前面没有多一排拦人的桩。
  const awning=(x,v)=>[x,-1.047+v*2.13,9.053+1.163*v-.232*Math.sin(Math.PI*v)];
  function awningFrame(m){
    for(const d of [-1,1]){
      const x=d*1.811;
      woodPost(m,x,-.834,2.212,9.487,.072,'#957043');
      for(const z of [2.34,3.889,6.342,8.954])tie(m,x,-.834,z,.088,.066,3);
      rod(m,[x,-.834,7.471],awning(x,.738),.045,oak,M.plank,.033,7);
      rod(m,awning(x,0),awning(x,1),.053,wood,M.plank,.048,7);
      rod(m,[x,-.834,6.74],awning(x*.628,.106),.042,wood,M.plank,.036,6);
    }
    for(const v of [.106,1])rod(m,awning(-1.962,v),awning(1.962,v),.054,mahogany,M.plank,.051,7);
    // 向下的旧绳结靠内绑紧。篷脚不穿过下方拿耙的手。
    for(const d of [-1,1])for(let i=0;i<3;i++){
      const x=d*(1.56+.15*i);
      const p=awning(x,.106),q=dx(p,.103*d,.042,-.472);
      rod(m,p,q,.018,sand,M.cloth,.021,4);
      rod(m,q,dx(q,-.052,.012,-.091),.031,wood,M.cloth,.008,4);
    }
  }
  function canvasRoof(m,t){
    const fx=PP.env?.get?.()?.fx||{};
    const rain=clamp((fx.rain||0)*2.71+(fx.storm?1:0));
    const length=.108+.892*ease(rain);
    const at=(i,j)=>{
      const f=j/8,v=f*length,x=2.009*(i/5-1);
      const z=.113-.117*Math.cos(Math.PI*i/2)*Math.sin(Math.PI*f)-
        .202*(1-rain)*(j%2)+.047*Math.sin(t*2.646+i*.967)*f;
      return dx(awning(x,v),0,0,z);
    };
    const stripes=['#8e5536','#d1aa6d','#dcc08c','#cfad79','#dcc092'];
    for(let i=0;i<10;i++){
      const color=stripes[Math.min(i,9-i)];
      for(let j=0;j<8;j++)m.quad(at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1),color,M.cloth);
      const a=at(i,8),b=at(i+1,8);
      m.quad(a,b,dx(b,0,.031,-.308),dx(a,0,.031,-.308),tint(color,.827),M.cloth);
      m.quad(dx(a,0,.036,-.227),dx(b,0,.036,-.227),dx(b,0,.036,-.277),dx(a,0,.036,-.277),cream,M.cloth);
    }
    if(rain>.296)for(let k=0;k<9;k++){
      const f=(t*(1.591+.164*(k%4))+k*.73)%1,p=dx(awning(-1.821+k*.443,0),0,-.008,-.033-8.774*f*f);
      rod(m,p,dx(p,0,.012,-.129-.193*f),.012,'#abc0ad',M.water,.006,3);
    }
  }
  fixtures.coffeeBed=m=>{
    awningFrame(m);
    for(const s of [-1,1]){
      for(const x of [-1.811,0,1.811]){
        const y=.834*s;
        woodPost(m,x,y,-.212,2.473,.09);
        tie(m,x,y,1.719,.108,.073);
        m.cyl(x,y,.073,.291,.096,.097,iron,M.metal,7,false);
      }
      const side=s*.834;
      slat(m,[-1.85,side,1.911],[1.85,side,1.911],.087,.152,oak);
      slat(m,[-1.88,s*.888,2.226],[1.88,s*.888,2.226],.062,.127,wood);
      rod(m,[-1.862,side,2.375],[1.862,side,2.375],.039,sand,M.plank,.04,7);
      for(const x of [-1.811,1.811]){
        const q=x>0?-1:1;
        slat(m,[x,side,.644],[x+q*.771,side,1.902],.064,.108,wood);
        m.disc(x,s*.935,1.902,.049,'v',iron,M.metal,6);
      }
      const x=1.816*s;
      slat(m,[x,-.883,1.906],[x,.877,1.906],.088,.161,oak);
      slat(m,[x,-.889,2.216],[x,.889,2.216],.066,.144,wood);
      rod(m,[x,-.916,2.376],[x,.916,2.376],.039,sand,M.plank,.039,7);
      slat(m,[x,-.849,.491],[x,.849,.491],.053,.099,oak);
    }
    // 网眼由交错压带给出，落果位置以实际承托面为准。
    m.box(-1.826,-.847,2.012,1.826,.847,2.109,'#654939',M.cloth);
    for(let i=-19;i<=19;i++){
      const x=i*.09;
      m.quad([x-.031,-.836,2.117],[x+.031,-.836,2.117],[x+.031,.836,2.117],[x-.031,.836,2.117],i%3?'#bf8e58':'#ae7844',M.cloth);
      if(i%5===0)slat(m,[x,-.855,1.886],[x,.855,1.886],.044,.136,wood);
    }
    for(let i=-8;i<=8;i++){
      const y=i*.096;
      m.quad([-1.802,y-.024,2.127],[1.802,y-.024,2.127],[1.802,y+.023,2.127],[-1.802,y+.023,2.127],i%2?'#d8aa73':'#bd935e',M.cloth);
    }
    for(let i=-4;i<=4;i++)if(i){
      const x=i*.38;
      for(let j=0;j<3;j++){
        const d=x+.023*j;
        m.quad([d,.956,2.087],[d+.016,.956,2.087],[d+.016,.956,2.36],[d,.956,2.36],straw,M.cloth);
      }
    }
    // 晒床前的烙印是太阳和两排刻线，和地图上的三条热气纹呼应。
    m.box(-.276,.946,1.852,.276,.968,2.361,enamel,M.metal);
    m.disc(0,.972,2.126,.066,'v',straw,M.metal,10);
    for(let j=0;j<8;j++){
      const t=j*TAU/8,pt=(r,a=0)=>[Math.cos(t+a)*r,.972,2.126+Math.sin(t+a)*r*Z];
      m.tri(pt(.092,-.159),pt(.092,.159),pt(.129),edge,M.flat);
    }
  };
  const dried=['#5f3225','#613623','#8a5036','#6e4031','#85462f','#532f29'];
  const rusty=['#a24028','#ae4827','#c34c2b','#923128','#8c392c','#964727'];
  const trays=[null,scarlet,rusty,dried].map(hues=>hues&&hues.map(hex=>{
    const c=PP.g3.hex(hex);
    return {c,bright:tint(c,1.216),dark:tint(c,.741)};
  }));
  const fruitColor=(stage,i)=>trays[stage]?.[i%6].c||dried[i%6];
  // 晒床上每一颗都沿用自己的位置、尺寸和散开时间，静态到劳动的接缝不增减果子。
  const drying=Array.from({length:203},(_,i)=>{
    const row=Math.floor(i/19),col=i%19;
    const x=(col-9)*.177+.046*(rand(i,7)-.499)+(row%2?.037:-.037);
    const y=(row-5)*.139+(rand(i,11)-.5)*.043;
    const ring=Array.from({length:6},(_,j)=>{
      const t=j*TAU/6+1.73*i,a=Math.cos(t),b=Math.sin(t),z=j%2?.267:-.267;
      return [a,b*.865,z,unit(a,b/.865,z)];
    });
    return {x,y,r:.063+.026*rand(i,8),i,ring,when:rand(i,139)};
  });
  function trayFruit(m,berry,stage,x,y,z,size=1){
    const {i,ring,r}=berry,R=r*size*(stage===1?1:stage===2?.942:.866);
    const h=R*2.113,{c,bright,dark}=trays[stage][i%6],center=z+h*.937;
    const top=[x-.158*R,y,center+h],low=[x,y,center-h];
    const up=[0,0,1],down=[0,0,-1];
    const p=ring.map(([a,b,z])=>[x+a*R,y+b*R,center+z*h]);
    for(let j=0;j<6;j++){
      const k=(j+1)%6,a=ring[j][3],b=ring[k][3];
      m.triN(p[j],p[k],top,a,b,up,c,c,bright,M.flat);
      m.triN(p[k],p[j],low,b,a,down,c,c,dark,M.flat);
    }
  }
  harvest.coffeeBed=(m,s,state,o={})=>{
    if(!state?.stage||active(o,s,'ccollect'))return;
    for(const q of drying)trayFruit(m,q,state.stage,q.x,q.y,2.128);
  };
  motion.coffeeBed=(m,s,state,o)=>{
    const f=clamp(o.progress||0);
    const rake=active(o,s,'cturn'),pour=active(o,s,'cdry'),collect=active(o,s,'ccollect');
    if(!rake&&!pour&&!collect)return;
    if(rake){
      const hand=point('cturn',f),push=phase(f,.073,.18)-phase(f,.799,.955);
      const z=2.457+.623*(1-push),y=hand[1]-.989;
      const head=[hand[0],y,z];
      slat(m,dx(head,-.442,0,0),dx(head,.442,0,0),.049,.094,wood);
      rod(m,head,dx(hand,0,.141,.067),.047,sand,M.plank,.039,7);
      rod(m,dx(hand,0,-.099,-.056),dx(hand,0,.123,.047),.058,mahogany,M.plank,.051,7);
      for(let i=-4;i<=4;i++){
        const t=dx(head,i*.102,0,0);
        rod(m,t,dx(t,0,-.055,-.228),.022,brass,M.metal,.016,4);
      }
      const travel=phase(f,.103,.883);
      for(let i=0;i<14;i++){
        const p=(travel*4+i/14)%1,h=Math.sin(p*Math.PI);
        const x=head[0]+(rand(i,111)-.501)*.82,v=y-.086+(p-.5)*.461;
        orb(m,[x,v,2.273+push*h*(.227+.211*rand(i,34))],.071,.171,fruitColor(state.stage,i));
      }
    }else{
      // 另一只手持筐。先顺着竹篾滚散，再反向收拢。结算与取消时换回同一组静态果实。
      for(const q of drying){
        const duration=.092+.061*Math.hypot(q.x-.39,q.y-.021);
        const end=collect?.229+q.when*.461:.336+q.when*.421;
        const k=collect?1-phase(f,end-duration,end):phase(f,end,end+duration);
        if(k<.013)continue;
        if(k>.999){
          trayFruit(m,q,collect?3:1,q.x,q.y,2.128);
          continue;
        }
        const palm=point(o.work.verb,end),bounce=Math.sin(Math.PI*k);
        const x=q.x*k+(1-k)*(palm[0]+.163*Math.cos(q.i));
        const y=q.y*k+(1-k)*(palm[1]+.141*Math.sin(q.i*2.331));
        const z=2.128+.139*(1-k)+bounce*(.083+.135*rand(q.i,33));
        trayFruit(m,q,collect?3:1,x,y,z,.379+.621*phase(k,0,.437));
      }
    }
  };

  // 手摇脱壳机的轴沿 v 方向，正面的轮缘、辐条、销钉与摇把共用一根轴。
  function round(m,x,z,y0,y1,r0,r1,col,n=16,cap=true){
    const at=(j,r,y)=>{const t=TAU*j/n;return [x+r*Math.cos(t),y,z+Z*r*Math.sin(t)];};
    for(let j=0;j<n;j++){
      const a=at(j,r0,y0),b=at(j+1,r0,y0),c=at(j+1,r1,y1),d=at(j,r1,y1);
      m.quad(a,b,c,d,col,M.metal);
      if(cap){
        m.tri(b,a,[x,y0,z],col,M.metal);
        m.tri(d,c,[x,y1,z],col,M.metal);
      }
    }
  }
  function hopper(m){
    const at=(j,r,w,z)=>[(j===0||j===3?-1:1)*r,-.139+(j<2?-1:1)*w,z];
    // 每一层共用角点。铜边向内翻，料斗底端与滚筒喉口连通。
    const profile=[
      [.393,.316,3.063,iron],[.44,.361,3.431,brass],[.447,.368,3.526,jade],
      [.873,.592,4.634,enamel],[.907,.623,4.68,brass],[.907,.623,4.845,edge],
      [.815,.54,4.845,'#b27643'],[.352,.281,3.526,iron],[.351,.281,3.218]
    ];
    for(let i=0;i<profile.length-1;i++){
      const a=profile[i],b=profile[i+1];
      for(let j=0;j<4;j++){
        const k=(j+1)%4;
        m.quad(at(j,...a),at(k,...a),at(k,...b),at(j,...b),j===2?a[3]:tint(a[3],j%2?.876:.953),M.metal);
      }
    }
    for(let j=0;j<4;j++){
      const p=at(j,...profile[2]),q=at(j,...profile[3]);
      rod(m,p,q,.026,brass,M.metal,.029,5);
    }
    m.box(-.351,-.443,3.214,.351,.148,3.244,iron,M.metal);
    for(let i=0;i<7;i++)m.box(i*.094-.316,-.406,3.22,i*.094-.269,.139,3.291,tin,M.metal);
    const mark=(s,z)=>[s,.233+.202*(z-3.526),z];
    m.quad(mark(-.346,4.086),mark(0,4.56),mark(.346,4.086),mark(0,3.621),brass,M.metal);
    for(const s of [-1,1]){
      const tag=(u,h)=>dx(mark(s*u,h),0,.004,0);
      m.quad(tag(.026,3.927),tag(.17,4.144),tag(.219,4.241),tag(.038,4.188),cream,M.flat);
    }
  }
  fixtures.coffeeMill=m=>{
    for(const x of [-.814,.814]){
      for(const y of [-.593,.526]){
        m.box(x-.112,y-.118,-.129,x+.112,y+.118,1.591,oak,M.plank);
        m.box(x-.124,y-.126,.049,x+.124,y+.126,.314,iron,M.metal);
        m.box(x-.124,y-.126,1.168,x+.124,y+.126,1.333,brass,M.metal);
      }
      slat(m,[x,-.667,.511],[x,.619,.511],.084,.118,wood);
      slat(m,[x,-.584,.54],[x,.442,1.416],.058,.095,oak);
      m.disc(x,.652,1.241,.044,'v',edge,M.metal,7);
    }
    slat(m,[-.849,-.623,.594],[.862,-.623,.594],.082,.121,mahogany);
    for(const y of [-.539,.42])slat(m,[-.953,y,1.356],[.953,y,1.356],.082,.126,mahogany);
    for(let j=0;j<6;j++)m.box(-.993,-.816+j*.256,1.414,.993,-.565+j*.256,1.675,j%2?oak:wood,M.plank);
    for(const x of [-.864,.864])m.box(x-.046,-.757,1.673,x+.046,.642,1.726,iron,M.metal);
    // 铁皮轮仓改为湿润环境常用的箍木外壳。原轮距、轮柄和出口仍与手的落点一致。
    for(let j=0;j<6;j++){
      const x=-.842+.28*j;
      m.box(x,-.649,1.683,x+.274,.538,2.811,j%2?mahogany:oak,M.plank);
    }
    for(const s of [-1,1])for(const z of [1.966,2.659]){
      m.box(.841*s-.018,-.611,z,.841*s+.018,.553,z+.092,iron,M.metal);
      for(const v of [-.477,.427])m.disc(.863*s,v,z+.05,.026,'u',brass,M.metal,6);
    }
    m.box(-.893,-.676,1.687,.899,.576,1.892,iron,M.metal);
    for(const [x,r] of [[-.349,.34],[.364,.378]]){
      round(m,x,2.49,-.71,.579,r,r,jade,17);
      for(const y of [-.437,.373])round(m,x,2.49,y,y+.065,r+.019,r+.019,brass,15,false);
      round(m,x,2.49,.576,.653,r,.93*r,iron);
      round(m,x,2.49,.656,.677,r*.863,r*.863,enamel);
      for(let j=0;j<6;j++){
        const a=j*TAU/6;
        m.disc(x+.733*r*Math.cos(a),.681,2.49+.733*Z*r*Math.sin(a),.023,'v',edge,M.metal,6);
      }
      round(m,x,2.49,.665,.734,.13,.119,brass,9);
      round(m,x,2.49,.734,.764,.082,.064,iron,7);
    }
    hopper(m);
    // 左下铜槽向前倾斜，木架后侧是接果皮的抽屉。出口与前爪举起的袋口纵向对齐。
    m.box(-.635,-.674,.482,.645,-.114,1.268,'#8a4d33',M.plank);
    m.box(-.644,-.727,1.134,.651,-.634,1.288,wood,M.plank);
    m.box(-.237,-.798,.853,.237,-.719,.983,brass,M.metal);
    // 后匣接住外壳，下方墨色的裂口与铜叶片的方向对应滚筒的出壳侧。
    m.box(-.358,-.762,1.379,.366,-.579,1.591,iron,M.metal);
    m.box(-.296,-.777,1.411,.303,-.723,1.548,'#42332e',M.flat);
    for(const d of [-1,1]){
      m.box(d*.552-.041,-.71,.487,d*.552+.041,-.671,1.199,mahogany,M.plank);
      round(m,d*.186,.918,-.753,-.653,.046,.053,brass,6);
      for(const z of [.553,1.193])m.disc(.554*d,z<1?-.714:-.731,z,.027,'v',brass,M.metal,6);
    }
    const mouth=(u,f,z=0)=>[-.461+u*(.244-.108*f),.603+.379*f,2.164-.687*f+z];
    for(const sign of [-1,1]){
      m.quad(mouth(sign,0),mouth(sign,1),mouth(sign,1,.283),mouth(sign,0,.321),brass,M.metal);
      rod(m,mouth(sign,0,.321),mouth(sign,1,.28),.021,edge,M.metal,.019,5);
    }
    m.quad(mouth(-1,0),mouth(-1,1),mouth(1,1),mouth(1,0),tin,M.metal);
    m.quad(mouth(-1,0),mouth(1,0),mouth(1,0,.312),mouth(-1,0,.312),iron,M.flat);
    m.box(-.599,.966,1.429,-.323,.996,1.489,brass,M.metal);
    // 铸铁轮圈不随轴改变轮廓，动态层只画辐条、摇把和出料。
    const w=(j,r,y)=>[.364+r*Math.cos(j*TAU/28),y,2.49+Z*r*Math.sin(j*TAU/28)];
    const mold=[[.421,.736,iron],[.466,.769,enamel],[.466,.893,brass],[.456,.923,edge],
      [.391,.923,enamel],[.377,.904,iron],[.377,.746,iron],[.421,.736]];
    for(let i=0;i<mold.length-1;i++)for(let j=0;j<28;j++){
      const a=mold[i],b=mold[i+1];
      m.quad(w(j,...a),w(j+1,...a),w(j+1,...b),w(j,...b),a[2],M.metal);
    }
    round(m,.364,2.49,.677,.917,.13,.126,iron,12);
    round(m,.364,2.49,.917,.972,.104,.091,brass,11);
  };
  // 随着摇柄转动，料面在锥形料斗里下沉，外圈干果向喉口收拢。
  function hopperLoad(m,f){
    const drain=phase(f,.166,.797),left=1-phase(f,.631,.81);
    if(left<=0)return;
    const z=4.179-.951*drain,t=clamp((z-3.526)/1.319);
    const width=.354+.463*t,depth=.282+.259*t,peak=z+.246*(1-drain);
    const edge=(i)=>[width*(i%4===0||i%4===3?-1:1),-.139+depth*(i%4<2?-1:1),z];
    for(let j=0;j<4;j++)m.tri(edge(j),edge(j+1),[0,-.139,peak],dried[5],M.flat);
    const n=41*(1-.47*drain)*left;
    for(let i=0;i<n;i++){
      const a=i*2.398+drain*.643,r=Math.sqrt((i+.319)/41);
      const x=(width-.073)*r*Math.cos(a),y=(depth-.071)*r*Math.sin(a);
      const R=.091*(.769+.237*rand(i,46));
      const h=peak-r*(peak-z)+.081+.062*rand(i,38);
      orb(m,[x,y-.139,h],R,R*2.104,dried[i%6],5);
    }
  }
  harvest.coffeeMill=(m,s,state,o={})=>{
    if(state?.stage===3&&!active(o,s,'chull'))hopperLoad(m,0);
  };
  motion.coffeeMill=(m,s,state,o)=>{
    const working=active(o,s,'chull'),f=working?clamp(o.progress||0):0,t=turn(f);
    if(working&&state?.stage===3)hopperLoad(m,f);
    const at=(r,v,a=0)=>[.364+r*Math.cos(t+a),v,2.49+Z*r*Math.sin(t+a)];
    for(let j=0;j<6;j++){
      const a=j*TAU/6;
      rod(m,at(.069,.849,a),at(.418,.849,a),.052,enamel,M.metal,.044,6);
      rod(m,at(.314,.849,a),at(.364,.849,a),.045,brass,M.metal,.06,6);
    }
    rod(m,at(.023,.951),at(.365,.951),.067,iron,M.metal,.057,7);
    const q=grip(f);
    round(m,q[0],q[2],.887,1.086,.054,.047,brass,7);
    round(m,q[0],q[2],1.036,1.329,.072,.082,mahogany,8);
    round(m,q[0],q[2],1.327,1.384,.082,.061,edge,7);
    if(f<=.169||f>=.831)return;
    // 干果经滚筒脱壳，生豆贴着前槽落进布袋，薄壳从背面吐进抽屉。
    const pulse=phase(f,.169,.831);
    for(let i=0;i<9;i++){
      const a=(pulse*4.113+i/9)%1,b=Math.max(0,(a-.586)/.414);
      const r=.043+.012*rand(i,4);
      const x=-.461+(rand(i,8)-.5)*(.312-.159*a),y=.679+a*.516;
      const z=2.109-Math.min(1,a/.586)*.544-.372*b*b;
      orb(m,[x,y,z],r,r*1.506,i%2?'#b8bb7e':'#96a36a',5,r*.69);
      m.tri([x-r*.66,y,z+r*1.026],[x+r*.71,y,z+r*1.192],[x,y+r*.25,z+r*1.51],cream,M.flat);
      const p=[(rand(i,6)-.5)*.44,-.747-.036*a,1.494-.232*a*a];
      const fragment=polar(p,i+9*a,.057,.038);
      m.tri(p,fragment,polar(p,i+9*a+.712,.043,.081),i%2?sienna:sand,M.flat);
    }
  };

  // 两个采摘腰篓，松垮的肩带落在口沿，篓底可见漏下的果皮。只在晒床西边占地。
  function pickingCreel(m,p,size,seed) {
    const n=20;
    const point=(j,f,off=0)=>{
      const t=j*TAU/n,r=size*(.372+.189*f+.034*Math.sin(f*3.14)+off);
      return dx(p,Math.cos(t)*r,Math.sin(t)*r*.859,size*(f*1.875+.047*Math.sin(3*t)*f));
    };
    for(let j=0;j<n;j++){
      m.tri(dx(p,0,0,size*.086),point(j,.045),point(j+1,.045),umber,M.plank);
      for(let k=0;k<11;k++){
        const f=k/11,t=(k+1)/11,band=[7,8,9].includes(k);
        const col=band?(k===8?cream:enamel):[wood,sand,'#c39355','#ce9559'][(k*13+j+seed)%4];
        const d=(j+k)%2?.015:.003;
        m.quad(point(j,f,d),point(j+1,f,d),point(j+1,t,d),point(j,t,d),col,M.cloth);
      }
      if(j%2===0)rod(m,point(j,0),point(j,1),.021*size,wood,M.plank,.019*size,5);
      for(const k of [.041,.956,1.004])rod(m,point(j,k),point(j+1,k),.035*size,k===1.004?straw:oak,M.plank,.035*size,5);
    }
    const strap=(j,sign)=>{
      const f=j/12,q=Math.sin(Math.PI*f);
      return dx(p,size*(.562*Math.cos(Math.PI*f)+sign*.052*q),size*(.458*q+.569*q*q+sign*.043),size*(1.65-1.332*q*q+.487*Math.sin(f*TAU)**2));
    };
    for(let j=0;j<12;j++){
      m.quad(strap(j,-1),strap(j,1),strap(j+1,1),strap(j+1,-1),mahogany,M.cloth);
      rod(m,strap(j,-1),strap(j+1,-1),.013*size,brass,M.cloth,.013*size,4);
    }
    for(let j=0;j<9;j++){
      const q=polar(p,j*2.4,.241*size*rand(seed,j),.081*size);
      pip(m,...q,.056*size,.123*size,j%2?sienna:wood,j);
    }
  }
  // 晒床北面竹编挡风矮篱。分节青竹之间的竹篾轮流经过立柱内外。
  function windbreak(m,land,u,v,length,n,seed) {
    const at=(i,h,d=0)=>land(u+length*i/n,v+Math.sin(i*.714+seed)*.079+d,h);
    for(let i=0;i<=n;i++){
      const tall=2.326+.452*rand(i,seed),p=at(i,-.046),col=i%3?'#8a8947':'#ab974a';
      woodPost(m,p[0],p[1],p[2],p[2]+tall,.088,col);
      for(const h of [.446,1.493,tall-.277])tie(m,p[0],p[1],p[2]+h,.101,.052,2);
      if(i===n)continue;
      for(let j=0;j<7;j++){
        const sign=(i+j)%2===0?-1:1,height=.277+j*.261;
        const start=at(i,height,.102*sign),end=at(i+1,height,-.102*sign);
        const mid=at(i+.478,height-.031);
        slat(m,start,mid,.021,.104,j%2?'#b79554':'#caa567');
        slat(m,mid,end,.021,.104,j%2?'#af884a':'#c39e54');
      }
      const a=at(i,2.139),b=at(i+1,2.139);
      rod(m,a,b,.068,'#a5a157',M.plank,.07,7);
    }
    const sway=m.sway;m.sway=.08;
    for(let j=0;j<n*2;j++){
      const root=at(j*.497,-.024,.304+.231*rand(j,seed));
      for(let k=0;k<5;k++){
        const b=j*2.4+k*1.26,t=.342+.261*rand(j,k);
        leaf(m,root,b,t,.229*t,.311+.427*rand(k,j),.424,'#517e4c',k+seed,false);
      }
      if(j%3)continue;
      const base=polar(root,j,.082,.687);
      rod(m,root,base,.013,blade,M.leaf,.011,4);
      flower(m,base,j,.127+.034*rand(seed,j));
    }
    m.sway=sway;
  }
  // 顺坡压成窄畦。内侧是红土和碎果壳，外侧用贴地的竹编护边，东西向和南坡始终留出操作面。
  // 坡缘只种伴生的姜花和蕨草，可采的咖啡树全部来自实际地块。
  // 西坡林下的积水线绕过晒床，落叶在石缝间堆住；蕨叶沿坡张开，花茎从叶心抽出。
  // 每片叶起点与乱石底边都量取实际三角地面，不能把陡坡当成一块倾斜的平板。
  function coffeeSeep(m,land){
    const track=t=>[4.86+4.334*t,24.661-3.092*t+.456*Math.sin(t*8.7)];
    for(let j=0;j<27;j++){
      const t=j/27,[x,y]=track(t),key=j*13,r=.119+rand(key,5)*.289;
      const u=x+.397*(rand(j,51)-.5),v=y+.663*(rand(j,13)-.5);
      const p=land(u,v,.261+.415*rand(j,98)),ring=[];
      for(let i=0;i<6;i++){
        const a=i*TAU/6+.716*j,L=r*(.716+.478*rand(i,key));
        const px=u+L*Math.cos(a),py=v+L*Math.sin(a);
        ring.push(land(px,py,.064+.166*rand(key,i)));
      }
      for(let i=0;i<6;i++){
        const a=ring[i],b=ring[(i+1)%6];
        m.quad(a,b,dx(b,0,0,-.54),dx(a,0,0,-.54),i%3?'#4d554a':'#58584d',M.rock);
        const moss=rand(i,j)>.416;
        m.tri(a,p,b,moss?i%2?'#657250':'#697952':'#72736a',moss?M.moss:M.rock);
        if(moss&&j%2){
          const root=mix(p,a,.722);
          m.tri(root,mix(a,b,.432),dx(root,.096,.053,.236),'#809256',M.leaf);
        }
      }
    }
    for(const [j,[u,v,scale]]of [[5.08,22.76,.94],[5.72,23.38,1.47],[5.63,24.68,.83],
      [6.66,25.04,1.241],[6.377,21.38,1.112],[7.42,24.019,.69],[7.86,21.952,.771],
      [7.214,20.63,1.04],[8.806,22.74,.623],[8.507,24.627,.801]].entries()){
      const base=land(u,v,-.089);
      const colors=['#2c5448','#447156','#668753','#476b4c'];
      for(let i=0;i<6;i++){
        const a=2.392*i+.972*j,c=Math.cos(a),s=Math.sin(a),L=scale*(.341+.538*rand(i,j));
        const h=scale*(.557+.814*rand(i,j+5));
        const at=(t,side,crease=0)=>{
          const x=u+L*t*c-s*side,y=v+L*t*s+c*side;
          const rise=h*t+L*.827*Math.sin(Math.PI*t);
          const ground=land(x,y,-.089)[2];
          const fold=.57*Math.min(0,ground-base[2]);
          return [x,y,Math.max(base[2]+rise+fold,ground+.163*t)+crease];
        };
        let prev=base;
        for(let l=1;l<=4;l++){
          const f=l/4,leaf=at(f,0),w=scale*.157*Math.sin((f-.139)*Math.PI);
          for(const side of [-1,1]){
            const mid=at(f-.16,w*side,-.021),tip=at(f-.041,w*side*.577,-.057);
            m.quad(prev,mid,tip,leaf,colors[(i+j+(side>0?1:0))%4],M.leaf);
          }
          prev=leaf;
        }
      }
      if(j%3!==1)continue;
      const top=dx(base,.093,-.096,Math.min(2.097,2.285*scale));
      rod(m,base,top,.023,'#58693d',M.bark,.017,5);
      for(let i=0;i<7;i++){
        const t=i*2.4,r=scale*(.174-.017*i),root=mix(base,top,.64+i*.05);
        const tip=polar(root,t,r,.523*scale),a=polar(root,t-.496,r*.724,.307*scale);
        const b=polar(root,t+.428,r*.616,.476*scale);
        m.quad(root,a,tip,b,i<4?'#ac5737':'#d58e45',M.leaf);
        m.tri(a,tip,polar(tip,t+.218,.038,-.201),'#e1b05c',M.leaf);
      }
    }
  }
  function landscape(m,h){
    const {ox,oy,oz,pick,sway}=m,sites=PP.COUNTRY3D.sites('coffee');
    m.pk(0);
    const land=(u,v,d=0)=>[u,v,h(u,v)+d];
    coffeeSeep(m,land);
    pickingCreel(m,land(9.712,20.343,-.029),1,9);
    pickingCreel(m,land(9.831,21.857,-.026),.714,4);
    windbreak(m,land,11.22,17.482,4.162,5,9);
    windbreak(m,land,17.101,17.551,3.78,4,12);
    const terrace=(site,length,w,angle)=>{
      const {u,v,i}=site,c=Math.cos(angle),s=Math.sin(angle);
      const point=(f,d,z)=>land(u+f*c-d*s,v+f*s+d*c,z);
      const pt=(f,g,z)=>point(length*f,g*w*(.974+.034*Math.cos(f*5+i))*Math.sqrt(1-.828*f**4),z);
      const strata=[[-1.068,-.037],[-.952,.114],[-.757,.141],[-.512,.081],[.536,.096],[.778,.172],[.951,.118],[1.071,-.036]];
      const hues=['#736142','#916745','#82563e','#80533d','#885939','#986741','#775239'];
      for(let j=0;j<14;j++){
        const a=j/7-1,b=(j+1)/7-1;
        for(let q=0;q<strata.length-1;q++){
          const x=strata[q],y=strata[q+1];
          m.quad(pt(a,...x),pt(b,...x),pt(b,...y),pt(a,...y),tint(hues[q],.926+.112*rand(i+j,q)),M.soil);
        }
        for(const side of [-1,1]){
          // 畦沿由旧藤圈和残缺板岩轮换收边。低矮排水缝藏在朝山下的一侧。
          const x=pt(a,.933*side,.172),y=pt(b,.933*side,.172);
          const key=81*i+j*3+side,t=(a+b)*.5;
          if((j+2*i)%5!==3){
            const lip=pt(t,side*(.94+.043*rand(key,34)),.17+.096*rand(key,134));
            rod(m,x,lip,.031,wood,M.plank,.044,5);
            rod(m,lip,y,.045,oak,M.plank,.034,5);
            if(!(j%3)){
              woodPost(m,x[0],x[1],x[2]-.211,x[2]+.203,.058,oak);
              tie(m,x[0],x[1],x[2]+.033,.067,.046,2);
            }
          }
          if(side===1||j%3===1){
            const tone=['#8d785d','#726752','#907b63','#a18a69'][j%4];
            const rock=(u,v,z)=>pt(a+(b-a)*u,side*(1.033+.064*v),z);
            const top=rock(.36,.46,.223+.078*rand(j,i)),corners=[];
            for(let k=0;k<6;k++){
              const dir=k*TAU/6;
              corners.push(rock(.5+.46*Math.cos(dir),Math.sin(dir),.117+.05*rand(k,key)));
            }
            for(let k=0;k<6;k++){
              const A=corners[k],B=corners[(k+1)%6];
              m.tri(A,B,top,tint(tone,.913+.189*rand(j,k)),M.rock);
              m.quad(A,B,dx(B,0,0,-.208),dx(A,0,0,-.208),tint(tone,.682),M.rock);
            }
          }
          if((i+j)%4===1){
            const p=pt(t,side*1.171,-.016);
            for(let k=0;k<5;k++){
              const t=key+2.379*k,L=.152+.171*rand(j,k);
              leaf(m,p,t,L,.249*L,.306+.253*rand(k,j),.273,k%2?'#678352':'#738f55',k+key,false);
            }
          }
        }
      }
      for(const sign of [-1,1]){
        for(let q=0;q<strata.length-1;q++){
          const a=strata[q],b=strata[q+1];
          m.quad(pt(sign,...a),pt(sign,...b),pt(sign*1.034,b[0],-.049),pt(sign*1.034,a[0],-.049),hues[q],M.soil);
        }
      }
      for(let j=0;j<94;j++){
        const f=1.914*(rand(j,i+7)-.5),d=(rand(j+7,i+19)-.5)*1.847;
        const p=pt(f,d,.095+.053*Math.abs(d));
        if(Math.hypot(p[0]-u,p[1]-v)<1.239)continue;
        const a=TAU*rand(j,5),r=.048+.136*rand(j,2);
        if(j%4===0)pip(m,...dx(p,0,0,-.05),r,.097,'#ac7848',a,.64);
        else if(j%3===1){
          const mid=polar(p,a,r,.029),tip=polar(p,a+.071,r*1.93,.012);
          const l=polar(p,a+.414,r*.941,.037),b=polar(p,a-.36,r,.058);
          m.quad(p,l,tip,mid,j%2?'#b59c4e':'#ca893f',M.leaf);
          m.quad(p,mid,tip,b,j%2?'#97813b':'#a2623d',M.leaf);
          m.tri(p,polar(mid,a-.768,.027,.011),tip,'#e0b976');
        }else m.tri(p,polar(p,a+.453,r*.5,.057),polar(p,a,r,.029),j%3?'#d2954e':'#bdb155',M.flat);
      }
    };
    for(const s of sites.filter(s=>s.kind==='coffeeTree'))terrace(s,s.i===0?2.28:2.197,1.618,-.093+.061*s.i);
    // 从入口到操作区的脚下是磨平的红土，在晒床与脱壳机间可以看见浅浅的往返足迹。
    const wear=(x,y,u,v,width,seed)=>{
      const t=Math.atan2(v-y,u-x),s=Math.sin(t),c=Math.cos(t),steps=Math.ceil(Math.hypot(x-u,y-v)/.417);
      const pt=(j,w,z)=>land(x+(u-x)*j/steps-s*w,y+(v-y)*j/steps+c*w,z);
      // 分支略低，在交叉处缓缓沉入主路。每段与下一段共边，避免平铺色块闪动。
      const ridge=seed===51?.072:.041;
      const shade=['#a89351','#b27a49','#c8925c','#ac7847','#a8954f'];
      const profile=[-1.144,-.799,0,.814,1.179];
      const row=j=>{
        const taper=Math.min(1,.25+j*.306,.22+(steps-j)*.38);
        const bend=.065*Math.cos(j*.831)+.121*Math.sin(j*.217+seed);
        return profile.map((d,k)=>{
          const offset=width*d*taper*(.851+.231*rand(j+k,seed+31));
          const p=pt(j,bend+offset,Math.abs(d)>1?-.011:ridge*(1-.671*Math.abs(d)));
          const n=unit(-s*d*.175,c*d*.175,1),col=tint(shade[k],.928+.128*rand(j+seed,k));
          return {p,n,c:col};
        });
      };
      let prev=row(0);
      for(let j=1;j<=steps;j++){
        const b=row(j);
        for(let k=0;k<4;k++){
          face(m,prev[k],b[k],b[k+1],M.soil);
          face(m,prev[k],b[k+1],prev[k+1],M.soil);
        }
        const side=j%2?1:3,q=mix(prev[side].p,b[side].p,.521),r=.038+.066*rand(j,seed);
        pip(m,...dx(q,0,0,-.038),r,r*1.287,j%3?'#977146':'#ba8f58',t+j);
        if(j%5===3){
          const base=dx(q,0,0,-.027);
          for(let k=0;k<4;k++){
            const a=t+k*1.53,l=.101+rand(j,k)*.128;
            m.tri(base,polar(base,a-.392,l*.71,.01),polar(base,a,l,.197),'#91a552',M.leaf);
          }
        }
        prev=b;
      }
    };
    wear(16.19,38.89,15.97,22.98,.713,51);
    wear(12.16,22.856,20.27,22.672,.641,39);
    wear(16.1,29.11,19.31,28.11,.483,31);
    wear(16.18,35.16,13.24,34.921,.473,22);
    wear(16.159,38.413,22.361,39.636,.431,75);
    // 晒席上的压边和流苏沿地面铺开，褚红色纬线与脱壳机轮仓的旧漆相配。
    function mat(u,v,w,d,seed){
      const tile=(x,y,z)=>land(u+x,v+y,z);
      for(let i=-14;i<14;i++){
        const x0=i*w/14,x1=(i+.954)*w/14;
        const hue=i%5?sand:wood;
        m.quad(tile(x0,-d,.042),tile(x1,-d,.042),tile(x1,d,.042),tile(x0,d,.042),tint(hue,.876+.24*rand(i,seed)),M.plank);
      }
      for(const sign of [-1,1]){
        for(const [r,c] of [[.713,jade],[.797,cream],[.91,enamel]]){
          const y=sign*r*d;
          m.quad(tile(-w,y,.061),tile(w,y,.061),tile(w,y+.049,.061),tile(-w,y+.049,.061),c,M.cloth);
        }
        for(let i=-7;i<=7;i++){
          const x=i*w/8;
          m.quad(tile(x-.073,d*sign*.924,.066),tile(x,d*sign*.813,.067),tile(x+.073,d*sign*.924,.066),tile(x,d*sign*.974,.067),i%2?cream:mahogany,M.cloth);
        }
        for(let i=-8;i<=8;i++){
          const y=d*i/9;
          m.tri(tile(w*sign,y-.024,.048),tile(w*sign,y+.023,.048),tile((w+.161*rand(i,seed))*sign,y+.103,.018),straw,M.cloth);
        }
      }
    }
    mat(12.65,20.309,2.092,1.273,54);
    mat(19.42,20.228,1.452,1.191,48);
    for(let i=0;i<39;i++){
      const a=i*1.479,q=land(18.145+.407*Math.cos(a),20.196+.739*Math.sin(a)*rand(i,131),.073);
      pip(m,...q,.049+.035*rand(91,i),.061,dried[i%6],a);
      m.tri(q,polar(q,a+.614,.077,.018),polar(q,a,.101,.096),i%2?sienna:wood,M.flat);
    }
    // 畦边花岛高低错落，勿在动物草地和主路加几何体。
    const tufts=[[10.534,19.093,2.22],[15.547,18.427,1.646],[17.242,18.488,2.098],
      [20.943,18.624,1.84],[10.129,23.781,1.72],[10.391,26.061,1.976],[10.268,27.815,1.327],
      [10.415,30.318,1.716],[10.642,32.646,1.96],[10.769,34.361,1.287],[12.112,36.877,1.736],
      [14.516,37.523,1.427],[18.021,30.54,1.214],[17.875,32.355,1.056],[17.327,35.477,1.18],
      [21.623,24.304,1.494],[21.75,25.971,1.408],[21.462,27.835,1.228]];
    for(const [i,[x,y,k]] of tufts.entries()){
      const p=land(x,y,-.073);
      for(let j=0;j<9;j++){
        const t=i+j*2.398,len=.396+rand(i,j)*.531;
        leaf(m,p,t,len,.137*len,k*(.42+.58*rand(i+1,j)),len*.499,
          ['#57883a','#397041','#659a48','#719844'][j%4],j+i,false);
      }
      for(let j=0;j<(i%3?2:4);j++){
        const a=i*3+j*2.142,top=polar(p,a,.293,1.159*k);
        rod(m,p,top,.021,blade,M.flat,.013,4);
        for(let q=0;q<4;q++){
          const t=a+q*2.89,base=mix(p,top,.681+.101*q),r=.186-.018*q;
          const tip=polar(base,t,r,.371),mid=polar(base,t,r*.76,.151);
          const l=polar(base,t-.736,r*.561,.182),b=polar(base,t+.713,r*.533,.161);
          m.quad(base,l,tip,mid,q%2?'#e56029':'#ef9635',M.flat);
          m.quad(base,mid,tip,b,q%2?'#e98629':'#ee612e',M.flat);
          m.tri(l,b,tip,q%2?'#ffba44':'#f89931',M.flat);
          if(q===3||j%2===0)m.tri(l,b,dx(tip,0,0,.116),'#ffe290',M.flat);
        }
      }
    }
    m.at(ox,oy,oz).pk(pick);m.sway=sway;
  }
  PP.COFFEE_GARDEN={fixtures,harvest,motion,landscape,point,release,canvasRoof};
  (PP.geometryModules ||= {}).coffeeGarden3d = loadCoffeeGarden3d;
})();
