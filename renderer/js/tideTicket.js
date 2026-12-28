// 海上车票。上车无需读说明，沿途只在下一步会变时抬起小票。想去哪一站时再展开整线。
(function(){
  'use strict';
  const P=window.PP,T=P.TIDEWAY,A=P.AIRWAYS,R=P.TIDE_RIDE;
  const {max,min,PI,cos,sin,round,abs}=Math;
  const ink='#3f332e',blue='#2c4c5a',red='#973f2b',ochre='#b18656',milk='#ffedc9';
  const title=st=>A.name(st.island);
  let fibre=null;
  function line(g,c,t,...a){
    g.beginPath();g.moveTo(...a[0]);for(let i=1;i<a.length;i++)g.lineTo(...a[i]);
    g.lineWidth=t;g.strokeStyle=c;g.stroke();
  }
  function oval(g,x,y,r,fill,stroke,w=1){
    g.beginPath();g.arc(x,y,r,0,2*PI);
    if(fill){g.fillStyle=fill;g.fill();}if(stroke){g.lineWidth=w;g.strokeStyle=stroke;g.stroke();}
  }
  function label(g,s,x,y,w,size=15,c=ink,align='center',outline=false){
    g.font='400 '+size+'px "'+(size>=17?'Desktopia Brush':'Desktopia Ledger')+'","Microsoft YaHei",sans-serif';
    g.textAlign=align;g.textBaseline='middle';g.fillStyle=c;
    if(outline){g.strokeStyle='#f4e1b9e3';g.lineWidth=3.65;g.lineJoin='round';g.strokeText(s,x,y,w);}
    g.fillText(s,x,y,w);
  }
  function rectangle(g,x,y,w,h,col,r=4){
    g.fillStyle=col;g.beginPath();g.roundRect(x,y,w,h,r);g.fill();
  }
  function token(g,x,y,d,t){
    g.save();g.translate(x,y);g.scale(d/24,d/24);
    g.lineWidth=1.4;g.strokeStyle=t;g.lineJoin='round';g.lineCap='round';
    g.beginPath();g.roundRect(-7.56,-9.12,15.12,14.5,3.03);g.stroke();
    line(g,t,1.34,[-7.3,-1.49],[7.32,-1.49]);line(g,t,1.27,[0,-8.87],[0,-1.61]);
    for(const a of [-1,1]){oval(g,a*4.14,1.84,1.14,t);line(g,t,1.49,[a*3.13,5.52],[a*6.48,9.11]);}
    line(g,t,1.13,[-5.13,7.87],[5.13,7.87]);
    g.restore();
  }
  function soon(f){
    if(f.phase==='run')return f.leg.run.duration-f.timer;
    return 0;
  }
  function postcard(g,x,y,r,st,selected,here){
    oval(g,x,y,r+1.58,'#f9e7bc',selected?red:here?blue:'#896341',selected?2.42:1.34);
    g.save();g.beginPath();g.arc(x,y,r-.53,0,2*PI);g.clip();
    const w=r*2.41;
    if(!P.ATLAS?.paint(g,{id:st.id||'home1'},x-w*.5,y-w*.5,w,w))oval(g,x,y,r*.71,blue);
    g.restore();
    if(here)oval(g,x+r*.71,y-r*.72,3.7,blue,milk,1.15);
  }
  // 按航图高度格找岛缘。每次换票幅或新岛进入视野才重绘，本帧只移动列车和图针。
  let chartBack=null;
  function rimOf(s){
    const data=A.shells?.get(s),n=44,bank=new Array(n).fill(0),rays=[];
    if(data)for(let i=0;i<data.z.length;i++){
      if(!data.z[i])continue;
      const x=i%data.dim+.5-data.dim*.5,y=Math.floor(i/data.dim)+.5-data.dim*.5;
      const ray=(round(Math.atan2(y,x)*n/(2*PI))+n)%n;
      bank[ray]=max(bank[ray],Math.hypot(x,y));
    }
    for(let j=0;j<n;j++){
      const a=j*2*PI/n;
      const shore=.566*bank[j]+.217*(bank[(j+1)%n]+bank[(j+n-1)%n]);
      const r=shore||(s.id&&s.key!=='brook'?P.DEST?.coastRadius?.(a,s.id):0)||s.radius*.78;
      rays.push([cos(a)*r,sin(a)*r]);
    }
    return rays;
  }
  function rose(g,x,y,r){
    g.save();g.translate(x,y);g.scale(r/24,r/24);
    oval(g,0,0,18.7,null,'#66523c82',.77);oval(g,0,0,15.5,null,'#7159407e',.63);
    for(let i=0;i<32;i++){
      if(i%4===0){
        const d=i%8===0?23:14;
        g.fillStyle=i===0?red:'#4a6362';
        g.beginPath();g.moveTo(0,-d);g.lineTo(0,0);g.lineTo(-3,-3);g.closePath();g.fill();
        g.fillStyle='#ead3a9';g.beginPath();g.moveTo(0,-d);g.lineTo(2.86,-3);g.lineTo(0,0);
        g.fill();g.strokeStyle='#513c2c98';g.lineWidth=.545;g.stroke();
      }else line(g,'#54433196',i%2?.579:1.043,[0,16.8],[0,19.1]);
      g.rotate(PI/16);
    }
    oval(g,0,0,2.53,milk,red,.8);oval(g,0,0,.97,red);
    label(g,'北',0,-29.1,18,12,red);g.restore();
  }
  // 副联的版画。沿用车体弧顶、对开门、分格长窗和水中的钢轨。
  function trainPrint(g,x,y,k){
    g.save();g.translate(x,y);g.scale(k,k);g.rotate(-.022);
    const paint='#28535ae0',shadow='#174b5359',seal='#8a412f';
    g.lineJoin='round';g.lineCap='round';
    for(let a=0;a<22;a++){
      const X=4+sin(a*5)*51,Y=8.4+a*.516;
      line(g,shadow,.594,[X-6,Y],[X+8+5*cos(a),Y-.36]);
    }
    for(const d of [-1,1]){
      line(g,paint,.927,[d*42,2],[d*73,2],[d*77,2.18]);
      line(g,paint,.627,[d*47,4],[d*65,4]);
      for(const j of [17,31])oval(g,d*j-1,.5,3.5,blue,'#dec295',.72);
      for(const j of [10,51])line(g,paint,1.78,[d*j,4],[d*j,9.56]);
    }
    rectangle(g,-43.5,-17.87,87,18.31,seal,[3,3,.5,1]);
    line(g,paint,1.96,[-44,-17],[-38,-20.61],[31,-20.61],[39,-19.87],[44,-17.51]);
    line(g,paint,.84,[-46,-16.53],[45,-16.53]);
    line(g,milk,.78,[-42,-5],[42,-5]);
    for(const d of [-1,1])for(let i=0;i<5;i++){
      const x=d*(10.83+6.864*i);
      rectangle(g,x-2.85,-14.81,5.52,8.49,'#eed9af',.81);
      rectangle(g,x-2.21,-14.1,4.36,6.74,paint,.79);
      line(g,'#c5c19c',.55,[x-1.68,-8.84],[x+1.448,-13.7]);
    }
    for(const d of [-1,1]){
      rectangle(g,d*3.17-2.79,-15.13,5.54,14.5,'#e4c79d',.93);
      rectangle(g,d*3.17-2.17,-14.26,4.19,7.67,paint,.832);
      line(g,paint,.64,[d*3.17,-4.9],[d*3.17,-2]);
    }
    line(g,paint,1.11,[-61,4],[65,4]);
    for(let j=0;j<3;j++){
      const p=23+14*j,h=-28-j*4+(j===1?-1.76:3);
      g.beginPath();g.moveTo(p-6,h-1.32);g.quadraticCurveTo(p-2,h-1.76,p,h+1);
      g.quadraticCurveTo(p+1.62,h-2.24,p+5,h-2.72);g.lineWidth=1.21;g.strokeStyle=paint;g.stroke();
    }
    g.restore();
  }
  function seascape(g,w,h,scale,origin){
    const key=[w,h,scale,A.shells?.size||0].join();
    if(chartBack?.key!==key){
      const canvas=document.createElement('canvas'),d=canvas.getContext('2d');
      canvas.width=Math.ceil(w*2);canvas.height=Math.ceil(h*2);
      d.scale(2,2);d.lineJoin='round';d.lineCap='round';
      const pos=p=>[w*.5+(p.x+254)*scale,h*.5+(p.y-219)*scale];
      for(let i=0;i<83;i++){
        const u=sin(7.133*i)*w*.5+w*.5,v=(.5+.499*cos(i*.91351))*h;
        const l=3.111+2.113*sin(i*.579);
        for(let j=0;j<2;j++)line(d,'#35646737',.729,[u-l*1.4,v+j*2.56],
          [u-l*.7,v+j*2.56-1.05],[u+.24*l,v+j*2.56],[u+l,v+j*2.56-1.03]);
      }
      const active=new Set(T.stops.map(t=>t.island));
      const width=min(w/364,h/273);
      for(const s of A.all){
        const [x,y]=pos(s),radius=scale*s.radius+13;
        if(x< -radius||y< -radius||x>w+radius||y>h+radius)continue;
        const bank=rimOf(s),here=active.has(s);
        if(!here&&(Math.hypot(x-37*width,y-45*width)<radius+23*width||x<125*width&&y>h-51*width))continue;
        d.save();d.translate(x,y);
        const path=(k,stroke,fill,width)=>{
          d.beginPath();
          for(const [a,b]of bank)d.lineTo(a*scale*k,b*scale*k);
          d.closePath();
          if(fill){d.fillStyle=fill;d.fill();}
          if(stroke){d.strokeStyle=stroke;d.lineWidth=width;d.stroke();}
        };
        d.globalAlpha=here?.794:.315;
        d.setLineDash([2.34,1.39]);path(1.579,'#2a636537','#558f8b15',.72);d.setLineDash([]);
        path(1.292,'#376a6b8a','#4e92851f',.74);
        path(1.032,'#64553ebb',here?'#bcb282':'#c5b686',.914);
        d.clip();
        for(let j=-18;j<19;j++){
          const l=2.76*j;
          line(d,'#46513866',.61,[l-17,29],[l+17,-31]);
        }
        path(.764,'#765d4266','#d2c795',.57);
        path(.46,'#765d425c','#97a47187',.51);
        d.restore();
      }
      rose(d,37*width,45*width,23*width);
      trainPrint(d,82*width,h-24*width,.873*width);
      chartBack={canvas,key};
    }
    g.drawImage(chartBack.canvas,...origin,w,h);
  }
  function duration(f,st){
    const time=R.tripTime(f,st);
    if(!time)return '';
    const seconds=max(1,Math.ceil(time));
    const m=Math.floor(seconds/60),s=seconds%60;
    return (m?m+'分':'')+(s?s+'秒':'');
  }
  function mark(g,f,u,v){
    const t=f.train;
    g.save();g.translate(u,v);g.rotate(t.yaw+(f.dir<0?PI:0));
    g.beginPath();g.moveTo(13.5,0);g.lineTo(3.67,5.79);g.lineTo(3.67,-5.79);
    g.closePath();g.fillStyle=red;g.fill();g.strokeStyle=milk;g.lineWidth=1.56;g.stroke();
    g.restore();
    oval(g,u,v,6.48,red,milk,1.31);oval(g,u,v,1.87,milk);
  }
  function chart(g,f,W,H){
    const w=min(W-14,694),h=min(H-20,428),x=(W-w)*.5,y=(H-h)*.47;
    const show=w>543&&h>324,pad=show?19:13;
    const tab=show?min(243,w*.389):w-pad*2;
    const left=x+w-pad-tab;
    const top=y+min(73,h*.175),step=(h-(top-y)-min(60,h*.157))/6;
    const a=f.option||f.next;
    g.save();
    g.fillStyle='rgba(12,22,34,.36)';g.fillRect(0,0,W,H);
    // 双层裁边的车票，两端保留验票钳缺口和背面透出的折线。
    const path=(x,y,w,h,r)=>{
      g.beginPath();g.moveTo(x+r,y);g.lineTo(x+w-r,y);g.quadraticCurveTo(x+w,y,x+w,y+r);
      g.lineTo(x+w,y+h*.48-r);g.arc(x+w,y+h*.48,r,-PI*.5,-PI*1.5,true);g.lineTo(x+w,y+h-r);
      g.quadraticCurveTo(x+w,y+h,x+w-r,y+h);g.lineTo(x+r,y+h);g.quadraticCurveTo(x,y+h,x,y+h-r);
      g.lineTo(x,y+h*.48+r);g.arc(x,y+h*.48,r,PI*.5,-PI*.5,true);g.lineTo(x,y+r);g.quadraticCurveTo(x,y,x+r,y);g.closePath();
    };
    g.shadowColor='#0e1727b0';g.shadowBlur=22;g.shadowOffsetY=6;
    const paper=g.createLinearGradient(x,y,x+13,y+h);
    paper.addColorStop(0,'#e4c896');paper.addColorStop(.087,'#f4e2bd');paper.addColorStop(.65,'#f5e2bb');paper.addColorStop(.964,'#ead2a5');paper.addColorStop(1,'#d3af80');
    path(x,y,w,h,6);g.fillStyle=paper;g.fill();
    g.shadowColor='transparent';
    if(!fibre&&P.VELLUM){fibre=new Image();fibre.decoding='async';fibre.src=P.VELLUM;}
    if(fibre?.naturalWidth){
      g.save();g.clip();g.globalCompositeOperation='multiply';g.globalAlpha=.55;
      g.drawImage(fibre,x,y,w,h);g.restore();
    }
    path(x+5,y+5,w-10,h-10,5);g.lineWidth=.81;g.strokeStyle='#93613791';g.stroke();
    // 钳孔后的副联保留一点旧折痕。所有字都实时排印，小窗只留能点中的一列站名。
    const joint=left-16;
    if(show){
      const fold=g.createLinearGradient(joint-13,y,joint+8,y);
      fold.addColorStop(0,'#bb976700');fold.addColorStop(.582,'#8e52202d');
      fold.addColorStop(.69,'#fffcee6e');fold.addColorStop(1,'#fffdec00');
      g.fillStyle=fold;g.fillRect(joint-13,y+4,21,h-8);
    }
    const header=top-y;
    token(g,x+pad+14,y+header*.46,min(30,header*.6),blue);
    label(g,'潮汐线',x+pad+(w<330?26:35),y+header*.46,min(116,w*.205),min(27,header*.588),blue,'left');
    if(show)label(g,'海上旅客列车',x+pad+133,y+header*.51,121,15,ink,'left');
    const edge=x+w-pad,midY=y+header*.45,slot=min(79,(w-2*pad-30-w*.222)*.405);
    const shut=min(slot*.84,slot<63?26:62);
    const links=[['planet','水晶球'],['exit',slot<58?'桌面':'回桌面'],['map',slot<63?'×':'收起 ×']];
    for(let j=0;j<3;j++){
      const [op,caption]=links[j],width=j===2?shut:slot;
      const a=edge-shut-slot*(2-j),tx=a+width*.5;
      if(j)line(g,'#9a754995',1,[a,midY-8],[a,midY+8]);
      label(g,caption,tx,midY,width-5,min(16,max(12.8,header*.378)),j===2?ink:blue);
      f.areas.push([a,y+1,width,header-6,op]);
    }
    line(g,'#996b44aa',1.2,[x+pad,top-6],[x+w-pad,top-6]);
    if(show){
      const boundary=left-16,span=boundary-x-pad;
      const full=min((span-24)/622,(step*6-30)/457);
      const pos=p=>[x+pad+span*.5+(p.x+254)*full,top+step*3+(p.y-219)*full];
      g.setLineDash([2,5]);
      line(g,'#9e754571',1,[boundary,top+2],[boundary,y+h-29]);
      g.setLineDash([]);
      g.save();g.beginPath();g.rect(x+pad,top,span-2,step*6);g.clip();
      seascape(g,span-2,step*6,full,[x+pad,top]);
      const route=T.line.filter((_,i)=>i%9===0||i===T.line.length-1).map(pos);
      g.lineJoin='round';g.lineCap='round';
      line(g,'#fff0cb',6.52,...route);
      line(g,'#38595e',3.9,...route);line(g,'#f6e2b9',1.718,...route);
      g.setLineDash([1.518,4.61]);line(g,'#38595e',3.29,...route);g.setLineDash([]);
      for(const st of T.stops){
        const [u,v]=pos(st);
        const [i,j]=pos(st.island);
        const r=st===a?14.3:10;
        line(g,'#765c45',1.55,[i,j],[u,v]);oval(g,u,v,3.46,st===a?red:blue,milk,1);
        postcard(g,i,j,r,st,st===a,st===f.st&&!f.moving&&f.phase!=='close');
        // 珊瑚礁和湿地只差半个站间距，字分别落在图钉上、下。短窗保持城镇和海岸在圈内。
        const gap=full<.42?19:22;
        const places=[[-19,1],[-19,-3],[0,-gap],[0,-gap],[0,-gap],[0,gap]];
        const [dx,dy]=places[st.index];
        const labelW=max(39,min(76,span*.248,full*124));
        label(g,title(st),i+dx,j+dy,labelW,13.5,blue,dx<0?'right':dx>0?'left':'center',true);
        const op='to:'+st.key;
        f.areas.push([i-17,j-17,34,34,op]);
        // 岛名与图钉都是目的地。按实际油墨宽度取点，防止图中题字被误当成票外空白。
        const hot=min(g.measureText(title(st)).width,labelW)+4;
        const tx=i+dx-(dx<0?hot-2:dx>0?2:hot*.5);
        f.areas.push([tx,j+dy-9,hot,18,op]);
      }
      mark(g,f,...pos(f.train));
      g.restore();
    }
    for(const st of T.stops){
      const i=st.index,v=top+step*(i+.5);
      const selected=st===a,here=st===f.st&&!f.moving&&f.phase!=='close';
      if(selected)rectangle(g,left,v-step*.448,tab,step*.896,blue,[6,3,7,5]);
      const r=min(step*.29,9.55);
      if(i)line(g,selected?'#dfc68a':'#90765b',1.07,[left+17,v-step+r],[left+17,v-r]);
      oval(g,left+17,v,r,here?red:selected?milk:'#edd4a5',selected?milk:'#8b6849',1.09);
      label(g,''+(i+1),left+17,v+.74,2*r,min(13,step*.402),here?milk:selected?blue:ink);
      const s=here?'本站':st.key===f.goal?'在此下车':st===f.next?'下一站':duration(f,st);
      label(g,title(st),left+32,v,tab*.5,min(18,step*.556),selected?milk:ink,'left');
      label(g,s,left+tab-11,v,tab*.29,min(13.7,step*.471),selected?'#ffe0a5':red,'right');
      f.areas.push([left,v-step*.485,tab,step*.97,'to:'+st.key]);
    }
    const foot=y+h-min(29,h*.081);
    line(g,'#96663a87',.95,[x+pad,top+step*6+2],[x+w-pad,top+step*6+2]);
    let hint=f.moving?'选站后会在到站时下车，坐过站会随车折返':'选去处，列车到站后带你上岸';
    const travel=duration(f,a);
    if(w>=380&&travel){
      const away=f.moving||f.phase==='close',back=away&&(a.index-f.next.index)*f.dir<0;
      const action=back?'经'+title(f.next)+'折返约 ':f.moving?'距到站约 ':'发车后约 ';
      hint=title(a)+'   ·   '+action+travel+(w<530?'     选站下车':'      点站名，到站自动下车');
    }else if(w<387)hint='点站名，到站自动下车';
    label(g,hint,x+w*.5,foot,w-pad*2,min(16,h*.048),ink);
    g.restore();
  }
  function paint(g,f,w,h){
    f.areas=[];
    if(f.selecting)return chart(g,f,w,h);
    const k=min(1.16,max(.78,w/876)),narrow=w<524;
    const button=(op,s,u,v,W,H,primary=false)=>{
      const x=u-W*.5,y=v-H*.5;
      rectangle(g,x,y,W,H,primary?'#f5dfb6f5':'#183340d9',[5,9,5,8]);
      if(primary){
        line(g,ochre,.7,[x+5,y+H-3],[x+W-6,y+H-3]);
        line(g,ochre,.7,[x+5,y+3],[x+W-6,y+3]);
      }
      label(g,s,u,v,W-11,min(16.7*k,H*.523),primary?ink:milk);
      f.areas.push([x-1,y-2.5,W+2,H+5,op]);
    };
    const r=R.station(f),run=f.moving,stopping=run&&soon(f)<5.4;
    const quiet=run&&!stopping&&f.timer>3.3&&f.time-(f.touched||0)>3.2;
    const open=run||r==='car'||f.phase==='open';
    const short=quiet;
    g.save();
    // 匀速后把票和站名收小，车窗中央整块留给风景。
    const n=short?35*k:min(207*k,w*.55,w-147*k),t=35*k,y=13*k+t*.5,l=13*k;
    rectangle(g,l,y-t*.5,n,t,quiet?'#1d3449aa':'#19343fe8',short?t/2:[5,16,14,7]);
    token(g,l+17.6*k,y,21*k,milk);
    const dest=f.goal?T.stop(f.goal):null;
    if(!short){
      const s=run?(stopping?'即将到站  ':'下一站  ')+title(f.next):f.phase==='open'?'到了  '+title(f.st):
        f.phase==='close'?'开往  '+title(f.next):f.leaving?'上岸  '+title(f.st):
        f.phase==='dwell'?title(f.st)+'   ·   '+Math.ceil(f.timer)+' 秒开车':title(f.st)+'  ·  潮汐线';
      label(g,s,l+36*k,y,n-47*k,15.44*k,milk,'left');
    }
    f.areas.push([l-4,7*k,n+7,44*k,'map']);
    if(quiet){g.restore();return;}
    const u=h-28*k;
    let action='use',s='E  上车看海';
    if(f.leaving){action='cancel';s='E  暂停上岸';}
    else if(f.intention==='aboard'||f.intention==='bench'){action='cancel';s=f.intention==='bench'?'E  停步':'E  暂停上车';}
    else if(r==='lift'&&f.hoist.to){action='use';s='E  去窗边坐';}
    else if(run){
      s=f.goal===f.next.key?'E  取消下车':'E  下一站下车';
      if(dest&&dest!==f.next)s='E  改在下站下车';
    }else if(open&&f.boarded)s='E  下车上岸';
    else if(f.phase==='dwell')s='E  现在出发';
    else if(f.phase==='close'){action='use';s=dest===f.next?'E  取消下车':'E  下一站下车';}
    else if(r==='car'){action='window';s='E  坐到窗边';}
    const widths=narrow?[89,143,81]:[119,166,113],gap=6;
    const fit=min(k,(w-18)/(widths[0]+widths[1]+widths[2]+2*gap));
    const [a,b,c]=widths.map(x=>x*fit),d=gap*fit;
    let left=(w-a-b-c-2*d)*.5;
    button('map',narrow?'M  车票':'M  车票选站',left+a*.5,u,a,33*k);
    left+=a+d;button(action,s,left+b*.5,u,b,34*k,true);
    button('view',f.view==='eyes'?(r==='car'?'V  车外':'V  跟随'):'V  眼前',left+b+d+c*.5,u,c,33*k);
    if(R.seated(f)&&f.sit===1&&f.phase!=='close'){
      button('swap',f.bench>=0?'Tab  换座':'Tab  换侧',w-67*k,y,104*k,31*k);
      button('stand','空格  起身',w-67*k,y+38*k,104*k,31*k);
    }
    if(!run&&r!=='car'&&!f.leaving&&f.bench<0){
      button('return','R  回岸上',w-70*k,y,111*k,31*k);
      if(r==='platform'&&f.intention!=='bench')button('bench','空格  坐长凳',w-70*k,y+38*k,111*k,31*k);
    }
    g.restore();
  }
  function platform(g,x0,y0,w,h,reserve,hover){
    const height=min(42,max(34,h*.058)),width=min(232,max(176,w*.33),w-32);
    const x=x0+(w-width)*.5,y=y0+h-height-(reserve&&h>325?58:18);
    const contains=(u,v)=>u>=x&&u<=x+width&&v>=y&&v<=y+height;
    g.save();
    const hot=hover&&contains(...hover),cy=y+height*.5;
    g.shadowColor='#0b1b2377';g.shadowBlur=7;g.shadowOffsetY=2;
    rectangle(g,x,y,width,height,hot?'#fff0ce':'#f4deb3',[11,7,12,7]);
    g.shadowColor='transparent';g.strokeStyle='#51352ed4';g.lineWidth=1.37;g.stroke();
    const edge=x+width-12;
    token(g,x+21,cy,23,blue);
    label(g,'潮汐线 · 上车看海',x+39,cy,width-83,min(19,height*.46),blue,'left');
    rectangle(g,edge-23,cy-10.5,23,21,blue,4);
    label(g,'E',edge-11.5,cy,18,14,milk);
    g.restore();
    return contains;
  }
  P.TIDE_TICKET={paint,token,platform};
})();