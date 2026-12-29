// 伙伴档案里的横幅速写。沿地平线退墨，近景用短排线；图形不接管指针或宣读顺序。
(()=>{
  const P=window.PP;
  const path=(d,tone='',fill='none',w=1.4)=>'<path d="'+d+'" stroke-width="'+w+'" fill="'+fill+'"'+(tone?' stroke="'+tone+'"':'')+'/>';
  const iron='#694535',lichen='#50695a',sea='#445873',rust='#974a39';
  const sketch=(content,box='0 0 176 80')=>'<svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="'+box+'" fill="none" stroke="'+iron+'" stroke-linecap="round" stroke-linejoin="round">'+content+'</svg>';
  const at=(part,x,y,k=1)=>'<g transform="translate('+x+' '+y+') scale('+k+')">'+part+'</g>';
  const house=path('M0 19 17 4l10 15 29-3L46 2 17 4M4 16v15l21 2 27-4V16M24 15v18M38 3V-5l5-.2v7M10 31V20l6 1v10m15-9 6-1v5h-6zm11-1 5-.5-.1 4-5 .8z')+
    path('M20 5l7 11 25-2-7-10Z','none','#90503c4d')+
    path('m20 4 9 14m-6-14 8 13m-3-10 7 9m-4-12 8 12m-3-11 7 10m-3-11 7 10m-32 1 2-4 2 4m6 6 2-2m-2 6 3-3m-3 9 4-5m12 4 7-2',rust,'none',.85);
  const tree=path('M1 0C2-11-2-29 1-42m0 18-6-7m6 15 6-7M1-48c-1 6-6 13-9 14l4 2-6 7 4-1-7 9q6 1 7-1l-5 6q6 .5 12-2c5 2 10 1 12 .1l-7-8 5 1-6-9h3l-5-7Z',lichen,'#54725b36')+
    path('M-10-16l9-5m-6 1 4-3m0-6-4 3m6-9-3 4m9 11-4 3m8 .5-5 2',lichen,'none',1);
  const tern=path('M0 1q7-.5 10 5Q11 2 20 0m3 6q3-1 6 2l5-4',iron,'none',1.32);
  const peaks=path('m3 54 22-8 5 .6L59 23l5 3 5-1 10 7 14-8 8 3 11-9 5-2 20 19 4-3 28 16M35 48 59 23l-3 15 12-6m-13 9 6-4 3 2 9-5m18 4 23-21 1 15 3-4 6 7m-74 1 7-8m-13 13 8-7m33 8 12-11m7-2 6-4m-3 5 4-2m18 8 15 4',sea,'none',1.05);
  const bank=path('M5 68q17-1 26-5l12 1 12-3 17 2 38-4 13 2 26-2 22 6M43 68l17 1m-11 3 19-.5m-1-4 27-2m9 3q21-4 35-3m-6 3 16-2.5m-28 7 16-3m-109 .3 7-1.2',iron,'none',1.22);
  const swell=path('M9 55q25-1 37 0m8-1 48-.4m35 1h27m-71 3h32M21 58l12 1m4 2h31m11 2h21m-41 2h21m-8 4 26-.3m12-2 38-2m-28 7 12-.4m11-3 24 .7M9 68q22-1 40 .3m-14 4 18 .1',sea,'none',1.18);
  const skiff=path('M4 35q18 2 38-1l-6 6-27 1Zm22 0L24-1Q14 17 7 31l17-3m5-17 10 16-9 1',iron,'#efd6ab95')+
    path('m7 37 30-.4m-19 2h15M14 29l7-3m-4 0 4-3m12 4 2-2m-23 20 29-1m-24 4 12-1',sea,'none',1.12);
  const sprig=path('M0 3Q-2-21 3-31M1-7Q-8-6-12-20-2-19 1-7Zm1-5q1-14 9-14Q10-15 2-12ZM1-24q-4-6 0-13 5 4 1 12Zm-3 15-6-7m11 1 5-7',lichen,'#636f482d',1.5);
  const windmill=path('M-8 0-5-27l6-6 6 6 4 27Zm11-25v24m-11-14 4-2m-4 9 4-2m-4 6 4-2M0-25 15-44l3 3L1-24l18 12-2 4L0-25l-15 18-3-4L1-25l-21-12 4-4z',iron,'#b5795629');
  const lamp=path('M0 0 4-28 2-30h13l-1 2L20 0M4-29v-8l4-5 6 4v9m-12-7h14m-8 1v5m-3 4h8m-10 9 11-.2m-12 7 14-1M7-1v-6h3v6M8-42v-6l7 2-6 1',rust,'#bd6b3b2b');
  function habitat(id){
    const coast=['lake','sea','beach'].includes(id),cold=['snow','mountain','antarctic'].includes(id);
    let marks=at(tern,36,18,.85);
    if(coast)marks+=at(skiff,38,18,.93)+swell+at(lamp,126,52,.9)+path('M103 57l12-5 5 1 7-4 6-1 12 2 7 4 9 2-9 2m-30-5-5 3m21 0 9-3m-71 9 8-1m-30 11 9-.5');
    else if(cold||id==='cave')marks+=peaks+at(tree,38,65,.68)+at(tree,51,65,.93)+at(tree,143,62,.72)+at(house,77,42,.6)+bank;
    else if(id==='farm'||id==='meadow')marks+=at(windmill,95,63,1.14)+at(house,36,42,.67)+bank+
      path('M4 53q16-10 33-4m30 2 17-3m25 0 36-5 14 6m-42 18 3-17m10 2-1 12m12-10-1 11m-25-6 36 2m-35-6 38 1',iron);
    else if(id==='desert'||id==='savanna')marks+=path('M4 56Q38 50 61 38l10-4 18 6q32 9 68 12M11 65q17-5 30-20m11 6 32-14m3 30q14-8 66-13m-6 8 18-1m-96 6 8-3-3-3m6 2 11-5M126 58q-2-23-15-37m13 35q-3-23-15-34m3-2q-19-7-21 13 8-12 21-13-13-12-23 0m23 1q16-15 30-.4-15-7-27 1 20-4 22 11-8-11-22-11-15-1-11 18 0-10 10-19m-3-2q-6-19-13-13m17 14q1-18 16-15',lichen)+at(sprig,36,68,.64);
    else marks+=at(tree,33,61,.7)+at(tree,41,62,1.09)+at(tree,55,64,.83)+at(tree,122,60,.85)+at(tree,135,60,1.2)+at(tree,149,62,.77)+at(house,63,37,.8)+bank;
    return sketch(marks+at(sprig,156,68,.54));
  }
  P.companionInk={habitat};
})();
