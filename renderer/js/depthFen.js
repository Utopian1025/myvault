// 湿地。叶碗和雨槽顺着水流逐级展开，灌满后由唇边低口向下滴。
// 静态外形与近处活动物共用一批生长点。L.fenData 只含可传给主线程的普通数据。
(function loadDepthFen(){
  'use strict';
  const P=window.PP,G=P.g3,M=G.MAT,K=2.83/1.155;
  const {abs,min,max,sin,cos,hypot,atan2,sqrt,floor,PI}=Math,T=2*PI;
  const frac=v=>v-floor(v),noise=(s,i=0)=>frac(sin(138.37*s+16.71*i+3.043)*57611.119);
  const clamp=x=>min(1,max(0,x)),ease=(a,b,x)=>(x=clamp((x-a)/(b-a)),x*x*(3-2*x));
  const lerp=(a,b,t)=>a+(b-a)*t;
  const color=c=>typeof c==='string'?G.hex(c):c;
  const tint=(c,k)=>color(c).map(f=>min(1,f*k));
  const mix=(a,b,t)=>(b=color(b),color(a).map((x,i)=>lerp(x,b[i],t)));
  const add=(p,x=0,y=0,z=0)=>[p[0]+x,p[1]+y,p[2]+z];
  const step=(p,a,r,z=0)=>add(p,r*cos(a),r*sin(a),z);
  const axes=(p,a)=>(x,y,z=0)=>add(p,x*cos(a)-y*sin(a),x*sin(a)+y*cos(a),z);
  const shift=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)];
  const away=(p,q)=>hypot(p[0]-q[0],p[1]-q[1],(p[2]-q[2])/K);
  const unit=(x,y,z)=>{const n=hypot(x,y,z)||1;return [x/n,y/n,z/n];};
  const node=(L,u,v,h=0)=>{const z=L.ground(u,v);return z==null?null:[u,v,z+h];};
  const cord=(m,line,r,s,c,k=5,mt=M.flat)=>P.CITY.rootLine(m,line,r,s,c,mt,k);
  function pear(m,p,r,h,c,k=6,mat=M.flat,lean=0){
    const bot=add(p,0,0,-h),top=add(p,lean,0,h);
    for(let i=0;i<k;i++){
      const a=i*T/k,b=(i+1)*T/k,q=step(p,a,r,-.14*h),s=step(p,b,r,-.14*h);
      const z=t=>unit(cos(t),sin(t),-.071),u=z(a),v=z(b);
      const bright=tint(c,.937+.094*cos(a)),wet=tint(c,.707);
      m.triN(bot,s,q,[0,0,-1],v,u,wet,bright,bright,mat);
      m.triN(top,q,s,[0,0,1],u,v,tint(c,1.147),bright,bright,mat);
    }
  }

  // 花蕾和虫卵都用张紧的果皮轮廓。外壳的反光要沿着弧面走，避免近看是两只相接的棱锥。
  function pod(m,p,r,h,c,k=7,mat=M.flat,lean=0){
    const point=(a,j)=>{
      const radius=r*[0,.764,1,.734,0][j];
      const z=[-1,-.592,.057,.704,1][j];
      return {
        p:add(p,radius*cos(a)+lean*(z+.56)*.557,radius*sin(a)*.911,z*h),
        c:tint(c,[.569,.717,.918,1.072,1.179][j]),
        n:unit(radius*cos(a),radius*sin(a),z*r)
      };
    };
    const tri=(a,b,c)=>m.triN(a.p,b.p,c.p,a.n,b.n,c.n,a.c,b.c,c.c,mat);
    for(let i=0;i<k;i++){
      const a=i*T/k,b=(i+1)*T/k;
      let l=point(a,0),r=point(b,0);
      for(let j=1;j<=4;j++){
        const u=point(a,j),v=point(b,j);
        if(j>1)tri(l,r,u);
        if(j<4)tri(u,r,v);
        l=u;r=v;
      }
    }
  }
  function reedHead(m,p,tip,s,c){
    const radius=.034+.012*noise(s);
    const color=mix(c,'#ad7950',.28);
    cord(m,[p,shift(p,tip,.172),shift(p,tip,.864),tip],radius*.861,radius*.81,color,7,M.moss);
    for(let i=0;i<7;i++){
      const a=i*2.399+s,q=shift(p,tip,(i+1.4)/10);
      const x=step(q,a,radius*.905);
      m.tri(step(q,a-.41,radius),step(q,a+.41,radius),add(x,.021,.013,.085),i%3===0?'#d4b285':'#815535',M.flat);
    }
    cord(m,[tip,add(tip,.016,.009,.103)],.01,.003,'#c9aa76',3);
  }
  // 正面留出开水。背水处压低一片沉积泥台，枯叶和须根在水面下还能看到。
  function loam(m,L,p,s){
    const A=axes(p.q,s*.79),z=p.z,n=14;
    const edge=(a,j)=>{
      const r=[.996,.828,.551,0][j]*(1+.087*sin(3*a+s)+.041*cos(a*5+s));
      const q=A(r*cos(a),.817*r*sin(a),0),floor=L.ground(q[0],q[1])??z;
      q[2]=lerp(floor-.113,p.wl-.139,[0,.517,.938,1][j])+.043*sin(5*a+s)*r;
      return q;
    };
    for(let i=0;i<n;i++){
      const a=T*i/n,b=T*(i+1)/n;
      for(let j=0;j<2;j++){
        const k=tint(j?'#4a5443':'#4c4a3a',.814+.214*noise(i,4));
        m.quad(edge(a,j),edge(b,j),edge(b,j+1),edge(a,j+1),k,M.moss);
      }
      m.tri(edge(a,2),edge(b,2),edge(a,3),'#455546',M.moss);
      if(i%2===1){
        const q=edge(a,1),b=step(q,a,.093,.161);
        for(let j=0;j<3;j++){
          const root=step(b,a+.38*j,.17*noise(i,j),-.106);
          cord(m,[root,shift(root,q,.66),add(q,.148*sin(a),.116*cos(a),-.236)],.019,.006,'#5e452d',4);
        }
      }
    }
  }

  const fern=['#4b7057','#405f4e','#345952','#547058','#446456'];
  const baseLeaf=(i)=>fern[i%fern.length];
  // 一枚长实叶上的沟脊和叶尖。水岸腐朽的叶子从一侧边缘缺损，叶尖卷向下游。
  function blade(m,p,a,w,h,lean,c,seed,old=false,k=5){
    // 近地叶鞘在肩部最宽。用偏圆的叶耳包住叶尖，不把贴茎老叶拉成折角的针。
    const sheath=k>6,fan=k===7,spin=sin(seed*3.643),curveAt=t=>sheath?.594*t+.203*(1.-cos(PI*t)):t;
    const A=axes(p,a),row=f=>{
      const b=f*f,curve=f*(1-f),ripple=sheath?.171*sin(4.193*f+seed)*curve:0;
      const x=lean*(.381*f+.619*b+ripple+(sheath?.291*spin*f*curve:0));
      const span=w*(.036+Math.pow(max(0,sin(PI*f**(sheath?.943:.937))),sheath?.521:.419))*
        (.943-.114*f-.086*sin(seed+f*4.937))*(fan?1.143:sheath?1.193:1);
      const y=w*(.36*sin(seed+2.671*f)*f+(fan?.41*sin(f*1.713)*spin:sheath?.607*spin*sin(4.193*f):0));
      const sag=old?(sheath?2.674+.559*noise(seed,81):3.674):fan?1.672+1.328*noise(seed,3):1.194;
      const z=h*f-h*max(0,f-.577)**2*sag+(sheath?.665:.324)*w*sin(4.49*f+seed)*curve;
      const line=A(x,y,z+w*sin(PI*f)*(fan?.158:sheath?.254:.21));
      const side=d=>{
        const roll=fan?.133:sheath?.208*sin(seed*1.378-d*2.+6.13*f):0;
        return A(x+(.13+roll)*span*d,y+span*d*(old&&d<0?(sheath?1.-.252*ease(.419,.884,f):f>.62?.523:1):1),
          z+d*span*cos(seed+2.54*f)*(fan?.393:sheath?.713:.64)+(sheath?.207*span*cos(d*1.39+f*6.717+seed):0));
      };
      const near=side(-1),far=side(1);
      if(!fan)return [near,line,far];
      // 半展的腋芽让中脉、肩线、下卷的侧缘分别受力。迎风侧蜷起，另一侧向水面舒展。
      const shoulder=(edge,d)=>{
        const q=shift(line,edge,.548),arc=span*(.232+.122*sin(seed+3.71*f+d*.918));
        return step(q,a,-arc*(.185+.316*d*cos(4.193*f+seed)),arc*K*.787);
      };
      return [near,line,far,shoulder(near,-1),shoulder(far,1)];
    };
    // 叶柄和卷边是实面，阔叶的脉序要留住两侧，不能裁成几把分开的尖叶。
    const w0=w,shear=cos(seed*3.913);
    const uv=(d,t)=>0x200000+0x30000+Math.round(255*t)*256+Math.round(4*t)*0x40000+
      128+Math.round(d*73*max(0,sin(PI*t**.836))**.741);
    const tri=(v,w,x,u0,u1,u2,paint)=>{
      if(sheath){
        const N=code=>{
          const t=floor(code/256)%256/255,d=(code%256-128)/79;
          const slope=(h*(1.-2*max(0,t-.577)*(old?2.95:fan?2.259:1.194))+(fan?.158:.254)*w0*PI*cos(PI*t))/(K*lean*(.381+1.238*t));
          const turn=(fan?.235:.413)*sin(4.193*t)*spin,twist=.517*shear*cos(2.54*t+seed)+d*(fan?1.17:.737);
          return unit(-slope*cos(a+turn)-twist*sin(a+turn),-slope*sin(a+turn)+twist*cos(a+turn),1);
        };
        const col=code=>tint(paint,.884+.191*abs(code%256-128)/96+.084*sin(seed+code*.000311));
        m.triN(v,w,x,N(u0),N(u1),N(u2),col(u0),col(u1),col(u2),M.leaf);
      }else m.tri(v,w,x,paint,M.leaf);
      const i=m.w.length-3;
      m.w[i]=u0;m.w[i+1]=u1;m.w[i+2]=u2;
    };
    let q=row(0);
    for(let j=1;j<=k;j++){
      const f=curveAt(j/k),t=curveAt((j-1)/k),s=row(f),col=tint(c,.429+.458*f);
      for(const d of [-1,1]){
        const i=1+d,paint=tint(col,d===1?1.085:.945);
        if(fan){
          const b=d<0?3:4,u=d*.548;
          tri(q[1],s[1],q[b],uv(0,t),uv(0,f),uv(u,t),paint);
          tri(q[b],s[1],s[b],uv(u,t),uv(0,f),uv(u,f),paint);
          tri(q[b],s[b],q[i],uv(u,t),uv(u,f),uv(d,t),paint);
          tri(q[i],s[b],s[i],uv(d,t),uv(u,f),uv(d,f),paint);
          continue;
        }
        tri(q[1],s[1],q[i],uv(0,t),uv(0,f),uv(d,t),paint);
        tri(q[i],s[1],s[i],uv(d,t),uv(0,f),uv(d,f),paint);
      }
      q=s;
    }
    return q[1];
  }
  // 叶脉从内侧茎窝向外放射。排水口不做成一圈匀高的圆边。
  function bowl(m,p,r,a,seed,n,live=true){
    const A=axes(p,a),h=K*r,angle=seed*1.627,wide=r>3.37;
    const slope=.211+.463*noise(seed,512),lean=.471+.473*noise(seed,994);
    // 背水侧长出两片不对称圆耳。叶片扭转同时带动内外表面，防止唇下露空。
    const bleach=noise(seed,124),phase=angle*1.134;
    const top=mix('#39654c','#83a454',noise(seed,3)),bottom=mix(wide?'#416953':'#436548','#849453',noise(seed,9));
    const lip=mix('#86994d','#b7b769',noise(seed,7)),rib=mix('#789054','#b6bf7b',bleach);
    const crest=PI+.48*sin(phase),depth=.225+.138*noise(seed,18);
    const side=sin(phase)>.0?1:-1,tilt=1.317+.853*noise(seed,579);
    const cleft=side*(.744+.695*noise(seed,817));
    function section(s,j){
      const t=s+.067*(sin(4*s+angle)-sin(angle))+.038*(sin(6*s+phase)-sin(phase));
      const throat=ease(.802,1,cos(t)),lobe=sin(4*t+angle)*.051+cos(7*t+angle)*.037;
      const waves=wide?(.064*sin(2.*t+angle)+.083*cos(3.*t+.861*angle))*sin(t*.5)**2:0;
      const ear=ease(.789,1,cos(t-crest)),shelter=1.-throat;
      const fold=max(0,-cos(.5*n*s)),flare=.53+.47*cos(t+phase);
      const bay=(wide?.074:.047)*shelter*max(0,sin(3*t+angle))**5;
      const pleat=(wide?.043:.029)*shelter*fold*(1+.54*flare);
      const margin=.017*shelter*sin(n*s+phase)*sin(n*s*.5);
      const bend=1+waves+lobe+.071*cos(t+angle)+throat*(wide?.063:.097)-
        (bay+pleat+depth*ear+margin)*[0,.48,.957,1,1,1,1,.989,.948,.627,0][j];
      // 叶槽和出水唇是同一张叶膜。近水小株原有叠叶的水平落点保留。
      const lipWidth=wide?0:(.067-.022*bend)*throat*[0,.137,.411,.794,1,.323,.193,.058,0,0,0][j];
      // 光从一边来，老叶被雨撕出不对称的湾，蓄水带以下仍是连续的槽。
      const gap=wide?shelter*(.221*ease(.79,1.,cos(t-cleft))+.173*ease(.91,1.,cos(t+cleft*1.42))):0;
      const fan=wide?max(.513,min(1.119,1.-gap-.294*ear+.113*sin(t*2.+phase)+.048*sin(t*4.-angle))):1.;
      const width=[0,.274,.681,.928,1,.978,.944,.759,.532,.157,0][j]*bend*fan+lipWidth;
      const v=[-.324,-.183,-.093,-.031,.073,.113,.065,.008,-.041,-.069,-.081][j];
      const cut=[0,0,.039,.103,wide?.182:.206,.155,.077,.019,0,0,0][j]*throat;
      const drift=shelter*sin(2*t+phase)*[0,.092,.089,.082,.079,.079,.081,.082,.085,.072,0][j];
      const x=r*width*cos(t+drift),y=r*width*sin(t+drift)*(.844+.074*cos(angle));
      const wave=width*(.018*sin(5*t)+.014*sin(3*t+angle));
      const wind=wide?ease(-.166,1.,cos(t+side*tilt)):0;
      const skirt=wide?shelter*(.102*slope*(1.-cos(t))+.061*lean*sin(3*t+.344*angle)+
        (.174+.219*lean)*wind+.021*sin(8*t+phase)):0;
      const crimp=shelter*fold*((wide?.059:.035)+.021*flare);
      const curve=wide?[0,0,0,.265,.639,.682,.547,0,0,0,0]:[0,.061,.192,.574,.854,.854,.712,0,0,0,0];
      const z=v-cut+wave+curve[j]*(skirt+crimp);
      return A(x,y,h*(j===7?max(-.018,z):j===8?min(-.023,z):j===2?min(-.072,z):z));
    }
    const ring=[],nm=[],sh=[];
    for(let j=0;j<11;j++){
      ring[j]=[];nm[j]=[];sh[j]=[];
      for(let i=0;i<n;i++){
        const t=i*T/n,u=cos(t+a),v=sin(t+a);
        const speed=[0,.264,.384,.586,.927,.634,-.551,-.479,-.071,-.098,0][j];
        const norm=unit(u*speed,v*speed,[-1,-1,-.923,-.462,-.13,1,.85,.939,1,1,1][j]);
        const pale=.938+.107*noise(seed+i,j);
        ring[j][i]=section(t,j);nm[j][i]=norm;
        const d=j<4?bottom:j<6?lip:top;
        const age=wide?max(0,cos(t-angle)*.914+sin(6*t+angle)*.244)*.438:0;
        const edge=j===3||j===4||j===5?mix(d,'#946534',age):d;
        sh[j][i]=tint(edge,[.59,.841,.948,1.02,1.091,1.071,1.038,.991,.921,.821,.795][j]*pale);
      }
    }
    // 整体抹平硬折。小株避开接水缺口两侧，保持下雨时叠叶的溢流落点。
    for(const j of [2,3,4,5,6,7,8]){
      const source=ring[j].slice();
      for(let i=wide?0:2;i<(wide?n:n-1);i++)ring[j][i]=shift(source[i],shift(source[(i+n-1)%n],source[(i+1)%n],.5),wide?.281:.177);
    }
    // 叶耳抬起后用周围四个接点重算法线，让亮带随每条褶的弧度转弯。
    if(wide)for(let j=1;j<9;j++)for(let i=0;i<n;i++){
      const a=ring[j][(i+n-1)%n],b=ring[j][(i+1)%n],c=ring[j-1][i],d=ring[j+1][i];
      const x=b[0]-a[0],y=b[1]-a[1],z=(b[2]-a[2])/K;
      const u=d[0]-c[0],v=d[1]-c[1],w=(d[2]-c[2])/K;
      const n0=unit(y*w-z*v,z*u-x*w,x*v-y*u);
      nm[j][i]=unit(...shift(nm[j][i],n0,.647));
    }
    // 局部坐标沿叶脉收拢到叶柄。左右两半分开取样，叶片转向时细脉仍接住实体肋条。
    const length=[0,.274,.681,.928,.974,1,.944,.759,.532,.157,0];
    const uv=(i,j)=>[(1-abs(i%2-1))*length[j],length[j],0];
    const tri=(i,j,k,l,s,t)=>{
      m.triN(ring[j][i],ring[l][k],ring[t][s],nm[j][i],nm[l][k],nm[t][s],
        sh[j][i],sh[l][k],sh[t][s],j<5?M.flat:M.moss);
      m.gardenUV(2,uv(i,j),uv(k,l),uv(s,t));
    };
    // 唇缘半格一道次波。内外两圈共用同一批接点，背面也没有单独贴上去的缺口。
    const lipPair=(i,j,k)=>{
      const t=i+.5;
      // 用肩线约束凹口厚度，急弯里中间唇不能回卷穿过相邻的叶腹。
      ring[j][t]=shift(shift(ring[j][i],ring[j][k],.5),section(t*T/n,j),.392);
      nm[j][t]=unit(...shift(nm[j][i],nm[j][k],.5));
      sh[j][t]=mix(sh[j][i],sh[j][k],.5);
    };
    for(let i=0;i<n;i++){
      const k=(i+1)%n;
      const mid=i+.5;
      lipPair(i,4,k);lipPair(i,5,k);
      for(let j=0;j<10;j++){
        if(j===3){
          tri(k,3,i,3,mid,4);tri(i,3,i,4,mid,4);tri(k,3,mid,4,k,4);
        }else if(j===4){
          tri(mid,4,i,4,mid,5);tri(i,4,i,5,mid,5);tri(k,4,mid,4,k,5);tri(mid,4,mid,5,k,5);
        }else if(j===5){
          tri(i,5,i,6,mid,5);tri(mid,5,i,6,k,6);tri(k,5,mid,5,k,6);
        }else{
          if(j)tri(k,j,i,j,k,j+1);
          if(j<9)tri(i,j,i,j+1,k,j+1);
        }
      }
      // 主脉嵌在实际网格弧线上，两边同叶面接合后逐渐收束。二级脉沿膜面 UV
      // 分叉，绝不从凹下的叶缘或迎光面穿出。
      if(i%2===0){
        const side=(j,d)=>{
          const e=ring[j][i],q=ring[j][(i+d+n)%n];
          return shift(e,q,[0,.187,.093,.044,.011][j]);
        };
        const ribAt=j=>add(ring[j][i],0,0,-r*[0,.053,.028,.012,0][j]);
        const dark=tint(rib,.812+.079*noise(seed,i)),light=tint(rib,1.125+.097*noise(i,seed));
        for(const d of [-1,1]){
          const col=d>0?dark:light;
          m.tri(ring[0][0],ribAt(1),side(1,d),col,M.flat);
          for(let j=1;j<3;j++){
            const s=side(j,d),t=side(j+1,d),q=ribAt(j),e=ribAt(j+1);
            if(j<2)m.quad(s,q,e,t,tint(col,.906+.074*j),M.flat);
            else m.tri(s,q,ring[j+1][i],tint(col,1.026),M.flat);
          }
        }
      }
    }
    const wet=p[2]-.019*h;
    if(live){
      // 叶内水面依次切过实际径向边、斜边，避免翘动的内壁从平水线中露出缺口。
      const center=[p[0],p[1],wet],edges=[];
      for(let i=0;i<n;i++){
        const q=ring[7][i];
        for(const b of [ring[8][i],ring[8][(i+1)%n]])
          edges.push(shift(q,b,clamp((wet-q[2])/(b[2]-q[2]))));
      }
      for(let i=0;i<edges.length;i++){
        const up=[0,0,1],col=G.hex('#739983'),inner=G.hex('#658777');
        m.triN(center,edges[i],edges[(i+1)%edges.length],up,up,up,inner,col,col,M.lake);
      }
    }
    const tip=ring[wide?3:4][0];
    // 出水处和背光时的叶缘用同一个下唇点，避免另贴深色的斜面。
    return {tip,wet,root:ring[0][0],rim:ring[3],p,r,a};
  }

  // 叶碗在膨大的叶柄上生长，风吹后向水中央低垂。背部浅脉和裂口从下层也能辨认。
  function plant(m,L,F,p,a,r,height,seed,top){
    const source=node(L,p[0],p[1],-.279),q=step(p,a,.217*r,height);
    const A=axes(p,a);
    const calyx=bowl(m,q,r,a,seed,top?24:16);
    cord(m,[source,A(-.126*r,-.069*r,height*.201),A(-.024*r,.019*r,height*.476),
      add(calyx.root,0,0,.045)],.196*r,.127*r,'#596447',9,M.moss);
    for(const d of [-1,1]){
      const vein=[A(-.093*r,-.027*r,height*.35),A(.119*r,.031*d*r,height*.639),A(.257*r,.121*r*d,height-.51*r)];
      cord(m,vein,.042*r,.016*r,d>0?'#9c7548':'#a4a05a',5);
      for(let j=0;j<(top?3:2);j++){
        const b=a+d*(1.04+j*.976),s=step(p,b,.843*r),root=node(L,s[0],s[1],-.142);
        if(!root)continue;
        const start=A(-.07*r,0,.397*height);
        const bend=step(start,b,.19*r,-height*.221),knee=step(root,b+PI,.35*r,.721+.152*sin(seed));
        cord(m,[start,bend,knee,root],.158*r,.027*r,j===1?'#554335':'#4e483b',6,M.moss);
        const old=shift(bend,knee,.361);
        blade(m,old,b+.311,.127*r,.246*height,.321*r,'#645537',seed+j,true,4);
        blade(m,p,b+.648,.238*r,.423*height,r*.894,baseLeaf(j+1),seed+j,j===1,5);
      }
    }
    const stalk=add(p,0,0,.711*height);
    if(top)for(let j=0;j<3;j++){
      const b=a+1.57+j*1.572;
      const tip=blade(m,stalk,b,.209*r,.183*height,r*.676,baseLeaf(j),j*.614);
      pear(m,tip,.019,.048,'#d2cd9f');
    }
    F.solid(p,1.38*r,height+.438*r);
    F.data.leaves.push({p:q,tip:calyx.tip,wet:calyx.wet,r,seed});
    return calyx;
  }
  function waterCourses(m,L,F){
    for(const [i,w] of L.sheets.entries()){
      // 以地表雨水的真实浅滩寻位。下碗接住上碗的滴水，末滴必须能落到同一处潭面。
      const rich=[0,1,4,5,8,11].includes(i);
      let groups=0;
      for(let j=0;j<26&&groups<(rich?3:2);j++){
        const s=87*i+j*.826+2,a=s*2.399,minR=min(w.rx,w.ry);
        const r=min(minR*.309,1.736+1.017*noise(s,1)),throat=a+PI;
        const e=.538+.282*noise(s,9),x=w.x+cos(a)*w.rx*e,y=w.y+sin(a)*w.ry*e;
        if(!F.room(x,y,1.459*r)||F.darkens(x,y,1.416*r))continue;
        const base=node(L,x,y,-.035);
        if(!base||L.roof(x,y)-base[2]<10.63)continue;
        const radius=r*.576;
        const lower=step(base,throat,1.417*r),root=node(L,lower[0],lower[1],-.036);
        const left=throat+(noise(s,5)>.5?.328:-.328);
        const tier=rich&&root&&!F.darkens(root[0],root[1],1.4*radius)&&F.room(root[0],root[1],1.548*radius,false)&&
          L.water(root[0],root[1])!=null;
        const h=(tier?6.843:3.51)+noise(s,3)*(tier?3.179:2.851),q=plant(m,L,F,base,throat,r,h,s,true);
        const basin=tier?plant(m,L,F,root,left,radius,2.315+.599*noise(s,57),s+7.61,false):null;
        if(basin){
          const landing=[q.tip[0],q.tip[1],basin.wet+.012];
          F.data.runoff.push({from:q.tip,to:landing,seed:s,double:true});
        }
        const last=basin||q;
        const z=L.water(last.tip[0],last.tip[1]);
        if(z!=null&&z<last.tip[2]-.617)F.data.runoff.push({from:last.tip,to:[last.tip[0],last.tip[1],z+.029],seed:s+71});
        if(groups===0){
          const bud=step(base,a+1.009,r*.58);
          const footing=node(L,bud[0],bud[1],-.07);
          if(footing)lantern(m,L,F,footing,throat-.972,1.845+r*.863,s+7);
        }
        groups++;
      }
      // 收光的褐色花序、孢纹与苔色跟水痕走，背风岸边多，中央通道没有大叶挡路。
      for(let j=0;j<10;j++){
        const a=j*2.393+i,e=.719+noise(j,i)*.216;
        const x=w.x+cos(a)*w.rx*e,y=w.y+sin(a)*w.ry*e;
        const loc=node(L,x,y,-.087);
        if(!loc||!F.room(x,y,.914))continue;
        const seed=i*59+j;
        if(j%3===1)rushes(m,loc,a,.69+.144*noise(seed),seed,4);
        else if(j%3===0){
          mound(m,loc,.612,.396,seed);
          F.data.fens.push([x,y,L.water(x,y)??loc[2]+.384]);
        }else{
          const v=L.water(x,y);
          if(v!=null&&v-loc[2]>.146)duckweed(m,[x,y,v],a,.372,seed);
        }
      }
    }
  }
  function mistFlower(m,p,a,h,f,fine){
    // 花瓣从花轴上的同一个点展开，近花的下侧蜜囊较长，背面能看见深色萼斑。
    const A=axes(p,a),w=.089*h,long=(.59+.37*f)*w,r=w*(.38+.32*f);
    const tip=A(long,0,(1.42-.359*f)*w);
    const middle=A(.524*long,0,.661*w);
    const gold=mix('#aa5538','#ffbc65',f),heart=tint(gold,.797),pale=mix('#d38045','#ffe396',f);
    const sides=fine?5:3;
    for(let i=0;i<sides;i++){
      const t=T*i/sides;
      const v=sin(t),u=cos(t);
      const q=step(middle,a+t,r*.8,.264*w*v);
      const left=step(tip,a+t-.761,r*(.715+.352*f),.216*w*u);
      const right=step(tip,a+t+.294,r*(.717+.312*f),.288*w*u);
      m.tri(p,q,middle,heart,M.flat);
      m.tri(middle,q,right,gold,M.flat);
      if(fine){
        m.tri(q,left,right,tint(gold,1.046),M.flat);
        m.tri(left,step(tip,a+t,1.148*r,.417*w),right,pale,M.flat);
      }
    }
    if(fine){
      const b=A(.616*long,.906*r,-.469*w);
      m.tri(p,b,step(middle,a+.734,.864*r,.024*w),'#84513b',M.flat);
      m.tri(p,b,step(middle,a-.686,.864*r,.028*w),'#917041',M.flat);
      pear(m,tip,.014*h,.036*h,pale,4);
    }
  }
  function lantern(m,L,F,p,a,h,s){
    const tip=step(p,a,.246,h),perch=add(tip,0,0,.328);
    // 暖色穗状花先从下方向上开，摇着的上梢供沼蜓落脚。贯穿的细茎同时承住最高一枚花芽。
    cord(m,[p,step(p,a+.192,.071,h*.316),add(tip,0,0,-.558),add(perch,0,0,-.048)],.041,.019,'#82924e',5);
    for(let i=0;i<9;i++){
      const u=add(tip,0,0,(i-6)*.089),dir=a+i*2.393;
      if(i===0||i>6){
        const x=step(u,dir,.029,.066);
        pod(m,x,i?.044:.031,.089,i>0?'#eeb676':'#875039',5,M.flat,.044*cos(dir));
      }else mistFlower(m,u,dir,.871+.461*noise(s,i),1-abs(4-i)/4,true);
    }
    F.data.perches.push({p:perch,s});F.mark(perch,1.576);
  }
  function rushes(m,p,a,h,s,n){
    const B=P.BOTANY;
    for(let j=0;j<n;j++){
      const x=step(p,j*2.417,.21*noise(s,j)),b=a+.647*j+noise(s,j+30),old=j%4===1;
      const k=.814+.635*noise(s,11+j);
      if(j===0){
        const tip=blade(m,x,b,.086*h,(2.151+k)*h,.485*h,baseLeaf(j),s,false,4);
        const end=add(tip,0,0,.453*h);
        cord(m,[tip,end],.052*h,.041*h,'#9a6540',5);
        cord(m,[end,step(end,.144,0,.106*h)],.013*h,.002,'#d5b78b',3);
      }else{
        B.leaf(m,x,b,(old?.914:.583)*h,(old?.714:1.277+k)*h,
          (old?4.358:1.749)*h,.151*h,'#294238',old?'#9b7544':baseLeaf(j),s+j,3,2,3);
      }
    }
  }
  function mound(m,p,r,h,s,living=false){
    const tint0=mix('#365347','#5c774a',noise(s,2));
    for(let j=0;j<8;j++){
      const a=j*T/8,b=(j+1)*T/8;
      const at=(t,i)=>step(p,t,r*(.836+.181*sin(3*t+s))*[1,.881,.577,0][i],h*[-.526,.521,.953,1.042][i]);
      for(let i=0;i<2;i++)m.quad(at(a,i),at(b,i),at(b,i+1),at(a,i+1),i?tint(tint0,.903):'#70513d',i?M.moss:M.soil);
      m.tri(at(a,2),at(b,2),at(a,3),tint(tint0,.986+.086*sin(j)),M.moss);
      if(living){
        const shoe=add(p,0,0,-.719*h);
        m.tri(at(b,0),at(a,0),shoe,tint('#503629',.749+.172*noise(s,j)),M.soil);
        const root=at(a,1);
        P.BOTANY.leaf(m,root,a+.622,.142,-.099,.372,.061,'#26352b',j%2?'#586738':'#6b7441',j,3,3,1);
      }
      const bud=at(a,2);
      for(let k=0;k<2;k++){
        const left=step(bud,a+.623*k,r*.186),right=step(left,a+1.571,.049*r);
        m.tri(bud,right,add(left,0,0,h*(.163+.38*noise(s,j+k))),k?'#829f5c':'#b7bd77',M.flat);
      }
    }
  }
  function duckweed(m,p,a,r,s){
    for(let j=0;j<5;j++){
      const q=step(p,a+j*2.396,r*.71*noise(j,s),.032+.009*j),w=r*(.128+.291*noise(j+71,s));
      for(let k=0;k<6;k++){
        const t=T*k/6,u=T*(k+1)/6;
        m.tri(q,step(q,t,w,.018),step(q,u,w,.024),tint('#6e955a',.854+.262*noise(s,k+j)),M.leaf);
      }
    }
  }

  // 幼生水槽由一片尚未脱落的老叶卷成。主脉两边托着较浅的半片叶面，入口左侧缺了一角。
  // 中心的扁凹面承住卵，外侧才是水道。杯中的余水有自己的水位，不能让游虫漂在空气里。
  const matZ=.044,filmZ=.187;
  function broodLeaf(m,p){
    const center=[p.u,p.v,p.wl],n=26,A=axes(center,-.472);
    const ring=(i,j)=>{
      const t=T*i/n;
      const torn=ease(.572,.991,sin(3*t+1.732))*.039+.019*sin(9*t);
      const r=[0,.557,.675,.682,.713,.746,.723,.581,0][j];
      const offset=j===0||j===8?0:j<=3?.017*max(0,j-1):1;
      const spread=r+offset*(.055*sin(2*t)-torn);
      const height=[matZ,matZ,.117,filmZ,.273,.264,.133,-.047,-.127][j];
      const z=height+offset*(.068*cos(4*t)+.068*sin(2*t)-.526*torn);
      return A(spread*cos(t),spread*sin(t)*.909,j===4?max(filmZ+.019,z):z);
    };
    const colors=['#334e37','#4e6135','#677746','#789557','#9a9d61','#655237','#704637','#674339','#422f28'];
    for(let i=0;i<n;i++){
      const k=(i+1)%n;
      for(let j=0;j<8;j++){
        const a=ring(i,j),b=ring(k,j),c=ring(k,j+1),d=ring(i,j+1);
        const col=tint(colors[j],.817+.22*noise(i,3));
        if(j)m.tri(c,b,a,col,j>3?M.flat:M.moss);
        if(j<7)m.tri(d,c,a,tint(col,1.044),j>3?M.flat:M.moss);
      }
      if(i%2===1){
        const a=ring(i,1),b=ring(i,3),v=ring(i,4),d=shift(a,ring(k,1),.212);
        m.tri(add(a,0,0,.016),b,d,'#8f955d',M.flat);
        m.tri(v,b,shift(v,ring(k,4),.21),'#b4a767',M.flat);
      }
      const h=add(center,0,0,filmZ);
      m.tri(h,ring(i,3),ring(k,3),'#859b76',M.lake);
    }
    cord(m,[add(p.q,0,0,-.19),add(center,.14,.098,-.341),add(center,0,0,-.078)],.075,.052,'#59643a',7);
  }

  function sedge(m,F,L,p){
    const base=p.q,level=p.wl;
    loam(m,L,p,p.at+161.81);
    // 褪色茎秆围着工作点留出一个缺口，西侧供主角走近。外侧叶根都埋在泥面下。
    for(let i=0;i<9;i++){
      const a=(i-4)*.524+.113*sin(7.189*i),q=step(base,a,.574+.192*noise(i,81));
      const root=node(L,q[0],q[1],-.072);
      if(!root)continue;
      if(i%3!==2)mound(m,root,.199+.083*noise(7,i),.374+.248*noise(i,31),i);
      for(let j=0;j<4;j++){
        const k=i*4+j,r=step(root,k*2.399,.104,.103);
        P.BOTANY.leaf(m,r,a+1.542+j*1.672,.23+.112*noise(i,j),1.09+.496*noise(j,i),
          .784,.117,'#243c38',i%3===0?'#785b3a':'#557955',k,j===1?0:j===3?1:2,j%2===0?3:4,2);
      }
      if(p.at===0||p.at===1&&i%2===0){
        for(let k=0;k<4;k++){
          const dir=a+1.46+k*1.39,H=(p.at?.83:1.622)+noise(43+i,k);
          const old=k===2;
          blade(m,root,dir,.053,H,.241,old?'#b38258':baseLeaf(k),31+i*k,old);
        }
        if(i%3===1&&p.at===0){
          const tip=add(root,.128,.093*cos(i),2.271+.994*noise(i,9)),head=add(tip,.023,.064*cos(i),.651);
          cord(m,[root,shift(root,tip,.51),tip],.023,.017,'#84914b',4);
          reedHead(m,tip,head,i+1,'#815537');
        }
      }
    }
    if(p.at===0){
      // 一截被雨压塌的穗梗。手扶后回到根轴上方，旧节上仍然留一小处弯痕。
      for(let i=0;i<6;i++){
        const s=step(base,i*1.049,.112+.089*noise(i)),foot=node(L,s[0],s[1],-.026);
        const root=add(foot,0,0,.516);
        P.BOTANY.leaf(m,root,2.399*i,.581,.384+.941*noise(i,68),1.281,.149,'#294035','#5c7542',i,3,4,2);
        cord(m,[foot,root,[base[0]+.038*sin(i),base[1]+.054*cos(i),level+.209]],
          .031,.017,i%2?'#43553c':'#677244',4);
      }
      const joint=[p.u,p.v,level+.207];
      cord(m,[add(joint,0,0,-.276),add(joint,0,0,.018)],.072,.069,'#706143',8);
    }else if(p.at===1){
      const A=axes(base,.186);
      // 老断枝从泥里横伸出来，湿苔把木孔堵住。枝梢再分出两根浸在水中的细枝。
      const root=A(.798,-.25,-.08),fork=A(.297,-.128,.791),end=A(-.681,-.319,.523);
      cord(m,[root,A(.584,-.108,.529),fork,A(-.273,-.371,.723),end],.156,.047,'#574234',9,M.bark);
      for(const d of [-1,1]){
        const tip=A(-.217,.26*d,.781);
        cord(m,[fork,A(.004,.156*d,.707),tip,A(-.641,.664*d,.068)],.097,.026,'#624a32',7,M.bark);
        for(let i=0;i<5;i++){
          const q=A(.334+.133*sin(i),d*(i*.147+.031),.669-.064*i);
          mound(m,q,.171,.329,i+13);
          pod(m,add(q,.027,0,.334),.029,.082,'#96683d',5);
          P.BOTANY.leaf(m,q,i*2.39,.198,.317,1.027,.063,'#1a382f','#53734b',i,1,3);
        }
      }
    }else{
      const xy=[p.u,p.v,level];
      broodLeaf(m,p);
      const center=add(xy,0,0,.113);
      F.mark(center,1.584);
      duckweed(m,step(xy,.48,.698),.147,.312,1.3);
      duckweed(m,step(xy,-1.912,.793),.641,.263,16.91);
    }
  }

  // 既看卵床存量，也看实际孵出的幼虫。空床不会凭空持续发光，初生幼虫贴着叶槽游进浅水。
  function nursery(m,p,t,eco,near){
    const x=p.u,y=p.v,z=p.wl,eggs=clamp(eco.bed??0)*23;
    for(let i=0;i<eggs;i++){
      const s=ease(0,1,eggs-i),a=i*2.397,r=.298*sqrt((i+1)/24);
      const h=(.053+.011*noise(i,713))*s;
      const pos=[x+r*cos(a),y+r*sin(a),z+matZ+h-.004];
      // 蛋体由卵黄与薄壳两层组成。卵底压在老叶的内圈，孵化时只朝上方收缩。
      if(near){
        pod(m,pos,.031*s,h,'#c9be84',6,M.glass);
        pod(m,add(pos,-.005*s,.006*s,-.012*s),.019*s,.036*s,i%5?'#9e6238':'#bf8a49',5);
      }else pear(m,pos,.036*s,h,i%5?'#a67c4d':'#d2ba78',5);
    }
    const larvae=clamp(eco.larvae??0)*6;
    for(let i=0;i<larvae;i++){
      const k=ease(0,.751,larvae-i),b=i*2.391,spin=.664+.17*sin(i*24);
      const a=b+t*spin+.039*sin(3.71*t+i);
      const r=.352+i*.023+.017*sin(t*1.544+i),h=z+.116-.006*(i/6)+.009*sin(t*3.74+i);
      const A=axes([x+r*cos(a),y+r*sin(a),h],a+1.571);
      const left=A(-.074*k,.013*k*sin(4.716*t+i),-.012*k),tail=A(-.108*k,.039*k*sin(4.716*t+i-.491),-.019*k);
      cord(m,[A(.003,0,0),left,tail],.021*k,.005*k,'#924826',4);
      pod(m,A(.019*k,0,.005),.025*k,.047*k,'#c77037',4);
      if(near)for(const d of [-1,1])pear(m,A(.037*k,d*.012*k,.023),.007*k,.016*k,'#3f392b',4);
    }
  }


  // 工具与目标由同一条实际运动曲线驱动。始末保持熟悉的接近方向，动作中央不再叠加风摆，
  // 也不会因为结算使生境数据改变而在夹取的半途挪走握点。
  function workPoint(p,phase){
    const s=ease(.273,.754,phase),h=sin(PI*phase);
    const A=axes([p.u,p.v,p.wl],0);
    if(p.at===0){
      const stem=A(-.556+.181*s,-.223+.251*s,.514+.948*s+.081*h);
      return {stem,aim:add(stem,-.014,0,-.008)};
    }
    if(p.at===1){
      const peg=A(-.251+.397*s,-.118+.111*s,.006+.294*h);
      // 与 mound 的外圈第 4 个顶点共点，避免湿苔离开铲刃。
      const rim=.481*(.836+.181*sin(3*PI+46.116))*.881;
      return {peg,aim:step(peg,PI,rim,.328*.521)};
    }
    const root=A(-.271-.307*s,.046+.121*s,.352+.127*h);
    return {root,aim:root};
  }
  function aim(L,pin,t){
    const wl=pin.wl??L.water(pin.u,pin.v)??pin.z;
    return workPoint({u:pin.u,v:pin.v,at:pin.at,wl},clamp(t??0)).aim;
  }
  function active(m,p,t,eco,work,near){
    const k=p.at,u=p.u,v=p.v,w=p.wl,f=work&&k===work.at?clamp(work.t):0;
    const A=axes([u,v,w],0),turn=sin(f*PI);
    const hold=ease(.03,.25,f)*(1-ease(.795,.987,f)),grip=workPoint(p,f);
    m.pk(7800+k);
    if(k===0){
      const lift=clamp(.147+.837*eco.shelter+.683*turn);
      for(let i=0;i<5;i++){
        const a=.597*cos(i*1.614)-.19,seed=sin(i*3.814),height=1.947+.481*seed;
        const x=(.367-.13*i)*(1-.75*lift),y=(1-lift)*.706+seed*.184+.044*sin(1.543*t);
        const rest=A(x,y,.827+height*lift),joint=A(.015*i,.116+.247*y,.617+.425*lift);
        const end=i===4?shift(rest,grip.stem,hold):rest;
        const join=i===4?shift(joint,shift(A(0,0,.199),grip.stem,.56),hold):joint;
        const head=add(end,x*.271,y*.239,.163+.239*lift);
        cord(m,[A(0,0,.199),join,end],.029,.018,i%2?'#9ca055':'#63794b',4);
        if(i%2===0){
          reedHead(m,end,head,i+391,i===2?'#ad6f42':'#7b4b37');
        }
        blade(m,join,a+2.431*i,.054,.378+.734*lift,.181+.095*lift,i%2?'#728747':'#a1a460',i,false,4);
      }
    }else if(k===1){
      const wet=clamp(eco.wick+.361*turn),move=.233*wet+.184*turn;
      const peg=shift(A(-.163+move,-.017,.003+.267*turn),grip.peg,hold);
      mound(m,peg,.481,.328,46.116,true);
      for(let i=0;i<11;i++){
        const a=i*2.397;
        const q=step(peg,a,.267*sqrt((i+1)/11),.244+.033*sin(i)),len=.076+.064*noise(i,37);
        const c=mix('#97824b','#456948',wet);
        pod(m,q,.092,len,tint(c,.719),5);
        P.BOTANY.leaf(m,q,a,.159,.196,.45,.099,'#164034','#778746',i,i%3===0?1:2,3,1);
        P.BOTANY.leaf(m,q,a+.664,.114,.183,.304,.066,'#303a31','#8c9c63',i+7,3,2,1);
        if(i%3===0){
          const tip=add(q,-.024,.061,len+.179);
          cord(m,[q,tip],.008,.005,'#b78449',3);
          pear(m,tip,.021,.052,'#db9759',5);
        }
        const r=step(peg,a,.347,-.069);
        const end=step(r,a-.813,.137,-.157-.171*noise(i,9));
        cord(m,[add(r,0,0,.16),r,end],.013,.006,'#6e4a35',3);
        if(wet>.24&&i%3===1&&end[2]>w+.013)pear(m,end,.017,.042,'#bdc8ad',5,M.glass);
      }
    }else{
      const open=clamp(.197+.577*(1-ease(.007,.13,eco.litter??.051))+.411*turn);
      for(let j=0;j<4;j++){
        const a=j*T/4-.277,dist=.156+.411*open;
        const natural=A(dist*cos(a),dist*sin(a),filmZ+.006*sin(t+j)+.052*turn);
        const root=j===2?shift(natural,grip.root,hold):natural;
        const tip=blade(m,root,a+2.979-open*1.946,.153,.058,.452,j%2?'#69462b':'#365338',j,true,5);
        pear(m,tip,.029,.041,'#b7c7ad',4,M.glass);
      }
      nursery(m,p,t,eco,near);
    }
    m.pk(0);
  }


  // 舟叶落下后先被藻类染暗，再长成苔丘。地形有坡度，每根叶都取本地床面。
  function coastalMat(m,L,F,p,a,s,r,kind,count){
    const wet=kind==='wet',fallen=kind==='fallen';
    const A=axes(p,a),base=L.ground(p[0],p[1]),water=L.water(p[0],p[1]);
    // 整片朽根若横跨凹岸会在中段抬成硬坎。截短跨槽部分，保留坡顺时自然舒张的外缘。
    for(let i=0;i<7;i++){
      const t=i*T/7-.03,x=r*cos(t),y=r*.619*sin(t),q=A(x,y,0),v=A(x*.5,y*.5,0);
      const lip=L.ground(q[0],q[1])??base,mid=L.ground(v[0],v[1])??base;
      if(.5*(base+lip)-mid>.192){r*=.49;break;}
    }
    const lifted=water==null?0:min(.746,water-base)*.63;
    const h=min(.527,(.274+.163*noise(s,57))*min(1.21,r)+lifted*.77);
    const saturated=wet||water!=null;
    const mold=mix(saturated?'#375249':'#434b3f',saturated?'#68805b':'#686248',noise(s,55));
    const lip=mix(saturated?'#4e7655':'#645638',saturated?'#84954e':'#7b834b',noise(s,4));
    const soil=saturated?'#3e463c':'#523c2e';
    const point=(t,d)=>{
      const scale=1+.214*sin(t*3+s)+.09*sin(t*5+s);
      const q=A(cos(t)*d*scale*r,sin(t)*d*.619*r,0),z=L.ground(q[0],q[1]);
      if(z==null)return add(p,0,0,-.17);
      q[2]=z+h*(d>.823?-.214:d>.58?.564+.133*sin(3*t+s):.964);
      return q;
    };
    const crown=add(p,0,0,h);
    const n=fallen?6:7;
    // 叶柄贴着积水旁一团朽根。表面法线跨过扇形拼缝，湿土从外圈斑驳露出。
    function patch(t,d){
      const q=d?point(t,d):crown,b=t+a;
      const n=unit(cos(b)*d*.452,sin(b)*d*.666,1.102);
      const v=d>.893?.023:d>.42?.637+.143*sin(2*t+s):1;
      return {q,n,c:mix(soil,mix(mold,lip,.274+.139*sin(t+s)),v),
        uv:[.46*d+.426*cos(t)*d,.978-.946*v,0]};
    }
    function segment(x,y,z){
      m.triN(x.q,y.q,z.q,x.n,y.n,z.n,x.c,y.c,z.c,M.moss);
      m.gardenUV(3,x.uv,y.uv,z.uv);
    }
    const cap=patch(0,0);
    let side=patch(-.03,1),rim=patch(-.03,.637);
    for(let j=0;j<n;j++){
      const angle=(j+1)*T/n-.03;
      const toe=patch(angle,1),next=patch(angle,.637);
      segment(side,toe,next);segment(side,next,rim);segment(rim,next,cap);
      side=toe;rim=next;
    }
    // 近岸网格与主岛植物共用叶片描边。湿地选长莎、卷曲蕨与沉水叶，阴面保留蓝调。
    const shift=wet?1.351:fallen?.914:1.079,B=P.BOTANY;
    for(let i=0;i<6;i++){
      const dir=s+i*2.399+.632*noise(s,i+7);
      const q=step(crown,dir,.217*r,-h*.673);
      const length=r*(.465+.603*noise(i+893,s)),high=(.626+1.662*noise(s+88,i))*shift;
      // 开阔岸脚长相互掩映的扁莎、羽裂蕨、浅色阔叶，叶脉从足下的苔丘里长出。
      // 外圈的叶梢顺着来水方向倒伏，生长中的新叶直立，老叶折成褐色。
      const n=noise(s+189,i);
      const type=i===0?0:i===3?1:i===5||i===1&&!saturated?3:i===4?1:n>.411?2:3;
      const light=type===1?'#86a75c':type===0?'#678e54':type===3?'#79954e':'#669354';
      const tip=(fallen&&i!==3||i===2)?'#8f7141':light;
      // 岸坡托着一两簇细莎。窄叶只露出弯过来的叶尖，不沿着水圈成排长出一梳梳的叶片。
      const turf=type===2,arch=type===0?2.631:type===1?2.114:turf?2.376:1.671;
      const rise=type===3?.657:turf?.407:.478,span=turf?.151+.061*n:.198+.141*n;
      B.leaf(m,q,dir,length*(turf?.934:1.),high*rise,high*arch,r*span,
        tint(mold,.568),tip,i+3.819*s,type,turf&&n>.742?3:2,3);
    }
  }
  function bloom(m,L,F,p,a,s,h){
    const B=P.BOTANY;
    h=min(h,L.clear(p[0],p[1])-1.955,L.edge(p[0],p[1])-.54);
    for(let j=0;j<7;j++){
      const b=a+j*2.397,ds=noise(j,s),len=h*(.254+.354*ds),c=j%3===1?'#886c42':j%2?'#557545':'#496655';
      const foot=step(p,b,.046,-.217);
      B.leaf(m,foot,b,len,h*(.317+.357*(1-ds)),2.524*len,len*(.191+.075*noise(s,j+711)),
        '#1e3129',c,s+j*.781,j%3===1?1:j%3===2?3:0,j%3===0?3:2,4);
    }
    const fruit=step(p,a,.22,h*.736),bud=step(fruit,a,.096,.338);
    cord(m,[p,step(p,a-.916,.076,h*.412),fruit,bud],.027,.014,'#68694b',4);
    for(let k=0;k<4;k++){
      const b=a+k*2.39;
      const tip=shift(fruit,bud,(k+.24)/4);
      mistFlower(m,tip,b,1.063-.057*k,.482+.486*noise(s,k),false);
    }
  }
  // 水草要在能蓄泥的坡面扎根。坡折两侧分别取高程，不能只看草丛中心。
  function hasSoil(L,x,y,r){
    const z=L.ground(x,y);if(z==null)return false;
    for(let j=0;j<6;j++){
      const a=j*T/6+.264,u=x+r*cos(a),v=y+r*sin(a),h=L.ground(u,v);
      if(h==null||abs(z-h)>r*1.187+.143||L.edge(u,v)<.173)return false;
    }
    return true;
  }

  function groundcover(m,L,F){
    const d=F.data,stats=d.stats,begin=m.w.length;
    d.hummocks=[];
    const plant=(p,a,s,r,kind,n)=>{
      const [x,y]=p;
      if(!F.room(x,y,1.674*r,false)||!hasSoil(L,x,y,1.42*r))return;
      if(d.hummocks.some(v=>hypot(v[0]-x,v[1]-y)<(v[2]+r)*.509))return;
      if(r>1.317&&L.edge(x,y)<r*1.913)return;
      const v=[x,y,L.ground(x,y)];
      coastalMat(m,L,F,v,a,s,r,kind,n);
      d.hummocks.push([x,y,r]);
      return v;
    };
    for(let i=0;i<L.sheets.length;i++){
      const sheet=L.sheets[i];
      for(let j=0;j<27;j++){
        const s=i*71+j,a=(j+.313*noise(s))*T/27,k=.783+.286*noise(s,1);
        const x=sheet.x+sheet.rx*k*cos(a),y=sheet.y+sheet.ry*k*sin(a);
        const p=plant([x,y],a+1.571,s,.686+.893*noise(s,63),'wet',14);
        if(p&&j%6===0)bloom(m,L,F,p,a,s,3.174);
      }
    }
    stats.shore=(m.w.length-begin)/3;
    for(let i=0;i<L.seg.length;i++){
      const row=L.seg[i],a=atan2(row.dy,row.dx);
      for(let j=0;j<8;j++){
        const s=i*37+j+719,t=.093+.834*noise(s,27),b=a+(j%2===1?1:-1)*1.57;
        const p=shift(row.a,row.b,t),r=1.217+1.521*noise(s,56);
        const dist=4.471+(lerp(row.a[3],row.b[3],t)-5.883)*noise(j,s);
        const v=plant(step(p,b,dist),a+.374*sin(s),s,r,i%5===3?'fallen':'shore',13);
        if(v&&j===0)bloom(m,L,F,v,a,s,3.546+.931*noise(s));
      }
    }
    stats.foot=(m.w.length-begin)/3-stats.shore;
    for(const [i,leaf] of d.leaves.entries()){
      const root=node(L,leaf.p[0],leaf.p[1],-.048);
      if(!root)continue;
      for(let j=0;j<3;j++){
        const s=i*31+12+j,a=j*2.091+s+T*noise(i,71);
        const p=step(root,a,.523*leaf.r),r=.627+.468*noise(s,17);
        const v=plant(p,a,s,r,'wet',13);
        if(v&&j===0)bloom(m,L,F,v,a,s,3.56);
      }
    }
    stats.under=(m.w.length-begin)/3-stats.shore-stats.foot;
  }

  // 湿沼没有连续的绿草坪。下伏的碎叶沿枯水线交织，背坡干燥的地面留给苔土和散石。
  // 从路上看要先见低矮的连片莎丛，再露出远处的花穗和高冠。
  function windRibbons(m,L,F){
    const begin=m.w.length,data=F.data,points=[];
    const B=P.BOTANY;
    function patch(p,a,s,r){
      const [x,y]=p;
      if(points.length>=125||(m.w.length-F.begin)/3>109550||!F.room(x,y,1.421*r,false)||!hasSoil(L,x,y,1.391*r))return;
      if(points.some(t=>hypot(t[0]-x,t[1]-y)<.471*(r+t[2])))return;
      // 槽口会在一段很短的距离内切掉侧壁。先查一整圈，叶尖不能从墙外长回来。
      for(let i=0;i<12;i++){
        const t=i*T/12,u=x+1.395*r*cos(t),v=y+1.395*r*sin(t);
        if(L.edge(u,v)<.167||L.clear(u,v)<1.932||L.ground(u,v)==null)return;
      }
      const z=L.ground(x,y),wl=L.water(x,y);
      if(wl!=null&&wl-z>.762)return;
      const bank=wl!=null;
      const light=bank?'#75914f':noise(s,13)>.242?'#7d884f':'#9d7a46';
      const leaf=bank?'#386152':'#505e39';
      const c=bank?'#213731':'#333c2b';
      for(let i=0;i<7;i++){
        const dir=a+.871*(noise(s,i)-.54)+i*2.396;
        const x0=x+.318*r*cos(a+1.571)*(i-3)/3;
        const y0=y+.318*r*sin(a+1.571)*(i-3)/3;
        const q=node(L,x0,y0,-.087);
        if(!q)continue;
        const length=(.39+.521*noise(818+i,s))*r;
        const tip=i===2?leaf:i%3===1?light:i===0?'#8a7649':leaf;
        const reach=(.484+noise(51+s,i))*r;
        const lift=i===1?1.424:i===3?.957:.557;
        B.leaf(m,q,dir,length,reach*lift,1.792*length,r*(.139+.084*noise(i,s+227)),
          c,tip,s+i,i===3?0:i===1||i===5?3:i===4||i===0?1:2,2,3);
      }
      points.push([x,y,r]);
    }
    // 第一轮沿水线找退水留下的斜坡，第二轮沿着足迹外围，末轮填入湿地的避风角。
    for(let j=0;j<7;j++)for(const [i,q] of L.sheets.entries()){
      const s=149*i+j*1.623;
      const a=T*(j+noise(s))/7,f=1.062+noise(s,62)*.224;
      patch([q.x+cos(a)*q.rx*f,q.y+sin(a)*q.ry*f],a+1.573,s,1.173+.908*noise(s));
    }
    for(let j=0;j<12&&points.length<125;j++)for(const [i,e] of L.seg.entries()){
      const s=331*i+j*.627+1.581,a=atan2(e.dy,e.dx),b=a+(j%2===0?1:-1)*1.571;
      const t=frac(noise(91,i)+floor(j/2)*.618+noise(s,1)*.112);
      const d=4.172+noise(s,14)*(.48*lerp(e.a[3],e.b[3],t));
      const p=step(shift(e.a,e.b,t),b,d);
      patch(p,a+.529*sin(s),s,1.123+1.158*noise(s));
    }
    data.stats.ribbons=(m.w.length-begin)/3;
  }

  // 棉穗苔甸沿背水坡聚成不连续的条带。根线两端探到坡面，湿地中心保持开阔。
  // 长叶从进水侧倒伏，枯黄的旧秆压在下面。棉絮由五个朝向包住枝头，贴近也有体积。
  function marshBeds(m,L,F){
    const {xmin,ymin,nx,ny,step:ds,raw}=L;
    const stats=F.data.stats,begin=m.w.length,roots=[],blue=[0,0,1];
    let mats=0,cotton=0;
    const room=(x,y,r)=>{
      if(L.clear(x,y)<1.84+r||L.edge(x,y)<r+.52)return false;
      if(hypot(x-L.start.u,y-L.start.v)<8.36+r||hypot(x-L.end.u,y-L.end.v)<8.38+r)return false;
      const z=L.ground(x,y);
      if(z==null||L.doors.some(q=>abs(z-q.z)<25&&abs(x-q.x)<25+r&&abs(y-q.y)<25+r&&q.side*((x-q.x)*q.X+(y-q.y)*q.Y)<2.61+r))return false;
      return !F.data.work.some(p=>hypot(p.u-x,p.v-y)<r+1.696||hypot(p.u-2.2-x,p.v-y)<r+1.375);
    };
    const fan=(p,t,w,h,s,kind,lo,hi)=>{
      const dx=cos(t)*w,dy=sin(t)*w,ix=floor(noise(s,6)*4);
      const l=node(L,p[0]-dx,p[1]-dy),r=node(L,p[0]+dx,p[1]+dy);
      if(!l||!r||abs(l[2]-r[2])>h*.831+.231||abs(l[2]+r[2]-2*p[2])>.581)return;
      l[2]-=.117*h+.037;r[2]-=.112*h+.055;
      const sink=P.BOTANY.rootDepth(L,l,r);
      if(sink>=min(.196,h*.273))return;
      l[2]-=sink;r[2]-=sink;
      const swing=h*(.066+.082*sin(s));
      const a=add(l,swing-.11*dx,-.33*swing-.13*dy,h*(.935+.13*sin(t)));
      const b=add(r,swing+.22*dx,-.516*swing+.16*dy,h*(1.065+.143*cos(t)));
      if(a[2]>L.roof(a[0],a[1])-.218||b[2]>L.roof(b[0],b[1])-.218)return;
      const n=unit(-.372*sin(t),.457*cos(t),.76);
      const f=unit(n[0]-.234,n[1]-.09,.973),g=unit(n[0]+.287,n[1]+.13,.794);
      const left=ix*32/63-1,right=left+30/63;
      const u=[left,.992,0],v=[right,.992,0],y=[left,.008,.0625],z=[right,.008,.0625];
      const amber=tint(hi,.764+.178*noise(32,s));
      m.triN(l,r,a,n,n,f,lo,lo,amber,M.leaf);m.gardenUV(kind,u,v,y);
      m.triN(a,r,b,f,n,g,amber,lo,hi,M.leaf);m.gardenUV(kind,y,v,z);
      mats++;
    };
    function tuft(p,t,h,s){
      const a=step(p,t,.052*h,h*.558),end=step(p,t+.146,.179*h,h),r=.035+.026*noise(s,15);
      const b=add(p,0,0,-.087);
      const root='#4f603b',warm='#989254';
      const tip=step(end,t,.029,h*.121);
      const stem=(q0,q1,rad,dx)=>{
        const u=step(q0,t+dx,-rad),v=step(q0,t+dx,rad);
        const w=step(q1,t+dx,-rad*.84),z=step(q1,t+dx,rad*.84);
        m.triN(u,v,w,blue,blue,blue,root,root,warm,M.flat);
        m.triN(w,v,z,blue,blue,blue,warm,root,warm,M.flat);
      };
      stem(b,a,.015,1.41);stem(a,end,.0126,1.41);
      const glow=noise(s,74),cool=mix('#bdba9c','#bbccbe',glow);
      const pale=mix('#ffedba','#fffde3',.547+glow*.41);
      const skirt=add(end,0,0,-.022);
      const mid=shift(end,tip,.39);
      let prev;
      for(let j=0;j<=5;j++){
        const f=j%5,y=t+T*f/5;
        const q=step(mid,y,r*(.816+.337*noise(s,f)),.041*sin(y*3+s));
        const n=unit(cos(y),sin(y),.56);
        if(prev){
          m.triN(skirt,q,prev.q,n,n,prev.n,'#a89568',cool,cool,M.leaf);
          m.triN(prev.q,q,tip,prev.n,n,blue,cool,pale,'#ffffeb',M.leaf);
        }
        prev={q,n};
      }
      cotton++;
    }
    const old=m.sway;m.sway=0;
    for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){
      const q=i+j*nx;
      if(raw.rim[q]<.633||raw.track[q]<1.536)continue;
      const x=xmin+ds*(i-.51+noise(q,82)),y=ymin+ds*(j-.49+noise(q,36));
      if(!room(x,y,.38)||!hasSoil(L,x,y,1.095))continue;
      const p=node(L,x,y),z=p[2],water=L.water(x,y),depth=water==null?0:water-z;
      if(depth>.91)continue;
      const gap=L.clear(x,y);
      const lane=sin(.132*x+.229*y+.829*sin(.184*y))+.426*cos(.283*x-.49*y);
      const meander=.523*lane+.357*cos(.473*x-.195*y)+.298*cos(.837*x+.429*y);
      const cold=.519+.339*sin(x*.186+y*.126)+.187*cos(.315*y-.136*x);
      const bank=water!=null||L.sheets.some(w=>abs(w.z-z)<1.44&&abs(x-w.x)<w.rx*1.323&&abs(y-w.y)<w.ry*1.264);
      const vigor=clamp(.46+.361*meander+.053*cos(.976*y-1.361*x)+.124*bank);
      if(noise(q,729)>.164+.967*vigor)continue;
      const green=bank||cold>.596,lean=.127*meander-.282+.481*sin(y*.285);
      const lo=mix('#233932','#404427',cold*.846);
      const hi=mix(green?'#4d744d':'#6c7041',green?'#9ba956':'#b29762',clamp(.357+.248*lane+.193*noise(q,85)));
      const rise=min(2.54,.563+.972*vigor+.483*noise(q,50)+depth)*(.407+.696*ease(1.63,4.271,gap));
      const width=min(1.084,.547+.462*noise(q,27)+.189*vigor,(gap-1.866)*.644);
      if(!room(x,y,width*1.29+.243))continue;
      let count=1+floor(vigor*2.93+.316*noise(q,14));
      // 干燥的高崖不再把第三层草簇重叠在同一茎根，临水和迎光草甸数量照旧。
      if(!bank&&count>2&&gap>5.113&&cold<.744)count--;
      const kind=green?(bank||noise(q,327)>.287?0:2):(lane>-.291?1:0);
      for(let k=0;k<count;k++){
        const t=lean+k*1.367+.528*noise(q,k+162);
        fan(p,t,width*(.746+.251*noise(q,49+k)),rise*(.81+.272*noise(66+k,q)),q+k*.975,k===0?kind:0,lo,hi);
      }
      if(bank&&vigor>.647&&depth<.492&&noise(q,57)<.762&&gap>2.991)roots.push([p,rise,q]);
    }
    // 风大的地方总有几朵絮已散尽，花序高低随苔丘起伏。
    for(const [p,h,s] of roots){
      const n=1+floor(3*noise(s,721));
      for(let j=0;j<n;j++){
        const t=s+j*2.374,off=step(p,t,.092+j*.126),b=node(L,off[0],off[1]);
        if(!b||!room(b[0],b[1],.49))continue;
        const l=h*(.874+.371*noise(j,s+781));
        if(b[2]+l*1.2>L.roof(b[0],b[1])-.48)continue;
        tuft(b,-.44+.791*noise(s,j),l,t);
      }
    }
    m.sway=old;
    stats.mats=mats;stats.cotton=cotton;
    stats.beds=(m.w.length-begin)/3;
  }
  // 泥滩与常走的山径。被水推来的断秆、落叶和细砾沿坡纹或旧水线堆积，
  // 路心留给脚步，水下只让耐淹植物和泡软的旧叶留下。
  function traces(m,L,F) {
    const begin=m.m.length,stats=F.data.stats;
    const {step:ds,nx,ny,xmin,ymin,raw}=L;
    const n=[0,0,1],seed=L.seed*.271;
    const count={twigs:0,husk:0,bales:0,pads:0,padFaces:0};
    // 每个物件跟随它跨过的每一小段地形，不让长边悬起来。
    function fresh(x,y,r){
      if(L.clear(x,y)<.327+r*.64||L.edge(x,y)<r+.64||!hasSoil(L,x,y,max(.26,r)))return false;
      if(hypot(x-L.start.u,y-L.start.v)<8.7+r||hypot(x-L.end.u,y-L.end.v)<8.7+r)return false;
      const z=L.ground(x,y);
      if(L.doors.some(q=>abs(z-q.z)<25&&abs(x-q.x)<25+r&&abs(y-q.y)<25+r&&q.side*((x-q.x)*q.X+(y-q.y)*q.Y)<3.1+r))return false;
      if(F.data.work.some(p=>hypot(x-p.u,y-p.v)<2.29+r||hypot(x-p.u+2.2,y-p.v)<1.52+r))return false;
      return !P.DEPTH_LAND.inBerth(L,x,y,r+.574);
    }
    // 近岸每片草有一条弯下来的中脉，根沉入泥里，叶背露出水时仍沿同一条曲线。
    // 整片走原有圆叶轮廓，避免三角纸片在贴水的斜光里投下菱形黑影。
    function reed(from,to,b,w,turn,belly,pale,dark,fallen){
      const n=fallen?2:3;
      const bend=sin(2.317*turn),side=[-sin(b),cos(b)];
      const run=(to[0]-from[0])*cos(b)+(to[1]-from[1])*sin(b);
      const code=s=>0x230000+Math.round(255*s)*256+(fallen?0:Math.round(2*s)*0x40000);
      const blade=[];
      for(let i=0;i<=n;i++){
        const t=i/n,crown=t*(1.-t)*4;
        const foot=shift(from,to,t),x=foot[0]+w*side[0]*.246*crown*bend,y=foot[1]+w*side[1]*.246*crown*bend;
        const roll=.348*sin(2.87*t+turn)+.292*(t-.5)*bend;
        const rise=belly*crown;
        const width=.615+.39*crown,dx=w*width*side[0],dy=w*width*side[1];
        const slope=fallen?.123:(to[2]-from[2]+belly*4.*(1.-2.*t))/(K*min(.531,max(run,.075)));
        const base=mix(dark,pale,t*.843+.093*crown);
        for(let j=-1;j<=1;j+=2){
          const u=x+j*dx,v=y+j*dy,level=L.ground(u,v);
          if(level==null)return;
          let h=foot[2]+rise+roll*w*K*j;
          h=fallen?level+.009+min(.062,max(.001,h-level)):!i?level-.058:min(level+1.059,max(h,level+.014));
          const norm=unit(-slope*cos(b)-side[0]*(roll-.418*j),-slope*sin(b)-side[1]*(roll-.418*j),1.);
          const c=tint(base,.951+.112*j*sin(turn+t*1.74));
          const uv=code(t)+128+j*Math.round(width*(fallen?119:123));
          blade.push({q:[u,v,h],n:norm,c,uv});
        }
      }
      const tri=(a,b,c)=>{
        m.triN(a.q,b.q,c.q,a.n,b.n,c.n,a.c,b.c,c.c,M.leaf);
        const i=m.w.length-3;
        m.w[i]=a.uv;m.w[i+1]=b.uv;m.w[i+2]=c.uv;
      };
      for(let i=2;i<blade.length;i+=2){
        tri(blade[i-2],blade[i],blade[i+1]);tri(blade[i-2],blade[i+1],blade[i-1]);
      }
      return true;
    }
    // 落下的叶尖先碰水发暗，中脉卷起。窄枯枝保留硬边，叶片沿原有曲线收尖。
    function fall(x,y,a,r,s,pale,depth) {
      const stripe=noise(s,86),brittle=stripe>.653;
      const l=r*(brittle?1.23:.866),w=r*(brittle?.113:.358),f=min(.078,r*.258);
      const t=cos(a),v=sin(a);
      const at=(k,d,h)=>node(L,x+l*t*k-w*v*d,y+l*v*k+w*t*d,h+.014);
      const head=at(1,0,.018),tail=at(-1,0,-.016);
      const left=at(-.127,-1,.019),right=at(.071,1,.016),spine=at(-.148,.058,f);
      if(!head||!tail||!left||!right||!spine)return;
      const tone=mix(pale?'#89754a':'#473e34',pale?'#d5ad6b':'#ab703b',stripe);
      const c=depth>0?mix(tone,'#365548',.587):tone,tip=tint(c,.612);
      const lit=tint(c,1.205);
      if(!brittle&&reed(tail,head,a,w,s,f,c,tip,true)){count.twigs++;return;}
      const tri=(a,b,c,l,h,r)=>m.triN(a,b,c,n,n,n,l,h,r,M.flat);
      tri(tail,left,spine,tip,c,lit);
      tri(tail,spine,right,tip,lit,tip);
      tri(left,head,spine,c,c,lit);
      tri(spine,head,right,lit,c,tip);
      count.twigs++;
    }
    function tuft(p,s,t,wet,h,thin) {
      const stems=3+floor(noise(s,14)*1.704);
      const deep=wet>.269;
      const green=mix(deep?'#3f7466':'#73854b',deep?'#82a766':'#b5b76f',noise(s,78));
      const dry=!deep&&noise(s,53)>.796;
      for(let j=0;j<stems;j++){
        const a=t+2.399*j+.316*noise(s,j);
        const width=(.058+.079*noise(s,j+3))*(thin?.73:1.32),length=(.173+.317*noise(s+1,j))*(thin?.867:1.13);
        const bend=t+.473*sin(a),b=step(p,a,.131),u=node(L,b[0],b[1],-.058);
        if(!u)continue;
        const k=j%3,l=h*(.463+.589*noise(s+6,j));
        const e=step(step(u,a,length),bend,l*.247,l*(k===2?.714:1.09));
        const old=dry||noise(j+91,s)>(deep?.94:.738);
        const tip=old?mix('#755637','#c8ad71',noise(72+s,j)):tint(green,.893+.237*noise(s,j+73));
        const dark=old?'#433b32':deep?'#21413d':'#343f2b';
        const tangent=atan2(e[1]-u[1],e[0]-u[0]);
        reed(u,e,tangent,width*.984,a+s,l*(k===2?.286:.148),tip,dark,false);
      }
      count.bales++;
    }
    function husk(x,y,s,t,r,wet){
      const a=t+noise(73,s)-.54;
      let prev;
      const tone=mix('#895534','#b2955f',noise(81,s));
      const edge=wet>0?mix(tone,'#36503d',.65):tone;
      const V=(i,j,z)=>node(L,x+r*(i*cos(a)-j*sin(a)),y+r*(i*sin(a)+j*cos(a)),z);
      const ht=.071+.126*noise(s,64);
      for(let j=0;j<=5;j++){
        const i=j*.4-1,y=.064*sin(7*i+s),k=1.-i*i;
        const center=V(i,y,.028+.036*k);
        const left=V(i,y+k*.433,k*ht*.882+.013);
        const right=V(i,y-k*(j===3?.19:.372),k*ht*1.354+.009);
        if(!center||!left||!right)break;
        if(prev){
          const mid=tint(edge,.716+noise(17+s,j)*.155);
          m.triN(prev.m,center,left,n,n,n,mid,mid,edge,M.flat);
          m.triN(prev.m,left,prev.l,n,n,n,mid,edge,tint(edge,.973),M.flat);
          m.triN(prev.m,right,center,n,n,n,mid,edge,tint(mid,.766),M.flat);
          m.triN(prev.m,prev.r,right,n,n,n,mid,edge,tint(edge,1.122),M.flat);
        }
        prev={m:center,l:left,r:right};
      }
      count.husk++;
    }
    // 逆坡一侧泥土积住落秆。避开工位和脚下的通行带。角度跟随地形等高线，
    // 斜坡很缓时保留风向，避免在独立小格里各自旋转。
    const shrubs=[],drifts=[],old=m.sway;m.sway=0;
    for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){
      const k=j*nx+i;
      if(raw.rim[k]<.88||raw.track[k]>6.9&&!raw.basin[k])continue;
      const s=k*.174+seed;
      const x=xmin+(i+noise(213,s)-.5)*ds,y=ymin+(j+noise(s,372)-.5)*ds;
      const gap=L.clear(x,y),z=L.ground(x,y);
      if(z==null||gap<.761||!fresh(x,y,.591))continue;
      const wet=(L.water(x,y)??z)-z;
      const dx=raw.elev[k+1]-raw.elev[k-1],dy=raw.elev[k+nx]-raw.elev[k-nx];
      const bend=sin(x*.731+y*.387)+.762*cos(y*.391-x*.567)+.396*sin(y*1.561-x*1.173);
      const t=hypot(dx,dy)<.81?.513+.393*bend:atan2(dx,-dy)+.241*bend;
      const strength=clamp(.46+.262*bend+.133*sin(s*1.2));
      const rank=.024+.977*strength;
      const soaked=wet>.027,high=ease(1.42,3.71,gap);
      if(noise(s,743)<rank*(.118+(soaked?.063:.013)+.31*high)){
        drifts.push([x,y,t,s,wet,gap]);
      }
      if(gap>2.732&&noise(s,74)<rank*(.227+.215*high+(soaked?.867:0))){
        shrubs.push([x,y,t,s,wet,high]);
      }
    }
    for(const [x,y,t,s,wet,high]of shrubs){
      const r=.341+.493*noise(s,47);
      const h=wet>.148?min(.864,r*(.847+.461*high)):(.388+.661*high)*r;
      tuft([x,y,0],s,t,wet,h,high<.5);
    }
    for(const [x,y,t,s,wet,gap]of drifts){
      const r=.166+.26*noise(s,77);
      if(noise(s,64)<.237&&gap>2.563&&fresh(x,y,.89))husk(x,y,s,t,r*1.64,wet);
      const n=1+floor(4.9*noise(43,s));
      for(let j=0;j<n;j++){
        const a=2.397*j+s,r1=.61*noise(s,j);
        const u=x+cos(a)*r1,v=y+sin(a)*r1;
        if(fresh(u,v,r))
          fall(u,v,t+.714*cos(s+j*1.23)+(j%2?PI:0),r*(.584+.55*noise(73+s,j)),s+j,noise(s,93)>.515,wet);
      }
    }
    m.sway=old;
    // 浮萍顺回流成短弧。每片用潮湿缺口和翘起的两耳表明水面高度，叶心下凹穿过水线。
    // 按真实水面和叶片外缘逐个试位置，宁愿断开一簇也不让绿叶悬在退水线外。
    function raft(w,anchor,t,s){
      const pieces=5+floor(noise(s,781)*5),arr=discs;
      let leaves=0;
      for(let k=0;k<pieces;k++){
        const g=k===0?0:k*(k%2?1:-1)*.385;
        const q=step(step(anchor,t,g),t+PI*.5,.548*sin(g+s)+.632*noise(s,k)-.237);
        const x=q[0],y=q[1];
        const r=(.137+.284*noise(k+28,s))*(k<2?1.275:k>5?.612:.824);
        if(L.clear(x,y)<2.019+r||!fresh(x,y,r+.212)||L.water(x,y)!==w.z||
          w.z-L.ground(x,y)<.154||F.data.runoff.some(p=>hypot(x-p.to[0],y-p.to[1])<.587+r))continue;
        if(L.solids.some(p=>hypot(x-p.u,y-p.v)<p.r+.286+r))continue;
        if(arr.some(a=>abs(a[2]-w.z)<.1&&hypot(x-a[0],y-a[1])<.978*(a[3]+r)))continue;
        const a=t+1.783*sin(s+k*1.17)+.749;
        const V=axes([x,y,w.z],a),part=.107+noise(s,825+k)*.324;
        const isOld=noise(k+76,s)>.827;
        const n1=r>.323?13:9,perimeter=[];
        const tone=mix(isOld?'#86643d':'#42755a',isOld?'#b69752':'#a9b556',noise(k+6,s));
        for(let j=0;j<=n1;j++){
          const c=part+(T-2*part)*j/n1,cut=j===n1-2&&isOld?.804:1;
          const f=cut*r*(.967+.048*sin(s+3*c));
          const tip=V(f*(cos(c)-.082),f*sin(c)*.851,.014+f*(.122+.106*sin(3*c+s))+(j===0||j===n1?.037:0));
          if(L.water(tip[0],tip[1])!==w.z||L.ground(tip[0],tip[1])>w.z-.045)break;
          const nc=unit(-.167*cos(c+a),-.183*sin(c+a),1);
          const tint0=tint(tone,.873+.271*noise(s+107*k,j));
          perimeter.push([tip,nc,j===1||j===n1?mix(tint0,'#dbc07e',.437):tint0]);
        }
        if(perimeter.length<=n1)continue;
        const heart=V(.066*r,0,-.007),stem=mix(tone,'#223f2f',.334);
        for(let j=0;j<n1;j++){
          const [l,ln,lc]=perimeter[j],[b,bn,bc]=perimeter[j+1];
          m.triN(heart,l,b,n,ln,bn,j%3?stem:tint(tone,1.164),lc,bc,M.flat);
        }
        arr.push([x,y,w.z,r]);leaves++;count.pads++;
      }
      return leaves;
    }
    // 根肋伸入土中之前分出细根。根背半露而根腹入土，分岔绕着湿泥边缘匍匐。
    const rootBegin=m.w.length;
    let feederCount=0;
    function rootlet(anchor,t,s,r,len,steps){
      const line=[],dry=mix('#4b3925','#756244',noise(s,391));
      const moss=mix('#32462d','#7b8243',noise(s,471));
      const style=noise(s,73);
      let prev;
      for(let i=0;i<=steps;i++){
        const f=i/steps,u0=s+f*5.247;
        // 曲线切向由同一条细根的导数给出，转弯时外侧加长、内侧收短。
        const bend=atan2(.247*(sin(u0)+f*5.247*cos(u0)),1);
        const q=step(step(anchor,t,f*len),t+PI*.5,.247*len*sin(u0)*f);
        if(L.clear(q[0],q[1])<1.834+r||!fresh(q[0],q[1],r+.063))return;
        const h=r*(.238+.762*(1-f)),u=h*(.799+.472*sin(3*f+s))+.021-.121*ease(.683,1,f);
        const point=(d,z)=>{
          const v=step(q,t+bend+PI*.5,h*d);
          v[2]=L.ground(v[0],v[1])+z;
          return v;
        };
        const a=point(-1,-.04),b=point(1,-.034),c=point(-.34,u),d=point(.296,u+.314*h);
        const col=mix(dry,moss,clamp(.217+.348*style+.428*sin(s+5.37*f)));
        const flank=k=>unit(-sin(t+bend)*k,cos(t+bend)*k,.734);
        line.push({a,b,c,d,col,na:flank(-1.),nc:flank(-.248),nd:flank(.31),nb:flank(1.)});
      }
      for(const cur of line){
        if(prev){
          const strip=(lo,hi,l,h)=>{
            const a='n'+lo,b='n'+hi;
            m.triN(prev[lo],cur[lo],cur[hi],prev[a],cur[a],cur[b],tint(prev.col,l),tint(cur.col,l),tint(cur.col,h),M.moss);
            m.triN(prev[lo],cur[hi],prev[hi],prev[a],cur[b],prev[b],tint(prev.col,l),tint(cur.col,h),tint(prev.col,h),M.moss);
          };
          strip('a','c',.571,.987);strip('c','d',.987,1.126);strip('d','b',1.126,.548);
        }
        prev=cur;
      }
      return line;
    }
    m.sway=0;
    for(const [p,t,s]of F.toes){
      const len=.782+.672*noise(s,88),r=.077+.089*noise(s,148);
      const main=rootlet(p,t,s,r,len,11);
      if(!main)continue;
      feederCount++;
      const fork=noise(s,3)>.5?1:-1;
      for(let k=0;k<2;k++){
        const dir=k?-fork:fork;
        const q=main[k?6:3];
        rootlet(dir>0?q.d:q.c,t+dir*(.457+.726*noise(s,73+k)),s+1.93*k,r*(k?.458:.647),len*(.34+.29*noise(s,9+k)),6);
      }
      const q=main[5];
      const off=step(q.c,t-PI*.5*fork,.164);
      if(noise(39,s)<.167||L.clear(off[0],off[1])<2.317||!fresh(off[0],off[1],.53))continue;
      const v=node(L,off[0],off[1],-.034);
      for(let i=0;i<5;i++){
        const b=t+i*2.399+.7*cos(s),r=.164+.184*noise(i,s);
        const tip=step(v,b,r),a=step(v,b,.56*r);
        const pair=[step(a,b+PI*.5,.279*r),step(a,b-PI*.5,.288*r)];
        const old=noise(s,i)>.883;
        const green=old?'#aa8741':mix('#446d47','#a6ae5a',noise(5*s,i));
        const high=r*(.614+.694*noise(s+31,i));
        for(const q of [...pair,a,tip])q[2]=L.ground(q[0],q[1])+high*(q===a?1.083:q===tip?1.267:.742);
        const lo='#2c3e24',lit=tint(green,1.219);
        for(const p of pair){
          m.triN(v,p,a,n,n,n,lo,green,tint(green,.824),M.flat);
          m.triN(a,p,tip,n,n,n,tint(green,.824),green,lit,M.flat);
        }
      }
    }
    count.rootFaces=(m.w.length-rootBegin)/3;
    count.feeders=feederCount;
    const discs=[];
    const raftBegin=m.w.length;m.sway=0;
    for(const [id,w] of L.sheets.entries()){
      let groups=0;
      for(let i=0;i<52&&groups<8;i++){
        const s=seed+.731*id+i*7.144,a=s*2.397;
        const f=.361+.453*noise(s,201);
        const p=[w.x+w.rx*f*cos(a),w.y+w.ry*f*sin(a),w.z];
        if(L.water(p[0],p[1])!==w.z||L.clear(p[0],p[1])<2.474)continue;
        if(raft(w,p,a+1.524,s)>0)groups++;
      }
    }
    count.padFaces=(m.w.length-raftBegin)/3;m.sway=old;
    stats.threads=count;
    stats.traces=(m.m.length-begin)/3;
  }

  // 岩缝里的雾园。沿真正切出的岩壁棱边找受水面，落在门旁、狭角和小屋顶的点全部跳过。
  // 若树生在这里，根要与石面共点；石头也必须与壁面有共同的断面，不能另挂一座小岛。
  // 借沼台上方的水雾长出垂根。老枝沿岩肩横担，根从折角和次梢成束垂落。
  // 先找同一裂口里相对的两唇，让斜光从当中穿过。过低或贴墙会埋梢的部分不长。
  function curtain(m,L,origin,root,a,r,index,hand,wet,light){
    const B=P.BOTANY,n=seed=>noise(seed,index),f=.784+.194*n(93);
    const length=r*.44+4.653*f;
    const A=axes(origin,a),s=hand*(.742+.274*wet+.172*(n(8)-.5));
    const dark=mix('#243630','#523c24',wet),bark=mix('#453d34','#867655',light*.674);
    const b=A(length*.289,-s*.427,-.083);
    const c=A(length*.656,s*.233,-.373-.863*n(359)),d=A(length*.807,s*2.194,-.314),e=A(length*.924,s*3.846,1.624*n(112)-.443);
    const eye=A(length*.627,-s*3.672,-.486),wish=A(length*.494,-s*1.926,1.249);
    const trunk=[origin,b,c,d,e],fork=[b,wish,eye];
    const limit=p=>{
      const h=L.ground(...p),t=L.roof(...p);
      if(h==null||t==null||h+12.615>p[2]||t<p[2]+.767||L.clear(...p)<3.879)return 0;
      return p[2]-h;
    };
    const crown=[b,c,d,e,wish,eye];
    if(!crown.every(limit))return;
    const start=m.m.length;
    B.twig(m,trunk,.553,.152,bark,M.bark,5);
    B.twig(m,fork,.356,.143,dark,M.bark,4);
    const bound=shift(d,c,.483),heel=shift(root,b,.447);
    B.twig(m,[root,heel,b,bound],.384,.115,bark,M.bark,4,true);
    // 短、长、短，重心在下滴的同一侧。枝间留出几处透光的裂隙。
    const knots=[];
    const knot=(x,y,t)=>shift(x,y,t);
    for(const [base,plume,j] of [
      [knot(b,wish,.824),.467,0],[eye,.88,1],[knot(wish,eye,.771),.42,2],
      [c,.694,3],[knot(c,d,.684),1.,4],[d,1.21,5],[knot(d,e,.26),.94,6],
      [knot(d,e,.44),.43,7],[e,.648,8],[knot(b,c,.228),.383,9]]){
      const h=limit(base);if(h<18.723||j%3===1&&n(j+311)<.188)continue;
      const x=2.947*n(j*17)-1.127,y=.529*s*sin(index+j);
      const l=min(h-15.066,3.419+plume*(8.217+n(13)*6.831+4.118*n(29+j)));
      const A=axes(base,a);
      const lean=n(j+24)>.61?1:-1;
      const p=A(.285*x,.614*y,-l*.16),q=A(.295*x+.182,.334*y-.212*lean,-l*.382);
      const r=A(.496*x+.217,.383*y-.314*lean,-l*.713),t=A(.635*x+.233,.308*y-.27*lean,-l);
      if(![p,q,r,t].every(limit))continue;
      const cord=[base,p,q,r,t],w=.038+.104*n(j*17+.427);
      B.twig(m,cord,w,.016,mix(bark,'#9e955e',n(j+113)*.653),M.bark,3,true);
      knots.push(cord);
    }
    const leaf=(p,b,l,h,j,k)=>{
      const col=mix('#53673c','#98ad74',min(1.,.324*light+n(j+48)*.677));
      const start=m.w.length;
      B.leaf(m,p,b,l,h,l*1.353,l*(k===0?.473:.274),'#253c39',col,j+index,k,k===0?3:2,3);
      for(let i=3*start;i<m.p.length;i+=3)if(!limit([m.p[i],m.p[i+1],m.p[i+2]])){
        m.w.length=m.m.length=start;m.n.length=m.c.length=m.p.length=3*start;
        break;
      }
    };
    for(let i=0;i<6;i++){
      const p=crown[i],l=1.318+n(i+17)*1.454,turn=a+.971*sin(index+2.331*i);
      leaf(p,turn,l,l*(.135+.917*n(i+12)),i+7,0);
      leaf(p,turn+1.537*s,l*.852,-1.336*l,i+21,3);
      leaf(p,turn-1.26*s,l*.674,-.784*l,i+475,3);
    }
    for(let j=0;j<knots.length;j++){
      const rank=knots[j],p=rank[1],theta=a+(j%2===0?-1.274:.921)*s;
      const f=1.311+n(3+j);
      leaf(p,theta,f,-1.072*f,j+351,0);
      if(j%3!==0)leaf(rank[2],theta+.573*s,.846,-1.381,j+727,3);
      if(j%3===1)leaf(rank[3],theta-1.741*s,.64,-1.269,j+337,3);
    }
    return {start,knot:knots.length,length,origin};
  }

  function rainTerrace(m,L,F){
    const R=L.wallRibs;if(!R?.points)return;
    const {points:pts,row}=R,prior=m.sway,begin=m.w.length;
    let caps=R.caps;if(!Array.isArray(caps))caps=R.caps=Array.from(caps||[]);
    if(R.fenStart!=null)caps.length=R.fenStart;
    R.fenStart=caps.length;
    const candidates=[],used=[];
    const take=i=>[pts[i],pts[i+1],pts[i+2]];
    // 雨水沿一条同层节理淘出岩岸。先把相邻的真实截面连起来，坡肩和坡脚
    // 逐点落在同一排母岩顶点，避免只把分离的盘石靠一个尖角焊进立壁里。
    const seam=new Map(),next=new Map();
    for(let i=0;i<pts.length;i+=row)for(const j of [i,i+3]){
      const key=pts[j]+'/'+pts[j+1]+'/'+pts[j+2],n=seam.get(key);
      if(n==null){seam.set(key,j);continue;}
      next.set(n,j);next.set(j,n);seam.delete(key);
    }
    // 保留活路和相邻层的夹角。有一个端点退到谷壁外面，整条岩带就到此为止。
    const ready=h=>{
      for(const k of [h-6,h,h+6]){
        const x=pts[k],y=pts[k+1],z=pts[k+2],g=L.ground(x,y);
        if(g==null||g+11.99>z||L.roof(x,y)<z-.468||L.clear(x,y)<2.44)return false;
      }
      return true;
    };
    const count=F.data.stats.mistWall={ledges:0,gardens:0,scarves:0,peaks:0,faces:0,drapes:0,threads:0};
    // 先依地貌和雨雾定母株，不能沿着岩棱逐格挂一排。前三眼的风向顺谷，第四眼反折。
    const nurseries=[[0,.299,-1.293,1],[0,1.196,-.124,-1],[2,1.049,1.985,-1],[4,-.913,.47,1],[3,-.884,1.786,-1]].map(
      ([eye,dx,dy,s])=>{
        const [x,y,w,h]=L.eyes[eye];
        return {x:x+dx*w,y:y+dy*h,s,used:false,lean:eye===3};
      });
    let fringe=0;
    const reach=(x,y,s,extra)=>hypot((x-s.x)/(s.rx+extra),(y-s.y)/(s.ry+extra));
    for(let i=0;i<pts.length;i+=row){
      const u=pts[i],v=pts[i+1],z=pts[i+2];
      if(L.clear(u,v)<6.314||L.doors.some(q=>hypot(q.x-u,q.y-v)<19.8))continue;
      const segment=hypot(pts[i+3]-u,pts[i+4]-v);
      if(segment<.08||abs(pts[i+5]-z)>2.218)continue;
      let spray=0,light=0;
      for(const s of L.sheets){
        const range=reach(u,v,s,15);
        if(abs(s.z-z)<27)spray=max(spray,1.-ease(.271,1.617,range));
      }
      for(const [x,y,w,h] of L.eyes)
        light=max(light,1.-ease(.459,2.811,hypot((u-x)/w,(v-y)/h)));
      // 近谷口的大裂隙还照亮坡下的回潮面。沿井和坡壁交界的一小块湿地先找母根。
      const [sx,sy]=L.cleft,leak=1.-ease(.304,1.081,hypot((u-sx+41.417)/6.193,(v-sy-3.61)/5.011));
      light=max(light,leak*.917);
      const stripe=sin(.217*u-.158*v)+.441*sin(.49*v+.327*u);
      const scar=.406+.247*stripe+.33*spray+.217*light+.417*leak;
      if(scar<.437||(leak<.3&&noise(i,187)>.842))continue;
      const w=leak>.349?5:noise(i,41)<.477?4:noise(i,23)<.526?5:3;
      const slot=i+6*w,p=take(slot),q=take(slot+3);
      if(!ready(slot)||!ready(slot+3))continue;
      if(p[2]-z<16.72||pts[i+row-4]-p[2]<4.86||abs(q[2]-p[2])>2.993)continue;
      const mark=noise(i,52),a=atan2(pts[i+4]-v,pts[i+3]-u)+PI*.5;
      const dir=L.edge(u+cos(a)*1.091,v+sin(a)*1.091)>0?a:a+PI;
      const center=shift(p,q,.157+.652*mark),limit=step(center,dir,4.377);
      const floor=L.ground(...limit);
      if(floor==null||floor+14.788>center[2]||L.roof(...limit)<center[2]+3.316||
        L.clear(...limit)<3.09||L.edge(...limit)<2.508)continue;
      const under=take(slot-6),top=take(slot+6);
      candidates.push({i,slot,p,q,under,top,center,dir,scar,spray,light,
        rank:scar+2.74*leak+.469*noise(i,27)+.229*ease(9,27,L.clear(u,v))});
    }
    // 核心渗水脊成串，侧面隔出大片干崖。短段远看连成一层，近看仍是有厚度的岩舌。
    candidates.sort((x,y)=>y.rank-x.rank);
    for(const g of candidates){
      const {i,slot,p,q,under,top,center,dir:a,scar,spray,light}=g;
      const wet=min(1,spray*.681+light*.418+.264*noise(i,173));
      const r=1.166+1.822*noise(i,341)+.712*min(1,scar);
      const fan=1.185+.577*noise(713,i);
      const w=fan*r;
      if(used.some(v=>hypot(v[0]-center[0],v[1]-center[1],(v[2]-center[2])*.413)<(w+v[3])*.983))continue;
      if((m.w.length-begin-fringe)>3*9100)break;
      const start=m.w.length;
      const mud=mix('#303836','#575446',noise(i,414)),dusk=mix('#273d40','#4d4b47',noise(i,28));
      const heath=mix('#54584b','#7b8253',light),peat=mix('#3b4e3b','#78814f',light);
      const columns=[],roots=[],seats=[slot,slot+3],grade=slot-i;
      for(const side of [-1,1]){
        const stop=(.874+.41*noise(i,side+56))*w;
        let at=i+(side>0?3:0);
        for(let j=0;j<6;j++){
          const join=next.get(at);
          if(join==null)break;
          const host=join+(join%row?-3:3),x=pts[host]-center[0],y=pts[host+1]-center[1];
          const u=host+grade;
          if(!ready(u)||hypot(x,y)>stop+1.57||abs(x*cos(a)+y*sin(a))>.588*hypot(x,y)+.914||
            abs(pts[u+2]-center[2])>4.741||seats.includes(u))break;
          if(side>0)seats.push(u);else seats.unshift(u);
          at=host;
          if(hypot(x,y)>=stop)break;
        }
      }
      const n=seats.length,mid=seats.indexOf(slot);
      if(n<4||mid===0||mid+2>=n)continue;
      const toes=under,crown=top,dip=noise(i,59)-.5;
      for(let j=0;j<n;j++){
        const edge=seats[j],s=j/(n-1),chip=noise(i,j+2),tilt=s-.5;
        const u=take(edge-6),v=take(edge),t=take(edge+6);
        const cut=(j===0||j===n-1)?0:r*(.572+.336*chip+.346*tilt*dip)*sin(PI*s)**.693;
        const shelf=.119+.218*chip+.184*tilt*dip;
        const thrust=.638+.311*noise(i,j+55),green=wet*(.616+.374*chip);
        const rock=mix(dusk,heath,.243+.168*chip),crust=mix(heath,peat,green);
        const lip=mix(tint(rock,1.194),peat,green*.677);
        // 端部的石色和朝向直接取母岩；只有露出的岩唇在水汽里泛绿。
        // 否则实面虽连住了，远看仍像另贴了一张深矩形。
        const lo=P.DEPTH_ART.cliffTint(R,edge-6),mid=P.DEPTH_ART.cliffTint(R,edge),hi=P.DEPTH_ART.cliffTint(R,edge+6);
        const q=(b,width,z,c)=>{
          const angle=a+tilt*.736+.136*sin(i*73.1+2.537*j);
          let n=unit(cos(angle),sin(angle),z);
          if(lo&&mid&&hi){
            const upper=b[2]>v[2],l=upper?mid:lo,h=upper?hi:mid;
            const height=upper?(b[2]-v[2])/(t[2]-v[2]):(b[2]-u[2])/(v[2]-u[2]);
            const age=ease(0.,.694,cut/r)*min(1.,width*1.263);
            n=unit(...shift(shift(l.n,h.n,height),n,age));
            c=shift(shift(l.c,h.c,height),c,age);
          }
          return {q:step(b,a,width*cut),n,c};
        };
        columns.push([q(u,0,-.058,dusk),
          q(shift(u,v,.541+.223*chip),.163,-.361,mix(dusk,mud,.287*chip)),
          q(v,thrust,-.317,rock),q(shift(v,t,shelf),1,.416,lip),
          q(shift(v,t,.467+.193*chip),.543,.867,crust),q(t,0,.236,rock)]);
      }
      roots.push(columns[mid][3].q,columns[mid+1][3].q,columns[mid+(mid>1?-1:n>4?2:0)][3].q);
      const stamp=(l,r,h)=>m.triN(l.q,r.q,h.q,l.n,r.n,h.n,l.c,r.c,h.c,M.rock);
      m.sway=-995;
      for(let j=1;j<n;j++){
        const c=columns[j-1],e=columns[j];
        for(let h=0;h<5;h++){stamp(c[h],e[h],e[h+1]);stamp(c[h],e[h+1],c[h+1]);}
      }
      m.sway=prior;
      let garden=false,drape=false;
      const plant=(root,b,l,dz,k)=>{
        const c=mix('#426449','#89a059',light*.689+.216*noise(k,341));
        P.BOTANY.leaf(m,root,b,l,dz,l*.706,l*.237,'#293f32',c,k,3,3,3);
      };
      if(wet>.322&&noise(531,i)<.803){
        garden=true;
        const N=wet>.641?5:3;
        for(let k=0;k<N;k++){
          const t=(k+noise(482+k,i)*.646)/N-.54,l=r*(.409+.721*noise(i,k)),b=a+t*3.811;
          plant(roots[k%3],b,l,l*(.912-1.633*noise(i,k+19)),k+i);
        }
        if(noise(i,199)<.63&&center[2]-L.ground(...center)>18.9){
          drape=true;
          const root=roots[1+(i%5>=2?1:0)],rank=2.294+2.670*noise(i,89);
          let next=root;
          for(let k=0;k<4;k++){
            const d=k+.728,len=(.328+.343*noise(i,k))*r;
            const p=step(root,a+.51*sin(d+scar),.257*min(d,1.183),-d*rank*.363);
            cord(m,[next,p],.049/(1+k*.344),.035/(1+k*.327),'#354029',3,M.bark);
            plant(p,a+(k%2?1:-1)*.974,len,-1.059*len,i+132+k);
            next=p;
          }
        }
      }
      let low=1e5,high=-1e5,radius=0,ok=true;
      for(let h=3*start;h<m.p.length;h+=3){
        const x=m.p[h],y=m.p[h+1],z=m.p[h+2];
        const ground=L.ground(x,y),roof=L.roof(x,y);
        if(ground==null||roof==null||z<ground+11.99||z>roof+.474){ok=false;break;}
        if(L.clear(x,y)<2.44){ok=false;break;}
        low=min(low,z);high=max(high,z);radius=max(radius,hypot(x-center[0],y-center[1]));
      }
      if(!ok){
        m.w.length=m.m.length=start;m.n.length=m.c.length=m.p.length=3*start;
        continue;
      }
      let fig=null;
      const cradle=nurseries.find(p=>!p.used&&hypot(p.x-roots[0][0],p.y-roots[0][1])<5.661);
      if(cradle){
        // 这道背风崖的滴根从侧边伸向水道，保持坡道前的通视线。
        const head=cradle.lean?1.374:a;
        const foot=roots[0]===roots[2]?roots[1]:roots[2];
        fig=curtain(m,L,roots[0],foot,head,r,i,cradle.s,wet,light);
        if(fig){
          const leafArea=m.w.length-fig.start;
          let safe=fig.knot>=6&&leafArea+fringe<=3680*3;
          let span=radius,bottom=low,peak=high;
          for(let h=3*fig.start;safe&&h<m.p.length;h+=3){
            const x=m.p[h],y=m.p[h+1],z=m.p[h+2],floor=L.ground(x,y),roof=L.roof(x,y);
            if(floor==null||roof==null||z<floor+12.474||z>roof-.241||L.clear(x,y)<2.82)safe=false;
            span=max(span,hypot(x-center[0],y-center[1]));
            bottom=min(bottom,z);peak=max(peak,z);
          }
          if(safe){
            count.drapes++;count.threads+=fig.knot;fringe+=leafArea;
            cradle.used=true;low=bottom;high=peak;radius=span;
          }else{
            m.w.length=m.m.length=fig.start;m.p.length=m.n.length=m.c.length=3*fig.start;
            fig=null;
          }
        }
      }
      caps.push(center[0],center[1],low-.035,high+.035,radius+.07);
      used.push([...center,w]);count.ledges++;if(garden)count.gardens++;if(drape)count.scarves++;
      if(center[2]-L.ground(...center)>24.761)count.peaks++;
    }
    m.sway=prior;
    count.faces=(m.w.length-begin)/3;
  }

  // 接雨冠下的另一端从天窗石颚垂落。相邻几道岩脊各留裸露段，能透过树根看见天光。
  function wetBrow(m,L,F){
    const ribs=L.wallRibs,edges=ribs&&P.DEPTH_ART.mistEdges(ribs);
    const prior=m.sway,net=m.w.length,roots=[],wet=F.data.stats.brow={clumps:0,tips:0,faces:0};
    if(!edges?.length)return;
    const {caps}=ribs;
    const B=P.BOTANY;
    // 洞口雨水会沿岩脊汇到低处，在有明水的几处井隙试着落根。
    const profile=[[L.eyes[0],-.87,-.596],[L.eyes[0],-.436,.745],[L.eyes[0],.459,-.815],
      [L.cleft,-.031,-1.238],[L.cleft,.097,-1.242],[L.cleft,-.385,-1.541],[L.cleft,.587,-.378],[L.cleft,.831,.156],
      [L.eyes[4],-.863,.381],[L.eyes[3],.359,-.948]];
    for(const [[x,y,w,h],u,v] of profile){
      const cx=x+u*w,cy=y+v*h;
      const joins=[];
      for(const [p,q,b,a] of edges){
        if(abs(p[0]-cx)>7.223||abs(p[1]-cy)>8.838)continue;
        const size=hypot(q[0]-p[0],q[1]-p[1]);
        if(size<.43||size>3.392)continue;
        const root=shift(p,q,.562),[X,Y,Z]=root,fore=L.ground(X,Y);
        if(fore==null||Z-fore<23.848||L.edge(X,Y)<2.747||L.clear(X,Y)<3.37)continue;
        if(roots.some(r=>hypot(X-r[0],Y-r[1])<6.342))continue;
        const score=hypot(X-cx,Y-cy)-.417*size-.018*(Z-fore);
        joins.push({p,q,root,score});
      }
      joins.sort((a,b)=>a.score-b.score);
      for(const {p,q,root} of joins.slice(0,9)){
        const [x0,y0,z0]=root;
        const a=atan2(y-y0,x-x0),salt=x0*1.217+y0*.493;
        const n=i=>noise(salt,i),size=.723+.493*n(86);
        const A=axes(root,a),save=m.w.length;
        const tip=A(.71,-.146,-.877),throat=A(.936,.384,-1.741);
        B.twig(m,[p,root,tip,throat],.208,.134,'#5b553e',M.bark,4,true);
        B.twig(m,[q,tip],.156,.114,'#544737',M.bark,4,true);
        // 一侧叶心向着水气；下垂的叶耳藏在阴影，亮的是越过阴檐的一片。
        const color=mix('#486846','#9caa57',n(92));
        for(let i=0;i<8;i++){
          const side=(i%2===1?1:-1),tilt=.51+.323*i+.672*n(i+5);
          const b=a+tilt*side,l=(.758+1.897*n(i+44))*size;
          const from=i<4?tip:throat,w=l*(i<4?.336:.255);
          const dz=i<4?l*(-1.169+.932*n(i+8)):-l*(.667+1.846*n(i+9));
          B.leaf(m,from,b,l,dz,l*.864,w,'#233c2e',tint(color,1.157-.047*i),salt+i,i===3||i===6?0:3,2,3);
        }
        const rank=3+floor(2*n(89));
        for(let i=0;i<rank;i++){
          const side=(i%2===1?1:-1),b=a+side*(.359+1.132*n(i+66));
          const span=size*(5.722+n(i+117)*7.629),lean=.438+1.317*n(i+342);
          const frame=axes(i===0?tip:throat,b);
          const p1=frame(lean*.373,.339*side,-.131*span),p2=frame(lean*.74,.215*side,-.313*span);
          const p3=frame(lean*.713,.146*side,-.617*span),p4=frame(lean+.211,.382*side,-span);
          B.twig(m,[i===0?tip:throat,p1,p2,p3,p4],.063+n(i+227)*.096,.032,
            mix('#3b4633','#988452',n(i+17)),M.bark,3,true);
          for(let j=0;j<3;j++){
            const from=[p1,p2,p3][j],l=.472+.503*n(i+j*3+64);
            B.leaf(m,from,b+side*(j%2?-.771:1.176),l,l*(-2.106+.357*n(i+j)),l,.276*l,
              '#21372c',tint(color,1.27-.174*j),salt*i+j,3,2,3);
          }
        }
        let radius=0,low=z0,high=z0;
        let ok=m.w.length-net<3*1652;
        for(let i=3*save;ok&&i<m.p.length;i+=3){
          const x=m.p[i],y=m.p[i+1],z=m.p[i+2],g=L.ground(x,y);
          if(g==null||z<g+13.42||z>L.roof(x,y)+.592||L.clear(x,y)<2.446)ok=false;
          radius=max(radius,hypot(x-x0,y-y0));low=min(low,z);high=max(high,z);
        }
        if(ok&&F.data.leaves.some(o=>o.tall&&o.p[2]+o.r*1.119>low&&hypot(x0-o.p[0],y0-o.p[1])<o.r*1.143+radius))ok=false;
        if(!ok){
          m.w.length=m.m.length=save;m.c.length=m.p.length=m.n.length=3*save;
          continue;
        }
        roots.push(root);wet.tips+=rank;wet.clumps++;
        caps.push(x0,y0,low-.036,high+.036,radius+.033);
        break;
      }
    }
    m.sway=prior;
    wet.faces=(m.w.length-net)/3;
    // 天窗口沿借用草岸总预算，不能混进草甸面数，草甸仍由完整的棉穗和莎草组成。
  }

  function build(m,L){
    const old=L.fenData;
    const marks=L.marks||=[];
    // 重建网格时只剔除上一次由本层追加的资料，工作线程拷贝后的数据不依赖引用相等。
    if(old){
      const purge=(a,keys,key)=>{const set=new Set(keys.map(key));for(let i=a.length-1;i>=0;i--)if(set.has(key(a[i])))a.splice(i,1);};
      purge(L.solids,old.solids,b=>[b.u,b.v,b.z,b.r,b.h].join('/'));
      purge(marks,old.marks,b=>b.join('/'));
    }
    const data=L.fenData={unfold:[],marks:[],solids:[],work:[],leaves:[],perches:[],fens:[],runoff:[],stats:{}},stats=data.stats;
    const initial=m.w.length;
    // 从山路走近每个望水滩，可以穿过两侧大叶之间的光隙。叶柄和下层接水叶都不能
    // 占住这个位置，上层树冠仍可跨过。方向取最近的进路，兼顾入口和回望。
    const passages=L.pins.filter(p=>p.kind==='view').map(p=>{
      let best,dist=Infinity;
      for(const s of L.seg){
        const d=hypot(s.a[0]-p.u,s.a[1]-p.v);
        if(d<dist){best=s;dist=d;}
      }
      const len=hypot(best.dx,best.dy)||1;
      return [p.u,p.v,best.dx/len,best.dy/len];
    });
    function darkens(x,y,r){
      for(const [u,v,dx,dy] of passages){
        const s=max(-5.966,min(5.966,(x-u)*dx+(y-v)*dy));
        if(hypot(x-u-s*dx,y-v-s*dy)<r+.354)return true;
      }
      return false;
    }
    const F={
      data,darkens,toes:[],begin:initial,
      mark(p,w){const value=[...p,w];data.marks.push(value);marks.push(value);},
      solid(p,r,h){const value={u:p[0],v:p[1],z:p[2],r,h};data.solids.push(value);L.solids.push(value);},
      room(x,y,r,occupied=true){
        if(!Number.isFinite(x+y+r)||L.clear(x,y)<r+2.02||L.edge(x,y)<r+.48)return false;
        if(hypot(x-L.start.u,y-L.start.v)<8.13+r||hypot(x-L.end.u,y-L.end.v)<8.13+r)return false;
        const z=L.ground(x,y);
        if(z==null||L.doors.some(q=>abs(z-q.z)<24.5&&abs(x-q.x)<23+r&&abs(y-q.y)<23+r&&q.side*((x-q.x)*q.X+(y-q.y)*q.Y)<2.15+r))return false;
        if(data.work.some(p=>hypot(p.u-x,p.v-y)<r+2.048||hypot(p.u-2.2-x,p.v-y)<r+1.073))return false;
        return !occupied||!L.solids.some(p=>hypot(p.u-x,p.v-y)<p.r+r+.145);
      }
    };
    for(const pin of L.pins)if(pin.kind==='work'){
      const {u,v,z,at}=pin;
      const q=[u,v,z],wl=L.water(u,v);
      const item={q,u,v,z,at,wl,aim:add(q,0,0,[1.54,1.21,1.26][at])};
      data.work[at]=item;
      m.pk(7800+at);
      sedge(m,F,L,item);
      m.pk(0);
      F.solid(q,1.067,[4.6,2.134,1.423][at]);
    }
    stats.work=(m.w.length-initial)/3;
    waterCourses(m,L,F);
    stats.water=(m.w.length-initial)/3-stats.work;
    foothills(m,L,F);
    groundcover(m,L,F);
    windRibbons(m,L,F);
    stats.core=(m.w.length-initial)/3;
    marshBeds(m,L,F);
    rainTerrace(m,L,F);
    wetBrow(m,L,F);
    traces(m,L,F);
    stats.total=(m.w.length-initial)/3;
    return data;
  }

  // 高冠的上层把水引向下层。株心靠近山壁，叶伸到路边上方，人在根下可仰看叶背。
  // 一张叶子的冠幅不能拿来当作地面的碰撞半径。拟放置前以实际局部地形采样净高。
  // 大叶越老，叶柄下部越会沿泥面摊开。板根、根颈和柄是一张连续的表皮，
  // 各自的根肋贴岸生长，木质纹路和青苔随同一条轮廓逐渐收进叶背。
  function buttress(m,L,base,root,hock,mid,crown,tip,s,toes) {
    const n=30,rings=[],end=add(tip,0,0,.478);
    const ribs=Array.from({length:5},(_,i)=>({
      length:1.437+.791*noise(s,i+72),height:.736+.527*noise(s,i+499),
      twist:.478*noise(i+47,s)-.239,skin:noise(4*s,i)
    }));
    const normal=(a,b,c,d)=>{
      const x=b[0]-a[0],y=b[1]-a[1],z=(b[2]-a[2])/K;
      const u=d[0]-c[0],v=d[1]-c[1],w=(d[2]-c[2])/K;
      return unit(y*w-z*v,z*u-x*w,x*v-y*u);
    };
    for(let i=0;i<n;i++){
      const side=(i+3)%6-3,r=ribs[floor((i+3)/6)%5];
      const crest=[1,side>0?.703:.612,.201,.034][abs(side)];
      const angle=s+T*i/n+.047*sin(2*i*T/n+s);
      const toe=angle+r.twist*crest;
      const far=lerp(.762+.193*sin(i+s),r.length,crest);
      const light=noise(i,s+163);
      const wet=mix('#373a2c','#4e5542',light);
      const earth=mix('#4f4132','#846043',.617*crest+.383*light);
      const bark=mix('#524738','#88714b',.814*crest+.186*r.skin);
      const green=mix('#404f35','#798054',.542*crest+.458*light);
      const old=mix(earth,green,.685*ease(.19,.696,sin(toe*2.81+s)*.561+.45));
      const put=(k,p,c)=>{
        const h=k>=6?1:clamp((p[2]-L.ground(p[0],p[1])+.289)/5.791);
        const code=327680+Math.round(255*h)*256+Math.round(i*255/n);
        (rings[k]??=[]).push({p,c,code});
      };
      const tipOfRoot=step(base,toe,far),foot=L.ground(tipOfRoot[0],tipOfRoot[1]);
      tipOfRoot[2]=foot-.326;
      put(0,tipOfRoot,tint(wet,.671));
      if(!side)toes.push([step(base,toe,far*.838),toe,s+1.31*i]);
      const rise=(k,radius,a,h,c)=>{
        const p=step(base,a,radius);
        p[2]=L.ground(p[0],p[1])+h;
        put(k,p,c);
      };
      rise(1,.927*far,toe,.061+.074*crest,wet);
      rise(2,lerp(.664,far,.693),toe+.018*crest,.163+crest*r.height*.371,mix(old,wet,.447));
      rise(3,lerp(.617,far,.386),angle+.719*r.twist*crest,.383+crest*r.height*.736,old);
      const ankle=shift(base,root,.39);
      const lip=step(ankle,angle+.357*r.twist,.611+.243*crest,.571*r.height*crest);
      lip[2]=max(lip[2],rings[3][i].p[2]+.212);
      put(4,lip,mix(old,bark,.319));
      put(5,step(root,angle,.54+.161*crest,.319*crest),mix(bark,green,.236));
      put(6,step(shift(root,hock,.665),angle-.037*sin(s),.535+.073*crest),tint(bark,.938));
      put(7,step(shift(hock,mid,.445),angle+.078,.462+.087*crest),mix(bark,green,.474));
      put(8,step(mid,angle+.116,.41+.066*crest),mix(bark,green,.325));
      put(9,step(shift(mid,crown,.634),angle+.149,.349+.058*crest),mix(bark,green,.729));
      put(10,step(shift(crown,tip,.433),angle+.172,.297+.071*crest),mix(bark,green,.547));
      put(11,step(end,angle+.19,.319+.054*crest),tint(green,.632));
    }
    for(let j=0;j<rings.length;j++)for(let i=0;i<n;i++){
      const row=rings[j];
      const a=row[(i+n-1)%n],b=row[(i+1)%n];
      const c=rings[max(0,j-1)][i],d=rings[min(rings.length-1,j+1)][i];
      row[i].n=normal(a.p,b.p,c.p,d.p);
    }
    const tri=(a,b,c)=>{
      m.triN(a.p,b.p,c.p,a.n,b.n,c.n,a.c,b.c,c.c,M.bark);
      const k=m.w.length;
      m.w[k-3]=a.code;m.w[k-2]=b.code;m.w[k-1]=c.code;
    };
    for(let j=1;j<rings.length;j++)for(let i=0;i<n;i++){
      const k=(i+1)%n,a=rings[j-1][i],b=rings[j-1][k],c=rings[j][k],d=rings[j][i];
      if(k===0){
        const toe={...b,code:b.code+255},tip={...c,code:c.code+255};
        tri(a,toe,tip);tri(a,tip,d);
      }else{tri(a,b,c);tri(a,c,d);}
    }
    for(let i=0;i<n;i++){
      const row=rings[rings.length-1];
      const up=[0,0,1],a=row[i],b=row[(i+1)%n];
      m.triN(a.p,b.p,end,up,up,up,a.c,b.c,'#374635',M.bark);
    }
  }
  // 向光卷展的新叶还未张成雨碗，叶柄从主柄转弯处斜生。幼叶一边含卷，另一边背光。
  // 沿每段叶脉验算岩盖和脚下，苔岸长高时换到树干另一侧，不能从天顶穿出去。
  function scrollLeaf(m,L,mid,crown,p,r,a,k){
    const z0=p[2],sc=.759+.234*noise(k,192),spread=r>4.617||noise(k,492)>.902;
    const angles=spread?[2.483,-2.117,1.512,-1.283,2.967]:[1.971,-2.243,2.631,-1.667,2.887];
    for(let j=0;j<angles.length;j++){
      const d=a+angles[(j+Math.floor(noise(k,427)*5))%5];
      const base=shift(mid,crown,.387);
      const reach=spread?.814:1.512,drop=spread?1.244:.242;
      const pivot=step(base,d,reach*.391*r,z0-base[2]-max(drop*1.11,.843)*r);
      const nose=step(base,d,reach*.748*r,z0-base[2]-max(drop*1.055,.594)*r);
      const center=step(base,d,reach*r,z0-base[2]-drop*r);
      const stem=shift(base,pivot,.64);stem[2]-=.171*r;
      const turn=d+(noise(k,6)-.5)*1.166;
      const rows=[];
      let gap=1e4,top=1e4;
      const measure=q=>{
        const u=q[0],v=q[1],floor=L.ground(u,v);
        if(L.edge(u,v)<.667||floor==null)return false;
        gap=min(gap,q[2]-floor);top=min(top,L.roof(u,v)-q[2]);
        if(q[2]-floor<9.624||L.roof(u,v)-q[2]<1.182)return false;
        return true;
      };
      if(!measure(stem)||!measure(pivot)||!measure(nose)||!measure(center))continue;
      const A=axes(center,turn);
      const side=noise(k,92)>.5?-1:1;
      let reject=false;
      const segments=spread?11:7;
      for(let level=0;level<=segments;level++){
        const d=level/segments,u=spread?.5-.5*cos(PI*d):d;
        const curl=sin(u*PI)**.607,h=1.427*u+.268*sin(PI*u);
        const offset=.089*u+.292*u*u;
        const w=(.037+.56*curl)*sc,thin=1.-u*.287;
        const row=[];
        for(let l=-3;l<=3;l++){
          const t=l/3;
          const tight=t*side<0?.412:1.;
          const theta=t*(2.732-.667*u)*tight;
          const width=(sin(theta)*.78+.454*t*(1.-tight))*w;
          const depth=1.-cos(theta);
          // 同一根茎，背面的年轻叶子仍包在一起，水边的老叶朝低处斜展开。
          // 叶耳在柄侧向内包，远端的褶皱会卷到背阴一面。
          const lip=abs(t),furl=sin(PI*u)*sin(PI*u);
          const arc=sin(PI*u)**.487;
          const skin=.013+(.619+.207*sc)*arc*(.792+.211*(1.-u));
          const hem=lip*.046*sin(4*PI*u+.661*k+2.371*t)*arc;
          const fold=.322*lip*lip+.247*t*side+.183*hem;
          const length=1.281*u-.092*arc*lip*lip+.048*furl;
          const lift=.311*u+.397*furl+.243*u*u*noise(k,14);
          const q=spread?A(r*length,r*((t*skin+.826*hem)-.219*side*u*u),
             r*(lift+fold*arc-.723*u*u*u+.083*hem)):
             A(r*(offset+.121*depth*curl),
             r*(width-.184*side*u*u),r*(h-.174*curl*depth-.107*u*t+.029*sin(6.47*t+k)*curl));
          if(!measure(q))reject=true;
          const norm=spread?unit(.409*cos(turn)-.366*t*sin(turn),.409*sin(turn)+.366*t*cos(turn),-.782):
             unit(-cos(turn)-sin(turn)*sin(theta),-sin(turn)+cos(turn)*sin(theta),.331+depth*.316);
          const base=t>0?'#435843':'#365645',lit=l===0?'#a4b65e':'#89a355';
          const c=tint(mix(base,lit,.477*curl+.491*u),.824+.135*noise(k+level,l)+.21*(1.-abs(t))*thin);
          // 叶肋与卷曲的幼叶共面。新长的叶柄极细，不再另外覆一排会穿出的三角楔。
          const uv=spread?[lip*u,u,0]:0x230000+Math.round(255*u)*256+Math.round(4*u)*0x40000+
            128+Math.round(83*curl*t);
          row.push({q,n:norm,c,uv});
        }
        rows.push(row);
      }
      if(reject)continue;
      // 副叶转向受光处，折面亮暗要沿叶面法线连续。
      if(spread)for(let j=0;j<rows.length;j++)for(let i=0;i<7;i++){
        const left=rows[j][max(0,i-1)].q,right=rows[j][min(6,i+1)].q;
        const low=rows[max(0,j-1)][i].q,top=rows[min(segments,j+1)][i].q;
        const x=right[0]-left[0],y=right[1]-left[1],z=(right[2]-left[2])/K;
        const u=top[0]-low[0],v=top[1]-low[1],w=(top[2]-low[2])/K;
        const normal=unit(y*w-z*v,z*u-x*w,x*v-y*u);
        rows[j][i].n=unit(...shift(rows[j][i].n,normal,.825));
      }
      const col=mix('#4e693b','#706348',noise(13,k));
      // 卷叶叶柄的两个旧折点会在逆光里读成折断的枝。按向光弧线收圆，
      // 仍用同一个肩部和叶芽的实心点，并逐段复核对顶棚和脚下的余量。
      const nodes=[base,stem,pivot,nose,center],path=[base];
      for(let k=1;k<nodes.length-1;k++){
        const left=shift(nodes[k],nodes[k-1],.383),right=shift(nodes[k],nodes[k+1],.383);
        path.push(left,shift(shift(left,nodes[k],.5),shift(nodes[k],right,.5),.5),right);
      }
      if(!path.every(measure))continue;
      path.push(center);if(spread)path.push(rows[1][3].q);
      P.BOTANY.twig(m,path,r*(spread?.064:.044),r*(spread?.024:.011),col,M.bark,5);
      const tri=(a,b,c)=>{
        m.triN(a.q,b.q,c.q,a.n,b.n,c.n,a.c,b.c,c.c,spread?M.flat:M.leaf);
        if(spread){m.gardenUV(2,a.uv,b.uv,c.uv);return;}
        const i=m.w.length-3;
        m.w[i]=a.uv;m.w[i+1]=b.uv;m.w[i+2]=c.uv;
      };
      for(let j=1;j<rows.length;j++)for(let i=0;i<6;i++){
        const q=rows[j-1],s=rows[j];
        tri(q[i],q[i+1],s[i]);tri(s[i],q[i+1],s[i+1]);
      }
      return {base,gap,top};
    }
  }
  function highCanopy(m,L,F,pin,seed){
    const w=L.sheets.find(q=>hypot(q.x-pin.u,q.y-pin.v)<6);
    for(let i=0;i<57;i++){
      const s=i*.988+seed*17,a=2.396*s,b=a+PI,r=3.839+noise(s,2)*1.974;
      const u=pin.u+cos(a)*(r+4.274),v=pin.v+sin(a)*(r+4.274);
      if(!F.room(u,v,2.526)||F.darkens(u,v,1.73))continue;
      const base=node(L,u,v,-.167);
      const stem=step(base,b,r*.51),A=axes(base,b);
      let high=48,low=14.78;
      for(let j=0;j<23;j++){
        const q=step(stem,j*2.394,(j%2===1?.681:1.223)*r),x=q[0],y=q[1];
        if(L.edge(x,y)<1.09||hypot(x-L.end.u,y-L.end.v)<8.6||hypot(x-L.start.u,y-L.start.v)<8.6){high=0;break;}
        high=min(high,L.roof(x,y)-base[2]-2.6);
        low=max(low,L.ground(x,y)-base[2]+9.95+r*.791);
      }
      if(high<low)continue;
      const h=low+(high-low)*(.32+.541*noise(seed,41)),center=add(stem,0,0,h);
      const tip=bowl(m,center,r,b,s,26);
      // 根板从原位托住斜生的叶柄，靠近水窝时才抬起。露出叶脉间自然的天隙。
      const lean=(noise(seed,337)>.5?-1:1)*(.123+.103*noise(seed,427))*r;
      const root=A(.021,.116*lean,h*.186),pole=A(.524+.181*noise(seed,382),lean,h*.546);
      const hock=A(.131,lean*.706,h*.395),crown=step(shift(pole,tip.root,.514),b+.944*lean,.153);
      const mid=shift(pole,shift(hock,crown,.406),.431);
      buttress(m,L,base,root,hock,mid,crown,tip.root,s,F.toes);
      const scroll=scrollLeaf(m,L,mid,crown,center,r,b,seed);
      if(scroll)F.data.unfold.push(scroll);
      for(let j=0;j<5;j++){
        const t=j*T/5+s+.541*noise(s,j);
        const warm=noise(seed+j,49);
        blade(m,step(root,t,.219),t,.464+.093*warm,3.47+.842*warm,1.251+.784*noise(seed,31+j),baseLeaf(j),seed+j,j%2===1,9);
        const arc=step(mid,t,.231);
        blade(m,arc,t+.231+.367*noise(74,s+j),.716+.176*noise(s,j),4.299+1.026*sin(j+s),1.464+.824*noise(483,s+j),baseLeaf(j+3),seed+j+.4,j%2===0,7);
        // 叶背凝水只在较低的凹缘上汇成小滴。原先每圈同长的褐线从叶缘穿向天空。
        if(j>=2)continue;
        const q=tip.rim[(j*13+4+floor(8*noise(seed,j)))%26],R=.032+.034*noise(49,s+j);
        if(q[2]-L.ground(q[0],q[1])>10.47)
          pod(m,add(q,0,0,-R*1.43),R,R*1.913,'#b5c8ab',5,M.lake);
      }
      F.solid(base,2.341,h);
      F.data.leaves.push({p:center,r,tip:tip.tip,wet:tip.wet,seed,tall:true});
      const from=tip.tip,x=from[0],y=from[1],z=L.water(x,y);
      if(z!=null||!w)F.data.runoff.push({from,to:[x,y,(z??L.ground(x,y))+.035],seed:s,rain:z==null});
      return true;
    }
    return false;
  }
  // 一张被风折断的老叶仅剩红褐肋与蜷起的半边。断口和藻斑能从枯舟庭主路侧看到。
  function skeleton(m,L,F,p,a,s){
    const H=axes(p,a);
    function edge(x,d,r){
      const f=x/3.14,c=max(0,1-f*f);
      const y=(1.171*sqrt(c)+.092*sin(3*x+s))*d*r;
      return [x,y,.421+1.151*f*f+(d<0?1.914:.811)*r*r+.22*sin(x+2.68*r)];
    }
    const R=(x,d,r)=>H(...edge(x,d,r));
    for(let j=0;j<16;j++){
      const left=-3.14+j*.3925,right=left+.3925;
      cord(m,[R(left,0,0),R(right,0,0)],.138,.126,'#654531',5,M.bark);
      for(const d of [-1,1]){
        const end=R(left,d,.927);
        cord(m,[R(left,0,0),R(left,d,.523),end],.074,.036,d<0?'#9b6c48':'#77523a',4);
        for(let k=0;k<3;k++){
          if(k>0&&noise(j,d+k*7)<(d>0?.51:.21))break;
          const f=k/3,t=(k+1)/3;
          m.quad(R(left,d,f),R(right,d,f),R(right,d,t),R(left,d,t),
            tint(d>0?'#756548':'#84503e',.731+noise(s+j,d)*.436),M.bark);
        }
      }
      if(j%3===0){
        const h=R(left,0,0),foot=node(L,h[0],h[1],-.196);
        cord(m,[foot,step(foot,a-.712,.148,.283),h],.226,.097,'#544533',4,M.bark);
        mound(m,h,.246,.438,j*.817);
        F.solid(foot,1.245,max(3.48,p[2]-foot[2]+3.821));
      }
    }
  }
  function foothills(m,L,F){
    const data=F.data,stats=data.stats,initial=m.w.length;
    for(const i of [10,3,7,1,4,8,5,9,6,2])highCanopy(m,L,F,L.pins[i],i+43);
    stats.crowns=(m.w.length-initial)/3;
    const ruin=L.pins[10];
    for(let k=0;k<90;k++){
      const a=k*2.399,p=step([ruin.u,ruin.v,ruin.z],a,6.58);
      if(!F.room(p[0],p[1],3.694))continue;
      skeleton(m,L,F,node(L,p[0],p[1],.033),a+1.571,2.55);
      break;
    }
    for(const [i,row] of L.seg.entries()){
      const dir=atan2(row.dy,row.dx);
      let n=0;
      for(let j=0;j<9&&n<2;j++){
        const s=i*27+j*1.731,t=.104+.792*noise(s,11),d=j%2===0?1:-1;
        const loc=step(shift(row.a,row.b,t),dir+1.571*d,3.321+noise(s)*3.182);
        if(!F.room(loc[0],loc[1],1.067))continue;
        const base=node(L,loc[0],loc[1],-.089);
        const level=L.water(loc[0],loc[1]),wet=level!=null;
        if(j%3===2&&n===0)lantern(m,L,F,base,dir,.861+.851*noise(s,3),s);
        else rushes(m,base,dir+.574*d,wet?1.118:.688,s,4);
        if(wet||i%4===0)mound(m,base,.622,.452,s);
        n++;
      }
    }
  }

  // 雨点抵达真实低口后才出现在下层。接水层有自己的波纹和衰减时间。
  function drip(m,d,t,flow){
    const h=d.from[2]-d.to[2];
    if(h<=0)return;
    const fall=sqrt(2*h/(K*9.81)),period=fall+.611+.648*(1-flow);
    const elapsed=frac(t/period+noise(d.seed))*period;
    const u=elapsed/fall;
    const light='#bfd7c4';
    if(u<1){
      const q=shift(d.from,d.to,u*u),s=.039+.012*flow;
      pear(m,q,s,.068+.096*u,light,5,M.glass);
      if(u>.231)pear(m,add(q,0,0,.26*u+.093),s*.469,.047,light,4,M.glass);
    }else if(elapsed-fall<.51){
      const progress=(elapsed-fall)/.51,fade=(1-progress)**2;
      for(let j=0;j<3;j++){
        const small=step(d.to,j*T/3,.023+.156*progress,.077+progress*(1-progress)*.684);
        pear(m,small,.028*fade,.049*fade,light,4,M.glass);
      }
      if(!d.rain){
        for(let j=0;j<11;j++){
          const a=j*T/11,b=a+.541;
          const r=lerp(.051,d.double?.152:.319,progress);
          m.quad(step(d.to,a,r),step(d.to,b,r),step(d.to,b,r+.015*fade),step(d.to,a,r+.015*fade),
            mix('#86a58f','#d2e2c9',fade),M.glass);
        }
      }
    }
    const dew=clamp((elapsed-.188)/(period-.153));
    if(dew>0)pear(m,add(d.from,0,0,-.035*dew),.043*dew,.078*dew,light,5,M.glass);
  }
  function surveyPerch(item,t,eco,player){
    const {p,s}=item;
    const k=frac(t/(7.64+noise(s)*3.514)+noise(s,3)),f=2*PI*k;
    const near=player?1-ease(.91,2.7,hypot(p[0]-player.u,p[1]-player.v)):0;
    const fly=max(near,clamp(1.195*(.271+.707*eco.larvae)*sin(k*PI)**4));
    const dir=f+1.719+s;
    const q=add(p,fly*.614*cos(dir),fly*.405*sin(dir),.094+fly*(.644+.486*cos(2*f)+.144*sin(8.19*t)));
    return {q,a:dir+1.571,fly};
  }
  // 桨翅沼蜓的四翼、环腹与足共用胸部轴心。收拢翅膀的间隙足尖碰到花序。
  function amber(m,item,t,eco,player){
    const {q,a,fly}=surveyPerch(item,t,eco,player),A=axes(q,a),p=A(.058,0,.017);
    pod(m,q,.057,.086,'#93502e',7);
    pod(m,p,.046,.074,'#c0753c',7);
    const arc=[q,A(-.094,0,.014),A(-.223,0,.063),A(-.329,0,.09)];
    for(let j=0;j<3;j++)cord(m,[arc[j],arc[j+1]],.029-.004*j,.024-.006*j,j%2?'#b15a37':'#e3994a',5);
    for(const d of [-1,1]){
      pod(m,A(.089,d*.034,.041),.022,.048,'#2f4542',6);
      pear(m,A(.101,d*.037,.064),.008,.012,'#eedfb6',4);
      for(let j=0;j<3;j++){
        const x=(j-1)*.047;
        const joint=A(x,d*.05,-.036),toe=A(x*1.164,d*.03,-.129+.047*fly);
        cord(m,[A(x*.52,d*.021,-.013),joint,toe],.005,.002,'#603829',3);
      }
      for(const j of [-1,1]){
        const root=A(j*.026,d*.02,.064);
        const reach=.235+.097*fly,osc=sin(t*(35.391+2*noise(item.s))+j*.18),h=.156+fly*osc*.357;
        const end=A(-.031+j*.127,d*reach,h),down=A(j*.114-.103,d*reach*.746,.544*h);
        const high=A(.05+j*.099,d*reach*.654,.124+h*.659);
        m.tri(root,down,end,'#c58c51',M.glass);
        m.tri(root,end,high,'#f1c887',M.glass);
        m.tri(root,end,shift(end,high,.216),'#a6643c',M.flat);
        m.tri(high,end,shift(high,root,.117),'#925032',M.flat);
      }
    }
  }
  function dyn(m,L,o={}){
    const d=L.fenData,eye=o.eye;
    if(!d||!eye)return;
    const time=o.t||0,eco=o.eco||{shelter:.33,wick:.36,bed:.17,larvae:.4,flow:.45,mist:.3};
    const flow=eco.flow??.42;
    for(const p of d.work)if(away(p.q,eye)<44)active(m,p,time,eco,o.work,away(p.q,eye)<6.83);
    for(const a of d.runoff)if(away(a.from,eye)<32)drip(m,a,time,flow);
    for(const a of d.perches)if(eco.larvae>.071&&away(a.p,eye)<17&&away(a.p,eye)>.663)amber(m,a,time,eco,o.player);
    for(let i=0;i<d.fens.length;i++){
      const p=d.fens[i];
      if(away(eye,p)>22)continue;
      for(let j=0;j<4;j++){
        const s=i*131+j*2.413,f=frac(.32*time+noise(s)),v=sin(.412*time+j);
        const q=step(p,s,.326+.295*f*v,.09+f*(.756+.821*eco.mist));
        const opacity=sin(f*PI)**2,r=opacity*(.011+.009*flow);
        pear(m,q,r,r*1.715,j%3===0?'#ebb86e':'#bad0bb',4,M.glass);
      }
    }
  }

  P.DEPTH_FEN={build,dyn,aim};
  (P.geometryModules||={}).depthFen=loadDepthFen;
})();
