// 桌面风景的远景。小画布上的山坡、河谷、石壁和城镇按地区分别构图。
// 只在地区、时段或天气变化时绘制地貌。动的部分只记坐标，不逐帧重画山城。
(function () {
  'use strict';
  const PP=window.PP, W=256;
  const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
  function mix(a,b,t) {
    t=clamp(t);
    const p=parseInt(a.slice(1),16),q=parseInt(b.slice(1),16);
    const chan=k=>Math.round(((p>>k)&255)*(1-t)+((q>>k)&255)*t);
    return '#'+(0x1000000+(chan(16)<<16)+(chan(8)<<8)+chan(0)).toString(16).slice(1);
  }
  // 山城天际线以外保持透明，海面的点选也沿同一条岸线。
  function arch(x){
    const d=(x-128)/127;
    return Math.round(4+67*(1-Math.sqrt(Math.max(0,1-d*d)))+18*d**4);
  }
  const shelf=x=>Math.round(55+Math.sin(x/8)*.85+Math.sin(x/3.2)*.4);
  const cay=x=>Math.round(32+16*Math.sqrt(Math.max(0,1-((x-65)/45)**2))+.8*Math.sin(x*.37)+.6*Math.cos(x*.81));
  function seaAt(V,x,y) {
    const a=Math.floor((x+.5)*W/V.cw), b=Math.floor((y+.5)*W/V.cw);
    return b>Math.max(arch(a),cay(a),34)&&b<shelf(a)-1;
  }
  const SUN={
    academy:[165,28,9],forest:[180,23,8],farm:[114,29,7],jungle:[167,27,9],
    meadow:[87,23,8],mountain:[179,27,7],desert:[94,31,12],savanna:[164,31,12],
    lake:[90,22,8],beach:[102,29,10],antarctic:[84,29,7],snow:[119,21,7],sea:[164,21,7]
  };
  // 单独保留昼夜天光的色温，远处低对比，日落时云底有一层暖光。
  function draw(V,scene,e) {
    const F=e.fx,ph=e.time.phase,night=ph==='night',dusk=ph==='dusk',dawn=ph==='dawn',low=dawn||dusk;
    const cave=V.meta.inside?scene==='cave'||scene==='undergrove':V.meta.dark,sea=scene==='sea',polar=scene==='antarctic'||scene==='snow',tropical=['beach','savanna','jungle','desert','sea'].includes(scene);
    const season=e.season || V.season,fall=season==='autumn',bloom=season==='spring',snow=V.meta.inside?(polar||season==='winter'&&!tropical):V.snowy;
    const cloud=clamp(Math.round((F.cloud||0)*4)/4),rain=F.rain||F.snow||F.storm;
    const over=rain?(F.storm?.82:.56):F.fog?.67:cloud*.36;
    const lunar=night&&e.holiday?.id!=='midautumn'?Math.round((PP.HORIZON?.moonPhase?.(e)??.5)*28)/28:.5;
    const skyState=PP.HORIZON?.paperLight?.(e,scene);
    const key=[scene,season,ph,cloud,over,lunar,snow,cave,e.holiday?.id,skyState?.sky,skyState?.haze].join('/');
    if(V.backdrop?.key===key)return V.backdrop;
    const cv=document.createElement('canvas'),h=cv.height=Math.max(1,Math.round(V.ch*W/V.cw)),w=cv.width=W;
    const y0=Math.round(V.cam.oy*V.cam.k*w/V.cw);
    const c=cv.getContext('2d'),{rng,NZ,H2}=PP.DIO,seed=[...scene].reduce((s,ch)=>(s*7+ch.charCodeAt(0))%65521,71);
    const tracks=[],R=rng(seed+471),track=(kind,x,y,params={})=>tracks.push({kind,x:Math.round(x),y:Math.round(y),...params});
    const ink=(x,y,col,ww=1,hh=1)=>{c.fillStyle=col;c.fillRect(Math.round(x),Math.round(y),Math.round(ww),Math.round(hh));};
    const spot=(x,y,a,b,col)=>{
      for(let j=-Math.floor(b);j<=b;j++){const r=Math.floor(a*Math.sqrt(Math.max(0,1-(j/b)**2)));ink(x-r,y+j,col,r*2+1);}
    };
    const shaft=(x,y,x1,y1,col,weight=1)=>{
      const n=Math.ceil(Math.max(Math.abs(x1-x),Math.abs(y1-y)));
      for(let i=0;i<=n;i++){const f=i/(n||1);ink(x+(x1-x)*f,y+(y1-y)*f,col,weight,weight);}
    };
    const fade=(top,bot,a,b)=>{for(let y=top;y<bot;y++)ink(0,y,mix(a,b,(y-top)/(bot-top)),w);};
    c.beginPath();
    for(let x=1;x<w-1;x++){
      const a=arch(x),b=y0+Math.abs(x-128)*.5+5;
      if(b>a)c.rect(x,a,1,Math.ceil(b-a));
    }
    c.clip();
    // 云层始终用独立的随机序列，阴晴转换和星星开关不会挪动屋子及山脊。
    let [zen,mid,horizon,high,base,fog]=night?['#20233d','#3d4d71','#96889d','#616898','#404760','#6e819e']:
      dusk?['#735f83','#d18c80','#f4d7aa','#f3ddb6','#a06e76','#dba48f']:
      dawn?['#8792b8','#e4b9b4','#f1e0be','#f7ebd9','#b18d9b','#d7aba1']:
      polar||snow?['#668ca9','#b1cbd8','#e9e2cf','#f2eee4','#9cacbf','#b6c8d3']:
      scene==='desert'?['#78a4af','#e5c6a1','#ecd3b2','#f1e3cb','#c59c84','#d7b393']:
      scene==='savanna'?['#81a4b7','#ead8ad','#e6c29c','#f2e5c7','#b99179','#d6af8c']:
      tropical?['#578da7','#a6cecf','#ece8c9','#f6efd7','#89adbc','#a4c6c0']:
      ['#5d85aa','#a6c6d6','#eae2c9','#f8f1df','#96aec3','#b4c8c9'];
    if(over>0){
      zen=mix(zen,night?'#171c35':'#465d78',over);mid=mix(mid,night?'#303457':'#859faf',over);
      horizon=mix(horizon,night?'#484564':'#bfd0dc',over);
      high=mix(high,night?'#63647c':'#c2d4de',over);base=mix(base,night?'#303752':'#647990',over);
      fog=mix(fog,night?'#515472':'#97b4bf',over);
    }
    if(skyState&&!cave&&!sea){
      const air=skyState;
      zen=mix(zen,air.sky,.822);mid=mix(mid,air.mid,.826);
      horizon=mix(horizon,air.haze,.788);fog=mix(fog,air.haze,.535);
      high=mix(high,air.haze,.421+.153*air.night);
      base=mix(base,air.mid,.397);
    }
    const mist=F.fog?.65:Math.max(0,over-.24)*.36;
    const color=(v,depth=0)=>mix(mix(v,fog,depth+mist*(.36+depth)),night?'#202844':dusk?'#8e5d69':dawn?'#b79195':zen,night?.66:dusk?.39:dawn?.28:over*.39);
    const [cx,cy,cr]=SUN[scene]||[107,27,8];
    const sx=cx+(dawn?-12:dusk?11:0),sy=cy+(low&&!sea?13:0),r=night?e.holiday?.id==='midautumn'?10:7:cr;
    const moon=.5-.5*Math.cos(lunar*Math.PI*2),beam=(night?moon:1)*(1-over*.92);
    function wick(x,y,col='#ffce78',i=0){
      if(!night&&!dusk&&!cave)return;
      c.globalAlpha=.16;spot(x,y,3,3,col);c.globalAlpha=.42;spot(x,y,1,1,col);c.globalAlpha=1;ink(x,y,col);
      if(i%5===0)track('spark',x,y,{ink:'#fffce1',frequency:.7+H2(x,y,8)});
    }
    function atmosphere(){
      const line=sea?33:68,L=rng(seed+591);
      fade(0,line*.56|0,zen,mid);fade(line*.56|0,line,mid,horizon);ink(0,line,horizon,w,h);
      if(night&&over<.61)for(let i=0;i<88;i++){
        const x=L()*w,y=L()*(line-12);
        if((x-sx)**2+(y-sy)**2<100)continue;
        ink(x,y,i%4?'#86a9e1':'#fff8c7');
        if(i%10===0){ink(x-1,y,'#bfd2ee',3);ink(x,y-1,'#bfd2ee',1,3);ink(x,y,'#ffffe6');track('spark',x,y,{ink:'#eaf4ff',frequency:.4+L()});}
      }
      if(night&&polar&&over<.52)for(let k=0;k<3;k++){
        for(let x=0;x<w;x++){
          const y=34+k*7+9*Math.sin(x*.046+k*.64)+4*Math.sin(x*.12),b=13+6*Math.cos(x*.13);
          for(let j=0;j<b;j+=2){c.globalAlpha=(.53-.87*over)*(1-j/b)*(.59+L()*.41);ink(x,y-j,['#76c6ac','#83bebc','#aba5d5'][k],1,2);}
        }c.globalAlpha=1;
      }
      if(over<.52){
        if(night){
          for(let j=8;j>=1;j--){
            c.globalAlpha=.039*moon;
            spot(sx,sy,r+j*3,r+j*3,'#95baff');
          }
          c.globalAlpha=1;
          const sign=lunar>.5?-1:1,earth=mix(zen,mid,.54);
          for(let j=-r;j<=r;j++){
            const span=Math.floor(Math.sqrt(r*r-j*j));
            for(let i=-span;i<=span;i++){
              const exposed=moon>.007&&i*sign>=Math.round((1-2*moon)*span);
              const maria=(i+3)**2+(j-2)**2<3||(i-2)**2+(j+3)**2<2||i===4&&j===1;
              ink(sx+i,sy+j,exposed?(maria?'#efe3bc':i*i+j*j>(r-1)**2?'#f8edbe':'#fffde5'):earth);
            }
          }
        }else{
          // 不是每个地方都能直视日轮。树海里的光被冠层切成斜束，雪原有两枚淡淡的幻日。
          // 近海的薄云压在逆光的水线上，荒原的沙尘则把落日染成杏色。
          const desert=scene==='desert'||scene==='savanna',leafy=scene==='jungle'||scene==='forest';
          const misty=leafy||scene==='mountain'||scene==='academy'||scene==='farm';
          const coast=scene==='beach'||scene==='lake'||sea;
          const y=sy+(desert?7:coast?3:misty?1:0);
          const heat=low?'#ffd08d':polar?'#eef2ee':coast?'#d5e4d5':leafy?'#e5edce':'#ffe2af';
          for(let j=8;j>=1;j--){
            c.globalAlpha=(desert?.052:misty?.09:.062)*beam;
            const size=r+j*(leafy?5:3);
            spot(sx,y,size*(coast?1.68:1),size*(desert?.79:1),heat);
          }
          if(misty){
            // 斜射光在山谷上方展开。每个光束均有明暗两层，光柱末端会被云和山体遮挡。
            const toward=sx>118?-1:1;
            for(const [offset,span] of [[-10,5.2],[-2,8.4],[5,1.6],[11,2.4]]){
              for(let j=0;j<56;j++){
                c.globalAlpha=(1-j/56)*beam*.31;
                ink(sx+offset+j*(toward*.61+offset*.019),y-5+j,'#f8e7bb',span+j*.08);
              }
            }
          }
          if(polar){
            c.globalAlpha=.27*beam;ink(0,y,'#f5f0ea',w);
            for(const dir of [-1,1]){
              c.globalAlpha=.31*beam;
              spot(sx+dir*22,y,4,1,'#f9eee6');spot(sx+dir*22,y,1,2,'#f9eee6');
            }
            for(let j=0;j<96;j++){
              const a=j*Math.PI/48;c.globalAlpha=.24*beam;
              ink(sx+Math.cos(a)*22,y+Math.sin(a)*22,'#f4e9db');
            }
          }
          const radius=Math.max(2,Math.round(r*(misty?.55:coast?.65:polar?.63:1)));
          c.globalAlpha=beam*(leafy?.26:polar?.67:.93);
          for(let j=-radius;j<=radius;j++){
            const f=(j+radius)/(2*radius),dx=Math.floor(Math.sqrt(radius*radius-j*j));
            ink(sx-dx,y+j,mix('#fff7d5',low||desert?'#f5b777':coast?'#f5dfac':'#eee9bc',f),2*dx+1);
          }
          if(coast||misty||desert){
            const cloud=mix(high,base,coast?.19:.36);
            for(let j=0;j<6;j++){
              const k=H2(j,seed,8),yy=y+radius*.35+(j-2)*(desert?2:1.64);
              c.globalAlpha=(.22+k*.5)*beam;
              ink(sx+(k-.83)*37,yy,cloud,11+k*18);
              if(j%2)ink(sx-11+8*k,yy+.87,'#f7edd4',9+k*18);
            }
            if(coast){
              c.globalAlpha=.6*beam;ink(sx-15,y+1,'#fff3c7',31);
              ink(sx,y-6,'#fff7d4',1,15);
            }
          }
          c.globalAlpha=1;
        }
      }
      // 每座积云有独立的背光面与受光云沿，底部随风拉出薄雾。山头与屋尖之间留白。
      const shade=mix(base,high,.48),rim=mix(high,'#ffedc3',night?.06:.37);
      function cloudBank(x,y,wide,tall,k){
        const rand=rng(seed+571*k),puffs=[];
        for(let i=0;i<9;i++){
          const dx=(i/8-.5)*wide;
          const a=wide*(.073+rand()*.11),b=1+Math.round(tall*(.34+rand()*.62)*Math.sin(i*Math.PI/8));
          const dy=y-rand()*.5*b;
          puffs.push([x+dx,dy,a,b]);
          spot(x+dx,dy,a,b,base);
        }
        for(const [dx,dy,A,B]of puffs){
          spot(dx,dy-1,A*.93,B*.72,shade);
          const s=sx>dx?1:-1;
          spot(dx+s,dy-B*.4,A*.8,B*.55,high);
          if(B>3){spot(dx+s*(A*.43),dy-B*.67,A*.41,B*.32,rim);spot(dx-s,dy+B*.34,A*.67,B*.27,base);}
        }
        ink(x-wide*.55,y+1,shade,wide);ink(x-wide*.5,y+3,shade,wide*.66);
        ink(x-wide*.74,y+2,rim,wide*.19);ink(x+wide*.49,y+5,shade,wide*.23);
      }
      const lean=sx<124?1:-1;
      if(!sea)cloudBank(128+lean*53,39,78,night?11:21,13);
      for(let j=0;j<(sea?2:4)+Math.round(over*5);j++){
        const z=rng(seed+734*j),x=(j*53+seed)%w,b=sea?10+z()*14:22+z()*23;
        if(Math.abs(x-sx)>b*.87||over>.3)cloudBank(x,(sea?26:35)+z()*(sea?5:19),b,(sea?4:8)+z()*4,41+j);
      }
      for(let i=0;i<(sea?8:28);i++){const x=L()*w,y=(sea?28:39)+L()*(sea?4:22);ink(x,y,mix(high,horizon,.35),1+L()*16);}
      if(!sea&&!night&&over<.37&&!polar)track('birds',sx<124?170:77,29,{ink:color('#305870',.24),n:scene==='jungle'?5:3});
    }
    // 远山的剖面按每个地点拟定，留出谷口和建筑的落脚面。二次起伏由固定地形种子给出。
    function profile(pts,rough=0,k=0) {
      const a=new Int16Array(w);let j=1;
      for(let x=0;x<w;x++){
        if(j<pts.length-1&&x>pts[j][0])j++;
        const [x0,y0]=pts[j-1],[x1,y1]=pts[j],u=clamp((x-x0)/(x1-x0));
        const shake=.6*(NZ(x/7,seed+k,11)-.5)+.28*(NZ(x/3,k,8)-.5)+.12*(H2(x,k,42)-.5);
        a[x]=Math.round(y0+(y1-y0)*u+rough*shake);
      }
      return a;
    }
    function ridge(a,d,col,lit,ice=false,sand=false){
      const shade=color(col,d),sun=color(lit,d+.025),edge=color(mix(lit,'#ffefd5',.36),d+.08);
      const capLight=color('#f0eee1',d*.69),capBlue=color('#b4caeb',d*.78),cloud=color('#afc9dc',d+.03);
      for(let x=0;x<w;x++){
        let y=a[x],f=H2(x,y,11);
        if(sand)y=Math.floor(y/3)*3;
        const slope=(a[Math.min(255,x+6)]-a[Math.max(0,x-6)])*(sx>=x?1:-1);
        let band=Math.round(4+slope*.97+NZ(x/8,5,4)*7+f*3);
        ink(x,y,shade,1,126);
        if(band>0)ink(x,y,sun,1,band);
        if(sand){ink(x,y,edge,1,2);if(f>.71)ink(x,y+4,shade,1,4+f*6);continue;}
        if(slope>2&&f>.53)ink(x,y,edge,1,Math.round(f*3));
        if(ice){
          let z=Math.floor((65-y)*.66+NZ(x/5,1,42)*7+f*3-4);
          if(z>0){
            ink(x,y,slope<-1?capBlue:capLight,1,z);
            if(f>.74)ink(x,y+z-1,cloud,1,1+z*.25);
            if(slope>1&&x%3===0)ink(x,y+z+1,edge,1,2);
          }
        }
      }
    }
    function fogbelt(y,a,k){
      if(sea)return;
      const L=rng(seed+k);
      for(let i=0;i<21;i++){
        const x=L()*w,ys=y+Math.round(L()*10),span=9+L()*28;
        c.globalAlpha=(.52+L()*.72)*a;
        ink(x,ys,high,span);ink(x+2,ys-1,fog,span*.76);ink(x-3,ys+1,horizon,span*.43);
      }c.globalAlpha=1;
    }
    // 中远景的树种跟着水土换。丘陵用成群的圆冠，寒带是细叶松，干旱区保留宽阔的伞冠。
    const grove=snow?['#4a7280','#d6e3ec']:scene==='savanna'?['#7b7845','#b2a763']:
      scene==='desert'?['#758051','#aaab6c']:!tropical&&fall?['#976c4e','#cc9c5f']:tropical?['#3d6a64','#76a475']:
      bloom?['#537b6f','#acbf81']:['#487069','#8eae71'];
    const wood=(d,base=grove)=>[color(base[0],d),color(mix(base[0],base[1],.62),d),color(base[1],d)];
    function tree(x,y,s,k,pal){
      const [deep,leaf,sun]=pal;
      ink(x,y-s,deep,1,s+1);
      if(k==='fir'){
        for(let i=0;i<s;i++){
          const a=i%4===1?.13:.24,r=Math.round((i+1)*a);
          ink(x-r,y-s+i,deep,r*2+1);ink(x-r,y-s+i,i%4===2?sun:leaf,r+.6);
        }
      }else if(k==='acacia'){
        shaft(x,y-s*.4,x-s*.45,y-s,deep);shaft(x,y-s*.5,x+s*.5,y-s*.88,deep);
        spot(x,y-s,s*.82,s*.18,deep);spot(x-2,y-s-1,s*.55,s*.16,leaf);spot(x+3,y-s,s*.41,s*.11,sun);
      }else if(k==='palm'){
        for(let i=-2;i<=2;i++){
          shaft(x,y-s,x+i*s*.22,y-s-2,leaf);
          shaft(x+i*s*.22,y-s-2,x+i*s*.31,y-s+1,deep);
        }
        shaft(x,y-s,x-1,y-s-4,sun);
      }else{
        const b=k==='poplar'?.17:.37,r=Math.max(1,s*b);
        spot(x,y-s*.81,r,s*.38,deep);spot(x-1,y-s*.92,r*.81,s*.32,leaf);spot(x-1,y-s*1.09,r*.67,s*.17,sun);
      }
    }
    function hill(arr,pal,{depth=.21,grain=4,pines=0,detail=0}={}){
      const [deep,mid,lit]=wood(depth,pal);
      for(let x=0;x<w;x++){
        const y=arr[x],f=H2(x,seed,27);
        ink(x,y,deep,1,116);
        ink(x,y,mid,1,grain+NZ(x/14,1,8)*grain*2);
        ink(x,y,lit,1,grain*.42+NZ(x/8,2,3)*grain);
        if(detail&&f>.73)ink(x,y+4+f*grain*2,deep,1+f*detail);
      }
      if(!pines)return;
      const palTree=wood(depth+.02);
      for(let x=0;x<w;x++)if(H2(x,8,7)<pines)tree(x,arr[x],4+Math.floor(H2(x,42,22)*11),'fir',palTree);
    }
    // 远处的每一条街都顺着山势下降。石灰墙吃光，屋檐、立柱、长窗各占一格。
    function village(x,y,n,step,palette,style='town',spire=0){
      const [Roof,Stone]=palette,d=.38,roof=color(snow?'#f9ffff':Roof,d),shadow=color('#483c59',d),
        clay=color(mix(Roof,'#ffcb94',.5),d),lime=color(Stone,d),cold=color(mix(Stone,'#515878',.53),d),
        pane=night||dusk?'#ffcc82':shadow;
      const L=rng(seed+Math.round(x*89));
      for(let j=0;j<n;j++){
        const X=x+j*step,Y=Math.round((typeof y==='number'?y:y[X])+L()*2.6);
        if(j!==spire&&j%5===2){
          tree(X,Y,5+Math.floor(L()*5),j%2?'poplar':'oak',wood(.37));
          continue;
        }
        const r=2+Math.floor(L()*3),a=3+Math.floor(L()*5),tower=j===spire;
        const top=Y-a-(tower?6:0);
        ink(X-r,top,shadow,r*2+1,Y-top+1);ink(X-r,top,lime,r+1,Y-top);ink(X+1,top,cold,r,Y-top);
        if(style==='oasis'){
          ink(X-r-1,top-1,clay,r*2+3,2);
          for(let i=-r;i<=r;i+=2)ink(X+i,top-2,lime);
          if(tower){
            spot(X,top-3,r,r,roof);ink(X-1,top-r-3,clay);ink(X,top-r-6,shadow,1,3);
          }
        }else{
          let h0=2+r*.5+(tower?6:0);
          for(let q=0;q<h0;q++){
            const w=Math.floor((h0-q-1)/h0*(r+2));
            ink(X-w,top-q,shadow,w*2+1);ink(X-w,top-q,roof,w*2);
            if(q>1)ink(X-w,top-q,clay,w+(j%5===1?2:0));
          }
          if(tower){
            ink(X,top-Math.ceil(h0)-3,shadow,1,5);
            ink(X+1,top-Math.ceil(h0)-3,color('#9a4650',d),3,2);
            track('flag',X+3,top-Math.ceil(h0)-3,{ink:color('#ffbe74',d)});
          }else if(j%3===0){
            ink(X+r-1,top-4,shadow,1,4);track('smoke',X+r-1,top-5,{ink:color('#fff7e9',.09)});
          }
        }
        ink(X-r-1,top+1,shadow,r*2+3);ink(X-1,top+2,pane,1,tower?3:1);ink(X+1,Y-2,shadow,1,3);
        if(tower||j%3===2)wick(X-1,top+2,'#ffd987',j);
      }
    }
    // 桥体用同一剖面凿出拱券，拱洞内仍可看见树冠、瀑布与雾。
    function viaduct(x,y,n,span,depth=.23){
      const edge=cave?'#636691':color('#ded2ad',depth),stone=cave?'#424367':color('#837782',depth),dark=cave?'#242642':color('#565573',depth);
      for(let j=0;j<n;j++)for(let q=0;q<span;q++){
        const dx=x+j*span+q,d=(q-.5*span)/(.5*span-1.8);
        const tall=Math.abs(d)>=1?96:Math.round(4+(1-Math.sqrt(1-d*d))*span*.74);
        ink(dx,y,dark,1,tall);ink(dx,y+1,stone,1,tall-2);
        if(!q)ink(dx,y-1,edge,1,tall);
        ink(dx,y,edge);if(q%4===1)ink(dx,y-1,stone);
      }
    }
    function waterfall(x,y,b,n,d){
      const shadow=color('#58adb7',d),glow=color('#fffde8',d);
      ink(x-1,y,shadow,b+2,n);
      for(let j=0;j<b;j++){
        const k=H2(j,2,x);
        ink(x+j,y,k>.7?glow:color('#a5d8d6',d),1,n);
        if(k>.4)ink(x+j,y+3+k*8,glow,1,k*9);
      }
      track('fall',x,y,{ink:glow,b,n});
    }
    // 受光水面先倒映天空和岸，再叠近岸的碎光。远处倒影分行错位，保持天际线和岸边物体对齐。
    function inlet(y,deep,rows=87){
      const L=rng(seed+734);
      const crest=color(polar?'#c7e1e9':'#a2ccc2',.19),water=color(deep,.14);
      fade(y,y+rows,crest,water);ink(0,y+rows,water,w,h);
      // 同画布先读后写，采样始终来自静止水线以上。像素画不做平滑插值。
      c.imageSmoothingEnabled=false;
      for(let j=0;j<36;j++){
        c.globalAlpha=(1-j/37)*(.27+.4*L());const off=Math.round(Math.sin(j*.9)*(1+j*.071)+L()*1.9);
        c.drawImage(cv,0,y-1-j,w,1,off,y+j,w,1);
      }
      for(let j=0;j<189;j++){
        const x=L()*w,dy=L()*57;
        c.globalAlpha=.15+L()*.37;
        ink(x,y+dy,j%4?crest:water,1+L()*11);
      }
      if(beam>.09)for(let j=0;j<rows*.84;j++)for(let i=0;i<3;i++){
        c.globalAlpha=beam*(.25+L()*.59)*(1-j/rows);
        ink(sx+(L()-.5)*(5+j*.79),y+j,night?'#cce6ff':'#fff8c9',1+L()*7);
      }
      c.globalAlpha=1;
      track('sparkle',sx,y,{ink:night?'#a2e4ff':'#ffffde',b:beam});
    }
    const fields=snow?['#819eb4','#d9e6e5']:fall?['#996e50','#dbb478']:bloom?['#738959','#b6c389']:['#59755e','#abb37a'];
    const slate=['#4e6a83','#eadfbd'],brick=['#9a5d4b','#e6cba4'];
    const foothill=(pts,base=grove,d=.34,p=.14,rough=7)=>hill(profile(pts,rough,8),base,{depth:d,pines:p,grain:6});
    function openLand(){
      const desert=scene==='desert',savanna=scene==='savanna';
      const alpine=scene==='mountain'||polar;
      const far=profile(alpine?
        [[0,57],[20,60],[44,31],[58,50],[83,55],[114,39],[140,56],[168,45],[188,54],[208,37],[250,73]]:
        tropical?[[0,63],[38,45],[74,57],[105,52],[124,44],[163,60],[175,56],[191,41],[209,43],[231,69]]:
        [[0,62],[24,45],[54,54],[97,44],[140,62],[166,43],[183,55],[205,48],[249,63]],9,11);
      ridge(far,.63,desert?'#cd8e6c':savanna?'#b79e79':'#769cbd',desert?'#dfc39c':'#b3cbd8',alpine||snow,desert);
      fogbelt(55,.22,41);
      const g=wood(.21),f=wood(.15),p=wood(.26);
      if(scene==='academy'){
        ridge(profile([[0,41],[30,47],[63,70],[102,57],[121,64],[148,67],[176,59],[219,46],[259,66]],9,4),.47,'#526c97','#b5c9c7',snow);
        foothill([[0,77],[42,62],[85,71],[112,78],[143,81],[187,58],[216,64],[255,81]],grove,.42,.08);
        const park=profile([[0,88],[41,66],[56,64],[75,68],[110,89],[162,74],[199,70],[227,73],[255,84]],4);
        hill(park,grove,{depth:.29});
        village(35,park,8,6,slate,'town',4);village(186,park,7,6,slate,'town',-1);
        viaduct(0,83,8,13);viaduct(152,85,7,15);
        fogbelt(79,.13,21);
        foothill([[0,106],[24,87],[65,110],[185,112],[235,91],[255,98]],grove,.12,.19);
        for(const x of [20,27,32,223,236,247])tree(x,104,14+Math.round(11*R()),'poplar',f);
      }else if(scene==='farm'||scene==='meadow'){
        const mill=scene==='meadow';
        const yard=profile(mill?
          [[0,69],[39,59],[64,63],[99,79],[165,77],[209,54],[220,55],[248,67]]:
          [[0,72],[35,67],[68,54],[94,66],[130,77],[183,62],[216,58],[251,75]],4);
        hill(yard,grove,{depth:.47,grain:6,pines:.08});
        if(mill){
          viaduct(16,67,5,13,.31);
          village(186,yard,7,6,brick,'town',4);
        }else{
          village(37,yard,12,5,brick,'town',6);
          village(181,yard,8,6,brick,'town',-1);
          viaduct(175,76,6,13);
        }
        fogbelt(66,.13,10);
        const orchard=bloom?wood(.18,['#956c77','#e8c5b9']):p;
        for(let j=0;j<4;j++){
          const ys=profile([[0,73+9*j],[48,78+j*11],[97,82+14*j],[129,73+13*j],[172,71+18*j],[208,74+12*j],[238,79+7*j],[255,76+6*j]],4,j);
          const k=j===0?.37:j===1?.27:j===2?.19:.13;
          const base=j%2?fields:grove;
          hill(ys,base,{depth:k,grain:5,detail:2});
          const lines=wood(k,base);
          for(let x=-3;x<w;x+=j+3){
            const d=Math.floor(x/29)%3;
            const y=ys[Math.max(0,x)];
            if(!mill&&d!==1&&R()<.88)shaft(x,y+1,x+Math.floor((x%28)/7)-2,y+5,lines[0]);
            if(x>2&&R()<(mill?.31:.18))ink(x,y+2+R()*5,j%2?lines[2]:lines[0],1+j);
          }
          for(let q=0;q<7;q++){
            let x=Math.round(12+R()*231);tree(x,ys[x],5+Math.floor(R()*7),j%2?'poplar':'oak',j===3?orchard:wood(k,grove));
          }
        }
        for(const x of mill?[19,23,31,206,225,235]:[34,41,45,49,229,240,246])tree(x,114,13+R()*11,mill?'oak':'poplar',mill?f:orchard);
      }else if(scene==='jungle'||scene==='forest'){
        const wet=scene==='jungle';
        const pal=wet?['#3c6566','#7d9d72']:grove;
        ridge(profile([[0,61],[33,66],[54,40],[64,43],[78,71],[113,59],[166,69],[199,53],[226,41],[255,63]],6),.45,'#335a72','#78ac92',snow);
        foothill([[0,84],[31,69],[55,73],[90,82],[154,67],[221,71],[256,93]],pal,.41,wet?0:.12);
        fogbelt(65,.19,80);
        const cliff=profile(wet?
          [[0,63],[27,58],[43,55],[46,94],[74,86],[84,50],[122,50],[150,95],[189,81],[202,74],[213,65],[237,63],[255,66]]:
          [[0,57],[24,68],[34,69],[53,72],[64,106],[103,79],[133,68],[178,85],[203,65],[234,74],[255,78]],6,9);
        const ramp=wood(.28,wet?['#265669','#548071']:['#34516a','#629089']),leaf=wood(.24,pal);
        for(let x=0;x<w;x++){
          const a=cliff[x],t=R();
          ink(x,a,ramp[0],1,123);ink(x,a+2,ramp[1],1,7+NZ(x/5,8,1)*29);
          ink(x,a,leaf[0],1,2+t*6);ink(x,a,leaf[2],1,2);
          if(t>.61)ink(x,a+4,leaf[1],1,3+R()*18);
          if(R()<.24)tree(x,a,4+Math.round(t*7),wet?'oak':'fir',leaf);
        }
        waterfall(wet?30:43,wet?60:72,wet?4:6,49,.38);
        if(wet){
          waterfall(216,66,8,47,.34);
          for(let i=0;i<47;i++){
            const y=48+Math.sin(Math.PI*i/47)*9-i*.07;
            ink(39+i,y,color('#484d55',.31),1,2);ink(39+i,y-4,ramp[0]);
            if(i%5===0)ink(i+39,y-4,ramp[0],1,5);
          }
          for(const x of [26,31,89,96,202,216,229])tree(x,cliff[x],16+R()*7,'oak',p);
        }else{
          viaduct(0,91,7,12,.28);
          for(const x of [12,21,27,54,58,207,213,234,239])tree(x,cliff[x],10+R()*16,'fir',g);
        }
        fogbelt(92,.22,81);
        foothill([[0,120],[48,104],[103,106],[185,115],[206,103],[234,106],[255,98]],pal,.18,wet?.02:.12);
        if(wet)for(let k=0;k<8;k++){const x=k%2?208+R()*42:9+R()*45;tree(x,123,17+R()*9,'palm',f);}
      }else if(scene==='mountain'||scene==='snow'){
        ridge(profile([[0,52],[25,64],[49,46],[62,50],[75,38],[102,63],[126,47],[168,66],[202,44],[214,50],[225,41],[255,68]],15,31),.32,'#496692','#8eb9cb',true);
        fogbelt(61,.3,57);
        const snowfield=scene==='snow';
        const dale=profile([[0,84],[38,68],[47,74],[92,91],[165,82],[181,86],[217,60],[239,67],[250,71]],5);
        hill(dale,grove,{depth:.33,pines:.26,grain:6});
        if(snowfield){
          village(18,dale,7,6,['#c4764d','#e2be95'],'town',2);
          inlet(85,'#5999b9',40);
          for(let j=0;j<133;j++)ink(R()*w,86+R()*27,color('#efeae0',.36),2+R()*8);
        }else{
          village(201,dale,6,6,slate,'town',3);
          viaduct(3,83,5,15,.23);
          waterfall(27,89,2,24,.3);
        }
        fogbelt(85,.13,36);
        foothill([[0,99],[47,112],[86,125],[168,127],[225,104],[255,96]],grove,.11,.18);
      }else if(scene==='lake'||scene==='beach'||scene==='antarctic'){
        const lake=scene==='lake',y=lake?78:polar?68:72;
        if(polar){
          ridge(profile([[0,48],[34,65],[72,58],[121,58],[175,61],[192,34],[214,54],[226,51],[246,61]],11),.43,'#6692b8','#b6e7ed',true);
          fogbelt(57,.27,78);
          for(let i=0;i<22;i++){
            const x=R()*w,h=2+R()*7;
            ink(x,y-h,color('#91bed5',.29),4+R()*17,h);
            ink(x,y-h,color('#effefa',.24),9);
          }
        }else if(lake){
          const isle=profile([[0,84],[19,73],[41,64],[78,73],[118,84],[169,79],[208,62],[247,65],[255,82]],6);
          hill(isle,grove,{depth:.37,pines:.09});
          village(18,isle,8,7,brick,'town',5);village(208,isle,6,6,slate,'town',-1);
          viaduct(47,y-7,5,12,.33);
        }else{
          const point=profile([[0,41],[24,54],[41,53],[54,70],[87,79],[180,80],[213,52],[240,47],[255,71]],7,6);
          hill(point,grove,{depth:.29,pines:0});
          for(let x=212;x<238;x+=5)tree(x,point[x],5+R()*7,'palm',p);
          village(20,point,6,5,brick,'town',1);
        }
        inlet(y,polar?'#4384a7':lake?'#397282':'#3f8391');
        if(polar)for(let j=0;j<26;j++){
          const x=R()*w,Y=y+4+R()*39,k=R()*11;
          spot(x,Y,k+2,k*.21,color('#407498',.15));spot(x,Y-1,k+1,k*.21,color('#d6f5f5',.14));ink(x-3,Y-2,color('#fefff7',.18),k);
        }
        track('sail',lake?207:38,y+11,{ink:color('#fff6d4',.16),wood:color('#463b54',.21),flag:color('#c1674a',.22),side:lake?-1:1});
        if(lake)for(const x of [0,215]){
          spot(x,104,26,4,color('#519d83',.28));
          for(let i=0;i<5;i++)tree(x+i*5-8,103,3+8*R(),'oak',p);
        }
      }else if(savanna){
        const plain=['#976741','#d2b478'];
        ridge(profile([[0,68],[33,63],[38,57],[72,56],[94,72],[148,63],[180,67],[218,52],[229,54],[249,78]],5),.52,'#986657','#d1ac88',false,true);
        fogbelt(65,.2,6);foothill([[0,82],[51,69],[119,78],[196,79],[227,65],[255,79]],plain,.4,0);
        for(const x of [20,31,64,88,124,190,226,250])tree(x,78,6+Math.round(8*R()),'acacia',p);
        inlet(80,'#b18464',26);
        const grass=profile([[0,85],[28,87],[81,95],[130,87],[178,89],[201,86],[246,94],[255,94]],4);
        hill(grass,plain,{depth:.21,grain:13,detail:3});
        for(const x of [18,207,245])tree(x,grass[x]+8,Math.round(11+13*R()),'acacia',f);
        for(const x of [27,35,43,47,55]){
          let y=grass[x]+5+Math.round(R()*6);
          ink(x,y,g[0],4,2);ink(x+3,y-2,g[0],1,3);ink(x,y+1,g[0],1,3);ink(x+3,y+1,g[0],1,3);
        }
      }else if(desert){
        const ochre=['#b68058','#e2be8a'];
        ridge(profile([[0,57],[36,49],[57,47],[72,62],[99,67],[141,68],[160,42],[184,39],[202,74],[220,67],[255,47]],7),.43,'#ba6555','#dc8e59',false,true);
        const dune=profile([[0,77],[43,64],[61,68],[121,78],[173,72],[205,61],[221,65],[245,78]],3);
        hill(dune,ochre,{depth:.37,grain:15});
        village(187,dune,8,6,['#558f8f','#ecd3b2'],'oasis',3);
        for(let i=0;i<5;i++){const x=175+i*16;tree(x,dune[x]+7,7+Math.round(R()*11),'palm',p);}
        fogbelt(74,.22,36);
        for(let j=0;j<2;j++){
          const contour=profile(j?[[0,102],[23,97],[55,106],[158,112],[211,104],[234,96],[251,93]]:
            [[0,72],[26,84],[61,90],[79,77],[108,81],[161,79],[199,90],[241,77],[255,74]],2,j);
          hill(contour,ochre,{grain:9,depth:j?.23:.32});
        }
      }
      // 最前一组树/低雾填在地台后面两肩，遮住远丘的平直色块。
      const fringe=desert?['#9f7954','#d2a26d']:savanna?['#8a713e','#c59f60']:grove;
      if(!['beach','lake','antarctic'].includes(scene)){
        const hedge=profile([[0,118],[25,129],[72,145],[174,147],[221,130],[245,112],[255,115]],6,29);
        hill(hedge,fringe,{grain:9,detail:3,depth:.09,pines:desert||savanna||scene==='farm'||scene==='meadow'||scene==='jungle'?0:.14});
        const leafy=wood(.085,fringe);
        if(!desert&&!savanna){
          for(const x of [3,8,14,21,26,231,238,247,254]){
            tree(x,hedge[x],8+R()*11,snow||scene==='mountain'?'fir':'oak',leafy);
          }
        }
        fogbelt(105,.07,530);
      }
    }
    function abyss(){
      const moss=scene==='undergrove',hue=moss?'#478a84':'#787ba7',inkStone=moss?'#152e43':'#241d43';
      const spring=moss?'#a7dbca':'#bce9ff',thread=moss?'#5ba190':'#8586bd';
      fade(0,61,'#10233b',hue);fade(61,163,hue,inkStone);ink(0,163,inkStone,w,h);
      // 逆光岩柱一层层沉入薄雾，前层是根须和岩檐，背后仍能看到古桥或地下溪的来处。
      for(let j=0;j<3;j++)for(let x=0;x<w;x++){
        const y=Math.round(51+21*j+Math.sin(x*.067+j)*8+NZ(x/18,j,6)*18);
        const co=mix(hue,inkStone,.29+j*.31);
        ink(x,y,co,1,95);
        if(H2(x,1,j)>.86)ink(x,y-2-(x%6),co,1,9);
      }
      for(const x of [3,31,69,137,203,238]){
        const r=8+Math.round(R()*6);
        for(let i=-r;i<r;i++){
          const q=NZ((i+x)*.5,0,7),col=mix(inkStone,hue,.19+.34*q);
          ink(x+i,0,col,1,67+q*6);
          if(Math.abs(i)>r*.63)ink(x+i,58+q*5,col,1,11);
        }
      }
      if(!moss){
        viaduct(0,69,16,17,.19);
        for(let i=0;i<8;i++)wick(13+i*34,67,'#ffcb7f',i);
        for(const x of [56,103,172,198]){
          ink(x,12,inkStone,1,28);
          for(let j=4;j<=40;j+=3)ink(x-1,j,inkStone,3);
          ink(x-2,40,inkStone,5,7);ink(x-1,41,'#ffc387',3,4);wick(x,43,'#fff5d5');
        }
      }else{
        waterfall(167,31,5,67,.24);
        for(let i=0;i<30;i++){
          const x=Math.round(R()*w),y=37+Math.round(R()*65),r=Math.round(2+R()*6);
          ink(x,y,mix(inkStone,thread,.7),1+r*.24,r*4);
          spot(x,y,r,r*.46,mix(hue,inkStone,.43));spot(x,y-1,r*.87,r*.34,thread);
          ink(x-1,y-2,spring,2);ink(x-r+1,y+1,hue,2*r-1);
        }
      }
      for(const cx of [49,100,173,218])for(let y=0;y<109;y++){
        c.globalAlpha=(1-y/109)*.29;
        ink(cx-y*.33,y,spring,5+y*.14);ink(cx+14-y*.33,y,spring,2);
      }c.globalAlpha=1;
      for(let x=0;x<w;x++){
        const y=23+Math.cos(x/34)*7+Math.sin(x/7)*4+NZ(x/3,3,3)*6+23*(Math.abs(x-129)/125)**2;
        ink(x,0,moss?'#174859':'#35335a',1,y+7);ink(x,0,inkStone,1,y);
        if(R()<.11){
          const b=R()*15+3;
          for(let j=0;j<b;j++){
            const a=x-Math.floor((b-j)/6);
            ink(a,y+j,inkStone,1+Math.round((b-j)/4));
            if(moss&&R()<.35)ink(a+2,y+j,'#217666',2);
          }
          if(R()<.51){ink(x,y+b,spring,1,2);track('dew',x,y+b,{ink:spring});}
        }
      }
      for(let j=0;j<66;j++){
        const x=R()*w,y=29+R()*66;ink(x,y,j%4?thread:spring);if(!(j%8))track('spark',x,y,{ink:spring,frequency:1+R()});
      }
    }
    function lagoon(){
      const sand=color('#f6dec5'),foam=color('#c9e2d1'),lagoon=color('#407786');
      inlet(33,'#4c8d97',22);
      for(let x=16;x<=112;x++){
        const end=cay(x);if(end<33)continue;
        const top=32-Math.floor(8*Math.exp(-((x-53)**2)/417));
        ink(x,top,color('#c59764'),1,end-top+1);ink(x,top,color('#dac198'),1,end-top-1);
        ink(x,top,sand,1,2);ink(x,end+2,color('#90c9bf'));ink(x,end+1,foam);
        if(x<64){ink(x,top-1,color('#627f49'),1,4);if(R()<.3)ink(x,top-2,color('#aec857'),2);}
        if(x%3===0)ink(x,top+3+R()*5,sand,2);
      }
      const g=wood(.13);
      // 岛背浅丘托住椰树与灌木，海水沿礁岸形成两道断续的白浪。
      for(let x=22;x<100;x++){
        const top=31-Math.floor(8*Math.exp(-((x-53)**2)/417)),d=3+Math.sin(x*.73)*1.43;
        if(x>29&&x<79){
          ink(x,top-d+2,g[0],1,d+3);ink(x,top-d+1,g[1],1,1+d*.29);
        }
        const y=cay(x);
        if(x%9>2)ink(x,y+3+Math.cos(x*.28),foam,2);
      }
      for(const x of [43,52,56,63,70,81])tree(x,31,7+R()*7,'palm',g);
      for(let i=0;i<17;i++)ink(57+R()*32,35+R()*7,color(i%2?'#f8e8b8':'#d5b179'),2);
      const deep=[];
      for(let j=0;j<=80;j++)deep[j]=mix(night?'#365b77':'#63a7ad',night?'#192e49':'#33546b',j/80);
      for(let x=0;x<w;x++){
        const y=shelf(x);
        for(let j=y;j<h;j+=3)ink(x,j,deep[clamp(j-55,0,80)],1,3);
        ink(x,y,foam);ink(x,y+1,color('#79bdbf'));if(R()<.36)ink(x,y-1,color('#ecfff2'),3);
      }
      for(let j=0;j<24;j++){
        const x=R()*w,width=1+R()*7;
        for(let y=0;y<71;y+=2){
          c.globalAlpha=(1-y/71)*.106*(.23+.77*beam);
          ink(x-y*.47,56+y,'#dcffed',width+y*.076,2);
        }
      } c.globalAlpha=1;
      for(let j=0;j<5;j++)for(let i=0;i<8;i++){
        const x=(17+j*71+i*6)%w,y=65+(j*17+i*3)%26;
        ink(x,y,lagoon,3);ink(x-1,y-1,lagoon);
      }
      for(let x=0;x<w;x++){
        const y=91+Math.round(Math.sin(x*.057)*9+NZ(x/14,3,9)*12);
        const b=117+Math.round(7*Math.cos(x*.117)+NZ(x/4,7,5)*8);
        const far=night?'#173c5b':'#3e7387',near=night?'#142a4b':'#365b72';
        ink(x,y,far,1,82);ink(x,b,near,1,62);
        if(R()>.76)shaft(x,y,x+R()*7-4,y-R()*13,far,2);
        if(R()>.86){shaft(x,b,x+4,b-8,near,2);shaft(x+2,b-5,x-2,b-10,near,2);}
      }
    }
    if(cave)abyss();
    else {atmosphere();if(sea)lagoon();else openLand();}
    V.backdrop={cv,key,tracks};
    return V.backdrop;
  }
  // 这一层在地台背后、静态远景之前。用逻辑像素定位，无需每帧生成画布或同步读回。
  function drift(ctx,g,bg,t,wind){
    const u=g.W/W,ox=g.x0,oy=g.y0;
    const at=(x,y,col,l=1,h=1)=>{
      x=Math.round(x);y=Math.round(y);
      if(x<1||x+l>=255||y<Math.max(arch(x),arch(x+l)))return;
      const a=Math.round(x*u),b=Math.round(y*u);
      ctx.fillStyle=col;ctx.fillRect(ox+a,oy+b,Math.max(1,Math.round((x+l)*u)-a),Math.max(1,Math.round((y+h)*u)-b));
    };
    for(const q of bg.tracks){
      const {x,y,ink}=q;
      if(q.kind==='birds'){
        const xx=(x+t*(2.6+wind*1.3))%277-10;
        for(let j=0;j<q.n;j++){
          const dx=xx+j*7,dy=y+Math.sin(t*.33+j*.5)*2+Math.abs(j-1)*3,d=Math.round(Math.sin(t*4.2+j));
          at(dx,dy,ink);at(dx-2,dy+d,ink,2);at(dx+1,dy+d,ink,2);
        }
      }else if(q.kind==='smoke'){
        for(let j=0;j<3;j++){
          const p=((t*.23+j/3+x*.23)%1);
          ctx.globalAlpha=(1-p)*.64;
          at(x+p*(4+wind*6)+Math.sin(p*6+t),y-p*11,ink,1+Math.round(p*3),2);
        }
        ctx.globalAlpha=1;
      }else if(q.kind==='flag'){
        at(x,y+Math.round(Math.sin(t*(2+wind*2.5))),ink,2);
      }else if(q.kind==='spark'){
        const k=Math.cos(x+t*q.frequency);
        if(k>.63){ctx.globalAlpha=(k-.63)*2.5;at(x-1,y,ink,3);at(x,y-1,ink,1,3);ctx.globalAlpha=1;}
      }else if(q.kind==='dew'){
        const k=(t*.29+x*.121)%1;
        if(k<.34){ctx.globalAlpha=(1-k/.34)*.83;at(x,y+k*k*320,ink,1,2);ctx.globalAlpha=1;}
      }else if(q.kind==='fall'){
        for(let i=0;i<5;i++)at(x+i%q.b,y+(t*21.7+i*7.83)%(q.n-5),ink,1,4);
      }else if(q.kind==='sparkle'){
        if(q.b<.08)continue;
        for(let j=0;j<14;j++){
          const k=Math.sin(t*1.7+j*13);
          if(k<=0)continue;
          ctx.globalAlpha=q.b*k*.91;at(x+Math.sin(j*97)*12,y+1+((j*7)%17),ink,2+j%5);
        }
        ctx.globalAlpha=1;
      }else if(q.kind==='sail'){
        const dx=Math.round(x+Math.sin(t*.044)*12),dy=y+Math.round(Math.sin(t*1.24)*.59),s=q.side;
        at(dx-6,dy,q.wood,14);at(dx-5,dy+1,q.wood,11);
        at(dx,dy-14,q.wood,1,14);at(dx,dy-14,q.flag,4);
        for(let i=1;i<11;i++){
          const a=Math.ceil(i*.49);
          at(dx+(s>0?1:-a),dy-12+i,ink,a);
          if(i>4)at(dx+(s>0?-a:-1+a),dy-11+i,q.flag,a-1);
        }
        ctx.globalAlpha=.41;
        for(let k=0;k<6;k++)at(dx-5+Math.sin(t*2+k),dy+2+k*2,k%3?ink:q.wood,10-k);
        ctx.globalAlpha=1;
      }
    }
  }
  PP.DIORAMA_SKY={draw,seaAt,drift};
})();
