// 对照同一套姿态的原始稿、极简细稿。在临时网页存档中画，不向游戏注入任何物品。
// node scripts/test-mini-detail.cjs 输出目录
'use strict';
const fs=require('node:fs'),path=require('node:path'),{runPlaytest}=require('./playtest-browser.cjs');
const out=path.resolve(process.argv[2]||'../Desktopia-evidence/B9/main/detail');
fs.mkdirSync(out,{recursive:true});
async function play(page){
  await page.exposeFunction('painted',(name,url)=>fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(url.split(',')[1],'base64')));
  const report=await page.evaluate(async()=>{
    const {G,SPECIES,SPR}=PP;
    if(G.isle||window.petAPI)throw Error('需要临时存档');
    PP.ui.closeAll();Object.assign(G.save.settings,{mode:'mini',size:2,sound:false});
    const ids=Object.keys(SPECIES),errors=[],stats={},lost=[],casts=[];
    const test=(ok,msg)=>{if(!ok&&errors.length<60)errors.push(msg)};
    const variants=[{},{look:[-.97,-.99]},{look:[.96,.83]},{eyes:'blink'},{eyes:'closed'},{eyes:'happy',mouth:'smile'},
      {anim:'type',keyPhase:1,keyAge:41},{anim:'type',keyPhase:2,keyAge:118},{anim:'type',keyPhase:3,keyAge:51},
      {anim:'walk',stepCycle:.65},{anim:'run',stepCycle:.15},{anim:'held',stretch:.89,swing:.37},
      {anim:'jump'},{anim:'sleep',eyes:'closed'},{anim:'eat',mouth:'chew'},{anim:'groom',t:.76},{petting:.4},{hat:'party'},
      {hat:'santa'},{heat:.7},{transform:'rotR'},{transform:'rotL'},{transform:'flipV'},{transform:'buried'},
      {anim:'curl'},{anim:'roll',rolling:true},{anim:'look_up',ears:'up',headX:-.7,headY:-.9}];
    const mini=(species,coat,extra,pal,side=1)=>SPR.drawPet({
      species,pal:pal||SPR.PAL[species][coat],coatKey:coat,facing:side,eyes:'open',mouth:'w',look:[0,0],
      t:.48,anim:'idle',miniDetail:true,custom:!!pal,...extra});
    const sheet=(n,w=156,h=164,cols=6,bottom=10)=>{
      const c=document.createElement('canvas');c.width=w*cols;c.height=h*Math.ceil(n/cols);
      const ctx=c.getContext('2d');
      return {
        add(b,i,coarse=false,scale=4){
          const x=(i%cols)*w,y=Math.floor(i/cols)*h;
          ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
          ctx.fillStyle=['#40505e','#e0ccae','#c3d7cb','#3e4745'][Math.floor(i/2)%4];
          ctx.fillRect(x,y,w,h);
          const fine=b.fine;if(coarse)b.fine=null;
          SPR.blit(ctx,b,x+w*.5-scale*16,y+h-bottom-scale*32,scale);
          if(coarse)b.fine=fine;
          ctx.restore();
        },
        save:name=>painted(name,c.toDataURL())
      };
    };
    const marks=(buf)=>{const h=new Map();for(const c of buf.d)if(c)h.set(c,(h.get(c)||0)+1);return h;};
    let total=0,coats=0,comparisons=0,mixed=0,lidChecks=0;
    const flipBooks=sheet(18,156,158),suits=sheet(ids.length,106,98,9);
    for(let start=0;start<ids.length;start+=9){
      const list=ids.slice(start,start+9),board=sheet(list.length*2),pose=sheet(list.length*4,136,144,6);
      for(const [i,id]of list.entries()){
        const stock=SPR.PAL[id];
        const custom=SPR.customPal(id,{base:'#936449',stripe:'#4d3c43',belly:'#f9ddc5'});
        const names=[...Object.keys(stock),'user'];
        for(const coat of names)for(const dir of [1,-1]){
          const cu=coat==='user'?custom:null;
          if(dir===1)coats++;
          for(const [j,v]of variants.entries()){
            const b=mini(id,coat,v,cu,dir),f=b.fine,label=[id,coat,dir,j].join('/');
            total++;
            test(f&&f.w===2*b.w&&f.h===2*b.h&&f.res===2,label+' missing high res');
            if(!f)continue;
            let count=0,bad=false;
            const ink=new Map();
            for(const c of f.d) {
              if(c===null)continue;
              count++;
              if(typeof c!=='string'||c[0]!=='#'||c.length!==7)bad=true;
              if(j===0||id==='hedgehog')ink.set(c,(ink.get(c)||0)+1);
            }
            test(!bad&&count>46,label+' empty/unknown colour '+count);
            if(j>=6&&j<=8){
              for(const [x,y,top]of b.eyes||[]){
                let gleam=0,light=0;
                for(let u=x*2-3;u<=x*2+4;u++)for(let v=top*2+2;v<=y*2+3;v++){
                  const c=f.get(u,v);
                  if(c==='#98c9ef')gleam++;
                  if(c==='#ffffff'||c===stock[coat]?.eyeWhite)light++;
                }
                test(gleam===2&&light>=2,label+' eye '+[x,y,gleam,light].join(','));
                lidChecks++;
              }
            }
            if(!j){
              const cols=marks(b);
              const missing=[...cols].filter(([c,n])=>!ink.has(c)&&n>=6&&c!==SPR.HP.RIM).sort((a,b)=>b[1]-a[1]);
              if(missing.length)lost.push({id,coat,dir,missing});
              let detail=0;
              for(let y=0;y<f.h;y+=2)for(let x=0;x<f.w;x+=2){
                const k=y*f.w+x,r=f.d[k];if(r!==f.d[k+1]||r!==f.d[k+f.w]||r!==f.d[k+f.w+1])detail++;
              }
              mixed+=detail;comparisons++;test(detail>=38,label+' nearest-neighbour copy '+detail);
              if(coat===SPECIES[id].coats[0]&&dir===1) {
                board.add(b,i*2,true);board.add(b,i*2+1);
                const white=ink.get('#ffffff')||0,glint=ink.get('#98c9ef')||0;
                stats[id]={count,detail,white,glint,edges:ink.get(SPR.HP.RIM)||0,eyes:b.eyes?.length};
                if(b.eyes?.length) test(white>=2&&glint>=1,id+' sclera/shine '+white+'/'+glint);
              }
              if(cu&&dir===1)suits.add(b,start+i,false,2);
            }
            if(coat===SPECIES[id].coats[0]&&dir===1&&[1,6,9,16].includes(j))pose.add(b,i*4+[1,6,9,16].indexOf(j),false,3);
            if(id==='hedgehog'&&!cu&&![19,20,21,22,23].includes(j)){
              const tip=ink.get(stock[coat].tip)||0,dark=ink.get(stock[coat].dark)||0,spine=ink.get(stock[coat].spine)||0;
              casts.push({coat,dir,j,tip,dark,spine});
              test(dark>=16&&spine>=32,label+' spines '+dark+'/'+spine);
              if(coat==='brown')test(tip>=12,label+' quill tips '+tip);
            }
          }
        }
      }
      await board.save('before-now-'+start);await pose.save('motion-'+start);
    }
    for(let j=0;j<18;j++){
      const b=mini('hedgehog','brown',j<6?{t:.1*j,anim:'walk',stepCycle:j/6}:j<12?{t:.1*j,anim:'roll',rolling:true}:{t:.08*j,anim:'type',keyPhase:[1,0,0,3,2,2][j-12],keyAge:[58,116,202][j%3]});
      flipBooks.add(b,j);
    }
    const lineup=['seagull','albatross','gardeneel','rabbit','arctichare','arcticfox','yak','bat','hedgehog'];
    for(const [name,keys] of [['field',[0,6,16,9,11,13]],['lift',[0,12,13,8,16,14]]]){
      const s=sheet(54,144,200,6,61);
      for(const [j,id] of lineup.entries()){
        for(const [i,k] of keys.entries()){
          const extra=variants[k];
          const b=mini(id,SPECIES[id].coats[0],extra,null,name==='lift'?-1:1);
          s.add(b,j*6+i,false,3);
        }
      }
      await s.save(name);
    }
    await flipBooks.save('hedgehog');await suits.save('custom');
    return {total,coats,comparisons,mixed,lidChecks,lost,stats,casts,errors};
  });
  fs.writeFileSync(path.join(out,'detail.json'),JSON.stringify(report,null,2));
  const {total,coats,comparisons,mixed,lost,errors}=report;
  if(errors.length)throw Error(errors.slice(0,8).join('; '));
  return {total,coats,comparisons,mixed,changedColours:lost.length};
}
runPlaytest(play,{nativeGPU:false,initialSettings:{mode:'mini'},async setup(page){
  await page.addInitScript(()=>{const raf=requestAnimationFrame.bind(window);window.requestAnimationFrame=f=>f.name==='loop'?0:raf(f);});
}}).catch(e=>{console.error(e);process.exitCode=1;});
