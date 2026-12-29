// node scripts/test-companion-plates.cjs OUT pig,tiger,hippo [--previous=旧模型目录] [--walk] [--hind|--study|--joint]
// 补充轮廓和行走审图。正式渲染器独立转台，原形与主角同一品种。相邻远近机位不重做模型。
// 相同时间、尺度和照明对比，不对回读图做锐化或补画。与第一人称实走、实按 E 的记录分开。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const [out,selection='pig,tiger,hippo']=process.argv.slice(2).filter(a=>!a.startsWith('--'));
assert(out);fs.mkdirSync(out,{recursive:true});
const previous=process.argv.find(a=>a.startsWith('--previous='))?.slice(11);
const walk=process.argv.includes('--walk'),hind=process.argv.includes('--hind');
const study=process.argv.includes('--study'),joint=process.argv.includes('--joint');
const setup=async page=>{
  if(previous){
    const old=fs.readFileSync(path.resolve(previous,'pets3dm.js'),'utf8');
    const live=fs.readFileSync(path.resolve(__dirname,'../renderer/js/pets3dm.js'),'utf8');
    await page.route('**/js/pets3dm.js',r=>r.fulfill({contentType:'text/javascript',body:old+'\n;window.olderCompanion=window.PP.PET3DM;\n'+live}));
  }
  await page.addInitScript(()=>{
    window.requestAnimationFrame=()=>0;let state=413570;
    Math.random=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296);
  });
};
runPlaytest(async page=>{
  const driver=await page.evaluate(async()=>{
    if(!PP.g3.init()||!await PP.g3.fullWorld()||PP.g3.worldStage()!=='full')throw Error('未完成正式着色');
    const gl=PP.g3.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
    return gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER);
  });
  assert(!/software|swiftshader/i.test(driver),'请使用实际显卡');
  const shots=[];
  for(const name of selection.split(',')){
    const data=await page.evaluate(({name,walk,hind,study,joint,previous})=>{
      const [sp,coat]=name.split('/'),M=PP.g3,A=PP.PROTAGONIST,gl=M.canvas().getContext('webgl2');
      const p=PP.Pet.create(sp,coat||PP.SPECIES[sp].coats[0],sp,{shiny:false});
      p.anim=walk?'walk':'idle';p.t=walk?.443:2.153;p.blinking=-1;
      if(walk)p.iw={d:p.t*.425};
      const W=hind||study||joint?534:385,H=hind||study||joint?406:290,cols=5,types=previous?['before','current','hero']:['current','hero'];
      const angles=[[-.785,.23,1.365],[.785,.23,1.365],[-.198,1.141,.932],[-2.703,.161,1.411],[-.09,.32,1.34]];
      const key=['侧面','正面','俯视','后肩','远处'];
      if(hind){
        angles[2]=[-2.107,1.151,1.013];angles[3]=[-2.3562,.233,1.378];angles[4]=[-2.3562,.233,1.378];
        key[2]='俯视后背';key[3]='尾根';key[4]='远处背影';
      }
      if(study||joint){
        angles[2]=[.176,-.207,1.384];angles[3]=[-.491,.514,1.212];angles[4]=[-.785,.19,1.388];
        key[2]='斜下';key[3]='立肩';key[4]='通体';
      }
      const cv=document.createElement('canvas');cv.width=W*cols;cv.height=H*types.length;
      const ctx=cv.getContext('2d'),rows=[];
      ctx.fillStyle='#e5e5d9';ctx.fillRect(0,0,cv.width,cv.height);ctx.textAlign='center';ctx.font='14px sans-serif';
      for(const [col,[yaw,pa,pb]] of angles.entries()){
        const items=types.map(type=>{
          const m=new M.Mesh();
          if(type==='hero'){
            const fp={p,q:{u:0,v:0,z:0,lv:1},yaw,pitch:0,keys:new Set()};
            const pose={t:p.t,dt:0,kind:'hand',action:'hand',walk:walk?1:0,ph:.376,dur:0,el:0,moving:walk,walking:walk};
            const actor=A.make(fp,pose,null,{swimEye:.75});
            if(!actor||!A.draw(m,p,actor,false))throw Error('原形切换主角失败 '+sp);
          }else{
            const part=type==='current'?PP.PET3DM:window.olderCompanion;
            part.put(m,p,0,0,0,yaw,PP.HOME_PETS.height(p));
          }
          const bounds=[Infinity,-Infinity,Infinity,-Infinity];
          if(m.p.length<120||m.p.length%9)throw Error(type+' 缺模型 '+sp);
          for(let i=0;i<m.p.length;i+=3){
            const x=2*(m.p[i]-m.p[i+1]),y=(m.p[i]+m.p[i+1])*pa-m.p[i+2]*pb;
            if(!Number.isFinite(x+y))throw Error(type+' 三角面非有限 '+sp);
            bounds[0]=Math.min(bounds[0],x);bounds[1]=Math.max(bounds[1],x);
            bounds[2]=Math.min(bounds[2],y);bounds[3]=Math.max(bounds[3],y);
          }
          return {type,m,bounds};
        });
        const envelope=(body,hero=false)=>body.filter(n=>(n.type==='hero')===hero).map(n=>n.bounds)
          .reduce((a,b)=>a.map((v,i)=>i%2?Math.max(v,b[i]):Math.min(v,b[i])));
        for(const [row,{m,type,bounds}] of items.entries()){
          const [xl,xh,yl,yh]=envelope(items,type==='hero'),x=W*col,y=H*row;
          rows.push({type,bounds,triangles:m.p.length/9,yaw,pitch:[pa,pb]});
          const gpu=M.upload(m);
          try{
            const near=(study||joint)&&col<4,at=type==='hero';
            // 只改测试用正交相机。近处同一对照组共用包围盒，退回完整轮廓时仍可核实脚和尾。
            const zoom=joint?2.704:at?2.25:2.341;
            const dir=joint?[.149,0,.095,.129]:[.284,0,.165,.25];
            const cx=(xl+xh)*.5+(near?(xh-xl)*dir[col]*(at?.47:1):0);
            const cy=(yl+yh)*.5-(near?(yh-yl)*(joint?.096:at?.252:col===2?.22:.28):0);
            const w=W+72,h=H+49,k=Math.min(w/(xh-xl),h/(yh-yl))*(near?zoom:col===4&&!study&&!joint?.252:.884);
            const image=M.draw([gpu],{w,h,k,ox:w*.5/k-cx,oy:h*.5/k-cy,
              camC:[0,0],center:[0,0,2.5],radius:18,yaw:0,pitch:[pa,pb],sun:[.55,-.32,.8],
              sunCol:[.78,.74,.66],sky:[.65,.68,.75],gnd:[.48,.44,.42],shadow:true,msaa:true,vox:false});
            ctx.fillStyle='#f8f6f0';ctx.fillRect(x+1,y+1,W-2,H-2);ctx.drawImage(image,x,y,W,H-22);
            const text=(type==='hero'?'主角':type==='before'?'原始对照':'本次')+' · '+key[col]+' · '+sp;
            ctx.fillStyle='#42554d';ctx.fillText(text,x+W*.5,y+H-7);
            if(gl.isContextLost()||gl.getError())throw Error('WebGL '+text);
          }finally{M.release(gpu);}
        }
      }
      return {rows,coat:p.d.coat,sp,png:cv.toDataURL().split(',')[1]};
    },{name,walk,hind,study,joint,previous:!!previous});
    fs.writeFileSync(path.join(out,name.replace('/','_')+'.png'),Buffer.from(data.png,'base64'));
    delete data.png;
    shots.push(data);
    fs.writeFileSync(path.join(out,'shots.json'),JSON.stringify({walk,hind,study,joint,driver,shots},null,2));
  }
  return {walk,driver,total:shots.reduce((n,s)=>n+s.rows.length,0)};
},{viewport:{width:900,height:620},nativeGPU:process.env.DESKTOPIA_GPU==='1',setup})
  .catch(e=>{console.error(e);process.exitCode=1;});
