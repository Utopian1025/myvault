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
    copper='#b87945',honey='#ffbc56',soot='#352d32',lime='#dfc29e',pale='#edd4ad',lichen='#9c9264';
  const rod=(m,p,q,r,c,w=M.metal,n=5,end=r)=>m.stem(p,q,r,end,c,w,n);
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
      if(old)for(let j=0;j<n;j++){
        const k=(j+1)%n;
        m.triN(old[j],old[k],ring[k],oldn[j],oldn[k],ns[k],color,color,color,mat);
        m.triN(old[j],ring[k],ring[j],oldn[j],ns[k],ns[j],color,color,color,mat);
      }
      old=ring;oldn=ns;
    }
  }
  function jar(m,p,r,z,c,style=0,a=0){
    const jug=style%3===1,cup=style%3===2,scale=cup?.79:jug?.486:.67;
    const strip=tint(c,sand,.694),glint=tone(c,1.24);
    const profile=cup?[[.56,0],[.59,.14],[.891,.31],[1,.94],[1.032,.997,strip],[.907,1.003,glint],[.87,.786,tone(c,.737)]]:
      [[.534,0],[.61,.112],[.967,.335],[1,.518],[.942,.639,glint],[.892,.698,strip],
        [scale,.813],[scale*.93,.939],[scale*1.06,.956,glint],[scale*1.078,1,strip],[scale*.831,.996],[scale*.765,.794,tone(c,.691)]];
    wheel(m,p,profile.map(([x,y,col])=>[x*r,y*z,col||c]),c,M.flat,cup?7:r>.67?11:8);
    const cap=p[2]+z*.795;
    m.cyl(p[0],p[1],cap-.031,cap,(cup?.89:scale*.793)*r,(cup?.89:scale*.793)*r,ink,M.flat,7);
    if(jug)for(const side of [a,a+PI]){
      const q=(x,y)=>polar(p,side,x*r,y*z);
      poly(m,[q(.419,.868),q(.858,.893),q(1.076,.752),q(.92,.553)],r*.111,c,M.flat,5);
    }
  }
  function lantern(m,L,p,r,body=glaze,glow='#ffce78',power=2.76){
    const rows=[[.17,-1.52],[.441,-1.29],[.83,-.928],[1,-.214,glow],[.8,.912,glow],[.964,1.04,body],[.418,1.56],[.168,1.647,copper]];
    wheel(m,p,rows.map(([x,z,c])=>[r*x,r*z,c||body]),body,M.flat,7);
    wheel(m,p,[[.755*r,-1.03*r],[1.022*r,-.212*r],[.86*r,.893*r]],glow,M.glow,7);
    for(let j=0;j<4;j++){
      const a=j*T/4;
      poly(m,[polar(p,a,.716*r,-1.04*r),polar(p,a,1.05*r,-.127*r),polar(p,a,.803*r,.979*r)],.051*r,copper);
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
          rod(m,p(x,0),p(u,0),.091,trim,M.metal,5);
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
          m.cyl(p[0],p[1],z,z+.117,.123,.123,copper,M.metal,6,false);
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
    rod(m,p,q,.141*r,lime,M.flat,5,.078*r);
    const n=7;
    const point=(i,d,z)=>{
      const t=i*T/n,step=r*d*(.94+.11*sin(t*4+a));
      return at(q,step*cos(t),step*sin(t),r*(z+d*(.116*sin(t-a)+.104*cos(t*3+a))));
    };
    const peak=at(q,0,0,r*.961),c0=tint(c,bone,.283),gill=shine?'#ffb568':tint(c,bone,.501);
    for(let i=0;i<n;i++){
      m.tri(peak,point(i,.81,.453),point(i+1,.81,.453),c,M.flat);
      m.quad(point(i,.81,.453),point(i+1,.81,.453),point(i+1,1,.118),point(i,1,.118),c0,M.flat);
      m.tri(q,point(i,1,.118),point(i+1,1,.118),gill,shine?M.glow:M.flat);
    }
  }
  function jugRack(m,L,f,j){
    const shade=[glaze,sand,blue,clay,lagoon],timber=tone(wood,.792);
    for(const s of [-1,1]){
      const u=3.491*s;
      const p=base(L,f(u,2.482),-.23);
      rod(m,p,f(u,2.482,8.882),.158,timber,M.bark,6);
      for(let k=0;k<2;k++)rod(m,f(u,2.487,3.946+k*3.338),f(u,1.978,4.731+3.338*k),.076,copper);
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
            wheel(m,p,[[.391,0],[.51,.623],[.564,.717,bone],[.422,.744,ink]],c,M.flat,6);
            m.cyl(p[0],p[1],p[2]+.59,p[2]+.664,.454,.448,shadow,M.soil,6);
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
      rod(m,top,knot,.022,bone);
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
    rod(m,at(b,0,.008,0),at(b,0,.027,0),.034,sand,M.metal,6);
    rod(m,lerp(root,end,.17),lerp(root,end,.241),.068,copper,M.metal,7);
    for(const side of [-1,1])rod(m,side===1?b:a,at(neck,0,.041*side,0),.031,copper,M.metal,6);
  }
  // 热泉外层是层叠的钙华；冷却到边缘后才出现赭黄、锈红与橄榄色菌膜。
  function spring(m,L,p){
    const c=base(L,p),water=L.water(...p)??c[2];
    const q=[p[0],p[1],water];
    const n=31;
    const slice=(i,r,z,d)=>{
      const a=i*T/n,s=1+.132*cos(3*a)+.082*sin(7*a)+.061*seed(i%n,33),x=r*s;
      const at=polar(q,a,x,z+r*.216*sin(4*a)+.057*cos(d*4+i%n)-.307*max(0,cos(a-.4))**5);
      at[0]-=.044*sin(3*a)*z;at[1]+=.112*sin(2*a)*z;
      if(d===0)at[2]=h(L,at)-.349;
      return at;
    };
    const profile=[[1.079,0,stone],[1.008,.11,rust],[.961,.097,lichen],[.952,.372,'#a96737'],
      [.855,.458,lime],[.729,.681,'#b66535'],[.804,.872,bone],[.721,.896,pale],[.664,1.297,'#d39458'],
      [.697,1.383,lime],[.61,1.487,milk],[.538,1.644,'#ae6744'],[.582,1.941,lime],[.453,1.973,milk],
      [.366,1.851,sand],[.318,1.273,rust]];
    const atR=(i,j)=>slice(i,profile[j][0],profile[j][1],j);
    for(let j=1;j<profile.length;j++)for(let i=0;i<n;i++){
      const tint=tone(profile[j][2],.872+.19*seed(i,j));
      m.quad(atR(i,j-1),atR(i+1,j-1),atR(i+1,j),atR(i,j),tint,M.rock);
    }
    m.cyl(q[0],q[1],water+1.409,water+1.589,.419,.443,'#9ecdc3',M.lake,9);
    for(let j=0;j<31;j++){
      const a=T*j/31,r=.639+.333*seed(j,3),z=.054+.267*seed(j,6);
      const p=polar(q,a,r,z),d=polar(p,a,.163,.478+.352*seed(j,31));
      rod(m,p,d,.086,lime,M.rock,5,.042);
      if(j%3===0){
        const lip=atR(j,9);
        rod(m,at(lip,0,0,-.018),at(lip,0,0,-.43-.427*seed(j,5)),.051,pale,M.rock,5,.027);
      }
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
  function crust(m,L,p,t,e,f,grip){
    const z=(L.water(...p)??p[2]),c=[p[0],p[1],z],steam=sat(e.channel+ease((f-.39)*3)*.618);
    const loosen=ease((f-.269)*3.228),fill=e.mineral*(1-.67*loosen);
    for(let j=0;j<14;j++){
      const a=T*j/14+.157*loosen,h=seed(j,3);
      const r=.405+.078*sin(j*2.41)+loosen*.297;
      const drop=loosen*(.482+.579*h);
      const q=polar(c,a,r,1.869-drop);
      crystal(m,q,a-loosen*.31,.091+.068*(1-loosen),.211+.315*h+fill*(.221+.773*h),tint('#c4855a',milk,h));
      if(j%2===1&&fill>.111)crystal(m,polar(q,a,-fill*.297,-.172),a,.11,.294+fill*.53,'#ecc587');
    }
    for(let j=0;j<12;j++){
      const a=j*2.396+sin(t*.633)*.36,k=frac(t*(.418+.478*steam)+j*.7923);
      const r=.019+(.031+.046*steam)*sin(k*PI);
      const q=polar(c,a,k*(.231+.196*steam),1.525+(.374+1.91*steam)*sin(k*PI));
      m.ball(...q,r,r*1.17,'#bde4d1',j%3===0?M.glow:M.lake,3,4);
    }
    const pressure=loosen*ease((.965-f)/.197),prong=at(c,-.452+.052*pressure,.046,1.893-.198*pressure);
    const q=handle(m,grip,wood,copper);
    rod(m,q(.398),prong,.042,blue,M.metal,7,.024);
    restFork(m,p,q(.398),prong,true);
    rod(m,prong,at(prong,.033,.071,.126),.047,sand,M.metal,5,.015);
    if(steam>.072){
      const q=at(c,0,0,1.611),b=at(c,.048*cos(4*t),.055*sin(3*t),1.931+steam*.592);
      rod(m,q,b,.136,'#4aaca3',M.lake,7,.077);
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
        m.quad(hole(a,.238,.127),hole(b,.238,.127),hole(b,.295,.131),hole(a,.295,.131),i===2?copper:iron,M.metal);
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
            m.quad(band(i-1,edge,.03),band(i,edge,.03),band(i,edge,.066),band(i-1,edge,.066),edge>0?ink:copper,M.metal);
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
      [.332,.715,rust],[.267,1.214,old],[.285,1.239,shadow],[.281,1.281,copper],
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
      const q=handle(m,grip,wood,copper);
      const start=q(.398),point=f0(.355*cos(a),.264*sin(a),1.382+.163*sin(a));
      // 掌心绕小弧时，耙尖沿灰床横扫。由齿尖高度与侧摆求出前伸量，木杆不随动作伸缩。
      point[0]=start[0]+sqrt(max(0,3.313**2-((start[1]-point[1])*K)**2-(start[2]-point[2])**2))/K;
      rod(m,start,point,.043,wood,M.bark,7,.034);
      restFork(m,p,start,point,false);
      rod(m,at(point,0,-.143,0),at(point,0,.143,0),.043,blue,M.metal,6);
      for(let j=-1;j<=1;j++){
        const y=.13*j,knee=at(point,.137,y+.014*sin(a),.026);
        rod(m,at(point,0,y,0),knee,.032,copper,M.metal,5);
        rod(m,knee,at(knee,.051,0,-.224),.034,copper,M.metal,5,.012);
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
        m.ball(...q,.051,.023,sand,M.metal,3,4);
      }
    }
  }
  // 烟脊顺着坡面逐段抬升，低窑膛、装陶口与高烟囱各有自己的截面。
  function stack(m,L,p,height,r,old=false){
    const z=p[2],flue=old?ink:rust;
    const h=min(height,L.roof(p[0],p[1])-z-1.978),r1=.817*r;
    const parts=[[1,0],[1.102,.11],[.937,.179],[.877,.793],[.748,.851],[.828,.873],[.714,.911],
      [.918,.924],[.927,1],[.63,1],[.563,.854]];
    wheel(m,p,parts.map(([v,k],i)=>[r*v,h*k,i===5||i===7?copper:i>=8?ink:flue]),flue,M.stone,10);
    for(let j=0;j<6;j++){
      const a=.176+j*.111,c=tone(old?shadow:clay,.716+.217*seed(j,8));
      m.cyl(p[0],p[1],z+h*a,z+h*a+.134,r1*(1.2-a*.088),r1*(1.19-a*.102),c,M.stone,10,false);
    }
    for(let i=0;i<4;i++){
      const a=PI*i/2;
      rod(m,polar(p,a,r*.818,h*.942),polar(p,a,r*.94,h+.54),.047,ink,M.metal);
    }
    if(!old){
      wheel(m,at(p,0,0,h+.472),[[r*1.246,0],[r*1.103,.272],[.117,.991],[.046,1.083,honey]],blue,M.metal,8);
      L.hearthData.vents.push([p[0],p[1],p[2]+h+.206,0]);
    }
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
  // 石壁的呼吸孔。底部沿实地截足，硬质部分按近径登记阻挡，不把路边全铺成同一组石笋。
  function ventStone(m,L,p,r,h,a,t,c,cap=true){
    const raised=h>4,z=p[2],n=raised?9:6;
    const slope=.21*r,angle=a*.31;
    const lo=tone(c,.629),rim=tint(c,pale,.29);
    const rings=cap?[[1,-.39],[.82,.119],[.58,.556],[.62,.791],[.342,.918],[.037,1.064]]:
      [[1,-.39],[.93,.079],[.743,.372],[.867,.408],[.362,.723],[.451,.854],[.398,.964],[.308,1.04],[.217,.991],[.227,.836]];
    const sample=(i,j)=>{
      const [s,b]=rings[j],v=T*(i%n)/n+a+b*.198;
      const w=s*r*(.806+.253*seed(i%n,t));
      const x=p[0]+slope*cos(angle)*b+w*cos(v),y=p[1]+slope*sin(angle)*b+w*sin(v);
      const z0=j?z+h*b+.137*r*seed(i%n,t+12)*sin(2.53*j):min(z,L.ground(x,y)??z)-.764;
      return [x,y,z0];
    };
    for(let j=1;j<rings.length;j++)for(let i=0;i<n;i++){
      const rock=j===1?lo:j===3||j===6?rim:j>=8?ink:c;
      m.quad(sample(i,j-1),sample(i+1,j-1),sample(i+1,j),sample(i,j),tone(rock,.83+.257*seed(i+t,j)),M.rock);
    }
    const s=sample(0,cap?4:7);
    if(!cap){
      const q=polar(p,angle,slope,h+.047);
      for(let i=0;i<n;i++){
        const x=sample(i,8),y=sample(i+1,8);
        m.tri(x,y,q,seed(i,t)>.53?'#ffac42':'#f07831',M.glow);
      }
      lamp(L,q,2.594);L.hearthData.vents.push([...q,2]);
    }
    return s;
  }
  function chimneys(m,L){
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
        ventStone(m,L,q,r,high,a+j,k*17+j,color,salt||j%2===1);
        solid(L,q,r*.924,high+.771);
        if(!salt&&j%2===1){
          const foot=at(q,0,0,high*.411);
          stack(m,L,foot,high*.89+4.684,.53,k===4);
        }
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
        }
      }
    }
  }
  // 细粒在潮湿缝隙先变暗，外围长苔，常年溅水的一边重新结浅色矿物薄壳。
  function seep(m,L,p,r,z,id,wet){
    // 湿色从叶根顺着沟缝散开。外圈每一点都埋进实际坡面，避免生成同大的台座。
    const root=base(L,p,.016);
    if(!root||L.edge(...root)<r*1.497+.114)return;
    const n=8,around=[],high=at(root,0,0,z*.598);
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
    for(let j=0;j<n;j++){
      const a=around[j],b=around[(j+1)%n];
      m.quad(a[0],b[0],b[1],a[1],tint(shade,stone,.178+.111*seed(j,id)),M.rock);
      m.quad(a[1],b[1],b[2],a[2],tint(stain,shade,.376*seed(j,id)),M.rock);
      m.tri(a[2],b[2],high,tint(stain,wet?wetMoss:lichen,.072+.364*seed(id,j)),M.moss);
    }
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
      const g=base(L,x,.029),outer=max(.19,.529+.482*sin(a*3.735+k)+.309*cos(a*7.108));
      const b=(.248+.297*seed(i,k))*(.327+outer*.832);
      const width=outer*(.717+.413*seed(k*3+1,i));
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
    const pigment=[ink,'#475f57','#967244','#bc8959','#cfad79','#80927b',lime,'#c8b995','#76624f'];
    for(let i=0;i<n;i++){
      const p=rows[i],q=rows[(i+1)%n];
      if(!p||!q||near(p[0],q[0])>2.48)continue;
      for(let j=1;j<p.length;j++){
        const c=tone(tint(pigment[j],j<=4?blue:'#86725a',.149+.367*seed(i+j,k)),.813+.287*seed(i,k+j));
        m.quad(p[j-1],q[j-1],q[j],p[j],c,M.rock);
      }
      if(i%7===0&&L.clear(...p[6])>3.434&&L.clear(...q[6])>3.434){
        const a=i*T/n;
        for(let j=0;j<4;j++){
          const x=lerp(p[6],q[6],.136+j*.184);
          crystal(m,x,a+.206*j,.097+.073*seed(i,j),.163+.617*seed(j,i),j%2?bone:lime);
        }
      }
      if(seed(i+1,k)>.69&&L.clear(...p[6])>3.305){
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
  function chimneyEdges(m,L,count){
    // 边坡按自己的可用面数生长。改变一件工位的细节不能删掉沿途石簇或改变通行区域。
    const first=count(),used=()=>count()-first;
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
      if(!far(q)||!avoid(L,q,1.983)||clusters.some(c=>near(c,q)<8.674))continue;
      const roof=L.roof(x,y),span=roof-z,seed0=i*71;
      clusters.push(q);
      const high=span>32&&i%4===1,burn=i%5===3;
      const tone0=tint('#844636','#d7a675',seed(9,i));
      if(high){
        const cutoff=min(21.471,span-6.274);
        ventStone(m,L,q,1.493,cutoff,side,i,tone0,true);
        solid(L,q,1.32,cutoff+1.64);
      }else{
        const n=burn?2:3;
        for(let j=0;j<n;j++){
          const dx=j===0?0:j===1?1.215:-1.244,at=polar(q,side+PI*.5,dx);
          const root=base(L,at,-.328);
          if(!root||L.edge(...at)<1.541||L.clear(...at)<4.362)continue;
          const h=(2.351+5.74*seed(i,j))*(j===0?1.298:.63),r=j===0?.971:.663;
          ventStone(m,L,root,r,h,i*.683+j,seed0+j,tone0,!(burn&&j===0));
          solid(L,root,r*.827,h+.889);
        }
      }
      // 与地面矿脊位置重合的钟乳。针丛确实从岩顶向下生长，尖端不侵入窑工通道。
      for(let j=0;j<2;j++){
        const b=polar(q,i*2.386+j*2.841,j===0?.73:1.433);
        if(L.edge(...b)<1.553)continue;
        const top=L.roof(...b)+1.733,low=L.ground(...b);
        const size=j===0?1.124:.662;
        const a=[b[0],b[1],top],height=min(top-low-(high?24:11),j===0?13.37:8.661);
        if(height<3.911)continue;
        const seg=(i,j)=>{
          const t=i*T/6,r=size*[1,.73,.33,.035][j]*(.83+.17*seed(i%6,seed0));
          const p=polar(a,t+j*.069,r,-height*[0,.176,.717,1][j]);
          const z=L.roof(...p);
          p[2]=j===0?z-.064:min(p[2],z-.081);
          return p;
        };
        let last=Array.from({length:6},(_,i)=>seg(i,0));
        for(let h=1;h<4;h++){
          const row=Array.from({length:6},(_,i)=>seg(i,h));
          let low=1e5,high=-1e5;
          for(let i=0;i<6;i++){
            const n=(i+1)%6;
            m.quad(last[i],last[n],row[n],row[i],tone(tone0,.681+.071*h+.022*cos(i)),M.rock);
            low=min(low,row[i][2],last[i][2]);high=max(high,row[i][2],last[i][2]);
          }
          coverLimit(L,b,size*[1,.73,.33][h-1],low,high);
          last=row;
        }
      }
    }
    // 车辙边缘才有细碎旧陶片，热裂的岩口生橙耳。沿途让出至少两步半的净宽。
    for(let i=0;i<2711&&used()<19718;i++){
      const s=data[(i*7+8)%data.length],t=seed(i,121),p=centerline(s,t);
      const side=atan2(s.dy,s.dx)+(i%2?-1:1)*PI*.5;
      const r=2.785+7.436*(seed(i,91)**1.73),x=p[0]+r*cos(side),y=p[1]+r*sin(side);
      const q=ground(L,x,y);if(!q||L.edge(x,y)<1.464||L.clear(x,y)<2.783||!far(q,6.616)||!avoid(L,q,.914))continue;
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
        for(let j=0;j<8;j++){
          const a=2.398*j+i,r=.687*seed(i+1,j);
          const b=base(L,polar(q,a,r),.034);
          if(!b)continue;
          const c=tint([glaze,rust,clay,stone,shadow][j%5],stone,.42);
          const u=.083+.147*seed(i,j);
          const p=polar(b,a,u,.026),x=polar(b,a+1.959,u*1.197,-.077),y=polar(b,a-1.642,u,.08);
          m.tri(p,x,y,c,M.flat);m.tri(p,y,at(p,0,0,-.129),tone(c,.73),M.flat);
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
        const s=frac(t*(.126+heat*.162)+j/n+.049*sin(j*3.72+q[1]));
        const a=sin(t*.744+j*2.893+q[0]),drift=sin(t*1.396+j*2.392)*s;
        const p=at(q,(drift*.35+.133*a+.638*s)*s,.26*a*s-.19*drift+wind*s,s*h+.14);
        const depth=near(p,eye),fade=ease((depth-2.379)*.449)*ease((28.13-d)*.157);
        const opacity=sat(heat*(steam?1.17:.949)*sin(s*PI)*fade);
        if(opacity<.025)continue;
        const r=min(.105*depth,(steam?.937:.673)*(.293+s*.872));
        const c=steam?'#fff1dd':'#beb4a6';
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
        if(!steam&&j%2===0){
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
            poly(m,chain,.032,copper,M.metal,4);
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
          rod(m,a,b,.023,copper,M.metal,4);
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
        .819+k*.058,.853+k*.058,k===1?copper:sand,M.metal,8,false);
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
        poly(m,rope,.076,copper,M.metal,4);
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
    slab(m,f,piers[0],-.587,hi-.086,piers[1],.567,hi+.263,ink,M.bark,copper);
    for(const [i,x] of piers.entries()){
      const s=i===0?-1:1,foot=base(L,f(x,0),-.44),z=foot[2]-p[2];
      const rung=t=>mix(z,hi,t);
      for(let k=0;k<7;k++){
        const r=k===0?.918:k===4?.838:.754+.044*cos(k);
        slab(m,f,x-r,-r,rung(k/7),x+r,r,rung((k+1)/7)+.006,tone(hue,.67+.16*seed(k,88)),M.stone);
        if(k===0||k===4)slab(m,f,x-r-.038,-r-.063,rung((k+1)/7),x+r+.032,r+.063,rung((k+1)/7)+.252,glaze,M.flat,sand);
      }
      const arm=f(x+s*.23,-1.002,hi+.979);
      const pipe=f(x+s*.23,-1.002,z+1.73);
      rod(m,arm,pipe,.208,blue,M.metal,8);
      rod(m,pipe,f(x,-.487,z+1.73),.232,blue,M.metal,6);
      rod(m,arm,f(x,0,hi+.967),.217,copper,M.metal,6);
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
      rod(m,lerp(A,B,.894),B,.544,k%3?copper:glaze,M.metal,9);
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
    const start=[1.77,-.875,3.867,.234,2.378,1.18][k],buckets=[];
    for(let i=0;i<48;i++){
      const a=start+(i%2?-1:1)*.147*((i+1)>>1),q=[w.x+w.rx*1.048*cos(a),w.y+w.ry*1.048*sin(a),w.z];
      const floor=base(L,q);
      if(!floor||L.clear(...q)<4.663||L.edge(...q)<1.877||!avoid(L,q,1.334))continue;
      if(L.hearthData.homes.some(x=>near(x.p,q)<6.83)||buckets.some(x=>near(x,q)<1.645))continue;
      const r=.784+.327*seed(i,k),h=.971+3.109*seed(k+9,i)*(k===4?1.687:1);
      const c=tint('#b99a71','#c4a278',seed(k,i)),mineral=k===4?'#77a99d':'#95b5a0';
      const shade=tint('#a16338','#9c7045',seed(k+5,i));
      const row=[[1.178,0],[1.017,.276],[1.132,.338],[.965,.364],[.743,.538],[.877,.642],[.686,.696],
        [.61,.867],[.736,.941],[.549,1],[.43,.917]];
      const top=max(w.z+.079,floor[2])+.376+h;
      const p=(i,j)=>{
        const angle=T*(i%11)/11,a0=angle-.166*sin(j);
        const rr=r*row[j][0]*(.869+.129*sin(3*a0)+.135*seed(i%11,21+k));
        const v=polar(q,angle,rr),z=L.ground(...v);
        v[2]=mix(floor[2]-.738,top,row[j][1]);
        if(!j)v[2]=min(v[2],z-.189);
        else v[2]+=r*.137*sin(i%11*3.57+j*.68);
        return v;
      };
      for(let i=0;i<11;i++)for(let j=1;j<row.length;j++){
        const col=j===10?mineral:j===9||j===6||j===3?milk:j%2?shade:c;
        m.quad(p(i,j-1),p(i+1,j-1),p(i+1,j),p(i,j),tone(col,.816+.178*seed(k+i,j)),M.rock);
      }
      const center=[q[0],q[1],top-.226];
      for(let i=0;i<11;i++)m.tri(center,p(i,10),p(i+1,10),mineral,M.lake);
      if(k===4||k===0||i%3===1){
        const t=polar(q,a+PI,.611*r,top-q[2]-.036);
        const ripple=polar(q,a+PI,1.086*r,.128);
        const a0=polar(t,a+PI*.5,.244),b0=polar(t,a-PI*.5,.224);
        const a1=polar(ripple,a+PI*.5,.341),b1=polar(ripple,a-PI*.5,.293);
        m.quad(a0,b0,b1,a1,'#80cbc9',M.lake);
        for(let j=0;j<3;j++){
          const x=lerp(a1,b1,seed(k,j)),end=lerp(a0,b0,seed(k,j));
          rod(m,x,end,.021,pale,M.lake,4);
        }
        L.hearthData.vents.push([...center,3]);
      }
      solid(L,base(L,q),r,top-floor[2]+.17);
      buckets.push(q);
      if(buckets.length>=([4,2,3,2,6,2][k]||2))break;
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
            m.quad(eave(x,s*c),eave(x,s*d),v,u,copper,M.metal);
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
      wheel(m,toe,[[.421,-.16],[.399,.312],[.413,.583,glaze],[.354,.839],[.375,1.178,stone],[.311,1.344]],
        tint(ink,stone,.576),M.stone,6);
      rod(m,f(x,y,baseZ),f(x,y,top-.137),.207,wood,M.plank,7,.164);
      for(const z of [baseZ+.238,baseZ+.49,top-.882]){
        rod(m,f(x,y,z),f(x,y,z+.119),z>top-1?.201:.219,z>top-1?ink:copper,M.metal,7);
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
      slab(m,f,u-1.621,y-.541,h-.337,u+1.621,y+.558,h,wood,M.plank);
      if(travel){
        for(let i=0;i<3;i++){
          const x=u+(i-1)*.961,w=.419+.037*sin(i),h0=h+1.721+.413*seed(i,v);
          slab(m,f,x-w,y-.399,h,x+w,y+.395,h0,tint(wood,sand,seed(i,v)*.625),M.plank);
          for(const dh of [.173,h0-h-.208])slab(m,f,x-w-.018,y-.411,h+dh,x+w+.018,y+.411,h+dh+.116,indigo,M.flat);
          for(const dx of [-.265,.265]){
            rod(m,f(x+dx,y+.417,h),f(x+dx,y+.417,h0),.041,flax,M.bark,4);
            rod(m,f(x+dx,y-.412,h0),f(x+dx,y+.417,h0),.043,flax,M.bark,4);
          }
          packRope(m,f,x,y,h,w,h0-h,v+i);
        }
      }else if(job==='vat'){
        for(const dx of [-.73,.73]){
          const root=f(u+dx,y,h),ht=1.11+seed(v,dx)*.733;
          wheel(m,root,[[.46,0],[.463,.159],[.514,ht*.311],[.491,ht*.651],[.443,ht*.976],[.49,ht],[.417,ht+.034,bone],[.206,ht+.172]],glaze,M.flat,11);
          for(const dh of [ht*.24,ht*.749])rod(m,at(root,0,0,dh),at(root,0,0,dh+.113),.521,ink,M.metal,11);
          rod(m,at(root,0,0,ht-.214),at(root,0,0,ht+.171),.259,copper,M.flat,8);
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
    L.hearthData.yards.push({job,front:floorX(0,2.869,0),inside:floorX(0,.831,0),edge:floorX(2.432*side,.807,0),p,a});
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
          for(const h of [low+.443,z-.312,z+.153])rod(m,f(x,y,h),f(x,y,h+.094),.169,h>0?copper:indigo,M.metal,6);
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
          if(i%2===0)rod(m,V(s*.448,y,-.074),V(s*.459,y,.351),.038,copper,M.metal,4);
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
      rod(m,f(0,4.825,upper),f(0,4.525,upper),.316,copper,M.metal,9,.294);
      rod(m,f(0,4.55,upper),f(0,4.434,height(4.434)+.119),.252,blue,M.flat,8);
      for(const h of [upper-.427,upper-.769,foot0+.642]){
        rod(m,f(0,4.825,h),f(0,4.825,h+.172),.386,copper,M.metal,8);
      }
      wheel(m,f(0,4.825,upper),[[.374,0],[.471,.117,copper],[.423,.388],[.215,.556],[.076,.684]],ink,M.metal,9);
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
  function broadCap(m,p,a,r,z,c,root){
    const foot=polar(p,a+.384,.15*r,z*.447);
    const neck=polar(p,a,.213*r,z);
    rod(m,p,foot,.191*r,tint(ink,bracket,.612),M.rock,6,.101*r);
    rod(m,foot,neck,.102*r,tint(lime,c,.429),M.rock,6,.127*r);
    const n=root?11:8,t=seed(r,a)*T,lower=tint(c,bone,.612);
    const shape=(j,rho,d)=>{
      const k=j%n,u=T*k/n+t,cut=(k===4||k===6&&root)?.889:1;
      const w=cut*(.924+.119*sin(3*u+a)+.067*cos(7*u-a))*r*rho;
      const h=(d+.12*sin(u*2.01+t)+.041*sin(5*u)+.246*cos(u))*r;
      return polar(neck,u,w,h);
    };
    const top=at(neck,0,0,.831*r);
    for(let i=0;i<n;i++){
      const ca=shape(i,1,.098),cb=shape(i+1,1,.098),ta=shape(i,.558,.613),tb=shape(i+1,.558,.613);
      const la=shape(i,.988,-.038),lb=shape(i+1,.988,-.038),d=seed(i,t);
      m.tri(ta,tb,top,tint(c,lagoon,.189*d),M.flat);
      m.quad(ta,ca,cb,tb,tone(c,.913+.157*d),M.rock);
      m.quad(ca,la,lb,cb,lower,M.flat);
      m.tri(neck,lb,la,tint(lower,ink,.258*d),M.flat);
      if(root&&i%2===0){
        const g=lerp(neck,la,.671);
        m.tri(neck,la,at(g,0,0,-.107*r),bone,M.flat);
        const s=lerp(ta,tb,.498),v=lerp(ta,top,.501);
        m.tri(lerp(s,ta,.336),lerp(s,tb,.194),at(v,0,0,.011),tone(lower,.882),M.flat);
      }
    }
  }
  function fans(m,p,a,r,c,wet){
    // 湿处叶片分两次展开后垂到水边，干枝叶缘卷曲；冠层里的小孢子穗顺着弯梗长出。
    const mid=tint(c,fern,.293),tip=tint(mid,flax,.157);
    for(let i=0;i<8;i++){
      const b=a+i*2.399,u=seed(i,r+a),w=(.108+.089*u)*r,z=(1.219+u)*r;
      const length=r*(.473+seed(a,2*i)*.612);
      const v=(rho,h,d)=>polar(polar(p,b,rho*length,z*h),b+PI/2,d*w);
      const dr=.424*sin(i+a),end=wet&&i<2?1.19:.551+.381*seed(i,4);
      const h=.632+.257*u,h1=.63*h+.458*end;
      const s=v(.324,h,.038),l=v(.311,h-.093,-.854),q=v(.349,h-.064,.841);
      const a1=v(.723,h1,dr),b1=v(.702,h1-.042,dr-.761),c1=v(.741,h1-.079,dr+.671);
      const t=v(1,end,dr*1.53);
      m.tri(p,l,s,tone(c,.778+.264*u),M.leaf);m.tri(p,s,q,c,M.leaf);
      m.quad(s,l,b1,a1,c,M.leaf);m.quad(s,a1,c1,q,mid,M.leaf);
      m.tri(a1,b1,t,mid,M.leaf);m.tri(a1,t,c1,i%3===0?tip:mid,M.leaf);
      if(i===2&&wet){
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
    for(let j=0;j<terrain.length&&used()<23676;j++){
      const s=terrain[j],angle=atan2(s.dy,s.dx);
      for(const d of [-1,1]){
        const main=j<L.main.length-1;
        const a=angle+PI/2*d;
        const kind=seed(j,d),size=(main?.687:.503)+.641*kind;
        const tall=kind>.574,scale=tall?size*1.317:size*.924;
        let q;
        for(let pass=0;pass<9;pass++){
          const t=.157+.703*seed(j+pass*7,d);
          const rise=(tall?5.276:4.007)+pass*.334;
          const p=ground(L,mix(s.a[0],s.b[0],t)+cos(a)*rise,mix(s.a[1],s.b[1],t)+sin(a)*rise,-.241);
          if(!safeEdge(L,p,scale*1.188)||L.water(...p)!=null||L.roof(...p)-p[2]<13.19)continue;
          if(old.some(b=>near(p,b)<5.793))continue;
          q=p;break;
        }
        if(!q)continue;
        old.push(q);
        const color=kind>.814?wetMoss:j%3===0?brassCap:j%5===1?fogLeaf:tint(wood,clay,.586);
        const z=tall?4.839+3.211*seed(d,j):1.284+1.186*size;
        seep(m,L,q,scale*.926,.244,j,false);
        broadCap(m,q,a+.611*d,scale,z,color,tall);
        solid(L,q,scale*(tall?1.084:1.039),z+.912*scale);
        const close=base(L,polar(q,a+2.08,size*.783),-.119);
        if(close&&safeEdge(L,close,size*.421)){
          broadCap(m,close,a+.401,.438*size,z*.437,tint(color,bracket,.419));
        }
        if(tall){
          const p=polar(q,a+.417*d,scale*.115,z*.363);
          broadCap(m,p,a+PI,scale*.614,z*.187,tint(color,sand,.649));
        }
        fans(m,q,a+.247,size,tint(wetMoss,bracket,kind),false);
      }
    }
  }
  // 反复抬坯走出的片麻岩路。石片每个角分别贴坡，不把斜地上架成漂浮台阶。
  // 过热的泉吻和器具落脚点是光滑泥面；靠沟的碎角存下白垩，外侧留下深色水痕。
  function tread(m,L,p,a,xr,yr,stain,crown=.067,id=0){
    const f=local(p,a),n=5+id%2,ring=[];
    const inside=at(p,0,0,crown+.023),wet=tint(stain,ink,.461);
    for(let i=0;i<n;i++){
      const b=T*(i+.173*seed(id,i))/n-.33;
      const q=f(xr*cos(b),yr*sin(b));
      const z=h(L,q);if(z==null||L.water(...q)!=null)return;
      q[2]=z+crown*(.691+.317*seed(i,id));
      ring.push(q);
    }
    for(let i=0;i<n;i++){
      const q=ring[i],r=ring[(i+1)%n],c=tone(stain,.938+.094*seed(i,id));
      m.tri(inside,q,r,c,M.rock);
      m.quad(q,r,at(r,0,0,-crown-.161),at(q,0,0,-crown-.161),wet,M.rock);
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
        tread(m,L,p,r.a+.211*sin(i+j),.539,.481,tint('#644e45','#97816b',c),.062,38+index+i);
      }
      for(let i=0;i<3;i++){
        const q=base(L,f((index%2?1:-1)*(3.667+i*.25),-.991+i*.343),-.092);
        if(q&&safeEdge(L,q,.43))fans(m,q,i+.2*sin(index*1.269),.573+i*.229,i>1?fogLeaf:wetMoss,false);
      }
    }
    // 雨水沿低处回到泉床，不连续地留在边沟和地缝里。
    for(let j=0;j<roads.length&&used()<10462;j++){
      const s=roads[j],theta=atan2(s.dy,s.dx),d=s.d;
      const atRoad=(t,r)=>ground(L,mix(s.a[0],s.b[0],t)-sin(theta)*r,mix(s.a[1],s.b[1],t)+cos(theta)*r);
      const side=j%2===0?1:-1,num=min(13,floor(d*.642));
      for(let i=0;i<num;i++){
        const t=(i+.5)/num,crest=.551*sin(t*PI*1.318+j+.419);
        const p=atRoad(t,side*(2.151+crest+.39*seed(j,i)));
        if(!away(p)||!avoid(L,p,.331)||seed(i+1,j)<.223)continue;
        const moist=tint('#544740','#8a725d',seed(i,j)),marl=tint(moist,'#889576',.231);
        tread(m,L,p,theta+(seed(i,j+9)-.5)*.617,.351+.316*seed(j,i),.441+.644*seed(i,j),marl,.079,i+j);
        if(seed(j+7,i)<.578){
          const q=atRoad(t,side*(1.172+crest+.191*sin(i)));
          if(!away(q))continue;
          tread(m,L,q,theta+.371*sin(i*2.675),.174+.282*seed(j,i),.276+.411*seed(i,j),moist,.043,7+i);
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
      rod(m,p,u,.121,copper,M.metal,6,.086);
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
        slab(m,f,x0,-1.51,ht-.039,x1,-1.289,crown,tone(wall,.912+.067*seed(i,v)),M.plaster);
        slab(m,f,x0,-1.561,crown,x1,-1.228,crown+.212,tint(tile,flax,.181),M.stone);
        // 后墙是被烟熏过的土坯。烟孔下层次较暗，匠人补过的抹灰带打断竖向水迹。
        const face=(x,z,d=.003)=>f(x,-1.289+d,z);
        for(let j=0;j<4;j++){
          const z=mix(ht,crown,(j+.5)/4),end=z+.032+.061*seed(v,j);
          const c=tint(tile,ink,.414+.171*seed(j,v+i));
          m.quad(face(x0,z),face(x1,z+.047),face(x1,end+.071),face(x0,end),c,M.rock);
          const x=mix(x0,x1,.16+.67*seed(i,v+j*1.63)),y=.045+.113*seed(j,v+i);
          const z1=z-.081-.556*seed(i+j,v);
          m.tri(face(x-y,z),face(x+y,z),face(x,z1),tint(wall,c,.38),M.rock);
          m.tri(face(x-.046,z,.006),face(x+.067,z,.006),face(x+.031,z1-.177,.006),tint(wall,ink,.24),M.rock);
        }
        for(let j=0;j<2;j++){
          const x=x0+.126+.42*j;
          const left=face(x,crown-.163,.008),right=face(x+.18,crown-.166,.008);
          m.tri(left,right,face(x+.051,crown-.817-.479*seed(i,v+j)),tint(wall,ink,.42),M.rock);
        }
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
      // 废热从石壶背后沿套筒排向檐口，压铜片分段包住陶管。
      for(let j=0;j<2;j++){
        const x=-2.913+1.942*j;
        const p=f(x,-1.173,top-3.479),q=f(x,-1.189,top+.446);
        rod(m,p,q,.219,indigo,M.metal,7,.199);
        const a=f(x,-1.776,top+.511);
        rod(m,q,a,.203,glaze,M.flat,8);
        wheel(m,a,[[.217,0],[.241,.658],[.311,.781],[.19,.881,ink]],copper,M.flat,7);
        L.hearthData.vents.push([...at(a,0,0,.827),3]);
        for(const h of [.141,.592,.776]){
          const c=lerp(p,q,h);rod(m,c,at(c,0,0,.137),.237,copper,M.metal,7);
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
    const p=(u,k)=>f(x+u,front+.007*cos(k*5)+.049*u,z+k);
    const a=p(-.16,.86),b=p(.17,.796);
    m.quad(a,b,p(.17,1.244),p(-.16,1.296),flax,M.cloth);
    for(const side of [-1,1]){
      const u=side*(s===1?.189:.234);
      rod(m,f(x+u,front+.011,z+.326),f(x+u,front+.013,z+h-.316),.033,wood,M.bark,4);
      rod(m,f(x+u,front+.013,z+h-.312),p(.101*side,1.289),.028,flax,M.bark,4);
      const c=p(.069*side,1.071);
      rod(m,c,p(.031*side,.938),.033,ink,M.flat,4);
    }
    const mark=p(0,1.283);
    m.ball(...mark,.063,.114,rust,M.flat,3,7);
    rod(m,p(-.09,1.128),p(.09,1.078),.016,shadow,M.bark,4);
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
      for(let i=0;i<5;i++){
        const a=at(wrap,0,0,i*.071);
        rod(m,a,at(a,0,0,.043),.223,i%3===0?copper:ink,M.metal,6);
      }
      const spot=base(L,f(x,y-.751));
      if(spot&&L.clear(...spot)>3.245){
        const z=spot[2];
        const colour=side===s?(v%2?glaze:'#9e653b'):tone(wood,.784);
        const ht=side===s?1.597:1.119;
        wheel(m,spot,[[.208,-.136],[.237,.221],[.339,ht*.528],[.311,ht*.779],[.252,ht*.924],
          [.296,ht,flax],[.223,ht+.019,flax],[.204,ht-.208,ink]],colour,M.flat,8);
        m.cyl(spot[0],spot[1],z+ht-.253,z+ht-.213,.216,.216,ink,M.soil,8);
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
          rod(m,p,at(p,0,0,.093),.247,n===2?ink:copper,M.metal,6);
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
    rod(m,place(0,0,-.051),place(0,0,.056),.348,indigo,M.flat,10);
    rod(m,place(0,0,.054),place(0,0,.063),.283,colour,M.flat,11);
    const path=job==='pack'?[[-.162,-.177],[-.162,.283],[.167,.283],[.167,-.182],[-.162,-.177]]:
      job==='vat'?[[-.179,-.173],[-.069,-.053],[-.172,.119],[-.049,.239],[.153,.157]]:
      [[0,-.242],[-.143,-.021],[-.087,.179],[.092,.173],[.143,-.034],[0,-.242]];
    poly(m,path.map(([u,z])=>place(u,z,.092)),.034,bone,M.flat,5);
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
      rod(m,g(.099*side,0,h+.694),g(.099*side,0,h+.989),.18,copper,M.metal,6,.137);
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
        drum(.178,.162,copper);drum(.241,.083,ink);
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
  function build(m,L){
    coverStart(L);
    const old=L.hearthData?.wicks||[];
    L.marks=(L.marks||[]).filter(p=>!old.some(a=>a[0]===p[0]&&a[1]===p[1]&&a[2]===p[2]));
    L.solids=L.solids.filter(s=>!s.hearth);
    const state=L.hearthData={tenders:[],wicks:[],homes:[],yards:[],vents:[],peeps:[],runs:[],nests:[],routes:[],lines:[]};
    const before=m.m.length,count=()=>floor((m.m.length-before)/3);
    m.pk(0);
    for(let i=0;i<homes.length;i++)house(m,L,homes[i],i);
    stations(m,L);
    chimneys(m,L);
    for(const [k,w] of L.sheets.entries())shore(m,L,w,k);
    chimneyEdges(m,L,count);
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
    m.pk(0);
    return state;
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
    m.pk(0);
  }
  P.DEPTH_HEARTH={build,dyn,aim,pose};
  (P.geometryModules||={}).depthHearth=loadDepthHearth;
})();
