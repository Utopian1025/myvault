// 入岛时动物是否只剩一个背影？用实绘三角面逐像素测遮挡，窄屏从相同垂直视角裁切。
// node scripts/test-habitat-art.cjs [岛名列表] [季节列表] [驻留秒数] [输出目录] [实拍机位.json]
// 只比较几何。光影、风、活动门、镜头和 UI 以实机 B8 栖息地截图为准。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const {models}=require('./test-fauna-turns.cjs'),{image}=require('./test-aqua-cards.cjs');
const {min,max,abs,cos,sin,ceil,floor,tan,PI}=Math;
const W=960,H=540,crop=(W-H*4/3)/2,round=n=>Math.round(n*1000)/1000;

function canvas({eye:[x,y,z],yaw,pitch=0,fov=78*PI/180},paint){
  const c=cos(yaw),s=sin(yaw),cp=cos(pitch),sp=sin(pitch),f=.5*H/tan(fov*.5);
  let rgb=paint?new Uint8ClampedArray(W*H*4).fill(255):null;
  if(rgb)for(let j=0;j<rgb.length;j+=4){rgb[j]=149;rgb[j+1]=208;rgb[j+2]=233;}
  const layer=()=>({depth:new Float32Array(W*H),tag:new Int32Array(W*H),pixels:[]});
  const scene=layer(),layers=new Map(),colorDepth=paint?new Float32Array(W*H):null;
  // 深度越近，1/z 越大。实机动态动物提供共享顶点和索引，静态岛屿是展开网格。
  function draw({p,n,m,w,c:color,I},target=scene,tag){
    const {depth,pixels}=target,actor=target!==scene;
    const pos=new Float32Array(p.length),shade=rgb?new Float32Array(p.length/3):null;
    let margin=Infinity;
    for(let j=0;j<p.length;j+=3){
      const u=p[j]-x,v=p[j+1]-y,h=(p[j+2]-z)*1.155/2.83,l=u*c+v*s,d=l*cp+h*sp;
      if(d<=.032)continue;
      const X=W*.5+f*(v*c-u*s)/d,Y=H*.5-f*(h*cp-l*sp)/d;
      pos[j]=X;pos[j+1]=Y;pos[j+2]=1/d;
      if(actor)margin=min(margin,X-crop,W-crop-X,Y,H-Y);
      if(rgb)shade[j/3]=.664+.439*abs(n[j]*-.451+n[j+1]*.347+n[j+2]*.822);
    }
    for(let i=0;i<(I?I.length:p.length/3);i+=3){
      const a=I?I[i]*3:i*3,b=I?I[i+1]*3:a+3,e=I?I[i+2]*3:a+6;
      if(!pos[a+2]||!pos[b+2]||!pos[e+2])continue;
      const ax=pos[a],ay=pos[a+1],bx=pos[b],by=pos[b+1],ex=pos[e],ey=pos[e+1];
      const x0=max(0,ceil(min(ax,bx,ex))),x1=min(W-1,floor(max(ax,bx,ex)));
      if(x0>x1)continue;
      const y0=max(0,ceil(min(ay,by,ey))),y1=min(H-1,floor(max(ay,by,ey)));
      if(y0>y1)continue;
      const dx=bx-ax,dy=by-ay,rx=ex-ax,ry=ey-ay,det=dx*ry-dy*rx;
      if(!det)continue;
      const owner=tag??(floor(m[i]/32)||(w[i]>0||w[i+1]>0||w[i+2]>0?-1:0));
      for(let Y=y0;Y<=y1;Y++)for(let X=x0;X<=x1;X++){
        const B=((X-ax)*ry-(Y-ay)*rx)/det,E=(dx*(Y-ay)-dy*(X-ax))/det,A=1-B-E;
        if(A<0||B<0||E<0)continue;
        const d=A*pos[a+2]+B*pos[b+2]+E*pos[e+2],q=Y*W+X;
        if(d<=depth[q])continue;
        if(actor&&!depth[q])pixels.push(q);
        depth[q]=d;target.tag[q]=owner;
        if(rgb&&d>colorDepth[q]){
          colorDepth[q]=d;
          const k=q*4;
          for(let l=0;l<3;l++)rgb[k+l]=255*(color[a+l]*A*shade[a/3]+color[b+l]*B*shade[b/3]+color[e+l]*E*shade[e/3]);
        }
      }
    }
    return margin;
  }
  function measure({p,n,c,I},tag){
    if(!layers.has(tag))layers.set(tag,layer());
    const body=layers.get(tag);
    for(const q of body.pixels)body.depth[q]=0;
    body.pixels.length=0;
    const margin=draw({p,n,c,I},body,tag);
    assert(body.pixels.length,'视野内找不到动物 '+tag);
    return {body,margin};
  }
  function compare(rows){
    return rows.map(({body,margin},index)=>{
      const blocked={};
      let visible=0;
      for(const q of body.pixels){
        let {depth,tag}=scene;
        for(const other of rows)if(other.body!==body&&other.body.depth[q]>depth[q])({depth,tag}=other.body);
        if(body.depth[q]>depth[q])visible++;
        else blocked[tag[q]]=(blocked[tag[q]]||0)+1;
      }
      const total=body.pixels.length;
      return {index,margin:round(margin),visible:round(visible/total),shown:visible,total,blocked};
    });
  }
  return {draw,measure,compare,save(file){image(file,W,H,rgb);rgb=null;}};
}

