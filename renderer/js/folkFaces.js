// 被选中的伙伴采用独立的旅行者形体。头部和尾部使用同一局部单位，+X 朝前、+Y 向右、+Z 向上。
// 面部在颅骨曲面上作画，耳廓、颊毛、眼皮与尾椎均有自己的截面和运动。非主角沿用 PET3DM。
(function(){
  const PP=window.PP=window.PP||{},PI=Math.PI,TAU=PI*2,ZK=2.83/1.155;
  const clamp=(x,l=0,h=1)=>Math.min(h,Math.max(l,x)),bell=x=>Math.exp(-x*x);
  const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
  const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
  const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
  const shift=(a,b,t)=>[a[0]+t*b[0],a[1]+t*b[1],a[2]+t*b[2]];
  const mix=(a,b,t)=>[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1]),a[2]+t*(b[2]-a[2])];
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  function unit(a){const r=1/(Math.hypot(...a)||1);return [a[0]*r,a[1]*r,a[2]*r];}
  function hex(h){const r=parseInt(String(h).slice(1),16);return [(r>>16&255)/255,(r>>8&255)/255,(r&255)/255];}
  const O=[0,0,0],X=[1,0,0],Y=[0,1,0],Z=[0,0,1],ivory=hex('#fff5da'),ink=hex('#3b2322');
  function yarn(c,f=.5){const g=.27*c[0]+.62*c[1]+.11*c[2];return mix(c,[.85*g+.132,.78*g+.12,.68*g+.155],f);}
  // 由颅宽、颅高、颅深、吻长、瞳距、眼高及眼裂曲线定头型。长耳、角冠、触须不计入脸宽。
  const family={
    //                      耳 / 尾 / 颊毛 / 鼻高 / 颅骨 / 眼眶
    arctichare:['hare','hare','bob',.106,.847, .933,.879,.881,.146, .414,1.109,.197,.215,.009],
    hamster:['rodent','bud','puff',.25,.853, 1.067,.818,.872,.112, .443,1.034,.182,.211,.003],
    marmot:['rodent','button','brushlet',.438,.868, .994,.866,.913,.232, .419,1.077,.185,.198,.014],
    pig:['boar','fold','spring',0,.831, 1.037,.854,.912,.141, .467,1.049,.174,.188,.016],
    capybara:['rodent','cap','none',.184,.795, .989,.906,.968,.352, .46,1.113,.152,.128,.003],
    hedgehog:['rodent','bud','none',.132,.799, .944,.826,.868,.347, .413,1.014,.194,.216,.018],
    porcupine:['rodent','button','quill',.452,.813, .94,.857,.908,.293, .406,1.041,.181,.203,.013],
    dragon:['drake','sail','spade',.29,.778, .976,.832,.926,.301, .467,1.066,.21,.215,.031],
    lion:['feline','round','tassel',.842,.835, .914,.862,.858,.216, .39,1.066,.198,.203,.018],
    tiger:['feline','round','rope',.906,.841, .972,.859,.931,.232, .418,1.053,.208,.208,.019],
    snowleopard:['feline','cloud','plume',.758,.851, .981,.862,.859,.179, .41,1.049,.198,.216,.009],
    polarbear:['bear','polar','puff',0,.845, 1.001,.892,.887,.376, .419,1.083,.166,.183,.002],
    brownbear:['bear','round','puff',.537,.812, 1.021,.867,.888,.252, .413,1.058,.184,.198,.009],
    arcticfox:['canine','tundra','brush',.829,.838, .932,.851,.897,.275, .382,1.037,.195,.201,.014],
    fennec:['canine','desert','flare',.873,.815, .86,.768,.861,.254, .39,.979,.216,.224,.024],
    zebra:['equine','lance','switch',.091,.68, .898,.949,.977,.387, .434,1.167,.191,.215,.024],
    antelope:['hoof','fern','flag',.164,.709, .884,.929,.923,.323, .416,1.151,.191,.206,.028],
    hippo:['hoof','cup','stub',0,.755, 1.073,.811,.958,.219, .511,1.092,.164,.165,.027],
    cow:['hoof','leaf','switch',.131,.741, 1.004,.911,.975,.228, .478,1.131,.192,.211,.011],
    yak:['hoof','tassel','broom',.714,.721, .971,.904,.959,.293, .457,1.083,.186,.183,.008],
    alpaca:['hoof','lance','pom',.342,.838, .931,.948,.943,.298, .432,1.079,.187,.213,.016],
    deer:['hoof','fern','flag',.187,.744, .903,.929,.954,.328, .413,1.127,.195,.218,.026],
    sheep:['hoof','lamb','fleece',.401,.762, .942,.924,.903,.23, .417,1.088,.183,.204,.012],
    camel:['hoof','cap','switch',.314,.756, .903,.968,.988,.418, .444,1.157,.177,.194,.011],
    otter:['weasel','cup','rudder',.318,.875, .997,.798,.936,.187, .413,1.009,.19,.209,.008],
    meerkat:['weasel','button','rod',.232,.775, .906,.878,.882,.286, .415,1.048,.19,.218,.018],
    monkey:['primate','palm','loop',.146,.843, 1.019,.873,.897,.131, .422,1.047,.206,.224,.006],
    bat:['bat','wing','none',.712,.789, .924,.8,.826,.146, .427,.976,.229,.237,.034],
    seal:['marine','none','flukes',0,.846, 1.021,.806,.942,.162, .407,1.024,.184,.211,.011],
    octopus:['cephalopod','none','none',0,.737, 1.039,.969,.941,.046, .466,1.054,.196,.212,.006],
    chick:['bird','none','down',.272,.792, 1.028,.906,.922,.107, .413,1.063,.202,.22,.005],
    duck:['bird','none','fan',.141,.756, .981,.894,.961,.117, .434,1.109,.184,.21,.011],
    penguin:['bird','none','wedge',0,.733, .978,.941,.927,.116, .407,1.093,.197,.224,.013],
    parrot:['bird','none','quills',.186,.846, .945,.892,.978,.118, .447,1.124,.188,.208,.018],
    seagull:['bird','none','fan',.097,.752, .948,.847,.966,.154, .416,1.067,.188,.201,.017],
    albatross:['bird','none','wedge',.054,.786, .923,.871,1.011,.195, .431,1.087,.189,.202,.021],
    frog:['amphibian','none','none',0,.671, 1.101,.716,.909,.156, .525,1.184,.212,.221,.007],
    turtle:['reptile','none','stub',0,.687, 1.032,.816,.951,.212, .473,1.044,.199,.214,.022],
    crab:['crustacean','none','none',0,.636, 1.11,.695,.843,.101, .524,1.077,.201,.201,.009],
    shark:['fish','none','caudal',0,.704, 1.064,.809,1.056,.263, .522,1.012,.176,.196,.031],
    gardeneel:['fish','none','eel',0,.753, .931,.943,.998,.209, .448,1.104,.193,.211,.007],
  };
  function anatomy(d){
    const a=family[d.id];
    if(a)[d.kind,d.ear,d.tail,d.locks,d.nz,d.wc,d.hc,d.depth,d.snout,d.eyeY,d.eyeZ,d.eyeW,d.eyeH,d.tilt]=a;
    else d.locks=d.fox?1.102:d.rabbit?.195:d.dog?.387:1;
    d.beak=d.kind==='bird';d.feline=d.kind==='feline';d.bear=d.kind==='bear';d.hoof=d.kind==='hoof'||d.kind==='equine';
    d.fox=d.fox||d.id==='fennec'||d.id==='arcticfox';
    d.rabbit=d.rabbit||d.id==='arctichare';
    if(d.id==='arctichare')d.inner=hex('#d49389');
    if(d.id==='hamster'||d.id==='bat'||d.id==='arctichare')d.nose=hex('#b7655f');
    if(d.id==='tiger'||d.id==='snowleopard')d.nose=hex('#a6584a');
    if(d.id==='polarbear'){
      d.fur=mix(d.fur,ivory,.189);
      d.nose=hex('#302a31');d.iris=hex('#846347');
    }
    if(d.id==='tiger'){
      if(d.breed==='white'){d.iris=hex('#668994');d.dark=mix(d.dark,hex('#32323c'),.284);}
      else d.dark=mix(d.dark,hex('#72391f'),.24);
    }
    if(d.id==='camel'){
      const winter=d.breed==='bactrian';
      d.iris=hex(winter?'#986035':'#9b633b');
      d.inner=mix(d.fur,hex('#975347'),.58);
      d.dark=mix(d.dark,hex('#704231'),winter?.29:.381);
    }
    if(d.id==='snowleopard'||d.id==='arcticfox'||d.id==='shark')d.iris=hex('#61848a');
    if(d.id==='dragon'||d.id==='parrot')d.iris=hex('#558569');
    if(d.id==='lion')d.locks=d.breed==='lioness'?.76:0;
    if(d.id==='yak'&&d.breed==='black'){
      d.fur=mix(d.fur,hex('#896148'),.338);d.dark=mix(d.dark,hex('#4c3540'),.241);
      d.light=mix(d.light,hex('#dda578'),.331);d.iris=hex('#de852f');
    }
    if(d.id==='pig'){d.fur=mix(d.fur,hex('#daad8c'),.192);d.light=mix(d.light,ivory,.222);}
    if(d.id==='hippo')d.fur=mix(d.fur,hex('#987d6e'),.34);
    if(d.id==='duck'&&d.breed==='mallard')d.fur=hex('#45635b');
    if(d.id==='sheep'&&d.breed==='blackface')d.fur=hex('#604a44');
    return d;
  }
  function design(p){
    const id=p.d.species,pal=p.pal||{},breed=p.d.shiny&&!p.d.coatOverride?'shiny':p.d.coat;
    const cat=id==='cat',dog=id==='dog',fox=id==='fox',rabbit=id==='rabbit';
    const orange=cat&&breed==='orange',snow=pal.pattern==='solid'&&hex(pal.base)[0]>.91;
    const fur=orange?hex('#edac62'):yarn(hex(pal.base||'#c99a68'),.40);
    const light=orange?hex('#ffebc8'):yarn(hex(pal.light||'#fff1d9'),.43);
    const dark=orange?hex('#b95f2b'):yarn(hex(pal.dark||'#844125'),.36);
    return anatomy({id,breed,cat,dog,fox,rabbit,pal,fur,light,dark,lop:!!p.d.lop,
      inner:orange?hex('#e09477'):yarn(hex(pal.inner||'#eca895'),.31),
      nose:cat&&['orange','tux','mackerel'].includes(breed)?hex('#ba613e'):rabbit?hex('#bd6d68'):hex('#352329'),
      iris:snow?hex('#719187'):breed==='siamese'||breed==='arctic'?hex('#648c94'):hex('#bf6520'),
      kind:cat?'feline':dog||fox?'canine':rabbit?'hare':'mammal',wc:dog?.966:rabbit?.988:fox?.87:.923,
      hc:rabbit?.861:dog?.854:fox?.778:.791,depth:dog?.883:rabbit?.821:fox?.883:.869,
      snout:dog?.303:rabbit?.114:fox?.413:.174,nz:dog?.833:rabbit?.855:fox?.812:.847,
      eyeY:dog?.404:fox?.384:rabbit?.426:.373,eyeZ:rabbit?1.06:fox?.998:dog?1.021:1.026,
      eyeW:fox?.197:dog?.197:rabbit?.203:.217,eyeH:fox?.18:dog?.196:rabbit?.213:.212,
      tilt:fox?.041:dog?.013:rabbit?-.01:.009,ear:dog?'shiba':fox?'brush':rabbit?'long':'kit',
      tail:dog?'roll':fox?'brush':rabbit?'bob':'curl'});
  }
  function build(){
    const P=[],C=[],I=[],N=[],joints=[];
    function v(p,c,n,j){
      const i=P.length;
      P.push(p);C.push(c);N.push(n||null);
      if(j)joints.push([3*i,j]);
      return i;
    }
    function tri(a,b,c){I.push(a,b,c);}
    function row(n,fn,prev,closed=true,flip=false){
      const a=[];
      for(let i=0;i<n;i++)a.push(fn(i/(closed?n:n-1),i));
      if(prev)for(let i=0;i<(closed?n:n-1);i++){
        const j=(i+1)%n;
        if(flip){tri(prev[i],a[j],prev[j]);tri(prev[i],a[i],a[j]);}
        else{tri(prev[i],prev[j],a[j]);tri(prev[i],a[j],a[i]);}
      }
      return a;
    }
    function fan(center,rim,flip=false){
      for(let i=0;i<rim.length;i++){
        const j=(i+1)%rim.length;
        if(flip)tri(center,rim[j],rim[i]);else tri(center,rim[i],rim[j]);
      }
    }
    function seal(){
      const count=P.length,nrm=new Float32Array(3*count);
      for(let i=0;i<I.length;i+=3){
        const a=P[I[i]],b=P[I[i+1]],c=P[I[i+2]],n=cross(sub(b,a),sub(c,a));
        for(let j=i;j<i+3;j++)for(let k=0;k<3;k++)nrm[3*I[j]+k]+=n[k];
      }
      for(let i=0;i<count;i++){
        const n=N[i]||unit(nrm.subarray(i*3,i*3+3));
        nrm.set(n,3*i);
      }
      const Id=count>65535?Uint32Array:Uint16Array;
      const lids=[],ears=[],speech=[],bones=[];
      for(const [i,j] of joints){
        if(j.b)lids.push(i,j.b[0],j.b[2],j.iris?1:0);
        if(j.ear)ears.push(i,j.u*j.u*j.ear);
        if(j.jaw)speech.push(i+2,-.049*j.jaw);
        if(j.brow)speech.push(i+2,.026*Math.sin(PI*j.brow));
        if(j.tail!==undefined)bones.push(i,j.tail);
      }
      return {P:Float32Array.from(P.flat()),C:Float32Array.from(C.flat()),N:nrm,I:Id.from(I),
        M:new Uint8Array(I.length/3).fill(PP.g3.MAT.flat),lids:Float32Array.from(lids),ears:Float32Array.from(ears),
        speech:Float32Array.from(speech),bones:Float32Array.from(bones)};
    }
    return {v,tri,row,fan,seal};
  }
  // 在一个移动截面上描边。每个截面共用顶点，首尾有封口，曲线转弯处保留上一个侧向。
  function stroke(g,path,rad,col,n=7,hint=Z,bind){
    let last;
    for(let i=0;i<path.length;i++){
      const p=path[i],t=i/(path.length-1),tan=unit(sub(path[Math.min(i+1,path.length-1)],path[Math.max(i-1,0)]));
      let right=cross(hint,tan);
      if(Math.hypot(...right)<.001)right=cross(Y,tan);
      right=unit(right);
      const up=unit(cross(tan,right));hint=up;
      const r=typeof rad==='function'?rad(t,i):rad;
      const ring=g.row(n,h=>{
        const a=h*TAU,u=Math.cos(a),v=Math.sin(a),N=shift([right[0]*u,right[1]*u,right[2]*u],up,v);
        const q=shift(p,N,r);
        return g.v(q,typeof col==='function'?col(t,i,h):col,N,bind?.(t,q,i));
      },last);
      if(!i||i===path.length-1)g.fan(g.v(p,typeof col==='function'?col(t,i,0):col,null,bind?.(t,p,i)),ring,!i);
      last=ring;
    }
  }
  const arc=(n,fn)=>Array.from({length:n},(_,i)=>fn(i/(n-1),i));
  // 理毛顺着底层表面的法线渐出，背侧宽、尖端轻。不是贴在轮廓上的双面卡片。
  function lock(g,base,mid,tip,n,w,d,c,e=c,bind,lean=.36){
    const vec=unit(sub(tip,base)),b=unit(cross(n,vec)),a=unit(cross(vec,b));
    let last;
    for(const t of [0,.22,.47,.66,.803,.919,.982]){
      const p=mix(mix(base,mid,t),mix(mid,tip,t),t),r=(.83+.232*Math.sin(4*t))*(1-t**1.43);
      const ring=g.row(9,h=>{
        const angle=h*TAU,u=Math.cos(angle),v=Math.sin(angle);
        const q=shift(shift(p,b,w*u*r),a,d*v*r);
        const shade=mix(c,e,clamp(.05+.825*t+.103*v-.083*u*u));
        const normal=unit(shift(shift(a,b,u*lean),vec,.145+(.368-.205*v)*t));
        return g.v(q,shade,normal,bind?.(t,q));
      },last);
      if(!last)g.fan(g.v(base,c,n,bind?.(t,base)),ring,true);
      last=ring;
    }
    g.fan(g.v(tip,e,unit(mix(a,vec,.43)),bind?.(1,tip)),last);
  }
  function dome(d){
    const base=.13,h=d.hc,cz=h+base;
    const high=d.id==='frog'||d.id==='crab';
    const socket=y=>(d.id==='frog'?.301:.194)*bell((Math.abs(y)-d.eyeY)/.343);
    function width(v){
      // 骆驼的颧骨在眼眶下方收窄，下颚向唇部延伸。后额缓慢后退，
      // 保留额前眼位、鼻梁中线和口沿接触点，避免喝水和端杯随头型偏移。
      if(d.id==='camel'){
        const z=cz+h*v,base=.966+.068*bell((v+.321)/.371)+.092*bell((v+.764)/.239);
        return d.wc*base*(1-.148*smooth(1.017,.389,z)-.047*smooth(1.185,1.866,z));
      }
      if(d.id==='polarbear')return d.wc*(1+.056*bell((v+.267)/.518)+.123*bell((v+.733)/.331));
      const round=d.id==='monkey'||d.bear,wide=d.id==='hamster'||d.id==='marmot';
      const cheek=round?.072:wide?.174:d.beak?.084:d.hoof?.068:.127;
      const jaw=d.beak?.085:wide?.185:d.hoof?.092:.15;
      return d.wc*(.966+cheek*bell((v+.321)/.371)+jaw*bell((v+.764)/.239)+(high?.217*bell((v-.565)/.515):0));
    }
    function depth(c,y,v,z){
      const j=Math.abs(y),fore=smooth(-.03,.39,c);
      if(d.id==='polarbear'){
        // 鼻梁从额下缓缓向前延伸，鼻尖下方有宽而厚的口轮和短下颔。
        const muzzle=d.snout*bell((j/.369)**1.744)*bell((z-d.nz+.071)/.381);
        const chin=.199*bell((j/.316)**1.293)*bell((z-d.nz+.376)/.237);
        const brow=.047*bell((z-1.34)/.216),orbit=.04*bell((j-d.eyeY)/.182)*bell((z-d.eyeZ)/.198);
        return .071+d.depth*c+fore*(muzzle+chin+brow-orbit)+(c<0?.097*c:0);
      }
      const bridge=d.snout*bell(j/(d.dog?.365:d.fox?.274:.334))*bell((z-d.nz+.107)/.327);
      const cheek=(d.rabbit?.093:.061)*bell((j-.247)/.214)*bell((z-d.nz+.162)/.176);
      const orbital=.028*bell((j-d.eyeY)/.241)*bell((z-d.eyeZ)/.26);
      const forehead=.021*bell((z-d.eyeZ-.21)/.35),crown=.052*bell((z-cz+.51)/.218);
      if(d.id==='camel'){
        const crownFade=smooth(1.329,2.054,z);
        const orbit=.038*bell((z-.61)/.31)*smooth(.169,.598,j)*smooth(1.14,.681,z);
        const chin=.042*bell((z-.423)/.151)*smooth(.611,.492,z)*smooth(.15,.279,z);
        return .071+d.depth*c-.142*crownFade+fore*(bridge+cheek+forehead+crown-orbital-orbit-chin)+(c<0?.109*c:0);
      }
      return .071+d.depth*c+fore*(bridge+cheek+forehead+crown-orbital+(high?.147*bell((v-.357)/.318)*bell((j-d.eyeY)/.315):0))+(c<0?.109*c:0);
    }
    function point(y,z,lift=0){
      let v=(z-cz)/h;
      if(high&&v>0)v=(z-cz)/(h+socket(y));
      const c=Math.sqrt(Math.max(0,1-v*v-(y/width(v))**2));
      return [depth(c,y,v,z)+lift,y,z];
    }
    function normal(y,z){
      const a=point(y+.005,z)[0]-point(y-.005,z)[0],b=point(y,z+.005)[0]-point(y,z-.005)[0];
      return unit([.01,-a,-b]);
    }
    function shell(th,ph){
      const v=Math.sin(ph),r=Math.cos(ph),y=width(v)*r*Math.sin(th),z=cz+v*(h+(high&&v>0?socket(y):0)),c=r*Math.cos(th);
      return [depth(c,y,v,z),y,z];
    }
    // 把颊侧和后脑的毛束由颅面拉出。侧面转背面时没有散落的小锥体或可见的毛根平口。
    const tufts=[
      [.991,1.293,1.628, .155,.121,.044,.048],
      [.819,1.109,1.497, .18,.176,.023,.032],
      [.626,1.015,1.396, .167,.187,-.008,-.038],
      [.512,1.116,1.333, .095,.136,-.047,-.091],
      [.408, .899,1.217, .124,.154,.017,-.081],
      [.273, .632,1.132, .099,.078,.019,-.056],
      [1.14,1.484,2.022, .137,.135,-.094,.061],
      [.904,1.366,2.08,  .138,.116,-.091,.034],
      [.688,1.429,2.167, .193,.134,-.072,-.048],
      [.509,1.306,1.921, .149,.172,-.043,-.071],
      [.423,1.421,2.133, .115,.147,-.112,-.088],
      [1.263,1.626,2.563,.207,.136,-.149,.066],
      [1.04,1.69,2.658,.129,.132,-.172,.034],
      [.837,1.801,2.414,.161,.186,-.196,.047],
      [.631,1.784,2.547,.185,.184,-.206,-.086],
      [.46,1.747,2.479,.142,.137,-.142,-.097],
      [1.155,2.093,2.784,.154,.084,-.141,.063],
      [.841,2.206,2.852,.163,.095,-.167,-.058],
      [.632,2.077,2.989,.131,.072,-.174,-.054],
    ];
    return {width,cz,point,normal,shell,tufts,h};
  }
  // 底毛以大色面区分品种。斑纹边缘随毛向分叉，左右保留少量不对称。
  function markings(d,p,c,a,v,j,front){
    const {fur,light,dark,id,breed}=d,[x,y]=p,k=v-.064*Math.sin(3*a)-.011*Math.sign(y);
    const edge=(r,w)=>smooth(w+.043,w-.029,Math.abs(r));
    const wash=(pigment,t)=>{c=mix(c,pigment,clamp(t));};
    const circle=(az,h,rx,rz)=>Math.hypot((a-az)/rx,(k-h)/rz);
    const cap=smooth(1.089,1.436,v),eye=bell((j-d.eyeY)/.309)*bell((v-d.eyeZ)/.253)*front;
    const lip=bell(j/.532)*bell((v-.687)/.317)*front,bib=smooth(.762,.466,v);
    switch(id){
      case 'lion':case 'tiger':case 'snowleopard': {
        wash(light,Math.max(lip*1.791,bib*.619,eye*1.152));
        if(id==='lion'){
          wash(dark,.292*eye+.228*bell(j/.169)*front);
          break;
        }
        if(id==='tiger'){
          const band=a+.058*Math.sin(8*k)+.243*(1.51-k);
          const bars=(m,w,h)=>edge(band-m,w*smooth(h,h+.48,v))*smooth(h-.038,h+.065,v);
          const stripe=Math.max(bars(.162,.088,1.254),bars(.526,.09,1.365),bars(.989,.115,1.201),
            bars(1.503,.157,1.013),bars(2.334,.138,.853),bars(2.911,.104,1.008));
          const whisker=Math.max(edge(k-.927+.219*Math.sin(3*a),.081),edge(k-.706+.147*Math.sin(3*a),.066));
          wash(dark,.913*Math.max(stripe,whisker*smooth(.661,1.129,a)));
          wash(light,bib*.744);
          break;
        }
        const spots=[[.19,1.511],[.343,1.267],[.712,1.497],[.916,1.113],[1.101,.817],[1.31,1.303],
          [1.467,.59],[1.736,.937],[1.998,1.164],[2.327,1.433],[2.492,.741],[2.966,1.086],[2.937,.522],[.759,.736]];
        for(const [az,h] of spots){
          const r=circle(az,h,.084+.032*az,.065+.028*az);
          if(r<1.261)wash(dark,Math.max(.131,az<1?smooth(1.191,.789,r):edge(1-r,.329))*.763);
        }
        break;
      }
      case 'polarbear':
        wash(dark,.212*eye+.163*smooth(.19,.72,a)*smooth(1.076,.296,v));
        wash(mix(light,ivory,.684),front*smooth(1.157,.696,circle(0,.734,.273,.361)));
        break;
      case 'brownbear':
        wash(light,1.375*lip);wash(dark,.171*cap);break;
      case 'hamster':case 'otter':case 'marmot':case 'arctichare':
        wash(light,Math.max(smooth(.741,.596,v-.076*Math.sin(4*a)),1.48*lip,id==='hamster'?front*bell(j/.135):.15*eye));
        if(id==='marmot')wash(dark,.386*cap+.311*eye);break;
      case 'capybara':
        wash(dark,1.171*lip+.283*eye);
        wash(light,front*.192*bell(j/.119)+.168*cap);break;
      case 'hedgehog':case 'porcupine':
        wash(light,.48*eye+1.11*lip);wash(dark,.368*cap+.563*smooth(.773,1.537,a));break;
      case 'meerkat':
        wash(light,.967*lip+.673*bib);wash(dark,1.371*eye);break;
      case 'monkey':
        wash(light,Math.max(lip*1.59,smooth(1.147,.846,circle(.452,1.091,.503,.439))*front*1.345));break;
      case 'bat':
        wash(light,.65*lip);wash(dark,.439*eye+.157*smooth(.89,1.619,a));break;
      case 'pig':
        if(breed==='spotty')wash(dark,smooth(1.14,.911,Math.min(circle(y>0?.497:1.992,1.109,.409,.347),circle(2.47,.647,.182,.233))));
        else wash(light,.536*lip);
        break;
      case 'zebra': {
        const distance=Math.cos(14.078*a+2.118*k+.483*Math.sin(4.379*v));
        wash(dark,smooth(-.391,.216,distance)*smooth(.491,.898,v));
        wash(dark,.968*lip+.441*eye);break;
      }
      case 'antelope':case 'deer':
        wash(light,Math.max(1.157*lip,.738*bib,.494*eye));
        wash(dark,id==='antelope'?smooth(.778,1.113,front)*edge(j-.416-.485*(v-1.171),.081):.166*cap);
        if(id==='deer'&&breed==='fawn')for(let i=0;i<9;i++){
          const r=circle(.929+i*.267,.884+.217*Math.sin(i*2.27),.098,.081);
          if(r<1.388)wash(light,smooth(1.269,.823,r));
        }
        break;
      case 'cow':case 'yak':
        if(breed==='holstein'){
          const patch=y>0?Math.min(circle(.764,1.429,.554,.586),circle(.883,1.008,.267,.311),circle(2.715,1.16,.621,.546)):
            Math.min(circle(.676,1.039,.375,.423),circle(1.141,.89,.411,.31),circle(2.36,1.433,.715,.589),circle(2.992,.66,.253,.211));
          wash(dark,smooth(1.12,.865,patch+.115*Math.sin(12.216*k+6.43*a)));
          wash(light,front*bell(j/.206)*.739);
        }else if(id==='yak'){
          wash(light,.689*lip+.394*eye+.211*front*bell(j/.228));
          wash(dark,.268*cap+.299*smooth(1.124,2.712,a));
        }else wash(light,.477*lip+front*bell(j/.225)*.519);
        break;
      case 'camel': {
        const tear=bell((j-.471)/.192)*bell((v-.936)/.113)*front;
        const mantle=smooth(.62,1.742,a)*bell((v-.984)/.683);
        wash(dark,.28*mantle+.33*eye+.196*cap+.117*bell((v-.353)/.21));
        wash(light,1.219*lip+.418*tear+.263*bell((v-1.394)/.117)*front+.233*bib);
        break;
      }
      case 'sheep':case 'alpaca':
        wash(light,1.051*lip+.232*eye+.259*cap);wash(dark,.152*smooth(.546,1.439,a));break;
      case 'hippo':wash(light,lip+.233*bib);break;
      case 'seal':wash(light,lip+.482*bib);wash(dark,.27*eye);break;
      case 'duck':
        if(breed==='mallard')wash(light,edge(v-.252,.053));else wash(light,.771*bib);break;
      case 'chick':wash(light,.478*lip+.183*cap);break;
      case 'parrot':
        wash(ivory,smooth(1.113,.817,circle(.453,1.104,.429,.357))*front*1.222);
        wash(dark,.749*smooth(1.13,2.346,a));break;
      case 'penguin':
        wash(light,Math.max(smooth(.849,.534,v),smooth(1.142,.893,circle(.447,1.005,.545,.541))*front*1.247));
        if(breed==='emperor')wash(hex('#e5aa46'),smooth(1.104,.632,circle(1.036,.625,.211,.362)));
        break;
      case 'seagull':case 'albatross':
        wash(dark,(id==='albatross'?.671:.362)*edge(v-1.12+.068*Math.sin(5*a),.06)*smooth(.437,.756,a)*smooth(1.679,.889,a));break;
      case 'shark':
        wash(light,smooth(.902,.723,v-.063*Math.sin(4*a)));
        if(breed==='whale')wash(light,.833*bell(1.811*Math.cos(17*a))*bell(2.117*Math.sin(v*11.489)));
        break;
      case 'gardeneel':
        if(breed==='orange')wash(dark,smooth(.213,.489,Math.cos(10.173*k)));
        else for(let i=0;i<20;i++){
          const h=.461+.229*(i%5),az=.649+.742*(i%4)+.041*i;
          if(az<3.167)wash(dark,smooth(1.311,.729,circle(az,h,.073,.067)));
        }
        break;
      case 'turtle': {
        const b=.053*Math.sin(4.741*v+7*a)*front;
        const lat=v*2.577+b,lon=a*2.747+.169*v;
        let r=1.796;
        for(let k=Math.floor(lat)-1;k<=Math.floor(lat)+1;k++){
          const u=lon-k*.5;
          const dx=Math.abs(u-Math.round(u));
          r=Math.min(r,Math.max(dx,.492*dx+.703*Math.abs(lat-k)));
        }
        const mask=smooth(.627,1.721,a)*smooth(.441,.578,v)*smooth(1.894,1.585,v);
        wash(light,.87*bib+.123*lip);
        wash(dark,.57*mask*smooth(.452,.128,r));
        wash(light,.479*mask*smooth(.413,.525,r));
        break;
      }
      case 'dragon':case 'frog':case 'octopus':case 'crab': {
        wash(light,.857*smooth(.794,.304,v));
        const spot=Math.hypot(Math.cos(a*12+v*3.221),Math.sin(v*9.18));
        const fleck=smooth(.638,.197,spot);
        wash(id==='octopus'||id==='crab'?light:dark,(breed==='dart'?.895:.481)*fleck*smooth(.726,1.192,a));
        break;
      }
    }
    return c;
  }
  function dye(d,p){
    const [x,y,z]=p,q=Math.abs(y),side=Math.sign(y),{fur,light,dark,breed}=d;
    const grain=.012*Math.sin(x*53+y*67+z*11)+.011*Math.sin(2+x*19+y*34+z*79);
    const j=q+grain,v=z+grain*.87,temple=smooth(.287,.75,q);
    const a=Math.atan2(q,x-.041),front=smooth(.103,.705,x);
    let c=mix(fur,dark,.167*smooth(1.232,.4,z)+.132*smooth(.5,-.655,x));
    if(d.cat){
      if(breed==='orange'||breed==='mackerel'){
        const A=a+.11*(v-1.61)-side*.035;
        const stripe=(k,m,n)=>smooth(n+.049,n-.022,Math.abs(A-k))*smooth(m,m+.163,v);
        const forehead=Math.max(stripe(.034,1.29,.139),stripe(.318,1.19,.098),stripe(.739,1.302,.071));
        const ridge=v-.201*Math.sin(2.755*a-.021)-.033*side;
        const rear=smooth(.666,1.467,a);
        const streak=(k,w,at)=>smooth(at,at+.195,a)*smooth(w+.042,w-.012,Math.abs(ridge-k));
        const band=Math.max(streak(1.16,.072,.67),streak(.785,.076,.76),streak(.591,.049,.553));
        c=mix(c,dark,.876*Math.max(forehead,band,smooth(1.169,1.329,v)*rear*(.401+.436*Math.cos(17*a+2.1*v))));
      }
      if(breed==='siamese')c=mix(c,dark,front*(1-smooth(.631,.895,j+.86*(v-.955)**2))*.957);
      else if(breed!=='black'){
        const forehead=smooth(.023,-.018,j-(.103+.282*smooth(1.358,.724,v)))*smooth(1.57,1.193,v);
        const mask=.661+.256*bell((j-.179)/.456)-.253*temple+.123*bell((j-.782)/.171);
        const bib=Math.max(front*forehead,smooth(mask+.051,mask-.034,v)*smooth(-.435,.316,x));
        c=mix(c,light,bib);
      }
    }else if(d.dog||d.fox){
      const point=.704+.197*bell((j-.139)/.296)-.187*bell((j-.377)/.138)+.176*bell((j-.707)/.156);
      const edge=point-.118*smooth(.502,-.217,x);
      c=mix(c,light,smooth(edge+.054,edge-.046,v)*smooth(-.659,.27,x));
      if(d.fox){
        const mask=smooth(.126,.273,j)*smooth(.545,.347,j)*bell((v-.951-.473*(j-.399))/.127);
        c=mix(c,dark,.559*mask*front);
      }else{
        c=mix(c,d.pal.brows?hex(d.pal.brows):light,front*.895*bell(((v-1.294)+.297*(j-.39))/.078)*bell((j-.387)/.132));
      }
    }else if(d.rabbit){
      const edge=.686+.286*bell(j/.364)+(breed==='dutch'?.644*bell(j/.238):0);
      c=mix(c,light,smooth(edge+.065,edge-.051,v)*smooth(-.515,.454,x));
    }else c=markings(d,p,c,a,v,j,front);
    const cheek=smooth(.162,.813,x)*bell((j-.526)/.204)*bell((z-.787)/.106);
    c=mix(c,hex('#e3936f'),.142*cheek);
    return mix(c,x>0?light:dark,clamp(.052+.026*Math.sin(66*z+18*y+21*x)+grain));
  }
  // 鬃毛、绒帽和针毛共享底层颅面。颊缘至后脑没有第二道发箍，束尖之间可见连续底毛。
  function headSurface(g,d,o,p){
    const [x,y,z]=p,h=z-o.cz,a=Math.atan2(h,y),nx=x-.071;
    const male=d.id==='lion'&&d.breed!=='lioness';
    const quills=d.id==='hedgehog'||d.id==='porcupine';
    const fleece=d.id==='sheep'||d.id==='alpaca';
    let q=p,c=dye(d,p);
    if(male||quills){
      const t=smooth(male?.693:.474,male?.246:.153,x-.066*Math.cos(a*5+1.239*nx)-.048*Math.sin(12*a))*
        smooth(-.811,-.347,h);
      const heft=male?.251:.092;
      const normal=unit([nx,y,h]),groove=.591*Math.cos(14*a+4*nx+1.17*Math.cos(5*a))+.409*Math.cos(21*a-3.114*nx);
      const thickness=heft*(1+.131*groove)*t;
      q=shift(p,normal,thickness);
      const undercoat=male?hex(d.pal.mane||'#ae5828'):d.dark;
      c=mix(c,mix(undercoat,d.dark,.167-.071*groove),t);
    }else if(d.id==='camel'){
      // 额顶、后枕和下颌的绒流直接长自颅面，冬驼的绒褶更厚且偏栗色。
      const winter=d.breed==='bactrian',k=winter?1.34:1;
      const part=y-.092*Math.sin(nx*3.71)-.056*Math.cos(5.398*x);
      const tuft=smooth(1.616,1.97,z)*smooth(.558,.109,Math.abs(y))*smooth(-.748,-.116,x);
      const ruff=smooth(.244,-.49,x)*smooth(1.73,1.275,z)*smooth(.193,.561,z);
      const wave=.54*Math.cos(19*part)+.46*Math.cos(32*part+19*nx);
      const groove=.6*Math.cos(22*z-3*a)+.4*Math.sin(11*z+7*a);
      q=shift(p,unit([nx+.084,y,h]),k*((.047+.011*wave)*tuft+(.033+.013*groove)*ruff));
      c=mix(c,d.dark,clamp(k*((.262-.157*wave)*tuft+(.182-.097*groove)*ruff)));
    }else if(d.id==='tiger'||d.id==='snowleopard'){
      // 带斑纹的颊毛与面部共用网格和肤色，前段顺着口轮往外舒展，后段收回耳根。
      const tiger=d.id==='tiger',az=Math.abs(Math.atan2(y,nx));
      const side=smooth(.723,1.344,az)*smooth(2.946,2.026,az);
      const coat=side*smooth(.203,.563,z)*smooth(1.376,.733,z);
      const drift=.114*Math.sin(2.433*az)+.028*Math.cos(6.321*az)+.047*y;
      const part=23*(z+drift),ridge=.754*Math.cos(part)+.246*Math.sin(2*part+.312*az);
      const line=(tiger?.099:.116)*coat*(.955+.138*ridge);
      q=shift(p,unit([nx-.311,y,h+.241]),line);
      c=mix(c,d.light,.105*coat*(1+ridge));
    }else if(d.id==='octopus'&&z<.674){
      const radial=Math.atan2(y,nx),w=(.5-.5*Math.cos(radial*8))**.836;
      // 腕根与外套膜共用同一张曲面。八条腕从颈侧转出，两边较长，嘴下较短。
      const mask=smooth(.674,.338,z)*smooth(.13,.343,z),t=mask*w;
      const extent=.349+.207*Math.sin(radial)**2;
      const angle=radial+.202*t;
      const length=Math.hypot(nx,y)+extent*t;
      const drop=.128*mask-.344*t+(.113+.052*Math.sin(3*radial))*t**3;
      q=[.071+length*Math.cos(angle),length*Math.sin(angle),z+drop];
      c=mix(c,d.fur,.807*mask);
      c=mix(c,d.light,.477*smooth(.368,.274,z)*t);
    }else if(fleece){
      const a=Math.atan2(y,nx),lat=Math.asin(clamp(h/o.h,-1,1));
      const alpaca=d.id==='alpaca',mask=smooth(alpaca?1.523:1.462,alpaca?1.774:1.689,
          z+(alpaca?.036:.067)*Math.cos(8*a)+(alpaca?.553:.691)*smooth(.514,-.623,x));
      const wave=(Math.cos(11*lat+.76*Math.cos(a*6))*.559+.441*Math.cos(10*a+.818*Math.sin(5*lat)))*smooth(1.561,1.152,lat);
      q=shift(p,unit([nx,y,h]),mask*(alpaca?.073+.029*wave:.129+.044*wave));
      const base=d.pal.wool?hex(d.pal.wool):d.fur;
      c=mix(c,mix(base,d.light,.084+.08*wave),mask);
    }
    return g.v(q,c);
  }
  function skull(g,d,o){
    let last;
    const spotted=d.id==='turtle'||d.id==='gardeneel'||d.id==='zebra'||d.id==='tiger'||d.id==='snowleopard';
    const n=d.id==='octopus'?112:spotted?104:84,steps=spotted||d.id==='octopus'?54:50,root=o.shell(0,-PI/2),top=o.shell(0,PI/2);
    for(let i=1;i<steps;i++){
      const ph=-PI/2+PI*i/steps;
      const ring=g.row(n,t=>{
        const p=o.shell(t*TAU,ph);
        return headSurface(g,d,o,p);
      },last);
      if(!last)g.fan(g.v(root,dye(d,root)),ring,true);
      last=ring;
    }
    g.fan(headSurface(g,d,o,top),last);
  }
  function eye(g,d,o,s,L){
    const z0=d.eyeZ,w=d.eyeW,h=d.eyeH,y0=d.eyeY;
    function socket(u,v){
      const y=s*(y0+w*u),z=z0+h*v+d.tilt*u-.021*u*u-.013*v*v+.011*v*v*v-.024*smooth(.74,1,v);
      return [y,z];
    }
    function lid(u){return z0-.039+d.tilt*u-.051*u*u;}
    function vertex(u,v,depth,c,isIris=0,isInk=false){
      const [y,z]=socket(u,v),nz=lid(u),l=clamp(1-u*u-v*v);
      const offset=depth+.047*l;
      const a=o.point(y,z,offset),b=o.point(y,nz+(isInk?.029*v+.138*(Math.hypot(u,v)-1):0),isInk?.021:-.015);
      const normal=unit(shift(shift(o.normal(y,z),Y,.279*u*s),Z,.224*v));
      return g.v(a,c,normal,{b,iris:isIris});
    }
    function disk(u,v,rx,rz,layer,rings,colour,iris=0){
      const center=vertex(u,v,layer,colour(0,0,0),iris);
      let last;
      for(const r of rings){
        const ring=g.row(26,t=>{
          const du=r*Math.cos(TAU*t),dv=r*Math.sin(TAU*t);
          return vertex(u+du*rx,v+dv*rz,layer,colour(du,dv,r),iris);
        },last,true,s<0);
        if(!last)g.fan(center,ring,s<0);
        last=ring;
      }
    }
    const white=hex('#fff2de'),upper=hex('#c7936c'),amber=d.iris;
    const low=hex('#622f1d'),deep=hex('#45251d'),honey=mix(amber,hex('#ffbd57'),.498);
    disk(0,0,1.013,1.009,.007,[.31,.57,.803,1],(u,v,r)=>mix(white,upper,.755*smooth(.207,.91,v)+r*.082));
    const irisY=-.133,irisZ=.107;
    disk(irisY,irisZ,.669,.889,.019,[.28,.503,.712,.85,.936,1],(u,v,r)=>{
      let c=mix(amber,honey,smooth(-.226,-.789,v));
      c=mix(c,deep,.807*smooth(-.403,.647,v));
      return mix(c,low,smooth(.879,.982,r)*.81);
    },s);
    disk(irisY-.011,irisZ+.054,.37,.558,.027,[.34,.773,1],(u,v,r)=>mix(deep,low,.907*smooth(.171,-.94,v)+.073*r),s);
    disk(irisY-.155*s,.433,.101,.106,.035,[.46,1],()=>ivory,s);
    disk(irisY+.329*s,-.422,.038,.061,.031,[1],()=>mix(amber,ivory,.689),s);
    // 上睑向外轻挑，下睑仅留一线暖棕。闭眼时体积收回眼眶，留下一道弯弧。
    let last;
    for(let i=0;i<=28;i++){
      const t=i/28,a=PI*(1.012-1.096*t),u=Math.cos(a),v=Math.sin(a);
      const wt=.064+.861*Math.sin(t*PI)**.79;
      last=g.row(4,k=>{
        const f=.899+.284*wt*k;
        return vertex(u*f,v*f,.036,mix(ink,low,k*.23),0,true);
      },last,false,s>0);
    }
    last=null;
    for(let i=0;i<=16;i++){
      const a=PI*(1.022+.893*i/16),u=Math.cos(a),v=Math.sin(a);
      last=g.row(2,k=>vertex(u*(.983+.036*k),v*(.983+.036*k),.012,mix(d.dark,d.light,.523)),last,false,s<0);
    }
    if(d.id==='camel'){
      // 随上睑收起的两绺睫毛，闭眼时收在同一条弧线上，保留眼白和注视方向。
      for(const a of [.698,.467]){
        const u=Math.cos(a),v=Math.sin(a),t=a>.5?.157:.201;
        let row;
        for(const f of [0,.48,.82,1]){
          row=g.row(2,k=>vertex(u*(1.002+t*f)+.066*f*f,
            v*(1.006+.152*f)+.129*f*f+(k-.5)*.146*(1-.928*f),
            .037+.038*f,mix(ink,deep,k*.294),0,false),row,false,s>0);
        }
      }
    }
    const p=o.point(s*y0,z0,.054);
    L[s<0?'left':'right']=p;
    if(!d.dog&&!['frog','crab','octopus','turtle','gardeneel'].includes(d.id)){
      const yb=y0+.075,zb=z0+h+.124;
      const brow=arc(12,t=>{
        const k=2*t-1;
        return o.point(s*(yb+.145*k),zb-.047*k*k-.013*k+.019*s,.009);
      });
      const c=mix(d.dark,ink,d.rabbit?.43:.32);
      stroke(g,brow,t=>.003+.011*Math.sin(PI*t),c,5,X,(t,p)=>({brow:t}));
    }
  }
  // 喙有独立的上、下颚和咬合线。张嘴时下缘随喙根转，喙端就是取食接触点。
  const bills={
    // 嘴角宽、喙根到尖端、上喙拱高、喙尖下弯、下喙厚度
    chick:[.194,.271,.119,.036,.088],duck:[.357,.459,.092,.039,.076],
    penguin:[.21,.354,.114,.066,.077],parrot:[.23,.349,.204,.244,.151],
    seagull:[.213,.525,.097,.052,.066],albatross:[.244,.529,.127,.129,.092]
  };
  function beak(g,d,o,L){
    const id=d.id,flat=id==='duck',hook=id==='parrot',gull=id==='seagull'||id==='albatross';
    const [w,len,h,dip,chin]=bills[id],gold=yarn(hex(d.pal.nose||'#e7a358'),.221);
    const upper=hook&&d.breed==='macaw'?hex('#ecd3b7'):gold;
    const dark=mix(ink,upper,.347),lower=hook?hex('#473435'):mix(dark,gold,.447);
    const front=o.point(0,d.nz)[0],root=front-.193;
    const end=front+len;
    for(const jaw of [0,1]){
      let last;
      for(let i=0;i<16;i++){
        const t=1-(1-i/16)**1.123;
        const radius=flat?Math.sqrt(1-t**9)*(.89+.183*Math.sin(PI*t)):
          (hook?.912+.128*Math.sin(PI*t):1-(gull?.472:.244)*t)*Math.sqrt(1-t**(hook?3:2));
        const width=w*radius*(jaw?.969:1);
        const ring=g.row(20,f=>{
          const u=Math.cos(TAU*f),v=Math.sin(TAU*f),far=t*(jaw?(hook?.829:.934):1);
          const x=root+(end-root)*far;
          const height=jaw?(v<0?chin:.008):(v<0?.008:h);
          const groove=jaw?-.002:.001;
          const z=d.nz+groove+height*v*radius-dip*far**(hook?4.06:2.35)+.029*Math.sin(PI*t);
          let c=mix(jaw?lower:upper,dark,(jaw?.225:.43)*smooth(.18,.021,Math.abs(v)));
          if(!jaw){
            const hole=Math.hypot((Math.abs(u)-.591)/.131,(t-.472)/.081);
            c=mix(c,dark,smooth(1.47,.431,hole)*smooth(.087,.57,v));
            if(gull)c=mix(c,id==='albatross'?hex('#ab6d5e'):hex('#bb5236'),smooth(.79,.942,t));
          }
          return g.v([x,width*u,z],c,null,jaw?{jaw:t*t}:null);
        },last);
        if(!last)g.fan(g.v([root,0,d.nz],dark),ring,true);
        last=ring;
      }
      const a=jaw?(hook?.829:.934):1;
      const tip=[root+(end-root)*a,0,d.nz-dip*a**(hook?4.06:2.35)+(jaw?-.003:.001)];
      g.fan(g.v(tip,jaw?lower:upper,null,jaw?{jaw:1}:null),last);
      if(!jaw)L.nose=tip;
    }
    L.mouth=[end-.017,0,d.nz-dip-.018];L.chin=o.point(0,.16);
  }
  // 家畜的鼻镜从面颊连续隆起。用一圈圈可压扁的截面控制吻侧、鼻翼和两枚鼻孔的位置。
  const pads={
    pig:[.244,.153,.139,.435],cow:[.338,.174,.148,.522],yak:[.317,.145,.147,.501],
    zebra:[.286,.161,.129,.515],hippo:[.497,.217,.235,.584],camel:[.234,.114,.101,.453],
    dragon:[.259,.141,.073,.622],capybara:[.27,.151,.065,.549]
  };
  function pad(g,d,o,L){
    const {id,nz}=d,[w,h,len,gap]=pads[id],pig=id==='pig',hippo=id==='hippo',scaled=id==='dragon';
    const tint=pig?mix(hex(d.pal.nose||'#e9a0a0'),d.dark,.193):
      scaled?mix(d.fur,d.light,.244):hex(d.pal.muzzle||(id==='camel'?'#996548':id==='zebra'?'#5a4840':'#67483b'));
    const centre=id==='camel'?mix(d.fur,d.dark,.29):id==='capybara'?mix(tint,d.dark,.263):id==='yak'?hex('#917263'):tint;
    const cavity=mix(centre,ink,id==='cow'?.871:.921),x=o.point(0,nz)[0];
    // 从每个鼻孔向外铺弧面，中央的鼻中隔共享顶点。鼻翼和孔内的暗面都有真实厚度。
    const size=pig?[.054,.078]:hippo?[.088,.063]:scaled?[.048,.034]:id==='camel'?[.051,.023]:[.069,.052];
    const seam=[],R=1.207,y0=id==='camel'?.522:gap,v0=hippo?.183:.119;
    const form=(u,v,delta=0)=>{
      const y=u*w*(1-.121*v),z=nz+h*(v+.229*u*u),r=Math.hypot(u,v);
      const back=o.point(y,z)[0]-.041;
      const blend=1-smooth(.58,R,r)**1.348;
      if(id==='camel'){
        const wing=.012*bell((Math.abs(u)-.526)/.266)*smooth(0,.159,Math.abs(u));
        const z0=z+h*.216*smooth(.05,.916,Math.abs(v))*Math.sign(v)*smooth(R,.836,r);
        const curve=1-smooth(.344,R,r)**1.757;
        return [back+(x+len-.079*r*r+wing-back)*curve+delta*.553,y,z0];
      }
      return [back+(x+len-.026*r*r-back)*blend+delta,y,z];
    };
    for(const s of [-1,1]){
      const boundary=arc(32,(_,i)=>{
        const a=PI*i/20;
        const y=i===0||i>=20?0:R*Math.sin(a),v=i>20?R*(1-(i-20)/6):-R*Math.cos(a);
        const du=y-y0,dv=v-v0;
        const tilt=pig?.078:hippo?.414:id==='camel'?.68:.48;
        const r=Math.hypot(du*w/size[0],(dv*h-tilt*du*w)/size[1]);
        return [y,v,du/r,dv/r];
      });
      let last;
      for(const [t,rise,height,shadow] of [[1,1,0,0],[.88,1,0,0],[.732,1,0,0],[.58,1,0,0],
        [.411,1,0,0],[.236,1,.003,0],[.097,1,.013,0],[0,1,.027,0],[0,.838,.029,.081],
        [0,.732,.019,.623],[0,.582,.001,.989],[0,.317,-.022,1]]){
        const ring=g.row(32,(_,i)=>{
          const [a,b,u,v]=boundary[i];
          const y=s*((1-t)*(y0+u*rise)+t*a),k=(1-t)*(v0+v*rise)+t*b;
          if(!y&&s>0)return seam[i];
          const p=form(y,k,height);
          let c=mix(centre,d.fur,.657*smooth(.695,R,Math.hypot(y,k)));
          if(id==='camel'){
            c=mix(c,d.fur,.932*smooth(.419,.931,Math.hypot(y,k)));
            c=mix(c,d.light,.293*smooth(-.224,-.966,k));
          }
          c=mix(c,d.light,.124*bell((k-.445)*3.6)+height*3.18);
          const j=g.v(p,mix(c,cavity,shadow));
          if(!y)seam[i]=j;
          return j;
        },last,true,s<0);
        last=ring;
      }
      g.fan(g.v(form(s*y0,v0,-.046),cavity,X),last,s<0);
    }
    const cleft=id==='camel',lip=nz-h*(pig?1.32:1.269);
    const arcPath=arc(31,t=>{
      const u=2*t-1;
      return o.point(u*w*(cleft?1.158:.89),lip+.081*u*u-(cleft?.018*Math.sin(PI*Math.abs(u)):0),cleft?.003:.008);
    });
    stroke(g,arcPath,t=>cleft?.004+.002*Math.sin(PI*t):.007+.005*Math.sin(PI*t),cavity,7,X,t=>({jaw:.371*Math.sin(PI*t)}));
    if(cleft)stroke(g,arc(12,t=>o.point(0,nz-(nz-lip)*t,.005)),.005,cavity,6,Y);
    L.nose=form(0,0);L.mouth=o.point(0,lip,.015);L.chin=o.point(0,.15);
  }
  function aquaticSmile(g,d,o,L){
    const {id,nz}=d,buck=id==='octopus';
    let tip=o.point(0,nz);
    const col=mix(ink,d.dark,.332);
    if(buck){
      let last;
      for(const [r,h] of [[1,-.011],[.969,.071],[.87,.133],[.707,.137],[.551,.123],[.454,.056]]){
        const ring=g.row(20,t=>{
          const p=o.point(.164*r*Math.cos(TAU*t),nz+.149*r*Math.sin(TAU*t),h);
          return g.v(p,mix(col,d.fur,smooth(.481,.718,r)));
        },last);
        last=ring;
      }
      g.fan(g.v(o.point(0,nz,.031),col,X),last);
      tip=shift(tip,X,.122);
    }else{
      const wide=id==='frog'?.587:id==='shark'?.392:id==='gardeneel'?.241:id==='crab'?.317:.316;
      const path=arc(25,t=>{
        const k=2*t-1;
        return o.point(k*wide,nz+.086*k*k,.011);
      });
      stroke(g,path,t=>.009+.004*Math.cos(PI*t)**2,col,6,X,(t,p)=>({jaw:Math.sin(t*PI)*.542}));
      if(id==='frog'||id==='turtle'||id==='shark')for(const s of [-1,1]){
        const q=arc(6,t=>o.point(s*(.113+.055*t),nz+.121+.017*t,.009));
        stroke(g,q,t=>.005+.008*Math.sin(PI*t),d.dark,5,Z);
      }
    }
    L.mouth=tip;L.nose=tip;L.chin=o.point(0,.15);
  }
  function smile(g,d,o,L){
    if(d.beak)return beak(g,d,o,L);
    if(pads[d.id])return pad(g,d,o,L);
    if(['octopus','crab','frog','turtle','shark','gardeneel'].includes(d.id))return aquaticSmile(g,d,o,L);
    if(d.id==='monkey'){
      const c=mix(d.dark,ink,.441);
      for(const s of [-1,1]){
        const points=arc(7,t=>o.point(s*(.026+.055*t),d.nz+.013+.032*t-.016*Math.sin(PI*t),.01));
        stroke(g,points,t=>.007+.014*Math.sin(PI*t),c,7,X);
      }
      const lip=d.nz-.151;
      stroke(g,arc(29,t=>o.point(.451*(t-.5),lip+.069*(2*t-1)**2+.019*t,.008)),
        t=>.008+.004*Math.sin(PI*t),c,7,X,t=>({jaw:.713*Math.sin(PI*t)}));
      L.nose=o.point(0,d.nz,.012);L.mouth=o.point(0,lip,.013);L.chin=o.point(0,.151);
      return;
    }
    const broad=d.bear||['tiger','seal','otter','lion'].includes(d.id);
    const long=d.id==='alpaca',buck=d.id==='marmot';
    const polar=d.id==='polarbear';
    const nz=d.nz,w=long?.132:buck?.109:polar?.187:d.bear?.152:broad?.12:d.dog?.128:d.fox?.098:d.rabbit?.069:.084;
    const h=polar?.108:d.bear?.091:broad?.074:d.dog?.081:.053;
    const nc=long?hex(d.pal.nose||'#79492e'):d.nose,col=hex('#875136'),shade=mix(nc,ink,.57);
    const depth=d.dog||broad?.094:d.fox?.078:.043;
    let last;
    const Q=(y,v,h0)=>o.point(y*w,nz+v*h,.008+depth*h0);
    const tip=Q(0,.025,1);
    for(const r of [1,.827,.583,.317]){
      last=g.row(24,t=>{
        const a=t*TAU,u=Math.cos(a),v=Math.sin(a);
        const p=Q(u*r*(polar?.969+.17*v:.925+.419*v),(v*.926+(polar?.092:.197)*u*u-.066)*r,Math.sqrt(1-r*r));
        const c=mix(shade,nc,smooth(-.917,.415,v*r+.189));
        return g.v(p,mix(c,ivory,.369*bell((v*r-.516)/.189)*bell((u*r+.28)/.381)));
      },last);
    }
    g.fan(g.v(tip,nc,X),last);
    const lip=nz-(polar?.206:d.dog||broad||long?.183:d.rabbit?.123:.151),wr=polar?.217:long?.257:d.dog?.256:d.rabbit?.152:.203;
    const edge=arc(9,t=>o.point(0,nz-(nz-lip)*t,.005));
    stroke(g,edge,t=>.004+.002*t,col,6,Y);
    for(const s of [-1,1]){
      if(buck){
        let prev;
        for(const [r,q] of [[1,-.006],[.843,.013],[.639,.019],[.351,.023]]){
          prev=g.row(16,k=>{
            const b=Math.sin(k*TAU),a=Math.cos(k*TAU),t=a=>Math.sign(a)*Math.abs(a)**.531;
            return g.v(o.point(s*.051+.05*r*t(a),lip-.049+.051*r*t(b),q),mix(ivory,d.light,.671*r),null,{jaw:.201});
          },prev);
        }
        g.fan(g.v(o.point(s*.051,lip-.049,.023),ivory,X,{jaw:.201}),prev);
      }
      const strokePath=arc(18,t=>o.point(s*t*wr*(1+.041*s),lip-(polar?.011:long?.041:buck?.016:.034)*Math.sin(PI*t)+(.027-.008*s)*t**5,buck?.017:.005));
      stroke(g,strokePath,t=>.007+.005*t**9,col,7,X,(t,p)=>({jaw:Math.sin(PI*t)}));
      const nostril=arc(7,t=>Q(s*(.577+.199*t),.057+.237*t,.759-.257*t));
      stroke(g,nostril,t=>.002+.004*Math.sin(PI*t),shade,5,Z);
    }
    L.nose=tip;L.mouth=o.point(0,lip-.019,.016);L.chin=o.point(0,.151);
  }
  // 耳廓按耳根、外展角、耳舟深度和软骨折痕放样。耳轴由头骨侧边指向耳尖。
  const pinnae={
    //     耳长、根宽、耳根横距、耳高、向外张开角、前垂幅度
    hare:[1.451,.202,.388,1.269,.249,-.197],bud:[.576,.256,.528,1.232,.51,.024],
    button:[.476,.239,.574,1.246,.488,.073],cap:[.469,.218,.568,1.389,.372,.044],
    fold:[.881,.313,.499,1.224,.536,.496],sail:[.835,.311,.559,1.182,.97,-.317],
    round:[.657,.316,.592,1.217,.531,.037],cloud:[.555,.297,.593,1.255,.512,.026],
    tundra:[.748,.287,.549,1.257,.411,.051],desert:[1.331,.43,.549,1.16,.445,.081],
    lance:[.793,.217,.487,1.363,.316,.076],fern:[.884,.245,.526,1.279,1.014,-.122],
    leaf:[.938,.281,.536,1.295,1.36,.104],tassel:[.843,.272,.588,1.21,1.386,-.149],
    cup:[.493,.205,.669,1.182,.623,.079],lamb:[.909,.237,.542,1.231,1.689,.136],
    palm:[.873,.387,.636,.967,1.496,.037],wing:[1.164,.397,.493,1.126,.412,-.137]
  };
  function pinna(g,d,s){
    const type=d.ear,lop=d.lop&&d.rabbit;
    const [height,w,base,start,angle,fall]=lop?[1.203,.251,.375,1.412,.074,-.035]:
      d.id==='lion'&&d.breed!=='lioness'?[.919,.345,.628,1.276,.468,.329]:
      d.id==='camel'?[.616,.185,.562,1.435,.523,-.147]:
      d.id==='alpaca'?[1.069,.247,.502,1.397,.259,.017]:pinnae[type];
    const drop=lop||type==='fold',round=['round','bud','cap','cloud','button','cup','palm','lamb'].includes(type);
    const contrast=type==='wing'?.232:type==='palm'?.171:round?.201:.226;
    const outer=d.id==='tiger'||d.id==='snowleopard'?d.dark:d.id==='arctichare'?hex('#695749'):d.fur;
    const accent=mix(d.inner,d.light,type==='fern'?.513:d.id==='lion'?.471:.253);
    const project=(t,u,v)=>{
      const radius=drop?Math.sqrt(Math.max(0,1-t**5))*(.632+.481*Math.sin(PI*t*.772)):
        Math.max(0,Math.sin(PI*(.096+.904*t)))**(round?.452:type==='desert'?.593:.776);
      const q=height*t,swivel=angle+s*.034,v0=w*radius*u;
      let y=base+q*Math.sin(swivel)+Math.cos(swivel)*v0,z=start+q*Math.cos(swivel)-Math.sin(swivel)*v0;
      let x=.087+fall*t+(type==='desert'?.126:0)-u*w*.394+v*radius*contrast*(v<0?.872:1-.847*bell(u/.611));
      if(lop){
        const h=1.941*PI*.5*t;
        y=base+.626*Math.sin(1.561*t)+.168*t+.982*v0*Math.cos(h);
        z=start+.266*Math.sin(h)-.767*t**1.7-v0*Math.sin(h);
        x+=.113*Math.sin(PI*t)-.151*t;
      }
      if(type==='fold'){
        // 软骨向前包转。宽度轴随耳轴移动，弧顶和下垂部分保留厚度。
        const a=PI*.872*t,r=(.756+.354*Math.sin(PI*t))*Math.sqrt(1-t**3);
        const axis=unit([.45+.383*t,.784-.179*t,1.472*Math.cos(a)+.052]);
        const width=unit(cross(axis,[.941,-.311,.112])),normal=unit(cross(width,axis));
        const p=[.151+.45*t+.192*t*t,.447+.784*t-.09*t*t,start+.539*Math.sin(a)+.052*t];
        const A=shift(shift(p,width,u*w*r),normal,r*(.099*v+.067*u*u-.045));
        x=A[0];y=A[1];z=A[2];
      }else if(type==='palm'){
        const arc=.016+.011*s+.116*Math.sin(PI*t);
        x=.076+arc-.073*t+.14*v*radius-.117*v0;
        z+=.081*Math.sin(2.47*t);
      }
      if(type==='lamb')z-=.246*t*t;
      return [x,s*y,z];
    };
    let last;
    for(let i=0;i<17;i++){
      const t=1-(1-i/17)**1.372;
      const ring=g.row(22,h=>{
        const a=h*TAU,u=Math.sin(a),v=Math.cos(a),edge=smooth(.612,.914,Math.abs(u));
        const fur=mix(d.fur,outer,smooth(.388,.843,t));
        const shade=mix(fur,d.dark,d.id==='tiger'?.752:.192);
        let c=v>0?mix(mix(accent,d.inner,.236),shade,Math.max(edge,smooth(.732,.972,t),smooth(.361,.187,t))):shade;
        if(d.id==='camel'){
          const inside=Math.max(0,v)*smooth(.746,.17,Math.abs(u));
          c=mix(c,d.dark,.381*smooth(.524,.906,t));
          c=mix(c,d.light,.651*inside*bell((t-.532)/.285));
        }
        if(d.id==='tiger'&&v<0)c=mix(c,d.light,smooth(.536,.242,Math.hypot(u,(t-.642)*2.449)));
        if(type==='hare')c=mix(c,outer,smooth(.767,.94,t));
        if(type==='fold')c=mix(c,d.inner,v>0?.318:.046);
        if(type==='palm'&&v>0)c=mix(c,d.dark,.347*bell((t-.519)/.193)*bell(u/.61));
        return g.v(project(t,u,v),c,null,{ear:s,u:t});
      },last,true,s<0);
      if(!last)g.fan(g.v(project(0,0,0),d.fur),ring,s>0);
      last=ring;
    }
    g.fan(g.v(project(1,0,0),outer,null,{ear:s,u:1}),last,s<0);
    if(['desert','fern','wing','tassel'].includes(type))for(let i=0;i<3;i++){
      const end=.474+.059*i;
      const a=project(.085,-.641,.836),b=project(.341,-.219,.943),c=project(end,.438-.319*i,.957);
      b[0]+=.08;c[0]+=.084;
      lock(g,a,b,c,X,.094,.061,mix(d.dark,d.light,.42),mix(d.fur,d.light,.724),t=>({ear:s,u:.085+(end-.085)*t}));
    }
  }
  // 北极熊的短圆耳从脑壳侧后方翻起，白色厚缘包住耳窝。耳根埋入头部，不留尖角。
  function polarEar(g,d,s){
    const wool=mix(d.fur,ivory,.236),shade=mix(d.dark,hex('#726575'),.463);
    const center=mix(shade,hex('#705353'),.597),edge=mix(d.inner,hex('#d2af95'),.554);
    const ux=.827,uy=.562,co=-.091,cy=.681,cz=1.632;
    function point(a,r,z){
      const w=Math.cos(a),v=Math.sin(a),cup=r*(1-.072*w+.051*v);
      const u=.277*cup*w+.073*cup*v,y=.304*cup*v-.036*cup*w;
      return [co-uy*u+ux*z,s*(cy+ux*u+uy*z),cz+y];
    }
    const root=(p,c)=>g.v(p,c,null,{ear:s,u:clamp((p[2]+.359*s*p[1]-1.482)/.752)});
    let last;
    for(const [r,z,c]of [
      [.366,-.154,d.fur],[.693,-.131,d.fur],[.921,-.068,wool],[1,.006,wool],
      [.968,.074,wool],[.838,.133,d.light],[.703,.157,wool],[.583,.146,wool],
      [.518,.112,edge],[.47,.065,shade],[.345,.049,center],[.178,.052,center]
    ]){
      const ring=g.row(24,t=>{
        const a=TAU*t,v=Math.sin(a),u=Math.cos(a);
        const p=point(a,r,z+.047*r*(v+.431*u)-.017*r*Math.sin(a*3+.53));
        const pigment=mix(c,r<.52&&z>0?edge:d.dark,(.5-.5*v)*.249);
        return root(p,pigment);
      },last,true,s<0);
      if(!last)g.fan(root(point(0,0,-.172),d.fur),ring,s>0);
      last=ring;
    }
    g.fan(root(point(0,0,.049),center),last,s<0);
  }
  function ear(g,d,s){
    if(d.ear==='polar')return polarEar(g,d,s);
    if(d.ear==='none')return;
    if(pinnae[d.ear]||d.lop&&d.rabbit)return pinna(g,d,s);
    const hare=d.ear==='long',brush=d.ear==='brush',dog=d.ear==='shiba';
    const base=hare?.423:dog?.584:brush?.63:.619;
    const height=hare?1.433:dog?.81:brush?1.114:1.014;
    const bind=(q,t)=>({ear:s,u:t});
    function cup(t,u,v){
      const spread=hare?.246*t+.042*s*t:dog?.137*t:brush?.407*t:.264*t;
      const w=(hare?.238:dog?.344:brush?.368:.348)*(hare?.85+.18*Math.sin(PI*t):1.143-.381*t)
        *Math.sqrt(Math.max(0,1-t**(hare?5:dog?3:1.533)));
      const y=base+spread+w*u-(hare?.11:.283)*(1-smooth(0,.441,t));
      const z=1.139+height*t-.106*u*w;
      const forward=.217+.048*s*t+.079*t*t;
      const hollow=hare?.148:dog?.188:.193;
      const side=(v<0?1.003:.955-.604*bell(u/.572));
      const x=forward-.461*w*u+hollow*v*side*Math.sqrt(1-t**3)+(v>0?.102:-.074)*(1-t);
      return [x,s*y,z];
    }
    const cream=mix(d.light,ivory,.371),inner=mix(d.inner,darkEar(d),.23),outer=darkEar(d);
    let last;
    for(let i=0;i<21;i++){
      const t=1-(1-i/21)**1.366;
      const ring=g.row(32,f=>{
        const u=Math.sin(f*TAU),v=Math.cos(f*TAU),edge=smooth(.71,.954,Math.abs(u)),tip=smooth(.805,1,t);
        const outside=mix(mix(d.fur,outer,.258+.472*t),outer,edge*.726+tip*.232);
        const bare=mix(mix(inner,d.inner,smooth(.257,.921,t)+edge*.126),cream,.307*smooth(.201,.823,t));
        const c=v>0?mix(bare,outside,Math.max(edge,tip,smooth(.281,.102,t))):outside;
        const q=cup(t,u,v);
        return g.v(q,c,null,bind(q,t));
      },last,true,s<0);
      if(!last)g.fan(g.v(cup(0,0,0),outer),ring,s>0);
      last=ring;
    }
    const top=cup(1,0,0);g.fan(g.v(top,outer,null,bind(top,1)),last,s<0);
    if(!hare&&!dog)for(let i=0;i<3;i++){
      const b=.152-.034*i,k=[.736,.618,.551][i]+.019*s;
      const a=cup(b,-.719,.91),m=cup((b+k)*.5,-.296+.128*i,.918),e=cup(k,[-.132,.191,.434,.514][i],.89);
      a[0]+=.028;m[0]+=.127;e[0]+=.081;m[2]+=.094;
      lock(g,a,m,e,X,.143,.06,mix(d.fur,cream,.621),cream,t=>({ear:s,u:(1-t)*b+t*k}));
    }
  }
  function darkEar(d){
    return d.fox&&d.breed==='red'?hex('#673325'):d.dark;
  }
  function sideLocks(g,d,o,side){
    const k=d.locks;if(!k||d.id==='camel'||d.id==='tiger'||d.id==='snowleopard')return;
    for(let i=0;i<o.tufts.length;i++){
      if(k<.183||k<.462&&i%3===0)continue;
      const [height,from,to,w,y,x,z]=o.tufts[i];
      let last;
      for(const t of [0,.234,.446,.646,.817,.931,.99]){
        const az=side*(from-.221+(to-from+.221)*t);
        const taper=(1-t**1.72)*(.973+.092*Math.sin(4*t)),strain=t*t;
        const rise=(.044+.04*Math.sin(1.41*i+side))*(1-t)-.039*Math.sin(PI*t)+side*.027*Math.cos(i*1.817);
        const zc=height+rise;
        const ring=g.row(8,f=>{
          const u=Math.cos(f*TAU),v=Math.sin(f*TAU);
          const ph=Math.asin(clamp((zc+u*w*taper-o.cz)/o.h,-.985,.988));
          const p=o.shell(az,ph),n=unit([p[0]-.071,p[1],(p[2]-o.cz)*1.086]);
          const lift=(.104*v-.049)*taper-.107*(1-t)**2;
          const q=shift(p,n,lift);
          q[0]+=k*x*strain;q[1]+=k*y*strain*side;q[2]+=z*strain;
          const normal=unit([n[0]+.162*t*k,n[1],n[2]+.172*u]);
          let c=dye(d,p);
          if(i<6)c=mix(c,i<2?d.fur:d.light,(i<2?.384:d.feline||d.fox?.836:.249)*t);
          return g.v(q,c,normal);
        },last,true,side<0);
        if(!last)g.fan(g.v(o.shell(az,Math.asin((height-o.cz)/o.h)),d.fur),ring,side>0);
        last=ring;
      }
      const e=o.shell(side*to,Math.asin((height+side*.027*Math.cos(i*1.817)-o.cz)/o.h));
      g.fan(g.v(add(e,[k*x,k*y*side,z]),dye(d,e)),last,side<0);
    }
  }
  function comb(g,d,o){
    const {fur,dark,light}=d;
    for(const s of [-1,1]){
      sideLocks(g,d,o,s);
      const r=d.fox?1.06:d.dog?.958:1;
      const side=(x,y,z)=>[x,s*y*r,z];
      // 长须贴着唇垫生长，末端向后下方自然垂落。
      if(d.feline||d.fox||['seal','otter','hamster'].includes(d.id))for(let i=0;i<3;i++){
        const root=o.point(s*(.409+i*.04),d.nz-.101-i*.038,.011);
        const end=side(.762-.127*i,1.193-.086*i,.729-.183*i);
        const p=mix(root,end,.459);p[0]+=.057;p[2]+=.062;
        stroke(g,arc(14,t=>mix(mix(root,p,t),mix(p,end,t),t)),t=>.001+.004*(1-t),
          d.breed==='black'?mix(fur,ivory,.644):mix(ink,dark,.638),5,Z);
      }
    }
    if(d.beak||d.hoof||d.bear||!d.locks||['hedgehog','porcupine','dragon','lion','seal'].includes(d.id))return;
    const crown=.13+2*d.hc;
    const forelock=[
      [[.10,-.118,-.16],[-.078,.076,.173],[-.245,.124,.206],.104],
      [[.058,-.064,-.146],[-.209,-.239,.157],[-.321,-.169,.143],.114],
      [[.053,.011,-.114],[-.174,.222,.109],[-.326,.285,.069],.102],
      [[-.191,.017,-.133],[-.412,.023,.061],[-.651,.074,-.063],.133]
    ];
    for(const [a,b,c,w] of forelock){
      const scale=d.id==='monkey'?1.361:d.id==='tiger'||d.id==='snowleopard'?.591:d.id==='meerkat'?.247:d.id==='capybara'?.604:d.rabbit?.41:d.dog?.66:d.fox?.747:1;
      const rise=p=>[p[0]*(d.id==='monkey'?-.933:1),p[1]*scale,p[2]*scale+crown];
      lock(g,rise(a),rise(b),rise(c),unit([.89,.09,.49]),w,.092,fur,mix(fur,light,.347));
    }
  }
  function horns(g,d,s){
    const {id,breed}=d,iv=hex(d.pal.horn||'#e3b969'),edge=mix(iv,ink,.579);
    const sweep=(points,radius,c=iv,band=0)=>{
      const samples=[];
      for(let i=0;i<points.length-1;i++){
        const a=points[Math.max(0,i-1)],b=points[i],u=points[i+1],v=points[Math.min(points.length-1,i+2)];
        for(let j=0;j<5;j++){
          const t=j/5;
          samples.push(b.map((x,k)=>.5*((2*x)+(-a[k]+u[k])*t+(2*a[k]-5*x+4*u[k]-v[k])*t*t+(-a[k]+3*x-3*u[k]+v[k])*t*t*t)));
        }
      }
      samples.push(points.at(-1));
      const path=samples.map(([x,y,z])=>[x,s*y,z]);
      stroke(g,path,t=>radius*Math.max(.023,(1-t)**.603)*(1+band*.13*Math.cos(53*t)),
        t=>mix(c,edge,.179+.284*t+band*.186*(1+Math.cos(53*t))),10,Y);
    };
    if(id==='cow'){
      sweep([[-.034,.542,1.486],[-.071,.786,1.659],[.012,.91,1.857]],.121);
    }else if(id==='yak'){
      sweep([[-.118,.59,1.383],[-.063,.956,1.562],[.071,1.254,1.781],[.192,1.242,2.103],[.262,1.047,2.336]],.167);
    }else if(id==='antelope'){
      const bends=breed==='tibet'?.361:.203;
      sweep([[-.071,.336,1.574],[-.094,.56,1.959],[-bends,.663,2.34],[-bends-.163,.591,2.681],[-bends+.012,.5,2.903]],.13,iv,1);
    }else if(id==='deer'&&breed==='buck'){
      const brown=hex('#885837');
      sweep([[-.126,.367,1.566],[-.129,.62,1.815],[-.173,.853,2.121],[-.278,.963,2.469],[-.344,.878,2.714]],.106,brown);
      sweep([[-.129,.62,1.815],[.087,.576,2.066],[.207,.633,2.328]],.078,brown);
      sweep([[-.174,.834,2.108],[-.082,1.087,2.27],[-.097,1.173,2.53]],.071,brown);
    }else if(id==='dragon'){
      sweep([[-.059,.341,1.443],[-.174,.498,1.832],[-.351,.588,2.003],[-.485,.633,2.214]],.154);
    }
  }
  // 鬃毛和刺从后脑向颈侧分层梳下，毛根埋进皮肤。豪猪的长刺有浅色横带，刺猬以短钝棕刺覆盖。
  function nape(g,d,o){
    const cat=d.id==='lion',crested=d.id==='porcupine',h=d.hc;
    const base=cat?hex(d.pal.mane||'#a8582a'):d.dark;
    const black=mix(base,ink,cat?.271:.178),warm=cat?hex(d.pal.mane2||'#c8743a'):mix(d.light,base,.609);
    const rows=cat?[[1.211,5],[.707,7],[.211,8],[-.109,7]]:
      [[1.206,6],[.931,8],[.643,11],[.306,12],[-.02,12],[-.274,10]];
    const n=crested?6:8;
    for(const [row,[lat,count]] of rows.entries())for(let i=0;i<count;i++){
      const a=i/(count-1)*2-1,wave=Math.sin(i*6.019+row*31.41+8.712*i),hand=a<0?-1:1;
      const lean=cat?.218:crested?.219:.194;
      const spread=(cat?.777:crested?1.386:1.212)+(row===0?-.263:row===1?-.109:0);
      const az=a*spread+.056*wave;
      const start=lat+.047*Math.cos(i*9.38+row*5.61);
      const drop=(cat?.523:crested?.393:.425)+.089*wave;
      const tone=.157*wave;
      let last,tip,normal;
      const marks=crested?[0,.318,.431,.672,.719,.891,.982]:[0,.261,.459,.691,.849,.969];
      for(const t of marks){
        const turn=PI+az+hand*lean*t*(.44+.703*Math.abs(a))+.068*Math.sin(2.96*t);
        const ph=start-drop*t;
        const p=o.shell(turn,ph),axis=unit([p[0]-.071,p[1],(p[2]-o.cz)/h]);
        const y=unit([Math.sin(turn),-Math.cos(turn),-.077]);
        const radius=(cat?.246:crested?.126:.163)*(1+.118*wave)*(1-t**1.913);
        const loft=crested?t**1.464:Math.sin(t*PI*.669),length=crested?.487:cat?.286:.222;
        const rise=-.087+.114*Number(cat)+(length+.047*wave)*loft-(crested?0:.024*t*t);
        const pos=shift(p,axis,rise),fade=(cat?.373:.669)*t+t*t*.121;
        const light=crested&&t>.43&&t<.7?mix(ivory,warm,.442+tone):mix(black,warm,clamp(fade+tone));
        const ring=g.row(n,r=>{
          const u=Math.cos(r*TAU),v=Math.sin(r*TAU);
          const q=shift(shift(pos,y,radius*u),axis,radius*v*(cat?.63:.78));
          const shade=.038*(1-v)+.084*u*u;
          const N=unit(shift(shift(axis,y,crested?.864*u:.479*u),Z,-.332*t));
          return g.v(q,mix(light,black,shade),N);
        },last,true,true);
        if(!last)g.fan(g.v(pos,base,axis),ring);
        tip=pos;normal=axis;last=ring;
      }
      g.fan(g.v(shift(tip,Z,-.015),warm,normal),last,true);
    }
  }
  function crown(g,d,o){
    const {id,breed,fur,dark,light,pal}=d,z=.13+2*d.hc;
    for(const s of [-1,1])horns(g,d,s);
    if(id==='lion'&&breed!=='lioness'){
      const amber=hex(pal.mane||'#a8582a'),sun=hex(pal.mane2||'#c8743a');
      for(let i=0;i<29;i++){
        const a=i*TAU/29,u=Math.cos(a),v=Math.sin(a);
        if(v<-.683)continue;
        const n=unit([.419,u,v]),w=.077*Math.sin(2.46*i);
        const b=[.397,.674*u,o.cz+.616*v];
        const m=[.124,1.342*u-.063*v,o.cz+1.147*v+.11*u];
        const e=[-.618-.135*Math.sin(i*2.64),u*(1.272+w)+.131*v,Math.max(.32,o.cz+(1.093+w)*v-.076*u)];
        lock(g,b,m,e,n,.216,.156,mix(amber,sun,.382+.143*v),mix(amber,dark,.249));
      }
      nape(g,d,o);
    }
    if(id==='hedgehog'||id==='porcupine')nape(g,d,o);
    if(id==='zebra'||id==='dragon'||id==='shark'){
      const shark=id==='shark',dragon=id==='dragon';
      const count=shark?1:dragon?5:15;
      for(let i=0;i<count;i++){
        const a=PI*.573*i/count+(shark?.139:.084);
        const p=[-.838*Math.sin(a),0,o.cz+.775*Math.cos(a)];
        const root=shift(p,[Math.sin(a),0,-Math.cos(a)],.173);
        const tip=shift(p,[-Math.sin(a),0,Math.cos(a)],shark?.448:dragon?.284:.154+.069*Math.sin(PI*i/count));
        tip[0]-=shark?.448:dragon?.277:.241;
        if(!dragon&&!shark){
          tip[2]+=.122*Math.cos(a)+.029*Math.cos(i*9.516);
          tip[1]+=.078*Math.sin(4.219*i);
          tip[0]-=.034*Math.sin(i*6.987);
        }
        const c=dragon?d.inner:shark?mix(dark,fur,.518):mix(dark,ink,.243);
        lock(g,root,shift(mix(root,tip,.541),Z,.098),tip,Y,shark?.397:dragon?.169:.217,shark?.084:dragon?.121:.161,c,mix(c,light,.188));
      }
    }
    if(['yak','cow','deer','antelope'].includes(id)){
      const long=id==='yak',yarn=mix(fur,light,long?.422:.176),k=long?11:4;
      for(let i=0;i<k;i++){
        const u=(i+.421)/(k-.146)-.5,y=u*(long?1.263:.694),h=z-(long?.534:.294)*y*y;
        const b=[.019,y,h-.23],m=[.519+.109*Math.sin(17*i),y+.011,h+(long?.297-.071*Math.cos(i*2.06):.094)];
        const e=[(long?.935:.805)-.527*y*y,y+.139*Math.sin(i*8),h-(long?.497:.239)+.081*Math.cos(4.961*i)];
        const flax=mix(yarn,dark,long?.13+.139*Math.cos(i*1.876):.022*i);
        lock(g,b,m,e,unit([.639,y,1]),long?.187:.156,long?.159:.111,flax,mix(flax,light,long?.197:.282));
      }
    }
    if(id==='shark'){
      // 鳃裂沿鳃盖逐条缩短，依附头侧曲面。
      for(const side of [-1,1])for(let i=0;i<3;i++){
        const points=arc(9,t=>{
          const p=o.shell(side*(1.259+.126*i+.056*Math.sin(t*PI)),.252-t*(.427-.048*i));
          p[1]+=.009*side;return p;
        });
        stroke(g,points,t=>.004+.014*Math.sin(t*PI),mix(dark,ink,.177),5,X);
      }
    }
    if(d.beak||id==='crab'||id==='pig'){
      const chick=id==='chick',plume=id==='parrot',length=plume?.792:chick?.51:.366;
      const hue=plume?hex(pal.crest||'#f7c260'):mix(fur,light,.132);
      if(d.beak||id==='pig'){
        const blades=plume?5:chick?4:id==='penguin'?2:3;
        for(let i=0;i<blades;i++){
          const s=i/(blades-1)-.5,w=(plume?.078:.108)+Math.cos(PI*s)*.079;
          const rise=plume?.407-.424*s*s+.089*Math.sin(i*2.331):chick?.213:id==='penguin'?.046:.083;
          const b=[.259,.173*s,z-.126],m=[-.154,s*(plume?.684:.411),z+rise+.113];
          const e=[-length+.289*s,(plume?.951:.541)*s,z+rise-.153+.091*Math.sin(5*i)];
          lock(g,b,m,e,unit([.714,s,.787]),w,.09,hue,mix(hue,plume?dark:light,.417));
        }
      }
      if(id==='crab')for(const s of [-1,1]){
        const points=arc(13,t=>[.533+.121*t*t,s*(.172+.117*t),1.158+.936*t-.349*t*t]);
        stroke(g,points,t=>.031-.014*t+.046*bell((t-.94)/.041),dark,9,Y);
        for(let i=0;i<3;i++){
          const p=o.shell(s*1.729,.172-i*.293);
          lock(g,shift(p,Y,-.182*s),shift(p,Y,.134*s),shift(shift(p,Y,.157*s),X,-.201),unit([-.22,s,.119]),.173,.092,fur,dark);
        }
      }

    }
  }
  function feather(g,b,m,e,w,color,tip,parrot){
    const tangent=unit(sub(e,b)),span=unit(cross(Z,tangent)),up=unit(cross(tangent,span));
    let last;
    for(const t of [0,.159,.317,.466,.591,.722,.823,.904,.959,.987,.998]){
      const p=mix(mix(b,m,t),mix(m,e,t),t);
      const r=Math.sqrt(1-t**(parrot?2.384:5.112))*(.651+.463*Math.sin(2.837*t));
      const ring=g.row(12,v=>{
        const a=TAU*v,u=Math.cos(a),z=Math.sin(a);
        const q=shift(shift(p,span,w*u*r),up,w*r*(.232*z-.212*u*u));
        const hue=mix(color,tip,.158+.487*t+.191*u*u);
        const c=mix(hue,ivory,z>0?.214*bell(u/.161):.034);
        return g.v(q,c,null,{tail:t});
      },last);
      if(!last)g.fan(g.v(p,color,null,{tail:0}),ring,true);
      last=ring;
    }
    g.fan(g.v(e,tip,unit(shift(tangent,up,.861)),{tail:1}),last);
  }
  function train(g,d){
    const {id,tail,fur,dark,light,pal}=d;
    const bird=d.beak,seal=id==='seal',quills=tail==='quill',parrot=tail==='quills';
    const count=seal?2:quills?9:tail==='down'?4:7;
    for(let i=0;i<count;i++){
      const h=i/(count-1)*2-1,spread=quills?.336:seal?.325:tail==='down'?.342:parrot?.323:.347;
      const w=seal?.231:parrot?.13:quills?.048:tail==='down'?.148:.154;
      const len=seal?1.026:quills?.731:parrot?1.654:tail==='down'?.871:tail==='wedge'?.929:1.104;
      const b=[.121,.097*h,.087],m=[-len*.641,.591*spread*h,.143-.074*h*h];
      const e=[-len*(1-(parrot?.345:.125)*h*h),spread*h,seal?-.157:tail==='down'?.393+.191*Math.cos(2*h):(-.247-.152*h*h)*len];
      const c=parrot?hex((i%2?pal.tail:pal.tail2)||pal.base):seal||bird?fur:dark;
      const tint=quills?light:seal?mix(fur,dark,.539):parrot?mix(c,light,.216):mix(c,dark,.383);
      if(bird||seal)feather(g,b,m,e,w,c,tint,parrot);
      else lock(g,b,m,e,Z,w,.059,c,tint,t=>({tail:t}));
    }
  }
  function tailMesh(d){
    const g=build(),type=d.tail;
    if(type==='none')return null;
    if(d.beak||type==='flukes'||type==='quill'){
      train(g,d);
      const len=type==='quills'?1.613:type==='quill'?.773:1.016;
      const fan=bindTail(g.seal(),t=>[-len*t,0,.143*t-.339*t*t]);
      fan.fan=true;fan.longFan=type==='quills';
      if(d.id==='parrot')fan.rimDrop=.747;
      return fan;
    }
    const roll=type==='roll',brush=type==='brush'||type==='flare',loop=type==='loop',plume=type==='plume';
    const bob=['bob','puff','pom','fleece','stub','flag'].includes(type);
    const tassel=['tassel','switch','broom'].includes(type),spring=type==='spring';
    function guide(t){
      if(bob){
        const len=type==='stub'?.662:type==='flag'?.751:type==='puff'?.615:.68;
        return [-len*t,.025*Math.sin(PI*t),type==='flag'?.394*t:flop(t,type)];
      }
      if(spring){
        const a=TAU*1.251*t;
        return [-.776*t-.202*Math.sin(a),.221*t+.085*Math.sin(a),.214*(1-Math.cos(a))+.077*t];
      }
      if(brush||plume)return [-(plume?2.21:type==='flare'?1.75:1.961)*t,.335*t*t,-.816*Math.sin(t*2.722)-.145*t];
      if(tassel)return [-(type==='tassel'?1.374:.69)*t-.365*Math.sin(t*PI),.235*t*t,-1.719*Math.max(0,t)**1.456];
      if(type==='brushlet'||type==='rod'||type==='rudder')return [-(type==='brushlet'?1.17:1.684)*t,.272*t*t,-.696*t-.381*Math.sin(PI*t)];
      if(type==='caudal'||type==='spade'||type==='eel')return [-1.816*t,.199*t*t,-.613*Math.sin(2.83*t)];
      if(type==='rope')return [-1.627*t-.261*Math.sin(PI*t),.376*t*t,-1.019*Math.sin(3.249*t)];
      const a=(roll?1.663:loop?1.597:1.371)*PI*t-1.039;
      const r=roll?.459:loop?.663:.738;
      return [-r*(Math.sin(a)+.862)-(roll||loop?.716:.521)*t,.267*t+.104*t*t,r*(.507-Math.cos(a))+.092*t];
    }
    function flop(t,kind){
      if(kind==='stub'||kind==='fleece')return -.326*t;
      return .089*t+.106*t*t;
    }
    function girth(t){
      if(bob)return (type==='stub'?.123:type==='puff'?.161:type==='flag'?.181:.268)*(.703+.357*Math.sin(PI*t));
      if(spring)return .074-.043*t;
      if(loop)return .118-.038*t;
      if(tassel)return type==='broom'?.122+.179*t:.083+.038*bell(t/.149)+.094*bell((t-.898)/.122);
      if(type==='rod'||type==='rope')return .156-.072*t;
      if(type==='spade'||type==='caudal'||type==='eel')return .324-.223*t;
      if(type==='rudder')return .264-.179*t;
      if(type==='brushlet')return .153+.034*Math.sin(PI*t);
      if(brush||plume)return (plume?.223:.186)+.209*Math.sin(PI*t);
      return roll?.193+.112*Math.sin(PI*t):.172+.109*t;
    }
    const hint=Y,steps=bob?16:spring?35:44;
    let last;
    for(let i=0;i<steps;i++){
      const t=1-(1-i/steps)**1.178;
      const p=guide(t),vec=unit(sub(guide(t+.001),guide(t-.001))),up=unit(cross(vec,hint)),right=unit(cross(up,vec));
      const r=girth(t)*Math.sqrt(Math.max(0,1-t**(bob?5:brush?3:12)));
      const ring=g.row(16,f=>{
        const u=Math.cos(TAU*f),v=Math.sin(TAU*f),j=t+.016*Math.cos(3*TAU*f+t*4);
        const q=shift(shift(p,right,u*r),up,v*r*(brush?.934:type==='caudal'?1.146:1));
        let c=d.fur;
        if(d.cat&&d.pal.pattern==='point')c=mix(c,d.dark,.921);
        if(d.cat&&(d.pal.pattern==='tabby'||d.pal.pattern==='mackerel')){
          c=mix(c,d.dark,.947*smooth(-.166,.227,Math.sin(10.79*PI*j)));
          c=mix(c,d.light,smooth(.813,.914,j));
        }
        if(type==='rope')c=mix(c,d.dark,smooth(.074,.581,Math.cos(17.16*PI*j))*.932);
        if(type==='eel'){
          const bands=d.breed==='orange';
          const dot=bell(1.916*Math.cos(f*TAU*3+2.383*j))*bell(2.26*Math.sin(6.6*PI*j));
          c=mix(c,d.dark,bands?smooth(.082,.69,Math.cos(9.629*PI*j)):smooth(.144,.577,dot));
        }
        if(plume)c=mix(c,d.dark,smooth(-.046,.49,Math.cos(14.861*PI*j))*.827);
        if(tassel)c=mix(c,d.dark,smooth(.669,.84,j));
        if(roll)c=mix(c,d.light,smooth(-.14,.673,v));
        if(bob&&d.id!=='hippo'||brush||roll)c=mix(c,d.light,smooth(brush?.644:roll?.761:.063,brush?.748:roll?.906:.426,j));
        if(type==='spade'||type==='caudal')c=mix(c,d.light,smooth(.19,.748,v));
        return g.v(q,c,null,{tail:t});
      },last);
      if(!last)g.fan(g.v(p,d.fur,null,{tail:0}),ring,true);
      last=ring;
    }
    g.fan(g.v(guide(1),d.light,null,{tail:1}),last);
    if(tassel)for(let i=0;i<7;i++){
      const a=i*2.39996,b=guide(.643),e=shift(guide(.994),[Math.cos(a),Math.sin(a),-1],.131+.06*Math.sin(2*a));
      lock(g,b,shift(guide(.877),[Math.cos(a),Math.sin(a),0],.174),e,X,.086,.071,d.dark,mix(d.fur,d.dark,.826),t=>({tail:.643+.357*t}));
    }
    if(type==='spade'||type==='caudal'){
      const shark=type==='caudal';
      for(const s of [-1,1]){
        const b=guide(.731),m=guide(.974),e=guide(1);
        if(shark){
          m[2]+=.321*s;e[2]+=s<0?-.41:.838;e[0]-=s<0?.264:.487;
        }else{
          m[1]+=.111*s;e[1]+=.044*s;e[0]-=.428;e[2]+=.194;
        }
        lock(g,b,m,e,shark?Y:Z,shark?.293:.233,.079,d.fur,shark?d.dark:d.inner,t=>({tail:.731+.269*t}));
      }
    }
    const t=bindTail(g.seal(),guide);
    t.short=bob||spring;t.spring=spring;t.plume=plume;t.long=plume||type==='spade'||type==='caudal';
    t.shortSwitch=tassel&&type!=='tassel';
    // 弯尾、蓬尾与垂下的鬃尾有不同的内侧净空，按各自的尾节长度收拢。
    t.wallArc=({cat:2.647,dog:1.164,fox:2.183,arcticfox:2.183,tiger:2.512,lion:.294})[d.id]||0;
    // 狭谷的立壁高过全身。鬃尾贴腿侧绕回，水獭只转动末端，雪豹的蓬尾提前半节收拢。
    if(d.id==='lion')t.rimArc=1.971;
    if(d.id==='otter')t.rimArc=.963;
    if(d.id==='snowleopard')t.rimBend=.684;
    if(t.shortSwitch)t.rimDrop=.168;
    if(d.id==='cat')t.rimDrop=.254;
    return t;
  }
  // 预烘每枚尾椎到皮肤的横截面。坐卧时由尾根向外逐节弯曲，沿实际弧长铺到腿侧。
  // 曲线本身承担承重和摆动，不能整条尾巴刚性翻转或把落到地面下的部分削平。
  function bindTail(t,guide){
    const K=36,{bones,P,N}=t;
    const spine=[],table=new Float32Array(bones.length/2*7);
    let length=0;
    for(let k=0;k<=K;k++){
      const p=guide(k/K),prev=spine.at(-1);
      const x=unit(sub(guide((k+.012)/K),guide((k-.012)/K)));
      const normal=unit(cross(x,Y)),y=unit(cross(normal,x));
      const span=prev?Math.hypot(...sub(p,prev.p)):0;
      length+=span;
      spine.push({p,x,y,z:normal,length,span,radius:0});
    }
    for(let i=0;i<bones.length;i+=2){
      const k=Math.round(bones[i+1]*K),j=bones[i],b=spine[k],h=i*7/2;
      const dot=(a,x,y,z)=>a[0]*x+a[1]*y+a[2]*z;
      table[h]=k;
      let col=0;
      for(const vec of [b.x,b.y,b.z]){
        table[h+1+col]=dot(vec,P[j]-b.p[0],P[j+1]-b.p[1],P[j+2]-b.p[2]);
        table[h+4+col]=dot(vec,N[j],N[j+1],N[j+2]);col++;
      }
      b.radius=Math.max(b.radius,Math.abs(table[h+3]));
    }
    for(let i=0;i<=K;i++){
      const a=spine[i];
      a.radius=Math.max(a.radius,(spine[i-1]?.radius||0)*.919);
    }
    for(let i=K;i>=0;i--){
      const a=spine[i];
      a.radius=Math.max(a.radius,(spine[i+1]?.radius||0)*.919);
    }
    t.spine=spine;t.table=table;
    return t;
  }
  function settle(slot,move,r,time,seat,lie,beat,speed){
    const {t,P,N}=slot,{spine,bones,table}=t;
    const [a,b,c]=move.tail,floor=move.floor||0;
    const frame=slot.frame||=new Float32Array(37*12);
    const lift=slot.lift||=new Float32Array(37);
    const twitch=.046*Math.sin(time*1.371)*seat*(1-lie*.67);
    // 长尾收在被角内。只在短床上仰卧时改变弯曲，保留尾椎长度和尾尖的小幅摆动。
    const tip=move.duvet&&!t.short&&!t.fan?spine[spine.length-1]:null;
    const curl=tip?(.836+.164*lie)*(tip.radius>.381?.558*smooth(.68,.967,lie):1.88*smooth(2.25,2.395,tip.length)):0;
    // 越过扶手时先提尾梢。每节仍然绕自身前一节旋转，坐定后再落在坐垫上。
    const crest=move.chairArms&&!t.short&&(!t.fan||t.longFan)?(t.plume?1.942:1.463)*Math.sqrt(Math.max(0,Math.sin(PI*seat)))*r:0;
    const relax=t.spring?0:seat;
    const high=(seat<1||t.spring)&&!move.swim;
    let x=a,y=b,z=c,yaw0=0,roll0=0,prior=c;
    lift.fill(0);
    for(let i=0;i<spine.length;i++){
      const bone=spine[i],{length,span,radius}=bone;
      // 两边都有扶手的阅读椅。长尾贴着大腿外侧绕回膝前，保留节长和末梢的摆动。
      const bend=t.fan&&(t.longFan&&move.backed||move.rocker)?2.093:t.short||t.fan?3.034:move.chairArms?
        2.291-2.057*smooth(.096,1.887,length)-.583*smooth(1.526,3.309,length):
        2.917-1.557*smooth(.061,1.471,length)-1.292*smooth(1.285,2.859,length)-.281*smooth(2.703,3.79,length);
      const flat=t.short||t.fan?1.419:1.623-1.602*smooth(.631,2.224,length);
      // 旅行包缀在右胯。卧倒时绕到左胯，沿空着的腿侧展开。
      let angle=bend+(TAU-flat-bend)*lie+twitch*length;
      if(tip){
        // 在床沿坐稳时先把尾巴折到左边，躺下时不用从髋侧绕过整圈。
        angle=TAU-flat-.061*(1-lie)+twitch*length;
        if(t.plume)angle+=.168*(1-smooth(.342,1.121,length));
        if(curl)angle+=curl*smooth(.697,1,length/tip.length);
      }
      const h=span*r,base=floor+(.011+radius)*r;
      const q=base+(c-base)*(1-smooth(0,t.short||t.fan?1.211-.683*lie:1.193-.938*lie,length))
        +crest*smooth(.091,1.229,length);
      let dz=i?clamp((q-prior)/(h||1),-.828,.614):-.24*(1-lie);
      prior=q;
      let roll=0;
      if(move.swim){
        angle=PI+.311*Math.sin(4.169*time-1.966*length)*smooth(0,2.619,length);
        dz=(t.longFan?.269:.107)+.163*Math.cos(3.639*time-1.344*length);
      }
      if(high){
        const u=i/(spine.length-1);
        // 门道里先从尾根后两节收拢，短绒团尾和硬质尾翎保持原形。
        const rim=move.rimFold||0,wall=move.wallFold||rim;
        const coil=t.long?2.407*(move.roomFold||0)-(t.plume ? .125 : .392)*wall:(t.wallArc||0)*wall+(t.rimArc||0)*rim;
        const fold=coil*smooth(.019,t.wallArc>2.4 ? .714 : t.rimBend&&rim?t.rimBend:.942,u);
        const yaw=-fold+(move.tailYaw??-.381)+(t.spring?1.931*lie:0)+beat*(.244*Math.sin(time*speed-1.47*u)+.041*Math.cos(time*1.88))*u+(move.sway||0)*u;
        const dip=t.spring&&move.duvet?.763*Math.sin(PI*lie):0;
        const pitch=(move.tailPitch||0)-dip-(t.rimDrop||0)*rim+(move.hall&&t.shortSwitch ? .286 : 0)+beat*.077*Math.sin(time*speed*.679-.92*u)*u;
        const sy=Math.sin(yaw),cy=Math.cos(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch);
        const dir=bone.x,w=bone.y,dx=cp*dir[0]+sp*dir[2],wx=cp*w[0]+sp*w[2];
        const tx=dx*cy-dir[1]*sy,ty=dx*sy+dir[1]*cy,tz=cp*dir[2]-sp*dir[0];
        const rx=wx*cy-w[1]*sy,ry=wx*sy+w[1]*cy,rz=cp*w[2]-sp*w[0];
        let home=Math.atan2(ty,tx);
        if(!i)yaw0=angle;
        while(home<yaw0-PI)home+=TAU;
        while(home>yaw0+PI)home-=TAU;
        yaw0=home;
        const hx=Math.sin(home),hy=-Math.cos(home);
        let trim=Math.atan2(-rx*tz*hy+ry*tz*hx+rz*(tx*hy-ty*hx),rx*hx+ry*hy);
        while(trim<roll0-PI)trim+=TAU;
        while(trim>roll0+PI)trim-=TAU;
        roll0=trim;roll=trim*(1-relax);
        angle=home+(angle-home)*relax;
        dz=tz+(dz-tz)*relax;
      }
      const u=Math.cos(angle),v=Math.sin(angle),s=Math.sqrt(Math.max(0,1-dz*dz));
      const rt=Math.cos(roll),st=Math.sin(roll);
      x+=h*s*u;y+=h*s*v;z+=h*dz;
      const k=12*i;
      // 尾根位于骨盆内。通过外衣的隐蔽段贴腰，仰卧时经髋侧出口，短尾也露在衣外。
      const threaded=r*smooth(0,.251,i/(spine.length-1));
      const hem=t.short?.216:t.fan?.196:0;
      const side=t.short?.833:t.fan?.758:.228;
      frame[k]=x-threaded*hem*(1-lie);
      frame[k+1]=y-threaded*lie*side;
      frame[k+2]=z;
      frame[k+3]=u*s;frame[k+4]=v*s;frame[k+5]=dz;
      frame[k+6]=v*rt+u*dz*st;frame[k+7]=-u*rt+v*dz*st;frame[k+8]=-s*st;
      frame[k+9]=u*dz*rt-v*st;frame[k+10]=v*dz*rt+u*st;frame[k+11]=-s*rt;
    }
    let contact=false;
    for(let i=0,h=0;i<bones.length;i+=2,h+=7){
      const idx=table[h],k=idx*12,j=bones[i];
      for(let l=0;l<3;l++){
        const a=frame[k+3+l],b=frame[k+6+l],c=frame[k+9+l];
        P[j+l]=frame[k+l]+r*(a*table[h+1]+b*table[h+2]+c*table[h+3]);
        N[j+l]=a*table[h+4]+b*table[h+5]+c*table[h+6];
      }
      const delta=move.swim?0:floor+.004*r-P[j+2];
      if(delta>lift[idx]){contact=true;lift[idx]=delta;}
    }
    if(contact){
      // 按截面整圈抬起，保留体积。相邻尾椎共同分担，软毛、尾穗和羽扇同样参与地面接触。
      for(let i=1;i<lift.length;i++)lift[i]=Math.max(lift[i],lift[i-1]*.782);
      for(let i=lift.length-2;i>=0;i--)lift[i]=Math.max(lift[i],lift[i+1]*.782);
      for(let i=0,h=0;i<bones.length;i+=2,h+=7)P[bones[i]+2]+=lift[table[h]];
    }
  }
  function create(p){
    const g=build(),d=design(p),o=dome(d);
    const L={head:[.071,0,o.cz],neck:O};
    skull(g,d,o);
    for(const s of [-1,1]){ear(g,d,s);eye(g,d,o,s,L);}
    smile(g,d,o,L);comb(g,d,o);crown(g,d,o);
    const t=g.seal();
    const D={d,L,t,tail:tailMesh(d)};
    return D;
  }
  // 只保留少量最近使用的头型。姿态缓冲跟随实际角色，切换第一/第三视角时不回写模板。
  const cache=new Map(),pool=new WeakMap();
  function model(p){
    const k=[p.d.species,p.d.coat,+!!p.d.lop,+!!p.d.shiny,+!!p.d.coatOverride,JSON.stringify(p.pal)].join('|');
    let m=cache.get(k);
    if(!m){
      if(cache.size>=5)cache.delete(cache.keys().next().value);
      cache.set(k,m=create(p));
    }
    return m;
  }
  function alloc(p,t,which){
    let a=pool.get(p);
    if(!a)pool.set(p,a={face:0,tail:0});
    const key=which+(a[which]++%3);
    let slot=a[key];
    if(!slot||slot.P.length!==t.P.length)slot=a[key]={P:new Float32Array(t.P.length),N:new Float32Array(t.N.length)};
    slot.t=t;
    return slot;
  }
  function matrix(pitch,yaw,roll=0){
    const b=Math.sin(yaw),a=Math.cos(yaw),c=Math.cos(pitch),s=Math.sin(pitch),d=Math.cos(roll),e=Math.sin(roll);
    return [a*c,-a*s*e-b*d,-a*s*d+b*e,b*c,-b*s*e+a*d,-b*s*d-a*e,s,c*e,c*d];
  }
  function rot(A,x,y,z,i,out,r=1,B=O){
    out[i]=B[0]+r*(A[0]*x+A[1]*y+A[2]*z);
    out[i+1]=B[1]+r*(A[3]*x+A[4]*y+A[5]*z);
    out[i+2]=B[2]+r*(A[6]*x+A[7]*y+A[8]*z);
    return out;
  }
  function facePose(p,width,m,fitOnly=false){
    const {d,L,t,tail}=model(p),r=(width||2.29)/2.29,origin=m.neck||O;
    const time=m.t??p.t??0,sleep=m.sleep||m.anim==='sleep';
    const A=matrix(m.pitch||0,m.turn||0,m.roll||0);
    const at=q=>rot(A,q[0],q[1],q[2],0,[],r,origin);
    const eyeL=at(L.left),eyeR=at(L.right),eye=mix(eyeL,eyeR,.5);
    const f={width:width||2.29,kind:d.kind,species:d.id,fur:d.fur,light:d.light,dark:d.dark,neck:[...origin],head:at(L.head),
      eyes:[eyeL,eyeR],eye,mouth:at(L.mouth),nose:at(L.nose),chin:at(L.chin)};
    if(!m.tailOnly){
      const blink=sleep?1:clamp(m.blink??(p.blinking>0?1:0));
      const g=m.gaze||O,u=clamp(g[0],-1,1),v=clamp(g[1],-1,1),talk=clamp(m.talk||0);
      const mesh=alloc(p,t,'face'),{P,N}=mesh;
      P.set(t.P);N.set(t.N);
      const {lids,ears,speech}=t;
      if(blink||u||v)for(let z=0;z<lids.length;z+=4){
        const i=lids[z],yy=lids[z+3]*u*.031,zz=lids[z+3]*v*.019;
        const dx=-(yy*N[i+1]+zz*N[i+2])/(N[i]>.375?N[i]:.375);
        P[i]=(1-blink)*(P[i]+dx)+blink*lids[z+1];P[i+1]+=(1-blink)*yy;
        P[i+2]=(1-blink)*(P[i+2]+zz)+blink*lids[z+2];
      }
      const left=sleep?.571:.041*Math.sin(3.38*time-1),right=sleep?.571:.041*Math.sin(3.38*time+1);
      for(let z=0;z<ears.length;z+=2){
        const i=ears[z],h=ears[z+1],w=h<0?-h*left:h*right;
        P[i]-=.324*w;P[i+1]+=(h<0?-.361:.361)*w;P[i+2]-=.415*w;
      }
      if(talk)for(let z=0;z<speech.length;z+=2)P[speech[z]]+=talk*speech[z+1];
      let lo=Infinity,hi=-Infinity,front=-Infinity,back=Infinity,first=0;
      const [a,b,c,w,e,h,j,k,l]=A;
      for(let i=0;i<P.length;i+=3){
        const x=P[i],y=P[i+1],z=P[i+2],nx=N[i],ny=N[i+1],nz=N[i+2];
        P[i]=origin[0]+r*(a*x+b*y+c*z);
        P[i+1]=origin[1]+r*(w*x+e*y+h*z);
        P[i+2]=origin[2]+r*(j*x+k*y+l*z);
        N[i]=a*nx+b*ny+c*nz;N[i+1]=w*nx+e*ny+h*nz;N[i+2]=j*nx+k*ny+l*nz;
        if(P[i+2]>hi)hi=P[i+2];if(P[i+2]<lo)lo=P[i+2];if(P[i]<back)back=P[i];
        if(P[i]>front){front=P[i];first=i;}
      }
      f.front=[front,P[first+1],P[first+2]];f.top=hi;f.bottom=lo;f.length=front-back;
      if(!fitOnly)f.headMesh=mesh;
    }
    if(m.tail&&tail){
      const slot=alloc(p,tail,'tail');
      const beat=(m.tailSwing??1)*(sleep?.095:m.swim?1.536:1),speed=m.swim?6.24:2.63;
      const lie=clamp(m.lie??(m.sleep?1:0)),seat=clamp(Math.max(lie,m.seat||0));
      settle(slot,m,r,time,seat,lie,beat,speed);
      f.tailMesh=slot;
    }
    return f;
  }
  function fit(p,width=2.29){
    const m=model(p);
    if(m.fit?.width===width)return m.fit;
    return m.fit=facePose(p,width,{t:0},true);
  }
  function pose(p,width,move={}){return facePose(p,width,move);}
  let worldP=new Float32Array(0),worldN=new Float32Array(0);
  function put(m,f,origin=O,yaw=0,eyes=false){
    const c=Math.cos(yaw),s=Math.sin(yaw),pk=32*(m.pick||0);
    for(const part of [eyes?null:f.headMesh,f.tailMesh]){
      if(!part)continue;
      const {t,P,N}=part;
      if(worldP.length<P.length){worldP=new Float32Array(P.length);worldN=new Float32Array(P.length);}
      for(let i=0;i<P.length;i+=3){
        worldP[i]=origin[0]+(c*P[i]-s*P[i+1])/ZK;
        worldP[i+1]=origin[1]+(c*P[i+1]+s*P[i])/ZK;
        worldP[i+2]=origin[2]+P[i+2];
        worldN[i]=c*N[i]-s*N[i+1];worldN[i+1]=c*N[i+1]+s*N[i];worldN[i+2]=N[i+2];
      }
      const grip=part.grip;
      if(m.capturePet?.(t,worldP,worldN,pk,0,grip))continue;
      let color=t.C;
      // 未走角色显存批次的导出、兼容路径也要使用本帧的两只手。
      if(grip&&(grip[0]||grip[1])){
        color=t.C.slice();
        for(let h=0;h<2;h++)if(grip[h]){
          const {start,target}=t.palms[h];
          for(let j=0;j<target.length;j++)color[start+j]+=(target[j]-color[start+j])*grip[h];
        }
      }
      const b=m.m.length;
      m.p.length=m.n.length=m.c.length=(b+t.I.length)*3;m.m.length=m.w.length=b+t.I.length;
      for(let i=0;i<t.I.length;i++){
        const j=t.I[i]*3,k=(b+i)*3;
        for(let l=0;l<3;l++){m.p[k+l]=worldP[j+l];m.n[k+l]=worldN[j+l];m.c[k+l]=color[j+l];}
        m.m[b+i]=pk+t.M[(i/3)|0];m.w[b+i]=-1;
      }
    }
    return true;
  }
  PP.FOLK_FACES={pose,fit,put};
})();
