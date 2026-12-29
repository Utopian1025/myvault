// 存档中的固定季节和手动天气必须是有效的单个值，恢复失败仍能进入主岛。
const assert=require('node:assert/strict');
const {P,load}=require('./isolated-castle.cjs')();
P.holiday=()=>null;
load('js/env');
const s=P.G.save.settings;
let checks=0;
for(const [month,day,auto] of [[2,3,'winter'],[2,4,'spring'],[5,4,'spring'],[5,5,'summer'],[8,6,'summer'],
  [8,7,'autumn'],[11,6,'autumn'],[11,7,'winter']]){
  const d=new Date(2027,month-1,day,11);
  for(const seed of [null,'auto','spring','summer','autumn','winter',undefined,'winter summer','constructor','__proto__',['summer'],{},true]){
    s.seasonFix=seed;
    const preset=['spring','summer','autumn','winter'].includes(seed);
    assert.equal(P.season(d),preset?seed:auto);
    for(const w of ['auto','rain','snow','__proto__',['sun'],'toString',{}]){
      s.weather=w;P.env.invalidate();
      const e=P.env.get(),pond=P.env.at('home');
      assert.equal(e.fix,preset?seed:null);assert.equal(e.season,pond.realSeason);
      assert.ok(Number.isFinite(pond.weather.temp)&&Number.isFinite(e.weather.temp));
      assert.equal(e.weather.source,w==='rain'||w==='snow'?'manual':'sim');
      assert.equal(P.env.labelParts().day.includes('固定'),preset);
      assert.equal(s.seasonFix,seed);
      checks++;
    }
  }
}
console.log({checks});