// 无实拍记录时只估算固定入口的猫肩机位。正式验收传入 fpCam 的实测 eye、yaw、pitch、fov。
function estimated(D,id){
  const {u,v,yaw}=D.spawn(id),h=ceil((D.surfZ(id,u,v)+.082)*4)/4,k=3.24,r=.054;
  return {
    first:{yaw,eye:[u,v,h+7.2],at:{u,v,z:h},third:0},
    third:{yaw,eye:[u-k*cos(yaw)-r*sin(yaw),v-k*sin(yaw)+r*cos(yaw),h+4.07],at:{u,v,z:h},third:k}
  };
}
// 检查实绘灯座的底边。加高地形或平移路灯以后，检查坡地背面是否露出悬空的灯脚。
function lampBases(D,id,{p,m}){
  const rows=D.lamps(id).map(([u,v])=>({u,v,z:Infinity,samples:0,highest:-Infinity}));
  for(let j=0;j<m.length;j++){
    const r=rows[floor(m[j]/32)-D.PK.lamp];
    if(r)r.z=min(r.z,p[j*3+2]);
  }
  const ground=(x,y)=>{
    const u=floor(x),v=floor(y),s=x-u,t=y-v,z=(a,b)=>D.surfZ(id,a,b);
    return (1-max(s,t))*z(u,v)+min(s,t)*z(u+1,v+1)+abs(s-t)*(s>t?z(u+1,v):z(u,v+1));
  };
  for(let j=0;j<m.length;j++){
    const r=rows[floor(m[j]/32)-D.PK.lamp],k=j*3;
    if(!r||p[k+2]>r.z+.06)continue;
    r.samples++;
    r.highest=max(r.highest,p[k+2]-ground(p[k],p[k+1]));
  }
  return rows.map(r=>({...r,z:round(r.z),highest:round(r.highest)}));
}
function examine(P,D,id,season,end,out,poses){
  const scene=D.build(id,{season,snow:season==='winter'}),animals=D.wildPositions(id);
  const cameras=poses||estimated(D,id);
  const views=Object.entries(cameras).map(([view,pose])=>{
    const lens=canvas(pose,!!out);
    lens.draw(scene);
    if(pose.third>=.6){
      const hero=new P.g3.Mesh(),{u,v,z}=pose.at;
      const cat={d:{species:'cat',coat:'orange'},pal:P.SPR.PAL.cat.orange,anim:'idle',t:0,iw:{d:0}};
      P.PET3DM.put(hero,cat,u,v,z,pose.yaw,P.HOME_PETS?.height(cat)??2.94);
      lens.draw(hero,undefined,-2);
    }
    return {view,lens,stats:animals.map(a=>({name:a.species,min:1,margin:Infinity,minPixels:Infinity,lamp:0,hero:0}))};
  });
  for(let frame=0;frame<=end*4;frame++){
    const t=frame/4,captures=views.map(()=>[]);
    const dynamic=D.dyn(id,{t,season,player:cameras.first.at,capturePet(mesh,p,n,tag){
      // 细部实例也通过这个回调提交。门叶等仍应画入遮挡层，只把本岛居民分入单独检查。
      const pick=floor(tag/32);
      if(!animals.some(a=>a.pk===pick))return false;
      assert.equal(animals[captures[0].length]?.pk,pick,id+' 实际绘制的动物编号和顺序');
      for(const [i,view] of views.entries())
        captures[i].push(view.lens.measure({p:p.subarray(0,mesh.P.length),n,c:mesh.C,I:mesh.I},floor(tag/32)));
      return true;
    }});
    for(const [i,{view,lens,stats}] of views.entries()){
      if(!frame)lens.draw(dynamic);
      assert.equal(captures[i].length,animals.length,id+' 实际入岛动物数');
      for(const row of lens.compare(captures[i])){
        const a=stats[row.index];
        if(!frame)a.first=row.visible;
        // 不按四舍五入后的比率裁决。留下最低帧的可见像素数和单独绘制时的完整轮廓像素数。
        if(!frame||row.shown*a.pixels<a.shown*row.total)
          Object.assign(a,{min:row.visible,at:t,blocked:row.blocked,pixels:row.total,shown:row.shown});
        let lamps=0;
        for(let index=0;index<D.lamps(id).length;index++)lamps+=row.blocked[D.PK.lamp+index]||0;
        a.lamp=max(a.lamp,round(lamps/row.total));
        a.hero=max(a.hero,round((row.blocked[-2]||0)/row.total));
        a.margin=min(a.margin,row.margin);
        a.minPixels=min(a.minPixels,row.total);
      }
      if(!frame&&out)lens.save(path.join(out,[id,season,view].join('-')+'.png'));
    }
  }
  return {id,season,triangles:scene.p.length/9,lamps:lampBases(D,id,scene),...Object.fromEntries(views.map(q=>[q.view,q.stats]))};
}
const nature='forest,academy,jungle,savanna,desert,mountain,snow,antarctic,lake,beach,sea';
if(require.main===module){
  const [ids=nature,seasons='summer',seconds='22',out,poses]=process.argv.slice(2);
  assert(Number.isFinite(+seconds)&&+seconds>=0,'需要非负驻留秒数');
  for(const id of ids.split(','))assert(nature.split(',').includes(id),'不是自然岛 '+id);
  const A=models(),rows=[],positions=poses?JSON.parse(fs.readFileSync(poses,'utf8')):null;
  if(out)fs.mkdirSync(out,{recursive:true});
  for(const season of seasons.split(',')){
    assert(['spring','summer','autumn','winter'].includes(season),'未知季节 '+season);
    const P=require('./load-landscapes.cjs')(vm.createContext({window:{},Math,performance,console}));
    P.SPR=A.SPR;P.PET3DM=A.PET3DM;P.HOME_PETS=A.HOME_PETS;
    for(const id of ids.split(',')){
      if(positions)for(const lens of ['first','third']){
        const pose=positions[id]?.[lens];
        assert(pose&&pose.eye.length===3&&[...pose.eye,pose.at.u,pose.at.v,pose.at.z,pose.yaw,pose.pitch,pose.fov].every(Number.isFinite),
          id+' 缺少实拍机位 '+lens);
        assert.equal(pose.third>=.6,lens==='third',id+' 未切换镜头 '+lens);
      }
      const row=examine(P,P.DEST,id,season,+seconds,out,positions?.[id]);
      rows.push(row);console.log(JSON.stringify(row));
    }
  }
  if(out)fs.writeFileSync(path.join(out,'coverage.json'),JSON.stringify(rows,null,2));
  const failures=[];
  for(const {id,season,lamps,first,third} of rows){
    assert.equal(first.length,2,id+' 常驻动物种类数');
    for(const lamp of lamps)if(!lamp.samples||lamp.highest>.015)failures.push({id,season,lamp});
    for(const [view,stats] of Object.entries({first,third}))for(const a of stats){
      if(a.margin<8||a.first<.9||a.min<.84||a.minPixels<80||a.lamp>.005)failures.push({id,season,view,...a});
    }
  }
  assert.deepEqual(failures,[],'4:3 裁切、灯座露底、入岛动物过小、灯柱遮挡或轮廓缺失，见 coverage.json');
}
module.exports={canvas,estimated,examine,nature};
