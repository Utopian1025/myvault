// 离线重放正式主角。所有器具都由 TRAVEL_KIT 经 PROTAGONIST.make 装配，draw 使用游戏的 Mesh 批次。
// 对同一时刻换视角，第一视角仅允许少一份头部批次。比较提交时复制的数据，避免下一批复用上传缓冲造成伪相等。
'use strict';
const assert=require('node:assert/strict');
const original=require('./shared-pose-fixture.cjs');
const near=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const finite=v=>v?.length===3&&v.every(Number.isFinite);
const round=n=>+n.toFixed(5);
function fixture(){
  const F=original(),{P,A,M}=F,T=P.TRAVEL_KIT;
  const base={t:.937,dt:1/60,ph:0,dur:0,el:0,kind:'hand',tap:1,walking:false,moving:false,walk:0};
  const valid=new WeakSet();
  function make(fp,action={},opts={}){
    if(!fp.p)throw Error('缺少主角');
    fp.q??={u:19,v:18,z:0,lv:1};fp.yaw??=.714;fp.pitch??=-.122;fp.keys??=new Set();
    const ps={...base,...action};
    ps.action??=ps.kind==='eat'?'eat':ps.dur&&fp.work?.verb||ps.kind;
    const a=A.make(fp,ps,opts.id??null,{swimEye:.75,...opts});
    assert(a&&a.humanoid&&a.frame.p===fp.p&&a.who===fp.p.d.species,'没有绑定当前伙伴 '+ps.action);
    const f=a.frame;
    for(const p of [f.eye,a.eyeWorld,f.mouth,a.mouthWorld,...f.fore,...f.hind,...f.elbows,...f.wrists])assert(finite(p),'关节无效 '+a.who+'/'+ps.action);
    for(const g of a.objects){
      assert(g.shape?.I?.length&&finite(g.at)&&finite(g.transform.p)&&g.transform.r?.every(Number.isFinite)&&g.scale>0&&g.transform.k>0,
        '世界器具未装配 '+g.key+'/'+ps.action);
    }
    return a;
  }
  function checkMesh(p,n,c,m,v,label,skinned=false){
    assert(v>0&&p.length>=v&&n.length>=v&&c.length===v&&m.length>0,label+' 顶点流长度');
    for(let j=0;j<v;j+=3){
      const normal=n[j]*n[j]+n[j+1]*n[j+1]+n[j+2]*n[j+2];
      // 服装蒙皮关节混合法线由片元着色器 normalize(vN)，不得为零。道具及刚性部分仍应是单位向量。
      if(!(Number.isFinite(p[j]+p[j+1]+p[j+2])&&(skinned?normal>.0001&&normal<1.012:Math.abs(normal-1)<.012)))throw Error(label+' 顶点或法线异常 '+j+' / '+normal);
      if(!(c[j]>=0&&c[j]<=1&&c[j+1]>=0&&c[j+1]<=1&&c[j+2]>=0&&c[j+2]<=1))throw Error(label+' 顶点色域 '+j);
    }
    for(const x of m)if(!Number.isInteger(x)||x<0||x>31)throw Error(label+' 材质或拾取号越界 '+x);
  }
  function draw(a,eyes=false,verify=true){
    const m=new M.Mesh(),batches=[],f=a.frame;
    let vertices=0,tris=0;
    const label=a.who+'/'+a.intent.action+(eyes?' 第一视角':' 第三视角');
    m.pk(13);m.sway=.551;
    m.capturePet=(t,p,n,pk)=>{
      const v=t.P.length;
      assert.equal(pk,0,label+' 主角不可自己拾取');
      if(verify){
        if(!valid.has(t)){
          assert.equal(t.I.length,t.M.length*3,label+' 三角面数');
          assert(t.I.every(i=>3*i<v),label+' 索引');
          valid.add(t);
        }
        checkMesh(p,n,t.C,t.M,v,label,!!t.muscle);
      }
      batches.push({t,p:p.slice(0,v),n:n.slice(0,v)});
      vertices+=v/3;tris+=t.I.length/3;
      return true;
    };
    assert(A.draw(m,f.p,a,eyes),label+' 角色未送显');
    assert.equal(m.pick,13);assert.equal(m.sway,.551);
    if(verify&&m.p.length){
      assert.equal(m.p.length%9,0);assert.equal(m.p.length,m.n.length);assert.equal(m.p.length,m.c.length);
      assert.equal(m.p.length,m.m.length*3);assert.equal(m.m.length,m.w.length);
      assert(m.w.every(Number.isFinite),label+' 风力');
      checkMesh(m.p,m.n,m.c,m.m,m.p.length,label+' 直接绘制');
    }
    const cloth=batches.find(x=>x.t===f.mesh.t),head=batches.find(x=>x.t===f.face.headMesh.t);
    assert(cloth&&!!head===!eyes,label+' 衣服或头部提交错误');
    if(f.face.tailMesh)assert(batches.some(x=>x.t===f.face.tailMesh.t),label+' 尾巴漏绘');
    return {m,batches,cloth,head,vertices:vertices+m.p.length/3,tris:tris+m.m.length/3};
  }
  function pair(a,verify=true){
    const third=draw(a,false,verify),first=draw(a,true,false);
    const keep=third.batches.filter(q=>q!==third.head);
    assert.equal(keep.length,first.batches.length,'第一视角漏绘或另加了批次');
    for(const [i,q] of keep.entries()){
      const b=first.batches[i];
      assert.equal(q.t,b.t,'视角切换改了网格');
      assert.deepEqual(q.p,b.p,'视角切换改变世界位置');
      assert.deepEqual(q.n,b.n,'视角切换改变表面法线');
    }
    for(const k of ['p','c','n','w','m'])assert.deepEqual(first.m[k],third.m[k],'直接绘制的器具不一致 '+k);
    return third;
  }
  function project(a,point,w,h,fov,angle=a.gaze||{}){
    const yaw=angle.yaw??a.frame.yaw,pitch=angle.pitch??0;
    const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
    const x=(point[0]-a.eyeWorld[0])*2.83,y=(point[1]-a.eyeWorld[1])*2.83,z=(point[2]-a.eyeWorld[2])*1.155;
    const fw=x*cy+y*sy,d=fw*cp+z*sp,f=1/Math.tan(fov/2);
    const u=.5+(y*cy-x*sy)*f*h/w/d*.5,v=.5-(z*cp-fw*sp)*f/d*.5;
    return {u,v,d,seen:d>.15&&u>=0&&v>=0&&u<=1&&v<=1};
  }
  return {...F,T,base,make,draw,pair,near,round,project,finite};
}
module.exports=fixture;
