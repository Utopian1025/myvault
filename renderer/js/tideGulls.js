// 海边的鸥群。弧长只用于定下活动的水域，飞行与列车位置、速度和视角无关。
// 每片浅滩有一条迎浪的弧线。转向时侧倾，掠水时收住翼尖，借风抬高后再振翅。
(function(){
  'use strict';
  const P=window.PP,T=P.TIDEWAY,G=P.g3;
  const {min,max,sqrt,cos,sin,abs,hypot,atan2,PI}=Math,TAU=2*PI;
  const clamp=(v,a=0,b=1)=>min(b,max(a,v));
  const ease=v=>(v=clamp(v),v*v*(3-2*v));
  // 水域、侧向距离、长短半轴、绕行秒数、初始角、同伴数和飞行朝向。
  const waters=[
    [68,-34,35,15,24,.75,2,1],
    [237,35,47,18,32,1.64,3,-1],
    [455,42,40,17,29,4.33,3,1],
    [653,-38,39,18,29,3.41,2,-1],
    [919,34,39,14,31,5.17,4,1],
    [1050,42,37,14,28,.25,2,-1]
  ].map(([s,d,a,b,period,phi,count,dir],i)=>{
    const at=T.at(s),p=T.point(at,0,d);
    return {i,s,...p,c:cos(at.yaw),sn:sin(at.yaw),a,b,period,phi,count,dir};
  });
  function sweep(w,t,j){
    const id=w.i*4+j,h=id*17.711+.721,sign=j%2?1:-1;
    const gap=.316*j+.051*sin(t*.52+h);
    const k=w.dir*(TAU*(t%w.period)/w.period-gap)+w.phi;
    const theta=k+.139*sin(2*k);
    const c=cos(theta),s=sin(theta);
    const a=w.a+1.34*sign*j,b=w.b+.8*sign*j;
    const u=a*c,v=b*s;
    const x=w.x+w.c*u-w.sn*v,y=w.y+w.sn*u+w.c*v;
    const yaw=w.yaw+atan2(w.dir*b*c,-w.dir*a*s);
    // 下压翼根、翼尖滞后，短暂振翅后滑翔。临近弯道缩短内翼。
    const cycle=t*.97+.677*h;
    const flap=ease((sin(cycle)-.432)*2.5);
    const phase=t*(15.76+.41*sin(h))+h;
    const lift=sin(phase)*flap,bend=sin(phase-.819)*flap;
    const bank=w.dir*(.151+.517*c*c)+.058*sin(cycle*2.145);
    const height=k*2+w.phi+.21*j;
    const z=T.WATER+10.24+4.24*sin(height)+1.13*sin(.794*t+h)+.81*j-.24*lift;
    const pitch=.097*w.dir*cos(height)+.047*cos(.794*t+h)-.031*lift;
    return {x,y,z,yaw,id,bank,pitch,lift,bend,size:.932+.067*sin(h),t};
  }
  function around(eye,t,night,storm){
    const out=[],light=1-ease((night-.59)/.33);
    if(!light||storm)return out;
    for(const w of waters){
      if((eye[0]-w.x)**2+(eye[1]-w.y)**2>(w.a+139)**2)continue;
      for(let j=0;j<w.count;j++){
        const p=sweep(w,t,j),d=hypot(p.x-eye[0],p.y-eye[1],(p.z-eye[2])/T.K);
        if(d>129)continue;
        p.range=d;p.fade=1-light*(1-ease((d-94)/35));out.push(p);
      }
    }
    return out;
  }

  const cloud='#f4eee1',milk='#fff6e6',throat='#e5e4d7',back='#a2b3bf',slate='#748694',ink='#343c50';
  const beak='#dd9654',edge='#ad6043',leg='#ab5746',eye='#212631';
  function plumage(m,p,x,y,z,turn,detail){
    // 把整个身体放在同一副滑翔姿态上。先收拢掌翼，再侧倾和仰头，最后转向。
    const scale=p.size,cc=cos(turn),ss=sin(turn),u=cos(p.pitch),v=sin(p.pitch);
    const c=cos(p.bank),s=sin(p.bank),normal=(f,r,h)=>{
      const dz=h*c-r*s,dx=u*f-v*dz,dy=r*c+h*s;
      return [dx*cc-dy*ss,dx*ss+dy*cc,f*v+u*dz];
    };
    const pt=(f,r,h)=>{
      const [a,b,d]=normal(f,r,h);
      return [x+a*scale,y+b*scale,z+d*scale*T.K];
    };
    const sides=[-1,1];
    // 脊背、喉囊、短颈和额头沿同一段连续截面生成，避免球体插到头部。
    const rows=detail>0?[
      [-.665,.047,.042,.039],[-.421,.119,.106,.024],[-.187,.169,.142,.009],
      [.073,.199,.186,.005],[.262,.166,.16,.027],[.376,.13,.137,.092],
      [.508,.146,.147,.154],[.612,.11,.11,.157],[.681,.057,.061,.146]
    ]:[[-.659,.046,.04,.036],[-.25,.151,.129,.01],[.128,.196,.175,.007],[.479,.148,.138,.126],[.657,.059,.063,.146]];
    const n=detail===2?10:detail?7:5;
    let last;
    if(detail>0)m.nFn=q=>q[3];
    for(let i=0;i<rows.length;i++){
      const [f,rx,rz,h]=rows[i],row=[];
      const prev=rows[max(0,i-1)],next=rows[min(i+1,rows.length-1)];
      for(let j=0;j<n;j++){
        const a=TAU*j/n,q=pt(f,rx*cos(a),h+rz*sin(a));
        if(detail){
          const k=(prev[2]-next[2]+(prev[3]-next[3])*sin(a))/(next[0]-prev[0]);
          const l=1/sqrt(1+k*k);
          q[3]=normal(k*l,cos(a)*l,sin(a)*l);
        }
        row.push(q);
      }
      if(last)for(let j=0;j<n;j++){
        const k=(j+1)%n,h=sin(TAU*(j+.5)/n);
        const tint=h>.38&&f<.269?back:h<-.479?throat:f>.33?milk:cloud;
        m.quad(last[j],last[k],row[k],row[j],tint);
      }
      last=row;
    }
    m.nFn=null;
    const tip=pt(.866,0,.13);
    for(let j=0;j<n;j++)m.tri(last[j],last[(j+1)%n],tip,j>n*.5?edge:beak);
    for(const sign of sides){
      if(detail===2){
        const a=pt(.541,sign*.146,.209),b=pt(.566,sign*.143,.181),d=pt(.537,sign*.146,.148),e=pt(.508,sign*.151,.18);
        m.quad(a,b,d,e,eye);
        m.tri(pt(.542,sign*.146,.199),pt(.552,sign*.147,.19),pt(.535,sign*.151,.19),cloud);
        m.tri(pt(.681,sign*.054,.122),pt(.803,sign*.021,.129),pt(.721,sign*.051,.131),edge);
        // 趾尖收至尾羽下方。
        m.tri(pt(-.299,sign*.063,-.047),pt(-.437,sign*.056,-.07),pt(-.536,sign*.105,-.059),leg);
      }
      const fan=pt(-.904,sign*.224,.026-p.pitch*.21);
      const base=pt(-.49,sign*.085,.05),joint=pt(-.782,0,.045-p.pitch*.21);
      m.quad(base,fan,joint,pt(-.514,0,.051),cloud);
      if(detail)m.tri(base,fan,pt(-.804,sign*.17,.069-p.pitch*.24),throat);
      const lift=.229+.476*p.lift+.027*sign*p.bank;
      const dip=-.18+.701*p.bend+.035*sign*p.bank,ca=cos(lift),sa=sin(lift),cb=cos(dip),sb=sin(dip);
      const cuff=.861,span=1-.059*max(0,sign*p.bank);
      function wing(r,f,h){
        const k=min(cuff,r),u=max(0,r-cuff);
        return pt(f,sign*span*(k*ca+u*cb),.074+h+k*sa+u*sb);
      }
      // 前缘迎风有弧度。手腕以后外切，初级飞羽向后交叠，末端为深灰色。
      const profile=detail?[
        [.084,-.329,.24,0],[.469,-.441,.161,.035],[.859,-.37,.227,.023],
        [1.177,-.331,.116,-.038],[1.422,-.437,-.105,-.063],[1.666,-.552,-.387,-.093],[1.788,-.569,-.549,-.126]
      ]:[[.087,-.37,.227,0],[.86,-.402,.226,.039],[1.391,-.421,-.079,-.04],[1.774,-.567,-.531,-.116]];
      let before;
      for(const [r,trail,nose,h] of profile){
        const fore=wing(r,nose,h),end=wing(r,trail,h-.032);
        const top=wing(r,trail+(nose-trail)*.68,h+max(.004,.093*(nose-trail)));
        const stripe=wing(r,trail+(nose-trail)*.238,h-.001);
        if(before){
          const [a,b,d,e]=before;
          const dark=r>1.42,grey=dark?ink:r>1.19?slate:back;
          if(detail){
            m.quad(a,fore,top,b,dark?slate:cloud);
            m.quad(b,top,stripe,d,grey);
            m.quad(d,stripe,end,e,dark?ink:r>1.19?slate:cloud);
            m.quad(e,end,fore,a,dark?ink:throat);
          }else{
            m.quad(a,fore,end,e,dark?ink:back);
          }
        }
        before=[fore,top,stripe,end];
      }
      if(detail===2)for(let i=0;i<4;i++){
        const r=1.167+.135*i,f=-.206-.071*i,h=-.051-.012*i;
        m.tri(wing(r,f,h),wing(r+.048,f-.196+i*.021,h-.069),wing(r+.154,f-.104,h-.021),i===0?slate:ink);
      }
    }
  }

  function mesh(birds,base){
    const m=new G.Mesh();
    for(const p of birds){
      const d=p.range<32?2:p.range<62?1:0;
      plumage(m,{...p,size:p.size*(1-p.fade)},p.x-base.x,p.y-base.y,p.z-base.z,p.yaw,d);
    }
    return m;
  }
  // 倒影只需低模，按侧倾和振幅共用二十五个姿态，不向镜面重复提交每根飞羽。
  function reflected(p){
    const a=Math.round(2*p.lift),b=Math.round(3*p.bank);
    return {key:'gull/'+a+'/'+b,make:()=>{
      const m=new G.Mesh();
      plumage(m,{lift:a*.5,bend:a*.43,pitch:0,bank:b/3,size:.94},0,0,0,0,0);
      return m;
    }};
  }
  function audible(train,t){
    if(!train)return false;
    for(const w of waters){
      if((train.x-w.x)**2+(train.y-w.y)**2>(w.a+68)**2)continue;
      for(let j=0;j<w.count;j++){
        const p=sweep(w,t,j);
        if((train.x-p.x)**2+(train.y-p.y)**2<62**2)return true;
      }
    }
    return false;
  }
  P.TIDE_GULLS={waters,sweep,around,mesh,reflected,audible};
})();
