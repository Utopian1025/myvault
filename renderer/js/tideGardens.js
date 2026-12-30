// 维洛拉的旧潮墙。以同一张高度网找每一道涨落潮线，石工不浮在水上。
// 影响走路和投竿的物件进静态网。近处纤草与凿痕按所在岸段加载。
(function tideGardens(){
  'use strict';
  const P=window.PP,C=P.COVE,Q=P.QUARTER,M=P.g3.MAT;
  const {mix:shade,coin,beam,post,step,board,screen}=Q.kit;
  const {PI,sin,cos,min,max,abs,sqrt,hypot,atan2,floor}=Math,T=2*PI,K=2.83/1.155;
  const ink='#50382d',oak='#70503b',umber='#845e42',cedar='#956946',light='#dabc81',
    stone='#988570',ash='#706057',iron='#544944',moss='#5a693e',bay='#4d6458',
    pine='#3e5c42',pale='#b4ac68',bloom='#ca776c',oat='#e7ca98';
  const blend=(a,b,t)=>a+(b-a)*t;
  const mixP=(a,b,t)=>[blend(a[0],b[0],t),blend(a[1],b[1],t),blend(a[2],b[2],t)];
  const tint=c=>typeof c==='string'?shade(c,c,0):c;
  const mix=(a,b,t)=>mixP(tint(a),tint(b),t);
  const pos=(u,v,h=0)=>[u,v,C.floor(u,v)+h];
  const add=(p,x,y,h)=>[p[0]+x,p[1]+y,p[2]+h];
  const section=[40.27,45.77,51.462,57.94];
  // 老柏扎在坡肩，树冠迎风。西边一株守着弯道，东边高株在水平岩层上给引航员的小屋遮阴。
  const pines=[[39.174,8.448,.717,-.176],[44.337,7.184,1.297,-1.173],[56.718,6.371,1.04,.44],[59.279,4.33,1.286,-.82]];
  // 地中海柏的鳞叶沿枝轴贴生。外轮廓由同向上举的短枝形成，不能在几个球面上插一圈长针。
  // 静态树冠和近景鳞梢在同一条侧枝的坐标上生发，朝海的一面偏斜，背风面留小缺口。
  function cypress(m,s,i,winter,needles=false){
    const [x,y,h,bend]=s,seed=86+i,z=C.floor(x,y),R=j=>coin(j,seed),sw=m.sway;
    const collar=i===0?1.123:0,head=10.74+13.166*h+collar,foot=10.819+collar;
    // 海关一侧修枝多年，低梢沿引航所的东山墙向外偏，转廊和檐口留出风动间隙。
    const at=t=>{
      const a=i===0?min(1,max(0,(t*head-5.07)/5.213)):0,lean=a*a*(3-2*a);
      const q=i===1?min(1,max(0,(t*head-2.126)/8.695)):0,windward=q*q*(3-2*q);
      // 木工场外的第三株随风向岬角弯出。腰以上才偏，连到树脚的木质部、
      // 成片的常绿冠和针叶梢沿同一条弧。小屋背墙至柏树之间留出一人和随行视线。
      const b=i===2?min(1,max(0,(t*head-2.516)/12.141)):0,lee=b*b*(3-2*b);
      return [x+bend*t*t*.724+.167*sin(t*5.249)*h+.41*lean-.819*windward+.989*lee,
        y+.23*t-.202*sin(PI*t)+.237*lean+.218*windward-.028*lee,z+head*t];
    };
    const unit=(x,y,z)=>{const d=hypot(x,y,z)||1;return [x/d,y/d,z/d]};
    const bud=(p,dx,dy,l,c)=>({p,n:unit(dx,dy,l),c});
    const face=(a,b,c,k=M.leaf)=>m.triN(a.p,b.p,c.p,a.n,b.n,c.n,a.c,b.c,c.c,k);
    if(!needles){
      m.sway=0;
      // 沿坡面铺开的根颈接成同一幅树皮，根沟里留几段浅褐色的纵裂。
      const grain=Array.from({length:11},(_,j)=>R(j+104));
      let last;
      for(const [level,r,groove] of [[-.866,.398,.389],[.061,.314,.423],[.719,.231,.314],[1.8,.197,.166],[4.8,.161,.108],[7.43,.139,.079],[foot+.387,.11,.072],[foot+3.827,.056,.052]]){
        const p=at(level/head),ring=grain.map((g,j)=>{
          const a=T*j/grain.length+i*.423+.031*level,dx=cos(a),dy=sin(a);
          const d=r*(1+groove*(j%2?-.404:.493+g*.587));
          const q=add(p,dx*d,dy*d,0);
          if(level<1)q[2]+=(C.floor(q[0],q[1])-z)*(level<.121?1:.392);
          const hue=mix('#47382e','#957053',.144+.297*g+(j%2?0:.207));
          return bud(q,dx,dy,groove*.674,level<.06?mix('#4c5741',hue,.518):hue);
        });
        if(last)for(let j=0;j<ring.length;j++){
          const k=(j+1)%ring.length;
          face(last[j],last[k],ring[k],M.bark);face(last[j],ring[k],ring[j],M.bark);
        }
        last=ring;
      }
      // 迎风侧向上折、背风侧铺短枝。交界处共用同一圈顶点、法线随弧线转，不在靠镜头一面留下硬弯。
      for(let j=0;j<5;j++){
        const a=2.398*j+i+.231*R(j+341),r=.397+.214*R(j+146);
        const k=foot+.529*R(j+33)+.16*j;
        const low=k-1.147-.487*R(j+63),high=k+1.306+.329*R(j+111);
        const limb=t=>{
          const step=r*t*(1.718-.718*t),q=a-.284+.373*t+.143*sin(3.024*t+3*j);
          return add(at(blend(low,high,t)/head),step*cos(q),step*sin(q),0);
        };
        let link;
        for(const t of [0,.316,.639,1]){
          const p=limb(t),before=limb(t-.026),after=limb(t+.026);
          const [x,y,z]=unit(after[0]-before[0],after[1]-before[1],(after[2]-before[2])/K);
          const [u,v]=unit(-y,x,0),radius=.016+.061*(1-t)**.76;
          const band=[];
          for(let h=0;h<4;h++){
            const tilt=PI*.5*h+.29*R(j*17+63)+.067*t;
            const l=cos(tilt),sine=sin(tilt),rise=x*v-y*u;
            const n=[l*u-sine*z*v,l*v+sine*z*u,sine*rise];
            const pos=add(p,n[0]*radius,n[1]*radius,K*n[2]*radius);
            const color=mix('#564033','#986d4e',.107+.297*t+.223*R(j+h*71)+.157*n[2]);
            band.push(bud(pos,...n,color));
          }
          if(link)for(let h=0;h<4;h++){
            const g=(h+1)%4;
            face(link[h],link[g],band[g],M.bark);face(link[h],band[g],band[h],M.bark);
          }
          link=band;
        }
      }
      // 木质部与树冠分开。把可弯动的鳞梢权重写进主干，会让镜头把树杈当软叶穿过，
      // 还会只收起树杈的一截。叶幕让位时保留完整的树心和枝根。
    }
    const sh=mix('#294a44','#405436',R(112)),mid=mix('#4f7054','#73854d',R(47));
    const top=winter?'#becbbf':mix('#86a165','#a5b96f',R(133));
    const n=11,rows=13,wind=T*R(92),length=head-foot+.931;
    // 挤在同一树干周围的上行骨枝。各纵列蜿蜒相接，不把横截面堆成一节一节的石块。
    const profile=[.506,.811,.924,.984,1,.959,.899,.866,.81,.723,.581,.427,.233];
    const radius=1.112+.201*h+.078*R(271),base=bud(at((foot-.217)/head),.04,.06,-1,sh);
    const apex=bud(at((head+.939)/head),.087,-.031,1,top);
    m.sway=.001+4/24;
    // 鳞叶按从下到上的短侧轴紧叠。底部的小枝扎在相邻两个生长节中间，
    // 其余点沿常驻冠层原来的两块三角面弯起，疏松的边梢下面仍能看见背阴针束。
    const scale=(a,b,c,d,row,lane)=>{
      const k=527+131*lane+2281*row,edge=row===rows||row===0;
      const count=edge?2:3;
      for(let j=0;j<count;j++){
        const wax=R(k+79*j),split=R(k+103+j),tilt=R(k+271+j),side=j?1:-1;
        const inner=j===count-1;
        const root=inner?.277+.367*tilt:edge?.35+.3*wax:j?.604+.312*tilt:.093+.287*tilt;
        const span=(inner?.687:edge?.316:.368)+wax*.156;
        const lean=(.114+.191*tilt)*side+.137*sin(2.384*row+lane);
        // A—C 为树冠接缝。由真实三角形重心确定位置，在枝尖让出一点错层。
        const knot=(t,w,lift,light)=>{
          const u=root+(lean*t+w*span),v=t;
          const q=min(u,v),x=1-max(u,v),y=u-q,z=v-q;
          const val=(field,k)=>x*a[field][k]+y*b[field][k]+q*c[field][k]+z*d[field][k];
          const along=unit(val('n',0),val('n',1),val('n',2));
          const p=[val('p',0)+along[0]*lift,val('p',1)+along[1]*lift,val('p',2)+K*along[2]*lift];
          const taper=edge?.258:.167;
          const normal=unit(along[0]-along[1]*w*taper,along[1]+along[0]*w*taper,along[2]+.179*light);
          const field=mix(a.c,c.c,min(1,max(0,t))),dye=inner?mix(field,sh,.244):field;
          return {p,n:normal,c:light>0?mix(dye,top,light):mix(dye,sh,-light)};
        };
        const basal=knot(0,0,0,-.421);
        // 帽沿看向树心时，外层短枝随镜退开，向内伸展的枯梢和阴枝留在木质部与远侧鳞叶之间。
        const alpha=inner?-.166-.086*split:.081+.037*split,height=edge?.781+.177*tilt:.856+.227*tilt;
        const L=knot(.349,-.917,alpha*.853,-.198),R1=knot(.389,1,alpha,-.066);
        const left=knot(height*.817,-.776,alpha*.996,.052),right=knot(height*.903,.856,alpha*1.22,.097);
        const tip=knot(height,.051,alpha*.784,.141);
        const ink=(a,b,c,u,v,w)=>{face(a,b,c);m.crownUV(inner?2:edge?3:row<4?2:(j+lane+row)%3,u,v,w);};
        const u=[0,0],lo=[-.864,.323],ro=[.88,.383],lh=[-.807,.729],rh=[.813,.736],to=[.059,.943];
        ink(basal,R1,L,u,ro,lo);ink(L,R1,left,lo,ro,lh);
        ink(left,R1,right,lh,ro,rh);ink(left,right,tip,lh,rh,to);
      }
    };
    let last;
    for(let b=0;b<rows;b++){
      const t=b/(rows-1),ring=[];
      for(let j=0;j<n;j++){
        const a=T*j/n+wind+.173*sin(t*7.374+j*.413),k=b*137+j*791;
        const dx=cos(a),dy=sin(a),u=R(k+46),v=R(k+0x134);
        const r=radius*profile[b]*(1+.088*cos(a*3+4.938*t)+.061*cos(a*5+1.688*t)+.159*(v-.48));
        const z0=foot+t*(length-.74)+.684*(u-.358)+.278*sin(3.62*t+j*2.397);
        // 盖住作业台的西侧梢修短，枝轮间留缺口，朝海一侧的长枝顺势向上。
        const cut=i===2?1-.264*max(0,-.764*dx+.645*dy)**2*(.736+.264*u):1;
        const p=add(at(z0/head),r*dx*cut,r*dy*.917*cut,0);
        const shade=.418*v+.203*u+.081*dy+.237*t;
        const tone=mix(sh,mid,min(.98,max(.073,shade+(b===0?-.225:.252))));
        const c=mix(tone,top,winter?(b===rows-1?.747:b>8?.153*t:.052*t):(.053+.25*t)*(.192+.808*u));
        const q=bud(p,dx,dy,b===0?-.71:b===1?-.18:.196+.173*u+.747*t*t,c);
        ring.push(q);
        if(!b&&needles){
          // 树荫下可以看见低垂的旧梢，密度随海风渐疏，色泽比当年生的新梢暗。
          const a=mixP(base.p,p,.468),stem=bud(a,dx,dy,-.112,mix(sh,c,.366));
          for(const t of [-1,1]){
            const s=t*(.197+.247*u),r=.259+.183*v;
            const leaf=(l,w,h,d)=>bud(add(a,dx*r*l-dy*(w+s*l),dy*r*l+dx*(w+s*l),h),dx-w*3*dy,dy+w*3*dx,.49,d);
            const l=leaf(.386,-.097,-.116,sh),d=leaf(.427,.122,-.077,c);
            const b=leaf(.911,-.143,-.033,c),q=leaf(.964,.091,.087,mix(c,mid,.33));
            const top=leaf(1.149,-.021,.284,mix(c,mid,.441));
            const claw=(a,b,c,u,v,w)=>{face(a,b,c);m.crownUV(3,u,v,w);};
            const A=[-.97,.32],B=[1,.388],C=[-.941,.792],D=[.937,.829];
            claw(stem,l,d,[0,0],A,B);claw(d,l,b,B,A,C);
            claw(d,b,q,B,C,D);claw(b,top,q,C,[0,1],D);
          }
        }
        if(!needles||v<.056||b===rows-1&&u<.241)continue;
        // 小枝从表皮向外翻起，交错的圆肩之间分出一深一浅两束。末端短而钝，两边卷向光。
        const side=j%2?-1:1;
        // 萌动点分散在枝层的棱和斜面上。保持与实体冠层逐点相接，不沿顶点排出一圈圈鳞甲。
        const alt=last&&last[(j+n-1)%n],lateral=last&&last[j];
        for(let qk=0;qk<(last?(u>.477?3:2):1);qk++){
          const from=qk===0?q:alt&&lateral&&bud(qk===1?mixP(p,alt.p,.428):mixP(p,lateral.p,.612),dx,dy,.43,mix(c,lateral.c,.527));
          const roll=R(k+351+qk),offset=side*(qk===1?-.897:.432)*(.481+.502*roll);
          const spread=(.147+.143*u+.099*roll)*(qk===2?.788:1)*(b===rows-1?.621:1);
          const width=spread*(.627+.223*v),height=(.612+.511*roll+.311*u)*(qk?.851:1);
          const bright=mix(from.c,top,.162+.117*roll),shadow=mix(from.c,sh,.164);
          const branch=(t,w,bow,color,lift)=>{
            const radial=t*spread*(1.677-1.086*t)+bow*spread;
            const tang=t*spread*offset+width*w;
            return bud(add(from.p,dx*radial-dy*tang,dy*radial+dx*tang,t*height),dx-dy*w*.573,dy+dx*w*.573,lift,color);
          };
          const l=branch(.363,-.886,.073,shadow,.34),r=branch(.271,.851,.056,from.c,.452);
          const left=branch(.736,-.76,.056,from.c,.741),right=branch(.669,.86,.094,bright,.928);
          const shoulder=branch(.939,-.307,.018,bright,1.091),tip=branch(.89,.438,.006,mix(from.c,bright,.641),1.279);
          const style=b<2?2:(j+qk+2*b)%3;
          const A=[-.889,.313],B=[.914,.317],L=[-1,.713],T1=[.972,.731];
          const stem=[0,0],topLeft=[-.418,.986],topRight=[.389,.964];
          const spray=(a,b,c,p,q,r)=>{face(a,b,c);m.crownUV(style,p,q,r);};
          spray(from,l,r,stem,A,B);spray(r,l,left,B,A,L);spray(r,left,right,B,L,T1);
          spray(left,shoulder,right,L,topLeft,T1);spray(shoulder,tip,right,topLeft,topRight,T1);
          if((k+qk)%3!==0){
            // 掠过鳞梢可见一支侧向的分枝，共柄而不做成整片菱形。
            const inner=branch(.666,.064,-.399,shadow,.326);
            spray(from,inner,left,stem,[.876,.362],[-.612,.689]);
            spray(left,inner,shoulder,[-.612,.689],[.876,.362],topLeft);
          }
        }
      }
      if(needles)for(let j=0;j<n;j++){
        const k=(j+1)%n;
        scale(last?.[j]||base,last?.[k]||base,ring[k],ring[j],b,j);
        if(b===rows-1)scale(ring[j],ring[k],apex,apex,rows,j);
      }
      if(!needles)for(let j=0;j<n;j++){
        const k=(j+1)%n;
        // 近处外梢随视线分开，隔着枝杈还能看见背坡的鳞叶。近、远共用这些
        // 透气的内层，交错的主轴和叶脉沿常驻三角面转向，垂直的老针较短。
        const seed=833+301*b+181*j,variant=(j+3*b)%4,side=R(seed+1)<.5?-1:1;
        const center=.199*(R(seed+2)-.5);
        const span=.501+.231*R(seed+3),yaw=.311*(R(seed+4)-.5);
        const low=.115+.194*R(seed+5),crown=.746+.186*R(seed+6);
        const L=[center-span*side,low],R1=[center+span*side,low+.059];
        const l=[L[0]+yaw,crown-.046],r=[R1[0]+yaw,crown];
        if(!last){
          face(base,ring[k],ring[j]);m.crownUV(variant,[center,.041],r,l);
        }else{
          face(last[j],last[k],ring[k]);m.crownUV(variant,L,R1,r);
          face(last[j],ring[k],ring[j]);m.crownUV(variant,L,r,l);
        }
        if(b===rows-1){
          face(apex,ring[j],ring[k]);m.crownUV(variant,[center,.963],L,R1);
        }
      }
      last=ring;
    }
    m.sway=sw;
  }
  const ashlar=(p,zoff,t)=>[p[0],p[1]+t,(C.floor(p[0],p[1]+t)-.938)*zoff+p[2]*(1-zoff)];
  function footing(m,a,b,wide){
    const last=wide?.116:.143;
    const depth=wide?1.47:.927;
    const l=ashlar(a,.31,last),r=ashlar(b,.31,last),L=ashlar(a,1,last*.588),R=ashlar(b,1,last*.588);
    const sea='#43554f',damp='#536354';
    m.quad(a,l,r,b,damp,M.rock);m.quad(l,L,R,r,sea,M.rock);
    m.quad(a,b,add(b,0,-depth,0),add(a,0,-depth,0),sea,M.rock);
    for(const [t,q,h]of [[a,l,L],[b,r,R]]){
      m.quad(t,add(t,0,-depth,0),add(h,0,-depth,0),h,sea,M.rock);
      m.tri(h,q,t,sea,M.rock);
    }
  }
  // 取给定高度的最外一条岸线。只用于港镇朝南的这一段陡壁。
  const cap=x=>7.68+.196*(x-40.27)+.48*cos((x-41.35)*.507);
  function south(x,z){
    let lo=5.26,hi=11.654;
    for(let j=0;j<11;j++){
      const m=(hi+lo)/2;
      if(C.floor(x,m)>z)lo=m;else hi=m;
    }
    return hi;
  }
  function pier(x,t,d=0){
    const h=blend(-1.526,cap(x),t);
    return [x,south(x,h)+.284+.345*(1-t)+d,h];
  }
  // 水蚀带加深，接近顶层的压石受日晒，灰泥和砂岩错缝，不作整圈重复条纹。
  function masonry(m){
    const rows=[0,.157,.289,.417,.546,.682,.835,.945,1];
    for(let j=0;j<rows.length-1;j++){
      const bottom=rows[j],top=rows[j+1],ridge=j===7;
      let x=section[0],k=0;
      while(x<section[3]-.01){
        const roll=coin(k,j*1.21+3.41),run=k===0&&j%2?.76:1.035+.719*coin(k,j+17);
        const end=x+run>=section[3]-.614?section[3]:x+run;
        const color=j===0?mix('#46504b','#50655b',roll):j===1?mix(bay,'#8b8365',roll):
          ridge?mix('#bba282','#d6bd99',roll):mix('#776657','#b6a08a',.281+.661*roll);
        const z=bottom+.004,Z=top-.0037,c=ridge?.23:roll*.148+.01;
        const a=pier(x+.013,z,c),b=pier(end-.012,z,c),v=pier(x+.017,Z,c+.013),u=pier(end-.018,Z,c);
        const bevel=(t,h,dx=0)=>add(t,dx,-.215,h);
        m.quad(a,v,u,b,color,j<2?M.rock:M.plaster);
        m.quad(a,bevel(a,.01,-.025),bevel(v,.021,-.045),v,ash,M.plaster);
        m.quad(v,bevel(v,.092),bevel(u,.092),u,ridge?'#c6b28f':color,M.rock);
        m.quad(u,bevel(u,.021,.05),bevel(b,.01,.03),b,ash,M.plaster);
        if(!j)footing(m,a,b,false);
        if(ridge){
          m.quad(bevel(v,.092),add(v,0,-.932,.092),add(u,0,-.932,.092),bevel(u,.092),color,M.rock);
        }
        x=end;k++;
      }
    }
    for(const [i,x]of [40.399,43.738,47.822,52.941,57.745].entries()){
      const R=coin(x,i);
      // 收分的扶壁，向海面的石脚宽厚，最上面一块压过墙檐。
      const toe=(t,a)=>pier(x+a*(.327+.31*(1-t)),t,.213+.454*(1-t));
      let A=toe(-.118,-1),B=toe(-.118,1);
      footing(m,A,B,true);
      for(let j=0;j<=6;j++){
        const t=j<6?(j+.96)/6:1.026;
        const a=toe(t,-1),b=toe(t,1);
        const c=j<2?mix('#636658','#7e795f',R):j===6?'#bcaa8a':mix(ash,stone,.4+.56*coin(i,j+5.51));
        m.quad(A,a,b,B,c,M.rock);
        m.quad(A,add(A,0,-1.07,0),add(a,0,-1.07,0),a,c,M.rock);
        m.quad(b,add(b,0,-1.07,0),add(B,0,-1.07,0),B,c,M.rock);
        if(j===6)m.quad(a,add(a,0,-1.07,0),add(b,0,-1.07,0),b,'#c5ad89',M.rock);
        A=a;B=b;
      }
    }
  }
  // 风在水磨前打转。港池边的羊茅向一侧伏倒，长花茎只在背风的小块土里长。
  const banks=[
    [17.11,18.676,4.388,2.244,-.367],[16.713,13.094,3.473,1.793,.259],
    [26.027,17.13,3.901,1.648,-.117],[10.07,26.413,4.152,1.951,.173],
    [17.774,36.933,1.987,3.872,.262],[26.157,37.276,1.311,4.527,.127],
    [30.857,29.11,3.31,1.673,-.44],[36.767,10.55,1.12,4.333,.268],
    [3.362,14.782,3.914,2.073,.219],[6.633,-4.71,2.42,3.167,.46],
    [41.971,7.547,2.476,1.34,-.11],[49.766,7.418,5.362,.971,-.086],
    [18.616,50.79,3.606,.822,-.24],[21.029,47.953,.937,2.708,-.267],
    [26.81,47.652,.744,2.148,.115],[28.563,49.837,2.983,.671,-.17],
    [32.366,46.813,2.317,1.387,-.087],[23.68,50.981,2.772,.553,-.22]
  ];
  const gardenBeds=[];
  function bedPoints(i){
    if(gardenBeds[i])return gardenBeds[i];
    const [x,y,w,d,angle]=banks[i],R=k=>coin(k*7.642,i+19);
    const bed=[];
    for(let j=0;j<66&&bed.length<8;j++){
      const a=j*2.403,t=sqrt(.043+j/68),du=cos(a)*t*w,dv=sin(a)*t*d;
      const u=x+du*cos(angle)-dv*sin(angle),v=y+dv*cos(angle)+du*sin(angle),z=C.floor(u,v);
      if(i>=12&&(!C.inside(u,v,.574)||abs(u-24)<2.253&&v<50.495))continue;
      if(z<.481||z!==C.walkZ(u,v)||C.roadDistance(u,v)<1.714||
          C.tidePath(u,v)<1.123||
          C.homes.some(s=>C.lotGap(s,u,v)<.726)||C.lamps.some(([x,y])=>hypot(x-u,y-v)<.588)||
          C.spots.some(s=>hypot(s.u-u,s.v-v)<1.587)||hypot(u-13.84,v-21.87)<2.29)continue;
      if(abs(C.floor(u,v+.216)-C.floor(u,v-.216))>1.239)continue;
      const windy=i>=12&&C.stopLocal(u,v)[0]>-4.618;
      // 临海几步只长矮生的莲座，给来人留下整条踏面。强风处的花梗也比河边短。
      if(windy&&C.tidePath(u,v)<1.317)continue;
      // 脚底外沿、叶梢和风偏都得避开短巷。近景香草和远景叶束使用同一批根。
      const s=(.522+R(j)*.637)*(windy?.684:1);
      if(C.onErrand(u,v,.598+.747*s))continue;
      bed.push([u,v,z,s,j]);
    }
    return gardenBeds[i]=bed;
  }
  function herbBeds(m,i,season,near){
    const R=k=>coin(k*7.642,i+19),winter=season==='winter',fall=season==='autumn';
    const colors=['#ebcc90','#c57e70','#dba04e','#b5a9bf','#dab77f','#c3bec4'];
    const bottom=winter?'#75897c':'#426040',crown=winter?'#d3d7c9':fall?'#c69a5d':'#9fa85b';
    const sw=m.sway;
    for(const [x,y,z,s,j] of bedPoints(i)){
      m.sway=.046;
      const p=[x,y,z-.082],shade=R(j+286),leaves=mix(bottom,crown,.391+.211*shade);
      const main=!winter&&shade>.4?add(p,.056+.109*R(j+32),.124*sin(j+1.166),s*(1.102+.294*R(j+318))):null;
      const limit=near?9:2;
      for(let k=0;k<limit;k++){
        const a=2.387*k+j*5.629,dx=cos(a),dy=sin(a),r=(.176+.254*R(j+413+k))*s;
        const h=(.691+.203*dx+.391*R(j+516+k))*s;
        const rx=x+.41*dx*r,ry=y+.41*dy*r,root=pos(rx,ry,-.074);
        if(root[2]<.264||!C.inside(rx,ry,.247))continue;
        if(near){
          const flowering=k%4===1&&shade>.3&&!winter;
          const opening=.609+.301*R(22+j*4+k);
          sprig(m,root,a,r+.098,h*opening,mix(leaves,crown,R(j+184+k)*.654),.267*dx,k===2||k===5&&!flowering);
          if(flowering){
            // 花梗略微探出基生叶，花心朝向巷口的天光。入秋花小，冬季只留根叶。
            const lift=h+(.521+.268*R(j+k+12))*s;
            const shared=k===1&&main,flare=shared||add(root,.119*dx+.115,.145*dy,lift);
            const theta=(i===9?1.12:a)+.914*sin(j*.831+k*2.434);
            const tint=mix(colors[i%6],oat,.116+.417*R(j+101*k));
            if(!shared)m.stem(root,flare,.015,.008,mix(leaves,moss,.519),M.leaf,3);
            if(k===5)sprig(m,mixP(root,flare,.636),a+1.841,.129*s,.137*s,leaves,.254,false,true);
            blossom(m,flare,(.126+.053*R(19+k))*s*(fall?.773:1),i+j*.872+k,tint,theta);
          }
        }else{
          // 街角远近两档共存。压低常驻基生叶，避开近景的根茎方向，两片都保留不规则叶肩。
          const c=mix(leaves,crown,R(k+547+j)*.714),theta=a+(k?.879:-.556);
          sprig(m,root,theta,r+.075*s,h*(k?.388:.542),c,k?-.153:.139,false,k===1);
        }
      }
      if(!near&&main){
        // 远近共用主花茎，近处花瓣准确接入花托。近前留下细梗，不再拿宽三角代替一整根。
        const q=main,t=i===9?1.117+.194*sin(j):j*2.398+i;
        const dx=sin(t),dy=-cos(t),u=.011*s,w=.067*s,c=colors[i%6];
        m.quad(add(p,u*dx,u*dy,0),add(p,-u*dx,-u*dy,0),add(q,-u*.68*dx,-u*.68*dy,0),
          add(q,u*.68*dx,u*.68*dy,0),mix(leaves,moss,.321),M.leaf);
        const A=add(q,w*dx,w*dy,0),B=add(q,-w*dx,-w*dy,0);
        const L=add(q,w*dy*.49,-w*dx*.49,w*.914),H=add(q,-w*dy*.49,w*dx*.49,-w*.914);
        m.tri(A,L,B,mix(c,oat,.237),M.leaf);m.tri(A,B,H,mix(c,leaves,.429),M.leaf);
      }
    }
    if(near&&i===9)potterVerge(m,season);
    m.sway=sw;
  }
  // 窑屋墙边是高些的堇花，向石缝过渡成铺地小叶与薄陶屑。只补近景，不加遮脚的草牌。
  function potterVerge(m,season){
    const winter=season==='winter',autumn=season==='autumn',R=k=>coin(53.828+k,6.88);
    const centers=[[6.192,-5.247,.846],[6.348,-5.881,1.06],[6.634,-6.253,.796],
      [6.821,-6.691,.54],[7.361,-7.524,1.177],[7.753,-7.76,.706],
      [5.99,.407,1.13],[6.196,.676,.821],[6.254,1.609,.57],
      [6.055,2.587,1.391],[6.374,2.854,1.119],[6.91,3.634,.827]];
    let k=0;
    for(const [x,y,size]of centers){
      for(let a=0;a<7;a++,k++){
        const d=R(8+k)*T,t=.309*R(316+k)*size;
        const u=x+t*cos(d),v=y+t*sin(d);
        if(C.roadDistance(u,v)<1.083||C.homes.some(s=>C.lotGap(s,u,v)<.176))continue;
        const r=(.063+.101*R(587+k))*size,b=pos(u,v,-.023);
        if((R(75+k)>.41||!a)&&(!winter||!a)){
          m.sway=.025;
          const c=mix(autumn?'#756540':'#48654a',winter?'#babdac':autumn?'#c6a358':'#8fae57',.231+.482*R(717+k));
          for(let i=0;i<4;i++){
            const theta=d+i*2.397,dr=r*(.57+.382*R(i+181+k*5));
            const slope=C.floor(u+cos(theta)*dr,v+sin(theta)*dr)-b[2];
            sprig(m,b,theta,dr,max(0,slope)+(.718+.368*R(i+k*4))*r,c,.184*sin(d+i),false);
          }
        }else{
          // 脚边是带点红陶和灰泥色的砾粒，沿坡就地伏下，外缘点压入三角地面。
          m.sway=-64;
          const hue=mix(winter?'#b5bab2':'#947961',autumn?'#ad8960':'#a1806e',R(k+362));
          const p=pos(u,v,.024+.053*r),point=j=>{
            const t0=d+(j%5)*T/5,rr=(.287+.352*R(147+k*6+j%5))*r;
            return pos(u+cos(t0)*rr,v+.71*sin(t0)*rr,-.009);
          };
          for(let i=0;i<5;i++)m.tri(p,point(i),point(i+1),mix(hue,'#53524a',.204*R(45+k*7+i)),M.rock);
        }
      }
    }
  }
  function tracery(m,season){
    const snow=season==='winter',fall=season==='autumn';
    const vine=snow?'#8b9883':fall?'#8e7142':'#526840';
    for(let i=0;i<27;i++){
      const x=40.921+i*.617+.052*sin(i*2.4),shade=coin(x,i);
      if(shade<.217)continue;
      const p=pier(x,1,.265),l=cos(i*1.97)*.221,w=.411+.343*shade;
      const q=add(p,l,.273,-1.41*shade-.644);
      const low=mix(vine,pine,.682),high=snow?'#dfd9ce':fall?'#b69251':'#95a14e';
      m.tri(add(p,-w,-.48,.537),add(p,w,-.472,.33),q,vine,M.leaf);
      m.tri(add(p,-w,.053,.22),add(p,w,-.072,.138),q,low,M.leaf);
      for(let k=0;k<3;k++)sprig(m,p,i*3.481+k*1.464,w*.83,.481+.177*k,mix(vine,high,k*.42));
    }
    // 窗花由各户近景随花箱生成。远处不再隔着一段空气另挂一串花。
  }
  // 迎海的断层沿真实岸缘展开。岩头略向海崩解，陆侧只留可跨过的薄层。
  // 不改变门的位置、步行用的地形和港内航路。
  // 南门下车后的磨脚路。石片伏在原网格根上，砾粒集中在两条边，湿窝与迎风侧草种不同。
  function duneWalk(m,season){
    const old=m.sway,winter=season==='winter',fall=season==='autumn',warm=season==='spring';
    const R=k=>coin(5.651*k+12,11.7);
    const meadow=winter?'#8d9589':fall?'#978157':'#687345';
    const dry=winter?'#b7b4a1':fall?'#cfac72':'#b3a564';
    const seam=(u,a)=>{
      const x=24+u-.512*a,y=43.5+.6*u+.857*a-.266*max(0,u-7.5)+.087*sin(1.618*u);
      return [x,y,C.floor(x,y)];
    };
    const valid=(x,y,r)=>{
      if(!C.inside(x,y,r+.093)||C.stopLocal(x,y)[0]>-1.61-r||C.roadDistance(x,y)<.842)return false;
      if(abs(x-24)<2.165&&y>45.416)return false;
      if(abs(x-27.814)+abs(y-47.387)<.503)return false;
      const z=C.floor(x,y);
      return z===C.walkZ(x,y)&&abs(C.floor(x-r,y)-z)<2.67*r&&abs(C.floor(x+r,y)-z)<2.67*r&&
        abs(C.floor(x,y-r)-z)<2.67*r&&abs(C.floor(x,y+r)-z)<2.67*r;
    };
    // 砂道上是踩松的旧板石。角部在坡上出土，低处埋进沙；沿断口偶尔可见离片。
    const cut=(x,y,a,w,d,z,n,dye,key)=>{
      const c=cos(a),s=sin(a),p=pos(x,y,z),big=w>.135;
      const pts=[],lean=R(key*17)-.5,ridge=R(376+key)*T;
      const warm=mix(dye,stone,.434),edge=mix(dye,ink,.196);
      for(let j=0;j<n;j++){
        const t=T*(j+.394*R(j+key))/n,k=.673+.316*R(key+j*23);
        const u=w*(cos(t)+lean*.255*sin(2*t))*k,v=d*sin(t)*k;
        const dx=c*u-s*v,dy=s*u+c*v,shine=cos(t-ridge),crop=.732+.071*shine;
        const tip=pos(x+dx*crop,y+dy*crop,z*(.49+.44*shine));
        const b=pos(x+dx*.937,y+dy*.937,z*(.184+.371*shine));
        const low=pos(x+dx,y+dy,-.056);
        pts.push([tip,b,low]);
      }
      for(let j=0;j<n;j++){
        const [a,b,d]=pts[j],[A,B,D]=pts[(j+1)%n];
        if(big){
          m.tri(a,A,p,j%4===1?warm:dye,M.rock);
          m.quad(a,b,B,A,mix(dye,warm,.257+.61*R(j*37-key)),M.rock);
        }else m.tri(b,B,p,j===1?warm:dye,M.rock);
        m.quad(d,D,B,b,edge,M.rock);
      }
    };
    m.sway=0;
    for(let j=0;j<14;j++){
      const u=1.891+j*.399+.236*R(j),side=j%2?1:-1,d=.058+.315*R(31+j);
      const [x,y]=seam(u,side*d);
      if(!valid(x,y,.301)||R(21*j+2)<.231)continue;
      const pale=winter?'#b3a590':'#a8866b',dye=mix('#8a7c69',pale,.137+.753*R(j+227));
      const tilt=.339+1.243*R(j+71),size=.66+.407*R(128+j);
      cut(x,y,tilt,(.21+.203*R(j+23))*size,(.151+.123*R(47-j))*size,.04+.038*R(j-39),
        7+j%3,dye,j+54);
      if(R(14-j)>.38){
        const [a,b]=seam(u+.096,side*(d+.28*size));
        if(valid(a,b,.122))cut(a,b,tilt-.112,.13*size,.074*size,.044,5,mix(dye,stone,.431),j+21);
      }
    }
    for(let j=0;j<86;j++){
      const u=.871+6.675*R(51+j),side=j%3?1:-1,edge=.412+.405*R(j+87)+.173*sin(u*2.81);
      const [x,y]=seam(u,side*edge);
      if(!valid(x,y,.108))continue;
      const r=.026+.11*R(j-j*.143)**2;
      if(j%3===2){
        // 岸风把桦叶吹在迎风根、压在石角，卷边一侧略暗。
        const b=j*2.399,r0=.121+.039*R(j),dx=r0*cos(b),dy=r0*sin(b);
        const point=(t,h,v)=>pos(x+dx*t-dy*h,y+dy*t+dx*h,v);
        const mid=point(.386,0,.024),dye=winter?'#9b8568':fall?'#bc8845':'#a68954';
        for(const dir of [-1,1]){
          const a=point(-.22,0,-.016),b=point(.091,dir*.262,.027),c=point(.557,dir*.272,.047),d=point(.864,0,.038),g=dir===1?dye:mix(dye,ink,.24);
          m.tri(a,b,mid,g,M.flat);m.tri(mid,b,c,g,M.flat);m.tri(mid,c,d,g,M.flat);
        }
      }else cut(x,y,j*2.399,r,r*(.573+.294*R(j)),r*.531,4,mix('#706259','#c2b096',.224+.531*R(j+116)),j);
    }
    // 一条小路留出连续脚位。扁叶有叶鞘、折点和下垂的尖端，迎风侧发黄，井窝里偏冷。
    for(let j=0;j<57;j++){
      const side=j%2?1:-1,u=.747+j*.128+.175*R(23-j);
      const [x,y]=seam(u,side*(.816+.373*R(7-j)+.222*cos(u*3.261)));
      if(!valid(x,y,.17)||C.tidePath(x,y)<.629||j%9===6)continue;
      const scale=.447+.753*R(j+422),sun=side<0,plant=R(j+168),flower=plant>.844;
      const bottom=mix(meadow,'#334836',winter?.063:sun?.21:.516);
      const light=mix(meadow,dry,sun?.742:.413),leaves=plant<.263||flower;
      for(let k=0;k<(leaves?5:6);k++){
        const angle=k*2.399+j,dx=cos(angle),dy=sin(angle);
        const rx=x+.046*dx,ry=y+.046*dy;
        const p=pos(rx,ry,-.054);
        const w=(.094+.126*R(j+k*51))*scale,h=(.197+.324*R(j+104*k))*scale;
        m.sway=.033;
        if(leaves)sprig(m,p,angle,w+.048,h*.641,mix(bottom,light,R(23*k-j)),.074,k===1||k===3);
        else{
          const tip=t=>[rx+.084*t*t+w*dx*t,ry-.061*t+w*dy*t,p[2]+h*(1.711*t-.867*t*t)];
          const bend=tip(.519),end=tip(1),r=.016+.018*R(k*83+j);
          const left=add(bend,-r*dy,r*dx,-.017),right=add(bend,r*dy,-r*dx,.031);
          const a=add(end,r*.363*dy,-r*.363*dx,-.017),b=add(end,-r*.263*dy,r*.263*dx,.022);
          m.tri(p,left,right,bottom,M.leaf);m.tri(left,b,right,meadow,M.leaf);m.tri(right,b,a,light,M.leaf);
        }
      }
      if(flower){
        const p=pos(x,y,-.039),tip=add(p,.114,-.032,.632*scale);
        m.sway=.046;
        m.stem(p,tip,.009,.007,bottom,M.leaf,4);
        if(!winter&&!fall)blossom(m,tip,.089*scale,j*2.38,warm?'#e6b9b0':'#cc9c82');
        else m.ball(...tip,.027,.072,dry,M.leaf,3,5);
      }
    }
    // 阴湿坡背留下羊茅和宽叶，迎风坡上菅芒更短。沿散石缝交错，前后几株共用一条生长带。
    for(let j=0;j<69;j++){
      const u=.967+R(j+1289)*6.588,s=j%5>2?-1:1,light=s<0;
      const lane=1.146+.771*R(j+337)+.274*sin(3.118*u);
      const [x,y]=seam(u,lane*s);
      if(!valid(x,y,.244)||C.tidePath(x,y)<.988)continue;
      const q=R(13-j),w=.213+.172*q,h=(.316+.367*q)*(light?.737:1);
      const tip=mix(meadow,dry,(fall||winter?.489:.187)+.253*q);
      const ink=mix(meadow,'#363f33',.411);
      const kind=fall||winter?5:light?j%3===1?3:1:j%5===4?6:0;
      m.sprig(C.floor,x,y,.377+.71*R(j+412),w,h,kind,ink,tip,.175,.124);
      if(q>.721)m.sprig(C.floor,x,y,1.889+.74*R(j+216),w*.887,h*.825,kind,ink,tip,.262,.124);
    }
    m.sway=old;
  }
  function seaCliff(m,season,fine=false){
    const winter=season==='winter',fall=season==='autumn';
    const leaf=winter?'#a4afa0':fall?'#847740':'#546b45',pollen=winter?'#dadbc5':'#ddb467';
    const turf=winter?'#c5c8bf':fall?'#b28f65':'#8c8f59';
    const R=k=>coin(k*3.102,56.854);
    const rim=(a,d,h)=>{
      const r=C.radius(a)+d,x=24+r*cos(a),y=24+r*sin(a);
      return [x,y,C.floor(x,y)+h];
    };
    // 先让出港台的石槽再长出只有本岸的礁岩。半径直接取实际甲板的岸点及离岸方向。
    // 同时筛掉近处动草，不能只在远景里看到一条干净的栈桥。
    const [bx,by,,bearing]=C.landing;
    const port=(p,reach)=>{
      const x=p[0]-bx,y=p[1]-by,t=x*cos(bearing)+y*sin(bearing),a=y*cos(bearing)-x*sin(bearing);
      return t>-1.22-reach&&t<5.28+reach&&abs(a)<.894+reach;
    };
    // 列车站与空艇口不共用外法线。让礁岩、岸花和近身细叶都避开踏板和压顶。
    const stop=(x,y,r)=>{
      const [t,w]=C.stopLocal(x,y);
      return t> -1.423-r&&t<1.794+r&&abs(w)<1.758+r;
    };
    const rock=(a,d,w,len,h,id,n)=>{
      const centerline=rim(a,d,0);
      if(port(centerline,1.145*w+.312*len)||stop(centerline[0],centerline[1],1.435*max(w,len)))return;
      // 旧断崖的外缘在泊位两侧会盖过压顶并探进船舷。圈出完整砌岸和两端收口，
      // 从海面和近景生成的石块都按实际半宽退让，不影响其他海湾。
      const x=centerline[0]-bx,y=centerline[1]-by,t=x*cos(bearing)+y*sin(bearing),s=x*sin(bearing)-y*cos(bearing);
      if(t>-.576-len&&s>-10.779-w&&s<6.049+w)return;
      const angle=i=>(i+R(id))*T/n;
      const ring=(i,step)=>{
        const t=angle(i),scale=1-.19*R(id+i+22),f=step===2?.72:1;
        const rad=d+sin(t)*len*scale*f;
        const tilt=step===0?-2.85:step===1?-.297-.21*R(id+i+3):0;
        return rim(a+cos(t)*w*f*scale/28,rad,h+tilt-.199*R(id+i+13)+.36*sin(t));
      };
      const center=rim(a-.006,d,h+.112);
      const color=mix('#a99982','#726b66',R(id+31));
      for(let k=0;k<n;k++){
        const l=ring(k,0),b=ring(k,1),p=ring(k,2);
        const j=(k+1)%n,f=ring(j,0),r=ring(j,1),q=ring(j,2);
        m.quad(l,f,r,b,mix(color,'#564a47',.321+.396*R(id+k)),M.rock);
        m.quad(b,r,q,p,mix(color,ash,.719*R(id+17+k)),M.rock);
        // 海风吹白的断面、背向湿侧的灰缝和上沿小片地衣。潮线以上不把石头整面涂绿。
        const salt=mix(color,winter?'#d2cbbd':'#c3ac91',.089+.312*R(id-k));
        const lichen=sin(angle(k))<-.321&&R(id+.815)>.619;
        m.tri(p,q,center,lichen?mix(salt,turf,.234):salt,M.rock);
      }
    };
    if(!fine){
      for(let j=0;j<26;j++){
        const a=1.1663+j*.0337+.0177*R(j+398),q=R(4-j);
        if(a>1.461&&a<1.66)continue;
        rock(a,.12-.42*q,.6+.64*R(j*13),.826+.459*q,.411+1.575*R(j*5),j*2.967,6);
      }
      return;
    }
    const old=m.sway;
    duneWalk(m,season);
    for(let j=0;j<84;j++){
      const a=1.197+j*.01069+R(j+34)*.009;
      const rad=-.33-1.665*R(39+j*.17);
      const base=rim(a,rad,-.089);
      if(port(base,.847)||stop(base[0],base[1],.711)||abs(base[0]-24)<2.22&&base[1]<50.49)continue;
      if(C.roadDistance(base[0],base[1])<1.89||base[2]<1)continue;
      m.sway=0;
      if(j%4===2)rock(a,rad,.281+.267*R(j+18),.337+.287*R(j-216),.275+.268*R(31-j),j*2.14,5);
      if(j%3===0)continue;
      const s=.708+.753*R(j+33);
      const shade=mix(leaf,turf,R(j+9)*.57);
      m.sway=.046;
      for(let i=0;i<5;i++){
        const x=base[0]+.273*cos(i*2.38),y=base[1]+.164*sin(i*2.38);
        if(!C.inside(x,y,.427)||C.tidePath(x,y)<1.154||stop(x,y,.588))continue;
        const p=pos(x,y,-.093);
        const h=(.294+.721*R(i-j*3))*s;
        const a=2.38*i-.329+.113*R(j),r=.291+.187*R(i+j*74);
        sprig(m,p,a,r,h,shade,.12,i===2&&j%4===0);
        if(i===2&&j%2===1){
          const tip=add(p,.224,-.101,h+.318);
          m.stem(p,tip,.013,.01,shade,M.leaf,4);
          if(winter||fall)sprig(m,tip,a,.142,.221,pollen);
          else blossom(m,tip,.123*s,j*.618,j%4===1?'#e9d7b5':'#c58e86');
        }
      }
    }
    m.sway=old;
  }
  function landmark(m,o,trees){
    m.at(0,0,0);m.pk(0);
    masonry(m);
    seaCliff(m,o.snow?'winter':o.season);
    for(let i=0;i<banks.length;i++)herbBeds(m,i,o.snow?'winter':o.season,false);
    for(const [i,s]of pines.entries()){
      m.pk(P.DEST.PK.tree+trees.length);
      cypress(m,s,i,o.snow||o.season==='winter');
      trees.push([s[0],s[1],'pine',C.floor(s[0],s[1])]);
    }
    m.pk(0);
  }
  function branches(m,o,n){
    if(!o.player)return;
    const picked=P.G?.save?.econ?.branchTimes,now=Date.now();
    for(const [i,[x,y]]of pines.entries()){
      if((o.player.u-x)**2+(o.player.v-y)**2>63||now-(picked?.['metro.'+(n+i)]||0)<1800000)continue;
      m.pk(P.DEST.PK.tree+n+i);
      const a=pos(x-.258,y-.351,.063),b=pos(x+.11,y-.459,.077),c=pos(x+.367,y-.399,.067);
      m.stem(a,b,.024,.032,umber,M.plank,5);
      m.stem(b,c,.03,.017,cedar,M.plank,4);
      m.stem(b,pos(x+.153,y-.638,.152),.024,.014,light,M.plank,4);
    }
    m.pk(0);
  }
  // 引航员将朝海的小阁向外探出半扇，四瓣落水顶和木托把窗接回山墙。
  function cabin(m,s,snow){
    const g=step(s.pt,s.bias,s.d,0);
    const x0=10.414,X=14.066;
    const xy=[[-1.18,.057],[-1.041,.783],[-.528,1.154],[.528,1.154],[1.041,.783],[1.18,.057]];
    const fn=(j,z,r=1,dy=0)=>g(xy[j][0]*r,xy[j][1]*r+dy,z);
    const end=g(0,.056,17.224);
    for(let j=0;j<5;j++){
      const dark=j===0||j===4?'#364449':'#46585b';
      const rail=(a,b,r=1,c=oak,mat=M.plank)=>m.quad(fn(j,a,r),fn(j,b,r),fn(j+1,b,r),fn(j+1,a,r),c,mat);
      rail(x0,X,1,dark);
      rail(x0-.04,x0+.634,1.064,s.accent);
      rail(x0+.646,x0+.828,1.092,ink);
      rail(X-.294,X+.211,1.057,ink);
      rail(x0+.878,X-.382,1.015,'#b8c5b7',M.glass);
      rail(X-.907,X-.768,1.033,umber);
      m.quad(fn(j,x0,1.058),fn(j+1,x0,1.058),fn(j+1,9.724,.746),fn(j,9.724,.746),ink,M.plank);
      m.stem(fn(j,x0+.547,1.028),fn(j,X,1.034),.073,.062,cedar,M.plank,5);
      if(j===2)m.stem(g(0,1.209,x0+.638),g(0,1.204,X),.043,.035,cedar,M.plank,5);
      const p=fn(j,X+.179,1.304),q=fn(j+1,X+.179,1.304);
      const a=fn(j,X+1.511,.566),b=fn(j+1,X+1.511,.566);
      const metal=snow?'#d6d9cf':j%2?'#456365':'#547373';
      m.quad(p,a,b,q,metal,M.tile);m.tri(a,end,b,metal,M.metal);
      m.quad(p,q,add(q,0,0,-.256),add(p,0,0,-.256),ink,M.plank);
      const seam=mix('#405955','#7e9284',.234+.179*coin(j,X));
      m.stem(p,a,.049,.051,snow?'#c0c8c4':seam,M.metal,4);
      m.stem(a,end,.043,.026,snow?'#bac4be':'#65756a',M.metal,4);
    }
    m.stem(fn(5,x0),fn(5,X),.07,.062,cedar,M.plank,5);
    const mid=g(0,.029,9.777);
    for(let j=0;j<5;j++)m.tri(fn(j,9.724,.746),fn(j+1,9.724,.746),mid,ink,M.plank);
    for(const side of [-1,1])beam(m,g,[1.346*side,.158,9.673],[.69*side,1.011,10.527],.088,oak);
    post(m,g,0,.141,17.1,1.856,.064,.033,ink,M.metal,6);
    m.tri(g(0,.166,18.955),g(0,.166,18.186),g(1.163,.253,18.535),'#b35035',M.cloth);
  }
  // 釉工的花窗取自风铃的六瓣支架。灶房则开窄百叶排烟，牧人屋用人字梁。
  function petals(m,s){
    const g=step(s.pt,s.bias,s.d+.292,s.top+s.rise*.381);
    const p=(j,r,y=0)=>g(cos(j*T/12)*r,y,sin(j*T/12)*r*K);
    const colors=['#586a8b','#ad6049','#558684','#b2844a','#546881','#ad6049'];
    for(let j=0;j<12;j++){
      const a=j-j%2;
      m.quad(p(j,.932),p(j,1.072),p(j+1,1.072),p(j+1,.932),ink,M.plank);
      m.tri(p(j,.96),p(j,0),p(j+1,.96),'#392f35',M.plank);
      m.tri(p(a+1,.897,.015),p(j===a?a+.233:a+1.767,.58,.015),p(a+1,.18,.015),
        j%2?colors[a/2]:mix(colors[a/2],oat,.28),M.flat);
      if(j%2===0)m.tri(p(a,.116,.02),p(a+1,.17,.02),p(a+2,.116,.02),oat,M.flat);
    }
    // 釉花中心嵌一片透白小玻璃，粗铅条在此收头，无横穿花心的镀金杆。
    for(let j=0;j<12;j++){
      m.quad(p(j,.144,.024),p(j+1,.144,.024),p(j+1,.109,.043),p(j,.109,.043),'#4c5858',M.metal);
      m.tri(p(j,.109,.043),p(j+1,.109,.043),p(j,.0,.053),j<6?'#adc2b8':'#8eaba4',M.flat);
    }
  }
  function vents(m,s){
    const f=step(s.pt,s.bias,s.d+.272,s.top+.274),k=s.id==='stone'?3:s.id==='glen'?1:2;
    const w=k===1?.461:k===3?.327:.421;
    for(let j=0;j<k;j++){
      const x=(j-(k-1)*.5)*(2*w+.19),z=k===3&&j!==1?2.39:3.253,trim=s.id==='sheaf'?cedar:s.accent;
      screen(m,f,x-w,0,0,x+w,z,ink,M.plank);
      m.tri(f(x-w,0,z-.02),f(x+w,0,z-.02),f(x,0,z+.74),ink,M.plank);
      for(const d of [-1,1])beam(m,f,[x+d*(w+.083),.11,z-.188],[x,.11,z+.873],.051,oak);
      for(let i=0;i<5;i++){
        const a=.169+i*(z-.273)/5,b=a+(z-.273)/6.3;
        m.quad(f(x-w+.062,.101,a),f(x-w+.062,.011,b),f(x+w-.062,.011,b),f(x+w-.062,.101,a),i===0?oak:trim,M.plank);
      }
    }
    const x=k*(w+.106);
    board(m,f,-x-.127,.03,-.121,x+.127,.25,.154,oak,M.plank,2);
  }
  // 立面的主体由静态网搭起，低矮帘穗和门牌不跨过人行净宽。
  function gable(m,s,snow){
    if(s.id==='quay')cabin(m,s,snow);
    else if(s.id==='glazier')petals(m,s);
    else if(['stone','glen','sheaf','woodside'].includes(s.id))vents(m,s);
    else return false;
    return true;
  }
  // 临街承重按用途分开。牧人檐下立两根粗柱，庭院以纤细拱架承接果藤，灶房用烧砖券承住短梁。
  function streetPosts(m,s,f){
    const {span,eave,level}=s.porch;
    if(s.id==='glen'||s.id==='courtyard'){
      const garden=s.id==='courtyard',r=garden?.061:.113;
      for(const a of [-1,1]){
        const x=(span-.095)*a;
        board(m,f,x-r,eave-.046-r,-.156,x+r,eave-.046+r,level+.014,garden?oak:ink,M.plank,1);
      }
    }
    if(s.id==='stone'){
      const n=9;
      const p=(j,k,d)=>{
        const angle=PI*j/n;
        return f((1.164+k*.363)*cos(angle),d,8.238+(.471+k*.517)*sin(angle));
      };
      for(let j=0;j<n;j++){
        const c=j===4?'#caa57a':j%3?'#9e674e':'#b88766';
        m.quad(p(j,0,.322),p(j+1,0,.322),p(j+1,1,.322),p(j,1,.322),c,M.rock);
        m.quad(p(j,0,.116),p(j+1,0,.116),p(j+1,0,.322),p(j,0,.322),'#82523e',M.rock);
      }
    }
  }
  function entry(m,s,snow){
    const f=step(s.pt,0,s.d,0),k=s.pk-7460,{w,lime,accent}=s;
    streetPosts(m,s,f);
    // 同色菱形灰泥从外往里收边，给墙脚暖反光。
    for(const side of [-1,1]){
      const x=side*(w-.15),a=side*1.348,y=.153,to=(w+1.181)*.505*side;
      const r=x>0?1:-1;
      screen(m,f,a,y,2.749,x,2.887,mix(umber,lime,.477),M.plaster);
      screen(m,f,a,.127,2.171,x,2.398,ash,M.rock);
      if(s.porch.arch){
        // 泉眼宅、引航员家和钟匠都以砌石拱抱住门洞，石楔逐枚放样。
        for(let j=0;j<5;j++){
          const n=coin(j+4*side,k),h=j*1.637+.02;
          board(m,f,a,.112,h,a+side*(.21+.179*n),.23+n*.041,h+1.587,mix(ash,'#c3ad8c',n*.576+.321),M.rock,1);
        }
        const p=(j,r,d)=>f(side*r*cos(j*PI/10),d,8.138+.976*r*sin(j*PI/10));
        for(let j=0;j<5;j++){
          const t=j+.011,l=j+.985;
          m.quad(p(t,1.111,.237),p(t,1.709,.247),p(l,1.709,.247),p(l,1.111,.237),
            mix('#a5947b','#c9b699',coin(j,k)),M.rock);
        }
      }
      const g=step(f,to,k===8?.083:.274,3.773,0);
      if(k===3||k===6||k===8||k===9){
        // 双扇遮阳板错开角度，侧窗与正窗有不同的进深。
        const dir=side;
        const panel=step(g,.563*dir,k===8?.069:-.122,0,dir*(.37+.273*coin(k,dir)));
        const h=3.894-s.frontCap;
        board(m,panel,0,-.056,.062,.533*dir,.037,h,accent);
        for(let j=0;j<3;j++)screen(m,panel,.022*dir,.042,.31+(h-.748)*.5*j,.521*dir,.47+(h-.748)*.5*j,oak,M.plank);
      }
      if(k!==4&&k!==6){
        const a=.699;
        board(m,g,-a,k===8?-.016:-.184,-.951,a,.446,-.31,side>0?umber:oak,M.plank,11);
        board(m,g,-a-.04,.116,-.42,a+.04,.499,-.23,cedar,M.plank,1);
        m.quad(g(-a,.036,-.248),g(a,.036,-.248),g(a,.49,-.248),g(-a,.49,-.248),snow?'#d1d6cd':'#514338',snow?M.snow:M.soil);
      }else{
        beam(m,f,[x,.171,3.154],[to+.346*r,.182,3.788],.088,oak);
      }
    }
    if(s.porch.awning){
      // 陶窑从宽窗板底下出棚，另外两户的帆布直接接墙。棚杆和檐口由同样的出挑尺寸定位。
      const {span:w,eave:stop,level,drop}=s.porch;
      const start=k===0?.871:.083,lip=level+.085;
      const p=(x,d,h)=>f(x,d,h+.096*(x*x/(w*w)));
      for(let j=0;j<9;j++){
        const x=-w+j*2*w/9,X=x+2*w/9;
        const c=j%2?mix(oat,'#fff0c2',.289):s.id==='sheaf'?'#aa7044':k===3?'#965d4d':'#527471';
        m.quad(p(x,start,lip+drop),p(X,start,lip+drop),p(X,stop,lip),p(x,stop,lip),snow?'#dfdcd1':c,snow?M.snow:M.cloth);
        m.quad(p(x,stop,lip),p(X,stop,lip),p(X,stop+.063,lip-.348),p(x,stop+.063,lip-.348),c,M.cloth);
        m.tri(p(x,stop+.063,lip-.348),p(X,stop+.063,lip-.348),p((x+X)*.5,stop+.081,lip-.571),c,M.cloth);
      }
      if(k===0)for(const a of [-1,1])beam(m,f,[a*w,start,10.281],[a*w,stop,level],.054,oak);
    }
  }
  // 叶片有弯曲的中肋和翻过来的亮边。局部坐标随外墙转向，不平贴在窗玻璃上。
  function sprig(m,p,a,w,dz,green,tilt=0,round=false,flat=false,cap=Infinity){
    const dx=cos(a)*w,dy=sin(a)*w;
    // 叶柄从茎节长出。向阳面先抬起再向外翻，落枝上的叶面先展开再垂下。
    // 用有圆肩的宽叶轮廓和细脉，薄片透明的侧面不参与遮光。中央脉和两翼共用同一条折线。
    const span=hypot(w,dz/K),widen=min(cap,span*((round?.554:.414)+.047*cos(a+3*tilt)));
    const cx=cos(a),cy=sin(a),low=mix('#3b5840',green,.574),high=mix(green,'#decc87',.179);
    const style=cos(a+3*dz)>.29?11:15;
    const row=t=>(round?[-1,0,1]:[-1,1]).map(side=>{
      const soften=sin(PI*t),rad=side*widen,phi=tilt*.527+.044*sin(a-.8);
      const height=t*dz+soften*(.178*abs(dz)+.289*span)+K*(rad*phi-abs(rad)*.146);
      const pos=add(p,dx*t-rad*cy,dy*t+rad*cx,height);
      const along=(dz+PI*cos(PI*t)*(.178*abs(dz)+.289*span))/K,lateral=phi-.246*side;
      const A=-cx*along+cy*lateral*w,B=-cy*along-cx*lateral*w,n=hypot(A,B,w);
      const rgb=mix(low,high,max(.024,min(1,.092+.639*t+.052*side+.156*soften)));
      return {pos,n:[A/n,B/n,w/n],rgb,key:[side,t,.046*t*t]};
    });
    const leaf=(a,b,c)=>m.triN(a.pos,b.pos,c.pos,a.n,b.n,c.n,a.rgb,b.rgb,c.rgb,M.leaf)
      .crownUV(style,a.key,b.key,c.key);
    let left=row(0);
    for(const t of (flat?[1]:[.528,1])){
      const right=row(t);
      for(let i=0;i+1<left.length;i++){
        leaf(left[i],right[i],left[i+1]);leaf(right[i],right[i+1],left[i+1]);
      }
      left=right;
    }
  }
  function blossom(m,p,r,a,hue,toward=null){
    const core=p;
    const v=(j,off,ring=1)=>{
      const q=a+T*j/5;
      const lift=toward==null?.627*sin(q+a):-1.896*cos(q-toward);
      return add(p,r*cos(q)*ring,r*sin(q)*ring,r*(lift*ring+off));
    };
    // 花瓣由心部往外舒展，顶缘轻卷，萼片和花心不再像尖钉。风中看得见前后两面颜色的差别。
    const light=mix(hue,'#ffebc9',.287),warm=mix(hue,'#da9c62',.169),red=mix(hue,'#864937',.161);
    for(let j=0;j<5;j++){
      const span=.861+.186*coin(j,a);
      const A=v(j-.448,.084,.38),B=v(j-.361,.306,.943*span),C=v(j-.18,.298,1.078*span);
      const D=v(j+.283,.334,1.033*span),E=v(j+.42,.255,.714*span),F=v(j+.427,.077,.44);
      m.tri(core,A,B,red,M.leaf);
      m.tri(core,B,C,hue,M.leaf);m.tri(core,C,D,j%2?hue:light,M.leaf);
      m.tri(core,D,E,light,M.leaf);m.tri(core,E,F,warm,M.leaf);
      m.tri(v(j,.183,.239),v(j+1,.183,.239),add(core,0,0,r*.259),j%2?'#f3c675':'#bc8243',M.flat);
    }
  }
  function spill(m,p,a,s,seed,count,winter,petal=null,round=false){
    const R=k=>coin(k+7.345,seed),theta=R(42)*2.03;
    let root=p;
    for(let j=0;j<count;j++){
      const t=j/count,dx=(.061+.033*sin(theta+j*1.53))*s,dy=.128*cos(j*1.03+theta)*s;
      const q=add(root,dx*cos(a)-dy*sin(a),dx*sin(a)+dy*cos(a),s*(-.201-.213*t));
      m.stem(root,q,.013*s,.012*s,oak,M.bark,3);
      const c=mix(pine,winter?'#8c9472':pale,.119+.673*R(j+345));
      const w=(.173+.265*R(44+j))*(1-.44*t)*s;
      for(const side of [-1,1])sprig(m,q,a+side*(.881+.407*R(j)),w,s*(.041-.517*R(j+2)),c,.258*side,round);
      if(!winter&&petal&&j%4===1)blossom(m,q,s*.134,j*1.69,petal,a+.29*sin(j));
      root=q;
    }
  }
  // 贴近门前才画镶口、卡榫、枝叶和绒线。它们都依附于主屋架，不压低通道。
  function homestead(m,s,f,season){
    const {span,eave,level}=s.porch,autumn=season==='autumn';
    if(s.id==='courtyard'||s.id==='glen'){
      for(const side of [-1,1]){
        const x=side*(span-.095),v=eave-.046,d=s.id==='courtyard'?.106:.187;
        board(m,f,x-d,v-d,-.093,x+d,v+d,.678,ash,M.rock,7);
        board(m,f,x-d-.016,v-d,.594,x+d+.016,v+d,.787,stone,M.rock,3);
        board(m,f,x-d,v-d,level-.458,x+d,v+d,level-.155,umber,M.plank);
        beam(m,f,[x,v,level-1.789],[x-side*.495,v,level-.053],.082,oak);
        beam(m,f,[x,v-d-.043,level-.315],[x,v+d+.043,level-.315],.052,iron,M.metal,6);
      }
    }
    if(s.id==='courtyard'){
      // 果藤从窗下石槽攀至檐前。早春花蕾、夏季幼果和秋季裂开的暗红果皮分别出现。
      const ripe=autumn?'#a64c35':'#9d754c',bare=season==='winter';
      for(const side of [-1,1]){
        const root=side*(span+.205),n=13;
        const twig=j=>{
          const a=j/n,k=min(1,a*2.67),r=max(0,a-.471);
          return f(root-side*(.317*k+1.74*r)+.078*sin(3.175*j),.581+(eave-.396)*k+.04*cos(j),
            min(level+.22,3.492+10.475*a)+.149*sin(j*1.414));
        };
        for(let j=0;j<n;j++){
          const p=twig(j),q=twig(j+1);
          m.stem(p,q,.018+.021*(1-j/n),.022,umber,M.bark,4);
          if(bare||j<2)continue;
          const seed=coin(j,side+4),a=s.yaw+2.144*j;
          sprig(m,p,a,.197+.124*seed,.085-.334*seed,mix(pine,autumn?'#b47c47':pale,seed*.812));
          sprig(m,p,a+2.78,.258,.137,mix(moss,bay,.692*seed));
          if(j%4!==2)continue;
          if(season==='spring')blossom(m,p,.128,a,'#bc5a3e');
          else{
            const r=(autumn?.104:.081)*(.931+.346*seed);
            const b=add(p,.014,.017,-r*2.21);
            m.ball(...b,r,r*2.716,ripe,M.flat,4,6);
            m.stem(add(b,0,0,-r*2.336),add(b,0,0,-r*3.082),r*.267,r*.447,'#784236',M.bark,5);
          }
        }
      }
    }else if(s.id==='glen'){
      // 晾毛的小横杆只在背风一侧，羊毛从长短不同的搭点垂下。
      const side=-s.flip,x=(s.w+1.18)*.505*side,y=.442,h=3.433;
      for(const a of [-1,1])beam(m,f,[x+a*.539,.096,h+.052],[x+a*.539,y+.064,h+.052],.061,iron,M.metal);
      beam(m,f,[x-.659,y,h],[x+.659,y,h],.069,cedar);
      for(let j=0;j<4;j++){
        const u=x+(j-1.517)*.278,k=coin(j,7),c=['#ad9579','#d3c5aa','#9c7766','#d2b892'][j];
        const ring=t=>f(u+.072*cos(t),y+.193*cos(t),h-.498-.152*k+(.828+.152*k)*sin(t));
        for(let n=0;n<8;n++)m.stem(ring(T*n/8),ring(T*(n+1)/8),.049,.049,c,M.cloth,5);
        board(m,f,u-.127,y-.231,h-.621,u+.119,y+.228,h-.421,j%2?bay:'#885b4b',M.cloth,1);
      }
    }else if(s.id==='woodside'){
      for(const a of [-1,1]){
        const x=(s.w+1.181)*.505*a;
        board(m,f,x-.671,.081,3.721,x+.689,.481,3.909,umber,M.plank,3);
        board(m,f,x-.693,.066,.946,x+.677,.324,1.117,oak,M.plank,3);
        for(const k of [-1,1]){
          const u=x+k*.474;
          board(m,f,u-.069,.068,.674,u+.069,.302,.961,ink,M.plank,1);
          board(m,f,u-.038,.269,1.019,u+.038,.337,2.519,oak,M.plank,3);
        }
        for(const k of [-1,1])beam(m,f,[x+.489*k,.083,2.689],[x+.489*k,.426,3.825],.078,oak);
        for(let j=0;j<5;j++){
          const z=1.257+j*.273,c=j%2?umber:oak;
          beam(m,f,[x-.567,.194,z],[x+.594,.194,z],.068,c);
          m.stem(f(x+.594,.194,z),f(x+.604,.194,z),.064,.064,light,M.plank,6);
        }
      }
    }
  }
  function herbarium(m,s,season){
    const f=step(s.pt,0,s.d),winter=season==='winter',autumn=season==='autumn';
    homestead(m,s,f,season);
    const i=s.pk-7460,R=k=>coin(k+7.611,i+52),color=['#c97c68','#a6a2c0','#d5a355','#b35643','#efe4c2','#aeb6be','#e4dbca','#d9aa65','#d4e4e6','#bd6a50'][i];
    const a=atan2(s.dy,s.dx);
    for(const side of [-1,1]){
      const c=(s.w+1.181)*.505*side;
      if(i!==4&&i!==6){
        // 靠进墙边的短托板咬住窗槽底面，托板下端与灰泥相交。压在墙内和槽内的面省略。
        for(const k of [-1,1]){
          const t=c+k*.448,b=i===8?.427:.621;
          const q=d=>[f(t+d,.067,2.354),f(t+d,.067,2.854),f(t+d,b,2.854)];
          const l=q(-.057),r=q(.057),rust=mix(ash,oak,.376+.384*R(k+114));
          m.tri(...l,rust,M.plank);m.tri(r[2],r[1],r[0],rust,M.plank);
          m.quad(l[2],r[2],r[0],l[0],umber,M.plank);
        }
        for(let j=0;j<7;j++){
          const x=c-.559+j*.188,root=f(x,(i===8?.347:.537)+.134*R(99+j),3.514),sz=(.834+.339*R(j))* (winter?.77:1);
          if(j===0||j===6||j===4&&i%2===0){
            spill(m,root,a+.143*side,sz*.863,i+j,3+floor(4*R(j)),winter,color,true);
            continue;
          }
          // 叶丛沿粗茎错位交替，花梗向窗外探出。花片朝向街巷，檐下也看得见向光的一面。
          const seed=R(j*3+1)*6+side*.537,shoot=.961+.539*R(j*3+17);
          const reach=(.073+.081*sin(seed))*sz,swing=.073*cos(seed)*sz;
          const stem=t=>add(root,t*(reach*cos(a)-swing*sin(a)),t*(reach*sin(a)+swing*cos(a)),t*shoot*sz);
          const green=mix(pine,autumn?'#c18045':winter?'#94a59b':pale,.13+R(j+9)*.72);
          const p=stem(winter?.659:1);
          m.stem(root,p,.019,.009,pine,M.bark,4);
          for(let k=0;k<5;k++){
            const t=.062+.143*k,b=a+(k%2?1:-1)*(.833+.718*sin(k+seed));
            const w=(.311-.019*k+.063*sin(seed*2-k))*sz;
            sprig(m,stem(t),b,w,(-.072+.081*k+.125*sin(seed+k))*sz,
              mix(green,k>2?pale:moss,.181+.121*cos(seed+k)),sin(k+seed)*.44,true);
          }
          if(!winter){
            blossom(m,p,(.125+.056*R(j))*sz,seed,color,a+.591*sin(seed));
            if(season==='spring')blossom(m,stem(.801),.112,seed+2,oat,a+.926);
          }
        }
      }else{
        // 牧户和樵夫家的窗下是用篾绳束住的枝叶，避开上楼的屋内视角。
        const g=step(f,c,.307);
        for(let j=0;j<3;j++){
          const h=3.455-.143*j,x=(j-1)*.377,p=g(x,.011,h);
          beam(m,g,[x,.011,h],[x-.029,-.023,3.778],.016,light,M.bark,4);
          beam(m,g,[x,.011,h+.043],[x,.011,h-.044],.037,cedar,M.bark,5);
          for(let k=0;k<5;k++)sprig(m,p,a+sin(k+j)*1.217,.178,-.653+.115*k,mix(pine,oat,.093+.121*k),0,true);
        }
      }
      // 一侧攀在屋角的蔓藤，与木撑固定在一起。
      const trail=side===s.flip||s.id==='courtyard';
      if(trail){
        const x=side*(s.w-.138),h=s.top-.584;
        for(let j=0;j<3;j++){
          const d=.137*j,from=f(x-side*d,.215,h-.224*j);
          spill(m,from,a-side*(.093+.1*j),.921+j*.133,127+j*i,6+floor(9*R(j)),winter,j===1?color:null,true);
          for(let k=0;k<4;k++)sprig(m,from,a+sin(2.01*k+j)*1.63,.317+.243*R(k+j),.524*R(k-j),moss,0,true);
        }
      }
      // 下层木格在进门时离人最近。木工和海边采用宽方格，彩窗以铅条包住交错的色片。
      const g=step(f,c,.051,3.945);
      if(i===1||i===2||i===5){
        for(let j=0;j<2;j++){
          const y=.011+j*.011,r=i===1?.016:.022;
          for(const a of [-1,1])beam(m,g,[a*.449,y,.219+j*1.127],[-a*.449,y,1.353+j*1.127],r,i===1?iron:oak,i===1?M.metal:M.plank,4);
        }
        if(i===1)for(const a of [-1,1])for(const v of [0,1]){
          const z=.222+v*1.134,y=.005;
          m.tri(g(a*.399,y,z),g(0,y,z+.559),g(a*.399,y,z+1.116),v?cedar:s.accent,M.glass);
        }
      }else if(!s.frontCap||i===0){
        screen(m,g,-.499,.013,1.159,.499,1.241,oak,M.plank);
      }else if(i===6||i===3){
        for(const a of [-1,1])beam(m,g,[a*.461,.019,.049],[0,.019,.864],.017,s.accent);
      }
    }
    // 街角回头也要看得见前面一户，风灯紧贴檐梁，短链和灯笼在同一根轴线上。
    if(s.entryLamp){
      const [x,y,z,n]=s.entryLamp,r=.169,shade=i%2?'#c78c54':'#c19360';
      board(m,f,x-.112,.076,z+.637,x+.116,y+.082,z+.772,ink,M.metal);
      beam(m,f,[x,y,z+.551],[x,y,z+.734],.025,iron,M.metal,5);
      post(m,f,x,y,z-.592,.242,.097,r,iron,M.metal,n);
      post(m,f,x,y,z-.35,.742,r*.95,r*.87,shade,M.plaster,n);
      post(m,f,x,y,z+.365,.267,r*1.238,.06,iron,M.metal,n);
      for(let j=0;j<n;j++){
        const a=T*j/n,p=x+cos(a)*r,q=y+sin(a)*r;
        beam(m,f,[p,q,z-.357],[p,q,z+.385],.016,ink,M.metal,4);
      }
    }
    if(i===0){
      const g=step(f,1.136,.476,10.553);
      for(let j=0;j<3;j++){
        const x=(j-1)*.522,h=.841+.431*R(144+j),hue=mix('#894636','#c48754',R(j));
        post(m,g,x,0,0,h*.367,.161,.218,hue,M.plaster,9);
        post(m,g,x,0,h*.367,h*.55,.218,.141,hue,M.plaster,9);
        post(m,g,x,0,h*.916,.077,.163,.151,cedar,M.plaster,9);
      }
    }
    if(i===2){
      const g=step(f,s.bias,.664,s.top+s.rise*.367);
      beam(m,g,[0,-.581,1.488],[0,.136,1.488],.063,oak);
      beam(m,g,[0,0,1.45],[0,0,.69],.021,ink,M.metal);
      // 窗口的小钟铸成翻边，钟腹与悬舌能从檐底看清。
      const bell=[[-.548,.392],[-.457,.426],[-.389,.403],[-.179,.317],[.637,.239],[.794,.135]],
        finish=['#85745b','#927f60','#595c52','#56756b','#676658'];
      for(let j=1;j<bell.length;j++){
        const [h,r]=bell[j-1],[z,R]=bell[j];
        post(m,g,0,0,h,z-h,r,R,finish[j-1],M.metal,9,false);
      }
      post(m,g,0,0,-.548,.072,.392,.329,ink,M.metal,9,false);
      post(m,g,0,0,-.477,1.241,.329,.061,'#423932',M.metal,9,false);
      post(m,g,0,0,-.892,.27,.052,.116,'#706250',M.metal,7);
      post(m,g,0,0,-.623,1.416,.047,.079,ink,M.metal,6,false);
    }
  }
  function curtain(m,season){
    const winter=season==='winter',hue=season==='spring'?'#efaa99':season==='autumn'?'#b44f2c':'#d1897a';
    for(const [i,c]of [40.813,42.712,44.689,46.66,49.768,51.135,54.998,57.312].entries()){
      for(let j=0;j<5;j++){
        const x=c+(j-2)*.186,k=5*i+j,u=coin(k,2.3),n=coin(i,193);
        const p=pier(x,1,.142),a=PI/2+.33*sin(9*k);
        const green=winter?'#85988d':mix('#39624a','#939f57',.217+.473*u);
        for(let q=0;q<5;q++)sprig(m,p,a+sin(1.38*q+i)*1.919,.27+.267*coin(q,k),.261+coin(q,k)*1.253,green,.253);
        spill(m,p,a,.86+n*.437,k,3+floor(11*u),winter,j%2===0?hue:null);
        if(!winter&&j%3!==1){
          const top=add(p,.117*u,.187*n,.61+.978*u);
          m.stem(p,top,.016,.011,pine,M.bark,4);
          blossom(m,top,.148+.078*n,k,hue);
        }
      }
    }
    for(let j=0;j<28;j++){
      const x=40.826+j*.622,h=.548+.091*coin(j,168);
      const p=pier(x,h,.111),d=.138+.304*coin(j,269),start=add(p,.25,-.12,0);
      // 海藻着生在面海的湿缝上，最下缘不及游道。
      m.tri(start,add(p,d,.061,-.267),add(p,-.413,.013,-.078),moss,M.moss);
    }
  }
  // 藤壶长在潮位间，青口和短裙带菜靠近扶壁背流侧。以石面的真实三角形定位。
  function intertidal(m,a,b,l,r,j){
    const d=(u,v)=>a.map((x,i)=>x*(1-max(u,v))+(v>=u?l[i]:b[i])*abs(u-v)+r[i]*min(u,v));
    for(let i=0;i<6;i++){
      const n=coin(i,j+713),seed=i*11.77+j+31;
      const p=d(.14+.727*n,.128+.648*coin(i,j+923.26));
      if(p[2]<-5.84||p[2]>1.62)continue;
      if(i%3===0){
        const R=.079+.031*n;
        for(let k=0;k<3;k++){
          const q=add(p,R*k*.779,.025,R*sin(k*4.04)*2.57),w=R*(.58+.374*coin(k,seed));
          const anchor=(o,t,r)=>add(q,r*w*cos(T*o/6),w*t,r*w*K*sin(T*o/6));
          for(let f=0;f<6;f++){
            const shell=mix('#807561','#c9b891',coin(f+seed,k+.112));
            m.quad(anchor(f,-.661,1.16),anchor(f+1,-.661,1.16),anchor(f+1,.696,.714),anchor(f,.696,.714),shell,M.rock);
            m.tri(anchor(f,.69,.701),anchor(f+1,.69,.701),anchor(f,.479,0),'#374440',M.plaster);
          }
        }
      }else if(i%3===1){
        const q=add(p,0,.029,.021),w=.057+.043*n;
        for(let k=0;k<4;k++){
          const a=k*T*.25-.6,du=sin(a),dv=cos(a);
          const at=(u,v,z)=>add(q,w*(du*u+dv*v),w*z,w*K*(dv*u-du*v));
          const base=at(-.221,0,-.437),tip=at(2.342,0,.46),lip=at(1.579,.013,1.029);
          for(const side of [-1,1]){
            const edge=at(1.51,.651*side,.366);
            m.tri(base,edge,lip,'#253947',M.plaster);
            m.tri(edge,tip,lip,k%2?'#4b5a66':'#627071',M.plaster);
            m.tri(base,edge,at(1.476,.539*side,.635),'#987554',M.plaster);
          }
        }
      }else if(p[2]<-.8){
        for(let k=0;k<5;k++){
          const fade=coin(seed,k),h=.773+1.137*fade,tint=k%4?'#668049':'#987451';
          const at=(t,side)=>{
            const drift=fade-.5,u=side*(.041+.058*abs(sin(t*3.34))),v=t*t*.318-.087*sin(t*8.17+k);
            return add(p,(drift*.608*t+u)*h,v+.116*t,h*t+.089*side*sin(t*5.43));
          };
          for(let n=0;n<4;n++){
            const a=n*.25,b=(n+1)*.25;
            m.quad(at(a,-1),at(a,1),at(b,1),at(b,-1),mix('#2c4c40',tint,b*.894),M.leaf);
          }
        }
      }
    }
  }
  function shells(m){
    let x=section[0],k=0;
    while(x<section[3]-.01){
      const n=coin(k,3.41),run=1.035+.719*coin(k,17);
      const end=x+run>=section[3]-.614?section[3]:x+run,c=n*.148+.01;
      const a=pier(x+.013,.004,c),b=pier(end-.012,.004,c);
      const l=pier(x+.017,.1533,c+.013),r=pier(end-.018,.1533,c);
      intertidal(m,a,b,l,r,k);
      intertidal(m,a,b,ashlar(a,.31,.143),ashlar(b,.31,.143),k+31);
      x=end;k++;
    }
    for(const [j,x]of [40.399,43.738,47.822,52.941,57.745].entries()){
      const toe=(t,a)=>pier(x+a*(.327+.31*(1-t)),t,.213+.454*(1-t));
      intertidal(m,toe(-.118,-1),toe(-.118,1),toe(.16,-1),toe(.16,1),169+j);
    }
  }
  function close(m,o){
    const player=o.player||o.viewer;
    if(!player||!P.g3.detail||!Number.isFinite(player.u))return;
    const {u,v}=player,season=o.snow||o.snowy?'winter':o.season??P.season?.()??'summer';
    for(let i=0;i<banks.length;i++){
      const [x,y]=banks[i];
      if((u-x)**2+(v-y)**2<22.92**2&&bedPoints(i).length)P.g3.detail(m,'rush-'+season+i,q=>herbBeds(q,i,season,true));
    }
    if((u-24)**2+(v-49.593)**2<19**2)P.g3.detail(m,'sea-pinks-'+season,q=>seaCliff(q,season,true));
    if((u-48.4)**2+(v-9.12)**2>=30**2&&v>1)P.g3.detail(m,'tide-distant-'+season,q=>tracery(q,season));
    if(v>=6&&(max(0,abs(u-49)-7))**2+(v-10)**2<11.8**2&&player.z<8.7)P.g3.detail(m,'mussel-beds',shells);
    if((u-48.4)**2+(v-9.12)**2<30**2&&v>1)P.g3.detail(m,'quay-garden-'+season,q=>curtain(q,season));
    for(const [i,p]of pines.entries()){
      if((u-p[0])**2+(v-p[1])**2>29**2)continue;
      P.g3.detail(m,'needle-'+i+'-'+season,q=>cypress(q,p,i,season==='winter',true),P.DEST.PK.tree+20+i);
    }
    for(const s of Q.homes){
      const d=(s.cx-u)**2+(s.cy-v)**2;
      if(d>21.3**2)continue;
      const [x,y]=s.local(u,v);
      if(y<s.d-.317||abs(x)>s.w+3+.898*(y-s.d))continue;
      P.g3.detail(m,'facade-'+s.id+'-'+season,q=>herbarium(q,s,season));
      if(s.entryLamp&&P.TOWNLIFE?.heated?.(s)!==false){
        const phase=P.env?.get?.()?.time?.light??(o.phase==='night'?0:1);
        if(phase<.482){
          const f=step(s.pt,0,s.d),heat=.851+.122*sin((o.t||0)*3.862+s.pk);
          const [x,y,z,n]=s.entryLamp;
          post(m,f,x,y,z-.339,.711,.164,.157,mix('#ba713f','#ffcc72',heat),M.glow,n);
        }
      }
    }
  }
  P.SEAWALL={landmark,branches,pines,gable,entry,close,sprig,blossom};
  (P.geometryModules||={}).tideGardens=tideGardens;
})();
