// 脚本在网页中用普通函数和对象注册画笔。重复的声明在构建时不会报错，后一个会覆盖前一个。
// 仅开发阶段运行，复用 electron-builder 的 typescript 语法树，不进安装包。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const ts=require('typescript');
const root=path.join(__dirname,'..','renderer','js'),duplicates=[];
let count=0,scopeCount=0;
for(const file of fs.readdirSync(root).filter(f=>f.endsWith('.js'))){
  const src=ts.createSourceFile(file,fs.readFileSync(path.join(root,file),'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.JS);
  const line=n=>src.getLineAndCharacterOfPosition(n.getStart(src)).line+1;
  function check(n){
    if(ts.isSourceFile(n)||ts.isBlock(n)||ts.isCaseClause(n)||ts.isObjectLiteralExpression(n)||ts.isClassDeclaration(n)||ts.isClassExpression(n)){
      const names=new Map();
      for(const fn of n.statements||n.properties||n.members||[]){
        if(!fn.name||ts.isComputedPropertyName(fn.name))continue;
        const name=fn.name.text;
        if(!name)continue;
        const key=(ts.isGetAccessor(fn)?'get ':ts.isSetAccessor(fn)?'set ':'')+name;
        if(names.has(key))duplicates.push({file,key,first:names.get(key),duplicate:line(fn)});
        names.set(key,line(fn));
      }
      if(names.size)scopeCount++;
    }
    ts.forEachChild(n,check);
  }
  check(src);
  count++;
}
console.log({count,scopeCount,duplicates});
assert.deepEqual(duplicates,[],'同一作用域重复的画笔或属性');
