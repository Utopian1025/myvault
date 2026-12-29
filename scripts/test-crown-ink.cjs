// node scripts/test-crown-ink.cjs <输出目录> [--sward]
// 用正式 WebGL 程序在同一视锥下检查十六种独立叶序。正面卡是诊断片，并非游戏场景。
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {runPlaytest}=require('./playtest-browser.cjs');
const dir=path.resolve(process.argv[2]),sward=process.argv.includes('--sward');
fs.mkdirSync(dir,{recursive:true});
runPlaytest(async page=>{
  await page.exposeFunction('keepFrame',(tag,png)=>{
    if(!/^[a-z0-9-]+$/.test(tag))throw Error('文件名');
    fs.writeFileSync(path.join(dir,tag+'.png'),Buffer.from(png,'base64'));
  });
  const report=await page.evaluate(async sward=>{
    const P=window.PP,G=P.g3;
    if(!G.init()||!P.CROWN_INK)throw Error('叶材质缺失');
    const gl=G.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
    const driver=gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER);
    if(/software|swiftshader|llvmpipe/i.test(driver))throw Error('没有硬件加速');
    if(sward&&!P.SWARD_INK)throw Error('地表笔触缺失');
    const w=512,Z=2.83/1.155,m=new G.Mesh(),flat=new G.Mesh(),tint=[.16,.56,.18],N=[0,1,0];
    const v=(x,y,d=0)=>[(x-2),d,5+(2-y)*Z];
    // 以十六个编号分别在不透明处和间隙点选。底片的红色可直接判出误挡。
    for(let k=0;k<16;k++){
      const x=k%4,y=k>>2,tri=(a,b,c)=>{
        const point=([u,t])=>v(x+(u+1)*.5,y+t);
        m.pk(900+k).triN(point(a),point(b),point(c),N,N,N,tint,tint,tint,G.MAT.leaf);
        m.crownUV(sward?16+k%8:k,a,b,c);
      };
      const A=[-1,0,0],B=[1,0,0],C=[1,1,.5],D=[-1,1,.5];
      tri(A,B,C);tri(A,C,D);
    }
    m.rigid=true;
    flat.pk(287).quad(v(-1,-1,-1),v(5,-1,-1),v(5,5,-1),v(-1,5,-1),'#bc3127',G.MAT.flat);
    const cards=G.upload(m),back=G.upload(flat);
    if(!cards.bounds||!m.w.every(a=>sward?a>=524288&&a<1048576:a>=1048576&&a<2097152))throw Error('前置深度或权重失效');
    back.noShadow=true;
    const canvas=document.createElement('canvas');canvas.width=canvas.height=w;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    const view={w,h:w,k:1,ox:0,oy:0,camC:[0,0],center:[0,0,5],radius:2*2.83,
      fp:{eye:[0,4,5],yaw:-Math.PI/2,pitch:0,fov:Math.atan(.5)*2},msaa:false,vox:false,
      sun:[0,1,0],sunCol:[.78,.75,.701],sky:[.69,.731,.786],gnd:[.49,.467,.414],day:1,time:0};
    const check=name=>{const err=gl.getError();if(err||gl.isContextLost())throw Error(name+' GL '+err);};
    const scene=[back,cards];
    const joint=new G.Mesh();
    for(const id of ['p','m','n','c'])joint[id]=m[id];
    // 没有环境风时也有极小的自然颤动。把固定参考的梢部权重归零，另测有风的实际模型。
    joint.w=m.w.map(w=>sward?524288+w%32768:1048576+w%65536);
    const pinned=G.upload(joint);
    scene[1]=pinned;
    // 车门的静态投影通道共用游戏阴影程序，只给验收帧附加颜色缓冲，便于逐像素核查。
    const shadow={size:w,buffer:gl.createFramebuffer()};
    gl.bindFramebuffer(gl.FRAMEBUFFER,shadow.buffer);
    for(const depth of [true,false]){
      const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
      gl.texStorage2D(gl.TEXTURE_2D,1,depth?gl.DEPTH_COMPONENT24:gl.RGBA8,w,w);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
      if(depth){
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);
        shadow.tex=tex;
      }else shadow.color=tex;
      gl.framebufferTexture2D(gl.FRAMEBUFFER,depth?gl.DEPTH_ATTACHMENT:gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
    }
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('阴影目标无效');
    gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    check('投影准备');
    const save=tag=>window.keepFrame(tag,canvas.toDataURL('image/png').split(',')[1]);
    const cut=async(tag,opts)=>{
      const cv=G.draw(scene,{...view,...opts});
      check(tag);ctx.clearRect(0,0,w,w);ctx.drawImage(cv,0,0,w,w);
      await save(tag);
      const colors=ctx.getImageData(0,0,w,w).data;
      return Uint8Array.from({length:w*w},(_,i)=>colors[i*4+1]>colors[i*4]?1:0);
    };
    const diff=(a,b)=>a.reduce((sum,v,i)=>sum+(b[i]!==v),0);
    G.primeWorld();
    if(!await G.fullWorld())throw Error('场景材质未就绪');
    const rooted=await cut('branch',{portShadow:shadow}),pixels=new Uint8Array(4*w*w);
    gl.bindFramebuffer(gl.FRAMEBUFFER,shadow.buffer);
    gl.readPixels(0,0,w,w,gl.RGBA,gl.UNSIGNED_BYTE,pixels);check('读取树影');
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    ctx.putImageData(new ImageData(new Uint8ClampedArray(pixels.buffer),w,w),0,0);await save('shadow');
    const cast=Uint8Array.from({length:w*w},(_,i)=>+(pixels[4*i]>0));
    scene[1]=cards;
    const normal=await cut('full',{shadow:false});
    const without=await cut('no-depth',{shadow:false,preDepth:false});
    const windy=await cut('windy',{shadow:false,wind:1,time:1.912});
    const rest=await cut('rest',{shadow:false,wind:0,time:0});
    function inspect(bitmap,time,wind){
      const rows=[];
      for(let k=0;k<16;k++){
        let green=0,holes=0,picks=0,wrong=[];
        const ox=(k%4)*128,oy=(k>>2)*128;
        for(let i=0;i<128;i++)for(let j=0;j<128;j++){
          if(bitmap[(oy+j)*w+ox+i])green++;else holes++;
        }
        for(const value of [0,1]){
          const margin=(x,y)=>{
            for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)if(bitmap[(y+j)*w+x+i]!==value)return false;
            return true;
          };
          let tested=0;
          for(const x of [62,25,91,46,75,108,13,53])for(const y of [55,23,77,39,91,106,11,64]){
            if(!margin(x+ox,y+oy)||tested>=2)continue;
            const code=G.draw(scene,{...view,shadow:false,pickAt:[x+ox,y+oy],time,wind});
            if(code!==(value?k+900:287))wrong.push([x,y,value,code]);
            tested++;picks++;
          }
        }
        rows.push({k,green,holes,picks,wrong});
      }
      return rows;
    }
    const fixed=inspect(normal,0,0),moving=inspect(windy,1.912,1);check('拾取');
    const aniso=gl.getExtension('EXT_texture_filter_anisotropic');
    gl.activeTexture(gl.TEXTURE4);
    const filter=aniso&&gl.getTexParameter(gl.TEXTURE_2D_ARRAY,aniso.TEXTURE_MAX_ANISOTROPY_EXT);
    gl.activeTexture(gl.TEXTURE0);
    G.release(pinned);G.release(cards);G.release(back);
    gl.deleteTexture(shadow.tex);gl.deleteTexture(shadow.color);gl.deleteFramebuffer(shadow.buffer);
    if(sward){
      const tile=P.SWARD_INK.paper(),ink=P.CROWN_INK.paint(256,false,true);
      await window.keepFrame('bank-brush',ink.toDataURL('image/png').split(',')[1]);
      await window.keepFrame('mat',tile.toDataURL('image/png').split(',')[1]);
    }
    return {driver,sward,stage:G.worldStage(),filter,preDepth:diff(normal,without),shadow:diff(rooted,cast),sway:diff(normal,cast),
      movement:diff(normal,windy),rest:diff(normal,rest),fixed,moving};
  },sward);
  fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify(report,null,2));
  const {fixed,moving,...checks}=report;
  console.log(checks);
  assert.equal(report.stage,'full');
  assert.ok(report.preDepth<=10&&report.rest<=10&&report.shadow<256,'光影与颜色不一致');
  assert.ok(report.movement>1200&&report.movement<156000,'风后轮廓');
  for(const row of fixed.concat(moving)){
    assert.ok(row.green>820&&row.holes>1000&&row.picks===4,JSON.stringify(row));
    assert.equal(row.wrong.length,0,JSON.stringify(row));
  }
  return {...checks,picks:fixed.concat(moving).reduce((n,a)=>n+a.picks,0)};
},{nativeGPU:true,viewport:{width:702,height:566},setup:page=>page.addInitScript(()=>{
  window.requestAnimationFrame=()=>0;
})}).catch(e=>{console.error(e);process.exitCode=1;});
