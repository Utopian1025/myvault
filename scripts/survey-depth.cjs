// node scripts/survey-depth.cjs [绘图及测量输出目录]
// 几何测绘。左侧东西投影与高程同比例，右侧平面另附量尺，地形网格、工作点与道路直接取自游戏。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const out=process.argv[2];global.window={PP:{}};
require('../renderer/js/depthLand.js');
const D=window.PP.DEPTH_LAND,{scale:s,drop,level}=D;
const {P}=require('./isolated-castle.cjs')(),R=P.RAVINE;
const seq=D.order.map(id=>level(id));
const data=seq.map(L=>{
  const {id,name,nx,ny,step,seg,raw}=L;
  let area=0,wet=0,steep=0,checks=0;
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
    const u=L.xmin+i*step,v=L.ymin+j*step;
    if(L.edge(u,v)<=.6)continue;
    area+=(s*step)**2;
    if(L.water(u,v)!=null)wet+=(s*step)**2;
  }
  for(const a of seg){
    const n=Math.ceil(a.d*11);
    for(let i=0;i<n;i++){
      const u=a.a[0]+a.dx*i/n,v=a.a[1]+a.dy*i/n,z=L.ground(u,v);
      const rise=Math.hypot(z-L.ground(u+.1,v),z-L.ground(u,v+.1))/.1/D.K;
      checks++;
      assert(z!=null&&Number.isFinite(z)&&rise<.85,id+' 道路跨层或过陡 '+[u,v,z,rise]);
      steep=Math.max(steep,rise);
    }
  }
  assert(L.pins.every(p=>Number.isFinite(p.z)),'地标脱离地面');
  const dry=L.pins.filter(p=>p.kind==='work');
  assert.equal(dry.length,id==='spill'?0:3,'照料点');
  const delta=Math.hypot(...[0,1].map(i=>(L.main[0][i]-L.main.at(-1)[i])*s));
  return {id,name,area,wet,start:-L.start.z*drop,end:-L.end.z*drop,horizontal:delta,
    main:L.walk*s,total:L.total*s,branches:L.branches.length,steep,checks};
});
const neck=D.throat.reduce((d,n,i,a)=>i?d+Math.hypot((n[0]-a[i-1][0])*s,(n[1]-a[i-1][1])*s,(n[2]-a[i-1][2])*drop):d,0);
const connectors=D.runs.map(r=>[...r.from.slice(0,3),...r.to.slice(0,3)]);
const minRun=data.reduce((v,r)=>v+r.main,0);
const total=data.reduce((v,r)=>v+r.total,0);
const report={units:'m',opening:R.edge*2*s,dip:33.5*drop,neck,minRun,total,travel:D.runs.map(({name,metres})=>({name,metres})),levels:data};
const json=JSON.stringify(report,(k,v)=>typeof v==='number'?+v.toFixed(3):v,2);
console.log(json);
if(!out)process.exit(0);
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'land.json'),json);
const {createCanvas,GlobalFonts}=require('@napi-rs/canvas');
const W=2020,H=3395,c=createCanvas(W,H),g=c.getContext('2d');
const titleFace='KaiTi,STKaiti,Microsoft YaHei',sans='Microsoft YaHei,SimHei,sans-serif',digits='Georgia,Times New Roman';
const paper='#f5eedf',ink='#283f41',sub='#4f625f',rule='#cfc3a9',red='#a14932',tide='#518399';
const land=['#857044','#40715c','#945942','#917c6a','#4f7c75','#3c627c','#a45d41','#575179'];
function label(t,x,y,sz,col=ink,f=sans,align='left',bold=false){
  g.fillStyle=col;g.font=(bold?'bold ':'')+sz+'px '+f;g.textAlign=align;g.textBaseline='middle';g.fillText(t,x,y);
}
const line=(x,y,a,b,col,lw=1)=>{g.beginPath();g.moveTo(x,y);g.lineTo(a,b);g.strokeStyle=col;g.lineWidth=lw;g.stroke()};
const dot=(x,y,r,col)=>{g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle=col;g.fill()};
function mark(x,y,col,b=5){dot(x,y,b+2,paper);dot(x,y,b,col)}
g.fillStyle=paper;g.fillRect(0,0,W,H);g.lineJoin=g.lineCap='round';
label('雾岬纵谷',67,75,76,ink,titleFace,'left',true);
label('七层生境    从崖顶到回声之眼',416,82,36,sub,titleFace);
label('DESKTOPIA    /    104',W-68,60,28,red,digits,'right');
label('地形初测    ·    开发中',W-68,105,23,sub,sans,'right');
line(66,150,W-66,150,ink,2);
label('东西投影',69,195,31,ink,titleFace,'left',true);
label('横向与纵向同尺，重叠处是前后错开的路',256,195,23,sub);
label('分层俯视',1360,195,31,ink,titleFace,'left',true);
label('北 ↑',1910,195,26,sub,sans,'right');
line(1288,181,1288,3198,rule);
const r=9.292,X=x=>543+s*x*r,Y=z=>333-z*drop*r;
for(let m=0;m<309;m+=10){
  const y=333+m*r;
  if(y>3180)break;
  g.setLineDash([2,8]);line(143,y,1271,y,rule,1.2);g.setLineDash([]);
  if(m%20===0)label(m.toString(),120,y,25,sub,digits,'right');
  line(132,y,m%20===0?155:144,y,sub,m%20===0?2:1);
}
label('深度 / 米',65,249,21,sub);
const proj=(x,y,z)=>[X(x),Y(z)];
function track(path,coord,color,rw){
  g.beginPath();
  path.forEach((p,i)=>{const [x,y]=coord(...p);if(!i)g.moveTo(x,y);else g.lineTo(x,y)});
  g.lineWidth=rw;g.strokeStyle=color;g.stroke();
}
const mapScale=2.82;
const stroke=(a,y,w)=>{line(a,y,a+w,y,ink,3);for(const x of [a,a+w])line(x,y-5,x,y+5,ink,2)};
function bar(a,y,unit){stroke(a,y,20*unit);label('20 米',a+unit*20+14,y-2,21,ink);}
bar(908,246,r);
for(let i=0;i<4;i++){
  const [u,v,z,a,b,h]=connectors[i];
  g.setLineDash([9,8]);line(X(u),Y(z),X(a),Y(h),red,3.9);g.setLineDash([]);
}
function continent(L,k){
  const x0=1322,box=643,top=272+(L.tier-1)*419,d=data[k],col=land[k];
  const U=(u,v,z)=>[x0+box/2+mapScale*s*(u-L.xmin-.5*(L.nx-1)*L.step),top+199+mapScale*s*(v-L.ymin-.5*(L.ny-1)*L.step)];
  const {nx,ny,xmin,ymin,step,raw}=L;
  g.globalAlpha=.016;
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
    const n=j*nx+i;if(raw.rim[n]<.036)continue;
    const a=xmin+i*step,b=ymin+j*step,x=X(a),y=Y(raw.elev[n]),h=Y(raw.roofH[n]);
    line(x,y+4,x,h,col,6.1);
  }
  g.globalAlpha=1;

  const go=(p,draw)=>{
    let pts=[];
    for(let j=1;j<p.length;j++){
      const a=p[j-1],b=p[j];for(let i=0;i<30;i++){
        const u=a[0]+(b[0]-a[0])*i/30,v=a[1]+(b[1]-a[1])*i/30;
        pts.push([u,v,L.ground(u,v)]);
      }
    }
    pts.push(p.at(-1));draw(pts);
  };
  for(let j=L.paths.length-1;j>=0;j--){
    go(L.paths[j],p=>{track(p,proj,paper,j?3.2:7.3);track(p,proj,j?sub:col,j?1.6:4.96)});
  }
  for(const p of [L.start,L.end])mark(X(p.u),Y(p.z),col);
  for(const p of L.pins)if(p.kind==='work')mark(X(p.u),Y(p.z),red,5.6);
  const nm=k===3?'步行 '+Math.round(d.main)+' 米':d.start.toFixed(0)+' – '+d.end.toFixed(0)+' 米';
  const tx=[1089,1100,183,824,975,1091,1034,179][k],ty=[477,775,1066,1436,1778,2090,2462,2955][k];
  label(L.name,tx,ty,40,col,titleFace,'left',true);
  label(nm,tx,ty+46,24,sub);
  if(k===3)return;
  const num=['I','II','III','IV','V','VI','VII'][L.tier-1];
  label(num+'   '+L.name,x0+8,top+3,33,col,titleFace,'left',true);
  label('主路 '+d.main.toFixed(0)+' 米',1940,top+4,24,ink,sans,'right');
  const size=step*mapScale*s+.7;
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
    const n=j*nx+i,e=raw.rim[n];
    if(e<0)continue;
    const a=xmin+i*step,b=ymin+j*step,[x,y]=U(a,b,0);
    g.globalAlpha=L.water(a,b)!=null?.71:.266+.398*(1-Math.min(e*.114,1))+.017*Math.sin(a+b);
    g.fillStyle=L.water(a,b)!=null?tide:col;
    g.fillRect(x-size/2,y-size/2,size,size);
  }
  g.globalAlpha=1;
  for(let i=L.paths.length-1;i>=0;i--){
    const p=L.paths[i];track(p,U,paper,i?2.3:6);track(p,U,i?sub:col,i?1.4:3.6);
  }
  for(const pin of L.pins.filter(b=>b.kind==='work'))mark(...U(pin.u,pin.v),red,7);
  const [ax,ay]=U(L.start.u,L.start.v),[bx,by]=U(L.end.u,L.end.v);
  dot(ax,ay,15.5,ink);label('入',ax,ay-1,18,paper,sans,'center');
  const name=k===7?'终':'下';dot(bx,by,15.5,col);label(name,bx,by-1,18,paper,sans,'center');
  bar(x0+15,top+360,mapScale);
  label('含岔路 '+d.total.toFixed(0)+' 米',1940,top+360,24,ink,sans,'right');
  if(k!==7)line(x0,top+389,1940,top+389,rule,1.2);
}
seq.forEach(continent);
const A=X(24-R.edge),B=X(24+R.edge),a=Y(0),b=Y(-18),d=Y(-33.5);
track([[-6,0,0],[24-R.edge,0,0],[24-R.edge,0,-5],[10.41,0,-15.2],[10.41,0,-33.5],[30,0,-33.5],[30,0,-18],[46.96,0,-18],[46.96,0,-6],[24+R.edge,0,-3.15],[24+R.edge,0,0],[54,0,0]],proj,ink,4.4);
track(D.throat,proj,red,3.6);
line(B+7,a+29,758,a+29,sub,1.6);
label('原洞口  7.43 米    原谷底  6.15 米',790,a+17,23,ink);

