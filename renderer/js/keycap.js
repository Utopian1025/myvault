// 桌宠键帽。只允许画出的这些键面，按物理位置对应，不读取或拼接输入法提交的文字。
(function () {
  'use strict';
  const marks = ['Backspace','Enter','Space','Tab','ArrowLeft','ArrowUp','ArrowRight','ArrowDown',
    'Comma','Period','Slash','Semicolon','Quote','BracketLeft','BracketRight','Backslash','Backquote','Minus','Equal',
    'NumpadAdd','NumpadMultiply'];
  const faces = ['', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789', ...marks];
  const aliases={NumpadEnter:'Enter',NumpadSubtract:'Minus',NumpadDecimal:'Period',NumpadDivide:'Slash'};
  function face(name) {
    if (!name) return 0;
    const key=/^Key[A-Z]$/.test(name)||/^(Digit|Numpad)[0-9]$/.test(name) ? name.slice(-1) : aliases[name]||name;
    return Math.max(0,faces.indexOf(key));
  }
  const modified=e=>e.altKey||e.ctrlKey||e.metaKey;
  const api={
    // 拒绝组合快捷键、合成输入、不可见焦点和表单。Shift 不改变实体键面。
    local(e){
      if (!e.isTrusted||e.isComposing||modified(e)||!document.hasFocus()) return '';
      return faces[face(e.code)] || '';
    },
    // 系统仅在玩家本次明确开启后从现有原生按键事件取得一个可绘制的图案编号。
    // 不缓存事件、不查前台应用、不收集字符串。关闭时不解析任何键位。
    artwork(keys) {
      const art=new Map();
      for (const [k,v] of Object.entries(keys||{})) {
        const id=face(k);
        if (id && Number.isInteger(v)) art.set(v,id);
      }
      return (event,enabled)=>enabled && event && !modified(event) ? art.get(event.keycode)||0 : 0;
    },
    read(id){return Number.isInteger(id) && id>0 && id<faces.length ? faces[id] : '';}
  };
  if (typeof module==='object'&&module.exports)module.exports=api;
  else window.PP.keycap=api;
})();
