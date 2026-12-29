// 复用测试脚本中的同一段全鱼种结算，不依赖其他行囊页验收的先后顺序。
'use strict';
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
module.exports=async function checkFishReceipts(page,out){
    const catches=await page.evaluate(()=>{
      const p=PP.mainPet(),C=PP.econ,fd=PP.FISHDEX,A=PP.ANGLING,H=PP.FISHERY;
      // 此处隔离验证三十种结算与对应标本签；逐时段选鱼、真实抛竿与收竿在 test-fisheries / test-angling。
      // 每种选择实际有路可到的岸上落点。盲鱼仅取桌面洞穴小景内的真正水像素。
      const casts=[];
      for(const scene of Object.keys(PP.BASINS.sites)){
        for(const {aim} of A.bankList(scene)){
          if(!aim)continue;
          const [u,v]=aim,cast={scene,u,v,kind:A.kindOf(scene)};
          if(!H.place(scene,cast).closed)casts.push(cast);
        }
      }
      const s=PP.G.save.settings,initialScene=s.scene,beforeView=PP.curView(),hidden=s.sceneHidden;
      try{
        PP.ui.closePanel();PP.setView('band');s.sceneHidden=false;
        PP.scene.go('cave');PP.scene.update(.46);
        if(PP.scene.view()!=='cave')throw Error('桌面洞穴未打开');
        const {L}=PP.scene.layout(),V=L.v,g=PP.scene.geo();
        for(const n of V.fishPixels){
          const hit=PP.scene.hot(V.cx0+V.p*((n%V.cw)+.5),g.y0+V.p*(Math.floor(n/V.cw)+.5))?.water;
          if(hit?.scene!=='cave')continue;
          const line={...hit,desktop:true};
          if(H.room(H.place('cave',line),fd.BY.caver)>0){casts.push(line);break;}
        }
      }finally{
        if(initialScene&&initialScene!=='cave'){PP.scene.go(initialScene);PP.scene.update(.46);}
        s.scene=initialScene;PP.setView(beforeView);s.sceneHidden=hidden;
      }
      return fd.FISH.map(f=>{
        document.querySelector('.fishcard')?.remove();
        const v=casts.find(a=>fd.lives(f,a.kind)&&fd.available(f,a)&&!PP.BIOME.fishing(a.scene,f,H.place(a.scene,a))?.refuge);
        if(!v)throw Error('找不到允许钓获的水域 '+f.id);
        const initial=C.count('fish_fresh'),tins=C.count('tuna'),live=C.count('bait_minnow'),n=C.E().tank?.length||0;
        const got=fd.caught(p,f,v),label=document.querySelector('.fishcard'),effect=label?.querySelector('.eff')?.textContent||'';
        const gain=C.count('fish_fresh')-initial,bait=C.count('bait_minnow')-live,tank=(C.E().tank?.length||0)-n;
        if(got?.id!==f.id||label?.querySelector('b')?.textContent!==f.name||!effect||
          gain!==Number(effect.includes('鲜鱼'))||tins!==C.count('tuna')||
          bait!==Number(effect.includes('活麦穗鱼'))||tank!==Number(effect.includes('鱼缸'))||
          gain+bait+tank>1||C.E().dex[f.id]?.site!==v.scene)throw Error('鱼获不符 '+f.id+' '+effect);
        return {id:f.id,gain,bait,tank,scene:v.scene,effect};
      });
    });
    assert.equal(catches.length,30);
    assert.equal(catches.find(x=>x.id==='minnow').bait,1);
    for(const id of ['medaka','goldfish'])assert.equal(catches.find(x=>x.id===id).tank,1);
    for(const id of ['minnow','goldfish','medaka','puffer','caver','boot','bottle','reef','crayfish'])assert.equal(catches.find(x=>x.id===id)?.gain,0,id);
    if(out)fs.writeFileSync(path.join(out,'15-fish-receipts.json'),JSON.stringify(catches,null,2));
    for(const id of ['crucian','mandarin','snapper'])assert.equal(catches.find(x=>x.id===id)?.gain,1,id);
    return catches;
};
