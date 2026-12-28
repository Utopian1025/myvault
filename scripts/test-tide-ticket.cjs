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
    const rows=[];
    const draw=(w,h,f)=>{
      c.width=w;c.height=h;g.fillStyle=dark;g.fillRect(0,0,w,h);
      P.TIDE_TICKET.paint(g,f,w,h);
    };
    const st=T.stop('home'),r=R.start(st);r.selecting=true;
    draw(932,622,r);await document.fonts.ready;
    const bg=new Image();bg.src=P.VELLUM;await bg.decode();
    const dims=[[240,240],[292,292],[369,369],[478,478],[553,337],[567,349],[613,359],[631,396],[682,401],[617,511],[1022,659],[1536,864]];
    for(const [w,h] of dims)for(const mode of ['choice','seat','run','gate','return','toLake','moving']){
      const f=R.start(st);f.view='eyes';
      if(mode!=='gate')while(f.sit<1)R.step(f,1/30);
      if(mode==='choice'||mode==='toLake'){
        f.selecting=true;
        if(mode==='toLake')f.option=T.stop('lake');
      }
      if(mode==='return'||mode==='moving'){
        while(!f.moving)R.step(f,1/30);
        for(let i=0;i<367;i++)R.step(f,1/30);
        f.selecting=true;
        f.option=mode==='return'?st:T.stop('beach');
      }
      if(mode==='run'){
        while(!f.moving)R.step(f,1/30);
        R.step(f,f.leg.run.duration-2);f.goal=f.next.key;
      }
      draw(w,h,f);
      const actions=f.areas.map(a=>a[4]);
      const issues=[],overlap=([x,y,a,b],[u,v,w,h])=>Math.min(x+a,u+w)-Math.max(x,u)>1&&Math.min(y+b,v+h)-Math.max(y,v)>1;
      for(const [j,p] of f.areas.entries()){
        if(p[0]<-1||p[1]<-1||p[0]+p[2]>w+1||p[1]+p[3]>h+1)issues.push(p);
        const other=f.areas.slice(j+1).find(a=>p[4]!==a[4]&&overlap(p,a));
        if(other)issues.push([p,other]);
      }
      rows.push({w,h,mode,actions,issues,img:c.toDataURL().split(',')[1]});
    }
    return rows;
  });
  for(const row of rows){
    fs.writeFileSync(path.join(out,row.mode+'-'+row.w+'.png'),Buffer.from(row.img,'base64'));
    delete row.img;
  }
  fs.writeFileSync(path.join(out,'tickets.json'),JSON.stringify(rows));
  for(const row of rows){
    const expected=['choice','return','toLake','moving'].includes(row.mode)?['to:home','to:brook','to:lake','to:sea','to:beach','to:metro','planet','exit','map']:['view','map',row.mode==='gate'?'return':'swap'];
    assert(expected.every(k=>row.actions.includes(k)),'按钮缺失 '+JSON.stringify(row));
    assert(!row.issues.length,'控件遮挡 '+JSON.stringify(row));
  }
  return rows.length;
},{nativeGPU:false,setup:p=>p.addInitScript(()=>window.requestAnimationFrame=()=>0)})
.catch(e=>{console.error(e);process.exitCode=1;});
