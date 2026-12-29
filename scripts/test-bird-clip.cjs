// node scripts/test-bird-clip.cjs <out>
// 分轨查看同一套游戏像素。轨道只平移真实画布的原点，不插帧，不替换任何爪子、羽色、眼睛或背景特效。
'use strict';
const fs=require('node:fs'),path=require('node:path'),{crc32}=require('node:zlib');
const {runPlaytest}=require('./playtest-browser.cjs');
const dir=path.resolve(process.argv[2]||'../Desktopia-evidence/B9/b112-valley/bird-show'),fps=30,duration=5,total=fps*duration;
fs.mkdirSync(dir,{recursive:true});
// 将 Chromium 同尺寸的无损帧装进 APNG，原生压缩数据直接复用。
const bytes=n=>Buffer.alloc(n), parts=[];
let seq=0,frames=0,width=0,height=0,header;
function add(type,data){
  const body=Buffer.concat([Buffer.from(type),data]),n=bytes(4),crc=bytes(4);
  n.writeUInt32BE(data.length);crc.writeUInt32BE(crc32(body));parts.push(n,body,crc);
}
function capture(frame,url){
  if(frame!==frames++)throw Error('帧序不全');
  const png=Buffer.from(url.split(',')[1],'base64');
  if([0,23,48,86,103,149].includes(frame))fs.writeFileSync(path.join(dir,'frame-'+frame+'.png'),png);
  const chunks=[];
  for(let ptr=8;ptr<png.length;){
    const n=png.readUInt32BE(ptr),kind=png.toString('ascii',ptr+4,ptr+8);
    const buf=png.subarray(ptr+8,ptr+8+n);
    if(kind==='IHDR'){
      if(!frame){
        header=buf;width=buf.readUInt32BE(0);height=buf.readUInt32BE(4);
        parts.push(png.subarray(0,8));add(kind,buf);
        const actl=bytes(8);actl.writeUInt32BE(total);add('acTL',actl);
      }else if(!header.equals(buf))throw Error('帧尺寸变化');
    }else if(kind==='IDAT')chunks.push(buf);
    ptr+=n+12;
  }
  const ctl=bytes(26);ctl.writeUInt32BE(seq++);ctl.writeUInt32BE(width,4);ctl.writeUInt32BE(height,8);
  ctl.writeUInt16BE(1,20);ctl.writeUInt16BE(fps,22);add('fcTL',ctl);
  if(!frame)add('IDAT',Buffer.concat(chunks));
  else {const tick=bytes(4);tick.writeUInt32BE(seq++);add('fdAT',Buffer.concat([tick,...chunks]));}
}
async function play(page){
  await page.exposeFunction('captureQA',capture);
  const r=await page.evaluate(async({total,fps})=>{
    if(window.petAPI||PP.G.isle)throw Error('只在独立页面测试');
    const {G,SPR,SPECIES,Pet,ACTIONS}=PP,s=G.save.settings;
    PP.ui.closeAll();G.bar=null;G.hoverPet=null;G.user.typing=false;
    Object.assign(s,{mode:'mini',size:2,peek:false,quiet:true,sound:false,names:'never',autoQuiet:false,reduceMotion:false});
    Object.assign(G.mouse,{onScreen:false,down:false,lastMove:0});
    const ids=['chick','duck','penguin','parrot','seagull','albatross','bat'],scale=devicePixelRatio;
    if(scale!==2||G.S!==2)throw Error('需原生 2 倍画布与 2 倍大小');
    const random=Math.random;let seed=7721;
    Math.random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true});
    const W=560,H=178;canvas.width=W*scale;canvas.height=H*scale;
    ctx.imageSmoothingEnabled=false;
    const stats={folio:0,portrait:0,frameBuf:0,band:0,typing:0,shots:0,frames:0,looks:0,clips:0};
    try{
      const rows=ids.map((id,index)=>{
        const p=Pet.create(id,SPECIES[id].coats[0],id),start=Math.round(PP.miniZone()[0]+47);
        p.interrupt(true);
        Object.assign(p,{x:start,y:G.ground,t:12.74+index*.32,anim:'idle',eyes:'open',mouth:'w',look:[0,0],
          _shown:true,held:false,airborne:false,sleeping:false,blinkT:1.73+index*.33,facing:1,transit:false,hat:null,scaleMul:1,
          inDoor:false,outing:null,inDen:false,isleHide:false,edgePeek:null,peek:false,carry:null,petting:0,thrown:false});
        p.run('trail',function*(){this.anim='idle';yield .38;yield this.goto(start+42,false);this.anim='idle';yield 12;});
        return {id,index,p,start};
      });
      for(let i=0;i<total;i++){
        ctx.setTransform(scale,0,0,scale,0,0);
        for(let k=0;k<2;k++){
          ctx.fillStyle=k?'#293f51':'#e5eee9';ctx.fillRect(0,k*89,W,89);
          ctx.fillStyle=k?'#385569':'#d2e2dd';ctx.fillRect(0,k*89+75,W,14);
          ctx.fillStyle=k?'#648291':'#adc9c6';ctx.fillRect(0,k*89+75,W,1);
        }
        for(const {id,index,p,start} of rows){
          if(i===84&&index>=3&&index<=5)p.run('special',ACTIONS.special);
          const glancing=i>=86&&(index===6||index===0||index===1||index===2);
          // 各轨道独立的光标环境，只调用桌宠的观察和绘制，不操作系统指针。
          Object.assign(G.mouse,{onScreen:glancing,x:p.x+36,y:p.y-26,lastMove:Date.now()-170-Math.max(0,i-86)*1000/fps});
          const before=!!p.eyeS?.greet;
          p.update(1/fps);
          if(!before&&p.eyeS?.greet)stats.looks++;
          const top=index<3,cell=top?182:140,mid=top?98+index*182:70+140*(index-3);
          const x=mid-21,y=top?75:164;
          ctx.setTransform(scale,0,0,scale,(x-start)*scale,(y-p.floor)*scale);
          p.render(ctx);
          const e=p._stamp.extent,left=x+p.x-start;
          if(left-e.left*G.S<mid-cell/2||left+e.right*G.S>mid+cell/2||p.y-p.floor+75-e.top*G.S<0)stats.clips++;
          stats.frames++;
        }
        await captureQA(i,canvas.toDataURL());stats.shots++;
      }
      for(const {id,p} of rows){
        if(p.target!=null||p.flying||p.wingAt!=null||p.bubble)throw Error('收势或安静模式 '+id);
        for(const coat of [...SPECIES[id].coats,'shiny'])for(const side of [-1,1]){
          const pal=SPR.PAL[id][coat];if(!pal)continue;
          for(const card of ['folio','portrait']){
            const b=SPR.drawPet({species:id,pal,coatKey:coat,facing:side,t:0,anim:'sit',eyes:'open',mouth:'w',look:[0,0],
              portrait:card==='portrait',folioPortrait:card==='folio',miniDetail:card==='folio'});
            if(!b.d.some(Boolean)||!b.head?.every(Number.isFinite))throw Error('头像空 '+id+' '+card);
            stats[card]++;
          }
        }
        G.mouse.onScreen=false;
        for(const pose of ['idle','walk','fall','type','sleep']){
          p.anim=pose;p.eyes=pose==='sleep'?'closed':'open';p.keyPhase=.29;p.lastBeat=pose==='type'?Date.now():null;
          const b=p.frameBuf();
          if(!b?.d.some(Boolean))throw Error('像素帧空 '+id+' '+pose);
          stats.frameBuf++;
          s.mode='band';
          ctx.setTransform(1,0,0,1,100-p.x,100-p.y);p.render(ctx);
          if(!p._stamp?.d.some(Boolean)||!p._stamp.head?.every(Number.isFinite))throw Error('窄景空 '+id+' '+pose);
          stats.band++;
          if(pose==='type')stats.typing++;
          s.mode='mini';
        }
      }
      return stats;
    }finally{Math.random=random;}
  },{total,fps});
  if(total!==frames||r.clips||r.looks<3)throw Error(JSON.stringify(r));
  add('IEND',bytes(0));
  const film=Buffer.concat(parts),file=path.join(dir,'bird-steps.png');
  fs.writeFileSync(file,film);
  const check=await page.evaluate(async raw=>{
    const data=Uint8Array.from(atob(raw),s=>s.charCodeAt(0));
    const d=new ImageDecoder({type:'image/png',data,preferAnimation:true});
    try{
      await d.tracks.ready;const n=d.tracks.selectedTrack.frameCount;
      const end=await d.decode({frameIndex:n-1});
      const result=[n,end.image.displayWidth,end.image.displayHeight];end.image.close();return result;
    }finally{d.close();}
  },film.toString('base64'));
  if(check.join(',')!==[total,width,height].join(','))throw Error('动图校验 '+check);
  const info={...r,check,bytes:film.length};fs.writeFileSync(path.join(dir,'replay.json'),JSON.stringify(info,null,2));return info;
}
runPlaytest(play,{nativeGPU:false,viewport:{width:896,height:480},initialSettings:{mode:'mini'},async setup(page){
  const cd=await page.context().newCDPSession(page);
  await cd.send('Emulation.setDeviceMetricsOverride',{width:896,height:480,deviceScaleFactor:2,mobile:false});
  await page.addInitScript(()=>{const raf=requestAnimationFrame.bind(window);window.requestAnimationFrame=f=>f.name==='loop'?0:raf(f);});
}}).catch(e=>{console.error(e);process.exitCode=1;});
