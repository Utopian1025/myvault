// 山径上的手艺。两种视角共用一套姿态，工具的工作端随现场目标，柄随指根。
// 手的长度受肩、肘、腕三段限制。矮个子握在柄后一点，高个子先压低重心。
(function valleyHands(){
  'use strict';
  const P=window.PP,K=P.DEPTH_LAND.K,M=P.g3.MAT;
  const {plus,minus,times,mix,size,unit,local,world}=P.EQUIPMENT;
  const {min,max,atan2,sin,cos,hypot,abs,PI}=Math;
  const {ease,clamp}=P.DEPTH_LAND;
  const cross=(a,b)=>unit([a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]);
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const toolOf={
    ridge:'hoe',brush:'brush',rot:'rake',
    rill:'hoe',sow:'seed',brushwood:'hook',
    vent:'pick',pollen:'hook',weave:'thread',
    reeds:'fork',wick:'spade',hatch:'spline',
    sluice:'hook',mulch:'rake',shelve:'spade',
    crust:'spring',fire:'spring',ash:'spring',
    seep:'pick',skim:'ladle',shoal:'spade',listen:'water',
    scent:'brush',spawnCap:'dibber',strike:'mallet'
  };
  // 工具末梢沿工作面的法向进退。柄长和腕口仍由同一套 IK 决定。
  function trail(site,verb,t){
    const {hit:[u,v,z],a,b}=site;
    const wind=ease(.091,.226,t)*ease(.919,.774,t);
    let back=0,side=0,h=0;
    if(verb==='scent'){
      // 毛刷从花瓣外侧轻扫过花药，顺势抬起，回程不把花粉擦掉。
      const sweep=ease(.249,.695,t)*2-1;
      side=.232*sweep;
      h=.216*sweep*sweep+.09*ease(.629,.752,t);
      back=.076*sweep*sweep;
    }else if(verb==='spawnCap'){
      // 对准木孔，抵紧，轻轻转动后抽出，避免手臂横扫相邻菌床。
      back=.181*ease(.45,.216,t)+.214*ease(.612,.78,t);
      h=back*.33;
    }else if(verb==='strike'){
      // 先提槌，再落在石面。槌头在敲响后立刻离开，只敲一次。
      const draw=.55+.45*ease(.209,.328,t);
      const cock=draw*ease(.477,.329,t);
      const rebound=ease(.481,.581,t)*(1-.614*ease(.589,.797,t));
      h=.619*cock+.38*rebound;
      back=.196*cock+.153*rebound;
      side=.081*cock+.049*rebound;
    }
    return [u-(a*back+b*side)*wind,v+(a*side-b*back)*wind,z+h*wind];
  }
  function bend(fp,move){
    const w=fp.depth?.work;
    if(!w||!w.tip)return;
    const t=w.t,style=P.FOLK_RIG.measure(fp.p);
    const pose=toolOf[w.verb]||'spline',hands=pose==='seed'||pose==='thread'||pose==='water';
    const prepare=ease(.014,.234,t)*ease(.985,.777,t);
    const load=ease(.25,.361,t)*ease(.783,.656,t),s=style.scale;
    const pulse=sin(PI*ease(.257,.763,t)),dig=['spade','pick','hoe','rake'].includes(pose);
    const h=clamp((3.67*s-w.tip[2]+fp.q.z)/(3.1*s));
    const crouch=.064+(.718-.054*pulse)*h+(hands?.122:0);
    move.lean+=(.104+.14*h+(hands?.094:0)+.059*load*pulse-move.lean)*prepare;
    move.duck+=(min(.954,crouch+(dig?.046:0)*load)-move.duck)*prepare;
    move.pitch+=(-.246-.265*h-move.pitch)*prepare;
    move.bench+=(.706-move.bench)*prepare;
    move.raise+=(.849-move.raise)*prepare;
    move.strength*=1-prepare;
    if(!hands&&pose!=='spring'){
      // 杖端横扫时转身跟随，肩、肘和视线一起转，工具的尾端就不会横着扫过上臂。
      const a=atan2(w.tip[1]-fp.q.v,w.tip[0]-fp.q.u)-move.yaw;
      move.yaw+=atan2(sin(a),cos(a))*.841*ease(.058,.254,t)*ease(.978,.749,t);
      // 以脚跟为支点负重。离枝头远就移髋俯身，离石块近则向后收肩。
      // 由握柄长度、角色臂展和目标高度共同求得，不随相机放大或缩短杆身。
      const hand=single(pose),tilt=.273*move.duck+move.lean;
      const armZ=(4.019-.689*move.duck-.089*move.raise+1.625*(cos(tilt)-1)-.12*sin(tilt))*s;
      const armX=(-.203*move.duck+.143*cos(tilt)+1.625*sin(tilt))*s;
      const len=hypot(K*(w.tip[0]-fp.q.u),K*(w.tip[1]-fp.q.v));
      const height=w.tip[2]-fp.q.z;
      const along=len-armX-(hand?1.04:.804+.24*(style.sleeve-1))*s;
      const dz=height-armZ+.667*s;
      const shift=clamp((hypot(along,dz)-lengthFor(w.verb,s))/s,-.892,.946)*prepare;
      move.loadSlide=clamp(.53*shift,-.52,.464)-(w.verb==='vent'?ease(3.51,2.64,len)*.145*ease(.974,.842,s):['ridge','rot','rill','shoal'].includes(w.verb)?(.025+ease(.963,.862,s)*ease(.96,1.071,style.sleeve)*.094):0)*prepare-(hand?0:ease(-.97,-.16,dz)*.086*prepare);
      move.lean+=.311*shift;
    }
  }
  const reach=(p,o,n)=>plus(o,times(unit(minus(p,o)),min(n,size(minus(p,o)))));
  // 杆长固定。以工作端为球心，在两边肩膀够得到的球冠里选握点。
  // 近处发力时手肘向后收，换手时前爪沿柄滑动，工具本身不跟着伸缩。
  const poleSpan={
    ridge:1.996,brush:1.785,rot:1.964,rill:1.846,brushwood:1.938,vent:2.066,pollen:2.257,
    reeds:2.727,wick:3.292,hatch:2.909,sluice:2.704,mulch:3.037,shelve:2.979,
    seep:3.141,skim:1.91,shoal:2.408,scent:2.795,spawnCap:2.429,strike:2.34
  };
  const single=tool=>['brush','spline','hook','fork','seed','thread','ladle','mallet','dibber'].includes(tool);
  const lengthFor=(verb,s)=>(poleSpan[verb]??2.31)+(1-s)*.553+(single(toolOf[verb])?0:.128);
  function press(v,u,d,r){
    const len=size(u);
    if(len<.001)return v;
    const e=times(u,1/len);
    const beta=clamp((len*len+d*d-r*r)/(2*len*d),-1,1);
    const c=dot(v,e);
    if(c>=beta)return v;
    const space=Math.sqrt(max(0,1-beta*beta));
    return plus(times(e,beta),times(unit(minus(v,times(e,c))),space));
  }
  function solve(fp,actor){
    const w=fp.depth.work,t=w.t,f=actor.frame;
    if(!w.tip)return;
    const tool=toolOf[w.verb]||'spline';
    const held=tool==='spring',pinch=tool==='seed'||tool==='thread',water=tool==='water';
    const close=held||pinch||water,slim=single(tool);
    const s=f.rig.style.scale,A=f.shoulders,r=f.reach;
    const load=ease(.044,.267,t)*ease(.961,.773,t);
    const fine=ease(.106,.221,t)*ease(.896,.779,t);
    const handlift=ease(.245,.376,t)*ease(.726,.621,t);
    const target=local(f,w.tip);
    const headReach=clamp((target[0]-r[1])/2.78);
    const lift=sin(PI*ease(.217,.794,t));
    const poleRight=held?[-.651,1.024,-.786]:[-.146,.953,-.243],poleLeft=[-.48,-1.09,-.158];
    const liftR=sin(PI*load);
    let right,left,axis,spanNow,amount=.942*load;
    const orig=f.fore.map(p=>p.slice());
    // 空着的前爪搭在弯起的左膝外侧，随肩线稍抬以保持平衡。
    const balance=plus(A[0],[(.391+.068*handlift)*r[0],(.065-.045*lift)*s,(-.789+.072*lift)*r[0]]);
    const radius=held?.123:(slim?.063:.081)*clamp(s,.797,1.036);
    if(close){
      const z=water?.074:0;
      axis=unit([.971,held?-.036:-.28,held?-.244:pinch?-.137:.185]);
      const place=tool==='seed'?plus(minus(target,times(axis,.334)),[0,0,.204]):target;
      right=reach(plus(place,[0,water?.228:0,z]),A[1],r[1]*.975);
      left=water?reach(plus(target,[.038,-.241,z-.051]),A[0],r[0]*.965):
        balance;
    }else{
      const pair=!slim,ladle=tool==='ladle';
      const dir=unit(minus(target,A[1]));
      const turn=w.verb==='vent'?ease(3.51,2.64,target[0]):0;
      const twist=tool==='dibber'?sin(PI*2*ease(.393,.668,t)):0;
      const liftHit=tool==='mallet'?(w.tip[2]-w.choice.site.hit[2]):0;
      const g=plus(A[1],[(ladle?.446:slim?.655:.541)*r[1]-.093*s*lift,
        (slim?-.638:-.514)*s+.149*target[1]-.121*turn*s,(-.407-.092*headReach+.088*lift-.087*turn-(slim?.045:0))*r[1]+dir[2]*.248*s]);
      g[2]+=.94*liftHit+.127*twist*s;
      g[1]-=.139*twist*s;
      g[0]-=.219*liftHit;
      const a=minus(target,A[1]),b=minus(target,A[0]),dist=size(minus(target,g));
      const span=lengthFor(w.verb,s),spacing=.426*s;
      const reachRight=r[1]*.912,reachLeft=r[0]*.854;
      const least=max(size(a)-reachRight,pair?size(b)-reachLeft+spacing:.71);
      // 只在工具实际接触之前或之后沿手柄引回。不把双肩的长度让给前爪。
      const extension=max(least+.037,clamp(dist,span-.016*s,span+.052*s));
      const front=pair?extension-spacing:0;
      axis=unit(minus(target,g));
      for(let i=0;i<(pair?5:1);i++){
        axis=press(axis,a,extension,reachRight);
        if(pair)axis=press(axis,b,front,reachLeft);
      }
      // 刚伸手的时刻，杆和两只手尚未接触。杆有自己的位置、方向和长度。
      // 握稳后从支架上抬起，最后沿原路放下。先给手腕留出侧向空间。
      const arc=sin(PI*fine);
      const dock=plus(A[1],[(pair?1.237:1.119)*s,(pair?-.723:-.495)*s,-.537*s]);
      right=mix(dock,minus(target,times(axis,extension)),fine);
      right[2]+=.024*arc*s;
      axis=unit(mix([.776,-.014,-.63],axis,fine));
      spanNow=span+(extension-span)*fine;
      left=slim?balance:plus(right,times(axis,spacing));
    }
    const sleeve=water?'support':pinch?'pinch':'wrap',both=!slim&&!close;
    const guide=(n,v)=>unit(minus(n,times(v,dot(n,v))));
    const rightAim=guide(held?[.21,-.949,-.249]:[.058,-.985,-.13],axis),leftAim=guide([.227,.948,-.198],axis);
    const rest={close:.482-.137*lift,pole:[-.984,-.556,-.171]};
    f.holds=[both?{type:'wrap',axis,field:true,normal:leftAim,radius,close:.854,pole:poleLeft}:
      water?{type:'support',close:.316,pole:poleLeft,normal:[0,0,-1]}:rest,
      {type:sleeve,field:!water,normal:water?[0,0,-1]:rightAim,axis,radius:pinch?.027:radius,close:pinch?.878:water?.313:.969,pole:poleRight}];
    const transfer=(i,p)=>plus(mix(orig[i],p,load),[.07*s*liftR,(i?.131:-.106)*s*liftR,.18*s*liftR]);
    actor.targets=[transfer(0,left),transfer(1,right)];
    f.contact=actor.applied=[both||water?load:amount*.872,load];
    if(!close){
      // 两掌从木柄两侧靠拢，第一节先接近，末节最后合上。退手的次序相反。
      for(let i=both?0:1;i<2;i++){
        const align=ease(.008,i?.169:.19,t)*ease(.991,i?.818:.797,t);
        const closeIn=ease(i?.123:.138,i?.216:.235,t)*ease(i?.869:.856,i?.782:.765,t);
        const h=f.holds[i];
        const hold=minus(i?right:left,times(h.normal,.287*s*(1-closeIn)));
        const arc=sin(PI*align);
        actor.targets[i]=plus(mix(orig[i],hold,align),[.058*s*arc,(i?.136:-.127)*s*arc,.024*s*arc]);
        f.contact[i]=align;
        h.opening=1-closeIn;
        h.close*=closeIn;
      }
    }
    if(pinch){
      // 先把两指对准同一根细茎，捏稳后才拉动，手开始收回时保持指腹相对。
      f.contact[1]=ease(.004,.106,t)*ease(.995,.906,t);
      f.holds[1].close=.641+.267*load;
    }
    if(held){
      // 木柄从尾端穿过张开的虎口。先把掌轴对准露在托架外的柄尾，
      // 再沿实物的轴心滑入，脱手时反序退出。不能握着拳横切进一根木棍。
      const align=ease(.025,.199,t)*ease(.971,.851,t);
      const seat=ease(.199,.267,t)*ease(.851,.773,t);
      const behind=minus(right,times(axis,.55*(1-seat)));
      const arc=sin(PI*align);
      actor.targets[1]=plus(mix(orig[1],behind,align),[-.13*s*arc,.171*s*arc,.104*s*arc]);
      f.contact[1]=align;
      f.holds[1].close=.426+.543*seat;
    }
    P.FOLK_BODY.reachHero(f,actor.targets,1);
    actor.actualGrips=f.fore;
    actor.contact=f.fore.map((p,i)=>size(minus(p,actor.targets[i])));
    const grip=f.fore[1],hand=world(f,grip);
    w.hand=hand;
    if(held){
      const c=cos(f.yaw),s=sin(f.yaw);
      w.handAxis=[axis[0]*c-axis[1]*s,axis[0]*s+axis[1]*c,axis[2]];
      w.hRadius=radius;w.gripScale=f.rig.style.scale;
    }
    if(!close){
      const tip=plus(right,times(axis,spanNow));
      const armSpan=s*f.rig.style.sleeve;
      // 近处翻土时大个子会把柄尾收到胸前，短臂却需要露长些。握把随臂展选定一次。
      const reserve=({ridge:.105,rot:.079,rill:.076,shoal:.057}[w.verb]||0)*ease(1.132,.984,armSpan)+(w.verb==='ridge'?.012*ease(1.035,1.117,armSpan):0);
      const shaft=lengthFor(w.verb,s)+.226*s+(slim?0:.039*ease(.965,.89,f.rig.style.sleeve))
        +reserve+(w.verb==='vent'?.05:0);
      actor.fieldTool={tool,grip:right,tip,axis,radius,outer:radius-.00239*s,load,length:spanNow,shaft,both,slim,
        bottom:world(f,tip),tipGap:size(minus(tip,target)),active:t>=.276&&t<=.739};
    }
    if(pinch&&load>.067){
      // 抽苇纤与播种都捏在茎上。种实露在指尖的前面，送到苔床上才松开，让它落进土穴。
      const seed=tool==='seed',drop=seed?ease(.63,.749,t):0;
      const tip=seed?plus(grip,times(axis,.334)):grip;
      const tie=seed?null:local(f,P.DEPTH_WIND.tie(w.pin));
      actor.fieldTool={tool,grip,tip,axis,load,tie,drop,slim:true,pinch:true,radius:.021,
        tipGap:size(minus(tip,seed?plus(target,[0,0,.204]):target))};
    }
    // 眼睛看着受力处略靠掌心的一侧。低头看脚下的花，或抬眼看枝梢，都沿骨架求角度。
    const ray=minus(mix(target,grip,close?.124:.39),f.eye);
    const look=ease(.041,.267,t)*ease(.986,.737,t);
    const turn=clamp(atan2(ray[1],max(.487,ray[0])),-.35,.354);
    const tilt=clamp(atan2(ray[2],hypot(ray[0],ray[1])),-1.25,.26);
    actor.gaze={yaw:f.yaw+turn*look,pitch:fp.pitch+(tilt-fp.pitch)*look};
    actor.depthGrip={verb:w.verb,target:w.tip,hand,second:world(f,f.fore[0]),load,tool,phase:t};
  }
  function draw(m,actor){
    const data=actor.fieldTool;
    if(!data)return;
    const {tool,grip,axis,tip,length,slim,pinch,radius,both}=data;
    const f=actor.frame;
    const oak='#795039',bark='#503629',reed='#b9945d',dust='#d6bd83';
    const blue='#5d8081',blueDeep='#3d5458',bronze='#775444',rubbed='#98674a',iron='#758485';
    const U=cross([0,0,1],axis),V=cross(axis,U);
    const at=(x,y=0,z=0)=>world(f,plus(tip,plus(times(axis,x),plus(times(U,y),times(V,z)))));
    const rod=(pts,r,r1,c,mat=M.plank,n=7)=>P.CITY.rootLine(m,pts,r/K,r1/K,c,mat,n);
    if(pinch){
      const lift=clamp((data.load-.067)/.592),h=.021*lift;
      if(tool==='thread'){
        const anchor=world(f,data.tie);
        const mid=mix(at(.353),anchor,.471);
        mid[2]-=.257*lift;
        rod([at(-.159*lift),at(.132),at(.321),mid,anchor],h,.014*lift,'#bd9653',M.bark,7);
      }else{
        // 下落从果柄末端开始，指间的短茎留在掌内。
        const loose=data.drop*data.drop;
        rod([at(-.469),at(-.242),at(-.043)],h,.016*lift,'#af9155',M.bark,6);
        if(loose<1){
          const p=at(.026);
          p[2]-=.387*loose;
          const r=.088*lift;
          m.ball(...p,r/K,r*1.24,'#8b542b',M.bark,6,10);
          m.ball(...plus(p,[0,0,.057*lift]),r*.937/K,.048*lift,'#b08a58',M.bark,5,9);
          rod([plus(p,[0,0,.086*lift]),plus(p,[.024*lift,0,.145*lift])],.017*lift,.008*lift,'#a7a759',M.bark,5);
        }
      }
      return;
    }
    const rear=-data.shaft;
    const neck=min(.349,.38*length);
    // 皮条绕在刨薄的柄上，表皮就是握径。额外摞一层圆绳会刺进合拢的指节。
    // 收尾保留浅色压线，沿同一条螺旋起伏，折光不靠把握柄加粗来表达。
    const stock=data.outer,up=min(-neck-.08,rear+(both?1.501:.899));
    const runs=both?13:8,pitch=(up-rear-.077)/(runs+1.12);
    rod([at(rear-.012),at(up),at(-neck),at(-.036)],stock*.898,stock*.731,oak,M.plank,11);
    const rim=(x,r,tilt=0)=>Array.from({length:13},(_,j)=>{
      const a=j*PI/6;
      return at(x+pitch*tilt*(j/12-.5),r*cos(a),r*sin(a));
    });
    let last=rim(rear-.013,stock*.891);
    const strip=(ring,c,mat=M.bark)=>{
      for(let j=0;j<12;j++)m.quad(last[j],last[j+1],ring[j+1],ring[j],c,mat);
      last=ring;
    };
    for(let j=0;j<12;j++)m.tri(at(rear-.013),last[j+1],last[j],bronze,M.metal);
    strip(rim(rear-.004,stock),reed,M.metal);
    strip(rim(rear+.034,stock*.994),rubbed,M.metal);
    strip(rim(rear+.04+pitch*.52,stock*.893,1),bark);
    for(let j=0;j<runs;j++){
      const x=rear+.04+pitch*(j+.52);
      strip(rim(x+pitch*.178,stock*.982,1),j%4===0?dust:reed);
      strip(rim(x+pitch*.793,stock,1),j%2?oak:'#68402d');
      strip(rim(x+pitch,stock*.893,1),bark);
    }
    strip(rim(up+pitch*.204,stock*.915),bark);
    strip(rim(up+pitch*.359,stock*.87),bronze,M.metal);
    rod([at(-neck-.041),at(-neck+.038)],radius*1.26,radius*1.137,blueDeep,M.metal,8);
    const head=slim?.226:.31;
    if(tool==='fork'||tool==='hook'||tool==='pick'){
      const r=tool==='pick'?.068:.056;
      const material=tool==='pick'?M.metal:M.bark,c=tool==='pick'?iron:reed;
      rod([at(-neck+.049),at(-.106),at(0,.014,-.031),at(.056,.006,.073),at(.008,-.038,.167)],r,.021,c,material,7);
      if(tool==='fork')rod([at(-.179),at(-.114,.124,-.019),at(.036,.173,.078)],.051,.025,dust,M.plank);
    }else if(tool==='rake'){
      rod([at(-.194,-.223),at(-.153,0,.011),at(-.194,.223)],.049,.046,reed);
      for(let j=-2;j<=2;j++){
        rod([at(-.177,j*.105,.024),at(-.052,j*.117,-.047),at(.021,j*.126,-.124)],.034,.021,bark,M.plank,6);
      }
    }else if(tool==='brush'){
      const r=.091;
      rod([at(-neck),at(-.186)],r*1.08,r,bronze,M.metal,8);
      for(let i=0;i<13;i++){
        const a=i*2.4115,s=.091*Math.sqrt(i/13);
        rod([at(-.196,s*cos(a),s*sin(a)),at(-.063,s*cos(a),s*sin(a)),at(.033,s*.625*cos(a),s*.673*sin(a))],.027,.015,
          ['#f3d797','#f8e5b5','#b6895b'][i%3],M.bark,4);
      }
    }else if(tool==='mallet'||tool==='dibber'){
      const mallet=tool==='mallet',r=mallet?.134:.084;
      // 音石用包毡槌，菌床用削尖的小栎木锥，探到的末端与相应材料的表面共点。
      rod([at(-neck),at(-.192)],radius*.82,r*.579,oak);
      rod([at(-.214),at(-.157)],r*.636,r*.775,blueDeep,M.metal,9);
      let rim;
      for(const [x,factor,col] of [[-.171,.706,rubbed],[-.143,1,mallet?dust:reed],
        [-.067,mallet?1.02:.531,mallet?'#b59069':reed],[-.046,mallet?.649:.227,mallet?'#d0b98c':oak]]){
        const ring=Array.from({length:11},(_,i)=>at(x,r*factor*cos(.2*PI*i),r*factor*sin(.2*PI*i)));
        if(rim)for(let j=0;j<10;j++)m.quad(rim[j],rim[j+1],ring[j+1],ring[j],col,mallet?M.flat:M.plank);
        rim=ring;
      }
      // 斜着握时，平封端圈背离槌头的一侧会陷入敲击面。连到唯一的实际触点，保留圆顶。
      const end=at(0);
      for(let j=0;j<10;j++)m.tri(rim[j],rim[j+1],end,dust,mallet?M.flat:M.plank);
    }else if(tool==='ladle'){
      const p=(a,r)=>at(-.158+.207*r*cos(a),.193*r*sin(a),-.048+.106*r*r);
      for(let k=0;k<14;k++){
        for(let j=1;j<=3;j++){
          const a=k*PI/7,b=a+PI/7;
          if(j===1&&(k%5===1||k%5===2))continue;
          m.quad(p(a,(j-1)/3),p(a,j/3),p(b,j/3),p(b,(j-1)/3),k%4===0?reed:oak,M.plank);
        }
      }
    }else{
      // 木铲刃后宽前圆，舀砂的凹槽和苔铲薄唇共享木纹。锄刃向下折。
      const hoe=tool==='hoe',width=tool==='spline'?.083:hoe?.174:.187;
      const p=(i,j,side=0)=>{
        const a=i/5,b=j/3;
        const sweep=(1-b*b);
        return at((a-1)*head-(.091*a*b*b),b*width*(.38+.52*sin(1.95*a)+a*.163),
          (hoe?-.182*a*a:-.084*sweep*sin(2.521*a))+.013*a+side*.041);
      };
      for(let i=0;i<5;i++)for(let j=-3;j<3;j++){
        m.quad(p(i,j),p(i+1,j),p(i+1,j+1),p(i,j+1),i===4?rubbed:j===0||j===-1?reed:oak,M.plank);
        m.quad(p(i,j,-1),p(i,j+1,-1),p(i+1,j+1,-1),p(i+1,j,-1),i===4?iron:bark,M.plank);
        if(i===4)m.quad(p(5,j),p(5,j,-1),p(5,j+1,-1),p(5,j+1),iron,M.metal);
        if(j===-3||j===2){
          const b=j===2?3:-3;
          m.quad(p(i,b),p(i+1,b),p(i+1,b,-1),p(i,b,-1),blue,M.metal);
        }
      }
    }
  }
  P.DEPTH_HANDS={solve,bend,draw,toolOf,trail};
})();
