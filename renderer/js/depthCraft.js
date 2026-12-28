// 三处旧野外手艺沿用各自的生活账本。岩层只保留真实地点，旧岛编号不再供导航。
// build 在 Worker 内执行，不读取存档。回传三个工作点的站位、碰撞体和接触面。
(function depthCraft(){
  'use strict';
  const P=window.PP,{MAT:M,hex}=P.g3,{sin,cos,atan2,hypot,PI,min,max}=Math,T=PI*2;
  // 层内路标、工艺编号、正前方向、动作、相邻的生态操作位。
  const rooms={
    meadow:[4,'meadow',1,0,'scent',1],
    canopy:[6,'undergrove',0,-1,'spawnCap',2],
    grotto:[3,'cave',-1,0,'strike',1]
  };
  const edge=(L,pin)=>{
    const q=L?.craftData;
    return q&&q.pin===pin?.i&&pin===L.pins[q.pin]?q:null;
  };
  const arc=(a,b)=>Math.abs(atan2(sin(a-b),cos(a-b)));
  // 玩家瞄准某丛时尊重这个选择。只有地图查询和未瞄准时才给下一步建议。
  function get(L,pin,q,yaw){
    const C=edge(L,pin),F=P.FIELDWORK;
    if(!C||!F?.pieces)return null;
    const {id,verb,sites}=C,s=F.state(id);
    let i=F.guide(id,s),score=Infinity;
    if(i<0)i=F.revisit(id,s)?.i??0;
    if(q&&Number.isFinite(yaw)){
      for(const e of sites){
        const a=arc(atan2(e.v-q.v,e.u-q.u),yaw);
        const d=hypot(e.x-q.u,e.y-q.v);
        const v=a+.045*d;
        if(v<score){score=v;i=e.i;}
      }
    }
    const p=F.pieces(id)[i],label=F.action(p,s);
    return {id,verb,i,site:sites[i],revision:s.rev,code:s.code,label:label||p.nm,name:p.nm};
  }
  function use(L,pin,note,q,yaw,choice){
    const site=choice?.site,C=edge(L,pin);
    if(!C||!site||!q||!Number.isFinite(yaw)||choice.id!==C.id||choice.verb!==C.verb||
      C.sites[choice.i]!==site||!(hypot(q.u-site.x,q.v-site.y)<=1.25)||
      !(arc(atan2(site.v-q.v,site.u-q.u),yaw)<=.81))return null;
    const ground=L.ground(q.u,q.v);
    if(ground==null||!Number.isFinite(q.z)||Math.abs(q.z-ground)>1.75)return null;
    const result=P.FIELDWORK.atDepth(L,pin,choice,P.isle?.fpState?.()?.p);
    if(!result){note?.('这里刚有了变化，重新看看。',2400);return null;}
    let line=result.text||'';
    if(result.to&&!line.includes(result.to))line+=' · '+result.to;
    note?.(line,3950);
    return result;
  }
  function map(L,pin){
    const pick=get(L,pin);if(!pick)return '';
    const F=P.FIELDWORK,s=F.state(pick.id);
    return s.done&&!s.offer?F.revisit(pick.id,s)?.title||pick.name:pick.name+' · '+pick.label;
  }
  function harvest(L,pin){
    const spec=rooms[L.id];
    if(!spec||pin.kind!=='work'||pin.at!==spec[5])return '';
    const choice=get(L,L.pins[spec[0]]);
    if(!choice||P.FIELDWORK.state(choice.id).done)return '';
    return '到'+L.pins[spec[0]].name+'，'+choice.label;
  }
  function aim(L,pin,t,choice){
    const C=edge(L,pin),site=choice?.site;
    return C&&site&&C.sites[choice.i]===site?(P.DEPTH_HANDS?.trail?.(site,C.verb,t)??site.hit.slice()):null;
  }
  // 绘制坐标以旅人面前为深度正向，右侧为横向。三个项目的实物和接触点共用此坐标。
  const p=(s,d,x,z)=>[s.u+d*s.a-x*s.b,s.v+d*s.b+x*s.a,s.z+z];
  const add=(a,x,y,z)=>[a[0]+x,a[1]+y,a[2]+z];
  const radial=(a,n,r,z)=>add(a,r*cos(n),r*sin(n),z);
  const mix=(a,b,f)=>a.map((v,i)=>v+(b[i]-v)*f);
  const tone=(c,f)=>hex(c).map(k=>min(1,k*f));
  const bead=(m,a,r,h,c,n=6)=>m.ball(...a,r,h,c,M.flat,3,n);
  const stem=(m,a,b,r,R,c,v=M.bark,n=5)=>m.stem(a,b,r,R,c,v,n);
  // 普通 stem 只出侧壁。敲击面、花药和菌床伤口还需要真正封住工具末端落下的地方。
  function capped(m,a,b,r,R,c,d,v,n){
    stem(m,a,b,r,R,c,v,n);
    const d0=b.map((x,i)=>x-a[i]),len=hypot(...d0);
    const z=d0.map(x=>x/len);
    const x=Math.abs(z[2])<.9?[z[1],-z[0],0]:[0,z[2],-z[1]];
    const l=hypot(...x);for(let i=0;i<3;i++)x[i]/=l;
    const y=[z[1]*x[2]-z[2]*x[1],z[2]*x[0]-z[0]*x[2],z[0]*x[1]-z[1]*x[0]];
    const at=t=>b.map((q,j)=>q+R*(cos(t)*x[j]+sin(t)*y[j]));
    for(let j=0;j<n;j++)m.tri(b,at(T*j/n),at(T*(j+1)/n),d,v);
  }
  function marked(m,i,fn){
    const k=m.pick,s=m.sway;m.pk(7920+i);
    try{fn();}finally{m.pk(k);m.sway=s;}
  }
  function leaf(m,a,b,width,bend,c,h){
    const d=atan2(b[1]-a[1],b[0]-a[0]),mid=mix(a,b,.477);
    const l=radial(mid,d-PI*.5,width,0),r=radial(mid,d+PI*.5,width,0),vein=add(mid,0,0,bend);
    m.tri(a,l,vein,c,M.flat).tri(a,vein,r,tone(c,.89),M.flat);
    m.tri(l,b,vein,h,M.flat).tri(vein,b,r,tone(h,1.06),M.flat);
  }
  const petals=['#bb675d','#d2a059','#7986a2','#d48959','#83a28b','#9a7082'];
  const tips=['#e9b6a0','#efd393','#adbed2','#e7b489','#b5c69d','#d1aaba'];
  // 近处的花从心部向外铺开，内瓣深，圆缺和翻边留在可见的外轮廓。
  function corona(m,top,j,r){
    const n=[5,9,6,8,6,7][j];
    for(let k=0;k<n;k++){
      const a=k*T/n+j*.583,len=r*(1+.13*cos(k*4.4)),off=r*(.31+.183*sin(k*1.9));
      const tip=radial(top,a,len,off),w=r*1.91/n;
      if(r<.176){
        const middle=radial(top,a,len*.677,off*.726);
        const l=radial(middle,a-1.541,w*1.28,off*.18),b=radial(middle,a+1.543,w*1.23,.003);
        const left=radial(tip,a-1.996,w*.691,off*.17),right=radial(tip,a+1.956,w*.734,.016);
        m.tri(top,l,b,petals[j],M.flat).quad(l,left,right,b,tips[j],M.flat).tri(left,tip,right,tips[j],M.flat);
      }else{
        const spread=(q,x,z)=>radial(radial(top,a,len*q,z),a+1.571,w*x,0);
        const a0=spread(.63,-1,off*.69),a1=spread(.68,1,off*.88),vein=spread(.62,-.06,off*.31);
        const l=spread(.929,-.77,off*1.13),b=spread(.963,.65,off+.011);
        const mid=spread(j===0?.947:1.073,.082,off+.024);
        m.tri(top,a0,vein,petals[j],M.flat).tri(top,vein,a1,tone(petals[j],.91),M.flat);
        m.quad(a0,l,mid,vein,tips[j],M.flat).quad(vein,mid,b,a1,tone(tips[j],.946),M.flat);
        const rib=mix(top,vein,.26);
        m.tri(rib,spread(.61,-.13,off*.324+.004),spread(.831,-.052,off*.789+.005),tone(tips[j],.916),M.flat);
      }
    }
    bead(m,top,r*.32,r*.51,j===1?'#aa6430':'#d3aa66');
  }
  // 叶片的主脉带动两侧下垂。老叶局部收窄至脉旁，保留真实缺口。
  function blade(m,root,tip,width,arc,s,nibbled){
    const a=atan2(tip[1]-root[1],tip[0]-root[0]);
    const point=t=>add(mix(root,tip,t),0,0,sin(PI*t)*arc);
    const u=point(.19),v=point(.54),w=point(.87);
    for(const sign of [1,-1]){
      const theta=a+sign*PI/2;
      const a0=radial(u,theta,width*.621,-.052),a1=radial(v,theta,width,-.032),a2=radial(w,theta,width*.581,-.019);
      const c=tone(s[0],sign>0?1:.886),h=tone(s[1],sign>0?1:.929);
      const f=(x,y,z,c)=>sign===1?m.tri(x,y,z,c,M.flat):m.tri(x,z,y,c,M.flat);
      f(root,u,a0,c);f(u,v,a0,c);f(a0,v,a1,c);
      if(sign===-1&&nibbled){
        const bite=mix(mix(v,w,.411),mix(a1,a2,.416),.21);
        const left=mix(a1,a2,.183),right=mix(a1,a2,.642);
        f(v,bite,a1,h);f(a1,bite,left,h);f(v,w,bite,h);f(bite,w,right,h);f(right,w,a2,h);
      }else{f(v,w,a1,h);f(a1,w,a2,h);}
      f(w,tip,a2,h);
    }
  }
  function flowers(m,s){
    const j=s.i,n=[10,8,11][j],h=s.H,base=p(s,.042,0,-.26);
    for(let k=0;k<n;k++){
      const a=k*2.396+j*.78,len=.27+.334*(1+sin(a*1.928))*.5;
      const root=radial(base,a,len*.2,.234);
      const joint=radial(root,a,len*.38,(k===0?h:1.018+.379*sin(k*5.927))*.76);
      const tip=k?radial(root,a,len,(j===1?1.188:1.521)+.694*cos(k*3.7-j)):p(s,-.201,0,h);
      const hinge=mix(joint,tip,.718);
      stem(m,base,joint,.026,.018,'#637045');stem(m,joint,tip,.018,.011,'#859351');
      leaf(m,joint,radial(joint,a-.356,.329,.219),.062,.154,'#59613f','#8f934f');
      leaf(m,mix(base,joint,.731),radial(joint,a+1.342,.268,.278),.053,.094,'#586339','#a6a669');
      if(!k)continue;
      if(k%3)corona(m,tip,j,.128+.033*sin(k*2.47));
      else{
        stem(m,hinge,radial(tip,a+.49,.076,-.119),.017,.01,'#8a9356');
        bead(m,tip,.048,.154,'#a5a658');bead(m,add(tip,0,0,.083),.041,.121,tips[j]);
      }
    }
    for(let k=0;k<9;k++){
      const root=add(base,0,0,.176);
      blade(m,root,radial(root,k*2.414+j,.32+.194*cos(2.879*k),.86+.49*sin(k*1.767)),.065+.022*cos(6.472*k),.261,
        ['#455436',s.i===2?'#96a268':'#839053'],k%3===1);
    }
    const cap=p(s,-.201,0,h);corona(m,cap,j,.278);
    capped(m,cap,s.hit,.079,.033,'#ddaa55','#f5d77f',M.flat,6);
    for(let k=0;k<9;k++){
      const end=radial(cap,k*T/9,.082,.128+.031*sin(k*2.8));
      stem(m,cap,end,.009,.006,'#ae713d',M.flat,3);
      bead(m,end,.015,.044,'#dfc08a',4);
    }
  }
  // 每块菌床的树皮裂口和子实体共用一块创面，切口背面露着潮湿的年轮。
  function bed(m,s){
    const j=s.i,h=s.H,b=p(s,.081,.091*(1-j),-.49);
    const top=p(s,[.196,.043,.18][j],.167*(j-1),h+[-.213,.176,.363][j]);
    const root=p(s,.085,0,h-.86),face=p(s,-.283,0,h);
    const center=mix(root,top,.42),r=[.328,.387,.286][j];
    for(let n=0;n<14;n++){
      const a=n*T/14,c=(n+1)*T/14;
      const layer=(t,o,u=0)=>radial(t?top:b,o,r*(t?.95:1.067)+.019*sin(3*o+j)+.021*sin(6*o-j),t?.139*sin(o*2+j)+.397*(j-1)*cos(o)+u:0);
      const A=layer(0,a),B=layer(0,c),C=layer(1,c),D=layer(1,a);
      const line=tone(j===2?'#464938':j?'#594333':'#604f3b',.873+.173*sin(n*4.473));
      m.quad(A,B,C,D,line,M.bark);
      m.tri(top,D,C,tone('#a87e5c',.82+.13*cos(1.2*n)),M.bark);
      if(n%2){
        const start=mix(A,D,.084),curl=mix(A,D,.831),crown=mix(A,D,.917);
        stem(m,start,curl,.041,.018,'#382f28');
        stem(m,mix(start,curl,.759),crown,.028,.008,'#715a3e',M.bark,4);
      }
      const bark=layer(1,a,.012);
      stem(m,mix(bark,top,.092),mix(layer(1,c,.012),top,.092),.014,.014,'#c89463');
      stem(m,mix(bark,top,.47),mix(layer(1,c,.012),top,.47),.009,.009,'#805039');
      if(n%4===j)stem(m,bark,mix(bark,top,.727),.027,.005,'#4e392f');
      const toe=mix(A,D,.333);
      stem(m,toe,radial(b,a,.432,.379),.084,.129,'#524337');
      const d=mix(A,D,.628+.234*sin(n*1.93));
      if(n%3===0||j===2){
        bead(m,d,.112,.179,n%2?'#71743c':'#59633c');
        for(let k=-1;k<=1;k++)leaf(m,d,radial(d,a+k*.617,.199,.092),.057,.112,'#516144','#8b9c5b');
      }
    }
    // 成熟菌床背阴处积苔。中间年轮上掰开的薄木片，较老的梢端枯枝存着一截。
    if(j===1){
      for(let k=0;k<5;k++){
        const e=mix(top,radial(top,1.33*k,.291,.144*sin(k*2.91)),.74);
        const chip=radial(e,k*1.33+.161,.031,.099+.207*sin(k*3.764));
        stem(m,add(e,0,0,-.221),chip,.046,.013,'#957252',M.bark,4);
      }
    }else if(j===2){
      const low=p(s,.093,.127,h-.274),twig=p(s,.232,.373,h+.363);
      stem(m,low,twig,.09,.047,'#4a422f');
      for(let k=0;k<4;k++){
        const a=k+1.616,b=mix(low,twig,.98-k*.09);
        blade(m,b,radial(b,a,.224+.087*sin(a),.217+.161*cos(k)),.069,.156,['#41604a','#a4a766'],k===1);
      }
      for(let k=0;k<4;k++){
        const a=1.81*k,b=radial(top,a,.131,.156*cos(a));
        bead(m,add(b,0,0,-.046),.126,.211,k%2?'#526942':'#777f4f');
      }
    }
    stem(m,center,face,.139,.083,'#684838');
    capped(m,face,mix(face,s.hit,.919),.104,.118,'#a77f5a','#ba9165',M.bark,8);
    capped(m,face,s.hit,.049,.073,'#48322e','#563a36',M.bark,7);
    if(!j){
      for(let k=0;k<5;k++){
        const head=radial(top,1.201*k,.129+.057*sin(k*2),.274+.25*sin(k*2.17));
        stem(m,top,head,.049,.032,'#b9ad86');
        hood(m,head,.157+.072*sin(k*2.81),1,true);
      }
    }
  }
  function hood(m,a,r,k,close=false){
    const skin=['#846449','#9d604a','#687692','#9d8861'][k],gills=['#cab990','#e3c698','#a8d1c2','#d6c18f'][k];
    const center=add(a,0,0,-r*.189),tip=add(a,.059*r,0,r*1.174);
    const rim=x=>radial(a,x,r+.045*r*cos(x*3),r*(.182+.09*cos(x*3)));
    for(let j=0;j<10;j++){
      const A=rim(j*T/10),B=rim((j+1)*T/10),c=m.sway;
      if(close){
        const mid=v=>radial(a,v,.827*r,.966*r+.07*r*sin(v*3.109));
        const C=mid(j*T/10),D=mid((j+1)*T/10);
        m.quad(A,B,D,C,tone(skin,.9+.104*cos(j*2.4)),M.flat);
        m.tri(C,D,tip,tone(skin,1.01+.059*sin(j*1.767)),M.flat);
        const g=radial(a,j*T/10,.84*r,.019*r);
        m.tri(center,A,g,gills,M.flat);
      }else m.tri(A,B,tip,tone(skin,.949+.143*sin(j*2.183)),M.flat);
      m.sway=-993;
      m.tri(B,A,center,tone(gills,j%2?.854:1),M.flat);
      m.sway=c;
    }
  }
  // 水线以下有旧的流石裙，潮线处呈淡色。三处从矮的斜肩过渡到有分叉的尖峰。
  // 节奏用厚薄不等的沉积纹辨认。亮面与常态纹理取完全相同的曲线。
  function stratum(s,i,z,pad=0){
    const j=s.i,h=s.H,q=i*T/16;
    const above=max(0,(z-h)/[.864,1.673,2.341][j]);
    const ramp=sin((.382+i)*5.126+j*2.4);
    const r=[.379,.348,.301][j]+.041*sin(q*3-j)+.017*ramp+.021*sin(z*7.22+j+q);
    const tier=min(1,max(0,z/h));
    const bend=(1-tier)*cos(q-.5*j);
    const cut=.047*cos(q*3+j)+.038*cos(5*q-z*1.38);
    const growth=1+.374*(1-tier)+above*(j===1?.19:-.228);
    const crown=1-Math.pow(min(1,above),j===0?6:j===1?3.8:2.31)*.967;
    const radius=(r+cut)*growth*crown+pad;
    return p(s,cos(q)*radius+above*[.197,-.019,.223][j]+.064*bend,
      sin(q)*radius+[.154,-.154,.152][j]*above+.083*bend,
      z+(1-above**3)*(.067*sin(q*2+j)+.039*ramp+.034*cos(z*3.62+q)+above*.101*cos(q+2.63*j)));
  }
  function band(s,i,k,pad=0){
    const z=s.H+.174+k*.183+.081*cos(i*.817+k),arr=s.layers;
    const j=arr.findIndex(x=>x>z),a=arr[j-1],b=arr[j],t=(z-a)/(b-a);
    return mix(stratum(s,i,a,pad),stratum(s,i,b,pad),t);
  }
  function flow(m,a,r,h,k){
    const n=8,base=add(a,0,0,-.254);
    let ring;
    for(const [f,w,col] of [[-.04,1.05,'#374855'],[.36,.813,'#4c6266'],[.727,.687,'#526e70'],[.916,.46,'#688384'],[1,.108,'#899d94']]){
      const mid=add(base,r*.41*f*cos(k),r*.32*f*sin(k),f*h);
      const row=Array.from({length:n},(_,i)=>radial(mid,i*T/n,r*w*(1+.176*cos(i*2.391+k)),f*r*.277*cos(i+k)));
      if(ring)for(let i=0;i<n;i++){
        const j=(i+1)%n;
        m.quad(ring[i],ring[j],row[j],row[i],tone(col,1+.082*sin(k+i*1.387)),M.rock);
      }
      ring=row;
    }
    for(let i=2;i<n;i++)m.tri(ring[0],ring[i-1],ring[i],'#a3b8a0',M.rock);
  }
  function pipes(m,s,L){
    const j=s.i,h=s.H,H=h+[.864,1.673,2.341][j];
    const water=(L.water(s.u,s.v)??s.z)-s.z;
    let old;
    const base=water<.241?.241:water;
    s.layers=[];
    for(const [z,c] of [[-.454,'#363c45'],[base-.19,'#3c524e'],[base-.038,'#56685f'],
      [base+.061,'#818779'],[base+.244,'#636d68'],[h-.31,'#48545c'],[h+.058,'#526470'],
      [h+.238,'#5d6d6e'],[h+.431,'#566877'],[h+(H-h)*.72,'#6a7f7b'],
      [H-.112,'#768780'],[H,'#94a094']]){
      s.layers.push(z);
      const ring=Array.from({length:16},(_,n)=>stratum(s,n,z));
      if(old)for(let n=0;n<16;n++){
        const k=(n+1)%16;
        const shade=tone(c,.988+.133*cos(n*1.491+j));
        m.quad(old[n],old[k],ring[k],ring[n],shade,M.rock);
      }
      old=ring;
    }
    for(let n=2;n<16;n++)m.tri(old[0],old[n-1],old[n],'#aab198',M.rock);
    for(let k=0;k<=j;k++){
      for(let n=3+k%2;n<13-k%3;n++){
        const cap=i=>band(s,i,k,.023),drop=i=>add(band(s,i,k,-.009),0,0,-.042-.091*sin(i*1.592+k)**2);
        const rim=i=>add(band(s,i,k,-.013),0,0,.047);
        m.quad(drop(n),drop(n+1),cap(n+1),cap(n),n%2?'#818679':'#919887',M.rock);
        m.quad(cap(n),cap(n+1),rim(n+1),rim(n),'#a2a389',M.rock);
      }
    }
    // 细小的析出沿渗流向下聚集。中央保留一小块磨得光滑的实心敲击面。
    for(let n=1;n<16;n++){
      if(n>=7&&n<=9)continue;
      let v=stratum(s,n,H-.198);
      for(const z of [h+.464,h-.319,base+.124]){
        const end=stratum(s,n,z);
        stem(m,v,end,.016+.02*cos(n*.719)**2,.012,n%3?'#728681':'#879690',M.rock,4);v=end;
      }
      if(n%2){
        const A=stratum(s,n,base+.041,.017);
        const B=add(A,0,0,.092+.411*cos(n*2.39)**2);
        stem(m,A,B,.042,.019,'#94a299',M.rock,4);
      }
    }
    capped(m,p(s,-.221,0,h),s.hit,.139,.091,'#8c9283','#b9b89c',M.rock,10);
    for(let k=0;k<2+j;k++){
      const a=2.394*k+j;
      const root=radial(p(s,.053,0,0),a,.294+.042*sin(a),0);
      flow(m,root,.127+.043*sin(5.487*k+.271),1.128+.68*cos(k*1.873)**2+water,k+.194);
    }
    if(j){
      const start=p(s,.023,j===1?-.285:.313,h*.387);
      flow(m,start,j===1?.182:.139,h*(j===1?1.043:1.259),j+2.713);
    }
  }
  // 不把配景种在统一水平面上。根脉、潮纹、茎叶和碎石各自读三角网的实高。
  // 近端只留扁叶、碎石和落瓣，背面才长出蕨、支穗及菌伞，让出走过去用工具的空间。
  function setting(m,L,pin,sites,id){
    const flower=id==='meadow',wood=id==='undergrove';
    const {a,b}=sites[0],at=(d,x,h=0)=>{
      const u=pin.u+d*a-x*b,v=pin.v+d*b+x*a;
      return [u,v,L.ground(u,v)+h];
    };
    const base=(t,h)=>[t[0],t[1],L.ground(t[0],t[1])+h];
    const hue=flower?['#5b6740','#92925a']:wood?['#365648','#74855b']:['#345650','#6f8470'];
    const mineral=flower?'#8a806c':wood?'#585f4c':'#536573';
    function stone(v,r,z,k){
      const n=7,angle=k*2.267,scale=.53+.182*cos(k*2.372),t=base(radial(v,angle,r*.211,0),z);
      const s=(j,h,f)=>{
        const q=j*T/n,rad=r*f*(1+.164*sin(3*q+.179*k)+.126*cos(2*q-k));
        const A=radial(v,angle,rad*cos(q)+.21*(f-1)*r,0);
        const x=radial(A,angle+PI/2,rad*scale*sin(q),0);
        return base(x,z*(h+.242*sin(k+1.71*j)));
      };
      const fill=.929+.173*cos(k*1.541),save=m.sway;
      m.sway=flower?-995:-994;
      for(let i=0;i<n;i++){
        const l=s(i,-.41,1),r=s(i+1,-.41,1);
        const A=s(i,.617,.59),B=s(i+1,.617,.59);
        m.quad(l,r,B,A,tone(mineral,fill*(.889+.084*cos(i*2.66+k))),M.rock);
        m.tri(A,B,t,tone(mineral,fill*(1.036+.074*sin(i*.561))),M.rock);
      }
      m.sway=save;
    }
    const seed=k=>phase(sin(k*36.718+1.37)*851);
    // 每丛受坡度和风向影响，近处的落瓣沿根脚聚集。碎屑不借材质平铺。
    for(let k=0;k<107;k++){
      const t=k*2.401,d=2.72+1.44*sin(t)*(.142+.874*seed(k));
      const x=3.302*cos(t)*(.169+.793*seed(k-367)),v=at(d,x,-.084);
      if(hypot(d,x)>3.721||d<1.772||hypot(d-.457,max(0,Math.abs(x)-1.49))<1.329)continue;
      if(!flower&&!wood){
        if(k%2||d<1.42)stone(v,.045+.121*seed(k+72),.061+.113*seed(k*.217),k);
        if(k%5)continue;
      }
      if(k%4===1){
        const c=wood?'#866543':flower?k%3?'#d7c495':'#c69275':'#7c966d';
        const h=base(v,-.016),l=base(radial(v,t,.141+.082*seed(k),0),.023);
        leaf(m,h,l,.021,.043,c,c);
        if(k%3===1)leaf(m,h,base(radial(v,t+.694,.137,0),.067),.031,.051,c,c);
        continue;
      }
      const h=d<1.822?.147:flower?.354:.286;
      for(let j=0;j<(wood?3:6);j++){
        const q=j*1.734+t,f=seed(77*k-j),w=.138+.152*seed(171*k+j);
        const end=radial(v,q,w,h*(1+.928*f));
        if(wood&&j===0||flower&&j%5===1)blade(m,v,end,.049+.018*f,.082,hue,k%4===0);
        else leaf(m,v,end,wood?.041:.018,.077,wood||!flower?hue[0]:k%2?'#676a3f':'#647548',hue[1]);
      }
    }
    if(flower){
      for(let k=0;k<16;k++){
        const d=1.833+1.691*seed(k*3.455),v=at(d,cos(k*2.22)*1.977);
        stone(v,.112+seed(k+.611)*.257,.061+seed(k+69)*.147,k);
      }
      // 花枝的背光面有旁生的穗，花、半开和闭合的种荚分散在斜坡上。
      for(let k=0;k<17;k++){
        const d=2.633+1.016*seed(k*3.111),x=cos(k*1.561)*1.896;
        if(hypot(d,x)>3.828)continue;
        const v=at(d,x,-.087),head=radial(v,.526+.761*sin(k),.211,.638+.646*seed(k+65));
        stem(m,v,head,.014,.008,'#676e44',M.bark,3);
        for(const side of [-1,1]){
          const q=k*3.329+1.72*side,low=mix(v,head,.277);
          blade(m,low,radial(low,q,.217,.314),.042,.079,hue,k%4===0);
        }
        if(k%3===0){
          corona(m,head,k%2,.069+.052*seed(4*k+13));
        }else for(let i=0;i<7;i++){
          const q=i*2.394+k,mid=mix(v,head,.756+i*.039),tip=radial(mid,q,.043,.114);
          leaf(m,mid,tip,.029,.016,'#8f8553',i<4?'#aa975e':'#d1b979');
        }
      }
      // 三株旁逸的新梗沿不等长的分叉伸出，折痕下留着前一茬花的萼片。
      for(const s of sites)for(let k=0;k<3;k++){
        const q=s.i+k*2.396;
        const v=p(s,.031,0,-.061),root=radial(v,q,.241,.763);
        const mid=radial(root,q+.496,.052,.501),tip=radial(mid,q,.123,.234+.343*seed(4*k+s.i));
        stem(m,v,root,.022,.018,'#647247');stem(m,root,mid,.018,.014,'#667649');stem(m,mid,tip,.014,.01,'#829152');
        blade(m,root,radial(root,q,.268,.342),.071,.136,hue,k===s.i);
        if(k===1)corona(m,tip,s.i,.139);
        else{
          const t=add(tip,0,0,.084);
          for(let i=0;i<5;i++)leaf(m,tip,radial(t,T*i/5,.056,.056+.066*k),.026,.025,'#5c633d',k?'#bbac6b':tips[s.i]);
        }
      }
    }else if(wood){
      // 旧倒木沿等高线伏在地里。每一条根的收尾都扎回斜坡，细白菌丝贴着朽皮进入苔下。
      for(let j=0;j<3;j++){
        const s=sites[j];
        for(let k=0;k<7;k++){
          const angle=atan2(s.b,s.a)+T*(k+.132*j)/7;
          const root=p(s,.08,0,.239),u=base(radial(root,angle,.396,0),.057);
          const end=base(radial(root,angle+.33*sin(4*k),.638+.17*cos(1.674*k),0),-.103);
          stem(m,root,u,.17,.093,'#4f4034');stem(m,u,end,.093,.027,'#62523a');
          const middle=mix(u,end,.34);
          for(let i=0;i<4;i++){
            const a=angle+2.42*i;
            leaf(m,u,radial(u,a,.12+.072*sin(i),.116+.096*cos(k*i)),.042,.073,hue[0],hue[1]);
          }
          const start=mix(root,u,.81),point=add(u,0,0,.21);
          stem(m,add(start,0,0,.237),point,.008,.006,'#b39e6a',M.flat,3);
          stem(m,point,base(radial(middle,angle+.31,.173,0),-.036),.007,.003,'#ab9c76',M.flat,3);
        }
      }
      for(let k=0;k<12;k++){
        const d=1.936+1.382*seed(6.1*k),v=at(d,sin(k*1.746)*2.216);
        stone(v,.13+.224*seed(k),.084+.161*seed(k+54),k);
      }
      for(let k=0;k<9;k++){
        const x=2.214*cos(k*2.41),d=2.327+.661*(1+sin(2.41*k));
        const root=at(d,x,-.047),theta=k*1.412;
        const tip=radial(root,theta,.389,.714+.51*seed(k));
        const arc=t=>add(mix(root,tip,t),0,0,.211*sin(t*PI));
        for(let i=0;i<7;i++){
          const off=i/7,f=arc(off),l=arc(off+1/7);
          stem(m,f,l,.018-.0018*i,.016-.0018*i,'#939558',M.bark,3);
          for(const side of [-1,1]){
            const h=side*1.187+theta,q=radial(f,h,.064+.18*sin(off*PI),.079+.032*cos(k+off));
            leaf(m,f,q,.044,.035,hue[0],i>4?'#aca964':'#718257');
          }
        }
      }
      for(let k=0;k<6;k++){
        const v=at(2.39+.301*seed(k),k%2?2.04-.225*seed(k):-.701+.261*seed(k),-.064);
        const head=radial(v,k,.027,.29+.349*seed(13+k));
        stem(m,v,head,.027,.017,'#ab9b72');
        hood(m,head,.076+.071*seed(k),k%3,true);
      }
    }else{
      // 泉道冲刷留下的叠层薄壳。上缘顺着实际水面退台，断开的小碗汇在石笋根脚。
      for(const s of sites){
        for(let k=0;k<6;k++){
          const q=2.398*k+.173*s.i;
          const axis=radial([s.u,s.v,s.z],q,.284+.141*seed(k+5*s.i),0);
          const baseZ=L.ground(axis[0],axis[1]);
          const line=L.water(axis[0],axis[1]);
          const rim=max(baseZ+.162,min((line??baseZ)+.051,s.z+.579));
          const origin=[axis[0],axis[1],rim-.111];
          const ring=(j,r,h)=>radial(origin,q+T*j/9,r*(1+.193*sin(1.919*j)),h+.054*cos(4.64*j));
          const R=.205+.139*seed(k*2+s.i);
          for(let i=0;i<9;i++){
            const A=ring(i,R,.034),B=ring(i+1,R,.034),C=ring(i,R-.027,.096),D=ring(i+1,R-.027,.096);
            m.quad(base(A,-.083),base(B,-.083),B,A,'#496263',M.rock);
            m.quad(A,B,D,C,'#9aa48e',M.rock);
            m.tri(origin,C,D,'#6e857c',M.rock);
          }
        }
      }
      for(let k=0;k<10;k++){
        const v=at(2.491+.616*sin(k*1.372),2.367*cos(2.481*k),-.123);
        flow(m,v,.061+.093*seed(k),.514+.146*seed(k),k);
      }
    }
  }
  // 不另盖一块草坪。把母岩的近地颜色染成腐叶、草根和湿泥，边缘随真实种丛消散。
  function bank(m,pin,sites,id){
    const warm=id==='meadow',deep=id==='cave';
    for(let i=0;i<m.m.length;i++){
      if(m.m[i]!==M.soil||m.w[i]!==-995)continue;
      const j=3*i,x=m.p[j],y=m.p[j+1],u=x-pin.u,v=y-pin.v;
      if(u*u+v*v>18.49)continue;
      let d=1e3;for(const s of sites)d=min(d,hypot(x-s.u,y-s.v));
      const f=.147*sin(2.163*x+y)+.162*sin(1.77*y-.43*x);
      const e=max(0,min(1,(4.3-hypot(u,v))/1.1))*max(0,min(1,(2.454-d+f)*.674));
      const dark=e*(1+.211*cos(1.247*u+1.557*v));
      const scale=deep?[.327,.092,.146]:warm?[.364,.088,.436]:[.512,.222,.401];
      for(let n=0;n<3;n++)m.c[j+n]*=1-dark*scale[n];
    }
  }
  function build(m,L){
    const spec=rooms[L.id];if(!spec)return;
    const [i,id,a,b,verb]=spec,pin=L.pins[i],yaw=atan2(b,a);
    if(!pin)return;
    const C=L.craftData={id,pin:i,verb,sites:[]};
    for(let j=0;j<3;j++){
      // 近远错开。站位随工作面一起沿坡移动，掌心到器具的相对距离保持一致。
      const d=({meadow:[2.263,2.851,2.451],canopy:[2.711,2.311,2.914],grotto:[2.232,2.754,2.327]})[L.id][j];
      const r=[-1.381,.052,1.286][j];
      const u=pin.u+d*a-r*b,v=pin.v+d*b+r*a;
      const x=u-2.07*a,y=v-2.07*b,z=L.ground(u,v),foot=L.ground(x,y);
      const H=max(1.853,foot-z+2.317+.163*(j-1)),s={i:j,u,v,z,a,b,x,y,yaw,H};
      C.sites.push(s);
      const flower=id==='meadow',log=id==='undergrove';
      s.hit=flower?p(s,-.276,0,H+.147):p(s,log?-.413:-.447,0,H);
      marked(m,j,()=>flower?flowers(m,s):log?bed(m,s):pipes(m,s,L));
      // 以展开花冠、残枝和潮纹外缘为界。相邻的根团可以相接，但人不能从中间穿过去。
      s.r=flower?[.822,.822,.864][j]:log?[.638,.648,.677][j]:[.758,.693,.712][j];
      L.solids.push({u,v,r:s.r,z:z-.41,h:H+(flower?1.029:log?1.544:2.839)});
    }
    bank(m,pin,C.sites,id);
    setting(m,L,pin,C.sites,id);
  }
  const phase=(u)=>u-Math.floor(u);
  function pollen(m,s,dye,t,open,rain,growth){
    if(dye){
      const head=p(s,-.054,.196,s.H+.312);
      stem(m,p(s,-.072,0,s.H-.112),head,.021,.013,'#727943');
      corona(m,head,dye,.204);
      for(let i=0;i<growth;i++){
        const side=p(s,.091+.054*i,-.164-.081*i,s.H-.253+.199*i);
        stem(m,p(s,-.072,0,s.H-.112),side,.014,.009,'#727943',M.bark,4);
        corona(m,side,dye,.085);
      }
    }
    if(open){
      const wing=sin(t*35.1)*.102;
      const tilt=2.826*t,hover=sin(tilt*.415)*.183;
      const e=radial(s.hit,.842*t,.22+.127*hover,.262+.193*cos(tilt)+hover);
      const a=radial(e,tilt,.054,0),b=radial(e,tilt,-.054,0);
      stem(m,a,b,.027,.032,'#734834',M.flat,5);
      stem(m,mix(a,b,.32),mix(a,b,.61),.031,.034,'#e8a244',M.flat,5);
      for(const c of [-1,1])leaf(m,e,radial(e,tilt+c*1.823,.081,.066+wing),.029,.018,'#c5caac','#e2e1c2');
    }
    if(rain>.429){
      const point=radial(p(s,-.201,0,s.H),s.i*.583,.222,.056);
      bead(m,point,.021,.066,'#cfd8cb',4);
    }
  }
  function tuft(m,s,k,growth,t){
    if(!k)return;
    const n=1+2*min(3,growth);
    for(let i=0;i<n;i++){
      const theta=i*2.396;
      const a=p(s,-.367,.045*sin(theta),s.H+.035*cos(theta));
      const b=p(s,-.455-.058*(i%3),i?.212*sin(theta):.01,s.H+(i?.305*cos(theta):.273));
      stem(m,a,b,.023,.017,'#bab58f');
      hood(m,b,i?.078:.122,k);
      if(i<2){
        const f=phase(.137*t+.403*i);
        const spot=add(b,.08*sin(t*.623+i),.097*cos(.47*t+i),-.596*f);
        const c=m.sway;m.sway=-993;
        bead(m,spot,.011,.032,'#b9c99c',4);
        m.sway=c;
      }
    }
  }
  function hum(m,s,t,answer,growth){
    const c=m.sway;m.sway=-993;
    const h=.44+.56*sin(t*2.736);
    const color=answer?tone('#9ad6c2',.81+.179*h):'#627c84';
    const x=s.i,H=s.H;
    for(let k=0;k<=x;k++){
      for(let j=7;j<9;j++)stem(m,band(s,j,k,.022),band(s,j+1,k,.022),.012,.013,color,M.flat,3);
    }
    // 成奏后，湿石上会长出细小的浅色晶芽。按富集程度从下往上长，离开再来仍在。
    for(let k=0;k<growth;k++){
      const a=p(s,-.249,.184-.143*k,H-.383-.208*k);
      const b=p(s,-.508,.245-.19*k,H-.237-.227*k);
      stem(m,a,b,.035,.069,'#77a49e',M.flat,4);
      stem(m,b,add(b,-s.a*.035,-s.b*.035,.14),.069,.002,'#a6bb9e',M.flat,4);
    }
    m.sway=c;
  }
  // 风倒木根下、倒伏花茎间和水蚀台上藏着旧物。每日第一轮若图册尚有空位，
  // 只收走眼前这一件。换层、只看地图、做到一半离开都不会换下一件。
  function find(m,L,s,key){
    const x=.286*(s.i===1?1:-1);
    const a=p(s,-.433,x,.682),top=L.ground(a[0],a[1])??s.z;
    a[2]=max(top,L.water(a[0],a[1])??top)+.127;
    const stone=key==='glowshroom'||key==='batbadge'||key==='amber';
    const foot=add(a,.098*s.a,.098*s.b,-.052);
    stem(m,add(foot,0,0,top-a[2]-.065),foot,.212,.183,stone?'#536776':'#624831',stone?M.rock:M.bark,5);
    bead(m,foot,.218,.194,stone?'#66797b':'#746939');
    const object=()=>add(a,0,0,.021);
    if(key==='glowshroom'){
      stem(m,a,add(a,0,0,.27),.047,.024,'#bfbd96');hood(m,add(a,0,0,.263),.12,2);
    }else if(key==='clover'){
      stem(m,a,add(a,0,0,.114),.013,.016,'#728451');
      for(let k=0;k<4;k++)leaf(m,add(a,0,0,.078),radial(a,k*PI/2,.141,.162),.075,.036,'#629458','#aac466');
    }else if(key==='dandelion'){
      const b=add(a,-.06*s.a,-.06*s.b,.391);stem(m,a,b,.009,.004,'#7f8946');
      for(let k=0;k<11;k++)stem(m,b,radial(b,2.393*k,.095,.103*cos(k*.811)),.003,.017,'#fff3d2',M.flat,3);
    }else if(key==='moss'){
      for(let k=0;k<6;k++)bead(m,radial(a,k,.061,.112+.056*cos(2.173*k)),.066,.163,k%2?'#749451':'#8a9848');
    }else if(key==='amber'||key==='lightorb'){
      const sw=m.sway;m.sway=-993;
      bead(m,add(a,0,0,.111),.083,.213,key==='amber'?'#d09352':'#a6d6ba');
      m.sway=sw;
    }else{
      const b=object(),c=key==='ladybug'?'#a74d36':key==='batbadge'?'#536170':'#815739';
      stem(m,add(b,0,0,-.062),b,.108,.108,'#a87d47',M.flat,10);
      bead(m,b,.107,.114,'#deb868',10);bead(m,add(b,0,0,.046),.084,.062,c);
      if(key==='ladybug'){
        for(let j=0;j<4;j++)bead(m,radial(b,j*PI/2,.044,.077),.012,.019,'#52392b',4);
      }else if(key==='rootcharm'){
        for(let j=0;j<3;j++)stem(m,radial(b,.561,.024,.081),radial(b,1.986+j*.933,.066,.078),.009,.006,'#e0be84');
      }else{
        for(const q of [-1,1])leaf(m,add(b,0,0,.069),radial(b,q*PI/2,.097,.088),.035,.015,'#c3a867','#dec48a');
      }
    }
  }
  // 接触由同一帧工具末端触发。按 R 时 work 立即消失，不能再在结算时补放第二次。
  function touch(m,L,s,e,w){
    const C=L.craftData,id=C.id;
    const start=id==='meadow'?.47:id==='cave'?.477:.45;
    const f=(w.t-start)/(.884-start);
    if(f<0||f>=1)return;
    const pt=aim(L,L.pins[C.pin],start,w.choice);
    if(!pt)return;
    const old=m.sway;
    if(id==='cave'){
      // 先在槌下传出一道很细的回声，然后顺水痕左右分开，浅水反光只闪一次。
      m.sway=-993;
      for(const sign of [-1,1]){
        const center=8+sign*f*6.12;
        for(let k=0;k<=e.i;k++){
          const front=8+(center-8)*.96-sign*k*.46;
          for(let n=4;n<=12;n++){
            if((n<8)!==(sign<0))continue;
            const a=Math.abs(front-n);
            if(a>1.61)continue;
            const glow=(1-a/1.61)*(1-f);
            const A=band(e,n,k,.027),B=band(e,n+1,k,.027);
            stem(m,A,B,.012+.01*glow,.012+.01*glow,tone('#9ed7c8',.63+.51*glow),M.flat,3);
          }
        }
      }
      const z=L.water(e.u,e.v);
      for(let i=0;i<12;i++){
        const at=j=>add(pt,-e.b*cos(j*T/12)*(.021+.31*f)-.026*e.a,
          e.a*cos(j*T/12)*(.021+.31*f)-.026*e.b,sin(j*T/12)*(.061+.717*f));
        if(f<.594){
          const a=at(i),b=at(i+1);
          m.tri(a,b,add(mix(a,b,.5),-.009*e.a,-.009*e.b,.035*(1-f)),tone('#b4d6ba',.971-.576*f),M.flat);
        }
        if(z==null||f<.179||i===2||i===8)continue;
        const rim=j=>p(e,cos(j*T/24+PI*.5)*(.418+.607*f),sin(j*T/24+PI*.5)*(.418+.607*f),z-e.z+.043);
        const a=rim(i),b=rim(i+1);
        m.tri(a,b,add(mix(a,b,.5),-.016*e.a,-.016*e.b,.024*(1-f)),tone('#aed4cd',.79-.414*f),M.flat);
      }
    }else{
      const meadow=id==='meadow';
      if(!meadow&&!s.load&&e.i&&!s.a[e.i])return;
      const grain=meadow?tips[s.load>0&&s.load<=6?s.load-1:e.i]:'#b6c797';
      if(!meadow)m.sway=-993;
      for(let i=0;i<9;i++){
        const angle=2.39996*i+e.i*1.437;
        const t=(f-.017*i)/(1-.017*i);
        if(t<0)continue;
        const drift=(meadow?.312:.186)*(.693+.307*sin(angle*2.879))*t;
        const side=(cos(angle)+(meadow?.651:.279))*drift;
        const x=(1+sin(angle)*.928)*drift;
        const h=(.218+.291*sin(angle*2.78))*t-(meadow?.497:.791)*t*t;
        const q=add(pt,-e.a*(x+.029)-e.b*side,-e.b*(x+.029)+e.a*side,h);
        const r=(.015+.008*sin(1.738*i))*(1-.84*t*t);
        bead(m,q,r,2.25*r,i%3?grain:meadow?'#e4b669':'#d1caa2',4);
      }
    }
    m.sway=old;
  }
  function dyn(m,L,o){
    const C=L.craftData,F=P.FIELDWORK;
    if(!C||!F?.pieces)return;
    const {id}=C,now=Date.now(),s=F.state(id,now),eco=F.ecology(id,now),goal=F.guide(id,s);
    const t=o.t||0,treasure=P.econ?.findDepth?.(id);
    P.DEPTH_WILDLIFE?.dyn?.(m,L,o);
    for(const e of C.sites){
      if(o.eye&&hypot(e.u-o.eye[0],e.v-o.eye[1])>36)continue;
      const j=e.i,k=s.a[j];
      marked(m,j,()=>{
        if(id==='meadow')pollen(m,e,k,t,eco.rain<.5&&(goal===j||k&&eco.phase>0),eco.rain,eco.phase);
        else if(id==='undergrove')tuft(m,e,j?k:1,j?eco.phase:1,t+2*j);
        else hum(m,e,t,goal===j,eco.phase);
        if(treasure&&j===P.econ.SOUV[id].indexOf(treasure))find(m,L,e,treasure[0]);
        if(o.work?.choice?.site===e)touch(m,L,s,e,o.work);
      });
    }
  }
  P.DEPTH_CRAFT={get,use,map,harvest,aim,build,dyn};
  (P.geometryModules||={}).depthCraft=depthCraft;
})();
