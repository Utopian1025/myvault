// 生活系统和界面入口的集成回归；只在隔离存档执行。
async function runGameplayRegression(page) {
  const report = await page.evaluate(() => {
    const checks = [], check = (ok, message) => { if (!ok) throw new Error(message); checks.push(message); };
    const E = PP.econ.E(), p = PP.G.all.find(p => !p.d.wild);
    PP.econ.give('s_carrot', 2); E.farm[0] = null;
    const seeds = E.bag.s_carrot;
    check(PP.econ.plant(0, 's_carrot') && E.bag.s_carrot === seeds - 1, '种植会消耗一颗种子');
    check(!PP.econ.plant(0, 's_carrot') && E.bag.s_carrot === seeds - 1, '重复种植不会吞掉种子');
    PP.CIV.st().water = 300;
    const water = PP.CIV.st().water;
    check(PP.econ.waterPlot(0) && PP.CIV.st().water < water, '浇水会消耗水窖存水');
    check(!PP.econ.harvest(0), '未成熟的作物不能收割');
    E.farm[0].t0 = Date.now() - 24 * 3600000;
    const carrots = E.bag.carrot || 0;
    check(PP.econ.harvest(0) && !E.farm[0] && E.bag.carrot > carrots, '成熟作物入背包并清空菜地');
    const yieldCount = E.bag.carrot;
    check(!PP.econ.harvest(0) && E.bag.carrot === yieldCount, '不能重复领取收成');
    p.n.hunger = 30;
    check(PP.econ.feedItem(p, 'carrot') && p.n.hunger > 30 && E.bag.carrot === yieldCount - 1, '喂食同步更新饱腹和背包');
    PP.econ.give('corn', 2);
    const corn = E.bag.corn, bait = E.bag.bait_dough || 0;
    const recipe = PP.CRAFT.RECIPES.find(r => r.id === 'dough');
    check(PP.CRAFT.make(recipe) && E.bag.corn === corn - 1 && E.bag.bait_dough === bait + 5, '加工鱼饵正确扣料和产出');
    const locked = PP.CRAFT.RECIPES.find(r => r.id === 'flour'); delete PP.CIV.st().know.mill;
    check(!PP.CRAFT.make(locked), '没有学会的工艺仍会拦截');
    for (const tab of ['bag','shop','pet','cook','craft','gh','trip','book','fish','plant','eco','mail','home','civ']) {
      PP.econ.openPanel(tab); const panel = document.querySelector('.ecopanel');
      check(!!panel && panel.textContent.trim().length > 20 && !/undefined|NaN/.test(panel.textContent), '面板正常打开：'+tab);
      PP.ui.closePanel();
    }
    for (const tab of ['base','sound','rem','quiet','weather','fp']) {
      PP.ui.settings(tab); check(!!document.querySelector('.panel'), '设置面板可打开：'+tab); PP.ui.closePanel();
    }
    PP.isle.fpStop(); PP.setView('top');
    check(!PP.G.isle && PP.G.save.settings.mode === 'mini', '切回极简模式');
    PP.setView('isle'); check(!!PP.G.isle, '从极简模式返回浮岛');
    const saved = {hunger:p.n.hunger, bait:E.bag.bait_dough, seeds:E.bag.s_carrot};
    PP.save.write(); const raw=JSON.parse(localStorage.getItem('pixelpets.save.v1'));
    check(raw.pets.some(q=>q.id===p.d.id && q.needs.hunger===saved.hunger), '存档保留伙伴状态');
    check(raw.econ.bag.bait_dough===saved.bait, '存档保留制作产物');
    return checks;
  });
  return report;
}
module.exports = {runGameplayRegression};
if (require.main === module) require('./playtest-browser.cjs').runPlaytest(runGameplayRegression,{nativeGPU:true}).catch(e => {console.error(e);process.exitCode=1;});
