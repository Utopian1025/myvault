const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
function castle(){
  const w={addEventListener(){},PP:{Pet:class{},ACTIONS:{},G:{save:{settings:{}},pets:[],all:[]},U:{clamp:(x,a,b)=>Math.max(a,Math.min(b,x))}}};
  const context=vm.createContext({window:w,setInterval(){},document:{addEventListener(){},getElementById:()=>null},performance,console,Math,Date,Uint8Array});
  const P=w.PP;
  const load=(n,patch=x=>x)=>{
    const file=path.resolve(__dirname,'../renderer/'+n+'.js');
    vm.runInContext(patch(fs.readFileSync(file,'utf8')),context,{filename:n+'.js'});
  };
  for(const n of ['groundStep','isle3d','limewash','isleRoots','furn','isle_models','fort_city','botany','ravine','ravineSill','ravineGrove','highFrame','dewHouse','pierPump','fort'])load('js/'+n);
  const econ={layout:[],isleDeco:[],room:{}};
  P.econ={E:()=>econ};
  P.FURN.setScale(P.FORT.FS);
  econ.layout=P.FURN.defaultLayout(econ);P.FURN.startHome(econ);
  return {P,econ,load,context};
}
module.exports=castle;
