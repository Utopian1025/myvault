// 桌面小门。正面、门扇和门后小径共用一张 88 格画稿，覆盖原来的一对 32 格宠物坐标。
// 只在有门时建图，天气或时段变化时替换一份缓存。门和萤火都在动物及礼物之后景。
(() => {
  const PP=window.PP, N=88, ink='#372638', iron='#473a44', glow='#ffe4a7';
  function sheet(){
    const c=document.createElement('canvas');c.width=c.height=N;
    const g=c.getContext('2d');g.imageSmoothingEnabled=false;
    function box(x,y,w,h,col){
      g.fillStyle=col;g.fillRect(Math.round(x),Math.round(y),w,h);
    }
    function line(x,y,a,b,col,w=1){
      const n=Math.max(1,Math.abs(x-a),Math.abs(y-b));
      for(let i=0;i<=n;i++)box(x+(a-x)*i/n,y+(b-y)*i/n,w,w,col);
    }
    function bud(x,y,r,s,col){
      for(let j=-s;j<=s;j++){
        const d=Math.round(r*Math.sqrt(1-j*j/(s+.35)**2));
        box(x-d,y+j,2*d+1,1,col);
      }
    }
    return {c,g,box,line,bud};
  }
  // y=39 为拱脚；石楔朝向圆心，窗和门轴在同一块木板上。
  function arch(s,r,base,col){
    for(let y=39-r;y<=base;y++){
      const d=Math.round(Math.sqrt(r*r-Math.min(y-39,0)**2));s.box(44-d,y,d*2+1,1,col);
    }
  }
  function panel(night){
    const s=sheet(),{box,line,bud}=s;
    box(15,9,59,74,ink);
    const boards=['#90533e','#ad6540','#bf7745','#b16a40','#b87442','#a25b39','#8f503d'];
    for(let i=0;i<7;i++){
      const x=16+i*8;
      box(x,10,8,71,boards[i]);box(x,10,1,71,'#6e3b34');box(x+1,12,1,64,'#ce8951');
      // 开裂和木节留在板内，门把手周围的漆被手磨亮。
      for(let j=0;j<6;j++){
        const y=14+((17*i+23*j)%59);
        box(x+2+((3*j+i)%6),y,1,2+(i+j)%7,(i+j)%2?'#814433':'#d99355');
      }
    }
    for(const [x,y] of [[29,48],[54,65],[24,30],[50,18]]){
      bud(x,y,2,4,'#cc8754');bud(x+1,y,2,3,'#874739');box(x+1,y-1,1,3,'#673639');
    }
    box(16,75,55,6,'#70393d');box(16,76,55,3,'#914b37');
    for(const y of [34,67]){
      box(15,y-2,8,7,ink);box(17,y-1,5,4,'#675051');
      box(19,y-1,13,5,ink);box(20,y,12,2,'#665053');
      bud(32,y+1,3,3,ink);bud(32,y,2,1,'#816259');
      line(23,y,26,y-4,ink,2);box(27,y-4,3,1,ink);
      for(const x of [17,23,31]){box(x,y,2,2,'#b5804c');box(x,y,1,1,glow);}
    }
    // 斜交的铅条和琥珀色透光小窗。
    bud(45,33,14,15,'#df9453');bud(45,32,14,15,'#653336');
    bud(45,32,13,14,'#b96d37');bud(45,32,12,13,'#dca05d');
    bud(45,32,11,12,ink);bud(45,32,9,10,night?'#ffc35b':'#f7b459');
    bud(45,34,8,7,night?'#fff4b0':glow);
    for(const [x,y] of [[40,28],[48,26],[41,36],[51,33]])line(x,y,x+1,y-1,'#fff8cf',2);
    for(const [x,y,X,Y] of [[36,30,47,42],[42,22,54,34],[36,34,48,22],[42,42,54,30]])
      line(x,y,X,Y,'#754137',2);
    for(const x of [33,57])box(x,31,1,2,glow);
    bud(61,55,5,6,'#cc8145');bud(61,55,4,6,ink);box(60,58,2,5,ink);
    bud(61,53,4,4,'#79422d');bud(61,52,3,3,'#dfa34a');bud(60,51,2,1,'#fff4b2');
    box(62,54,2,1,'#b06130');
    return s.c;
  }
  const colours={
    spring:['#406054','#64865a','#a8bd6a','#d2d77c','#ea977d','#fff3c6'],
    summer:['#304951','#45674d','#739552','#b4be60','#ad789e','#f2b5b3'],
    autumn:['#603c45','#8a4c37','#c37538','#eab245','#af4440','#ffb667'],
    winter:['#36495c','#485b69','#61818a','#9fb4b5','#b6534a','#ffe7bd']
  };
  function frame(leaf,snow,rain){
    const s=sheet(),{box,line,bud,g}=s;
    const [deep,dark,med,light,fl,tip]=leaf;
    function bush(x,y,r,z){
      bud(x,y,r,z,ink);bud(x,y-1,r-1,z-1,deep);
      bud(x-1,y-2,r-1,Math.max(1,z-2),dark);
      bud(x-2,y-3,Math.max(1,r-3),Math.max(1,z-3),med);
      box(x-1,y-z,3,1,light);box(x+2,y-1,2,1,med);
    }
    function sprig(x,y,side){
      line(x,y,x+side*4,y-4,deep,2);line(x,y,x+side*2,y-6,dark,2);
      box(x+side*2,y-6,1,3,light);box(x+side*4,y-4,2,1,med);
    }
    function wisp(x,y,n){
      for(let i=0;i<n;i++) {
        const u=x+Math.round(Math.sin(i*.9)*1.6),v=y+i*3,w=i%2?1:-1;
        box(u,v,1,4,deep);bud(u+w*2,v+1,2,2,dark);
        box(u+w*2,v,2,2,i%2?med:light);
      }
    }
    function bloom(x,y){
      box(x-1,y,4,3,deep);box(x-2,y-1,5,3,fl);box(x-1,y-2,3,2,tip);
      box(x,y,1,1,glow);
    }
    // 石门框的阴面、木芯与门槽。门扇另从背面滑进凹槽。
    arch(s,36,83,ink);arch(s,34,81,'#7f604f');arch(s,32,81,'#563739');
    arch(s,30,81,'#a3643c');arch(s,29,81,'#7a483a');arch(s,28,82,ink);
    for(let y=4;y<=79;y++){
      for(let x=9;x<=79;x++){
        const dx=x-44,dy=Math.min(0,y-39),r=Math.hypot(dx,dy);
        if(r<31.8||r>34.9)continue;
        const a=y<39?Math.atan2(-dy,dx)*11/Math.PI:(y-39+(dx<0?6:0))/10;
        const n=Math.floor(a);
        const lith=['#b99273','#b9987c','#c9a384','#a88373','#bc9472'][n%5];
        const shade=dx>20&&r>34||dx<-18&&r<33;
        const hi=(r>33.6&&dx<19||r<32.6&&dx>22)&&!shade;
        box(x,y,1,1,a-n<.086?'#604044':shade?'#927263':hi?'#e6c09a':lith);
      }
    }
    // 门楣的雕花叶、顶石和门脚的箍。
    for(const k of [-1,1]){
      const x=44+k*33;
      box(x-4,38,9,5,ink);box(x-3,39,7,3,'#ac8066');box(x-3,39,6,1,'#e3c091');
      box(x-4,71,9,10,ink);box(x-3,72,7,7,'#85645a');box(x-3,72,6,2,'#c29c75');
      box(x-3,75,5,3,'#a47d62');
      const e=44+k*30;
      box(e,46,1,19,'#bd7b4b');box(e,53,1,4,'#6c3c32');
      line(44+5*k,6,44+7*k,2,ink,2);line(44+4*k,6,44+5*k,11,ink,2);
    }
    box(39,3,11,7,'#734334');box(40,3,9,8,'#bc854d');box(40,3,8,2,'#f2c376');
    for(const k of [-1,1]){line(43,8,43+k*3,5,'#754637',2);box(44+2*k,5,1,2,glow);}
    box(44,5,1,4,'#ffe39b');
    // 挤在一侧的枝叶，另一侧露出石拱和斑驳断口。
    wisp(8,28,11);wisp(75,28,5);wisp(24,10,4);
    for(const a of [[11,30,6,6],[17,26,6,6],[23,12,8,6],[27,10,6,5],[32,6,6,4],
      [13,19,5,5],[18,18,7,6],[8,37,4,4],[14,31,4,4],[69,19,6,5],[75,24,5,6],[78,28,5,4],[63,15,4,4]])bush(...a);
    wisp(17,25,5);wisp(21,17,3);wisp(73,27,3);
    for(const a of [[9,30],[15,22],[24,11],[24,17],[32,7],[70,18],[72,23],[11,41]])bloom(...a);
    // 门槛中间磨亮、两头残苔。
    box(8,80,72,7,ink);box(9,81,70,4,'#8f6855');box(11,81,66,2,'#c79876');
    box(24,81,38,1,'#e8bf87');box(38,82,13,1,'#dbb984');
    line(28,81,26,85,'#644241');line(68,81,69,85,'#754f49');
    for(const a of [[7,79,5,4],[14,76,6,6],[20,81,6,4],[25,84,4,2],[77,77,6,6],[82,81,4,3],[71,81,5,4],[66,84,4,2]])bush(...a);
    for(const a of [[12,72,-1],[9,80,-1],[69,82,-1],[79,73,1],[17,82,1]])sprig(...a);
    for(const a of [[14,76],[7,78],[19,80],[70,80],[80,76]])bloom(...a);
    if(snow){
      for(const [x,y,r] of [[18,13,5],[24,9,6],[31,4,5],[46,3,6],[69,15,4],[74,20,3],[11,73,5],[77,73,5],[23,81,4],[65,82,4]]){
        bud(x,y,r,2,'#b3cbce');bud(x-1,y-1,r-1,1,'#fff6df');
      }
    }else if(rain){
      for(const [x,y] of [[18,42],[7,59],[25,27],[73,39],[31,10],[67,19]]) {
        box(x,y,1,3,'#89acc0');box(x,y+2,2,1,'#e0f2f4');
      }
      box(26,82,11,1,'#c7cac5');box(52,82,6,1,'#b4bfc3');
    }
    // 从轮廓向外扩一格亮边，浅色桌面也能看清。
    const rim=sheet();rim.g.drawImage(s.c,0,0);rim.g.globalCompositeOperation='source-in';
    rim.box(0,0,N,N,'#fff3d6');g.globalCompositeOperation='destination-over';
    for(const [x,y] of [[1,0],[-1,0],[0,1],[0,-1]])g.drawImage(rim.c,x,y);
    // 挖出门洞，后景只在石框内露出。
    g.globalCompositeOperation='destination-out';arch(s,27,79,ink);
    return s.c;
  }
  // 光从水面下来，岩后远群留暗，沙沟正中留空给真正游过的动物。
  function reef(s,night,wet){
    const {g,box,bud,line}=s;
    const water=g.createLinearGradient(0,11,22,72);
    water.addColorStop(0,night?'#7297b0':wet?'#aec4c0':'#cdf0db');
    water.addColorStop(.54,night?'#355473':wet?'#527e91':'#52a6b3');
    water.addColorStop(1,night?'#202e55':'#305875');
    box(15,9,58,73,water);
    for(const [x,w] of [[35,5],[47,12],[64,3]]){
      for(let j=0;j<48;j++){
        g.globalAlpha=.32*(1-j/48);
        box(x-j*.43,12+j,w+Math.round(j*.17),1,'#f9fff4');
      }
    }
    g.globalAlpha=1;
    const rock=night?'#1c2947':'#283c59',lagoon=night?'#365878':'#407588';
    const sand=night?'#8b93a5':wet?'#bab898':'#e6cc99';
    for(const [x,y,r] of [[27,57,12],[34,60,10],[60,55,6],[67,58,10]]){
      bud(x,y,r,8,lagoon);bud(x-2,y+2,r-2,6,rock);
    }
    for(let i=0;i<58;i++){
      const y=59+Math.round(1.3*Math.sin(.22*i)+.7*Math.sin(.5*i));
      box(16+i,y,1,81-y,sand);
    }
    for(const [x,y,w] of [[40,63,7],[46,62,5],[47,68,10],[38,70,11],[33,76,8],[50,74,3],[54,78,6]]){
      box(x,y,w,1,night?'#636f89':'#c59c7e');box(x+2,y-1,w-2,1,night?'#a1aec3':'#ffebbd');
    }
    // 浅礁海柳分叉，青苔顺水倒伏，不沿两侧复制同一株。
    for(const [x,y,h] of [[19,65,33],[27,63,20],[69,65,27],[63,67,29],[23,75,20]]){
      for(let i=0;i<h;i++){
        const u=x+Math.cos(i*.25+x)*2+.13*i;
        box(u,y-i,Math.round(2+Math.sin(i*.68)),1,rock);
        if(i%5===3)box(u+2,y-i-2,2,4,lagoon);
      }
    }
    for(const [x,y,w,h] of [[22,78,12,16],[30,73,6,7],[65,73,12,12],[61,80,11,8],[32,80,9,4]]){
      bud(x,y,w,h,rock);bud(x-1,y-3,w-1,h-3,lagoon);bud(x-2,y-5,w-3,h-4,night?'#526689':'#559692');
    }
    for(const [x,y,k] of [[28,65,1],[56,74,-1],[66,61,1]]){
      const stem=night?'#934f67':'#b55a57',coral=night?'#d07d77':'#f49469';
      line(x,y,x+k,y-10,stem,3);line(x,y-5,x-k*4,y-8,stem,2);
      line(x-k*4,y-8,x-k*4,y-11,coral,2);line(x+k,y-11,x+k,y-14,coral,2);
      line(x+k,y-9,x+k*5,y-11,stem,2);line(x+k*5,y-11,x+k*5,y-15,coral,2);
      box(x+k,y-15,2,2,'#f3d2a9');box(x+5*k,y-15,2,1,'#ffe3b7');
    }
    for(const [x,y] of [[37,31],[43,34],[48,29],[56,33],[53,39]]){
      box(x,y,4,2,lagoon);box(x+4,y,1,1,lagoon);box(x-1,y-1,1,3,lagoon);
      box(x+1,y,2,1,night?'#98c3d3':'#d9efbc');
    }
  }
  function vista(phase,leaf,wet,winter,home){
    const s=sheet(),{g,box,bud,line}=s;
    const night=phase==='night', amber=phase==='dawn'||phase==='dusk';
    if(home==='sea')reef(s,night,wet);
    else hillside(s,phase,leaf,wet,winter,home,night,amber);
    g.globalCompositeOperation='destination-in';
    const mask=sheet();arch(mask,28,80,ink);g.drawImage(mask.c,0,0);
    return s.c;
  }
  function hillside(s,phase,leaf,wet,winter,home,night,amber){
    const {g,box,bud,line}=s;
    const ice=home==='snow'||home==='antarctic';
    const shore=home==='beach'||home==='lake';
    const arid=home==='desert'||home==='savanna';
    winter=ice||(winter&&!arid&&!['jungle','beach'].includes(home));
    const [sky,mist,hill,meadow,wood,path]=night?
      ['#354069','#828eb1','#506487','#506680','#273453','#92818a']:
      amber?['#c99492','#fddba2','#ac8582','#a28c6b','#5b4953','#f2c483']:
      wet?['#7597af','#c9dbd9','#7597a0','#79928b','#324a5a','#c7b6a2']:
      ['#548eba','#ffe7b2','#7ba5ac',winter?'#d9e6e9':'#91b574','#344e5b','#ebc27b'];
    const grad=g.createLinearGradient(0,13,0,43);grad.addColorStop(0,sky);grad.addColorStop(1,mist);
    box(15,10,59,71,grad);
    for(const [x,y,r] of [[32,34,10],[37,33,5],[41,35,10],[59,29,6],[62,28,4]])bud(x,y,r,1,mist);
    if(!wet){
      bud(51,29,5,5,'#fff4b1');
      if(night)bud(53,27,4,4,'#49547e');
    }
    for(let i=0;i<58;i++){
      const x=16+i,y=Math.round(40+Math.sin(i*.18+1)*4+Math.sin(i*.39)*1.5);
      box(x,y,1,81-y,hill);
    }
    if(ice||home==='mountain'){
      for(const [x,y] of [[29,30],[50,35],[59,27]]){
        for(let j=0;j<21;j++){
          const w=Math.floor(j*.73);
          box(x-w,y+j,w*2+1,1,night?'#526489':'#7892a9');
          box(x-w,y+j,w+1,1,night?'#8d97ac':'#bac8d1');
          if(j<6)box(x-w,y+j,w*2+1,1,night?'#b4b4bc':'#fff4d6');
        }
      }
    }
    if(home==='antarctic'){
      // 浮冰下一道深蓝裂隙，远处冰川和近处碎冰由颜色分开。
      const sea=night?'#2b426c':'#458099',shelf=night?'#5b7996':'#98cbd4',ice=night?'#95abc0':'#ecfaf4';
      box(16,47,57,34,sea);
      for(const [x,y,w,h] of [[23,39,9,15],[30,46,12,7],[60,44,10,11],[68,41,7,11]]){
        box(x-w,y,2*w,h,shelf);box(x-w,y,2*w,2,ice);box(x-w,y+2,4,h-3,night?hill:'#76b1c7');
        box(x-3,y+3,1,h-4,ice);box(x,y+5,2,h-5,ice);
      }
      for(const [x,y,w] of [[17,55,12],[50,53,12],[27,60,20],[56,63,15],[18,67,14],[31,70,9],[46,60,8]]){
        box(x,y,w,1,shelf);box(x+2,y+1,w-5,1,ice);
      }
      for(let x=16;x<=72;x++){
        const y=68+Math.round(Math.sin(x*.24)*3+Math.cos(x*.5)*2);
        box(x,y,1,81-y,shelf);box(x,y+2,1,79-y,ice);
      }
      box(34,74,12,1,shelf);box(44,73,6,1,shelf);
      return;
    }
    if(home==='cave'){
      const dim=night?'#22233e':'#414257',wall=night?'#3b3552':'#67657a',dawn=night?'#56719a':'#9bafb6';
      box(16,12,57,69,dim);bud(46,47,22,25,wall);bud(42,50,15,18,wood);
      bud(46,54,10,13,dawn);bud(46,55,7,11,mist);
      box(16,59,57,21,night?'#233951':'#37556f');box(37,60,18,1,mist);box(41,63,8,1,dawn);
      for(let j=0;j<9;j++){
        const u=24+5*j,z=5+(j*19)%18;
        for(let k=0;k<z;k++)box(u+Math.floor(k/11),19+k,Math.max(1,Math.ceil(4-4*k/z)),1,dim);
      }
      for(const [u,v,r] of [[21,62,9],[67,59,11],[26,75,12],[64,76,13],[31,76,9]]){
        bud(u,v,r,r,dim);bud(u+1,v-4,r-1,Math.floor(r*.53),wall);
        line(u,v-8,u+2,v-17,'#5a95a1',3);line(u+3,v-18,u+2,v-12,'#a3dad0',1);
        line(u,v-7,u-4,v-14,'#73919a',3);box(u-3,v-14,2,2,'#cad8cb');
      }
      return;
    }
    if(shore){
      box(16,48,56,24,night?'#41557a':amber?'#ad877d':'#52949e');
      for(let j=0;j<17;j++){
        const y=48+Math.floor(j*.94),x=18+(j*11)%40;
        box(x,y,1+(j*5)%11,1,j%2?mist:hill);
      }
      for(let i=0;i<56;i++){
        const y=62+Math.floor(Math.sin(i*.12)*3+Math.sin(i*.31)*1.4);
        box(i+16,y,1,81-y,night?'#948785':winter?'#d8dfde':home==='beach'?'#e8c998':'#84a078');
        box(i+16,y,1,1,mist);
      }
      // 帆随风斜，影子被涟漪割开。
      for(let i=0;i<12;i++)box(49-Math.floor(i*.56),40+i,Math.floor(i*.48)+1,1,night?'#c2bbc3':'#fff7d5');
      box(50,39,1,14,wood);box(44,52,12,1,wood);box(46,53,8,1,wood);
      box(48,55,5,1,mist);box(46,57,4,1,mist);
      if(home==='beach'){
        // 拍岸的细白线、近侧潮礁和一枚小海星。海滩不长香蒲。
        for(let i=0;i<56;i++){
          const y=59+Math.floor(Math.sin(i*.12)*3+Math.sin(i*.31)*1.4);
          if(i%8>1)box(i+16,y,1,1,mist);
        }
        for(const [x,y,r] of [[24,68,6],[31,73,5],[19,72,8],[68,58,7],[62,61,5]]){
          bud(x,y,r,3,wood);bud(x-1,y-1,r-1,2,night?hill:'#a28371');
          box(x-2,y-3,3,1,mist);
        }
        line(52,71,60,71,'#c96543',2);line(53,75,56,68,'#c96543',2);line(56,68,59,75,'#c96543',2);
        box(56,71,1,1,glow);
        box(35,70,6,1,night?hill:'#c9966d');box(45,74,5,1,mist);
        return;
      }
      for(let k=0;k<8;k++){
        const x=k<5?20+3*k:49+3*k,y=72-((k*17)%8),z=(k*3)%7;
        line(x,y,x+2-z,y-12-z,wood,2);
        box(x+1-z,y-13-z,3,5,night?'#976c67':'#ae6440');
      }
      return;
    }
    if(arid){
      const dunes=night?['#625571','#876572','#ad7c72']:amber?['#bd7050','#d7945c','#ffce79']:['#b87454','#de995b','#ebba77'];
      for(let j=0;j<3;j++)for(let i=16;i<=72;i++){
        const y=47+8*j+Math.round(6*Math.sin(i*.09+2.8*j));
        box(i,y,1,81-y,dunes[j]);if(i%15!==1)box(i,y,1,1,night?'#ca8a68':'#ffda86');
      }
      if(home==='savanna'){
        const k=night?'#373148':'#595045',bright=night?'#696177':'#878050';
        for(const [x,y,h] of [[35,60,18],[61,52,11]]){
          line(x,y,x-1,y-h+6,k,2);line(x-1,y-h+9,x-9,y-h+1,k,2);
          line(x-1,y-h+8,x+8,y-h,k,2);line(x-1,y-h+5,x+1,y-h-2,k,2);
          for(const [a,b,r] of [[-9,1,7],[7,-1,9],[-1,-3,10]]){
            bud(x+a,y-h+b,r,3,k);bud(x+a-2,y-h+b-1,r-2,2,bright);
          }
        }
        for(let i=0;i<27;i++){
          const u=18+(i*7)%53,v=66+(i*5)%15;
          line(u,v,u-1,v-3-i%5,dunes[0]);box(u-1,v-5,1,2,mist);
        }
      }else for(const [x,y,slope] of [[29,66,-1],[62,57,1]]){
        const u=x+4*slope,h=slope===1?18:26;
        line(x,y,u,y-h,wood,2);line(x+1,y,u+1,y-h+6,dunes[0]);
        for(const [dx,dy] of [[-11,4],[-9,8],[-7,0],[8,-1],[9,6],[13,3]]){
          for(let i=0;i<=Math.abs(dx);i++){
            const a=i/Math.abs(dx),v=y-h+Math.round(Math.sin(a*Math.PI)*-4+a*dy);
            const t=u+i*Math.sign(dx);
            box(t,v,1,a>.85?1:3,wood);
            if(i%3===1)box(t,v+1,1,3,wood);
          }
        }
        box(u-1,y-h-2,3,4,wood);
        box(u,y-h+2,2,2,dunes[0]);
        box(x-4,y+1,9,1,dunes[1]);
      }
      for(let i=0;i<13;i++)box(20+(i*13)%48,71+(i*5)%9,i%4+1,1,dunes[1]);
      return;
    }
    for(const [x,y] of [[20,42],[25,44],[32,47],[39,45],[51,50],[57,46],[62,40],[68,44]]){
      box(x,y,1,14,wood);
      for(let i=0;i<8;i++)bud(x,y+i*1.6,1+Math.floor(i*.54),1,wood);
    }
    box(16,53,57,28,winter&&!night?'#cad9df':meadow);
    for(let i=0;i<27;i++){
      const x=45+Math.round(Math.cos(.32*i)*5),w=1+Math.round(i*i*.022);
      box(x-w,53+i,2*w+1,1,winter?'#aac0cb':path);
      if(i%4===2)box(x-w+i%5,53+i,Math.min(w+1,6),1,night?'#a8979e':mist);
    }
    // 一间有暖窗的远屋是归途的终点，近树从两边框进来。
    box(45,46,9,7,night?'#624451':'#c68e67');box(52,43,2,5,wood);
    for(let i=0;i<=5;i++)box(49-i,41+i,1+2*i,1,night?'#492f49':'#7a4444');
    box(47,48,2,5,wood);box(51,48,2,2,glow);
    if(home==='farm'){
      // 顺坡犁沟向磨坊收拢，篱笆只守在近侧。
      const shed=night?'#674054':'#af5543',straw=night?'#a28161':winter?'#dfdbbd':'#e7b653';
      for(let j=0;j<27;j++){
        const u=37-Math.floor(j*.69);
        if(u>16)box(16,53+j,u-16,1,straw);
        const v=53+Math.floor(j*.52);
        box(v,53+j,72-v,1,night?wood:winter?mist:'#ae8341');
        for(let a=0;a<4;a++){
          const t=54+2*a+Math.floor((.46+.24*a)*j);
          box(t,53+j,1+Math.floor(j*.04),1,straw);
        }
      }
      for(let j=0;j<18;j++){
        const w=4+Math.floor(j*.15);
        box(32-w,35+j,w*2,1,night?hill:'#efd09e');
        box(33,35+j,w-1,1,night?wood:'#bf895e');
      }
      box(30,47,3,6,shed);
      for(let j=0;j<7;j++)box(32-j,29+j,j*2+1,1,shed);
      for(const [x,y] of [[-12,-6],[12,6],[6,-12],[-6,12]]){
        line(32,37,32+x,37+y,wood);
        line(32+Math.round(x*.42),37+Math.round(y*.42),32+x,37+y,wood,2);
      }
      box(31,36,3,3,glow);box(32,37,1,1,iron);
      for(let i=0;i<3;i++){
        const u=54+6*i,v=66+i*4;
        line(u,v-4,u+8,v+1,wood,3);line(u,v-4,u+8,v+1,straw);
        box(u,v-7,4,14,wood);box(u,v-7,2,11,shed);box(u,v-7,4,1,mist);
      }
      for(let i=0;i<14;i++){
        const u=18+(i*11)%15, v=67+(i*7)%14;
        line(u,v,u-2,v-8,shed);box(u-2,v-10,2,5,straw);
        box(u-3,v-9,1,2,glow);
      }
      return;
    }
    if(home==='meadow'){
      for(let i=0;i<46;i++){
        const k=i%2?1:-1,x=44+k*(10+((i*13)%17)),y=59+(i*7)%22,h=2+(i*11)%6;
        line(x,y,x+k,y-h,night?hill:leaf[1]);
        box(x,y,3,1,night?wood:leaf[2]);
        if(i%3===1)bud(x+k,y-h,2,1,winter?mist:i%2?leaf[4]:glow);
      }
      for(const [x,y,k] of [[26,65,-1],[63,58,1],[57,68,-1]]){
        line(x,y+9,x+k,y,wood,2);bud(x+k,y,4,4,winter?mist:'#f4b343');
        bud(x+k,y,2,2,night?wood:'#84422e');
      }
      return;
    }
    if(home==='jungle'){
      // 瀑布切开远处的林冠，上面的蔓在两侧垂落。
      const grove=night?wood:'#326758';
      box(16,37,56,22,grove);
      for(let i=0;i<10;i++)bud(20+i*5,39+3*Math.sin(i*2.3),6,6,night?hill:'#548966');
      box(16,56,57,24,night?'#313750':'#53a39a');
      for(let x=33;x<48;x++){
        const y=38+Math.floor(5*Math.sin(x*1.6));
        box(x,y,1,59-y,x%3?mist:hill);
      }
      bud(41,58,12,3,mist);box(34,62,7,1,mist);box(39,66,11,1,mist);
      box(29,72,12,1,mist);
      for(const [x,y,r] of [[28,22,12],[38,16,8],[63,20,12],[70,29,9],[31,27,5],[17,31,5]]){
        bud(x,y,r,r,wood);bud(x-3,y+2,r-2,r-3,grove);
        for(let j=0;j<r*.8;j++){
          const u=x-2+Math.cos(j*.64)*2;
          box(u,y+j*2,1,3,wood);
          if(j%3===1)bud(u+2,y+j*2,2,2,night?hill:'#7ca752');
        }
      }
      for(const [x,y] of [[23,72],[28,80],[69,71],[64,79]]){
        for(const side of [-1,1]){
          for(let j=0;j<16;j++){
            const z=Math.sin(j*.19),h=1+Math.round(5*z);
            box(x+side*j,y-9*z-j*.26,1,h,grove);
            if(j%4)box(x+side*j,y-9*z-j*.26+1,1,Math.ceil(h/2),night?hill:'#72a15d');
          }
        }
        line(x,y-1,x-2,y-15,wood,2);bud(x-2,y-16,2,4,'#c26943');box(x-2,y-19,1,3,glow);
      }
      return;
    }
    if(home==='mountain'){
      for(let j=0;j<30;j++){
        const y=51+j;
        box(16,y,57,1,j<8?mist:hill);
        const n=25+Math.round(Math.sin(j*.41)*3+j*.35);
        box(16,y,n-16,1,wood);box(n,y,3,1,night?sky:'#536865');
        box(56+Math.round(j*.27),y,17,1,wood);
      }
      for(let j=0;j<=37;j++){
        const y=53+Math.round(Math.sin(Math.PI*j/37)*6);
        box(24+j,y,1,2,iron);
        box(24+j,y-6,1,1,wood);
        if(j%4===1)box(24+j,y-6,1,7,iron);
        if(j%2===0)box(24+j,y,1,1,night?mist:glow);
      }
      for(const x of [24,60]){
        box(x,42,2,15,wood);box(x,41,2,3,glow);
      }
      return;
    }
    for(const k of [1,-1]){
      const x=44+k*23;
      if(ice){
        for(let j=0;j<4;j++){
          const u=x-k*(j*3)+Math.round(2*Math.cos(j*2+k)),v=56+j*7+k*2;
          bud(u,v,8,5,night?wood:hill);bud(u-1,v-2,7,3,night?hill:'#f6f5ea');
          box(u-3,v-3,4,1,mist);
        }
        continue;
      }
      for(const y of [57,64,71,78]){
        bud(x,y,11,8,wood);bud(x-k*2,y-3,8,5,night?hill:leaf[1]);
        if(!night)bud(x-k*4,y-4,4,2,winter?mist:leaf[2]);
      }
      line(x,22,x-k*3,64,wood,4);line(x-k,38,x-k*9,26,wood,2);
      for(const [u,y,r] of [[2,19,11],[9,21,6],[3,30,6],[-1,33,7],[11,18,7]]){
        bud(x-k*u,y,r,r-1,wood);bud(x-k*u-1,y-1,r-2,r-2,night?sky:leaf[1]);
      }
      for(let i=0;i<6;i++)box(x-k*(5+(i*13)%7),57+((i*7)%21),2,1,night?mist:leaf[4]);
    }
  }
  // 相同时间与天气下，即便同时叫出整队伙伴，也只备一份门面和各地门内的远景。
  let cache;
  function draw(ctx,x,y,n,open,seed,home){
    const env=PP.env.get(),phase=env.time.phase,season=env.season,wet=env.fx.rain>.05,snow=env.fx.snow>.05;
    const key=[phase,season,wet,snow].join(':');
    if(!cache||cache.key!==key){
      const leaf=colours[season]||colours.summer;
      cache={key,leaf,rim:frame(leaf,snow,wet),board:panel(phase==='night'),views:new Map(),stage:sheet()};
    }
    const {stage:s,rim,board,views,leaf}=cache,{g,box}=s;
    const group=['sea','beach','lake','antarctic','snow','mountain','savanna','desert','jungle','meadow','farm','cave'].includes(home)?home:'forest';
    if(!views.has(group))views.set(group,vista(phase,leaf,wet,season==='winter',group));
    const view=views.get(group);
    g.clearRect(0,0,N,N);g.drawImage(view,0,0);
    const ease=open*open*(3-2*open);
    if(open>.12){
      const t=PP.G.t;
      for(let i=0;i<7;i++){
        const u=seed+i*7, p=(t*(wet?1.9:snow?.39:.32)+u*.217)%1;
        const a=25+i*6+2*Math.sin(u+t+.9*p),b=23+42*(home!=='sea'&&(snow||wet)?p:1-p);
        if(b<30&&Math.abs(a-44)>15)continue;
        g.globalAlpha=Math.sin(Math.PI*p)*.94;
        if(home==='sea'){
          box(a,b,2,2,'#c9f7ef');box(a+1,b+1,1,1,'#57a9c2');
        }else box(a,b,wet?1:2,wet?4:snow?2:1,wet?'#d4eaf3':snow?'#f6fcff':'#fff1a4');
      }
      g.globalAlpha=1;
    }
    // 左轴向里转，门边随距离抬高。门框压住板面但永远不会压在动物身上。
    const width=Math.round(56*(1-ease));
    if(width>0){
      g.globalCompositeOperation='source-atop';
      for(let i=0;i<width;i++){
        const z=Math.round(7*ease*i/width);
        g.drawImage(board,16+Math.floor(56*i/width),9,1,72,16+i,9+z,1,72-2*z);
      }
      if(open>0)box(15+width,12,1,68,ink);
      g.globalCompositeOperation='source-over';
    }
    g.drawImage(rim,0,0);
    ctx.imageSmoothingEnabled=n<N;
    ctx.drawImage(s.c,x,y,n,n);
  }
  PP.drawThreshold=draw;
})();
