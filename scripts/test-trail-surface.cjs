// 调试地表。只在隔离页面编译时为片元增加观测出口，正式渲染器不携带调试读回。
// node scripts/test-trail-surface.cjs <out> [sea,beach,forest] [--probe | --rainprobe] [--rain=0.8] [--before=历史isle3d.js]
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {runPlaytest}=require('./playtest-browser.cjs');
const [folder,list='sea',...args]=process.argv.slice(2),out=path.resolve(folder);
const rainprobe=args.includes('--rainprobe'),weather=args.find(a=>a.startsWith('--rain='))?.slice(7);
// --locate=2,9 复拍时把材质、叶型、拾取号和场景坐标另存。回看破绽可一路查回生成器。
const locate=args.find(a=>a.startsWith('--locate='))?.slice(9).trim().split(/[,\s]+/).map(Number);
if(locate)assert(locate.every(j=>Number.isInteger(j)&&j>=0),'--locate 机位必须是非负整数');
const probe=args.includes('--probe')||rainprobe||!!locate,before=args.find(a=>a.startsWith('--before='))?.slice(9);
const footLight=args.includes('--lamp-feet'),crossroads=args.includes('--crossroads');
const lights=args.includes('--lights'); // 同位近察各灯顶、骨架与植被遮挡
// --street 港镇门、拱廊和面包店。--crops 农场田埂、麦捆和木车。定点复拍，步行另测。
const street=args.includes('--street'),crops=args.includes('--crops');
const gatePan=args.find(a=>a.startsWith('--gate-pan='))?.slice(11);
const motionBefore=args.find(a=>a.startsWith('--motion-before='))?.slice(16);
// --ice-walk 是连续实走，只有起点由脚本指定。横移和足下碰撞由正式控制器处理。
const iceWalk=args.includes('--ice-walk');
const surveyHouse=args.includes('--survey-house');
const drift=args.includes('--drift')||iceWalk||surveyHouse;
if(iceWalk)assert.equal(list,'antarctic','沿冰脊的实走必须在南极');
const nursery=args.includes('--nursery');
const buttress=args.includes('--buttress')?(args.includes('--around')?'around':'stem'):null; // 靠近树根的定点回视，避开陡坎与水面
const copse=args.includes('--copse'); // 轮伐林窑、倒木、林下与苔石，含逆光山脊
const sward=args.includes('--sward'),cel=args.includes('--cel'),rear=args.includes('--rear')||street||!!gatePan;
const planks=args.includes('--planks'); // 实走木道再取入口、脚下、转折、跨接三种角度
const stallSides=args.includes('--stall-sides'); // 启用时，站位全部追加到既有路线后面，单独标为定点实拍。
const compact=args.includes('--stall-small')||args.includes('--access'),access=args.includes('--access');
// --crowns 同一组机位检查树梢、屋内和弯道。湖区包含固定诊断眼位，不把瞬移算成实走。
const crowns=args.includes('--crowns'),breeze=args.find(a=>a.startsWith('--wind='))?.slice(7);
const month=Number(args.find(a=>a.startsWith('--month='))?.slice(8)||7)-1;
const solarProbe=args.includes('--sun-check');
if(solarProbe)assert(locate,'需要用 --locate 指定日照测量点');
const mode=locate?['world','index','xyz','frac','normal','paint','shadow','contact']:rainprobe?['world','outdoor','raw','lighting','lamp','mist','strength','nocolor','before','cover','geo','uv']:['world','surface','material','slope','ao','sun','trace','voxel','light','cloud','kind','depth','wet'];
const UV='(vW.xy-vec2(24.))/104.+.5';
const encoded='(vW+vec3(8.,8.,96.))*vec3(3.,3.,1.)';
const codes=locate?['lit','vec3(float(m),clamp(floor(-vLinen.z-278.5),0.,24.),mod(floor((vM+.5)/32.),256.))/255.',
  'floor('+encoded+')/255.','fract('+encoded+')','n*.5+.5','vC','vec3(aoK,sh,contact)','vec3(1.)']:rainprobe?['lit','vec3(surveyDry)','c','lit','lamps','vec3(sh,L,aoK)',
  'vec3(float(uWetOutside),uRain,uPost)','vec3(length(lit)/max(.01,length(c)))','surveyStart',
  'vec3(clamp(.5+surveyEdge,0.,1.))','vec3(n.z,n.xy*.5+.5)','vec3(fract(('+UV+')*vec2(textureSize(uCanopy,0))),0.)']:['lit','vC','c','n*.5+.5','vec3(aoK)','vec3(sh)','vec3(contact)','vec3(skyV)','vec3(nl)','amb',
  'm==7?vec3(.98,.63,.395):m==4?vec3(.49,.65,.33):m==28?vec3(.275,.298,.211):m==18?vec3(.629,.237,.823):vec3(.168)',
  'vec3(fract(vW.z*.3125))','vec3(float(inWater))'];
