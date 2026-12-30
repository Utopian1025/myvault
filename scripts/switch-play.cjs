// 真实准星命中后用玩家按键。站位来自 test-switch-paths.cjs，不能直接切换存档里的灯值。
// node scripts/test-hearth-play.cjs OUT 866 624 --fine --switches=DIR/views.json [--rooms=hall,hut0]
'use strict';
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
module.exports=async(page,out,file)=>{
  const walk=process.argv.includes('--walk-in');
  const rooms=process.argv.find(x=>x.startsWith('--rooms='))?.slice(8).split(',');
  const cases=JSON.parse(fs.readFileSync(file,'utf8')).cases.filter(r=>r.kind==='switch'&&(!rooms||rooms.includes(r.id)));
  assert.equal(cases.length,rooms?.length||26);
  const result=[],issues=[];
  const snap=async(id,op,item={})=>{
    const r=await page.evaluate(({op,item,id})=>{
      const {D,f,check,copy,paint,tick}=window.hk,F=PP.FORT,r=F.RM[id],i=F.ROOMS.indexOf(r),pk=i+F.SW_PK;
      const hot=()=>D.hotFromId(pk);
      if(op==='aim'){
        const {best,pos}=item;
        const [u,v,z]=item.walk?item.walk.stop:best,[x,y,h]=pos;
        check(!D.blocked(u,v,z),'站点阻挡');
        const w=F.switches()[i],a=w.round?[w.u,w.v]:F.toW(w.fr,w.ax==='v'?w.s:w.at,w.ax==='v'?w.at:w.s);
        check(Math.hypot(x-a[0],y-a[1])<.001,'站位已更新');
        const depth=(w.round?.051:.067)+.079;
        const tx=x+depth*Math.cos(item.angle),ty=y+depth*Math.sin(item.angle);
        f.keys.clear();
        if(item.walk)check(Math.hypot(f.q.u-u,f.q.v-v,f.q.z-z)<.01,'实走后被重置');
        else Object.assign(f.q,{u,v,z,lv:r.lv});
        Object.assign(f,{camZ:z,eyeH:6.55,yaw:Math.atan2(y-v,x-u),pitch:Math.atan2(h+4.34-z-6.55,2.45*Math.hypot(x-u,y-v)),
          _cam:null,_hero:null,safe:{...f.q},okUV:[u,v,z],vz:0,air:false,auto:null,aim:null,swim:false,under:false,crouch:false});
        tick(.473);paint();
        check(Math.abs(f.q.z-z)<.095,'站位移动到家具或更高的台阶');
        for(let j=0;j<5;j++){
          const eye=D.cam().eye,X=tx-eye[0],Y=ty-eye[1];
          f.yaw=Math.atan2(Y,X);
          f.pitch=Math.atan2(h+4.356+[0,0,0,-.049,.049][j]-eye[2],Math.hypot(X,Y)*2.45);
          f._cam=null;paint();
          if(j>=2&&D.hot()?.i===i&&D.hot()?.k==='switch')break;
        }
      }
      tick(op==='aim'?.188:.557);paint();
      const pick=D.hot(),expected=hot(),err=pick?D.fpRange(pick):null;
      return {png:copy(),on:expected.label.includes('关灯'),id,op,text:pick?.label,error:err,
        valid:pick?.k==='switch'&&pick.i===i&&!pick.bedside&&!err,
        origin:[f.q.u,f.q.v,f.q.z],eye:D.cam().eye};
    },{op,item,id});
    if(r.png)fs.writeFileSync(path.join(out,id+'-'+op+'.png'),Buffer.from(r.png,'base64'));
    delete r.png;
    return r;
  };
  for(const item of cases){
    const row={id:item.id};
    try{
      if(walk&&item.id.startsWith('hut')){
        const {crossSill}=require('./test-nook-steps.cjs');
        row.walk=await page.evaluate(crossSill,{id:item.id});
        if(row.walk.issue)throw Error(row.walk.issue);
      }
      row.before=await snap(item.id,'aim',{...item,walk:row.walk});
      if(!row.before.valid)throw Error('准星未碰到拨片');
      await page.keyboard.press('e');
      row.after=await snap(item.id,'lit');
      if(row.before.on===row.after.on||!row.after.valid)throw Error('未改变状态或焦点丢失');
      await page.keyboard.press('e');
      row.back=await snap(item.id,'back');
      if(row.before.on!==row.back.on||!row.back.valid)throw Error('未复原');
    }catch(e){
      row.error=String(e).slice(0,380);issues.push(item.id);
    }
    result.push(row);
    console.log(item.id,row.error||'ok',row.before?.text||'-',row.before?.error||'');
    fs.writeFileSync(path.join(out,'keys.json'),JSON.stringify({issues,result},null,2));
  }
  assert.deepEqual(issues,[],'存在开关实操问题');
  return {rooms:result.length,presses:2*result.length};
};
