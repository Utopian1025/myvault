// 收藏柜的袖珍写生。形与桌面像素共用识别点，大图补上叶脉、羽枝、石纹和穿线。
(function(){
  'use strict';
  const P=window.PP;
  const walnut='#543c36',umber='#805137',bone='#ffedc5',pine='#394a39',indigo='#344563';
  const path=(d,fill='none',ink='none',width=1.1,alpha=1)=>
    '<path d="'+d+'" fill="'+fill+'" stroke="'+ink+'" stroke-width="'+width+'" opacity="'+alpha+'"/>';
  const stroke=(d,col=walnut,w=1.1,a=1)=>path(d,'none',col,w,a);
  const shape=(d,col,ink=walnut,w=1.55)=>path(d,col,ink,w);
  const dot=(x,y,r,c=walnut)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>';
  const turn=(a,x,y,f)=>'<g transform="rotate('+a+' '+x+' '+y+')">'+f+'</g>';
  const pool=(x,y,w,h,col)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+w+'" ry="'+h+'" fill="'+col+'"/>';
  const reed=(x,y,s,c)=>'<g transform="translate('+x+' '+y+') scale('+s+')">'+
    path('M0-5 Q.4-.5 4 0 Q.4.3 0 5 Q-.5.5-4 0 Q-.6-.5 0-5',c)+'</g>';
  const many=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
  function leaf(){
    // 榉叶的边缘已经褪成麦色，靠近叶柄的两道虫咬打断轮廓。
    return shape('M29 58Q24 47 30 38L29 34L35 33Q33 26 42 24L43 21L47 22Q56 16 62 17L63 14L67 15Q82 13 91 8L87 18L88 22L84 22Q79 26 85 30Q81 41 77 44L79 47L74 47Q73 54 65 56L64 60L60 59L51 64L47 61L44 64L38 61Q32 65 29 58Z','#afaa4f',pine)+
      path('M29 59Q46 36 86 15L80 23L81 29Q70 60 45 61L38 59L36 61Z','#6b803e')+
      path('M31 55Q31 36 41 29L41 32L53 23L57 25L69 21Q48 31 31 55','#d7c46c')+
      path('M77 29Q65 45 44 56L49 58Q66 55 77 29','#54683c')+
      stroke('M18 76Q31 49 62 31L86 14M31 57Q32 39 39 31M43 44Q48 28 54 23M56 35L65 19M70 26L76 17M33 54Q41 55 54 52M46 42Q56 45 69 41M59 33Q67 34 77 31M71 25L80 24',pine,1.8)+
      stroke('M19 76C34 44 66 32 85 15M36 49L39 38M45 45Q59 46 65 44M56 36L62 24M61 33L73 32',bone,.99)+
      stroke('M31 44l5-7M37 39l6-5M50 33l8-6M38 60l8-3M47 60l6-3M69 47l5-6M63 51l9-7',pine,.8)+
      dot(37,48,1.5,umber)+dot(54,26,1.15,pine)+dot(66,39,.97,bone)+dot(72,38,1.65,pine)+dot(54,47,1,walnut);
  }
  function pebble(){
    return shape('M17 53C15 37 34 20 58 18Q79 15 91 35Q100 50 87 63Q72 75 42 71Q19 68 17 53Z','#879492',indigo,1.8)+
      path('M18 49Q21 66 52 64Q89 60 89 31Q102 54 84 64Q64 76 32 68Q20 64 18 49','#536271')+
      path('M22 43Q43 11 76 23Q78 42 50 52L40 51L31 54Q21 53 22 43','#a7b3a5')+
      path('M22 41Q35 21 59 20Q46 23 37 34Q32 37 28 44Z','#c6cfb5')+
      path('M23 33Q38 57 66 45Q84 36 91 37L93 41Q81 40 68 48Q35 61 22 36Z','#eee2c0')+
      stroke('M25 40Q35 59 67 49L84 42M33 50L29 54M61 46L70 34L68 31M70 34L76 30',indigo,.9)+
      stroke('M41 29Q45 25 57 23M35 33L38 31M84 39L88 39',bone,2.3)+
      stroke('M35 60l5-3M39 61l5-3M43 62l4-3M71 57l9-8M75 57l8-7M81 55l6-5M85 55l6-7M73 66l7-6',indigo,.91)+
      [[51,31,2],[46,39,.85],[53,41,1],[84,34,1.1],[73,53,1.32],[57,58,1],[29,48,1]].map(([x,y,r])=>dot(x,y,r,indigo)).join('')+
      dot(50,30,1,bone)+dot(46,36,1,bone)+dot(33,36,1.3,bone);
  }
  function feather(){
    // 白羽的暖面、蓝灰背面与深色羽轴同时保留，落在浅纸上仍有轮廓。
    return shape('M32 60Q30 41 49 27L49 31Q58 15 80 10L95 8Q95 18 84 28L77 30L82 31Q74 40 66 42L58 43L64 45Q59 50 46 54L44 57L56 56Q46 63 33 63Z','#fff1cc',indigo,1.6)+
      path('M33 61Q59 32 91 12Q81 24 73 30L80 28L67 35L73 35L62 41L53 43L59 45L47 48L54 48Z','#9cb6b1')+
      path('M84 10L94 9L91 16L80 23L83 17L76 20L75 15Z','#537078')+
      path('M37 48L41 42L43 46L45 40L52 40L48 33L56 29Q45 47 32 59L34 48Z','#c3c6b4')+
      stroke('M17 77C40 58 51 36 91 13M19 74L26 69',indigo,2.9)+
      stroke('M19 75Q51 42 69 29Q86 16 92 12',bone,1.3)+
      stroke('M34 57Q37 46 44 39M43 49L48 36M51 42L56 29M56 37L63 25M67 28L74 19M73 25L79 16M35 60L46 58M46 48L59 46M57 39L71 35M65 33L74 31M68 29L82 26',indigo,.95,.84)+
      stroke('M22 63Q25 68 33 60Q30 50 27 53Q30 55 28 60M24 70Q34 64 42 67M29 59Q25 53 26 51',indigo,1.1)+
      stroke('M40 52L54 48M62 35L76 31M67 23L64 28',bone,1.3);
  }
  function flower(){
    const petal=(x,y,a,b,c)=>turn(a,x,y,
      shape('M'+x+' '+y+'q-5-2-9-13q-2-7 5-8q4-2 6 2q2-5 6-3q10 6-4 22Z',c,'#723f47',1.3)+
      path('M'+x+' '+y+'q-6-3-7-16l6 8l4-9l-1 10l6-8q-4 14-8 15',b)+
      stroke('M'+x+' '+y+'l-4-11m5 7l4-9','#863d42',.9));
    return stroke('M24 78Q46 75 60 32M45 61Q61 59 76 44',pine,4)+
      stroke('M23 77Q46 74 59 32M45 60Q61 58 76 44','#a5a553',1.65)+
      shape('M48 62Q58 47 88 57Q70 59 67 64Q61 69 48 62Z','#839253',pine)+
      shape('M40 66Q22 59 29 39Q40 46 40 66Z','#779060',pine)+
      stroke('M39 65L31 46M48 62L70 58M58 60L64 56M58 60L62 63M35 54L32 52',bone,1)+
      shape('M73 46Q69 38 79 33Q91 32 85 42Q82 47 73 46','#cf6a66','#6a4140')+
      path('M77 36Q84 31 86 38L82 37L79 39Z','#f3c3a0')+
      shape('M72 48L71 41L75 43L76 40L79 44L81 47Z','#819345',pine,1.15)+
      [4,82,148,215,285].map((a,i)=>petal(52,29,a,'#d56d5e',i%2?'#efaa8d':'#f0b397')).join('')+
      stroke('M44 15l3-1M69 21l2 4M34 20l-2 4M61 45l-4 1',bone,2.2)+
      dot(52,29,7,'#814433')+dot(52,29,5.5,'#e6a03b')+
      many(9,i=>dot(52+Math.cos(i*.7)*4.4,29+Math.sin(i*.7)*4.4,1.03,i<4?umber:'#ffe391'))+dot(51,28,1.9,bone);
  }
  function acorn(){
    return turn(27,55,44,
      shape('M34 36C32 52 35 69 51 73L56 77L60 72C78 65 81 46 78 33Q55 22 34 36Z','#b3602c')+
      path('M37 39L58 38Q66 49 52 72Q36 67 37 39','#e39a43')+
      path('M63 43Q65 59 54 73Q74 68 77 42L69 43Q73 53 62 65Q69 53 63 43','#884327')+
      stroke('M43 42Q43 57 49 64M49 43L49 50','#f4bb63',3)+
      stroke('M40 47Q41 62 49 68M51 70Q52 71 56 71M68 62L73 50M72 48L73 44M54 72L57 73',walnut,.89)+
      stroke('M54 22Q55 14 49 10L46 10',walnut,5)+
      stroke('M54 22Q55 14 49 9L46 9','#ba8251',2.3)+
      shape('M29 37Q30 18 54 17Q78 16 82 34L80 40Q73 48 48 45Q33 44 29 37Z','#805336')+
      path('M32 34Q35 15 62 20L75 27L57 25L48 30L45 38Z','#a97b47')+
      [0,1,2].map(j=>many(j===0?4:5,i=>{
        const x=36+i*9+j%2*3.5+(j===0?4:0),y=24+j*6+Math.abs(i-2)*.6;
        return stroke('M'+(x-4)+' '+y+'q4 9 9 .6',walnut,1.46)+stroke('M'+(x-2)+' '+(y+.6)+'l2 1.5','#e2b26b',1.4);
      })).join('')+stroke('M34 38Q51 46 77 39','#dcc392',1.8));
  }
  function button(){
    // 缝线从扣眼背面牵出，边上留一处崩釉。
    const garnet='#732d35';
    return stroke('M36 32C17 30 6 55 30 56Q39 56 47 50C59 42 70 71 82 71Q97 71 99 59',garnet,2.4)+
      stroke('M32 31Q12 36 21 51M88 69Q96 68 99 59M97 65l4-2','#e38667',1.4)+
      turn(-21,55,43,pool(56,45,29,29,walnut)+pool(56,41,29,28,'#7a2831')+
        pool(56,41,27.6,26.8,'#cd5744')+pool(56,41,22.9,22,'#94303a')+pool(56,41,19.9,19.7,'#b94840')+
        stroke('M30 41Q32 23 48 18M54 17Q64 16 71 22','#ffd599',2.7)+
        stroke('M79 35Q85 56 63 64M54 65Q41 63 37 57','#e79060',1.9)+
        stroke('M38 42Q38 58 58 59Q73 59 75 42',garnet,.9)+
        path('M61 13L64 16L65 14L68 17L69 16L67 20L62 19Z','#e4ba81')+
        many(4,i=>turn(90*i,56,41,dot(49,34,4.8,'#e8815c')+dot(49,33,4.2,'#512b31')+dot(48,32,2,'#352937')))+
        stroke('M49 34L63 48M49 48L63 34','#722f31',4.6)+stroke('M49 33L63 48M49 47L64 34','#f6cc80',2.8)+
        stroke('M51 45L62 35M51 35L55 39',bone,1)+dot(39,38,1,bone)+dot(38,33,.6,bone)+dot(76,54,1.3,bone));
  }
  function shell(){
    return turn(-14,57,49,
      shape('M33 72Q31 67 36 49H76L80 67Q77 78 58 69Z','#be6445')+
      shape('M54 72Q23 56 20 44Q14 34 22 31Q18 21 32 21Q34 13 43 17Q49 7 57 13Q66 7 72 17Q80 13 83 23Q94 23 92 33Q103 37 89 51L61 72Z','#efbe87','#643e38')+
      [[25,31,19,38,33,50],[34,22,31,31,43,53],[44,18,43,26,49,51],[57,14,53,23,56,46],[71,17,65,26,62,46],[82,24,76,27,70,49],[90,34,80,38,74,53]].map(([x,y,a,b,c,d],i)=>{
        const foot=51+i*1.78;
        return path('M'+x+' '+y+'Q'+a+' '+b+' '+foot+' 69Q'+c+' '+d+' '+(x+4)+' '+(y+3)+'Z',i%2?'#d57554':'#b85949')+
          stroke('M'+x+' '+y+'Q'+a+' '+b+' '+foot+' 69','#86423a',1.15)+
          stroke('M'+(x+4)+' '+(y+4)+'Q'+c+' '+d+' '+(foot+1)+' 66','#ffeac4',1.8);
      }).join('')+
      stroke('M24 38Q45 8 89 34M30 47Q57 26 85 46M38 56Q58 41 78 55M46 62Q58 54 70 61','#a5463d',.89,.7)+
      stroke('M36 65L42 63M72 64L76 66M50 69L62 69',bone,1.4)+
      stroke('M31 32l4-3M45 24l4-1M59 22l4 1M72 25l3 2M83 33l3 2',bone,2.35));
  }
  function starfrag(){
    return path('M15 46L24 42L17 34L32 35L34 13L49 23L56 7L65 22L80 17L78 32L99 39L82 49L84 66L69 60L52 82L46 66L23 69L28 56Z','#85645129')+
      shape('M47 34L58 6L67 31L91 39L68 51L56 78L45 53L18 46Z','#f2b64e',umber)+
      path('M18 46L57 43L47 34Z M57 43L67 31L58 6Z M45 53L56 78L57 43Z','#ffe9a2')+
      path('M57 43L91 39L68 51L56 78L58 59Z','#be723d')+
      path('M57 22L61 37L81 41L62 47L56 62L52 48L31 45L51 40Z','#fffcdf')+
      stroke('M48 34L52 39L59 27M47 53L50 48M70 50L65 48M69 33L65 36',umber,.9)+
      dot(32,23,1.5,indigo)+dot(82,63,1.8,umber)+dot(88,60,1,indigo)+reed(79,19,1.55,'#965438')+reed(78,18,.8,'#fffcd9')+
      reed(34,62,1.44,umber)+reed(94,28,.78,indigo)+reed(25,30,.65,umber)+reed(73,69,.75,indigo);
  }
  const plates={leaf,pebble,feather,flower,acorn,button,shell,starfrag};
  function drawing(key){
    if(!Object.hasOwn(plates,key))return '';
    const fill=key==='feather'||key==='starfrag'?'#4764862d':'#93583819';
    const ground=path('M23 41Q25 19 52 18Q77 11 87 36L89 54Q72 72 50 68L35 65Q20 62 23 41',fill)+
      stroke('M19 60l13-7M19 64l17-9M24 66l9-5M29 68l8-5M71 65l9-5M79 64l11-8M83 64l9-6',umber,.85,.6)+
      pool(56,69,29,3.7,'#71433320')+stroke('M38 69Q54 71 72 69',walnut,.96,.53);
    return '<svg aria-hidden="true" viewBox="0 0 112 88" stroke-linejoin="round" stroke-linecap="round">'+ground+plates[key]()+'</svg>';
  }
  // 未收到的信封只有铅笔轮廓，保留拆礼物前的未知感。
  function blank(index){
    return '<svg aria-hidden="true" viewBox="0 0 112 88" stroke-linejoin="round" stroke-linecap="round">'+
      turn(index%2?6:-5,56,46,
        stroke('M25 26Q57 24 87 27L88 65L24 64ZM25 26Q54 53 57 50L86 27M24 64L46 45M87 63L66 44',umber,1.45)+
        stroke('M23 29L22 62M29 68L79 68M31 34Q54 57 59 53L83 34M70 45L84 60',umber,.85)+
        pool(56,48,7.5,7,'#c49f6f')+dot(55.6,48,6.3,'#ead3a9')+
        many(6,i=>turn(60*i,56,48,stroke('M56 48q-4-4 0-5q3 1 0 5',umber,.8))))+'</svg>';
  }
  P.KEEPSAKES=Object.freeze({drawing,blank});
})();
