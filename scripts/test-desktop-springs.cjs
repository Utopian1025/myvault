// 从同一套桌面绘制和投影取温泉与魔药锅，只有绘制输出被截取，玩家存档不参与。
'use strict';
const assert=require('node:assert/strict');
const {PP,G,env}=require('./test-desktop-geometry.cjs').models();
const results=[];
for(const [w,h,s,z] of [[1200,800,2,1.35],[392,520,1.25,1],[1920,1080,3,1.35]]){
  G.W=w;G.H=h;G.S=s;G.save.settings.sceneZ=z;
  for(const id of ['academy','capybara','frog']){
    G.save.settings.scene=id==='academy'?'academy':'lake';
    PP.scene.layout();
    if(id!=='academy')PP.scene.enter(id);
    const {L,g}=PP.scene.layout(),V=L.v;
    const key={academy:'steam',capybara:'poolSteam',frog:'poolRings'}[id];
    const visible=V.fx.filter(q=>['poolSteam','steam','poolRings'].includes(q.k));
    assert.equal(visible.filter(q=>q.k===key).length,1,id+' 没有独立的热气或水纹 '+JSON.stringify(visible));
    const q=visible.find(q=>q.k===key),samples=new Set();
    for(let k=0;k<72;k++){
      let circles=0,mist=0,cauldron=0;
      const ctx={globalAlpha:1,fillRect(x,y,width,height){
        assert([x,y,width,height,this.globalAlpha].every(Number.isFinite));
        assert(this.globalAlpha>=0&&this.globalAlpha<=1);
        const c=this.fillStyle;
        if(c==='#d2fff3')circles++;
        else if(c==='#effbfd')mist++;
        else if(c==='#9aeccc')cauldron++;
        else return;
        samples.add([x,y].join(','));
        const dx=(x-V.cx0)/V.p-q.at[0],dy=(y-g.y0)/V.p-q.at[1];
        assert(Math.abs(dx)<Math.max(4,5.45*V.cam.k+.54)&&dy<Math.max(4,V.cam.k*2.6+.58)&&dy>=-16*Math.max(1,V.cam.k)-.53,
          '水纹或蒸气离开本体 '+[id,dx,dy]);
      }};
      PP.DIO.anim(ctx,{...L,v:{...V,fx:[q]}},g,env,k/12);
      assert.equal(ctx.globalAlpha,1);
      assert.equal(circles,id==='academy'?0:36);
      assert.equal(mist,id==='capybara'?27:0);
      assert.equal(cauldron,id==='academy'?6:0);
    }
    assert(samples.size>15);
    results.push({w,id,key,scale:V.cam.k,cells:samples.size});
    if(id!=='academy')PP.scene.leave();
  }
}
console.log({results,frames:results.length*72});