label('牵引篮',199,399,24,red);
label('滑帆索道',710,1002,27,red);
label('引水木筏',757,1829,25,red);
label('潜钟',501,2283,24,red);
label('回声之眼   约 296 米',X(106)-17,Y(-1612)+39,27,ink);
line(66,3225,W-66,3225,ink,1.55);
line(85,3273,132,3273,land[0],5);label('主路',149,3273,25);
line(265,3273,307,3273,sub,1.7);label('岔路',322,3273,25);
g.setLineDash([6,5]);line(428,3273,481,3273,red,3.1);g.setLineDash([]);label('换乘',494,3273,25);
dot(623,3273,7,red);label('生态互动点',642,3273,25);
label('主路约 '+Math.round(minRun)+' 米      含岔路约 '+Math.round(total)+' 米',W-70,3273,30,ink,sans,'right');
label('测量包含回流岩阶，未计西壁隘口与四段换乘。路线按地形控制点估算，实际绕行距离会变化。',80,3339,24,sub);
fs.writeFileSync(path.join(out,'section.png'),c.toBuffer('image/png'));
const mini=createCanvas(891,1498);mini.getContext('2d').drawImage(c,0,0,891,1498);
fs.writeFileSync(path.join(out,'section-preview.png'),mini.toBuffer('image/png'));
