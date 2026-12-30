// 河床的低矮附着物。取生成后的三角面高度，裸露的石脊和洄游区之间留有水道。
(function bedsBelowWater(){
  'use strict';
  const P=window.PP,{cos,sin,hypot,min,max,floor:fl,sqrt,atan2}=Math;
  const M=P.g3.MAT;
  const noise=(a,b)=>{const k=sin(a*41.857+b*73.924+.34)*9631.472;return k-fl(k);};
  const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  const nrm=(x,y,z)=>{const d=hypot(x,y,z);return [x/d,y/d,z/d]};
  const coords={
    // [根丛所在的弯、初段流向]。枝叶沿溪摆向深水，桥下留一段看得清礁石和水底的开阔处。
    brook:[[26.7,19.85,1.83],[27.72,20.61,1.68],[17.45,24.62,1.16],[25.93,24.89,1.2],
      [18.6,18.92,1.76],[26.77,23.92,1.55],[23.5,17.51,1.19],[19.57,27.51,1.61],[26.52,27.44,2.17],
      [23.06,28.76,2.06],[21.34,18.535,1.33],[19.02,22.31,1.72],[24.43,26.56,1.25],[24.74,21.212,1.456]],
    lake:[[20.11,16.94,-.12],[24.12,18.22,.52],[24.64,19.36,.35],[22.85,16.53,-.24],
      [19.187,19.32,-.63],[20.04,24.72,.47],[26.23,21.1,.21],[17.91,21.48,.12],[24.87,24.924,.55],[22.95,25.44,-.21],
      [0.53,5.89,1.601],[2.77,7,1.572],[-1.381,9.12,1.485],[2.125,10.113,0.713],
      [-6.817,15.283,1.126],[-5.798,13.525,0.862],[-2.9,15.912,0.873],[5.423,10.476,1.47],
      [9.247,10.889,1.331],[11.831,8.287,0.961],[14.412,6.516,0.797],[17.58,6.94,1.63],
      [19.447,5.445,2.08],[23.458,4.62,2.69],[28.556,6.166,-2.43],[33.317,7.447,-2.13],
      [34.628,10.958,-2.91],[30.573,15.203,2.844],[-7.399,21.92,-0.478],[7.353,20.797,-1.182],
      [11.493,19.457,-1.281],[-3.379,26.869,-1.117],[0.517,24.026,-1.413]],
    desert:[[16.26,19.54,2.17],[13.656,18.94,.96],[13.645,16.246,.971],[16.43,17.32,1.217],[14.41,15.74,.723],[12.94,18.29,1.656]],
    metro:[[25.57,23.2,.44],[23.41,24.34,-.762],[24.31,21.52,.151],[27.94,21.14,.256],[29.44,25.12,-.34],
      [26.84,24.76,.21],[32.883,20.518,-.24],[33.315,24.96,-.36],[39.31,16.21,.767],[42.664,24.18,.37],
      [20.41,23.97,.114],[16.681,23.742,.334],[49.521,30.413,.863],[55.653,14.832,.627],[44.866,31.157,.77]],
    beach:[[22.06,3.417,-.767],[24.426,2.721,-.34],[25.82,2.756,.26],[28.126,3.27,-.104],[28.844,4.064,-.9],
      [23.464,5.18,-.037],[20.711,6.63,-.341],[32.53,7.41,-1.07],[14.72,9.916,-.751],[34.15,6.387,-.814]],
    sea:[[12.53,8.53,-.48],[9.24,7.24,-.216],[7.552,10.21,.18],[13.39,9.77,-.17],[15.057,8.06,-.429]]
  };
  const jungle=[22.135,17.441,24.452,25.77,21.72,27.88,12.56,13.94,31.758,38.417,36.641,10.673,8.68,42.045];
  coords.jungle=jungle.map((u,i)=>[u,24+sin(.25*u)*4+(i%2?-.731:.539),atan2(cos(.25*u),1)]);
  // 沙里只露出河卵石的一部分。磨圆的肩、压平的顶面和泥线共用一圈法线，避免长成尖锥。
  function gravel(m,x,y,az,r,k,wl,floor){
    const z=floor(x,y);
    if(!Number.isFinite(z)||z>wl-.357)return;
    const c=noise(k,71),h=.031+(.679+.42*noise(k,74))*r;
    const grain=mix(c<.18?[.42,.296,.181]:[.179,.21,.186],c<.18?[.684,.489,.328]:[.756,.706,.576],noise(k,3));
    const slope=.54+noise(k,63)*.365,cs=cos(az),sn=sin(az),n=6;
    const tip=[x+.08*cs*r,y+.136*sn*r,z+h];
    const up=nrm(.14*cos(k),.119*sin(k),1);
    const low=[],mid=[];
    for(let i=0;i<n;i++){
      const a=i*6.283185/n+.145*(noise(k,i)-.5),p=cos(a)*(.85+.24*noise(k,i+8)),q=sin(a)*slope;
      const u=cs*p-sn*q,v=sn*p+cs*q,bx=x+r*u,by=y+r*v;
      const d=floor(bx,by)-z;if(!Number.isFinite(d)||Math.abs(d)>r*1.87) return;
      const axis=nrm(u,v,.079),normal=nrm(u,v,.968),t=.771+.08*(noise(k,i+12)-.5);
      low.push([[bx,by,z+min(0,d)-.018],axis,grain.map(v=>v*.537)]);
      mid.push([[x+t*r*u,y+t*r*v,z+h*(.653+.149*noise(k,i+14))],normal,grain.map(v=>v*(.823+.13*noise(k,i+10)))]);
    }
    const tri=(a,b,c)=>m.triN(a[0],b[0],c[0],a[1],b[1],c[1],a[2],b[2],c[2],M.flat);
    for(let i=0;i<n;i++){
      const j=(i+1)%n;
      tri(low[i],low[j],mid[i]);tri(mid[i],low[j],mid[j]);tri(mid[i],mid[j],[tip,up,grain]);
    }
  }
  // w 取 [4,5) 为水草保留。根到梢、左右叶缘、流向和生长量可精确回读，摇动不拖动根部。
  // 共享主岛的水流、叶心和生长阶段。低四位留给摆幅，根部和叶尖用中心点。
  function code(t,j,az,rank,flex=0,shape=0){
    const theta=Math.round(az*32/6.2831853+96)%32;
    return 4+(t+8*(j===1?1:0)+16*theta+512*rank+flex/32+shape/128+(j===2?.5:0))/8192;
  }
  function reed(m,x,y,z,flow,k,size,top,floor,colors,id,index,blades){
    const rest=id==='lake'||id==='desert',coast=id==='sea'||id==='beach';
    const paddle=!coast&&noise(k,56)<(id==='jungle'?.68:rest?.456:.214);
    const water=top-z;
    if(!Number.isFinite(water)||water<.258)return;
    // 同株相邻叶沿不同方向展开。急流中叶尖折向下游，静水中的外叶倒伏，
    // 株心的新叶向上收，深槽不会站起整片又直又齐的绿刷。
    const fan=(index+.18+.62*noise(k,25))/blades-.5;
    const wave=noise(k,18)*6.283,old=min(1,Math.abs(fan)*2.27);
    const opening=fan*(rest?5.96:coast?4.388:id==='jungle'?4.128:2.21);
    const cross=(.5-noise(k,17))*.519;
    const length=size*(.325+.661*noise(k,21))*(rest?.674:1.071)*(.617+.784*old);
    const height=min(water-.169,size*(.671+.528*noise(k,7))*(rest?1.719:1.161)*(1.032-.356*old));
    const width=min(.089,.088*size)*(.565+.524*noise(k,29))*(paddle?1.293:coast?.682:.801);
    const root=colors[0],rank=fl(16*noise(k,24));
    const leaf=mix(colors[1],colors[2],.123+.498*noise(k,52)+.248*old);
    const tip=mix(leaf,old>.72?[.681,.589,.362]:[.678,.77,.501],.174+.234*old);
    const fall=old*(rest?.229:.341);
    const sides=paddle?[0,.389,.943,1,.777,0]:coast?[0,.71,.97,.859,.624,0]:[0,.552,.942,.839,.613,0];
    // 先量完叶梢再落笔。上坡要缩短，决不能在水线上方把一半叶片切成平头。
    const at=[0,.217,.526,.784,.947,1],rows=[];
    let flex,angle;
    // 两端都有水，横穿沟脊的叶腰仍会插回去。当地形沿整格三角面变化，
    // 叶片宽边、长边与对角线上逐一记下交点，选全叶都能摆动的最小余量。
    function crease(a,b,s,t){
      const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
      const cuts=(p,d)=>{
        if(Math.abs(d)<1e-8)return;
        const stop=p+max(0,d);
        for(let k=fl(p+min(0,d))+1;k<stop;k++){
          const e=(k-p)/d;
          const gap=a[2]+e*dz-floor(a[0]+e*dx,a[1]+e*dy);
          const along=(s+e*(t-s))*.25;
          flex=min(flex,fl((gap-.015)*15/(.616*along)));
        }
      };
      cuts(a[0],dx);cuts(a[1],dy);cuts(a[0]-a[1],dx-dy);
    }

    for(let tries=0;tries<5;tries++){
      angle=flow+cross+opening*(rest?.755:coast?.557:.386)+[0,.698,-.848,1.875,-2.256][tries];
      const scale=[1,.902,.741,.594,.287][tries];
      flex=min(15,max(1,fl(height*14)));
      rows.length=0;
      for(let i=0;i<=5;i++){
        const t=at[i],d=scale*length*t*(.529+.471*t);
        const a=angle+(1-t)*(opening*.281+.278*sin(wave+t*4.193));
        const cx=x+d*cos(a),cy=y+d*sin(a);
        const arc=t*(1.241-.256*t)+fall*t*(1.516-1.926*t)+.064*t*sin(wave+t*4.84);
        const cz=i?z+height*min(1,arc):z-.019;
        const az=a+.314*sin(4.66*t+wave),w=width*sides[i];
        const twist=w*(.568*sin(wave+4.6*t)+.266*fan);
        const p=[cx+w*sin(az),cy-w*cos(az),cz-twist];
        const q=[cx-w*sin(az),cy+w*cos(az),cz+twist];
        const meridian=min(4,i);
        if(i){
          const margin=min(p[2]-floor(p[0],p[1]),q[2]-floor(q[0],q[1]));
          if(!(margin>.048*meridian*.25+.009)||cz+Math.abs(twist)>top-.084)break;
          // 小嫩芽、迎流的长叶使用各自的弯度。同一片叶整体弯曲，不扭开相邻顶点。
          flex=min(flex,fl((margin-.005)*15/(.539*meridian*.25)));
          crease(p,q,meridian,meridian);
          if(i>=2){
            const r=rows[i-1],prev=r.meridian;
            crease(r.p,p,prev,meridian);crease(r.p,q,prev,meridian);
            crease(r.q,q,prev,meridian);
          }
          if(flex<1)break;
        }
        rows.push({p,q,az,t,meridian});
      }
      if(rows.length===6)break;
    }
    if(rows.length!==6)return;
    // 一尖一根，中间四道不等距的横截面，仍是每叶八面。
    const face=(a,b,c)=>{
      m.triN(a.p,b.p,c.p,a.n,b.n,c.n,a.c,b.c,c.c,M.leaf);
      const j=m.w.length;m.w[j-3]=a.code;m.w[j-2]=b.code;m.w[j-1]=c.code;
    };
    let left,right;
    for(const {p,q,az,t,meridian} of rows){
      const edge=t===0||t===1;
      const canopy=mix(mix(root,leaf,.291+.709*sqrt(t)),tip,t*t*t);
      const vertex=side=>{
        const dir=edge?0:side===0?1:-1;
        const shoulder=dir*(paddle?.403:.267);
        const n=nrm(shoulder*sin(az)-cos(az)*.352,-shoulder*cos(az)-sin(az)*.352,.526+.415*t);
        const c=canopy.map((v,j)=>v*(1.+dir*(.082-.012*j))*(side&&!edge?.934:1));
        return {p:side?q:p,n,c,code:code(meridian,edge?2:side,angle,rank,flex,paddle?1:2)};
      };
      const l=vertex(0),r=edge?l:vertex(1);
      if(left){
        if(l!==r)face(left,l,r);
        if(left!==right)face(left,r,right);
      }
      left=l;right=r;
    }
  }
  const caps={brook:5040,lake:5280,desert:2150,metro:4160,jungle:2510,beach:2940,sea:828};
  function room(m,id,wl,floor,season){
    if(!coords[id])return;
    const start=m.w.length,limit=min(249834*3,start+caps[id]*3);
    const sw=m.sway,pk=m.pick;
    const tropical=id==='sea'||id==='beach'||id==='jungle'||id==='desert';
    const rest=id==='lake'||id==='desert',ice=!tropical&&season==='winter';
    const colors=ice?[[.106,.172,.14],[.257,.387,.291],[.613,.559,.28]]:
      id==='sea'||id==='beach'?[[.083,.211,.246],[.142,.471,.423],[.636,.727,.37]]:
      id==='metro'?[[.091,.173,.102],[.247,.413,.216],[.579,.554,.27]]:
      id==='desert'?[[.109,.179,.141],[.326,.474,.31],[.729,.648,.319]]:
      id==='jungle'?[[.083,.192,.173],[.196,.436,.361],[.673,.732,.398]]:
      [[.102,.176,.15],[.217,.43,.292],[.652,.712,.368]];
    m.pk(0);m.sway=.0001;
    for(const [i,[cx,cy,flow]]of coords[id].entries()){
      const size=(.609+.628*noise(i,72))*(ice?.619:1)*(id==='jungle'?.788:id==='sea'?.573:1);
      const r=(id==='jungle'||id==='desert'?.303:.569)*(.731+.714*noise(i,32));
      const step=id==='jungle'||id==='sea'?2:id==='lake'?3:4;
      for(let j=0;j<step;j++){
        const az=2.398*j+.715*i,dx=cos(az)*r*sqrt(j/step),dy=sin(az)*r*sqrt(j/step);
        const x=cx+dx,y=cy+dy,z=floor(x,y);
        if(!Number.isFinite(z)||z>wl-.381||!P.DEST.inside(x,y,1.1,id))continue;
        if(id==='metro'&&P.COVE.onPier(x,y)||id==='brook'&&P.BROOK.onPier(x,y,.22))continue;
        const k=43*i+7*j;
        const reach=min(size,(wl-z-.12)*(rest?.563:.782));
        // 湿地水草依赖入光。深槽只留一层砾和沉木，过渡坡先矮后疏。
        const light=id==='lake'?max(0,min(1,(8.1+1.62*noise(k,9)-wl+z)*.27)):1;
        const blades=fl((4+fl(noise(k,8)*4))*light);
        for(let l=0;l<blades;l++){
          if(m.w.length+24>limit)break;
          const u=x+(.5-noise(k+l,6))*.189,v=y+(.5-noise(k+l,83))*.169,h=floor(u,v);
          reed(m,u,v,h,flow+.14*sin(j),k+l,reach*(.55+.45*light),wl,floor,colors,id,l,blades);
        }
        for(let l=0;l<(j===0?3:1);l++){
          if(m.w.length+54>limit)break;
          const a=7.183*l+az,d=r*(.711+.987*noise(k+l,26)),px=x+cos(a)*d,py=y+sin(a)*d;
          const s=(.033+.127*noise(k+l,39))*(j===0?1:.71);
          gravel(m,px,py,flow+.497*cos(a),s,k+l,wl,floor);
        }
      }
      if(m.w.length+15>limit)break;
    }
    m.sway=sw;m.pk(pk);
    const wet=m.globeLayers?.wet;
    if(wet&&wet[wet.length-1][1]!==-1&&start<m.w.length)wet.push([start,m.w.length]);
  }
  P.BENTHOS={room,coords,code,caps};
  (P.geometryModules||={}).benthos=bedsBelowWater;
})();
