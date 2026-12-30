// 每格是一段带叶脉的分枝。只烘焙遮盖率、叶片明暗与木质部分，树种、季节和天气仍由场景定色。
// 在进入纵谷前按需画一次，与地形顶点共享 UV。与人物远近、镜头朝向和屏幕分辨率无关。
(function depthLeaves(){
  'use strict';
  const P=window.PP,cache=new WeakMap();
  const {sin,cos,PI,min,max,hypot}=Math;
  function paint(side=256){
    const c=typeof document==='undefined'?new OffscreenCanvas(1,1):document.createElement('canvas');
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
    // 上四行固定为四种树势。末行的前半是垂枝，后半留给风口五针成束的旗松。
    // 每片树叶从一段叶柄长出。用曲线把基部、最宽处和缺损合成一个连续的轮廓。
    function leaf(t,z,r,w,angle,lit,dry,kind=3){
      const scale=roll(),asym=roll(),rot=angle+(scale-.5)*.157;
      const petiole=r*(kind===3?.056:.062+.063*asym),unit=kind===3?.838:kind===1?1.115:1.;
      const x0=t+cos(rot)*petiole,y0=z+sin(rot)*petiole;
      const len=r-petiole,bend=(scale-.49)*r*.244;
      const width=Math.min(w*unit,len*(kind===1?.517:kind===3?.31:.474));
      const low=pigment(lit*.843+.042,.017,dry*.27);
      const high=pigment(.113+lit*.936,.028,dry*.49);
      x.save();x.translate(x0,y0);x.rotate(rot);
      x.strokeStyle=low;x.lineCap='round';
      x.lineWidth=min(1.493,.491+.029*len);
      x.beginPath();x.moveTo(-petiole-.3,0);
      x.quadraticCurveTo(-petiole*.453,bend*.128,len*.153,bend*.078);x.stroke();
      const mid=.498*bend+.084*width*(asym-.5);
      for(let side=-1;side<2;side+=2){
        const y=side*width*(1.+(asym-.5)*.425*side);
        x.beginPath();x.moveTo(0,0);
        if(kind===0){
          // 榆叶阔基，叶柄两侧不齐，叶缘有微波和小齿。
          x.bezierCurveTo(.014*len,1.034*y,.188*len,.897*y,.319*len,y*.969+bend*.113);
          x.quadraticCurveTo(.381*len,.957*y+mid*.447,.423*len,.905*y+mid*.621);
          x.lineTo(.431*len,.979*y+mid*.648);
          x.bezierCurveTo(.623*len,.989*y+mid,.871*len,.473*y+bend,1.*len,bend);
        }else if(kind===1){
          // 潮湿林下的心形叶。基部回卷，宽肩收成很短的滴水尖。
          x.bezierCurveTo(-.133*len,.432*y,.044*len,1.034*y,.336*len,1.005*y+bend*.199);
          x.bezierCurveTo(.631*len,.979*y+mid,.732*len,.393*y+bend,.891*len,.178*y+bend);
          x.quadraticCurveTo(.959*len,.096*y+bend,len,bend);
        }else if(kind===2){
          // 掌状裂片共有一个叶基，主脉向外侧展开。
          x.bezierCurveTo(.016*len,.395*y,.199*len,.551*y,.188*len,.986*y);
          x.quadraticCurveTo(.347*len,.903*y,.422*len,.546*y+mid*.719);
          x.quadraticCurveTo(.64*len,1.061*y+mid,.744*len,.969*y+mid);
          x.quadraticCurveTo(.731*len,.576*y+mid,.601*len,.290*y+mid);
          x.bezierCurveTo(.755*len,.295*y+mid,.846*len,.199*y+bend,len,bend);
        }else{
          // 顺重力垂落的浅羽裂小叶，近枝较宽，末端是钝弧。
          x.bezierCurveTo(.047*len,.751*y,.543*len,.776*y+mid,.776*len,.642*y+bend);
          x.quadraticCurveTo(.978*len,.563*y+bend,len,bend);
        }
        x.quadraticCurveTo(.559*len,mid-.284*side,0,0);
        x.fillStyle=side===-1?high:low;x.fill();
      }
      if(len>11.56){
        x.lineWidth=.638;x.strokeStyle=pigment(min(.979,.171+lit),.021,.118+dry*.526);
        x.beginPath();x.moveTo(.25,0);x.quadraticCurveTo(.487*len,.898*mid,.912*len,.913*bend);
        if(kind===2||kind===1&&len>18){
          const root=kind===1?.206:.148;
          x.moveTo(root*len,mid*.27);x.quadraticCurveTo(.386*len,.447*width,.611*len,.687*width+mid);
          x.moveTo(root*len,mid*.27);x.quadraticCurveTo(.337*len,-.491*width,.489*len,-.654*width+mid);
        }
        x.stroke();
      }
      x.restore();
    }
    function branch(a,b,r,lit,n,warm,kind){
      const dx=b[0]-a[0],dy=b[1]-a[1],len=hypot(dx,dy),dir=Math.atan2(dy,dx);
      const p=(t,d=0)=>[a[0]+dx*t+dy*d/len,a[1]+dy*t-dx*d/len];
      const off=(roll()-.5)*len*.243;
      const mid=p(.531,off);
      twig(a,mid,r*.103,lit*.663);twig(mid,b,r*.057,lit*.712);
      for(let j=0;j<n;j++){
        const f=.096+.862*(j+roll()*.694)/n,s=j%2?-1:1;
        const at=p(f,off*min(f/.531,(1-f)/.469));
        const angle=dir+s*(.669+roll()*.733)*(1-f*.274)+(kind===3?.174:0);
        const size=(.528+.583*roll())*r*(1-.137*f);
        const wide=kind===2?.553:kind===1?.435:kind===3?.331:.371;
        leaf(...at,size,wide*size*(.716+.554*roll()),angle,lit*(.741+.272*roll()+.116*f),warm*roll(),kind);
      }
      leaf(...b,r*.784,r*(kind===3?.183:kind===2?.474:.319),dir,lit+.126,warm*.821,kind);
    }
    function tuft(column){
      // 温软的长针在当年枝上以五枚为一束聚生，长短不齐，压弯方向随小枝，不等距排在主轴两侧。
      const upper=column===3,b=[122+roll()*13,156],root=[127,255];
      const crown=[(upper?91:126)+56*roll(),41];
      twig(root,b,4.65,.403);twig(b,crown,3.46,.523);
      for(let j=0;j<12;j++){
        const s=j%2?-1:1,f=(j+roll()*.837)/12;
        const a=[b[0]+(crown[0]-b[0])*f,b[1]+(crown[1]-b[1])*f];
        const r=(57+43*roll())*(.38+.61*sin(.619+2.19*f))*(1-.228*f);
        const d=upper?.214:.307,bend=8+roll()*29;
        const stem=[a[0]+s*.551*r,a[1]-r*d+bend*.484];
        const end=[a[0]+s*r,a[1]-r*d-bend*.607];
        twig(a,stem,2.496,.408);twig(stem,end,1.419,.542);
        const base=.333+.252*f+.077*roll();
        for(let k=0;k<13;k++){
          const t=k/13+(k===12?.076:roll()*.073);
          const lo=t<.5?a:stem,hi=t<.5?stem:end,u=t<.5?2*t:2*t-1;
          const x0=lo[0]*(1-u)+hi[0]*u,y0=lo[1]*(1-u)+hi[1]*u;
          const angle=(s<0?-PI:0)+s*((k%2?-.815:.475)*(1.-t*.58)-.663*t+roll()*.312);
          const l=(13.2+21.3*roll())*(.77+.227*t),drape=6.+10.*roll();
          for(let h=-2;h<=2;h++){
            const v=angle+s*(h*.138+.117*(roll()-.5)),dx=cos(v)*l,dy=sin(v)*l;
            x.strokeStyle=pigment(base+.243*t+.093*h+.087*roll(),.012,.154*roll());
            x.lineCap='round';x.lineWidth=.913+.815*roll();
            x.beginPath();x.moveTo(x0,y0);
            x.bezierCurveTo(x0+dx*.319,y0+.256*dy-.321*drape,x0+dx*.648,y0+.647*dy+.074*drape,
              x0+dx*(1+.105*h),y0+dy+drape*(.512-.326*t));
            x.stroke();
          }
        }
      }
      const [cx,cy]=crown;
      for(let i=0;i<21;i++){
        const a=(i/20-.5)*1.704+.046*sin(i*5.16),l=13+18*roll();
        x.strokeStyle=pigment(.51+.34*roll(),0,.142);x.lineWidth=1.396;
        x.beginPath();x.moveTo(cx,cy+4.);
        x.quadraticCurveTo(cx+l*.357*sin(a),cy-.763*l,cx+l*sin(a),cy-l*cos(a));x.stroke();
      }
    }
    for(let i=0;i<16;i++){
      x.save();x.translate(i%4*side,Math.floor(i/4)*side);x.scale(side/256,side/256);
      x.beginPath();x.rect(2,2,252,252);x.clip();
      const h=i>>2;
      // 给最外缘的小叶留下相邻图格之间的透明间隔。叶柄底部仍接在原枝端。
      x.translate(128,254);x.scale(h===1?.879:h===3?.913:.931,.958);x.translate(-128,-254);
      if(h===3&&i>=14){tuft(i%4);x.restore();continue;}
      const center=[127.5,253.5],base=[125+roll()*14,162],stalk=[98+roll()*52,65];
      twig(center,base,4.247,.307);twig(base,stalk,3.424,.419);
      for(let rank=0;rank<2;rank++){
        const count=rank?7:8;
        for(let j=0;j<count;j++){
          const s=j%2===0?1:-1,f=(j+.832*roll())/count;
          const a=[base[0]*(1-f*.817)+stalk[0]*f*.817,base[1]+(stalk[1]-base[1])*f*.817];
          const d=(.429+.581*sin(PI*f))*(rank?.788:1.061);
          const k=(58+39*roll())*d;
          const y=(h===3?28:12)*(.3+roll());
          const b=[a[0]+s*k*.433,a[1]-y];
          const tip=[a[0]+s*k,a[1]+(h===3?42:-12)-y-37*f];
          const size=h===1?27.76:h===3?21.22:h===2?26.81:22.73;
          const lit=.181+.34*rank+.237*roll()+.067*f;
          const warm=h===2?1:.238;
          if(rank===0)branch(a,b,size*.958,lit,6,warm,h);
          else twig(a,b,2.037,.274);
          branch(b,tip,size,lit,7,warm,h);
        }
        branch(base,stalk,22.426,.266+rank*.48,12,h===2?.61:.11,h);
      }
      const top=[92+roll()*71,34];
      branch(stalk,top,25,.79,6,h===2?.523:.227,h);
      for(let i=0;i<4;i++){
        const u=.114+roll()*.422,x0=base[0]+u*(stalk[0]-base[0]),y0=base[1]+u*(stalk[1]-base[1]);
        branch([x0,y0],[x0+(29+11*roll())*(i%2?1:-1),y0-41],16,.593+.285*roll(),5,.379,h);
      }
      x.restore();
    }
    // 下四排属于地表。红色记录明暗，绿色表示露出的花瓣，蓝色是干枯或抽穗程度。
    // 不画一张整丛的剪影。每片叶的弯折点、沿脉高光、枯尖与邻片都有不同的高度。
    function sward(root,tip,bow,w,lit,dry){
      const [x0,y0]=root,[x1,y1]=tip;
      const cx=x0+(x1-x0)*.426+bow,cy=y0+(y1-y0)*.717-Math.abs(bow)*.793;
      x.fillStyle=pigment(lit*.757,0,dry*.7);
      const dx=x1-x0,dy=y1-y0,ln=Math.hypot(dx,dy)||1;
      const ex=dy*w*.093/ln,ey=-dx*w*.093/ln;
      x.beginPath();x.moveTo(x0-w*.431,y0);x.quadraticCurveTo(cx-w,cy,x1+ex,y1+ey);
      x.quadraticCurveTo(x1,y1-1,x1,y1);x.quadraticCurveTo(cx,cy,x0+w*.198,y0);x.fill();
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
      // 羽蕨常贴湿岸。向阳草坡则以疏密不一的叶鞘向四周外弯，避免用齐切矩形挡住茎下的土。
      const axis=roll()>.5?1:-1;
      for(let p=0;p<3;p++){
        const center=52+72*p+23*(roll()-.5),root=[center,253];
        const n=brake?6:(p===1?21:11+Math.floor(7*roll()));
        const flat=p===1?.976:.588+roll()*.436;
        const lie=(p-1)*.332+axis*roll()*.303;
        for(let j=0;j<n;j++){
          const f=(j+roll())/n,dx=(roll()-.5)*(p===1?151:113);
          const ht=(.176+roll()*.725)*(1-.296*f)*(1-.664*Math.abs(dx)/78)*flat;
          const bottom=[center+dx*.246+13*(roll()-.5),250+3.7*Math.sin(f*13.717+p*1.866)];
          const tip=[max(5,min(251,bottom[0]+dx*.732+ht*bias+ht*58*lie)),244-211*ht+7*cos(j)];
          const lit=.257+.377*f+.416*roll();
          const dry=mature?.34+.661*roll():roll()*.235;
          sward(bottom,tip,lie*33+(roll()-.46)*37,brake?8.13:3.46+6.01*roll(),lit,dry);
        }
        if(brake){
          for(let j=0;j<5;j++){
            const sign=j%2?1:-1,dir=sign*(.139+.794*roll()),scale=85+106*roll(),spread=scale*sin(dir);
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
  // 使用地形线程送回的同一笔墨。叶面没有季节、存档或光线依赖，只需要一张图。
  // 感知到切换世界或图形代次变化后，未上传的中间像素立即丢弃。
  let raster=null,installed=-1;
  function ink(){
    const art=paint(),pixels=art.data;
    // 预乘后再生成 mip，远景稀疏的边梢不会落进一圈黑像素。
    for(let i=0;i<pixels.length;i+=4){
      const f=pixels[i+3]/255;
      pixels[i]*=f;pixels[i+1]*=f;pixels[i+2]*=f;
    }
    return {width:art.width,height:art.height,pixels};
  }
  function ready(stamp){return installed===stamp||raster?.stamp===stamp;}
  function feed(stamp,image){
    if(ready(stamp)||stamp!==P.g3.generation()||image?.width!==1024||image?.height!==2048||
      image.pixels?.byteLength!==8388608)return false;
    raster={stamp,...image};
    return true;
  }
  function clear(){raster=null;}
  function leaflet(){
    // 不支持离屏 2D 的设备沿用同步绘制，不能阻断地形装配。
    try{
      const start=performance.now(),sprig=ink();
      self.postMessage({sprig,ms:performance.now()-start},[sprig.pixels.buffer]);
    }catch{}
  }
  function source(stamp){
    if(ready(stamp)||!window.OffscreenCanvas)return '';
    return ['\n{const {sin,cos,PI,min,max,hypot}=Math;',paint.toString(),ink.toString(),
      '(',leaflet.toString(),')();}\n'].join('\n');
  }
  function bind(gl,u){
    if(u.uSprig==null)return;
    let t=cache.get(gl);
    const stamp=P.g3.generation();
    gl.activeTexture(gl.TEXTURE11);
    if(!t||t.stamp!==stamp){
      const tex=gl.createTexture();
      t={tex,stamp};cache.set(gl,t);
      const art=raster?.stamp===stamp?raster:ink();
      raster=null;
      installed=stamp;
      gl.bindTexture(gl.TEXTURE_2D,tex);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,art.width,art.height,0,gl.RGBA,gl.UNSIGNED_BYTE,art.pixels);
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
  P.DEPTH_LEAVES={paint,bind,feed,source,clear};
})();
