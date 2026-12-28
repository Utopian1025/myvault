// test-metro-art.cjs 可选 memory 模式。只接触当前测试浏览器的进程编号和系统总量，
// 不记录其他程序的进程名、窗口或命令行。Windows 原生计数器按字节记，采样节奏见相邻时间戳。
'use strict';
const {spawn}=require('node:child_process');
const fs=require('node:fs'),path=require('node:path');
const sample=String.raw`
$ErrorActionPreference="Stop"
$ProgressPreference="SilentlyContinue"
[Console]::OutputEncoding=[System.Text.UTF8Encoding]::new($false)
[System.Diagnostics.Process]::GetCurrentProcess().PriorityClass="BelowNormal"
$set=@($env:DESKTOPIA_QA_IDS -split ',' | ForEach-Object { [int]$_ })
$parent=[System.Diagnostics.Process]::GetProcessById([int]$env:DESKTOPIA_QA_OWNER)
$gpu=[System.Diagnostics.PerformanceCounterCategory]::new("GPU Process Memory")
$adapter=[System.Diagnostics.PerformanceCounterCategory]::new("GPU Adapter Memory")
$memory=[System.Diagnostics.PerformanceCounterCategory]::new("Memory")
while(!$parent.HasExited){
  $p=$gpu.ReadCategory()
  $a=$adapter.ReadCategory()
  $m=$memory.ReadCategory()
  $keys=@($p["Shared Usage"].Keys | Where-Object { $_ -match '^pid_(\d+)_' -and $set.Contains([int]$Matches[1]) })
  $row=[ordered]@{at=[DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()}
  foreach($field in "Total Committed","Shared Usage","Dedicated Usage"){
    [long]$sum=0
    foreach($k in $keys){$sum+=$p[$field][$k].Sample.RawValue}
    $row[$field]=$sum
    [long]$sum=0
    foreach($k in $a[$field].Keys){$sum+=$a[$field][$k].Sample.RawValue}
    $row["System "+$field]=$sum
  }
  foreach($field in "Available Bytes","Committed Bytes","Commit Limit"){
    foreach($k in $m[$field].Keys){$row[$field]=$m[$field][$k].Sample.RawValue}
  }
  [long]$working=0
  [long]$privateBytes=0
  foreach($processId in $set){
    try {
      $q=[System.Diagnostics.Process]::GetProcessById($processId)
      $working+=$q.WorkingSet64
      $privateBytes+=$q.PrivateMemorySize64
      $q.Dispose()
    }catch{}
  }
  $row["Working Set"]=$working
  $row["Private Bytes"]=$privateBytes
  [Console]::WriteLine((ConvertTo-Json -InputObject $row -Compress))
  Start-Sleep -Milliseconds 91
}
`;
module.exports=async function sampleMemory(page,out){
  if(!out||process.platform!=='win32')throw Error('显存记录需要 Windows 和输出目录');
  const browser=page.context().browser(),cdp=await browser.newBrowserCDPSession();
  const info=await cdp.send('SystemInfo.getProcessInfo'),system=await cdp.send('SystemInfo.getInfo');
  const processes=info.processInfo.map(({type,id})=>({type,id})).filter(q=>Number.isSafeInteger(q.id)&&q.id>0);
  await cdp.detach();
  if(!processes.some(q=>q.type.toLowerCase()==='gpu'))throw Error('没有找到当前测试的图形进程');
  const log={date:new Date().toISOString(),browser:browser.version(),gpu:system.gpu.devices,processes,samples:[],events:[]};
  const clock=()=>Date.now();
  const prog=spawn('powershell.exe',['-NoProfile','-NonInteractive','-WindowStyle','Hidden','-Command',sample],{
    windowsHide:true,env:{...process.env,DESKTOPIA_QA_IDS:processes.map(q=>q.id).join(','),DESKTOPIA_QA_OWNER:String(process.pid)}
  });
  let pending='',errors='',closed=false;
  prog.stderr.on('data',p=>{errors+=p.toString('utf8');});
  prog.on('error',e=>{errors+=e.message;});
  prog.on('close',()=>{closed=true;});
  prog.stdout.on('data',p=>{
    pending+=p.toString('utf8');
    const lines=pending.split(/\r?\n/);pending=lines.pop();
    for(const s of lines)if(s.trim()){
      try{log.samples.push(JSON.parse(s));}catch{errors+=s;}
    }
  });
  page.on('console',entry=>{
    const s=entry.text();
    if(!s.startsWith('PLAYTEST '))return;
    const at=clock();
    if(s.startsWith('PLAYTEST 取景 '))log.events.push({at,...JSON.parse(s.slice('PLAYTEST 取景 '.length))});
    else log.events.push({at,notice:s.slice(9,512)});
  });
  return ()=>{
    if(!closed)prog.kill();
    log.errors=errors.slice(0,600);
    fs.writeFileSync(path.join(out,'memory.json'),JSON.stringify(log));
    if(!log.samples.length)console.warn('本次没有拿到硬件计数器',log.errors);
  };
};
