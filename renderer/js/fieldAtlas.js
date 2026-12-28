// 随身图鉴。底图来自真实场景的正射投影，路线、动物和房内家具保持实时。
(function(){
  'use strict';
  const P=window.PP,D=P.DEST;
  const ink='#3c2926',lakeInk='#793f34',brass='#dfb879',milk='#fff4dc';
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
    g.textBaseline='middle';g.textAlign=align;
    g.font=(px>=16?400:Math.min(600,weight))+' '+px+'px "'+(px>=16?'Desktopia Brush':'Desktopia Ledger')+'","Microsoft YaHei",sans-serif';
    g.fillStyle=c;g.fillText(t,x,y,Math.max(1,width));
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
  const tones={tide:'#8b4a39',berth:'#345770',tool:'#714d68',field:'#556141',home:'#9e542f',gate:'#284b69',animal:'#236654',shop:'#9a5238',lamp:'#ba7832',water:'#365974',fish:'#1e6784',stair:'#976444',site:'#668042',ruin:'#426d7f'};
  const portInk=k=>k==='home'?'#586443':tones[k]||lakeInk;
  function portMark(p,k,small=false){
    const a=p?.address;
    if(!a||!Object.hasOwn(portSigns,a.id)||!(a.pk>=7400&&a.pk<=7470||a.town&&a.world==='metro'))return k;
    if(small&&paths[a.id+'Small'])return a.id+'Small';
    return a.id;
  }
  function medallion(g,k,x,y,r,picture=null,muted=false,p=null,portScale=0){
    // 门和初始落脚点相距 3.7 格。只收小图章，地图坐标、命中半径和目录都保持不变。
    if(portScale){
      const s=portScale;
      if(k==='gate')r=clamp(1.69*s,4,r);
      else if(k==='lamp'||k==='animal'){
        r=clamp(s*(k==='lamp'?0.98:1.04),1.85,r);
        if(r<4.5){
          dot(g,x,y,r,muted?'#817563':tones[k],milk,.93);
          if(k==='lamp'&&!muted)dot(g,x,y,r*.52,'#fff3ab');
          return;
        }
      }else if(k==='fish')r=clamp(1.07*s,3.2,r);
      else r=clamp(4.3+1.22*s,6.7,r);
    }
    const shape=portScale&&k==='gate'&&r<7?'gateSmall':portMark(p,k,r<7);
    const c=muted?'#756e65':shape!==k?portInk(k):tones[k]||lakeInk;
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
      mark(g,shape,x,y+.17,r*1.63,milk,r<8?2.42:1.86);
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
  // 图幅留白上的铜版云纹。长线随风向弯折，不在城外画不存在的陆地。
  function cloudMargin(g,x,y,w,h){
    g.save();
    const scale=clamp(Math.min(w/489,h/392),.52,1.25);
    for(const [a,b,f,d] of [[.064,.237,1.24,1],[.188,.121,.57,-1],[.154,.644,.783,-1],[.814,.71,1,1],[.963,.347,.67,-1],[.689,.91,.49,-1]]){
      g.save();g.translate(x+a*w,y+b*h);g.scale(scale*f*d,scale*f);
      g.strokeStyle='#6e726b45';g.fillStyle='#fff6ce27';g.lineWidth=.765/(scale*f);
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
      g.lineWidth=1.085/(scale*f);g.strokeStyle='#fff4d28a';g.stroke();
      g.restore();
    }
    g.restore();
  }
  // 书脊上的家徽借用本岛的剪影。先画树冠、风轮和坡顶，再刻入云丝与航星。
  const stampPaths=new Map();
  function castleStamp(g,x,y,w,h){
    if(w<134)return;
    g.save();g.translate(x+w*.5,y+h*.486);
    const k=Math.min(h/64,w/286);
    g.scale(k,k);g.lineCap='round';g.lineJoin='round';
    const rim='#f1cc8f99',shine='#ffdb9eaa',dull='#e4b67b77';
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
    brush('M-34 10 L-27 13 L-24 18 L-16 16 L-9 23 L-3 21 L3 27 L11 20 L15 21 L24 15 L27 16 L34 10 Q0 6 -34 10Z','#d8ae8026');
    brush('M-22 12 L-18 14 M-14 13 L-9 18 M-6 14 L0 22 M5 15 L2 20 M17 14 L11 18 M7 8 L3 1 L3 -11 M-6 8 L-2 -3 L-4 -12 M-1 -1L-11 -10 M2 -4 L13 -12',null,rim,1.14);
    brush('M-29 -12 Q-35 -17 -23 -17 Q-23 -22 -15 -20 Q-10 -25 -4 -23 Q5 -28 11 -23 Q24 -24 25 -18 Q34 -16 28 -11 Q22 -7 15 -9 Q10 -6 2 -8 Q-5 -5 -13 -8 Q-27 -7 -29 -12Z','#b088594b',shine);
    brush('M-25 -14 Q-22 -17 -17 -15 Q-14 -20 -7 -18 M-7 -12 Q-2 -16 3 -14 M7 -20 Q11 -22 17 -19 M14 -14 Q21 -16 24 -13 M-31 9 Q-19 6 -5 8 Q8 11 36 7',null,dull);
    for(const [a,b,r] of [[-28,10,5.29],[-17,8,7.6],[-7,10,4.16],[9,9,5.21],[20,8,7],[31,9,4.32]]){
      g.save();g.translate(a,b);g.scale(r/6,r/6);
      brush('M-5 0 L-5 -7 L-7 -7 L0 -16 L7 -7 L5 -7 L5 0Z','#674633',shine,1.03);
      brush('M-5 -6 L5 -6 M0 -14 L0 -7 M-2 -4 L-2 -2 M2 -4 L2 -2',null,rim,.986);
      g.restore();
    }
    brush('M36 -7 L36 -18 L44 -16 L36 -14 M-41 2 L-41 -15 M-38 -14 L-40 -10 L-46 -8 L-48 -4 M-48 -14 L-42 -11 L-38 -7 L-34 -3',null,shine,.998);
    g.restore();
  }
  function base(g,x,y,w,h,night,full,cu,cv,s,home=false){
    const gradient=g.createLinearGradient(x+w,y,x,y+h);
    const colors=night?['#326777','#243f50','#162938']:home?['#98b2bb','#dcd5bd','#a3bbc2']:['#99b9b3','#c5cbb1','#8ba8a6'];
    colors.forEach((c,i)=>gradient.addColorStop(i*.5,c));g.fillStyle=gradient;g.fillRect(x,y,w,h);
    if(full&&vellum?.complete&&vellum.naturalWidth){
      g.save();g.globalCompositeOperation='soft-light';g.globalAlpha=.518;g.drawImage(vellum,x,y,w,h);
      g.restore();
      // 以罗盘和图缘标记作圆心，一层淡淡的航海方位线。
      g.save();g.lineWidth=.71;g.strokeStyle=night?'#cabf9820':'#654a322a';
      const l=w+h;
      for(const [ox,oy] of [[x+w-32,y+41],[x+w*.129,y+h*.789]]){
        g.beginPath();
        for(let j=0;j<12;j++){
          const a=Math.PI*j/12+.021;
          g.moveTo(ox+l*Math.cos(a),oy+l*Math.sin(a));g.lineTo(ox-l*Math.cos(a),oy-l*Math.sin(a));
        }
        g.stroke();
        for(const r of [24,27]){g.beginPath();g.arc(ox,oy,r,0,tau);g.stroke();}
      }
      g.restore();
    }
    const unit=s*10;
    g.lineWidth=.63;
    g.strokeStyle=night?'#a0e4e225':'#5d694623';
    g.beginPath();
    for(let a=x+((w/2-cu*s)%unit+unit)%unit;a<x+w;a+=unit){g.moveTo(a,y);g.lineTo(a,y+h)}
    for(let a=y+((h/2-cv*s)%unit+unit)%unit;a<y+h;a+=unit){g.moveTo(x,a);g.lineTo(x+w,a)}
    g.stroke();
    if(full&&home)cloudMargin(g,x,y,w,h);
    else if(full){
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
    const px=X(fp.q.u),py=Y(fp.q.v),r=!full?7.44:v.id==='metro'?clamp(1.56*v.s,3.2,10.9):10.9;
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
    line(g,arrow,ink,full?4.4*r/10.9:3.4);line(g,arrow,milk,full?2.7*r/10.9:2.13);
    line(g,arrow,'#f2883f',0,true);
    line(g,[[r*1.2,0],[-r*.731,-r*.71],[-r*.38,0]],'#ffbc62',0,true);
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
  function border(g,v){
    const {x,y,w,h,full,sea,s}=v;
    if(full){
      round(g,x+.5,y+.5,w-1,h-1,13,null,sea?'#6fb1ad':'#865a42',1.14);
      round(g,x+3.5,y+3.5,w-7,h-7,10,null,'#fffae284',.76);
      if(h>=162)rose(g,x+w-32,y+41,15.8,sea);
      const d=s>22?2:s>10?5:10,len=d*s;
      if(w>175&&h>135&&len<w*.56){
        const left=x+17,btm=y+h-15;
        round(g,left-6,btm-14,len+43,21,6,'#332626de');
        line(g,[[left,btm-7],[left,btm-2],[left+len,btm-2],[left+len,btm-7]],milk,1);
        line(g,[[left+len/2,btm-5],[left+len/2,btm-2]],milk);
        word(g,d+' 格',left+len+5,btm-3,10,milk,600);
      }
      return;
    }
    const a=x+w/2,b=y+h/2,R=w/2;
    if(w<89){
      dot(g,a,b,R-1,null,'#45312bda',2.9);dot(g,a,b,R-.47,null,'#f0d2a7',1.06);
      for(let i=0;i<4;i++){
        const angle=i*tau/4,dx=Math.sin(angle),dy=-Math.cos(angle);
        line(g,[[a+dx*(R-1),b+dy*(R-1)],[a+dx*(R-4),b+dy*(R-4)]],milk,1.28);
      }
      g.fillStyle='#a94e42';g.beginPath();
      g.moveTo(a,b-R+7);g.lineTo(a-3.84,b-R-1);g.lineTo(a+3.84,b-R-1);
      g.closePath();g.fill();g.strokeStyle=milk;g.lineWidth=1;g.stroke();return;
    }
    dot(g,a,b,R-1,null,'#3a2926ea',4.16);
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
    round(g,x+1,t+2,w-2,tall,7,'#1f1516a8');
    round(g,x+1,t,w-2,tall,7,'#332929ed',urgent?'#f0c488':'#d6bc999c');
    const hintW=urgent?39:31;
    const sx=x+w-hintW-5;
    round(g,sx,t+4,hintW-1,tall-8,5,'#f7e7be24','#e7d4a655',.85);
    word(g,label,x+10,t+tall/2+.26,w>=142?13:11,'#fff1d8',600,'left',w-hintW-19);
    word(g,hint,sx+(hintW-1)/2,t+tall/2,10,urgent?'#ffd371':'#f5ddae',600,'center',hintW-4);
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
      line(g,path,'#ffea9b',r.full?3.07:1.96);
      g.setLineDash([]);
      dot(g,...path.at(-1),r.full?4.22:2.8,'#ff9c38',milk,1.5);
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
  // 行路图横拿，卷回的是两端短边。纵向卷帘仅在可触摸的纸页中出现。
  let vellum;
  function folio(g,x,y,w,h){
    if(!vellum){vellum=new Image();vellum.decoding='async';vellum.src=P.VELLUM;}
    const rim=w<430?5:10;
    g.save();
    g.shadowBlur=27;g.shadowColor='#281b1e91';g.shadowOffsetY=8;
    round(g,x,y,w,h,4,'#e9d8b4','#7c5635',1.2);
    g.shadowBlur=0;g.shadowColor='transparent';
    if(vellum.complete&&vellum.naturalWidth){
      g.globalAlpha=.94;g.drawImage(vellum,x,y,w,h);g.globalAlpha=1;
    }
    // 卷曲时的透光与背面。图内的刻度、目录和所有点击区域都在卷缘以内。
    for(const sign of [1,-1]){
      g.save();g.translate(sign===1?x:x+w,y);g.scale(sign,1);
      const R=rim*.585,u=.42+R;
      g.fillStyle='#482c20';
      g.fillRect(-R*.41,1,1.37*R,h-1);
      const shade=g.createLinearGradient(-R*.66,0,1.625*R,0);
      for(const [i,c] of [[0,'#79503b'],[.14,'#d0ac76'],[.43,'#fff0c8'],[.61,'#edcf97'],[.81,'#9d744a'],[1,'#6343350a']])shade.addColorStop(i,c);
      g.fillStyle=shade;
      g.beginPath();g.moveTo(-R*.54,1.7);g.quadraticCurveTo(-R*.94,h*.473,-R*.41,h-.5);
      g.lineTo(1.616*R,h);g.lineTo(1.633*R,.3);g.closePath();g.fill();
      for(const v of [2.18,h-1.223]){
        g.beginPath();g.ellipse(.22*R,v,R*.935,R*.474,.13,0,tau);
        g.fillStyle='#7d5743';g.fill();g.strokeStyle='#efcc90';g.lineWidth=.79;g.stroke();
        g.beginPath();g.ellipse(.16*R,v,R*.68,R*.32,.153,.56,tau);
        g.strokeStyle='#eac08e';g.lineWidth=.81;g.stroke();
      }
      g.restore();
    }
    g.restore();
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
      if(sel||over)round(g,...box,3,sel?lakeInk:'#c89d6369');
      word(g,t,X+(step-1)*.5,y+h*.49,step<46?12:13,sel?milk:ink,500,'center',step-4);
    }
    // 船标各页可点，步行目录只在沿岸游览页收一处泊位。
    return stops.filter(p=>p.kind==='gate'||shelf(p)===current);
  }
  function header(g,x,y,w,h,id,fp,title,kicker,m,compact){
    const band=g.createLinearGradient(x,y,x+w,y);
    band.addColorStop(0,'#402e2d');
    band.addColorStop(.52,'#573733');band.addColorStop(1,'#35282b');
    g.save();g.beginPath();g.roundRect(x+6,y+3,w-12,h-3,[3,3,0,0]);g.clip();
    g.fillStyle=band;g.fillRect(x,y,w,h);
    if(vellum.complete&&vellum.naturalWidth){g.globalAlpha=.105;g.drawImage(vellum,x,y,w,h*3);g.globalAlpha=1;}
    line(g,[[x,y+h-1],[x+w,y+h-1]],'#936a48',2);
    g.setLineDash([3.6,4.5]);line(g,[[x+6,y+6],[x+w-6,y+6]],'#f5d9ab59',1.1);g.setLineDash([]);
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
      for(const [at,col] of [[0,'#503632'],[.2,'#57373375'],[.64,'#503d3708'],[.82,'#49333479'],[1,'#422f31']])fade.addColorStop(at,col);
      g.fillStyle=fade;g.fillRect(j-1,y,patchW+2,h-2);g.restore();
    }else if(!id&&w>526){
      const left=t+Math.min(161,w*.207);
      castleStamp(g,left,y,ctrlX-left-(w>850?157:105),h);
    }else if(w>599){
      const p=x+w*.49;
      g.save();g.globalAlpha=.43;
      for(let i=0;i<7;i++){
        const u=mid+h*(i-1.8)*.15;
        g.beginPath();g.moveTo(p-129,u);g.bezierCurveTo(p-34,u-4,p-2,u-43,p+39,u-15);
        g.bezierCurveTo(p+107,u+46,p+145,u-56,p+180,u-21);
        g.strokeStyle='#e9b77e';g.lineWidth=.8;g.stroke();
      }g.restore();
    }
    const sail=P.AIR_CHART&&ctrlX-t>=116?(w>=586?84:47):0;
    const avail=ctrlX-t-8-sail;
    const sub=h>48&&avail>80;
    if(sub)word(g,kicker,t,mid-13,compact?10:11,'#f4d595',600,'left',avail);
    word(g,title,t,mid+(sub?9:0),w<340?16:compact?21:26,milk,650,'left',avail);
    m.controls=[];m.tabs=[];m.links=[];
    const icons=compact?['list','out','in','home','close']:['out','in','home','close'];
    for(let i=0;i<icons.length;i++){
      const k=icons[i],cx=ctrlX+i*(size+gap),box=[cx,mid-size/2,size,size],over=inside(fp,box);
      const active=k==='list'&&m.open;
      const disable=k==='out'&&m.z<=1||k==='in'&&m.z>=4;
      if(k==='close')m.close=box;else m.controls.push([...box,k]);
      round(g,...box,8,active||over?'#ffefcb':'#3525269a',k==='close'?'#e7d3ae97':'#e9c49040');
      mark(g,k==='home'?'homeview':k==='list'?'table':k,cx+size/2,mid,size*.68,active||over?ink:disable?'#c9b7977d':milk,1.88);
    }
    if(sail){
      const key=[ctrlX-sail,mid-size/2,sail-6,size],over=inside(fp,key);
      round(g,...key,7,over?'#fff2d6':'#382c2bda','#e6bf80a0');
      word(g,sail>50?'航图 O':'航图',key[0]+key[2]/2,mid+.35,sail>50?14:12.5,over?ink:milk,600,'center',key[2]-7);
      m.controls.push([...key,'sail']);
    }
    const pct=ctrlX-sail-13;
    if(w>850)word(g,Math.round(m.z*100)+'%',pct,mid,12,'#ffeeda',600,'right');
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
  function index(g,m,x,y,w,h,stops,fp,overlay,id,guide){
    if(overlay){
      m.overlay=[x,y,w,h];
      g.save();g.shadowColor='#3320224f';g.shadowBlur=12;g.shadowOffsetY=3;round(g,x,y,w,h,7,'#f8ebd0');g.restore();
    }
    if(id==='metro'&&h>=130){const th=h>245?34:25;stops=leaves(g,m,x,y,w,th,stops,fp);y+=th;h-=th;}
    const home=!id,hollow=home&&m.lv===0,low=h<242;
    const part=p=>p.hut?'附室':(p.kind==='lift'||p.kind==='stair'||p.kind==='gate'||p.kind==='berth'||p.kind==='tide'||p.kind==='water'||p.room==='hall')?'通行':p.room?(m.lv===1?'日用':'起居'):'户外';
    const titleH=low?25:38,pad=low?4:9;
    const minSize=h>380?35:h>315&&home?32:h>315?35:26;
    const fits=Math.floor((h-titleH-pad)/minSize);
    const capacity=stops.length>fits?Math.max(1,Math.floor((h-titleH-pad-31)/minSize)):Math.max(1,fits);
    const pages=Math.max(1,Math.ceil(stops.length/capacity));
    const pagesize=home&&pages>1&&stops.length%capacity===1?Math.ceil(stops.length/pages):capacity;
    m.page=clamp(m.page||0,0,pages-1);m.pages=pages;
    const rows=stops.slice(m.page*pagesize,(m.page+1)*pagesize);
    const rowH=Math.min(49,(h-titleH-pad-(pages>1?31:0))/Math.max(1,rows.length));
    const top=y+titleH;
    round(g,x,y,w,h,5,'#f9edcf83','#ac8a5f',.9);
    const groups=home?[...new Set(rows.map(part))]:[];
    const heading=groups.length===1?groups[0]+' · 步行':groups.length===2?groups.join('与'):'步行前往';
    word(g,hollow?'沿谷步行':heading,x+13,y+titleH/2+1,low?11:13,ink,700);
    if(stops.length){
      word(g,(m.page*pagesize+1)+' – '+(m.page*pagesize+rows.length)+'  /  '+stops.length,x+w-11,y+titleH/2+1,10,'#817559',600,'right');
    }
    for(let i=0;i<rows.length;i++){
      const p=rows[i],mx=x+6,my=top+i*rowH,rh=rowH-1.5,box=[mx,my,w-12,rh],hot=inside(fp,box);
      const k=pinKind(p),active=hot||p===fp.beacon||p.current;
      if(home&&!hollow&&i&&part(rows[i-1])!==part(p)){
        const yy=my-.75;
        line(g,[[mx+3,yy],[mx+box[2]-3,yy]],'#ab7f548c',.91);
        dot(g,mx+16,yy,1.75,'#a66a40');
      }
      const ry=my+rh/2,rx=mx+Math.min(23,rowH*.5+1);
      if(hot)m.hover=p;
      round(g,...box,8,active?lakeInk:i%2?'#edd9b440':'#ad703820');
      const radius=Math.min(p.animal?16.2:11.2,rh*.405);
      if(p.site&&!p.site.field&&p.site.kind!=='plot'&&P.CHART?.icon){
        P.CHART.icon(g,p.site.kind,rx,ry,radius*1.81,active?milk:p.off?'#798679':'#a35d36');
      }else medallion(g,k,rx,ry,radius,p.picture,p.off,p);
      const start=rx+Math.min(23,rowH*.53);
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
      const end=mx+box[2]-(w<190?9:22);
      const name=p.wing?p.wing+' › '+p.t.replace(/^.+?的/,''):p.t;
      word(g,name,start,ry+.6,w<175?11:rowH<33?12:13,active?milk:ink,600,'left',end-start-40);
      word(g,dist,end,ry+.5,10.8,active?'#ffdfaa':'#764f3d',500,'right',35);
      if(w>=190)mark(g,'right',end+10,ry,14,active?'#f1d793':'#8d7550',2);
      m.links.push({x:mx,y:my,w:box[2],h:rh,p,walk});
    }
    if(pages>1){
      const cy=y+h-20;
      word(g,(m.page+1)+' / '+pages,x+w/2,cy,12,lakeInk,600,'center');
      for(const [k,mid,icon]of [['prev',x+28,'left'],['next',x+w-28,'right']]){
        const box=[mid-19,cy-12,38,24];m.controls.push([...box,k]);
        round(g,...box,7,inside(fp,box)?'#e6d5aa':'#e6d2a9');mark(g,icon,mid,cy,17,ink,2);
      }
    }
  }
  function legendText(p){
    if(p.site)return p.site.nm+' · '+(p.site.field?P.FIELDWORK.action(p.site):P.COUNTRY.action(p.site).text);
    // 商铺 sign 是三维木牌的安装位置，只有 inscription 是门楣原文。
    const name=p.address?.inscription||p.address?.sign;
    return typeof name==='string'&&name?p.t+' · '+name:p.t;
  }
  function panel(g,m,x0,y0,w,h,o){
    h-=P.ui?.mapNoticeInset?.(x0,y0,w,h)||0;
    const {id,fp,stops,title,kicker,drawMap,here,tip,guide}=o;
    const pad=w<420||h<310?5:w<810?12:19;
    const bw=Math.max(212,Math.min(w-2*pad,1192)),bh=Math.max(160,Math.min(h-2*pad,813));
    const x=Math.round(x0+(w-bw)/2),y=Math.round(y0+(h-bh)/2);
    const tiny=bh<344,compact=bw<644||tiny,hollow=!id&&m.lv===0;
    const headerH=tiny?41:compact?55:69;
    const toolsH=tiny&&id?(id==='metro'&&bh>=224?24:0):tiny?30:compact?38:45;
    const footH=tiny?(!id&&bh>=237?23:5):compact?27:37;
    const gap=compact?9:14,sh=bh-headerH-toolsH-footH;
    const left=x+gap,top=y+headerH+toolsH;
    // 港镇目录展开后，要么完整翻到目录页，要么给旁边的地名留出独立的图幅。
    const bookable=id==='metro'||!id;
    const split=m.z===1&&(!compact||bookable&&m.open&&bw>=506);
    const iw=compact?Math.min(bookable&&!split?bw:218,bw-2*gap):clamp(Math.floor(bw*.228),193,250);
    const mapX=left+(split?iw+gap:0),mapW=x+bw-gap-mapX;
    g.save();g.lineJoin='round';g.lineCap='round';
    g.fillStyle='#23212c80';g.fillRect(x0,y0,w,h);
    folio(g,x,y,bw,bh);
    header(g,x,y,bw,headerH,id,fp,title,kicker,m,compact);
    m.hover=null;m.overlay=null;m.frame=[x,y,bw,bh];
    const yMid=y+headerH+toolsH/2;
    if(!id){
      const tabH=Math.min(28,toolsH-6),tw=Math.min(90,(bw-gap*2-12)/4);
      for(const [i,lv] of [1,2,3,0].entries()){
        const a=left+i*(tw+4),box=[a,yMid-tabH/2,tw,tabH];
        const active=m.lv===lv;
        m.tabs.push([...box,lv]);
        round(g,...box,8,active?lakeInk:inside(fp,box)?'#dcc298':'#e4cfa6');
        word(g,P.FORT.NAME[lv],a+tw*.5,yMid+.5,tw<66?10.5:12,active?milk:ink,600,'center',tw-(here===lv?18:6));
        if(here===lv)dot(g,a+tw-7,yMid,2.57,active?'#fdd28d':'#bf672c');
      }
    }else if(toolsH&&id!=='metro'){
      mark(g,id==='brook'?'fish':D.B[id]?.country?'site':'compass',left+12,yMid,18,lakeInk,1.87);
      word(g,tip,left+29,yMid+.5,compact?11:12,lakeInk,580,'left',bw-2*gap-30);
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
          if(id==='metro'&&i===townKey[0]&&i!=='fish')dot(g,ax,cy,5.3,portInk(i),milk,1.3);
          else mark(g,i,ax,cy,16,i==='me'?'#b46029':tones[i]||lakeInk,2);
          word(g,l,ax+12,cy+.5,11,'#56382b',570);ax+=l.length*12+35;
        }
      }
      const hint=hollow?'点选步行至隘口或小屋':'点选步行';
      const keys=compact?(m.z>1?'拖动平移   滚轮缩放':'目录选点   滚轮缩放'):(m.z>1?'拖动平移   ·   滚轮缩放   ·   点击准星复位':hint+'   ·   滚轮缩放');
      word(g,compact&&bw<=600&&way?where:keys+'   ·   Tab 收起',x+bw-gap-3,cy+.4,compact?10.5:11,'#50372f',550,'right',bw-(compact?23:240));
    }
    if(r&&way&&!m.overlay)walkingLine(g,r,fp,m.lv,way);
    // 用地图上沿的说明行读门牌。窄屏也不会让名字盖住街巷、分册和相邻地标。
    const titleStrip=id==='metro'&&toolsH;
    if(titleStrip){
      const k=target?portMark(target,pinKind(target)):'compass';
      const guide=compact&&!m.open&&m.z===1?(dockShelves[m.shelf]||dockShelves.fair)+'  ·  点图记步行，展开目录可换页':tip;
      mark(g,k,left+12,yMid,18,lakeInk,1.87);
      word(g,target?legendText(target):guide,left+29,yMid+.5,12,target?ink:lakeInk,580,'left',bw-2*gap-30);
    }
    if(r&&target&&!m.overlay){
      const a=r.X(target.u),b=r.Y(target.v);
      g.save();g.beginPath();g.rect(r.x,r.y,r.w,r.h);g.clip();
      const radius=id==='metro'?clamp(6+r.s*1.72,9.7,16.7):16.7;
      const tag=way&&r.labels?.find(l=>l.p.t===target.t);
      if(tag){
        round(g,tag.x-2,tag.y-2,tag.w+4,tag.h+4,5.6,null,'#fff6de',4);
        round(g,tag.x-2,tag.y-2,tag.w+4,tag.h+4,5.6,null,'#863e2c',1.95);
      }else{
        dot(g,a,b,radius,null,'#843d28cc',4.5*radius/16.7);dot(g,a,b,radius,null,'#fff6d7',2.4*radius/16.7);
      }
      if(!titleStrip&&!way&&(target.site||target.address?.inscription||target.address?.sign||!m.hover)){
        const t=legendText(target);
        g.font='600 12px "Desktopia Ledger","Microsoft YaHei",sans-serif';
        const tw=Math.min(r.w-14,g.measureText(t).width+22);
        const X=clamp(a,r.x+tw/2+7,r.x+r.w-tw/2-7);
        const ty=clamp(b-51<r.y?b+21:b-49,r.y+4,r.y+r.h-32);
        round(g,X-tw/2,ty,tw,28,9,'#432c2bf6','#e7c6a0');
        word(g,t,X,ty+14,12,milk,600,'center',tw-12);
      }
      g.restore();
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
      const small=r.section&&p.kind!=='gate'&&p.kind!=='berth'&&p.kind!=='tide'&&shelf(p)!==r.section;
      // 同一处既有居民又有店铺时，先挑当前分册的大图标。点正中仍可去小圆点。
      const metric=small?d<4?d+8:Infinity:d;
      if(metric<min){min=metric;target=p;}
    }
    return target;
  }
  P.ATLAS={pinKind,courtyardPaths,shelf,miniSize,prime,paint,warm,area,base,edge,pilot,spiral,border,badge,route,mark,medallion,panel,labelAt,inside,nearest};
})();
