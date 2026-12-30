// 雾岬林道。杉木顺崖侧光生长，树脚、碎石和林下植物共用脚下的三角面。
// 位置以岛心为基准，所有高度仍用城堡单位。这里不另设地板或寻路规则。
(function loadRavineGrove(){
  'use strict';
  const P=window.PP,R=P.RAVINE,M=P.g3.MAT,B=P.BOTANY;
  const {abs,hypot,atan2,cos,sin,min,max,PI,floor}=Math,K=2.83/1.155,D=PI/180,TAU=PI*2;
  const lim=x=>max(0,min(1,x)),mix=(a,b,t)=>a+(b-a)*t;
  const soft=t=>(t=lim(t),t*t*(3-2*t));
  const noise=(k,j)=>{const n=sin(k*757.38+j*23.31+.431)*13259.723;return n-floor(n);};
  const rgb=c=>typeof c==='string'?P.g3.hex(c):c;
  const dye=(c,g)=>rgb(c).map(x=>lim(x*g));
  const wash=(a,b,q)=>rgb(a).map((x,i)=>mix(x,rgb(b)[i],q));
  const pt=(p,a,l,h,s=0)=>[p[0]+l*cos(a)-s*sin(a),p[1]+l*sin(a)+s*cos(a),p[2]+h];
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=p=>{const n=hypot(...p)||1;return p.map(v=>v/n);};
  const radial=(a,r)=>[24+cos(a)*r,24+sin(a)*r];
  function bary(a,b,c,x,y){
    const dx=x-a[0],dy=y-a[1],u=b[0]-a[0],v=b[1]-a[1],s=c[0]-a[0],t=c[1]-a[1];
    const det=u*t-v*s;
    if(abs(det)<1e-10)return;
    const i=(dx*t-dy*s)/det,j=(u*dy-v*dx)/det;
    if(i>=-1e-6&&j>=-1e-6&&i+j<=1.000001)return a[2]+(b[2]-a[2])*i+(c[2]-a[2])*j;
  }
  function terrain(rows){
    return (x,y)=>{
      const u=x-24,v=y-24,t=atan2(v,u),n=rows.length,k=floor((t+TAU)*n/TAU)%n;
      const a=rows[k],b=rows[(k+1)%n];
      for(let j=16;j<=25;j++){
        const h=bary(a[j-1],a[j],b[j],x,y)??bary(a[j-1],b[j],b[j-1],x,y);
        if(h!=null)return h;
      }
      return null;
    };
  }
  // 靠日常走动、通风和坡度分开细砂、枯叶和坡脚湿苔，保留靴底磨出的亮边。
  function soil(a,d){
    const u=d*cos(a),v=d*sin(a),edge=R.outer(a)-d;
    const loft=abs(v+.047*d+.135*sin(d*1.497));
    const road=abs(d-R.yonder(a)-2.617-.194*sin(8*a));
    const porch=u>8?soft((1.647-loft)/1.199):0;
    const trail=sin(a)>-.09?soft((1.839-road)/1.44):0;
    const aisle=soft((1.46-abs(u-12.246+.23*v))/.926)*soft((6.35-abs(v))/.99);
    const foot=max(trail,porch,aisle);
    const hold=soft((3.29-edge)/2.948)*.848+.152*noise(d,a);
    return [foot,hold];
  }
  function garth(x,y){
    const a=atan2(y-24,x-24),d=hypot(x-24,y-24);
    if(a>2.67||a< -2.59||d<R.yonder(a)+.38)return false;
    if(R.wick.some(w=>hypot(w.u-x,w.v-y)<1.51))return false;
    if(x>32.58&&x<45.689&&y>17.385&&y<30.642){
      if(y<26.43||x>36.94||y<28.741&&x<36.57)return false;
    }
    if(a<-.694&&a>-2.56)return true;
    if(soil(a,d)[0]>.236||d<10.49)return false;
    return true;
  }
  function stem(m,path,radii,seed,sides){
    const axis=i=>{
      const a=path[max(0,i-1)],b=path[min(path.length-1,i+1)];
      return unit([b[0]-a[0],b[1]-a[1],(b[2]-a[2])/K]);
    };
    let last,across;
    for(let i=0;i<path.length;i++){
      const p=path[i],t=axis(i);
      if(!across)across=unit(cross(t,abs(t[2])>.61?[1,0,0]:[0,0,1]));
      const up=unit(cross(across,t));
      across=unit(cross(t,up));
      const points=[];
      for(let j=0;j<sides;j++){
        const a=j*TAU/sides+.121*sin(j*2+seed)+.125*i;
        const n=unit(across.map((v,k)=>cos(a)*v+sin(a)*up[k]));
        const g=radii[i]*(.839+.288*noise(seed,j)+.064*sin(3*a+i*.564));
        const q=[p[0]+n[0]*g,p[1]+n[1]*g,p[2]+n[2]*g*K];
        const moss=soft(.56*n[2]+.23*n[1]+.48*noise(j,seed)-.071)*(.48+.43*noise(j,i));
        q.n=n;q.c=dye(wash('#574539','#70834a',moss),.667+.387*noise(seed,j+5)+.172*sin(i*.614+seed));
        points.push(q);
      }
      if(last)for(let j=0;j<sides;j++){
        const k=(j+1)%sides,a=last[j],b=last[k],c=points[k],d=points[j];
        m.triN(a,d,c,a.n,d.n,c.n,a.c,d.c,c.c,M.bark);
        m.triN(c,b,a,c.n,b.n,a.n,c.c,b.c,a.c,M.bark);
      }
      if(i===path.length-1||i===0){
        const n=i?t:t.map(x=>-x);
        for(let j=0;j<sides;j++){
          const v=points[j],u=points[(j+1)%sides];
          m.triN(p,i?u:v,i?v:u,n,n,n,'#6e563e','#6e563e','#443529',M.bark);
        }
      }
      last=points;
    }
  }
  function tree(m,at,a,d,s,k,leaves){
    const [x,y]=radial(a,d),h=at(x,y);
    if(h==null)throw Error('杉木根座越界 '+k);
    const p=[x,y,h],yaw=a+PI,lean=(k&1?1:-1)*(.51+noise(k,2)*.359);
    const r=(.374+.119*noise(k,2))*s;
    // 步道一侧老枝已经被修掉，枝杈先抬高再向林隙伸展，保留坡顶通行净高。
    const lift=a>0?max(0,min(-5.449-11.64*s-h,12.242-8.29*s)):0;
    const arm=(l,z,w=0)=>pt(p,yaw,l*s,z*s+lift*soft((z-1.322)/5.2),w*lean*s);
    // 根颈粗，向风面先贴岩面避开下冲的气流，再向天井的缺口探枝。
    const tree=[arm(-.07,-1.678),arm(0,.13),arm(-.165,1.437,.12),arm(-.322,4.267,.353),
      arm(.004,6.641,.53),arm(.579,8.505,.66),arm(1.06,10.619,1.113),arm(1.573,11.64,1.39)];
    stem(m,tree,[1.182,1.451,1.119,.91,.776,.546,.299,.119].map(x=>x*r),k,9);
    const crown=(q,size,i)=>{
      B.crown(m,q,s*size,yaw,k*117+i,...leaves,5+(i%2),.07,true);
    };
    crown(tree[7],.996,0);
    for(let i=0;i<4;i++){
      const j=i===3?4:i%2?6:5;
      const u=tree[j],b=yaw+(i%2?1:-1)*(.719+noise(i,k)*.726);
      const l=(.974+1.114*noise(k,i+41))*s;
      const e=pt(u,b,.392*l,.348*s),g=pt(u,b+.207,.721*l,1.313*s),f=pt(u,b+.096,l,(i===3?2.101:1.726)*s);
      stem(m,[u,e,g,f],[.341,.239,.163,.061].map(t=>r*t),k+i,5);
      crown(f,.951+noise(22,k+i)*.324,i+1);
      if(i===1||i===2)B.thicket(m,g,s*.69,k*4+i,leaves[0],leaves[1],6,.447);
    }
    for(let i=0;i<6;i++){
      const t=yaw+(i-2.5)*.911+noise(k,i+178)*.289;
      const run=s*(1.081+noise(k+26,i)*.982);
      const root=[arm(-.031,.819)],rad=[r*.615];
      for(const f of [.211,.476,.767,1]){
        const q=pt(p,t+.22*sin(k+f*3.613),run*f,0),z=at(...q);
        if(z==null||abs(z-h)>2.15)break;
        q[2]=z+s*(.344-.303*f);
        root.push(q);rad.push(r*(.592-.511*f));
      }
      if(root.length<3)continue;
      root.at(-1)[2]-=.549*s;
      stem(m,root,rad,k*3+i,5);
    }
    return p;
  }
  // 崖脚的片岩上下两道错台共用破碎轮廓。顶上带绒苔，断面朝下的地方露石。
  function scree(m,p,a,r,h,k,growing){
    const n=5+k%3,d=(.59+noise(k,89)*.311),cant=noise(k,57)*.43-.144;
    const gap=noise(k,7),cap=growing&&gap>.18,clay=noise(k,91);
    const face=wash('#55515a','#8d8069',clay);
    const top=cap?wash('#577047','#a2a858',clay):wash('#878379','#a6a090',clay);
    let last,tip;
    for(let i=0;i<4;i++){
      const points=[];
      for(let j=0;j<n;j++){
        const t=TAU*j/n+.31*(noise(k,j)-.5)+.083*i;
        const f=(.821+.314*noise(k,j+25))*[.89,1,.88,.659][i]*(.943+.117*noise(j,i+k));
        const u=r*(cos(t)*f+i*.031),v=r*(sin(t)*f*d-i*.028);
        const z=[-.61,.29,.881,1][i]+.128*noise(j+4,k)-.063+cant*u/r;
        const q=pt(p,a,u,h*z,v);
        const c=i===3?top:i===2?wash(face,top,cap?.468:.831):face;
        q.c=dye(c,[.435,.812,.89,1.06][i]*(.836+.242*noise(j,k+87)));
        points.push(q);
      }
      const facet=(u,v,w,mat)=>{
        const dir=t=>[t[0]-u[0],t[1]-u[1],(t[2]-u[2])/K];
        const N=unit(cross(dir(v),dir(w)));
        m.triN(u,v,w,N,N,N,u.c,v.c,w.c,mat);
      };
      if(last)for(let j=0;j<n;j++){
        const b=(j+1)%n,mat=cap&&i===3?M.moss:M.rock;
        facet(last[j],last[b],points[b],mat);
        facet(points[b],points[j],last[j],mat);
      }
      if(i===3||i===0){
        const c=pt(p,a,i*r*.039,(i===3?1.059:-.618)*h);
        c.c=i===3?top:dye(face,.511);
        for(let j=0;j<n;j++){
          const u=points[j],v=points[(j+1)%n];
          facet(c,i?u:v,i?v:u,i&&cap?M.moss:M.rock);
        }
        if(i)tip=c;
      }
      last=points;
    }
    if(cap&&r>.533&&gap>.427)B.sedge(m,tip,r*.312,k,false,true,3);
    return tip;
  }
  // 青藤起点在岩壁的实际三角面上，一束贴壁，一束离壁下垂。短枝由同一条藤轴分出。
  function spill(m,p,a,drop,k,shade){
    const head=pt(p,a,-.094,.017),turn=k%2?1:-1;
    const path=[head,pt(p,a,.277,-.131,turn*.109),pt(p,a,.476,-drop*.31,turn*.258),
      pt(p,a,.447,-drop*.661,turn*.087),pt(p,a,.554,-drop,turn*.142)];
    stem(m,path,[.064,.055,.036,.023,.007],k,4);
    for(let i=0;i<4;i++){
      const j=1+i%3,u=path[j],l=(.299+.247*noise(k,17+i))*(1-.09*j);
      B.leaf(m,u,a+(i%2?1:-1)*(1.16+noise(k,i)),l,-l*1.92,l*2.527,l*.37,
        '#214337',shade,k+i,1,2,3);
    }
    B.thicket(m,path[1],.78,k,'#314935',shade,4,.81);
    if(k%3)for(let j=0;j<2;j++){
      const l=.476+noise(k,52+j)*.495;
      B.leaf(m,path[1],a+turn*(j?1.068:-.686),l,-l*2.231,3.864*l,l*.198,
        '#335549',shade,k*17+j,0,3,3);
    }
  }
  // 小片风铃草夹杂朝上的五瓣石花。花盘倾向天井，茎从两片基生叶之间抽出。
  function bell(m,p,k,r){
    const sw=m.sway;m.sway=.002; // 脚下的细茎随风，柔软到可穿行。
    const yaw=k*2.399,dip=k%5===2,shade=k%6,tilt=.37+noise(k,159)*.676;
    const q=pt(p,yaw,r*.075,r*(.516+noise(214,k)*.266));
    const f=pt(q,yaw,r*.094,r*(dip?.179:.306));
    m.stem(pt(p,yaw,0,-.119),q,r*.016,r*.013,'#67824c',M.bark,3);
    m.stem(q,f,r*.013,r*.009,'#95a45b',M.bark,3);
    for(let i=0;i<2;i++){
      const t=yaw+i*PI-.917,l=r*(.223+noise(i+28,k)*.179);
      B.leaf(m,p,t,l,r*(.367+.281*i),r*.744,r*.085,'#2e4d30',i?'#869d49':'#7ba054',k+17*i,1,1,1);
    }
    const white=shade===0?'#f0d28b':shade===1?'#eee5ed':'#fff8de';
    const nectar=shade===0?'#cf7734':'#ecb548';
    const bud=(t,d,w,z)=>{
      const u=d*cos(t)-w*sin(t),v=d*sin(t)+w*cos(t);
      return pt(f,yaw,r*(u*cos(tilt)+z*sin(tilt)),K*r*(z*cos(tilt)-u*sin(tilt)),v*r);
    };
    const h=(dip?-.026:.021),center=bud(0,0,0,h);
    for(let i=0;i<5;i++){
      const t=yaw+i*TAU/5,v=(.121+.038*noise(i,k+81))*(dip?.759:1);
      const low=dip?-.082:.026,hi=dip?-.13:.067;
      const a=bud(t,.036,-.027,0),b=bud(t,.036,.027,0);
      const left=bud(t,v*.833,-.051,low),right=bud(t,v*.833,.051,low);
      const tip=bud(t,v,0,hi+.022*noise(k+17,i));
      const inner=shade===0?'#f1ae50':dip?'#d1cdf4':i%2?'#f4efd5':'#ece6c1';
      m.tri(f,a,b,inner,M.flat);
      m.tri(center,a,b,nectar,M.flat);
      m.tri(a,left,right,inner,M.flat);
      m.tri(a,right,b,inner,M.flat);
      m.tri(right,left,tip,white,M.flat);
    }
    m.sway=sw;
  }
  // 同一侧崖谷内岩层的走向一致。水沿竖缝冲走松软的页岩，在坚硬的那一道留下短檐。
  // 每片石舌两侧与背面插入原来的石壁，既不悬空也不跨过提灯或屋门。
  function spurs(m,rows,tint){
    const n=rows.length;
    const run=(i,w,k)=>{
      const row=j=>rows[(i+j+n)%n],a=(i+w/2)*TAU/n;
      const rear=sin(a)<-.637,side=a>PI*.881&&a<PI*1.148;
      if(side||cos(a)>.783)return;
      const rock=wash('#655f5a','#8b8572',noise(k,7));
      const s=.421+noise(268,k)*.916;
      const chip=noise(k,43),deep=chip>.51;
      const root=rear||deep?-.54:6.146+3.43*noise(8,k),cycle=k*.413;
      const toe=rear?.754+noise(153,k):.242;
      const width=.618+.694*noise(21,k),ledge=.456+noise(737,k)*.25;
      let last;
      const levels=[0,.092,ledge*.614,ledge-.081,ledge,ledge+.085,.908,1];
      for(let l=0;l<levels.length;l++){
        const points=[],t=levels[l];
        for(let j=0;j<=w;j++){
          const r=row(j),p=r[25],az=atan2(24-p[1],24-p[0]);
          const lamp=R.wick.some(b=>hypot(p[0]-b.u,p[1]-b.v)<1.73);
          const ht=r[29][2]-p[2]+.344;
          const u=j/w,shape=sin(PI*u)**.537;
          const z0=max(root,lamp?8.714:-1);
          const f=t+.039*sin(cycle+2.61*u+t*3.144)+.023*cos(j*2.866+k);
          const h=min(ht-.17,z0+(ht-z0)*f);
          const z=p[2]+h;
          let b=25;while(b<28&&r[b+1][2]<z)b++;
          const g=lim((z-r[b][2])/(r[b+1][2]-r[b][2]));
          const anchor=[mix(r[b][0],r[b+1][0],g),mix(r[b][1],r[b+1][1],g),z];
          let depth=width*[.06,.46,.63,.944,1.203,.639,.752,.186][l];
          // 下缘留在崖根，肩膀高度以上的悬檐才允许探出。背崖下方没有步道。
          if(!rear)depth=mix(min(depth,toe),depth,soft((h-8.467)/1.835));
          depth*=s*(.832+.276*noise(j+109,k))*(.865+.225*noise(k,l));
          if(l===0||l===levels.length-1||j===0||j===w)depth=-.388;
          else depth=depth*shape-.032;
          // 北面的背崖紧贴旋梯，角度两列之间仍须让开扶手和主角肩宽。
          depth=min(depth,hypot(anchor[0]-24,anchor[1]-24)-R.edge-.173);
          const q=pt(anchor,az,depth,0,shape*(.074*sin(t*6.136+k)+.036*sin(4.816*j)));
          const sun=l===4||l===5,wet=lim(.13+.418*chip+.348*cos(6*a+u*4+cycle)+.147*noise(j,k));
          q.c=dye(sun?wash(rock,'#879156',.558*wet+.212):rock,
            [.342,.556,.724,.808,1.031,.929,.787,.523][l]*(.917+.129*noise(j,k)));
          q.ink=-981-(Math.round(127*lim((h-.24)/9.836))+128*Math.round(127*wet))/16384;
          points.push(q);
        }
        if(last){
          const add=(a,b,c)=>{
            const dir=q=>[q[0]-a[0],q[1]-a[1],(q[2]-a[2])/K];
            const f=cross(dir(b),dir(c));if(hypot(...f)<1e-8)return;
            const N=unit(f);
            m.triN(a,b,c,N,N,N,a.c,b.c,c.c,M.rock);
            const z=m.w.length;
            m.w[z-3]=a.ink;m.w[z-2]=b.ink;m.w[z-1]=c.ink;
          };
          for(let j=0;j<w;j++){
            add(last[j],points[j],points[j+1]);
            add(last[j],points[j+1],last[j+1]);
          }
        }
        if(l===4&&chip>.226){
          const q=points[floor(w/2)],az=atan2(24-q[1],24-q[0]);
          if(hypot(q[0]-24,q[1]-24)<R.edge+.861)continue;
          const size=.416+.441*noise(k,77);
          B.thicket(m,q,size,k*71,'#203834',tint,4,.973);
          if(k%2)B.leaf(m,q,az+.473,size,-2.329*size,3.416*size,size*.211,'#234233',tint,k*21,0,3,2);
        }
        last=points;
      }
    };
    let k=0;
    for(let i=17;i<n-19;){
      const w=3+floor(noise(k,22)*5);
      run(i,w,718+k);
      i+=w+(k%3===1?1:-1);k++;
    }
  }
  // 萤石泉的崖脚。连续的层面沿涌泉两侧分成低矮的崩积岩和仍接在崖壁上的硬层。
  // 泥苔先站在能存住水的石肩，再垂到暗处。几条较干的岩缝仍能认出石头的底色。
  function coveGarden(m,rows,fall,cold){
    const n=rows.length,row=i=>rows[(i+n)%n];
    const moss=cold?'#758963':fall?'#9e9b52':'#83984b';
    const green=cold?'#76a288':'#92b666';
    const skirt=(p,a,k,l,n=6)=>{
      for(let j=0;j<n;j++){
        const d=(j+.19+.467*noise(j,k))/n-.5;
        const x=a+d*2.892+.51*(noise(k+43,j)-.5);
        const w=l*(.318+.528*noise(k+8,j)+.112*cos(d*5.92));
        const hue=wash(green,moss,noise(k,j));
        if(j%3===0)B.leaf(m,p,x,w,-1.17*w,2.619*w,w*.342,'#203f37',hue,37*k+j,1,3,3);
        else B.leaf(m,p,x,w,-w*(1.447+.882*noise(j+73,k)),w*3.17,w*.182,
          '#163936',dye(hue,.932+.25*noise(j+59,k)),53*k+j,0,w>.782?4:3,3);
      }
    };
    // 只让岩缝中最湿、朝上的几处生出密蕨。根部直接和岩壁共点，悬垂长度顺阴面变化。
    const falls=[[-28,9,24,1],[-25,9,14,.747],[-22,10,37,.619],[-20,10,49,1.11],[-14,12,18,.668],
      [-10,12,9,1.029],[8,10,11,.646],[13,10,17,1.091],[14,10,41,.632],[19,12,23,.929],
      [22,12,43,1.183],[28,9,35,.791],[33,10,27,1.07],[34,10,39,.82],[45,9,42,.861],[54,9,47,.648]];
    for(const [i,j,k,scale] of falls){
      const a=PI+i*TAU/n,p=row(i)[j];
      skirt(p,a+.514*(noise(i,k)-.5),k,scale*(.813+.485*noise(k,43)),3+floor(2.9*scale));
      if(k%3!==0)B.fern(m,row(i-1)[j],scale*(.527+.477*noise(k,71)),a-.873,85*k,true,false,4);
    }
    // 崖顶软草从泥唇倾泻，向阳面开一小丛铃花，叶丛之间露出有水蚀缺口的裸岩。
    // 同一簇跨越脊线，两步之外才是可走的小路。这里不放会挡住肩膀的硬枝。
    for(const [i,k,size] of [[35,76,.66],[38,53,.944],[39,56,.86],[45,59,.653],
      [51,14,.974],[52,27,1.11],[54,43,.734],[61,58,.619]]){
      const p=row(i)[15],a=PI+i*TAU/n;
      skirt(p,a+.236,k,size,5);
      skirt(row(i+1)[14],a-.196,k+139,size*.64,3);
      B.sedge(m,row(i)[16],size*.739,k,fall,true,5);
      if(k%2)B.fern(m,row(i-1)[15],size*.856,a+.548,k+163,true,false,4);
      if(k%3!==1)bell(m,row(i-1)[16],k+3,size*.936);
    }
    // 从真实的三角面内插落点，避开十二块踏石，朝迎光面抬起。干燥的西隘仍露出走过的亮泥。
    const ground=(i,j,k)=>{
      const r=row(i),s=row(i+1),u=.151+.541*noise(k,81),v=.109+.21*noise(119,k);
      return r[j].map((p,b)=>p*(1-u-v)+r[j+1][b]*u+s[j+1][b]*v);
    };
    // 一簇从同一道裂隙散播。中心是大而低的叶脉，细小的莎草常在团块外缘。
    for(const [start,k,count,size] of [[-63,410,4,.619],[-50,43,6,.787],[-31,147,8,1.16],[-24,243,6,.874],
      [-10,113,3,.674],[14,22,3,.823],[22,82,9,1.183],[40,128,7,1.201],[58,416,5,.702]]){
      for(let j=0;j<count;j++){
        const key=k+j*9,t=noise(key,97);
        const dist=j?noise(key,41)*1.076+.239:0;
        const i=start+Math.round((j%2?-1:1)*(1.978+4.84*noise(k,62))*dist);
        const band=dist<.681?6:t<.301?6:t<.75?5:4;
        const q=ground(i,band,key);
        const l=size*(.943+.289*noise(k,j))*(1.-.533*dist);
        if(j===0||t<.368)B.fern(m,q,l,PI+TAU*i/n,key,true,false,j?4:6);
        else if(t<.691)B.sedge(m,q,l*.791,key,fall&&k%3===2,true,4);
        else B.thicket(m,q,l*.781,key,'#203c34',moss,5,.446);
      }
    }
  }
  function build(m,o,rows){
    if(!rows?.length||o.cut?.focus)return;
    const sw=m.sway; m.sway=0;m.pk(0);
    const at=terrain(rows);
    // 常绿针叶的暗面偏蓝。石缝的落叶枝、老莎草先变色，林下常湿的蕨丛保留绿色。
    const fall=o.season==='autumn',cold=o.season==='winter';
    const leaves=(cold?['#233938','#385953','#8ea78b']:
      o.season==='spring'?['#223b33','#507446','#adc261']:['#1f3938','#4c6a43','#91a855']).map(rgb);
    const tint=cold?'#7b986b':fall?'#b49453':'#8da956';
    const rosette=(p,q,k,a)=>{
      const dark=p[2]< -24||k%3===0;
      B.fern(m,p,q,a,k,dark,!dark&&fall&&k%2===0,4+k%3);
    };
    const tufts=(p,q,k)=>B.sedge(m,p,q,k,(fall||cold)&&k%3===1,k%3!==2,3+k%2);
    const foot=(x,y)=>{
      const z=at(x,y);
      return z==null?null:[x,y,z-.072];
    };
    spurs(m,rows,tint);
    coveGarden(m,rows,fall,cold);
    for(const {a,d,s,i} of R.cedars){
      const p=tree(m,at,a,d,s,i,leaves);
      for(let j=0;j<5;j++){
        const b=a+PI+1.931*(noise(i,j)-.5);
        const u=pt(p,b,(.567+1.112*noise(j+36,i))*s,0);
        const q=foot(...u);
        if(!q||!garth(...q))continue;
        if(!j)B.thicket(m,q,s*.873,i*71+j,'#1d403c',tint,6,.26);
        else if(j%2)rosette(q,(.507+.407*noise(i,34+j))*s,i*13+j,b);
        else tufts(q,s*.485,i*73+j);
      }
    }
    // 滚下来的石块沿壁脚聚集，较高的落石在不能走的背崖内。屋前小道上仅留嵌地细砾。
    for(let i=0;i<79;i++){
      const a=(-148+300*(i+.629*noise(i,41))/79)*D;
      const edge=R.outer(a),rear=a<-.683&&a>-2.51,loose=noise(38,i);
      const u=rear?mix(.62,edge-R.yonder(a)-.7,loose):mix(.114,.493,loose);
      const p=foot(...radial(a,edge-u));
      if(!p||!garth(...p))continue;
      const size=(.363+.629*noise(i,24))*(rear?1.344:.921);
      const yaw=a+PI*.5+.446*(noise(i,17)-.5);
      const h=rear?size*(1.49+2.236*noise(149,i)):size*.825;
      scree(m,p,yaw,size,h,31+i,true);
      if(i%2===0||rear){
        const u=pt(p,a+PI,.413*size,0,-.525*size),q=foot(...u);
        if(q&&garth(...q))rosette(q,.433+.633*noise(i,13),i+51,yaw);
      }
      if(i%3===1){
        const u=pt(p,a+PI,.417*size,0,.791*size),q=foot(...u);
        if(q&&garth(...q))scree(m,q,yaw+.511,.581*size,.512*h,i+9,true);
      }
    }
    for(let i=0;i<84;i++){
      const a=(-149+300*noise(i,841))*D,d=mix(R.yonder(a)+.57,R.outer(a)-.384,.97*noise(i+3,912));
      const p=foot(...radial(a,d));
      if(!p||!garth(...p))continue;
      const s=.336+noise(i,17)*.472;
      if(i%5===1)B.thicket(m,p,s,i+193,'#2a4b43',tint,5);
      else if(i%2)rosette(p,s,i+427,a);
      else tufts(p,s,i+227);
      for(let j=0;j<3;j++){
        const b=a+j*2.339+noise(i,j),u=pt(p,b,(.315+noise(j+11,i))*s,0);
        const q=foot(...u);
        if(!q||!garth(...q))continue;
        if(i%5===0)bell(m,q,3*i+j,.677+.492*noise(j+35,i));
        else tufts(q,(.23+.382*noise(j+113,i))*s,19*i+j);
      }
    }
    // 采露人沿屋前走动，屋檐下是缺光的石面，阳面长出一小片白铃。
    for(const [x,y,a] of [[33.53,21.978,1],[37.284,21.692,2],[36.729,25.306,-2],[33.367,28.655,1],[35.393,29.734,-1],
      [32.545,19.681,-1],[36.987,18.289,1],[32.873,31.842,1],[31.438,34.184,2],[28.796,36.019,-1],
      [25.627,34.537,-1],[18.43,34.47,2],[13.798,30.572,-1],[14.25,20.177,1]]){
      const k=floor(x*y);
      for(let j=0;j<7;j++){
        const angle=j*2.399+noise(17,k),r=j**.636*.247;
        const p=foot(x+r*cos(angle),y+r*sin(angle));
        if(!p||R.wick.some(w=>hypot(w.u-p[0],w.v-p[1])<1.463))continue;
        if(j===0)rosette(p,.57+.182*noise(k,19),k,a);
        else if(j%2)tufts(p,.263+.254*noise(j,k),k+j);
        else bell(m,p,k+j,.733+.366*noise(k,j+11));
      }
    }
    for(let i=0;i<37;i++){
      const a=TAU*(i+.65*noise(i,54))/37;
      const row=rows[Math.round(a*rows.length/TAU)%rows.length],b=atan2(row[25][1]-24,row[25][0]-24);
      const lower=i%3===1;
      if(abs(b)<.636||abs(b)>2.89&&lower)continue;
      const place=lower?27:29,p=row[place];
      if(hypot(p[0]-24,p[1]-24)<R.edge+1.254)continue;
      // 每支藤从石面实点发芽，朝向天井。墙角避开三只可以操作的灯。
      if(R.wick.some(w=>hypot(w.u-p[0],w.v-p[1])<1.69&&p[2]-w.z<7.471))continue;
      spill(m,p,b+PI,lower?1.8+1.762*noise(47,i):3.136+6.452*noise(i,81),71+i,tint);
      if(i%3===0){
        const q=rows[(Math.round(a*rows.length/TAU)+1)%rows.length][place];
        if(hypot(q[0]-24,q[1]-24)<R.edge+1.254)continue;
        spill(m,q,b+PI+.108,2.011+1.515*noise(97,i),171+i,tint);
      }
    }
    m.sway=sw;m.pk(0);
  }
  function windward(m,o,f,top,seed){
    if(o.cut?.focus)return;
    const slope=top[0].length-1,wind=f.dir<0;
    for(let i=1;i<top.length-1;i++){
      for(let j=0;j<slope;j++){
        const k=193*i+j+seed,rand=noise(k,9);
        if(rand<.247&&j!==0&&j!==slope-1)continue;
        const a=top[i][j],b=top[i+1][j],c=top[i+1][j+1],d=top[i][j+1];
        const h=.147+.704*noise(k,37),v=.152+.646*noise(k,5);
        const p=a.map((x,t)=>x+min(h,v)*(c[t]-x)+(h>v?h-v:0)*(b[t]-x)+(v>h?v-h:0)*(d[t]-x));
        const u=p[0]-24,y=p[1]-24;
        if(hypot(u,y)>5.167||abs(y)<1.668||f.dir*u>4.564)continue;
        const size=.317+.253*noise(5,k);
        B.sedge(m,p,size,k,o.season==='autumn'&&k%2,!wind,3);
        if(rand>.679){
          const t=k*2.366;
          bell(m,p,k,size*1.456);
          for(let j=0;j<2;j++){
            const q=pt(p,t+2.4*j,.095,0);
            q[2]=bary(a,b,c,q[0],q[1])??bary(a,c,d,q[0],q[1]);
            if(q[2]!=null)B.sedge(m,q,.31,k+13*j,false,true,3);
          }
        }else if(rand<.362)B.fern(m,p,size*.947,k,k+34,!wind,false,4);
      }
    }
  }
  P.RAVINE_GROVE={build,terrain,soil,windward};
  (P.geometryModules||={}).ravineGrove=loadRavineGrove;
})();
