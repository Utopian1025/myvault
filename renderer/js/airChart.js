// 航图的落点、方向、间距和艇的位置来自世界坐标。缩略图取同一地表的正射图。
// 近看能辨认泊位，极小的窗口保留选点、名称及两种出发方式。
(function(){
  'use strict';
  const P=window.PP,A=P.AIRWAYS,N=P.SAILING;
  const {sin,cos,min,max,PI,round,hypot}=Math,tau=2*PI;
  const clamp=(x,a,b)=>min(b,max(a,x));
  const ink='#402d27',pale='#ffefca',ochre='#995731',seal='#9c3c2b',blue='#2c4557';
  const box=(g,x,y,w,h,r,c,bd,wd=1)=>{
    g.beginPath();g.roundRect(x,y,w,h,r);
    if(c){g.fillStyle=c;g.fill();}
    if(bd){g.lineWidth=wd;g.strokeStyle=bd;g.stroke();}
  };
  function line(g,pts,c,w=1,fill=null){
    g.beginPath();g.moveTo(...pts[0]);
    for(let i=1;i<pts.length;i++)g.lineTo(...pts[i]);
    if(fill){g.closePath();g.fillStyle=fill;g.fill();}
    if(c){g.strokeStyle=c;g.lineWidth=w;g.stroke();}
  }
  function ring(g,x,y,r,c,fill=null,w=1){
    g.beginPath();g.arc(x,y,r,0,tau);
    if(fill){g.fillStyle=fill;g.fill();}
    if(c){g.lineWidth=w;g.strokeStyle=c;g.stroke();}
  }
  function pen(g,s,x,y,size=15,c=ink,width=1000,align='center',stroke=false){
    g.font='400 '+size+'px "'+(size>=17?'Desktopia Brush':'Desktopia Ledger')+'","Microsoft YaHei",sans-serif';
    g.textAlign=align;g.textBaseline='middle';
    if(stroke){g.strokeStyle='#fae8be';g.lineJoin='round';g.lineWidth=3;g.strokeText(s,x,y,width);}
    g.fillStyle=c;g.fillText(s,x,y,width);
  }
  function act(g,p,key,title,x,y,w,h,chosen=false,font=17){
    p.areas.push([x,y,w,h,key]);
    const hot=p.pointer&&p.pointer[0]>=x&&p.pointer[0]<=x+w&&p.pointer[1]>=y&&p.pointer[1]<=y+h;
    box(g,x,y,w,h,[5,8,4,8],chosen?hot?'#445867':blue:hot?'#fff0cc':'#f7dfaf',chosen?'#55332c':'#976240',1.1);
    if(h>=28)box(g,x+3,y+3,w-6,h-6,3,null,chosen?'#e6c39082':'#a9744c73',.77);
    pen(g,title,x+w/2,y+h*.503,font,chosen?pale:ink,w-9);
  }
  function bearing(from,code){
    const [u,v]=({ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]})[code]||[0,0];
    let next=from,score=Infinity;
    for(const s of A.all){
      const x=s.x-from.x,y=s.y-from.y,fwd=x*u+y*v,side=Math.abs(y*u-x*v);
      if(fwd<1)continue;
      const w=hypot(x,y)+.77*side+side*side/(fwd*1.9);
      if(w<score){next=s;score=w;}
    }
    return next;
  }
  function windrose(g,x,y,r){
    g.save();g.translate(x,y);
    for(const k of [.7,.75,1])ring(g,0,0,r*k,'#90644382',null,.8);
    for(let j=0;j<24;j++){
      const a=j*tau/24,d=j%3?.923:.77;
      line(g,[[sin(a)*r*d,cos(a)*r*d],[sin(a)*r,cos(a)*r]],'#86533899',.8);
    }
    for(let i=0;i<8;i++){
      const v=r*(i%2?.568:.962);
      line(g,[[-r*.123,0],[0,-v],[0,0]],'#60422f',.54,i===0?seal:'#765340');
      line(g,[[r*.123,0],[0,-v],[0,0]],'#60422f',.54,'#fedda0');
      g.rotate(PI*.25);
    }
    ring(g,0,0,r*.127,'#583832','#edcd89');
    pen(g,'北',0,-r-8,13,seal);
    g.restore();
  }
  function vane(g,x,y,yaw=0,size=1){
    g.save();g.translate(x,y);g.rotate(yaw);g.scale(size,size);
    line(g,[[15,0],[-9,-7],[-4,0],[-9,7]],'#fff2cc',3.6,'#942f25');
    line(g,[[15,0],[-9,-7],[-4,0],[-9,7],[15,0]],'#6c332e',1.25,'#ad382e');
    line(g,[[10,0],[-5,-4],[-1,0]],null,1,'#f7b859');g.restore();
  }
  let stock=null;
  function paper(g,w,h){
    const bg=g.createRadialGradient(.43*w,.46*h,5,.48*w,.43*h,max(w,h)*.716);
    bg.addColorStop(0,'#f9e9c5');bg.addColorStop(.61,'#f2ddb2');bg.addColorStop(1,'#be9060');
    g.fillStyle=bg;g.fillRect(0,0,w,h);
    if(!stock&&P.VELLUM){stock=new Image();stock.src=P.VELLUM;}
    if(stock?.naturalWidth){
      g.save();g.globalCompositeOperation='multiply';g.globalAlpha=.54;
      g.drawImage(stock,0,0,w,h);g.restore();
    }
    box(g,4,4,w-8,h-8,8,null,'#664431bd',1.25);
    g.setLineDash([4,3,1,3]);box(g,8,8,w-16,h-16,6,null,'#7a553a98',.8);g.setLineDash([]);
  }
  function currents(g,a,b,c,d){
    g.save();g.beginPath();g.rect(a,b,c,d);g.clip();
    const x=a+c*.49,y=b+d*.435;
    for(const r of [.18,.34,.498,.77]){
      ring(g,x,y,r*min(c,d),'#8d593432',null,.8);
    }
    for(let i=0;i<16;i++){
      const t=i*tau/16;
      line(g,[[x,y],[x+c*cos(t),y+c*sin(t)]],'#8b632a22',.76);
    }
    for(let i=0;i<9;i++){
      const v=b+d*(.1+i*.097);
      g.beginPath();g.moveTo(a,v);
      g.bezierCurveTo(a+c*.31,v+.13*d,a+c*.65,v-.17*d,a+c,v-.054*d);g.strokeStyle='#4f78802e';g.lineWidth=.95;g.stroke();
    }
    g.restore();
  }
  function carrier(g,s,x,y,r,selected,here){
    ring(g,x,y,r*1.061,selected?seal:here?blue:'#875d4157',selected?'#f9e8c7bf':'#f8e8c272',selected?1.87:.76);
    g.save();g.translate(x,y);
    g.beginPath();g.arc(0,0,r*.98,0,tau);g.clip();
    const rec={id:s.id||'home1'},w=(s.id==='metro'?2.49:2.43)*r;
    if(!P.ATLAS.paint(g,rec,-w*.5,-w*.5,w,w))ring(g,0,0,r*.58,ink,here?blue:'#89875c');
    g.restore();
    if(here)ring(g,x+r*.72,y-r*.699,max(3,r*.205),pale,blue,1.6);
  }
  function story(s){
    const state=P.FIELDWORK?.exchange?.(s.id);
    const sample=state?.ready?'带'+state.goods+'去'+A.name(A.get(state.to)):null;
    return sample||(s.id?P.ROUTES?.summary(s.id):'回到古树下的家 · 码头与花房')||'';
  }
  function paint(g,L,p,f,origin,now){
    const w=L.vw,h=L.vh,mini=w<536||h<380,tiny=w<345||h<285;
    const band=tiny?30:mini?39:51,tab=tiny?55:mini?75:92;
    const artW=w>=835&&h>=448?min(280,w*.282):0;
    const mw=w-artW,hh=h-band-(artW?0:tab);
    const pad=tiny?9:mini?17:25,cw=mw-pad*2,ch=hh-(tiny?24:mini?30:47);
    const focus=p.selected;
    const at=f?N.shipAt(f):origin.port;
    const from=f?A.nearest(at[0],at[1]).station:origin;
    const d=A.course(at,focus),direction=['东','东南','南','西南','西','西北','北','东北'][(round(d.yaw*4/PI)+8)%8];
    const info=direction+' · '+round(d.d*2.83)+' m';
    const scale=min(cw/1062,ch/965);
    const ox=mw*.5+9*scale,oy=band+hh*.5-59.5*scale-(tiny?4:mini?6:9);
    const to=(x,y)=>[ox+x*scale,oy+y*scale];
    p.areas=[];
    const title=tiny?'群岛航图':'云海航图';
    paper(g,w,h);
    const mid=band*.54;
    pen(g,title,mini?13:25,mid,tiny?18:mini?22:30,ink,118,'left');
    if(w>=526)pen(g,(f?'飞越 · ':'出发 · ')+A.name(from),w-64,mid,16,blue,w-263,'right');
    else if(!tiny)pen(g,A.name(from),w-54,mid,13,blue,w-174,'right');
    act(g,p,'exit','×',w-(tiny?35:46),tiny?5:8,tiny?26:32,tiny?22:band-13,false,22);
    line(g,[[12,band],[w-11,band-1]],'#815931b0',1.2);
    if(artW)line(g,[[mw,band+1],[mw,h-14]],'#76432166',1.2);
    currents(g,10,band+1,mw-20,hh-12);
    if(!tiny)windrose(g,mw-36-(mini?0:14),band+(mini?34:57),mini?15:25);
    const here=to(at[0],at[1]),dest=to(focus.port[0],focus.port[1]);
    const radius=clamp(38.1*scale,6.68,32);
    const ptr=p.pointer;
    const path=()=>{g.setLineDash([5,4]);line(g,[here,dest],seal,1.9);g.setLineDash([]);};
    path();
    for(const s of A.all){
      const [x,y]=to(s.x,s.y),chosen=s===focus,over=ptr&&hypot(x-ptr[0],y-ptr[1])<radius+4;
      const r=radius*(s.id?1:1.193)+(chosen||over?1.63:0);
      const name=A.name(s),gap=max(r+2,9);
      carrier(g,s,x,y,r,chosen,s===origin);
      const titleW=min(max(mini?37:42,scale*123),name.length*15+6,2*min(x-7,mw-x-7));
      const show=scale>.32||scale>.204&&(chosen||over||s===origin);
      const label=tiny?11:mini?12:scale>.514?16:13;
      const yy=min(y+r+label*.73,band+hh-label*.8-4);
      if(show){
        if(chosen||over)box(g,x-titleW*.5-3,yy-label*.617,titleW+6,label*1.29,4,seal);
        pen(g,name,x,yy,chosen&&label>=16?17:label,chosen||over?pale:ink,titleW,'center',!chosen&&!over);
      }
      const hitW=max(gap,show?titleW*.5:0);
      p.areas.push([x-hitW,y-gap,2*hitW,2*gap+(show?label+2:0),'to:'+s.key]);
    }
    vane(g,...here,f?.yaw??d.yaw,mini?.676:.84);
    const x=artW?mw+16:14,y=artW?band+19:h-tab;
    const tw=artW?artW-32:w-28;
    const name=A.name(focus);
    if(artW){
      const pic=focus.id?P.ATLAS.warm(focus.id)?.card:null;
      const cap=min(h*.217,152);
      if(pic?.naturalWidth){
        g.save();box(g,x,y,tw,cap,[11,5,12,4]);g.clip();
        const k=max(tw/pic.naturalWidth,cap/pic.naturalHeight),dx=(tw-pic.naturalWidth*k)*.5,dy=(cap-pic.naturalHeight*k)*.5;
        g.drawImage(pic,x+dx,y+dy,pic.naturalWidth*k,pic.naturalHeight*k);g.restore();
        box(g,x,y,tw,cap,[11,5,12,4],null,'#765333b0',1.15);
      }else carrier(g,focus,x+tw*.5,y+cap/2,cap*.461,true,false);
      const base=y+cap+26;
      pen(g,name,x+tw/2,base,28,ink,tw);
      pen(g,d.d<1?'你在这里':info,x+tw/2,base+30,16,seal,tw);
      pen(g,story(focus),x+tw/2,base+62,15,blue,tw);
      if(h-base>245){
        const task=P.ROUTES?.stories[focus.id]?.[1]||'顺着甲板走回树屋，给自己做杯咖啡，或从花房看看今天的天色。';
        const chars=Math.floor(tw/15.4);
        let left=task;
        for(let i=0;left&&i<3;i++){
          let count=chars;
          if(/^[，。、！？；」）]/u.test(left.slice(count)))count++;
          const str=i===2&&left.length>count?left.slice(0,count-1)+'…':left.slice(0,count);
          pen(g,str,x,base+96+i*23,15,ink,tw,'left');
          left=left.slice(count).trimStart();
        }
      }
      const v=h-111;
      act(g,p,'go',f?'领航至此':'去泊位 · 领航',x,v,tw,42,true,20);
      act(g,p,'manual','自己驾驶',x,v+51,tw,38,false,18);
    }else{
      line(g,[[14,y-2],[w-14,y-2]],'#94643d87',1);
      const dy=tiny?10:mini?14:17;
      pen(g,name,x,y+dy,tiny?14:mini?18:21,ink,tw*.51,'left');
      pen(g,d.d<1?'你在这里':info,w-x,y+dy,mini?12:15,seal,tw*.47,'right');
      const bottom=h-(tiny?36:mini?46:55);
      act(g,p,'manual','自己驾驶',x,bottom,tw*.434,tiny?26:mini?32:39,false,tiny?14:17);
      act(g,p,'go',f?'领航至此':'去泊位 · 领航',x+tw*.459,bottom,tw*.541,tiny?26:mini?32:39,true,tiny?14:18);
    }
    if(!mini&&w>=645)pen(g,'方向键 选岛     Enter 领航     空格 掌舵',w*.475,mid+2,14,'#674938',min(326,w*.46));
  }
  // 转弯时，侧表会随艇身倾斜到下角。操作组固定在航向仪的左右两侧，
  // 窄窗各排两行。连按三次 V 时，光标下面一直是同一个按键。
  function helmFrame(w,h){
    // 方形视窗正中有窗口移动柄。标题向下让开，手柄下面不铺文字。
    const frame=w===h,slim=w<266,tiny=w<334||h<198,small=w<581||h<320;
    const short=h<352||frame&&w<466;
    const gap=tiny?(w<208?1:slim?2:3):small?4:6;
    const pad=tiny?(slim?2:4):small?7:11;
    const row=tiny?(short?(slim?21:22):25):small?28:34;
    const room=min(w*.252-pad,(w-2*(gap+pad)-(tiny?82:small?206:308))*.5);
    const stack=room<(tiny?103:small?127:158);
    const span=stack?min(tiny?(short?48:56):small?73:89,room,w*(slim?.204:.234)-pad):min(186,room);
    const bw=stack?span:(span-gap)/2;
    const width=short&&!frame?min(w-2*pad,338):min(w-2*(gap+pad+span),small?338:407);
    const rows=!short&&width<249;
    const top=short?(slim?16:tiny?21:24):rows?(stack?2*row+gap-10:39):row;
    const start=short&&!frame?pad+top+gap:pad,tagY=frame?(w<295?15:20):pad;
    const below=start+row+(stack?row+gap:0)+gap;
    return {tiny,small,short,gap,pad,row,top,width,rows,stack,span,bw,below,start,tagY};
  }
  function binding(g,x,y,w,h,c,b,d=5){
    const a=x+w,r=y+h;
    line(g,[[x+d,y],[a-d,y],[a,y+d],[a,r-d],[a-d,r],[x+d,r],
      [x,r-d],[x,y+d],[x+d,y]],b,1,c);
  }
  function helm(g,L,f,now){
    const w=L.vw,h=L.vh,fly=f.phase==='fly',mid=w/2;
    const {tiny,small,short,gap,pad,row,top,width,rows,stack,span,bw,below,start,tagY}=helmFrame(w,h);
    const d=A.nearest(f.x,f.y,true),near=d.station,target=A.get(f.target||near.key)||near;
    const aim=A.course(N.shipAt(f),target);
    const x=mid-width/2,base=tagY+top/2;
    f.areas=[];
    const stage=({board:'登艇',rise:'展翼',fly:f.auto?'领航':'掌舵',land:'收翼',leave:'靠泊'})[f.phase]||'停泊';
    const tinyLabel=width<(short?266:130),alert=fly&&f.warning||'',parts=alert.split(/\s*·\s*|，/u);
    const depth=h*.25-below,urgent=alert&&depth<16;
    const title=urgent?parts.at(-1):tinyLabel?A.name(target):stage+' · '+A.name(target);
    const range=aim.d>=1?round(aim.d*2.83)+' m':
      Math.abs(aim.climb)>6?(aim.climb>0?'泊位下方':'泊位上方'):(tiny?'到港':'已到泊位');
    binding(g,x,tagY,width,top,urgent?'#572e27f0':'#263038ee',urgent?'#efbf82':'#c8a06d',tiny?4:7);
    const speed=round(f.speed*2.83)+' m/s';
    const diff=aim.yaw-f.yaw,slip=aim.d<.03?0:Math.atan2(sin(diff),cos(diff));
    if(short){
      // 矮窗把红色指针嵌进题签，给大耳和船帽保留完整的上沿。
      const wing=tiny?16:21,font=top<19?10:tiny?11:13;
      if(fly)vane(g,x+wing*.645,base,slip-PI/2,top*.025);
      const l=x+width*.527,r=x+width*.758;
      pen(g,title,x+wing+4,base,font+1,pale,l-x-wing-8,'left');
      for(const q of [l,r])line(g,[[q,base-top*.225],[q,base+top*.225]],'#d4ae777d',1);
      pen(g,width<200?range.replace(" ",""):range,(l+r)*.5,base,font,'#f1cf93',r-l-5);
      pen(g,width<200?speed.replace(" ",""):speed,(r+x+width)*.5-1,base,font,pale,x+width-r-7);
    }else if(rows){
      const by=tagY+top*.73;
      pen(g,title,mid,tagY+top*.28,tinyLabel?12:14,pale,width-9);
      line(g,[[mid,by-5],[mid,by+5]],'#d4ae777d',1);
      pen(g,range,mid-width*.243,by,tinyLabel?10:12,'#f1cf93',width*.5-6);
      pen(g,speed,mid+width*.243,by,tinyLabel?10:12,pale,width*.5-6);
    }else{
      const col1=x+width*.502,col2=x+width*.751;
      for(const q of [col1,col2])line(g,[[q,base-top*.218],[q,base+top*.218]],'#d4ae777d',1);
      pen(g,title,x+11,base,small?14:width<345?16:18,pale,col1-x-18,'left');
      pen(g,range,(col1+col2)/2,base,small?12:15,'#f1cf93',col2-col1-8);
      pen(g,speed,(col2+x+width)/2-1,base,small?12:14,pale,x+width-col2-11);
    }
    if(fly&&!short){
      // 有横向余量时显示真实相对航向。只在泊位正上方收针，避免零距离时跳到东向。
      const half=min(width*.3,117),cy=tagY+top+(tiny?5:7);
      binding(g,mid-half-8,cy-5,2*half+16,10,'#31343bd6','#c7a372b0',4);
      for(let i=-6;i<=6;i++){
        const q=mid+i*half/6,r=i===0?4:i%3?1.2:2.5;
        line(g,[[q,cy-r],[q,cy+r]],i?'#d5bd85':'#ffebc1',i?1:1.6);
      }
      vane(g,mid+clamp(slip/1.83,-1,1)*half,cy,slip-PI/2,tiny?.494:.643);
    }

    const areas=f.areas,labels=['航图','视角',d.distance<40?
      bw<69?'靠泊':'就近靠泊':f.auto?'接管':'领航',bw<51?'回城':'回城堡'];
    const keys=['KeyO','KeyV',d.distance<40?'land':'KeyE','Home'],hint=['O','V',keys[2]==='KeyE'?'E':'',''];
    let hover=-1;
    for(let i=0;i<(fly?4:2);i++){
      const side=i>>1,j=i%2,button=keys[i];
      const l=(side?w-pad-span:pad)+(stack?0:j*(bw+gap)),u=start+(stack?j*(row+gap):0);
      const hot=f.pointer&&f.pointer[0]>=l&&f.pointer[0]<l+bw&&f.pointer[1]>=u&&f.pointer[1]<u+row;
      if(hot)hover=i;
      const main=i===2,paper=main?hot?'#486874':'#293f4c':hot?'#fff0c9':'#f2d8a7';
      const border=main?'#efc886':'#815233',txt=main?pale:ink,tab=hint[i]&&bw>=68;
      areas.push([l,u,bw,row,button]);
      binding(g,l,u,bw,row,paper,border,tiny?3:5);
      if(!tiny)binding(g,l+3,u+3,bw-6,row-6,null,main?'#ffe3b455':'#a077484d',3);
      pen(g,labels[i],l+(bw-(tab?17:0))*.5,u+row*.5,tiny?12:small?13:15,txt,bw-(tab?27:10));
      if(tab){
        const px=l+bw-15,py=u+row/2;
        box(g,px-8,py-8,16,16,4,main?'#142a36b3':'#a3744736');
        pen(g,hint[i],px,py,12,main?'#ffe9ab':'#694731',13);
      }
    }
    if(!fly)return;

    const age=f.airtime||0,tipTime=f.auto?6:10;
    function note(right,lines,caution=false,alpha=1){
      if(!lines.length||depth<16)return;
      const step=tiny?14:small?16:18,size=tiny?11:small?12:13;
      const n=min(lines.length,max(1,Math.floor((depth-5)/step)));
      const boxH=min(depth,n*step+5),boxW=min(w*.254-pad,max(span,min(144,max(...lines.map(v=>v.length))*size+10)));
      const l=right?w-pad-boxW:pad,u=below;
      g.save();g.globalAlpha*=alpha;
      binding(g,l,u,boxW,boxH,caution?'#572e27f0':'#222e38d9',caution?'#efbf82':'#ccac755c',4);
      for(let i=0;i<n;i++)pen(g,lines[i],l+boxW/2,u+boxH/2+step*(i-(n-1)/2),size,
        caution?'#ffe7b2':pale,boxW-9);
      g.restore();
    }
    // 净空警告优先显示，短提醒随起飞淡出。低速和悬停不会让整行教学常驻。
    if(alert){
      if(urgent)return;
      if(parts.length===1&&parts[0].length>6&&w<351)parts.splice(0,1,alert.slice(0,4),alert.slice(4));
      if(parts.length===2&&depth<41){
        note(false,[parts[0]],true);note(true,[parts[1]],true);
      }else note(false,parts,true);
    }else if(hover>=2){
      const which=keys[hover];
      const line1=which==='land'?(w<352?'':'靠泊 · ')+A.name(near):which==='Home'?w<352?'回城堡':'Home · 古树城堡':
        f.auto?'按 E 接管':'领航 · '+A.name(target);
      note(true,[line1]);
    }else if(age<tipTime){
      const alpha=clamp((tipTime-age)*1.8,0,1);
      if(f.auto)note(false,small?['方向键接管']:['按方向键接管'],false,alpha);
      else{
        const broad=!stack&&span>=147;
        note(false,broad?['W 前进    S 减速','A D 转向']:['W 前进','S 减速','A D 转向'],false,alpha);
        note(true,broad?['空格 上升    C 下降','Shift 加速']:['空格 上升','C 下降','Shift 加速'],false,alpha);
      }
    }
  }
  P.AIR_CHART={paint,helm,bearing};
})();
