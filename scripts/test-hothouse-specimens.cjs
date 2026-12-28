// 独立载入正式花盆、图鉴和网格。需要实景时设置 DESKTOPIA_SPECIMEN_SHOTS 指向证据目录。
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const ZK=2.83/1.155;
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];

// 花心到眼睛的线段被花瓣或叶片挡住多长。由接触点向相机做双面相交。
function cover(mesh,target,eye) {
  const dir=sub(eye,target),len=Math.hypot(dir[0],dir[1],dir[2]/ZK);
  let max=0;
  for(let j=0;j<mesh.p.length;j+=9){
    const a=mesh.p.slice(j,j+3),b=sub(mesh.p.slice(j+3,j+6),a),c=sub(mesh.p.slice(j+6,j+9),a);
    const p=cross(dir,c),det=dot(b,p);
    if(Math.abs(det)<1e-9)continue;
    const t=sub(target,a),u=dot(t,p)/det;
    if(u<0||u>1)continue;
    const h=cross(t,b),v=dot(dir,h)/det;
    if(v<0||u+v>1)continue;
    const d=dot(c,h)/det;
    if(d>0&&d<1)max=Math.max(max,d*len);
  }
  return max;
}
function geometry(){
  const {P,load}=require('./isolated-castle.cjs')();
  Object.assign(P.econ,{sceneName:x=>x,ITEMS:{},CROPS:{}});
  load('js/life');
  const {FORT:F,g3,CITY,LIFE}=P,[u,v]=F.RM.green.c,base=F.Z[1]+1.846;
  const rows=[],z=[7.2,3.6];
  assert.equal(CITY.flowerPoint(null,2,0,0,0,0),null);
  for(const id of LIFE.RARE_IDS){
    const plant=LIFE.PL[id],triangles=[],coverByHeight=[0,0];
    let radius=0,height=0,area=Infinity,clipped=0,missing=0,tag=0;
    for(let stage=0;stage<4;stage++)for(const [slot,[x,y]] of F.GPOTS.entries()){
      const a=Math.atan2(v-y,u-x),c=Math.cos(a),s=Math.sin(a);
      const args=[plant,stage,x,y,base,a],m=new g3.Mesh().pk(160+slot),key=[id,stage,slot].join('/');
      const surface=plant.aquatic?.025:0,target=CITY.flowerPoint(...args);
      CITY.specimen(m,...args,surface);
      assert.ok(target?.length===3&&target.every(Number.isFinite)&&target[2]>base+surface,key+' 接触点在土面下');
      if(plant.aquatic){
        const dry=new g3.Mesh();
        CITY.specimen(dry,...args,-.053);
        assert.ok(dry.p.every(Number.isFinite),key+' 低水位坐标');
        assert.ok(dry.p.some((v,j)=>j%3===2&&v<=base-.053),key+' 低水位悬空');
        assert.ok(dry.p.some((v,j)=>j%3===0&&Math.hypot(v-target[0],dry.p[j+1]-target[1],dry.p[j+2]-target[2])<1e-7),
          key+' 低水位接触点偏移');
        if(plant.id==='lotus'&&stage){
          const drops=dry.p.filter((val,j)=>j%3===2&&Math.abs(m.p[j]-val-.078)<1e-6);
          assert.ok(drops.length>600,key+' 睡莲浮叶没有随水面下降');
        }
      }
      assert.ok(m.m.length&&m.m.every(n=>Math.floor(n/32)===160+slot),key+' 盆号不符');
      for(const k of ['p','n','c'])assert.ok(m[k].every(Number.isFinite),key+' 位置、法线或颜色溢出');
      const faces=m.p.length/9;
      assert.ok(faces<=4000,key+' 超出缓存预算');
      if(!slot)triangles.push(faces);
      let dist=Infinity,bottom=Infinity,top=-Infinity,spread=0;
      for(let j=0;j<m.p.length;j+=3){
        const dx=m.p[j]-x,dy=m.p[j+1]-y,h=m.p[j+2]-base;
        const d=dx*c+dy*s,l=dy*c-dx*s-.319,front=d+.562+.082*(h-.79);
        const panel=Math.abs(l)<.282&&Math.abs(front)<.064&&h>.794&&h<1.462;
        const stake=Math.hypot(l,front)<.043&&h<1.096;
        if(panel||stake)clipped++;
        dist=Math.min(dist,Math.hypot(m.p[j]-target[0],m.p[j+1]-target[1],m.p[j+2]-target[2]));
        radius=Math.max(radius,Math.hypot(dx,dy));height=Math.max(height,h);bottom=Math.min(bottom,h);top=Math.max(top,h);
        if(h>surface+.012)spread=Math.max(spread,Math.hypot(dx,dy));
        assert.ok(Math.abs(Math.hypot(m.n[j],m.n[j+1],m.n[j+2])-1)<.001,key+' 法线长度');
        if(j%9)continue;
        const origin=m.p.slice(j,j+3);
        area=Math.min(area,Math.hypot(...cross(sub(m.p.slice(j+3,j+6),origin),sub(m.p.slice(j+6,j+9),origin))));
      }
      if(dist>1e-7)missing++;
      // 从常规站位打向编号的九条视线。实机测试还会查看其余机位。
      if(stage===3)for(const h of [1.005,1.117,1.219])for(const side of [-.085,0,.085]){
        const depth=-.562-.082*(h-.79)+.059,lat=.319+side;
        const center=[x+depth*c-lat*s,y+depth*s+lat*c,base+h];
        if(cover(m,center,[x+2.15*c,y+2.15*s,F.Z[1]+7.2])>.001)tag++;
      }
      assert.ok(bottom<.003,key+' 悬空');
      assert.ok(top>surface+.047&&spread>.097,key+' 盆面上没有清晰的种苗');
      for(const i of [0,1])coverByHeight[i]=Math.max(coverByHeight[i],cover(m,target,[x+2.15*c,y+2.15*s,F.Z[1]+z[i]]));
    }
    const round=x=>Number(x.toFixed(4)),row={id,triangles,radius:round(radius),height:round(height),area:area.toExponential(2),clipped,missing,tag,cover:coverByHeight.map(round)};
    rows.push(row);
  }
  console.table(rows.map(o=>({...o,triangles:o.triangles.join('/'),cover:o.cover.join('/')})));
  for(const o of rows){
    assert.ok(o.radius<.948&&o.height<5.25,o.id+' 越出盆沿或视线');
    assert.ok(o.area>1e-7,o.id+' 有退化三角面');
    assert.equal(o.clipped,0,o.id+' 碰到木牌');
    assert.equal(o.missing,0,o.id+' 手没有接触模型');
    assert.equal(o.tag,0,o.id+' 成熟植株遮挡编号');
    assert.ok(o.cover.every(d=>d<.002),o.id+' 站立或蹲姿时接触点被遮挡');
  }
  return rows;
}

