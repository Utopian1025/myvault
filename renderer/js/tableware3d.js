/* 切开的餐点和陶器使用手部渲染的坐标。右手拿起的食物，来自盘内同一份网格。 */
(() => {
  'use strict';
  const PP=window.PP;
  const {sin,cos,max,min,abs,PI}=Math,tau=2*PI;
  PP.TABLEWARE=({Shape,loft,line,oval,tube,ring,rgb,rotation,frame,orient,pt,child,add,mix,ramp,steel,origin})=>{
    const [cream,pottery,indigo,green,honey,gold,oak,walnut,iron,red,leaf,pea,bark,fish,amber,white,corn]=
      'fff2ca e1c392 234455 267578 b87439 e7bb67 a7633c 643b32 665a4a d3462c 669943 b0c850 58322c f6cca5 e58738 fff5dc f7c336'.split(' ').map(rgb);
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
    function ceramic(s,deep){
      const z=deep?.118:.018;
      const foot=deep?-.474:-.266;
      loft(s,[[foot,0],[foot,.281],[foot+.015,.32],[foot+.062,.32],[foot+.078,.305],
        [foot+.112,.411],[-.154,.692],[z-.091,.78],[z-.035,.818],[z,.833],[z+.022,.819],
        [z+.031,.785],[z-.009,.763],[z-.043,.748],[z-.065,.717],[z-.091,.682],[z-.109,.65],[z-.126,.512],[z-.131,0]],
        32,(p,a,i)=>i===2||i===8||i===11?gold:i===3?walnut:i<8?mix(indigo,green,.692+.167*cos(14*a)):i===14?green:mix(pottery,white,.756+.183*sin(6*a)));
      ring(s,[0,z-.072,0],.796,.012,gold,steel,30);
      for(let i=0;i<22;i++){
        const a=tau*i/22;
        const v=(r,y,t)=>[r*cos(t),y,r*sin(t)];
        tube(s,[v(.779,z-.089,a-.093),v(.735,z-.129,a),v(.779,z-.089,a+.093)],.009,i%2?pottery:cream,0,4);
      }
    }
    function goblet(s){
      loft(s,[[-.62,0],[-.62,.293],[-.579,.351],[-.534,.318],[-.493,.312],[-.427,.375],
        [-.289,.427],[.311,.471],[.426,.463],[.463,.486],[.497,.474],[.5,.414],
        [.391,.423],[-.276,.371],[-.385,.263],[-.387,0]],32,(p,a,i)=>i===2||i===9?gold:
          i===6||i===8?cream:i===7?mix(green,indigo,.326+.123*cos(18*a)):i<7?indigo:pottery);
      for(const d of [-1,1])tube(s,[[d*.42,.309,0],[d*.539,.367,0],[d*.717,.317,0],[d*.757,.188,0],
        [d*.717,-.077,0],[d*.558,-.215,0],[d*.428,-.18,0]],.06,pottery,0,9);
      for(let i=0;i<12;i++){
        const a=i*tau/12;
        const v=(l,y,t)=>[l*cos(t),y,l*sin(t)];
        tube(s,[v(.441,-.201,a-.173),v(.454,.051,a+.148),v(.465,.241,a)],.014,cream,0,5);
        dot(s,v(.441,-.111,a-.082),.023,gold);
      }
    }
    function pour(s,k,color,l){
      const top=l===2?.375:-.023;
      const v=l===2?.417:.392;
      loft(s,[[top-.075,0],[top-.038,v],[top,v],[top+.003,0]],28,(p,a,i)=>i===2?mix(color,gold,.173):color,steel);
      if(k==='melonslush'){
        scatter(20,(x,z,j,a)=>oval(s,[x*v*.849,top+.042-.042*(x*x+z*z),z*v*.871],
          [.09,.049+.02*sin(a),.085],mix(color,cream,.182+.155*cos(a)),0,7,4,a));
        laurel(s,[.076,top+.089,.067],.825);
      }else if(k==='lavendertea'){
        for(let i=0;i<7;i++)oval(s,[.174*cos(i*.892),top+.013,.128*sin(i*.892)],[.047,.017,.029],
          i%2?pottery:rgb('7e5780'),0,6,4,i);
      }else ring(s,[.081,top+.006,-.098],.084,.009,mix(color,cream,.396),steel,15);
    }
    function soup(s,k,color,l){
      const y=l===2?.086:.033,r=l===2?.716:.644;
      loft(s,[[y-.08,0],[y-.034,r],[y,r],[y+.001,0]],28,(p,a,i)=>i===2?mix(color,cream,.246):color);
      const swirl=Array.from({length:27},(_,i)=>{
        const a=i*.371,d=(.056+i*.0167)*(l===2?1:.821);
        return [cos(a)*d,y+.004,sin(a)*d];
      });
      tube(s,swirl,.013,k==='fishsoup'?gold:cream,0,5);
      scatter(l*7,(x,z,j,a)=>{
        const p=[x*.526,y+.016,z*.521],c=k==='peasoup'?leaf:k==='cornsoup'?corn:k==='fishsoup'?fish:amber;
        if(k==='glowstew'&&j%3===0){
          line(s,p,add(p,[.042,.081,0]),.03,cream,0,6);
          oval(s,add(p,[.05,.113,0]),[.114,.071,.093],rgb('8edac5'),0,10,5,.071);
          dot(s,add(p,[.022,.18,.018]),.021,cream);
        }else if(j%5===0)laurel(s,p,.401,a);
        else if(k==='fishsoup')oval(s,p,[.093,.026,.041],j%3?fish:leaf,0,7,4,a*.15,.482);
        else if(k==='carrotsoup'&&j%2)oval(s,p,[.097,.034,.078],mix(c,red,.416),0,8,4,.35);
        else dot(s,p,.045+.011*sin(a),j%2?c:mix(c,gold,.399));
      },1.8);
      laurel(s,[.142,y+.049,-.021],.729);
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
        loft(s,[[-.188,0],[-.18,.201,.151],[-.124,.263,.169],[-.042,.267,.181],[.153,.146,.119],
          [.184,.074,.068],[.192,0]],16,(p,a,i)=>i<4&&abs(p[0])<.095?indigo:cream);
        oval(s,[0,-.072,-.162],[.103,.128,.021],mossInk,0,9,5);
        for(let i=0;i<15;i++){
          const a=i*2.399963,y=.024+.108*sin(a*.527),r=.211-.379*y;
          oval(s,[r*cos(a),y,r*.751*sin(a)],[.013,.022,.012],i%5?white:gold,0,6,3,i);
        }
        oval(s,[.042,.176,-.04],[.047,.03,.043],rgb('ad4548'),0,8,5);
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
    const mossInk=rgb('273e35');
    function silver(s){
      loft(s,[[-.075,0],[-.048,.187,.122],[.023,.279,.167],[.061,.267,.156],
        [.041,.217,.131],[.005,.146,.077],[-.019,0]],18,(p,a,i)=>i<3?iron:i===3?gold:pottery,steel);
      tube(s,[[.187,.008,0],[.329,.044,0],[.481,.116,0],[1.15,.233,0],[1.493,.272,0],[1.562,.275,0]],
        [.048,.054,.041,.06,.078,.039],oak,0,9);
      for(const [x,y] of [[.411,.087],[.492,.121],[1.359,.261]])line(s,[x,y,0],[x+.04,y+.006,0],.073,gold,steel,8);
      dot(s,[1.456,.292,-.057],.043,green);
    }
    function crock(s){
      loft(s,[[-.847,0],[-.842,.48],[-.789,.515],[-.657,.548],[-.354,.739],[.039,.812],
        [.367,.764],[.54,.626],[.581,.567],[.667,.568],[.713,.607],[.761,.602],[.779,.498],
        [.523,.482],[.278,.591],[.243,0]],26,(p,a,i)=>i<3||i>12?walnut:i===4||i===7?cream:
          i===5||i===6?mix(green,indigo,.369+.112*cos(a*14)):i===9||i===12?honey:oak);
      ring(s,[0,.201,0],.791,.018,gold,0,27);
      for(let j=0;j<18;j++){
        const a=j*tau/18;
        tube(s,[-1,0,1].map(t=>[cos(a+t*.14)*(.816-.014*abs(t)),.06-.204*abs(t),sin(a+t*.14)*(.816-.014*abs(t))]),.016,pottery,0,4);
      }
    }
    function lid(s){
      loft(s,[[-.081,0],[-.078,.467],[.019,.619],[.116,.634],[.161,.569],
        [.224,.286],[.239,.094],[.36,.112],[.402,.147],[.437,0]],21,
        (p,a,i)=>i===3?gold:i>6?oak:i===4?indigo:mix(honey,oak,.63+.329*sin(a*7)));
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
      const {h,position,emit,grip,out,tm,bob,state,body}=options;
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
      const stew=kind==='soup',bottle=kind==='cup',finger=kind==='riceball'||kind==='roll';
      const pieces=['roll','riceball','jelly','cake','fillet'].includes(kind);
      const idle=state==='bare'||state==='empty'||state==='rise'||!id;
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
        const p=orient(position(-.046,1.968+.221*lift+bob-out-enter,-.109),
          .032,-.073-.46*lift,.036,1,1.449);
        const mouth=pt(p,[0,.491,-.451]);
        p.p=add(p.p,mix(origin,[lips[0]-mouth[0],lips[1]-mouth[1],lips[2]-mouth[2]],lift));
        h.portion={lift,at:pt(p,[0,.491,-.451])};
        draw('beaker',goblet,p);
        for(const side of [-1,1])touch(side,pt(p,[side*.732,.02,0]),p,
          [-side,.18,.41],.861,'wrap',[side*.04,.265,0],.06);
        if(amount>0)draw(id+amount,s=>pour(s,id,color,amount),child(p,origin,rotation(0,.149*lift,.02)));
        return;
      }
      const held=position(h.pickled?-.4:-.628,1.991+bob+reach*.197-.255*lift-out-enter,-.162+.279*lift);
      const scale=h.pickled?1.012:1.284,plate=orient(held,.031,-.125+.085*lift,.079,1,scale);
      draw(stew?'bowl':'plate',s=>ceramic(s,stew),plate);
      const waist=stew?.7202:.755,sideX=Math.sqrt(waist*waist-.074*.074);
      touch(-1,pt(plate,[-sideX,-.096,-.074]),plate,[sideX,waist*(stew?.486:1.086),.074],
        .583,'support',null,0,waist);
      const local=(n)=>[n===2?.29:pieces?-.29:-.086,kind==='riceball'?.079:stew?.061:-.011,
        kind==='fillet'?-.024:-.049];
      const liftFood=pieces?s=>parcel(s,kind,color,id):null;
      if(amount>0){
        if(pieces){
          for(let j=0;j<amount;j++)draw('piece'+id,liftFood,child(plate,local(j+1),rotation(j?.062:-.088,.023,0)));
        }else{
          const prepare=stew?s=>soup(s,id,color,amount):s=>tossed(s,id,color,amount);
          draw('serve'+id+amount,prepare,plate);
        }
      }
      const from=pt(plate,local(full));
      const rest=position(1.083,2.113+bob-out,.218);
      if(idle||finger&&!action){
        touch(1,position(1.931,1.115+bob-out,.016),null,[-1,0,0],.163,'loose');
        return;
      }
      const carry=collected&&!h.contact;
      const holding=finger?reach*(1-ramp(.934,1.249,t)):reach;
      const at=mix(mix(rest,from,holding),add(lips,[0,finger?-.082:-.069,finger?.248:.109]),lift);
      at[1]+=.241*sin(holding*PI)+.338*sin(lift*PI);
      // 回程稍早抬勺以免勺尖穿过剩菜和碗边。
      if(!finger&&action)at[1]+=.249*ramp(1,1.211,t)*(1-ramp(1.283,1.433,t));
      if(finger){
        const item=orient(at,-.047-lift*.213,-.264+.202*lift,.078-lift*.132,1,scale);
        h.portion={lift,at:add(at,[0,.082,-.248])};
        if(carry)draw('piece'+id,liftFood,item);
        const roll=kind==='roll';
        touch(1,pt(item,[.19,roll?.052:-.061,0]),item,[-1,.33,0],.308+.479*holding,
          'pinch',[0,1,0],roll?.186:.122);
        return;
      }
      const spoon=orient(at,-.17-.081*lift,-.116+.082*lift,.12-.164*toLips,1,1.166);
      h.portion={lift,at:add(at,[0,.069,-.109])};
      draw('spoon',silver,spoon);
      touch(1,pt(spoon,[1.16,.234,0]),spoon,[.061,-.53,.864],.889,'wrap',[.343,.039,0],.061);
      if(carry){
        if(pieces)draw('piece'+id,liftFood,child(spoon,[0,kind==='jelly'?.139:.099,0],rotation(-.12,0,.031),kind==='fillet'?.752:.997));
        else draw('taste'+id,s=>{
          const yellow=rgb('d5a453');
          oval(s,[0,.054,0],[.213,stew?.044:.092,.137],color,0,13,6);
          if(stew){
            const garnish=id==='fishsoup'?fish:id==='cornsoup'?corn:id==='peasoup'?pea:
              id==='glowstew'?rgb('91cfba'):mix(amber,red,.46);
            for(let j=0;j<3;j++){
              const a=j*2.095+.371;
              oval(s,[.089*cos(a),.092,.068*sin(a)],[.039,.017,.028],j===2?cream:garnish,0,8,4,a);
            }
          }else for(let j=-1;j<=1;j++){
            const c=id==='fruitcup'?[cream,rgb('df9473'),pea]:id==='tomatoegg'?[yellow,red,corn]:
              id==='ratatouille'?[rgb('704653'),red,leaf]:id==='seagrapebowl'?[white,green,pea]:
              id==='salad'||id==='pickle'?[cream,color,id==='salad'?red:pea]:[cream,gold,pottery];
            oval(s,[j*.081,.108+.027*(1-j*j),j===0?.027:-.018],[.074,.047,.061],c[j+1],0,9,5,j*.371);
          }
          laurel(s,[.054,stew?.111:.176,.027],.375);
        },spoon);
      }
    }
    return serve;
  };
})();
