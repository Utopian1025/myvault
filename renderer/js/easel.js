// 小画室只有一幅在架上的画。保留笔画，不保存截图，也不需要图片编码器。
(function(){
  'use strict';
  const P=window.PP,W=512,H=264,limit=2048,count=128,radii=[1.84,4.36,9.19];
  const pigment=[
    ['松烟','#42312d'],['赭石','#ad5740'],['藤黄','#d49b44'],['茶叶','#8b8a4e'],
    ['石绿','#3e7162'],['靛蓝','#44637a'],['藕荷','#996a74'],['蚌白','#f9ead1']
  ];
  const hue=code=>pigment[code%pigment.length][1];
  const radius=code=>radii[Math.floor(code/pigment.length)];
  const total=strokes=>strokes.reduce((n,s)=>n+(s.length-1)/2,0);
  function decode(src){
    if(!Array.isArray(src)||src.length>count)return [];
    let n=0;
    for(const line of src){
      if(!Array.isArray(line)||line.length<3||line.length%2!==1)return [];
      n+=(line.length-1)/2;
      if(n>limit||!Number.isInteger(line[0])||line[0]<0||line[0]>=radii.length*pigment.length)return [];
      for(let i=1;i<line.length;i++)if(!Number.isInteger(line[i])||line[i]<0||line[i]>(i%2?W:H))return [];
    }
    return src;
  }
  function add(line,x,y){
    const n=line.length;
    x=Math.max(0,Math.min(W,Math.round(x)));y=Math.max(0,Math.min(H,Math.round(y)));
    if(n>1&&line[n-2]===x&&line[n-1]===y)return;
    // 直线不按鼠标报告频率塞进数百个点。急转或回描时留住原来的拐角。
    if(n>=5){
      const u=line[n-4],v=line[n-3],dx=x-u,dy=y-v,a=line[n-2]-u,b=line[n-1]-v;
      if((dx*b-dy*a)**2<.53*(dx*dx+dy*dy)&&(dx-a)*a+(dy-b)*b>=0){
        line[n-2]=x;line[n-1]=y;return;
      }
    }
    line.push(x,y);
  }
  function trace(lines,tri){
    // 将墨痕分成相邻的窄带。斜接有上限，笔尖点一下也会留下圆点。
    for(let i=0;i<lines.length;i++){
      const stroke=lines[i],q=stroke[0],r=radius(q),c=hue(q),k=i/Math.max(1,lines.length-1);
      const mark=(a,b,d)=>tri(a,b,d,c,k);
      const spot=(x,y)=>{
        const at=t=>[x+r*Math.cos(t*Math.PI/4),y+r*Math.sin(t*Math.PI/4)];
        for(let n=0;n<8;n++)mark([x,y],at(n),at(n+1));
      };
      spot(stroke[1],stroke[2]);
      if(stroke.length===3)continue;
      let edge=null;
      const dir=j=>{
        const a=stroke[j+2]-stroke[j],b=stroke[j+3]-stroke[j+1],l=Math.hypot(a,b)||1;
        return [-b/l,a/l];
      };
      for(let j=1;j<stroke.length;j+=2){
        const x=stroke[j],y=stroke[j+1],last=j===stroke.length-2;
        const a=dir(j>1?j-2:j),b=last?a:dir(j),norm=1+a[0]*b[0]+a[1]*b[1];
        const ends=(u,v)=>[[x+u*r,y+v*r],[x-u*r,y-v*r]];
        const pair=norm<.58?ends(...a):ends((a[0]+b[0])/norm,(a[1]+b[1])/norm);
        if(edge){
          mark(edge[0],edge[1],pair[0]);mark(edge[1],pair[1],pair[0]);
        }
        if(norm<.58||last)spot(x,y);
        edge=norm<.58?ends(...b):pair;
      }
    }
  }
  function paint(g,strokes){
    g.lineJoin='round';g.lineCap='round';
    for(const line of strokes){
      const r=radius(line[0]);
      g.strokeStyle=g.fillStyle=hue(line[0]);
      g.beginPath();
      if(line.length===3){g.arc(line[1],line[2],r,0,Math.PI*2);g.fill();continue;}
      g.lineWidth=2*r;g.moveTo(line[1],line[2]);
      for(let i=3;i<line.length;i+=2)g.lineTo(line[i],line[i+1]);
      g.stroke();
    }
  }
  let seen,serial=0,lines=[];
  function mounted(m,point,wall){
    const source=P.econ?.E?.()?.hearth?.easel;
    if(!source?.length)return;
    if(source!==seen){lines=decode(source);seen=source;serial++;}
    if(!lines.length)return;
    const build=mesh=>{
      const mat=P.g3.MAT.flat;
      const at=([x,y],d)=>point((x/W-.5)*1.594,(.5-y/H)*2.01,d);
      const frame=(w,h,d,col)=>mesh.quad(point(-w,-h,d),point(w,-h,d),point(w,h,d),point(-w,h,d),col,mat);
      frame(.899,1.185,.146,'#9a7048');frame(.889,1.158,.151,'#efdbaf');
      trace(lines,(a,b,c,color,t)=>{
        const d=.166+.034*t;
        mesh.tri(at(a,d),at(b,d),at(c,d),color,mat);
      });
    };
    // 只有固定的墙面使用世界坐标缓存，换墙或预览不能复用上次的变换。
    if(wall&&P.g3.detail)P.g3.detail(m,'atelier-'+wall+'-'+serial,build,116);
    else {m.pk(116);build(m);m.pk(0);}
  }
  function open(pet,fp){
    if(!pet?.d||pet.d.wild||!P.G.isle)return;
    const record=P.G.save;
    const el=document.createElement('section');
    el.className='orb-pop desk-leaf atelier';el.dataset.folio='letter';
    el.tabIndex=-1;el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-label','窗边画架');
    el.innerHTML='<div class="ds-sewn"></div><header><div><div class="ds-date">风过舷窗</div><h2>窗边画架</h2></div>'+
      '<div class="ds-branch" aria-hidden="true">'+P.DESK_LEAF.branch(new Date())+'</div></header>'+
      '<div class="ds-pad"><canvas width="1024" height="528" aria-label="在画纸上轻点或拖动画笔"></canvas></div>'+
      '<div class="ds-tray"><div class="ds-pal" role="group" aria-label="颜料">'+pigment.map(([name,c],i)=>
        '<button type="button" style="--ink:'+c+'" data-paint="'+i+'" title="'+name+'" aria-label="'+name+'"></button>').join('')+
      '</div><div class="ds-tip" role="group" aria-label="笔锋">'+radii.map((r,i)=>
        '<button type="button" data-tip="'+i+'" title="'+['细笔','圆笔','铺色'][i]+'" style="--dot:'+Math.round(3+r*1.48)+'px" aria-label="'+['细笔','圆笔','铺色'][i]+'"></button>').join('')+'</div></div>'+
      '<div class="ds-result" aria-live="polite"></div><footer><div class="ds-correct">'+
      '<button type="button" data-edit="undo">撤回</button><button type="button" data-edit="redo">重做</button>'+
      '<button type="button" data-edit="reset">换纸</button></div><button type="button" class="ds-done">收笔</button></footer>';
    const q=s=>el.querySelector(s),all=s=>[...el.querySelectorAll(s)],board=q('canvas'),g=board.getContext('2d');
    const pose={el,art:true,started:performance.now(),tick:-1e6,revision:0,x:122,y:61,hand:0};
    let strokes=decode(P.econ.E().hearth?.easel),pen=null,pointer=null,color=0,size=1;
    const earlier=[],later=[];
    if(fp)fp.deskPage=pose;
    const present=()=>record===P.G.save&&P.G.isle;
    const cap=()=>strokes.length>=count||total(strokes)>=limit;
    function update(){
      pose.lines=pen?[...strokes,pen]:strokes;
      pose.revision++;
      g.resetTransform();g.clearRect(0,0,board.width,board.height);g.scale(2,2);paint(g,pose.lines);
    }
    function controls(message){
      pose.color=hue(color);
      q('[data-edit=undo]').disabled=!earlier.length;
      q('[data-edit=redo]').disabled=!later.length;
      q('[data-edit=reset]').disabled=!strokes.length;
      q('.ds-result').textContent=message||(cap()?'画纸已满，撤回一笔或换张纸':strokes.length?'已留在画架上 · '+pigment[color][0]:'选好颜色，拖动在纸上画一笔');
      for(const b of all('[data-paint]'))b.setAttribute('aria-pressed',+b.dataset.paint===color);
      for(const b of all('[data-tip]'))b.setAttribute('aria-pressed',+b.dataset.tip===size);
      q('.ds-tip').style.setProperty('--ink',hue(color));
    }
    function commit(message){
      if(!present())return;
      const e=P.econ.E(),h=e.hearth||={};
      if(strokes.length)h.easel=strokes;
      else delete h.easel;
      update();controls(message);
      P.save.soon();
    }
    function remember(){
      earlier.push(strokes);later.length=0;
      if(earlier.length>count)earlier.shift();
    }
    function end(keep){
      if(!pen)return;
      const line=pen,pid=pointer;
      pointer=pen=null;pose.hand=0;
      if(board.hasPointerCapture(pid))board.releasePointerCapture(pid);
      if(keep&&line.length>=3){remember();strokes=strokes.concat([line]);commit();}
      else {update();controls();}
    }
    function draw(e){
      if(!pen||pointer!==e.pointerId)return;
      const b=board.getBoundingClientRect();
      if(!b.width||!b.height)return;
      const x=(e.clientX-b.left)*W/b.width,y=(e.clientY-b.top)*H/b.height;
      if(total(strokes)+(pen.length-1)/2>=limit){end(true);return;}
      add(pen,x,y);
      pose.tick=performance.now();pose.hand=1;pose.x=pen.at(-2);pose.y=pen.at(-1);
      update();
    }
    function edit(op){
      end(false);
      if(op==='reset'){
        if(!strokes.length)return;
        remember();strokes=[];commit('已换白纸 · 收笔前可撤回');return;
      }
      const [src,dst]=op==='undo'?[earlier,later]:[later,earlier];
      if(!src.length)return;
      dst.push(strokes);strokes=src.pop();commit();
    }
    for(const b of all('[data-edit]'))b.onclick=()=>edit(b.dataset.edit);
    for(const b of all('[data-paint]'))b.onclick=()=>{color=+b.dataset.paint;controls('颜料 · '+pigment[color][0]);};
    for(const b of all('[data-tip]'))b.onclick=()=>{size=+b.dataset.tip;controls(b.title+' · '+pigment[color][0]);};
    board.onpointerdown=e=>{
      if(e.button!==0||pen||cap()||!present())return;
      e.preventDefault();pointer=e.pointerId;board.setPointerCapture(pointer);pen=[size*pigment.length+color];draw(e);
    };
    board.onpointermove=draw;
    board.onpointerup=e=>{if(e.pointerId===pointer){draw(e);end(true);}};
    board.onpointercancel=board.onlostpointercapture=e=>{if(e.pointerId===pointer)end(false);};
    const done=()=>{if(el.isConnected){end(true);P.hud.close();}};
    q('.ds-done').onclick=done;
    el.addEventListener('keydown',e=>{
      e.stopPropagation();
      if(e.key==='Escape'){e.preventDefault();if(pen)end(false);else done();return;}
      if((e.ctrlKey||e.metaKey)&&e.code==='KeyZ'){e.preventDefault();if(!e.repeat)edit(e.shiftKey?'redo':'undo');return;}
      if(e.key==='Tab'){
        e.preventDefault();
        const list=all('button:enabled'),i=list.indexOf(document.activeElement);
        list[i<0?e.shiftKey?list.length-1:0:(i+(e.shiftKey?-1:1)+list.length)%list.length].focus({preventScroll:true});
      }
    });
    el.onkeyup=e=>e.stopPropagation();
    for(const type of ['pointerdown','mousedown','click','contextmenu','wheel'])el.addEventListener(type,e=>e.stopPropagation());
    const cleanup=new MutationObserver(()=>{
      if(el.isConnected)return;
      cleanup.disconnect();
      if(fp?.deskPage===pose){fp.deskPage=null;fp.aim=null;fp.aimT=-Infinity;fp._vmPose=null;}
    });
    el.layout=()=>{
      const w=P.G.W||innerWidth,h=Math.min(P.G.H||innerHeight,P.safeB?.()||innerHeight);
      const width=Math.round(Math.min(w-22,w>845?Math.min(w*.48,610):542));
      const height=Math.round(Math.min(h-42,width*.52+252));
      const small=width<394||height<392;
      el.classList.toggle('ds-small',small);
      el.classList.toggle('ds-short',height<294);
      Object.assign(el.style,{width:width+'px',height:height+'px',top:Math.round((h-height)/2)+'px',
        left:Math.round(w>845?w-width-Math.min(33,.023*w):(w-width)/2)+'px'});
    };
    update();controls();P.hud.pop(el);cleanup.observe(el.parentElement,{childList:true});
    el.focus({preventScroll:true});
    return el;
  }
  P.EASEL={open,decode,trace,add,mounted,W,H};
})();
