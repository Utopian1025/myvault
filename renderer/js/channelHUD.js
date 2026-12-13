// 玩家点出水下地标后才显示。海图画完整路径，游泳时只指向身体能游过的下一段。
(function(){
  'use strict';
  const P=window.PP,A=P.CHANNELS,TAU=2*Math.PI;
  const pine='#103640',teal='#8be5d5',gold='#ffda89',ivory='#fff8e0';
  const clamp=(x,lo,hi)=>Math.min(hi,Math.max(lo,x));
  const face=(k=12,b=550)=>b+' '+k+'px "Segoe UI", "Microsoft YaHei", sans-serif';
  const disk=(g,x,y,r,c,stroke,w=1)=>{
    g.beginPath();g.arc(x,y,r,0,TAU);
    if(c){g.fillStyle=c;g.fill();}
    if(stroke){g.strokeStyle=stroke;g.lineWidth=w;g.stroke();}
  };
  function card(g,x,y,w,h,r,fill,stroke){
    g.beginPath();g.roundRect(x,y,w,h,r);
    g.fillStyle=fill;g.fill();
    if(stroke){g.strokeStyle=stroke;g.lineWidth=1;g.stroke();}
  }
  function compass(g,x,y,spin,dim=1){
    g.save();g.translate(x,y);g.scale(dim,dim);
    disk(g,0,0,13,pine,'#f4cc7c',1.12);
    for(let i=0;i<8;i++){
      g.rotate(TAU/8);
      g.fillStyle=i%2?gold:'#a4c6b3';
      g.fillRect(-.51,-11.5,1.02,i%2?2.1:1.3);
    }
    g.rotate(spin);
    g.fillStyle=gold;
    g.beginPath();g.moveTo(0,-10);g.lineTo(4.6,3);g.lineTo(0,1);g.lineTo(-4.6,3);g.closePath();g.fill();
    g.fillStyle=teal;
    g.beginPath();g.moveTo(0,8);g.lineTo(3,3.8);g.lineTo(0,2.6);g.lineTo(-3,3.8);g.closePath();g.fill();
    g.restore();
  }
  function direction(f,r){
    if(f.atPond&&r?.site.key==='exit')return {verb:'按 E 上岸',spin:0,there:true};
    if(!r)return {verb:'游离墙面再看方向',spin:0,stuck:true};
    if(r.at){
      if(r.site.key==='exit')return {verb:'按住空格上浮',spin:0,there:true};
      if(!r.site.relic&&!r.site.look)return {verb:'已抵达',spin:0,there:true};
    }
    let point=r.points[1],there=false;
    if(r.at&&(r.site.look||r.site.relic)){
      point=r.site.look||[r.site.u,r.site.v,r.site.z+1.75];
      there=true;
    }
    const x=point[0]-f.q.u,y=point[1]-f.q.v,d=Math.hypot(x,y),z=point[2]-f.q.z-(there?.75:0);
    const yaw=d>.084?Math.atan2(y,x)-f.yaw:0;
    const spin=Math.atan2(Math.sin(yaw),Math.cos(yaw));
    const trim=Math.abs(z)>.104&&d<.32&&!there;
    const climb=trim||Math.abs(z)>.7&&d<.97;
    const turn=Math.abs(spin)>.27&&d>.38;
    let verb=turn?(Math.abs(spin)>2.47?'向后转':spin<0?'向左转':'向右转'):'向前游';
    if(trim&&Math.abs(z)<.7)verb=z>0?'轻按空格':'轻按 C';
    else if(climb&&!there)verb=z>0?'空格上浮':'按 C 下潜';
    else if(there&&!turn){
      const pitch=Math.atan2(z*1.155,d*2.83)-f.pitch;
      verb=Math.abs(pitch)>.18?(pitch>0?'抬头看看':'向下看'):'看准后按 E';
    }else if(!turn&&Math.abs(z)>1.1)verb=z>0?'往上游':'向下游';
    return {spin:climb?0:spin,verb,there,point,climb};
  }
  function line(g,r,X,Y,big){
    if(!r||r.at||r.points.length<2)return;
    const h=big?2.1:1.47;
    g.save();g.lineJoin='round';g.lineCap='round';
    const arrow=[];
    let len=0;
    g.beginPath();
    for(let i=0;i<r.points.length;i++){
      const p=r.points[i],x=X(p[0]),y=Y(p[1]);
      if(!i){g.moveTo(x,y);continue;}
      const a=r.points[i-1],dist=Math.hypot(x-X(a[0]),y-Y(a[1]));
      if(big&&dist<2&&Math.abs(p[2]-a[2])>=1.45)arrow.push([x,y,p[2]>a[2]?1:-1]);
      len+=dist;g.lineTo(x,y);
    }
    if(len>8){
      g.lineWidth=h+2;g.strokeStyle='#103f47d6';g.stroke();
      g.lineWidth=h;g.strokeStyle=gold;g.setLineDash(big?[4,3]:[2.1,2.4]);g.stroke();g.setLineDash([]);
    }
    const out=[];
    for(const [x,y,dir] of arrow){
      if(out.some(p=>Math.hypot(p[0]-x,p[1]-y)<16))continue;
      out.push([x,y]);
      disk(g,x,y,6.7,pine,teal);
      g.beginPath();g.moveTo(x-3.3,y+dir*1.6);g.lineTo(x,y-dir*2.1);g.lineTo(x+3.3,y+dir*1.6);
      g.lineWidth=1.65;g.strokeStyle=ivory;g.stroke();
    }
    g.restore();
  }
  // 透视指针沿真实高程定位。背后的拐角由罗盘指示，避免把点画在视线背面的墙上。
  function marker(g,a,cam,V,x,y,w,h,t){
    if(!a.point||a.stuck||!cam||!V)return;
    const {point:p,there}=a;
    const px=p[0],py=p[1],pz=p[2]+(there?0:.75);
    const u=px-cam.eye[0],v=py-cam.eye[1],z=(pz-cam.eye[2])*1.155/2.83;
    const cy=Math.cos(cam.yaw),sy=Math.sin(cam.yaw),cp=Math.cos(cam.pitch),sp=Math.sin(cam.pitch);
    const along=u*cy+v*sy,front=along*cp+z*sp;
    if(front<.29)return;
    const scale=.5*h/Math.tan(cam.fov/2)/front;
    const a1=(v*cy-u*sy)*scale,b1=(along*sp-z*cp)*scale;
    if(Math.abs(a1)>w*.437||b1<h*-.331||b1>h*.343||!A.clearLook(V,cam.eye,[px,py,pz]))return;
    const xx=x+w*.5+a1,yy=y+h*.5+b1;
    if(xx<x+199&&yy<y+212)return;
    const pulse=.5+.5*Math.sin(t*.004),dim=clamp(h/650,.79,1.17);
    g.save();g.translate(xx,yy);g.scale(dim,dim);
    g.globalAlpha=.85;
    disk(g,0,0,9.5+pulse*2,null,'#14333fb0',3);
    disk(g,0,0,9.5+pulse*2,null,there?teal:gold,1.5);
    g.rotate(.785398);
    g.fillStyle=there?'#bdeeeabf':'#ffe8adc2';
    g.strokeStyle='#184246d9';g.lineWidth=1;
    for(let i=0;i<4;i++){
      g.rotate(1.570796);g.beginPath();
      g.moveTo(6,-6);g.lineTo(12,-10);g.lineTo(10,-12);g.closePath();g.fill();g.stroke();
    }
    g.restore();
  }
  function draw(g,f,r,cam,V,x,y,w,h,now,keys){
    const compact=w<645||h<396,small=w<425;
    const beacon=f.beacon;
    const style=beacon?direction(f,r):null;
    const closeCard=f.relicShow&&now-f.relicShow.t<5200;
    if(style&&!closeCard&&!f.aim&&!f.atPond)marker(g,style,cam,V,x,y,w,h,now);
    g.save();g.textAlign='left';g.textBaseline='middle';
    const seen=P.econ.E().relics||{},items=P.FORT.RELICS;
    const count=items.reduce((a,b)=>a+Number(!!seen[b.id]),0);
    const title=compact?'遗物 '+count+'/'+items.length:'水城档案  '+count+' / '+items.length;
    const font=compact?11.5:12.5;
    g.font=face(font,600);
    const rw=Math.ceil(g.measureText(title).width)+44;
    const right=x+w-14,base=y+h-(keys?Math.min(96,h*.22):11);
    const px=right-rw;
    if(!keys||w>853){
      card(g,px,base-31,rw,31,14,'#10343fe5','#e7ce8a94');
      card(g,px+7,base-24,17,17,5,ivory);
      g.fillStyle=pine;g.font=face(11,800);g.fillText('T',px+12,base-15.1);
      g.font=face(font,600);g.fillStyle=ivory;g.fillText(title,px+30,base-15);
    }
    const hint=beacon?style.verb:small?'U 回程':compact?'U 指向池口':'U 指向池口    Tab 海图';
    const extra=beacon&&!style.stuck&&!style.there&&!compact?'  '+Math.max(1,Math.round(r.length))+' 格':'';
    const name=beacon&&!compact?beacon.t+'  ·  ':'';
    const guide=beacon&&!style.stuck&&!style.there&&(w>490||f.keys.has('pilot'))?(f.keys.has('pilot')?'　松 I 停下':'　按住 I 跟游'):'';
    const text=name+hint+extra+guide;
    g.font=face(font,600);
    const available=px-x-29;
    if(available>86){
      const tw=Math.min(available,Math.ceil(g.measureText(text).width)+(beacon?49:29)),left=x+14;
      card(g,left,base-31,tw,31,14,'#10343fe5','#c5e1cf70');
      if(beacon)compass(g,left+16,base-15.5,style.spin,.86);
      g.fillStyle=beacon?gold:ivory;
      const indent=beacon?34:14;
      g.fillText(text,left+indent,base-15,tw-indent-10);
    }
    g.restore();
  }
  A.hud={line,draw,direction};
})();
