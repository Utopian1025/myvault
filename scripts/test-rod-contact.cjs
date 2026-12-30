// node scripts/test-rod-contact.cjs OUT [cat,fox|all] [间隔数]
// 使用正式起竿、啄饵与收线时钟。逐面测试衣袖、掌、指与两件实物，不能用握点或理想圆柱代替。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {P,make,pet,pair,draw}=require('./inspect-traveler.cjs')();
const {crossing,gearCrossing}=require('./vessel-crossings.cjs');
const [out,spec='cat,chick,monkey,polarbear',n='18']=process.argv.slice(2);
const loops=Number(n),who=spec==='all'?Object.keys(P.SPECIES):spec.split(',');
assert(Number.isInteger(loops)&&loops>=4&&out);
fs.mkdirSync(out,{recursive:true});
const report={spec:who,loops,frames:0,pairs:0,props:0,faces:0,hitFrames:0,rotorChecks:0,cuts:{},samples:[],parts:{}};
for(const id of who){
  assert(P.SPECIES[id],'物种不存在 '+id);
  const p=pet(id),fp={p};
  for(const [ph,start,dur] of [['wait',0,.866],['nibble',.899,.538],['bite',1.46,.597],['reel',2.082,Math.PI*2/12.5],['retract',2.609,.4239]]){
    for(let j=0;j<=loops;j++){
      const t=start+dur*j/loops;
      // reel 另验完整一周的轮盘扫过范围。玩家按键后清除 fish，
      // 正式控制器用同一人物相机保留 424 毫秒收线动作，一直检查到竿消失。
      fp.fish=ph==='retract'?null:{ph,t0:0};
      const a=make(fp,{t,kind:fp.fish?'rod':'hand'});
      if(!fp.fish)assert.equal(a.intent.winding,true,'收线途中丢竿');
      const twin=j===0||j===loops||j===Math.floor(loops/2);
      if(twin){pair(a,false);report.pairs++;}else draw(a,false,false);
      const meshes={body:a.frame.mesh,head:a.frame.face.headMesh,tail:a.frame.face.tailMesh};
      assert.deepEqual(Array.from(a.objects,o=>o.key),['rod','handle']);
      const [pole,disk]=a.objects;
      const rub=gearCrossing(disk,pole);
      assert.equal(rub.count,0,'转盘穿过竿或线槽 '+[id,ph,j,rub.where]);
      report.rotorChecks++;
      let hit=false;
      for(const tool of a.objects){
        assert(tool.shape.I.length&&tool.shape.P.length);
        report.props++;report.faces+=tool.shape.I.length/3;
        for(const [region,mesh] of Object.entries(meshes))if(mesh){
          const cuts=crossing(mesh,tool,false,false,true);
          for(const [part,r] of Object.entries(cuts)){
            const label=tool.key+'/'+region+'/'+part;
            report.cuts[label]=(report.cuts[label]||0)+r.count;
            report.parts[part]=(report.parts[part]||0)+1;
            if(report.samples.length<15)report.samples.push({id,ph,j,t,label,...r});
            hit=true;
          }
        }
      }
      report.frames++;if(hit)report.hitFrames++;
    }
  }
  assert.equal(make(fp,{t:3.034}).objects.some(x=>x.key==='rod'||x.key==='handle'),false,'收竿后仍有残影');
}
console.log(JSON.stringify({...report,spec:who.length,samples:report.samples.slice(0,2)}));
fs.writeFileSync(path.join(out,'rod.json'),JSON.stringify(report));
assert.equal(report.frames,who.length*5*(loops+1));
assert.equal(report.hitFrames,0,'握竿时身体或服装穿过竿体、导环、卷线器或摇柄');
