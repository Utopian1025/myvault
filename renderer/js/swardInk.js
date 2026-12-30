// 草皮与立起来的细草共用一种笔意。没有照片或随包位图。
// 每一簇先铺住根旁的暗部，再画半掩的叶背、弯叶、宽叶、残芒和边光。
// 颜色存为相对亮度，草种、季节、坡色、轮压和水线仍以当地地面为准。
(function swardInk(){
  'use strict';
  const P=(window.PP||={}),tau=2*Math.PI,{sin,cos,min,max,round}=Math;
  const states=new WeakMap();
  function dice(seed){
    return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  }
  function shade(v,warm=0){
    return 'rgb('+round(v+warm*27)+','+round(v+warm*6)+','+round(v-warm*30)+')';
  }
  // 两侧不对称。用斜弯的叶肩控制梢部，以免顶端像细长的三角刃。
  function stroke(c,x,y,dx,dy,r,w,color,glint=0){
    const a=x+dx,b=y+dy,h=Math.sqrt(dx*dx+dy*dy)||1;
    const u=-dy/h,v=dx/h,bx=x+dx*.591+u*r,by=y+dy*.591+v*r;
    c.fillStyle=color;c.beginPath();c.moveTo(x,y);
    c.quadraticCurveTo(bx-u*w,by-v*w,a-u*w*.053,b-v*w*.053);
    c.quadraticCurveTo(a+dx*.064+u*w*.23,b+dy*.064+v*w*.23,a-dx*.126+u*w*.293,b-dy*.126+v*w*.293);
    c.quadraticCurveTo(bx+u*w*.987,by+v*w*.987,x,y);
    c.fill();
    if(glint){
      c.fillStyle=glint;c.beginPath();c.moveTo(x,y);
      c.quadraticCurveTo(bx+u*w*.426,by+v*w*.426,a-dx*.085,b-dy*.085);
      c.quadraticCurveTo(bx+u*w*.128,by+v*w*.128,x,y);c.fill();
    }
  }
  function pin(c,x,y,w,h,a,t){
    c.fillStyle=t;c.beginPath();c.ellipse(x,y,w,h,a,0,tau);c.fill();
  }
  function paper(){
    const size=768,p=typeof document==='undefined'?new OffscreenCanvas(size,size):document.createElement('canvas');
    p.width=p.height=size;
    const c=p.getContext('2d',{alpha:false,willReadFrequently:true}),rnd=dice(64770071);
    c.fillStyle=shade(147);c.fillRect(0,0,size,size);
    // 只在边界复画越界的笔触，复用本簇的种子。四个角同样要连续。
    const stamp=(x,y,r,draw)=>{
      const seed=round(44192001*rnd()),ox=x<r?size:x>size-r?-size:0,oy=y<r?size:y>size-r?-size:0;
      draw(x,y,dice(seed));
      if(ox)draw(x+ox,y,dice(seed));
      if(oy)draw(x,y+oy,dice(seed));
      if(ox&&oy)draw(x+ox,y+oy,dice(seed));
    };
    for(let j=0;j<368;j++){
      const x=size*rnd(),y=size*rnd(),r=13+57*rnd(),h=shade(90+112*rnd(),rnd()-.47);
      c.globalAlpha=.249;stamp(x,y,r,(a,b)=>pin(c,a,b,r,r*.57,.271,h));
    }
    c.globalAlpha=1;
    for(let j=0;j<1345;j++){
      const x=size*rnd(),y=size*rnd(),s=.537+.777*rnd();
      const l=.41*sin(tau*x/size*3)+.514*cos(tau*y/size*2)+.283*sin(tau*(x-2*y)/size);
      const angle=l+1.07*rnd()-.55;
      const dark=98+rnd()*39,light=162+31*rnd()+8*l;
      stamp(x,y,57,(a,b,d)=>{
        const n=5+round(d()*8),t=d()-.5;
        c.globalAlpha=.42;
        pin(c,a,b,11.4*s,7.29*s,angle,shade(dark-13,-.43+t));
        c.globalAlpha=.92;
        for(let k=0;k<n;k++){
          const f=k/n,tall=d(),h=s*(8+14*tall),sway=(d()-.38)*3;
          const yaw=angle+(d()-.5)*2.51+tau*(k===0?.49:0);
          const width=s*(1.078+d()*2.025),q=s*(d()-.5)*15;
          const v=dark+f*(light-dark)+d()*24-8;
          const hue=t+f*.58+d()*.45-.21;
          stroke(c,a+cos(angle)*q,b+sin(angle)*q+5*f,h*sin(yaw),-h*cos(yaw),sway*s,width,shade(v,hue),
            k+3===n?shade(v+23,hue):0);
        }
        if(d()>.69){
          for(let k=0;k<4;k++){
            const q=angle+k*1.537+d()*.21,u=cos(q),v=sin(q),r=(4+d()*4)*s;
            pin(c,a+r*u,b+r*v,r,r*.608,q,shade(126+d()*42,t-.22));
            pin(c,a+r*u-v,b+r*v+u,r*.758,r*.233,q,shade(174+d()*25,t+.43));
          }
        }
        c.globalAlpha=1;
      });
    }
    // 扁伏的旧茎与浅色颖壳只在局部出现。
    for(let j=0;j<142;j++){
      const ax=rnd()*size,ay=rnd()*size,a=rnd()*tau;
      stamp(ax,ay,39,(x,y,d)=>{
        const h=d()*15+6,dx=cos(a)*h,dy=sin(a)*h;
        stroke(c,x+1,y+1,dx,dy,2,1.53,shade(92,-.06));
        stroke(c,x,y,dx,dy,2,1.42,shade(174,1.473));
        for(let k=0;k<3;k++)pin(c,x+12*d(),y-9*d(),1.326,.73,a,shade(187,1.18));
      });
    }
    return p;
  }
  // 草皮材质的第四个通道是碎土明暗。逐层压上松散泥粒、拳大的硬结和筛过的浅砂，
  // 用同一个缝合、缩小与各向异性采样过程。草色的三个通道保持原样。
  function loam(tile){
    const n=tile.width,dice0=dice(141353);
    const rgba=tile.getContext('2d').getImageData(0,0,n,n).data;
    for(let k=3;k<rgba.length;k+=4)rgba[k]=105+dice0()*39;
    function lump(px,py,w,h,slant,amount){
      const base=round(px),top=round(py),y0=Math.ceil(h),x0=Math.ceil(w+h*Math.abs(slant));
      for(let y=-y0;y<=y0;y++){
        const v=(top+y-py)/h,cross=1-v*v;
        if(cross<=0)continue;
        const i=(top+y+n)%n*n;
        for(let x=-x0;x<=x0;x++){
          const u=(base+x-px+y*slant)/w,t=cross-u*u;
          if(t<=0)continue;
          const k=3+4*(i+(base+x+n)%n),under=rgba[k]-124;
          const value=(u*.39+v*.86+.073)*amount*(.94+.18*dice0());
          const a=min(1,t*3.1);
          rgba[k]=124+under*(1-a*.49)+value*a;
        }
      }
    }
    for(let j=0;j<1140;j++){
      const x=n*dice0(),y=n*dice0(),scale=.44+dice0()**2;
      const skew=dice0()-.5;
      for(let k=0;k<7;k++){
        const d=k*4.61*scale,a=dice0()*tau;
        const r=(2.3+8.1*dice0())*scale*(1-k*.116);
        lump(x+d*cos(a),y+d*sin(a),r,r*(.568+.402*dice0()),skew+.39*cos(a),82+39*dice0());
      }
    }
    return rgba;
  }
  // 8 组侧影固定在真实的生长面上。0~2 矮草，3 结穗，
  // 4 莎草，5 旧茎，6 林下圆叶，7 单朵复瓣小花。
  function tuft(c,i){
    const d=dice(74197*i+17103),lz=i===4,low=i===6;
    if(i===7){
      c.translate(128,128);
      for(let j=0;j<9;j++){
        c.rotate(tau/9);
        const y=-60-d()*9,w=26+7*d(),s=44+9*d();
        pin(c,1,y,w,s,.08,shade(147+d()*28,-.315));
        pin(c,4,y-4,w*.691,s*.91,-.14,shade(184+d()*35,.225));
        stroke(c,-4,-14,-3,y-14,8,3.7,shade(129,.48));
        stroke(c,7,-19,6,y-28,6,2.58,shade(219,.27));
      }
      pin(c,0,0,39,34,0,shade(102,2.21));
      for(let j=0;j<36;j++){
        const r=4+Math.sqrt(d())*29,x=cos(2.39*j)*r,y=sin(2.39*j)*r;
        pin(c,x-2,y-2,5.4,6.8,j,shade(132+d()*45,3.367));
      }
      return;
    }
    // 分成二至四个窄叶鞘，老叶自丛心拱出，新叶在中间偏直。
    // 不把所有叶根平排画满。近看仍须读得出一绺一绺的起点和穿透的天光。
    const count=[31,37,28,35,29,21,10][i],fan=[3,4,3,3,4,2,3][i];
    const lean=[-.164,.141,.061,-.095,.192,-.211,.106][i],seeds=i===3||i===5;
    function heads(x,y,dx,h){
      const w=1.93+d(),bend=dx*.191;
      c.strokeStyle=shade(161,.853);c.lineWidth=w;
      c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x-bend,y+h*.56,x+dx,y+h);c.stroke();
      for(let j=0;j<6;j++){
        const f=j*.16+.29,t=(j%2?1:-1),a=dx*.49+8*t,b=9*d()+9;
        stroke(c,x+dx*f*f,y+h+f*35-9,a,b,-2*t,4+d()*2,shade(178+d()*48,1.07));
      }
    }
    let ss=[];
    for(let j=0;j<count;j++){
      const clump=j%fan,side=clump/(fan-1)-.5,k=(d()-.5)*1.326+.62*side;
      const f=j/count,u=k+lean,base=128+76*side+12*k;
      const h=(.737+.263*d())*(1-.618*k*k)*(1-.479*f);
      const a=base+11*(d()-.5),b=-4+d()*7;
      const splayed=Math.abs(k);
      const dx=max(11-a,min(245-a,74*k+62*(d()-.49)+lean*129*h));
      const dy=(seeds?169:218)*(.373+.665*h)*(.459+.555*d());
      const t=(118+45*d())+23*(1-f)-53*Math.pow(f,4);
      const w=low?5.96:(lz?3.08:i===2?8.74:5.73)+d()*(seeds?4:7.8);
      const r=10*(d()-.5)+u*(35*d()+18)+2;
      const gold=i===5?.937+.7*d():d()-.392+(lz?-.22:.065);
      if(seeds&&j<11&&k*k<.53)ss.push([a,b,dx*.748,146+d()*46]);
      if(low){
        c.strokeStyle=shade(112,-.219);c.lineWidth=3;
        c.beginPath();c.moveTo(a,b);c.quadraticCurveTo(a,b+dy*.567,a+dx,b+dy*.762);c.stroke();
        for(let q=0;q<7;q++){
          const t0=q%2?1:-1,v=q/8+.19,rx=a+dx*v*v,ry=b+dy*(1.132*v-.37*v*v);
          const z=(1-.52*v)*(.618+.469*d());
          stroke(c,rx,ry,t0*48*z,24*z+11,-4*t0,25*z,shade(t-8+31*v,gold),shade(t+29,gold));
        }
      }else{
        // 钩回的嫩梢打破等距尖头，压低的阴面有宽叶和旧茎。
        if((j+2)%4===0&&!seeds||splayed>.584&&j%2===0){
          // 林下莎草外缘比中心低，向两边微垂。弯叶内侧贴着一条窄的天光。
          const side=dx<0?-1:1,tall=dy*(.643+d()*.221),reach=dx*.827;
          const end=a+reach,hip=b+tall,thin=w*(.36+.396*d());
          const tip=end+side*21,fall=hip-tall*(.149+.156*d()),ankle=a+reach*.135-r*.57;
          c.fillStyle=shade(t+3,gold-.116);
          c.beginPath();c.moveTo(a,b);
          // 一根连续的弧形，转折两侧分别落笔。不能在折处拼接三支带尖头的短笔。
          c.bezierCurveTo(ankle-w*side,b+tall*.42,end-side*(14+w),hip+8,end,hip+8);
          c.quadraticCurveTo(tip+4*side,hip+8,tip,fall);
          c.quadraticCurveTo(tip-4*side,hip+8-thin,end,hip+8-thin);
          c.bezierCurveTo(end-side*(14-w),hip+8-thin,ankle+w*side,b+tall*.44,a,b);
          c.fill();
          c.fillStyle=shade(t+38,gold+.177);
          c.beginPath();c.moveTo(a,b);
          c.bezierCurveTo(ankle-w*side,b+tall*.42,end-side*(14+w),hip+8,end,hip+8);
          c.quadraticCurveTo(tip+4*side,hip+8,tip,fall);
          c.quadraticCurveTo(tip+2*side,hip+7, end,hip+8-.4*thin);
          c.bezierCurveTo(end-side*14,hip+8-.4*thin,ankle,b+tall*.46,a,b);
          c.fill();
        }else if(j%5===0&&!seeds){
          const xx=dx*.589,yy=dy*.406;
          stroke(c,a,b,xx,yy,r*.549,w*1.528,shade(t-11,gold-.415),shade(t+8,gold-.235));
          stroke(c,a+xx,b+yy,dx*.471-13*k,dy*.158,-r*.696,w*.83,shade(t+25,gold));
        }else stroke(c,a,b,dx,dy,r,w,shade(t,gold),j%2?0:shade(t+32,gold));
      }
    }
    for(const s of ss)heads(...s);
  }
  // 同一条河床上有三种尺度的砾石和逐渐填缝的砂。先放有棱脊的大石，
  // 再让水磨圆的小石从岩边向外松散。跨边缘的石只画一次，四边能接合。
  // RG 记录朝向，B 记录矿物颜色和细脉，A 的中性值是 96，低为接触影，高为石面。
  function gravel(){
    const n=384,pixels=new Uint8Array(n*n*4),random=dice(0x71b63478);
    for(let i=0;i<pixels.length;i+=4){
      pixels[i]=pixels[i+1]=128;pixels[i+2]=117;pixels[i+3]=96;
    }
    // 最大接触半径小于 32 像素，只需查看相邻九格。低功耗显卡首次进图不逐对扫描。
    const bins=Array.from({length:144},()=>[]),{abs,ceil,floor}=Math;
    let count=0;
    const byte=x=>max(0,min(255,round(x)));
    const dot=(x,y,r,b,phi)=>{
      const ca=cos(phi),sa=sin(phi),indent=random()-.5,turn=random()-.5,tilt=random()-.5;
      const broken=random()>.381,vein=random()>.778,veinAt=.46-1.21*random();
      const value=.103+.796*random(),ridge=1.27+.69*random();
      const reach=ceil(r*1.341+2);
      for(let j=-reach;j<=reach;j++)for(let i=-reach;i<=reach;i++){
        const u=(i*ca+j*sa)/r,v=(-i*sa+j*ca)/b;
        const k=((j+y+n)%n*n+(i+x+n)%n)*4;
        const vx=v+.213*indent*u*u;
        const ux=u+.37*turn*vx*vx;
        const a=ux*ux+vx*vx*(1.+.469*tilt*u);
        if(a>1.642)continue;
        const rim=broken?max(a,abs(vx-.312*ux)*1.193-.271,
          abs(.877*ux+.371*vx)*1.523-.38):a;
        const drop=min(1,max(0,.041+(1.-rim)*min(4.6,b*.483)));
        const contact=byte(74*min(1,max(0,(1.61-a)*1.84)));
        if(drop<=0){if(pixels[k+3]<=96)pixels[k+3]=min(pixels[k+3],96-contact);continue;}
        if(pixels[k+3]>151)continue;
        const glint=vein?.31*max(0,1.-abs(ux+.426*vx-veinAt+.074*vx*vx)*min(r,16)):0;
        const fleck=(((i*333+j*1021+x*113)^(y*13317+j*17))&127)/127;
        const facet=broken?(ux-.462*vx>tilt?.036:-.028):0;
        const fall=.512+.338*min(1,rim*ridge);
        pixels[k]=byte(128+109*(fall*(ux*ca-vx*sa)+.19*indent+facet));
        pixels[k+1]=byte(128+109*(fall*(vx*ca+ux*sa)+.17*tilt-facet));
        pixels[k+2]=byte(255*(value+glint+facet+.064*(fleck-.5)-.068*a));
        pixels[k+3]=byte(96-contact+drop*(159+contact));
      }
    };
    for(const [passes,big,small] of [[49,17.2,9.3],[269,9.2,4.6],[946,5.7,2.1],[1296,2.31,.977]]){
      for(let k=0;k<passes;k++){
        const x=floor(n*random()),y=floor(n*random());
        const tide=.5+.213*sin(tau*(2*x+y)/n)+.27*sin(tau*(x-3*y)/n+.84*sin(y*tau/n));
        if(random()>.327+.857*tide)continue;
        const r=small+random()*(big-small),b=r*(.515+.46*random());
        const phi=.32*sin((x-y)*tau/n)+.17+(random()-.5)*(r>5?1.92:3.26);
        const size=(r+b)*.5;
        const cx=x>>5,cy=y>>5;
        let free=true;
        nearby:for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
          const bin=bins[((cy+j+12)%12)*12+(cx+i+12)%12];
          for(let ix=0;ix<bin.length;ix++){
            const p=bin[ix],px=abs(p.x-x),py=abs(p.y-y);
            const dx=min(px,n-px),dy=min(py,n-py);
            const reach=(p.size+size)*.913+.27;
            if(dx*dx+dy*dy<reach*reach){free=false;break nearby;}
          }
        }
        if(!free)continue;
        bins[cy*12+cx].push({x,y,size});count++;
        dot(x,y,r,b,phi);
      }
    }
    return {n,pixels,count};
  }
  // 后台和直接绘制都执行这一份画法。只移交完成的像素，不保留画布或第二份泥粒。
  function soil(){
    const tile=paper(),n=tile.width,pixels=loam(tile);
    tile.width=tile.height=1;
    return {n,pixels};
  }
  const banks=new WeakMap();
  function bindGravel(gl,u){
    // 首屏精简版可能只读土壤。已备好的砾石一并入显存，防止中途收起时丢掉
  // 此半套像素、下次首次转入细节材质再同步生成。慢机未备好时不在这里等。
  const warm=u.uGravel==null;
  if(warm&&u.uSward==null)return;
  const generation=P.g3.generation(),prev=banks.get(gl),fresh=prev?.generation===generation;
  const incoming=!fresh&&P.CROWN_INK?.take?.(gl,'gravel');
  if(warm&&!incoming)return;
  const target=gl.TEXTURE_2D;
  // 借土壤单元，紧接着的 bind 总会重新绑定它。精简版没有 15 号单元的声明。
  gl.activeTexture(warm?gl.TEXTURE5:gl.TEXTURE15);
  if(!fresh){
    const tex=gl.createTexture(),{n,pixels}=incoming||gravel();
    gl.bindTexture(target,tex);
      gl.texImage2D(target,0,gl.RGBA,n,n,0,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
      gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(target,gl.TEXTURE_WRAP_S,gl.REPEAT);
      gl.texParameteri(target,gl.TEXTURE_WRAP_T,gl.REPEAT);
      gl.generateMipmap(target);
      banks.set(gl,{tex,generation});
    }else gl.bindTexture(target,prev.tex);
    if(!warm)gl.uniform1i(u.uGravel,15);
  gl.activeTexture(gl.TEXTURE0);
  }
  function bind(gl,u){
    bindGravel(gl,u);
    if(u.uSward==null)return;
    const generation=P.g3.generation();
    let data=states.get(gl);
    const target=gl.TEXTURE_2D;
    // 天空的气象图在主场景不透明物完成后才用同一单元。两个程序各自重绑。
    gl.activeTexture(gl.TEXTURE5);
    if(!data||data.generation!==generation){
      const tex=gl.createTexture(),{n,pixels}=P.CROWN_INK?.take?.(gl,'soil')||soil();
      gl.bindTexture(target,tex);
      gl.texImage2D(target,0,gl.RGBA,n,n,0,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
      gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(target,gl.TEXTURE_WRAP_S,gl.REPEAT);
      gl.texParameteri(target,gl.TEXTURE_WRAP_T,gl.REPEAT);
      gl.generateMipmap(target);
      if(P.CROWN_INK?.leafFilter)P.CROWN_INK.leafFilter(gl,target);
      else{
        const ext=gl.getExtension('EXT_texture_filter_anisotropic');
        if(ext)gl.texParameterf(target,ext.TEXTURE_MAX_ANISOTROPY_EXT,min(4,gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
      }
      states.set(gl,{tex,generation});
    }else gl.bindTexture(target,data.tex);
    gl.uniform1i(u.uSward,5);gl.activeTexture(gl.TEXTURE0);
  }
  P.SWARD_INK={bind,paper,tuft,gravel,soil,install:swardInk};
})();
