// 与 dest3d 的地面分割共用同一条对角线。传入的高度函数是连续海拔，并非三角面。
module.exports=function triangulatedTerrain(D,id){
  const at=(x,y)=>D.surfZ(id,x,y);
  return (x,y)=>{
    const u=Math.floor(x),v=Math.floor(y),a=x-u,b=y-v;
    return (1-Math.max(a,b))*at(u,v)+Math.min(a,b)*at(u+1,v+1)+Math.abs(a-b)*(a>b?at(u+1,v):at(u,v+1));
  };
};
