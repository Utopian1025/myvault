// node scripts/test-mini-talents.cjs <out> [--density] [--observe]
// 实际双击分派的原生动作和训练才艺。相机只平移，记录翻身时描边是否会被角色画布吃掉。
'use strict';
const fs=require('node:fs'),path=require('node:path'),{runPlaytest}=require('./playtest-browser.cjs');
const out=path.resolve(process.argv[2]||'../Desktopia-evidence/B9/b112-valley/mini-talents'),observe=process.argv.includes('--observe');
fs.mkdirSync(out,{recursive:true});
async function play(page){
  await page.exposeFunction('captureTalent',(name,url)=>fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(url.split(',')[1],'base64')));
  const r=await page.evaluate(async()=>{
    if(window.petAPI||PP.G.isle)throw Error('只在临时浏览器档运行');
    const {Pet,SPECIES,G,SPR,ACTIONS}=PP,s=G.save.settings;
    const r={root:0,flank:0,fixedPress:0,petting:0,season:0,blocked:{},ids:Object.keys(SPECIES),frames:0,eyes:0,flips:0,joins:0,turns:{},movements:{},clip:{},typed:0,tests:0,play:0,slips:0,tones:0,quiet:0,transformLeaps:{},rotations:{},edge:0,belly:0,bat:0};
    const check=(ok,key,id,item)=>{
      if(ok)return;
      const v=r.blocked[key]||(r.blocked[key]={count:0,ids:[],first:[]});
      v.count++;
      if(!v.ids.includes(id))v.ids.push(id);
      if(v.first.length<5)v.first.push({id,...item});
    };
    const board=(width,height)=>{
      const c=document.createElement('canvas');c.width=width;c.height=height;
      const ctx=c.getContext('2d',{willReadFrequently:true});ctx.imageSmoothingEnabled=false;
      return ctx;
    };
    let shot;const paint=SPR.drawPet,random=Math.random;
    SPR.drawPet=p=>{shot=p;return paint(p);};
    PP.ui.closeAll();G.bar=null;G.hoverPet=null;G.user.typing=false;
    Object.assign(s,{mode:'mini',size:1,quiet:true,sound:false,names:'never',autoQuiet:false,peek:false,reduceMotion:false});
    Object.assign(G.mouse,{onScreen:false,down:false,lastMove:0});
    const tile=board(210,240),sheet=board(90*13,87*15),peaks=board(111*9,108*10),stride=board(84*16,99*10),flanks=board(84*13,93*17),motion=board(84*14,93*6);
    const reset=(p,id,side)=>{
      p.interrupt(true);p.d.trick='';
      Object.assign(p,{x:PP.miniZone()[side>0?1:0],facing:side,t:7.24,anim:'idle',eyes:'open',mouth:'w',look:[0,0],blinkT:99,
        blinking:0,expr:null,_shown:true,held:false,airborne:false,sleeping:false,hat:null,scaleMul:1,inDoor:false,outing:null,
        inDen:false,isleHide:false,edgePeek:null,peek:false,carry:null,petting:0,thrown:false,bubble:null,vy:0,vx:0,hopP:0,
        target:null,transform:null,turnOrder:null,wade:0,_stamp:null,dizzy:0});
      p.y=p.floor;G.hoverPet=null;G.particles.length=0;
    };
    function render(p){
      tile.resetTransform();tile.clearRect(0,0,210,240);
      tile.translate(105-Math.round(p.x),208-Math.round(p.y));
      shot=null;p.render(tile);
      if(!shot||!p._stamp?.extent)throw Error('未画 '+p.d.species);
      r.frames++;
      return p._stamp;
    }
    function root(b){
      const q=b.fine||b,d=q.res||1;
      const row=(y,min,max)=>Array.from({length:Math.round((max-min)*d)},(_,j)=>q.get(min*d+j,Math.round(y*d)));
      return {sand:row(29,12,20),core:row(d===2?27.5:27,15,17)};
    }
    function proof(ctx,p,col,row,w,h){
      const x=col*w,y=row*h;
      ctx.fillStyle=row%2?'#293e4b':'#d2e3e1';ctx.fillRect(x,y,w,h);
      const base=y+h-8;
      ctx.fillStyle=row%2?'#587182':'#98afb0';ctx.fillRect(x,base,w,1);
      const dy=Math.min(11,Math.max(0,h-9-p._stamp.extent.top*G.S),p.floor-p.y);
      // 以各自实际身体位置为准，减少空白部分的腾空距离。高度检查单独使用未压缩坐标。
      ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
      ctx.drawImage(tile.canvas,x+Math.floor(w/2)-105,base-208-Math.round(dy));ctx.restore();
    }
    function visible(b){
      const t=b.fine||b;
      let n=0;
      for(let i=0;i<t.d.length;i++)if(t.d[i])n++;
      return n;
    }
    // 比较完整颜色直方图，白边、角尖和染色即使只丢一格也能看到。
    function unchanged(a,b){
      const count=new Map();
      for(const v of (a.fine||a).d)if(v)count.set(v,(count.get(v)||0)+1);
      for(const v of (b.fine||b).d)if(v)count.set(v,(count.get(v)||0)-1);
      return Array.from(count.values()).every(v=>v===0);
    }
    function inspect(p,kind,j,stamp){
      const id=p.d.species,S=G.S,e=stamp.extent,at={kind,j,anim:p.anim,side:p.facing,transform:p.transform};
      check(p.x-e.left*S>=-.5&&p.x+e.right*S<=G.W+.5&&p.y-e.top*S>=-.5,'超出屏幕',id,{...at,x:p.x,y:p.y,e});
      check(e.left<=20&&e.right<=20&&e.top<40&&e.foot<=1,'轮廓越界',id,{...at,e});
      if(p.anim==='slide'){
        check(e.foot>=0,'肚皮离地',id,{...at,e});r.slips++;
      }
      if(shot.eelRoll!=null){
        const {sand,core}=root(stamp),ref=root(p._sand);
        check(sand.every((x,i)=>x===ref.sand[i]&&!!x),'沙窝移动',id,{...at,sand,ref});
        check(core.every(c=>c!=null&&ref.core.includes(c)),'沙窝中没有鳗身',id,{...at,core,ref});
        r.root++;
      }
      if(shot.quarter!=null&&shot.anim==='lie'){
        r.flank++;
        check(!shot.transform&&!p.airborne&&e.foot>=0,'贴地卧滚时没踩住地面',id,{...at,e});r.belly++;
      }
      if(shot.transform&&shot.transform!=='buried'){
        const src=paint({...shot,transform:'qa-source'});
        const old=visible(src),now=visible(stamp),missing=old-now;
        r.flips++;
        const k=id+'-'+kind;
        if(!r.clip[k]||missing>r.clip[k].missing)r.clip[k]={...at,missing,old};
        check(missing===0,'翻身裁掉轮廓',id,{...at,missing,old});
        check(unchanged(src,stamp),'不同色格的数量变化',id,{...at,missing,old});
        if(shot.custom)r.tones++;
        if(!shot.sky){
          check(e.foot>=0,'卧滚时没贴住地面',id,{...at,e});r.belly++;
        }
      }else if(shot.transform==='buried'){
        check(e.foot>=0,'扑地时悬空',id,{...at,e});
      }
      if(stamp.eyes?.length===2&&shot.eyes==='open'){
        const pix=stamp.fine||stamp,d=stamp.fine?2:1;
        for(const [cx,cy] of stamp.eyes){
          let white=0,dark=0;
          const x0=shot.transform?2:1,y1=shot.transform?3:2;
          for(let y=(cy-2)*d;y<(cy+y1)*d;y++)for(let x=(cx-x0)*d;x<(cx+2)*d;x++){
            const col=pix.get(x,y);
            if(col==='#fffbf0'||col==='#ffffff')white++;
            if(col==='#12111b')dark++;
          }
          check(white>=2&&dark>=2,'睁眼表情受损',id,{...at,white,dark,cx,cy});
          r.eyes++;
        }
      }
      if(stamp.head){
        if(shot.transform){
          check(stamp.poseTransform===shot.transform,'翻转锚点丢失',id,at);r.joins++;
        }
        const [hx,hy]=p.headPos;
        check(p.hit(hx,hy),'头部失去命中',id,{...at,hx,hy});
      }
    }
    try{
      for(const [index,id] of r.ids.entries()){
        const p=Pet.create(id,SPECIES[id].coats[0],id,{shiny:false});
        for(const kind of ['special','spin','flip','bow',...(['cat','hamster','dog'].includes(id)?['native']:[])]){
          s.size=kind==='special'||kind==='flip'?2:1;
          reset(p,id,kind==='flip'?-1:1);
          Math.random=()=>id==='hedgehog'?.18:.93;
          const base=kind==='special',slot=base?'special':'trick';
          p.d.trick=base||kind==='native'?'':kind;
          const [lo,hi]=PP.miniZone(),start=p.x;
          p._sand=render(p);p.run(slot,ACTIONS[slot]);
          let n=0,last=0,turns=0,side=p.facing,loX=p.x,hiX=p.x,firstAir=null,finished=false,previous=0,widest=null;
          while(n<220){
            if(n)p.update(1/30);
            const stamp=render(p);
            if(id==='fox'&&shot.transform==='buried'&&!r.season){
              // 只比较朴素桌面、积雪户外与不积雪的室内、林地。原图轮廓保留。
              const view=PP.scene.view,inside=PP.scene.inside;
              try{
                for(const mode of ['forest','snow','antarctic'])for(const room of [false,true]){
                  PP.scene.view=()=>mode;PP.scene.inside=()=>room;
                  const a=paint({...shot,scene:true});
                  // 场景会经 DIO.qhex 归并颜色。对照同一动作、同一调色的屋内图，不让眼白等浅色混入积雪。
                  PP.scene.inside=()=>true;
                  const plain=paint({...shot,scene:true}),bright=PP.DIO?.qhex('#e5f3fc')||'#e5f3fc';
                  const snow=a.d.filter((col,i)=>col===bright&&plain.d[i]!==col).length;
                  check(!stamp.d.includes('#e5f3fc')&&(!room&&mode!=='forest'?snow>=20:snow===0),'积雪地点错误',id,{mode,room,snow});
                  r.season++;
                }
              }finally{PP.scene.view=view;PP.scene.inside=inside;}
            }
            if(base){
              const row=['yak','hippo','gardeneel','fox','penguin','camel'].indexOf(id);
              const period=[2,5,7,4,3,6][row];
              const start=row===3?91:0;
              if(row>=0&&n>=start&&(n-start)%period===0&&(n-start)/period<14)
                proof(motion,p,(n-start)/period,row,84,93);
            }
            if(p.facing!==side)turns++;side=p.facing;
            loX=Math.min(loX,p.x);hiX=Math.max(hiX,p.x);
            if(p.airborne||p.transform==='flipV')firstAir??=n;
            inspect(p,kind,n,stamp);
            if(base&&id==='bat'){
              const w=stamp.extent.left+stamp.extent.right;
              if(widest!=null)r.bat=Math.max(r.bat,Math.abs(w-widest));
              widest=w;
            }
            if(shot.quarter!=null){
              const key=id+'-'+kind;
              r.rotations[key]=(r.rotations[key]||0)+1;
              const step=Math.round(9000*Math.abs(shot.quarter-previous))/100;
              r.transformLeaps[key]=Math.max(r.transformLeaps[key]||0,step);
              check(step<32,'跨步旋转',id,{kind,n,step,from:previous,to:shot.quarter});
              previous=shot.quarter;
            }
            const row=[...r.ids.filter(k=>PP.motionOf(k)==='heavy'),'gardeneel','cat','hamster','pig','fox'].indexOf(id);
            const turnKind=id==='pig'||id==='fox'?'special':id==='cat'||id==='hamster'?'native':'flip';
            if(row>=0&&kind===turnKind){
              const start=id==='fox'?90:id==='pig'?16:kind==='flip'?8:0;
              const period=id==='fox'?6:kind==='native'?6:4;
              if(n>=start&&(n-start)%period===0&&(n-start)/period<13)proof(flanks,p,(n-start)/period,row,84,93);
            }
            for(const [row,[species,action,begin,period]] of [
              ['penguin','special',11,2],['fox','special',70,2],['monkey','special',2,1],
              ['pig','special',12,4],['polarbear','special',9,3],
              ['duck','special',0,3],['frog','special',5,3],['bat','special',0,2],
              ['antelope','flip',10,1],['camel','flip',9,3],
            ].entries())if(id===species&&kind===action&&n>=begin&&(n-begin)%period===0&&(n-begin)/period<16)
              proof(stride,p,(n-begin)/period,row,84,99);
            if(base&&n%6===0&&n/6<13){
              proof(sheet,p,n/6,index%15,90,87);last=n/6+1;
            }
            if(kind==='flip'&&n===19)proof(peaks,p,index%9,Math.floor(index/9),111,108);
            if(base&&(n===27||n<27&&!p.gen))proof(peaks,p,index%9,5+Math.floor(index/9),111,108);
            n++;
            if(!p.gen&&!p.airborne){finished=true;break;}
          }
          if(base)while(last<13)proof(sheet,p,last++,index%15,90,87);
          if(kind==='spin')r.turns[id]=turns;
          if(base)r.movements[id]={frames:n,turns,firstAir,start,min:loX,max:hiX};
          check(finished,'未能回到静止',id,{kind,n,action:p.action,wait:!!p.waitFn});
          check(loX>=lo-.05&&hiX<=hi+.05,'越过活动范围',id,{kind,loX,hiX,lo,hi});
          check(!p.bubble&&!G.particles.some(x=>x.kind==='text'),'安静模式文字',id,{kind});
          r.tests++;
        }
        // 四倍的真实窄窗、两侧边界。再核一次玩家染色、礼帽和原来的角与翼尖。
        for(const side of [-1,1])for(const exercise of ['special','flip']){
          s.size=4;reset(p,id,side);p.d.custom=side<0?{base:'#8bbbcb',stripe:'#568195',belly:'#fbdbbb',pattern:'point'}:null;
          p.hat=side<0?'party':'crown';p.d.trick=exercise==='flip'?'flip':'';
          const k=exercise==='flip'?'trick':'special';
          p._sand=render(p);p.run(k,ACTIONS[k]);
          for(let j=0;j<195;j++){
            if(j)p.update(1/30);
            const stamp=render(p);
            inspect(p,exercise+'-4x'+side,j,stamp);r.edge++;
            if(!p.gen&&!p.airborne)break;
          }
          p.d.custom=null;
        }
        // 使用真实 onKey。输入的测试字母只用于动作，不写入输出或客户端存档。
        const prior=G.pets;G.pets=[p];s.size=2;
        try{
          reset(p,id,1);p.d.trick='bow';p.run('trick',ACTIONS.trick);
          p.update(.08);p.say('测试提醒',9,'remind');
          G.user.typing=true;PP.F.onKey('E');
          check(p.anim==='type'&&p.action==='knead'&&p.lastBeat!=null,'静止表演挡键',id,{anim:p.anim});
          p.run('special',ACTIONS.special);
          check(p.anim==='type'&&p.action==='knead'&&p.lastBeat!=null,'新动作抢陪打',id,{anim:p.anim});
          check(p.bubble?.kind==='remind','提醒中断',id,{bubble:p.bubble?.kind});
          G.user.typing=false;
          for(let j=0;j<16&&p.gen;j++)p.update(1/30);
          check(p.lastBeat==null&&!p.gen,'陪打未收回',id,{anim:p.anim});
          p.d.trick='flip';p.run('trick',ACTIONS.trick);
          const motion=PP.motionOf(id),floor=motion==='heavy'||motion==='fixed';
          for(let j=0;j<(floor?21:16)&&!p.airborne;j++)p.update(1/30);
          if(floor){
            check(p.y===p.floor&&!p.airborne&&(motion==='heavy'?p.leanTurn!=null:p.eelRoll!=null),'贴地翻身意外腾空',id,{anim:p.anim});
            G.user.typing=true;PP.F.onKey('R');
            check(p.lastBeat!=null&&p.anim==='type'&&p.leanTurn==null&&p.eelRoll==null,'卧滚挡键',id,{anim:p.anim});
            G.user.typing=false;
            for(let j=0;j<16&&p.gen;j++)p.update(1/30);
            G.user.typing=true;
          }else{
            G.user.typing=true;PP.F.onKey('R');
            check(p.airborne&&p.lastBeat==null,'空中抢按键',id,{anim:p.anim});
            for(let j=0;j<25&&p.airborne;j++)p.update(1/30);
            check(!p.airborne&&p.lastBeat==null,'落地补播',id,{anim:p.anim});
          }
          PP.F.onKey('T');
          check(p.anim==='type'&&p.lastBeat!=null,'落地后新击无效',id,{anim:p.anim});
          r.typed++;
          // 用户主动逗玩或拖拽有优先权，自动分派的玩耍允许真实按键接管。
          G.user.typing=false;Math.random=()=>.37;
          for(const auto of [false,true]){
            reset(p,id,1);PP.F.clearCap();p.run('play',ACTIONS.play);
            if(auto)p._autoPlay=true;
            G.user.typing=true;PP.F.onKey('M');
            check(auto?p.action==='knead'&&p.anim==='type':p.action==='play','自动与手动玩耍未分流',id,{auto,anim:p.anim,slot:p.action});
            G.user.typing=false;r.play++;
          }
          if(['yak','hippo','gardeneel','pig','fox','penguin','brownbear','polarbear','camel'].includes(id)){
            const frame=id==='fox'?109:id==='penguin'?24:id==='pig'?32:23;
            for(const interrupt of ['chin','key']){
              reset(p,id,1);PP.F.clearCap();s.quiet=true;Math.random=()=>.56;
              p.run('special',ACTIONS.special);
              for(let n=0;n<frame;n++){p.update(1/30);render(p);}
              const [x,y]=p.headPos;
              check(p.hit(x,y),'中断前额头不在实体',id,{frame,x,y});
              if(interrupt==='chin'){
                p.petting=.42;p.run('petted',ACTIONS.petted);
                render(p);
                check(p.anim==='idle'&&p.action==='petted'&&p.blush,'摸头没有接住',id,{anim:p.anim});
                p.petting=0;r.petting++;
              }else{
                G.user.typing=true;PP.F.onKey('H');render(p);
                check(p.action==='knead'&&p.anim==='type'&&p.lastBeat!=null,'专属动作不让位按键',id,{anim:p.anim});
                G.user.typing=false;r.fixedPress++;
              }
              check(!p.transform&&!p.airborne&&p.hideFraction==null&&p.leanTurn==null&&p.eelRoll==null&&p.talentBeat==null&&!p.pounceLift,'打断后仍使用旧动作',id,{interrupt});
              for(let n=0;p.gen&&n<60;n++)p.update(1/30);
              check(p.lastBeat==null&&!p.gen&&!p.blush&&p.anim==='idle','中断后未还原',id,{anim:p.anim,interrupt,beat:p.lastBeat!=null});
            }
          }
          if(['cow','sheep','duck','frog','lion','marmot','porcupine'].includes(id)){
            G.user.typing=false;reset(p,id,1);s.quiet=false;
            PP.F.syncQuiet(true);p.run('special',ACTIONS.special);
            for(let j=0;j<90&&!G.particles.some(t=>t.talentLabel);j++)p.update(1/30);
            check(G.particles.some(t=>t.talentLabel),'普通才艺拟声没有出现',id,{});
            p.say('测试提醒',9,'remind');
            s.quiet=true;PP.F.syncQuiet();
            check(!G.particles.some(t=>t.talentLabel)&&p.bubble?.kind==='remind','切安静时残留',id,{});
            r.quiet++;
          }
        }finally{
          p.interrupt(true);G.user.typing=false;G.pets=prior;PP.F.clearCap();
        }
        if(index%15===14||index===r.ids.length-1){
          await captureTalent('line-'+Math.floor(index/15),sheet.canvas.toDataURL());
          sheet.clearRect(0,0,sheet.canvas.width,sheet.canvas.height);
        }
      }
      check(r.bat<7,'翼展突然跳变','bat',{span:r.bat});
      check(Object.keys(r.rotations).length>=50,'缺少转动样本','all',{});
      check(r.root>100&&r.belly>900&&r.fixedPress===9&&r.petting===9&&r.season===6,'未覆盖相应技艺','all',{root:r.root,belly:r.belly});
      await captureTalent('details',motion.canvas.toDataURL());
      await captureTalent('flanks',flanks.canvas.toDataURL());
      await captureTalent('apex',peaks.canvas.toDataURL());
      await captureTalent('rotations',stride.canvas.toDataURL());
    }finally{SPR.drawPet=paint;Math.random=random;}
    return r;
  });
  r.ok=Object.keys(r.blocked).length===0;
  fs.writeFileSync(path.join(out,'frames.json'),JSON.stringify(r,null,2));
  if(!r.ok&&!observe)throw Error(JSON.stringify(Object.entries(r.blocked).map(([k,v])=>[k,v.first[0]])));
  return {ok:r.ok,frames:r.frames,tests:r.tests,eyes:r.eyes,flips:r.flips};
}
// 以桌宠最小显示大小重绘四种物理缩放，检查的是最终的 Canvas 像素。
async function density(page){
  const rows=[],blocked=[];
  const cdp=await page.context().newCDPSession(page);
  try{
    for(const dpr of [1,1.25,1.5,2]){
      await cdp.send('Emulation.setDeviceMetricsOverride',{width:544,height:344,deviceScaleFactor:dpr,mobile:false});
      const sample=await page.evaluate(({dpr})=>{
        const {Pet,G,ACTIONS,SPECIES}=PP;
        if(window.petAPI||G.isle||devicePixelRatio!==dpr)throw Error('必须是隔离的 2D 桌面及指定缩放');
        PP.ui.closeAll();G.bar=null;G.hoverPet=null;G.user.typing=false;
        Object.assign(G.save.settings,{mode:'mini',size:1,peek:false,quiet:true,sound:false,names:'never',autoQuiet:false,reduceMotion:false});
        Object.assign(G.mouse,{onScreen:false,down:false,lastMove:0});
        const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true});
        const side=80,k=devicePixelRatio;
        canvas.width=canvas.height=side*k;ctx.imageSmoothingEnabled=false;
        const ids=Object.keys(SPECIES).filter(id=>['heavy','fixed'].includes(PP.motionOf(id)));
        const plan=[...ids.map(id=>[id,'flip',12,46]),['cat','native',0,73],['hamster','native',0,73],
          ['pig','special',19,64],['penguin','special',15,54],['fox','special',92,135],
          ['gardeneel','special',1,66],['yak','special',1,31],['hippo','special',3,61],['camel','special',3,86]];
        const r={dpr,poses:0,contact:0,eyes:0,weakest:Infinity,blocked:[]};
        const random=Math.random;
        try{
          Math.random=()=>.91;
          for(const [id,kind,a,b] of plan)for(const facing of [-1,1]){
            const p=Pet.create(id,SPECIES[id].coats[0],id,{shiny:false});
            G.pets=G.all=[p];
            const x=Math.round(PP.miniZone()[facing>0?1:0]);
            p.interrupt(true);p.d.trick=kind==='flip'?'flip':'';
            Object.assign(p,{x,y:G.ground,t:5.44,anim:'idle',eyes:'open',mouth:'w',look:[0,0],_shown:true,
              blinkT:60,facing,sleeping:false,held:false,airborne:false,peek:false,scaleMul:1,petting:0,hat:null});
            p.y=p.floor;
            const slot=kind==='special'?'special':'trick';
            p.run(slot,ACTIONS[slot]);
            for(let n=0;n<=b;n++){
              if(n)p.update(1/30);
              if(n<a||(n-a)%3)continue;
              const cy=60;
              ctx.resetTransform();ctx.clearRect(0,0,canvas.width,canvas.height);
              ctx.setTransform(k,0,0,k,(40-Math.round(p.x))*k,(cy-Math.round(p.y))*k);
              p.render(ctx);
              const {data,width}=ctx.getImageData(0,0,canvas.width,canvas.height);
              let feet=0,ink=0,white=0,black=0;
              const head=p.headPos,at={id,kind,n,facing};
              for(let i=0;i<data.length;i+=4){
                if(data[i+3]<90)continue;
                const y=Math.floor(i/4/width)+1,x=i/4%width;
                feet=Math.max(feet,y);ink++;
                if(Math.abs(x/k-(40+head[0]-p.x))<9&&Math.abs(y/k-(cy+head[1]-p.y))<3){
                  if(data[i]>238&&data[i+1]>231&&data[i+2]>216)white++;
                  if(data[i]<41&&data[i+1]<39&&data[i+2]<58)black++;
                }
              }
              const issue=(reason,detail)=>{if(r.blocked.length<14)r.blocked.push({...at,reason,...detail});};
              if(!ink||p.airborne)issue('未能真实贴地',{ink,y:p.y});
              if(!p.hit(...head))issue('小尺寸头部失去命中',{});
              if(p.leanTurn!=null||p.eelRoll!=null||p.transform==='buried'||p.hideFraction!=null){
                const delta=feet-cy*k;
                if(delta< -1||delta>1+k)issue('底部不连续',{feet,delta});
                r.contact++;
              }
              if(p.eyes==='open'&&p._stamp.eyes?.length===2){
                if(!white||!black)issue('睁眼时缺白或缺瞳',{white,black});
                r.eyes++;
              }
              r.poses++;r.weakest=Math.min(r.weakest,ink);
            }
          }
        }finally{Math.random=random;}
        return r;
      },{dpr});
      if(sample.poses<500||sample.contact<310||sample.eyes<8)blocked.push({dpr,reason:'采样不足'});
      blocked.push(...sample.blocked.map(v=>({dpr,...v})));
      rows.push(sample);
    }
  }finally{await cdp.detach();}
  const result={ok:blocked.length===0,rows};
  fs.writeFileSync(path.join(out,'density.json'),JSON.stringify(result,null,2));
  if(!result.ok&&!observe)throw Error(JSON.stringify(blocked.slice(0,3)));
  return {ok:result.ok,count:rows.reduce((s,v)=>s+v.poses,0)};
}

runPlaytest(process.argv.includes('--density')?density:play,{nativeGPU:false,viewport:{width:544,height:344},initialSettings:{mode:'mini'},async setup(page){
  await page.addInitScript(()=>{const raf=requestAnimationFrame.bind(window);window.requestAnimationFrame=f=>f.name==='loop'?0:raf(f);});
}}).catch(e=>{console.error(e);process.exitCode=1;});
