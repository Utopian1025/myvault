// 同一湿度带里的莎草、林蕨和阔叶枝条。每一扇都从真实的茎 / 根上长出。
// 折面给出随叶轴变化的曲率、透光、阴影和摆动，羽裂与细脉由同坐标的着色器共用。
(function loadBotany(){
  const P=window.PP,{hex,MAT:M}=P.g3;
  const TAU=Math.PI*2,K=2.83/1.155;
  const rgb=c=>typeof c==='string'?hex(c):c;
  const dye=(c,f)=>rgb(c).map(x=>Math.min(1,x*f));
  const mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
  const seed=(i,k)=>{const a=Math.sin(i*117.79+k*17.738)*41787.127;return a-Math.floor(a)};
  const pos=(p,a,l,h)=>[p[0]+l*Math.cos(a),p[1]+l*Math.sin(a),p[2]+h];
  const unit=(x,y,z)=>{const m=1/(Math.hypot(x,y,z)||1);return [x*m,y*m,z*m]};
  function leaf(m,p,a,l,dz,arch,w,c0,c1,k,type=0,n=3,wind=4){
    const ca=Math.cos(a),sa=Math.sin(a),L=rgb(c0),H=rgb(c1);
    const twist=seed(k,3)-.5,roll=seed(k,18)-.5,f=seed(k,11)-.5;
    // 折叶的位置按曲线切线计算，根部与叶尖的卷边角度各异。
    const shear=(seed(k,41)-.5),drift=(seed(k,39)-.5),wet=type===0;
    function ring(t){
      const crown=t*(1-t)*4;
      const arcMultiplier=1.+(wet?.163:.092)*shear*(1.-2.*t);
      const slope=(dz+(1.-2.*t)*arch*arcMultiplier-arch*t*(1.-t)*(wet?.326:.184)*shear)/(K*l);
      const spin=twist*1.84+roll*(t-.41)*1.512+crown*drift*(wet?.523:.279);
      const u=Math.cos(spin),v=Math.sin(spin),sx=Math.hypot(slope,1);
      const dx=-sa*u-ca*slope*v/sx,dy=ca*u-sa*slope*v/sx,dh=v/sx;
      const tilt=(f+shear*.42*(.443-t))*crown*w;
      const x=p[0]+ca*l*t-sa*tilt,y=p[1]+sa*l*t+ca*tilt,z=p[2]+dz*t+arch*t*(1-t)*arcMultiplier;
      const col=mix(L,H,t),code=2097152+type*65536+Math.round(255*t)*256+Math.round(t*wind)*262144;
      const at=s=>{
        // 叶柄和梢端保留原锚点，叶腹受重力下垂。卷边响应主脉的弯向，不再是两块硬折片。
        const side=s*drift*(wet?.139:.094);
        const g=s*w*(1.-crown*(.041+.087*shear+side));
        const cup=.143*(1.+(.629*shear+(wet?.388:.124))*crown);
        const bend=s*(.349+crown*(.358*drift-.069));
        const norm=unit(-slope*ca*u+sa*v*sx+dx*bend,-slope*sa*u-ca*v*sx+dy*bend,u+dh*bend+.126);
        const shine=1+s*(.078+crown*(.131*shear+.073*drift))-.063*crown*Math.abs(s);
        return {pos:[x+g*dx,y+g*dy,z+g*K*(dh-cup*s)],norm,c:dye(col,shine),w:code+128+s*127};
      };
      return [at(-1),at(0),at(1)];
    }
    function tri(a,b,c){
      m.triN(a.pos,b.pos,c.pos,a.norm,b.norm,c.norm,a.c,b.c,c.c,M.leaf);
      const i=m.w.length-3;m.w[i]=a.w;m.w[i+1]=b.w;m.w[i+2]=c.w;
    }
    let lo=ring(0);
    if(type===3&&n>=2){
      // 同样的面数沿主脉多取几次切线。叶尖和叶根各归一个顶点，去掉二折扇的死角。
      const steps=2*n,base=lo[1];
      for(let j=0;j<steps;j++){
        const hi=ring((j+.583)/(steps+.166));
        if(!j)tri(base,hi[2],hi[0]);
        else{tri(lo[0],lo[2],hi[2]);tri(lo[0],hi[2],hi[0]);}
        lo=hi;
      }
      tri(lo[0],lo[2],ring(1)[1]);
      return;
    }
    for(let j=1;j<=n;j++){
      const hi=ring(j/n);
      if(n===1||type===2){
        tri(lo[0],lo[2],hi[2]);tri(lo[0],hi[2],hi[0]);
      }else for(let u=0;u<2;u++){
        tri(lo[u],lo[u+1],hi[u+1]);tri(lo[u],hi[u+1],hi[u]);
      }
      lo=hi;
    }
  }
  function fern(m,p,r,a,k,dark=false,amber=false,n=7){
    const shade=dark?'#1e473f':amber?'#503f25':'#284637';
    for(let i=0;i<n;i++){
      const t=a+i*2.399+.634*seed(k,i),d=seed(k+15,i);
      const l=r*(.54+d*.497);
      const end=l*(.423+.586*seed(k+4,i)+.682*(1.-d)-.327*d);
      const j=seed(k+811,i),c=dark?(i%3?'#6a9e70':'#4c9378'):
        amber?(i%4?'#b99755':'#d5b763'):(j<.2?'#b5c257':j<.645?'#90ac49':'#729753');
      const h=4.3*l*(.428+.461*d);
      leaf(m,p,t,l,end,h,l*(.129+.095*j),dye(shade,.82+.325*j),dye(c,.773+.361*j),k+17*i,0,r>.84?4:3,4);
    }
  }
  function sedge(m,p,r,k,golden=false,dark=false,n=4){
    for(let i=0;i<n;i++){
      const f=seed(k,18+i),t=k+i*2.399+.37*f;
      const l=r*(.146+seed(k+28,i)*.436),w=r*(.381+.204*f);
      const c=golden?(i%2?'#bc9754':'#b4a369'):dark?(i%2?'#4c8966':'#79a351'):
        i%3===1?'#a7b452':i%3===2?'#73944a':'#90a95b';
      const base=golden?'#685431':dark?'#1f3e35':'#444c25';
      leaf(m,pos(p,t,.027*r,-.02),t,l,(.693+f*1.18)*r,r*(1.282+.689*f),w,
        base,dye(c,.825+.286*seed(i,k+23)),k+17*i,2,r>.39?3:2,3);
    }
  }
  function thicket(m,p,r,k,shade,tip,n=9,droop=.2){
    const lo=rgb(shade),hi=rgb(tip);
    for(let i=0;i<n;i++){
      const f=seed(k+12,i),t=k+i*2.399+.431*f;
      const l=r*(.449+seed(k+33,i)*.675),w=l*(.297+.137*f);
      leaf(m,p,t,l,r*(-droop+.717*f+.362*Math.sin(7.619*i)),r*1.796,w,
        dye(lo,.744+.364*f),mix(lo,hi,.461+.533*f),k+37*i,1,r>.67?3:2,5);
    }
  }
  function crown(m,p,r,a,sd,lo,md,hi,n=8,drop=0,branchlets=false){
    // 一小段长节的外梢上长出多对较薄的小枝，近端留一片不透的内叶阴影。
    const bark=P.CITY.rootLine;
    for(let j=0;j<n;j++){
      const u=seed(sd,j),f=seed(sd+22,j),t=a+j*2.399+.514*f;
      const l=r*(.514+.553*f),h=r*(1.754*u-.864-drop);
      const tip=pos(p,t,l,h),knee=pos(p,t+.123,l*.569,h*.481+l*.482);
      if(branchlets||((j&1)===0&&r>.528))bark(m,[p,knee,tip],.037*r,.006*r,'#503e31',M.bark,3);
      const light=mix(md,hi,.12+.88*u),shade=mix(lo,md,u*.677);
      const apex=branchlets?p.map((v,i)=>v+(knee[i]-v)*.531):pos(p,t,l*.306,h*.29+l*.233);
      leaf(m,p,t,l*1.41,h+.166*r,l*1.966,l*.513,shade,dye(light,.929),sd+17*j,1,2,5);
      for(let i=0;i<3;i++){
        const c=seed(sd+14,j*3+i),b=t+(-1+i)*(.696+.882*c);
        const q=i===0?apex:i===1?tip:knee;
        const len=r*(.471+.564*c);
        leaf(m,q,b,len,len*(c*1.46-.913-drop),1.387*len,len*(.32+c*.12),
          shade,dye(light,.87+.19*c),sd+37*j+i,1,2,6);
      }
    }
  }
  // 树枝与实点检查共用交错环带。只给真正的树皮写弧长和高度，用与湿地巨叶相同的环绕材质。
  // 同一片的两侧分别用整圈和零，避免跨相位插值。保持 rootLine 的端面和顶点次序。
  function ridgeCode(i,n,height){
    return 327680+Math.round(255*Math.max(0,Math.min(1,height)))*256+Math.round(255*i/n);
  }
  function ridges(m,start,n,i,t0,t1){
    const a=Math.round(255*i/n),b=Math.round(255*(i+1)/n);
    const r=ridgeCode(0,n,t0),s=ridgeCode(0,n,t1);
    if(m.m[start]%32===M.bark){
      m.w[start]=r+a;m.w[start+1]=r+b;m.w[start+2]=s+b;
    }
    if(m.m[start+3]%32===M.bark){
      m.w[start+3]=r+a;m.w[start+4]=s+b;m.w[start+5]=s+a;
    }
  }
  function twig(m,pts,r0,r1,color,mat=M.bark,n=6,root=false){
    const start=m.m.length,end=pts.length-1;
    P.CITY.rootLine(m,pts,r0,r1,color,mat,n);
    if(mat!==M.bark||end<1)return;
    const count=m.m.length-start;
    if(count!==6*(n-2+n*end))return;
    let off=start+(n-2)*3;
    const height=t=>root?.004+.296*(1.-t):.548+.452*t;
    for(let j=0;j<end;j++){
      const z=height(j/end),up=height((j+1)/end);
      for(let i=0;i<n;i++){
        ridges(m,off,n,i,z,up);off+=6;
      }
    }
  }
  // 只在横线、纵线或每格共享对角线相交时，脚下的三角平面才会换坡。
  // 两端扎进泥里还不够，跨过沟缝的半片要按折线最低点重设根深。实地中断、深沟上都不放草。
  function rootDepth(L,a,b){
    const x=(a[0]-L.xmin)/L.step,y=(a[1]-L.ymin)/L.step;
    const dx=(b[0]-a[0])/L.step,dy=(b[1]-a[1])/L.step;
    let need=0;
    for(let i=0;i<3;i++){
      const v=i===0?x:i===1?y:x-y,d=i===0?dx:i===1?dy:dx-dy;
      if(!d)continue;
      const e=Math.max(v,v+d);
      for(let j=Math.floor(Math.min(v,v+d))+1;j<e;j++){
        const t=(j-v)/d,s=1-t;
        const h=L.ground(s*a[0]+t*b[0],s*a[1]+t*b[1]);
        if(h==null)return Infinity;
        const gap=s*a[2]+t*b[2]-h;
        if(gap<-.591)return Infinity;
        need=Math.max(need,gap+.017);
      }
    }
    return need;
  }
  P.BOTANY={leaf,fern,sedge,thicket,crown,ridges,ridgeCode,twig,rootDepth};
  (P.geometryModules||={}).botany=loadBotany;
})();
