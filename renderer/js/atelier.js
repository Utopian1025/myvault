// Blender 离线模型。保留分裂法线、材质槽和场景拾取编号；无需在玩家设备安装建模软件。
(function loadAtelier(){
  'use strict';
  const PP=window.PP, MAT=PP.g3.MAT, registry=new Map(),cache=new Map();
  const unit=4*1.155/2.83;
  function register(data){
    if(!data?.name||!data.v?.length||data.v.length%6||!data.f?.length||data.f.length%4)throw Error('模型格式错误');
    registry.set(data.name,data);cache.delete(data.name);
  }
  function collect(id){
    return Array.from(registry.values()).filter(a=>a.scene==='all'||a.scene===id);
  }
  const color=c=>Array.isArray(c)?c:[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)/255);
  function model(name){
    if(cache.has(name))return cache.get(name);
    const asset=registry.get(name);
    if(!asset)throw Error('没有载入模型 '+name);
    const v=Float32Array.from(asset.v,(n,i)=>n/(i%6<3?10000:32767));
    const palette=asset.materials.map(([name,mat,col])=>{
      if(!Object.hasOwn(MAT,mat))throw Error('未知材质 '+mat);
      return {name,mat:MAT[mat],col:color(col)};
    });
    const f=Uint32Array.from(asset.f);
    for(let i=0;i<f.length;i++)if(i%4===3?f[i]>=palette.length:f[i]*6>=v.length)throw Error('模型索引错误 '+name);
    const data={v,f,palette};cache.set(name,data);return data;
  }
  function paletteOf(palette,o){
    return palette.map(p=>({col:o.palette?.[p.name]?color(o.palette[p.name]):p.col,
      mat:o.unlit&&p.mat===MAT.glow?MAT.flat:p.mat}));
  }
  function card(asset,W,H,o={}){
    const yaw=o.yaw??2.86,pitch=o.pitch??.16;
    const key=['atelier',asset,W,H,yaw,pitch,o.unlit,JSON.stringify(o.palette)].join(':');
    return PP.previewModel(()=>{
      const {v,f,palette}=model(asset),colors=paletteOf(palette,o);
      const n=f.length/4*3,k=v.length>>1;
      const data={P:new Float32Array(k),N:new Float32Array(k),src:new Uint32Array(k/3),
        index:new Uint32Array(n),C:new Float32Array(n*3),M:new Uint8Array(n/3),n};
      for(let j=0;j<k;j+=3){
        data.src[j/3]=j;
        for(let a=0;a<3;a++){data.P[j+a]=v[2*j+a];data.N[j+a]=v[2*j+3+a];}
      }
      for(let j=0,i=0;j<f.length;j+=4,i+=3){
        const slot=colors[f[j+3]];data.M[i/3]=slot.mat;
        for(let a=0;a<3;a++){data.index[i+a]=f[j+a]*3;data.C.set(slot.col,(i+a)*3);}
      }
      return data;
    },key,W,H,yaw,pitch);
  }
  function draw(m,asset,u,v,z,scale=1,yaw=0,options={}){
    const {v:src,f,palette}=model(asset),c=Math.cos(yaw),s=Math.sin(yaw);
    const xy=unit*scale,up=4*scale,ox=m.ox+u,oy=m.oy+v,oz=m.oz+z;
    const sw=options.sway??m.sway,pk=32*(options.pick??m.pick);
    const colors=options.palette||options.unlit?paletteOf(palette,options):palette;
    // 斜屋和转动的构件会临时安装 triN 变换。直接写顶点会跳过整间屋的变换：
    // 图纸上空着的地板，在城堡里可能变成窗座内部。普通世界批次仍走下方直写。
    if(Object.hasOwn(m,'triN')&&typeof m.triN==='function'){
      const pts=[],normals=[];
      for(let j=0;j<src.length;j+=6){
        const x=src[j],y=src[j+1],nx=src[j+3],ny=src[j+4];
        pts.push([u+xy*(x*c-y*s),v+xy*(x*s+y*c),z+src[j+2]*up]);
        normals.push([nx*c-ny*s,nx*s+ny*c,src[j+5]]);
      }
      const {pick,sway}=m;
      try{
        m.pick=options.pick??pick;m.sway=sw;
        for(let i=0;i<f.length;i+=4){
          const a=f[i],b=f[i+1],d=f[i+2],{col,mat}=colors[f[i+3]];
          m.triN(pts[a],pts[b],pts[d],normals[a],normals[b],normals[d],col,col,col,mat);
        }
      }finally{m.pick=pick;m.sway=sway;}
      return m;
    }
    for(let i=0;i<f.length;i+=4){
      const k=f[i+3],slot=colors[k],col=slot.col,mat=pk+slot.mat;
      for(let a=i;a<i+3;a++){
        const j=f[a]*6,x=src[j],y=src[j+1],nx=src[j+3],ny=src[j+4];
        m.p.push(ox+xy*(x*c-y*s),oy+xy*(x*s+y*c),oz+src[j+2]*up);
        m.n.push(nx*c-ny*s,nx*s+ny*c,src[j+5]);
        m.c.push(col[0],col[1],col[2]);m.m.push(mat);m.w.push(sw);
      }
    }
    return m;
  }
  PP.ATELIER={draw,card,model,register,collect,has:name=>registry.has(name)};
  (PP.geometryModules||={}).atelier=loadAtelier;
})();
