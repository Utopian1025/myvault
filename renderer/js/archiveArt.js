// 档案页的拓印。和水下实物共用遗物 id，缩略印鉴、拾取卡与大图按同一套线稿绘制。
(function(){
  'use strict';
  const P=window.PP,stamps=new Map();
  const TAU=2*Math.PI;
  function plate(id){
    if(stamps.has(id))return stamps.get(id);
    const c=document.createElement('canvas');c.width=c.height=420;
    const g=c.getContext('2d');
    g.scale(3.5,3.5);g.translate(60,60);
    g.lineCap=g.lineJoin='round';
    function paint(p,b,l='#493b35',w=1.34){
      if(typeof p==='string')p=new Path2D(p);
      if(b){g.fillStyle=b;g.fill(p,'evenodd');}
      if(l){g.strokeStyle=l;g.lineWidth=w;g.stroke(p);}
    }
    function dot(x,y,r,a,b,l,w){
      const p=new Path2D();p.ellipse(x,y,r,a,0,0,TAU);paint(p,b,l,w);
    }
    function gradient(x,y,u,v,colors){
      const b=g.createLinearGradient(x,y,u,v);
      colors.forEach((c,i)=>b.addColorStop(i/(colors.length-1),c));return b;
    }
    function repeat(n,draw){
      g.save();
      for(let i=0;i<n;i++){draw(i);g.rotate(TAU/n);}
      g.restore();
    }
    function star(x,y,r,c){
      g.save();g.translate(x,y);g.scale(r/10,r/10);
      paint('M0 -11 Q1 -1 8 0 Q1 1 0 11 Q-1 1 -8 0 Q-1 -1 0 -11',c,null);g.restore();
    }
    const brass=gradient(-28,12,29,-6,['#765041','#d7944d','#ffe39c','#c48a45','#824631','#e7b474']);
    const sun=gradient(-9,0,11,0,['#975f38','#f6c576','#ffedb2','#d58240','#f2bf6d']);
    const copper=gradient(-22,32,17,-33,['#633d35','#ae6347','#e3a064','#fac275','#ffd68e']);
    const silver=gradient(-13,1,10,-2,['#77898e','#b8dadc','#f8fff8','#a0b0c6','#74898e']);
    const lacquer=gradient(-18,-28,13,38,['#d55d3f','#ac3531','#682f39']);
    const jade=gradient(-18,-23,12,25,['#a5feea','#26b69d','#287773','#144349']);
    const gilt='#ffe4a5',cream='#fff6cd',patina='#347c77',blue='#163841',root='#512f28';
    const ray=g.createRadialGradient(-6,-13,5,0,0,55);
    ray.addColorStop(0,'#f9de9438');ray.addColorStop(1,'#ffcc6f00');
    dot(0,0,56,56,ray,null);
    g.save();
    if(id==='candle'){
      g.rotate(-.094);
      dot(0,34,31,8,silver);
      dot(0,32,29,7,brass);
      paint('M-27 31 Q-16 28 -13 23 L-9 22 Q-4 16 -5 1 L5 1 Q4 16 9 22 L13 23 Q16 28 27 31 Q0 40 -27 31Z',silver);
      paint('M-19 29 Q0 35 19 29 M-5 4 L-5 15',null,cream,1.35);
      dot(0,22,11.5,3.4,sun);
      dot(0,4,8,3.7,sun);
      paint('M-18 -7 Q-12 4 0 4 Q12 4 18 -7 L18 -10 L-18 -10Z',silver);
      dot(0,-10,19,5,brass);dot(0,-10,14,3.3,root,null);
      paint('M-8 -28 C-3 -30 5 -29 8 -27 L8 -10 Q0 -5 -8 -10Z',gradient(-9,0,9,0,['#f0c984','#fff5cc','#c68b66']));
      paint('M-8 -28 Q-3 -25 5 -28 Q10 -31 8 -18 Q6 -15 5 -19 L4 -23 Q1 -20 0 -24 Q-2 -26 -4 -21 Q-6 -13 -8 -18Z','#fff0c3','#9f734c',.81);
      paint('M0 -27 Q2 -30 -1 -34',null,root,1.5);
      const fire=g.createRadialGradient(-1,-36,0,-1,-36,19);
      fire.addColorStop(0,'#ffeba3');fire.addColorStop(.34,'#ffb03599');fire.addColorStop(1,'#ffce4600');
      dot(-1,-36,19,19,fire,null);
      paint('M-1 -31 C-12 -34 -1 -43 -3 -51 Q11 -35 -1 -31Z','#ffae43','#ffda72',1);
      paint('M-1 -32 Q-5 -35 0 -41 Q4 -35 -1 -32Z',cream,null);
      star(-13,30,5,'#fffcef');star(14,-6,3,cream);
    }else if(id==='seal'){
      g.rotate(.28);
      paint('M-27 17 L-4 6 L27 12 L27 32 L2 41 L-27 34Z',copper);
      paint('M-27 17 L-5 7 L27 12 L2 24Z',brass);
      paint('M2 24 L27 12 L27 31 L2 41Z','#995435');
      paint('M-24 23 L-2 29 L-2 36 L-24 30Z M6 28 L23 21 L23 26 L6 34Z',patina,root,.89);
      for(let i=0;i<4;i++)dot(-21+i*5,27+i*1.3,1.4,1.4,gilt,null);
      dot(0,13,19,5,sun);
      paint('M-15 11 C-3 2 -8 -10 -12 -17 L12 -17 Q3 0 15 11 Q0 17 -15 11Z',jade);
      dot(0,-14,13,3.8,sun);
      paint('M-11 -13 C-31 -24 -17 -45 1 -43 Q23 -43 20 -26 Q20 -17 10 -13Z',brass);
      dot(1,-29,13,12,jade,gilt);
      paint('M0 -39 L8 -28 H4 L10 -23 H2 V-20 H-2 V-23 H-10 L-4 -28 H-8Z',gilt,null);
      dot(0,-14,10,1.8,gilt,null);star(-11,-34,5,cream);
    }else if(id==='shield'){
      g.rotate(-.19);
      paint('M0 -44 L15 -37 L38 -32 L34 5 Q32 29 0 46 Q-32 29 -34 5 L-38 -32 L-15 -37Z',brass,root,2);
      paint('M0 -37 Q14 -30 31 -28 L28 3 Q28 24 0 39 Q-28 24 -28 3 L-31 -28 Q-14 -30 0 -37Z',lacquer);
      paint('M0 -32 L26 -25 L23 4 Q22 23 0 33 L-23 4 L-26 -25Z',null,'#ffba6d',1);
      paint('M0 -27 L7 -11 L17 -5 L8 2 L0 22 L-8 2 L-17 -5 L-7 -11Z',sun,root,.9);
      paint('M0 -19 L8 -4 L0 13 L-8 -4Z',jade,gilt,1.4);
      paint('M0 -17 L1 -5 L-7 -4Z',cream,null);
      for(const x of [-1,1]){g.save();g.scale(x,1);
        paint('M9 17 Q19 12 20 3 Q14 -3 21 -10 M18 9 Q14 8 13 5 M15 13 Q19 14 22 11',null,gilt,1.4);
        for(const [u,v] of [[19,-31],[34,-28],[30,-2],[24,19],[12,33]])dot(u,v,1.7,1.7,gilt,root,.49);
        g.restore();
      }
      star(-27,-26,5,cream);
    }else if(id==='jar'){
      g.rotate(.082);
      const clay=gradient(-31,2,29,-5,['#783e2a','#c97841','#ffc170','#dd8b4b','#a85333']);
      paint('M-16 -25 C-17 -16 -37 -11 -31 12 Q-29 26 -19 34 L-18 40 Q0 45 18 40 L19 34 Q33 19 31 2 Q29 -12 17 -19 L16 -25Z',clay);
      dot(0,37,19,3.7,copper);
      paint('M-30 0 Q0 10 30 0 L32 11 Q0 24 -31 11Z',jade);
      paint('M-26 6 L-19 12 L-12 8 L-8 14 M26 6 L19 12 L12 8 L8 14',null,gilt,1.35);
      dot(0,9,10,11,brass);dot(0,9,7.4,8,patina,gilt,1);
      paint('M-5 9 Q-1 4 3 8 L6 6 V12 L3 10 Q-1 14 -5 9Z',gilt,null);
      paint('M-23 -11 Q-3 -4 22 -10 M-27 17 Q0 26 27 17',null,gilt,1.45);
      dot(0,-23,22,6.3,brass);dot(0,-24,18,4.5,root,gilt,.7);
      for(const [x,y,a] of [[-8,-28,-.36],[6,-28,.36],[1,-34,-.12],[20,-43,.64]]){
        g.save();g.translate(x,y);g.rotate(a);
        dot(0,0,8.4,5,sun);dot(0,-1.1,7,3.1,copper,gilt,.9);
        paint('M-3 -1 h6',null,gilt);g.restore();
      }
      star(16,-41,5,cream);star(-20,10,3,cream);
    }else if(id==='bell'){
      g.rotate(.46);
      paint('M-3 -31 L3 -31 L4 13 L-4 13Z',sun);
      dot(0,-32,8,7,silver);dot(0,-32,3,2,patina);
      paint('M-7 9 L7 9 C7 16 18 22 12 33 Q0 46 -12 33 C-18 22 -7 16 -7 9Z',brass);
      dot(0,10,8,3,sun);dot(0,32,13,5,jade);
      for(const y of [29,34])paint('M-11 '+y+' q11 7 22 0',null,gilt,1.2);
      paint('M-14 -33 C20 -19 -24 4 12 3 Q22 3 23 -13 Q19 -1 6 -4 C-14 -7 22 -24 -14 -33Z',jade,blue,1.1);
      paint('M-2 -16 Q-18 -15 -21 -29 Q-8 -28 -2 -16 M-5 -1 Q-23 -3 -24 14 Q-13 14 -5 -1 M8 -18 Q25 -22 21 -35 Q8 -30 8 -18',jade,blue,1.1);
      star(-9,21,4,cream);
    }else if(id==='astro'){
      g.rotate(-.16);
      dot(0,-46,6,6,copper);dot(0,-46,3.1,3.1,blue,gilt,.8);
      dot(0,0,41,41,brass);
      dot(0,0,37,37,'#184557',gilt,1.2);
      dot(0,0,30,30,null,'#eab970',.7);
      dot(0,0,24,24,null,'#65b49e',.63);
      repeat(48,i=>paint('M0 -37 V'+(i%6?-34:-31),null,i%6?'#c49569':gilt,i%6?.56:1.6));
      repeat(8,i=>{g.save();if(i%2)g.scale(.69,.69);
        paint('M-4 -6 L0 -28 L4 -6 L0 0Z',copper,gilt,.72);
        paint('M-4 -6 L0 -28 V0Z',gilt,null);g.restore();});
      paint('M-31 13 L28 -20 L32 -13 L-27 20Z',sun,root,1.02);
      dot(0,0,8.8,8.8,copper,gilt);dot(0,0,5.5,5.5,jade,root,.85);
      star(-1,-1,3,cream);star(22,22,4,gilt);
    }else if(id==='boat'){
      g.rotate(.24);
      paint('M-3 -29 C-23 -46 6 -51 9 -38 L6 -28 L0 -30 Q9 -45 -4 -41 Q-8 -38 0 -32Z',brass);
      dot(0,27,9,10,copper);
      paint('M-32 19 Q-22 13 -21 -4 Q-20 -24 -7 -27 L-7 -34 L7 -34 L7 -27 Q20 -23 21 -4 Q22 13 32 19 Q0 35 -32 19Z',brass);
      dot(0,-28,11,3.7,sun);
      paint('M-21 -4 Q-1 3 21 -4 L22 5 Q0 15 -22 5Z',jade);
      paint('M-18 3 Q-14 0 -10 4 T-2 5 T6 5 T14 4 L18 2 M-25 11 Q-3 21 25 11',null,gilt);
      dot(0,22,34,7.7,copper);dot(0,23,30,5.8,root,gilt,1.3);dot(0,27,7,8,sun);
      star(-15,-13,6,cream);
    }else{
      g.rotate(.31);
      const p=['M-26 -3 L-13 -24 L2 -43 L23 -4 L9 35 L0 45Z','M-26 -3 L0 5 L0 45Z','M-26 -3 L-6 -9 L2 -43 L-13 -24Z','M2 -43 L-6 -9 L0 5 L16 -11Z','M0 5 L23 -4 L9 35 L0 45Z','M0 5 L16 -11 L9 35Z'];
      const colors=['#5390ac','#54b6c2','#75e9e2','#e2fff6','#5898c8','#88ecf1'];
      p.forEach((v,i)=>paint(v,colors[i],'#b3fcfa',.98));
      paint('M-26 -3 L-6 -9 L16 -11 L23 -4 M-6 -9 L0 5',null,'#f5fff7',1);
      for(const [x,y] of [[-28,19],[20,-24],[29,7]]){
        g.save();g.translate(x,y);paint('M0 -7 L4 0 L0 8 L-3 -1Z',jade,cream,.86);g.restore();
      }
      star(-6,-9,8,cream);star(13,-18,5,cream);
    }
    g.restore();stamps.set(id,c);return c;
  }
  function motif(g,x,y,r,id,known){
    g.save();g.translate(x,y);
    const glow=g.createRadialGradient(0,-r*.19,0,0,0,r);
    glow.addColorStop(0,known?'#448887':'#385f66');glow.addColorStop(1,known?'#173e48':'#213f46');
    g.fillStyle=glow;g.strokeStyle=known?'#f0c978':'#89ada5';g.lineWidth=r*.021;
    g.beginPath();g.arc(0,0,r,0,TAU);g.fill();g.stroke();
    g.setLineDash([r*.063,r*.073]);g.lineWidth=.012*r;
    g.beginPath();g.arc(0,0,r*.896,0,TAU);g.stroke();g.setLineDash([]);
    for(let i=0;i<4;i++){
      g.rotate(Math.PI/2);g.fillStyle=known?'#ffde93':'#a6c6bd';g.beginPath();
      g.moveTo(0,-r*1.038);g.lineTo(-r*.043,-r*.925);g.lineTo(0,-r*.814);g.lineTo(r*.043,-r*.925);g.closePath();g.fill();
    }
    if(!known)g.globalAlpha*=.59;
    g.drawImage(plate(id),-r,-r,2*r,2*r);g.restore();
  }
  P.ARCHIVE_ART={plate,motif};
})();
