// 岛屿手绘地图。海岸、高程、水岸、树林和实物坐标源于同一座岛。
// 单次合成高程和纸张，移动动物、当前灯色、成熟度、路径在上层实时绘制。
(function(){
  const PP=window.PP, D=PP.DEST, tau=Math.PI*2;
  const cache=new Map(), size=930;
  const rand=(x,y)=>{const n=Math.sin(x*557.18+y*106.34)*11856.743;return n-Math.floor(n);};
  const clamp=t=>Math.max(0,Math.min(1,t));
  const line=(g,p,col,width=1)=>{g.beginPath();for(let i=0;i<p.length;i++)i?g.lineTo(...p[i]):g.moveTo(...p[i]);g.strokeStyle=col;g.lineWidth=width;g.stroke();};
  const fill=(g,p,c)=>{g.beginPath();for(let i=0;i<p.length;i++)i?g.lineTo(...p[i]):g.moveTo(...p[i]);g.closePath();g.fillStyle=c;g.fill();};
  const dot=(g,x,y,r,c)=>{g.beginPath();g.arc(x,y,r,0,tau);g.fillStyle=c;g.fill();};
  const oval=(g,x,y,w,h,c,rot=0)=>{g.beginPath();g.ellipse(x,y,w,h,rot,0,tau);g.fillStyle=c;g.fill();};
  const rect=(g,x,y,w,h,c,r=0)=>{g.fillStyle=c;if(r){g.beginPath();g.roundRect(x,y,w,h,r);g.fill();}else g.fillRect(x,y,w,h);};
  const paper=(w,h=w)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
  const coasts=new Map();
  function coast(id,pad=0) {
    const key=id+'@'+pad;
    if(coasts.has(key))return coasts.get(key);
    const p=new Path2D();
    for(let i=0;i<256;i++){
      const a=i*tau/256, r=D.coastRadius(a,id)+pad;
      const x=24+Math.cos(a)*r,y=24+Math.sin(a)*r;
      i?p.lineTo(x,y):p.moveTo(x,y);
    }
    p.closePath();coasts.set(key,p);return p;
  }
  // 按每一格真实的对角线，找到等高线和三角面的交点，避免方格轮廓。
  function section(path,t,x,y,a,b,c,second){
    const cut=(z,Z)=>z<t?Z>=t:Z<t;
    let u,v;
    function point(i,j){
      const X=x+(second?j:i),Y=y+(second?i:j);
      if(u===undefined){u=X;v=Y;}else{path.moveTo(u,v);path.lineTo(X,Y);}
    }
    if(cut(a,b))point((t-a)/(b-a),0);
    if(cut(b,c))point(1,(t-b)/(c-b));
    if(cut(a,c)){const d=(t-a)/(c-a);point(d,d);}
  }
  const inks={
    metro:[190,201,170],brook:[142,175,131],
    desert:[222,178,111],savanna:[216,192,104],beach:[223,208,143],sea:[222,204,151],
    forest:[144,183,127],jungle:[127,176,126],
    mountain:[170,189,154],farm:[199,202,124],garden:[175,201,127],orchard:[157,193,123],coffee:[146,178,109],
    pasture:[184,201,113],academy:[164,183,144]
  };
  function plate(id){
    if(cache.has(id))return cache.get(id);
    const extent=D.sheetBox(id), side=extent[2]-extent[0], grid=side+1;
    const b=D.B[id], arid=id==='savanna'||id==='desert',
      pale=b.snowy,base=pale?[216,228,228]:inks[id]||[163,192,125],
      c=paper(size),g=c.getContext('2d'),scale=size/side,land=coast(id);
    const wx=(x,y)=>D.surfZ(id,x,y);
    g.setTransform(scale,0,0,scale,-extent[0]*scale,-extent[1]*scale);
    g.lineJoin=g.lineCap='round';
    // 浮岛悬崖的第二层轮廓，不改变可走范围。
    g.save();g.translate(.31,.89);
    g.strokeStyle='#6378653e';g.lineWidth=.83;g.stroke(land);g.fillStyle='#6d826e';g.fill(land);
    g.translate(-.31,-.39);g.fillStyle='#9a9d74';g.fill(land);
    g.restore();
    g.strokeStyle='#faedd2';g.lineWidth=.92;g.stroke(land);
    const rim=coast(id,1.2);g.strokeStyle='#68858b57';g.lineWidth=.094;
    g.setLineDash([.21,.41]);g.stroke(rim);g.setLineDash([]);
    g.save();g.clip(land);
    const height=paper(grid),hg=height.getContext('2d'),colors=hg.createImageData(grid,grid);
    const high=new Path2D(),low=new Path2D(),bank=new Path2D(),pond=new Path2D();
    // 陆地手绘晕渲，水面保留沿岸亮色和深水色阶。像素中心正对整数网格。
    for(let j=0;j<grid;j++)for(let i=0;i<grid;i++){
      const x=i+extent[0],y=j+extent[1],ii=4*(j*grid+i),z=wx(x,y);
      const a=wx(x+1,y),q=wx(x+1,y+1),e=wx(x,y+1);
      const wet=b.wl!=null&&(!b.wet||b.wet(x+.5,y+.5));
      const dark=wet&&z<b.wl, ice=b.ice;
      const depth=dark?clamp((b.wl-z)*.16):0;
      const shade=(a-wx(x-1,y)+e-wx(x,y-1))*6.88;
      const vari=3.8*Math.sin(.599*x+.117*y)+2.9*Math.sin(y*.953+.579*x)+4.9*rand(x,y);
      const slope=Math.max(-35,Math.min(37,shade))+Math.max(-6,Math.min(20,(z-.9)*2.68));
      const snow=b.snowAbove?clamp((z-b.snowAbove+1.6)*.61):0;
      for(let k=0;k<3;k++){
        const hue=ice?[160,201,217][k]:[99,174,176][k];
        const soil=(1-snow)*base[k]+snow*[239,238,222][k]+vari+slope;
        colors.data[ii+k]=dark?hue-depth*[36,52,46][k]+vari*.39:soil;
      }
      colors.data[ii+3]=255;
      const max=Math.max(z,a,q,e),min=Math.min(z,a,q,e);
      if(wet&&min<b.wl&&max>=b.wl){
        section(bank,b.wl,x,y,z,a,q,false);section(bank,b.wl,x,y,z,e,q,true);
      }
      if(wet&&min<b.wl){
        // 逐三角剪裁水岸，与地面重叠的岸滩为一条浅色线。
        const clip=(p1,p2,p3)=>{
          const arr=[p1,p2,p3];let n=0;
          const append=(u,v)=>{n++?pond.lineTo(u,v):pond.moveTo(u,v);};
          for(let i=0;i<3;i++){
            const [u,v,l]=arr[i],[U,V,L]=arr[(i+1)%3];
            if(l<b.wl)append(u,v);
            if((l<b.wl)!==(L<b.wl)){const t=(b.wl-l)/(L-l);append(u+(U-u)*t,v+(V-v)*t);}
          }
          if(n)pond.closePath();
        };
        clip([x,y,z],[x+1,y,a],[x+1,y+1,q]);clip([x,y,z],[x+1,y+1,q],[x,y+1,e]);
      }
      for(let k=Math.floor(min/.85)+1;k*.85<=max;k++){
        const path=k%3===0?high:low;
        section(path,k*.85,x,y,z,a,q,false);section(path,k*.85,x,y,z,e,q,true);
      }
    }
    hg.putImageData(colors,0,0);g.imageSmoothingEnabled=true;
    g.drawImage(height,extent[0]-.5,extent[1]-.5,grid,grid);
    g.strokeStyle=pale?'#58799831':'#43573136';g.lineWidth=.077;g.stroke(low);
    g.strokeStyle=arid?'#86542f6a':'#4c61574d';g.lineWidth=.103;g.stroke(high);
    if(b.wl!=null){
      g.fillStyle=b.ice?'#bcdded85':'#51969d61';g.fill(pond);
      g.strokeStyle='#f5dfad';g.lineWidth=.508;g.stroke(bank);
      g.save();g.clip(pond);
      g.strokeStyle='#d6f6e7';g.lineWidth=.414;g.stroke(bank);
      g.strokeStyle='#bce8d67a';g.lineWidth=.09;
      for(let i=0;i<290;i++){
        const u=2+rand(i,231)*44,v=rand(i,232)*45;
        g.beginPath();g.moveTo(u-.65,v);g.quadraticCurveTo(u,v+.19,u+.62,v);g.stroke();
      }
      g.restore();
    }
    // 同一等高面上的浅水彩纹、草痕和亮边，图层只烘一次。
    for(let i=0;i<1550;i++){
      const u=-3+rand(i,194)*54,v=-2+rand(i,283)*52;
      if(b.wl!=null&&wx(Math.round(u),Math.round(v))<b.wl)continue;
      if(i<400)oval(g,u,v,(i%7===0?1.17:.46)+rand(i,97),i%7?.21:.46,i%2?'#fff8a61a':'#41643c12',-.51+rand(i,98)*.71);
      else if(i<640&&!pale&& !arid){
        line(g,[[u-.19,v-.16],[u,v+.098],[u+.26,v-.262]],'#39553b47',.063);
      }else oval(g,u,v,.07+rand(i,98)*.079,.064,i%3?'#fffbcb64':'#7c71383a');
    }
    if(b.country)gardens(g,id);
    // 路径随实际路面中心线，不把未验证的直线画成可走的小径。
    if(id==='metro')quays(g,D.local(id));
    if(id==='brook')creek(g,D.local(id));
    const end=D.landmark(id),route=D.local(id)?D.roads(id):[...D.roads(id),[end.u,end.v+2]];
    if(id!=='metro')for(const [w,col] of [[1.65,'#a7835480'],[1.41,'#f2dbac'],[.93,'#f5e8c4']])line(g,route,col,w);
    if(!D.local(id)){g.setLineDash([.234,.503]);line(g,route,'#be9552',.102);g.setLineDash([]);}
    g.strokeStyle='#fff8d485';g.lineWidth=.724;g.stroke(land);
    g.restore();g.strokeStyle='#506e5b';g.lineWidth=.165;g.stroke(land);
    const mini=paper(248),q=mini.getContext('2d');
    q.imageSmoothingQuality='high';q.drawImage(c,0,0,248,248);
    const data={id,imgs:[c,c,c,c],mini,box:extent,imgBox:extent,labels:[
      ...(D.local(id)?[]:[{...D.landmark(id),t:'当地工坊',kind:'landmark'}]),{...D.GATE,t:'返回浮岛',kind:'gate'}
    ]};
    // 每张大图约 3.3 MiB，快速切换时也只留最近四张。
    cache.set(id,data);
    while(cache.size>4)cache.delete(cache.keys().next().value);
    return data;
  }
  // 航海册的手绘底稿走同一套曲线。离线正射图不可用时也不会退回旧城的棋盘街。
  function quays(g,town){
    const c=PP.COVE,ink='#554338',blocks=town.sites.concat(PP.QUARTER?.homes||[]);
    const path=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n));
    const mark=(cx,cy,w,h,col)=>{
      oval(g,cx+.21,cy+.284,w,h,'#3047374f');
      oval(g,cx,cy,w,h,col);
      oval(g,cx-.23*w,cy-.315*h,w*.632,h*.507,'#f6ecba52');
    };
    for(let i=0;i<436;i++){
      const u=-20+rand(i,8)*85,v=-19+rand(i,9)*75;
      if(!c.inside(u,v,1.234)||c.floor(u,v)<4.29||c.roadDistance(u,v)<2.8||
         blocks.some(s=>c.lotGap(s,u,v)<1.6)||Math.abs(v-c.creekY(u))<2.1)continue;
      mark(u,v,.616+rand(i,6)*.604,.59+rand(i,5)*.72,i%3?'#698453':'#52765b');
    }
    const stream=path(85,t=>{const x=-10.1+t*25.81;return [x,c.creekY(x)]});
    line(g,stream,'#7e6246',2.37);line(g,stream,'#f2dfb3',2.05);
    line(g,stream,'#65a49d',1.72);
    line(g,stream.map(([x,y])=>[x,y+.292+.213*Math.sin(3.14*x)]),'#d5efe0',.135);
    // 沿实际路网落笔，桥面另绘，保留一组一组的支路。
    for(const [colour,width] of [['#7d6047ad',2.66],['#e6c99a',2.31],['#f4e4be',1.733]]){
      c.lanes.forEach((lane,i)=>{
        if(i===11||i===22)return;
        line(g,lane,colour,width*(i===8||i===7||i>=12?.768:1));
      });
    }
    for(const b of c.bridges){
      const half=b.width,at=(t,w)=>b.pt(b.len*t,w).slice(0,2);
      line(g,[at(0,0),at(1,0)],ink,2*half);
      line(g,[at(0,0),at(1,0)],b.stone?'#ccbd9f':'#c08f5e',2*half-.49);
      const n=b.stone?12:9;
      for(let i=0;i<=n;i++){
        const t=i/n;
        line(g,[at(t,.2+half),at(t,-.2-half)],b.stone?'#9f8c7377':'#895634',.113);
        if(i%4===0)for(const w of [-half,half])dot(g,...at(t,w),.274,'#e7c381');
      }
    }
    const palette=['#b4563c','#a97046','#658979','#8e614c','#4e7780','#55747f'];
    for(const [i,s] of blocks.entries()){
      const {cx,cy,w,d,dx,dy}=s;
      g.save();g.translate(cx,cy);g.transform(dy,-dx,dx,dy,0,0);
      rect(g,-w-.115,-d+.22,2*w+.59,2*d+.41,'#47333180',.43);
      if(s.id==='garden'){
        mark(0,0,w+.211,d+.21,'#524434');
        mark(0,0,w,d,palette[i]);
        for(const r of [.51,.272,.092])oval(g,0,0,r*w,r*d,r===.51?'#bcd2ac':r===.272?'#619390':'#ffdda4');
        for(let j=0;j<8;j++)line(g,[[0,0],[w*Math.cos(j*tau/8),d*Math.sin(j*tau/8)]],'#5143339b',.135);
      }else{
        rect(g,-w-.234,-d-.235,w*2+.468,d*2+.47,ink,.29);
        rect(g,-w,-d,2*w,2*d,s.tile||palette[i]||'#a4634c',.176);
        fill(g,[[-w,-d],[w,-d],[w*.68,0],[-w*.68,0]],'#ffd39d65');
        fill(g,[[-w,d],[w,d],[w*.68,0],[-w*.68,0]],'#42272040');
        for(const a of [-1,1])for(const b of [-1,1])line(g,[[a*w,b*d],[a*w*.68,0]],'#664737a1',.137);
        line(g,[[-w*.68,0],[w*.68,0]],'#fbd499',.255);
        if(s.id==='civic'||s.id==='pier'){
          mark(-1,-1.66,1.96,1.96,ink);
          mark(-1,-1.66,1.697,1.697,palette[i]);dot(g,-1,-1.66,.319,'#ffdd95');
        }
      }
      // 实门方向与站点一致，便于小地图上看出从哪边入内。
      line(g,[[0,d+1.163],[0,d-.78]],'#f9e7bb',2.118);
      fill(g,[[-1.08,d-.52],[0,d-1.602],[1.08,d-.52]],ink);
      g.restore();
    }
    for(let v=17;v<32.2;v+=.2)for(let u=34.6;u<43.1;u+=.2){
      if(c.onPier(u,v))rect(g,u-.02,v-.02,.24,.24,'#c49a66');
    }
    fill(g,[[39.7,26.54],[39.7,19.2],[41.15,16.8],[42.6,19.2],[42.6,26.54]],'#765138');
    rect(g,40,19,2.3,6.62,'#ebcc96',.43);rect(g,40.4,19.45,1.5,2.1,'#527477',.26);
    for(let j=0;j<10;j++)line(g,[[38.2,28+j*.22],[42.55,28+j*.22]],'#8d663f66',.047);
  }
  function creek(g,site){
    const path=[];
    for(let v=28.35;v<35.9;v+=.21)path.push([site.pierX(v),v]);
    line(g,path,'#745641',2.7);line(g,path,'#c99968',2.28);
    for(const [x,y]of path)line(g,[[x-1,y],[x+1,y]],'#f1cd96',.074);
    const {u,v}=site.landmark;
    rect(g,u-2.36,v-1.84,4.72,3.68,'#76523c',.53);rect(g,u-2.18,v-1.67,4.36,3.34,'#bd7144',.51);
    line(g,[[u-1.56,v],[u+1.56,v]],'#ffdfa3',.23);
  }
  function gardens(g,id){
    const C=PP.COUNTRY3D;
    for(const [x,y,X,Y] of C.barriers?.(id)||[]){
      const n=Math.ceil(Math.hypot(X-x,Y-y)/1.61);
      line(g,[[x,y+.14],[X,Y+.14]],'#66713865',.4);
      line(g,[[x,y],[X,Y]],'#91663e',.334);
      line(g,[[x,y],[X,Y]],'#f5d69b',.17);
      for(let j=0;j<=n;j++){
        const u=x+(X-x)*j/n,v=y+(Y-y)*j/n;
        dot(g,u,v,.26,'#846145');dot(g,u-.03,v-.04,.166,'#ffe2ac');
      }
    }
    for(const [u,v,w,h] of C.obstacles(id)){
      if(!h||Math.min(w,h)<.24||C.sites(id).some(s=>Math.hypot(s.u-u,s.v-v)<1.19))continue;
      rect(g,u-w,v-h,w*2,h*2,'#826948',.167);
      rect(g,u-w+.08,v-h+.05,w*2-.16,h*2-.21,'#c39b6c',.15);
      line(g,[[u-w+.1,v-h+.07],[u+w-.09,v+h-.11]],'#e3c187',.13);
    }
    const flower=(u,v,n,pink=false)=>{
      for(let i=0;i<n;i++){
        const a=i*2.37,r=.391*Math.sqrt(i),x=u+Math.cos(a)*r,y=v+Math.sin(a)*r;
        oval(g,x,y,.42,.22,i%2?'#5a8d4f':'#729747',a);
        dot(g,x,y-.12,.183,i%3?pink?'#ed947e':'#eeac44':'#fff8d1');
      }
    };
    if(id==='garden'){
      line(g,[[16.8,18.23],[16.8,28.33]],'#756a44',.587);
      line(g,[[16.8,18.24],[16.8,28.33]],'#80bdbe',.305);
      for(const x of [14.62,18.98])flower(x,29.2,7,true);
      dot(g,13.28,32.54,.734,'#316554');dot(g,13.28,32.54,.44,'#8bc6c7');
      flower(29.65,38.62,16);flower(12.22,33.65,8,true);
    }
    if(id==='pasture'){
      for(let i=0;i<3;i++){
        const x=13.9+i*1.26,y=29.2;
        rect(g,x-.63,y-.62,1.21,1.4,'#b4772d',.24);
        rect(g,x-.52,y-.59,1.08,1.07,'#f4ca5d',.26);
        for(const s of [-1,1])line(g,[[x+.279*s,y-.58],[x+.279*s,y+.578]],'#8a6944',.116);
      }
      for(let i=0;i<9;i++){
        const x=10.7+i*1.158;
        fill(g,[[x,22.63],[x+.891,22.63],[x+.46,23.53]],['#ca7256','#eab75c','#4d887f'][i%3]);
      }
    }
    if(id==='farm'){
      flower(15.8,37.31,7);
      for(let i=0;i<3;i++)oval(g,29.4+i*.67,38.7,.468,.748,'#e7bb56',i*.24);
    }
    if(id==='orchard'){
      flower(33.91,39.4,7,true);
      for(let j=0;j<4;j++)dot(g,28.84+j*.549,38.45,.262,j%2?'#db7153':'#fbba50');
    }
  }
  // 在平地图上画小幅屋顶剖影。图标取实际主色，风车塔、双坡暖床、八角棚和折顶谷仓轮廓分开。
  function landmark(g,id,x,y,s,big){
    g.save();g.translate(x,y);
    const k=big?Math.max(.72,Math.min(1.65,s/8.3)):.35;
    g.scale(k,k);
    const edge='#694833',timber='#965939',yellow='#ecba68',light='#fff1c8',pine='#316354';
    const row=(points,c,w)=>line(g,points,c,w);
    const wall=(x,y,w,h,col)=>{rect(g,x-1,y-1,w+2,h+2,edge,1);rect(g,x,y,w,h,col);};
    const face=(p,c)=>{fill(g,p,c);row([...p,p[0]],edge,1.23);};
    oval(g,0,6.3,20.1,6.23,'#45624356');
    if(id==='orchard'){
      for(const x of [-11,-5,5,11])wall(x-1,-5,2,12,timber);
      face([[-16,-3],[-10,-8],[-5,-14],[5,-14],[10,-8],[16,-3],[8,0],[-8,0]],'#e4943e');
      for(const p of [-6,6])row([[0,-13],[p,-7],[1.6*p,-1]],'#9e5028',1.35);
      row([[-13,-3],[-6,-1],[6,-1],[13,-3]],light,1.25);
      face([[-7,-14],[0,-21],[7,-14]],'#f1b056');
      for(let i=-2;i<=2;i++)dot(g,i*5,1,1.34,i%2?'#d84a54':'#fff0a5');
      g.restore();return;
    }
    const barn=id==='pasture',farm=id==='farm';
    const roof=barn?'#426572':farm?'#b75839':id==='garden'?pine:D.B[id].dark?'#7b5794':'#ae6847';
    wall(-12,-5,24,12,barn?'#c35439':'#ffdda8');
    rect(g,-3,-2,6,10,edge);
    for(const i of [-1,1]){
      const p=i*8;
      rect(g,p-2.59,-2.7,5.18,6.47,barn?timber:pine,.661);
      row([[p-2,-2],[p+2,3]],light,1.18);row([[p+2,-2],[p-2,3]],light,1.18);
    }
    if(id==='garden'){
      face([[-14,-5],[-10,-10],[-4.5,-19],[2.8,-7],[2.8,-5]],'#e3cf9f');
      face([[2.8,-5],[2.8,-13],[14,-5]],'#a7c9bd');
      row([[-14,-5],[-10,-10],[-4.5,-19],[2.8,-7]],'#485a62',2.25);
      row([[3,-6],[3,-13],[14,-5]],pine,1.93);
      row([[3,-6],[8,-9],[8,-5]],pine,1.05);
      row([[-4.5,-18],[-4.5,-22]],edge,1.27);dot(g,-4.5,-22,1.18,yellow);
      dot(g,-4.5,-10.5,3.31,pine);dot(g,-4.5,-10.5,2.11,yellow);dot(g,-4.5,-10.5,1.08,light);
      for(let i=-3;i<=3;i++)rect(g,i*3.67-1.88,-6,3.76,2.37,i%2?pine:'#cbb680',.74);
      for(const s of [-1,1]){dot(g,11*s,5,2.88,'#6f9959');dot(g,12*s,4,1.4,'#e7825d');}
    }else if(barn){
      face([[-14,-5],[-11,-13],[0,-17],[11,-13],[14,-5]],roof);
      row([[-13,-4],[-10,-11],[0,-15],[10,-11],[13,-4]],light,1.65);
      rect(g,-3.4,-12.7,6.8,5.67,light,.64);rect(g,-2.54,-11.98,5.08,4.28,edge);
      row([[0,-17],[0,-21],[4,-22]],edge,1.55);
    }else{
      face([[-15,-5],[-10,-13],[10,-13],[15,-5]],roof);
      if(farm){
        wall(-5,-19,10,11,light);face([[-7,-19],[0,-24],[7,-19]],roof);
        g.save();g.translate(0,-12);g.rotate(.72);
        for(let i=0;i<4;i++){
          g.rotate(Math.PI/2);
          row([[0,0],[0,-15.2]],edge,1.87);
          face([[0,-4.74],[0,-15.21],[4.55,-15.21],[2.17,-4.74]],light);
        }
        dot(g,0,0,2.966,edge);dot(g,0,0,1.94,yellow);g.restore();
      }
    }
    g.restore();
  }
  function tree(g,x,y,sp,s,id,big,seed){
    const b=D.B[id],snow=b.snowy,r=s*(1+.235*Math.cos(2.17*seed));
    if(!big){
      dot(g,x,y,Math.max(1,r),'#46785d');
      dot(g,x-.21*r,y-.27*r,.67*r,snow?'#e7f3ee':'#89aa59');return;
    }
    g.save();g.translate(x,y);g.scale(r,r);
    oval(g,.31,.47,1.13,.63,'#2e4a4245',.38);
    line(g,[[0,-.24],[0,.75]],'#694932',.26);
    if(sp==='cactus'){
      line(g,[[-.63,-.79],[-.63,0],[0,.06],[.582,-.23],[.582,-1]],'#3f7855',.37);
      line(g,[[0,-1.51],[0,.54]],'#548c64',.493);dot(g,-.03,-1.69,.179,'#de754d');
    }else if(sp==='pine'||snow){
      for(let i=0;i<3;i++){
        const w=1.044-i*.18,y=.408-i*.496;
        fill(g,[[-w,y],[0,y-1.46],[w,y],[0,y+.145]],i===0?'#355957':snow?'#e5ece1':'#548065');
        fill(g,[[-w,y],[0,y-1.46],[-.2,y-.14]],snow?'#fffaed':'#91b56a');
      }
    }else if(sp==='shroom'){
      rect(g,-.22,-.88,.44,1.51,'#edc996',.127);
      oval(g,0,-.87,1.19,.81,'#6d548d');oval(g,-.23,-1.08,.82,.539,'#b091c4');
      dot(g,.43,-.86,.146,'#efcfab');dot(g,-.38,-1.2,.179,'#efcfab');
    }else if(['palm','acacia'].includes(sp)){
      for(let i=0;i<6;i++)oval(g,Math.cos(i*1.047)*.472,-.31+Math.sin(i*1.047)*.524,.812,.36,i%2?'#45835c':'#89ac4d',i*1.047);
      dot(g,0,-.26,.3,'#ccd063');
    }else{
      const light=sp==='birch'?'#b7c973':b.dark?'#80b5a1':'#97ba65';
      oval(g,0,-.278,1.071,.928,b.dark?'#36595e':'#376b4e');
      dot(g,-.537,-.436,.62,'#609157');dot(g,.43,-.497,.61,'#729d55');dot(g,-.072,-.912,.69,light);
      oval(g,-.284,-1.238,.29,.165,'#d0dc85',-.35);dot(g,-.71,-.424,.153,light);
    }
    g.restore();
  }
  const glyphs={
    coffee:'M-5-1H4V2Q4 6-1 6Q-5 6-5 2Z M4 0Q9-1 6 2L4 3 M-2-3Q-4-4-2-6 M1-3Q-1-4 1-6',
    water:'M0-6Q5 0 5 2A5 5 0 0 1-5 2Q-5 0 0-6Z M-2 1Q-2 3 0 3',
    check:'M-5 0L-1 4L6-4',
    heart:'M0 6C-14-3-4-9 0-4C4-9 14-3 0 6Z',
    work:'M0-6Q0 0 6 0Q0 0 0 6Q0 0-6 0Q0 0 0-6Z',
    coffeeTree:'M0 6V-2Q1-7 6-6Q6-2 0-2Q-1-6-5-5Q-5 0 0-2 M-2-1A2 2 0 1 0-2 3A2 2 0 1 0-2-1 M3 0A2 2 0 1 0 3 4A2 2 0 1 0 3 0',
    coffeeBed:'M-5 6V2H5V6M-6 1H6M-4-1V-3M0-1V-5M4-1V-3',
    coffeeMill:'M-5 5H4V-1H-5Z M-4-3L-6-5H5L3-3 M4-2H6V2 M-2 2H1',
    plot:'M-5 5H5 M0 5V-2 M0-1Q-5 0-5-5Q0-5 0-1 Q5-1 5-6Q0-6 0-1Z',
    wheat:'M-4 6L4-5 M-2 3Q-6 3-5-2Q-1-1-2 3Q0 3 2 5Q-1 6-2 3 M1 0Q-3 0-2-5Q1-4 1 0Q5-1 5 2Q2 3 1 0 M2-2Q1-6 6-6Q6-2 2-2Z',
    hive:'M-6 5L6 5 M-5 3Q-6-1-4-2Q-4-6 0-6Q4-6 4-2Q6-1 5 3 M-5 0H5 M-4-3H4 M-1.5 4V3A1.5 1.5 0 0 1 1.5 3V4',
    nest:'M4 1Q4 5 0 5Q-4 5-4 1Q-3-5 0-6Q3-5 4 1Z M-2 1L-1-1',
    fleece:'M-3 2Q-6 2-6-1Q-6-4-3-4Q-1-7 2-5Q5-6 5-2Q8 2 4 3Q3 6 0 4Q-4 6-3 2Z M-2-2Q2-4 2 0Q2 2-1 1',
    trough:'M-2-5H2V-3L4 0V5H-4V0L-2-3Z M-3-6H3 M-4 0H4 M-2 2H2',
    pump:'M-6-1V-3L0-5H3V5H-1V-5 M-3 5H5 M4-6L6-1 M-6 1L-7 3Q-6 5-5 3Z',
    compost:'M-6-1H6L5 5H-5Z M-6 2H6 M0 4V-3 M0-4Q2-7 5-6Q4-3 0-3Q-4-3-5-6Q-2-7 0-4',
    press:'M-4-4H3L6-6 M-5-3V4H5V-3 M-3 0H3V3H-3Z M1-3V0 M-6 6H6',
    mill:'M-6 1H6L5 4H-5Z M-5-1Q-5-3 0-3Q5-3 5-1 M2-3V-6 M-2-6H4',
    fruit:'M0-2C-9-6-5 5-2 5H2C6 5 8-6 0-2Z M0-2Q0-6 4-6Q4-3 0-3 M-3 0L-3 1'
  };
  const icons=new Map();
  function icon(g,k,x,y,size,color){
    if(!glyphs[k])return;
    if(!icons.has(k))icons.set(k,new Path2D(glyphs[k]));
    g.save();g.translate(x,y);g.scale(size/16,size/16);g.lineJoin=g.lineCap='round';g.lineWidth=1.45;g.strokeStyle=color;g.stroke(icons.get(k));g.restore();
  }
  const label=(g,x,y,t,size,col)=>{
    g.font='600 '+size+'px "Segoe UI","Microsoft YaHei",sans-serif';
    g.textAlign='center';g.textBaseline='middle';g.fillStyle=col;g.fillText(t,x,y);
  };
  function station(g,s,x,y,sc,big){
    const p=PP.COUNTRY.state(s),on=PP.COUNTRY.action(s).verb!=='wait';
    if(s.kind==='wheat'||s.kind==='plot'){
      const wheat=s.kind==='wheat',w=sc*(wheat?5.17:4.76),h=sc*(wheat?5.01:2.47),dx=x-w/2,dy=y-h/2;
      rect(g,dx,dy+.19*sc,w,h,'#61562f78',sc*.35);
      rect(g,dx,dy,w,h,'#f9e0ad',sc*.35);
      rect(g,dx+.178*sc,dy+.155*sc,w-.356*sc,h-.31*sc,p?.wet?'#85583b':'#b88149',sc*.27);
      for(let j=-3;j<=3;j++){
        const px=x+j*w*.116;
        line(g,[[px,y-h*.308],[px,y+h*.308]],p?.wet?'#653a2d':'#8e512e',sc*.35);
        if(!p)continue;
        const ripe=p.stage===3,col=ripe?(wheat?'#f9cd55':'#8bc64b'):p.stage?'#6f9f46':'#f9c583';
        for(let k=0;k<(wheat?5:3);k++){
          const py=y+h*(k/(wheat?4:2)-.5)*.632;
          oval(g,px,py,.207*sc,.294*sc,col,(k%2?.46:-.49));
          if(ripe)dot(g,px-.076*sc,py-.145*sc,.103*sc,wheat?'#fcf0a9':'#e77846');
        }
      }
    }else if(s.kind==='coffeeTree'){
      const r=sc*1.65;
      oval(g,x+.26*r,y+.4*r,r,.73*r,'#45532c60');
      dot(g,x,y,r,p?.planted?'#2b6952':'#966745');dot(g,x-.18*r,y-.24*r,.76*r,p?.planted?'#679255':'#ba8d60');
      if(p?.stage===3)for(let j=0;j<4;j++)dot(g,x+Math.cos(j*1.6)*r*.768,y+Math.sin(j*1.6)*r*.768,r*.2,'#e9644d');
    }else if(s.kind==='fruit'){
      const r=sc*1.84;
      oval(g,x+.26*r,y+.4*r,r,.73*r,'#45613760');
      dot(g,x,y,r,'#346446');dot(g,x-.19*r,y-.27*r,.816*r,'#83a948');dot(g,x+.271*r,y-.36*r,.475*r,'#a5c557');
      for(let j=0;j<8;j++)dot(g,x+Math.cos(j*.785)*r*.768,y+Math.sin(j*.785)*r*.768,r*.147,on?['#ee6247','#f4e08d','#f9997e'][s.i]:'#cbd790');
    }
    const r=PP.ATLAS.mapRadius('station',big?Math.min(11.5,Math.max(7.56,1.15*sc)):2.68,sc);
    const accent=on?(s.kind==='plot'&&!p?'#a5673a':s.kind==='wheat'?'#955426':s.kind==='hive'?'#c07821':s.kind==='pump'?'#28757f':s.kind==='compost'?'#567040':s.kind.startsWith('coffee')?'#875135':'#994a34'):'#58695e';
    if(r<4.18||s.kind==='plot'&&r<5.68){
      // 小于数字可读尺寸时保留田垄和成熟标识。放大或展开目录可以辨认编号。
      const leaf=s.kind==='plot',size=leaf?r*.56:r*.87;
      dot(g,x,y,size+.58,'#fffbe6');dot(g,x,y,size,accent);
      if(p?.stage===3&&on)dot(g,x,y,size*.64,'#fff2ad');
      return;
    }
    dot(g,x+.5,y+1.3,r+1.12,'#35413288');dot(g,x,y,r+.96,'#fffbe6');dot(g,x,y,r-.55,accent);
    if(!big)return;
    if(s.kind==='plot')label(g,x,y+.41,String(s.i+1),Math.round(r*1.37),'#fff8da');
    else icon(g,s.kind,x,y,r*1.91,'#fff7db');
    if(p?.stage===3&&on&&s.kind!=='mill'&&s.kind!=='press'){
      dot(g,x+r*.769,y-r*.676,r*.376,'#fff2cb');dot(g,x+r*.769,y-r*.676,r*.278,'#ffb12c');
    }
  }
  function scene(g,id,X,Y,s,big,mask,baked=false,quietPins=false){
    const local=D.local(id);
    if(big&&!quietPins&&(id==='metro'||PP.TOWNLIFE?.district(id)))for(const p of [...(id==='metro'?local.traffic():[]),...(PP.TOWNLIFE?.visible(id)||[])]){
      const x=X(p.u),y=Y(p.v);
      const n=Math.min(4.6,Math.max(1.58,1.36*s));
      dot(g,x,y,n,'#fdf2da');dot(g,x,y,n*.761,'#a96332');
    }
    if(!baked)for(const [x,y,sp]of D.trees(id))tree(g,X(x),Y(y),sp,s,id,big,x+.87*y);
    if(!quietPins)for(const [i,[x,y]]of D.lamps(id).entries()){
      const px=X(x),py=Y(y),off=!!(mask&(1<<i));
      if(big)PP.ATLAS.medallion(g,'lamp',px,py,PP.ATLAS.mapRadius('lamp',7.5,s),null,off,null,id==='metro'?s:0);
      else{dot(g,px,py,2.1,'#6f5a38');dot(g,px,py,1.53,off?'#9e947d':'#ffef8a');}
    }
    if(D.B[id].country){
      if(!baked)landmark(g,id,X(D.landmark(id).u),Y(D.landmark(id).v),s,big);
      for(const site of PP.COUNTRY.sites(id))station(g,site,X(site.u),Y(site.v),s,big);
    }
    if(!quietPins)for(const a of D.wildPositions(id)){
      const r=PP.ATLAS.mapRadius('animal',big?11.4:5.33,s);
      PP.ATLAS.medallion(g,'animal',X(a.u),Y(a.v),r,big&&r>=6.42?portrait(a):null,false,null,big&&id==='metro'?s:0);
    }
  }
  const portraits=new Map();
  function portrait(a){
    const S=PP.SPR,colors=S?.PAL?.[a.species];
    if(!colors)return null;
    const coat=colors[a.coat]?a.coat:Object.keys(colors)[0], key=a.species+'@'+coat;
    if(portraits.has(key))return portraits.get(key);
    const buf=S.drawPet({species:a.species,pal:colors[coat],coatKey:coat,
      facing:1,anim:'idle',t:.7,eyes:'open',mouth:'w',look:[0,0]});
    let l=buf.w,r=0,top=buf.h,b=0;
    for(let j=0;j<buf.h;j++)for(let i=0;i<buf.w;i++)if(buf.d[j*buf.w+i]!=null){
      l=Math.min(l,i);r=Math.max(r,i);top=Math.min(top,j);b=Math.max(b,j);
    }
    if(l>r)return null;
    const c=paper(r-l+1,b-top+1);
    S.blit(c.getContext('2d'),buf,(buf.tx||0)-l,(buf.ty||0)-top,buf.res||1);
    portraits.set(key,c);return c;
  }
  PP.CHART={plate,scene,icon,tree,landmark,coast,portrait};
})();
