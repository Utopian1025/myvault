// 漫游时的随身设置。按钮和快捷键共用 island.js 的操作入口，标签页不影响存档。
(function(){
  'use strict';
  const P=window.PP;
  const tabs=['漫游','操作','画面','按键'];
  const shortcutGroups=[
    ['行走与视角',[['W A S D','前后左右'],['Shift','按住跑步'],['空格','跳跃，空中再按一次滑翔'],['Ctrl / C','按住蹲下或切换蹲姿'],['V','切换跟随、第一人称和俯瞰'],['滚轮','拉远或拉近，最近一档为第一人称'],['Alt','放开鼠标'],['R','回到可站立的位置']]],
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
      '<div class="roam-companion"><canvas width="80" height="80" aria-hidden="true"></canvas><div><small>正和你一起漫游</small><b>'+hero+'</b></div>'+button('actor','换主角')+'</div>'+
      line('视角',button('third','跟随',d>=.5&&!s.worldHigh)+button('god','俯瞰',!!s.worldHigh)+button('first','第一人称',d<.5))+
      step('视野角度',['fovn','fovp'],zoom+'°',zoom<=50,zoom>=110,'视野越广，画面边缘的景物拉伸越明显。')+
      (d>=.5&&!s.worldHigh?step('跟随距离',['dn','dp'],d.toFixed(0),d<=4,d>=14):'')+
      step('移动速度',['slow','fast'],'×'+sp,si<=0,si>=o.speedMax)+
      '<div class="roam-actions">'+button('index','返回菜单')+button('leave','继续漫游')+'</div>';
    return '<section class="fpmenu" aria-label="漫游设置">'+
      '<header><svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="none" stroke="currentColor"/><path fill="currentColor" d="m16.8 4.5-2.6 9.7-9.7 2.6 4.8-7.5z"/><circle cx="11.6" cy="11.6" r="1.5" fill="#efe0be"/></svg><h3>游戏设置</h3>'+button('closeMenu','×',null,false,'关闭漫游设置')+'</header>'+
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
  // 铜版刻字的字重用于按键，较细的墨迹留给动作名称。
  const font=size=>Math.round(size)+'px "Desktopia Ledger","Kaiti SC",KaiTi,"Microsoft YaHei",sans-serif';
  const capFont=size=>'600 '+Math.round(size)+'px "Segoe UI","Desktopia Ledger",sans-serif';
  function band(ctx,x,y,w,h,alert=false){
    P.COMPANION_HUD?.avoid(x,y,w,h); // 操作提示按实际落笔范围给主角章留位。
    ctx.save();ctx.translate(Math.round(x)+.5,Math.round(y)+.5);
    ctx.beginPath();ctx.moveTo(6,0);ctx.lineTo(w-6,0);ctx.lineTo(w,5);
    ctx.lineTo(w,h-5);ctx.lineTo(w-6,h);ctx.lineTo(6,h);ctx.lineTo(0,h-5);ctx.lineTo(0,5);ctx.closePath();
    ctx.fillStyle=alert?'#803b2cf5':'#332929ed';ctx.fill();
    ctx.lineWidth=1;ctx.strokeStyle='#dec19895';ctx.stroke();
    ctx.restore();
  }
  function cap(ctx,key,cx,cy,w,h,size){
    ctx.beginPath();ctx.roundRect(Math.round(cx-w/2),Math.round(cy-h/2),w,h,3);
    ctx.fillStyle='#eedcba';ctx.fill();
    ctx.font=capFont(size);ctx.fillStyle='#3c2d2a';ctx.textAlign='center';
    ctx.fillText(key,cx,cy+.5,w-3);
  }
  function keyLayout(w,h){
    const rows=h<360||w<395?3:h<520?4:5;
    const size=w<420?13:Math.round(Math.min(16,12+w/360));
    const pitch=size+9;
    return {rows,pitch,size,height:rows*pitch+12};
  }
  function prompt(ctx,x,y,w,h,{label,key,mouse,cup,bite,expanded,settled=false,inHands=false}){
    const size=Math.max(14,Math.min(18,Math.round(Math.min(w,h)/36)));
    ctx.save();ctx.font=capFont(size-1);ctx.textBaseline='middle';
    const kh=size+8,kw=key?Math.max(kh,Math.ceil(ctx.measureText(key).width)+11):0;
    const inset=key?kw+18:13,available=Math.max(24,w-inset-32);
    ctx.font=font(size);
    const lines=[''];
    for(const c of label.replace(/：/g,' · ')){
      const i=lines.length-1;
      if(lines[i]&&ctx.measureText(lines[i]+c).width>available){
        if(i===1){lines[i]=lines[i].slice(0,-1)+'…';break;}
        lines.push(c);
      }else lines[i]+=c;
    }
    const width=Math.min(w-12,inset+16+Math.ceil(Math.max(...lines.map(t=>ctx.measureText(t).width))));
    const height=kh+12+(lines.length-1)*(size+4);
    // 实走提示有时会延续至抵达柜前。让动作跟在临时通知上方，不把 E 藏在通知后面。
    const toast=document.querySelector('#ui>.toast[data-layer="3d"]:not(.out)');
    const footer=toast?Math.max(8,y+h-toast.getBoundingClientRect().top+7):expanded?keyLayout(w,h).height+16:8;
    const bottom=h-height-footer;
    const left=x+Math.round(Math.max(6,Math.min(w-width-6,mouse?mouse[0]+14:(w-width)*.5)));
    // 举杯、端菜和用勺时低处必须看得见手。窄窗或临时通知占了页脚就把按键带移至上沿。
    const pos=settled?inHands&&(h<405||bottom<h*.796)?Math.max(6,Math.min(17,h*.034)):bottom-3:cup&&h>=285?Math.max(9,h*.095-height/2):mouse?mouse[1]+20:h*(expanded?.61:.735);
    const top=y+Math.round(Math.max(6,Math.min(pos,bottom)));
    const cy=top+height/2;
    band(ctx,left,top,width,height,bite);
    if(key)cap(ctx,key,left+9+kw/2,cy,kw,kh,size-1);
    ctx.font=font(size);ctx.fillStyle='#fff5e4';ctx.textAlign='left';
    lines.forEach((t,i)=>ctx.fillText(t,left+inset,cy+.5+(i-(lines.length-1)/2)*(size+4),width-inset-10));
    ctx.restore();
  }
  function keys(ctx,x,y,w,h,{expanded,swim,dest,cup,look}){
    if(document.querySelector('#ui>.toast[data-layer="3d"]:not(.out)'))return;
    const tiny=w<275||h<185;
    if(tiny&&!expanded)return;
    ctx.save();ctx.textBaseline='middle';
    if(!expanded||tiny){
      const size=w<650?13:14,ww=size*4+36,top=y+h-38,left=x+Math.round((w-ww)*.5);
      band(ctx,left,top,ww,29);
      cap(ctx,tiny?'P':'H',left+18,top+14.5,19,18,12);
      ctx.font=font(size);ctx.fillStyle='#fff4de';ctx.textAlign='left';ctx.fillText(tiny?'世界菜单':'按键说明',left+33,top+15);
    }else{
      // 完整按键表留在 P。这里只列当前水陆状态下的高频操作。
      const {rows,pitch,size,height}=keyLayout(w,h);
      const first=swim?[['WASD','游动'],['空格','上浮'],['C / Ctrl','下潜'],['Shift','加速'],['Tab','地图']]:
        [['WASD','移动'],['空格','跳 / 再按滑翔'],['E / F','互动'],['Shift','跑步'],['R','脱困']];
      const second=swim?
        [['U',dest?'找岸':'找池口'],['按住 I',dest?'跟游上岸':'游回浅滩'],['Q','收回桌面']]:
        [['G','传送门'],[cup?'J':'K',cup?'喝一口':'咖啡角'],look?look==='lock'?['单击','锁定视角']:['移至边缘','转动视角']:['V','切换视角']];
      if(rows<4&&!swim)first[1][1]='跳跃';
      second.length=rows-2;
      second.push(['P','世界菜单'],['H','收起按键']);
      const width=Math.min(w-16,size*24+24);
      const top=y+h-height-8,left=x+8,step=(width-12)/2;
      band(ctx,left,top,width,height);
      for(const [c,col] of [first,second].entries())for(let i=0;i<rows;i++){
        const [k,t]=col[i],xx=left+9+step*c,cy=top+6+(i+.5)*pitch;
        const kw=Math.min(Math.round(step*.4),size*4+4);
        cap(ctx,k,xx+kw/2,cy,kw,pitch-4,size-2);
        ctx.font=font(size);ctx.textAlign='left';ctx.fillStyle='#fff4dd';ctx.fillText(t,xx+kw+7,cy+.5,step-kw-12);
      }
    }
    ctx.restore();
  }
  P.ROAM_SETTINGS={markup,mount,font,prompt,keys,band,cap};
})();
