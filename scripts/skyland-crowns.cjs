'use strict';
// 离线处理。留出树干两侧的天光和低枝间的视线，不用五层同心的实心锥代替树冠。
module.exports=function surveyFir(P,K){
  const trees=new Map(),trimmed=new WeakMap();
  P.g3.Mesh.prototype.firSurvey=function(root){
    const id=this.pick-P.DEST.PK.tree;
    if(id<0||id>=50)return;
    if(!trimmed.has(this)){
      const skipped=[];
      trimmed.set(this,skipped);
      this.firTrim=i=>skipped.push(i);
    }
    const row={id,mesh:this,root,first:this.w.length,arms:[],tips:[],offset:[this.ox,this.oy,this.oz]};
    trees.set(id,row);
    return row;
  };
  function sample(mesh,forest){
    const mask=new Uint8Array(mesh.m.length/3);
    const placed=new Map(),holes=trimmed.get(mesh)||[];
    const current=i=>{
      let l=0,r=holes.length;
      while(l<r){const q=(l+r)>>1;if(holes[q]<i)l=q+1;else r=q;}
      return i-3*l;
    };
    for(const [id,row] of trees){
      if(!forest||forest[id]?.[2]!=='pine'||row.mesh!==mesh)continue;
      const head=forest[id],p=row.root;
      if(Math.hypot(head[0]-p[0]-row.offset[0],head[1]-p[1]-row.offset[1])>.02)
        throw Error('远景冷杉与树脚编号不同 '+id);
      if(row.sprays){
        // 泉岸云杉已经有弧形老枝。直接复用枝条本身的折点和枝缝。
        // 取一部分下垂细枝，站前的迎光面保留低梢。远岸只留枝肩和下弯。
        const indices=[],unique=new Map(),close=p[0]>11&&p[0]<33&&p[1]<9;
        const add=i=>{
          const a=i*3,x=mesh.p[a],y=mesh.p[a+1],z=mesh.p[a+2];
          const key=x+'|'+y+'|'+z+'|'+mesh.m[i];
          if(!unique.has(key))unique.set(key,i);
          indices.push(unique.get(key));
        };
        const span=(a,b)=>{for(let j=current(a);j<current(b);j++)add(j);};
        mask.fill(1,current(row.first)/3,current(row.limit)/3);
        span(row.first,close?row.crown:row.axis);
        for(let j=0;j<row.sprays.length;j++){
          const spr=row.sprays[j],lo=current(spr.first),hi=current(spr.last),end=row.sprays[j+1]?.first??row.tip;
          const off=lo*3;
          if(Math.hypot(...spr.base.map((x,k)=>x+row.offset[k]-mesh.p[off+k]))>.0003)
            throw Error('云杉树冠偏移 '+id);
          if(close&&spr.k<6){
            span(spr.first,spr.k<4?end:spr.last);
            continue;
          }
          // 主枝每侧三、四或五面。另有六面的小嫩芽时放下它，不把芽梢粘到主干。
          const size=hi-lo,side=size===48?15:size/2;
          if(![9,12,15].includes(side))throw Error('云杉枝面变化 '+size);
          for(let k=0;k<2;k++){
            const a=lo+k*side,b=a+side;
            const wing=a+(side===9?1:4);
            if(!close&&spr.k>=3){
              add(a);add(wing);add(b-1);
            }else{
              add(a);add(wing);add(a+2);
              add(a+2);add(wing);add(b-2);
              add(a+2);add(b-2);add(b-1);
            }
          }
        }
        span(row.tip,row.limit);
        row.indices=indices;placed.set(id,row);
        continue;
      }
      if(!row.limit||row.arms.length!==39||row.bark.length!==5||row.tips.length!==25)
        throw Error('树冠剖面不全 '+[id,row.limit,row.arms.length,row.bark.length,row.tips.length].join('/'));
      // 根须、土丘和林下植物仍交给普通地形简化。只把干和枝从原简化器里抽出来一次。
      mask.fill(1,current(row.first)/3,current(row.base)/3);
      mask.fill(1,current(row.crown)/3,current(row.limit)/3);
      for(const b of [...row.arms,...row.tips]){
        b.first=current(b.first);b.last=current(b.last);
        // 主脉首顶点与木干在同一点发枝。若将来再有一次压缩，应在离线重建时立即发现。
        const j=3*b.first;
        if(Math.hypot(...b.base.map((x,k)=>x+row.offset[k]-mesh.p[j+k]))>.0003)
          throw Error('枝冠分段在构建中偏移 '+[row.id,b.k,b.first]);
      }
      placed.set(id,row);
    }
    trees.clear();
    return {mask,placed};
  }
  function build(fir,xyz,c,extra){
    if(fir.indices)return fir.indices;
    const count=xyz.length/3,tri=[],M=P.g3.MAT;
    const local=p=>[p[0]+fir.offset[0]-24,p[1]+fir.offset[1]-24,(p[2]+fir.offset[2])/K];
    const emit=(p,tint,N,mat=M.leaf)=>count+extra.push({p,tint,N,mat})-1;
    const point=i=>[xyz[3*i],xyz[3*i+1],xyz[3*i+2]];
    const tone=(i,g=1)=>[c[3*i]*g,c[3*i+1]*g,c[3*i+2]*g];
    // 取每隔一个点的截面，保留五条纵脊。最底一圈入土，最上一圈接到顶芽。
    let last;
    for(const ring of fir.bark){
      const row=ring.filter((_,i)=>i%2===0).map(q=>emit(local(q.p),q.c,q.n,M.bark));
      if(last)for(let j=0;j<row.length;j++){
        const k=(j+1)%row.length;
        tri.push(last[j],last[k],row[k],last[j],row[k],row[j]);
      }
      last=row;
    }
    function arm(b){
      const {a,len,k,first}=b,dx=Math.cos(a),dy=Math.sin(a),origin=local(b.base);
      const wings=[[],[]],long=k<4;
      let far=first,dist=0;
      // 对应一根枝干同时量两侧的梢头。保留实测的垂枝、背风的缺口和梢头的曲度。
      // 只选真实叶缘，不向外延长。量取远侧时避开横向伸得最远的复叶。
      for(let i=first;i<b.last;i++){
        const u=xyz[i*3]-origin[0],v=xyz[i*3+1]-origin[1];
        const t=(dx*u+dy*v)/len,side=(dx*v-dy*u)/len;
        const advance=t-.53*Math.abs(side);
        if(advance>dist){far=i;dist=advance;}
        if(t<.042||t>1.079)continue;
        const sg=side<0?0:1,part=t>.515&&long?1:0;
        const slope=(origin[2]-xyz[3*i+2])/len;
        const w=Math.abs(side)+slope*.367-.315*Math.abs(t-(long?(part?.778:.275):.496));
        if(!wings[sg][part]||w>wings[sg][part].score)wings[sg][part]={score:w,i};
      }
      const root=emit(origin,tone(first,.906),[-dx*.182,-dy*.182,.891]);
      const end=emit(point(far),tone(far,1.042),[dx*.253,dy*.253,.864]);
      const joint=long?emit(local(b.joint),tone(first+2,1.026),[dx*.075,dy*.075,1]):0;
      for(let s=0;s<2;s++){
        const n=s?1:-1,row=wings[s].filter(Boolean);
        if(!row.length)throw Error('主枝无宽度 '+fir.id+' '+k);
        const span=row.map(({i},j)=>emit(point(i),tone(i,j?.958:.888),[dx*.193-n*dy*.737,dy*.193+n*dx*.737,.789]));
        const side=(p,q,r)=>s?tri.push(p,r,q):tri.push(p,q,r);
        if(long){
          side(root,span[0],joint);
          if(span.length>1)side(joint,span[0],span[1]);
          side(joint,span.at(-1),end);
        }else side(root,span[0],end);
      }
    }
    fir.arms.forEach(arm);
    fir.tips.forEach((v,i)=>{if(i%3!==1)arm(v);});
    return tri;
  }
  return {sample,build};
};
