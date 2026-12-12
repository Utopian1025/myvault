(function coffeeIllustration(){
  'use strict';
  // 杯身嵌金线，标记与第一人称使用的陶杯相同。菜单缩略图只绘制基本轮廓与杯面。
  const PP=window.PP;
  const path=(d,fill,extra='')=>`<path d="${d}" fill="${fill}" ${extra}/>`;
  const ellipse=(x,y,rx,ry,c,extra='')=>`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}" ${extra}/>`;
  const line=(d,c,t=1,attr='')=>path(d,'none',`stroke="${c}" stroke-width="${t}" ${attr}`);
  const mirror=fn=>[1,-1].map(i=>`<g transform="scale(${i} 1)">${fn(i)}</g>`).join('');
  const leaves=(color,veins)=>mirror(()=>
    line('M11 12Q26 4 17-10',veins,1.25)+path('M18 5Q24-4 31-3Q29 4 18 5M19 1Q13-3 14-9Q19-6 19 1M16 9Q26 3 29 6Q26 10 16 9M18-6Q12-12 14-15Q20-12 18-6',color)
  );
  const insignia=(x,y,t,c='#1b504a',ink='#c18a4b')=>
    `<g transform="translate(${x} ${y}) scale(${t})">${leaves(c,ink)}
    <g transform="rotate(28)">${ellipse(0,0,7.5,10,c)}${line('M-1-10C6-2-6 3 1 10','#fff5d6',1.6)}</g>
    ${path('M0-19l2 4-2 3-2-3Z',ink)}${ellipse(0,14,1.85,1.35,ink)}</g>`;
  const heart='M0-13C26-44 62-10 0 33C-62-10-26-44 0-13Z';
  const pattern=(art,cap)=>{
    const foam='#fff9e6',stroke=cap?'#d99a5d':'#d68b49';
    if(art==='heart'){
      return `<g transform="rotate(-8) scale(1.18)">${path(heart,foam)}
        ${path(heart,stroke,'transform="scale(.84)"')}${path(heart,foam,'transform="translate(0 -2) scale(.78)"')}
        ${line('M-3-24Q-3-7 0 3T1 35',foam,3.3)}</g>`;
    }
    let f='',fern=art==='rosette';
    const n=fern?10:5;
    for(let j=0;j<n;j++){
      const h=(46/n),r=j/(n-1), y=28-j*h,w=(fern?46:42)*Math.sin(1.04+1.72*r);
      f+=`<g transform="translate(0 ${y}) scale(${w*.01} ${h*.11})">${mirror(()=>path('M0 7C37 1 90-4 100-21Q104-9 75-3Q51 2 0 7Z',foam)+path('M1 3Q41-5 69-13Q38 2 1 3',foam))}</g>`;
    }
    return `<g transform="rotate(-13)">${f}${path(heart,foam,`transform="translate(0 -20) scale(${fern?.32:.45})"`)}${path('M-3-33Q-3-2 5 37Q-1 28-3-33',foam)}${line('M-1-26Q-2 12 5 35',foam,2.5)}</g>`;
  };
  let drawID=0;
  function draw(q,large=false,hot=true){
    const {drink,roast,art,ice}=q,cap=drink==='cappuccino',m=drink==='icedLatte',shot=drink==='espresso',
      black=!art&&!m,filter=drink==='filter',accent=cap?'#82452d':shot?'#eecc7d':filter?'#3d687c':'#225951';
    const id='cf'+(++drawID)+'_', url=n=>`url(#${id+n})`;
    function grad(k,colors,axis='',radial=false){
      const tag=radial?'radialGradient':'linearGradient';
      return `<${tag} id="${id+k}" ${axis}>`+colors.map((s,i)=>{
        const [color,at]=s.split('/');
        return `<stop offset="${at||i/(colors.length-1)}" stop-color="${color}"/>`;
      }).join('')+`</${tag}>`;
    }
    const vertical='x1="0" y1="0" x2="0" y2="1"';
    const bean={light:'#b6672e',medium:'#8b401d',dark:'#582216'}[roast];
    const outer={light:'#edb360',medium:'#dd8e44',dark:'#bd652f'}[roast];
    const ink='#77442b',ivory='#fff6d9',white='#fffcf1';
    const defs=[
      grad('glaze',shot?['#16464c','#348d8c','#215d64','#0b2c34','#2a5550']:
        ['#c79064','#ffedc1/.071','#fffcee/.21','#fff9e3/.4','#d9b393/.83','#caa287/.92','#fbe2b4']),
      grad('rim',['#955434','#f8cf6c','#fffabb','#c28231','#fed776','#ae6a2c','#fedd8f']),
      grad('saucer',['#cf9971','#fff2d2','#fff9e8','#dec1a5','#b8896e'],vertical),
      grad('luster',['#f5fff900','#fff8e94d','#fffbf0ba','#fff0b600','#fffbee1a','#ffe9b500','#f8f9ff9a','#f5fff921']),
      grad('coffee',black?['#2a1715','#49180d',bean,'#d69543']:cap?['#e4a365','#ce8347','#f2c280','#ffedc5']:['#f7c580',outer,bean,'#e3a15d'],'cx=".41" cy=".46" r=".59"',true),
      grad('shade',['#4317169e','#68250a66','#7e3c1a00'],'',true),
      ice?grad('beverage',m?[bean,'#a3481b/.24','#d57c36/.4','#ffd48a/.61','#ffefca/.87','#d99c59']:
        [bean,'#481310','#611a0f','#a54411','#df852b'],vertical):''
    ].join('');
    function china(){
      const scale=shot?.69:cap?.88:filter?.95:1, ht=shot?.83:cap?.94:1;
      const rim=url('rim'),g=url('glaze'),bowl='M-85 1C-85 22-76 70-37 79Q0 89 37 79C74 69 84 30 85 1Z';
      let d=ellipse(0,85,121,40,'#763f29');
      d+=ellipse(0,81,122,40,url('saucer'),`stroke="${ink}" stroke-width="1.6"`);
      d+=ellipse(0,78,122,39,url('saucer'),`stroke="${rim}" stroke-width="3"`);
      d+=ellipse(0,78,118,36,'none',`stroke="${white}" stroke-width="1.8"`);
      d+=ellipse(0,79,108,31,'none',`stroke="${accent}" stroke-width="${large?1.6:3.8}"`);
      d+=ellipse(0,79,104,29,'none',`stroke="${rim}" stroke-width="1.3"`);
      d+=ellipse(8,81,91,24,url('shade'));
      d+=ellipse(0,83,40,12,accent,`stroke="${rim}" stroke-width="2.7"`);
      const ear='M68 7C131-39 146 17 119 40C107 51 88 57 61 62L68 48Q107 45 115 23C123-2 96-2 79 25Z';
      d+=path(ear,g,`stroke="${ink}" stroke-width="2"`);
      d+=line('M70 9C139-37 150 37 72 55',rim,2.4);
      d+=line('M89 4Q112-8 121 4',white,3.6);
      d+=path(bowl,g,`stroke="${ink}" stroke-width="${large?1.8:4}"`);
      d+=path('M-83 17C-67 60 55 66 80 24Q68 70 34 78Q0 88-40 77Q-73 66-83 17','#78372719');
      d+=line('M-80 28C-50 65 49 69 80 28',rim,1.3);
      d+=line('M-85 6C-74 57 73 57 85 6',accent,6.1);
      d+=line('M-84 10C-70 60 70 60 84 10',rim,1.9);
      if(large)d+=insignia(.5,63,.866,shot?'#eac474':accent)+mirror(()=>path('M43 54Q56 55 63 40Q47 50 43 54M35 68Q50 68 59 58Q49 59 35 68',accent,'opacity=".78"')+ellipse(41,60,2,2,rim));
      d+=path('M-69 21Q-59 54-37 64Q-49 58-53 29Z','#fffce457');
      d+=ellipse(0,0,85,39,'#ffeed4',`stroke="${ink}" stroke-width="2.2"`);
      d+=ellipse(0,0,83,38,ivory,`stroke="${rim}" stroke-width="3"`);
      d+=ellipse(0,-.5,77.5,34,'#d0a375',`stroke="${white}" stroke-width="1.6"`);
      d+=ellipse(0,2,77,32,url('coffee'));
      d+=ellipse(0,2,73,30,'none',`stroke="${cap?'#ffefd1':outer}" stroke-width="${cap?3.4:1.28}"`);
      if(large){
        for(let i=0;i<(cap?104:54);i++){
          const a=i*2.399,v=.76+.172*Math.sin(i*i*.63),r=1.24+.78*Math.cos(i*4);
          d+=ellipse(Math.cos(a)*76*v,2+Math.sin(a)*33*v,r,r*.64,i%4?'#ffdfa79b':'#7135148c');
        }
      }
      if(art)d+=`<g transform="translate(0 2) scale(1.23 .57)">${pattern(art,cap)}</g>`;
      else {
        d+=line('M-64 -5C-51-22 8-32 54-13M-65 13Q-42 29-8 28',shot?'#f5b55a':'#e08e4b',shot?4:1.3);
        d+=path('M-63-2Q-53-16-28-18L-34-10Q-54-9-63-2M-53 5L-19-1L-25 6L-51 9Z','#fff2b65c');
        d+=ellipse(-40,-10,11,1.75,'#fff2d9a1');
      }
      return `<g transform="translate(140 ${169-84*ht}) scale(${scale} ${ht})">${d}</g>`;
    }
    function cold(){
      const shape='M-56 0L-43 129C-40 148 40 148 43 129L56 0Z';
      const bottom=drink==='flash'?'.91 1.01':'1 1';
      let d=path(shape,'#fff9e37a',`stroke="#865132" stroke-width="2.5"`);
      d+=ellipse(0,128,43,13,'#fff4c68e',`stroke="#fff8d6" stroke-width="1.8"`);
      d+=path('M-52 8L-40 123C-36 140 36 140 40 123L52 8Z',url('beverage'));
      if(m)d+=path('M-48 24C-22 9-4 58-30 55S-34 22 7 41S8 110 28 73Q37 37 44 24Q40 93 28 84C0 93-8 16-19 50C-22 61 11 93-28 78Q-45 72-48 24','#ffdda29c');
      d+=ellipse(0,7,52,16,url('coffee'));
      function cube(x,y,w,r,o){
        return `<g transform="translate(${x} ${y}) rotate(${r}) scale(${w})" opacity="${o}">
         ${path('M-17-7L-2-14L17-8 17 6 2 16-16 8Z','#ffddb3a6','stroke="#fff2cc" stroke-width="1.6"')}
         ${path('M-17-7L-2-14L17-8 1 0Z','#fff9eecf')}${path('M1 0L17-8 17 6 2 16Z','#eebf8587')}
         ${line('M-14-4L-13 6L-9 8M-13-7L1 0 2 13','#fffcec',2)}</g>`;
      }
      if(large)d+=cube(21,66,.87,36,.35)+cube(-19,84,1.03,-21,.33)+cube(-25,35,.9,17,.57)+cube(24,29,1,6,.48);
      d+=cube(-28,1,1,-13,.94)+cube(20,-3,1.18,16,.95)+cube(-1,9,1.25,-6,.88);
      d+=path(shape,url('luster'));
      d+=line('M-51 9L-43 100M49 14L40 112M-27 130Q-4 137 23 131','#fffcebaf',3);
      d+=ellipse(0,0,56,18,'none',`stroke="${white}" stroke-width="2.45"`);
      d+=line('M-55 1C-50 26 50 27 55 1',url('rim'),3);
      if(large)d+=ellipse(0,77,25,26,ivory,`stroke="${url('rim')}" stroke-width="2.3"`)+insignia(0,78,.73);
      if(large)for(let i=0;i<23;i++)d+=ellipse((i%2?-1:1)*(31+Math.sin(i)*6),23+i*4.2,i%3===1?1.8:1,i%3===1?3:1.6,'#fff9e794');
      return `<g transform="translate(146 46) scale(${bottom})">${d}</g>`;
    }
    let scene=ellipse(157,177,ice?90:134,ice?29:39,url('shade'));
    if(large){
      for(const [x,y,a] of [[51,176,-54],[31,167,28],[241,192,44],[257,175,-23],[73,194,58]]){
        scene+=`<g transform="translate(${x} ${y}) rotate(${a})">${ellipse(1.5,3,9,5,'#43170f80')}${ellipse(0,0,9,5,bean,'stroke="#532516" stroke-width="1.35"')}${line('M-9 0C-2-3 2 3 9 0','#4a2618',1.35)}${line('M-6-2Q-3-5 0-3','#ffcc8385',1.5)}</g>`;
      }
    }
    scene+=ice?cold():china();
    if(large&&!ice&&hot){
      for(const i of [-1,0,1])scene+=line('M0 0C22-29-28-32 1-65','#fffbee',i?3.1:4.3,`class="cf-vapor" style="animation-delay:${i-.3}s" transform="translate(${137+i*22} ${shot?98:80+5*i})"`);
    }
    return `<svg class="cf-art" viewBox="${large?'0 0 300 221':ice?'50 10 190 195':'10 26 267 192'}" aria-hidden="true" stroke-linecap="round" stroke-linejoin="round">
      <defs>${defs}</defs>${scene}</svg>`;
  }
  PP.coffeeIllustration={draw,insignia};
})();
