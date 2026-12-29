// node scripts/test-civic-live.cjs ../Desktopia-evidence/B9/town/civic [watch,order,stock,west,people,facade,roster]
// roster 可追加 --legacy 独立复查旧版 6200 面含工具限制。
// 维洛拉固定时刻实拍。隔离档，地图、物理、柜台结算、WebGL 上传与异步拾取都走正式入口。
'use strict';
const path=require('node:path'),fs=require('node:fs');
const {runPlaytest}=require('./playtest-browser.cjs');
const out=process.argv[2],modes=(process.argv[3]||'watch,order,stock,west,people,facade').split(',');
if(out)fs.mkdirSync(out,{recursive:true});
const width=1112,height=720;
const options={nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport:{width,height},async setup(page){
  page.setDefaultTimeout(180000);
  await page.addInitScript(()=>{
    window.requestAnimationFrame=()=>0;
    const Real=Date;
    window.civicNow=+new Real(2026,9,13,10,2);
    window.Date=class extends Real {
      constructor(...args){super(...(args.length?args:[window.civicNow]));}
      static now(){return window.civicNow;}
    };
    let seed=1013;
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  });
  await page.exposeFunction('civicSnap',(key,jpeg)=>{
    if(!out||!/^[\w-]+$/.test(key))throw Error('证据目录或图名无效');
    const bytes=Buffer.from(jpeg,'base64');
    if(bytes.length<7000)throw Error(key+' 画面为空');
    fs.writeFileSync(path.join(out,key+'.jpg'),bytes);
  });
  await page.exposeFunction('civicOrder',async id=>{
    if(!/^[a-z_]+$/.test(id))throw Error('购物样例无效');
    const button=async act=>{
      const [x,y]=await page.evaluate(act=>{
        const el=document.querySelector('.metro-book [data-bay="'+act+'"]');
        if(!el||el.disabled)throw Error('柜台按钮不可用 '+act);
        el.scrollIntoView({block:'nearest'});
        const r=el.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
        if(!el.contains(document.elementFromPoint(x,y)))throw Error('柜台按钮被遮挡 '+act);
        return [x,y];
      },act);
      await page.mouse.click(x,y);
    };
    await button('sel:'+id);
    const checklist=await page.evaluate(()=>document.querySelector('.metro-book .mb-checklist')?.textContent);
    if(out){
      const clip=await page.locator('.metro-book').boundingBox();
      if(!clip)throw Error('未看到柜台 '+id);
      await page.screenshot({path:path.join(out,'ui-'+id+'.png'),clip});
    }
    await button('buy');await page.keyboard.press('Escape');
    if(await page.locator('.metro-book').count())throw Error('未退回柜台 '+id);
    return checklist;
  });
}};
runPlaytest(async page=>{
  const result=await page.evaluate(async({modes,save,legacy})=>{
    const I=PP.isle,D=I.fpDebug,C=PP.METRO3D,M=PP.METRO,G=PP.g3,J=PP.journal;
    if(!G.init())throw Error('WebGL2 初始化失败');
    const env=PP.env.get();
    let phase='day',light=1;
    PP.season=()=>'autumn';PP.env.get=()=>({...env,time:{...env.time,light,phase},fx:{}});
    const at=h=>{window.civicNow=+new Date(2026,9,13,h,2);phase=h<7||h>19?'night':h>=18?'dusk':'day';light=phase==='day'?1:phase==='night'?0:.24;};
    Object.assign(PP.G.save.settings,{fpKeysHide:true,fpFull:true,fpHands:true,fpMouse:false,fpDist:0,isleBg:true,fpQ:'fine',islePix:false,fpAdaptive:false});
    PP.setView('isle');I.sync();I.fpStart();
    await PP.HORIZON.prepare('metro').ready;
    I.travel('metro');D.rebuild();D.nav();
    const f=I.fpState(),spawn={...f.q},canvas=document.createElement('canvas');
    canvas.width=PP.G.W;canvas.height=PP.G.H;
    const ctx=canvas.getContext('2d'),gl=G.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
    const driver=gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL??gl.RENDERER);
    const report={driver,spawn,actions:[],photos:[],fail:[]};
    const check=(test,why)=>{if(!test)report.fail.push(why);};
    const raw=performance.now.bind(performance),upload=G.upload;
    let stamp,actors=[];
    Object.defineProperty(performance,'now',{configurable:true,value:()=>stamp??raw()});
    // 读取驱动实际收到的网格和拾取编号，不向画面添加测试物件。
    G.upload=function(mesh,...args){
      const r=upload.call(this,mesh,...args);
      // 城市和主角现在分别提交。保留同一帧里两次上传的完整清单，后来的主角批次不能抹去店铺夹板。
      if(mesh.actorBatch)for(const a of r.actors)actors.push({pk:a.pk>>5,n:a.shape.indices.length/3});
      return r;
    };
    const clipped=()=>D.bodyHits(f.q.u,f.q.v,f.q.z+.1,7.69);
    // 坡道的实脚高度由人物碰撞圆盘内最高的可踏点和体素层决定。
    const groundMatches=(u,v,z)=>{
      const samples=[C.walkZ(u,v)];
      for(let j=0;j<8;j++)samples.push(C.walkZ(u+.415*Math.cos(j*Math.PI/4),v+.415*Math.sin(j*Math.PI/4)));
      return Number.isFinite(z)&&z>=Math.min(...samples)-.28&&z<=Math.max(...samples)+.28;
    };
    const put=(u,v)=>{
      const z=D.surf(u,v,C.walkZ(u,v)+.71).z;
      Object.assign(f.q,{u,v,z,lv:1});
      Object.assign(f,{swim:false,air:false,under:false,auto:null,mapGoal:null,mx:null,my:null,vz:0,crouch:false,glide:false,freeMouse:false});
      f.keys.clear();
      if(!groundMatches(u,v,z)||clipped())report.fail.push('相机落点 '+[u,v,z]);
    };
    const face=(u,v,z)=>{
      f.yaw=Math.atan2(v-f.q.v,u-f.q.u);
      for(let j=0;j<3;j++){
        Object.assign(f,{camZ:null,eyeH:null,_cam:null,_camT:null});
        const [x,y,h]=D.cam().eye;
        f.pitch=Math.atan2((z-h)*1.155,2.83*Math.hypot(u-x,v-y));
      }
    };
    let sheet,placed=0;
    const flush=()=>window.civicSnap('panel-'+Math.floor((placed-1)/9),sheet.toDataURL('image/jpeg',.945).split(',')[1]);
    const panel=async(key,frame)=>{
      const i=placed++%9,w=377,h=Math.round(w*frame.height/frame.width);
      if(i===0){
        sheet=document.createElement('canvas');sheet.width=3*w;sheet.height=3*(h+21);
        const g=sheet.getContext('2d');g.fillStyle='#1b2a34';g.fillRect(0,0,sheet.width,sheet.height);
      }
      const g=sheet.getContext('2d'),x=i%3*w,y=Math.floor(i/3)*(h+21);
      g.drawImage(frame,x,y,w,h);g.fillStyle='#e7efe7';g.font='14px sans-serif';g.fillText(key,x+6,y+h+15);
      if(i===8)await flush();
    };
    const snap=async(key,t,keep=true)=>{
      stamp=1000*t;
      Object.assign(f,{last:stamp,aim:null,aimT:-Infinity,waitPick:null,camZ:null,eyeH:null,_cam:null,_camT:null,fade:0});
      G.cancelHover();
      for(let i=0;i<4&&(i<2||!f.aim);i++){
        ctx.clearRect(0,0,canvas.width,canvas.height);f.last=stamp;actors=[];
        I.renderBack(ctx);I.renderFront(ctx);
        gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
        if(f._herr||gl.isContextLost()||gl.getError())throw Error(key+' WebGL '+f._herr);
        await new Promise(r=>setTimeout(r,1));
      }
      const hot=D.hot(),r=I.rect(),photo={key,t,h:new Date().getHours(),at:{...f.q},yaw:f.yaw,pitch:f.pitch,
        pk:hot?.pk,k:hot?.k,actor:actors,clipped:!!clipped()};
      stamp=null;
      report.photos.push(photo);check(!photo.clipped,key+' 相机受阻');
      if(save&&keep){
        const frame=document.createElement('canvas');frame.width=r.vw;frame.height=r.vh;
        frame.getContext('2d').drawImage(canvas,-r.vx0,-r.vy0);
        await window.civicSnap(key,frame.toDataURL('image/jpeg',.962).split(',')[1]);
        await panel(key,frame);
      }
      return {hot,photo};
    };
    const walk=()=>{
      let n=0,hits=0;
      for(;n<1600&&(f.mapGoal||f.auto);n++){
        D.tick(1/30);if(clipped())hits++;
      }
      for(let i=0;i<12;i++)D.tick(1/30);
      return {n,hits,arrived:!f.mapGoal&&!f.auto&&!f.swim&&I.dest()==='metro'};
    };
    if(modes.includes('watch')){
      console.log('PLAYTEST 维洛拉猫、鸥观察点');
      const times=[0,1.9,3.94,5.1,6.49,9.32,14.9,24.5,42.43,54.1,62.53,70.49,78.17];
      for(const t of times){
        put(spawn.u,spawn.v);
        for(const pk of [7200,7201]){
          const key='walk-'+pk+'-'+Math.round(t*100);
          stamp=1000*t;
          D.mapToggle();D.mapRender(ctx,canvas.width,canvas.height);
          const link=D.mapState().links.find(l=>l.p.animal===pk);
          if(!link)throw Error(key+' 地图索引缺失');
          D.mapClick(link.x+108,link.y+26);
          if(f.mapGoal?.animal!==pk||D.mapState())throw Error(key+' 地图选择失败');
          const leg=walk();
          const {hot,photo}=await snap(key,t);
          const seen=photo.actor.some(a=>a.pk===7419);
          stamp=1000*t;
          const blocked=hot&&D.fpRange(hot),ok=hot?.pk===pk&&hot?.k==='resident'&&!blocked;
          if(ok)I.click(hot);
          stamp=null;
          const a=PP.DEST.wildPositions('metro').find(a=>a.pk===pk);
          report.actions.push({key,...leg,pk:hot?.pk,seen,blocked,distance:Math.hypot(f.q.u-a.u,f.q.v-a.v)});
          check(ok&&seen&&!leg.hits&&leg.arrived,key+' 拾取 '+photo.pk+' 布鲁诺在场 '+seen);
        }
      }
    }
    // 只设置临时测试档的余额。库存、价格、购物单、成交与补货按游戏执行。
    const economy=PP.econ.E();
    economy.fish=2000;
    const buy=(s,id,n)=>{
      const res=M.buy(M.view(s.pk),id,n);
      if(!res.ok)throw Error('购买失败 '+id+' × '+n+' '+JSON.stringify(res));
    };
    if(modes.includes('order')){
      console.log('PLAYTEST 手记与三维柜台');
      put(spawn.u,spawn.v);
      const budget=economy.fish;
      check(J.addProject('meal','milkbread')&&J.addProject('home','forest'),'加入计划');
      check(economy.fish===budget,'加入清单扣款');
      for(const [i,list] of [[0,['freshmilk']],[1,['breadflour']],[3,['kit_oak','kit_clay']]]){
        const s=C.sites[i];
        D.walkAddress(s);
        const leg=walk(),key='order-'+s.id;
        check(leg.arrived&&!leg.hits&&C.room(f.q.u,f.q.v)===s.room,key+' 实走');
        let prev;
        for(let n=list.length;n>=0;n--){
          const {photo,hot}=await snap(key+'-'+n,11.204);
          const need=J.listForShop(s.pk);
          const mesh=photo.actor.filter(a=>a.pk===s.pk).map(a=>a.n);
          const item={key,remaining:n,...leg,need,mesh,pk:photo.pk,balance:economy.fish};
          report.actions.push(item);
          check(photo.pk===s.pk&&need.reduce((k,a)=>k+a.n,0)===n,key+' 准星或需求 '+n);
          // 实际交易会单独上传本次递出的手持物。夹板留在陈列架之后。
          const clip=mesh.filter(q=>q===112||q===118);
          check(clip.length===(n?1:0)&&(!n||clip[0]===(n===1?112:118)),key+' 夹板 '+n);
          if(prev)check(mesh.at(-1)!==prev.at(-1),key+' 夹板未随采购单变化 '+n);
          prev=mesh;
          if(n){
            const id=list[list.length-n],before=economy.bag[id]||0;
            stamp=11204;
            if(hot?.pk!==s.pk||D.fpRange(hot))throw Error('未对准可操作柜台 '+key);
            I.click(hot);
            stamp=null;
            item.checklist=await window.civicOrder(id);
            check(item.checklist?.includes('还差 1 份'),key+' 购物单提示 '+id+' '+item.checklist);
            check(economy.bag[id]===before+1,key+' 到货 '+id);
            f.freeMouse=false;f.mx=f.my=null;
          }
        }
      }
      check(budget-economy.fish===18,'计划采购支出 '+(budget-economy.fish));
      check(J.removeProject('meal','milkbread')&&J.removeProject('home','forest'),'取消计划');
      const projects=PP.DEST.LIST.filter(id=>J.addProject('home',id));
      const bulk=J.listForShop(7403).reduce((k,a)=>k+a.n,0);
      check(bulk>9,'购物单两位数样例');
      const {photo}=await snap('order-works-bulk-'+bulk,11.204);
      check(photo.pk===7403&&photo.actor.some(a=>a.pk===7403&&a.n>118&&a.n<165),'两位数夹板');
      for(const id of projects)check(J.removeProject('home',id),'收起 '+id);
      check(economy.fish===budget-18,'编辑购物单扣款');
    }
    const crop=()=>{
      const r=I.rect(),w=Math.floor(.54*r.vw),h=Math.floor(.62*r.vh);
      return ctx.getImageData(r.vx0+Math.floor((r.vw-w)/2),r.vy0+Math.floor((r.vh-h)/2),w,h).data;
    };
    const delta=(a,b)=>{
      let n=0;
      for(let i=0;i<a.length;i+=4)if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>78)n++;
      return n;
    };
    if(modes.includes('stock')){
      console.log('PLAYTEST 五家商铺的货架、玻璃柜和虾缸');
      // 依次为店铺、实物、相机和柜内焦点。相机在可行走地面。
      const views=[
        [0,'apple,peach',-1.96,6.84,-2.788,3.14,3.72],
        [0,'pear,carrot',1.96,6.84,2.788,3.14,3.72],
        [0,'henegg,potato,freshmilk',-.42,1.323,-3.78,-.39,5.45],
        [0,'tomato,corn,berry,cabbage',.42,1.323,3.78,-.39,5.34],
        [1,'breadflour',-1.22,1.627,-3.39,.721,4.118],
        [1,'d_milkbread',-.62,1.62,-1.535,-.64,5.56],
        [2,'tulip',-.68,1.452,-2.05,-.686,6.2],
        // 水磨桥现有一张落地的工作台。旧镜头在台内，改从同一排木样前的街巷接近。
        [3,'kit_oak',-1.191,6.631,-2.642,3.69,3.73],
        [3,'kit_glass',1.59,6.69,2.642,3.69,3.73],
        [3,'kit_clay',-.42,1.536,-3.581,.53,4.257],
        [4,'bait_shrimp',-.68,1.48,-1.632,-.672,5.16]
      ];
      const ids=views.flatMap(v=>v[1].split(','));
      const stock=()=>Object.fromEntries(ids.map(id=>[id,M.tick().stock[id]]));
      const photos=async label=>{
        const list=[];
        for(const [i,name,x,y,u,v,h] of views){
          const s=C.sites[i],key='rack-'+name.split(',')[0]+'-'+label;
          if(name==='kit_oak'){
            put(...s.outside);
            const [a,b]=s.uv(x,y);
            D.walkAddress({u:a,v:b});
            let steps=0,hits=0;
            while((f.auto||f.mapGoal)&&steps++<180){
              D.tick(1/60);
              if(f.air||f.swim||clipped())hits++;
            }
            const d=Math.hypot(f.q.u-a,f.q.v-b);
            report.actions.push({key,steps,hits,d});
            check(D.navFree(1,a,b)&&!hits&&!f.auto&&!f.mapGoal&&d<.03,'木样前街巷不可达');
          }
          put(...s.pt(x,y));face(...s.pt(u,v,h));
          const {photo}=await snap(key,16.642);
          list.push({key,pixels:crop(),pk:photo.pk});
        }
        return list;
      };
      report.before=stock();
      const before=await photos('full');
      for(const id of ids){
        const s=C.find(M.goods[id].shop);
        put(...s.stand);
        buy(s,id,report.before[id]);
      }
      report.sold=stock();
      check(ids.every(id=>report.sold[id]===0),'商品未售完');
      const sold=await photos('empty');
      let steps=0;
      for(;steps<40&&!ids.every(id=>M.tick().stock[id]>0);steps++){
        window.civicNow+=M.STEP;M.tick();
      }
      report.steps=steps;report.refill=stock();
      check(ids.every(id=>report.refill[id]>0),'补货超时');
      const refill=await photos('again');
      for(let i=0;i<views.length;i++){
        const key=before[i].key,empty=delta(before[i].pixels,sold[i].pixels),again=delta(sold[i].pixels,refill[i].pixels);
        report.actions.push({key,empty,again,picks:[before[i].pk,sold[i].pk,refill[i].pk]});
        check(empty>120&&again>120,key+' 货架变化不足');
      }
    }
    if(modes.includes('west')){
      console.log('PLAYTEST 南门至花房的西堤步道');
      const [hill,,,mill,orchard]=C.lanes;
      const pts=[...hill.slice(1),...mill.slice(1),...orchard.slice(1,6)];
      at(18);put(...pts[0]);D.tick(1/60);
      for(let i=1;i<pts.length;i++){
        let n=0,hits=0;
        const [u,v]=pts[i];
        for(;n<300;n++){
          const x=u-f.q.u,y=v-f.q.v;
          if(Math.hypot(x,y)<.127)break;
          f.yaw=Math.atan2(y,x);f.keys.add('f');D.tick(1/60);
          if(clipped())hits++;
        }
        f.keys.clear();
        const key='west-'+i,d=Math.hypot(u-f.q.u,v-f.q.v);
        check(d<.127&&!hits&&!f.air&&!f.swim&&I.dest()==='metro',key+' 行走受阻');
        report.actions.push({key,n,hits,d});
        if([1,4,6,8,11,13,15].includes(i)&&i+2<pts.length){
          const [x,y]=pts[i+2];
          face(x,y,C.walkZ(x,y)+3.025);
          await snap(key,39.358+i*2.348);
        }
      }
      const [lx,ly]=C.lamps[2];
      at(21);put(...pts[6]);face(lx,ly,C.walkZ(lx,ly)+2.43);
      economy.trailLights||={};economy.trailLights.metro=0;
      await snap('west-on',68.831);const on=crop();
      economy.trailLights.metro=(1<<C.lamps.length)-1;
      await snap('west-off',68.831);const changed=delta(on,crop());
      economy.trailLights.metro=0;
      report.actions.push({key:'west-lights',changed});check(changed>20,'嵌灯开关无变化');
    }
    if(modes.includes('people')){
      console.log('PLAYTEST 十位街坊的近景和交谈拾取');
      const times=[[7419,10,8.462],[7418,10,1.773],[7411,10,12.456],[7410,10,27.418],
        [7412,5,8.992],[7413,19,18.427],[7414,19,11.92],[7415,20,27.384],[7416,21,21.951],[7417,18,18.816]];
      for(const [pk,h,t] of times){
        at(h);
        const p=C.people(t,h,null).find(a=>a.pk===pk),key='person-'+pk;
        if(!p){check(false,key+' 未到岗');continue;}
        let landed=false;
        for(const offset of [.238,-.225,.56,-.53,0,1.18,-1.06,1.73,-1.84,2.45,Math.PI,-2.355,2.897]){
          const a=p.yaw+offset,u=p.u+3.56*Math.cos(a),v=p.v+3.56*Math.sin(a);
          const floor=C.walkZ(u,v),actual=D.surf(u,v,floor+.71).z;
          if(C.room(u,v)||floor<1||!groundMatches(u,v,actual)||D.bodyHits(u,v,actual+.1,7.69))continue;
          put(u,v);face(p.u,p.v,p.z+4.46);
          const {photo}=await snap(key,t);
          if(photo.pk===pk&&photo.actor.some(a=>a.pk===pk)){landed=true;break;}
        }
        report.actions.push({key,h,t,landed});check(landed,key+' 画面与拾取不符');
      }
    }
    if(modes.includes('facade')){
      console.log('PLAYTEST 六块门楣的正面和左右侧机位');
      at(10);
      for(const s of C.sites){
        const x=0,y=s.d+({garden:3.18,bakery:5.016,pier:5.016}[s.id]||5.87);
        for(const offset of [-.22,0,.22]){
          const key='sign-'+s.id+'-'+(offset===0?'mid':offset<0?'left':'right');
          put(...s.pt(x+offset,y));face(...s.pt(s.sign.x,s.sign.y,s.sign.z));
          await snap(key,31.964);
        }
      }
    }
    if(modes.includes('roster')){
      // 造型定点检查，单人陈列在同一段港城道路。此项不替代实际排班及路线行走。
      at(11);put(spawn.u,spawn.v);
      const real=C.dyn,shift=PP.TOWNLIFE?.show,u=23.933,v=39.631,z=C.walkZ(u,v);
      const facing=Math.atan2(spawn.v-v,spawn.u-u);
      if(shift){
        // 同一个拾取号不能同时有通勤远景和摆拍近景。先按原日程检查独立一帧，再分开拍工装。
        const {photo}=await snap('shift',18.132);
        const groups=new Map();
        for(const a of photo.actor)if(a.pk>=7550&&a.pk<7568)groups.set(a.pk,1+(groups.get(a.pk)||0));
        check(groups.size>0&&[...groups.values()].every(n=>n<=2),'真实班次人物重复或未到场 '+JSON.stringify([...groups]));
        report.actions.push({key:'shift',real:[...groups]});
      }
      try{
        if(shift)PP.TOWNLIFE.show=()=>{};
        let total=0;
        for(const [i,a] of PP.VELLORA.roster.slice(9).entries()){
          const pk=7550+i,pose={id:a.id,pk,u,v,z,yaw:facing+.221,step:0,pace:0,working:true,ground:C.walkZ};
          C.dyn=(m,o)=>{C.resident(m,o,pose);return m;};
          face(u,v,z+4.421);
          const key='post-'+a.id;
          const {photo}=await snap(key,18.132+.621*i);
          const present=photo.actor.filter(row=>row.pk===pk);
          const triangles=present.reduce((n,x)=>n+x.n,0);
          // 实际上传同时检查人体、较小的器具批次和所有值岗岗位。不要只靠相加后的总面数判断。
          const body=Math.max(...present.map(m=>m.n)),item=Math.min(...present.map(m=>m.n));
          check(present.length===2&&triangles>2400&&triangles<(legacy?6200:6800)&&body<6600&&item>0&&item<660,
            key+' 人物或工具上传异常 '+JSON.stringify(present));
          total+=triangles;
          report.actions.push({key,pk,triangles,body,item});
        }
        check(total<6200*PP.VELLORA.roster.slice(9).length,'全员工装合计 '+total);
      }finally{C.dyn=real;if(shift)PP.TOWNLIFE.show=shift;}
    }
    if(save&&placed%9)await flush();
    return report;
  },{modes,save:!!out,legacy:process.argv.includes('--legacy')});
  if(out)fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(result,null,2));
  if(result.fail.length)throw Error('维洛拉复核 '+JSON.stringify(result.fail));
  return {driver:result.driver,photos:result.photos.length,actions:result.actions.length,fail:result.fail};
},options).catch(e=>{console.error(e);process.exitCode=1;});
