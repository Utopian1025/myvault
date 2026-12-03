// 实际 WebGL 回归：近景门窗不能被后墙覆盖，独立水面必须有正确的透明度。
async function runRenderingRegression(page) {
  return page.evaluate(() => {
    const g = PP.g3, M = g.MAT, result = [], check = (ok, msg) => {if(!ok)throw new Error(msg);};
    check(g.ok(), 'WebGL 着色器初始化失败');
    const pixel = cv => {const c=document.createElement('canvas');c.width=cv.width;c.height=cv.height;const x=c.getContext('2d');x.drawImage(cv,0,0);return [...x.getImageData(c.width/2,c.height/2,1,1).data];};
    const opts={w:256,h:256,msaa:true,vox:false,shadow:false,day:1,fp:{eye:[0,0,4],yaw:0,pitch:0,fov:1.1},center:[5,0,4],radius:20};
    const wall=new g.Mesh();
    wall.quad([5,-3,0],[5,3,0],[5,3,8],[5,-3,8],'#344a68',M.flat);
    wall.w.fill(-14);
    const front=new g.Mesh();
    front.quad([4.95,-1,2],[4.95,1,2],[4.95,1,6],[4.95,-1,6],'#d88870',M.flat);
    front.w.fill(-1);
    const a=g.upload(wall),b=g.upload(front),p=pixel(g.draw([a,b],opts));
    check(p[0]>p[2]*1.2 && p[3]>240,'贴墙门窗被后面的墙盖住：'+p);
    result.push({test:'近景贴墙面片保留真实深度顺序',pixel:p});
    g.release(a);g.release(b);
    const water=new g.Mesh();water.quad([1,-8,0],[20,-8,0],[20,8,0],[1,8,0],'#678f99',M.lake);
    const c=g.upload(water),wp=pixel(g.draw([c],{...opts,lake:[5,0,30,0],fp:{...opts.fp,pitch:-0.3}}));
    check(wp[3]>30 && wp[3]<250,'水面透明度没有正确累积：'+wp);
    result.push({test:'空背景水面正常合成、不产生透明白边',pixel:wp});g.release(c);
    return result;
  });
}
module.exports={runRenderingRegression};
if(require.main===module)require('./playtest-browser.cjs').runPlaytest(runRenderingRegression).catch(e=>{console.error(e);process.exitCode=1;});
