// 固定镜头检查。造型室用同一着色器，另用 test-b9-creature-portal 验收实地。
'use strict';
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright'),assert=require('node:assert/strict');
const [dir,filter='all',poses='turn,face,side,rest,pass',size='590']=process.argv.slice(2),width=+size;
const graphics=process.env.DESKTOPIA_GPU==='1';
if(!dir)throw Error('请指定验收目录');
fs.mkdirSync(dir,{recursive:true});
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_PATH||undefined,
    args:graphics?[]:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const data=[],errors=[];
  try {
    const tab=await browser.newPage({viewport:{width:1024,height:746}});
    await tab.addInitScript(()=>window.requestAnimationFrame=()=>0);
    tab.on('pageerror',e=>errors.push(String(e)));
    await tab.goto(pathToFileURL(path.resolve(__dirname,'animal-studio.html')).href);
    const species=await tab.evaluate(()=>Object.keys(PP.PET3DM.SP));
    for(const id of filter==='all'?species:filter.split(',')){
      const {record,images}=await tab.evaluate(({id,width,poses})=>{
        const [kind,variant]=id.split('.');
        who.value=kind;select();
        if(variant){color.value=variant;dress();}
        const h=Math.round(width*.84),w=width;
        const drawings={turn:[0,'idle',0],face:[45,'idle',.6],side:[-45,'idle',.108],rest:[14,'sleep',.28],
          pass:[-24,'walk',.823],behind:[222,'idle',.14],squat:[12,'sit',.8],watch:[24,'idle',1.173]};
        const images={},record={id,variant:color.value,views:{}};
        for(const key of poses.split(',')){
          const [degrees,anim,time]=drawings[key];
          Object.assign(pet,{anim,t:time,watch:key==='watch'});
          const m=model(degrees*Math.PI/180);
          const measure=m.feet?.[0];
          const tris=m.p.length/9;
          let zmin=Infinity,zmax=-Infinity;
          for(let i=2;i<m.p.length;i+=3){zmin=Math.min(zmin,m.p[i]);zmax=Math.max(zmax,m.p[i]);}
          if(!Number.isFinite(zmax+zmin)||tris<500||zmin<-.012)throw Error('bad mesh '+id+' '+key+' '+[tris,zmin,zmax]);
          const scale=Math.min(w/(radius*6.15),h/(1.37*height+1.07*radius));
          m.cyl(0,0,-.136,-.021,radius*1.23,radius*1.23,'#c9b998',g.MAT.flat,64);
          const obj=g.upload(m);
          try {
            const cv=g.draw([obj],{w,h,k:scale,ox:w*.5/scale,oy:h*.5/scale+height*.61,camC:[0,0],center:[0,0,2],radius:18,
              yaw:0,pitch:[.32,1.34],sun:[.55,-.32,.8],sunCol:[.78,.74,.66],sky:[.65,.68,.75],gnd:[.48,.44,.42],shadow:false,msaa:true,vox:false});
            const thumb=document.createElement('canvas');thumb.width=w;thumb.height=h;
            const c=thumb.getContext('2d');c.fillStyle='#d6ddd4';c.fillRect(0,0,w,h);c.drawImage(cv,0,0);
            images[key]=thumb.toDataURL().split(',')[1];
            record.views[key]={tris,zmin,zmax,contacts:measure?.[6]?.length||0};
          }finally{g.release(obj);}
        }
        return {record,images};
      },{id,width,poses});
      for(const [k,buf] of Object.entries(images))fs.writeFileSync(path.join(dir,id+'-'+k+'.png'),Buffer.from(buf,'base64'));
      data.push(record);fs.writeFileSync(path.join(dir,'evidence.json'),JSON.stringify({errors,data},null,2));
      console.log(id,record.views[poses.split(',')[0]].tris);
    }
    assert.deepEqual(errors,[]);console.log('ok',data.length,poses);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
