// 群岛回程门。与城堡共用门扇、门轴、读时和拾取，按当地资源设计真正承重的门楣。
(function gateCrown3d(){
  'use strict';
  const PP=window.PP,g3=PP.g3,M=g3.MAT;
  // 漆只刷门板和横撑。端面磕碰会露出木胎，旧铜、木钉、两只油灯和铰带保留原材质。
  // 顺序为背阴、凹槽、刨面、横枋、明板、高光。漆木的明度差应小于钟盘与梁架的明度差。
  const stains={
    jetty:['#3d3b39','#403c37','#505956','#646961','#677874','#778985'],
    pine:['#423134','#412f31','#625049','#795f55','#986c54','#ae7b60'],
    cypress:['#393737','#3b3730','#555541','#6e684d','#807858','#949066'],
    almond:['#55352e','#57352e','#8b512f','#a26e41','#b57e51','#bd8f60'],
    plum:['#403032','#3b3035','#584046','#684e51','#855f5c','#996c62'],
    shale:['#413738','#373238','#4f4448','#5a5359','#716469','#8e7578']
  };
  function timber(id){
    if(!id)return;
    if(['sea','lake','brook','garden','metro'].includes(id))return stains.jetty;
    if(['orchard','forest','jungle'].includes(id))return stains.cypress;
    if(['snow','antarctic','mountain'].includes(id))return stains.pine;
    if(['desert','savanna','beach','pasture'].includes(id))return stains.almond;
    if(id==='academy')return stains.shale;
    if(id==='coffee')return stains.plum;
  }
  // 背风面开钟匣，迎风面由各岛的屋架承重。底座、门轴、时盘和看向回家方向的口径统一。
  // 在立面上推导的长度要换算站立高度；跨风口的纤索直接按三维坐标放样。
  const gateRoofs={
    forest:'oak',jungle:'banana',savanna:'reed',desert:'sun',
    farm:'barn',lake:'reed',beach:'split',sea:'sail',mountain:'ridge',
    snow:'ridge',antarctic:'ribs',academy:'orbit',
    garden:'bud',orchard:'orchard',pasture:'barn',coffee:'vent',metro:'cupola',brook:'rain'
  };
  // 门廊两旁的矮墙只挡住回填的土，外端逐级收进本地的坡。中间留出整块平踏面。
  // 远望两侧的高度不同；近看石缝有渗水、风沙和小片自生植物，不在野地重复摆花盆。
  function footing(m,id,{P,Q,stem,H,snow,fall,spring}){
    const A=PP.DEST,{u,v}=A.GATE,{sin,cos,min,max,abs,floor,PI}=Math;
    const key=A.seedOf(id)+1,base=A.gateBase(A.surfZ(id,u,v-1.5));
    const g=(x,y)=>A.surfZ(id,u+x,v+y)-base;
    const grade=(x,y)=>{
      const p=floor(x),q=floor(v+y)-v,a=x-p,b=y-q;
      return (1-max(a,b))*g(p,q)+min(a,b)*g(p+1,q+1)+abs(a-b)*(a>b?g(p+1,q):g(p,q+1));
    };
    const salt=['sea','beach','lake','brook','metro'].includes(id);
    const dry=['savanna','desert'].includes(id),deep=id==='academy';
    const crop=['farm','pasture','garden','orchard','coffee'].includes(id),cold=['antarctic','snow'].includes(id);
    const [root,rock,lip]=dry?['#9c644a','#c28b62','#e8bb88']:deep?['#645665','#827783','#af9c99']:
      salt?['#596465','#818e88','#b1afa1']:crop?['#805d4d','#a5775c','#c8a47f']:
      cold?['#55616b','#74838e','#99a7af']:['#676757','#908673','#b8aa8d'];
    const shade=(c,n)=>g3.hex(c).map(t=>min(1,n*t));
    const tri=(a,b,c,t,mat=M.stone)=>m.tri(P(...a),P(...b),P(...c),t,mat);
    // 斜切的边口、收细的灰缝。最下面一圈止在实际坡面以下，以免迎水侧露底。
    for(const s of [-1,1]){
      const r=(a,b=0)=>H(a+key*47,b+3*s),short=salt||deep;
      const length=(short?1.016:1.34)+.32*r(17)-(s>0?.17:0);
      const end=2.062+length;
      const at=(x,y,z)=>[x*s,y,z];
      function course(x,X,y,Y,lo,h,H,c,cap,seed,bury=false){
        const n=(i,t)=>t*r(seed,i);
        const poly=[[x+.063+n(1,.078),y+n(8,.029)],[X-.14,y+.014],[X,y+.125+n(3,.035)],
          [X-.02,Y-.162],[X-.144-n(4,.042),Y],[x+.056,Y-.028],[x,Y-.142],[x,y+.156]];
        const side=shade(c,.827),rim=shade(cap,.91),tint=snow&&!bury?'#dce5e4':cap;
        const z=u=>h+(H-h)*((u-x)/(X-x));
        const a=poly.map(([u,v])=>at(u,v,bury?min(lo,grade(u*s,v)-.274):lo));
        const b=poly.map(([u,v])=>at(u,v,z(u)-.108));
        const d=poly.map(([u,v],k)=>{
          const l=u+((X+x)*.5-u)*(.052+n(11+k,.094)),w=v+((Y+y)*.5-v)*(.077+n(27+k,.072));
          return at(l,w,z(l));
        });
        const center=at((x+X)*.5,(y+Y)*.5,(h+H)*.5+.005);
        for(let i=0;i<8;i++){
          const j=(i+1)%8;
          Q(a[i],a[j],b[j],b[i],i%2?c:side,M.rock);
          Q(b[i],b[j],d[j],d[i],rim,M.rock);
          tri(d[i],d[j],center,tint,snow&&!bury?M.snow:M.stone);
        }
      }
      // 最后一块浅石与踏步咬合。最高点保持低于实际踩踏层，门扇能贴地转动。
      const toes=1.291+.158*r(2);
      course(.006,toes,-(crop?.844:1.045)-.048*r(8),-.528,-.272,.171,.143,root,lip,3,true);
      const mid=2.23+length*.397;
      const top=min(.818,max(.435,.421+grade(s*end,-.268)));
      course(1.907,mid+.028,-.585,.433,-.338,.623,.543,root,rock,7,true);
      course(mid-.022,end,-.526,.399,-.406,.497,top,rock,lip,6,true);
      const height=(crop?1.234:salt?.876:1.06)+.346*r(12);
      course(2.057,mid+.057,-.497,.412,.478,height,height-.079,rock,lip,16);
      // 只有裂隙里有土。叶片从石帽背面的同一条缝抽出，缺水或霜冻时只留下枯穗。
      if(id==='antarctic'||id==='metro'||id==='desert')continue;
      const tuft=(x,y,h,scale,seed,high)=>{
        const n=(a,b)=>r(seed*13+a,182+b);
        const stemC=deep?'#72647f':snow||dry?'#968064':fall?'#90804b':salt?'#51746c':'#556b4e';
        const tint=deep?'#b2a3bf':snow||dry?'#c5ab76':fall?'#bd8549':salt?'#8d9f87':spring?'#9eaf68':'#849953';
        const base=at(x,y,h-.162);
        const parts=snow?6:high?11:8;
        for(let i=0;i<parts;i++){
          const t=(i+n(3,i)*.426)*2*PI/parts,sn=sin(t),cs=cos(t);
          const d=scale*(.219+.356*n(1,i)),z=scale*(.675+1.163*n(2,i));
          const w=d*(dry||salt||snow?.061:deep?.231:.15);
          const droop=(crop||deep||id==='jungle')&&i%3?1.062:.424;
          const point=(a,b,v)=>at(x+d*cs*a-w*sn*b,y+d*sn*a+w*cs*b,h-.112+v*z);
          const L=point(.48,-1,.712),R=point(.48,1,.704),fold=point(.42,0,.833),tip=point(1,0,1.317-droop);
          const top=i%3?tint:shade(tint,1.114);
          tri(base,L,fold,stemC,M.leaf);tri(base,fold,R,top,M.leaf);
          tri(L,tip,fold,top,M.leaf);tri(fold,tip,R,shade(tint,.826),M.leaf);
        }
        if(!high||snow||fall||dry||id==='jungle'||id==='forest')return;
        const t=deep?'#dbc4de':id==='farm'||id==='pasture'?'#e8cf85':id==='garden'||id==='coffee'?'#dfa18a':'#ede2c7';
        // 从总梗向两侧交错生出小花。穗心两面都有颜色，沿路向门走和从门里出来都看得见。
        for(let i=0;i<(crop?3:2);i++){
          const top=at(x+.216*cos(i*2+1)*scale,y+.23*sin(i*2+1)*scale,h+scale*(1.19+n(i,45)));
          stem(base,top,.013,.008,stemC,M.leaf,4);
          const pt=(j,w,z)=>[top[0]+cos(j)*w,top[1]+sin(j)*w,top[2]+z];
          const core=pt(0,0,-.041);
          for(let j=0;j<5;j++){
            const a=i+j*PI*.4,l=.077+.046*n(i,j+48);
            const b=pt(a-.632,.064,.054),c=pt(a+.633,.064,.055),d=pt(a,l,.156);
            tri(core,b,d,t,M.leaf);tri(core,d,c,j%2?t:shade(t,.831),M.leaf);
          }
          tri(pt(0,.038,.078),pt(2,.038,.073),pt(4,.038,.078),'#d09b58',M.flat);
        }
      };
      const bank=s<0||!salt&&r(71)>.38,first=m.w.length;
      tuft(2.205,-.306,height-.078,(bank?.903:.598)*(crop?1.331:.94),5,bank);
      if(!snow&&id!=='jungle'||bank&&!cold)tuft(mid+.014,-.427,.468,.638,16,false);
      // 石缝草、花梗和穗心同属软植被。叶尖若写进实心层，斜向走过会被抬高一整级。
      // 仅写刚长出的草，不改石台和后续屋架的分色。共顶点随高度一起摆动。
      for(let i=first;i<m.w.length;i++)m.w[i]=max(.009,min(.076,.017+.031*(m.p[3*i+2]-m.p[3*first+2])));
    }
  }
  function gateCrown(m,id,o,style){
    footing(m,id,o);
    const {P,Q,stem,slab,strut,beam,oak,bark,soot,iron,rim,rub,slates,H,snow,fall,spring}=o;
    const {sin,cos,PI,max,min,abs,floor,pow}=Math,T=2*PI,K=2.83/1.155,both=[-1,1];
    const paint=(a,k)=>{const c=typeof a==='string'?g3.hex(a):a;return c.map(x=>min(1,x*k));};
    const tri=(a,b,c,col,t=M.plank)=>m.tri(P(...a),P(...b),P(...c),col,t);
    const arc=(center,r,a,t=0,scale=1)=>[center[0]+r*sin(a),center[1]+t,center[2]+r*K*cos(a)*scale];
    const rod=(a,d,w,W,c,t=M.metal,n=7)=>m.cyl(...P(...a),z0+d,w,W,c,t,n);
    const bead=(a,r,c,t=M.metal,N=7)=>m.ball(...P(...a),r,r*K,c,t,3,N);
    const z0=P(0,0,0)[2],jade='#4b7370',spoke='#bd945a',pine='#435948',cream='#e5cca2';
    function curve(path,n,r,R,c,t=M.metal,s=5){
      for(let i=0;i<n;i++){
        const a=i/n,b=(i+1)/n;
        stem(path(a),path(b),r+(R-r)*a,r+(R-r)*b,c,t,s);
      }
    }
    function ribbon(path,n,c,t=M.flat){
      for(let i=0;i<n;i++){
        const a=i/n,b=(i+1)/n;
        Q(path(a,0),path(a,1),path(b,1),path(b,0),typeof c==='function'?c(i):c,t);
      }
    }
    // 空心圆盒坐在横枋的浅槽上，背面分成六块刨木小板。轴帽、铰耳和拉手可从背后看见。
    const origin=[0,0,10.934],clock=(a,r,y)=>arc(origin,r,a,y,2.39/K);
    for(let k=0;k<24;k++){
      const a=k*T/24,b=(k+1)*T/24;
      Q(clock(a,.597,-.307),clock(b,.597,-.307),clock(b,.597,.31),clock(a,.597,.31),bark);
      Q(clock(a,.597,.31),clock(b,.597,.31),clock(b,.535,.348),clock(a,.535,.348),rim,M.metal);
      tri(clock(a,.537,.338),clock(b,.537,.338),clock(a,0,.337),k%4?oak:beam);
    }
    for(const k of both){
      const y=k*.233;
      strut([-1.143,y,9.729],[-.378,y,10.239],.079,.082,oak,rub);
      strut([1.143,y,9.729],[.378,y,10.239],.079,.082,oak,rub);
      slab(-.454,.327,10.916+.559*k,.438,.369,11.001+.559*k,bark,M.plank);
      bead([.376,.37,10.973+.559*k],.033,rim);
    }
    stem([0,.334,10.929],[0,.442,10.929],.094,.061,rim,M.metal);
    // 腰下的托木只抵住外悬梁；双向越过横枋的地方须有足够的净高。
    for(const s of both){
      slab(1.468*s,-.404,9.491,1.965*s,.416,10.169,beam);
      slab(1.354*s,-.415,9.965,2.193*s,.432,10.214,bark);
      slab(1.377*s,-.462,10.163,2.411*s,.478,10.317,oak);
    }
    // 每根霜棱从檐口滴下，厚薄跟随迎风方向。没有悬空挂一排透明锥。
    function frost(a,h,r){
      stem(a,[a[0]-.01,a[1],a[2]-h],r,.003,'#c6dee4',M.glass,5);
    }
    function bell(p,d,r){
      const [x,y,h]=p,f=(a,b,s,t,col)=>rod([x,y,h-d*a],h-d*b,s*r,t*r,col);
      f(.31,0,.119,.105,iron);
      f(.443,.291,.448,.129,spoke);
      f(.746,.423,.648,.424,rim);
      f(.828,.725,.93,.607,spoke);
      f(.86,.82,.919,.932,oak);
      f(.973,.855,.15,.121,iron);
      bead([x,y,h-.969*d],r*.197,rim);
    }
    function vane(x,y,h,colour){
      rod([x,y,h],h+1.811,.042,.019,iron);
      bead([x,y,h+1.826],.048,spoke);
      for(let j=0;j<2;j++){
        const flag=(t,k)=>[x+.857*t,y+.155*sin(7*t),h+1.662-t*t*.183+.053*sin(7*t)-j*.298-k*(j?.092:.199)];
        ribbon(flag,6,j?spoke:colour,M.cloth);
      }
    }
    // 峰顶掩雪的高山驿、溪湾借风雨桥的偏檐。木椽的落点跟坡面走，瓦口以半块错缝。
    if(style==='ridge'||style==='rain'){
      const high=id==='snow',crook=style==='rain',xc=crook?.444:0;
      const eave=high?2.562:2.735,top=high?17.074:crook?14.365:15.59;
      const foot=crook?10.879:10.183,tiles=crook?['#4c645f','#6c7768','#5f705f','#546864']:slates;
      const rise=t=>top-(top-foot)*t*(1.28-.28*t);
      const edge=t=>.543+.587*min(1,t*(high?2:3.157));
      for(const k of both){
        const pitch=(t,q,d=0)=>[xc+(k*eave-xc)*t,q*edge(t)-.042,rise(t)+d];
        const n=high?8:6;
        ribbon((t,q)=>pitch(t,q?1:-1,-.19),n,bark);
        for(let i=0;i<n;i++){
          const a=i/n,b=(i+1)/n;
          for(const q of both){
            const A=pitch(a,q,-.211),B=pitch(b,q,-.211);
            Q(A,B,pitch(b,q,.047),pitch(a,q,.047),i%3?oak:beam);
            Q(pitch(a,q,.015),pitch(b,q,.015),pitch(b,q,.18),pitch(a,q,.18),snow?'#c3d4dd':tiles[1],snow?M.snow:M.tile);
          }
          for(let j=0;j<6;j++){
            const u=j/3-1,v=u+1/3,ice=snow&&(H(i*4,k*j)>.032||i<=2);
            const front=.164+H(j,i*k)*.047;
            const shade=ice?paint('#d2dee5',.91+H(j,i)*.081):tiles[(3*i+j*7+3+k)%4];
            Q(pitch(a,u,.018),pitch(a,v,.018),pitch(b,v,front),pitch(b,u,front),shade,ice?M.snow:M.tile);
            Q(pitch(b,u,-.033),pitch(b,v,-.033),pitch(b,v,front),pitch(b,u,front),ice?'#b8cacf':tiles[0],M.tile);
          }
        }
        Q(pitch(1,-1,-.21),pitch(1,1,-.21),pitch(1,1,.052),pitch(1,-1,.052),beam);
        const tenon=k*1.739,t=(tenon-xc)/(eave*k-xc),h=rise(t)-.332;
        slab(tenon-.129,-.399,10.26,tenon+.13,.398,h,beam);
        for(const q of both){
          const y=q*.316;
          strut([tenon,y,10.185],[xc+k*.094,y,top-.994],.085,.105,oak,rub);
          strut([tenon,y,10.185],[k*2.32,y,rise((k*2.32-xc)/(eave*k-xc))-.031],.062,.074,oak,beam);
          if(!crook)strut([k*.56,y,10.93],[k*1.305,y,11.159],.078,.074,bark,rub);
        }
        if(snow)for(let j=0;j<7;j++){
          frost(pitch(1,-.967+j*.31,-.106),.423+H(j,k)*1.106,.036+H(k,j)*.054);
        }
      }
      // 半歇山迎风面封板，留通气缝，屋脊压铅。
      for(const q of both){
        const h=rise(high?.5:2/6),y=q*1.087-.042;
        tri([xc,.487*q-.042,top],[xc+(-eave-xc)*(high?.5:2/6),y,h],[xc+(eave-xc)*(high?.5:2/6),y,h],snow?'#d9e4ea':tiles[3],snow?M.snow:M.tile);
        const cut=high?1.285:.912;
        for(let j=1;j<=6;j++){
          const at=(p,k)=>[xc+(k*eave-xc)*(high?.5:2/6)*p,
            q*(.487+p*.6)-.042+q*.006,top+(h-top)*p+.019];
          Q(at(j/6,-1),at(j/6,1),at(j/6-.046,1),at(j/6-.046,-1),snow?'#becdd8':tiles[1],M.tile);
        }
        slab(xc-cut,-.092+y,h-.162,xc+cut,y+.081,h+.021,beam);
        for(const k of both){
          stem([xc+k*cut,y,h],[xc+k*.009,q*.475-.042,top+.019],.06,.062,tiles[1],M.tile);
        }
        const Y=q*.349;
        slab(xc-.082,Y-.096,12.313,xc+.081,Y+.092,top-.361,bark);
        strut([xc-.854,Y,h-.718],[xc+.854,Y,h-.718],.069,.072,oak,rub);
        for(let j=1;j<=4;j++){
          const w=.696-.14*j;
          slab(xc-w,Y-.069,h-.481+j*.279,xc+w,Y+.078,h-.349+j*.279,beam);
        }
      }
      stem([xc,-.687,top+.146],[xc,.641,top+.118],.146,.12,snow?'#cee1e5':tiles[1],M.tile,8);
      if(crook)bell([-1.545,-1.085,rise(1.989/(eave+xc))-.064],1.331,.187);
      if(!high)vane(xc,.108,top+.199,crook?'#5c7a76':'#944c44');
      return;
    }
    // 茅顶由草束逐层盖上去。农舍的风鸡、牧场的牛铃与湿地高脊在远处也能分辨。
    if(style==='barn'||style==='reed'){
      const crop=id==='farm',herd=id==='pasture',lake=id==='lake';
      const up=herd?16.743:crop?15.918:lake?15.583:16.452;
      const lp=lake?1.335:herd?1.758:crop?2.113:.164;
      const palette=lake?['#84724a','#97814b','#af9759','#b8a668']:herd?['#7f4935','#90523b','#a96343','#ae644b']:['#936341','#ad7848','#b38454','#c0995f'];
      const out=lake?2.783:crop?2.812:2.67;
      const low=lake?11.731:crop?11.446:herd?11.935:12.087;
      // 两肩有木檩，顶部留给完整的钟盘。
      for(const s of both){
        if(herd){
          curve(t=>[s*(1.608+t*.723),0,up+.113-.079*sin(t*PI)+1.367*t*t],6,.135,.003,'#d8bf92',M.rock,6);
        }else if(lake){
          const curveUp=t=>[s*(lp-.239+t*.825),0,up+.228+.34*t+.642*t*t];
          curve(curveUp,3,.086,.036,bark,M.plank);
          bell(curveUp(1),1.468,.164);
        }
        const x=1.762*s;
        slab(x-.174,-.477,10.269,x+.162,.438,low+.204,beam);
        slab(x-.268,-.946,low-.391,x+.223,.889,low-.101,bark);
        for(const f of both){
          const y=f*.056;
          strut([1.44*s,y,9.875],[s*(lp*.695+.042),y,up-.916],.106,.074,oak,rub);
          strut([x,y,10.151],[2.444*s,y,low+.152],.085,.088,oak);
        }
      }
      slab(-1.751,-.111,12.231,1.758,.111,12.481,bark);
      for(const s of both){
        const ht=(u,t,h)=>up+(low-up)*(1.098-.098*t)*t+(lake?1.843:crop?2.211:1.727)*pow(max(0,1-u*u*5),1.4)*t*t+h;
        const face=(u,t,h)=>[u*(lp+(out-lp)*t),s*(.079+1.029*t),ht(u,t,h)];
        const hip=(u,t,h)=>[s*(lp+(out-lp)*t),u*(.079+1.029*t),ht(1,t,h)];
        const rows=herd?6:5;
        for(const [fn,n] of [[face,12],[hip,4]]){
          for(let j=0;j<rows;j++){
            const a=j/rows,b=(j+1)/rows;
            for(let i=0;i<n;i++){
              const u=i*2/n-1,v=u+2/n,w=H(13*i+3*j,s),k=(1+floor(3*w))%4;
              const ice=snow&&j<rows-1&&w>.039;
              const top=ice?paint('#cddae0',.97+.047*w):palette[k];
              const lip=(herd?.192:.281)+.078*w;
              Q(fn(u,a,0),fn(v,a,0),fn(v,b,lip),fn(u,b,lip),top,ice?M.snow:herd?M.tile:M.plank);
              Q(fn(u,b,-.071),fn(v,b,-.071),fn(v,b,lip),fn(u,b,lip),ice?'#b7c9d6':palette[0],M.tile);
              if(!ice&&!herd)tri(fn(u,b,lip+.017),fn(u+.027,b,lip+.016),fn(u+.06,a,.006),k===1?palette[2]:palette[1],M.flat);
            }
          }
          for(let i=0;i<n;i++){
            const u=i*2/n-1,v=u+2/n,w=H(2*i,s),d=-.26-.191*w;
            Q(fn(u,1,d),fn(v,1,d-.02),fn(v,1,0),fn(u,1,0),palette[w<.36?1:0]);
            if(!herd)tri(fn(u,1,d),fn(v,1,d-.02),fn(u+w*(v-u),1,d-.147*w),palette[0]);
            Q(fn(u,1,d),fn(v,1,d-.02),fn(v,.64,-.966),fn(u,.64,-.966),bark);
          }
        }
        for(const f of both)curve(t=>face(f,t,.14),4,.062,.049,herd?slates[0]:'#ad8958',M.plank,5);
      }
      stem([-lp-.189,0,up+.103],[lp+.175,0,up+.103],.158,.149,snow?'#dae1e2':palette[0],M.plank,9);
      if(crop){
        const B=(x,h,y=0)=>[x,y,up+h];
        rod(B(0,.179),up+1.784,.036,.021,soot);
        const tin=(c,ctr,...pts)=>{for(let j=0;j<pts.length;j++)tri(B(...pts[j]),B(...pts[(j+1)%pts.length]),B(...ctr),c,M.metal);};
        tin(iron,[-.041,1.077,-.026],[-.523,1.327],[-.281,.848],[-.055,.798],[.221,.918],[.302,1.372],[.053,1.407],[.013,1.204]);
        tin('#934e35',[.201,1.451,-.031],[.031,1.126],[.014,1.636],[.115,1.542],[.232,1.728],[.279,1.566],[.41,1.582],[.34,1.463],[.527,1.312],[.27,1.312],[.179,1.14]);
        for(let j=0;j<3;j++){
          const a=j*.136;
          ribbon((t,k)=>[-.222-t*(.697-a),-.011,up+1.118+sin(t*2.743)*(.219+a)-t*(.374-a)+.119*k],5,iron,M.metal);
        }
        stem(B(-.792,.617),B(.738,.617),.031,.027,iron,M.metal,5);
        tri(B(.869,.618),B(.577,.842),B(.593,.399),iron,M.metal);
      }else if(herd)bell([1.17,-1.089,low+.009],1.689,.262);
      else if(!lake){
        rod([0,0,up],up+1.058,.141,.042,oak);
        rod([0,0,up+.795],up+1.382,.065,.006,spoke);
        rod([0,0,up+.311],up+.581,.127,.112,cream);
        bead([0,0,up+1.006],.067,iron);
      }
      return;
    }
    // 砂岩拱沿券心分缝，每块外皮的倒角跟石纹走。
    if(style==='sun'){
      const clay=['#bb8256','#c69467','#cf9963','#dfae74','#c88a60'];
      const n=17;
      const at=(i,r,y,j=0)=>{
        const t=i*2/n-1,a=t*PI*.5,d=.944;
        return [(1.377+.877*r)*sin(a),
          y,10.287+(3.48+1.984*r)*cos(a)+d*(1-abs(t))+j];
      };
      function block(a,b,bed,cap,y,Y,c){
        const corners=(e,d)=>{
          const l=a+e,r=b-e,p=bed+e*.745,q=cap-e*.74;
          return [at(l,p,d),at(r,p,d),at(r,q,d),at(l,q,d)];
        };
        const ring=[corners(.051,y),corners(0,y+.056),corners(0,Y-.056),corners(.054,Y)];
        Q(...ring[0],c,M.rock);Q(...ring[3],c,M.rock);
        for(let j=0;j<3;j++)for(let k=0;k<4;k++){
          const s=(k+1)%4;
          Q(ring[j][k],ring[j][s],ring[j+1][s],ring[j+1][k],paint(c,j===1?k===0?.736:k===2?1.056:.812:k===2?1.144:.924),M.rock);
        }
      }
      for(let i=0;i<n;i++){
        const seed=H(i,105),q=.871,deep=.421+.106*seed;
        if(i===(n-1)/2){
          block(i,i+1,-.196,1.157,-.645,.573,'#e4bd86');
          const Z=15.105;
          for(const f of both){
            const p=(x,h)=>[x,f*(f<0?.656:.58),Z+h];
            const center=[0,f*.748,Z];
            for(const s of both)for(const k of both){
              tri(p(s*.185,0),p(0,k*.807),center,k>0?jade:'#486568',M.tile);
            }
          }
        }else block(i,i+1,0,q,-deep,deep,clay[floor(seed*5)]);
        if(abs(i-8)>0)block(i,i+1,.87,1.074,-.568,.589,i%5===2?'#b68a69':'#e1b47d');
      }
      for(const f of both){
        const x=f*1.943;
        const tm=.203;
        const post=at(f>0?n*(1-tm):n*tm,.28,-.223);
        const rope=t=>[post[0]*t,-.255-.082*sin(t*PI),12.173+(post[2]-12.173)*t-.601*sin(t*PI)];
        curve(rope,7,.033,.037,rim,M.metal);
        const awning=(t,k)=>{
          const start=at(f>0?n*(1-.168):.168*n,.079,-.15);
          return [start[0]*(1-t),-.097-.12*sin(t*PI)+k*.393, start[2]+(14.326-start[2])*t-1.337*sin(t*PI)+(k-.5)*.618];
        };
        ribbon(awning,12,i=>i<3||i===9?'#c47955':'#dba56c',M.cloth);
        curve(t=>awning(t,0),10,.022,.026,'#d3b080',M.cloth,4);
        for(let j=1;j<4;j++){
          const a=awning(.213*j,0);
          stem(a,[a[0],a[1]-.067,a[2]-.487],.025,.014,cream,M.cloth,4);
          bead([a[0],a[1]-.067,a[2]-.487],.041,jade);
        }
        slab(x-.468,-.558,10.292,x+.469,.539,10.577,clay[1],M.stone);
        // 绕到背面也能读到驿站的带穗防沙帘。
        const pin=[2.075*f,-.411,11.579];
        stem(pin,[2.075*f,-.695,11.579],.058,.046,spoke,M.metal);
        const flag=(t,k)=>[f*(2.075+(k-.5)*.501+.078*sin(t*5)),-.667-.087*sin(T*t),11.552-2.182*t];
        ribbon(flag,9,j=>j===7?cream:'#497371',M.cloth);
        tri(flag(1,0),flag(1,1),[2.038*f,-.646,8.809],jade,M.cloth);
        const gold=(t,k)=>{const a=flag(.234+.394*t,.5+(k-.5)*.488*sin(PI*t));a[1]-=.019;return a;};
        ribbon(gold,8,cream,M.cloth);
      }
      return;
    }
    // 海岸最先看到的是身后的帆。珊瑚礁是耳朵形斜桁，沙滩是双拱遮阳布，冰海只有一道迎风的透空肋。
    if(style==='sail'||style==='split'||style==='ribs'){
      const reef=style==='sail',polar=style==='ribs',mast=reef?-.713:0;
      const line=(A,B,d=.368,r=.026,c=iron)=>curve(t=>[
        A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t-.045*sin(t*PI),A[2]+(B[2]-A[2])*t-d*t*(1-t)*4
      ],6,r,.97*r,c,M.cloth,4);
      const bone='#b1c6cc';
      if(reef){
        const A=[mast,.138,17.171],L=[-2.432,.107,12.899],R=[2.669,-.123,13.141];
        rod([mast,.145,9.789],16.526,.126,.043,bark,M.plank,8);
        stem(A,L,.051,.087,beam,M.plank);
        stem(L,R,.091,.055,oak,M.plank);
        // 布幅沿桁逐条裁，纬向兜起，斜边沿桅的拉绳收紧。
        const fabric=(left,t,v)=>{
          const foot=left?L:R,a=left?1:-1;
          return [mast+(foot[0]-mast)*t*v+a*.041*(1-t),
            .147+(.057+foot[1]-.141)*v*t+.733*sin(t*PI)*v*(.15+.882*(1-v)),
            17.026-4.174*t+.126*t*(left?1:v)-.268*sin(v*PI)*t];
        };
        for(const left of [true,false]){
          const w=left?4:8;
          for(let j=0;j<w;j++){
            const c=j===w-1?'#a74f3f':left?j===0?'#5b7d82':'#729496':j%4===1?'#d7bd8d':'#efe0bd';
            ribbon((t,s)=>fabric(left,t,(j+s)/w),7,c,M.cloth);
          }
        }
        for(const [o,p] of [[R,1],[L,-1]]){
          line(o,[p*1.902,.224,10.131],.128,.041,bark);
          stem([p*1.883,-.07,10.052],o,.063,.041,beam,M.plank);
          line([mast,-.05,12.868],[p*1.737,-.295,10.164],.425,.026,'#b68c63');
          if(p<0)continue;
          for(let i=0;i<6;i++){
            const go=t=>[A[0]+t*(R[0]-A[0]),A[1]+t*(R[1]-A[1]),A[2]+t*(R[2]-A[2])];
            if(i===0)stem(A,R,.024,.021,'#907257',M.cloth);
            const a=(i+1)/8;
            const tip=go(a+.038);tip[0]+=.116;tip[2]+=.427;
            tri(go(a),go(a+.085),tip,[jade,cream,'#a14837'][i%3],M.cloth);
          }
        }
        vane(mast,.141,16.437,'#994e3e');
        bell([1.223,-.053,13.043],1.967,.232);
      }else if(polar){
        for(const s of both){
          const shank=(t,d=0)=>[s*(1.957-.159*t-2.423*pow(t,2.81)),d+(.053+.121*t)*s,10.188+5.652*t+.337*sin(t*PI)];
          curve(t=>shank(t),11,.249,.057,bone,M.rock,7);
          curve(t=>shank(t,.178),7,.197,.025,'#91acb4',M.rock,7);
          const spine=t=>[s*(1.197+.734*sin(t*PI*.694)),.169*s,9.744+3.868*t];
          curve(spine,6,.131,.035,'#c0d4dc',M.rock);
          for(let j=0;j<3;j++){
            const a=shank(.687-.076*j);
            frost(a,.971+H(j,s)*.971,.082-j*.008);
          }
          const tip=[s*2.514,-.031,11.762];
          stem(tip,[s*1.847,0,10.27],.052,.118,bone,M.rock);
          line(tip,shank(.771),.536,.028,rim);
          stem([0,.079,12.166],shank(.814),.027,.017,iron,M.metal);
        }
        rod([0,.079,12.218],15.548,.053,.032,soot);
        stem([0,-.371,15.241],[0,.404,15.241],.093,.097,rim,M.metal);
        for(let j=0;j<3;j++)rod([0,.079,14.917+j*.268],15.032+j*.268,.082,.078,cream,M.cloth);
        vane(0,.08,15.45,'#8b4943');
      }else{
        // 防晒布挂在四个弯托上，两侧留流苏。太阳高时才扫到门叶顶，不压住时盘。
        for(const k of both){
          const wing=(t,v)=>[k*(.038+t*2.604),1.002-2.163*v,13.037+1.86*sin(t*PI)-2.324*t+.832*sin(v*PI)];
          for(const s of [0,1]){
            curve(t=>wing(t,s),9,.049,.044,cream,M.plank,5);
          }
          for(let j=0;j<6;j++){
            const jute=j%2?'#638e93':'#e9d8b1';
            ribbon((v,s)=>wing((j+s)/6,v),7,jute,M.cloth);
            const hem=(t,q)=>{
              const a=wing((j+t)/6,1);
              a[2]-=q*(.218+.398*sin(t*PI));a[1]-=.071*q;return a;
            };
            ribbon(hem,6,jute,M.cloth);
            ribbon((t,q)=>hem(t,.802+.198*q),6,cream);
          }
          for(const t of [0,1]){
            const pt=wing(t,0),z=pt[2];
            stem(wing(t,1),pt,.085,.083,beam,M.plank);
            if(t){
              strut([k*1.862,0,10.217],[k*2.657,0,z+.843],.109,.108,bark,oak);
              stem([k*1.894,.19,10.259],wing(t,.491),.113,.116,oak,M.plank);
            }else if(k===1)rod([0,.301,12.022],z+.797,.094,.068,oak,M.plank);
          }
          const post=wing(.474,.5);
          stem([1.696*k,.031,10.167],post,.084,.06,beam,M.plank);
        }
      }
      return;
    }
    // 林间没有瓦屋。由枝杈顺着受力方向托住时匣，叶片沿叶脉折成两个明暗面。
    if(['oak','banana','orchard'].includes(style)){
      const forest=style==='oak',fruit=style==='orchard',wet=style==='banana';
      const tint=wet?['#294f49','#3d6356','#537858','#64865a']:fall?['#995336','#b15c38','#be7937','#b68a42']:
        fruit?['#4f6a3b','#617c3e','#6c814d','#84a05a']:['#415b42','#566d41','#7a884b','#98a860'];
      function folio(a,b,c,d,colour){
        tri(a,b,c,colour,M.leaf);
        tri(a,c,d,paint(colour,.798),M.leaf);
      }
      function burst(A,r,c,j){
        const pt=(v,l,p)=>[A[0]+r*cos(v+j)*l,A[1]-p*r,A[2]+r*sin(v+j)*l*K];
        for(let s=0;s<5;s++){
          const a=s*T/5;
          tri(pt(a,0,.034),pt(a-.642,.817,.35),pt(a,.993,.739),c);
          tri(pt(a,0,.034),pt(a,.993,.739),pt(a+.642,.817,.35),s===2?paint(c,.873):c);
        }
        tri(pt(0,.264,.499),pt(2,.271,.402),pt(4,.317,.389),'#d0a063',M.flat);
      }
      function tuft(A,j,S,count){
        for(let s=0;s<count;s++){
          const dir=s*T/count+3.63*j,seed=H(j+1,s+7);
          const r=S*(.58+.512*seed),mid=snow?-.387:-.089;
          const leaf=(l,w,h)=>[A[0]+r*(l*cos(dir)-w*sin(dir)),A[1]+.737*r*l*cos(7.124*s-.477*j)+r*h,A[2]+r*K*(l*(sin(dir)+mid)+w*cos(dir))];
          folio(A,leaf(.364,.249,-.166),leaf(1,0,.172),leaf(.593,-.243,-.012),
            snow&&s%3?'#cbd9de':tint[(j+s)%4]);
        }
      }
      if(wet){
        for(const s of both){
          const knot=[s*1.692,.082,12.92+(s>0?1.081:0)];
          curve(t=>[knot[0]+s*.147*sin(t*PI),.082,10.241+(knot[2]-10.241)*t],5,.168,.112,bark,M.bark,6);
          stem([s*.542,.243,11.318],knot,.095,.061,beam,M.bark);
          for(let j=0;j<6;j++){
            const k=j>=3?s:-s,L=k===s?1.264:2.264,seed=H(k*7,j+33);
            const pos=(t,w,d=0)=>[
              knot[0]+k*L*t*(.523+.46*seed)-w*k*.139,
              knot[1]+((j%3)-1)*.749*t+w*.877+.108*sin(t*4),
              knot[2]+(1+j%3)*.496*t+1.69*sin(3.27*t)-t*t*(s===k?1.789:.43)+w*(k*1.719)-abs(w)*.578+d];
            const core=t=>pos(t,0);
            curve(core,4,.027,.015,'#93a263',M.bark,3);
            for(const f of both)for(let i=0;i<7;i++){
              const a=i/7,b=(i+1)/7;
              const w=t=>(.094+.274*sin(pow(t,.897)*3.263))*(1-t*.217)*f;
              const gap=H(j*113+i,s*f)>.637?.059:.003;
              const col=tint[(j+3+s+f)%4];
              Q(core(a),pos(a,w(a)),pos(b-gap,w(b)),core(b),paint(col,f>0?.911:1.048),M.leaf);
            }
          }
          const bow=t=>[knot[0]*(1-t),.083-.236*sin(t*PI),knot[2]+(14.427-knot[2])*t-.211*sin(t*PI)];
          curve(bow,4,.065,.043,'#4f5731',M.bark,4);
          for(let i=0;i<6;i++){
            tuft(bow(i/6),i,.691,6);
            if(i!==2&&i!==4)continue;
            const A=bow(i/6),B=[A[0]+s*.126,-.247,A[2]-1.159];
            stem(A,B,.032,.018,pine,M.bark,3);
            tuft(B,13,.227,5);
          }
          for(let j=0;j<2;j++){
            const out=t=>[knot[0]+s*t*(.674+j*.152),.025-j*.187*t,knot[2]+.936*sin(t*PI)-2.63*t*t];
            curve(out,6,.031,.017,'#596739',M.bark,3);
            for(let i=1;i<6;i++)tuft(out(i/6),j+i*2,.27,3);
          }
          for(let i=0;i<4;i++)burst([knot[0],knot[1]-.114,knot[2]-i*.41],.14,i%2?'#c96341':'#ca9359',i);
        }
        return;
      }
      if(fruit){
        // 果园用便于牵枝采果的低木花架。
        for(const s of both){
          const x=1.794*s;
          slab(x-.119,-.316,10.227,x+.108,.271,13.556,beam);
          for(const k of both){
            const y=k*.286;
            strut([x,y,10.475],[s*.736,y,13.012],.075,.083,oak,rub);
          }
          slab(x-.245,-.963,12.688,x+.232,1.01,12.972,oak);
          slab(-2.521,s*.678-.109,12.967,2.524,s*.678+.114,13.262,bark);
        }
        for(let j=0;j<=8;j++){
          const x=(j-4)*.571;
          slab(x-.085,-1.117,13.239,x+.099,1.041,13.561,beam);
          for(let k=0;k<3;k++)tuft([x,-.11+.483*k,13.518],j+4*k,k===0?.383:.478,6);
        }
      }
      for(const s of both){
        const climb=(t,f=0)=>{
          const peak=forest?(s>0?5.924:4.913):5.501;
          const x=fruit?1.798*cos(1.814*t):1.914*cos(t*(forest?1.956:1.687));
          const y=(fruit?-.52:-.119)+.173*sin(t*8.69+f*.629)-.164*f;
          return [s*(x+.116*sin(t*14.071+s)+f*.073),y,
            10.123+(fruit?3.68:peak)*sin(t*1.757)+.092*f-.226*sin(9.3*t+s)+(fruit?.312*t:0)];
        };
        if(!fruit){
          const B=climb(.742);
          const c=t=>[B[0]*(1-t)+.244*s*t,.147*t+B[1]*(1-t),B[2]+(12.189-B[2])*t-.487*sin(PI*t)];
          curve(c,5,.041,.028,bark,M.bark,4);
          for(let j=1;j<=5;j++)tuft(c(j/6),j+7,.321,4);
        }
        const r=forest?.211:fruit?.083:.092;
        curve(t=>climb(t),12,r,.043,bark,M.bark,6);
        if(!fruit)curve(t=>climb(t,.715),12,r*.38,.033,oak,M.bark,4);
        const N=forest?11:fruit?10:13;
        for(let j=1;j<=N;j++){
          const a=j/N,A=climb(a),t=H(j+3,s+16),falling=fruit||j%3===1;
          const twig=[A[0]+s*(.158+.453*t),A[1]-.244,A[2]+(falling?-.552:1.094)*(.564+.648*t)];
          if(fruit&&abs(twig[0])<.932)twig[2]=max(13.514,twig[2]);
          stem(A,twig,.046,.024,beam,M.bark,4);
          tuft(twig,j*3+(s+3),forest?.552:fruit?.454:.385,7);
          tuft(A,j,.397,4);
          if(fruit&&!spring&&!snow&&j%3!==0){
            const p=[twig[0],twig[1]-.038,twig[2]-.168];
            bead(p,.128,fall?(j%2?'#b14b39':'#b97b3e'):'#a8a34e',M.flat,5);
          }else if(spring&&!snow){
            burst(twig,.136,'#eac7c2',j);
          }
        }
      }
      return;
    }
    // 学院能看到仪器的赤道环和偏转轴。时盘在前，转环在后，任何角度都不切进钟壳。
    if(style==='orbit'){
      const center=[0,0,13.837],R=1.514;
      function track(i,r,d,tip,zoom=1){
        const yaw=i*T,x=r*sin(yaw),z=r*cos(yaw);
        return [x*cos(tip)-z*sin(tip)*zoom,d-(x*sin(tip)+z*cos(tip)*zoom)*.292,
          center[2]+K*(x*sin(tip)+z*cos(tip)*zoom)];
      }
      for(const [r,angle,fat,scale,col] of [[R,0,.078,1,iron],[1.328,.533,.046,.811,spoke],[1.847,-.695,.062,.392,jade]]){
        const curveAt=i=>track(i,r,.078,angle,scale);
        for(let j=0;j<36;j++){
          const at=(q,y,k)=>track((j+q)/36,r+fat*k,.078+y*fat,angle,scale);
          for(const t of both){
            Q(at(0,t,-1),at(1,t,-1),at(1,t,1),at(0,t,1),j%3===0?spoke:col,M.metal);
            Q(at(0,-1,t),at(0,1,t),at(1,1,t),at(1,-1,t),col,M.metal);
          }
        }
        if(angle===0)for(let i=0;i<12;i++){
          const p=curveAt(i/12);
          stem(p,track(i/12,r-.184,.078,angle),.022,.021,rim,M.metal,4);
        }
      }
      const axis=i=>track(i,1.897,.078,-.695,1);
      stem(axis(0),axis(.5),.028,.027,spoke,M.metal);
      for(const o of [0,.5])bead(axis(o),.082,cream);
      bead([0,.078,13.837],.235,spoke);
      for(const s of both){
        stem([s*1.91,0,10.225],track(s*.361,R,.078,0),.128,.089,iron,M.metal,6);
        stem([s*1.566,.118,10.229],track(s*.35,1.328,.078,.533,.811),.026,.021,iron,M.metal,4);
        const x=2.078*s;
        rod([x,0,10.26],11.807,.132,.054,iron);
        bead([x,0,11.818],.113,rim);
        stem([x,0,11.815],track(.25*s,R,.078,0),.023,.02,rim,M.metal,4);
      }
      return;
    }
    // 苗圃承接育苗房的细铁肋玻璃顶。半扇叶窗让人隔着门读出花房的方向。
    if(style==='bud'){
      const span=2.51,z=10.434,tone=['#70918a','#9cb3aa','#789d9a','#8da9a4'];
      const shape=(s,t,f,d=0)=>[s*span*cos(t*PI*.5),f*(.929+.241*t),
        z+5.283*sin(t*PI*.5)+.783*pow(t,6)+d];
      for(const s of both){
        const x=s*1.797;
        for(const k of both){
          const f=.31*k;
          strut([x,f,10.306],[x,f,13.887],.084,.092,pine,rim);
          strut([x,f,11.83],[s*2.039,f,13.265],.059,.052,pine);
          strut([s*.577,f,10.696],[x,f,11.671],.059,.051,iron,rim);
        }
        strut([s*1.83,0,10.456],[s*2.573,0,10.343],.104,.518,pine);
        for(let i=0;i<8;i++){
          const a=i/8,b=(i+1)/8;
          for(let j=0;j<6;j++){
            const l=j/3-1,r=(j+1)/3-1,c=snow&&i>5?'#c9d5d6':tone[(i+3*j)%4];
            Q(shape(s,a,l),shape(s,a,r),shape(s,b,r),shape(s,b,l),c,snow&&i>5?M.snow:M.glass);
          }
          for(const f of both){
            const e=(q,k)=>{const A=shape(s,q,f);A[0]-=s*k*.116*cos(q*PI*.5);A[2]-=k*.296*sin(q*PI*.5);return A;};
            Q(e(a,0),e(a,1),e(b,1),e(b,0),pine,M.metal);
          }
          if(i%2===1)stem(shape(s,a,-1),shape(s,a,1),.023,.026,jade,M.metal,4);
        }
        for(let j=0;j<4;j++)curve(t=>shape(s,t,j*2/3-1),8,.047,.033,j===0?pine:jade,M.metal,4);
        // 枝形窗棂开在檐口以下，立柱及转动件都能从后面检修。
        for(const f of both){
          const y=f*.303;
          const leaf=(t,k)=>[s*(.219+1.764*t+.264*k*sin(PI*t)),y,12.188+1.274*t+1.246*k*sin(PI*t)];
          for(const k of both)curve(t=>leaf(t,k),6,.037,.029,pine,M.metal,4);
          for(let j=0;j<6;j++){
            Q(leaf(j/6,1),leaf(j/6,-1),leaf((j+1)/6,-1),leaf((j+1)/6,1),tone[j%3],M.glass);
          }
        }
      }
      stem([0,-1.24,16.463],[0,1.24,16.463],.068,.066,rim,M.metal);
      rod([0,0,16.399],17.118,.107,.076,rim);
      bead([0,0,17.231],.132,spoke);
      for(const s of both){
        const p=(t,k)=>[s*(.39*t+k*.136*sin(t*PI)),0,17.212-.104*sin(t*PI)+.931*t-.254*k*sin(t*PI)];
        ribbon((t,k)=>p(t,k?1:-1),6,pine,M.metal);
      }
      return;
    }
    // 港镇的钟阁沿腰檐排雨，烘豆屋沿用焙房的砖帽和风百叶。两种屋面朝两侧泄水。
    if(style==='cupola'||style==='vent'){
      const kiln=style==='vent',roof=kiln?['#a46449','#944f3a','#b77250','#a15c42']:['#3c6869','#487874','#4c787a','#638889'];
      const profile=kiln?[[0,13.84],[.642,13.823],[1.437,12.797],[2.128,11.474],[2.67,11.117]]:
        [[0,13.786],[.688,13.786],[1.356,13.053],[1.815,11.931],[2.701,11.537]];
      for(const s of both){
        const x=1.763*s;
        slab(x-.133,-.431,10.227,x+.132,.422,11.839,beam);
        slab(x-.196,-.836,11.438,x+.229,.798,11.739,bark);
        for(const k of both)strut([x,k*.325,10.246],[s*.38,k*.325,13.564],.082,.061,oak,beam);
        for(let j=1;j<profile.length;j++){
          const [x,z]=profile[j-1],[X,Z]=profile[j];
          const path=(t,q,d=0)=>[s*(x+(X-x)*t),.987*q,z+(Z-z)*t+d];
          Q(path(0,1,-.199),path(1,1,-.199),path(1,-1,-.199),path(0,-1,-.199),bark);
          for(const y of both){
            Q(path(0,y,-.199),path(1,y,-.199),path(1,y,.094),path(0,y,.094),roof[1],M.tile);
            if(y===-1)Q(path(0,y*1.011,-.158),path(1,y*1.011,-.158),path(1,y*1.011,-.089),path(0,y*1.011,-.089),rim,M.metal);
          }
          for(let i=0;i<8;i++){
            const u=-1+i*.25,v=u+.25;
            const c=snow&&j<4?'#c8d8dd':roof[(i+j*3)%4];
            Q(path(0,u,.055),path(1,u,.146),path(1,v,.146),path(0,v,.055),c,snow&&j<4?M.snow:M.tile);
            Q(path(1,u,.146),path(1,u,-.201),path(1,v,-.201),path(1,v,.146),roof[0],M.tile);
          }
        }
      }
      slab(-.713,-.576,13.386,.719,.568,13.667,oak);
      for(const y of [-.34,.31]){
        strut([0,y,12.346],[0,y,13.568],.069,.043,bark,rim);
        for(const f of both)strut([f*.272,y,12.063],[f*.952,y,12.584],.047,.051,bark,rim);
      }
      const belly=(r,z,n)=>{
        const edge=j=>[r*cos(T*j/n),r*sin(T*j/n),z];
        for(let i=0;i<n;i++)tri([0,0,z],edge(i),edge(i+1),bark);
      };
      const shape=(x,z,Z,r,R,c,n=10)=>rod([x,0,z],Z,r,R,c,M.tile,n);
      if(kiln){
        slab(-.586,-.497,13.825,.581,.509,15.337,'#8b5240',M.rock);
        for(let i=0;i<3;i++){
          for(const s of both)slab(-.417,.52*s,14.009+i*.401,.418,.656*s,14.29+i*.401,i%2?oak:bark);
        }
        belly(.963,15.216,14);
        belly(1.111,15.517,14);
        shape(0,15.216,15.536,.963,.997,roof[0],8);
        shape(0,15.517,16.581,1.111,.469,snow?'#d8e1e1':roof[1],8);
        shape(0,16.456,16.858,.55,.225,soot,8);
        vane(0,0,16.756,'#894638');
      }else{
        for(const s of both)for(const f of both){
          slab(s*.56-.094,f*.388-.103,13.741,s*.56+.094,f*.388+.105,15.596,iron,M.metal);
        }
        belly(.946,15.522,20);
        bell([0,.049,15.706],1.613,.389);
        const a=[[15.522,.946],[15.728,.897],[16.031,.664],[16.585,.616],[17.019,.397],[17.578,.107]];
        for(let i=0;i<a.length-1;i++){
          const [z,r]=a[i],[Z,R]=a[i+1];
          shape(0,z,Z,r,R,snow&&i===1?'#c6d4d8':roof[i%4],12);
        }
        bead([0,0,17.611],.114,spoke);
        rod([0,0,17.581],18.326,.054,.013,iron);
      }
    }
  }
  PP.GATECRAFT={roofs:gateRoofs,timber,build:gateCrown};
  (PP.geometryModules||={}).gateCrown3d=gateCrown3d;
})();
