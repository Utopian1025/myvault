// 桌面风景的远景与海面。按 256 格宽的小画布逐行着色，四周留给桌面。
// 所有笔触只在时间段、天气或地区改变时生成。水面采样与海岸使用同一轮廓。
(function () {
  'use strict';
  const PP=window.PP, W=256;
  const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
  const rgba=(h)=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
  function mix(a,b,t) {
    const A=rgba(a),B=rgba(b);
    return '#'+A.map((v,i)=>Math.round(v+clamp(t)*(B[i]-v)).toString(16).padStart(2,'0')).join('');
  }
  // 从切面底边推回山脊线。上缘略偏心，两肩成拱，不把桌面盖成色块。
  function arch(x) {
    const dx=(x-128)/127;
    return Math.round(4+67*(1-Math.sqrt(Math.max(0,1-dx*dx)))+18*dx**4);
  }
  const shelf=(x)=>Math.round(55+Math.sin(x/8)*.85+Math.sin(x/3.2)*.4);
  const cay=(x)=>Math.round(32+16*Math.sqrt(Math.max(0,1-((x-65)/45)**2))+.8*Math.sin(x*.37)+.6*Math.cos(x*.81));
  function seaAt(V,x,y) {
    const a=Math.floor((x+.5)*W/V.cw), b=Math.floor((y+.5)*W/V.cw);
    return b>Math.max(arch(a),cay(a),34)&&b<shelf(a)-1;
  }
  function draw(V,scene,e) {
    const F=e.fx, ph=e.time.phase, night=ph==='night', gold=ph==='dusk', rose=ph==='dawn';
    const cave=V.meta.dark, sea=scene==='sea', polar=scene==='antarctic'||scene==='snow', tropical=['beach','savanna','jungle','desert','sea'].includes(scene);
    const season=e.season || V.season, fall=season==='autumn', bloom=season==='spring', snow=V.snowy;
    const cloud=clamp(Math.round((F.cloud||0)*4)/4),rain=F.rain||F.snow||F.storm;
    const over=rain ? (F.storm ? .82 : .56) : F.fog ? .67 : cloud*.36;
    const lunar=night&&e.holiday?.id!=='midautumn'?Math.round((PP.HORIZON?.moonPhase?.(e)??.5)*28)/28:.5;
    const key=[scene,season,ph,cloud,over,lunar,snow,cave,e.holiday?.id].join('/');
    if(V.backdrop?.key===key)return V.backdrop;
    const cv=document.createElement('canvas'),h=cv.height=Math.max(1,Math.round(V.ch*W/V.cw)),w=cv.width=W;
    const y0=Math.round(V.cam.oy*V.cam.k*w/V.cw);
    const c=cv.getContext('2d'), {rng,NZ,H2}=PP.DIO,seed=[...scene].reduce((s,ch)=>(s*7+ch.charCodeAt(0))%65521,71);
    let R=rng(seed);
    const ink=(x,y,col,ww=1,hh=1)=>{c.fillStyle=col;c.fillRect(Math.round(x),Math.round(y),Math.round(ww),Math.round(hh));};
    const spot=(x,y,a,b,col)=>{
      for(let j=-Math.floor(b);j<=b;j++){const r=Math.floor(a*Math.sqrt(Math.max(0,1-(j/b)**2)));ink(x-r,y+j,col,r*2+1);}
    };
    const shaft=(x,y,x1,y1,col,weight=1)=>{
      const n=Math.ceil(Math.max(Math.abs(x1-x),Math.abs(y1-y)));
      for(let i=0;i<=n;i++){const f=i/(n||1);ink(x+(x1-x)*f,y+(y1-y)*f,col,weight,weight);}
    };
    const fade=(top,bot,a,b,step=2)=>{for(let y=top;y<bot;y+=step)ink(0,y,mix(a,b,(y-top)/(bot-top)),w,Math.min(bot-y,step));};
    // 风景轮廓按像素切，靠近左右地台略伸出，避免下方露缝。
    c.beginPath();
    for(let x=1;x<w-1;x++){
      const a=arch(x),b=y0+Math.abs(x-128)*.5+4;
      if(b>a)c.rect(x,a,1,Math.ceil(b-a));
    }
    c.clip();
    let [zen,horizon,high,base,fog]=night ? ['#252653','#52669a','#6468a1','#3e416e','#6b88b0'] :
      gold ? ['#745b9b','#ffc68b','#ffdb9e','#bb7290','#ea9984'] :
      rose ? ['#849bd7','#ffe7b5','#fff0cf','#d898b1','#eca9a1'] :
      polar||snow ? ['#659ed2','#ffeccd','#fffdf5','#b6d0ed','#b0cfdf'] :
      scene==='desert' ? ['#5cb4cf','#ffe2ae','#ffefd2','#efae87','#e7ac80'] :
      scene==='savanna' ? ['#76bfda','#ffeabe','#fff6d6','#deb394','#eab386'] :
      tropical ? ['#37addb','#f7f7c4','#ffffe1','#92d4dc','#88c9c7'] :
      ['#579ee0','#fff2ca','#fffaeb','#a9cae9','#accdd8'];
    if(over>0){
      zen=mix(zen,night?'#202338':'#506984',over);horizon=mix(horizon,night?'#484564':'#afc3cf',over);
      high=mix(high,night?'#63647c':'#b6cad6',over);base=mix(base,night?'#303752':'#6e829d',over);
      fog=mix(fog,night?'#515472':'#97b4bf',over);
    }
    const mist=F.fog ? .68 : Math.max(0,over-.24)*.36;
    const color=(v,depth=0)=>mix(mix(v,fog,depth+mist*(.36+depth)),night?'#232650':gold?'#b15765':rose?'#e6a1a5':zen,night?.67:gold?.34:rose?.24:over*.35);
    if(cave) {
      // 洞顶石幔、暗河两岸与天窗。发光菌丝分布在潮湿石面上。
      const moss=scene==='undergrove', hue=moss?'#418f84':'#655ea3';
      fade(0,88,'#1c2039',hue);
      for(let j=0;j<3;j++)for(let x=0;x<w;x++){
        const y=Math.round(55+13*j+Math.sin(x*.067+j)*8+NZ(x/18,j,6)*28),
          co=mix(hue,moss?'#142f40':'#302942',.43+j*.22);
        ink(x,y,co,1,120);
        if(H2(x,1,j)>.84)ink(x,y-2-(x%6),co,1,8);
      }
      for(let j=0;j<4;j++){
        const cx=[35,81,151,205][j];
        for(let y=0;y<97;y++) {
          c.globalAlpha=(1-y/97)*.18;
          ink(cx-y*.35,y,moss?'#b3ffd5':'#c7e8ff',5+y*.14);
          ink(cx+9-y*.35,y,'#daffff',2);
        } c.globalAlpha=1;
      }
      for(let x=0;x<w;x++){
        const y=29+Math.cos(x/31)*9+Math.sin(x/7)*4+NZ(x/4,3,3)*5+20*(Math.abs(x-129)/125)**2;
        ink(x,0,moss?'#244653':'#343254',1,y+9);ink(x,0,'#171c33',1,y);
        if(R()<.14) {
          const l=R()*17+3;
          for(let j=0;j<l;j++)ink(x-Math.floor((l-j)/7),y+j,'#171c33',1+Math.round((l-j)/3));
          if(R()<.64) ink(x,y+l,moss?'#7bdcd0':'#abaff1',1,2);
        }
      }
      for(let j=0;j<92;j++) {
        const x=R()*w, y=25+R()*69;
        if(moss && j<21){ const h=R()*12+2;ink(x,y,'#5ea294',1,h);spot(x,y,h*.44,h*.23,'#65c8ac');ink(x,y-1,'#b5f5d8',2);}
        else ink(x,y,j%4?'#7298ad':'#bbf5eb');
      }
    } else {
      const line=sea?33:55, center=sea?162:['forest','jungle','mountain','academy'].includes(scene)?179:82;
      const lightX=center+(rose?-15:gold?18:0);
      const light=.5-.5*Math.cos(lunar*Math.PI*2),beam=(night?light:1)*(1-over*.92);
      function glints(y0,rows){
        if(beam<.11||over>=.52)return;
        // 波光落在日月下方，越近越碎。单独取随机数以免影响后面的岛岸和树。
        const glint=rng(seed+693),tone=night?'#d6edff':rose||gold?'#ffeaa6':'#ffffe2';
        for(let y=0;y<rows;y++){
          const a=1-y/rows;
          for(let i=0;i<3;i++){
            c.globalAlpha=beam*(.22+.54*glint())*(.32+.68*a);
            const x=lightX+(glint()-.5)*(10+1.38*y);
            ink(x,y0+y,tone,1+glint()*(1+5*a));
          }
        }
        c.globalAlpha=1;
      }
      fade(0,line+6,zen,horizon); ink(0,line+6,horizon,w,h);
      if(night && over<.55) for(let j=0;j<88;j++){
        const x=R()*w,y=R()*line;
        ink(x,y,j%4?'#a6c8f5':'#fff8c7');
        if(!(j%14)){ink(x-1,y,'#c8daf2',3);ink(x,y-1,'#c8daf2',1,3);ink(x,y,'#ffffdf');}
      }
      if(night && polar && over<.53) for(let k=0;k<3;k++){
        for(let x=0;x<w;x++){
          const y=29+k*7+8*Math.sin(x*.054+k*.8)+4*Math.sin(x*.12),b=10+5*Math.cos(x*.13);
          for(let j=0;j<b;j+=2){c.globalAlpha=(.45-.76*over)*(1-j/b)*(.69+R()*.31);ink(x,y-j,['#66d7af','#73cfd0','#b299f1'][k],1,2);}
        } c.globalAlpha=1;
      }
      if(over<.52) {
        const sx=lightX,sy=sea?20:gold||rose?36:24,r=night?e.holiday?.id==='midautumn'?10:7:8;
        for(let j=5;j>=1;j--){c.globalAlpha=night?.048*light:.099;spot(sx,sy,r+j*3,r+j*3,night?'#aaaaff':'#fff598');}
        c.globalAlpha=1;
        if(night){
          // 像素月相只在月龄跨档时重画。中秋仍然保留大满月。
          const sign=lunar>.5?-1:1,earth=mix(zen,horizon,.23);
          for(let j=-r;j<=r;j++){
            const span=Math.floor(Math.sqrt(r*r-j*j));
            for(let i=-span;i<=span;i++){
              const exposed=light>.007&&i*sign>=Math.round((1-2*light)*span);
              const maria=(i+3)**2+(j-2)**2<3||(i-2)**2+(j+3)**2<2||i===4&&j===1;
              ink(sx+i,sy+j,exposed?(maria?'#f1e5be':i*i+j*j>(r-1)**2?'#faf0be':'#fffadb'):earth);
            }
          }
        }else{
          spot(sx,sy,r,r,'#fff7b9');spot(sx,sy-1,r-1,r-1,'#fffddb');
        }
      }
      function puff(x,y,a){
        const bulbs=[];for(let i=0;i<7;i++)bulbs.push([x+(i/6-.5)*a,y,a*(.092+R()*.105),1.5+a*(.055+R()*.146)*Math.sin(i*Math.PI/6)]);
        const soft=mix(base,high,.57),rim=mix(high,'#fff9ca',night?.07:.4);
        for(const [dx,dy,A,B] of bulbs)spot(dx,dy,A,B,base);
        for(const [dx,dy,A,B] of bulbs){spot(dx,dy-1,A-.5,B-.6,soft);spot(dx-1,dy-B*.38,A*.85,B*.57,high);if(B>4)ink(dx-2,dy-B,rim,4);}
        ink(x-a*.63,y+1,soft,a*1.25);ink(x-a*.61,y+3,base,a*1.1);
        ink(x-a*.87,y+2,high,a*.19);ink(x+a*.55,y+5,soft,a*.18);
      }
      for(let j=0;j<(night?3:5)+Math.round(over*4);j++){
        R=rng(seed+79+397*j);
        const x=(j*79+seed)%w,y=(sea?24:30)+R()*(sea?4:19),r=(sea?16:22)+R()*22;
        if(Math.abs(x-lightX)>r*.8 || over>.3) puff(x,y,r);
      }
      if(!sea) for(let j=0;j<29;j++){const x=R()*w,y=45+R()*10;ink(x,y,mix(high,horizon,.38),2+R()*13);}
      // 云量、星子和极光消耗的随机数彼此不同。远山、岸线和岛上的树用自己固定的次序。
      R=rng(seed+937);
      if(sea){
        // 横向剖开的海面。左侧背风沙洲是实在的岸，只允许点到露出的水平面。
        fade(33,55,color('#65d1cf'),color('#1d9eb0'));
        for(let j=0;j<130;j++)ink(R()*256,33+R()*22,color(j%2?'#a6f4dc':'#51c9c3'),.7+R()*7);
        glints(33,20);
        for(let x=16;x<=112;x++){
          const end=cay(x);
          if(end<33)continue;
          const top=32-Math.floor(8*Math.exp(-((x-53)**2)/417));
          ink(x,top,color('#c89965'),1,end-top+1);ink(x,top,color('#f2d79f'),1,end-top-1);
          ink(x,top,color('#fff3cb'),1,2);ink(x,end+2,color('#96e4d7'),1,1);ink(x,end+1,color('#dbfff2'));
          if(x<64){ink(x,top-1,color('#627f49'),1,4);if(R()<.3)ink(x,top-2,color('#aec857'),2);}
        }
        for(let i=0;i<17;i++)ink(57+R()*32,35+R()*7,color(i%2?'#f8e8b8':'#d5b179'),2);
        for(let x=0;x<w;x++){
          const y=shelf(x);
          for(let j=y;j<h;j+=3)ink(x,j,mix(night?'#2e8096':'#48b8c3',night?'#172648':'#1b4369',(j-55)/73),1,3);
          ink(x,y,color('#96efe4'));ink(x,y+1,color('#59d6d4'));if(R()<.36)ink(x,y-1,color('#ecfff2'),3);
        }
        for(let j=0;j<24;j++) {
          const x=R()*w, width=1+R()*7;
          for(let y=0;y<71;y+=2) {
            c.globalAlpha=(1-y/71)*.086*(.23+.77*beam);
            ink(x-y*.47,56+y,'#dcffed',width+y*.076,2);
          }
        } c.globalAlpha=1;
        for(let j=0;j<5;j++)for(let i=0;i<8;i++){
          const x=(17+j*71+i*6)%w,y=65+(j*17+i*3)%26;
          ink(x,y,'#34859d',3,1);ink(x-1,y-1,'#34859d');
        }
        for(let x=0;x<w;x++){
          const y=108+Math.round(Math.sin(x*.057)*15+NZ(x/14,3,9)*8);
          ink(x,y,'#296f85',1,72);
          if(R()>.84)shaft(x,y,x+R()*7-4,y-R()*13,'#296f85',2);
        }
      } else {
        // 远山分脊线、岩壁阴影、积雪和缓坡，同一个地区的山形四季不变。
        const mountain=scene==='mountain'||polar, coast=scene==='beach'||scene==='antarctic', sand=scene==='desert', plain=scene==='meadow'||scene==='farm'||scene==='savanna';
        const ridges=mountain?[[34,67,26],[76,45,39],[119,58,26],[157,39,49],[187,66,26],[220,60,22]]:
          sand?[[34,70,33],[73,61,26],[119,55,28],[151,76,29],[192,55,36],[232,74,40]]:
          plain?[[16,89,54],[90,59,65],[159,56,63],[212,71,52]]:[[27,74,46],[54,58,46],[122,48,39],[151,69,52],[205,51,41],[231,62,44]];
        for(const [cx,cy,hx] of ridges){
          const x0=Math.round(cx+6*(R()-.5)),alt=Math.round(cy+7*(R()-.5)),step=mountain?1.04:plain?.44:.80;
          const shade=color(sand?'#b27665':mountain?'#627fa7':'#548ca5',.35);
          const sun=color(sand?'#eaa878':mountain?'#90adbf':'#78a7b3',.36);
          for(let i=-hx;i<hx;i++) {
            const x=x0+i,k=Math.abs(i/hx),ix=i+R()*.8;
            const zz=(NZ(x/9,seed,6)-.5)*(plain?4:10)+NZ(x/3,2,1)*2;
            let y=Math.round(alt+step*(plain?k*k*hx:Math.abs(ix))+zz);
            if(sand)y=Math.floor((y+2*Math.sin(i*.5))/4)*4;
            ink(x,y,shade,1,109);
            const lit=i+(lightX>x?1:-1)*(R()-.5)*2;
            const d=Math.round(Math.max(0,Math.min(51,(lightX>x?lit:-lit)*.68+9+zz)));
            if(d>0)ink(x,y,sun,1,d);
            if(sand){ink(x,y,color('#fbd197',.19),1,2);if(x%11<2)ink(x,y+4,shade,1,6);}
            else if(mountain||snow){
              const cap=Math.floor((polar?22:mountain?14:7)-Math.abs(i)*.4+Math.sin(i*1.2)*2);
              if(cap>0){ink(x,y,color(lit>0?'#eaf7f8':'#c6daea',.22),1,cap);if(i%4===2)ink(x,y+cap,color('#c4d8e9',.26),1,3);}
            }
          }
        }
        let hills=sand?['#ecaf71','#fae1a9']:polar?['#84accc','#e3f4f6']:snow?['#718ea3','#d4e2ef']:
          scene==='savanna'?['#a69556','#dfc17a']:fall&&!tropical?['#b27c48','#e4ab65']:tropical?['#388c81','#60af78']:['#44877b',bloom?'#a9c563':'#79ba76'];
        if(coast||scene==='lake'){
          fade(71,170,color(polar?'#9fcfd9':'#77cbd4'),color(polar?'#478dae':'#449cba'));
          for(let j=0;j<123;j++){
            const x=R()*w,y=72+R()*49;
            ink(x,y,color(beam>.4&&Math.abs(x-lightX)<21?'#faf6c3':'#accece'),1+R()*11);
          }
          glints(71,24);
          for(let j=0;j<5;j++){
            const x=(7+83*j)%w,y=75+11*(j%3);
            for(let k=-17;k<17;k++){
              const d=Math.max(0,Math.round(Math.sin(Math.PI*(k+17)/34)*(j+5)+R()*2));
              if(!d)continue;
              if(d<1)continue;
              ink(x+k,y-d,color(hills[0],.2),1,d);ink(x+k,y-d,color(hills[1],.14),1,Math.min(d,2));
            }
            ink(x-18,y,color('#e4f7ea'),36);
          }
        }
        if(!coast)for(let layer=0;layer<2;layer++) {
          for(let x=0;x<w;x++) {
            const y=75+layer*22+Math.round(Math.sin(x*.049+seed+layer*.9)*8+Math.cos(x*.019+1)*7+NZ(x/17,seed,3)*14);
            if(scene==='lake'&&layer===0)continue;
            const deep=color(hills[0],layer?.14:.3), top=color(hills[1],layer?.17:.42);
            ink(x,y,deep,1,120);ink(x,y,top,1,(sand||plain?10:3)+Math.sin(x/14)*2);
            if(sand){if(layer)ink(x,y+6,color('#ecd198'),1,2);continue;}
            if(scene==='savanna'&&x%41===2){
              const z=color('#636549',.24);shaft(x,y,x+2,y-11,z,2);shaft(x+1,y-4,x-5,y-10,z);
              spot(x,y-11,10,2,z);spot(x-5,y-12,4,2,z);
            }else if(plain){
              if(R()<.035){spot(x,y-1,3,5,deep);spot(x+1,y-3,2,3,top);}
              else if(R()<.18)ink(x,y+5,deep,1,3);
            }else if(R()<.16) {
              const bh=Math.floor(R()*9)+5;
              if(scene==='jungle'||scene==='farm'||scene==='lake'){
                ink(x,y-bh,deep,2,bh+3);
                spot(x,y-bh,4,4,deep); spot(x-1,y-bh-2,3,2,top);
              }else{
                for(let p=0;p<bh;p++) {
                  const span=Math.floor(p*.25);
                  ink(x-span,y-bh+p,deep,1+2*span);if(!p||!(p%3))ink(x-span,y-bh+p,top,span+1);
                }
              }
            }
          }
        }
        if(!night&&over<.4&&!polar)for(let i=0;i<3;i++){
          const x=lightX===82?146+i*8:68+i*7,y=25+(i%2)*5;
          ink(x-2,y,color('#486577',.1),2);ink(x,y+1,color('#486577',.1));ink(x+1,y,color('#486577',.1),2);
        }
      }
    }
    V.backdrop={cv,key};
    return V.backdrop;
  }
  PP.DIORAMA_SKY={draw,seaAt};
})();
