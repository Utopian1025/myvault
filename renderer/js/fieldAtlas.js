// 随身图鉴。底图来自真实场景的正射投影，路线、动物和房内家具保持实时。
(function(){
  'use strict';
  const P=window.PP,D=P.DEST;
  const ink='#1c423f',teal='#216255',amber='#d18541',brass='#dfb36c',milk='#fff9e8';
  const tau=2*Math.PI;
  const images=new Map(),insets=new Map();
  let sheet=null;
  function prime(ids,side,cols,url){
    const im=new Image();
    im.onload=()=>{sheet=im;};
    im.decoding='async';im.src=url;
    ids.forEach((k,i)=>insets.set(k,[i%cols*side,Math.floor(i/cols)*side,side,side]));
  }
  function paint(g,a,x,y,w,h){
    if(a?.loaded){g.drawImage(a.im,x,y,w,h);return 'detail';}
    const rect=insets.get(a?.id);
    if(rect&&sheet){g.drawImage(sheet,...rect,x,y,w,h);return 'small';}
    return null;
  }
  const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
  const roomId=(id,lv)=>id||'home'+lv;
  const area=(id,lv)=>{
    if(id)return [-7,-8,55,54];
    if(lv===0)return [-7,-7,55,55];
    return lv===1?[-18,-22,66,62]:[-7,-8,55,54];
  };
  function warm(id,lv=1){
    const key=roomId(id,lv);
    if(typeof Image==='undefined'||(id&&!D.B[id]))return null;
    let a=images.get(key);
    if(a){
      if(warm.last!==key){images.delete(key);images.set(key,a);warm.last=key;}
      return a;
    }
    const im=new Image(),script=document.createElement('script');
    im.decoding='async';
    a={im,loaded:false,id:key,box:area(id,lv),card:null};
    a.ready=new Promise(resolve=>{
      function fail(){a.failed=true;script.remove();resolve(false);}
      im.onerror=script.onerror=fail;
      im.onload=()=>{a.loaded=true;resolve(true);};
      script.onload=()=>{
        const data=script.plate;script.plate=null;script.remove();
        if(!data?.map)return fail();
        im.src=data.map;
        if(data.cover){
          const c=new Image();c.decoding='async';
          c.onload=()=>{a.card=c;};c.src=data.cover;
        }
      };
    });
    images.set(key,a);warm.last=key;
    if(images.size>6)images.delete(images.keys().next().value);
    script.src='art/atlas/'+key+'.js';document.head.appendChild(script);
    return a;
  }
  function cover(id){
    return id?warm(id)?.card:null;
  }
  function round(g,x,y,w,h,r,fill,border,lw=1){
    g.beginPath();g.roundRect(x,y,w,h,r);
    if(fill){g.fillStyle=fill;g.fill()}
    if(border){g.lineWidth=lw;g.strokeStyle=border;g.stroke()}
  }
  function dot(g,x,y,r,c,bd,lw=1){
    g.beginPath();g.arc(x,y,r,0,tau);
    if(c){g.fillStyle=c;g.fill()}
    if(bd){g.lineWidth=lw;g.strokeStyle=bd;g.stroke()}
  }
  function line(g,pts,c,w=1,fill=false){
    g.beginPath();g.moveTo(...pts[0]);for(let i=1;i<pts.length;i++)g.lineTo(...pts[i]);
    if(fill){g.closePath();g.fillStyle=c;g.fill()}
    else{g.strokeStyle=c;g.lineWidth=w;g.stroke()}
  }
  function word(g,t,x,y,px,c,weight=500,align='left',width=999){
    g.textBaseline='middle';g.textAlign=align;
    g.font=weight+' '+px+'px "Segoe UI","Microsoft YaHei",sans-serif';
    g.fillStyle=c;g.fillText(t,x,y,Math.max(1,width));
  }
  function inside(fp,b){
    return fp.mx!=null&&fp.mx>=b[0]&&fp.my>=b[1]&&fp.mx<=b[0]+b[2]&&fp.my<=b[1]+b[3];
  }
  const paths={
    gate:'M-7 7V0a7 7 0 0 1 14 0v7M-4 7V0a4 4 0 0 1 8 0v7M-9 7h6m6 0h6M0 -2v4M-2 0h4',
    home:'M-8 -1L0 -8 8 -1M-6 -1V7H-2V1H2V7H6V-1M3 -5V-7H5V-3',
    animal:'M-5 4C-5 1 -2 -2 0 -2C2 -2 5 1 5 4C5 8 1 5 0 5C-1 5 -5 8 -5 4ZM-8 -3a1.2 1.7 0 1 0 2.4 0a1.2 1.7 0 1 0 -2.4 0M-4 -6a1.2 1.7 0 1 0 2.4 0a1.2 1.7 0 1 0 -2.4 0M1.6 -6a1.2 1.7 0 1 0 2.4 0a1.2 1.7 0 1 0 -2.4 0M5.6 -3a1.2 1.7 0 1 0 2.4 0a1.2 1.7 0 1 0 -2.4 0',
    fish:'M-8 0Q-3 -8 4 -2L8 -5V5L4 2Q-3 8 -8 0M-4 -1h.4M-1 4Q-3 0 -1 -4',
    lamp:'M-6 -4L0 -8 6 -4ZM-5 -3L-4 4H4L5 -3M-4 7H4M-1 1 0 -1 1 1',
    shop:'M-8 -2l3 -5H5l3 5q-2 5-4 0Q2 3 0 -2Q-2 3 -4 -2Q-6 3 -8 -2M-6 1V7H6V1M-2 7V3H2V7',
    site:'M0 8V-1M0 2Q-7 2 -7 -5Q0 -5 0 2M0 -1Q0 -7 7 -7Q7 -1 0 -1M-6 7Q0 5 6 7',
    water:'M-8 0Q-6 -3 -4 0T0 0T4 0T8 0M-8 5Q-6 2 -4 5T0 5T4 5T8 5M0 -9V-3M-3 -6 0 -9 3 -6',
    table:'M-7 -6H7M-7 0H7M-7 6H7M-11 -6h.2M-11 0h.2M-11 6h.2',
    ruin:'M-8 -3 0 -8 8 -3ZM-6 0V4M-2 0V4M2 0V4M6 0V4M-8 7H8',
    stair:'M-8 5H-4V1H0V-3H4V-7H8M-8 8H8',
    left:'M3 -5L-3 0 3 5',right:'M-3 -5L3 0 -3 5',
    close:'M-5 -5 5 5M-5 5 5 -5',in:'M-6 0H6M0 -6V6',out:'M-6 0H6',
    homeview:'M-9 0H-4M9 0H4M0 -9V-4M0 4V9M0 -6A6 6 0 1 0 .1 -6M0 -1V1',
    me:'M-6 6 0 -8 6 6 0 3Z',
    pin:'M0 8Q7 1 7 -2A7 7 0 1 0 -7 -2Q-7 1 0 8M0 -5A3 3 0 1 0 .1 -5',
    compass:'M0 -10 3 -3 10 0 3 3 0 10 -3 3 -10 0 -3 -3ZM-2 0 0 -2 2 0 0 2Z'
  };
  const glyphs=new Map();
  function mark(g,type,x,y,size,c,weight=1.7){
    if(!paths[type])type='pin';
    if(!glyphs.has(type))glyphs.set(type,new Path2D(paths[type]));
    g.save();g.translate(x,y);g.scale(size/20,size/20);
    g.lineCap='round';g.lineJoin='round';g.lineWidth=weight;g.strokeStyle=c;g.stroke(glyphs.get(type));g.restore();
  }
  const tones={home:'#9e542f',gate:'#284b69',animal:'#236654',shop:'#9a5238',lamp:'#ba7832',water:'#1f6583',fish:'#1e6784',stair:'#976444',site:'#668042',ruin:'#426d7f'};
  function medallion(g,k,x,y,r,picture=null,muted=false){
    const c=muted?'#756e65':tones[k]||teal;
    dot(g,x+.35,y+1.2,r+1.41,'#112d385e');
    dot(g,x,y,r+.8,milk,'#244342ac',.76);
    if(picture){
      g.save();g.beginPath();g.arc(x,y,r,0,tau);g.clip();
      dot(g,x,y,r,'#fff2c8',c,2.81);
      const q=r*1.67/Math.max(picture.width,picture.height);
      g.imageSmoothingEnabled=false;
      const w=Math.round(q*picture.width),h=Math.round(q*picture.height);
      g.drawImage(picture,Math.round(x-w/2),Math.round(y-h/2),w,h);
      g.restore();
    }else{
      dot(g,x,y,r-.43,c);
      mark(g,k,x,y+.17,r*1.63,milk,r<8?2.42:1.86);
    }
  }
  function rose(g,x,y,r,dark=false){
    g.save();g.translate(x,y);
    const fg=dark?'#ffdea5':'#1d504c',warm=dark?'#faba6a':'#ae6133';
    dot(g,0,0,r,dark?'#102e3da1':'#fcf9e7be',fg,.97);
    dot(g,0,0,r*.82,null,fg+'96',.65);
    for(let i=0;i<16;i++){
      g.rotate(Math.PI/8);
      line(g,[[0,-r],[0,-r*(i%4?.89:.62)]],fg,i%4?.6:1.1);
    }
    line(g,[[0,-r*.9],[r*.26,0],[0,r*.81],[-r*.26,0]],fg,1,true);
    line(g,[[0,-r*.9],[r*.26,0],[0,r*.11],[-r*.26,0]],warm,1,true);
    line(g,[[0,-r*.9],[r*.26,0],[0,r*.11]],brass,1,true);
    dot(g,0,0,r*.095,milk);
    word(g,'N',0,-r-8,11,fg,700,'center');
    g.restore();
  }
  function base(g,x,y,w,h,night,full,cu,cv,s){
    const gradient=g.createLinearGradient(x+w,y,x,y+h);
    const colors=night?['#246c78','#153f52','#0e2d42']:['#a8d2cb','#d4e9d7','#90bfba'];
    colors.forEach((c,i)=>gradient.addColorStop(i*.5,c));g.fillStyle=gradient;g.fillRect(x,y,w,h);
    const unit=s*10;
    g.lineWidth=.63;
    g.strokeStyle=night?'#a0e4e22e':'#3e8b8031';
    g.beginPath();
    for(let a=x+((w/2-cu*s)%unit+unit)%unit;a<x+w;a+=unit){g.moveTo(a,y);g.lineTo(a,y+h)}
    for(let a=y+((h/2-cv*s)%unit+unit)%unit;a<y+h;a+=unit){g.moveTo(x,a);g.lineTo(x+w,a)}
    g.stroke();
    if(full){
      g.save();
      g.strokeStyle=night?'#b4e5df24':'#fcffec69';
      g.lineWidth=.98;g.beginPath();
      for(let i=0;i<22;i++){
        const dx=x+w*((i*.618+.065)%1),dy=y+h*((i*.478+.26)%1);
        for(let j=0;j<3;j++){
          const v=dy+j*5,off=12+(i*7)%41+j*4;
          g.moveTo(dx-off,v);
          g.bezierCurveTo(dx-off*.4,v-6,dx+off*.65,v+6,dx+off,v);
        }
      }
      g.stroke();g.restore();
    }
  }
  function edge(g,v,full){
    const {x,y,w,h,sea,id,X,Y,s}=v;
    if(!id)return;
    g.save();g.translate(X(0),Y(0));g.scale(s,s);
    const coast=P.CHART.coast(id);
    g.lineJoin=g.lineCap='round';
    g.save();g.translate(.06,.31);
    g.lineWidth=full?1.57:1.04;g.strokeStyle='#0f484869';g.stroke(coast);
    g.restore();g.lineWidth=full?.82:.69;g.strokeStyle='#fff1c4';g.stroke(coast);
    if(full){
      for(const [d,opacity] of [[1.43,'#36777653'],[1.93,'#fff9d492']]){
        g.lineWidth=.089;g.strokeStyle=opacity;g.stroke(P.CHART.coast(id,d));
      }
      g.lineWidth=.104;g.strokeStyle='#357d735d';g.setLineDash([.09,.617]);g.stroke(P.CHART.coast(id,2.6));
    }
    g.restore();
  }
  function pilot(g,v,fp){
    const {x,y,w,h,full,X,Y}=v;
    const px=X(fp.q.u),py=Y(fp.q.v),r=full?10.9:7.44;
    if(px<x-r||px>x+w+r||py<y-r||py>y+h+r)return;
    const a=fp.yaw,fov=v.fov/2;
    const lens=full?clamp(5*v.s,24,76):Math.min(w*.39,64);
    const shade=g.createRadialGradient(px,py,0,px,py,lens);
    shade.addColorStop(0,'#ffffbeaa');shade.addColorStop(.77,'#ffe08e4d');shade.addColorStop(1,'#fffabc0b');
    g.beginPath();g.moveTo(px,py);g.arc(px,py,lens,a-fov,a+fov);g.closePath();
    g.fillStyle=shade;g.fill();
    g.save();g.translate(px,py);g.rotate(a);
    g.lineJoin=g.lineCap='round';
    dot(g,0,0,r*1.11,'#0e4555aa','#fcf8ddbd',.85);
    const arrow=[[r*1.22,0],[-r*.731,-r*.71],[-r*.38,0],[-r*.731,r*.71],[r*1.22,0]];
    line(g,arrow,ink,full?4.4:3.4);line(g,arrow,milk,full?2.7:2.13);
    line(g,arrow,'#f2883f',0,true);
    line(g,[[r*1.2,0],[-r*.731,-r*.71],[-r*.38,0]],'#ffbc62',0,true);
    g.restore();
  }
  function spiral(g,v,lv){
    const ramp=P.FORT.RAMPS.find(q=>q.spiral&&(q.a===lv||q.b===lv));
    if(!ramp)return;
    const end=ramp.a===lv?ramp.doorA:ramp.doorB;
    const angle=Math.atan2(end[1]-ramp.cv,end[0]-ramp.cu);
    g.save();g.translate(v.X(ramp.cu),v.Y(ramp.cv));g.scale(v.s,v.s);
    g.rotate(angle);
    dot(g,0,0,7.26,'#634534','#a57e4e',.26);
    dot(g,0,0,6.84,'#97634a','#dec190',.21);
    const n=v.full?21:12,b=tau/n;
    for(let i=1;i<n;i++){
      g.beginPath();g.arc(0,0,5.63,b*(i-.5),b*(i+.5));
      g.arc(0,0,1.92,b*(i+.5),b*(i-.5),true);g.closePath();
      g.fillStyle='hsl(35 56% '+(52+(i/n)*24)+'%)';g.strokeStyle='#764e29';g.lineWidth=.094;g.fill();g.stroke();
    }
    dot(g,0,0,1.95,'#724934','#efc785',.147);
    g.fillStyle='#ffda96';g.fillRect(2,-.93,6.49,1.86);
    g.restore();
  }
  function border(g,v){
    const {x,y,w,h,full,sea,s}=v;
    if(full){
      round(g,x+.5,y+.5,w-1,h-1,13,null,sea?'#6fb1ad':'#729994',1.14);
      round(g,x+3.5,y+3.5,w-7,h-7,10,null,'#fffae284',.76);
      if(h>=162)rose(g,x+w-32,y+41,15.8,sea);
      const d=s>22?2:s>10?5:10,len=d*s;
      if(w>175&&h>135&&len<w*.56){
        const left=x+17,btm=y+h-15;
        round(g,left-6,btm-14,len+43,21,6,'#164844ce');
        line(g,[[left,btm-7],[left,btm-2],[left+len,btm-2],[left+len,btm-7]],milk,1);
        line(g,[[left+len/2,btm-5],[left+len/2,btm-2]],milk);
        word(g,d+' 格',left+len+5,btm-3,10,milk,600);
      }
      return;
    }
    const a=x+w/2,b=y+h/2,R=w/2;
    dot(g,a,b,R-1,null,'#132f35de',4.16);
    dot(g,a,b,R-.32,null,'#ffedbc',1.22);
    dot(g,a,b,R-3.29,null,'#f9ebbcde',.91);
    g.save();g.translate(a,b);
    for(let i=0;i<32;i++){
      const l=i%8===0?7.32:i%4===0?5.6:3.3;
      line(g,[[0,-R+1],[0,-R+l]],i%4?milk:brass,i%4?.77:1.65);g.rotate(tau/32);
    }
    dot(g,0,-R+4,9.8,ink,'#f5d795',1);
    word(g,'N',0,-R+3.92,11,milk,700,'center');
    g.restore();
  }
  function badge(g,x,y,w,label,hint,urgent){
    const tall=w>=132?27:24;
    const t=y+w-3;
    const a=x+w/2;
    round(g,x+1,t+2,w-2,tall,10,'#102d33a8');
    round(g,x+1,t,w-2,tall,10,'#173f3ce8',urgent?'#f7be6c':'#eed59ecc');
    const hintW=urgent?39:31;
    const sx=x+w-hintW-5;
    round(g,sx,t+4,hintW-1,tall-8,5,'#f7e7be24','#e7d4a655',.85);
    word(g,label,x+10,t+tall/2+.26,w>=142?13:11,milk,600,'left',w-hintW-19);
    word(g,hint,sx+(hintW-1)/2,t+tall/2,10,urgent?'#ffd371':'#f5ddae',600,'center',hintW-4);
    return t+tall-y;
  }
  function route(g,r,fp,layer){
    const auto=fp.auto;
    if(!auto?.pts?.length)return;
    g.save();g.lineCap=g.lineJoin='round';
    const pieces=[];
    let strand=[];
    if(layer===fp.q.lv)strand.push([r.X(fp.q.u),r.Y(fp.q.v)]);
    for(let i=auto.i;i<auto.pts.length;i++){
      const p=auto.pts[i];
      if(p.lv!=null&&p.lv!==layer){if(strand.length>1)pieces.push(strand);strand=[];continue;}
      strand.push([r.X(p.u),r.Y(p.v)]);
    }
    if(strand.length>1)pieces.push(strand);
    for(const path of pieces){
      line(g,path,'#1d4f53d7',r.full?5.2:3.5);
      g.setLineDash(r.full?[5.33,4.5]:[3.2,3.4]);
      line(g,path,'#ffea9b',r.full?3.07:1.96);
      g.setLineDash([]);
      dot(g,...path.at(-1),r.full?4.22:2.8,'#ff9c38',milk,1.5);
    }
    g.restore();
  }
  function pinKind(p){
    if(p.animal)return 'animal';
    if(p.kind==='gate'||p.t?.includes('传送门'))return 'gate';
    if(p.lamp!=null)return 'lamp';
    if(p.site)return p.site.kind==='plot'?'site':'home';
    if(p.key==='exit'||p.t==='古城入口')return 'water';
    if(p.key)return 'ruin';
    if(p.kind==='fish')return 'fish';
    if(p.address)return p.soft?'ruin':'shop';
    if(/楼梯|吊篮/.test(p.t))return 'stair';
    return 'home';
  }
  function header(g,x,y,w,h,id,fp,title,kicker,m,compact){
    const band=g.createLinearGradient(x,y,x+w,y);
    band.addColorStop(0,'#103d3b');
    band.addColorStop(.52,'#215d55');band.addColorStop(1,'#174847');
    g.save();g.beginPath();g.roundRect(x,y,w,h,[16,16,0,0]);g.clip();
    g.fillStyle=band;g.fillRect(x,y,w,h);
    line(g,[[x,y+h-1],[x+w,y+h-1]],'#e2af6a',2);
    let t=x+(compact?10:21),mid=y+h*.49;
    if(w>526){
      dot(g,t+17,mid,17,'#fef1bb0c','#ebd39aad');
      dot(g,t+17,mid,14,null,'#edcf8e80',.72);
      mark(g,'compass',t+17,mid,26,'#ffdda2',1.5);
      t+=48;
    }
    const size=w<360?24:compact?28:33,gap=w<360?2:compact?5:9;
    const ctrlX=x+w-(size+gap)*(compact?5:4)-(compact?6:13);
    const img=cover(id);
    if(img&&w>=682){
      const patchW=Math.min(w*.43,380),j=x+(w-patchW)*.56;
      const cropH=Math.min(h*img.width/patchW,img.height);
      g.save();g.imageSmoothingEnabled=true;
      g.drawImage(img,0,(img.height-cropH)*.46,img.width,cropH,j,y,patchW,h-2);
      const fade=g.createLinearGradient(j,y,j+patchW,y);
      for(const [at,col] of [[0,'#1b504b'],[.2,'#215b543e'],[.64,'#184c4703'],[.82,'#18524e3d'],[1,'#1b514b']])fade.addColorStop(at,col);
      g.fillStyle=fade;g.fillRect(j-1,y,patchW+2,h-2);g.restore();
    }else if(w>599){
      const p=x+w*.49;
      g.save();g.globalAlpha=.43;
      for(let i=0;i<7;i++){
        const u=mid+h*(i-1.8)*.15;
        g.beginPath();g.moveTo(p-129,u);g.bezierCurveTo(p-34,u-4,p-2,u-43,p+39,u-15);
        g.bezierCurveTo(p+107,u+46,p+145,u-56,p+180,u-21);
        g.strokeStyle='#99c39b';g.lineWidth=.8;g.stroke();
      }g.restore();
    }
    const avail=ctrlX-t-8;
    const sub=h>48&&avail>80;
    if(sub)word(g,kicker,t,mid-13,compact?10:11,'#f4d595',600,'left',avail);
    word(g,title,t,mid+(sub?9:0),w<340?14:compact?18:22,milk,650,'left',avail);
    m.controls=[];m.tabs=[];m.links=[];
    const icons=compact?['list','out','in','home','close']:['out','in','home','close'];
    for(let i=0;i<icons.length;i++){
      const k=icons[i],cx=ctrlX+i*(size+gap),box=[cx,mid-size/2,size,size],over=inside(fp,box);
      const active=k==='list'&&m.open;
      const disable=k==='out'&&m.z<=1||k==='in'&&m.z>=4;
      if(k==='close')m.close=box;else m.controls.push([...box,k]);
      round(g,...box,8,active||over?'#ffefcb':'#173532a4',k==='close'?'#b5c4af99':'#afcebc62');
      mark(g,k==='home'?'homeview':k==='list'?'table':k,cx+size/2,mid,size*.68,active||over?ink:disable?'#b3c4b87d':milk,1.88);
    }
    const pct=ctrlX-13;
    if(w>850)word(g,Math.round(m.z*100)+'%',pct,mid,12,'#ffeeda',600,'right');
    g.restore();
  }
  function index(g,m,x,y,w,h,stops,fp,overlay){
    const sea=m.lv===0,low=h<242;
    const titleH=low?25:38,pad=low?4:9;
    const minSize=h>315?33:26;
    const fits=Math.floor((h-titleH-pad)/minSize);
    const pagesize=stops.length>fits?Math.max(1,Math.floor((h-titleH-pad-31)/minSize)):Math.max(1,fits);
    const pages=Math.max(1,Math.ceil(stops.length/pagesize));
    m.page=clamp(m.page||0,0,pages-1);m.pages=pages;
    const rows=stops.slice(m.page*pagesize,(m.page+1)*pagesize);
    const rowH=Math.min(49,(h-titleH-pad-(pages>1?31:0))/Math.max(1,rows.length));
    const top=y+titleH;
    if(overlay){
      g.save();g.shadowColor='#153a3b50';g.shadowBlur=12;g.shadowOffsetY=3;round(g,x,y,w,h,12,'#fff9e9');g.restore();
    }
    round(g,x,y,w,h,12,'#fff9e9','#d6c9a8',.9);
    word(g,sea?'标记方位':'步行前往',x+13,y+titleH/2+1,low?11:13,ink,700);
    if(stops.length){
      word(g,(m.page*pagesize+1)+' – '+(m.page*pagesize+rows.length)+'  /  '+stops.length,x+w-11,y+titleH/2+1,10,'#817559',600,'right');
    }
    for(let i=0;i<rows.length;i++){
      const p=rows[i],mx=x+6,my=top+i*rowH,rh=rowH-1.5,box=[mx,my,w-12,rh],hot=inside(fp,box);
      const k=pinKind(p),active=hot||p===fp.beacon;
      const ry=my+rh/2,rx=mx+Math.min(23,rowH*.5+1);
      if(hot)m.hover=p;
      round(g,...box,8,active?teal:i%2?'#faf6e8':'#eeefde');
      const radius=Math.min(p.animal?16.2:11.2,rh*.405);
      if(p.site&&p.site.kind!=='plot'&&P.CHART?.icon){
        P.CHART.icon(g,p.site.kind,rx,ry,radius*1.81,active?milk:p.off?'#798679':'#a35d36');
      }else medallion(g,k,rx,ry,radius,p.picture,p.off);
      const start=rx+Math.min(23,rowH*.53);
      const n=Math.round(Math.hypot(p.u-fp.q.u,p.v-fp.q.v));
      let dist=String(n)+' 格';
      if(p.lamp!=null)dist=p.off?'已熄':'已亮';
      if(p.site&&p.off){
        const kind=p.site.kind;
        dist=({plot:'生长中',wheat:'生长中',fruit:'结果中',hive:'酿蜜中',pump:'待灌溉',
          coffeeTree:'生长中',nest:'待产蛋',mill:'待磨粉'})[kind]||'稍后';
      }
      const end=mx+box[2]-(w<190?9:22);
      word(g,p.t,start,ry+.6,w<175?11:rowH<33?12:13,active?milk:ink,600,'left',end-start-40);
      word(g,dist,end,ry+.5,10.8,active?'#ffdfaa':'#58756d',500,'right',35);
      if(w>=190)mark(g,'right',end+10,ry,14,active?'#f1d793':'#819587',2);
      m.links.push({x:mx,y:my,w:box[2],h:rh,p});
    }
    if(pages>1){
      const cy=y+h-20;
      word(g,(m.page+1)+' / '+pages,x+w/2,cy,12,teal,600,'center');
      for(const [k,mid,icon]of [['prev',x+28,'left'],['next',x+w-28,'right']]){
        const box=[mid-19,cy-12,38,24];m.controls.push([...box,k]);
        round(g,...box,7,inside(fp,box)?'#e6d5aa':'#e7eddd');mark(g,icon,mid,cy,17,ink,2);
      }
    }
    if(overlay)m.overlay=[x,y,w,h];
  }
  function panel(g,m,x0,y0,w,h,o){
    const {id,fp,stops,title,kicker,drawMap,here,tip}=o;
    const pad=w<420||h<310?5:w<810?12:19;
    const bw=Math.max(212,Math.min(w-2*pad,1192)),bh=Math.max(160,Math.min(h-2*pad,813));
    const x=Math.round(x0+(w-bw)/2),y=Math.round(y0+(h-bh)/2);
    const tiny=bh<344,compact=bw<644||tiny,sea=!id&&m.lv===0;
    const headerH=tiny?41:compact?55:69;
    const toolsH=tiny&&id?0:tiny?30:compact?38:45;
    const footH=tiny?5:compact?27:37;
    const gap=compact?7:12,sh=bh-headerH-toolsH-footH;
    const left=x+gap,top=y+headerH+toolsH;
    const iw=compact?Math.min(218,bw-2*gap):clamp(Math.floor(bw*.228),193,250);
    const split=!compact&&m.z===1;
    const mapX=left+(split?iw+gap:0),mapW=x+bw-gap-mapX;
    g.save();g.lineJoin='round';g.lineCap='round';
    g.fillStyle='#0d252c73';g.fillRect(x0,y0,w,h);
    g.save();g.shadowBlur=32;g.shadowColor='#0a293580';g.shadowOffsetY=10;
    round(g,x,y,bw,bh,16,'#f4eed9','#ffdaa6',1.4);g.restore();
    header(g,x,y,bw,headerH,id,fp,title,kicker,m,compact);
    m.hover=null;m.overlay=null;m.frame=[x,y,bw,bh];
    const yMid=y+headerH+toolsH/2;
    if(!id){
      const tabH=Math.min(28,toolsH-6),tw=Math.min(90,(bw-gap*2-12)/4);
      for(const [i,lv] of [1,2,3,0].entries()){
        const a=left+i*(tw+4),box=[a,yMid-tabH/2,tw,tabH];
        const active=m.lv===lv;
        m.tabs.push([...box,lv]);
        round(g,...box,8,active?teal:inside(fp,box)?'#d9d4b7':'#e6e4cf');
        word(g,lv===0?'水下古城':P.FORT.NAME[lv],a+tw*.5,yMid+.5,tw<66?10.5:12,active?milk:ink,600,'center',tw-(here===lv?18:6));
        if(here===lv)dot(g,a+tw-7,yMid,2.57,active?'#fdd28d':'#bf672c');
      }
      if(bw>600)word(g,tip,x+bw-gap-5,yMid,12,teal,500,'right',bw-411);
    }else if(toolsH){
      mark(g,id==='brook'?'fish':id==='metro'?'shop':D.B[id]?.country?'site':'compass',left+12,yMid,18,teal,1.87);
      word(g,tip,left+29,yMid+.5,compact?11:12,teal,580,'left',bw-2*gap-30);
    }
    m.r=drawMap(g,mapX,top,mapW,sh,m.lv,true);
    const r=m.r;
    if(split||compact&&m.open&&m.z===1){
      index(g,m,left,top,iw,sh,stops,fp,compact);
    }
    if(!tiny){
      const cy=top+sh+footH/2,legend=sea?[['water','出口'],['ruin','古迹']]:
        [['me','我'],id==='metro'?['shop','店铺']:id==='brook'?['fish','钓位']:['animal',id?'动物':'伙伴'],['gate','传送门']];
      if(!compact){
        let ax=left+14;
        for(const [i,l] of legend){
          mark(g,i,ax,cy,16,i==='me'?'#b46029':tones[i]||teal,2);
          word(g,l,ax+12,cy+.5,11,'#3c6257',570);ax+=l.length*12+35;
        }
      }
      const hint=sea?'点选标记 · 手动游往':'点选步行';
      const keys=compact?(m.z>1?'拖动平移   滚轮缩放':'目录选点   滚轮缩放'):(m.z>1?'拖动平移   ·   滚轮缩放   ·   点击准星复位':hint+'   ·   滚轮缩放');
      word(g,keys+'   ·   Tab 收起',x+bw-gap-3,cy+.4,compact?10.5:11,'#43655a',550,'right',bw-(compact?23:240));
    }
    if(r&&fp.mx!=null){
      const mx=fp.mx,my=fp.my;
      const onMap=inside(fp,[r.x,r.y,r.w,r.h])&&!(m.overlay&&inside(fp,m.overlay));
      const target=m.hover||(onMap&&labelAt(r,mx,my))||(onMap&&nearest(r,stops,mx,my));
      if(target&&!(m.overlay&&inside(fp,m.overlay))){
        const a=r.X(target.u),b=r.Y(target.v);
        g.save();g.beginPath();g.rect(r.x,r.y,r.w,r.h);g.clip();
        dot(g,a,b,16.7,null,'#184638ce',4.5);dot(g,a,b,16.7,null,'#fffad3',2.4);
        if(target.site||!m.hover){
          const t=target.site?target.site.nm+' · '+P.COUNTRY.action(target.site).text:target.t;
          g.font='600 12px "Microsoft YaHei",sans-serif';
          const tw=Math.min(r.w-14,g.measureText(t).width+22);
          const X=clamp(a,r.x+tw/2+7,r.x+r.w-tw/2-7);
          const ty=b-51<r.y?b+21:b-49;
          round(g,X-tw/2,ty,tw,28,9,'#153f39f6','#f8dd93');
          word(g,t,X,ty+14,12,milk,600,'center',tw-12);
        }
        g.restore();
      }
    }
    g.restore();
  }
  function labelAt(r,x,y){
    return r.labels?.find(b=>x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h)?.p;
  }
  function nearest(r,stops,x,y){
    let target,min=13;
    for(const p of stops){
      const d=Math.hypot(r.X(p.u)-x,r.Y(p.v)-y);
      if(d<min){min=d;target=p;}
    }
    return target;
  }
  P.ATLAS={prime,paint,warm,area,base,edge,pilot,spiral,border,badge,route,mark,medallion,panel,labelAt,inside,nearest,pinKind};
})();
