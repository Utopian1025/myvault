// 轻量离线试模。直接光栅化游戏当帧三角面，只用于看接边、比例和花色。最终颜色与照明以实机为准。
// node scripts/test-fauna-turns.cjs ../Desktopia-evidence/试模 [分组/物种,物种.花色] [idle|walk|sit|sleep] [时间] [宽度] [角度,...]
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {image}=require('./test-aqua-cards.cjs');
function models(transform=(name,src)=>src){
  const win={Math,console,performance,Set,Map,Date,Float32Array,Uint8Array,Uint16Array,Uint32Array};
  win.window=win;
  vm.createContext(win);
  for(const name of ['core','sprites','data','beasts','isle3d','atelier','../art/meshes/faunaAuricles','fishdex','aqua3d','pets3dm','pet','homePets']){
    if(name==='pet')win.PP.G={isle:true,W:1000,pets:[],ground:700};
    const src=fs.readFileSync(path.join(__dirname,'../renderer/js/'+name+'.js'),'utf8');
    vm.runInContext(transform(name,src).replace('PP.PET3DM = { put,','PP.PET3DM = { cache, tpl, poseOf, put,'),win,{filename:name+'.js'});
  }
  return win.PP;
}
const groups={
  herd:'cow,cow.jersey,cow.brown,yak,sheep,sheep.blackface,alpaca,pig',
  grass:'camel,camel.bactrian,zebra,antelope,antelope.tibet,deer,deer.buck',
  wild:'lion,lion.lioness,tiger,snowleopard,brownbear,polarbear,otter,capybara',
  den:'cat,dog,fox,arcticfox,fennec,rabbit,arctichare',
  small:'hamster,marmot,monkey,meerkat,hedgehog,porcupine,bat',
  birds:'duck,duck.mallard,parrot,chick,penguin,penguin.fluffy,seagull,albatross',
  water:'dragon,hippo,octopus,seal,shark,gardeneel,frog,turtle,crab'
};
function view(m,W,H,yaw,pitch){
  const p=m.p,n=m.n,c=m.c;
  const result=new Uint8ClampedArray(W*H*4),z=new Float32Array(W*H).fill(-1e8);
  const v=new Float32Array(p.length),shade=new Float32Array(p.length);
  const s=Math.sin(yaw),q=Math.cos(yaw),a=Math.sin(pitch),b=Math.cos(pitch);
  let l=Infinity,r=-Infinity,t=Infinity,u=-Infinity;
  for(let j=0;j<p.length;j+=3){
    const x=p[j],y=p[j+1],h=p[j+2]*1.155/2.83,forward=x*q-y*s;
    const X=y*q+x*s,Y=forward*a-h*b;
    v[j]=X;v[j+1]=Y;v[j+2]=forward*b+h*a;
    l=Math.min(l,X);r=Math.max(r,X);t=Math.min(t,Y);u=Math.max(u,Y);
    const nx=n[j],ny=n[j+1],nz=n[j+2];
    const d=nx*q-ny*s,side=ny*q+nx*s;
    const normal=d*b+nz*a;
    const sun=Math.max(0,(d*.32-side*.54+nz*.79)*(normal>0?1:-1));
    const rim=(1-Math.min(1,Math.abs(normal)))**3,ambient=.63+.149*nz+.304*sun+.07*rim;
    shade[j]=Math.min(1,c[j]*(ambient+.043*sun)+.076*rim+.006);
    shade[j+1]=Math.min(1,c[j+1]*ambient+.061*rim+.006);
    shade[j+2]=Math.min(1,c[j+2]*(ambient+.073-.108*sun)+.078*rim+.013);
  }
  const scale=.884*Math.min(W/(r-l),H/(u-t));
  for(let j=0;j<p.length;j+=3){v[j]=(v[j]-(r+l)*.5)*scale+W*.5;v[j+1]=(v[j+1]-(u+t)*.5)*scale+H*.5;}
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const i=(y*W+x)*4,b=y===H-1||x===W-1?130:226-28*y/H;
    result.set([b-18,b,b-1,255],i);
  }
  for(let j=0;j<v.length;j+=9){
    const x=v[j],y=v[j+1],bx=v[j+3]-x,by=v[j+4]-y,cx=v[j+6]-x,cy=v[j+7]-y;
    const det=bx*cy-by*cx;if(Math.abs(det)<1e-9)continue;
    const L=Math.ceil(x+Math.min(bx,cx,0)),R=Math.floor(x+Math.max(bx,cx,0));
    const T=Math.ceil(y+Math.min(by,cy,0)),B=Math.floor(y+Math.max(by,cy,0));
    for(let vv=T;vv<=B;vv++)for(let uu=L;uu<=R;uu++){
      const U=uu-x,V=vv-y,h=(U*cy-V*cx)/det,k=(V*bx-U*by)/det,g=1-k-h;
      if(g<0||k<0||h<0)continue;
      const at=vv*W+uu,d=v[j+2]*g+v[j+5]*h+v[j+8]*k;
      if(z[at]>d)continue;
      z[at]=d;
      for(let i=0;i<3;i++)result[at*4+i]=(shade[j+i]*g+shade[j+i+3]*h+shade[j+i+6]*k)*255;
    }
  }
  return result;
}
function sample(pp,key,anim='idle',time=.25){
  const [id,coat]=key.split('.');
  const p=pp.Pet.create(id,coat&&coat!=='shiny'?coat:pp.SPECIES[id].coats[0],id,{shiny:coat==='shiny'});
  p.d.lop=key.endsWith('.lop');p.t=time;p.anim=anim;p.blinking=0;
  return p;
}
function test(){
  const pp=models(),[out,sel='all',anim='idle',time=.25,w=320,angles='0,48,88',tilt=.13]=process.argv.slice(2);
  const sets=sel==='all'?Object.entries(groups):[[groups[sel]?sel:'select',groups[sel]||sel]];
  const X=+w,Y=Math.round(X*.658),turn=angles.split(',').map(a=>+a*Math.PI/180);
  const rows=[];
  fs.mkdirSync(out,{recursive:true});
  for(const [g,names] of sets){
    const keys=names.split(','),W=X*turn.length,H=Y*keys.length,buf=new Uint8ClampedArray(W*H*4);
    for(const [i,key] of keys.entries()){
      const p=sample(pp,key,anim,+time),m=new pp.g3.Mesh();
      pp.PET3DM.put(m,p,0,0,0,0,5);
      assert(m.p.length&&m.p.every(Number.isFinite),key);
      let low=Infinity,high=-Infinity,left=Infinity,right=-Infinity;
      for(let j=0;j<m.p.length;j+=3){left=Math.min(left,m.p[j]);right=Math.max(right,m.p[j]);low=Math.min(low,m.p[j+2]);high=Math.max(high,m.p[j+2]);}
      rows.push([key,m.p.length/9,...[left,right,low,high].map(n=>+n.toFixed(4))]);
      for(const [j,yaw] of turn.entries()){
        const tile=view(m,X,Y,yaw,+tilt);
        for(let y=0;y<Y;y++)buf.set(tile.subarray(y*X*4,(y+1)*X*4),((i*Y+y)*W+j*X)*4);
      }
    }
    image(path.join(out,g+'-'+anim+'.png'),W,H,buf);
  }
  console.log(JSON.stringify(rows));
}
module.exports={models,groups,view,sample};
if(require.main===module)test();
