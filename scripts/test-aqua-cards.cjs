// 无浏览器验收。用图鉴入口直接烘出透明贴图，检查留白、轮廓、缓存及远近两组网格。
// node scripts/test-aqua-cards.cjs [输出目录] [侧转弧度] [俯视弧度] [单格宽度]
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const vm=require('node:vm'),assert=require('node:assert/strict');
function models(){
  const win={Math,console,performance,window:null};
  win.window=win;win.document={createElement(tag){
    assert.equal(tag,'canvas');
    const cv={getContext(){return {
      createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)}),
      putImageData:img=>{cv.data=img.data;}
    };}};
    return cv;
  }};
  vm.createContext(win);
  for(const name of ['isle3d','fishdex','aqua3d'])
    vm.runInContext(fs.readFileSync(path.resolve(__dirname,'../renderer/js/'+name+'.js'),'utf8'),win,{filename:name+'.js'});
  return win.PP;
}
const fish=['crucian','carp','goldcarp','koi','bitterling','goldfish','sakura','reef','grass','minnow','medaka','icefish','trout','glowfish','mandarin','puffer','yellowcat','catfish','loach','mooneel',
  'goby','mackerel','snapper','char','silvercod','caver','darter'];
const creatures=['shark','shark.whale','gardeneel','gardeneel.orange','frog','frog.dart','turtle','turtle.hawks','crab.red','crab.hermit','crab.blue','crayfish','shrimp','snail','mussel','jelly','tadpole','duckM','duckF','frog.tree'];
function image(name,w,h,rgba){
  const num=n=>{const b=Buffer.alloc(4);b.writeUInt32BE(n);return b;};
  const chunk=(k,buf)=>{
    const content=Buffer.concat([Buffer.from(k),buf]);
    return Buffer.concat([num(buf.length),content,num(zlib.crc32(content))]);
  };
  const ihdr=Buffer.concat([num(w),num(h),Buffer.from([8,6,0,0,0])]);
  const line=w*4,raw=Buffer.alloc((line+1)*h);
  for(let y=0;y<h;y++)raw.set(rgba.subarray(y*line,(y+1)*line),1+y*(line+1));
  fs.writeFileSync(name,Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ihdr),chunk('IDAT',zlib.deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]));
}
function audit(){
  const pp=models(),A=pp.AQUA,dir=process.argv[2],yaw=Number(process.argv[3]??.42),pitch=Number(process.argv[4]??.2);
  const w=Math.max(112,Math.min(720,Number(process.argv[5])||300)),h=Math.round(w*.64);
  if(dir)fs.mkdirSync(dir,{recursive:true});
  const report={cards:0,pixels:0,entries:[]};
  for(const [name,ids] of [['fish',fish],['pond',creatures],['objects',['boot','bottle']]]){
    const W=w*4,H=h*Math.ceil(ids.length/4),atlas=new Uint8ClampedArray(W*H*4);
    for(const [i,key] of ids.entries()){
      const [id,coat='']=key.split('.'),options={yaw,pitch,coat};
      const tile=A.paint(id,w,h,options);
      assert.equal(A.paint(id,w,h,options),tile,'未复用图鉴 '+key);
      const mask=A.paint(id,w,h,{...options,dark:true}).data;
      let pixels=0;
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        const p=(y*w+x)*4,d=((Math.floor(i/4)*h+y)*W+i%4*w+x)*4,a=tile.data[p+3]/255;
        assert.equal(mask[p+3],tile.data[p+3],key+' 未解锁轮廓');
        if(a){
          assert(x>0&&x<w-1&&y>0&&y<h-1,key+' 画面裁切');
          assert.equal(mask[p+2],65,key+' 未解锁露色');
          pixels++;
        }
        const bg=[189,211,214];
        for(let j=0;j<3;j++)atlas[d+j]=tile.data[p+j]*a+(bg[j]+19*(1-y/h))*(1-a);
        atlas[d+3]=255;
      }
      assert(pixels>w*h*.029,key+' 画面过小');
      report.cards++;report.pixels+=pixels;
      const entry={key,pixels};
      for(const lod of [0,1]){
        const t=A.tpl(id,lod,coat);
        let tiny=0,bytes=0;
        for(const arr of [t.P,t.N,t.C,t.M,t.src,t.index]){
          assert(arr.every(Number.isFinite),key+' 非有限');
          bytes+=arr.byteLength;
        }
        if(t.joints)bytes+=t.joints.byteLength;
        for(let j=0;j<t.P.length;j+=9){
          const P=t.P,ax=P[j+3]-P[j],ay=P[j+4]-P[j+1],az=P[j+5]-P[j+2],bx=P[j+6]-P[j],by=P[j+7]-P[j+1],bz=P[j+8]-P[j+2];
          if(Math.hypot(ay*bz-az*by,az*bx-ax*bz,ax*by-ay*bx)<1e-11)tiny++;
        }
        assert.equal(tiny,0,key+' 存在退化面');
        entry[lod?'near':'far']={tri:t.n/3,tiny,bytes};
      }
      report.entries.push(entry);
    }
    if(dir)image(path.join(dir,name+'.png'),W,H,atlas);
  }
  for(const key of ['near','far']){
    report[key]=report.entries.reduce((r,e)=>{
      for(const prop in r)r[prop]+=e[key][prop];
      return r;
    },{tri:0,tiny:0,bytes:0});
  }
  console.log(JSON.stringify(report,null,2));
}
module.exports={models,fish,creatures,image};
if(require.main===module)audit();
