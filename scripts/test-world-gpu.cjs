// 比对同一时刻 CPU/GPU 水下动物、视锥剔除前后的画面和拾取。
// 运行前设置 PLAYWRIGHT_MODULE、BROWSER_PATH，DESKTOPIA_GPU=1 可用浏览器默认图形驱动。
const {runPlaytest}=require('./playtest-browser.cjs');
async function test(page){
  return page.evaluate(async()=>{
    const g=PP.g3;
    if(!g.init())throw Error('WebGL 初始化失败');
    const gl=g.canvas().getContext('webgl2');
    const W=384,H=248,pixels=()=>{
      const arr=new Uint8Array(W*H*4);
      gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,arr);
      if(gl.getError())throw Error('GL 调用失败');
      return arr;
    };
    const diff=(a,b)=>{
      let n=0,d=0;
      for(let i=0;i<a.length;i+=4){
        const e=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]),Math.abs(a[i+3]-b[i+3]));
        if(e>2)n++;
        d=Math.max(d,e);
      }
      return {n,d};
    };
    const o={w:W,h:H,shadow:false,time:3.7,vox:false,wind:.93,msaa:false,fp:{eye:[0,0,0],pitch:0,yaw:0,fov:1.25}};
    const check=(ok,message)=>{if(!ok)throw Error(message);};
    let all=0;
    for(const id of ['koi','crab','turtle','jelly','mooneel','shrimp','shark','reef','frog','snail']){
      const m=new g.Mesh(),gpu=new g.Mesh();gpu.school=[];
      for(let i=0;i<2;i++){
        const pose={phase:1.87+i*.6,pitch:.042,wag:i?.16:0,squash:.06,lod:i};
        const a={id,template:PP.AQUA.tpl(id,i),u:2,v:i-.5,z:-.31,yaw:1.18+i*1.5,len:.89,pose,pick:21};
        gpu.school.push(a);m.pk(a.pick);
        PP.AQUA.put(m,id,a.u,a.v,a.z,a.yaw,a.len,pose);
      }
      const aa=g.upload(m),bb=g.upload(gpu);
      g.draw([aa],o);const image=pixels();
      check(image.some(c=>c),id+' CPU 空画面');
      g.draw([bb],o);const delta=diff(image,pixels());
      check(delta.n<34,id+' GPU 姿态或材质发生偏移 '+JSON.stringify(delta));
      all+=delta.n;g.release(aa);g.release(bb);
    }
    const fort=PP.FORT.build({season:'summer',snow:false,farm:[],furn:[]});
    const a=g.upload(fort), shots=[];
    for(const [x,y,z,yaw,pitch] of [[24,51,7,-1.56,-.1],[24,43,6,-1.45,-.28],[34,11,-21,1.27,-.02],[12,20,42,.62,-.64],[21,9,5,-1.25,.5]]){
      const opts={...o,fp:{eye:[x,y,z],yaw,pitch,fov:1.28},lake:[24,24,26.5,-1.2],pond:[21,0,29,8]};
      g.draw([a],{...opts,fullMesh:true,preDepth:false});const reference=pixels();
      g.draw([a],opts);const delta=diff(reference,pixels());
      check(!delta.n,'视锥剔除误删可见面 '+JSON.stringify({x,y,z,delta}));
      const ids=[];
      for(const pickAt of [[192,124],[11,30],[367,226],[83,51],[317,105]]){
        const base=g.draw([a],{...opts,pickAt,fullMesh:true}), hits=g.draw([a],{...opts,pickAt});
        check(base===hits,'剔除导致交互变化');
        let hover=g.draw([a],{...opts,pickAt,hover:true});
        for(let j=0;j<60&&hover==null;j++){
          await new Promise(r=>setTimeout(r,10));
          hover=g.readHover();
        }
        check(hover===hits,'悬停编号与同步拾取不匹配');
        ids.push(hits);
      }
      shots.push({x,y,z,delta,ids});
    }
    g.release(a);
    return {fishPixelsOverTwo:all,shots};
  });
}
if(require.main===module)runPlaytest(test,{nativeGPU:process.env.DESKTOPIA_GPU==='1',setup:p=>p.addInitScript(()=>{window.requestAnimationFrame=()=>0;})}).catch(e=>{console.error(e);process.exitCode=1;});