// 与步行测试分开，这里把相机放到检验通过的站位，逐种、逐阶段检查近景。
async function shots(page,dir){
  const ids=await page.evaluate(()=>{
    const {G,g3,isle:I,LIFE}=PP;
    if(!g3.init())throw Error('WebGL 2 未就绪');
    Object.assign(G.save.settings,{fpSpeed:1,fpMouse:false,fpHands:true,fpFull:true,fpKeysHide:true,fpDist:0,islePix:false,fpAdaptive:false});
    PP.setView('isle');I.sync();I.fpStart();I.fpDebug.rebuild();
    return LIFE.RARE_IDS;
  });
  const rows=[],all=['walk','low','left','right','face','lowface'];
  const angles=process.env.DESKTOPIA_SPECIMEN_ANGLES?process.env.DESKTOPIA_SPECIMEN_ANGLES.split(','):all;
  assert.ok(angles.every(a=>all.includes(a)),'未知观察角度');
  const stages=process.env.DESKTOPIA_SPECIMEN_STAGES?process.env.DESKTOPIA_SPECIMEN_STAGES.split(',').map(Number):[0,1,2,3];
  assert.ok(stages.every(s=>Number.isInteger(s)&&s>=0&&s<=3),'未知生长阶段');
  const wet=process.env.DESKTOPIA_SPECIMEN_DRY!=='1';
  for(const stage of stages)for(let j=0;j<ids.length;j+=4){
    const report=await page.evaluate(({ids,j,stage,angles,wet})=>{
      const {G,g3,isle:I,FORT:F,LIFE,CITY,econ}=PP;
      const D=I.fpDebug,f=I.fpState(),[u,v]=F.RM.green.c;
      const canvas=document.createElement('canvas');canvas.width=G.W;canvas.height=G.H;
      const ctx=canvas.getContext('2d'),now=Date.now(),photos={},picks=[],g=[0,.296,.55,1][stage];
      const group=Array.from({length:4},(_,i)=>ids[(i+j)%ids.length]);
      LIFE.potInfo(0); // 首次进入时由正式逻辑初始化温室档
      econ.E().gh.pots=group.map(id=>({id,g,pol:stage===3?'paw':false,tl:now,wet:wet?now+600000:0}));
      for(const [i,id] of group.entries()){
        if(j+i>=ids.length)continue;
        if(LIFE.potInfo(i).stage!==stage)throw Error(id+' 阶段变化');
        const [x,y]=F.GPOTS[i],t=Math.atan2(v-y,u-x),base=F.Z[1]+1.846;
        const target=CITY.flowerPoint(LIFE.PL[id],stage,x,y,base,t);
        for(const name of angles){
          const side=name==='left'?-1:name==='right'?1:0,low=name==='low'||name==='lowface';
          const face=name==='face'||name==='lowface',walk=name==='walk',dist=side?2.325:face&&!low?1.926:2.15;
          let a,b,q;
          for(let j=0;j<7;j++){
            const ang=t+side*(.692-.086*j);
            a=x+Math.cos(ang)*dist;b=y+Math.sin(ang)*dist;
            const {z}=D.surf(a,b,.81);
            if(Math.abs(z)<.72&&!D.blocked(a,b,z)){q={u:a,v:b,z,lv:1};break;}
          }
          if(!q)throw Error([stage,id,name]+' 无法站立');
          const [uu,vv,hh]=face?target:[x,y,base+(walk?.024:stage===0?.286:stage===1?.658:1.445)];
          Object.assign(f.q,q);f.keys.clear();
          Object.assign(f,{air:false,swim:false,under:false,crouch:low,crouchT:low,auto:null,pose:null,
            safe:q,vz:0,okUV:[a,b,q.z],stuckT:0,yaw:Math.atan2(vv-b,uu-a),
            pitch:Math.atan2((hh-q.z-(low?3.6:7.2))*1.155/2.83,Math.hypot(uu-a,vv-b)),
            last:performance.now(),camZ:null,eyeH:null,_cam:null,_camT:null,aimT:-Infinity,aim:null});
          g3.cancelHover?.();ctx.clearRect(0,0,G.W,G.H);
          I.renderBack(ctx);I.renderFront(ctx);
          const gl=g3.canvas().getContext('webgl2'),pick=D.hot()?.pr?.id;
          if(gl.getError()||f._herr)throw Error([stage,id,name,f._herr]+' 渲染错误');
          if((walk||face)&&pick!==160+i)throw Error([stage,id,name,pick]+' 准星未落在花盆');
          const l=I.rect(),targetCanvas=document.createElement('canvas');
          targetCanvas.width=l.vw;targetCanvas.height=l.vh;
          targetCanvas.getContext('2d').drawImage(canvas,-l.vx0,-l.vy0);
          const file=stage+'-'+id+'-'+name;
          photos[file]=targetCanvas.toDataURL().split(',')[1];
          picks.push({file,pick,q,target,slot:i});
        }
      }
      return {photos,picks};
    },{ids,j,stage,angles,wet});
    for(const [file,data] of Object.entries(report.photos))fs.writeFileSync(path.join(dir,file+'.png'),Buffer.from(data,'base64'));
    rows.push(...report.picks);
  }
  fs.writeFileSync(path.join(dir,'picks.json'),JSON.stringify(rows,null,2));
  return {pictures:rows.length,angles,plants:ids.length,stages,wet};
}

const report=geometry(),out=process.env.DESKTOPIA_SPECIMEN_SHOTS;
if(out){
  fs.mkdirSync(out,{recursive:true});
  fs.writeFileSync(path.join(out,'geometry.json'),JSON.stringify(report,null,2));
  require('./playtest-browser.cjs').runPlaytest(page=>shots(page,out),{
    nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport:{width:812,height:548},
    setup:page=>page.addInitScript(()=>{window.requestAnimationFrame=()=>0;})
  }).catch(e=>{console.error(e);process.exitCode=1;});
}
