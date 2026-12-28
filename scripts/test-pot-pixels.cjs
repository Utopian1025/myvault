// node scripts/test-pot-pixels.cjs [同屏对照.png]。只读内存快照，无存档。
const assert=require('node:assert/strict');
const {P,load,context}=require('./isolated-castle.cjs')();
const output=process.argv[2],fs=require('node:fs');
const canvas=output&&require('@napi-rs/canvas');
class Tile {
  constructor(){this.w=26;this.pixels=Array(26*26).fill('');}
  getContext(){return this;}
  fillRect(x,y,w,h){
    assert.ok(x>0&&y>0&&x<this.width-1&&y<this.height-1);
    assert.equal(w,1);assert.equal(h,1);
    assert.match(this.fillStyle,/^#[0-9a-f]{6}$/i);
    this.pixels[this.w*y+x]=this.fillStyle;
  }
}
context.document.createElement=()=>new Tile();
Object.assign(P.econ,{ITEMS:{},CROPS:{},sceneName:x=>x});
load('js/life');
const L=P.LIFE,s=3,cv=canvas&&canvas.createCanvas(8*26*s,7*26*s),g=cv&&cv.getContext('2d');
const finals=new Set(),firstLeaf=new Set();
for(const [i,id] of Array.from(L.RARE_IDS).entries()){
  const r=i%7,col=i>=7?4:0,phases=new Set();
  for(let j=0;j<4;j++){
    const x=(j+col)*s*26,y=r*s*26,tile=L.art(id,j),pixels=tile.pixels;
    assert.equal(L.art(id,j),tile);
    assert.equal(tile.width,26);assert.equal(tile.height,26);
    assert.ok(pixels.filter(Boolean).length>=75,id+' empty');
    const key=pixels.join(' ');
    if(j===3)finals.add(key);
    if(!j&&!L.PL[id].flowering)firstLeaf.add(key);
    phases.add(key);
    if(g){
      g.fillStyle=(r+col/4)%2===0?'#f4e8d3':'#e4d6bb';g.fillRect(x,y,s*26,s*26);
      for(const [k,c] of pixels.entries())if(c){
        g.fillStyle=c;g.fillRect(x+k%26*s,y+Math.floor(k/26)*s,s,s);
      }
    }
  }
  assert.equal(phases.size,4,id+' 阶段重复');
}
assert.equal(finals.size,13,'成株重复');assert.equal(firstLeaf.size,4,'植材重复');
if(cv)fs.writeFileSync(output,cv.toBuffer('image/png'));
console.log('花房像素图 13 株 × 4 阶段，定植形态、成熟形态、调色和边界通过。');
