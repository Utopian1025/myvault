// 野外手艺的几何。永久结构进地形工作线程和碰撞，运动部件与植株在当前场景才绘制。
// 拾取号覆盖整件器物，同一只手能碰到有形的部分。手册与地图都读 FIELDWORK 的坐标。
(function fieldwork3d(){
  'use strict';
  const PP=window.PP,F=PP.FIELDWORK,M=PP.g3.MAT;
  const {sin,cos,PI,sqrt,hypot,max,min}=Math,TAU=PI*2,Z=2.83/1.155;
  const bark='#655043',oak='#8d633f',ash='#b58d62',rope='#bb955c',linen='#e6d1a1',shade='#534039',
    jade='#536d64',stone='#8b8273',iron='#474650',bronze='#ad7352',moss='#72804c',sprout='#9aaa5d',
    clay='#a15d44',blue='#66888b',aqua='#82aaa6',foam='#c1d4bb',petals=['#b55853','#d4a04e','#6879a2','#cd7951','#809653','#98667e'];
  const ice=id=>id==='snow'||id==='antarctic';
  // 炉体支在地形上，壶、阀、壶盖和两只手共用台面标高。
  const stoveLift=2.68;
  // 弧管从缸底汲水，出水口按地面坐标固定。壶嘴则跟随掌心移动。
  const bronzeTap=[.041,.409,2.973],nurseryTap=[-.041,.278,3.067],tideTap=[.037,.116,2.643];
  // 同一只桶从架上移到手里，不在交接帧改变大小、方向或双耳的形状。
  const bucketSeat=Object.freeze({x:.008,y:.479,h:1.919,scale:1.065,release:.271});
  function intake(s){
    const [x,y,h]=s.kind==='basket'?nurseryTap:s.kind==='tide'?tideTap:bronzeTap,d=hypot(s.y-s.v,s.u-s.x)||1,c=(s.y-s.v)/d,b=(s.u-s.x)/d;
    return [s.u+c*x-b*y,s.v+b*x+c*y,PP.DEST.surfZ(s.id,s.u,s.v)+h];
  }
  const targets={stump:1.57,bed:.58,rain:2.53,pipe:2.11,jar:1.62,pool:.53,screen:1.94,basket:1.28,reed:1,
    bucket:1.49,tide:.87,salt:1.25,shell:1,branch:.67,fan:.68,grain:1.46,windmill:2.16,mill:1.31,cone:1.43,herb:1.92,
    stove:1.42+stoveLift,wind:2.03,flag:1.89,sun:1.78,moon:1.72,star:1.72};
  const height=site=>targets[site.kind]||1.38;
  const curve=x=>{x=max(0,min(1,x));return x*x*(3-2*x);};
  function turnAt(k,job,exact,a,i){
    const before=job?.a?.[i]??a,after=job?.after?.a?.[i]??a;
    // 在手先贴住器具之后带动它，拧到位时手才离开。账本只在触点更新一次。
    const phase=curve((exact-.214)/.482);
    const off=k==='flag'||k==='windmill'?1:0;
    const delta=(after-before+4)%4,step=delta>2?delta-4:delta;
    return before-off+step*phase;
  }
  // 以同一份汲水、倾倒进度驱动手里、贮水缸里和石洼里的水。
  // 海滩的 1 是拎起空桶，湖边的 1 是苇根，只有草原直接记录还能倒几次。
  const level=(id,load)=>id==='savanna'?load||0:load===2?2:0;
  function waterMotion(job,u){
    const id=job.id||job.site.id,k=job.site.kind,p=job.site.i;
    const before=level(id,job.load),after=level(id,job.after?.load??job.load);
    const fill=k==='jar'||k==='tide'||k==='basket'&&after===2;
    const pour=k==='pool'||k==='salt'||k==='reed'&&before===2;
    const take=k==='bucket'&&!job.load&&job.after?.load===1;
    // 先让壶嘴贴上水面，再升起。倒水时要等壶口倒向目标才减水。
    const moving=fill?after>before:pour&&after<before;
    const f=moving?curve(fill?(u-.318)/.321:(u-.372)/.349):0;
    const held=before+(after-before)*f;
    const lo=job.a?.[p]||0,hi=job.after?.a?.[p]??lo;
    return {fill,pour,take,moving,before,after,f,held,ground:lo+(hi-lo)*f};
  }
  // 小茶炊的盖绕后铰链翻起。手部、壶盖、茶阀和杯中剩余量共享进度与接触点。
  // 阀芯和弯管向炉台外探出，接茶时脚下仍有一掌空隙。位移共用于绘制、握点与茶流起点。
  const teaTap=[-.266,.957,1.467],teaValve=[.507,.679,1.767],teaLever=[.435,.992,1.196];
  function teaPoint(t){
    const w=1-t,A=w*w*w,B=3*w*w*t,C=3*w*t*t,D=t*t*t,[dx,dy,dz]=teaTap;
    return [-.106*A-.344*B+dx*(C+D),.363*A+.745*B+dy*(C+D),
      1.532*A+1.752*B+1.913*C+(dz+.047)*D];
  }
  const teaJoint=teaPoint(.4);
  function teaMotion(job,t){
    const brew=job?.load===3&&job.after?.done;
    const open=brew?curve((t-.174)/.197)*(1-curve((t-.625)/.194)):0;
    const turn=1.198*open,lift=sin(turn),tilt=cos(turn);
    const lid=(x,y,h)=>[x,-.349+(.349+y)*tilt-h*lift/Z,2.096+(.349+y)*Z*lift+h*tilt];
    const valve=job?.drinking?curve((t-.151)/.026)*(1-curve((t-.318)/.03)):0;
    // 同一支手柄分两道棘槽。开盖时挑起顶盖，煮好后自动换到出汤阀。
    const hand=[teaLever[0],teaLever[1],teaLever[2]-.185*open-.137*valve];
    // 先端到唇边再旋腕。出水时液量随阀门增加，贴唇后实际液面由杯沿下端截住。
    const sip=curve((t-.544)/.2)*(1-curve((t-.759)/.146));
    const pour=(.438*curve((t-.568)/.103)+.867*curve((t-.632)/.098))*(1-curve((t-.741)/.154));
    const fill=curve((t-.199)/.154)*(1-curve((t-.643)/.087));
    // 水嘴绕固定铜箍转入杯位，最后一滴落下再回到壶侧，给长喙主角的肘部留空。
    const swung=job?.drinking?curve((t-.021)/.116)*(1-curve((t-.357)/.138)):0;
    const angle=1.223*(1-swung),a=cos(angle),b=sin(angle),[x,y]=teaJoint;
    const swivel=(u,v,h)=>[x+a*(u-x)-b*(v-y),y+b*(u-x)+a*(v-y),h];
    return {brew,open,lid,hand,valve,fill,sip,pour,swivel,tap:swivel(...teaTap)};
  }
  const grinding=job=>job&&!job.a[2]&&job.after?.a[2];
  const millAngle=(job,x)=>grinding(job)?TAU*curve((x-.328)/.495):0;
  // 握柄高度相对当地器座。山脊、沙坡和海岬两侧有高差，机械的中心不随角色变高变低。
  // 旋柄在玩家一侧，传动盘在原地标。手和轴套都读同一个角度与行程。
  const mounts={
    jungle:[3.153,3.829,2.751],desert:[2.611,2.987,3.948],mountain:[0,1.046,2.553],
    antarctic:[0,2.693,4.528],academy:[3.598,3.531,3.425]
  };
  // 袋口到谷斗、谷斗到磨眼共用一条轨迹。第一段跟随手腕，第二段沿固定木槽
  // 滑下，槽底、粒心和磨眼开孔使用同一组尺寸，不臆造一条中途消失的谷流。
  function millRun(t,side=0,rise=0){
    return [-.409+.398*t+side*(.081-.045*t),.776-.761*t,mounts.mountain[2]+.108-.747*t+rise];
  }
  // 盘内壁由盘口收向釉底，水面也按这条型线与内壁交接。
  const panDepth=[[1.476,.224],[1.451,.221],[1.37,.203],[1.295,.181],[1.276,.154],[1.269,.084],[1.268,0]];
  // 粮粒入磨眼，粉从两扇之间的低口排出，沿斜槽落入右手边的布袋。
  const millBag=Object.freeze({x:.943,y:.153,foot:.168,mouth:.882});
  const millSpout=(q,w=0,h=0)=>{
    const r=.054-.016*q;
    return [.579+.286*q-.229*r*w,.064+.071*q+r*w,1.274-.211*q+.051*w*w*curve(q/.267)+h];
  };
  function fallingKernel(j,u){
    const age=u-.237-j*.00823;
    if(age<0||age>.281)return null;
    const q=max(0,(age-.091)/.19),drop=max(0,(q-.913)/.087);
    const width=.207*sin(j*2.498)+.115*sin(5*q+j*1.843);
    const path=millRun(q,width,.033-.177*drop*drop+.008*sin(q*PI*5));
    return {f:min(1,age/.091),q,path};
  }
  function control(site,job,u){
    const k=site.kind,stove=k==='stove',i=site.i;
    if(!site.crank&&!stove)return;
    const h=stove?teaLever[2]:mounts[site.id][i];
    const both=k==='windmill'||k==='flag'||k==='pipe';
    const dial=site.id==='academy',mill=k==='mill',tap=k==='rain';
    const before=job?.a[i],after=job?.after?.a?.[i]??before;
    const step=(job?.step||1)*(before===after?0:1);
    const tea=stove&&teaMotion(job,u),open=tea?.open||0;
    const effort=job?(stove?open:mill?millAngle(job,u):step*sin(PI*curve((u-.214)/.482))):0;
    const hinge=stove?.731:k==='screen'?.857:.672,lean=side=>side<0?0:stove?-.077:.344;
    const roll=stove?-.336*open:mill?effort:(k==='screen'?.53:.246)*effort;
    const y=stove?teaLever[1]:mill?1.013:.994;
    const x=stove?teaLever[0]:.276;
    const grip=side=>{
      if(side<0&&!both)return mill?[-.203,.904,h-.14]:[-x,y,h];
      if(stove)return tea.hand;
      if(mill)return [x,y-.041*sin(roll),h+.101*cos(roll)];
      if(dial||tap)return [x+.061*effort,y-.011*effort*effort,h];
      const R=y-hinge;
      return [x*side,y+R*(cos(roll)-1),h-R*Z*sin(roll)];
    };
    const vertical=side=>dial||tap||stove||side<0&&!both;
    const radius=side=>vertical(side)?.038:.04;
    return {h,x,y,hinge,both,dial,tap,mill,stove,effort,roll,grip,vertical,radius,lean};
  }
  // 拾取点在玩家近侧，落在可看见的柄、穗或果壳上。
  // 末列是锄尖或钩尖的落点。工具长度按这两个实际位置制作，角色尺寸不会改变它。
  const gathering={
    stump:[.224,.489,1.894],grain:[.232,.542,1.791],
    basket:[.256,.814,2.174],cone:[.216,.504,1.982],herb:[.248,.496,1.93],wind:[.24,.623,2.382],
    bed:[.241,.721,2.377,'fieldSpade',[.163,.219,.476]],
    // 岸边的木槽向左右分开。苗穴留在槽口近侧，刃尖压进软泥，不刮过硬木侧壁。
    reed:[.312,.613,2.192,'fieldSpade',[.183,.237,.205]],
    westReed:[.309,.533,2.09,'fieldSpade',[-.161,.381,.163]],
    branch:[.235,.693,2.235,'fieldHook',[.245,.493,1.128]],
    fan:[.235,.693,2.235,'fieldHook',[.227,.449,1.123]],
    shell:[.267,.683,2.278,'fieldHook',[.202,.527,1.051]],
    salt:[.224,.638,2.191,'fieldScoop',[-.493,.054,1.512]],
  };
  const gatheringAt=job=>{
    const k=job?.site?.kind;
    if(k==='basket'&&job.after?.load!==1||k==='reed'&&job.load===2||k==='salt'&&(job.load||!job.after?.care||!job.after?.form))return;
    return k==='reed'&&job.site.i===2?gathering.westReed:gathering[k];
  };
  // 种穴外缘、覆土和碎叶共享同一块地面。两处苗床分别缓存，只有本地绘制会生成。
  const beds=[];
  function seedbed(i){
    if(beds[i])return beds[i];
    const [X,Y,h]=gathering.bed[4],n=29;
    const border=Array.from({length:n},(_,j)=>{
      const a=TAU*j/n,c=cos(a),s=sin(a),w=sin(4*a+.811*i),d=cos(7*a+.4*i);
      const R=.599*(.963+.046*sin(a*5)+.043*cos(a*3));
      const U=R*c-X,V=R*s-Y,len=hypot(U,V);
      const width=min(.174+.033*w+.024*d,len*.707);
      const q=(r,z)=>[X+U*r/len,Y+V*r/len,z];
      const g=.707*(1+.035*d+.073*w);
      const inner=q(width*.585,h+.006+.006*d);
      const ridge=q(width,h+.124+.036*w+.032*d);
      const bank=q(width+(len-width)*(.393+.135*sin(9*a+i)),h+.057+.026*sin(4*a+i));
      const rim=q(len,h+.01+.025*sin(3*a));
      const edge=[g*c,g*s,.36+.012*d];
      const light=w>.16?'#926342':d>.3?'#8d6041':'#805339';
      return {a,inner,ridge,bank,rim,edge,light};
    });
    const at=(j,r)=>{
      const l=Math.floor(j),u=j-l,A=border[l%n],B=border[(l+1)%n];
      const left=r<.45?A.ridge:A.bank,right=r<.45?B.ridge:B.bank;
      const end=r<.45?A.bank:A.rim,far=r<.45?B.bank:B.rim;
      const t=r<.45?r/.45:(r-.45)/.55;
      return left.map((v,k)=>t>=u?v+t*(end[k]-v)+u*(far[k]-end[k]):v+u*(right[k]-v)+t*(far[k]-right[k]));
    };
    const mulch=Array.from({length:36},(_,j)=>{
      const f=j*1.748+.426*i,r=.413+.363*cos(j*2.483);
      const [x,y,z]=at(f,r),b=2.391*j+.917*sin(3.174*j);
      const curl=j%7===0,w=curl?.081:.028+.014*sin(j*.681);
      const c=j%4===0?'#a97643':j%3===1?'#967644':j%3===2?'#896440':'#665641';
      const tip=j%5===1?'#bd9257':j%5===3?'#bd9c61':'#a88646';
      return {x,y,z,w,dx:w*cos(b),dy:w*sin(b),curl,c,tip};
    });
    return beds[i]={border,at,mulch};
  }
  // 用场景绘制时同一套局部坐标系。握点跟着摇柄、指针和竹槽旋转。
  function grip(job,u,side=1){
    const s=job.site,{kind:k,i}=s,d=hypot(s.x-s.u,s.y-s.v)||1;
    const c=(s.y-s.v)/d,b=(s.u-s.x)/d;
    const p=(x,y,z)=>[c*x-b*y,b*x+c*y,z+(k==='stove'?stoveLift:0)];
    if(s.crank)return p(...control(s,job,u).grip(side));
    const hand=gatheringAt(job);
    if(hand&&side>0)return p(...hand);
    switch(k){
      case 'stove':{
        const tea=teaMotion(job,u);
        if(job.drinking)return p(...(side>0?tea.hand:tea.tap));
        return side>0?p(...control(s,job,u).grip(side)):p(0,0,2.037);
      }

      case 'jar':return p(0,.011,2.166);
      case 'salt':return p(0,0,1.402);
      case 'shell':return job.load?p(-.424,.392,.787):p(.156,.331,1.076);
      case 'tide':return p(0,0,.633);
      case 'basket':return p(0,0,1.459);
      default:return p(0,0,height(s));
    }
  }
// 松果的鳞片沿螺旋生长。筐里的松果和指间的那一枚使用同一个外形，色差来自鳞尖的磨损。
function pineCone(point,face,turn=0){
  const torus=(a,r,t)=>point(r*cos(a),r*sin(a),t);
  const width=t=>.167+.677*sqrt(Math.max(0,sin(PI*t/2.35)))*(1.133-.24*t);
  let base=point(0,0,0),tip=point(0,0,2.27);
  for(let j=0;j<8;j++){
    const a=j*PI/4,b=a+PI/4;
    const P=torus(a,.419,.452),Q=torus(b,.419,.452);
    const A=torus(a,.307,1.785),B=torus(b,.307,1.785);
    face(base,Q,P,'#614231');face(P,Q,B,'#623929');face(P,B,A,'#624332');face(A,B,tip,'#ad7046');
  }
  for(let j=0;j<31;j++){
    const t=.347+.0578*j,a=turn+2.39996*j,r=width(t)*(1+.054*sin(j*2.651));
    const root=torus(a,.31*r,t-.328),l=torus(a-.55,.929*r,t+.054);
    const fold=torus(a,1.217*r,t+.012),right=torus(a+.558,.923*r,t+.071);
    const edge=torus(a,1.173*r,t+.242),worn=j%5===1?'#d4a468':'#bc824f';
    face(root,fold,l,j%3?'#835239':'#875939');
    face(root,right,fold,j%2?'#a3663e':'#8d5737');
    face(l,fold,edge,worn);face(fold,right,edge,j%5?'#b37749':worn);
    face(l,edge,right,'#935933');
  }
}
  function draw(m,id,floor,o,state){
    if(!F.sites(id).length)return;
    const fixed=!state,t=o.t||0,wet=PP.DEST.B[id].wl;
    const eco=state?.habitat?F.ecology(id):null,settled=!!(state?.done||state?.wake);
    const imported=!!state?.imported,chosen=state?.form??0,phase=eco?.phase||0;
    const sun=eco?.sun??1,tide=eco?.tide??.5,rain=eco?.rain??0;
    const growth=settled?phase/3:0;
    for(const site of F.sites(id)){
      // 工位中心和双手以同一标高装配。地表三角网只负责柱脚、护坡、散落物和水底。
      // 半格处两种高度可差 0.13，若用插值地面装配整件器具，会使静件与握点错开。
      const {u,v,x,y,kind:k,i}=site,base=PP.DEST.surfZ(id,u,v)+(k==='stove'?stoveLift:0),div=hypot(y-v,x-u)||1;
      // 风向由当日天气决定。箭头和飘动的布角须能从站位上方转过，低处保留同步的小指针。
      const vaneLift=k==='windmill'?3.97:k==='flag'?mounts[id][i]+2.375:k==='wind'?6.694:0;
      const ca=(y-v)/div,sa=(u-x)/div;
      const p=(x,y,z)=>[u+ca*x-sa*y,v+sa*x+ca*y,base+z];
      const polar=(r,a,z)=>p(r*cos(a),r*sin(a),z);
      const seg=(a,b,r,col,r2=r,mat=M.flat,n=6)=>m.stem(a,b,r,r2,col,mat,n);
      const column=(x,y,h,H,r,R,col,mat=M.flat,n=12,cap=true)=>{
        const [a,b]=p(x,y,0);m.cyl(a,b,base+h,base+H,r,R,col,mat,n,cap);
      };
      const bead=(a,r,z,col,mat=M.flat,n=7)=>m.ball(...a,r,z,col,mat,4,n);
      const lathe=(a,b,rows,mat=M.flat,n=10)=>{
        for(let j=1;j<rows.length;j++){
          const [h,r]=rows[j-1],[H,R,col]=rows[j];
          column(a,b,h,H,r,R,col,mat,n,j===rows.length-1);
        }
      };
      const path=(fn,n,r,col,mat=M.flat,w=5)=>{
        let prev=fn(0);
        for(let j=1;j<=n;j++){const pt=fn(j/n);seg(prev,pt,r,col,r,mat,w);prev=pt}
      };
      // 截取一片真实薄叶的中脉、折面和尖端。景观树冠用的大叶团在掌心距离会糊成块。
      const leaf=(x,y,h,theta,size,c,up=.34,lobed=false)=>{
        const ca=cos(theta),sa=sin(theta);
        const cool=c===jade,dew=cool?'#779889':c===moss?'#89964c':'#afba69';
        const low=cool?'#36675d':c===moss?'#4a6941':'#627d49';
        const sample=(d,e=0)=>{
          const curve=sin(PI*d),t=d*(1-.23*up),bend=.058*curve;
          const span=curve>0?(lobed?.231:.184)*sqrt(curve)*(lobed?.87+.173*cos(PI*d*8):1):0;
          const w=bend+span*e;
          const z=up*d+.181*curve-.038*e*e*curve-.036*d*d+.041*e*curve*(.8-d);
          return p(x+size*(ca*t-sa*w),y+size*(sa*t+ca*w),h+size*Z*z);
        };
        const steps=lobed?12:5;
        let mid=sample(0),L=mid,R=mid;
        for(let j=1;j<=steps;j++){
          const f=j/steps,b=sample(f),l=sample(f,1),r=sample(f,-1);
          const hue=j<=steps*.35?low:j>steps*.73?dew:c;
          if(j!==steps){
            m.tri(mid,b,l,hue,M.leaf);
            m.tri(mid,r,b,j>steps*.79?dew:c,M.leaf);
          }
          if(j>1){
            m.tri(mid,l,L,hue,M.leaf);
            m.tri(mid,R,r,j<=steps*.32?low:c,M.leaf);
          }
          if(lobed){
            const needle=sample(f-.076,.046);
            needle[2]+=.009;
            m.tri(mid,b,needle,'#b3b574',M.leaf);
            if(j%2===0&&j<=10)for(const side of [-1,1]){
              const tip=sample(f+.069,.802*side);tip[2]+=.006;
              m.tri(mid,tip,needle,'#a7ae64',M.leaf);
            }
          }
          mid=b;L=l;R=r;
        }
      };
      const sa0=Math.atan2(sa,ca);
      // 内壁反向收口时保持法线连续。铜壶收口与陶缸同样保留内腔。
      function vessel(rows,n,metal=false){
        let last;
        for(let j=0;j<rows.length;j++){
          const [h,r,c]=rows[j],a=rows[max(0,j-1)],b=rows[min(j+1,rows.length-1)];
          const dr=b[1]-a[1],dh=(b[0]-a[0])/2.45,len=hypot(dr,dh)||1;
          const row=Array.from({length:n},(_,l)=>{
            const u=l*TAU/n,phase=u+sa0;
            const radius=r*(1+.008*sin(u*3+h*.612)+.0041*sin(u*7-h));
            const normal=!r?[0,0,j?1:-1]:[cos(phase)*dh/len,sin(phase)*dh/len,-dr/len];
            return [polar(radius,u,h+.011*sin(u*3)*r),normal,c];
          });
          if(last){
            const mat=metal||j>=16&&j<=23?M.metal:M.flat;
            const wall=([a,u,g],[b,v,i],[c,w,j])=>m.triN(a,b,c,u,v,w,g,i,j,mat);
            for(let l=0;l<n;l++){
              const q=(l+1)%n;
              if(rows[j-1][1])wall(last[l],last[q],row[l]);
              if(r)wall(last[q],row[q],row[l]);
            }
          }
          last=row;
        }
      }
      function herb(x,y,h,r,n=7){
        if(h>.086&&h<.45){
          const start=p(x,y,h);
          const soil=floor(start[0],start[1])-.046;
          if(soil<start[2])seg([start[0],start[1],soil],start,.019,jade,.014,M.leaf,5);
        }
        for(let j=0;j<n;j++){
          const a=j*2.4+i,sz=r*(.865+.182*sin(j*4.74));
          leaf(x,y,h-.021,a,sz,j%3?sprout:moss,.51+.36*cos(j*3.76));
        }
      }
      function flower(x,y,z,r,hue,n=5,mat=M.flat){
        const shade=hue===linen?'#d2b577':hue===petals[2]?'#59619a':hue===petals[4]?'#687b4d':'#b16154';
        for(let j=0;j<n;j++){
          const a=j*TAU/n+.4+.037*sin(j*1.962),s=r*(1+.073*sin(j*4.73));
          const pt=(dx,dy,H)=>p(x+s*(cos(a)*dx-sin(a)*dy),y+s*(sin(a)*dx+cos(a)*dy),z+s*H);
          const rise=.56+.164*cos(j*3.26);
          const root=pt(.037,0,.013),A=pt(.427,-.19,.232),B=pt(.791,-.333,.403);
          const C=pt(.994,-.227,rise),D=pt(1.069,.046,rise+.016),E=pt(.954,.264,rise+.033);
          const F=pt(.711,.326,.382),G=pt(.386,.199,.208),ctr=pt(.691,.007,.169);
          if(r>.106){
            // 折入花心的瓣根比最外沿深，叶脉从中脊分开。明暗随花瓣自然起伏。
            const edge=hue===petals[2]?'#acb8d6':hue===petals[1]?'#efd281':hue===petals[4]?'#c2c38b':hue===linen?'#f4dbb7':'#eeb395';
            const norm=(u,v)=>{
              const aa=a+sa0,dx=u*cos(aa)-v*sin(aa),dy=v*cos(aa)+u*sin(aa);
              const inv=1/sqrt(1+dx*dx+dy*dy);
              return [dx*inv,dy*inv,inv];
            };
            const f=norm(-.237,.406),g=norm(-.196,-.456),w=norm(-.337,.021),O=norm(.008,0);
            m.triN(root,A,ctr,O,f,w,shade,hue,hue,mat).triN(root,ctr,G,O,w,g,shade,hue,hue,mat);
            m.triN(A,B,ctr,f,f,w,hue,hue,hue,mat).triN(B,C,ctr,f,f,w,hue,edge,hue,mat);
            m.triN(C,D,ctr,f,O,w,edge,edge,hue,mat).triN(D,E,ctr,O,g,w,edge,edge,hue,mat);
            m.triN(E,F,ctr,g,g,w,edge,hue,hue,mat).triN(F,G,ctr,g,g,w,hue,hue,hue,mat);
            if(r>.161){
              m.tri(root,pt(.704,.016,.201),pt(.365,.046,.154),edge,mat);
              m.tri(pt(.354,-.024,.133),pt(.681,-.178,.397),pt(.479,-.048,.191),edge,mat);
            }
          }else{
            m.tri(root,A,ctr,shade,mat).tri(root,ctr,G,shade,mat);
            m.tri(A,B,ctr,hue,mat).tri(B,C,ctr,hue,mat).tri(C,D,ctr,hue,mat);
            m.tri(D,E,ctr,hue,mat).tri(E,F,ctr,hue,mat).tri(F,G,ctr,hue,mat);
          }
        }
        bead(p(x,y,z+.163*r),r*.228,r*.348,'#cd8a39',mat,7);
        if(r>.162)for(let j=0;j<6;j++){
          const a=j*2.4,u=x+.147*r*cos(a),v=y+.143*r*sin(a);
          const q=(d,t,h)=>p(u+r*d,v+r*t,z+h*r),top=q(0,0,.486);
          const A=q(-.051,0,.392),B=q(.049,.039,.386),C=q(.027,-.039,.387);
          m.tri(A,B,top,'#f1cb7e',mat).tri(B,C,top,'#ffe3a1',mat).tri(C,A,top,'#d39b58',mat);
        }
      }
      // 活珊瑚的分叉、白尖和新生虫体共用同一组末端，长大时不会悬空。
      function coralTip(j,fan,w){
        const a=2.397*j,d=fan?(j-5)*.152+.023*sin(j*3.814):(.533+.097*sin(a*1.23))*cos(a);
        const f=fan?.084*cos(a):.474*sin(a);
        const h=fan?2.072-1.655*d*d+.108*cos(j*1.8):1.401+.448*sin(3.2*a);
        return [d+(.054+.013*cos(j*2.746))*w,f+.043*sin(j+w),h+(.098+.026*cos(j))*w];
      }
      // 同一块碎石有过水磨圆的脊面与埋入泥里的暗底。轮廓围绕层理破裂，避免整圈
      // 重复的小球。小石子只保留偏心凸面和裙边，降低岸边小物的面数。
      function shale(q,a,r,w,h,dark,light,mat=M.rock,n=6,wet=false){
        const b=a+sa0,c=cos(b),s=sin(b),point=(x,y,z)=>[q[0]+c*x*r-s*y*w,q[1]+s*x*r+c*y*w,q[2]+z*h];
        const T=point(-.136,.061,1),up=[-.089*c,-.089*s,.996];
        const heavy=r>.145;
        const lower=[],upper=[];
        for(let j=0;j<n;j++){
          const t=j*TAU/n,f=.961+.142*sin(t*3+a*5.749)+.046*cos(t*5-a*2.847);
          const x=f*cos(t),y=f*sin(t),z=.137*sin(t*2+a);
          const A=point(x*(heavy?1:.913),y,z-.783);
          const B=point(x*(.859+.082*sin(a+t))-.063,y*.843+.032,z+.396+.157*cos(t));
          const u=cos(t+b),v=sin(t+b),g=cos(t*2+a);
          const L=[u,v,.108],H=[u*.834,v*.834,.551],color=g>-.463?light:dark;
          lower.push({p:A,n:L,c:dark});upper.push({p:B,n:H,c:color});
        }
        const facet=(a,b,c)=>m.triN(a.p,b.p,c.p,a.n,b.n,c.n,a.c,b.c,c.c,mat);
        const peak={p:T,n:up,c:light};
        for(let j=0;j<n;j++){
          const k=(j+1)%n,A=lower[j],B=lower[k],C=upper[k],D=upper[j];
          facet(A,B,C);facet(A,C,D);facet(D,C,peak);
          if(heavy&&wet&&j%4===1){
            const glint=(P,Q,R,t,f)=>P.map((v,i)=>v+(Q[i]-v)*t+(R[i]-v)*f+(i===2?.007:0));
            m.tri(glint(D.p,C.p,T,.12,.083),glint(D.p,C.p,T,.62,.099),glint(D.p,C.p,T,.33,.151),'#b6b291',M.metal);
          }
        }
      }
      // 以分枝三维切向为轴，沿途传递同一条纹的方位。干端的表层逐渐退成钙白，
      // 不在每个节尖再叠一个球；水下的触手从相同位置伸出。
      function rameal(joints,n,flowering=false){
        const unit=a=>{const r=hypot(...a)||1;return a.map(x=>x/r)};
        const line=(A,B)=>unit([B[0]-A[0],B[1]-A[1],(B[2]-A[2])/Z]);
        const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
        let side,old;
        for(let j=0;j<joints.length;j++){
          const [Q,r,hue]=joints[j],last=j===joints.length-1;
          const axis=line(joints[max(0,j-1)][0],joints[min(j+1,joints.length-1)][0]);
          if(!side)side=Math.abs(axis[2])<.85?[0,0,1]:[1,0,0];
          const seam=unit(cross(axis,side));
          side=unit(cross(seam,axis));
          const ring=[];
          for(let i=0;i<n;i++){
            const a=i*TAU/n;
            const N=side.map((s,k)=>s*cos(a)+seam[k]*sin(a));
            const rad=r*(1+.071*sin(3*a+j*.79));
            const H=Q.map((v,k)=>v+rad*N[k]*(k===2?Z:1));
            const normal=unit(N.map((s,k)=>s+axis[k]*(flowering&&last?.514:.123)));
            ring.push({p:H,n:normal});
          }
          if(j){
            const prev=joints[j-1][2];
            for(let i=0;i<n;i++){
              const h=(i+1)%n,A=old[i],B=old[h],C=ring[h],D=ring[i];
              m.triN(A.p,B.p,C.p,A.n,B.n,C.n,prev,prev,hue,M.flat)
                .triN(A.p,C.p,D.p,A.n,C.n,D.n,prev,hue,hue,M.flat);
            }
          }
          if(last&&flowering){
            const top=Q.map((v,k)=>v+axis[k]*r*.676*(k===2?Z:1));
            for(let i=0;i<n;i++){
              const A=ring[i],B=ring[(i+1)%n];
              m.triN(A.p,B.p,top,A.n,B.n,axis,hue,hue,'#f4d2a5',M.flat);
            }
          }
          old=ring;
        }
      }
      // 伞柄和细根沿同一条弧线长。菌环从上端反卷，落根的下缘埋入地面。
      function wildStipe(x,y,h,r,seed){
        const a=seed*2.387+.543,wobble=.05+.027*cos(seed*3.03);
        const root=p(x,y,0),g=floor(root[0],root[1])-base;
        const axis=f=>p(x+r*cos(a)*(.29*(f-1)+.251*sin(PI*f)),
          y+r*sin(a)*(.361*(f-1)-.209*sin(PI*f)),g+(h-g)*f);
        const row=[[0,.395,'#74695c'],[.104,.334,'#80786b'],[.284,.224,'#948477'],[.586,.156,'#ae9c86'],
          [.782,.143,'#c7b497'],[.856,.178,'#9e897f'],[1,.212,'#c6bbaa']];
        const points=row.map(([f,d,c])=>[axis(f),r*d,c]);
        const Q=axis(0);points.unshift([[Q[0],Q[1],Q[2]-.377],r*.498,'#615448']);
        rameal(points,seed?9:14);
        const top=axis(.844),n=seed?11:21;
        const ring=(i,s)=>{
          const b=TAU*i/n,d=r*(.154+.132*s+wobble*s*sin(5*b+a));
          return [top[0]+d*cos(b+sa0),top[1]+d*sin(b+sa0),
            top[2]-s*r*(.293+.116*cos(7*b+a)+.094*sin(3*b))];
        };
        for(let j=0;j<n;j++){
          const A=ring(j,0),B=ring(j+1,0),C=ring(j,1),D=ring(j+1,1);
          m.quad(A,B,D,C,j%3?'#c3ad94':'#d6c3ad',M.flat);
        }
        for(let j=0;j<(seed?3:7);j++){
          const ang=a+2.391*j;
          const q=axis(.094),u=q[0]+r*.793*cos(ang),v=q[1]+r*.769*sin(ang),z=floor(u,v)-.039;
          const mid=[q[0]+r*.456*cos(ang-.204),q[1]+r*.451*sin(ang-.204),.53*q[2]+.47*z];
          const tip=[u,v,z];
          seg(q,mid,r*.124,'#958a75',r*.067,M.moss,5);
          seg(mid,tip,r*.074,moss,r*.011,M.moss,4);
          if(!seed&&j%2)shale(tip,ang,.118,.066,.133,'#3b4942','#667559',M.moss,6);
        }
      }
      // 腐殖床的短柄小菇贴着木屑生长，伞盖的卷边比中央浅。
      function fungiCap(x,y,h,r,seed,shade){
        const n=8,rows=[0,.558,.913,1],crown=1.369+.145*cos(3.47*seed);
        const up=[0,0,1],center={q:p(x-.073*r,y+.017*r,h+crown*r),N:up,c:shade};
        const trunk=p(x,y,h-.297*r);
        const triangles=(a,b,c)=>m.triN(a.q,b.q,c.q,a.N,b.N,c.N,a.c,b.c,c.c,M.flat);
        const strip=rows.map((u,i)=>{
          if(!i)return Array(n).fill(center);
          const result=[];
          for(let j=0;j<n;j++){
            const a=TAU*j/n;
            const wave=.115*sin(5*a+.149*seed)-.079*cos(a)+.037*cos(7*a+seed);
            const d=u*r*(1+.033*sin(5*a+seed)+.029*sin(3*a+.4*seed));
            const height=h+r*(crown-(crown+.321)*u*u+wave*u);
            const Q=p(x+d*cos(a)-.073*r*(1-u),y+d*sin(a)+.017*r*(1-u),height);
            const b=a+sa0-.093*cos(5*a+seed)*u;
            const theta=.951*u+.413*Math.pow(u,7)-.066*wave;
            const N=[cos(b)*sin(theta),sin(b)*sin(theta),cos(theta)];
            const c=u>.92?'#cca581':shade;
            result.push({q:Q,N,c});
          }
          return result;
        });
        for(let j=0;j<n;j++){
          const k=(j+1)%n;
          for(let i=1;i<rows.length;i++){
            const A=strip[i-1][j],B=strip[i][j],C=strip[i][k],D=strip[i-1][k];
            triangles(A,B,C);
            if(i>1)triangles(A,C,D);
          }
          const A=strip[rows.length-1][j].q,B=strip[rows.length-1][k].q;
          m.tri(trunk,B,A,j%2?linen:foam,M.flat);
        }
      }
      function plate(r,h,col=stone){
        if(['bed','reed','fan','branch','shell','pool','tide'].includes(k)){
          // 受潮的土穴、潮间带礁盘不砌工整的柱脚。中心保留可接触的面，沿坡分层散开。
          const soil=k==='bed'||k==='reed',mat=soil?M.soil:M.rock;
          const main=k==='reed'?'#62624a':col;
          const under=soil?'#4f4739':k==='pool'?'#735845':'#826a55';
          const basin=k==='pool'||k==='tide';
          const root=p(0,0,basin?h-.047:h),n=19;
          const at=(j,t)=>{
            const a=TAU*j/n,ragged=.074*cos(a*3+i)+.096*sin(a*5+i*2)+.057*sin(a*9+i);
            const q=polar(r*(t===0?.749+.264*ragged:t===1?.976+.671*ragged:1.244+ragged),a,0);
            const g=floor(q[0],q[1]);
            q[2]=t===0?base+h+(basin?-.035:.032*sin(a*3)):t===1?base+h*.757+.091*ragged:min(g-.094,base-.101);
            return q;
          };
          let A=at(0,0),B=at(0,1),C=at(0,2);
          for(let j=1;j<=n;j++){
            const a=at(j,0),b=at(j,1),c=at(j,2);
            m.tri(root,A,a,main,mat).quad(A,B,b,a,j%4?main:under,mat).quad(B,C,c,b,under,mat);
            if(j%3!==1&&(k!=='bed'||j%2===1)){
              const colour=soil?j%2?'#847447':'#7a663d':j%3?'#a8977d':'#baa486';
              const size=.084+.047*sin(j*3.973);
              shale(B,1.417+TAU*j/n+.386*cos(j),size,.677*size,.073+.047*sin(j*2.734),under,colour,mat,5,basin);
            }
            A=a;B=b;C=c;
          }
          return;
        }
        column(0,0,-.83,h*.55,r*1.04,r,col,M.rock,7);
        column(0,0,h*.53,h,r*1.015,r*.96,col,M.rock,9);
        for(let j=0;j<6;j++){
          const a=j*2.4,pt=polar(r,a,.08),z=floor(pt[0],pt[1]);
          bead([pt[0],pt[1],z+.04],.107+.068*sin(a+1),.14,j%2?col:shade,M.rock,6);
        }
      }
      function braid(r,h,twist=0){
        for(let j=0;j<4;j++){
          const a=j*PI*.5+twist,b=polar(r,a-.46,h),c=polar(r,a+.46,h);
          seg(b,polar(r+.008,a,h-.13),.023,rope,.023,M.cloth,4);
          seg(polar(r+.008,a,h-.13),c,.023,rope,.023,M.cloth,4);
        }
      }
      function cone(X,Y,H,R,a,roll,start){
        const at=(x,y,z)=>{
          const q=x*cos(roll)+z*sin(roll),h=z*cos(roll)-x*sin(roll);
          return p(X+R*(q*cos(a)-y*sin(a)),Y+R*(q*sin(a)+y*cos(a)),H+Z*R*h);
        };
        pineCone(at,(u,v,w,c)=>m.tri(u,v,w,c,M.bark),start);
      }
      function pail(w,h,colour){
        // 旧育苗篓用劈开的板条围合。底板、内沿、分段铜箍和提梁都留厚度，口部
        // 略外撇，避免黑实心桶盖把鱼苗、根须和水面吞没。
        const rim=(a,r,z)=>polar(r+.005*sin(a*4.414),a,z);
        const staves=21;
        for(let j=0;j<staves;j++){
          const a=TAU*j/staves,b=TAU*(j+1)/staves;
          const rows=[[.021,.736,bark],[.184,.823,shade],[1.154,1,j%3?colour:'#9f7046'],
            [h+.046,1.014,j%4?oak:colour],[h+.091,.997,ash],[h+.078,.913,'#cda371'],
            [h-.102,.888,oak],[.403,.751,'#614630']];
          for(let i=1;i<rows.length;i++){
            const [z,r]=rows[i-1],[Z,R,c]=rows[i];
            m.quad(rim(a,r*w,z),rim(b,r*w,z),rim(b,R*w,Z),rim(a,R*w,Z),c,M.plank);
          }
          seg(rim(a,.831*w,.199),rim(a,1.022*w,h+.047),.0054,bark,.003,M.bark,4);
          if(j%2)seg(rim(a,1.012*w,1.226),rim(a,1.053*w,1.226),.014,bronze,.017,M.metal,5);
        }
        for(const [z,r] of [[.264,.863],[.349,.885],[1.194,1.041],[1.263,1.047]])
          column(0,0,z,z+.059,r*w,(r+.009)*w,z<1?rope:iron,z<1?M.cloth:M.metal,21,false);
        for(const s of [-1,1])seg(p(s*w,0,h-.322),p(s*w,0,h-.032),.051,bronze,.037,M.metal,8);
        const beam=a=>p(cos(a*PI)*w,0,h-.13+1.70*w*sin(a*PI));
        path(beam,22,.029,oak,M.plank,6);
        for(let j=0;j<7;j++)seg(beam(.421+.021*j),beam(.441+.021*j),.039,j%4?rope:ash,.04,M.cloth,5);
      }
      // 在水面上画出随时间推移的断续涟漪。源点与真正的水流落点相同，最后一段
      // 渐细收回水里，避免每圈闪一下。来自边石的短倒影只靠岸出现。
      function ripples(x,y,z,r,s,impact=false){
        const size=r*(.082+.787*s),thick=r*.027*sin(s*PI);
        if(thick<.00061)return;
        for(let i=0;i<3;i++){
          const theta=TAU*i/3+.342*sin(t*1.374+i),span=.628+.253*sin(i*7.463+t*.481)+(impact?.877:0);
          let A,B;
          for(let j=0;j<=8;j++){
            const f=j/8,a=theta+f*span,d=sin(PI*f),w=size*(1+.034*cos(4*a+.8*t));
            const point=(r,h)=>p(x+r*cos(a),y+r*sin(a),z+.007+h+.003*sin(t*2.041+a*3));
            const C=point(w,0),D=point(w+d*thick,.004);
            if(j)m.quad(A,B,D,C,i===1&&!impact?'#8daea3':impact?'#cad6bd':'#a7cabc',M.metal);
            A=C;B=D;
          }
        }
      }
      function tiedPost(x,y,H){
        column(x,y,-.75,H,.11,.081,oak,M.plank,7);
        for(const d of [.28,.365,H-.177,H-.09])column(x,y,d,d+.055,.113,.114,rope,M.cloth,7,false);
      }
      function pole(){
        plate(.42,.32);
        const lift=vaneLift;
        column(0,0,.26,3.99+lift,.132,.076,bark,M.bark,10);
        for(const z of [.57,.689,2.84,3.68+lift])column(0,0,z,z+.081,.147,.147,bronze,M.metal,8,false);
        lathe(0,0,[[3.871+lift,.103],[4.021+lift,.15,bronze],[4.366+lift,.015,linen]],M.metal,8);
        for(let n=0;n<3;n++){
          const a=n*TAU/3;
          seg(polar(.347,a,.26),p(0,0,1.21),.057,oak,.039,M.plank);
        }
        if(id==='antarctic'){
          // 寒风迎面结霜，背面露出旧铜。薄冰沿箍边渗下，保留成片和融断的间隙。
          for(let j=0;j<18;j++){
            const a=TAU*j/18+.109*cos(j*2.041),r=.263+.1*cos(j*2.234);
            const frost=j%2?'#ccdad3':'#a8babb';
            if(j%3===0)shale(polar(r,a,.321),a,.079,.059,.092,'#93a8b1',frost,M.snow);
            for(const H of [.64,2.882,3.727+lift]){
              if(cos(a+.927*H)+.761*sin(j*4.64+H)<-.361)continue;
              const R=H>2?.146:.149,low=H-.104-.162*(.5+.5*cos(1.474*j+H));
              const A=polar(R,a,H+.004),B=polar(R,a+.214,H+.022);
              const L=polar(R+.009,a+.077,H-.051),K=polar(R+.007,a+.143,H-.047);
              const tip=polar(R+.014,a+.112,low);
              m.quad(A,L,K,B,frost,M.flat)
                .tri(L,tip,K,'#a4c0c4',M.flat).tri(K,tip,B,'#8faeb5',M.metal);
            }
            const h=1.329+.617*cos(4.17*j);
            if(sin(a-1)>.173)seg(polar(.121,a,h),polar(.108,a+.038,h+.474),.0054,frost,.001,M.rock,4);
          }
        }
        // 沿峰顶和海岬的转向器增加能从上方读出的四向底盘。长刻痕在正向，
        // 双叶铜壳承托转轴，木制握柄另随指针移动。
        if(k==='wind'||k==='flag'||k==='windmill'){
          const cap=k==='windmill'?2.217:2.311,oro=k==='windmill'?ash:'#ccad75';
          lathe(0,0,[[cap-.447,.116],[cap-.196,.251,oak],[cap-.073,.403,bronze],[cap,.421,shade],[cap+.044,.378,'#535a5a']],M.metal,25);
          for(let j=0;j<16;j++){
            const a=j*TAU/16-sa0,R=.366;
            seg(polar(R,a,cap+.06),polar(j%4?.314:.219,a,cap+.061),.008,j%4?ash:oro,.012,M.metal,4);
            if(j%4===0)m.tri(polar(.316,a-.137,cap+.06),polar(.416,a,cap+.068),
              polar(.316,a+.137,cap+.061),j===12?clay:oro,M.metal);
          }
          path(f=>polar(.389,f*TAU,cap+.061),18,.017,bronze,M.metal,5);
          for(const s of [-1,1]){
            for(let j=0;j<2;j++){
              const q=j*.406;
              seg(p(.091*s,0,1.014+q),p(.14*s,0,1.348+q),.026,bronze,.012,M.metal,4);
            }
          }
        }
      }
      function shelf(z,w){
        // 三块木板坐在两根横枨上。板下也能见到榫肩、木栓和包住脚端的旧麻绳。
        for(const s of [-1,1]){
          const X=s*w*.77;
          for(const q of [-1,1]){
            const Y=q*.29;
            seg(p(X*1.11,Y*1.11,-.62),p(X,Y,z-.108),.074,oak,.052,M.plank,7);
            for(let n=0;n<3;n++){
              const at=d=>p(X+.003*s,Y+.003*q,z-.227-.047*n-.039*d);
              seg(at(0),at(1),.058,n===1?ash:rope,.058,M.cloth,7);
            }
            column(X,Y,z-.019,z+.01,.014,.014,bark,M.flat,7);
            column(X,Y,z+.009,z+.016,.012,.009,ash,M.flat,7);
          }
          seg(p(X,-.374,z-.162),p(X,.374,z-.162),.049,bark,.049,M.plank,6);
          seg(p(X,-.312,.451),p(X,.312,.449),.038,oak,.039,M.plank,5);
          for(const side of [-1,1]){
            const b=side*.374;
            m.tri(p(X-.044,b,z-.164),p(X+.041,b,z-.14),p(X,b+.002,z-.204),ash,M.plank);
          }
        }
        for(let j=-1;j<=1;j++){
          const a=j*.265,b=a-.124,c=a+.124;
          m.quad(p(-w,b,z),p(w,b,z),p(w,c,z),p(-w,c,z),j?'#ae825a':'#956940',M.plank);
          m.quad(p(-w,b,z-.112),p(-w,c,z-.112),p(w,c,z-.112),p(w,b,z-.112),bark,M.plank);
          for(const q of [-1,1]){
            const d=q<0?b:c;
            m.quad(p(-w,d,z),p(w,d,z),p(w,d,z-.112),p(-w,d,z-.112),bark,M.plank);
            m.quad(p(q*w,b,z),p(q*w,c,z),p(q*w,c,z-.112),p(q*w,b,z-.112),ash,M.plank);
            const cut=(v,h,l)=>p(q*(w-l),a+v,z+h);
            const len=.121+.067*sin(j*3.73+q);
            m.tri(cut(.075,.004,0),cut(.081,.004,0),cut(.072,.004,len),'#664734',M.flat);
            m.tri(cut(.074,.004,len*.34),cut(.096,.004,len*.74),cut(.081,.004,len*.21),'#82563a',M.flat);
          }
        }
        // 盐花随风积在板缝两侧，避开桶的落点。
        for(let j=0;j<32;j++){
          const a=2.399*j,d=(.266+.061*cos(j*3.014));
          const x=.53*(j%3-1)+.096*cos(a),y=j%4?.291+.048*sin(a):-.332+.026*sin(a);
          const r=.009+.004*cos(3*a),Y=y+(d-.266)*.119;
          const T=p(x,Y,z+.014+r);
          const A=p(x-r,Y+r*.441,z),B=p(x+r,Y+r*.521,z),C=p(x,Y-r,z);
          m.tri(A,C,T,'#b6b293',M.flat).tri(C,B,T,'#d6caac',M.flat).tri(B,A,T,'#f3dfbd',M.flat);
        }
      }
      // 接卤盘、盐母钵与晾盐碟分别拉坯。器壁、盘底和盐层共用同一套平面轮廓。
      function saltAt(side,x,y,z){
        if(side>0)return p(.53+.956*x,y*1.188+.014,z);
        if(side<0)return p(-.53+x,y,z);
        return p(x,y,z);
      }
      function saltProfile(j,a,h,R){
        const rim=curve((h-1.363)/.095);
        const spout=j===0?max(0,-sin(a+.327))**19*rim:0;
        const r=R*(1+rim*.013*sin(5*a+.818*j)+.117*spout);
        const z=h+rim*(.008*cos(a*4+.314*j)-.037*spout);
        return saltAt(j,r*cos(a),r*sin(a),z);
      }
      // 操作台用靠坡的高度，底座支在地面；摇柄绕轴输入，不向玩家临时伸长木杆。
      function faucet(pose,near){
        const {swivel,tap}=pose||{};
        const tubePoint=t=>fixed?teaPoint(t):swivel(...teaPoint(t));
        const brass='#b27d4d',lip='#cb9f63',dark='#594738';
        const n=fixed?6:near?9:5,edges=near?12:7;
        const pipe=t=>p(...tubePoint(t));
        const brassEdge=(a,b,c)=>m.triN(a[0],b[0],c[0],a[1],b[1],c[1],a[2],b[2],c[2],M.metal);
        let last;
        for(let j=0;j<=n;j++){
          const t=(fixed?.4*j/n:.4+.6*j/n),[x,y,z]=tubePoint(t),lo=tubePoint(t-.0002),hi=tubePoint(t+.0002);
          const ex=hi[0]-lo[0],ey=hi[1]-lo[1],ez=(hi[2]-lo[2])/Z;
          const q=hypot(ey,ez),len=hypot(ex,q),r=.028+.014*(1-t)+.004*t*t*t*t;
          const ring=[];
          for(let i=0;i<edges;i++){
            const s=sin(TAU*i/edges),c=cos(TAU*i/edges);
            const nx=-q/len*s,ny=c*ez/q+s*ex*ey/(q*len),nz=-c*ey/q+s*ex*ez/(q*len);
            const colour=i===5?'#c1905c':i===7?'#916445':i<2?'#a1734c':brass;
            ring.push([p(x+nx*r,y+ny*r,z+nz*r*Z),[ca*nx-sa*ny,sa*nx+ca*ny,nz],colour]);
          }
          if(last)for(let i=0;i<edges;i++){
            const n=(i+1)%edges;
            brassEdge(last[i],last[n],ring[n]);brassEdge(last[i],ring[n],ring[i]);
          }
          last=ring;
        }
        // 铜箍、氧化发黑的咬合口和一点留亮的磨痕。每个接头都贴着弯管的切线。
        const ferrule=(t,len,r,c)=>seg(pipe(t-len),pipe(t+len),r,c,r*.978,M.metal,10);
        for(const t of [fixed?.181:.694]){
          ferrule(t,.052,.047,'#65503b');
          ferrule(t,.039,.049,'#916044');
          ferrule(t-.028,.009,.053,'#c5995a');
          ferrule(t+.025,.008,.051,'#d3ad6b');
        }
        if(fixed){bead(pipe(.4),.053,.136,brass,M.metal,9);return;}
        const [dx,dy,dz]=tap;
        column(dx,dy,dz+.015,1.541,.039,.041,'#835339',M.metal,12);
        column(dx,dy,dz,dz+.028,.044,.046,lip,M.metal,12);
        column(dx,dy,dz-.005,dz+.006,.031,.031,dark,M.flat,10);
      }
      function drive(job,progress,near=true){
        const c=control(site,job,progress);
        if(!c)return;
        const {h,y,both,dial,mill,stove}=c,shadeWood=id==='jungle'?'#6a784c':dial?'#75493e':ice(id)?'#725044':k==='screen'?'#935c39':oak;
        const pin=dial?'#b48f5b':id==='jungle'?'#977447':k==='screen'?'#af6742':bronze;
        const gripWood=dial?'#9b5946':ice(id)?'#865a44':id==='jungle'?'#b6a366':'#ba8a5d';
        const wire=ice(id)?'#69696a':iron;
        const beam=(A,B,r,col=wire,mat=M.metal,n=6)=>seg(p(...A),p(...B),r,col,r,mat,n);
        // 世界中平面和高度的单位不同。横向圆木用等比截面，令指腹在顶面和侧面都落在实物上。
        function roller(a,b,y,z,r,tone,n=9,mat=M.plank){
          let A=p(a,y+r,z),B=p(b,y+r,z);
          for(let j=1;j<=n;j++){
            const v=y+r*cos(TAU*j/n),H=z+r*Z*sin(TAU*j/n);
            const C=p(a,v,H),D=p(b,v,H);
            m.quad(A,C,D,B,tone,mat);
            if(j>1&&j<n){
              m.tri(p(a,y+r,z),C,A,tone,mat);
              m.tri(p(b,y+r,z),B,D,tone,mat);
            }
            A=C;B=D;
          }
        }
        const xRail=stove?.577:.511,hinge=c.hinge;
        if(fixed){
          if(stove){
            // 壶侧杠杆用同轴铰链挑盖。接茶的铜阀和出水口保留自己的行程。
            beam([.12,-.349,2.089],[xRail,-.349,2.089],.021,bronze);
            for(const at of [-.349,hinge]){
              beam([xRail*.87,at*.685,.441],[xRail,at,1.597],.039,wire);
              beam([xRail,at,1.538],[xRail,at,at<0?2.093:h-.432],.026,pin);
              bead(p(xRail,at,at<0?2.089:1.594),.047,.103,pin,M.metal);
            }
            return;
          }
          const H=h-.491;
          for(const side of [-1,1]){
            const x=xRail*side;
            const foot=p(x,hinge,0),bottom=floor(foot[0],foot[1])-base;
            column(x,hinge,bottom-.27,H,.059,.046,shadeWood,M.plank,7);
            for(const a of [bottom+.091,H-.106])column(x,hinge,a-.045,a+.045,.069,.067,pin,M.metal,8);
            beam([x,hinge,H-.697],[x*.526,hinge,H],.028,shadeWood,M.plank);
            beam([x,hinge,H],[x*.713,k==='screen'?hinge:.08,.26],.027,shadeWood,M.plank);
          }
          // 圆木正面的短切削痕和包角朝向手边，远处由地形网格统一批绘。
          const brass=dial?'#d5ad71':ice(id)?'#bd9370':'#c79a65';
          const accent=dial?'#494e64':k==='screen'?'#954f36':ice(id)?'#ac5e45':id==='jungle'?'#506c59':'#744c39';
          const wood=(x,a,r=.0545)=>p(x,hinge+r*cos(a),H+Z*r*sin(a));
          roller(-.567,.567,hinge,H,.054,shadeWood,11);
          for(const side of [-1,1]){
            const collar=(x,w,r,tone,mat=M.metal)=>roller(x*side-w,x*side+w,hinge,H,r,tone,10,mat);
            collar(.511,.044,.066,accent,k==='screen'?M.cloth:M.plank);
            collar(.558,.016,.065,brass);
            collar(.461,.013,.066,pin);
            collar(.575,.009,.049,shadeWood,M.plank);
            if(id==='jungle'||k==='screen'){
              // 湿地竹节用麻绳压住，沙地的护布则用斜缀线。
              for(let j=0;j<3;j++){
                const a=.489+j*.019;
                if(id==='jungle')collar(a,.01,.072,j===1?bronze:rope,M.cloth);
                else seg(wood(side*(a-.019),2.159,.068),wood(side*(a+.013),.396,.092),.0064,rope,.004, M.cloth,4);
              }
            }else{
              for(const a of [.198,1.67])bead(wood(side*.511,a,.067),.014,.032,brass,M.metal,6);
            }
            for(let j=0;j<5;j++){
              const a=.076+j*.394+(side===1?.058:-.049);
              const x=.154+.061*(1+cos(1.337*j));
              const mid=wood(side*(.304+.044*sin(j)),a+.058);
              seg(wood(side*x,a),mid,.0029,j%2?bark:ash,.0041,M.plank,3);
              seg(mid,wood(side*(.412+.026*sin(j)),a-.02),.0041,j%2?bark:ash,.0019,M.plank,3);
            }
          }
          if(mill){
            // 三面斜壁把袋口送来的谷粒导入通槽。远侧壁悬在槽底上方留出窄口，
            // 铜压条在下缘收住，最后一截从磨眼正上方落下。
            const run=(t,q,lift=0)=>p(...millRun(t,q,lift)),end=.908,gate=.138;
            const lip=(t,a)=>p(-.409+t*.132,.776+a*.126,H+.735);
            const width=t=>.141-.079*t;
            for(const side of [-1,1]){
              const s=(t,h=0)=>run(t,side,h);
              m.quad(s(0),run(0,0),run(end,0),s(end),side>0?oak:bark,M.plank);
              m.quad(s(gate),s(end),s(end,width(end)),s(gate,width(gate)),shadeWood,M.plank);
              seg(s(gate,width(gate)),s(end,width(end)),.011,brass,.007,M.metal,6);
              seg(s(0,-.022),s(end,-.022),.014,bark,.012,M.plank,6);
              m.quad(lip(side,1),lip(side,-1),s(gate),s(0),side>0?oak:ash,M.plank);
              seg(lip(side,1),lip(side,-1),.012,brass,.012,M.metal,6);
              // 顺木纹磨亮的两条细痕贯穿进料口和斜槽。
              const q=side*.46;
              m.quad(run(.04,q,.003),run(.789,q+.071,.003),
                run(.814,q+.138,.003),run(.093,q+.078,.003),side>0?ash:oak,M.plank);
            }
            m.quad(lip(-1,1),run(0,-1),run(0,1),lip(1,1),bark,M.plank);
            m.quad(lip(-1,-1),lip(1,-1),run(gate,1,.108),run(gate,-1,.108),oak,M.plank);
            for(const q of [-1,1])seg(lip(-1,q),lip(1,q),.012,brass,.012,M.metal,6);
            seg(run(gate,1,.108),run(gate,-1,.108),.008,ash,.009,M.plank,4);
          }
          // 传动带从横梁下方回到地标中轴，避开竹槽、帘面和旗布的整个扫掠区。
          const axisZ=k==='screen'?.713:mill?1.019:dial?1.149:.933;
          column(0,hinge,Math.min(H,axisZ),Math.max(H,axisZ),.037,.041,wire,M.metal,7);
          for(const side of [-1,1]){
            beam([side*.074,hinge,axisZ],[side*.074,.095,axisZ],.016,side===1?pin:bark,M.cloth);
          }
          column(0,hinge,axisZ-.051,axisZ+.068,.089,.089,pin,M.metal,9);
          if(!dial&&!mill)column(0,0,axisZ-.047,axisZ+.076,.161,.151,pin,M.metal,9);
          if(!c.vertical(1)){
            // 输入轴包一圈深色皮垫，两端是收圆的黄铜销。轴心和握杆对齐。
            roller(-.083,.083,hinge,h,.064,wire,11,M.metal);
            for(const side of [-1,1]){
              const x=side*.078;
              roller(x-.013,x+.013,hinge,h,.068,brass,10,M.metal);
              bead(p(x*1.231,hinge,h),.035,.088,accent,M.metal,7);
            }
            column(0,hinge,H,h,.048,.041,wire,M.metal,7);
          }else{
            // 横栓上的刻槽和实物滑块同向。左侧是固定扶手。
            const q=x=>p(x,hinge,h-.344);
            seg(q(.169),q(.384),.018,wire,.018,M.metal,7);
            for(const x of [.215,.276,.337])seg(q(x),p(x,hinge+.025,h-.406),.007,brass,.007,M.metal,4);
          }
          // 前侧的小棘轮盖兼作没有遮挡的瞄准点。刻痕与右边的动柄共同给出行程。
          const cap=(a,r,lift=0)=>p(r*cos(a),hinge+.069+lift,H+Z*r*sin(a));
          for(let n=0;n<12;n++){
            const a=TAU*n/12,b=a+TAU/12;
            m.quad(cap(b,.144),cap(a,.144),cap(a,.123,.013),cap(b,.123,.013),pin,M.metal);
            m.tri(cap(b,.123,.013),cap(a,.123,.013),cap(a,0,.013),dial?'#4d5e67':shadeWood,M.flat);
            if(n%3===0)seg(cap(a,.101,.016),cap(a,.071,.016),.007,linen);
          }
          bead(cap(0,0,.019),.034,.084,pin,M.metal,6);
          return;
        }
        if(stove){
          const pose=teaMotion(job,progress);
          // 开盖与接茶的连杆均在右侧，出水口留在左侧，双手端杯时前方没有横突的阀杆。
          const [vx,vy,vz]=teaValve,selector=state?.done||job?.drinking;
          const pinZ=vz+.121-.123*pose.valve;
          column(vx,vy,vz-.051,pinZ,.019,.019,pin,M.metal,7);
          bead(p(vx,vy,pinZ),.043,.066,selector?jade:clay,M.metal);
          beam([vx,vy,pinZ],[xRail,hinge,1.59],.017,pin);
          const q=(t,h)=>pose.lid(xRail,-.349+t,h);
          const knot=q(-.074,.059);
          beam([xRail,-.349,2.089],knot,.022,pin);
          beam(knot,[xRail,hinge,1.59],.012,wire);
          beam([xRail,hinge,1.59],[xRail,.822,pose.hand[2]-.487*cos(c.lean(1))],.014,wire);
        }
        if(both){
          const [,d,z]=c.grip(1);
          beam([0,hinge,h],[0,d,z],.04,wire);
          roller(-.149,.149,d,z,.029,pin,7,M.metal);
          bead(p(0,d,z),.052,.121,pin,M.metal);
        }else if(!c.vertical(1)){
          const [x,d,z]=c.grip(1);
          if(mill){
            beam([0,hinge,h],[.087,y,h],.029,wire);
            beam([.087,y,h],[.087,d,z],.027,pin);
          }else beam([0,hinge,h],[.092,d,z],.031,pin);
          roller(.083,.168,d,z,.027,wire,7,M.metal);
        }
        for(const side of stove?[1]:[-1,1]){
          const [x,d,z]=c.grip(side),upright=c.vertical(side);
          if(upright){
            // 木柄略向人倾，远端收窄。手腕向下回收时不会蹭到垂直的杆脚。
            const sn=sin(c.lean(side)),cs=cos(c.lean(side)),w=c.radius(side);
            const edge=(a,v,r)=>p(x+cos(a)*r,d+v*sn/Z+sin(a)*r*cs,z+cs*v-Z*r*sn*sin(a));
            const end=-.487;
            const joint=[x,d+end*sn/Z,z+end*cs];
            if(stove){
              beam([xRail,.822,joint[2]],joint,.027,pin);
            }else{
              beam([x,hinge,h-.491],joint,.031,wire);
              if(side===1&&near){
                beam([x-.041,hinge,h-.506],[x+.041,hinge,h-.506],.045,pin);
                beam([x,hinge,h-.508],[x,hinge,h-.321],.017,pin);
                bead(p(x,hinge,h-.327),.026,.067,clay,M.plank,8);
              }
            }
            const profile=[[-.532,0],[-.513,.034,pin],[-.462,.036,pin],[-.392,.024,wire],
              [-.316,w,gripWood], [.294,w,gripWood],[.317,.041,pin],[.366,.036,pin],[.397,0,shadeWood]];
            const N=near?10:6;
            for(let j=0;j<N;j++){
              const a=TAU*j/N,b=TAU*(j+1)/N;
              let A=edge(a,...profile[0]),B=A;
              for(let n=1;n<profile.length;n++){
                const [e,r,col]=profile[n],C=edge(b,e,r),D=edge(a,e,r);
                const mat=col===gripWood||col===shadeWood?M.plank:M.metal;
                if(n===1)m.tri(A,C,D,col,mat);
                else if(!r)m.tri(A,B,C,col,mat);
                else m.quad(A,B,C,D,col,mat);
                A=D;B=C;
              }
            }
          }else{
            roller(x-.166,x+.166,d,z,.04,gripWood);
            for(const step of [-1,1]){
              const X=x+.163*step;
              roller(X-.014,X+.014,d,z,.047,pin,10,M.metal);
              if(near)roller(X-.005,X+.005,d,z,.0485,id==='jungle'?bark:rope,10,M.metal);
            }
          }
        }
      }
      // 工场以外是能踩到的土地。落屑、潮痕、孔隙和碎石各自采样足底高度，
      // 不能把整块图案悬在一个水平面上，也不能把站位边的杂物做成拦路高台。
      function footfall(){
        const terrain=(x,y,h=0)=>{
          const q=p(x,y,0);q[2]=floor(q[0],q[1])+h;return q;
        };
        let state=(u*49123+v*28351+i*7187)|0;
        const pick=()=>((state=Math.imul(state,1664525)+1013904223)>>>0)/4294967296;
        const trace=(x,y,a,len,w,curve,n,col,light=col,h=.038,mat=M.rock)=>{
          const c=cos(a),s=sin(a);
          let A,B,T;
          for(let j=0;j<=n;j++){
            const t=j/n,l=(t-.5)*len,k=sin(PI*t),b=k*curve,wd=(.123+.831*k)*w;
            const sample=(z,d)=>terrain(x+l*c-(b+z)*s,y+l*s+(b+z)*c,d);
            const L=sample(-wd,.009),R=sample(wd,.009),M=sample(.107*wd,h*(.26+.74*k));
            if(j){
              m.quad(A,L,M,T,col,mat);
              m.quad(T,M,R,B,light,mat);
            }
            A=L;B=R;T=M;
          }
        };
        // 断面的斜度与宽窄由切削方向决定。背坡下沉，不露空底。
        const flake=(x,y,a,r,w,h,dark,bright,material=M.rock)=>{
          const c=cos(a),s=sin(a),P=(l,b,k)=>terrain(x+r*l*c-w*b*s,y+r*l*s+w*b*c,k*h);
          const A=P(-1,.092,-.15),B=P(-.478,-.818,.112),C=P(.904,-.356,.034);
          const D=P(.661,.789,.144),E=P(-.132,.95,-.091),T=P(-.112,.019,1);
          m.tri(A,B,T,dark,material).tri(B,C,T,bright,material).tri(C,D,T,dark,material)
            .tri(D,E,T,bright,material).tri(E,A,T,dark,material);
        };
        const scatter=(n,emit,lower=.613,span=.924)=>{
          const start=pick()*TAU;
          for(let j=0;j<n;j++){
            const a=start+2.397*j+.349*pick(),r=lower+span*pick()*pick(),x=cos(a)*r,y=sin(a)*r;
            if(y>.664&&Math.abs(x)<.471||y<-.761&&r>1.415)continue;
            const q=terrain(x,y);
            if(Math.abs(q[2]-base+(k==='stove'?stoveLift:0))>1.499)continue;
            emit(x,y,a,.417+.661*pick(),j);
          }
        };
        const twig=(x,y,a,w,h,c,b)=>{
          const P=terrain(x,y,-.024),Q=terrain(x+.09*w*cos(a),y+.09*w*sin(a),h*w);
          seg(P,Q,.022*w,c,.016*w,M.bark,5);
          seg(Q,[Q[0],Q[1],Q[2]+.039*w],.017*w,b,.013*w,M.plank,5);
        };
        switch(id){
          case 'forest':
            scatter(24,(x,y,a,r,j)=>{
              if(j%4===1){
                trace(x,y,a,.387*r,.019*r,.012,3,'#685142','#7b5c3a',.072,M.bark);
                trace(x+.058*cos(a),y+.058*sin(a),a+.797,.115*r,.011,.012,2,'#916a4a',oak,.04,M.bark);
              }else if(j%4===0){
                flake(x,y,a,.162*r,.096*r,.063*r,'#77502f','#b06a43',M.leaf);
                trace(x,y,a,.287*r,.009,.002,2,'#c79558','#c79558',.069*r,M.leaf);
              }else flake(x,y,a+.486,.126*r,.043*r,.064*r,'#684732',k==='stump'?'#d2a771':'#bb8746',M.bark);
            },k==='stump'?.57:.689);
            break;
          case 'jungle':{
            // 雨水从竹筒后方溢到泥坡。苔尖贴着水痕，孔洞边有半掩的老竹节。
            const side=i===2?1:-1;
            for(let j=0;j<3;j++)trace(side*(.831+j*.126),-.299,.619-1.29*side,1.074+j*.102,.049-j*.009,.091,7,
              '#384f40',j?'#526950':'#617f6c',.042);
            scatter(21,(x,y,a,r,j)=>{
              if(j%5===0)twig(x,y,a,r,.392,'#6c7848','#bdab6d');
              else flake(x,y,a,.143*r,.089*r,.161*r,j%3?'#455e3d':'#495351',j%3?'#738148':'#79917c',M.leaf);
            },.741,.616);
            break;
          }
          case 'savanna':
            if(k==='pool'){
              // 偶蹄分两瓣。越近石洼间距越短，湿泥边缘留一道浅色凸痕。
              const sign=i===1?1:-1,a=sign>0?2.78: .328;
              for(let j=0;j<4;j++){
                const x=sign*(.974+.304*j+.057*j*j),y=.187-.134*j+.123*(j%2);
                for(const h of [-1,1])trace(x,y+h*.046,a+h*.17,.173,.038,.007*h,4,
                  '#684f3a','#8d6c48',.039);
              }
            }
            scatter(16,(x,y,a,r,j)=>{
              if(j%2===1)trace(x,y,a,.36*r,.021,.072*r,4,'#825637','#a57248',.031);
              else flake(x,y,a,.178*r,.073*r,.066*r,'#b58a51','#cc9c63');
            },.712,.808);
            break;
          case 'desert':
            for(let j=0;j<6;j++){
              const sign=j%2?-1:1;
              trace(sign*(1.032+.093*j),-.029*j,1.173+i*.439,1.543-.12*j,.048,
                (.157+.078*pick())*sign,7,'#bc8f5e','#d9ae72',.077);
            }
            scatter(13,(x,y,a,r,j)=>flake(x,y,a,.158*r,.104*r,.161*r,
              j%3?'#9d6d45':'#b67a4b',j%3?'#bc925c':'#d5a167'),.7,.763);
            break;
          case 'lake':
            scatter(22,(x,y,a,r,j)=>{
              if(j%3!==2)twig(x,y,a,r,.357+.263*pick(),j%4?'#8c8049':'#5f7240','#cabe88');
              else trace(x,y,a+.63,.681*r,.021,.017,4,'#80734a','#b3a36b',.061,M.leaf);
            },.737,.53);
            break;
          case 'beach':case 'sea':{
            const salt=k==='salt';
            for(let j=0;j<3;j++)trace((j===0?-1:1)*(.77+j*.153),.061-j*.193,
              1.527-.467*i,1.247-.13*j,.023,.142,7,salt?'#bbb59b':'#92816a',salt?linen:'#c1ab89',.044);
            scatter(28,(x,y,a,r,j)=>{
              if(j%5===3){
                // 贝壳脉线从铰口放射，留一半在湿沙中。
                const H=terrain(x,y,.013);
                for(let i=0;i<5;i++){
                  const d=a-.711+i*.346,s=r*(.143+.028*sin(PI*i/4));
                  const pt=b=>terrain(x+s*cos(b),y+s*sin(b),.017);
                  const top=terrain(x+.861*s*cos(d),y+.861*s*sin(d),.052*r);
                  m.tri(H,pt(d-.182),top,'#ddbb9a',M.flat).tri(H,top,pt(d+.182),'#b37b5b',M.flat);
                }
              }else flake(x,y,a,.097*r,.059*r,.059*r,j%2?'#c9b597':'#93785d',salt?'#f4eac9':'#dec6a1');
            },.621,.896);
            break;
          }
          case 'mountain':
            scatter(27,(x,y,a,r,j)=>{
              if(j%4!==0){
                flake(x,y,a,.063*r,.028*r,.049*r,k==='mill'?'#c9b793':'#aa7e45',k==='mill'?'#eee3c8':'#d9af68');
                if(j%3===0)flake(x+.047,y-.083,a+1.487,.055*r,.026*r,.043*r,'#99733e','#dbb96d');
              }else trace(x,y,a,.477*r,.018,.018,3,'#90693e','#cba25e',.062,M.bark);
            },.639,1.138);
            break;
          case 'snow':
            scatter(25,(x,y,a,r,j)=>{
              if(k==='stove'&&j%5===2){
                flake(x,y,a,.154*r,.066*r,.123*r,'#483838','#706357',M.bark);
                trace(x,y,a,.284*r,.026,.008,3,'#807775','#b2afa0',.135*r);
              }else if(k==='herb'&&j%2){
                flake(x,y,a,.141*r,.057*r,.036,'#52745c','#829351',M.leaf);
                flake(x+.076,y+.052,a, .063*r,.038*r,.046,'#bf6556','#e19361',M.leaf);
              }else{
                trace(x,y,a,.316*r,.016,.017,3,'#584e3d','#88764b',.054,M.bark);
                trace(x,y,a+.431,.259*r,.012,.012,3,'#5f6650','#8a8663',.051,M.bark);
              }
            },k==='stove'?.87:.619,.957);
            break;
          case 'antarctic':{
            // 风吹雪的脊背和冻住的放射裂隙。背光面是冰蓝透层，迎光侧的一线积雪更亮。
            const a=(i+1)*.831;
            for(let j=0;j<3;j++){
              const b=a+2.123*j,x=1.014*cos(b),y=1.014*sin(b);
              trace(x,y,b,.991,.031,.058,6,'#75939f','#b3d1d6',.037);
              trace(x+.128*cos(b),y+.124*sin(b),b+.786,.422,.016,-.037,4,'#839fb1','#dbebea',.041);
            }
            scatter(16,(x,y,a,r,j)=>flake(x,y,a,.189*r,.087*r,.125*r,'#98b9cb','#dae7ea'),.636,.791);
            break;
          }
          case 'academy':
            scatter(18,(x,y,a,r,j)=>{
              if(j%3){
                const b=a+PI*.5;
                trace(x,y,b,.418*r,.023,.031,4,'#645b54','#8e8267',.044);
                trace(x,y,b+.84,.161*r,.012,.009,2,'#766652','#a79276',.031);
              }else flake(x,y,a,.155*r,.096*r,.065*r,'#8e6a3a','#bf9d63',M.leaf);
            },.936,.821);
            break;
        }
      }
      // 芦苇两侧的水面落差不同。铺槽时先定入口与水线，再顺坡接到底部。
      function reedWay(){
        const A=p(.062,.117,.289),X=site.wu-A[0],Y=site.wv-A[1],D=hypot(X,Y);
        const low=wet-.016;
        const point=(q,side=0,h=0)=>{
          const depth=A[2]+q*(low-A[2]),bend=.096*sin(PI*q)*(i===1?1:-1);
          const w=(side+bend)/D;
          return [A[0]+X*.834*q-Y*w,A[1]+Y*.834*q+X*w,depth+h];
        };
        if(fixed){
          for(let j=0;j<11;j++){
            const a=j/11,b=(j+1)/11,mark=(q,w)=>point(q,w,.034);
            m.quad(point(a,-.091),point(b,-.091),point(b,.091),point(a,.091),j%3?'#614f3c':'#71583d',M.plank);
            for(const side of [-1,1]){
              const rim=(q,w,h)=>point(q,w*side,h);
              m.quad(rim(a,.09,0),rim(b,.09,0),rim(b,.121,.168),rim(a,.121,.168),
                j%3?'#a37a4c':'#967046',M.bark);
              m.quad(rim(a,.121,.168),rim(b,.121,.168),rim(b,.149,.133),rim(a,.149,.133),'#ba975a',M.plank);
              const edge=q=>{
                const Q=mark(q,.146*side);Q[2]=min(Q[2]-.095,floor(Q[0],Q[1])-.037);return Q;
              };
              m.quad(rim(a,.149,.133),rim(b,.149,.133),edge(b),edge(a),'#72563d',M.bark);
              if(j===1||j===4||j===8){
                const A=rim(a,.146,.147),B=edge(a);
                seg(B,A,.023,oak,.021,M.plank,6);
                seg(rim(a,.085,.024),rim(a,.124,.182),.019,rope,.018,M.cloth,5);
                seg(rim(a,.123,.182),A,.019,rope,.017,M.cloth,5);
                seg(A,B,.016,bark,.011,M.bark,4);
              }
            }
          }
          return;
        }
        const job=o.work,active=job?.site===site&&job.load===2&&job.after?.load===0;
        if(!active)return;
        const t=o.progress||0;
        const front=curve((t-.417)/.224),tail=curve((t-.743)/.246);
        if(front-tail<.001)return;
        for(let j=0;j<13;j++){
          const a=tail+(front-tail)*j/13,b=tail+(front-tail)*(j+1)/13;
          const q=(d,w)=>point(d,w,.128+.009*sin(d*7.937-t*26.87));
          m.quad(q(a,-.111),q(b,-.111),q(b,.111),q(a,.111),j%4?aqua:'#81afab',M.metal);
          if(j%3===2)seg(point(a,.054,.146),point(b,-.022,.146),.005,foam,.003,M.flat,4);
        }
        // 每条鱼从桶内、落水弧线、浅槽依次游到湖面。按同一个时钟移交。
        for(let j=0;j<3;j++){
          const q=(t-(.382+.102*j+.179))/.182;
          if(q<0||q>=1)continue;
          const d=sin(33*q+j)*.026;
          const at=(a,b,h)=>point(q+a,d+b,.129+h-.114*q*q*q);
          seg(at(-.016,0,0),at(.019,0,.006),.021,j===1?clay:'#ac8041',.011,M.flat,6);
          m.tri(at(-.013,0,0),at(-.043,.021,.012),at(-.039,-.018,-.011),linen,M.flat);
        }
      }
      m.at(0,0,0);
      if(fixed){m.pk(0);footfall();}
      m.pk(site.pk);
      if(k==='reed')reedWay();
      if(fixed){
        drive(null,0);
        switch(k){
          case 'stump':
            lathe(0,0,[[-.67,.726],[.28,.601,bark],[1.392,.479,oak],[1.528,.468,bark],[1.556,.427,ash]],M.bark,22);
            for(let j=0;j<8;j++){
              const a=j*2.4;
              const Q=polar(.746,a,.013);Q[2]=floor(Q[0],Q[1])-.084;
              seg(Q,polar(.42,a,1.21),.124,bark,.047,M.bark);
            }
            // 老根旁留下几枚未发芽的橡子，不让重复的粗木钉在桩顶排成一圈。
            for(const [x,y,a,r] of [[-.237,.156,1.156,.054],[.193,-.127,-.683,.067],
              [.031,-.291,.471,.051],[.223,-.266,.624,.047]]){
              const Q=(s,t=0,h=0)=>p(x+r*(s*cos(a)-t*sin(a)),y+r*(s*sin(a)+t*cos(a)),1.559+r*(1.227+h));
              seg(Q(-.833),Q(.342),r*.523,'#925939',r*.801,M.plank,9);
              seg(Q(-1.068),Q(-.827),.004,ash,r*.519,M.plank,8);
              seg(Q(.282),Q(.876),r*.928,'#714630',r*.548,M.bark,9);
              seg(Q(.875),Q(1.04),r*.566,oak,.003,M.bark,8);
              seg(Q(.861),Q(1.446,.241,.376),r*.153,'#81573e',r*.086,M.bark,5);
              for(const side of [-1,1])seg(Q(-.694,.21*side,1.171),Q(.239,.22*side,1.817),.003,'#cc9453',.004,M.plank,4);
            }
            // 心材和边材之间有宽窄不一的年轮。每道浅线留有一侧深边，旧切口顺纹向内开裂。
            for(let q=0;q<9;q++){
              const r=.037+q*.043+.006*sin(q*2.887);
              const at=(a,d)=>{
                const R=r*(1+.059*sin(a*5+q*.064)+.021*sin(a*11+q*.221))+d;
                return p(.023+cos(a)*R,.018+sin(a)*R*(.962+.022*sin(q*1.54)),1.567);
              };
              for(let j=0;j<31;j++){
                const a=TAU*j/31,b=TAU*(j+1)/31,w=.005+.003*sin(a*4+q);
                m.quad(at(a,0),at(a,w),at(b,w),at(b,0),q===8?'#875837':q%3?'#99603d':'#bd875b',M.plank);
              }
            }
            for(const a of [.577,1.715,3.618,5.173]){
              const D=polar(.316,a-.131,1.574);
              seg(polar(.426,a,1.574),D,.012,bark,.01,M.bark,4);
              seg(D,polar(.199,a+.068,1.574),.012,bark,.002,M.bark,4);
            }
            for(let j=0;j<6;j++){
              const a=.314*j+2.217,h=.324+.829*(.5+.473*cos(4.713*j)),r=.527-.035*h;
              const q=polar(r,a,h);
              bead(q,.126,.072,'#d6b884',M.moss,7);
              bead([q[0],q[1],q[2]+.037],.119,.068,j%3?'#ad6949':'#a5604a',M.moss,7);
            }
            for(let j=0;j<17;j++){
              const a=j*TAU/17,r=.365+.142*sin(2.5*j),q=polar(.529,a,.321);
              const top=polar(.452,a+.071,1.269+.149*sin(j*4.7));
              seg(q,top,.026,j%2?'#70513f':'#896045',.007,M.bark,4);
              if(j%3===1)leaf(.547*cos(a),.547*sin(a),.421,a,r*.516,j%2?moss:sprout,.671);
            }
            herb(-.36,-.23,1.29,.5);braid(.49,1.14);
            break;
          case 'bed':{
            plate(.702,.425,bark);
            // 以真实铲尖为中心挖出凹穴。由暗湿泥、松土、日照坡面衔接到野地，
            // 同一颗土粒的背光面比表面更深，不再从中心辐射出规则的条纹。
            const [X,Y,h]=gathering.bed[4],up=[0,0,1],core=p(X,Y,h+.003);
            const {border,at}=seedbed(i);
            const loop=j=>{
              const {a,inner,ridge,bank,rim,edge,light}=border[j%border.length];
              const normal=[.147*cos(a+sa0),.147*sin(a+sa0),1];
              const lip=[-.372*cos(a+sa0),-.372*sin(a+sa0),.938];
              return {inner:p(...inner),ridge:p(...ridge),bank:p(...bank),rim:p(...rim),base:p(...edge),normal,lip,light};
            };
            let last=loop(0);
            for(let j=1;j<=border.length;j++){
              const A=last,B=loop(j),dry=i===1?'#866543':'#77573f',loam=i===1?'#745437':'#634a36';
              m.triN(core,A.inner,B.inner,up,A.lip,B.lip,'#382f27','#4a352a','#4a352a',M.soil);
              m.triN(A.inner,A.ridge,B.ridge,A.lip,A.normal,B.normal,'#4a352a',A.light,B.light,M.soil);
              m.triN(A.inner,B.ridge,B.inner,A.lip,B.normal,B.lip,'#4a352a',B.light,'#4a352a',M.soil);
              m.triN(A.ridge,A.bank,B.bank,A.normal,A.normal,B.normal,A.light,loam,loam,M.soil);
              m.triN(A.ridge,B.bank,B.ridge,A.normal,B.normal,B.normal,A.light,loam,B.light,M.soil);
              m.triN(A.bank,A.rim,B.rim,A.normal,A.normal,B.normal,loam,dry,dry,M.soil);
              m.triN(A.bank,B.rim,B.bank,A.normal,B.normal,B.normal,loam,dry,loam,M.soil);
              m.quad(A.rim,A.base,B.base,B.rim,'#705138',M.soil);
              last=B;
            }
            for(let j=0;j<18;j++){
              const a=2.399*j+.241*i,b=1.623*j+.311*i,r=.568+.349*cos(3.791*j);
              const [x,y,h]=at(b,r),Q=p(x,y,h-.017);
              const s=.031+.034*(1+cos(a*2.191))*.5;
              shale(Q,a,s,s*.691,.057+.024*sin(j*3.67),'#4d3c30',j%2?'#906c47':'#76553b',M.soil,5);
              if(j%3===0){
                const root=q=>{
                  const [x,y,h]=at(b+1.61*q+.146*sin(q*5),r-.176*q);
                  return p(x,y,h-.007+.021*sin(PI*q));
                };
                path(root,5,.005,j%2?'#af905e':'#99734d',M.bark,3);
              }
            }
            if(i===2){
              // 背阴苗床上方让树根绕开播种点，贴着凹地伏入土里。
              for(let j=0;j<3;j++){
                const root=q=>polar(.663+.062*sin(q*7+j),TAU*(j*.311+.234*q),.533-.49*q*q);
                path(root,8,.061,bark,M.bark,5);
                seg(root(.51),polar(.446,TAU*(j*.311+.137),.472),.04,oak,.013,M.bark,4);
                bead(root(.218),.091,.123,moss,M.moss,6);
              }
            }else{
              for(let j=0;j<4;j++){
                const a=j*1.59+.341,x=.744*cos(a),y=.739*sin(a);
                seg(p(x,y,.25),p(x+.017,y,.583),.009,moss,.011,M.leaf,4);
                flower(x+.017,y,.583,.063,linen,5);
              }
            }
            for(let j=0;j<16;j++){
              const a=j*2.397+.471*i;
              if(j%4===1)herb(.72*cos(a),.72*sin(a),.32,.221,4);
              if(j%5===2||i===2&&j%4===1)continue;
              const q=polar(.641+.041*cos(3*a),a,.393+.021*sin(4*a));
              const r=.099+.057*cos(a*2.1);
              shale(q,a+.681,r*1.23,r*.824,.134+.058*sin(7*a+.9),'#674d37',j%3?'#806d4c':'#987455',M.rock,7);
            }
            }break;
          case 'rain':case 'pipe':{
            for(const s of [-1,1])tiedPost(s*.407,-.22,2.94);
            seg(p(-.57,-.22,2.77),p(.57,-.22,2.77),.083,ash,.083,M.plank);
            lathe(0,0,[[-.41,.25],[.23,.343,ash],[1.056,.405,oak],[1.166,.452,rope],[1.188,.4,shade]],M.plank,10);
            for(let j=0;j<4;j++)column(0,0,.33+j*.223,.395+j*.223,.406,.406,rope,M.plank,7,false);
            if(k==='rain'){
              // 铜丝绑住中空的陶斗，内壁绕回管口。提手开合时七瓣叶檐才随之舒展。
              // 原来的旋制收口会自动封顶，从门边看像一块漂浮的浅绿板。
              const sides=14,pt=(j,h,r)=>polar(r,j*TAU/sides,h);
              const contour=[[2.569,.087],[2.771,.154,bronze],[2.851,.265,bark],[3.061,.413,jade],
                [3.179,.422,ash],[3.194,.359,rope],[3.055,.347,shade],[2.798,.11,'#3c5d56'],[2.625,.046,shade]];
              for(let j=0;j<sides;j++){
                for(let h=1;h<contour.length;h++){
                  const [z,r]=contour[h-1],[Z,R,c]=contour[h];
                  m.quad(pt(j,z,r),pt(j+1,z,r),pt(j+1,Z,R),pt(j,Z,R),c,h<3||h===4?M.metal:M.plaster);
                }
                if(j%2===0){
                  seg(pt(j,2.735,.14),pt(j,3.094,.421),.019,bronze,.022,M.metal,4);
                  bead(pt(j,3.14,.42),.036,.094,rope,M.metal,6);
                }
              }
              for(const side of [-1,1]){
                seg(p(side*.403,-.202,2.177),p(side*.286,.108,2.896),.032,oak,.045,M.plank);
                seg(p(side*.411,-.193,2.808),p(side*.31,.227,2.971),.031,rope,.031,M.cloth);
              }
            }else{
              herb(-.44,.16,.08,.68);herb(.32,.28,.32,.361);
              flower(-.36,.14,1.02,.232,'#936778');
            }
          }break;
          case 'reed':
            plate(.617,.213,stone);
            for(let j=0;j<13;j++){
              const a=j*2.4,x=.58*cos(a),y=.58*sin(a);
              if(y>.323&&Math.abs(x)<.487)continue;
              const spot=p(x,y,0);
              const dx=site.wu-u,dy=site.wv-v;
              if((spot[0]-u)*dx+(spot[1]-v)*dy>.372*hypot(dx,dy))continue;
              herb(x,y,.09,.353,4);
              seg(p(x,y,.12),p(x*1.16,y*1.16,1.735+.55*sin(j*3.45)),.016,moss,.008);
              bead(p(x*1.16,y*1.16,1.71+.55*sin(j*3.45)),.033,.169,oak);
            }
            break;
          case 'jar':{
            // 陶缸内外共用一条回转剖面。把口沿卷回内壁一直收到缸底，斟水后才能看到内釉。
            const rows=[[-.59,0,bark],[-.59,.328,bark],[.126,.372,'#75513d'],[.229,.413,'#9c654b'],
              [.304,.405,'#684738'],[.398,.449,'#9f6444'],[.708,.574,'#a75c43'],[.948,.647,'#af624c'],
              [1.187,.667,'#b36c4a'],[1.328,.669,'#92503d'],[1.388,.662,'#dac097'],[1.526,.648,'#a2543e'],
              [1.577,.636,'#d7af7c'],[1.848,.569,'#aa6143'],[2.017,.505,'#884b36'],[2.109,.494,'#564032'],
              [2.181,.504,'#63746a'],[2.256,.541,'#d1a56b'],[2.331,.542,'#b5784e'],[2.401,.508,'#deb981'],
              [2.394,.46,'#c39262'],[2.334,.444,'#756351'],[2.184,.443,'#51645f'],[1.849,.509,'#425853'],
              [1.475,.569,'#384b4b'],[.98,.561,'#3d4141'],[.359,.331,'#574036'],[.346,0,'#41322d']];
            vessel(rows,26);
            // 木轴铜泵用两道箍抱住陶沿，铜管收向外伸的低嘴。小壶能贴近接水，双耳依然留空。
            const[dx,dy,dz]=bronzeTap;
            const aside=-.32,Y=.174;
            lathe(aside,Y,[[.479,.054],[2.327,.054,'#706449'],[2.411,.127,'#905636'],
              [2.467,.132,'#d2a059'],[2.536,.08,bronze],[3.284,.083,'#866242'],
              [3.313,.095,bronze],[3.369,.095,'#d1a363'],[3.43,.061,bronze],[3.48,.028,iron]],M.metal,12);
            for(const h of [2.632,2.691,3.021,3.077])
              column(aside,Y,h,h+.034,.091,.091,h>3?linen:rope,M.cloth,10);
            const pipe=t=>p(aside+(dx-aside)*curve(t),Y+(dy-Y)*sin(PI*t*.5),3.244+.072*sin(PI*t)-.239*t);
            path(pipe,15,.048,'#bd8b53',M.metal,8);
            for(const q of [.086,.106,.537,.556,.824])seg(pipe(q),pipe(q+.032),.056,
              q===.824?'#b0824a':'#7a6144',.057,M.metal,9);
            column(dx,dy,dz+.014,dz+.111,.063,.056,'#b97648',M.metal,12);
            column(dx,dy,dz,dz+.036,.045,.046,'#47392f',M.metal,10);
            // 盘筑留下的双耳、包过缸肩的鱼骨纹与两道色土。正面绳结所在的一格留白。
            for(const j of [-1,1]){
              const lug=u=>p(j*(.509+.27*sin(PI*u)+.136*u),-.024*sin(PI*u),1.991-.944*u+.089*sin(TAU*u));
              path(lug,13,.052,'#864c39',M.flat,7);
              for(const t of [.044,.93])bead(lug(t),.071,.163,'#aa654b',M.flat,8);
            }
            for(let j=0;j<24;j++){
              const a=j*TAU/24,b=a+TAU/48;
              const v=polar(.682,a,1.281),tip=polar(.671,b,1.443),end=polar(.682,a+TAU/24,1.281);
              m.tri(v,tip,end,j%2?'#e1bb85':'#7c4332',M.flat);
              if(j%2)m.tri(polar(.668,a+.092,1.46),polar(.662,b,1.511),polar(.67,a+.169,1.46),'#e4c090',M.flat);
            }
            for(const z of [.398,.495,1.614,2.096]){
              const r=z<.43?.458:z<.6?.502:z>2?.502:.641;
              path(q=>polar(r,q*TAU,z+.014*sin(3*TAU*q)),26,.014,z===2.096?bronze:'#6d3f30',M.flat,4);
            }
            for(let j=0;j<10;j++){
              const a=TAU*j/10,q=polar(.433+.027*sin(2.4*j),a,0);
              q[2]=floor(q[0],q[1])+.031;
              bead(q,.081+.058*sin(3.7*j),.082+.052*cos(1.3*j),j%2?'#9c8160':'#957962',M.rock,6);
            }
          }break;
          case 'pool':case 'tide':{
            if(k==='tide'){
              // 上层礁缝留着涨潮灌满的一小汪海水，木溜槽斜接到前面的汲水点。
              const [x,y,h]=tideTap;
              const shape=(q,r,z)=>p(.078+r*cos(q),-.698+.719*r*sin(q),z);
              for(let j=0;j<13;j++){
                const a=TAU*j/13,b=TAU*(j+1)/13,J=2.983+.134*sin(3*a+.781),K=2.983+.134*sin(3*b+.781);
                const radius=t=>.649+.048*cos(5*t)+.041*sin(7*t);
                const q=(a,t,z)=>shape(a,radius(a)*t,z);
                const side=j%3?'#7b7161':'#87775f';
                m.quad(q(a,1.344,-.345),q(b,1.344,-.345),q(b,1.134,1.618),q(a,1.134,1.618),side,M.rock);
                m.quad(q(a,1.134,1.618),q(b,1.134,1.618),q(b,1.192,1.851),q(a,1.192,1.851),'#9b8a6f',M.rock);
                m.quad(q(a,1.192,1.851),q(b,1.192,1.851),q(b,1,K),q(a,1,J),j%4?'#958067':'#a68b6b',M.rock);
                m.quad(q(a,1,J),q(b,1,K),shape(b,.482,2.844),shape(a,.482,2.844),'#b49a78',M.rock);
                m.tri(shape(a,.482,2.835),shape(b,.482,2.835),shape(a,0,2.812),'#679290',M.metal);
                if(j%3===2)for(let l=0;l<4;l++){
                  const u=a+.082*l,Q=q(u,1.111,2.38+.129*sin(u*16));
                  bead(Q,.039,.096,'#cdb89b',M.rock,6);
                }
              }
              const rail=(q,w)=>p(x+.017*sin(PI*q)+w,-.438+q*(y+.438),2.821+q*(h-2.821)+.063*(w/.08)**2);
              for(let j=0;j<6;j++){
                const a=(j-3)*.027;
                m.quad(rail(0,a),rail(1,a),rail(1,a+.027),rail(0,a+.027),j%3?oak:ash,M.plank);
              }
              for(const z of [.427,.81,.857])path(q=>rail(z,(q-.5)*.178),6,.012,z===.81?bark:rope,M.cloth,4);
              for(const q of [-1,1])seg(rail(.802,.085*q),p(.182*q,-.153,1.883),.022,oak,.032,M.bark);
            }
            const r=k==='tide'?.655:i===1?.604:.831;
            plate(r,.486,stone);
            // 受水蚀的洼地有内凹的石脊与湿暗的底缘。浅洼留一块让幼雀落脚的平石。
            const shore=angle=>r*(.973+.046*sin(4*angle)+.066*cos(3*angle+.917));
            for(let j=0;j<14;j++){
              const a=TAU*j/14+.147*sin(j*4.671+.432),q=polar(shore(a),a,.438+.051*sin(a*5));
              const s=.15+.114*(1+.566*cos(4*a)+.338*sin(j*2.63))*.5;
              const d=j%3?'#685849':k==='pool'?'#7c573b':'#656c5e';
              const c=k==='tide'?j%3?'#91927e':'#888678':j%3?'#a08868':'#be915b';
              shale(q,a+1.17+.41*sin(a*2.447),s*1.272,s*.678,.247+.149*cos(4.36*j),d,c,M.rock,9,true);
              if(j%2===1){
                const v=a+.216,w=polar(r*1.19,v,.299+.051*sin(v*5));
                shale(w,v+.587,.149,.079,.164,d,'#877a66',M.rock,7);
              }
            }
            if(i===1&&k==='pool')shale(p(.189,-.542,.394),1.241,.227,.179,.269,'#6a5745','#998263',M.rock,9,true);
            const center=p(0,0,.458),cap=[0,0,1];
            for(let j=0;j<31;j++){
              const a=j*TAU/31,b=(j+1)*TAU/31;
              const L=polar(shore(a)*.849,a,.488),R=polar(shore(b)*.849,b,.488);
              m.triN(center,L,R,cap,cap,cap,k==='tide'?blue:'#614938','#78614a','#826e55',M.rock);
              m.quad(L,polar(shore(a),a,.636),polar(shore(b),b,.636),R,'#6e604a',M.rock);
            }
            if(k==='tide')for(let j=0;j<3;j++)flower(.46*cos(j*2),.54*sin(j*2),.767,.121,'#cf825e');
            else herb(-r,-.24,.26,.53);
          }break;
          case 'screen':case 'wind':case 'windmill':case 'flag':
            pole();
            if(k==='screen')for(let j=0;j<4;j++){
              const a=j*1.67;herb(.58*cos(a),.58*sin(a),.16,.362,6);
            }
            break;
          case 'bucket':{
            // 两根斜撑托住磨亮的架面。木箍把下压的纤维磨成双圈，取走桶后痕迹仍在。
            const {x:X,y:Y,h,scale}=bucketSeat,h0=h-.433*scale-.0015,front=Y+.217,back=Y-.367;
            plate(.493,.093);
            for(const s of [-1,1]){
              const x=X+.302*s;
              for(const y of [back+.043,front-.062]){
                const low=p(x+.034*s,y,-.163);low[2]=floor(low[0],low[1])-.173;
                const cap=p(x,y,h0-.05);
                seg(low,cap,.045,oak,.038,M.plank,8);
                for(let j=0;j<3;j++)column(x,y,h0-.293+j*.048,h0-.247+j*.048,.046,.046,j===1?bark:rope,M.cloth,8);
              }
              seg(p(x,front-.062,.367),p(x,back+.07,h0-.241),.028,ash,.027,M.plank,5);
              seg(p(x,back-.044,h0-.206),p(x,front+.017,h0-.206),.053,bark,.051,M.plank,6);
            }
            for(let j=-1;j<=1;j++){
              const y=(front+back)*.5+j*.192,a=y-.094,b=y+.094,r=.408+.016*cos(j*3.4);
              const A=p(-r,a,h0),B=p(r,a,h0),C=p(r,b,h0),D=p(-r,b,h0);
              const E=p(-r,a,h0-.118),F=p(r,a,h0-.118),G=p(r,b,h0-.118),H=p(-r,b,h0-.118);
              const col=j?'#976944':'#a7794c';
              m.quad(A,B,C,D,col,M.plank).quad(E,H,G,F,bark,M.bark);
              m.quad(A,D,H,E,oak,M.plank).quad(B,F,G,C,oak,M.plank);
              m.quad(A,E,F,B,bark,M.bark).quad(D,C,G,H,oak,M.bark);
              for(const s of [-1,1])column(.296*s,y,h0,h0+.017,.013,.011,iron,M.metal,7);
              for(let t=0;t<4;t++){
                const sign=t%2?1:-1,a=(t-1.55)*.043;
                seg(p(sign*(.391-.032*t),y+a,h0+.004),p(sign*(.285-.02*t),y+a+.004,h0+.004),
                  .004,t%2?'#ba905b':'#81583c',.001,M.plank,4);
              }
            }
            for(const r of [.163,.176])path(a=>p(X+r*cos(a*TAU),Y+r*sin(a*TAU),h0+.006),19,.005,'#664735',M.plank,4);
          }break;
          case 'cone':case 'basket':
            plate(.516,.141);
            if(k==='cone'){
              // 柳条紧贴着直立的经条交替压进压出，最后两道边条缠在拎柄根部。
              const rim=(a,z,w=0)=>polar(.306+.085*z+w,a,z);
              column(0,0,.11,1.408,.311,.401,'#654132',M.plank,14);
              for(let j=0;j<16;j++){
                const a=TAU*j/16;
                seg(rim(a,.086),rim(a,1.438),.019,j%2?bark:ash,.015,M.plank,5);
              }
              for(let j=0;j<10;j++){
                const z=.155+.123*j;
                for(let n=0;n<32;n++){
                  const a=n*PI/16,b=(n+1)*PI/16,V=s=>.019*cos(8*s+j*PI)+.003;
                  const at=(a,h)=>rim(a,h,.012+V(a));
                  m.quad(at(a,z),at(b,z),at(b,z+.121),at(a,z+.121),j%2?'#a77643':'#c08b52',M.plank);
                }
              }
              for(const h of [1.37,1.438])path(q=>rim(q*TAU,h),21,.021,h<1.4?bark:rope,M.cloth,6);
              for(let j=0;j<7;j++){
                const a=.764+j*TAU/7,r=.262+.024*cos(5.321*j);
                const twist=j*2.392,s=.107+.017*cos(j*3.729);
                cone(r*cos(a),r*sin(a),1.345,s,a+1.423,.169+.151*sin(j*4.276),twist);
              }
              cone(-.039,.012,1.404,.139,5.012,.328,2.045);
              for(let j=0;j<4;j++){
                const a=j*1.762;
                for(let n=0;n<5;n++){
                  const b=a+.197*n;
                  seg(polar(.184,b-.269,1.413),polar(.387,b,1.576+.187*sin(n*1.956)),.011,n%2?jade:moss,.002,M.leaf,3);
                }
              }
              const loop=a=>p(.416*cos(a*PI),-.039-.105*sin(a*PI),1.274+1.026*sin(a*PI));
              path(loop,19,.028,oak,M.plank,7);
              for(let j=0;j<12;j++)seg(loop(.38+.02*j),loop(.399+.02*j),.037,j%3?rope:ash,.035,M.cloth,6);
            }else pail(.534,1.42,ash);
            if(k==='basket'){
              // 提篓后的高水槽有可放苗的窄口，右侧留出抽取苇束的位置。
              const [X,Y,H]=nurseryTap;
              const xr=-.172,yr=-.318;
              for(const x of [-.477,.132]){
                const low=p(x,-.514,0);low[2]=floor(low[0],low[1])-.087;
                seg(low,p(x,-.514,3.371),.057,bark,.048,M.bark,8);
                seg(p(x,-.514,1.938),p(x,-.011,2.679),.038,oak,.027,M.bark,7);
                for(let j=0;j<3;j++)column(x,-.514,2.432+j*.049,2.479+j*.049,.063,.065,j===1?bark:rope,M.cloth,7);
              }
              seg(p(-.554,-.517,2.676),p(.217,-.517,2.676),.056,oak,.054,M.plank,7);
              lathe(xr,yr,[[2.666,.282],[2.729,.334,shade],[3.241,.356,oak],[3.292,.362,shade],
                [3.318,.349,ash],[3.329,.321,linen],[3.194,.319,bark],[2.792,.292,'#4c645d']],M.plank,16);
              for(const h of [2.763,2.824,3.196])column(xr,yr,h,h+.046,h>3?.367:.349,h>3?.367:.349,
                h>3?rope:iron,h>3?M.cloth:M.metal,16,false);
              column(xr,yr,3.215,3.221,.317,.319,'#75b9ae',M.glass,16);
              const outlet=(q,w)=>p(xr+(X-xr)*q+w,-.207+(Y+.207)*q,3.215+(H-3.215)*q+.103*(w/.103)**2);
              for(let j=0;j<8;j++){
                const a=(j-4)*.026;
                m.quad(outlet(0,a),outlet(1,a),outlet(1,a+.026),outlet(0,a+.026),j%2?ash:oak,M.plank);
              }
              for(const q of [.491,.529,.899])path(a=>outlet(q,(a-.5)*.236),7,.012,q===.491?bark:rope,M.cloth,4);
              // 漂浮根须伸到水面下。每束留有两三片顺着弯拱分开的薄长叶。
              const top=p(0,0,1.437),normal=[0,0,1];
              for(let j=0;j<29;j++){
                const a=j*TAU/29,b=(j+1)*TAU/29,L=polar(.493,a,1.443),R=polar(.493,b,1.443);
                m.triN(top,L,R,normal,normal,normal,'#7baca3','#58867c','#597967',M.metal);
              }
              for(let j=0;j<5;j++){
                const x=-.298+.097*j,y=.011+.037*cos(j*2.186),a=2.417*j+.49;
                const ang=1.632+.767*cos(a),d=.166+.091*sin(a*1.411);
                const root=p(x,y,1.364),elbow=p(x-.061+.051*sin(a),y+.047,1.827+.096*sin(a));
                const Q=p(x+d*cos(ang)-.12,y+.087,2.249+.233*cos(a));
                rameal([[root,.016,jade],[elbow,.013,moss],[Q,.008,sprout]],5,true);
                const q=(f,e)=>{
                  const s=sin(f*PI),theta=a+.181*sin(f*4.124);
                  const w=e*.049*s;
                  return p(x-.052+.221*f*cos(theta)-w*sin(theta),y+.024+.152*f*sin(theta)+w*cos(theta),
                    1.601+.671*f+.262*s+.136*cos(a)*f-.056*Math.abs(e)*s);
                };
                for(let l=0;l<7;l++){
                  const f=l/7,g=(l+1)/7;
                  m.quad(q(f,0),q(g,0),q(g,1),q(f,1),l<3?jade:'#809752',M.leaf);
                  m.quad(q(f,-1),q(g,-1),q(g,0),q(f,0),l<4?moss:'#a5ae6a',M.leaf);
                }
                for(let l=0;l<3;l++)path(q=>p(x-.028+.051*q*cos(a+l*2.17),y+.158*q+.033*sin(a*l+q*3),
                  1.428+.035*sin(q*PI)),5,.0046,'#c8b06a',M.leaf,3);
              }
              for(let j=0;j<6;j++){
                const a=-.194+j*.69,r=.328+.052*cos(j*2.751);
                const q=d=>polar(r-.026*sin(d*PI),a+.41*d,1.458);
                path(q,5,.0044,'#9ab7a5',M.metal,3);
              }
            }
            break;
          case 'salt':{
            shelf(1.21,.827);
            for(let j=-1;j<=1;j++){
              const glaze=j<0?'#547d73':j?'#a46344':'#557989';
              const lip=j<0?'#cf955b':j?'#d6ad78':'#dbad6d';
              const inside=j<0?'#728b78':j?'#d5a477':'#497275';
              const lower=j<0?'#435e50':j?'#aa6c52':'#305257';
              const n=j===1?26:24;
              const rows=[[1.208,.139,bark],[1.225,.171,'#754639'],[1.26,.172,'#ad7950'],
                [1.31,.212,glaze],[1.378,.239,glaze],[1.44,.243,glaze],[1.466,.248,lip],
                [1.482,.237,'#ebce96'],...panDepth.map((r,k)=>[...r,!k?lip:k===3||k===4?lower:inside])];
              const sample=(l,k)=>{
                const [h,R,c]=rows[l],a=k*TAU/n;
                const b=rows[max(0,l-1)],e=rows[min(l+1,rows.length-1)];
                const dr=e[1]-b[1],dz=(e[0]-b[0])/Z,len=hypot(dr,dz)||1;
                const normal=R?[cos(a+sa0)*dz/len,sin(a+sa0)*dz/len,-dr/len]:[0,0,1];
                const spot=l===7&&k%6===0?glaze:l===5&&k%3===0?lip:c;
                return {p:saltProfile(j,a,h,R),n:normal,c:spot};
              };
              const face=(a,b,c)=>m.triN(a.p,b.p,c.p,a.n,b.n,c.n,a.c,b.c,c.c,M.flat);
              let prev=rows.map((r,l)=>sample(l,0));
              for(let k=1;k<=n;k++){
                const next=rows.map((r,l)=>sample(l,k));
                for(let l=1;l<rows.length;l++){
                  face(prev[l-1],next[l-1],prev[l]);
                  if(l<rows.length-1)face(prev[l],next[l-1],next[l]);
                }
                prev=next;
              }
              // 釉下胎记留在空盘底，盛水时会被盖住。右侧长盘压出一对浅耳。
              // 手绘潮线围着圆月，右碟用赤陶色的海草。笔触两端逐渐收小。
              const paint=(x,y)=>{
                const r=hypot(x,y);
                return saltAt(j,x,y,1.272+.012*r+.1*max(0,r-.084));
              };
              const stroke=(fn,colour,n=11)=>{
                const up=[0,0,1],ink=(a,b,c)=>m.triN(a,b,c,up,up,up,colour,colour,colour,M.flat);
                let A,B;
                for(let i=0;i<=n;i++){
                  const q=i/n,w=.0069*sin(PI*q)**.7;
                  const C=paint(...fn(q,w)),D=paint(...fn(q,-w));
                  if(i){
                    if(i>1)ink(A,C,B);
                    if(i<n)ink(B,C,D);
                  }
                  A=C;B=D;
                }
              };
              if(j===1){
                stroke((u,w)=>[.101*(.5-u)+w-.023*sin(PI*u*1.74),.239*(.5-u)],glaze);
                for(const s of [-1,1])for(let k=0;k<3;k++){
                  const h=.256+.224*k+.043*s;
                  const x=.101*(.5-h)-.023*sin(PI*h*1.74),y=.239*(.5-h);
                  stroke((u,w)=>[x+s*(.059*u+.013*sin(PI*u)),y-.054*u-.018*sin(PI*u)+1.26*w],k===1?lower:glaze,6);
                }
              }else{
                for(let k=0;k<3;k++){
                  stroke((u,w)=>[(u-.5)*(.273-.023*k),.018+.024*k+.009*sin(PI*(u*4+.46*k))+w*.683],lower);
                }
                const arc=(u,w)=>[(.057+w)*cos(PI*u)-.013,-(.057+w)*sin(PI*u)-.023];
                stroke(arc,'#9ca37f');
                for(let k=0;k<6;k++){
                  const a=(k+.37)*PI/6;
                  stroke((u,w)=>[(.078+.039*u)*cos(a)+w*sin(a)-.013,-(.078+.039*u)*sin(a)+w*cos(a)-.023],lower,3);
                }
              }
              if(j===1)for(const side of [-1,1]){
                const ear=q=>saltAt(1,(q-.5)*.171,side*(.208+.052*sin(PI*q)),1.395+.051*sin(PI*q));
                path(ear,8,.018,'#9b6446',M.flat,7);
                path(q=>{const p=ear(q);p[2]+=.033;return p;},7,.004,lip,M.flat,4);
              }
            }
            break;
          }
          case 'shell':case 'branch':case 'fan':{
            // 海边只有浪推来的螺壳、鹿角礁和扇珊瑚。海中重复一簇生境，岸边可够到缠线的近端。
            plate(.63,.377,'#aa9678');
            // 攀上海岸的小段断线挂在钙化礁头。钩尖只碰线头，留出向上抬钩的空间。
            const [tx,ty,tz]=gathering[k][4];
            const tip=tz-.01;
            if(k==='shell'){
              // 海螺口有一枚磨圆的贝扣。用它听潮和引线，绕回左边的漂木轴。
              const [x,y,z]=gathering.shell[4];
              seg(p(x-.014,y-.083,.308),p(x,y,z-.139),.033,'#b99673',.021,M.rock,6);
              lathe(x,y,[[z-.169,.032],[z-.075,.059,'#db9959'],[tip-.036,.049,'#e9be88'],
                [tip,.03,'#edcf99']],M.flat,10);
              // 贝扣安在半掩沙中的扇贝上，扇脊从同一处铰合，后侧托住细柄。
              const fan=(a,q,z)=>{
                const d=q*(.168+.021*sin(5*a+.32)+.005*sin(13*a));
                return p(x+d*sin(a)-.012*(1-q),y-.079+.113*q-.026*cos(a*2)*q,
                  .277+d*Z*(.501+.668*cos(a))+.046*q+z*q);
              };
              const toe=fan(0,0,0);
              for(let l=0;l<16;l++){
                const a=(l-8)*.152,b=a+.152;
                const L=fan(a,.629,l%2?.029:-.028),R=fan(b,.629,l%2?-.028:.029);
                const A=fan(a,1,l%2?.025:-.024),B=fan(b,1,l%2?-.024:.025);
                const c=l%2?'#b46c4d':'#cf8b64',d=l%2?'#dca074':'#edbf8e';
                m.tri(toe,L,R,c,M.flat).quad(L,A,B,R,d,M.flat);
                const D=fan(a,1.02,l%2?.057:.008),E=fan(b,1.02,l%2?.008:.057);
                m.quad(A,D,E,B,l%3?'#edcb9d':'#e6ab82',M.flat);
              }
              for(const side of [-1,1]){
                const stem=p(x+side*.051,y+.011,.683);
                seg(stem,p(x+.013*side,y-.009,.885),.014,'#b07d59',.009,M.rock,5);
                seg(p(x,y-.081,.319),stem,.023,'#b07d59',.014,M.rock,5);
              }
            }else{
              const root=p(tx-.063,ty-.116,.287),head=p(tx,ty,tip-.096);
              seg(root,head,.064,'#a57e60',.031,M.rock,7);
              for(const a of [-1,1])seg(p(tx-.028,ty-.044,.654),p(tx+.068*a,ty-.041,tip-.119),.04,'#b59373',.019,M.rock,6);
              lathe(tx,ty,[[tip-.137,.041],[tip-.064,.048,'#aa8c70'],[tip-.037,.049,'#dfc198'],
                [tip,.035,'#e8cf9d']],M.flat,9);
            }
            for(let j=0;j<7;j++){
              const a=TAU*j/7+.126*cos(j*4.131),r=.501+.063*cos(j*3.649);
              const x=r*cos(a),y=r*sin(a),s=.041+.012*cos(j*2.312);
              // 藤壶开口和浅色钙质边，靠水的一侧更密。
              for(let t=0;t<1+(j%3!==1);t++){
                const b=t*2.417+j,X=x+.069*cos(b),Y=y+.061*sin(b);
                // 外裙托起不齐的石灰口，黎明时朝阳面较白，筒内另有一层深色。
                const n=5,T=.409+.038*t+.019*sin(j),neck=[],rim=[];
                for(let q=0;q<n;q++){
                  const a=q*TAU/n+b,c=cos(a),d=sin(a),f=.92+.137*cos(a*3+b);
                  const rad=s*f;
                  neck.push(p(X+rad*1.376*c,Y+rad*1.376*d,.182));
                  rim.push(p(X+rad*.681*c,Y+rad*.681*d,T+.013*sin(a*2+b)));
                }
                const dark=p(X,Y,T-.043);
                for(let q=0;q<n;q++){
                  const r=(q+1)%n;
                  const L=rim[q],R=rim[r],inset=P=>P.map((h,u)=>h*.585+dark[u]*.415);
                  const A=inset(L),B=inset(R);
                  m.quad(neck[q],neck[r],R,L,q%3?'#b2ac8e':'#968b78',M.rock)
                    .quad(L,R,B,A,q%2?'#ecd5ae':'#d5c29d',M.flat)
                    .tri(A,B,dark,'#504b45',M.rock);
                }
              }
            }
            if(k==='shell'){
              // 螺唇和向阳的第一圈分得最细。尖端逐圈减面，把原先另外贴上去的硬棱
              // 做进同一张壳面，转动时暖白的生长纹沿着真实起伏移动。
              const steps=68;
              const bands=(a,b)=>5.671*a+.824*sin(b-.771)+.397*sin(3*b+a*.063);
              function nacre(t,b){
                const a=t*TAU*2.818+1.187,shrink=Math.pow(1-t*.991,1.554);
                const mouth=Math.exp(-t*68);
                const swale=(.5+.5*cos(bands(a,b)))**3;
                const s=shrink*(.985+.049*swale+.025*cos(5*b-a*.371)+.009*cos(13*b+.3*a));
                const spread=(1+.157*mouth)*s;
                const r=.254*shrink+.246*spread*sin(b);
                const cx=.196-.854*(1-Math.pow(1-t,1.232));
                const x=cx+.369*spread*cos(b);
                const y=r*cos(a)+mouth*(.103+.064*cos(b))+.031*sin(b)*s;
                const z=.622-r*sin(a)+.047*x+.113*mouth*spread*sin(b);
                return [x,y,z];
              }
              const vec=(a,b)=>a.map((x,i)=>x-b[i]);
              const normal=(a,b)=>{
                const x=a[1]*b[2]-a[2]*b[1],y=a[2]*b[0]-a[0]*b[2],z=a[0]*b[1]-a[1]*b[0],d=hypot(x,y,z)||1;
                return [(ca*x-sa*y)/d,(sa*x+ca*y)/d,z/d];
              };
              const world=q=>p(q[0],q[1],q[2]*Z-.052);
              // 相邻环的点数不同时按周长次序共边，空隙不能靠加厚一圈来遮。
              const face=(a,b,c)=>m.triN(a.p,b.p,c.p,a.n,b.n,c.n,a.c,b.c,c.c,M.flat);
              const join=(A,B)=>{
                const n=A.length,t=B.length;
                for(let j=0,k=0;j<n||k<t;){
                  const L=A[j%n],R=B[k%t];
                  if((j+1)*t<=(k+1)*n)face(L,R,A[++j%n]);
                  else face(L,R,B[++k%t]);
                }
              };
              let prev,lip;
              for(let h=0;h<=steps;h++){
                const t=(h/steps)**1.34,row=[];
                const slices=h<3?44:h<11?34:h<24?28:h<42?21:h<58?15:9;
                const a=t*TAU*2.818+1.187;
                for(let j=0;j<slices;j++){
                  const b=TAU*j/slices;
                  const across=vec(nacre(t,b+.012),nacre(t,b-.012));
                  const along=vec(nacre(min(1,t+.003),b),nacre(max(0,t-.003),b));
                  const wave=bands(a,b);
                  const rust=(.5+.5*cos(wave+.482))**2;
                  const fleck=(.5+.5*cos(8*b+.571*cos(2*a)))**6;
                  const milk=.052*cos(3*b-.264*a)+.039*sin(wave*.5)-.074*fleck;
                  const tip=1-.164*t;
                  const tone=[(.963-.193*rust+milk)*tip,(.798-.349*rust+milk-.046*fleck)*tip,
                    (.576-.191*rust+.72*milk-.057*fleck)*tip];
                  row.push({p:world(nacre(t,b)),n:normal(along,across),c:h?tone:'#f5dfbd'});
                }
                if(prev){
                  join(prev,row);
                  // 釉色沿相邻两圈之间生长，不架在两片曲面外。每一笔沿实际三角形
                  // 的公共斜边分段，薄处露出母贝，厚处聚成一线偏红的褐色。
                  if([5,9,13,17,21,26,31,36,40,45].includes(h)){
                    const ink=(l,w,side)=>{
                      const a=l*TAU/slices;
                      const A=prev[l%slices],B=row[(l-side+slices)%slices];
                      const offset=.0021*(1-t),glint=.5+.5*cos(a*5+.371*h);
                      const dry=.5+.5*sin(3*a+h*.411);
                      const d=w*(.167+.097*dry+.044*cos(7*a+.342*h));
                      const Q=A.p.map((x,i)=>x+(B.p[i]-x)*d+A.n[i]*offset*(i===2?Z:1));
                      const colour=w?[.821+.094*glint,.592+.127*glint,.427+.137*glint]:
                        [.637+.205*dry,.349+.116*dry,.27+.043*glint];
                      return {p:Q,n:A.n,c:colour};
                    };
                    for(let j=0;j<slices;j++){
                      const L=ink(j,0,0),R=ink(j+1,0,0);
                      const S=ink(j,1,0),T=ink(j+1,1,1),U=ink(j+1,1,0);
                      face(L,S,T);face(L,T,R);face(R,T,U);
                    }
                  }
                }else lip=row;
                prev=row;
              }
              const peak={p:world([-.6584,0,.5911]),n:[-ca,-sa,0],c:'#b8775e'};
              for(let j=0;j<prev.length;j++)face(prev[j],peak,prev[(j+1)%prev.length]);
              // 螺唇翻卷，内壁越靠近螺心越暗。圆润过渡到偏粉的珠母，保留一处深色螺腔。
              const profile=[[1,0,'#f5dfbd'],[1.007,.017,'#efc893'],[.976,.035,'#f8eacf'],
                [.917,.037,'#f3d4b4'],[.872,.009,'#db987c'],[.799,-.058,'#c77b69'],[.618,-.133,'#9a504d'],
                [.346,-.201,'#6e3e40'],[0,-.237,'#553439']];
              const mouth=(k,b)=>{
                const [r,z]=profile[k],q=nacre(0,b);
                return [.196+(q[0]-.196)*r,q[1]*r+.202*(1-r)+z,.397+(q[2]-.397)*r-.326*z];
              };
              for(let l=1;l<profile.length;l++){
                const [r,,c]=profile[l];
                if(!r){
                  const center={p:world(mouth(l,0)),n:[-sa,ca,.125],c};
                  for(let j=0;j<lip.length;j++)face(lip[j],lip[(j+1)%lip.length],center);
                  break;
                }
                const n=l<5?44:l===5?28:18;
                const row=[];
                for(let j=0;j<n;j++){
                  const b=TAU*j/n;
                  const across=vec(mouth(l,b+.015),mouth(l,b-.015)),along=vec(mouth(l-1,b),mouth(l+1,b));
                  row.push({p:world(mouth(l,b)),n:normal(along,across),c});
                }
                join(row,lip);lip=row;
              }
              for(let j=0;j<4;j++){
                const a=j*1.58+.411,base=p(.518*cos(a),.481*sin(a),.346);
                // 石花附着在壳底，叶片顺流向卷起。
                for(let l=0;l<9;l++){
                  const b=TAU*l/9+.032*j;
                  const tip=p(.518*cos(a)+.103*cos(b),.481*sin(a)+.091*sin(b),.481+.094*cos(l*1.967));
                  const side=[tip[0]-.032*sin(b),tip[1]+.032*cos(b),tip[2]-.034];
                  m.tri(base,tip,side,l%2?'#d68d69':'#d7a87d',M.leaf);
                }
              }
              // 退潮捡到的小段漂流木用来绕线。它和海螺并排，不把回收的渔线埋在壳里。
              const sx=-.424,sy=.392;
              lathe(sx,sy,[[.256,.097],[.396,.113,bark],[.426,.139,ash],[.513,.137,oak],[.515,.083,ash],
                [.801,.082,bark],[.821,.133,ash],[.882,.124,oak],[.911,.101,'#b18b65']],M.plank,11);
              for(let j=0;j<3;j++){
                const t=2.16*j;
                seg(p(sx+.061*cos(t),sy+.061*sin(t),.914),p(sx+.099*cos(t+.18),sy+.094*sin(t+.18),.908),.007,bark,.006,M.bark,4);
              }
            }else{
              const fan=k==='fan';
              for(let pass=0;pass<2;pass++){
                const A=site.wu,B=site.wv,bottom=floor(A,B);
                const on=(x,y,h)=>pass?[A+ca*x-sa*y,B+sa*x+ca*y,bottom+h]:p(x,y,.311+h);
                const low=fan?'#99515a':'#976049',col=fan?'#bd655d':'#c07858';
                const bud=fan?'#d8806a':'#d68d62',tip=fan?'#f1b38a':'#e9bb8e';
                if(pass)for(let j=0;j<8;j++){
                  const a=j*2.437,q=on(j?.381*cos(a):0,j?.376*sin(a):0,0);
                  q[2]=floor(q[0],q[1])-.043;
                  const r=j?.237+.068*cos(j*3.2):.463;
                  shale(q,a,r,.811*r,j?.261+.119*sin(j*1.84):.394,'#655e53',j%2?'#8e7e6a':'#a39177',M.rock,7,true);
                }
                let spine,knuckle;
                for(let j=0;j<(fan?11:7);j++){
                  const [d,f,h]=coralTip(j,fan,0);
                  const knee=on(.417*d+.063*sin(j*2.471),.543*f,h*.373);
                  const elbow=on(d*.747,f*.863+.031*sin(j*3.543),h*.681);
                  rameal([[on(.21*d,.09*f,-.087),fan?.057:.087,low],
                    [knee,fan?.041:.069,col],[elbow,fan?.026:.053,col]],fan?5:6);
                  if(fan&&j>0){
                    seg(spine,knee,.017,low,.012,M.flat,5);
                    if(j%4!==2)seg(knuckle,elbow,.014,col,.017,M.flat,5);
                    if(j%4===2)seg(knuckle,knee,.015,col,.012,M.flat,5);
                  }
                  for(const w of [-1,1]){
                    const end=coralTip(j,fan,w),Q=on(...end);
                    const side=on((d+end[0])*.463+.029*w,f*.941,.811*h+.084*w);
                    rameal([[elbow,fan?.028:.051,col],[side,fan?.023:.043,bud],
                      [Q,fan?.014:.024,tip]],5,true);
                    if(!fan||w>0){
                      const X=on(end[0]+.072*w,end[1]+.057*sin(j*3.654),end[2]-.084);
                      rameal([[side,.018,bud],[X,.011,tip]],4,true);
                    }
                  }
                  spine=knee;knuckle=elbow;
                }
              }
            }
          }break;
          case 'grain':{
            // 肩部撑圆，袋口翻下，缝线在重量最大的地方向外鼓。麦堆和袋口共用一圈边界。
            for(const s of [-1,1]){
              const x=.338*s,h=s<0?1.412:1.113;
              const body=[[-.318,.247,0],[.153,.319,.09],[h*.551,.331,.197],[h-.231,.307,.368],
                [h-.103,.295,.631],[h-.118,.318,.807],[h+.035,.319,1],[h+.069,.299,.984],
                [h+.032,.275,.924],[h-.052,.267,.332]];
              const palette=['#8c6a4a','#c2a274','#e0ca96','#d3b684','#957553','#bfa273',linen,'#eddbaf','#9e7a55'];
              const wall=(a,j)=>{
                const [z,w,q]=body[j];
                const t=w+.008*q*sin(7*a)+.006*cos(5*a+s)+q*.009*sin(12*a+s);
                const H=z+q*(.041*cos(4*a)+.033*sin(7*a+s)+.028*cos(a));
                return p(x+t*cos(a),t*sin(a),H);
              };
              const grain=(X,Y)=>h+.171-.217*(X*X+Y*Y)/.071;
              const n=27;
              for(let j=0;j<n;j++){
                const a=j*TAU/n,b=(j+1)*TAU/n;
                for(let g=0;g<body.length-1;g++){
                  const tone=(g===2||g===5)&&j%4===1?g===2?'#cdb285':'#cab182':palette[g];
                  m.quad(wall(a,g),wall(b,g),wall(b,g+1),wall(a,g+1),tone,M.cloth);
                }
                const grainAt=(a,r)=>p(x+r*cos(a),r*sin(a),grain(r,0));
                const A=grainAt(a,.137),B=grainAt(b,.137),C=grainAt(b,.273),D=grainAt(a,.273);
                m.tri(p(x,0,grain(0,0)),A,B,'#ab723a',M.soil).quad(A,D,C,B,'#ac7b42',M.soil);
                if(j%2===0){
                  const a=j*TAU/n;
                  seg(wall(a,5),wall(a+.077,6),.0058,j%4?bark:oak,.004,M.cloth,4);
                }
              }
              const seam=a=>{
                for(let j=0;j<5;j++)seg(wall(a,j),wall(a,j+1),.009,j===3?oak:ash,.008,M.cloth,4);
                for(let j=0;j<3;j++){
                  const A=wall(a-.04,j),B=wall(a+.04,j),C=wall(a+.04,j+1),count=j===1?7:4;
                  for(let k=0;k<count;k++){
                    const pos=(v,f)=>v.map((x,l)=>x+(C[l]-B[l])*f/count);
                    seg(pos(A,k),pos(B,k+.49),.0058,oak,.004,M.cloth,3);
                  }
                }
              };
              seam(s>0?.885:2.617);
              for(let j=0;j<86;j++){
                const a=2.4*j,r=.249*sqrt(j/86),X=r*cos(a),Y=r*sin(a),b=3.728*j+.293*sin(j*.697);
                const l=.034+.009*sin(4.173*j),w=l*.582;
                const kernel=(q,f,d=0)=>{
                  const u=X+l*cos(b)*q-w*sin(b)*f,v=Y+l*sin(b)*q+w*cos(b)*f;
                  return p(x+u,v,grain(u,v)+d);
                };
                const A=kernel(-1,0),B=kernel(.986,.042),L=kernel(-.177,-1,.01),R=kernel(-.123,1,.015);
                const U=kernel(-.314,-.247,.041),V=kernel(.148,.046,.029),W=kernel(-.385,.352,.045);
                const husk=j%3?'#d6a857':'#c58c4c';
                m.tri(A,L,U,husk,M.soil).tri(L,B,U,husk,M.soil).tri(U,B,V,'#936037',M.soil);
                m.tri(A,U,V,'#b27743',M.soil).tri(A,V,W,'#f0ca7d',M.soil);
                m.tri(A,W,R,husk,M.soil).tri(R,W,B,j%2?'#dab05f':'#e2bc71',M.soil).tri(W,V,B,rope,M.soil);
              }
            }
            // 双列小穗沿抽出的茎错开，麦芒朝着穗尖收拢。
            for(let j=0;j<7;j++){
              const a=2.4*j,n=6+(j%3),X=.332+.319*cos(a),Y=-.187+.297*sin(a),H=2.627+.33*sin(4*a);
              const A=p(.333,-.107,1.039),B=p(X,Y,H);
              seg(A,B,.014,rope,.006,M.plank,5);
              const ear=(q,w,d)=>{
                const t=.681+q*.319;
                return p(.333+(X-.333)*t+cos(a)*w-sin(a)*d,-.107+(Y+.107)*t+sin(a)*w+cos(a)*d,
                  1.039+(H-1.039)*t);
              };
              for(let v=0;v<n;v++)for(const s of [-1,1]){
                const t=(v+.5*(s>0))/n,u=.041*s*(.79+.214*sin(PI*t));
                const stem=ear(t-.091,0,0),tip=ear(t+.193,u*1.212,0);
                const A=ear(t+.069,u,-.031),B=ear(t+.086,u,.031),C=ear(t+.043,u*1.373,0);
                const l=v%3?'#d29e52':'#c08c42';
                m.tri(A,stem,C,l,M.plank).tri(A,C,tip,'#ecbd65',M.plank);
                m.tri(B,C,stem,rope,M.plank).tri(B,tip,C,l,M.plank);
                const awn=ear(t+.459,u*1.596,.016*s);
                m.tri(tip,awn,ear(t+.154,u*1.193,.014),linen,M.plank);
              }
            }
          }break;
          case 'mill':{
            // 石砌墩随坡落地，支住下扇。木台靠短撑和斜榫托起接粉口。
            column(0,0,-1.621,.912,.504,.503,'#68574b',M.rock,21);
            for(let j=0;j<5;j++){
              const n=j%2?10:9,z=.958-.457*j;
              for(let l=0;l<n;l++){
                const a=TAU*l/n+.283*j,b=a+TAU/n-.019;
                const c=['#857163','#998774','#756458','#9b826c','#8c7466'][(j*l+j+l)%5];
                const r=.557+.013*sin(j*3.17+l*1.93);
                const point=(a,u,v)=>polar(r+u,a,z+v);
                const q=point((a+b)*.5,0,0);
                if(q[2]<floor(q[0],q[1])-.11)continue;
                const center=a+(b-a)*(.47+.095*cos(j*3+l*1.714));
                for(const [p,q] of [[a,center],[center,b]]){
                  m.quad(point(p,.007,-.41),point(q,.007,-.41),point(q,0,-.031),point(p,0,-.031),c,M.rock);
                  m.quad(point(p,0,-.031),point(q,0,-.031),point(q,-.018,0),point(p,-.018,0),'#a58e6f',M.rock);
                  m.quad(point(p,-.018,0),point(q,-.018,0),point(q,-.089,0),point(p,-.089,0),c,M.rock);
                  m.quad(point(p,-.089,-.423),point(q,-.089,-.423),point(q,.007,-.41),point(p,.007,-.41),shade,M.rock);
                }
                for(const u of [a,b])m.quad(point(u,-.089,-.41),point(u,.007,-.41),point(u,0,-.025),point(u,-.089,-.025),shade,M.rock);
              }
            }
            lathe(0,0,[[.933,.578],[1.011,.616,'#594135'],[1.091,.631,'#927355'],[1.135,.605,'#624639']],M.plank,24);
            lathe(0,0,[[1.132,.529],[1.177,.586,'#66574f'],[1.248,.592,'#9c896f'],
              [1.264,.58,'#574f47'],[1.298,.559,'#594a41']],M.rock,30);
            const {x,y,foot,mouth}=millBag;
            const shelf=(u,v,z)=>p(x+u,y+v,z);
            for(const side of [-1,1]){
              const v=.214*side;
              const A=shelf(.159,v,0),h=floor(A[0],A[1])-base;
              seg(shelf(.159,v,h-.149),shelf(.159,v,.094),.055,bark,.048,M.bark,7);
              seg(shelf(.164,v,h+.207),shelf(-.368,v,.032),.049,oak,.039,M.plank,7);
              seg(shelf(-.459,v,.06),shelf(.302,v,.066),.049,oak,.044,M.plank,7);
              const v0=side<0?-.322:.004,v1=side<0?-.004:.322;
              const board=(a,b,h)=>shelf(a,b,h+foot);
              m.quad(board(-.428,v0,0),board(.312,v0,0),board(.312,v1,0),board(-.428,v1,0),side<0?ash:oak,M.plank);
              m.quad(board(-.428,v0,-.084),board(-.428,v1,-.084),board(.312,v1,-.084),board(.312,v0,-.084),bark,M.plank);
              for(const a of [-.428,.312])m.quad(board(a,v0,0),board(a,v1,0),board(a,v1,-.084),board(a,v0,-.084),bark,M.plank);
              for(const b of [v0,v1])m.quad(board(-.428,b,0),board(-.428,b,-.084),board(.312,b,-.084),board(.312,b,0),bark,M.plank);
            }
            const profile=[[foot-.004,.168,'#74604b'],[.209,.217,'#948061'],[.364,.26,'#bb9f73'],
              [.506,.269,'#d1b689'],[.728,.254,'#ad926e'],[mouth-.103,.226,'#826c50'],
              [mouth-.071,.258,'#c7b084'],[mouth-.041,.267,'#ddc49a'],[mouth+.011,.246,'#ddc49a'],
              [mouth+.018,.226,'#e5d0a7'],[mouth-.007,.209,'#aa8c65'],[.633,.233,'#776047'],
              [.296,.213,'#66513f'],[.232,.159,'#614735'],[.229,0,'#4b3e35']];
            const edge=(a,h,r)=>{
              const wet=curve((h-foot)/.388),f=cos(7*a+.69*h)*.035+.021*cos(11*a-h*.871);
              const d=r*(1+f*wet);
              return shelf(d*cos(a),d*sin(a),h+(.031*cos(4*a+.58)+.014*sin(7*a))*wet);
            };
            const n=28;
            const lip=a=>profile.map(([h,r,c],i)=>{
              const l=profile[max(0,i-1)],u=profile[min(i+1,profile.length-1)];
              const dh=(u[0]-l[0])/Z,dr=u[1]-l[1],d=hypot(dh,dr)||1;
              const b=a+sa0+.176*sin(a*7+.273*h);
              const N=r?[cos(b)*dh/d,sin(b)*dh/d,-dr/d]:[0,0,1];
              return {q:edge(a,h,r),n:N,c};
            });
            const fold=(a,b,c)=>m.triN(a.q,b.q,c.q,a.n,b.n,c.n,a.c,b.c,c.c,M.cloth);
            let prev=lip(0);
            for(let j=1;j<=n;j++){
              const next=lip(j*TAU/n);
              for(let l=1;l<profile.length;l++){
                fold(prev[l-1],next[l-1],prev[l]);
                if(l!==profile.length-1)fold(prev[l],next[l-1],next[l]);
              }
              prev=next;
            }
            for(const d of [.021,.048])path(u=>edge(u*TAU,.739+d,.259),26,.009,d<.03?'#9c7848':'#826338',M.cloth,4);
            // 前襟车线顺着空袋和收口处的褶子走。右边有一道磨白的补缀，线结留在袋外。
            const seam=(f,side)=>{
              const a=1.822+.063*sin(PI*f)+.083*side;
              const k=1+Math.floor(f*3.998),t=3.998*f+1-k;
              const A=profile[k],B=profile[k+1];
              const point=edge(a,A[0]+t*(B[0]-A[0]),A[1]+t*(B[1]-A[1])+.006);
              return point;
            };
            for(let j=0;j<9;j++){
              const f=(j+.05)/9;
              const A=seam(f,-.39),B=seam(f+.084,.39);
              seg(A,B,.005,'#765747',.004,M.cloth,4);
              if(j%3===1)seg(seam(f,.42),seam(f+.084,-.37),.004,linen,.004,M.cloth,4);
            }
            const knot=edge(1.826,.773,.261);
            bead(knot,.028,.06,'#8e5b35',M.cloth,8);
            for(const side of [-1,1]){
              const tie=t=>edge(1.826+side*.313*t,.777-.234*t+.064*sin(PI*t),.26+.041*sin(PI*t*.683));
              path(tie,7,.009,side>0?rope:'#c6a362',M.cloth,5);
            }
            // 侧槽紧贴出粉口。槽底和落粉都由 millSpout 算，谷斗与磨眼保留原尺寸。
            const channel=(q,w,h=0)=>p(...millSpout(q,w,h));
            for(const side of [-1,1]){
              for(let j=0;j<5;j++){
                const a=j*.2,b=a+.2;
                m.quad(channel(a,0),channel(b,0),channel(b,side),channel(a,side),side>0?'#ac7947':'#896039',M.plank);
                m.quad(channel(a,side),channel(b,side),channel(b,side,-.058),channel(a,side,-.058),bark,M.plank);
                m.quad(channel(a,side,-.058),channel(b,side,-.058),channel(b,0,-.06),channel(a,0,-.06),bark,M.plank);
              }
              seg(channel(.21,side),channel(.981,side),.007,bronze,.006,M.metal,5);
              const at=channel(.691,side,-.037);
              seg(p(.516,.132*side,.646),at,.019,oak,.013,M.plank,6);
            }
            m.quad(channel(1,-1),channel(1,1),channel(1,1,-.062),channel(1,-1,-.062),ash,M.plank);
            break;
          }
          case 'herb':
            for(const side of [-1,1]){
              tiedPost(side*.65,0,2.66);
              seg(p(side*.65,.419,-.32),p(side*.65,0,1.376),.066,bark,.05,M.bark);
            }
            seg(p(-.79,0,2.497),p(.79,0,2.497),.052,oak,.047,M.plank);
            // 倒挂的茶叶要看得见扎口和垂下来的花。每绺的茎、长度、叶边和花色略有差异，
            // 叶片沿着折脊向下翻，避免挂架下出现整排相叠的硬绿块。
            for(const side of [-1,1]){
              const x=side*.65;
              seg(p(x,.01,2.058),p(x*.409,0,2.516),.029,bark,.033,M.plank);
              for(let n=0;n<4;n++){
                const d=(.616+.023*n)*side;
                path(a=>p(d,.068*cos(TAU*a),2.491+.147*sin(TAU*a)),10,.009,n===2?shade:rope,M.cloth,3);
              }
            }
            for(let j=-2;j<=2;j++){
              const x=j*.257+.012*sin(7.12*j),z=1.955+.139*sin(j*7.32+.278),sign=j%2?-1:1;
              const knot=p(x,.039,z+.027);
              seg(p(x-.038,.023,2.557),knot,.009,rope,.015,M.cloth,4);
              seg(p(x+.047,-.026,2.579),knot,.012,ash,.013,M.cloth,4);
              for(let n=0;n<3;n++)column(x,.039,z-.028+.037*n,z+.012+.037*n,
                n===1?.057:.044,.041,n===1?j%2?clay:linen:rope,M.cloth,8,false);
              for(let n=0;n<3;n++){
                const a=n*TAU/3+.723*j+.411,dx=.088*cos(a),dy=.124*sin(a);
                const h=z-.771+.167*sin(3.562*n+2.378*j),D=.037*sign;
                const stem=(t,w=0,v=0)=>p(x+t*dx+D*t*t-w*sin(a),.039+dy*t+.074*t*t+w*cos(a),z+t*(h-z)+v);
                seg(knot,stem(.511),.012,j%2?rope:moss,.009,M.leaf,4);
                seg(stem(.511),stem(1),.011,moss,.006,M.leaf,4);
                for(let r=0;r<3;r++){
                  const d=(r%2?-1:1)*sign,l=.195+.181*r+.057*n;
                  const J=stem(l),A=stem(l+.183,d*.047,.055),B=stem(l+.208,d*.107,.015);
                  const T=stem(l+.381,d*.133,-.084),C=stem(l+.19,d*.069,-.026);
                  const face=j%2?'#798753':'#62846a',line=r%2?'#3e6654':'#666739';
                  m.tri(J,A,C,face,M.leaf);m.tri(A,T,C,face,M.leaf);
                  m.tri(B,J,C,line,M.leaf);m.tri(B,C,T,line,M.leaf);
                }
                flower(x+dx+D,.113+dy,h,.062+.016*((n+j+2)%2),n===2?linen:j%2?petals[3]:'#a79db9');
              }
            }
            break;
          case 'stove':{
            // 错缝砂岩炉台。石脚埋入背坡，正面留出接茶的凹槽。
            const grout='#514947',slate=['#958371','#857766','#726760','#887467','#997e66','#736c64'];
            column(0,0,-stoveLift-.71,.256,.704,.597,grout,M.rock,16);
            for(let j=0;j<6;j++){
              const n=j%2?10:9,step=TAU/n;
              for(let i=0;i<n;i++){
                const a=i*step+j*.33,A=a+step-.016;
                const r=.78-j*.024+.032*cos(4*i+j);
                const z=.27-(6-j)*.53;
                const c=slate[(i*7+j*5+Math.floor(i*.27))%6];
                const face=(t,h,k=0)=>polar(r+k,t,z+h);
                for(const t of [a,(a+A)/2]){
                  const v=t+(A-a)/2;
                  m.quad(face(t,0,-.016),face(v,0,-.016),face(v,.446),face(t,.446),c,M.rock);
                  m.quad(face(t,.446),face(v,.446),face(v,.507,-.031),face(t,.507,-.031),'#af9984',M.rock);
                  m.quad(face(t,.507,-.031),face(v,.507,-.031),face(v,.507,-.153),face(t,.507,-.153),c,M.rock);
                }
                for(const t of [a,A])m.quad(face(t,0,-.143),face(t,0,-.016),face(t,.447),face(t,.484,-.146),grout,M.stone);
              }
            }
            column(0,0,.222,.361,.696,.744,'#605653',M.stone,16);
            column(0,0,.361,.487,.747,.733,'#837a70',M.stone,16);
            column(0,0,.487,.563,.731,.695,'#9d9186',M.stone,16);
            for(let k=0;k<16;k++){
              const a=k*2.4,Q=polar(.827+.097*sin(a*4.5),a,-stoveLift);
              Q[2]=floor(Q[0],Q[1])+.036;
              bead(Q,.089+.04*sin(3.89*k),.249,k%2?slate[k%6]:shade,M.rock,6);
              if(o.snow&&k%3===1)bead([Q[0],Q[1],Q[2]+.188],.07,.097,'#dcddd8',M.snow,6);
            }
            // 垒石隔火，壶下架三足，提耳朝后避开投花和接茶的手。
            const brass='#b27d4d',lip='#cb9f63',dark='#594738',patina='#54736a';
            for(let j=0;j<10;j++){
              const a=j*TAU/10;
              const q=polar(.531+.046*sin(8.39*j),a,.628+.062*sin(4.598*j));
              bead(q,.206+.03*sin(17.88*j),.346+.074*cos(37.5*j),j%2?stone:'#74675c',M.rock);
              seg(polar(.463,a,.694),polar(.179,a+.125,.862),.061,j%2?dark:bark,.049,M.bark);
            }
            for(let j=0;j<3;j++){
              const a=TAU*(j+.25)/3;
              seg(polar(.416,a,.646),polar(.329,a,1.189),.042,iron,.054,M.metal);
              bead(polar(.401,a,.718),.063,.064,brass,M.metal);
            }
            // 黄铜箍、覆绿铜身和敞口。内壁保留厚度，茶汤在铰盖下。
            const shell=[[.941,0,iron],[.99,.268,iron],[1.093,.374,iron],[1.139,.418,brass],[1.247,.446,dark],
              [1.412,.481,patina],[1.643,.473,jade],[1.803,.441,patina],[1.839,.453,brass],
              [1.886,.434,lip],[1.938,.371,brass],[1.998,.333,dark],[2.049,.331,brass],
              [2.073,.355,lip],[2.101,.352,brass],[2.099,.311,lip],[2.026,.309,dark],[1.969,.338,iron],
              [1.771,.397,iron],[1.339,.401,dark],[1.16,.321,dark],[1.132,0,dark]];
            vessel(shell,26,true);
            for(const side of [-1,1]){
              const at=(t)=>p(side*(.399+.259*sin(PI*t)),-.161-.042*sin(PI*t),1.523+.248*cos(PI*t));
              path(at,11,.033,brass,M.metal,6);
              path(t=>at(.257+.486*t),7,.046,bark,M.bark,7);
              for(let j=0;j<4;j++)bead(at(.288+j*.144),.048,.078,j===1?brass:ash,M.bark,6);
              for(const j of [0,1])bead(at(j),.079,.168,dark,M.metal);
            }
            // 盖的转轴和盖钮同源。暗色层遮去远景的盖缝。
            seg(p(-.147,-.349,2.089),p(.147,-.349,2.089),.033,iron,.033,M.metal);
            for(const x of [-.115,.115])bead(p(x,-.349,2.09),.041,.107,lip,M.metal,7);
            // 下置铜龙头从水线下放茶，回弯的管口旁有弹簧阀和木压柄。
            const [vx,vy,vz]=teaValve;
            faucet(null,true);
            // 弯铜管旁的短压杆从侧面进水。排气销和木柄在同一根轴线上转动。
            seg(p(.254,.319,1.586),p(vx,vy,1.596),.042,brass,.031,M.metal,10);
            seg(p(.352,.476,1.588),p(.382,.523,1.59),.048,lip,.048,M.metal,10);
            seg(p(...teaJoint),p(.414,.573,1.591),.022,'#855439',.026,M.metal,8);
            column(vx,vy,1.493,vz,.06,.048,'#855439',M.metal,10);
            for(const h of [1.507,1.665,1.731])column(vx,vy,h,h+.035,.064,.063,lip,M.metal,10);
            break;
          }
          case 'sun':case 'moon':case 'star':{
            plate(.773,.31,stone);
            // 盘面由燧石、珐琅和黄铜包边组成。平视和俯视都能分辨镶进轴心的日月星。
            const enamel=['#484454','#384f63','#383c56'][i],brass='#ce9e5a',light='#f1d090',silver='#d7dace',deep='#564235';
            lathe(0,0,[[.27,.54],[.406,.47,bronze],[.668,.362,stone],[1.24,.256,stone],
              [1.41,.553,bronze],[1.653,.771,iron],[1.695,.792,'#855838'],[1.754,.784,brass],
              [1.777,.771,deep],[1.795,.732,brass],[1.797,.721,enamel]],M.metal,32);
            const ring=(r,w,h,c)=>{
              for(let j=0;j<48;j++){
                const a=j*TAU/48,b=(j+1)*TAU/48;
                m.quad(polar(r,a,h),polar(r+w,a,h),polar(r+w,b,h),polar(r,b,h),c,M.metal);
              }
            };
            for(const r of [.281,.483,.571,.696])ring(r,.0063,1.806,r===.483?'#798b91':'#a77d47');
            for(let j=0;j<48;j++){
              const a=TAU*j/48;
              if(j%12){
                const b=j%4?.621:.582,d=j%4?.011:.019;
                m.tri(polar(.692,a-d,1.81),polar(.692,a+d,1.81),polar(j%2?.658:b,a,1.81),j%4?brass:light,M.metal);
                if(j%4===0)bead(polar(.668,a,1.815),.011,.025,light,M.metal,5);
                if(j%3===0){
                  const r=.361+.052*cos(j*2.439);
                  for(const t of [-1,1])m.tri(polar(r+.023*t,a,1.809),polar(r,a-.047,1.809),polar(r,a+.042,1.809),silver,M.metal);
                }
                continue;
              }
              const tone=[['#657654','#9daa71'],['#a17447','#d3aa62'],['#904632','#c36b4f'],['#66869c','#a0bec7']][j/12];
              const badge=(r,b,z)=>polar(.726+r,a+b,z);
              const X=badge(-.238,0,1.813),Y=badge(-.077,-.041,1.813),Z=badge(-.077,.041,1.813),Q=badge(-.048,0,1.856);
              m.tri(X,Q,Z,light,M.metal).tri(X,Y,Q,brass,M.metal);
              const at=(k,r,z)=>badge(r*cos(PI*k/4),r*1.323*sin(PI*k/4),z);
              for(let b=0;b<8;b++){
                const c=b%3===1?tone[1]:tone[0];
                m.quad(at(b,.061,1.811),at(b+1,.061,1.811),at(b+1,.052,1.84),at(b,.052,1.84),b%2?brass:light,M.metal);
                m.tri(at(b,.052,1.84),at(b+1,.052,1.84),badge(-.006,.007,1.937),c,M.metal);
              }
            }
            lathe(0,0,[[1.797,.247],[1.84,.246,'#6f4634'],[1.88,.234,brass],[1.89,.217,'#263443']],M.metal,24);
            ring(.221,.008,1.903,light);
            if(k==='moon'){
              // 珍珠母月牙用两道偏心弧线收尖。小星和月牙之间能看见底板。
              const arc=(a,w)=>p(.077-.255*cos(a)*w,.177*sin(a),1.904+.06*cos(a)*(w>.71?.36:1));
              for(let j=0;j<17;j++){
                const a=(j/17-.5)*PI,b=((j+1)/17-.5)*PI;
                const A=arc(a,1),B=arc(b,1),C=arc(b,.44),D=arc(a,.44);
                const c=j%4?'#dfdfcc':'#d6dfd7';
                if(j!==16)m.tri(A,C,B,c,M.metal);
                if(j)m.tri(A,D,C,silver,M.metal);
              }
              for(let n=0;n<4;n++){
                const mark=(t,q)=>p(.086+.053*q*cos(t),.026+.068*q*sin(t),1.93);
                const a=PI*n/2;
                m.tri(mark(a-.785,.396),mark(a,1),mark(a+.785,.396),light,M.metal);
                m.tri(mark(a-.785,.396),mark(a+.785,.396),p(.086,.026,1.956),silver,M.metal);
              }
            }else{
              const day=k==='sun',n=day?12:8;
              for(let j=0;j<n;j++){
                const a=j*TAU/n,R=j%2?.143:.208;
                const A=polar(day?.068:.053,a-PI/n,1.906),B=polar(day?.068:.053,a+PI/n,1.906);
                const tip=polar(R,a+(day?.127:0),1.917),root=p(0,0,day?1.953:2.053);
                m.tri(A,tip,root,day?'#d59446':'#acc7ce',M.metal).tri(root,tip,B,day?light:silver,M.metal);
              }
              if(day)bead(p(0,0,1.927),.084,.179,'#f2b450',M.metal,14);
            }
          }break;
        }
        const picked=gathering[k];
        if(picked&&!picked[3]&&k!=='basket'){
          const [x,reach,h]=picked,y=reach-.218;
          const tip=['grain','wind'].includes(k)?ash:k==='stump'||k==='cone'?bark:k==='herb'?rope:jade;
          const stem=k==='wind'?.028:.022;
          const low=h-.102;
          // 保留可捏的一小段细梗。手掌只能压住细梗，花冠、果壳和粗枝收在手指前方。
          const grasp=reach-.083;
          seg(p(x,y,low),p(x,grasp,h+.076),stem,tip,stem,M.flat,6);
          seg(p(x,grasp,h+.076),p(x,grasp,h-.104),stem,tip,stem*.81,M.flat,6);
          if(k==='stump'){
            // 木瘤正好托住下一颗橡实或卷起的蕨芽。
            seg(p(x,.235,1.437),p(x,y,1.558),.105,bark,.068,M.bark);
            bead(p(x,y,1.542),.092,.154,oak,M.plank);
          }else if(k==='grain'){
            // 谷袋口插着一把木铲，麦粒顺着量斗回到袋里。
            const end=p(x,.153,1.243);
            seg(end,p(x,y,h+.076),.038,oak,.032,M.plank,9);
            seg(p(x,y-.121,h-.198),p(x,y-.102,h-.168),.048,bronze,.047,M.metal,10);
            bead(end,.142,.187,ash,M.plank,9);
            for(let j=0;j<7;j++)bead(p(x+.094*cos(j*2.43),.159+.082*sin(j*2.43),1.411),.027,.073,linen,M.soil,6);
          }else if(k==='wind'){
            // 观测架的读风针和下面的铜拉环共用同一根绞索。
            seg(p(.04,.183,2.163),p(x,y-.073,2.164),.033,bark,.042,M.plank);
            path(q=>p(x+.082*cos(q*TAU),y-.092+.097*sin(q*TAU),h-.079+.137*sin(q*TAU)),13,.017,bronze,M.metal);
            seg(p(x,y,h-.096),p(x,y,h+.125),.033,rope,.036,M.cloth);

             }else if(k==='cone'){
            const trunk=p(x,y-.03,h-.071);
            seg(p(.064,.134,1.334),trunk,.029,oak,.024,M.bark);
            cone(x,y-.034,h-.32,.086,4.831,.351,1.4);
          }else if(k==='herb'){
            seg(p(x,.024,2.432),p(x,y,h),.026,bark,.019,M.plank);
            seg(p(x,y,h-.106),p(x,y,h+.157),.028,moss,.023,M.leaf);
            for(const d of [-.051,.021])column(x,y,h+d,h+d+.031,.038,.039,ash,M.cloth,7);
            for(let j=0;j<3;j++){
              const u=x+.101*cos(j*2.427),v=y+.071*sin(j*2.428),z=h-.31-.129*cos(3.67*j);
              seg(p(x,y,h-.057),p(u,v,z),.009,moss,.012,M.leaf,4);
              flower(u,v,z,.094,j%2?linen:petals[3],5);
            }
          }
        }
        // 自然物不钉任务牌。能用的工具系一条褪色的红棕布结，外观从入口到工棚一致。
        if(!['shell','branch','fan','reed','pool','bed','tide','sun','moon','star','bucket'].includes(k)){
          const h=height(site)-(k==='stove'?stoveLift:0),y=['wind','flag','windmill','screen'].includes(k)?.127:k==='jar'?.647:k==='herb'?.09:k==='pipe'||k==='rain'?-.143:.483;
          const x=k==='herb'?.639:k==='pipe'||k==='rain'?.411:k==='grain'?.27:0;
          const a=p(x,y,h),b=p(x+.057,y+.034,h-.25);
          bead(a,.046,.129,'#994736',M.cloth);
          m.quad(a,p(x-.086,y+.017,h-.13),p(x-.012,y+.05,h-.579),b,clay,M.cloth);
        }
        if(!ice(id)&&!['sea','beach','desert'].includes(id)){
          for(const s of [-1,1]){
            const q=p(s*.697,-.277,0);
            herb(s*.697,-.277,floor(q[0],q[1])-base,.343,6);
          }
        }
      }else{
        // 站点的每个动作只读账本。看到摆动、产出和生长结果，不会因镜头切换再领一次。
        const distance=o.player?hypot(o.player.u-u,o.player.v-v):0;
        if(distance>28.6)continue;
        const near=distance<13.7,a=state.a[i],mature=a||state.grown?.[i]||0;
        const job=o.work?.k==='field'&&o.work.site===site?o.work:null;
        const exact=o.progress||0;
        drive(job,exact,near);
        const since=state.changed?(Date.now()-state.changed)/1000:63;
        const recent=state.last===i&&state.changed&&since>=0;
        const ease=x=>{x=max(0,min(1,x));return x*x*(3-2*x);};
        const grow=recent&&mature&&a?.117+.883*ease(since/.946):1;
        const work=job?sin(exact*PI):0;
        const other=o.work?.k==='field'&&o.work.id===id?o.work:null;
        const meshed=(other?.after?.start!=null?i+1:i-1);
        const connected=job||(id==='academy'&&other?.site.i===meshed?other:null);
        const dial=turnAt(k,connected,exact,a,i);
        const circle=(z,r,col,dw=.015,n=12,cx=0,cy=0)=>path(
          a=>p(cx+r*cos(a*TAU),cy+r*sin(a*TAU),z),n,dw,col,M.metal,4);
        const droplet=(a,b,f,tilt,clr=aqua,r=.019)=>{
          const at=a.map((q,j)=>q+f*(b[j]-q));
          at[2]+=tilt*f*(1-f);
          bead(at,r,r*3.57,clr,M.metal,5);
        };
        const bloom=(x,y,h,r,c,phase,inner)=>{
          const X=x+.059*sin(t*1.848+phase),Y=y+.023*cos(t*1.671+phase);
          seg(p(x,y,.193),p(X,Y,h),.014,jade,.009,M.leaf,5);
          const q=.64;
          leaf(x+(X-x)*q,y+(Y-y)*q,.193+(h-.193)*q,phase,.344,r>.143?moss:sprout,.477);
          flower(X,Y,h,r,c,6);
          if(inner)flower(X,Y,h+.051*r,r*.67,inner,5);
        };
        // 水中的幼鱼有自己的前进方向和尾柄，岸上的手艺点与水中繁育区共用进度。
        // 原来所有幼鱼都绕着岸线坐标打圈，浅湾陆侧甚至会露出干地。顺水底坡向找出小鱼可活动的深槽。
        const nursery=(x,y)=>{
          const dx=floor(x-.36,y)-floor(x+.36,y),dy=floor(x,y-.36)-floor(x,y+.36);
          const d=hypot(dx,dy)||1;
          return [dx/d,dy/d];
        };
        const school=(cx,cy,H,hue,count,small=false)=>{
          const loc=(x,y,h)=>[cx+x,cy+y,H+h];
          for(let j=0;j<count;j++){
            const speed=.632+.13*j,phase=t*speed+j*1.89;
            const amp=small?.119+.043*j:.41+.09*(j%3),sz=(.074+.011*(j%3))*(small?.64:1);
            const x=amp*cos(phase),y=amp*.804*sin(phase),z=small?.018*sin(phase*2):.045*sin(phase*2)+j*.05;
            const X=-sin(phase),Y=cos(phase),flit=.42*sin(t*8.95+j*3.75);
            const spot=(a,b,h)=>loc(x+sz*(X*a-Y*b),y+sz*(Y*a+X*b),z+h*sz*Z);
            const col=j&1?hue:jade;
            seg(spot(1,0,0),spot(.138,0,0),sz*.067,col,sz*.399,M.metal,7);
            seg(spot(.181,0,0),spot(-1.1,flit*.61,0),sz*.4,col,sz*.093,M.metal,7);
            m.tri(spot(-1.03,flit*.61,0),spot(-1.52,flit,-.46),spot(-1.54,flit,.46),clay,M.flat);
            if(near)for(const e of [-1,1])bead(spot(.524,.233*e,.146),.136*sz,.331*sz,shade,M.flat,4);
          }
        };
        function seedling(x,y,z,sz,fern=false){
          if(fern){
            for(let j=0;j<(near?7:4);j++){
              const a=2.411*j+.628,dx=.359*sz*cos(a),dy=.376*sz*sin(a);
              const h=sz*(1.094+.388*sin(j));
              const branch=q=>p(x+dx*q,y+dy*q,z+h*q*(1.91-1.02*q));
              path(branch,5,.012,moss,M.leaf,4);
              for(let s=2;s<8;s++)for(const k of [-1,1]){
                const b=s/8,Q=branch(b),theta=a+k*(.942+.167*cos(3.24*s));
                const R=.197*sz*(1-.791*b),c=cos(theta),d=sin(theta);
                const point=(t,w,z)=>[Q[0]+R*(c*t-d*w),Q[1]+R*(d*t+c*w),Q[2]+R*z];
                const A=point(.464,-.218,.173),B=point(.534,.214,.189),C=point(1.071,.018,.417),T=point(.477,0,.271);
                m.tri(Q,A,T,'#648545',M.leaf).tri(Q,T,B,'#7b9547',M.leaf);
                m.tri(A,C,T,s%2?sprout:moss,M.leaf).tri(T,C,B,s%2?'#7c9954':'#86a650',M.leaf);
              }
            }
            return;
          }
          const sw=.041*sz*sin(t*1.435+i),h=1.836*sz;
          const shoot=f=>[x+sz*.036*(sin(f*6+i)-sin(i))+sw*f,y+.059*sz*f,z+h*f];
          for(let j=0;j<9;j++){
            const q=j/9,d=(j+1)/9;
            seg(p(...shoot(q)),p(...shoot(d)),(.024-.018*q)*sz,j<4?bark:'#74814b',(.024-.018*d)*sz,M.bark,6);
          }
          for(let j=0;j<9;j++){
            const b=.247+.087*j,a=j*2.399+.823*i+.076*sin(t*1.379+j);
            const [X,Y,H]=shoot(b),r=sz*(.094+.056*sin(j*3.41));
            const start=[X+cos(a)*r,Y+sin(a)*r,H+.106*sz];
            seg(p(X,Y,H),p(...start),.0088*sz,moss,.006*sz,M.bark,5);
            const size=(.273+.069*cos(3.33*j))*(1.253-.375*b)*sz;
            leaf(...start,a,size,j%3?moss:sprout,.383+.267*cos(j*3.43),near);
            if(j>3&&j%2)leaf(...start,a+1.114,.616*size,sprout,.492);
            if(j===1&&near&&growth>.52){
              const q=start.slice();q[2]-=.096*sz;
              seg(p(...start),p(...q),.01,bark,.008);
              bead(p(...q),.04*sz,.115*sz,'#ab7745',M.plank,7);
              q[2]+=.064*sz;
              bead(p(...q),.045*sz,.061*sz,bark,M.plank,7);
            }
          }
          leaf(...shoot(1),i+.318,.157*sz,sprout,.887);
        }
        switch(k){
          case 'stump':{
            // 取走的那一份在手里。留在树桩上的换成下一种可以挑选的材料。
            const nut=state.load?state.load===2:state.a[1]!==1&&state.a[2]!==1;
            const ready=job?.4+.6*Math.abs(2*exact-1):1;
            const [x,reach,h]=gathering.stump,y=reach-.217;
            if(nut){
              bead(p(x,y,h-.141),.088*ready,.167*ready,'#ab7745',M.plank);
              bead(p(x,y,h-.027),.093*ready,.093*ready,bark,M.plank);
              seg(p(x,y,h-.018),p(x+.016,y,h+.158),.014,oak);
            }else seedling(x,y,1.596,.553*ready,true);
            break;
          }
          case 'bed':{
            const [X,Y,h]=gathering.bed[4],close=ease((10.7-distance)/3.9);
            // 认同一处种穴。根颈埋在覆土下，枝叶向光弯曲，避免从旁边的旧土凭空冒出来。
            if(close>0){
              const {mulch}=seedbed(i);
              // 干壳和一角旧叶埋进松土，片片从真实地面翻起，避开要落铲的中心。
              for(let j=0;j<mulch.length;j++){
                const {x,y,z,w,dx,dy,curl,c,tip}=mulch[j];
                const point=(u,v,d)=>p(x+close*(u*dx-v*dy),y+close*(u*dy+v*dx),z+close*w*d);
                const A=point(-.983,.041,-.274),B=point(.94,-.159,-.197);
                const L=point(-.167,-.43,.126),R=point(.208,.351,.244),T=point(.067,.013,.571);
                m.tri(A,L,T,c,M.soil).tri(B,T,L,tip,M.soil);
                m.tri(T,R,A,j%3?'#725035':c,M.soil).tri(B,R,T,c,M.soil);
                if(curl)m.tri(A,T,point(.114,.014,.614),'#cca163',M.soil);
              }
            }
            if(mature){
              const light=i===1;
              const root=1+growth*(.17+rain*.07+(imported?.09:0));
              const mulched=recent?ease((since-.112)/.449):1;
              const tip=p(X,Y,h+.025+.136*mulched);
              for(let j=0;j<19;j++){
                const q=a=>p(X+.235*cos(a),Y+.216*sin(a),h-.011+.019*cos(a*5));
                m.tri(tip,q(j*TAU/19),q((j+1)*TAU/19),j%5?'#714c31':'#825935',M.soil);
              }
              const size=root*grow*(light?mature===1?1.668:1.012:mature===2?1.567:1.039);
              seedling(X,Y,h-.007,size,mature===2);
              if(mature===1)for(let j=0;j<(light?4:2);j++)
                herb(.36*cos(2.399*j),.362*sin(2.399*j),.478,.318*grow);
              if(settled&&light){
                seg(p(-.298,.281,.448),p(-.285,.303,.68),.012,moss,.01,M.leaf,6);
                flower(-.285,.303,.68,.164,linen);
              }
              if(settled&&near){
                // 潮木带回的菌丝沿腐叶长成短簇，栽进背阴处的比向阳处更密。
                const count=imported?(light?3:5)+phase:phase;
                for(let j=0;j<count;j++){
                  const a=2.338*j+i,x=.43*cos(a),y=.396*sin(a),h=.637+.066*cos(3*a)+.152*growth;
                  seg(p(x,y,.458),p(x+.021,y,h),.017,linen,.022,M.flat,5);
                  fungiCap(x+.021,y,h,.047+.026*(1+.7*cos(4*j)),j+3,imported?light?'#c18c5f':'#a16e5d':ash);
                }
              }
            }
            break;
          }
          case 'rain':case 'pipe':{
            const raining=!!state.a[0],to=F.stream(state,i);
            const fed=raining&&(i<2||state.a[1]===F.stream(state,1));
            const pours=k==='rain'?raining:fed&&a===to;
            const angle=k==='rain'?.131+dial*.751:dial*PI/2;
            // 槽为纵剖的竹管。转开时留一线反光，合上时木塞正好遮住口。
            const rot=(x,y,h)=>p(x*cos(angle)-y*sin(angle),x*sin(angle)+y*cos(angle),h);
            const chute=(l,j,w=0)=>rot(l,(.095+w)*sin(j),2.155-l*.41-(.197+Z*w)*cos(j));
            if(k==='pipe'){
              for(let j=-3;j<3;j++){
                const a=j*.48,b=(j+1)*.48,lo=-.682,hi=.704;
                const c=j===-1||j===0?'#a78e51':'#c4ab6d';
                m.quad(chute(lo,a),chute(hi,a),chute(hi,b),chute(lo,b),c,M.plank);
                if(near){
                  m.quad(chute(lo,a,.017),chute(lo,b,.017),chute(hi,b,.017),chute(hi,a,.017),j%2?'#627343':'#768454',M.plank);
                  for(const x of [lo,hi])m.quad(chute(x,a),chute(x,b),chute(x,b,.017),chute(x,a,.017),linen,M.plank);
                }
              }
              for(const s of [-1,1]){
                const a=s*1.44;
                seg(chute(-.683,a,.008),chute(.703,a,.008),.011,rope,.009,M.plank,6);
                if(near)for(let j=0;j<7;j++){
                  const x=-.604+.186*j,b=.587+.369*cos(j*2.131);
                  seg(chute(x,b*s,-.003),chute(x+.111,b*s,-.002),.0036,j%2?'#b19e5d':'#928347',.001,M.plank,3);
                }
              }
              for(let j=0;j<3;j++){
                const x=.647-.588*j;
                path(q=>chute(x,(q-.5)*2.96,.021),7,.016,bark,M.cloth,4);
                if(near)path(q=>chute(x-.023,(q-.5)*2.96,.019),7,.014,rope,M.cloth,4);
              }
              seg(p(0,-.21,2.674),p(0,0,1.995),.047,iron);
              if(pours){
                const F=x=>rot(x,0,2.036-x*.41);
                path(q=>F(-.67+1.36*q),5,.038,aqua,M.metal,5);
                for(let j=0;j<7;j++){
                  const a=(t*1.319+j/7)%1;
                  droplet(F(.687),rot(.855,.016,.409),a,.147,foam,.023);
                }
                if(settled){
                  const growing=!chosen||chosen===i,moist=.86+growth*(.24+.16*rain+(imported?.125:0));
                  if(growing)for(let j=-1;j<2;j++){
                    const h=.892+(.562*grow+.22*sin(j))*moist;
                    bloom(-.429+.122*j,.282,h,.169*grow*moist,i===1?'#ca805a':'#aa7286',j,linen);
                  }
                  if(near&&growing)for(let j=0;j<phase+2;j++){
                    const a=3.16+j*.426;
                    leaf(.472*cos(a),.465*sin(a),.257+growth*.286,a,.528*moist,j%2?jade:moss,.765);
                  }
                  if(imported&&near)for(let j=-2;j<=2;j++){
                    const x=.078*j-.454;
                    seg(p(x,-.033,.171),p(x+.01,.399,.252),.024,j%2?rope:ash,.021,M.cloth,4);
                    seg(p(-.62,.177+.088*j,.252),p(-.293,.163+.088*j,.248),.014,oak,.016,M.cloth,4);
                  }
                }
              }else{
                const l=to*PI/2;
                bead(p(.387*cos(l),.387*sin(l),1.221),.059,.081,linen,M.cloth,6);
              }
            }else{
              const op=curve(dial),len=near?5:3;
              const catchment=(a,x,e)=>{
                // 朝人一侧的叶片更短，舒展时给握柄、鼻尖和手腕留出空间。
              const reach=.215+op*(.538-.406*Math.max(0,sin(a)));
                const span=x*x;
                const r=.344+reach*x+.038*sin(PI*x)-.024*e*e;
                const twist=.096*x+.037*sin(a*3.711)*x;
                const theta=a+twist+e*(.435+.052*sin(PI*x)-.396*span*span);
                const z=3.114+(1.024-.716*op)*x+(.282-.178*op)*span+.171*e*e*(.216+sin(x*2.982))+
                  .19*op*span+.099*span*sin(a*2.316)+.025*span*sin(t*1.271+a);
                return polar(r,theta,z);
              };
              for(let j=0;j<7;j++){
                const a=j*TAU/7;
                const tip=(x,q=0)=>catchment(a,x,q);
                const colors=j%3===0?['#355c48','#66814a','#91a35d']:j%3===1?['#33554a','#537c51','#859964']:['#324e42','#6b8655','#a6a761'];
                for(let b=0;b<len;b++){
                  const x=b/len,q=(b+1)/len;
                  for(let side of [-1,1]){
                    const shade=b===0?0:b>=len-1?2:1;
                    m.quad(tip(x,0),tip(q,0),tip(q,side),tip(x,side),colors[shade],M.leaf);
                    if(near&&b>=1&&b<len-1){
                      seg(tip(x,.065*side),tip(x+.149,.861*side),.0067,'#9da169',.0045,M.leaf,3);
                    }
                  }
                  if(near)seg(tip(x),tip(q),.0146,b===len-1?'#c1b86e':'#91995c',.0102,M.plank,4);
                }
                if(near&&op>.07){
                  const q=(t*.763+.164*j)%1,h=tip(.86*(1-q));
                  const beadR=.02+.01*sin(PI*q);
                  bead([h[0],h[1],h[2]+.05],beadR,.064,'#b7cec7',M.metal,6);
                }
              }
              if(pours&&near){
                column(0,0,2.859,2.886,.162,.184,'#486967',M.flat,14);
                circle(2.898,.112+.034*sin(4*t),'#9ab2a2',.005,10);
              }
              seg(p(-.392,-.043,2.149),p(.314,.01,2.237),.054,bronze);
              column(0,0,2.225,2.662,.082,.078,bronze,M.metal,8);
              const stop=p(.286*cos(angle),.286*sin(angle),2.163);
              seg(p(0,0,2.163),stop,.051,bronze);
              bead(stop,.062,.164,clay,M.plank);
              if(pours)path(q=>p(.009*sin(q*10+t),.018*q,2.179-q*.963),7,.027,aqua,M.metal,6);
            }
            if(fed){
              column(0,0,1.184,1.222,.377,.362,blue,M.metal,13);
              if(near)circle(1.238,.119+.152*((t*.866)%1),foam,.006);
            }
            break;
          }
          case 'jar':{
            const inUse=o.work?.after&&o.work.k==='field'&&o.work.id===id?o.work:null;
            const toUse=s=>(s.a[1]||0)+(s.a[2]||0)+(s.load||0);
            const amount=inUse?toUse(inUse)+min(1,waterMotion(inUse,exact).f)*(toUse(inUse.after)-toUse(inUse)):toUse(state);
            const z=2.184-.115*amount,r=.443+min(.088,(2.184-z)*.178);
            const at=(a,t,h)=>polar(r*t,a,z+h),middle=p(0,0,z-.027);
            const nearWave=.006+.017*work;
            for(let j=0;j<19;j++){
              const a=TAU*j/19,b=TAU*(j+1)/19,h=a=>nearWave*sin(3*a+t*1.47);
              m.triN(middle,at(a,1.031,h(a)),at(b,1.031,h(b)),[0,0,1],[0,0,1],[0,0,1],
                '#476766','#72928b','#72928b',M.metal);
            }
            if(near){
              const f=(t*.591)%1;
              for(let j=0;j<5;j++){
                const a=-.343+.229*j-.109*sin(t*1.221),rr=.784-.143*f;
                seg(at(a,rr,.008),at(a+.134,rr,.011),.006,j===2?foam:aqua,.004,M.metal,4);
              }
              if(job&&work>.194)circle(z+.028,r*(.21+.631*exact),foam,.008);
            }
            break;
          }
          case 'pool':case 'tide':{
            const seen=job?waterMotion(job,exact).ground:a;
            const ebb=growth*(.26+sun*.27)*(1-rain)*(imported?.51:1);
            const level=k==='tide'?.63+.37*tide:seen*(1-ebb)/(i===1?1:2),r=k==='tide'?.603:i===1?.546:.748;
            if(k==='tide'&&imported){
              const Y=-.393;
              seg(p(.321,Y,.441),p(.321,Y,1.731),.048,ash,.042,M.plank);
              for(let j=0;j<8;j++)seg(p(.29,Y+.036,.792+.098*j),p(j%2?.334:.386,Y+.049,.792+.098*j),.009,bark);
              const h=.813+tide*.674;
              column(.321,Y,h-.03,h+.04,.065,.064,clay,M.metal,7);
            }
            if(level){
              // 水色从背光岩缝、深涡到向阳浅滩渐变。水域仍按当天真正余水收缩，
              // 使用流水材质承接场景的天空、风纹和太阳反射，避免把整洼画成金属薄片。
              const z=.491+.156*level,spread=r*(.341+.662*level**.611);
              const salt=k==='tide',close=ease((10.7-distance)/3.9);
              const shared=[0,0,1],night=salt?[.219,.411,.447]:[.231,.396,.377];
              const shallow=salt?[.564,.759,.687]:[.698,.685,.457];
              const deep=salt?[.312,.591,.586]:[.337,.553,.513];
              const middle={q:p(0,0,z-.002),n:shared,c:deep};
              const arc=a=>.979+.046*sin(4*a)+.066*cos(3*a+.917);
              const slope=(a,d)=>{
                const s=sin(a*3+.743),e=cos(2*a-.617),wave=sin(5*a-.516*t);
                const sharp=sin(13*a+.514*t)*cos(4*a+.719);
                const edge=d>.92?1:d>.7?.812+.102*s+.068*e:.376+.094*e;
                const bank=edge*arc(a),v=cos(a),w=sin(a);
                const glitter=.718+.198*e+.22*s+.13*sharp;
                const sand=edge**3*max(.144,min(1.13,glitter))*(.792+.201*wave);
                // 槽口和两侧的岩隙映在水里，最深的地方始终留到滴水正下方。
                const leaf=sin(2.26+3*a);
                const shade=curve(.361+.41*leaf+.29*sin(9*a-.211*t)+.08*sharp)*edge*edge;
                const c=deep.map((v,k)=>v+(shallow[k]-v)*sand+(night[k]-v)*shade);
                const h=z+.0027*wave*edge+.0018*sharp;
                const n=[.037*s+.016*sharp,-.033*wave+.028*sharp,1];
                return {q:p(spread*bank*v,spread*bank*w,h),n,c};
              };
              const waterTri=(a,b,c)=>m.triN(a.q,b.q,c.q,a.n,b.n,c.n,a.c,b.c,c.c,M.water);
              const rim=near?36:24;
              const edges=a=>[slope(a,.4),slope(a,.8),slope(a,1)];
              let prev=edges(0);
              for(let j=0;j<rim;j++){
                const a=j*TAU/rim,b=(j+1)*TAU/rim,next=edges(b);
                waterTri(middle,prev[0],next[0]);
                for(let h=1;h<3;h++){
                  waterTri(prev[h-1],prev[h],next[h]);
                  waterTri(prev[h-1],next[h],next[h-1]);
                }
                const A=prev[2].q,B=next[2].q;
                m.quad(A,B,polar(spread*arc(b),b,.452),polar(spread*arc(a),a,.452),salt?'#556f68':'#655e45',M.flat);
                if(close>0){
                  const rimLight=(q,theta,side)=>{
                    const line=close*.023*max(0,sin(4*theta+.44*t)+.476*cos(theta*11)+.294);
                    const radius=side?1-line:.999;
                    return [middle.q[0]+(q[0]-middle.q[0])*radius,middle.q[1]+(q[1]-middle.q[1])*radius,q[2]+.006];
                  };
                  const C=rimLight(A,a,true),D=rimLight(B,b,true);
                  m.quad(rimLight(A,a,false),rimLight(B,b,false),D,C,salt?'#9fbdaa':'#9eb792',M.water);
                }
                prev=next;
              }
              if(close>0){
                // 间断的浅滩亮线在石缝前收窄。留出中心，让一桶水的落点和竹槽滴水清晰可辨。
                for(let j=0;j<7;j++){
                  const a=1.031*j+.132*sin(j*4.37)+.046*cos(t*.539+j);
                  const r=.642+.156*cos(j*3.14-.719)+.037*sin(t*.91+j);
                  const span=.239+.164*sin(j*2.211);
                  const width=close*.022*(.69+.52*cos(.893*t+j));
                  const at=(f,side)=>{
                    const u=a+span*f,d=r+.036*sin(4*u-.671*t)+.019*cos(11*u+.739*t);
                    return polar(spread*arc(u)*(d+sin(PI*f)*width*side),u,z+.008+.003*f);
                  };
                  const c=j%3?'#afc6a7':'#bccdb6';
                  let l=at(0,0),v=l;
                  for(let i=1;i<=5;i++){
                    const A=at(i*.2,0),B=at(i*.2,1);
                    if(i>1)m.tri(l,v,B,c,M.flat);
                    if(i<5)m.tri(l,B,A,c,M.flat);
                    l=A;v=B;
                  }
                }
                if(!salt&&settled&&rain<.83){
                  // 溢进来的枯叶顺岸打转，低水位退向泥面，叶脉凸在叶面上。
                  const a=.582+.29*sin(.234*t)+.18*i;
                  const radius=spread*arc(a)*(.759+.039*cos(t*.54)),b=a+.826+.149*sin(.311*t);
                  const size=min(.237*spread,.133)*close,ox=radius*cos(a),oy=radius*sin(a);
                  const blade=(q,side)=>{
                    const w=sin(PI*q),u=(q-.57)*size,v=w*size*(side*.198+.043);
                    return p(ox+u*cos(b)-v*sin(b),oy+u*sin(b)+v*cos(b),z+.016+.019*w*(1-.723*Math.abs(side)));
                  };
                  for(const side of [-1,1])for(let j=0;j<5;j++){
                    const u=j*.2,v=u+.2,c=j<3?side<0?'#9b8950':'#b5a15d':'#c3aa65';
                    if(j)m.tri(blade(u,side),blade(u,0),blade(v,0),c,M.flat);
                    if(j<4)m.tri(blade(u,side),blade(v,0),blade(v,side),c,M.flat);
                  }
                  const point=blade(.18,0);
                  m.tri(blade(-.223,0),point,blade(.083,.42),'#786039',M.flat);
                }
              }
              if(near){
                const hit=job&&waterMotion(job,exact).pour&&exact>=.39&&exact<=.917;
                const phase=hit?((exact-.39)*3.147)%1:(t*.693)%1;
                ripples(0,0,z+.006,spread,phase,hit);
                if(hit){
                  ripples(0,0,z+.006,spread,(phase+.529)%1,true);
                  for(let j=0;j<4;j++){
                    const a=2.39*j,f=(phase+.324*j)%1;
                    const L=polar(.046+.099*f,a,z+.168*sin(PI*f)),B=polar(.049+.099*f,a+.146,z+.173*sin(PI*f));
                    m.tri(L,B,polar(.064+.114*f,a,z+.193*sin(PI*f)),'#c1d3ba',M.metal);
                  }
                }
              }
              if(k==='pool'&&settled){
                herb(-.627,.245,.281,.46);herb(.622,.043,.348,.397);
                if(i===2){
                  seedling(-.614,-.411,.415,.47+level*.346+growth*.252);
                  if(imported&&near){
                    // 从雨林带来的半竹槽靠叉架坐在石洼边。湿泥托住进水端，滴水从收窄的槽底落下。
                    const lip=(q,a,outer=0)=>{
                      const d=.081+.013*(1-q)+outer;
                      const u=.192-.113*q+.013*sin(PI*q);
                      return p(u+d*sin(a),-.956+.579*q,1.156-.208*q-Z*d*cos(a));
                    };
                    for(let j=0;j<10;j++){
                      const a=(j-5)*PI/10,b=(j-4)*PI/10;
                      m.quad(lip(0,a),lip(0,b),lip(1,b),lip(1,a),j%3?'#aaa267':'#998b59',M.plank);
                      m.quad(lip(0,b,.014),lip(0,a,.014),lip(1,a,.014),lip(1,b,.014),j%2?'#73773c':'#8c8848',M.plank);
                      for(const end of [0,1])m.quad(lip(end,a),lip(end,b),lip(end,b,.014),lip(end,a,.014),'#d0b981',M.flat);
                    }
                    for(const a of [-PI/2,PI/2])m.quad(lip(0,a),lip(1,a),lip(1,a,.014),lip(0,a,.014),'#e4c98b',M.flat);
                    for(const side of [-1,1]){
                      const X=.158+.129*side;
                      seg(p(X,-.782,.302),p(X,-.782,1.209),.023,oak,.015,M.bark,6);
                      seg(p(.158-.11*side,-.785,.734),p(X,-.766,.838),.023,oak,.019,M.bark,6);
                    }
                    for(let j=0;j<3;j++){
                      const q=.293+j*.037;
                      const loop=a=>lip(q,TAU*a,.02);
                      path(loop,13,.007,j===1?bark:rope,M.cloth,4);
                    }
                    const flow=q=>lip(q,0,-.009);
                    for(let j=0;j<6;j++){
                      const f=j/6;
                      m.quad(lip(f,-.36,-.005),lip(f,.36,-.005),lip(f+.166,.36,-.005),lip(f+.166,-.36,-.005),
                        j%2?'#86a397':'#8faa96',M.metal);
                    }
                    const drop=flow(1),height=base+z+.008;
                    const pulse=(t*.779)%1;
                    bead([drop[0],drop[1],drop[2]+(height-drop[2])*pulse*pulse],.009,.029,foam,M.metal,5);
                    ripples(.079,-.377,z+.011,.132,pulse);
                  }
                }else if(sun>.047&&rain<.8){
                  // 幼雀只在浅洼有水时下来。两爪落在石沿，胸腹托住头，成对的尾羽从翅下收尖。
                  const b=ease(.27+.72*sin(t*2.09+i)),x=.189,y=-.532;
                  const pt=(u,v,z)=>p(x+u,y+v,z),head=1.216-b*.251;
                  bead(pt(0,.016,.986),.132,.261,'#b37a4e',M.cloth,9);
                  bead(pt(0,.057,.943),.114,.201,'#dfbe80',M.cloth,8);
                  bead(pt(0,.119+.04*b,head),.104,.252,'#86573c',M.cloth,8);
                  seg(pt(0,.199+.04*b,head-.027),pt(0,.309+.039*b,head-.035-b*.287),.039,shade,.007);
                  for(const side of [-1,1]){
                    const s=.056*side;
                    bead(pt(.074*side,.141+.04*b,head-.023),.037,.102,linen,M.cloth,7);
                    bead(pt(.071*side,.187+.04*b,head+.036),.019,.048,'#362c2b',M.flat,6);
                    seg(pt(s,.013,.639),pt(s,-.027,.863),.009,bark);
                    seg(pt(s,-.011,.689),pt(s,.093,.653),.009,bark,.006);
                    seg(pt(s*1.67,-.162,1.066),pt(s*1.77,.026,1.018),.016,shade,.059,M.cloth);
                    m.quad(pt(s*.32,-.035,1.056),pt(s*1.61,-.092,1.026),
                      pt(s*1.41,-.331,1.197+.05*b),pt(s*.53,-.342,1.157+.05*b),shade,M.cloth);
                  }
                }
              }
            }
            break;
          }
          case 'screen':case 'flag':case 'windmill':case 'wind':{
            const target=F.heading(state,i),aligned=k==='screen'?a===target:a===target+1;
            const turns=k==='wind'?state.key:dial;
            // 局部 -Y 是旗尖。北方在世界坐标的 -V 方向，避免指南针与旗尖相差四分之一圈。
            const ang=turns*PI/2-sa0;
          // 把风轮与旗尾架到操作人的头顶以上。刻盘上保留一枚同向的铜箭，不必松开手去看高处。
          const lift=vaneLift;
          const r=(x,y,z)=>p(x*cos(ang)-y*sin(ang),x*sin(ang)+y*cos(ang),z+lift);
          const pulse=t*.872+1.174*i;
          if(k==='wind'){
            const arrow=(x,y,h=2.441)=>r(x,y,h-lift);
            const tail=arrow(0,.32),tip=arrow(0,-.379);
            const mid=arrow(.011,-.192,2.493);
            for(const s of [-1,1]){
              const shoulder=arrow(s*.099,-.16),notch=arrow(s*.029,-.208);
              m.tri(mid,tip,shoulder,s===1?'#ebbd72':'#c48946',M.metal)
                .tri(mid,shoulder,notch,'#976838',M.metal);
              m.tri(tail,arrow(s*.073,.229),arrow(0,.122),s>0?'#60888c':'#49737b',M.metal);
            }
            seg(arrow(0,-.237),arrow(0,.252),.018,'#c48752',.017,M.metal);
            column(0,0,2.397,2.481,.121,.116,bronze,M.metal,15,false);
          }
          if(k==='flag'||k==='windmill'){
            const Z0=(k==='flag'?2.311:2.217)+.097;
            const tip=(x,y)=>r(x,y,Z0-lift);
            m.tri(tip(-.084,-.165),tip(0,-.362),tip(.084,-.165),clay,M.metal);
            seg(tip(0,-.194),tip(0,.186),.021,clay,.014,M.metal);
            const a=(target-1)*PI/2-sa0;
            m.tri(polar(.348,a-.177,Z0-.006),polar(.452,a,Z0-.015),polar(.348,a+.177,Z0-.006),
              aligned?'#ffdaa1':'#a4c7b2',aligned?M.glow:M.metal);
            if(id==='antarctic'){
              // 潮样校正的浮尺刻度在观测架对岸也能看见。顺着旗尖留下有间隔的脚印。
              const q=-.222,mark=.932+(i===1?tide:1-tide)*.698;
              if(imported){
                for(let j=0;j<8;j++)seg(p(q*.11,.122,.938+.096*j),p(j%2?.046:.081,.116,.938+.096*j),.008,linen);
                column(0,0,mark,mark+.043,.139,.139,clay,M.metal,10);
              }
              if(settled&&near){
                for(let j=0;j<4+phase;j++){
                  const d=.79+j*.344,s=j%2?-1:1,c=cos(a),v=sin(a);
                  const foot=(x,y)=>{
                    const q=p(c*(d+y)-v*x,v*(d+y)+c*x,0);
                    return [q[0],q[1],floor(q[0],q[1])+.018];
                  };
                  const root=foot(.106*s,0);
                  if(wet!=null&&root[2]<wet+.033)break;
                  for(let l=-1;l<2;l++){
                    const x=.106*s+l*.043;
                    m.tri(root,foot(x-.021,.119-.015*l*l),foot(x+.029,.135-.016*l*l),'#7994a2',M.flat);
                  }
                }
              }
            }
          }
            if(k==='screen'){
              // 织好的一整面芦帘绕轴摆动。相同帘面只计算一遍节疤、绑带和切口。
              const curtain=(piece,r)=>{
                const seg=(a,b,r,col,R,mat,n=6)=>piece.stem(a,b,r,R,col,mat,n);
                // 每根芦苇都在横向织带之间，偏斜、截口和被晒白的苇节各自不同。
                const knot=(j,h)=>.142+.031*cos(3.861*j+h*2.21)+.006*cos(.9*j);
                for(let j=-6;j<=6;j++){
                  const x=.119*j,top=3.183+.113*cos(2.377*j)+.039*j/6;
                  const bottom=1.017+.037*sin(j*3.77),y0=knot(j,1.231),y1=knot(j,2.918);
                  const radius=.049+.004*sin(3.843*j);
                  const reed=h=>r(x,y0+(y1-y0)*(h-bottom)/(top-bottom),h);
                  const cut=j%3?'#ba8d52':'#c3a16d';
                  seg(reed(bottom),reed(top),radius,cut,radius*.85,M.plank,6);
                  if(near){
                    const h=1.868+.419*sin(4.377*j);
                    seg(reed(h),reed(h+.049),radius*1.011,'#886039',radius*1.087,M.plank,6);
                    seg(reed(h+.05),reed(h+.062),radius*1.063,linen,radius,M.plank,6);
                    seg(reed(top-.021),reed(top),radius*.912,rope,radius*.881,M.plank,6);
                    // 苇秆中空。切口留一圈厚度，内侧为暗色管腔。
                    const at=(n,v,d=0)=>{
                      const a=TAU*n/6;
                      return r(x-v*radius*sin(a),y1+v*radius*cos(a),top+d);
                    };
                    for(let n=0;n<6;n++){
                      const A=at(n,.886),B=at(n+1,.886),C=at(n+1,.517,.003),D=at(n,.517,.003);
                      piece.tri(A,B,C,linen,M.plank).tri(A,C,D,rope,M.plank);
                      piece.tri(D,C,reed(top-.031),shade,M.plank);
                    }
                  }
                }
                for(const h of [1.234,2.153,2.916]){
                  const weave=(j,s)=>{
                    const y0=knot(j,1.231),y1=knot(j,2.918),sag=.033*cos(j*2.379);
                    return r(j*.119,y0+(y1-y0)*(h-1.017)/2.183+s*.076*cos(j*PI),h+sag);
                  };
                  for(const s of [-1,1]){
                    let prev=weave(-6,s);
                    for(let j=-5;j<=6;j++){
                      const q=weave(j,s);
                      seg(prev,q,.015,s>0?oak:h>2.4?clay:rope,.017,M.cloth,4);
                      prev=q;
                    }
                  }
                }
                if(near){
                  for(const s of [-1,1]){
                    const h=s===1?2.063:1.324,x=s*.434;
                    seg(r(x,.164,h-.206),r(x,.187,h+.194),.061,bark,.057,M.plank);
                    for(const d of [-.136,.136])seg(r(x-.082,.224,h+d),r(x+.082,.217,h+d-.034),.021,
                      d>0?clay:rope,.018,M.cloth,5);
                  }
                }
              };
              const sway=.007*cos(pulse);
              if(PP.g3.detail&&!m.sway){
                // 每个站点分别持有自己的变换矩阵，避免同帧同时看见几面帘时出现共享顶点错位。
                const theta=turns*PI/2,c=cos(theta),s=sin(theta);
                const spin=(dst,norm,src,ns)=>{
                  for(let j=0;j<src.length;j+=3){
                    const x=src[j],y=src[j+1]+sway;
                    dst[j]=u+x*c-y*s;dst[j+1]=v+x*s+y*c;dst[j+2]=base+src[j+2];
                    norm[j]=ns[j]*c-ns[j+1]*s;norm[j+1]=ns[j]*s+ns[j+1]*c;norm[j+2]=ns[j+2];
                  }
                };
                PP.g3.detail(m,'reed/curtain/'+i+'/'+Number(near),piece=>curtain(piece,(x,y,z)=>[x,y,z]),site.pk,undefined,spin);
              }else curtain(m,(x,y,z)=>r(x,y+sway,z));
              if(aligned){
                const vent=settled&&state.start===i,cover=vent?.69:1;
                // 只有背风沙窝长出仙人掌。把根放在实地表，绕开转动的芦帘。
                const x=-.796,y=-.677,A=p(x,y,0),z=floor(A[0],A[1])-base-.084;
                // 仙人掌主茎先扎进背风坡。侧芽从肋上伸出，长到足够宽才显露小刺；
                // 最初的短芽和主茎同缩放，防止幼时隔着空气悬在一旁。
                const close=curve((12.6-distance)/4.3);
                const pad=(x,y,z,h,r,tilt=0)=>{
                  const N=12,levels=6,strength=close*min(1,r/.118);
                  const at=(j,q)=>{
                    const a=j*TAU/N+.111*q-.046*sin(3*q);
                    const d=r*(.411+.643*sin(PI*q)**.529)*(j%2?.82:1+.037*sin(j*3.81+1.619*i));
                    return p(x+tilt*q+d*cos(a),y-.326*tilt*q+d*sin(a),z+h*q);
                  };
                  let prev=Array.from({length:N},(_,j)=>at(j,0));
                  for(let b=1;b<=levels;b++){
                    const t=b/levels,next=Array.from({length:N},(_,j)=>at(j,t));
                    for(let j=0;j<N;j++){
                      const l=(j+1)%N,side=j%2;
                      const color=b===1?side?'#586e45':'#6c8051':b>=levels-1?
                        side?'#649057':'#8b9e58':side?'#4e7955':'#709457';
                      m.quad(prev[j],prev[l],next[l],next[j],color,M.leaf);
                      if(b===levels)m.tri(next[j],next[l],p(x+tilt,y-.326*tilt,z+h*1.039),'#9aaa6b',M.leaf);
                      // 肋条间深，刺座贴在凸处。中心有绒，纸色的刺顺生长方向向上分开。
                      if(side||b===levels||strength<.014)continue;
                      const q=next[j],a=j*TAU/N+sa0+.111*t-.046*sin(3*t),dx=cos(a),dy=sin(a);
                      const w=.012*strength*(.918+.162*sin(3.79*b+2.73*j));
                      const thorn=(d,u,h)=>[q[0]+w*(dx*d-dy*u),q[1]+w*(dy*d+dx*u),q[2]+w*Z*h];
                      const A=thorn(-.59,-.74,-.643),B=thorn(-.59,.652,-.527),C=thorn(-.54,-.051,.963);
                      const T=thorn(.395,0,.067),top=thorn(1.934,.014+.415*sin(i+b*4.33),.95+1.391*t);
                      const sideTip=thorn(1.225,-1.278,.132+.409*t);
                      m.tri(A,B,T,'#9c8848',M.leaf).tri(B,C,T,'#d1b676',M.leaf).tri(C,A,T,'#b49c5f',M.leaf);
                      m.tri(B,T,top,'#f1d6a0',M.leaf).tri(T,C,top,'#d6bd84',M.leaf);
                      m.tri(T,A,sideTip,'#ddc184',M.leaf).tri(C,T,sideTip,'#e6c784',M.leaf);
                    }
                    prev=next;
                  }
                };
                const h=1.113*grow*(cover+.267*growth),shoot=grow*curve((grow-.284)/.571);
                pad(x,y,z,h,.166*grow);
                if(shoot>.007)pad(x+.105*grow,y-.032*grow,z+h*.377,h*.481*shoot,.075*shoot,.153*shoot);
                flower(x,y,z+h*1.038,.119*grow,'#ce7551',6);
                if(near&&settled)for(let j=0;j<phase+2;j++){
                  // 沙浪沿背风侧变宽，镶入原地形。麦秸在垄前编成交叉的小篱。
                  const ripple=(u,h=0)=>{
                    const q=r((u-.5)*1.392,.361+.093*j+.061*cos(u*5+j),0);
                    q[2]=floor(q[0],q[1])+h;return q;
                  };
                  for(let b=0;b<6;b++){
                    const u=b/6,v=(b+1)/6,z=.046*(vent?.36:1);
                    seg(ripple(u,z*.411),ripple(v,z*.411),.021+.031*sin(u*PI),j%2?'#c69965':'#dcba7e',
                      .021+.032*sin(v*PI),M.soil,6);
                  }
                  if(imported)for(let b=0;b<4;b++){
                    const u=.218+b*.149;
                    seg(ripple(u,-.055),ripple(u+.069,.231),.012,rope,.009,M.plank,5);
                    seg(ripple(u+.016,.106),ripple(u+.172,.104),.023,oak,.015,M.plank,5);
                  }
                }
              }else if(near)for(let j=0;j<10;j++){
                const q=(t*.381+.2337*j)%1;
                const z=.216+j%4*.122+.239*sin(PI*q);
                // 砂粒落在挡板下风侧的沙窝里，不从坡下主角的靴面冒出来。
              seg(r((j%3-1)*.119+.77*q-.36,.869-q*1.723,z),r((j%3-1)*.119+.77*q-.359,.905-q*1.723,z),.013,rope,.008,M.rock,4);
              }
            }else if(k==='windmill'){
              const spin=aligned?t*2.28:sin(t*.891)*.124;
              seg(r(0,-.303,2.514),r(0,.414,2.514),.066,iron,.074,M.metal,8);
              for(let j=0;j<4;j++){
                const theta=spin+j*PI/2;
                const blade=(n,w,z)=>r(n*cos(theta)-w*sin(theta),.262+z,2.514+Z*(n*sin(theta)+w*cos(theta)));
                seg(blade(0,0,0),blade(.846,0,0),.041,oak,.025,M.plank,6);
                m.quad(blade(.179,0,0),blade(.854,0,0),blade(.81,.254,.039),blade(.218,.077,.014),linen,M.cloth);
                m.quad(blade(.618,.012,.006),blade(.678,.013,.006),blade(.669,.208,.048),blade(.611,.191,.043),clay,M.cloth);
                for(let n=4;n<8;n++)seg(blade(n*.1,0,0),blade(n*.1,.286*n*.1,.054),.008,ash);
              }
              bead(r(0,.411,2.514),.128,.267,bronze,M.metal,9);
            }else{
              // 箭头朝向来风，旗尾随风。沿轴、侧视和俯视都能读出箭头。
              const wind=k==='wind',l=wind?.878:.784;
              seg(r(0,-l,3.119),r(0,l,3.119),.038,bark,.036,M.plank);
              const tip=r(0,-l-.327,3.123),bore=r(0,-l+.151,3.123);
              const wings=[r(.166,-l+.033,3.122),r(0,-l,3.431),r(-.166,-l+.033,3.122),r(0,-l,2.813)];
              for(let j=0;j<4;j++){
                const q=wings[j],z=wings[(j+1)%4];
                m.tri(q,tip,z,j%2?linen:'#c6975f',M.metal);
                m.tri(q,z,bore,j%2?bronze:shade,M.metal);
              }
              const sw=wind?.813:.761,cloth=wind?'#42717b':'#b7553d';
              const edge=(a,h)=>{
                const crease=sin(t*3.661-a*6.37+.371*h);
                return r(.247*crease*a+.044*h,.077+sw*a,
                  3.142-.281*a+.127*a*cos(t*2.737-5.663*a)-h*(.827-.331*a));
              };
              for(let j=0;j<10;j++){
                const a=j/10,b=a+.1;
                const stripe=j===1||j===6||j===7;
                for(const [lo,hi]of [[0,.105],[.105,.94],[.94,1]]){
                  m.quad(edge(a,lo),edge(b,lo),edge(b,hi),edge(a,hi),lo?stripe?linen:lo>.9?bronze:cloth:rope,M.cloth);
                }
              }
              if(near){
                for(const a of [.181,.477,.777]){
                  seg(edge(a,0),r(0,.079+sw*a,3.129),.014,bronze,.014,M.metal,4);
                }
                // 分叉的两个布角会被风错开，始终接在同一条旗边上。
                const d=edge(1.286,.32),e=edge(1.294,1.14);
                m.tri(edge(1,.1),edge(1,.5),d,cloth,M.cloth);
                m.tri(edge(1,.5),edge(1,1),e,cloth,M.cloth);
              }
              if(settled||aligned&&a)bead(p(0,0,4.22+lift),.078,.16,'#ffbd75',M.glow);
            }
            if(k==='screen'||k==='flag'){
              seg(r(0,-.13,3.878),r(0,-.401,3.878),.026,bronze);
              m.tri(r(-.108,-.333,3.881),r(.108,-.333,3.881),r(0,-.549,3.881),linen,M.metal);
            }
            break;
          }
          case 'basket':case 'cone':case 'grain':case 'bucket':case 'herb':{
            if(k==='basket'&&near){
              ripples(-.091,.103,1.468,.302,(t*.577)%1);
              ripples(-.172,-.299,3.248,.267,(t*.791)%1);
            }
            if(k==='basket'&&!(state.a[1]&&state.a[2])){
              const [x,Y,h]=gathering.basket,y=Y-.218,A=p(.213,.319,1.429);
              for(let j=0;j<4;j++)seg(A,p(x+.04*sin(2.46*j),y+.037*cos(2.46*j),h+.117*sin(j*3.71)),.017,moss,.009);
              for(let j=0;j<3;j++)column(x,y,h-.177+j*.038,h-.144+j*.038,.057,.051,j%2?ash:rope,M.cloth,8);
              seg(p(x,y,h-.074),p(x,Y-.091,h+.011),.018,jade,.015,M.leaf,6);
            }
            if(k==='basket'&&state.a[1]&&state.a[2]){
              ripples(.147,.137,1.468,.201,(t*.796)%1);
              const count=job?.after?.load===2?[.352,.437,.522].filter(p=>exact<p).length:state.load===2?0:3;
              if(count)school(u-.172,v-.318,base+3.103,clay,count,true);
            }
            if(k==='bucket'&&!state.load&&!state.done&&(!job||exact<bucketSeat.release)){
              const {x:X,y:Y,h,scale}=bucketSeat;
              const draw=piece=>{
                const kit=PP.TRAVEL_KIT;
                if(kit&&PP.EQUIPMENT){
                  const start=piece.m.length;
                  const frame={yaw:Math.atan2(v-y,u-x),origin:p(X,Y,h)};
                  const body={shape:kit.prop('dryPail'),transform:kit.frame([0,0,0]),at:[0,0,0],scale};
                  PP.EQUIPMENT.draw(piece,{frame,objects:[body],lines:[]});
                  for(let j=start;j<piece.m.length;j++)piece.m[j]=(piece.m[j]%32)+32*site.pk;
                  return;
                }
                // 无角色模块的地形预览仍保留同尺外轮廓。
                const at=(a,r,d)=>p(X+r*scale*cos(a)/Z,Y+r*scale*sin(a)/Z,h+d*scale);
                for(let j=0;j<18;j++){
                  const a=TAU*j/18,b=TAU*(j+1)/18;
                  piece.quad(at(a,.286,-.433),at(b,.286,-.433),at(b,.427,.32),at(a,.427,.32),
                    j%2?'#ba7445':'#9b5835',M.plank);
                  piece.tri(at(a,.413,.272),at(b,.413,.272),p(X,Y,h-.348*scale),shade,M.plank);
                }
              };
              if(m.capturePet&&PP.g3.detail&&!m.sway)PP.g3.detail(m,['pail',id,u,v,x,y,base].join('/'),draw,site.pk);
              else draw(m);
            }
            if(k==='grain'&&work)for(let j=0;j<9;j++)bead(p(.218*cos(j*2.38),.276*sin(j*2.38),1.733+work*.687+.111*j),.019,.058,linen);
            if(k==='cone'&&settled)herb(.395,.274,.393,.553,5);
            if(k==='herb'&&settled&&near){
              // 冷浸留下整片花瓣；松果焙过的边缘干卷。三色花蕊由对岸送来。
              for(let j=0;j<3+phase;j++){
                const x=-.438+j*.162,q=p(x,.079,2.457),h=2.137-.084*(j%3)-.043*phase;
                seg(q,p(x,.148,h),.009,j%2?moss:jade,.014,M.leaf,4);
                flower(x,.148,h,chosen?.107:.067,imported?petals[j%3]:chosen?'#cd8068':'#a97252',5);
              }
            }
            if(k==='herb')for(let j=0;j<3;j++){
              const a=(.269*t+.338*j)%1;
              m.tri(p(.218-.349*a,.162,.963-a*.685),p(.17-.341*a,.13,1.044-a*.688),
                p(.237-.342*a,.138,1.116-a*.708),j%2?moss:petals[3],M.leaf);
            }
            break;
          }
          case 'reed':{
            const wx=site.wu,wy=site.wv;
            if(!Number.isFinite(wx+wy)||wet==null)break;
            if(mature){
              for(let j=0;j<11;j++){
                const b=j*2.4+.187*sin(j*3.62),r=.554+.151*sin(7.24*j);
                const dx=wx+r*cos(b),dy=wy+.914*r*sin(b),h=floor(dx,dy)-.11;
                const facing=hypot(site.x-wx,site.y-wy)||1;
                if((cos(b)*(site.x-wx)+sin(b)*(site.y-wy))/facing>.495)continue;
                const own=!chosen||chosen===i;
                const g=.493+grow*(1.92+.734*sin(j*3.41))*(own?1+growth*.27:.72);
                const top=[dx+.127*cos(b)+.033*sin(t+j),dy+.123*sin(b),max(h+.594,wet+g)];
                seg([dx,dy,h],top,.016,moss,.012,M.leaf,5);
                bead(top,.044,.221,oak);
                // 几条并叶由水下的根茎长出，成簇收尖。通用阔叶在这个密度下会互相
                // 叠成有锯齿的浮环，放鱼时看不见幼鱼入水。
                const z0=max(h+.119,wet-.395);
                for(let twig=0;twig<4;twig++){
                  const a=b+twig*2.38,wind=cos(t*1.69+j+twig);
                  const l=.597+.137*sin(4.11*j+twig),len=g*(.621+.197*cos(3*a));
                  const place=(w,d,dh=0)=>[dx+l*cos(a)*w*w-sin(a)*d+.031*wind*w,
                    dy+l*sin(a)*w*w+cos(a)*d+.013*wind*w,z0+len*w+dh];
                  const A=place(.27,-.044),B=place(.27,.044),T=place(.67,-.027),
                    Q=place(.67,.027),C=place(1,0,-.15);
                  m.tri(place(0,0),A,B,'#476353',M.leaf);
                  m.quad(A,T,Q,B,twig%2?'#698249':'#58744a',M.leaf);
                  m.tri(T,C,Q,twig%2?sprout:'#95a764',M.leaf);
                }
              }
              if(mature===2){
                const [nx,ny]=nursery(wx,wy);
                school(wx+.943*nx,wy+.943*ny,wet-.564,ash,4+phase);
                if(settled&&near){
                  const braid=(q,z)=>[wx+.352*nx+.481*cos(q*TAU),wy+.352*ny+.394*sin(q*TAU),wet+z+.036*sin(q*TAU*3+t*1.43)];
                  for(let j=0;j<3;j++)path(q=>braid(q,-.193+j*.063),15,.017,j%2?oak:ash,M.plank,4);
                  for(let j=0;j<10;j++){
                    const q=j*.1;
                    seg(braid(q,-.223),braid(q+.018,-.021),.014,imported?foam:rope,.011,M.cloth,4);
                    if(!(j%3))leaf(.312*cos(q*TAU),.283*sin(q*TAU),1.141+growth*.29,q*TAU,.317,moss,.447);
                  }
                }
              }
              for(let j=0;j<4;j++)bloom(.338*cos(2.411*j),-.267+.192*sin(j*2.411),1.422+.194*j,.119,linen,j);
            }else{
              // 旧叶向外张开，右侧铲苗的槽口始终可见。
              herb(-.213,-.092,.207,.374,7);
              herb(.346,-.234,.197,.224,4);
            }
            break;
          }
          case 'salt':{
            const brine=job?waterMotion(job,exact).ground:settled?1-growth*(chosen?.58:.85)*(1-rain*.47):0;
            // 沿晶体的四条棱逐级退台。粗盐母有凹心，风干后的细盐夹在低矮的盐脊里。
            const crystal=(side,x,y,h,w,H,a,open)=>{
              const c=cos(a),s=sin(a),lift=.167*cos(a*4.197);
              const q=(j,r,z)=>{
                const b=PI*.5*j+.096*cos(j*2.71+a),u=w*r*cos(b),v=w*r*sin(b)*(.837+.173*cos(a));
                return saltAt(side,x+u*c-v*s+.083*z,y+u*s+v*c-.031*z,h+z+lift*u+.337*v);
              };
              const warm=cos(a*5.173)>.313,dark=warm?'#d4c8b6':'#b8c6be';
              const light=warm?'#ecddc2':'#e0dcc8',pearl=warm?'#f2eccf':'#f3eddb';
              const center=q(0,0,H*(open?.677:1.083));
              const first=q(0,.963,H),foot=q(0,.807,-.019),inside=open&&q(0,.611,H*.973);
              let A=first,B=foot,C=inside;
              for(let l=1;l<=4;l++){
                const D=l===4?first:q(l,.963,H);
                const E=l===4?foot:q(l,.807,-.019);
                m.quad(B,E,D,A,l%2?light:dark,M.flat);
                if(open){
                  const F=l===4?inside:q(l,.611,H*.973);
                  m.quad(A,D,F,C,l%3?pearl:light,M.flat);
                  m.tri(C,F,center,l%2?dark:light,M.metal);
                  C=F;
                }else m.tri(A,D,center,l%2?light:pearl,M.flat);
                A=D;B=E;
              }
            };
            if(brine>0){
              const surface=1.285+.144*brine,r=.175+.046*brine,up=[0,0,1];
              const Q=p(0,0,surface);
              // 直接求水平面截到的釉面，倾倒口偏低处也不会隔出一道黑边。
              const wall=a=>panDepth.map(([h,r])=>saltProfile(0,a,h,r));
              const shore=(A,B,C)=>{
                const points=[A,B,C],cut=[];
                for(let k=0;k<3;k++){
                  const P=points[k],R=points[(k+1)%3];
                  if((P[2]>Q[2])===(R[2]>Q[2]))continue;
                  const v=(Q[2]-P[2])/(R[2]-P[2]);
                  cut.push([P[0]+(R[0]-P[0])*v,P[1]+(R[1]-P[1])*v,Q[2]]);
                }
                if(cut.length===2){
                  const [P,R]=cut;
                  if((P[0]-Q[0])*(R[1]-Q[1])<(R[0]-Q[0])*(P[1]-Q[1]))cut.reverse();
                  m.triN(Q,cut[0],cut[1],up,up,up,'#5b878a','#93b59f','#93b59f',M.water);
                }
              };
              let A=wall(0);
              for(let l=1;l<=24;l++){
                const B=wall(TAU*l/24);
                for(let j=1;j<panDepth.length;j++){
                  shore(A[j-1],B[j-1],A[j]);
                  shore(A[j],B[j-1],B[j]);
                }
                A=B;
              }
              if(near)ripples(0,0,surface+.004,r,(t*1.421)%1,!!job?.load);
              if(settled&&near){
                const n=(chosen?6:11)+phase*3;
                for(let j=0;j<n;j++){
                  const a=j*2.399+.376*sin(7.18*j);
                  const d=chosen?.123*sqrt((j+.311)/n):.127+.028*cos(a*5);
                  const w=(chosen?.036:.017)*(.573+growth)*(.864+.337*sin(j*3.479));
                  crystal(0,d*cos(a),d*sin(a),surface,w,w*(chosen?1.728+.597*cos(3*a):.82),a*.764,chosen&&w>.034);
                }
              }
            }
            for(const side of [-1,1]){
              const stage=side<0?.719:job?.after?.done&&!job.a[2]?1-curve((exact-.637)/.23):settled?0:1;
              if(stage<.009)continue;
              const mother=side<0;
              const take=mother?(job&&!job.load&&job.after?.care&&job.after.form?curve((exact-(job.hit??.579))/.152):
                state.care&&chosen?1:0):0;
              const top=1.287+.186*stage,r=.178+.043*stage;
              const low=mother?'#aba58f':'#cab99f',mid=mother?'#d2c5ae':'#e3d5bc';
              const up=[0,0,1],n=near?22:12;
              const layer=(x,y)=>{
                const d=hypot(x,y)/r;
                const ripple=.011*sin(x*31-y*13)+.008*cos(x*27+y*42);
                const groove=take*curve((.136-hypot(x-.037,y-.054))/.072);
                return top+stage*((1-d*d)*(.06+ripple)-.123*groove-.069*d**4);
              };
              const surface=(a,f)=>{
                const x=r*f*cos(a),y=r*f*sin(a);
                return saltAt(side,x,y,layer(x,y));
              };
              const C=surface(0,0);
              for(let l=0;l<n;l++){
                const a=l*TAU/n,b=(l+1)*TAU/n;
                const A=surface(a,.614),B=surface(b,.614),L=surface(a,1),R=surface(b,1);
                const N=q=>[.327*cos(q+sa0),.327*sin(q+sa0),.944];
                m.triN(C,A,B,up,N(a),N(b),mid,'#ecdec1',mid,M.flat);
                m.triN(A,L,R,N(a),N(a),N(b),'#ecdec1',low,low,M.flat);
                m.triN(A,R,B,N(a),N(b),N(b),'#ecdec1',low,mid,M.flat);
              }
              // 盐匙实际能挑起的几片大盐母靠在一起，匙尖经过后，缺口和晶片同步退去。
              if(mother&&take<.995){
                const [u,y,h]=gathering.salt[4],x=u+.53;
                const q=1-take;
                for(const [dx,dy,w,a] of [[0,0,.042,.481],[-.048,.019,.028,.733],[.034,.024,.039,2.22]]){
                  const floor=layer(x+dx,y+dy)-.006;
                  crystal(side,x+dx,y+dy,floor,w*q,(h+.037-floor)*q,a,false);
                }
              }
              const count=near?(mother?36:58):13;
              for(let l=0;l<count;l++){
                const a=l*2.398+side*.417+.129*sin(4.37*l),d=.171*sqrt((l+.07)/count);
                const x=d*cos(a),y=d*sin(a);
                if(mother&&hypot(x-.037,y-.054)<.058)continue;
                const live=1-take*curve((.111-hypot(x-.037,y-.054))/.027);
                if(live<.01)continue;
                const w=live*(mother?.036:.024)*(.927+.418*cos(3.713*l)+.199*sin(5.483*l));
                const H=stage*w*(mother?2.32+.681*sin(2*a):1.092+.39*sin(a));
                const h=layer(x,y)-.007;
                if(mother||l%4===0){
                  crystal(side,x,y,h,w,H,a,near&&w>.043&&l%3!==1);
                  if(near&&w>.041)crystal(side,x+.637*w,y-.612*w,h,.493*w,H*.731,a*.76,false);
                }else{
                  const at=(b,d,z)=>saltAt(side,x+cos(b)*w*d,y+sin(b)*w*d,h+z);
                  const A=at(a,1,0),B=at(a+1.781,1.12,0),C=at(a+4.032,1.46,0),D=at(a-.642,.384,H);
                  m.tri(A,B,D,'#f4eccc',M.flat).tri(B,C,D,'#e9e0c7',M.flat).tri(C,A,D,'#cbb99d',M.flat);
                }
              }
            }
            break;
          }
          case 'branch':case 'fan':{
            const [wx,wy]=[site.wu,site.wv],fan=k==='fan';
            const subZ=floor(wx,wy);
            const on=(sub,a,b,h)=>sub?[wx+ca*a-sa*b,wy+sa*a+ca*b,subZ+h]:p(a,b,.321+h);
            if(!a){
              // 同一段旧渔线只在清理前显示。地上与水下各留原来的三束缠线和浮子，
              // 模板携带原有法线，拾取号由站点指定。完成后立即换成活鱼，重开才再次引用。
              const cords=piece=>{
                for(let n=0;n<2;n++)for(let j=0;j<3;j++){
                  const mark=q=>on(n,(fan?.657:.449)*cos(q*TAU),(.17+.26*!fan)*sin(q*TAU+.107*j),.48+.244*j+.141*cos(q*TAU*2+.437*j));
                  let first=mark(0);
                  for(let b=1;b<=15;b++){
                    const last=mark(b/15);
                    piece.stem(first,last,.012,.012,j===2?'#9a5339':'#d9d0a6',M.cloth,4);
                    first=last;
                  }
                  piece.ball(...mark(.13+j*.237),.04,.097,j===1?rope:clay,M.plank,4,7);
                  if(n===0&&j===1){
                    // 松脱的渔线从挂点垂落，回扣到同一束线。收起后礁头和松开的鱼群留在原地。
                    const [X,Y,H]=gathering[k][4];
                    const end=p(X,Y,H-.062);
                    const strand=A=>{
                      let corner=A;
                      for(let u=1;u<=5;u++){
                        const q=u*.2,b=A.map((v,j)=>v*(1-q)+end[j]*q);
                        b[2]-=.118*sin(q*PI);
                        piece.stem(corner,b,.011,.01,linen,M.cloth,5);
                        corner=b;
                      }
                    };
                    strand(mark(2/15));strand(mark(4/15));
                    let q=p(X+.044,Y,H-.059);
                    for(let v=1;v<=10;v++){
                      const a=TAU*v/10,b=p(X+.044*cos(a),Y+.044*sin(a),H-.059);
                      piece.stem(q,b,.01,.01,rope,M.cloth,4);q=b;
                    }
                  }
                }
              };
              if(m.capturePet&&PP.g3.detail&&!m.sway){
                // 是否显示由上层 !a 判定。只把影响位置或形状的输入写入键，不按每个存档时刻分配。
                const key=['drift',id,k,u,v,x,y,base,wx,wy,subZ].join('/');
                PP.g3.detail(m,key,cords,site.pk);
              }else cords(m);
            }else{
              const own=settled&&chosen===i;
              const [nx,ny]=nursery(wx,wy);
              if(wet!=null)school(wx+.946*nx,wy+.946*ny,wet-.564,fan?petals[3]:blue,own?5+min(phase,2):4);
              if(own&&near&&wet!=null){
                // 苇绳编在礁脚，藻叶从系结处长起。顶端随潮汐摆动，不把绳子套回珊瑚。
                const ropeAt=u=>{
                  const q=on(1,(u-.5)*.902,-.321+.079*sin(u*4),0);q[0]+=.418*nx;q[1]+=.418*ny;
                  q[2]=floor(q[0],q[1])+.093;
                  return q;
                };
                path(ropeAt,9,imported?.034:.022,imported?rope:jade,M.cloth,5);
                for(let j=0;j<7;j++){
                  const q=ropeAt((j+.47)/7),h=min(.612+.887*growth+.166*sin(j*3.721),wet-q[2]-.115);
                  if(h<.163)continue;
                  const blade=(s,d)=>{
                    const w=(1-s*s)*d*(.051+.013*sin(s*9)),roll=.06*sin(t*.913+4.7*s+j);
                    return [q[0]+w+.237*s*cos(j*2.401)+roll*s,q[1]+.179*s*sin(j*2.741)+s*roll,q[2]+h*s];
                  };
                  bead(q,.046,.112,linen,M.cloth,6);
                  for(let n=0;n<5;n++){
                    const a=n*.2,b=a+.2;
                    m.quad(blade(a,-1),blade(a,1),blade(b,1),blade(b,-1),n<2?'#366660':j%2?'#628351':'#578575',M.leaf);
                  }
                }
              }
              for(let j=0;j<9;j++){
                const w=(.298*t+.217*j)%1;
                const spot=on(1,.527*cos(j*2.3)+.05*sin(4*w),sin(2.4*j)*.43,.358+3.73*w);
                if(spot[2]<wet)bead(spot,.016+.012*w,.048,foam,M.metal,5);
              }
              // 潮水低时只见钙质白尖。触手在水线以下展开，避免把活礁画成一丛陆生花卉。
              if(near)for(let j=0;j<(fan?11:7);j++){
                const [x,y,h]=coralTip(j,fan,1),q=on(1,x,y,h);
                if(q[2]>wet-.07)continue;
                const r=.062*grow*(own?1.17+growth*.37:1);
                for(let b=0;b<6;b++){
                  const a=TAU*b/6+.161*sin(j+b+t*1.28);
                  const pt=(d,k)=>[q[0]+r*cos(a+d),q[1]+r*sin(a+d),q[2]+r*k];
                  m.tri(q,pt(-.151,.633),pt(.116,.913),b%2?'#df9f74':'#f0c298',M.leaf);
                }
              }
            }
            break;
          }
          case 'shell':
            if(job&&job.load&&exact>.206&&exact<.872){
              // 引线套在贝扣上。把手中旧线分给绕线轴，留一段下垂的余量。
              const [x,y,h]=gathering.shell[4],f=curve((exact-.206)/.418);
              const cord=s=>p(x-(x+.429)*s,y+.114*sin(4.151*s),h-.077-.22*s-(.21-.145*f)*sin(s*PI));
              path(q=>cord(q*curve((exact-.206)/.289)),11,.011,job.after?.start!=null?jade:linen,M.cloth,4);
            }
            if(settled||job?.after?.done&&job.load&&exact>.281){
              const stage=job?.after?.done&&job.load?curve((exact-.281)/.383):1;
              for(let j=0;j<7*stage;j++)circle(.532+.039*j,.094+.009*sin(4.181*j),j%3?linen:rope,.011,9,-.424,.392);
              if(stage>.8){
                // 收好的两段断线打结固定拟饵，直到本次守护结束都留在原位。
                const tip=p(-.318,.511,.583);
                seg(p(-.393,.493,.672),tip,.012,linen,.009,M.cloth);
                bead(tip,.03,.118,clay,M.flat,6);
                m.tri(tip,p(-.215,.544,.66),p(-.25,.535,.839),'#e2ad74',M.flat);
                m.tri(tip,p(-.239,.534,.757),p(-.317,.527,.846),foam,M.flat);
              }
            }
            break;
          case 'mill':{
            const spin=millAngle(job,exact);
            // 花岗石上扇和曲柄同步。浅凿痕从眼边向外展开，深磨齿藏在两扇之间。
            const runner=piece=>{
              const rows=[[1.297,.564,'#6b5f55'],[1.324,.591,'#a78d76'],[1.435,.594,'#948577'],
                [1.49,.572,'#988b77'],[1.538,.526,'#b29f82'],[1.553,.416,'#af9b7d'],
                [1.558,.143,'#a18a6d'],[1.574,.101,'#83715f'],[1.587,.089,'#61574e']];
              const n=near?34:22,at=a=>rows.map(([h,r,c],l)=>{
                const b=a+spin;
                const edge=polar(r*(1+.004*cos(4*a)+.002*sin(a*11)),b,h);
                const N=l<3?[cos(b+sa0),sin(b+sa0),.027]:l<5?[.568*cos(b+sa0),.568*sin(b+sa0),.823]:[0,0,1];
                return {q:edge,n:N,c};
              });
              const slab=(a,b,c)=>piece.triN(a.q,b.q,c.q,a.n,b.n,c.n,a.c,b.c,c.c,M.rock);
              let prev=at(0);
              for(let j=1;j<=n;j++){
                const a=TAU*j/n,next=at(a);
                for(let i=1;i<rows.length;i++){
                  slab(prev[i-1],next[i-1],prev[i]);
                  slab(prev[i],next[i-1],next[i]);
                }
                if(near&&j%2){
                  const cut=(f,d,h)=>polar(.597+d,spin+a+.074*f,h);
                  piece.tri(cut(0,0,1.351),cut(.21,0,1.429),cut(.51,0,1.38),'#706155',M.rock);
                }
                prev=next;
              }
              const teeth=12;
              for(let j=0;j<teeth;j++){
                const a=spin+TAU*j/teeth;
                const gouge=(r,q)=>polar(r,a+q+.437*r,1.5615-.005*curve((r-.143)/.273)-.015*max(0,(r-.416)/.11));
                const L=gouge(.153,0),R=gouge(.502,0),B=gouge(.471,.041),A=gouge(.206,.091);
                const groove=j%3?'#75624f':'#826f5a';
                piece.tri(L,R,B,groove,M.rock).tri(L,B,A,groove,M.rock);
                piece.tri(gouge(.213,.094),gouge(.493,.046),gouge(.439,.069),'#c9ac85',M.rock);
                if(near)for(let l=0;l<3;l++){
                  const q=.139+.103*l,r=.249+.068*l+.039*cos(4*j+l);
                  piece.tri(gouge(r,q),gouge(.514,q),gouge(.491,q+.034),l===1?'#857460':'#c4ac84',M.rock);
                }
              }
            };
            // 停磨时只保留近、远各一片。磨眼轴芯沿用场景本身的层序，转动时逐帧重算。
            if(!spin&&m.capturePet&&PP.g3.detail&&!m.sway)
              PP.g3.detail(m,['mill/rest',id,u,v,base,sa0,+near].join('/'),runner,site.pk);
            else runner(m);
            column(0,0,1.56,1.932,.087,.091,'#5e4536',M.metal,15,false);
            column(0,0,1.89,1.938,.093,.093,bronze,M.metal,15,false);
            column(0,0,1.684,1.704,.076,.076,shade,M.flat,13);
            if(near&&grinding(job)){
              for(let j=0;j<26;j++){
                const grain=fallingKernel(j,exact);
                if(!grain||grain.f<1)continue;
                bead(p(...grain.path),.009,.024,j%2?linen:'#daaf68',M.flat,5);
              }
            }
            // 第一批麦粒完全落入石眼后，粉才会从两扇之间落到布袋里。粗磨能看到少量
            // 麦麸，细筛更浅，风从上层卷走浮粉，降雨使表面结团，账面份量不受画面影响。
            const active=grinding(job),progress=active?curve((exact-.685)/.22785):a?1:0;
            const drift=growth*(chosen?.654:.374)*(1-rain*.797),wind=(state.key+1)*PI/2-sa0;
            const bag=millBag;
            const height=(x,y)=>{
              const d=hypot(x+.032,y+.019),slope=curve(1-d/.261);
              const dust=.016*cos(x*41+y*37)*sin(y*52)+.014*cos(29*x-17*y);
              return .257+progress*(.412+.204*slope+dust+.036*rain+.157*drift*(x*cos(wind)+y*sin(wind)));
            };
            const heap=(x,y,h=0)=>p(bag.x+x,bag.y+y,height(x,y)+h);
            const hue=chosen?'#fff2d3':'#f7db9c',shadow=chosen?'#e3cfa7':'#cfac6e';
            if(active&&near){
              for(let j=0;j<36;j++){
                const q=(exact-.538-.00651*j)/.147;
                if(q<0||q>=1)continue;
                const g=min(1,q/.674),f=(q-g*.674)/.326,side=.517*sin(4.512*j);
                const [u,v,z]=millSpout(g,side,.008+.009*cos(3.212*j));
                const x=u+.041*f,y=v+.016*f;
                const at=p(x,y,z+(height(x-bag.x,y-bag.y)-z)*f*f);
                const w=.004+.004*(.5+.5*cos(4.27*j));
                const point=(dx,dy,d)=>[at[0]+w*dx,at[1]+w*dy,at[2]+d*Z*w];
                const A=point(-1,-.473,0),B=point(.685,-.513,-.294),C=point(.25,.634,.331);
                const D=point(.02,.018,1.18);
                m.tri(A,B,D,hue,M.flat).tri(B,C,D,j%3?linen:hue,M.flat).tri(C,A,D,j%3?hue:shadow,M.flat);
              }
            }
            if(progress>.002){
              const n=near?22:12;
              const center=heap(0,0),up=[0,0,1];
              const point=(a,f)=>{
                const r=f*(.18+.056*sin(PI*progress*.786)+.002*cos(3*a+.571));
                return heap(r*cos(a),r*sin(a),f<1?0:-.038);
              };
              for(let j=0;j<n;j++){
                const a=TAU*j/n,b=TAU*(j+1)/n,A=point(a,.568),B=point(b,.568),L=point(a,1),R=point(b,1);
                const normal=q=>[.313*cos(q+sa0),.313*sin(q+sa0),.95];
                const N=normal(a),V=normal(b);
                m.triN(center,A,B,up,N,V,'#fff1c7',hue,hue,M.flat);
                m.triN(A,L,R,N,N,V,hue,shadow,shadow,M.flat);
                m.triN(A,R,B,N,V,V,hue,shadow,hue,M.flat);
                if(near){
                  // 卷起的麸皮薄而轻。长纤维沿风向排布，细粉里只保留碎屑。
                  for(let b=0;b<3;b++){
                    const i=3*j+b,t=i*2.39996,d=.166*sqrt((i+.047)/(3*n));
                    const x=d*cos(t),y=d*sin(t);
                    const w=(chosen?.0034:.0072)*sqrt(progress)*(.742+.414*cos(3.062*i));
                    const u=t+.814*wind+.497*cos(i*2.439),dx=w*cos(u),dy=w*sin(u);
                    const A=heap(x-1.481*dx,y-1.481*dy,.004),B=heap(x+dx,y+dy,.004);
                    const C=heap(x+.449*dy,y-.449*dx,.007),D=heap(x-.456*dy,y+.456*dx,.008);
                    const T=heap(x-.397*dx,y-.397*dy,.007+w);
                    const color=i%3===1?'#f2cc88':i%3===2?'#deb06f':'#f7e9ca';
                    m.tri(A,C,T,color,M.flat).tri(T,C,B,shadow,M.flat);
                    m.tri(A,T,D,b?linen:hue,M.flat).tri(B,D,T,i%4?color:'#fff2c8',M.flat);
                  }
                }
              }
            }
            break;
          }
          case 'stove':{
            const pose=teaMotion(job,exact),{brew,open,lid}=pose;
            faucet(pose,near);
            const handle=(x,y,h)=>p(...lid(x,y,h));
            if(open>0)column(0,0,1.829,1.957,.377,.349,chosen?'#ad5742':'#ad6e32',M.flat,13);
            const sides=near?20:9;
            let prev;
            const profile=near?
              [[-.023,.322],[.018,.346,iron],[.033,.347,'#c39a60'],[.051,.342,'#865638'],
                [.067,.342,'#c59f66'],[.107,.264,jade],[.12,.241,'#425d56'],[.131,.228,'#b08353'],
                [.139,.183,jade],[.166,.082,'#465e56'],[.177,.057,'#b38a53']]:
              [[-.017,.32],[.032,.346,iron],[.066,.341,bronze],[.119,.246,jade],[.155,.054,'#415e54']];
            for(const [h,r,c] of profile){
              const ring=Array.from({length:sides},(_,j)=>handle(r*cos(j*TAU/sides),r*sin(j*TAU/sides),h));
              if(prev)for(let j=0;j<sides;j++){
                const i=(j+1)%sides;
                m.quad(prev[j],prev[i],ring[i],ring[j],c,M.metal);
              }else if(open>0){
                const mid=handle(0,0,-.029);
                for(let j=0;j<sides;j++)m.tri(mid,ring[(j+1)%sides],ring[j],iron,M.flat);
              }
              prev=ring;
            }
            seg(handle(0,0,.157),handle(0,0,.222),.043,bronze,.048,M.metal);
            bead(handle(0,0,.254),.076,.114,'#74432c',M.bark,10);
            if(near){
              // 盖钮周围压出八片放射状草叶，后左方留两只排汽孔。
              const petal=(a,r)=>handle(cos(a)*r,sin(a)*r,.173-.181*r);
              for(let j=0;j<8;j++){
                const a=j*TAU/8;
                if(j===5)continue;
                const A=petal(a,.091),B=petal(a-.114,.139),C=petal(a+.146,.206),D=petal(a+.181,.137);
                m.tri(A,B,C,'#80917b',M.metal);
                m.tri(A,C,D,j===2?'#b3a977':'#6c8172',M.metal);
              }
              for(const a of [3.868,4.017])bead(petal(a,.199),.012,.019,'#433831',M.flat,5);
              seg(handle(0,0,.348),handle(0,0,.372),.035,'#b8894d',.026,M.metal,9);
            }
            if(near){
              if(open>0)for(let j=0;j<9;j++){
                const a=2.41*j+2.2*exact,g=curve((exact-.443-.016*j)/.061);
                if(g>0)bead(polar(.071+.016*j,a,1.965),.026*g,.028*g,imported?petals[j%3]:j%3?moss:'#dfa787',M.flat,4);
              }
            }
            const fire=brew?curve((exact-.073)/.233):state.done?(state.pours?1:.45*curve(1-since/23)):0;
            if(fire){
              if(near)for(let j=0;j<9;j++){
                const a=TAU*(j+.17)/9,w=.037+.031*sin(4.722*j+t*.71);
                const q=polar(.437,a,.856+.031*sin(j*7.13));
                m.tri(q,polar(.414,a-w,.761),polar(.482,a+.07,.816),j%2?'#e18c48':'#bb5f39',M.glow);
                if(fire>.75&&j%2){
                  const age=(j*.357+t*.637)%1;
                  const h=.849+age*.547,d=.013*(1-age);
                  const b=a+.076*sin(j+age*6.28);
                  m.tri(polar(.474,b-d,h),polar(.474,b+d,h),polar(.471,b+.005,h+.047*(1-age)),'#e99652',M.glow);
                }
              }
              for(let j=0;j<6;j++){
                const a=j*TAU/6,h=fire*(.153+.317*(.54+.463*sin(j*3.241+t*3.116)));
                const tip=polar(.423,a,.853+h);
                m.tri(polar(.465,a-.177,.776),polar(.465,a+.177,.776),tip,'#db7e42',M.glow);
                m.tri(polar(.481,a-.123,.778),polar(.481,a+.123,.778),polar(.451,a,.799+.66*h),'#f6b764',M.glow);
              }
            }
            if(state.done&&state.pours&&near){
              // 两缕蒸汽从盖孔向高处渐细，在风中分开。厚重的实心小球会像石块浮在壶顶。
              const [x,y,h]=lid(-.136,-.141,.14),up=[0,0,1];
              for(let j=0;j<2;j++){
                let last;
                const ink=j?'#f2e8d5':'#d9dbd1';
                for(let i=0;i<=11;i++){
                  const u=i/11,d=t*2.3-5.749*u+j*2.746;
                  const sx=x+u*(.098*sin(d)-.076)+j*.019,sy=y+(.055*cos(d)-.112)*u;
                  const z=h+u*(j?.772:1.216)*(.938+.061*cos(t*1.7+j));
                  const width=(j?.0087:.0113)*(.276+.724*sin(PI*u))*(.788+.204*sin(d*1.557));
                  const a=p(sx-width,sy,z),b=p(sx+width,sy,z);
                  if(last){
                    m.triN(last[0],a,b,up,up,up,ink,ink,ink,M.flat);
                    m.triN(last[0],b,last[1],up,up,up,ink,ink,ink,M.flat);
                  }
                  last=[a,b];
                }
              }
            }
            break;
          }
          case 'sun':case 'moon':case 'star':{
            const target=F.heading(state,i),align=target===a;
            const star=target*PI/2;
            for(const side of [-1,1]){
              const a=star+.161*side;
              m.tri(polar(.697,a,1.851),polar(.741,star+.065*side,1.919),polar(.589,a,1.844),
                align?'#ffe7ac':foam,align?M.glow:M.metal);
            }
            const n=dial*PI/2;
            const point=(angle,dist,z)=>polar(dist,n+angle,z);
            const col=align?'#f1d493':'#c48554',metal=align?M.glow:M.metal;
            const L=point(-.271,.354,1.914),R=point(.271,.354,1.914),A=point(0,.674,1.934);
            const shoulder=point(0,.203,1.872),fold=point(0,.413,1.998);
            m.tri(shoulder,L,fold,bronze,M.metal).tri(shoulder,fold,R,col,metal);
            m.tri(L,A,fold,col,metal).tri(A,R,fold,align?'#f9ecbf':'#e9b269',metal);
            m.tri(point(-.104,.359,1.982),point(0,.573,1.992),point(.104,.359,1.982),'#475566',M.metal);
            if(align){
              circle(1.872,.478,'#e3c490',.014,19);
              for(let j=0;j<5;j++){
                const a=t*.239+j*1.257;
                const h=2.252+.264*sin(t*2.345+j);
                const q=polar(.424,a,h);
                bead(q,.018,.093,linen,M.glow);
              }
            }
            if(settled&&near){
              // 星历记录当下潮位。暗处能看见每一颗亮点落在盘面刻度上，拓片会补上半刻。
              const span=(imported?20:10),level=Math.round(span*tide);
              for(let j=0;j<span;j++){
                const a=TAU*j/span;
                bead(polar(.541,a,1.837),.014,.061,j<level?linen:iron,j<level?M.glow:M.metal,4);
              }
            }
            if(settled&&i<2&&near){
              const siteB=F.sites(id)[i+1],[x,y]=[siteB.u,siteB.v],Z=floor(x,y);
              const A=p(0,0,2.221),B=[x,y,Z+2.22];
              const n=5+phase+(sun<.1?2:0);
              for(let j=0;j<n;j++){
                const a=(.147*t+j/n)%1;
                if(a<.077||a>.911)continue;
                const pt=A.map((val,k)=>val+(B[k]-val)*a);
                pt[2]+=6.781*sin(a*PI);
                bead(pt,.022,.089,linen,M.glow);
              }
            }
            break;
          }
        }
      }
    }
    m.pk(0);m.at(0,0,0);
  }
  PP.FIELD_ART={pineCone,fallingKernel,millSpout,millBag,height,intake,bucketSeat,gatheringAt,control,stoveLift,teaTap:Object.freeze(teaTap),grip,level,waterMotion,teaMotion,
    build:(m,id,floor,o)=>draw(m,id,floor,o,null),
    moving:(m,id,floor,o)=>{
      if(!F.book[id])return;
      draw(m,id,floor,o,F.state(id));
    }};
  (PP.geometryModules||={}).fieldwork3d=fieldwork3d;
})();
