// 旅行装束，在真实关节上剪裁。手、袖、衣身和靴子始终使用同一个世界模型。
// 腰、肘、膝的接缝直接共用环线。手边的地图、胸针和靴子来自离线 Blender 原稿。
(function(){
  'use strict';
  const P=window.PP,R=P.FOLK_RIG;
  const {add,mul,sub,mix,unit,cross,at,axes,rotate,span,sat,smooth}=R.math,H=R.bind;
  const {cos,sin,PI,max,min,abs,pow,sqrt}=Math,T=2*PI,K=2.83/1.155;
  const cloth=P.g3.MAT.cloth,metal=P.g3.MAT.metal,flat=P.g3.MAT.flat;
  const hex=a=>{const x=parseInt(a,16);return [(x>>16&255)/255,(x>>8&255)/255,(x&255)/255];};
  const cream=hex('efd4a1'),shade=hex('382934'),copper=hex('ad6338');
  const tint={
    // 呢绒、围巾、裤脚、绣线、内衫。自然棉麻的底色贯穿九种剪裁。
    clay:['586275','b75037','534950','e3a459','e3b98b'],
    briar:['675870','9e5251','564953','daab65','eccfa7'],
    berry:['685969','8a4041','564953','d89e62','e2c4a3'],
    brume:['516776','5a8496','444956','e1b774','d9b993'],
    slate:['764838','48637b','494654','dfad66','e1be9a'],
    wine:['4d595b','963f36','4e4245','e1ac62','dec09f'],
    rye:['576453','c78c45','514650','e5ae61','ddbe93'],
    mint:['4b5365','5d8279','44414c','ddad68','dfbea0'],
    reed:['3f645a','a66444','464049','d7a362','d5b691'],
    sun:['3f5269','bc713c','434458','ebb966','dfba99']
  };
  const decoded=new Map();
  function original(kind){
    if(decoded.has(kind))return decoded.get(kind);
    const {palette,parts}=P.TRAVEL_OUTFIT,[count,data]=parts[kind];
    const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0));
    const view=new DataView(bytes.buffer);
    const xyz=[],n=[],c=[],m=[],tri=[];
    const dyes=Object.entries(palette);
    for(let i=0;i<10*count;i+=10){
      const [id,t]=dyes[bytes[i+9]];
      xyz.push([0,2,4].map(k=>view.getInt16(i+k,true)/8192));
      n.push([6,7,8].map(k=>view.getInt8(i+k)/127));c.push(hex(t));
      m.push(['brass','lamp','bronze'].includes(id)?metal:flat);
    }
    for(let i=10*count;i<bytes.length;i+=2)tri.push(view.getUint16(i,true));
    const obj={xyz,n,c,m,tri};decoded.set(kind,obj);
    return obj;
  }
  // 测量转动之后的整只靴子。用烘焙过的鞋底和后跟，坐下时也能沿鞋跟落地。
  function sole(B,width,frame){
    if(Math.abs(B[1][2])+Math.abs(B[2][2])<.00001)return 0;
    if(frame?.move.indoorWear){
      // 室内软袜和足掌没有鞋跟，直接量这一只脚变形前的实物轮廓。
      const {t}=outfit(frame),[lo,hi]=t.soles[width>0?1:0],p=t.P;
      let z=Infinity;
      for(let i=lo;i<hi;i+=3)
        z=min(z,p[i]*B[1][2]+p[i+1]*B[2][2]+p[i+2]*B[3][2]);
      return z;
    }
    const xyz=original('boot').xyz;
    const a=B[1][2],b=B[2][2]*width,c=B[3][2];
    let z=Infinity;
    for(let j=0;j<xyz.length;j++){
      const v=xyz[j],low=a*v[0]+b*v[1]+c*v[2];
      if(low<z)z=low;
    }
    return z;
  }
  function atelier(){
    const x=[],n=[],c=[],i=[],m=[],slots=[],joints=[],binding=[],normals=[];
    let primary,secondary;
    const crossBone=[],handEdges=[];
    const slot=name=>{let id=slots.indexOf(name);if(id<0)id=slots.push(name)-1;return id;};
    function on(name,next,delta){
      primary=slot(name);
      secondary=next?[slot(next),delta]:null;
    }
    function point(p,col,N,blend=0,where=null){
      const j=x.length/3;
      x.push(...p);c.push(...col.map(v=>Math.max(0,Math.min(1,v))));n.push(...(N||[0,0,0]));
      joints.push(primary);
      normals.push(!!N);
      if(blend>0)binding.push([j,secondary[0],blend,...(where||secondary[1])]);
      return j;
    }
    function tri(a,b,d,mat){
      i.push(a,b,d);m.push(mat);
    }
    function seam(a,b,mat,stop=false){
      for(let j=0;j<a.length-(stop?1:0);j++){
        const k=(j+1)%a.length;
        tri(a[j],a[k],b[k],mat);tri(a[j],b[k],b[j],mat);
      }
    }
    // 两段袖子共用一个关节，模板原点相差上臂长度。计算接缝的法线时先将它们对齐。
    function sleeveJoin(last,lining,mat,gap){
      const span={start:i.length,origin:lining*3,end:(lining+18)*3,gap};
      for(let j=0,k=0;j<24||k<18;){
        const u=last+j%24,v=lining+k%18;
        if((j+1)*18<=(k+1)*24)tri(u,last+(++j)%24,v,mat);
        else tri(u,lining+(++k)%18,v,mat);
      }
      span.stop=i.length;crossBone.push(span);
    }
    function close(a,mat,top){
      for(let j=2;j<a.length;j++){
        if(top)tri(a[0],a[j-1],a[j],mat);
        else tri(a[0],a[j],a[j-1],mat);
      }
    }
    function sculpt(rows,count,color,change,material=cloth,open=false,articulate=null){
      let last;
      const keys=articulate&&[];
      for(let k=0;k<rows.length;k++){
        const [z,rad,ry=rad,warm=1,ox=0,oy=0,blend=0]=rows[k],v=k/(rows.length-1),ring=[];
        for(let j=0;j<count;j++){
          const a=T*j/count;
          const p=[rad*cos(a)+ox,ry*sin(a)+oy,z];
          const q=change?.(p,a,v,k);
          const tint=Array.isArray(q)?q:mul(color,warm*(q??1));
          ring.push(point(p,tint,null,blend));
        }
        if(keys)keys.push(ring);
        if(last){if(!keys)seam(last,ring,material);}
        else if(!open||open==='top')close(ring,material,false);
        last=ring;
      }
      // 趾节在当前掌型转腕后才收成圆弧。原环保留，掌垫着力用的顶点和卷边共用同一个表面。
      if(articulate){
        for(let k=1;k<keys.length;k++){
          const prev=keys[k-1],curr=keys[k],mid=[];
          for(let j=0;j<count;j++){
            const a=3*prev[j],b=3*curr[j],p=[0,0,0],color=[0,0,0];
            for(let h=0;h<3;h++){
              p[h]=(x[a+h]+x[b+h])*.5;
              color[h]=(c[a+h]+c[b+h])*.5;
            }
            const w=articulate(color,T*j/count,k);
            const id=point(p,color);
            handEdges.push(3*id,a,b,w);
            mid.push(id);
          }
          seam(prev,mid,material);seam(mid,curr,material);
        }
      }
      if(!open||open==='base')close(last,material,true);
    }
    function soft(o,r,color,material=flat,size=12,tilt=0){
      const B=axes(o,tilt),rows=[];
      const stripes=4+Math.floor(size/6);
      for(let k=0;k<=stripes;k++){
        const v=PI*(k/stripes-.5),z=sin(v);
        rows.push([z*r[2],r[0]*max(.016,cos(v)),r[1]*max(.016,cos(v)),.957+z*.06]);
      }
      sculpt(rows,size,color,(p)=>{const q=at(B,...p);p[0]=q[0];p[1]=q[1];p[2]=q[2];},material);
    }
    function band(pts,width,normal,color,mat=cloth,bevel=.009){
      let last;
      for(let i=0;i<pts.length;i++){
        const b=pts[max(0,i-1)],a=pts[min(i+1,pts.length-1)],p=pts[i];
        const N=normal instanceof Function?normal(p,i):normal;
        const V=unit(sub(a,b)),U=unit(cross(V,N)),W=unit(cross(U,V));
        const size=typeof width==='number'?width:width(i/(pts.length-1));
        const row=[point(add(p,U,size),mul(color,.78),W),
          point(add(p,W,bevel),color,W),point(add(p,U,-size),mul(color,.79),W)];
        if(last)seam(last,row,mat,true);
        last=row;
      }
    }
    function obj(kind,atPoint=[0,0,0],angle=[0,0,0],scale=[1,1,1]){
      const part=original(kind),B=axes(atPoint,...angle),base=x.length/3;
      const odd=scale[1]<0;
      const fix=p=>[p[0]*scale[0],p[1]*scale[1],p[2]*scale[2]];
      for(let j=0;j<part.xyz.length;j++)
        point(at(B,...fix(part.xyz[j])),part.c[j],unit(rotate(B,fix(part.n[j]))));
      for(let j=0;j<part.tri.length;j+=3){
        const a=part.tri[j],b=part.tri[j+1],c=part.tri[j+2];
        tri(base+a,base+(odd?c:b),base+(odd?b:c),part.m[a]);
      }
    }
    function finish(){
      let segment=0;
      for(let j=0;j<i.length;j+=3){
        if(crossBone[segment]?.stop===j)segment++;
        const link=crossBone[segment];
        const a=i[j]*3,b=i[j+1]*3,d=i[j+2]*3;
        const ux=x[b]-x[a],uy=x[b+1]-x[a+1],vx=x[d]-x[a],vy=x[d+1]-x[a+1];
        let uz=x[b+2]-x[a+2],vz=x[d+2]-x[a+2];
        if(link&&j>=link.start){
          const offset=u=>u>=link.origin&&u<link.end?link.gap:0;
          uz+=offset(b)-offset(a);vz+=offset(d)-offset(a);
        }
        const X=uy*vz-uz*vy,Y=uz*vx-ux*vz,Z=ux*vy-uy*vx;
        for(const v of [a,b,d]){
          if(normals[v/3])continue;
          n[v]+=X;n[v+1]+=Y;n[v+2]+=Z;
        }
      }
      for(let v=0;v<n.length;v+=3){
        const l=Math.hypot(n[v],n[v+1],n[v+2]);
        if(l>1e-8){n[v]/=l;n[v+1]/=l;n[v+2]/=l;}else n[v+2]=1;
      }
      if(x.length/3>=65536)throw Error('服装索引超出范围');
      const d=Float32Array.from(x),muscle=Uint8Array.from(joints),patch=[];
      for(const [k,a,u,dx,dy,dz] of binding){
        const j=3*k;
        if(u>=1){muscle[k]=a;d[j]+=dx;d[j+1]+=dy;d[j+2]+=dz;}
        else patch.push(j,a,u,dx,dy,dz);
      }
      const linen=new Float32Array(d.length);
      for(let k=0;k<x.length;k+=3){
        linen[k]=x[k+1]-.622*x[k];
        linen[k+1]=x[k+2]+.185*x[k]+.057*x[k+1];linen[k+2]=1;
      }
      return {linen,handEdges:Float32Array.from(handEdges),I:Uint16Array.from(i),M:Uint8Array.from(m),C:Float32Array.from(c),
        P:d,N:Float32Array.from(n),muscle,slots,patch:Float32Array.from(patch)};
    }
    return {on,point,tri,seam,sleeveJoin,close,sculpt,soft,band,obj,finish,count:()=>x.length/3};
  }
  // 九种旅人保留同一套关节。裁片共用胸围、袖窿和腰线，职业服不绑定皮带或飘带。
  // 每列为外衣、领结、下衣、绣线、里衫。沿用原角色的局部染色，不把整套制服染成一色。
  const dyeBook={
    warden:['3f6251','354f45','51453e','d8b575','b29970'],
    coach: ['834937','483942','474657','dcb673','e1c294'],
    snow:  ['586579','84423d','4f4857','d5ad6d','ebd7ad'],
    baker: ['984f39','984539','5b483e','b47046','e6ce9c'],
    herbs: ['5d6570','784659','5e505d','e7bf7c','ead5af'],
    sail:  ['304965','943d38','405774','dbc697','e4d7bb'],
    pond:  ['42615f','b3733c','364f53','d9ab68','d2a15d'],
    dune:  ['9d633b','c78a50','5b4350','ecd195','e5bf91']
  };
  function dyes(style){
    const original=tint[style.tint].map(hex),book=dyeBook[style.cut];
    if(!book)return original;
    const k=style.cut==='herbs'?[.497,.366,.24,.29,.13]:
      style.cut==='sail'?[.095,.189,.226,.302,.156]:[.216,.173,.244,.278,.136];
    return book.map((v,i)=>mix(hex(v),original[i],k[i]));
  }
  const trunk=[
    [2.442,.318,.457,.631],[2.791,.503,.618,.681],[3.144,.502,.671,.767],
    [3.31,.447,.632,.749],[3.407,.461,.646,.813],[3.493,.571,.714,.942],
    [3.572,.593,.728,.988],[3.721,.542,.741,1.02],[3.912,.56,.753,1.039],
    [4.081,.548,.803,1.049],[4.176,.492,.771,1.006],[4.268,.429,.632,.955],
    [4.387,.347,.417,.929],[4.457,.31,.37,.874]
  ];
  // 出门的角色色保留在襟边和细绳。温泉用淡暖麻布与水色，卧室用蓝灰棉和米色缝线。
  function indoorDyes(style,bath){
    const [coat,accent,legs,piping]=dyes(style);
    if(bath)return [
      mix(hex('e8e1c5'),piping,.195),mix(hex('537d81'),coat,.27),
      mix(hex('557278'),legs,.26),mix(hex('bd714a'),accent,.28),hex('f6e9c9')
    ];
    return [
      mix(hex('7797a4'),coat,.243),mix(hex('4a6474'),coat,.36),
      mix(hex('576e84'),legs,.277),mix(hex('dab078'),piping,.265),hex('ece0be')
    ];
  }
  // 先画包住足跟的连续轮廓，再从跖骨向趾尖分出趾沟。脚底和足背用同一圈，
  // 踝骨随腿转动时根部藏在踝毛或软袜里。掌垫和角质蹄沿也都参与承重。
  function indoorFoot(g,style,face,dye,bath,side,thick){
    const {sp}=style,[coat,edge,,,cotton]=dye,{kind,fur,light}=face;
    const bird=bath&&kind==='bird',web=bird&&sp!=='parrot'&&sp!=='chick';
    const fin=bath&&['amphibian','marine','fish','cephalopod','reptile'].includes(kind);
    const hoof=bath&&(kind==='equine'||kind==='hoof'&&sp!=='hippo'||kind==='boar');
    const claw=bath&&(kind==='drake'||kind==='crustacean'||sp==='hippo');
    const pad=bath&&!fin&&!hoof&&!claw&&!bird;
    const palm=bird?mix(hex('e0a25e'),light,.31):mix(fur,light,.147);
    const ankle=bath?palm:cotton;
    const toes=hoof?mix(hex('66514a'),fur,.239):bird||claw?mix(palm,hex('f9d9a4'),.28):
      bath?mix(ankle,light,.82):mix(cotton,coat,.38);
    const sole=hoof?mix(toes,shade,.401):bird?mix(palm,shade,.175):
      bath?mix(ankle,shade,.223):mix(ankle,edge,.391);
    const split=hoof?kind!=='equine':bath;
    const size=hoof?.874:fin||web?.958:kind==='hare'?1.07:1;
    const thin=fin||bird?.78:1;
    const furContact=pad?mix(fur,hex(kind==='feline'?'d68981':'986451'),.738):sole;
    g.sculpt([[0,.043,.043,.773,.039],[0,.293,.226,.782,.048],[.025,.389,.293,.869,.079],[.073,.443,.33,.897,.126],
      [.155,.459,.339,.981,.14],[.227,.457,.342,1.016,.135],[.286,.413,.321,1.004,.103],
      [.342,.357,.297,.976,.043],[.394,.303,.268,.988,-.006],[.471,.248,.239,.978,-.029],
      [.562,.244,.224,.942,-.022],[.626,.204,.2,.909,-.017],[.643,.157,.169,.816,-.017]],36,
    ankle,(p,a,v,k)=>{
      const front=max(0,cos(a)),y=sin(a),f=front**1.72;
      const step=smooth((p[2]-.067)/.127)*smooth((.413-p[2])/.157);
      const grooves=hoof?Math.exp(-y*y*72):Math.exp(-((abs(y)-.274)**2)*112);
      const recess=split?grooves*f:0;
      const notch=hoof?.061:bird&&!web?.109:fin||web?.041:.039;
      p[0]*=1+(size-1)*f;
      p[0]-=notch*recess*step+.019*side*y;
      p[1]*=thick*(1+(hoof?-.126:fin||web?.096:0)*f);
      p[2]*=1-(1-thin)*f;
      p[2]-=step*recess*(hoof?.019:.043);
      const t=hoof?1-smooth((p[2]-.284)/.138):smooth((p[0]-(bath?.184:.291))/.161);
      const tone=mix(ankle,toes,t);
      if(hoof&&p[2]<.24)p[0]-=recess*.114;
      if(bath)p[2]+=.023*(1-smooth(p[2]/.14));
      if(fin||bird){
        p[0]+=step*(.011-.055*recess);
        p[1]*=1+(.144+.164*f)*smooth((p[0]-.07)/.29);
      }
      const color=mix(sole,tone,smooth(p[2]/.122));
      if(!bath){
        const heel=smooth((-.061-p[0])/.173),tip=smooth((p[0]-.288)/.107);
        return mul(mix(color,edge,.151*heel+.249*tip),1+.011*cos(14*a+.98*v));
      }
      return mul(color,1-.223*recess*step+.012*sin(a*13+.77*v));
    },bath?flat:cloth);
    if(pad){
      // 中掌和三枚趾垫从毛里微微隆起，最低处一起承重。
      const bean=mix(furContact,hex(kind==='feline'?'efafa2':'986451'),.522);
      g.soft([-.045,0,.058],[.174,.158*thick,.058],bean,flat,14);
      for(const u of [-1,1])g.soft([-.072,.104*u*thick,.054],[.115,.088*thick,.054],bean,flat,10);
      for(const u of [-1,0,1]){
        const x=.311-.076*abs(u),y=u*.168*thick;
        g.soft([x,y,.073],[.108,.079*thick,.073],mix(bean,light,.076),flat,12);
      }
    }else if(hoof||bird||fin||claw){
      // 偶蹄趾间有深沟。蹼掌的三根掌骨向外张开，水禽、鳞龙和两栖动物各循自己的颜色。
      const ridge=mix(sole,toes,.132),accent=mix(sole,toes,.664);
      if(hoof){
        for(const side of split?[-1,1]:[0]){
          const y=side*.108*thick;
          g.soft([.096,y,.031],[.207,(split?.084:.179)*thick,.031],ridge,flat,14);
        }
      }else{
        const digits=sp==='hippo'?[-1.23,-.414,.414,1.23]:[-1,0,1];
        for(const j of digits){
          const rot=j*(web?.282:fin?.218:.136),u=cos(rot),v=sin(rot);
          const taper=sp==='hippo'?.51:web?.947:fin?.876:.678;
          g.sculpt([[0,.067,.011],[.009,.146,.038],[.025,.187,.055],[.046,.176,.051],[.086,.126,.02]],12,
            accent,(p,a,w)=>{
              const x=p[0]*taper,y=p[1];
              p[0]=.118+x*u-y*v;p[1]=thick*(.103*j+x*v+y*u);
            },flat);
        }
      }
    }
  }
  function overcoat(g,style,dye,chest,indoor,bath){
    const {cut,breadth:w}=style,{point,seam,soft,on,band,sculpt,obj}=g;
    const [coat,accent,legs,piping,linen]=dye,ink=mix(coat,shade,.376);
    const oak=hex('73442f'),oat=hex('e8d5b0'),canvas=hex('e3c99c'),brass=hex('d5a965');
    const H0=H.hip,D=1+(w-1)*.603,up=[1,0,0];
    // 腰衫上的背带、交襟与绣花按相同的横截面放样。q 表示左右方向占该高度半宽的比例。
    function fit(z,q,back=1,lift=.038){
      let j=1;
      while(j<trunk.length-1&&trunk[j][0]<z)j++;
      const a=trunk[j-1],b=trunk[j],r=sat((z-a[0])/(b[0]-a[0]));
      const v=(j-1+r)/(trunk.length-1);
      const ry=a[2]+r*(b[2]-a[2]),rx=a[1]+r*(b[1]-a[1]);
      const X=back*sqrt(max(0,1-q*q)),Y=q;
      const p=[rx*X,ry*Y,z];
      chest(p,Math.atan2(Y,X),v);
      p[0]+=X*lift;p[1]+=Y*lift;
      return p;
    }
    function strip(way,width,dye,face=1,lift=.053,mat=cloth){
      const path=[];
      for(let j=1;j<way.length;j++){
        const [z0,y0]=way[j-1],[z1,y1]=way[j];
        const n=max(1,Math.ceil(abs(z1-z0)*12),Math.ceil(abs(y1-y0)*6));
        for(let i=+(j>1);i<=n;i++){
          const z=z0+(z1-z0)*i/n;
          path.push(fit(z,y0+(y1-y0)*i/n,face,typeof lift==='function'?lift(z):lift));
        }
      }
      band(path,width,p=>unit([face,p[1]*.77,0]),dye,mat,.008);
    }
    function bib(loops,face,color,n=12){
      let prev;
      for(let j=0;j<loops.length;j++){
        const [z,l,r,lift=.044,tone=1,curve=0]=loops[j],row=[];
        for(let i=0;i<=n;i++){
          const u=face===1?i/n:1-i/n,t=2*u-1;
          const fold=(.5+.5*cos(4*t+.51))*(1-t*t);
          const p=fit(z+curve*t*t,l+(r-l)*u,face,lift+.017*fold);
          row.push(point(p,mul(color,tone*(.921+.077*fold))));
        }
        if(prev)seam(prev,row,cloth,true);
        prev=row;
      }
    }
    function stud(z,q,r=.037,face=1,lift=.072,tone=brass){
      const p=fit(z,q,face,lift);
      soft(p,[.023,r,r],tone,metal,7);
    }
    if(indoor){
      on('chest');
      // 领子压住原有内衫，腰间在手肘活动范围内不使用硬扣。
      const reed=mix(accent,linen,.096),flax=mix(linen,coat,.198);
      const trim=(p,a,v)=>{
        p[0]*=D*(1+.018*cos(5*a+v));p[1]*=w;
        p[2]+=.012*cos(a*5+v)-.115*max(0,cos(a))**5-H0;
      };
      sculpt([[4.201,.47,.653,.799],[4.288,.512,.658,.993],[4.36,.478,.576,1.025],
        [4.416,.421,.513,.986],[4.455,.38,.441,.969],[4.472,.313,.393,.822]],
        28,bath?reed:flax,trim);
      if(bath){
        const inner=[[4.313,-.581],[4.173,-.273],[4.026,.027],[4.014,.061]];
        const wrap=[[4.319,.596],[4.14,.315],[4.03,.063],[3.882,-.174],[3.721,-.371],[3.471,-.604],[3.326,-.719]];
        strip(inner,.071,reed,1,.046);
        strip(wrap,.093,reed,1,.071);
        strip(wrap.map(([z,q])=>[z,q-.045]),.014,flax,1,.091);
        // 软布封腰和绳结。两段短绦落在左胯前，双手托钵时不会勾住木柄。
        on('harness');
        const sash=(p,a,v)=>{
          p[0]*=D*(1+.014*cos(9*a+v));p[1]*=w;
          p[2]+=.034*sin(a+.355)+.012*sin(5*a+v)-H0;
        };
        sculpt([[3.124,.533,.668,.694],[3.155,.592,.747,.861],[3.185,.61,.753,1.02],
          [3.226,.606,.748,.926],[3.317,.591,.728,.95],[3.38,.604,.75,1.025],
          [3.405,.588,.743,1.011],[3.433,.49,.668,.756]],32,accent,sash);
        sculpt([[3.231,.612,.753],[3.253,.61,.751]],32,flax,(p,a)=>sash(p,a,.471),cloth,true);
        const knot=[.481*D,-.464*w,3.244-H0],normal=unit([1,-.537,0]);
        for(const side of [-1,1]){
          const q=(x,y,z)=>add(knot,[x,y*side,z]);
          band([knot,q(.018,.083,.061),q(.041,.153,.066),q(.056,.164,.026),q(.048,.104,-.02),q(.018,0,-.013)],
            .025,normal,piping);
          band([knot,q(.017,.063,-.084),q(.046,.099,-.146),q(.051,.113,-.193-.043*side)],
            u=>.037-.014*u,normal,piping);
        }
        soft(knot,[.072,.083,.07],piping,cloth,9);
      }else{
        // 睡衣窄襟，两边留线脚，软扣缝在中缝一侧。侧袋口微鼓，下角缝一小瓣金黄月牙。
        const line=[[4.288,.003],[4.144,.017],[3.861,.025],[3.462,.012],[3.166,.006]];
        strip(line,.054,accent,1,.049);
        strip(line.map(([z,q])=>[z,q-.064]),.011,flax,1,.067);
        for(const z of [4.076,3.816,3.561,3.287]){
          const p=fit(z,.023,1,.078);
          soft(p,[.021,.039,.039],linen,cloth,8);
          soft(add(p,[.019,0,0]),[.007,.012,.012],accent,cloth,6);
        }
        bib([[3.511,-.469,-.344],[3.558,-.584,-.229],[3.773,-.614,-.23],
          [3.807,-.62,-.234,.056]],1,mix(coat,flax,.157),8);
        strip([[3.798,-.613],[3.797,-.221]],.018,flax,1,.091);
        const moon=Array.from({length:11},(_,j)=>{
          const a=1.867+4.165*j/10;
          return [3.652+.077*sin(a),-.418-.105*cos(a)];
        });
        strip(moon,u=>.004+.023*sin(PI*u),piping,1,.098);
        soft(fit(3.69,-.351,1,.111),[.009,.017,.017],linen,cloth,6);
      }
      return;
    }
    // 披肩从领根铺到肩胛。下沿两侧随各自上臂提起，背部保留后摆和衬里。
    function hood(winter){
      // 兜帽的后片收在中央脊缝，两角向肩上折回。开口留有反面与翻沿。
      const top=winter?4.376:4.274,base=winter?.619:.698;
      const shape=(p,a,v)=>{
        p[0]=D*(p[0]-base-.043*v+.024*cos(4*a+.813*v));
        p[1]*=w*(winter?1:.953);
        p[2]=p[2]+top-H0+.104*sin(a)**2+.033*cos(5*a+v);
      };
      sculpt([[-.787,.051,.084,.698],[-.741,.088,.183,.841],[-.634,.146,.343,.937],
        [-.469,.211,.494,1.022],[-.334,.226,.581,1.048],[-.219,.229,.614,.969],
        [-.128,.248,.622,.948],[-.086,.211,.606,.834],[-.097,.125,.531,.643],
        [-.179,.121,.522,.576],[-.327,.09,.414,.548]],26,mix(coat,ink,.368),shape);
      sculpt([[-.178,.247,.626],[-.118,.258,.629],[-.079,.219,.616],[-.093,.128,.54]],
        26,winter?linen:mix(coat,piping,.217),(p,a,v)=>shape(p,a,.587+.134*v),cloth,true);
      const path=[[-.736,.115],[-.663,.162],[-.47,.217],[-.327,.226],[-.21,.236]].map(([z,r],i)=>{
        const p=[-r,0,z];
        shape(p,PI,.113+.116*i);
        return p;
      });
      band(path,.018,[-1,0,0],ink);
    }
    function mantle(mode){
      const forest=mode==='warden',blue=mode==='sail',desert=mode==='dune';
      const fabric=forest?coat:blue?ink:desert?accent:linen;
      const welt=forest?mix(piping,coat,.33):blue?oat:desert?ink:accent;
      const n=40;
      // 斜纹内衬加上与面料相同的肩线，避免弯折时在肘部露出一整块内衬。
      const lining=[[.326,-.072,.578],[.566,-.083,.59],[.774,-.064,.608]];
      g.mantle={hem:g.count()+n*(3+lining.length),points:[]};
      let prev;
      for(const [u,d,value,welted]of [
        [.09,-.064,.56],...lining,[.951,-.049,.616],[1.003,-.022,.711],[1,.008,.877],
        [.946,.014,1.034,1],[.91,.011,.981],[.846,.009,1.026,blue||desert],
        [.774,.005,.986],[.566,.004,.988],[.326,.009,1.015],[.097,0,.915],[0,-.022,.866]
      ]){
        const row=[];
        for(let j=0;j<n;j++){
          const a=T*j/n,b=cos(a),y=sin(a),side=y<0?-1:1;
          const cap=abs(y),back=max(0,-b),tip=max(0,b);
          const reach=forest?.664+.805*back-.47*tip:blue?.419+.637*smooth(back*1.675)+.394*tip**6:
            desert?.625+.397*back+.231*y-.098*b:.415+.031*cos(9*a)-.183*tip;
          const v=min(1,u),drape=.051*sin(9*a+.893*v)+.021*cos(6*a+.318*v);
          const flare=forest?.243:blue?.137:desert?.195:.115;
          const wide=.654+(.381+flare)*smooth(v*1.459);
          const thick=.463+.221*smooth(v*1.838)+.086*back*v*v+(forest?.082*back:0);
          const x=b*(D*(thick+.415*drape*v)+d);
          const Y=y*(w*wide+d+drape*v);
          const z=4.464-H0-reach*u+.028*b+.023*cos(a*4-.43)*u+.04*cap;
          const sleeve=.458*(1-smooth((back+.09)/.676));
          const lift=sleeve*smooth((cap-.569)/.389)*smooth((v-.293)/.706);
          on('chest',side<0?'armL':'armR',[-.021,-side*.676*w,H0-4.019]);
          const tint=welted?welt:fabric;
          const k=point([x,Y,z],mul(tint,value*(.99+.563*drape)),null,lift);
          row.push(k);
          const ease=smooth((cap-.049)/.455)*smooth((.107-b)/.851)*smooth((v-.123)/.744);
          const wing=smooth((cap-.331)/.521)*smooth((b+.735)/.863)*smooth((v-.112)/.991);
          if(ease>0||wing>0){
            const hem=ease*(1+2*d)*(forest?1:blue?1.102:desert?.984:.281);
            const shoulder=wing*(1+1.476*d)*(desert?.625+.313*y:forest?.279:blue?.404:.309);
            g.mantle.points.push(k*3,hem,side,shoulder);
          }
        }
        if(prev)seam(prev,row,cloth);
        prev=row;
      }
      on('chest');
    }
    function cravat(z,radius,color,depth){
      sculpt([[z-.149,.337,.452,.714],[z-.117,.491,.619,.9],[z-.068,.539,.663,1.011],
        [z+.017,.557,.672,1.033],[z+.056,.528,.631,.837],[z+.124,.469,.56,.969],
        [z+.126,.347,.441,.718]],30,color,(p,a,v)=>{
          p[0]*=D*radius;p[1]*=w*radius;
          p[2]+=depth*(.38-cos(a))+.025*sin(a*4+v)-H0-(cut==='dune'?.046*max(0,-cos(a)):0);
        });
    }
    function toggles(level,span,cord,peg){
      for(const z of level){
        strip([[z+.016,-span],[z,0],[z+.016,span]],.034,cord,1,.06,flat);
        band([fit(z+.012,-.127,1,.088),fit(z-.012,.132,1,.084)],.037,up,peg,flat,.027);
        stud(z,-span,.023);stud(z,span,.023);
      }
    }
    function knot(back,z,q,tone){
      const root=fit(z,q,back,.093);
      for(const side of [-1,1]){
        band([root,add(root,[back*.054,side*.121,-.141]),add(root,[.018*back,side*.186,-.328])],
          u=>.047+.024*u,[back,0,0],tone);
        soft(add(root,[.007*back,.123*side,.014]),[.061,.137,.072],tone,cloth,8,.133*side);
      }
      soft(root,[.083,.084,.091],mul(tone,1.119),cloth,8);
    }
    on('chest');
    if(cut==='warden'){
      // 护林披肩。斜裁的苔色呢料、后兜帽和榛果别针，背后穿过长尾上方。
      mantle(cut);
      hood(false);
      cravat(4.406,1.156,mix(coat,shade,.179),.115);
      const moss=mix(legs,coat,.39);
      bib([[3.244,-.605,.52,.022],[3.527,-.533,.43,.03],[3.73,-.4,.34,.03],[3.996,-.326,.303,.042]],1,moss);
      toggles([3.555,3.817],.21,oak,canvas);
      obj('pin',[.654*D,-.021,4.128-H0],[.153,-.051,.018],[.917,.917,.917]);
    }else if(cut==='coach'){
      // 斜门襟与黄铜扣保留在束腰以上。斜跨带背过肩胛，落在右髋的送信包上。
      const facing=mix(coat,shade,.266);
      bib([[3.22,-.682,.456],[3.516,-.643,.419],[3.801,-.576,.337],
        [4.043,-.531,.231],[4.176,-.511,-.246]],1,mul(coat,1.103));
      for(const s of [-1,1]){
        strip([[4.322,s*.346],[4.151,s*.468],[4.024,s*.367],[3.745,s*.064]],u=>.018+.082*sin(PI*u),facing,1,.078);
        for(const z of [3.521,3.702,3.888])stud(z,.298*s,.039,1,.086);
      }
      for(const d of [-1,1]){
        const path=[[4.299,-.586],[4.13,-.521],[4.01,-.358],[3.791,.028],[3.528,.447],[3.299,.791]];
        strip(path,.076,oak,d,.118,flat);
        strip(path,.012,mix(copper,cream,.391),d,.136,flat);
      }
      cravat(4.362,.908,linen,.113);
      knot(1,4.104,.067,accent);
      band([fit(3.915,-.245,1,.121),fit(3.866,-.166,1,.141)],.059,up,brass,metal,.021);
    }else if(cut==='snow'){
      // 双层风雪衣，绗棉下沿与翻出的绒边。背后折下的兜帽不盖住耳朵和角。
      hood(true);
      const wool=mix(oat,linen,.478);
      sculpt([[4.014,.542,.761,.705],[4.099,.646,.921,.86],[4.186,.693,.993,1.039],
        [4.331,.704,.969,1.063],[4.473,.637,.847,1],[4.494,.461,.65,.879]],
        42,wool,(p,a,v)=>{
          const fleece=.021*sin(13*a)+.033*cos(7*a-.333)+.021*sin(11*a+v*3);
          p[0]*=D*(1+fleece);p[1]*=w*(1+fleece);
          p[2]+=-.22*cos(a)+fleece-H0;
          return .987+fleece*.741;
        });
      toggles([3.371,3.603,3.816],.314,oak,hex('d7b48a'));
      strip([[3.21,.123],[3.483,.132],[3.997,.136]],.019,wool);
    }else if(cut==='baker'){
      // 颈挂围裙、麦穗绣线与后腰结，口袋随下摆在腿上展开。
      for(const sign of [-1,1]){
        strip([[3.773,.397*sign],[4.105,.363*sign],[4.315,.473*sign]],.062,canvas);
        strip([[4.325,sign*.417],[3.979,.179*sign],[3.315,-.631*sign]],.058,canvas,-1,.052);
      }
      bib([[3.142,-.723,.723,.113,.84],[3.339,-.657,.657,.086,.914],[3.537,-.512,.512,.053,.993],
        [3.818,-.456,.456,.061],[3.912,-.476,.476,.042],[3.934,-.449,.449,.042]],1,canvas);
      strip([[3.853,-.445],[3.853,.445]],.022,accent,1,.096);
      for(const s of [-1,1])stud(3.879,.389*s,.031,1,.094,brass);
      const wheat=hex('b77a43');
      strip([[3.45,-.11],[3.648,.022],[3.792,.066]],.013,wheat,1,.106);
      for(let j=0;j<5;j++){
        const z=3.519+j*.044,y=-.065+j*.031;
        strip([[z,y],[z+.044,y+(j%2?.072:-.078)],[z+.061,y+(j%2?.093:-.097)]],u=>.004+.033*sin(PI*u),wheat,1,.114);
      }
      knot(-1,3.256,0,accent);
      cravat(4.343,.937,mix(accent,oak,.165),.09);
    }else if(cut==='sail'){
      // 船用短上衣，水手领前尖，后片方展。领上双白条与袖口呼应。
      mantle(cut);
      // 整片水手领裁出前尖和方背，边线与翻领共享相同的环线。
      // 领巾穿进尖端下方，不在翻领上另贴会随肩转动而穿过的条带。
      const tie=mix(accent,hex('a54037'),.636);
      soft([.708*D,0,3.664-H0],[.085,.119,.092],tie,cloth,8);
      for(const s of [-1,1])strip([[3.631,0],[3.518,.078*s],[3.298,.147*s]],u=>.044+.032*u,tie,1,.129);
      cravat(4.396,.827,ink,.051);
    }else if(cut==='pond'){
      // 防水裤沿胸骨上提。背后为两条油蜡皮吊带，胸兜的绣鱼沿水草方向游动。
      const oil=mix(coat,legs,.462),reed=mix(oak,accent,.239);
      for(const sign of [-1,1]){
        strip([[3.726,.454*sign],[4.087,.428*sign],[4.306,.537*sign]],.076,reed,1,.061,flat);
        strip([[3.232,sign*.547],[3.946,-.213*sign],[4.326,-.51*sign]],.077,reed,-1,.044,flat);
        stud(3.787,.441*sign,.058,1,.102);
      }
      bib([[3.084,-.94,.94,.097],[3.28,-.874,.874,.137],[3.441,-.729,.729,.067],
        [3.627,-.58,.58,.047],[3.811,-.559,.559,.046],[3.837,-.519,.519,.044]],1,oil);
      strip([[3.804,-.531],[3.804,.531]],.023,ink,1,.083);
      const fish=mix(oat,piping,.498);
      soft([.678*D,-.053,3.576-H0],[.016,.131,.058],fish,cloth,8);
      strip([[3.572,.093],[3.627,.243]],u=>.012+.029*u,fish,1,.095);
      strip([[3.572,.093],[3.529,.234]],u=>.012+.029*u,fish,1,.095);
      stud(3.59,-.16,.013,1,.094,ink);
      cravat(4.347,.923,linen,.078);
    }else if(cut==='herbs'){
      // 草药师的花瓣小披领、交叉束带和一枝偏心的铃兰。
      mantle(cut);
      cravat(4.394,.871,mix(cream,linen,.713),.06);
      for(const sign of [-1,1]){
        strip([[3.306,.442*sign],[3.60,.479*sign],[3.897,.416*sign]],.048,accent);
        strip([[3.245,.43*sign],[3.749,-.272*sign],[4.176,-.466*sign]],.043,accent,-1);
      }
      for(let i=0;i<4;i++){
        const z=3.443+i*.137;
        strip([[z,-.168],[z+.071,.149]],.014,piping,1,.047);
        strip([[z,.168],[z+.071,-.149]],.014,piping,1,.057);
      }
      knot(-1,3.389,.059,accent);
    }else if(cut==='dune'){
      // 沙海披巾前后交叠，左肩下摆更长。赭红色窄带只缝在折边。
      mantle(cut);
      cravat(4.448,1.271,canvas,.131);
      for(const side of [-1,1]){
        const fold=[[4.171,side*.722],[3.973,side*.445],[3.76,side*.117],[3.608,-side*.405],[3.419,-side*.695],[3.313,-side*.801],[3.26,-side*.822]];
        // 交叉处两层织物留出厚度，末端转入腰带下面。
        const r=z=>(side===1?.182:.09)*smooth((z-3.261)/.415)*smooth((4.213-z)/.352)-.035*smooth((3.385-z)/.118);
        strip(fold,.136,side===1?canvas:accent,1,r);
        strip(fold.map(([z,y])=>[z-.061,y]),.016,coat,1,z=>r(z+.061)+.027);
      }

    }
  }
  function tailoring(style,face,key){
    const bath=key==='bath',indoor=bath||key==='night',soles=[];
    const g=atelier(),{on,sculpt,band,obj,point,seam,soft}=g;
    const {sp,breadth:w,sleeve:r}=style,cut=indoor?key:style.cut;
    const dye=indoor?indoorDyes(style,bath):dyes(style),[indigo,scarf,pants,stitch,linen]=dye;
    const rover=cut==='rover',coach=cut==='coach',dune=cut==='dune',pond=cut==='pond',forest=cut==='warden';
    const leather=hex('77412f'),trim=mix(indigo,shade,.315);
    const winter=cut==='snow',sail=cut==='sail',garden=cut==='herbs',flour=cut==='baker';
    const aH=H.hip,D=1+(w-1)*.603;
    // 贴身短袍。腰围稍收，前襟从胸口搭到皮带内，后襟更宽，保留两处散褶。
    on('chest');
    const chest=(p,a,v)=>{
      const folds=.045*cos(6*a+v*1.046)+.021*sin(11*a+2-v*.57);
      p[0]*=D*(1+folds*.48);p[1]*=w*(1+folds*.75);
      p[2]-=aH;p[2]+=.017*cos(a*3+v);
      return .991+folds*.814;
    };
    const shirt=pond?linen:forest?mix(indigo,shade,.154):flour?mix(indigo,linen,.15):indigo;
    if(indoor){
      // 睡衣、浴衣下片与前襟共用整片布。下摆到髋骨即止，坐下时留在双腿后面。
      const hem=(p,a,v,k)=>{
        const flow=smooth((3.096-p[2])/.619);
        p[2]+=flow*(.105*cos(a)+.037*sin(a*2)-.026*cos(5*a));
        return chest(p,a,sat((k-2)/(trunk.length-1)));
      };
      sculpt([[2.487,.57,.802,.734],[2.505,.613,.836,.899],[2.568,.62,.824,.99],
        [2.775,.602,.798,1.002],...trunk.slice(2)],32,shirt,hem);
      sculpt([[2.546,.627,.837],[2.581,.632,.837]],32,bath?scarf:linen,(p,a)=>hem(p,a,0,2),cloth,true);
    }else sculpt(trunk,32,shirt,chest);
    if(rover){
      const front=[ [.515, .075,3.394],[.575,.064,3.505],[.599,.058,3.572],
        [.558,.054,3.721],[.585,.039,3.91],[.579,.031,4.081],[.529,.024,4.176],[.432,.02,4.268]]
        .map(([x,y,z])=>[x*D,y,z-aH]);
      band(front,.046,[1,0,0],mix(indigo,cream,.134));
      for(let i=1;i<front.length-1;i++){
        const A=front[i],B=front[i+1];
        band([mix(A,B,.21),mix(A,B,.711)].map(v=>add(v,[.019,-.019,0])),.007,[1,0,0],stitch);
      }
    }
    // 裙摆从前襟向后裁两片。前缝留出迈步的开口，内侧保留染色里衬。
    on('pelvis');
    const panelStart=g.count();
    const cutLength=winter?.222:flour?.014:sail?-.408:dune?.157:garden?.186:coach?-.159:0;
    const skirtColor=flour?mix(indigo,pants,.154):pond?pants:indigo;
    function clothAt(a,v,sign,layer){
      const pleat=.048*sin(a*6+.31*sign+.7*v)+.025*sin(a*9+v*.473+sign);
      const p=1-v,opening=pond||flour?.062:dune?.107:sail?.041:.205;
      const t=a+(.019+opening*p*p)*(1-a/PI);
      const up=.053*cos(2*a-.1*sign)+.023*sin(5*a+.46*sign);
      const shift=.013*sign;
      const gap=dune?.179:garden?.089:winter?.084:0;
      const x=cos(t)*((.489+.205*p+(.059+gap)*p*p+pleat*p)*D+layer);
      const flare=garden?.108:pond?-.117:sail?-.069:dune?.065:0;
      const y=sign*sin(t)*((.691+(.271+flare)*p+.032*p*p+pleat*p)*w+layer);
      const notch=garden?.142*abs(sin(a*3))*p**2:dune?.164*sign*cos(a*.5):coach?.181*cos(a*.894):0;
      const z=3.315-v*.015-p*(1.133+cutLength+up+shift-.084*cos(a)+notch);
      return [x,y,z-aH];
    }
    if(pond){
      // 涉水裤从胸前拼进整条裤腰。腰后收进臀围，前中缝不露出里衫。
      const shell=mix(indigo,pants,.56),edge=mix(shell,shade,.225);
      sculpt([[1.925,.361,.528,.738,-.162],[2.047,.494,.666,.891,-.112],
        [2.255,.611,.774,.981,-.066],[2.477,.648,.793,1.032,-.046],
        [2.652,.646,.775,1.015,-.017],[2.849,.591,.732,.948],
        [3.145,.606,.748,.972],[3.207,.623,.757,.903],[3.283,.606,.764,1.012],
        [3.325,.539,.686,.858]],31,shell,(p,a,v)=>{
        p[0]*=D*(1+.018*cos(9*a+v));p[1]*=w;
        p[2]+=.036*sin(4*a+v)-aH;
      });
      sculpt([[3.214,.632,.768],[3.266,.631,.775]],31,edge,(p,a)=>{
        p[0]*=D;p[1]*=w;p[2]+=.036*sin(4*a+.816)-aH;
      },flat,true);
    }else if(!indoor)for(const sign of [-1,1]){
      let last;
      for(const [v,rim,k] of [[.953,-.071,.54],[.532,-.055,.548],[0,-.045,.56],
        [0,0,.867],[.027,.004,.963],[.126,0,1.009],[.292,.003,1.015],[.581,0,.989],[.84,0,.892],[1.053,-.007,.755]]){
        const row=[];
        for(let j=0;j<=26;j++){
          const a=PI*(sign>0?j:26-j)/26;
          const edge=j===0||j===26,shade=.03*sin(a*7+.326);
          row.push(point(clothAt(a,v,sign,rim),mul(skirtColor,k*(edge?.829:1+shade))));
        }
        if(last)seam(last,row,cloth,true);
        last=row;
      }
      const N=p=>unit([p[0],p[1],-.212]);
      const edge=(a,v)=>clothAt(a,v,sign,.014);
      const n=pond||sail||flour?0:winter?17:14;
      for(let j=0;j<n;j++){
        const a=PI*(j+.12)/n,b=PI*(j+.781)/n;
        band([edge(a,.073),edge((a+b)/2,.073),edge(b,.073)],.014,N,stitch);
      }
      for(let j=0;j<(pond||sail||flour?0:6);j++){
        const v=.113+j*.141;
        band([edge(.067,v),edge(.067,v+.081)],.011,N,stitch);
      }
      if(sail||winter){
        const mid=Array.from({length:31},(_,i)=>edge(i*PI/30,.138));
        band(mid,winter?.038:.012,N,winter?linen:cream);
      }
      if(garden&&sign===-1){
        // 一枝沿边缝攀起的小铃兰，枝条与花萼缝进同一片裙褶。
        const stem=mix(stitch,hex('86a36d'),.628);
        const path=u=>.773-.244*sin(PI*u*.897);
        const height=u=>.187+.433*u;
        const leaf=(u,t)=>clothAt(path(u)+t,height(u),sign,.039);
        band(Array.from({length:13},(_,j)=>leaf(j/12,0)),v=>.017-.007*v,N,stem);
        for(const j of [-1,1]){
          const curve=[[0,0],[.064,.162],[.157,.218],[.22,.313]];
          band(curve.map(([u,t])=>leaf(u+.033,t*j)),u=>.007+.051*sin(PI*u),N,stem);
        }
        for(let j=0;j<3;j++){
          const u=.593+.187*j,t=j%2?-.143:.168;
          band([leaf(u,0),leaf(u+.033,t*.54),leaf(u-.036,t)],.012,N,stitch);
          const p=leaf(u-.055,t);
          soft(p,[.052,.036,.041],linen,cloth,7,.206);
          for(const dir of [-1,1])soft(add(p,[.016,dir*.024,-.024]),[.022,.027,.026],cream,cloth,6);
        }
      }
      if(garden||forest){
        for(let i=0;i<4;i++){
          const a=.267+i*.331,v=.126+.082*(i%2);
          const r=.058*(1-.128*i);
          band([edge(a,v),edge(a+.076,v+.044),edge(a+.027,v+.157)],u=>.003+r*sin(PI*u),N,stitch);
          band([edge(a,v),edge(a-.063,v+.031),edge(a-.094,v+.081)],u=>.003+r*.62*sin(PI*u),N,stitch);
        }
      }
    }
    // 宽围裙在腰带上方固定在胸片，下摆沿步伐翻折。胸前的口袋有袋口和折角。
    if(flour){
      on('pelvis','chest',[0,0,0]);
      const linen=hex('e3c99c'),fold=hex('c89f71'),rust=mix(scarf,leather,.284);
      function apron(q,z,out=0){
        const bend=sat((3.28-z)*.8),y=q*(.504+.266*bend)*w;
        const depth=(.523+.414*bend)*D;
        const ripple=(.034*sin(2.527*q*PI)+.011*cos(5.596*q*PI))*bend;
        return [depth*(1-.262*q*q)+ripple+out,y,z-aH+.078*bend*q*q];
      }
      function panel(rows,n){
        let prev;
        for(const [z,width,dye,lift]of rows){
          const ring=[];
          for(let j=0;j<=n;j++){
            const q=width*(2*j/n-1),v=smooth((z-3.105)/.25);
            ring.push(point(apron(q,z,lift),mul(dye,.944+.057*cos(q*PI*2.801)),null,v*.7));
          }
          if(prev)seam(prev,ring,cloth,true);
          prev=ring;
        }
      }
      panel([[2.033,.929,fold,.012],[2.076,.97,linen,.019],[2.129,.987,rust,.018],
        [2.162,1,linen,.018],[2.259,1,linen,.019],[2.587,1,linen,.013],
        [2.863,.99,linen,.032],[3.047,1,fold,.048],[3.292,.944,linen,.038]],18);
      panel([[2.443,.417,fold,.042],[2.479,.543,linen,.068],[2.641,.62,linen,.099],
        [2.825,.57,linen,.089],[2.856,.559,rust,.069]],12);
      band([apron(.03,2.458,.076),apron(.03,2.639,.107),apron(.03,2.824,.098)],.011,[1,0,0],rust);
      for(const d of [-1,1])soft(apron(.537*d,2.806,.109),[.016,.028,.026],leather,flat,6);
    }
    // 滚边搭在腰侧，扣子覆盖皮带的接点。吊带裤用自身的布腰，不另系腰带。
    const panelEnd=g.count();
    const strapped=rover||coach||forest,cinch=garden||dune||flour;
    if(strapped||cinch){
      on('harness');
      const belt=rover||coach?leather:forest?mix(leather,shade,.343):flour?hex('be8057'):scarf;
      const rad=flour?.193:cinch?.101:forest?.024:0;
      sculpt([[3.16,.498,.694,.621],[3.178,.536,.739,.856],[3.206,.542,.741,1.072],
        [3.236,.539,.74,.977],[3.361,.539,.737,.96],[3.387,.539,.737,1.058],[3.406,.492,.673,.678]],
        38,belt,(p,a,v)=>{
          p[0]*=D*(1+rad);p[1]*=w;
          p[2]+=.033*sin(a+.26)-aH;
          if(cinch){
            p[0]+=(flour?.082:.026)*cos(a)**3;
            if(flour)p[1]*=1.072;
            p[2]+=.022*cos(a*5+v)+(dune?.09*sin(a):garden?.084:0);
          }
        },cinch?cloth:flat);
      if(strapped){
        obj('buckle',[.549*D,.025,3.294-aH],[0,0,.043]);
        for(let j=0;j<3;j++){
          const a=.347+.184*j;
          soft([cos(a)*.545*D,-sin(a)*.744*w,3.291-aH], [.018,.022,.022],shade,flat,7);
        }
      }
    }
    if(rover||coach){
      on('harness');
      for(const sign of [-1,1]){
        const x=sign===1?.346:-.311,a=Math.acos(x/.559);
        const y=.756*w*sin(a);
        const cx=.613*D*cos(a);
        band([[.041+sign*.262,.806*w,2.76-aH], [cx,.751*w,2.917-aH],
          [cx+.018,y+.041,3.072-aH],[cx+.007,y+.011,3.249-aH],[cx,y-.002,3.381-aH],[cx*.95,y-.041,3.423-aH]],
          .066,unit([x,1,0]),copper,flat,.012);
      }
      on('bag');obj('satchel',[0,0,0],[0,0,0],[1,1,1]);
    }
    // 绒领进入下巴内侧，前后两道斜褶在胸针下相叠。
    const nape=rover?[]:null,neck=g.count()*3;
    on('collar');
    sculpt([[-.61,.269,.31,.777],[-.382,.39,.417,.817],[-.111,.372,.399,1],
      [.128,.433,.46,1.046],[.361,.521,.574,.941],[.528,.371,.413,.874]],21,
      mix(face.fur,face.light,.651),(p,a,v)=>{
        p[0]*=D;p[1]*=w;p[2]+=.044*cos(5*a+v);
        if(nape&&p[0]<0)nape.push(g.count()*3,-p[0]*.147*pow(-cos(a),1.46),0);
      },flat);
    const neckFold=g.count()*3;
    on('chest');
    if(rover){
      const fold=(p,a,v,j)=>{
        const q=sin(a*5-.416)*.027+.051*cos(a*3+v*1.2);
        const back=pow(max(0,-cos(a)),2.08);
        if(back)nape.push(g.count()*3,p[0]*D*.036*back,-.183*back*(1-smooth((v-.16)/.665)));
        p[0]*=D*(1+q*.586);
        p[1]*=w*(1+q*.279);
        p[2]+=q*.58-.107*cos(a)-.032*sin(a*2)-.087*pow(max(0,cos(a)),11)-aH;
        return .966+q*.56;
      };
      sculpt([[4.315,.436,.645,.662],[4.347,.57,.792,.843],[4.412,.636,.829,1.087],
        [4.516,.645,.824,1.105],[4.549,.58,.792,.944],[4.575,.543,.719,.794],
        [4.618,.568,.732,1.081],[4.674,.551,.698,1.105],[4.751,.497,.616,1.013],[4.754,.387,.502,.685],
        [4.664,.302,.421,.587]],38,scarf,fold);
      obj('pin',[.633*D,-.022,4.262-aH],[.153,-.051,.018],[1.2,1.166,1.181]);
      on('scarf','streamer',[0,0,0]);
      for(const side of [-1,1]){
        let last;
        const n=side===1?12:10;
        for(let i=0;i<=n;i++){
          const v=i/n,h=smooth(v),u=.19+.098*sin(PI*v)+.026*sin(6*v);
          const row=[];
          for(let j=0;j<11;j++){
            const t=j/10*2-1;
            const end=h**4*(.107*sin(3*t+.19*side)+.024*cos(13*t));
            const x=-.026-(1.37+.18*side)*v+end;
            const y=-.063-(side===1?.207:.482)*sin(v*2.232)+t*u;
            const z=-.046-(side===1?.894:1.132)*v+.124*sin(4.96*v+.569*side)+.057*cos(4*t+v*4)+.234*t*v;
            const col=mul(scarf,.944+.097*cos(t*4)+.071*side-.156*(abs(t)>.88));
            row.push(point([x,y,z],col,null,smooth((v-.38)/.41),[.81,.081,.401]));
          }
          if(last)seam(last,row,cloth,true);
          last=row;
        }
      }
    }else overcoat(g,style,dye,chest,indoor,bath);
    // 泡裤的膝部和亚麻袖的肘弯共用上下段的环线，弯折时用两根骨骼一起带动。
    // 贴在坐骨和大腿根内侧的整片裤裆，坐下、弯腰以及迈步时仍连在腰带下。
    on('pelvis');
    sculpt([[-.627,.173,.337,.674,-.093],[-.596,.268,.473,.751,-.1],
      [-.531,.36,.568,.803,-.09],[-.391,.449,.643,.937,-.067],[-.22,.485,.701,.882,-.021],
      [.017,.486,.685,.797,-.021],[.19,.411,.648,.717],[.41,.395,.561,.626]],24,pants,
      (p,a,v)=>{
        p[1]*=w;p[0]*=D*(1+v*.02*cos(a*4));
        // 防水裤、短水手衫和骑装不盖住臀部。后片多留出臀围和折进裆底的弧度。
        if(pond||sail||coach||indoor)p[0]-=.268*max(0,-cos(a))**2*sin(PI*sat(v*1.127))**2;
      });
    // 眼前能看清的掌背只取这只动物本身的毛、耳根和趾色。蹄面偏冷，
    // 涉水的趾尖透亮，羽趾有层叠鳞片。旱獭、海獭和狐的短袜比前臂深。
    const groundhog=sp==='marmot',bird=face.kind==='bird';
    const boot=face.kind==='hoof'||face.kind==='equine'||face.kind==='boar';
    const wet=['fish','amphibian','cephalopod','crustacean','marine'].includes(face.kind);
    const masked=groundhog||sp==='otter'||sp==='fox'||sp==='meerkat';
    const bloom=face.kind==='rodent'||face.kind==='primate'||face.kind==='bat';
    const inner=mix(face.light,hex('ca897a'),.671);
    const nail=mix(face.dark,hex('4b3330'),boot?.32:.18);
    const handCoat=mix(face.fur,face.light,masked?.09:wet?.3:.164);
    const pawBody=masked?mix(handCoat,nail,groundhog?.367:.295):handCoat;
    const pawLight=mix(face.light,face.fur,face.kind==='feline'?.112:.362);
    const digit=bird?mix(pawLight,hex('d58a45'),sp==='penguin'?.13:.49):
      masked?mix(nail,pawBody,.483):boot?mix(pawLight,handCoat,.46):
      bloom?mix(pawLight,inner,.278):pawLight;
    const seamShade=boot?.204:wet?.108:bloom?.167:.143;
    const thickness=1+(w-1)*.59;
    // 掌垫沿毛色过渡。猫科以暖粉为底，犬、熊的掌面保留深色；羽趾和蹄不套用。
    const palms=[];
    const cushion=face.kind==='feline'?mix(hex('dc8b82'),pawBody,.144):
      face.kind==='canine'||face.kind==='bear'?mix(hex('845751'),pawBody,.326):null;
    for(let i=0;i<2;i++){
      const side=i?1:-1,k=i?'R':'L';
      on('boot'+k);
      if(indoor){
        const from=3*g.count();
        indoorFoot(g,style,face,dye,bath,side,thickness);
        soles.push([from,3*g.count()]);
      }else obj('boot',[0,0,0],[0,0,0],[1,side*thickness,1]);
      on('leg'+k);
      sculpt([[indoor?-1.032:-.844,.182,.177,.675],[-.674,.197,.203,.991],[-.403,.201,.21,1.04],
        [-.273,.242,.251,.941],[-.083,.263,.251,.756]],14,pawBody,(p,a)=>{p[2]+=.018*sin(4*a);},flat);
      const thigh=H.thigh;
      on('thigh'+k,'leg'+k,[0,0,thigh]);
      // 骑手紧腿裤、沙地灯笼裤和涉水裤保留膝部余量，伸腿时肘膝环线仍相连。
      const ease=flour?1.069:sail?.944:dune?1.111:coach?.894:pond?.986:garden?.907:1;
      const foldPant=(p,a,v)=>{
        const f=.061*cos(5*a+v*3.247+side)+.035*sin(9*a+v*3.78);
        p[0]*=ease*D*(1+f);p[1]*=w*(1+f*.61);
        if(!rover){
          const knee=smooth((v-.045)/.17)*smooth((.648-v)/.259);
          const balloon=dune?.135:garden?-.123:coach?-.132:pond?-.083:sail?-.106:winter?.056:0;
          p[0]*=1+balloon*knee;
          p[1]*=1+balloon*knee*.734;
          if(dune||winter)p[1]+=side*.05*knee;
          if(pond||sail){
            const cuff=smooth((.164-v)/.142);
            p[0]+=.039*cos(a)*cuff;p[1]+=.033*sin(a)*cuff;
            p[2]-=(pond?.108:.076)*cuff;
          }
        }
        p[2]+=.032*sin(a*2+side*v*1.65)+.022*cos(a*5+side+v*3.99);
        return .972+f*.96+.038*cos(a);
      };
      sculpt([[-1.364,.194,.186,.793,0,0,1],[-1.314,.268,.249,.95,0,0,1],
        [-1.265,.303,.297,.812,0,0,1],[-1.221,.394,.352,1,0,side*.019,1],
        [-1.119,.449,.373,1.033,0,side*.025,.836],[-1.021,.459,.406,1.01,.023,side*.033,.453],
        [-.889,.436,.429,.953,.003,side*.043,.19],[-.789,.484,.446,1,.043,side*.017,0],
        [-.629,.464,.436,1.063,.03],[-.428,.426,.417,.966,-.008],[-.165,.413,.382,.858],
        [.059,.417,.371,.73],[.201,.333,.296,.74]],22,pants,foldPant);
      on('leg'+k);
      if(indoor){
        // 浴裤末端落在膝下。睡裤宽松，踝处束进两条罗纹，外翻的棉袜边从下方托住它。
        const folds=(p,a,v)=>{
          const fold=.032*sin(5*a+v*3)+.024*cos(3*a+side*v);
          p[0]*=thickness*(1+fold);p[1]*=thickness*(1+fold*.903);
          p[2]+=.025*cos(a*2+side*v);
        };
        if(bath){
          sculpt([[-.371,.217,.227,.787],[-.342,.279,.28,.903],[-.269,.316,.333,1.014],
            [-.211,.346,.339,1.009],[-.129,.33,.332,.88]],18,pants,folds);
          sculpt([[-.319,.319,.325],[-.292,.333,.338]],18,linen,(p,a)=>folds(p,a,.227),cloth,true);
        }else{
          sculpt([[-.871,.184,.197,.781],[-.837,.281,.264,.935],[-.793,.302,.278,1.052],
            [-.694,.282,.262,.896],[-.579,.263,.273,.917],[-.442,.289,.282,1.004],
            [-.329,.328,.327,.951],[-.179,.341,.358,1.012],[-.11,.314,.293,.847]],18,pants,folds);
          const rib=(p,a,v)=>{
            p[0]*=thickness*(1+.016*cos(13*a));p[1]*=thickness;
            p[2]+=.025*sin(a+side*v+.24);
          };
          sculpt([[-1.108,.184,.179,.791],[-1.002,.223,.229,.924],[-.859,.221,.235,1.02],
            [-.807,.229,.242,.944],[-.77,.248,.269,1.032],[-.702,.244,.268,.937],
            [-.674,.203,.218,.811]],21,linen,rib);
          for(const z of [-.749,-.787])
            sculpt([[z,.254,.274],[z+.017,.255,.274]],21,scarf,(p,a)=>rib(p,a,.793),cloth,true);
          sculpt([[-.778,.317,.302],[-.744,.313,.297]],18,linen,(p,a)=>folds(p,a,.291),cloth,true);
        }
      }else if(rover){
        sculpt([[-.486,.225,.231,.744],[-.451,.311,.315,1.013],[-.392,.303,.314,.968],
          [-.348,.307,.311,.882],[-.304,.329,.324,1.047],[-.248,.261,.261,.797]],17,
          mix(pants,shade,.111),(p,a)=>{p[2]-=.047*cos(a*2+side*.9);p[1]*=w;});
      }else{
        // 靴底仍按实物网格落地，护腿由小腿带动，筒口单做一圈翻边。
        const tall=pond||coach,wrap=dune||garden,folded=sail||winter;
        const gaiter=tall?mix(leather,shade,pond?.616:.25):wrap?mix(linen,scarf,.253):
          folded?linen:mix(pants,shade,.248);
        const high=tall?.122:wrap?.198:.211;
        const lip=(p,a,v)=>{
          p[0]*=thickness;p[1]*=thickness;
          p[2]+=.019*sin(3*a+v+.349)+.032*side*sin(a)+(tall?.066*cos(a)*v:0);
        };
        sculpt([[-.774,.219,.236,.776],[-.732,.286,.297,.793],[-.514,.298,.313,.944],
          [-.43,.32,.33,.861],[-high-.133,.319,.326,.912],[-high-.111,.357,.352,.957],
          [-high-.043,.363,.363,1.056],[-high,.301,.315,.909],[-high+.045,.251,.253,.756]],
          17,gaiter,lip,tall?flat:cloth);
        if(tall||wrap||sail){
          const trim=tall?mix(stitch,leather,.517):mix(gaiter,indigo,.68);
          for(const [z,r]of wrap?[[-.452,.341],[-.327,.352]]:[[-high-.081,.374]]){
            sculpt([[z,r,r],[z+.038,r,r]],17,trim,(p,a)=>{
              lip(p,a,.821);
              if(wrap)p[2]+=.068*side*cos(a);
            },cloth,true);
          }
        }
      }
      const upper=H.upper*r,palm=H.paw*r,arm=(H.lower-H.paw)*r;
      on('arm'+k,'sleeve'+k,[0,0,upper]);
      const lining=g.count(),shorten=min(1,(arm-.319)/.414);
      const twist=a=>.026*sin(a+side+.49)+.011*cos(4*a);
      const fSleeve=(p,a,v,j)=>{
        const f=.036*cos(a*5+side*.421+v*3.17)+.019*sin(a*3-1.31*v)+.012*cos(7*a+.64);
        p[0]*=thickness*(1+f);p[1]*=thickness*(1+f);
        const crumple=r*(.019*sin(3*a+side)+.016*sin(5*a+v*3.67));
        if(j<3){
          const hem=.258+twist(a);
          const end=arm-.319+crumple;
          p[2]=-upper-arm+hem*shorten+(end-hem*shorten)*[0,.29,.561][j];
        }else p[2]+=crumple;
        return .978+f*.83;
      };
      if(bath){
        // 短袖露出的腕毛仍由原来的肘腕两段骨架带动。环序和握柄弯肘共用，袖边单独卷在上臂。
        sculpt([[-upper-arm-.081,.152,.147,.867,0,0,1],
          [-upper-arm+.028,.187,.186,1,0,0,1],[-upper-arm+.217,.191,.198,1,0,0,1],
          [-upper-.339,.213,.214,1,0,0,1],[-upper-.165,.219,.22,1,0,0,.939],
          [-upper-.102,.218,.221,1,0,0,.728],[-upper-.015,.224,.224,1,0,0,.514],
          [-upper+.104,.216,.212,1,0,0,.274],[-upper+.17,.235,.231,1,0,0,.092],
          [-upper+.262,.227,.231],[-upper+.433,.229,.231],[-.119,.234,.232],[.09,.213,.213],[.209,.151,.154]],18,
        pawBody,(p,a,v)=>{
          p[0]*=thickness;p[1]*=thickness;
          return mul(mix(pawBody,digit,.155*(1-smooth(v*1.921))),.96+.039*cos(a*3+v));
        },flat);
      }else sculpt([[-upper-arm,.225,.223,.813,0,0,1],
        [-upper-arm,.241,.249,.982,0,0,1],[-upper-arm,.253,.269,.911,0,0,1],
        [-upper-.319,.296,.312,.991,0,0,1],[-upper-.158,.33,.325,1.027,0,0,.939],
        [-upper-.099,.31,.318,.946,0,0,.728],[-upper-.012,.337,.342,1.016,0,0,.514],
        [-upper+.108,.291,.286,.948,0,0,.274],[-upper+.17,.302,.302,1.032,0,0,.092],
        [-upper+.264,.273,.277,.989],[-upper+.46,.248,.246,.981],
        [-.136,.276,.273,.94],[.081,.21,.209,.863],[.214,.151,.153,.794]],
        18,indoor?indigo:linen,fSleeve,cloth,'base');
      on('arm'+k);
      const deep=indoor?.184:winter?.176:sail?.075:pond?-.108:flour?-.071:dune?.103:coach?-.156:garden?.109:0;
      const capTone=coach||pond||flour?linen:garden?mix(scarf,indigo,.353):indigo;
      const sleeveCap=(p,a,v)=>{
        p[0]*=thickness;p[1]*=thickness;
        if(!rover){
          const gathering=.5-.5*cos(T*v);
          const taper=(flour?.138:garden?.109:pond?-.047:coach?-.098:winter?.082:0);
          const crease=(flour||garden?.058:.018)*cos(8*a+v)*sin(PI*v);
          const fit=forest||sail||dune||garden;
          const amount=(1+taper*gathering+crease)*(fit?1-.177*smooth(v*1.992):1);
          p[0]*=amount;p[1]*=amount;
        }
        const lip=(1-v)*(.064*side*sin(a)+.015*cos(3*a+.14)-.013*sin(2*a-.32));
        p[2]-=lip;
        // 袖窿内侧垂下的一小段折返衬里，转臂时能看到弧线接回内衣。
        if(v<.302){
          const sag=.5+.5*cos(a+.34*side);
          const under=(1-smooth(v/.302))*sag;
          p[2]+=.033*under;
          p[0]*=1-.054*under;p[1]*=1-.048*under;
        }
      };
      const edged=sail||garden||winter||dune||flour||bath;
      const braid=bath?scarf:sail||winter?linen:flour?indigo:stitch;
      // 包边织在袖山网格中。旧的两根独立布条与圆弧相交，侧看时亮成整圈。
      const cap=[[-.294-deep,.206,.212,.76],[-.361-deep,.251,.256,.805],[-.377-deep,.305,.308,.872],
        [-.354-deep,.327,.33,.997],[-.283-deep,.334,.337,1.024],[-.117,.349,.356,1.021],[.044,.354,.371,1.007],
        [.166,.318,.31,.987,0,-.029*side],[.253,.243,.24,.929,0,-.075*side],
        [.31,.143,.147,.906,0,-.082*side],[.318,.064,.081,.886]];
      const shell=[],seams=[],eased=[];
      for(let j=0;j<cap.length;j++){
        shell.push(cap[j]);eased.push(j/10);seams.push(false);
        if(j!==3||!edged)continue;
        for(const r of [.21,.302,.567,.672]){
          shell.push(cap[j].map((n,k)=>n+(cap[j+1][k]-n)*r));
          eased.push((j+r)/10);
          seams.push(r===.302||r===.567);
        }
      }
      sculpt(shell,20,capTone,(p,a,v,j)=>{
        sleeveCap(p,a,eased[j]);
        if(seams[j])return mul(braid,.91+.067*cos(13*a+.45));
      });
      if(!bath){
        on('sleeve'+k);
        const cuff=-arm+.024;
        const lip=indoor?indigo:forest||coach?leather:winter?linen:pond?mix(indigo,pants,.321):sail?indigo:
          garden?scarf:dune?mix(pants,scarf,.329):flour?mix(indigo,linen,.297):mix(indigo,pants,.219);
        const rolled=(p,a,v)=>{
          p[2]+=.017*sin(a+side+v*.49)+.007*cos(3*a-.36);
          // 掌侧松开，让上卷的布边顺腕部向手背回收。
          const cuffRound=1+.022*sin(2*a+.47)*sin(PI*v)-.024*cos(a+.63*side)*(1-v);
          p[0]*=cuffRound;p[1]*=cuffRound;
          p[0]*=thickness;p[1]*=thickness;
          if(rover)return;
          // 肘下的皮护腕、保暖绒口和烘焙师的翻卷袖都止于腕骨，握持空间不变。
          const slack=smooth((v-.521)/.25);
          const fold=flour?.079:winter?.081:dune?.023:0;
          const form=1+slack*(fold+(winter?.028*sin(11*a):0));
          p[0]*=form;p[1]*=form;
          p[2]+=slack*(forest?.027:coach?.024:pond?.013:flour?.022:0);
        };
        const rimRows=[[cuff+.051,.162,.169,.83],[cuff+.012,.188,.19,.874],
          [cuff+.005,.216,.22,.925],[cuff+.028,.242,.245,1.01],
          [cuff+.089,.259,.261,1.041],[cuff+.126,.264,.265,1.013],
          [cuff+.154,.263,.26,.977],[cuff+.168,.263,.262,.986],
          [cuff+.182,.261,.264,1.014],[cuff+.203,.25,.249,.963],[cuff+.213,.218,.222,.886]];
        // 袖边和衣片共用表面。细窄贴边沿原来的经线弯折，近看仍能分辨皮毛、衬衣和缝线。
        const stripe=sail||indoor?linen:forest||coach?mix(leather,stitch,.59):
          mix(linen,stitch,.553);
        const sailorPiping=mix(lip,linen,.34);
        const sewn=[],phase=[],accent=[];
        for(const [j,row] of rimRows.entries()){
          sewn.push(row);phase.push(j/10);accent.push(0);
          if(j!==3&&!(sail&&j===4))continue;
          const next=rimRows[j+1],length=next[0]-row[0];
          const hem=j===3?.022:.01;
          for(const dz of [-.007,0,.011,.018]){
            const t=(hem+dz)/length;
            sewn.push(row.map((u,i)=>u+(next[i]-u)*t));
            phase.push((j+t)/10);accent.push(dz===0||dz===.011?1:-1);
          }
        }
        sculpt(sewn,24,lip,(p,a,v,j)=>{
          const q=phase[j];
          rolled(p,a,q);
          p[2]=-arm+(p[2]+arm)*shorten;
          if(accent[j]===1)return mul(sail&&q>.4?sailorPiping:stripe,.872+.085*cos(12*a+3.13*v));
          const faded=.906+.066*cos(a*3+q*1.67)+.028*sin(9*a+q);
          return mul(lip,sewn[j][3]*faded*(accent[j]<0?.914:1));
        },coach||forest?flat:cloth,'top');
        // 外层卷边和下一段里袖共用一圈拓扑；24 针平摊到 18 针，转腕时没有两块穿过彼此的布。
        g.sleeveJoin(g.count()-24,lining,cloth,upper);
      }
      // 手腕露出本体毛色，指根从掌心平顺收进去，拇指位于握持面前方。
      on('paw'+k);
      const wide=(.818+.182*thickness)*sqrt(r);
      const folded=[];
      if(cushion)palms.push({start:g.count()*3});
      const claw=(p,a,v,row)=>{
        const w=.042*cos(a*5+side*1.009);
        p[0]*=wide;p[1]*=wide;
        const q=smooth((v-.317+w+.156*smooth((cos(a)-.261)/.62))/.601);
        const fold=.5+.5*cos(5*a-.63*v);
        const hollow=smooth((.485-v)/.396);
        const plait=(row===2||row===3)?.039*cos(4*a-.32):0;
        const base=mul(mix(digit,pawBody,q),.954+.062*sin(PI*v)+plait-
          hollow*(.065+.161*fold)+.026*cos(3*a-v));
        if(!cushion)return base;
        // 环握时掌端正对杆，原来朝内的侧面转到了轮廓外。把中央软垫压进指根间，
        // 仅给接触物体的端面留一层暖色。托杯或摊手时维持原来的掌心和趾垫。
        if(row<6)folded.push(...(row?base:mix(base,cushion,.51)));
        const pad=smooth((.287-abs(v-.42)+.026*cos(5*a))/.143)*smooth((-side*sin(a)-.548)/.378);
        return mix(base,cushion,pad*.808);
      };
      // 趾背由两节和一段斜入掌心的根部组成。亮处沿毛向分开，横纹只落在弯曲内侧。
      const furTip=(tip,thumb=false,idx=0)=>(p,a,v,row)=>{
        const flow=a+.17*idx;
        const fuzz=.052*cos(flow*3-v*.7)+.022*cos(flow*5+v*1.7);
        const fur=thumb?.873*smooth((v-.134-fuzz)/.655):.774*smooth((v-.311-fuzz)/.67);
        const root=thumb?.116:.134;
        const hollow=smooth((v-.628)/.39);
        const padColor=masked?mix(digit,nail,.342):bloom?mix(tip,inner,.142):tip;
        const base=mix(padColor,pawBody,fur);
        const weight=.955+.051*sin(PI*v)-root*hollow+
          .042*cos(3*flow-v*2.041)+.015*cos(6*flow+idx*.692);
        let coat=mul(base,weight);
        // 以角质或纤维收住趾尖，不给鸟、鱼或食草动物画猫掌。
        const tipTone=boot?mix(nail,pawBody,.167):bird?mix(cream,nail,.192):
          wet?mix(tip,face.light,.178):mix(digit,face.light,masked?.068:.211);
        coat=mix(coat,tipTone,smooth((.354-v+fuzz*.42)/.284)*(boot?.87:wet?.31:.426));
        // 指节折入虎口的暗面与趾背的浅毛分开，不在接合处描黑边。
        const dorsal=(thumb?-1:1)*side*sin(a);
        const crest=smooth((dorsal-.021)/.917)*smooth((.767-v)/.398);
        if(thumb){
          const sheen=.932+.115*cos(PI*(v-.45));
          const blade=crest*smooth((.416-v+fuzz*.39)/.284);
          if(masked||bloom||bird){
            const keratin=masked?mix(nail,inner,.221):mix(tipTone,nail,bird?.178:.206);
            coat=mix(coat,keratin,.644*blade);
          }
          coat=mul(coat,sheen*(1+.106*crest));
          if(masked||bloom)coat=mix(coat,mix(inner,pawLight,.363),crest*(.096+.162*smooth((.46-v)/.41)));
        }
        if(!cushion||thumb)return coat;
        const pad=smooth((.302-abs(v-.304)+.023*cos(2*a))/.174)*smooth((-side*sin(a)-.489)/.482);
        return mix(coat,cushion,.849*pad);
      };
      const joint=(thumb,j)=>(c,a,row)=>{
        const across=side*sin(a),ridge=.5+.5*cos(a*2-.26);
        const half=.5+.5*sin(a*3+.873*side+.87*j);
        const fold=thumb?row===3:row===2;
        const dip=fold?seamShade*(.47+.53*half)*(.62+.38*ridge):0;
        const raised=bird?(row===1||row===3?.019:-.027):
          (row===1?.068:row===4?.028:.01)*(.647+.353*ridge);
        const light=1+raised-dip+.024*(half-.5);
        for(let i=0;i<3;i++)c[i]*=light;
        return (row===1?.85:row===2||row===3?1:.76)*(.79+.21*abs(across));
      };
      sculpt([[-palm-.177,.131,.123,.737],[-palm-.144,.199,.15,.991],[-palm-.071,.221,.174,1.024],
        [-palm,.232,.191,1.016],[-palm+.115,.223,.187,1.017],[-palm+.206,.189,.168,.916],
        [.067,.181,.184],[.186,.168,.172,.819]],16,digit,claw,flat);
      if(cushion)palms[i].target=Float32Array.from(folded);
      for(let j=-1;j<=1;j++){
        on('finger'+k+(j+1));
        const ln=(j===-1?.92:j===0?1:.95)*sqrt(r),brush=mix(digit,face.fur,.028*(1-j));
        sculpt([[-.263*ln,.038,.041,.811],[-.231*ln,.081,.098,.957,0,-side*.026],
          [-.171*ln,.089,.112,.991,0,-side*.022],[-.092*ln,.09,.122,.998],
          [-.023*ln,.087,.111,1.015],[.057,.079,.076,.912]],10,brush,furTip(brush,false,j),flat,false,joint(false,j));
      }
      on('thumb'+k);
      sculpt([[-.254,.036,.039,.817],[-.219,.098,.087,.992],[-.135,.118,.117,1.017],
        [-.04,.11,.132,1.031],[.04,.101,.104,.984],[.106,.071,.066,.892]],12,digit,furTip(digit,true),flat,false,joint(true,2));
    }
    const result=g.finish();
    // 触肤的趾尖、羽趾鳞片与掌背各有自己的生长方向。直接复用角色的三维衣料坐标，
    // 静态记录原始横截面和趾尖到腕的弧长索引。整圈连续，不切 UV 缝；转腕时不随相机爬行。
    // 同一只手的分段共享整数区间，每两格一个面料值，以免跨指节插值串色。
    const code=bird?44:boot?48:wet?52:bloom&&!groundhog?40:36;
    const {linen:skin,P:rest,muscle,slots}=result;
    const surfaces=slots.map(name=>/^(finger|thumb|paw)[LR]/.test(name)?code+(name.startsWith('paw')?2:0):0);
    for(let j=0;j<muscle.length;j++){
      const id=surfaces[muscle[j]];
      if(!id)continue;
      const k=3*j;
      skin[k]=rest[k];skin[k+1]=rest[k+1];skin[k+2]=rest[k+2]+id;
    }
    result.outfit=key;
    if(indoor)result.soles=soles;
    if(cushion)result.palms=palms;
    result.throat={start:neck,end:neckFold};
    if(nape)result.nape={neck,fold:neckFold,shifts:Float32Array.from(nape)};
    if(g.mantle)result.mantle={hem:g.mantle.hem,points:Float32Array.from(g.mantle.points)};
    result.apron=gatherPanel(result,panelStart,pond||indoor?panelStart:panelEnd);
    return result;
  }
  // 上臂后摆推开同侧后襟，端杯和滑翔提起袖山。内外布和缝边一起折。
  // 胸前扣、帽根和脊背中央保留承重点，不随肘部翻面。
  function elbowLift(arm,axis){
    const v=arm[3],r=max(0,v[0]*axis[0]+v[1]*axis[1]+v[2]*axis[2]);
    return r*r;
  }
  function shoulderLift(arm,axis){
    const v=arm[3];
    return smooth((.891-v[0]*axis[0]-v[1]*axis[1]-v[2]*axis[2])/.647);
  }
  function spreadMantle(f,points,pos,nrm,s){
    const B=f.rig.bones,X=B.chest[1],Y=B.chest[2],Z=B.chest[3];
    const left=elbowLift(B.armL,X),right=elbowLift(B.armR,X);
    const armL=shoulderLift(B.armL,Z),armR=shoulderLift(B.armR,Z);
    for(let u=0;u<points.length;u+=4){
      const j=points[u],w=points[u+1],side=points[u+2],b=side<0?left:right;
      const forward=points[u+3]*(side<0?armL:armR);
      const rear=w*(.108+.982*b)-.213*forward;
      const outward=side*(w*(.033+.151*b)+.217*forward),lift=.201*b*w+.451*forward;
      const nx=nrm[j]*X[0]+nrm[j+1]*X[1]+nrm[j+2]*X[2];
      const nz=nrm[j]*Z[0]+nrm[j+1]*Z[1]+nrm[j+2]*Z[2];
      const turn=.396*w*b;
      for(let i=0;i<3;i++){
        pos[j+i]+=s*(-X[i]*rear+Y[i]*outward+Z[i]*lift);
        nrm[j+i]+=turn*((nz-nx)*X[i]-(nz+nx)*Z[i]);
      }
    }
  }
  // 两片前摆沿同侧股骨展开。坐下时折到膝上，屈膝时给裤腿留余量。
  // 布边、花线、口袋和面料使用同一个解析折面，腰线及背面的接缝仍固定在髋部。
  function gatherPanel(t,from,to){
    const v=[],p=t.P;
    for(let i=from*3;i<to*3;i+=3){
      const x=p[i],y=p[i+1],drop=.938-p[i+2];
      if(drop<=0||x<-.083)continue;
      const front=smooth((x+.083)/.504);
      const slide=smooth((abs(y)-.421)/.451);
      const side=smooth((y+.241)/.482);
      const u=min(1.574,drop);
      v.push(i,front,slide,side,u);
    }
    return Float32Array.from(v);
  }
  function drape(f,t,pos,nrm,s){
    const p=t.apron;
    if(!p.length)return;
    const B=f.rig.bones.pelvis,X=B[1],Y=B[2],Z=B[3],style=f.rig.style;
    const a=R.math.local(B,mul(f.knees[0],1/s)),b=R.math.local(B,mul(f.knees[1],1/s));
    const r=style.cut==='dune'?.658:style.cut==='coach'?.473:.578;
    const offset=style.cut==='rover'?.384:.255;
    const u=max(0,Math.atan2(a[0],-a[2])-offset),v=max(0,Math.atan2(b[0],-b[2])-offset);
    if(u+v<.002)return;
    const left=min(1.22,u),right=min(1.22,v);
    const h0=max(0,a[2]+r-.102),h1=max(0,b[2]+r-.102);
    const l0=smooth((left-.284)/.867),l1=smooth((right-.284)/.867);
    for(let i=0;i<p.length;i+=5){
      const j=p[i],front=p[i+1],wing=p[i+2],side=p[i+3],drop=p[i+4];
      const angle=left+side*(right-left),lift=l0+side*(l1-l0);
      const height=h0+side*(h1-h0),k=front*min(1,drop);
      const forward=k*(.321*angle+.114*lift)*(.546+.454*drop);
      const outward=wing*(t.P[j+1]<0?-1:1)*drop*(.064*angle+.088*lift);
      const fold=(t.P[j]-.667)*.737;
      const up=front*lift*(.921*drop+min(1,drop*2.341)*(height-.742+fold)-.057*drop*drop-.053*wing);
      const r=front*lift*smooth(drop/.537);
      const nx=t.N[j],nz=t.N[j+2],dnx=-r*(nx+nz),dnz=r*(nx-nz);
      for(let c=0;c<3;c++){
        pos[j+c]+=(forward*X[c]+outward*Y[c]+up*Z[c])*s;
        nrm[j+c]+=dnx*X[c]+dnz*Z[c];
      }
    }
  }
  // 操作低处的器具时，脚底不动，靴筒自踝上弯向小腿。护腿下端逐渐收进靴口。
  function flexBoot(f,t,pos,nrm,s,u,walking=false){
    const B=f.rig.bones;
    const slots=t.bootBlocks||=['L','R'].map(tag=>{
      const foot=t.slots.indexOf('boot'+tag),leg=t.slots.indexOf('leg'+tag);
      const rows=[];
      for(let j=0;j<t.muscle.length;j++){
        const k=t.muscle[j];
        if(k===foot&&t.P[j*3+2]>.262)rows.push(j*3);
        else if(k===leg&&t.P[j*3+2]<-.361)rows.push(-j*3);
      }
      return rows;
    });
    for(let i=0;i<2;i++){
      const tag=i?'R':'L',foot=B['boot'+tag],leg=B['leg'+tag],shin=leg[3],heel=f.ankles[i];
      const normal=cross(foot[3],shin),q=sqrt(normal[0]**2+normal[1]**2+normal[2]**2);
      const bend=walking?u:smooth((q-.184)/.307)*u;
      if(bend<.00001||q<.00001)continue;
      const ax=normal[0]/q,ay=normal[1]/q,az=normal[2]/q;
      const c=walking?R.math.dot(foot[3],shin):sqrt(max(0,1-q*q)),d=1-c;
      for(const p of slots[i]){
        const j=abs(p);
        if(p<0){
          const r=bend*.322*smooth((-t.P[j+2]-.365)/.207),x=t.P[j]*r*s,y=t.P[j+1]*r*s;
          for(let l=0;l<3;l++)pos[j+l]-=x*leg[1][l]+y*leg[2][l];
          continue;
        }
        const w=bend*smooth((t.P[j+2]-.262)/.515)*smooth((.582-t.P[j])/.237);
        if(!w)continue;
        // 跑步时以踝点为铰链，脚掌不动，沿着小腿旋转靴口。按照半角正切分配
        // 每一圈的旋转，避免屈膝时把皮革和法线直接线性压扁。
        const a0=walking?w*q/max(.0001,2-w*d):0;
        const sn=walking?2*a0/(1+a0*a0):w*q,cv=walking?sn*a0:w*d;
        const x=pos[j]-heel[0],y=pos[j+1]-heel[1],z=pos[j+2]-heel[2],g=x*ax+y*ay+z*az;
        pos[j]+=cv*(g*ax-x)+sn*(ay*z-az*y);
        pos[j+1]+=cv*(g*ay-y)+sn*(az*x-ax*z);
        pos[j+2]+=cv*(g*az-z)+sn*(ax*y-ay*x);
        const a=nrm[j],b=nrm[j+1],h=nrm[j+2],m=a*ax+b*ay+h*az;
        nrm[j]+=cv*(m*ax-a)+sn*(ay*h-az*b);
        nrm[j+1]+=cv*(m*ay-b)+sn*(az*a-ax*h);
        nrm[j+2]+=cv*(m*az-h)+sn*(ax*b-ay*a);
      }
    }
  }
  // 掌心从下托住木柄，三指和拇指向两侧弯。沿用掌垫、腕骨与四只指头原来的圈线，
  // 保持袖口和掌根连续，正面让出铜钉。单位为 Z，花房木柄大小不随手掌缩放。
  const gripAngle=[-1.133,-.47,.209,2.967];
  // 推进时各趾先在轴头外围分开。握稳后虎口从食指这一侧长出，指尖顺棱回扣。
  const gripFold=[.204,.066,0,-.072,-.166,-.304];
  const gripThumb=[-.237,-.068,0,.087,.144,.194];
  const gripTip=[.059,.012,-.021*K,-.119,-.206,-.304];
  const gripSize=[.104,.051,0,-.016,-.057,-.099];
  const gripCurve=[-.89,-.357,.032,.684,.919,.717];
  const gripLoose=[.089,.075,.054,.036,.016,0];
  const gripWidth=[.041,.098,.112,.122,.111,.076],thumbWidth=[.039,.087,.117,.132,.104,.066];
  const gripDrop=[0,0,0,.014,.043,.107];
  const palmArc=[-.138,-.175,-.226,-.308,-.409],palmInset=[-.013,-.033,-.1,-.16,-.229];
  const palmThick=[.077,.141,.193,.223,.215],palmWidth=[.191,.261,.295,.315,.308];
  function gripRings(t){
    const names=['fingerL0','fingerL1','fingerL2','thumbL','pawL'];
    return names.map(name=>3*t.muscle.indexOf(t.slots.indexOf(name)));
  }
  function gripNormals(pos,nrm,start,count,rows,ease){
    const step=count*3;
    for(let row=0;row<rows;row++){
      const base=start+step*row;
      for(let k=base;k<base+step;k+=3){
        const prev=k===base?k+step-3:k-3,next=k+3===base+step?base:k+3;
        const a=row?k-step:k,b=row+1<rows?k+step:k;
        const x=pos[next]-pos[prev],y=pos[next+1]-pos[prev+1],z=pos[next+2]-pos[prev+2];
        const u=pos[b]-pos[a],v=pos[b+1]-pos[a+1],w=pos[b+2]-pos[a+2];
        const dx=y*w-z*v,dy=z*u-x*w,dz=x*v-y*u;
        const s=1/sqrt(max(1e-10,dx*dx+dy*dy+dz*dz));
        const q=ease*(!row?.61:row===rows-1?.31:.828);
        const nx=nrm[k]*(1-q)+dx*s*q,ny=nrm[k+1]*(1-q)+dy*s*q,nz=nrm[k+2]*(1-q)+dz*s*q;
        const m=1/sqrt(max(1e-10,nx*nx+ny*ny+nz*nz));
        nrm[k]=nx*m;nrm[k+1]=ny*m;nrm[k+2]=nz*m;
      }
    }
  }
  // 抬头时后领落在肩线上，缩颈时后颈的绒毛被围巾压低，两道褶随之向后、向下铺开。
  // 在胸廓坐标内量头颈位移，俯身、蹲坐和游泳都沿用同一组衣片。
  function settleScarf(f,t,pos,nrm,s){
    const {collar,chest}=f.rig.bones;
    const x=R.math.local(chest,collar[0])[0];
    const retreat=smooth((.053-x)/.078),deep=smooth((-.049-x)/.062);
    const compression=retreat+1.146*deep,drape=.358+.642*retreat;
    const {neck,fold,shifts:a}=t.nape;
    for(let j=0;j<a.length;j+=3){
      const k=a[j],back=k<fold,U=back?collar[1]:chest[1];
      const dx=a[j+1]*s*(back?compression:drape+.916*deep),dz=a[j+2]*s*drape;
      for(let i=0;i<3;i++)pos[k+i]+=U[i]*dx+chest[3][i]*dz;
    }
    if(retreat)gripNormals(pos,nrm,neck,21,6,retreat*.691);
    gripNormals(pos,nrm,fold,38,11,drape*.611);
  }
  // 肘弯的上下两头都以最后一次蒙皮得到的位置为准。沿同一条布纹从前臂接到上臂。
  // 手臂收紧时，内弯实际可用的布长比外侧短；给每根经线各自算弧长，避免内圈互换次序。
  const elbowSeams=[.148,.274,.391,.495,.606,.723,.853];
  const elbowDarts=[.003,.013,-.011,.002,.017,-.009,.005];
  function drapeSleeve(f,t,pos,nrm,s,key,start){
    const B=f.rig.bones,A=B['arm'+key],L=B['sleeve'+key];
    const q=sat(R.math.dot(A[3],L[3]),-1,1);
    if(q>=.9995)return;
    // D 是从手到肩的角平分线，V 指向肘窝，T 沿肘关节转轴。
    const D=unit(add(A[3],L[3])),V=unit(sub(A[3],L[3])),T=cross(D,V);
    const X=unit(cross(add(A[2],L[2]),D)),Y=cross(D,X);
    const bend=sqrt(.5*(1-q)),gain=smooth((1-q)*22),bath=t.outfit==='bath';
    const l=key==='L'?-1:1;
    const vx=R.math.dot(X,V),vy=R.math.dot(Y,V),tx=R.math.dot(X,T),ty=R.math.dot(Y,T);
    for(let k=start+2*54;k<start+3*54;k+=3){
      const hi=k+8*54,mid=k+4*54;
      const dx=pos[hi]-pos[k],dy=pos[hi+1]-pos[k+1],dz=pos[hi+2]-pos[k+2];
      const h=dx*D[0]+dy*D[1]+dz*D[2];
      const mx=pos[k]+dx*.5-s*L[0][0],my=pos[k+1]+dy*.5-s*L[0][1],mz=pos[k+2]+dz*.5-s*L[0][2];
      // 弯肘时袖子由内衬托住，留少量平伏的褶。浴装短袖外的毛不生衣褶。
      const r=bath?.987:.916;
      const x=t.P[mid]*s*r,y=t.P[mid+1]*s*r,v=x*vx+y*vy,b=x*tx+y*ty;
      const crease=smooth((v/s+.094)/.34);
      const sideLift=b-(T[0]*mx+T[1]*my+T[2]*mz);
      const depth=v-(V[0]*mx+V[1]*my+V[2]*mz);
      const turn=depth+crease*max(0,-depth-(.029*s+max(0,h)*.255));
      const allowance=bath?0:crease*min(1,max(0,h)*4/s)*min(1,bend*3.45);
      for(let j=0;j<7;j++){
        const u=elbowSeams[j],ramp=4*u*(1-u),sag=ramp*(.672+.328*ramp);
        const a=sag*turn+s*allowance*(elbowDarts[j]+.006*l*b/s*(j%2===0?-1:1));
        const e=sideLift*ramp,i=k+54*(1+j);
        pos[i]+=gain*(pos[k]+dx*u+V[0]*a+T[0]*e-pos[i]);
        pos[i+1]+=gain*(pos[k+1]+dy*u+V[1]*a+T[1]*e-pos[i+1]);
        pos[i+2]+=gain*(pos[k+2]+dz*u+V[2]*a+T[2]*e-pos[i+2]);
      }
    }
    gripNormals(pos,nrm,start+2*54,18,9,.982*gain);
  }
  // 砂锅耳和木匙柄用同一套抓握。三枚前趾从柄顶压下，内趾从下面托住。
  const stirAngles=[1.708,1.19,.604,-.029,-.749,-1.347];
  const stirThumb=[.863,.543,.083,-.42,-.973,-1.374];
  const stirRim=[.081,.065,.0638,.0638,.082,.118];
  const stirRoot=[-.081,-.094,-.145,-.228,-.344];
  const stirTaper=[.743,.962,1.051,1.107,.966,.912];
  // 拇趾包在杯耳背后时，近节宽而稳，末节在第一个指节前收尖。握柄的接触圆半径不变。
  const thumbTaper=[.802,.831,.742,.817,.947,1];
  // 圆柄上拇指背的弧顶在远节。向腕方向逐渐收平，让近端贴回掌骨，
  // 而不是把两节一起鼓成圆球。只动不贴柄的背面，指腹的半径与间距不变。
  const thumbSlope=[.062,.135,.194,.337,.18,.263];
  const thumbHeel=[0,0,0,.009,.044,.023];
  const thumbCrest=[.008,.023,.019,.012,-.004,-.017];
  const stirBend=[.927,.821,.699,.598,.404,0];
  const stirPlump=[.741,.943,1.008,1.057,1.111,1.036];
  function handMarks(t){
    return t.cookMarks||=['L','R'].map(tag=>
      ['finger'+tag+'0','finger'+tag+'1','finger'+tag+'2','thumb'+tag,'paw'+tag,'sleeve'+tag].map(k=>3*t.muscle.indexOf(t.slots.indexOf(k))));
  }
  // 指腹不是握点。圆柄用手柄半径和每一圈的指厚决定接触，托书、托碗时则以
  // 掌垫接触面为基准。整只手由袖口到指尖都使用同一组实际顶点，切换镜头无需换手。
  // 接触面仍然沿物体切线。指根后方先是柔软的掌垫，再向腕骨收圆，
  // 不让掌背盖过食指第一节，也不把整块掌骨横压在手腕前。
  const padDepth=[.123,.161,.194,.209,.191,.157];
  const padReach=[.088,.052,-.003,-.066,-.127,-.173];
  const padWeight=[.392,.519,.617,.69,.755,.841];
  const padBreadth=[.937,.989,.997,.962,.889,.872];
  const padTip=[.25,.211,.155,.087,.023,-.055];
  const padThumb=[.167,.126,.061,-.026,-.104,-.163];
  const handleRoot=[.009,.032,.072,.129,.193,.257];
  // 抬手时先伸直近节，末节仍略向掌心。划水张掌，走路轻收，落脚时指尖放松。
  // 先转动整根主指，再绕第二个关节弯曲，不能把每根手指当成一截刚性圆柱。
  function relaxedFingers(f,t,pos,nrm,s){
    const marks=handMarks(t);
    for(let i=0;i<2;i++){
      const tag=i?'R':'L',side=i?1:-1,g=f.rig,start=marks[i],A=g.bones['paw'+tag];
      if(g.holds?.[i]?.ease===1||g.cook?.[i]?.heldMug||g.cook?.[i]?.reach>=.936||i===0&&g.crank?.reach>=.935)continue;
      const swim=f.move.swim,open=swim||g.air,load=g.focus[i];
      const breathe=.5+.5*sin(f.t*2.31+i*.514);
      // 收起掌尖厚度，让三根前趾从掌面分岔，不在末端并成一个球。
      for(let row=0;row<4;row++){
        const retreat=s*(row===0?.082:row===1?.073:row===2?.047:.014);
        for(let k=start[4]+row*48;k<start[4]+(row+1)*48;k+=3){
          for(let j=0;j<3;j++)pos[k+j]+=retreat*A[3][j];
        }
      }
      gripNormals(pos,nrm,start[4],16,8,.573);
      for(let h=0;h<4;h++){
        const thumb=h===3,n=thumb?12:10,b=g.bones[thumb?'thumb'+tag:'finger'+tag+h];
        const joint=thumb?-.031:-.088,dl=(.069+.085*breathe+(h===0?.079:h===1?.051:.023));
        const curl=(open?.063:thumb?.196:dl)+load*.273;
        for(let row=0;row<6;row++){
          const k0=start[h]+row*n*3;
          const bend=-side*curl*(row===0?1:row===1?.961:row===2?.73:row===3?.283:0);
          const c=cos(bend),v=sin(bend),width=thumb?.863:h===0?.947:.926;
          for(let k=k0;k<k0+3*n;k+=3){
            const x=width*t.P[k],a=t.P[k+1]*(thumb?.872:.862),d=t.P[k+2]-joint;
            const y=a*c-d*v,z=d*c+a*v+joint;
            const ny=t.N[k+1]*c-t.N[k+2]*v,nz=t.N[k+2]*c+t.N[k+1]*v;
            for(let j=0;j<3;j++){
              pos[k+j]=s*(b[0][j]+x*b[1][j]+y*b[2][j]+z*b[3][j]);
              nrm[k+j]=t.N[k]*b[1][j]+ny*b[2][j]+nz*b[3][j];
            }
          }
        }
        gripNormals(pos,nrm,start[h],n,6,.594);
      }
    }
  }
  // 握弧形杯壁：把掌指外层绕杯轴弯成同心圆。切平面到杯轴的垂距
  // 就是弯曲后到该轴的半径。保留锥形杯壁的斜率，腕根不随杯面卷曲。
  function cupBend(h,hub,span){
    if(!h.tangent||!(h.curve>0))return null;
    const dir=unit(h.tangent),axis=unit(cross(dir,h.normal)),inward=cross(axis,dir);
    const r=h.curve;
    return (pos,nrm,k,w)=>{
      if(!w)return;
      let u=0,d=0;
      for(let j=0;j<3;j++){
        const p=pos[k+j]-hub[j];
        u+=axis[j]*p;d+=inward[j]*p;
      }
      const a=sat(u/(r+.074*span),-1.277,1.277);
      const c=cos(a),b=sin(a),R=max(.041*span,r-d);
      const du=R*b-u,depth=R*(1-c);
      let x=0,y=0;
      for(let j=0;j<3;j++){
        x+=axis[j]*nrm[k+j];y+=inward[j]*nrm[k+j];
      }
      const dx=x*(c-1)-y*b,dy=x*b+y*(c-1);
      for(let j=0;j<3;j++){
        pos[k+j]+=w*(du*axis[j]+depth*inward[j]);
        nrm[k+j]+=w*(dx*axis[j]+dy*inward[j]);
      }
    };
  }
  // 握长杆之前把翻领收回前臂，毛腕从袖里接出。卷边的下沿避开抓握处，
  // 里衬同样回卷。用衣片的骨骼权重找出卷边，不依赖衣服款式的附带织条数。
  function rolledCuff(f,t,pos,nrm,s,key,start,end,ease){
    if(t.outfit==='bath'||ease<=0)return;
    const B=f.rig.bones['sleeve'+key],wrist=f.wrists[key==='L'?0:1];
    const bone=t.slots.indexOf('sleeve'+key);
    const h=f.holds?.[key==='L'?0:1];
    const L=(H.lower-H.paw)*f.rig.style.sleeve;
    for(let k=start;k<end;k+=3){
      if(t.muscle[k/3]!==bone)continue;
      const back=t.P[k+2]+L;
      if(back>.555)continue;
      const along=smooth((.523-back)/.32);
      // 握长杆时袖口要避开手背。水壶提梁朝外，过分后卷会把毛腕露成一截硬筒。
      const press=h?.opening!=null;
      const retreat=h?.watering?.092-.039*back:(press?.18:.138)-.112*back;
      const shrink=h?.watering?.159-.042*back:(press?.358:.244)-.09*back;
      for(let j=0;j<3;j++){
        const offset=retreat*B[3][j]-shrink*(t.P[k]*B[1][j]+t.P[k+1]*B[2][j]);
        pos[k+j]+=s*ease*along*offset;
      }
    }
  }
  // 掌根到腕部沿同一条经线过渡。压住物体的指面保留原切线轮廓，
  // 只圆润掌背和腕侧的硬转角。在手腕稍偏时不把前半只手切成一块平板。
  function palmBack(pos,start,weight,gripping=false){
    const step=48;
    for(let j=0;j<16;j++){
      const c=Math.cos(j*T/16);
      const press=weight*(.362+.385*c*c);
      for(let i=0;i<3;i++){
        const a=start+j*3+i;
        let last=pos[a];
        for(let k=1;k<=6;k++){
          const r=a+step*k,x=pos[r],to=(last+pos[r+step])*.5;
          const blend=press*(k===1?.47:k===5?1.11:k===4?1:.855)*(gripping?min(1,max(0,(k-1)*.417)):1);
          pos[r]=x+blend*(to-x);
          last=x;
        }
      }
    }
  }
  // 虎口处拇指、第一掌骨与掌背的毛流连成一片。只混合同侧相邻的表面法线；
  // 离开指根的部位保留各趾的弧度，不能影响掌垫抵住杯面或柄面的真实坐标。
  function knuckles(pos,nrm,start,s,crank=false){
    const palm=start[4];
    for(let digit=0;digit<4;digit++){
      const thumb=digit===3,n=thumb?12:10,limit=(thumb?.149:.087)*s;
      const first=start[digit]+3*n*(thumb?2:3);
      // 手轮的虎口压进掌心。收在掌内的趾根端面沿原骨骼留住朝向，外露的四圈才向掌背顺毛。
      const last=start[digit]+3*n*(crank?5:6);
      for(let i=first;i<last;i+=3){
        const x=pos[i],y=pos[i+1],z=pos[i+2];
        let best=limit*limit,which=-1;
        for(let k=palm;k<palm+288;k+=3){
          const dx=x-pos[k],dy=y-pos[k+1],dz=z-pos[k+2],d=dx*dx+dy*dy+dz*dz;
          if(d<best&&nrm[i]*nrm[k]+nrm[i+1]*nrm[k+1]+nrm[i+2]*nrm[k+2]>(thumb?-.194:.037)){
            best=d;which=k;
          }
        }
        if(which<0)continue;
        const u=which,w=smooth(1-best/(limit*limit))*(thumb?.673:.473);
        const a=nrm[i]+w*(nrm[u]-nrm[i]),b=nrm[i+1]+w*(nrm[u+1]-nrm[i+1]),c=nrm[i+2]+w*(nrm[u+2]-nrm[i+2]);
        const fac=1/sqrt(a*a+b*b+c*c+1e-9);
        nrm[i]=a*fac;nrm[i+1]=b*fac;nrm[i+2]=c*fac;
        const d=nrm[u]+w*(nrm[i]-nrm[u]),e=nrm[u+1]+w*(nrm[i+1]-nrm[u+1]),f=nrm[u+2]+w*(nrm[i+2]-nrm[u+2]);
        const mul=1/sqrt(d*d+e*e+f*f+1e-9);
        nrm[u]=d*mul;nrm[u+1]=e*mul;nrm[u+2]=f*mul;
      }
    }
  }
  // 托住圆器时，拇指球与腕骨的外轮廓是一段连续弧面。按掌部三个本地轴构造
  // 同一椭球切线场，消除网格汇合处的暗缝。手指内侧、掌垫及实际接触面不移动。
  function thenar(pos,nrm,slots,s,h,hub){
    const {radial:A,normal:B,along:C}=h;
    const near=(start,end)=>{
      for(let k=start;k<end;k+=3){
        const x=(pos[k]-hub[0])/s,y=(pos[k+1]-hub[1])/s,z=(pos[k+2]-hub[2])/s;
        const u=A[0]*x+A[1]*y+A[2]*z;
        if(u<.03)continue;
        const v=B[0]*x+B[1]*y+B[2]*z,w=C[0]*x+C[1]*y+C[2]*z;
        const a=smooth((u-.03)/.058)*smooth((.167-w)/.122)*smooth((w+.297)/.134);
        if(a<.001)continue;
        const r=.169+.142*(u-.143),b=.912*(v+.129),c=.317*(w+.07);
        const d=1/sqrt(r*r+b*b+c*c+1e-8);
        const blend=h.ease*a*.999;
        let length=1e-9;
        for(let j=0;j<3;j++){
          const norm=d*(A[j]*r+B[j]*b+C[j]*c);
          nrm[k+j]+=blend*(norm-nrm[k+j]);
          length+=nrm[k+j]*nrm[k+j];
        }
        length=1/sqrt(length);
        nrm[k]*=length;nrm[k+1]*=length;nrm[k+2]*=length;
      }
    };
    near(slots[4],slots[4]+48*7);near(slots[3]+36,slots[3]+36*6);
  }
  // 伸拇压住杯耳时，掌根与拇指背共用侧向的转折。用同一片弧面的切线收住二者
  // 在掌骨外沿的接缝。远离掌心的趾甲、指腹及掌下承重点保留原来的法线。
  function wrapBase(pos,nrm,slots,s,h,hub){
    const {radial:A,normal:B,up:C}=h;
    for(let n=0;n<2;n++){
      const start=n?slots[4]+48:slots[3]+72,end=n?slots[4]+288:slots[3]+216;
      for(let k=start;k<end;k+=3){
        const x=(pos[k]-hub[0])/s,y=(pos[k+1]-hub[1])/s,z=(pos[k+2]-hub[2])/s;
        const u=A[0]*x+A[1]*y+A[2]*z;
        if(u<.004)continue;
        const w=C[0]*x+C[1]*y+C[2]*z;
        if(w>-.027)continue;
        const v=B[0]*x+B[1]*y+B[2]*z;
        const weight=h.ease*smooth((u-.004)/.039)*smooth((-.021-v)/.062)*
          smooth((v+.246)/.079)*smooth((-.027-w)/.061);
        if(weight<.001)continue;
        const a=.044+(u-.057)*1.213,b=.893*(v+.123),c=.785*(w+.021);
        const scale=1/sqrt(a*a+b*b+c*c+1e-9);
        let total=1e-9;
        for(let j=0;j<3;j++){
          nrm[k+j]+=weight*(scale*(A[j]*a+B[j]*b+C[j]*c)-nrm[k+j]);
          total+=nrm[k+j]*nrm[k+j];
        }
        const gain=1/sqrt(total);
        nrm[k]*=gain;nrm[k+1]*=gain;nrm[k+2]*=gain;
      }
    }
  }
  // 指背跨节的弧度由已经解过握柄、承托和收腕的两条边决定。
  // 只圆化朝外凸的转折，朝内弯的指腹不掏凹也不鼓进器具。沿着两端法线，
  // 用端点切线给出弦中点的位移上限，避免短指换握时额外抽长。
  function fingerCurves(pos,nrm,edges,s){
    for(let k=0;k<edges.length;k+=4){
      const m=edges[k],a=edges[k+1],b=edges[k+2];
      const x=nrm[a]+nrm[b],y=nrm[a+1]+nrm[b+1],z=nrm[a+2]+nrm[b+2];
      const mag=x*x+y*y+z*z;
      const u=pos[b]-pos[a],v=pos[b+1]-pos[a+1],w=pos[b+2]-pos[a+2];
      const near=-u*nrm[a]-v*nrm[a+1]-w*nrm[a+2];
      const far=u*nrm[b]+v*nrm[b+1]+w*nrm[b+2];
      const f=mag>1e-5?1/sqrt(mag):0;
      const dx=f?x*f:nrm[a],dy=f?y*f:nrm[a+1],dz=f?z*f:nrm[a+2];
      const d=min(.013*s,max(0,min(near,far))*.341*edges[k+3]);
      pos[m]=pos[a]+u*.5+dx*d;pos[m+1]=pos[a+1]+v*.5+dy*d;pos[m+2]=pos[a+2]+w*.5+dz*d;
      nrm[m]=dx;nrm[m+1]=dy;nrm[m+2]=dz;
    }
  }
  function heldFingers(f,t,pos,nrm,s){
    const slots=handMarks(t);
    for(let i=0;i<2;i++){
      const h=f.rig.holds[i];
      if(!h)continue;
      const {normal,radial,up,along,ease,close}=h;
      const grip=f.holds?.[i],r=h.radius*(grip?.padScale??1);
      const side=i?1:-1,key=i?'R':'L',start=slots[i],hub=f.fore[i];
      const pinch=h.type==='pinch',flat=h.type==='flat';
      const span=s*(flat?.989:.947),palm=start[4],bendCup=cupBend(h,hub,s);
      // 掌根两圈固定在腕骨上。腕部转得多时，仍能看见从袖口到手背连续的轮廓。
      if(h.field||grip?.winch)rolledCuff(f,t,pos,nrm,s,key,start[5],palm,ease);
      for(let row=0;row<6;row++){
        // 圆杯托在掌根前方。第四圈也沿杯壁走，收腕时袖口才不会把掌根推入釉面。
        const w=ease*(row<3?1:row===3?(up?.93:.956):row===4?(bendCup?.94:up?.66:.781):.343);
        const pad=padDepth[row]*s+(bendCup&&row===4?.005:0);
        for(let k=palm+row*48;k<palm+(row+1)*48;k+=3){
          const a=t.P[k]*span*(up?.94:padBreadth[row]),b=t.P[k+1]*side*s;
          const height=padWeight[row];
          const surface=(pad+b)*height+(.017-.002*row)*(1-height)*s;
          for(let j=0;j<3;j++){
            const offset=up?up[j]*b-normal[j]*(r+handleRoot[row]*s):
              along[j]*padReach[row]*s-normal[j]*surface;
            const to=hub[j]+radial[j]*a+offset;
            pos[k+j]+=w*(to-pos[k+j]);
          }
          if(bendCup)bendCup(pos,nrm,k,w*ease*(row<=2?.786:row===3?.658:row===4?.337:0));
        }
      }
      // 后三圈顺着前臂进入翻卷袖口。把截面绕腕骨转回去，不能把掌根的切面留在袖外。
      const wrist=f.wrists[i],bones=f.rig.bones;
      const back=bones['sleeve'+key][3],paw=bones['paw'+key];
      const y=unit(cross(back,paw[1]),paw[2]),x=cross(y,back);
      for(let row=5;row<=7;row++){
        const w=row===5?ease*.266:row===6?.859:1;
        for(let k=palm+row*48;k<palm+(row+1)*48;k+=3){
          for(let j=0;j<3;j++){
            const to=wrist[j]+s*(x[j]*t.P[k]+y[j]*t.P[k+1]+back[j]*t.P[k+2]);
            pos[k+j]+=w*(to-pos[k+j]);
            const lit=x[j]*t.N[k]+y[j]*t.N[k+1]+back[j]*t.N[k+2];
            nrm[k+j]+=w*(lit-nrm[k+j]);
          }
        }
      }
      if(!up||f.holds?.[i]?.opening!=null)palmBack(pos,palm,ease,!!up);
      gripNormals(pos,nrm,palm,16,8,ease);
      for(let finger=0;finger<4;finger++){
        const thumb=finger===3,n=thumb?12:10,sign=thumb?-1:1;
        const edge=thumb?0:finger-1,wide=thumb?1:finger===0?.911:finger===2?.962:1;
        for(let row=0;row<6;row++){
          const base=start[finger]+3*n*row,bend=stirBend[row];
          const offset=thumb?0:row===1?.026:row===2?.022:0;
          if(up){
            // 捏针、播种时只让食指和拇指对合，另外两指往掌心退让。
            // 捏合时只收远端两节。指根整排不绕柄错层，内趾才有对合的位置。
            const tuck=pinch&&finger<2?(2-finger)*.375*smooth((bend-.602)/.358):0;
            const projected=(thumb?stirThumb:stirAngles)[row]+bend*((thumb?-.11:finger===0?-.33:finger===1?-.089:-.168)-tuck)-
              (1-close)*(5-row)*(thumb?.079:.151);
            // 粗柄上允许少绕一段弧，不把小手的指节拉长。
            const spanLimit=sat(.177*s/(r+.059*s),.615,1);
            const opening=f.holds?.[i]?.opening||0;
            const relax=smooth(opening/.419);
            const theta=-1.352+(projected+1.352)*spanLimit*(1-.507*relax);
            const c=cos(theta)*sign,b=sin(theta);
            const thick=s*(thumb?.784:.758*wide*stirPlump[row]);
            const pad=(thumb?thumbWidth[row]:gripWidth[row]*cos(PI/10))*thick;
            const spread=opening?(.015*relax+.293*opening*max(0,b))*s:0;
            const size=r+pad+(stirRim[row]-.062)*s+(1-close)*gripLoose[row]*.37+spread;
            const round=f.holds?.[i]?.opening!=null;
            const web=round&&thumb?smooth((row-2)/3):0;
            const mid=thumb?.116-(pinch?.01:.062)*bend-.038*web:edge*(.138-.01*bend);
            for(let k=base;k<base+3*n;k+=3){
              const dorsum=thumb?smooth((.055-side*t.P[k+1])/.075):0;
              const ridge=thumb?smooth((.029-side*t.P[k+1])/.084)*(1-.74*web):0;
              const a=span*(mid+(thumb?ridge*thumbCrest[row]:0)+t.P[k]*
                (thumb?(.897+web*.128)*(1+dorsum*(thumbTaper[row]-1)):.823*wide*stirTaper[row]));
              const rr=size+side*sign*(t.P[k+1]+side*offset)*thick-(thumb?ridge*pad*thumbSlope[row]:0);
              const heel=thumb&&row>2?s*ridge*thumbHeel[row]:0;
              for(let j=0;j<3;j++){
                const out=normal[j]*b+up[j]*c;
                const to=hub[j]+a*radial[j]+rr*out-heel*up[j];
                pos[k+j]+=ease*(to-pos[k+j]);
                const lit=radial[j]*t.N[k]+side*sign*out*t.N[k+1]+(up[j]*sign*b-normal[j]*c*sign)*t.N[k+2];
                nrm[k+j]+=ease*(lit-nrm[k+j]);
              }
            }
          }else{
            // 平按时指根展开，托举时指尖内聚。内趾从食指这端分出，绕在器物近侧。
            // 弧形杯壁托法会把拇指背翻到眼前。末两圈潜入掌骨内部，
            // 避免根部封口露在腕侧。前三圈及承重接触面仍由同一杯面给出。
            const web=thumb&&bendCup?smooth((row-3)*.5):0;
            const reach=(thumb?padThumb:padTip)[row]*wide+web*.033;
            const spread=flat?.032:.018-.026*close;
            const mid=thumb?.117+(.155-.053*close)*bend-.047*web:edge*(.137+spread*bend);
            const thick=s*(thumb?.809:.776*wide*stirPlump[row]);
            const skin=(thumb?thumbWidth[row]:gripWidth[row]*cos(PI/10))*thick;
            const lift=s*(row===5?.059:row===4?.031:row===3?.014:row===0?.017:.005);
            for(let k=base;k<base+3*n;k+=3){
              const a=span*(mid+t.P[k]*(thumb?.794:.833*wide));
              const depth=skin+lift+.054*s*web+(side*t.P[k+1]+offset)*thick;
              for(let j=0;j<3;j++){
                const to=hub[j]+a*radial[j]+along[j]*reach*s-normal[j]*depth;
                pos[k+j]+=ease*(to-pos[k+j]);
                const lit=radial[j]*t.N[k]-side*normal[j]*t.N[k+1]-along[j]*t.N[k+2];
                nrm[k+j]+=ease*(lit-nrm[k+j]);
              }
              if(bendCup)bendCup(pos,nrm,k,ease*ease*(thumb?.652:.841));
            }
          }
        }
        gripNormals(pos,nrm,start[finger],n,6,ease);
      }
    }
  }
  function cookFingers(f,t,pos,nrm,s){
    const slots=handMarks(t);
    for(let i=0;i<2;i++){
      const start=slots[i],side=i?1:-1;
      const {hub,normal,radial:axis,up,reach,curl:grip,dr=0}=f.rig.cook[i];
      // 杯随掌走，手臂的抵达进度不能再次用来松开手指。
      const ease=f.rig.cook[i].heldMug?1:smooth((reach-.322)/.614);
      const key=i?'R':'L';
      if(!ease)continue;
      const palm=start[4],span=min(1,s);
      for(let row=0;row<5;row++){
        const w=ease*(row===4?.493:row===3?.816:1);
        const h=stirRoot[row]*(1+(s-1)*row*.24)-dr;
        for(let k=palm+48*row;k<palm+48*(row+1);k+=3){
          const a=t.P[k]*span*.83,b=side*t.P[k+1]*s;
          for(let j=0;j<3;j++){
            const to=hub[j]+normal[j]*h+axis[j]*a+up[j]*b;
            pos[k+j]+=w*(to-pos[k+j]);
          }
        }
      }
      // 倒料时手背与前臂夹角较大。沿同一腕骨把后三圈掌根转回袖内，避免露出平切口。
      const bones=f.rig.bones;
      const back=bones['sleeve'+key][3],x0=bones['paw'+key][1],wrist=f.wrists[i];
      const y=unit(cross(back,x0)),x=cross(y,back);
      for(let row=5;row<=7;row++){
        const w=ease*(row===5?.198:row===6?.514:.847);
        for(let k=palm+row*48;k<palm+(row+1)*48;k+=3){
          for(let j=0;j<3;j++){
            const q=wrist[j]+s*(x[j]*t.P[k]+y[j]*t.P[k+1]+back[j]*t.P[k+2]);
            pos[k+j]+=w*(q-pos[k+j]);
            const shade=x[j]*t.N[k]+y[j]*t.N[k+1]+back[j]*t.N[k+2];
            nrm[k+j]+=w*(shade-nrm[k+j]);
          }
        }
      }
      gripNormals(pos,nrm,palm,16,8,ease);
      for(let h=0;h<4;h++){
        const thumb=h===3,n=thumb?12:10,sign=thumb?-1:1;
        // 中指节略高，小趾先收。指背的弯位各不相同，内侧仍贴着同一根木柄。
        const edge=thumb?0:h-1;
        const mid=edge*.1247*span;
        const length=thumb?0:h===0?-.318:h===2?-.113:.079;
        const wide=thumb?1:h===1?1.017:h===0?.971:.924;
        for(let row=0;row<6;row++){
          const base=start[h]+row*n*3;
          const tip=(thumb?stirThumb:stirAngles)[row];
          const theta=tip+length*stirBend[row]-(1-grip)*(5-row)*(thumb?.126:.251);
          const c=cos(theta)*sign,b=sin(theta);
          const extra=thumb?0:row===1?.026:row===2?.022:0;
          const thickness=.787*s*(thumb?1:stirPlump[row]*wide);
          const support=(thumb?thumbWidth[row]:gripWidth[row]*cos(PI/10))*thickness;
          const radius=stirRim[row]+dr+support+(1-grip)*gripLoose[row]*.747;
          for(let k=base;k<base+3*n;k+=3){
            const a=(thumb?(.108-.063*stirBend[row])*span:mid-edge*.011*stirBend[row])+t.P[k]*span*(thumb?.894:.827*wide*stirTaper[row]);
            const r=radius+side*sign*(t.P[k+1]+side*extra)*thickness;
            for(let j=0;j<3;j++){
              const radial=normal[j]*b+up[j]*c,along=-normal[j]*cos(theta)+up[j]*sign*b;
              const to=hub[j]+a*axis[j]+r*radial;
              pos[k+j]+=ease*(to-pos[k+j]);
              const lit=axis[j]*t.N[k]+side*sign*radial*t.N[k+1]+along*t.N[k+2];
              nrm[k+j]+=ease*(lit-nrm[k+j]);
            }
          }
        }
        gripNormals(pos,nrm,start[h],n,6,ease);
      }
    }
  }
  function gripWheel(f,t,pos,nrm,s){
    const {axis,hub,reach,grip,spin}=f.rig.crank;
    const ease=smooth((reach-.396)/.539);
    if(!ease)return;
    const O=mul(hub,s),Y=[-axis[1],axis[0],0];
    const start=t.knuckles||=gripRings(t);
    const palm=start[4];
    for(let row=0;row<5;row++){
      const radius=t.P[palm+row*48],wide=t.P[palm+row*48+13];
      const blend=ease*(row===4?.667:row===3?.892:1);
      const mid=palmArc[row]+(s-1)*palmInset[row];
      const depth=palmThick[row]*s;
      const span=palmWidth[row]*s;
      for(let k=palm+row*48;k<palm+(row+1)*48;k+=3){
        const v=t.P[k]/radius,u=t.P[k+1]/wide;
        const offset=mid+.041*u*u-.062*v+.024*u;
        const z=-.182-.044*(s-1)+depth*v+.028*u*u-.039*u;
        for(let j=0;j<3;j++){
          pos[k+j]+=blend*(O[j]+axis[j]*offset+Y[j]*span*u+(j===2?z:0)-pos[k+j]);
        }
      }
    }
    gripNormals(pos,nrm,palm,16,7,ease);
    for(let h=0;h<4;h++){
      const thumb=h===3,n=thumb?12:10;
      // 拇指的静息圈线向掌内旋转，先对齐圈线，以免伸掌时两侧翻面。
      const phi=gripAngle[h],sign=thumb?-1:1;
      // 九棱枣木柄的每条棱都在转。算出指腹接触宽度内最外侧的一点，跟着棱面滚动。
      const delta=PI-phi-spin,angle=abs(delta-Math.round(delta/(T/9))*(T/9));
      const rim=.079*K,lateral=thumb?0:.089*1.255*s*sin(PI/10);
      const cap=rim*cos(angle)-max(0,rim*sin(angle)-lateral)*Math.tan(PI/9-angle);
      for(let row=0;row<6;row++){
        const base=start[h]+row*n*3;
        const turn=thumb?gripThumb[row]:gripFold[row]*(h===2?1:h?.673:.396);
        const b=sin(phi+turn),w=cos(phi+turn);
        const x=[b*Y[0],b*Y[1],w],r=[-w*Y[0],-w*Y[1],b];
        const tip=gripTip[row]+gripSize[row]*(s-1);
        const off=thumb?0:row===1?.026:row===2?.022:0;
        const bulge=(thumb?thumbWidth:gripWidth)[row]*(thumb?1:cos(PI/10));
        const surface=row===0?.18:row===1?cap-.004:row===2?cap-.00035:row===3?.177:row===4?.143:.094;
        const radius=surface+bulge*s+gripLoose[row]*(1-grip);
        for(let k=base;k<base+3*n;k+=3){
          const arc=t.P[k]*s*sign*(thumb?1.187:1.255),out=radius-sign*(t.P[k+1]-off)*s;
          const u=sign*t.N[k],v=sign*t.N[k+1],q=gripCurve[row]*v-t.N[k+2];
          let mag=0;
          for(let j=0;j<3;j++){
            const dst=O[j]+x[j]*arc+r[j]*out+axis[j]*tip-(j===2?gripDrop[row]*s:0);
            pos[k+j]+=ease*(dst-pos[k+j]);
            nrm[k+j]+=ease*(x[j]*u-r[j]*v+axis[j]*q-nrm[k+j]);
            mag+=nrm[k+j]**2;
          }
          const scale=1/sqrt(max(.00000001,mag));
          for(let j=0;j<3;j++)nrm[k+j]*=scale;
        }
      }
      gripNormals(pos,nrm,start[h],n,6,ease);
    }
  }
  // 每个伙伴一套静息网格，按帧只解骨骼与少量交界顶点。不进入 2D 或存档。
  const made=new WeakMap();
  function outfit(f){
    return suit(f.p,f.rig.style,f.rig.faceFit,f.move.indoorWear||'travel');
  }
  function warmOutfit(p){
    const style=R.measure(p);
    suit(p,style,P.FOLK_FACES.fit(p,style.width),'travel');
  }
  function suit(p,style,faceFit,key){
    let outfits=made.get(p);
    if(outfits?.style!==style){outfits={style};made.set(p,outfits);}
    if(!outfits[key])outfits[key]={t:tailoring(style,faceFit,key),posed:[null,null,null],active:0};
    return outfits[key];
  }
  function clothPose(f){
    if(f.mesh)return f.mesh;
    const {style,bones:B,focus}=f.rig,s=style.scale;
    const model=outfit(f);
    for(let i=0;i<2;i++){
      const side=i?1:-1,k=i?'R':'L',u=focus[i];
      const A=B['paw'+k],r=style.sleeve;
      const palm=H.paw*r;
      // 静息掌心朝向身体中线。负 Z 为指尖，绕 X 正转会把指尖送向正 Y。
      // 三根主指向掌内轻收，拇指从食指一侧斜向指腹，不得随掌背向外翻。
      for(let j=-1;j<=1;j++){
        const open=f.move.swim||f.rig.air;
        const spread=open?.126:.051;
        const curl=((open?.067:.179)+.398*u)*(1-.119*j);
        B['finger'+k+(j+1)]=R.math.compose(A,[j*.137,.011*side,-palm+.004],spread*j,0,-side*curl);
      }
      B['thumb'+k]=R.math.compose(A,[.142,-.082*side,-palm+.134],.211-.612*u,-side*.105,-side*(.296+.344*u));
    }
    const {t}=model,slot=(model.active+1)%3;model.active=slot;
    const mesh=model.posed[slot]||={t,P:new Float32Array(t.P.length),N:new Float32Array(t.N.length)};
    const pos=mesh.P,nrm=mesh.N,b=t.slots.map(k=>B[k]);
    const a=t.P,d=t.N;
    for(let k=0,j=0;k<t.muscle.length;k++,j+=3){
      const A=b[t.muscle[k]],Q=A[0],X=A[1],Y=A[2],Z=A[3];
      const x=a[j],y=a[j+1],z=a[j+2],l=d[j],m=d[j+1],n=d[j+2];
      for(let h=0;h<3;h++){
        pos[j+h]=(Q[h]+x*X[h]+y*Y[h]+z*Z[h])*s;
        nrm[j+h]=l*X[h]+m*Y[h]+n*Z[h];
      }
    }
    const p=t.patch;
    for(let k=0;k<p.length;k+=6){
      const j=p[k],A=b[p[k+1]],u=p[k+2],Q=A[0],X=A[1],Y=A[2],Z=A[3];
      const x=a[j]+p[k+3],y=a[j+1]+p[k+4],z=a[j+2]+p[k+5];
      for(let l=0;l<3;l++){
        pos[j+l]+=u*((Q[l]+x*X[l]+y*Y[l]+z*Z[l])*s-pos[j+l]);
        nrm[j+l]+=u*(d[j]*X[l]+d[j+1]*Y[l]+d[j+2]*Z[l]-nrm[j+l]);
      }
    }
    // 颈段从锁骨延伸至颅底，Z 轴的长度会随抬头和俯身改变。绒毛按逆转置
    // 变换法线，避免拉长的领口产生亮斑；其余骨轴保持原有的刚性旋转。
    const axis=B.collar[3],factor=1/max(1e-8,R.math.dot(axis,axis))-1;
    for(let j=t.throat.start;j<t.throat.end;j+=3){
      const h=d[j+2]*factor;
      const x=nrm[j]+h*axis[0],y=nrm[j+1]+h*axis[1],z=nrm[j+2]+h*axis[2];
      const len=1/sqrt(max(1e-10,x*x+y*y+z*z));
      nrm[j]=x*len;nrm[j+1]=y*len;nrm[j+2]=z*len;
    }
    if(t.nape)settleScarf(f,t,pos,nrm,s);
    const sleeves=handMarks(t);
    drapeSleeve(f,t,pos,nrm,s,'L',sleeves[0][5]);
    drapeSleeve(f,t,pos,nrm,s,'R',sleeves[1][5]);
    relaxedFingers(f,t,pos,nrm,s);
    if(f.rig.cook){
      cookFingers(f,t,pos,nrm,s);
      flexBoot(f,t,pos,nrm,s,smooth(f.rig.cook[0].reach/.4));
    }else if(f.rig.crank){
      gripWheel(f,t,pos,nrm,s);
      flexBoot(f,t,pos,nrm,s,smooth(f.rig.crank.reach/.4));
    }else{
      if(f.rig.holds)heldFingers(f,t,pos,nrm,s);
      if(f.move.stepPlan&&!f.move.indoorWear)flexBoot(f,t,pos,nrm,s,smooth(f.swing/.37),true);
    }
    if(f.rig.holds||f.rig.cook||f.rig.crank){
      const marks=handMarks(t),{holds,crank,cook}=f.rig;
      for(let i=0;i<2;i++){
        const h=holds?.[i];
        if(h?.ease||cook?.[i]?.reach||crank?.reach)knuckles(pos,nrm,marks[i],s,!!crank);
        if(h?.ease&&h.curve&&h.along)thenar(pos,nrm,marks[i],s,h,f.fore[i]);
        if(h?.ease&&h.up&&h.type==='wrap')wrapBase(pos,nrm,marks[i],s,h,f.fore[i]);
      }
    }
    fingerCurves(pos,nrm,t.handEdges,s);
    if(t.palms){
      // 颜色和腕部形变使用同一权重。只在当前姿态上存权重，不在公用模板上写颜色。
      const grip=mesh.grip||=[0,0],{cook,crank,holds}=f.rig;
      for(let i=0;i<2;i++)grip[i]=cook?(cook[i].heldMug?1:smooth((cook[i].reach-.322)/.614)):
        crank?i?0:smooth((crank.reach-.396)/.539):holds?.[i]?.up?holds[i].ease:0;
    }
    if(t.mantle)spreadMantle(f,t.mantle.points,pos,nrm,s);
    drape(f,t,pos,nrm,s);
    // 坐卧时让巾尾沿肩外侧铺开。衣摆保留褶皱厚度，不穿过座面。
    if(f.rig.seat>0){
      const {lie,seat}=f.rig;
      const scarf=t.slots.indexOf('scarf'),tip=t.slots.indexOf('streamer');
      const hip=t.slots.indexOf('pelvis'),belt=t.slots.indexOf('harness'),coat=t.slots.indexOf('chest');
      const origin=B.scarf[0];
      const seatZ=f.move.seatZ||0;
      for(let k=0,j=0;k<t.muscle.length;k++,j+=3){
        const q=t.muscle[k];
        if(q===scarf||q===tip){
          const u=sat(-(a[j]-(q===tip?.81:0))/1.433),r=smooth(1.16*u)*lie;
          const w=.5+.5*sin(a[j+1]*6);
          const tx=origin[0]-.397*u+.168*w,ty=origin[1]-1.188*u-.29*w;
          pos[j]+=r*(tx*s-pos[j]);pos[j+1]+=r*(ty*s-pos[j+1]);
          // 垂下的巾角沿枕沿滑开，越过边缘再向床面垂落。地上躺卧仍按地面高度计算。
          let support=0;
          const bed=f.move.rest;
          if(bed?.quilt&&lie){
            const loom=bed.quilt==='loom',nest=bed.quilt==='nest';
            const headward=bed.slide*lie-pos[j],y=pos[j+1];
            const along=smooth((headward-(loom?1.776:nest?.845:4.203))/.36);
            const across=smooth((loom?1.807+y:nest?1.49+y:2.485+y)/.338);
            const lip=loom?.112*smooth((headward-.721)/.319):0;
            support=lie*(lip+((bed.lift+.021)-lip)*along*across);
          }
          pos[j+2]+=r*((.037+.071*w)*s+support-pos[j+2]);
          if(lie>.08)pos[j+2]=max((.029+.031*w)*s+support,pos[j+2]);
        }else if(q===coat&&lie&&a[j]<-.49&&pos[j+2]<.205*s){
          // 翻下的风帽和披肩随人躺下，在肩胛与铺面之间受压，接地处保留软绒厚度。
          const edge=.047*s,span=.158*s,r=max(0,pos[j+2]-edge+span);
          pos[j+2]=edge+r*r/(4*span);
        }else if(q===hip||q===belt){
          const floor=(seatZ&&pos[j]>.22*s&&!lie)?-seatZ:0;
          if(pos[j+2]<floor+.01*s)pos[j+2]=floor+.01*s;
        }
      }
    }
    return f.mesh=mesh;
  }
  function putHero(m,p,f,eyes=false){
    if(!f?.humanoid||p!==f.p)return false;
    const mesh=clothPose(f);
    const face=f.face||=P.FOLK_FACES.pose(p,f.rig.style.width,f.headMove);
    const {origin,yaw}=f;
    if(!f.move.airborne&&!f.move.swim){
      const c=cos(yaw),s=sin(yaw),k=f.rig.style.scale;
      const [u,v,z]=origin;
      const hit=f.hind.map(([x,y,h])=>[u+(x*c-y*s+.041*c)/K,v+(x*s+y*c+.041*s)/K,z+h,.194*k,sat(1-h/.41)]);
      (m.feet||(m.feet=[])).push([u,v,z,f.height*.602,yaw,0,hit]);
    }
    P.FOLK_FACES.put(m,{tailMesh:mesh},origin,yaw,false);
    return P.FOLK_FACES.put(m,face,origin,yaw,eyes);
  }
  P.FOLK_BODY={heroPose:R.heroPose,reachHero:R.reachHero,clothPose,putHero,sole,warmOutfit};
})();
