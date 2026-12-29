(function harborDynamics(){
  'use strict';
  const PP=window.PP,PI=Math.PI,H=2.83/1.155;
  const {sin,cos,abs,hypot}=Math;
  const clamp=x=>Math.max(0,Math.min(1,x));
  const inner=44.43,outer=46.99,turn=(outer-inner)*.5,mid=inner+turn;
  const quay=26.42,head=19.68,straight=quay-head,arc=PI*turn;
  const collect=.267,loaded=.352,unload=.942,journey=straight+2*arc;
  const city=()=>PP.G?.save?.econ?.metro;
  const active=m=>m?.v===1&&Array.isArray(m.road)?m.road.find(b=>b.sail&&b.until>b.sail):null;
  // 先空艇驶往暮星号，靠船装箱，再走外侧航道回到驿站。直道和两处转弯相切。
  // 短暂提速、匀速和制动按航程而非帧数插值。靠岸时保留空周转箱。
  function ease(t){
    const r=.15;
    return t<r?t*t/(2*r*(1-r)):t>1-r?1-(1-t)*(1-t)/(2*r*(1-r)):(t-r*.5)/(1-r);
  }
  function cruise(part){
    const t=clamp(part);
    let u=inner,v=quay,yaw=0,drive=0;
    if(t<collect){
      const f=t/collect;
      v-=straight*ease(f);drive=Math.min(1,f/.15,(1-f)/.15);
    }else if(t<loaded)v=head;
    else if(t<unload){
      const f=(t-loaded)/(unload-loaded),s=journey*ease(f);
      drive=Math.min(1,f/.15,(1-f)/.15);
      if(s<arc){
        yaw=s/turn;u=mid-turn*cos(yaw);v=head-turn*sin(yaw);
      }else if(s<arc+straight){
        yaw=PI;u=outer;v=head+s-arc;
      }else{
        yaw=PI+(s-arc-straight)/turn;u=mid-turn*cos(yaw);v=quay-turn*sin(yaw);
      }
    }
    return {u,v,yaw,part:t,drive};
  }
  const timePart=(b,t)=>b?clamp((t-b.sail)/(b.until-b.sail)):0;
  const sailing=(b,t)=>cruise(timePart(b,t));
  // 与船身同向的小艇轮廓。首尾局部收进，给游泳者肩膀和起伏的水线留余量。
  function clearance(p,u,v){
    const du=u-p.u,dv=v-p.v,c=cos(p.yaw),s=sin(p.yaw);
    const x=abs(c*du+s*dv),y=-s*du+c*dv;
    const a=x-.551,b=abs(y+.018)-1.134;
    return hypot(Math.max(0,a),Math.max(0,b))+Math.min(0,Math.max(a,b));
  }
  let state=null;
  function reset(){
    if(state?.waiting)PP.save?.soon();
    state=null;
  }
  function hit(u,v,z,h){
    if(u<42.6||u>48.9||v<16.68||v>29.5||z>3.79||z+h<-.72)return false;
    const p=state?.p||sailing(active(city()),Date.now());
    return clearance(p,u,v)<.245;
  }
  // 船让人，绝不挪动玩家。把实际让行时长计入本次航程，跨盘点也仍是同一个批次。
  // 模型渲染、门中的远景和水面反射均只读结果，不重复推进存档。
  function advance(q,b,now=Date.now()){
    if(!b){if(state)reset();return;}
    if(!state||state.b!==b||state.now>now){
      state={b,now:Math.min(now,Math.max(b.sail,now-34)),p:sailing(b,now),waiting:false};
    }
    const a=state.now,dt=now-a;
    if(dt<=0)return;
    let stopped=false;
    if(q&&q.u>42.35&&q.u<49.36&&q.v>16.2&&q.v<30&&q.z<3.88&&q.z>-2.52){
      const n=Math.min(700,Math.max(1,Math.ceil(dt/68)));
      let prior=clearance(state.p,q.u,q.v);
      for(let i=1;i<=n;i++){
        const p=sailing(b,a+dt*i/n),d=clearance(p,q.u,q.v);
        if(d<.53&&d<prior-1e-8){
          const wait=Math.ceil(dt*(n-i+1)/n);
          b.sail+=wait;b.until+=wait;stopped=true;break;
        }
        prior=d;
      }
    }
    if(stopped!==state.waiting){
      if(stopped)PP.ui?.toast?.('补给艇在等你游过，潜下去也能通行',2.1);
      else PP.save?.soon();
    }
    state.now=now;state.waiting=stopped;state.p=sailing(b,now);
    if(stopped)state.p.drive=0;
  }
  const pose=()=>{const b=active(city());return state?.b===b&&b?state.p:sailing(b,Date.now());};
  function detail(){
    const b=active(city());
    if(!b)return '补给艇停泊中 · 登上暮星号可以调货';
    const name=PP.METRO?.goods?.[b.id]?.name||'货物';
    return (state?.waiting?'礼让游泳者':phase(b))+' · '+name+' × '+b.n+' · '+Math.max(0,Math.ceil((b.until-Date.now())/1000))+' 秒';
  }
  function phase(b){
    const t=timePart(b,Date.now());
    return t<collect?'前往暮星号':t<loaded?'正装货':t<unload?'运往驿站':'正在卸货';
  }
  // 船体和周转箱都在 Blender 的米制空间中造型。只在第一次进港时拆分不同材质共用的顶点。
  const fleet=new Map();
  function rig(name){
    if(fleet.has(name))return fleet.get(name);
    const {v,f,palette}=PP.ATELIER.model(name),points=new Map();
    // 往返补给艇迎盐雾的一面压深。帆布绳、朱旗和夜航灯各自保留原来的识别色。
    const tones=palette.map(p=>name==='metroSkiff'&&p.name==='黄铜'?[.383,.371,.342]:p.col);
    const P=[],N=[],C=[],I=[],M=[];
    for(let k=0;k<f.length;k+=4){
      const slot=f[k+3],mat=palette[slot];
      M.push(mat.mat);
      for(let a=0;a<3;a++){
        const ix=f[k+a],key=ix*palette.length+slot;
        if(!points.has(key)){
          const j=6*ix;
          points.set(key,P.length/3);
          P.push(v[j],v[j+1],v[j+2]);N.push(v[j+3],v[j+4],v[j+5]);C.push(...tones[slot]);
        }
        I.push(points.get(key));
      }
    }
    const index=P.length>65535*3?Uint32Array:Uint16Array;
    const t={P:new Float32Array(P),N:new Float32Array(N),C:new Float32Array(C),I:new index(I),M:new Uint8Array(M)};
    const r={t,p:t.P.slice(),n:t.N.slice()};
    fleet.set(name,r);return r;
  }
  function stamp(m,r,axes,p,heave,t,flag){
    const {t:{P,N,C,I,M},p:pos,n}=r;
    const [a,b,c,d,e,f,g,h,i]=axes;
    for(let k=0;k<P.length;k+=3){
      let x=P[k];const y=P[k+1],z=P[k+2];
      if(flag&&z>1.288&&y>.083)x+=.14*(y-.083)*sin(7*t-11*y);
      pos[k]=m.ox+p.u+a*x+b*y+c*z;
      pos[k+1]=m.oy+p.v+d*x+e*y+f*z;
      pos[k+2]=m.oz+heave+H*(g*x+h*y+i*z);
      const nx=N[k],ny=N[k+1],nz=N[k+2];
      n[k]=a*nx+b*ny+c*nz;n[k+1]=d*nx+e*ny+f*nz;n[k+2]=g*nx+h*ny+i*nz;
    }
    const pk=7422*32;
    if(m.capturePet?.(r.t,pos,n,pk))return;
    for(let k=0;k<I.length;k++){
      const j=I[k]*3;
      m.p.push(pos[j],pos[j+1],pos[j+2]);m.n.push(n[j],n[j+1],n[j+2]);
      m.c.push(C[j],C[j+1],C[j+2]);m.m.push(pk+M[(k/3)|0]);m.w.push(-1);
    }
  }
  function wakes(m,p,t){
    const c=cos(p.yaw),s=sin(p.yaw),speed=p.drive;
    const pt=(x,y,h)=>[p.u+x*c-y*s,p.v+x*s+y*c,h];
    // 短弧在船首被推开，细碎的气泡留在船外机后方。停船时收回尾迹。
    for(const side of [-1,1]){
      for(let j=0;j<17;j++){
        const a=(j+t*.61)%1,k=j/17;
        const x=side*(.333+.173*sin(2.4*k)+.089*a+.125*k*speed);
        const y=-.852+1.806*k+.063*a,h=.039+.019*sin(t*2+j);
        const w=.005+.018*(.64+.36*sin(4*j+t*2))*(.34+.66*speed);
        const color=j%3?'#a3d9cd':'#d9ebd9';
        m.tri(pt(x,y,h),pt(x+side*w,y+.036,h),pt(x+side*.012,y+.092,h),color,PP.g3.MAT.flat);
      }
    }
    if(speed<.04)return;
    for(let j=0;j<19;j++){
      const q=(t*.81+j*.618)%1;
      const x=(.078+.295*q)*sin(j*41.24),y=1.09+.91*q*speed;
      const w=(1-q)*.042*speed;
      m.tri(pt(x-w,y,.05),pt(x+w,y,.05),pt(x,y+w*3,.05),'#b1e7e2',PP.g3.MAT.flat);
    }
  }
  function boat(m,o,dusk){
    if(!PP.ATELIER?.has('metroSkiff')||!PP.ATELIER.has('metroCrates'))return;
    const p=pose(),t=o.t||0,M=PP.g3.MAT;
    const c=cos(p.yaw),s=sin(p.yaw),speed=p.drive;
    const rx=.021*sin(1.59*t)+.005*sin(5.721*t)-speed*.023;
    const ry=.025*cos(1.88*t)+.009*cos(3.42*t);
    const x=cos(rx),y=sin(rx),j=cos(ry),k=sin(ry);
    const axes=[c*j,c*k*y-s*x,c*k*x+s*y,s*j,s*k*y+c*x,s*k*x-c*y,-k,j*y,j*x];
    const z=.039*sin(t*1.71)+.031*cos(t*2.8);
    stamp(m,rig('metroSkiff'),axes,p,z,t,true);
    stamp(m,rig('metroCrates'),axes,p,z,t,false);
    const loc=(u,v,h)=>[p.u+axes[0]*u+axes[1]*v+axes[2]*h,p.v+axes[3]*u+axes[4]*v+axes[5]*h,
        z+H*(axes[6]*u+axes[7]*v+axes[8]*h)];
    m.pk(7422);
    const b=active(city());
    const signal=(color,phase)=>{
      const at=loc(0,-.584,1.121);
      m.ball(...at,.055+.009*phase,.108+.036*phase,color,M.glow,4,9);
    };
    // 周转箱留在船上反复使用。出货后每份物资扣上送货地颜色的封签，到港依次解开。
    if(b){
      const hue={market:'#85ac91',bakery:'#d7a156',works:'#9da8b6',garden:'#a5b271',pier:'#c27c50'};
      const tag=hue[PP.METRO?.goods?.[b.id]?.shop]||'#ffcb88';
      const count=b.n||1;
      const blink=.5+.5*sin(5.04*t);
      signal(state?.waiting?'#c67849':stageColor(p.part,tag),blink);
      for(let l=0;l<count;l++){
        if(p.part<collect+.019*(l+1)||p.part>unload+.017*(count-l))continue;
        const a=[[.313,.36,1],[.313,.734,.87],[.646,.36,.742]][l];if(!a)break;
        const [h,v,r]=a;
        for(const side of [-1,1]){
          const pt=loc(side*.309*r,v,h+.151*r);
          m.ball(...pt,.052*r,.137*r,tag,M.glow,4,7);
        }
      }
    }else if(dusk>.45)signal('#ffe69f',.1);
    m.pk(0);wakes(m,p,t);
  }
  const stageColor=(q,hue)=>q<collect?'#dddac0':q<loaded||q>=unload?'#d6a653':hue;
  function bells(m,dusk){
    if(!PP.ATELIER?.has('metroShell'))return;
    const M=PP.g3.MAT,hues=PP.HARBOR_ART?.paint||['#81ddd4','#acd48a','#fbd285','#f3a990','#b69bd5'];
    const light=PP.HARBOR?.light(),age=light?(performance.now()-light.at)/1000:2;
    const warm=age>=0&&age<1.3?Math.exp(-3.61*age):0;
    const c=cos(.39),s=sin(.39),xy=4*1.155/2.83*.737;
    const shell=PP.METRO3D.find(7421);
    const point=(a,b,z)=>[shell.u+xy*(c*a-s*b),shell.v+xy*(s*a+c*b),shell.z+2.948*z];
    m.pk(7421);
    for(let j=0;j<5;j++){
      const t=2.423-(j-2)*.457;
      const r=point(.803*cos(t),.694*sin(t),.342);
      const w=light?.tone===j?warm:0;
      m.cyl(r[0],r[1],r[2]-.071,r[2]+.048,.139,.124,'#53736f',M.metal,12);
      m.cyl(r[0],r[1],r[2]+.048,r[2]+.088,.124,.109,'#a4bab0',M.metal,12);
      m.ball(r[0],r[1],r[2]+.091,.097,.186+.037*w,hues[j],dusk>.4||w>.01?M.glow:M.flat,5,11);
      if(w>.025){
        m.ball(r[0],r[1],r[2]+.236,.045*w,.081*w,'#ffffce',M.glow,4,8);
        for(let k=0;k<17;k++){
          const a=k*PI*2/17,d=.133+.062*(1-w);
          m.ball(r[0]+cos(a)*d,r[1]+sin(a)*d,r[2]+.068+.292*(1-w),.015*w,.026*w,hues[j],M.glow,3,5);
        }
      }
    }
    m.pk(0);
  }
  // 舵台倾角、原点和投影比例与 scripts/blender/metro_bridge.py 对齐。按真实存量和船位读表。
  function panelPoint(x,y,d){
    const s=.602,c=Math.sqrt(1-s*s);
    return [41.15+x,19.47+.112+s*y+c*d,5.272+H*(.259-c*y+s*d)];
  }
  function instruments(m,t,dusk=0){
    if(!PP.ATELIER?.has('metroBridge'))return;
    const M=PP.g3.MAT,data=city(),power=clamp((data?.pool?.power??40)/80);
    const angle=(-.793+.58*power)*PI;
    m.pk(7420);
    const a=panelPoint(-.599,.027,.184),b=panelPoint(-.599+.138*cos(angle),.027+.138*sin(angle),.184);
    // 航海夜表只有四个方位、煤仓刻度和船位夜光。日间仍读烤漆与纸，避免整片表盘自发光。
    const night=dusk>.43;
    m.stem(a,b,.008,.004,night?'#db8265':'#ad4727',night?M.glow:M.metal,6);
    m.ball(...a,.014,.03,'#80644e',M.metal,4,9);
    if(night){
      const mark=(x,y,d,t,r,h,w,c)=>{
        const at=l=>panelPoint(x+l*cos(t),y+l*sin(t),d);
        m.stem(at(r),at(h),w,w*.81,c,M.glow,5);
      };
      for(let i=0;i<4;i++)mark(-1.014,0,.193,(i-1)*PI/2,.128,.157,.0053,i?'#a5c5bc':'#e19b76');
      for(let i=0;i<=10;i+=2)mark(-.599,.027,.175,(-.793+i*.0586)*PI,.132,.155,.0048,i===10?'#d0826e':'#a4bcb3');
      m.ball(...panelPoint(-1.014,0,.219),.008,.019,'#bad7b7',M.glow,3,6);
    }
    const p=pose(),x=.907+.028*(p.u-mid),y=-.013+.028*(p.v-23.175);
    const marker=panelPoint(x,y,.219),to=panelPoint(x+sin(p.yaw)*.032,y-cos(p.yaw)*.032,.22);
    const signal=state?.waiting?'#b54832':active(data)?'#b57132':'#537576';
    m.stem(marker,to,.009,.002,'#77462f',M.metal,6);
    m.ball(...marker,.0145+.002*sin(4*t),.035,night?(state?.waiting?'#d6684c':active(data)?'#df925f':'#9bc5c2'):signal,night?M.glow:M.metal,4,9);
    m.pk(0);
  }
  function draw(m,o,dusk){boat(m,o,dusk);bells(m,dusk);instruments(m,o.t||0,dusk);}
  PP.HARBOR3D={advance,draw,cruise,clearance,pose,hit,reset,detail,phase,waiting:()=>!!state?.waiting};
})();
