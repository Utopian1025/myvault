// 漫游时的随身设置。按钮和快捷键共用 island.js 的操作入口，标签页不影响存档。
(function(){
  'use strict';
  const P=window.PP;
  const tabs=['漫游','操作','画面','按键'];
  const shortcutGroups=[
    ['行走与视角',[['W A S D','前后左右'],['Shift','按住跑步'],['空格','跳跃，空中再按一次滑翔'],['Ctrl / C','按住蹲下或切换蹲姿'],['V','切换第一和第三人称'],['滚轮','拉远或拉近，最近一档为第一人称'],['Alt','放开鼠标'],['R','回到可站立的位置']]],
    ['生活与互动',[['E / F','使用准星前的物品或设施'],['Y','更换主角'],['N','生活手记'],['B','进食'],['K','去咖啡角'],['J','品饮手里的咖啡'],['Z','坐下、躺下或起身']]],
    ['探索水陆',[['Tab / M','展开或收起地图'],['G','挑选旅行目的地'],['L','对准水面抛竿或收竿'],['空格','水中上浮'],['Ctrl / C','水中下潜'],['Shift','加速游泳'],['T','在城堡或遗城翻阅水城档案'],['U','水中找岸，遗城标记池口，再按取消'],['按住 I','跟游上岸或沿水道走，松开即停']]],
    ['回到桌面',[['Esc','先收起地图或设置，漫游时回到极简模式'],['P','打开或收起漫游设置'],['H','显示或精简按键提示'],['Q','切换到全景视角']]]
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
      toggle('显示双手','hands',s.fpHands!==false,'关闭后保留手里的道具。')+
      toggle('按键说明','keys',s.fpKeysHide===false,'也可以按 H 切换。')
      :tab===3?
      shortcutGroups.map(([name,rows])=>'<section class="roam-keys"><h4>'+name+'</h4>'+rows.map(([key,action])=>'<div><kbd>'+key+'</kbd><span>'+action+'</span></div>').join('')+'</section>').join(''):
      '<div class="roam-companion"><canvas width="80" height="80" aria-hidden="true"></canvas><div><small>正和你一起漫游</small><b>'+hero+'</b></div>'+button('actor','换主角')+'</div>'+
      line('视角',button('first','第一人称',d<.5)+button('third','第三人称',d>=.5)+button('god','全景'))+
      step('视野角度',['fovn','fovp'],zoom+'°',zoom<=50,zoom>=110,'视野越广，画面边缘的景物拉伸越明显。')+
      (d>=.5?step('跟随距离',['dn','dp'],d.toFixed(0),d<=4,d>=14):'')+
      step('移动速度',['slow','fast'],'×'+sp,si<=0,si>=o.speedMax)+
      '<div class="roam-actions">'+button('map','展开地图')+button('leave','继续漫游')+'</div>';
    return '<section class="fpmenu" aria-label="漫游设置">'+
      '<header><svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="none" stroke="currentColor"/><path fill="currentColor" d="m16.8 4.5-2.6 9.7-9.7 2.6 4.8-7.5z"/><circle cx="11.6" cy="11.6" r="1.5" fill="#1b4a43"/></svg><h3>漫游设置</h3>'+button('closeMenu','×',null,false,'关闭漫游设置')+'</header>'+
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
  P.ROAM_SETTINGS={markup,mount};
})();
