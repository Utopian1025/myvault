// node scripts/bake-atlas.cjs [forest,lake,...|all] [output directory] [pixels/grid]
// Orthographic field-guide plates, rendered offline from the geometry that walking uses.
// All positions stay in chart coordinates. Runtime adds routes, labels, people and crop state.
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),z=require('node:zlib');
const assert=require('node:assert/strict');
const ctx=vm.createContext({window:{},Math,performance,console});
const P=require('./load-landscapes.cjs')(ctx),D=P.DEST,M=P.g3.MAT;
const [ids='all',dir=path.join(__dirname,'../renderer/art/atlas'),density='16']=process.argv.slice(2);
const rate=+density;
const bundle=path.resolve(dir)===path.resolve(__dirname,'../renderer/art/atlas');
function save(id,image){
  if(!bundle)return fs.writeFileSync(path.join(dir,id+'.png'),image);
  // file:// 下不能把来源不透明的图片直接画进可导出的相册。插画只随对应分区单独加载。
  const file=path.join(__dirname,'../renderer/art/routes/',id+'.webp');
  const cover=id.startsWith('home')?'':'data:image/webp;base64,'+fs.readFileSync(file).toString('base64');
  const info={map:'data:image/png;base64,'+image.toString('base64'),cover};
  fs.writeFileSync(path.join(dir,id+'.js'),'document.currentScript.plate='+JSON.stringify(info)+';\n');
}
let W,H,N,originU,originV;
assert.ok(Number.isInteger(rate)&&rate>=6&&rate<=30);
fs.mkdirSync(dir,{recursive:true});
const clip=(v,max=1)=>Math.max(0,Math.min(max,v));
const dot=(t,a,b)=>a+(b-a)*t;
function paint(id){
  const home=/^home[0-3]$/.test(id),lv=home?+id.at(-1):-1,city=lv===0;
  const size=lv===1?84:62;W=H=size*rate;N=W*H;
  originU=lv===1?-18:-7;originV=lv===1?-22:city?-7:-8;
  let m,F,C,level;
  if(home){
    const {P,load}=require('./isolated-castle.cjs')();load('js/coffee3d');
    F=P.FORT;C=P.CITY;level=F.Z[lv];
    // Furniture is player-owned and drawn by the live layout. The underwater
    // plan cuts the surface away at the pool and retains the real ruin heights.
    m=F.build({season:'summer',snow:false,cityOnly:city,cut:{lv:Math.max(1,lv),low:1,vu:1,vv:1},furn:[],finishes:{},deco:[]});
  }else m=D.build(id,{season:'summer',snow:false});
  const p=m.p,n=m.n,c=m.c;
  const az=new Float32Array(N).fill(-999),mat=new Uint8Array(N),rgb=new Float32Array(3*N);
  const ground=new Float32Array(66*66);
  if(!home)for(let i=0;i<ground.length;i++)ground[i]=D.surfZ(id,i%66+originU-1,Math.floor(i/66)+originV-1);
  function floor(x,y){
    if(home)return city?C.FLOOR:level;
    const u=clip(x-originU+1,64.99),v=clip(y-originV+1,64.99);
    const l=Math.floor(u),t=Math.floor(v),i=t*66+l;
    return dot(v-t,dot(u-l,ground[i],ground[i+1]),dot(u-l,ground[i+66],ground[i+67]));
  }
  // Only raised details lean toward the north. A street, bridge or beach does not drift.
  function Y(x,y,h){
    const lift=clip(h-floor(x,y),home?5:15);
    return (y-originV-lift*.096)*rate-.5;
  }
  for(let j=0,k=0;j<p.length;j+=9,k+=3){
    const kind=m.m[k]%32;
    const A=p[j+2],B=p[j+5],C=p[j+8];
    if(home){
      if(city){
        if(Math.max(A,B,C)>-2.42||kind===M.lake||kind===M.water)continue;
      }else if(Math.max(A,B,C)<level-(lv===1?1.52:1.04)||Math.min(A,B,C)>level+13.5)continue;
    }else if(Math.max(A,B,C)<-17)continue;
    if((id==='cave'||id==='undergrove')&&Math.min(A,B,C)>26&&m.m[k]<32)continue;
    const a=(p[j]-originU)*rate-.5,b=Y(p[j],p[j+1],A);
    const u=(p[j+3]-originU)*rate-.5,v=Y(p[j+3],p[j+4],B);
    const e=(p[j+6]-originU)*rate-.5,f=Y(p[j+6],p[j+7],C);
    const d=(v-f)*(a-e)+(e-u)*(b-f);
    if(Math.abs(d)<.001)continue;
    const x0=Math.max(0,Math.ceil(Math.min(a,u,e))),x1=Math.min(W-1,Math.floor(Math.max(a,u,e)));
    const y0=Math.max(0,Math.ceil(Math.min(b,v,f))),y1=Math.min(H-1,Math.floor(Math.max(b,v,f)));
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
      const l=((v-f)*(x-e)+(e-u)*(y-f))/d;
      const r=((f-b)*(x-e)+(a-e)*(y-f))/d;
      const t=1-l-r;if(Math.min(l,r,t)<-1e-6)continue;
      const i=y*W+x,h=l*A+r*B+t*C;
      if(h<=az[i])continue;
      az[i]=h;mat[i]=kind;
      const nx=n[j]*l+n[j+3]*r+n[j+6]*t,ny=n[j+1]*l+n[j+4]*r+n[j+7]*t,nz=n[j+2]*l+n[j+5]*r+n[j+8]*t;
      const lit=clip((nz<0?-1:1)*(-.46*nx-.51*ny+.71*nz));
      const sunlight=kind===M.glow?1:.673+.489*lit;
      for(let q=0;q<3;q++)rgb[3*i+q]=sunlight*(c[j+q]*l+c[j+q+3]*r+c[j+q+6]*t);
    }
  }
  const raw=new Uint8Array(N*3),used=new Uint8Array(N);
  let surface=0,water=0;
  const offsets=[1,-1,W,-W],far=[2+2*W,-2+2*W,-2-2*W,2-2*W];
  const marine=id==='beach'||id==='sea'||id==='metro';
  const dry=['desert','savanna','beach','sea'].includes(id);
  const dim=id==='cave'||id==='undergrove';
  const ray=[.17,.45,.79,1.24,1.87,2.69,3.81,5.44].map(d=>[Math.round(.754*d*rate)+W*Math.round(.656*d*rate),d*3.253]);
  for(let j=1;j<H-1;j++)for(let i=1;i<W-1;i++){
    const k=j*W+i,h=az[k];if(h<-90)continue;
    const x=originU+(i+.5)/rate,y=originV+(j+.5)/rate,g=floor(x,y);
    if(city&&!C.inBasin(x,y,-.04))continue;
    if(lv===1&&h<level-1.49)continue;
    if(lv>1&&(h<level-1.06||Math.hypot(x-24,y-24)>30||
      !F.AREA.inF(lv,x,y)&&!F.AREA.inF(lv,x,y+.51)&&!F.AREA.inF(lv,x,y-.27)&&
      !F.AREA.inF(lv,x+.29,y)&&!F.AREA.inF(lv,x-.29,y)))continue;
    if(!home&&h<g-2&&Math.hypot(x-24,y-24)>21)continue;
    const kind=mat[k],lake=kind===M.lake||kind===M.water||kind===M.pwater;
    let shadow=0,ink=0,edge=0,ao=0;
    const tuft=kind===M.leaf||kind===M.moss||kind===M.pleaf;
    for(const [offset,rise]of ray){
      const dist=az[k-offset]-h-rise;
      if(dist>0)shadow=Math.max(shadow,clip(dist*.71)*clip(1.04-rise/24));
    }
    for(let a=0;a<4;a++){
      const d=h-az[k+offsets[a]];
      ink+=clip((d-.44)*.93);edge+=clip((-d-.37)*.71);
      ao+=clip((az[k+far[a]]-h-.167)*.6)+clip((az[k+offsets[a]*7]-h-.424)*.29);
    }
    ao=clip(.131*ao);ink=clip(ink);edge=clip(edge);
    const tone=.36*Math.sin(.773*x-.546*y)+.21*Math.sin(y*1.353+x*.123)+.414*Math.cos(.863*y-.448*x);
    const tooth=.5*Math.cos(9.13*y+1.229*x+2.41*tone)+.3*Math.sin(13.71*x-2.28*y);
    const lift=clip((h-g)/3.214);
    let r=rgb[3*k],gr=rgb[3*k+1],bl=rgb[3*k+2];
    if(lake){
      water++;
      const depth=clip((h-g)*.164);
      const shallow=clip(1-(h-g)*2.2);
      const wave=clip((Math.sin(9.94*y+.427*x+tone*2.931+.426*Math.sin(x*.878))-.796)*7.57)*
        clip(.69*tone+.173*tooth+.483*Math.sin(x*1.927+y*.92)+.201);
      r=(marine?.282:.29)-depth*.133+shallow*.41+.18*wave;
      gr=(marine?.77:.68)-depth*.189+shallow*.22+.134*wave;
      bl=(marine?.76:.717)-depth*.069+shallow*.12+.113*wave;
      shadow*=.49;ink=0;edge*=.37;ao*=.5;
    }else if(!tuft&&(kind===M.grass||kind===M.soil||kind===M.snow)){
      const moss=clip(gr-r+.07);
      r+=.031+(.034+tone*.061)*(dry?1:1-moss);
      gr+=.056+.046*tone;
      bl+=.061+.05*moss-.044*tone;
    }else if(tuft){
      r*=.943+.107*tone;gr*=.987+.045*tone;bl+=.083;ink*=.54;
    }
    const contrast=clip(.82+.19*lift+tone*.043,1.1);
    const wash=clip((dim?.143:.093)+(.075-.043*lift)*(1+tone*.46)+tooth*.02);
    let darken=1.-.247*shadow-.193*ao-.174*ink-.061*edge;
    if(kind===M.glow)darken=1;
    const relief=darken*contrast*(1+tone*.014+tooth*.013);
    if(city){
      const age=clip((h+27)/13),moss=clip((gr-bl)*2.7);
      r=dot(.47+age*.38,.037,r*.98)+.19*age;
      gr=dot(.41+age*.47,.542,gr*.98)+.069*moss+.126*age;
      bl=dot(.35+age*.53,.639,bl*1.13)+.082*age;
    }
    const red=dot(wash,r*relief+.027,dim?.81:1);
    const green=dot(wash,gr*relief+.044+.016*shadow,dim?.865:.951);
    const blue=dot(wash,bl*relief+.045+.071*shadow+.033*edge,dim?.943:.791);
    const dither=((i^j)&1)?.002:-.002;
    raw[3*k]=Math.round(clip(red+dither)*255);
    raw[3*k+1]=Math.round(clip(green+dither)*255);
    raw[3*k+2]=Math.round(clip(blue+dither)*255);
    used[k]=1;surface++;
  }
  if(surface<N*(lv>1?.071:.19))throw Error('Incomplete coast '+id+' '+surface);
  const image=encode(raw,used);
  save(id,image);
  console.log(id,Math.round(surface*100/N)+'% land and sea',water,'water samples',image.length,'bytes');
}

