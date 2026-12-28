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
  function code(t,j,az,rank){
    const theta=Math.round((az/6.2831853+1)*32)%32;
    return 4+(t+8*j+16*theta+512*rank)/8192;
  }
  function reed(m,x,y,z,flow,k,size,top,floor,colors,still){
    const direction=flow+(noise(k,17)-.5)*(still?2.317:.831);
    const rank=fl(16*noise(k,24)),root=colors[0],leaf=mix(colors[1],colors[2],.096+.884*noise(k,52));
    const length=size*(.473+.711*noise(k,21))*(still?.483:1.134);
    const height=size*(.445+.512*noise(k,7))*(still?1.661:1.032);
    const width=min(.07,.071*size)*(.463+.711*noise(k,29));
    const wave=noise(k,18)*6.283;
    let old;
    for(let i=0;i<=4;i++){
      const t=i*.25,d=length*t*(.476+.524*t);
      const a=direction+.507*(1.-t)*sin(wave+t*3.37);
      const bend=direction+.876*sin(3.2*t+wave);
      const cx=x+d*cos(a),cy=y+d*sin(a);
      const h=z-.031+height*(1.376*t-.483*t*t+.111*t*sin(wave+t*6.31));
      const cz=i?max(floor(cx,cy)+.018,h):h;
      if(!Number.isFinite(cz)||cz>top-.158)break;
      const w=width*(.302+.813*sin(2.887*t))*(i===4?.092:1);
      const p=[cx+w*sin(bend),cy-w*cos(bend),cz],q=[cx-w*sin(bend),cy+w*cos(bend),cz+.69*w*sin(wave+t*4)];
      const norm=nrm(.247*sin(bend)-cos(a)*.431,-.247*cos(bend)-sin(a)*.431,.63+.318*t);
      const sun=mix(root,leaf,.22+.78*sqrt(t)),shade=sun.map((v,j)=>v*(.69+.074*j));
      const l=code(i,0,direction,rank),r=code(i,1,direction,rank);
      if(old){
        m.triN(old.p,p,q,old.norm,norm,norm,old.sun,sun,shade,M.leaf);
        let n=m.w.length;
        m.w[n-3]=old.l;m.w[n-2]=l;m.w[n-1]=r;
        m.triN(old.p,q,old.q,old.norm,norm,old.norm,old.sun,shade,old.shade,M.leaf);
        m.w[n]=old.l;m.w[n+1]=r;m.w[n+2]=old.r;
      }
      old={p,q,norm,sun,shade,l,r};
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
      [[.071,.177,.13],[.192,.481,.227],[.637,.726,.296]];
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
          reed(m,u,v,h,flow+.14*sin(j),k+l,reach*(.55+.45*light),wl,floor,colors,rest);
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
