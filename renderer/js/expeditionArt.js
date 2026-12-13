// 明信片的地方印记。每件都可以在远行图鉴、选路线和读信时复用。
(function(){
  'use strict';
  const P=window.PP;
  const ink='#284951',brass='#f3ba51',sun='#f9de7a',copper='#c67c49',ivory='#fffbdf';
  const leaf='#6fb862',pine='#387e60',water='#64b9c7',fog='#b2e0da',snow='#edf7ef';
  const rose='#ee827b',berry='#b7616d',iris='#9a98d9',cream='#f3d198',slate='#809d9f';
  const p=(d,c='none',s=ink)=>`<path d="${d}" fill="${c}" stroke="${s}"/>`;
  const line=(d,c=ink)=>p(d,'none',c);
  const tint=(d,c)=>p(d,c,'none');
  const ell=(x,y,rx,ry,c,s=ink)=>`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}" stroke="${s}"/>`;
  const dot=(x,y,r,c=ink)=>ell(x,y,r,r,c,'none');
  const orb=(x,y,r,c,s=ink)=>ell(x,y,r,r,c,s);
  const box=(x,y,w,h,r,c)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}" stroke="${ink}"/>`;
  const rot=(deg,s,x=22,y=22)=>`<g transform="rotate(${deg} ${x} ${y})">${s}</g>`;
  const fan=(n,shape,x=22,y=22)=>Array.from({length:n},(_,i)=>rot(i*360/n,shape,x,y)).join('');
  const star=(x,y,r,c=ivory)=>tint(`M${x} ${y-r}l${r*.32} ${r*.68} ${r*.68} ${r*.32} -${r*.68} ${r*.32} -${r*.32} ${r*.68} -${r*.32} -${r*.68} -${r*.68} -${r*.32} ${r*.68} -${r*.32}Z`,c);
  const flower=(n,hue,core=brass)=>fan(n,ell(22,14,5.1,8.5,hue))+orb(22,22,5,core)+dot(20.5,20.5,1.5,ivory);
  const pin=(center,color=brass)=>orb(22,22,17,color)+orb(22,22,13,ivory)+center;
  const tag=(art,c=cream)=>rot(-12,p('M10 15L17 7H27L34 15V36H10Z',c)+line('M22 12Q18 5 22 3Q28 3 23 12',copper)+dot(22,12,2)+art);
  const feather=(a,b)=>p('M12 32Q7 23 15 14Q20 9 36 6L34 18L27 20L32 21Q28 30 12 32Z',a)+
    tint('M12 31L34 8L28 16L26 21H30Q26 28 12 31',b)+line('M6 38L30 13M16 27L16 21M19 25L25 25M23 20L22 16');
  const seed=(a,b)=>p('M22 17Q9 17 10 6Q22 7 22 17Q22 7 34 6Q35 17 22 17',a)+line('M22 17V23',b);
  const stone=(base,hi)=>p('M5 27L12 14L26 10L36 18L39 30L27 35H12Z',base)+tint('M7 27L13 15L26 11L21 19Z',hi)+line('M27 11L21 19L27 34M21 19L35 18');
  const jar=(liquid,decor,shape='round')=>{
    const glass=shape==='round'?'M16 9V15C0 25 8 38 22 38S44 25 28 15V9Z':'M16 9V15Q9 18 9 23V34Q9 38 14 38H30Q35 38 35 34V23Q35 18 28 15V9Z';
    const fill=shape==='round'?'M10 24C7 33 17 36 22 36S37 33 34 24Q29 27 22 24T10 24Z':'M11 23Q16 20 22 23T33 23V34Q33 36 29 36H15Q11 36 11 34Z';
    return p(glass,snow)+tint(fill,liquid)+line('M14 21L17 18',water)+box(15,4,14,7,2,copper)+box(13,9,18,4,2,cream)+decor;
  };
  const F={
    pinecone:p('M16 11Q16 7 21 7Q26 7 27 11L31 12L34 20L32 23L34 28L29 32L28 36L21 39L14 36L13 32L8 28L10 23L8 20L11 12Z',copper)+
      line('M22 7L26 3M12 13L16 18L21 13L26 18L31 13M9 21L14 25L18 21L23 25L28 21L33 24M13 29L17 33L22 29L26 33L30 29')+line('M15 11L17 13M20 18L22 20M14 28L15 29',sun),
    acorn:rot(19,p('M11 18Q10 33 22 38Q34 33 33 18Z',brass)+p('M9 19Q10 7 22 7Q34 7 35 19Q22 24 9 19Z',copper)+line('M22 7Q21 4 26 3M14 15L18 12L22 15L26 12L30 15')+line('M15 24L18 30',ivory)),
    owlfeather:feather(cream,copper)+line('M14 17L17 18M22 12L24 13M28 22L30 23',berry),
    clover:fan(4,p('M22 22C3 11 19 3 22 10C25 3 41 11 22 22Z',leaf))+line('M22 22L18 17M22 22L27 16M22 22L17 28M22 22L26 27',pine)+dot(22,22,3,ivory),
    dandelion:line('M22 18Q18 27 21 39',pine)+p('M20 34Q12 36 8 27Q18 26 20 34Z',leaf)+fan(11,line('M22 17V7M19 5L22 8L25 5',slate),22,17)+orb(22,17,4,sun),
    ladybug:rot(18,ell(22,11,7,6,ink)+ell(22,24,13,14,rose)+line('M22 10V38M9 20L5 17M35 20L39 17')+dot(15,19,2.5)+dot(29,19,2.5)+dot(16,29,2.7)+dot(28,29,2.7)+dot(19,9,1,ivory)+dot(25,9,1,ivory)),
    earring:orb(22,24,14,'none',copper)+[-26,0,26].map((a,i)=>rot(a,ell(21,12,4,7,i===1?sun:brass),21,26)).join('')+line('M22 3V28M12 7L17 15M32 7L27 15',copper),
    windmill:line('M22 21V40',copper)+fan(4,p('M22 21L10 6L27 8L30 15Z',water)+tint('M22 21L27 9L29 15Z',ivory),22,21)+orb(22,21,4,brass),
    horseshoe:p('M14 5Q1 16 8 30Q22 46 36 30Q43 16 30 5L24 10Q35 20 29 27Q22 33 15 27Q9 20 20 10Z',slate)+[35,78,125,175,230,280,325].map(a=>rot(a,dot(22,34,1.6),22,21)).join(''),
    sprouttag:tag(p('M21 28Q11 28 13 19Q20 19 21 28Q22 19 31 19Q30 28 21 28Z',leaf)+line('M21 28V32')),
    rainmeter:p('M11 9H33L29 36Q22 39 15 36Z',snow)+tint('M15 22L29 22L27 35Q22 37 17 35Z',water)+line('M13 14H20M14 20H18M15 25H20M16 30H19')+ell(22,9,11,3,fog),
    shellspoon:rot(33,box(19,9,6,18,2,copper)+box(16,4,12,8,3,cream)+p('M12 23Q22 19 32 23Q32 35 22 40Q12 35 12 23Z',slate)+line('M22 24V35',fog)),
    fruitseal:pin(ell(22,23,8,8,rose)+p('M22 16Q22 10 29 11Q28 17 22 16Z',leaf)+dot(19,20,2,ivory)),
    beeswax:flower(6,brass,sun),
    beepin:rot(18,ell(17,14,7,8,fog)+ell(27,14,7,8,fog)+ell(23,25,14,9,brass)+orb(10,24,5,ink)+line('M18 18Q15 25 18 32M25 17Q22 25 25 33')+dot(9,23,1.6,ivory)),
    milkcap:orb(22,22,17,water)+fan(12,line('M22 6V9',fog))+orb(22,22,12,snow)+p('M22 13Q10 29 22 29Q34 29 22 13Z',water),
    woolball:orb(21,21,15,rose)+line('M8 14Q16 23 26 34M7 21Q15 27 19 36M12 9Q23 19 31 31M14 11Q21 10 28 7M19 16Q25 13 33 12M23 21Q31 17 36 18M31 31Q27 41 40 36',berry),
    cowbell:p('M8 31Q13 28 13 16Q22 5 31 16Q31 28 36 31Z',brass)+box(18,5,8,7,4,cream)+orb(22,33,4,copper)+box(7,29,30,5,2,sun)+line('M17 17L16 24',ivory),
    beanbagtag:tag(rot(-26,ell(22,24,7,9,copper)+line('M22 16Q27 22 22 25Q18 29 22 32',cream),22,24),snow),
    dripper:p('M5 9H36L26 27H16Z',ivory)+line('M27 26Q43 23 38 15Q35 12 33 15M16 16L19 24M23 16L23 24')+box(9,26,25,5,2,water)+orb(22,36,3,copper),
    leafpitcher:p('M6 11L30 15L31 35Q22 40 12 35L10 16Z',fog)+line('M31 18Q40 14 39 22T31 31M12 16L29 18')+p('M17 31Q15 22 26 21Q26 32 17 31Z',pine),
    brookstone:ell(22,25,17,11,slate)+line('M9 25Q14 19 22 24T36 23M14 31Q18 28 22 30T30 30',fog)+dot(15,20,2,ivory),
    bobber:rot(23,line('M22 4V40')+ell(22,20,8,12,rose)+p('M14 20H30Q29 32 22 32Q15 32 14 20Z',ivory)+line('M19 13L18 17',snow)),
    fallsong:box(7,16,30,21,3,copper)+p('M7 16L10 7H34L37 16Z',cream)+line('M10 28H34M37 25H41V20')+p('M17 8H25L27 33H15Z',water)+line('M20 11V29M23 17V26',snow),
    ferryticket:rot(-17,p('M4 12H40V18Q32 22 40 26V32H4V26Q12 22 4 18Z',cream)+line('M28 14V18M28 21V23M28 26V30M32 16H36M32 20H36')+p('M13 24H25L22 28H16Z',water)+p('M19 15V22H13Z',rose)),
    harborpin:pin(orb(22,15,3,water)+line('M22 18V31M14 25Q22 36 30 25M15 20H29')),
    seaglass:p('M4 11Q18 13 22 22Q27 14 40 15Q29 20 24 32L21 36Q17 23 4 11Z',water)+line('M18 22L23 28L32 19',fog),
    pebble:ell(22,24,17,12,slate)+ell(18,19,8,3,fog,'none')+line('M14 31Q25 36 35 26','#4c7478'),
    lotus:ell(22,31,19,6,leaf)+[-54,-26,0,26,54].map(a=>rot(a,p('M22 31Q12 22 22 7Q32 22 22 31Z',a===0?rose:'#f7afb2'),22,31)).join('')+orb(22,29,4,sun),
    goldfish:ell(19,23,12,10,brass)+p('M29 23L39 14V32Z',rose)+p('M16 14L23 6L26 15Z',rose)+dot(14,21,2)+line('M21 17Q26 22 21 28',copper),
    edelweiss:flower(8,snow,sun),
    crystal:p('M10 15L21 4L34 13L30 32L22 39L12 30Z',iris)+tint('M12 15L21 6L24 15L20 35Z',fog)+line('M11 15L21 19L34 13M21 19L22 37')+star(17,13,5),
    stone:stone(slate,fog),
    glowshroom:p('M17 21L28 21L31 37Q22 40 13 37Z',snow)+p('M5 23Q6 6 22 6Q38 6 39 23Q22 29 5 23Z',iris)+dot(16,14,4,fog)+dot(28,17,3,snow)+star(21,20,4),
    batbadge:pin(p('M10 19L18 21L19 14L23 18L26 14L27 21L34 18L30 25L26 25L22 30L17 25L14 26Z',ink)+dot(20,21,1,sun),iris),
    amber:stone(brass,sun)+line('M16 26L20 29L28 23',copper)+star(24,17,6),
    icicle:p('M10 7L34 10L22 39Z',fog)+line('M17 12L22 28',snow)+star(26,15,5),
    snowglobe:orb(22,19,15,fog)+p('M10 26L18 15L24 23L29 18L34 27Q22 35 10 26Z',snow)+box(10,31,24,8,2,copper)+star(23,11,5),
    mitten:rot(-21,p('M12 31V14Q12 5 22 5Q31 5 31 14V21Q36 15 39 21Q39 29 29 33Z',rose)+fan(6,line('M21 15V25',snow),21,20)+box(10,30,21,7,3,ivory)),
    krill:p('M5 16Q28 3 36 16Q46 33 22 32L15 38L15 26L23 28Q30 21 15 20Z',rose)+dot(13,15,2)+line('M21 12L21 20M28 12L26 21M34 17L29 24M31 31L28 26'),
    penguinfeather:ell(22,22,11,17,ink)+ell(23,26,8,11,snow)+dot(26,12,2,snow)+p('M30 13L38 16L30 17Z',brass)+line('M11 18L6 28M14 39H21M25 39H31'),
    aurora:jar(pine,line('M12 29Q17 22 23 29T32 25',fog)+star(22,24,6),'wide'),
    sandrose:flower(7,cream,copper),
    date:rot(29,ell(23,24,10,15,copper)+line('M20 13Q15 22 21 34',cream)+line('M22 9L20 4')),
    scarab:ell(22,13,6,7,copper)+ell(22,25,12,13,brass)+line('M22 12V37M11 21L6 18M12 30L8 35M32 21L38 17M32 30L36 35')+line('M16 17L14 24',ivory),
    baobab:tag(ell(22,24,6,8,brass)+line('M22 16L24 13M21 17L19 29',pine)),
    zebra:p('M7 9H29L35 17L31 35L21 32L24 21L7 22Z',snow)+line('M12 10L15 21M17 10L21 20M23 10L28 19M24 24L33 26M23 29L32 31M23 34L22 38M29 35L28 39'),
    lionmane:fan(10,ell(22,12,6,8,copper))+orb(22,22,10,sun)+orb(22,22,7,ivory),
    mango:rot(22,p('M23 10Q39 12 33 28Q26 43 9 35Q5 32 12 27Q13 13 23 10Z',brass)+p('M22 11Q9 13 11 5Q22 4 22 11Z',leaf)+line('M27 16Q31 23 26 27',ivory)),
    parrot:feather(rose,water)+line('M26 13L32 10',sun),
    orchid:flower(5,iris,rose),
    shell:p('M17 36L6 21Q2 13 11 12Q13 5 20 8Q25 4 31 10Q41 9 38 19L27 36Z',cream)+line('M12 14L20 32M21 10L22 32M30 12L24 32')+box(15,33,14,5,2,rose),
    starfish:p('M22 5L27 16L40 17L30 25L33 38L22 30L11 38L14 25L4 17L17 16Z',rose)+fan(5,dot(22,16,1.8,cream)),
    bottle:rot(21,jar(water,rot(-28,box(19,19,7,14,2,cream)),'wide')),
    coral:line('M21 37Q28 27 17 14M17 14L17 7M21 26Q9 25 7 15M24 26Q36 18 32 8M26 31Q34 32 38 24',berry).replace('<path ','<path stroke-width="5" ')+line('M21 37Q28 27 17 14M21 26Q9 25 7 15M24 26Q36 18 32 8M26 31Q34 32 38 24',rose),
    pearl:orb(22,22,15,fog)+orb(21,20,12,snow,'none')+dot(16,15,4,'#fff')+star(30,11,8),
    seaweed:[-30,0,30].map(a=>rot(a,p('M22 36Q12 24 21 17Q24 14 20 8Q31 11 26 22Q21 28 22 36Z',a?leaf:pine),22,36)).join(''),
    potion:jar(iris,star(26,28,6)+dot(17,29,2,ivory)),
    wand:rot(40,box(20,13,4,27,2,copper)+p('M22 2L25 9L33 9L27 15L29 21L22 17L15 21L17 15L11 9L19 9Z',sun)+star(22,11,5)),
    scroll:rot(-16,box(11,7,22,29,2,cream)+box(8,5,28,6,3,ivory)+box(8,32,28,6,3,ivory)+line('M16 16H28M16 20H26M16 24H20',copper)+orb(28,27,5,rose)),
    rootcharm:rot(-24,p('M16 7H29L25 18L35 29L25 24L24 38L18 26L10 32L16 20Z',copper)+line('M14 13H29M15 16H28',brass)),
    lightorb:orb(22,22,15,sun)+orb(22,22,11,cream,'none')+star(22,22,13)+star(10,10,5),
    moss:p('M5 28Q2 17 10 17Q11 5 22 12Q31 5 34 18Q43 19 38 30Q21 39 5 28Z',pine)+dot(14,19,4,leaf)+dot(25,17,5,leaf)+dot(30,25,4,leaf)+line('M12 27L15 25M21 19L23 15M26 30L30 28',sun)
  };
  const svg=id=>`<svg viewBox="0 0 44 44" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ell(22,38,14,2,'#294c5919','none')}${F[id]||''}</svg>`;
  P.expeditionArt={svg,ids:Object.keys(F)};
})();
