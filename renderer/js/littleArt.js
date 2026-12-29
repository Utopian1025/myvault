// 同一副旅袋里的小物。用器皿、木叶与细绳的实色面做动作提示，在 20px 下仍有明暗面。
(function(){
  'use strict';
  const P=window.PP;
  const shapes={
    feed:`<path fill="#fff4d7" d="M5 16C8 14 6 10 11 10Q12 6 16 7T21 10Q26 9 28 16Z"/>
      <path fill="#d5975d" d="M8 15q4-6 8-1 2-4 7-2l3 4Z"/>
      <path fill="#bad1ce" d="M5 15Q16 18 29 15Q26 24 22 25l-.2 2q-5 1-11 0l-.3-2Q6 22 5 15Z"/>
      <path fill="#6b9197" stroke="none" d="M7 19Q16 22 26 19L23 23Q16 25 10 23Z"/>
      <path d="M11 25q5 1 11 0M5 14Q1 15 4 17Q15 20 28 17Q32 15 28 14" fill="none"/>
      <path fill="#fef9ea" stroke="none" d="M13 20q1-2 3 0 3-2 3 0t-3 3q-4-1-3-3Z"/>
      <path fill="#779369" d="M17 12Q11 7 9 3q7-1 8 9ZM17 11q0-7 7-8 0 6-7 8Z"/>`,
    water:`<path fill="#d6e6e8" d="M16 2C13 9 6 14 6 20a10 10 0 1 0 20 0C26 14 18 7 16 2Z"/>
      <path fill="#78adbc" stroke="none" d="M8 18q5-5 10-1 4 2 6-1 4 8-5 12T8 18Z"/>
      <path fill="#518295" stroke="none" d="M9 22Q18 28 25 20Q23 28 16 28Q10 27 9 22Z"/>
      <path d="M8 17q4-4 10-1 4 2 6-1" fill="none" stroke="#548398"/>
      <path d="M11 14Q13 11 14 10M10 18v2" stroke="#fffef4" stroke-width="2.2" fill="none"/>
      <path d="M18 22q2-1 2-4 0 4 3 4-3 0-3 3 0-3-2-3Z" fill="#fffbdb" stroke="none"/>`,
    ball:`<path d="M17 23q0 6 6 5 4-1 2-3-1-1-2 1t7 2" fill="none" stroke="#9e5e48"/>
      <circle cx="14" cy="15" r="11" fill="#df9272"/>
      <path fill="#b76351" stroke="none" d="M4 14Q9 24 18 19Q22 17 24 9Q29 21 18 25Q5 28 4 14Z"/>
      <path fill="none" d="M4 12Q10 18 23 9M4 15Q15 21 25 11M6 8Q10 4 18 12M4 11Q10 8 14 13M10 5q6 0 11 6M8 24Q7 20 10 17M11 25Q11 18 17 17M14 26Q14 21 23 16M19 25q-1-3 5-5" stroke="#844b45" stroke-width="1.1"/>
      <path fill="none" d="M7 12q3 2 7 0M16 18l-2 2" stroke="#ffe4bd" stroke-width="1.7"/>`,
    rest:`<path fill="#9bb7c7" d="M19 3c-14-2-22 16-9 24q12 6 19-7Q11 23 19 3Z"/>
      <path fill="#f1c79e" d="M24 3q0 8 5 8-5 0-5 6-1-6-6-6 6-1 6-8Z"/>
      <path d="M9 19q2 4 5 4" fill="none" stroke="#fff"/>`,
    remind:`<path d="M13 7q-1-6 3-6t3 6M12 24q1 7 4 6 3 0 4-6" fill="#f7b489"/>
      <path d="M4 22c7-4 1-14 10-16q9-1 10 9 0 4 4 6C25 25 8 27 4 22Z" fill="#e8986e"/>
      <path d="M15 7C4 7 13 16 5 22q6 2 9 1Q12 14 15 7Z" fill="#ffdca6" stroke="none"/>
      <path d="M8 20q8 2 17-1M27 5l2-2M5 8 3 6" fill="none"/>`,
    info:`<path fill="#ece8db" d="m3 9 24-3 2 17-24 3Z"/><path d="m3 9 14 8L27 6M5 26l8-11m16 8L20 15" fill="none"/>
      <circle cx="17" cy="16" r="3.6" fill="#c46555"/>`,
    gift:`<path fill="#cddcdb" d="m5 13 22-2-1 15L7 28Z"/><path d="M3 9l26-2v6L4 15Z" fill="#e9ebdd"/>
      <path d="M14 10q-11-1-7-6 3-4 9 5 5-10 9-6t-7 6v17l-4 1Z" fill="#cf7964"/>`,
    egg:`<path d="M25 19Q25 30 15 29T6 19C7 2 21-7 25 19Z" fill="#fdf0cf"/>
      <path d="M20 14Q6 17 17 23Q23 19 20 14ZM14 9Q11 8 10 13Q15 15 14 9Z" stroke="none" fill="#c88157"/>`,
    arrival:`<path d="m14 26 .6-22 4-1 .5 24" fill="#b9815b"/><path d="m3 8 20-2 6 4-5 5L4 16Z" fill="#98bbb2"/><path d="m5 21 4-4h18v6l-18 1Z" fill="#efd3ac"/>`
  };
  P.littleArt=(name,size=30)=>'<svg xmlns="http://www.w3.org/2000/svg" width="'+size+'" height="'+size+'" viewBox="0 0 32 32" stroke="#3d4852" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.45" aria-hidden="true" focusable="false">'+(shapes[name]||shapes.info)+'</svg>';
})();
