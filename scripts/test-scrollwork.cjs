// 卷轴的边界与输入检查。页面内容、走路、交易另用真实场景脚本逐项覆盖。
const {runPlaytest}=require('./playtest-browser.cjs'),assert=require('node:assert/strict');
const opts={viewport:{width:940,height:688},async setup(page){await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});}};
runPlaytest(async page=>{
  let count=0,letters=0,plain=0;
  for(const reduced of ['reduce','no-preference']){
    await page.emulateMedia({reducedMotion:reduced});
    for(const [w,h] of [[350,342],[472,390],[785,527],[940,688],[1280,720],[1680,1050]]){
      await page.setViewportSize({width:w,height:h});
      const n=await page.evaluate(async ({w,h,reduced})=>{
        const P=PP,check=(v,s)=>{if(!v)throw Error([w,h,reduced,s].join('/'));};
        P.G.isle=true;P.G.W=w;P.G.H=h;
        const ui=document.getElementById('ui'),S=P.SCROLLWORK;
        check(S,'未载入纸卷组件');
        const bottom=Math.min(P.G.H,P.safeB?.()||h);
        const results=[];
        for(const [j,type] of ['coffee-book','vl-leaf','seedpick','routebook','metro-book','harbor-life','herb-page','souvenir-book','journal-book','actor-book','ecopanel','desk-leaf','seedpick tidepick','settings-folio','paper-leaf','portrait-book'].entries()){
          const el=document.createElement('section');
          el.className=(type==='herb-page'?'panel ':'orb-pop ')+type;
          if(['desk-leaf','herb-page','settings-folio','portrait-book'].includes(type))el.dataset.folio='letter';
          const m=[5,13,26][j%3];
          el.style.cssText='position:fixed!important;left:'+m+'px!important;top:'+m+'px!important;'+
            'height:'+(bottom-2*m)+'px!important;width:'+(w-2*m)+'px!important;max-height:none!important;max-width:none!important;'+
            'transform:none!important;display:block!important;zoom:1!important;box-sizing:border-box!important;overflow:auto!important';
          el.innerHTML='<button type="button" style="position:absolute;top:44px;left:30px;height:34px;width:100px">翻到背面</button><p style="height:1300px"></p>';
          ui.append(el);S.bind(el);
          const paper=ui.querySelector('.scrollwork');
          // 独立书页已自带装订，不应再套第二份纸卷或拦截输入。与真实窗口分开复核装饰层。
          if(['coffee-book','vl-leaf','metro-book','harbor-life','ecopanel','seedpick tidepick','settings-folio','paper-leaf','portrait-book'].includes(type)){
            check(!paper&&!el.dataset.scroll,type+' 重复卷端');
            for(const a of el.getAnimations())a.finish();
            const key=el.querySelector('button'),r=key.getBoundingClientRect();
            check(key===document.elementFromPoint(r.x+r.width*.5,r.y+r.height*.5),type+' 挡键');
            el.scrollTop=154;S.place();
            check(el.scrollTop>0&&!ui.querySelector('.scrollwork'),type+' 滚动后重复卷端');
            el.remove();await Promise.resolve();
            results.push(0);continue;
          }
          if(!paper)throw Error('漏掉纸卷 '+type);
          check(paper.inert&&paper.getAttribute('aria-hidden')==='true',type+' 可获取焦点');
          const checkPos=()=>{
            const ends=[...paper.querySelectorAll('svg')];
            check(ends.length===2,type+' 卷端数量 '+ends.length);
            const r=el.getBoundingClientRect(),a=ends[0].getBoundingClientRect(),b=ends[1].getBoundingClientRect();
            check(a.y>=-.51&&b.bottom<=bottom+.51&&Math.abs(r.left-a.left)<1&&Math.abs(r.right-a.right)<1&&
              a.bottom>=r.top-1&&b.top<=r.bottom+1,type+' 卷端越界 '+JSON.stringify([a,b,r,bottom]));
            check(a.bottom-r.y<6&&r.bottom-b.top<6,type+' 卷在正文上');
            for(const node of paper.querySelectorAll('svg,path'))check(getComputedStyle(node).pointerEvents==='none','遮住点击');
          };
          check(+getComputedStyle(el).opacity>=.3,type+' 刚打开就会吞下首个按键');
          const a=getComputedStyle(paper).animationName;
          check(reduced==='reduce'?a==='none':a==='unseal-roll','减少动态效果 '+type+' '+a);
          const animations=[el,paper].map(q=>q.getAnimations().find(a=>/^unseal-/.test(a.animationName)));
          // 在首帧和折痕铺平前检验四角。即使还在舒展，下沿按钮也不能把按键交给背后的场景。
          if(reduced!=='reduce'){
            check(animations.every(Boolean),'缺开卷动画 '+type);
            for(const t of [0,34,87,133,180]){
              for(const anim of animations){anim.pause();anim.currentTime=t;}
              const q=el.getBoundingClientRect(),s=paper.getBoundingClientRect();
              const style=getComputedStyle(el);
              const depth=+style.getPropertyValue('--sw-depth');
              check(depth>=.58&&depth<=1&&Math.abs(s.height-depth*q.height)<1.4,type+' 开卷错层 '+t+' '+[s.height,q.height,depth]);
              check(style.clipPath==='none','纸面裁掉按键 '+type);
              for(const x of [.13,.88])for(const y of [.08,.91]){
                const pick=document.elementFromPoint(q.left+q.width*x,q.top+q.height*y);
                check(el===pick||el.contains(pick),type+' 开卷中点击穿透 '+[t,x,y,pick?.className,pick?.tagName,q.x,q.y,q.width,q.height,style.pointerEvents]);
              }
            }
          }
          for(const q of [el,paper])for(const anim of q.getAnimations())anim.finish();
          checkPos();
          const b=el.querySelector('button'),r=b.getBoundingClientRect();
          check(b===document.elementFromPoint(r.x+r.width*.5,r.y+r.height*.5),type+' 点击被挡');
          const markup=paper.innerHTML;
          el.scrollTop=371;S.place();checkPos();check(markup===paper.innerHTML,type+' 滚动时反复生成');
          el.style.setProperty('left',(m+2)+'px','important');
          await Promise.resolve();S.place();checkPos();
          el.remove();await Promise.resolve();
          check(!ui.querySelector('.scrollwork'),type+' 关闭后残留');
          results.push(1);
        }
        return results;
      },{w,h,reduced});
      count+=n.length;letters+=n.filter(Boolean).length;plain+=n.filter(v=>!v).length;
    }
  }
  assert.equal(count,192);assert.equal(letters,84);assert.equal(plain,108);return {count,letters,plain};
},opts).catch(e=>{console.error(e);process.exitCode=1;});
