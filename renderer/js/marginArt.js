// 页脚的植物写生。留出主要文字和控件的区域，横向向纸里淡去。
// 书叶、咖啡枝、海岸野花共用同一套墨线。形状与笔触在本地给定，无随机变化。
(function(){
  'use strict';
  const P=window.PP,{cos,sin}=Math,pages=new Map();
  function border(kind='tea'){
    if(pages.has(kind))return pages.get(kind);
    const sea=kind==='tide',cherry=kind==='coffee',field=kind==='wheat',fern=kind==='fern';
    const ink=sea?'#2d5873':'#3d6569',reed=sea?'#69909c':'#709380';
    const pale=sea?'#b1cacf':'#b6c5a0',fog='#c0d0c9',clay='#ae6147',sun='#dca562',cream='#fff4cd';
    function path(d,fill,c='none',width=1.4,a=1){
      return '<path d="'+d+'" fill="'+fill+'" stroke="'+c+'" stroke-width="'+width+'" opacity="'+a+'"/>';
    }
    const pen=(d,c=ink,w=1.34,a=1)=>path(d,'none',c,w,a);
    const at=(x,y,r,k,s)=>'<g transform="translate('+x+' '+y+') rotate('+r+') scale('+k+')">'+s+'</g>';
    const dot=(x,y,r,c,edge='none')=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" stroke="'+edge+'" fill="'+c+'"/>';
    function bayLeaf(x,y,a,k,c,fat=false){
      const shape=fat?'M0 0Q-12-5-13-17Q-17-25-6-38Q-4-39-1-46Q10-33 11-26Q18-10 0 0Z':
        'M0 0Q-10-8-4-24Q0-33-2-41Q12-22 7-11Q5-4 0 0Z';
      return at(x,y,a,k,path(shape,c,ink,1.22)+pen('M0-2Q3-16-1-36M1-12L-4-19M1-18L6-25',cream,1.14,.91));
    }
    function flower(x,y,a,k,accent){
      let s='';
      for(let i=0;i<8;i++){
        const c=accent?i%2?sun:'#e8bc85':i%2?'#f0edd6':'#faf8dd';
        s+=at(0,0,45*i+sin(i)*6,.88+.14*cos(i*2),
          path('M-1-1C-3-4-9-10-4-15Q-1-19 3-16C8-14 3-4 0-1',c,ink,1.18)+pen('M0-2Q-3-9 0-12',accent?clay:reed,.8,.7));
      }
      return at(x,y,a,k,s+dot(0,0,5.6,accent?clay:sun,ink)+dot(-1.4,-1.2,1.22,cream)+dot(2,0,.84,cream)+dot(-1,2,.68,ink));
    }
    function spray(x,y,a,k,c,b){
      let s=pen('M-1 2Q8-36 0-80',c,2.03);
      for(let j=0;j<7;j++){
        const w=12*sin((j+1)*.354)+2;
        for(const dir of [1,-1]){
          const h=dir>0?2:0;
          s+=at(3.57*sin(j*.435),-9.21*j-10-h,dir*(63-j*4),w*.035,
            path('M-1 1Q-10-7-5-18Q0-30 0-39Q12-6-1 1Z',j%3?c:b,ink,1.18)+pen('M0-1L-1-26',cream,.92));
        }
      }
      return at(x,y,a,k,s+bayLeaf(2,-66,-10,.48,b));
    }
    function bough(x,y,a,k){
      let g=pen('M1 3C7-40-21-63-10-105',ink,3.28);
      for(const [u,v,r,h] of [[2,-15,48,.95],[1,-22,-65,1.07],[-6,-39,25,1.27],[-11,-56,-63,.8],[-14,-69,21,.84],[-13,-81,-43,.93],[-11,-97,19,.69]]){
        g+=bayLeaf(u,v,r,h,r>0?reed:pale,true);
      }
      for(const [u,v,r,h] of [[-8,-52,31,1.04],[0,-27,-28,.8],[-12,-77,-20,.69]]){
        g+=at(u,v,r,h,pen('M0 0L-6 5L3 7',ink,1.82)+
          path('M0 6Q-4 15-11 11Q-18 7-9-1Q-3-4 0 6',clay,ink)+dot(-9,2,1.81,cream)+
          path('M-2 5Q0-4 7 1Q13 8 7 13Q-2 16-2 5Z',sun,ink)+dot(1,3,1.67,cream));
      }
      return at(x,y,a,k,g);
    }
    function wheat(x,y,a,z){
      let stalk=pen('M3 17Q-5-28 1-79',clay,1.71)+bayLeaf(-1,-6,52,.87,reed)+bayLeaf(-1,-16,-47,1.1,pale);
      for(let j=0;j<6;j++){
        for(const side of [1,-1]){
          stalk+=at(-1.84+j*.28,-33-j*7+side*1.74,side*(48-j*4),.9-j*.051,
            pen('M0-4L4-23',clay,.85)+path('M0 0Q-6-4 0-15Q8-4 0 0',side===1?sun:cream,clay,1.07));
        }
      }
      return at(x,y,a,z,stalk);
    }
    let s=path('M-2 144 Q67 111 123 120T249 114Q329 106 363 83Q433 56 482 50V157H-2Z',fog,'none',0,.64)+
      path('M25 150Q73 131 131 135T218 123Q271 102 312 112T409 93Q441 73 473 84V151Z',pale,'none',0,.78);
    if(sea){
      s+=path('M0 129Q73 110 139 117Q193 124 272 105T409 104Q446 104 470 97L472 150H0Z','#93b7c2')+
        pen('M51 136l72-3m3-10 60 4m26-9 31-4m-11 17 95-4m-4-14 20-1',cream,2.19);
      for(const [u,v,k] of [[204,81,1],[150,103,.7],[292,48,.68],[260,75,.54]]){
        s+=at(u,v,8,k,path('M-21-6Q-8-7 1-1Q9-11 22-11Q14-9 3 3L0 4Q-11-4-21-6Z',ink));
      }
      s+=spray(439,148,-8,1.13,reed,pale)+spray(436,151,34,1,ink,reed);
    }else if(cherry){
      s+=bough(403,160,-49,1.32)+bough(439,160,-3,1.13);
    }else if(field){
      for(const [u,a,k] of [[318,-62,1],[426,-51,1.36],[414,16,1.21],[448,-2,1.57],[356,-28,1.04]])s+=wheat(u,148,a,k);
    }else{
      for(const [u,a,k] of [[293,-75,.86],[434,-8,1.54],[381,-43,1.42],[446,24,1.18],[353,-68,1.11]]){
        s+=spray(u,146,a,k,reed,pale);
      }
      if(fern){
        s+=pen('M399 150C399 107 413 88 400 64C387 43 365 62 378 72Q390 80 393 68Q392 63 386 66',ink,4.14);
        s+=spray(433,157,-23,1.24,ink,reed);
      }
    }
    for(const [x,y,r,k] of [[299,141,-78,.78],[435,150,-58,1.44],[408,144,-66,.63],[466,139,-37,1.28]]){
      s+=bayLeaf(x,y,r,k,r===-37?ink:reed,true);
    }
    const buds=cherry?[[304,98,.74],[365,103,.87],[433,81,.77]]:
      fern?[[241,104,.52],[294,117,.93],[383,108,.86]]:
      sea?[[381,87,.84],[405,108,.62],[320,111,.61]]:
      field?[[364,109,.82],[394,82,.63],[404,110,.56]]:
      [[223,113,.57],[318,86,.78],[288,108,1],[405,90,1.33],[443,64,.86]];
    for(const [x,y,z] of buds){
      s+=pen('M'+x+' '+y+'Q'+(x+12)+' '+(y+16)+' '+(x+17)+' 150',ink,1.66)+
        bayLeaf(x+8,y+15,51,.58,reed)+flower(x,y,-14,z,!sea&&z>1);
    }
    for(let i=0;i<14;i++)s+=dot(417-21*i,128-21*cos(2*i)-i*.36,i%2?1.32:2.13,i%3?clay:ink);
    const art='<svg class="margin-herbs" viewBox="0 0 464 140" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'+s+'</svg>';
    pages.set(kind,art);return art;
  }
  P.marginArt=border;
})();
