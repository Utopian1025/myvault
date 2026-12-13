// 只用 Node 运行 2D 宠物画笔。指定输出目录时额外保存色卡与检测结果，不打开浏览器或游戏存档。
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const assert = require('node:assert/strict');
global.window = {};
for (const file of ['core','sprites','data','beasts','quad','vox','world','pet','dio']) require('../renderer/js/' + file + '.js');
const PP = window.PP, {drawPet, customPal, PAL} = PP.SPR;
const species = Object.keys(PP.SPECIES);
assert.equal(species.length, 45);
const first = sp => PP.SPECIES[sp].coats[0];
const colors = species.flatMap(sp => Object.keys(PAL[sp]).map(coat => [sp, coat]));
const extras = [
  {base:'#070811', stripe:'#1f2034', belly:'#3b3b51', pattern:'solid'},
  {base:'#fffdfb', stripe:'#efe9e4', belly:'#ffffff', pattern:'solid'}
];
const hats = ['straw','bow','beanie','wreath','glasses','crown','santa','party','pumpkin','red','flower','leaf','yuzu'];
const args = process.argv.slice(2), output = args.find(v => !v.startsWith('--'));
const baseline = args.includes('--baseline'), sheets = args.includes('--sheets');
if (output) fs.mkdirSync(output, {recursive:true});
const stats = {species:species.length, colors:colors.length, groups:{}, issues:{}, order:species};
const fail = (tag, desc) => {
  const list = stats.issues[tag] ||= {count:0, species:[], cases:[]};
  list.count++;
  if (!list.species.includes(desc.species)) list.species.push(desc.species);
  if (list.cases.length < 3) list.cases.push(desc);
};
const custom = (sp, c) => typeof c === 'string' ? PAL[sp][c] : customPal(sp, c);
function draw(sp, coat, opts) {
  return drawPet({species:sp, coatKey:coat, pal:custom(sp,coat), facing:1, anim:'idle', t:.30, eyes:'open', mouth:'w',
    look:[0,0], ears:'up', ...opts});
}

