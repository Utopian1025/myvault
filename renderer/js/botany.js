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
    const ring=t=>{
      const slope=(dz+(1.-2.*t)*arch)/(K*l);
      const crown=t*(1-t)*4;
      const spin=twist*1.84+roll*(t-.41)*1.512;
      const u=Math.cos(spin),v=Math.sin(spin),sx=Math.hypot(slope,1);
      const dx=-sa*u-ca*slope*v/sx,dy=ca*u-sa*slope*v/sx,dh=v/sx;
      const x=p[0]+ca*l*t-sa*f*crown*w,y=p[1]+sa*l*t+ca*f*crown*w,z=p[2]+dz*t+arch*t*(1-t);
      const col=mix(L,H,t),code=2097152+type*65536+Math.round(255*t)*256+Math.round(t*wind)*262144;
      const at=s=>{
        const g=s*w,bend=s*.349;
        const nx=-slope*ca*u+sa*v*sx,ny=-slope*sa*u-ca*v*sx;
        const norm=unit(nx+dx*bend,ny+dy*bend,u+dh*bend+.126);
        return {pos:[x+g*dx,y+g*dy,z+g*K*(dh-.143*s)],norm,c:dye(col,1+s*.078),w:code+128+s*127};
      };
      return [at(-1),at(0),at(1)];
    };
    function tri(a,b,c){
      m.triN(a.pos,b.pos,c.pos,a.norm,b.norm,c.norm,a.c,b.c,c.c,M.leaf);
      const i=m.w.length-3;m.w[i]=a.w;m.w[i+1]=b.w;m.w[i+2]=c.w;
    }
    let lo=ring(0);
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
  P.BOTANY={leaf,fern,sedge,thicket,crown};
  (P.geometryModules||={}).botany=loadBotany;
})();
