// 把流程图动画.html 渲成视频。只用 Node 自带功能、本机 Chrome 和 FFmpeg，不联网。
//   看几张    node 出片.mjs --stills 静帧 0 60 200       后面写第几帧，共 506 帧
//   出视频    node 出片.mjs --out 我的流程图动画.mp4
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {accessSync, constants, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {homedir, tmpdir} from 'node:os';
import {delimiter, dirname, join, resolve} from 'node:path';

const SUB = 8;            // 动得快的帧连拍 8 张取平均，做出很轻的拖影，跨度只有 1/240 秒，再长会晕
const fail = t => { throw Error(t); };
const [mode, name, ...picks] = process.argv.slice(2);
const chrome = () => {
  const list = [process.env.CHROME_PATH];
  for (const b of ['/Applications', join(homedir(), 'Applications')]) for (const n of ['Google Chrome', 'Chromium']) list.push(join(b, n + '.app/Contents/MacOS', n));
  for (const b of (process.env.PATH ?? '').split(delimiter)) for (const n of ['google-chrome', 'chromium']) list.push(join(b, n));
  return list.find(f => { try { accessSync(f, constants.X_OK); return true; } catch { return false; } }) ?? fail('没找到 Chrome，可用 CHROME_PATH 指明位置');
};

async function main() {
  if (!['--stills', '--out'].includes(mode) || !name) fail('用法：node 出片.mjs --out 名字.mp4，或 --stills 文件夹 帧号…');
  const target = resolve(name);
  if (existsSync(target)) fail('已经有同名文件，换个名字，不会覆盖：' + target);
  const work = mkdtempSync(join(tmpdir(), 'flow-'));
  const child = spawn(chrome(), ['--headless', '--remote-debugging-pipe', '--user-data-dir=' + work, '--no-first-run', '--disable-extensions', '--disable-background-networking',
    '--hide-scrollbars', '--force-color-profile=srgb', '--host-resolver-rules=MAP * ~NOTFOUND', 'about:blank'], {stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe']});
  const tx = child.stdio[3], waiting = new Map(), closed = new Promise(r => { child.once('close', r); child.once('error', r); });
  let id = 0, buf = '', dead = false, ff;
  const down = () => { dead = true; for (const w of waiting.values()) w.no(Error('Chrome 中途退出了')); waiting.clear(); };
  child.once('exit', down); child.once('error', down); tx.on('error', down);
  child.stdio[4].setEncoding('utf8').on('data', d => {
    buf += d;
    for (let e; (e = buf.indexOf('\0')) >= 0;) {
      const m = JSON.parse(buf.slice(0, e)); buf = buf.slice(e + 1);
      const w = waiting.get(m.id); waiting.delete(m.id);
      if (w) m.error ? w.no(Error(m.error.message)) : w.ok(m.result);
    }
  });
  const send = (method, params = {}, sessionId) => new Promise((ok, no) => {
    if (dead) return no(Error('Chrome 没有启动成功'));
    waiting.set(++id, {ok, no}); tx.write(JSON.stringify({id, method, params, sessionId}) + '\0');
  });
  try {
    const {targetId} = await send('Target.createTarget', {url: 'about:blank'});
    const {sessionId} = await send('Target.attachToTarget', {targetId, flatten: true});
    const run = async code => {
      const r = await send('Runtime.evaluate', {expression: code, awaitPromise: true, returnByValue: true}, sessionId);
      if (r.exceptionDetails) fail('画面出错：' + (r.exceptionDetails.exception?.description ?? r.exceptionDetails.text));
      return r.result.value;
    };
    await send('Emulation.setDeviceMetricsOverride', {width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false}, sessionId);
    await send('Page.navigate', {url: new URL('流程图动画.html', import.meta.url).href + '#export'}, sessionId);
    for (let i = 0; !await run('!!window.ok'); i++) { if (i > 100) fail('动画网页没打开'); await new Promise(r => setTimeout(r, 50)); }
    const shot = async n => { await run(`frame(${n})`); return Buffer.from((await send('Page.captureScreenshot', {format: 'jpeg', quality: 97}, sessionId)).data, 'base64'); };
    if (mode === '--stills') {
      mkdirSync(target, {recursive: true});
      for (const n of picks.map(Number)) writeFileSync(join(target, String(n).padStart(3, '0') + '.jpg'), await shot(n));
      return console.log('静帧在 ' + target);
    }
    const total = await run('FRAMES');
    mkdirSync(dirname(target), {recursive: true});
    ff = spawn('ffmpeg', ['-v', 'error', '-nostdin', '-n', '-f', 'image2pipe', '-framerate', String(30 * SUB), '-c:v', 'mjpeg', '-i', 'pipe:0', '-an',
      '-vf', `tmix=frames=${SUB},select='eq(mod(n,${SUB}),${SUB - 1})',setpts=N/30/TB,scale=in_color_matrix=bt601:in_range=pc:out_color_matrix=bt709:out_range=tv,format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv`,
      '-r', '30', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '17', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-map_metadata', '-1', '-movflags', '+faststart', target], {stdio: ['pipe', 'ignore', 'inherit']});
    const ended = new Promise(r => { ff.once('close', r); ff.once('error', () => r(-1)); });
    ff.stdin.on('error', () => {});
    for (let n = 0; n < total; n++) {
      const speed = await run(`(()=>{const a=pos(FROM+${n}/30-1/120),b=pos(FROM+${n}/30+1/120);return Math.max(0,...a.map((x,i)=>Math.abs(x-b[i])).filter(v=>v<400))})()`);
      let last;
      for (let i = 0; i < SUB; i++) {
        if (!last || speed > 10) last = await shot(n + ((i + .5) / SUB - .5) / 8 * (speed > 10));
        if (ff.exitCode !== null || ff.stdin.destroyed) fail('视频编码中断了，请检查 FFmpeg 和硬盘空间');
        if (!ff.stdin.write(last)) await Promise.race([once(ff.stdin, 'drain'), ended]);
      }
      if ((n + 1) % 100 === 0) console.log('画好 ' + (n + 1) + ' / ' + total + ' 帧');
    }
    ff.stdin.end();
    if (await ended !== 0) fail('视频没有编码完');
    console.log('完成 ' + target);
  } finally {
    if (ff && ff.exitCode === null) ff.kill();
    if (!dead) await send('Browser.close').catch(() => {});
    await closed; rmSync(work, {recursive: true, force: true, maxRetries: 5, retryDelay: 200});
  }
}
main().catch(e => { console.error('没有完成。' + e.message); process.exitCode = 1; });
