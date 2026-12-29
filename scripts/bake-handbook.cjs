// 给生活手记和行囊共用的四张实景画片。只使用本游戏实机拍出的照片。
// 从对应机位复拍，目录分别给 test-palette-tour 的 home 与三组 test-depth-scenery：
// node scripts/test-palette-tour.cjs home home day,dusk summer 998x618 --pages
// node scripts/test-depth-scenery.cjs meadow meadow m8 864x518 .91 21.613 --stand
// node scripts/test-depth-scenery.cjs canopy canopy m8 864x518 .91 21.613 --stand
// node scripts/test-depth-scenery.cjs grotto grotto m8 886x537 .91 21.613 --stand
// node scripts/bake-handbook.cjs home meadow canopy grotto
// 图像压缩单独需要 sharp。已打包的画片可直接以 --check 复核。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const dir=path.resolve(__dirname,'../renderer/art/handbook');
const scenes=['castle','meadow','canopy','grotto'];
const hour='dusk',eye='ivy';
const f=(key)=>path.join(dir,key+'.webp');
const [home,...inputs]=process.argv.slice(2);
async function bake(){
  if(home==='--check')return;
  assert(home&&inputs.length===3,'需要城堡、第一、第二、第五层四个实拍目录');
  const sharp=require('sharp'),plates=[];
  for(const [i,key] of scenes.entries()){
    const folder=key==='castle'?home:inputs[i-1];
    let input;
    if(i===0){
      const report=JSON.parse(fs.readFileSync(path.join(folder,'colors.json'),'utf8'));
      const pose=report.frames.find(r=>r.key==='home'&&r.name===hour&&r.place===eye);
      assert(pose&&pose.xyz?.lv===1,'城堡不是实测机位');
      input='home-'+hour+'-'+eye+'.jpg';
    }else{
      const file=path.join(folder,'scenery.json');
      const report=JSON.parse(fs.readFileSync(file,'utf8'));
      assert.equal(report.stand,true,'需要可达机位');
      const pose=report.layers[key]?.frames?.find(row=>row.id==='m8');
      assert(pose&&pose.eye?.every(Number.isFinite)&&Number.isFinite(pose.yaw),'缺少对应层的实测位置 '+key);
      input=key+'-m8.jpg';
    }
    const img=sharp(path.join(folder,input));
    const {width,height}=await img.metadata();
    assert(width>=720&&height>=427&&width/height<2.05);
    const bytes=await img.resize(680,403,{fit:'cover',position:'centre'}).webp({quality:86,effort:6}).toBuffer();
    plates.push([key,bytes]);
  }
  fs.mkdirSync(dir,{recursive:true});
  for(const [key,bytes] of plates)fs.writeFileSync(f(key),bytes);
}
function check(){
  let total=0;
  const seen=new Set();
  for(const key of scenes){
    const b=fs.readFileSync(f(key));
    assert.equal(b.toString('ascii',8,16),'WEBPVP8 ');
    assert.equal(b.readUInt32LE(4)+8,b.length);
    assert.equal(b.readUInt16LE(26)&0x3fff,680);
    assert.equal(b.readUInt16LE(28)&0x3fff,403);
    assert(b.length>10000);
    total+=b.length;
    seen.add(b.toString('base64'));
  }
  assert.equal(seen.size,scenes.length);
  assert(total<320*1024,'手记画片过重');
  console.log(JSON.stringify({scenes,total}));
}
bake().then(check).catch(e=>{console.error(e);process.exitCode=1;});
