// node scripts/test-angling.cjs OUT lake --float --sky --reticle --canopy
// 只在独立页面里对照树梢遮挡。每个机位固定同一时刻并交叉开关画漂和收叶，量出真正投到画布上的颜色变化。
// 同机位先重复一帧排除噪声，实际展示额外保存整帧。最后通过键盘后退，不改玩家坐标。
'use strict';
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
module.exports=async(page,out,site,cast)=>{
  const rows=[];
  const save=()=>fs.writeFileSync(path.join(out,'cover.json'),JSON.stringify(rows,null,2)+'\n');
  await page.evaluate(({q,yaw,pitch})=>{
    const {P,f,set}=ang;
    P.G.save.settings.worldHigh=false;
    f.camD=P.G.save.settings.fpDist=0;
    f.orbit=null;set(q,yaw,pitch);
  },site);
  await cast('l');
  for(const [label,dist,light,back] of [['eyes',0,'day'],['shoulder',5,'day'],['night',14,'night'],['step',5,'day',true]]){
    if(back)await page.keyboard.down('s');
    const trace=await page.evaluate(async({label,dist,light,back})=>{
      const {P,f,I,D,paint,photo}=ang,s=P.G.save.settings;
      const ctx=document.querySelector('#stage').getContext('2d',{willReadFrequently:true}),aqu=P.AQUA;
      const old=Object.getOwnPropertyDescriptor(performance,'now'),now=performance.now(),day=P.env.get;
      const draw=aqu.bobber,render=P.g3.draw;
      const site=f.fish,record={label,dist,light},from=[f.q.u,f.q.v];
      let leaves=true,marker=true,stamp=now;
      const views=[];
      try{
        Object.defineProperty(performance,'now',{value:()=>stamp,configurable:true});
        P.env.get=()=>({...day(),time:{...day().time,phase:light},fx:{wind:.29}});
        s.fpDist=f.camD=dist;f.orbit=null;
        for(let i=0;i<(back?9:3);i++){stamp+=1000/60;D.tick(1/60);}
        if(!site||f.fish!==site||site.closed)throw Error('后退或换镜导致意外收竿');
        record.move=Math.hypot(f.q.u-from[0],f.q.v-from[1]);
        aqu.bobber=function(...args){if(marker)return draw.apply(this,args);};
        P.g3.draw=function(parts,o){
          if(o?.fp?.rodCover){
            const c=o.fp;
            views.push([c.yaw,c.pitch,...c.eye,...c.rodCover.tip,c.rodCover.strength]);
            if(!leaves)o={...o,fp:{...c,rodCover:null}};
          }
          return render.call(this,parts,o);
        };
        // 对照帧同样先走正式的手、竿和鱼线。测量时才暂时略去浮漂或叶柄退让。
        paint();paint();
        // 同一时间再次绘制时，平滑器仍会让肩臂往目标走。用游戏已有的相机收敛到稳定机位，
        // 不写入眼位或肩臂参数。记录之后的真实绘制才能作逐像素差分。
        let prior=null,steady=0;
        for(let i=0;i<160&&steady<5;i++){
          f._cam=f._camT=null;
          const c=D.cam(),frame=[...c.eye,c.yaw,c.pitch];
          if(prior&&frame.every((x,j)=>Math.abs(x-prior[j])<1e-8))steady++;
          else steady=0;
          prior=frame;
        }
        record.settling=views.splice(0);
        const {eye,yaw,pitch,fov}=f._cam,w=I.rect(),k=2.83/1.155;
        const u=site.u-eye[0],v=site.v-eye[1],z=(site.z+.331-eye[2])/k;
        const x=v*Math.cos(yaw)-u*Math.sin(yaw),fw=u*Math.cos(yaw)+v*Math.sin(yaw);
        const h=z*Math.cos(pitch)-fw*Math.sin(pitch),d=fw*Math.cos(pitch)+z*Math.sin(pitch);
        const scale=.5*w.vh/(d*Math.tan(.5*fov));
        const cx=Math.round(w.vx0+.5*w.vw+x*scale),cy=Math.round(w.vy0+.5*w.vh-h*scale);
        const r=Math.max(6,Math.ceil(.134*scale));
        record.rect=[cx,cy,r];
        if(d<=0||cx-r<0||cx+r>ctx.canvas.width||cy-r<0||cy+r>ctx.canvas.height)throw Error('浮漂离开视锥');
        const snap=(open,signal)=>{
          leaves=open;marker=signal;paint();
          return ctx.getImageData(cx-r,cy-r,2*r,2*r).data;
        };
        const delta=(a,b)=>{
          let sum=0,n=0;
          for(let i=0;i<a.length;i+=4){
            const diff=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]);
            sum+=diff;if(diff>=48)n++;
          }
          return {n,sum};
        };
        // 一次完整绘制中可能有深度、镜面和主视图多个提交。先重拍两次同位正常画面，
        // 观察之后所有提交的眼位，不能假设绘制次数等于提交次数。
        snap(true,true);snap(true,true);
        const closed0=snap(false,false),closed1=snap(false,true);
        record.before=delta(closed0,closed1);
        await photo('branches-'+label+'-before');
        const open0=snap(true,false),open1=snap(true,true);
        record.after=delta(open0,open1);
        record.noise=delta(open1,snap(true,true));
        await photo('branches-'+label+'-after');
        record.cam=views.at(-1);record.frames=views.length;record.steady=steady;
        const tip=P.EQUIPMENT.world(f._hero.frame,f._hero.tip);
        record.tipGap=Math.hypot(...tip.map((x,i)=>x-record.cam[5+i]));
        record.drift=Math.max(...views.flatMap(a=>a.map((x,i)=>Math.abs(x-record.cam[i]))));
        if(record.drift>1e-6)record.shifts=views;
        record.stale=f.fish!==site;
        return record;
      }finally{
        aqu.bobber=draw;P.g3.draw=render;P.env.get=day;
        if(old)Object.defineProperty(performance,'now',old);else delete performance.now;
      }
    },{label,dist,light,back});
    if(back)await page.keyboard.up('s');
    rows.push(trace);save();
  }
  await page.keyboard.press('l');await page.waitForTimeout(532);
  await page.evaluate(()=>{
    const {P,f,paint}=ang;
    f.camD=P.G.save.settings.fpDist=0;f.orbit=null;paint();
    if(f.fish||f._cam?.rodCover||f._rodCover)throw Error('收线未归位');
  });
  verify(rows);
};
// 真实机位开关必须带来可见的差额。只测有没有漂，会放过整组树冠避让不生效的情况。
function verify(rows){
  assert.deepEqual(rows.map(q=>q.label),['eyes','shoulder','night','step']);
  assert(rows.some(q=>q.after.n>q.before.n+12&&q.after.sum>1.35*q.before.sum),'未测到软枝在挡漂时让开');
  for(const q of rows){
    assert(!q.stale&&q.frames>=7&&q.cam.at(-1)>.99&&q.tipGap<.000001&&q.drift<.00001,JSON.stringify(q));
    assert(q.after.n>4&&q.after.sum>5*(q.noise.sum+1),JSON.stringify(q));
  }
  assert(rows.at(-1).move>.08,'后退无位移');
}
module.exports.verify=verify;
