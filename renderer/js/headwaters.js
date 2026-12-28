// 山口的林线、浸在水里的根岸、泉缝。根都落在同一张可碰撞的湖床上。
// 大树继续登记到捡枝目录；枝叶和细草留给风，岩体、树干和横木由实际体素判碰撞。
(function headwaters(){
  'use strict';
  const P=window.PP,M=P.g3.MAT,{sin,cos,PI,hypot,min,max,floor,abs}=Math;
  const H=(i,k)=>{const v=sin(41.346*i+82.768*k+.98)*88172.8;return v-floor(v)};
  const mix=(a,b,v)=>[a[0]+(b[0]-a[0])*v,a[1]+(b[1]-a[1])*v,a[2]+(b[2]-a[2])*v];
  const ink=s=>[s>>16,(s>>8)&255,s&255].map(q=>q/255);
  const shade=(a,k)=>[a[0]*k,a[1]*k,a[2]*k];
  const step=(p,a,u,v,h)=>[p[0]+u*cos(a)-v*sin(a),p[1]+u*sin(a)+v*cos(a),p[2]+h];
  const norm=(x,y,z)=>{const r=hypot(x,y,z)||1;return [x/r,y/r,z/r]};
  const slab=(m,a,b,c,mat)=>m.triN(a[0],b[0],c[0],a[1],b[1],c[1],a[2],b[2],c[2],mat);
  const up=[0,0,1],wood=ink(0x574336),bark=ink(0x372c25),lichen=ink(0x6a7745),wax=ink(0xffefb7);
  function limb(m,from,to,start,end,tint,n=5,mat=M.bark){
    const [u,v,z]=from,dx=to[0]-u,dy=to[1]-v,dz=(to[2]-z)*.4081,r=hypot(dx,dy);
    const d=hypot(r,dz)||1,ax=dy/(r||1),ay=-dx/(r||1);
    const a=r?[ax,ay,0]:[1,0,0],b=r?[-ay*dz/d,ax*dz/d,-r/d]:[0,1,0];
    const vert=(p,t,h,c)=>{
      const n=a.map((q,i)=>q*cos(t)+b[i]*sin(t));
      return [[p[0]+n[0]*h,p[1]+n[1]*h,p[2]+2.45*n[2]*h],n,shade(tint,c+.089*cos(t))];
    };
    let p=vert(from,0,start,.89),q=vert(to,0,end,1.05),s=p,t=q;
    for(let i=1;i<=n;i++){
      const v=i*2*PI/n,h=i===n?s:vert(from,v,start,.89),g=i===n?t:vert(to,v,end,1.05);
      slab(m,p,h,q,mat);slab(m,h,g,q,mat);
      p=h;q=g;
    }
  }

  // 每枝从一条下垂的中肋分成两列偏斜的针丛。向光侧露出新梢，背面暗银绿。
  function bough(m,root,az,length,span,drop,rise,heart,tip,seed,ice,tuft){
    const co=cos(az),si=sin(az),fold=.225+.22*H(seed,78);
    const delta=H(seed,28)-.5,style=seed%4;
    const p=(t,d,h,g)=>{
      const z=rise*t-drop*(1.316*t-.316*t*t)+h+length*(t*t-.76*t)*.235;
      const normal=norm(.241*co-si*d,.24*si+co*d,1.31-.249*abs(d));
      const c=mix(heart,tip,g);
      const snow=ice&&h>=-.167&&g>.211?.46+.43*H(seed,48):0;
      const u=max(1,min(255,128+Math.round(108*d))),v=max(0,min(255,Math.round((t+.098)*221)));
      const tag=4194304+max(1,Math.round(1+6.19*t))*262144+style*65536+v*256+u;
      return [step(root,az,t*length,(d+.39*delta*t)*span,z),normal,mix(c,ink(0xc7d6d5),snow),tag];
    };
    const tri=(a,b,c)=>{
      slab(m,a,b,c,M.leaf);
      const n=m.w.length;
      m.w[n-3]=a[3];m.w[n-2]=b[3];m.w[n-1]=c[3];
    };
    const A=p(-.091,0,-.041,0),L=p(.482+.137*delta,0,.133*span,.428),B=p(1.03,0,.127*span,.863);
    for(const d of [-1,1]){
      const k=H(seed+11,d),t=H(seed+7,d);
      const D=p(.178+.112*t,d*(.941+.186*k),-span*fold,.35+.25*k);
      const E=p(.671+.136*k,d*(.682+.17*t),-span*fold*.72,.77+.17*k);
      tri(A,D,L);tri(L,D,E);tri(L,E,B);
      if(tuft){
        const N=p(.435+.07*k,d*(1.066-.046*k),-span*(fold+.157),.573+.09*k);
        tri(D,N,E);
      }
    }
  }
  function spruce(m,base,ht,wide,seed,ice,drift=0){
    const size=ht>13.6,high=ht>17.6;
    const grain=H(seed,18),bent=H(seed,5)*2*PI;
    const lean=ht*(.011+.033*H(seed,14))+drift;
    const bat=t=>step(base,bent,(.256*t+.744*t*t)*lean,.16*sin(4.16*t)*lean,t*ht);
    const cliff=H(seed,103),north=2.6+.34*H(seed,109);
    const w=wide*(2.63+1.627*H(seed,6))*min(1,ht/18.7);
    const dark=mix(ink(0x122e32),ink(0x203e30),grain);
    const light=mix(ink(0x49746a),ink(0x83924f),grain);
    const tone=mix(ink(0x2d211e),ink(0x65513c),H(seed,21)),r=.046+.0088*ht;
    // 低枝已脱落的部分留下折枝和朝下的伤口。
    limb(m,bat(-.119),bat(.381),r*1.38,r*.74,tone,size?7:5);
    limb(m,bat(.37),bat(.782),r*.769,r*.38,tone,5);
    limb(m,bat(.761),bat(.984),r*.37,.021,wood,4);
    const count=high?12:size?10:7;
    const shore=base[0]<-.8&&base[0]>-4.34&&base[1]>7.2&&base[1]<14.9;
    const edge=shore?.342:(size?.104:.071)+.183*H(seed,74);
    for(let n=0;n<(size?6:3);n++){
      const a=n*2.399+seed,p=bat(.08+n*.022),d=w*(.098+.164*H(seed,n));
      limb(m,p,step(p,a,d,.01,(.33-H(seed,33+n))*d),r*.246,.014,tone,3);
    }
    for(let i=0;i<count;i++){
      const v=i/count,s=edge+(.98-edge)*v;
      const limit=w*((1-v)**(.461+.467*cliff))*(.953+.142*sin(i*4.82+seed*.671)+.093*grain);
      const count0=(high?7:6)-(i>=count-2||i%4===2&&seed%3!==1?1:0);
      for(let j=0;j<count0;j++){
        const n=seed*73+i*13+j,cut=H(n,41),k=H(n,3);
        const a=seed+.847*i+(j+.423*cut)*2*PI/count0;
        const t=s+.119*(k-.44),p=bat(t);
        const wind=cos(north-a)*(.21+.06*grain)*(.31+.69*v);
        const length=limit*(.647+.456*cut+wind);
        if(shore&&base[1]<10.5&&cos(a)>.31&&i<=1)continue;
        const width=length*(.582+.276*H(n,2));
        const shade0=.792+.253*H(n,71);
        const heart=shade(mix(dark,light,.223*v),shade0);
        const tip=shade(light,(.556+.36*v+.156*k)*shade0);
        bough(m,p,a,length,width,length*(.126+.447*k+cliff*.219)*(1-v),(.084+.509*v+.21*cut)*ht/count,heart,tip,n,ice,size);
        if(i<6&&size&&k>.55&&j!==1){
          const r=step(p,a,.441*length,.1*width,-.243*length);
          bough(m,r,a-.47,.61*length,.412*width,.46*length,.06,heart,shade(tip,.86),n+3,ice,false);
        }
      }
    }
    for(let n=0;n<4;n++)bough(m,bat(.886+.014*n),seed+n*1.791,w*.21,.154*w,0,ht*.115,dark,light,n+4,ice,false);
  }

  // 岩群是同一条层理上的多组出露面。根部比真实坡面低，较窄的上层向谷内退让。
  // 剥落的一角和水位附近的氧化带在相邻切面之间保持连续。
  const rock=[ink(0x494d4a),ink(0x5b6057),ink(0x7c8171),ink(0x575555)];
  function tor(m,x,y,z,r,v,h,a,seed,q,ice,low=false){
    const origin=[x,y,z],n=low?7:10;
    const previous=m.sway;
    m.sway=-997; // 泉石质感标记。顶点不随风，体素仍是实心。
    const path=low?[[-.64,.69],[-.015,1],[.62,.88],[.94,.493]]:[[-.77,.75],[-.097,1],[.31,.91],[.574,.818],[.671,.876],[.833,.791],[.946,.571]];
    const tone=mix(rock[seed%4],rock[(seed+1)%4],H(seed,3)),c=cos(a),s=sin(a);
    const face=H(seed,43)*6.28,crack=H(seed,4),shift=(H(seed,1)-.45)*.24;
    const crown=ice?ink(0xc4d4d2):mix(lichen,ink(0x2f472b),H(seed,52));
    const crownAt=(t,n0,k)=>mix(t,crown,k*(ice?.838:.892)*max(.1,n0[2]));
    let ring;
    for(let i=0;i<path.length;i++){
      const [t,u]=path[i],tier=i>=path.length-1,band=!low&&i===3;
      const loop=[];
      for(let j=0;j<n;j++){
        const theta=(j+.223*H(j,seed+7))*2*PI/n,dx=cos(theta),dy=sin(theta);
        const gain=(.737+.216*H(seed,j)+.144*cos(theta*3+face))/(.414+.586*max(abs(dx),abs(dy)));
        const w=u*(1+.13*(H(j,seed+i)-.5))*gain;
        const tx=dx*w+shift*t,ty=dy*w+.128*t;
        const z0=t+((.312*H(seed,92)-.142)*dx-.138*dy+.078*(H(j,seed+97)-.53))*max(.4,t);
        const pt=step(origin,a,r*tx,v*ty,z0*h);
        if(!i)pt[2]=min(pt[2],q.height(pt[0],pt[1])-.441);
        const nz=tier?.394:band?.19:i===1?.12:.29;
        const normal=norm((c*dx-s*dy)*.87,(s*dx+c*dy)*.87,nz);
        const wet=min(1,max(0,(pt[2]-q.wl+.24)*1.118));
        const patina=max(0,sin(theta*2.13+2.74*crack)+.49*t);
        let tint=shade(tone,(.77+.236*t+.189*H(j,seed+3))*(band?.692:1.)*(.596+.356*wet));
        if(tier||i===path.length-2)tint=mix(tint,crown,min(1,(tier?.716:.147)*patina));
        loop.push([pt,normal,tint]);
      }
      if(ring)for(let j=0;j<n;j++){
        const next=(j+1)%n;
        slab(m,ring[j],ring[next],loop[j],M.rock);
        slab(m,ring[next],loop[next],loop[j],M.rock);
      }
      ring=loop;
    }
    m.sway=previous;
    const top=step(origin,a,.571*shift*r,.16*v,h*1.042);
    const color=ice?crown:mix(tone,crown,.35+.6*H(seed,6));
    for(let j=0;j<n;j++){
      const fold=(k)=>{const [p,l,c]=ring[k],v=norm(l[0]*.543,l[1]*.543,1);return [p,v,crownAt(c,v,.27+.59*H(seed,k+19))]};
      slab(m,fold(j),fold((j+1)%n),[top,up,color],ice?M.snow:M.moss);
    }
    return top;
  }

  function outcrops(m,q,o){
    const rows=[
      // 泉谷西壁、谷口背川处和涌水石窟
      [-5.36,9.61,2.12,1.975,4.26,-.51],[-4.57,7.89,2.17,2.73,4.34,-.71],
      [-3.74,6.56,1.746,1.91,4.21,.41],[-2.59,5.75,1.431,1.36,4.11,-.21],[-2.21,5.29,1.409,1.17,2.21,.61],
      [-2.12,3.61,1.186,1.263,4.77,.38],[-1.473,2.196,.937,1.341,2.67,.16],
      [3.282,1.686,1.177,.806,2.327,-.13],[3.824,2.473,1.266,1.25,2.918,.52],[4.124,5.47,1.016,1.182,2.012,1.388],
      [4.781,6.794,1.327,1.779,1.334,1.185],[5.193,8.189,1.431,1.863,3.1,.795],[6.711,9.092,1.593,1.28,2.441,.204],
      [7.786,9.391,1.447,1.023,1.671,.335],[8.932,8.749,1.632,1.34,1.497,1.73],
      [-2.314,11.297,1.289,.924,1.887,.835],[-1.813,12.82,1.59,1.032,1.787,.664],
      [-1.591,13.981,.994,.711,.819,-.168],[-3.477,14.076,.945,.75,1.079,.552],

      [-7.952,10.771,1.874,1.492,2.46,.567],[-9.271,10.824,1.237,.664,1.779,.849],
      [-8.01,9.57,1.812,1.327,3.55,.68],[-5.879,6.523,1.966,1.939,3.543,-.995],
      [-8.461,7.907,1.982,1.473,4.221,-.451],[-6.355,11.38,1.882,1.33,1.653,.858],
      [16.12,4.146,1.48,1.13,2.043,.14],[17.127,3.831,1.161,1.133,1.723,-.872],
      [17.811,2.631,1.032,1.117,2.164,1.151],[19.94,2.723,1.088,.842,1.944,-.132],
      [31.735,15.823,1.339,.798,1.209,-.375],[32.798,14.579,1.15,.738,1.784,-1.101],
      [-8.65,22.29,1.218,.977,2.142,.291],[-7.67,24.14,1.672,1.372,3.53,-.609],
      [-6.57,25.12,.916,1.021,1.823,.324],[5.23,23.872,.86,.623,1.36,-.612]
    ];
    for(const [i,[x,y,r,v,h,a]] of rows.entries()){
      if(!q.inside(x,y,.85))continue;
      const z=q.height(x,y),seat=max(z-.312,q.wl-1.175);
      tor(m,x,y,seat,r,v,h,a,419+i,q,o.snowy);
      for(let j=0;j<(i%3?1:2);j++){
        const [u,w]=step([x,y,seat],a+(H(i,193)+j*.5)*2*PI,r*(.633+.54*H(i,j+31)),0,0);
        const d=q.height(u,w),s=.234+.193*H(i,11+j);
        if(w<5&&u>-.93&&u<2.41||abs(d-z)>2.62||!q.inside(u,w,.915)||d<q.wl-3.19||abs(w-17)<.921||u>20.94&&u<24.6)continue;
        tor(m,u,w,d-.126,r*s,v*s,h*(.53-.24*H(i,j+119)),a+.63,i*13+512+j,q,o.snowy,true);
      }
    }
  }
  // 水线退到根茎之间时能看见上一年的枯叶。秋穗比夏叶高，结冰后
  // 剩在水上的只有散茎和折断的一小段，沿深水槽和石壁不长。
  function sedge(m,base,span,i,ice,fall,head,bright){
    const straw=ice||fall||H(i,31)<.172;
    const root=straw?ink(0x604230):ink(0x2c4431);
    const fresh=bright?ink(0xb7bf68):ink(0x7ca25a);
    const color=straw?mix(ink(0xa36c3c),ink(0xccad72),H(i,61)):mix(ink(0x425e3e),fresh,.286+.681*H(i,31));
    const tip=ice?ink(0xdeddd1):mix(color,straw?wax:ink(0xe1d989),.152+.292*H(i,93));
    const seed=i+35;
    m.sway=.094;
    for(let j=0;j<(ice?5:8);j++){
      const a=i*.575+j*2.375,curve=H(seed,j),rise=.36+.695*H(j+41,i);
      const R=(.052+.33*curve)*span,r=H(seed,j+41)*.13;
      const h=span*rise*(ice?.71:1.168);
      const w=span*(.015+.03*H(seed,j+85));
      const u=step(base,a,r,w,-.088),v=step(base,a,r,-w,-.088);
      const p=step(base,a,r+R*.33,w*.719,h*.731),b=step(base,a,r+R*.33,-w*.719,h*.731);
      const t=step(base,a,r+R,-w*1.6,h*(1.031-.234*curve*curve));t[0]+=.034;
      const d=norm(cos(a)*-.74,sin(a)*-.81,.59);
      const leaf=shade(color,.781+.42*H(j,seed+61)),edge=shade(leaf,.91);
      m.triN(u,v,p,d,d,d,root,root,leaf,M.leaf);
      m.triN(v,b,p,d,d,d,root,edge,leaf,M.leaf);
      m.triN(p,b,t,d,d,up,leaf,edge,tip,M.leaf);
    }
    if(!head)return;
    const a=seed*.976,h=span*(1.218+.156*H(seed,84)),end=step(base,a,.114,0,h);
    const splinter=step(end,a,.075,-.027,.306*span);
    limb(m,base,end,.014,.01,mix(color,ink(0xba904f),.42),3,M.leaf);
    limb(m,end,splinter,.044,.032,ice?ink(0x998c77):ink(0x6b3820),5,M.bark);
    limb(m,splinter,step(splinter,a,.016,-.006,.098),.032,.008,ice?ink(0xedeee3):ink(0xbd9671),4,M.leaf);
  }
  // 沿等深线布置分蘖，断开的斑块给钓线和幼鱼留下光窗。
  function shallows(m,q,o){
    const bends=[
      // x, y, 沿岸长轴、宽度、方向、茎高、分蘖数
      [-6.65,12.281,1.34,.57,-.53,1.091,15],[-7.733,14.31,.69,.37,-1.12,1.433,13],
      [-3.471,14.888,1.017,.287,.111,.738,9],[-.814,4.283,.511,.391,-.42,.973,10],
      [7.922,10.145,.99,.419,-.18,.631,9],[10.53,8.148,1.195,.538,-.698,1.241,15],
      [13.22,6.533,1.612,.489,-.68,1.391,18],[15.031,5.54,.615,.323,-.189,.879,8],
      [17.652,4.124,1.087,.493,-1.248,.949,11],[19.486,3.702,.842,.268,.6,1.126,11],
      [24.622,3.536,.612,.335,.1,1.047,9],[27.613,4.37,.913,.539,.419,1.08,13],
      [34.652,6.988,1.44,.61,.498,1.44,17],[35.672,8.069,.597,.23,.552,1.164,7],
      [30.985,15.894,.715,.32,-.48,.795,7],[29.292,17.974,.581,.39,-.965,1.23,9],
      [12.863,20.955,.618,.263,-.18,.75,8],[9.563,20.857,.819,.381,-.151,.875,11],
      [4.617,24.323,.747,.682,-1.04,1.171,9],[-3.522,27.714,1.151,.29,.293,1.152,14],
      [-6.441,24.947,.78,.526,1.18,1.318,11]
    ];
    for(let j=0;j<bends.length;j++){
      const [x,y,span,w,a,height,n]=bends[j];
      for(let k=0;k<n;k++){
        const i=19871+156*j+k,s=H(i,31)*2-1,t=H(i,71)*2-1;
        const [u,v]=step([x,y,0],a,s*span,w*t,0),z=q.height(u,v),d=q.wl-z;
        if(d<-.691||d>height*.742||abs(v-17)<.457||!q.inside(u,v,.47))continue;
        const r=height*(.913+.384*H(i,17))*(1-.216*abs(s)-.084*abs(t));
        sedge(m,[u,v,z],r,i,o.snowy,o.season==='autumn',k%4===1&&r>.97,H(j,431)>.421);
      }
    }
    m.sway=0;
  }
  // 同一段断木的轴线贯穿水面。水边湿黑的树皮向上回到银褐，背面
  // 出苔。枝条顺原来的生长方向弯，浸在水里的一侧已经折短。
  function windfall(m,q,o,logs){
    const frost=o.snowy,ash=ink(0xb8a688),wet=ink(0x392f24),brown=ink(0x6b5041),grain=ink(0x8c714f);
    for(const [k,[x,y,u,v,r,drop]] of logs.entries()){
      const a=Math.atan2(v-y,u-x),length=hypot(u-x,v-y);
      const s=915+73*k,z=q.height(x,y)+r*.693;
      const root=[x,y,z],lobe=mix(ash,grain,H(s,218));
      const size=t=>r*(1.048-.516*t+.134*cos(6*t+s)-.058*sin(9*t));
      const trunk=t=>step(root,a,t*length,.118*sin(5*t)*(H(s,71)-.46),t*(q.wl+drop-z)+.177*sin(4*t));
      const tint=d=>mix(wet,mix(ash,brown,.281+H(s,6)*.49),min(1,max(0,d-q.wl+.11)));
      m.sway=0;
      let last;
      for(let row=0;row<9;row++){
        const t=row/8,p=trunk(t),thick=size(t),ring=[];
        for(let j=0;j<9;j++){
          const w=2*PI*j/9,dx=cos(w),dy=sin(w),open=row===8;
          const d=thick*(1.004+.116*sin(j*5+.22*row));
          const l=step(p,a,open?d*(2.526*H(s,j)-.865):0,d*dx,d*2.45*dy);
          const normal=norm(-sin(a)*dx,cos(a)*dx,dy);
          const hue=shade(tint(l[2]),.751+.412*H(s,j+3));
          const moss=dy>.24&&l[2]>q.wl+.118&&t<.647&&H(s,j+row)>.296;
          const light=frost?ink(0xd8dfdf):mix(lichen,ink(0x4b612a),H(j+73,s));
          ring.push([l,normal,moss?light:hue]);
        }
        if(last)for(let j=0;j<9;j++){
          const next=(j+1)%9;
          slab(m,last[j],last[next],ring[j],M.bark);
          slab(m,ring[j],last[next],ring[next],M.bark);
        }
        if(row===8||!row){
          const n=norm(cos(a),sin(a),-.16);
          for(let j=0;j<9;j++){
            const a=ring[j][0],b=ring[(j+1)%9][0];
            m.triN(a,b,p,n,n,n,mix(lobe,ash,H(j,s)),lobe,wet,M.plank);
          }
        }
        last=ring;
      }
      m.sway=.004;
      const branches=k%3?5:10;
      for(let j=0;j<branches;j++){
        const t=(j+.84)*.8/branches+.088,b=j+s,side=H(s,j)>.4?1:-1;
        const p=trunk(t),span=(.291+.915*H(128,b))*(k%3?.975:1.123);
        const f=j%4===2?-.474:.829+.29*H(173,b),wide=side*(.127+.525*H(29,b));
        const bias=.79+.68*H(s,74),ht=2.46*f*span;
        const long=H(j,s+53)>.292;
        const radius=size(t)*(.168+.125*H(b,79)),N=long?6:3;
        const dry=shade(tint(p[2]+ht*.83),.621+.223*H(s+4,b));
        const pitch=.254+.449*H(19,b),run=bias*span;
        const at=f=>step(p,a,run*f*(pitch+(1-pitch)*f),wide*f*(1.36-.36*f),ht*(1.613-.786*f+.173*f*f)*f);
        let last=p;
        for(let n=1;n<=N;n++){
          const t=n/6,end=at(t);
          limb(m,last,end,radius*(1.247-t),radius*(1.081-t),dry,3);
          if(n>=2&&n<N&&H(b,n)>.416){
            const dir=n%2?-1:1;
            const r=span*(.326+.134*H(n,b))*(1.248-t);
            const d=step(end,a,r*.62,-r*dir*.53,r*.79*f);
            const e=step(d,a,r*.55,-r*dir*.33,r*.427*f);
            limb(m,end,d,radius*(1.1-t)*.466,.008,dry,3);
            limb(m,d,e,.008,.001,dry,3);
            if(n<4)m.tri(d,e,step(d,a,r*.37,r*dir*.41,r*.62),dry,M.bark);
          }
          last=end;
        }
      }
      // 残存的根盘插进岸坡，劈理和向上的小枝反射一点亮色。
      for(let j=0;j<5;j++){
        const w=2*PI*(.6+j)/5,a0=cos(w)*r,b=sin(w)*r*2.45;
        const end=step(root,a,-r*(1.75+1.43*H(j,s)),a0*1.567,b*1.621);
        const foot=step(end,a,-r*.96,a0*1.172,b*.317-r*(H(s,55+j)*4.24));
        limb(m,root,end,r*.686,r*.287,wet,4);
        limb(m,end,foot,r*.371,.009,lobe,4);
      }
    }
    m.sway=0;
  }
  // 向阳处先抽蕨，靠水处半结着旧穗。远看是一道浅色边，走近才见
  // 叶背的银色和藏在中间的少量花。站侧和山顶都有留白。
  function verge(m,q,o){
    const fern=[
      [-8.98,12.48],[-8.34,12.5],[-7.72,11.47],[-8.76,10.732],[-6.476,11.398],
      [-5.154,11.48],[-3.978,13.363],[-3.066,13.948],[-2.811,13.679],[-2.297,13.898],
      [-1.084,13.81],[-1.878,10.639],[-.705,3.361],[2.44,2.827],[2.78,3.168],
      [4.643,7.574],[5.462,8.264],[8.675,9.231],[9.614,8.708],[10.368,7.694],
      [10.723,7.461],[11.242,7.188],[13.647,5.403],[14.425,5.127],
      [16.264,4.99],[18.941,2.211],[19.76,3.273],[20.214,3.464],
      [26.114,2.971],[27.71,3.623],[29.43,3.898],[29.997,3.727],
      [32.878,4.638],[35.553,6.543],[-7.674,24.147],[-6.11,25.657],
      [4.683,25.732],[7.383,22.538],[8.297,21.711],[9.714,21.418]
    ];
    const ice=o.snowy,fall=o.season==='autumn',spring=o.season==='spring';
    const tawny=ink(0xaa6836),bud=spring?ink(0xe57852):ink(0xe09963);
    const sprig=ice?ink(0xc5cac7):fall?ink(0xc49351):spring?ink(0xb6ca76):ink(0x8bac59);
    const dark=ice?ink(0x545f59):fall?ink(0x65472f):ink(0x284938);
    const wool=ink(0xffd3a6);
    for(const [i,[x,y]] of fern.entries()){
      const z=q.height(x,y);
      if(z<q.wl-.16)continue;
      const p=[x,y,z-.107],s=71*i+91,size=(.619+.643*H(s,57))*(ice?.591:1);
      const base=mix(dark,ink(0x405237),H(i,s));
      const light=shade(sprig,.715+.426*H(i,67));
      const flower=!fall&&!ice&&i%4===1;
      for(let j=0;j<9;j++){
        const a=s+j*2.396,r=size*(.591+.62*H(j,s)),end=r*(.546+1.371*H(s,j));
        bough(m,p,a,r,r*(.281+.291*H(j,s+30)),.154*r,end,base,light,s+j,ice,false);
        if(!flower||j%2===0)continue;
        m.sway=.089;
        const heart=step(p,a,r*.784,0,end+.097),center=step(heart,a,.041,.016,.154);
        limb(m,p,heart,.019,.013,base,3,M.leaf);
        limb(m,heart,center,.016,.009,wool,3,M.leaf);
        const dyes=mix(bud,tawny,.262*H(j,83));
        for(let k=0;k<6;k++){
          const t=a+k*1.047198;
          const from=step(heart,t,.081,.035,.067),tip=step(heart,t,.183,-.025,.21+.058*H(k,s));
          const to=step(heart,t,.045,-.079,.041);
          m.triN(heart,from,tip,up,up,up,tawny,dyes,wool,M.leaf);
          m.triN(to,center,tip,up,up,up,tawny,wax,dyes,M.leaf);
        }
      }
    }
    m.sway=0;
  }
  // 水与坡线相接的位置，基岩露头。草根埋在石顶，叶片沿着空面向水探出。
  function talus(m,q,o){
    const ledges=[
      [-2.16,7.38,.51,.89,1.57,-.18],[-1.79,7.192,.465,.63,.872,-.53],
      [-2.412,8.058,.412,.76,1.13,-.074],[-1.328,6.017,.419,.718,.914,.373],
      [-1.089,5.306,.347,.645,.51,.137],[-1.837,6.439,.643,.974,1.379,-.193],
      [-2.549,7.117,.63,1.039,1.516,.431],[3.441,5.665,.52,1.031,1.87,-.341],
      [3.837,6.584,.38,.69,.71,.517],[4.22,7.389,.569,.678,.697,-.434],
      [4.248,7.799,.442,.692,1.302,-.114],[3.013,4.694,.42,.87,.687,-.225],
      [3.716,5.719,.717,.774,1.315,-.231],[-1.032,3.637,.369,.48,.851,-.391]
    ];
    for(const [i,[x,y,r,w,h,tilt]] of ledges.entries()){
      const z=q.height(x,y);
      const tip=tor(m,x,y,z-.171,r,w,h,tilt,629+i,q,o.snowy,true);
      const base=[tip[0],tip[1],tip[2]-.126],s=223+i*41;
      const leaf=o.snowy?ink(0xa2afaf):o.season==='autumn'?ink(0x98713d):ink(i%3?0x71844c:0xa9ad68);
      for(let k=0;k<6;k++){
        const a=(x>0?PI:0)+1.148*(H(s,k)-.5)+.441*(k-2);
        const d=.182+.51*H(k,s),span=H(s,18)*d*.253;
        bough(m,base,a,d,.276*d+span,.528*d,(.573+.926*H(s+145,k))*d,
          ink(0x263827),shade(leaf,.648+.437*H(k+23,s)),s+k,o.snowy,false);
      }
      if(o.snowy||i%4===1)continue;
      for(let j=0;j<4;j++){
        const a=(x>0?PI:0)+(.572*j-.92),b=step(base,a,r*.849,.012,-.035);
        const p=step(b,a,r*.37,.026,-h*(.286+.681*H(s,j+47)));
        bough(m,base,a,.714*r,.137*r,0,.047,lichen,leaf,s+j,false,false);
        m.sway=.029;
        m.triN(step(b,a,-.156,-.072,.04),step(b,a,-.181,.073,.021),p,up,up,up,lichen,leaf,shade(leaf,.564),M.leaf);
        m.sway=0;
      }
    }
  }
  function banks(m,o,q){
    outcrops(m,q,o);
    talus(m,q,o);
    shallows(m,q,o);
    verge(m,q,o);
    windfall(m,q,o,[
      [-3.957,14.166,-7.627,15.457,0.204,-0.23],
      [9.728,8.674,13.713,7.609,0.164,-1.66],
      [19.77,3.668,16.08,6.461,0.221,-0.831],
      [27.331,3.74,31.991,6.686,0.139,-2.91],
      [35.48,6.97,35.816,11.013,0.143,-1.67],
      [-7.77,22.821,-3.002,24.529,0.195,-3.59],
      [9.663,21.06,6.44,19.24,0.135,-1.29]
    ]);
  }

  // 留出站口、两岸钓位、横渡路径和南面的育苗点。高低相间，最密处是背阴的泉谷。
  const groves=[
    [1,-1.37,21.6,1.36,1.27],[-1.53,-.53,15.49,1.11],[-4.83,2.31,24.68,.92],
    [-7.1,5.69,17.8,1.19],[-3.38,4.77,15.08,.82],[-2.48,8.88,13.1,.94],
    [-4.59,9.88,17.43,1.17],[-4.01,11.35,9.2,.94],[-1.48,12.41,13.12,1.19,.86],
    [3.72,1.97,17.8,.87,.64],[5.4,4.53,24.71,1.22],[8.55,4.02,19.1,1.06],
    [6.77,8.68,9.4,1.23],[11.07,3.34,14.21,1.37,1.91],[13.88,2.47,16.54,1.211,1.47],
    [16.21,3.36,10.61,1.61,.73],[19.91,1.89,12.8,1.11,.82],
    [25.56,1.897,12.782,1.391],[27.53,2.8,22.625,.81],[30.46,.81,21.886,1.203],
    [33.44,2.832,13.47,1.36,2.12],[31.27,4.389,10.77,1.07,.89],[38.76,6.328,19.43,.84],
    [-11.58,21.28,17.13,1.1],[-10.31,24.538,22.56,.95],[-8.13,25.68,16.62,1.21],
    [-3.36,28.89,18.93,1.19],[-1.218,30.246,14.176,.94],[6.51,23.21,13.95,1.18],
    [38.82,20.71,17.31,1.15]
  ];
  function grow(m,id,o,bed,woods,treeId){
    if(id!=='lake')return;
    const {height,inside}=bed;
    const {sway,pick}=m;
    m.sway=0;
    for(const [i,[x,y,h,w,b]] of groves.entries()){
      const z=height(x,y);
      if(woods.length>=49||z<=.27||!inside(x,y,1,'lake')||woods.some(([u,v])=>hypot(x-u,y-v)<1.282))continue;
      m.pk(treeId+woods.length);
      spruce(m,[x,y,z],h,w,i*713+159,o.snowy,b);
      woods.push([x,y,'pine',z]);
    }
    m.pk(0);
    banks(m,o,bed);
    m.sway=sway;m.pk(pick);
  }
  P.SPRINGS={grow};
  (P.geometryModules||={}).headwaters=headwaters;
})();
