// 随身图鉴。底图来自真实场景的正射投影，路线、动物和房内家具保持实时。
(function(){
  'use strict';
  const P=window.PP,D=P.DEST;
  const ink='#23394a',lakeInk='#375a70',coral='#a54235',dim='#506572',milk='#fbf8ef';
  const body='"Desktopia Ledger","PingFang SC","Microsoft YaHei UI","Microsoft YaHei",sans-serif';
  const brush='"Desktopia Brush",'+body;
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
    if(id)return D.sheetBox(id);
    return P.FORT.HOME_ATLAS[lv];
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
    if(t==null||width<=0)return;
    t=String(t);
    const big=px>=16,face=big?brush:body,bold=big?400:Math.min(600,weight),orig=px;
    const spacing=g.letterSpacing;
    g.textBaseline='middle';g.textAlign=align;g.font=bold+' '+px+'px '+face;
    if(spacing!=null)g.letterSpacing=(big?.67:px>=12?.25:.09)+'px';
    // 量过实际字体再调整。窄窗减少字号和省略尾注，不把汉字横向压瘪。
    if(width<999&&g.measureText(t).width>width){
      px=Math.max(Math.min(orig,big?14:10.5),Math.floor(px*width/g.measureText(t).width*4)*.25);
      if(spacing!=null)g.letterSpacing='0px';
      g.font=bold+' '+px+'px '+face;
      if(g.measureText(t).width>width){
        const chars=Array.from(t);
        while(chars.length&&g.measureText(chars.join('')+'…').width>width)chars.pop();
        t=chars.length?chars.join('')+'…':'';
      }
    }
    g.fillStyle=c;g.fillText(t,x,y,width);
    if(spacing!=null)g.letterSpacing=spacing;
  }
  function inside(fp,b){
    return fp.mx!=null&&fp.mx>=b[0]&&fp.my>=b[1]&&fp.mx<=b[0]+b[2]&&fp.my<=b[1]+b[3];
  }
  // 以门牌而非中文名找图记。商街沿用 metro3d.insignia 的六枚行徽。
  const portSigns={
    market:'M-8 0Q-3 -8 4 -2L8 -5V5L4 2Q-3 7 -8 0ZM-4 -1h.2M-6 2l-2 3M-3 3l-1 3M-2 -4L1 -7 4 -2',
    bakery:'M0 8V-8M-2 -5L0 -2 2 -5M-7 -5L0 5 7 -5M-8 -1L-4 0 -4 -4M8 -1L4 0 4 -4M-3 5H3',
    garden:'M0 8V-8Q-3 -4 0 2Q-5 -8 -8 -2L-6 0Q-4 -3 -2 3L-5 6M0 -8Q3 -4 0 2Q5 -8 8 -2L6 0Q4 -3 2 3L5 6M-3 3H3',
    works:'M-8 5Q-3 -5 8 -6Q3 4 -8 5ZM-2 1L2 -2M-8 5Q1 8 7 3',
    pier:'M0 -4a2.3 2.3 0 1 1 .1 0V8M-4 -1H4M-7 2Q0 13 7 2M-7 5V2H-4M7 5V2H4',
    civic:'M-7 4C-3 0 -7 -6 0 -6C7 -6 3 0 7 4ZM0 -6V-8M-1 7Q0 8 1 7',
    // 临水的网、船架、泉眼、水轮与堆木，坡上的陶窑、柳叶窗、吊铃与听风廊。
    'post-netter':'M-8 -5Q0 -2 8 -5L4 5Q0 9 -4 5ZM-3 -3L3 5M3 -3L-3 5',
    'post-boatwright':'M-8 -2H8L4 3H-4ZM-5 -2L-2 -6H2L4 -2M-3 3L-5 7M3 3L5 7',
    'post-spring':'M0 -8C-1 -5 -6 -1 -6 2A6 6 0 0 0 6 2C6 -1 1 -5 0 -8ZM-3 2Q-3 4 -1 5',
    'post-miller':'M0 -7A7 7 0 1 0 .1 -7ZM0 -8V8M-7 -4L7 4M-7 4L7 -4',
    'post-builder':'M-3 -3a3 3 0 1 0 6 0a3 3 0 1 0 -6 0M-7 3a3 3 0 1 0 6 0a3 3 0 1 0 -6 0M1 3a3 3 0 1 0 6 0a3 3 0 1 0 -6 0',
    potter:'M-4 -7H4L3 -4Q10 -1 4 7H-4Q-10 -1 -3 -4ZM-6 0Q0 2 6 0',
    glazier:'M-6 7V-1Q-6 -5 0 -8Q6 -5 6 -1V7ZM0 7V1M-5 -3L0 1 5 -3',
    ringer:'M-7 -5H7M0 -8V-5M-5 -2V4M0 -2V8M5 -2V2',
    windArch:'M-7 -3H0a2.5 2.5 0 1 0 -2.5 -2.5M-7 1H5a2.5 2.5 0 1 0 -2.5 -2.5M-4 5H1q3 0 2 3',
    // 街坊取自各家的庭院或工作台，不把住宅误标为商铺。
    courtyard:'M-2 -4L-3 -8 0 -6 3 -8 2 -4C9 -3 8 7 0 7C-8 7 -9 -3 -2 -4ZM-3 1h.1M0 4h.1M3 1h.1',
    woodside:'M-6 4Q-10 -4 7 -7Q8 9 -4 6M-7 7L3 -3M-2 2V-2M-2 2H3',
    cistern:'M0 -8Q-7 0 0 1Q7 0 0 -8ZM-8 3Q-6 1 -4 3T0 3T4 3T8 3M-5 7Q-3 5 -1 7T3 7',
    glen:'M-7 0L3 -6Q7 -5 7 0V6H-7ZM-7 0H7M-3 3h.3M3 3h.3',
    sheaf:'M-7 5Q-11 -5 0 -5Q11 -5 7 5ZM-5 -4L-3 0M-1 -5L1 -1M3 -5L5 -1',
    quay:'M-6 -3L0 -7 6 -3ZM-5 -3L-4 4H4L5 -3M0 0V1M-4 7H4',
    stone:'M-8 -2H8M-6 -2Q-7 7 0 7Q7 7 6 -2M-3 -5L-2 -8M2 -5L3 -8',
    ferry:'M-8 3H8L5 7H-5ZM-1 -8V0H-7ZM3 -6V0H7Z',
    shell:'M6 6Q-7 9 -7 0A7 7 0 1 1 7 0Q7 4 2 4Q-3 4 -3 0Q-3 -4 1 -3Q4 -2 2 0'
  };
  const paths={
    ...portSigns,
    // 罗盘只有约七像素的画心，保留最容易认的外轮廓。
    berth:'M-9 3Q0 6 9 3L5 8H-5ZM0 1V-9L6 -1ZM-3 -6L-8 0L-3 1Z',
    tide:'M-7 3V-5Q-7-8 0-8T7-5V3Q7 5 5 5H-5Q-7 5-7 3ZM-7-1H7M0-8V-1M-4 2h.5M4 2h-.5M-3 5-6 9M3 5 6 9M-5 8H5',
    gateSmall:'M-7 7V0a7 7 0 0 1 14 0v7M0 6V0',
    marketSmall:'M-8 0Q-3 -8 4 -2L8 -5V5L4 2Q-3 8 -8 0Z',
    bakerySmall:'M0 -8V8M-7 -4L0 4 7 -4',
    gardenSmall:'M0 -8V8M-8 0Q-5 -6 0 4Q5 -6 8 0M-4 4H4',
    worksSmall:'M-8 5Q-3 -5 8 -6Q3 4 -8 5ZM-5 7L6 5',
    pierSmall:'M0 -8V8M-5 -3H5M-7 2Q0 13 7 2',
    civicSmall:'M-7 4Q-4 1 -4 -4Q0 -9 4 -4Q4 1 7 4ZM0 7v.3',
    field:'M-7 8Q-1 -1 5 -6M-2 2Q-8 0 -5 -4Q-4 -7 7 -8Q8 1 2 3Q0 4 -2 2M-1 2L-2 -3M2 0L5 0',
    tool:'M-7 6L3 -4 5 -2 -5 8ZM2 -6L-1 -5 -4 -6 2 -9 8 -3 6 -1Z',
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
  const tones={tide:'#994238',berth:'#395977',tool:'#73536c',field:'#526841',home:'#94603e',gate:'#25465e',animal:'#286d59',shop:'#974935',lamp:'#a06c2f',water:'#375b74',fish:'#19647a',stair:'#8d5a36',site:'#556841',ruin:'#425f69'};
  const portInk=k=>k==='home'?'#47634c':tones[k]||lakeInk;
  function portMark(p,k,small=false){
    const a=p?.address;
    if(!a||!Object.hasOwn(portSigns,a.id)||!(a.pk>=7400&&a.pk<=7470||a.town&&a.world==='metro'))return k;
    if(small&&paths[a.id+'Small'])return a.id+'Small';
    return a.id;
  }
  // 门与出生地、植床与植床只相距三格多。缩放时图章跟随地物，目录行保留大图。
  function mapRadius(k,r,s){
    const lamp=k==='lamp',small=lamp||k==='animal'||k==='station';
    const scale=lamp?.95:k==='animal'?1.36:k==='station'?1.42:k==='gate'||k==='me'?1.56:1.91;
    return Math.min(r,Math.max(small?(lamp?1.61:2.31):3.66,s*scale));
  }
  function portRadius(k,r,s){
    if(k==='gate')return clamp(1.69*s,3.47,r);
    if(k==='lamp'||k==='animal')return clamp(s*(k==='lamp'?0.98:1.04),1.85,r);
    if(k==='fish')return clamp(1.07*s,3.2,r);
    return s<2.22?clamp(1.52+2.45*s,4.08,Math.min(6.99,r)):clamp(4.3+1.22*s,6.7,r);
  }
  function medallion(g,k,x,y,r,picture=null,muted=false,p=null,portScale=0){
    if(portScale)r=portRadius(k,r,portScale);
    if(r<2.42&&(k==='fish'||k==='field')){
      dot(g,x,y,r,tones[k],milk,.7);return;
    }
    if(k==='lamp'||k==='animal'){
      if(r<4.45){
        dot(g,x,y,r,muted?'#747f79':tones[k],milk,.93);
        if(k==='lamp'&&!muted)dot(g,x,y,r*.52,'#fff7ce');
        return;
      }
      if(k==='animal'&&r<6.42)picture=null;
    }
    const shape=k==='gate'&&r<7?'gateSmall':portMark(p,k,r<7);
    const c=muted?'#687679':shape!==k?portInk(k):tones[k]||lakeInk;
    // 合并成图记本身的窄纸边。白描与照片共用纸边，内圈不再叠金属嵌边。
    dot(g,x+.14,y+.95,r+1.27,'#182d403a');
    dot(g,x,y,r+.72,milk);
    if(picture){
      g.save();g.beginPath();g.arc(x,y,r,0,tau);g.clip();
      dot(g,x,y,r,'#fcf4dc',c,1.48);
      const q=r*1.67/Math.max(picture.width,picture.height);
      g.imageSmoothingEnabled=false;
      const w=Math.round(q*picture.width),h=Math.round(q*picture.height);
      g.drawImage(picture,Math.round(x-w/2),Math.round(y-h/2),w,h);
      g.restore();
    }else{
      dot(g,x,y,r-.43,c);
      mark(g,shape,x,y+.17,r*1.63,milk,r<8?2.42:1.86);
    }
  }
  function rose(g,x,y,r,dark=false){
    const fg=dark?'#f2efe0':ink,fg2=dark?'#bddad8':'#396474';
    g.save();g.translate(x,y);
    dot(g,0,0,r,dark?'#21394bce':'#fffff1df',fg2+'b2',.82);
    for(let i=0;i<8;i++){
      g.rotate(Math.PI/4);
      line(g,[[0,-r*(i%2?1.22:1.09)],[0,-r*(i%2?.29:.74)]],fg2,i%2?.85:.57);
    }
    // 磁针像两枚重叠的燕羽。朱色辨北，回程一侧用青墨。
    for(const [a,b]of [[coral,'#d7785c'],[fg,'#629099']]){
      g.beginPath();g.moveTo(0,-r*.94);g.quadraticCurveTo(r*.058,-r*.56,r*.283,1);
      g.lineTo(0,-r*.088);g.lineTo(-r*.283,1);g.quadraticCurveTo(-r*.073,-r*.56,0,-r*.94);
      g.fillStyle=a;g.fill();line(g,[[0,-r*.82],[r*.2,-.11],[0,-r*.15]],b,1,true);g.rotate(Math.PI);
    }
    dot(g,0,0,r*.113,milk,fg,.7);
    word(g,'N',0,-r-9,11.5,fg,600,'center');
    g.restore();
  }
  // 图幅留白上的铜版云纹。长线随风向弯折，不在城外画不存在的陆地。
  function cloudMargin(g,x,y,w,h){
    g.save();
    const scale=clamp(Math.min(w/489,h/392),.52,1.25);
    for(const [a,b,f,d] of [[.064,.237,1.24,1],[.188,.121,.57,-1],[.154,.644,.783,-1],[.814,.71,1,1],[.963,.347,.67,-1],[.689,.91,.49,-1]]){
      g.save();g.translate(x+a*w,y+b*h);g.scale(scale*f*d,scale*f);
      g.strokeStyle='#59798463';g.fillStyle='#fffeef77';g.lineWidth=.765/(scale*f);
      g.beginPath();
      g.moveTo(-63,5);g.bezierCurveTo(-36,3,-36,-4,-18,-3);
      g.bezierCurveTo(-14,-16,8,-13,10,-6);g.bezierCurveTo(19,-9,25,-5,27,0);
      g.bezierCurveTo(42,-1,38,5,69,4);g.lineTo(31,6);
      g.bezierCurveTo(4,4,-12,9,-41,6);g.closePath();g.fill();g.stroke();
      g.beginPath();g.moveTo(-54,4);g.quadraticCurveTo(-38,3,-30,.2);
      g.quadraticCurveTo(-23,-2,-16,-1);g.quadraticCurveTo(-9,-14,6,-7);
      g.moveTo(17,-4);g.quadraticCurveTo(23,-3,23,1);
      g.quadraticCurveTo(31,1,37,3);
      g.moveTo(-37,9);g.quadraticCurveTo(-13,11,7,8);
      g.moveTo(13,9);g.lineTo(33,8);g.moveTo(-16,13);g.lineTo(-4,13);
      g.lineWidth=1.085/(scale*f);g.strokeStyle='#fffff6ab';g.stroke();
      g.restore();
    }
    g.restore();
  }
  // 只在标题边缘画一次聚落剪影。断崖之间是可真的下行的天坑。
  const stampPaths=new Map();
  function castleStamp(g,x,y,w,h){
    if(w<134)return;
    g.save();g.translate(x+w*.5,y+h*.486);
    const k=Math.min(h/64,w/286);
    g.scale(k,k);g.lineCap='round';g.lineJoin='round';
    const rim='#365264bc',shine='#628178cb',dull='#5f819677';
    const brush=(d,fill,c=rim,width=.96)=>{
      let path=stampPaths.get(d);
      if(!path)stampPaths.set(d,path=new Path2D(d));
      if(fill){g.fillStyle=fill;g.fill(path);}
      if(c){g.strokeStyle=c;g.lineWidth=width;g.stroke(path);}
    };
    for(const flip of [-1,1]){
      g.save();g.scale(flip,1);
      brush('M34 6 C52 5 65 15 83 9 Q95 5 112 7 M49 11 Q65 15 77 13 M66 17 L92 15 M45 -7 C58 -4 76 -11 83 -6 C99 0 113 -6 128 -4 M75 -10 L93 -9 M95 3 L134 1',null,dull,.866);
      brush('M35 4 Q39 -1 45 1 Q50 -6 55 -1 Q63 -3 66 2 Q78 5 82 4 M86 4 L95 4',null,rim);
      for(const [a,b,r]of [[92,-11,3.3],[71,-16,1.67],[52,11,1.88],[118,12,.961]]){
        line(g,[[a-r*.75,b],[a-r*.2,b-.45],[a,b-r],[a+.24*r,b-.55],[a+r*.75,b],[a+r*.17,b+.45],[a,b+r],[a-r*.2,b+.45]],shine,0,true);
      }
      g.restore();
    }
    brush('M-77 13C-46 0 -36 5 -26 3L-6 7L-11 13L-8 17L-18 26L-31 21L-41 22L-60 13ZM9 15L15 7L37 0L59 9L72 11L54 14L47 18L33 17L26 22L18 24Z','#8ba99e61',rim);
    brush('M-40 13L-30 17M-25 15L-21 19M-15 12L-16 15M17 13L15 18M29 12L24 17M41 9L38 12M-10 7Q0 10 16 6M-11 10Q0 13 16 9',null,dull);
    for(const [a,b,r]of [[-54,9,5],[-43,7,7.5],[-23,6,9.8],[-11,8,4.4],[14,8,5.21],[25,4,7],[39,3,5.82],[52,9,6.8]]){
      g.save();g.translate(a,b);g.scale(r/6,r/6);
      brush('M-5 0L-5 -8L5 -8L5 0Z','#f4ead0');
      brush('M-7 -7 Q-1 -12 0 -17 Q1 -11 7 -7 L-7 -7Z',a<0?'#56747a':'#a3634b',rim,.8);
      brush('M-4 -5L5 -5M-2 -4L-2 -2M2 -4L2 -2',null,rim,.9);
      g.restore();
    }
    brush('M-33 5V-12Q-37 -9 -38 -12Q-44 -17 -39 -20Q-37 -25 -31 -23Q-21 -25 -23 -18Q-21 -12 -30 -11L-30 5M29 4V-14Q19 -15 24 -21Q27 -26 33 -24Q43 -24 39 -19Q44 -12 32 -13L32 4','#a1b998be',shine);
    brush('M-33 -11L-30 -19M-32 -13L-36 -17M31 -15L28 -20M30 -13L35 -16M-72 11Q-38 -3 -7 8M14 8Q31 -3 66 11',null,rim,.89);
    brush('M-23 -21L-23 -28L-13 -26L-23 -24Z','#b85741',coral,.68);
    brush('M1 0Q2 8 3 13M-2 0Q0 -3 3 0M3 0Q6 -2 8 0M-3 17L3 15L6 18',null,rim,.82);
    g.restore();
  }
  function base(g,x,y,w,h,night,full,cu,cv,s,home=false){
    const gradient=g.createLinearGradient(x+w,y,x,y+h);
    const colors=night?['#2e6e76','#23485d','#19374a']:home?['#9fc5ce','#e7e4cf','#a2c1c4']:['#8cbfc3','#bfdbd0','#88b6be'];
    colors.forEach((c,i)=>gradient.addColorStop(i*.5,c));g.fillStyle=gradient;g.fillRect(x,y,w,h);
    if(!full)return;
    if(vellum?.complete&&vellum.naturalWidth){
      g.save();g.globalCompositeOperation='soft-light';g.globalAlpha=.35;g.drawImage(vellum,x,y,w,h);g.restore();
    }
    // 方向线按罗盘和页角标记放射，越过纸心之前淡去。航海图要先认岸线。
    g.save();g.lineWidth=.82;
    for(const [ox,oy,r,spin]of [[x+w-32,y+41,Math.min(h,w*.58),0],[x+w*.109,y+h*.762,Math.min(h*.6,w*.44),.086]]){
      const tint=g.createRadialGradient(ox,oy,0,ox,oy,r);
      tint.addColorStop(0,night?'#faefdf44':'#38576645');tint.addColorStop(1,night?'#d0e0da00':'#39596900');
      g.strokeStyle=tint;g.beginPath();
      for(let i=0;i<8;i++){
        const a=Math.PI*i/8+spin,u=r*Math.cos(a),v=r*Math.sin(a);
        g.moveTo(ox+u,oy+v);g.lineTo(ox-u,oy-v);
      }
      g.stroke();dot(g,ox,oy,Math.min(r*.35,24),null,tint,.8);
      if(spin){
        dot(g,ox,oy,7,null,tint,.8);
        dot(g,ox,oy,2.55,night?'#f8eed3ab':'#39596977');
      }
    }
    g.restore();
    if(home){cloudMargin(g,x,y,w,h);return;}
    // 断续的几笔水纹，不拿全图重复的波浪当底纹。
    g.save();g.lineCap='round';g.lineWidth=.83;
    const f=clamp(Math.min(w/625,h/360),.54,1.23);
    for(const [u,v,d] of [[.107,.168,.68],[.17,.425,.96],[.224,.894,.51],[.047,.522,.43],[.492,.081,.75],[.785,.203,.89],[.92,.427,.69],[.859,.697,.98],[.568,.884,.75]]){
      const xo=x+w*u,yo=y+h*v;
      g.save();g.translate(xo,yo);g.scale(f*d,f*d);
      for(let j=0;j<4;j++){
        g.beginPath();g.moveTo(-39+j*j*2.4,3.7*j);
        g.bezierCurveTo(-17,3.71*j-5,2,4.17*j+3.8,18,3.5*j);
        g.quadraticCurveTo(24,3.5*j-1.1,32+(j%2)*13-4*j,3.43*j-1.2);
        g.strokeStyle=j===2?(night?'#9cddd13f':'#2e77833f'):(night?'#cdeee356':'#f9fff0ab');g.stroke();
      }
      g.restore();
    }
    g.restore();
  }
  function edge(g,v,full){
    const {x,y,w,h,sea,id,X,Y,s}=v;
    if(!id)return;
    g.save();g.translate(X(0),Y(0));g.scale(s,s);
    const coast=P.CHART.coast(id);
    g.lineJoin=g.lineCap='round';
    g.save();g.translate(.06,.31);
    g.lineWidth=full?1.56:1.04;g.strokeStyle='#17485560';g.stroke(coast);
    g.restore();g.lineWidth=full?.77:.6;g.strokeStyle='#fff9e1';g.stroke(coast);
    if(full){
      for(const [d,opacity]of [[1.43,'#265e746a'],[1.93,'#fbffdfb0']]){
        g.lineWidth=.116;g.strokeStyle=opacity;g.stroke(P.CHART.coast(id,d));
      }
      g.lineWidth=.105;g.strokeStyle='#30758061';g.setLineDash([.073,.638]);g.stroke(P.CHART.coast(id,2.6));
    }
    g.restore();
  }
  // 三角形尾翼的敞口正好朝向回程门。大图保留整支朱笔，接近门心时才按实际
  // 朝向收一点尾翼或针尖。北方是蓝字纸签，与玩家指向是两种视觉记号。
  function locate(v,fp,stops){
    const {s,X,Y,full,section}=v,px=X(fp.q.u),py=Y(fp.q.v),a=fp.yaw;
    const t=clamp((s-2.12)/3.55,0,1);
    const back=.428+.303*t,wing=.846-.136*t,tail=.125+.255*t,disc=.46+.65*t;
    const ideal=full?clamp(5.79+s,7.48,10.9):clamp(3.84+s,6.12,7.44);
    let r=ideal;
    const nearby=[];
    if(full&&stops){
      const c=Math.cos(a),n=Math.sin(a),slope=(1.22+back)/wing;
      const edge=1.22+.188*Math.hypot(1,slope);
      for(const p of stops){
        if(section&&section!=='walk'&&(p.animal||p.lamp!=null))continue;
        // 房间、附室与庭院只有可点击的字签。不要对着未画图标的房间中心收窄方向针。
        if(!v.id&&!p.kind&&!p.address&&!p.hollow)continue;
        const x=X(p.u),y=Y(p.v),dx=x-px,dy=y-py,d2=dx*dx+dy*dy;
        if(s<9)nearby.push([x,y,p.kind]);
        if(d2>255||d2<.014)continue;
        const along=c*dx+n*dy,across=Math.abs(c*dy-n*dx);
        // 门心只须露在三条边中任一条之外。朝后的点不必让整支箭收小。
        const corner=Math.max((-along-.21)/(back+.188),(along+slope*across-.45)/edge);
        r=Math.min(r,corner,(Math.sqrt(d2)-.42)/disc);
      }
      nearby.push([px,py]);
    }
    r=Math.max(3.35,r);
    return {px,py,ideal,r,back,wing,tail,disc,t,nearby};
  }
  function markRoom(needle,x,y,nominal,kind){
    if(!needle)return nominal;
    // 相邻建筑和工位是两个可点的位置，墨线要让出另一处的中心。
    let d2=(nominal+1)*(nominal+1);
    for(const point of needle.nearby){
      const dx=x-point[0],dy=y-point[1],n=dx*dx+dy*dy;
      // 水边的工位与钓石之间可能只有两像素。两色墨点加独立的沿岸题签，
      // 同一落脚点也仍能分别去补种水草和放竿。
      if(n>.014&&n<11.9&&(kind==='fish'&&point[2]==='field'||kind==='field'&&point[2]==='fish')){
        return Math.max(.86,Math.sqrt(n)*.44);
      }
      if(n>.014&&n<d2)d2=n;
    }
    return Math.max(Math.min(2.51,nominal),Math.min(nominal,Math.sqrt(d2)-.91));
  }
  function pilot(g,v,fp,needle=locate(v,fp)){
    const {x,y,w,h,full}=v;
    const {px,py,r,ideal,back,wing,tail,disc,t}=needle;
    if(px<x-r||px>x+w+r||py<y-r||py>y+h+r)return;
    const a=fp.yaw,fov=v.fov/2;
    const lens=full?clamp(5*v.s,24,76):Math.min(w*.39,64);
    const shade=g.createRadialGradient(px,py,0,px,py,lens);
    shade.addColorStop(0,'#fff3d1c4');shade.addColorStop(.77,'#ffe9a447');shade.addColorStop(1,'#fffabc0b');
    g.beginPath();g.moveTo(px,py);g.arc(px,py,lens,a-fov,a+fov);g.closePath();
    g.fillStyle=shade;g.fill();
    g.save();g.translate(px,py);g.rotate(a);
    g.lineJoin=g.lineCap='round';
    // 近处有数个图标时，用留出四角的细朱墨外圈带回视线，不在原位增加一层实色。
    if(full&&r<ideal*.87){
      g.save();g.globalAlpha*=Math.min(1,(.87-r/ideal)*9);
      const outside=ideal*1.23;
      g.beginPath();
      for(const a of [0,Math.PI*.5,Math.PI,Math.PI*1.5]){
        g.moveTo(outside*Math.cos(a-.34),outside*Math.sin(a-.34));
        g.arc(0,0,outside,a-.34,a+.34);
      }
      g.strokeStyle='#fffef4f7';g.lineWidth=2.8;g.stroke();
      g.strokeStyle='#b83e31';g.lineWidth=1.24;g.stroke();g.restore();
    }
    dot(g,0,0,r*disc,'#123b4fe0','#fffdf2da',.85);
    const arrow=[[r*1.22,0],[-r*back,-r*wing],[-r*tail,0],[-r*back,r*wing],[r*1.22,0]];
    line(g,arrow,ink,r*.401);line(g,arrow,milk,r*.265);
    line(g,arrow,'#be3529',0,true);
    line(g,[arrow[0],arrow[1],arrow[2]],t<.6?'#ed6038':'#e87549',0,true);
    g.restore();
  }
  // 用真实上下端的角度绘制。楼梯只贴着崖缘，中央空着，可以一眼分清出口和谷底。
  function spiral(g,v,lv){
    const ramps=P.FORT.RAMPS.filter(q=>q.spiral&&(q.a===lv||q.b===lv));
    if(!ramps.length)return;
    const r=ramps[0];
    g.save();g.translate(v.X(r.cu),v.Y(r.cv));g.scale(v.s,v.s);
    if(!lv&&v.baked)g.globalAlpha*=.31;
    if(lv){
      dot(g,0,0,r.edge,'#65584b','#514638',.152);
      dot(g,0,0,r.r0-.13,'#415b5c','#8e825f',.117);
      dot(g,0,0,r.r0-.797,'#425d5d','#546e62',.093);
    }
    const P0=(a,d)=>[Math.cos(a)*d,Math.sin(a)*d];
    for(let i=0;i<ramps.length;i++){
      const q=ramps[i],asc=q.a===lv;
      const [u,w]=ramps.length===1?[q.r0,q.r1]:asc?[q.mid+.045,q.r1]:[q.r0,q.mid-.065];
      for(let j=0;j<q.steps;j++){
        const t=j/q.steps,a=q.ang0+(q.ang1-q.ang0)*t,b=a+(q.ang1-q.ang0)/q.steps;
        g.beginPath();g.arc(0,0,w,a,b,true);g.arc(0,0,u,b,a,false);g.closePath();
        g.fillStyle='hsl('+(asc?33:37)+' 35% '+(41+26*t)+'%)';
        g.strokeStyle='#614e39';g.lineWidth=.076;g.fill();g.stroke();
      }
      const a=asc?q.ang0+q.pad:q.ang1-q.pad;
      const start=P0(a,q.mid),end=asc?q.doorA:q.doorB;
      line(g,[start,[end[0]-q.cu,end[1]-q.cv]],'#e1c397',1.594);
      for(const k of [-1,1]){
        const l=[-Math.sin(a)*.817*k,Math.cos(a)*.817*k];
        line(g,[q.r0,9.334].map(d=>P0(a,d).map((x,i)=>x+l[i])),'#614a36',.105);
      }
    }
    g.restore();
  }
  function miniSize(w,h){
    if(w<250||h<190)return 0;
    return Math.round(w<410||h<305?Math.max(56,Math.min(84,w*.225,h*.28)):Math.max(112,Math.min(184,Math.min(w,h)*.23)));
  }
  function scaleBar(v){
    const {w,h,s}=v,d=s>22?2:s>10?5:10,len=d*s;
    if(w>175&&h>135&&len<w*.56)return {d,len};
  }
  function borders(v,occupied){
    const {w,h,x,y}=v,bar=scaleBar(v);
    if(h>=162)occupied.push([x+w-53,y,53,68]);
    if(bar)occupied.push([x+8,y+h-33,bar.len+50,27]);
  }
  function border(g,v){
    const {x,y,w,h,full,sea}=v;
    if(full){
      round(g,x+.5,y+.5,w-1,h-1,12,null,sea?'#6da5aa':'#50727d94',1);
      round(g,x+2.5,y+2.5,w-5,h-5,10,null,'#fbfcf066',.76);
      if(h>=162)rose(g,x+w-32,y+41,15.8,sea);
      const bar=scaleBar(v);
      if(bar){
        const {d,len}=bar;
        const left=x+17,btm=y+h-15;
        g.save();
        round(g,left-6,btm-15,len+44,21,8,'#fffdf0e6','#4263786b',.77);
        line(g,[[left,btm-9],[left,btm-3],[left+len,btm-3],[left+len,btm-9]],ink,1.15);
        line(g,[[left,btm-4.25],[left+len*.5,btm-4.25]],ink,2.43);
        line(g,[[left+len*.5,btm-7.5],[left+len*.5,btm-3]],ink,1.1);
        word(g,d+' 格',left+len+6,btm-4.5,10.5,ink,570);
        g.restore();
      }
      return;
    }
    const a=x+w/2,b=y+h/2,R=w/2,short=w<89;
    g.save();g.translate(a,b);
    dot(g,0,.6,R-1,null,'#263f4de6',short?3.1:4.17);
    dot(g,0,0,R-.78,null,milk,short?1.28:1.7);
    for(let j=0,n=short?4:16;j<n;j++){
      const major=j%(short?1:4)===0,l=short?4:major?6.5:3.93;
      if(major){
        const tip=[[0,-R+l],[-2.7,-R+.6],[2.7,-R+.6],[0,-R+l]];
        line(g,tip,ink,1.25);line(g,tip,milk,1,true);
      }else line(g,[[0,-R+.25],[0,-R+l]],milk,.84);
      g.rotate(tau/n);
    }
    // 折角朝北，保留朱红只指示自己的朝向。小图中也能区分两者。
    if(short)g.scale(.72,.72);
    const n=short?R/.72:R;
    g.beginPath();g.moveTo(0,-n-7.2);g.quadraticCurveTo(10,-n-1,10.25,-n+6.7);
    g.lineTo(0,-n+13.6);g.lineTo(-10.25,-n+6.7);g.quadraticCurveTo(-10,-n-1,0,-n-7.2);
    g.fillStyle=milk;g.fill();g.strokeStyle='#284552ca';g.lineWidth=short?1.37:.95;g.stroke();
    word(g,'N',0,-n+3,short?12.56:11.8,ink,600,'center');
    g.restore();
  }
  function badge(g,x,y,w,label,hint,urgent){
    const tall=w>=132?27:24,t=y+w-3,mid=t+tall/2;
    const hintW=urgent?39:30,sx=x+w-hintW-4;
    g.save();g.translate(x,t);
    g.beginPath();g.moveTo(3,1.25);g.quadraticCurveTo(w*.59,-1.1,w-3,1.12);
    g.lineTo(w-1,tall*.53);g.lineTo(w-4,tall-.78);
    g.quadraticCurveTo(w*.54,tall+.36,3.5,tall-1);g.lineTo(1,tall*.43);g.closePath();
    g.fillStyle='#fffdf1f6';g.strokeStyle='#284653aa';g.lineWidth=.94;
    g.shadowColor='#1e2a376e';g.shadowBlur=4;g.shadowOffsetY=1.2;g.fill();g.shadowColor='transparent';g.stroke();
    g.restore();
    round(g,sx,t+4,hintW-2,tall-8,5,urgent?coral:'#e2ebe8','#4764756b',.75);
    word(g,label,x+8,mid,w>=142?13.5:11.6,ink,570,'left',w-hintW-15);
    word(g,hint,sx+(hintW-2)/2,mid,10.7,urgent?milk:lakeInk,600,'center',hintW-4);
    return t+tall-y;
  }
  // 实测中心线也用作行路图的浅色石缝。东桥保持原朝向，不穿过餐厅或洗衣房。
  function courtyardPaths(ctx,v,lv){
    const {X,Y,s,full}=v,c=P.CITY,g=P.FORT.GATEI;
    const plan=P.FORT.galleryPlan(lv);
    ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
    const ring=(t,r=plan.radius)=>[plan.center[0]+r*Math.cos(t),plan.center[1]+r*Math.sin(t)];
    const run=(points,k)=>{
      const path=points.map(([a,b])=>[X(a),Y(b)]),w=Math.min(6.2,Math.max(full?1.78:1.1,s*k*.539));
      if(full){
        const aisle=v.walkway||=[];
        for(let i=1;i<path.length;i++){
          const [a,b]=path[i-1],[c,d]=path[i],n=Math.ceil(Math.hypot(c-a,d-b)/5.5);
          for(let j=0;j<n;j++)aisle.push([a+(c-a)*j/n,b+(d-b)*j/n]);
        }
      }
      line(ctx,path,'#64482fa6',w+1.019);line(ctx,path,'#fff3cee6',w);
    };
    if(lv===1&&c?.WALKWAYS&&g){
      for(const q of c.WALKWAYS){
        const points=q.pts.slice();
        if(q.key==='gate'){
          points.unshift(ring(g.outward));
          points.push(g.front);
        }
        if(q.key==='spring')points.unshift(ring(-Math.PI/2));
        run(points,q.w);
      }
    }
    run(Array.from({length:81},(_,i)=>ring(Math.PI*i/40)),.724);
    for(const a of plan.exits){
      const jetty=lv===1&&g?.outward===a;
      const ink=jetty?'#325164':Math.sin(a)>.99?'#8b493c':'#5f5943';
      const [u,d]=ring(a);
      const r=clamp(s*.372,full?1.836:1.241,full?6.415:3.349);
      ctx.save();ctx.translate(X(u),Y(d));ctx.rotate(a);
      ctx.beginPath();ctx.moveTo(-r,0);ctx.lineTo(0,-r*.837);ctx.lineTo(r*1.485,0);ctx.lineTo(0,r*.837);
      ctx.closePath();ctx.fillStyle=ink;ctx.fill();ctx.lineWidth=full?1.054:.714;ctx.strokeStyle=milk;ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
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
      line(g,path,'#ffefd0',r.full?3.07:1.96);
      g.setLineDash([]);
      dot(g,...path.at(-1),r.full?4.2:2.81,coral,milk,1.5);
    }
    g.restore();
  }
  function pinKind(p){
    if(p.kind==='stair'||p.kind==='lift')return 'stair';
    if(p.hollow==='spring')return 'water';
    if(p.hollow==='fog')return 'site';
    if(p.kind==='berth'||p.kind==='tide'||p.kind==='field'||p.kind==='home'||p.kind==='tool')return p.kind;
    if(p.animal)return 'animal';
    if(p.kind==='gate'||p.t?.includes('传送门'))return 'gate';
    if(p.lamp!=null)return 'lamp';
    if(p.site)return p.site.kind==='plot'?'site':'home';
    if(p.t==='林间泉')return 'water';
    if(p.key)return 'ruin';
    if(p.kind==='fish')return 'fish';
    if(p.address)return p.soft||p.address.pk===7420||p.address.pk===7421?'ruin':'shop';
    if(/楼梯|吊篮/.test(p.t))return 'stair';
    return 'home';
  }
  // 纸页、场景速写和落脚点目录各用自己的明度层次。
  let vellum;
  function folio(g,x,y,w,h){
    if(!vellum){vellum=new Image();vellum.decoding='async';vellum.src=P.VELLUM;}
    g.save();g.translate(x,y);
    const small=w<420||h<320;
    // 一本常翻的轻薄折页。厚度只留在左下的薄纸层，手缝藏进书口。
    g.shadowColor='#152c3c78';g.shadowBlur=small?7:22;g.shadowOffsetY=small?2:5;
    g.beginPath();g.moveTo(3,2);
    g.bezierCurveTo(w*.26,-1,w*.6,2,w-4,.9);g.quadraticCurveTo(w-.3,2,w-1,7);
    g.quadraticCurveTo(w+1.5,h*.49,w-1,h-8);
    g.quadraticCurveTo(w-2,h-.27,w-6,h-.7);
    g.quadraticCurveTo(w*.7,h-3.75,w*.46,h-.68);g.lineTo(5.25,h-1.4);
    g.quadraticCurveTo(0,h-2,.92,h-8);g.quadraticCurveTo(-.94,h*.46,.9,4.9);
    g.quadraticCurveTo(1.2,2.4,3,2);
    g.fillStyle='#d2ccbb';g.fill();g.shadowColor='transparent';g.clip();
    const wash=g.createLinearGradient(0,0,0,h);
    wash.addColorStop(0,'#f6f8ed');wash.addColorStop(.42,'#fffdf6');wash.addColorStop(.965,'#fbf9ec');wash.addColorStop(1,'#ebe7d7');
    g.fillStyle=wash;g.fillRect(0,0,w,h);
    if(vellum.complete&&vellum.naturalWidth){
      g.globalAlpha=.137;g.drawImage(vellum,0,0,w,h);g.globalAlpha=1;
    }
    const spine=g.createLinearGradient(0,0,small?8:15,0);
    spine.addColorStop(0,'#72867a76');spine.addColorStop(.34,'#bac1ac55');spine.addColorStop(.46,'#70847848');
    spine.addColorStop(.55,'#fffdeaa6');spine.addColorStop(1,'#f8f4e700');
    g.fillStyle=spine;g.fillRect(0,0,small?8:15,h);
    if(!small){
      for(let i=0;i<5;i++)for(const side of [-1,1]){
        const yy=(i+.52)*h/5+side*4.3;
        line(g,[[2.1,yy],[5.96,yy-.91]],'#526a6e8f',1.09);
        dot(g,6,yy-1,.98,'#48636a9e');
      }
      line(g,[[13,h-3.6],[w*.55,h-5],[w-5,h-3.8]],'#80745656',.61);
    }
    g.restore();
  }
  // 软笔划只标出当前分册，不把每一页都做成按钮。
  function tabInk(g,box,t,hot,over,here=false){
    const [x,y,w,h]=box,mid=x+w/2;
    if(over&&!hot)round(g,x+1,y+1,w-2,h-2,6,'#779daf1c');
    if(hot){
      const e=Math.min(w*.423,Math.max(16,t.length*7.4)),b=y+h-2;
      g.beginPath();g.moveTo(mid-e,b+.49);g.quadraticCurveTo(mid+1,b-2.3,mid+e,b-.6);
      g.quadraticCurveTo(mid+.5,b+1.36,mid-e+1,b+1.4);g.fillStyle=coral;g.fill();
    }
    word(g,t,mid-(here?2:0),y+h*.469,w<55?11.76:h>25?13.57:12.52,hot?coral:over?ink:lakeInk,hot?600:500,'center',w-(here?15:3));
    if(here)dot(g,x+w-6.9,y+h*.415,2.3,coral);
  }
  const dockShelves={fair:'商街',trade:'工坊',home:'街坊',walk:'漫游'};
  const shelf=p=>p.kind==='gate'||p.kind==='fish'||p.animal||p.lamp!=null||p.soft&&!p.address?.home?'walk':
    p.kind==='tool'?'trade':p.kind==='home'?'home':p.address?.staff||p.address?.pk>=7400&&p.address?.pk<=7405?'fair':'walk';
  function leaves(g,m,x,y,w,h,stops,fp){
    const current=dockShelves[m.shelf]?m.shelf:'fair';
    const step=(w-6)*.25;
    let i=0;
    for(const [k,t] of Object.entries(dockShelves)){
      const X=x+3+step*i++,box=[X,y+1,step-1,h-3],sel=current===k,over=inside(fp,box);
      m.controls.push([...box,'shelf:'+k]);
      tabInk(g,box,t,sel,over);
    }
    // 船标各页可点，步行目录只在沿岸游览页收一处泊位。
    return stops.filter(p=>p.kind==='gate'||shelf(p)===current);
  }
  // 封面取自当前实景。只保留最近绘制的那条窄画，边缘用两层水痕自然散开。
  let sceneStrip=null;
  function vignette(g,img,x,y,w,h){
    if(!img?.naturalWidth||w<116||h<42)return;
    const tw=Math.ceil(w*1.5),th=Math.ceil(h*1.5);
    if(sceneStrip?.source!==img||sceneStrip.width!==tw||sceneStrip.height!==th){
      const canvas=document.createElement('canvas');canvas.width=tw;canvas.height=th;
      const c=canvas.getContext('2d'),s=Math.min(img.width/tw,img.height/th),u=tw*s,v=th*s;
      c.drawImage(img,(img.width-u)*.5,(img.height-v)*.442,u,v,0,0,tw,th);
      c.globalCompositeOperation='destination-in';
      for(const ax of [true,false]){
        const grad=c.createLinearGradient(0,0,ax?tw:0,ax?0:th);
        for(const [t,alpha]of (ax?[[0,0],[.13,.28],[.3,.83],[.54,1],[.75,.88],[.91,.28],[1,0]]:
          [[0,0],[.11,.47],[.37,.98],[.74,.96],[1,0]]))grad.addColorStop(t,'rgba(27,44,52,'+alpha+')');
        c.fillStyle=grad;c.fillRect(0,0,tw,th);
      }
      c.globalCompositeOperation='destination-out';c.fillStyle='rgba(0,0,0,.28)';
      for(let i=0;i<21;i++){
        const yy=th*(.037+.043*i),d=tw*(.205+.123*Math.sin(2.6833*i));
        c.beginPath();c.moveTo(0,yy);c.quadraticCurveTo(d*.72,yy-3,d,yy+2);c.lineTo(0,yy+1);c.fill();
        c.beginPath();c.moveTo(tw,yy-1);c.lineTo(tw-d,yy+1.5);c.lineTo(tw,yy+3);c.fill();
      }
      sceneStrip={source:img,width:tw,height:th,canvas};
    }
    g.save();g.globalAlpha=.904;g.drawImage(sceneStrip.canvas,x,y,w,h);g.restore();
  }
  function header(g,x,y,w,h,id,fp,title,kicker,m,compact){
    g.save();
    const mid=y+h*.5+1,sz=w<360?24:compact?28:33,gap=w<360?2:compact?5:8;
    const icons=compact?['list','out','in','home','close']:['out','in','home','close'];
    const ctrl=x+w-(sz+gap)*icons.length-(compact?6:12),t=x+(compact?12:23);
    const sail=P.AIR_CHART&&ctrl-t>=116?(w>=586?83:ctrl-t>=131?49:37):0,pct=w>850?55:0;
    const avail=ctrl-t-8-sail-pct,sub=h>48&&avail>80;
    if(sub)word(g,kicker,t+1,mid-13,compact?10.7:11.5,lakeInk,510,'left',avail);
    const fs=w<340?17:compact?22.7:27.5;
    word(g,title,t,mid+(sub?9:.4),fs,ink,450,'left',avail);
    const left=t+Math.max(105,g.measureText(title).width+29),ww=ctrl-sail-pct-left-15;
    if(id&&w>=643)vignette(g,cover(id),left+Math.max(0,(ww-442)*.46),y+1,Math.min(442,ww),h-1);
    else if(!id&&w>=525)castleStamp(g,left,y+3,ww,h-4);
    m.controls=[];m.tabs=[];m.links=[];
    for(let i=0;i<icons.length;i++){
      const k=icons[i],cx=ctrl+i*(sz+gap),box=[cx,mid-sz/2,sz,sz],over=inside(fp,box);
      const active=k==='list'&&m.open,closing=k==='close';
      const disable=k==='out'&&m.z<=1||k==='in'&&m.z>=4;
      if(closing)m.close=box;else m.controls.push([...box,k]);
      if(active||over&&!disable)dot(g,cx+sz/2,mid,sz*.487,closing?coral:lakeInk);
      else if(closing)dot(g,cx+sz/2,mid,sz*.464,'#fbf8ef67','#36596e66',.99);
      mark(g,k==='home'?'homeview':k==='list'?'table':k,cx+sz/2,mid,sz*(closing?.565:.666),
        disable?'#637a846f':active||over?milk:ink,k==='home'?1.72:1.88);
    }
    if(sail){
      const key=[ctrl-sail,mid-sz/2,sail-6,sz],over=inside(fp,key);
      if(over)round(g,...key,8,'#40697d16');
      if(sail>50){
        mark(g,'compass',key[0]+8.5,mid,18,over?coral:lakeInk,1.45);
        word(g,'航图',key[0]+22,mid,13.18,over?coral:lakeInk,570);
        round(g,key[0]+55,mid-8.75,17.5,17.5,4.6,'#fffef3b8','#3e657080',.75);
        word(g,'O',key[0]+63.75,mid+.14,11,lakeInk,550,'center');
      }else word(g,'航图',key[0]+key[2]/2,mid,12.6,over?coral:lakeInk,590,'center');
      m.controls.push([...key,'sail']);
    }
    if(pct)word(g,Math.round(m.z*100)+'%',ctrl-sail-12,mid,12,dim,550,'right');
    const pen=g.createLinearGradient(x,y,x+w,y);
    pen.addColorStop(0,'#546f7600');pen.addColorStop(.062,'#546f7699');
    pen.addColorStop(.46,'#546f764a');pen.addColorStop(.952,'#546f768d');pen.addColorStop(1,'#546f7600');
    line(g,[[t-6,y+h-.48],[x+w*.36,y+h-.95],[x+w-5,y+h+.09]],pen,.95);
    g.restore();
  }
  // 只在悬停时叠印一条预览线。裁掉地名、人物标记与边框，不在纸面上重复盖章。
  function walkingLine(g,r,fp,lv,way){
    g.save();
    g.beginPath();g.rect(r.x+1.2,r.y+1.2,r.w-2.4,r.h-2.4);g.clip();
    g.beginPath();g.rect(r.x,r.y,r.w,r.h);
    for(const b of r.labels||[])g.roundRect(b.x-.43,b.y-.43,b.w+.86,b.h+.86,4);
    g.clip('evenodd');
    if(fp.q.lv===lv){
      g.beginPath();g.rect(r.x,r.y,r.w,r.h);
      const x=r.X(fp.q.u),y=r.Y(fp.q.v);
      g.moveTo(x+13,y);g.arc(x,y,13,0,Math.PI*2);g.clip('evenodd');
    }
    route(g,r,{auto:way,q:fp.q},lv);
    g.restore();
  }
  // 只用目录末页原有的下方余白。桥洞与指向西壁的石阶能让人辨认所处的册页。
  function footSketch(g,x,y,w,h,port){
    const scale=Math.min((w-22)/223,(h-6)/79,1.29);
    if(scale<.69)return;
    g.save();g.translate(x+w/2-111*scale,y+h-6-78*scale);g.scale(scale,scale);
    g.lineCap='round';g.lineJoin='round';g.globalAlpha=.85;
    const pen=(d,f,c='#415e71b0',width=.94)=>{
      let path=stampPaths.get(d);
      if(!path)stampPaths.set(d,path=new Path2D(d));
      if(f){g.fillStyle=f;g.fill(path);}
      if(c){g.strokeStyle=c;g.lineWidth=width;g.stroke(path);}
    };
    const wind='#567c8f74',stone='#416177be',salt='#9bb8b288',leaf='#769776a9',wash='#a3beb74e';
    pen('M3 48Q31 39 51 46T95 45Q133 33 162 40T221 45L154 51L56 54Z',wash,null);
    if(port){
      pen('M40 49L46 37L51 31L55 37L60 31L71 46L83 50ZM120 44L129 31L135 28L141 22L151 40L159 32L176 26L192 48Z',salt,wind,.72);
      pen('M53 51L54 32L59 32L59 27L68 27L69 36L80 30L86 35V47M82 49V28L91 28V52M114 46L116 33L123 31L124 52','#faf1db',stone);
      pen('M80 28Q84 23 86 13Q90 23 94 27L88 29ZM113 33L119 24L126 32L119 34ZM52 32L55 25L59 31Z','#648990b5',stone);
      pen('M91 48L92 20L104 20L106 50Z','#eadabe',stone);
      pen('M89 21L96 5Q100 13 107 21L94 22ZM59 29L63 22L69 27L66 29Z','#b6765cbb',stone);
      pen('M93 32V36M97 34V36M102 33V37M65 34V39M71 44L70 40M84 41V45M89 32V35M99 19V21M98 19V21M117 36V39M121 36V38M95 5V1L105 2L96 4','#b4614ca9',stone,.85);
      dot(g,98.23,27,3.51,'#f8f0db',stone,.93);
      pen('M98.16 24.3L98.22 27L100.4 27.7M36 56L45 44L53 43M124 54L132 42L142 42',null,stone);
      pen('M45 62L48 51Q76 35 111 44L119 46L119 59L110 61Q108 44 83 47Q56 49 55 63Z','#a1a69c96',stone,1.2);
      pen('M49 50Q73 30 119 44M53 45V49M61 42V45M75 37V42M87 36V41M100 37V43M114 39V45M82 48L80 44M100 49L103 45M63 54L58 50M58 58L52 55M107 55L114 52',null,stone,.86);
      pen('M143 60L166 59L183 57L174 65Q156 67 145 63ZM161 59L162 19L163 58','#b6795d9d',stone);
      pen('M160 25L142 54Q151 51 160 54ZM164 29Q170 45 179 53L164 54Z','#fffdf0dd',stone,.84);
      pen('M162 19L174 20L163 23Z','#ab5142',null);
      pen('M132 60L144 59M176 61L191 62M150 12Q154 8 160 10M143 20Q147 17 150 20Q149 16 156 15M137 16Q138 14 141 15Q143 11 148 13',null,wind);
      pen('M6 57Q17 60 38 56M26 65Q36 64 53 67T103 65M79 72L110 71M105 65Q146 62 142 67M122 70Q141 70 171 69M174 68L197 67M179 63L220 61M160 74L181 73',null,wind,.97);
    }else{
      pen('M32 50Q53 9 67 35Q78 24 87 37L125 31L132 21L144 20L149 14Q171 18 183 33L199 46L172 48L100 55Z',salt,wind);
      pen('M76 45Q118 2 154 35L146 40Q118 16 84 52L55 54Z','#dfccacbe',stone);
      pen('M82 39L87 42M89 33L94 37M99 26L102 33M108 23L109 30M117 21V28M125 22V29M134 23V31M141 27L138 34M149 32L144 37M80 35L74 41L73 48M71 43L54 46L51 52',null,stone,.8);
      pen('M100 54Q93 44 112 42Q127 42 133 51Q123 58 100 54Z','#68b2bd90','#3d7487ae');
      pen('M28 58L52 59L66 56L74 60L82 58L88 63M149 51L161 49L188 48M154 54L163 54L184 53L191 49M161 60L187 58M67 64L63 59M95 70L88 69M111 67Q127 68 151 65',null,stone,.86);
      pen('M59 56Q52 43 57 37Q53 29 58 24Q62 14 66 19Q75 17 78 27Q85 32 79 39L71 42L64 40L64 56M157 51L156 40Q151 39 155 32Q158 22 163 28Q171 25 172 34Q177 41 163 42L163 51','#86ac8f',stone);
      pen('M62 52Q59 42 66 29M60 41L56 35M64 40L72 32M162 51L159 34M161 42L166 34M110 50L121 49M111 54L116 53',null,stone);
    }
    for(const [a,b,j]of [[17,60,9],[32,62,14],[203,53,16],[194,60,8]]){
      g.save();g.translate(a,b);g.rotate(.19*Math.sin(a));
      for(let i=0;i<5;i++){
        g.rotate(-.5+.11*i);
        g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(-3,-j*.79,1.5,-j);g.quadraticCurveTo(2,-j*.36,0,0);g.fillStyle=i%2?leaf:salt;g.fill();
      }
      g.restore();
    }
    g.restore();
  }
  function index(g,m,x,y,w,h,stops,fp,overlay,id,guide){
    if(overlay){
      m.overlay=[x,y,w,h];
      g.save();g.shadowColor='#23394a29';g.shadowBlur=11;g.shadowOffsetY=2;
      round(g,x,y,w,h,7,milk,'#53747e4d',.79);g.restore();
    }
    if(id==='metro'&&h>=86){const th=h>245?34:25;stops=leaves(g,m,x,y,w,th,stops,fp);y+=th;h-=th;}
    const home=!id,hollow=home&&m.lv===0,low=h<242;
    const part=p=>p.hut?'附室':(p.kind==='lift'||p.kind==='stair'||p.kind==='gate'||p.kind==='berth'||p.kind==='tide'||p.kind==='water'||p.room==='hall')?'通行':p.room?(m.lv===1?'日用':'起居'):'户外';
    const titleH=h<88?0:low?25:38,pad=low?4:9;
    const minSize=h>380?35:h>315&&home?32:h>315?35:26;
    const fits=Math.floor((h-titleH-pad)/minSize);
    const capacity=stops.length>fits?Math.max(1,Math.floor((h-titleH-pad-31)/minSize)):Math.max(1,fits);
    const pages=Math.max(1,Math.ceil(stops.length/capacity));
    const pagesize=home&&pages>1&&stops.length%capacity===1?Math.ceil(stops.length/pages):capacity;
    m.page=clamp(m.page||0,0,pages-1);m.pages=pages;
    const rows=stops.slice(m.page*pagesize,(m.page+1)*pagesize);
    const rowH=Math.min(49,(h-titleH-pad-(pages>1?31:0))/Math.max(1,rows.length));
    const top=y+titleH;
    if(titleH){
      const rail=top-2;
      line(g,[[x+6,rail],[x+w*.28,rail-.53],[x+w-5,rail]],'#365a713e',.75);
      const groups=home?[...new Set(rows.map(part))]:[];
      const heading=groups.length===1?groups[0]+' · 步行':groups.length===2?groups.join('与'):'步行前往';
      word(g,hollow?'沿谷步行':heading,x+8,y+titleH*.5,low?11.8:13.8,lakeInk,600);
      if(stops.length){
        const count=pages>1?(m.page*pagesize+1)+' – '+(m.page*pagesize+rows.length)+'  /  '+stops.length:stops.length+' 处';
        word(g,count,x+w-9,y+titleH*.5,11.3,dim,510,'right');
      }
    }
    for(let i=0;i<rows.length;i++){
      const p=rows[i],mx=x+2,my=top+i*rowH,rh=rowH-1.5,box=[mx,my,w-4,rh],hot=inside(fp,box);
      const k=pinKind(p),active=hot||p===fp.beacon||p.current;
      if(home&&!hollow&&i&&part(rows[i-1])!==part(p)){
        const yy=my-.75;
        line(g,[[mx+7,yy],[mx+box[2]-7,yy]],'#55798344',.82);
        dot(g,mx+15,yy,1.44,'#577484a6');
      }
      const ry=my+rh/2,rx=mx+Math.min(23,rowH*.5+1);
      if(hot)m.hover=p;
      if(active){
        const wash=g.createLinearGradient(mx,my,mx+w,my);
        wash.addColorStop(0,'#8fb9b83d');wash.addColorStop(.61,'#97c0c146');wash.addColorStop(1,'#bcd2cc14');
        round(g,...box,6,wash);
        const dy=rh*.298;
        line(g,[[mx+1,ry-dy],[mx+2.34,ry],[mx+1,ry+dy]],coral,1.56);
      }
      const radius=Math.min(p.animal?16.2:11.2,rh*.405);
      if(p.site&&!p.site.field&&p.site.kind!=='plot'&&P.CHART?.icon){
        P.CHART.icon(g,p.site.kind,rx,ry,radius*1.87,active?coral:p.off?'#6b7e77':'#4c6c62');
      }else medallion(g,k,rx,ry,radius,p.picture,p.off,p);
      const start=rx+Math.min(21,rowH*.486);
      const walk=home&&guide?.(p,hot);
      // 楼层之间直线距离没有意义。尚无路线时留白，不把楼上当成脚下。
      const n=home?walk?.length:Math.round(Math.hypot(p.u-fp.q.u,p.v-fp.q.v));
      let dist=n==null?'':n===0&&home?'在这里':String(n)+' 格';
      if(p.lamp!=null)dist=p.off?'已熄':'已亮';
      if(p.current)dist='下一处';
      if(p.site&&p.off){
        const kind=p.site.kind;
        dist=({plot:'生长中',wheat:'生长中',fruit:'结果中',hive:'酿蜜中',pump:'待灌溉',
          coffeeTree:'生长中',nest:'待产蛋',mill:'待磨粉',press:'待榨汁'})[kind]||'稍后';
      }
      const end=mx+box[2]-(w<190?8:19);
      const name=p.wing?p.wing+' › '+p.t.replace(/^.+?的/,''):p.t;
      word(g,name,start,ry+.15,w<175?11.6:rowH<33?12.4:13.7,active?coral:ink,active?600:540,'left',end-start-(dist?44:1));
      word(g,dist,end,ry+.41,11.3,active?coral:dim,500,'right',40);
      if(w>=190)mark(g,'right',end+10,ry,14,active?coral:'#55717fba',1.56);
      m.links.push({x:mx,y:my,w:box[2],h:rh,p,walk});
    }
    const blank=h-titleH-rowH*rows.length-(pages>1?32:0);
    if(!overlay&&(id==='metro'||hollow)&&blank>64)footSketch(g,x,top+rowH*rows.length,w,blank,id==='metro');
    if(pages>1){
      const cy=y+h-20;
      word(g,(m.page+1)+' / '+pages,x+w/2,cy,12,lakeInk,600,'center');
      for(const [k,mid,icon]of [['prev',x+28,'left'],['next',x+w-28,'right']]){
        const box=[mid-19,cy-12,38,24];m.controls.push([...box,k]);
        if(inside(fp,box))round(g,...box,7,'#719cab24');
        mark(g,icon,mid,cy,18,lakeInk,1.88);
      }
    }
  }
  function legendText(p){
    if(p.site)return p.site.nm+' · '+(p.site.field?P.FIELDWORK.action(p.site):P.COUNTRY.action(p.site).text);
    // 商铺 sign 是三维木牌的安装位置，只有 inscription 是门楣原文。
    const name=p.address?.inscription||p.address?.sign;
    return typeof name==='string'&&name?p.t+' · '+name:p.t;
  }
  // 窗口矮到省去题签行时，农活名写到图旁的空白处。避开门牌、脚点和玩家。
  function workNote(g,r,m,fp,text,a,b){
    const [name,...tail]=text.split(' · '),action=tail.join(' · ');
    g.font='540 12px '+body;
    const w=18+Math.ceil(Math.max(g.measureText(name).width,g.measureText(action).width)),h=action?39:24;
    if(w>r.w*.43||h>r.h-12)return;
    const sides=[r.x+6,r.x+r.w-6-w],gap=clamp(r.s*1.35,5,13);
    if(a>r.x+r.w/2)sides.reverse();
    for(const shift of [0,-h,h]){
      const y=Math.round(clamp(b-h/2+shift,r.y+6,r.y+r.h-h-6));
      for(const x of sides){
        const near=(u,v,d)=>u>x-d&&u<x+w+d&&v>y-d&&v<y+h+d;
        if(near(fp.mx,fp.my,4)||near(r.X(fp.q.u),r.Y(fp.q.v),14))continue;
        if(r.labels?.some(l=>x<l.x+l.w+2&&x+w+2>l.x&&y<l.y+l.h+2&&y+h+2>l.y))continue;
        if(m.stops.some(p=>near(r.X(p.u),r.Y(p.v),gap)))continue;
        round(g,x,y,w,h,7,'#fffdf5f7','#36567575',.9);
        word(g,name,x+w/2,y+12,12,ink,540,'center',w-8);
        if(action)word(g,action,x+w/2,y+27,12,coral,570,'center',w-8);
        return [x,y,w,h];
      }
    }
  }
  function panel(g,m,x0,y0,w,h,o){
    h-=P.ui?.mapNoticeInset?.(x0,y0,w,h)||0;
    const {id,fp,stops,title,kicker,drawMap,here,tip,guide}=o;
    const pad=w<420||h<310?5:w<810?12:19;
    const bw=Math.max(212,Math.min(w-2*pad,1192)),bh=Math.max(124,Math.min(h-2*pad,813));
    const x=Math.round(x0+(w-bw)/2),y=Math.round(y0+(h-bh)/2);
    const tiny=bh<344,compact=bw<644||tiny,hollow=!id&&m.lv===0;
    // 桌宠栏占用宿主窗口底部的一段。按真正剩下的舞台高度分配，保住顶栏和翻页。
    const tight=bh<160,headerH=tight?32:tiny?41:compact?55:69;
    const toolsH=tight?(id?0:26):tiny&&id?(id==='metro'&&bh>=224?24:0):tiny?30:compact?38:45;
    const footH=tiny?(!id&&bh>=237?23:5):compact?27:37;
    const gap=compact?9:14,sh=bh-headerH-toolsH-footH;
    const left=x+gap,top=y+headerH+toolsH;
    // 各地共用整页和对开两种目录。不能留下文字被截掉一半的半页底图。
    const split=m.z===1&&(!compact||m.open&&bw>=506);
    const iw=compact?(split?218:bw-2*gap):clamp(Math.floor(bw*.228),193,250);
    const mapX=left+(split?iw+gap:0),mapW=x+bw-gap-mapX;
    g.save();g.lineJoin='round';g.lineCap='round';
    g.fillStyle='#122b405f';g.fillRect(x0,y0,w,h);
    folio(g,x,y,bw,bh);
    header(g,x,y,bw,headerH,id,fp,title,kicker,m,compact);
    m.hover=null;m.overlay=null;m.workNote=null;m.frame=[x,y,bw,bh];
    const yMid=y+headerH+toolsH/2;
    if(!id){
      const tabH=Math.min(28,toolsH-6),tw=Math.min(90,(bw-gap*2-12)/4);
      for(const [i,lv] of [1,2,3,0].entries()){
        const a=left+i*(tw+4),box=[a,yMid-tabH/2,tw,tabH];
        const active=m.lv===lv;
        m.tabs.push([...box,lv]);
        tabInk(g,box,P.FORT.NAME[lv],active,inside(fp,box),here===lv);
      }
    }
    m.r=drawMap(g,mapX,top,mapW,sh,m.lv,true);
    const r=m.r;
    if(split||compact&&m.open&&m.z===1){
      index(g,m,left,top,iw,sh,stops,fp,!split,id,guide);
    }
    const mx=fp.mx,my=fp.my,onMap=r&&!m.overlay&&inside(fp,[r.x,r.y,r.w,r.h]);
    const target=m.hover||(onMap&&labelAt(r,mx,my))||(onMap&&nearest(r,stops,mx,my));
    const way=m.preview=target&&guide?guide(target,true):null;
    const where=way?[way.via,target.wing?way.name.replace(/^.+?的/,''):way.name,way.length?'步行 '+way.length+' 格':'在这里'].filter(Boolean).join(' · '):tip;
    if(!id&&bw>600)word(g,where,x+bw-gap-5,yMid,12,way?ink:lakeInk,way?670:500,'right',bw-411);
    if(tiny&&footH>5)word(g,way?where:'选地点步行   ·   滚轮缩放',x+bw*.5,top+sh+footH*.5,10.5,ink,600,'center',bw-20);
    if(!tiny){
      const townKey=m.shelf==='trade'?['tool','工坊']:m.shelf==='home'?['home','街坊']:m.shelf==='walk'?['fish','钓位']:['shop','商街'];
      const cy=top+sh+footH/2,legend=hollow?[['me','我'],['stair','崖阶'],['gate','隘口']]:
        [['me','我'],id==='metro'?townKey:id==='brook'?['fish','钓位']:['animal',id?'动物':'伙伴'],['gate','传送门']];
      if(!compact){
        let ax=left+14;
        for(const [i,l] of legend){
          if(id==='metro'&&i===townKey[0]&&i!=='fish')dot(g,ax,cy,5.4,portInk(i),milk,1.31);
          else mark(g,i,ax,cy,16,i==='me'?coral:tones[i]||lakeInk,1.91);
          word(g,l,ax+12,cy+.36,11.82,lakeInk,520);ax+=l.length*13+35;
        }
      }
      const hint=hollow?'点选步行至隘口或小屋':'点选步行';
      const keys=compact?(m.z>1?'拖动平移   滚轮缩放':'目录选点   滚轮缩放'):(m.z>1?'拖动平移   ·   滚轮缩放   ·   点击准星复位':hint+'   ·   滚轮缩放');
      word(g,compact&&bw<=600&&way?where:keys+'   ·   Tab 收起',x+bw-gap-3,cy+.4,compact?11.12:11.85,dim,510,'right',bw-(compact?23:240));
    }
    if(r&&way&&!m.overlay)walkingLine(g,r,fp,m.lv,way);
    // 用地图上沿的说明行读门牌。窄屏也不会让名字盖住街巷、分册和相邻地标。
    const titleStrip=id&&toolsH;
    if(titleStrip){
      const k=target?portMark(target,pinKind(target)):id==='brook'?'fish':D.B[id]?.country?'site':'compass';
      const guide=id==='metro'&&compact&&!m.open&&m.z===1?(dockShelves[m.shelf]||dockShelves.fair)+'  ·  点图标前往，打开目录可换页':tip;
      mark(g,k,left+12,yMid,18,target?coral:lakeInk,1.87);
      word(g,target?legendText(target):guide,left+29,yMid+.5,compact?12:13,target?ink:lakeInk,540,'left',bw-2*gap-30);
    }
    if(r&&target&&!m.overlay){
      const a=r.X(target.u),b=r.Y(target.v);
      g.save();g.beginPath();g.rect(r.x,r.y,r.w,r.h);g.clip();
      const edgeNote=target.site&&!titleStrip&&r.h<211;
      const radius=id==='metro'?clamp(6+r.s*1.72,9.7,16.7):edgeNote?clamp(3.62+r.s*1.24,5.2,12.62):16.7;
      const tag=way&&r.labels?.find(l=>l.p.t===target.t);
      if(tag){
        round(g,tag.x-2,tag.y-2,tag.w+4,tag.h+4,6.66,null,milk,3.74);
        round(g,tag.x-2,tag.y-2,tag.w+4,tag.h+4,6.66,null,coral,1.73);
      }else{
        dot(g,a,b,radius,null,coral,4.45*radius/16.7);dot(g,a,b,radius,null,milk,2.42*radius/16.7);
      }
      if(!titleStrip&&!way&&(target.site||target.address?.inscription||target.address?.sign||!m.hover)){
        const t=legendText(target);
        if(edgeNote)m.workNote=workNote(g,r,m,fp,t,a,b);
        if(!m.workNote){
          g.font='540 12px '+body;
          const tw=Math.min(r.w-14,g.measureText(t).width+25);
          const X=clamp(a,r.x+tw/2+7,r.x+r.w-tw/2-7);
          const ty=clamp(b-51<r.y?b+21:b-49,r.y+4,r.y+r.h-32);
          round(g,X-tw/2,ty,tw,28,8,'#29475dfa','#fffcf1cc');
          word(g,t,X,ty+14,12,milk,530,'center',tw-12);
        }
      }
      g.restore();
    }
    g.restore();
  }
  // 横向小图里，房屋已经够小，不再用整张纸签遮住屋顶。把同一分册的短地名
  // 按街道的南北次序抄在图外两侧，再以短引线指回精确的落脚点。
  function marginNames(g,r,labels,occupied,front){
    const {x,y,w,h,X,Y,section,s}=r;
    const valley=!r.id&&h<145&&labels.some(p=>p.hollow);
    const coast=r.id&&r.id!=='metro'&&h<177;
    if((!valley&&!coast&&(!section||h<86))||h>322||s>(valley?4.54:3.7)||w-h<91)return null;
    const rows=[[],[]],taken=new Set();
    g.save();g.textAlign='center';g.textBaseline='middle';
    if('letterSpacing'in g)g.letterSpacing='.08px';
    g.font='550 11.74px '+body;
    for(const p of labels){
      if(!p.t||!front(p))continue;
      if(coast){
        if(p.kind!=='field'&&p.kind!=='fish'&&p.kind!=='landmark')continue;
      }else if(!valley&&(!p.address||p.kind==='gate'||p.kind==='tide'||p.kind==='berth'))continue;
      const label=p.hollow==='pass'?p.t.split(' · ')[0]:p.t;
      const u=X(p.u),v=Y(p.v),width=g.measureText(label).width+10;
      if(u<x||u>x+w||v<y||v>y+h||width>(w-h)*.61)continue;
      rows[+(u>x+w*.5)].push({p,u,v,width,label});
    }
    const tight=h<196&&rows.some(side=>side.length>=5);
    const low=h<115;
    const th=low?16.69:tight?17.55:19.68,step=th+(low?2.25:tight?2.45:3.18);
    const collision=(b,o,k)=>b[0]<o[0]+o[2]+k&&b[0]+b[2]>o[0]-k&&b[1]<o[1]+o[3]+k&&b[1]+b[3]>o[1]-k;
    const extend=(x0,y0,x1,y1)=>Math.hypot(x1-x0,y1-y0);
    // 两张门牌在不同纵深时，投到页边的上下次序可能相反。仅对确实互穿的引线换位，
    // 标记和自动步行的落点始终留在原地。小横图的每侧最多只有数个标签。
    const cross=(a,x,y)=>(a.cx-a.u)*(y-a.v)-(a.cy-a.v)*(x-a.u);
    const over=(a,b)=>cross(a,b.u,b.v)*cross(a,b.cx,b.cy)<0&&cross(b,a.u,a.v)*cross(b,a.cx,a.cy)<0;
    for(const side of [0,1]){
      const list=rows[side].sort((a,b)=>a.v-b.v),west=side===0;
      const pad=low?3.4:7;
      const top=y+th/2+pad+(h>=162&&!west?65:0),bottom=y+h-th/2-pad-(west&&h>135?31:0);
      const cap=Math.min(list.length,Math.floor((bottom-top)/step)+1);
      if(cap<1)continue;
      const trial=(item,cy)=>{
        const {p,u,v,width:tw}=item;
        const sx=west?x+8+tw*.5:x+w-8-tw*.5;
        const cx=sx+(west?1:-1)*tw*.5;
        const box=[sx-tw*.5,cy-th*.5,tw,th];
        if(occupied.some(o=>collision(box,o,1.5)))return null;
        const dx=cx-u,dy=cy-v,d=extend(u,v,cx,cy);
        if(d<10)return null;
        const skip=[];
        let cost=d+Math.abs(cy-v)*.21;
        for(const [a,b,m,n]of occupied){
          const ox=a+m*.5,oy=b+n*.5;
          if(extend(ox,oy,u,v)<.5)continue;
          const t=((ox-u)*dx+(oy-v)*dy)/(d*d);
          if(t<=0||t>=1)continue;
          const dist=extend(ox,oy,u+t*dx,v+t*dy);
          const rr=Math.min(10,m*.48)+1.3;
          if(dist>=rr)continue;
          // 引线经过另一处门牌时从其背面穿过，不能划掉图标上的花纹。
          cost+=dist<3?59:13;
          const span=Math.sqrt(rr*rr-dist*dist)/d;
          skip.push([t-span,t+span]);
        }
        return {item,p,u,v,tw,sx,cx,cy,box,dx,dy,d,skip,cost};
      };
      const plans=[];
      let prior=top-step;
      for(const [i,item]of list.entries()){
        if(prior+step>bottom+.001)break;
        const k=Math.min(cap-plans.length-1,list.length-i-1);
        const high=Math.max(prior+step,bottom-step*k);
        const aim=clamp(item.v,prior+step,high);
        let best=null,last=-Infinity;
        for(const dv of [0,-8,8,-17,17,-26,26]){
          const cy=clamp(aim+dv,prior+step,high);
          if(cy===last)continue;
          last=cy;
          const q=trial(item,cy);
          if(q&&(!best||q.cost<best.cost))best=q;
        }
        if(!best||best.cost>211)continue;
        plans.push(best);prior=best.cy;
      }
      for(let i=0;i<plans.length;i++)for(let j=i+1;j<plans.length;j++){
        const a=plans[i],b=plans[j];
        if(!over(a,b))continue;
        const c=trial(b.item,a.cy),d=trial(a.item,b.cy);
        if(!c||!d||over(c,d))continue;
        const more=plans.some(q=>q!==a&&q!==b&&(over(c,q)||over(d,q))&&!over(a,q)&&!over(b,q));
        if(!more){plans[i]=c;plans[j]=d;}
      }
      for(const {box,p,item,u,v,tw,sx,cx,cy,d,dx,dy,skip} of plans){
        let cut=Math.min(.88,((coast||valley)?4.35:10)/d);
        g.beginPath();
        for(const [a,b] of skip.sort((q,p)=>q[0]-p[0])){
          if(a>cut){g.moveTo(u+dx*cut,v+dy*cut);g.lineTo(u+dx*a,v+dy*a);}
          cut=Math.max(cut,b);
        }
        if(cut<1){g.moveTo(u+dx*cut,v+dy*cut);g.lineTo(cx,cy);}
        g.lineWidth=2.66;g.strokeStyle='#fffef2d5';g.stroke();
        g.lineWidth=1;g.strokeStyle='#416375cf';g.stroke();
        round(g,...box,5,'#fffdf4e8',p.current?coral:'#41637556',.77);
        g.fillStyle=p.current?coral:ink;g.fillText(item.label,sx,cy+.43);
        r.labels.push({x:box[0],y:box[1],w:tw,h:th,p,margin:true});
        occupied.push(box);taken.add(p);
      }
    }
    g.restore();return taken;
  }
  function labelAt(r,x,y){
    return r.labels?.find(b=>x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h)?.p;
  }
  function nearest(r,stops,x,y){
    let target,min=13;
    for(const p of stops){
      // 商街、工坊和街坊不画路灯与散步者，不能在空白处被它们截住。别册的小门牌仍可触碰。
      if(r.section&&r.section!=='walk'&&(p.lamp!=null||p.animal))continue;
      const d=Math.hypot(r.X(p.u)-x,r.Y(p.v)-y);
      const small=r.section&&p.kind!=='gate'&&p.kind!=='berth'&&p.kind!=='tide'&&shelf(p)!==r.section;
      // 同一处既有居民又有店铺时，先挑当前分册的大图标。点正中仍可去小圆点。
      // 细点的中心也能点中。离开约一个像素后逐渐让位给旁边的大图标。
      const metric=small?d<4?d+8*clamp((d-.84)/2.1,0,1)**2:Infinity:d;
      if(metric<min){min=metric;target=p;}
    }
    return target;
  }
  P.ATLAS={body,borders,mapRadius,portRadius,locate,markRoom,pinKind,courtyardPaths,shelf,miniSize,prime,paint,warm,area,base,edge,pilot,spiral,border,badge,route,mark,medallion,panel,marginNames,labelAt,inside,nearest};
})();
