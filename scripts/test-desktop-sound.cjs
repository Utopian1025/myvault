// 用临时空白页面和离线 Web Audio 检查互动短音。无游戏存档、画布、三维渲染或扬声器输出。
// node scripts/test-desktop-sound.cjs ../Desktopia-evidence/B8desk-sound
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const out=path.resolve(process.argv[2]||'../Desktopia-evidence/B8desk-sound');
const source=path.resolve(__dirname,'../renderer/js/scene.js');

async function run(){
  const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_PATH,args:['--disable-gpu','--mute-audio','--disable-background-networking']});
  const report=[];
  try{
    const page=await browser.newPage();
    // 给桌面场景提供一间空屋和单个点击目标。实际使用游戏原有的 enter、layout 和 click。
    const cases=[
      ['crab','reef'],['camel','drops'],['hippo','drops'],['otter','drops'],['duck','music'],['cow','music'],['zebra','music'],
      ['crab','reef',{ambientVol:.25}],['camel','drops',{ambientVol:.25}],['crab','reef',{repeat:true}],
      ...['log','echo','ice','well','crystal','macaw','light'].map(action=>['test',action==='well'?'drops':'music',{action}]),
      ...[{sound:false},{ambient:false},{quiet:true},{asleep:true},{ambientVol:0}].map(flags=>['crab','reef',flags])
    ];
    for(const [id,pattern,flags={}] of cases){
      await page.evaluate(({id,pattern,flags})=>{
        const settings={scene:'forest',mode:'band',size:2,decor:{},sound:true,ambientVol:.5,...flags};
        const target={x0:20,y0:23,x1:22,y1:26,action:flags.action||'treasure',pattern};
        window.PP={
          U:{clamp:(x,a,b)=>Math.max(a,Math.min(x,b))},
          WORLD:[['forest','森林']],HOME_NAME:{[id]:id},env:{at:()=>({season:'summer'})},
          G:{W:1200,H:800,S:1,pets:[],t:10,save:{settings}},sleepTime:()=>!!flags.asleep,
          DMAPS:{},DHOMES:{make:()=>({})},save:{soon(){}},ui:{toast(){}},
          VSCENE:{build:()=>({lay:{v:{parts:[target],p:1,cx0:0}}}),reset(){}}
        };
        // 每例重新载入脚本，音频设备仅返回本次的离线节点。
        window.offline=new OfflineAudioContext(1,67200,48000);
        window.audioStarts=0;
        window.AudioContext=class{constructor(){window.audioStarts++;return window.offline;}};
      },{id,pattern,flags});
      await page.addScriptTag({path:source});
      const result=await page.evaluate(async({id,flags})=>{
        const S=PP.scene;S.enter(id);
        const part=S.layout().L.v.parts[0];
        S.click(part);
        if(flags.repeat){PP.G.t+=.3;S.click(part);}
        if(S.layout().L.v.pulse?.part!==part)throw Error('点击失败 '+id);
        const samples=(await window.offline.startRendering()).getChannelData(0);
        let peak=0,last=0,sum=0,tail=0;
        for(let i=0;i<samples.length;i++){
          const v=Math.abs(samples[i]);if(!Number.isFinite(v))throw Error('非数值采样');
          peak=Math.max(peak,v);sum+=v*v;
          if(v>1e-5)last=i;
          if(i>62400)tail=Math.max(tail,v);
        }
        return {peak,rms:Math.sqrt(sum/samples.length),lastMs:last/48,tail,starts:window.audioStarts};
      },{id,flags});
      const silent=flags.sound===false||flags.ambient===false||flags.quiet||flags.asleep||flags.ambientVol===0;
      assert.equal(result.starts,silent?0:1,id+' 音频设备数');
      assert.equal(result.tail,0,id+' 尾音');
      assert(silent?result.peak===0:result.peak>.001&&result.peak<.6&&result.lastMs>90,id+' 音量错误 '+JSON.stringify(result));
      report.push({id,pattern,flags,...result});
    }
    for(const i of [0,1])assert(Math.abs(report[i+7].peak/report[i].peak-.5)<.05,report[i].id+' 环境音量未正确生效');
    fs.mkdirSync(out,{recursive:true});
    fs.writeFileSync(path.join(out,'levels.json'),JSON.stringify(report,null,2));
    console.log(JSON.stringify({cases:report.length,muted:report.filter(r=>!r.peak).length,maxPeak:Math.max(...report.map(r=>r.peak)),tail:Math.max(...report.map(r=>r.tail))}));
  }finally{await browser.close();}
}
if(require.main===module)run().catch(err=>{console.error(err);process.exitCode=1;});
