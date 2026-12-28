// 一张灶前操作台。坐标与物件先由食谱、主角、炉灶算出，两个视角都不参与动作求解。
(function(){
  'use strict';
  const P=window.PP,K=2.83/1.155,PI=Math.PI;
  const {min,max,sin,cos,hypot}=Math;
  const sat=n=>max(0,min(1,n));
  const smooth=(a,b,n)=>{const q=sat((n-a)/(b-a));return q*q*(3-2*q);};
  const mix=(a,b,k)=>a+(b-a)*k;
  const lerp=(a,b,k)=>a.map((x,i)=>mix(x,b[i],k));
  const add=(a,b,k=1)=>a.map((x,i)=>x+k*b[i]);
  const sub=(a,b)=>add(a,b,-1);
  const unit=v=>v.map(x=>x/(hypot(...v)||1));
  const delta=a=>Math.atan2(sin(a),cos(a));
  const ways={
    soup:['放入汤料','搅匀浓汤','盛汤','#ce7139'],
    stew:['下锅','收汁','起锅','#926140'],
    toss:['倒入配菜','拌匀','装盘','#c49d52'],
    roast:['铺上烤盘','翻面烤香','端出烤盘','#b47538'],
    fry:['食材入锅','翻炒','起锅','#c88a3e'],
    mash:['倒进陶碗','压成泥','盛一碗','#ecca87'],
    bread:['倒入面粉','揉匀面团','取出面包','#c8894a'],
    bake:['倒入面糊','搅匀面糊','取出点心','#d7853f'],
    press:['放入鲜果','压出果汁','盛出果饮','#985077'],
    brew:['投入茶叶','调入牛奶','盛出奶茶','#d19d7b'],
    ice:['倒入果肉','搅成冰沙','装碗','#d66360'],
    jelly:['倒入花蜜','拌匀放凉','捧起果冻','#d98888']
  };
  // 颗粒色跟主料走，出锅形状与熟色单列。凉拌、果盏和榨汁没有火和热汽。
  const dishes={
    carrotsoup:['soup','#df873b','#db7129','#f3ae50'],
    tomatoegg:['fry','#d69740','#cb4535','#f9d266'],
    mash:['mash','#f1cf87','#ebbc78','#f5dc9f'],
    salad:['toss','#9baa53','#7f9b46','#ca503b','#f0d7c5'],
    grilledfish:['roast','#ae6a38','#849ea5','#e5ccaa'],
    fishsoup:['soup','#efdbab','#91a5ab','#a2b867'],
    milkbread:['bread','#c88a49','#efd5a4','#fff0cc'],
    fruitcup:['toss','#d2a754','#ea9270','#dfc766','#f7bf51'],
    pancake:['bake','#d89a48','#f0c37b','#fed166','#d88625'],
    onigiri:['roast','#ffe7be','#f6eacb','#93a2a7'],
    pumpkinpie:['bake','#e69637','#e38931','#f3cd71','#f3d9ac'],
    berrycake:['bake','#d57857','#c5404a','#f7cf64','#f2d9a8'],
    cornsoup:['soup','#ecc25d','#e9b033','#f7dea0'],
    ratatouille:['roast','#995738','#84557c','#ce5241','#ebd8ad'],
    melonslush:['ice','#db7268','#db655d','#f2bd65'],
    grapejuice:['press','#813e66','#895584','#714873'],
    blueberryjam:['bread','#a96a4c','#55547b','#f1d6aa'],
    lavendertea:['brew','#d4ad97','#a38abb','#72865e','#f7e9d5'],
    peasoup:['soup','#93a853','#769643','#bdd161'],
    flowerjelly:['jelly','#d98a89','#da677b','#e9b159'],
    seagrapebowl:['toss','#e7ddac','#739e63','#f5e7be'],
    glowstew:['stew','#92785c','#67adad','#e6bf85','#e0cdac']
  };
  const cookable=id=>Object.hasOwn(dishes,id)&&P.LIFE.canCook(id);
  const recipe=id=>{
    if(!Object.hasOwn(dishes,id))return null;
    const [kind,color,...ingredients]=dishes[id];
    const [prep,tend,serve]=ways[kind];
    const hot=!['ice','toss','press','jelly'].includes(kind);
    return {id,kind,color,ingredients,prep,tend,serve,hot,oven:kind==='bread'||kind==='bake',
      flat:['roast','fry','bake','bread'].includes(kind),drink:['press','ice','brew'].includes(kind)};
  };
  function station(p,id){
    const kitchen=P.FORT.RM.kitchen,face=kitchen.deg*PI/180;
    const scale=P.FOLK_RIG.measure(p).scale;
    // 旋出炉前的铁架，顶端位置固定。把站位留给肩宽和臂长。
    const x=2.403-2.024*scale/K,y=-1.401;
    return {recipe:id,owner:p.d.id,kitchen:true,name:'灶台',lv:kitchen.lv,face,scale,
      u:kitchen.c[0]+x*cos(face)-y*sin(face),v:kitchen.c[1]+x*sin(face)+y*cos(face)};
  }
  function busy(f){
    return !f||f.p.action!=='fp'||f.air||f.glide||f.swim||f.lift||f.hearth||f.cup||f.wood||f.fish||
      f.twig||f.cafeManual||f.work&&performance.now()<f.work.t0+f.work.dur;
  }
  function arrive(f,site,clear){
    const q=f.q,d=hypot(q.u-site.u,q.v-site.v);
    if(busy(f)||site.owner!==f.p.d.id)return P.ui.toast('先腾出双手，再到灶台来。',2);
    if(!cookable(site.recipe))return P.ui.toast('食材或行囊有变化，打开菜谱再看看。',2);
    const n=max(1,Math.ceil(d/.085));
    let blocked=d>1.12||q.lv!==site.lv||Math.abs(q.z-P.FORT.Z[site.lv])>1;
    for(let i=1;!blocked&&i<=n;i++)blocked=!clear(mix(q.u,site.u,i/n),mix(q.v,site.v,i/n),q.z);
    if(blocked)return P.ui.toast('灶台前有东西挡路，留半步空地再试。',2.3);
    f.keys.clear();f.auto=f.mapGoal=f.pose=f.bankAim=f.mx=f.my=f._cam=f._camT=null;
    f.cookApproach={site,from:[q.u,q.v,q.z],yaw:f.yaw,pitch:f.pitch};
  }
  function stride(f,dt,move,stop){
    const a=f.cookApproach,site=a.site,q=f.q;
    if(stop||busy(f)||site.owner!==f.p.d.id||['f','b','l','r','jump','tr','tl'].some(k=>f.keys.has(k))){
      f.cookApproach=null;return false;
    }
    const dx=site.u-q.u,dy=site.v-q.v,d=hypot(dx,dy),dist=min(d,4.1*dt);
    if(dist>.00001){
      if(!move(dx*dist/d,dy*dist/d)||hypot(q.u-site.u,q.v-site.v)>d-dist+.012||Math.abs(q.z-a.from[2])>.095){
        f.cookApproach=null;P.ui.toast('没能靠近灶台，先挪开挡路的东西。',2);return false;
      }
      f.bob+=dt*8;
    }
    // 到灶台前视线也落到台面上。若保留仰头的旧角度，收锅或中途退出时，
    // 贴近地板的跟随镜头会被当作墙后镜位，突然跳到主角眼前。
    const angle=delta(site.face-f.yaw),pitch=min(-.264,max(-.51,a.pitch));
    f.yaw+=min(5*dt,max(-5*dt,angle));
    f.pitch+=min(2.6*dt,max(-2.6*dt,pitch-f.pitch));f._cam=f._camT=null;
    if(hypot(q.u-site.u,q.v-site.v)>.0001||Math.abs(delta(site.face-f.yaw))>.002||Math.abs(pitch-f.pitch)>.001)return true;
    f.cookApproach=null;
    if(!cookable(site.recipe)){P.ui.toast('配料不够或行囊已满。',2);return false;}
    f.yaw=site.face;f.pitch=pitch;
    const h=f.hearth={kind:'cook',id:site.recipe,recipe:recipe(site.recipe),state:'unfold',t:0,time:0,warnTime:0,
      at:[q.u,q.v,q.z],owner:f.p.d.id,pet:f.p,face:site.face,yaw:site.face,pitch:f.pitch,scale:site.scale,
      still:!!P.G.save.settings.reduceMotion||!!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches};
    f._vmPose=f.aim=null;f.aimT=-Infinity;f.spd=0;f.p.anim='idle';
    h.tools=pose(h);
    return true;
  }
  function phase(h,state){h.state=state;h.time=0;}
  const duration={unfold:.822,pour:1.795,stir:2.268,oven:2.7,plate:1.235,finish:1.076};
  function press(h){
    const next={prep:'pour',tend:'stir',serve:'plate'}[h.state];
    if(!next)return;
    if(!cookable(h.id)){h.failed=true;return;}
    phase(h,next);
  }
  function step(f){
    const h=f.hearth;
    if(h.failed){
      P.HEARTH.stop(f);
      P.ui.toast('食材或行囊有变化，菜谱里的这一份还没有做。',2.5);
      return false;
    }
    if(h.time>=duration[h.state]){
      if(h.state==='plate'){
        // 到端起这一步才用同一笔库存变更交付成品。等候、翻拌和提前离开均不扣食材。
        if(!P.LIFE.cook(h.id)){h.failed=true;return true;}
        h.served=true;
      }
      if(h.state==='finish'){P.HEARTH.stop(f);return false;}
      phase(h,({unfold:'prep',pour:'tend',stir:h.recipe.oven?'oven':'serve',oven:'serve',plate:'finish'})[h.state]);
    }
    h.tools=pose(h);
    return true;
  }
  function guide(h){
    const s=h.state,r=h.recipe;
    if(s==='prep'||s==='tend'||s==='serve')return ['E',r[s]];
    const name=P.LIFE.DISH[h.id].name;
    if(s==='oven')return ['',h.time<.642?'合上烘盖':h.time<1.992?'小火烘烤 · '+name:'揭开烘盖'];
    return ['',s==='finish'?'':s==='pour'?'让食材滑下去':s==='stir'?r.tend:s==='plate'?'端稳了':'做'+name];
  }
  function pose(h){
    // 在料理台上用等比尺寸规划所有接触点，最后一步才把水平方向换回世界坐标。
    const {scale:s,state:k,face,at,time:t,recipe:r}=h;
    const c=cos(face),b=sin(face);
    const dir=([x,y,z])=>[c*x-b*y,b*x+c*y,z];
    const toWorld=q=>{const [x,y,z]=dir(add(q,[move,0,liftRack]));return [at[0]+x/K,at[1]+y/K,at[2]+z];};
    const finish=k==='finish',serving=k==='plate'||finish;
    const ready=serving||k==='serve',mixed=ready||k==='oven',cooking=mixed||k==='stir',poured=cooking||k==='tend';
    const timing=(state,after)=>k===state?t:after?duration[state]:0;
    const unfold=timing('unfold',true),pour=timing('pour',poured),stir=timing('stir',mixed);
    const up=timing('plate',finish),rest=finish?t:0;
    // 锅架先平移离开灶台，连同炉圈整体落到爪边。收回前要先松手，抬升到台沿上方再往里推。
    const slide=smooth(.008,.36,unfold)*(1-smooth(.673,1.058,rest));
    const move=.358*(1-smooth(.008,.586,slide));
    const liftRack=max(.29,3.996-3.425*s)*(1-smooth(.175,.999,slide));
    const load=smooth(.364,.789,unfold)*(1-smooth(.327,.661,rest));
    const lift=smooth(.121,.917,up)*(1-smooth(0,.324,rest));
    const rise=lift*(h.still?.382:.578);
    const rim=[2.024*s-.13*s*lift,0,3.425*s+rise];
    const radius=.657;
    const ear=side=>[rim[0]-.913*s,side*.856,rim[2]-.182];
    const angle=smooth(.101,.77,pour)*(1-smooth(.87,1.303,pour));
    const park=smooth(.96,1.314,pour);
    const tipOver=1.012*angle;
    // 先抬高握把，再让配料越过碗唇。放下时外侧浅碟落回木架，而非悬浮在左手边。
    const pan=[1.117*s+.055*s*angle,-1.271+.412*angle,3.573*s+(.81*s+.139)*angle];
    const dishAxis=[-.567*cos(tipOver),-.823711721*cos(tipOver),sin(tipOver)];
    const pad=[1.856*s,-1.334,3.425*s-.282];
    const dish=lerp(add(pan,dishAxis,-.634),pad,park);
    dish[2]+=.237*sin(PI*park);
    const dishGrip=add(dish,dishAxis,.634);
    const swing=smooth(.064,1.444,stir);
    const spinning=sin(PI*swing),turn=(h.still?2:4)*PI*swing;
    const press=r.kind==='bread'||r.kind==='mash'||r.kind==='press'||r.kind==='ice';
    const pivot=smooth(1.355,1.796,stir);
    const rightHome=[1.128*s,.876,3.821*s];
    const shift=h.still?.071:.146;
    const cradle=[1.16*s,1.63,3.425*s-.038];
    const grip=lerp(add(rightHome,[shift*cos(turn),shift*sin(turn),press?-.124*cos(turn*2):.105*sin(turn)],spinning),cradle,pivot);
    const center=[2.024*s+.255*spinning*cos(turn),.223*spinning*sin(turn),3.425*s-.119];
    const far=[2.304*s,1.457,3.425*s-.203];
    const utensil=unit(sub(grip,lerp(center,far,pivot)));
    grip[2]+=sin(PI*pivot)*.584+.075*spinning;
    const tip=add(grip,utensil,-1.362*s);
    const leftEar=ear(-1),rightEar=ear(1),earAxis=[0,1,0];
    const transferL=smooth(1.342,1.691,pour),transferR=smooth(1.824,2.174,stir);
    const leftKind=transferL>=.5?'ear':'dish',rightKind=transferR>=.5?'ear':'spoon';
    const holdL=load*(1-smooth(1.308,1.442,pour)+smooth(1.568,1.761,pour));
    const holdR=load*(1-smooth(1.787,1.927,stir)+smooth(2.044,2.246,stir));
    const oven=r.oven?timing('oven',ready):0;
    // 在双手交回锅耳后合盖。盖子先压实，面团才发起。揭盖前收火，直到再次按 E 才端走。
    const cover=smooth(.036,.655,oven)*(1-smooth(1.974,2.682,oven));
    const baked=r.oven?smooth(.686,1.912,oven):0;
    const work=lerp([2.042*s,0,3.485*s],add(rim,[.024*s,-.13*angle,.058+.234*cover]),load);
    const heat=r.oven?smooth(.218,.77,oven)*(1-smooth(1.586,2.032,oven)):
      r.hot?smooth(.38,1.155,pour)*(1-smooth(1.353,1.85,stir)):0;
    return {
      face,scale:s,radius,look:toWorld(work),rim:toWorld(rim),tip:toWorld(tip),dish:toWorld(dish),
      left:toWorld(lerp(dishGrip,leftEar,transferL)),right:toWorld(lerp(grip,rightEar,transferR)),
      leftAxis:dir(leftKind==='ear'?earAxis:dishAxis),rightAxis:dir(rightKind==='ear'?earAxis:utensil),
      leftKind,rightKind,l:holdL,r:holdR,
      local:{at,face,rim,pad,leftEar,rightEar,dish,dishGrip,dishAxis,grip,tip,utensil,tipOver,park,pivot,cradle,far},
      turn,spinning,heat,cover,baked,slide,load,lift,rise,pour,stir,up,rest,move,liftRack,transferL,transferR
    };
  }
  P.COOKERY={station,busy,recipe,cookable,arrive,stride,press,step,guide,pose,duration};
})();
