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
  const deep='#564339',cream='#eedabb',gold='#bf915a',coral='#974735',sea='#697f7b',teal='#83948a';
  function skiff(lit){
    // 艉箱、斜桁、帆边两道茜草染带，与港内轻艇相认。
    let h=line('M8 84H179M147 78L201 76M18 81H136',sea,1.4);
    h+='<g class="hp-bob">';
    h+=line('M37 54V35M37 36Q96 46 122-44M122-48V57M143 51V31M50-35L168 31',deep,2);
    h+=label(coral,'M121-44Q105-42 91-47L99-39L88-35Q104-31 121-35Z')+dot(122,-46,2,gold);
    h+=label(cream,'M51-31L165 32Q121 31 55 23Z');
    h+=label(coral,'M61-26L74-18Q77 3 76 26L67 25ZM135 16L149 24L147 31L136 30Z');
    h+=line('M51-31L165 32Q121 31 55 23ZM83-14Q89 10 86 26M94-8Q99 6 96 27M106-2Q111 15 106 28',deep,1.13);
    h+=line('M39 56L53 14M27 49L122-43 171 52M121-38L156 28',deep,1.33);
    for(const [x,y] of [[45,37],[66,37],[56,20]]){
      h+=block(x,y,21,17,'#c5a171',1.61)+block(x+2,y+2,17,13,'#845735',1);
      h+=line('M'+(x+3)+' '+(y+2)+'l15 13m0-13-15 13',gold,1.7);
      h+=block(x+7,y+1,7,3,cream,1);
    }
    h+=line('M22 53V40H41M142 51V38H176V48M151 38V50M164 38V48',deep,1.36);
    h+=label(deep,'M18 47Q110 57 187 39L168 63Q155 70 130 70H33Z');
    h+=label(teal,'M24 52Q102 61 182 45L173 52Q116 65 26 57Z')+
      label(coral,'M30 63L166 62L156 68Q96 74 35 68Z');
    h+=line('M18 47Q110 57 187 39',cream,2.2);
    h+=loop(3,i=>dot(132+i*12,57-i*1.9,2.46,gold));
    h+=block(113,29,17,16,deep,1)+block(115,31,13,12,lit?'#f9c366':cream,1)+dot(123,36,3,gold);
    h+=loop(12,j=>line('M'+(36+j*6.5)+' 61l2 6',deep,.86));
    return h+'</g>';
  }

  function harbor(night=false){
    // 左侧留出舱单题签。帆船按真实装货进度横渡账纸上的这一片海湾。
    const sun=night?'#d6b182':'#dfac66',city=night?'#49566a':'#7a7964';
    let h=dot(684,62,33,sun);
    if(night)h+=dot(673,48,25,'#e4d4b2')+loop(16,j=>dot(318+j*97%542,6+j*25%61,j%3?.77:1.33,deep));
    h+=label('#a690713f','M156 109L311 61 358 79 401 43 437 60 534 31 647 88 724 58 788 81 866 61 900 68V111Z');
    h+=line('M197 98L309 62Q357 79 358 79L401 43L437 60L534 31Q595 70 637 79M703 67L724 58L784 81L864 61',gold,1.36);
    h+=loop(53,j=>line('M'+(275+j*11.56)+' '+(84+16*Math.sin(j*.211))+'l-15 8m8-3-7 4','#94785c',.8));
    h+=loop(15,j=>{
      const x=232+j*32,w=j%3?30:36,y=71+(j*13.6)%24;
      return block(x,y,w,108-y,city)+label(j%4===1?coral:deep,'M'+(x-3)+' '+y+'l'+(w*.5+3)+'-17 20 17Z')+
        block(x+4,y+6,3,7,cream)+block(x+11,y+6,4,7,cream)+block(x+23,y+6,3,7,gold);
    });
    h+=label(deep,'M516 109V50H511L524 40V31H519Q533 26 537 5Q541 26 555 31H549V40L561 50H556V109Z')+
      block(520,54,31,46,cream)+dot(536,69,11,deep)+dot(536,69,9,cream)+line('M536 62V69L541 73',deep,1.32);
    h+=label('#8188792b','M113 108H900V188H620Q200 184 113 108Z')+line('M126 107L899 106',sea,1.43);
    h+=loop(86,j=>line('M'+(126+j*37%742)+' '+(111+j*17%78)+'q14 1.46 '+(j*19%44+7)+' -.23',j%2?'#76563a8a':'#58656688',1.32));
    h+=loop(4,j=>line('M'+(358+57*j)+' '+(19+j*8)+'q9-4 14 4q5-9 15-9',deep,1.7));
    h+=label(deep,'M817 108H900V143L869 133L833 137L813 129Z')+block(768,108,135,9,'#7c6051');
    h+=loop(5,j=>block(774+27*j,99,6,35+j%2*9,deep,2));
    h+=label('#b08a59','M787 106L796 39H810L818 106Z')+label(coral,'M792 62L812 58L814 75L790 79Z');
    h+=block(790,37,26,6,deep,2)+block(795,23,17,14,sun)+label(city,'M786 25Q799 19 803 5Q809 19 820 25Z');
    h+=line('M789 37H817V31H789Z',deep,1.25)+block(800,92,7,14,deep,3);
    h+='<g class="hp-sail" transform="translate(526 82) scale(.97)">'+skiff(night)+'</g>';
    return svg('0 0 900 190','hp-quay',h);
  }
  // 五枚螺室像真的铜片一样向外生长。外缘和琴键一一对应，不靠颜色识别。
  const paint=['#92b3ae','#adba8d','#d7b46f','#d69978','#b59ba6'];
  function shell(){
    const x=353,y=151,ink='#744930',pi=Math.PI;
    const p=(a,r)=>[x+Math.cos(a)*r,y+Math.sin(a)*r];
    const brush=(d,c=ink,w=1)=>line(d,c,w);
    let h='<defs>'+gradient('hp-bronze','#b9956a','#865035')+gradient('hp-panel','#68898a','#376365')+
      '<radialGradient id="hp-nacre" cx=".32" cy=".23" r=".83"><stop stop-color="#fff6da"/><stop offset=".52" stop-color="#d6b77e"/><stop offset="1" stop-color="#75432f"/></radialGradient></defs>';
    for(const sign of [-1,1]){
      h+='<g transform="translate('+x+' 0) scale('+sign+' 1)">';
      h+=label('#766f4a1c','M159 167Q141 124 235 118Q284 104 322 105Q274 115 233 151Q201 179 159 167Z');
      h+=brush('M119 188Q195 145 246 174T362 163M129 196Q208 161 251 187T376 168M173 178Q158 173 149 157Q148 148 153 144Q164 135 172 145Q181 157 165 159Q154 158 159 149','#8d704e',1.41);
      for(let i=0;i<22;i++){
        const a=99+11*i,b=187+6*Math.sin(i*.74)+24*Math.sin(i*.213);
        h+=brush('M'+a+' '+b+'q13 2 24-3m-23 7 5-1','#867651',.85);
      }
      for(let i=0;i<6;i++){
        const u=153+i*9,v=165-6*i;
        h+=brush('M'+u+' '+v+'q-2-13 12-17q-2 8-12 17','#77552d',.86);
        h+=dot(u-7,v-3,1.74,'#a15840');
      }
      h+='</g>';
    }
    // 底座与腔室的螺线共享生长方向。贝母圆点标出每个音，不同分瓣数用来辨认音高。
    h+=label('url(#hp-bronze)','M225 195Q252 184 242 142Q241 84 283 48Q374-15 455 65Q511 109 474 161Q447 209 454 210H227Z');
    h+=label('url(#hp-panel)','M241 195Q260 175 252 140Q245 63 322 41Q393 16 447 67Q492 111 462 159Q436 191 447 205H247Z');
    h+=brush('M231 209Q268 185 253 150Q239 110 269 68M460 200Q446 182 462 161Q487 131 481 104',gold,2);
    h+=label('#b68a4b','M233 195Q340 207 463 195L479 209H222Z');
    for(let j=0;j<5;j++){
      const a=1.5*pi+(j-2)*.62,b=a-.289,c=a+.289,outer=123.1+4.67*j,inner=42.3+3.5*j;
      const path='M'+p(b,inner)+'Q'+p(b-.102,84)+' '+p(b,outer-14)+'Q'+p(a-.182,outer+6)+' '+p(a,outer)+
        'Q'+p(a+.225,outer+7)+' '+p(c,outer-14)+'Q'+p(c-.141,84)+' '+p(c,inner)+'Z';
      h+='<g data-rib="'+j+'"><path d="'+path+'" stroke="'+ink+'" stroke-width="2.5" fill="'+paint[j]+'"/>';
      h+=brush('M'+p(b+.023,inner)+'Q'+p(b-.083,86)+' '+p(b+.025,outer-14)+'Q'+p(a,outer+1)+' '+p(c-.027,outer-14),cream,2.23);
      for(let l=0;l<6;l++){
        const d=a+(l-2.5)*.077;
        h+=brush('M'+p(d,inner+6)+'Q'+p(d-.103,85)+' '+p(d,outer-17-l%2*9),l%2?'#fff4d499':'#824c32a0',1.03);
      }
      h+=dot(...p(a,outer-32),12,ink)+dot(...p(a,outer-32),10,'url(#hp-nacre)');
      h+='<g class="hp-bright">'+dot(...p(a,outer-32),7.25,'#fff3c7')+'</g>';
      for(let i=0;i<j+1;i++)h+=dot(...p(a+.064*(i-j/2),outer-10),1.813,ink);
      h+='</g>';
    }
    let spiral='';
    for(let i=0;i<=88;i++){
      const t=i/88;
      spiral+=(i?'L':'M')+p(1.1+t*10.9,4+51*t);
    }
    h+=brush(spiral,ink,7)+brush(spiral,gold,3.17)+brush(spiral,cream,.92);
    h+=dot(x,y,8,'url(#hp-nacre)');
    return svg('0 0 680 270','hp-ocean',h);
  }
  P.HARBOR_ART={harbor,shell,paint};
})();