// Spread palette entries over both common washes and less common material accents.
function encode(rgb,used){
  const bins=new Map(),pixel=new Uint32Array(N);
  for(let j=0;j<N;j++)if(used[j]){
    const i=3*j,r=rgb[i],g=rgb[i+1],b=rgb[i+2],key=(r>>2)*4096+(g>>2)*64+(b>>2);
    pixel[j]=key;
    let p=bins.get(key);
    if(!p){p={v:[0,0,0],n:0,key};bins.set(key,p);}
    p.n++;p.v[0]+=r;p.v[1]+=g;p.v[2]+=b;
  }
  function box(pts){
    const lo=[256,256,256],hi=[0,0,0];
    let n=0;
    for(const t of pts){
      n+=t.weight;
      for(let i=0;i<3;i++){
        lo[i]=Math.min(lo[i],t.v[i]);hi[i]=Math.max(hi[i],t.v[i]);
      }
    }
    const range=hi.map((x,j)=>(x-lo[j])*[1,1.084,.87][j]),peak=Math.max(...range);
    return {pts,n,score:n*peak*peak,axis:range.indexOf(peak)};
  }
  const total=Array.from(bins.values());
  for(const t of total){t.v=t.v.map(u=>u/t.n);t.weight=t.n**.674;}
  const boxes=[box(total)];
  while(boxes.length<255){
    boxes.sort((a,b)=>a.score-b.score);
    const {pts,n,score,axis}=boxes.pop();
    if(!score){boxes.push(box(pts));break;}
    pts.sort((a,b)=>a.v[axis]-b.v[axis]);
    let l=0,w=0;
    while(l<pts.length-1&&w<n*.5)w+=pts[l++].weight;
    boxes.push(box(pts.slice(0,l)),box(pts.slice(l)));
  }
  const palette=[0,0,0],idx=new Uint8Array(64**3);
  for(const {pts,n} of boxes){
    const index=palette.length/3;
    for(const p of pts)idx[p.key]=index;
    for(let a=0;a<3;a++)palette.push(Math.round(pts.reduce((s,p)=>s+p.v[a]*p.weight,0)/n));
  }
  const data=Buffer.alloc((W+1)*H);
  for(let i=0;i<N;i++)if(used[i])data[i+1+Math.floor(i/W)]=idx[pixel[i]];
  const head=Buffer.alloc(13);head.writeUInt32BE(W);head.writeUInt32BE(H,4);head[8]=8;head[9]=3;
  const chunk=(name,block)=>{
    const b=Buffer.alloc(block.length+12);b.writeUInt32BE(block.length);b.write(name,4,4,'ascii');block.copy(b,8);
    b.writeUInt32BE(z.crc32(b.subarray(4,b.length-4)),b.length-4);return b;
  };
  return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',head),chunk('PLTE',Buffer.from(palette)),
    chunk('tRNS',Buffer.from([0])),chunk('IDAT',z.deflateSync(data,{level:9})),chunk('IEND',Buffer.alloc(0))]);
}
const places=[...D.LIST,'home0','home1','home2','home3'];
for(const id of ids==='all'?places:ids.split(',')){
  assert.ok(places.includes(id),id);
  if(process.argv[5])save(id,fs.readFileSync(path.join(process.argv[5],id+'.png')));
  else paint(id);
}
// One offline index of the actual plates keeps the dial useful while a larger page decodes.
function thumbnails(){
  const side=132,cols=5;
  W=side*cols;H=side*Math.ceil(places.length/cols);N=W*H;
  const rgb=new Uint8Array(N*3),used=new Uint8Array(N);
  for(const [i,id]of places.entries()){
    const file=fs.readFileSync(path.join(dir,id+'.js'),'utf8').split('data:image/png;base64,')[1].split('"')[0];
    const png=Buffer.from(file,'base64');
    const data={};let p=8;
    while(p<png.length){
      const len=png.readUInt32BE(p),key=png.toString('ascii',p+4,p+8);
      data[key]=png.subarray(p+8,p+8+len);p+=len+12;
    }
    const pal=data.PLTE,w=data.IHDR.readUInt32BE(0),raster=z.inflateSync(data.IDAT);
    assert.equal(data.IHDR[9],3);assert.equal(raster.length,w*(w+1));
    const x0=i%cols*side,y0=Math.floor(i/cols)*side;
    for(let v=0;v<side;v++)for(let u=0;u<side;u++){
      let r=0,g=0,b=0,n=0;
      const a=Math.round(v*w/side),c=Math.round((v+1)*w/side);
      const d=Math.round(u*w/side),e=Math.round((u+1)*w/side);
      for(let y=a;y<c;y++)for(let x=d;x<e;x++){
        const k=raster[y*(w+1)+x+1]*3;
        if(!k)continue;
        r+=pal[k];g+=pal[k+1];b+=pal[k+2];n++;
      }
      if(n<.34*(c-a)*(e-d))continue;
      const dest=(v+y0)*W+u+x0;used[dest]=1;
      rgb[dest*3]=r/n;rgb[dest*3+1]=g/n;rgb[dest*3+2]=b/n;
    }
  }
  const image=encode(rgb,used).toString('base64');
  const args=JSON.stringify([places,side,cols,'data:image/png;base64,'+image]);
  fs.writeFileSync(path.join(dir,'small.js'),'window.PP.ATLAS.prime(...'+args+');\n');
}
if(bundle&&places.every(id=>fs.existsSync(path.join(dir,id+'.js'))))thumbnails();
