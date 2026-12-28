// 某些 Playwright 版本会把 waitForFunction 的判断条件拼成字符串再在页面里执行。
// Electron 只接受内置脚本。由测试进程轮询固定判断函数，保留原来的时限和页面安全策略。
'use strict';
const {setTimeout:delay}=require('node:timers/promises');
module.exports=async function pollPage(page,check,arg,{polling,timeout}){
  const limit=performance.now()+timeout;
  while(!await page.evaluate(check,arg)){
    if(performance.now()>=limit)throw Error('等待应用状态超时 '+timeout+'ms '+String(check));
    await delay(polling);
  }
};
