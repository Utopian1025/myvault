// 岛上真实鱼群的颜色、鳍尾姿态与拾取对照。每种实例都重放 CPU 网格并读取 WebGL。
'use strict';
const fs=require('node:fs'),path=require('node:path');
const {runPlaytest}=require('./playtest-browser.cjs');
const out=process.argv[2];
if(out)fs.mkdirSync(out,{recursive:true});
runPlaytest(async page=>{
  const rows=[];
  for(const id of ['lake','beach','sea','brook','desert','snow']){
    const {detail,image}=await page.evaluate(({id,capture})=>{
      const P=window.PP,A=P.AQUA,g=P.g3;
      if(!g.init())throw Error('no WebGL');
      const gl=g.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
      const driver=gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER);
      if(/swiftshader|basic render|warp|software/i.test(driver))throw Error(driver);
      const groups=new Map();
      for(const [i,phase] of ['day','night','dawn','dusk'].entries()){
        const t=27.53+i*4.18;
        const mesh=P.DEST.dyn(id,{t,season:'summer',phase,schoolGPU:true});
        const near=P.DEST.dyn(id,{t,season:'summer',phase,schoolGPU:true,player:{u:22.12,v:20.33,z:-1.87}});
        const far=P.DEST.dyn(id,{t,season:'summer',phase,schoolGPU:true,player:{u:23.87,v:43.61,z:1.25}});
        if(mesh.school?.length!==near.school?.length||mesh.school?.length!==far.school?.length)
          throw Error(id+' 鱼群因镜头位置突变');
        for(const [j,q] of (mesh.school||[]).entries()){
          if(q.pose.lod!==1||!q.shape||q.template!==near.school[j].template||q.template!==far.school[j].template)
            throw Error(id+' 近远网格不连续 '+q.id);
        }
        for(const q of mesh.school||[]){
          const key=q.id+'@'+(q.pose.tint||'');
          if(!groups.has(key))groups.set(key,q);
        }
      }
      const expected={sea:['reef','mackerel','snapper','puffer','mussel','shrimp','turtle','jelly'],
        beach:['reef','mackerel','snapper','puffer','mussel','shrimp'],
        lake:['minnow','medaka','yellowcat','crucian','carp','snail','crayfish','duckF','duckM'],
        brook:['darter','minnow','medaka','yellowcat','crucian','carp']};
      for(const kind of expected[id]||[])if(![...groups.values()].some(q=>q.id===kind))
        throw Error(id+' 生态缺失 '+kind);
      if(!groups.size)return {detail:{id,count:0},image:null};
      // 给竖起的背鳍和摆到侧面的尾叶留出空白，防止两种绘制路径同时裁掉了同一处细节。
      const w=449,h=323;
      const c=document.createElement('canvas');c.width=2*w;c.height=h*groups.size;
      const ctx=c.getContext('2d');
      function render(s,y,x){
        const view=g.draw([s],opts);
        ctx.fillStyle='#e7f3e5';ctx.fillRect(x,y,w,h);
        ctx.drawImage(view,x,y);
        const px=new Uint8Array(w*h*4);
        gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,px);return px;
      }
      const opts={w,h,k:72,ox:w/144,oy:h/144,center:[0,0,0],camC:[0,0],yaw:0,pitch:[.38,1.22],radius:7,
        sun:[.51,-.32,.8],sunCol:[.81,.76,.67],sky:[.69,.74,.79],gnd:[.49,.45,.42],shadow:false,msaa:true,vox:false,time:14.2};
      const detail={id,count:groups.size,creatures:[],maxFraction:0,samples:0};
      for(const [i,[k,q]] of Array.from(groups).entries()){
        const m=new g.Mesh(),cm=new g.Mesh(),pk=301+i;
        const pose={...q.pose},yaw=-.288;
        m.pk(pk);A.put(m,q.id,0,0,0,yaw,1,pose);
        cm.school=[{...q,u:0,v:0,z:0,len:1,pose,yaw,pick:pk}];
        const cpu=g.upload(m),gpu=g.upload(cm);
        try{
          const a=render(cpu,i*h,0),b=render(gpu,i*h,w);
          let n=0,count=0,best=Infinity,target,truncated=0;
          for(let j=0;j<a.length;j+=4){
            if(a[j+3]>170){
              count++;
              const x=(j>>2)%w,y=h-1-Math.floor(j/4/w),d=Math.abs(x-w/2)+Math.abs(y-h/2);
              if(x<2||y<2||x>=w-2||y>=h-2)truncated++;
              if(d<best){best=d;target=[x,y];}
            }
            let diff=0;
            for(let l=0;l<4;l++)diff=Math.max(diff,Math.abs(a[j+l]-b[j+l]));
            if(diff>3)n++;
          }
          if(truncated)throw Error(id+' '+k+' 近照超出取景框 '+truncated);
          if(!target||count<80||n/count>.013)throw Error(id+' '+k+' different '+n+'/'+count);
          const hit=g.draw([gpu],{...opts,pickAt:target});
          if(hit!==pk)throw Error(id+' '+k+' pick '+hit);
          if(gl.getError()||gl.isContextLost())throw Error('WebGL error');
          detail.creatures.push([k,n,count]);detail.maxFraction=Math.max(detail.maxFraction,n/count);detail.samples+=count;
        }finally{g.release(cpu);g.release(gpu);}
      }
      return {detail,image:capture?c.toDataURL('image/png').split(',')[1]:null};
    },{id,capture:!!out});
    rows.push(detail);
    if(out&&image)fs.writeFileSync(path.join(out,id+'.png'),Buffer.from(image,'base64'));
  }
  if(out)fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(rows,null,2));
  return rows;
},{async setup(page){await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});}})
.catch(e=>{console.error(e);process.exitCode=1;});
