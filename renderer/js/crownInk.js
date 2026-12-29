// 地表树梢。四行四列各一束，从叶柄向梢部生长。近处能看见叶脉和天隙，
// 远处用预乘的缩小层合成叶团。树木仍有三维枝序、下垂和风弯，不会跟着镜头转。
(function crownInk(){
  'use strict';
  const P=(window.PP||={}),{sin,cos,PI,hypot,min,max,round}=Math;
  const cache=new WeakMap();
  function paint(size=256,stacked=false,meadow=false){
    const board=document.createElement('canvas');
    const columns=stacked?1:4;
    const layers=meadow?24:16;
    board.width=columns*size;board.height=layers*size/columns;
    const x=board.getContext('2d',{alpha:true});
    x.scale(size/256,size/256);
    x.lineCap=x.lineJoin='round';
    let seed=1;
    const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const rgb=(v,warm=0)=>'rgb('+round(v+warm*16)+','+round(v+warm*5)+','+round(v-warm*20)+')';
    const line=(a,b,c,width,color)=>{
      x.strokeStyle=color;x.lineWidth=width;
      x.beginPath();x.moveTo(...a);x.quadraticCurveTo(...b,...c);x.stroke();
    };
    const blend=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
    const point=(a,b,c,t)=>blend(blend(a,b,t),blend(b,c,t),t);
    // 先把单片的外缘描成一条软曲线，再在叶面上铺色和细小侧脉。
    function leaf(a,b,w,kind,tone,roll=0){
      const dx=b[0]-a[0],dy=b[1]-a[1],len=hypot(dx,dy),bend=(rnd()-.5)*.311;
      const birch=kind===0,oak=kind===1,slim=kind===2,tropic=kind===3,alder=kind===6;
      const curve=t=>w*(roll*t*(1-t)*1.7+bend*sin(PI*t));
      const half=(t,d)=>{
        const bias=1+d*(roll*.263+bend*.381);
        // 桤树叶柄窄，近梢更宽，叶尖是圆的，中央偶有浅凹。
        const body=alder?Math.pow(t,.654)*Math.pow(1-t,.368)*1.915:birch?Math.pow(t,.41)*Math.pow(1-t,1.03)*2.33:
          oak?Math.pow(max(0,sin(t*PI)),.552)*(.88+.136*sin(25*t+.511*d)):
          slim?Math.pow(max(0,sin(t*PI)),.848):tropic?Math.pow(max(0,sin(t*PI)),.698)*(.86+.31*(1-t)):Math.pow(max(0,sin(t*PI)),.611);
        return d*w*bias*body;
      };
      x.save();x.translate(...a);x.rotate(Math.atan2(-dx,dy));
      x.beginPath();x.moveTo(0,0);
      const n=alder?30:birch?26:oak||tropic?34:14;
      for(const d of [1,-1]){
        for(let j=1;j<=n;j++){
          const t=d>0?j/n:1-j/n;
          let r=half(t,d);
          if(birch&&j%2)r*=.902+.048*rnd();
          if(tropic&&j%8===4&&t>.3&&t<.83)r*=.74+.17*rnd();
          if(alder&&j%2===0&&t<.954)r*=.929+.049*rnd();
          const hollow=alder&&t>.945?.036*Math.pow((t-.945)/.055,3):0;
          x.lineTo(curve(t)+r,(t-hollow)*len);
        }
      }
      x.closePath();
      const light=x.createLinearGradient(-w,0,w*.74,len*.5);
      light.addColorStop(0,rgb(tone*.802,-.13));
      light.addColorStop(.47,rgb(tone*.919,.07));
      light.addColorStop(.63,rgb(tone*1.04,.389));
      light.addColorStop(1,rgb(tone*1.108,.79));
      x.fillStyle=light;x.fill();
      x.clip();
      const hair=max(.62,w*.021);
      if(w>9){
        for(const d of [-1,1])for(let i=1;i<=5;i++){
          const t=i*.126+.01+d*.017,wedge=t+.165;
          line([curve(t),len*t],[curve(t)+half(wedge,d)*.43,len*(t+.034)],
            [curve(wedge)+half(wedge,d)*.884,wedge*len],hair*.75,rgb(tone*1.104,.62));
        }
      }
      line([0,0],[curve(.45)*1.963,len*.432],[curve(.87),len*.874],
        min(2.38,hair*1.526),rgb(tone*1.226,.78));
      x.restore();
    }
    // 云杉枝芯和新针。小枝沿各自短轴成对伸出，再向枝梢收拢。侧枝的长短不镜像。
    function conifer(style){
      const dark=style===2,open=style===3;
      const root=[128,0],bow=[112+29*rnd(),126],tip=[127,232];
      const branch=(a,b,c,width,tint,primary=false)=>{
        const n=primary?38:16+round(12*rnd());
        const thick=primary?7:3.33;
        line(a,b,c,thick,rgb(tint*.63,.48));
        line([a[0]+1,a[1]],b,c,thick*.48,rgb(tint*.694,.75));
        for(let i=0;i<n;i++){
          const t=(i+.27*rnd())/n,mid=point(a,b,c,t);
          const q=point(a,b,c,t+.038),d=hypot(q[0]-mid[0],q[1]-mid[1]);
          const fx=(q[0]-mid[0])/d,fy=(q[1]-mid[1])/d;
          const scale=width*(.68+.467*rnd())*(1-.599*t**4);
          for(const side of (i%2?[1,-1]:[-1,1])){
            const reach=scale*(.92+.234*rnd())*side,h=scale*(.921+.56*rnd())+t*t*7;
            const end=[mid[0]+fx*h-fy*reach,mid[1]+fy*h+fx*reach];
            const curve=[mid[0]+fx*h*.331-fy*reach*.69,mid[1]+fy*h*.331+fx*reach*.69];
            const lum=tint*(.69+rnd()*.288+t*.202+side*.036);
            const r=1.67+2.04*rnd();
            line(mid,curve,end,r,rgb(lum,.33));
            if(i%3!==1)line(blend(mid,curve,.4),curve,end,r*.423,rgb(lum*1.292,.99));
          }
        }
        line(point(a,b,c,.92),c,[c[0],c[1]+5.7],2.3,rgb(tint*1.146,.516));
      };
      const pairs=open?5:style===0?7:8;
      for(let i=0;i<pairs;i++)for(const s of [-1,1]){
        const t=.014+(i+rnd()*.914)*.811/pairs;
        const a=point(root,bow,tip,t),span=sin(PI*(.15+.86*t));
        const reach=(61+rnd()*47)*span**.699;
        const end=[128+s*reach,min(a[1]+32+52*rnd(),224-.106*reach)];
        const mid=[a[0]+s*reach*(.387+.234*rnd()),a[1]+7+rnd()*26];
        const lum=(dark?124:148)+32*t+23*rnd();
        if((i+s+style)%3!==1){
          const q=point(a,mid,end,.392);
          const l=[min(234,max(22,end[0]-s*7)),min(241,end[1]+21)];
          branch(q,[q[0]+9*s,q[1]+26],l,6+3*rnd(),lum*.877);
        }
        branch(a,mid,end,(open?8:10)+4*rnd(),lum);
      }
      branch(root,bow,tip,12,dark?131:165,true);
    }
    function broad(style){
      const kind=style===5?6:style<6?0:style===6?1:style<9?2:style===9?3:style-10;
      const root=[128,0],mid=[107+42*rnd(),119],end=[128,245];
      const stem=(p,q,r,width)=>line(p,q,r,width,'rgb(157,111,92)');
      if(style>=10&&style!==14){
        const joint=point(root,mid,end,.116);
        stem(root,point(root,mid,end,.072),joint,5.13);
        leaf(joint,end,[86,93,77,91,78,93][style-10],kind,171,.319-rnd()*.55);return;
      }
      const narrow=kind===2,fern=style===14,pairs=fern?7:narrow?4:3;
      const leaves=[];
      stem(root,mid,point(root,mid,end,.903),narrow?3.741:5.47);
      for(let i=0;i<pairs;i++)for(const s of [-1,1]){
        const t=.054+.707*(i+.261*s+.317*rnd())/pairs;
        const node=point(root,mid,end,t),j=i/(pairs-1);
        const reach=(.959+.179*rnd())*(1-.17*j*j);
        const y=min(212,node[1]+(narrow?83:fern?40:62)+27*rnd());
        const base=[node[0]+s*(8+21*rnd()),node[1]+13+12*rnd()];
        const shoulder=[node[0]+s*12,node[1]+7];
        const tip=[128+s*103*reach,y];
        stem(node,shoulder,base,fern?2.7:3);
        const width=(fern?15:narrow?21:34)*(1-.21*j)*(.93+rnd()*.21);
        leaves.push([base,tip,width,kind,133+41*rnd()+22*j,s*(.62*rnd()-.22)]);
      }
      for(const args of leaves)leaf(...args);
      leaf(point(root,mid,end,.647),end,narrow||fern?21:33,kind,178,.29);
    }
    for(let i=0;i<layers;i++){
      x.save();x.translate(i%columns*256,Math.floor(i/columns)*256);
      x.beginPath();x.rect(0,0,256,256);x.clip();
      seed=92471+i*36193;
      if(i>=16)P.SWARD_INK.tuft(x,i-16);else if(i<4)conifer(i);else broad(i);
      x.restore();
    }
    return board;
  }
  // 只有 3D 场景真正用到图集才解码纸球与羊毛毯，桌面像素宠物不占这块显存。
  // 解码前显示同一网格上的底色。每个 WebGL 上下文只写一次，不因换房间、转身或改装重复解码。
  let paper,inkFailure=false;
  function prepareHome(){
    if(!P.ROOM_INK||!P.ORB_TINT||inkFailure||typeof Image==='undefined')return false;
    if(!paper){
      paper=new Image();
      paper.onerror=()=>{inkFailure=true;paper=null;};
      paper.src=P.ROOM_INK;
    }
    return true;
  }
  function bind(gl,u,station=false){
    if(u.uCrownInk==null)return;
    let t=cache.get(gl);
    const generation=P.g3.generation();
    gl.activeTexture(gl.TEXTURE4);
    if(!t||t.generation!==generation){
      // 树冠和草簇独立缩小。整张图集缩到最后几级时，相邻枝叶的颜色会跨格。
      // 逐层组织也让一片很斜的叶子可以沿着自己的长轴取样，不会混入隔壁树种。
      const tex=gl.createTexture(),image=paint(256,true,!!P.SWARD_INK),target=gl.TEXTURE_2D_ARRAY;
      const layers=image.height/256,chart=!!P.STATION_CHART&&layers===24;
      const pixels=image.getContext('2d').getImageData(0,0,image.width,image.height).data;
      for(let i=0;i<pixels.length;i+=4){
        const a=pixels[i+3]/255;
        pixels[i]*=a;pixels[i+1]*=a;pixels[i+2]*=a;
      }
      gl.bindTexture(target,tex);
      const home=chart&&prepareHome();
      gl.texStorage3D(target,6,gl.RGBA8,256,256,layers+(home?5:chart?1:0));
      gl.texSubImage3D(target,0,0,0,0,256,256,layers,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
      gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(target,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(target,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.texParameteri(target,gl.TEXTURE_MAX_LEVEL,5);
      gl.generateMipmap(target);
      const extension=gl.getExtension('EXT_texture_filter_anisotropic');
      if(extension)gl.texParameterf(target,extension.TEXTURE_MAX_ANISOTROPY_EXT,
        min(4,gl.getParameter(extension.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
      image.width=image.height=1;
      t={tex,generation,chart,home};cache.set(gl,t);
    }else gl.bindTexture(gl.TEXTURE_2D_ARRAY,t.tex);
    if(t.home&&paper?.complete&&paper.naturalWidth===256&&paper.naturalHeight===1024){
      // 拆成 4 层，分别缩小。球面东西半球共用接缝的出血，不能让红毯和蓝毯在远处混色。
      const target=gl.TEXTURE_2D_ARRAY;
      gl.texSubImage3D(target,0,0,0,25,256,256,4,gl.RGBA,gl.UNSIGNED_BYTE,paper);
      gl.generateMipmap(target);
      t.home=false;
    }
    // 与静态墨迹合用同一采样器。只在看到观测屋所在岛时写入第 24 层。
    if(station&&t.chart&&P.DEST){
      const target=gl.TEXTURE_2D_ARRAY;
      gl.texSubImage3D(target,0,0,0,24,256,256,1,gl.RGBA,gl.UNSIGNED_BYTE,P.STATION_CHART.pixels());
      gl.generateMipmap(target);
      t.chart=false;
    }
    gl.uniform1i(u.uCrownInk,4);
    gl.activeTexture(gl.TEXTURE0);
  }
  P.CROWN_INK={paint,bind,prepareHome};
})();
