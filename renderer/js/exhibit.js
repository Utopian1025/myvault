// 归家陈列 · 只把实地收回的原件放进家具册。家具记录只保存代号、坐标和漆色。
(function loadExhibit(){
  'use strict';
  const P=window.PP,D=P.FURN,A=P.ARCHIVE,F=P.FORT,M=P.g3.MAT;
  const titles=['深海胡桃','月白银箔','茜色铜漆','麦芽橡木'];
  const tints=[
    ['#53372f','#855842','#264340','#366965','#c99856','#f4cd83','#2b5762'],
    ['#554941','#aa9c83','#456978','#bbe1d9','#91a2b5','#ffe9ae','#385578'],
    ['#4e3135','#8d4435','#552936','#af493a','#b37750','#f1b56a','#612133'],
    ['#70462c','#b58251','#5c5540','#859564','#b69057','#f6de9f','#31524b']
  ];
  const stamp=id=>'display_'+id;
  const number=it=>Number.isInteger(it?.tone)&&it.tone>=0&&it.tone<titles.length?it.tone:0;
  const title=it=>titles[number(it)];
  const room=e=>Object.fromEntries((Array.isArray(e.layout)?e.layout:[]).filter(v=>D.D[v?.f]?.exhibit).map(v=>[D.D[v.f].exhibit,v.room]));
  const catalog=e=>F.RELICS.filter(r=>!!e.relics?.[r.id]).map(r=>stamp(r.id));
  const bases=new Map();
  function modelHeight(r){
    if(!bases.has(r.id)){
      let bottom=0,top=0,radius=0;
      const v=P.ATELIER.model('city_'+r.id).v;
      for(let j=0;j<v.length;j+=6){
        bottom=Math.min(bottom,v[j+2]);top=Math.max(top,v[j+2]);radius=Math.max(radius,Math.hypot(v[j],v[j+1]));
      }
      const scale=Math.min(2.1,.736/(radius*1.633),3.36/((top-bottom)*4));
      bases.set(r.id,{base:4.939-bottom*4*scale,scale,top:4.939+(top-bottom)*4*scale});
    }
    return bases.get(r.id);
  }
  function build(t,r,it){
    const [dark,wood,shadow,teal,brass,gilt,velvet]=tints[number(it)];
    const turned=(z,Z,a,b,color,mat=M.metal,cap=false)=>t.cyl(0,0,z,Z,a,b,color,mat,14,cap);
    // 多段车木、包铜压边、束腰和软垫，每段上下半径相接，陈列原件坐在绿绒内圈上。
    turned(.006,.18,.95,.985,dark,M.plank);
    turned(.18,.29,.985,.962,brass);
    turned(.29,.47,.962,.858,wood,M.plank);
    turned(.47,.61,.858,.825,gilt);
    turned(.61,.81,.825,.714,dark,M.plank);
    turned(.81,1.12,.714,.666,shadow);
    turned(1.12,1.25,.666,.694,brass);
    turned(1.25,3.67,.694,.73,teal,M.plank);
    turned(3.67,3.77,.73,.744,gilt);
    turned(3.77,3.97,.744,.78,shadow);
    turned(3.97,4.14,.78,.936,wood,M.plank);
    turned(4.14,4.25,.936,.983,brass);
    turned(4.25,4.49,.983,1.015,dark,M.plank);
    turned(4.49,4.59,1.015,1.023,gilt);
    turned(4.59,4.71,1.023,.983,wood,M.plank,true);
    turned(4.710,4.785,.945,.925,brass,M.metal,true);
    turned(4.785,4.94,.788,.742,velvet,M.cloth,true);
    // 石桥和市政厅沿用的八角星。侧面嵌一圈分色树芽，转向之后也有细节。
    for(let k=0;k<8;k++){
      const a=(k+2)*Math.PI/4,c=Math.cos(a),s=Math.sin(a);
      const pt=(x,y,z)=>[y*c-x*s,y*s+x*c,z];
      // 14 段车木在 Mesh.cyl 中细分为 24 个面。沿棱分开包片，让肩部嵌在锥面上。
      const radius=z=>.694+(z-1.25)*(.73-.694)/(3.67-1.25);
      const z=2.58,h=k%2?.68:.93,wide=k%2?.115:.166;
      const wall=(x,z)=>pt(x,radius(z)-Math.abs(x)*Math.tan(Math.PI/24)-.008,z);
      const mid=pt(0,radius(z)+.045,z);
      for(const d of [-1,1]){
        const tip=wall(0,z+d*h),left=wall(-d*wide,z),right=wall(d*wide,z);
        t.tri(tip,left,mid,d>0?gilt:brass,M.metal);
        t.tri(right,tip,mid,d>0?brass:gilt,M.metal);
      }
      if(k%2===0){
        const [x,y]=pt(0,.748,z);
        t.ball(x,y,z,.069,.165,r.col,M.metal,8,4);
      }
    }
    const {base,scale,top}=modelHeight(r);
    // 黄铜拱架位于展品背面，外缘始终留在家具占地内。
    const wire=(a,b,wide,color)=>t.m.stem(t.q(a),t.q(b),wide*t.s,wide*t.s,color,M.metal,5);
    const y=-.572,rad=.761,cap=6.586;
    for(const s of [-1,1]){
      const x=s*rad;
      t.cyl(x,y,4.70,5.02,.079,.061,brass,M.metal,7);
      t.cyl(x,y,5.02,cap,.043,.032,brass,M.metal,6,false);
      t.ball(x,y,cap,.061,.172,gilt,M.metal,6,4);
    }
    const arch=a=>[rad*Math.cos(a),y,cap+Math.sin(a)*2.348];
    for(let i=0;i<14;i++)wire(arch(Math.PI*i/14),arch(Math.PI*(i+1)/14),.032,brass);
    t.ball(0,y,8.959,.091,.22,gilt,M.metal,7,5);
    // 浮石和星盘以两爪护住底边。实物和水下使用同一份 Blender 网格。
    if(['astro','shield','bell','shard','boat'].includes(r.id))for(const sign of [-1,1]){
      const h=r.id==='boat'?5.283:5.143;
      wire([sign*.258,-.109,4.857],[sign*.146,-.019,h],.034,brass);
      t.ball(sign*.146,-.019,h,.045,.089,gilt,M.metal,6,4);
    }
    if(r.id==='boat'||r.id==='astro'){
      wire([0,y,8.913],[0,-.117,top-.075],.021,brass);
      wire([0,-.117,top-.075],[0,.022,top-.075],.021,brass);
    }
    const [x0,y0]=t.p(0,.046);
    P.ATELIER.draw(t.m,'city_'+r.id,x0,y0,t.z+base*t.s,scale*t.s,t.r*Math.PI/2);
  }
  D.CATS.push(['archive','古城藏品']);
  for(const r of F.RELICS){
    const id=stamp(r.id);
    D.D[id]={id,lv:[0],name:A?.notes?.[r.id]?.[0]||r.id,cat:'archive',exhibit:r.id,act:'查看藏品和来历',use:'exhibit',
      w:1.69,d:1.69,build:(t,opts,it)=>build(new D.TM(t.m,t.u,t.v,t.r,t.z,t.s*.8),r,it)};
  }
  P.EXHIBIT={catalog,stamp,room,number,title,modelHeight,paints:titles.length};
  (window.PP.geometryModules ||= {}).exhibit=loadExhibit;
})();
