// 琥珀庭。斜升窑道、泉华、卧进岩壁的三个家。没有另一个室内场景，门洞直通原来的路面。
// 图形和行走使用相同的天然地面，结构实体随地层一同交付，动态部分只保留可克隆的锚点。
(function loadDepthHearth(){
  'use strict';
  const P=window.PP,{hex,MAT:M}=P.g3;
  const {PI,sin,cos,atan2,sqrt,abs,max,min,floor,hypot}=Math,T=PI*2,K=2.83/1.155;
  const sat=x=>min(1,max(0,x)),mix=(a,b,f)=>a+(b-a)*f,frac=x=>x-floor(x);
  const ease=x=>{x=sat(x);return x*x*(3-2*x);};
  const seed=(a,b)=>frac(sin(a*154.713+b*38.453+1.21)*91713.681);
  const at=(p,x,y,z)=>[p[0]+x,p[1]+y,p[2]+z],polar=(p,a,r,h=0)=>at(p,r*cos(a),r*sin(a),h);
  const lerp=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];
  const normal=(x,y,z)=>{const k=1/(hypot(x,y,z)||1);return [x*k,y*k,z*k];};
  const col=c=>typeof c==='string'?hex(c):c,tone=(c,k)=>col(c).map(v=>sat(v*k));
  const tint=(c,b,f)=>lerp(col(c),col(b),f);
  const ink='#433237',shadow='#573a35',rust='#9b4934',stone='#aa7156',clay='#b96042',sand='#e4ae75',
    bone='#f4d59b',milk='#ffeac2',glaze='#537b74',lagoon='#779f91',blue='#314f54',wood='#785139',
    copper='#825840',saltCopper='#5c6e66',strap='#534640',rubbed='#99694d',honey='#ffbc56',soot='#352d32',lime='#dfc29e',pale='#edd4ad',lichen='#9c9264';
  // 细绑丝与菌褶柄在最近的观察距离也只占数个像素，保留端点和宽度。
  // 承重木、陶件轮廓与手上操作物依旧用各自截面。
  const rod=(m,p,q,r,c,w=M.metal,n=5,end=r)=>{
    const s=max(r,end),fine=w===M.flat||w===M.metal||w===M.cloth;
    const sides=fine&&!m.pick&&s<.057?min(n,s<.047?3:4):n;
    return m.stem(p,q,r,end,c,w,sides);
  };
  const poly=(m,points,r,c,mat=M.metal,n=4)=>{
    for(let i=1;i<points.length;i++)rod(m,points[i-1],points[i],r,c,mat,n);
  };
  const pk=(m,id,fn)=>{const p=m.pick,w=m.sway;m.pk(id);try{fn();}finally{m.pk(p);m.sway=w;}};
  const h=(L,p)=>L.ground(p[0],p[1]);
  const base=(L,p,d=0)=>{const z=h(L,p);return z==null?null:[p[0],p[1],z+d];};
  const ground=(L,x,y,d=0)=>base(L,[x,y],d);
  const center=p=>[p.u,p.v,p.z];
  const near=(a,b)=>hypot(a[0]-b[0],a[1]-b[1],(a[2]-b[2])/K);
  function local(p,a){
    const tx=-sin(a),ty=cos(a);
    return (x,y,z=0)=>[p[0]+tx*x+ty*y,p[1]+ty*x-tx*y,p[2]+z];
  }
  const avoid=(L,p,margin)=>L.solids.every(s=>abs(p[0]-s.u)>s.r+margin||abs(p[1]-s.v)>s.r+margin||
    hypot(s.u-p[0],s.v-p[1])>s.r+margin);
  function solid(L,p,r,high){
    L.solids.push({u:p[0],v:p[1],z:p[2]-.23,h:high+.23,r,hearth:true});
  }
  // 肩后视角会高过屋脊。按顶面分片保留局部限界，不给室内、路面或热泉添加障碍。
  function coverStart(L){
    const r=L.wallRibs;if(!r)return;
    if(!Array.isArray(r.caps))r.caps=Array.from(r.caps);
    if(r.hearth!=null)r.caps.length=r.hearth;
    r.hearth=r.caps.length;
    delete r.cavern;delete r.plants;
  }
  function coverLimit(L,p,r,bottom,top){
    L.wallRibs?.caps.push(p[0],p[1],bottom-.055,top+.051,r+.032);
  }
  function vaultLimit(L,points,depth=.12){
    const [a,b,c,d]=points,p=lerp(lerp(a,c,.5),lerp(b,d,.5),.5);
    let r=0,lo=1e5,hi=-1e5;
    for(const q of points){
      r=max(r,hypot(q[0]-p[0],q[1]-p[1]));lo=min(lo,q[2]);hi=max(hi,q[2]);
    }
    coverLimit(L,p,r,lo-depth,hi);
  }
  function lineBlock(L,a,b,r,high){
    const n=max(1,Math.ceil(hypot(b[0]-a[0],b[1]-a[1])/(1.648*r)));
    for(let j=0;j<n;j++)solid(L,lerp(a,b,(j+.5)/n),r,high);
  }
  function lamp(L,p,power){
    const mark=[...p,power];
    L.hearthData.wicks.push(mark);L.marks.push(mark);
  }
  function slab(m,f,x0,y0,z0,x1,y1,z1,c,mat=M.plank,top){
    const a=f(x0,y0,z0),b=f(x1,y0,z0),d=f(x1,y1,z0),e=f(x0,y1,z0);
    const g=f(x0,y0,z1),j=f(x1,y0,z1),k=f(x1,y1,z1),l=f(x0,y1,z1);
    m.quad(a,b,j,g,c,mat);m.quad(b,d,k,j,c,mat);m.quad(d,e,l,k,c,mat);m.quad(e,a,g,l,c,mat);
    m.quad(a,e,d,b,tone(c,.73),mat);m.quad(g,j,k,l,top||tone(c,1.14),mat);
  }
  function block(m,f,x0,x1,y0,y1,a,b,c,d,color,mat=M.stone){
    const section=(p,q)=>[f(x0,p,a),f(x1,p,b),f(x1,q,d),f(x0,q,c)];
    const outer=section(y0,y0),inner=section(y1,y1);
    m.quad(...outer,color,mat);m.quad(...inner,tone(color,.856),mat);
    for(let j=0;j<4;j++)m.quad(outer[j],outer[(j+1)%4],inner[(j+1)%4],inner[j],tone(color,[.67,.88,1.05,.86][j]),mat);
  }
  // 连续轮廓保留陶罐的坯足、鼓肚、肩口和内沿。方向与高度均按世界长宽比求法线。
  function wheel(m,p,rows,c,mat,n=9,ry=1){
    let old,oldn;
    for(let i=0;i<rows.length;i++){
      const [r,z,color=c,x=0,y=0]=rows[i],a=rows[max(0,i-1)],b=rows[min(rows.length-1,i+1)];
      const ring=[],ns=[],slope=(a[0]-b[0])*K,dh=b[1]-a[1];
      for(let j=0;j<n;j++){
        const t=T*j/n,u=cos(t),v=sin(t);
        ring.push(at(p,r*u+x,ry*r*v+y,z));ns.push(normal(u*dh,v*dh/ry,slope));
      }
      const dye=rows[i][5]??mat;
      if(old)for(let j=0;j<n;j++){
        const k=(j+1)%n;
        m.triN(old[j],old[k],ring[k],oldn[j],oldn[k],ns[k],color,color,color,dye);
        m.triN(old[j],ring[k],ring[j],oldn[j],ns[k],ns[j],color,color,color,dye);
      }
      old=ring;oldn=ns;
    }
    return old;
  }
  function jar(m,p,r,z,c,style=0,a=0){
    const jug=style%3===1,cup=style%3===2,scale=cup?.79:jug?.486:.67;
    const strip=tint(c,sand,.694),glint=tone(c,1.24);
    const profile=cup?[[.56,0],[.891,.31],[1,.94],[1.032,.997,strip],[.907,1.003,glint],[.87,.786,tone(c,.737)]]:
      [[.534,0],[.967,.335],[1,.518],[.942,.639,glint],[.892,.698,strip],
        [scale,.813],[scale*.93,.939],[scale*1.06,.956,glint],[scale*1.078,1,strip],[scale*.831,.996],[scale*.765,.794,tone(c,.691)]];
    // 窄颈小器的暗腔由原有内唇接到沉底的中心，开口、陶壁和外棱分段不变。
    const small=!cup&&r*scale*.831<.259;
    if(small)profile.length--;
    const mouth=wheel(m,p,profile.map(([x,y,col])=>[x*r,y*z,col||c]),c,M.flat,cup?7:r>.67?11:8);
    const cap=at(p,0,0,z*(cup?.751:small?.697:.762));
    for(let j=0;j<mouth.length;j++){
      const next=mouth[(j+1)%mouth.length];
      if(!small){m.tri(mouth[j],next,cap,ink,M.flat);continue;}
      const shoulder=tint(c,ink,.618),low=col('#2a2325');
      const q=mouth[j],dn=v=>normal(p[0]-v[0],p[1]-v[1],.18*z);
      m.triN(q,next,cap,dn(q),dn(next),[0,0,1],shoulder,shoulder,low,M.flat);
    }
    if(jug)for(const side of [a,a+PI]){
      const q=(x,y)=>polar(p,side,x*r,y*z);
      poly(m,[q(.419,.868),q(.858,.893),q(1.076,.752),q(.92,.553)],r*.111,c,M.flat,5);
    }
  }
  function lantern(m,L,p,r,body=glaze,glow='#ffce78',power=2.76){
    const rows=[[.17,-1.52],[.441,-1.29],[.83,-.928],[1,-.214,glow],[.8,.912,glow],[.964,1.04,body],[.418,1.56],[.168,1.647,copper]];
    // 灯芯原有的第二层旋转玻璃几乎穿出灯罩。由灯壁自身承接发光面，
    // 让铜边、光腹与阴影按同一条经线闭合，远看也不再隔行变色。
    wheel(m,p,rows.map(([x,z,c],i)=>[r*x,r*z,c||body,0,0,i===3||i===4?M.glow:M.flat]),body,M.flat,7);
    for(let j=0;j<4;j++){
      const a=j*T/4;
      poly(m,[polar(p,a,.716*r,-1.04*r),polar(p,a,1.05*r,-.127*r),polar(p,a,.803*r,.979*r)],.051*r,strap);
    }
    // 吊灯下仍能走人。只为灯罩实高登记碰撞，避免第三视角沿屋檐穿到灯芯里。
    const z=p[2]-r*1.522;
    if(z>h(L,p)+8.046)L.solids.push({u:p[0],v:p[1],r:r*1.106,z,h:r*3.176,hearth:true});
    if(power)lamp(L,p,power);
  }
  // 靠墙的石砌外廓和深色灰缝分开。拱腹按同一组圆弧取样，不用封闭的假门贴图。
  function arch(m,f,x0,y0,z0,w,rise,d,depth,n,c){
    const mark=(q,s,y)=>{
      const angle=PI*q;
      return f(x0+(w+d*s)*cos(angle),y0+y,z0+(rise+d*s*K)*sin(angle));
    };
    for(let j=0;j<n;j++){
      const left=(j+.016)/n,right=(j+.984)/n,mid=j===(n>>1);
      const s=mid?1.27:1+.094*sin(j*4.32),front=mid?-.091:-.014-.049*seed(j,n);
      const ring=y=>[mark(left,0,y),mark(right,0,y),mark(right,s,y),mark(left,s,y)];
      const a=ring(front),b=ring(depth),color=tone(c,.842+.273*seed(j,n));
      m.quad(...a,color,M.stone);m.quad(...b,color,M.stone);
      for(let i=0;i<4;i++)m.quad(a[i],b[i],b[(i+1)%4],a[(i+1)%4],tone(color,i===2?1.04:.716),M.stone);
    }
  }
  function fossil(m,f,x,y,z,r,c,n=31){
    const spot=(i,d)=>{
      const t=i/n,a=t*10.84-1.416,w=r*((.045+t*t*.938)+d);
      return f(x+w*cos(a),y-.082*r*(1+t),z+K*w*sin(a)*.916);
    };
    for(let j=1;j<=n;j++){
      const s=j/n,p=spot(j-1,0),q=spot(j,0),thick=r*(.023+s*.127);
      rod(m,p,q,thick,tone(c,.82+.17*s),M.stone,5);
      if(s>.411&&j%2===0)rod(m,spot(j,-.09),spot(j,.17),r*.021,tint(c,milk,.442),M.stone,4);
    }
  }
  const homes=[
    {key:'water',name:'水罐街 · 旋坯作坊',at:[48.17,59.24],angle:11,door:-.48,wide:2.093,height:9.042,rise:3.673,
      riseRoof:7.014,trim:glaze,stone:'#c98f67',cap:'#974e36',cloth:'#38716c'},
    {key:'market',name:'萤市口 · 守灯铺',at:[84.96,-28.04],angle:1,door:0,wide:3.191,height:9.572,rise:1.805,
      riseRoof:4.851,trim:'#af623c',stone:'#dfae7e',cap:'#675052',cloth:'#a44937'},
    {key:'fungus',name:'灰田 · 雨蕈寮',at:[2.07,-97.07],angle:63,door:.853,wide:1.908,height:8.969,rise:3.227,
      riseRoof:5.739,trim:'#87956a',stone:'#dfb98e',cap:'#8b6345',cloth:'#738355'}
  ];
  function houseShell(m,L,H,f,j){
    const {door:x0,wide:w,height:z0,rise,trim,cap}=H;
    const dark=tint(H.stone,shadow,.74),light=tint(H.stone,milk,.39);
    const archTop=x=>z0+rise*sqrt(max(0,1-((x-x0)/w)**2));
    const lintel=10.523,W=4.613;
    const vault=(x,y,o)=>lintel+(o?1.189:0)+(.282+.718*sqrt(max(0,1-(x/W)**2)))*H.riseRoof+
      .169*cos(x*.694+y*.813)+.094*sin(x*2.19-y*.47);
    // 窑居的后墙在石层内止住。由角部向崖面展出的岩肋按实际崖缘截断，并留出正面开口。
    function pad(x,z,u){
      let low=3.19,high=11.842;
      for(let n=0;n<10;n++){
        const y=(low+high)*.5,p=f(x,y,z);
        if(L.edge(p[0],p[1])>.069)low=y;else high=y;
      }
      return f(x,mix(3.181,low,u),z);
    }
    const shoulder=(i,a)=>{
      const x=W*(i/8-1),bulge=.555+.404*sin(x*1.19+2.468*j);
      const p=pad(x,vault(x,3.189,true),a);
      const high=L.roof(p[0],p[1]);
      p[2]=min(high-.021,p[2]+a*(5.828+bulge*3.981));
      return p;
    };
    for(let i=0;i<16;i++){
      const x=W*(i/8-1),u=W*((i+1)/8-1);
      m.quad(f(x,3.16,-1.28),f(u,3.16,-1.28),f(u,3.16,vault(u,3.16,true)),f(x,3.16,vault(x,3.16,true)),tone(H.stone,.637+.063*cos(i)),M.rock);
      for(let k=0;k<3;k++){
        const c=tone(H.stone,1.029-k*.095+.15*seed(i,k));
        const roof=[shoulder(i,k/3),shoulder(i+1,k/3),shoulder(i+1,(k+1)/3),shoulder(i,(k+1)/3)];
        m.quad(...roof,c,M.rock);vaultLimit(L,roof);
      }
      const a=shoulder(i,1),b=shoulder(i+1,1);
      m.quad(a,b,base(L,b,-1),base(L,a,-1),dark,M.rock);
      for(let k=0;k<6;k++){
        const y=-3.576+k*1.129,v=y+1.129;
        for(const o of [0,1]){
          const p=(x,y)=>f(x,y,vault(x,y,o));
          const c=o?mix(.85,1.144,seed(i,k)):mix(.572,.734,seed(k,i));
          const roof=[p(x,y),p(u,y),p(u,v),p(x,v)];
          m.quad(...roof,tone(o?cap:H.stone,c),o?M.rock:M.stone);
          if(o)vaultLimit(L,roof,1.189);
        }
        if(k===0){
          const p=(x,o)=>f(x,y,vault(x,y,o));
          m.quad(p(x,0),p(u,0),p(u,1),p(x,1),tone(cap,1.16),M.stone);
          rod(m,p(x,0),p(u,0),.091,tint(trim,strap,.685),M.metal,5);
        }
      }
    }
    lineBlock(L,f(-4.48,3.16,-1.71),f(4.48,3.16,-1.71),.474,17.7);
    for(const side of [-1,1]){
      const x=W*side;
      for(let k=0;k<8;k++){
        const y=-3.437+.827*k,b=y+.827,r=.118*sin(k*1.986),a=x-side*.48;
        const col=tone(H.stone,.71+.171*seed(k,j+404));
        m.quad(f(x,y,-1.315),f(x,b,-1.315),f(x,b,vault(x,b,true)),f(x,y,vault(x,y,true)),col,M.rock);
        m.quad(f(a,y,-1.315),f(a,b,-1.315),f(a,b,vault(a,b,false)),f(a,y,vault(a,y,false)),tone(light,.676+.065*r),M.rock);
        if(k%2===0){
          const high=vault(x,y,true)+.73;
          const p=f(x+side*.08,y+.273,-.309),q=f(x+side*.149,y+.273,high*.374),s=f(x-side*.238,y+.274,high);
          rod(m,p,q,.57,tone(H.stone,.7+.179*seed(j,k)),M.rock,6,.422);
          rod(m,q,s,.422,tone(H.stone,.758+.145*seed(j,k)),M.rock,6,.228);
        }
      }
      lineBlock(L,f(x-side*.132,-3.338,-1.44),f(x-side*.132,3.157,-1.44),.625,15.947);
      for(let k=0;k<3;k++){
        const p=shoulder(side===1?16:0,k/3),q=shoulder(side===1?16:0,(k+1)/3);
        m.quad(p,q,base(L,q,-1),base(L,p,-1),tone(H.stone,.68+.103*k),M.rock);
        lineBlock(L,base(L,p,-1),base(L,q,-1),.363,21.39);
      }
      const left=side<0?-W:x0+w,right=side<0?x0-w:W;
      const top=t=>vault(t,-3.314,true)-.047;
      for(let k=0;k<3;k++){
        const x=mix(left,right,k/3),b=mix(left,right,(k+1)/3);
        block(m,f,x,b,-3.344,-2.884,-1.39,-1.39,top(x),top(b),tone(H.stone,.91+.09*seed(k,j)));
      }
      lineBlock(L,f(left,-3.183,-1.73),f(right,-3.183,-1.73),.447,17.27);
      for(let k=0;k<8;k++){
        const x=x0+side*w,s=.42+.098*sin(k*1.7+j),a=mix(-.911,z0,k/8),b=mix(-.911,z0,(k+1)/8);
        slab(m,f,min(x,x+s*side),-3.671-.036*cos(k*2.31),a,max(x,x+s*side),-2.84,b-.042,
          tone(light,.83+.168*seed(k,j)),M.stone);
      }
      const lint=x0+side*(w+.254);
      slab(m,f,lint-.342,-3.723,z0-.216,lint+.342,-2.837,z0+.143,cap,M.stone,trim);
      const ledge=x0+side*(w+.36);
      slab(m,f,ledge-.4,-3.692,-1.123,ledge+.4,-2.795,1.143,stone,M.rock);
      slab(m,f,ledge-.43,-3.726,1.144,ledge+.43,-2.774,1.395,trim,M.flat,sand);
    }
    for(let i=0;i<18;i++){
      const a=x0+w*cos(PI*(i+1)/18),b=x0+w*cos(PI*i/18);
      block(m,f,a,b,-3.343,-2.884,archTop(a),archTop(b),vault(a,-3.343,true),vault(b,-3.343,true),
        tone(H.stone,.94+.09*seed(i,j)));
    }
    arch(m,f,x0,-3.635,z0,w,rise,.425,.871,17,light);
    for(let k=0;k<11;k++){
      const i=(k/5-.99)*w*.858+x0,r=k%2?.109:.158;
      const p=f(i,-3.739,archTop(i)+.496);
      if(abs(i-x0)<.091)continue;
      const c=k%5===0?copper:trim;
      m.quad(at(p,0,0,-.316),f(i+r,-3.74,archTop(i)+.51),at(p,0,0,.284),f(i-r,-3.74,archTop(i)+.51),c,M.flat);
    }
    // 圆形石灰脊折进屋顶，后部与真实岩墙咬合。室内的梁与门洞保留视角所需净高。
    for(let y=0;y<3;y++){
      const v=-2.731+y*2.535;
      for(let k=0;k<16;k++){
        const p=x=>f(x,v,vault(x,v,false)-.089),a=W*(k/8-1),b=a+W/8;
        rod(m,p(a),p(b),.161,y===1?wood:dark,M.bark,6);
      }
    }
    for(let k=0;k<30;k++){
      const x=(seed(k,33+j)-.5)*8.22,y=seed(23+j,k)*5.71-3.135;
      const a=.11+.342*seed(j+4,k),p=f(x,y,vault(x,y,true)-.11);
      P.DEPTH_ART.rocklet(m,p,a,1.44*a,k*.735,k,tint(cap,H.stone,seed(j+8,k)));
    }
    const rose=f(x0,-3.692,z0+rise+1.964);
    rod(m,at(rose,0,0,0),f(x0,-3.18,z0+rise+1.964),.684,dark,M.stone,13);
    fossil(m,f,x0,-3.801,z0+rise+1.964,.512,bone,29);
    const ceiling=vault(0,.861,false);
    const center=f(0,.861,10.412);
    rod(m,center,f(0,.861,ceiling+.619),.042,ink);
    lantern(m,L,center,.512,trim,'#ffcb71',3.28);
  }
  function sunshade(m,L,H,f,j){
    const market=j===1,r=market?3.54:1.827,offset=market?0:H.door-.033;
    const last=market?-6.35:-5.411,high=market?12.591:13.422,tip=market?10.718:11.767;
    const shade=(a,b,t)=>{
      const sag=1.-a*a,wrinkle=cos(a*17.248+t*2.198)*.103;
      return f(offset+a*r*(1-.078*b),mix(-3.326,last,b)+.069*sag*b,
        mix(high,tip,b)-.452*sin(b*PI)+wrinkle-sag*.118+t);
    };
    for(const s of [-1,1]){
      const edge=shade(s,1,0);
      rod(m,f(offset+s*(r+.31),-3.161,high+.356),edge,.086,wood,M.bark,6);
      rod(m,f(offset+s*(r+.14),-3.137,tip-1.03),edge,.063,ink,M.bark,5);
      rod(m,f(offset+s*(r-.47),-3.27,high+1.13),edge,.024,bone,M.cloth,4);
      if(market){
        const p=base(L,edge,-.229);
        rod(m,p,at(edge,0,0,.619),.104,wood,M.bark,7);
        m.cyl(p[0],p[1],p[2],p[2]+1.08,.243,.173,capStone(j),M.stone,7);
        solid(L,p,.184,12.748);
        for(let t=0;t<4;t++){
          const z=edge[2]-.44+t*.143;
          m.cyl(p[0],p[1],z,z+.117,.123,.123,strap,M.metal,6,false);
        }
      }
    }
    rod(m,shade(-1,1,0),shade(1,1,0),.084,shadow,M.bark);
    const n=market?16:8;
    for(let k=0;k<n;k++){
      const a=2*k/n-1,b=2*(k+1)/n-1;
      const c=tone(H.cloth,.914+.078*cos(k*2.687)),hem=k%3===1?lime:tint(c,bone,.34);
      for(let b0=0;b0<4;b0++){
        const v=b0/4,u=v+.25;
        m.quad(shade(a,v,0),shade(b,v,0),shade(b,u,0),shade(a,u,0),c,M.cloth);
        if(k%2===0)rod(m,shade(a,v,.021),shade(a,u,.021),.013,bone,M.cloth,3);
      }
      m.quad(shade(a,.917,.043),shade(b,.917,.043),shade(b,.947,.043),shade(a,.947,.043),hem,M.cloth);
      const mid=shade((a+b)/2,1,-.635-.179*cos(k*3));
      m.tri(shade(a,1,0),shade(b,1,0),mid,c,M.cloth);
      rod(m,shade(a,1,0),mid,.014,hem,M.cloth,3);
      rod(m,mid,shade(b,1,0),.014,hem,M.cloth,3);
    }
    for(const k of (market?[-.848,-.697,.686,.842]:[-.952])){
      const top=shade(k,1,-.051),a=at(top,0,0,-.882-.441*sin(k*18));
      rod(m,top,a,.025,ink);
      lantern(m,L,a,market?.291:.367,H.trim,k>0?'#fed681':'#ffe3a1',abs(k)>.83?2.44:0);
    }
  }
  const capStone=j=>j===1?'#745146':'#925d41';
  function taper(m,f,x,y,z,w,c){
    const p=f(x,y,z);
    m.cyl(p[0],p[1],p[2],p[2]+w*1.618,w*.46,w*.409,c,M.flat,6);
    m.cyl(p[0],p[1],p[2]+w*1.608,p[2]+w*1.983,w*.128,w*.071,ink,M.flat,4);
    m.ball(...at(p,0,0,w*2.11),w*.213,w*.358,'#ffd88d',M.glow,3,5);
  }
  function hearthCap(m,p,r,a,c,shine=false){
    const s=r*(1.63+.647*sin(a)),q=polar(p,a,r*.244,s);
    rod(m,p,q,.141*r,lime,M.flat,r<.321?4:5,.078*r);
    // 指甲大的菌蕾保留六瓣，成杯后外缘展开。菌褶背光，菌盖顶的受光沿肩部转折。
    const n=r<.318?6:7,age=seed(p[0]+.37*p[1],a+.094*p[2]);
    const head=.617+.474*age,crown=mix(1.241,.543,age);
    const peak=at(q,.119*r*cos(a),.117*r*sin(a),r*crown);
    const bloom=tint(c,bone,.119+.216*(1.-age)),gill=shine?'#ffb568':tint(c,bone,.462);
    const up=normal(.05,.05,1);
    const node=i=>{
      const b=(i%n)*T/n,dx=cos(b),dy=sin(b),speck=sin(2*b+1.34*a)+.702*sin(3*b+a);
      const reach=head*(.977+.089*speck+.103*cos(b+a));
      const dz=.131*cos(b+a)+.072*speck+.092*sin(3*b-a);
      const mid=at(q,dx*r*reach*.736,dy*r*reach*.736,r*(.613*crown-.053+.71*dz));
      const lip=at(q,dx*r*reach,dy*r*reach,r*(.063+dz));
      const tinting=tone(bloom,1.042+.119*speck);
      return {mid,lip,n:normal(dx,dy,1.153+age),heel:normal(dx,dy,.26+.726*age),tinting};
    };
    let lo=node(0);
    for(let i=1;i<=n;i++){
      const hi=node(i);
      m.triN(peak,lo.mid,hi.mid,up,lo.n,hi.n,c,c,c,M.flat);
      m.triN(lo.mid,hi.mid,hi.lip,lo.n,hi.n,hi.heel,c,c,hi.tinting,M.flat);
      m.triN(lo.mid,hi.lip,lo.lip,lo.n,hi.heel,lo.heel,c,hi.tinting,lo.tinting,M.flat);
      m.tri(q,hi.lip,lo.lip,gill,shine?M.glow:M.flat);
      lo=hi;
    }
  }
  function jugRack(m,L,f,j){
    const shade=[glaze,sand,blue,clay,lagoon],timber=tone(wood,.792);
    for(const s of [-1,1]){
      const u=3.491*s;
      const p=base(L,f(u,2.482),-.23);
      rod(m,p,f(u,2.482,8.882),.158,timber,M.bark,6);
      for(let k=0;k<2;k++)rod(m,f(u,2.487,3.946+k*3.338),f(u,1.978,4.731+3.338*k),.076,strap);
    }
    for(let k=0;k<3;k++){
      const z=1.54+k*2.563;
      slab(m,f,-3.609,1.931,z-.194,3.609,2.993,z,wood,M.plank);
      for(let q=0;q<5;q++){
        const x=(q-2)*1.319;
        const c=shade[(q+k+j)%shade.length];
        if(j===2||j===1&&k>0){
          if(j===2){
            for(let b=0;b<2;b++){
              const r=.223+.177*seed(k+q,b);
              hearthCap(m,f(x+.328*(b-.5),2.42,z+.647),r,b*1.727+k,c,q%4===1);
            }
            const p=f(x,2.413,z);
            const lip=wheel(m,p,[[.391,0],[.51,.623],[.564,.717,bone],[.422,.744,ink]],c,M.flat,6);
            const soil=at(p,0,0,.667);
            for(let t=0;t<lip.length;t++)m.tri(lip[t],lip[(t+1)%lip.length],soil,shadow,M.soil);
          }else{
            const h=z-.386-q*.057;
            const p=f(x,2.429,h);
            rod(m,f(x,2.429,z),p,.022,bone,M.cloth,4);
            lantern(m,L,at(p,0,0,-.286),.323,c,k===1?'#f5be74':'#f0dc9d',k+q===3?1.914:0);
            taper(m,f,x-.146,2.464,z,.331,sand);
            taper(m,f,x+.212,2.467,z,.474,bone);
          }
        }else if(q!==2||k!==2){
          const type=(q+k)%3;
          jar(m,f(x,2.452,z),type===2?.397:.461,type===2?.723:1.44+.441*seed(q,k),c,type,H_angle(j));
        }else{
          rod(m,f(.128,3.09,8.272),f(.128,3.261,8.272),.671,ink,M.metal,9);
          fossil(m,f,.128,3.126,8.316,.563,bone);
        }
      }
    }
    lineBlock(L,f(-3.596,2.486,-.877),f(3.596,2.486,-.877),.598,10.066);
  }
  const H_angle=j=>homes[j].angle*PI/36;
  function woven(m,L,f,x0,y0,width,len,col){
    const p=(i,j,d=0)=>base(L,f(x0+width*(i-.5),y0+len*(j-.5)),.082+d);
    for(let a=0;a<7;a++)for(let b=0;b<11;b++){
      const u=a/7,v=b/11,r=(a+1)/7,t=(b+1)/11;
      const rim=a===0||a===6||b===0||b===10;
      m.quad(p(u,v),p(r,v),p(r,t),p(u,t),tone(rim?tint(col,bone,.239):col,.92+seed(a,b)*.14),M.cloth);
    }
    for(const j of [0,1]){
      const v=j*.72+.14;
      for(let i=0;i<11;i++){
        const a=i/11,b=(i+1)/11;
        m.tri(p(a,v,.022),p((a+b)/2,v+.068*(j?-1:1),.022),p(b,v,.022),bone,M.cloth);
        rod(m,p(a,j),p(a,j+(j?.027:-.027)),.024,lime,M.cloth,4);
      }
    }
    for(let j=0;j<4;j++){
      const pt=(a,d)=>p(.5+d*cos(a*PI*.5),.5+d*sin(a*PI*.5),.086);
      m.tri(pt(j,.063),pt(j+1,.063),p(.5,.5,.086),bone,M.cloth);
      for(const [a,b] of [[.144,.184],[.227,.237]])m.quad(pt(j,a),pt(j,b),pt(j+1,b),pt(j+1,a),bone,M.cloth);
    }
  }
  function sleeping(m,L,f,side,j){
    const x=3.113*side;
    for(let k=0;k<4;k++){
      const u=x+(k&1?.619:-.619),v=k&2?1.292:-1.828;
      rod(m,base(L,f(u,v),-.188),f(u,v,1.242),.123,wood,M.bark,6);
    }
    slab(m,f,x-.825,-2.017,.715,x+.825,1.485,1.024,wood);
    for(let k=0;k<7;k++){
      const cloth=tone(j===2?glaze:rust,.8+.178*seed(k,137));
      const y=mix(-1.86,1.24,k/7),a=(i,t)=>f(x+i*.837,y+t,1.425+.224*cos(i*1.38)+.103*sin(k*1.237+t*2.808));
      for(let i=0;i<6;i++){
        const u=i/3-1;
        m.quad(a(u,0),a(u+.334,0),a(u+.334,.471),a(u,.471),cloth,M.cloth);
      }
      for(const i of [-1,1]){
        const c=k===2||k===5?bone:tint(cloth,milk,.159);
        m.quad(a(i,0),a(i,.471),f(x+i*.841,y+.471,.912),f(x+i*.841,y,.912),c,M.cloth);
      }
    }
    for(let i=0;i<2;i++){
      const q=f(x-.282+i*.579,1.026,1.71);
      m.ball(...q,.398,.389,bone,M.cloth,4,7,.047,i);
    }
    lineBlock(L,f(x,-2.032,-1.011),f(x,1.576,-1.011),.913,3.471);
  }
  function pottery(m,L,f,j){
    // 旋坯和捻灯芯共用陶制转盘，人物、转盘、手指和工作面的中心来自同一记录。
    const a=H_angle(j),x=-2.617,v=-.916,z=2.193;
    const p=base(L,f(x,v),-.131),axis=f(x,v,z);
    const top=axis[2]-p[2];
    wheel(m,p,[[.822,0],[.852,top*.254],[.357,top*.476],[.318,top*.67],[.744,top*.79],
      [.741,top*.942,shadow],[.794,top,copper]],wood,M.bark,11);
    m.cyl(p[0],p[1],axis[2]-.08,axis[2],.786,.761,clay,M.flat,7);
    const root=base(L,f(x,.531),-.049);
    const source={axis,root,a,role:j};
    L.hearthData.tenders.push(source);
    solid(L,p,.848,3.882);solid(L,root,.647,6.48);
    const shelf=2.951;
    for(const u of [-.502,.5])for(const y of [-1.826,.921]){
      const p=base(L,f(shelf+u,y),-.074);
      rod(m,p,f(shelf+u,y,2.952),.134,wood,M.bark,6);
    }
    slab(m,f,shelf-.729,-2.053,2.701,shelf+.729,1.157,3.034,wood);
    for(let k=0;k<3;k++){
      const p=f(shelf,.586-k*1.018,3.034);
      if(j===0)jar(m,p,.453,1.467,tint(glaze,bone,k*.226),k%2,a);
      else{
        const pair=tint(bone,clay,k*.311);
        jar(m,p,.398,.643,glaze,2);
        for(let b=-1;b<=1;b++)taper(m,f,shelf+.158*b,.586-k*1.018,3.579,.352-.052*b,pair);
      }
    }
    lineBlock(L,f(shelf,-2.034,-1.064),f(shelf,1.156,-1.064),.828,6.177);
  }
  function house(m,L,H,j){
    const p=ground(L,...H.at),a=H_angle(j),f=local(p,a);
    const room={name:H.name,p,a,half:H.wide,inside:base(L,f(.058,.068)),gate:base(L,f(H.door,-3.193)),
      porch:base(L,f(H.door,-6.926))};
    L.hearthData.homes.push(room);
    houseShell(m,L,H,f,j);
    if(j!==2)sunshade(m,L,H,f,j);
    jugRack(m,L,f,j);
    courtyard(m,L,H,f,j);
    woven(m,L,f,0,-.49,2.607,3.861,H.cloth);
    if(j<2)pottery(m,L,f,j);
    else{
      sleeping(m,L,f,-1,j);
      for(let n=0;n<3;n++){
        const x=3.131,y=-1.621+n*1.232,p=base(L,f(x,y),-.046);
        jar(m,p,.527,1.068,[lagoon,glaze,sand][n],2);
        for(let k=0;k<5;k++)hearthCap(m,polar(p,k*2.392+.38,.249,1.017),.236+.331*seed(n,k),k*2.39,
          [clay,stone,sand][(n+k)%3],k===1);
        solid(L,p,.564,2.872);
      }
      const sign=f(-2.618,-3.683,5.021);
      rod(m,sign,f(-2.618,-3.064,5.021),.929,H.trim,M.flat,13);
      fossil(m,f,-2.618,-3.743,5.021,.77,bone);
      const top=f(-2.39,-3.921,8.507),knot=f(-2.39,-4.285,7.396);
      rod(m,f(-2.39,-3.033,8.328),top,.066,shadow);
      rod(m,top,knot,.022,tint(bone,wood,.437),M.cloth,5);
      lantern(m,L,knot,.464,clay,'#ffe193',2.591);
      solid(L,base(L,knot),.468,8.463);
    }
  }
  // 同一个末端交给动作骨架和工具。手指接触前后，器具靠在实际的泉缘、窑唇及灰床上。
  function aim(L,pin,t=0){
    const a=ease((t-.22)/.56),b=sin(a*PI),e=sin(a*T),p=center(pin);
    // 站在泉脚、炉台和屋后坡上，脚底相对工位分属 +.43、−.21、−.25 三种高度。
    // 木把做长，握点落在最短手臂的舒适范围，工具的工作端仍落到原来的物件上。
    if(pin.at===0)return at(p,-1.541+.037*b,.087+.036*e,max(2.914,(L.water(...p)??p[2])-p[2]+2.527)+.221*b);
    if(pin.at===1)return at(p,-1.543+.069*a,.116+.03*b,2.572-.137*b);
    return at(p,-1.499+.042*e,.118+.071*sin(a*PI*3),2.784-.15*b);
  }
  // 手指围成的是身高空间的圆筒。先在这个空间做出握柄各截面，最后只把 x,y 换回格距。
  // 直接用 m.stem 会压扁竖向同时撑开横向，结果关节进了木头、掌心反而露出空隙。
  function gripPose(L,pin,t,w){
    const axis=normal(.971,-.036,-.244),p=aim(L,pin,t);
    const actual=w?.hand,turn=w?.handAxis;
    const live=actual?.length===3&&actual.every(Number.isFinite);
    // 套入和松手时木把留在架上，手沿轴线滑过。短掌握得靠近柄尾，护腕露在外面。
    const hold=live?ease((t-.265)/.002)*ease((.775-t)/.002):0;
    const direct=live?ease((t-.174)/.032)*ease((.953-t)/.101):0;
    const a=direct&&turn?.length===3?normal(...lerp(axis,turn,direct)):axis;
    const tail=direct*max(0,.207-.161*(w?.gripScale||1));
    const root=hold?lerp(p,actual,hold):p;
    const point=at(root,a[0]*tail/K,a[1]*tail/K,a[2]*tail);
    // 待用时长柄斜倚在炉边、泉眼和灰床的铰座上，空出转身处。双手离开后再升回托架。
    const park=1-ease((t-.119)/.096)*(pin.at===1?1:ease((.997-t)/.139));
    if(park){
      const angle=park*(pin.at===0?.644:pin.at===1?.394:.518),c=cos(angle),s=sin(angle);
      const anchor=pin.at===0?at(center(pin),-.452,.046,(L.water(pin.u,pin.v)??pin.z)-pin.z+1.893):
        pin.at===1?at(center(pin),-.431,0,1.271):at(center(pin),-.112,.181,1.282);
      const x=(point[0]-anchor[0])*K,h=point[2]-anchor[2];
      point[0]=anchor[0]+(x*c+h*s)/K;point[2]=anchor[2]+h*c-x*s;
      // 柴叉静置时再沿炉排滑入两寸，给宽袖转身留空，枝梢也避开炉口的拱石。
      if(pin.at===1){point[0]+=.103*park;point[2]-=.134*park;}
      const d=a[0],v=a[2];
      a[0]=d*c+v*s;a[2]=v*c-d*s;
    }
    return {root:point,axis:a,radius:mix(.123,w?.hRadius||.123,direct)};
  }
  function handle(m,pose,colour,band){
    const {root,axis:a}=pose;
    // 骨架的目标半径经过指腹的环线。相邻两圈之间真正的三角面还会向轴心收进 .0036。
    const r=pose.radius-.0041;
    const y=normal(-a[1],a[0],0),z=[-a[2]*y[1],a[2]*y[0],a[0]*y[1]-a[1]*y[0]];
    const q=(d,s=0,h=0)=>at(root,(d*a[0]+s*y[0]+h*z[0])/K,(d*a[1]+s*y[1]+h*z[1])/K,d*a[2]+s*y[2]+h*z[2]);
    const sides=14;
    const circle=(d,r)=>Array.from({length:sides},(_,j)=>q(d,r*cos(T*j/sides),r*sin(T*j/sides)));
    const barrel=(l,b,c,w)=>{
      for(let i=0;i<sides;i++){
        const j=(i+1)%sides;
        m.quad(l[i],l[j],b[j],b[i],i%5===0?tone(c,.89):c,w);
      }
    };
    const back=circle(-.178,r),front=circle(.317,r),head=circle(.334,r*1.061);
    const butt=circle(-.207,r*.721),lip=circle(.409,r*1.041);
    barrel(back,front,colour,M.plank);
    barrel(butt,back,tint(colour,sand,.245),M.plank);
    barrel(front,head,band,M.metal);
    barrel(head,lip,band,M.metal);
    for(let k=0;k<sides;k++){
      const j=(k+1)%sides;
      m.tri(q(-.207),butt[j],butt[k],sand,M.plank);
      m.tri(q(.409),lip[k],lip[j],ink,M.plank);
    }
    // 用旧的窄箍留两道压痕，和手指的握持带分开。
    barrel(circle(.346,r*1.074),circle(.357,r*1.072),tint(band,ink,.53),M.metal);
    barrel(circle(.384,r*1.069),circle(.397,r*1.067),tint(band,milk,.324),M.metal);
    return q;
  }
  // 泉边与灰床上的长工具置于铰接托叉，带铜套的一段能随腕部抬起或回落。
  function restFork(m,p,root,end,hot){
    const neck=lerp(root,end,.212),x=hot?-.851:-.898;
    const axle=at(neck,0,0,-.119),a=at(axle,0,-.086,0),b=at(axle,0,.086,0);
    const base=at(p,x,.154,1.247),top=lerp(base,axle,.477);
    rod(m,at(base,.071,.071,-.463),base,.068,ink,M.metal,6,.052);
    rod(m,base,axle,.032,blue,M.metal,7);
    rod(m,base,top,.062,shadow,M.metal,7,.048);
    rod(m,lerp(base,top,.874),top,.062,copper,M.metal,7);
    rod(m,a,b,.052,ink,M.metal,7);
    rod(m,at(b,0,.008,0),at(b,0,.027,0),.034,rubbed,M.metal,6);
    rod(m,lerp(root,end,.17),lerp(root,end,.241),.068,saltCopper,M.metal,7);
    for(const side of [-1,1])rod(m,side===1?b:a,at(neck,0,.041*side,0),.031,copper,M.metal,6);
  }
  // 热泉外层是层叠的钙华；冷却到边缘后才出现赭黄、锈红与橄榄色菌膜。
  function spring(m,L,p){
    const c=base(L,p),water=L.water(...p)??c[2];
    const q=[p[0],p[1],water];
    const n=37;
    const profile=[
      [1.02,0,'#514137'],[.959,.025,'#634f3d'],[.935,.081,'#66654d'],[.937,.284,'#927150'],
      [.829,.367,'#a37f59'],[.731,.527,'#ab8254'],[.81,.636,'#bf9769'],[.738,.753,'#cca67a'],
      [.652,.998,'#875841'],[.708,1.153,'#ac7750'],[.702,1.238,'#cead82'],[.632,1.277,'#c39b6e'],
      [.556,1.58,'#995f44'],[.612,1.698,'#d7b587'],[.515,1.868,'#ddc8a6'],
      [.427,1.89,'#e5dabc'],[.329,1.769,'#b89973'],[.262,1.312,'#796c53']
    ];
    // 热水顺开口流下，把铁锈色带切成不规则的弧。撬口在靠人的一侧。
    const rings=profile.map(([r,z,c],j)=>Array.from({length:n},(_,i)=>{
      const a=i*T/n,step=z/1.89;
      const mouth=max(0,cos(a-PI+.096))**6,stream=max(0,cos(a-.461))**5;
      const cleft=sin(3*a+.591)+.374*sin(6*a+.749)+.294*sin(9*a+.63*z);
      const nodule=seed(i,71),shift=seed(i,78)-.5;
      const extra=.136*cos(3*a+1.97)+.082*cos(7*a+.759)*step+.083*shift+.067*stream;
      const d=min(1.02,r*(.953+extra+.062*sin(7.573*step+2.362*i)));
      const u=a+.043*cleft-.028*z+.068*stream;
      const h1=step*(cleft*.17-.307*stream+.037*cos(4*a)+.17*shift);
      const h2=z+(.12*sin(4*a)+.073*shift)*(1.-step)+h1+.036*sin(4.122*i+j);
      const p=polar(q,u,d,mix(h2,z-.067*max(0,2.15-z),mouth*.894));
      if(!j)p[2]=h(L,p)-.261;
      const wet=tint(c,'#537169',sat(.421*stream+.223*(1-step)+.151*shift));
      const glaze=tint(wet,'#e4cda4',sat(.252*nodule+.161*step+.207*max(0,sin(6*a+z))));
      return {p,c:tone(glaze,.889+.109*cos(2*a+z)+.081*shift)};
    }));
    for(const [j,row] of rings.entries())for(let i=0;i<n;i++){
      const l=row[(i+n-1)%n].p,r=row[(i+1)%n].p;
      const u=rings[min(profile.length-1,j+1)][i].p,d=rings[max(0,j-1)][i].p;
      const X=r[0]-l[0],Y=r[1]-l[1],Z=(r[2]-l[2])/K,A=u[0]-d[0],B=u[1]-d[1],C=(u[2]-d[2])/K;
      row[i].n=normal(Y*C-Z*B,Z*A-X*C,X*B-Y*A);
    }
    const tri=(a,b,c)=>m.triN(a.p,b.p,c.p,a.n,b.n,c.n,a.c,b.c,c.c,M.rock);
    for(let j=1;j<rings.length;j++)for(let i=0;i<n;i++){
      const k=(i+1)%n,a=rings[j-1][i],b=rings[j-1][k],c=rings[j][k],d=rings[j][i];
      tri(a,b,c);tri(a,c,d);
    }
    // 矿壳下有凹槽。无流时也保留真实的积水面，晶片只沿已有的唇缘和槽壁下滑。
    const basin=rings.at(-1),pool=at(q,0,0,1.427);
    for(let i=0;i<n;i++)m.tri(basin[i].p,basin[(i+1)%n].p,pool,'#779692',M.lake);
    const trails=L.hearthData.scales=[];
    for(const i of [1,3,4,7,8,9,12,14,17,18,19,21,24,25,26,29,30,31,33,36]){
      const path=[15,14,13,12,11,10,9,8,7].map(j=>rings[j][i].p);
      trails.push(path);
    }
    for(let i=0;i<n;i++)if(seed(i,61)>.388){
      const start=rings[13][i].p,end=rings[10][i].p;
      const weight=.038+.061*seed(i,7),a=T*i/n;
      const p=polar(lerp(start,end,.306),a,weight*.861,-.041*seed(i,17));
      rod(m,start,p,weight*.736,'#c4ae88',M.rock,5,weight);
      rod(m,p,end,weight,'#ac8c62',M.rock,5,weight*.377);
    }
  }
  function crystal(m,p,a,r,h,c){
    const n=5,t=polar(p,a,.081,h);
    const b=i=>polar(p,a+i*T/n,r),e=i=>polar(t,a+i*T/n+.118,r*.792,-h*.261);
    for(let i=0;i<n;i++){
      const q=tone(c,.786+.234*seed(i,8));
      m.quad(b(i),b(i+1),e(i+1),e(i),q,M.flat);
      m.tri(e(i),e(i+1),t,tint(q,milk,.38),M.flat);
    }
  }
  // 结晶沿温泉的溢流口叠生。一片有斜切的旧面和斜长出来的新晶，底部共用泉唇的着点。
  function flake(m,path,j,fill,release){
    const gain=.449+.551*seed(j,21),span=1.-fill;
    const p=sat(span*(.541+.429*seed(j,16))+.019*release)*(path.length-1);
    const i=min(path.length-2,floor(p)),q=lerp(path[i],path[i+1],p-i);
    const a=j*2.391+release*.287+.469*seed(j,1);
    const width=(.064+.118*gain)*(.791+.47*fill),rise=(.104+.167*fill+.439*gain*fill)*(.68+.482*seed(j,76));
    const edge=polar(q,a,.081*gain+.067*release,rise);
    const warm=tint('#8f6953','#827e67',seed(j,6)),ivory=tint('#c5b79d','#ece2c1',seed(j,82));
    const ring=[],n=6;
    for(let t=0;t<n;t++){
      const b=a+t*T/n,s=cos(b-a),d=width*(.624+.372*abs(s))*(.892+.289*seed(t,j));
      const root=polar(q,b,d,-.067+.029*sin(j+t));
      const crown=polar(edge,b+.216,d*(.562+.237*seed(j,t)),rise*(.111*s-.237));
      const pigment=tint(warm,ivory,.436+.351*seed(j+t,38));
      const v=normal(cos(b),sin(b),.193-.117*s);
      ring.push({root,crown,pigment,v});
    }
    const up=[0,0,1],tip=tint(ivory,milk,.347);
    for(let t=0;t<n;t++){
      const x=ring[t],y=ring[(t+1)%n];
      m.tri(q,y.root,x.root,warm,M.rock);
      m.triN(x.root,y.root,y.crown,x.v,y.v,y.v,warm,warm,y.pigment,M.rock);
      m.triN(x.root,y.crown,x.crown,x.v,y.v,x.v,warm,y.pigment,x.pigment,M.rock);
      m.triN(x.crown,y.crown,edge,x.v,y.v,up,x.pigment,y.pigment,tip,M.rock);
    }
  }
  function crust(m,L,p,t,e,f,grip){
    const z=L.water(...p)??p[2],c=[p[0],p[1],z];
    const loosen=ease((f-.344)*3.624),mineral=sat(e.mineral??.474);
    const fill=mineral*(1-.86*loosen),flow=sat((e.channel??.531)+mineral*.86*loosen);
    const steam=flow*ease((e.wet??.5)*4.287),release=sin(loosen*PI);
    for(const [j,path] of L.hearthData.scales.entries())flake(m,path,j,fill,release);
    // 泡从同一水口生出。干涸时不喷水，末帧新壳厚度直接等于流域的结算值。
    if(steam>.006)for(let j=0;j<9;j++){
      // 流量用于水珠的行程，不能直接乘场景累计秒数。长时间在线后再拨开
      // 水口，水珠也沿当时的飞行方向升落，不会在一帧跨过全部起落点。
      const a=j*2.396+sin(t*.633)*.36,k=frac(t*(1.279+.681*seed(19,j))+j*.7923);
      const r=(.011+.013*steam)*(.721+.549*seed(61,j))*sin(k*PI)+.001;
      const rise=(.404+1.109*steam)*(.756+.327*seed(j,5));
      const q=polar(c,a,k*(.135+.186*steam)+.026,1.604+rise*4*k*(1.-k));
      m.ball(...q,r,r*K*(.847+1.327*abs(k-.51)),j%3?'#afcbbb':'#d7dfd6',M.lake,3,5);
    }
    const pressure=loosen*ease((.965-f)/.197),prong=at(c,-.452+.052*pressure,.046,1.893-.198*pressure);
    const q=handle(m,grip,wood,rubbed);
    rod(m,q(.398),prong,.042,blue,M.metal,7,.024);
    restFork(m,p,q(.398),prong,true);
    rod(m,prong,at(prong,.033,.071,.126),.047,rubbed,M.metal,5,.015);
    if(steam>.072){
      // 热泉顶开的口子呈低而宽的水涡。三个裂口上方长短水舌的倾角和水滴同向，
      // 让向上鼓起的薄边和侧向飞沫交替显露。颜色由池底冷青过渡到含气的银白。
      const spread=ease((steam-.072)/.215),wake=.316*sin(t*6.17)+.174*sin(t*4.878);
      const pulse=steam*(.89+.58*wake),r=(.088+.047*steam)*spread+.004;
      const n=10,head=c[2]+1.801+.263*pulse;
      let prev;
      for(let l=0;l<3;l++){
        const row=[];
        for(let j=0;j<n;j++){
          const a=T*j/n,wave=sin(3.647*t+4*a-l*.771)+.361*sin(t*5.28+2*a);
          const d=r*[1.031,.872,1.068][l]*(1.+.171*wave);
          row.push(polar(c,a+.058*l,d,[1.446,1.722+.176*pulse,head-c[2]][l]+.041*wave*l));
        }
        if(prev)for(let j=0;j<n;j++){
          const s=(j+1)%n;
          m.quad(prev[j],prev[s],row[s],row[j],l===1?'#628783':j%3?'#93b2a6':'#b3c6c4',M.lake);
        }
        prev=row;
      }
      const well=at(c,.015,-.011,head-c[2]-.079);
      for(let j=0;j<n;j++)m.tri(prev[j],prev[(j+1)%n],well,j%2?'#90ac9e':'#b5cdc2',M.lake);
      for(let j=0;j<3;j++){
        const a=j*2.396+sin(t*.633)*.36,rise=spread*(.183+.191*sin(7.376*t+j*1.894)+.332*pulse);
        const root=polar(c,a,r*.39,head-c[2]-.224),lip=polar(c,a,r*.68,head-c[2]+rise*.269);
        const edge=polar(c,a+.15,r*(1.+.52*pulse),head-c[2]+rise);
        const left=polar(lip,a+1.61,r*.241),right=polar(lip,a-1.61,r*.263);
        const chin=polar(lip,a,r*.293,-.068);
        for(const [from,to] of [[left,chin],[chin,right],[right,left]]){
          m.tri(root,to,from,'#829f99',M.lake);m.tri(edge,from,to,j===1?'#d2e4d7':'#b1d2ca',M.lake);
        }
      }
    }
  }
  // 小口柴窑。侧面按烟道上升，窑肩圆收，外壳铺耐火砖，砖下有完整的土胎。
  // 口内的拱券、托柴座和火膛仍是实际工作的尺寸，补缝与铁箍只作在口外。
  function kilnShell(m,L,p,f,w,ledge,archTop){
    const front=-.812,back=1.111;
    const bell=y=>{
      const tail=ease((y-.512)/.71);
      const r=1.076-.212*ease((-.118-y)/.696)-.731*tail;
      const knee=2.052+.249*y+.105*sin(y*4.31)+.326*tail;
      const peak=4.347+.49*y-.016*cos(8.81*y)-1.483*tail;
      return [r,knee,peak];
    };
    const arc=(a,y,d=0)=>{
      const [r,knee,peak]=bell(y);
      return f((r+d)*sin(a),y,knee+(peak-knee+d*K)*cos(a));
    };
    const side=(s,y,z,d=0)=>{
      const [r,knee]=bell(y);
      return f(s*(r+.056*sat(1-z/knee)+d),y,z);
    };
    // 拱顶内衬的正面只补到火口上沿，避免堵住里膛。后拱沿浇筑的小烟囱收口。
    const lip=bell(front)[0],half=PI*.5,n=24;
    for(let i=0;i<n;i++){
      const a=mix(-half,half,i/n),b=mix(-half,half,(i+1)/n);
      const bottom=x=>f(lip*sin(x),front,archTop(min(w,abs(lip*sin(x)))));
      m.quad(bottom(a),bottom(b),arc(b,front),arc(a,front),tone(rust,.891+.113*seed(i,9)),M.stone);
      m.quad(arc(a,back),arc(b,back),f(bell(back)[0]*sin(b),back,-.56),f(bell(back)[0]*sin(a),back,-.56),shadow,M.rock);
    }
    for(let s of [-1,1]){
      const a=f(s*w,front,-.41),b=f(s*w,front,ledge);
      m.quad(a,b,side(s,front,ledge),side(s,front,-.41),shadow,M.rock);
      m.quad(side(s,front,ledge),side(s,front,bell(front)[1]),f(s*w,front,ledge+.096),b,clay,M.rock);
      m.quad(a,b,f(s*w,.702,ledge),f(s*w,.702,-.41),soot,M.rock);
    }
    const tile=(q,c,dark)=>{
      const [a,b,d,e]=q;
      const mid=lerp(lerp(a,d,.5),lerp(b,e,.5),.5);
      const rim=q.map(p=>lerp(p,mid,.071));
      m.quad(...rim,c,M.stone);
      for(let j=0;j<4;j++){
        const j1=(j+1)%4;
        m.quad(q[j],q[j1],rim[j1],rim[j],tone(dark,[.876,.972,1.179,.821][j]),M.stone);
      }
    };
    // 局部损耗与取柴方向一致。前上方为烟熏带，后段留下斑驳的玻化窑汗。
    const bedding=15;
    for(let j=0;j<8;j++){
      const y=mix(front,back,j/8),v=mix(front,back,(j+1)/8);
      for(let i=0;i<bedding;i++){
        const a=mix(-half,half,i/bedding),b=mix(-half,half,(i+1)/bedding);
        m.quad(arc(a,y),arc(b,y),arc(b,v),arc(a,v),tone(soot,.898+.136*seed(i,j)),M.rock);
      }
      for(let s of [-1,1]){
        const low=y=>min(-.451,(h(L,side(s,y,0))??p[2])-p[2]-.13);
        m.quad(side(s,y,low(y)),side(s,v,low(v)),arc(s*half,v),arc(s*half,y),shadow,M.rock);
      }
    }
    for(let j=0;j<7;j++){
      const y=mix(front,back,j/7),v=mix(front,back,(j+1)/7);
      const offset=(j%2)*.5;
      for(let i=0;i<14+offset;i++){
        const a=mix(-half,half,max(0,i-offset)/14),b=mix(-half,half,min(14,i+1-offset)/14);
        const angle=(a+b)*.5,patina=seed(i+15,j+9);
        const smoke=ease(1.24-abs(angle+.146))*(1-ease((y+.729)/.58));
        const fired=ease((y+.939)/1.238)*(.214+.648*seed(i+41,j));
        const base=tint(tint(rust,stone,.13+.559*patina),soot,.517*smoke);
        const c=tint(base,tint(shadow,glaze,.751*seed(i,117)),fired*.536);
        // 窑身后半曲率较大，在砖面下再分一条剖缝。
        const nx=y>.374?2:1;
        for(let r=0;r<nx;r++){
          const Y=mix(y+.006,v-.005,r/nx),V=mix(y+.006,v-.005,(r+1)/nx);
          const d=.024+.017*patina;
          const a0=a+.007,b0=b-.008;
          const top=[arc(a0,Y,d),arc(b0,Y,d),arc(b0,V,d),arc(a0,V,d)];
          m.quad(...top,c,M.stone);
          for(const g of [a0,b0])m.quad(arc(g,Y),arc(g,V),arc(g,V,d),arc(g,Y,d),tone(c,g===a0?.742:.934),M.stone);
          for(const E of r?[V]:nx===1?[Y,V]:[Y])
            m.quad(arc(a0,E),arc(b0,E),arc(b0,E,d),arc(a0,E,d),tone(c,.783),M.stone);
        }
      }
    }
    for(let s of [-1,1]){
      // 下部隔一皮错半砖，青黑的渣口做凹槽和门枢。须能从侧面读出砌炉与补泥。
      for(let layer=0;layer<4;layer++){
        const g=(layer%2)*.5;
        for(let j=0;j<7+g;j++){
          const a=mix(front,back,max(0,j-g)/7)+.007,b=mix(front,back,min(7,j+1-g)/7)-.007;
          const depth=.024+.028*seed(layer,j);
          const pose=(y,k)=>{
            const bottom=min(-.061,(h(L,side(s,y,0))??p[2])-p[2]-.18);
            return side(s,y,mix(bottom,bell(y)[1],k/4),depth);
          };
          const col=tint(layer?rust:shadow,layer?stone:lime,.168+.39*seed(j,52+s*layer));
          const points=[pose(a,layer+.021),pose(b,layer+.021),pose(b,layer+.981),pose(a,layer+.981)];
          tile(points,col,tone(col,.831));
        }
      }
      const iron=tint(ink,glaze,.217);
      const hole=(a,r,d)=>side(s,.117+sin(a)*r,1.133+cos(a)*r*K,d);
      // 余火藏在灰口铁栅后。保留口内真实边界，添柴时炉膛与两侧一起变亮。
      L.hearthData.peeps.push([hole(0,0,.092),...Array.from({length:13},(_,i)=>hole(i*T/13,.225,.093))]);
      for(let i=0;i<13;i++){
        const a=i*T/13,b=(i+1)*T/13;
        m.tri(hole(0,0,.073),hole(a,.241,.078),hole(b,.241,.078),soot,M.rock);
        m.quad(hole(a,.24,.076),hole(b,.24,.076),hole(b,.24,.127),hole(a,.24,.127),ink,M.metal);
        m.quad(hole(a,.238,.127),hole(b,.238,.127),hole(b,.295,.131),hole(a,.295,.131),i===2?rubbed:iron,M.metal);
        m.quad(hole(a,.295,.131),hole(b,.295,.131),hole(b,.307,.021),hole(a,.307,.021),shadow,M.metal);
      }
      for(let j=-1;j<=1;j++){
        const a=j*.471;
        rod(m,hole(a,.253,.124),hole(PI-a,.253,.124),.023,copper,M.metal,6);
      }
      // 条石基脚的最下沿压进现场坡地，炉前保持原有挑柴空间。
      for(let i=0;i<5;i++){
        const a=mix(-.691,.886,i/5)+.014,b=mix(-.691,.886,(i+1)/5)-.014;
        const to=(y,o,d)=>base(L,side(s,y,.024,o),d);
        const c=tint(tint(ink,lime,.427),soot,.451*seed(s,i));
        const A=to(a,.082,.218),B=to(b,.082,.217),C=to(b,-.129,.362),D=to(a,-.129,.328);
        m.quad(A,B,C,D,c,M.rock);
        m.quad(A,B,at(B,0,0,-.589),at(A,0,0,-.567),tone(c,.81),M.rock);
        m.tri(A,D,at(A,0,0,-.433),shadow,M.rock);
        m.tri(B,C,at(B,0,0,-.497),shadow,M.rock);
      }
      // 扒灰留下的一小道灰圈。贴岩脚分布，窑口和人行线前仍然可站。
      for(let i=0;i<11;i++){
        const y=-.618+1.317*seed(i,43+s),d=.096+.049*seed(i,77);
        const root=base(L,side(s,y,0,d),.004);
        if(!root||hypot(root[0]-p[0],root[1]-p[1])>1.295)continue;
        const a=seed(i,36)*T,l=.026+.024*seed(i,s);
        const u=base(L,polar(root,a,l),.006),v=base(L,polar(root,a+1.65,l*1.42),.009);
        if(!u||!v)continue;
        const tip=at(root,0,0,.014+.077*seed(i,712));
        m.tri(u,v,tip,i%3?ink:lime,M.rock);
        m.tri(root,tip,v,tint(stone,soot,.773),M.rock);
      }
    }
    for(const y of [-.581,.148]){
      const band=(t,w,d)=>arc(mix(-half,half,t/19),y+w,d);
      for(let i=0;i<=19;i++){
        const a=mix(-half,half,i/19),q=arc(a,y,.048);
        if(i){
          m.quad(band(i-1,-.047,.066),band(i,-.047,.066),band(i,.047,.066),band(i-1,.047,.066),tint(ink,copper,.277),M.metal);
          for(const edge of [-.047,.047]){
            m.quad(band(i-1,edge,.03),band(i,edge,.03),band(i,edge,.066),band(i-1,edge,.066),edge>0?ink:strap,M.metal);
          }
        }
        if(i===0||i===19){
          const s=i===0?-1:1,to=side(s,y,.29,.074);
          rod(m,to,q,.029,ink,M.metal,6);
          for(const z of [.364,1.946])rod(m,side(s,y,z,.042),side(s,y,z,.101),.041,copper,M.metal,7);
        }
      }
    }
  }
  function furnace(m,L,p){
    const f=local(p,0),old='#73443b',rim='#da884d';
    // 真实火膛。前唇朝下坡的 −u 侧，内壁经过挡火柱接向后部，正面没有发光贴图。
    const w=.563,ledge=1.934,rise=1.237;
    const archTop=x=>ledge+rise*sqrt(max(0,1-x*x/(w*w)));
    kilnShell(m,L,p,f,w,ledge,archTop);
    for(let j=0;j<13;j++){
      const a=mix(-w,w,j/13),b=mix(-w,w,(j+1)/13);
      m.quad(f(a,-.824,archTop(a)),f(b,-.824,archTop(b)),f(b,.719,archTop(b)),f(a,.719,archTop(a)),soot,M.rock);
    }
    for(const side of [-1,1]){
      for(let j=0;j<4;j++){
        const y0=-.86+.034*sin(j),v=side*(w+.191);
        const z=-.186+j*.539;
        slab(m,f,v-.191,y0-.047,z,v+.191,y0+.274,z+.522,tone(rim,.738+.17*seed(j,side)),M.stone);
      }
    }
    arch(m,f,0,-.981,ledge,w,rise,.226,.317,11,rim);
    // 火口内沿烧暗，替换砖只重勾外缝。火滴压印刻在楔砖正面，不突入手和柴捆通过的范围。
    const brick=(i,d,u,depth=0)=>{
      const a=PI*(i+u)/11;
      const v=i===5?-.091:-.014-.049*seed(i,11);
      return f((w+d)*cos(a),-.985+v-depth,ledge+(rise+d*K)*sin(a));
    };
    for(let i=0;i<11;i++){
      const c=tint(i===2||i===8?soot:shadow,rim,.28+.184*seed(i,5));
      for(let j=0;j<3;j++){
        const u=.017+.32*j,h=n=>.031+.056*seed(i,n);
        m.quad(brick(i,.002,u),brick(i,.002,u+.319),brick(i,h(j+1),u+.319),brick(i,h(j),u),c,M.rock);
      }
      if(i===5){
        const mark=(u,d,b=0)=>brick(5,d,u,.009+b);
        const a=mark(.146,.124),b=mark(.51,.263),t=mark(.838,.141);
        m.tri(a,b,t,glaze,M.flat);
        m.tri(a,mark(.477,.051),t,blue,M.flat);
        m.tri(mark(.359,.109,.013),mark(.498,.217,.013),mark(.618,.113,.013),bone,M.flat);
      }else if(i%3===1||i===9){
        const u=.179+.326*seed(13,i);
        m.tri(brick(i,.218,u),brick(i,.204,u+.039),brick(i,.093,u+.121),old,M.rock);
        m.tri(brick(i,.148,u+.084),brick(i,.127,u+.106),brick(i,.128,u-.058),old,M.rock);
      }else{
        const b=brick(i,.174,.316);
        m.quad(b,brick(i,.159,.589),brick(i,.171,.803),brick(i,.185,.587),tint(lime,rim,.373),M.stone);
      }
    }
    for(const s of [-1,1]){
      for(let i=0;i<3;i++){
        const v=s*.856,u=-.791,z=.871+i*.403;
        rod(m,f(v,u,z),f(v,u-.156,z),.054,blue,M.metal,6,.049);
        rod(m,f(v,u-.156,z),f(v,u-.173,z),.069,i===1?copper:ink,M.metal,7,.052);
      }
      rod(m,f(.896*s,-.907,.598),f(.895*s,-.908,2.017),.036,shadow,M.metal,4);
    }
    slab(m,f,-.597,.573,.147,.597,.782,3.012,shadow,M.rock);
    slab(m,f,-.751,-1.035,-.361,.751,.641,.743,old,M.rock,ink);
    for(let j=-3;j<=3;j++){
      const x=j*.198,z=.369+.046*cos(j);
      slab(m,f,x-.094,-1.046,.277,x+.089,-1.028,.639,tone(shadow,.801+.188*seed(j,52)),M.stone);
      const vents=[[x-.063,z],[x+.058,z],[x+.046,z+.119],[x-.041,z+.111]].map(([u,k])=>f(u,-1.052,k));
      m.quad(...vents,soot,M.rock);
      const coal=lerp(vents[0],vents[1],.439);
      m.tri(vents[0],coal,at(coal,0,-.002,.043),tint(clay,ink,.328),M.flat);
    }
    const flue=f(0,.453,4.114);
    wheel(m,flue,[[.358,-.534],[.403,.221],[.391,.526,shadow],[.412,.557,sand],[.412,.635,clay],
      [.332,.715,rust],[.267,1.214,old],[.285,1.239,shadow],[.281,1.281,rubbed],
      [.367,1.348,stone],[.369,1.523,clay],[.317,1.584,shadow],[.229,1.61,ink],
      [.209,1.106,soot],[.002,1.067,soot]],rust,M.stone,16);
    for(let j=0;j<11;j++){
      const a=T*j/11,z=.723+.148*seed(7,j);
      m.tri(polar(flue,a,.347,.688),polar(flue,a+.224,.347,.688),
        polar(flue,a+.063,.327,z),tint(clay,glaze,.245+.37*seed(15,j)),M.stone);
    }
    for(let j=-2;j<=2;j++)rod(m,f(j*.209,-1.02,.93),f(j*.215,.342,.891),.047,soot);
    // 窑口的两条炉排向前翻起，托住待用柴束。未装柴时仍看得见这只架子。
    for(const side of [-1,1]){
      const leg=f(side*.424,-.892,.893),ear=f(side*.274,-1.049,1.938);
      rod(m,leg,ear,.041,blue,M.metal,6);
      rod(m,ear,f(side*.282,-1.056,2.082),.046,copper,M.metal,6,.026);
    }
    rod(m,f(-.291,-1.049,1.938),f(.291,-1.049,1.938),.036,soot,M.metal,7);
    lamp(L,f(0,-.7,1.326),2.137);
    L.hearthData.vents.push([flue[0],flue[1],flue[2]+1.61,1]);
  }
  function ember(m,L,p,t,e,f,grip,eye){
    const g=local(p,0),push=ease((f-.298)*2.991),flow=sat(e.heat+push*.678);
    const red=tint('#78372d','#fe8535',flow),gold=tint('#c46435','#ffe899',flow);
    for(const [root,...ring] of L.hearthData.peeps||[]){
      for(let j=0;j<ring.length;j++){
        const pulse=sin(t*2.343+j*.173),s=flow*sat(.672+.122*pulse-.274*cos(T*j/ring.length));
        m.tri(root,ring[j],ring[(j+1)%ring.length],tint('#211a1a',red,s),M.glow);
      }
    }
    for(let j=-2;j<=2;j++){
      const z=1.032+.137*cos(j*1.438);
      rod(m,g(j*.168,-.761,z-.093),g(j*.178,.362,z+.036),.116,tone(red,.714+.311*seed(j,3)),M.glow,5);
    }
    if((e.litter>0&&(e.actions?.[1]?.can??true))||f>0){
      // 握的是柴捆留出的一根枝干，麻绳在食指之外。松开后整束沿炉口落进炭床。
      const rest=ease((f-.834)/.161),root=lerp(grip.root,g(.017,-.652,1.314),rest);
      root[2]+=.359*sin(rest*PI);
      const stem=handle(m,{...grip,root},tint(wood,ink,rest),tint(sand,ink,rest));
      for(let j=-1;j<=1;j++){
        const q=stem(.397,.066*j,.013*abs(j)),a=g(.132*j,-.431+push*.476,1.271+.083*j);
        const start=lerp(q,a,.222),twig=lerp(q,a,.548);
        rod(m,q,start,.022,wood,M.bark,5,.042);
        rod(m,start,a,.044,tint(wood,ink,push),M.bark,6,.028);
        rod(m,twig,at(a,.026,.074,-.182),.021,tint(wood,ink,rest),M.bark,5,.008);
      }
    }
    // 柴枝之间的火根更亮，上升后顺窑口拢向烟道。用同一条连续截面收尖，避免正面像黄木桩。
    const close=eye&&near(p,eye)<22.491;
    for(let k=0;k<7;k++){
      const v=k*.973+t*(5.984+seed(2,k)),z=(.371+1.282*flow)*(.788+.187*cos(v)+.129*sin(v*2.717));
      const x=.325*sin(k*3.38),y=-.318+.307*cos(k*2.79);
      const r=.086+.021*sin(v)+.017*cos(2.128*v);
      if(!close){
        wheel(m,g(x,y,1.091),[[r,0],[r*.616,z*.337,gold,.033*cos(v)],[.004,z,red,.061*sin(v)]],red,M.glow,5);
        continue;
      }
      const arc=(s,u,e)=>g(x+(e*r*cos(u)+s*.071*sin(.773*v+s*5))*(1-s*.37),
        y+.149*s*s+r*e*sin(u)+.053*s*cos(v+7*s),1.036+z*s);
      const tones=[tint(red,shadow,.351),gold,tint(gold,honey,.272),tint(red,gold,.245),tint(red,rust,.644)];
      const scales=[.581,1.073,.812,.384,.014],heights=[0,.212,.471,.716,1];
      let previous;
      const n=6;
      for(let j=0;j<5;j++){
        const row=[];
        for(let i=0;i<n;i++){
          const u=i*T/n+.157*j+k;
          const a=heights[j],s=a+.038*sin(u*2+v)*sin(PI*a);
          const point=arc(s,u,scales[j]*(.921+.222*sin(3.739*u+v)));
          row.push({p:point,c:col(tones[j]),n:normal(cos(u),sin(u),s*.453)});
        }
        if(previous)for(let i=0;i<n;i++){
          const a=previous[i],b=previous[(i+1)%n],c=row[i],d=row[(i+1)%n];
          m.triN(a.p,b.p,c.p,a.n,b.n,c.n,a.c,b.c,c.c,M.glow);
          m.triN(c.p,b.p,d.p,c.n,b.n,d.n,c.c,b.c,d.c,M.glow);
        }
        previous=row;
      }
      const q=frac(t*.791+.678*k);
      const spark=arc(.461+.482*q,.139*v,.596);
      m.tri(spark,at(spark,.029,0,.074),at(spark,.018,.018,.041),gold,M.glow);
    }
    if(flow>.14)for(let k=0;k<5;k++){
      const d=frac(t*.446+k*.371),x=.201*cos(k+t+d*.884);
      const q=g(x,.551+.147*sin(t+k),5.638+d*(1.737+flow));
      m.tri(q,at(q,.031,0,.057),at(q,.013,.068,.112),gold,M.glow);
    }
  }
  function bed(m,L,p){
    const f=local(p,.238);
    // 炉缸的碎片围成浅床，边角不用一圈等距的整砖。低处留一个排水口。
    const at=(j,r,d=0)=>{
      const a=T*j/27-.318,rho=(1+.043*sin(a*5)+.048*cos(a*7))*r;
      const x=Math.sign(cos(a))*abs(cos(a))**.697,y=Math.sign(sin(a))*abs(sin(a))**.693;
      return f(1.066*rho*x,.886*rho*y,d);
    };
    for(let j=0;j<27;j++){
      const a=j+.009,b=j+.991,c=tone([glaze,stone,clay,shadow,stone,lagoon,clay][floor(j*.25)],.824+.193*seed(j,4));
      const z=k=>1.398+.129*sin(1.916*k)+.063*cos(k*2.916)-.233*(k===2||k===3);
      const e=at(a,1,z(j)),g=at(b,1,z(j+1)),u=at(a,.861,z(j)),v=at(b,.861,z(j+1));
      m.quad(at(a,1.09,-.35),at(b,1.09,-.35),g,e,c,M.stone);
      m.quad(e,g,v,u,tint(c,bone,.274),M.flat);
      const l=lerp(e,at(a,1.09,-.35),.213),r=lerp(g,at(b,1.09,-.35),.213);
      rod(m,l,r,.033,j%8===3?shadow:lime,M.flat,5);
      if(j%4===3)rod(m,l,at(b,1.09,.697),.021,ink,M.stone,4);
      m.quad(u,v,at(b,.837,.704),at(a,.837,.704),ink,M.rock);
      m.tri(at(a,.913,1.157),at(b,.913,1.157),f(0,0,1.273),shadow,M.soil);
    }
    for(let j=0;j<12;j++){
      const p=at(j*.821+2,.808,1.183);
      hearthCap(m,p,.104+.156*seed(j,41),j*.734,tint(clay,sand,.319*seed(3,j)),j%4===0);
    }
  }
  function ash(m,L,p,t,e,f,grip){
    const f0=local(p,.238),progress=ease((f-.162)*1.483);
    const layer=e.ash*(1-.848*progress);
    for(let k=0;k<23;k++){
      const a=k*2.396+progress*1.736,r=.121+.552*sqrt(k/23);
      const x=r*cos(a),y=r*sin(a)*.829;
      const z=1.17+.25*(1-r)+.06*sin(k*4.288)+.093*sin(progress*T*1.488+k*.182);
      const hue=tint(tint(ink,'#865036',e.humus),k%4===0?'#e7d0a8':'#b8af9b',sat(layer*(1.15+.751*cos(a))));
      const foot=f0(x,y,z);
      P.DEPTH_ART.rocklet(m,foot,.155+.067*seed(k,48),.071+.083*seed(k,21),a,k,hue);
      for(let s=0;s<2;s++){
        const top=polar(foot,a+s*2.85,.09,.109);
        m.tri(top,polar(top,a,.067,.041),polar(top,a+1.754,.065,.026),s?soot:bone,M.flat);
      }
      if(k%3===0)rod(m,polar(foot,a,-.129,.047),polar(foot,a,.1,.139),.031,ink,M.bark,4);
    }
    {
      const a=ease((f-.251)/.518)*T-.688;
      const q=handle(m,grip,wood,rubbed);
      const start=q(.398),point=f0(.355*cos(a),.264*sin(a),1.382+.163*sin(a));
      // 掌心绕小弧时，耙尖沿灰床横扫。由齿尖高度与侧摆求出前伸量，木杆不随动作伸缩。
      point[0]=start[0]+sqrt(max(0,3.313**2-((start[1]-point[1])*K)**2-(start[2]-point[2])**2))/K;
      rod(m,start,point,.043,wood,M.bark,7,.034);
      restFork(m,p,start,point,false);
      rod(m,at(point,0,-.143,0),at(point,0,.143,0),.043,blue,M.metal,6);
      for(let j=-1;j<=1;j++){
        const y=.13*j,knee=at(point,.137,y+.014*sin(a),.026);
        rod(m,at(point,0,y,0),knee,.032,copper,M.metal,5);
        rod(m,knee,at(knee,.051,0,-.224),.034,saltCopper,M.metal,5,.012);
      }
    }
  }
  function stations(m,L){
    for(const pin of L.pins)if(pin.kind==='work'){
      const p=center(pin),i=pin.at;
      pk(m,7800+i,()=>[spring,furnace,bed][i](m,L,p));
      solid(L,p,[1.057,1.345,1.243][i],[3.923,5.821,2.391][i]);
    }
  }
  // 灯蛾族，两只居民截然不同的腕部轨迹。一个拇指托壶肩整圆，另一个双手搓灯芯。
  // 从轮盘接触点倒推袖肘，两个手掌始终有对应的工作面。
  function pose(L,b,t){
    const axis=local(b.axis,b.a),f=local(b.root,b.a),j=b.role;
    const phase=frac(.108*t+.371*j),a=T*phase;
    const pull=.5+.5*cos(a*2),watch=ease((sin(a+.31)-.67)*3.48);
    const nod=.073*sin(t*1.996)+.231*pull-.19*watch,turn=.114*sin(t*.613)+watch*(j?-.466:.627);
    const head=f(.016*sin(a),-.257-.062*pull,5.217-nod+.071*j);
    const chest=f(0,-.159,3.691-.441*nod),shoulders=[],elbows=[],hands=[],grips=[];
    const drum=.411-.057*pull,neck=.857+.397*pull;
    for(const s of [-1,1]){
      const u=s<0?0:1,dx=j?.045*cos(t*3.514+s):0;
      const grip=j?axis(s*.113+dx,.022,.764+.385*pull+s*.096):axis(s*.872*drum,.156,.509*neck+.046*s);
      const hand=at(grip,-sin(b.a)*s*.064+cos(b.a)*.08,cos(b.a)*s*.064+sin(b.a)*.08,.04);
      const shoulder=f(s*.377,-.151,3.839-.148*pull);
      const mid=lerp(hand,shoulder,.46);
      const elbow=at(mid,-sin(b.a)*s*.341+cos(b.a)*.273,cos(b.a)*s*.341+sin(b.a)*.273,-.513-.12*u);
      shoulders.push(shoulder);elbows.push(elbow);hands.push(hand);grips.push(grip);
    }
    return {watch,nod,turn,head,chest,shoulders,elbows,hands,grips,drum,neck,pull};
  }
  function worker(m,L,b,t,far){
    const p=b.root,a=b.a,j=b.role,f=local(p,a),axis=local(b.axis,b.a),mock=pose(L,b,t);
    const {head,turn,pull,nod,shoulders,elbows,hands,grips,drum,neck}=mock;
    const g=local(head,a+turn),coat=j?'#a33e2f':'#387075',face=j?'#9f5943':'#c77941';
    const curl=j?'#563d4c':'#773d31',tip=j?'#f9b63a':'#94b9a3',apron=j?'#f0ad57':'#e6c692';
    const highlight=j?'#ffd577':'#c8ded0',width=far?6:9;
    const under=f(0,-.141,1.093);
    for(const side of [-1,1]){
      const foot=base(L,f(side*.203,-.157),.231);
      m.ball(...foot,.205,.227,ink,M.flat,3,6);
      rod(m,foot,f(.219*side,0,1.379),.136,shadow,M.cloth,6,.174);
    }
    wheel(m,under,[[.46,0,apron],[.499,.191],[.448,.309,apron],[.412,1.181],[.412,1.344,shadow],
      [.46,1.464,sand],[.462,2.414-nod],[.316,2.946-nod],[.181,3.282-nod,apron]],coat,M.cloth,width,.824);
    rod(m,f(0,-.152,3.393),head,.237,face,M.flat,6,.26);
    const collar=f(0,-.118,4.079-nod);
    wheel(m,collar,[[.262,-.515],[.443,-.294,apron],[.416,-.194],[.303,.113]],tip,M.cloth,8);
    // 窑灰色短围身、纺铜扣、叶脉状翅鞘。翅面夹在双臂后方，不挤占身前的工作台。
    for(let k=0;k<6;k++){
      const i=-1+k/3;
      const cloth=(x,z)=>f(x*.303,-.494+.067*x*x-.077*cos(z),z+.068*abs(x));
      m.quad(cloth(i,1.082),cloth(i+.333,1.082),cloth(i+.333,2.641),cloth(i,2.641),
        tone(apron,.892+.109*sin(k*.889)),M.cloth);
      if(!far)m.quad(cloth(i,1.209),cloth(i+.333,1.209),cloth(i+.333,1.277),cloth(i,1.277),coat,M.cloth);
    }
    for(let i=0;i<2;i++){
      const s=i===0?-1:1;
      const upper=shoulders[i],joint=elbows[i],hand=hands[i];
      sleeves(m,upper,joint,hand,coat,apron,far?5:8);
      m.ball(...upper,.196,.439,coat,M.cloth,3,6);
      m.ball(...hand,.124,.259,face,M.flat,4,8);
      if(!far){
        rod(m,hand,grips[i],.071,face,M.flat,5);
        const q=at(grips[i],-.064*cos(a),-.064*sin(a),.151);
        rod(m,at(hand,0,0,.145),q,.048,sand,M.flat,4,.036);
      }
      wings(m,f,s,t,nod,coat,apron,curl,far);
    }
    // 眼珠包住高光，尖绒帽和双触角跟随头颈。雨粉蛾会不时抬头望门口。
    oval(m,g,0,0,0,.631,.606,1.248,face,far?9:16,far?5:9);
    oval(m,g,0,-.387,-.182,.533,.293,.896,bone,far?7:15,far?4:8);
    const blink=abs(sin(t*.863+j*.968)),eyes=ease((blink-.977)*73);
    for(const s of [-1,1]){
      const height=.352-.31*eyes;
      oval(m,g,s*.235,-.587,.031,.157,.081,height,milk,far?6:10,4);
      oval(m,g,s*.223,-.648,-.019,.116,.058,height*.81,soot,far?6:10,5);
      if(!far&&eyes<.43){
        oval(m,g,s*.218,-.698,-.164,.058,.014,.064,j?rust:glaze,6,3);
        m.ball(...g(s*.224-.027,-.705,.052),.029,.066,'#fff7d6',M.glow,3,5);
      }
      if(!far)oval(m,g,s*.343,-.593,-.279,.078,.019,.044,'#dc8e67',7,3);
      const antenna=g(s*.181,.051,.761),mid=g(s*.382,.013,1.635),bud=g(s*(.622+.043*sin(t*1.687)),j?.068:-.071,1.92+.168*cos(t*1.245));
      poly(m,[antenna,mid,bud],.031,ink,M.flat,5);
      m.ball(...bud,.076,.213,tip,j?M.glow:M.flat,5,8);
      oval(m,g,s*.503,-.217,.254,.142,.159,.644,curl,8,5);
    }
    if(!far){
      rod(m,g(-.061,-.68,-.329),g(0,-.683,-.382),.012,ink,M.flat,4);
      rod(m,g(.068,-.68,-.329),g(0,-.683,-.382),.012,ink,M.flat,4);
    }
    const hat=g(0,.039,.574);
    wheel(m,hat,j?[[.609,0],[.637,.19,apron],[.512,.591],[.379,.687,apron],[.191,1.023],[.019,1.174]]:
      [[.71,0],[.713,.115,apron],[.582,.271],[.5,.574],[.157,.721,highlight],[.041,.747]],j?curl:coat,M.cloth,far?8:14);
    if(!far)m.ball(...g(.393,-.437,.807),.093,.219,highlight,M.glow,4,8);
    // 陶坯跟着两指上提，灯芯被上下搓紧。旋轮上三枚黄铜钉给出缓慢转动的速度参照。
    if(j){
      const base=axis(0,0,0);
      wheel(m,base,[[.308,0],[.319,.414],[.234,.51,clay],[.249,.621,apron]],glaze,M.flat,7);
      poly(m,[axis(0,0,.537),grips[0],grips[1],axis(.128,.023,1.173+.385*pull)],.041,milk,M.cloth,4);
    }else{
      wheel(m,b.axis,[[.238,.006],[.319,.137],[drum,.553*neck],[drum*.721,.784*neck],[.238,neck],[.263,neck+.079],
        [.207,neck+.079,sand],[.181,neck-.123,ink]],clay,M.flat,width);
      for(let k=0;k<3;k++){
        const q=polar(b.axis,t*2.834+k*T/3,.631,.029);
        m.ball(...q,.051,.023,rubbed,M.metal,3,4);
      }
    }
  }
  // 烟脊顺着坡面逐段抬升，低窑膛、装陶口与高烟囱各有自己的截面。
  function stack(m,L,p,height,r,old=false){
    // 拔烟道沿坡增高。伤得最重的是旧窑筒口，檐下有铁箍压住的砖，低处受溅水染暗。
    const z=p[2],h=min(height,L.roof(p[0],p[1])-z-1.978);
    const key=p[0]*1.92+p[1]*.047,angle=key*.047;
    const brick=tint(old?'#69483e':'#984e3e',old?'#8a664e':'#ab7453',.537*seed(key,19));
    const pitch=old?.382:.207,fracture=floor(8*seed(key,23));
    const lip=(i,k)=>old&&k>0?(i===fracture?-.327:i===(fracture+1)%8?-.219:0)+pitch*(seed(i,key)-.487):0;
    // 四角留窄倒棱。高处收束，箍只出现在起台、转折和裂过的砖口。
    const make=(i,w,high,k=0)=>{
      const a=angle+(i>>1)*PI*.5+(i%2?.588:-.588),d=w*r;
      return polar(p,a,d,high+lip(i,k)*k);
    };
    const tie=min(.019,.091/h),course=[[1.066,0,0],[1.036,.095,0],[.962,.148,0],[.94,.148+tie,0,true]],heightRows=max(3,min(9,floor(h*.62)));
    for(let j=1;j<heightRows;j++){
      const f=j/heightRows;
      const k=.148+.65*f;
      if(j===floor(heightRows*.618))course.push([.963-.149*f,k,0],[.952-.149*f,k+tie,0,true]);
      else course.push([.926-.149*f+.034*(seed(j,key)-.59),k,0]);
    }
    course.push([.766,.797,0],[.857,.819,.173],[.859,.854,.277],[.787,.861,.319],[.77,.861+tie,.319,true],
      [.758,.933,.512],[.884,.934,.555],[.878,1,1],[.484,1,1],[.483,.861,0],[0,.861,0]);
    let prev;
    for(let j=0;j<course.length;j++){
      const [w,k,crack,bound]=course[j],verts=Array.from({length:8},(_,i)=>make(i,w,h*k,crack));
      if(j){
        for(let i=0;i<8;i++){
          const n=(i+1)%8;
          if(!w){m.tri(prev[i],prev[n],verts[i],soot,M.stone);continue;}
          if(bound){
            m.quad(prev[i],prev[n],verts[n],verts[i],i%2?strap:tone(copper,.869+.141*seed(key,i)),M.metal);
            continue;
          }
          const grain=seed(i+key,j),mortar=tint(brick,'#bb987b',.196*seed(floor(j/2),i));
          const vapor=j===course.length-1?1:j===course.length-2?.724:.458*ease((k-.747)*3.57);
          const color=tint(tint(mortar,'#50483f',.512*ease((.31-k)*4.75)),soot,vapor);
          m.quad(prev[i],prev[n],verts[n],verts[i],tone(color,.896+.194*grain+.032*(i%2)),M.stone);
        }
      }
      prev=verts;
    }
    if(!old){
      for(let i=0;i<4;i++){
        const a=angle+PI*i/2;
        rod(m,polar(p,a,r*.677,h*.951),polar(p,a,r*.816,h+.586),.047,strap,M.metal);
      }
      wheel(m,at(p,0,0,h+.472),[[.153,.073],[r*1.246,0],[r*1.103,.272],[.117,.991],[.046,1.083,rubbed]],blue,M.metal,8);
      L.hearthData.vents.push([p[0],p[1],p[2]+h+.206,0]);
    }
    const upper=h+(old?.213:1.555);
    coverLimit(L,p,r*1.066,z,z+(old?upper:h));
    if(!old)coverLimit(L,p,r*1.246,z+h,z+upper);
    return upper;
  }
  function chambers(m,L,x,y,j,old=false,n=3){
    const p=ground(L,x,y),a=j*PI/36,f=local(p,a);
    const w=old?3.327:2.646,depth=5.774/n,stone=old?'#856154':'#9d563f',short=old?1:0;
    const mouth=(b,h,w0,rise,x0=0)=>{
      const q=(i,s)=>f(x0+w0*cos(i*PI/13),b-.037,h+rise*sin(i*PI/13)-s);
      for(let k=0;k<13;k++)m.quad(q(k,0),q(k+1,0),f(x0+w0*cos((k+1)*PI/13),b-.037,h-.947),
        f(x0+w0*cos(k*PI/13),b-.037,h-.947),tone(ink,.637),M.rock);
      arch(m,f,x0,b-.243,h,w0,rise,.216,.217,13,old?lime:sand);
      for(let s=-1;s<=1;s+=2){
        slab(m,f,x0+s*w0-.093,b-.22,h-1.268,x0+s*w0+.094,b+.185,h,old?shadow:clay,M.stone);
      }
      if(!old){
        const ember=f(x0,b-.096,h-.12);
        for(let k=0;k<7;k++){
          const x=x0+(.717+w0)*.168*(k-3),z=h-.384+.121*sin(k);
          const pos=f(x,b-.103,z);
          m.ball(...pos,.142,.232,k%2?'#cc5730':'#f87738',M.glow,3,6);
        }
        lamp(L,ember,3.119);
      }
      for(let k=-3;k<=3;k++){
        const u=x0+w0*k*.271,z=h+rise*sqrt(1-.072*k*k);
        rod(m,f(u,b-.139,h-.921),f(u,b-.139,z),.052,blue,M.metal,4);
      }
    };
    for(let q=0;q<n;q++){
      const y=-2.967+q*depth,z=2.926+q*.953;
      const r=3.034+.691*seed(j,q);
      const part=(k,t,e=0)=>{
        const a=k*PI/18,X=w*cos(a);
        return f(X*(1-.019*t),y+t*depth,z+r*sin(a)+.577*t+e);
      };
      for(let k=0;k<18;k++){
        const c=tone(stone,.842+.237*seed(k,q));
        const a=part(k,0),b=part(k+1,0),d=part(k+1,1),e=part(k,1);
        m.quad(a,b,d,e,c,M.rock);
        m.quad(a,b,at(b,0,0,-.321),at(a,0,0,-.321),tone(c,1.138),M.stone);
        m.quad(a,b,base(L,b,-.331),base(L,a,-.331),tone(c,.833),M.stone);
        if(q===n-1)m.quad(e,d,base(L,d,-.31),base(L,e,-.31),tone(c,.761),M.rock);
        const x=part(k,.1,.137),u=part(k+1,.1,.137);
        if(!old||k%6!==0)rod(m,x,u,.068,old?glaze:ink,M.metal,5);
        if(k%3===0&&q===0){
          const x=part(k,-.034,.057),u=part(k+1,-.034,.057);
          m.quad(x,u,at(u,0,0,.328),at(x,0,0,.394),lime,M.rock);
        }
      }
      for(const s of [-1,1]){
        const bk=s>0?0:18;
        const x=part(bk,0),u=part(bk,1);
        m.quad(base(L,x,-.358),base(L,u,-.42),u,x,tone(stone,.88),M.stone);
        const q1=base(L,x,-.611);
        rod(m,q1,at(x,0,0,.141),.238,old?lime:rust,M.stone,7,.19);
        for(let k=0;k<2;k++){
          const y1=y+.184+depth*.334*k,z1=z-1.139;
          slab(m,f,s*w-.121,y1,z1,s*w+.121,y1+.421,z1+.288,ink,M.stone);
        }
      }
      lineBlock(L,f(-w,y+depth*.5,-2.674),f(w,y+depth*.5,-2.674),depth*.621,14.728);
    }
    if(old){
      mouth(-2.967,1.766,.913,2.072,-.836);
      fossil(m,f,1.756,-2.997,3.701,.781,pale,42);
    }else mouth(-2.967,1.611,1.054,1.964);
    for(const s of [-1,0,1]){
      const u=f(s*1.211,1.743,4.181);
      stack(m,L,u,8.317+2.176*(s+1)+.24*sin(s*6.246),.558+.047*s,old);
    }
    for(const s of [-1,1]){
      const b=f(s*(w+.267),-2.643,.065);
      const pair=f(s*(w+.183),-3.533,2.872);
      rod(m,at(b,0,0,4.041),pair,.052,shadow,M.bark,5);
      rod(m,f(s*(w-.464),-2.687,4.098),at(b,0,0,4.041),.063,shadow,M.bark,5);
      if(!old)lantern(m,L,pair,.34,clay,'#ffd678',1.786);
      solid(L,base(L,b,-1),.463,6.915);
    }
    if(old){
      for(let k=0;k<9;k++){
        const p=base(L,f(-2.586+seed(322,k)*5.112,-3.601-.652*seed(k,7)),-.103);
        if(!p)continue;
        hearthCap(m,p,.26+.341*seed(j,k),k*2.391,tint(rust,lichen,seed(k,3)),k%4===0);
      }
    }
  }
  // 仍有气从下方涌出的孔。顺水下倾那侧先结一层薄壳，背坡堆得更高，口沿常有缺片。
  // 明暗沿矿物沟向下流，不为同一圈所有顶点画一条亮线。喷气点和火色跟随同一条孔道。
  function openThroat(m,L,p,r,h,a,t,c){
    const z=p[2],lip=h>4?9:6,n=lip+floor(lip*.5),d=.21*r,angle=a*.31;
    const water=polar(p,angle,d,h+.047);
    const grade=(x,y)=>(L.ground(p[0]-x,p[1]-y)??z)-(L.ground(p[0]+x,p[1]+y)??z);
    const dx=grade(r,0),dy=grade(0,r),flow=hypot(dx,dy)>.047?atan2(dy,dx):a+t*.571;
    const center=at(water,0,0,-.221*h);
    const deposit=tint(c,'#857765',.586),chalk=tint('#bcb2a1','#b4916c',seed(t,88)*.587);
    const rind=.194+.253*seed(t,211),split=.671*a+1.27*t;
    const mineral=.292+.651*seed(t,134),collar=seed(t,77),scour=.927+.071*sin(t*2.191);
    const sample=(j,i,N)=>{
      const u=T*(i+.113*sin(3*T*i/N+split))/N+flow,flute=.53*sin(u*3+t)+.341*cos(2*u+t*.66)+.223*sin(5*u-flow*.94);
      const tide=.5+.5*cos(u-flow+.167),fan=ease((tide-.396)*1.718);
      const ledge=sin(u*3+angle+.176)*.076+.034*cos(u*5+t*1.73);
      const cut=ease(.893*cos(flow-u)+.311*sin(3*u-split)+.184*flute-.158);
      // 岩缘背山的一半有结壳，向坡下的泄水边已豁开。层理连续绕过缺口，不做水平一整箍。
      const rime=.566+.321*sin(u*2+split)+.229*cos(u*3+t+.728)+.141*flute;
      const scab=ease((rime-.369)*1.734)*(.332+.668*collar);
      const cusp=max(.233,min(.568,.279+.126*seed(t,73)+.214*(1.-fan)+ledge-.157*cut));
      const chip=.047*flute-.201*cut*scour+.039*cos(2*u+split);
      const [v,rr]=[[-.202,1.049],[.081,.958],[cusp-.058-.054*scab,.643+.113*fan-.127*scab],
        [cusp,.657+.149*fan+.151*scab-.143*cut],[.612+.067*mineral+.482*ledge-.159*cut,.448+.107*fan+.139*scab-.068*cut],[1.+chip,.314+.137*fan+.132*scab],
        [.956+chip,.217+.039*scab],[.715,.187]][j];
      const k=sat(v),w=r*rr*(.866+.157*flute+.056*cos(u*4+t+j*.812)+.061*scab-.039*cut);
      const x=p[0]+d*cos(angle)*k+w*cos(u),y=p[1]+d*sin(angle)*k+w*sin(u);
      const floor=L.ground(x,y)??z;
      const hi=j===0?min(floor,z)-.461:j===1?min(z+h*.098,mix(floor,z,.53)+.088+.037*flute):z+h*v;
      const q=[x,y,hi],inside=j>5?-1:1;
      q.n=normal(inside*cos(u+.167*sin(u*3)),inside*sin(u),[.019,.424,.073,.342+.399*scab,.318+.14*fan,.691+.336*cut,1.227,-.077][j]);
      const fall=sat(.817*tide+.427*flute-.387)*(.36+.64*k);
      const accretion=sat([0,.139,.245,.383+.357*scab,.127+.227*cut,.387+.247*scab,.311,0][j]*(.76+.282*flute)+fall);
      const base=tint(deposit,'#4a4f4e',.27+.359*(1.-k));
      const channel=ease(.649*cos(u-split)+.419*cos(3*u+angle)+.137*flute+.431*k);
      const cool=tint(base,'#405351',channel*rind*(1.-tide)*(1.-.351*k));
      const shell=tone(tint(j>5?ink:cool,chalk,accretion),.736+.114*flute+.109*sin(3*v+angle));
      // 矿垢上的温差留下阶缘，暖光保留在缺口与内沿。泉柱背面不和流道一样发亮。
      const ledgeColor=tint('#916548','#d5ac77',.177+.612*channel);
      const lipGlow=j===6?.713:j===5?.152+.273*cut:j===3?.052+.213*fan:0;
      const run=sat(.863*cut+.173*flute+.297*fan-.294)*(.487+.513*mineral);
      const oxide=tint(shell,'#93633f',run*.414),cooler=tint(oxide,'#415354',.326*channel*(1.-run));
      q.c=tone(tint(cooler,ledgeColor,lipGlow),[.661,.864,.789,.916+.159*scab,.779,.939,1.172,.617][j]);
      return q;
    };
    let last;
    for(let j=0;j<8;j++){
      const ring=Array.from({length:j<6?n:lip},(_,i)=>sample(j,i,j<6?n:lip));
      if(j){
        let x=0,y=0;
        while(x<last.length||y<ring.length){
          const a=last[x%last.length],b=ring[y%ring.length];
          if((x+1)*ring.length<=(y+1)*last.length){
            const q=last[++x%last.length];
            m.triN(a,q,b,a.n,q.n,b.n,a.c,q.c,b.c,M.rock);
          }else{
            const q=ring[++y%ring.length];
            m.triN(a,q,b,a.n,q.n,b.n,a.c,q.c,b.c,M.rock);
          }
        }
      }
      last=ring;
    }
    for(let i=0;i<lip;i++)m.tri(last[i],last[(i+1)%lip],center,seed(i,t)>.53?'#ffac42':'#f07831',M.glow);
    // 岩层内是地热水，光透过薄壳和开口散射。不能把整个泉柱当成另一盏照明灯。
    lamp(L,water,.322+.298*r+.098*seed(t,28));L.hearthData.vents.push([...water,2]);
  }
  // 石壁的呼吸孔。底部沿实地截足，硬质部分按近径登记阻挡，不把路边全铺成同一组石笋。
  function ventStone(m,L,p,r,h,a,t,c,cap=true){
    const hold=m.sway;m.sway=-993;
    if(!cap){openThroat(m,L,p,r,h,a,t,c);m.sway=hold;return;}
    const raised=h>4,z=p[2],n=raised?9:6;
    const slope=.21*r,angle=a*.31;
    const tall=h>12,organic=raised;
    const warp=.377*sin(t*1.213),heel=t*.453;
    const fall=.131+.643*seed(t,5),veil=seed(t,71),cleft=t*2.213+a;
    const rings=tall?[ [1,-.19],[.863,.096],[.791,.269],[.737,.43],[.617,.548],[.71,.596],
      [.469,.704],[.501,.78],[.398,.838],[.409,.889],[.224,.929] ]:
      [[1,-.39],[.842,.142],[.659-.047*fall,.249+.11*veil],[.786,.326+.128*veil],
        [.636+.105*veil,.538+.126*fall],[.488+.103*fall,.731+.102*veil]];
    const sample=(i,j)=>{
      const [s,b]=rings[j],u=T*(i%n)/n+a;
      const v=u+b*(.198+.133*sin(t*.367))+.062*sin(3*u+heel)*b;
      const tube=sin(3*u+heel)*.571+.327*cos(2*u+a*.193)+.252*sin(5*u+t);
      const d=organic?(.894+.104*tube+.066*sin(j*3.02+u)):(.806+.253*seed(i%n,t));
      // 旧泉柱受水汽和侧流侵蚀。下口沿坡没入，旧水脉只保留半面钙壳，
      // 三株不再等宽直立，顶面斜向缺出一瓣。保留原有落脚和核心半径。
      const shoulder=cos(u-cleft),rift=ease((shoulder-.338)/.619);
      const erode=tall?0:ease((b-.168)*1.922);
      const w=s*r*d*(1.-erode*(.019+.198*rift+.077*fall*max(0,sin(3*u+a))));
      const bend=organic?b*(.991+.882*warp+.427*sin(t-b*5.54)):b;
      const chip=erode*(.021*tube-.013+.059*shoulder-.057*rift+.022*sin(2*u+heel));
      const x=p[0]+slope*cos(angle)*bend+w*cos(v),y=p[1]+slope*sin(angle)*bend+w*sin(v);
      const residue=organic?h*b*(tall?.062*tube+.037*cos(u*.97+heel):.011*tube+.014*cos(u+heel)):0;
      const z0=j?z+h*b+residue+h*chip+.128*r*seed(i%n,t+12)*sin(2.53*j):min(z,L.ground(x,y)??z)-.764;
      const q=[x,y,z0];
      const outward=j===rings.length-1?1.117:j>0?(.417-.186*cos(4.87*b+t)):.126;
      q.n=normal(cos(v+.149*cos(u*4.+b)),sin(v),outward);
      const stripe=(.68+.24*sin(u*3-.2))*sat((s-rings[max(0,j-1)][0]+.067)*4.472);
      const moss=sat((tube*.413+.286*sin(v*2.462+t)+.227)*(.972-b));
      const color=tint(tint(c,shadow,(1-b)*.217),pale,.317*stripe+.078*b);
      const dry=tone(tint(color,'#544d44',.286*moss+.047),.858+.058*tube+.029*sin(4.8*b+u));
      const bleached=tint('#897464','#c7b187',seed(i,t)*.741);
      const drip=sat(.394+.416*shoulder+.097*tube-.227*rift);
      const rind=tint(tint(dry,'#594538',.094+(j===1?.327:0)+.084*rift),bleached,erode*(.131+.412*drip));
      const lip=j===3||j===5?.081+seed(i%n,t+21)*.183+.252*drip:0;
      const marl=tint(rind,'#8a7056',.243*drip+.157*moss);
      q.c=tall?rind:tone(tint(marl,'#c4a887',lip),[.68,.81,.778,1.068,.969,1.041][j]);
      if(!tall&&j&&j<rings.length-1)q[2]=max(q[2],z+.046*r);
      return q;
    };
    const blocks=rings.map((_,j)=>Array.from({length:n},(_,i)=>sample(i,j)));
    // 以相对两边的整块坡向作底，转折处才有锐面。上端缩短时不能反向穿回上一圈。
    for(let j=1;j<blocks.length;j++)for(let i=0;i<n;i++){
      const a=blocks[j][i];
      a[2]=max(a[2],blocks[j-1][i][2]+.014);
    }
    for(let j=1;j<blocks.length;j++)for(let i=0;i<n;i++){
      const a=blocks[j][i],b=blocks[j][(i+n-1)%n],u=blocks[j][(i+1)%n];
      const c=blocks[j-1][i],d=blocks[min(j+1,blocks.length-1)][i];
      const x=u[0]-b[0],y=u[1]-b[1],z=(u[2]-b[2])/K;
      const dx=d[0]-c[0],dy=d[1]-c[1],dz=(d[2]-c[2])/K;
      const slope=normal(y*dz-z*dy,z*dx-x*dz,x*dy-y*dx);
      const crease=.511+.234*seed(i,t);
      a.n=normal(...a.n.map((q,i)=>mix(q,slope[i],crease)));
    }
    for(let j=1;j<blocks.length;j++)for(let i=0;i<n;i++){
      const a=blocks[j-1][i],b=blocks[j-1][(i+1)%n],d=blocks[j][i],f=blocks[j][(i+1)%n];
      if(!tall){
        // 已冷却部分的硬壳一鳞接一鳞，朝向转折随整块石片，不沿三角形对角线切开。
        const x=f[0]-a[0],y=f[1]-a[1],z=(f[2]-a[2])/K;
        const u=d[0]-b[0],v=d[1]-b[1],w=(d[2]-b[2])/K;
        const plate=normal(y*w-z*v,z*u-x*w,x*v-y*u);
        const side=p=>normal(...lerp(p.n,plate,.362));
        const A=side(a),B=side(b),D=side(d),F=side(f);
        m.triN(a,b,f,A,B,F,a.c,b.c,f.c,M.rock);
        m.triN(a,f,d,A,F,D,a.c,f.c,d.c,M.rock);
      }else{
        m.triN(a,b,f,a.n,b.n,f.n,a.c,b.c,f.c,M.rock);
        m.triN(a,f,d,a.n,f.n,d.n,a.c,f.c,d.c,M.rock);
      }
    }
    // 钙质泉柱的旧孔道被沉淀封住。接在同一圈不规则岩唇上，高柱保留数道层痕。
    const lip=blocks.at(-1),q=lip.reduce((q,p)=>at(q,p[0]/n,p[1]/n,p[2]/n),[0,0,.060*r]);
    for(let i=0;i<n;i++){
      const x=lip[i],y=lip[(i+1)%n];
      m.triN(x,y,q,x.n,y.n,[0,0,1],x.c,y.c,tint(c,pale,.196),M.rock);
    }
    m.sway=hold;
  }
  // 排烟道下面的砖座必须接到坡上。上面承窑筒的平石与筒身八角对齐，底下一皮分段入土。
  function stackFoot(m,L,p,r,crown,cold){
    const key=p[0]*1.92+p[1]*.047,angle=key*.047;
    const pale=tint('#928170',cold?'#898077':'#ae7761',seed(key,47)*.427);
    const iron=tint(cold?'#624f4a':'#774d3c',strap,.219);
    const ring=(a,k,b=0)=>Array.from({length:8},(_,i)=>{
      const q=polar(p,angle+(i>>1)*PI*.5+(i%2?.588:-.588),a);
      const z=min(L.ground(...q)??p[2],crown[2]-.831);
      q[2]=mix(z,crown[2],k)+b;
      return q;
    });
    const stone=min(.92*r,.756),cap=max(.593,stone*.935);
    const rows=[[stone,0,-.479],[stone,.126,.043],[stone-.033,.237],[cap-.048,.557],[cap-.024,.573],
      [cap-.043,.821],[cap,.847],[cap,.944],[cap-.024,1],[.361,1]];
    let prev;
    for(let i=0;i<rows.length;i++){
      const next=ring(...rows[i]);
      if(i){
        for(let j=0;j<8;j++){
          const n=(j+1)%8;
          const shade=seed(key+34*i,j),grain=.739+.242*shade+.051*(j%2);
          const c=i<3?tint('#4e4541',pale,.413*shade):i>5?tint('#5c534b',pale,.262+.497*shade):
            i===4?tone(ink,1.069):tint(iron,pale,.223*shade);
          m.quad(prev[j],prev[n],next[n],next[j],tone(c,grain),i===4?M.stone:M.rock);
        }
      }
      prev=next;
    }
  }
  // 热孔之间沿实测下坡方向连起褐色矿痕，露出的唇缘向湿土里埋收。地色改在原地表顶点，
  // 主路和门槛不垫面。地表宽度仅在泉口附近采样，不给整个场景增加着色分支或每帧扫描。
  function skirts(m,L,before,wells,oxidation){
    const bank=new Map(),key=(u,v)=>floor(u/8)*1024+floor(v/8);
    const mark=m.sway,stone='#6c5748',slate='#4b4b46';
    m.sway=-994;
    for(const [p,r,cold,old] of wells.concat(oxidation)){
      const [x,y,z]=p;
      const grade=(u,v)=>(L.ground(x-u,y-v)??z)-(L.ground(x+u,y+v)??z);
      const dx=grade(r,0),dy=grade(0,r),id=x+3.63*y;
      const a=hypot(dx,dy)>.047?atan2(dy,dx):id*.591;
      const scale=old?.811:cold?.671:1.,source={x,y,z,r,cold,old,c:cos(a),s:sin(a),id,scale};
      for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
        const k=key(x+8*i,y+8*j);
        if(!bank.has(k))bank.set(k,[]);
        bank.get(k).push(source);
      }
      // 熄火的沉积柱不长带亮边的新泉唇，只在原坡留下浸润的褐土。
      if(old)continue;
      const ring=[];
      for(let j=0;j<8;j++){
        const u=j*T/8+.073*sin(id+j*.74),b=a+u,lobe=sat(.873*cos(u)+.313*sin(u*2+id));
        const grain=seed(id,j),w=r*(.861+.44*grain+.416*lobe*scale);
        const spot=(radius,d,h)=>{
          const q=polar(p,b+d,radius),level=L.ground(q[0],q[1]);
          if(level==null||L.water(...q)!=null||L.clear(...q)<1.41)return null;
          q[2]=level+h;return q;
        };
        const foot=spot(r*.539,0,.186),lip=spot(w,0,.029+.109*grain);
        const silt=spot(w+.18+.172*grain+.69*lobe*scale,.043*cos(j*2+id),-.178);
        const pale=tint(slate,cold?'#917261':'#c0a480',.153+.39*grain+.262*lobe);
        ring.push(foot&&lip&&silt?{foot,lip,silt,pale}:null);
      }
      for(let j=0;j<8;j++){
        const a=ring[j],b=ring[(j+1)%8];if(!a||!b)continue;
        const c=tint(stone,a.pale,cold?.152:.334),shade=tint(slate,b.pale,.394);
        m.quad(a.foot,a.lip,b.lip,b.foot,a.pale,M.rock);
        m.tri(a.lip,a.silt,b.lip,c,M.rock);
        m.tri(a.silt,b.silt,b.lip,shade,M.rock);
      }
    }
    m.sway=mark;
    const tint0=col('#413733'),tint1=col('#b99a73'),tint2=col('#6c614e'),ash=col('#62504b');
    for(let i=0;i<before;i++){
      if(m.m[i]%32!==M.soil||m.w[i]<262144||m.w[i]>=327680)continue;
      const j=i*3,u=m.p[j],v=m.p[j+1],group=bank.get(key(u,v));
      if(!group)continue;
      let strongest=0,tone0;
      for(const q of group){
        const x=u-q.x,y=v-q.y;
        if(x*x+y*y>45||abs(m.p[j+2]-q.z)>5.931)continue;
        const along=x*q.c+y*q.s,cross=y*q.c-x*q.s;
        const ripple=.472*sin(.984*u+.641*v)+.248*cos(1.467*v-.372*u);
        const slide=sat(along*.38),run=along/(1+.913*slide*q.scale);
        const t=cross+.389*slide*cos(q.id+along*.642);
        const bd=hypot(run,t)+.358*ripple;
        const drop=ease((3.281*q.scale+.218*ripple-bd)*.511),shade=ease((1.763*q.r-bd)*1.027);
        const s=q.old?.431*drop+.536*shade:.596*drop+.331*shade;
        if(s<=strongest)continue;
        const flume=sat(.216+.433*sin(3.133*bd+q.id)+ripple+.375*slide);
        tone0=q.old?tint(tint(ash,tint2,flume),'#30282a',shade):tint(q.cold?ash:tint(tint2,tint1,flume),tint0,shade);
        strongest=s;
      }
      if(!strongest)continue;
      const amount=strongest*ease((L.clear(u,v)-.38)*.679);
      for(let n=0;n<3;n++)m.c[j+n]=mix(m.c[j+n],tone0[n],amount);
    }
  }
  function chimneys(m,L,wells,oxidation){
    // 燃烧室和釉片回收台朝主路。支道尽头的旧炉已经彻底熄火，灰巢长了新的菌伞。
    chambers(m,L,45.11,-26.98,69);
    chambers(m,L,-38.64,-150.36,63,true);
    const stations=[[-53.49,64.64,28,0],[-38.49,8.51,45,1],[-49,100,18,2],[-16.29,31.4,43,3],
      [-20.36,28.49,10,4],[39.82,62.45,19,5],[6.5,-90,0,6],[81.39,-37.81,62,7]];
    for(const [u,v,n,k] of stations){
      const p=ground(L,u,v),a=n*PI/36,f=local(p,a);
      const salt=[1,2,3,6].includes(k),count=k===0?7:5;
      for(let j=0;j<count;j++){
        const x=seed(j+5,k),y=seed(k+401,j),point=f((j-(count-1)*.5)*1.287,y*2.287-.879);
        const q=base(L,point);if(!q)continue;
        const r=.663+.303*x,high=2.719+4.953*y+(j===1?4.086:0);
        if(L.edge(...q)<r+1.034||L.clear(...q)<r+3.571||!avoid(L,q,r+.136))continue;
        const color=salt?tint(stone,lime,x*.57+.399):tint(shadow,stone,x);
        let crown=high+.771;
        if(!salt&&j%2===1){
          const foot=at(q,0,0,high*.411);
          stackFoot(m,L,q,r,foot,k===4);
          wells.push([q,r,true]);
          crown=max(crown,high*.411+stack(m,L,foot,high*.89+4.684,.53,k===4));
        }else ventStone(m,L,q,r,high,a+j,k*17+j,color,salt);
        if(salt)oxidation.push([q,r,true,true]);
        solid(L,q,r*.924,crown);
      }
      if(k===2||k===1){
        const x=f(0,-1.957),back=f(0,-1.183),s=base(L,x),g=local(s,a);
        if(s&&L.clear(...s)>4.393&&avoid(L,s,1.438)&&L.edge(...s)>2.184){
          for(let i=0;i<11;i++){
            const q=t=>[2.161*cos(t),.956+.251*cos(t*3),3.482+3.182*sin(t)];
            const a=i*T/11,b=a+T/11;
            const a0=q(a),b0=q(b),p=g(a0[0],-.123,a0[2]),r=g(b0[0],-.123,b0[2]);
            m.tri(p,r,g(0,-.126,2.316),'#855746',M.rock);
            m.quad(p,r,g(...b0),g(...a0),tone(stone,.762+.313*seed(i,1)),M.rock);
          }
          fossil(m,g,-.092,-.061,3.478,1.422,lime,53);
          const t=base(L,back);
          rod(m,at(t,0,0,-1.53),g(0,.696,3.316),1.434,stone,M.rock,7,1.692);
          solid(L,t,1.692,6.784);
          // 化石瓣横向宽于其后的竖向支石，贴两缘落地；门前净空仍按原来的地面留出。
          for(const side of [-1,1])solid(L,g(side*1.423,.43,.217),.94,6.264);
        }
      }
    }
  }
  // 细粒在潮湿缝隙先变暗，外围长苔，常年溅水的一边重新结浅色矿物薄壳。
  function seep(m,L,p,r,z,id,wet){
    // 湿色从叶根顺着沟缝散开。外圈每一点都埋进实际坡面，避免生成同大的台座。
    const root=base(L,p,.016);
    if(!root||L.edge(...root)<r*1.497+.114)return;
    const n=r<.67?7:8,around=[],high=at(root,0,0,z*.598);
    const shade=wet?'#766645':'#755744',angle=id*2.235,xr=1.119+.13*seed(r,id);
    const stain=tint(shade,wet?wetMoss:ink,.316+.243*seed(id,xr));
    for(let i=0;i<n;i++){
      const a=T*(i+.283*seed(i,r))/n+angle,b=r*(.576+.636*seed(i,id));
      const q=polar(p,a,b*(.611+(xr-.611)*abs(cos(a-angle))));
      const lo=base(L,q,-.112);
      const mid=base(L,lerp(p,q,.713),z*(.069+.143*seed(id,i)));
      const hi=base(L,lerp(p,q,.377),z*(.317+.438*seed(i,id+1)));
      if(!lo||!mid||!hi)return;
      around.push([lo,mid,hi]);
    }
    // 阴面的菌床边缘融入原地表。外地脚、离地厚度和连接顺序不变。
    if(!wet){
      const hold=m.sway;m.sway=-994;
      const tip=tint(stain,lichen,.194);
      const slope=q=>normal(.172*(q[0]-p[0])+.073*cos(q[1]*11.714),.178*(q[1]-p[1])+.099*sin(q[0]*8.123),1);
      for(let j=0;j<n;j++){
        const a=around[j],b=around[(j+1)%n],c=tint(shade,'#826248',.297+.173*seed(j,id)),e=tint(lichen,c,.663+.193*seed(j,id));
        const tri=(u,v,w,x,y,z)=>m.triN(u,v,w,slope(u),slope(v),slope(w),x,y,z,M.rock);
        tri(a[0],b[0],b[1],c,c,e);tri(a[0],b[1],a[1],c,e,e);
        if(r<.96){tri(a[1],b[1],high,e,e,tip);continue;}
        tri(a[1],b[1],b[2],e,e,tip);tri(a[1],b[2],a[2],e,tip,tip);
        tri(a[2],b[2],high,tip,tip,stain);
      }
      m.sway=hold;
      return;
    }
    // 湿苔向泥地渐薄。边缘与顶点同材，同一条坡脊取相同明暗，
    // 远看不会在泉口四周留下整齐的绿色多边形。
    const hold=m.sway;m.sway=-994;
    const slope=q=>normal(.147*(q[0]-p[0])+.081*cos(q[1]*8.611),.142*(q[1]-p[1])+.121*sin(q[0]*6.987),1);
    const tip=tint(stain,wetMoss,.342),silt=tint(shade,'#625a47',.441);
    const edge=around.map((_,j)=>tint(silt,tip,.231+.419*seed(j,id)));
    const tri=(u,v,w,x,y,z)=>m.triN(u,v,w,slope(u),slope(v),slope(w),x,y,z,M.moss);
    for(let j=0;j<n;j++){
      const k=(j+1)%n,a=around[j],b=around[k];
      tri(a[0],b[0],b[1],silt,silt,edge[k]);tri(a[0],b[1],a[1],silt,edge[k],edge[j]);
      if(r<.96){tri(a[1],b[1],high,edge[j],edge[k],tip);continue;}
      tri(a[1],b[1],b[2],edge[j],edge[k],tip);tri(a[1],b[2],a[2],edge[j],tip,tip);
      tri(a[2],b[2],high,tip,tip,stain);
    }
    m.sway=hold;
  }
  function shore(m,L,w,k){
    const pale=tint(lime,milk,.259);
    const u=w.x,v=w.y;
    const point=(a,r)=>[u+w.rx*r*cos(a),v+w.ry*r*sin(a)];
    const wet=(a,r)=>L.water(...point(a,r))!=null;
    function bank(a){
      let r=0,last=-1;
      while(r<1.47){if(wet(a,r))last=r;r+=.09;}
      if(last<.0)return null;
      let f=last,b=last+.091;
      for(let t=0;t<7;t++){
        const c=(f+b)/2;
        if(wet(a,c))f=c;else b=c;
      }
      return f;
    }
    const n=73,rows=[];
    for(let i=0;i<n;i++){
      const a=i*T/n,r=bank(a);
      if(r==null||r<.217){rows.push(null);continue;}
      const x=point(a,r),margin=L.clear(...x);
      if(L.edge(...x)<1.001||!avoid(L,x,.87)||margin<3.239){rows.push(null);continue;}
      const g=base(L,x,.029),outer=max(.107,.64+.519*sin(a*3+k)+.343*cos(a*7)-.237*cos(a*11+.994*k));
      const b=(.264+.319*seed(i,k))*(.327+outer*.832);
      const width=outer*(.796+.471*seed(k*3+1,i));
      const ri=t=>polar(g,a,t*width,0);
      const slab=(t,h)=>{
        const p=ri(t);
        p[2]=max(g[2]+h*b,(L.ground(...p)??g[2])+.036);
        return p;
      };
      const s=ri(-.344),f=ri(-.133);s[2]=w.z-.198;f[2]=w.z+.027*seed(i,11);
      const edge=ri(1.36);
      if(L.edge(...edge)<.097||L.clear(...edge)<2.964){rows.push(null);continue;}
      rows.push([s,f,slab(.018,.061),slab(.144,.211),slab(.249+.194*seed(i,k),.492),slab(.569,.821),
        slab(.681+.223*seed(k,i),.889),slab(1.114,.932),base(L,edge,-.296)]);
    }
    // 温泉积钙沿水线向两侧消退。折回的积层要落回同一片泥底，
    // 泉口两端不可留下悬空的白色断面，转角处才需要加一道弧形折线。
    const pigment=['#433831','#5a695f','#91794f','#a99167','#c9ad84','#a49872','#d5c29d','#ac9971','#75644d'];
    const has=rows.map((p,i)=>{
      const q=rows[(i+1)%n];
      return !!(p&&q&&near(p[0],q[0])<=2.48&&sin(4*i*T/n+1.319*k)+.415*sin(13*i*T/n+k)>=-.581);
    });
    const paint=(row,gain,joint,t)=>{
      const lip=(.867+.119*sin(t*1.193+k*3.18)+.092*cos(5.187*t+k));
      // 薄沉积在窄处应直接没入水下。两行都升到相同高度，会形成横跨整段岸的细杆。
      const span=hypot(row[7][0]-row[2][0],row[7][1]-row[2][1]);
      const weather=ease((span-.058-.066*seed(k,t))/.221);
      const eddy=sin(.941*t+k*1.736)+.757*cos(t*1.441-k*.683);
      const strength=weather*sat(.851+.233*eddy);
      gain*=strength;
      return row.map((p,j)=>{
        // 同一组岸线从入水一侧渐薄，石肩和水底的落点仍在原来两头。
        const beat=sin(1.317*t+.557*j+k)+.81*cos(.391*t-1.731*j);
        const f=sat(.467+.487*gain+.069*beat*gain);
        const a=lerp(row[2],p,gain?f:.507);
        if(j>1&&j<8&&gain>.02){
          const u=sin(t*1.247+.286*j+k*1.241),corner=.056*u*gain*beat;
          a[0]+=corner*cos(t*.472+j*.534);a[1]+=corner*sin(t*.472+.313*j);
        }
        const g=L.ground(...a)??p[2]-.374;
        const sag=ease((j-1.)*.31),crest=sat(.483+.433*beat);
        const lift=p[2]-g,peak=near(p,row[0])<.377?.098:.218;
        a[2]=j===0?min(g-.077,w.z-.241):j===8?g-.176:
          mix(g-.101,g+min(peak,lift)*lip*(.627+.411*crest+.235*sag),gain);
        if(j>0&&j<8&&gain>0)a[2]-=.034*(1.-sag)*gain;
        const wet=sat(.469+.321*sin(k+1.21*t)+.268*cos(k*1.622+t*.613));
        const sx=a[0]-u,sy=a[1]-v,r=max(.1,hypot(sx,sy));
        const d=[-.94,-.83,-.319,-.63,-.339,.03,-.289,.171,.439][j];
        const trace=tint(pigment[j],j<4?'#715e49':j<7?'#847757':'#706753',.212+wet*.343);
        const exposed=sat((a[2]-w.z+.04)*5.147);
        const silt=tint('#4b4938','#756441',.46+.194*beat);
        const oxide=tint(trace,silt,(.143+.543*(1.-gain))*(.411+.589*exposed));
        a.c=tone(oxide,lip*(.763+.244*gain+.114*beat));
        const mud=.313+.126*sin(6*t+.772*j);
        a.n=normal(sx*d/r+mud*cos(t*1.173)*sag,sy*d/r+mud*sin(t*.717)*sag,.798+joint*.114);
        return a;
      });
    };
    const shaded=rows.map((a,i)=>a?paint(a,has[i]&&has[(i+n-1)%n]?1:0,0,i):null);
    const stitch=(a,b)=>{
      const mark=m.sway;m.sway=-994;
      for(let j=1;j<a.length;j++){
        const p=a[j-1],q=b[j-1],s=b[j],t=a[j];
        m.triN(p,t,s,p.n,t.n,s.n,p.c,t.c,s.c,M.rock);
        m.triN(p,s,q,p.n,s.n,q.n,p.c,s.c,q.c,M.rock);
      }
      m.sway=mark;
    };
    for(let i=0;i<n;i++){
      if(!has[i])continue;
      const r=(i+1)%n,p=shaded[i],q=shaded[r],start=!has[(i+n-1)%n],end=!has[r];
      if(start||end||near(p[2],q[2])>1.237){
        const mid=rows[i].map((a,j)=>{
          const z=lerp(a,rows[r][j],.479+.033*cos(k+i*3.187));
          const flare=.017*(.51+.39*cos(k+1.387*i))+.021*seed(i*7+j,k);
          return polar(z,T*(i+.5)/n,-flare,0);
        });
        const arm=paint(mid,start&&end?.717:.936,1,i+.47);
        stitch(p,arm);stitch(arm,q);
      }else stitch(p,q);
      if(p[6][2]>L.ground(...p[6])&&q[6][2]>L.ground(...q[6])&&i%7===0&&L.clear(...p[6])>3.434&&L.clear(...q[6])>3.434){
        const a=i*T/n;
        for(let j=0;j<4;j++){
          const x=lerp(p[6],q[6],.136+j*.184);
          crystal(m,x,a+.206*j,.097+.073*seed(i,j),.163+.617*seed(j,i),j%2?bone:lime);
        }
      }
      if(p[6][2]>L.ground(...p[6])&&q[6][2]>L.ground(...q[6])&&seed(i+1,k)>.69&&L.clear(...p[6])>3.305){
        const pt=lerp(p[6],q[6],.61);
        seep(m,L,pt,.257+.309*seed(k,i),.093,k+i,true);
      }
    }
    for(let j=0;j<4;j++){
      const a=j*2.377+k,x=point(a,.273+.078*j);
      if(L.water(...x)==null||!avoid(L,x,.684))continue;
      const p=[...x,w.z];
      L.hearthData.vents.push([...p,3]);
      if(j<1)lamp(L,p,1.479);
    }
  }
  function chimneyEdges(m,L,count,oxidation){
    // 边坡按自己的可用面数生长。改变一件工位的细节不能删掉沿途石簇或改变通行区域。
    let seamFaces=0;
    const first=count(),used=()=>count()-first-seamFaces;
    const area=L.hearthData,data=L.seg;
    const centerline=(s,x)=>[mix(s.a[0],s.b[0],x),mix(s.a[1],s.b[1],x)];
    const far=(p,r=7.39)=>area.homes.every(d=>near(p,d.p)>r)&&
      [L.start,L.end].every(a=>hypot(p[0]-a.u,p[1]-a.v)>r+4.323);
    const clusters=[];
    for(let i=0;i<1186&&used()<7946;i++){
      const s=data[(i*13+5)%data.length],t=seed(i,6),p=centerline(s,t);
      const side=atan2(s.dy,s.dx)+(i%2?1:-1)*PI*.5,r=mix(s.a[3],s.b[3],t);
      const x=p[0]+cos(side)*r*.774,y=p[1]+sin(side)*r*.774,z=L.ground(x,y);
      if(z==null||L.clear(x,y)<5.48||L.edge(x,y)<2.536||L.water(x,y)!=null)continue;
      const q=[x,y,z];
      if(!far(q)||keptClear(x,y,1.361)||!avoid(L,q,1.983)||clusters.some(c=>near(c,q)<8.674))continue;
      const roof=L.roof(x,y),span=roof-z,seed0=i*71;
      clusters.push(q);
      const high=span>32&&i%4===1,burn=i%5===3;
      const tone0=tint('#844636','#d7a675',seed(9,i));
      if(high){
        const cutoff=min(21.471,span-6.274);
        ventStone(m,L,q,1.493,cutoff,side,i,tone0,true);oxidation.push([q,1.493,true,true]);
        solid(L,q,1.32,cutoff+1.64);
      }else{
        const n=burn?2:3;
        for(let j=0;j<n;j++){
          const dx=j===0?0:j===1?1.215:-1.244,at=polar(q,side+PI*.5,dx);
          const root=base(L,at,-.328);
          if(!root||L.edge(...at)<1.541||L.clear(...at)<4.362)continue;
          const h=(2.351+5.74*seed(i,j))*(j===0?1.298:.63),r=j===0?.971:.663;
          ventStone(m,L,root,r,h,i*.683+j,seed0+j,tone0,!(burn&&j===0));
          if(!burn||j!==0)oxidation.push([root,r,true,true]);
          solid(L,root,r*.827,h+.889);
        }
      }
      // 水沿矿脉往下滴，天花的色泽从接点过渡到湿润的窄口。每一枝的收口封死，
      // 不在顶下悬一排等长刀锥。仍然保持 36 面，不能改变后续的矿脉位置与实体。
      for(let j=0;j<2;j++){
        const b=polar(q,i*2.386+j*2.841,j===0?.73:1.433);
        if(L.edge(...b)<1.553)continue;
        const top=L.roof(...b)+1.733,low=L.ground(...b);
        const size=j===0?1.124:.662,tint0=tint(tone0,'#c5ada2',.32);
        const height=min(top-low-(high?24:11),j===0?13.37:8.661);
        if(height<3.911)continue;
        const seat=L.roof(...b),length=(height-1.732)*(.627+.349*seed(i,j+128));
        const rot=.673*j+i*.736,fold=seed(j+224,i);
        function seg(k,level){
          const s=[.993,.708,.361,.204][level],t=k*T/6+rot+.16*level;
          const d=[0,.182+.11*fold,.664+.126*fold,.917][level];
          const r=size*s*(.68+.173*sin(3.8*t+.698*fold)+.086*seed(k,seed0));
          const p=polar(polar(b,rot,.084*size*d),t,r),roof=L.roof(...p);
          if(roof==null)return;
          p[2]=level===0?roof+.021:min(roof-.03,seat-length*d+size*.137*sin(3*t+.615*level));
          const n=normal(cos(t+.07*sin(t)),sin(t),level===0?-.674:level===3?-.764:-.374);
          const c=tint('#413b41',tint0,[.081,.334,.534,.741][level]);
          return {p,n,c:tone(c,.798+.108*cos(3*t)+.126*seed(k,i+574))};
        }
        const rows=[0,1,2,3].map(l=>Array.from({length:l===3?3:6},(_,k)=>seg(l===3?2*k:k,l)));
        if(rows.some(row=>row.some(p=>!p)))continue;
        const tip=polar(b,rot,size*.089);
        tip[2]=min(L.roof(...tip)-.042,seat-length);
        const sink={p:tip,n:[0,0,-1],c:tint(tint0,lichen,.526)};
        const stamp=(x,y,u)=>m.triN(x.p,y.p,u.p,x.n,y.n,u.n,x.c,y.c,u.c,M.rock);
        for(let h=1;h<4;h++){
          const lower=rows[h],upper=rows[h-1];
          for(let k=0;k<6;k++){
            const p=upper[k],q=upper[(k+1)%6];
            if(h===3){
              const y=lower[k>>1],u=lower[((k>>1)+1)%3];
              if(k%2)stamp(p,q,u);
              else{stamp(p,q,y);stamp(q,u,y);stamp(y,u,sink);}
            }else{
              const x=lower[k],y=lower[(k+1)%6];
              if(h===1)seamFaces+=traceRoof(L,p,q,x,stamp);
              else stamp(p,q,x);
              stamp(q,y,x);
            }
          }
          const pts=upper.concat(lower,h===3?[sink]:[]);
          const r=max(...pts.map(p=>hypot(p.p[0]-b[0],p.p[1]-b[1])));
          const zz=pts.map(q=>q.p[2]);coverLimit(L,b,r,min(...zz),max(...zz));
        }
      }
    }
    // 车辙边缘才有细碎旧陶片，热裂的岩口生橙耳。沿途让出至少两步半的净宽。
    for(let i=0;i<2711&&used()<19718;i++){
      const s=data[(i*7+8)%data.length],t=seed(i,121),p=centerline(s,t);
      const side=atan2(s.dy,s.dx)+(i%2?-1:1)*PI*.5;
      const r=2.785+7.436*(seed(i,91)**1.73),x=p[0]+r*cos(side),y=p[1]+r*sin(side);
      const q=ground(L,x,y);if(!q||L.edge(x,y)<1.464||L.clear(x,y)<2.783||!far(q,6.616)||keptClear(x,y,.871)||!avoid(L,q,.914))continue;
      if(L.water(x,y)!=null)continue;
      const soil=seed(i,72);
      if(soil>.615){
        for(let j=0;j<4;j++){
          const a=side+seed(i,j)*T,b=base(L,polar(q,a,.521*seed(j,i)),-.064);
          if(!b||L.clear(...b)<2.939)continue;
          const s=.116+.218*seed(i+41,j);
          hearthCap(m,b,s,a,tint('#903e2e',sand,seed(i,j)),j===1&&i%3===1);
        }
        if(i%3===1)area.nests.push(q);
      }else{
        for(let j=0;j<4;j++){
          const a=2.398*j+i,r=.687*seed(i+1,j);
          const b=base(L,polar(q,a,r),.013);
          if(!b)continue;
          const c=tint([glaze,rust,clay,shadow][j%4],stone,.517);
          // 边缘碎片向土里俯埋，下端不悬在沟坡的另一侧。
          const u=.079+.097*seed(i,j),p=base(L,polar(b,a,u),.037);
          const x=base(L,polar(b,a+1.959,u*1.197),-.028),y=base(L,polar(b,a-1.642,u),.053);
          if(!p||!x||!y)continue;
          const e=at(y,0,0,-.125),v=at(p,0,0,-.123);
          m.tri(p,x,y,c,M.stone);m.quad(p,y,e,v,tone(c,.761),M.stone);
          m.tri(x,v,p,tone(c,.858),M.stone);
        }
      }
    }
  }
  function rising(m,L,eye,t,e,budget){
    const vents=L.hearthData.vents;
    const list=vents.filter(v=>near(v,eye)<28.13).sort((a,b)=>near(a,eye)-near(b,eye));
    // 真实通风口上方才有气羽。中心至边缘的浓度由顶点连续传入，避免把玻璃板贴到眼前。
    const old=m.sway;
    for(const q of list){
      if(budget()>5472)break;
      const heat=q[3]<2?(e.heat??.69):.62*(e.channel??.61)+.38;
      const steam=q[3]===3,h=steam?4.878:q[3]===0?4.938:4.771;
      const d=near(q,eye);
      if(heat<=.046||d<1.738)continue;
      const n=steam?7:6,wind=sin(q[1]+t*.231)*.39;
      const side=atan2(eye[1]-q[1],eye[0]-q[0])+PI*.5;
      for(let j=0;j<n;j++){
        // 同一股气羽不会因窑火或水压骤增瞬移。供热控制浓淡，离开孔口后
        // 则按该气羽自己的升速消散，只有局部摇曳受风和热量共同影响。
        const s=frac(t*(.199+.074*seed(q[1],j))+j/n+.049*sin(j*3.72+q[1]));
        const a=sin(t*.744+j*2.893+q[0]),drift=sin(t*1.396+j*2.392)*s*(.782+.284*heat);
        const p=at(q,(drift*.35+.133*a+.638*s)*s,.26*a*s-.19*drift+wind*s,s*h+.14);
        const depth=near(p,eye),fade=ease((depth-2.379)*.449)*ease((28.13-d)*.157);
        const opacity=sat(heat*(steam?1.17:.949)*sin(s*PI)*fade);
        if(opacity<.025)continue;
        const r=min(.105*depth,(steam?.937:.673)*(.293+s*.872));
        const c=steam?'#fff1dd':q[3]===2?'#daece3':'#beb4a6';
        const edge=k=>{
          const angle=T*k/9,rho=r*(1+.112*cos(angle*3+2*a)+.048*sin(angle*4+q[0]));
          return polar(p,side,rho*(cos(angle)+.23*a*sin(angle)),rho*K*1.239*sin(angle));
        };
        const zRoof=L.roof(p[0],p[1]);
        if(zRoof==null||zRoof<p[2]+3.817*r)continue;
        m.sway=-997;
        let prev=edge(0);
        for(let i=1;i<=9;i++){
          const next=edge(i);
          m.tri(p,prev,next,c,M.glass);
          m.w[m.w.length-3]=-997-opacity;
          prev=next;
        }
        m.sway=old;
        if(q[3]<2&&j%2===0){
          const s=.029+.013*a;
          m.tri(p,polar(p,side,s,.087),polar(p,side,-s,.136),'#ffb257',M.glow);
        }
      }
    }
    m.sway=old;
  }
  // 毛绒面部、虹膜与眼睑共用转头坐标；椭球沿看向压扁，侧看不再像眼珠飞离面颊。
  function oval(m,f,a,b,c,x,y,z,color,n=8,steps=4){
    const center=f(a,b,c),v=at(f(a+1,b,c),-center[0],-center[1],-center[2]);
    let prior,ns;
    for(let j=0;j<=steps;j++){
      const pts=[],norm=[],q=j*PI/steps,s=sin(q),h=cos(q);
      for(let i=0;i<n;i++){
        const u=s*cos(i*T/n),t=s*sin(i*T/n);
        pts.push(f(a+u*x,b+t*y,c+h*z));norm.push(normal(v[0]*u/x+v[1]*t/y,v[1]*u/x-v[0]*t/y,h*K/z));
      }
      if(j)for(let i=0;i<n;i++){
        const k=(i+1)%n;
        if(j!==1)m.triN(prior[i],prior[k],pts[i],ns[i],ns[k],norm[i],color,color,color,M.flat);
        if(j<steps)m.triN(pts[i],prior[k],pts[k],norm[i],ns[k],norm[k],color,color,color,M.flat);
      }
      prior=pts;ns=norm;
    }
  }
  function sleeves(m,a,b,c,coat,apron,n){
    const center=t=>{
      if(t<=.36)return lerp(a,b,t);
      if(t>=1.55)return lerp(b,c,t-1);
      const u=sat((t-.36)/1.19);
      return lerp(lerp(lerp(a,b,.36),b,u),lerp(b,lerp(b,c,.55),u),u);
    };
    const joints=[[0,.211],[.36,.209],[.753,.189],[1.098,.19],[1.409,.176],[1.504,.187,apron],
      [1.671,.169,apron],[1.719,.173,shadow],[1.803,.145,apron],[1.837,.126,apron],[1.969,.102,clay]];
    let pre,ns;
    for(const [t,r,color=coat] of joints){
      const p=center(t),q=center(t+.01),d=normal(q[0]-p[0],q[1]-p[1],(q[2]-p[2])/K);
      const tangent=normal(d[1],-d[0],0);
      const pts=[],norm=[];
      for(let i=0;i<n;i++){
        const s=sin(T*i/n),c=cos(T*i/n);
        const a=c*tangent[0]-s*tangent[1]*d[2],b=c*tangent[1]+s*tangent[0]*d[2],h=s*(d[0]*tangent[1]-d[1]*tangent[0]);
        pts.push(at(p,a*r,b*r,h*r*K));norm.push([a,b,h]);
      }
      if(pre)for(let i=0;i<n;i++){
        const k=(i+1)%n;
        m.triN(pre[i],pre[k],pts[k],ns[i],ns[k],norm[k],color,color,color,M.cloth);
        m.triN(pre[i],pts[k],pts[i],ns[i],norm[k],norm[i],color,color,color,M.cloth);
      }
      pre=pts;ns=norm;
    }
  }
  function wings(m,f,s,t,nod,coat,apron,curl,far){
    const bud=f(s*.19,.119,3.911-nod);
    const pt=(u,v)=>f(s*(.218+.373*u+.453*v),.201+.473*u+.218*v+.063*sin(t*.824)*u,3.918-2.93*u+.126*v-nod);
    const contour=[[0,0],[.05,.379],[.214,.753],[.411,.9],[.652,.739],[.866,.486],[1,.163],[.941,-.186],[.682,-.418],[.369,-.362],[.08,-.174],[0,0]];
    const shadow=tint(coat,curl,.372);
    const first=pt(.46,.114),tip=pt(.842,.072);
    for(let k=1;k<contour.length;k++){
      const a=pt(...contour[k-1]),b=pt(...contour[k]);
      m.tri(a,b,first,tint(shadow,apron,k%2?.136:.238),M.cloth);
      if(!far)rod(m,a,b,.028,tint(apron,curl,.198),M.cloth,4);
      if(!far&&k%3===0)rod(m,a,lerp(bud,tip,k/15),.014,apron,M.cloth,3);
    }
    rod(m,bud,tip,.023,apron,M.cloth,3);
    if(!far)for(let k=0;k<3;k++)m.ball(...pt(.361+.167*k,.531-.086*k),.054,.161,k===1?apron:curl,M.cloth,3,5);
  }
  function courtyard(m,L,H,f,j){
    const shade=H.cloth;
    // 斑驳的泥灰护面和脚边旧檐瓦，颜色从各家窑釉取一点。器具都落在架、钉、绳上。
    for(const side of [-1,1]){
      const x=side*4.073;
      for(let i=0;i<12;i++){
        const y=-2.877+.489*i,d=.026*seed(i,j),c=tint(wood,H.cap,.31+.471*seed(j,i));
        slab(m,f,min(x,x-.073*side),y,-.827,max(x,x-.073*side),y+.458,1.676+d,c,M.plank);
      }
      for(let k=0;k<2;k++)rod(m,f(x,-2.997,1.847+.218*k),f(x,2.972,1.847+.218*k),.081,k?H.trim:shadow,M.bark,5);
      for(let i=0;i<5;i++){
        const y=-2.64+i*1.244;
        const u=x-.019*side;
        rod(m,f(u,y,2.041),f(u,y,9.831+.517*cos(i)),.073,tint(H.stone,ink,.469),M.stone,5);
        const z=8.313+.347*cos(i);
        const pitch=side<0?.018:-.018;
        m.quad(f(x,y,z+.308),f(x+pitch,y+.581,z+.532),f(x+pitch,y+1.139,z+.27),f(x,y+.581,z),
          tint(H.stone,shade,.279),M.rock);
      }
      const finish=(u,y,z)=>f(side*(4.061-u),y,z);
      for(let k=0;k<3;k++)rod(m,finish(.083,-2.724,7.914-k*.068),finish(.079,2.872,7.894-k*.068),
        .033,k===1?apronBand(j):H.trim,M.cloth,4);
      if(j===0&&side<0){
        // 陶工架。三种坯形的木样、耳形铜环、釉刷。
        slab(m,f,-4.063,-2.464,4.238,-3.917,1.027,6.92,wood);
        for(let k=0;k<7;k++){
          const y=-2.227+.482*k,z=6.47+.073*cos(k);
          rod(m,finish(.017,y,z),finish(.28,y,z),.059,ink,M.metal,5);
          rod(m,finish(.24,y,z+.022),finish(.243,y+.073,z-1.178),.062,sand,M.bark,6);
          if(k%3===2){
            const chain=[];
            for(let t=0;t<=12;t++){
              const b=T*t/12;
              chain.push(finish(.24,.069+y+.13*cos(b),z-1.464+.346*sin(b)));
            }
            poly(m,chain,.032,strap,M.metal,4);
          }else{
            const c=k%3===0?lime:glaze;
            const r=k%3===0?.073:.107;
            rod(m,finish(.24,y+.073,z-.984),finish(.24,y+.073,z-1.279),r,ink,M.flat,6);
            rod(m,finish(.24,y+.073,z-1.267),finish(.24,y+.091,z-1.87),r,c,M.cloth,6,.134);
          }
        }
      }else if(j===1&&side<0||j===0&&side>0){
        // 只挂在靠暖壁的一侧。绳网让纸样、灯花和试釉片避开火口。
        const top=7.486;
        for(let k=0;k<12;k++){
          const y=k*.36-2.567;
          const sag=sin(k*PI/12);
          const a=finish(.171,y,top-sag*.416);
          const b=finish(.171,y+.36,top-sin((k+1)*PI/12)*.416);
          rod(m,a,b,.023,strap,M.metal,4);
          if(k%2!==1)continue;
          const drop=.721+.231*sin(k);
          const c=at(a,0,0,-drop);
          rod(m,a,c,.019,bone,M.cloth,4);
          const flag=(x,d)=>finish(.211+x*.076,y+.128+x*.246,top-sag*.416-drop-d);
          const color=[lagoon,lime,glaze,clay][k%4];
          m.quad(flag(-1,0),flag(1,0),flag(1,1.481),flag(-1,1.586),color,M.cloth);
          m.tri(flag(-1,1.586),flag(1,1.481),flag(0,1.77),color,M.cloth);
          rod(m,flag(-1,.09),flag(1,.09),.046,wood,M.plank,4);
          rod(m,flag(-1,1.34),flag(1,1.34),.026,sand,M.cloth,3);
        }
        for(const y of [-2.567,1.753])rod(m,finish(-.299,y,top),finish(.242,y,top),.061,shadow);
      }else{
        // 菌架和蜡坊各有旧釉盘，盘口压暗，凸纹沿墙生长。
        for(let k=0;k<3;k++){
          const y=-1.827+1.346*k,z=5.548+.406*sin(k+j);
          const d=tint(H.cloth,lime,.34+.16*sin(k));
          rod(m,finish(-.046,y,z),finish(.144,y,z),.667,shadow,M.rock,12);
          const rim=[];
          for(let t=0;t<=18;t++){
            const a=t*T/18;
            const p=(r,u)=>finish(u,y+r*cos(a),z+r*sin(a)*K);
            rim.push(p(.466,.16));
            if(t%3===1)rod(m,p(.052,.189),p(.432,.179),.044,rust,M.flat,4);
          }
          poly(m,rim,.046,d,M.flat,5);
        }
      }
    }
    if(j===0){
      const x=2.916,gate=f(x,-4.958),p=base(L,gate,-.076),z0=p[2]-gate[2];
      const rows=[[.597,0],[.761,.274],[.938,1.074],[.869,2.313],[.944,2.473,sand],[.973,2.681],
        [.876,2.73,lagoon],[.846,2.284,blue]];
      wheel(m,p,rows,glaze,M.flat,14);
      m.cyl(p[0],p[1],p[2]+2.381,p[2]+2.497,.864,.871,lagoon,M.lake,10);
      for(let k=0;k<3;k++)m.cyl(p[0],p[1],p[2]+.44+k*.287,p[2]+.553+k*.287,
        .819+k*.058,.853+k*.058,k===1?copper:strap,M.metal,8,false);
      solid(L,p,.952,3.159);
      const spout=f(x,-4.765,4.951);
      const pipe=[f(3.643,-2.742,10.216),f(3.61,-3.793,9.117),f(3.361,-3.941,5.126),spout];
      poly(m,pipe,.132,clay,M.stone,7);
      for(let k=0;k<3;k++){
        const a=lerp(pipe[1],pipe[2],.14+.311*k),b=f(3.527,-3.083,8.634-1.238*k);
        rod(m,a,b,.074,blue,M.metal,5);
      }
      rod(m,spout,f(x,-4.765,z0+2.486),.034,'#65afa3',M.lake,6,.021);
      const sill=f(-3.634,-4.838),cold=base(L,sill,-.066);
      jar(m,cold,.691,2.42,rust,1,H_angle(j));
      solid(L,cold,.737,2.622);
      for(let k=0;k<9;k++){
        const direction=2.397*k;
        const a=at(cold,0,0,2.079),b=polar(a,direction,.328,1.089);
        const end=polar(b,direction,.357,1.848*seed(k,246));
        poly(m,[a,b,end],.037,wood,M.bark,4);
        rod(m,lerp(b,end,.573),end,.124,k%2?bone:glaze,M.cloth,5,.071);
      }
      for(let t=0;t<3;t++){
        const p=f(-3.491+t*.293,-3.923,6.174+.336*sin(t*2.764));
        rod(m,p,f(-3.491+t*.293,-3.086,6.998),.042,wood,M.bark,5);
        lantern(m,L,p,.293,lagoon,'#efce9d',t===1?2.47:0);
      }
    }else if(j===1){
      // 长篷前没有悬空照明。窄铜链从灯坊檐角垂到两边前柱，下方净空始终在 9 以上。
      const z=11.267;
      for(const s of [-1,1]){
        const rope=[];
        for(let k=0;k<=14;k++){
          const r=k/14;
          const a=f(s*(3.27+.063*sin(T*r)),-6.314+2.913*r,z+2.691*r-.944*sin(PI*r));
          rope.push(a);
          if(k%3!==1)continue;
          const bottom=at(a,0,0,-.653-.327*sin(k));
          rod(m,a,bottom,.023,ink);
          lantern(m,L,bottom,.316+seed(8,k)*.142,k%2?glaze:copper,k%2?'#ffd182':'#ffd6a7',0);
        }
        poly(m,rope,.076,strap,M.metal,4);
        const p=base(L,f(s*3.643,-4.28),-.117);
        jar(m,p,.599,1.474,kilnBlue(s),0,H_angle(j));
        solid(L,p,.674,1.982);
      }
    }else{
      for(let s of [-1,1])for(let k=0;k<10;k++){
        const x=s<0?-3.61+k*.161:3.33+k*.097;
        const b=base(L,f(x,-3.691-.936*seed(k,11)),-.127),r=.227+.386*seed(4,k);
        hearthCap(m,b,r,2.397*k,seed(5,k)>.44?clay:stone,k%3===2);
      }
      for(let k=0;k<13;k++){
        const x=-3.767+.589*k,z=11.881+2.188*sin(k*PI/13);
        const p=f(x,-3.377,z);
        for(let j=0;j<3;j++){
          const a=f(x+.103*j,-3.925-.079*j,z-.482*j);
          rod(m,p,a,.041,lichen,M.moss,4);
          hearthCap(m,a,.312+.194*seed(k,j),k*1.287,j===0?clay:rust,k%4===3);
        }
      }
    }
  }
  const apronBand=j=>j===0?glaze:j===1?rust:lichen;
  const kilnBlue=s=>s>0?blue:glaze;
  // 石拱背承烟管。管节从两侧墩内上翻，远端接口是黑陶，不在谷心凭空终止。
  // 窑桥以厚石垫脚。旧坡面两边高度不同，基石逐边压到地里，上面换成耐热的灰砖承拱。
  function pierStone(m,L,f,x,z1,z2,key,a){
    const face=(r,b)=>[[-b,-r],[b,-r],[r,-b],[r,b],[b,r],[-b,r],[-r,b],[-r,-b]];
    const toe=face(.991,.581).map(([dx,y])=>base(L,f(x+dx,y),-.243));
    for(let j=0;j<8;j++){
      const u=toe[j],v=toe[(j+1)%8];
      let need=0;
      for(let k=1;k<12;k++){
        const q=lerp(u,v,k/12);
        need=max(need,q[2]-h(L,q)+.167);
      }
      if(need>0){u[2]-=need;v[2]-=need;}
    }
    const front=f(x,0);
    L.hearthData.piers.push([front[0],front[1],cos(a),sin(a)]);
    let prior=toe;
    const row=(r,b,dz,c,jitter=.014,light=0)=>{
      const ring=face(r,b).map(([u,v],j)=>f(x+u,v,dz+jitter*(seed(key,j)-.5)));
      for(let j=0;j<8;j++){
        const n=(j+1)%8,face=tone(c,.883+.226*seed(j,key+dz));
        const top=tint(face,bone,light);
        m.tri(prior[j],prior[n],ring[n],face,M.stone);
        m.tri(prior[j],ring[n],ring[j],face,M.stone);
        if(light)for(const k of [12,6,3])for(let i=0;i<3;i++)m.c[m.c.length-k+i]=top[i];
      }
      prior=ring;
    };
    const baseZ=z1-.475;
    const old=m.sway;m.sway=-994;
    row(.963,.536,baseZ-.157,'#544342',.112,.162);
    row(.904,.471,baseZ,'#775f54',.119);
    row(.912,.599,baseZ+.079,'#463536',.027);
    row(.847,.551,z1+.11,'#a17f60',.079,.124);
    row(.928,.532,z1+.167,'#463e40');
    row(.89,.543,z1+.274,'#55716a',.021,.204);
    row(.769,.64,z1+.313,'#745842');
    row(.775,.703,z2+.032,'#804e3e',0,.116);
    row(.763,.728,z2+.085,'#815746',0);
    const cap=f(x,0,z2+.085);
    for(let j=0;j<8;j++)m.tri(prior[j],prior[(j+1)%8],cap,ink,M.stone);
    m.sway=old;
  }
  function flueBridge(m,L,index,t,hue){
    const A=L.main[index-1],B=L.main[index],a=atan2(B[1]-A[1],B[0]-A[0]);
    const p=ground(L,mix(A[0],B[0],t),mix(A[1],B[1],t)),f=local(p,a);
    const piers=[];
    for(const s of [-1,1]){
      let x;
      for(let d=5.128;d<10.271;d+=.271){
        const q=f(d*s,0),g=base(L,q);
        if(!g||L.edge(...g)<2.034||L.water(...g)!=null||L.clear(...g)<4.391)continue;
        if(!avoid(L,g,1.214)||L.hearthData.homes.some(b=>near(g,b.p)<7.161))continue;
        x=s*d;break;
      }
      if(x==null)return;
      piers.push(x);
    }
    const center=(piers[0]+piers[1])*.5,w=(piers[1]-piers[0])*.5-.864;
    let highest=-1e5,low=1e5;
    for(let j=0;j<=20;j++){
      const g=f(mix(piers[0],piers[1],j/20),0);
      highest=max(highest,h(L,g));low=min(low,L.roof(...g));
    }
    if(low-highest<20.7)return;
    const deck=highest-p[2]+9.356,rise=3.189+.387*sin(a),hi=deck+rise+1.669;
    arch(m,f,center,-.467,deck,w,rise,.468,.929,21,hue);
    for(let j=0;j<16;j++){
      const u=mix(-w,w,j/16),v=mix(-w,w,(j+1)/16);
      const top=x=>deck+rise*sqrt(max(0,1-(x/w)**2))+.354;
      block(m,f,center+u,center+v,-.399,.399,top(u),top(v),hi,hi,tone(stone,.832+.085*cos(j)));
    }
    slab(m,f,piers[0],-.587,hi-.086,piers[1],.567,hi+.263,ink,M.bark,tone(wood,.939));
    for(const [i,x] of piers.entries()){
      const s=i===0?-1:1,foot=base(L,f(x,0),-.44),z=foot[2]-p[2];
      const rung=t=>mix(z,hi,t);
      pierStone(m,L,f,x,rung(1/7),rung(2/7),index+i*17,a);
      for(let k=2;k<7;k++){
        const r=k===4?.838:.754+.044*cos(k);
        slab(m,f,x-r,-r,rung(k/7),x+r,r,rung((k+1)/7)+.006,tone(hue,.67+.16*seed(k,88)),M.stone);
        if(k===4)slab(m,f,x-r-.038,-r-.063,rung((k+1)/7),x+r+.032,r+.063,rung((k+1)/7)+.252,glaze,M.flat,sand);
      }
      const arm=f(x+s*.23,-1.002,hi+.979);
      const pipe=f(x+s*.23,-1.002,z+1.73);
      rod(m,arm,pipe,.208,blue,M.metal,8);
      rod(m,pipe,f(x,-.487,z+1.73),.232,blue,M.metal,6);
      rod(m,arm,f(x,0,hi+.967),.217,strap,M.metal,6);
      for(let k=1;k<6;k++){
        const a=.1+k*.141;
        rod(m,lerp(pipe,arm,a),lerp(pipe,arm,a+.029),.248,rust,M.stone,7);
      }
      const c=f(x,-1.188,rung(.49));
      rod(m,c,f(x,-1.067,rung(.582)),.058,ink,M.metal,6);
      rod(m,f(x,-1.067,rung(.582)),f(x,-.632,rung(.621)),.078,ink,M.metal,6);
      lantern(m,L,c,.519,index===2?glaze:clay,'#ffc76a',2.85);
      solid(L,foot,1.129,hi-z+2.12);
    }
    const joints=[];
    for(let j=0;j<=11;j++){
      const x=mix(piers[0],piers[1],j/11),z=hi+.932+.083*cos(j*.447);
      joints.push(f(x,0,z));
      const p=f(x,0,z);
      rod(m,at(p,0,0,-.936),p,.136,blue);
    }
    for(let k=1;k<joints.length;k++){
      const A=joints[k-1],B=joints[k];
      rod(m,A,B,.442,tone(rust,.811+.16*seed(index,k)),M.stone,9);
      rod(m,lerp(A,B,.894),B,.544,k%3?strap:saltCopper,M.metal,9);
    }
    const cap=f(center,0,hi+1.262);
    stack(m,L,cap,2.629,.378);
    // 悬吊水垢片。只在两端出现，拱顶保留向前眺望的宽阔洞口。
    for(const s of [-1,1])for(let j=0;j<5;j++){
      const x=center+w*s*(.927-j*.108),z=deck+rise*sqrt(1-((x-center)/w)**2);
      const hang=1.288+.595*sin(j*1.799);
      const hook=f(x,-.35,z+.491),bottom=f(x,-.46,z-hang);
      rod(m,hook,bottom,.023,shadow,M.metal,4);
      for(let k=0;k<2;k++){
        const p=lerp(hook,bottom,.73+.27*k);
        crystal(m,p,a*.226+j,.112+.069*seed(k,j),.519,j%3?lagoon:bone);
      }
    }
    L.hearthData.routes.push({index,p,piers,deck,hi,a,rise});
  }
  // 镜头可从桥下看见远处。限界只随石拱弯曲，桥墩之间不设落地的整片阻挡。
  // 最后再登记，不能让选房址的平面间距把桥下的器物也挖掉。
  function bridgeCaps(L){
    for(const {p,piers,deck,hi,a,rise} of L.hearthData.routes){
      const f=local(p,a),mid=(piers[0]+piers[1])*.5,w=(piers[1]-piers[0])*.5-.864;
      const n=Math.ceil((piers[1]-piers[0])/.681);
      for(let i=0;i<n;i++){
        const x=mix(piers[0],piers[1],(i+.5)/n),r=(abs(x-mid)+.369)/w;
        const z=deck+rise*sqrt(max(0,1-r*r))-.141;
        coverLimit(L,f(x,0),.711,p[2]+z,p[2]+hi+2.414);
      }
      coverLimit(L,f(mid,0),.441,p[2]+hi+1.619,p[2]+hi+4.112);
    }
  }
  // 泉水沉积成向低处翻卷的石帘和浅洼。按实际水边放置，留足弯路、房前和工作面的净空。
  function petrified(m,L,w,k){
    // 地下热水结在烧蚀的岩肩上。各处坡向不同，泉华会偏向低处层叠，干口塌陷，不能是同一排烟囱。
    const origin=[1.77,-.875,3.867,.234,2.378,1.18][k],crests=[];
    for(let i=0;i<48;i++){
      const a=origin+(i%2?-1:1)*.147*((i+1)>>1),q=[w.x+w.rx*1.048*cos(a),w.y+w.ry*1.048*sin(a),w.z];
      const floor=base(L,q);
      if(!floor||L.clear(...q)<4.663||L.edge(...q)<1.877||!avoid(L,q,1.334))continue;
      if(L.hearthData.homes.some(x=>near(x.p,q)<6.83)||crests.some(x=>near(x,q)<1.645))continue;
      const r=.784+.327*seed(i,k),rich=seed(k+9,i),b=atan2(w.y-q[1],w.x-q[0]);
      // 一组泉华共用一道裂隙。中央受压处有活水，侧瓣只留侵蚀后的矮披肩。
      const main=!crests.length;
      const raised=main?(k===4?1.516:1):k===4?.134:.221+.423*seed(k,i+33);
      const runoff=k===4||k===1||k===0?main:k===3||i%3===1;
      const high=(.681+2.433*rich**1.567)*raised,top=max(w.z+.079,floor[2])+(main?.401:.071)+high;
      let landing;
      if(runoff)for(let j=0;j<30;j++){
        const e=polar(q,b,r*(1.161+j*.091));
        if(L.ground(...e)==null||L.clear(...e)<2.731)break;
        if(L.water(...e)!=null&&L.ground(...e)<w.z-.087){landing=e;break;}
      }
      const t=i+k*113,boil=!!landing,wet=boil?'#9ac4ab':'#817361';
      const lichen=tint('#556451','#7f794e',seed(i,77));
      const chalk=tint('#deb577','#e5dfad',seed(t,7));
      const c=tint('#a46135','#987349',seed(k,i));
      const stain=tint('#433c3d','#675145',seed(k+5,i));
      const prior=m.sway;m.sway=-993;
      const N=main?18:11,points=[],layers=rich<.317?
        [[1.142,0],[1.012,.396],[.843,.514],[.954,.674],[.719,.801],[.727,.963],[.416,1]]:
        [[1.122,0],[.852,.236],[.929,.338],[.782,.418],[.694,.544],[.816,.636],[.721,.696],[.427,.823],[.548,.951],[.349,1]];
      const n=layers.length-1;
      let throat=1.186*r;
      for(let j=0;j<=n;j++){
        const [width,h]=layers[j],ring=[];
        for(let g=0;g<N;g++){
          const phi=T*g/N,theta=b+phi;
          const eddy=sin(3*phi+t*5.53+.52*h)+.561*cos(5*phi+t*.711+h);
          const bias=sin(phi)*(t%3===1?.196:-.139)+.066*sin(2.*phi+t*.51);
          const bed=sin(2.*phi+t*1.344)+.738*cos(6.*phi-t*.782)+.244*sin(9*phi-j*.484);
          const gutter=boil&&g===0;
          const apron=width*(.958+.139*sin(.861*t+phi)*sin(h*PI));
          const radial=gutter?(main?width:.619*width+.361-.066*h)*r*(.957+.119*eddy+bias):
            (main?apron:.618*apron+.361-.066*h)*r*(.969+.091*eddy+.823*bias);
          const v=polar(q,theta,radial);
          const rim=g===0?1:g===1||g===N-1?.284:0;
          if(j!==0){
            v[0]+=r*h*(.113*cos(b)+.194*sin(b)*sin(t));
            v[1]+=r*h*(.113*sin(b)-.194*cos(b)*sin(t));
          }
          const lift=h+(gutter?.072*bed+.119*bias:.057*bed+.127*bias)*sin(h*PI);
          v[2]=mix(floor[2]-.631,top,lift)+r*h*((main?.059:.108)*bed-.147*rim*boil);
          if(!j)v[2]=min(v[2],(L.ground(...v)??floor[2])-.241);
          const ash=tint(stain,c,sat(.021+.608*h+.117*eddy));
          const coat=j===n?tint(chalk,wet,.351+.321*rim):j>=2&&width>layers[j-1][0]?
            tint(c,tint(lichen,chalk,.19+.774*h),sat(.379+.189*bed+.581*rim*boil)):ash;
          const a=normal(cos(theta),sin(theta),j===n?1.96:width>layers[max(0,j-1)][0]?-.36:.712);
          ring.push({p:v,n:a,c:tone(coat,.921+.069*bed+.051*eddy)});
        }
        if(boil){
          // 温泉在钙壳上冲出一条弯槽。旧口留下来的管脊把水盖住了半截。
          // 槽床上方的水线和槽床共用同一排顶点，远近两种水舌宽度都贴得到。
          const lip=ring[0].p,reach=(lip[0]-q[0])*cos(b)+(lip[1]-q[1])*sin(b);
          throat=min(throat-.011*r,mix(reach,r*(1.026-.536*h),.573)+(j===1?.038*r:0));
          const bend=r*h*(.066*sin(5.6*h+t)-.126*sin(t));
          const side=r*min(.202,.173+.048*sin(.714*t+.887*j));
          const run=polar(polar(q,b,throat),b+PI/2,bend);
          run[2]=lip[2];
          if(j>0){
            // 下游冲积扇和旧台阶会在出水沿一侧高出槽面，取整朝向上最高的湿石口。
            for(const f of [-1,0,1]){
              const u=polar(polar(run,b+PI/2,f*side),b,.017);
              run[2]=max(run[2],(L.ground(...u)??floor[2])+.034);
            }
            if(j>1)run[2]=max(run[2],points[j-1][0].p[2]+.022);
          }
          for(const [g,f] of [[N-1,-1],[0,0],[1,1]]){
            const p=polar(run,b+PI/2,f*side);
            if(j===0)p[2]=min(run[2],(L.ground(...p)??floor[2])-.291);
            ring[g].p=p;
            const ramp=j===n?1.523:.221+.516*(1.-h);
            ring[g].n=normal(cos(b-.194*f),sin(b-.194*f),ramp);
            const slipped=tint('#655641','#8b8f75',.216+.297*h+.117*cos(k+2.199*j));
            ring[g].c=tint(ring[g].c,slipped,g?.404:.736);
          }
        }
        points.push(ring);
      }
      // 旧层按表格给每道凸棱同一个高光。改取相邻矿瓣的实际坡度，只有溢水槽保持
      // 原来精确的端点和法线。出水口两侧的白色钙皮随抬升的肩部变薄。
      for(let j=0;j<=n;j++)for(let e=0;e<N;e++){
        if(boil&&(e===0||e===N-1||e===1))continue;
        const x=points[j][e],j0=max(0,j-1),j1=min(n,j+1);
        const a=points[j][(e+N-1)%N].p,z=points[j][(e+1)%N].p;
        const u=points[j0][e].p,v=points[j1][e].p;
        const dx=z[0]-a[0],dy=z[1]-a[1],dz=(z[2]-a[2])/K;
        const sx=v[0]-u[0],sy=v[1]-u[1],sz=(v[2]-u[2])/K;
        const slope=normal(dy*sz-dz*sy,dz*sx-dx*sz,dx*sy-dy*sx);
        const s=x.n[0]*slope[0]+x.n[1]*slope[1]>.067?.782:.343;
        x.n=normal(...x.n.map((q,i)=>mix(q,slope[i],s)));
        const angle=T*e/N;
        const line=ease((cos(angle+.374*sin(3*angle+t))+.641)*.673);
        const ochre=tint('#83563c','#c8915f',line),pale=tint('#7d715c','#c3af88',line);
        const band=seed(e+j,3*k);
        x.c=tint(x.c,x.n[2]>.453?pale:ochre,.131+.269*line+.166*band);
      }
      for(let j=1;j<=n;j++){
        const ring=points[j];
        for(let e=0;e<N;e++){
          const f=(e+1)%N,d=points[j-1][e],a=points[j-1][f],b=ring[f],u=ring[e];
          m.triN(d.p,a.p,b.p,d.n,a.n,b.n,d.c,a.c,b.c,M.rock);
          m.triN(d.p,b.p,u.p,d.n,b.n,u.n,d.c,b.c,u.c,M.rock);
        }
      }
      const summit=points[n],center=summit.reduce((q,p)=>at(q,p.p[0]/N,p.p[1]/N,0),[0,0,top-.298]);
      if(boil)center[2]=summit[0].p[2]+.023;
      for(let g=0;g<N;g++){
        m.tri(center,summit[g].p,summit[(g+1)%N].p,boil?tint(wet,blue,.226):stain,boil?M.lake:M.rock);
      }
      const anchors=[];
      let impact;
      if(boil){
        const pair=(j,x)=>[N-1,1].map(g=>{
          const f=points[j],p=lerp(f[0].p,f[g].p,x);
          return polar(p,b,.017,0);
        });
        const exit=[...landing];exit[2]=w.z+.019;
        anchors.push(pair(n,.964));
        // 水舌逐层伏在同一组实面上。越过唇口后水束微收，没入本池的真水面。
        for(let j=n-1;j>=0;j--){
          const row=j===0?[polar(exit,b+PI/2,-.164*r),polar(exit,b+PI/2,.144*r)]:
            pair(j,.819+.164*seed(t,j));
          // 同一组剖线用于落水、气泡和水量试验，孔眼堵住时不留亮青色的固定水条。
          if(!j){
            // 岸边落差大时水束先越过唇口，再沿贴地的沟槽入水，不能留一条笔直的悬空斜线。
            const start=anchors.at(-1),steps=min(13,max(3,Math.ceil(near(start[0],row[0])/.257)));
            for(let c=1;c<steps;c++){
              const u=c/steps,d=r*(.078+.137*sin(4.24*u+t)+.071*sin(10.673*u-t))*sin(PI*u);
              const v=row.map((p,k)=>{
                const a=polar(lerp(start[k],p,u),b+PI/2,d);
                const z=max(w.z+.028,(L.ground(...a)??w.z)+.052);
                // 落差大时水沿壳壁下落，碰到坡面的旧沉积线才转为漫流。
                const steep=sat((start[k][2]-w.z-.375)*.716);
                a[2]=max(z,mix(start[k][2],w.z+.013,min(1.,u*(.391+1.696*steep+1.96*u))));
                return a;
              });
              anchors.push(v);
            }
          }
          anchors.push(row);
        }
        const mark=anchors.findIndex((pair,j)=>j>=n&&pair.some(p=>p[2]-(L.ground(...p)??w.z)<.079));
        if(mark>0&&n<anchors.length-3){
          impact=mark;
          // 槽底从水落地的位置延伸到水下。薄薄的矿盐随坡弯转，两侧褪回原土。
          let old;
          m.sway=-995;
          for(let j=mark-1;j<anchors.length;j++){
            const [a,c]=anchors[j],p=lerp(a,c,.5),s=atan2(c[1]-a[1],c[0]-a[0]);
            const strip=[],edge=j-mark+1,tip=anchors.length-1-j;
            const attenuate=sat(min(edge,tip)*.718);
            for(const f of [-1,-.538,0,.546,1]){
              const warp=seed(j+13*f,i+k),u=polar(p,s,f*r*(.243+.187*warp));
              const z=L.ground(...u);if(z==null)break;
              // 三个顶点通道分别是距沟心、两端渐隐和盐迹深浅。保留坡地原纹，不画一道深色石板。
              const col=[abs(f),attenuate,warp];
              u[2]=z+.011+.004*warp;
              const q0=L.ground(u[0]-.066,u[1])??z,q1=L.ground(u[0]+.066,u[1])??z;
              const v0=L.ground(u[0],u[1]-.066)??z,v1=L.ground(u[0],u[1]+.066)??z;
              strip.push({p:u,c:col,n:normal(q0-q1,v0-v1,.132*K)});
            }
            if(strip.length<5)break;
            const patch=(x,y,z)=>m.triN(x.p,y.p,z.p,x.n,y.n,z.n,x.c,y.c,z.c,M.lake);
            if(old)for(let h=1;h<strip.length;h++){
              patch(old[h-1],strip[h-1],strip[h]);patch(old[h-1],strip[h],old[h]);
            }
            old=strip;
          }
          m.sway=-993;
        }
        L.hearthData.vents.push([...center,3]);
      }
      m.sway=prior;
      L.hearthData.crusts.push({k,q,landing,center,high,anchors,impact});
      solid(L,floor,r,top-floor[2]+.17);
      crests.push(q);
      if(crests.length>=[2,2,2,1,3,2][k])break;
    }
  }
  // 泉街的歇山工棚。沿着同一条坡顺势支柱，地面高的那头只需石础，
  // 另一头留长脚、箍铜片防潮。地面不填成平台，行人从屋檐下继续走原路。
  const charcoal='#3e474b',flax='#e9c49d',indigo='#325969',reed='#97a578';
  const street=[
    // 岩壁坐标、面向街心、分工、瓦、帘、变体
    [-70.54,54.2,306,'pack','#40505a','#985642',2],
    [-42.84,63.35,256.99,'bisque','#37494c','#427076',6],
    [16.87,23.63,249.15,'vat','#41615e','#bb6f45',1],
    [30.52,-2.84,30.07,'pack','#774a40','#496566',3],
    [30.88,-41.81,141.36,'vat','#464851','#bc7748',0],
    [-12.22,-77.60,8.13,'bisque','#6f4a42','#386a64',4],
    [-34.18,-100.99,-87.61,'pack','#424554','#9d5f42',5]
  ];
  // 工棚和有人居住的窑室先留出过堂及门前余量。热蚀矿脉、陶片和火山菌都得绕开。
  const keptClear=(x,y,margin=0)=>street.some(a=>hypot(x-a[0],y-a[1])<4.44+margin)||
    homes.some(a=>hypot(x-a.at[0],y-a.at[1])<7.64+margin);
  // 沿脊向两端抬，瓦片的上端压在上一行之下。前后不等深，檐底能看见灰木的椽子。
  function kilnRoof(m,f,top,shade,v){
    const pitch=2.725+.275*(v%3),w=4.41-.143*(v%3);
    const eave=(x,y,d=0)=>{
      const sy=y<0?-1:1,b=abs(y),q=x*(w-.811*(1-b)**3);
      return f(q,sy*b*(sy>0?2.024:1.728)-.119,top+pitch*(1-b)**1.417+.913*abs(x)**4*b*b+d);
    };
    for(const s of [-1,1]){
      for(let j=0;j<5;j++){
        const c=j/5,d=(j+1)/5;
        for(let k=-6;k<6;k++){
          const X=k/6,Y=(k+1)/6;
          const A=eave(X,s*c),B=eave(Y,s*c),C=eave(Y,s*d),D=eave(X,s*d);
          const col=tone(tint(shade,glaze,seed(j+1,k+v)*.133),.758+.224*seed(k+v,j-s));
          m.quad(A,B,C,D,col,M.tile);
          m.quad(D,C,at(C,0,0,-.143),at(D,0,0,-.143),j===4?ink:tone(col,.659),M.flat);
          m.quad(...[A,D,C,B].map(p=>at(p,0,0,-.17)),tone(wood,.663),M.plank);
          if(k===-6||k===5){
            const x=k===5?1:-1,u=eave(x,s*c,-.198),v=eave(x,s*d,-.198);
            rod(m,u,v,.095,x<0?ink:shadow,M.bark,5);
            m.quad(eave(x,s*c),eave(x,s*d),v,u,tint(strap,saltCopper,.28),M.metal);
          }
        }
      }
      for(let k=-6;k<=6;k+=2){
        const X=k/6;
        for(let j=0;j<5;j++){
          rod(m,eave(X,s*j/5,.031),eave(X,s*(j+1)/5,.031),.043,tone(shade,1.286),M.flat,4);
        }
        const foot=eave(X,s,-.251),u=eave(X,s*.6,-.238);
        rod(m,u,foot,.084,wood,M.bark,4);
      }
      const left=eave(-1,s,.026),right=eave(1,s,.026);
      for(const [p,side] of [[left,-1],[right,1]]){
        const up=f(side*(w+.243),s*(s>0?2.076:1.763)-.119,top+1.284);
        rod(m,p,up,.125,shade,M.flat,5,.068);
        rod(m,up,at(up,0,0,.294),.072,copper,M.metal,5,.021);
      }
    }
    const a0=eave(-1,0,.037),a1=eave(1,0,.037);
    rod(m,a0,a1,.147,tint(shade,glaze,.231),M.rock,7);
    for(const end of [a0,a1]){
      wheel(m,end,[[.19,-.21],[.25,.19],[.148,.51],[.164,.759,copper],[.047,.938]],shade,M.flat,7);
    }
    const back=f(-3.364,0,top-.283),front=f(3.364,0,top-.283);
    rod(m,back,front,.171,wood,M.plank,6);
    for(const x of [-3.353,0,3.353]){
      for(const s of [-1,1]){
        const p=f(x,s*1.451,top-.286),q=f(x,-.117,top+pitch-.336);
        rod(m,p,q,.151,wood,M.plank,4);
      }
      rod(m,f(x,-1.426,top-.284),f(x,1.574,top-.284),.121,ink,M.plank,4);
    }
  }
  // 帘并不平贴门楣。麻布压出卷边、缝色和缺角，从行路的方向可看到后面正在晾的土坯。
  function kilnCloth(m,f,x0,y0,z0,w,col,v){
    const length=.927+.296*(v%4);
    const p=(i,j,d=0)=>{
      const k=i/12,drop=(length+.091*sin(i*.665))*(1-.041*cos(i*.791+v));
      return f(x0+w*k,y0+.073*sin(k*T*2.125+v)+.038*sin(k*T*5+1)-.047*j+d,z0-drop*j);
    };
    for(let i=0;i<12;i++){
      const light=.901+.096*sin(i*.97+v);
      for(const [a,b,c] of [[0,.137,flax],[.137,.729,col],[.729,.792,tint(flax,col,.3)],[.792,1,col]]){
        m.quad(p(i,a),p(i+1,a),p(i+1,b),p(i,b),tone(c,light),M.cloth);
      }
      if(i%2===0)rod(m,p(i,0),f(x0+w*i/12,y0,z0+.301),.034,flax,M.bark,4);
    }
    const c=tint(col,milk,.806);
    for(let k=0;k<4;k++){
      const i=3*k;
      for(const j of [i+1,i+2]){
        const d=j===i+1?-.819:.819;
        m.tri(p(j,.259,.023),p(j+d,.47,.023),p(j,.64,.023),c,M.flat);
      }
      m.quad(p(i+1,.259,.023),p(i+2,.259,.023),p(i+2,.64,.023),p(i+1,.64,.023),c,M.flat);
    }
  }
  // 低坡一侧会多露出一截石础。下沿逐角埋进路面，榫座保持水平，台面与承重柱不会随地势倾斜。
  function footing(m,L,toe,x,v){
    const mark=m.p.length,grain=seed(x+31,v+9);
    const rock=tint('#483934','#716456',grain),salt=tint(rock,lime,.206+.178*grain);
    wheel(m,toe,[[.421,-.16],[.408,.312],[.395,.583,rock],[.369,.839,salt],
      [.306,1.274,rock],[.189,1.274,salt]],
      tone(rock,.627),M.stone,6);
    for(let i=mark;i<m.p.length;i+=3){
      const p=m.p,d=p[i+2]-toe[2],dx=p[i]-toe[0],dy=p[i+1]-toe[1];
      const z=L.ground(p[i],p[i+1]),step=z-toe[2]-.373;
      if(d<.1)p[i+2]=z-.241;
      else if(d<.5)p[i+2]=z+.051;
      else if(d<.72)p[i+2]+=step*.828;
      else if(d<.99)p[i+2]+=step*.367;
      const wear=.84+.114*cos(7.81*dx-4.317*dy+grain*8.5)+.167*ease(d-.4);
      for(let j=i;j<i+3;j++)m.c[j]*=wear;
    }
  }
  function porch(m,L,spec){
    const [x,y,deg,job,shade,cloth,v]=spec;
    const p=ground(L,x,y),a=deg*PI/180,f=local(p,a);
    const foot=(x,y)=>h(L,f(x,y))-p[2];
    let highest=-1e4,low=1e5;
    for(const x of [-3.643,0,3.643])for(const y of [-1.42,0,1.368]){
      highest=max(highest,foot(x,y));low=min(low,foot(x,y));
    }
    const top=highest+9.897+.237*(v%3),back=job==='vat'?-1.15:-1.187;
    for(const x of [-3.563,3.563])for(const y of [back,1.284]){
      const floor=foot(x,y),baseZ=floor+.884,dx=x>0?-1:1;
      const toe=f(x,y,floor-.373);
      solid(L,toe,.369,top-floor+.393);
      footing(m,L,toe,x,v);
      rod(m,f(x,y,baseZ),f(x,y,top-.137),.207,wood,M.plank,7,.164);
      for(const z of [baseZ+.238,baseZ+.49,top-.882]){
        rod(m,f(x,y,z),f(x,y,z+.119),z>top-1?.201:.219,z>top-1?ink:z<baseZ+.31?saltCopper:strap,M.metal,7);
      }
      rod(m,f(x,y,top-1.496),f(x+dx*.876,y,top-.334),.096,shadow,M.bark,5);
      rod(m,f(x,y,top-1.368),f(x,y*.157,top-.363),.114,wood,M.bark,5);
    }
    for(const y of [back,1.284])slab(m,f,-3.968,y-.127,top-.601,3.968,y+.127,top-.224,shadow,M.plank,glaze);
    if(job==='vat'||v===3||v===5)coolingRoof(m,f,top,cloth,v);
    else kilnRoof(m,f,top,shade,v);
    kilnWall(m,L,f,top,low,job,v,cloth);
    // 晾坯的台板按石脚各自找平。两个台面顺着坡错开，朝街的一侧和两端直接通行。
    const floorX=(x,y,d)=>f(x,y,foot(x,y)+d);
    for(let side of [-1,1]){
      const u=1.753*side,h=max(foot(u-1.326,-.67),foot(u+1.326,-.67))+2.341;
      const y=-.884;
      const travel=job==='vat'?(side===1):job==='pack'?(v===2?side===1:side===-1):false;
      const fe=travel?2.018:0,H=h+fe;
      lineBlock(L,f(u-1.472,y,low-.525),f(u+1.472,y,low-.525),.721,H-low+.956);
      for(const x of [u-1.394,u+1.394]){
        for(const s of [-1,1]){
          const yy=y+.418*s,root=foot(x,yy);
          rod(m,f(x,yy,root-.241),f(x,yy,h),.126,shadow,M.bark,4);
          rod(m,f(x,yy,root+.367),f(x,yy,root+.531),.153,blue,M.metal,6);
        }
        rod(m,f(x,y-.524,h-.424),f(x,y+.524,h-.424),.112,wood,M.bark,5);
      }
      const oldMat=m.sway;m.sway=-994;
      slab(m,f,u-1.621,y-.541,h-.337,u+1.621,y+.558,h,wood,M.plank);
      m.sway=oldMat;
      if(travel){
        m.sway=-994;
        for(let i=0;i<3;i++){
          const x=u+(i-1)*.961,w=.419+.037*sin(i),h0=h+1.721+.413*seed(i,v);
          slab(m,f,x-w,y-.399,h,x+w,y+.395,h0,tint(wood,sand,seed(i,v)*.625),M.plank);
          for(const dh of [.173,h0-h-.208])slab(m,f,x-w-.018,y-.411,h+dh,x+w+.018,y+.411,h+dh+.116,indigo,M.flat);
          for(const dx of [-.251,.251]){
            // 扁麻带从箱底绕到背面。顶端共用折角，不在旧箱盖上并排露出两道空管。
            const cx=x+dx+.009*sin((v+i)+dx*11),stream=[];
            const bottom=h-.006;
            for(const [d,z,q]of [[.399,bottom,.01],[.421,h0-.052,.017],
                [.413,h0+.019,.016],[.351,h0+.029,.018],
                [-.357,h0+.023,.013],[-.416,h0-.023,.017],[-.406,bottom,.012]]){
              const bent=z>h0;
              stream.push([f(cx-.036,y+d,z),f(cx,y+d+(bent?0:q*(d<0?-1:1)),z+(bent?q:0)),f(cx+.039,y+d,z)]);
            }
            for(let k=1;k<stream.length;k++){
              const lo=stream[k-1],hi=stream[k];
              for(let j=0;j<2;j++)
                m.quad(lo[j],hi[j],hi[j+1],lo[j+1],j===0?flax:tint(flax,shadow,.169),M.cloth);
            }
          }
          packRope(m,f,x,y,h,w,h0-h,v+i);
        }
        m.sway=oldMat;
      }else if(job==='vat'){
        for(const dx of [-.73,.73]){
          const root=f(u+dx,y,h),ht=1.11+seed(v,dx)*.733;
          // 陶釜的束腰嵌进腹壁，锅脚落在实木上。肩线随用途改变，出汽口仍对准原小孔。
          const warm=(v===1)===(dx>0),colour=warm?'#977048':'#49716d';
          const foot=warm?.28:.314,neck=warm?.369:.319,main=warm?.489:.457;
          const under=tone(colour,.534),bronze=tint(copper,ink,.478);
          const mark=m.sway;m.sway=-993;
          wheel(m,root,[[foot,-.016],[foot+.011,.091,under],[main*.86,.165,bronze],
            [main,ht*.391,colour],[.497,ht*.612,colour],[.482,ht*.709,tone(colour,.83)],
            [neck,ht*.856],[neck+.042,ht*.894,bronze],[neck+.043,ht*.951,ink],
            [neck+.071,ht*.992,flax],[neck*.913,ht+.064,tint(colour,bone,.279)],
            [.169,ht+.111,colour],[.113,ht+.117,bronze],[.111,ht+.151,copper],[.073,ht+.158,ink]],
            colour,M.plaster,12);
          m.sway=mark;
          for(const s of [-1,1]){
            const q=(x,z)=>f(u+dx+s*x,y,h+z*ht);
            P.CITY.rootLine(m,[q(.379,.377),q(.541,.362),q(.617,.431),
              q(.628,.618),q(.569,.724),q(neck-.019,.812)],.066,.052,bronze,M.metal,4);
          }
          L.hearthData.vents.push([...at(root,0,0,ht+.169),3]);
        }
      }else{
        const rows=+(job==='bisque')+1;
        if(rows>1){
          for(const dx of [-1.444,1.444]){
            rod(m,f(u+dx,y-.453,h),f(u+dx,y-.453,h+2.917),.105,ink,M.bark,5);
            rod(m,f(u+dx,y+.471,h),f(u+dx,y+.471,h+2.921),.091,wood,M.bark,5);
          }
          slab(m,f,u-1.502,y-.507,h+2.518,u+1.499,y+.505,h+2.701,wood,M.plank);
        }
        for(let j=0;j<rows;j++){
          const n=j?4:3,z=h+j*2.701;
          for(let k=0;k<n;k++){
            const x=u+((k+.5)/n-.5)*2.878,d=seed(v+side,k+j*4);
            const slip=seed(x*3.32,v+.36),c=j?clay:glaze;
            const color=tint(c,j?(side<0?bone:lime):slip>.68?blue:lagoon,d*.69);
            const style=j?2:(k===1&&v%2===0?1:0),height=(j?.749:1.178)+d*.64;
            decorated(m,f(x,y+sin(x)*.061,z),(.897+slip*.117)*1.207/n,height,color,style,a,v,k);
          }
        }
      }
    }
    const side=v%2===0?1:-1,pole=f(3.362*side,1.573,top-.609);
    const bulb=f(3.362*side,1.573,top-3.533);
    rod(m,pole,bulb,.051,ink,M.bark,5);
    rod(m,f(3.362*side,1.286,top-.458),pole,.089,wood,M.plank,4);
    lantern(m,L,bulb,.428,shade,'#ffd395',2.743);
    const x0=side>0?-3.54:.891;
    rod(m,f(-3.651,1.267,top-.265),f(3.651,1.267,top-.265),.097,ink,M.bark,5);
    kilnCloth(m,f,x0,1.288,top-.45,2.595,cloth,v);
    // 软帘只沿外缘，不参与硬碰撞。下方允许通行，灯、柱脚在同一直线上。
    forecourt(m,L,f,p,top,job,cloth,v);
    L.hearthData.yards.push({job,bulb,front:floorX(0,2.869,0),inside:floorX(0,.831,0),edge:floorX(2.432*side,.807,0),p,a});
  }
  // 泉华向下长：热水从孔口漫出，在池岸形成半月形、白边含水的层田。
  // 方向沿实测池底与坡面的交界。有人引水的池子在上方架木沟，余下几口留作野泉。
  const banks=[
    [-46.75,84.08,-47.18,true],[10.2,45.5,20.25,false],
    [49.9,44.33,-7,true],[74.29,-22.83,30.24,false],
    [-38.9,-39.07,-108.51,false],[-60.51,-89.55,14.46,true]
  ];
  function springs(m,L,k){
    const [x,y,deg,works]=banks[k],w=L.sheets[k],f=local([x,y,w.z],deg*PI/180);
    const green='#5a8077',dry='#b89976',slate='#57665a',chalk='#debf92';
    const g=(x,y)=>h(L,f(x,y))-w.z;
    const foot=min(-.403,g(0,.4),g(0,2),g(0,4.316))-.719;
    const ht=max(.917,g(0,3),g(0,4.391))+(works?1.867:2.517);
    const steps=works?3:5;
    // 石灰华边缘有一段常年过水的低口，直通下一道浅盘，并非同心圆堆叠。
    for(let i=0;i<steps;i++){
      const t=i/(steps-1),dy=mix(.526,works?2.273:3.153,t),dx=.178*sin(k*6.571+i*2.467);
      const z=mix(.463,ht,t),r=1.067-.191*t,a=.119*sin(i*2.476+k);
      // 上层的溢流唇可能比底盘更往两侧探出。中心底梁不变，横向按各小池实高避让。
      solid(L,f(dx,dy,foot-.117),1.13*r,z-foot+.379);
      const section=(j,n)=>{
        const u=j*PI/16,b=(.947+.096*cos(5*u+i)+.086*seed(j,k))*r;
        const gap=Math.exp(-(((u-PI*.5-a)*3.368)**2));
        const X=dx+cos(u)*b*[1.149,.893,1,.932,.798][n];
        const Y=dy-sin(u)*[1.091,.813,.983,.918,.721][n]*(1+.087*sin(5*u+i))+(j===0||j===16?.383:0);
        const h=[foot,z-.422,z-.044,z+.081,z-.066][n]-.137*gap+.053*cos(j*2.342+i);
        return f(X,Y,h);
      };
      let old;
      for(let j=0;j<=16;j++){
        const q=Array.from({length:5},(_,n)=>section(j,n));
        if(old){
          for(let n=1;n<=4;n++){
            const c=[0,tint(dry,slate,.284+.262*cos(j*.981)),dry,chalk,slate][n];
            m.quad(old[n-1],q[n-1],q[n],old[n],tone(c,.936+.093*sin(i+j)),M.rock);
          }
          m.tri(f(dx,dy+.323,z-.053),old[4],q[4],tint(green,'#a5b896',.218+.132*sin(j*.653)),M.flat);
          if(j===8||j===9){
            const depth=i?(ht-.463)/(steps-1)+.213:z+.169;
            const fall=p=>[p[0]-.173*cos(deg*PI/180),p[1]-.173*sin(deg*PI/180),p[2]-depth];
            m.quad(old[3],q[3],fall(q[3]),fall(old[3]),'#add4bf',M.glass);
          }
        }
        old=q;
      }
    }
    const high=works?2.781:3.397;
    const toe=f(0,-.213,foot-.064),tail=f(0,works?4.761:4.482,foot-.064);
    lineBlock(L,toe,tail,.864,ht-foot+1.138);
    const outlet=(v,z)=>f(0,v,z);
    const spout=outlet(works?2.081:2.974,ht-.067);
    L.hearthData.vents.push([...spout,3]);
    if(works){
      // 引泉沟前敞后高，黑釉瓦承水。旧孔以铜带封紧，支脚逐根到底。
      const bottom=ht+.919,upper=bottom+1.183,cap=upper+.547;
      for(const [j,y] of [2.217,4.394].entries()){
        const z=bottom+.397*j;
        for(const s of [-1,1]){
          const x=.6*s;
          const low=g(x,y)-.387;
          rod(m,f(x,y,low),f(x,y,z+.714),.152,wood,M.plank,6,.113);
          for(const h of [low+.443,z-.312,z+.153])rod(m,f(x,y,h),f(x,y,h+.094),.169,h>0?strap:indigo,M.metal,6);
          rod(m,f(x,y,z-.128),f(x,y+(j?-1:1)*.815,z+.082),.073,ink,M.bark,4);
        }
        rod(m,f(-.759,y,z),f(.759,y,z),.142,wood,M.plank,4);
      }
      const a=1.934,b=4.733,height=t=>bottom+.137+.446*(t-a)/(b-a);
      const V=(x,t,d)=>f(x,t,height(t)+d);
      for(let i=0;i<5;i++){
        const y=mix(a,b,i*.2),v=mix(a,b,(i+1)*.2),c=tone(indigo,.929+.116*sin(k*i));
        for(const s of [-1,1]){
          const lo=(y,r)=>V(s*(.319+.071*r),y,.321*r);
          m.quad(lo(y,0),lo(v,0),lo(v,1),lo(y,1),c,M.flat);
          m.quad(lo(y,1),lo(v,1),V(s*.436,v,.343),V(s*.436,y,.343),tone(glaze,1.089),M.flat);
          m.quad(V(s*.436,y,.343),V(s*.436,v,.343),V(s*.422,v,-.128),V(s*.422,y,-.128),c,M.flat);
          if(i%2===0)rod(m,V(s*.448,y,-.074),V(s*.459,y,.351),.038,strap,M.metal,4);
        }
        m.quad(V(-.422,y,-.11),V(.422,y,-.11),V(.422,v,-.11),V(-.422,v,-.11),ink,M.stone);
        m.quad(V(-.373,y,.139),V(-.373,v,.139),V(.373,v,.139),V(.373,y,.139),green,M.flat);
      }
      const lip=V(0,a,.139),splash=f(0,a-.296,ht-.104);
      const band=(i,t)=>f((.348-.169*t)*i,a-.293*t,mix(lip[2],splash[2],t*t)-w.z);
      for(let i=0;i<6;i++){
        const a=i/6,b=(i+1)/6;
        m.quad(band(-1,a),band(1,a),band(1,b),band(-1,b),'#b3d5c1',M.glass);
      }
      const foot0=g(0,4.825)-.327;
      rod(m,f(0,4.825,foot0),f(0,4.825,upper),.387,indigo,M.metal,9,.319);
      rod(m,f(0,4.825,upper),f(0,4.525,upper),.316,saltCopper,M.metal,9,.294);
      rod(m,f(0,4.55,upper),f(0,4.434,height(4.434)+.119),.252,blue,M.flat,8);
      for(const h of [upper-.427,upper-.769,foot0+.642]){
        rod(m,f(0,4.825,h),f(0,4.825,h+.172),.386,strap,M.metal,8);
      }
      wheel(m,f(0,4.825,upper),[[.374,0],[.471,.117,saltCopper],[.423,.388],[.215,.556],[.076,.684]],ink,M.metal,9);
      L.hearthData.runs.push({lip,splash});
      solid(L,f(0,4.753,foot0),.471,cap-foot0+.195);
    }else{
      // 拱起的孔道后面长着颜色较暗的苔垫，而非整个地表抹绿。
      const q=f(0,high,ht-.349);
      wheel(m,q,[[.797,foot-ht],[.696,.221],[.477,.968],[.521,1.183,dry],[.273,1.241,chalk],[.271,.487,ink]],slate,M.rock,10,1.19);
      L.hearthData.vents.push([...at(q,0,0,1.161),3]);
      for(let j=0;j<8;j++){
        const x=cos(j*2.191)*.687,y=high+sin(j*2.191)*.617;
        crystal(m,f(x,y,ht-.744-.192*cos(j)),j+k,.128+.061*sin(j),.741+.326*cos(j),j%2?dry:chalk);
      }
    }
  }
  function flash(m,L,eye,t){
    for(const {lip,splash} of L.hearthData.runs){
      if(near(eye,lip)>24.629)continue;
      const a=atan2(splash[1]-lip[1],splash[0]-lip[0])+PI/2;
      const pos=(x,b)=>polar([mix(lip[0],splash[0],b),mix(lip[1],splash[1],b),mix(lip[2],splash[2],b*b)],a,x);
      for(let i=0;i<8;i++){
        const q=frac(.137*i+t*1.697),r=.115*sqrt(1-q),k=.199*sin(i*2.437);
        m.quad(pos(k-r,q),pos(k+r,q),pos(k+r*.587,q+.074),pos(k-r*.587,q+.074),'#deedcd',M.glass);
      }
    }
  }
  // 孔里透气，灰里养菌。菌帽背面是暖色菌褶，表面沉着水汽，外沿被划开少量缺口。
  // 各簇顺着泉岸或路坎生长，长柄登记实体，主路和所有作业面都留空。
  const fogLeaf='#6f947a',wetMoss='#3e645d',fern='#acb782',brassCap='#c5904f',bracket='#757055';
  // 大伞近看可见扭转的菌柄、尚未退尽的菌环和有厚度的伞褶。帽缘不是沿整圈裁成同一个高度。
  function fullCap(m,p,foot,neck,a,r,c,age,t){
    const honey=seed(a+37,r),n=23,old=age>.594,fresh=age<.304;
    const wick=seed(a,r+21),rag=T*seed(r,a+96.3);
    const nodule=old?-.109:.075,h=(old?.392:fresh?1.209:.633)+.297*honey;
    const skew=(old?.334:.158)+.15*wick;
    const ochre=tint(c,honey>.52?'#b58d4c':'#865f50',fresh?.19:.325);
    const ventral=tint(ochre,'#e9d8b6',.564),gold=tint(ochre,'#efcc84',.463);
    const mark=m.sway;m.sway=-994;
    const stem=tint(ochre,'#735851',.663);
    const center=at(neck,0,0,h*r),rings=[];
    const S=9;
    for(let i=0;i<S;i++){
      const phi=i*T/S+t;
      const ring=[];
      for(const [w,u] of [[.277,0],[.229,.164],[.13,.438],[.099,.789],[.141,.963],[.173,1.028]]){
        const b=phi+.212*u,rr=r*w*(.921+.167*sin(i*5.+u));
        const pivot=u<=.438?lerp(p,foot,u/.438):lerp(foot,neck,(u-.438)/.562);
        const pose=polar(pivot,a+PI*.461,.071*r*sin(u*T+u));
        const q=polar(pose,b,rr,.073*r*u*cos(b*3.));
        const col=tint(stem,ventral,.097+u*(.467+.241*sin(phi*5.)+.142*sin(phi*8.)));
        ring.push({q,c:tone(col,.684+.328*u),n:normal(cos(b),sin(b),.084)});
      }
      rings.push(ring);
    }
    for(let i=0;i<S;i++){
      const r0=rings[i],r1=rings[(i+1)%S];
      for(let j=1;j<r0.length;j++){
        const [u,v,w,x]=[r0[j-1],r1[j-1],r1[j],r0[j]];
        m.triN(u.q,v.q,w.q,u.n,v.n,w.n,u.c,v.c,w.c,M.flat);
        m.triN(u.q,w.q,x.q,u.n,w.n,x.n,u.c,w.c,x.c,M.flat);
      }
      if(i%5!==2){
        const a0=r0[3].q,a1=r1[3].q,base=lerp(foot,neck,.623);
        const x0=at(lerp(base,a0,1.651),0,0,-r*.116);
        const x1=at(lerp(base,a1,1.651),0,0,-r*(i%5===1?.293:.117));
        m.quad(a0,a1,x1,x0,tint(ventral,stem,.521),M.flat);
      }
    }
    // 内外展开的褶纹在边缘收尖。伞檐倾角由主茎偏向决定，老株沿排水侧破口。
    m.sway=-992;const edge=[];
    for(let i=0;i<n;i++){
      const b=T*i/n+t,vein=sin(3*b-a)+.447*sin(7*b+a)+.192*sin(9*b+t);
      const nick=old?ease((cos(b-rag)-.837)/.134):0;
      const twist=cos(b-rag),fold=.741*vein+.257*sin(5*b+age);
      const crimp=.213*fold+.273*sin(6*b+.63*t)+.137*sin(9*b-rag);
      const width=(fresh?.683:.787)+.084*fold+.063*sin(b+a)-.132*nick-.068*max(0,crimp);
      const lifted=.167*sin(2*b+a)+.097*fold+skew*twist*.762-.093*nick+.127*crimp;
      const q=(d,z,dr,slope,color)=>{
        const curl=old?d*d*(.179+.11*twist):fresh?-.123*d*d:0;
        const v=polar(neck,b+dr,r*d*width,r*(z+lifted*d*d+curl));
        const tilt=slope-.21*fold-.214*sin(5*b-rag)+.224*crimp;
        return {q:v,c:color,n:normal(tilt*cos(b)-skew*cos(rag),tilt*sin(b)-skew*sin(rag),1.)};
      };
      const middle=tint(ochre,old?'#604546':'#81533e',.269+.146*sin(b*6)+.117*seed(i,t));
      const stripe=seed(i,71+t),pale=tint(ventral,ochre,.463+.083*cos(i*5));
      const edgeLight=tint(pale,old?'#b89468':'#cfb67e',.173+.274*stripe);
      const crease=tint(ventral,stem,.464+.312*stripe);
      edge.push([
        q(.342,h+nodule,.028,old?-.792:fresh?.804:.391,middle),
        q(.721,h*(fresh?.693:.512)+.128,.027,.593,tint(middle,gold,.433)),
        q(.942,.287+.077*age+.033*crimp,0,.81,tint(ochre,ventral,.326+.151*vein)),
        q(.996,.202+age*.044+.061*crimp,0,2.09,edgeLight),q(.955,.083+.044*crimp,.01,7.37,crease)
      ]);
    }
    for(let i=0;i<n;i++){
      const x=edge[i],y=edge[(i+1)%n];
      m.triN(center,x[0].q,y[0].q,[0,0,1],x[0].n,y[0].n,tint(ochre,stem,.336),x[0].c,y[0].c,M.flat);
      for(let j=1;j<x.length;j++){
        const [u,v,w,z]=[x[j-1],x[j],y[j],y[j-1]];
        m.triN(u.q,v.q,w.q,u.n,v.n,w.n,u.c,v.c,w.c,M.flat);
        m.triN(u.q,w.q,z.q,u.n,w.n,z.n,u.c,w.c,z.c,M.flat);
      }
      // 伞褶向柄端收浅，整条背面使用朝下的连续法线，近看不会出现一圈硬三角。
      const d=at(lerp(neck,lerp(x[4].q,y[4].q,.5),.593),0,0,-r*(.063+.057*seed(i,t)));
      const gill=u=>normal(.332*u[0],.332*u[1],-.519);
      const nx=gill(x[4].n),ny=gill(y[4].n),lo=[0,0,-1],nd=normal(.24*(nx[0]+ny[0]),.24*(nx[1]+ny[1]),-1);
      const vein=tint(ventral,stem,.217+.127*sin(a+i)),sill=tint(ventral,stem,.471);
      const low=tint(stem,ventral,.437);
      m.triN(neck,y[4].q,d,lo,ny,nd,low,sill,vein,M.flat);
      m.triN(neck,d,x[4].q,lo,nd,nx,low,vein,sill,M.flat);
      m.triN(d,y[4].q,x[4].q,nd,ny,nx,vein,sill,sill,M.flat);
      if(!old&&seed(i,t)>.481){
        const u=lerp(x[1].q,x[0].q,.451),v=lerp(x[1].q,y[1].q,.213);
        m.tri(at(u,0,0,.006),at(x[1].q,0,0,.009),at(v,0,0,.006),tint(ochre,gold,.415),M.flat);
      }
    }
    m.sway=mark;
    return {foot,neck};
  }
  function broadCap(m,p,a,r,z,c,root){
    // 一窝菌伞同时有尚未张开的幼蕈、卷边的成株与中央积水的老伞。弯曲菌柄与伞褶共用颈部。
    const age=seed(r,a),young=age<.362,fold=age>.701,scale=young?.656:1;
    const foot=polar(p,a+.384,.122*r,z*.429),neck=polar(p,a,(.136+.143*age)*r,z);
    if(root)return fullCap(m,p,foot,neck,a,r,c,age,seed(a,r)*T);
    const n=(young?7:9)+(r>.548?4:0),t=seed(a,r)*T,lower=tint(c,bone,.562);
    const surface=tint(tint(c,'#514357',.188),pale,.121*age);
    // 菌柄是连续的弧面。土面以下只是深色的菌座，受潮的中段逐渐过渡到浅色伞褶。
    const wood=tint(bracket,bone,.268),shade=tint(lime,c,.367),mark=m.sway;
    m.sway=-994;
    const stemR=young?.187:.146;
    const ring=[];
    const ribs=r<.397?5:6;
    for(let i=0;i<ribs;i++){
      const u=i*T/ribs+t;
      const footR=stemR*(.947+.084*seed(i,a));
      const v=normal(cos(u),sin(u),.041),l=normal(.817*cos(u),.817*sin(u),-.207);
      const milk=tint(shade,bone,.256+.233*seed(i+2,t));
      ring.push([{x:polar(p,u,.246*r),n:v,c:tint(ink,wood,.696)},
        {x:polar(foot,u,footR*r),n:v,c:tint(wood,milk,.279)},
        {x:polar(neck,u,.153*r),n:l,c:milk}]);
    }
    for(let i=0;i<ribs;i++){
      const f=ring[i],g=ring[(i+1)%ribs];
      for(let j=0;j<2;j++){
        const q=f[j],s=g[j],v=g[j+1],h=f[j+1];
        m.triN(q.x,s.x,v.x,q.n,s.n,v.n,q.c,s.c,v.c,M.flat);
        m.triN(q.x,v.x,h.x,q.n,v.n,h.n,q.c,v.c,h.c,M.flat);
      }
    }
    m.sway=-992;
    const roll=young?1.007:fold?-.316:.311+.28*seed(a+3,r);
    const q=(j,f,h,touch=0)=>{
      const u=T*(j%n)/n+t,flat=.924+.127*sin(3*u+a)+.073*cos(7*u-a);
      const dent=(j%n===5||j%n===6)&&age>.413?.786:1;
      const w=(1.+(dent*flat-1.)*(young?.514:.867))*r*f*scale;
      const bend=(.279*cos(u-a)+.193*sin(3*u+t)+.126*sin(2*u-a))*f*(young?.627:1.);
      const lift=h+roll*(1.-f*f)+bend*(fold?1.216:.713)+touch;
      const d=polar(neck,u,w,lift*r);
      const tip=fold?.226:.069;
      const nor=normal((roll*f+tip)*cos(u),(.153+roll*f)*sin(u),young?.521:.73);
      return {d,n:nor};
    };
    const center=at(neck,0,0,(.447+roll)*r),edge=[];
    const core=tint(surface,fold?ink:sand,fold?.328:.189);
    for(let j=0;j<n;j++){
      const glow=.783+.16*seed(j,t)+.092*cos(3*j+t);
      const out=q(j,1,young?.138:.391),cap=q(j,fold?.624:.536,.434+sin(j+t)*.036);
      const low=at(lerp(neck,out.d,.932),0,0,-.132*r);
      edge.push({out,cap,low,d:tone(lower,.891+.116*glow),c:tone(surface,glow)});
    }
    for(let j=0;j<n;j++){
      const x=edge[j],y=edge[(j+1)%n],g=seed(j,t);
      m.triN(x.cap.d,y.cap.d,center,x.cap.n,y.cap.n,[0,0,1],x.c,y.c,core,M.flat);
      m.triN(x.cap.d,x.out.d,y.out.d,x.cap.n,x.out.n,y.out.n,x.c,x.d,y.d,M.flat);
      m.triN(x.cap.d,y.out.d,y.cap.d,x.cap.n,y.out.n,y.cap.n,x.c,y.d,y.c,M.flat);
      m.quad(x.out.d,x.low,y.low,y.out.d,tint(lower,ink,.149),M.flat);
      m.tri(neck,y.low,x.low,tint(lower,ink,.274+g*.377),M.flat);
    }
    m.sway=mark;
    return {foot,neck};
  }
  function fans(m,p,a,r,c,wet){
    // 湿处叶片分两次展开后垂到水边，干枝叶缘卷曲；冠层里的小孢子穗顺着弯梗长出。
    const mid=tint(c,fern,.293),tip=tint(mid,flax,.157);
    for(let i=0;i<8;i++){
      const b=a+i*2.399,u=seed(i,r+a),w=(.108+.089*u)*r,z=(1.219+u)*r;
      const length=r*(.473+seed(a,2*i)*.612);
      const end=wet&&i<2?1.19:.551+.381*seed(i,4);
      const h=.632+.257*u;
      P.BOTANY.leaf(m,p,b,length,z*end,(h-.324*end)*z*4.12,w,c,i%3===0?tip:mid,i+17*r+a,3,2,1);
      if(i===2&&wet){
        const v=(rho,h,d)=>polar(polar(p,b,rho*length,z*h),b+PI/2,d*w);
        const n=v(.083,1.115,.046),f=v(.147,1.273,.286);
        rod(m,p,n,.029*r,fern,M.bark,3,.019*r);
        rod(m,n,f,.047*r,brassCap,M.flat,5,.032*r);
        for(let j=0;j<4;j++){
          const s=lerp(n,f,(j+.747)/4),d=polar(s,b+j*2.397,.098*r,.147*r);
          m.tri(s,d,polar(s,b+j*2.397+.365,.057*r,.055*r),bone,M.flat);
        }
      }
    }
  }
  const safeEdge=(L,p,margin)=>p&&L.edge(...p)>margin+.31&&L.clear(...p)>margin+2.754&&
    [L.start,L.end].every(a=>hypot(p[0]-a.u,p[1]-a.v)>8.961+margin)&&
    L.pins.every(a=>a.kind!=='work'||hypot(p[0]-a.u,p[1]-a.v)>4.48+margin)&&
    L.hearthData.homes.every(a=>near(p,a.p)>7.387+margin)&&
    L.hearthData.yards.every(a=>near(p,a.p)>4.631+margin)&&avoid(L,p,.389+margin);
  function sporeBank(m,L,count){
    const begin=count(),used=()=>count()-begin,wet=[],old=[];
    for(let j=0;j<L.sheets.length;j++){
      const lake=L.sheets[j],{x,y,rx,ry,z}=lake;
      for(let k=0;k<23;k++){
        const a=k*2.392+j*1.34,rad=1.053+.222*seed(k,j);
        const p=ground(L,x+rx*rad*cos(a),y+ry*rad*sin(a),-.117);
        if(used()>7229||!safeEdge(L,p,.737)||abs(p[2]-z)>2.117)continue;
        if(wet.some(q=>near(q,p)<1.841))continue;
        wet.push(p);
        const radius=.776+.375*seed(j,k);
        seep(m,L,p,radius*.798,.197,k+j,true);
        fans(m,p,a,radius,k%2?wetMoss:fogLeaf,true);
        const side=base(L,polar(p,a+.537,radius*.46),-.077);
        if(side&&safeEdge(L,side,.467))fans(m,side,a+.184,radius*.561,wetMoss,false);
        if(k%3===0)hearthCap(m,p,.426+.126*sin(a),a,k%2?bone:brassCap);
      }
    }
    const terrain=L.seg;
    for(let j=0;j<terrain.length&&used()<28600;j++){
      const s=terrain[j],angle=atan2(s.dy,s.dx);
      for(const d of [-1,1]){
        const main=j<L.main.length-1;
        const a=angle+PI/2*d;
        // 背阴和低处的一窝子实体共生，不在每段路的两边各立一棵。
        const cool=sin(.723*j-.681*d)+.671*cos(1.372*j+d);
        if((j%4!==1&&d>0&&old.length&&near(old.at(-1),s.a)<s.d+.61)||cool<-.431||used()>28355)continue;
        const kind=seed(j,d),size=(main?.706:.503)+.741*kind;
        const tall=kind>.574,scale=tall?size*1.317:size*.924;
        let q;
        for(let pass=0;pass<9;pass++){
          const t=.157+.703*seed(j+pass*7,d);
          const rise=(tall?5.879:4.543)+pass*.334;
          const p=ground(L,mix(s.a[0],s.b[0],t)+cos(a)*rise,mix(s.a[1],s.b[1],t)+sin(a)*rise,-.241);
          if(!safeEdge(L,p,scale*1.188)||L.water(...p)!=null||L.roof(...p)-p[2]<13.19)continue;
          if(old.some(b=>near(p,b)<5.793))continue;
          q=p;break;
        }
        if(!q)continue;
        old.push(q);
        const color=kind>.814?wetMoss:j%3===0?brassCap:j%5===1?fogLeaf:tint(wood,clay,.586);
        const z=tall?4.114+2.979*seed(d,j):.531+1.749*size;
        seep(m,L,q,scale*.926,.244,j,false);
        const twig=broadCap(m,q,a+.611*d,scale,z,color,tall);
        solid(L,q,scale*(tall?1.084:1.039),z+1.454*scale);
        if(tall&&seed(j,d+17)>.317){
          const p=lerp(twig.foot,twig.neck,.246*kind);
          broadCap(m,p,a+PI,scale*(.394+.23*seed(j+2,d)),z*.121,tint(color,sand,.649));
        }
        // 同窝短菌柄嵌回坡面。阻挡沿用覆盖主伞的圆，不向路面额外扩大。
        const n=1+floor(2.61*seed(j+11,d));
        for(let z1=0;z1<n;z1++){
          const u=a+2.08+z1*1.25+.31*seed(d,j),s=scale*(.168+.291*seed(d+z1,j));
          const close=base(L,polar(q,u,scale*(.568+.051*z1)),-.119);
          if(!close||L.water(...close)!=null||abs(close[2]-q[2])>1.195)continue;
          broadCap(m,close,u,s,s*(.882+1.35*seed(j+z1,d)),tint(color,brassCap,z1===0?.23:.68));
        }
        if(kind>=.34){
          // 侧芽避开小菌盖的一扇。叶柄从旁边原生土层抽出，不能从主菌的实心柄内冒出来。
          const phi=a+1.139-.279*seed(j,d+361);
          const root=base(L,polar(q,phi,.689*scale),-.068);
          if(root&&L.water(...root)==null&&abs(root[2]-q[2])<.949){
            const reach=(tall?.309:.261)*scale;
            P.BOTANY.fern(m,root,reach,phi-.236,1631+j,kind>.618,kind<=.618,5);
          }
        }
      }
    }
  }
  // 反复抬坯走出的片麻岩路。石片每个角分别贴坡，不把斜地上架成漂浮台阶。
  // 过热的泉吻和器具落脚点是光滑泥面；靠沟的碎角存下白垩，外侧留下深色水痕。
  function tread(m,L,p,a,xr,yr,stain,crown=.067,id=0,yard=false){
    const f=local(p,a),n=yard?6:xr<.31?5:7+id%2,ring=[];
    const grit=!yard&&xr<.29;
    const inside=at(p,0,0,crown*(1.157+.517*seed(id,773))),wet=tint(stain,ink,.403);
    const mid=tint(tint(stain,clay,.076),'#897b6b',.214);
    const shade=tint(mid,'#494340',.652),step=.237;
    const rise=(dx,dy)=>L.ground(p[0]+dx,p[1]+dy)??p[2];
    const plane=normal(rise(-step,0)-rise(step,0),rise(0,-step)-rise(0,step),2*step*K);
    for(let i=0;i<n;i++){
      const b=T*(i+(.226+.173*seed(316,id))*seed(id,i))/n-.33,w=.691+.407*seed(id-3,i);
      const q=f(w*xr*cos(b),w*yr*sin(b));
      const z=h(L,q);if(z==null||L.water(...q)!=null)return;
      // 门前老石不铺在会抬起整片边缘的陡坡上，内圈和外圈分别向地表找平。
      if(yard&&abs(z-p[2])>.521*hypot(q[0]-p[0],q[1]-p[1]))return;
      const wear=seed(i,id);
      q[2]=z+crown*(.11+.369*wear);
      const e=lerp(q,inside,.098+.213*wear);
      const h0=h(L,e);if(h0==null)return;
      e[2]=h0+crown*(.753+.698*wear);
      const v=normal(q[0]-p[0],q[1]-p[1],0);
      const slope=b=>normal(plane[0]+v[0]*b,plane[1]+v[1]*b,plane[2]);
      // 踏石中央磨平，边上的旧砂石只在斜照时显出浅色。
      const chip=.121+.237*wear;
      const foot=lerp(p,q,1.13+.251*seed(i,id+78)),toe=h(L,foot);if(toe==null)return;
      foot[2]=toe-.087-(grit?.049:.114)*wear;
      ring.push({q,s:foot,e,n:slope(chip),v:slope(.519+.464*wear),
        brown:tint(shade,mid,.438+.319*wear),sand:tint(mid,sand,chip)});
    }
    for(let i=0;i<n;i++){
      const a=ring[i],b=ring[(i+1)%n];
      m.triN(inside,a.e,b.e,plane,a.n,b.n,mid,a.sand,b.sand,M.rock);
      // 只有指节大的碎石，外圈斜面直接隐入土中。踏面与五个接地点原位保留。
      if(grit){
        m.triN(a.e,b.e,b.s,a.n,b.n,b.v,a.sand,b.sand,b.brown,M.rock);
        m.triN(a.e,b.s,a.s,a.n,b.v,a.v,a.sand,b.brown,a.brown,M.rock);
        continue;
      }
      m.triN(a.e,b.e,b.q,a.n,b.n,b.v,a.sand,b.sand,b.brown,M.rock);
      m.triN(a.e,b.q,a.q,a.n,b.v,a.v,a.sand,b.brown,a.brown,M.rock);
      m.quad(a.q,b.q,b.s,a.s,tint(wet,shade,.849),M.rock);
    }
  }
  function landings(m,L,count){
    const first=count(),used=()=>count()-first;
    const roads=L.seg;
    const away=p=>p&&L.edge(...p)>1.128&&[L.start,L.end].every(a=>hypot(p[0]-a.u,p[1]-a.v)>10.347)
      &&L.pins.every(a=>a.kind!=='work'||hypot(p[0]-a.u,p[1]-a.v)>3.92)&&L.water(...p)==null;
    for(const [index,r] of L.hearthData.yards.entries()){
      const f=local(r.p,r.a);
      for(let j=0;j<3;j++)for(let i=-3;i<4;i++){
        const p=base(L,f(1.01*i+(j%2?.326:-.12),j*.792+.148));
        if(!away(p)||!avoid(L,p,.307))continue;
        const c=seed(i,j+index);
        tread(m,L,p,r.a+.211*sin(i+j),.539,.481,tint('#644e45','#97816b',c),.062,38+index+i,true);
      }
      for(let i=0;i<3;i++){
        const q=base(L,f((index%2?1:-1)*(3.667+i*.25),-.991+i*.343),-.092);
        if(q&&safeEdge(L,q,.43))fans(m,q,i+.2*sin(index*1.269),.573+i*.229,i>1?fogLeaf:wetMoss,false);
      }
    }
    // 低处存水和踩重的折返点曾垫过窑石。只在磨出的浅槽边留下不相连的一段，碎料向低处松开。
    for(let j=0;j<roads.length&&used()<7770;j++){
      const s=roads[j],theta=atan2(s.dy,s.dx),d=s.d;
      const atRoad=(t,r)=>ground(L,mix(s.a[0],s.b[0],t)-sin(theta)*r,mix(s.a[1],s.b[1],t)+cos(theta)*r);
      const bend=seed(j,17),left=atRoad(.524,-2.73),right=atRoad(.524,2.73);
      if(!left||!right||j>17&&bend<.581)continue;
      const side=left[2]<right[2]?-1:1;
      const reach=1.674+.945*seed(j,174),middle=.26+.491*bend;
      const num=min(11,3+floor(d*.347*seed(7,j)));
      for(let i=0;i<num;i++){
        const t=middle+(i-num*.5)*1.25/d;
        if(t<.04||t>.96||seed(j-6,i)<.155)continue;
        const r=reach+.368*sin(i*.728+1.13*bend)+.271*seed(j,i),p=atRoad(t,side*r);
        if(!away(p)||!avoid(L,p,.529))continue;
        const damp=tint('#483d3f','#92694d',seed(i,j)),marl=tint(damp,'#968260',.377);
        const a=theta+(seed(i,j+9)-.5)*1.319;
        tread(m,L,p,a,.451+.316*seed(j,i),.428+.42*seed(i,j),marl,.063,i+j);
        for(let k=0;k<3;k++){
          const t1=t+(k-.8)*.027,q=atRoad(t1,side*(r+(.79+.23*seed(k,i+j))*(k<1?-1:1)));
          if(!away(q)||!avoid(L,q,.24)||seed(i+j,k)<.491)continue;
          const u=.091+.153*seed(j+k,i);
          tread(m,L,q,a+sin(i+k),u,u*(.871+.607*seed(j,k)),damp,.044,i+j+k);
        }
      }
    }
  }
  // 晾矿棚的迎风面压双层茅，透气的外层以交叉竹篾束住。卸货棚只在高杆间张一层帆。
  function coolingRoof(m,f,top,dye,v){
    const dry=v===0||v===1,w=dry?3.933:4.243,rise=dry?(v===1?5.311:4.529):(v===3?1.866:2.693);
    const lift=x=>(dry?-.291:.674)*x*x+.219*x+.073*sin(3*x);
    const roof=(s,x,y,t=0)=>{
      const bend=(dry?.13:.28)*sin(PI*y);
      const width=w*(1-(dry?.058:.013)*(1-y)**2);
      const d=(s<0?1.874:2.006)*y*s;
      return f(x*width,d,top+rise*(1-y)-bend+lift(x)+t);
    };
    const tone0=dry?tint('#946e49',dye,v===1?.146:.296):dye;
    for(const s of [-1,1]){
      const cols=dry?16:12,rows=dry?4:3;
      for(let i=0;i<cols;i++){
        const x=i*2/cols-1,u=x+2/cols;
        for(let j=0;j<rows;j++){
          const y=j/rows,b=(j+1)/rows;
          const st=dry?.198+.196*seed(i,j):.043;
          const hi=tint(tone0,flax,dry?.296*seed(i,4):i%3===0?.648:.052);
          const c=tone(hi,.79+.301*seed(i,j+v));
          const p=roof(s,x,y),q=roof(s,u,y),r=roof(s,u,b),d=roof(s,x,b);
          m.quad(p,d,r,q,c,dry?M.bark:M.cloth);
          if(dry){
            const e=roof(s,x,b+.167*st,-.076),g=roof(s,u,b+.177*st,-.091);
            m.quad(d,r,g,e,tone(c,.776),M.bark);
            m.quad(e,g,at(g,0,0,-st),at(e,0,0,-st),tone(c,.579),M.bark);
          }else if(j===rows-1){
            const leaf=v===3?.527:.267;
            const end=roof(s,(x+u)/2,b,-leaf-.266);
            m.quad(d,r,at(r,0,0,-leaf),at(d,0,0,-leaf),c,M.cloth);
            m.tri(at(d,0,0,-leaf),at(r,0,0,-leaf),end,tint(c,lime,.56),M.cloth);
          }
        }
      }
      if(dry){
        for(let i=-2;i<3;i++){
          const x=.424*i;
          for(const d of [-1,1])rod(m,roof(s,x-.137*d,.119,.094),roof(s,x+.137*d,.963,.199),.047,
            d>0?wood:shadow,M.bark,4);
        }
        for(const d of [.424,.823])rod(m,roof(s,-1,d,.057),roof(s,1,d,.087),.061,ink,M.bark,4);
      }
      for(const x of [-1,0,1]){
        rod(m,f(x*3.394,-.106,top-.491),roof(s,x*.899,0,-.191),.106,shadow,M.bark,5);
        rod(m,roof(s,x*.9,0,-.194),roof(s,x*.9,1,-.119),.101,wood,M.plank,4);
      }
    }
    for(const x of [-1,1]){
      const p=roof(1,x,0,-.047),u=at(p,0,0,.642);
      rod(m,p,u,.121,saltCopper,M.metal,6,.086);
      wheel(m,u,[[.071,0],[.183,.164],[.125,.347],[.021,.493]],dry?glaze:sand,M.flat,6);
      if(dry){
        const lo=roof(-1,x*.924,1,-.063),hi=roof(1,x*.924,1,-.063);
        m.tri(lo,hi,lerp(u,f(0,0,top),.36),tone(wood,.617),M.bark);
        rod(m,lo,hi,.163,wood,M.plank,5);
      }
    }
    for(let i=0;i<5;i++){
      const a=roof(1,i*.4-1,0,.071),b=roof(1,i*.4-.6,0,.071);
      rod(m,a,b,dry?.187:.092,dry?shadow:ink,M.bark,5);
    }
  }
  // 陶泥掺灰的护墙沿柱边收窄。有釜的背面反复受热，只补裂开的下半段。
  // 保持原来夯土台下面的落脚宽度、上段排汽孔和百叶净空。
  function loam(m,f,x0,x1,base,top,dye,j,v,steam){
    const old=m.sway;m.sway=-994;
    const stain=seed(j+313,v),warm=tint(dye,steam?'#dfc49b':'#c9966c',.338+.259*stain);
    const coat=steam?'#867763':'#805944';
    const row=(x,s)=>{
      const edge=seed(9.427*s,791+v),h=top-base;
      const pt=(y,z)=>f(x,y,base+z*h);
      const p=pt(-1.51,0),q=pt(-1.51,1);
      const k=pt(-1.547,.142+.173*edge),g=pt(-1.531,.447+.113*sin(s+v)),r=pt(-1.559,.772+.126*seed(113,s-v));
      return [p,k,g,r,q,pt(-1.289,1),pt(-1.289,0)];
    };
    const a=row(x0,j),b=row(x1,j+1);
    for(let l=0;l<7;l++){
      const n=(l+1)%7;
      const hue=l===0?coat:l<4?tint(warm,shadow,l===3?.146:l===2?.021:.056):l===5?warm:dye;
      m.quad(a[l],b[l],b[n],a[n],hue,M.plaster);
    }
    for(const edge of [a,b])for(let i=0;i<5;i++)m.tri(edge[6],edge[i],edge[i+1],tone(dye,.861),M.plaster);
    m.sway=old;
  }
  // 只有筛泥棚的背墙把炉气引出到檐下。陶管由两道暗铜抱箍连着木柱，不穿百叶。
  function flue(m,L,f,top,v){
    const x=-2.913,root=h(L,f(x,-1.579))-f(0,0)[2]+1.414;
    const a=f(x,-1.574,root),b=f(x,-1.579,top-3.693),c=f(-2.89,-1.173,top-3.399);
    P.CITY.rootLine(m,[a,b,c],.117,.105,glaze,M.metal,6);
    const toe=f(x,-1.579,root-.396);rod(m,toe,a,.125,ink,M.metal,6,.153);
    rod(m,f(x,-1.484,root-.363),toe,.118,blue,M.metal,5,.139);
    for(const z of [root+.319,root*.63+.37*(top-4.1),top-4.196]){
      rod(m,f(x,-1.584,z),f(x,-1.584,z+.156),.136,strap,M.metal,7);
      rod(m,f(x,-1.567,z+.09),f(-3.33,-1.51,z+.067),.058,ink,M.metal,5);
    }
  }
  function kilnWall(m,L,f,top,lo,job,v,dye){
    const deep=v===4||v===6,steam=job==='vat';
    const wall=deep?'#895b48':steam?'#765043':'#4e5150',tile=deep?v===4?'#9a6c50':'#627571':'#7e6444';
    // 低半墙跟随两边石础，带修补过的潮脚和抬升的夯土台。里侧保持通行的作业带。
    for(let i=-4;i<4;i++){
      const x0=i*.864,x1=x0+.869;
      const foot=min(h(L,f(x0,-1.36)),h(L,f(x1,-1.36)))-f(0,0)[2];
      const ht=foot+(steam?1.497:.926);
      slab(m,f,x0,-1.548,foot-.546,x1,-1.149,ht,tint('#4c413e','#695951',seed(v,i)),M.stone);
      if(deep||steam){
        const crown=top-(deep?4.414:2.936)+.173*sin(v+i*1.466);
        const mark=m.sway;
        // 暖缸后侧排走蒸汽。凉风先经两片木百叶，抹灰墙和横木之间保留实际透光孔。
        const vent=steam&&(i===0||i===1);
        const sill=vent?top-5.624:crown;
        m.sway=-994;
        loam(m,f,x0,x1,ht-.039,sill,wall,i,v,steam);
        m.sway=mark;
        slab(m,f,x0,-1.572,crown,x1,-1.228,crown+.212,tint(tile,flax,.181),M.stone);
        if(vent){
          slab(m,f,x0,-1.628,sill-.079,x1,-1.232,sill+.263,tint(wood,tile,.39),M.plank);
          const start=x0+(i===0?.086:.024),end=x1-(i===1?.095:.018);
          for(let j=0;j<3;j++){
            const y=sill+.667+.643*j;
            const c=tint(indigo,tile,.273+.211*seed(i,j));
            const p=(x,a,b)=>f(x,-1.583+a,y+b);
            m.quad(p(start,0,0),p(end,0,0),p(end,.291,.217),p(start,.291,.217),c,M.plank);
            m.quad(p(start,0,0),p(end,0,0),p(end,0,-.128),p(start,0,-.128),tone(c,.613),M.plank);
          }
          if(i===0)slab(m,f,x1-.042,-1.542,sill+.159,x1+.042,-1.269,crown+.034,ink,M.plank);
        }
        // 柱、斜撑和勒脚均位于旧墙厚度里。抹灰一段一补，不让泥痕悬在通风孔前面。
        if((i&1)===0){
          const x=i<0?x0+.052:x0-.037;
          const low=min(ht,min(h(L,f(x-.114,-1.62)),h(L,f(x+.114,-1.62)))-f(0,0)[2]);
          slab(m,f,x-.081,-1.646,low-.129,x+.081,-1.279,crown+.084,wood,M.plank);
          if(i!==0||!vent){
            const u=steam?.893:1.387;
            const y=-1.558;
            rod(m,f(x,y,crown-2.363),f(x+u,y,crown-.261),.076,shadow,M.bark,5);
          }
        }
        if(i===3)slab(m,f,x1-.177,-1.632,ht-.231,x1,-1.278,crown+.032,wood,M.plank);
        slab(m,f,x0,-1.619,ht-.073,x1,-1.473,ht+.159,tint(tile,wood,.471),M.plank);
      }
      for(let s=0;s<2;s++){
        const c=tone(wall,.642+.316*seed(s+i,v));
        block(m,f,x0+.016,x1-.017,-1.186,-1.098,ht-.481+.221*s,ht-.517+.221*s,
          ht-.289+.222*s,ht-.304+.222*s,c);
      }
    }
    lineBlock(L,f(-3.396,-1.433,lo-.661),f(3.396,-1.433,lo-.661),.268,top-lo+.72);
    if(deep){
      // 瓶颈状烟孔只连接实心窑壁，口径远小于住户的门。薰黑的开口上留几块替换的生砖。
      for(const x of [-1.782,1.782]){
        const base=top-4.672,h=top-3.794,w=.912,z=base+.553;
        slab(m,f,x-w,-1.466,base,x+w,-1.264,z,charcoal,M.rock);
        slab(m,f,x-w-.162,-1.478,z-.063,x+w+.162,-1.211,z+.168,tint(wood,dye,.228),M.plank);
        arch(m,f,x,-1.352,z,w,2.074,.212,.141,11,tile);
        for(let i=-3;i<=3;i++){
          const p=f(x+i*.226,-1.288,z+.111);
          rod(m,p,at(p,0,0,1.954*sqrt(1-(i*.241)**2)),.057,shadow,M.bark,5);
        }
        for(const s of [-1,1]){
          const g=f(x+s*1.151,-1.355,top-.554);
          rod(m,g,f(x+s*1.148,-1.355,base-.265),.113,ink,M.bark,5);
        }
      }
    }else if(steam){
      flue(m,L,f,top,v);
      for(let j=0;j<2;j++){
        const x=-2.913+1.942*j;
        const p=f(x,-1.173,top-3.479),q=f(x,-1.189,top+.446);
        rod(m,p,q,.219,indigo,M.metal,7,.199);
        const a=f(x,-1.776,top+.511);
        rod(m,q,a,.203,glaze,M.flat,8);
        wheel(m,a,[[.217,0],[.241,.658],[.311,.781],[.19,.881,ink]],copper,M.flat,7);
        L.hearthData.vents.push([...at(a,0,0,.827),3]);
        for(const h of [.141,.592,.776]){
          const c=lerp(p,q,h);rod(m,c,at(c,0,0,.137),.237,strap,M.metal,7);
        }
      }
    }else{
      // 风口临时挡风的编席，竹篾压住布边。折边下方仍能看见运输过来的木箱。
      for(const dir of [-1,1]){
        const s=dir===1?1:-1,u0=s>0?.346:-3.529,u1=s>0?3.529:-.346;
        const a=top-1.021+.197*s,b=top-5.862+1.273*sin(s+v);
        const p=(i,k,front=0)=>f(mix(u0,u1,i),-1.362+.093*sin(4*i*PI)+front,
          mix(a,b,k)+.167*sin(3*i)*k+.054*cos(i*11.724+v)*k*k);
        for(let i=0;i<12;i++){
          const c=tint(dye,flax,i%3===1?.279:.143);
          const x=i/12,y=(i+1)/12;
          const stripes=[0,.113,.169,.728,.769,.846,.891,1];
          for(let j=0;j<7;j++){
            const z=stripes[j],h=stripes[j+1];
            const d=j===1||j===5?tint(dye,bone,.713):j===3?tint(dye,ink,.379):c;
            m.quad(p(x,z),p(y,z),p(y,h),p(x,h),d,M.cloth);
          }
          if(i%4===0)rod(m,p(x,0,.037),p(x,1,.037),.043,wood,M.bark,4);
          if(i%3===1||i%3===2){
            const u=i%3===2?x:y;
            const mark=(q,k)=>p(q,k,.013);
            m.tri(mark(x,.632),mark(y,.632),mark(u,i%3===1?.515:.489),tint(c,flax,.479),M.cloth);
          }
          if((i+v)%3===0){
            const r=(x+y)*.5,l=p(r,1,.037);
            rod(m,l,at(l,0,0,-.149),.027,flax,M.bark,3,.017);
          }
        }
        for(const z of [0,1])rod(m,p(0,z),p(1,z),.077,wood,M.bark,5);
        for(const i of [.1,.9]){
          const base=p(i,0);
          rod(m,base,f(mix(u0,u1,i),-1.288,top-.422),.037,flax,M.bark,4);
        }
      }
    }
  }
  // 各户在自己的器皿上画一笔不同的釉记。遮住的后半圈不造细纹，近处的陶口仍有厚度。
  function decorated(m,p,r,h,c,style,a,v,slot){
    jar(m,p,r,h,c,style,a);
    const cup=style===2;
    if(!cup&&slot===0&&v%2===0){
      // 刚修整过的壶有软木盖，隔壁留开一只同形罐，能看到烧黑内壁。
      const s=at(p,0,0,h);
      wheel(m,s,[[.623*r,-.027],[.668*r,.056],[.563*r,.083,flax],[.177*r,.118]],wood,M.flat,8);
      rod(m,at(s,0,0,.093),at(s,0,0,.196),.086,blue,M.flat,6,.067);
    }
    if(cup&&slot===2){
      // 少量研好的釉泥留在碗底，低于唇口。
      m.cyl(p[0],p[1],p[2]+.8*h,p[2]+.882*h,.853*r,.872*r,v===4?lagoon:sand,M.flat,7);
    }
    const shape=cup?
      [[.31,.891],[.94,1]]:
      [[.112,.61],[.335,.967],[.518,1],[.639,.942]];
    const lat=t=>{
      let j=1;
      while(j<shape.length-1&&shape[j][0]<t)j++;
      const [z0,x0]=shape[j-1],[z1,x1]=shape[j];
      return mix(x0,x1,(t-z0)/(z1-z0));
    };
    const hull=(u,t)=>polar(p,a+u,r*lat(t)+.009,h*t);
    const b=v%2===0?tint(bone,sand,slot*.154):tint(flax,glaze,.543),j=v%5;
    const z=cup?.652:.468;
    for(let i=0;i<12;i++){
      const waves=i=>slot===1?.036*sin(i*.678):.072*sin(i*1.571+.239*slot),x=-1.57+i*.262,y=x+.262;
      const q=z+waves(i),w=z+waves(i+1);
      m.quad(hull(x,q-.034),hull(y,w-.034),hull(y,w+.021),hull(x,q+.021),b,M.flat);
      if(slot!==1&&j!==0&&i%4===0){
        const a=waves(i+1),base=cup?.689:.491;
        m.tri(hull(y,base+a+.138),hull(y-.159,base+a+.021),hull(y+.171,base+a+.023),j===3?glaze:flax,M.flat);
      }
    }
  }
  function packRope(m,f,x,y,z,w,h,v){
    // 沿不同箱子的角压住窑签，红蜡封口顺麻绳搭在箱面。十字棱只落在包材上。
    const s=v%3;
    const front=y+.436;
    const offset=.103*sin(v*7.11),turn=.135*sin(v*10.343);
    const p=(u,k,d=0)=>f(x+offset+u+(k-1)*turn,front+d+.008*cos(k*5)+.047*u,z+k+.135*offset+turn*u);
    const a=p(-.16,.86),b=p(.17,.796);
    const pleat=p(.0,1.068,.013);
    const loop=[a,b,p(.17,1.244),p(-.16,1.296)];
    const oldInk=v%3===0?'#d3b78d':v%3===1?'#babc97':'#ebd2a7';
    for(let i=0;i<4;i++)m.tri(loop[i],loop[(i+1)%4],pleat,tone(oldInk,.861+.127*seed(v,i)),M.cloth);
    for(const side of [-1,1]){
      // 便签绳两端勒在麻带里。窑印沿折纸的正面描一笔，不用立体短管搭字。
      const tie=f(x+side*.251+.009*sin(v+side*.251*11),front-.017,z+h-.315);
      rod(m,tie,p(.111*side,1.264,.008),.022,flax,M.cloth,4);
    }
    const seal=s===1?'#485e69':s===2?'#9c5d2c':'#9f4f3f';
    const stamp=(x,h)=>p(x,h,.022);
    const corners=[[-.047,.937],[.049,.937],[.077,1.038],[.044,1.076],[-.041,1.076],[-.077,1.038]];
    for(let i=0;i<6;i++)m.tri(stamp(...corners[i]),stamp(...corners[(i+1)%6]),stamp(0,1.007),ink,M.flat);
    m.quad(stamp(-.041,1.074),stamp(.044,1.074),stamp(.044,1.111),stamp(-.041,1.111),ink,M.flat);
    m.quad(stamp(-.079,1.109),stamp(.079,1.109),stamp(.074,1.133),stamp(-.079,1.133),seal,M.flat);
    const sign=p(0,1.284,.047);
    const dab=k=>p(.061*cos(k*T/8),1.284+.112*sin(k*T/8),.016+.011*seed(k%8,v));
    for(let k=0;k<8;k++)m.tri(dab(k),dab(k+1),sign,tone(seal,.738+.117*sin(k+v)),M.flat);
    if(v%2===0){
      for(const side of [-1,1]){
        slab(m,f,x+(side<0?-w:w-.101),y-.398,z+h-.056,x+(side<0?-w+.107:w),y+.394,z+h+.071,ink,M.plank);
      }
    }
  }
  function forecourt(m,L,f,p,top,job,colour,v){
    const foot=(x,y)=>h(L,f(x,y))-p[2],s=v%2===0?-1:1;
    // 立柱内面顺着来路包一层磨亮的衬木。外侧的老瓮与铜环下保留暗湿苔。
    for(const side of [-1,1]){
      const x=side*3.562,y=1.275;
      const q=base(L,f(x,y));
      seep(m,L,q,.717,.294,v+8*side,v%3===1);
      const k=side*v;
      const wrap=f(x,y,foot(x,y)+1.872);
      // 麻绳垫在两圈铜箍间，宽料盖住接头，箍边外露。
      for(const [z,h,w,c] of [[0,.056,.227,saltCopper],[.059,.193,.221,ink],[.257,.057,.227,strap]]){
        rod(m,at(wrap,0,0,z),at(wrap,0,0,z+h),w,c,M.metal,6);
      }
      const spot=base(L,f(x,y-.751));
      if(spot&&L.clear(...spot)>3.245){
        const colour=side===s?(v%2?glaze:'#9e653b'):tone(wood,.784);
        const ht=side===s?1.597:1.119;
        const throat=wheel(m,spot,[[.208,-.136],[.237,.221],[.339,ht*.528],[.311,ht*.779],[.252,ht*.924],
          [.296,ht,flax],[.223,ht+.019,flax],[.204,ht-.208,ink]],colour,M.flat,8);
        // 盆内就着内壁收一张凹土面，旧土筒的外面完全埋在器壁里。
        const loam=at(spot,0,0,ht-.216);
        for(let j=0;j<throat.length;j++)m.tri(throat[j],throat[(j+1)%throat.length],loam,ink,M.soil);
        if(side===s){
          fans(m,at(spot,0,0,ht-.215),v,.537,tint(wetMoss,fogLeaf,.419),false);
          for(let j=0;j<4;j++){
            const a=j*2.39+v,g=polar(spot,a,.139,ht-.24);
            hearthCap(m,g,.169+.097*seed(v,j),a,v%2?sand:clay);
          }
        }else for(let i=0;i<5;i++){
          const angle=i*2.478+seed(i,k);
          const a=polar(spot,angle,.149,ht-.23),b=polar(spot,angle,.311,ht+.621+1.197*seed(k,i));
          rod(m,a,b,.037,i%2?wood:flax,M.bark,4,.028);
          if(i%2===0)rod(m,b,at(b,0,0,.287),.041,brassCap,M.bark,5,.062);
        }
        solid(L,spot,.343,ht+1.729);
      }
    }
    if(job==='vat'){
      // 炭化过的接头与背板相接，把余热引到檐外。细箍留下前一轮修补的深浅。
      for(let i=0;i<2;i++){
        const x=-2.913+i*1.942;
        const q=f(x,-1.172,top-3.442),pipe=f(x,-1.147,top-4.681);
        rod(m,q,pipe,.218,glaze,M.metal,7);
        for(let n=0;n<4;n++){
          const p=lerp(q,pipe,.28*n);
          rod(m,p,at(p,0,0,.093),.247,n===2?ink:saltCopper,M.metal,6);
        }
        const b=f(x,-1.354,top-4.681);
        rod(m,b,pipe,.243,shadow,M.metal,8);
        const anchor=f(x,-.946,top-3.986);
        rod(m,b,anchor,.044,ink,M.bark,4);
        rod(m,anchor,f(x,-1.294,top-3.371),.044,ink,M.bark,4);
      }
    }
    if(job==='bisque'){
      // 孔内的烟道和旧灰缝。没有不可进入的门，整个工面向街敞开。
      for(let x=-2;x<=2;x++){
        const z=top-1.171+.218*cos(x);
        rod(m,f(x*.77,-1.197,z),f(x*.77+.046,-1.116,z-.386),.069,ink,M.bark,5);
        rod(m,f(x*.77+.046,-1.116,z-.386),f(x*.77+.077,-1.018,z-.812),.113,tint(flax,colour,.413),M.flat,6,.223);
      }
    }
    // 高悬的陶标只用剪影和烧痕，不写重复招牌。接头、吊链和下沿全在柱线上。
    const end=top-.417;
    const x=s*3.487;
    const hook=f(x,1.695,end),ring=f(x,1.69,end-1.582);
    rod(m,f(x,1.244,end),hook,.098,wood,M.bark,5,.059);
    rod(m,hook,ring,.034,shadow,M.metal,5);
    const place=(u,h,d=.014)=>f(x+u,1.693+d,end-1.582+h);
    // 灯旁的窑记是一块双面烧过的青胎吊牌。弧边有铜箍，背面也有完整釉层。
    const disc=(i,s,d)=>{
      const a=T*(i%12)/12,r=1.+.041*cos(a*4+.74*v);
      return place(.337*r*cos(a)*s,.164+.496*r*sin(a)*s,d);
    };
    const topcoat=tint(colour,indigo,.461),under=tint(topcoat,ink,.374);
    for(let j=0;j<12;j++){
      const a=disc(j,1,.053),b=disc(j+1,1,.053),c=disc(j+1,1,-.054),d=disc(j,1,-.054);
      m.quad(a,b,c,d,strap,M.metal);
      const x=disc(j,.867,.072),y=disc(j+1,.867,.072);
      m.quad(a,b,y,x,tint(strap,copper,.762),M.metal);
      m.tri(x,y,place(0,.164,.072),topcoat,M.flat);
      m.tri(c,d,place(0,.164,-.054),under,M.flat);
    }
    const draw=(u,z)=>place(u,z+.168,.076);
    const mark=job==='pack'?[[-.153,-.186],[.157,-.186],[.154,.129],[0,.217],[-.153,.129]]:
      job==='vat'?[[0,.316],[.114,.023],[.092,-.139],[0,-.254],[-.102,-.137],[-.112,.028]]:
        [[-.093,-.19],[.09,-.19],[.144,.014],[.086,.172],[.129,.209],[-.136,.21],[-.09,.162],[-.147,.017]];
    for(let j=0;j<mark.length;j++)m.tri(draw(0,0),draw(...mark[j]),draw(...mark[(j+1)%mark.length]),bone,M.flat);
    if(job==='pack')m.quad(place(-.026,-.031,.078),place(.026,-.031,.078),place(.021,.371,.078),place(-.019,.371,.078),topcoat,M.flat);
  }
  // 地热上升的几条巷口，居民在旧木架上晾去过泥浆的裹坯布。跨度、索高和下垂按本段实坡确定。
  // 不在取景时凭空生成。每根柱和踏脚石跟房屋一起写入可通行网格。
  function dryingLine(m,L,index,colors){
    const s=L.seg[index];if(!s)return;
    const t=index===2?.264:.537;
    const A=atan2(s.dy,s.dx),x=mix(s.a[0],s.b[0],t),y=mix(s.a[1],s.b[1],t);
    const p=ground(L,x,y);if(!p)return;
    const f=local(p,A),bay=[];
    for(const side of [-1,1]){
      let foot;
      for(let k=0;k<7;k++){
        const r=side*(4.483+.68*k),q=base(L,f(r,side*.862),-.23);
        if(!q||L.clear(...q)<3.841||L.edge(...q)<1.618||L.water(...q)!=null||!avoid(L,q,1.459))continue;
        if(L.hearthData.yards.some(y=>near(q,y.p)<5.513))continue;
        foot=q;break;
      }
      if(!foot)return;
      bay.push(foot);
    }
    let high=p[2],low=1e5;
    for(let i=0;i<=20;i++){
      const b=lerp(...bay,i/20);
      const z=h(L,b),top=L.roof(...b);if(z==null||top==null)return;
      high=max(high,z);low=min(low,top);
    }
    if(low-high<20.384)return;
    // 整幅坯布能落到底下装夹，再从柱外侧牵起。把横担上的空档留给主路，
    // 下摆要高过起跳时的耳朵。坡两端使用同一高水准，不能直接沿柱脚找平。
    const both=[],height=high+15.127+.14*near(...bay);
    for(const [j,q] of bay.entries()){
      const g=local(q,A),side=2*j-1,h=height+.514*sin(index+j*3.118)-q[2];
      const end=g(.103*side,0,h),elbow=g(.084*side,0,h-1.44);
      both.push(end);
      seep(m,L,q,.901,.211,index+j,false);
      wheel(m,q,[[.452,-.314],[.432,.537],[.383,.739],[.417,.917,lime],[.327,1.818],[.383,1.943,glaze],[.377,2.021]],stone,M.stone,7);
      rod(m,g(0,0,1.974),elbow,.217,wood,M.bark,7,.158);
      rod(m,elbow,g(.099*side,0,h+.894),.164,wood,M.plank,6,.142);
      rod(m,g(.099*side,0,h+.694),g(.099*side,0,h+.989),.18,strap,M.metal,6,.137);
      const post=g(-.497*side,-.087,h-1.143);
      rod(m,g(.079*side,0,h-2.508),post,.084,wood,M.bark,5,.066);
      rod(m,elbow,g(-.697*side,-.087,h-1.017),.108,shadow,M.plank,5,.061);
      for(const t of [2.366,2.518,h-.275,h-.124,h+.086]){
        const a=g((t>3?.097:0)*side,0,t);
        rod(m,a,at(a,0,0,.105),t>3?.213:.241,t>3?flax:blue,M.bark,6);
      }
      if(j===index%2){
        const b=at(post,0,0,-1.019);
        rod(m,post,b,.033,ink,M.metal,4);
        lantern(m,L,b,.338,glaze,'#ffdd94',2.131);
      }else{
        const drum=(d,r,c)=>rod(m,g(.103*side,-d,h-.093),g(.103*side,d,h-.093),r,c,M.metal,6);
        drum(.178,.162,rubbed);drum(.241,.083,ink);
        const spur=(u,z)=>g(u*side,.053,z);
        rod(m,spur(.068,4.27),spur(.369,4.32),.078,wood,M.bark,5,.12);
        poly(m,[end,spur(.262,h-.139),spur(.197,4.413),spur(.247,4.219),
          spur(.282,4.474),spur(.341,4.301),spur(.298,3.773)],.032,flax,M.bark,4);
      }
      solid(L,q,.436,h+.989);
    }
    const span=near(...both),sag=span*.105;
    L.hearthData.lines.push({index,posts:bay});
    const cable=t=>at(lerp(...both,t),0,0,-4*sag*t*(1-t));
    const cord=Array.from({length:17},(_,i)=>cable(i/16));
    poly(m,cord,.042,'#634b34',M.bark,4);
    for(let j=1;j<cord.length;j++){
      const a=cord[j-1],b=cord[j];
      coverLimit(L,lerp(a,b,.5),near(a,b)*.5+.031,min(a[2],b[2])-.061,max(a[2],b[2])+.061);
    }
    const n=index===6?2:4;
    for(let i=0;i<n;i++){
      const tx=t=>.096+floor(2*i/n)*.553+(i%(n/2)+.086+.821*t)*.51/n;
      const length=1.427+1.184*seed(i,index);
      const cloth=tint(colors[i%colors.length],flax,.154*seed(index,i));
      const point=(x,y)=>{
        const a=tx(x),w=.057*sin(x*16.87+.817*i)+.072*y;
        const d=y*y*(.103+.273*seed(index,i))+.071*y*sin(x*8.246);
        const v=cable(a);
        return [v[0]+cos(A)*(w+d),v[1]+sin(A)*(w+d),v[2]-.053-y*(length-.229*cos(x*7.43+i))];
      };
      // 只在布片实际占据的高度限制背后摄影臂。中跨开口和布下仍可环视。
      for(let j=0;j<3;j++){
        const part=[];
        for(let k=0;k<=3;k++)for(const y of [0,1])part.push(point((j*3+k)/9,y));
        const c=point((j+.5)/3,.621);
        coverLimit(L,c,max(...part.map(p=>hypot(p[0]-c[0],p[1]-c[1]))),
          min(...part.map(p=>p[2])),max(...part.map(p=>p[2])));
      }
      for(let j=0;j<9;j++){
        const a=j/9,b=(j+1)/9,c=tone(cloth,.965+.119*seed(j,i));
        const knot=[0,.165,.239,.764,.824,.873,.923,1];
        for(let k=0;k<7;k++){
          const u=knot[k],v=knot[k+1];
          const pigment=k===4||k===6?flax:k===1||k===5?colors[1]:c;
          m.quad(point(a,u),point(b,u),point(b,v),point(a,v),pigment,M.cloth);
        }
        if(j===0||j===8)rod(m,cable(tx(a)),point(a,.107),.046,wood,M.bark,4);
      }
      const seal=x=>point(x,.481+.077*sin(PI*x));
      for(let j=0;j<5;j++){
        const u=.26+j*.097,b=u+.097;
        const q=seal(u),r=seal(b);
        const stamp=x=>at(x,-.008*cos(A),-.008*sin(A),0);
        m.tri(stamp(q),stamp(r),stamp(point(b,.457)),flax,M.flat);
      }
    }
  }
  // 水热蚀出的针柱。上缘逐角嵌入真实岩盖，下方只垂向泉面与烟口上方的空隙。
  function dripStone(m,L,p,k,l,angle,long){
    const up=L.roof(p[0],p[1]),low=L.ground(p[0],p[1]);
    if(up==null||low==null||L.edge(...p)<2.21||up-low<19.31+long)return;
    const head=up-long,tip=[p[0],p[1],head],n=5+floor(seed(91+l,k)*3);
    const ring=[],r=.218*long*(.776+.663*seed(k+26,l));
    const rock=tint('#624e4d','#5c5255',seed(k,l));
    for(let j=0;j<n;j++){
      const a=T*j/n+angle,d=r*(.651+.567*seed(j,k+19*l));
      const u=polar(p,a,d);
      const h=L.roof(...u);
      if(h==null||abs(h-up)>.374*long)return;
      const base=[u[0],u[1],h+.023],wij=.153*seed(j,k);
      const seam=polar(tip,a+.158,d*(.412+wij),long*(.508+wij));
      const toe=polar(tip,a+.103,d*(.183+wij),long*(.164+.061*sin(a+angle)));
      ring.push({base,seam,toe,c:tint(rock,'#917760',.239+.263*seed(j,angle))});
    }
    // 出檐不是平切口。岩顶各三角片的交界处补一个实顶点，避免两角埋入却在中间脱空。
    const foot=[],cuts=[];
    for(let j=0;j<n;j++){
      const a=ring[j].base,b=ring[(j+1)%n].base;
      const x=(a[0]-L.xmin)/L.step,y=(a[1]-L.ymin)/L.step,dx=(b[0]-a[0])/L.step,dy=(b[1]-a[1])/L.step;
      const div=[];
      for(const [q,s] of [[x,dx],[y,dy],[x-y,dx-dy]]){
        if(!s)continue;
        for(let g=floor(min(q,q+s))+1;g<max(q,q+s);g++)div.push((g-q)/s);
      }
      const arc=[a];let prev=0;
      for(const f of div.sort((u,v)=>u-v)){
        if(f-prev<1e-5||1-f<1e-5)continue;
        const u=mix(a[0],b[0],f),v=mix(a[1],b[1],f),z=L.roof(u,v);
        if(z==null||abs(z-up)>.374*long)return;
        arc.push([u,v,z+.023]);prev=f;
      }
      foot.push(...arc);arc.push(b);cuts.push(arc);
    }
    const ledge=tint(rock,'#958063',.36),bright=tint('#64726e','#99816f',seed(k,l));
    for(let j=0;j<n;j++){
      const x=ring[j],y=ring[(j+1)%n];
      m.tri(x.base,x.seam,y.seam,x.c,M.rock);
      const arc=cuts[j];
      for(let t=1;t<arc.length;t++)m.tri(arc[t-1],y.seam,arc[t],x.c,M.rock);
      m.quad(x.seam,x.toe,y.toe,y.seam,tint(ledge,x.c,.413),M.rock);
      m.tri(x.toe,tip,y.toe,tint(ledge,bright,.377+.412*seed(14,j)),M.rock);
    }
    coverLimit(L,tip,r*1.312,head,up+.023);
    L.hearthData.ribs.push({k,tip,r,foot});
    return tip;
  }
  // 扇菌隐在泉水退后留下的矽华暗边。向岸的一侧收拢，外唇有新旧两道生长纹。
  function pondEar(m,p,a,r,warm,k){
    const n=6+floor(3*seed(k,a)),rise=.941+.49*seed(k,r),parts=[];
    const pale=tint('#a99c74','#e2c890',seed(41,k)),line=tint(pale,'#65877b',.371);
    const gut=tint(ink,warm,.673),stem=polar(p,a,.168*r,.61*rise*r);
    for(let j=0;j<=n;j++){
      const f=j/n-.5,b=a+2.997*f;
      const flare=1.-.86*abs(f)+.108*sin(j*2.33+k);
      const h=rise*(1.+.158*sin(6*b))-.277*f;
      const lip=polar(p,b,flare*r,h*r),lower=at(lip,0,0,-.143*r);
      const band=polar(p,b+.117,flare*r*.813,h*r-.009),fold=polar(p,b-.088,.412*r,(h-.235)*r);
      parts.push({lip,band,lower,fold,glaze:tint(pale,line,.45+.36*cos(b+k))});
    }
    const mark=m.sway;m.sway=-994;
    for(let i=0;i<n;i++){
      const x=parts[i],y=parts[i+1];
      m.tri(stem,x.fold,y.fold,gut,M.flat);
      m.quad(x.fold,x.band,y.band,y.fold,tint(warm,gut,.292*seed(k,i)),M.flat);
      m.quad(x.band,x.lip,y.lip,y.band,x.glaze,M.flat);
      m.quad(x.lip,x.lower,y.lower,y.lip,line,M.flat);
      m.tri(p,y.lower,x.lower,tint(gut,warm,.279+.535*seed(i,k)),M.flat);
    }
    for(const cut of [parts[0],parts.at(-1)]){
      m.tri(p,stem,cut.fold,gut,M.flat);
      m.quad(p,cut.fold,cut.band,cut.lower,gut,M.flat);
      m.tri(cut.band,cut.lip,cut.lower,line,M.flat);
    }
    m.sway=mark;
  }
  function coolingSpring(m,L,count){
    const {ribs,drips,mats}=L.hearthData;
    const group=(p,k,a,r)=>{
      let tip;
      for(let n=0;n<5&&count()<182611;n++){
        const shift=n?(.377+.412*n)*r:0;
        const q=polar(p,a+sin(n)*.113,shift);
        const h=r*(n?.56+.964*seed(k,n):1.731);
        const stone=dripStone(m,L,q,k,n,a,h);
        if(!n)tip=stone;
      }
      return tip;
    };
    // 唯一会滴水的主尖必须既有真实水落点，又没有跨过工位、屋脊或桥梁。
    for(const [k,w] of L.sheets.entries()){
      for(let n=0;n<21;n++){
        const a=seed(k,n)*T,d=.357+.312*seed(n+19,k);
        const p=[w.x+w.rx*d*cos(a),w.y+w.ry*d*sin(a),w.z];
        const water=L.water(...p);
        if(water==null||abs(water-w.z)>.002||L.ground(...p)>w.z-.311||
          !avoid(L,p,1.347)||L.clear(...p)<2.31||L.pins.some(t=>near(center(t),p)<4.273))continue;
        const q=group(p,k,a+.581,1.343+.472*seed(k,42));
        if(!q)continue;
        drips.push({k,tip:q,water});
        break;
      }
    }
    let n=0;
    for(const vent of L.hearthData.vents){
      if(vent[3]!==1&&vent[3]!==2||n>=6||ribs.length>64)continue;
      if([L.start,L.end].some(t=>near(center(t),vent)<12.))continue;
      const k=61+n++,a=.661*sin(k)-.156;
      group(vent,k,a,1.183+.594*seed(k,a));
    }
    // 每次遍历每池只试一簇。近岸水温、露石坡度和落脚余量共同决定能不能长。
    for(let j=0;j<4;j++)for(const [k,w] of L.sheets.entries())for(let i=0;i<13&&count()<183556;i++){
      const id=k*1000+j*73+i,a=.616*k+2.37*j+1.869*i;
      const r=.82+.431*seed(id,k);
      const p=ground(L,w.x+w.rx*r*cos(a),w.y+w.ry*r*sin(a),-.073);
      if(!safeEdge(L,p,.532)||L.water(...p)!=null||abs(w.z-p[2])>1.413||mats.some(b=>near(p,b.p)<2.234))continue;
      const v=polar(p,a+PI,1.53);
      if(L.water(...v)==null)continue;
      const b=a+PI*.643,h=.249+.197*seed(k,j),q=base(L,polar(p,b,.332*h),-.074);
      if(!q||abs(q[2]-p[2])>.216||L.water(...q)!=null)continue;
      const c=tint('#a37145','#587665',seed(k,j));
      seep(m,L,p,h*1.454,.162,id,true);
      pondEar(m,p,b,h,c,id);
      pondEar(m,q,b-1.75,h*(.484+.383*seed(j,k)),tint(c,bone,.281),id+1);
      mats.push({k,p,q,h});
      break;
    }
  }
  function condense(m,L,eye,t,eco,remaining){
    const damp=sat(eco.wet??.617)*sat(eco.channel??.67);
    if(damp<.039)return;
    for(const {k,tip,water} of L.hearthData.drips){
      if(remaining()<34||near(tip,eye)>32.4)continue;
      const speed=3.469+.781*seed(k,107),f=frac(t/speed+seed(137,k));
      const width=ease((damp-.039)/.274)*sat((32.4-near(tip,eye))/8.217);
      if(width<.01)continue;
      const p=at(tip,0,0,-.117),mark=m.sway;
      m.sway=-993;
      if(f<.871){
        const growth=ease(f/.682),travel=sat((f-.53)/.341);
        const r=(.035+.017*growth)*width;
        const z=mix(p[2],water+.073,travel*travel);
        if(near(eye,[p[0],p[1],z])>.789){
          const head=[p[0],p[1],z+.069+.107*growth],low=[p[0],p[1],z-.167*growth];
          for(let j=0;j<5;j++){
            const a=j*T/5,b=(j+1)*T/5,u=polar([p[0],p[1],z],a,r),v=polar([p[0],p[1],z],b,r);
            m.tri(u,v,head,'#a5b4a9',M.flat);m.tri(v,u,low,'#607d7f',M.flat);
          }
        }
      }else{
        const v=(f-.871)/.129,r=.049+.455*v,w=.047*width*(1.-v);
        const land=[p[0],p[1],water+.031];
        for(let j=0;j<13;j++){
          const a=T*j/13,b=T*(j+1)/13;
          const x=polar(land,a,r),y=polar(land,b,r);
          if(L.water(...x)==null||L.water(...y)==null)continue;
          m.quad(x,polar(land,a,r+w),polar(land,b,r+w),y,'#638281',M.flat);
        }
      }
      m.sway=mark;
    }
  }
  // 接口跨过岩顶的网格线时取真实标高。两个端点贴合了，中间仍可能露出半格天光。
  function traceRoof(L,p,q,x,stamp){
    const A=p.p,B=q.p,g=L.step,x0=(A[0]-L.xmin)/g,y0=(A[1]-L.ymin)/g;
    const dx=(B[0]-A[0])/g,dy=(B[1]-A[1])/g,knots=[];
    for(const [start,d] of [[x0,dx],[y0,dy],[x0-y0,dx-dy]]){
      const stop=start+d;
      for(let j=floor(min(start,stop))+1;j<max(start,stop);j++){
        const f=(j-start)/d,point=lerp(A,B,f),roof=L.roof(...point);
        if(roof!=null&&roof>point[2]-.004){
          point[2]=roof+.021;knots.push({p:point,n:normal(...lerp(p.n,q.n,f)),c:lerp(p.c,q.c,f),f});
        }
      }
    }
    let prev=p,lastT=0,extra=0;
    for(const cur of knots.sort((a,b)=>a.f-b.f)){
      if(cur.f-lastT<.00001||cur.f>.99999)continue;
      stamp(prev,cur,x);prev=cur;lastT=cur.f;extra++;
    }
    stamp(prev,q,x);
    return extra;
  }
  // 沿倾斜洞顶流下的水在同一条线上留下波浪状薄幔。靠墙的铁色旧层暗，末端湿亮。
  // 没有光源，阴晴、窑火和转身时的反射仍要听本层光照。
  function flowstone(m,L){
    const old=m.sway;
    m.sway=-992;
    const stamp=(a,b,c)=>m.triN(a.p,b.p,c.p,a.n,b.n,c.n,a.c,b.c,c.c,M.rock);
    for(const [x,y,length,height,n,k] of [
      [-6.67,-61.3,10.46,7.51,23,17],[-3.743,-63.56,5.71,5.07,13,23],[2.127,-64.527,7.268,5.632,23,21],
      [7.936,-63.148,4.482,5.256,15,26],[12.831,-59.412,4.533,3.892,11,27],
      [33.188,-28.421,6.432,6.45,11,13],[-18.44,45.16,4.194,5.36,8,9],[38.54,43.78,4.48,6.67,8,8]
    ]){
      const z=L.roof(x,y);
      const angle=k===21?2.744:k===26?-1.798:k===27?-1.433:atan2(L.roof(x,y-1)-L.roof(x,y+1),L.roof(x-1,y)-L.roof(x+1,y));
      const cs=cos(angle),sn=sin(angle),strata=[],center=[x,y,z];
      let low=z,high=z,r=0,clear=true;
      for(let j=0;j<=n;j++){
        const t=(j+.378*(seed(k,j)-.5))/n,reach=(t-.5)*length;
        const tooth=.322+.411*seed(k-11,j)+.167*cos(2.28*reach+k)+.123*sin(3.18*reach-k);
        const skirt=.481*sin(t*5.2+k)+.216*sin(k+.92*reach)+.196*cos(3.616*reach);
        const lobe=.157+.843*max(0,sin(PI*t))**.529;
        const press=height*lobe*(.582+.603*tooth);
        // 流石的根部向母岩展开，单独一圈发白的石柱会像被钉上去。
        const width=.087+.579*lobe*(.756+.397*seed(j,k));
        const spine=[x+reach*cs-skirt*sn,y+reach*sn+skirt*cs,z];
        const peak=.461+.271*seed(j,k+711),glass=seed(k,j+31);
        const row=[];
        for(const [w,h,a,col] of [[-1,0,-1,'#61504a'],[-.631,peak,-.913,'#97765c'],[.076,1,.178,'#c9ac84'],
          [.652,peak+.058,.913,'#aa835c'],[1,0,1,'#584744']]){
          const lean=width*(w*(h===0?1.554:1)+h*(.39*sin(j+k)+.206*skirt)),p=at(spine,-sn*lean,cs*lean,0);
          const roof=L.roof(...p),g=L.ground(...p);
          p[2]=roof+(h===0?.018:-press*h);
          if(g==null||roof==null||p[2]<g+21.6||L.edge(...p)<2.748)clear=false;
          low=min(low,p[2]);high=max(high,p[2]);r=max(r,hypot(x-p[0],y-p[1]));
          const bend=.267*sin(1.84*j+k);
          const normalTip=normal(-sn*a+cs*bend,cs*a+sn*bend,h===1?-1:h===0?-1.381:-.217);
          const old=tint('#42353a','#716061',.38+.21*sin(x+y));
          const c=tone(tint(tint(old,col,h===0?.038:h===1?.766:.587),'#999582',.185*glass),.881+.214*glass);
          row.push({p,n:normalTip,c});
        }
        strata.push(row);
      }
      if(!clear)continue;
      for(let i=1;i<strata.length;i++){
        const p=strata[i-1],q=strata[i];
        traceRoof(L,p[0],q[0],p[1],stamp);stamp(q[0],q[1],p[1]);
        for(let j=1;j<3;j++){
          stamp(p[j],q[j],p[j+1]);stamp(q[j],q[j+1],p[j+1]);
        }
        stamp(p[3],q[3],q[4]);traceRoof(L,q[4],p[4],p[3],stamp);
      }
      for(const row of [strata[0],strata[n].slice().reverse()]){
        stamp(row[2],row[1],row[0]);traceRoof(L,row[0],row[4],row[2],stamp);stamp(row[4],row[3],row[2]);
      }
      coverLimit(L,center,r,low,high);
    }
    m.sway=old;
  }
  // 冷凝水从两座蒸棚后檐沿坡散去。按实际高差选出水的一侧，用低陶片夹住被雨刷开的泥线。
  function rills(m,L){
    const sw=m.sway;
    for(const yard of L.hearthData.yards){
      const f=local(yard.p,yard.a),at=(x,y)=>base(L,f(x,y));
      const side=yard.down=at(3.28,-1.989)[2]<=at(-3.28,-1.989)[2]?1:-1;
      // 只有坡下承压的背柱做替木。短箍收在原来柱座的实体里，另一侧完整。
      const fall=at(-side*3.563,-1.187)[2]-at(side*3.563,-1.187)[2];
      if((fall>3.1&&yard.job==='vat')||(fall>1.782&&yard.job==='pack'&&side<0)){
        const x=side*3.563,y=yard.job==='vat'?-1.15:-1.187;
        const z=at(x,y)[2]-yard.p[2]+1.029,span=min(2.827,1.278+.309*fall);
        slab(m,f,x-.115,y-.269,z,x+.117,y-.119,z+span,'#ad7950',M.plank);
        for(const dz of [.151,span-.303]){
          slab(m,f,x-.127,y-.284,z+dz,x+.13,y-.142,z+dz+.139,'#544441',M.metal);
          rod(m,f(x,y-.279,z+dz+.07),f(x,y-.309,z+dz+.07),.046,strap,M.metal,5);
        }
      }
      if(yard.job!=='vat')continue;
      let oldRow;
      const bed=[],n=14,rnd=(2.882+2.616*cos(yard.a)+sin(yard.a))/7;
      for(let j=0;j<=n;j++){
        const t=j/n,x=side*(t*7.524-3.381);
        const y=-2.011-.066*sin(t*12+rnd*7)-.476*t**7;
        const p=at(x,y),width=.102+.042*sin(12*t)+.141*t+.039*seed(j,rnd);
        if(!p||L.water(...p)!=null||L.clear(...p)<2.584)break;
        // 只能向低处排水。坡度倒转时停在上一片碎砖，不强抬水线。
        if(bed.length&&p[2]>bed.at(-1)[2]-.009)break;
        bed.push(p);
        const shift=(u,h)=>base(L,f(x,y+u),h);
        // 出口的瓦沿埋进碎土。风干和破损程度逐段改变，最湿的角露出旧瓦的粗砂胎。
        const end=min(1,min(j,n-j)*.841);
        const grade=end*(1.-.393*ease((j-n+5)*.331)),tip=seed(j,38+rnd),heel=seed(7+rnd,j);
        const up=shift(width,.017*end),lip=shift(width+.059+.101*tip,(.059+.071*tip)*grade),outer=shift(width+.221,-.14-.024*tip);
        const low=shift(-width,.016*end),b=shift(-width-.063-.117*heel,(.053+.083*heel)*grade),root=shift(-width-.279,-.141-.019*heel);
        const row=side===-1?[outer,lip,up,low,b,root]:[root,b,low,up,lip,outer];
        if(!row.every(Boolean)){bed.pop();break;}
        if(j>0){
          const newClay=j===3||j===9+(yard.a>3?2:0);
          const brick=newClay?'#b06c42':tint('#735039','#875846',seed(j,313));
          const old=oldRow;
          for(const k of [0,3]){
            // 沟底保留天然土，瓦片一块块沿着落差安放，每一块两侧都埋实。
            const colour=tint(brick,k===0?lime:shadow,.104+.275*seed(k,j+17*yard.a));
            const l=.028+.094*seed(k+j,97),r=.966-.076*seed(k+j,17);
            const place=(t,w,top)=>{
              const u=lerp(old[k+w],row[k+w],t);
              const side=t<.5?-1:1;
              const foot=h(L,old[k+w]),toe=h(L,row[k+w]);
              const crust=max(.0,mix(old[k+w][2]-foot,row[k+w][2]-toe,t));
              const press=.042*side*(seed(k+j,w)-.5);
              const a=lerp(u,w===1?lerp(old[k],row[k],t):lerp(old[k+1],row[k+1],t),press);
              return base(L,a,w===1?top*crust:w===(k?2:0)?-.114:-.062);
            };
            const tile=[[l,.514],[.361+.272*seed(k+13,j),1],[r,.589]].map(([t,top])=>
              [place(t,0,top),place(t,1,top),place(t,2,top)]);
            if(tile.some(s=>!s.every(Boolean)))continue;
            m.sway=-994;
            for(let i=1;i<tile.length;i++){
              const a=tile[i-1],b=tile[i];
              const c=tone(colour,i===2?1.063:.907);
              m.quad(a[0],a[1],b[1],b[0],c,M.stone);
              m.quad(a[1],a[2],b[2],b[1],tint(c,ink,.131),M.stone);
            }
            m.tri(...tile[0],shadow,M.stone);
            m.tri(tile[2][2],tile[2][1],tile[2][0],shadow,M.stone);
            m.sway=sw;
          }
        }
        oldRow=row;
      }
      // 沟口散落的两三片旧瓦嵌进泥里，保留内侧贯通的水线。
      for(let j=0;j<bed.length;j++){
        const q=bed[j];
        if(j<3||j%5!==0&&j<n-2)continue;
        const across=.36+.087*seed(j,rnd),grain=.074+.099*seed(j,rnd+31);
        const spin=yard.a+.243*seed(j,23);
        const core=base(L,polar(q,spin+PI,across),.052+.073*seed(j,3));
        if(!core)continue;
        const loop=[];
        for(let i=0;i<6;i++){
          const b=base(L,polar(core,i*T/6+spin,grain*(.72+.58*seed(j,i))),-.057);
          if(!b)break;
          loop.push(b);
        }
        if(loop.length===6)for(let i=0;i<6;i++)
          m.tri(loop[i],loop[(i+1)%6],core,tint('#735f4b','#af7751',.124+.432*seed(j,i)),M.rock);
      }
      yard.rill=bed;
    }
    m.sway=sw;
  }
  // 崖脚的低层被泡松，灰渣和小石累在阴面。内沿贴实壁片，朝路一侧一律收回到脚踝以下。
  function mantle(m,L,count){
    const R=L.wallRibs;if(!R?.points)return;
    const {points:P,row}=R,prior=m.sway;
    const anchors=[[16.1,-26.45,6.7],[39.24,-75.6,6.4],[-31.88,-64.18,6.1],
      [-49.5,-40.21,6.4],[14.2,-31.5,5.2],[9.13,-61.33,4.8],[-37.35,-61.02,5.37],[24,-63,5.6],
      // 荒坡的旧坍口、集露沟与窑街后坡。入口和住户门槛处不堆石。
      [42.04,-42.26,10.82],[23.24,-6.81,8.27],[-76.74,56.34,7.211],[-21.09,-76.61,8.65],
      [-35.36,-93.39,7.11],[9.18,7.67,8.63],[83.79,-16.18,7.23],[6.03,-102.84,7.1],
      [35.25,67.31,7.6],[-78.17,55.17,6.91],[-22.37,-73.82,7.31],[45.41,-36.88,6.63],
      // 晒场背墙与窑口背后的阴坡。某段壁壳已有覆盖时由下方共用的端点索引跳过。
      [17.04,-20.82,8.611],[53.86,-63.74,6.361],[15.9,-67.44,7.151],[44.03,-71.816,9.292],[60.93,-61.91,6.158]];
    const q=i=>[P[i],P[i+1],P[i+2]];
    const used=new Set(),key=i=>P[i]+'/'+P[i+1];
    const edges=new Map();
    // 三角裁切所得的线段绕向会改变。按共顶点续接，两侧均可向前走。
    const other=i=>i%row?i-3:i+3;
    for(let i=0;i<P.length;i+=row){
      const add=i=>{
        const id=key(i);
        if(!edges.has(id))edges.set(id,[]);
        edges.get(id).push(i);
      };
      add(i);add(i+3);
    }
    m.sway=-995;
    for(const [code,[x,y,span]]of anchors.entries()){
      let first=-1,distance=4.27;
      for(let i=0;i<P.length;i+=row){
        const d=hypot(P[i]-x,P[i+1]-y);
        if(d<distance&&!used.has(i)){distance=d;first=i;}
      }
      if(first<0)continue;
      const coal=code>=8,chain=[first];
      let last=first,length=0;
      while(length<span*(coal?.62:1.)&&chain.length<10){
        const end=other(last),step=near(q(last),q(end));
        const next=edges.get(key(end))?.find(k=>k!==end);
        if(next==null||used.has(next)||used.has(other(next))||step>2.721||chain.includes(next)||chain.includes(other(next)))break;
        chain.push(next);length+=step;last=next;
      }
      if(coal)while(length<span&&chain.length<17){
        const b=chain[0],neighbor=edges.get(key(b))?.find(k=>k!==b);
        if(neighbor==null||used.has(neighbor)||used.has(other(neighbor)))break;
        const prev=other(neighbor),step=near(q(b),q(prev));
        if(chain.includes(prev)||chain.includes(neighbor)||step>2.721)break;
        chain.unshift(prev);length+=step;
      }
      if(chain.length<4||length<2.1)continue;
      const trim=chain.slice(0,1+floor((183531-count())/8));
      if(trim.length<4||count()>183507)break;
      const band=[];
      // 潮色只沿能接到泉雾的向坡缓慢展开。旱处的浅色物是被崖面挡住的窑灰和钙壳。
      let wet=.0;
      const root=q(first);
      for(const w of L.sheets){
        const distance=hypot((x-w.x)/w.rx,(y-w.y)/w.ry);
        wet=max(wet,ease((2.261-distance)/1.474)*ease((10.7-abs(w.z-root[2]))/8.216));
      }
      let sign=1;
      for(const [j,i] of trim.entries()){
        const a=q(i),start=q(trim[max(0,j-1)]),end=q(j+1<trim.length?trim[j+1]:other(i));
        const dx=end[0]-start[0],dy=end[1]-start[1],w=hypot(dx,dy);if(w<.01)break;
        const tx=dy/w,ty=-dx/w;
        if(!j)sign=L.edge(a[0]+tx*.625,a[1]+ty*.625)>=0?1:-1;
        const u=tx*sign,v=ty*sign,k=j/(trim.length-1),side=sin(k*PI);
        const rnd=seed(i,code),rise=.386+1.517*rnd+1.522*side;
        const step=(t,h)=>base(L,at(a,t*u,t*v,0),h*side-.173*(1.-side));
        const ripple=.411*sin(a[0]*1.366-.772*a[1])+.264*cos(.741*a[0]+1.113*a[1]);
        const offset=coal?(1.61+.293*rnd+.694*ripple)*(.224+.739*side):
          (1.273+.521*rnd+.534*cos(k*7.7))*(.162+.827*side);
        // 反斜岩面在地面边界之外，松动石料必须堆在真实谷底。内沿取墙基入土点，
        // 比单精度壁片向内收0.000071 格，防止浮点误差把零点算在斜坡外。
        const cap=at(a,.000071*u,.000071*v,0);
        if(h(L,cap)==null)break;
        const roots=[cap,step(.037+.173*side,(coal?.811:.392)+.536*rise),step(.425*offset,.223+.113*rnd),
                     step(.706*offset,.051+.176*rnd),step(offset,-.256)];
        if(roots.some(p=>!p||!Number.isFinite(p[2])||L.water(...p)!=null||L.clear(...p)<3.126||keptClear(p[0],p[1])))break;
        if(j>0&&j<trim.length-1&&L.edge(...roots[3])<.083)break;
        const ash=tint('#5e5052','#79604a',rnd);
        const moist=wet>.22;
        const lip=coal?tint(ash,moist?'#8c9c6a':'#ba8e5d',.427+.334*seed(4,i)+ripple*.241):
          tint(ash,moist?'#758163':'#ae8761',.268+.62*seed(6,i));
        const clay=tint(ash,'#493c46',.44),moss=tint(clay,'#666849',moist?.917:.319);
        band.push(roots.map((p,t)=>({p,n:normal(u,v,[.273,.485,1.031,2.161,3.726][t]),
          c:[tone(clay,.725),ash,lip,moss,tone(ash,.589)][t]})));
      }
      if(band.length!==trim.length)continue;
      // 高差最大的岩坡在两段之间还有一条切沟。底脚沿实地再采样，不能只埋两端。
      for(let j=1;j<band.length;j++){
        const a=band[j-1][4].p,b=band[j][4].p;
        let drop=.0;
        for(let k=1;k<12;k++){
          const p=lerp(a,b,k/12),floor=L.ground(...p);
          if(floor!=null)drop=max(drop,p[2]-floor+.133);
        }
        if(drop>0){a[2]-=drop;b[2]-=drop;}
      }
      for(const i of trim){used.add(i);used.add(other(i));}
      for(let j=1;j<band.length;j++)for(let k=0;k<4;k++){
        const a=band[j-1],b=band[j];
        const tri=(x,y,z)=>m.triN(x.p,y.p,z.p,x.n,y.n,z.n,x.c,y.c,z.c,M.rock);
        tri(a[k],a[k+1],b[k+1]);tri(a[k],b[k+1],b[k]);
      }
    }
    m.sway=prior;
  }
  // 热泉侧顺坡收泥，晒窑侧在架下留灰。没有一套沿墙排满的货摊。
  // 只有实际能放、远离路心和工作点的墙外小片才用，桌脚和底座逐角埋入原坡。
  const sites=[
    [1,5.324,-1.236,.871,1.161,'firing'],[2,5.325,-1.327,1.091,1.211,'slip'],
    [3,5.437,-1.232,.997,1.127,'skid'],[4,-5.447,-.741,1.148,1.313,'sieve'],
    [5,5.294,-1.481,.911,1.183,'firing'],[6,-5.445,-.757,1.016,1.172,'skid']
  ];
  function outsideWork(m,L,data){
    const work=data.bays=[];
    for(const [slot,x,y,rx,ry,job] of sites){
      const yard=data.yards[slot],f=local(yard.p,yard.a);
      const q=base(L,f(x,y));if(!q)continue;
      const build=local(q,yard.a);
      let low=1e6,hi=-1e6,free=true;
      for(const a of [-1,0,1])for(const b of [-1,0,1]){
        const p=base(L,build(rx*a,ry*b));
        if(!p||L.clear(...p)<3.25||L.edge(...p)<1.244||L.water(...p)!=null||
          L.pins.some(r=>hypot(p[0]-r.u,p[1]-r.v)<4.822)){free=false;break;}
        low=min(low,p[2]-q[2]);hi=max(hi,p[2]-q[2]);
      }
      if(!free||hi-low>4.57)continue;
      const h=hi+(job==='firing'?.276:job==='skid'?.369:job==='slip'?.416:.664);
      const rack={slot,x,y,rx,ry,job,q,a:yard.a,h};
      const old=m.sway;m.sway=-995;
      // 承台使用已烧过的废砖。四角根据地面各取高度，斜坡只垫高低边。
      for(let j=-1;j<=1;j++)for(const side of [-1,1]){
        const x0=side>0?-.034:-rx*.982,x1=side>0?rx*.986:.039;
        const y0=ry*(j-.497)*.657-.014,y1=ry*(j+.5)*.657;
        const corners=[[x0,y0],[x1,y0],[x1,y1],[x0,y1]];
        const frame=(dz,c)=>{
          const a=corners.map(([x,y])=>base(L,build(x,y),-.349));
          const b=corners.map(([x,y],k)=>build(x*(.937+.042*seed(k,j)),y*.974,dz+.027*sin(k+j)));
          const end=corners.map(([x,y])=>build(.924*x,.917*y,h-.116));
          // 先压实高侧，旧窑垫石向上内收，在松动的横缝下留一圈深色肩口。
          const tall=dz-Math.min(...a.map(p=>p[2]-q[2]))>.393;
          const seam=a.map((p,i)=>lerp(p,b[i],.547+.156*sin(side+j*21+i*3)));
          const notch=seam.map((p,i)=>lerp(lerp(p,b[i],.169),build(0,0,p[2]-q[2]),.051+.03*seed(i,j)));
          for(let k=0;k<4;k++){
            const n=(k+1)%4;
            if(tall){
              m.quad(a[k],a[n],seam[n],seam[k],c,M.stone);
              m.quad(seam[k],seam[n],notch[n],notch[k],tone(c,.721),M.stone);
              m.quad(notch[k],notch[n],b[n],b[k],tint(c,sand,.098+.237*seed(j+k,slot+3)),M.stone);
            }else m.quad(a[k],a[n],b[n],b[k],c,M.stone);
            m.quad(b[k],b[n],end[n],end[k],tint(c,pale,.224),M.stone);
          }
          m.quad(...end,tint(c,ink,.214),M.stone);
        };
        frame(h-.289-.15*seed(j+.61,slot*side),tint('#574746','#a3744d',seed(slot+j*4,side)));
      }
      m.sway=-994;
      for(let j=-1;j<=1;j++){
        const c=tint(wood,job==='firing'?shadow:bone,.087+.173*seed(slot,j));
        slab(m,build,-rx*.971,(j-.494)*ry*.67,h-.173,rx*.971,(j+.494)*ry*.67,h,c,M.plank);
      }
      const high=h+yardTool(m,L,build,h,job,slot);
      // 受力平面与实体使用同一块承台。只将四个圆形截面加在台座周围。
      const r=hypot(rx*.5,ry*.5)+.016;
      for(const i of [-1,1])for(const j of [-1,1])
        solid(L,build(i*rx*.5,j*ry*.5,low-.39),r,high-low+.448);
      m.sway=old;
      rack.high=high;
      work.push(rack);
    }
  }
  function yardTool(m,L,f,h,job,slot){
    if(job==='slip'||job==='sieve'){
      // 用过的碎陶先在低槽泡开，有泥水的一边放筛子，另一边适合把它倒扣晾干。
      const sift=job==='sieve',x=sift?.141:-.126,y=sift?.105:-.12;
      const q=f(x,y,h);
      const c=sift?'#987151':'#7a795e';
      const bowl=[[.676,-.023,ink],[.767,.16],[.827,.813],[.849,.98,shadow],
        [.863,1.062,flax],[.774,1.097,bone],[.752,.932,clay],[.713,.683,shadow]];
      m.sway=-993;
      wheel(m,q,bowl,c,M.plaster,13);
      m.sway=-994;
      for(let i=0;i<13;i++){
        const point=j=>polar(q,(j%13)*T/13,.746,.711+.031*cos(4*(j%13)));
        m.tri(point(i),point(i+1),at(q,0,0,.698),sift?'#946e41':'#bd894b',M.plaster);
      }
      // 粗筛有边框和交叉竹篾。两端俯仰跟着同一根搭在槽沿上的支木。
      const d=.271*(sift?-1:1);
      const s=(u,v,w)=>f(x+u+.047,y+v,h+1.138+w+d*v);
      for(const i of [-1,1]){
        // 横木压在外沿上，向外露出一截。
        slab(m,f,x-.865,y+i*.46-.043,h+1.047,x+.896,y+i*.46+.043,h+1.192,flax,M.plank);
      }
      const prop=sift?-.451:.451;
      for(const u of [-.508,.508])slab(m,f,x+u-.027,y+prop-.041,h+1.171,x+u+.119,y+prop+.041,h+1.447,shadow,M.plank);
      const a=s(-.531,-.454,.19),b=s(.532,-.454,.19),c0=s(.532,.454,.19),e=s(-.531,.454,.19);
      const corners=[a,b,c0,e];
      for(let i=0;i<4;i++)rod(m,corners[i],corners[(i+1)%4],.053,i%2?copper:wood,M.plank,4);
      for(let j=-4;j<=4;j++){
        const u=.111*j,v=.098*j;
        rod(m,s(u,-.47,.19),s(u,.47,.19),.02,wood,M.flat,4);
        rod(m,s(-.541,v,.204),s(.541,v,.204),.022,j%2?flax:lime,M.flat,4);
      }
      return 1.547;
    }
    if(job==='firing'){
      // 火口边留退火的匣钵。半口有冷灰，另半口垫高存放还没受潮的劈柴。
      const q=f(0,-.541,h);
      wheel(m,q,[[.372,-.012],[.44,.113],[.492,.811],[.518,.886,ink],
        [.466,.912,clay],[.39,.661,soot]],'#7c5943',M.flat,9);
      for(let i=0;i<9;i++)
        m.tri(polar(q,T*i/9,.433,.693),polar(q,T*(i+1)/9,.433,.693),at(q,-.133,0,.864),'#907f6b',M.flat);
      for(const side of [-1,1]){
        const x=side*.697;
        slab(m,f,x-.057,.014,h-.017,x+.057,.979,h+.792,shadow,M.plank);
        rod(m,f(x-.12,.053,h+.653),f(x-.09,.967,h+.714),.043,ink,M.flat,4);
      }
      return 6.5*.149*K;
    }
    const high=slot===6?1.32:1.097;
    // 器皿运出前套上草箍。最下一层宽，叠筐时篾条和绞绳落到木屐板上。
    for(const u of [-.757,.757])slab(m,f,u-.087,-1.05,h,u+.087,1.05,h+.213,wood,M.plank);
    slab(m,f,-.913,-.918,h+.204,.913,.918,h+.346,indigo,M.plank);
    const q=f(0,0,h+.343);
    wheel(m,q,[[.564,-.028],[.694,.13],[.813,.587*high],[.879,.894*high,shadow],
      [.871,high,flax],[.752,high,bone],[.766,.669*high,ink]],'#987245',M.cloth,11);
    for(let i=0;i<11;i++){
      const a=T*i/11;
      rod(m,polar(q,a,.618,.031),polar(q,a,.874,.973*high),.036,i%2?flax:wood,M.flat,4);
    }
    const b=slot===6?blue:clay;
    wheel(m,q,[[.782,.749*high],[.663,.977*high],[.517,1.114*high],[.234,1.24*high]],b,M.flat,11);
    for(let j=0;j<11;j++)m.tri(polar(q,j*T/11,.234,1.24*high),polar(q,(j+1)*T/11,.234,1.24*high),at(q,0,0,high*1.233),tone(b,.627),M.flat);
    for(let j=0;j<2;j++){
      const d=PI*j*.5+.442;
      P.CITY.rootLine(m,[polar(q,d,.843,high*.906),polar(q,d,.481,high*1.17),
        at(q,0,0,high*1.252),polar(q,d+PI,.481,high*1.17),polar(q,d+PI,.843,high*.906)],
        .048,.043,flax,M.cloth,3);
    }
    return high*1.312+.41;
  }
  // 冷灰侧堆放窑中可用的引柴，随流域内真实余量和居民取用减少。未给存档另造一份库存。
  function yardFuel(m,data,eye,eco,remaining){
    const sticks=min(10,max(0,Math.ceil(sat(eco.fuel||0)*10-.01)));
    if(sticks===0)return;
    for(const b of data.bays||[]){
      if(b.job!=='firing'||near(eye,b.q)>72.1||remaining()<20*sticks)continue;
      const f=local(b.q,b.a),r=.149,w=sqrt(3)*r;
      for(let i=0;i<sticks;i++){
        // 劈柴沿面交叠。先搭底下四截，再往上靠，让柴垛有承重而不是排空的杆。
        const level=i<4?0:i<7?1:i<9?2:3;
        const x=(i-[0,4,7,9][level]-.5*(3-level))*w;
        const z=b.h+r*K*(1+1.5*level)-.004;
        const col=i%3?wood:'#60463b',n=i+b.slot*17;
        const row=y=>Array.from({length:6},(_,j)=>{
          const a=T*j/6-PI/2;
          return f(x+r*cos(a),y,z+r*K*sin(a));
        });
        const a=row(.038+.086*seed(n,51)),v=row(1.026-.12*seed(n,2));
        for(let k=0;k<6;k++){
          const j=(k+1)%6;
          m.quad(a[k],a[j],v[j],v[k],k===2?copper:col,M.bark);
        }
        for(let k=1;k<5;k++){
          m.tri(a[0],a[k],a[k+1],tint(wood,bone,.364+.139*seed(n,15)),M.flat);
          m.tri(v[0],v[k+1],v[k],tint(wood,bone,.299+.203*seed(n,46)),M.flat);
        }
      }
    }
  }
  // 旧喷口冷却后的钙华沿坡成簇。底部踩进原岩，中段收颈，脊线按侧谷排水方向分枝。
  // 上部灰白的是最后一轮漫流留下的亮边。深色带沿台阶下侧连续，不把每颗岩头染亮。
  function aprons(m,L,state,before){
    const fields=[];
    const shed=state.yards[4],place=local(shed.p,shed.a),save=m.sway;
    const heads=[
      [22.732,.57,2.826,6.812,18,-.249,3],
      [14.412,-25.88,3.013,11.542,17,.244,13],
      [3.521,16.521,1.514,3.051,13,.216,6],
      [-11.23,19.609,1.699,3.316,9,-.777,9]
    ];
    m.sway=-993;
    for(const [x,y,r,h0,count,a,k] of heads){
      const p=base(L,place(x,y));
      if(!p||L.water(...p)!=null||L.clear(...p)<3.87+r||L.edge(...p)<r+.562||!avoid(L,p,r+.381))continue;
      // 沉积平面用同一层标高。侧壁的滴状纵脊在背风侧集中，朝坡脚一边铺开。
      // 有的已经蚀出浅碗，有的只是斜坡上凝成的两道圆唇，不再沿圆锥按层收口。
      const fan=k===13||k===6,dx=cos(a),dy=sin(a),veer=k===9?.285:k===13?-.271:k===6?.412:-.352;
      const center=z=>at(p,r*z*(dx*veer+dy*.296),r*z*(dy*veer-dx*.296),z*h0);
      const wet='#6b564a',iron='#8a593c',cool='#625853',dusk='#474040',cream='#c4a47a';
      const profile=k===3?
        [[1,0,.461,0,dusk],[.963,.176,.186,.073,wet],[.913,.268,.528,.746,cream],[.719,.292,.957,.281,wet],
         [.693,.496,.117,.057,iron],[.695,.552,.832,.863,cream],[.479,.574,.827,.274,cool],
         [.457,.741,.186,.149,iron],[.434,.937,.172,.273,wet],[.366,.997,1.478,.711,cream]]:
        k===13?
        [[1,0,.377,0,dusk],[.981,.161,.284,.181,wet],[.876,.31,.578,.471,iron],[.737,.353,.616,.214,cool],
         [.653,.472,.367,.681,cream],[.531,.551,.429,.236,dusk],[.479,.832,.109,.229,wet],
         [.473,.922,.167,.419,iron],[.391,1,.889,.513,cream]]:
        k===6?
        [[1,0,.416,0,dusk],[.937,.267,.294,.194,cool],[.901,.383,.18,.217,cool],[.868,.484,1.532,.609,cream],
         [.614,.549,1.17,.137,wet],[.424,.789,.147,.187,dusk],[.41,.917,.657,.513,iron],[.359,.969,1.428,.416,cream]]:
        [[1,0,.377,0,dusk],[.788,.34,.657,.167,dusk],[.742,.51,.37,.437,iron],
         [.61,.612,.766,.574,wet],[.583,.783,.514,.318,wet],[.436,.954,.673,.286,cool],[.342,1,1.338,.482,iron]];
      const ring=(size,height,taper,stain,rock)=>{
        const row=[],axis=center(height);
        for(let i=0;i<count;i++){
          const t=i*T/count,b=t+.041*sin(3*t+k),c=cos(b),s=sin(b);
          const fold=.465*sin(t*3+k)+.339*cos(5*t-k*.817)+.24*cos(2*t+.117*k);
          const weather=seed(i+33,k),back=cos(b+1.112*k),pulse=.417*back+.583*fold;
          // 转弯处厚，漫到侧面就变薄。有外卷唇的一侧延续上一阶，背面只留缓坡。
          const wing=ease((s+.66+.23*fold)*.811),rim=tint(dusk,cool,wing*.44);
          const raised=fan?.583+.394*weather+.374*fold:.829+.351*fold;
          const shower=.19+.81*wing,arc=mix(1.-height*(k===9?.818:.536),size,shower);
          const grit=.914+.275*fold+.095*weather+.118*back*height-.077*sin(4*t-2.11*height+k);
          const U=r*arc*grit*c,V=r*arc*grit*s*(fan?.721:.813);
          const q=at(axis,U*dx-V*dy,U*dy+V*dx,0),g=base(L,q);
          if(!g||L.edge(...g)<.563||L.clear(...g)<4||L.water(...g)!=null)return;
          const lean=k===3?.297*c:k===6?-.226*c:.113*s;
          const lip=sat(.221+.779*wing+.329*fold-.23*weather);
          const high=axis[2]+h0*height*((raised-.83)*(k===13?.433:k===9?.492:.26)+lean+.056*sin(b-2.1*height));
          q[2]=height?mix(g[2]+.047,high,ease(height*3.81)*(.811+.189*wing)):g[2]-.651;
          if(q[2]+6.6>L.roof(...q))return;
          const crust=sat(.671*stain*(.4+.6*lip)+.411*fold+.121*back),slime=sat(.529*(weather-.49)-.131*back+.098);
          const pigment=tint(tint(rim,rock,.231+.769*lip),'#a35d34',.182*sat(1.1-weather)+.129*crust);
          const chalk=tint(pigment,k===13?'#cdbb95':'#e6ba83',crust*.526);
          const patina=height<.361?.33*(1.-pulse):slime;
          const b0=b+a+.186*sin(5*t+k)+.418*fold;
          const slope=mix(.619,taper,shower)+.162*fold;
          row.push({p:q,n:normal(cos(b0),sin(b0),slope),c:tone(tint(chalk,'#3d403d',patina),.716+.376*weather)});
        }
        return row;
      };
      const bars=profile.map(q=>ring(...q));
      if(bars.some(q=>!q))continue;
      const peak=center(k===3?.818:k===13?.931:k===6?.916:.889),tip={p:peak,n:[0,0,1],c:col(k===9?'#786049':k===13?'#976944':'#6a5544')};
      let lo=p[2],hi=peak[2],radius=0;
      const tri=(a,b,c)=>m.triN(a.p,b.p,c.p,a.n,b.n,c.n,a.c,b.c,c.c,M.rock);
      for(let j=0;j<bars.length;j++){
        const row=bars[j];
        for(let i=0;i<count;i++){
          const u=(i+1)%count,q=row[i].p;
          if(j){
            const a=bars[j-1][i],b=bars[j-1][u];
            tri(a,b,row[i]);tri(row[i],b,row[u]);
          }
          if(j===bars.length-1)tri(row[i],row[u],tip);
          lo=min(lo,q[2]);hi=max(hi,q[2]);radius=max(radius,hypot(q[0]-p[0],q[1]-p[1]));
        }
      }
      fields.push([p[0],p[1],p[2],radius,h0,k]);
      solid(L,[p[0],p[1],lo],radius-.089,hi-lo+.217);
    }
    // 仅在四处旧泉口周围留下低处湿脚与按缝漫出的浅黄矿皮。
    // 直接烘进同一块地形的顶点，省去每个像素遍历四条地槽，也不为影子再铺一层面。
    const P=m.p,C=m.c;
    for(let i=0;i<before;i++){
      const mat=m.m[i]%32;
      if(mat!==M.soil&&mat!==M.rock)continue;
      const j=i*3,u=P[j],v=P[j+1];
      if(u<5||u>54||v> -14||v< -81)continue;
      const z=P[j+2];
      for(let n=0;n<fields.length;n++){
        const [x,y,b,r,h,t]=fields[n],dx=u-x,dy=v-y;
        if(abs(dx)>4.4*r||abs(dy)>4.4*r)continue;
        const d=hypot(dx,dy)/r;
        if(d>4.4)continue;
        const dz=z-b,fold=sin(u*1.121+v*.699)+.617*cos(.813*u-.913*v);
        const up=ease((dz+1.147)/4.163),deposit=ease(1.-(d+.161*fold)/4.153)*ease((h*1.39-dz)/(h*.623))*ease((dz+6.1)/4.524);
        const edge=sin(.73*dz+.81*fold+t);
        const near=ease((1.788+.08*fold-d)*1.171)*ease((2.319-abs(dz))/1.426);
        const heel=1.-.416*near-.168*deposit;
        const trace=(.427+.34*edge)*deposit*(.41+.59*up);
        C[j]=sat(C[j]*heel+.213*trace);
        C[j+1]=sat(C[j+1]*heel+.134*trace);
        C[j+2]=sat(C[j+2]*heel+.043*trace);
      }
    }
    m.sway=save;
  }
  // 水簸筛的对坡留一段废窑具砌成的晒泥埂。顺着原坡逐段找平，避开泉岸和主路。
  function settle(m,L,state){
    const shed=state.yards[4],T0=local(shed.p,shed.a),old=m.sway;
    const ledges=state.beds=[];
    const loam=tint('#8c553b','#bea576',.338),mud='#7a5044',dark='#413a39';
    const soil=(x,y,d=0)=>base(L,T0(x,y),d);
    const ring=(x,y,w,d,b)=>
      [[-w+b,-d],[w-b,-d],[w,-d+b],[w,d-b],[w-b,d],[-w+b,d],[-w,d-b],[-w,-d+b]]
      .map(([u,v])=>[u+x,y+v]);
    const values=[[-8.08,14.715,1.082,1.241],[-6.015,14.636,1.027,1.249],[-3.863,14.218,1.149,1.197]];
    let previous=0;
    for(const [i,[x,y,w,d]] of values.entries()){
      const edges=ring(x,y,w,d,.204),p=soil(x,y),field=edges.map(q=>soil(...q));
      if(!p||field.some(q=>!q||L.edge(...q)<1.17||L.clear(...q)<3.33||L.water(...q)!=null))return;
      const peak=max(...field.map(q=>q[2]))+.846+(i===2?.047:.304),foot=min(...field.map(q=>q[2]))-.483;
      const z=peak-shed.p[2],mat=local([p[0],p[1],peak],shed.a);
      const b={x,y,w,d,peak,p,foot};
      ledges.push(b);
      const f=(u,v,h)=>mat(u*w,v*d,h);
      m.sway=-994;
      let last=edges.map(q=>soil(...q,-.36));
      function band(row,t,k=0){
        for(let j=0;j<8;j++){
          const l=(j+1)%8;
          m.quad(last[j],last[l],row[l],row[j],tone(t,.764+.278*seed(i*113+j,k)),M.stone);
        }
        last=row;
      }
      const layer=(W,D,H,c,b=.18,tilt=0)=>band(ring(x,y,w*W,d*D,b).map(([u,v],j)=>T0(u,v,z+H+tilt*(seed(i*8+j,34)-.5))),c,H);
      band(last.map((q,j)=>lerp(q,T0(...edges[j],z),.428+.21*seed(j,i))),dark);
      layer(.976,.973,-.716,'#70514a',.197,.166);
      layer(.942,.949,-.617,'#59423f',.213,.128);
      layer(.966,.971,-.558,'#493638');
      layer(.952,.959,-.129,i===1?'#93634c':'#956144');
      // 顶缘用一圈反扣的粗陶片包住砖槽，内侧带水线。不能再把砌墙的灰缝画到整块釉面上。
      m.sway=-994;
      layer(.991,.992,-.099,'#493a37');
      layer(.982,.978,0,'#a47250',.21,.032);
      layer(.75,.786,0,'#b98152',.12,.019);
      layer(.721,.754,-.281,'#66483f',.12);
      m.sway=-995;
      for(let j=0;j<8;j++)m.tri(last[j],last[(j+1)%8],mat(0,0,-.281),i?'#725548':mud,M.soil);
      // 废匣钵只用还完整的一段钵沿做压边。干坯槽的破角用窑砖补，潮湿的上两槽留冲刷痕。
      // 断口和陶片两头都埋进背墙。中间是实心抹土，不能像整排贯通管口。
      m.sway=-994;
      const patches=[
        [[-.563,.199,-.36,-.052],[-.104,.244,-.43,.023],[.266,.093,-.39,-.031]],
        [[-.237,.271,-.414,.031],[.318,.248,-.32,-.043],[.651,.072,-.389,.112]],
        [[-.583,.18,-.397,-.079],[.432,.264,-.387,.031]]
      ][i];
      for(const [j,[X,wide,h,lean]] of patches.entries()){
        const key=43*i+j,height=.119+.069*seed(key,4);
        const fired=tint('#85533f','#bb9370',seed(key,18));
        const row=[[-.989,.139],[-.793,1.029],[.711,.983],[1,.456],[.978,-.818],[.219,-.997],[-.923,-.684]];
        const tile=row.map(([x,z],k)=>{
          const u=X+x*wide,v=h+z*height+lean*x;
          return [f(u,.919,v),f(u,.974+.013*seed(k,key),v),f(X+x*wide*.913,.994+.004*seed(key,k),v+(h-v)*.119)];
        });
        const center=f(X,.996,h);
        for(let k=0;k<tile.length;k++){
          const [a,b,c]=tile[k],[d,e,g]=tile[(k+1)%tile.length];
          m.quad(a,b,e,d,dark,M.stone);
          m.quad(b,c,g,e,tone(fired,.864+.216*seed(j,k)),M.stone);
          m.tri(c,g,center,tone(fired,.873+.036*seed(key,k)),M.stone);
        }
      }
      const X=[.595,-.623,-.109][i],start=[-.572,1.671,.977][i],sweep=[3.624,3.331,4.011][i],n=12;
      const radius=[.184,.191,.216][i],h=[-.405,-.427,-.434][i];
      let prev;
      for(let j=0;j<=n;j++){
        const a=start+sweep*j/n,wear=j===2+i?.021:0;
        const turn=sin(PI*j/n),dept=.926+.086*min(1,turn*3.376);
        const arc=(r,y)=>f(X+r*cos(a),y,h+r*.533*K*sin(a));
        const row=[arc(radius,.901),arc(radius,dept-.011),arc(radius-.024-wear,dept+.002),
          arc(radius-.046-wear,dept-.021),arc(radius-.071,.922)];
        if(prev){
          for(let k=0;k<4;k++){
            const glaze=k===0?mud:k===1?i===2?'#b99b75':'#a89c79':k===2?i===1?'#837b5a':'#988369':'#50473c';
            m.quad(prev[k],prev[k+1],row[k+1],row[k],tone(glaze,.829+.151*sin(a)+.061*seed(k,j)),M.stone);
          }
        }
        prev=row;
      }
      m.sway=-995;
      if(i){
        // 槽缘过高差的木槛换成包铜吐泥口。先平搭到上口内缘，再折下到次槽。
        const course=[...previous,T0(x-.826*w,y-.371*d,z+.189),T0(x-.654*w,y-.371*d,z+.104)];
        const atSide=(q,w,h)=>at(q,w*cos(shed.a),w*sin(shed.a),h);
        let last;
        for(const center of course){
          const row=[[-.154,.083],[-.108,.117],[-.098,0],[.098,0],[.108,.117],[.154,.083],[.154,-.093],[-.154,-.093]]
            .map(([w,h])=>atSide(center,w,h));
          if(last){
            for(let j=0;j<8;j++){
              const next=(j+1)%8;
              m.quad(last[j],row[j],row[next],last[next],j===2?ink:j===0||j===4?copper:'#725039',j===2?M.plank:M.metal);
            }
          }
          last=row;
        }
        for(const side of [0,4])m.quad(last[side],last[side+1],last[side===0?2:6],last[side===0?7:3],copper,M.metal);
        m.quad(last[2],last[3],last[6],last[7],shadow,M.metal);
      }
      previous=[T0(x+.718*w,y-.37*d,z+.061),T0(x+1.073*w,y-.37*d,z+.046)];
      for(let k=-1;k<=1;k++)for(let j=-1;j<=1;j++)
        solid(L,mat(.674*w*k,.677*d*j,foot-peak),.446,peak-foot+.277);
    }
    m.sway=old;
    if(ledges.length!==3)return;
    m.sway=-994;dryingShade(m,L,state);m.sway=old;
    potLane(m,L,state);
  }
  // 苎麻搭在前梁上。接缝用一股斜绕，穿过板缝后从梁内回折，松端由绳结压在背面。
  function pegTie(m,g,x,y,z,i){
    const shift=[.083,-.038,.057,-.071][i],slack=[.131,.082,.179,.114][i];
    const width=[.041,.032,.039,.047][i];
    const base=['#a7835d','#96765a','#9d875e','#b1906b'][i];
    const arc=[[.073,-.073],[.074,.021],[.062,.133],[.034,.179],[-.034,.182],[-.069,.134],
      [-.077,-.021],[-.056,-.121],[-.012,-.162],[.042,-.138],[.073,-.073]];
    const hem=[[-.012,-.162,0,1],[-.049,-.183,.181,.937],[-.077,-.149,.139,.641],
      [-.097,-.181,.311,.411],[-.119,-.192-slack*.67,.494,.33],[-.114,-.196-slack,.731,.161]];
    const F=(t,u,h)=>g(x+t,y+u,z+h-.277*t-.107*u);
    const run=(points,strap)=>{
      let prev;
      for(let j=0;j<points.length;j++){
        const [u,h,turn,taper]=points[j];
        const s=j/(points.length-1),spread=strap?width:width*taper;
        const shiftX=shift*(strap?(u+.012)*4:turn),lift=strap||!j?0:sin(.5*i+2.103*s)*.029;
        const points2=[F(shiftX-spread,u+lift,h),F(shiftX+spread,u-lift,h+(strap?0:lift*.664))];
        if(j){
          const c=strap?(.693+.116*sin(i+.863*j)+.2*(h+.116)):(.768-.169*turn+.187*s);
          m.quad(prev[0],prev[1],points2[1],points2[0],tone(base,c),M.cloth);
        }
        prev=points2;
      }
    };
    run(arc,true);run(hem,false);
  }
  function dryingShade(m,L,state){
    const {beds}=state,shed=state.yards[4],p=shed.p,a=shed.a;
    // 只挡住斜棚所在的一段高度。透过两个立柱之间的空隙仍能看见坡脚。
    const canopy=points=>{
      let lo=Infinity,hi=-Infinity,x=0,y=0;
      for(const q of points){
        x+=q[0];y+=q[1];lo=min(lo,q[2]);hi=max(hi,q[2]);
      }
      x/=points.length;y/=points.length;
      let r=.03;
      for(const q of points)r=max(r,hypot(q[0]-x,q[1]-y));
      solid(L,[x,y,lo+.054],r+.051,hi-lo+.092);
    };
    // 两根短横梁实际压在四个立柱上，半幅苎麻熏成了茶褐色，另一幅洗过后较浅。
    const start=beds[0],end=beds[1],X0=start.x-.874,X1=end.x+.875,Y0=end.y-1.027,Y1=start.y+1.061;
    const g=local([p[0],p[1],start.peak],a),high=(x,y)=>5.136-.277*(x-X0)-.511*(y-Y0);
    for(const [b,x] of [[start,X0],[end,X1]]){
      const f=y=>g(x,y,high(x,y)),A=f(Y0-.243),B=f(Y1+.242);
      for(const side of [Y0,Y1]){
        const q=f(side),foot=g(x,side,b.peak-start.peak-.239);
        const inset=side===Y1?-1:1,tip=lerp(q,f(side+inset*.613),.906);
        rod(m,foot,at(q,0,0,.342),.098,wood,M.plank,6,.072);
        rod(m,foot,at(foot,0,0,.718),.126,'#52433e',M.stone,6,.116);
        rod(m,at(foot,0,0,.71),at(foot,0,0,.826),.112,copper,M.metal,6);
        rod(m,at(foot,0,0,.904),at(foot,0,0,.942),.101,shadow,M.metal,6);
        rod(m,at(q,0,0,-1.181),tip,.054,ink,M.bark,4);
        for(const h of [-.246,.042])rod(m,at(q,0,0,h),at(q,0,0,h+.118),.087,sand,M.cloth);
        solid(L,foot,.113,q[2]-foot[2]+.426);
      }
      rod(m,A,B,.081,shadow,M.plank,6);
      canopy([A,f(Y0)]);canopy([B,f(Y1)]);
    }
    for(const [r,y] of [Y0,Y1].entries()){
      const left=X0-.271,right=X1+.442;
      const q=g(left,y,high(left,y)+.138),tip=g(right,y,high(right,y)+.138);
      rod(m,q,tip,.073,wood,M.plank,6);
      canopy([q,lerp(q,tip,.079)]);canopy([lerp(q,tip,.861),tip]);
      if(!r)continue;
      for(let i=0;i<4;i++){
        const x=mix(left,right,[.197,.376,.591,.81][i]);
        pegTie(m,g,x,y,high(x,y)+.138,i);
      }
    }
    const hook=g(-5.495,Y0,high(-5.495,Y0)+.169),light=at(hook,0,0,-1.051);
    rod(m,hook,at(light,0,0,.331),.017,ink,M.metal,4);
    lantern(m,L,light,.267,'#6b6047','#deaf72',1.913);
    solid(L,at(light,0,0,-.412),.277,hook[2]-light[2]+.483);
    const strips=24;
    const fabric=(t,v,hem=0)=>{
      const w=sin(t*PI),fold=sin(6*PI*t+1.1*v-.262)+.311*cos(14*PI*t+.87*v);
      const x=mix(X0-.158,X1+.303,t),y=mix(Y0,Y1,v)+w*(.032*sin(5.33*t+v*2.81)+.041*fold*hem);
      const sag=w*(.522*sin(PI*v)+.093*fold*(.15+.85*sin(PI*v)))+.051*cos(19.93*t)*sin(v*PI);
      const lap=.384+.153*sin(4*PI*t+.171)+.079*fold;
      const h=high(x,y)+.264-sag-hem*lap;
      return g(x,y,h);
    };
    const panel=[0,.114,.234,.431,.633,.813,.957,1,1.066,1.088,1.103];
    const hem=j=>j===10?1:j===9?.813:j===8?.316:0;
    const strip=t=>panel.map((v,j)=>{
      const rise=hem(j),c=fabric(t,v,rise),cross=fabric(t+.001,v,rise),back=fabric(t,v+.001,rise+.017*rise);
      const n1=[c[0]-cross[0],c[1]-cross[1],(c[2]-cross[2])/K];
      const n2=[c[0]-back[0],c[1]-back[1],(c[2]-back[2])/K];
      const N=normal(n2[1]*n1[2]-n2[2]*n1[1],n2[2]*n1[0]-n2[0]*n1[2],n2[0]*n1[1]-n2[1]*n1[0]);
      const dye=.766+.151*sin(.226+t*2.734)+.025*cos(41*t-.861*v)-.173*rise-.08*abs(2*v-1);
      return {p:c,n:N,dye};
    });
    let side=strip(0);
    for(let i=1;i<=strips;i++){
      const row=strip(i/strips),stripe=i===2||i===4||i===5||i===19||i===20;
      const base=stripe?'#4f7069':i===3?'#d5a16a':i===18?'#90543f':i<16?'#cba571':'#dabb88';
      for(let j=0;j<panel.length-1;j++){
        const line=j===9||j===7;
        const color=line?tint(base,'#644740',j===9?.49:.32):base;
        const tri=(a,b,c)=>m.triN(c.p,b.p,a.p,c.n,b.n,a.n,tone(color,c.dye),tone(color,b.dye),tone(color,a.dye),M.cloth);
        const a=side[j],b=row[j],c=row[j+1],d=side[j+1];
        tri(a,b,c);tri(a,c,d);
        if(i===1||i===strips)canopy([a.p,b.p,c.p,d.p]);
        else if(j===0||j===3||j===5||j===7){
          const hi=j===0||j===7?j+3:j+2;
          canopy([a.p,b.p,row[hi].p,side[hi].p]);
        }
      }
      side=row;
    }
  }
  // 破匣钵换了用途。下坡转弯处底朝上埋进泥里挡滑，坡中缺了数块，露出磨细的灰砂。
  function potLane(m,L,state){
    const shed=state.yards[4],f=local(shed.p,shed.a);
    const amber=tint(glaze,bone,.543),char='#605048',marl='#a78462';
    const stones=state.pavers=[],old=m.sway;
    m.sway=-994;
    for(let j=0;j<16;j++){
      if(j===6||j===9||j===14)continue;
      const y=12.891-j*.721,x=-6.708+.18*y+.682*sin(.382*y)+.216*seed(j,85);
      const pos=base(L,f(x,y));
      if(!pos||L.edge(...pos)<2||L.water(...pos)!=null||!avoid(L,pos,.443))continue;
      const r=.243+.143*seed(j,73),u=local(pos,shed.a+.316*sin(j*27.09));
      const dull=tint(marl,char,.317+.438*seed(411,j));
      const bright=tint(marl,j%4===0?amber:bone,.191);
      const n=11+(j%4===1?1:0),offset=T*seed(j,286);
      // 碎口偏向排水边。踩在路中间的旧匣钵磨平、压灰，边上才留完整的釉唇。
      const repair=seed(j,163),smooth=seed(j,163+1),lip=j%5===0?.29:j%3===0?.429:.682;
      const foot=.044+.033*smooth;
      const rim=(i,d,z)=>{
        const t=i*T/n+offset,flaw=i===0?lip:i===1?Math.min(.942,lip+.249):i===n-1?.851+.116*repair:1;
        const width=flaw*d*r*(.967+.072*seed(i,j));
        return base(L,u(width*cos(t),width*sin(t)*(.924+.112*smooth)),z);
      };
      const p=at(pos,0,0,foot),edge=[];
      for(let i=0;i<n;i++){
        const h=i===0?-.018:i===1?.012:.073+.046*seed(j,i)-.038*smooth;
        edge.push([rim(i,1.14,-.114),rim(i,1,h),rim(i,.719,h-.007),rim(i,.678,mix(h,foot,.721)-.016)]);
      }
      for(let i=0;i<n;i++){
        const a=edge[i],b=edge[(i+1)%n],chip=i===0||i===n-1;
        const c=chip?tint(marl,'#925544',.539*repair):tint(dull,bright,.241+.567*seed(j,i));
        const skin=tint(char,marl,(chip?.441:.272)+.363*smooth);
        m.quad(a[0],b[0],b[1],a[1],chip?marl:dull,M.stone);
        m.quad(a[1],b[1],b[2],a[2],c,M.stone);
        m.quad(a[2],b[2],b[3],a[3],skin,M.stone);
        m.tri(a[3],b[3],p,tint(dull,marl,.139+.218*smooth),M.stone);
      }
      stones.push([pos,r]);
    }
    m.sway=old;
  }
  function dryMud(m,data,eye,eco,remaining){
    if(!data.beds?.length||near(eye,data.beds[0].p)>54||remaining()<24)return;
    // 最上槽存沉浆。二槽留刚切的湿饼，第三槽较干，空一格，留取走时刮开的泥痕。
    // 用坡面的热与水来调节湿收缩，槽内不写新的库存。远处仍留满幅的浆面和坯料。
    const heat=sat(eco.heat??.6),water=sat(eco.channel??.633),a0=data.yards[4].a;
    const detail=near(eye,data.beds[1].p)<32&&remaining()>=459;
    const pressed=[[.816,.958],[-.791,.967],[-1,.677],[-.988,-.815],[-.737,-.934],[.846,-.938],[.964,-.713],[.959,.729]];
    const hold=m.sway;m.sway=-992;
    const up=[0,0,1],sx=-sin(a0),sy=cos(a0),n=(x,y,z)=>normal(x*sx+y*sy,x*sy-y*sx,z);
    const tri=(a,b,c)=>m.triN(a.p,c.p,b.p,a.n,c.n,b.n,a.c,c.c,b.c,M.plaster);
    const beam=(a,b,c,d)=>{tri(a,b,c);tri(a,c,d);};
    for(const [i,{p,w,d,peak}] of data.beds.entries()){
      const f=local([p[0],p[1],peak],a0),wet=sat(.18+.813*water-.273*heat-.194*i);
      const h=-.243+.18*wet,body=tint('#a47757','#795249',wet);
      const q=(u,v,dz=0)=>f(w*u,d*v,h+dz);
      const center={p:q(0,0),n:up,c:tint(body,i?'#876445':'#cdc39a',i?.24:.438)};
      const ring=[[-.621,-.771],[.621,-.771],[.742,-.626],[.742,.626],[.621,.771],[-.621,.771],[-.742,.626],[-.742,-.626]];
      let last;
      for(const t of (detail?i?[.818,1]:[.577,.862,1]:[1])){
        const row=ring.map(([u,v],j)=>{
          const crown=t===1?.012:t===.577?0:.003,scale=t===1?1:t+.013*sin(7*j+i);
          const cool=.221*max(0,v-.7*u);
          const shade=t===1?.523+.139*seed(j,i):.969-.202*t+.272*seed(i,j);
          return {p:q(scale*u,scale*v,crown),n:t===1?n(-u,-v,3):up,c:tint(tone(body,shade),blue,cool)};
        });
        for(let j=0;j<8;j++){
          const k=(j+1)%8;
          if(last)beam(last[j],row[j],row[k],last[k]);else tri(center,row[j],row[k]);
        }
        last=row;
      }
      if(!i){
        if(!detail)continue;
        // 搅拌的尾迹从靠近取泥口的一侧渐细，局部带浮沫，另一侧映棚顶的冷光。
        for(const [x,y,r,span,angle] of [[.183,-.061,.207,4.372,-1.78],[.131,-.11,.345,3.184,-.353],[-.386,.225,.139,3.745,.418]]){
          let last;
          for(let j=0;j<=6;j++){
            const t=j/6,a=angle+t*span,gloss=sin(PI*t),width=.002+.013*gloss,g=r*(.82+.402*t);
            const point=(s,b,c)=>({p:q(x+(g+s*width)*cos(a),y+(g+s*width)*sin(a)*.71,.009+b*gloss),
              n:n(-.296*s*cos(a),-.281*s*sin(a),1),c});
            const current=[point(-2,0,tone(body,.786)),point(0,.01,tint(body,pale,.514*gloss)),point(1,-.015,body)];
            if(last)for(let k=0;k<2;k++)beam(last[k],last[k+1],current[k+1],current[k]);
            last=current;
          }
        }
        for(let k=0;k<11;k++){
          const x=-.41+.542*seed(k,81),y=-.58+.087*seed(k,56),v=.012+.029*seed(k,92);
          m.tri(q(x-v,y,.019),q(x+.37*v,y+.872*v,.021),q(x+v,y-v*.626,.019),tint(body,pale,.491),M.plaster);
        }
        continue;
      }
      for(let k=0;k<4;k++){
        const x=.322*(2*(k%2)-1)+.039*seed(i*5,k),y=(k>1?.343:-.339)+.028*seed(k,49);
        if(i===2&&k===0){
          if(detail)for(let j=0;j<6;j++){
            const v=y-.117+j*.038,w=.146+.194*seed(j,37);
            m.tri(q(x-.192,v,.015),q(x-.219,v+.028,.017),q(x+w,v+.124,.019),tone(body,j%2?.697:1.247),M.plaster);
          }
          continue;
        }
        const high=.132+.104*(1-wet)+.032*seed(k,82);
        const c=tint(i===1?'#996248':'#ac805e','#6e463c',wet),slant=.098*(.47-seed(i+3,k+2));
        const head={p:q(x+.03,y-.034,high-.035),c:tint(c,ink,.113),n:up};
        const count=detail?8:5;
        if(remaining()<count*(detail?5:3)+8*(2-i))continue;
        let prior;
        for(const b of detail?[0,1,2]:[0,2]){
          const row=[];
          for(let j=0;j<count;j++){
            const a=(j+.23*k)*T/count;
            // 切泥线沿长边拉过。先立直壁，再留一圈被掌根轻轻压低的毛边。
            const [u,v]=detail?pressed[j]:[cos(a),sin(a)];
            const rad=(.213+.019*wet+.025*seed(j,k+4*i))*(b===2?.915:b===1?1:1.029);
            const z=b===0?-.017:b===1?high*.776:high-.019+.024*seed(j,i+11);
            const side=detail&&(j%4===0||j%4===1);
            const norm=b===2?n(u,v,5.173):n(u*(side?.22:1),v*(detail&&!side?.22:1),b===0?.056:.454);
            const k0=b===0?.547:b===1?.881:1.083;
            row.push({p:q(x+rad*(u+slant*v),y+rad*(v-slant*u)*1.091,z),c:tone(c,k0+.066*seed(j,k+6)),n:norm});
          }
          for(let j=0;j<count;j++){
            const l=(j+1)%count;
            if(prior)beam(prior[j],prior[l],row[l],row[j]);
            if(b===2)tri(head,row[j],row[l]);
          }
          prior=row;
        }
      }
    }
    m.sway=hold;
  }
  // 旧泉口剥下的层壳积在阴壁下。落点从实壁往路边找，头部保留未磨圆的断层，
  // 越过崖脚后只留拆散的棱和泥。上坡筛框旁的陶渣低于踏石，不挡车。
  function scree(m,L,state){
    const {p,a}=state.yards[4],f=local(p,a),old=m.sway,occupied=[];
    const free=(q,r)=>q&&L.water(...q)==null&&L.edge(...q)>r+.062&&L.clear(...q)>r+3.38&&
      avoid(L,q,r+.144)&&occupied.every(([c,w])=>hypot(c[0]-q[0],c[1]-q[1])>w+r+.052);
    function sliver(q,angle,r,height,k,ceramic){
      if(!free(q,r))return;
      const n=height>.32?6:r>.127?5:4,grit=seed(k,5),flat=.471+.338*grit;
      const c=cos(angle),s=sin(angle),foot=[],edge=[];
      for(let i=0;i<n;i++){
        const t=T*(i+.193*seed(k,i))/n,x=cos(t)*r*(.801+.163*seed(k,i+11)),y=sin(t)*r*flat;
        const toe=base(L,at(q,c*x-s*y,s*x+c*y,0),-.211);
        if(!toe||L.water(...toe)!=null||L.edge(...toe)<.019||L.clear(...toe)<3.373)return;
        foot.push(toe);
        const top=base(L,lerp(q,toe,.597+.276*grit),height*(.273+.336*seed(k,i+21)+.191*sin(t)));
        if(!top)return;
        edge.push(top);
      }
      const high=at(q,0,0,height);
      const shade=ceramic?tint('#96502e','#834434',grit):tint('#553e37','#63585b',grit);
      const pale=ceramic?(grit<.217?'#63918c':'#d48a52'):tint('#927663','#d7af7b',seed(k,52));
      const type=ceramic?M.stone:M.rock;
      for(let i=0;i<n;i++){
        const j=(i+1)%n,col=tint(shade,pale,.124+.609*seed(k,i+16));
        m.quad(foot[i],foot[j],edge[j],edge[i],tone(shade,.684+.513*seed(k,i+61)),type);
        m.tri(edge[i],edge[j],high,col,type);
      }
      occupied.push([q,r]);
      if(height>.268){
        const low=min(...foot.map(v=>v[2])),peak=max(q[2]+height,...edge.map(v=>v[2]));
        solid(L,[q[0],q[1],low],r*.943,peak-low+.046);
      }
    }
    m.sway=-994;
    // 从岩根断口到最远的几点碎石由同一方向散开。两段窄路夹在中间，切断连续石篱。
    for(const [x,y,angle,size,k] of [
      [-11.68,-7.48,1.243,.94,62],[-7.38,-7.63,1.318,.7,31],[-2.83,19.822,-1.159,1.177,52],
      [-9.76,23.862,-1.397,1.326,93],[21.916,-2.096,-2.636,.932,112],[12.43,-25.58,.893,.942,141],
      [15.637,20.947,-2.318,.82,178]
    ]){
      const q=base(L,f(x,y));
      if(!q)continue;
      for(let i=0;i<6;i++){
        const j=i+3*k,b=angle+(.5-seed(k,i))*1.917;
        const d=i===0?0:(.718+i*.427)*size;
        const v=base(L,f(x+d*cos(b),y+d*sin(b)));
        const r=size*(i===0?.778:i===1?.493:(.244+.187*seed(j,7))*(1.-.113*i));
        sliver(v,a-b+1.521+seed(j,78)*1.477,r,i<2?r*(.873+.861*seed(j,3)):min(.218,r*.768),j,false);
      }
    }
    // 泥床下的空缺让人从长边穿过。碎陶仅落在筛底、破槽转角和柱脚外侧。
    for(const [x,y,k] of [[-5.764,.966,717],[-7.384,12.495,752],[-3.223,12.291,774],[2.566,2.376,833],[-3.197,1.139,966]]){
      for(let i=0;i<6;i++){
        const j=k+i,w=seed(j,2),u=x+.891*(1-2*w),v=y+.271*(.92-2.13*seed(j,457));
        const r=.074+.098*seed(j,1);
        sliver(base(L,f(u,v)),a+4.57*seed(j,i),r,.043+.259*r,j,true);
      }
    }
    m.sway=old;
  }
  function build(m,L){
    coverStart(L);
    const old=L.hearthData?.wicks||[];
    L.marks=(L.marks||[]).filter(p=>!old.some(a=>a[0]===p[0]&&a[1]===p[1]&&a[2]===p[2]));
    L.solids=L.solids.filter(s=>!s.hearth);
    const state=L.hearthData={tenders:[],wicks:[],piers:[],homes:[],yards:[],vents:[],peeps:[],runs:[],nests:[],routes:[],lines:[],crusts:[],ribs:[],drips:[],mats:[]};
    const before=m.m.length,count=()=>floor((m.m.length-before)/3);
    m.pk(0);
    for(let i=0;i<homes.length;i++)house(m,L,homes[i],i);
    stations(m,L);
    const wells=[],oxidation=[];chimneys(m,L,wells,oxidation);
    for(const [k,w] of L.sheets.entries())shore(m,L,w,k);
    chimneyEdges(m,L,count,oxidation);
    flueBridge(m,L,2,.721,'#c77954');
    flueBridge(m,L,10,.632,'#cbaa82');
    for(const [i,w] of L.sheets.entries())petrified(m,L,w,i);
    for(const spec of street)porch(m,L,spec);
    for(let k=0;k<banks.length;k++)springs(m,L,k);
    sporeBank(m,L,count);
    landings(m,L,count);
    dryingLine(m,L,2,[pale,glaze,clay]);
    dryingLine(m,L,6,[rust,indigo,lichen]);
    dryingLine(m,L,12,[glaze,pale,blue]);
    dryingLine(m,L,40,[bone,bracket,flax]);
    bridgeCaps(L);
    coolingSpring(m,L,count);
    flowstone(m,L);
    rills(m,L);mantle(m,L,count);outsideWork(m,L,state);settle(m,L,state);aprons(m,L,state,before);
    scree(m,L,state);
    for(const [u,v,z,kind] of state.vents){
      if(kind!==2)continue;
      const body=L.solids.find(b=>b.hearth&&hypot(b.u-u,b.v-v)<.255&&b.z<z&&b.z+b.h>=z);
      if(body)wells.push([[body.u,body.v,body.z+.23],body.r,false]);
    }
    skirts(m,L,before,wells,oxidation);
    m.pk(0);
    return state;
  }
  // 新露出的晶壳只在水脉有余量时流动。开口越足，水膜铺得越宽，落点始终留在同一个水盆里。
  function overflow(m,L,eye,t,state,remaining){
    const wet=state.ready===false?.514:sat(state.wet??.537);
    const channel=state.ready===false?.438:sat(state.channel??.721);
    const flow=sat((.491+.269*(state.flow??.314)+.456*channel)*ease(wet*4.287));
    if(flow<.038)return;
    for(const {k,q,landing,anchors,impact} of L.hearthData.crusts){
      if(!landing||!anchors.length||remaining()<4*anchors.length+44)continue;
      const d=near(q,eye);
      if(d>36.817)continue;
      const f=flow*ease((36.817-d)/9.7)*ease((d-.828)/1.231);
      if(f<.013)continue;
      const brush=d<19.436?2:1;
      const speed=t*1.13+q[0]*.217;
      const mark=m.sway;m.sway=-994;
      let last;
      for(let j=0;j<anchors.length;j++){
        const phase=j/anchors.length;
        const settled=impact!=null&&j>=impact;
        // 薄水会沿泉壳横向润开，不等于把一束水柱缩到看不见。两侧都不越出实测沟肩。
        const wetWidth=f*(1.621-.621*f);
        const spread=wetWidth*((settled?.781:.692)+.126*channel+.091*sin(speed*1.473+j*.711));
        const row=[lerp(...anchors[j],.5-.495*spread),lerp(...anchors[j],.5+.495*spread)];
        if(j){
          // 沿溢水路径一次存好横向位置与落程。切换远近时，反光纹与两岸位置都不断。
          const u=phase,v=(j-1)/anchors.length;
          const edge=[0,v,0],rim=[1,v,0],left=[0,u,0],right=[1,u,0];
          const p=lerp(...last,.522),q=lerp(...row,.522);
          const dx=row[1][0]-row[0][0],dy=row[1][1]-row[0][1],dz=(row[1][2]-row[0][2])/K;
          const x=p[0]-q[0],y=p[1]-q[1],z=(p[2]-q[2])/K;
          const a=normal(dy*z-dz*y,dz*x-dx*z,dx*y-dy*x);
          const ribbon=(x,y,z,c,d,e)=>m.triN(x,y,z,a,a,a,c,d,e,M.lake);
          if(brush===1){
            ribbon(last[0],last[1],row[1],edge,rim,right);ribbon(last[0],row[1],row[0],edge,right,left);
          }else{
            const frost=[.522,v,0],core=[.522,u,0];
            ribbon(last[0],p,q,edge,frost,core);ribbon(last[0],q,row[0],edge,core,left);
            ribbon(p,last[1],row[1],frost,rim,right);ribbon(p,row[1],q,frost,right,core);
          }
        }
        last=row;
      }
      if(brush>1&&impact!=null&&remaining()>122){
        // 落水处的水珠依体量弹起，涸口不保留白沫。
        const origin=lerp(...anchors[impact],.5),height=.182+.202*f;
        for(let i=0;i<5;i++){
          const h=frac(t*2.163+i*.427),a=3.53*i+k+.365*sin(7.21*t+7*i),r=.019+.011*f;
          const u=polar(origin,a,(.059+.146*seed(i,k))*h,4*height*h*(1-h));
          const z=L.ground(...u);if(z==null||u[2]<z+2*r)continue;
          const pole=at(u,0,0,.049),low=at(u,0,0,-.032);
          for(let j=0;j<3;j++){
            const x=polar(u,a+j*T/3,r),y=polar(u,a+(j+1)*T/3,r);
            m.tri(x,y,pole,'#c7d8bc',M.lake);m.tri(y,x,low,'#8aaea9',M.lake);
          }
        }
      }
      m.sway=mark;
      if(brush===1)continue;
      const p=at(landing,0,0,.037);
      for(let j=0;j<2;j++){
        const v=frac(speed*1.326+.576*j),r=(.04+.416*f)*v,w=.038*(1.-v)*f;
        for(let i=0;i<11;i++){
          const a=T*i/11+t*.179,b=a+T/11;
          const x=polar(p,a,r),y=polar(p,b,r),u=polar(p,b,r+w),z=polar(p,a,r+w);
          if([x,y,z,u].every(a=>L.water(...a)!=null))
            m.quad(x,y,u,z,j?'#97bcb2':'#d7dbb9',M.lake);
        }
      }
    }
  }
  function dyn(m,L,o={}){
    const data=L.hearthData;if(!data)return;
    const eye=o.eye||center(L.start),t=o.t||0;
    const eco=o.eco||{mineral:.574,channel:.633,heat:.633,ash:.498,litter:.537,shelter:.551,humus:.708};
    const count=m.m.length;
    for(const b of data.tenders){
      const d=near(eye,b.root);
      if(d>36)continue;
      worker(m,L,b,t,d>17);
    }
    for(const pin of L.pins)if(pin.kind==='work'&&near(eye,center(pin))<58.7){
      const i=pin.at,f=o.work?.at===i?sat(o.work.t||0):0;
      const grip=gripPose(L,pin,f,o.work?.at===i?o.work:null);
      pk(m,7800+i,()=>[crust,ember,ash][i](m,L,center(pin),t,eco,f,grip,eye));
    }
    pk(m,65536,()=>rising(m,L,eye,t,eco,()=>(m.m.length-count)/3));
    pk(m,65536,()=>flash(m,L,eye,t));
    pk(m,0,()=>overflow(m,L,eye,t,eco,()=>5964-(m.m.length-count)/3));
    pk(m,65536,()=>condense(m,L,eye,t,eco,()=>5964-(m.m.length-count)/3));
    pk(m,0,()=>yardFuel(m,data,eye,eco,()=>5964-(m.m.length-count)/3));
    pk(m,0,()=>dryMud(m,data,eye,eco,()=>5964-(m.m.length-count)/3));
    m.pk(0);
  }
  P.DEPTH_HEARTH={build,dyn,aim,pose,keptClear};
  (P.geometryModules||={}).depthHearth=loadDepthHearth;
})();
