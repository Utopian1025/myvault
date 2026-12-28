// 厨房抽架和随手器物。只在实际料理时提交，桌面、远景和选择菜谱时没有额外模型。
(function(){
  'use strict';
  const P=window.PP,M=P.g3.MAT,K=2.83/1.155;
  const {sin,cos,PI,hypot,max,min}=Math,tau=2*PI;
  const add=(p,v,n=1)=>[p[0]+v[0]*n,p[1]+v[1]*n,p[2]+v[2]*n];
  const sub=(p,q)=>[p[0]-q[0],p[1]-q[1],p[2]-q[2]];
  const unit=v=>{const d=hypot(...v)||1;return [v[0]/d,v[1]/d,v[2]/d];};
  const cross=(p,v)=>[p[1]*v[2]-p[2]*v[1],p[2]*v[0]-p[0]*v[2],p[0]*v[1]-p[1]*v[0]];
  const mix=(p,q,k)=>add(p,sub(q,p),k);
  const clamp=x=>min(1,max(0,x));
  const ease=(a,b,x)=>{const k=clamp((x-a)/(b-a));return k*k*(3-2*k);};
  const unitX=[1,0,0],unitY=[0,1,0],up=[0,0,1];
  const copper='#c78050',brass='#e2b573',iron='#433f47',wood='#8d5231',edge='#dca363',
    glaze='#974d3c',base='#623e38',clay='#e6ba81',cream='#f3d6a3',blue='#485969';
  const rings=new Map();
  function circle(n){
    if(!rings.has(n))rings.set(n,Array.from({length:n},(_,i)=>[cos(i*tau/n),sin(i*tau/n)]));
    return rings.get(n);
  }
  function tools(m,t){
    const {at,face}=t.local,co=cos(face),si=sin(face);
    const move=t.move;
    const vec=([x,y,z])=>[co*x-si*y,si*x+co*y,z];
    const point=([x,y,z])=>[at[0]+(co*(x+move)-si*y)/K,at[1]+(si*(x+move)+co*y)/K,at[2]+t.liftRack+z];
    const tri=(a,b,c,col,mat)=>m.tri(point(a),point(b),point(c),col,mat);
    const quad=(a,b,c,d,col,mat)=>m.quad(point(a),point(b),point(c),point(d),col,mat);
    const ball=(q,r,z,col,mat=M.flat,n=7)=>m.ball(...point(q),r/K,z,col,mat,3,n);
    const disc=(q,r,z,col,mat=M.flat,n=16)=>{
      const [x,y,h]=point(q);
      m.cyl(x,y,h-z,h,r/K,r/K,col,mat,n);
    };
    // 岛面坐标的水平一格比垂直一格长。先在等比空间绕轴旋转，再转换到世界坐标。
    function rod(a,b,r,color,mat=M.metal,d=r,n=7){
      const v=sub(b,a),length=hypot(...v);
      if(length<.000001)return;
      const axis=unit(v),side=unit(cross(axis,Math.abs(axis[2])<.96?up:unitX));
      shell(a,[[r,0],[d,length,color,mat]],n,axis,side);
    }
    // 沿器皿剖面旋转，每层共享圆周顶点和切面法线。空心内壁单独受光。
    function shell(o,profile,n=20,Z=up,X=unitX){
      const Y=cross(Z,X),axes=circle(n).map(([a,b])=>add([X[0]*a,X[1]*a,X[2]*a],Y,b));
      let low;
      for(let i=0;i<profile.length;i++){
        const [r,h,col,mat=M.flat]=profile[i],center=add(o,Z,h);
        const high=r?axes.map(a=>point(add(center,a,r))):axes.map(()=>point(center));
        if(i){
          const dr=profile[i-1][0]-r,dh=h-profile[i-1][1];
          const normal=axes.map(a=>vec(unit(add([Z[0]*dr,Z[1]*dr,Z[2]*dr],a,dh))));
          for(let j=0;j<n;j++){
            const k=(j+1)%n;
            if(profile[i-1][0])m.triN(low[j],low[k],high[k],normal[j],normal[k],normal[k],col,col,col,mat);
            if(r)m.triN(low[j],high[k],high[j],normal[j],normal[k],normal[j],col,col,col,mat);
          }
        }
        low=high;
      }
    }
    function board(x0,x1,y0,y1,z,h,col,top){
      const bevel=min(.092,(x1-x0)/4,(y1-y0)/4);
      const rim=[[x0+bevel,y0],[x1-bevel,y0],[x1,y0+bevel],[x1,y1-bevel],
        [x1-bevel,y1],[x0+bevel,y1],[x0,y1-bevel],[x0,y0+bevel]];
      const a=rim.map(q=>q.concat(z)),b=rim.map(q=>q.concat(z+h));
      for(let i=0;i<8;i++){
        const j=(i+1)%8;
        quad(a[i],a[j],b[j],b[i],col,M.plank);
        if(i>0&&i<7){
          tri(b[0],b[i],b[j],top,M.plank);
          tri(a[0],a[j],a[i],col,M.plank);
        }
      }
    }
    const handle=(q,axis)=>{
      const pos=d=>add(q,axis,d);
      rod(pos(-.248),pos(.248),.062,wood,M.plank,.062,10);
      for(const sign of [-1,1]){
        rod(pos(sign*.215),pos(sign*.262),.074,brass,M.metal,.067,9);
        ball(pos(sign*.251),.061,.062,base,M.plank);
      }
    };
    // 饮食造型的顶点法线和色层都在等比的台面坐标系内完成。
    const faceN=(a,b,c,mat=M.flat)=>m.triN(a.p,b.p,c.p,a.n,b.n,c.n,a.c,b.c,c.c,mat);
    const vtx=(p,n,c)=>({p:point(p),n:vec(n),c});
    return {shell,tri,quad,disc,rod,ball,board,handle,move,faceN,vtx};
  }
  function rack(g,h){
    const t=h.tools,s=t.scale,center=2.024*s,z=3.425*s-.655;
    const back=center+(2.868-2.403)*K-g.move,near=center-.822;
    // 炉门两旁倒角的实际前沿。收回时销座和轴心固定，内轨缩进套管。
    for(const side of [-1,1]){
      const y=side*.658,b=((side<0?-2.36:-.4)+1.401)*K;
      const wall=back+((side<0?2.990:2.986)-2.868)*K;
      const depth=min(2.668,z-.131)-t.liftRack;
      const socket=h=>{
        const front=[],rear=[];
        for(const [u,v] of [[-.055,-.084],[.055,-.084],[.055,.084],[-.055,.084]]){
          front.push([back,b+u,h+v]);
          rear.push([wall+side*u,b+u,h+v]);
        }
        for(let i=0;i<4;i++){
          const j=(i+1)%4;
          g.quad(front[i],front[j],rear[j],rear[i],i===2?brass:iron,M.metal);
        }
        g.quad(front[3],front[2],front[1],front[0],iron,M.metal);
        g.ball([back,b,h],.083,.083,brass,M.metal);
        return [back,b,h];
      };
      const base=socket(depth),tip=[near,y,z-.107],axis=unit(sub(tip,base));
      g.rod(base,tip,.057,iron,M.metal,.052);
      g.rod(base,add(base,axis,.635),.078,blue,M.metal,.078);
      g.rod(add(base,axis,.562),add(base,axis,.647),.085,copper,M.metal,.082);
      g.rod(socket(depth-.803),[center-.445,y,z-.121],.06,iron);
      g.ball([near+.024,y,z-.097],.089,.089,copper,M.metal);
    }
    const end=center+.84;
    g.board(near,end,-1.816,1.84,z-.084,.084,base,'#bb8656');
    g.board(near+.096,end-.071,-1.745,-.791,z,.054,wood,'#e2bd86');
    for(const y of [-1.65,-.611,.611,1.737]){
      g.rod([near+.096,y,z+.01],[end-.081,y,z+.01],.014,base,M.plank);
      g.ball([near+.069,y,z+.008],.039,.016,brass,M.metal);
    }
    // 两座叉形托架沿木匙落定后的斜轴分布，矮端托住匙头，抬高的握柄为爪子留出余量。
    const {cradle,far}=t.local,axis=unit(sub(far,cradle)),across=unit(cross(axis,up));
    for(const along of [.555,1.034]){
      const saddle=add(add(cradle,axis,along*s),up,-.086);
      const foot=[saddle[0],saddle[1],z+.017];
      g.rod(foot,saddle,.055,blue);
      g.rod(foot,add(foot,up,.052),.088,brass);
      const a=add(saddle,across,-.116),b=add(saddle,across,.116);
      g.rod(a,b,.043,brass);
      for(const p of [a,b])g.rod(p,add(p,up,.086),.027,copper);
    }
    const burner=[center,0,z];
    g.shell(burner,[[.563,0],[.611,.035,iron,M.metal],[.608,.091,blue,M.metal],
      [.584,.104,copper,M.metal],[.554,.125,iron],[0,.125,h.recipe.hot?'#422e31':'#937453']],20);
    for(let i=0;i<8;i++){
      const a=tau*i/8,pos=(d,y)=>[center+d*cos(a),d*sin(a),z+y];
      g.rod(pos(.394,.124),pos(.574,.124),.034,iron);
    }
    g.disc(add(t.local.pad,up,-.103),.292,.221,blue,M.flat,14);
  }
  function fire(g,h){
    const t=h.tools;
    if(t.heat<=.015)return;
    for(let i=0;i<8;i++){
      const a=tau*i/8,v=sin(h.t*10+2.156*i);
      const p=[2.024*t.scale+.538*cos(a),.538*sin(a),3.425*t.scale-.527+.024*v*t.heat];
      g.ball(p,.038+.027*t.heat,(.078+.038*v)*t.heat,'#ed8f44',M.glow,5);
    }
  }
  function hearthLid(g,h){
    // 陶烘盖有自己的铰链和炉架支点。开盖、端锅时，旋转轴仍留在后梁上。
    const t=h.tools,s=t.scale,theta=1.467*(1-t.cover);
    const X=[cos(theta),0,-sin(theta)],Z=[sin(theta),0,cos(theta)];
    const pivot=[2.024*s+.707,0,3.425*s+.004],o=add(pivot,X,-.707);
    const px=(x,y,z)=>add(add(add(o,X,x),unitY,y),Z,z);
    for(const side of [-1,1]){
      const A=add(pivot,unitY,side*.239);
      g.rod(add(A,up,-.592),A,.051,iron,M.metal,.049,6);
      g.rod(add(A,up,-.49),add(A,up,-.573),.071,brass,M.metal,.066,7);
      g.rod(px(.588,.136*side,.066),add(pivot,unitY,.136*side),.046,copper);
    }
    g.rod(add(pivot,unitY,-.293),add(pivot,unitY,.293),.062,brass,M.metal,.062,10);
    g.shell(o,[[0,.389],[.224,.361,'#8a4935'],[.39,.286,'#aa563b'],[.533,.159,'#bd6c45'],
      [.589,.033,'#d58b4d'],[.61,.0,'#fccc85'],[.668,.0,brass,M.metal],[.675,.044,iron],
      [.676,.068,copper,M.metal],[.646,.081,edge],[.604,.175,'#38595b'],[.523,.256,'#497278'],
      [.418,.326,'#5e8180'],[.394,.338,brass],[.367,.351,'#2b4952'],[.192,.422,'#426167'],
      [0,.447,'#709490']],22,Z,X);
    for(let i=0;i<12;i++){
      const a=tau*i/12,mark=(d,b,z)=>px(d*cos(b),d*sin(b),z);
      g.quad(mark(.56,a-.107,.229),mark(.495,a,.28),mark(.56,a+.107,.229),mark(.604,a,.174),clay);
    }
    for(const dy of [-.126,.126]){
      g.rod(px(0,dy,.402),px(0,dy,.547),.036,copper,M.metal,.027);
      g.rod(px(0,dy,.414),px(0,dy,.452),.062,brass,M.metal,.061);
    }
    g.rod(px(0,-.174,.55),px(0,.174,.55),.055,wood,M.plank,.055,10);
    for(const dy of [-.174,.174])g.ball(px(0,dy,.55),.052,.052,brass,M.metal,5);
  }
  function pot(g,h){
    const {rim,leftEar,rightEar}=h.tools.local;
    const metal=M.metal;
    g.shell(rim,[[0,-.497],[.419,-.497,base],[.449,-.468,glaze],[.485,-.412,copper],
      [.582,-.362,base],[.638,-.221,glaze],[.645,-.139,'#ad6047'],[.634,-.116,clay],
      [.631,-.071,base],[.657,-.042,'#d28a53',metal],[.648,-.009,brass,metal],[.61,0,cream],
      [.583,-.051,'#bc7752'],[.566,-.24,'#d69e68'],[.532,-.306,clay],[.436,-.397,'#c28453'],
      [0,-.407,'#9f5839']],26);
    for(const [side,ear] of [[-1,leftEar],[1,rightEar]]){
      const stud=add(rim,[-.382,.491*side,-.203]);
      const neck=add(ear,[0,-.244*side,0]);
      g.rod(stud,neck,.069,copper,metal,.048);
      g.ball(stud,.098,.074,brass,metal);
      g.handle(ear,unitY);
    }
    for(let i=0;i<12;i++){
      const a=tau*i/12,tip=(da,z)=>add(rim,[.646*cos(a+da),.646*sin(a+da),z]);
      g.quad(tip(-.084,-.193),tip(0,-.221),tip(.083,-.193),tip(0,-.151),clay);
    }
  }
  function saucer(g,h){
    const {dish,dishGrip,dishAxis,tipOver}=h.tools.local;
    const X=[.823711721,-.567,0],Z=[.567*sin(tipOver),.823711721*sin(tipOver),cos(tipOver)];
    g.shell(dish,[[0,-.104],[.239,-.104,blue],[.362,-.045,'#526c82'],[.378,-.017,cream],
      [.37,.007,'#ddd3ab'],[.346,.013,'#617d88'],[.308,-.048,cream],[0,-.068,'#e8c28f']],16,Z,X);
    g.rod(add(dish,dishAxis,.311),dishGrip,.044,brass);
    g.handle(dishGrip,dishAxis);
  }
  function spoon(g,h){
    const {grip,utensil,tip}=h.tools.local;
    g.rod(tip,add(grip,utensil,-.247),.04,wood,M.plank,.05);
    g.handle(grip,utensil);
    const Y=unit(cross(up,utensil)),U=unit(cross(utensil,Y));
    if(h.recipe.kind==='roast'||h.recipe.kind==='fry'){
      const p=(d,w)=>add(add(tip,utensil,d),Y,w);
      g.quad(p(-.192,-.171),p(.142,-.091),p(.142,.091),p(-.192,.171),edge,M.plank);
      for(const k of [-.066,0,.066])g.rod(p(-.147,k),p(.07,k),.012,wood,M.plank);
    }else{
      g.shell(tip,[[0,-.086],[.104,-.065,wood,M.plank],[.163,-.011,'#a56a3d'],[.167,.016,edge],
        [.133,.018,cream],[.111,-.027,'#c07a42'],[0,-.036,'#9f6133']],12,U,Y);
    }
  }
  const colorAt=(a,b,t)=>mix(P.g3.hex(a),P.g3.hex(b),t);
  function sprig(g,o,a,r,col='#739555'){
    const forward=[cos(a),sin(a),0],side=[-sin(a),cos(a),0];
    const at=(x,y,z)=>add(add(add(o,forward,r*x),side,r*y),up,r*z);
    const mid=at(.417,0,.157),bend=at(.729,0,.215),end=at(1,0,.155);
    for(const k of [-1,1]){
      const edge=[at(.266,k*.219,.062),at(.539,k*.278,.064),at(.793,k*.168,.115)];
      const tone=k<0?colorAt(col,'#dadf74',.286):col;
      g.tri(o,mid,edge[0],tone);g.quad(mid,bend,edge[1],edge[0],tone);
      g.tri(bend,edge[1],edge[2],tone);g.tri(bend,end,edge[2],tone);
    }
    g.tri(at(.036,0,.018),at(.477,.043,.177),at(.775,0,.23),'#d3c966');
  }
  // 切开才露出浅色的芯。厚薄、刀口和切面方向与浅盘相连，落进锅后才随勺翻转。
  function cutting(g,id,o,size,a,i,k,tilt,cooked){
    const tiltA=tilt*(1-k)+(.186+.113*sin(i*2.422))*sin(PI*(k+.181*cos(i)));
    const major=.61+size*1.29+.105*sin(i*3.125),r=size*(1.074+.145*cos(6.67*i));
    const c=cos(a),s=sin(a),b=cos(tiltA),l=sin(tiltA);
    const center=add(o,up,(.221+.056*sin(i))*size);
    function at(x,y,z){
      const q=r*(c*x-s*y*major),d=r*(s*x+c*y*major),h=size*z;
      const v=d*b+h*l;
      return [center[0]+.824*q+.567*v,center[1]-.567*q+.824*v,center[2]+b*h-l*d];
    }
    const vegetable=id==='ratatouille',tomato=id==='tomatoegg'||id==='salad'&&i%3===1;
    const fruit=id==='fruitcup',fish=id==='fishsoup'&&i%2===0;
    let [skin,flesh,core]=vegetable?[['#5a364e','#dfc393','#a1ac6d'],['#aa3423','#e95728','#ffac55'],['#d4a395','#fff0ce','#f7e4b2']][i%3]:
      tomato?['#bd3925','#ed6533','#ffb067']:
      id==='cornsoup'||id==='mash'||id==='glowstew'?['#bf743a','#f7be70','#ffe3a0']:
      id==='salad'&&i%3===2?['#b02e4f','#f4dac7','#fff1c8']:
      fruit?(i%2?['#ba8642','#f4c558','#ffdc8b']:['#da603d','#fa9d62','#ffe092']):
      fish?['#485a68','#e5c796','#fff2c9']:
      ['#bb4a1e','#f6721e',i%3===2?'#ffb735':'#ff9739'];
    const fan=vegetable?i%3===1:!fish&&(i%3!==1||tomato||fruit);
    const tiltTop=(x,y)=>.228+.096*x-.153*sin(i+1)*y;
    const middle=at(0,0,.263),n=fish?5:fan?8:10;
    const th=fan?PI*1.263:tau,shift=fan?-.459:0;
    const point=(a,s)=>[cos(a)*s,(sin(a)-(fan?.152:0))*s];
    const lower=at(0,0,-.281);
    const accent=fish?core:i%3?'#ffd674':'#ffcb63';
    const verts=[];
    for(let j=0;j<(fan?n+1:n);j++){
      const angle=j*th/n+shift;
      const [x,y]=point(angle,1+.05*sin(2.634*j+.585*i));
      const z=tiltTop(x,y);
      verts.push([at(x,y,-.327),at(x,y,z-.092),at(x*.86,y*.86,z),
        at(x*.354,y*.354,.222+.41*(z-.168))]);
    }
    const glaze=cooked>.68&&vegetable;
    const outer=glaze?colorAt(skin,'#8a4627',.284):skin;
    for(let j=0;j<verts.length;j++){
      const [A,B,C,D]=verts[j],[E,F,G,H]=verts[(j+1)%verts.length];
      g.quad(A,E,F,B,outer);
      g.quad(B,F,G,C,glaze?'#bd6e32':flesh);
      g.quad(C,G,H,D,j%3===1&&!fruit&&!fish&&id==='carrotsoup'?accent:flesh);
      g.tri(D,H,middle,core);
      g.tri(A,E,lower,skin);
    }
  }
  function broth(g,h,o,done){
    const {kind,id,ingredients,color}=h.recipe,t=h.tools;
    const cooking=kind==='soup'||kind==='stew',orange=id==='carrotsoup';
    const initial=cooking?'#c2905b':ingredients[0];
    const amount=ease(.382,1.127,t.pour)*.45+.55*done;
    const shade=colorAt(initial,orange?'#ed8131':color,amount);
    // 汤面沿陶壁略微抬起。中心有勺子搅出的旋涡，锅沿留一圈薄薄的浮沫。
    const shadeAt=(tone,w)=>mix(shade,P.g3.hex(tone),w);
    const swirl=t.turn*.527+(cooking?.728:.18);
    const wave=t.spinning*.0074;
    const point=(a,r,z)=>add(o,[cos(a)*r,sin(a)*r,z+r*wave*sin(3*a-swirl)*clamp((.507-r)*4)]);
    const brine=shadeAt('#74361f',.17),light=shadeAt('#ffdea4',.51);
    g.shell(o,[[.561,-.134],[.569,-.012,brine],[.57,.011,brine],[.536,.008,light],[.507,.004,shade]],26);
    const middle=g.vtx(add(o,up,-wave*1.7),up,shade);
    let ring;
    for(const r of [.26,.507]){
      const high=circle(26).map(([x,y],i)=>{
        const a=tau*i/26,z=r>.45?.004:.001;
        const tone=shadeAt('#ffe7bc',.054+.05*sin(i*.937+swirl));
        return g.vtx(point(a,r,z),unit([.031*x*wave,.06*y*wave,1]),tone);
      });
      for(let j=0;j<26;j++){
        const k=(j+1)%26;
        if(ring){
          g.faceN(ring[j],high[j],high[k]);g.faceN(ring[j],high[k],ring[k]);
        }else g.faceN(middle,high[j],high[k]);
      }
      ring=high;
    }
    if(t.heat>.09){
      for(let i=0;i<8;i++){
        const a=tau*i/8+h.t*.21,v=(i*.391+h.t*.92)%1;
        const p=point(a,.478-.021*cos(i),.004+.013*v);
        g.ball(p,.015+.017*sin(PI*v),.024*sin(PI*v)+.004,cream,M.flat,5);
      }
    }
    if(done>.018){
      // 香草色和奶白色断续经过汤面，收在搅动的末端，避免一根粗白线漂在碗里。
      const milk=shadeAt(kind==='press'?'#e996c6':'#ffe9bb',.826);
      for(let i=0;i<3;i++){
        let prev;
        for(let j=0;j<=11;j++){
          const u=j/11,a=swirl+i*2.617+u*(2.135-.376*i),r=.123+.088*i+.149*u+.03*cos(2.724*a);
          const w=.014*done*(.91+sin(PI*u))*sin(.196+2.75*u);
          const q=[point(a,r-w,.011),point(a,r+w,.011)];
          if(prev)g.quad(prev[0],q[0],q[1],prev[1],i===2?light:milk);
          prev=q;
        }
      }
      for(let i=0;i<(cooking?24:12);i++){
        const r=.374+.117*cos(5.02*i),a=swirl+2.138*i;
        const s=.0124*done*(1.18+.543*sin(i)),v=s/r;
        const col=cooking&&i%3===2?(i%2?'#668046':'#987744'):milk;
        g.quad(point(a-v,r,.012),point(a,r+s,.012),point(a+1.16*v,r,.012),point(a,r-.72*s,.012),col);
      }
    }
  }
  function fish(g,o,a,k,tip,done){
    // 鱼在碟子上是侧躺的，随碟子一起倾斜。先烤出暖色，再让刀口慢慢焦脆。
    const X=[cos(a),sin(a),0],V=[-sin(a),cos(a),0],Y=add([0,0,-sin(tip)],V,cos(tip));
    const Z=cross(X,Y),radius=.756+.244*k,anchor=add(o,Z,.019+.041*k);
    const dir=(x,y,z)=>add(add([0,0,0],X,x),add([0,0,0],Y,y)).map((t,j)=>t+Z[j]*z);
    const p=(x,y,z)=>add(anchor,dir(x,y,z),radius);
    // 各截面共用轮廓。背线带一点弧度，尾柄收窄，鱼头和嘴分出转折。
    const rings=[[-.362,.021,.013],[-.309,.047,.031],[-.227,.096,.073],[-.126,.14,.097],
      [.008,.164,.119],[.114,.159,.107],[.199,.144,.089],[.257,.121,.079],
      [.309,.083,.059],[.344,.047,.04],[.362,.027,.024],[.367,.004,.003]];
    const offset=x=>.026*sin(x*6.5+.784);
    const palette=[
      colorAt('#476574','#92452b',done),colorAt('#839fa4','#cf6b2b',done),
      colorAt('#c8d8d1','#efa04c',done),colorAt('#f7ebcc','#f3c076',done),
      colorAt('#b8c7ad','#c48239',done),colorAt('#5e777d','#713720',done)
    ];
    const n=14;
    let last;
    for(let i=0;i<rings.length;i++){
      const [x,r,d]=rings[i],before=rings[max(0,i-1)],after=rings[min(i+1,rings.length-1)];
      const slope=(before[1]-after[1])/(after[0]-before[0]),line=[];
      for(const [cy,sz] of circle(n)){
        const q=p(x,offset(x)+r*cy,d*sz);
        const normal=unit(dir(slope+.104*cy,cy,sz*1.278));
        const color=palette[sz<-.32?5:cy>.88?0:cy>.4?1:cy>-.56?2:cy>-.92?3:4];
        line.push(g.vtx(q,normal,color));
      }
      if(last)for(let j=0;j<n;j++){
        const l=(j+1)%n;
        g.faceN(last[j],last[l],line[j]);
        g.faceN(last[l],line[l],line[j]);
      }
      last=line;
    }
    function surface(x,y,h=0){
      const j=rings.findIndex(q=>q[0]>x);
      const [a,r0,h0]=rings[j-1],[b,r1,h1]=rings[j],t=(x-a)/(b-a);
      const r=r0+(r1-r0)*t,z=h0+(h1-h0)*t;
      return p(x,offset(x)+r*y,z*Math.sqrt(max(0,1-y*y))+h);
    }
    const fin=colorAt('#9fa895','#c7652d',done),toast=colorAt('#948570','#713622',done);
    for(const side of [-1,1]){
      const base=p(-.29,offset(-.29),.006);
      let prev=p(-.417,offset(-.3),.005);
      for(let i=1;i<=6;i++){
        const v=i/6;
        const tip=p(-.417-.058*sin(1.96*v),offset(-.3)+side*v*.109,.008+.016*v);
        g.tri(base,prev,tip,i%2?toast:fin);prev=tip;
      }
      g.tri(base,prev,p(-.31,offset(-.31)+side*.027,.002),fin);
      const flank=surface(.127,side*.554,.003);
      g.tri(flank,surface(.085,side*.915),p(-.036,.206*side,.036),fin);
    }
    // 用贴着鱼肉曲面的焦边取代悬在鱼背上的直条。
    for(let j=0;j<3;j++){
      const x=-.19+.116*j;
      let prev;
      for(let i=0;i<=8;i++){
        const y=(i-4)*.208,c=x+.046*(1-y*y)+.018*y,r=.014*(1-.99*y*y);
        const A=surface(c-r,y,.002),B=surface(c,y,.004),C=surface(c+r,y,.002);
        if(prev){
          g.quad(prev[0],A,B,prev[1],toast);
          g.quad(prev[1],B,C,prev[2],done>.68?'#efa451':'#f8eac9');
        }
        prev=[A,B,C];
      }
    }
    let old;
    for(let i=0;i<=7;i++){
      const y=(i-3.5)*.218,x=.159+.10*y*y;
      const row=[surface(x,y,.003),surface(x+.012,y,.003)];
      if(old)g.quad(old[0],row[0],row[1],old[1],toast);
      old=row;
    }
    const eye=surface(.271,.235,.002);
    g.ball(eye,.034*radius,.015,cream);
    g.ball(add(eye,Z,.013),.021*radius,.011,'#492f29');
    g.ball(add(add(eye,X,.006),Z,.023),.007,.005,'#ffebce');
    if(done>.142){
      const origin=add(add(o,V,-.282),X,-.053);
      for(const b of [-.64,.42,1.284])sprig(g,origin,a+b,.134*done);
    }
  }
  function dough(g,h,o,w){
    const y=h.tools.baked;
    if(y>.98){bake(g,h,o,1);return;}
    // 合盖前是面粉、面糊或刚揉好的面团，发起和上色都发生在盖子里。
    const k=h.recipe.kind==='bread',color=colorAt('#f5dfb4',h.recipe.color,y);
    if(k){
      const n=h.recipe.id==='milkbread'?3:1;
      for(let i=0;i<n;i++){
        const a=h.tools.turn*.06+tau*i/n,r=n===1?0:.252;
        const p=add(o,[r*cos(a),r*sin(a),-.165+.177*w]);
        g.ball(p,(n===1?.367:.194)+.043*y,.083+.062*w+.09*y,color,M.flat,10);
      }
    }else{
      g.shell(o,[[.418,-.161],[.474,-.079,color],[.443,.007+.088*y,color],[.33,.041+.078*y,'#ffe6c5'],
        [0,.022+.09*y,color]],18);
    }
  }
  // 奶面包的褐色停在烤盘附近。沿圆顶切两道弧痕，内侧的面心留白。
  function roll(g,o,a,i){
    const r=.227+.009*sin(2.043*i),h=.195+.014*cos(a),c=cos(a),s=sin(a);
    const pt=(x,y,z)=>add(o,[r*(c*x-s*y),r*(s*x+c*y),z]);
    const surface=(x,y,d=0)=>pt(x,y,.052+d+h*Math.sqrt(max(0,1-x*x-y*y)));
    let row;
    for(const [theta,col] of [[-.68,'#9d4e2b'],[-.37,'#ba642c'],[0,'#d58232'],[.341,'#f4ab4e'],
        [.684,'#e9913d'],[.975,'#e38c39'],[1.292,'#f1ad58']]){
      const ring=circle(14).map(([x,y],j)=>{
        const k=cos(theta)*(1+.018*sin(j*2.7+i));
        const n=unit([(x*c-y*s)*k,(x*s+y*c)*k,sin(theta)*r/h]);
        return g.vtx(pt(x*k,y*k,.052+h*sin(theta)),n,col);
      });
      if(row)for(let j=0;j<14;j++){
        const l=(j+1)%14;
        g.faceN(row[j],row[l],ring[l]);
        g.faceN(row[j],ring[l],ring[j]);
      }
      row=ring;
    }
    const top=g.vtx(surface(0,0),up,'#f5b461');
    for(let j=0;j<14;j++)g.faceN(row[j],row[(j+1)%14],top);
    for(const sign of [-1,1]){
      let old;
      for(let j=0;j<=8;j++){
        const t=(j-4)/4,y=.695*t,x=sign*.278+.142*y+.047*t*t,k=.116*(1-.981*t*t);
        const strip=[surface(x-k,y,.0006),surface(x-k*.24,y,.003),surface(x+k,y,.0023)];
        if(old){
          g.quad(old[0],old[1],strip[1],strip[0],'#b36534');
          g.quad(old[1],old[2],strip[2],strip[1],'#ffe2a1');
        }
        old=strip;
      }
    }
    for(let j=0;j<8;j++){
      const x=(j%2?1:-1)*(.54+.158*cos(j*2.15))+.045,y=.43*sin(j*2.99+i);
      g.tri(surface(x-.031,y),surface(x+.035,y-.03),surface(x+.021,y+.067,.002),'#ffd68c');
    }
  }
  function bake(g,h,o,w){
    const {id,kind}=h.recipe,swirl=h.tools.turn*.06;
    const bread=colorAt('#f0d1a0',h.recipe.color,w),flour='#ffedc7';
    if(id==='milkbread'){
      for(let i=0;i<3;i++){
        const a=swirl+tau*i/3,at=add(o,[.267*cos(a),.267*sin(a),-.011]);
        roll(g,at,.691+.354*i,i);
      }
    }else if(id==='onigiri'){
      for(const s of [-1,1]){
        const x=o[0]+s*.217;
        const p=(x0,y,z)=>[x+x0,o[1]+y,o[2]+z];
        const a=p(.031,-.261,.1),b=p(.166,.129,.136),c=p(-.183,.136,.104),d=p(0,.002,.215);
        for(const [j,k] of [[a,b],[b,c],[c,a]]){
          g.tri(k,j,d,flour);
          g.quad(j,k,add(k,up,-.195),add(j,up,-.195),'#c69a64');
          g.ball(j,.042,.031,'#f6dfb6');
        }
        g.quad(p(-.104,.152,.132),p(-.104,.044,.227),p(.103,.044,.226),p(.103,.152,.143),'#374e42');
        g.quad(p(-.104,.152,-.064),p(-.104,.152,.132),p(.103,.152,.143),p(.103,.152,-.064),'#31453b');
      }
    }else if(id==='blueberryjam'){
      g.ball(o,.44,.132,bread,M.flat,10);
      const top=add(o,up,.086);
      g.ball(top,.338,.081,'#6d3a57',M.flat,10);
      for(let i=0;i<7;i++)g.ball(add(top,[.18*cos(i*2.77),.193*sin(i*2.77),.058]),.077,.062,i%2?'#61334d':'#66486c');
      sprig(g,add(top,up,.132),.46,.182);
    }else if(id==='flowerjelly'){
      g.shell(o,[[.388,-.077],[.425,.021,'#b35e6a'],[.338,.216,'#d27380'],[.241,.26,'#eda19b'],[0,.264,'#eaa488']],18);
      const top=add(o,up,.26);
      for(let j=0;j<7;j++)g.ball(add(top,[.091*cos(j*tau/7),.091*sin(j*tau/7),.019]),.068,.029,j%2?'#bd5365':'#f6c0ac');
      g.ball(add(top,up,.038),.045,.026,'#ffc87c');
    }else if(id==='mash'){
      g.ball(o,.475,.157,bread,M.flat,10);
      for(let i=0;i<8;i++){
        const a=tau*i/8;
        g.ball(add(o,[.156*cos(a),.176*sin(a),.104]),.178,.092,flour);
      }
      g.ball(add(o,up,.204),.122,.058,'#fdc752');
      for(const a of [-1.13,.12,1.028])sprig(g,add(o,up,.251),a,.143);
    }else if(kind==='bake'){
      const cake=id==='berrycake',pie=id==='pumpkinpie';
      const top=add(o,up,.129);
      for(let i=0;i<3;i++){
        g.disc(add(o,up,-.04+.083*i),.452-i*.02,.09,cake&&i===1?cream:bread,M.flat,21);
        g.disc(add(o,up,-.033+.083*i),.438-i*.02,.019,pie?clay:cake?'#f0a485':'#b57443',M.flat,21);
      }
      g.disc(top,.383,.017,pie?'#f4ac43':cake?flour:'#f3b746',M.flat,22);
      if(cake){
        for(let i=0;i<7;i++){
          const a=tau*i/7,pos=add(top,[.276*cos(a),.276*sin(a),.06]);
          g.ball(pos,.095,.101,i%2?'#b73e42':'#da5046');
          sprig(g,add(pos,up,.091),a,.069);
        }
      }else if(pie){
        for(let j=-2;j<=2;j++){
          const x=.113*j,l=Math.sqrt(.1225-x*x);
          g.rod(add(top,[x,-l,.011]),add(top,[x,l,.011]),.023,cream,M.flat);
          g.rod(add(top,[-l,x,.025]),add(top,[l,x,.025]),.022,clay,M.flat);
        }
      }else{
        g.ball(add(top,up,.017),.188,.033,'#df8f31');
        g.ball(add(top,up,.064),.106,.04,'#ffe9a9');
      }
    }
  }
  function contents(g,h){
    const t=h.tools,r=h.recipe,{id,color,kind,ingredients}=r;
    const {rim,dish,tipOver}=t.local;
    const done=ease(.145,1.338,t.stir),wet=['soup','stew','press','ice','brew'].includes(kind);
    const oven=kind==='bread'||kind==='bake'||id==='onigiri'||id==='mash'||id==='flowerjelly';
    const height=wet?-.196+.099*ease(.442,.973,t.pour):-.123;
    const o=add(rim,up,height);
    if(wet){
      broth(g,h,o,done);
    }else if(t.pour>.493){
      const w=ease(.493,.998,t.pour);
      g.disc(add(o,up,-.259+.188*w),.499,.069,oven?clay:kind==='toss'?'#cfbd81':'#a35431',M.flat,18);
    }
    // 每片原料在浅碟上各有位置，随碟倾斜，越过锅沿后落下，最后跟随木匙转动。
    const X=[.823711721,-.567,0],Y=[.567*cos(tipOver),.823711721*cos(tipOver),-sin(tipOver)];
    if(r.oven){
      // 浅盘里是成堆的面粉。倾倒时料面随浅盘缩小，分开的粉团按先后越过翻起的盘沿。
      const mass=1-ease(.302,.719,t.pour);
      if(mass>.018){
        const Z=cross(X,Y),at=add(dish,Z,-.047);
        g.shell(at,[[.299*mass,0],[.258*mass,.062*mass,'#edcd93'],
          [.164*mass,.115*mass,'#faeed1'],[.082*mass,.163*mass,'#fff4d8'],[0,.173*mass,'#faedcc']],14,Z,X);
        for(let i=0;i<9;i++){
          const a=i*2.391,r=mass*(.202+.061*sin(i));
          const center=add(add(add(at,X,r*cos(a)),Y,r*sin(a)),Z,(.13-.303*r)*mass);
          g.ball(center,(.049+.028*cos(i))*mass,.044*mass,i%2?cream:'#f5e4ba',M.flat,5);
        }
      }
    }
    const count=id==='grilledfish'?1:10;
    for(let i=0;i<count;i++){
      const a=i*2.4,rad=count===1?0:i>4?.239:.116;
      const start=add(add(dish,X,cos(a)*rad),Y,sin(a)*rad);
      const k=ease(.322+i*.035,.681+i*.033,t.pour);
      const theta=a+(.563+.029*i)*t.turn;
      const rr=count===1?0:i>3?.391:.202;
      const target=add(o,[cos(theta)*rr,sin(theta)*rr,wet?-.011:.009]);
      const q=mix(start,target,k);
      q[2]+=(1-k)*.021+sin(k*PI)*.131;
      if(id==='grilledfish'){
        fish(g,q,-.603*(1-k)+.21*t.turn,k,tipOver*(1-k),done);
        continue;
      }
      const y=i%ingredients.length;
      const size=(r.oven?ease(.016,.354,k)*(.054+.092*k):.076+.032*k)*(oven?1-done:wet?1-.545*done:1);
      if(size<.008)continue;
      const shade=colorAt(ingredients[y],color,((wet||r.hot)?.341:0)*done);
      if((id==='salad'&&y===0)||(id==='fishsoup'&&y===1)||(kind==='brew'&&y===1)){
        for(let j=0;j<3;j++)sprig(g,q,theta+j*2.095,1.681*size,ingredients[y]);
      }else if(id==='tomatoegg'&&y===1){
        const gold=colorAt('#ffab31','#ffd557',done);
        g.ball(q,1.16*size,.536*size,gold,M.flat,8);
        g.ball(add(q,[.39*size,.52*size,.104*size]),.776*size,size*.4,'#ffeda2');
      }else if(id==='cornsoup'&&y===0){
        for(let j=0;j<3;j++){
          const ang=theta+tau*j/3;
          const pt=add(q,[.578*size*cos(ang),.557*size*sin(ang),.218*size]);
          g.ball(pt,size*.585,size*.423,j===0?'#ffcc3c':'#f2a21b',M.flat,5);
        }
      }else if(['carrotsoup','ratatouille','tomatoegg','mash','cornsoup','salad','fruitcup','fishsoup','glowstew'].includes(id)&&!(id==='glowstew'&&y===0)){
        cutting(g,id,q,size,theta,i,k,tipOver,done);
      }else if(id==='glowstew'&&y===0){
        g.rod(add(q,up,-.031),add(q,up,size*.551),.027,cream,M.flat);
        g.ball(add(q,up,size*.551),size,size*.47,ingredients[0]);
      }else if(r.oven){
        g.ball(q,size*(.795+.161*sin(a+.79)),size*(.396+.136*cos(a)),i%2?cream:'#f3dfbb',M.flat,7);
      }else g.ball(q,size,size*.823,shade,M.flat,6);
    }
    if(oven&&done>.12){
      if(r.oven)dough(g,h,o,done);
      else bake(g,h,add(o,up,-.214*(1-done)),done);
    }
    if(done>.35&&!oven&&id!=='grilledfish'&&kind!=='press'&&kind!=='ice'){
      const pos=add(o,[-.068,.124,.025]);
      for(const a of [-1.2,.35,1.674])sprig(g,pos,a,.18*done);
    }
    if(t.heat>.19&&!h.still&&!r.oven){
      // 米白水汽收在灶台上空，留出手势和锅内的视线。
      for(let i=0;i<3;i++){
        const phase=(h.t*.788+i*.334)%1,s=t.heat*sin(PI*phase);
        if(s<.05)continue;
        const at=add(o,[.227+.069*cos(i+phase*4),(i-1)*.207+.061*sin(phase*6),.179+.662*phase]);
        g.ball(at,.042*s,.081*s,'#e6d9c6',M.glass,6);
      }
    }
  }
  // 抽架落锁后不再改变。只在本次料理里保留不动的几件器物。
  // 所有手的握点仍由 pose 给出，浅碟、锅、木匙一旦移动就按新位置造型。
  const locked=new WeakMap();
  function stillParts(m,h){
    const t=h.tools;
    let kept=locked.get(h);
    const {at,face}=t.local;
    if(!kept||kept.face!==face||kept.scale!==t.scale||kept.id!==h.recipe.id||
        kept.u!==at[0]||kept.v!==at[1]||kept.z!==at[2]){
      kept={u:at[0],v:at[1],z:at[2],scale:t.scale,face,id:h.recipe.id};
      locked.set(h,kept);
    }
    return function place(key,build,moving,g){
      if(moving||m.nFn){build(g,h);return;}
      let a=kept[key];
      if(!a){
        a=new P.g3.Mesh();
        build(tools(a,t),h);
        kept[key]=a;
      }
      const {p,n,c,m:mat,w}=a;
      for(let j=0;j<p.length;j+=3)m.p.push(p[j]+m.ox,p[j+1]+m.oy,p[j+2]+m.oz);
      for(let j=0;j<n.length;j++){
        m.n.push(n[j]);
        m.c.push(c[j]);
      }
      // quad / cyl 用 13 个交错的深度偏移消除共面闪动。接到其他家具之后要从上一个序号继续。
      const offset=m._bk||0;
      for(let j=0;j<mat.length;j++){
        m.m.push(mat[j]);
        const d=w[j];
        m.w.push(offset&&d<=-1&&d>=-13?-1-((offset-d-1)%13):d);
      }
      if(a._bk!=null)m._bk=(offset+a._bk)%13;
    };
  }
  function draw(m,h){
    const t=h?.tools;
    if(!t||t.slide<.008)return;
    const pk=m.pick,wind=m.sway;
    m.pk(0);m.sway=0;
    try{
      const g=tools(m,t);
      const place=stillParts(m,h),sliding=t.move!==0||t.liftRack!==0,{park,pivot}=t.local;
      place('rack',rack,sliding,g);
      fire(g,h);
      if(h.recipe.oven)place(t.cover?'closed':'open',hearthLid,sliding||!!(t.cover&&t.cover<1),g);
      place('pot',pot,sliding||t.lift!==0,g);
      place(park?'down':'up',saucer,sliding||!!t.local.tipOver||!!(park&&park<1),g);
      place(pivot?'rest':'hand',spoon,sliding||!!(t.stir&&pivot<1),g);
      // 尚未加热和出锅后等待按键时，食材的位置也完全固定。
      const quiet=h.state==='prep'||h.state==='serve';
      if(quiet)place(h.state,contents,sliding,g);
      else contents(g,h);
    }finally{m.pk(pk);m.sway=wind;}
  }
  P.COOKERY.draw=draw;
})();
