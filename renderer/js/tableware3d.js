/* 切开的餐点和陶器使用手部渲染的坐标。右手拿起的食物，来自盘内同一份网格。 */
(() => {
  'use strict';
  const PP=window.PP;
  const {sin,cos,max,min,abs,PI}=Math,tau=2*PI;
  // 杯量在游戏端接触时结算，液面与转腕用连续吞咽跟随扣量。头颈和双手只读取这一段位姿。
  function beakerPose(h,ramp){
    const bite=h.state==='bite',t=bite?h.time:0;
    const sip=ramp(.355,.823,t)*(1-ramp(1.053,1.411,t));
    const swallow=bite&&h.contact?ramp(.891,1.052,t):0;
    const angle=h.half?.867+.032*swallow:.294+(.74-.167*swallow)*swallow;
    return {sip,swallow,pitch:.079+(angle-.079)*sip};
  }
  // 提示里的动词和手中拿的器具从同一份食谱读取。
  const recipe={
    carrotsoup:['soup','e68034'],fishsoup:['soup','f1dfbd'],cornsoup:['soup','ebb937'],
    peasoup:['soup','83aa46'],glowstew:['soup','897bb2'],tomatoegg:['salad','da442c'],
    ratatouille:['salad','93423c'],salad:['salad','79b04e'],fruitcup:['fruit','f39162'],
    mash:['mash','eac585'],seagrapebowl:['rice','4a8764'],pickle:['pickle','bdc763'],
    applejuice:['cup','d59543'],grapejuice:['cup','653055'],lavendertea:['cup','ac7d8c'],melonslush:['cup','ec5c4b'],
    berrycake:['cake','dc5140'],pumpkinpie:['cake','dd8534'],pancake:['cake','ce8837'],
    blueberryjam:['cake','473f77'],flowerjelly:['jelly','d87685'],grilledfish:['fillet','dca059'],
    milkbread:['roll','db8b37'],onigiri:['riceball','f5dbae']
  };
  PP.TABLEWARE=({Shape,loft,line,oval,tube,ring,clay,rgb,rotation,frame,orient,pt,child,cross,unit,add,mix,ramp,steel,origin})=>{
    const [cream,pottery,indigo,green,honey,gold,oak,walnut,iron,red,leaf,pea,bark,fish,amber,white,corn]=
      'fff2ca e1c392 234455 267578 b87439 e7bb67 a7633c 643b32 665a4a d3462c 669943 b0c850 58322c f6cca5 e58738 fff5dc f7c336'.split(' ').map(rgb);
    // 只缓存最近吃的几样，桌宠常驻时不把所有菜色的高精度模型留在内存。
    const forms=new Map();
    const model=(id,build)=>{
      if(forms.has(id))return forms.get(id);
      const s=new Shape();build(s);
      if(forms.size>=14)forms.delete(forms.keys().next().value);
      const m=s.done();forms.set(id,m);return m;
    };
    const scatter=(n,fn,seed=0)=>{
      for(let j=0;j<n;j++){
        const a=2.39996323*j+seed;
        fn(cos(a)*Math.sqrt((j+.387)/n),sin(a)*Math.sqrt((j+.387)/n),j,a);
      }
    };
    const dot=(s,p,r,c)=>oval(s,p,[r,r,r],c,0,7,4);
    function laurel(s,p,k,a=0){
      for(const d of [-1,1]){
        const x=.075*k*cos(a)*d,z=.05*k*sin(a);
        oval(s,add(p,[x,.016*k,z]),[.114*k,.023*k,.052*k],d>0?pea:leaf,0,8,4,.32*d,.3*d);
        line(s,add(p,[.002,.008*k,0]),add(p,[x*1.771,.071*k,z*1.15]),.007*k,leaf,0,4);
      }
    }
    // 陶碗内曲线同时交给车削、定量和盛汤。外壁、圈足与掌面的关系独立于碗内深浅。
    const brothShape=[[0,-.278],[.315,-.239],[.473,-.179],[.596,-.099],[.673,-.012],[.715,.049],[.748,.075],[.763,.109]];
    const soupGlaze=brothShape.slice().reverse().map(([r,y])=>[y,r]);
    function ceramic(s,deep){
      const z=deep?.118:.018;
      const foot=deep?-.474:-.266;
      loft(s,[[foot,0],[foot,.281],[foot+.015,.32],[foot+.062,.32],[foot+.078,.305],
        [foot+.112,.411],[-.154,.692],[z-.091,.78],[z-.035,.818],[z,.833],[z+.022,.819],
        [z+.031,.785],...(deep?soupGlaze:[[z-.009,.763],[z-.043,.748],[z-.065,.717],[z-.091,.682],[z-.109,.65],[z-.126,.512],[z-.131,0]])],
        40,(p,a,i,j)=>{
          if(i<3)return clay.bisque;
          if(i===3)return clay.iron;
          if(i===8||i===14)return clay.wash(clay.cobalt,clay.ash,a,i,.71);
          // 外侧收在釉面，手掌可以紧贴器腹。八笔细长的草叶沿杯缘起落，浅色短笔接深色叶梢。
          const under=i<8;
          const body=under?clay.wash(clay.ink,clay.celadon,a,i,.95):
            clay.wash(clay.white,clay.ash,a,i,i===11?.75:.34);
          if(i!==6&&i!==7&&i!==12&&i!==13)return body;
          const wave=(j+(i===6||i===13?1:0))%5;
          const brush=wave===1?.95:wave===2?.367:wave===3?.096:0;
          return mix(body,under?clay.ash:clay.cobalt,brush*(under?.61:.73)*(.912+.062*cos(a*3)));
        });
    }
    const basin=[[-.385,.263],[-.276,.371],[.391,.423],[.5,.414]];
    function goblet(s){
      loft(s,[[-.62,0],[-.62,.293],[-.579,.351],[-.534,.318],[-.493,.312],[-.427,.375],
        [-.289,.427],[.311,.471],[.426,.463],[.463,.486],[.497,.474],
        ...basin.slice().reverse(),[-.387,0]],32,(p,a,i)=>
          i<=2?clay.bisque:i===3?clay.iron:i===7?clay.wash(clay.cobalt,clay.sage,a,i,.82):
          i<6?clay.ink:clay.wash(clay.white,i===9?clay.sage:clay.ash,a,i,.86));
      // 夹持段保持同一根斜轴。拇指和小指之外才回弯，耳根两头平顺压入胎体。
      for(const d of [-1,1])tube(s,[[d*.443,.344,0],[d*.537,.357,0],[d*.661,.343,0],
        [d*.746,.309,0],[d*.772,.26,0],[d*.764,.232,0],[d*.732,.02,0],
        [d*.696,-.2185,0],[d*.686,-.26,0],[d*.649,-.293,0],[d*.558,-.314,0],[d*.397,-.298,0]],
        .057,(i,j,b)=>clay.wash(clay.ash,clay.white,b,i,.8),0,10);
      for(let i=0;i<12;i++){
        const a=i*tau/12;
        const v=(l,y,t)=>[l*cos(t),y,l*sin(t)];
        tube(s,[v(.441,-.201,a-.173),v(.454,.051,a+.148),v(.465,.241,a)],.014,clay.ash,0,5);
        dot(s,v(.441,-.111,a-.082),.023,clay.cobalt);
      }
    }
    // 一只双耳陶盏里，果肉、花瓣和液面都与内壁共用真实的截面。先按分层圆截面积
    // 估计体积，再用三十二边内壁和世界水平面相交。固定倾角整份/半份可复用。
    let walls,sections,capacity;
    function filled(level,tilt){
      let sum=0;
      for(const slice of sections){
        const d=(level-slice.y)/(tilt*slice.r||1e-7);
        sum+=slice.w*(d<=-1?0:d>=1?PI:Math.acos(-d)+d*Math.sqrt(1-d*d));
      }
      return sum;
    }
    function liquid(id,color,fraction,r){
      if(!walls){
        walls=basin.map(([y,r])=>Array.from({length:32},(_,i)=>[r*cos(i*tau/32),y,r*sin(i*tau/32)]));
        sections=[];
        for(let i=1;i<basin.length;i++){
          const [y,r]=basin[i-1],[h,v]=basin[i],n=i===2?30:6;
          for(let j=0;j<n;j++){
            const t=(j+.5)/n,x=r+(v-r)*t;
            sections.push({y:y+(h-y)*t,r:x,w:x*x*(h-y)/n});
          }
        }
        capacity=filled(.372,.08);
      }
      const tilt=Math.hypot(r[1],r[7])/r[4],target=fraction*capacity;
      let low=-.385-.414*tilt,high=.497-.414*tilt;
      for(let j=0;j<17;j++){
        const mid=(low+high)/2;
        if(filled(mid,tilt)<target)low=mid;else high=mid;
      }
      const h=high*r[4],points=[];
      const cut=(a,b)=>{
        const u=a[0]*r[1]+a[1]*r[4]+a[2]*r[7]-h,v=b[0]*r[1]+b[1]*r[4]+b[2]*r[7]-h;
        if((u>0)===(v>0))return;
        const [x,y,z]=mix(a,b,u/(u-v));
        points.push([x*r[0]+y*r[3]+z*r[6],h,x*r[2]+y*r[5]+z*r[8]]);
      };
      for(let i=0;i<walls.length;i++)for(let j=0;j<32;j++){
        const a=walls[i][j];
        cut(a,walls[i][(j+1)%32]);
        if(i)cut(a,walls[i-1][j]);
      }
      if(points.length<3)return null;
      const [x,_,z]=points.reduce(add,[0,0,0]).map(q=>q/points.length),o=[x,h,z];
      const angle=a=>Math.atan2(a[2]-z,a[0]-x);
      points.sort((a,b)=>angle(b)-angle(a));
      // 一束松动的碎冰或小花跟水平面走。内切圆收紧在盏边以内，碰唇时避开鼻尖。
      let free=1;
      for(let j=0;j<points.length;j++){
        const a=points[j],b=points[(j+1)%points.length],dx=b[0]-a[0],dz=b[2]-a[2],l=Math.hypot(dx,dz);
        if(l>1e-7)free=min(free,abs(dx*(a[2]-z)-dz*(a[0]-x))/l);
      }
      const s=new Shape(),up=[0,1,0],shade=mix(color,bark,.24);
      let last=[s.vertex(o,up,shade,0)];
      for(const k of [.68,.93,1]){
        const row=points.map(v=>{
          const a=angle(v),sun=max(0,cos(a*2-.48))**5*.12;
          const tint=k===1?.28+sun:k>.8?.084+sun:.024;
          return s.vertex(mix(o,v,k),up,mix(color,cream,tint),0);
        });
        s.join(last,row);last=row;
      }
      return {mesh:s.done(),o,free};
    }
    function afloat(s,k,color){
      if(k==='melonslush'){
        // 一匙碎冰呈半透明桃粉，局部还能看到深红果肉。破面、折角和薄棱各不相同。
        const pale=rgb('ebf5ec'),mint=rgb('487f59'),light=rgb('91b573');
        const chip=(x,z,r,a,h,fruit)=>{
          const n=fruit?4:5,tones=fruit?mix(color,red,.42):mix(color,pale,.52+.21*sin(a*2.1));
          const corners=Array.from({length:n},(_,i)=>{
            const b=i*tau/n+a+.186*cos(3*i+.36*a);
            return [cos(b),sin(b),.84+.17*sin(2*i+a),h*(.87+.224*cos(i+a))];
          });
          let last;
          for(const k of [1,.921,.734]){
            const row=corners.map(([u,v,w,y],i)=>{
              const b=k===1?-.043:k===.921?y-.022:y;
              const q=[x+u*r*w*k,b,z+.803*v*r*w*k];
              const side=k===1?[u,.09,v]:k===.921?[u*.626,.78,v*.626]:[u*.14,.99,v*.14];
              const ice=k===1?mix(tones,bark,.23):mix(tones,pale,k===.921?.21+.19*cos(a+i):.066);
              return s.vertex(q,side,ice,0);
            });
            if(last)s.join(last,row);
            last=row;
          }
          s.join(last,[s.vertex([x,h,z],[0,1,0],tones,0)]);
        };
        // 留出一段清澈的果汁和叶梗落脚的位置，碎冰自然贴着杯壁漂动。
        for(let i=0;i<12;i++){
          const a=i*.416+.074*sin(7*i)-.924,r=.636+.105*sin(3.231*i);
          chip(r*cos(a),r*sin(a),.116+.043*cos(2*i),i*1.645,.041+.026*sin(4*i),i%4===1);
        }
        chip(.084,.23,.242,1.72,.092,true);chip(.27,-.156,.21,.291,.063,false);
        chip(-.292,.179,.145,2.991,.048,false);chip(-.193,-.351,.168,.723,.053,true);
        for(const side of [-1,1]){
          const mid=[-.147+side*.142,.041,-.076-.132*side];
          oval(s,mid,[.193,.029,.091],mix(mint,light,side>0?.144:.371),0,9,5,.67,.137*side);
          line(s,[-.149,.044,-.077],[-.147+side*.251,.069,-.076-.213*side],.011,light,0,5);
        }
      }else if(k==='lavendertea'){
        scatter(7,(x,z,j,a)=>oval(s,[x*.58-.115,.019,z*.54],[.129,.038,.067],
          j%2?pottery:rgb('815889'),0,6,4,a));
      }else{
        for(let j=0;j<9;j++){
          const a=.079+.132*j,r=.68+.05*cos(4.23*j),w=.017+.027*(1+sin(j*2.113));
          oval(s,[r*cos(a),.004,r*sin(a)],[w,.014,.76*w],mix(color,cream,.563),0,6,3,a);
        }
      }
    }
    let rest;
    function drinkSurface(emit,draw,id,color,p,fraction,sip){
      if(fraction<.001)return;
      const still=!sip&&(fraction===.5||fraction===1);
      const layer=still&&rest?.id===id&&rest.fraction===fraction?rest:liquid(id,color,fraction,p.r);
      if(!layer)return;
      if(still&&rest!==layer)rest={id,fraction,...layer};
      emit(layer.mesh,frame(p.p,undefined,p.k),'beaker-liquid');
      const size=min(.371,layer.free*.822)*(1-.104*sip)*ramp(0,.137,fraction);
      if(size>.012)draw('afloat/'+id,s=>afloat(s,id,color),frame(add(p.p,layer.o.map(v=>p.k*v)),undefined,p.k*size));
    }
    // 舀下去时，煲中的汤沿实际内壁逐渐下降。整碗、余半碗和盏底用同一条釉面截线。
    function stockRadius(y){
      for(let i=1;i<brothShape.length;i++){
        const [a,p]=brothShape[i-1],[b,q]=brothShape[i];
        if(y<=q)return a+(b-a)*(y-p)/(q-p);
      }
      return .763;
    }
    // 每段内壁是圆台。用半径三次方反求余量的高度，避免吃掉一半就露出平底。
    const stockLevels=[];
    let volume=0;
    for(let j=1;j<brothShape.length;j++){
      const [a,from]=brothShape[j-1],to=min(.054,brothShape[j][1]),b=stockRadius(to);
      const size=(to-from)*(a*a+a*b+b*b);
      stockLevels.push({a,b,from,to,size,start:volume});
      volume+=size;if(to===.054)break;
    }
    function stockDepth(amount){
      const rest=volume*min(1,max(0,amount*.5));
      for(const {a,b,from,to,size,start} of stockLevels){
        if(rest>start+size)continue;
        const radius=Math.cbrt(a*a*a+(b*b*b-a*a*a)*(rest-start)/size);
        return from+(to-from)*(radius-a)/(b-a);
      }
      return .054;
    }
    function soup(s,k,color,full){
      const r=stockRadius(stockDepth(full)),n=40;
      const toffee=mix(color,bark,.39),fresh=mix(color,k==='glowstew'?rgb('d8eaef'):cream,.38);
      let row=[s.vertex([0,0,0],[0,1,0],color,0)];
      for(const q of [.42,.76,.913,.965,.987,1]){
        const ring=Array.from({length:n},(_,i)=>{
          const a=tau*i/n,u=.72+.17*cos(a*2+.13)+.09*cos(a*5+q);
          const high=max(0,.55*cos(a+.86)+.46*cos(a*3+.79))**3;
          const base=q===1?mix(toffee,color,.42):q>.96?mix(color,fresh,.35+.64*high):
            mix(toffee,color,q>.86?.55+.32*u:u);
          return s.vertex([cos(a)*q*r,q>.965?.002+high*.0009:0,sin(a)*q*r],
            [0,1,0],mix(base,cream,q===.987?.551*high:.068*high),0);
        });
        // Shape.join 采用向外的下圈在先，汤面从周边抹回碗心。
        s.join(ring,row);row=ring;
      }
      // 香草、乳线、配菜在左后方顺着汤面卷入，右侧留一条勺背能下潜的弧。
      // 第二口沿用第一口浮料收拢后的布局和宽度，不能在吞咽时跳回另一圈。
      const scaleXY=r/stockRadius(stockDepth(2)),start=s.P.length,drops=k==='fishsoup'?gold:cream;
      const milk=Array.from({length:45},(_,i)=>{
        const u=i/44,a=1.045+4.539*u,d=.528-.321*u+.032*sin(7.86*u);
        return [cos(a)*d-.165-.162*u,.003,sin(a)*d+.141*u];
      });
      tube(s,milk,milk.map((a,i)=>(.011+.008*cos(i*.355))*max(.115,sin(i*PI/44)**.515)),
        (i,j,a)=>mix(color,drops,.822+.157*cos(a)),0,5);
      for(const [u,v,h] of [[.17,.449,.027],[.229,.428,.016],[.268,.391,.011],[-.28,-.073,.025],[-.288,-.113,.012]])
        oval(s,[u,.002,v],[h,.007,h*.82],mix(drops,color,.132),0,8,3);
      const garnish=[[-.256,.096],[-.146,-.198],[.236,.311],[-.483,-.016],[-.171,-.496],
        [.026,.323],[-.37,-.314],[.343,.403],[-.244,.343],[-.07,.48],[-.069,-.372],[-.425,.201],[.232,-.421]];
      // 斜切的熟根菜、甜玉米、鱼肉或菌盖，各自保留皮、心及受汤色浸润的边缘。
      garnish.forEach(([x,z],j)=>{
        const a=j*2.39996323+1.8,p=[x,.006,z],c=k==='peasoup'?leaf:k==='cornsoup'?corn:k==='fishsoup'?fish:amber;
        if(k==='glowstew'&&j%3===0){
          line(s,p,add(p,[.042,.081,0]),.03,cream,0,6);
          oval(s,add(p,[.05,.113,0]),[.114,.071,.093],rgb('8edac5'),0,10,5,.071);
          dot(s,add(p,[.022,.18,.018]),.021,cream);
        }else if(j===8||j===11)laurel(s,p,j===8?.363:.425,a);
        else if(k==='fishsoup'){
          // 鱼片沿水面舒展。绕竖轴安排纹路，绕横轴会让外缘的薄片竖起、汤浅时埋进釉底。
          const ca=cos(a),sa=sin(a),tilt=.072*sin(.643*a),flesh=j%3?fish:leaf;
          loft(s,[[-.019,0],[-.012,.072,.036],[-.003,.093,.042],[.017,.073,.031],[.021,0]],8,
            (_,t,i)=>mix(flesh,i<2?color:cream,i<2?.49:.178+.091*cos(3*t-a)),0,
            ([x,y,z])=>[p[0]+x*ca-z*sa,p[1]+y+tilt*x+.0032*sin(44*x),p[2]+x*sa+z*ca]);
        }
        else if(k==='carrotsoup'&&(j%2===1||j===4)){
          const q=.075+.018*cos(a*1.5),h=.023+.019*sin(j*.733)**2;
          loft(s,[[-.022,0],[-.015,q*.83],[.004,q],[h*.89,q*.934],[h,q*.717],[h+.002,q*.27],[h+.002,0]],11,
            (p,a,i)=>i<=2?mix(c,red,.681):i<=4?mix(c,red,.392+.172*sin(5*a)):
              i===5?mix(c,cream,.232+.147*cos(3*a)):mix(c,red,.29),0,
            ([x,y,z])=>[p[0]+x,p[1]+y+x*.146+z*.083,p[2]+z*.881]);
        }else oval(s,p,[.047,.036,.042],j%2?c:mix(c,gold,.399),0,9,4);
      });
      for(let i=0;i<21;i++){
        const a=2.39996*i,d=(.124+.026*i);
        if(d*cos(a)>-.12&&Math.abs(d*sin(a)+.046)<.323)continue;
        const c=i%3?mix(leaf,bark,.288):mix(fresh,white,.196);
        oval(s,[d*cos(a),.003,d*sin(a)],[.016,.004,.0064],c,0,5,3,.073,a);
      }
      laurel(s,[-.202,.005,.246],.669,.245);
      if(scaleXY<1)for(let i=start;i<s.P.length;i+=3){s.P[i]*=scaleXY;s.P[i+2]*=scaleXY;}
    }
    function tossed(s,k,color,l){
      const pile=k==='seagrapebowl'||k==='mash';
      const base=l===2?.053:-.008;
      if(pile){
        const c=k==='mash'?cream:white,h=l===2?.213:.142;
        oval(s,[0,base+.025,0],[.641,h,.586],c,0,19,7);
        scatter(32,(x,z,j,a)=>{
          const v=Math.sqrt(1-x*x-z*z),p=[x*.608,base+h*v+.063,z*.558];
          if(k==='seagrapebowl'){
            oval(s,p,[.058,.028,.033],j%4?white:pottery,0,6,4,.387*sin(a));
            if(j%3!==0){
              for(let t=0;t<3;t++)dot(s,add(p,[.046*t,.048+t*.014,.047*sin(t+1)]),.057,mix(green,pea,.347+.212*sin(a+t)));
            }
          }else if(j%6===0)laurel(s,p,.324);
          else oval(s,p,[.106,.052,.071],mix(cream,color,.459+.211*cos(a)),0,8,5,.164*sin(a));
        });
        laurel(s,[0,base+h+.119,0],.774);return;
      }
      const veg=k==='ratatouille',fruit=k==='fruitcup',pick=k==='pickle';
      const aubergine=rgb('6a424f'),yolk=rgb('ffb52f'),peach=rgb('ef9675');
      for(let i=0;i<l;i++)oval(s,[.19*(i?1:-1),base-.018,0],[.372,.066,.501],mix(color,cream,.16),0,12,5);
      scatter(l*11,(x,z,j,a)=>{
        const d=x*x+z*z,p=[x*.547,base+.074+.142*(1-d),z*.532];
        if(veg){
          const c=[aubergine,red,pottery,leaf][j%4];
          oval(s,p,[.171,.076,.142],c,0,10,5,sin(a)*.357);
          oval(s,add(p,[0,.054,.009]),[.134,.043,.122],mix(cream,c,j%2?.81:.392),0,9,4,sin(a)*.221);
        }else if(pick){
          tube(s,[-1,0,1].map(q=>add(p,[.14*q,.043*cos(a+q),.097*q*cos(a)])),
            [.026,.047,.024],j%2?cream:color,0,6);
          if(j%2===0)oval(s,p,[.137,.045,.106],mix(pea,cream,.619),0,8,4,-.476);
        }else if(fruit){
          oval(s,p,[.138,.111,.119],j%2?mix(white,pea,.301):peach,0,9,5,.178*sin(a));
          if(j%2)oval(s,add(p,[0,.048,-.031]),[.125,.076,.089],mix(cream,peach,.13),0,7,4,.438);
        }else if(k==='tomatoegg'){
          oval(s,p,[.164,.101,.089],j%3?yolk:red,0,8,4,.44*sin(a),.062);
          if(j%3)oval(s,add(p,[.023,.033,0]),[.138,.081,.098],mix(cream,corn,.61),0,7,4,-.247);
        }else if(j%4===0){
          dot(s,p,.104,red);dot(s,add(p,[.015,.101,0]),.029,leaf);
        }else if(j%4===1){
          oval(s,p,[.116,.058,.119],rgb('c44751'),0,9,5,.312);
          oval(s,add(p,[0,.033,0]),[.099,.038,.103],cream,0,8,4,.266);
        }else laurel(s,p,.984+.113*sin(a),a);
      },2.1);
      if(fruit)tube(s,Array.from({length:13},(_,i)=>{
        const x=(i-6)/6;
        return [x*.432,base+.301-.139*x*x,.149*sin(i*1.376)];
      }),.019,gold,0,4);
      else laurel(s,[.039,base+.283,-.041],.697);
    }
    function parcel(s,kind,color,id){
      if(kind==='riceball'){
        // 侧面是压成三角的暖白米粒，正反两面的苔衣在底下相接。海苔随实体一同收边，
        // 不在米饭前悬一片贴花。烤鱼在折断处露出浅芯，留下些棕红、焦褐和银粉色的鱼松。
        const rice=rgb('f8f2d9'),roast=rgb('bf7443'),sea=rgb('345045'),sage=rgb('6b7e58');
        const rows=[[-.188,0,0],[-.179,.195,.136],[-.155,.241,.159],[-.113,.258,.168],[-.059,.261,.173],
          [.009,.232,.167],[.018,.227,.163],[.082,.188,.154],[.151,.129,.117],[.176,.091,.086],[.182,.049,.043],[.183,0,0]];
        const pearl=(i,a)=>{
          const [y,w,d]=rows[i],grain=.019*sin(a*7+i)+.012*cos(a*4.33-i);
          const xy=x=>Math.sign(x)*abs(x)**.897;
          return [xy(cos(a))*w*(1+grain),y+(i===0?0:.003)*sin(a*7.3+i),xy(sin(a))*d*(1+grain)];
        };
        loft(s,rows,32,([x,y],a,i)=>{
          const fleck=.5+.5*sin(a*7+i*2.53);
          if(i<=5&&abs(x)<.103)return mix(mossInk,i===5?sea:sage,.091+.177*fleck);
          return mix(rice,roast,.089+.118*fleck+.139*max(0,.15-y)*4.);
        },0,(_,a,i)=>pearl(i,a));
        for(let i=0;i<23;i++){
          const a=i*2.399963,r=3+i%6,p=pearl(r,a);
          if(r<=5&&abs(p[0])<.122)continue;
          oval(s,p,[.012,.021+.003*sin(i),.012],i%7?i%2?white:cream:roast,0,7,3,i*.807,.54*cos(a));
        }
        const flakes=rgb('da774e'),light=rgb('ffcc94');
        for(let j=0;j<5;j++){
          const a=2.51*j;
          oval(s,[.049*cos(a),.18+.009*sin(2*a),.048*sin(a)],[.034,.021,.027],
            (x,y)=>mix(j===1?roast:flakes,light,.313+.198*sin(x*6)+.15*y),0,7,4,.72*sin(a),.19*cos(a));
        }
        return;
      }
      if(kind==='roll'){
        oval(s,[0,.052,0],[.271,.191,.265],(x,y,z)=>mix(pottery,honey,.58+.326*y+.052*cos(x*17)),0,22,12);
        for(let j=0;j<8;j++){
          const a=.82+j*.806;
          oval(s,[.173*cos(a),.2+.006*sin(a),.163*sin(a)],[.014,.009,.021],j%3?gold:cream,0,6,3,a);
        }
        for(let j=-1;j<=1;j++){
          const x=j*.128;
          const points=Array.from({length:9},(_,i)=>{
            const t=(i-4)/4,a=t*.91;
            return [x+.034*t,.056+.188*cos(a)*(1-.157*j*j),.262*sin(a)];
          });
          tube(s,points,.022,mix(gold,honey,.58),0,6);
          tube(s,points.map(p=>add(p,[.004,.014,0])),.012,cream,0,5);
        }
        return;
      }
      if(kind==='fillet'){
        oval(s,[0,.023,0],[.228,.13,.483],(x,y,z)=>mix(fish,oak,.467+.297*cos(z*11)+.132*y),0,15,8);
        for(let i=0;i<4;i++){
          const z=(i-1.5)*.158;
          tube(s,[-1,0,1].map(a=>[a*.158,.155-.034*abs(a)-.016*abs(i-1.5),z+a*.06]),.013,bark,0,5);
        }
        laurel(s,[-.098,.157,-.239],.658);return;
      }
      if(kind==='jelly'){
        loft(s,[[-.087,0],[-.074,.196],[-.046,.237],[.076,.219],[.224,.174],[.25,.118],[.255,0]],28,
          (p,a,i)=>mix(color,white,.14+.104*cos(a*7)+.03*i),steel,([x,y,z],a)=>[x*(1+.093*cos(a*7)),y,z*(1+.093*cos(a*7))]);
        for(let i=0;i<5;i++)dot(s,[.072*cos(i*1.256),.258,.072*sin(i*1.256)],.054,i%2?white:cream);
        return;
      }
      const jam=id==='blueberryjam',cake=id==='berrycake',pie=id==='pumpkinpie';
      const layers=jam?1:pie?2:3;
      for(let i=0;i<layers;i++){
        const y=-.067+i*.089;
        loft(s,[[y,0],[y,.211],[y+.024,.249],[y+.071,.247],[y+.092,.191],[y+.092,0]],18,
          (p,a,j)=>j<2||j>3?pie?color:honey:j===3&&i===1?cake?red:cream:mix(pottery,cream,.387+.134*sin(a*4)));
      }
      const y=-.057+layers*.089;
      oval(s,[0,y,0],[.219,.034,.21],cake?white:color,0,15,6);
      if(cake||jam){
        for(let i=0;i<(jam?6:3);i++){
          const a=i*(jam?1.047:2.095);
          const p=[.1*cos(a),y+.062,.099*sin(a)];
          oval(s,p,[jam?.054:.081,jam?.054:.086,jam?.054:.08],
            (x,y,z)=>mix(jam?rgb('48345d'):red,white,.056+.167*max(0,y)),0,13,7);
          oval(s,add(p,[-.019,jam?.046:.074,-.021]),[.012,.005,.019],white,0,6,3,-.3);
          dot(s,add(p,[0,jam?.053:.078,0]),.023,leaf);
        }
      }else if(!pie){
        oval(s,[0,y+.038,0],[.142,.027,.114],gold,0,12,5);
        tube(s,[[.094,y+.052,0],[.226,y+.011,.052],[.244,y-.13,.089]],.026,gold,0,6);
      }else laurel(s,[0,y+.034,0],.514);
    }
    // 一口咬下时，先把食物送近下唇，最后一小段才沿唇向压实。
    // 同块食物的米粒、海苔、酥皮等都用相同轴向比例。不能把三角的几个角
    // 分别夹到不同的截面；这样会把米饭撕成细片，尤其从眼睛向下看很明显。
    function mouthful(base,pose,lip,t){
      if(t<=0)return base;
      const side=unit(lip.map((q,j)=>q-pose.p[j])),R=pose.r;
      const dot=j=>side[0]*R[j]+side[1]*R[j+1]+side[2]*R[j+2];
      const u=dot(0),v=dot(3),w=dot(6);
      const d=Math.hypot(lip[0]-pose.p[0],lip[1]-pose.p[1],lip[2]-pose.p[2])/pose.k;
      const close=t*t*(.41+.59*t),wide=1-.782*close,deep=1-.945*close;
      const move=(d+.011)*close,shine=wide/deep-1;
      const P=base.P.slice(),N=base.N.slice();
      for(let j=0;j<P.length;j+=3){
        const depth=P[j]*u+P[j+1]*v+P[j+2]*w,advance=move+depth*(deep-wide);
        P[j]=wide*P[j]+advance*u;P[j+1]=wide*P[j+1]+advance*v;P[j+2]=wide*P[j+2]+advance*w;
        const nh=shine*(N[j]*u+N[j+1]*v+N[j+2]*w);
        const a=N[j]+nh*u,b=N[j+1]+nh*v,c=N[j+2]+nh*w;
        const k=1/(Math.hypot(a,b,c)||1);
        N[j]=a*k;N[j+1]=b*k;N[j+2]=c*k;
      }
      return {...base,P,N};
    }    const mossInk=rgb('273e35');
    // 勺口是一整圈折回的旧钢。接柄从勺背过渡，不能从勺心和汤里长出来。
    // 弯起的柄会使匙面在水平面内转动。取椭圆朝唇的真实切点，避免汤匙后角先碰到宽颊。
    const spoonRim=r=>{
      const x=r[2]*.266,z=r[8]*.159,k=1/(Math.hypot(x,z)||1);
      return [-.266*x*k,.065,-.159*z*k];
    };
    function silver(s,fork=false){
      const pewter=rgb('788b93'),tin=rgb('b6c8c8'),dark=rgb('4a6069');
      if(fork){
        // 两把餐具共用木柄、夹箍和压颈。叉尖沿盘面斜插，根厚而尖钝，露在食物下方的两道亮边可辨。
        for(const hand of [-1,1]){
          const color=(i,j,a)=>mix(i===0?tin:pewter,tin,.474+.371*cos(2*a-.409));
          tube(s,[[-.194,-.021,hand*.068],[-.178,-.019,hand*.069],[-.031,-.009,hand*.081],
            [.123,.011,hand*.091],[.185,.018,hand*.082],[.227,.021,hand*.043],[.266,.026,0]],
            [.007,.014,.017,.021,.029,.035,.029],color,steel,9);
        }
        tube(s,[[.173,.018,-.074],[.212,.021,0],[.173,.018,.074]],[.018,.034,.018],pewter,steel,9);
      }else{
        loft(s,[[-.071,0],[-.057,.121,.087],[-.013,.226,.137],[.036,.271,.162],
          [.057,.277,.166],[.065,.266,.159],[.06,.249,.147],[.039,.224,.131],[.004,.151,.085],[-.019,0]],24,
          (p,a,i)=>mix(i===5?tin:i<4||i>7?pewter:dark,i===4||i===5?clay.white:tin,
            .17+.19*cos(a*2+.46*i)+.21*(1+sin(a-.61))),steel);
      }
      tube(s,[[.253,.024,0],[.313,.043,0],[.386,.091,0],[.51,.144,0]],
        [.014,.024,.034,.043],(i,j,a)=>mix(pewter,tin,.63+.31*cos(2*a)),steel,12);
      // 压柄处沿握轴走直，尾端在小指以外才外扩。
      const h=x=>.234+(x-1.16)*.039/.343,elm=rgb('8f5337'),rose=rgb('ad7050');
      tube(s,[[.453,.121,0],[.509,.144,0],[.615,.17,0],[.83,h(.83),0],
        [1.17,h(1.17),0],[1.478,h(1.478),0],[1.548,h(1.548),0],[1.59,.285,0]],
        [.04,.051,.054,.058,.058,.058,.071,.049],
        (i,j,a)=>mix(i===0?walnut:elm,rose,.29+.17*cos(3*a+i*.142)+.124*sin(5*a-i*.152)),0,12);
      tube(s,[[.422,.107,0],[.455,.12,0],[.531,.151,0],[.548,.156,0]],
        [.043,.051,.057,.054],(i,j,a)=>mix(i===2?dark:pewter,tin,.37+.214*cos(a-.64)),steel,12);
      dot(s,[1.549,.313,-.049],.019,clay.celadon);
    }
    function crock(s){
      loft(s,[[-.847,0],[-.842,.48],[-.789,.515],[-.657,.548],[-.354,.739],[.039,.812],
        [.367,.764],[.54,.626],[.581,.567],[.667,.568],[.713,.607],[.761,.602],[.779,.498],
        [.523,.482],[.278,.591],[.243,0]],26,(p,a,i)=>i<3||i>12?walnut:i===4||i===7?cream:
          i===5||i===6?clay.wash(clay.celadon,clay.ink,a,i,.9):i===9||i===12?clay.bisque:oak);
      ring(s,[0,.201,0],.791,.018,clay.edge(clay.ink,clay.sage,27,.32),0,27);
      for(let j=0;j<18;j++){
        const a=j*tau/18;
        tube(s,[-1,0,1].map(t=>[cos(a+t*.14)*(.816-.014*abs(t)),.06-.204*abs(t),sin(a+t*.14)*(.816-.014*abs(t))]),.016,pottery,0,4);
      }
    }
    function lid(s){
      loft(s,[[-.081,0],[-.078,.467],[.019,.619],[.116,.634],[.161,.569],
        [.224,.286],[.239,.094],[.36,.112],[.402,.147],[.437,0]],21,
        (p,a,i)=>i===3?clay.bisque:i>6?oak:i===4?indigo:mix(honey,oak,.63+.329*sin(a*7)));
    }
    function pantry({h,tm,state,out,bob,position,draw,touch}){
      const action=state==='seal',t=action?tm:0;
      const press=ramp(.168,.811,t)*(1-ramp(.974,1.412,t));
      const status=h.jar||PP.CRAFT.jar();
      const open=status==='lift'?press:status==='pack'?1-press:0;
      const moving=status==='pack'&&action;
      const drop=position(-.523,2.617+bob-out-.081*press,.036);
      const pot=orient(drop,-.017,-.079-.031*open,.052,1,1.124);
      draw('jar',crock,pot);
      touch(-1,pt(pot,[-.795,.155,0]),pot,[1,-.1463,0],.563,'support',null,0,.795);
      const offset=child(pot,[1.642*open,.75+.133*open+.263*sin(PI*open),.051*open],
        rotation(.017,-.063-.269*open,-.183*open));
      draw('lid',lid,offset);
      touch(1,pt(offset,[0,.332,0]),offset,[-1,-.24,.61],.893,'pinch',[0,1,0],.108);
      if(status==='pack'||status==='lift'){
        const y=moving?.663-.206*press:.557;
        draw('cabbage',s=>tossed(s,'pickle',pea,2),child(pot,[0,y,0],rotation(.52,.052,.036),.733));
      }
    }
    function serve(options){
      const {h,position,emit,grip,tm,bob,state,body}=options;
      // 餐桌前先托稳，再跟随躯干上凳。原来的离场偏移在坐下前会把盘底拉进腹部。
      const out=h.seat?0:options.out;
      // 保留餐桌原来的左右手握点通知。共用骨架另外读取器具朝向、表面和指形。
      const touch=(side,p,...args)=>{
        grip(side,p);
        options.touch?.(side,p,...args);
      };
      h.portion=null;
      const draw=(k,build,p)=>emit(model(k,build),p,k);
      if(h.pickled&&(state==='bare'||state==='seal'))return pantry({...options,draw,touch});
      const id=(h.dish||'').replace(/^d_/,'');
      const [kind,ink]=recipe[id]||['salad','93ae61'];
      const color=rgb(ink);
      const stew=kind==='soup',bottle=kind==='cup',fork=kind==='riceball'||kind==='roll';
      const pieces=['roll','riceball','jelly','cake','fillet'].includes(kind);
      const idle=state==='bare'||state==='empty'||(state==='rise'&&!h.carryMeal)||!id;
      const action=state==='bite';
      const t=action?tm:0;
      const reach=ramp(.018,.341,t)*(1-ramp(1.17,1.433,t));
      const lift=ramp(.355,.871,t)*(1-ramp(.948,1.349,t));
      const toLips=ramp(.539,.88,t)*(1-ramp(.948,1.148,t));
      const collected=action&&t>=.357;
      // 按同一只角色本帧的口鼻定位。勺面、指尖食物和杯口分别沿中心线送到嘴边。
      const lips=body.lips;
      const full=idle?0:h.pickled?1:h.half?1:2;
      const amount=full-(collected&&!bottle||bottle&&action&&h.contact?1:0);
      const enter=state==='plate'&&!h.half?.304*(1-ramp(0,.294,tm)):0;
      if(bottle){
        const {sip,swallow,pitch}=beakerPose(h,ramp);
        const fraction=(full-swallow)*.5;
        const p=orient(position(-.046,1.968+.221*sip+bob-out-enter,-.109),
          .032*(1-sip),-pitch,.036*(1-sip),1,1.449);
        const rim=[0,.497,-.474],mouth=pt(p,rim);
        p.p=add(p.p,mix(origin,[lips[0]-mouth[0],lips[1]-mouth[1]-.037,lips[2]-mouth[2]+(body.flatLip?.062:.04)],sip));
        // 双耳盏先离桌，再绕过脸颊。靠近嘴边时两腕向外翻一点，让袖口远离嘴角。
        p.p[2]+=.206*sin(PI*sip);
        h.portion={lift:sip,at:pt(p,rim)};
        draw('beaker',goblet,p);
        for(const side of [-1,1])touch(side,pt(p,[side*.732,.02,0]),p,
          [-side,.18,.41+.16*sip],.861,'wrap',[side*.04,.265,0],.06);
        drinkSurface(emit,draw,id,color,p,fraction,sip);
        return;
      }
      const held=position(h.pickled?-.4:-.628,1.991+bob+reach*.197-.255*lift-out-enter,-.162+.279*lift);
      // 有汤时腕部托平，盘装固体仍可轻轻倾向自己。液面、内圈和舀入点同心。
      const scale=h.pickled?1.012:1.284,plate=orient(held,stew?0:.031,stew?0:-.125+.085*lift,.079,1,scale);
      draw(stew?'bowl':'plate',s=>ceramic(s,stew),plate);
      const waist=stew?.7202:.755,sideX=Math.sqrt(waist*waist-.074*.074);
      touch(-1,pt(plate,[-sideX,-.096,-.074]),plate,[sideX,waist*(stew?.486:1.086),.074],
        .583,'support',null,0,waist);
      // 两份前后错开，沿持勺侧依次取。半盘仍在原处，不让前臂横越空出的盘心。
      const flat=kind==='fillet',roll=kind==='roll';
      const size=flat?.812:roll?.895:.96;
      const bottom=flat?.107:roll?.139:kind==='riceball'?.188:kind==='jelly'?.087:.067;
      const local=n=>[flat?.152:n===2?.228:.183,bottom*size-(kind==='cake'?.102:.107),(n===2?-1:1)*(flat?.212:roll?.271:.255)];
      const dishItem=n=>child(plate,local(n),rotation(0,0,flat?PI*.5+.039*(n-1):.031-.088*(n-1)),size);
      const liftFood=pieces?s=>parcel(s,kind,color,id):null;
      // 同一块点心从盘底过渡到勺上或掌心。对插值后的横轴和法线重正交，避免粘连时被压扁。
      function liftPiece(hand){
        if(!pieces||!action||h.contact)return;
        const a=dishItem(full),u=ramp(.312,.404,t),b=hand;
        const x=unit(mix(a.r,b.r,u));
        const z=unit(cross(x,mix(a.r.slice(3),b.r.slice(3),u)));
        const y=cross(z,x);
        const pose=frame(mix(a.p,b.p,u),[...x,...y,...z],a.k);
        const chew=ramp(fork?.837:.816,.891,t);
        const lip=pt(spoon,fork?[0,.052,-.224]:[rim[0]*.941,.061,rim[2]*.941]);
        const key='piece'+id;
        emit(mouthful(model(key,liftFood),pose,lip,chew),pose,key);
      }
      if(stew&&full){
        const left=full-(action?ramp(.334,.528,t):0),y=stockDepth(left),ratio=stockRadius(y)/stockRadius(stockDepth(full));
        if(ratio>.007){
          // 同一碗汤只按整碗和半碗各生成一次。实际舀走时沿釉面改直径，只在见底时压低配料。
          // 见底时浅釉面比汤缘收得更快，浮料被带入勺内，不能把菜根埋进碗底。
          const shallow=min(1,stockRadius(y)/stockRadius(stockDepth(1)));
          // 垂向压缩单独保留末端薄层，直径仍由碗底曲线决定，避开小于千分之一的空件剔除。
          const scale=max(.00093,shallow*shallow),tray=child(plate,[0,y,0],undefined,scale);
          tray.sx=tray.sz=ratio/scale;
          draw('serve'+id+full,s=>soup(s,id,color,full),tray);
        }
      }else if(amount>0){
        if(pieces){
          for(let j=0;j<(action?full-1:amount);j++)draw('piece'+id,liftFood,dishItem(j+1));
        }else draw('serve'+id+amount,s=>tossed(s,id,color,amount),plate);
      }
      // 连续两勺都从近侧探入。若第二勺越过碗心，指根会先撞上卷边。
      const from=pt(plate,stew?[full===2?.246:.183,stockDepth(full)-.011,-.044]:
        pieces?(fork?[local(full)[0],.071,local(full)[2]]:[local(full)[0],-.003,local(full)[2]]):[full===2?.245:.175,.026,-.034]);
      const rest=position(1.083,2.113+bob-out,.218);
      // 最后一口吃完后仍握着同一支匙或叉。空盘尚在手里，餐具不能先行消失。
      if(state==='bare'||!id){
        touch(1,position(1.931,1.115+bob-out,.016),null,[-1,0,0],.163,'loose');
        return;
      }
      const filling=stew&&action?ramp(.317,.389,t)*(1-ramp(.842,.891,t)):0;
      const carry=stew?filling>.005:collected&&!h.contact;
      const at=mix(mix(rest,from,reach),add(lips,[0,-.069,.109]),lift);
      at[1]+=.39*sin(reach*PI)+.338*sin(lift*PI);
      // 叉尖先偏右，压下前从点心侧上方刺入，避免直落在两份中间。
      if(fork&&action)at[0]+=.284*ramp(.122,.245,t)*(1-ramp(.254,.347,t))*(1-lift);
      if(action)at[1]+=.087*ramp(1.066,1.211,t)*(1-ramp(1.264,1.392,t));
      // 以临唇的匙缘为支点旋出右肘，手柄先往外绕开脸侧。虎口朝上，让玩家看见拇趾和压柄的食趾。
      const swing=.12-.407*toLips-.157*sin(PI*lift);
      const tilt=stew?full===2?.29:.419:.241;
      const spoon=orient(at,-.17+tilt*reach*(1-lift),-.116+.082*lift,swing,1,1.166);
      const rim=fork?[0,.051,-.211]:spoonRim(spoon.r);
      const edge=pt(spoon,rim);
      // 离开盘子后以勺沿向下唇对齐。口鼻始终跟随实际圆沿，不能把勺心当接触点。
      spoon.p=add(spoon.p,spoon.p.map((v,i)=>(v-edge[i]+[0,.033,-.069][i])*lift));
      h.portion={lift,at:pt(spoon,rim)};
      if(fork)draw('fork',s=>silver(s,true),spoon);
      else draw('spoon',silver,spoon);
      touch(1,pt(spoon,[1.16,.234,0]),spoon,[-.021,.191,.981],.889,'wrap',[.343,.039,0],.061);
      if(pieces){
        const y=fork?(roll?-.017:.012):.054+bottom*size*scale/spoon.k;
        liftPiece(child(spoon,[0,y,0],rotation(0,0,flat?PI*.5:-.087)));
      }else if(carry){
        draw('taste'+id,s=>{
          const yellow=rgb('d5a453');
          if(stew){
            const glaze=mix(color,cream,.169);
            loft(s,[[-.014,0],[.007,.138,.071],[.037,.209,.123],[.059,.239,.141],
              [.064,.223,.127],[.066,.192,.107],[.067,0]],24,
              (p,a,i)=>i<3?mix(color,bark,.267):i===4?mix(glaze,cream,.38+.29*cos(2*a)):i===5?glaze:color);
            const garnish=id==='fishsoup'?fish:id==='cornsoup'?corn:id==='peasoup'?pea:
              id==='glowstew'?rgb('91cfba'):mix(amber,red,.46);
            for(let j=0;j<3;j++){
              const a=j*2.095+.371;
              oval(s,[.098*cos(a),.069,.054*sin(a)],[.039,.014,.026],j===2?cream:garnish,0,9,4,a*.063,a);
            }
            for(const [x,z,r] of [[.021,.037,.021],[-.023,.072,.013],[.073,-.071,.016]])
              oval(s,[x,.069,z],[r,.003,.011],mix(cream,color,.216),0,8,4);
            laurel(s,[.048,.073,.008],.347);
            return;
          }
          oval(s,[0,.054,0],[.213,.092,.137],color,0,13,6);
          for(let j=-1;j<=1;j++){
            const c=id==='fruitcup'?[cream,rgb('df9473'),pea]:id==='tomatoegg'?[yellow,red,corn]:
              id==='ratatouille'?[rgb('704653'),red,leaf]:id==='seagrapebowl'?[white,green,pea]:
              id==='salad'||id==='pickle'?[cream,color,id==='salad'?red:pea]:[cream,gold,pottery];
            oval(s,[j*.081,.108+.027*(1-j*j),j===0?.027:-.018],[.074,.047,.061],c[j+1],0,9,5,j*.371);
          }
          laurel(s,[.054,.176,.027],.375);
        },stew?child(spoon,[0,-.016*(1-filling),0],undefined,filling):spoon);
      }
    }
    return serve;
  };
  PP.TABLEWARE.kind=id=>id?.startsWith('d_')?recipe[id.slice(2)]?.[0]:null;
  PP.TABLEWARE.beaker=(h,ramp)=>PP.TABLEWARE.kind(h.dish)==='cup'?beakerPose(h,ramp):null;
})();
