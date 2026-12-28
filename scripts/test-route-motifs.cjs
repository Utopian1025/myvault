// 只测传送门内真实 DOM 布局，可达性与引路参数。动作与走路见 test-field-journey 和 test-wharf-pass。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const out=process.argv[2]&&path.resolve(process.argv[2]);
if(out)fs.mkdirSync(out,{recursive:true});
const opts={viewport:{width:1096,height:732},setup:page=>page.addInitScript(()=>{window.requestAnimationFrame=()=>0;})};
runPlaytest(async page=>{
  let checks=0,presses=0;const failures=[];
  const shot=async name=>{if(out)await page.screenshot({path:path.join(out,name+'.png')});};
  for(const [width,height] of [[320,220],[350,342],[384,271],[472,390],[535,427],[655,493],[896,563],[1080,696],[1520,900]]){
    await page.setViewportSize({width,height});
    await page.waitForFunction(()=>PP.G.W===innerWidth&&PP.G.H===innerHeight,null,{polling:18,timeout:21000});
    for(const place of ['metro','forest','coffee','academy','brook']){
      const report=await page.evaluate(async place=>{
        const P=PP,R=P.ROUTES;
        P.hud.close();P.G.isle=true;
        const errors=[];
        if(place==='brook'){
          const pool=P.ANGLING.feeding()[innerWidth%3];
          if(!pool)throw Error('缺少鱼群');
          const item=P.FISHDEX.BAIT[pool.bait].item;
          for(const t of Object.values(P.FISHDEX.BAIT))if(P.econ.has(t.item))P.econ.give(t.item,-1);
          if(!P.econ.give(item,1))throw Error('饵料放入失败');
        }
        window.ports=[];
        const root=R.open({current:null,selected:place,choose(){},preview(){},go:(id,goal)=>{ports.push([id,goal?.address??goal?.site?.pk]);}});
        await document.fonts.ready;
        await Promise.all([...root.querySelectorAll('img')].map(i=>i.decode()));
        await Promise.all(root.getAnimations({subtree:true}).filter(a=>/unseal/.test(a.animationName)).map(a=>a.finished.catch(()=>null)));
        const roll=root.getBoundingClientRect(),article=root.querySelector('article'),area=article.getBoundingClientRect();
        if(roll.left<-.55||roll.top<-.55||roll.right>innerWidth+.55||roll.bottom>innerHeight+.55)errors.push('window '+[roll.x,roll.y,roll.width,roll.height]);
        let clicks=0;
        function check(x,scroll=false){
          if(x.hidden||x.disabled||!x.getClientRects().length)return;
          const list=x.closest('.rt-list');
          if(scroll&&list){
            const r=x.getBoundingClientRect(),b=list.getBoundingClientRect();
            list.scrollTop+=r.top+r.height/2-b.top-b.height*.5;
          }
          const r=x.getBoundingClientRect();
          if(x.scrollWidth>x.clientWidth+1||x.scrollHeight>x.clientHeight+2)errors.push('content '+x.innerText+' '+[x.scrollWidth-x.clientWidth,x.scrollHeight-x.clientHeight]);
          const cx=r.left+r.width/2,cy=r.top+r.height/2;
          const top=document.elementFromPoint(cx,cy);
          if(!x.contains(top))errors.push('hit '+x.innerText.slice(0,12)+' by '+top?.className);
          if(x.closest('article')&&(r.top<area.top-1||r.bottom>area.bottom+1))errors.push('clipped '+x.innerText);
          clicks++;
        }
        if(place!=='metro'&&root.querySelector('[data-quarter],[data-stop]'))errors.push('港镇门牌误入 '+place);
        for(const x of root.querySelectorAll('button'))if(!x.closest('.rt-list'))check(x);
        for(const x of root.querySelectorAll('.rt-list [data-dest]'))check(x,true);
        if(place==='metro'){
          const found=new Set();
          for(const tab of root.querySelectorAll('[data-quarter]')){
            check(tab);
            tab.click();
            for(const b of root.querySelectorAll('[data-stop]')){
              check(b,true);found.add(+b.dataset.stop);
            }
          }
          if(found.size!==22)errors.push('stops '+found.size);
          root.querySelector('[data-quarter=work]').click();
        }
        root.querySelector('.rt-list').scrollTop=0;
        const img=root.querySelector('article img').getBoundingClientRect();
        if(innerHeight>342&&img.height<52)errors.push('photo '+Math.round(img.height));
        const route=R.outing(place),goal=route?.goal;
        return {roll:[roll.width,roll.height],img:img.height,errors,clicks,go:route?.title||'',target:goal?.address??goal?.site?.pk};
      },place);
      checks+=report.clicks;
      if(report.errors.length)failures.push([width,height,place,report.errors.slice(0,5)]);
      if(![655,896].includes(width)&&['metro','forest'].includes(place))await shot(place+'-'+width);
      if(report.go){
        await page.focus('.routebook .rt-hike');
        await page.keyboard.press('e');
        const result=await page.evaluate(()=>ports);
        const target=report.target;
        const valid=place==='brook'?['pier','willow','maple'].includes(target):Number.isFinite(target);
        if(result.length!==1||result[0][0]!==place||result[0][1]!==target||!valid)failures.push([width,place,'route',result]);
        presses++;
      }else await page.evaluate(()=>PP.hud.close());
    }
  }
  if(out)fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({checks,presses,failures},null,2));
  assert(!failures.length,JSON.stringify(failures.slice(0,7)));
  return {checks,presses};
},opts).catch(err=>{console.error(err);process.exitCode=1;});
