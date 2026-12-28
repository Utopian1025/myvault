// 使用隔离档和软件绘制。传入证据目录可导出实际画布，加 --fallback 检查无底图时的首帧。
'use strict';
const fs=require('node:fs'),path=require('node:path');
const {runPlaytest}=require('./playtest-browser.cjs');
const args=process.argv.slice(2),fallback=args.includes('--fallback'),out=args.find(x=>!x.startsWith('--'));
if(out)fs.mkdirSync(out,{recursive:true});
runPlaytest(async page=>{
  const {log,shots}=await page.evaluate(async({fallback,capture})=>{
    const P=window.PP,I=P.isle,D=I.fpDebug,A=P.ATLAS;
    Object.assign(P.G.save.settings,{fpMouse:false,fpFull:true,fpKeysHide:true,fpDist:0,fpMap:true});
    P.setView('isle');I.sync();I.fpStart();I.travel('metro');
    const f=I.fpState(),shots={},log={fallback,directory:0,pins:0,gates:0,labels:0,frames:0,layouts:[]};
    f.mx=f.my=f.auto=f.mapGoal=null;
    const canvas=document.createElement('canvas'),g=canvas.getContext('2d',{willReadFrequently:true});
    const check=(v,msg)=>{if(!v)throw Error(canvas.width+'×'+canvas.height+' '+msg);};
    const photo=name=>{if(capture)shots[name]=canvas.toDataURL().split(',')[1];};
    const lines=[],pen=[],stroke=g.stroke.bind(g),fill=g.fillText.bind(g);
    g.fillText=(t,x,y,maxWidth)=>{
      check(t!=null&&!/正在绘制|绘制中|undefined|NaN|\[object Object\]/.test(t),'错误文字 '+t);
      lines.push({t,x,y,w:g.measureText(t).width,maxWidth});
      return maxWidth==null?fill(t,x,y):fill(t,x,y,maxWidth);
    };
    g.stroke=(...a)=>{
      if(a[0] instanceof Path2D){
        const t=g.getTransform();pen.push({path:a[0],x:t.e,y:t.f});
      }
      stroke(...a);
    };
    const reset=(w,h)=>{canvas.width=w;canvas.height=h;};
    function draw(){
      pen.length=lines.length=0;log.frames++;
      g.fillStyle='#38403f';g.fillRect(0,0,canvas.width,canvas.height);
      D.mapRender(g,canvas.width,canvas.height);
      const m=D.mapState();
      check(m?.r?.sc&&m.stops.length&&lines.some(l=>l.t===P.VELLORA.zh),'无地图或无标题');
      return m;
    }
    function press(id){
      const b=D.mapState().controls.find(b=>b[4]===id);
      check(b,'按钮丢失 '+id);D.mapClick(b[0]+b[2]/2,b[1]+b[3]/2);return draw();
    }
    function click(x,y,address){
      const {shelf,page,open}=D.mapState();
      D.mapClick(x,y);
      const goal=f.mapGoal;
      if(address){
        const [u,v]=address.stand||[address.u,address.v];
        check(!D.mapState()&&goal?.address===address&&goal.u===u&&goal.v===v,'点选 '+address.id+' 却走向 '+goal?.address?.id);
      }else check(!D.mapState()&&goal?.address?.gate&&goal.id==='metro','门前的回程图标没有选中');
      D.mapToggle();Object.assign(D.mapState(),{shelf,page,open});return draw();
    }
    reset(1112,720);D.mapToggle();
    let m=draw();log.first=m.r.plate||'contour';
    const first=m.links[0];check(first?.p.address,'首帧没有可选商家');
    m=click(first.x+8,first.y+10,first.p.address);
    const ok=await A.warm('metro',1).ready;
    check(ok!==fallback,'底图加载状态异常');await document.fonts.ready;
    m=draw();log.warm=m.r.plate||'contour';
    const places=m.stops.filter(p=>p.address?.pk);
    check(places.length===24,'港镇门牌数量 '+places.length);
    const shops=places.filter(p=>A.shelf(p)==='fair');
    for(const {address:a} of shops){
      const b=P.VELLORA.get(a.id),s=P.METRO.site(a.id);
      check(a.inscription===b.sign&&a.nm===b.name&&s.name===a.nm&&s.sign===a.inscription,'门楣或港务册不一致 '+a.id);
    }
    // 同一份图记须真正出现在行首、地图和罗盘。再比较单倍密度画心，防止不同路径缩小后糊成同一团。
    const motifs=new Map(),small=new Map();
    function stamps(list,r,y,dest){
      const masks=[];let gap=Infinity;
      for(const [i,p]of list.entries()){
        const x=18+30*i;pen.length=0;
        A.medallion(g,A.pinKind(p),x,y,r,null,false,p);
        check(pen.length===1,'图记路径缺失 '+p.t);dest.set(p.address,pen[0].path);
        const pix=g.getImageData(x-12,y-12,24,24).data,mask=[];
        for(let v=-12;v<12;v++)for(let u=-12;u<12;u++){
          if(Math.hypot(u+.5,v+.5)>r-.8)continue;
          const value=pix[((v+12)*24+u+12)*4+1];mask.push(Math.min(1,Math.max(0,(value-122)/116)));
        }
        for(const other of masks)gap=Math.min(gap,mask.reduce((n,a,i)=>n+Math.abs(a-other[i]),0));
        masks.push(mask);
      }
      check(new Set(dest.values()).size===list.length&&gap>(r<8?.65:4),'图记不可区分 '+gap);
      return +gap.toFixed(2);
    }
    reset(728,66);g.fillStyle='#f2e2bb';g.fillRect(0,0,728,66);
    log.icons=stamps(places,9,15,motifs);log.dial=stamps(shops,5.17,46,small);
    photo('stamps');
    D.mapToggle();reset(220,220);pen.length=0;
    // 罗盘用独立画布超采样，跟踪实际画过的路径，并通过 drawImage 的缩放还原到面板坐标。
    // 只计入确实合成到本帧的图层，保留对门牌样式和最终位置的检查。
    const layers=new Map(),proto=CanvasRenderingContext2D.prototype,ink=proto.stroke,blit=g.drawImage;
    let dial;
    try{
      proto.stroke=function(...a){
        if(a[0] instanceof Path2D){
          const t=this.getTransform(),paths=layers.get(this.canvas)||[];
          paths.push({path:a[0],x:t.e,y:t.f});layers.set(this.canvas,paths);
        }
        return ink.apply(this,a);
      };
      g.drawImage=function(layer,...a){
        if(layers.has(layer)){
          check(a.length===4,'罗盘图层变换未知');
          const [x,y,w,h]=a;
          for(const s of layers.get(layer))pen.push({path:s.path,x:x+s.x*w/layer.width,y:y+s.y*h/layer.height});
        }
        return blit.call(this,layer,...a);
      };
      dial=D.mapRender(g,220,220);
    }finally{proto.stroke=ink;g.drawImage=blit;}
    const at=(x,y,path)=>pen.some(s=>s.path===path&&Math.hypot(s.x-x,s.y-y)<.8);
    for(const p of shops)check(at(dial.X(p.u),dial.Y(p.v),small.get(p.address)),'罗盘图记错误 '+p.t);
    photo('dial');
    const shapes=fallback?[[380,510],[1112,720]]:[[344,258],[350,342],[380,510],[530,390],[1112,720],[1600,900]];
    for(const [w,h]of shapes){
      reset(w,h);D.mapToggle();m=draw();
      const drawer=m.controls.some(b=>b[4]==='list'),summary={w,h,pages:0,places:0};
      for(const tab of ['fair','trade','home','walk']){
        if(drawer)m=press('list');
        m=press('shelf:'+tab);
        const group=places.filter(p=>A.shelf(p)===tab);
        for(let page=0;page<m.pages;page++){
          const links=m.links.filter(l=>motifs.has(l.p.address));summary.pages++;
          for(const b of links){
            const {address:a}=b.p;f.mx=b.x+b.w/2;f.my=b.y+b.h/2;m=draw();
            const name=a.inscription||a.sign,title=name?a.nm+' · '+name:a.nm;
            const info=lines.find(l=>l.t===title&&l.y<m.r.y);
            check(m.hover?.address===a&&info&&info.w<=info.maxWidth+.5,'悬停标题错位或被挤压 '+a.id);
            check(pen.some(s=>s.path===motifs.get(a)&&s.x>b.x&&s.x<b.x+39&&Math.abs(s.y-f.my)<1),'目录图记错位 '+a.id);
            if((w===380||w===1112)&&['market','post-spring','quay','ferry'].includes(a.id)||w===530&&a.id==='glazier')photo(w+'-'+a.id);
            m=click(f.mx,f.my,a);summary.places++;log.directory++;
          }
          if(m.pages>1)m=press('next');
        }
        if(drawer)m=press('list');
        if(w===380||w===344||w===350||w===1112)photo(w+'-'+tab);
        const labels=m.r.labels;
        for(const [i,l]of labels.entries()){
          check(!labels.slice(i+1).some(o=>l.x<o.x+o.w&&o.x<l.x+l.w&&l.y<o.y+o.h&&o.y<l.y+l.h),'地名重叠 '+l.p.t);
          check(A.labelAt(m.r,l.x+l.w/2,l.y+l.h/2)===l.p,'标签不可选 '+l.p.t);log.labels++;
        }
        for(const p of group){
          const x=m.r.X(p.u),y=m.r.Y(p.v);
          const glyph=small.has(p.address)&&m.r.s<2.22?small.get(p.address):motifs.get(p.address);
          check(at(x,y,glyph),'图内图记错误 '+p.t);
          check(A.nearest(m.r,m.stops,x,y)?.address===p.address,'中心点错误 '+p.t);
          m=click(x,y,p.address);log.pins++;
        }
        const gate=m.stops.find(p=>p.kind==='gate'),a=m.r.X(gate.u),b=m.r.Y(gate.v);
        for(const [dx,dy]of [[0,0],[-4,0],[4,0],[0,4]]){
          m=click(a+dx,b+dy);log.gates++;
        }
      }
      check(summary.places===places.length,'目录有遗漏');log.layouts.push(summary);
      D.mapToggle();
    }
    return {log,shots};
  },{fallback,capture:!!out});
  if(out){
    for(const [id,png]of Object.entries(shots))fs.writeFileSync(path.join(out,id+'.png'),Buffer.from(png,'base64'));
    fs.writeFileSync(path.join(out,'atlas-signs.json'),JSON.stringify(log,null,2));
  }
  return log;
},{nativeGPU:false,viewport:{width:1112,height:720},async setup(page){
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
  await page.route(/^https?:/,r=>r.abort());
  if(fallback)await page.route(/\/art\/atlas\/(small|metro)\.js$/,r=>r.fulfill({contentType:'application/javascript',body:'void 0;'}));
}}).catch(e=>{console.error(e);process.exitCode=1;});
