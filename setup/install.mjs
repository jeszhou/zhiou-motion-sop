import fs from 'node:fs';
import path from 'node:path';
import {homedir} from 'node:os';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../',import.meta.url));
const home = homedir();
const name = 'zhiou-motion';
const bin = (process.env.PATH || '').split(path.delimiter).filter(path.isAbsolute);
function has(tool) {
  const suffixes = process.platform === 'win32' ? ['.exe','.cmd','.bat'] : [''];
  return bin.some(p=>suffixes.some(ext=>{
    const f=path.join(p,tool+ext);
    try {
      fs.accessSync(f,fs.constants.X_OK);
      return fs.statSync(f).isFile();
    } catch {return false;}
  }));
}
function stat(p) {
  return fs.lstatSync(p,{throwIfNoEntry:false});
}
function inspect(p) {
  if (!path.isAbsolute(p)) throw Error('请检查工具目录是否为绝对路径');
  const full=path.resolve(p);
  let current=path.parse(full).root;
  for (const part of full.slice(current.length).split(path.sep)) {
    current=path.join(current,part);
    const s=stat(current);
    if (s?.isSymbolicLink()) throw Error('发现链接，已跳过 '+current);
    if (s && current!==full && !s.isDirectory()) throw Error('目录被文件占用 '+current);
  }
  return stat(full);
}
function sha(bytes) {return createHash('sha256').update(bytes).digest('hex');}
function read(base,relative) {
  const f=path.join(base,relative);
  if (!inspect(f)?.isFile()) throw Error('未找到文件 '+relative);
  return fs.readFileSync(f);
}
function packageFiles() {
  const manifest=JSON.parse(read(root,'setup/files.json').toString('utf8'));
  const files=new Map();
  for (const [file,hash] of Object.entries(manifest)) {
    if (!/^[\p{L}\p{N}_.\-/]+$/u.test(file) || file.split('/').some(p=>!p || p.startsWith('.')))
      throw Error('文件清单存在无效路径');
    const bytes=read(root,file);
    if (sha(bytes)!==hash) throw Error('文件与清单不符 '+file+'。请用完整的新副本重试');
    files.set(file,bytes);
  }
  if (!files.has('SKILL.md') || !files.has('README.md')) throw Error('文件清单不完整');
  return files;
}
function install(dest,files) {
  const s=inspect(dest);
  if (s) {
    if (s.isDirectory() && [...files].every(([k,b])=>inspect(path.join(dest,k))?.isFile() &&
          read(dest,k).equals(b))) {
      console.log('当前内容已就位，无需重复安装。',dest);
      return;
    }
    throw Error('同名内容已存在，完整保留。请另选独立的工具环境或直接打开解压包。');
  }
  fs.mkdirSync(path.dirname(dest),{recursive:true});
  fs.mkdirSync(dest);
  try {
    // 最后写入工具入口，避免中途中断造成残缺技能被正常加载。
    const names=[...files.keys()].filter(k=>k!=='SKILL.md').concat('SKILL.md');
    for (const key of names) {
      const out=path.join(dest,key);
      inspect(out);
      fs.mkdirSync(path.dirname(out),{recursive:true});
      fs.writeFileSync(out,files.get(key),{flag:'wx'});
      if (!read(dest,key).equals(files.get(key))) throw Error('写入校验失败 '+key);
    }
  } catch (error) {
    throw Error('安装中断，已保留现场。请先检查磁盘空间和权限，将不完整目录备份到其他位置再试。'+error.message);
  }
  console.log('已写入并核对',dest);
}

function main() {
  if (Number(process.versions.node.split('.')[0])<18) throw Error('需要 Node.js 18 或更新版');
  const files=packageFiles();
  const claude=process.env.CLAUDE_CONFIG_DIR || path.join(home,'.claude');
  const codex=process.env.CODEX_HOME || path.join(home,'.codex');
  const list=[
    ['Claude Code','claude',claude,path.join(claude,'skills',name)],
    ['Codex','codex',codex,path.join(home,'.agents','skills',name)]
  ];
  let targets=0, failed=0;
  for (const [label,cmd,config,dest] of list) {
    try {
      if (!has(cmd) && !stat(config)) continue;
      targets++;
      console.log(label,'→',dest);
      const dir=inspect(config);
      if (dir && !dir.isDirectory()) throw Error('配置目录被文件占用');
      if (cmd==='codex') {
        const legacy=new Set([codex,path.join(home,'.codex')]);
        for (const base of legacy) {
          const other=path.join(base,'skills',name);
          if (other!==dest && inspect(other)) throw Error('检测到原有同名技能，保留它并跳过安装。'+other);
        }
      }
      install(dest,files);
    } catch(error) {
      failed++;
      console.error(label,'未安装。',error.message);
    }
  }
  if (!targets) {
    console.error('未检测到 Claude Code 或 Codex。请先打开已安装的工具完成初始化，再重试。');
    process.exitCode=1;
  }
  if (failed) process.exitCode=1;
  if (targets>failed) console.log('请重启对应工具或新开会话，确认技能列表中能找到 zhiou-motion。');
  if (!has('ffmpeg') || !has('ffprobe')) console.log('缺少 FFmpeg 或 ffprobe，视频处理暂不可用。');
  if (!has('python3') && !has('python')) console.log('未找到 Python，检查脚本需要 Python 3.9 或更新版。');
  console.log('打开示例',path.join(root,'examples','三十秒示例','成片.mp4'));
  console.log('安装仅处理本机文件。缺依赖时请查看 README，不会自动下载。');
}
try {main();}
catch (e) {console.error('未完成安装。请检查解压是否完整和目录权限。',e.message); process.exitCode=1;}
