// 真实浏览器中的首帧、图鉴、跨层目录、指针缩放和相册回归，不使用玩家存档。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const [out,selection,mode='full']=process.argv.slice(2);
if(out)fs.mkdirSync(out,{recursive:true});
runPlaytest(async page=>{
  const list=await page.evaluate(()=>{
    const P=window.PP,I=P.isle;
    P.season=()=>'summer';
    Object.assign(P.G.save.settings,{fpMouse:false,fpFull:true,fpKeysHide:true,fpDist:0,fpMap:true});
    P.setView('isle');I.sync();I.fpStart();
    return ['home1','home2','home3','home0',...P.DEST.LIST];
  });
  const rows=[];
  for(const name of selection?selection.split(','):list){
    const {shots,record}=await page.evaluate(async({name,capture,mode})=>{
      const P=window.PP,I=P.isle,D=I.fpDebug,A=P.ATLAS;
      const home=name.startsWith('home'),id=home?null:name,lv=home?+name[4]:1;
      const check=(v,why)=>{if(!v)throw Error(name+' '+why);};
      if(D.mapState())D.mapToggle();
      if((I.dest()||null)!==id)I.travel(id);
      const f=I.fpState();f.mx=f.my=null;f.keys.clear();f.auto=f.mapGoal=null;
      const c=document.createElement('canvas'),g=c.getContext('2d',{willReadFrequently:true});
      const shots={},record={name,layouts:0,links:0,pages:0,labels:0,photo:0,markers:0};
      function image(n){
        if(capture)shots[n]=c.toDataURL('image/png').split(',')[1];
      }
      const text=g.fillText.bind(g);
      g.fillText=(t,...args)=>{
        check(typeof t!=='undefined'&&!/正在绘制|手动游往|水下古城|古城入口|undefined|NaN/.test(t),'错误地图字样 '+t);
        text(t,...args);
      };
      function resize(w,h){
        c.width=w;c.height=h;
      }
      function render(){
        g.fillStyle='#375353';g.fillRect(0,0,c.width,c.height);
        D.mapRender(g,c.width,c.height);
        const m=D.mapState();
        check(m?.r?.sc&&Number.isFinite(m.r.cu+m.r.cv),'坐标未就绪');
        return m;
      }
      function click(b){
        check(!!b,'控件缺失');D.mapClick(b[0]+b[2]/2,b[1]+b[3]/2);
      }
      function control(k){
        const btn=D.mapState().controls.find(b=>b[4]===k);check(btn,'没有 '+k);click(btn);return render();
      }
      function geometry(m){
        const {x,y,w,h,labels}=m.r;
        check(x>=0&&y>=0&&x+w<=c.width&&y+h<=c.height&&w>0&&h>0,'投影溢出');
        const boxes=[...m.controls,...m.tabs,m.close,...m.links.map(b=>[b.x,b.y,b.w,b.h])];
        const overlap=([x,y,w,h],[a,b,c,d])=>Math.min(x+w,a+c)-Math.max(a,x)>.32&&Math.min(y+h,b+d)-Math.max(y,b)>.32;
        for(let i=0;i<boxes.length;i++){
          const [a,b,cw,ch]=boxes[i];
          check(a>=0&&b>=0&&a+cw<=c.width&&b+ch<=c.height&&cw>0&&ch>0,'控件溢出 '+boxes[i]);
          const other=boxes.slice(i+1).find(q=>overlap(boxes[i],q));
          check(!other,'控件重叠 '+boxes[i]+' / '+other);
        }
        for(const l of labels){
          check(l.x>=x+1&&l.y>=y+1&&l.x+l.w<=x+w-1&&l.y+l.h<=y+h-1,'标注溢出 '+l.p.t);
          check(A.labelAt(m.r,l.x+l.w/2,l.y+l.h/2)===l.p,'点地名目标错误');
        }
        if(lv===0){
          const pins=m.stops.map(p=>p.hollow||p.kind).sort();
          check(pins.join('/')==='fog/pass/shelter/spring/stair','林谷步行地标缺失 '+pins);
          const icons=m.stops.map(A.pinKind).sort();
          check(icons.join('/')==='gate/home/site/stair/water','林谷地标图例错误 '+icons);
        }
      }
      resize(1112,720);
      const small=D.mapRender(g,1112,720);
      check(small?.sc&&Math.hypot(small.X(f.q.u)-108,small.Y(f.q.v)-108)<83,'小地图定位丢失');
      D.mapToggle();
      let m=render();
      if(m.lv!==lv){
        click(m.tabs.find(t=>t[4]===lv));m=render();
      }
      check(m.lv===lv,'楼层不符');
      record.cold=m.r.plate||'contour';
      // 无论解码进度如何，目录和图上位置第一帧都可点击。
      check(m.links.length>0,'首帧目录缺失');
      const art=A.warm(id,lv);
      check(await art.ready,'地图资源加载失败');
      const [u0,v0,u1,v1]=A.area(id,lv),rate=lv===0?24:16;
      check(art.im.width===(u1-u0)*rate&&art.im.height===(v1-v0)*rate&&art.im.width===art.im.height,'图源长宽与投影不符');
      if(id)for(let i=0;i<40&&!art.card;i++)await new Promise(r=>setTimeout(r,5));
      check(!id||art.card,'页眉风景缺失');
      m=render();check(m.r.baked,'底图未绘制');geometry(m);
      record.labels=m.r.labels.length;record.markers=m.stops.length;
      if(lv===0)check(m.stops.every(p=>m.r.labels.some(l=>l.p.t===p.t)),'宽屏林谷地名不全');
      image('spread');
      const stage=document.getElementById('stage');
      const stageCtx=stage.getContext('2d');
      stageCtx.save();stageCtx.resetTransform();stageCtx.drawImage(c,0,0,stage.width,stage.height);stageCtx.restore();
      const photo=P.journal.art.shot({x:.5,y:.5,zoom:1});
      check(P.journal.picnic.imageData(photo),'相册导出未通过');record.photo=photo.length;
      const group=()=>new Set(m.stops.map(p=>[p.t,p.key,p.room,p.address?.id,p.site?.i,p.animal,p.lamp,p.u,p.v].join('|')));
      const sizes=mode==='quick'?[[1112,720],[380,510]]:[[1112,720],[736,420],[614,357],[380,510],[344,258],[1600,900]];
      for(const [w,h]of sizes){
        resize(w,h);
        Object.assign(m,{page:0,z:1,open:false,cu:null,cv:null});
        m=render();
        geometry(m);
        const drawer=m.controls.some(b=>b[4]==='list');
        if(drawer){
          check(!m.links.length,'未展开的目录挡住小窗');
          if(w===380&&['metro','home1','home0','garden'].includes(name))image('phone');
          m=control('list');
        }
        const expected=group(),seen=new Set();
        const tabs=m.controls.filter(q=>String(q[4]).startsWith('shelf:')).map(q=>q[4]);
        if(id==='metro'&&h>300)check(tabs.length===4,'港口应有四个分册');
        const idKey=p=>[p.t,p.key,p.room,p.address?.id,p.site?.i,p.animal,p.lamp,p.u,p.v].join('|');
        const animals=new Set();
        for(const tab of tabs.length?tabs:[null]){
          if(tab)m=control(tab);
          const groupName=tab?.slice(6),current=new Set();
          if(w===1112&&tab)image(groupName);
          for(let page=0;page<m.pages;page++){
            check(m.page===page,'页码不同步');geometry(m);record.pages++;
            if(w===380&&!page&&['metro','home1','home0','garden'].includes(name))image('phone-menu'+(groupName?'-'+groupName:''));
            for(const {p,x,y,w,h}of m.links){
              check(Number.isFinite(p.u+p.v)&&p.t,'地点缺失 '+JSON.stringify(p));
              const key=idKey(p);
              check(!current.has(key)&&(!seen.has(key)||p.kind==='gate'),'重复目标 '+key);current.add(key);seen.add(key);
              if(p.animal)animals.add(p.animal);
              if(tab&&p.kind!=='gate')check(A.shelf(p)===groupName,'分册混淆 '+tab+' '+p.t);
              check(x+w<=c.width&&y+h<=c.height,'超界 '+key);
              record.links++;
            }
            if(m.pages>1)m=control('next');
          }
          if(tab)check(current.size-1===({fair:6,trade:9,home:7})[groupName]||groupName==='walk','门牌有误 '+tab+' '+[...current]);
          check(m.page===0,'未回到第一页');
        }
        if(id)check(P.DEST.wildPositions(id).every(a=>animals.has(a.pk)),'动物索引不可达');
        check(seen.size===expected.size&&[...expected].every(k=>seen.has(k)),'页数或位置缺失 '+[...expected].filter(k=>!seen.has(k)));
        if(tabs.length)m=control(tabs[0]);
        if(drawer)m=control('list');
        const old=m.r;
        m=control('in');check(!m.links.length&&m.z>1,'缩放时目录抢点击');
        m=control('home');check(m.z===1&&!m.cu&&!m.cv,'没有回到全景');
        record.layouts++;
      }
      resize(1112,720);m=render();
      if(m.links.length){
        const link=m.links[0];f.mx=link.x+11;f.my=link.y+12;m=render();
        check(m.hover?.t===link.p.t,'高亮位置错误');
        f.mx=f.my=null;
      }
      const pt=[Math.round(m.r.X(24)),Math.round(m.r.Y(24))];
      const world=r=>[r.cu+(pt[0]-r.x-r.w/2)/r.sc,r.cv+(pt[1]-r.y-r.h/2)/r.sc];
      const before=world(m.r);
      const wheel=deltaY=>window.dispatchEvent(new WheelEvent('wheel',{deltaY,clientX:pt[0],clientY:pt[1],bubbles:true,cancelable:true}));
      wheel(-70);m=render();const after=world(m.r);
      check(m.z>1&&Math.hypot(after[0]-before[0],after[1]-before[1])<.03,'缩放焦点漂移 '+[before,after]);
      for(let i=0;i<6;i++){wheel(-80);m=render();}
      const prior=[m.r.cu,m.r.cv];
      I.down(null,...pt);
      for(const event of ['mousemove','mouseup']){
        window.dispatchEvent(new MouseEvent(event,{clientX:pt[0]+52,clientY:pt[1]+33,bubbles:true}));
      }
      m=render();check(Math.hypot(m.r.cu-prior[0],m.r.cv-prior[1])>1&&!P.G.uiDrag&&!f.auto&&!f.mapGoal,'拖图误步行');
      if(['home1','metro','academy','brook'].includes(name))image('detail');
      m=control('home');
      click(m.close);
      check(!D.mapState(),'不能收起');
      if(!home||lv===1){
        resize(220,220);g.fillStyle='#1e5558';g.fillRect(0,0,220,220);
        D.mapRender(g,220,220);image('dial');
      }
      return {record,shots};
    },{name,capture:!!out,mode});
    for(const [k,raw] of Object.entries(shots))fs.writeFileSync(path.join(out,name+'-'+k+'.png'),Buffer.from(raw,'base64'));
    rows.push(record);console.error('PLAYTEST field chart',name,record.layouts,record.markers,record.pages);
  }
  if(!selection){
    // 旧外岛中的三处并入纵谷，检查全部可达站点及各楼层，避免重复图名顶数。
    assert.equal(list.length,22);
    assert.equal(new Set(list).size,list.length);
    assert.deepEqual(rows.map(x=>x.name),list);
  }
  return {rows,layouts:rows.reduce((s,r)=>s+r.layouts,0),links:rows.reduce((s,r)=>s+r.links,0)};
},{viewport:{width:1112,height:720},async setup(page){
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
}}).catch(e=>{console.error(e);process.exitCode=1;});
