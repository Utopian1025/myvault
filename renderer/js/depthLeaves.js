// 每格是一段带叶脉的分枝。只烘焙遮盖率、叶片明暗与木质部分，树种、季节和天气仍由场景定色。
// 在进入纵谷前按需画一次，与地形顶点共享 UV。与人物远近、镜头朝向和屏幕分辨率无关。
(function depthLeaves(){
  'use strict';
  const P=window.PP,cache=new WeakMap();
  const {sin,cos,PI,min,max,hypot}=Math;
  function paint(side=256){
    const c=document.createElement('canvas');
    c.width=side*4;c.height=side*8;
    const x=c.getContext('2d',{willReadFrequently:true});
    let value=763089;
    const roll=()=>((value=Math.imul(value,1664525)+1013904223>>>0)>>>8)/16777216;
    const pigment=(a,b=0,d=0)=>'rgb('+Math.round(min(1,max(0,a))*255)+','+Math.round(b*255)+','+Math.round(d*255)+')';
    function twig(a,b,w,shade){
      x.strokeStyle=pigment(shade,.968,.115);
      x.lineCap='round';x.lineWidth=w;
      x.beginPath();x.moveTo(...a);x.lineTo(...b);x.stroke();
    }
    function leaf(t,z,r,w,angle,lit,dry){
      x.save();x.translate(t,z);x.rotate(angle);
      const k=r*(roll()-.5)*.41,rx=.284+.39*roll();
      const bottom=pigment(lit*.838,.015,dry*.28),top=pigment(min(.988,lit+.114),.021,dry*.477);
      const point=[r,k],vein=[r*rx,k*rx];
      x.beginPath();x.moveTo(0,0);
      x.bezierCurveTo(r*.231,-w*.78,r*.588,-w+k*.657,...point);
      x.quadraticCurveTo(...vein,0,0);x.fillStyle=top;x.fill();
      x.beginPath();x.moveTo(0,0);
      x.bezierCurveTo(.284*r,w*.88,.669*r,w*.77+k*.331,...point);
      x.quadraticCurveTo(...vein,0,0);x.fillStyle=bottom;x.fill();
      if(r>12){
        x.strokeStyle=pigment(min(1,lit+.246),0,.079+dry*.611);
        x.lineWidth=.724;
        x.beginPath();x.moveTo(1,0);x.lineTo(.804*r,k*.838);x.stroke();
      }
      x.restore();
    }
    function branch(a,b,r,lit,n,warm,spear){
      const dx=b[0]-a[0],dy=b[1]-a[1],len=hypot(dx,dy),dir=Math.atan2(dy,dx);
      const p=(t,d=0)=>[a[0]+dx*t+dy*d/len,a[1]+dy*t-dx*d/len];
      const off=(roll()-.5)*len*.193;
      const mid=p(.531,off);
      twig(a,mid,r*.144,lit*.663);twig(mid,b,r*.081,lit*.712);
      for(let j=0;j<n;j++){
        const f=.124+.817*(j+roll()*.735)/n,s=j%2?-1:1;
        const at=p(f,off*min(f/.531,(1-f)/.469));
        const angle=dir+s*(.461+roll()*.871)*(1-f*.28);
        const size=(.427+.679*roll())*r*(1-.176*f);
        leaf(at[0],at[1],size,(spear?.217:.346)*size*(.774+.531*roll()),angle,lit*(.713+.272*roll()+.137*f),warm*roll());
      }
      leaf(...b,r*.717,r*(spear?.131:.226),dir,lit+.147,warm*.819);
    }
    for(let i=0;i<16;i++){
      x.save();x.translate(i%4*side,Math.floor(i/4)*side);x.scale(side/256,side/256);
      x.beginPath();x.rect(2,2,252,252);x.clip();
      const h=i>>2,spear=h===3||h===1;
      const center=[127.5,247.5],base=[125+roll()*14,162],stalk=[98+roll()*52,65];
      twig(center,base,4.619,.307);twig(base,stalk,3.424,.419);
      for(let rank=0;rank<2;rank++){
        const count=rank?7:8;
        for(let j=0;j<count;j++){
          const s=j%2===0?1:-1,f=(j+.832*roll())/count;
          const a=[base[0]*(1-f*.817)+stalk[0]*f*.817,base[1]-f*86];
          const d=(.429+.581*sin(PI*f))*(rank?.788:1.061);
          const k=(58+39*roll())*d;
          const y=(h===3?37:12)*(.3+roll());
          const b=[a[0]+s*k*.433,a[1]-y];
          const tip=[a[0]+s*k,a[1]+(h===3?17:-12)-y-37*f];
          const size=h===1?31.73:h===3?24.26:22.426;
          const lit=.181+.34*rank+.237*roll()+.067*f;
          const warm=h===2?1:.238;
          if(rank===0)branch(a,b,size*.958,lit,6,warm,spear);
          else twig(a,b,2.037,.274);
          branch(b,tip,size,lit,7,warm,spear);
        }
        branch([base[0],base[1]+12],stalk,22.426,.266+rank*.48,12,h===2?.61:.11,spear);
      }
      const top=[92+roll()*71,34];
      branch(stalk,top,25,.79,6,h===2?.523:.227,spear);
      for(let i=0;i<4;i++){
        const x0=90+roll()*65,y0=105+roll()*68;
        branch([x0,y0],[x0+44*(roll()-.5),y0-41],16,.593+.285*roll(),5,.379,spear);
      }
      x.restore();
    }
    // 下四排属于地表。红色记录明暗，绿色表示露出的花瓣，蓝色是干枯或抽穗程度。
    // 不画一张整丛的剪影。每片叶的弯折点、沿脉高光、枯尖与邻片都有不同的高度。
    function sward(root,tip,bow,w,lit,dry){
      const [x0,y0]=root,[x1,y1]=tip;
      const cx=x0+(x1-x0)*.318+bow,cy=y0+(y1-y0)*.776-Math.abs(bow)*.943;
      x.fillStyle=pigment(lit*.757,0,dry*.7);
      x.beginPath();x.moveTo(x0-w*.406,y0);x.quadraticCurveTo(cx-w,cy,x1,y1);
      x.quadraticCurveTo(cx,cy,x0+w*.233,y0);x.fill();
      x.fillStyle=pigment(lit,0,dry);
      x.beginPath();x.moveTo(x0,y0);x.quadraticCurveTo(cx,cy,x1,y1);
      x.quadraticCurveTo(cx+w*.736,cy,x0+w*.49,y0);x.fill();
      if(w>4){
        x.strokeStyle=pigment(min(1,lit+.126),0,dry*.79);
        x.lineWidth=.687;x.beginPath();x.moveTo(x0,y0);
        x.quadraticCurveTo(cx,cy,x1,y1);x.stroke();
      }
    }
    function ear(a,b,lit,dry,daisy=false){
      const step=(t,d=0)=>[a[0]*(1-t)+b[0]*t+d,a[1]*(1-t)+b[1]*t];
      x.strokeStyle=pigment(lit*.807,0,dry*.518);
      x.lineWidth=1.873;
      x.beginPath();x.moveTo(...a);x.lineTo(...b);x.stroke();
      if(daisy){
        x.save();x.translate(...b);x.rotate(roll()*PI);
        x.scale(.66+.504*roll(),.537+.477*roll());
        for(let n=0;n<8;n++){
          x.rotate(PI*.25+.086*roll());
          x.fillStyle=pigment(.587+.393*roll(),.961,.114);
          x.beginPath();x.ellipse(6.17,0,4.96,1.92,.067,0,PI*2);x.fill();
        }
        x.fillStyle=pigment(.874,.565,.865);
        x.beginPath();x.arc(0,0,3.165,0,2*PI);x.fill();x.restore();
      }else{
        for(let j=0;j<11;j++){
          const t=.811+.0184*j,dir=j%2?1:-1,p=step(t),b=step(t+.053,(6.3-.29*j)*dir);
          sward(p,b,.616*dir,3.033,lit*(.887+.178*roll()),dry);
        }
      }
    }
    for(let i=0;i<16;i++){
      x.save();x.translate(i%4*side,(4+Math.floor(i/4))*side);x.scale(side/256,side/256);
      x.beginPath();x.rect(3,3,250,250);x.clip();
      const meadow=i<8,mature=i>=4&&i<8,brake=i>=8&&i<12;
      const bias=roll()*41-19.25;
      for(let p=0;p<3;p++){
        const center=64+63*p+8*roll(),root=[center,250];
        const n=brake?9:25;
        for(let j=0;j<n;j++){
          const f=(j+roll())/n,dx=(roll()-.5)*123;
          const ht=(.281+roll()*.602)*(1-.25*f)*(1-.683*Math.abs(dx)/76);
          const bottom=[center+dx*.45+19*(roll()-.5),252];
          const tip=[bottom[0]+dx*.62+ht*bias,238-216*ht];
          const lit=.257+.377*f+.416*roll();
          const dry=mature?.34+.661*roll():roll()*.235;
          sward(bottom,tip,(roll()-.48)*29,brake?9.43:2.56+6.32*roll(),lit,dry);
        }
        if(brake){
          for(let j=0;j<5;j++){
            const sign=j%2?1:-1,dir=sign*(.119+.694*roll()),scale=96+112*roll(),spread=scale*sin(dir);
            let last=root;
            for(let n=1;n<16;n++){
              const t=n/15,q=[center+spread*t*(.579+t*.524),249-scale*t*(1.34-.39*t)-.179*t*scale*cos(dir)+.41*t*t*Math.abs(spread)];
              x.strokeStyle=pigment(.587+.211*t,0,.158);x.lineWidth=1.763-.918*t;
              x.beginPath();x.moveTo(...last);x.lineTo(...q);x.stroke();
              if(n>2){
                const len=scale*.191*(1.36-t)*(.657+.456*roll()),lit=.248+.4*t+.211*roll();
                for(let s of [-1,1])leaf(...q,len,len*.268,dir-PI*.5+s*(.996-.282*t),lit,.148);
              }
              last=q;
            }
          }
        }else if(!meadow||mature||i===2){
          const n=mature?6:1+Math.floor(roll()*3);
          for(let j=0;j<n;j++){
            const b=[center-47+91*roll(),24+84*roll()];
            ear(root,b,.631+.327*roll(),mature?.926:.137,i>=12);
          }
        }
      }
      x.restore();
    }
    return x.getImageData(0,0,c.width,c.height);
  }
  function bind(gl,u){
    if(u.uSprig==null)return;
    let t=cache.get(gl);
    const stamp=P.g3.generation();
    gl.activeTexture(gl.TEXTURE11);
    if(!t||t.stamp!==stamp){
      const tex=gl.createTexture();
      t={tex,stamp};cache.set(gl,t);
      const art=paint(),pixels=art.data;
      // 预乘后再生成 mip，远景稀疏的边梢不会落进一圈黑像素。
      for(let i=0;i<pixels.length;i+=4){
        const f=pixels[i+3]/255;
        pixels[i]*=f;pixels[i+1]*=f;pixels[i+2]*=f;
      }
      gl.bindTexture(gl.TEXTURE_2D,tex);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,art.width,art.height,0,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      const aniso=gl.getExtension('EXT_texture_filter_anisotropic');
      if(aniso)gl.texParameterf(gl.TEXTURE_2D,aniso.TEXTURE_MAX_ANISOTROPY_EXT,
        min(4,gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
      gl.generateMipmap(gl.TEXTURE_2D);
    }else gl.bindTexture(gl.TEXTURE_2D,t.tex);
    gl.uniform1i(u.uSprig,11);
    gl.activeTexture(gl.TEXTURE0);
  }
  P.DEPTH_LEAVES={paint,bind};
})();
