// 崖顶聚落。高度单位和地面格长不同，木件的宽、高各自沿真实截面取值。
(function loadHighFrame(){
  'use strict';
  const P=window.PP,G=P.g3,M=G.MAT;
  const {sin,cos,hypot,PI}=Math,TAU=2*PI;
  const tar='#483b36',oak='#705344',grain='#967154',cut='#b68f67',iron='#435456',copper='#b38259';
  const salt=i=>{const t=sin(i*57.127+19.311)*31753.151;return t-Math.floor(t);};
  const tint=(col,k)=>(typeof col==='string'?G.hex(col):col).map(v=>v*k);
  function beam(m,a,b,w,h,t=oak,mt=M.plank){
    const dx=b[0]-a[0],dy=b[1]-a[1],len=hypot(dx,dy);
    if(len<1e-5)return;
    const end=p=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>
      [p[0]-dy*w*u/len,p[1]+dx*w*u/len,p[2]+v*h]);
    const A=end(a),B=end(b);
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      m.quad(A[i],A[j],B[j],B[i],t,mt);
    }
    m.quad(...A.reverse(),t,mt);m.quad(...B,t,mt);
  }
  // 观鸟露台四只原柱不挪位。每根柱子同时托住纵横两道枋，蒸汽间的悬臂向西枋传力。
  function posts(r){
    const [x,y,R]=r.c,L=(R-.6)/Math.SQRT2;
    return [[x+L,y+L],[x-L,y+L],[x-L,y-L],[x+L,y-L]];
  }
  function rail(r){
    const [x,y,R]=r.c,gate=(r.deg+180)*PI/180;
    // 门对出的柱子在靠右一侧，给从环廊进来的步道多放半个肩宽。
    const count=18,a=gate+.477,step=(TAU-.844)/count;
    const at=(k,d=0)=>[x+(R-.076+d)*cos(a+step*k),y+(R-.076+d)*sin(a+step*k)];
    return {count,gate,at};
  }
  function obstacles(r,upper){
    const out=[],{count,at}=rail(r);
    if(upper?.stilts)for(const p of posts(upper))out.push([r.lv+1,'c',...p,.359]);
    for(let i=0;i<=count*4;i++)out.push([r.lv+1,'c',...at(i*.25),.139]);
    return out;
  }
  function terrace(m,r,z){
    const [x,y,R]=r.c,{count,gate,at}=rail(r);
    const w=R+.391,dir=gate+.076,along=cos(dir),across=sin(dir);
    const board=(s,t,h=0)=>[x+along*s-across*t,y+along*t+across*s,z+h];
    // 旧夹屋的石灰找平层只在板缝里露出。两岸来料长短不同，同一道拼缝不穿越整面。
    m.cyl(x,y,z-.408,z-.051,w+.007,w+.015,tar,M.plank,27,true,'#503d30');
    const n=27,span=t=>Math.sqrt(Math.max(0,w*w-t*t));
    for(let k=0;k<n;k++){
      const t=w*(2*k/n-1)+.005,u=w*(2*(k+1)/n-1)-.005;
      const L=span(t),D=span(u),middle=.07+salt(k+52)*.276;
      const cuts=L>3.55&&D>3.55?[[-L,-D],[w*(middle-.539),w*(middle-.539)],[w*(middle+.114),w*(middle+.114)],[L,D]]:[[-L,-D],[L,D]];
      for(let j=1;j<cuts.length;j++){
        const col=tint('#ac845e',.899+.1*salt(k+2*j)+.104*salt(k+50));
        const [l,b]=cuts[j-1],[r,h]=cuts[j];
        const A=board(l+.006,t),B=board(r-.006,t),C=board(h-.006,u),D0=board(b+.006,u);
        m.quad(A,B,C,D0,col,M.plank);
        m.quad(A,B,[B[0],B[1],z-.06],[A[0],A[1],z-.06],oak,M.plank);
        const mid=(u+t)*.5;
        for(const p of [(l+b)/2+.101,(r+h)/2-.101]){
          if(Math.abs(p)>w-.28)continue;
          m.quad(board(p-.025,mid,.009),board(p,mid-.026,.009),board(p+.025,mid,.009),board(p,mid+.026,.009),iron,M.metal);
        }
      }
    }
    const pt=(i,h,d=0)=>[...at(i,d),z+h];
    for(let i=0;i<=count;i++){
      const [u,v]=at(i),end=i===0||i===count,w=end?.137:.084;
      m.box(u-w,v-w,z-.098,u+w,v+w,z+3.21,oak,M.plank);
      m.box(u-w-.011,v-w-.011,z+.074,u+w+.011,v+w+.011,z+.356,iron,M.metal);
      if(end)m.cyl(u,v,z+3.031,z+3.412,.2,.143,grain,M.plank,6,true,cut);
      if(i===count)break;
      // 脚边留孔排水，手边的栏杆用整木向两端收圆，磨光处偏浅。
      for(const [s,h,b,c] of [[.266,.151,.061,tar],[1.322,.089,.041,oak],[3.047,.136,.082,oak],[3.201,.069,.093,grain]]){
        beam(m,pt(i,s),pt(i+1,s),b,h,c);
      }
      if(i%3===1){
        beam(m,pt(i+.035,.356),pt(i+.958,1.336),.037,.092,'#785942');
        beam(m,pt(i+.925,1.295),pt(i+.986,1.282),.064,.119,copper,M.metal);
      }
    }
  }
  function archedKnee(m,A,B,z){
    const dx=B[0]-A[0],dy=B[1]-A[1],l=hypot(dx,dy),ux=dx/l,uy=dy/l;
    // 雕成内凹的整块曲木。最低榫头在地面以上九格，下面能够正常通过。
    const at=(s,h,t=0)=>[A[0]+s*ux-t*uy,A[1]+s*uy+t*ux,z+h];
    const path=[[.135,9.038,.86],[.371,9.41,.893],[.652,10.158,.871],[.98,10.856,.85],
                [1.434,11.548,.776],[2.01,12.064,.745],[2.559,12.425,.687],[2.84,12.857,.515]];
    const profile=([s,h,H])=>[[-.156,0],[.156,0],[.176,.15],[.176,.851],[.141,1],[-.141,1],[-.176,.851],[-.176,.15]]
      .map(([w,t])=>at(s,h+H*t,w));
    const col=[tar,grain,oak,grain,cut,grain,oak,grain];
    let q=profile(path[0]);
    for(let i=1;i<path.length;i++){
      const p=profile(path[i]);
      for(let k=0;k<q.length;k++){
        const j=(k+1)%q.length;m.quad(q[k],q[j],p[j],p[k],col[k],M.plank);
      }
      if(i===1||i===path.length-1){
        const end=i===1?q.slice().reverse():p;
        for(let k=1;k<end.length-1;k++)m.tri(end[0],end[k],end[k+1],tar,M.plank);
      }
      q=p;
    }
    for(const [s,h] of [[.419,9.947],[2.477,12.713]]){
      m.stem(at(s,h,-.203),at(s,h,.203),.058,.058,copper,M.metal,5);
    }
  }
  function loggia(m,F,r){
    const z=F.Z[r.lv-1],top=F.Z[r.lv],frame=posts(r);
    for(let i=0;i<4;i++){
      const A=frame[i],B=frame[(i+1)%4],[x,y]=A;
      // 石础逐层向内收，最宽处仍小于原木柱加一圈金属箍的脚印余量。
      const collar=(lo,hi,s,t,c,mt=M.stone)=>m.cyl(x,y,z+lo,z+hi,s,t,c,mt,7);
      collar(-.027,.264,.373,.374,'#7e8077');
      collar(.261,.465,.376,.329,'#b2aa92');
      collar(.45,1.05,.314,.307,i===1?'#908f82':'#9b9885');
      collar(1.021,1.176,.337,.291,'#bcb499');
      collar(1.168,1.388,.291,.287,iron,M.metal);
      collar(1.367,1.444,.291,.289,copper,M.metal);
      collar(8.781,9.11,.293,.291,iron,M.metal);
      collar(9.102,9.192,.294,.292,copper,M.metal);
      collar(9.84,10.123,.289,.291,iron,M.metal);
      collar(10.104,10.19,.293,.285,copper,M.metal);
      // 与直柱同木的加厚榫头。木纹只在帽脚之间露出。
      const start=(i*11+1)*.237;
      for(let k=0;k<8;k++){
        const p=(t,h,R)=>[x+cos(start+t*PI/4)*R,y+sin(start+t*PI/4)*R,z+h];
        m.quad(p(k,1.41,.278),p(k+1,1.41,.278),p(k+1,8.82,.267),p(k,8.82,.267),
          ['#705343','#674b40','#714f40','#795948'][k%4],M.plank);
      }
      const dx=B[0]-A[0],dy=B[1]-A[1],span=hypot(dx,dy);
      const edge=(s,h,w=0)=>[x+(dx*s+dy*w)/span,y+(dy*s-dx*w)/span,z+h];
      for(const [h,width,height,color,ext] of [[13.474,.211,.532,oak,.328],[13.138,.235,.061,grain,.339],
           [12.944,.227,.084,tar,.39],[13.891,.252,.122,grain,.342]]){
        beam(m,edge(-ext,h),edge(span+ext,h),width,height,color);
      }
      // 板底木梁同时托在相对两道大枋上。两头渐短，避免穿出圆形檐线。
      const R=r.c[2],D=span/2;
      for(const t of [-1.75,0,1.75]){
        const run=Math.sqrt((R+.136)**2-t*t);
        beam(m,edge(D+t,13.73,.018),edge(D+t,13.73,run-D),.133,.319,oak);
        beam(m,edge(D+t,13.47,.071),edge(D+t,13.47,run-D+.034),.139,.065,grain);
      }
      archedKnee(m,A,B,z);archedKnee(m,B,A,z);
      if(i<2)for(const s of [0,1.75,-1.75])beam(m,edge(D+s,13.738,-span),edge(D+s,13.738),.136,.31,tar);
    }
    const annex=F.ROOMS.find(q=>q.hut&&q.parent===r.id);
    if(!annex)return;
    const [a,b,,d]=annex.r,R=r.c[2],center=(b+d)/2;
    for(const v of [b+.287,d-.287]){
      const u=a+.5-R+Math.sqrt((R+.294)**2-(v-center)**2),heel=F.toW(annex,u,v);
      const tie=[frame[1][0],Math.max(frame[2][1],Math.min(frame[1][1],heel[1]))];
      beam(m,[...tie,top-1.72],[...heel,top-4.07],.143,.317,oak);
      beam(m,[...tie,top-1.97],[...heel,top-4.32],.151,.072,grain);
    }
  }
  // p(s,d,h) 是沿真实一段墙面的位置、离墙距离和标高。拐角沿两端的同一条
  // 半径或屋角斜接，不以一个平面圆筒覆盖全部木构，更不把支脚穿进泉水。
  function bead(m,p,profile,lo=0,hi=1){
    for(let j=0;j<profile.length-1;j++){
      const [d,z,c,mat=M.plank]=profile[j],[e,h]=profile[j+1];
      m.quad(p(lo,d,z),p(hi,d,z),p(hi,e,h),p(lo,e,h),c,mat);
    }
  }
  function footing(m,p,i,wet){
    const v=salt(i+45),height=.052+.032*v;
    // 旧基石在檐下留有原色。临水的脚石更暗，少量碱花顺上沿分布。
    const c=wet?'#777e77':'#908b7c',k=salt(i+105),split=.254+k*.445;
    for(const [a,b,h] of [[0,split,v],[split,1,k]]){
      const face=tint(c,.91+h*.186),l=.086+.031*h;
      bead(m,p,[
        [-.029,-.342,face,M.stone],[l,-.34,tint(face,.781),M.stone],
        [l,-.045,face,M.stone],[l,height,tint(face,1.283),M.stone],
        [.062,height+.089,'#a69b87',M.stone],[-.006,height+.089]
      ],a+.008,b-.008);
      for(const t of [a+.008,b-.008])m.quad(p(t,-.021,-.314),p(t,l,-.314),p(t,l,height),p(t,-.021,height),'#6e6b60',M.stone);
      if(h>.796||wet&&h<.48){
        const w=wet?'#626b59':'#867e6e';
        m.tri(p(a+.011,l+.008,-.153),p(a+(b-a)*.771,l+.009,-.137),p(a+.098,l+.01,.044*h),w,M.stone);
      }
    }
  }
  // 起居室顶和卧室地面间的短夹层按承梁间距留通风口。檐口挡雨，保留背光的风缝。
  function loft(m,p,i,bottom,z,o){
    const wood=i%2?oak:'#684d40',hue=salt(206+i);
    bead(m,p,[[.013,bottom-.098,tar],[.105,bottom-.048,wood],
      [.114,bottom+.361,grain],[.055,bottom+.489,cut],[.002,bottom+.489]]);
    bead(m,p,[[.021,z-1.525,tar],[.174,z-1.526,oak],
      [.192,z-1.223,grain],[.187,z-1.167]]);
    const lo=bottom+.295,hi=z-1.369;
    // 横墙下的承重木和落在肩头的斜撑。竖杆截面缺得太多时不在后面加窗。
    const riser=(s,v,w,c)=>m.quad(p(s,w,lo-.016),p(s+v,w,lo-.016),p(s+v,w,hi+.075),p(s,w,hi+.075),c,M.plank);
    riser(-.034,.107,.176,wood);riser(-.03,.016,.181,grain);
    for(const s of [-.034,.073])m.quad(p(s,.009,lo),p(s,.176,lo),p(s,.176,hi+.05),p(s,.009,hi+.05),wood,M.plank);
    if(hue<.277){
      const left=i%3===1;
      beam(m,p(.061,.078,left?lo:hi),p(.967,.078,left?hi:lo),.055,.153,wood);
    }else{
      const l=.157+hue*.129,r=.94-.166*hue;
      bead(m,p,[[.038,lo,'#3e3731'],[.038,hi+.084]],l,r);
      riser(l-.061,.075,.099,wood);riser(r-.01,.061,.102,wood);
      for(let k=0;k<5;k++){
        const H=(hi-lo)/5,h=lo+k*H,depth=.133+.009*salt(i*7+k);
        bead(m,p,[[.049,h-.011,tar],[depth,h-.027,grain],[depth,h+.057,tint(oak,.92+salt(i+k)*.225)],
          [.053,h+H*.69]],l+.009,r-.009);
      }
    }
    // 钉在墙枋上的一列雨板。近看有厚度，远看读作连续的深檐线。
    const slate=['#576878','#476170','#616b72','#5b696d'];
    bead(m,p,[[.054,z-1.356,tar],[.397,z-1.706,oak],[.416,z-1.562]]);
    for(let j=0;j<4;j++){
      const k=salt(i*4+j),e=.431+k*.026,h=z-1.521-k*.094;
      bead(m,p,[[.065,z-1.177,tar],[e,h-.104,iron,M.metal],[e,h,o.snow?'#e0e6df':slate[Math.floor(k*4)],o.snow?M.snow:M.tile],
        [.033,z-1.013]],j*.25+.004,(j+1)*.25-.004);
    }
  }
  function bearing(m,p,i,z,wet){
    const c=wet?'#625047':'#6f5346';
    // 深色圈梁接住楼板的切口，外缘小退台让水滴离墙。灯下只给磨亮的棱一丝暖色。
    bead(m,p,[[-.041,z-.997,tar],[.069,z-1.054,c],[.087,z-.789,tar],
      [.132,z-.728,c],[.132,z-.265,grain],[.15,z-.191,iron,M.metal],
      [.147,z-.158,wet?'#657375':'#997b60',M.metal],[.061,z-.037,tar],[-.008,z-.037]]);
    if(i%3===2)return;
    const foot=[[.128,z-.221],[.171,z-.238],[.171,z-.795],[.088,z-.992],[.062,z-.964]];
    for(const s of [.43,.579]){
      const q=foot.map(([d,h])=>p(s,d,h));
      for(let n=1;n<q.length-1;n++)m.tri(q[0],q[n],q[n+1],tar,M.plank);
    }
    bead(m,p,foot.map(([d,h],j)=>[d,h,j===1?oak:j===0?cut:grain]),.43,.579);
    m.quad(p(.465,.177,z-.452),p(.507,.177,z-.566),p(.548,.177,z-.451),p(.507,.177,z-.33),copper,M.metal);
  }
  function tower(m,F,r,o){
    const [x,y,R]=r.c,{n,step,cells}=F.wallProfile(r),z=F.Z[r.lv];
    const lower=F.ROOMS.find(q=>q.c&&q.lv+1===r.lv&&hypot(q.c[0]-x,q.c[1]-y)<.5);
    const bottom=lower?F.Z[lower.lv]+F.roomH(lower):z;
    const wet=r.stilts||r.id==='laundry'||r.id==='store';
    const adjacent=F.ROOMS.filter(q=>q!==r&&q!==lower&&q.lv>=Math.max(1,r.lv-1)&&q.lv<=r.lv&&!q.noShell);
    for(let i=0;i<n;i++){
      // 一层的旧基石露出地面，门楣下面要断开。高层承重圈位于板底，仍然连续。
      if(r.lv===1&&cells[i].door)continue;
      const a=step*i,b=a+step,ca=cos(a),sa=sin(a),dx=cos(b)-ca,dy=sin(b)-sa;
      const p=(s,d,h)=>[x+(R+.25+d)*(ca+s*dx),y+(R+.25+d)*(sa+s*dy),h];
      // 侧屋往往只吃掉半个墙格。把木枋截在两墙真正相交处，不能空下一整块。
      const covered=s=>{
        const [u,v]=p(s,.151,z);
        return adjacent.some(q=>F.inRoom(q,u,v,-.228));
      };
      const clip=(lo,hi)=>{
        for(let k=0;k<8;k++){
          const s=(lo+hi)*.5;
          if(covered(s))lo=s;else hi=s;
        }
        return lo;
      };
      const left=covered(0),right=covered(1);
      if(left&&right)continue;
      const lo=left?clip(0,1):0,hi=right?clip(1,0):1;
      if(hi-lo<.118)continue;
      const q=(s,d,h)=>p(lo+s*(hi-lo),d,h);
      if(r.lv===1)footing(m,q,i+r.id.length*41,wet);
      else{
        if(z-bottom>3&&lower)loft(m,q,i,bottom,z,o);
        bearing(m,q,hi-lo>.567?i:2,z,wet);
      }
    }
  }
  function wing(m,F,r){
    const [a,b,c,d]=r.r,world=(u,v,h)=>[...F.toW(r,u,v),h];
    const wet=r.id==='hut11';
    for(const [p,n] of [
      [(s,t,h)=>world(c+.25+t,b-.25-t+(d-b+.5+2*t)*s,h),4],
      [(s,t,h)=>world(a+.27+(c-a-.02+t)*s,b-.25-t,h),3],
      [(s,t,h)=>world(c+.25+t-(c-a-.02+t)*s,d+.25+t,h),3]
    ])for(let i=0;i<n;i++){
      const at=(s,t,h)=>p((s+i)/n,t,h);
      footing(m,at,i*17+n,wet);
    }
  }
  // 圆廊的路面与地图共用半径。外伸的椽和栏外苗槽就着能晒到太阳的栏跨安置，
  // 让支柱退到真实栏脚上，不在玩家可以站立的木板中间添障碍。
  function gallery(m,lv,o){
    const F=P.FORT,base=F.Z[lv],R=F.galleryPlan(lv).edge,angle=PI/24;
    const snow=o.snow,ice='#ced5cf';
    const at=(i,y,h)=>[24+y*cos(angle*i),24+y*sin(angle*i),base+h];
    // 屋架是两根并列挑梁，承屋脊和垂花檐。山面高低不同以顺应海风。
    function shelter(first,last,clay){
      const near=F.RAMPS[0].edge+.076,far=R-.15,A=near-.487,B=far+.857;
      const crest=near+(far-near)*(clay?.52:.28),L=first-.316,H=last+.316;
      const lift=i=>.325*Math.pow((i-(first+last)*.5)*2/(last-first),2);
      const pitch=(y,i)=>10.056+lift(i)+(clay?2.571:1.458)*
        (1-Math.abs(y-crest)/(y<crest?crest-A:B-crest))-.174*(y-crest);
      const sky=(i,y,d=0)=>at(i,y,pitch(y,i)+d);
      for(const i of [first,last]){
        for(const y of [near,far]){
          const [x,v]=at(i,y,0);
          const droop=(clay?.159:.316)*sin(PI*(y-crest)/((y<crest?A:B)-crest));
          m.cyl(x,v,base-.345,base+pitch(y,i)-droop-.231,.121,.112,oak,M.plank,8);
          m.cyl(x,v,base-.064,base+1.108,.151,.146,tar,M.plank,7);
          m.cyl(x,v,base+.944,base+1.091,.162,.16,copper,M.metal,7);
          m.cyl(x,v,base+9.097,base+9.952,.114,.214,tar,M.plank,7);
          const s=i===first?1:-1;
          beam(m,at(i,y,8.718),sky(i+s*.778,y,-.403),.069,.117,oak);
          beam(m,at(i,y,8.766),at(i,y+(y===near?.69:-.69),9.986),.063,.12,grain);
        }
        beam(m,at(i,A+.173,9.918),at(i,B-.24,9.918),.109,.182,tar);
        // 檐椽顺着垂落的篷布走，留出布面横向下垂的余量。俯看时椽条不能穿到布顶。
        for(const y of [A,B]){
          const q=t=>sky(i,crest+t*(y-crest),-(clay?.35:.431)-(clay?.159:.316)*sin(PI*t));
          for(let j=0;j<4;j++)beam(m,q(j*.25),q((j+1)*.25),.116,.188,grain);
        }
        const [x,y]=at(i,crest,0);
        m.cyl(x,y,base+9.917,base+pitch(crest,i),.092,.11,oak,M.plank,7);
      }
      const sections=last-first+1,span=(H-L)/sections;
      for(let i=0;i<sections;i++){
        const a=L+i*span,b=a+span;
        for(const y of [near,far,crest]){
          const depth=(clay?.483:.572)+(clay?.159:.316)*sin(PI*(y-crest)/((y<crest?A:B)-crest));
          beam(m,sky(a,y,-depth),sky(b,y,-depth),.089,.231,oak);
        }
        for(const y of [A,B]){
          const shade=clay?'#824d3f':'#3f6566';
          beam(m,sky(a,y,-.151),sky(b,y,-.151),.084,.142,tar);
          beam(m,sky(a,y,.038),sky(b,y,.038),.034,.051,copper,M.metal);
          const point=(s,t,h=0)=>{
            const x=a+s*(b-a),Y=crest+t*(y-crest);
            return sky(x,Y,h-(clay?.159:.316)*sin(t*PI)-(clay?0:.127)*sin(PI*s));
          };
          const rows=clay?5:4;
          for(let j=0;j<rows;j++){
            const at=j/rows,to=(j+1)/rows;
            for(let k=0;k<3;k++){
              const x=k/3,q=(k+1)/3;
              const color=tint(shade,(clay?.91+.263*salt(181*i+j*7+k):1.14+.067*salt(341*i+j)));
              const h=clay?.043:0,deep=clay?-.087:-.042;
              m.quad(point(x,at,deep),point(q,at,deep),point(q,to,deep),point(x,to,deep),clay?oak:'#6e847a',clay?M.plank:M.cloth);
              m.quad(point(x,at),point(q,at),point(q,to,h),point(x,to,h),snow?ice:color,snow?M.snow:clay?M.tile:M.cloth);
              if(clay)m.quad(point(x,to),point(x,to,h),point(q,to,h),point(q,to),tar,M.flat);
              if(j===rows-1&&!clay){
                const down=x=>point(x,1,-.438-.018*salt(i)-.153*sin(PI*x));
                m.quad(point(x,1),point(q,1),down(q),down(x),shade,M.cloth);
                m.quad(down(x),down(q),point(q,1,-.306),point(x,1,-.306),'#c2a675',M.cloth);
              }
            }
          }
        }
        m.stem(sky(a,crest,.026),sky(b,crest,.026),.113,.112,snow?ice:clay?'#995943':'#6d5241',snow?M.snow:M.tile,7);
      }
      // 把左右山花端面收住。端椽追随坡度，避免直梁从弧面穿出来。
      for(const i of [L,H])for(const y of [A,B]){
        const q=s=>sky(i,crest+s*(y-crest),-.105-(clay?.159:.316)*sin(s*PI));
        for(let j=0;j<4;j++)beam(m,q(j*.25),q((j+1)*.25),.063,.154,oak);
      }
    }
    if(lv===3){shelter(14,18,true);shelter(38,41,false);}
    const runs=lv===1?[[15,16]]:lv===2?[[16,18],[33,35],[39,42],[46,48]]:[[8,10],[16,18],[34,36],[41,43]];
    for(const [a,b] of runs){
      // 槽脚钩在中横档上，槽外角与栏下桁架斜拉，不在路中间放整排花盆。
      const w=R-.125;
      const low=lv===1?1.574:1.842,sense=(13*a+lv*173);
      for(let i=a;i<b;i++){
        const mark=(s,y,h)=>at(i+s,w+y,low+h);
        beam(m,mark(0,.427,.087),mark(1,.427,.087),.393,.342,oak);
        beam(m,mark(0,.427,.455),mark(1,.427,.455),.424,.092,grain);
        beam(m,mark(0,.423,.563),mark(1,.423,.563),.337,.031,snow?ice:'#4a3a2e',snow?M.snow:M.flat);
        for(const s of i===b-1?[0,1]:[0]){
          beam(m,mark(s,-.01,.282),mark(s,.902,.282),.056,.118,iron,M.metal);
          beam(m,mark(s,-.08,-low-.288),mark(s,.731,-.231),.065,.112,tar);
          const [x,y,z]=mark(s,.835,-.333);
          m.cyl(x,y,z,z+.873,.058,.059,iron,M.metal,5);
        }
        for(let k=0;k<3;k++){
          const sd=sense+i*7+k,t=(k+.5)/3,g=mark(t,.432,.565);
          hanging(m,g,(i+t)*angle,sd,o,k===1?.748:.531,k===1||i===a&&k===0);
        }
      }
    }
  }
  // 叶柄共用弯茎的节点。面向天空的一条脊较浅，叶侧下卷，沿垂枝逐渐缩小。
  function hanging(m,g,a,seed,o,size,long,tower=false){
    const c=cos(a),s=sin(a),point=(x,y,z)=>[g[0]+x*c-y*s,g[1]+x*s+y*c,g[2]+z];
    const pale=o.snow,fall=o.season==='autumn';
    const greens=pale?['#556f69','#73877b','#a1afa5']:fall?['#61513c','#a16849','#c99855']:['#365f51','#577d53','#9aab68'];
    const v=salt(seed),side=seed%2?-1:1;
    let prev=g,neck=null;
    const len=long?(pale?4:7+Math.floor(2.75*v)):(v>.53?4:3);
    const n=(x,y,z)=>{const L=hypot(x,y,z);return [x/L,y/L,z/L];};
    for(let i=0;i<len;i++){
      const q=seed+.713*i,deep=size*(.257+.263*v);
      const y=side*(.121*sin(.921*q)+i*.018)*(tower&&i<2?.38:1);
      const lead=(tower?.596:.672)+.05*i+.083*sin(q);
      const p=i===0?point(.057,y*.3,.493*size):point(lead,y,deep+1.254*size-(i-1)*(.479+.217*v));
      const w=size*(1-i/len*.465);
      // 前后节共用同一个截面的三个点。转过槽唇时不让两截枝梗彼此断开。
      const dx=p[0]-prev[0],dy=p[1]-prev[1],dz=p[2]-prev[2];
      const right=n(-dy,dx,0),up=n(-dz*right[1],dz*right[0],dx*right[1]-dy*right[0]);
      const ring=(at,r)=>[0,1,2].map(j=>at.map((x,k)=>x+r*(right[k]*cos(j*TAU/3)+up[k]*sin(j*TAU/3))));
      if(!neck)neck=ring(prev,.025);
      const end=ring(p,.023-.012*i/len);
      // 沿圆周选择最近的接缝，避免向下转折时三角截面相互扭绞。
      const span=(a,b)=>hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
      const cost=j=>neck.reduce((sum,a,k)=>sum+span(a,end[(j+k)%3]),0);
      const start=[0,1,2].reduce((a,b)=>cost(a)<cost(b)?a:b);
      for(let j=0;j<3;j++){
        const l=(j+1)%3;
        m.quad(neck[j],neck[l],end[(start+l)%3],end[(start+j)%3],tint(greens[0],j===1?1.149:.91),M.leaf);
      }
      neck=end;
      const bloom=!pale&&i===1&&(long||v>.58);
      const double=i===0||(!bloom&&i===1&&v<.69)||(size<.67&&i>2&&i%3===1)||
        tower&&(i===2&&v>.224||long&&i>2&&i%2===1);
      const order=i%2?-side:side;
      for(const d of double?[order,-order]:[order]){
        const u=salt(seed*19+i*7+d),theta=a+d*(.691+.822*u)+.391*sin(q+d);
        const X=cos(theta),Y=sin(theta),lift=bloom?-.39-.1*v:i<2?.095+.424*u:-.663-.771*u;
        const span=w*(.728+.277*u)*(d===order?1.04:.796)*(tower?(i<2?.821:i===len-1?.844:.936):1);
        const spread=.376+.128*salt(seed+13*i+d);
        const leaf=(x,y,z)=>[p[0]+span*(x*X-y*Y),p[1]+span*(x*Y+y*X),p[2]+span*(x*lift+z)];
        const root=tint(greens[0],.783+.216*u),rim=tint(greens[1],.857+.246*u),light=tint(greens[2],.821+.103*u);
        const node=leaf(.375,.024,.183),N=n(-.418*lift*X,-.418*lift*Y,1.);
        // 一侧稍向下卷，迎光缘呈圆弧，叶基的缺口接到粗茎。中脉从叶基放射到各瓣。
        const wing=(x,y,k)=>({
          p:leaf(x,spread*y,.038+.132*sin(4.72*x)+.109*y*sin(q)-.191*y*y),
          c:k||rim,n:n(.413*X*(x-lift)-.448*y*Y,.413*Y*(x-lift)+.448*y*X,1.)
        });
        const start={p:neck[d===1?1:0],c:root,n:N};
        const points=[start,wing(.058,-.567,root),wing(.173,-.901),wing(.39,-1.043),wing(.619,-.932,rim),
          wing(.836,-.664,light),wing(.904,-.184,light),wing(.883,.268,light),wing(.731,.761),
          wing(.466,.973),wing(.211,.941),wing(.057,.553,root),start];
        if(tower&&d===order){
          // 扇状轮廓留出浅裂，侧瓣不排成等大的锯齿。最末一节还有一片没展开的小叶。
          points.splice(3,1,wing(.272,-1.02),wing(.369,-.979,root),wing(.499,-1.014));
          points.splice(8,1,wing(.865,-.379,light),wing(.842,-.284),wing(.919,-.071,light));
          points.splice(-4,1,wing(.68,.84,light),wing(.537,.821),wing(.422,.989));
          for(const [j,a] of [[3,.778],[6,.758],[10,.902],[13,.742]]){
            const t=points[j].p,b=node.map((x,i)=>x+(t[i]-x)*a);
            const l=p.map((x,i)=>i===2?node[i]+.006:node[i]+(i===0?X:Y)*span*.039);
            const vein=tint(rim,1.266);
            m.triN(node,b,l,N,points[j].n,N,vein,light,rim,M.leaf);
          }
        }
        if(!tower||d!==order){
          // 长廊从内侧看多为垂叶背面，保留弧顶和叶柄，合并两侧相邻的边。
          points.splice(2,1);points.splice(-3,1);
          if(d!==order||i>3){points.splice(4,1);points.splice(5,1);}
        }
        for(let j=1;j<points.length;j++){
          const A=points[j-1],B=points[j];
          m.triN(node,A.p,B.p,N,A.n,B.n,j%4===0?light:rim,A.c,B.c,M.leaf);
        }
      }
      if(bloom){
        const petal=fall?'#be765a':seed%3?'#d1877e':'#ead3ae',light=tint(petal,1.174);
        const heart=tint('#d39255',.946);
        // 花葶比同节的两片叶高一段，花冠朝着墙外的天光。小窗有一两朵侧生的花。
        const open=(branch,L)=>{
          const forward=branch?.1:.072+.09*v,drift=branch?side*.144:-side*.052;
          const q=salt(seed+19*branch),tilt=a+.624*(q-.5)+.963*branch*side;
          const X=cos(tilt),Y=sin(tilt),N=n(X*.78,Y*.78,1.);
          const center=[p[0]+c*forward-s*drift,p[1]+s*forward+c*drift,
            p[2]+(branch?.339+.146*q:.541+.221*v)*(.618+.691*size)];
          const f=(t,r,h)=>[center[0]+r*(Y*cos(t)+.775*X*sin(t))+X*h,center[1]+r*(-X*cos(t)+.775*Y*sin(t))+Y*h,
            center[2]+1.86*(h-r*.814*sin(t))];
          const tip=f(.0,0,-.016),crown=f(.0,0,.047);
          // 三边截面沿花葶连到萼片，逆光时保留一条细茎，花心不悬在空中。
          const stem=(h,r,push)=>neck.map(V=>V.map((v,k)=>v*(1-h)+tip[k]*h+(v-p[k])*r+
            (k===0?c:k===1?s:0)*push));
          const stalk=(A,B)=>{for(let j=0;j<3;j++){
            const k=(j+1)%3;
            m.quad(A[j],A[k],B[k],B[j],j===1?greens[1]:greens[0],M.leaf);
          }};
          const top=stem(1,.54,0);
          if(tower){
            const bend=stem(.47,.348,.033+.019*v);
            stalk(neck,bend);stalk(bend,top);
            for(let j=0;j<3;j++){
              const t=q+TAU*j/3;
              m.triN(top[j],top[(j+1)%3],f(t,.49*L,.001),N,N,N,greens[0],greens[1],greens[2],M.leaf);
            }
          }else stalk(neck,top);
          for(let j=0;j<5;j++){
            const t=j*TAU/5+q,R=L*(.846+.206*salt(seed+j));
            const A=f(t-.754,.488*L,.014),B=f(t-.513,.898*R,.043),C=f(t-.153,1.044*R,.065);
            const D=f(t+.273,R,.064),E=f(t+.532,.806*R,.045),F=f(t+.688,.425*L,.026);
            m.triN(tip,A,B,N,N,N,heart,petal,light,M.leaf);
            m.triN(tip,B,C,N,N,N,heart,light,light,M.leaf);
            m.triN(tip,C,D,N,N,N,heart,light,petal,M.leaf);
            m.triN(tip,D,E,N,N,N,heart,petal,light,M.leaf);
            m.triN(tip,E,F,N,N,N,heart,light,petal,M.leaf);
            if(tower){
              const filament=f(t,L*.158,.058+.014*salt(seed+9*j)),R1=f(t+.46,L*.098,.077);
              m.triN(tip,filament,crown,N,N,N,heart,heart,'#efe0a8',M.leaf);
              m.triN(crown,filament,R1,N,N,N,'#f2d393','#f8dc8b',heart,M.leaf);
            }
            const base=f(t-PI/5,L*.315,-.002);
            m.triN(crown,base,f(t+PI/5,L*.315,-.002),N,N,N,light,heart,heart,M.leaf);
          }
        };
        open(0,.154+.045*v);
        if(tower&&long)open(1,.123);
      }
      prev=p;
    }
  }
  // 木页有各自的合页角，读书角留出整个低窗。遮檐只用在曝晒的上层。
  // p(x,d,h) 在真实窗正中，x 沿墙，d 为墙外法向，h 与窗台等高时为零。
  function sill(m,o,id,p,span,H,kind,seed){
    const tea=kind==='pot',clay=kind==='hood',screen=kind==='reed';
    const pigment=screen?'#ac784a':id==='bedroom'||id==='hut0'?'#914d3d':
      id==='attic'||id==='hut3'?'#3c5668':id==='hut1'?'#637655':'#40695e';
    const snow=o.snow,end=span+.29;
    if(clay||screen){
      const sag=clay?.782:.574;
      const lo=H-.896;
      const q=(x,y,z=0)=>p(end*x,y,lo+.967-sag*y-.142*sin(y*PI)+z+.116*x*x);
      for(const d of [-1,1]){
        const side=.926*d;
        beam(m,p(side*end,-.112,lo-1.591),q(side,.744,-.138),.054,.09,oak);
        beam(m,q(side,-.114,-.155),q(side,.967,-.155),.062,.128,tar);
      }
      beam(m,q(-1,.937,-.104),q(1,.937,-.104),.065,.113,oak);
      const fabric=screen?'#a77246':id==='hut3'?'#54706b':'#995344';
      for(let i=0;i<8;i++){
        const a=i/4-1,b=a+.25;
        for(let j=0;j<3;j++){
          const u=j/3,v=(j+1)/3;
          const color=snow?'#d2d9d5':tint(fabric,.906+.178*salt(seed+i*9+j));
          m.quad(q(a,u),q(b,u),q(b,v,.054),q(a,v,.054),color,snow?M.snow:M.tile);
          m.quad(q(a,v),q(b,v),q(b,v,.054),q(a,v,.054),tar,M.flat);
        }
      }
      if(screen){
        // 可卷起的半幅竹帘让浴间避开对面视线，留出纳光的下半窗。
        const v=span*.946;
        const cap=H-.152,fall=H*.42;
        beam(m,p(-v-.21,.143,cap),p(v+.21,.143,cap),.074,.146,tar);
        for(let i=0;i<11;i++){
          const z=cap-(i+1)*fall/11;
          m.quad(p(-v,.218,z),p(v,.218,z-.094),p(v,.168,z+fall/11-.088),p(-v,.168,z+fall/11),tint(pigment,.862+.19*salt(i)),M.plank);
        }
        for(const d of [-1,1])m.stem(p(d*v*.76,.184,cap),p(d*v*.76,.208,cap-fall-.127),.023,.024,tar,M.cloth,4);
        beam(m,p(-v,.193,cap-fall),p(v,.193,cap-fall-.086),.037,.077,grain);
      }
    }
    if(tea||screen)return;
    // 两扇窗页向外敞，角度取自铰链，边框、横撑和下挡随同转动。
    for(const side of [-1,1]){
      const angle=.347+.625*salt(seed+side*13),width=Math.min(.639,span*.824);
      const front=(x,z,d=0)=>p(side*(span+.102+x*width*cos(angle)-d*sin(angle)),
        .117+x*width*sin(angle)+d*cos(angle),z);
      const B=(x,X,y,Y,d,c,mt=M.plank)=>m.quad(front(x,y,d),front(X,y,d),front(X,Y,d),front(x,Y,d),c,mt);
      const h=H-.518;
      for(let i=0;i<4;i++)B(i*.25,(i+1)*.25,.078,h,0,tint(pigment,.874+.171*salt(seed+i)));
      for(const s of [0,1]){
        m.quad(front(s,.078),front(s,h),front(s,h,-.064),front(s,.078,-.064),tar,M.plank);
        B(s*.876,s*.876+.124,.065,h,.017,tint(pigment,1.19));
      }
      m.quad(front(0,.078,-.064),front(1,.078,-.064),front(1,h,-.064),front(0,h,-.064),tint(pigment,.77),M.plank);
      m.quad(front(0,h),front(1,h),front(1,h,-.064),front(0,h,-.064),tint(pigment,1.22),M.plank);
      for(const z of [.295,h-.398]){
        B(0,1,z,z+.186,.024,tar);
        m.stem(front(0,z+.073,.03),p(side*(span+.063),-.115,z+.073),.051,.048,iron,M.metal,5);
      }
    }
  }
  function boxGarden(m,o,p,yaw,span,seed){
    const w=span+.156;
    beam(m,p(-w,.385,-.715),p(w,.385,-.715),.436,.356,oak);
    beam(m,p(-w-.041,.391,-.423),p(w+.041,.391,-.423),.466,.104,grain);
    beam(m,p(-w+.021,.413,-.313),p(w-.021,.413,-.313),.371,.044,o.snow?'#d1d9d3':'#46382c',o.snow?M.snow:M.flat);
    for(const s of [-1,1]){
      const x=w*.713*s;
      beam(m,p(x,-.135,-1.817),p(x,.668,-1.008),.059,.132,tar);
      beam(m,p(x,-.124,-1.048),p(x,.874,-1.048),.071,.084,iron,M.metal);
      const [u,v,z]=p(x,.844,-1.128);
      m.cyl(u,v,z,z+.849,.055,.057,iron,M.metal,5);
    }
    for(let i=0;i<6;i++)hanging(m,p(w*(i-2.5)*.313,.483,-.327),yaw,seed+i,o,.458+.142*salt(seed+2*i),i===4||i===0,true);
  }
  const nookKinds=['hood','shutter','pot','hood','','','shutter','','','','reed',''];
  function hinged(r){
    const kind=nookKinds[Number(r.id.substring(3))];
    return kind==='hood'||kind==='shutter';
  }
  function nook(m,o,r,p,span,top){
    const seed=Number(r.id.substring(3)),kind=nookKinds[seed];
    // 十二个凸窗各自已有花箱和可换的花。这里只装遮雨檐、竹帘和铰链扇。
    if(kind)sill(m,o,r.id,p,span,top,kind,seed);
  }
  function arch(m,o,r,a,i,base){
    if(r.lv<2)return;
    const pane=({
      living:{7:'plant',22:'shutter'},bedroom:{11:'garden',22:'shutter'},
      attic:{1:'hood',23:'plant'},bath:{19:'reed',23:'reed'},
      library:{4:'garden',19:'shutter'},cockpit:{11:'hood'}
    })[r.id]?.[i];
    if(!pane)return;
    const [cx,cy,R]=r.c,x=cos(a),y=sin(a),z=base+(r.id==='bath'?5.85:4.14);
    const p=(t,d,h)=>[cx+x*(R+.25+d)-t*y,cy+y*(R+.25+d)+t*x,z+h];
    const seed=r.lv*28+i;
    if(pane!=='plant')sill(m,o,r.id,p,.963,r.id==='bath'?3.94:5.113,pane,seed);
    if(pane==='plant'||pane==='garden')boxGarden(m,o,p,a,.963,seed);
  }
  function build(m,o={}){
    const F=P.FORT;
    if(!F||o.focus||o.cut?.focus)return;
    const {ox,oy,oz,pick,sway}=m;
    try{
      m.pk(0);m.at(0,0,0);m.sway=0;
      for(const r of F.ROOMS){
        if(r.noShell||r.lv<1||o.cut&&r.lv>o.cut.lv)continue;
        if(r.c)tower(m,F,r,o);
        if(r.hut&&r.lv===1)wing(m,F,r);
        if(r.stilts)loggia(m,F,r);
      }
    }finally{
      m.pk(pick);m.at(ox,oy,oz);m.sway=sway;
    }
  }
  P.HIGHFRAME={build,posts,terrace,obstacles,gallery,nook,arch,hinged};
  (P.geometryModules||={}).highFrame=loadHighFrame;
})();
