// 同一处水在面上、面下和远处吸收同一段颜色。这里只读水文，不从相机推进自然时间。
(function waterLight(){
  'use strict';
  const P=window.PP,{min,max,exp,round}=Math;
  const sat=x=>max(0,min(1,x)),lerp=(a,b,f)=>a+(b-a)*f;
  const blend=(a,b,f)=>a.map((x,i)=>lerp(x,b[i],f));
  const rgb=s=>[0,2,4].map(i=>parseInt(s.slice(i,i+2),16)/255);
  // 静水中层色，矿物、岸林腐殖质、水草的留色量。数据按动画画面调配，不宣称是实测光谱。
  const sources={
    home:       ['397685',.71,.48,.56],
    brook:      ['54868a',.91,.51,.72],
    forest:     ['486f68',.85,1.1,.71],
    jungle:     ['4e796e',.98,1.22,.87],
    lake:       ['4a7c74',.97,.91,1.12],
    farm:       ['748b76',1.18,.57,.88],
    garden:     ['698672',1.08,.76,.71],
    orchard:    ['658378',.97,.85,.68],
    pasture:    ['698477',1.04,.79,.76],
    coffee:     ['557f74',.89,.96,.64],
    savanna:    ['827e60',1.12,.76,.64],
    desert:     ['568982',.81,.23,.72],
    academy:    ['57838a',.49,.38,.48],
    mountain:   ['528ca0',.74,.29,.31],
    snow:       ['688fa5',.56,.14,.18],
    antarctic:  ['527c95',.49,.02,.16],
    metro:      ['416e73',1.04,.69,.62],
    beach:      ['428886',.97,.31,.71],
    sea:        ['337f93',.62,.16,.47],
    open:       ['306881',.31,.07,.35]
  };
  for(const s of Object.values(sources))s[0]=rgb(s[0]);
  const mineral=rgb('998469'),grass=rgb('587966'),bloom=rgb('7c8956'),peat=rgb('756951'),glacier=rgb('4e85a1');
  const valid=(id)=>Object.hasOwn(sources,id)?id:'home';
  const phase=k=>k||P.env?.get?.()?.season||P.season?.()||'summer';
  const groups=['sea','beach','metro'];
  const cache=new WeakMap(),natural=new Map();
  function get(id,season,s){
    id=valid(id);season=phase(season);
    if(s===undefined)s=P.BIOME?.get(id);
    const ref=(s&&cache.get(s))||(!s&&natural.get(id+season));
    // 相机转动和放大不会改变水色。人物在同一刻照料、取水后则重新量。
    if(ref&&ref.id===id&&ref.season===season&&(!s||
      ref.dust===s.mud&&ref.growth===s.algae&&ref.bed===s.weeds&&ref.level===s.pool&&ref.leaves===s.fallen&&
      ref.volume===s.flow&&ref.sky===s.heat&&ref.reach===s.into&&ref.cover===s.cover))return ref;
    const profile=sources[id],a=P.WATERSHED?.atlas[id],scale=a?.pond||1;
    const ice=id==='snow'||id==='antarctic';
    const depth=s?sat(s.pool/(33*scale)):.96;
    const density=1/(.72+.28*depth),light=s?sat(s.cover):.67;
    const silt=s?sat((1-exp(-3.81*max(0,s.mud-.009)*density))*profile[1]):0;
    const flora=(s?sat(s.weeds/(16*scale)):.49)*profile[3];
    const algae=s?sat((s.algae/scale-.132)*density/9.21):.027;
    const tannin=(s?sat(s.fallen/19):.29)*profile[2]*(season==='autumn'?1.24:1);
    const flow=s?sat((s.flow/scale+s.into*1.14-.57)/21.8):0;
    const chill=ice?.95:sat((15-(s?.heat??17))/28+(season==='winter'?.32:0));
    // 只有泥沙和藻细胞悬浮。水草给岸边透底的光一点绿，不将整片清水遮浑。
    const wash=.09*sat(flow)*silt,mask=sat(.842*silt+.411*algae+.14*tannin+wash);
    let tone=blend(profile[0],glacier,.323*chill);
    tone=blend(tone,grass,.17*flora*light);
    tone=blend(tone,peat,.34*tannin);
    tone=blend(tone,bloom,.738*algae);
    tone=blend(tone,mineral,.914*silt);
    const wet=1.-.085*(1-depth)+.056*flow;
    tone=tone.map(t=>sat(t*wet));
    const local={id,season,tone,mask,depth,silt,flora,algae,tannin,flow,chill,
      ink:[...tone,mask],scatter:[silt,algae,sat(flora),depth],
      dust:s?.mud,growth:s?.algae,bed:s?.weeds,level:s?.pool,leaves:s?.fallen,
      volume:s?.flow,sky:s?.heat,reach:s?.into,cover:s?.cover};
    if(s)cache.set(s,local);else natural.set(id+season,local);
    return local;
  }
  function site(o){
    if(o.waterId!==undefined)return valid(o.waterId);
    return valid(o.arch?.station?.key||o.horizon?.id||o.crystal?.id||
      ({1:'sea',2:'beach',3:'metro','-1':'lake','-2':'brook'})[o.coast]);
  }
  function light(o){return get(site(o),o.waterSeason||o.season);}
  function apply(gl,u,o){
    if(!u.uWaterTone&&!u.uShallows0&&!u.uParticles)return;
    const v=light(o);
    if(u.uWaterTone)gl.uniform4fv(u.uWaterTone,v.ink);
    if(u.uParticles)gl.uniform4fv(u.uParticles,v.scatter);
    if(!u.uShallows0)return;
    const base=o.arch?.station||P.AIRWAYS?.get?.(v.id);
    if(u.uSeaOrigin)gl.uniform2f(u.uSeaOrigin,(base?.x||0)-24,(base?.y||0)-24);
    // 近海三股来水的落点是世界坐标。与旅客身处哪一岛、当前看向哪儿无关。
    for(let i=0;i<groups.length;i++){
      const name=groups[i],s=P.AIRWAYS?.get?.(name),c=get(name,v.season);
      if(!s)continue;
      let drift=s.y;
      if(name==='metro'){
        const v=P.METRO3D?.breakers;
        if(v?.length>=2){
          const [a,b]=v,x=s.x-24,y=s.y-24;
          gl.uniform4f(u.uOutfalls,x+a[0],y+a[1],x+b[0],y+b[1]);
          drift=y+(a[1]+b[1])*.5;
        }else gl.uniform4f(u.uOutfalls,1e5,1e5,1e5,1e5);
      }
      gl.uniform4f(u['uShallows'+i],s.x,drift,1/(name==='metro'?27:51),c.mask);
      gl.uniform3fv(u['uDye'+i],c.tone);
    }
  }
  // 同一水源画在小窗时仍需保留像素图里不同水深的明度。
  const bytes=c=>c.map(x=>round(sat(x)*255));
  function palette(colors,id,season,amount=1){
    const q=get(id,season);
    return colors.map(c=>{
      if(!/^#[0-9a-f]{6}$/i.test(c))return c;
      const base=rgb(c.slice(1)),l=base[0]*.24+base[1]*.64+base[2]*.12;
      const d=q.tone.map(x=>x*min(1.24,1.83*l+.142)+max(0,l-.64));
      const w=amount*(.315+.564*q.mask)*(1.-sat((l-.65)*3.21));
      const t=bytes(blend(base,d,sat(w)));
      return '#'+t.map(x=>x.toString(16).padStart(2,'0')).join('');
    });
  }
  P.WATER_LIGHT={get,site,light,apply,palette,bytes,sources};
})();
