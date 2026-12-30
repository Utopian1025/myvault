// 维洛拉港的住处。室内外连续，房间、门槛、路网和居民站位使用同一个局部平面。
(function coveHouses(){
  'use strict';
  const PP=window.PP,C=PP.COVE,V=PP.VELLORA,M=PP.g3.MAT;
  const {sin,cos,hypot,PI,abs,floor,min,max}=Math,T=2*PI,K=2.83/1.155;
  const ink='#514039',oak='#785440',wood='#966b4c',straw='#cca26d',copper='#876951',iron='#554f4b',flashing='#586f69',
    cream='#ecdbb8',russet='#964d3b',slate='#576875',moss='#677747',fern='#4d6c4f';
  const coin=(a,b=0)=>{const r=sin(a*213.761+b*77.19)*29863.297;return r-floor(r)};
  // 色板或已经混出的 RGB都能继续叠色。将三通道当十六进制会把石缝和器皿整个压黑。
  const mix=(a,b,t)=>{
    const A=typeof a==='string'?PP.g3.hex(a):a,B=typeof b==='string'?PP.g3.hex(b):b;
    return [A[0]*(1-t)+B[0]*t,A[1]*(1-t)+B[1]*t,A[2]*(1-t)+B[2]*t];
  };
  const recipes={
    // 港边的渔舍宽而低，脊坡向背风侧。高巷窄面上收，炉火另走砌石烟囱。
    potter:['赤陶窑','Casa Rossa','#a1644d','#d5a17f','#56766d',14.74,8.45,-.915,0],
    glazier:['彩窗作坊','Casa di Vetro','#567369','#dbc7a7','#8c514e',15.91,7.41,.32,1],
    ringer:['铃匠之家','I Sonagli','#606c7d','#d4c6ac','#567267',16.47,10.98,-.535,2],
    courtyard:['石榴庭院','Il Melograno','#915d51','#d4bca6','#91594a',13.64,6.14,.53,1],
    woodside:['榆木小屋','L’Olmo','#595b52','#c6b699','#667357',12.95,10.29,-.815,3],
    cistern:['泉边宅邸','Alla Fonte','#5d7574','#d3d0be','#65617c',12.72,7.81,.341,1],
    glen:['牧人之家','La Ginestra','#866745','#decaab','#845343',12.59,7.723,.642,3],
    sheaf:['麦穗院','La Paglia','#9e6448','#d6bd94','#566866',12.89,8.952,-.242,0],
    quay:['引航员之家','La Lanterna','#566a77','#d3bfa1','#925443',12.252,6.18,.69,2],
    stone:['邻里灶房','La Mensa','#895846','#d1b18b','#627251',14.145,6.792,.031,0]
  };
  // 门廊宽、出挑、檐口、落水差和临街窗尖高。陶窑要能在屋檐下承托一道晾胚架。
  const porches={
    potter:    [2.267,1.464, 9.392, .816, .428],
    glazier:   [1.962, .933, 9.628,1.127,1.352],
    ringer:    [2.319,1.131, 9.962,1.095,1.138],
    courtyard: [1.998,1.375, 9.357,1.562, .751],
    woodside:  [2.386,1.184, 9.242,1.477,    0],
    cistern:   [2.125, .933, 9.953,1.183,1.208],
    glen:      [1.838, .823, 9.398,1.843, .387],
    sheaf:     [2.218,1.276, 9.382,1.507,    0],
    quay:      [2.083,1.164, 9.989, .834,    0],
    stone:     [2.524,1.222, 9.458, .957, .611]
  };
  // 炉在当地坐标的右后方。按掌柜习惯备菜/做活，来客迎面读账。木料、果架和渔网要占一整面墙。
  // 床位中心、灯位、桌心与木案角度和半径、低柜的起止/高度/进深、侧墙柜中心（留空则沿后墙）。
  const plans={
    potter:    [[ .51,0],    [-.596,-.664,10.26],[-.218,-.979,0,1.043,1.043], [-1.86,1.09,2.31,.782]],
    glazier:   [[ .087,0],   [ .707,-.621,10.32],[.086,-1.179,-.133,1.203,1.203],[-1.72,.974,3.36,.691]],
    ringer:    [[-.132,0],   [-.542,-.64,10.843],[-.108,-1.216,.089,1.393,.667],[-1.73,1.008,2.49,.715]],
    courtyard: [[0,.648],    [ .317,-.635,10.13],[.257,-.461,.074,1.298,.728],[-1.783,1.436,2.07,.816],.628],
    woodside:  [[0,.671],    [-.637,-.664,9.921],[.321,-.542,-.21,1.205,.549],[-.791,1.284,3.13,.806],.142],
    cistern:   [[-.343,.62], [-.816,-.651,9.97],[-.279,-1.036,.164,1.189,.787],[-1.814,1.276,2.683,.809]],
    glen:      [[ .296,.711],[-.581,-.623,9.81],[-.318,-1.163,.291,1.182,.587],[-1.698,1.221,2.547,.773]],
    sheaf:     [[ .697,.704],[-.664,-.666,9.693],[.137,-1.009,-.294,1.261,.611],[-1.571,1.203,2.834,.829]],
    quay:      [[0,.748],    [ .495,-.654,9.95],[.369,-.696,-.357,1.448,.688],[-1.769,1.537,2.293,.909],.174],
    stone:     [[-.061,0],   [-.287,-.637,9.874],[-.284,-.924,.119,1.426,.738],[-1.817,1.162,3.029,.797]]
  };
  // 烧制工艺品用高炉，灶屋、牧人和麦穗院在火床上另砌一个能伸手取锅的凹室。
  // 烟罩下口、上口、下沿半宽、深度、灰泥与砖色，烟喉最后都收回屋脊的同一根烟管。
  const stoves={
    potter:    [6.413,8.017,.796,1.033,'#b57859','#98513d'],
    glazier:   [7.349,9.517,.791,.971,'#c8bca3','#516e69'],
    ringer:    [5.841,8.946,.816,1.124,'#826c59','#745841'],
    courtyard: [4.723,7.781,.832,1.106,'#d1b299','#84604d'],
    woodside:  [5.122,7.693,.768,1.048,'#ab9b82','#6c5c48'],
    cistern:   [7.795,8.926,.746,.975,'#cdc8ae','#567473'],
    glen:      [5.714,8.717,.792,1.18,'#c0aa81','#916453'],
    sheaf:     [6.236,7.867,.827,1.147,'#d3aa79','#9e6848'],
    quay:      [6.989,8.131,.74,.936,'#c5b393','#6c6359'],
    stone:     [6.691,9.429,.897,1.25,'#b48466','#755849']
  };
  function residence(g,i){
    const {cx,cy,dx,dy,w,d,z}=g;
    const [nm,sign,tile,lime,accent,top,rise,bias,style]=recipes[g.id];
    const pt=(x,y,h)=>[cx+dy*x+dx*y,cy-dx*x+dy*y,z+h];
    const uv=(x,y)=>pt(x,y,0).slice(0,2);
    const local=(u,v)=>[(u-cx)*dy-(v-cy)*dx,(u-cx)*dx+(v-cy)*dy];
    // 登记点在桌沿稍内，进屋后的交互距离按实际家具测。
    const yaw=Math.atan2(-dy,-dx),pk=7460+i,household=V.roster.filter(p=>p.home===g.id);
    const work=i<3||g.id==='stone';
    const [lip,neck,r,reach,hood,brick]=stoves[g.id];
    const stove={lip,neck,r,reach,hood,brick,hob:['stone','sheaf','glen'].includes(g.id)};
    const flip=['quay','glazier','woodside','sheaf','stone'].includes(g.id)?-1:1;
    const interior=(x,y,h)=>pt(x*flip,y,h);
    // 从同一个局部轴推出书页、动态工件、床架、睡相与梯脚，换桌位和朝向时不留下旧影。
    const [shifts,lamp,[tx,ty,tilt,tw,td],dresser,bay]=plans[g.id];
    const front=ty+td*cos(tilt)+tw*abs(sin(tilt));
    const desk={f:step(interior,tx,ty,0,tilt),tw,td,front};
    const [u,v]=desk.f(0,td*.684,0);
    desk.target=desk.f(...({potter:[0,0,3.628],glazier:[-.497,.122,3.349],ringer:[0,-.099,4.733]}[g.id]||[0,0,3.014]));
    const room={a:[cx,cy,dy,-dx],b:[w,d,z,z+top],height:z+top,cover:work?.726:.762,
      bulb:interior(...lamp),light:[work?.462:.414,work?1.041:.984],indirect:1.046};
    // 门灯吊在廊檐的短梁下，底面高过站立的人。灯罩和夜光取同一吊点及剖面。
    const [span,eave,level,drop,frontCap]=porches[g.id];
    const arch=['ringer','cistern','quay'].includes(g.id),awning=['sheaf','courtyard','potter'].includes(g.id);
    const porch={span,eave,level,drop,arch,awning};
    const entryLamp=g.id==='sheaf'?null:[flip*(arch?1.687:1.452),style===3?.462:.533,8.813,i===1||i===2?5:6];
    const rear=bay!=null,sideboard=rear?step(interior,-w,bay,0,-PI/2):step(interior,0,-d);
    const bunks=side=>work?(side<0?2:0):side<0?Math.ceil(household.length/2):floor(household.length/2);
    const beds=[];
    for(const a of [-1,1])for(let j=0;j<bunks(a);j++){
      const offset=shifts[a<0?0:1],turned=rear&&a<0;
      const f=turned?(u,v,h)=>interior(-w+2.122-u,-d+.713-v,h):
        (u,v,h)=>interior(a*(w-.688+v),offset+u,h);
      const index=beds.length,p=household[index];
      const wake=min(6.219+.512*coin(index,pk),p.start-.226),sleep=max(21.318+coin(pk+index,2)*.649,p.end+.31);
      beds.push({f,z:1.026+4.153*j,side:a,i:j,turned,index,seed:pk,wake,sleep});
    }
    return {...g,nm,sign,tile,lime,accent,top,rise,bias,style,u,v,pk,pt,uv,local,yaw,household,room,beds,bunks,flip,work,interior,shifts,lamp,desk,dresser,rear,sideboard,stove,porch,frontCap,entryLamp,
      door:uv(0,d),outside:uv(0,d+1.24),stand:uv(0,1.355),home:true,pitch:pk===7460?-.496:pk===7462?-.409:-.555};
  }
  const homes=C.houses.map(residence);
  const [ax,ay,az]=C.windArch;
  const arch={pk:7470,id:'windArch',nm:'听风廊',sign:'Loggia del Vento',home:true,u:ax,v:ay-1.511,z:az,
    stand:[ax,ay+.779],yaw:-PI/2,pitch:.011,hook:7.721,light:[ax-1.186,ay-2.132,az+4.03]};
  const all=homes.concat(arch);
  const find=k=>all.find(q=>q.pk===k||q.id===k);
  // 传送手札、地图图例、风铃工艺顺序共用同一份门牌，住在工坊楼上的人仍属于家庭。
  const bellTrail=['potter','glazier','ringer','windArch'].map(find);
  const neighbors=homes.filter(s=>!bellTrail.includes(s));
  function within(u,v,margin=0){
    return homes.find(s=>{
      if(abs(u-s.cx)>6+margin||abs(v-s.cy)>6+margin)return false;
      const [x,y]=s.local(u,v);return abs(x)<s.w+margin&&abs(y)<s.d+margin;
    });
  }
  function step(f,x,y=0,h=0,a=0){return (u,v,w)=>f(x+u*cos(a)-v*sin(a),y+u*sin(a)+v*cos(a),w+h);}
  function board(m,f,x,y,z,X,Y,Z,c,mat=M.plank,ends=3){
    const a=f(x,y,z),b=f(X,y,z),d=f(x,Y,z),e=f(X,Y,z);
    const A=f(x,y,Z),B=f(X,y,Z),D=f(x,Y,Z),E=f(X,Y,Z);
    // 靠墙的外腰板压入灰面时，不在墙心再画一张背板。
    if(!(ends&16))m.quad(a,b,B,A,c,mat);
    m.quad(e,d,D,E,c,mat);
    if(ends&1){m.quad(b,e,E,B,c,mat);m.quad(d,a,A,D,c,mat);}
    // 底面压进地板、顶面贴着覆面板时，用掩码 4、8 略去被遮住的一面。
    if(ends&2){if(!(ends&8))m.quad(A,B,E,D,c,mat);if(!(ends&4))m.quad(d,e,b,a,c,mat);}
  }
  const beam=(m,f,a,b,r,c=ink,mat=M.plank,n=4)=>m.stem(f(...a),f(...b),r,r,c,mat,n);
  // 从墨口抽起的鹅羽。两瓣绕着弯轴略微扭转，疏开两处短羽，靠墨口的一截削净。
  function quill(m,f,x,y,z,dx,dy,h,key,tone='#e3cead'){
    const bend=.086+.119*coin(key,37),u=dx<0?-1:1;
    const q=(t,v=0)=>{
      const k=max(0,(t-.219)/.781),sw=sin(PI*k),wide=v*Math.pow(max(0,sw),.702);
      return f(x+dx*t+u*(.086*wide-bend*t*(1-t)),y+dy*t+wide*(.023-.071*k)-.016*abs(wide),
        z+h*t+.085*abs(wide)-.079*wide);
    };
    for(const [lo,hi,r,R] of [[0,.493,.013,.011],[.493,.787,.011,.007],[.787,1,.007,.0035]])
      m.stem(q(lo),q(hi),r,R,'#d2aa70',M.plank,4);
    for(const side of [-1,1])for(let j=0;j<9;j++){
      const t=.219+.781*j/9,v=.219+.781*(j+1)/9;
      const notch=(j===3&&side>0||j===6&&side<0)?.48:1;
      const c=mix(tone,side>0?cream:ink,side>0?.518:.176+.058*cos(j*.873));
      const p=q(t),r=q(t,side*notch),b=q(v,side),e=q(v);
      if(!j)m.tri(p,b,e,c,M.flat);
      else if(j===8)m.tri(p,r,e,c,M.flat);
      else m.quad(p,r,b,e,c,M.flat);
    }
  }
  const post=(m,f,x,y,z,h,R,r,c,mat=M.plank,n=7,cap=true)=>{
    const p=f(x,y,z);
    m.cyl(p[0],p[1],p[2],p[2]+h,R,r,c,mat,n,cap);
  };
  function screen(m,f,x,y,z,X,Z,c,mat=M.plaster){
    m.quad(f(x,y,z),f(x,y,Z),f(X,y,Z),f(X,y,z),c,mat);
  }
  // 彩窗留透光竖缝，镶边和百叶有厚度。窗外的反光不会穿过两侧石墙。
  function light(m,f,x,y,z,w,h,accent,shutters,cap,arch){
    const W=w*.5;
    const edge=(a,b,v=.094)=>f(x+a,y+v,z+b);
    const b=h-cap;
    if(!arch){
      // 同一张底玻璃与上三角压在窄木眉下。旧尖窗把两根四棱柱各半截埋在墙里。
      m.quad(edge(-W,0,.001),edge(W,0,.001),edge(W,b,.001),edge(-W,b,.001),'#b5ccce',M.glass);
      if(cap)m.tri(edge(-W,b,.001),edge(W,b,.001),edge(0,h,.001),'#b5ccce',M.glass);
      const brow=(a,Z,q,H)=>{
        m.quad(edge(a,Z-.083,.119),edge(q,H-.083,.119),edge(q,H+.075,.119),edge(a,Z+.075,.119),ink,M.plank);
        m.quad(edge(a,Z-.083,.119),edge(a,Z,.014),edge(q,H,.014),edge(q,H-.083,.119),oak,M.plank);
      };
      if(cap){brow(-W,b,0,h);brow(0,h,W,b);}
      else{
        brow(-W,h,W,h);
        m.quad(edge(-W,h,-.109),edge(-W,h,.109),edge(W,h,.109),edge(W,h,-.109),ink,M.plank);
      }
    }
    for(const s of [-1,1]){
      const a=s*W;
      // 外侧藏进墙体的那面压在粉刷层里。留下内外盖板和贴透明窗片的窄压条。
      const A=x+a-s*.071,B=x+a+s*.071;
      screen(m,f,A,y-.125,z-.14,B,z+b+.035,ink,M.plank);
      screen(m,f,B,y+.124,z-.14,A,z+b+.035,ink,M.plank);
      m.quad(f(A,y-.126,z-.14),f(A,y+.125,z-.14),f(A,y+.125,z+b+.035),f(A,y-.126,z+b+.035),oak,M.plank);
      if(arch){
        m.quad(edge(0,0,.001),edge(a,0,.001),edge(a,b,.001),edge(0,b,.001),'#b5ccce',M.glass);
        const at=(t,depth,r=0,v=0)=>edge(s*(W+r)*cos(t),b+(cap+v)*sin(t),depth);
        for(let j=0;j<3;j++){
          const k=j*PI/6,q=k+PI/6;
          m.tri(edge(0,b,.001),at(k,.001),at(q,.001),j===2?'#c6be9e':'#94aba7',M.glass);
          m.quad(at(k,-.113),at(q,-.113),at(q,.118),at(k,.118),oak,M.plank);
          m.quad(at(k,.121,-.041,-.071),at(q,.121,-.041,-.071),at(q,.121,.079,.168),at(k,.121,.079,.168),ink,M.plank);
          for(const y of [-.109,.109]){
            const a=at(k,y),d=at(q,y),c=edge(s*W*cos(k),h,y);
            if(j===2)m.tri(a,d,c,arch,M.plaster);
            else m.quad(a,d,edge(s*W*cos(q),h,y),c,arch,M.plaster);
          }
        }
      }
      if(shutters){
        const l=x+s*(W+.377);
        // 贴墙百叶的小背板与灰泥重合，保留四条端面和受光面。
        const u=l-.224,v=l+.224;
        screen(m,f,u,y+.142,z-.083,v,z+b,accent,M.plank);
        for(const x of [u,v])m.quad(f(x,y+.107,z-.083),f(x,y+.142,z-.083),f(x,y+.142,z+b),f(x,y+.107,z+b),oak,M.plank);
        for(const h of [z-.083,z+b])m.quad(f(u,y+.107,h),f(u,y+.142,h),f(v,y+.142,h),f(v,y+.107,h),oak,M.plank);
      }
    }
    screen(m,f,x-.049,y+.082,z,x+.049,z+h,oak,M.plank);
    screen(m,f,x-W,y+.054,z+b*.69,x+W,z+b*.69+.158,ink,M.plank);
    board(m,f,x-W-.174,y-.2,z-.292,x+W+.174,y+.342,z+.032,oak);
  }
  // 半月湾东南开口。正对海风的墙容易盐蚀，低坡和溪岸一侧会返潮；
  // 高处窑、灶房常补灰，木屋和引航员家留下的风蚀带较宽。
  const years={potter:.43,glazier:.28,ringer:.61,courtyard:.59,woodside:.71,cistern:.82,
    glen:.54,sheaf:.44,quay:.87,stone:.68,market:.71,bakery:.57,garden:.33,works:.73,pier:.91,civic:.42};
  function aspect(s,i){
    const f=step(s.pt,0,0,0,i*PI/2),span=i%2?s.d:s.w,offset=i%2?s.w:s.d;
    const [u,v]=f(0,offset,0),[a,b]=f(0,offset+1,0);
    const wind=max(0,.845*(a-u)+.535*(b-v)),age=years[s.id];
    const brine=max(0,1-max(0,C.shore(u,v))/14);
    const spring=max(0,1-abs(v-C.creekY(u))/6),shade=max(0,v-b);
    const damp=min(1,.17+.41*max(brine,spring)+.26*shade+.18*wind+.22*age);
    const key=s.pk*7.614+i*1.67;
    return {s,i,w:span,l:offset,f,key,age,brine,wind,damp};
  }
  // 切除外墙灰泥。以破口中心向墙板四角和不规则的灰皮轮廓放射，
  // 外圈铺灰、中圈沿断面回折、里圈露出底材。外圈四角必须都在，避免漏缝。
  function flake(m,f,x,X,y,z,Z,coat,bay){
    const {age,wind,key,brine}=bay,r=j=>coin(key+1.382,j+X);
    const width=X-x,h=Z-z,sign=r(16)>.46?1:-1;
    const radius=min(width*.346,.213+.167*age+.194*wind+.146*r(53));
    const height=min(h*.398,.437+.561*age+.472*r(41));
    const center=(x+X)*.5+sign*(width*.46-radius)*(.443+.437*r(57));
    const mid=z+height+.092+max(0,h-2*height-.184)*(.053+.314*r(19));
    const deep=y-.032-.018*r(65),base=brine>.71?'#ac9b80':age>.65?'#ad8063':'#bd9877';
    const rim=mix(coat,'#eee1c6',.432),shadow=mix(coat,'#746854',.56);
    const rays=[];
    for(const u of [x,X])for(const v of [z,Z]){
      const a=Math.atan2((v-mid)/height,(u-center)/radius);
      rays.push({u,v,a});
    }
    for(let i=0;i<17;i++){
      const a=(i+.476+.39*r(i+23))*T/17-PI;
      if(rays.some(k=>abs(sin((k.a-a)*.5))<.009))continue;
      const w=radius*cos(a),h=height*sin(a);
      const k=min(((w>0?X:x)-center)/w,((h>0?Z:z)-mid)/h);
      rays.push({a,u:center+k*w,v:mid+k*h});
    }
    rays.sort((p,q)=>q.a-p.a);
    const origin=f(0,0,0),out=f(0,1,0),N=[out[0]-origin[0],out[1]-origin[1],0];
    const centerP=f(center,deep,mid),hue=mix(base,coat,.17),brown=mix(base,'#765948',.249);
    const pts=rays.map(({a,u,v},i)=>{
      const n=.694+.197*sin(3*a+key)+.177*(r(i+103)-.52);
      const length=min(.952,max(.319,n+.131*cos(5*a+key)));
      const U=center+length*radius*cos(a),V=mid+length*height*sin(a);
      return {u:U,v:V,a,edge:f(u,y,v),lip:f(U,y,V),back:f(U,deep,V),
        chalk:mix(coat,'#8c7354',.03+.094*r(i+51)),tint:mix(base,'#8e7455',.132+.191*r(i+33))};
    });
    for(const [i,p] of pts.entries()){
      const q=pts[(i+1)%pts.length];
      m.triN(p.lip,p.edge,q.edge,N,N,N,p.chalk,coat,coat,M.plaster);
      m.triN(p.lip,q.edge,q.lip,N,N,N,p.chalk,coat,q.chalk,M.plaster);
      m.quad(p.lip,q.lip,q.back,p.back,p.v>mid?shadow:rim,M.plaster);
      m.triN(centerP,p.back,q.back,N,N,N,p.v<mid?hue:brown,p.tint,q.tint,M.plaster);
    }
    // 外角的盐霜剥得更细，断面旁残留几粒失色的碎灰。裂纹顺着最弱处短短分叉。
    const n=pts.length,k=floor(r(88)*n);
    for(const j of [k,(k+2)%n,(k+n-2)%n]){
      const p=pts[j],side=r(102+j)>.528?1:-1;
      const local=(s,t)=>f(center+(p.u-center)*s+t*(p.v-mid)*.254,y+.009,
        mid+(p.v-mid)*s-t*(p.u-center)*.826);
      const a=local(1.027,.01),b=local(1.139,.122*side),c=local(1.257,.054*side),d=local(1.116,-.11*side);
      m.tri(a,b,c,shadow);m.tri(c,d,a,j===k?brown:shadow);
    }
  }
  function eroded(m,s,i,f,c,x,X,y,z,h){
    const a=aspect(s,i),w=X-x,H=h-z;
    if(w<.4||H<.88)return false;
    const side=i===1||i===3;
    // 正面牢固的花箱遮住窗底。只在没有遮盖的墙垛外侧开小口，不在门洞和玻璃上留印记。
    if(i===0){
      if(a.age<.51||abs(z-3.945)>.01||max(abs(x),abs(X))<s.w-.02||x*s.flip<0)return false;
      if(w<.67||['quay','glen','stone','courtyard'].includes(s.id))return false;
      x=x>0?x:x+.146;X=x>0?X-.146:X;
    }else if(side){
      const seaSide=s.dx*.535>s.dy*.845?1:3;
      if(i!==seaSide)return false;
      const solid=s.rear&&i===(s.flip===1?1:3);
      if(!solid&&['cistern','woodside','potter','glen','glazier'].includes(s.id)){
        if(z!==4.02||X<s.d-.04)return false;
        const xm=x+.632;if(X-xm<.384)return false;
        screen(m,f,x,y,z,xm,h,c,M.plaster);x=xm;
      }else{
        if(z!==2.49||w<s.d*1.95)return false;
        z=2.785;screen(m,f,x,y,2.49,X,z,c,M.plaster);
      }
    }else if(a.age<.545||z!==2.49||w<s.w*1.95)return false;
    if(i===0){
      if(x>0)screen(m,f,X,y,z,s.w,h,c,M.plaster);
      else screen(m,f,-s.w,y,z,x,h,c,M.plaster);
    }
    flake(m,f,x,X,y,z,h,c,a);return true;
  }
  // 靠街的一排本地石。每块的端缝、顶边和错落的外挑独立变化，里端陷回旧基座。
  // 从门柱以外开始砌，正面始终给两人错身留净宽。
  function footing(m,a,x,X,y,base){
    const {f,l,key,damp,age}=a,noise=j=>coin(key+x,j);
    const rows=max(2,Math.round((X-x)/(.79+noise(53)*.36)));
    let p=x,toe=.943+.187*noise(63);
    for(let j=0;j<rows;j++){
      const at=j===rows-1?X:x+(X-x)*(j+.918+.154*noise(j))/rows;
      const q=at-.021,u=y+.018+.047*noise(j+7),h=toe+.115*(noise(j+20)-.5),z=max(.69,h)-.059;
      const c=mix(base,'#675c55',.255*noise(j+33)+.141*damp),d=mix(base,'#c3ad8e',.111+.347*noise(j+18));
      const A=f(p,u,-.106),B=f(q,u,-.116),D=f(p,u,toe-.061),E=f(q,u,z);
      m.quad(A,D,E,B,c,M.rock);
      m.quad(D,f(p,y-.006,toe-.019),f(q,y-.006,h-.018),E,d,M.rock);
      // 突出的石角沿竖缝回折。墙上方沿用底砌石原有的灰缝，避免新老砖互相压印。
      if(j!==0)m.quad(A,f(p,y-.004,-.146),f(p,y-.004,toe-.019),D,mix(base,'#665243',.368),M.rock);
      m.quad(B,E,f(q,y-.004,h-.018),f(q,y-.004,-.128),mix(base,'#655549',.314),M.rock);
      if(noise(j+34)<.241+.474*damp){
        const hue=mix('#776749','#546046',damp),k=.112+.451*noise(j+9)*age;
        const top=(t,v)=>f(p+(q-p)*t,u+.008,k*v);
        m.quad(top(0,-.066),top(.014,.943),top(.276,.539),top(.421,-.082),hue,M.moss);
        m.tri(top(.142,.026),top(.468,.366),top(.936,-.067),mix(base,'#5c5a40',.57),M.moss);
      }
      p=at+.011;toe=h;
    }
  }
  // 石灰水落在墙上，会从檐角和窗台边两三个集中点往下跑，途中被缝隙截断。
  function runoff(m,f,x,y,z,height,base,seed,amount){
    const d=coin(seed,101)>.5?1:-1;
    for(let j=0;j<5;j++){
      const u=x+(.031*j+.074*coin(seed,j)+.012)*d;
      const h=height*(j<2?.642+.332*coin(j,seed):.104+.553*coin(j,seed));
      const w=(.016+.042*coin(seed,52+j))*d;
      const tint=mix(base,'#595943',(.115+.152*coin(seed,28+j))*amount);
      const t=y+.006+.0012*j;
      m.quad(f(u,t,z),f(u+w,t,z),f(u+w*.248,t,z-h),f(u-.011*d,t,z-h*.579),tint,M.plaster);
    }
  }
  // 进出时鞋底磨亮中间两处，台阶端角积泥，补石埋到门槛里。
  function threshold(m,s,winter){
    const {pt:f,d,pk}=s,home=s.home,edge=home?.612:.157,h=home?.092:.034;
    const c=home?(s.porch.arch?'#9e917f':'#b4a183'):'#9a876e';
    if(home)for(const side of [-1,1]){
      const x=side*(.916+.127*coin(pk,side)),A=f(x,d+.051,h+.009),B=f(x+side*.371,d+edge,h+.009);
      m.tri(A,B,f(x+side*.341,d+edge-.042,h+.009),mix(c,'#5f5342',.372),M.stone);
      m.tri(A,f(x+side*.252,d+edge,h+.009),f(x+side*.272,d+edge,h+.009),mix(c,'#615749',.451),M.rock);
      const g=step(f,side*1.217,d,0);
      for(let j=0;j<4;j++){
        const x=coin(j+pk,side)*.209-.104;
        m.tri(g(x,.197,.354),g(x+.009,.197,1.438+.693*coin(pk,j)),g(x+.017,.197,.423),mix('#563e34','#b49168',coin(pk,side+j)*.62),M.plank);
      }
    }
    const size=home?.671:.912;
    for(let i=0;i<8;i++){
      const x=(coin(i+3,pk)-.5)*size*1.38,v=d+edge*coin(i,pk+51);
      const w=(.018+.054*coin(pk,i+24))*size;
      m.tri(f(x-w,v,h+.01),f(x+w,v,h+.01),f(x+w,v+.136*coin(i,pk)*edge,h+.01),
        mix(c,'#f7dfaa',.116+coin(i+8,pk)*.277));
    }
    // 门口磨痕沿真实落脚点转向。鞋跟和前掌之间断开，抬脚时只剩浅浅的一边。
    // 只在潮湿或积雪的门口留下清晰的半边印痕，风干的高街只保留零散擦痕。
    const wet=s.id==='garden'||s.id==='works'||s.id==='cistern'||s.id==='quay'||s.id==='pier'||s.id==='market';
    const muddy=winter||wet,marks=muddy?3+(pk%2):2,ink=winter?'#a69e8c':muddy?'#83694e':'#c4ae91';
    const sign=coin(pk,24)<.5?-1:1;
    for(let j=0;j<marks;j++){
      const k=sign*(j%2?1:-1),x=k*(.104+.037*coin(pk,j+15))+.273*sign*(1-.264*j);
      const y=d+edge+.259+j*(.326+.084*coin(pk+2,6)),a=k*(.063+.169*coin(pk,j));
      const g=step(f,x,y,0,a),r=t=>coin(t+pk,j+41);
      const p=(x,y)=>{
        const [u,v]=g(x,y,0);return [u,v,C.floor(u,v)+.012];
      };
      // 草屑或细泥只会附在鞋缘和防滑槽，脚掌中段已蹭干净。步幅越远，印迹越碎。
      const tint=mix(ink,'#b6a48c',.161+.142*j),pale=mix(ink,'#c1b49c',.546);
      for(const back of [false,true]){
        if(back&&j===marks-1)continue;
        const h=back?-.099:.091,rx=back?.058:.071,ry=back?.044:.081;
        const at=(i,t)=>{
          const q=T*i/13,w=t*(.884+r(i+63)*.22);
          return p(cos(q)*rx*w+k*.013*sin(q),h+sin(q)*ry*w);
        };
        for(let i=0;i<13;i++){
          if(r(i+13*back)<.109+.093*j+(muddy?0:.327))continue;
          const lo=.507+.357*r(i+31);
          m.quad(at(i,lo),at(i,1),at(i+1,1),at(i+1,.524+.366*r(i+72)),r(i+25)<.61?tint:pale);
        }
        for(let i=0;i<8-j;i++){
          const a=(r(i+94)-.5)*rx*1.6,b=h+(r(i+131)-.5)*ry*1.15;
          m.tri(p(a-.014,b),p(a+.015,b-.007),p(a+.007,b+.012),i%2?pale:tint,M.soil);
        }
      }
    }
  }
  // 聚在砖缝下，而非逐格栽种。路面上只有被踩伏的短叶，向阴角越长越密。
  function roots(m,a,x,y,season,near){
    const {s,f,damp,key}=a,seed=key+x,wet=damp>.573;
    const r=j=>coin(seed,j),winter=season==='winter',fall=season==='autumn';
    const hue=winter?'#b4ac96':fall?'#cc9d59':wet?'#91a562':'#b7ad59';
    const dark=winter?'#847b69':wet?'#45634b':'#747346';
    const prev=m.sway;
    m.sway=.022;
    const scatter=near?6:2;
    for(let j=0;j<scatter;j++){
      const k=j+(near?33:0),across=x+(r(k)-.5)*(near?1.357:.663);
      const out=y+.048+r(k+45)*(near?.361:.162);
      const [u,v]=f(across,out,0),ground=C.floor(u,v),road=C.roadDistance(u,v);
      if(road<.614||a.i===0&&abs(across)<1.736||ground<s.z-1.89||ground>s.z+1.25)continue;
      // 石墙渗下来的湿缝里长水芹。渠心有急流，叶丛退回有土可扎根的浅岸。
      const gap=u> -9.5&&u<15.63?abs(v-C.creekY(u)):100;
      const shoal=gap<1.51&&ground<C.creekZ(u)+.261;
      if(shoal&&(gap<.626||ground<C.creekZ(u)-.515))continue;
      const p=(l,d,h)=>f(across+l,out+d,ground-s.z+h);
      const h=(road<1?.509:1)*(winter?.64:1)*(.76+.556*r(k+81))*(.512+1.197*damp);
      const root=p(0,0,-.078),margin=max(.021,a.l+1.135-out);
      // 从短茎到终端小叶是一条连着的弧线。叶尖渐宽再收圆，两侧小叶朝向不同。
      const leaflet=(start,a,span,w,up,c,s,full)=>{
        const bx=cos(a),by=sin(a),dir=f(across+bx,out+by,0),lateral=f(across-by,out+bx,0);
        const dx=dir[0]-u,dy=dir[1]-v,qx=lateral[0]-u,qy=lateral[1]-v;
        // 路旁的碎米荠在背阴处铺开圆叶。两幅弯折面共用中段顶点和法线，立起来也能读出叶肩。
        const roll=.296*cos(a+seed*2.69),reach=span*1.061;
        // 檐沟外缘是行人常走的湿石板。把向外探到路心的叶片往上收，
        // 扣掉花枝的偏心、叶肩和风偏，沿墙方向仍能张开。
        const width=min(.159,max(w,hypot(reach,up/K)*.417));
        const scale=min(1,margin/(max(0,by)*reach+abs(bx)*width||1e-6));
        const length=reach*scale,breadth=width*scale;
        const rise=up*.797,bend=.052*h+.351*span;
        const style=s%2?11:15,low=mix(c,dark,.432),high=mix(c,hue,.538);
        const row=t=>[-1,1].map(e=>{
          const l=e*breadth,arch=sin(t*PI);
          const p=[start[0]+length*t*dx+l*qx,start[1]+length*t*dy+l*qy,
            start[2]+t*rise+bend*arch+K*l*roll];
          const along=(rise+PI*bend*cos(t*PI))/(length*K),fold=roll-.27*e;
          const nx=-dx*along-qx*fold,ny=-dy*along-qy*fold,mag=hypot(nx,ny,1);
          return {p,n:[nx/mag,ny/mag,1/mag],uv:[e,t,t*t*.058],
            c:mix(low,high,.127+.692*t+.072*e+.071*arch)};
        });
        const leaf=(A,B,D)=>m.triN(A.p,B.p,D.p,A.n,B.n,D.n,A.c,B.c,D.c,M.leaf)
          .crownUV(style,A.uv,B.uv,D.uv);
        let l=row(0);
        for(const t of (full?[.518,1]:[1])){
          const r=row(t);
          leaf(l[0],r[0],l[1]);leaf(l[1],r[0],r[1]);l=r;
        }
      };
      for(let n=0;n<(near?4:3);n++){
        const t=2.39996*n+k+.563*r(n+k),L=min(.267,(.123+.135*r(14+n))*h);
        const w=(.039+.033*r(n+9))*h,tilt=h*(.29+.354*r(n+k+27)),c=mix(dark,hue,.278+.406*r(n+k));
        leaflet(root,t,L,w,tilt+.071,c,k+n,near);
      }
      if(near&&!winter&&h>.619){
        const b=r(k+71)*2+.572,base=p(.041*cos(b),.049*sin(b),h*.389);
        m.sway=0;
        m.tri(p(-.014,0,-.027),p(.014,0,-.027),base,dark,M.leaf);
        for(const side of [-1,1])leaflet(base,b+side*1.19,.127*h,.055*h,.094*h,dark,k,true);
        leaflet(base,b,.163*h,.084*h,.253*h,mix(hue,dark,.285),k+1,true);
      }
      if(!near||winter)continue;
      // 春天碎米荠从湿缝里抽白花，秋天收成两三粒褐籽。压在石窝中的碎片不进过门区。
      if((k===34||k===36&&wet)&&h>.74){
        // 春季四瓣的小花，夏秋留下窄而弯的角果。叶柄、花茎不随叶梢一起漂。
        const head=p(.04,.043,h*.917);
        m.sway=0;m.tri(p(-.018,.012,-.026),head,p(.017,.019,-.012),dark,M.leaf);
        for(let j=0;j<4;j++){
          const t=T*j/4+k,a=cos(t),b=sin(t);
          if(season==='spring'){
            const tip=(d,l,h)=>p(.04+d*a-b*l,.043+d*b+a*l,head[2]-ground+h);
            m.tri(head,tip(.068,-.038,.057),tip(.071,.036,.046),'#e5dbc3',M.leaf);
            m.tri(tip(.068,-.038,.057),tip(.088,.011,.052),tip(.071,.036,.046),'#eddabe',M.leaf);
          }else{
            if(j%2)continue;
            const H=h*.917+.076+.188*r(j+k);
            const q=p(.039+.073*a,.041+.055*b,H),c=fall?'#b78853':'#8e9a62';
            const A=p(.034+.05*a-.013*b,.033+.04*b+.013*a,H-.092);
            const B=p(.034+.05*a+.013*b,.033+.04*b-.013*a,H-.097);
            m.tri(head,A,B,c,M.leaf);m.tri(B,A,q,mix(c,hue,.355),M.leaf);
          }
        }
      }
      m.sway=0;
      if(road>.952&&r(k+7)<.858){
        const stone=(l,d,h)=>{
          const [u,v]=p(l,d,0);return [u,v,C.floor(u,v)+h];
        };
        const w=.037+r(k+127)*.062,q=stone(.012,.031,.081+r(144+k)*.077);
        const c=fall?'#94713d':s.id==='potter'?'#ae7250':'#988772';
        for(let i=0;i<5;i++){
          const at=j=>stone(cos(j*T/5)*w,sin(j*T/5)*w,-.038);
          m.tri(at(i),at(i+1),q,mix(c,'#c4ae86',r(i+k)*.5),M.rock);
        }
      }
      m.sway=.022;
    }
    m.sway=prev;
  }
  // 风向和檐口决定落水管位置。窑棚与旧牧居留明沟，几处石宅修了铜皮引水管。
  function drain(m,a,near){
    const {s,f,l,w,i,key}=a,lower=s.dx*.535>s.dy*.845?1:3;
    if(i!==lower||!['cistern','courtyard','quay','glazier'].includes(s.id))return;
    const x=-(w-.337)*(i===3?1:-1),y=l+.318,H=s.top-1.156;
    const hue=s.id==='glazier'?'#706560':flashing,dark='#474b49',rim='#8a7764';
    if(!near){
      const p=(u,h,d=.332)=>f(x+u,l+d,h);
      for(const side of [-1,1]){
        const end=side*w,base=p(0,H-.036,.638),lip=p(0,H+.189,.764);
        const at=dy=>f(end,l+dy,H+.242);
        m.quad(base,at(.52),at(.754),lip,mix(hue,'#879d93',side<0?.16:.066),M.metal);
        m.quad(at(.54),base,p(0,H-.073,.682),f(end,l+.711,H+.129),dark,M.metal);
      }
      m.stem(p(0,H-.118,.612),p(0,H-.637),.144,.103,hue,M.metal,6);
      m.stem(p(0,H-.581),p(0,.691),.101,.103,mix(hue,iron,.29),M.metal,7);
      m.stem(p(0,.724),p(0,.331,.558),.105,.114,mix(hue,'#779489',.69),M.metal,6);
      m.stem(p(0,.348,.544),p(0,.298,.568),.091,.094,dark,M.metal,6);
      runoff(m,f,x,l+.114,2.284,1.96,'#918170',key,1.575);
      return;
    }
    for(const h of [.824,2.996,H*.611,H-.722]){
      board(m,f,x-.129,l+.088,h-.056,x+.132,y,h+.061,dark,M.metal,1);
      m.stem(f(x,y+.014,h-.061),f(x,y+.014,h+.06),.119,.12,rim,M.metal,7);
    }
    for(const d of [-1,1]){
      const at=(x1,v,h)=>f(x+x1*d,l+v,h);
      m.quad(at(.131,.549,.193),at(.19,.529,.121),at(.24,1.216,.048),at(.135,1.222,.084),'#a28d71',M.stone);
      m.quad(at(.131,.549,.193),at(.135,1.222,.084),at(.132,1.226,.001),at(.126,.556,.01),dark,M.rock);
      m.quad(at(.129,.543,.039),at(0,.546,.021),at(0,1.195,.012),at(.136,1.211,.024),hue,M.stone);
    }
  }
  // 背街也有人生活。湿作业靠近井和海，怕潮的材料上梁，靠晒台的一面留通风条。
  // 轮廓和受力件进入静态网，探出墙面很短的小物、线和叶复用房屋自己的近景缓存。
  // 药草从墙架落下，铁线蕨由石缝往上长。局部 x-z 平面沿茎弯曲，
  // 叶柄的投影压在绑绳上，叶端才有风偏。墙外仍留足侧身走过的空隙。
  function rackLeaf(m,g,a,b,span,skew,tone,style,bow){
    const [x,y,z]=a,u=b[0]-x,v=b[1]-y,h=(b[2]-z)/K;
    const length=hypot(u,h)||1,U=u/length,H=h/length,O=g(0,0,0);
    const low=mix(tone,ink,.386),high=mix(tone,cream,.193);
    // 同一片叶的中段、叶耳和尖端共享连续法线，卷边随茎的曲率转动。
    const row=t=>[-1,1].map(e=>{
      const l=e*span,arch=sin(PI*t),fold=skew/span-.255*e;
      const p=g(x+t*u-l*H,y+t*v+bow*arch+e*skew,z+K*(t*h+l*U*min(t*2,1)));
      const slope=(v+PI*bow*cos(PI*t))/length,len=hypot(1,fold,slope);
      const [a,b]=g(H*fold-U*slope,1,0),n=[(a-O[0])/len,(b-O[1])/len,(-U*fold-H*slope)/len];
      return {p,n,c:mix(low,high,.152+.65*t+.072*e+.126*arch),uv:[e,t,.043*t*t]};
    });
    const facet=(a,b,c)=>m.triN(a.p,b.p,c.p,a.n,b.n,c.n,a.c,b.c,c.c,M.leaf).crownUV(style,a.uv,b.uv,c.uv);
    let A=row(0);
    for(const t of [.374,.749,1]){
      const B=row(t);
      facet(A[0],A[1],B[0]);facet(A[1],B[1],B[0]);A=B;
    }
  }
  // 麦穗沿穗轴两侧排出交错的小穗。壳的下端和浅色短芒朝地面，束口上仍能看见剪断的秆子。
  function wheatEar(m,g,x,y,z,lean,k,angle,shade){
    const dx=cos(angle),dy=sin(angle),length=.483+.132*k;
    const P=(t,u=0,v=0)=>g(x+t*lean+dx*u-dy*v,y+t*.024+dy*u+dx*v,z-t*length);
    m.stem(P(-.08),P(1.06),.012,.007,mix(shade,ink,.247),M.bark,3);
    for(let j=0;j<7;j++){
      const a=j*.109,sign=j%2?1:-1,r=coin(j+angle,k),w=sign*(.031-.009*a);
      const start=P(a),tip=P(a+.357,w),mid=P(a+.193,w*.657),radius=.018+.004*r;
      const light=mix(shade,cream,.14+.224*r),dark=mix(shade,oak,.419);
      const edges=Array.from({length:5},(_,i)=>{
        const t=T*i/5+angle,n=[cos(t),sin(t),0];
        return {p:[mid[0]+n[0]*radius,mid[1]+n[1]*radius,mid[2]],n};
      });
      for(let i=0;i<5;i++){
        const A=edges[i],B=edges[(i+1)%5];
        m.triN(start,A.p,B.p,[0,0,1],A.n,B.n,dark,light,light,M.plaster);
        m.triN(tip,B.p,A.p,[0,0,-1],B.n,A.n,shade,light,light,M.plaster);
      }
      if(j>=3)m.tri(P(a+.276,w*.79),P(a+.311,w*1.051),P(a+.56,w*1.369),light,M.bark);
    }
  }
  // 秋收的石榴保留干萼，春季只见新开的花，冬季剪枝沿梁晾干，收尾时留下干果。
  function pomegranate(m,tip,key,season){
    const [x,y,z]=tip,bloom=season==='spring';
    const R=(.074+.022*key)*(bloom?.598:season==='summer'?.875:1);
    const color=bloom?'#b95b3d':season==='winter'?mix('#673734','#905744',key):mix('#9c443a',season==='autumn'?'#c25942':'#c69248',.176+.687*key);
    const polar=(a,h,r)=>[x+R*r*cos(a),y+R*r*sin(a),z+K*R*h];
    const at=(p,n,c)=>({p,n,c});
    const tri=(a,b,c)=>m.triN(a.p,b.p,c.p,a.n,b.n,c.n,a.c,b.c,c.c,M.plaster);
    const n=10,base=at(polar(0,-1,0),[0,0,-1],mix(color,ink,.367)),cap=at(polar(0,.852,0),[0,0,1],color);
    let last;
    for(const [height,r,tilt] of [[.722,.582,.782],[.278,.957,.339],[-.311,1,-.109],[-.738,.837,-.587],[-.945,.375,-.927]]){
      const ring=Array.from({length:n},(_,i)=>{
        const a=i*T/n+key,D=Math.sqrt(1-tilt*tilt),radius=r*(i%2?.974:1.026)*(bloom?.691-.211*height:1);
        const c=mix(color,height>0?cream:ink,.137*abs(height)+.079*coin(key,i));
        return at(polar(a,height,radius),[cos(a)*D,sin(a)*D,tilt],c);
      });
      for(let i=0;i<n;i++){
        const e=(i+1)%n;
        if(!last)tri(cap,ring[i],ring[e]);
        else{tri(last[i],ring[i],last[e]);tri(last[e],ring[i],ring[e]);}
        if(height<-.92){
          tri(ring[e],ring[i],base);
          const a=i*T/n+key,t=a+T/(2*n),w=bloom?.94:.376;
          const hue=bloom?mix('#d8775a',cream,.052*coin(i,key)):mix(color,oak,.344);
          m.quad(ring[i].p,ring[e].p,polar(t+.266,-1.193,w),polar(t-.266,i%2?-1.307:-1.158,w),hue,M.plaster);
        }
      }
      last=ring;
    }
  }
  // 陶坯先阴干。按拉坯剖面生成圈足、收腰、卷唇和空膛，口内的泥色比光面深。
  function earthenware(m,g,u,v,z,H,R,kind,hue,key){
    const neck=kind===0?.329:kind===1?.763:.991,belly=kind===0?.486:kind===1?.626:.836;
    const foot=kind===0?.569:kind===1?.637:.455,lip=neck+.043,thick=.109;
    const rows=[
      [foot,0,-.4,.52],[foot*1.08,.102,-.319,.683],[.84,belly*.6,-.36,.846],
      [1,belly,0,.927],[(1+neck)*.5-.019,belly*.378+.544,kind===2?-.329:.545,.86],
      [neck,.91,.14,.913],[lip,.963,-.191,1.078],[lip-.027,1,.979,1.196],
      [neck-thick,.989,1,.976],[neck-thick,.872,.2,.537],[.69*neck,belly*.575,.696,.261]
    ];
    const p=g(u,v,z),n=12,point=([r,t,s,l],i,inward)=>{
      const a=i*T/n,c=cos(a),d=sin(a),face=inward?-1:1;
      const b=r*R*(1+.031*cos(2*a+key)),w=hypot(1,s);
      const m=(.027*sin(2*a-key)+.014*cos(a*3+key))*t*t;
      const value=l+.038*cos(3*a+key)*t;
      return {p:[p[0]+b*c,p[1]+b*d,p[2]+H*(t+m)],n:[face*c/w,face*d/w,s/w],
        c:value>1?mix(hue,cream,value-1):mix(ink,hue,value)};
    };
    const face=(a,b,c)=>m.triN(a.p,b.p,c.p,a.n,b.n,c.n,a.c,b.c,c.c,M.plaster);
    const bed={p:addZ(p,.235*H),c:mix(hue,ink,.823),n:[0,0,1]};
    let previous;
    for(let j=0;j<rows.length;j++){
      const ring=Array.from({length:n},(_,i)=>point(rows[j],i,j>=8));
      if(previous)for(let i=0;i<n;i++){
        const t=(i+1)%n;
        face(previous[i],previous[t],ring[t]);face(previous[i],ring[t],ring[i]);
        if(j===rows.length-1)face(ring[i],ring[t],bed);
      }
      previous=ring;
    }
  }
  function tradeRack(m,a,season,near){
    const {s,f,w,l,key}=a,x=s.id,k=coin(key,51),wood=mix('#5e4437','#875935',k);
    const outer=step(f,0,l,0),height=s.rear?7.612:7.431+1.945*coin(key,15);
    const z=height-.169,R=s.style===1?w*.737:w-.176;
    const upright=(x,b,t)=>board(m,outer,x-.087,.117,b,x+.085,.232,t,wood,M.plank,1);
    if(!near){
      board(m,outer,-R,.086,z,R,.261,height+.073,wood,M.plank,3);
      if(s.style===1||s.style===3)for(const d of [-1,1])upright(d*.94*R,2.61,z+.014);
      else upright(0,height,s.top-.19);
      return;
    }
    const r=(j,q=1)=>coin(key+j,q*51.436),g=step(outer,0,0,z);
    const peg=(p,q,h,tone=iron)=>m.stem(g(p,q,h),g(p,q+.072,h),.042,.043,tone,M.metal,6);
    for(const d of [-1,1]){
      const x=d*(R-.147);
      board(m,g,x-.076,.208,-.018,x+.076,.296,.238,iron,M.metal,1);
      peg(x,.267,.098,copper);
      if(!s.rear){
        const u=s.w*.188*d;
        for(let j=0;j<4;j++){
          const h=11.195+.276*j;
          m.quad(outer(u-.205,.138,h+.126),outer(u+.207,.138,h+.126),
            outer(u+.205,.208,h-.022),outer(u-.206,.208,h-.022),j%2?wood:oak,M.plank);
        }
      }
    }
    if(x==='quay'||x==='ringer'){
      // 引航员晾缆网，制铃人挂带铜扣的皮绳。绳网从梁钩上垂下来，线端另系浮木。
      const half=x==='quay'?2.148:1.674;
      const depth=x==='quay'?.334:.458;
      const net=(t,b=0)=>g(half*t+.052*sin(t*7.17)*b,depth-.033*cos(6*t)+.047*b,
        .011-(x==='quay'?.844:.412)*(1-t*t)-b*(2.143+.21*t));
      for(let j=0;j<16;j++){
        const t=j/8-1,u=t+.125;
        m.stem(net(t),net(u),.028,.028,straw,M.bark,4);
        if(!j)m.stem(g(-half,.218,.123),net(-1),.042,.041,iron,M.metal,6);
        if(x==='quay'){
          for(let i=0;i<5;i++){
            const y=i*.2,b=(i+j)%2?u:t,c=b===t?u:t;
            m.stem(net(b,y),net(c,y+.2),.006,.006,mix(straw,oak,.521),M.cloth,3);
            m.stem(net(c,y),net(b,y+.2),.006,.006,oak,M.cloth,3);
          }
          m.stem(net(t,1),net(u,1),.012,.013,wood,M.bark,4);
          if(j%2){
            const [x,y,z]=net(t),chip=mix(straw,j%4===1?russet:oak,.523+.39*r(j));
            m.cyl(x,y,z-.176,z-.089,.039,.074,chip,M.bark,7,false);
            m.cyl(x,y,z-.089,z+.089,.074,.071,chip,M.bark,7,false);
            m.cyl(x,y,z+.089,z+.173,.071,.036,mix(chip,cream,.166),M.bark,7);
            const end=i=>[x+.039*cos(i*T/7),y+.039*sin(i*T/7),z-.176];
            for(let i=0;i<7;i++)m.tri(end(i),[x,y,z-.177],end(i+1),wood,M.bark);
          }
        }else if(j%3===2){
          const p=net(t),low=addZ(p,-.621-.487*r(j)),size=.782+.212*r(j,4);
          m.stem(p,addZ(low,-.236),.019,.016,oak,M.bark,4);
          // 未调音的铃坯悬在拉索外侧，与墙面斜梁留一道空隙，透出折边、内芯和槌头。
          const [x,y,z]=low,h=d=>z-size*d;
          const body=mix(copper,'#54736c',r(j,7)*.872),inside=mix(body,ink,.56);
          const cast=(a,b,r,R,c)=>m.cyl(x,y,h(b),h(a),size*R,size*r,c,M.metal,8,a===.023);
          cast(.023,.137,.052,.107,body);cast(.137,.41,.107,.137,body);
          cast(.41,.488,.137,.176,body);cast(.488,.527,.176,.181,mix(body,cream,.168));
          const lip=(i,t,r)=>[x+size*r*cos(i*T/14),y+size*r*sin(i*T/14),h(t)];
          for(let i=0;i<14;i++){
            const at=j=>lip(j,.527,.181),to=j=>lip(j,.35,.098);
            m.quad(at(i),to(i),to(i+1),at(i+1),inside,M.metal);
            m.tri(to(i),[x,y,h(.145)],to(i+1),inside,M.metal);
          }
          m.cyl(x,y,h(.609),h(.193),.017,.018,iron,M.metal,5);
          m.cyl(x,y,h(.684),h(.586),size*.039,size*.052,inside,M.metal,7);
          const edge=i=>[x+size*.039*cos(i*T/7),y+size*.039*sin(i*T/7),h(.684)];
          for(let i=0;i<7;i++)m.tri(edge(i),[x,y,h(.703)],edge(i+1),inside,M.metal);
        }
      }
      m.stem(g(half,.218,.123),net(1),.042,.041,iron,M.metal,6);
    }else if(x==='glen'||x==='glazier'){
      // 羊毛绕杆晾干；玻璃匠的边料按色装进矮铅框。晴光从四周漏过去，不做假窗。
      for(let j=0;j<3;j++){
        const x0=(j-1)*1.181,dy=.322+.034*j,h=1.294+r(j)*1.117;
        const tint=j===0?s.tile:j===1?s.accent:'#c8ae86';
        if(x==='glen'){
          const point=(u,v)=>g(x0+(u-.5)*1.063,dy+.042*cos(16.071*u+1.114*v),-h*v+.187*sin(4*u)*v);
          for(let i=0;i<9;i++){
            const q=i/9,l=(i+1)/9;
            const c=mix(tint,'#eee2bd',.137+.082*sin(3*i));
            m.quad(point(q,0),point(l,0),point(l,.712),point(q,.712),c,M.cloth);
            m.quad(point(q,.712),point(l,.712),point(l,.797),point(q,.797),cream,M.cloth);
            m.quad(point(q,.797),point(l,.797),point(l,1),point(q,1),c,M.cloth);
            m.tri(point(q,1),point(l,1),point((q+l)*.5,1.067),cream,M.cloth);
          }
          for(const d of [-1,1])beam(m,g,[x0+.401*d,.25,.213],[x0+.401*d,dy+.046,-.161],.029,oak);
        }else{
          // 彩窗样片。弯铅条随切片收口，四个短榫压到铁框，重量再由上角的两根吊索承担。
          const glass=step(g,x0,.351,-.64),wire=(a,b,r,c=iron)=>m.stem(a,b,r,r,c,M.metal,4);
          const width=.461;
          for(const d of [-1,1]){
            const top=glass(d*width,0,0);
            wire(g(x0,.247,.085),top,.013);
            wire(top,glass(d*width,0,-h),.024);
            const z=d===1?0:-h;
            wire(glass(-width,0,z),glass(width,0,z),.025);
          }
          const tone=['#397585','#9a5947','#507961'][j],lead='#56635f';
          const panel=k=>{
            const a=k*T/16,c=cos(a),d=sin(a),z=t=>h*(t-.5);
            const petal=.467+.041*j+.098*cos(a*[3,4,2][j]+1.646*j);
            return {
              outer:glass(.364*c,0,z(.401*d)),inner:glass(.364*petal*c,0,z(.401*petal*d)),
              foot:glass(width*c,0,z(.5*d))
            };
          };
          for(let k=0;k<16;k++){
            const a=panel(k),b=panel(k+1),t=coin(j,k);
            wire(a.outer,b.outer,.017);
            wire(a.inner,b.inner,.011,lead);
            if(!(k%2))wire(a.inner,a.outer,.01,lead);
            if(!(k%4))wire(a.outer,a.foot,.02);
            const blue=mix(j===1?'#678d93':'#819b91',tint,.173+.357*t);
            m.quad(a.inner,b.inner,b.outer,a.outer,k%4<=1?blue:mix(blue,'#d7d9c3',.443),M.glass);
            m.tri(a.inner,glass(0,0,-.5*h),b.inner,mix(tone,cream,.08+.13*t),M.glass);
          }
        }
      }
    }else if(x==='sheaf'||x==='stone'||x==='courtyard'){
      // 厨房的香草、小麦和石榴藤有不同的生长方向；冬季落叶后只留芽与枯穗。
      const ripe=x==='sheaf',winter=season==='winter',leaves=x==='courtyard';
      for(let j=0;j<(leaves?5:6);j++){
        const u=-2.16+(leaves?1.052:.864)*j+.166*r(j),bend=.414*(r(j,16)-.5);
        const h=.648+r(j,7)*.942;
        const p=g(u,.336,-h);
        m.stem(g(u,.233,.083),p,.012,.009,mix(oak,straw,.535),M.bark,5);
        const cord=x==='stone'?'#805142':leaves?'#70604b':'#866447';
        post(m,g,u,.336,-h-.161,.173,.051,.041,cord,M.bark,8);
        for(const y of [-.148,-.066])post(m,g,u,.336,-h+y,.036,.055,.053,mix(cord,straw,.361),M.bark,8,false);
        const opening=ripe?.381:.45,count=ripe?5:leaves?(winter?4:8):9;
        for(let i=0;i<count;i++){
          const k=r(j,i+2),v=((i+.583*k)/count-.45)*opening,w=.329+r(i+j)*.184;
          const tipH=-h-.807-.596*r(i,j+6),tx=u+bend+v,tip=g(tx,w,tipH);
          const base=[u,.336,-h-.088],target=[tx,w,tipH];
          if(ripe){
            const shade=mix('#b18756','#daba83',k);
            const cut=-h+.094+.166*k,shift=(cut-base[2])/(tipH-base[2]);
            m.stem(g(u+(tx-u)*shift,.336+(w-.336)*shift,cut),tip,.012,.006,shade,M.bark,3);
            if(i%2===0)rackLeaf(m,g,base,[tx-.072,w+.037,tipH+.126],.038,.011,shade,12,.033);
            wheatEar(m,g,tx,w,tipH,v*.327,k,i*2.319+j*.65,shade);
          }else if(!winter||!leaves){
            const c=mix(leaves?'#425944':'#4a6355',winter?'#a39679':leaves?season==='autumn'?'#bf8558':'#83a25e':'#abb48a',k);
            const span=(leaves?.071:.084)+.052*k;
            const mid=[u+(tx-u)*.354,.336+(w-.336)*.354,base[2]+(tipH-base[2])*.354];
            const end=[tx-v*.77-.141,w,tipH+.157];
            const sprout=(to,width,tilt,style)=>{
              // 叶片的透明茎尖在远处会被裁掉，留一段真实的支脉伸进叶基。
              const [a,b,d]=mid;
              const next=g(a+.278*(to[0]-a),b+.278*(to[1]-b)+.023,d+.278*(to[2]-d));
              m.stem(g(...mid),next,.007,.004,c,M.bark,3);
              rackLeaf(m,g,mid,to,width,tilt,c,style,.038);
            };
            m.stem(g(...base),g(...mid),.009,.007,mix(moss,oak,.359),M.bark,3);
            sprout(target,span,.031*sin(i+j),leaves?15:i%3===0?14:11);
            if(!leaves&&i%2===0)sprout(end,span*.866,-.038,15);
            if(leaves&&(j+i)%4===1){
              m.stem(g(...mid),tip,.009,.011,moss,M.bark,4);
              pomegranate(m,tip,k,season);
            }
          }else{
            // 干枝自然垂弯，前后各留一枚侧芽。两束之间留出晾干的间隔。
            const arc=t=>g(u+(tx-u)*t-.073*sin(t*PI+i*.119)*t,
              .336+(w-.336)*t+.038*sin(PI*t),base[2]+(tipH-base[2])*t);
            const mid=arc(.543);
            m.stem(g(...base),mid,.014,.01,wood,M.bark,4);
            m.stem(mid,arc(1),.011,.006,oak,M.bark,4);
            const twig=g(tx+(k-.57)*.197,.351+(w-.336)*.92,tipH+.172);
            m.stem(mid,twig,.008,.004,wood,M.bark,3);
            m.stem(twig,addZ(twig,-.061),.012,.007,russet,M.bark,4);
            if((i+j)%4===1)pomegranate(m,arc(1),k,season);
          }
        }
      }
    }else if(x==='cistern'){
      // 储泉人家以两道石卡固定陶管，漏水处爬出细蕨，水垢只在管口下方。
      const g=step(outer,-1.43,.359,0);
      post(m,g,0,0,.283,z-.192,.146,.146,'#926a54',M.plaster,8);
      for(const h of [1.127,3.544,5.713]){
        board(m,g,-.201,-.262,h-.037,.199,.038,h+.06,iron,M.metal);
        post(m,g,0,0,h-.089,.196,.164,.164,iron,M.metal,8);
      }
      runoff(m,outer,-1.287,.116,z,z-2.86,s.lime,key,.986);
      // 陶水管通进矮石座。细蕨从管座外侧的湿缝里长，朝外舒开，露出石卡。
      board(m,g,-.318,-.258,-.117,.271,.179,.298,mix(s.lime,'#66554b',.646),M.rock,3);
      const damp=mix(fern,'#467262',.36);
      for(let i=0;i<11;i++){
        const key=coin(i,27),a=.748*i+.117*key,side=i%2?-1:1;
        const x=-1.43+(.188+.055*key)*side,h=.684+.612*key+.244*cos(a);
        const start=[x,.265+.069*cos(a),.208+.041*key];
        const end=[x+(.088+.431*key)*side,.285+.251*key,h];
        rackLeaf(m,outer,start,end,.124+.046*cos(a),.045*sin(a*2.38),mix(moss,damp,.234+.717*key),14,.054);
      }
    }else{
      // 窑户晾胚；榆木屋的木样在阴处自然干燥。
      board(m,g,-1.749,.11,-1.918,1.747,.487,-1.797,wood);
      for(const d of [-1,1])beam(m,g,[d*1.467,.14,-2.698],[d*1.467,.436,-1.89],.051,oak);
      for(let i=0;i<6;i++){
        const u=(i-2.5)*.527,h=.513+.362*r(i);
        if(x==='potter'){
          const clay=mix('#945b4c','#cf8f68',r(i));
          const [H,R,t]=[[.525,.141,1],[1.143,.155,0],[.271,.181,2],[.686,.172,1],[.889,.121,0],[.413,.165,2]][i];
          earthenware(m,g,u,.301,-1.797,H,R,t,clay,i+.731);
        }else{
          // 隔开木样通风。细绳绕到整捆背面，再由侧面收住，上缘仍看得到板厚。
          const shade=mix(oak,straw,r(i)*.483),z=-1.797,front=.392+.019*r(i,51),width=.419;
          const n=i%3+3,edge=u-width*.5;
          for(let j=0;j<n;j++){
            const a=edge+width*j/n,b=a+width/n-.009,dx=i+j*7;
            board(m,g,a,.158,z,b,front-.012*r(dx,2),z+h*(.832+.323*r(dx,3)),mix(shade,cream,.146*r(dx,4)),M.plank,7);
          }
          for(const y of [z+h*.356,z+h*.421]){
            const w=edge+width-.01,rope=mix(ink,cream,.112*r(i,11));
            beam(m,g,[edge,.158,y],[w,.158,y],.009,rope,M.cloth);
            beam(m,g,[edge,front-.004,y],[w,front-.004,y],.009,rope,M.cloth);
            for(const x of [edge,w])beam(m,g,[x,.158,y],[x,front-.004,y],.009,rope,M.cloth);
          }
        }
      }
    }
  }
  const addZ=(p,h)=>[p[0],p[1],p[2]+h];
  // 近看可辨的石灰水垢和铜钉。墙脚淡绿处用同一朝向逐顶点晕开，叶影下更暗。
  function lichen(m,a,base,hue){
    const {f,s,i,key,w,damp}=a,r=(p,q=0)=>coin(key+p,q*7.941);
    const d=f(0,0,0),e=f(0,1,0),normal=[e[0]-d[0],e[1]-d[1],0];
    const bloom=(x,y,z,rx,rz,c1,c2,j)=>{
      const hue=mix(c1,c2,.371),mid=f(x,y,z);
      const p=k=>{
        const a=k*T/8,h=.249+.812*r(j,k%8);
        return f(x+cos(a)*rx*h,y,z+sin(a)*rz*h);
      };
      const l=k=>mix(c1,c2,.171+.244*r(j,k%8));
      for(let k=0;k<8;k++)m.triN(mid,p(k+1),p(k),normal,normal,normal,hue,l(k+1),l(k),M.flat);
    };
    const mason=s.home||s.id!=='market'&&s.id!=='pier'&&i!==0;
    if(mason){
      for(let j=0;j<9;j++){
        const t=w*(r(j+27)*1.894-.947);
        if(i===0&&abs(t)<1.776)continue;
        const z=1.171+.693*r(j*3,8);
        const color=r(j)<damp?'#676751':'#9c947c';
        bloom(t,base+.012,z,.049+.067*r(j),.076+.132*r(j+82),hue,color,j);
        if(r(j)<damp)bloom(t+.072,base+.014,z+.097,.032,.066,hue,color,j+1);
      }
    }
    if(!s.home)return;
    if(i===0){
      // 手推门柱，光落在被握浅的外角，绞接和防腐带高过石脚。
      for(const d of [-1,1]){
        const x=1.217*d,y=s.d+.203;
        const c=s.porch.arch?'#615044':s.id==='woodside'?'#624b37':ink;
        const h=4.102+.391*r(d),w=.097+.023*r(8);
        for(let j=0;j<5;j++){
          const u=x-.072+.031*j,t=h+.49*(r(j,3*d)-.5);
          m.tri(f(u,y,t-.237),f(u+.008,y,t+.431*r(j,71)),f(u+.014,y,t-.194),
            mix(c,'#b58d5d',.167+.211*r(0,j)),M.plank);
        }
        for(let j=0;j<2;j++){
          const z=(j?7.263:1.402)+.164*r(62,d);
          board(m,f,x-.123,y-.023,z,x+.124,y+.017,z+.13,iron,M.metal,3);
          m.stem(f(x,y,z+.067),f(x,y+.052,z+.067),.026,.034,copper,M.metal,6);
        }
        const u=d*(w+a.w-.389);
        if(!s.porch.awning||s.id==='sheaf')
          runoff(m,f,u,base+.007,s.top-.482,1.374+.573*r(6,d),s.lime,key+13.11*d,damp);
      }
    }else if(i!==2&&(!s.rear||i!==(s.flip===1?1:3))){
      // 百叶并非整块实板。竖缝在横档后止住，窗台的两只木托压在下沿。
      const c=i===1?.316:-.723;
      for(const d of [-1,1]){
        const x=c+1.302*d,y=a.l+.152;
        screen(m,f,x-.007,y,3.941,x+.007,7.837,mix(s.accent,'#332b22',.351),M.plank);
        for(let n=0;n<3;n++){
          const h=4.631+1.349*n;
          m.stem(f(x+.143*d,y-.018,h),f(x+.143*d,y+.029,h),.029,.027,iron,M.metal,6);
        }
        const u=c+.786*d;
        beam(m,f,[u,y-.043,3.312],[u,y+.135,3.749],.076,oak);
        runoff(m,f,u+.113*d,a.l+.111,3.722,.526+.268*r(3,d),s.lime,key+9.217*d,.921);
      }
    }
  }
  // 晾晒的椒果有人先摘走了一部分。果蒂扎在中间的绞绳上，肩膀鼓起，果尖向外弯。
  function pepperBraid(m,g,x,h,seed,n){
    const r=j=>coin(seed,j),drop=.438+.69*r(3),len=drop+.146*n;
    const p=(t,d=0,v=0)=>g(x+.064*sin(3.19*t/len)+d,.288+.053*sin(5*t)+v,h-t);
    const straw='#bc9563';
    for(let i=0;i<5;i++)m.stem(p(i*len/5),p((i+1)*len/5),.012,.014,i===3?oak:straw,M.bark,4);
    for(let i=0;i<n;i++){
      const t=drop+i*.127,angle=i*2.39+seed,c=cos(angle),s=sin(angle);
      const hue=mix('#8a3f2d',i===4?'#cb8350':'#cc5c37',r(27+i));
      const green=r(i)>.57?'#747039':'#8b8346',height=.743+.569*r(12+i);
      const u=.139*c,v=.116*s;
      const at=(t0,a=0,w=0,b=0)=>p(t+t0*height,u*a+w,v*a+b);
      const stalk=at(.086,.658);
      m.stem(p(t),stalk,.012,.018,green,M.bark,3);
      const ring=(side,z,a,b,e=0)=>{
        const turn=side*T/5+i*.421;
        return at(z,a,b*cos(turn)+e,.851*b*sin(turn));
      };
      const tip=at(1,1.8,.057*c-.048*s,.031*s);
      const rows=[[.113,.69,.032],[.211,.98,.083],[.624,1.594,.057,.043*c]];
      for(let j=0;j<5;j++){
        const a=ring(j,...rows[0]),b=ring(j+1,...rows[0]),c=ring(j,...rows[1]),d=ring(j+1,...rows[1]);
        const e=ring(j,...rows[2]),f=ring(j+1,...rows[2]);
        const color=j%3===0?mix(hue,'#e3955d',.194):hue;
        m.tri(stalk,a,b,green,M.flat);
        m.quad(a,c,d,b,color,M.plaster);m.quad(c,e,f,d,hue,M.plaster);
        m.tri(e,tip,f,mix(hue,'#793b2a',.253),M.plaster);
        if(j%2===0)m.tri(a,b,ring(j+.36,.269,1.064,.088),green,M.flat);
      }
    }
    const knot=p(drop-.136);
    for(let i=0;i<3;i++){
      const a=p(drop-.033,.204*cos(i*2+seed),.116*sin(i*2.3));
      m.tri(knot,a,p(drop+.241,.13*cos(i*2+seed),.105*sin(i*2.3)),i===0?'#69613f':'#95844e',M.flat);
    }
  }
  // 灯塔依山的一边原有不到一格宽的沟。挡土台从檐下落至截水槽，槽沿坡向西侧出水。
  // 内外皮连续封口，走到上巷能顺坡回去，海侧不再留一个可以卡入的夹层。
  function backwater(m,a,near,winter){
    const {w,l,f}=a,g=step(f,0,l),rock='#857666',cap='#ac997c';
    const {lip,last,edge}=C.backwater;
    const deck=(x,v,h=0)=>g(x,v,h+C.backwater.z(x,v));
    const cut=(s,v,h)=>deck(w*s,v,h);
    const stones=(j,n,along,at)=>{const x=-w+2*w*j/n;return deck(x,along,at);};
    const drain='#476263',snow=winter?'#c8c6b6':slate;
    if(!near){
      // 后方被崖岩遮掉的半段仍有实顶和内壁。底座横向接入木仓承台。
      for(const s of [-1,1]){
        const end=(x,y,z)=>g(s*(w+z),y,x);
        for(const [v,u] of [[edge,lip],[lip,last]]){
          m.quad(g(s*w,v,-.16),g(s*w,u,-.16),cut(s,u,-.34),cut(s,v,-.34),rock,M.rock);
          m.quad(cut(s,v,-.34),cut(s,u,-.34),cut(s,u),cut(s,v),cap,M.stone);
        }
        for(const k of [0,1,2,3]){
          const z=1.46+k*1.504;
          m.quad(end(z,.088,.003),end(z,2.61,.003),end(z+.047,2.61,.003),end(z+.047,.088,.003),'#685a50',M.stone);
        }
      }
      m.quad(g(-w,last,-.18),g(w,last,-.18),cut(1,last),cut(-1,last),rock,M.rock);
      m.quad(g(-w,edge,-.14),g(-w,edge,4.47),g(w,edge,4.47),g(w,edge,-.14),rock,M.rock);
      m.quad(g(-w,edge,4.46),g(-w,1.83,4.46),g(w,1.83,4.46),g(w,edge,4.46),rock,M.rock);
      for(let j=0;j<11;j++){
        const q=(k,v,h=0)=>stones(j+k,11,v,h);
        for(const [u,v,c] of [[edge,1.934,null],[1.934,lip,drain],[lip,2.329,drain],[2.329,last,cap]]){
          m.quad(q(0,u),q(1,u),q(1,v),q(0,v),c||mix(snow,'#575454',.109+.221*coin(j,31)),c===drain?M.metal:M.stone);
        }
      }
      // 铜管通向低侧格栅，不在上方陡坡凭空断开。
      const h=(x,y,z)=>g(-w-x,y,z);
      const elbows=[[0,lip,7.26],[.258,lip,7.179],[.318,lip,6.69],[.318,lip,5.269],[.318,.481,2.882],[.318,.481,1.38],[.561,.481,1.096]];
      for(let j=1;j<elbows.length;j++)m.stem(h(...elbows[j-1]),h(...elbows[j]),.112,.112,drain,M.metal,7);
      board(m,h,.286,.207,-.059,.881,.764,.514,rock,M.rock);
      board(m,h,.318,.241,.514,.845,.727,.535,iron,M.metal);
      return;
    }
    // 铅皮折缝、屋架压条和实际落水口的叶筛。
    for(let j=1;j<11;j++){
      const x=-w+2*w*j/11;
      m.quad(deck(x-.018,.089,.008),deck(x+.014,.089,.009),deck(x+.014,1.913,.011),deck(x-.018,1.913,.008),oak,M.plank);
    }
    for(const v of [.356,.826,1.267,1.719]){
      m.quad(cut(-1,v,.023),cut(1,v,.023),cut(1,v+.031,.019),cut(-1,v+.031,.019),'#404f57',M.metal);
    }
    for(let j=0;j<13;j++){
      const x=-w+.034+j*.059;
      m.stem(deck(x,1.953,.018),deck(x,2.305,.137),.013,.013,iron,M.metal,4);
    }
    const h=(x,y,z)=>g(-w-x,y,z);
    for(const [v,z] of [[.481,1.714],[.481,2.591],[lip,6.055]]){
      m.stem(h(.318,v,z),h(.318,v,z+.156),.143,.143,copper,M.metal,8);
      board(m,h,0,v-.04,z,.312,v+.04,z+.093,iron,M.metal);
    }
    for(let j=0;j<5;j++){
      const y=.481+(j-2)*.104;
      m.stem(h(.304,y,.548),h(.846,y,.548),.021,.021,iron,M.metal,4);
    }
  }
  function spill(m,s,t,rain){
    if(rain<.019)return;
    const {f,w,l}=aspect(s,2),h=(x,y,z)=>f(-w-x,l+y,z);
    // 水滴从铜管口落到格栅。连续阴雨时还有一股短水线，格栅处弹起少量亮点。
    const r=min(rain,1),n=Math.ceil(r*3.75);
    if(r>.25){
      const d=.012+.039*r;
      m.stem(h(.559,.481,1.096),h(.609,.481,.568),d,d*.732,'#91afb1',M.metal,5);
    }
    for(let i=0;i<n;i++){
      const v=t*(2.876+.714*i)+i*.32,a=v-floor(v),side=i%2?-1:1;
      const y=.481+.053*side,x=.578+.082*a;
      if(a<.74){
        const z=1.104-.957*a*a;
        m.tri(h(x-.018,y,z),h(x+.012,y,z-.014),h(x+.035,y,z-.138),'#c2ddd9',M.metal);
      }else{
        const q=(a-.74)/.26,z=.558+.158*sin(PI*q);
        m.tri(h(x-.007,y+q*.118*side,z),h(x+.026,y+q*.118*side,z),h(x,y+q*.091*side,z+.058),'#d0e7e1',M.metal);
      }
    }
  }
  function wallRope(m,a,near){
    const {f,l,w,key}=a,z=6.691;
    // 海边的敞口铺用风挡板。做有修补痕迹的横缝、榫带与短挂索，不往木板上抹灰泥。
    const g=step(f,0,l,0),tone='#a6845d';
    if(!near){
      for(const side of [-1,1]){
        const x=w*side;
        board(m,g,x*.67-.091,.018,.051,x*.67+.094,.112,10.43,oak,M.plank,1);
        beam(m,g,[x*.665,.064,z-.014],[x*.963,.047,3.039],.076,oak);
      }
      board(m,g,-w,.02,z-.19,w,.156,z+.082,tone,M.plank,3);
      board(m,g,-w,-.02,.105,w,.083,.593,'#705342',M.plank,1);
      return;
    }
    for(let i=0;i<12;i++){
      const y=.523+.811*i,at=w*(-.367+.722*coin(i,key));
      for(const d of [-1,1]){
        const h=y+.029*coin(key,i+d);
        m.quad(g(at,.007,y),g(w*d,.007,h),g(w*d,.007,h+.023),g(at,.007,y+.026),tone,M.plank);
        if(d>0)screen(m,g,at,.008,y,at+.018,y+.821,tone,M.plank);
      }
    }
    for(const side of [-1,1]){
      for(let j=0;j<3;j++){
        if(side===1&&j===1)continue;
        const x=side*(.927+1.01*j),h=z-.071;
        beam(m,g,[x,.127,h],[x,.331,h+.037],.051,iron);
        pepperBraid(m,g,x,h,key+side*24.638+j,side===1?j===0?7:4:6-j);
      }
    }
  }
  function archFeet(m,season){
    // 听风廊的路中心留给起步和转身，四个石础边只剩榫箍与被踩短的矮丛。
    const snow=season==='winter',f=(x,y,z)=>[ax+x,ay+y,az+z];
    for(const side of [-1,1])for(const end of [-1,1]){
      const x=2.193*side,y=1.434*end;
      post(m,f,x,y,1.227,.157,.247,.25,iron,M.metal,7,false);
      post(m,f,x,y,.78,.047,.391,.386,'#938071',M.stone,8,false);
      const prev=m.sway;m.sway=.023;
      for(let j=0;j<6;j++){
        const u=x+(.33+.172*coin(j,x))*side,v=y+.189*coin(y,j)*end;
        const [a,b]=f(u,v,0),z=max(C.floor(a,b)-az,abs(u)<2.614?.06:-2);
        const h=snow?.28:.688;
        const tx=u+.146*sin(j*2.4),ty=v+.076*cos(j*2.4),r=h*(.167+.833*coin(x+y,j));
        m.quad(f(u-.034,v,z-.029),f(u+.041,v+.017,z-.043),
          f(tx+.018,ty+.008,z+.91*r),f(tx-.013,ty,z+r),j%2?fern:moss,M.leaf);
      }
      m.sway=prev;
    }
  }
  function weather(m,s,season,near){
    const home=s.home,open=s.id==='pier'||s.id==='market';
    // 鞋底和磨痕是近看才会出现的表面色。避免写进地形，原地换季也不会凭空升一格。
    if(near){
      threshold(m,s,season==='winter');
      if(home){
        innerTimber(m,s);
        if(s.id==='quay')pilotLoft(m,s,s.top-.467,null);
      }
    }
    for(let i=0;i<4;i++){
      const a=aspect(s,i),{w,l,f,key,damp,age,wind}=a;
      const base=home?'#918170':s.id==='garden'?'#907e66':'#8b7969';
      const y=home?l+.109:i===2?l:l+.096;
      const solid=home||i!==0&&!open;
      // 门窗与百叶底板常驻。窗铆条只有三厘厚，和墙脚、贴边栽植同时交付。
      if(near&&home&&sideWindow(s,i)){
        const x=i===1?.316:-.723,b=4.948-1.138;
        for(const a of [-1,1]){
          const u=x+a*(1.85*.5+.377);
          for(let j=0;j<3;j++){
            const z=4.02+b*(.144+.354*j);
            screen(m,f,u-.221,l+.145,z,u+.224,z+.151,oak,M.plank);
          }
        }
      }
      if(near)lichen(m,a,y,base);
      if(s.id==='pier'&&i===2){backwater(m,a,near,season==='winter');continue;}
      if(open&&i===2)wallRope(m,a,near);
      if(!near&&solid){
        if(i===0)for(const side of [-1,1]){
          const lo=s.porch.arch?1.769:1.36;
          footing(m,a,side<0?-w+.177:lo,side<0?-lo:w-.188,y,base);
        }else footing(m,a,-w+.183,w-.183,y,base);
      }
      for(const d of [-1,1]){
        const x=d*(w-.378-.514*coin(key,d)),k=coin(key,d*127);
        if(!near&&home&&i!==0&&k<.44+.527*age)
          runoff(m,f,x,y+.001,2.353,1.921,base,key+d,1.3*damp);
        if(near&&home&&i!==0&&k<.49+.47*age)
          runoff(m,f,x,y+.001,s.top-.44,1.923+2.211*wind,s.lime,key+3*d,damp);
        if(d===1&&i>0&&k<.414&&!near)continue;
        roots(m,a,x,l+(home?.207:i===0?.543:.267),season,near);
      }
      if(home){drain(m,a,near);if(i===2)tradeRack(m,a,season,near);}
    }
  }
  function verge(m,o,sites){
    const viewer=o.player||o.viewer;
    if(!PP.g3.detail||!viewer||!Number.isFinite(viewer.u))return;
    const {u,v}=viewer,season=o.snow||o.snowy?'winter':o.season??PP.season?.()??'summer';
    const show=s=>{
      if((s.cx-u)**2+(s.cy-v)**2>21**2)return;
      PP.g3.detail(m,'sward-'+s.id+'-'+season,q=>weather(q,s,season,true));
      if(s.id==='pier'&&season!=='winter')spill(m,s,o.t||0,+PP.env?.get?.()?.fx?.rain||0);
    };
    for(const s of homes)show(s);
    for(const s of sites)show(s);
  }
  const sideWindow=(s,i)=>(i===1||i===3)&&(!s.rear||i!==(s.flip===1?1:3));
  function frame(m,s,side){
    const {pt,w,d,lime,tile,accent,top}=s;
    const front=side===0,back=side===2;
    const k=side%2?d:w,l=side%2?w:d;
    const f=step(pt,0,0,0,side*PI/2);
    // 柱与窗框包住切口，不在每个拼缝上藏两道重复的封板。
    const wall=(a,z,b,h,c=lime,mat=M.plaster)=>{
      screen(m,f,b,l-.109,z,a,h,c,mat);
      if(mat!==M.plaster||!eroded(m,s,side,f,c,a,b,l+.109,z,h))screen(m,f,a,l+.109,z,b,h,c,mat);
    };
    const foot=(a,b)=>wall(a,-.893,b,2.49,'#918170',M.stone);
    const cut=(a,b,c,z,width,height,shutters=false,cap=1.138)=>{
      const r=width*.5,H=z+height;
      foot(a,b);
      wall(a,2.49,b,z);wall(a,z,c-r,H);wall(c+r,z,b,H);wall(a,H,b,top);
      const arch=front&&['cistern','ringer','courtyard','stone'].includes(s.id)?lime:null;
      if(cap&&!arch)for(const t of [-1,1]){
        for(const y of [l-.109,l+.109])m.tri(f(c,y,H),f(c+t*r,y,H),f(c+t*r,y,H-cap),lime,M.plaster);
        m.quad(f(c,l-.109,H),f(c+t*r,l-.109,H-cap),f(c+t*r,l+.109,H-cap),f(c,l+.109,H),ink,M.plank);
      }
      light(m,f,c,l,z,width,height,accent,shutters,cap,arch);
    };
    if(front){
      // 门柱、窗框、石楔由同一片立面放样，避免纸做的假窗和十户一式的木三角。
      const {arch,awning,span,eave,level,drop}=s.porch;
      const posts=arch?'#615044':s.id==='woodside'?'#624b37':ink;
      const beamTop=arch?9.548:8.971;
      for(const a of [-1,1]){
        const [x,X]=a<0?[-k,-1.18]:[1.18,k];
        const c=a*(k+1.181)*.505;
        cut(x,X,c,3.945,1.031,3.845,false,s.frontCap);
        board(m,f,a*1.217-.127,l-.235,-.04,a*1.217+.127,l+.19,arch?8.286:8.719,posts,M.plank,1);
        if(arch){
          // 石拱有内弧和厚度，外立面石楔在 SEAWALL.entry，室内露出同一条内拱。
          const p=(j,r,y)=>f(a*r*cos(j*PI/10),l+y,8.138+.976*r*sin(j*PI/10));
          for(let j=0;j<5;j++){
            const x=q=>a*1.181*cos(q*PI/10);
            const tint=j%2?'#978271':'#b19c82';
            m.quad(p(j,1.181,-.221),p(j+1,1.181,-.221),p(j+1,1.181,.191),p(j,1.181,.191),tint,M.stone);
            for(const y of [-.109,.109])m.quad(p(j,1.181,y),p(j+1,1.181,y),f(x(j+1),l+y,beamTop),f(x(j),l+y,beamTop),lime,M.plaster);
            m.quad(p(j,1.102,-.224),p(j+1,1.102,-.224),p(j+1,1.387,-.224),p(j,1.387,-.224),tint,M.stone);
          }
        }else if(s.style===3||s.id==='stone'){
          // 收回斜撑的内端，给戴帽与长耳的来客让出门心上沿。
          beam(m,f,[a*1.164,l+.213,7.697],[a*.792,l+.209,8.892],.111,posts);
        }
        // 托架由廊檐外缘回接墙身。陶窑在晾胚架下另出小棚，不把梁插进门灯。
        if(s.id==='quay')continue;
        const brace=a*(span-.095);
        const edge=s.id==='potter'?.837:eave-.057,h=s.id==='potter'?10.341:level-.033;
        beam(m,f,[brace,l+.106,h-1.561],[brace,l+edge,h],.089,oak);
      }
      if(s.work)highLight(m,s,beamTop);
      else wall(-1.181,beamTop,1.181,top);
      if(!arch){
        board(m,f,-1.387,l-.254,8.626,1.387,l+.224,9.101,posts);
        if(s.style===1)screen(m,f,-1.267,l+.226,8.762,1.267,8.889,accent,M.plank);
      }
      board(m,f,-1.528,l-.113,-.15,1.513,l+.617,.092,arch?'#9e917f':'#b4a183',M.stone);
      // 盛行风一侧用突窗本身遮雨，另出整面瓦棚会切穿舱底。
      if(s.id!=='quay'||!PP.SEAWALL){
        beam(m,f,[-span,l+eave,level-.018],[span,l+eave,level-.018],.069,posts);
        if(!PP.SEAWALL||!awning){
          const roof=(x,t,z)=>f(x*(span+.156),l+.027+t*(eave+.047),level+(1-t)*drop+z);
          m.quad(roof(-1,0,.113),roof(1,0,.113),roof(1,1,.113),roof(-1,1,.113),tile,M.tile);
          m.quad(roof(-1,1,.113),roof(1,1,.113),roof(1,1,-.124),roof(-1,1,-.124),oak,M.plank);
          for(const a of [-1,1])m.quad(roof(a,0,.113),roof(a,1,.113),roof(a,1,-.124),roof(a,0,-.124),posts,M.plank);
        }
      }
    }else if(back){
      if(s.rear){
        const c=s.flip*(w-2.122);
        cut(-k,k,c,8.423,1.547,2.936);
      }else{
        foot(-k,k);wall(-k,2.49,k,top);
      }
      const key=s.pk*7.614+3.34,height=s.rear?7.612:7.431+1.945*coin(key,15);
      for(const a of [-1,1]){
        const start=s.style===1?.659:s.style===0?.921:.976;
        const end=s.style===3?.706:s.style===0?.531:s.style===1?.381:.143;
        beam(m,f,[a*k*start,l+.153,2.616],[a*k*end,l+.159,height-.053],.095,ink);
        if(!s.rear)screen(m,f,k*.188*a-.224,l+.13,11.052,k*.188*a+.224,12.236,'#5a4437',M.plank);
      }
    }else{
      const c=side===1?.316:-.723;
      if(!sideWindow(s,side)){
        // 榆木架、渔网与果架就在这面实墙里侧，寝龛上另开透气窗。
        foot(-k,k);wall(-k,2.49,k,top);
        for(const a of [-1,1])beam(m,f,[a*(k-.168),l+.135,2.684],[a*k*.614,l+.131,top-.356],.091,oak);
      }else{
        cut(-k,k,c,4.02,1.85,4.948,true);
        beam(m,f,[-k+.171,l+.127,3.083],[c-1.405,l+.125,9.035],.098,ink);
      }
    }
    board(m,f,-k-.15,l-.147,-.451,-k+.147,l+.151,top+.116,ink,M.plank,1);
    board(m,f,-k-.156,l-.172,top-.44,k+.156,l+.183,top+.127,ink,M.plank,2);
    if(!front)board(m,f,-k-.01,l+.106,2.382,k+.018,l+.199,2.718,oak,M.plank,18);
    else for(const side of [-1,1])screen(m,f,1.348*side,l+.139,2.382,side*(k-.104),2.718,oak,M.plank);
  }
  // 同一圈墙柱可以托两类母架。泉宅的集雨坡、邻灶的通长气楼、
  // 石榴庭的矮檐和牧户的陡草顶都要四向排水，各自的折坡、吻口和露檐不同。
  const hipped={
    // [檐挑宽，檐挑深，顶脊半长，顶脊半深，削角，起翘，曲度，檐材]
    courtyard:[.814,.994,1.968,.253,.312,.234,.403,oak],
    glen:[.857,.797,1.087,.384,.571,.311,-.947,'#7d543a'],
    cistern:[.702,.821,.913,.947,.479,.217,.472,'#42635b'],
    stone:[.613,.704,.535,1.572,.219,.111,.047,ink]
  };
  function hip(m,s,snow){
    const {id,w,d,tile,lime,top,rise,pt:f,bias}=s;
    const [dx,dy,capX,capY,chamfer,lift,round,trim]=hipped[id];
    const wet=id==='cistern',hay=id==='glen',kitchen=id==='stone',vine=id==='courtyard';
    const height=t=>top-.466+t*(rise+.466)-round*sin(t*PI);
    const at=(t,i,h=0)=>{
      const X=w+dx+(capX-w-dx)*t,Y=d+dy+(capY-d-dy)*t;
      const c=chamfer*(1-.727*t);
      const side=i%8,coordinates=[[X-c,Y],[-X+c,Y],[-X,Y-c],[-X,-Y+c],[-X+c,-Y],[X-c,-Y],[X,-Y+c],[X,Y-c]];
      const [x,y]=coordinates[side];
      return f(x+bias*t,y,height(t)+h+lift*(1-t));
    };
    const fascia=i=>{
      const x=[w-.063,-w+.063,-w,-w,-w+.063,w-.063,w,w][i%8];
      const y=[d,d,d-.063,-d+.063,-d,-d,-d+.063,d-.063][i%8];
      return f(x,y,top-.133);
    };
    // 外圈收边回到下层墙头。这样在门前仰望能见到檐底，不能透过瓦缝看天空。
    for(let j=0;j<8;j++){
      const facet=j%2===1;
      m.quad(at(0,j),at(0,j+1),at(0,j+1,-.419),at(0,j,-.419),trim,M.plank);
      m.quad(at(0,j,-.417),at(0,j+1,-.417),fascia(j+1),fascia(j),ink,M.plank);
      const n=hay?5:6;
      for(let k=0;k<n;k++){
        const a=k/n,b=(k+1)/n;
        const color=snow?mix('#c8d1ce','#efede6',coin(j,k)):mix(tile,hay?'#bf984f':wet?'#9fa68c':'#774632',coin(j,k)*.343);
        const mat=snow?M.snow:hay?M.pthatch:M.tile;
        m.quad(at(a,j,.073),at(a,j+1,.073),at(b,j+1),at(b,j),color,mat);
        m.quad(at(a,j),at(a,j+1),at(a,j+1,.073),at(a,j,.073),k===0?oak:trim,hay?M.pthatch:M.plank);
      }
      if(!facet)continue;
      const seams=hay?3:kitchen?1:2;
      for(let n=0;n<seams;n++){
        const edge=t=>at(t,j,.058);
        m.stem(edge(n/seams),edge((n+1)/seams),.059,.054,wet?flashing:trim,wet?M.metal:M.plank,4);
      }
    }
    const z=top+rise;
    // 屋心是矮脊、通气舱或环形天窗，不摆一个额外的封闭楼层。
    if(wet){
      const tint='#456f67';
      for(let i=0;i<8;i++){
        const glass=(k,h)=>{const a=at(1,k);return [a[0],a[1],a[2]+h];};
        m.quad(glass(i,0),glass(i+1,0),glass(i+1,1.272),glass(i,1.272),'#92b6aa',M.glass);
        m.stem(glass(i,0),glass(i,1.439),.054,.041,trim,M.metal,4);
        m.quad(glass(i,1.212),glass(i+1,1.212),glass(i+1,1.426),glass(i,1.426),tint,M.metal);
        m.tri(glass(i,1.403),glass(i+1,1.403),f(bias,0,z+3.961),snow?'#dbdfd7':tint,snow?M.snow:M.metal);
      }
      post(m,f,bias,0,z+3.539,1.066,.128,.032,iron,M.metal,6);
      // 斜排瓦檐铜槽分两股汇入水管，落到门廊背风侧。
      for(const dir of [-1,1]){
        const my=d+dy+.021;
        const lip=[dir*(w+dx-chamfer),my,top-.741];
        beam(m,f,[0,my,top-.462],lip,.092,trim,M.metal,5);
        const down=[dir*(w+.133),d+.152,top-1.337];
        beam(m,f,lip,down,.089,flashing,M.metal,5);
        beam(m,f,down,[down[0],down[1],.38],.077,trim,M.metal,5);
        post(m,f,down[0],down[1],.084,.526,.191,.164,'#787267',M.stone,6);
      }
    }else{
      const rim=kitchen?1.415:.369,slip=hay?.173:.036;
      for(let j=0;j<8;j++){
        m.quad(at(1,j),at(1,j+1),at(1,j+1,rim),at(1,j,rim),kitchen?ink:trim,M.plank);
        m.tri(at(1,j,rim),at(1,j+1,rim),f(bias,0,z+rim+.391),snow?'#e0d9c7':tile,snow?M.snow:M.tile);
      }
      if(kitchen){
        for(const side of [-1,1]){
          const x=bias+side*(capX+.072);
          for(let j=0;j<4;j++){
            const t=z+.214+j*.279;
            m.quad(f(x,-capY,t),f(x,capY,t),f(x-.139*side,capY,t+.21),f(x-.139*side,-capY,t+.21),wood,M.plank);
          }
          m.quad(f(x,-capY-.165,z+1.292),f(x,capY+.165,z+1.292),
            f(bias,capY+.165,z+2.174),f(bias,-capY-.165,z+2.174),snow?'#e0d9c7':tile,snow?M.snow:M.tile);
        }
      }else beam(m,f,[bias-capX-.173,0,z+rim+slip],[bias+capX+.173,0,z+rim+slip],.172,trim,M.plank,6);
    }
    if(vine){
      // 园架托在两根立柱上。细桁伸出墙头，叶穗垂向两边的厢窗。
      for(const k of [-1,1]){
        const x=k*(w-.404);
        beam(m,f,[x,.242+d,9.432],[x,d+1.221,11.297],.119,oak);
        beam(m,f,[x,d+.139,11.297],[x,d+1.417,11.297],.103,ink);
      }
      beam(m,f,[-w+.189,d+1.196,11.392],[w-.216,d+1.196,11.392],.094,oak);
      for(let j=-4;j<=4;j++)beam(m,f,[j*.811,d+.053,11.917],[j*.811,d+1.545,11.401],.055,wood);
    }
    // 烟囱位置由炉口固定，取该处四坡的实际下限，勿让管口埋进瓦片。
    const cap=min((dy+.339)/(d+dy-capY),(dx+1.142)/(w+dx-capX-bias*s.flip));
    return height(cap)+lift*(1-cap);
  }
  // 六座山墙根据用途各自放样。晒麦仓的折腰容纳吊轮，铃匠屋尖拱高收，
  // 制玻璃人让向阳一面接光，窑口反扣风帽，榆木屋压低林荫侧，引航家迎风面较陡。
  function pitchAt(s,a,t,v=0){
    const {top,rise,id}=s;
    const edge=t*(rise+1.027),arc=sin(t*PI),lift=v*v;
    let curve=-.788*arc,eave=.156;
    switch(id){
      case 'potter':curve=min(1,t*4)*min(1,(1-t)*1.5)*1.273;eave=.072;break;
      case 'glazier':curve=a>0?.056*arc:-1.473*arc;eave=.113;break;
      case 'sheaf':curve=(rise+1.027)*.276*(1-abs(2*t-1));eave=.096;break;
      case 'woodside':curve=(a<0?.268:-1.132)*arc+.271*sin(2*PI*t);eave=.634;break;
      case 'quay':curve=arc*(a<0?.784:-.166);eave=.069;break;
      case 'ringer':curve=-1.261*arc;eave=.371;break;
    }
    return top+rise-edge+curve+lift*eave;
  }
  // 制玻璃人把朝海的一条瓦坡换成透光板。玻璃与瓦共享相同的挂瓦口。
  function roofGlass(m,point,j,snow,shade){
    const a=j/8,b=a+.125;
    for(const side of [-1,1]){
      const edge=side*.404;
      m.quad(point(a,side),point(a,edge),point(b,edge,.114),point(b,side,.114),shade,snow?M.snow:M.tile);
      m.quad(point(b,side),point(b,side,.114),point(b,edge,.114),point(b,edge),ink,M.plank);
      m.stem(point(a,edge,.126),point(b,edge,.126),.079,.072,oak,M.plank,4);
      for(const k of [0,1]){
        const y=.202*k*side,Y=y+.202*side;
        const c=(j+k+(side>0?1:0))%4===0?'#8c9e9a':k===1?'#7c9297':'#acbdb0';
        m.quad(point(a,y,.061),point(a,Y,.061),point(b,Y,.061),point(b,y,.061),c,M.glass);
        if(k||side>0)m.stem(point(a,y,.097),point(b,y,.097),.022,.024,iron,M.metal,4);
      }
    }
    m.stem(point(a,-.412,.116),point(a,.412,.116),.049,.052,'#769083',M.metal,4);
    if(j===4)m.stem(point(b,-.412,.116),point(b,.412,.116),.069,.071,oak,M.plank,4);
  }
  // 烧窑时余热沿高处的通风道排出。两扇斜板挡风雨，出风口上方有一道反扣的陶瓦风帽。
  function kilnVent(m,s,snow){
    const {pt:f,top,rise,bias:b,w,d}=s,peak=top+rise,end=d-.774;
    for(const dir of [-1,1]){
      const x=b+(dir*(w+.662)-b)*.125;
      const h=pitchAt(s,dir,.125);
      for(const a of [-1,1]){
        const y=end*a;
        m.tri(f(x,y,h-.008),f(b,y,peak),f(b,y,peak+1.781),'#975940',M.plaster);
        m.tri(f(x,y,h-.008),f(x,y,peak+1.124),f(b,y,peak+1.781),'#ac735a',M.plaster);
        beam(m,f,[x,y,h-.055],[x,y,peak+1.179],.071,ink);
        beam(m,f,[x+dir*.384,y+a*.307,peak+1.011],[b,y+a*.307,peak+2.195],.103,ink);
      }
      for(let j=0;j<3;j++){
        const z=h+.091+j*.611;
        m.quad(f(x+dir*.131,-end,z),f(x+dir*.131,end,z),f(x,end,z+.465),f(x,-end,z+.465),'#754838',M.plank);
      }
      const x1=x+dir*.392,y=end+.383;
      m.quad(f(x1,-y,peak+1.048),f(x1,y,peak+1.048),f(b,y,peak+2.199),f(b,-y,peak+2.199),
        snow?'#d8d6cb':'#a75a41',snow?M.snow:M.tile);
      beam(m,f,[x1,-y,peak+1.032],[x1,y,peak+1.032],.079,'#875240');
    }
    beam(m,f,[b,-end-.471,peak+2.201],[b,end+.471,peak+2.201],.121,'#b77f58',M.tile,6);
  }
  // 麦穗院向海的侧面是归港时最先见到的墙。屋面开短横脊，朝海的百叶槽给存粮夹层换气。
  // 脊端和槽两侧沿真实屋坡收回，挑梁接主柱，排水从朝海檐口的一头回到墙脚。
  function grainGable(m,s,snow){
    const g=step(s.pt,0,0,0,PI*.5),w=s.w,d=s.d,f=step(g,-.568,w,0);
    const axis=s.w+.662+s.bias;
    const reach=t=>t*axis-s.bias-w;
    const z=(t,q=0)=>pitchAt(s,-1,t,q)+.16;
    const slot=.799,along=reach(slot),low=z(slot)-.223,high=low+3.101,H=high+1.704;
    const R=.843;
    // 四层斜放百叶的背后是透气槽。两侧山板的最低点埋进瓦坡。
    screen(m,f,-R,along,low,R,high,iron,M.plank);
    m.tri(f(-R,along,high),f(R,along,high),f(0,along,H),wood,M.plank);
    for(const sign of [-1,1]){
      const x=sign*R;
      const edge=reach(.565);
      m.quad(f(x,along,low),f(x,edge,low),f(x,edge,high),f(x,along,high),ink,M.plank);
      beam(m,f,[x,along+.016,low],[x,along+.016,high],.067,oak,M.plank,5);
      beam(m,f,[x,along+.016,high],[0,along+.016,H],.065,oak,M.plank,5);
      const r=x+sign*.192,top=snow?'#dedfd7':'#9b5d45',off=along+.187;
      const p=(t,y,dz=0)=>f(r*t,y,H+.143-2.089*t+dz);
      const edgeAt=t=>reach(.408+.168*t);
      for(let j=0;j<4;j++){
        const a=j/4,b=a+.25;
        m.quad(p(a,edgeAt(a)),p(a,off),p(b,off,.074),p(b,edgeAt(b),.074),top,snow?M.snow:M.tile);
        m.quad(p(a,off),p(b,off,.074),p(b,off,-.157),p(a,off,-.208),oak,M.plank);
      }
      beam(m,f,[r,edgeAt(1),high-.246],[r,off+.026,high-.224],.062,ink);
      board(m,f,sign*.358-.043,along-.019,high-.027,sign*.358+.043,along+.048,high+.849,oak);
    }
    for(let j=0;j<4;j++){
      const a=low+.251+j*.671;
      m.quad(f(-.771,along+.14,a),f(.771,along+.14,a),f(.771,along+.017,a+.421),f(-.771,along+.017,a+.421),j%2?wood:oak,M.plank);
    }
    beam(m,f,[0,reach(.254),H+.15],[0,along+.271,H+.137],.091,mix(s.tile,flashing,.58),M.metal,6);
    board(m,f,-1.056,along-.127,low-.156,1.056,along+.261,low+.119,oak);
    // 木斗在窗下接雨，边沿加固。带孔的边板不盖住窗台，斜撑的两端有落点。
    const sill=step(g,.316,w,0);
    board(m,sill,-1.229,.087,3.684,1.229,.523,3.964,oak);
    board(m,sill,-1.233,.512,3.805,1.22,.572,4.18,wood);
    for(const k of [-1,1]){
      board(m,sill,k*.866-.074,.131,3.416,k*.866+.074,.591,3.748,ink);
      beam(m,sill,[k*.866,.134,2.754],[k*.866,.483,3.672],.073,ink);
      beam(m,sill,[k*1.262,.131,8.171],[k*2.29,.136,11.416],.103,oak);
      board(m,sill,k*1.132-.063,.117,2.662,k*1.132+.063,.228,10.37,ink,M.plank,1);
    }
    board(m,g,-d+.036,w+.096,9.876,d-.036,w+.211,10.217,ink,M.plank,2);
    const eave=w+.674,lip=s.top-1.223,X=d-.29;
    board(m,g,-d-.518,eave-.139,lip-.157,d+.487,eave+.074,lip+.1,iron,M.metal);
    for(let j=-2;j<=2;j++){
      const x=j*(d-.474)*.5;
      beam(m,g,[x,w+.061,lip-1.137],[x,eave-.024,lip-.139],.059,ink);
    }
    beam(m,g,[X,eave,lip-.038],[X,w+.21,lip-.816],.076,'#646862',M.metal,6);
    beam(m,g,[X,w+.21,lip-.816],[X,w+.21,.369],.076,flashing,M.metal,6);
    for(const z of [1.417,4.736,9.107])post(m,g,X,w+.21,z,.141,.104,.104,iron,M.metal,7);
    post(m,g,X,w+.21,-.182,.739,.161,.123,slate,M.stone,7);
  }
  // 麦仓的滑车伸出檐外。短绳挂钩贴山墙收起，不占搬粮和账台的通行面。
  function grainLift(m,s){
    const {pt:f,bias:x,d,top,rise}=s,z=top+rise-1.178,y=d+1.537;
    board(m,f,x-.127,d-.322,z-.199,x+.13,y+.263,z+.213,oak);
    for(const sign of [-1,1]){
      beam(m,f,[x+.552*sign,d+.177,z-2.611],[x+.114*sign,y-.426,z],.073,ink);
      const at=(j,r)=>f(x+.101*sign,y+r*cos(j*T/10),z-1.216+r*sin(j*T/10)*K);
      for(let j=0;j<10;j++){
        m.quad(at(j,.283),at(j,.392),at(j+1,.392),at(j+1,.283),oak,M.plank);
        if(j%2===0)m.tri(at(j,.314),at(j+1,.314),at(j,0),ink,M.plank);
      }
      beam(m,f,[x+.149*sign,y,z-.111],[x+.149*sign,y,z-1.219],.059,iron,M.metal);
    }
    beam(m,f,[x-.219,y,z-1.23],[x+.219,y,z-1.23],.058,copper,M.metal,5);
    const low=z-4.17;
    beam(m,f,[x,y+.331,z-1.217],[x,y+.331,low],.044,straw,M.cloth);
    beam(m,f,[x,y-.335,z-1.217],[x,d+.517,low+.325],.038,straw,M.cloth);
    post(m,f,x,y+.331,low-.414,.471,.139,.067,iron,M.metal,5);
    for(const k of [-1,1])beam(m,f,[x,y+.331,low-.396],[x+.236*k,y+.331,low+.019],.035,iron,M.metal);
  }
  // 引航家在背岸的山墙上托一盏低位航灯。它与远处的高钟楼高度、平面和用途均不同。
  // 左跨收船帆，右跨是原来的挑窗。屋檐从桩外收向弧形舱底，
  // 让右边旧铜包与新补的蓝青瓦各有一条清楚的收边。门灯仍从原来的横梁起吊。
  function pilotPorch(m,s,snow){
    const f=step(s.pt,0,s.d),limit=s.bias-1.371,edge=-s.w+.129;
    const L=(t)=>edge-.061*t;
    const R=(t)=>limit+.117*t+.273*t*t;
    const p=(u,v,z=0)=>f(L(v)+(R(v)-L(v))*u,.099+1.153*v,
      11.401-1.337*v-.312*sin(PI*v)+.083*cos(2.9*u)+z);
    for(let i=0;i<4;i++){
      const l=i/4,r=(i+1)/4;
      for(let k=0;k<9;k++){
        const a=k/9,b=(k+1)/9;
        const tint=snow?'#d2d9cd':mix('#385356','#9ca790',.114+.236*coin(i,3*k));
        m.quad(p(a,l),p(b,l),p(b,r,.067),p(a,r,.067),tint,snow?M.snow:M.tile);
      }
      m.quad(p(0,r,.067),p(1,r,.067),p(1,r,-.149),p(0,r,-.149),i===3?ink:oak,M.plank);
      m.quad(p(1,l,-.147),p(1,r,-.147),p(0,r,-.147),p(0,l,-.147),wood,M.plank);
      for(const side of [0,1])m.quad(p(side,l),p(side,r,.067),p(side,r,-.24),p(side,l,-.24),ink,M.plank);
    }
    for(let i=0;i<9;i++){
      const a=i/9,b=(i+1)/9;
      m.quad(p(a,1,-.148),p(b,1,-.148),p(b,1,-.436),p(a,1,-.436),i%2?'#7a392c':russet,M.plank);
      m.quad(p(a,1,-.436),p(b,1,-.436),p(b,1,-.522),p(a,1,-.522),straw,M.plank);
    }
    for(const x of [-3.594,-1.246]){
      board(m,f,x-.086,.097,9.646,x+.086,1.174,9.902,oak);
      beam(m,f,[x,.117,8.177],[x,1.103,9.779],.097,ink,M.plank,6);
      beam(m,f,[x,.113,9.503],[x,.538,8.862],.049,iron,M.metal);
    }
    // 悬窗下的承重拱根抱住右边的门框。腰板三段，靠外一块换过。
    const x=s.bias;
    board(m,f,x+.483,.112,8.37,x+.681,.287,9.779,oak);
    beam(m,f,[x+.624,.266,8.677],[x+.283,.86,9.855],.104,ink,M.plank,6);
    for(let j=0;j<3;j++){
      const a=x-.489+.327*j;
      screen(m,f,a,.86,9.71,a+.323,9.898,j===2?'#b6b2a0':flashing,M.metal);
    }
  }
  function beacon(m,s,snow){
    const {pt:f,w,d,top,rise}=s,x=w-1.136,y=-d+.812,h=top+rise*.902;
    const at=(j,r,z)=>f(x+r*cos(T*j/8),y+r*sin(T*j/8),z);
    post(m,f,x,y,top-.317,h-top+.354,.879,.713,'#ac9272',M.stone,8,false);
    post(m,f,x,y,h,.495,.848,1.011,ink,M.plank,8);
    for(let i=0;i<8;i++){
      m.quad(at(i,.714,h+.476),at(i+1,.714,h+.476),at(i+1,.714,h+3.396),at(i,.714,h+3.396),
        i%2?'#9aafaa':'#c1b79b',M.glass);
      m.stem(at(i,.728,h+.401),at(i,.728,h+3.653),.059,.046,iron,M.metal,4);
      m.quad(at(i,.729,h+1.846),at(i+1,.729,h+1.846),at(i+1,.729,h+1.993),at(i,.729,h+1.993),'#65746b',M.metal);
    }
    post(m,f,x,y,h+.826,2.124,.286,.331,'#edbb68',M.glow,7);
    post(m,f,x,y,h+3.269,.312,.812,1.167,'#40615f',M.metal,8);
    post(m,f,x,y,h+3.581,.644,1.167,.778,snow?'#e2e4db':'#4d7065',snow?M.snow:M.metal,8,false);
    post(m,f,x,y,h+4.206,1.396,.789,.114,snow?'#dfddd5':'#5d7a6c',snow?M.snow:M.metal,8,false);
    post(m,f,x,y,h+5.569,1.012,.101,.041,'#6a7b70',M.metal,6);
  }
  // 屋脊不强行居中。海风面的长坡摊低，大檐端下垂，窑房的高烟囱避开脊木。
  function roof(m,s,snow){
    const {w,d,tile,lime,accent,top,rise,bias,style,pt:f}=s;
    const peak=top+rise;
    const high=snow?'#d8d6cb':tile;
    const length=d+.594;
    if(hipped[s.id])return chimney(m,s,snow,hip(m,s,snow));
    const kiln=s.id==='potter',wooded=s.id==='woodside';
    const H=(a,t,q=0)=>pitchAt(s,a,t,q);
    for(const end of [-1,1]){
      const y=d*end;
      const g=(x,z,off=.124)=>f(x,y+end*off,z);
      for(const a of [-1,1]){
        // 与瓦面同一条脊线，山墙两端收进檐底。梁下墙高也随屋脊偏心量改变。
        const h=u=>H(a,u*(a*w-bias)/(a*(w+.662)-bias),1)-.063;
        for(let j=0;j<4;j++){
          const l=j/4,r=l+.25,x=bias+(w*a-bias)*l,b=bias+(w*a-bias)*r;
          m.quad(g(x,top-.293),g(b,top-.293),g(b,h(r)),g(x,h(l)),lime,M.plaster);
          m.quad(g(x,h(l),.174),g(b,h(r),.174),g(b,h(r)-.311,.174),g(x,h(l)-.311,.174),ink,M.plank);
        }
        beam(m,g,[a*w*.675,top-.029],[bias,top+rise*.61],.069,oak);
      }
      beam(m,g,[bias,top-.06],[bias,peak],.117,ink);
      if(end<0)continue;
      // 窑屋用下斜的百叶挡雨，铃匠家则是海蓝釉片。木框的背缘落回山墙，内圈收住嵌片。
      if(!PP.SEAWALL?.gable(m,s,snow)){
        const center=top+rise*.382;
        const P=(a,r,h)=>g(bias+cos(a)*r,center+K*sin(a)*r,h);
        const n=kiln?14:12;
        for(let j=0;j<n;j++){
          const a=T*j/n,b=T*(j+1)/n;
          const tone=kiln?mix(ink,'#343539',.702):mix('#537078','#869589',.199+.657*coin(j,5));
          m.tri(P(a,0,.247),P(b,.602,.247),P(a,.602,.247),tone,kiln?M.plank:M.plaster);
          m.quad(P(a,.555,.293),P(b,.555,.293),P(b,.719,.113),P(a,.719,.113),
            mix(ink,kiln?wood:oak,.51+.177*sin(a)),M.plank);
          if(!kiln&&j%3===0)beam(m,f,[bias,y+.272,center],[bias+.593*cos(a),y+.268,center+K*.593*sin(a)],.035,ink);
        }
        if(kiln)for(let j=0;j<5;j++){
          const t=.521-j*.211,b=t-.162;
          const lip=(v,k,d)=>g(bias+k*Math.sqrt(.568**2-v*v),center+v*K,d);
          const c=mix(accent,oak,j*.075);
          m.quad(lip(t,1,.252),lip(t,-1,.252),lip(b,-1,.311),lip(b,1,.311),c,M.plank);
          m.quad(lip(b,1,.311),lip(b,-1,.311),lip(b-.026,-1,.292),lip(b-.026,1,.292),mix(c,ink,.51),M.plank);
        }
      }
      if(!s.work){
        // 檐口两枚垂挂的角撑，颜色和窗板同源。
        for(const side of [-1,1]){
          const x=side*(w-.46);
          beam(m,g,[x,top-.23,.483],[x,top-1.97,.059],.124,oak);
          screen(m,f,x-.184,y+.201,top-1.14,x+.182,top-.286,accent,M.plank);
        }
      }
    }
    for(const a of [-1,1]){
      const span=w+.662;
      const pitch=wooded?-.199:style===1?.218:.09;
      const point=(t,v,h=0,q=0)=>{
        const run=t+.003*sin(t*8.35)*v;
        return f(bias+(span*a-bias)*run,v*(length-pitch*(1-t))+q,H(a,t,v)+h);
      };
      for(const v of [-1,1]){
        for(let j=0;j<4;j++){
          const t=j/4,t1=t+.25;
          m.quad(point(t,v,.02),point(t1,v,.02),point(t1,v,-.644),point(t,v,-.614),ink,M.plank);
          m.quad(point(t,v,.023),point(t1,v,.023),point(t1,v,-.133,v*.022),point(t,v,-.165,v*.022),mix(flashing,'#817968',.254+.19*sin(t*9)),M.metal);
        }
      }
      for(let j=0;j<8;j++){
        const t=j/8,t1=t+.125,highEdge=.114;
        const shade=snow?mix(high,'#fff4df',coin(s.pk*a,j)*.433):mix(high,'#372b29',.174*coin(s.pk*a,j));
        if(s.id==='glazier'&&a>0&&j>=1&&j<=4){roofGlass(m,point,j,snow,shade);continue;}
        if(kiln&&j===0){
          for(const side of [-1,1]){
            const v=side*(d-.793)/length;
            m.quad(point(t,side),point(t,v),point(t1,v,highEdge),point(t1,side,highEdge),shade,snow?M.snow:M.tile);
          }
        }else m.quad(point(t,-1),point(t,1),point(t1,1,highEdge),point(t1,-1,highEdge),shade,snow?M.snow:M.tile);
        m.quad(point(t1,-1),point(t1,-1,highEdge),point(t1,1,highEdge),point(t1,1),ink,M.plank);
      }
      m.quad(point(1,-1),point(1,-1,-.423),point(1,1,-.423),point(1,1),oak,M.plank);
      m.quad(point(.819,-1,-.55),point(.819,1,-.55),point(1,1,-.423),point(1,-1,-.423),ink,M.plank);
      for(let k=0;k<4;k++){
        const v=-.789+k*.526;
        beam(m,f,[(w-.046)*a,v*length,top-2.049],[(w+.538)*a,v*length,top-1.399],.094,oak);
      }
    }
    const crest=v=>[bias,length*v,H(1,0,v)+.123];
    if(kiln){
      for(const dir of [-1,1])beam(m,f,crest(dir),crest(dir*(d-.794)/length),.147,oak,M.plank,5);
    }else{
      const count=wooded||s.id==='ringer'?4:2;
      for(let j=0;j<count;j++)beam(m,f,crest(-1+j*2/count),crest(-1+(j+1)*2/count),.142,oak,M.plank,5);
    }
    const t=((w-1.142)*s.flip-bias)/(s.flip*(w+.662)-bias);
    chimney(m,s,snow,H(s.flip,t,1));
    if(s.id==='ringer')turret(m,s,snow);
    else if(s.id==='quay'){
      beacon(m,s,snow);
      if(PP.SEAWALL)pilotPorch(m,s,snow);
    }
    else if(kiln)kilnVent(m,s,snow);
    else if(s.id==='sheaf'){grainLift(m,s);grainGable(m,s,snow);}
    else if(wooded){
      // 翘起的榆木梢是两片山墙斜檩的延长，端头作小燕尾和铜箍。
      for(const dir of [-1,1])for(const end of [-1,1]){
        const y=end*(length+.221),foot=[bias+dir*1.062,y-.173*end,H(dir,1.062/(w+.662-bias*dir),1)-.066];
        const knot=[bias-dir*.406,y+.026*end,peak+1.711];
        const tip=[bias-dir*.76,y+.212*end,peak+2.092];
        beam(m,f,foot,knot,.102,oak);
        m.stem(f(...knot),f(...tip),.149,.042,oak,M.plank,5);
        beam(m,f,[bias-dir*.285,y+.008*end,peak+1.423],knot,.143,iron,M.metal,5);
      }
    }
  }
  // 十座炉都从烟喉正上方出屋，塔楼让开同一侧的烟道。烧窑和集体灶用双管。
  function chimney(m,s,snow,root){
    const {w,d,top,style,pt:f,id}=s;
    const cx=(w-1.142)*s.flip,y=-d+.339,burn=id==='potter'||id==='stone';
    const crown=root+(burn?4.196:id==='glazier'?3.691:2.989);
    const brick=burn?'#945d48':style===2?'#887462':'#a1735a',r=burn?.391:.319;
    board(m,f,cx-r,y-.317,top-.355,cx+r,y+.322,crown,brick,M.stone,1);
    board(m,f,cx-r-.074,y-.411,crown-.237,cx+r+.074,y+.408,crown+.149,snow?'#d8d7cb':'#776052',M.rock);
    for(const a of (burn?[-1,1]:[0])){
      const x=cx+a*.195,h=a<0?.612:.919;
      post(m,f,x,y,crown+.115,h,.157,.18,brick,M.plaster,6,false);
      post(m,f,x,y,crown+h+.086,.159,.204,.201,'#644c42',M.plaster,6,false);
    }
  }
  // 四处工坊需要高处排热或补光。屋内看出去是真开口，外面的架子、试铃和百叶按用途挂在窗侧。
  function highLight(m,s,base){
    const {pt:f,d:y,top,lime,id,accent}=s;
    const [lo,hi,w,n]={
      potter:[10.671,13.594,.917,2],glazier:[11.212,14.983,.942,3],
      ringer:[11.497,15.229,.793,2],stone:[10.803,13.091,.914,1]
    }[id];
    const g=step(f,0,y);
    const fill=(x,z,X,Z)=>{
      screen(m,g,x,.109,z,X,Z,lime);screen(m,g,X,-.109,z,x,Z,lime);
    };
    fill(-1.181,base,1.181,lo);fill(-1.181,lo,-w,hi);fill(w,lo,1.181,hi);fill(-1.181,hi,1.181,top);
    for(let i=0;i<=n;i++){
      const x=(2*i/n-1)*w;
      board(m,g,x-.042,-.149,lo,x+.042,.157,hi,ink,M.plank,1);
      if(i===n)continue;
      const color=id==='glazier'?['#75a8ab','#efc989','#bc7973'][i]:'#b2c6c4';
      screen(m,g,x,.001,lo,x+2*w/n,hi,color,M.glass);
      if(id==='glazier'){
        const q=x+w/n;
        for(const t of [-1,1]){
          beam(m,g,[q,.033,lo+.263],[q+t*w/n,.033,(lo+hi)*.5],.024,iron,M.metal);
          beam(m,g,[q,.033,hi-.263],[q+t*w/n,.033,(lo+hi)*.5],.024,iron,M.metal);
        }
      }
    }
    board(m,g,-w-.081,-.167,lo-.171,w+.081,.247,lo+.066,oak,M.plank,2);
    board(m,g,-w-.106,-.161,hi-.071,w+.106,.181,hi+.12,ink,M.plank,2);
    if(id==='potter'){
      // 两端的斜撑承着宽窗板。留出中间的双扇，以便从屋内伸手取回干胚。
      const r=s.porch.span;
      board(m,g,-r-.094,.054,10.271,r+.094,.92,10.553,oak);
      for(const a of [-1,1]){
        board(m,g,r*a-.061,.748,10.525,r*a+.06,.873,11.396,ink,M.plank,1);
        board(m,g,r*a-.064,.084,11.174,r*a+.063,.886,11.402,accent,M.plank,1);
      }
      beam(m,g,[-r-.087,.839,10.869],[r+.087,.839,10.869],.048,ink);
    }else if(id==='ringer'){
      // 两只音高不同的小试铃在窗下。吊杆回接门廊的梁，壳与舌用同一竖轴。
      for(const a of [-1,1]){
        const x=1.292*a,z=a<0?11.696:11.423,r=a<0?.198:.261;
        beam(m,g,[x,.07,13.221],[x,.798,13.221],.062,ink);
        beam(m,g,[x,.66,13.234],[x,.66,z+.616],.026,iron,M.metal);
        post(m,g,x,.66,z,.746,r,.112,copper,M.metal,7,false);
        post(m,g,x,.66,z-.113,.133,r+.054,r,'#a88a64',M.metal,7,false);
        post(m,g,x,.66,z-.322,.449,.059,.041,ink,M.metal,5);
      }
    }else if(id==='stone'){
      // 挡西晒的四片木百叶。各片有进深，内外都能看见窄光缝。
      for(let j=0;j<4;j++){
        const z=lo+.294+j*.516;
        m.quad(g(-w,.372,z),g(w,.372,z),g(w,.133,z+.324),g(-w,.133,z+.324),j%2?accent:oak,M.plank);
      }
      for(const a of [-1,1])board(m,g,w*a-.038,.119,lo,w*a+.038,.381,hi,ink,M.plank,1);
    }else{
      for(const a of [-1,1])beam(m,g,[a*1.52,.138,hi+.276],[a*1.034,.138,lo+.578],.049,oak);
      board(m,g,-1.694,.098,hi+.117,1.694,.391,hi+.347,accent,M.plank,2);
    }
  }
  // 钟匠听风塔与引航员的望海楼，一高一低，塔身从建筑侧墙生根。
  function turret(m,s,snow){
    const {pt:f,w,top,rise,accent,tile,d}=s;
    const x=-(w-.711)*s.flip,y=-d+.623,R=1.551,z=top+rise+.964;
    post(m,f,x,y,top-.295,rise+1.263,R,R*.94,'#bfb195',M.stone,10);
    for(const k of [-1,1])beam(m,f,[x-.577*s.flip,y+.718*k,top-3.179],[x-1.134*s.flip,y+.718*k,top-.214],.131,oak);
    post(m,f,x,y,z-.071,.66,1.426,1.828,oak,M.plank,10);
    const p=(j,r,h)=>f(x+r*cos(T*j/10),y+r*sin(T*j/10),z+h);
    for(let i=0;i<10;i++){
      m.stem(p(i,1.39,.58),p(i,1.39,4.849),.064,.083,ink,M.plank,4);
      m.quad(p(i,1.435,.51),p(i+1,1.435,.51),p(i+1,1.435,1.423),p(i,1.435,1.423),accent,M.plank);
    }
    // 音口反曲，钟舌穿过中空的底腔。外壁受潮，朝下的窄圈是敲击后较亮的铜。
    const bell=[[1.735,.811],[1.803,.852],[1.897,.824],[2.165,.639],[2.991,.479],[3.251,.351],[3.309,.202]];
    const wall=['#755b4a','#ac8b63','#6a6857','#59786f','#607169','#5d554b'];
    const centre=f(x,y,z),ring=(i,r,h)=>[centre[0]+r*cos(i*T/10),centre[1]+r*sin(i*T/10),centre[2]+h];
    for(let k=1;k<bell.length;k++){
      const [h,r]=bell[k-1],[H,R]=bell[k];
      for(let i=0;i<10;i++)
        m.quad(ring(i,r,h),ring(i+1,r,h),ring(i+1,R,H),ring(i,R,H),mix(wall[k-1],iron,.083*coin(i)),M.metal);
    }
    for(let i=0;i<10;i++){
      m.quad(ring(i,.811,1.735),ring(i,.686,1.743),ring(i+1,.686,1.743),ring(i+1,.811,1.735),'#8f7457',M.metal);
      m.quad(ring(i+1,.686,1.743),ring(i,.686,1.743),ring(i,.139,3.269),ring(i+1,.139,3.269),'#3b3935',M.metal);
    }
    post(m,f,x,y,z+1.714,1.578,.074,.157,iron,M.metal,6,false);
    post(m,f,x,y,z+1.548,.203,.083,.142,iron,M.metal,6);
    post(m,f,x,y,z+3.219,1.541,.219,.211,ink,M.plank,7);
    for(const [h,H,r,k,c] of [[4.59,.514,1.493,1.908,ink],[5.098,.779,1.92,1.33,tile],
      [5.86,2.337,1.332,.612,tile],[8.168,2.131,.625,.103,tile],[10.261,2.997,.072,.038,iron]]){
      post(m,f,x,y,z+h,H,r,k,snow&&c===tile?'#ddd9d4':c,c===tile?M.tile:M.metal,10,false);
    }
    m.tri(f(x,y,z+12.966),f(x+1.15,y+.328,z+12.263),f(x,y,z+11.512),s.id==='ringer'?russet:straw,M.cloth);
  }
  function workbench(m,s){
    const {id,pk,desk:{f,tw:w,td:d},tile}=s;
    m.pk(pk);
    if(id==='potter'){
      post(m,f,0,0,.025,2.479,.693,.283,oak,M.plank,10,false);
      post(m,f,0,0,2.493,.314,1.043,1.032,wood,M.plank,14);
    }else if(id==='glazier'){
      post(m,f,0,0,.02,2.363,.517,.269,oak,M.plank,8,false);
      post(m,f,0,0,2.178,.416,.267,.86,ink,M.plank,9,false);
      post(m,f,0,0,2.557,.341,1.064,1.203,wood,M.plank,10);
    }else{
      const c=id==='woodside'?oak:id==='stone'?'#bb9160':id==='quay'?'#986147':wood;
      const rounded=id==='courtyard'||id==='quay'||id==='cistern';
      if(id==='cistern')post(m,f,0,0,.061,2.531,.521,.306,'#999178',M.stone,6,false);
      else for(const a of [-1,1]){
        const x=(w-.217)*a;
        if(id==='woodside'){
          for(const k of [-1,1])beam(m,f,[x+.06*a,k*.472,.064],[x-.06*a,k*.224,2.57],.127,oak);
        }else board(m,f,x-.095,-d+.218,.063,x+.096,d-.218,2.56,ink,M.plank,1);
      }
      if(rounded){
        const n=id==='courtyard'?16:id==='quay'?12:8;
        const pt=(i,z)=>f(w*cos(T*i/n),d*sin(T*i/n),z);
        for(let j=0;j<n;j++){
          m.quad(pt(j,2.519),pt(j+1,2.519),pt(j+1,2.902),pt(j,2.902),oak,M.plank);
          m.tri(pt(j,2.902),pt(j+1,2.902),f(0,0,2.902),c,M.plank);
          m.tri(pt(j+1,2.519),pt(j,2.519),f(0,0,2.519),ink,M.plank);
        }
      }else board(m,f,-w,-d,2.516,w,d,2.902,c);
    }
    // 账簿脊背也参与拾取。羽笔、卷边和墨迹在近处与纸面一同出现。
    if(pk>7462)board(m,f,-.664,-.361,2.902,.666,.352,2.99,id==='quay'?slate:id==='cistern'?s.accent:russet,M.plank,7);
    m.pk(0);
  }
  // 采光和换气口在室内有真实开孔，四周暗面是从天花梁口一直收到上层瓦背的木质井壁。
  // 顶下横梁仍贯穿两侧，托住照明和窗档，避免屋里吊灯挂在空中。
  // 引航员用旧船肋撑起低阁。北侧灯塔底留平顶，船弧偏向火塘，吊灯挂在原横梁上。
  function pilotLoft(m,s,lid,ceiling){
    const {pt:f,w,d}=s,x0=-1.811,x1=1.767,span=d*.746,n=10;
    const rim='#5d4c40';
    const p=(j,y,o=0)=>{
      const t=j/n,h=3.104*sin(t*PI)*(.881+t*.277);
      return f(x0+(x1-x0)*t,y,lid+h+o);
    };
    // 井壁、贯枋、拱脚与山面常驻。船肋内侧压条和旧接缝在走近港屋时一并送绘。
    if(!ceiling){
      for(let j=0;j<n;j++){
        m.quad(p(j,-span,-.044),p(j,span,-.044),p(j,span),p(j,-span),rim,M.plank);
        for(const k of [-3,-1,1,3]){
          const y=d*k*.2,a=y-.075,b=y+.075;
          for(const h of [a,b])m.quad(p(j,h,-.198),p(j,h),p(j+1,h),p(j+1,h,-.198),oak,M.plank);
          m.quad(p(j,b,-.198),p(j,a,-.198),p(j+1,a,-.198),p(j+1,b,-.198),rim,M.plank);
        }
      }
      return;
    }
    ceiling(-w,-d,x0,d);ceiling(x1,-d,w,d);
    ceiling(x0,-d,x1,-span);ceiling(x0,span,x1,d);
    const low=(j,y)=>f(x0+(x1-x0)*j/n,y,lid);
    for(let j=0;j<n;j++){
      const c=mix('#99674e','#dcc099',.472+.121*sin(j*3.71));
      m.quad(p(j,-span),p(j,span),p(j+1,span),p(j+1,-span),c,M.plaster);
      for(const y of [-span,span]){
        if(j===0)m.tri(p(j,y),p(j+1,y),low(j+1,y),oak,M.plank);
        else if(j===n-1)m.tri(low(j,y),p(j,y),p(j+1,y),oak,M.plank);
        else m.quad(p(j,y),p(j+1,y),low(j+1,y),low(j,y),mix(oak,ink,.223+.091*cos(j)),M.plank);
      }
    }
    for(const a of [x0,x1]){
      board(m,f,a-.116,-span-.064,lid-.357,a+.114,span+.066,lid+.115,ink);
    }
    for(const y of [-span,span]){
      board(m,f,x0,y-.061,lid-.171,x1,y+.063,lid+.021,oak);
      for(const x of [x0,x1])beam(m,f,[x*.817,y*.983,lid],[.126,y*.983,lid+2.86],.084,ink);
    }
    board(m,f,-.063,-span,lid+2.724,.079,span,lid+3.157,ink);
  }
  function loft(m,s,lid){
    const {w,d,bias:b,id,pt:f,top,rise}=s,shade=mix(s.lime,ink,.581);
    const ceiling=(x,y,X,Y)=>m.quad(f(x,Y,lid),f(X,Y,lid),f(X,y,lid),f(x,y,lid),shade,M.plank);
    if(id==='quay')return pilotLoft(m,s,lid,ceiling);
    const glass=id==='glazier',wet=id==='cistern',burn=id==='potter',fire=id==='stone';
    if(!glass&&!wet&&!burn&&!fire)return ceiling(-w,-d,w,d);
    const x0=glass?b+.479:b-(wet?.755:fire?.466:.381);
    const x1=glass?b+1.996:2*b-x0,Y=glass?1.226:wet?.848:fire?1.392:2.113;
    ceiling(-w,-d,x0,d);ceiling(x1,-d,w,d);
    ceiling(x0,-d,x1,-Y);ceiling(x0,Y,x1,d);
    const side=(x,v)=>glass?pitchAt(s,1,(x-b)/(w+.662-b),v*.386)-.057:
      burn?pitchAt(s,x>b?1:-1,.125)-.102:top+rise-.042;
    for(const a of [-1,1]){
      const y=a*Y,x=a<0?x0:x1;
      screen(m,f,x0,y-.054*a,lid-.291,x1,lid+.079,oak,M.plank);
      const c=wet?'#856a52':glass?'#8b6d4e':'#61483a';
      m.quad(f(x0,y,lid),f(x1,y,lid),f(x1,y,side(x1,a)),f(x0,y,side(x0,a)),c,M.plank);
      m.quad(f(x,-Y,lid),f(x,Y,lid),f(x,Y,side(x,1)),f(x,-Y,side(x,-1)),mix(c,ink,.247),M.plank);
      beam(m,f,[x,-Y-.124,lid-.094],[x,Y+.124,lid-.094],.123,oak);
    }
  }
  const roofLantern=new Set(['quay','potter','glazier','cistern','stone']);
  function innerTimber(m,s,stay=false){
    const {interior:f,w,d,top}=s,lid=top-.467,rafters=top-.655;
    for(let j=1;j<=4;j++){
      // 挑空区可以看见梁背。采光口下吊灯所在的第二道承梁和灯罩始终同时可见。
      if(stay!==(roofLantern.has(s.id)&&j===2))continue;
      const y=d*(j*.4-1);
      const left=y-.089,right=y+.088,under=rafters-.127;
      screen(m,f,-w,left,under,w,lid,ink,M.plank);screen(m,f,w,right,under,-w,lid,ink,M.plank);
      m.quad(f(-w,right,under),f(w,right,under),f(w,left,under),f(-w,left,under),ink,M.plank);
      if(s.id==='quay')m.quad(f(-1.828,left,lid),f(1.775,left,lid),f(1.775,right,lid),f(-1.828,right,lid),oak,M.plank);
    }
  }
  function hearth(m,s){
    const {interior:f,w,d,accent,top}=s;
    // 框柱落在砌石承台，地板与通行脚点只隔一层木板厚度。
    board(m,f,-w-.118,-d-.137,-1.527,w+.118,d+.118,.035,'#847461',M.stone,11);
    const flags=['cistern','potter','stone','glazier'].includes(s.id);
    const hue=flags?(s.id==='potter'?'#b5997c':'#aba395'):s.id==='quay'?'#967f69':s.id==='glen'?'#ac8f6b':'#ac8665';
    // 已封闭的楼板只需要室内表面，四边在墙心，底面藏在承台中，顶面在屋脊内。
    m.quad(f(-w,-d,.064),f(w,-d,.064),f(w,d,.064),f(-w,d,.064),hue,flags?M.stone:M.plank);
    const lid=top-.467;
    loft(m,s,lid);
    if(roofLantern.has(s.id))innerTimber(m,s,true);
    for(const {f:g,z,i:j,side} of s.beds){
      const y=-.12;
      // 一列铺位用同一对通长床头板。以前每层都从下一层重新起板，
      // 床心上方整段木纹重叠。床板和褥子两端各进榫一指，不再画埋入的断面。
      board(m,g,-1.599,y-.593,z-.54,1.597,y+.597,z,oak,M.plank,2);
      board(m,g,-1.576,y-.479,z,1.576,y+.475,z+.313,cream,M.cloth,0);
      const h=z+.313;
      m.quad(g(-1.576,y-.479,h),g(1.576,y-.479,h),g(1.576,y+.475,h),g(-1.576,y+.475,h),cream,M.cloth);
      if(!j)for(const t of [-1,1])board(m,g,t*1.636-.083,y-.594,.063,t*1.636+.081,y+.602,z+.91+4.153*(s.bunks(side)-1),oak,M.plank,7);
      if(j)for(const u of [-.342,.206])beam(m,g,[u,-.961,.069],[u,-.738,6.147],.047,oak);
    }
    if(s.work){
      const dy=s.shifts[0];
      for(const t of [-1,1])board(m,f,-w+1.341,dy+1.707*t-.068,.049,-w+1.474,dy+1.707*t+.068,8.25,oak,M.plank,1);
      board(m,f,-w+.071,dy-1.742,8.211,-w+1.481,dy+1.838,8.437,s.accent);
    }
    const x=w-1.142,g=step(f,x,-d);
    const {lip,neck,r,reach,hood,brick,hob}=s.stove;
    board(m,g,-.692,0,-.013,.709,.866,hob?3.443:lip-.218,brick,M.stone,7);
    if(hob){
      board(m,g,-.693,.034,3.398,.706,.261,lip-.131,'#645146',M.stone,1);
      for(const a of [-1,1])board(m,g,.647*a-.078,.223,3.43,.647*a+.076,.888,lip-.117,brick,M.stone,1);
    }
    board(m,g,-r-.03,.055,lip-.276,r+.033,reach+.112,lip,mix(brick,ink,.49),M.stone);
    const edge=(a,u)=>g(a*(u?.344:r),u?.627:reach,u?neck:lip-.009);
    for(const a of [-1,1])m.quad(edge(a,0),g(a*r,.073,lip-.009),g(a*.344,.073,neck),edge(a,1),mix(hood,iron,.164),M.plaster);
    m.quad(edge(-1,0),edge(1,0),edge(1,1),edge(-1,1),hood,M.plaster);
    board(m,g,-.344,.064,neck-.008,.344,.63,top-.247,mix(hood,oak,.212),M.stone,1);
    screen(m,f,x-.486,-d+.87,.528,x+.482,3.039,'#372725',M.flat);
    board(m,f,x-.77,-d+.024,3.382,x+.799,-d+(hob?1.297:1.092),3.637,mix(brick,ink,.27),M.stone);
    board(m,f,x-.73,-d+.769,.037,x+.709,-d+1.432,.349,'#92826d',M.stone,7);
    board(m,f,x-.596,-d+.854,.337,x+.582,-d+1.233,.574,'#695546',M.stone,1);
    const [lx,ly,lz]=s.lamp;
    beam(m,f,[lx,ly,top-.436],[lx,ly,lz+.482],.029,iron,M.metal);
    post(m,f,lx,ly,lz-.383,.794,.163,.176,'#efb96b',M.glow,6);
    post(m,f,lx,ly,lz+.359,.314,.407,.092,accent,M.metal,7);
    workbench(m,s);
    const [a,b,h,depth]=s.dresser;
    for(const t of [a+.139,b-.136])board(m,s.sideboard,t-.083,.154,.069,t+.081,depth-.041,h-.068,oak,M.plank,1);
    board(m,s.sideboard,a,.121,h-.202,b,depth,h,wood);
    if(s.id==='woodside')board(m,s.sideboard,-2.9,.176,.053,-.857,.922,.465,oak);
  }
  function loggia(m,o){
    const f=(x,y,h)=>[ax+x,ay+y,az+h];
    board(m,f,-2.615,-2.803,-.816,2.615,1.912,.06,'#b49b78',M.stone);
    for(const side of [-1,1]){
      for(const j of [-1,1]){
        const x=side*2.192,y=j*1.434;
        post(m,f,x,y,0,.91,.435,.369,'#988977',M.stone,8);
        post(m,f,x,y,.905,9.972,.237,.192,oak,M.plank,7,false);
        post(m,f,x,y,10.876,.415,.219,.375,straw,M.plank,7);
        beam(m,f,[x,y,8.58],[x*.586,y,11.102],.119,ink);
      }
      board(m,f,2.057*side-.131,-2.13,11.06,2.057*side+.131,2.13,11.519,ink);
      board(m,f,-2.439,1.446*side-.145,11.092,2.439,1.446*side+.145,11.59,ink);
      for(let j=0;j<5;j++){
        const p=(t,a)=>f(side*t*2.786,a*(a>0?2.246-.321*t:3.235-.276*t),15.904-4.98*t-.694*sin(t*PI));
        m.quad(p(j/5,-1),p(j/5,1),p((j+1)/5,1),p((j+1)/5,-1),o.snow?'#d4d5cf':slate,M.tile);
      }
      for(const a of [-1,1])beam(m,f,[0,a>0?2.204:-3.153,15.891],[2.777*side,a>0?1.941:-2.957,10.914],.123,ink);
    }
    // 背海的试音案和两道门楣构成连续的实体。钟声从后檐出，横穿廊子的旧石路仍从原点经过。
    const y=arch.v-ay;
    board(m,f,-2.33,y-.108,10.723,2.329,y+.117,11.128,ink);
    m.pk(arch.pk);
    board(m,f,-1.756,y-1.161,.048,1.756,y+1.161,.627,'#917461',M.stone,7);
    board(m,f,-1.658,y-1.074,.62,1.658,y+1.074,2.838,'#745445',M.plank,1);
    board(m,f,-1.766,y-1.175,2.811,1.766,y+1.175,3.151,wood);
    for(const side of [-1,1]){
      const v=y+side*1.041;
      // 跨过台前的横头接到两边托臂，顶着檐口时也不能跳进悬铃占用的高度。
      board(m,f,-1.866,v-.106,9.096,1.866,v+.106,9.498,ink);
      for(const a of [-1,1]){
        const x=a*1.737;
        board(m,f,x-.081,v-.089,2.992,x+.081,v+.089,9.48,oak,M.plank,1);
        beam(m,f,[x,v,9.378],[side===1?a*2.122:a*1.977,y,10.914],.093,oak);
      }
      const x=1.359*side;
      // 两只配铃口部内卷，肩上窄带是铸后修磨留下的亮边。钟体常驻，近处才出现内沿与木舌。
      const metal=side<0?'#8a6250':'#56746f';
      post(m,f,x,y,8.276,2.494,.014,.017,ink,M.cloth,4,false);
      const profiles=[[.293,7.57,.36,mix(metal,cream,.328)],[.238,7.751,.287,metal],[.198,8.043,.124,metal],
        [.166,8.215,.48,mix(metal,cream,.13)],[.065,8.331,.944,mix(metal,iron,.113)]];
      const ring=profiles.map(([r,z,h,c])=>Array.from({length:12},(_,i)=>{
        const a=i*T/12,G=cos(a),H=sin(a),d=Math.sqrt(1-h*h);
        return {p:f(x+r*G,y+r*H,z),normal:[G*d,H*d,h],c};
      }));
      const tri=(A,B,C)=>m.triN(A.p,B.p,C.p,A.normal,B.normal,C.normal,A.c,B.c,C.c,M.metal);
      for(let i=0;i<12;i++){
        const j=(i+1)%12;
        for(let k=1;k<ring.length;k++){
          const lo=ring[k-1],hi=ring[k];
          tri(lo[i],lo[j],hi[i]);tri(lo[j],hi[j],hi[i]);
        }
        m.tri(ring[4][i].p,ring[4][j].p,f(x,y,8.35),iron,M.metal);
      }
      post(m,f,x,y,6.795,1.531,.019,.018,ink,M.plank,4,false);
      // 小铃的短签也在实景里折出厚薄，不让窄路迎着一片正方硬板。
      const tag=(a,t)=>f(x+a*.124+side*.037*t,y-.074*t*sin(t*2.49)+a*.005*sin(t*5.6),
        6.969-(side<0?1.088:.971)*t+a*.023*t);
      for(let j=0;j<5;j++)m.quad(tag(-1,j/5),tag(-1,(j+1)/5),tag(1,(j+1)/5),tag(1,j/5),
        j===3?'#cbb994':j===0?'#956c53':side<0?'#a45646':'#5a8479',M.cloth);
    }
    m.pk(0);
  }
  function build(m,o={}){
    m.pk(0).at(0,0,0);
    for(const s of homes){
      for(let i=0;i<4;i++)frame(m,s,i);
      const winter=!!o.snow||o.season==='winter';
      roof(m,s,winter);
      PP.SEAWALL?.entry(m,s,winter);
      hearth(m,s);
    }
    loggia(m,o);
    m.pk(0);
  }
  PP.QUARTER={weather,verge,archFeet,build,find,within,homes,all,arch,bellTrail,neighbors,kit:{board,beam,step,screen,post,quill,mix,coin,aspect,flake,runoff}};
  (PP.geometryModules||={}).coveHouses=coveHouses;
})();
