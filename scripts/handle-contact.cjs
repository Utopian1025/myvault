// 场景器物也用蒙皮三角面做双向相交检查。仅转换坐标，不借用手握点拟合虚拟圆柱。
'use strict';
const {crossing}=require('./vessel-crossings.cjs');
function handleContact(P,m,f,cloth,near){
  const {local}=P.EQUIPMENT,points=[],indices=[],M=P.g3.MAT;
  for(let j=0;j<m.m.length;j+=3){
    const mat=m.m[j]%32;
    if(mat===M.lake||mat===M.water||mat===M.glow)continue;
    const vert=i=>local(f,[m.p[3*i],m.p[3*i+1],m.p[3*i+2]]);
    const tri=[vert(j),vert(j+1),vert(j+2)];
    // 裁剪只在目标附近加速。长连杆穿过检查框时，即使两端在外面也必须保留。
    if(near&&[0,1,2].some(i=>tri.every(p=>p[i]>near[i]+1.27)||tri.every(p=>p[i]<near[i]-1.27)))continue;
    for(const v of tri){indices.push(indices.length);points.push(v[1],v[2],v[0]);}
  }
  if(!indices.length)throw Error('没有读到实际器械三角形');
  const shape={P:points,I:indices};
  return crossing(cloth,{shape,at:[0,0,0],transform:{k:1,r:[1,0,0,0,1,0,0,0,1]},scale:1},false,false);
}
module.exports={handleContact};
