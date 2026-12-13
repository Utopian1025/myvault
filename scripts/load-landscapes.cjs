// 用正式页面中的顺序载入离线模型、手工测绘和山地地形。让测试能发现漏装或顺序错误。
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'../renderer');
module.exports=function loadLandscapes(context){
  const listing=fs.readFileSync(path.join(root,'index.html'),'utf8');
  for(const [,name]of listing.matchAll(/<script\s+src="((?:js\/(?:isle3d|atelier|coffeeGarden3d|country3d|cottages|wildlands3d|metro3d|harbor3d|brook3d|dest3d)|art\/meshes\/[\w-]+)\.js)"/g)){
    vm.runInContext(fs.readFileSync(path.join(root,name),'utf8'),context,{filename:name});
  }
  return context.window.PP;
};
