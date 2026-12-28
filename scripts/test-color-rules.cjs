// 逐分钟检查换相、门里门外、远近及像素底图输入。真实成像另由 test-palette-tour.cjs 检查。
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const out=process.argv[2],settings={weather:'clear',seasonFix:'spring'};
let now=0;
class Clock extends Date{
  constructor(...a){if(a.length)super(...a);else super(now);}
  static now(){return now;}
}
const P={U:{clamp:(x,a,b)=>Math.min(b,Math.max(a,x))},G:{save:{settings}},holiday(){return null;}};
const env=vm.createContext({window:{PP:P},console,Date:Clock,performance:{now:()=>now},setInterval(){}});
for(const key of ['env','weather3d','horizons','airways'])
  vm.runInContext(fs.readFileSync(path.resolve(__dirname,'../renderer/js/'+key+'.js'),'utf8'),env,{filename:key});
const H=P.HORIZON,A=P.AIRWAYS;
const check={seasons:{},samples:0,rain:0,transition:0,worst:[0],split:0,maxJump:0,mids:[],bands:[]};
const pack=m=>[...m.top,...m.bot,...m.sky,...m.gnd,...m.sun,m.lit,m.dim,m.mist];
const dist=(a,b)=>Math.max(...a.map((v,i)=>Math.abs(v-b[i])));
const seasons=['spring','summer','autumn','winter'];
for(const season of seasons){
  const month=seasons.indexOf(season)*3+2;
  settings.seasonFix=season;
  check.seasons[season]=0;
  for(const [weather] of P.WEATHER){
    settings.weather=weather;
    for(const minute of [0,316,389,553,760,995,1066,1125,1264]){
      now=new Date(2026,month,15,0,minute,P.WEATHER.findIndex(q=>q[0]===weather)+3).getTime();
      const e=P.env.get();assert.equal(e.weather.kind,weather);
      const ground=H.siteLight(e,null,season);
      for(const s of A.all){
        const fx=P.env.effectsAt(s.id,e.fx),w=P.WEATHER3D.climate(s.id,e.fx);
        const near=H.siteLight(e,s.id,season,fx),far=H.outerLight(s.id),deskState=P.env.at(s.id||'skyisle');
        const desk=H.paperLight(deskState,s.id||'skyisle'),sun=near.solar;
        assert.equal(fx.rain,w.rain);assert.equal(fx.snow,w.flakes);
        assert.equal(fx.rain,deskState.fx.rain);assert.equal(fx.snow,deskState.fx.snow);
        assert.equal(fx.storm,deskState.fx.storm);
        if(w.rain||w.flakes)check.rain++;
        assert(pack(near).every(x=>x>=0&&x<1.24&&Number.isFinite(x)),s.key+' 色值');
        assert(dist(pack(desk.air),pack(near))<1e-7,'2D 及世界光源不符 '+s.key);
        assert.equal(desk.air.solar.season,sun.season);
        assert.equal(near.cave,0);
        assert(dist(pack(far),pack(near))<1e-7,'远近色值 '+s.key);
        assert(dist(near.dir,ground.dir)<1e-7);
        if(['sea','jungle','coffee','beach','desert','savanna'].includes(s.key))assert.equal(sun.season,0);
        if(['snow','antarctic'].includes(s.key))assert.equal(sun.season,1);
        const a=H.skyBetween(ground,far,.577),b=H.skyBetween(ground,far,.607);
        assert(dist(pack(a),pack(b))<.035,'飞行换色过急 '+s.key);
        check.maxJump=Math.max(check.maxJump,dist(pack(a),pack(b)));
        if(sun.season!==ground.solar.season)check.split++;
        if(weather==='clear'&&minute===760&&season==='spring')
          check.mids.push({key:s.key,sun:near.sun,sky:near.sky,gnd:near.gnd,day:near.solar.day});
        check.samples++;check.seasons[season]++;
      }
    }
  }
  for(const weather of ['clear','storm','snow']){
    settings.weather=weather;
    const last=new Map();
    for(let minute=0;minute<=1440;minute++){
      if(minute%9&&Math.abs(minute-360)>137&&Math.abs(minute-1080)>146)continue;
      now=new Date(2026,month,15,0,minute).getTime();
      const e=P.env.get();
      for(const s of A.all){
        const L=H.siteLight(e,s.id,season),a=pack(L);
        const prev=last.get(s.key);
        if(prev){
          const d=dist(a,prev.a)/(minute-prev.minute);
          if(d>check.worst[0])check.worst=[d,s.key,season,weather,e.time.hour];
          assert.equal(L.cave,0);
          assert(d<.065,'分钟跳变 '+JSON.stringify(check.worst));check.transition++;
        }
        last.set(s.key,{a,minute});
      }
    }
  }
}
assert.equal(A.all.length,19);
assert.equal(check.samples,A.all.length*4*P.WEATHER.length*9);
for(const [id,k] of [['cave',1],['undergrove',2]]){
  let dark;
  for(const hour of [0,7,12,19])for(const w of ['clear','storm']){
    settings.weather=w;now=new Date(2027,3,3,hour).getTime();
    const desk=H.paperLight(P.env.at(id),id);
    assert.equal(desk.cave,k);assert.equal(desk.night,1);
    if(dark)assert.deepEqual(pack(desk.air),dark,id+' 桌面暗处随室外天气闪动');
    dark=pack(desk.air);
  }
}
assert(check.split>0);
if(out){
  fs.mkdirSync(out,{recursive:true});
  fs.writeFileSync(path.join(out,'rules.json'),JSON.stringify(check,null,2));
}
delete check.mids;console.log(check);
