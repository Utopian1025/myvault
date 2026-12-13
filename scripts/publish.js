// 发布用的小脚本（只在 GitHub Actions 里跑）
//   node scripts/publish.js prepare <产物目录>   → release/ 里放好英文文件名的安装包、分块、notes.md、info.json
//   node scripts/publish.js manifest <各分块所在分支的提交号 JSON>  → 写 version.json
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const root = path.join(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const V = pkg.version;
const changelog = JSON.parse(fs.readFileSync(path.join(root, 'changelog.json'), 'utf8'));
const REL = path.join(root, 'release');
const PART = 15 * 1024 * 1024; // jsDelivr 单文件上限 20MB，切成 15MB 一块

function walk(d) { return fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)])); }
const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

const [cmd, arg] = process.argv.slice(2);
if (cmd === 'prepare') {
  fs.mkdirSync(path.join(REL, 'parts'), { recursive: true });
  const files = walk(arg);
  const exe = files.find((f) => path.basename(f) === `Desktopia-Setup-${V}.exe`);
  const macs = files.filter(f => f.endsWith('.dmg'));
  const info = { version: V };
  if (exe) {
    const buf = fs.readFileSync(exe), name = `Desktopia-Setup-${V}.exe`;
    fs.writeFileSync(path.join(REL, name), buf);
    fs.writeFileSync(path.join(REL, 'Desktopia-Setup.exe'), buf); // 固定名字：README 里的“最新版”链接一直有效
    const parts = [];
    for (let i = 0, k = 0; i < buf.length; i += PART, k++) { const p = `${name}.${String(k).padStart(3, '0')}`; fs.writeFileSync(path.join(REL, 'parts', p), buf.subarray(i, i + PART)); parts.push(p); }
    info.win = { name, asset: name, size: buf.length, sha256: sha(buf), parts };
  }
  if (macs.length) {
    info.macByArch = {};
    for (const arch of ['arm64','x64']) {
      const name = `Desktopia-${V}-${arch}.dmg`, src = macs.find(f => path.basename(f) === name);
      if (!src) throw new Error('缺少 Mac 安装包 '+name);
      const buf = fs.readFileSync(src);
      fs.writeFileSync(path.join(REL, name), buf);
      info.macByArch[arch] = { name, asset: name, arch, size: buf.length, sha256: sha(buf) };
    }
    // 老验收版会检查 arch，只向兼容的设备提供更新。
    info.mac = info.macByArch.arm64;
  }
  fs.writeFileSync(path.join(REL, 'info.json'), JSON.stringify(info, null, 2));
  const cur = changelog.find((c) => c.version === V) || { notes: [] };
  const repo = process.env.GITHUB_REPOSITORY || 'Utopian1025/myvault';
  const gh = (f) => `https://github.com/${repo}/releases/download/v${V}/${f}`;
  fs.writeFileSync(path.join(REL, 'notes.md'), [
    `## ${cur.title || 'Desktopia 桌面乌托邦 v' + V}`, '', ...(cur.notes || []).map((n) => `- ${n}`), '',
    '### 下载', '',
    '| | Windows |', '|---|---|',
    `| GitHub | [安装包](${gh('Desktopia-Setup-' + V + '.exe')}) |`,
    `| 国内加速 1 | [安装包](https://gh-proxy.com/${gh('Desktopia-Setup-' + V + '.exe')}) |`,
    `| 国内加速 2 | [安装包](https://ghfast.top/${gh('Desktopia-Setup-' + V + '.exe')}) |`,
    '', 'Windows 用户可在应用内检查更新。',
    ...(info.macByArch ? [
      '', '### macOS 体验版',
      '', `[Apple 芯片（M 系列）](${gh(info.macByArch.arm64.name)}) · [Intel 芯片](${gh(info.macByArch.x64.name)})`,
      '', '两个磁盘映像均使用本地临时签名，未经 Apple 公证。macOS 可能会阻止打开。Apple 芯片版在构建机上验证了启动和存档，Intel 版仅验证架构、签名和映像。',
    ] : []),
  ].join('\n'));
  console.log(JSON.stringify(info));
} else if (cmd === 'manifest') {
  const info = JSON.parse(fs.readFileSync(path.join(REL, 'info.json'), 'utf8'));
  const refs = JSON.parse(arg || '{}'); // { "Desktopia-Setup-x.exe.000": "<sha>", ... }
  if (info.win) info.win.parts = info.win.parts.map(p => {
    if(!/^[a-f0-9]{40}$/.test(refs[p] || ''))throw new Error('缺少安装包分块 '+p);
    return {file:p,ref:refs[p]};
  });
  const cur = changelog.find((c) => c.version === V) || {};
  const out = {
    version: V, date: cur.date || new Date().toISOString().slice(0, 10), title: cur.title || '', notes: cur.notes || [],
    history: changelog, win: info.win, mac: info.mac, macByArch: info.macByArch,
  };
  fs.writeFileSync(path.join(root, 'version.json'), JSON.stringify(out, null, 2) + '\n');
  console.log('version.json ->', V);
}