// 按画笔的逻辑坐标铺在同一张检视图里。保留两侧描边，底部留出被抱起时拉长的脚。
function writeGrid(file, rows, cols, zoom = 5) {
  const cellW=42, cellH=rows.some(([,,o])=>o?.anim==='held')?54:42;
  const w = cols * cellW * zoom, h = Math.ceil(rows.length / cols) * cellH * zoom;
  const data = Buffer.alloc((w*3+1)*h);
  const rgb = new Map();
  function pixel(x,y,c) {
    const i=y*(w*3+1)+1+x*3;
    data[i]=c[0]; data[i+1]=c[1]; data[i+2]=c[2];
  }
  for (let n=0;n<rows.length;n++) {
    const [sp,coat,opts] = rows[n];
    const b = draw(sp,coat,opts), i = n % cols, j = Math.floor(n/cols);
    const back = (i+j)%2 ? [219,226,221] : [133,154,174];
    for (let y=0;y<cellH;y++) for (let x=0;x<cellW;x++) {
      const color=b.get(x-5,y-8);
      if (color && !rgb.has(color)) {
        const c=parseInt(color.slice(1,7),16);
        rgb.set(color,PP.grade(c>>16,(c>>8)&255,c&255));
      }
      const c=rgb.get(color)||back;
      for(let q=0;q<zoom;q++) for(let r=0;r<zoom;r++) pixel((i*cellW+x)*zoom+r,(j*cellH+y)*zoom+q,c);
    }
  }
  writeRGB(file,w,h,data);
}
function writeRGB(file,w,h,data) {
  const uint=n=>{const b=Buffer.alloc(4);b.writeUInt32BE(n);return b;};
  const chunk=(k,v)=>{const b=Buffer.concat([Buffer.from(k),v]);return Buffer.concat([uint(v.length),b,uint(zlib.crc32(b))]);};
  const hdr=Buffer.concat([uint(w),uint(h),Buffer.from([8,2,0,0,0])]);
  fs.writeFileSync(path.join(output,file+'.png'), Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),
    chunk('IHDR',hdr),chunk('IDAT',zlib.deflateSync(data,{level:3})),chunk('IEND',Buffer.alloc(0))]));
}
if (sheets && output) {
  const sheet=(file,opts,zoom=5)=>writeGrid(file,species.flatMap(sp=>opts.map(o=>[sp,first(sp),o])),9,zoom);
  sheet('idle',[{}]); sheet('scene',[{scene:true}],3);
  sheet('type-L',[{anim:'type',keyPhase:1,look:[0,1]}]);
  sheet('type-R',[{anim:'type',keyPhase:3,look:[0,1],facing:-1}]);
  sheet('pat',[{petting:.54}]); sheet('sleep',[{anim:'sleep',eyes:'closed',t:2.6}]);
  sheet('straw',[{hat:'straw',look:[1,-1]}]); sheet('glasses',[{hat:'glasses',look:[-1,0]}]);
  sheet('run',[{anim:'run',look:[1,0]}]); sheet('dark',[{heat:.94,anim:'type',keyPhase:1}]);
  const closeups = [['cat','black'],['cat','orange'],['cat','tux'],['dog','black'],['dog','white'],['rabbit','white'],['fox','silver'],['penguin','classic'],['sheep','blackface']];
  writeGrid('expressions',closeups.flatMap(([sp,c])=>[{}, {look:[-1,0]}, {look:[1,-1]}, {look:[0,1]}, {eyes:'wide'}, {eyes:'sleepy'}, {eyes:'closed'}, {petting:.60}, {anim:'type',keyPhase:1}].map(o=>[sp,c,o])),9,4);
  const acts=[{}, {anim:'walk',look:[1,0]}, {anim:'eat',mouth:'chew'}, {anim:'held',eyes:'wide',stretch:.3}, {anim:'sleep',eyes:'closed'}, {anim:'type',keyPhase:1}, {anim:'type',keyPhase:0}, {anim:'type',keyPhase:3}];
  for(let i=0;i<species.length;i+=9) writeGrid('motion-'+i,species.slice(i,i+9).flatMap(sp=>acts.map(o=>[sp,first(sp),o])),acts.length,4);
  const rows = ['hedgehog','porcupine','hamster','marmot','arctichare','arcticfox','brownbear','otter'];
  const moves = [{},{facing:-1,look:[-1,0]},{anim:'eat',mouth:'chew'},{anim:'walk',t:.53},{anim:'jump',eyes:'wide'},{anim:'type',keyPhase:1},{petting:.55},{anim:'lie',eyes:'sleepy'}];
  writeGrid('mammals',rows.flatMap(sp=>moves.map(o=>[sp,first(sp),o])),moves.length,4);
  const flap = [{},{anim:'type',keyPhase:1},...[0,.09,.19,.32,.48,.64].map(t=>({anim:'jump',t}))];
  writeGrid('flight',['dragon','seagull','albatross','parrot','bat','chick','penguin','duck'].flatMap(sp=>flap.map(o=>[sp,first(sp),o])),flap.length,4);
  writeGrid('details',[['otter','shell'],['seal','clap'],['crab','dance'],['porcupine','curl'],['bat','hang'],['arctichare','jump']].flatMap(([sp,anim])=>
    [0,1,2,1,0].map((pawStep,i)=>[sp,first(sp),{anim,pawStep,t:.28+i*.17,eyes:i===4?'happy':'open',look:[0,1]}])),5,6);
  writeGrid('sea',['frog','crab','octopus','gardeneel','shark','seal','turtle'].flatMap(sp=>moves.map(o=>[sp,first(sp),o])),moves.length,4);
  writeGrid('fins',['reef','whale','shiny'].flatMap(c=>[{},...Array.from({length:5},(_,i)=>({anim:'walk',t:i*.163})),{anim:'lie'}].map(o=>['shark',c,o])),7,5);
  writeGrid('typing',['cat','dog','rabbit','hedgehog','frog','turtle','penguin','bat','crab','gardeneel'].flatMap(sp=>
    [0,1,0,0,3,2,2].map((keyPhase,i)=>[sp,first(sp),{anim:'type',keyPhase,keyAge:[222,34,120,185,34,120,185][i],t:.27+i*.09,look:[0,1]}])),7,4);
  for (let n=0;n<extras.length;n++) {
    try { writeGrid('custom-'+n,species.map(sp=>[sp,extras[n],{}]),9,4); }
    catch (e) { if(!baseline) throw e; }
  }
  for(let i=0;i<colors.length;i+=72) writeGrid('coats-'+i,colors.slice(i,i+72),9,4);
}
if (args.includes('--only-sheets')) process.exit(0);

