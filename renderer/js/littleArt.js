// 同一副旅袋里的小物。用器皿、木叶与细绳的实色面做动作提示，在 20px 下仍有明暗面。
(function(){
  'use strict';
  const P=window.PP;
  const shapes={
    // 旅行夹页的实物记号。系带地图、磨旧的手帐、皮包和横放的望远镜。
    atlas:`<path d="m3.5 8 8-3 9 3 8-3v19l-8 3-9-3-8 3z" fill="#fae8c7"/>
      <path d="m11.5 5 .2 19m8.6 2.8L20.5 8" stroke="#af8656" stroke-width=".9"/>
      <path d="m4 17 4-4 3 3 5-6 6 5 6-5v6l-8 5-8-2-8 5" fill="#84af9c" stroke="none"/>
      <path d="M6 21Q9 16 13 18t10-3" fill="none" stroke="#a54235" stroke-dasharray="1.8 2.6"/>
      <path d="M24 16C13 7 22 2 26 6q4 3-2 10Z" fill="#cf6650"/><circle cx="23.5" cy="9" r="1.6" fill="#fff8e8" stroke="none"/>`,
    logbook:`<path d="M6 6l18-3q2 0 2 3l2 19-19 4q-3-1-3-5L4 9q0-2 2-3" fill="#71959a"/>
      <path d="M6 24q0-2 3-3l18-3 1 6-18 4q-4 0-4-4" fill="#fff1d3"/><path d="M9 6l1.7 14M7 18l19-3" fill="none"/>
      <path d="M21 6q4 5-4 8-4-5 4-8Z" stroke="none" fill="#fbf0c8"/><path d="m17 22 5-1 1 8-3-2-2 3z" fill="#c75846"/>`,
    knapsack:`<path d="M12 7q4-10 9 0" stroke-width="2.5" fill="none"/><path d="M6 16H3q-2 5 0 10h25q3-2 1-10h-3" fill="#936448"/>
      <path d="M6 13q0-6 8-6c9-1 13 2 13 12l-1 7Q17 30 6 27Q4 20 6 13" fill="#d79663"/>
      <path d="M10 20q5-2 12-1v6H10ZM5 13Q3 5 12 6l11 .3q4 1 4 7L15 17Z" fill="#efc390"/>
      <path d="M14 13h4v5h-4z" fill="#9fb7ad"/><path d="M7 5 22 4q6-.5 4 5L8 10Z" fill="#8caeab"/><ellipse cx="7" cy="7.5" rx="2.5" ry="3" fill="#bad0bf"/>`,
    glass:`<path d="M4 19 19 11l4 8-16 5Z" fill="#b87a51"/><path d="m12 13 8-5 6 12-10 2z" fill="#daaf70"/>
      <path d="m18 8 6-4 6 14-6 3zM3 17l4 8-3 1-3-7z" fill="#6d9190"/>
      <ellipse cx="26" cy="11" rx="3.6" ry="7.7" transform="rotate(-23 26 11)" fill="#a3cfce"/><path d="m24 7 1 3" stroke="#fffaf4" stroke-width="2"/>`,
    inn:`<path d="M4 14Q3 9 13 6q9-3 13 6l1 13-23 2z" fill="#e7d4ae"/>
      <path d="M2 16 14 3l17 10-7 2-10-8-8 9z" fill="#bd6956"/><path d="M8 26v-8q4-6 7-1v8M20 16h4v5h-5Z" fill="#719099"/><path d="M25 27q-6 1-6-5l4 1q5-8 7-5Z" fill="#91ab84"/>`,
    panorama:`<path d="M3 7h25v18H3z" fill="#d0e1db"/><path d="m4 20 7-8 5 7 7-6 5 8v4H4Z" fill="#81a69d"/>
      <path d="M3 12V6h6M22 6h7v6m0 8v6h-7M3 20v6h6" stroke-width="2.5" fill="none"/>
      <circle cx="18" cy="11" r="2.6" fill="#e19a58" stroke="none"/>`,
    // 窗外的崖居、球里的小山和折回桌面的纸燕是一组视图标记。
    expand:`<path d="M4 25V12Q13 2 23 10L27 16V26L5 27Z" fill="#f4d9ad"/>
      <path d="M3 15Q10 8 13 4L19 6 23 10 26 9 29 16 23 14 14 9 8 14Z" fill="#cc7255"/>
      <path d="M9 26v-5q0-8 6-7 4 2 3 10v2" fill="#639194"/><path d="m21 16 3 1v5h-3Z" fill="#d6a450"/>
      <path d="M2 28q9 2 16-2l10 1" fill="none"/><path d="M5 24Q0 23 2 18q5 2 3 6m21 1q0-4 5-5-1 5-5 5" fill="#83a079" stroke-width="1"/>`,
    planet:`<path d="M10 24C-1 17 5 4 14 3 28 1 32 17 22 24Z" fill="#afe0e2"/>
      <path d="M5 17 10 13 13 16 20 9 27 17Q25 24 16 24T5 17Z" fill="#849fad" stroke="none"/>
      <path d="M6 18Q16 13 20 17L26 17Q25 23 16 23T6 18" fill="#86a574" stroke="none"/>
      <path d="M8 13Q9 7 15 6M22 8l2 3" fill="none" stroke="#fffefa" stroke-width="2.5"/>
      <path d="M10 23Q17 25 22 23l3 4-1 2H7l1-3Z" fill="#bb805b"/>`,
    fold:`<path d="M2 15 29 5 23 25 15 19 10 26 9 18Z" fill="#f1dbb2"/>
      <path d="m10 26 2-9L29 5 15 19Z" fill="#629398"/><path d="M21 26q-4 4-14 3" fill="none" stroke-dasharray="2 3"/>`,
    care:`<path d="M4 21Q10 13 18 18L26 15Q31 15 25 21L19 26 9 27 6 29 2 25Z" fill="#f2cd9d"/>
      <path d="M7 18Q12 14 19 18 20 21 13 21" fill="none"/>
      <path d="M16 15C1 8 14-2 17 6 25-1 29 8 16 15Z" fill="#d87967"/>
      <path d="M11 8q0-2 2-2" stroke="#ffecce" fill="none"/>`,
    family:`<path d="M4 10 4 4 11 8Q13 7 16 9L21 6 20 13Q23 23 12 23 1 23 4 10Z" fill="#da9864"/>
      <path d="M16 18 17 12 21 16H25L29 14V21Q31 28 22 28 12 28 16 18Z" fill="#b7cbd0"/>
      <path d="M8 14v1m7-1v1m4 6v1m7-1v1M10 17q2 2 3 0" stroke-width="1.9" fill="none"/>`,
    quiet:`<path d="M21 26C5 34-3 9 13 4Q9 21 27 18L25 23Z" fill="#ecb968"/>
      <path d="m21 3 1.6 4L27 9l-4.2 1.4L21 15l-2-4.4L15 9l4-1.8Z" fill="#749da5"/>
      `,
    settings:`<path d="M5 8H26M4 16H28M6 24H26" stroke-width="2.2" fill="none"/>
      <path d="M14 8C14 14 6 13 7 8 7 3 14 3 14 8Z" fill="#cf865e"/>
      <path d="M25 16C25 21 17 22 17 16S25 11 25 16Z" fill="#7ba6aa"/>
      <path d="M17 24C17 29 9 29 10 24 10 19 17 18 17 24Z" fill="#ecc378"/>`,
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
    // 木埙的吹口、陶腹与音孔，天气签在同一个墨色里留出冷暖。
    sound:`<path d="m5 12 1-4 5 1Q16 3 24 8C32 16 25 26 16 27Q6 27 8 16Z" fill="#cb8462"/>
      <path d="M9 18q3 10 14 5c-4 5-15 4-14-5" fill="#9b5e48" stroke="none"/>
      <path d="m9 11-1 3m4-4q3-3 8-2M22 5l2-2m2 4 3-1" fill="none"/>
      <path d="M12 20q4 4 11 0m-9 1 2-2 2 3" fill="none" stroke="#ffeaca"/>
      <g fill="#3d4852" stroke="none"><circle cx="14.8" cy="14.8" r="1.8"/><circle cx="20" cy="12" r="1.55"/><circle cx="23" cy="16" r="1.45"/></g>`,
    weather:`<path d="M5 13c0-7 10-10 13-3s-5 10-9 8q-4-1-4-5Z" fill="#eabb70"/>
      <path d="m4 6 1 1M1 12h1m8-9v1m7 1 1-2m3 6h2" fill="none"/>
      <path d="M9 23q-7 0-6-5 .7-4 7-3c3-9 14-6 14 1 8-1 7 7 1 7Z" fill="#e9efea"/>
      <path d="M6 20q2 2 6 1m3 0 10-1m-10 5-2 3m7-3-1 2" fill="none" stroke="#7195a7"/>`,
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
    herb:`<path d="M6 29Q10 14 25 6M10 20Q5 16 5 10M16 14Q22 13 27 16" stroke="#526654" fill="none" stroke-width="2"/>
      <path d="M10 19Q2 19 4 7Q12 10 10 19Z" fill="#82a392"/>
      <path d="M15 15Q24 9 30 18Q21 22 15 15Z" fill="#a3b778"/><path d="M17 13Q16 4 28 3Q27 14 17 13Z" fill="#80ac98"/>
      <path d="M7 22Q14 16 19 24Q11 28 7 22Z" fill="#749a77"/><circle cx="13.5" cy="9.5" r="2.7" fill="#d88152"/>`,
    incense:`<ellipse cx="16.4" cy="28" rx="11" ry="1.35" fill="#546d78" opacity=".22" stroke="none"/>
      <path d="M8.8 22Q8.8 31 11.9 26L13 24M23.1 22q-.1 9-3.1 4l-1-1.9" fill="#728686" stroke-width="1.05"/>
      <path d="M7 16c-8-9-6 5 .6 4.1m17.6-4c7-9 6 5-.9 4" fill="none" stroke="#605349" stroke-width="1.7"/>
      <path d="M7 13.7Q-1 26 16 26Q33 25 25 13.5Z" fill="#84afa3" stroke-width="1.23"/>
      <path d="M6 16q12 4 19.5 0c5 12-16 11-18.1 6.4q8 2.4 13.3-.6L7.4 20Z" fill="#456977" stroke="none"/>
      <path d="M10 22.9q6 2 11 .1M8.8 18l2.3.5" stroke="#e0e8c8" fill="none" stroke-width="1.13"/>
      <path d="M5 13Q5 9 16 9.5T27 13Q27 17 16 16T5 13Z" fill="#e9c695" stroke-width="1.28"/>
      <path d="M7.5 13q6-3.3 17 0Q16.4 15.7 7.5 13Z" stroke="none" fill="#867362"/>
      <path d="M12.1 13 10 4m6 9.1V1.7m4.4 11.4L22.6 3" fill="none" stroke="#7c4939" stroke-width="1.41"/>
      <path d="M9.8 3.3l.1.8M16 1.5v1m6.7.4-.28 1.02" stroke="#da6748" stroke-width="1.8"/>`,
    vow:`<ellipse cx="15.5" cy="29" rx="10" ry="1.4" fill="#546d78" opacity=".19" stroke="none"/>
      <path d="m5.2 12 9.3-5.6 10.4 3.7 1.8 16.5-19 2.1Z" fill="#b58663" stroke-width="1.18"/>
      <path d="m5 11.6 9.5-5.5 9.6 3.7 1.6 15.5L6.6 27Z" fill="#e9c491" stroke-width="1.16"/>
      <path d="m9.3 15 11-1.45m-9.5 9.8L23 22m-14.9 3 5.25-.57" fill="none" stroke="#b68760" stroke-width=".8"/>
      <path d="M9 23q8-2 12-11-1 6-4 7.4 4 1.1 7-1.6-1.8 6-7.9 3.2-1 2-7.1 2Z" fill="#58887a" stroke="none"/>
      <path d="M14 20q-4-.2-5-4.8 4.3-.3 5 4.8Z" fill="#58887a" stroke-width=".64"/>
      <circle cx="14.8" cy="10" r="1.45" fill="#79533d" stroke-width=".7"/>
      <path d="M14.8 10C27-3 4 1 14.8 10Q22 7 20 2" fill="none" stroke="#ab463d" stroke-width="1.8"/>
      <path d="M16 9q4-3 9-3" stroke="#cf7251" stroke-width="1.15"/>`,
    arrival:`<path d="m14 26 .6-22 4-1 .5 24" fill="#b9815b"/><path d="m3 8 20-2 6 4-5 5L4 16Z" fill="#98bbb2"/><path d="m5 21 4-4h18v6l-18 1Z" fill="#efd3ac"/>`
  };
  // 路径之间的缩进不能混进宿主的文本（提醒相等判断、无障碍读出和按钮名）。
  for(const key of Object.keys(shapes))shapes[key]=shapes[key].replace(/>\s+</g,'><').trim();
  P.littleArt=(name,size=30)=>'<svg xmlns="http://www.w3.org/2000/svg" width="'+size+'" height="'+size+'" viewBox="0 0 32 32" stroke="#3d4852" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.45" aria-hidden="true" focusable="false">'+(shapes[name]||shapes.info)+'</svg>';
})();
