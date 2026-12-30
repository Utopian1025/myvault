// node scripts/test-tide-ticket.cjs out
// 独立检查桌面小窗、方窗与全屏。真实字体和地图，只在改变窗口大小时重新布局。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs'),out=process.argv[2];
fs.mkdirSync(out,{recursive:true});
runPlaytest(async page=>{
  const rows=await page.evaluate(async()=>{
    const P=PP,T=P.TIDEWAY,R=P.TIDE_RIDE;
    const c=document.createElement('canvas'),g=c.getContext('2d');
    const dark='#3e4c54';
    const rows=[],condensed=[];
    const fill=g.fillText;
    g.fillText=function(s,x,y,max){
      const natural=this.measureText(s).width;
      if(Number.isFinite(max)&&max<.88*natural)condensed.push({s,x,y,max,natural,font:this.font});
      return fill.apply(this,arguments);
    };
    const draw=(w,h,f)=>{
      c.width=w;c.height=h;g.fillStyle=dark;g.fillRect(0,0,w,h);
      P.TIDE_TICKET.paint(g,f,w,h);
    };
    const st=T.stop('home'),r=R.start(st);r.selecting=true;
    draw(932,622,r);await document.fonts.ready;
    const dims=[[240,240],[292,292],[369,369],[478,478],[553,337],[567,349],[613,359],[631,396],[682,401],[617,511],[1022,659],[1536,864],
      [240,500],[309,342],[449,291],[541,320],[542,321],[562,322],[567,313],[691,320],[786,329],[856,356],[954,377],[1024,321],[1263,372]];
    for(const [w,h] of dims)for(const mode of ['choice','seat','run','gate','return','toLake','moving','keyboard']){
      const f=R.start(st);f.view='eyes';
      if(mode!=='gate'){
        for(let i=0;i<1900&&f.sit<1;i++)R.step(f,1/30);
        if(f.sit!==1)throw Error('未入座 '+mode);
      }
      if(mode==='choice'||mode==='toLake'||mode==='keyboard'){
        f.selecting=true;
        if(mode==='keyboard'){f.ticketKeys=true;f.option=T.stop('lake');}
        if(mode==='toLake')f.option=T.stop('lake');
      }
      if(mode==='return'||mode==='moving'||mode==='run'){
        for(let i=0;i<1900&&!f.moving;i++)R.step(f,1/30);
        if(!f.moving)throw Error('未发车 '+mode);
      }
      if(mode==='return'||mode==='moving'){
        for(let i=0;i<367;i++)R.step(f,1/30);
        f.selecting=true;
        f.option=mode==='return'?st:T.stop('beach');
      }
      if(mode==='run'){
        R.step(f,f.leg.run.duration-2);f.goal=f.next.key;
      }
      condensed.length=0;draw(w,h,f);
      const actions=f.areas.map(a=>a[4]);
      const issues=[],overlap=([x,y,a,b],[u,v,w,h])=>Math.min(x+a,u+w)-Math.max(x,u)>1&&Math.min(y+b,v+h)-Math.max(y,v)>1;
      for(const [j,p] of f.areas.entries()){
        if(p[0]<-1||p[1]<-1||p[0]+p[2]>w+1||p[1]+p[3]>h+1)issues.push(p);
        // 整行、顶部菜单和行车按钮必须始终可点。图钉标题另算，有完整的同名行。
        if((!f.selecting||!p[4].startsWith('to:')||j>=f.areas.length-6)&&(p[2]<24||p[3]<24))issues.push(['过小',p]);
        const other=f.areas.slice(j+1).find(a=>p[4]!==a[4]&&overlap(p,a));
        if(other)issues.push([p,other]);
      }
      // 按岛钮的实际位置反推出投影，不能让轨道被小窗图题擦断。
      if(f.selecting&&w>=542&&h>=321){
        const targets=f.areas.filter(a=>a[4].startsWith('to:'));
        const point=id=>targets.find(a=>a[4]==='to:'+id);
        const home=point('home'),sea=point('sea');
        const scale=(sea[0]-home[0])/(T.stop('sea').island.x-T.stop('home').island.x);
        const x0=home[0]+home[2]*.5-scale*T.stop('home').island.x;
        const y0=home[1]+home[3]*.5-scale*T.stop('home').island.y;
        for(const [x,y,W,H,name] of targets.slice(0,-6).filter((_,i)=>i%2===1)){
          const hit=T.line.find(p=>{
            const a=x0+scale*p.x,b=y0+scale*p.y;
            return a>x&&a<x+W&&b>y&&b<y+H;
          });
          if(hit)issues.push(['站名遮住行车线',name]);
        }
      }
      rows.push({w,h,mode,actions,issues,condensed:[...condensed],img:c.toDataURL().split(',')[1]});
    }
    return rows;
  });
  const names=new Set();
  for(const row of rows){
    const id=row.mode+'-'+row.w;
    row.file=id+(names.has(id)?'x'+row.h:'')+'.png';names.add(id);
    fs.writeFileSync(path.join(out,row.file),Buffer.from(row.img,'base64'));
    delete row.img;
  }
  fs.writeFileSync(path.join(out,'tickets.json'),JSON.stringify(rows));
  for(const row of rows){
    const expected=['choice','return','toLake','moving','keyboard'].includes(row.mode)?['to:home','to:brook','to:lake','to:sea','to:beach','to:metro','planet','exit','map']:['view','map',row.mode==='gate'?'return':'swap'];
    assert(expected.every(k=>row.actions.includes(k)),'按钮缺失 '+JSON.stringify(row));
    assert(!row.issues.length,'控件遮挡 '+JSON.stringify(row));
    assert(!row.condensed.length,'文字横向挤压过多 '+JSON.stringify(row));
  }
  // 同一条正式响应路径。先用鼠标掠过再按键盘，防止明明预览湿地，按 Enter 却去溪湾。
  const input=await page.evaluate(()=>{
    const P=PP,T=P.TIDEWAY,R=P.TIDE_RIDE,results=[];
    const assert=(yes,msg)=>{if(!yes)throw Error(msg);};
    const a=document.createElement('canvas'),g=a.getContext('2d');
    const before=P.G.save.settings.tideJourney;
    try{
      for(const [w,h] of [[240,240],[292,292],[542,321],[553,337],[631,396],[786,461],[1022,659]]){
        a.width=w;a.height=h;
        const fp={keys:new Set(),p:P.mainPet()||{d:{id:'试乘'}}};
        const trip=P.TIDE_TRIP.create({fp:()=>fp,id:()=>null,tools(){}});
        const mount=()=>{
          const f=fp.rail=R.start(T.stop('home'));
          f.view='eyes';for(let j=0;f.sit<1&&j<1900;j++)R.step(f,1/30);
          assert(f.sit===1,'没有坐到指定位置');
          trip.press('KeyM');draw();return f;
        };
        const draw=()=>P.TIDE_TICKET.paint(g,fp.rail,w,h);
        const aim=([x,y,w,h])=>[x+w*.5,y+h*.5];
        const areas=(f,key)=>f.areas.filter(x=>x[4]==='to:'+key);
        const wide=w>=542&&h>=321;
        for(const station of T.stops){
          const k=station.key,op='to:'+k;
          for(let j=0;j<(wide?3:1);j++){
            const f=mount(),spots=areas(f,k);
            assert(spots.length===(wide?3:1),w+' '+op+' 图钉或站名缺失');
            const point=aim(spots[j]);
            trip.hover(...point,w,h);draw();
            assert(f.option===station&&f.selecting&&!f.goal&&!f.leaving,'预览改了车程 '+k);
            trip.pointer(...point);
            assert(!f.selecting&&(k==='home'?f.leaving:f.goal===k),'点击未前往 '+w+' '+k);
            const saved=R.save(f),again=R.restore(saved);
            assert(again&&again.goal===f.goal&&again.leaving===f.leaving&&!('hot' in saved)&&!('ticketAt' in saved)&&!('ticketKeys' in saved),'票面污染存档');
            results.push({w,h,op,area:j,point});
          }
        }
        const old=mount(),xy=aim(areas(old,'lake').at(-1));
        // 新画面还没收到动画回调，旧字所在的位置已经不再有指令。
        trip.press('Escape');trip.pointer(...xy);
        assert(!old.goal&&!old.selecting,'收票后旧热区仍改去向');
        draw();
        const prev=aim(old.areas.find(x=>x[4]==='view'));
        trip.press('KeyM');trip.pointer(...prev);
        assert(old.selecting&&old.view==='eyes','展开票时仍能点击旧的视角键');
        const f=mount();
        trip.hover(...aim(areas(f,'lake').at(-1)),w,h);
        assert(f.option.key==='lake'&&!f.goal,'鼠标预览未生效');
        trip.press('ArrowUp');draw();
        assert(f.option.key==='sea'&&!f.hot&&f.ticketKeys,'键盘未接管鼠标');
        trip.hover(...aim(areas(f,'sea').at(-1)),w,h);
        assert(!f.ticketKeys&&f.option.key==='sea','指针回到同一行仍提示回车');
        trip.press('Enter');
        assert(f.goal==='sea'&&!f.selecting,'确认的车次与题图不一致');
        trip.press('KeyM');trip.press('Escape');
        assert(!f.selecting&&f.goal==='sea','收起车票改了行程');
        trip.press('KeyM');trip.press('Digit6');
        assert(f.goal==='lake'&&!f.selecting,'数字选站失败');
        draw();trip.pointer(...aim(f.areas.find(x=>x[4]==='view')));
        assert(f.view==='chase','切换视角缺失');
        const mark=mount();
        trip.press('Escape');
        for(let j=0;!mark.moving&&j<1200;j++)R.step(mark,1/30);
        assert(mark.moving,'收票后没有发车');
        for(let i=0;i<145;i++)R.step(mark,1/30);
        draw();assert(mark.areas.length===1&&mark.areas[0][4]==='map','安静车窗挡景');
        trip.hover(w*.5,h-10,w,h);draw();
        assert(mark.areas.some(b=>b[4]==='view'),'手动召回面板失败');
        trip.press('KeyM');trip.press('Digit1');
        assert(mark.goal==='home'&&!mark.selecting,'驶离后没有记录折返');
        results.push({w,h,keys:true,quiet:true,reverse:true});
      }
      return results;
    }finally{
      if(before===undefined)delete P.G.save.settings.tideJourney;else P.G.save.settings.tideJourney=before;
    }
  });
  fs.writeFileSync(path.join(out,'input.json'),JSON.stringify(input));
  // 有岛形的全图另存，区别于尚未读到远岛时只显示岸线预估的布局测试。
  const pictures=await page.evaluate(async()=>{
    const P=PP,T=P.TIDEWAY,R=P.TIDE_RIDE,A=P.AIRWAYS;
    const c=document.createElement('canvas'),g=c.getContext('2d'),shots=[];
    c.width=900;c.height=549;
    await A.warm('home');
    if(A.shells.size!==A.all.length)throw Error('没有取得实际群岛轮廓');
    for(const st of T.stops){
      const f=R.start(T.stop('metro'));f.option=st;f.selecting=true;
      g.fillStyle='#304458';g.fillRect(0,0,c.width,c.height);
      P.TIDE_TICKET.paint(g,f,c.width,c.height);
      shots.push([st.key,c.toDataURL().split(',')[1]]);
    }
    P.TIDE_TICKET.release();
    return shots;
  });
  for(const [k,data] of pictures)fs.writeFileSync(path.join(out,'preview-'+k+'.png'),Buffer.from(data,'base64'));
  return {layouts:rows.length,input:input.length,previews:pictures.length};
},{nativeGPU:false,setup:p=>p.addInitScript(()=>window.requestAnimationFrame=()=>0)})
.catch(e=>{console.error(e);process.exitCode=1;});
