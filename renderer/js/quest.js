// 行动成功才记一笔。这里不发钱、不派任务，也不在午夜替换任何进度。
(function () {
  'use strict';
  const PP = window.PP;
  PP.quest = {
    on(kind,detail) { return PP.journal?.note(kind,detail); }
  };
})();
