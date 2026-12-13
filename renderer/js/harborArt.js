(function harborArt(){
  'use strict';
  const P=window.PP;
  const loop=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
  const dot=(x,y,r,c)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
  const line=(d,c,w=2)=>`<path d="${d}" stroke="${c}" stroke-width="${w}" fill="none"/>`;
  const block=(x,y,w,h,c,r=0)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}"/>`;
  const label=(c,d)=>`<path fill="${c}" d="${d}"/>`;
  const gradient=(id,a,b)=>`<linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
  const svg=(vb,cls,body)=>`<svg class="${cls}" viewBox="${vb}" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
  const deep='#13384a',cream='#fff2ce',gold='#ffbd58',coral='#d65938',sea='#187477',teal='#48ab9d';
  function skiff(lit){
    // 船尾的木箱、青蓝驾驶舱、雨棚与信号旗在实景也有对应。
    let h=line('M12 73H167M143 68L198 61M193 59H215M6 66H178',cream,1.25);
    h+=`<g class="hp-bob">`;
    h+=line('M37 52V18M37 21Q82 42 106 4M106 1V37M141 51V23',deep,2.15);
    h+=label(coral,'M106 4Q115 0 131 5L123 9L133 14Q114 7 106 15Z')+dot(106,2,2,gold);
    h+=block(90,14,8,20,deep)+block(90,13,8,7,coral);
    for(const [x,y] of [[41,33],[63,34],[53,18]]){
      h+=block(x,y,21,17,'#d58c43',2)+block(x+2,y+2,17,13,'#ad5b38',1);
      h+=line(`M${x+3} ${y+2}l15 13M${x+18} ${y+2}l-15 13`,gold,1.7);
      h+=block(x+7,y+1,7,3,cream,1);
    }
    h+=label(cream,'M80 53V36L93 33L96 21H133L143 48Z');
    h+=label(sea,'M77 36L90 32H137L138 36ZM92 21H136L132 17H94Z');
    h+=label(lit?gold:deep,'M99 24H110V31H98ZM113 24H121V31H113ZM124 24H131L134 31H124Z');
    h+=loop(4,i=>block(86+i*12,39,8,7,lit?gold:deep,1.5));
    h+=line('M23 56V44H41M142 51V38H176V48M151 38V50M164 38V48',cream,1.7);
    h+=label(deep,'M18 47Q110 57 187 39L168 63Q155 70 130 70H33Z');
    h+=label(teal,'M24 52Q102 61 182 45L173 52Q116 65 26 57Z');
    h+=label(coral,'M30 63L166 62L156 68Q96 74 35 68Z');
    h+=line('M18 47Q110 57 187 39',cream,3);
    h+=loop(3,i=>dot(132+i*12,57-i*1.9,2.46,gold));
    for(const x of [41,75]){
      h+=dot(x,55,7.5,cream)+dot(x,55,4.4,deep)+line(`M${x} 48v2m0 10v2m-7-7h2m10 0h2`,coral,2.9);
    }
    h+=dot(142,21,2.5,gold)+'</g>'+line('M9 71Q18 68 34 71T87 71T137 71T192 63M84 79H152M29 76H49','#e7f7df',1.7);
    return h;
  }
  // 横贯舱单的水彩港景。海面波纹、货艇、栈桥三个平面独立，货艇按真实行程靠岸。
  function harbor(night=false){
    const sun=night?'#ffe7af':'#ffdb80',hills=night?'#385474':'#7ca09e',city=night?'#274061':'#4c8589';
    let h=`<defs>${gradient('hp-day',night?'#102d50':'#328b99',night?'#776a8c':'#ffd597')}${gradient('hp-sea',night?'#315779':'#409b9b',night?'#12394a':'#14606b')}</defs>`;
    h+=block(0,0,900,190,'url(#hp-day)');
    h+=dot(685,57,40,night?'#ede1ad1a':'#ffebad60')+dot(685,57,29,sun);
    if(night)h+=dot(673,50,24,'#435078')+loop(19,j=>dot((j*69)%896,5+j*25%61,j%3?.8:1.4,cream));
    else h+=label('#fff7df84','M392 48Q435 32 500 39C501 21 553 23 556 36Q590 34 596 41L642 44Z M704 48L769 40Q785 23 816 35Q849 30 866 45Z');
    h+=label(hills,'M0 93L281 52L318 70L394 83L452 65L488 71L535 62L590 87L627 81L653 88L747 71L766 75L814 47L900 28V131H0Z');
    h+=loop(32,j=>{
      const x=j*28+14,y=83-j*31%24+(j>21&&j<26?17:0);
      return block(x,y,27,114-y,city)+label(city,`M${x-4} ${y}l16 -11 18 11Z`)+loop(j%3+1,k=>block(x+3+k*7,y+5,4,6,k%2&&night?sun:night?'#587082':'#e1cc99'));
    });
    h+=label(deep,'M521 107V77H527V42H531V29L537 15L543 29V42H548V77H554V107Z')+dot(537,48,7,cream)+line('M537 43V48L541 52',deep,1.4);
    h+=block(0,103,900,87,'url(#hp-sea)')+line('M0 103H900',night?'#a8aeaf':'#dfe0b4',2);
    h+=loop(78,j=>block(8+j*79%874,106+j*17%81,j*13%45+4,1+j%2,j%3?'#f0ffe341':'#0d3f4c39',1));
    h+=loop(13,j=>block(660+j*11%34,104+j*5,12+j*7%32,1.81,j<8?'#ffde8388':'#edd89165',1));
    h+=loop(3,j=>line(`M${390+29*j} ${22+j*11}q9-4 14 4q5-9 15-9`,night?'#cfcfce':'#204f61',1.7));
    h+=label(deep,'M817 108H900V143L869 133L833 137L813 129Z')+block(768,108,135,9,'#7c6051');
    h+=loop(5,j=>block(774+27*j,99,6,35+j%2*9,deep,2));
    h+='<g transform="translate(-48 0)">'+label(cream,'M833 106L842 38H854L862 106Z')+label(coral,'M838 63L858 59L860 75L836 78Z');
    h+=block(837,37,22,6,deep,2)+block(841,23,14,14,sun)+label(coral,'M833 25L848 14L863 25Z');
    h+=line('M833 36H862V31H833Z',deep,1.25)+block(845,92,7,14,deep,3)+'</g>';
    h+=`<g class="hp-sail" transform="translate(526 82) scale(.97)">${skiff(night)}</g>`;
    return svg('0 0 900 190','hp-quay',h);
  }
  const paint=['#81ddd4','#acd48a','#fbd285','#f3a990','#b69bd5'];
  function shell(){
    let h=`<defs>${gradient('hp-shell','#fff8df','#edad88')}${gradient('hp-cove','#123047','#146e73')}
      <radialGradient id="hp-nacre" cx=".34" cy=".25" r=".76"><stop stop-color="#fff"/><stop offset=".32" stop-color="#fff6df"/><stop offset=".7" stop-color="#ffd9c2"/><stop offset="1" stop-color="#c694a2"/></radialGradient></defs>`;
    h+=block(0,0,680,270,'url(#hp-cove)');
    for(const s of [-1,1]){
      h+=`<g transform="translate(340 0) scale(${s} 1)">`;
      for(let i=0;i<4;i++)h+=label('#69cfc21c',`M${87+64*i} 0h36l-110 223 -59 13Z`);
      h+=line('M175 185Q232 137 277 174T372 159M176 194Q225 146 269 182T380 165','#7dd7c879',1.4);
      for(let i=0;i<11;i++){
        const x=145+i*154%185,y=37+131*i%159;
        h+=`<circle cx="${x}" cy="${y}" r="${1+i%5}" fill="none" stroke="#e5fffba6" stroke-width="1.25"/>`;
      }
      h+=label('#143b4d85','M350 255Q244 218 179 232Q265 230 247 194Q225 176 199 154Q242 172 257 204Q237 135 284 94Q262 138 277 182Q292 125 340 151Q296 162 288 214Q308 199 350 187Z')+'</g>';
    }
    h+=`<ellipse cx="340" cy="213" rx="193" ry="26" fill="#82dacc40"/>`+line('M139 214Q221 247 333 236T537 215','#a2eee37a');
    h+=`<g transform="translate(340 204)">`;
    for(const j of [0,4,1,3,2]){
      const rot=(j-2)*28.7;
      h+=`<g data-rib="${j}" transform="rotate(${rot})">`;
      h+=`<path d="M0 6Q-27-37-51-136Q-55-157-37-161C-24-187 25-187 37-161Q55-157 51-136Q20-26 0 6Z" stroke="#be7454" stroke-width="2.3" fill="url(#hp-shell)"/>`;
      h+=label(paint[j],'M0-4L-43-135Q-42-151-31-152C-17-175 21-175 31-152Q42-150 43-135Z');
      h+=label('#fff8e45e','M0-12L-31-150Q-18-166 0-166Z')+label('#9c4e4429','M3-20L18-162Q49-151 40-132Z');
      h+=line('M-5-33L-24-140Q-20-151-11-156M9-44L26-139M0-159V-43','#fff4da',1.7);
      h+=`<g class="hp-bright">`+label('#fffbea','M0-159L4-143L13-139L4-135L0-120L-4-135L-13-139L-4-143Z')+'</g></g>';
    }
    h+=label('#eda581','M-137-14L-80-10Q-64-19-35-10Q-17-18 0-8Q20-17 33-9Q60-20 76-10L137-14Q103 22 0 25Q-111 23-137-14Z');
    h+=line('M-111-4Q-64 9-39 2Q0 10 43 1Q80 7 110-5',cream,4)+
      dot(0,-16,37,'#fff4d439')+dot(0,-16,26,'url(#hp-nacre)')+dot(-7,-27,5,'#fff')+
      line('M-150 24H-77M65 23H168M-91 31H-35M91 31H35','#93e6da',2.4)+'</g>';
    return svg('0 0 680 270','hp-ocean',h);
  }
  P.HARBOR_ART={harbor,shell,paint};
})();
