// 使用正式存读档、世界时钟、生态、库存与居民。隔离的时间和存储不读用户文件。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const scripts=['save','env','econ','basinSurvey','fisheries','fishdex','angling','craft','civ','life','coffee','country','country3d',
  'dewKeeper','depthEco','watershed','biome','ecology','vellora','metroGoods','portEconomy','metro','fieldwork','worldTime'].map(name=>{
  const filename=path.resolve(__dirname,'../renderer/js/'+name+'.js');
  return new vm.Script(fs.readFileSync(filename,'utf8'),{filename});
});
const start=+new Date(2026,3,3,8,2),hour=36e5,day=hour*24;
async function boot({raw=null,at=start,seed=.375,settings={},queue=false}={}){
  let now=at,place=null,uid=0;
  class Clock extends Date{
    constructor(...args){super(...(args.length?args:[now]));}
    static now(){return now;}
  }
  const jobs=[],timeout=()=>{};
  const G={all:[],pets:[],items:[],isle:false,W:960};
  const P={G,g3:{MAT:{}},ACTIONS:{},SCENES:{},started:true,holiday:()=>null,mainPet:()=>null,
    isle:{dest:()=>place,fort:()=>P.econ.E().fort||={}},ui:{toast(){}},diary:{add(){}},
    U:{clamp:(x,l,h)=>Math.min(h,Math.max(l,x)),uid:()=>'u'+(++uid),rand:(a,b)=>(a+b)/2,pick:a=>a[0]}};
  const window={PP:P,addEventListener(){}};
  if(queue)Object.assign(window,{setTimeout:f=>jobs.push(f),performance:{now:()=>0}});
  const ctx=vm.createContext({window,Date:Clock,performance:{now:()=>now},localStorage:{
    getItem:()=>raw,setItem:(_,text)=>{raw=text;}},setTimeout:timeout,clearTimeout:timeout,setInterval:timeout,
    random:()=>seed,console:{...console,error(e){throw e;}}});
  vm.runInContext('Math.random=random',ctx);
  for(const script of scripts)script.runInContext(ctx);
  assert.equal(await P.save.load(),!!raw);
  Object.assign(G.save.settings,settings);
  P.worldTime.resume();
  const e=P.econ.E(),m=e.metro,b=m.watershed,S=b.sites;
  const advance=ms=>{now+=ms;P.worldTime.flush();};
  const api={P,e,m,b,S,G,jobs,advance,at:()=>now,copy:()=>{P.save.write();return raw;},
    resume:ms=>{now+=ms;P.worldTime.resume();},
    play:ms=>{now+=ms;P.worldTime.advance();},
    weather:name=>P.worldTime.change(()=>{G.save.settings.weather=name;}),
    catch:(scene,id,letGo=false)=>{
      const f=P.FISHDEX.BY[id],line={scene,kind:P.ANGLING.kindOf(scene),letGo,firstPerson:true,ph:'bite',t0:0,biteEnd:1500,sp:f};
      assert(f&&line.kind);
      const fish=P.ANGLING.reel(line,null,100);
      assert(fish&&line.receipt&&!P.ANGLING.reel(line,null,100));
      return {fish,line};
    },
    work:(id,kind,verb,seed)=>{
      place=id;G.isle=true;
      const site=P.COUNTRY.sites(id).find(q=>q.kind===kind);
      return P.COUNTRY.perform(id,site,verb,seed);
    }};
  return api;
}
module.exports={boot,start,hour,day};
