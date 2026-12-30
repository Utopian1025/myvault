// 漫游时的随身设置。按钮和快捷键共用 island.js 的操作入口，标签页不影响存档。
(function(){
  'use strict';
  const P=window.PP;
  const tabs=['漫游','操作','画面','按键'];
  const shortcutGroups=[
    ['行走与视角',[['W A S D','前后左右'],['Shift','按住左或右 Shift 跑步'],['空格','跳跃，空中再按一次滑翔'],['Ctrl / C','按住蹲下或切换蹲姿'],['V','切换跟随、第一人称和俯瞰'],['滚轮','拉远或拉近，最近一档为第一人称'],['Alt','放开鼠标'],['R','回到可站立的位置']]],
    ['视窗与水晶球',[['拖动视角','按住按钮环看，单击复位'],['方窗边缘','拖动调整窗口大小'],['P','打开世界菜单，选择「水晶球」'],['滚轮','在球面上缩放水晶球'],['双击球面','展开世界，也可以按回车'],['回车 / Esc','切换途中折返']]],
    ['生活与互动',[['E / F','使用准星前的物品或设施'],['Y','更换主角'],['N','生活手记'],['B','进食'],['K','去咖啡角'],['J','品饮手里的咖啡'],['Z','坐下、躺下或起身']]],
    ['探索水陆',[['Tab / M','展开或收起地图'],['G','挑选旅行目的地'],['O','航图 · 自己飞或请人领航'],['L','对准水面选饵或收竿'],['空格','水中上浮'],['Ctrl / C','水中下潜'],['Shift','加速游泳'],['U','水中寻找近岸或泉口，再按取消'],['按住 I','跟游回岸，松开即停']]],
    ['回到桌面',[['Esc','先关地图或设置，漫游时收回桌面'],['P','打开或收起世界菜单'],['H','显示或收起按键说明'],['Q','收回桌面，保留地点']]]
  ];
  const button=(a,text,active,disabled=false,name='')=>'<button type="button" data-a="'+a+'"'+(active!=null?' aria-pressed="'+!!active+'"':'')+(name?' aria-label="'+name+'"':'')+(disabled?' disabled':'')+'>'+text+'</button>';
  const line=(label,controls,tip='')=>'<div class="roam-line"><span>'+label+'</span><div>'+controls+'</div>'+(tip?'<small>'+tip+'</small>':'')+'</div>';
  const toggle=(label,key,on,note)=>line(label,button(key,'<i aria-hidden="true"></i>'+(on?'已开':'已关'),!!on,false,label),note);
  const step=(label,keys,value,lo,hi,note)=>line(label,button(keys[0],'−',null,lo,'减小'+label)+'<strong>'+value+'</strong>'+button(keys[1],'+',null,hi,'增大'+label),note);
  function markup(o){
    const {s,tab=0,d,sp,si,se,precision,fpMouse,zoom,hero}=o;
    const options=tab===1?
      toggle('鼠标转头','mouse',fpMouse,fpMouse?'单击画面后随鼠标转向，按 Alt 释放。':'按住鼠标拖动，或把指针移到画面边缘。')+
      step('灵敏度',['sn','sp'],'×'+se,se<=o.sensMin,se>=o.sensMax)+
      toggle('反转左右','invx',s.fpInvX)+toggle('反转上下','invy',s.fpInvY)+
      line('拖动方向',button('drag',s.fpDrag==='grab'?'拖动画面':'转动镜头'),s.fpDrag==='grab'?'向左拖动查看右侧。':'向左拖动查看左侧。')+
      toggle('自动跳跃','ajump',s.fpAutoJump!==false,'行走时自动越过低矮障碍。')
      :tab===2?
      line('画风',button('qfine','精细',precision)+button('qpix','像素风',!precision))+
      (precision?line('清晰度',button('qauto','自动调节',s.fpAdaptive!==false)+button('qfull','固定高清',s.fpAdaptive===false),
        s.fpAdaptive===false?'锁定细腻画面，大屏幕上会增加显卡负担。':'连续掉帧时稍降分辨率，流畅后逐级恢复。'):'')+
      toggle('小地图','mini',s.fpMap!==false,'收起小地图后仍可按 Tab 查看大地图。')+
      toggle('按键说明','keys',s.fpKeysHide===false,'也可以按 H 切换。')
      :tab===3?
      shortcutGroups.map(([name,rows])=>'<section class="roam-keys"><h4>'+name+'</h4>'+rows.map(([key,action])=>'<div><kbd>'+key+'</kbd><span>'+action+'</span></div>').join('')+'</section>').join(''):
      '<div class="roam-companion"><canvas width="80" height="80" aria-hidden="true"></canvas><div><small>同行的伙伴</small><b>'+hero+'</b></div>'+button('actor','换主角')+'</div>'+
      line('视角',button('third','跟随',d>=.5&&!s.worldHigh)+button('god','俯瞰',!!s.worldHigh)+button('first','第一人称',d<.5))+
      '<div class="roam-steps">'+step('视野角度',['fovn','fovp'],zoom+'°',zoom<=50,zoom>=110,'视野越广，画面边缘的景物拉伸越明显。')+
      (d>=.5&&!s.worldHigh?step('跟随距离',['dn','dp'],d.toFixed(0),d<=4,d>=14):'')+
      step('移动速度',['slow','fast'],'×'+sp,si<=0,si>=o.speedMax,
        sp<1?'按 ＋ 调回 ×1。按住 Shift 跑步。':'按住 Shift 跑步，松开走路。')+'</div>'+
      '<div class="roam-actions">'+button('index','返回菜单')+button('leave','继续漫游')+'</div>';
    return '<section class="fpmenu roam-options" role="dialog" aria-label="游戏设置">'+
      '<header>'+P.littleArt('settings',28)+'<h3>游戏设置</h3>'+button('closeMenu','×',null,false,'关闭漫游设置')+'</header>'+
      '<nav aria-label="设置分类">'+tabs.map((text,i)=>button('roam'+i,text,i===tab)).join('')+'</nav>'+
      '<div class="roam-body">'+options+'</div></section>';
  }
  function mount(bar,d){
    const canvas=bar.querySelector('.roam-companion canvas');
    if(canvas){
      const avatar=P.CHART?.portrait(d);
      if(!avatar)return;
      const ctx=canvas.getContext('2d');
      const factor=68/Math.max(avatar.width,avatar.height);
      const w=Math.round(avatar.width*factor),h=Math.round(avatar.height*factor);
      ctx.imageSmoothingEnabled=false;
      ctx.drawImage(avatar,Math.round((80-w)/2),Math.round((80-h)/2),w,h);
    }
  }
  // 与手记同一套字。操作画在视口内，键帽与动词的明度不随场景变化。
  const font=size=>Math.round(size)+'px "Desktopia Ledger","Kaiti SC",KaiTi,"Microsoft YaHei",sans-serif';
  const capFont=size=>'600 '+Math.round(size)+'px "Segoe UI","Desktopia Ledger",sans-serif';
  function band(ctx,x,y,w,h,alert=false){
    x=Math.round(x);y=Math.round(y);
    P.COMPANION_HUD?.avoid(x,y,Math.ceil(w),Math.ceil(h));
    ctx.save();ctx.translate(x,y);
    // 两头留干刷，笔尖只占留白。图案和落字分开，收笔不能蹭到正文。
    const r=Math.min(10,h*.32,w*.13);
    ctx.beginPath();ctx.moveTo(r*.35,2.4);ctx.quadraticCurveTo(w*.45,-.9,w-r*.65,1);
    ctx.lineTo(w-1,1.4);ctx.lineTo(w-r*.37,4);ctx.lineTo(w,3.2);ctx.lineTo(w-2,h*.38);
    ctx.lineTo(w-.8,h*.35);ctx.lineTo(w-r*.52,h-3);ctx.lineTo(w-1,h-1.7);
    ctx.quadraticCurveTo(w*.58,h+.3,r*.4,h-1);ctx.lineTo(r*.65,h-3.2);
    ctx.lineTo(0,h-2.2);ctx.lineTo(r*.35,h*.61);ctx.lineTo(.4,h*.72);ctx.lineTo(r*.58,5);ctx.closePath();
    ctx.fillStyle=alert?'#79342ef5':'#213644f0';ctx.fill();
    ctx.strokeStyle=alert?'#f7d0a880':'#b5cec640';ctx.lineWidth=1;
    ctx.beginPath();ctx.moveTo(w*.16,2.5);ctx.quadraticCurveTo(w*.52,.7,w*.68,1.8);
    ctx.moveTo(w*.6,h-1.5);ctx.lineTo(w-9,h-2.6);ctx.stroke();ctx.restore();
  }
  function cap(ctx,key,cx,cy,w,h,size){
    ctx.beginPath();ctx.roundRect(Math.round(cx-w/2),Math.round(cy-h/2),w,h,[5,4,6,4]);
    ctx.fillStyle='#fbf3e2';ctx.fill();
    ctx.font=capFont(size);ctx.fillStyle='#76372e';ctx.textAlign='center';
    ctx.fillText(key,cx,cy+.2,w-3);
  }
  // 每份档只在首次主动展开时提醒一次。用户主动收起、恢复存档或有引导时不补播。
  let intro=null;
  function armHint(s,resume,crystal){
    intro=null;
    if(s.fpKeysHide!=null)return;
    s.fpKeysHide=true;
    if(!resume&&!crystal&&!teaching())intro={s};
  }
  function teaching(){
    return P.GUIDE?.active?.()||P.firstWalk?.active?.()||P.onboard?.waiting?.();
  }
  function firstHint(entry){
    if(!intro)return false;
    const now=performance.now();
    if(intro.entry==null){intro.entry=entry;intro.start=now;}
    if(intro.entry!==entry||intro.s.fpKeysHide!==true||teaching()||now-intro.start>=4250){
      intro=null;return false;
    }
    return true;
  }
  function keyLayout(w,h,withAction=false){
    if(withAction&&h<670)return {rows:1,pitch:24,size:13,height:34};
    const rows=h<360||w<395?3:h<520?4:5;
    const size=w<420?13:Math.round(Math.min(16,12+w/360));
    const pitch=size+10;
    return {rows,pitch,size,height:rows*pitch+14};
  }
  function prompt(ctx,x,y,w,h,{label,key,mouse,cup,bite,expanded,settled=false,inHands=false,follow=false,observing=false}){
    if(!label||w<92||h<53)return;
    const size=Math.max(w<315?14:15,Math.min(19,Math.round(Math.min(w,h)/35)));
    ctx.save();ctx.font=capFont(size-1);ctx.textBaseline='middle';
    const kh=size+8,kw=key?Math.max(kh,Math.ceil(ctx.measureText(key).width)+11):0;
    const inset=key?kw+20:15,available=Math.max(14,Math.floor(w-inset-30));
    ctx.font=font(size);
    const text=label.replace(/\s*[：·]\s*/g,' · ').trim();
    const lines=[text];
    let widest=Math.ceil(ctx.measureText(text).width);
    if(widest>available){
      // 优先在物件和动作之间换行，保留动作名与按键。名字使用输入框允许的任意 Unicode。
      const chars=Array.from(text);
      let split=0,i=0;
      for(;i<chars.length;i++){
        if(ctx.measureText(chars.slice(0,i+1).join('')).width>available)break;
        if(chars[i]==='·'||chars[i]==='，')split=i+1;
      }
      if(split<i*.47)split=i;
      lines[0]=chars.slice(0,split).join('').replace(/\s*·?\s*$/,'');
      let tail=chars.slice(split).join('').replace(/^\s*·?\s*/,'');
      if(ctx.measureText(tail).width>available){
        const suffix=tail.lastIndexOf(' · ');
        if(suffix>=0)tail=tail.slice(suffix+3);
        if(ctx.measureText(tail).width>available){
          const keep=Array.from(tail).slice(0,Math.max(2,Math.round(available*2/size)));
          while(keep.length&&ctx.measureText(keep.join('')+'…').width>available)keep.pop();
          tail=keep.join('')+'…';
        }
      }
      if(tail)lines.push(tail);
      widest=Math.ceil(Math.max(...lines.map(t=>ctx.measureText(t).width)));
    }
    const width=Math.min(w-12,inset+14+widest);
    // 最小实窗的三维区域只有 137 像素高。看奶牛时让出蹄子，字和键帽保持原尺寸。
    const closeWatch=observing&&!mouse&&h<176;
    const height=kh+(closeWatch?8:12)+(lines.length-1)*(size+4);
    const toast=document.querySelector('#ui>.toast[data-layer="3d"]:not(.out)');
    const notice=toast?y+h-toast.getBoundingClientRect().top+7:0;
    const pad=closeWatch?5:Math.round(Math.min(25,Math.max(7,h*.027)));
    const foot=Math.max(pad,notice,expanded?keyLayout(w,h,true).height+14:0);
    const bottom=h-height-foot;
    // 普通操作留在画幅下沿。只在指针挡住按钮时避开，移过实物不会追着鼠标到画面中央。
    const right=follow&&!mouse&&!cup&&!settled&&width<w*.326;
    const dx=right?w-width-Math.round(w*.044):Math.round((w-width)/2);
    let dy=bottom;
    if((cup||inHands)&&(h<405||bottom<h*.79||cup))dy=Math.max(6,Math.min(22,h*.034));
    if(mouse&&mouse[0]>dx-10&&mouse[0]<dx+width+10&&mouse[1]>dy-10&&mouse[1]<dy+height+10){
      dy=Math.min(bottom,mouse[1]-height-14);
    }
    const left=x+Math.max(6,Math.min(w-width-6,dx));
    const top=y+Math.round(Math.max(6,Math.min(dy,bottom)));
    const cy=top+height/2;
    band(ctx,left,top,width,height,bite);
    if(key)cap(ctx,key,left+11+kw/2,cy,kw,kh,size-1);
    ctx.font=font(size);ctx.fillStyle='#fffaf0';ctx.textAlign='left';
    lines.forEach((t,i)=>ctx.fillText(t,left+inset,cy+.5+(i-(lines.length-1)/2)*(size+4),width-inset-10));
    ctx.restore();
  }
  function keys(ctx,x,y,w,h,{expanded,swim,dest,cup,look,withAction=false}){
    if(document.querySelector('#ui>.toast[data-layer="3d"]:not(.out)'))return;
    const tiny=w<275||h<185;
    if(tiny&&!expanded)return;
    ctx.save();ctx.textBaseline='middle';
    if(!expanded||tiny||keyLayout(w,h,withAction).rows===1){
      // 缩成一行时优先保留行走、起跑和 H，不挤占准星处的物件说明。
      const compact=w<325;
      const row=[['WASD',swim?'游动':'移动'],['Shift',swim?'加速':compact?'跑步':'按住跑步']];
      if(w>=430&&expanded)row.push(['空格',swim?'上浮':'跳跃']);
      row.push(['H',expanded?'收起按键':'按键说明']);
      const size=compact?12:13,gap=w<255?4:compact?8:14;
      const cells=row.map(([k,t])=>{
        ctx.font=capFont(size-1);
        const kw=Math.max(19,Math.ceil(ctx.measureText(k).width)+8);
        ctx.font=font(size);
        return {k,t,kw,w:kw+5+Math.ceil(ctx.measureText(t).width)};
      });
      const span=()=>cells.reduce((n,c)=>n+c.w,22+gap*(cells.length-1));
      if(span()>w-8)cells.pop();
      if(span()>w-8)cells.shift();
      const width=span(),left=x+Math.round((w-width)/2),top=y+h-41;
      band(ctx,left,top,width,34);
      let at=left+11;
      for(const c of cells){
        cap(ctx,c.k,at+c.kw*.5,top+17,c.kw,20,size-1);
        ctx.font=font(size);ctx.textAlign='left';ctx.fillStyle='#fffaf0';ctx.fillText(c.t,at+c.kw+5,top+17,c.w-c.kw-5);
        at+=c.w+gap;
      }
    }else{
      // 完整按键表留在 P。这里只列当前水陆状态下的高频操作。
      const {rows,pitch,size,height}=keyLayout(w,h);
      const first=swim?[['WASD','游动'],['Shift','按住加速'],['空格','上浮'],['C / Ctrl','下潜'],['Tab','地图']]:
        [['WASD','移动'],['Shift','按住跑步'],['空格','跳 / 再按滑翔'],['E / F','互动'],['R','脱困']];
      const second=swim?
        [['U',dest?'找岸':'找池口'],['按住 I',dest?'跟游上岸':'游回浅滩'],['Q','收回桌面']]:
        [['G','传送门'],[cup?'J':'K',cup?'喝一口':'咖啡角'],look?look==='lock'?['单击','锁定视角']:['移至边缘','转动视角']:['V','切换视角']];
      if(rows<4&&!swim)first[2][1]='跳跃';
      second.length=rows-2;
      second.push(['P','世界菜单'],['H','收起按键']);
      const width=Math.min(w-16,size*24+36);
      const top=y+h-height-8,left=x+8,step=(width-16)/2;
      band(ctx,left,top,width,height);
      for(const [c,col] of [first,second].entries())for(let i=0;i<rows;i++){
        const [k,t]=col[i],xx=left+11+step*c,cy=top+7+(i+.5)*pitch;
        const kw=Math.min(Math.round(step*.4),size*4+4);
        cap(ctx,k,xx+kw/2,cy,kw,pitch-4,size-2);
        ctx.font=font(size);ctx.textAlign='left';ctx.fillStyle='#fffaf0';ctx.fillText(t,xx+kw+7,cy+.5,step-kw-12);
      }
    }
    ctx.restore();
  }
  P.ROAM_SETTINGS={markup,mount,font,prompt,keys,band,cap,armHint,firstHint};
})();
