// Display one component of an underwater pixel at a time. Only the isolated test
// WebGL program gets the diagnostic uniform. Run with native Edge on Windows.
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const out=path.resolve(process.argv[2]||'../Desktopia-evidence/water-passes');
const locations=(process.argv[3]||'lake,sea').split(',');
const names=['picture','normals','pigment','occlusion','albedo','glow','water','noise','silt','tint','grain','wet','lights'];
const modes=process.argv[4]?process.argv[4].split(','):names;
fs.mkdirSync(out,{recursive:true});
const views={
  lake:[21.89038,20.05526,-5.09367,-1.72855,-.083],
  sea:[9.6806,9.68946,-3.6411,-1.64784,-.083],
  beach:[25.84972,5.18315,-1.60685,-1.76389,-.083]
};
runPlaytest(async page=>{
  const patches=await page.evaluate(async()=>{
    const P=window.PP,I=P.isle,D=I.fpDebug,env=P.env.get();
    P.env.get=()=>({...env,time:{...env.time,phase:'day'},fx:{}});
    P.season=()=>'summer';
    Object.assign(P.G.save.settings,{fpKeysHide:true,fpFull:true,fpHands:false,fpMouse:false,fpDist:0,isleBg:true,fpQ:'fine',islePix:false,fpMap:false});
    if(!P.g3.init())throw Error('WebGL2');
    P.setView('isle');I.sync();I.fpStart();
    const f=I.fpState(),c=document.createElement('canvas');c.width=P.G.W;c.height=P.G.H;
    f.mx=f.my=null;f.keys.clear();f.freeMouse=false;
    const gl=P.g3.canvas().getContext('webgl2'),ctx=c.getContext('2d');
    window.shootPass=async (id,[u,v,z,yaw,pitch],mode)=>{
      if(I.dest()!==id){
        await P.HORIZON.prepare(id).ready;I.travel(id);D.rebuild();
      }
      Object.assign(f.q,{u,v,z,lv:1});
      Object.assign(f,{swim:true,under:true,pose:null,crouch:false,air:false,auto:null,vz:0,yaw,pitch,fade:0,_cam:null,camZ:null,eyeH:null,aimT:Infinity,last:performance.now()});
      window.currentPass=mode;
      ctx.clearRect(0,0,c.width,c.height);I.renderBack(ctx);I.renderFront(ctx);
      if(f._herr||gl.isContextLost()||gl.getError())throw Error('WebGL error '+f._herr?.message);
      const r=I.rect(),frame=document.createElement('canvas');
      frame.width=r.vw;frame.height=r.vh;
      frame.getContext('2d').drawImage(c,-r.vx0,-r.vy0);
      return frame.toDataURL().split(',')[1];
    };
    await P.g3.fullWorld();
    return window.patched;
  });
  assert.ok(patches,'No shader found');
  for(const id of locations)for(const mode of modes){
    assert.ok(views[id]&&names.includes(mode),id+'/'+mode);
    const png=await page.evaluate(async params=>window.shootPass(...params),[id,views[id],names.indexOf(mode)]);
    fs.writeFileSync(path.join(out,id+'-'+mode+'.png'),Buffer.from(png,'base64'));
  }
  return {locations,passes:modes.length,patches};
},{viewport:{width:812,height:534},nativeGPU:process.env.DESKTOPIA_GPU==='1',
  async setup(page){
    page.on('console',m=>{if(m.text().includes('isle3d'))console.warn(m.text().slice(0,480));});
    await page.addInitScript(()=>{
      window.requestAnimationFrame=()=>0;
      const proto=WebGL2RenderingContext.prototype;
      const use=proto.useProgram,source=proto.shaderSource,locs=new WeakMap();
      window.patched=window.currentPass=0;
      proto.shaderSource=function(shader,s){
        if(s.includes('o=vec4(lit*coverage,coverage);')&&s.includes('uPond')){
          s=s.replace('out vec4 o;', 'out vec4 o; uniform int uPass; vec3 layer=vec3(0.);')
          .replace('c=mix(c,sediment,loose*.53);',
             'if(uPass==8)layer=vec3(loose,wedge,ripple);if(uPass==9)layer=c;if(uPass==10)layer=vec3(fleck,grit,fine);c=mix(c,sediment,loose*.53);')
          .replace('vec2 q=vW.xy*1.2+vW.z*vec2(.067,-.12);','if(uPass==11)layer=c;vec2 q=vW.xy*1.2+vW.z*vec2(.067,-.12);')
          .replace('lit=c*Lw*','if(uPass==5)layer=Lw*.6;lit=c*Lw*')
          .replace('o=vec4(lit*coverage,coverage);',[
           'if(uPass==1)lit=n*.5+.5;',
           'if(uPass==2)lit=vC;',
           'if(uPass==3)lit=vec3(aoK,skyV,float(m)*.03);',
           'if(uPass==4)lit=c*.72;',
           'if(uPass==6)lit=vec3(inWater?1.:0.,float(m)*.03,indoor?1.:0.);',
           'if(uPass==7)lit=vec3(ns(vW.xy*.38),ns(vW.xy*2.1),ns(vW.xy*.54));',
           'if(uPass==5||(uPass>=8&&uPass<=11))lit=layer;',
           'if(uPass==12)lit=lamps;',
           'o=vec4(lit*coverage,coverage);'
          ].join('\n'));
          window.patched++;
        }
        return source.call(this,shader,s);
      };
      proto.useProgram=function(program){
        const result=use.call(this,program);
        if(!program)return result;
        if(!locs.has(program))locs.set(program,this.getUniformLocation(program,'uPass'));
        if(locs.get(program))this.uniform1i(locs.get(program),window.currentPass||0);
        return result;
      };
    });
  }
}).catch(e=>{console.error(e);process.exitCode=1;});
