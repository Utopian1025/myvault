// 通过宠物真实入口检查水族伙伴的接地、摆动与收身。脚本在独立 VM 中运行。
// node scripts/test-aqua-steps.cjs [历史 aqua3d.js 对照文件]
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict');
const file=process.argv[2];
const win=vm.createContext({console,performance,Math});
win.window=win;
for(const name of ['core','sprites','data','beasts','isle3d','pet','fishdex','aqua3d','pets3dm']){
  if(name==='pet')win.PP.G={isle:true,W:1000,pets:[],ground:700};
  const source=name==='aqua3d'&&file?file:path.join(__dirname,'../renderer/js/'+name+'.js');
  vm.runInContext(fs.readFileSync(source,'utf8'),win,{filename:source});
}
const {PP}=win;
const species=Object.keys(PP.PET3DM.SP).filter(k=>PP.PET3DM.SP[k].aqua);
const report={baseline:!!file,height:5,frames:0,vertices:0,worst:0,blinkChecks:0,bytes:{awake:0,rest:0,eyes:0},coats:[]};
const round=n=>Number(n.toFixed(6));
const frames=48;
for(const id of species)for(const coat of [...PP.SPECIES[id].coats,'shiny']){
  const pet=PP.Pet.create(id,coat,'步态检查',{shiny:coat==='shiny'});
  const key=id+'.'+coat,stats={key,states:{}};
  if(!file){
    // 在眼睑闭合最深处对照两个眼球的颜色，避免高光仍悬在眼皮外或只眨一只眼。
    const active=PP.AQUA.tpl(id,1,coat,false,true),nap=PP.AQUA.tpl(id,1,coat,true,true);
    const bytes=t=>[t.P,t.N,t.C,t.M,t.src,t.index,t.joints].reduce((s,a)=>s+(a?.byteLength||0),0);
    report.bytes.awake+=bytes(active);report.bytes.rest+=bytes(nap);
    assert.equal(active.lids.length,2,key+' 眼部缺失');
    const sample=new PP.g3.Mesh();
    pet.anim='idle';
    pet.t=1.67-(id.charCodeAt(0)*.19+coat.length*.38)%1.18;
    PP.PET3DM.put(sample,pet,0,0,0,.48,report.height);
    for(const eye of active.lids){
      report.bytes.eyes+=eye.data.byteLength;
      let altered=0;
      for(let j=eye.start;j<eye.end;j++)for(let k=0;k<3;k++){
        const c=sample.c[j*3+k];
        assert(Math.abs(c-eye.data[(j-eye.start)*9+6+k])<.00001,key+' 眼睑未闭合');
        altered+=Math.abs(c-active.C[j*3+k]);
      }
      assert(altered>12,key+' 眼睛颜色无变化');
      report.blinkChecks++;
    }
  }
  for(const anim of ['idle','walk','run','sleep']){
    const active=anim==='walk'||anim==='run';
    const stride=active?7:anim==='sleep'?1:3;
    let lowest=Infinity,highest=-Infinity,clearance=0,delta=0;
    let prev=null;
    for(let j=0;j<=frames;j++){
      pet.anim=anim;pet.t=2*Math.PI*j/(frames*stride);
      const mesh=new PP.g3.Mesh();
      PP.PET3DM.put(mesh,pet,0,0,0,.48,report.height);
      const p=mesh.p;
      assert(p.length&&p.length===mesh.n.length,key+' 网格为空');
      if(prev)assert.equal(prev.length,p.length,key+' 动作期间网格发生突变');
      let contact=Infinity;
      for(let i=0;i<p.length;i+=3){
        const z=p[i+2];
        contact=Math.min(contact,z);highest=Math.max(highest,z);
        if(prev){
          const dx=p[i]-prev[i],dy=p[i+1]-prev[i+1],dz=z-prev[i+2];
          delta=Math.max(delta,dx*dx+dy*dy+dz*dz);
        }
      }
      if(!file){
        assert(contact>-.00001,key+' 陷地 '+contact);
        if(id!=='shark'&&!(active&&id==='frog'))assert(contact<.01,key+' 悬空 '+contact);
      }
      lowest=Math.min(lowest,contact);clearance=Math.max(clearance,contact);
      prev=p;report.frames++;report.vertices+=p.length/3;
    }
    assert(Number.isFinite(delta)&&Number.isFinite(highest)&&highest<6,key+' 数值异常');
    if(!file){
      assert(delta<.065,key+' 单步位移过大 '+Math.sqrt(delta));
      assert(delta>1e-9,key+' 缺少动作 '+anim);
      if(active&&id==='frog')assert(clearance>.08,key+' 跳跃离地不足');
      if(id==='shark')assert(lowest>.12,key+' 鲨鱼需浮游');
    }
    stats.states[anim]={lowest:round(lowest),highest:round(highest),clearance:round(clearance),delta:round(Math.sqrt(delta))};
    report.worst=Math.min(report.worst,round(lowest));
  }
  report.coats.push(stats);
}
console.log(JSON.stringify(report,null,2));
