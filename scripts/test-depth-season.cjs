// 同一存档、同一时刻、相同 UV 的材质对照片。季相不得染墙、矿物、菌盖和常绿叶。
// node scripts/test-depth-season.cjs PATH
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const dir=process.argv[2];
fs.mkdirSync(dir,{recursive:true});
async function run(){
  const P=window.PP,G=P.g3,D=P.DEPTH_LAND;
  const side=145,w=side*4,h=w,settings=P.G.save.settings,freeze=settings.seasonFix;
  if(!G.init())throw Error('WebGL');
  G.warmDepth();
  const gl=G.canvas().getContext('webgl2'),up=[-1,0,0],c=[.547,.579,.314],out={};
  const names=['bark','plank','flat','rock','metal','pcrys','plaster','stone','soil','cloth','pbrick','leaf','elm','linden','fir','ground'];
  try{
    for(const [id,z,lit] of [['opening',-117,true],['shelter',-117,false],['canopy',-226,true],['deep',-785,true]]){
      const m=new G.Mesh(),eye=[0,0,z],fp={eye,yaw:0,pitch:0,fov:Math.PI/2};
      for(let i=0;i<16;i++){
        const corners=[],row=i>>2,j=i%4;
        for(let a=0;a<2;a++)for(let b=0;b<2;b++){
          // 0,1 是榆树、椴树，3 行第3列是松，4 行是草。相同的平面、底色与受光。
          const u=2+(i===14?2:1)*63+62*a,v=1+252*b;
          const code=[0,65536,3*65536,4194304][i-12];
          corners.push({p:[2,j+a-2,z+(2-row-b)*D.K],uv:i===15?8388608+33+30*a+(1+125*b)*128:i>=12?4194304+code+u+v*256:0});
        }
        for(const ids of [[0,1,3],[3,2,0]]){
          m.triN(...ids.map(n=>corners[n].p),up,up,up,c,c,c,G.MAT[i<12?names[i]:'leaf']);
          m.w.splice(m.w.length-3,3,...ids.map(n=>corners[n].uv));
        }
      }
      const batch=G.upload(m),report=out[id]={};
      let base;
      for(const phase of ['summer','spring','autumn','winter','repeat']){
        const tag=phase==='repeat'?'summer':phase;
        settings.seasonFix=tag;
        const opt={fp,w,h,k:1,ox:0,oy:0,day:.91,time:21.613,msaa:false,vox:false,fullMesh:true,preDepth:false};
        P.DEPTH_LIGHT.apply(opt,{index:0,eyes:lit?[[2,0,25,25]]:[]},{u:0,v:0,z:z-5},{wind:0});
        opt.wind=0;
        const frame=G.draw([batch],opt),px=new Uint8Array(w*h*4);
        gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,px);
        if(gl.getError()||P.season()!==tag)throw Error('读取季相 '+tag);
        if(!base)base=px;
        const card=report[phase]={};
        for(const [j,name] of names.entries()){
          let n=0,area=0,max=0;
          for(let v=3;v<side-3;v++)for(let u=3;u<side-3;u++){
            const i=((h-1-v-(j>>2)*side)*w+u+(j%4)*side)*4;
            const d=Math.max(Math.abs(base[i]-px[i]),Math.abs(base[i+1]-px[i+1]),Math.abs(base[i+2]-px[i+2]));
            if(d)n++;
            area+=d;max=Math.max(max,d);
          }
          card[name]={n,max,area};
        }
        if(id==='opening'&&phase!=='repeat')await save(phase,frame.toDataURL('image/png').split(',')[1]);
      }
      G.release(batch);
    }
  }finally{settings.seasonFix=freeze;}
  return out;
}
runPlaytest(async page=>{
  await page.exposeFunction('save',(name,data)=>fs.writeFileSync(path.join(dir,name+'.png'),Buffer.from(data,'base64')));
  const out=await page.evaluate(run);
  fs.writeFileSync(path.join(dir,'season.json'),JSON.stringify(out,null,2));
  const deciduous=['elm','linden','ground'];
  for(const [id,bank] of Object.entries(out))for(const [p,phase] of Object.entries(bank))for(const [name,v] of Object.entries(phase)){
    if(id==='deep'||p==='repeat'||p==='summer'||!deciduous.includes(name))assert.equal(v.max,0,'误染 '+[id,p,name].join('/'));
    else if(id==='opening')assert(v.n>50,'缺少变化 '+[id,p,name].join('/'));
  }
  for(const name of deciduous){
    const area=k=>out[k].autumn[name].area;
    assert(area('opening')>area('shelter')&&area('opening')>area('canopy'),'井口未衰减 '+name);
    console.log(name,...Object.keys(out).map(k=>k+' '+area(k)));
  }
},{viewport:{width:580,height:580},setup:p=>p.addInitScript(()=>{window.requestAnimationFrame=()=>0;})}).catch(e=>{console.error(e);process.exitCode=1;});
