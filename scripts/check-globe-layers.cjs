// 共用的模型区间核验。相同的顶点和拾取号，静态图、预热工作线程与透明面顺序均应一致。
'use strict';
const assert=require('node:assert/strict');
module.exports=function layers(m,packet,id,base){
 const label=id||'castle',info=packet.info,clone=o=>o===undefined?undefined:JSON.parse(JSON.stringify(o));
 const src=m.globeLayers,table=info.globeRanges;
 assert.deepEqual(clone(src),clone(packet.mesh.globeLayers),label+' 水晶球分段与主线程不一致');
 if(!src){
   assert.equal(table,null);
   assert(![null,'beach','sea','brook','metro','lake'].includes(id),label+' 海陆层缺失');
   return;
 }
 assert.ok(table&&table.wet?.length);
 const ids=info.indices||[];
 for(const mode of Object.keys(src)){
   const row=table[mode];
   let edge=0,drawn=0,transparent=0;
   for(let i=0;i<row.length;i++){
     const {start,n,layer,i:first,np}=row[i];
     assert.equal(n%3,0);assert.equal(start%3,0);assert.equal(first%3,0);assert.equal(np%3,0);
     assert(start>=edge&&n>=0&&start+n<=m.w.length);
     assert.equal(layer,src[mode][i][2]||0);
     if(np){
       assert(ids[first]>=start&&ids[first+np-1]<start+n);
       if(first)assert(ids[first-1]<start);
     }
     if(first+np<ids.length)assert(ids[first+np]>=start+n);
     let glass=0;
     for(let j=start;j<start+n;j+=3){
       const mat=m.m[j]&31;
       if(mat===5||mat===29)glass+=3;
     }
     assert.equal(np,glass);
     drawn+=n;transparent+=np;edge=start+n;
   }
   if(['castle','sea','beach','lake','metro','brook'].includes(label))assert(drawn>0&&drawn<m.w.length);
   else assert.equal(drawn,m.w.length);
   console.log('球内分层',label,mode,drawn/3,'/',m.w.length/3,'三角形，含透明面',transparent/3);
 }
 if(label==='castle'){
   const count=mode=>table[mode].reduce((sum,k)=>sum+k.n,0);
   const [stem,bed,root,film]=table.wet.slice(-4),leaf=table.wet.length===5?table.wet[0]:null;
   assert.deepEqual(table.wet.map(q=>q.layer),leaf?[6,7,9,10,8]:[7,9,10,8]);
   assert.equal(table.dry.length,2);
   const {SPRING:S,SHELVES:benches,CEIL,FLOOR,WL}=base;
   const u=24+24.55*Math.cos(123.5*Math.PI/180),v=24+24.55*Math.sin(123.5*Math.PI/180);
   // 水线以上是确实可见的露根和浮叶。两侧共用原顶点，核对交集和并集，防止漏画或重画。
   const first=bed.start,shore=root.start+root.n,shared=stem.n+root.n+film.n+(leaf?.n||0);
   assert.equal(count('dry')+count('wet')-shared,m.w.length);
   assert.equal(table.dry[0].start,0);
   assert.equal(table.dry[0].n,first);
   assert.equal(first+bed.n,root.start);
   assert.equal(table.dry[1].start,root.start);
   assert.equal(root.start+table.dry[1].n,m.w.length);
   if(leaf)assert.equal(leaf.start+leaf.n,stem.start);
   assert(stem.start+stem.n<first);
   assert.equal(m.m[first]&31,28,'泉底岩层起点');
   assert.equal(m.m[shore]>>5,8,'岸边水面拾取号');
   assert.equal(m.m[shore]&31,29,'岸边水层错位');
   for(const [title,part] of [['桤根',root],['芦苇',stem],['睡莲',leaf]]){
     if(!part)continue;
     let below=0,above=0,just=0,cross=0;
     for(let i=part.start;i<part.start+part.n;i+=3){
       let lo=Infinity,hi=-Infinity;
       for(let j=i;j<i+3;j++){
         const z=m.p[3*j+2];
         lo=Math.min(lo,z);hi=Math.max(hi,z);
         if(z<WL-.04)below++;if(z>WL+.04)above++;if(Math.abs(z-WL)<.11)just++;
         if(part===root){
           // 根冠包含树皮、石缝附生苔藓和几簇长在退水线以上的蕨草。每类独立验证。
           const mat=m.m[j]&31,w=m.w[j];
           if(mat===30)assert.equal(w,-992,'穿岸根须必须保持树皮标记');
           else if(mat===31)assert.equal(w,-993,'树根附生苔的生长标记丢失');
           else if(mat===14)assert.equal(w,0,'树根积雪应静止，不能继承树皮的纹理标记');
           else assert(mat===8&&w>=2097152&&w<4194304,'根冠材料越界 '+JSON.stringify({mat,w,z}));
         }
         if(part===leaf)assert(z>=WL-.18&&z<WL+.86,'浮叶组越出波面');
         assert.notEqual(m.m[j]&31,29,'水面误入球内');
       }
       if(lo<WL&&hi>WL)cross++;
     }
     if(part===leaf)assert(just>400,'浅水花叶截面丢失');
     else assert(below>100&&above>100&&cross>30,title+'缺少浸水、露出或交界面 '+JSON.stringify({below,above,cross}));
     console.log('球内跨层',title,part.n/3,{below,above,just,cross});
   }
   assert.equal(film.start,shore,'水线没有从泉面起始');
   assert.equal(film.n,base.SHORE.length*9,'水线未覆盖全部近岸');
   assert.equal(film.n,film.np,'球内轻波不是透明表面');
   for(let i=film.start;i<film.start+film.n;i++){
     assert.equal(m.m[i]&31,29);
     assert.equal(m.m[i]>>5,8);
     assert(Math.abs(m.p[i*3+2]-WL)<1e-5,'球内水面与游泳水位不同');
   }
   const seats=new Set();
   let vent=0,roof=0,rock=0,low=Infinity;
   for(const [mode,group] of Object.entries(table))for(const {start,n} of group){
     for(let i=start;i<start+n;i+=3){
       const h=m.p[3*i+2];
       if(mode==='wet'){
         for(let j=i;j<i+3;j++){
           const x=m.p[3*j],y=m.p[3*j+1],z=m.p[3*j+2];
           if(i<first||i>=root.start){
             // 只允许已验证的贯穿水线层超出原岸界。伸到土中的上端必须留在地表。
             assert(Math.abs(x-S.u)<S.ru+1.34&&Math.abs(y-S.v)<S.rv+2.36,'跨层结构偏离泉口');
             continue;
           }
           assert(z<0,'地表结构错入水下');
           assert(Math.abs(x-S.u)<S.ru+1&&Math.abs(y-S.v)<S.rv+1,'泉外结构混入水下层');
           if((m.m[j]&31)!==28||Math.abs(z-base.groundZ(x,y))>.0001)continue;
           rock++;low=Math.min(low,z);
           for(let k=0;k<benches.length;k++){
             const [a,b,c]=benches[k];
             if(Math.abs(c-z)<.001&&Math.hypot(x-a,y-b)<.03)seats.add(k);
           }
         }
       }
       if(h<7.49||Math.hypot(m.p[i*3]-u,m.p[i*3+1]-v)>5.62)continue;
       const bit=m.m[i],metal=(bit>>5)===165&&h>22.82,glass=(bit&31)===5&&h<23.12;
       if(!metal&&!glass)continue;
       assert.equal(mode,'dry','温室外壳混入泉潭');
       if(metal)vent++;if(glass)roof++;
     }
   }
   assert.equal(seats.size,benches.length,'沙台实际顶面漏入地表层');
   assert(rock>12000&&Math.abs(low-FLOOR)<.001&&low<CEIL-10,'泉潭岩层或最深处缺失');
   assert(vent>500&&roof>330,'水晶球里花房结构缺失 '+JSON.stringify({vent,roof}));
  }else if(['metro','brook','lake'].includes(label)){
    const rows=table.wet;
    // 湖的第二段一直延展到末端。港镇与溪谷要跳过后绘的门廊和岸边植被，末段只容纳水底附着物。
    const extra=label==='metro'||label==='brook';
    assert.deepEqual(rows.map(q=>q.layer),extra?[5,0,0]:[5,0]);
    if(extra){
      const last=rows[2],site=label==='metro'?base.METRO3D:base.BROOK;
      assert(last.start>rows[1].start+rows[1].n&&last.start+last.n===m.w.length);
      assert(last.n>0&&last.n<=base.BENTHOS.caps[label]*3&&!last.np);
      const {flat,leaf}=base.g3.MAT;
      let reeds=0,pebbles=0;
      for(let i=last.start;i<m.w.length;i++){
        assert.equal(m.m[i]>>5,0,'水下层夹带可交互物件');
        if((m.m[i]&31)===leaf)reeds++;
        else{assert.equal(m.m[i]&31,flat);pebbles++;}
        assert(m.p[3*i+2]<site.water,'底栖层越出水面 '+label+' '+i);
      }
      assert(reeds>0&&pebbles>0&&reeds%24===0&&pebbles%54===0);
    }
    assert.equal(rows[0].start,0);
    assert.ok(rows[0].n>0&&rows[0].n<rows[1].start&&rows[1].n>0);
    assert.ok(rows[1].start+rows[1].n<=m.w.length);
  }else{
    const rows=table.wet;
    assert.deepEqual(rows.map(q=>q.layer),[5,0,2,0]);
    assert.equal(rows[0].start,0);
    assert.ok(rows[0].n>0&&rows[0].n<rows[1].start,'海床与岛裙没有正确分离');
    for(let i=1;i<rows.length;i++)assert.equal(rows[i].start+rows[i].n,rows[i+1]?.start??m.w.length);
  }
};
