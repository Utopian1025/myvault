// 静旋渊。冷泉口在浅滩，深槽包绕脚路。下方是细砂和缓慢的冷涡，头顶是凝水长成的螺旋矿肋。
// 形体全部取自这一层的三角网。矿脊、游道和工作点随地形线程一次构建，动景只读回测好的几何参数。
(function loadDepthVortex(){
  'use strict';
  const P=window.PP,G=P.g3,M=G.MAT,D=P.DEPTH_LAND;
  const {K,TAU:T,PI,rnd}=D,{cos,sin,atan2,min,max,hypot,abs,sqrt,floor}=Math;
  const sat=x=>max(0,min(1,x)),ramp=(a,b,x)=>{x=sat((x-a)/(b-a));return x*x*(3-2*x);};
  const frac=t=>t-floor(t),lerp=(a,b,t)=>a+(b-a)*t;
  const colors=new Map();
  const C=c=>{
    if(typeof c!=='string')return c;
    let v=colors.get(c);if(!v){v=G.hex(c);colors.set(c,v);}
    return v;
  };
  const blend=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)];
  const tone=(a,t)=>{a=C(a);return [a[0]*t,a[1]*t,a[2]*t];};
  const tint=(a,b,f)=>blend(C(a),C(b),sat(f));
  const sea='#2a4654',night='#292e43',dark='#252937',slate='#4c5364',ash='#837d85',ore='#907465';
  const cold='#426775',ice='#8cb8bd',mist='#b6c9ce',ivory='#d8ccad',amber='#c69259',rust='#875443';
  const dusk='#56506b',lilac='#9984a1',coral='#b16d65',moss='#4b645d',fern='#809976';
  const aqua='#67b4b6',foam='#a7d0bd',gold='#c3a26a';
  const center=p=>[p.u,p.v,p.z];
  const off=(p,x=0,y=0,z=0)=>[p[0]+x,p[1]+y,p[2]+z];
  const radial=(p,a,r,h=0)=>off(p,r*cos(a),r*sin(a),h);
  const sadd=(p,e,t)=>off(p,e[0]*t,e[1]*t,e[2]*t*K);
  const norm=(x,y,z)=>{const k=1/(hypot(x,y,z)||1);return [x*k,y*k,z*k];};
  const unit=(a,b)=>norm(a[0]-b[0],a[1]-b[1],(a[2]-b[2])/K);
  const cross=(a,b)=>norm(a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]);
  const dist=(a,b)=>hypot(a[0]-b[0],a[1]-b[1],(a[2]-b[2])/K);
  const point=(x,y,L,d=0)=>{
    const h=L.ground(x,y);return h==null?null:[x,y,h+d];
  };
  const foot=(L,p,a,r,d=0)=>point(p[0]+cos(a)*r,p[1]+sin(a)*r,L,d);
  const keep=(L,x,y,d)=>L.pins.every(q=>(x-q.u)**2+(y-q.v)**2>(q.kind==='work'?max(d,4.8):d)**2)&&
    (x-L.start.u)**2+(y-L.start.v)**2>(9.3+d)**2&&(x-L.end.u)**2+(y-L.end.v)**2>(4.16+d)**2;
  const free=(L,x,y,r)=>L.solids.every(s=>(x-s.u)**2+(y-s.v)**2>(r+s.r)**2);
  const hard=(L,p,r,h)=>{
    L.solids.push({u:p[0],v:p[1],z:p[2]-.161,h:h+.161,r,vortex:true});
  };
  const mark=(m,key,fn)=>{const pk=m.pick,w=m.sway;m.pk(key);try{fn();}finally{m.pk(pk);m.sway=w;}};
  const flame=(m,p,r,c,scale=1,n=6)=>m.ball(p[0],p[1],p[2],r,r*K*scale,c,M.glow,3,n);
  // 仅在薄缘、器官和矿眼使用自发光。与谷底其他材质共用顶点布局。
  const pearl=-993;
  const tri=(m,a,b,c,mat)=>{
    const was=m.sway;
    if(mat===pearl)m.sway=pearl;
    m.triN(a.p,b.p,c.p,a.n,b.n,c.n,a.c,b.c,c.c,mat===pearl?M.flat:mat);
    m.sway=was;
  };
  function sheet(m,rows,mat=M.flat,loop=false,invert=false){
    const H=rows.length,W=rows[0].length;
    for(let j=0;j<H;j++){
      const lo=rows[max(0,j-1)],hi=rows[min(H-1,j+1)],q=rows[j];
      for(let i=0;i<W;i++){
        const left=loop?(i+W-1)%W:max(0,i-1),right=loop?(i+1)%W:min(W-1,i+1);
        const n=cross(unit(q[right].p,q[left].p),unit(hi[i].p,lo[i].p));
        q[i].n=hypot(...n)<.9?[0,0,1]:invert?[-n[0],-n[1],-n[2]]:n;
      }
    }
    for(let j=1;j<H;j++){
      const a=rows[j-1],b=rows[j],paint=Array.isArray(mat)?mat[j-1]:mat;
      for(let i=0;i<(loop?W:W-1);i++){
        const k=(i+1)%W;
        tri(m,a[i],a[k],b[k],paint);tri(m,a[i],b[k],b[i],paint);
      }
    }
    return rows[H-1];
  }
  function lid(m,row,q,col,mat=M.rock){
    for(let i=0;i<row.length;i++){
      const a=row[i],b=row[(i+1)%row.length],n=cross(unit(a.p,q),unit(b.p,q));
      if(hypot(...n)>.91)tri(m,a,b,{p:q,n,c:C(col)},mat);
    }
  }
  // 裂口的线条随岩肋曲率转向。管状件共享截面，末端收进矿面，不另贴一层立体光带。
  function strand(m,points,r0,r1,lo,hi,n=5,mat=M.rock,flatten=1,k=0){
    const last=points.length-1;let axis;
    const rows=points.map((p,j)=>{
      const dir=unit(points[min(j+1,last)],points[max(0,j-1)]);
      const t=j/last,r=lerp(r0,r1,t),c=tint(lo,hi,t);
      if(!axis||abs(axis[0]*dir[0]+axis[1]*dir[1]+axis[2]*dir[2])>.96)axis=abs(dir[2])>.71?[1,0,0]:[0,0,1];
      const b=cross(dir,axis);axis=cross(b,dir);
      return Array.from({length:n},(_,i)=>{
        const a=T*i/n+.11*sin(2*t+.6*k);
        const u=cos(a)*r*flatten,v=sin(a)*r;
        return {p:sadd(sadd(p,axis,u),b,v),c:tone(c,.783+.181*sin(a)+.221*rnd(i,k))};
      });
    });
    sheet(m,rows,mat,true);
    for(const j of [0,last]){
      const row=rows[j];
      for(let i=1;i<n-1;i++)tri(m,row[0],row[i],row[i+1],mat);
    }
  }
  // 断晶的上下端做成沿岩面嵌入的脚。靠地时从泥层长出，靠顶的倒锥直接采样实际顶高。
  // 被潮水磨过的整片石笋。水从较高的一侧流过宽肩，薄壳沿低洼的小沟长，
  // 沿岸的低层没有与高层等高的一圈亮带。外轮廓受原有硬质根部限界约束。
  function mantleStone(m,L,p,h,r,a,k,lo,hi,options){
    const {channel:band,slant,flat=1,n}=options;
    const back=band===10,scar=.242+.417*rnd(k,82),tipWidth=.132+.311*rnd(k,44);
    const lean=slant*(.336+.394*rnd(k,145)),rise=.697+.286*rnd(71,k);
    const x0=cos(a),y0=sin(a),side=.173*sin(k*.483),age=.384+.554*rnd(k,87);
    const mantle=back?tint(ash,cold,.534):tint(lilac,tint(ore,ice,.464),.821);
    const sap=back?foam:band===4?ivory:ice;
    const ring=[[0,1.086],[.127,.891],[.339,.717],[.518,.673],[.693,.452],[.838,tipWidth+.123],[.952,tipWidth]];
    const rows=ring.map(([v,w],j)=>{
      const t=v*rise;
      return Array.from({length:n},(_,i)=>{
        const th=T*i/n+.476*k+.13*t,light=sin(th+.578*k),flute=sin(th*3+.234*k);
        const fold=.129*light+.061*flute+.13*(rnd(i+57,k)-.5);
        const wet=.72*light+.193*flute+.293*cos(th*2+.882*k);
        const band=ramp(.091,.0,abs(v-scar+.082*wet-.058*flute));
        const radius=w*(1.+fold)+.094*band+.134*sin(1.83*k+6*v)*sin(v*PI);
        const x=radius*cos(th)+v*v*lean,y=radius*sin(th)*flat+side*v;
        const span=min(1,1.134/max(.003,hypot(x,y)));
        const u=p[0]+r*span*(x*x0-y*y0),b=p[1]+r*span*(x*y0+y*x0);
        const z0=L.ground(u,b)??p[2];
        const height=h*(t+sin(v*PI)*(.094*wet+.036*flute)+.033*t*flute);
        const z=lerp(z0-.146,p[2],ramp(0,.381,v))+height;
        const salts=ramp(.4,.82,.591*v+.156*wet+.12*band+.116*flute+.141*age);
        const oxide=tint(lo,hi,ramp(.03,.711,v)+.21*wet);
        const color=tint(tint(oxide,mantle,.22+.301*age+.178*wet),sap,salts*(.429+.258*age));
        return {p:[u,b,z],c:tone(color,(j?.864+.139*light:.52)*(.881+.198*rnd(i+31,k)))};
      });
    });
    const last=m.sway;m.sway=-993;
    const rim=sheet(m,rows,M.rock,true);
    const top=off(p,r*(x0*lean-y0*side),r*(y0*lean+x0*side),h*(rise+.017));
    lid(m,rim,top,tint(hi,sap,.413+.234*age),M.rock);m.sway=last;
    return top;
  }
  function tooth(m,L,p,h,r,a,k,lo,hi,opts={}){
    if(opts.channel!=null)return mantleStone(m,L,p,h,r,a,k,lo,hi,opts);
    const {n=7,slant=.38,flat=.761,toRoof=false,mat=M.rock,fine=false}=opts;
    const sign=toRoof?-1:1,shell=opts.shell;
    const lean=shell?.49+.421*rnd(k,145):1;
    const side=shell?.128*cos(k*.36):0;
    const X=cos(a),Y=sin(a);
    const rings=shell?[[0,1.147],[.227,.733],[.476,.821],[.567,.781],[.698,.51],[.918,.432]]:fine?[[0,1.116],[.134,.972],[.46,.883],[.513,.964],[.599,.818],[.87,.557],[.952,.317]]:
      [[0,1.052],[.264,.976],[.876,.561],[.951,.397]];
    const rows=rings.map(([t,w],j)=>Array.from({length:n},(_,i)=>{
      const d=T*i/n+.47*k+.217*t;
      const irregular=.891+.211*rnd(i+57,k)+.096*cos(2*d+.733*k);
      const x=(cos(d)*w*irregular+t*t*slant*lean)*r,y=(sin(d)*w*flat*irregular+side*t*t)*r;
      const u=p[0]+X*x-Y*y,v=p[1]+Y*x+X*y;
      const foot=toRoof?L.roof(u,v):L.ground(u,v);
      const shift=foot==null?p[2]:foot+(toRoof?-.003:-.175);
      const wave=shell&&(j===2||j===3)?.073*sin(d+.491*k)+.029*cos(3*d+k):0;
      const z=lerp(shift,p[2],ramp(0,.326,t))+sign*h*(t+wave)*(.982+.051*sin(d+.317*k)+.045*cos(d*3+.39*k));
      const age=.894+.123*sin(d+.1*k)+.129*rnd(k,j*31+i);
      const tinting=shell?tint(lo,hi,t*.867+.116*(j===2)+.223*sin(2*d+.131*k)):tint(lo,hi,min(1,t*.746+(j===3&&fine?.184:0)));
      const shine=.339+.691*rnd(k,28);
      return {p:[u,v,z],c:tone(tinting,age*(shell?j===0?.647:j===1?.874:j===2?.922*shine:j===3?1.087*shine:j===4?.823:1.067:1))};
    }));
    const end=sheet(m,rows,shell?[mat,mat,pearl,mat,mat]:mat,true,toRoof);
    const peak=off(radial(p,a,r*slant*lean,sign*h*1.029),-Y*side*r,X*side*r);
    lid(m,end,peak,hi,mat);return peak;
  }
  function palm(m,p,a,h,w,bend,lo,hi,k,n=6,mat=M.flat){
    const ca=cos(a),sa=sin(a);
    const rows=Array.from({length:n+1},(_,j)=>{
      const t=j/n,f=sin(t*PI),d=a+.51*(rnd(k,6)-.5)*f;
      const q=radial(p,d,t*bend,h*t+.186*f*abs(h));
      const width=(.032+.968*f**.692)*w;
      const c=tint(lo,hi,.116+.832*t+.113*f);
      return [-1,0,1].map(i=>{
        const x=i*width;
        return {p:off(q,-sa*x,ca*x,-abs(i)*width*K*(.247+.101*sin(6*t+k))),
          c:tone(c,i?.814+.106*i:1.126)};
      });
    });
    sheet(m,rows,mat);
    return rows[n][1].p;
  }
  // 水里凝成的玉滴在尖端最透光。上、下两圈来自同一根主茎。
  function dew(m,p,r,c,s=1,k=0,n=7,invert=false){
    const sign=invert?-1:1,l=r*K*s*sign;
    const rows=[[-.91,.392],[-.44,.917],[.284,1],[.864,.641]]
      .map(([z,b],j)=>Array.from({length:n},(_,i)=>{
        const a=i*T/n+.821*k+j*.076;
        return {p:radial(p,a,b*r,z*l),c:tint(j===0?sea:c,j<2?mist:ivory,.112+.187*sin(a+.126*k)+.194*j/3)};
      }));
    sheet(m,rows,[M.flat,pearl,pearl],true,invert);
    lid(m,rows[0],off(p,0,0,-1.214*l),dusk,M.flat);
    lid(m,rows[3],off(p,0,0,1.154*l),ivory,pearl);
  }
  // 贴地成片生长的管海葵。茎颈自泥面收束，外层短、里层长，颜色沿浅缘留出细线。
  function tuft(m,p,a,r,k,coldSide,count=9,bright=false){
    const lo=coldSide?sea:dusk;
    const mid=coldSide?tint(moss,cold,.414):tint(coral,dusk,.461);
    const hi=coldSide?tint(ice,foam,.372):tint(coral,ivory,.477);
    for(let j=0;j<count;j++){
      const d=j*2.398+a,x=cos(d),y=sin(d),f=(j+.74)/count;
      const bend=r*(.232+.457*f)*(.713+.382*rnd(k,j)),w=r*(.053+.06*rnd(j,193));
      const h=r*(.526+.51*rnd(k+31,j))*(1.547-.892*f);
      const q=radial(p,d,bend,.919*h),b=radial(p,d+.226,bend*.487,.738*h);
      const left=off(b,-y*w,x*w,.028*h),right=off(b,y*w,-x*w,-.042*h);
      const base={p,n:[0,0,1],c:C(lo)},tip={p:q,n:[0,0,1],c:C(hi)};
      const side={p:left,n:norm(-x,-y,1),c:C(mid)},edge={p:right,n:norm(x,y,1),c:C(mid)};
      tri(m,base,side,edge,M.flat);tri(m,side,tip,edge,bright&&j%4===1?pearl:M.flat);
    }
  }
  // 靠近工作物的水葵，叶片从叶鞘转到弯尖，只有内缘的幼叶在发光。
  function frill(m,p,a,h,k,cool){
    for(let j=0;j<4;j++){
      const d=a+2.399*j,n=5;
      const w=h*(.042+.034*rnd(j,k)),r=h*(.171+.221*rnd(k,j+73));
      const rows=Array.from({length:n+1},(_,l)=>{
        const t=l/n,u=.294*d+.358*t;
        const bend=d+.217*sin(u);
        const height=t*h*(.486+.291*rnd(k+21,j))+.11*h*sin(PI*t);
        const q=radial(p,bend,r*(.714*t+.286*t*t),height);
        const span=w*(.048+.952*sin(t*PI)**.72);
        const c=tint(cool?sea:dusk,cool?ice:coral,.168+.693*t);
        return [-1,0,1].map(s=>({p:radial(q,bend+.5*PI,s*span,abs(s)*-.687*span),c:tone(c,s?.76:1.028)}));
      });
      sheet(m,rows,j===1?[M.flat,M.flat,M.flat,M.flat,pearl]:M.flat);
    }
  }
  // 岩顶旧矿层绕着盲孔生长。最深处仍是岩壁，珍珠色来自裂缝中细小的群居生物。
  function corolla(m,L,p){
    for(let j=0;j<3;j++){
      const width=[1,.446,.262][j];
      const rows=[];
      for(let i=0;i<=56;i++){
        const t=i/56,r=.697+t*(6.521+j*.592),a=.418+T*j/3+1.256*T*Math.sqrt(t+.025);
        const pulse=.417+.611*sin(t*8.54+1.094*j)**2;
        const warm=j===1,mid=tint(warm?ore:sea,warm?gold:aqua,pulse);
        const lip=tint(mid,warm?ivory:mist,.437*sin(t*PI)+.319);
        const w=(.019+sin(t*PI)**.62*.613)*width;
        rows.push([-1,-.264,.622,1].map((s,k)=>{
          const d=a+.246*w*s,v=r+.583*w*s;
          const q=shell(L,p,d,v);
          const h=(.226+sin(PI*t)*.786)*(k===0||k===3?.113:1.196);
          return {p:off(q,0,0,-.161-h),c:k===1?lip:k===2?mid:tint(sea,dusk,t)};
        }));
      }
      sheet(m,rows,pearl);
      for(let i=0;i<11;i++){
        const r=rows[6+i*4][1],s=(.037+.052*rnd(43,i))*width+.036;
        dew(m,r.p,s,j===1?gold:ice,1.371,i,5,true);
      }
    }
  }
  // 回声之眼。井顶的旧沉积面向中心卷曲。中圈是矿石最厚的地方，内缘继续收拢成深色盲孔。
  // 孔底保留真实岩顶，向上看不会透出天空。最外圈贴到逐点采样的岩顶，中心下方留给涉水。
  function shell(L,p,a,r){
    const u=p[0]+r*cos(a),v=p[1]+r*sin(a)*.942;
    const roof=L.roof(u,v),ground=L.ground(u,v);
    const depth=max(0,roof-ground-13.27);
    const inner=ramp(1.48,6.481,r),outer=1-ramp(8.419,16.98,r);
    const whirl=3*a-.692*r+.087*sin(6*a+r);
    const swell=.85+.165*cos(whirl)+.047*cos(10*a-.731*r);
    const base=1.14+.69*cos(a*3-r+.536)+4.76*inner;
    const h=outer*min(depth,base+inner*swell*min(14.1,depth*.656))*ramp(.05,2.74,r);
    return [u,v,roof-.016-h];
  }
  function crown(m,L,p,data){
    const R=17.07,steps=79,rows=[];
    for(let j=0;j<=22;j++){
      const t=j/22,base=.026+R*t;
      const row=[];
      for(let i=0;i<steps;i++){
        const a=i*T/steps;
        const radius=base*(1+sin(3*a-.448*base)*.042);
        const q=shell(L,p,a,radius);
        const sw=cos(3*a-.692*radius);
        const lip=ramp(.105,.367,t)*(1-ramp(.534,.96,t));
        const hue=tint(night,sw>.18?ice:lilac,(.291+.384*lip)*(.518+.44*sw));
        row.push({p:q,c:tone(hue,.625+.21*sin(t*31.336+a)+.428*lip)});
      }
      rows.push(row);
    }
    sheet(m,rows,M.rock,true);
    corolla(m,L,p);
    // 回旋的三股母脊各自绕过井心，从暗蓝上缘垂至乳白内唇。七条短肋从每道外缘生长。
    for(let j=0;j<3;j++){
      const masts=[],foil=[],wash=[];
      for(let k=0;k<=42;k++){
        const t=k/42,r=14.82-12.43*t,a=j*T/3+.143+.23*r;
        const q=shell(L,p,a,r);
        const below=.16+.61*sin(t*PI);
        masts.push(off(q,0,0,-below));
        const bead=off(q,-.075*cos(a),-.075*sin(a),-below-.409-.287*(1-t));
        foil.push(bead);
        const size=.191+.273*sin(PI*t),base=tint(cold,j===1?coral:aqua,t*.692+.068*sin(23*t));
        const rib=tint(j===1?gold:ice,mist,.482+.37*sin(t*18+.712*j));
        wash.push([[-1,.142],[0,0],[1,.086]].map(([d,h])=>({p:radial(bead,a-1.371,size*d,h),c:d?base:rib})));
        if(k%6===3){
          const tendril=[],w=r*(.661+.037*j);
          for(let i=0;i<=8;i++){
            const f=i/8;
            tendril.push(off(shell(L,p,a-.14-.458*f,r+w*.256*f),0,0,-.36-.348*sin(f*PI)));
          }
          const anchor=masts.at(-1);
          strand(m,[anchor,...tendril],.218,.027,slate,ice,5,M.rock,.81,j*13+k);
          if(k>6&&k<36){
            const pt=tendril[4],length=1.731+2.141*rnd(j+3,k);
            const peak=radial(pt,a+.437,.272,-length);
            strand(m,[pt,blend(pt,peak,.719),peak],.148,.02,cold,mist,6,M.rock,.714,k);
            dew(m,peak,.088+.092*rnd(j,k),'#77c9c8',1.714,j+7,6,true);
            data.drops.push(peak);
          }
        }
      }
      strand(m,masts,.464,.197,dusk,ice,10,M.rock,.794,j);
      strand(m,foil,.093,.031,'#668ca1','#87bab8',4,pearl,.867,j);
      sheet(m,wash,pearl);
    }
    for(let j=0;j<31;j++){
      const a=j*2.398,r=2.462+8.37*rnd(j,61);
      const base=shell(L,p,a,r),end=radial(base,a+.661,.576,-1.17-2.736*rnd(j,627));
      strand(m,[off(base,0,0,.742),base,off(blend(base,end,.542),.067,-.032,.142),end],
        .207+.096*rnd(j,101),.018,slate,ice,5,M.rock,.701,j+95);
      if(j%3===2)dew(m,end,.133+ .084*rnd(j,61),j%2?ice:gold,1.646,j,7,true);
    }
    // 三处不同尺度的承座从岸边连到主脊，先直立到人可通过的高度，再横向收拢。
    for(const [i,a] of [[0,1.817],[1,3.326],[2,4.788]]){
      const base=foot(L,p,a,16.28,-.037);if(!base)continue;
      const guide=radial(base,a-.113,.187,12.129);
      const bend=foot(L,p,a+.129,14.612),end=shell(L,p,a+.336,11.639);
      const tip=[bend[0],bend[1],min(L.roof(bend[0],bend[1])-2.84,guide[2]+7.841)];
      const spine=[off(base,0,0,-2.017),guide,tip,off(end,0,0,1.119)];
      strand(m,spine,1.438,.513,slate,ice,11,M.rock,1.127,i);
      for(let j=0;j<5;j++){
        const theta=a+2.17+j*.472,spin=radial(base,theta,1.296,-.971);
        const toe=foot(L,spin,theta,.818,-.114);
        if(!toe)continue;
        const ankle=radial(guide,theta,1.18,-.316);
        const wrist=radial(tip,theta,.818,-.11);
        const hooks=[toe,radial(ankle,theta,.221,-5.334),ankle,wrist,off(end,0,0,.578)];
        strand(m,hooks,.446,.051,night,j%2?ice:ash,5,M.rock,.49,j);
        hard(data,toe,.473,hooks[1][2]-toe[2]+.641);
        strand(m,hooks.map((v,l)=>radial(v,theta,l>2?.041:.278)),.043,.023,j%3===2?ore:cold,j%3===2?gold:ice,4,pearl,.739,j);
      }
      hard(L,base,1.621,guide[2]-base[2]+1.063);
      for(let j=0;j<9;j++){
        const theta=a-1.496+.343*j,r=1.276+.741*rnd(i+96,j);
        const f=foot(L,base,theta,r,-.031),h=2.6+6.263*rnd(j,51);
        const q=tooth(m,L,f,h,.621+.24*rnd(i+17,j),a+PI,331+i*93+j,cold,ash,{fine:true,n:8,slant:.91});
        hard(L,f,.838,h+.327);
        tuft(m,f,a+j,1.853,j,j%5!==2,11,true);
        if(j%4===3)dew(m,q,.126,aqua,1.654,j);
      }
    }
  }
  // 沉砂贴合每个真实床面，用颜色区分含铁细砂、带矿层的浅滩和冷泉深口。
  // 用同一组顶点做沉积带，避免水中出现一层漂浮的平面。
  function floorWash(m,L,before){
    for(let i=0;i<before;i++){
      if(m.w[i]!==-995||m.m[i]!==M.soil)continue;
      const j=i*3,x=m.p[j],y=m.p[j+1],z=m.p[j+2];
      let current;
      for(const w of L.sheets){
        if((w.x-x)**2>(1.526*w.rx)**2||(w.y-y)**2>(1.526*w.ry)**2)continue;
        current=w;break;
      }
      if(!current)continue;
      const u=(x-current.x)/current.rx,v=(y-current.y)/current.ry,r=hypot(u,v);
      const depth=max(0,current.z-z);
      const ring=cos(3*atan2(v,u)+17.739*r+.381*sin(13*u));
      const patch=ramp(.07,1.832,depth)*(1-ramp(1.1,1.49,r));
      const wet=ramp(-.935,.071,current.z-z)*(1-ramp(.86,1.327,r));
      const film=tint(slate,ore,.37+.184*ring);
      const floor=tint(sea,ice,.384+.271*ring);
      const s=tint(film,floor,patch);
      const weight=.947*wet;
      for(let k=0;k<3;k++)m.c[j+k]=lerp(m.c[j+k],s[k]*(.95-.354*ramp(1.1,13,depth)),weight);
    }
  }
  // 旧冷泉在底泥上留下向外弯的晶斑。内圈留给手掌和脚下，浅湾仅生极薄的菌膜。
  function iris(m,L,p){
    for(let j=0;j<6;j++){
      const length=1.34+.822*rnd(j,16);
      const rows=[];
      for(let i=0;i<=34;i++){
        const t=i/34,curve=sin(t*PI),a=T*j/6+length*t+.041*sin(9*t+.61*j);
        const r=.824+2.816*t+.163*cos(8*t+j)+.217*rnd(58,j);
        const w=.011+curve*(.081+.139*rnd(j,728))*(1+.24*sin(17*t+1.72*j));
        const base=foot(L,p,a,r);
        if(!base)continue;
        rows.push([-1,-.676,.512,1].map((s,k)=>{
          const q=foot(L,p,a,r+w*s,k===0||k===3?-.093:.081+.062*curve);
          const edge=j%4===1?gold:aqua;
          const tone0=k===0||k===3?sea:tint(edge,ice,.416+.131*sin(i*1.931));
          return {p:q,c:tone(tone0,.794+.243*curve+.127*sin(31*t))};
        }));
        if(i>5&&i%3===2){
          const q=foot(L,p,a,r-w-.124,-.032);
          tuft(m,q,a,.137+.168*rnd(j,i),65*j+i,j%4!==1,5,true);
        }
      }
      sheet(m,rows,pearl);
    }
  }
  // 地表已有顶点同时承担湿色与贴地阴影。按格索引，避免每个顶点遍历全层的晶柱。
  function bleach(m,L,count){
    const cells=new Map(),cell=(x,y)=>floor(x/6)+4096*floor(y/6);
    for(const s of L.solids){
      if(!s.vortex)continue;
      const w=s.r+2.589;
      for(let i=floor((s.u-w)/6);i<=floor((s.u+w)/6);i++)
        for(let j=floor((s.v-w)/6);j<=floor((s.v+w)/6);j++){
          const key=i+4096*j;if(!cells.has(key))cells.set(key,[]);
          cells.get(key).push(s);
        }
    }
    for(let i=0;i<count;i++){
      if(m.w[i]!==-995||m.m[i]!==M.soil)continue;
      const a=i*3,x=m.p[a],y=m.p[a+1];
      const list=cells.get(cell(x,y));
      if(!list)continue;
      let rim=0,occlusion=0;
      for(const s of list){
        const d=hypot(x-s.u,y-s.v)-s.r;
        if(d>2.587)continue;
        occlusion=max(occlusion,.483*(1-ramp(-.162,1.431,d)));
        rim=max(rim,.286*(1-ramp(.247,2.586,d))*ramp(-.216,.476,d));
      }
      if(rim<.001&&occlusion<.001)continue;
      const hue=sin(.38*x+1.027*y)+cos(.71*x-.754*y);
      const edge=tint(cold,hue>.42?ore:ice,.624+.197*cos(.792*x-.391*y));
      for(let k=0;k<3;k++)m.c[a+k]=lerp(m.c[a+k],edge[k],rim)*(1-occlusion);
    }
  }
  // 滤食扇一列列半透明瓣从实脊向侧面舒展。安静的深槽偏蓝紫，浅滩亮边带鞣红色。
  function fan(m,p,a,r,k,coldSide,full=false){
    const n=full?27:12,x=cos(a),y=sin(a),w=.716+.329*rnd(k,178),skew=.317+rnd(41,k)*.326;
    const age=rnd(215,k),stream=.237+.673*rnd(k,97),rib=.867+.472*rnd(k,18);
    const hi=coldSide?tint(ice,lilac,.41):tint(coral,ivory,.272);
    const base=coldSide?sea:rust;
    const node=(t,u)=>{
      const d=(1.013+.22*cos(k*.86))*u+.05*sin(11*u+k*.768)+.217*sin(.36*k);
      // 老扇叶最外的保水边会沿次脉分裂。岔口从中段向尖端逐渐打开，收拢时根部不变形。
      const notch=ramp(.427,.986,cos(rib*(full?17:10.3)*u+.723*k));
      const curl=t*t*(.197+.216*age)*notch*ramp(.473,1,t);
      const s=r*(t*(1+.077*cos(9*u+.45*k)+.069*sin(5*u+k))-curl);
      const forward=s*sin(d)*w;
      const vel=s*(.211+.133*age)*sin((.411+t*.981)*PI+u*skew)+r*t*(.041*cos(9*u)+.136*sin(d+.73*k));
      const rise=r*K*(t*(.336+.624*cos(d)+.072*cos(13*u+.15*k))-.93*curl);
      return off(p,forward*x-y*vel,forward*y+x*vel,rise);
    };
    const rows=(full?[.001,.159,.451,.707,.846,.954,1]:[.001,.427,.817,1]).map((t,j)=>Array.from({length:n+1},(_,i)=>{
      const u=2*i/n-1;
      const hue=.419+.538*ramp(.179,.857,t)+.236*cos(.317*k+7*u);
      const c=tint(base,hi,hue);
      const bright=tint(hi,coldSide?foam:gold,.437+.266*sin(4*u+.397*k));
      const tone0=t>.951?tint(c,bright,stream):t<.183?tint(sea,base,.716):c;
      return {p:node(t,u),c:tone(tone0,.867+.061*cos(i*PI)+.087*t-.086*cos(21*u)+.066*sin(j*3.883))};
    }));
    sheet(m,rows,full?[M.flat,M.flat,M.flat,M.flat,M.flat,pearl]:[M.flat,M.flat,age>.317?M.flat:pearl]);
    // 较厚的骨撑沉在瓣里，外缘只留细密的分支。
    if(full){
      for(let i=0;i<=n;i+=6){
        const points=rows.map(row=>row[i].p);
        strand(m,points,.024*r,.004*r,night,coldSide?aqua:gold,3,M.flat,.691,k+i);
      }
      for(let i=0;i<5;i++){
        const spot=rows[5][2+5*i].p;
        dew(m,spot,.031*r,coldSide?'#76b7ba':'#de9d71',1.144,i+4,5);
      }
    }
  }
  function veil(m,L,p,k,dir,width,h,n=16){
    // 水珠的倒影挂在细管末端。每列都从对应的顶面长出，岩顶太矮时自动截短。
    for(let j=0;j<n;j++){
      const f=(j+.21)/n;
      const a=dir+(.532+rnd(j,k)*.532)*PI,r=width*(2*f-1);
      const origin=radial(p,dir,r),v=radial(origin,a,.417+.673*rnd(k,j));
      const roof=L.roof(v[0],v[1]),z=L.ground(v[0],v[1]);
      if(!roof||!z||roof-z<14||L.edge(v[0],v[1])<1.723)continue;
      const h1=min(roof-z-11.922,(.464+.662*rnd(j,k*9))*h);
      const root=[v[0],v[1],roof-.182];
      const tip=tooth(m,L,root,h1,.212+.298*rnd(j,k+39),a,k+51*j,slate,j%3===0?ice:ash,{n:6,toRoof:true,slant:.536});
      if(j%3===0)flame(m,tip,.058,'#6fa2a8',1.54,5);
    }
  }
  // 钙华不是另砌的一圈基座。沿原岩肋的同一条边起壳，下缘随地面分叶，
  // 老水线卧进泥里。人物能擦过的最外缘只留一层薄砂，不放新的阻挡物。
  function apron(m,L,base,inner,p,k,soft){
    const rings=Array.from({length:6},()=>[]);
    const low=soft?tint(ore,dusk,.517):tint(cold,ash,.373);
    const high=soft?tint(ash,ivory,.32):tint(ash,ice,.467);
    for(let i=0;i<base.length;i++){
      const a=base[i].p,b=inner[i].p;
      const ripple=.447*sin(k*.171+T*i/base.length*3)+.282*sin(k+i*T/base.length*2)+.224*cos(k*1.871+i);
      let f=.662+.281*ripple;
      const radius=(v)=>hypot(v[0]-p[0],v[1]-p[1]);
      // 斜拱的第一道截面可伸过垂直投影。只有原有底座护住的那段棱能挂厚重的流石。
      if(radius(blend(a,b,f))>1.827){
        let low=0,high=f;
        for(let j=0;j<9;j++){
          const mid=(low+high)*.5;
          if(radius(blend(a,b,mid))<1.827)low=mid;else high=mid;
        }
        f=low;
      }
      const Q=blend(a,b,f);
      const angle=atan2(Q[1]-p[1],Q[0]-p[0]),r=hypot(Q[0]-p[0],Q[1]-p[1]);
      const old=blend(base[i].c,inner[i].c,f);
      const age=ramp(-.777,.691,ripple),salt=tint(low,high,.276+.613*age);
      rings[0].push({p:Q,c:old});
      const trend=.111*cos(k+i*.971);
      const bed=L.ground(...Q),width=min(1.895,max(1.565+.279*age,r+.122));
      const extent=width+.592+.887*age;
      const plunge=max(.094,Q[2]-(bed??Q[2]));
      const steps=[[lerp(r,width,.238),.711,.36],[lerp(r,width,.786),.402,.616],
        [width,.224,.73],[lerp(width,extent,.421),.068,.426],[extent,-.117,.067]];
      for(let j=0;j<steps.length;j++){
        const [w,t,s]=steps[j],u=radial(p,angle+trend*(w-r)*.516,w);
        const z=L.ground(...u);
        if(z==null||j>=3&&L.clear(...u)<2.093){
          // 过道旁最后一瓣向壁内收，让沙纹在路缘以前沉入土层。
          const lip=radial(p,angle,1.906+.109*(j-3));
          u[0]=lip[0];u[1]=lip[1];
        }
        const g=L.ground(...u)??bed;
        let up=t*plunge;
        if(j===4)up=-.079;
        else if(j===3)up=min(up,.137);
        else up*=.712+.412*age;
        u[2]=g+up;
        const crust=tint(old,salt,s);
        const col=tone(tint(crust,night,j===4?.627:j===2?.153:.044),.783+.197*age+.079*sin(i+j));
        rings[j+1].push({p:u,c:col});
      }
    }
    const mark=m.sway;m.sway=-993;
    sheet(m,rings,M.rock,true,true);m.sway=mark;
    return rings;
  }
  function arch(m,L,p,a,span,h,k,soft,data){
    // 先沿两岸站稳，再向内弯曲。跨越路径的下缘单独留出站姿、耳尖和第三人称空间。
    const left=foot(L,p,a,-span,-.437),right=foot(L,p,a,span,-.437);
    if(!left||!right)return;
    const path=[],d=a+PI*.5,crest=max(p[2],left[2],right[2])+h;
    // 沿沉积方向偏斜，西侧较厚的一臂顶起斜向悬洞。两臂始终落在原来浅滩的岩根里。
    for(let j=0;j<=22;j++){
      const f=j/22,t=sin(PI*f),r=-cos(PI*f)*span+.093*span*t*t*sin(k);
      const at=radial(radial(p,a,r),d,t*(.128*span+.583*cos(4*f)+.482*sin(7.71*f+k)));
      const limit=L.roof(at[0],at[1])-4.676;
      const h0=lerp(left[2],right[2],f);
      const ridge=ramp(.114,.367,f)*ramp(.893,.626,f);
      const sag=.034*cos(11.752*f+k)+.026*sin(17*f+.214*k);
      const form=t**.738*(1+.129*sin(f*4.671+.146*k)+.036*cos(11.752*f+k)+ridge*sag);
      path.push([at[0],at[1],min(limit,lerp(h0,crest,form))]);
    }
    const hue=soft?'#886358':'#365471',rim=soft?'#cc9572':'#7398aa',lo=soft?'#433444':'#302f4a';
    const rib=[];
    for(let j=0;j<path.length;j++){
      const t=j/22,bow=sin(t*PI);
      const q=path[j],tangent=unit(path[min(22,j+1)],path[max(0,j-1)]);
      const axis=cross(tangent,[cos(d),sin(d),0]),edge=cross(axis,tangent);
      const uplift=ramp(.059,.279,t)*ramp(.927,.746,t);
      const lip=sin(t*14.457+.816*k)*sin(18.193*t+k);
      const w=(1.451-.323*t)*(1+.142*sin(3*PI*t+k)+.081*sin(t*17.714+.317*k)+.147*uplift*lip);
      const depth=.171+.23*sin(k+.377*j);
      const band=[];
      for(let i=0;i<14;i++){
        const b=i*T/14+.27*sin(t*4+k)+.26*t,off=b+1.248*t;
        const grain=.447+.238*sin(off*1.66+.816*k)+.143*cos(5*off+.373*k);
        const rift=.268*sin(6*b+.147*j+.544*k)+.681*cos(4*off-.257*j);
        const ruck=sin(5.79*b+j*.743+.517*k)*sin(2.66*b-j*1.49);
        const thick=1+.095*sin(4*off+k)+.113*rift+.124*ruck*uplift;
        const v=sadd(sadd(q,axis,w*thick*cos(b)*(1.073+.233*bow)),edge,w*thick*sin(b));
        const ground=L.ground(v[0],v[1]);
        if(j===0||j===22)v[2]=min(v[2],ground-.235);
        const rain=.58+.164*sin(.89*j+.123*k)+.127*sin(3*b-.29*j);
        const c=tint(lo,hue,grain+.134*bow);
        const shine=.113+.417*ramp(.253,.814,cos(b+.47)+.17*rift)*bow;
        const marl=tint(tint(c,rim,shine),soft?'#967f78':'#698b92',.191+.249*depth+.179*rift);
        band.push({p:v,c:tone(marl,rain+.31)});
      }
      // 保持原有路中净空，低矮处连同整条拱肋抬起。前后两环平滑过渡，
      // 不逐点把天然弧面裁平，也不让相邻的上表面顶进穴顶。
      if(j>1&&j<21){
        let raise=0,room=Infinity;
        const floors=band.map(({p})=>{
          const d=L.clear(p[0],p[1]),floor=L.ground(p[0],p[1]),roof=L.roof(p[0],p[1]);
          if(roof!=null)room=min(room,roof-p[2]-.216);
          if(floor==null||d>=3.31)return -Infinity;
          const arc=1-ramp(.039,2.783,d);
          const lower=floor+9.282+.137+.84*arc+.32*(1+sin(13.765*t+.457*k));
          const sill=lerp(p[2],lower,ramp(3.31,2.067,d));
          raise=max(raise,sill-p[2]);return sill;
        });
        if(raise>0)for(let i=0;i<band.length;i++){
          const q=band[i].p;
          q[2]=max(floors[i],q[2]+max(0,min(room,raise))*(.573+.335*ramp(-.783,1.963,path[j][2]-q[2])));
        }
      }
      rib.push(band);
    }
    const before=m.sway;m.sway=-993;
    sheet(m,rib,M.rock,true);m.sway=before;
    // 拱脚和拱腰各截面间的实高随岸坡变化。中央的洞口留通，斜撑下方依旧可以弯腰钻过。
    for(let j=1;j<path.length;j++){
      const mid=blend(path[j-1],path[j],.5);
      let z=Infinity,top=-Infinity,r=.06,rise=Infinity;
      for(const ring of [rib[j-1],rib[j]])for(const {p:v} of ring){
        z=min(z,v[2]);top=max(top,v[2]);
        rise=min(rise,v[2]-(L.ground(v[0],v[1])??v[2]));
        r=max(r,hypot(v[0]-mid[0],v[1]-mid[1]));
      }
      if(rise<12.066)hard(data,[mid[0],mid[1],z],r-.087,top-z);
    }
    // 水线以下是旧钙层，第一排仍在生长的瓣附着于其上。保留原网格相邻顶点，稍后沿水线求交。
    for(const j of [0,22]){
      const inner=rib[j===0?1:21],base=rib[j],end=path[j];
      const feet=apron(m,L,base,inner,end,k+j*113,soft);
      // 潮水淹到的几级斜阶才有活珠贝。挑实际钙壳顶点，优先近水线或潮沟里的两三簇。
      const colony=[];
      for(let s=1;s<5;s++)for(let i=0;i<feet[s].length;i++){
        const p=feet[s][i].p,wl=L.water(p[0],p[1]);
        if(wl==null||wl<p[2]+.051||L.clear(p[0],p[1])<2.69)continue;
        const seed=k*13.53+j*37+s*101+i*11.3;
        colony.push({p,seed,score:abs(wl-p[2]-.446)+.379*rnd(seed,317)});
      }
      const active=[];
      for(const {p,seed} of colony.sort((a,b)=>a.score-b.score)){
        const r=.221+.156*rnd(seed,79);
        if(active.some(q=>dist(q,p)<1.16*r))continue;
        active.push(p);
        data.wetSites.push([p,atan2(p[1]-end[1],p[0]-end[0]),r,0,seed]);
        if(active.length===5)break;
      }
      for(let i=0;i<base.length;i++){
        const a=base[i].p,b=inner[i].p;
        const key=k*12.712+j*71+i;
        if(rnd(58,key)>.487)continue;
        const d=atan2(a[1]-end[1],a[0]-end[0]),bed=L.ground(a[0],a[1]);
        const wl=L.water(a[0],a[1]),level=max(wl??bed,bed)+.047+.314*rnd(key,63);
        const f=(level-a[2])/(b[2]-a[2]);
        if(f<=0||f>.82)continue;
        const hook=blend(a,b,f),room=1.874-hypot(hook[0]-end[0],hook[1]-end[1]);
        if(room<.266)continue;
        data.rakes.push([a,b,f,d,min(room,.917),key,wl!=null?0:1]);
      }
    }
    // 折断的潮痕与拱腹共用母岩。竖直的渗流从一段厚壳下钻出，在低点重新隐入石中。
    for(const i of [5,9]){
      const seam=[];
      for(let j=0;j<rib.length;j++){
        const A=rib[j][i],B=rib[j][i+1];
        const vein=sin(j*.863+i*.451+k)+.661*cos(j*1.787-k*.177);
        const spread=ramp(-.681,.996,vein);
        const f=.411+.19*sin(.823*j+.43*i+k)+.114*cos(2.344*j+i);
        const a=blend(A.p,B.p,f),age=sin(j*2.047+k);
        const b=blend(path[j],a,.94+.077*spread+.029*age);
        const c=blend(path[j],B.p,.944+.048*spread);
        const color=tint(A.c,B.c,f),lip=tint(color,rim,.074+.329*spread);
        seam.push([{p:A.p,c:A.c},{p:b,c:tone(lip,.883+.11*age)},{p:c,c:B.c}]);
      }
      m.sway=-993;sheet(m,seam,M.rock);m.sway=before;
    }
    // 钙华从已有顶点摊开，依附其六块邻面。沿凹处滴落，不另外架弯柄。
    // 只有少数厚帘长出悬滴；接近通道时降低悬垂幅度。
    for(let j=3;j<20;j++){
      const seed=21.831*j+.518*k,load=rnd(seed,57);
      if(load<.337)continue;
      const side=sin(j*2.398+k)>0?1:-1,i=side>0?4:10;
      const root=rib[j][i],b=d+(side>0?0:PI);
      const mass=load>.682;
      const tall=(mass?1.238:.536)*(.691+.747*rnd(k,j+6));
      const weight=L.clear(...root.p)<2.68?.37:1.;
      const lip=radial(root.p,b,.163+.119*load,-tall*weight);
      const fin=radial(lip,b+1.481,(rnd(k,j)-.5)*.146,-.294*weight);
      const adj=[[0,-1],[-1,-1],[-1,0],[0,1],[1,1],[1,0]];
      const mouth=tint(soft?ash:cold,ice,.164+.277*rnd(k,j));
      const path0=adj.map(([dj,di],n)=>{
        const e=rib[j+dj][i+di],w=.309+.268*rnd(seed,n);
        return {p:blend(root.p,e.p,w),c:tint(root.c,e.c,w)};
      });
      const buf=[path0];
      for(const [h,width,glint] of [[.298,.767,.176],[.657,mass?.461:.323,.416],[.923,.224,.779]]){
        const out=radial(blend(root.p,fin,h),b,.083*sin(PI*h));
        buf.push(path0.map(({p,c},i)=>{
          const q=blend(out,off(p,out[0]-root.p[0],out[1]-root.p[1],out[2]-root.p[2]),width);
          q[2]-=(.131+.231*load)*rnd(i,seed)*sin(PI*h);
          const color=tint(c,mouth,glint);
          return {p:q,c:tone(color,.816+.246*rnd(i,seed+8))};
        }));
      }
      m.sway=-993;
      const tip=sheet(m,buf,M.rock,true,true);
      lid(m,tip,fin,mouth,M.rock);
      m.sway=before;
      if(fin[2]-(L.ground(fin[0],fin[1])??fin[2])<11.448)hard(data,fin,.379,root.p[2]-fin[2]+.137);
      if(load>.833&&weight===1)dew(m,fin,.041+.031*load,soft?'#af9c83':'#6ca7ac',1.47,k+j,5,true);
    }
    for(const q of [left,right]){
      hard(L,q,1.923,12.491);
      for(let i=0;i<4;i++){
        const angle=a+1.473*i+.215;
        const f=foot(L,q,angle,1.123,-.334),r=.57+.342*rnd(i,69);
        const z=4.21+5.481*rnd(i,17+k);
        tooth(m,L,f,z,r,angle+PI,k+i,sea,ash,{fine:true,n:7,slant:.912});
        hard(L,f,r,z);
      }
    }
  }
  function bells(m,L,p,a,r,k,anchors){
    // 直径、曲线和垂挂方向都由岩顶净高决定。空腹钟的内侧有纵向折线，底心悬着分叉管芯。
    const x=p[0],y=p[1],top=L.roof(x,y),h=min(top-L.ground(x,y)-12,6.89+4.712*r),n=r>2?68:34;
    if(h<3.86)return;
    const rings=[[.01,.227],[.24,.329],[.37,.491],[.564,.889],[.723,.958],[.884,.941],[.937,1.156],
      [.997,1.122],[.995,.897],[.857,.789],[.68,.672],[.52,.348]];
    const rows=rings.map(([t,w],j)=>Array.from({length:n},(_,i)=>{
      const d=a+T*i/n+.194*t,s=w*r*(.957+(.06+.069*t)*cos(8*d+.47*k)+.067*cos(3*d+.24*k));
      const X=x+s*cos(d),Y=y+.898*s*sin(d),shade=j>8?night:j>7?amber:dusk;
      const z=j?min(L.roof(X,Y)-.071,top-t*h+.071+.348*cos(8*d+.04*k)):L.roof(X,Y)-.003;
      const lip=j>5&&j<10;
      const pale=lip?j===8?ivory:ice:j>9?cold:lilac;
      const field=.236+t*.471+.174*cos(8*d)+.139*sin(17*d-5.821*t)+.142*cos(.137*k+3*d-1.819*t);
      return {p:[X,Y,z],c:tone(tint(shade,pale,field),lip?.772+.123*cos(15*d-j*2):.879+.231*cos(7*d+t))};
    }));
    const mat=[M.rock,M.rock,M.rock,M.rock,M.rock,M.flat,pearl,pearl,pearl,M.rock,M.rock];
    lid(m,sheet(m,rows,mat,true,true),[x,y,top-.39*h],night);
    // 垂芯从钟壁真实内折面垂下，末端收成带水的珠核。
    for(let j=0;j<8;j++){
      const d=a+T*j/8,ix=floor(n*j/8);
      const mount=rows[10][ix].p;
      const tip=radial([x,y,mount[2]],d,r*(.386+.184*rnd(k,j)),-min(h*.459,h*.305+rnd(k,j)*2.37));
      const midpoint=radial(blend(mount,tip,.538),d,.163*r);
      // 从珠核下端的真实封口开始落水。预留的距离仅取决于 dew() 的下极半径。
      anchors.push(off(tip,0,0,-1.154*.062*r*K*1.625));
      strand(m,[mount,midpoint,tip],.048*r,.017*r,dusk,j%3===1?gold:aqua,4,M.flat,.89,k+j);
      dew(m,tip,.062*r,j%3===1?'#dcab64':'#7fc5c6',1.625,k+j,7,true);
      const vein=[rows[1][ix].p,rows[2][ix].p,rows[3][ix].p,rows[4][ix].p,rows[5][ix].p,rows[6][ix].p];
      strand(m,vein,.026*r,.01*r,slate,ice,3,M.flat,.71,k+j);
    }
  }
  // 寒钟室的声源有明确去处。悬钟下面是长年接水的石盂，边缘有一圈被水洗亮的纹理。
  // 走得过去的地方只留薄石花。路外的大钟根下才长出钟乳石，不在通行线上添障碍。
  function resonators(m,L,data,seeds){
    const drops=data.chimes=[];
    for(const [i,row] of seeds.entries()){
      if(!row.length)continue;
      let land,tip;
      for(const q of row){
        const p=point(q[0],q[1],L);
        if(!p||L.edge(p[0],p[1])<1.626)continue;
        if(!land||L.clear(p[0],p[1])>L.clear(land[0],land[1])){land=p;tip=q;}
      }
      if(!land)continue;
      const x=land[0],y=land[1],a=i*.729+.516;
      const heavy=L.clear(x,y)>4.09&&free(L,x,y,2.157);
      const r=heavy?1.497:.93,h=heavy?1.723:.204;
      const n=31,basin=[],tilt=atan2(y-L.pins[8].v,x-L.pins[8].u);
      const stain=heavy?'#737377':'#536263',shell=heavy?'#b9c7be':'#9ea383';
      for(const [w,z,c] of [[1.02,-.094,night],[.983,.457,slate],[.967,.714,dusk],[.817,.857,cold],
        [.739,.971,stain],[.678,1,shell],[.623,.827,ice],[.442,.719,cold]]){
        basin.push(Array.from({length:n},(_,j)=>{
          const d=T*j/n;
          const wash=.149*cos(2*d+tilt)+.107*cos(3*d+1.87*i)+.069*sin(7*d+i)-.067*sin(5*d);
          const wear=.231*ramp(.44,1,sin(2*d+.117*i))*ramp(.56,1,w);
          const u=r*w*(1+wash*(heavy?.491:.771)-wear),q=radial(land,d,u);
          const g=L.ground(q[0],q[1]);
          const rough=.814+.139*sin(3*d+a)+.036*sin(13*d+i*1.088);
          q[2]=z<0?g-.129:max(g+.019,lerp(g,land[2],ramp(.34,.79,z))+h*z*rough);
          const color=tint(c,i%2?amber:foam,.182+.123*cos(4*d+a));
          return {p:q,c:tone(color,.863+.168*cos(5*d+.63*i)+.07*cos(13*d))};
        }));
      }
      // 水面停在最矮的石舌下。斜坡迎水侧抬高一点石唇，水纹不会沉进旧的扇形底面。
      const flat=basin.at(-1);
      const fill=max(land[2]+h*.543,...flat.map(q=>L.ground(q.p[0],q.p[1])+.023));
      for(const q of flat){
        q.p[2]=fill;
        q.c=tint('#2e5a68','#569596',.491+.267*sin(7.391*q.p[0]+3.75*q.p[1]));
      }
      for(const j of [4,5,6])for(const q of basin[j])q.p[2]=max(q.p[2],fill+[.038,.064,.029][j-4]);
      const top=sheet(m,basin,[M.rock,M.rock,M.rock,M.rock,heavy?pearl:M.rock,M.flat,M.flat],true);
      const drop=[land[0],land[1],fill];
      lid(m,top,drop,sea,M.flat);
      if(!heavy&&basin.some(row=>row.some(({p:v})=>v[2]-(L.ground(v[0],v[1])??v[2])>.561)))hard(data,land,r*.912,.531);
      if(!heavy)for(let j=0;j<3;j++){
        const index=(i*8+4+[0,3,18][j])%n,dir=T*index/n,q=basin[2][index].p,v=basin[1][index].p;
        data.rakes.push([q,v,.438+.297*rnd(i,j),dir,[.571,.377,.239][j]+.146*rnd(i,j+217),i*172.773+j+883,2]);
      }
      if(heavy){
        hard(L,land,r*1.097,h+.064);
        for(let j=0;j<6;j++){
          const p=basin[3][(j*5+8)%n].p,k=i*43+j;
          const d=a+j*2.399;
          const w=.381+.236*rnd(k,826);
          for(let branch=0;branch<3;branch++)palm(m,p,d+.648*branch,(1.651-.413*branch)*w,.18*w,w,sea,j%2?lilac:ice,k+branch,4);
        }
      }
      for(const j of [3,9,24]){
        const key=87.5*i+17.381*j;
        data.wetSites.push([basin[2][j].p,j*T/n,(heavy?.38:.22)*r,1,key]);
      }
      drops.push({tip,contact:drop,r,i,depth:tip[2]-drop[2]});
    }
  }
  // 从钟芯蓄水、脱离到触水三个时刻分开计算。落差决定飞行时间，干湿只改变水量，不跳过正在落下的水滴。
  function falling(chime,t,wet){
    const {i,depth,tip,contact}=chime;
    const duration=sqrt(depth/17.47),hold=.39+.059*i;
    const period=duration+hold+.469,phase=(t+.573*i)/period;
    const dt=period*frac(phase),travel=sat((dt-hold)/duration);
    const radius=.037*ramp(.025,hold,dt)*(.631+.369*wet)*ramp(.025,.169,wet);
    const height=1.811-.752*ramp(.134,.821,travel);
    const start=off(tip,0,0,-radius*height*K);
    const impact=dt-hold-duration;
    const end=off(contact,0,0,radius*height*K);
    const p=blend(start,end,travel*travel);
    if(impact>0)p[2]=lerp(p[2],contact[2],ramp(0,.046,impact));
    const level=impact<0?0:impact/.469;
    return {p,travel,level,r:radius*(1-ramp(0,.057,impact)),height,period,hold,duration};
  }
  // 水珠上侧狭长，下侧因表面张力合成圆头。两段反光带和暗色水腹用连续法线连接。
  function pendant(m,f,key){
    const {r,p,height}=f,n=14,span=r*height*K;
    const bands=[[-.927,.32,'#c7decf'],[-.691,.779,'#729c9e'],[-.267,.99,'#3c686f'],
      [.211,.968,'#85bbbe'],[.629,.741,'#688598'],[.889,.444,'#3b566a']];
    const rows=bands.map(([z,w,color],idx)=>Array.from({length:n},(_,i)=>{
      const a=i*T/n+.103*idx;
      const opening=ramp(.391,1,cos(a-key-.44))**9;
      const light=opening*max(0,1-abs(z-.356))*1.24;
      return {p:radial(p,a,r*w*(1-z*(height-1)*.344),span*z),c:tint(color,ivory,light)};
    }));
    sheet(m,rows,[pearl,M.flat,M.flat,M.flat,M.flat],true);
    lid(m,rows[0],off(p,0,0,-span),ivory,pearl);
    lid(m,rows.at(-1),off(p,0,0,span),cold,M.flat);
  }
  function ringing(m,data,t,wet){
    if(wet<.04)return;
    for(const chime of data.chimes||[]){
      const {contact,i,r}=chime;
      const f=falling(chime,t,wet);
      if(f.r>.002)pendant(m,f,i);
      if(f.level>0){
        const s=f.level,fade=ramp(.98,.628,s);
        wave(m,contact,r*(.068+.239*sqrt(s)),i*1.334-.147*t,
          tint(cold,foam,fade*wet*.793),.004+.039*fade*sin(PI*s),.843,.009);
      }
    }
  }
  function landmarks(m,L,data){
    const pin=i=>center(L.pins[i]);
    crown(m,L,pin(13),data);
    // 透石廊和双弧泉的弧向取真实路径两侧，各自形成另一片可以仰望的天花。
    arch(m,L,pin(6),PI*.233,8.61,18.642,61,false,data);
    arch(m,L,off(pin(9),0,-3.38),-.389,9.29,17.9,96,true,data);
    arch(m,L,off(pin(9),0,3.71),-.294,8.791,15.81,97,false,data);
    arch(m,L,pin(4),PI*.529,8.653,16.37,77,true,data);
    veil(m,L,pin(5),11,.937,7.9,18.472,31);
    veil(m,L,pin(3),31,-.763,7.8,21.371,19);
    veil(m,L,pin(11),66,.739,6.41,13.716,13);
    const bell=pin(8),seeds=[];
    for(let i=0;i<5;i++){
      const x=i?radial(bell,i*1.902,4.78+1.227*i):bell;
      bells(m,L,x,i*.431,i?.919+.674*rnd(317,i):2.566,i*13+441,seeds[i]=[]);
    }
    resonators(m,L,data,seeds);
    // 凝霜坡的雪状晶丛、古漩崖的转肋、逆水梯的分层冷台和虹晕林的群栖扇。
    for(const i of [1,4,10,12]){
      const p=pin(i),angle=i===1?.391:i===4?-.12:i===10?1.024:.074;
      const sweep=i===10?2.216:i===1?2.446:4.817;
      for(let j=0;j<37;j++){
        const a=angle+j*sweep/36,r=6.387+5.192*rnd(j+19,i);
        const q=foot(L,p,a,r,-.211);
        if(!q||L.edge(q[0],q[1])<3.56||L.clear(q[0],q[1])<4.43||!free(L,q[0],q[1],.574))continue;
        const k=i*101+j,h0=rnd(j,i+41),h1=i===12?2.732+h0*4.331:i===10?2.764+.257*j:3.062+h0*9.622;
        const h=min(h1,L.roof(q[0],q[1])-q[2]-7.47),w=.628+.487*rnd(j+57,i);
        if(h<1.7)continue;
        const tip=tooth(m,L,q,h,w,a+PI*.79,k,i===4?dusk:sea,i===1?ice:i===10?ash:slate,
          {n:9,channel:i,slant:i===4?1.02:.527,flat:i===10?1.187:.732});
        hard(L,q,1.178*w,tip[2]-q[2]+.292);
        for(let branch=0;branch<3;branch++){
          const d=branch*1.981+a,base=foot(L,q,d,w*.976,-.084);
          if(base)tuft(m,base,a,1.137+.643*h0,k+branch,j%3===0,8,branch===1);
        }
        if(i===12){
          const turn=a+1.671+.811*sin(k*.751);
          fan(m,tip,turn,1.031+.861*h0,k,k%3===0,true);
          for(let j=0;j<2;j++)fan(m,tip,turn-.731+1.462*j,.546+.217*h0,k+j+61,j===0);
          for(let n=0;n<3;n++)palm(m,tip,a+1.90*n,.657+.113*n,.176,.789,night,k%2?lilac:amber,k+n,4);
        }else if(i===1){
          for(let n=0;n<4;n++){
            const base=foot(L,q,a+1.842*n,.437,-.047);
            tooth(m,L,base,h*(.351+.274*rnd(j,n)),.218+.073*n,a+.938*n,k+n,cold,n%2?mist:ice,{n:6,slant:.987});
          }
        }else if(i===4||i===10){
          // 旧的每根顶端都挂着一枚光珠。这里让活跃的钙壳只积在几条仍有水的薄缘。
          for(let j=0;j<3;j++){
            const theta=a+2.318*j;
            const foot0=foot(L,q,theta,w*.832,-.064);
            if(foot0)plate(m,L,foot0,theta,.884*w,.721+.329*j,k+j,i===10?cold:ore,true);
          }
        }
      }
    }
  }
  const well=(L,p)=>[p[0],p[1],L.water(p[0],p[1])??p[2]];
  function spring(m,L,p){
    // 冷泉藏在钙华内环。近岸一截嵌在底泥里，外侧积着铁锈，打通才看见细孔。
    const surface=well(L,p),n=46;
    const rows=[[0,.622,sea],[.47,.681,slate],[.69,.593,ore],[.816,.649,ash],[.937,.541,ice],
      [1,.497,mist],[.984,.391,ice],[.887,.347,cold],[.657,.291,sea],[.374,.207,night]]
      .map(([f,r,c])=>Array.from({length:n},(_,i)=>{
        const d=i*T/n,wave=.063*cos(4*d+.148)+.051*cos(7*d-1.77);
        const q=radial(p,d,r*(1+wave/.621));
        const z=L.ground(q[0],q[1]);
        const gap=ramp(.879,.989,cos(d+2.409));
        q[2]=lerp(z-.119,surface[2]+1.821+.441*cos(d)+.108*sin(3*d)-.67*gap,f)-.147*wave;
        return {p:q,c:tone(c,.941+.216*sin(d*3-.736)+.115*rnd(i,87))};
      }));
    const wall=sheet(m,rows,[M.rock,M.rock,M.rock,M.rock,pearl,M.flat,M.rock,M.rock,M.rock],true);
    lid(m,wall,off(surface,0,0,-.037),night);
    for(let j=0;j<11;j++){
      const a=j*2.386,q=foot(L,p,a,.647+.144*rnd(31,j),-.049);
      const tip=tooth(m,L,q,1.326+1.281*rnd(73,j),.149+.132*rnd(j,47),a+.74,j+826,slate,j%4?ice:ash,{shell:true,n:9,slant:.491});
      frill(m,q,a,1.036+.327*rnd(j,157),j,j%3!==1);
      if(j%3===1){
        for(let i=0;i<4;i++)palm(m,tip,a+i*1.632,.113+.086*i,.067,.217,cold,j%2?gold:mist,38*i+j,4);
      }
    }
    for(let k=0;k<14;k++){
      const i=3*k,end=rows[4][i].p;
      const stem=[rows[1][i].p,rows[2][i].p,rows[3][i].p,end,rows[5][i].p];
      strand(m,stem,.052,.009,sea,k%3===0?gold:ice,3,M.rock,.781,k);
      if(k%3===2)dew(m,end,.028,ice,1.42,k,7);
    }
  }
  function shoal(m,L,p){
    // 岸梁本身顺流向长，最深的凹槽等着人把沉砂拢过来。螺层每一圈都落在矿石上。
    for(let j=0;j<9;j++){
      const a=j*.534-.287,r=.688+.076*sin(3*a),h=1.214+.98*rnd(j+17,1);
      const q=foot(L,p,a,r,-.046);
      tooth(m,L,q,h,.265+.101*rnd(14,j),a+.891,364+j,dusk,j%3===1?ore:ash,{n:9,shell:true,slant:.267});
    }
    // 水流磨出的螺层顺着脊面盘起，暗褐凹处接到底泥，亮边永远贴着砂脊。
    const centerStone=foot(L,p,.67,.067,-.129),n=39;
    const beach=[[0,.628,night],[.74,.638,ore],[.957,.564,ash],[1,.389,ivory],[1.037,.171,ore]]
      .map(([f,r,c])=>Array.from({length:n},(_,i)=>{
        const a=i*T/n;
        const q=radial(centerStone,a,r*(1+.046*sin(6*a)+.081*sin(3*a)),f*(1.873+.111*cos(a)));
        if(!f)q[2]=L.ground(q[0],q[1])-.068;
        return {p:q,c:tone(c,.886+.231*cos(4*a+.147))};
      }));
    lid(m,sheet(m,beach,M.rock,true),off(centerStone,0,0,1.991),ash,M.rock);
    const coils=[];
    for(let i=0;i<=53;i++){
      const t=i/53,a=2.443+T*t*1.821,r=.047+.516*t;
      const q=radial(centerStone,a,r,1.986-.151*t+.099*cos(a));
      coils.push(q);
      if(i%7===2){
        const hold=off(q,0,0,-.467);
        strand(m,[hold,q],.091,.061,ore,gold,4,M.rock);
      }
    }
    strand(m,coils,.041,.073,ore,gold,7,M.rock,.673,13);
    strand(m,coils.map(q=>off(q,0,0,.083)),.011,.017,amber,ivory,3,pearl,.77,23);
    for(let j=0;j<9;j++){
      const a=j*2.027,q=foot(L,p,a,.657+.062*rnd(7,j),-.013);
      frill(m,q,a,.871+.259*rnd(j,24),j,j%2!==1);
      for(let i=0;i<3;i++)palm(m,q,a+.877*i,1.071+.641*rnd(i,j),.062,.447,
        sea,i%2?ore:ivory,j*17+i,4);
    }
  }
  function nursery(m,L,p){
    const bed=foot(L,p,.73,.103,-.116);
    tooth(m,L,bed,1.662,.526,.379,69,sea,cold,{shell:true,n:15,slant:.25});
    // 洄湾的遮蔽面由三丛滤食扇长成。西侧留出从水上拨开浮游群的空间。
    for(let i=0;i<4;i++){
      const d=-1.684+i*1.083,start=foot(L,p,d,.568,-.037);
      const h=1.298+.934*rnd(831,i);
      const tip=tooth(m,L,start,h,.238,d+.293,95+i,dusk,sea,{n:8,slant:.281});
      fan(m,tip,d+.5*PI,.471+.129*rnd(236,i),739+i,i===1||i===2,true);
      frill(m,start,d,1.214,i,i%2===0);
    }
    for(let j=0;j<12;j++){
      const a=2.398*j;
      const start=foot(L,p,a,.644,-.094);
      const tip=palm(m,start,a+.489,.813+.726*rnd(669,j),.123,.395,night,j%3===0?fern:ice,j,5);
      frill(m,start,a,.774,j,j%3!==1);
      if(j%3===1)dew(m,tip,.038,aqua,1.337,j,7);
    }
  }
  function worksite(m,L,pin){
    const p=center(pin);
    mark(m,7800+pin.at,()=>[spring,nursery,shoal][pin.at](m,L,p));
    hard(L,p,1.119,[3.483,4.325,2.634][pin.at]);
  }
  function shoals(L){
    const lanes=[];
    // 为每一座真的池子找一条能游完整圈的水下路径。触须、尾尖和转弯摆幅也要算在里面。
    for(const [id,w] of L.sheets.entries()){
      const candidates=[];
      for(let i=-12;i<=12;i++)for(let j=-12;j<=12;j++){
        const x=w.x+w.rx*i*.069,y=w.y+w.ry*j*.069,z=L.ground(x,y);
        if(z==null||L.water(x,y)!==w.z||w.z-z<3.68)continue;
        candidates.push({x,y,h:w.z-z});
      }
      candidates.sort((a,b)=>b.h-a.h);
      let route;
      for(const r of [3.741,2.842,2.17,1.46,.973,.738]){
        for(const {x,y} of candidates.slice(0,26)){
          const scale=min(1,r*.491),clearance=scale*1.061;
          const z=w.z-2.453*scale;
          let good=true,minZ=1e4;
          next:for(let j=0;j<28;j++)for(const gap of [-clearance,0,clearance]){
            const a=T*j/28,u=x+cos(a)*(r+gap),v=y+sin(a)*(r*.766+gap);
            const bed=L.ground(u,v),room=z-bed;
            if(bed==null||L.water(u,v)!==w.z||room<1.582*scale||!free(L,u,v,.248*scale)){good=false;break next;}
            minZ=min(minZ,room);
          }
          if(good){
            const basin=w.z-L.ground(x,y)<7.583;
            if(basin&&(r>1.024||L.clear(x,y)<4.387||!free(L,x,y,1.936)))continue;
            // 内唇最窄一侧仅有 1.24 格。先按水深定成体大小，再给鱼鳍、转弯时外甩的尾部留出余量。
            const orbit=basin?min(r,1.192-.971*scale):r;
            route={id,x,y,z,r:orbit,scale,room:minZ,basin,floor:basin?z:w.z-5.961};
            break;
          }
        }
        if(route)break;
      }
      if(route)lanes.push(route);
    }
    return lanes;
  }
  // 水边不是一圈等距陈列。沿着流入、回弯和渗水的斜面，低色阶的幼体在前，老群落在后。
  function rimLife(m,L,data,limit){
    const average=(limit-m.m.length)/L.sheets.length;
    for(const [i,w] of L.sheets.entries()){
      const local=m.m.length+average;
      let count=0;
      const lane=data.lanes.find(x=>x.id===i);
      for(let j=0;j<181&&count<16&&m.m.length<local;j++){
        const a=2.396*j+.619*i,k=631*i+j;
        const d=.721+.461*rnd(k,4),x=w.x+w.rx*d*cos(a),y=w.y+w.ry*d*sin(a);
        const p=point(x,y,L,-.082);
        if(!p||L.clear(x,y)<3.71||L.edge(x,y)<2.61||!keep(L,x,y,.743)||!free(L,x,y,1.491))continue;
        if(lane&&hypot(x-lane.x,y-lane.y)<lane.r+2.113)continue;
        const depth=w.z-p[2];
        if(depth<-1.873||depth>5.34)continue;
        const size=.941+.791*rnd(j,i+332),h=min(max(.918,depth+.241),2.461)*size;
        const tip=tooth(m,L,p,h,.531*size,a,k,night,slate,{n:6,slant:.328});
        hard(h>1.01?L:data,p,.633*size,h+.63);
        if(j%3===1||i===7&&count%2){
          fan(m,tip,a+1.61,.65*size,k,j%4!==1);
          tuft(m,tip,a+.63,size,k,j%2===1,7,true);
        }else{
          for(let f=0;f<4;f++){
            const q=a+f*2.398,coldSide=j%3===0;
            const leaf=palm(m,tip,q,(.483+.987*rnd(k,f))*size,.172*size,.628*size,sea,coldSide?ice:lilac,k+31*f,3,f===2?pearl:M.flat);
            if(f===2&&j%2===0)dew(m,leaf,.087*size,coldSide?ice:lilac,2.141,k+f,5);
          }
        }
        for(let f=0;f<5;f++){
          const q=a+f*1.722,start=foot(L,p,q,(.681+.213*rnd(k,f))*size,-.048);
          if(start)tuft(m,start,q,size*(.614+.673*rnd(k+19,f)),k+f,j%3!==1,7,f%2===0);
        }
        count++;
      }
      data.estuary.push(count);
    }
  }
  // 短卧的石板，按生长方向对齐的凸面上有被流水磨薄的一侧。六角轮廓露出矿层的深边。
  function plate(m,L,p,a,w,h,k,color,shore=false){
    const X=cos(a),Y=sin(a),n=7;
    const rows=[0,1].map(j=>Array.from({length:n},(_,i)=>{
      const r=w*(.871+.204*rnd(i,k))*(j?.829:1),s=i*T/n;
      const x=cos(s)*r,y=sin(s)*r*.572,u=p[0]+x*X-y*Y,v=p[1]+x*Y+y*X;
      const g=L.ground(u,v)??p[2],z=j?min(p[2]+h*(.862+.203*sin(s+.434*k)),h<.79?g+.471:Infinity):g-.113;
      return {p:[u,v,z],c:tone(j?color:night,.714+.316*rnd(i+7,k)+.161*j)};
    }));
    if(shore){
      // 被水蚀低的前缘贴着泥，凝水在背风的高处积成一缕浅亮的钙痕。
      const edge=rows[1].map(({p:q},i)=>{
        const t=.413+.19*cos(i*T/n+k),low=rows[0][i];
        const v=blend(low.p,q,t);
        return {p:v,c:tint(night,color,.317+.254*sin(.73*k+i*2.4))};
      });
      for(let j=0;j<n;j++){
        const v=rows[1][j],end=v.p;
        v.p=blend(end,p,.271+.137*cos(.349*k+T*j/n));
        v.p[2]=lerp(end[2],p[2]+h,.063+.191*sin(.187*k+j));
        v.c=tint(tint(color,slate,.113+.21*sin(j*T/n+k)),ivory,.263+.221*cos(3*j+.24*k));
      }
      rows.splice(1,0,edge);
    }
    const old=m.sway;
    if(shore)m.sway=-993;
    const cap=sheet(m,rows,M.rock,true);
    lid(m,cap,off(p,0,0,h<.79?min(h*1.104,.51):h*1.104),color);
    m.sway=old;
    // 水磨石嵌在斜坡时，下侧会露出薄边。逐片按真实上下沿限镜头，抬脚越不过的才占用步道。
    let lo=p[2],high=lo+h*1.104,r=0,raised=0;
    for(const row of rows)for(const q of row){
      const [u,v,z]=q.p;
      lo=min(lo,z);high=max(high,z);
      r=max(r,hypot(u-p[0],v-p[1]));
      raised=max(raised,z-(L.ground(u,v)??z));
    }
    if(raised>.893&&L.clear(p[0],p[1])>r+2.073)hard(L,[p[0],p[1],lo],r,high-lo);
    const ribs=L.wallRibs;
    if(ribs?.cavern!=null)ribs.caps.push(p[0],p[1],lo-.04,high+.05,r+.023);
  }
  // 枯朽的白菌托在路外聚成高低错落的群体。相邻处保留连续的素地，不让每段路都铺同一层碎物。
  function drift(m,L,data,limit){
    const base=m.m.length,room=limit-base;
    const cluster=[],near=(x,y,r)=>cluster.every(p=>(x-p[0])**2+(y-p[1])**2>r*r);
    const lane=(j,n)=>{
      const s=L.seg[(j*31+n)%L.seg.length],t=rnd(j,n);
      const x=lerp(s.a[0],s.b[0],t),y=lerp(s.a[1],s.b[1],t);
      const a=atan2(s.dy,s.dx)+(rnd(n,j)>.5?1:-1)*PI*.5,d=lerp(s.a[3],s.b[3],t);
      return {x,y,a,d};
    };
    for(let j=0;j<471&&m.m.length<base+.451*room;j++){
      const s=lane(j,45),d=s.d*(.474+.374*rnd(171,j));
      const x=s.x+d*cos(s.a),y=s.y+d*sin(s.a),p=point(x,y,L,-.081);
      if(!p||!keep(L,x,y,4.761)||L.clear(x,y)<6.876||L.edge(x,y)<4.366||
         !near(x,y,8.428)||L.water(x,y)!=null||!free(L,x,y,3.026))continue;
      const h=min(2.693+11.487*rnd(732,j),L.roof(x,y)-p[2]-7.481);
      if(h<2.714)continue;
      const spin=s.a+.891*sin(j*.816),r=.984+.549*rnd(j,592);
      const k=j+245,gloom=j%5===2,slant=.317+.624*rnd(41,j);
      const top=tooth(m,L,p,h,r,spin,k,night,gloom?lilac:cold,{channel:0,n:7,slant,flat:.781});
      hard(L,p,1.217*r,top[2]-p[2]+.296);
      if(j%2)tuft(m,top,spin,1.191,j,!gloom,9,true);
      for(let i=0;i<4;i++){
        const a=spin+i*2.263,start=foot(L,p,a,1.038*r,-.119);if(!start)continue;
        if(i===1&&h>7.46){
          tooth(m,L,start,.48*h,.649*r,spin,j+71*i,slate,gloom?ash:ice,{n:5});
          hard(L,start,r*.667,.48*h+.217);
        }else plate(m,L,start,a-.731,.681*r,.447+1.497*rnd(18+i,j),j*83+i,gloom?ore:slate);
        tuft(m,start,a,1.986*rnd(j,i)+.724,k+3*i,!gloom,9,i%2===0);
      }
      cluster.push(p);
    }
    const small=[];
    for(let j=0;j<2481&&m.m.length<base+.902*room;j++){
      const s=lane(j,163),d=2.713+(s.d-2.613)*rnd(j,433)**1.681;
      const x=s.x+d*cos(s.a),y=s.y+d*sin(s.a),p=point(x,y,L,-.075);
      if(!p||L.clear(x,y)<3.42||L.edge(x,y)<2.297||L.water(x,y)!=null||
        !keep(L,x,y,2.141)||!free(L,x,y,.574)||small.some(q=>hypot(x-q[0],y-q[1])<2.273))continue;
      const h=.743+1.129*rnd(j,76),a=s.a+.984,wet=j%3!==1;
      for(let i=0;i<4;i++){
        const dir=a+i*2.371,start=i?foot(L,p,dir,.137+.569*rnd(i,j),-.074):p;
        if(start)tuft(m,start,dir,h*(.7+.496*rnd(69+i,j)),j+46*i,wet,7,i%2===0);
      }
      if(j%4===0)plate(m,L,p,a,.361*h,.375*h,j,wet?slate:ore);
      small.push(p);
    }
    for(let j=0;j<1286&&m.m.length<limit-111;j++){
      const s=lane(j,86),d=2.317+1.292*rnd(j,36);
      const x=s.x+d*cos(s.a),y=s.y+d*sin(s.a),p=point(x,y,L,-.047);
      if(!p||L.edge(x,y)<1.722||!keep(L,x,y,1.796)||L.clear(x,y)<2.375||L.water(x,y)!=null)continue;
      tuft(m,p,s.a,.626+.36*rnd(98,j),j,j%3!==1,6,j%2===1);
    }
    data.ledges=cluster.length;data.sprays=small.length;
  }
  // 洄游群的躯体和两片鳍共享一条弯曲脊线，近看时能分辨迎水的触须、鳃盖和黑眼。
  // 转速用实际秒数，生态值只改幅度，不把旧时间重新乘以新涡速。
  function swim(l,t,eddy=0,player,sibling=0){
    const {x,y,z,r,scale:s,id}=l;
    const a=-t*(.267+.172/(r+.76))-4.276*id+PI*sibling-.06*eddy*sin(2.26*t+.853*id);
    const hx=-sin(a),hy=.766*cos(a);
    const near=l.basin||!player?0:1-ramp(r+1.861,r+6.471,hypot(x-player.u,y-player.v));
    const width=lerp(r,.353*s,ramp(0,.747,near)),dive=ramp(.279,1,near);
    const u=x+width*cos(a),v=y+width*.766*sin(a);
    const depth=lerp(z,l.floor,dive)+.154*sin(a*2.71+id)*s;
    return {p:[u,v,depth],head:atan2(-hy,-hx),size:s*(sibling?.71:.963),dive,bend:2.92*t+id+sibling*1.9};
  }
  function swimmer(m,v,glow,full){
    const {p,head,size,bend}=v,X=cos(head),Y=sin(head),n=full?12:7;
    const pose=(x,y,z)=>{
      const flex=ramp(-.132,-.842,x);
      const d=(y+.119*flex*sin(bend*1.4+2.1*x))*size;
      return off(p,x*size*X-Y*d,x*size*Y+X*d,(z+.076*flex*cos(bend+4*x))*size*K);
    };
    const silver=tint('#747996','#c2d7c0',.166+.626*glow);
    const sheen=tint('#6197a8','#99cec5',.22+.716*glow);
    const body=full?[[.397,.061],[.341,.16],[.234,.213],[.086,.247],[-.113,.216],[-.239,.156],
      [-.346,.097],[-.483,.067],[-.638,.031],[-.714,.014]]:
      [[.389,.076],[.247,.207],[.031,.239],[-.279,.13],[-.462,.081],[-.707,.015]];
    const rings=body.map(([x,w])=>Array.from({length:n},(_,i)=>{
      const a=i*T/n,y=cos(a),h=sin(a);
      const side=tint(ice,dusk,.39+.53*h);
      return {p:pose(x,y*w,.688*w*h),c:tint(side,silver,.492+.39*cos(14*x)*max(0,h))};
    }));
    sheet(m,rings,M.flat,true,true);
    lid(m,rings[0],pose(.422,0,0),silver,M.flat);
    lid(m,rings.at(-1),pose(-.727,0,.001),ice,M.flat);
    for(const side of [-1,1]){
      const segments=full?8:5,bands=full?4:2;
      const wings=Array.from({length:segments+1},(_,i)=>{
        const t=i/segments,x=.257-.647*t;
        const span=.056+.617*sin(PI*t)**.763;
        return Array.from({length:bands+1},(_,k)=>{
          const u=k/bands,d=span*u;
          const q=pose(x-d**1.31*.493,side*(.082+d),d*(.345*sin(bend-3.681*u+2.847*t)+.109));
          return {p:q,c:tint(t%1===0?cold:moss,silver,u**.722+.111*cos(t*22))};
        });
      });
      sheet(m,wings,M.flat,false,side===1);
      // 丝状鳍缘共用最后一排位置，拍水时不会飘到翅面之外。
      if(full){
        const line=wings.map(row=>row[bands].p);
        strand(m,line,.014,.006,sheen,silver,3,pearl,.628,side);
        for(let i=1;i<4;i++){
          const q=wings[1+i][2].p;
          flame(m,q,.016*size,sheen,.66,5);
        }
      }
      const tail=Array.from({length:5},(_,i)=>{
        const u=i/4,d=.032+.083*sin(PI*u);
        return [0,1].map(k=>({p:pose(-.596-u*.302,.009*side+d*k*side,.081*u*side),c:tint(ice,coral,k*.584)}));
      });
      sheet(m,tail,M.flat,false,side===1);
      if(full){
        const eye=pose(.299,.152*side,.066);
        m.ball(...eye,.047*size,.048*K*size,'#282934',M.flat,3,7);
        flame(m,pose(.328,.181*side,.076),.015*size,ivory,1,4);
        const antenna=[pose(.332,.079*side,.051),pose(.463,.142*side,.071),pose(.598,.168*side,.087+.05*sin(bend))];
        strand(m,antenna,.019*size,.007*size,sea,silver,4,M.flat);
        flame(m,antenna[2],.018*size,sheen,.847,5);
      }
    }
  }
  // 雾笼的洼口水浅，不够游鱼从脚下潜过。低矮的矿环圈住清水，给幼体留一处能看到的避难池。
  function refuge(m,L,l){
    const {x,y,id}=l,surface=L.sheets[id].z,p=[x,y,surface];
    const rows=[[1.533,0,dusk],[1.592,.52,sea],[1.532,.83,cold],[1.481,1,ice],[1.413,.971,ash],
      [1.377,.707,dusk],[1.347,0,night]].map(([r,t,c])=>Array.from({length:41},(_,i)=>{
        const a=i*T/41,d=sin(3*a+.5),w=sin(13*a+1.18);
        const q=radial(p,a,r*(.997+.031*w+.041*d));
        const g=L.ground(q[0],q[1]);
        const h=max(g+.153,surface+.391+.39*cos(2*a+.171)+.269*w+.281*d);
        q[2]=lerp(g-.094,h,t);
        return {p:q,c:tone(c,.861+.103*w+.116*d)};
      }));
    sheet(m,rows,M.rock,true);
    for(let i=0;i<15;i++){
      const a=i*2.397,q=foot(L,p,a,1.701,-.064);
      const tip=tooth(m,L,q,max(.481,surface-q[2]+.622+.476*sin(11*a)),.16+.102*rnd(i,86),a,i,sea,ash,{n:5});
      if(i%3===2)fan(m,tip,a+1.413,.352,i,true);
    }
    const bed=L.ground(x,y);
    hard(L,[x,y,bed],1.786,surface-bed+1.177);
  }
  function wave(m,p,r,phase,col,wide=.013,length=.773,warp=.067){
    const rows=[-.5,.5].map(k=>Array.from({length:18},(_,i)=>{
      const t=i/17,a=phase+length*T*t;
      const fan=sin(PI*t);
      const w=wide*(.046+.954*fan)*(.837+.216*cos(4.138*a+3*r));
      return {p:radial(p,a,r+k*w+warp*sin(a*4.19+2*r),.018),c:tone(col,.712+.278*fan+.17*sin(7*a))};
    }));
    sheet(m,rows,pearl);
  }
  function mote(m,p,r,c,height=1){
    // 上半球接冷光，水下的薄层留阴。
    const top=off(p,0,0,r*height*K),bottom=off(p,0,0,-r*height*K);
    const tint0=tint(c,sea,.317),bright=tint(c,ivory,.21);
    let q=off(p,r);
    for(let j=1;j<=6;j++){
      const s=radial(p,T*j/6,r);
      m.tri(top,q,s,tone(bright,j===2?1.041:.828),M.glow);
      m.tri(bottom,s,q,tint0,M.flat);
      q=s;
    }
  }
  function ridge(L,p,i,silt){
    const a=-2.94+.764*i;
    const root=foot(L,p,a,.732,-.034),h=.632+1.461*silt+.164*cos(i*1.87),r=.171+silt*.097;
    return {root,h,r,dir:a+.211,slant:.16};
  }
  function wedge(L,p,open){
    const a=-2.914+.185*open,root=foot(L,p,a,.237+.196*open,-.067);
    return {root,h:2.923-.911*open,r:.236-.073*open,dir:a+.137,slant:.268};
  }
  const tip=q=>radial(q.root,q.dir,q.r*q.slant,q.h*1.029);
  const changed=(start,target,t)=>lerp(start,target,ramp(.087,.814,t));
  function aim(L,pin,t,eco={}){
    const p=center(pin);
    if(pin.at===0)return tip(wedge(L,p,changed(eco.channel??.56,.984,t)));
    if(pin.at===1){
      const q=off(p,-1.074-.109*sin(PI*t),-.498+.932*ramp(.19,.833,t));
      return [q[0],q[1],L.water(q[0],q[1])??L.ground(q[0],q[1])];
    }
    return tip(ridge(L,p,0,changed(eco.shelter??.418,.927,t)));
  }
  // 一股冷泉穿过疏开的缺口，按抛物线落回同一层浅水，落点与泡圈同源。
  // 波峰向外移动，肥厚根部和溅落的细流保持同一截面。留出持镐的一侧。
  function springJet(m,s,t,flow){
    const a=-2.409+.046*sin(t*2.104);
    const start=off(s,.11,.056,-.198);
    const end=radial(s,a,.89+.147*flow,-.057);
    const lift=1.453+flow*(.763+.104*sin(t*4.14));
    const n=7,rows=[];
    for(let j=0;j<=12;j++){
      const f=j/12,side=sin(PI*f),angle=2.48*t+.491*j;
      const q=blend(start,end,f);
      q[2]+=lift*4*f*(1-f);
      const dir=norm(end[0]-start[0],end[1]-start[1],(end[2]-start[2]+lift*4*(1-2*f))/K);
      const perpendicular=norm(-dir[1],dir[0],0),vertical=cross(dir,perpendicular);
      const pulse=.863+.128*sin(8.713*t-f*15.38)+.044*cos(angle);
      const radius=(.067+.042*flow)*pulse*(1-f*.685)*(.342+.658*ramp(.03,.46,flow));
      rows.push(Array.from({length:n},(_,i)=>{
        const turn=T*i/n+.15*cos(angle);
        const r=radius*(1+.139*sin(3*turn+angle)+.219*sin(f*23.978-8.883*t+turn));
        const p=sadd(sadd(q,perpendicular,r*cos(turn)),vertical,r*sin(turn));
        const tint0=tint('#346977','#9bdee2',.473+.26*sin(turn)+.216*side+.12*cos(3*turn-angle));
        return {p,c:tint(tint0,'#e5e7ca',i===5?.466:0)};
      }));
    }
    sheet(m,rows,M.glass,true);
    const line=[];
    for(let i=1;i<=12;i++){
      const v=rows[i][5].p,q=rows[i][6].p;
      line.push([{p:v,c:C(ice)},{p:blend(v,q,.201+.167*cos(9*t-i*1.32)),c:C(ivory)}]);
    }
    sheet(m,line,pearl);
    return end;
  }
  // 勺沿入水才起涟漪，外弧沿原来的洄流散开，亮度比滤食扇低。
  // 两道弧只参与水面着色，不占工位拾取，也不增加浮游物的数量。
  function skimWake(m,L,pin,trigger,eco){
    const contact=ramp(.276,.341,trigger)*(1-ramp(.662,.739,trigger));
    if(contact<.003)return;
    const q=aim(L,pin,trigger,eco);
    if(q[2]!==L.water(q[0],q[1]))return;
    const f=ramp(.276,.739,trigger),arc=.114+.023*sin(4.17*f);
    wave(m,q,arc,.109+.41*f,tint(cold,ice,.653),.021*contact,.463,.009);
    wave(m,off(q,.008,-.078*f),.197+.092*f,1.793+.235*f,tint(cold,mist,.445),.015*contact,.316,.012);
  }
  function response(m,L,pin,eco,t,action){
    const p=center(pin),key=pin.at,s=well(L,p),trigger=action?.at===key?sat(action.t):0;
    const change=ramp(.087,.814,trigger),pause=sin(PI*trigger)**2;
    const warmth=eco.glow??.46,wet=eco.wet??.64;
    const open=lerp(eco.channel??.56,.984,change),silt=lerp(eco.shelter??.418,.927,change);
    const freed=lerp(eco.pollen??.21,.954,change);
    let drop;
    // 三个动作分别显出缺口的开度、洄湾滤瓣的繁茂程度和浅脊高度。活动件从实际基面生出。
    mark(m,7800+key,()=>{
      if(key===0){
        const q=wedge(L,p,open);
        tooth(m,L,q.root,q.h,q.r,q.dir,508,dusk,amber,{fine:true,n:9,slant:q.slant});
        const flow=wet*open;
        if(flow>.033)drop=springJet(m,s,t,flow);
      }else if(key===1){
        for(let i=0;i<7;i++){
          const a=i*1.681+.226,origin=foot(L,p,a,.275,-.075);
          const f=.447+.39*(eco.bloom??.473)+.24*freed;
          const length=1.577+f*.914+.123*cos(i+1.73*t);
          const spread=.637+.134*sin(i+.46*t)+.186*pause;
          const tip=palm(m,origin,a,length,.113,spread*f,sea,i%2?gold:coral,i,6);
          if(i%2===0)dew(m,tip,.042,tint(ore,foam,warmth),1.41,i,6);
        }
      }else{
        for(let i=0;i<6;i++){
          const q=ridge(L,p,i,silt);
          tooth(m,L,q.root,q.h,q.r,q.dir,i,ash,ivory,{n:6,slant:q.slant});
        }
      }
    });
    if(wet<.026)return;
    mark(m,65536,()=>{
      if(key===0){
        if(!drop)return;
        const col=tint(cold,mist,open);
        const hit=[drop[0],drop[1],s[2]];
        for(let j=0;j<7;j++){
          const d=frac((1.67+.63*open)*t+.641*j);
          const a=2.398*j+t*.24,r=.031+(.127+.104*open)*d;
          const q=radial(hit,a,r,(.113+open*.26)*sin(d*PI));
          if(d<open)mote(m,q,.009+.013*sin(d*PI),col,1.337);
        }
        const ring=frac(1.618*t);
        wave(m,hit,.154+.346*ring,2.924-.611*t,tone(col,.683),.005+.022*sin(PI*ring),.578);
      }else if(key===1){
        skimWake(m,L,pin,trigger,eco);
        const n=floor(7+23*(eco.bloom??.53)+13*freed);
        const col=tint(lilac,foam,.24+warmth*.731);
        for(let j=0;j<n;j++){
          const a=2.399*j-.722*t-.112*freed,r=.216+(.508+1.475*freed)*rnd(j,81);
          const q=radial(s,a,r,.076+.041*sin(j+t*1.827));
          // 外圈四只小虫平时沿微流觅食。勺头从上游扫来，它们逐个从两翼游开。
          if(j<4){
            const h=.184+.109*j,away=ramp(h,h+.164,trigger)*(1-ramp(.762,.999,trigger));
            const side=j%2?1:-1;
            q[0]=p[0]-1.114+.058*sin(t*1.266+j*4.13)+side*(.059+away*(side>0?.274:.196));
            q[1]=p[1]-.337+.209*j+.041*cos(t*1.078+j*2.417)+.169*away;
            q[2]=s[2]+.048+.022*sin(j*3+.872*t)+.056*away;
          }
          // 撩开水面后最外圈贴着背流走，越过伸来的勺尖，绕开脚踝。
          if(q[0]<p[0]-1.294)q[0]=p[0]-1.294-.258*Math.tanh((p[0]-1.294-q[0])/.258);
          if(L.water(q[0],q[1])===s[2]){
            const r=.009+.016*rnd(41,j);
            mote(m,q,r,tint(col,amber,.147+.177*cos(t*2.817+j)),.831+.357*cos(t*4.318+j));
          }
        }
      }else{
        const col=tint(ore,gold,.457+.252*warmth);
        for(let j=0;j<9;j++){
          const a=2.734+j*.223-.541*t;
          const q=radial(s,a,.67+.295*sin(1.43*j),.116+(.096+pause*.486)*sin(.894*j+t)**2);
          mote(m,q,.017+.013*rnd(j,14),col);
        }
        wave(m,s,.85+.126*silt,-.181*t-.841*silt,cold,.026,.457);
      }
    });
  }
  function echo(m,L,data,t,eco){
    const wet=eco.wet??.61,eddy=eco.eddy??.36,glow=eco.glow??.5;
    const p=well(L,center(L.end));
    for(const [i,start] of data.drops.entries()){
      const f=frac(.21*t+.717*i);
      const dest=L.water(start[0],start[1])??L.ground(start[0],start[1]);
      if(wet>.084&&f<.468){
        const h=lerp(start[2],dest,(f/.468)**2);
        mote(m,[start[0],start[1],h],.041+.014*wet,tint(cold,ice,.467+.386*wet),1.691);
      }
      if(i%4===0&&f>.467&&f<.783&&L.water(start[0],start[1])!=null){
        wave(m,[start[0],start[1],dest],.113+1.87*(f-.467),i,cold,.014,.896);
      }
    }
    if(wet<.026)return;
    // 冷泉中央是水面，能走近、能触摸。回旋的表面泡沫贴着浅水，断在露出水面的岩岸。
    for(let i=0;i<5;i++){
      const k=i/5,a=.379*i-.114*t+.238*eddy,r=.436+k*1.647;
      wave(m,p,r,a+.646*i,tint(cold,aqua,(.341+.324*glow)*(1-.27*k)),.027+.028*glow,.261+.165*k);
    }
    const n=floor(24+32*glow);
    for(let j=0;j<n;j++){
      const phase=2.398*j-.351*t+eddy*.126*sin(7*j+t);
      const r=.377+4.38*rnd(j,82);
      const q=radial(p,phase,r,.023+.043*sin(t*1.821+.639*j));
      if(L.water(q[0],q[1])===p[2])mote(m,q,.011+.024*rnd(47,j),j%5?tint(sea,foam,.416+glow*.515):gold);
    }
  }
  // 冷泉曾淹没高处的层状礁架。水位回落，螺壳负模只露在朝下的破面，
  // 地图上与岩顶相接的是整块礁石。少量生长线从真实唇边顶点沿着内圈回旋。
  function nacre(m,L,data){
    const fossils=data.fossils=[];
    function cast(x,y,a,r,k){
      const X=cos(a),Y=sin(a),side=rnd(k,64)>.5?1:-1;
      const roof=L.roof(x,y),base=L.ground(x,y),angle=k*.247;
      const warm=rnd(k,59)>.524,color=warm?'#754f59':'#455571';
      const light=warm?'#b3755c':'#7f708d',mineral=warm?'#715968':'#346877';
      const edge=warm?'#d5a779':'#76ada9',core=tint(mineral,night,.477);
      const n=20+2*floor(rnd(k,5)*4),spin=.271+.483*rnd(k,517),varix=rnd(k,301);
      // 雨水带着矿物在岩缝下沉积。背水面越来越窄，迎着渗流的一侧出现扁平晶唇。
      const width=.421+.343*rnd(k,53),sweep=.368+.592*rnd(k,39);
      const drop=min(roof-base-12.15,(roof-base)*(.268+.471*varix));
      const wing=.426+.529*rnd(k,13);
      const frame=[[1.261,0,night],[.874,.237,core],[.584,.483,color],[.263,.68,mineral],
        [.526*wing,.788,light],[.579*wing,.823,edge],[.331*wing,.933,mineral],[.121,.971,core],[.053,.994,night]];
      const rows=[];
      let low;
      for(let j=0;j<frame.length;j++){
        const [w,h,c]=frame[j],band=[];
        for(let i=0;i<n;i++){
          const t=i*T/n,theta=side*spin*h+t,off=theta+angle;
          const ripple=.168*sin(4*theta+k)+.126*cos(3*t+k*.643)+.098*sin(9*t+k);
          const R=r*w*(1+ripple),dx=R*cos(theta)+r*(h*h-.18)*sweep;
          const dy=width*R*sin(theta)+r*side*.198*sin(h*3.17);
          const u=x+X*dx-Y*dy,v=y+Y*dx+X*dy;
          const g=L.ground(u,v),cap=L.roof(u,v);
          if(g==null||cap==null||L.edge(u,v)<.41||cap-g<14.13||!keep(L,u,v,.062))return;
          const skew=(.28*sin(off)+.137*sin(3*theta+k)+.058*cos(t*8+k))*w*h;
          const top=cap-.008;
          const z=min(top,max(g+10.411,lerp(top,roof-drop*(h+skew),ramp(0,.641,h))));
          const p=[u,v,z],shine=.941+.181*sin(3*t+k)+.137*sin(off*7+h*4)+.094*cos(2*off);
          if(!low||low[2]>z)low=p;
          const hue=tint(c,ice,.179+.13*sin(off+h*4.17));
          band.push({p,c:tone(hue,shine)});
        }
        rows.push(band);
      }
      sheet(m,rows,[M.rock,M.rock,M.rock,M.rock,M.flat,M.rock,M.rock,M.rock],true,true);
      const inside=rows.at(-1),center=inside.reduce((v,e)=>off(v,e.p[0]/n,e.p[1]/n,e.p[2]/n),[0,0,0]);
      lid(m,inside,center,night,M.rock);
      // 沿已提交的三角面对角线取样，绕回后一圈要比外唇低半掌，避免和底壳重合闪烁。
      function sample(i,t){
        const b=floor(t),p=rows[b][i%n],q=rows[b+1][i%n];
        return blend(p.p,q.p,t-b);
      }
      const seam=[];
      for(let j=0;j<1.372*n;j++){
        const i=j+floor(n*rnd(k,88)),t=j/(1.391*n);
        const w=2.336+3.579*t,root=sample(i,w),old=sample(i,w+.146);
        const lip=off(root,0,0,-r*(.013+.061*sin(t*PI)));
        const c=tint(mineral,edge,.36+.411*sin(t*PI)+.119*sin(j*1.763));
        seam.push([{p:root,c:C(core)},{p:lip,c},{p:old,c:C(color)}]);
      }
      sheet(m,seam,M.flat);
      for(let i=0;i<3;i++){
        // 螺肋与旧壳在三个现成顶点相接。尖端缓慢朝下卷，最细处透出水蓝或杏色。
        const idx=(floor(n/3)*i+floor(k*31))%n;
        const start=rows[1][idx].p,end=rows[3][idx].p;
        const length=(.331+.71*rnd(k,i))*drop;
        const wingX=(start[0]-end[0])*ramp(.16,1,rnd(k+2,i));
        const wingY=(start[1]-end[1])*ramp(.16,1,rnd(k+2,i));
        const tip=[end[0]+wingX,end[1]+wingY,end[2]-length*.37];
        const bed=L.ground(tip[0],tip[1]),roof=L.roof(tip[0],tip[1]);
        if(bed==null||roof==null||!keep(L,tip[0],tip[1],.12))continue;
        tip[2]=max(bed+10.74,tip[2]);
        if(tip[2]>end[2]-.35||tip[2]>roof-.25)continue;
        const blade=[];
        for(let j=0;j<3;j++){
          const root=rows[1+j][idx],side=rows[1+j][(idx+1)%n];
          const lip=blend(root.p,tip,.063+.309*j);
          const lobe=blend(root.p,side.p,.462);
          const ridge=blend(lip,lobe,.21);
          blade.push([root,{p:ridge,c:tint(mineral,edge,j*.291)},side]);
        }
        const last=blade[2];
        sheet(m,blade,M.rock);
        m.tri(last[0].p,last[1].p,tip,mineral,M.rock);
        m.tri(last[1].p,last[2].p,tip,tint(light,edge,.487),M.rock);
        m.tri(last[2].p,last[0].p,tip,core,M.rock);
        if(i===1||rnd(k,i)>.673)flame(m,tip,.057+.024*rnd(i,k),tone(edge,.871),1.483,4);
      }
      fossils.push({x,y,r,k,low});
      return true;
    }
    // 走过一个窄弯才能瞥见一层完整的化石。开阔水域从侧上方借光，给倒影和泉心留出方向。
    for(const [i,g] of L.seg.entries()){
      if(g.row&&g.j!==2||!g.row&&i%3===2)continue;
      const a=atan2(g.dy,g.dx),side=rnd(i,718)>.5?1:-1;
      for(let j=0;j<12;j++){
        const k=i*67+j+518.09,f=i===0?.771:.321+.63*rnd(k,41);
        const off=side*(1.181+6.628*rnd(k,24));
        const x=g.a[0]+g.dx*f-sin(a)*off,y=g.a[1]+g.dy*f+cos(a)*off;
        const h=L.roof(x,y)-L.ground(x,y),r=min((h-10.917)/(2.21*K),3.022+2.549*rnd(k,73));
        if(r<2.181||!keep(L,x,y,r+1.667)||L.edge(x,y)<r||
          hypot(x-L.end.u,y-L.end.v)<24+r||fossils.some(q=>hypot(x-q.x,y-q.y)<q.r+r+5.118))continue;
        if(cast(x,y,a+1.092+.94*rnd(k,34),r,k))break;
      }
    }
  }

  // 冷泉交汇处的瘤状钙塔不是岩浆烟囱。壳口朝向当地出流，老壳被水冲开，周边一两枝活体会伸缩。
  // 岸上留下干涸的前代壳。窗状开口上端收束，能从侧面看见一圈半透明的滤食膜。
  function gardens(m,L,data){
    const vents=data.vents=[];
    function basin(x,y,a,r,h,k,live){
      const p=point(x,y,L),n=live?13:10,X=cos(a),Y=sin(a);
      const d=rnd(171,k),tilt=.061+.318*rnd(413,k),twist=-.472+.974*rnd(k,7);
      const crown=rnd(k,218),shape=rnd(33,k),gap=a+.724+k*3.98;
      const flares=live?.577+crown*.481:.37+crown*.63;
      const saddle=.176+.171*rnd(k,67);
      // 寒泉口的迎水面被削薄，退水处留下偏心的老壳。潮道里短胖的活体常有外翻的裙边。
      const broad=shape<.36,split=shape>.631;
      const shear=(live?.391:.61)*cos(k*7.937);
      const mouth=tint('#92c6be','#cb9274',d),skin=tint('#375560','#705465',d);
      const lip=tint(mouth,'#eccda6',.474),shade=tint(night,skin,.19);
      const geometry=live?[[0,1.03],[.13,.626],[.33,.548],[.61,.49],[.746,.675],[.862,.641],[.97,.887],[1,.841],[.983,.71],[.756,.23]]:
        [[0,1],[.29,.715],[.55,.493],[.761,.736],[.96,.644],[1,.676],[.991,.532],[.819,.21]];
      const bands=live?[night,cold,shade,skin,blueShell,skin,mouth,lip,mouth,shade]:
        [night,cold,shade,skin,skin,mouth,ore,dusk];
      const ring=geometry.map(([t,w],j)=>Array.from({length:n},(_,i)=>{
        const theta=i*T/n,angle=theta+.186*sin(t*3.553+k)+twist*t;
        // 钙壳受涡蚀后会缺掉一段，上沿有的外翻，有的随旧水位留在岩层腰部。
        const back=ramp(.51,1,cos(angle-gap)),chip=ramp(.713,.901,t)*back;
        const heel=ramp(.417,0,t);
        const irregular=(1+.149*sin(3*angle+.168*k)+.076*cos(5*theta+1.632*t+.133*k)+.082*cos(angle+t*6.33))*
          lerp(1,flares,ramp(.441,.932,t))*(1-.18*chip)*(1+.081*heel);
        const hip=sin(t*3.792)*(broad?.262:split?-.158:.05);
        const fanned=(broad?.311:split?.144:.021)*ramp(.673,.976,t);
        const width=w*irregular*(1+hip+fanned);
        const u=r*(width*cos(angle)+tilt*t*t+.717*shear*t*sin(4.576*t)),
          v=r*(width*sin(angle)*(.771-.183*shape)-.179*sin(t*3.11+twist)+.411*shear*sin(PI*t));
        const qx=x+X*u-Y*v,qy=y+Y*u+X*v,bed=L.ground(qx,qy);
        const breakage=ramp(.361,.866,t)*(saddle*cos(angle)+.077*cos(3*angle+k)+.061*sin(6*angle-t*7.33));
        const height=broad?.832:split?1.066:.99;
        const ledge=chip*(live?.074+.147*shape:.209+.186*shape);
        const z=lerp(bed-.211,p[2],ramp(0,.423,t))+h*height*t*(1-ledge)+r*K*breakage;
        const light=.757+.13*cos(theta*4.631+.371*k)+.116*sin(2*angle)+.169*t;
        const rust=sin(2*angle+.231*k)*sin(6.273*t+1.711*k);
        const shell=tint(bands[j],live?d>.5?'#c88468':'#74a196':'#906d65',.37*ramp(.083,.814,rust));
        return {p:[qx,qy,z],c:tone(shell,light)};
      }));
      const type=ring.slice(1).map((_,i)=>i===ring.length-4?pearl:M.rock);
      const innermost=sheet(m,ring,type,true);
      if(live&&rnd(k,55)<.78&&data.wetSites.filter(s=>s[3]===2).length<26){
        const j=floor(n*rnd(k,32)),base=ring[2][j].p;
        data.wetSites.push([base,atan2(base[1]-y,base[0]-x),r*.411,2,k]);
      }
      const seat=innermost.reduce((v,q)=>v.map((s,j)=>s+q.p[j]/n),[0,0,0]);
      const heart=off(seat,0,0,-.174*r);
      lid(m,innermost,heart,shade,M.rock);
      const top=ring.at(-3);
      // 在旧塔的迎水侧多留薄片，远处看有明暗起伏，中间和根部则有破损和分叉。
      for(let j=0;j<n;j+=2){
        const layer=[];
        for(let i=1;i<ring.length-2;i++){
          const f=i/(ring.length-3),a=ring[i][j],b=ring[i][(j+1)%n];
          const axis=off(p,0,0,f*h),tip=blend(axis,a.p,1+.046+.163*sin(PI*f));
          const c=tint(skin,mouth,f*(.529+.219*cos(j+k)));
          layer.push([{p:a.p,c:a.c},{p:tip,c:tone(c,1.12)},{p:blend(a.p,b.p,.617),c:b.c}]);
        }
        sheet(m,layer,M.rock);
      }
      const quills=[];
      for(let i=0;i<(live?3:1);i++){
        const id=(i*5+3)%n,theta=a+T*id/n+twist,q=top[id].p;
        const tint0=tint(skin,mouth,.631+.257*sin(k+i));
        const base=ring.at(-5)[id].p,size=(.421+.22*rnd(i,k))*r;
        palm(m,base,theta,hypot(q[2]-base[2],size*.491),size*.327,-size*.819,skin,tint0,k+i,4,i===1?pearl:M.flat);
        if(live)quills.push(q);
      }
      return {x,y,z:p[2],r,h,k,a,live,d,heart,quills};
    }
    const blueShell=tint(cold,slate,.484);
    // 先分散选泉口，再扩到干涸坡。方案随地形确定，不以朝向相机为条件。
    function placeVent(x,y,a,r,k,live){
      const room=1.563*r,edge=L.edge(x,y);
      if(edge<room+.236||L.clear(x,y)<2.081+room||!keep(L,x,y,room+1.191)||
        !free(L,x,y,room+.216)||data.lanes.some(q=>hypot(q.x-x,q.y-y)<q.r+room+1.431)||
        vents.some(q=>hypot(x-q.x,y-q.y)<4.141+r+q.r))return false;
      // 水里生长的气孔朝水流张开，不能截断透石廊下的通道，也不紧贴朝向泉心的石拱。
      const arch=L.pins[6],dx=x-arch.u,dy=y-arch.v;
      if(abs(dx)<room+1.294&&abs(dy)<room+6.616)return false;
      const p=point(x,y,L);
      if(!p)return false;
      const water=L.water(x,y),h=min((live?5.917:4.516)*r*(.567+.854*rnd(k,791)),L.roof(x,y)-p[2]-5.363);
      if(h<2.932||water!=null&&water-p[2]>h*.513)return false;
      const begin=m.p.length;
      const vent=basin(x,y,a,r,h,k,live);
      let radius=.303,reach=.119;
      for(let i=begin;i<m.p.length;i+=3){
        const dx=m.p[i]-x,dy=m.p[i+1]-y,z=m.p[i+2];
        radius=max(radius,hypot(dx,dy));reach=max(reach,z-p[2]);
      }
      hard(L,p,radius+.024,reach+.051);
      vents.push({...vent,radius});
      return true;
    }
    for(const [i,w] of L.sheets.entries()){
      let count=0;
      for(let j=0;j<65&&count<3;j++){
        const k=1197+i*341+j+1,a=(j*2.398+.227*i)+.717;
        const b=.754+.314*rnd(k,53),r=.873+.536*rnd(k,91);
        if(placeVent(w.x+w.rx*b*cos(a),w.y+w.ry*b*sin(a),a+1.24,r,k,true))count++;
      }
    }
    for(const [i,g] of L.seg.entries()){
      if(g.row&&g.j%3!==2)continue;
      const dir=atan2(g.dy,g.dx),side=rnd(i,4102)>.41?1:-1;
      for(let j=0;j<21;j++){
        const k=2031+i*91+j,f=i?.236+.568*rnd(k,337):.767;
        const d=(j>10?-1:1)*side*(4.427+3.449*rnd(193,k)),r=1.021+.821*rnd(k,17);
        const x=g.a[0]+g.dx*f-d*sin(dir),y=g.a[1]+g.dy*f+d*cos(dir);
        if(placeVent(x,y,dir-side*.761,r,k,i===0||i%3===2))break;
      }
    }
  }

  // 向低处生长的钙华沿水线堆积。水下是褐灰色老根，最外缘向前探出一小圈玉白的新壳。
  // 每处从这一层真正的岸沿二分找落脚，浅层谷道或玩家工作的位置都不摆装饰。
  function shallows(m,L,data,at){
    const fringing=data.fringing=[];
    const colonies=[];
    const room=42560-data.stats.whorls-(m.m.length/3-at);
    const begin=m.m.length/3;
    for(const [id,w] of L.sheets.entries()){
      const start=m.m.length/3;
      const allot=min(1173,(room+begin-start)/(L.sheets.length-id));
      let count=0;
      for(let j=0;j<154&&m.m.length/3-start<allot-128;j++){
        const k=7953+id*241+j,a=j*2.398+.629*id;
        const ax=w.rx*cos(a),ay=w.ry*sin(a);
        let inn=.52,out=1.49;
        const near=t=>L.water(w.x+ax*t,w.y+ay*t)===w.z;
        if(!near(inn)||near(out))continue;
        for(let n=0;n<9;n++){
          const t=(inn+out)*.5;
          if(near(t))inn=t;else out=t;
        }
        const x=w.x+ax*inn,y=w.y+ay*inn,h=L.ground(x,y);
        const r=.413+.421*rnd(k,473);
        if(h==null||abs(h-w.z)>.137||L.clear(x,y)<r+2.144||L.edge(x,y)<r+.561||
          !keep(L,x,y,r+.861)||!free(L,x,y,.386*r)||colonies.some(q=>hypot(x-q[0],y-q[1])<r+q[2])||
          data.lanes.some(q=>hypot(x-q.x,y-q.y)<q.r+r+1.353))continue;
        const p=[x,y,h-.036],angle=a+PI+.351*sin(k),side=rnd(k,81)<.5?1:-1;
        const marine=rnd(k,173),fresh=tint('#8abba8','#efac86',marine);
        const base=tint('#3c5365','#7e554e',marine),ivory=tint(fresh,'#f9d6b3',.336);
        const n=9,stages=[];
        // 迎水坡的泥台有细微高差，壳从水泥相接处长出，越朝浅水弯越平。
        for(let i=0;i<=n;i++){
          const t=i/n,fan=sin(PI*t),dir=angle+(t-.5)*2.887;
          const width=r*(.519+.404*fan+.063*sin(9*dir)+.043*cos(4*dir+k));
          const z=h+.174+.122*fan+.056*sin(3*dir+k)+.079*cos(9*dir);
          const points=[];
          for(let j=0;j<5;j++){
            const hold=[.84,.95,1,.906,.281][j];
            const q=radial(p,dir,width*hold);
            const g=L.ground(q[0],q[1]);
            const reach=z+.062*cos(k+2*dir);
            const target=[g-.081,reach-.113,reach,reach+.071,h+.18][j];
            q[2]=min(g+.471,max(g-.081,target));
            const edge=[night,base,fresh,ivory,base][j];
            points.push({p:q,c:tone(edge,.813+.183*fan+.113*cos(7*dir+k))});
          }
          stages.push(points);
        }
        const span=[0,1,2,3,4].map(j=>stages.map(row=>row[j]));
        sheet(m,span,[M.rock,M.rock,pearl,M.rock]);
        // 内弯朝母岩低伏，泥里几枚新芽顺流斜生。叶脉三角共边。
        const inner=span[4];
        for(let i=0;i<n;i++){
          const l=inner[i],b=inner[i+1];
          const N=cross(unit(l.p,p),unit(b.p,p));
          if(hypot(...N)>.91)tri(m,l,b,{p,n:N,c:C(base)},M.rock);
        }
        for(const i of [0,n]){
          const row=stages[i];
          for(let j=0;j<row.length-1;j++)m.tri(p,row[j].p,row[j+1].p,base,M.rock);
        }
        for(let i=0;i<3;i++){
          const ori=span[3][3+i*2].p,spin=angle+side*(i-1)*.716;
          palm(m,ori,spin,r*(.216+.476*rnd(k,i)),.064*r,r*(.227+.118*sin(k+i)),base,i%2?ice:fresh,k+i,3);
        }
        if(!count)data.wetSites.push([span[3][4].p,angle,.419*r,3,k]);
        colonies.push([x,y,r]);
        count++;
      }
      fringing.push(count);
    }
  }

  // 暗潮一侧的贝簇朝水流张开。冰蓝的滤羽长在旧壳外缘，
  // 热泉边的内瓣呈淡赭，滴水声盂边则只长出一圈小珠。根从原网格顶点读取。
  function mussels(m,L,data){
    const roots=data.beads=[];
    for(const [p,a,r,kind,k] of data.wetSites){
      const ground=L.ground(p[0],p[1]),roof=L.roof(p[0],p[1]);
      if(ground==null||roof==null||L.edge(p[0],p[1])<r*1.51)continue;
      const lip=kind===0,w=L.water(p[0],p[1]);
      const wet=kind===1||w!=null&&w>=p[2];
      const size=r*(.73+.329*rnd(k,63)),tall=size*K*(.922+.236*rnd(k,27));
      if(!pendant&&p[2]+2*tall>roof)continue;
      if(distant(p,L,size,ground,tall))continue;
      const bias=rnd(k,27),chrome=tint(ice,kind===1?'#edab8b':coral,bias);
      const shell=tint('#354555',wet?'#57495e':'#7c7070',bias),flame=tint(chrome,'#e7bf96',.627);
      const crest=tint(wet?chrome:ash,wet?foam:ivory,.193+.237*rnd(k,2));
      const lean=.167+.181*rnd(k,4);
      const f=(u,v,h)=>radial(radial(p,a,(u+lean*h)*size,h*tall),a+PI/2,v*size);
      const ex=cos(a),ey=sin(a),up=(x,y,z)=>norm(ex*x-ey*y,ey*x+ex*y,z);
      const hinge={p,n:up(-lean,0,-1),c:C(sea)},hood=[],pages=[];
      // 足丝钉在岩面，双瓣收拢在同一条铰边。旧水迹上的干壳闭紧，鲜活的壳口只开一道细缝。
      for(const side of [-1,1]){
        const back=[],edge=[];
        for(let j=0;j<=5;j++){
          const t=PI*j/5,b=j===0||j===5?0:sin(t),v=-cos(t),waist=.478+.086*v;
          const top=.582+.237*b+.106*v+.034*sin(2*t+k);
          const mouth=side*b*(wet?.083:.026);
          const rim=tone(crest,.814+.177*b+.061*v);
          const glaze=tint(shell,crest,.123+.144*b+.042*v);
          back.push({p:f(side*.247*b,waist*v,.442*top),c:glaze,n:up(side*b,v*.78,-.387)});
          edge.push({p:f(mouth,v*waist*.89,top),c:rim,n:up(side*b*.642,v*.733,.797)});
          if(side===-1)hood.push(!b?edge.at(-1):{p:f(0,v*waist*.89,top-(wet?.048:.008)*b),c:tint(shell,sea,.41),n:up(0,v*.316,1)});
        }
        pages.push(edge);
        const add=(a,b,c)=>side>0?tri(m,a,b,c,M.flat):tri(m,a,c,b,M.flat);
        for(let j=0;j<5;j++){
          const A=back[j],B=back[j+1],C1=edge[j+1],D=edge[j];
          add(hinge,A,B);add(A,B,C1);add(A,C1,D);
          if(j<4)add(D,C1,hood[j+1]);
          if(j>0)add(D,hood[j+1],hood[j]);
        }
      }
      if(lip)for(const j of [2,3]){
        // 两个小水管立在同一处软缘上。侧面只露出短小一截温色肉质。
        const h=hood[j].p,b=pages[0][j].p,c=pages[1][j].p;
        const root=radial(h,a+PI/2,(j===2?-.049:.053)*size,.024*tall);
        const cap=radial(h,a,.038*size,(j===2?.141:.093)*tall);
        m.tri(h,b,cap,crest,M.flat);m.tri(b,root,cap,chrome,M.flat);m.tri(root,c,cap,flame,M.flat);
      }
      roots.push([kind,...p]);
    }
    delete data.wetSites;

    function distant(p,L,r,floor,h){
      const gap=L.clear(p[0],p[1]);
      if(gap<2.11+1.41*r&&p[2]-1.89*h<floor+9.12)return true;
      return data.lanes.some(q=>hypot(p[0]-q.x,p[1]-q.y)<q.r+1.417*r+.963&&p[2]-floor<3.08);
    }
  }


  // 岩缝两边的冷凝水聚在贝缘。老钙皮咬着真岩顶，潮气穿过壳底再沿每簇的银须往下走。
  // 丝尖只有一片反光，没有独立灯。靠主路中轴的一侧收短，侧湾保留长丝。
  function mantle(m,L,data){
    const tips=data.ribbons=[];
    data.streamers=0;
    const clusters=[[5,-4.87,.34,1.97,4],[5,2.61,-4.14,.91,2],
      [15,4.38,-.57,2.35,4],[15,-4.26,1.91,1.07,3],
      [10,-1.631,2.641,1.647,3],[18,1.998,-2.76,1.513,3],[3,4.813,1.77,1.723,3]];
    for(const [index,[station,across,along,radius,n]] of clusters.entries()){
      const [x,y]=L.main[station],p=L.main[station-1];
      const a=atan2(y-p[1],x-p[0]),X=cos(a),Y=sin(a);
      const u=x+along*X-across*Y,v=y+along*Y+across*X;
      const ceiling=L.roof(u,v);
      if(ceiling==null||L.edge(u,v)<radius+1.47)continue;
      const rim=[],key=station*73.21+index*1.586;
      let baseZ=ceiling;
      for(let j=0;j<9;j++){
        const theta=T*j/9+.42*index;
        const d=radius*(.87+.269*rnd(key,j));
        const dx=cos(theta)*d*.61,dy=sin(theta)*d;
        const r=u+dx*X-dy*Y,s=v+dy*X+dx*Y;
        const z=L.roof(r,s);
        if(z==null)break;
        baseZ=min(baseZ,z);
        rim.push([r,s,z-.004]);
      }
      if(rim.length!==9||baseZ-L.ground(u,v)<16.732)continue;
      const point=[u,v,baseZ-radius*(.706+.76*rnd(key,81))];
      const shell=tint('#385266','#735267',rnd(key,71));
      for(let j=0;j<9;j++){
        const A=rim[j],B=rim[(j+1)%9],mineral=tint(shell,'#98b6b2',.083+.36*rnd(key,j+28));
        m.tri(A,B,point,mineral,M.rock);
        tips.push([index,...A]);
      }
      for(let j=0;j<n;j++){
        const s=key*7.816+j;
        const angle=a+j*2.394+index;
        const head=blend(rim[(j*2+index)%9],point,j?.196+.331*rnd(s,97):.896);
        const floor=L.ground(head[0],head[1]);
        const h=min(head[2]-floor-12.6,radius*(j?1.46+4.57*rnd(s,87):5.21+2.481*rnd(s,122)));
        if(h<1.611)continue;
        const r=.096+.137*rnd(s,244),path=[];
        const light=tint('#76a8ac','#aa976b',rnd(s,972)*.84);
        const hue=tint(shell,'#767e86',rnd(s,152));
        const drift=angle+(rnd(s,729)-.5)*1.93;
        for(let i=0;i<=3;i++){
          const t=i/3,heading=drift+1.196*t;
          const node=radial(head,heading,(.419+.419*rnd(s,17))*sin(t*1.852),-t*h);
          const width=r*(1.-.765*t),tip=i?node:off(node,0,0,-.393);
          path.push([node,radial(tip,heading+PI/2,width),radial(tip,heading-PI/2,width)]);
        }
        if(path.some(row=>row.some(q=>q[2]>=L.roof(q[0],q[1])||q[2]<=L.ground(q[0],q[1])+11.17)))continue;
        m.tri(...path[0],hue,M.flat);
        for(let i=1;i<=3;i++){
          const prev=path[i-1],row=path[i],col=tint(hue,light,(i-1)*.39);
          m.tri(prev[1],prev[2],row[2],col,M.flat);
          m.tri(prev[1],row[2],row[1],col,M.flat);
        }
        const B=path[3][0],spike=off(B,0,0,-r*4.88);
        const edge=[0,1,2].map(i=>radial(B,angle+i*T/3,r,-r*1.76));
        for(let i=0;i<3;i++){
          const A=edge[i],C=edge[(i+1)%3];
          m.tri(B,A,C,i===2?hue:light,M.flat);
          m.tri(spike,C,A,tone(light,i===1?.751:1.253),i===0&&j!==1?M.glow:M.flat);
        }
        data.streamers++;
      }
    }
  }

  // 透石廊的冷泉贝、干涸的老壳与寒钟下接水的薄岩，各沿真实的滴水面和浪痕生长。
  // 短轴附着于岩面，潮侧边缘较厚，曲面退到滩面下。柔软的分叉向水岸延伸。
  function banks(m,L,data){
    const records=data.flutes=[];
    for(const [a,b,t,d,r,k,kind] of data.rakes){
      const root=blend(a,b,t),color=rnd(k,231),scale=.789+.211*rnd(k,14);
      const rim=tint(kind===2?'#899782':'#92b6b4','#d69d72',color);
      const low=tint('#303d4d',kind===2?'#416470':'#725154',color);
      const lip=tint(rim,kind===2?'#c2e8cc':'#edcb98',.364);
      const rows=[],before=m.p.length;
      const N=7;
      for(let i=0;i<=N;i++){
        const s=i/N,u=sin(PI*s),angle=d+.09*sin(k)+(s-.5)*1.981;
        const width=r*scale*(.47+.389*u+.064*cos(i*.778+3*k)+.031*cos(24*s));
        const g=radial(root,angle,width);
        const z=L.ground(g[0],g[1]);
        if(z==null||L.clear(g[0],g[1])<1.94&&kind!==2||hypot(g[0]-root[0],g[1]-root[1])>r)break;
        const flood=L.water(g[0],g[1]),high=max(z,flood??z);
        const slope=(kind===2?.132:kind===1?.376:.237)*width*(.341+.561*u+.38*cos(21*s+k));
        const height=kind===2?z+.072+.026*sin(15*s):max(high+.077,root[2]+slope);
        if(height>z+1.692||abs(root[2]-z)>1.694)break;
        const pos=(f,up)=>radial(root,angle,width*f,f*(height-root[2])+r*up);
        rows.push([root,pos(.511,.048+.048*u),pos(.946,.087+.119*u),pos(1,.034),
          pos(.873,-.072),[g[0],g[1],z-.063]]);
      }
      if(rows.length!==N+1)continue;
      const wind=kind===0?tint(lip,ice,.324):tint(rim,ore,.413);
      const tones=[low,tint(wind,low,.374),rim,lip,tint(low,rim,.446),low];
      const web=rows.map((row,i)=>row.map((p,j)=>{
        const v=row[min(j+1,5)],u=row[max(j-1,0)];
        const left=rows[max(0,i-1)][max(1,j)],right=rows[min(N,i+1)][max(1,j)];
        const n=cross(unit(v,u),unit(right,left));
        const c=tone(tones[j],.796+.093*cos(2.1*i+.081*k+1.32*j));
        return {p,n,c};
      }));
      for(let i=0;i<N;i++)for(let j=0;j<5;j++){
        const first=web[i],next=web[i+1];
        const mid=kind===0&&j===2&&i===2?pearl:j>=3?M.rock:M.flat;
        tri(m,first[j],first[j+1],next[j+1],mid);
        if(j>0)tri(m,first[j],next[j+1],next[j],mid);
      }
      for(const j of [0,N])for(let i=1;i<=4;i++){
        const q=rows[j];
        m.tri(q[0],q[i],q[i+1],tint(low,rim,.131*i),M.rock);
      }
      records.push([kind,...a,...b,t,before,m.p.length]);
    }
    delete data.rakes;
  }

  // 柔羽的根点来自静态唇口的实际顶点。吸入顺旋、呼出逆旋。
  // 风和回涡改变开合量，不把变化的水量乘到时间上。
  function breath(m,L,data,o){
    const eco=o.eco||{},t=o.t||0,glow=eco.glow??.61,flow=eco.eddy??.447;
    let active=0;
    for(const v of data.vents||[]){
      if(!v.live)continue;
      const d=dist(o.eye,v.heart);
      if(d>=29.1||active===11)continue;
      const k=v.k,cap=ramp(29.1,18.306,d),a=v.a;
      const motion=.478+.274*cos(t*1.74+k)+.211*sin(.874*t+k*.537);
      const wet=.664+.336*(eco.wet??.63),expand=.361+.496*motion+.143*flow;
      const hide=o.player?ramp(3.571,.533,hypot(o.player.u-v.x,o.player.v-v.y)-v.radius):0;
      const gain=cap*wet*expand*(1-.681*hide);
      const width=v.r*gain;
      if(width<.022)continue;
      const flesh=tint('#678ea4','#c67c64',v.d),accent=tint('#83d3c4','#ebc483',v.d);
      for(let j=0;j<v.quills.length;j++){
        const p=v.quills[j],r=width*(.721+.173*rnd(k,j)),s=k+j*2.398;
        const angle=a+s+.215*cos(t*.792+s)+.348*motion;
        const row=[];
        for(let i=0;i<=7;i++){
          const u=i/7,lean=.294+.434*u+.22*sin(s+1.261*t);
          const dir=angle+.621*u+.153*u*cos(1.873*t+s);
          const q=radial(p,dir,r*lean*u,r*K*(u*.858+.111*sin(u*PI)));
          const col=tint(flesh,accent,u*.876*(.671+.329*glow));
          const w=max(.006,r*(.117+.073*sin(PI*u))*(1-.83*u));
          const span=dir+PI*.5;
          row.push([{p:radial(q,span,-w),c:tone(col,.786)},{p:i?off(q,0,0,w*.614):q,c:col},{p:radial(q,span,w),c:tone(col,.791)}]);
          if(i===0)continue;
          // 每片滤毛都和同一帧的羽杆共边，末端沿水流温和弯向外。
          for(const side of [-1,1]){
            const p0=row[i-1][side+1].p,p1=row[i][side+1].p;
            const size=r*(.07+.357*sin(PI*(u-.086))**.711);
            const tip=radial(p1,dir+side*.981,size,size*(.803+.321*sin(t+s+2*u)));
            m.tri(p0,p1,tip,tone(col,.814+.124*side),M.flat);
          }
        }
        sheet(m,row,[M.flat,M.flat,M.flat,M.flat,pearl,pearl,pearl]);
      }
      active++;
    }
  }

  function dyn(m,L,o){
    const data=L.vortexData;
    if(!data)return;
    const {eye,t,eco={},work,player}=o,begin=m.m.length;
    const count=()=>(m.m.length-begin)/3;
    const close=p=>dist(eye,center(p))<34.23;
    for(const pin of L.pins)if(pin.kind==='work'&&close(pin))response(m,L,pin,eco,t,work);
    if(close(L.end))mark(m,65536,()=>echo(m,L,data,t,eco));
    if(close(L.pins[8]))mark(m,65536,()=>ringing(m,data,t,eco.wet??.64));
    const visible=data.lanes.map(l=>[l,dist(eye,[l.x,l.y,l.z])]).filter(v=>v[1]<37.481).sort((a,b)=>a[1]-b[1]);
    const glow=eco.glow??.536,fauna=eco.fauna??.63;
    mark(m,65536,()=>{
      for(const [l,d] of visible){
        const s=swim(l,t,eco.eddy,player);
        if(fauna>.018&&count()<=2371)swimmer(m,s,glow,d<14.621&&count()<1881);
        if(fauna>.726&&l.r>1.241&&d<17.73&&count()<2262&&s.dive<.44)
          swimmer(m,swim(l,t,eco.eddy,player,1),glow,false);
        const n=floor((5+21*glow)*(1-ramp(17,36,d)));
        for(let j=0;j<n&&count()<=2532;j++){
          const a=j*2.398-.349*t,r=l.r*(.524+.476*rnd(l.id,j));
          const water=L.sheets[l.id].z;
          const x=l.x+r*cos(a),y=l.y+.766*r*sin(a);
          const high=frac(t*.419+j*.861);
          const z=lerp(l.z-.394*l.scale,water-.016,high);
          if(L.water(x,y)===water&&z>L.ground(x,y)+.064)
            mote(m,[x,y,z],l.scale*(.012+.033*sin(PI*high)),j%3===2?gold:tint(cold,mist,.312+.623*glow),1.18);
        }
      }
    });
    mark(m,0,()=>breath(m,L,data,o));
  }
  function build(m,L){
    P.DEPTH_AIR?.beginFrame?.(L);
    const count=m.m.length,primary=count+3*95500,limit=count+3*124700;
    for(let i=L.solids.length-1;i>=0;i--)if(L.solids[i].vortex)L.solids.splice(i,1);
    const data={solids:[],drops:[],estuary:[],lanes:[],wetSites:[],rakes:[]};
    floorWash(m,L,count);
    for(const pin of L.pins)if(pin.kind==='work')worksite(m,L,pin);
    const arches=m.m.length;
    landmarks(m,L,data);
    P.DEPTH_WIND?.hardLimit?.(m,L,arches,2.69);
    data.lanes=shoals(L);
    for(const l of data.lanes)if(l.basin)refuge(m,L,l);
    rimLife(m,L,data,primary);
    iris(m,L,center(L.end));
    drift(m,L,data,limit);
    const stats=data.stats={core:(m.m.length-count)/3};
    const hanging=m.m.length;
    nacre(m,L,data);
    P.DEPTH_WIND?.hardLimit?.(m,L,hanging,2.943);
    stats.whorls=(m.m.length-count)/3-stats.core;
    const old=m.m.length/3;
    gardens(m,L,data);
    shallows(m,L,data,old);
    const before=(m.m.length-count)/3;
    stats.vents=before-stats.core-stats.whorls;
    mussels(m,L,data);
    stats.mussels=(m.m.length-count)/3-before;
    mantle(m,L,data);
    const settled=(m.m.length-count)/3;
    stats.ribbons=settled-before-stats.mussels;
    banks(m,L,data);
    stats.total=(m.m.length-count)/3;
    stats.patina=stats.total-settled;
    bleach(m,L,count);
    const marks=L.marks ||= [];
    for(const q of L.vortexData?.lights||[]){
      const i=marks.findIndex(v=>v[0]===q[0]&&v[1]===q[1]&&v[2]===q[2]);
      if(i>=0)marks.splice(i,1);
    }
    // 光只沿有活体的采食面与集水处出现，避免把整块石头染亮。
    const lights=data.lights=[];
    for(const q of [...data.chimes.map(r=>[...r.contact,1.796]),
      ...data.vents.filter(v=>v.live&&v.quills[0]).map(v=>[...v.quills[0],1.56])]){
      if(marks.some(v=>dist(v,q)<5.31))continue;
      lights.push(q);marks.push(q);
    }
    // 实体小石在全层采样结束后再登记，鱼群、潮区和主要景物仍按原来的种子生成。
    L.solids.push(...data.solids);delete data.solids;
    L.vortexData=data;
    m.pk(0);
  }
  P.DEPTH_VORTEX={build,dyn,swim,aim,falling};(P.geometryModules||={}).depthVortex=loadDepthVortex;
})();