if(solarProbe){
  mode.push('moon','ambient','beam','sides','prelight','level','local','glint');
  codes.push('vec3(uDay,uLit,uRain)','amb','uSunCol','vec3(aoK,skyV,nl)','c','lit','lamps','glints');
}
fs.mkdirSync(out,{recursive:true});
const darkLamps=args.includes('--lamp-off'),time=Number(args.find(a=>a.startsWith('--hour='))?.slice(7)??(stallSides&&args.includes('--shift')?12:11));
assert(Number.isInteger(time)&&time>=0&&time<=23,'--hour 的范围是 0 到 23');
const setup=async page=>{
  page.setDefaultTimeout(135000);
  await page.addInitScript(({hour,month,dbg,snippet,channels})=>{
    window.requestAnimationFrame=()=>0;
    const Native=Date,zero=+new Native(2026,month,18,hour,36);
    window.Date=class extends Native{
      constructor(...a){super(...(a.length?a:[zero+performance.now()]));}
      static now(){return zero+performance.now();}
    };
    let seed=2072;
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    if(!dbg)return;
    const proto=WebGL2RenderingContext.prototype,compile=proto.shaderSource,use=proto.useProgram;
    window.measureLayer=0;window.instrumented=0;const map=new WeakMap();
    proto.shaderSource=function(shader,src){
      if(src.includes('if(uPost>0.0){')&&src.includes('out vec4 o;')){
        src=src.replace('out vec4 o;','uniform highp int uSurvey; out vec4 o;').replace('if(uPost>0.0){',snippet+'\nif(uPost>0.0){');
        src=src.replace('if(uWetOutside &&','vec3 surveyStart=lit;float surveyDry=-.2,surveyEdge=-.6;if(uWetOutside &&')
          .replace('if(outdoor>0.){','surveyDry=outdoor; surveyEdge=176.-256.*textureLod(uCanopy,coverUV,0.).r-vW.z; if(outdoor>0.){');
        window.instrumented++;
      }
      // 接触影在最终颜色上相乘，会把读出的世界坐标压低数个格子。
      // 只让整帧和独立的白底接触影图经过该次混合，原始通道保持无损。
      if(channels&&src.includes('uniform vec4 uAxis;')&&src.includes('out vec4 color;')&&src.includes('vec3 point(ivec2 p)')){
        src=src.replace('out vec4 color;','uniform highp int uSurvey; out vec4 color;')
          .replace('void main(){','void main(){ if(uSurvey>0&&uSurvey!=7)discard;');
      }
      compile.call(this,shader,src);
    };
    proto.useProgram=function(p){
      use.call(this,p);
      if(!p)return;
      if(!map.has(p))map.set(p,this.getUniformLocation(p,'uSurvey'));
      const k=map.get(p);
      if(k)this.uniform1i(k,window.measureLayer);
    };
  },{hour:time,month,dbg:probe,channels:!!locate,snippet:codes.slice(1).map((v,i)=>'if(uSurvey=='+(i+1)+' && uPick<.5){o=vec4('+v+',1.);return;}').join('\n')});
  if(motionBefore)await page.route('**/js/island.js',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync(motionBefore,'utf8')}));
  if(before)await page.route('**/js/isle3d.js',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync(before,'utf8')}));
};
async function audit(page){
  const records=[];
  const driver=await page.evaluate(async ({crossroads,darkLamps,footLight,surveyHouse,iceWalk,drift,weather,planks,crowns,breeze,stallSides,access,sward,cel,rear,lights,street,crops,copse,buttress,nursery,gatePan,motionBefore})=>{
    const P=PP,I=P.isle;
    if(!P.g3.init())throw Error('WebGL2');
    Object.assign(P.G.save.settings,{quiet:true,sound:false,ambient:false,fpKeysHide:true,fpFull:true,fpHands:true,fpDist:rear?6:0,
      fpMouse:false,isleBg:true,fpQ:'fine',fpAdaptive:false,islePix:cel});
    if(weather!=null){
      const sky=P.env.get(),rain=Number(weather);
      P.env.get=()=>({...sky,fx:{...sky.fx,rain,snow:0,storm:false,wind:0}});
    }
    if(breeze!=null){
      const sky=P.env.get();
      P.env.get=()=>({...sky,fx:{...sky.fx,wind:Number(breeze)}});
    }
    P.setView('isle');I.sync();I.fpStart();
    const gl=P.g3.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
    if(!await P.g3.fullWorld()||P.g3.worldStage()!=='full')throw Error('完整材质未加载');
    const surface=document.createElement('canvas');
    surface.width=P.G.W;surface.height=P.G.H;
    const ctx=surface.getContext('2d');
    const D=I.fpDebug;
    window.station=async id=>{
      if(darkLamps&&id!=='home')(P.econ.E().trailLights??={})[id]=(1<<P.DEST.lamps(id).length)-1;
      if(P.HORIZON&&id!=='home')await P.HORIZON.prepare(id).ready;
      if(id==='home'){
        if(I.dest())throw Error('城堡应在出发前检查');
      }else if(I.dest()!==id)I.travel(id);
      const f=I.fpState();
      D.rebuild();D.nav();
      f.keys.clear();f.auto=null;f.mx=f.my=null;f.fade=0;f.orbit=null;
      for(let j=0;j<18;j++)D.tick(1/30);
      let positions=[];
      const route=[];
      if(gatePan){
        if(!P.SPECIES[gatePan])throw Error('未知主角 '+gatePan);
        f.p.d.species=gatePan;
        const g=P.DEST.spawn(id),land=D.surf(g.u,g.v,P.DEST.walkZ(id,g.u,g.v)+.99);
        for(const turn of [-.402,-.389,-.376,-.329,-.323,-.26,-.18,0,.18,.26,.323,.329,.376,.389,.402])
          positions.push([g.u,g.v,land.z,g.yaw+turn,-.27]);
      }else if(nursery){
        if(id!=='forest')throw Error('育苗床机位仅限森林');
        // 正常操作位、离开半步、紧靠土坡、反面和回望来路。用实际苗床与通行高度。
        const spots=P.FIELDWORK.sites(id);
        if(!spots||spots.length!==3)throw Error('找不到育苗工位');
        for(const {u,v,x,y,i} of spots){
          const h=P.DEST.surfZ(id,u,v)+(i?.713:1.215);
          for(const [radius,turn] of [[1,0],[1.65,0],[.782,.248],[1.216,1.61],[1.454,-1.431],[1.068,3.14159]]){
            const U=u+radius*((x-u)*Math.cos(turn)-(y-v)*Math.sin(turn));
            const V=v+radius*((x-u)*Math.sin(turn)+(y-v)*Math.cos(turn));
            const Z=P.DEST.walkZ(id,U,V),z=D.surf(U,V,Z+.951).z;
            if(!Number.isFinite(z))throw Error('无落点 '+i+' '+turn);
            const d=Math.hypot(U-u,V-v);
            positions.push([U,V,z,Math.atan2(v-V,u-U),Math.atan2(h-z-5.684,d*2.83/1.155)]);
          }
        }
        positions.push([16.4,39,1,-2.794,-.42],[13.4,38,3,-1.924,-.52],[13.17,34.25,3.75,.713,-.56]);
      }else if(drift){
        // 坡脊横切太阳方向时最易看见断面。各取平视、斜看和俯视，近岸另外保留原始破绽视角。
        if(id==='desert')positions.push([19.85781431,17.15356245,.25,2.1602966,-.776226]);
        const views={
          desert:[[20.2,20.4],[24.91,14.78],[33.66,35.37],[15.746,30.92],[37.33,31.37]],
          forest:[[19.13,37.53],[22.39,36.27],[26.89,40.51],[27.22,39.92],[16.07,39.1]],
          snow:[[15.4,21.24],[32.33,26.18],[11.08,28.11],[25.91,8.26],[35.33,36.75]],
          antarctic:[[13.29,17.41],[19.6,23.36],[28.34,22.2],[15.42,38.61],[38.31,28.04]],
          mountain:[[13.03,32.74],[33.94,28.25],[32.81,19.36],[13.72,17.04],[25.25,9.75]]
        };
        const extra={
          desert:[[13.09,25.61],[17.42,37.93],[38.51,22.07]],
          forest:[[14.04,36.36],[26.42,33.68],[19.41,29.76]],
          snow:[[33.89,33.197],[22.51,12.17],[11.19,17.59]],
          antarctic:[[17.51,32.19],[12.46,24.78],[24.95,40.3]],
          mountain:[[18.26,29.48],[27.43,35.86],[26.53,15.79]]
        };
        const wl=P.DEST.B[id].wl??-1e5,house=P.DEST.landmark(id);
        for(const [i,[x,y]] of [...views[id],...extra[id]].entries()){
          const az=i*1.796-.713;
          for(let j=0;j<38;j++){
            const yaw=az+.469*j,r=j>17?5.56:3.57;
            const u=x-Math.cos(yaw)*r,v=y-Math.sin(yaw)*r,ground=P.DEST.walkZ(id,u,v);
            if(!P.DEST.inside(u,v,.65,id)||ground<wl+.264)continue;
            if(i>=5&&Math.hypot(u-house.u,v-house.v)<9)continue;
            const z=D.surf(u,v,ground+.627)?.z;
            if(!Number.isFinite(z)||Math.abs(ground-z)>.592||D.bodyHits(u,v,z+.1,7.73))continue;
            const angles=i===1||i===3?[-.019,-.574]:[-.197,-.892];
            for(const tilt of angles)positions.push([u,v,z,yaw,tilt]);
            break;
          }
        }
        if(positions.length<8)throw Error(id+' 可落脚的坡面机位过少');
        if(surveyHouse){
          if(id!=='antarctic')throw Error('测绘屋取景只用于南极');
          const look=(x,y,U,V,H)=>{
            const A=house.u+x,B=house.v+y;
            // 西窗外是冰背，从目标一侧找真实能停脚的落点，最远只沿三格的弧线绕行。
            const nearby=[[0,0],[.31,0],[-.31,0],[0,.45],[0,-.45],[.51,-.45],[-.51,.45]];
            if(Math.abs(x)>4||Math.abs(y)>4){
              for(let r=.7;r<=3.4;r+=.31)for(let k=0;k<16;k++){
                const a=Math.PI*k/8,i=Math.cos(a)*r,j=Math.sin(a)*r;
                if(Math.sign(x)*(x+i)>4.69||Math.abs(y)>4&&Math.sign(y)*(y+j)>4.28)nearby.push([i,j]);
              }
            }
            for(const [i,j] of nearby){
              const u=A+i,v=B+j,h=P.DEST.walkZ(id,u,v);
              const z=D.surf(u,v,h+.727)?.z;
              if(!Number.isFinite(z)||D.bodyHits(u,v,z+.146,6.888))continue;
              const dx=house.u+U-u,dy=house.v+V-v;
              const pitch=Math.atan2(H-5.15,Math.hypot(dx,dy)*2.83/1.155);
              positions.push([u,v,z,Math.atan2(dy,dx),pitch]);
              return;
            }
            throw Error('观测屋站位不可达 '+[x,y]);
          };
          look(-.814,1.389,-2.704,-.199,3.133);
          look(-1.197,.516,-2.63,-.192,3.446);
          look(-.073,-.597,-2.544,-1.719,4.567);
          look(-.573,.334,-3.189,1.849,3.597);
          look(-1.531,5.964,-2.612,3.05,2.571);
          look(2.052,5.924,2.241,3,3.267);
          look(-6.391,.231,-3.77,.07,5.263);
          look(5.991,-.528,3.57,-.632,4.965);
          look(-7.554,9.643,.1,0,6.035);
        }
      }else if(buttress){
        if(id==='home')throw Error('树根对照以目的地树表为准');
        const trees=P.DEST.trees(id).slice();
        const ref=id==='forest'?[30.31,42.53]:[24,42];
        const score=q=>Math.hypot(q[0]-ref[0],q[1]-ref[1]);
        trees.sort((a,b)=>score(a)-score(b));
        const wl=P.DEST.B[id].wl??-1e5;
        let views=0;
        for(const [x,y,sp] of trees){
          const base=P.DEST.bed(id,x,y);
          if(base<wl+.06||sp==='cactus')continue;
          let found=0;
          for(const [r,step] of [[2.17,0],[3.64,1.61],[2.71,3.015]]){
            if(buttress!=='around'&&views>1&&found>0)break;
            const az=Math.atan2(y-43.5,x-24)+step;
            for(let i=0;i<16;i++){
              const yaw=az+.361*Math.ceil(i/2)*(i%2?1:-1);
              const u=x-Math.cos(yaw)*r,v=y-Math.sin(yaw)*r,ground=P.DEST.walkZ(id,u,v);
              const z=D.surf(u,v,ground+.617)?.z;
              if(!Number.isFinite(z)||z<wl+.051||Math.abs(ground-z)>.526||Math.abs(z-base)>2.151||
                 !P.DEST.inside(u,v,.53,id)||D.bodyHits(u,v,z+.112,7.73))continue;
              positions.push([u,v,z,yaw,Math.atan2(base+.619-z-5.42,(r-.442)*2.83/1.155)]);
              found++;break;
            }
          }
          if(found)views++;
          if(views===6)break;
        }
        if(positions.length<4)throw Error('没有可见林下取样点 '+id);
      }else if(copse){
        if(id!=='forest')throw Error('林窑机位仅限森林');
        positions=[
          [17.52,38.43,1,-2.4777,-0.414],
          [17.52,38.43,1,-2.4777,-1.108],
          [17.52,38.43,1,0.3763,-0.707],
          [17.52,38.43,1,-1.1537,-0.707],
          [17.52,38.43,1,1.7503,-0.707],
          [19.85,38.27,1,-0.744,-0.726],
          [21.4,40.56,0.75,-2.398,-0.492],
          [16.4,39,1,-2.794,-0.42],
          [14.4,38.87,2.5,-2.882,-0.553],
          [13.4,38,3,-1.924,-0.52],
          [12.5,39.2,3.75,-2.367,-0.452],
          [17.09,35.6,1.5,2.441,-0.379],
          [17.09,35.6,1.5,-1.822,-0.647],
          [15.8,29.95,2.2,0.64,-0.288],
          [24,43.5,0.75,-1.5258,-0.862],
          [12,32,5.25,2.007,-0.613]
        ];
      }else if(street||crops){
        if(id!==(street?'metro':'farm'))throw Error('复拍位置与场景不符 '+id);
        positions=street?[
          [24,43.5,16.25,-1.571,-0.28],
          [24,45.75,16.25,-1.571,-0.28],
          [23.93,43.57,16.25,-1.6664,-0.28],
          [22.385,42.185,15.901,-2.72368,-0.28],
          [19.295,40.04,14.423,-2.3964,-0.28],
          [24,45.25,16.25,-1.571,-0.28],
          [24,44.5,16.25,-1.571,-0.28],
          [24,45.386,16.25,1.5,-0.25],
          [17,37.12,12.219,-2.015,-0.28],
          [17,37.12,12.219,-2.325,-0.28],
          [17,37.12,12.219,-1.727,-0.28],
          [15.099,34.737,11.25,-2.479,-0.28],
          [15.099,34.737,11.25,-2.789,-0.28],
          [15.099,34.737,11.25,-2.191,-0.28],
          [14.779,33.308,11.25,-0.487,-0.28],
          [14.779,33.308,11.25,-0.797,-0.28],
          [14.779,33.308,11.25,-0.199,-0.28],
          [16.64,32.391,9.144,-0.43,-0.28]
        ]:[
          [14.69,36.867,0.75,-1.96,-0.454],
          [16.426,35.746,0.75,-2.207,-0.638],
          [11.943,38.38,0.75,-1.63,-0.327],
          [17.862,34.328,0.75,-0.518,-0.72],
          [16.62,34.07,0.75,2.968,-0.42],
          [14.758,34.486,0.75,-1.963,-0.622],
          [19.305,37.329,0.75,-2.733,-0.364],
          [24.333,35.621,0.75,-2.895,-0.213],
          [11.857,31.65,0.75,-1.655,-0.582],
          [17.495,32.934,0.75,-1.22,-0.45],
          [19.05,38.347,0.75,-2.846,-0.384],
          [16.52,39.446,0.75,-1.804,-0.608],
          [13.67,36.417,0.75,0.423,-0.571],
          [16.29,34.113,0.75,2.986,-0.402],
          [13.7,36.091,0.75,-1.829,-0.386],
          [17.776,32.399,0.75,-1.795,-0.238],
          [30.914,40.804,0.75,-1.879,-0.416],
          [31.796,35.63,0.75,2.089,-0.573],
          [26.081,39.621,0.75,-0.223,-0.19]
        ];
      }else if(crossroads){
        // 取自实走日志。玩家会低头看路肩，抬头看花窗，再转身看檐下和炉边。
        const views={
          forest:[
            [20.252,40.555,1,-2.476,0],[18.982,39.557,1,-2.476,0],[17.712,38.56,1,-2.476,-.12],
            [16.592,37.592,1,-2.356,0],[15.989,36.423,1,-1.688,0],[15.957,34.808,1.5,-1.591,0],
            [15.925,33.194,2.5,-1.591,0],[15.893,31.579,2,-1.591,0],
            [15.861,29.964,1,-1.591,0],[15.829,28.35,.75,-1.591,0],[15.8,26.87,1,-1.591,0],
            [15.995,36.269,1,-2.089,0],[15.989,36.423,1,-2.314,-.517],[15.957,34.808,1.5,-2.58,-.364],
            [15.925,33.194,2.5,2.959,-.188],[15.893,31.579,2,-2.366,-.174],[15.861,29.964,1,-2.577,-.415],
            [15.893,31.579,2,-1.616,.482],[15.829,28.35,.75,-2.825,-.494],
            [15.8,26.87,1,-2.533,.221],[15.8,26.87,1,-2.049,-.134],[15.8,26.87,1,-.59,-.299],
            [15.829,28.35,.75,.364,-.493],[15.861,29.964,1,1.543,0],
          ],
          snow:[],
        };
        if(id==='snow'){
          const lane=P.DEST.roads('snow');
          for(let i=1;i<lane.length;i++){
            const [u,v]=lane[i-1],[x,y]=lane[i],yaw=Math.atan2(y-v,x-u);
            for(const t of [.036,.576]){
              const a=u*(1-t)+x*t,b=v*(1-t)+y*t;
              const g=P.DEST.walkZ(id,a,b),z=D.surf(a,b,g+.732)?.z;
              if(!Number.isFinite(z)||D.bodyHits(a,b,z+.081,6.86))throw Error('冰原雪路已堵住 '+a+','+b);
              views.snow.push([a,b,z,yaw+(t>.5?-.25:.114),t>.5?-.88:-.37],[a,b,z,yaw+Math.PI,.012]);
            }
          }
        }
        if(!views[id]?.length)throw Error('没有设置入口实走 '+id);
        positions=views[id];
      }else if(footLight){
        const id0=P.DEST.lamps(id);
        if(id==='desert')positions.push([17.431081022309815,40.324512705220215,2.5,-.9813338876311021,-.6518732561123363]);
        for(const [i,[x,y]] of id0.entries()){
          const top=P.DEST.surfZ(id,x,y);
          for(const side of [0,1,-1]){
            let valid=false;
            for(let j=0;j<22;j++){
              const yaw=i*1.793+.317+side*2.094+Math.ceil(j/2)*(j%2?1:-1)*.121;
              const r=side?2.841:3.246;
              const u=x-r*Math.cos(yaw),v=y-r*Math.sin(yaw);
              const ground=P.DEST.walkZ(id,u,v),z=D.surf(u,v,ground+.671)?.z;
              if(!Number.isFinite(z)||!P.DEST.inside(u,v,.586,id)||Math.abs(top-z)>2.88||D.bodyHits(u,v,z+.081,6.91))continue;
              const tilt=Math.atan2(top+.686-z-5.131,2.45*(r-.385));
              positions.push([u,v,z,yaw,tilt]);
              valid=true;break;
            }
            if(!valid)throw Error(id+' 灯座没有可落地的近摄点 '+i+' '+side);
          }
        }
      }else if(lights){
        for(const [i,[x,y]] of P.DEST.lamps(id).entries()){
          const top=P.DEST.walkZ(id,x,y),start=Math.atan2(y-40,x-24);
          for(const r of i===0?[1.629,2.446,id==='brook'?3.861:4.817]:[2.914]){
            let clear=false;
            for(let j=0;j<32;j++){
              const yaw=start+Math.PI*.133*Math.ceil(j/2)*(j%2?1:-1);
              const u=x-r*Math.cos(yaw),v=y-r*Math.sin(yaw);
              const walk=P.DEST.walkZ(id,u,v),z=D.surf(u,v,walk+.84).z;
              if(!Number.isFinite(z)||!P.DEST.inside(u,v,.546,id)||D.bodyHits(u,v,z+.16,7.736)||Math.abs(z-top)>(id==='brook'?2.26:.71))continue;
              if(D.bodyHits(u+.467*Math.cos(yaw),v+.467*Math.sin(yaw),z+5.396,.288))continue;
              const target=r<2?4.36:r<3?3.729:2.712;
              const tilt=Math.atan2(top+target-z-5.385,(r-.457)*2.83/1.155);
              positions.push([u,v,z,yaw,tilt]);clear=true;break;
            }
            if(!clear)throw Error(id+' 未找到镜位 '+[i,x,y,r]);
          }
        }
      }else if(sward){
        const watch=(a,b)=>{
          for(const p of [a,b])positions.push([f.q.u,f.q.v,f.q.z,f.yaw,p,f.q.lv]);
        };
        watch(-.187,-.862);
        if(id==='home'){
          for(const offset of [1.6,3.1,4.8])positions.push([f.q.u,f.q.v,f.q.z,f.yaw+offset,-.421,f.q.lv]);
        }else{
          const path=P.DEST.roads(id),[u,v]=path[Math.floor(path.length*.58)]||[24,38];
          D.go(u,v,1);for(let j=0;j<1050&&f.auto;j++)D.tick(1/30);
          if(f.auto||Math.hypot(f.q.u-u,f.q.v-v)>.58)throw Error('草径未到 '+id+' '+JSON.stringify(f.q));
          watch(-.414,-1.108);
          for(const offset of [1.324,2.854,4.228])positions.push([f.q.u,f.q.v,f.q.z,f.yaw+offset,-.707]);
        }
        if(id==='lake')positions.push(
          [22.5,-1,1.75,1.403,-.556],[24.6,-.311,1.75,2.92,-.754],
          [29.834,1.917,2.75,-2.763,.037],[29.834,1.917,2.75,-2.763,-.851],
          // 旧点已经位于湖心深槽，不能拿一次入水过程验岸边地皮。
          [20,2.13,1.75,-1.27,-.328],[27.5,29.296,1,-1.571,-.854]);
        if(id==='brook')positions.push([45.0925,33.353,7.75,3.508,-.455]);
      }else if(access){
        const berth=P.TIDEWAY.stop(id)?.berth;
        if(!berth)throw Error('缺站 '+id);
        const {u,v,out}=berth;
        const watch=step=>{
          const {u:x,v:y,z}=f.q;
          route.push({step,x,y,z,d:Math.hypot(u-x,v-y),swim:!!f.swim,air:!!f.air});
        };
        watch(0);
        D.go(u,v,1);
        for(let i=1;i<2160&&f.auto;i++){D.tick(1/30);watch(i);}
        const end=route.at(-1);
        if(end.d>.59||f.auto||end.swim||end.air)throw Error('车站未抵达 '+id+' '+JSON.stringify(end));
        const points=[13,8,5.3,3.4,1.8,.66];
        for(const distance of points){
          const {x,y,z}=route.find(q=>q.d<distance)||end;
          const yaw=Math.atan2(v-y,u-x);
          positions.push([x,y,z,distance<2?out:yaw,distance>6?.037:-.217]);
        }
        const {x,y,z}=end;
        for(const offset of [Math.PI,Math.PI-.751,Math.PI+.761])positions.push([x,y,z,out+offset,-.451]);
      }else if(crowns){
        if(id==='lake')positions=[[20,8.65,1.65,-1.27,0.091],[20,8.65,1.65,-1.27,0.091],[22,-1,1.75,-1.518,0.24],[19,9.1,1.65,-1.36,0.519],[18.8,10.11,1.7,-1.1,-0.083],[20.7,6.1,1.7,-1.931,0.29],[22.4,6.54,1.9,-2.48,0.529],[21,5.2,1.4,-2.1,0.018],[34.2,32.8,1.4,-1.306,0.084],[34.4,34.2,1.4,-0.439,0.67],[29.43,39.05,1.5,-0.742,0.029],[28.7,33.9,1.5,-0.987,0.121],[27.29,36.5,1.6,-1.433,-0.173],[19,32,1.4,-1.64,-0.134],[24,43.5,1.5,-1.837,-0.144],[24,43.5,1.25,-1.09,-0.419],[33,30,1.6,-1.47,0.394],[33.64,27.9,1.6,-1.595,0.033]];
        else{
          // 其他地貌的第一棵可见乔木，从实走道路上转向它并分别看根部与冠层。
          const path=P.DEST.roads(id),woods=P.DEST.trees(id),seen=new Set();
          positions.push([f.q.u,f.q.v,f.q.z,f.yaw,-.314]);
          for(const j of [1,Math.floor(path.length*.57),path.length-1]){
            const [u,v]=path[j];
            D.go(u,v,1);
            for(let i=0;i<1150&&f.auto;i++)D.tick(1/30);
            if(Math.hypot(f.q.u-u,f.q.v-v)>.471||f.auto)throw Error(id+' 树下路点受阻 '+j+' '+JSON.stringify(f.q));
            const [x,y,kind]=woods.filter(w=>!seen.has(w)).sort((a,b)=>Math.hypot(a[0]-u,a[1]-v)-Math.hypot(b[0]-u,b[1]-v))[0]||[];
            if(!kind)continue;
            seen.add(woods.find(w=>w[0]===x&&w[1]===y));
            const yaw=Math.atan2(y-f.q.v,x-f.q.u),dist=Math.hypot(x-f.q.u,y-f.q.v);
            positions.push([f.q.u,f.q.v,f.q.z,yaw,.024],[f.q.u,f.q.v,f.q.z,yaw,Math.atan2(4.2,dist)]);
          }
        }
      }else if(planks){
        const path=P.DEST.roads(id);
        for(let i=1;i<path.length-1;i++){
          const [x,y]=path[i],toward=path[i+1];
          if(Math.hypot(x-f.q.u,y-f.q.v)>.05){
            D.go(x,y,1);
            for(let j=0;j<1150&&f.auto;j++){
              D.tick(1/30);
              if(f.swim||f.air||D.bodyHits(f.q.u,f.q.v,f.q.z+.097,7.68))throw Error(id+' 栈道受阻 '+i+' '+JSON.stringify(f.q));
            }
            if(f.auto||Math.hypot(x-f.q.u,y-f.q.v)>.28)throw Error(id+' 不可达 '+i+' '+JSON.stringify(f.q));
          }
          const yaw=Math.atan2(toward[1]-y,toward[0]-x);
          if(i===1)positions.push([f.q.u,f.q.v,f.q.z,yaw,-.419]);
          positions.push([f.q.u,f.q.v,f.q.z,yaw,i%2?-1.093:-.833]);
        }
      }else if(id==='sea'){
        positions.push([17.439,30.409,1.50,-1.976,-.955],[17.439,30.409,1.50,-1.856,-.6],[17.439,30.409,1.50,-1.323,-1.24]);
      }else{
        const [x,y]=P.DEST.roads(id).filter(([x,y])=>y<41&&y>21)[0]||[24,36];
        D.go(x,y,1);
        for(let j=0;j<900&&f.auto;j++)D.tick(1/30);
        for(const y of [f.yaw,f.yaw+2.094,f.yaw+4.188])positions.push([f.q.u,f.q.v,f.q.z,y,-.894]);
      }
      const stallNotes={};
      if(stallSides){
        const stall=P.CRAFTYARDS.district(id);
        if(!stall)throw Error(id+' 没有田间摊位');
        const aim=(x,y,q,h,tag)=>{
          const [u,v]=stall.uv(q,0);
          const options=[[0,0],[.217,.33],[-.36,.49],[.42,.26],[-.28,-.46],[.024,-.32],[.164,.738]];
          // 林窑在林下的短坡上。若离开站台后遇到树干，围绕原位找最近的同侧净空，保留实际偏移。
          for(const r of [.521,.894,1.196,1.593,2.116])for(let k=0;k<16;k++){
            const du=r*Math.cos(k*Math.PI/8),dv=r*Math.sin(k*Math.PI/8);
            if(x*(x+du)>=0&&y*(y+dv)>=0)options.push([du,dv]);
          }
          if(id==='forest'){
            for(let i=0;i<7;i++)for(let j=0;j<20;j++){
              const u=(x<0?-1:1)*(.448+.211*j),v=(y<0?-1:1)*(.441+.526*i);
              if(Math.hypot(u,v)>2.014&&Math.hypot(u-x,v-y)<4.241)options.push([u-x,v-y]);
            }
          }
          for(const [a,b]of options){
            const [U,V]=stall.uv(x+a,y+b);
            const z=P.DEST.walkZ(id,U,V);
            if(!Number.isFinite(z)||!P.DEST.inside(U,V,.546,id)||D.bodyHits(U,V,z+.103,7.736))continue;
            if(stall.ids.some(key=>{const t=stall.work[key];return Math.hypot(x+a-t.x,y+b-t.y)<1.573;}))continue;
            const yaw=Math.atan2(v-V,u-U),dist=Math.hypot(u-U,v-V);
            const pitch=Math.atan2(stall.z+h-z-5.716,dist*2.83/1.155);
            stallNotes[positions.length]={tag,offset:[x+a,y+b],aim:[u,v,stall.z+h]};
            positions.push([U,V,z,yaw,pitch]);return;
          }
          throw Error(id+' 找不到观察摊位一侧的落脚点 '+tag);
        };
        aim(0,4.193,0,4.331,'front');
        for(const side of [1,-1]){
          const tag=side>0?'first':'second';
          const duty=stall.work[stall.ids[side>0?0:1]];
          aim(side*1.022,2.168,duty?.x??-stall.work[stall.ids[0]].x,6.094,tag+'-face');
          aim(side*2.811,2.911,side*.524,3.881,tag+'-table');
          aim(side*3.675,.743,side*1.137,5.092,tag+'-shoulder');
          aim(side*2.684,-2.652,side*.806,4.436,tag+'-back');
        }
        // 工位不都在摊内原点。保留此前看向摊子正中的九个角度，再从工人真实的朝向取面对面的实站图。
        const b=stall.uv(0,1),dx=b[0]-stall.u,dy=b[1]-stall.v;
        for(const name of stall.ids){
          const w=stall.work[name],[u,v]=stall.uv(w.x,w.y),base=P.DEST.walkZ(id,u,v);
          let ready=false;
          outer:for(const shift of [0,.32,-.32,.64,-.64,.87,-.87,1.137,-1.137,1.37,-1.37])
            for(const distance of [2.147,2.591,1.846,3.05]){
              const a=w.yaw+shift,U=u+distance*Math.cos(a),V=v+distance*Math.sin(a);
              const z=P.DEST.walkZ(id,U,V);
              if(!Number.isFinite(z)||!P.DEST.inside(U,V,.546,id)||D.bodyHits(U,V,z+.103,7.736)||Math.abs(z-base)>.927)continue;
              const du=U-stall.u,dv=V-stall.v,x=du*dy-dv*dx,y=du*dx+dv*dy;
              if(stall.ids.some(key=>{const t=stall.work[key];return Math.hypot(x-t.x,y-t.y)<1.75;}))continue;
              const yaw=Math.atan2(v-V,u-U),pitch=Math.atan2(base+6.018-z-5.716,distance*2.83/1.155);
              if(D.bodyHits(U+.419*Math.cos(yaw),V+.419*Math.sin(yaw),z+5.486,.219))continue;
              stallNotes[positions.length]={tag:'greeting-'+name,offset:[x,y],aim:[u,v,base+6.018],shift,distance};
              positions.push([U,V,z,yaw,pitch]);ready=true;break outer;
            }
          if(!ready)throw Error(id+' 找不到同 '+name+' 正面招呼的落脚点');
        }
        if(id!=='forest'){
          // 立在进出路上看棚缘与商户，再从背面对照桌后、梁、藤与树的连接。
          aim(0,6.037,0,6.897,'entry');
          aim(2.13,-4.61,0,7.184,'wall');
          aim(-2.086,3.811,0,10.352,'eave');
        }
      }
      if(iceWalk){
        const stand=[15.553447563046241,42.17750497517761,1.25,4.675,-.574];
        if(D.bodyHits(stand[0],stand[1],stand[2]+.1,7.73))throw Error('冰架前实走起点被占');
        positions.length=0;
        for(let i=0;i<=24;i++)positions.push(stand);
      }
      window.cut=(p,l)=>{
        const [u,v,z,yaw,pitch,lv=1]=positions[p];
        if(l===0){
          if(iceWalk&&p){
            const key=p<=6||p>18?'l':'r';
            const x=f.q.u,y=f.q.v,previous=f.yaw;
            f.keys.add(key);
            for(let t=0;t<4;t++){
              const aim=Math.atan2(38.39-f.q.v,15.38-f.q.u);
              f.yaw+=.56*Math.atan2(Math.sin(aim-f.yaw),Math.cos(aim-f.yaw));
              f.pitch=-.578+.126*Math.sin(.237*(p+(t-3)*.25));
              D.tick(1/32);
            }
            f.keys.delete(key);
            const step=Math.hypot(f.q.u-x,f.q.v-y);
            if(step<.022||step>.966||Math.abs(f.yaw-previous)>.331)throw Error('横移卡住或瞬转 '+p+' '+JSON.stringify([x,y,f.q,step,previous,f.yaw]));
          }else{
          Object.assign(f.q,{u,v,z,lv});
          Object.assign(f,{yaw,pitch,air:false,swim:false,under:false,crouch:false,crouchT:false,vz:0,camZ:z,camD:rear?6:0,bankAim:null,
            _hero:null,_cam:null,_camT:null,waitPick:null,aim:null,waterPose:null,eyeH:null,shoulder:undefined});
          for(let i=0;i<8;i++)D.tick(1/30);
          }
          if((drift||sward||crossroads)&&(f.swim||f.air||f.under))throw Error(id+' 足下不是旱地 '+p+' '+JSON.stringify(f.q));
        }
        window.measureLayer=l;
        f.last=performance.now();ctx.clearRect(0,0,surface.width,surface.height);
        I.renderBack(ctx);I.renderFront(ctx);
        if(f._err||f._herr||gl.getError()||gl.isContextLost())throw Error(f._err||f._herr||'GL ERROR');
        const a=P.g3.canvas(),cam=D.camera();
        if((iceWalk||surveyHouse&&p>=16)&&D.bodyHits(cam.eye[0],cam.eye[1],cam.eye[2]-.067,.134))throw Error(id+' 冰架挡住眼睛 '+p);
        if(gatePan&&!motionBefore&&!cam.third)throw Error(id+' 门边转身突然切进双眼 '+p);
        const stall=stallNotes[p];
        if(stall){
          if(D.bodyHits(cam.eye[0],cam.eye[1],cam.eye[2]-.074,.148))throw Error(id+' 镜头进入实体 '+stall.tag);
          stall.people=P.TOWNLIFE.visible(id).map(q=>({id:q.id,u:q.u,v:q.v,z:q.z,yaw:q.yaw,working:q.working}));
        }
        const nearby=P.TIDEWAY.stop(id),bridgeReady=P.TIDE_TRACK.bridgeReady?.(nearby);
        const detail=nearby&&{bridgeReady,closeBridges:P.TIDE_TRACK.stats.closeBridges,nearCost:P.TIDE_TRACK.stats.nearCost};
        if((sward||access)&&nearby&&Math.hypot(f.q.u-nearby.berth.u,f.q.v-nearby.berth.v)<4.21&&!bridgeReady)
          throw Error(id+' 走到站桥仍无近景踏板');
        return {id,p,l,detail,weather:D.wfx(id),season:P.season(),stationReady:id==='lake'&&P.TIDE_TRACK.ready(P.TIDEWAY.stop('lake')),where:{...f.q},yaw:f.yaw,pitch:f.pitch,eye:cam.eye,swim:!!f.swim,air:!!f.air,arm:cam.third||0,stage:P.g3.worldStage(),width:a.width,height:a.height,
          instrumented:window.instrumented||0,route:access&&!p?route:undefined,stall,png:a.toDataURL('image/png').split(',')[1]};
      };
      return positions;
    };
    return gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER);
  },{crossroads,darkLamps,footLight,surveyHouse,iceWalk,drift,weather,planks,crowns,breeze,stallSides,access,sward,cel,rear,lights,street,crops,copse,buttress,nursery,gatePan,motionBefore});
  assert(!/software|swiftshader/i.test(driver));
  if(surveyHouse){
    const ink=await page.evaluate(()=>{
      const P=PP.STATION_CHART;
      const board=document.createElement('canvas');board.width=board.height=512;
      const c=board.getContext('2d');c.scale(2,2);
      P.paint(c,P.plan(PP.DEST));
      return board.toDataURL('image/png').split(',')[1];
    });
    fs.writeFileSync(path.join(out,'chart.png'),Buffer.from(ink,'base64'));
  }
  if(crowns){
    const atlas=await page.evaluate(()=>PP.CROWN_INK.paint().toDataURL('image/png').split(',')[1]);
    fs.writeFileSync(path.join(out,'crown-ink.png'),Buffer.from(atlas,'base64'));
  }
  for(const id of list.split(',')){
    const stations=await page.evaluate(x=>station(x),id);
    if(locate)assert(locate.every(j=>j<stations.length),'--locate 机位超出场景取景范围');
    for(let j=0;j<stations.length;j++){
      for(let l=0;l<((locate?locate.includes(j):!j&&probe)?mode.length:1);l++){
        const {png,...r}=await page.evaluate(([p,l])=>cut(p,l),[j,l]);
        if(crowns&&id==='lake'&&(j===0||j===3)||access&&!j)await page.waitForTimeout(1900);
        const file=id+'-'+j+'-'+mode[l];
        fs.writeFileSync(path.join(out,file+'.png'),Buffer.from(png,'base64'));
        records.push({...r,file});fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({driver,records},null,2));
        if(probe)assert(r.instrumented>=1);
        assert.equal(r.stage,'full');
        if(street)assert(r.arm>0&&!r.swim&&!r.air,'港镇肩后机位 '+j+' 异常');
        if(l===0)console.log(file,JSON.stringify([r.where,r.yaw,r.pitch,r.eye]));
      }
    }
  }
  return {driver,n:records.length};
}
runPlaytest(audit,{nativeGPU:true,viewport:stallSides&&compact?{width:496,height:391}:crowns||sward||access||street||crops||copse||buttress||nursery||gatePan?{width:715,height:455}:{width:928,height:754},setup}).catch(e=>{console.error(e);process.exitCode=1;});