// 资料卡的 128 像素画布不能把耳尖、角尖和尾巴切平。用正式 blit 上传 RGBA，记录缩放后的可见区域。
if(args.includes('--profiles')||args.includes('--deep')&&!baseline) {
  const size=128,cols=5,w=cols*266,h=134*Math.ceil(species.length/cols);
  const data=Buffer.alloc((w*3+1)*h);
  const put=(x,y,r,g,b)=>{const i=y*(w*3+1)+1+x*3;data[i]=r;data[i+1]=g;data[i+2]=b;};
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)put(x,y,40,43,56);
  global.document={createElement:()=>({getContext:()=>({
    createImageData:(width,height)=>({width,height,data:new Uint8ClampedArray(width*height*4)}),
    putImageData(){}
  })})};
  const profile={samples:0,clippedBefore:0,clippedAfter:0,affected:{},minimumMargin:size};
  function frame(buf,before,x0,y0) {
    let cut=0,ink=0;
    const paint=x0!=null;
    if(paint)for(let y=0;y<size;y++)for(let x=0;x<size;x++)put(x0+x,y0+y,243,241,236);
    const ctx={canvas:{width:size,height:size},drawImage(source,left,top,width,height){
      const img=source.pixels,s=width/img.width;
      assert.ok(Number.isInteger(s)&&s===height/img.height);
      for(let i=0;i<img.width*img.height;i++){
        if(!img.data[i*4+3])continue;
        ink++;
        const x=left+(i%img.width)*s,y=top+Math.floor(i/img.width)*s;
        const margin=Math.min(x,y,size-x-s,size-y-s);
        if(margin<0)cut++;
        if(!before)profile.minimumMargin=Math.min(profile.minimumMargin,margin);
        if(paint)for(let dy=0;dy<s;dy++)for(let dx=0;dx<s;dx++){
          if(x+dx>=0&&x+dx<size&&y+dy>=0&&y+dy<size)
            put(x0+x+dx,y0+y+dy,img.data[4*i],img.data[4*i+1],img.data[4*i+2]);
        }
      }
    }};
    if(before)PP.SPR.blit(ctx,buf,0,0,4);else PP.SPR.blitProfile(ctx,buf);
    assert.ok(ink>0);
    return cut;
  }
  for (const [n,sp] of species.entries()) {
    let worst=-1,chosen;
    for(const anim of ['idle','sleep'])for(const x of [-1,1])for(let i=0;i<24;i++){
      const b=draw(sp,first(sp),{anim,eyes:anim==='sleep'?'closed':'open',look:[x,i%2?-1:0],t:i/7});
      const cut=frame(b,true);
      if(cut>worst){worst=cut;chosen=b;}
      if(cut){profile.clippedBefore++;profile.affected[sp]=(profile.affected[sp]||0)+1;}
      if(frame(b,false))profile.clippedAfter++;
      profile.samples++;
    }
    const x=n%cols*266+3,y=Math.floor(n/cols)*134+3;
    frame(chosen,true,x,y);frame(chosen,false,x+130,y);
  }
  delete global.document;
  if(output){
    writeRGB('profile-pairs',w,h,data);
    fs.writeFileSync(path.join(output,'profiles.json'),JSON.stringify(profile,null,2));
  }
  console.log(JSON.stringify(profile));
  assert.equal(profile.clippedAfter,0);
  assert.ok(profile.minimumMargin>=2);
  if(args.includes('--profiles')&&!args.includes('--deep'))process.exit(0);
}

