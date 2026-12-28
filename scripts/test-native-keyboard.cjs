// 真正的 Electron 通道和作画路径，独立存档、隐藏窗口。全局输入钩子保持关闭。
// DESKTOPIA_DEV_EXE 指向 electron.exe 或 DESKTOPIA_TEST_EXE 指向安装包内的应用。
'use strict';
const pollPage=require('./native-poll.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {_electron}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.resolve(__dirname,'..'),dev=process.env.DESKTOPIA_DEV_EXE;
const exe=dev||process.env.DESKTOPIA_TEST_EXE||path.join(root,'dist/win-unpacked/PixelNest.exe');
const out=path.resolve(process.argv[2]||os.tmpdir());
fs.mkdirSync(out,{recursive:true});
const folder=fs.mkdtempSync(path.join(out,'key-check-'));
const keys=require('../renderer/js/keycap'),{UiohookKey}=require('uiohook-napi');
const art=keys.artwork(UiohookKey);
const expected={A:[14,17,17,31,17,17,17],D:[30,17,17,17,17,17,30],G:[14,17,16,23,17,17,14],
  '7':[31,1,2,4,8,8,8],ArrowRight:[0,4,2,31,2,4,0],Space:[0,0,0,0,17,31,0],'':[10,10,17,4,14,31,27]};
const proofs=process.argv.includes('--proof');
const profile={v:1,savedAt:Date.now(),settings:{guideVersion:require('../package.json').version,isle:false,mode:'mini',mainId:'qa',sound:false,quiet:true,sleepMode:{on:false},
  ambient:false,weather:'sun',autoQuiet:false},pets:[{id:'qa',name:'试验',born:Date.now(),species:'cat',coat:'orange',wild:false,
  traits:{},needs:{},affection:5,trust:50,rel:{},stats:{},memories:[],adapt:Array(24).fill(0)}],flags:{welcomed:1,onboard:9}};
if(process.argv.includes('--hedgehog'))Object.assign(profile.pets[0],{species:'hedgehog',coat:'brown'});
const data=path.join(folder,'PixelNest');
fs.mkdirSync(data);fs.writeFileSync(path.join(data,'save.json'),JSON.stringify(profile));
async function check(){
  const args=['--mute-audio','--use-angle=swiftshader','--enable-unsafe-swiftshader'];
  if(dev)args.push(root);
  const app=await _electron.launch({args,executablePath:exe,env:{...process.env,DESKTOPIA_QA_DIR:folder},timeout:90000});
  try{
    const page=await app.firstWindow();
    await page.waitForLoadState('domcontentloaded');
    const errors=[];
    page.on('pageerror',e=>errors.push(String(e)));
    await pollPage(page,()=>!!window.PP?.started,null,{polling:140,timeout:45000});
    const runtime=await app.evaluate(({app,BrowserWindow})=>({
      version:app.getVersion(),os:process.platform,packaged:app.isPackaged,data:app.getPath('userData'),
      visible:BrowserWindow.getAllWindows()[0].isVisible()}));
    assert.equal(runtime.visible,false);
    // macOS 临时目录的 /var 与 /private/var 可能是同一处，仍须验证真实路径一致。
    assert.equal(fs.realpathSync(runtime.data),fs.realpathSync(data));
    assert.equal(runtime.packaged,!dev);
    const send=(kind,packet)=>app.evaluate(({BrowserWindow},[kind,packet])=>{
      const w=BrowserWindow.getAllWindows()[0];if(w.isVisible())throw Error('测试窗意外显示');
      w.webContents.send(kind,packet);
    },[kind,packet]);
    const initial=await page.evaluate(()=>{
      PP.ui.closeAll();
      const {G,F}=PP,p=F.main(),settings=G.save.settings;
      if(G.isle||settings.mode!=='mini'||!settings.quiet)throw Error('未读到安静极简档');
      p.interrupt(true);
      Object.assign(p,{anim:'idle',eyes:'open',action:'idle',held:false,airborne:false,inDoor:false,
        inDen:false,isleHide:false,outing:null,petting:0,peek:false,sleeping:false,
        carry:null,wade:0,transit:false,target:null,bubble:null,lastBeat:null,edgePeek:null});
      p.run('idle',PP.ACTIONS.idle);
      p.x=G.W*.54;p.y=G.ground;
      F.keys.length=0;
      const raw={hidden:document.hidden,focus:document.hasFocus(),w:G.W,h:G.H};
      // 不抢占用户的前台焦点。后台、隐藏和焦点互斥分支只切换页面可见性值。
      window.stage=(hide=false,focus=false)=>{
        Object.defineProperty(document,'hidden',{configurable:true,value:hide});
        Object.defineProperty(document,'hasFocus',{configurable:true,value:()=>focus});
      };
      window.stage();
      window.events=[];
      const key=F.onKey;
      F.onKey=function(letter){
        const r=key.call(F,letter);
        const entry={letter,anim:p.anim,pose:p.leftBeat,bitmap:window.readInk()};
        window.events.push(entry);return r;
      };
      const c=document.createElement('canvas');c.width=G.W;c.height=G.H;
      const ctx=c.getContext('2d');
      window.readInk=()=>{
        const k=Math.min(4,Math.max(1,Math.round(.9*G.S*(p.scaleMul||1)))),pad=k===1?1:0;
        const rows=[0,0,0,0,0,0,0],rect=ctx.fillRect;
        ctx.fillRect=function(x,y,w,h){
          if(w===k&&h===k&&ctx.fillStyle==='#39293e'){
            const i=(x-pad)/k-3,j=(y-pad)/k-2;
            if(i>=0&&i<5&&j>=0&&j<7)rows[j]|=16>>i;
          }
          return rect.call(this,x,y,w,h);
        };
        try{F.render(ctx);}finally{ctx.fillRect=rect;}
        return rows;
      };
      return raw;
    });
    await send('window-hidden',false);
    const results=[];
    if(proofs)await page.evaluate(()=>{
      const {G,F}=PP,p=F.main();
      G.save.settings.size=4;p.x=Math.round(G.W*.5);p.y=G.ground;
      const tile=document.createElement('canvas');tile.width=306*3;tile.height=166*2;
      const layer=tile.getContext('2d');
      window.captureKey=i=>{
        layer.save();
        const x=i%3*306,y=Math.floor(i/3)*166;
        layer.fillStyle=['#465662','#ecd8bc','#c4d5cb','#c4d5cb','#465662','#ecd8bc'][i];
        layer.fillRect(x,y,306,166);
        layer.translate(x+153-Math.round(p.x),y+151-Math.round(p.y));
        p.render(layer);F.render(layer);layer.restore();
        return !!p._stamp.fine;
      };
      window.proof=()=>tile.toDataURL();
    });
    const key=async(code,letter,on=true,mod={})=>{
      const packet=art({keycode:UiohookKey[code],...mod},on);
      assert.equal(keys.read(packet),letter);
      const n=await page.evaluate(()=>window.events.length);
      await send('key',packet);
      await pollPage(page,n=>window.events.length>n,n,{polling:10,timeout:4000});
      const e=await page.evaluate(i=>{
        const e=window.events.at(-1);
        if(window.captureKey&&i<6)e.detailed=window.captureKey(i);
        return e;
      },results.length);
      if(proofs&&results.length<6)assert.equal(e.detailed,true);
      assert.equal(e.anim,'type');assert.equal(e.letter,letter);
      assert.deepEqual(e.bitmap,expected[letter],JSON.stringify(e));results.push(code);
    };
    await key('A','A');await key('D','D',true,{shiftKey:true});
    await key('Numpad7','7');await key('ArrowRight','ArrowRight');await key('Space','Space');
    await key('A','',false);await key('G','',true,{ctrlKey:true});await key('Unknown','');await key('G','G');
    if(proofs)fs.writeFileSync(path.join(out,'events.png'),Buffer.from((await page.evaluate(()=>window.proof())).split(',')[1],'base64'));
    await send('caps-off');
    await pollPage(page,()=>!window.readInk().some(Boolean),null,{polling:16,timeout:1000});
    for(const pair of [[true,false],[false,true]]){
      await page.evaluate(flags=>window.stage(...flags),pair);
      await send('key',1);await page.waitForTimeout(96);
      assert.equal(await page.evaluate(()=>window.events.length),results.length);
    }
    await page.keyboard.press('d');
    assert.equal(await page.evaluate(()=>window.events.length),results.length+1,'本窗口实体按键只落一次');
    const last=await page.evaluate(()=>window.events.at(-1));assert.equal(last.letter,'D');assert.deepEqual(last.bitmap,expected.D);
    const burst=['a','g','7','ArrowRight','Space','d','g','a','d'];
    for(const [i,code]of burst.entries()){
      await page.keyboard.press(code);
      const e=await page.evaluate(()=>window.events.at(-1)),letter=code.length===1?code.toUpperCase():code;
      assert.equal(e.letter,letter);assert.deepEqual(e.bitmap,expected[letter]);
      assert.equal(await page.evaluate(()=>window.events.length),results.length+i+2);
    }
    await page.evaluate(()=>{const t=document.createElement('textarea');t.id='qa-edit';document.body.append(t);t.focus();});
    await page.keyboard.press('a');
    assert.equal(await page.evaluate(()=>window.events.length),results.length+1+burst.length);
    await page.evaluate(()=>{const p=PP.F.main();p.say('跳过我');if(p.bubble)throw Error('安静时仍然闲聊');});
    // 失焦和锁屏会清空字形，爪子仍留在上一拍。切回的首键必须重新出现。
    // 固定时钟，不依赖测试机能否在 96ms 内往返两次。
    const focusBeat=await page.evaluate(()=>{
      const {F}=PP,p=F.main(),clock=Date.now;
      let now=clock()+180;
      Date.now=()=>now;
      try{
        F.onKey('A');const beat=p.leftBeat;
        window.dispatchEvent(new Event('blur'));
        const blank=!window.readInk().some(Boolean);
        now+=22;F.onKey('D');
        const resumed=window.readInk(),still=p.leftBeat===beat;
        now+=15;F.onKey('');const anonymous=window.readInk();
        now+=57;F.onKey('G');const returned=window.readInk();
        now+=4;F.onKey('A');const fresh=window.readInk();
        return {blank,still,resumed,anonymous,returned,fresh,switched:beat!==p.leftBeat};
      } finally { Date.now=clock; }
    });
    assert(focusBeat.blank&&focusBeat.still&&focusBeat.switched);
    assert.deepEqual(focusBeat.resumed,expected.D,'失焦后第一枚键帽丢失');
    assert.deepEqual(focusBeat.anonymous,expected['']);
    assert.deepEqual(focusBeat.returned,expected.G);
    assert.deepEqual(focusBeat.fresh,expected.A);
    // 将允许的所有实体键送到同一套画笔，数字区复用相同键面。只取测试窗的像素。
    const labels=[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789',
      'Comma','Period','Slash','Semicolon','Quote','BracketLeft','BracketRight','Backslash','Backquote',
      'Minus','Equal','NumpadAdd','NumpadMultiply',
      'Tab','Backspace','Space','Enter','ArrowLeft','ArrowUp','ArrowRight','ArrowDown'];
    const aliases={...Object.fromEntries(Array.from({length:10},(_,i)=>['Numpad'+i,String(i)])),
      NumpadEnter:'Enter',NumpadSubtract:'Minus',NumpadDecimal:'Period',NumpadDivide:'Slash'};
    const packets=[...labels,...Object.keys(aliases)].map(code=>{
      const transmitted=art({keycode:UiohookKey[code]},true);
      assert.equal(keys.read(transmitted),aliases[code]||code);
      return transmitted;
    });
    const matrix=await page.evaluate(({labels,packets,proofs})=>{
      const c=document.createElement('canvas');c.width=12*54;c.height=5*62;
      const g=c.getContext('2d'),data=[],clock=Date.now;
      let now=clock()+720;Date.now=()=>now;
      const {F}=PP;
      try{
        for(const [i,id] of packets.entries()){
          now+=127;
          F.onKey(PP.keycap.read(id));
          data.push(window.readInk());
          if(proofs&&i<labels.length){
            // 从游戏图层取最终的键帽像素。位置由画笔的画布变换给出。
            const pet=F.main(),x=(i%12)*54,y=Math.floor(i/12)*62;
            const stamp=g.fillRect;
            g.save();g.beginPath();g.rect(x,y,54,62);g.clip();
            g.fillStyle='#495966';g.fillRect(x,y,54,62);
            let captured=false;
            g.fillRect=function(...args){
              if(!captured&&g.fillStyle==='#39293e'&&args[1]===0){
                captured=true;
                const k=args[0],w=args[2]+k*2,h=args[3];
                g.setTransform(1,0,0,1,x+Math.floor((54-w)/2),y+Math.floor((62-h)/2));
              }
              return stamp.apply(g,args);
            };
            F.render(g);
            g.fillRect=stamp;g.restore();
            if(!captured||pet.anim!=='type')throw Error('无绘制指令 '+labels[i]);
          }
        }
      }finally{Date.now=clock;}
      return {data,url:proofs?c.toDataURL():null};
    },{labels,packets,proofs});
    const glyphRows=matrix.data.slice(0,labels.length);
    assert(glyphRows.every(a=>a.length===7&&a.some(Boolean)));
    assert.equal(new Set([...glyphRows,expected['']].map(a=>a.join('/'))).size,labels.length+1,'不同键面误用相同的字模');
    for(const [i,code] of Object.keys(aliases).entries())
      assert.deepEqual(matrix.data[labels.length+i],glyphRows[labels.indexOf(aliases[code])]);
    // 再逐一发送 Chromium 窗内的 code，对照另一条映射路径实际画出的像素。
    // 仅 Playwright 当前隐藏的临时窗口，不访问系统键盘，不启用外部按键。
    await page.evaluate(()=>{
      document.querySelector('#qa-edit').remove();
      document.activeElement?.blur();window.events.length=0;
    });
    const localKeys=[...labels,...Object.keys(aliases)];
    // Tab 是打开陪伴栏的真实快捷键，放到这轮的最后，接着实测栏内焦点。
    const codes=localKeys.map((id,i)=>({id,i})).sort((a,b)=>Number(a.id==='Tab')-Number(b.id==='Tab'));
    let sent=0;
    for(const {id,i}of codes){
      const code=/^[A-Z]$/.test(id)?'Key'+id:/^[0-9]$/.test(id)?'Digit'+id:id;
      await page.keyboard.press(code);
      const {event,count}=await page.evaluate(()=>({event:window.events.at(-1),count:window.events.length}));
      assert.equal(count,++sent,code+' 漏拍或重发');
      assert.equal(event.letter,aliases[id]||id,'本地键面不同 '+code);
      assert.deepEqual(event.bitmap,matrix.data[i],'两路像素不同 '+code);
    }
    const selected=()=>page.evaluate(()=>document.activeElement?.closest?.('.hoverbar button')?.dataset.h||'');
    const navigation=[await selected()];
    assert.equal(navigation[0],'expand');
    for(const code of ['ArrowRight','ArrowLeft','ArrowLeft','ArrowRight']){
      await page.keyboard.press(code);
      navigation.push(await selected());
      assert.equal(await page.evaluate(()=>window.events.length),sent,code+' 不应与工具栏重复响应');
    }
    assert.deepEqual(navigation,['expand','care','expand','planet','expand']);
    await page.keyboard.press('Escape');
    assert.equal(await selected(),'');
    if(process.argv.includes('--trace-clock'))await page.evaluate(()=>{
      const arm=window.setTimeout,now=performance.now.bind(performance);
      const t=now();window.oldTimers=[];window.realTicks=()=>Math.round(now()-t);
      window.setTimeout=(callback,ms,...args)=>arm(ms!==480?callback:()=>{
        window.oldTimers.push({ms:window.realTicks(),what:callback.name,seen:window.events.length});callback(...args);
      },ms,...args);
    });
    await page.keyboard.press('g');
    const afterBar=await page.evaluate(()=>window.events.at(-1));
    assert.equal(afterBar.letter,'G');assert.deepEqual(afterBar.bitmap,expected.G);
    if(proofs)fs.writeFileSync(path.join(out,'caps.png'),Buffer.from(matrix.url.split(',')[1],'base64'));
    // 独立短片只发送下面这组预定的按键。由游戏自己决定爪子、表情和键帽，时间按 25fps 前进。
    if(process.argv.includes('--sequence')){
      const dir=path.join(out,'frames');fs.mkdirSync(dir);
      const sample=new Map([[9,'KeyA'],[22,'KeyD'],[35,'Digit7'],[48,'ArrowRight'],[61,'Space'],[79,'KeyQ'],[85,'KeyW'],[91,'KeyE'],[97,'KeyR'],[111,'Backspace'],[124,'Enter']]);
      // 上一组的 G 在原生时钟里有清除回调。必须在换成逐帧时钟前取消它，
      // 否则模拟时钟的 clearTimeout 无权取消旧任务，录制到半途会抹掉下一键。
      await page.evaluate(()=>PP.F.clearCap());
      await page.clock.install({time:new Date(2030,4,14,10)});
      await page.clock.pauseAt(new Date(2030,4,14,10,0,5));
      const species=await page.evaluate(()=>{
        const {G,F}=PP,p=F.main();F.clearCap();
        p.interrupt(true);p.run('idle',PP.ACTIONS.idle);p.lastBeat=null;
        Object.assign(p,{x:G.W/2,y:G.ground,held:false,airborne:false,petting:0,peek:false,sleeping:false,
          carry:null,wade:0,transit:false,target:null,bubble:null,lastBeat:null,edgePeek:null});
        window.events=[];window.stage(false,true);
        const tile=document.createElement('canvas');tile.width=320;tile.height=174;
        const g=tile.getContext('2d');
        window.frame=()=>{
          g.fillStyle='#435361';g.fillRect(0,0,tile.width,tile.height);
          g.save();g.translate(160-Math.round(p.x),154-Math.round(p.y));p.render(g);F.render(g);g.restore();
          return [tile.toDataURL().split(',')[1],window.readInk(),!!p._stamp?.fine,window.events.length,p.keyPhase];
        };
        return p.d.species;
      });
      assert.equal(species,profile.pets[0].species);
      let count=0,pressed=-99,bitmap=null;
      const phases=new Set();
      for(let frame=0;frame<150;frame++){
        const key=sample.get(frame);
        if(key){
          await page.keyboard.press(key);
          const title=key.replace(/^Key|^Digit/,'');
          pressed=frame;count++;bitmap=matrix.data[localKeys.indexOf(title)];
          assert(bitmap,'没有参考键面 '+title);
        }
        const [png,shown,fine,n,phase]=await page.evaluate(()=>window.frame());
        assert.equal(n,count,'不应有额外节拍 '+frame);assert(fine,'未使用细稿 '+frame);
        if(frame-pressed<10&&String(shown)!==String(bitmap)){
          console.log('键帽现场',await page.evaluate(()=>{
            const {G,F}=PP,p=F.main();
            return {time:performance.now(),wall:window.realTicks?.(),old:window.oldTimers,
              tick:Date.now()-p.lastBeat,action:p.action,anim:p.anim,typing:G.user.typing,
              hidden:document.hidden,focus:document.hasFocus(),n:G.pets.length};
          }));
          assert.deepEqual(shown,bitmap,'显示键面不同 '+sample.get(pressed)+' '+frame);
        }
        if(frame-pressed>=13)assert(!shown.some(Boolean),'残留上一枚键 '+frame);
        if(phase!=null)phases.add(phase);
        fs.writeFileSync(path.join(dir,('000'+frame).slice(-3)+'.png'),Buffer.from(png,'base64'));
        await page.clock.runFor(40);
      }
      if(process.argv.includes('--trace-clock')){
        assert.deepEqual(await page.evaluate(()=>window.oldTimers),[],'上一组的原生时钟串入新片段');
      }
      assert.deepEqual([...phases].sort(),[0,1,2,3]);
      console.log({species,frames:150,keys:count,phases:phases.size});
    }
    const tray=await page.evaluate(()=>{
      const rows=PP.menuModel(null,true),ids=rows.filter(x=>x!=='-').map(x=>x.id||x.label||x.title);
      return {items:ids,length:ids.length,submenus:rows.filter(x=>Array.isArray(x.sub)).length};
    });
    assert.equal(tray.length,7);assert.equal(tray.submenus,2);
    assert.deepEqual(tray.items,['expand','planet','family','quiet','提醒与计时','设置与帮助','quit']);
    assert.deepEqual(errors,[]);
    return {runtime,initial,syntheticIPC:results,local:['KeyD','input ignored'],rapidLocal:burst.length,focusBeat,physical:packets.length,localVerified:localKeys.length,navigation,glyphs:labels.length,tray,errors};
  }finally{await app.close();}
}
check().then(x=>{fs.writeFileSync(path.join(folder,'result.json'),JSON.stringify(x,null,2));console.log(x);},e=>{console.error(e);process.exitCode=1;});
