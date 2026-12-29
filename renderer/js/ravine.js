// 雾岬。石脊张开的地方容得下一户人家，迎风壁被水磨出几道浅湾。
// 井壁、步道和水沿共用一条剖面，不在玩家看不见的地方垫楼板或补透明墙。
(function loadRavine(){
  'use strict';
  const P=window.PP,R=P.RAVINE,M=P.g3.MAT;
  const {abs,min,max,sign,cos,sin,atan2,hypot,PI,exp,sqrt,floor}=Math;
  const TAU=2*PI,D=PI/180,K=2.83/1.155,TOP=-1.25;
  const lim=(n,a=0,b=1)=>max(a,min(b,n)),mix=(a,b,f)=>a+(b-a)*f;
  const ease=f=>(f=lim(f),f*f*(3-2*f)),by=(a,b,x)=>ease((x-a)/(b-a));
  const wrap=t=>atan2(sin(t),cos(t)),H=(a,b=0)=>{const q=sin(a*532.79+b*379.214+4.33)*47187;return q-floor(q);};
  const radial=(a,r,z,w=0)=>[24+cos(a)*r-sin(a)*w,24+sin(a)*r+cos(a)*w,z];
  const polar=(u,v)=>[atan2(v-24,u-24),hypot(u-24,v-24)];
  const norm=(x,y,z=0)=>{const n=hypot(x,y,z)||1;return [x/n,y/n,z/n];};
  const rgb=c=>typeof c==='string'?P.g3.hex(c):c,tone=(c,f)=>rgb(c).map(v=>lim(v*f));
  const tint=(c,d,t)=>{const b=rgb(d);return rgb(c).map((v,i)=>mix(v,b[i],t));};
  const V=(x,y,z,w)=>x.map((c,i)=>mix(c,y[i],z)+(w&&i===2?w:0));
  const mark=(a,z,r,c,mat,h=1)=>{const p=radial(a,r,z);p.col=tone(c,h);p.mat=mat;return p;};
  const shoulder=(a,r)=>by(.18,.6,sin(a))*by(1.41,.39,abs(r-(R.yonder(a)+2.67)));
  const caveCut=({t:a,height:z,edge:r})=>{
    const d=abs(a),s=1-by(.278,.631,d);
    const l=R.edge+.11;
    const k=sin(a*5.5)+.428*cos(13*a);
    return [
      [r,z],[r+.267*cos(11*a),z+1.268],[r+.233*k,z+4.244],
      [r-.413+.34*k,z+(-3.94-z)*.73],
      [mix(r-.91,r-.36,s)+.35*k,mix(-5.32,-3.46,s)-.426*k],
      [l+.704*(r-l),mix(-4.72,-2.41,s)-.26*k],
      [l+.511*(r-l),mix(-4.26,-2.067,s)+.22*k],
      [l+.202*(r-l),-2.98+.26*k],[l,-2.697+.319*k],
      [R.edge,-1.224]
    ];
  };
  // 底部是剥开的淡色岩盘。泉水从西北石缝进入，向东侧低处慢慢渗走。
  function profile(angle,seed){
    const a=wrap(angle),q=R.levels(a),{ledge:r,edge:t,height:h,deep:z}=q;
    const pool=R.cove(a),line=h-z;
    const water='#447777',wet='#576d70',soil='#82906e',pale='#a3987a',ash='#737876';
    const chips=.589*sin(14*a)+.361*sin(29*a+.2)+.54*sin(4*a-.9);
    const wear=.46+.25*sin(9*a+1)+.21*cos(5*a+2),c=lim(wear);
    const near=by(.17,.83,abs(a)),step=q.west,vein=by(1.2,1.56,abs(a))*by(3.12,2.51,abs(a));
    const colors=[wet,'#677478','#78877e','#6c7b77','#849483','#607978','#616b71','#4d6772'];
    const row=[];
    const add=(rho,y,color,material=M.rock,f=1)=>row.push(mark(a,y,rho,color,material,f*(.971+H(seed,row.length)*.071)));
    const rim=tint('#8ba891','#a5997d',c);
    // 令浅滩先退到水线以下，再用半透明水片盖住接缝。
    add(pool*.59,z-1.49,water);
    add(pool-.11,z-.865,tint('#679791',wet,c));
    add(pool+.04,z-.457,wet);
    add(pool+.27,z+.033+.091*chips,rim);
    for(const f of [0,.313,.724,1]){
      const d=mix(pool+.398,r-.556,f),trail=by(.72,.273,abs(wrap(a-PI)));
      const s=.073*sin(a*11+d*2.1)+.043*cos(a*19-d*.9)+.032*chips;
      add(d,z+s*(1-.61*trail),tint(tint('#718786','#90937e',c),pale,.55*trail),M.rock);
    }
    const broken=lim(line/6),estuary=H(seed,38);
    for(const f of [.054,.173,.291,.532,.57,.8,.913]){
      const wall=r-.35+f*.36+sin(f*11-.68)*.087;
      const ry=wall+broken*(.083*chips+.047*sin(14*a+f*13));
      const y=z+line*f+sin(a*6+.32)*.262*broken;
      const glow=by(.08,.22,f)*by(.46,.4,f);
      const tintA=tint(tint(colors[floor(f*7)],'#847565',c),wet,vein);
      add(ry,y,tint(tintA,rim,glow*.23),M.rock,mix(1,.754+.129*glow+.136*estuary,broken));
    }
    // 雾林台地。靠壁是暗厚的腐殖层，中间走出窄路，临空一侧有斑驳的苔岸。
    const roof=by(.642,.45,abs(a)),apron=tint('#647f6d','#889a66',roof);
    add(r+.077,h+.035*chips,tint(apron,ash,.37),M.moss);
    add(r+.299,h+.068*chips,tint(apron,rim,.38),M.moss);
    for(const f of [.099,.219,.31,.431,.509,.633,.748,.901]){
      const d=mix(r+.38,t-.21,f),u=cos(a)*d,v=sin(a)*d;
      const track=max(shoulder(a,d),by(2.32,1,abs(v+.052*d))*roof);
      const flat=max(by(.604,.351,abs(a)),step*.8);
      const tilting=(.141*sin(8*a+d)+.086*cos(13*a+1.87*d))*(1-.816*track)*(1-flat);
      const canopy=.737+.161*near+.07*chips+.063*sin(7*a+d);
      let base=tint(soil,'#799870',.612*q.mist);
      if(f>.686)base=tint(base,wet,.169+.51*f);
      if(u>12&&abs(v)<5)base=tint('#9d936f','#7b8667',by(.63,4.4,abs(v)));
      add(d,h+tilting,tint(base,pale,track),track>.54?M.rock:M.moss,mix(canopy,1,max(flat,track)));
    }
    const wall=caveCut(q);
    for(let i=0;i<wall.length;i++){
      const [d,y]=wall[i],shine=i===0?.93:i===1?.88:i===2?.8:i===5?.71:.79;
      const color=tint(wet,'#927a66',c*.59+.1*sin(3*a+i));
      add(d,y,tint(color,'#909d84',i===8?.43:i===1?.29:.1),M.rock,shine+.057*chips);
    }
    return row;
  }
  const normal=(u,v,x,y)=>{
    const a=u[0]-v[0],b=u[1]-v[1],c=(u[2]-v[2])/K,d=x[0]-y[0],e=x[1]-y[1],f=(x[2]-y[2])/K;
    return norm(b*f-c*e,c*d-a*f,a*e-b*d);
  };
  // 走过谷底时才按当前位置读相邻的两条剖线。三角片顶点与 earth 保持一致。
  const sectorCount=184,soilSections=[];
  function stoneBed(x,y){
    const a=Math.atan2(y-24,x-24),i=floor((a<0?a+TAU:a)*sectorCount/TAU)%sectorCount;
    const row=j=>soilSections[j]??(soilSections[j]=profile(TAU*j/sectorCount,j).slice(0,26));
    const s=row(i),t=row((i+1)%sectorCount);
    let h=null;
    const tri=(a,b,c)=>{
      const u=b[0]-a[0],v=b[1]-a[1],r=c[0]-a[0],s=c[1]-a[1],d=u*s-r*v;
      if(abs(d)<1e-9)return;
      const m=x-a[0],n=y-a[1],f=(m*s-n*r)/d,g=(n*u-m*v)/d;
      if(f<-.00001||g<-.00001||f+g>1.00001)return;
      const z=a[2]+f*(b[2]-a[2])+g*(c[2]-a[2]);
      if(z>=-35.4&&z<=-30.9&&(h==null||z>h))h=z;
    };
    for(let j=1;j<=25;j++){
      if(max(s[j][2],t[j][2])<-35.4||min(s[j-1][2],t[j-1][2],s[j][2],t[j][2])>-30.9)continue;
      tri(s[j-1],s[j],t[j]);tri(s[j-1],t[j],t[j-1]);
    }
    return h;
  }
  function earth(m){
    const n=sectorCount,rows=Array.from({length:n},(_,i)=>profile(i*TAU/n,i));
    for(let i=0;i<n;i++){
      const a=rows[i],b=rows[(i+n-1)%n],c=rows[(i+1)%n];
      for(let j=0;j<a.length;j++)a[j].n=normal(a[min(a.length-1,j+1)],a[max(j-1,0)],c[j],b[j]);
    }
    // 地面储存人走出的磨损和石脚湿度，外壁储存离地高度与主水痕。
    // 同一位置的断层和小路共用顶点，三角面顺序仍供门框和提灯取样。
    const growth=P.RAVINE_GROVE;
    if(growth)for(let i=0;i<n;i++){
      const row=rows[i],a=wrap(i*TAU/n);
      const pack=(code,u,v)=>-code-(Math.round(lim(u)*127)+128*Math.round(lim(v)*127))/16384;
      for(let j=15;j<row.length;j++){
        const p=row[j],d=hypot(p[0]-24,p[1]-24);
        if(j<=25)p.track=pack(980,...growth.soil(a,d));
        if(j>=25)p.seep=pack(981,(p[2]-row[25][2])/12,
          .561+.316*sin(7*a+.844)+.158*sin(17*a)+.233*cos(29*a+j*.135));
      }
      P.RAVINE_SILL?.bed?.(a,row,pack);
    }
    const draw=(a,b,c,mat,j=0)=>{
      const l=normal(b,a,c,a),axis=p=>norm(p.n[0]+l[0]*.261,p.n[1]+l[1]*.261,p.n[2]+l[2]*.261);
      m.triN(a,b,c,axis(a),axis(b),axis(c),a.col,b.col,c.col,mat);
      if(growth&&j<=15&&a.bed!=null){
        const k=j>=8&&max(a[2],b[2],c[2])>-33.19?'inner':'bed',z=m.w.length;
        m.w[z-3]=a[k];m.w[z-2]=b[k];m.w[z-1]=c[k];
      }else if(growth&&j>=16){
        const k=j<=25?'track':'seep',z=m.w.length;
        m.w[z-3]=a[k];m.w[z-2]=b[k];m.w[z-1]=c[k];
      }
    };
    // 西侧只凿掉真实岩壁的八个窄段。沿各自石床接进西隘，不把一张假门贴在实心墙上。
    const neck=(i,upper=false)=>[7.213,24+(92-i)*1.703/4,-34.041+(upper?13.42:0)];
    const west=(a,b,i)=>{
      const l=neck(i),r=neck(i+1),lt=neck(i,true),rt=neck(i+1,true);
      m.quad(a[25],b[25],r,l,'#816d59',M.rock);
      m.quad(lt,rt,b[28],a[28],'#484140',M.rock);
      for(const j of [88,96])if(i===j||i+1===j){
        const row=i===j?a:b,low=neck(j),high=neck(j,true);
        for(let k=25;k<28;k++){
          const f=[0,.14,.446,1.];
          m.quad(row[k],row[k+1],V(low,high,f[k-24]),V(low,high,f[k-25]),k===26?'#635951':'#514c45',M.rock);
        }
      }
    };
    for(let i=0;i<n;i++){
      const a=rows[i],b=rows[(i+1)%n];
      const C=[24,24,-35.332];C.col=rgb('#467274');C.n=[0,0,1];
      C.bed=rows[0][0].bed;
      draw(C,a[0],b[0],M.rock);
      if(i>=88&&i<96)west(a,b,i);
      for(let j=1;j<a.length;j++){
        if(i>=88&&i<96&&j>=26&&j<=28)continue;
        draw(a[j-1],a[j],b[j],a[j].mat,j);draw(a[j-1],b[j],b[j-1],a[j].mat,j);
      }
    }
    // 实际浅泉，与北崖深潭互不相连。边缘止于岸下，只有浅水，不投鱼。
    const w0=m.sway;m.sway=-979;
    for(let i=0;i<n;i++){
      const a=TAU*i/n,b=TAU*(i+1)/n;
      const c='#559799',w=-33.886;
      m.tri([24,24,w],radial(a,R.cove(wrap(a))+.163,w),radial(b,R.cove(wrap(b))+.163,w),c,M.lake);
    }
    m.sway=w0;
    return rows;
  }  // 窄木步道悬挂在崖口内侧。踏板端面、折角与两处接岸均从通行使用的参数读取。
  function switchback(m,o,F){
    const {cut}=o,{RAMPS,Z}=F,edge=R.edge;
    const wood='#73523a',joint='#553c31',iron='#485151',shine='#c19b63',moss='#688552';
    const treads=['#886748','#956f50','#846248','#886f53','#9c7956'];
    function tread(a,b,u,v,h,depth,sd,isStone=false){
      const mark=(t,r,z=0)=>radial(t,r,h+z);
      const c=isStone?(sd%3?'#80796a':'#858375'):treads[sd%5];
      const top=isStone?M.rock:M.plank;
      const dark=isStone?'#4e5853':joint;
      const low=-depth;
      const A=mark(a,u),B=mark(a,v),C=mark(b,v),D=mark(b,u);
      const E=mark(a,u,low),J=mark(a,v,low),G=mark(b,v,low),I=mark(b,u,low);
      m.quad(A,D,C,B,c,top);
      m.quad(E,J,G,I,dark,top);
      m.quad(A,B,J,E,tone(c,.776),top);m.quad(C,D,I,G,dark,top);
      m.quad(B,C,G,J,tone(c,.87),top);m.quad(D,A,E,I,tone(c,.78),top);
      // 亮边只磨在脚下，挡雨的一端还是老木色。贴岩的踏板从板缝生出苔斑。
      const len=v-u,mid=mix(u,v,.428+.154*H(sd)),lift=.011,rough=H(sd,151);
      const strip=(r,s,l,L,face,metal=M.flat)=>m.quad(mark(mix(a,b,.019),r,lift),
        mark(mix(a,b,l),r,lift),mark(mix(a,b,L),s,lift),mark(mix(a,b,.019),s,lift),face,metal);
      const light=tint(c,isStone?'#c7c1a2':'#cba675',.346+.217*rough);
      strip(u,mid,.043,.138,light);
      strip(mid,v,.138,.06,tint(light,c,.124));
      if(isStone){
        for(let k=0;k<3;k++){
          const f=.222+.206*k,r=v-len*(.028+.128*H(sd,k+3));
          m.quad(mark(mix(a,b,f),v,lift),mark(mix(a,b,f+.13),v,lift),
            mark(mix(a,b,f+.148),r,lift),mark(mix(a,b,f-.054),r+.065,lift),tone(moss,.721+.279*H(sd,k)),M.flat);
        }
      }else if(sd%3===2){
        const r=mix(u,v,.21+.09*rough);
        m.tri(mark(mix(a,b,.388),u,lift),mark(mix(a,b,.47),r,lift),
          mark(mix(a,b,.414),u,lift),joint,M.plank);
      }
      if(sd%3!==1)for(const r of [u+.19,v-.19]){
        const p=mark(mix(a,b,.326),r);
        m.cyl(p[0],p[1],h+.001,h+.021,.034,.032,isStone?moss:iron,M.flat,5);
      }
    }
    function wallPost(a,r,h,b,k){
      const [u,v]=radial(a,r,h);
      m.cyl(u,v,h-.407,b,.067,.063,k?wood:joint,M.plank,6);
      m.cyl(u,v,h-.187,h+.183,.086,.09,iron,M.metal,6);
      m.cyl(u,v,b-.164,b+.078,.082,.084,k?shine:iron,M.metal,6);
    }
    // 西壁层理朝东挑出，下一层则相反。岩舌的上表面是真正可落脚的台地，
    // 一侧接入转弯处的两级石阶，另一侧留出让光、雨和风继续下行的缺口。
    function headland(f){
      const west=f.dir<0,seed=west?511:199,N=8,n=f.rows.length-1;
      const dark=west?'#4d5851':'#3e5455',warm=west?'#938265':'#6b8371';
      const grass=west?'#657751':'#4d725a',soil=west?'#92846c':'#766e59';
      const rock=west?'#716c5c':'#516567';
      const at=(i,j,depth)=>{
        const [d,a,b,h]=f.rows[i],t=j/N;
        const taper=by(.23,.99,depth),end=by(.3,2.2,d);
        const t1=t+sin(t*PI)*(.085*H(i*23+j,seed)-.041);
        const y=mix(a,b,t1),grain=.69*sin(2.43*y-d)+.716*cos(3.51*d+.435*y)+.248*sin(2.31*d+3*y);
        const chip=.194*grain+.631*H(i*13+j,seed+2);
        const edge=1-Math.min(by(.02,.26,t),by(.98,.741,t),by(n,n-2,i));
        const d1=d-(.165+.228*end)*taper*end-.107*depth*grain;
        const y1=y*(1-.104*taper)+.12*depth*cos(d*1.9+y*.911);
        const walk=by(.61,1.831,abs(y))*end;
        const z=f.z+(.075+.097*walk)*grain*end-.118*edge-.018*walk*chip-h*depth;
        const p=[24+f.dir*(6-d1),24+y1,z];
        p.col=tone(tint(soil,grass,.134+walk*.49+edge*.22),.974+grain*.063-.061*chip);
        const foot=by(2.061,.316,abs(y+.132*sin(d*1.71)))*(.574+.214*end);
        const damp=.118+.471*edge+.231*H(i*17+j,seed);
        p.w=-980-(Math.round(127*foot)+128*Math.round(127*damp))/16384;
        return p;
      };
      const quad=(a,b,c,d,col,mat)=>west?m.quad(a,b,c,d,col,mat):m.quad(d,c,b,a,col,mat);
      const grid=h=>f.rows.map((_,i)=>Array.from({length:N+1},(_,j)=>at(i,j,h)));
      const top=grid(0),bottom=grid(1);
      if(!west)P.RAVINE_SILL?.soffit?.(bottom);
      const lip=(a,b,c)=>m.triN(a,b,c,a.n,b.n,c.n,a.c,b.c,c.c,M.rock);
      const draw=(a,b,c)=>{
        m.triN(a,b,c,a.n,b.n,c.n,a.col,b.col,c.col,M.moss);
        const k=m.w.length;
        m.w[k-3]=a.w;m.w[k-2]=b.w;m.w[k-1]=c.w;
      };
      for(let i=0;i<=n;i++)for(let j=0;j<=N;j++){
        const p=top[i][j],A=top[min(i+1,n)][j],B=top[max(i-1,0)][j],C=top[i][min(j+1,N)],D=top[i][max(j-1,0)];
        p.n=west?normal(A,B,C,D):normal(B,A,C,D);
      }
      for(let i=0;i<n;i++)for(let j=0;j<N;j++){
        const a=top[i][j],b=top[i+1][j],c=top[i+1][j+1],d=top[i][j+1];
        if(west){draw(a,b,c);draw(c,d,a);}else{draw(a,d,c);draw(c,b,a);}
        if(bottom[i][j].n){
          const p=bottom[i][j],q=bottom[i+1][j],s=bottom[i+1][j+1],t=bottom[i][j+1];
          lip(q,s,t);lip(t,p,q);
        }else quad(bottom[i][j],bottom[i][j+1],bottom[i+1][j+1],bottom[i+1][j],tone(dark,.837+.115*H(i,j)),M.rock);
        const roll=H(seed+13*i,j);
        if(i>0&&roll>.5){
          // 风口细砾顺着通行痕散落在顶面，不把树根或尖石摆在落脚线中央。
          const q=(s,t,h)=>V(V(a,b,s),V(d,c,s),t,h);
          const x=.21+.45*H(i,j+4),y=.12+.49*H(j,seed+i);
          const tip=q(x+.048,y+.066,.068);
          const col=tint(warm,dark,.388+.31*roll);
          const chip=[q(x-.024,y-.041,-.093),q(x+.163,y+.01,-.073),q(x+.045,y+.186,-.102),q(x-.067,y+.128,-.083)];
          for(let k=0;k<4;k++)m.tri(chip[k],chip[(k+1)%4],tip,tone(col,.91+.15*H(k,j)),M.rock);
        }
      }
      P.RAVINE_GROVE?.windward(m,o,f,top,seed);
      const border=[];
      for(let i=0;i<n;i++)border.push([i,0]);
      for(let j=0;j<N;j++)border.push([n,j]);
      for(let i=n;i>0;i--)border.push([i,N]);
      for(let j=N;j>0;j--)border.push([0,j]);
      const strata=[0,.045,.113,.257,.43,.482,.763,1],colors=[grass,'#665540',rock,dark,warm,rock,dark];
      const bands=border.map(([i,j],k)=>strata.map((s,l)=>{
        if(!l)return top[i][j];if(l===strata.length-1)return bottom[i][j];
        const p=at(i,j,s),e=sin(PI*s);
        const kick=.058*sin(1.9*k+.619*l)+.067*cos(3.11*l);
        p[0]+=(i===0?1:-1)*f.dir*kick*e;p[1]+=.099*sin(k+l)*e;
        p[2]+=e*(.133*cos(k*.639)+.113*H(k,l));
        return p;
      }));
      for(let k=0;k<border.length;k++){
        const a=bands[k],b=bands[(k+1)%border.length];
        for(let j=0;j<colors.length;j++)quad(a[j],a[j+1],b[j+1],b[j],tone(colors[j],.891+.183*H(seed+k,j)),j?M.rock:M.moss);
        if(k===0||k>n*2+N-2||k%3===2)continue;
        // 悬垂细根沿向光面往下，贴在湿润岩层。透明叶片之外保留可辨的茎节。
        const c=V(a[0],b[0],.217+.646*H(k,seed),-.021);
        const d=V(top[3][N/2],c,1),u=norm(d[0]-top[3][4][0],d[1]-top[3][4][1]);
        const length=(west?1.464:2.073)+1.623*H(k,seed+7);
        const pt=(t,s=0,z=0)=>{
          const out=.165*by(0,.218,t)+.04*sin(t*8+k);
          return [c[0]+u[0]*out-u[1]*s,c[1]+u[1]*out+u[0]*s,c[2]-length*t+z];
        };
        let prev=pt(0);
        for(let j=1;j<=6;j++){
          const t=j/6,p=pt(t),w=(j%2?1:-1)*(.151+.087*H(j,k))*(1-.481*t);
          m.stem(prev,p,.014,.013,'#5c6e43',M.plank,3);
          if(P.BOTANY?.leaf){
            // 叶柄根点落在茎的中段。临崖的向光叶平展，阴面挂在枝端。
            const a=atan2(u[1],u[0])+(w>0?.918:-1.11)+.221*sin(j*3.78+k);
            const q=pt(t-.113),d=abs(w),breadth=d*(.375+.159*H(k,j+55));
            q[2]+=.139*breadth*K;
            P.BOTANY.leaf(m,q,a,d*1.213,-d*(2.41+H(k+11,j)*.823),d*1.625,breadth,
              west?'#46543a':'#304638',west?'#aab25f':'#759461',k*71+j,3,1,2);
          }
          prev=p;
        }
      }
      // 西侧厚岩的根沿无路的北背崖咬合，东侧和上方露台本身相接。
      // 谷底横穿的西路不设柱，预留西壁纵深和从水沿回望井口的天光。
      const girth=west?[
        [-4.12,-.846,-6.19,1.274,1.631],[-4.28,-.983,-9.387,1.117,1.764],
        [-4.071,-2.763,-12.822,1.319,1.666],[-4.196,-4.457,-16.233,1.932,1.688],
        [-4.72,-5.596,-18.16,2.067,1.66],[-4.863,-5.779,-21.197,2.182,1.991],
        [-4.587,-6.397,-25.147,1.717,1.616],[-4.9,-6.908,-31.792,1.989,1.709],[-5.19,-7.187,-34.041,2.611,1.965]
      ]:[
        [4.618,.353,-19.727,1.58,2.02],[5.274,.469,-22.761,1.733,2.159],
        [6.852,.679,-25.166,.914,1.955],[7.087,.731,-29.223,1.141,1.721],
        [7.283,.379,-33.997,1.119,2.157]
      ];
      let last;
      for(const [i,[x,y,h,U,W]] of girth.entries()){
        const ring=Array.from({length:17},(_,j)=>{
          const a=TAU*(j+.085*sin(i*.617+j*1.37))/17,k=.864+.207*H(j,seed)+.047*sin(3*a+i*.758);
          const du=x+U*cos(a)*k,dv=y+W*sin(a)*k;
          const scale=west&&i<=2?min(1,5.511/hypot(du,dv)):1;
          return [24+du*scale,24+dv*scale,h+.163*cos(3*a+i*.25)];
        });
        if(last)for(let j=0;j<ring.length;j++){
          const l=(j+1)%ring.length;
          if(west){
            m.quad(last[j],ring[j],ring[l],last[l],tone(tint(rock,dark,H(seed+i,j)),.844+.238*H(seed+j,i+81)),M.rock);
          }else{
            // 在湿石背面让台根和泉眼的钙华归到同一层，不让土色上突然出现一块青蓝的梁。
            const a=TAU*j/17,b=TAU*l/17;
            const face=(p,t,k)=>{
              const wave=sin(t*3.113+k*.872),dry=lim(.57+.213*wave+.105*sin(9*t-k));
              p.n=norm(cos(t),sin(t),-.49-.37*by(0,2,k));
              p.c=tone(tint('#474e45','#8a795f',dry),.93+.132*cos(t*5.18+k));
              return p;
            };
            const q=face(last[j],a,i-1),w=face(last[l],b,i-1),s=face(ring[j],a,i),t=face(ring[l],b,i);
            lip(q,s,t);lip(t,w,q);
          }
        }
        last=ring;
      }
    }
    const [wind,dew]=R.outcrops,gateInset=.167;
    if(!cut||cut.lv>0)headland(wind);
    // 东檐的起止位置只在同一张网格里使用，包括从楼层视图热切回来时。
    const underStart=m.p.length;
    headland(dew);
    const head=[underStart,m.p.length];
    for(const r of RAMPS){
      if(cut&&cut.lv<r.a)continue;
      const delta=(r.ang1-r.ang0)/r.steps,to=Z[r.b],z=Z[r.a],rise=(to-z)/r.steps;
      const count=cut&&cut.lv===r.a?Math.min(5,r.steps):r.steps;
      const rail=[r.r0+.039,r.r1-.053];
      for(let j=0;j<count;j++){
        const a=r.ang0+j*delta,b=a+delta,h=z+(j+1)*rise,s=j+r.a*37+14,alt=r.a===0;
        tread(a,b,r.r0,r.r1,h,rise+.161,s,alt&&j%7!==4);
        for(const [i,w] of rail.entries()){
          if(!i&&alt&&(j===wind.gate-1||j===wind.gate)){
            if(j===wind.gate-1)wallPost(a,w+gateInset,h-rise,h-rise+3.168,true);
            continue;
          }
          // 转角柱往梯肩收，让登上岩台的人绕过柱脚不蹭手肘。
          const wa=alt&&!i&&(j<=1||j===wind.gate+1)?w+gateInset:w;
          const wb=alt&&!i&&(!j||j===wind.gate-2)?w+gateInset:w;
          const p=radial(a,wa,h-rise+3.168),q=radial(b,wb,h+3.168);
          m.stem(p,q,.047,.047,j%4===0?shine:'#946e49',M.plank,6);
          m.stem(radial(a,wa,h-rise+1.514),radial(b,wb,h+1.514),.024,.024,joint,M.plank,4);
          if(j%2===0)wallPost(a,wa,h-rise,p[2],!!i&&j%8===6);
          if(j===count-1)wallPost(b,w,h,q[2],0);
          const u=w+(i?-.128:.139);
          m.stem(radial(a,u,h-rise-.82),radial(b,u,h-.82),.122,.122,alt?'#47534b':joint,alt?M.rock:M.plank,6);
        }
        if(j%4===1){
          const t=mix(a,b,.5),base=alt?R.levels(wrap(t)).height:z;
          const seat=h-.846,toe=radial(t,r.r0+.185,seat),Rpost=edge+.18;
          // 首两级压在下平台上，不倒穿板底。谷口过深的跨段悬吊于上廊内檐，
          // 不从深谷立起三十层细柱去穿过下方步道。
          const hung=alt&&h-base>7.31,root=hung?h-3.518:Math.max(base+.141,h-3.537);
          const foot=radial(t,Rpost,root),[x,y]=foot;
          m.stem(toe,radial(t,Rpost,seat),.141,.143,wood,M.plank,7);
          m.stem(toe,foot,.102,.132,joint,M.plank,6);
          if(hung){
            m.cyl(x,y,root-.151,-.304,.103,.105,iron,M.metal,6);
            m.cyl(x,y,-1.578,-.684,.128,.189,joint,M.plank,6);
            m.stem(radial(t,Rpost,-3.491),radial(t,Rpost+1.176,-.647),.091,.149,wood,M.plank,6);
          }else{
            const high=seat+.137;
            m.cyl(x,y,base-.184,high,.145,.136,wood,M.plank,7);
            m.cyl(x,y,base-.164,Math.min(high,base+.773),.182,.167,alt?'#56615c':iron,alt?M.rock:M.metal,7);
          }
          m.cyl(x,y,root-.112,root+.183,.153,.157,iron,M.metal,7);
          m.cyl(x,y,seat-.101,seat+.099,.158,.154,j%8===1?iron:shine,M.metal,7);
        }
      }
    }
    // 从雾林到泉边的路标共用回廊灯的可开合灯芯。壁座咬入外墙，
    // 把吊架留在路沿以外，不拿栏杆横在通过西隘的脚道上。
    const oldPick=m.pick;
    for(const {id,u,v,z,t,r} of R.wick){
      const west=id===473;
      const Q=(d,w,h)=>radial(t,r+d,z+h,w);
      const bar=(a,b,d,c=iron,mat=M.metal)=>m.stem(a,b,d,d,c,mat,5);
      const top=Q(.021,0,1.432),elbow=Q(.341,0,1.314);
      bar(Q(1.394,0,1.011),elbow,.067);bar(elbow,top,.067);
      bar(Q(1.321,0,.33),elbow,.047);bar(top,Q(0,0,.6),.031,joint);
      m.ball(...elbow,.092,.194,shine,M.metal,3,6);
      m.pk(id);
      const collar=(a,b,r,s,col)=>m.cyl(u,v,z+a,z+b,r,s,col,M.metal,6);
      collar(-.58,-.41,.054,.119,iron);
      collar(-.427,-.334,.136,.223,joint);
      collar(-.372,-.302,.233,.229,shine);
      collar(.306,.37,.257,.269,shine);
      collar(.37,.547,.282,.118,iron);
      collar(.535,.681,.121,.049,shine);
      for(let k=0;k<6;k++){
        const a=k*PI/3;
        const edge=(w,h)=>[u+cos(a)*w,v+sin(a)*w,z+h];
        bar(edge(.204,-.345),edge(.239,.353),.014,k%2?'#6a503c':iron);
        bar(edge(.275,.381),edge(.099,.547),.009,'#977953');
      }
      m.pk(oldPick);
      if(!west)continue;
      // 灯旁的旧蓝麻布上缝了篾篮和向下的针脚。沿泉床回来，先看到暖灯，再认出井口。
      bar(Q(.412,.038,1.184),Q(.417,1.926,1.181),.042,wood,M.plank);
      bar(Q(1.42,1.533,.672),Q(.416,1.539,1.182),.043);
      const cloth=(x,y,d=0)=>Q(.379-.044*sin(x*PI)-.059*sin(y*2.417)-d,.504+x*1.147,1.106-y);
      const stitch=(a,b,c,d,w=.025,col='#e4c382')=>bar(cloth(a,b,.018),cloth(c,d,.018),w,col,M.cloth);
      for(let i=0;i<6;i++){
        const x=i/6,y=(i+1)/6,h=2.84+.311*(1-abs(x*2-1)),k=2.84+.311*(1-abs(y*2-1));
        for(let j=0;j<9;j++){
          const a=j/9,b=(j+1)/9;
          m.quad(cloth(x,h*a),cloth(y,k*a),cloth(y,k*b),cloth(x,h*b),tone('#527276',.928+.111*H(i,j)),M.cloth);
        }
        stitch(x,h-.129,y,k-.129,.019);
        if(i===0||i===5){
          const c=i===0?x+.068:y-.068;
          bar(cloth(c,.116),Q(.41,.504+c*1.147,1.261),.039,joint,M.cloth);
          for(let j=0;j<7;j++)stitch(c,.201+.374*j,c,.438+.374*j,.013);
        }
      }
      for(const q of [-1,1]){
        stitch(.5,.393,.5+q*.283,1.261,.028);
        stitch(.5+q*.307,1.279,.5+q*.197,1.916,.031);
        stitch(.5+q*.226,2.21,.5,2.598,.037);
      }
      for(let j=0;j<=3;j++){
        const a=.308-.033*j,h=1.278+j*.21;
        stitch(.5-a,h,.5+a,h,j===0?.042:.021);
      }
      stitch(.5,1.288,.5,1.912,.024);
    }
    // 西隘十二块踏石由 ravineSill 在这里的原岩三角面上逐块找平。
    const first=RAMPS[0];
    for(let i=0;i<4;i++){
      if(cut&&cut.lv<i)continue;
      const p=i*PI/2,h=Z[i],start=p+first.pad,end=p-first.pad;
      const u=first.r0,v=i?edge+.06:9.542;
      for(let j=0;j<3;j++){
        const a=mix(start,end,j/3),b=mix(start,end,(j+1)/3);
        tread(a,b,u,v,h,.941,i*5+j,i===0);
      }
      // 两根挑梁在梯口和廊圈交搭。端枋把两处扶手柱脚锁到同一块木料上。
      for(const a of [start,end]){
        m.stem(radial(a,u+.142,h-.871),radial(a,edge+.421,h-.574),.136,.162,joint,M.plank,7);
        if(i>0)m.stem(radial(a,u+.469,h-.844),radial(a,edge+.235,h-2.647),.092,.139,wood,M.plank,7);
        if(i>0)m.stem(radial(a,edge+.235,h-2.835),radial(a,edge+.235,h-.385),.148,.149,joint,M.plank,7);
      }
      m.stem(radial(start,u+.153,h-.867),radial(end,u+.153,h-.867),.139,.143,joint,M.plank,7);
      if(i)for(const f of [1.514,3.168]){
        const d=f>2?.052:.024;
        m.stem(radial(start,u+.039,h+f),radial(end,u+.039,h+f),d,d,f>2?wood:joint,M.plank,6);
      }
      if(!i||i===3){
        const a=i?end:start;
        const rr=u+.039+(i?0:gateInset);
        wallPost(a,rr,h,h+3.168,false);
        for(const f of [1.514,3.168]){
          const d=f>2?.052:.024;
          m.stem(radial(a,rr,h+f),radial(a,v-.109,h+f),d,d,f>2?wood:joint,M.plank,6);
        }
        wallPost(a,v-.109,h,h+3.168,true);
      }
    }
  return head;
  }
  function build(m,o,F){
    if(o.cut?.focus)return;
    const sw=m.sway;
    m.pk(0);
    const rimStart=m.p.length;
    const soilRows=earth(m);
    const rimEnd=m.p.length;
    const ceiling=switchback(m,o,F);
    P.DEW_HOUSE?.build(m,o);
    P.RAVINE_SILL?.build(m,o,F,rimStart,rimEnd,ceiling);
    P.RAVINE_GROVE?.build(m,o,soilRows);
    m.pk(0);m.sway=sw;
  }
  P.RAVINE_ART={earth,switchback,build,stoneBed};
  (P.geometryModules||={}).ravine=loadRavine;
})();