function check(group, sp, coat, o) {
  stats.groups[group]=(stats.groups[group]||0)+1;
  const desc={species:sp,coat,...o};
  let b;
  try { b=draw(sp,coat,o); }
  catch(e){fail(group+'-exception',{...desc,reason:e.message});return;}
  if (b.d.some(c=>c===undefined)) fail(group+'-undefined',desc);
  if (!b.d.some(Boolean)) fail(group+'-empty',desc);
  const eyes=['camel','gardeneel'].includes(sp)?1:2;
  const color=c=>o.scene ? PP.DIO.qhex(c) : c;
  const glint = color('#98c9ef'), iris = color('#12111b'), white = color('#ffffff');
  if (!b.eyes) {
    if (baseline) {
      if (b.d.filter(c=>c===glint).length<eyes || b.d.filter(c=>c===iris).length<eyes*2) fail(group+'-eye',desc);
      return;
    }
    throw Error('没有标出各只眼睛所在的格子 '+sp);
  }
  if (b.eyes.length!==eyes) fail(group+'-count',desc);
  for (const [x,y,upper] of b.eyes) {
    let whites=0, shine=0, pupils=0;
    for(let dx=-1;dx<=1;dx++) for(let dy=upper+1-y;dy<=1;dy++) {
      const c=b.get(x+dx,y+dy);
      whites+=Number(c===white); shine+=Number(c===glint); pupils+=Number(c===iris);
    }
    if (whites<3 || shine<1 || pupils<2) fail(group+'-eye',{...desc,x,y,whites,shine,pupils});
  }
  if (!baseline && o.anim==='type') {
    const down=!!(o.keyPhase&1);
    const left=o.keyPhase<2;
    for (const x of [11,20]) {
      const active=down&&(x===11)===left;
      if ((b.get(x,29)===color('#fff7a8'))!==active) fail('accent',{...desc,x,active});
      if (active && b.get(x-1,29)!==color(left?'#f88f55':'#42c4b3')) fail('side',{...desc,x});
    }
  }
}
for(const [sp,coat] of colors) for(const facing of [-1,1]) {
  for(const look of [[0,0],[-1,-1],[1,-1],[-1,1],[1,1]]) check('look',sp,coat,{facing,look});
  check('scene',sp,coat,{facing,look:[1,0],scene:true});
  check('typing',sp,coat,{facing,look:[0,1],anim:'type',keyPhase:facing>0?1:3});
  check('hot',sp,coat,{facing,look:[0,1],anim:'type',keyPhase:facing>0?3:1,heat:.95});
  for(const eyes of ['wide','sleepy','angry','sad']) check(eyes,sp,coat,{facing,eyes});
  for(const anim of ['walk','run','lie','eat','held','jump','fall','groom','crouch','stretch']) check('poses',sp,coat,{facing,anim,look:[facing,.8]});
}
for (const sp of species) for (const facing of [-1,1]) {
  for (const c of extras) check('custom',sp,c,{facing});
  for (const hat of hats) for (const anim of ['idle','walk','type','lie']) {
    check('hat',sp,first(sp),{facing,hat,anim,keyPhase:3,look:[facing,-1]});
  }
  if(args.includes('--deep')) {
    for (const eyes of ['blink','sleepy','wide','open']) for (const look of [[-1,-1],[-1,1],[1,1],[1,-1]]) {
      for (const keyPhase of [0,1,2,3]) check('beats',sp,first(sp),{facing,eyes,look,anim:'type',keyPhase,keyAge:104,heat:.86});
      for (const anim of ['idle','run','land','jump','eat','held','lie']) check('gesture',sp,first(sp),{facing,eyes,look,anim,t:.60,stretch:.82,struggle:true,hat:'glasses'});
    }
    for (const c of extras) for (const anim of ['walk','type','held','lie']) for (const pattern of ['point','tabby','solid','patch']) {
      check('dye',sp,{...c,pattern},{anim,facing,look:[facing,0],keyPhase:3,lop:true});
    }
  }
}
const silhouettes=new Map();
for (const sp of species) {
  const idle=draw(sp,first(sp),{});
  const shape=idle.d.map(c=>c?'1':'0').join('');
  const firstY=Math.floor(idle.d.findIndex(Boolean)/idle.w)-idle.ty;
  if(firstY<0) (stats.overhang||={})[sp]=firstY;
  if(!silhouettes.has(shape)) silhouettes.set(shape,[]);
  silhouettes.get(shape).push(sp);
  if(args.includes('--deep')) for (const facing of [-1,1]) {
    // 身体和内描边不能被画布切平。白色外描边可以碰到边缘。
    for (const anim of ['idle','walk','run','eat','sleep','lie','jump','stretch','type','held','dance']) {
      for(const t of [.10,.32,.55,1.2]) {
        const b=draw(sp,first(sp),{facing,anim,t,stretch:.75,keyPhase:1,eyes:anim==='sleep'?'closed':'open'});
        const edge=(x,y)=>{const c=b.raw(x,y);return c&&c!==PP.SPR.HP.RIM;};
        let clipped=0;
        for(let y=0;y<b.h;y++) if(edge(0,y)||edge(b.w-1,y)) clipped++;
        for(let x=0;x<b.w;x++) if(edge(x,0)||edge(x,b.h-1)) clipped++;
        stats.groups.rim=(stats.groups.rim||0)+1;
        if (clipped) fail('clipped',{species:sp,facing,anim,t,clipped});
      }
    }
    for(const eyes of ['open','blink','wide']) check('portrait',sp,first(sp),{eyes,facing,portrait:true,look:[facing,-1]});
    if(sp==='gardeneel') for(let frame=0;frame<144;frame++) {
      check('sway',sp,first(sp),{facing,t:frame/16,look:[facing,0],eyes:'blink'});
    }
    for (const kind of ['closed','happy']) {
      const b=draw(sp,first(sp),{facing,eyes:kind});
      stats.groups.lids=(stats.groups.lids||0)+1;
      if (b.d.includes('#98c9ef') || b.d.includes('#12111b')) fail('not-shut',{species:sp,facing,kind});
    }
    for(const side of [1,3]) {
      const pose={facing,anim:'type',look:[0,1],t:.32};
      const down=draw(sp,first(sp),{...pose,keyPhase:side,keyAge:33});
      const up=draw(sp,first(sp),{...pose,keyPhase:side-1,keyAge:118});
      const x=side===1?11:20;
      let changed=0;
      for (let i=x-3;i<=x+3;i++) for (let j=20;j<=27;j++) if(down.get(i,j)!==up.get(i,j)) changed++;
      stats.groups.contact=(stats.groups.contact||0)+1;
      if (changed<4) fail('hand',{species:sp,facing,side,changed});
      stats.minHandDelta=Math.min(stats.minHandDelta??Infinity,changed);
    }
    const trick={seal:'clap',otter:'shell',bat:'hang',porcupine:'curl',crab:'dance'}[sp];
    if (trick) for(const pawStep of [0,1,2]) check('trick',sp,first(sp),{facing,anim:trick,pawStep,look:[facing,1]});
  }
}
stats.sameShape=Array.from(silhouettes.values()).filter(g=>g.length>1);
if (!baseline) assert.deepEqual(stats.sameShape,[]);
const total=Object.values(stats.groups).reduce((a,b)=>a+b,0);
if (output) fs.writeFileSync(path.join(output,'audit.json'),JSON.stringify({...stats,total},null,2));
console.log(JSON.stringify({...stats, order:undefined, total, issues:Object.fromEntries(Object.entries(stats.issues).map(([k,v])=>[k,[v.count,v.species]]))},null,1));
if (!baseline) assert.deepEqual(stats.issues,{});
