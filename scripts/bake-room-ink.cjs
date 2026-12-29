// 从传送图现有的海岸和气候烘出纸球的两个半球，再画两种染色的圆毯。
// node scripts/bake-room-ink.cjs [输出预览目录] [--check]
// 仅开发时用浏览器画笔。游戏不需在线素材或额外库，也不在第一次加载世界时重画纹样。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const source=path.resolve(__dirname,'../renderer/art/meshes/terrestrial.js');
const context={window:{PP:{}}};
const text=file=>fs.readFileSync(file,'utf8').replaceAll('\r\n','\n');
vm.runInNewContext(text(source),context);
const file=path.resolve(__dirname,'../renderer/art/roomInk.js');
const hash=createHash('sha256').update(text(source)).update(text(__filename)).digest('hex').slice(0,16);
const header='// 由 scripts/bake-room-ink.cjs 烘制 '+hash+'\nwindow.PP.ROOM_INK="data:image/webp;base64,';
if(process.argv.includes('--check')){
  const str=text(file),img=Buffer.from(str.slice(header.length,-3),'base64');
  assert(str.startsWith(header),'纸球或羊毛毯需要重新烘制');
  assert.equal(img.subarray(8,12).toString(),'WEBP');
  assert(img.length<140*1024);
  console.log({digest:hash,bytes:img.length});
  return;
}
function paint({palette,rows}){
  const {PI,cos,sin,min,max,abs,pow,round,floor}=Math,tau=PI*2;
  const canvas=(width,height)=>{
    const el=document.createElement('canvas');el.width=width;el.height=height;
    const c=el.getContext('2d',{alpha:false,willReadFrequently:true});
    c.lineJoin='round';c.lineCap='round';
    return c;
  };
  const page=canvas(508,256),atlas=canvas(256,1024);
  const noise=(x,y,k)=>{const f=sin(x*37.6+y*51.3+k*7.35)*34057.61;return f-floor(f);};
  const dot=(c,x,y,r,col)=>{c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,tau);c.fill();};
  const line=(c,col,w)=>{c.lineWidth=w;c.strokeStyle=col;c.stroke();};
  const slash=(c,x,y,X,Y,color,w)=>{c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);line(c,color,w);};
  const clamp=f=>min(1,max(0,f)),lerp=(a,b,f)=>a+(b-a)*f;
  const S=(a,b,f)=>{const t=clamp((f-a)/(b-a));return t*t*(3-2*t);};
  // 刻版着色：水深由图中的近岸、外海、北冰海决定。
  // 山原留鸽灰，沙土为赭。通过同一张气候底图插值，海岸不用另编一套轮廓。
  const dyes={
    '#2a6688':'718e91','#2f7898':'779997','#4892ae':'9eafa4','#c8e0ec':'c5c4ab',
    '#f4f8fc':'ded2b3','#e6eef6':'dbd0ae','#5e7e64':'b9b88c','#6a8a6a':'c1b88c',
    '#579642':'a6af7d','#46803c':'abb385','#74707e':'a49377','#8c8896':'bfa485',
    '#98c65a':'caba90','#80b84e':'c8b486','#e8c890':'d5b37b','#dab682':'d5b881',
    '#b49a50':'c3a378','#c8b060':'cdb27b','#2c5632':'939f79','#386a37':'a4aa80'
  };
  const lookup=palette.map(hex=>{
    if(!dyes[hex])throw Error(hex+' 没有对应色');
    const v=parseInt(dyes[hex],16);
    return [v>>16,v>>8&255,v&255,['#2a6688','#2f7898','#4892ae','#c8e0ec'].includes(hex)?0:1];
  });
  const w=rows[0].length,h=rows.length-1,at=(i,j)=>lookup[rows[j].charCodeAt((i+w)%w)-65];
  const paper=page.createImageData(508,256),coast=new Float32Array(508*256);
  const wet=(x,y)=>coast[round(y)*508+round(x)]<.148;
  for(let y=0;y<256;y++)for(let x=0;x<508;x++){
    const X=(x+.5-2+504)%504,Y=min(252,max(0,y+.5-2)),g=Y*PI/252;
    const fx=X/504*w+.118*sin(.349*X+Y*.42)+.076*cos(X*.297-Y*.671);
    const fy=min(h-.001,max(0,Y/252*h+.073*sin(X*.372-Y*.653)));
    const u=floor(fx),v=floor(fy),a=at(u,v),b=at(u+1,v),c=at(u,v+1),d=at(u+1,v+1);
    const mix=k=>lerp(lerp(a[k],b[k],fx-u),lerp(c[k],d[k],fx-u),fy-v);
    const i=508*y+x,land=mix(3);
    const cc=.198+.802*S(.023,.269,abs(land-.495));
    const edge=land>.49?1:.833;
    coast[i]=land;
    // 二十片弧形纸瓣，沿接缝有刷胶留下的浅褐细线。
    const panel=(X+1.6*sin(g*3))/(504/20);
    const seam=pow(max(0,cos(tau*panel)),68);
    const fiber=(noise(X,y,1)-.5)*14+(noise(X>>1,y>>2,3)-.5)*6;
    const wash=.016*sin(Y*.22+sin(.178*X))+.011*sin(.041*X+.317*Y)+.014*cos(panel*PI)-seam*.174;
    for(let k=0;k<3;k++){
      let val=mix(k)*(1+wash)+fiber;
      val=lerp([55,57,52][k],val,cc)*(.973+.027*edge);
      if(land>.05&&land<.38)val+=13*(1-abs(land-.237)*5);
      paper.data[i*4+k]=val;
    }
    paper.data[i*4+3]=255;
  }
  page.putImageData(paper,0,0);
  for(let i=1;i<36;i++){
    const x=2+i*14;
    slash(page,x,0,x,256,i%3===0?'#47403171':'#5346384d',i%3===0?.67:.43);
  }
  for(let j=1;j<18;j++)slash(page,0,2+j*14,508,2+j*14,j===9?'#864835':'#52453679',j===9?1.14:j%3===0?.68:.44);
  for(const j of [62.4,95,161,193.6]){
    page.setLineDash([2,.98]);slash(page,0,j,508,j,'#84523ba2',.61);page.setLineDash([]);
  }
  // 细排线画山背，海风顺洋流分段，陆上不印波纹。
  for(const [x0,y0,slope,n] of [[101,58,.36,9],[153,144,.205,12],[364,83,1.72,6],[281,68,.87,4],[299,136,-.287,7]]){
    for(let j=0;j<n;j++)for(let q=0;q<2;q++){
      const x=x0+slope*j*3.6+q*3.89,y=y0+j*4+1.6*q;
      if(wet(x,y))continue;
      const size=.371+.842*noise(x,y,18);
      page.save();page.translate(x,y);page.scale(size,size);
      page.beginPath();page.moveTo(-3.1,1);page.lineTo(-.43,-2.89);page.lineTo(1.1,-1.66);page.lineTo(3.4,1.71);
      page.fillStyle='#b6a37a';page.fill();line(page,'#523f32ba',.69);
      for(let k=0;k<3;k++)slash(page,-.76+.6*k,-2.2+.66*k,-2.43+1.078*k,1.43,'#7a5e46c2',.56);
      page.restore();
    }
  }
  for(let j=0;j<370;j++){
    const x=noise(2,j,1)*482+6,y=noise(3,j,11)*201+26;
    if(!wet(x,y)||!wet(x+6,y)||!wet(x+11,y))continue;
    page.beginPath();page.moveTo(x,y);page.quadraticCurveTo(x+3,y-1,x+6,y);page.quadraticCurveTo(x+8,y+.36,x+11,y-.3);
    line(page,j%3?'#3c53554a':'#dacaa386',.63);
  }
  for(const [x,y,s] of [[47,119,1],[205,143,.843],[312,161,.647],[458,79,.96]]){
    page.save();page.translate(x,y);page.scale(s,s);
    for(let j=0;j<16;j++){
      page.rotate(PI/8);
      const r=j%4===3?11:j%2?7:4;
      slash(page,0,0,0,118,'#5d473743',.54);
      page.beginPath();page.moveTo(-1.08,0);page.lineTo(0,-r);page.lineTo(1.08,0);
      page.fillStyle=j%2?'#633932':'#ddc596';page.fill();line(page,'#604732',.47);
    }
    dot(page,0,0,1.59,'#dbc095');
    for(const d of [6.24,7.21]){page.beginPath();page.arc(0,0,d,0,tau);line(page,'#65372895',.63);}
    page.restore();
  }
  // 邻接的两张半球共用两像素出血，避免穿过零度时出现一圈白边。
  atlas.drawImage(page.canvas,0,0,256,256,0,0,256,256);
  atlas.drawImage(page.canvas,252,0,256,256,0,256,256,256);
  // 以本岛窗边的白花、柳叶和藤卷织成同一幅。蓝底小毯花心会被地球仪底座遮去一部分。
  function loom(rust){
    const c=canvas(768,768);c.scale(3,3);c.translate(128,128);
    const deep=rust?'#532f35':'#283f46',ink=rust?'#462f31':'#263735',base=rust?'#934f42':'#39545c';
    const border=rust?'#3c5553':'#84483e',knot=rust?'#b26549':'#4b6364',red=rust?'#d29a68':'#b36b53';
    const ivory='#dac49c',shade='#a98868',leaf='#9caa79',willow='#759177',sky='#98b0a3';
    const travel=(x,y,a,fn)=>{
      c.save();c.translate(x,y);c.rotate(a);fn();c.restore();
    };
    const orbit=(n,r,fn,phase=0)=>{
      for(let i=0;i<n;i++){
        const a=tau*(i+phase)/n;
        travel(r*cos(a),r*sin(a),a+PI/2,()=>fn(i));
      }
    };
    function petals(x,y,r,len,sweep,color,vein){
      c.beginPath();c.moveTo(x,y);
      c.bezierCurveTo(x+2*r+sweep,y-.59*len,x+.36*r+sweep,y-.91*len,x+sweep,y-len);
      c.bezierCurveTo(x-.52*r+sweep,y-.94*len,x-1.71*r,y-.42*len,x,y);
      c.fillStyle=color;c.fill();
      if(vein){
        c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+sweep*.74,y-.41*len,x+sweep,y-.782*len);
        line(c,vein,.49);
      }
    }
    const flower=(x,y,s,petal,heart,n=6)=>travel(x,y,0,()=>{
      c.scale(s,s);
      orbit(n,.52,i=>petals(0,0,1.71,4.13+i%2*.34,.37,i%2===0?petal:shade,ink),.5);
      dot(c,0,0,1.78,ink);dot(c,0,0,1.24,heart);
      dot(c,-.35,-.295,.366,ivory);
    });
    const scroll=(s,y,k,flip)=>{
      c.save();c.scale(s,1);
      c.beginPath();c.moveTo(-.18,y);
      c.bezierCurveTo(11.12,y+7.37,11.67,y-8.16,4.91,y-6.72);
      c.bezierCurveTo(1.05,y-5.73,3.11,y-.63,5.77,y-2.89);
      line(c,k,.84);dot(c,5.76,y-2.9,.931,flip?leaf:red);
      c.restore();
    };
    dot(c,0,0,194,deep);
    for(const [r,col] of [[126.37,knot],[124.32,ink],[122.55,ivory],[121.12,border],
      [118.03,shade],[116.82,deep],[115.31,base],[111.51,leaf],[110.48,ink],[109.71,border],
      [90.17,ink],[88.74,ivory],[87.52,knot],[85.24,deep],[83.64,base]])dot(c,0,0,r,col);
    orbit(114,119.57,i=>{
      slash(c,-1.17,-1.03,1.19,1.02,i%3?ivory:willow,1.07);
      slash(c,1.19,1.02,3.24,-1.03,i%3?ivory:willow,.82);
    });
    orbit(84,113.41,i=>{petals(-1.02,1.23,1.09,2.83,2.72,i%2?red:sky);});
    const edgeCount=rust?15:13;
    orbit(edgeCount,100,(i)=>{
      for(const d of [-1,1]){
        c.save();c.scale(d,1);
        c.beginPath();c.moveTo(1,3);
        c.bezierCurveTo(5,8,12,5,15,-.31);c.quadraticCurveTo(19,-6,25,3);
        line(c,deep,1.87);line(c,ivory,.759);
        petals(8,4.46,2.039,9.061,4.113,willow,ink);petals(14,1.47,2.26,5.96,3.87,leaf,ink);
        c.restore();
      }
      flower(0,-1.39,1.257,i%3?ivory:red,sky);
    });
    orbit(edgeCount,99.2,j=>flower(.15,2.65,.778,j%2?sky:leaf,red,5),.5);
    const n=rust?9:8;
    orbit(n,51.18,(j)=>{
      const wave=j%3*1.221;
      for(const side of [-1,1]){
        c.save();c.scale(side,1);
        c.beginPath();c.moveTo(0,19);
        c.bezierCurveTo(31,7,13,-11,27.24,-20.02);
        c.bezierCurveTo(34.22,-23.83,36.43,-9,28,-14);
        line(c,deep,2.17);line(c,willow,.882);
        petals(9.21,13,2.51,12.23,7.26,leaf,ink);
        petals(17.15,2.26,3.51,11.21,4.54,willow,ink);
        petals(20.48,-9.41,2.88,11.3,-1.47,sky,deep);
        petals(3.12,-15.17,3.01,8.23,7.73,leaf,ink);
        c.restore();
      }
      slash(c,0,20,0,-22,leaf,1.19);
      for(const d of [-1,1]){
        scroll(d,-11,shade,j%2);
        travel(0,3,d*.68,()=>petals(0,0,2.341,10.376,d*.47,willow,ink));
      }
      flower(0,-21.67+wave,1.537,j%2?red:ivory,knot,7);
      flower(0,1,1.067,j%3?ivory:sky,red,5);
      flower(0,12.341,.539,red,ivory);
    });
    orbit(n,54.093,j=>{
      petals(0,9,2.597,11.77,.648,red,deep);
      flower(0,-8.13,1.115,j%2?sky:leaf,red,5);
      for(const d of [-1,1])scroll(d,-13,willow,false);
      dot(c,0,-23.05,1.622,shade);
    },.5);
    dot(c,0,0,30.061,ink);dot(c,0,0,28.75,shade);dot(c,0,0,27.662,border);
    orbit(12,24.15,()=>petals(0,2.61,2.63,7.09,1.13,willow,deep));
    orbit(n,11.08,()=>{for(const s of [-1,1])scroll(s,0,ivory,false);});
    flower(0,0,1.99,ivory,red,n);
    // 毛圈受踩踏的位置褪色偏浅，纬纱的换色沿织机一行一行展开。
    const plane=canvas(256,256);
    plane.imageSmoothingQuality='high';plane.drawImage(c.canvas,0,0,256,256);
    const image=plane.getImageData(0,0,256,256),rgba=image.data;
    for(let y=0;y<256;y++)for(let x=0;x<256;x++){
      const i=4*(x+256*y),u=x-126,v=y-123,r=Math.hypot(u,v);
      const worn=(.065+.165*pow(max(0,cos((u+52)*.0194+v*.008)),3))*S(31,91,r);
      const pile=1+.07*(noise(x,y,21)-.5)+.012*(y%2?1:-1)+.019*sin(y*.35)+.019*sin(y*.115);
      for(let k=0;k<3;k++)rgba[i+k]=lerp(rgba[i+k]*pile,[176,160,127][k],worn);
    }
    return image;
  }
  atlas.putImageData(loom(false),0,512);
  atlas.putImageData(loom(true),0,768);
  return {png:atlas.canvas.toDataURL(),page:page.canvas.toDataURL(),webp:atlas.canvas.toDataURL('image/webp',.936)};
}
async function run(){
  const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
  const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_PATH||undefined,args:['--disable-gpu']});
  try{
    const view=await browser.newPage(),maps=await view.evaluate(paint,context.window.PP.ORB_TINT);
    const img=maps.webp.split(',')[1],bytes=Buffer.from(img,'base64').length;
    assert(maps.webp.startsWith('data:image/webp;')&&bytes>7000&&bytes<140*1024,'印版尺寸异常 '+bytes);
    fs.writeFileSync(file,header+img+'";\n');
    const dir=process.argv[2];
    if(dir){
      fs.mkdirSync(dir,{recursive:true});
      for(const key of ['png','page'])fs.writeFileSync(path.join(dir,key+'.png'),Buffer.from(maps[key].split(',')[1],'base64'));
    }
    console.log({bytes,digest:hash});
  }finally{await browser.close();}
}
run().catch(err=>{console.error(err);process.exitCode=1;});
