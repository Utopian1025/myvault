// 给每张真实枝叶图一个正对照的像素格。检查四列根部、叶尖与透明间隙，不能只拿两遍同样出错的画面相互比较。
// node scripts/test-depth-foliage.cjs 证据目录
'use strict';
const path=require('node:path'),fs=require('node:fs');
const {runPlaytest}=require('./playtest-browser.cjs');
const dir=process.argv[2];
fs.mkdirSync(dir,{recursive:true});
async function run(){
  const P=window.PP,G=P.g3,D=P.DEPTH_LAND,side=256,w=side*4,h=side*4;
  if(!G.init())throw Error('WebGL');
  G.warmDepth();
  const gl=G.canvas().getContext('webgl2'),z=-261,eye=[0,0,z],fp={eye,yaw:0,pitch:0,fov:Math.PI/2};
  const opt={fp,w,h,k:1,ox:0,oy:0,day:.63,time:0,msaa:false,vox:false,fullMesh:true,preDepth:false};
  P.DEPTH_LIGHT.apply(opt,{index:0},{u:0,v:0,z:z-5},{wind:0});
  opt.wind=0;opt.skyBot=[1,0,1];
  const m=new G.Mesh(),art=P.DEPTH_LEAVES.paint(side).data;
  const up=[-1,0,0],white=[1,1,1],cards=[];
  for(let row=0;row<4;row++)for(let j=0;j<4;j++){
    const i=4*row+j; m.pick=100+i;
    const corners=[];
    for(let a=0;a<2;a++)for(let b=0;b<2;b++){
      const u=2+j*63+62*a,v=1+252*b;
      corners.push({point:[2,j+a-2,z+(2-row-b)*D.K],code:4194304+row*65536+u+v*256});
    }
    for(const ids of [[0,1,3],[3,2,0]]){
      m.triN(...ids.map(n=>corners[n].point),up,up,up,white,white,white,G.MAT.leaf);
      m.w.splice(m.w.length-3,3,...ids.map(n=>corners[n].code));
    }
    cards.push({i,hits:0,ink:0,false:0,open:0,spots:[]});
  }
  const scene=G.upload(m);
  const frame=G.draw([scene],opt),pixels=new Uint8Array(w*h*4);
  gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
  if(gl.getError())throw Error('图集着色失败');
  await save('leaves',frame.toDataURL('image/png').split(',')[1]);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const row=y>>8,j=x>>8,c=cards[row*4+j];
    const tx=Math.floor((1+j*63+62*((x%side+.5)/side))/254*w);
    const ty=Math.floor(side*(row+(1+252*((y%side+.5)/side))/255));
    const a=art[(tx+ty*w)*4+3],i=((h-1-y)*w+x)*4;
    const visible=pixels[i+1]>1||pixels[i]<248||pixels[i+2]<248;
    if(a>=241){
      c.ink++;
      if(visible)c.hits++;
      if(c.spots.length<2&&a===255&&y%256>62)c.spots.push([x,y]);
    }
    if(a<4){c.open++;if(visible)c.false++;}
  }
  const empty=G.draw([scene],{...opt,pickAt:[1,1]});
  for(const c of cards){
    c.ratio=+(c.hits/c.ink).toFixed(5);
    c.pick=c.spots.map(pt=>G.draw([scene],{...opt,pickAt:pt}));
  }
  const glError=gl.getError();G.release(scene);
  return {cards,empty,glError};
}
runPlaytest(async page=>{
  await page.exposeFunction('save',(id,png)=>fs.writeFileSync(path.join(dir,id+'.png'),Buffer.from(png,'base64')));
  const report=await page.evaluate(run);
  fs.writeFileSync(path.join(dir,'foliage.json'),JSON.stringify(report,null,2));
  const ratios=report.cards.map(c=>c.ratio);
  console.log('叶面完整率',ratios.join(' '),'透空拾取',report.empty);
  if(report.glError||report.empty!==-1||report.cards.some(c=>c.ink<500||c.ratio<.959||c.false>c.open*.014||
    c.pick.length!==2||c.pick.some(x=>x!==c.i+100)))throw Error('枝形透空或拾取丢失，请核查 foliage.json');
  return ratios.length;
},{viewport:{width:1024,height:1024},setup:p=>p.addInitScript(()=>{window.requestAnimationFrame=()=>0;})}).catch(e=>{console.error(e);process.exitCode=1});
