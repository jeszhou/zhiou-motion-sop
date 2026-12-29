// 照排片表出整条片子。只用 Node 自带功能、本机 Chrome 和 FFmpeg，不下载、不联网。
//   看每一幕    node engine/film.mjs 排片表.json --stills 静帧文件夹
//   出整条      node engine/film.mjs 排片表.json --out 成片.mp4
//   只出一段    node engine/film.mjs 排片表.json --out 一段.mp4 --from 6 --to 12
import {spawn, spawnSync} from 'node:child_process';
import {once} from 'node:events';
import {accessSync, constants, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync} from 'node:fs';
import {homedir, tmpdir} from 'node:os';
import {delimiter, dirname, extname, join, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {parseArgs} from 'node:util';

const FPS = 30, BATCH = 20;                         // 每 20 秒抽一批帧，用完就清，长片也不占满硬盘
const SLOTS = {全屏: [0, 0], 角窗: [1, 1], 左右: [1, 2], 三图: [3, 3]};
const IMAGE = ['.png', '.jpg', '.jpeg', '.webp'], VIDEO = ['.mp4', '.mov'];
const fail = text => { throw Error(text); };

function probe(file) {
  const r = spawnSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', file], {encoding: 'utf8'});
  if (r.error) fail('找不到 ffprobe，请先装好 FFmpeg');
  if (r.status) fail('读不了这个视频 ' + file);
  const d = JSON.parse(r.stdout), v = d.streams.find(s => s.codec_type === 'video');
  if (!v) fail('没有画面 ' + file);
  if (['arib-std-b67', 'smpte2084'].includes(v.color_transfer)) fail('这是 HDR 视频，直接用会偏色。请先在剪辑软件里导出成 SDR：' + file);
  return {length: Number(v.duration ?? d.format.duration), audio: d.streams.some(s => s.codec_type === 'audio'),
    matrix: v.color_space && v.color_space !== 'unknown' ? null : v.height >= 720 ? 'bt709' : 'bt601'};
}

function readCaptions(file) {
  const sec = s => { const [h, m, x] = s.trim().replace(',', '.').split(':'); return h * 3600 + m * 60 + Number(x); };
  return readFileSync(file, 'utf8').replace(/^\uFEFF/, '').trim().split(/\r?\n[ \t]*\r?\n/).map((block, n) => {
    const lines = block.trim().split(/\r?\n/), i = lines.findIndex(l => l.includes('-->'));
    if (i < 0) fail('字幕第 ' + (n + 1) + ' 条没有时间');
    const [a, b] = lines[i].split('-->').map(sec);
    if (!(a < b)) fail('字幕第 ' + (n + 1) + ' 条的起止时间不对');
    return {id: i ? lines[0].trim() : String(n + 1), a, b, text: lines.slice(i + 1).join(' ')};
  });
}

function readPlan(file) {
  const base = dirname(resolve(file));
  let raw;
  try { raw = JSON.parse(readFileSync(file, 'utf8')); } catch (e) { fail('排片表读不了：' + e.message); }
  const local = (name, kinds) => {
    const p = resolve(base, name);
    if (!kinds.includes(extname(p).toLowerCase())) fail('只支持 ' + kinds.join(' ') + '：' + name);
    if (!existsSync(p) || !statSync(p).isFile()) fail('找不到素材 ' + name);
    return p;
  };
  const captions = raw.字幕 ? readCaptions(local(raw.字幕, ['.srt'])) : [];
  // 时间可以写秒数，也可以写字幕句号：#3 是第 3 句开始，#3.end 是它结束，还能写 #3+0.4
  const time = v => {
    if (typeof v === 'number') return v;
    const m = /^#(\d+)(\.end)?([+-][\d.]+)?$/.exec(String(v).replace(/\s/g, ''));
    if (!m) fail('看不懂这个时间：' + v + '。写秒数，或写 #3、#3.end、#3+0.4');
    const c = captions.find(x => x.id === m[1]) ?? fail('字幕里没有第 ' + m[1] + ' 句');
    return (m[2] ? c.b : c.a) + Number(m[3] ?? 0);
  };
  const voice = raw.口播 ? {file: local(raw.口播, VIDEO)} : null;
  if (voice) Object.assign(voice, probe(voice.file));
  const length = raw.总长 ?? voice?.length ?? fail('没有口播时，请写「总长」多少秒');
  if (!(length > 0)) fail('「总长」要大于 0');
  if (voice && length > voice.length + .1) fail('总长 ' + length + ' 秒，比口播 ' + voice.length.toFixed(1) + ' 秒还长');
  if (captions.length && captions.at(-1).b > length + .1) fail('字幕比片子长，请核对是不是同一版口播');

  if (!raw.画面?.length) fail('排片表里没有「画面」');
  const scenes = raw.画面.map((s, i) => {
    const at = '第 ' + (i + 1) + ' 幕';
    const need = SLOTS[s.版式] ?? fail(at + '的版式只能选 ' + Object.keys(SLOTS).join('、'));
    const items = (s.素材 ?? []).map(x => {
      if (x.占位) return {hold: x.占位, note: x.说明};
      if (!x.文件) fail(at + '的素材要写「文件」或「占位」');
      const f = local(x.文件, [...IMAGE, ...VIDEO]);
      return IMAGE.includes(extname(f).toLowerCase()) ? {still: pathToFileURL(f).href, note: x.说明}
        : {video: f, ...probe(f), start: x.从第几秒放 ?? 0, note: x.说明};
    });
    if (items.length < need[0] || items.length > need[1]) fail(at + '「' + s.版式 + '」要放 ' + [...new Set(need)].join(' 到 ') + ' 个素材，现在是 ' + items.length + ' 个');
    const points = s.要点 ?? [];
    if (points.length && s.版式 !== '角窗') fail(at + '：「要点」只能用在角窗');
    if (points.length > 3) fail(at + '：「要点」最多 3 条');
    return {from: time(s.从), layout: s.版式, title: s.标题, points, items};
  });
  if (scenes[0].from !== 0) fail('第 1 幕要从 0 开始');
  scenes.forEach((s, i) => {
    s.to = scenes[i + 1]?.from ?? length;
    if (s.to - s.from < 1) fail('第 ' + (i + 1) + ' 幕不到 1 秒，换画面都来不及，请检查时间');
    for (const x of s.items) if (x.video) {
      if (x.start >= x.length) fail('第 ' + (i + 1) + ' 幕的录屏没有第 ' + x.start + ' 秒');
      if (x.length - x.start < s.to - s.from - .1) console.log('提示：第 ' + (i + 1) + ' 幕的录屏比这一幕短，放完会停在最后一帧');
    }
  });
  const c = raw.外观 ?? {};
  const look = {bg: c.背景 ?? '#F4F5F7', card: c.卡片 ?? '#FFFFFF', ink: c.文字 ?? '#20242B', accent: c.强调 ?? '#2F6FED', line: c.边线 ?? '#D5D8DE',
    capbg: c.字幕底 ?? '#20242BDD', capink: c.字幕字 ?? '#FFFFFF', font: c.字体 ?? '"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif'};
  return {fps: FPS, length, voice, voiceX: raw.人物左右位置 ?? '50%', captions, scenes, look};
}

function findChrome() {
  const list = [process.env.CHROME_PATH];
  for (const b of ['/Applications', join(homedir(), 'Applications')]) for (const n of ['Google Chrome', 'Chromium']) list.push(join(b, n + '.app/Contents/MacOS', n));
  for (const b of [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA]) if (b) list.push(join(b, 'Google/Chrome/Application/chrome.exe'));
  for (const b of (process.env.PATH ?? '').split(delimiter)) for (const n of ['google-chrome', 'chromium', 'chromium-browser']) list.push(join(b, n));
  return list.find(f => { try { accessSync(f, constants.X_OK); return true; } catch { return false; } }) ?? fail('没找到 Chrome。装好后再试，或用 CHROME_PATH 指明位置');
}

// 用本机管道控制一个单独的 Chrome，不开端口，也不碰你正在用的窗口。
async function openStage(work) {
  const child = spawn(findChrome(), ['--headless', '--remote-debugging-pipe', '--user-data-dir=' + join(work, 'chrome'), '--no-first-run', '--no-default-browser-check',
    '--disable-extensions', '--disable-background-networking', '--disable-component-update', '--mute-audio', '--hide-scrollbars', '--force-color-profile=srgb',
    '--host-resolver-rules=MAP * ~NOTFOUND', 'about:blank'], {stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe']});
  const [tx, rx] = [child.stdio[3], child.stdio[4]], waiting = new Map(), closed = new Promise(r => { child.once('close', r); child.once('error', r); });
  let id = 0, buffer = '', dead = false;
  const down = () => { dead = true; for (const w of waiting.values()) w.no(Error('Chrome 中途退出了')); waiting.clear(); };
  child.once('exit', down); child.once('error', down); tx.on('error', down);
  rx.setEncoding('utf8').on('data', d => {
    buffer += d;
    for (let e; (e = buffer.indexOf('\0')) >= 0;) {
      const m = JSON.parse(buffer.slice(0, e)); buffer = buffer.slice(e + 1);
      const w = waiting.get(m.id); if (!w) continue;
      waiting.delete(m.id); m.error ? w.no(Error(m.error.message)) : w.ok(m.result);
    }
  });
  const send = (method, params = {}, sessionId) => new Promise((ok, no) => {
    if (dead) return no(Error('Chrome 没有启动成功'));
    waiting.set(++id, {ok, no}); tx.write(JSON.stringify({id, method, params, sessionId}) + '\0');
  });
  const close = async () => { if (!dead) await send('Browser.close').catch(() => {}); await closed; };
  try {
    const {targetId} = await send('Target.createTarget', {url: 'about:blank'});
    const {sessionId} = await send('Target.attachToTarget', {targetId, flatten: true});
    const page = (m, p) => send(m, p, sessionId);
    const run = async code => {
      const r = await page('Runtime.evaluate', {expression: code, awaitPromise: true, returnByValue: true});
      if (r.exceptionDetails) fail('画面出错：' + (r.exceptionDetails.exception?.description ?? r.exceptionDetails.text));
      return r.result.value;
    };
    await page('Emulation.setDeviceMetricsOverride', {width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false});
    await page('Page.navigate', {url: new URL('film.html', import.meta.url).href});
    for (let i = 0; !await run('document.readyState==="complete" && !!window.setup'); i++) { if (i > 100) fail('舞台网页没打开'); await new Promise(r => setTimeout(r, 50)); }
    const shot = async () => Buffer.from((await page('Page.captureScreenshot', {format: 'jpeg', quality: 97})).data, 'base64');
    return {run, shot, close};
  } catch (e) { await close(); throw e; }
}

// 把 [from, to) 这段用得到的视频抽成图片。
function extract(plan, from, to, work) {
  const dir = mkdtempSync(join(work, 'frames-'));
  const pull = (name, v, start, seek, seconds) => {
    const d = join(dir, name); mkdirSync(d);
    const inm = v.matrix ? 'in_color_matrix=' + v.matrix + ':' : '';
    const r = spawnSync('ffmpeg', ['-v', 'error', '-nostdin', '-ss', String(Math.max(0, seek)), '-i', v.file ?? v.video, '-t', String(seconds), '-an',
      '-vf', `fps=${FPS},scale=w='min(1920,iw)':h=-2:${inm}out_color_matrix=bt601:out_range=pc,format=yuvj444p`, '-q:v', '2', join(d, '%06d.jpg')], {stdio: ['ignore', 'ignore', 'inherit']});
    const count = readdirSync(d).length;
    if (r.status || !count) fail('抽不出画面：' + (v.file ?? v.video));
    return {dir: pathToFileURL(d).href, count, start};
  };
  const chunk = {items: {}};
  if (plan.voice) chunk.voice = pull('voice', plan.voice, from, from, to - from + 1 / FPS);
  plan.scenes.forEach((s, i) => s.items.forEach((x, j) => {
    const a = Math.max(from, s.from), b = Math.min(to, s.to + .3);      // 多留 0.3 秒给退场
    if (!x.video || a >= b) return;
    const last = x.length - 2 / FPS, seek = Math.min(last, x.start + a - s.from);
    chunk.items[i + '-' + j] = pull(i + '-' + j, x, a, seek, b - a + 1 / FPS);
  }));
  return {chunk, clear: () => rmSync(dir, {recursive: true, force: true})};
}

async function main() {
  const {values: o, positionals} = parseArgs({allowPositionals: true, options: Object.fromEntries(['out', 'stills', 'from', 'to', 'encoder'].map(k => [k, {type: 'string'}]))});
  if (positionals.length !== 1 || !o.out === !o.stills) fail('用法：node engine/film.mjs 排片表.json --out 成片.mp4，或把 --out 换成 --stills 静帧文件夹');
  const target = resolve(o.out ?? o.stills);
  if (existsSync(target)) fail('已经有同名文件，换个名字再来，不会覆盖：' + target);
  if (o.out && extname(target).toLowerCase() !== '.mp4') fail('--out 要以 .mp4 结尾');
  const encoder = o.encoder ?? 'libx264';
  if (!['libx264', 'h264_videotoolbox'].includes(encoder)) fail('--encoder 只能选 libx264 或 h264_videotoolbox');
  const plan = readPlan(positionals[0]);
  const from = Number(o.from ?? 0), to = Math.min(plan.length, Number(o.to ?? plan.length));
  if (!(from >= 0 && from < to)) fail('--from 和 --to 不对');

  const work = mkdtempSync(join(tmpdir(), 'zhiou-film-'));
  let stage, ff;
  try {
    stage = await openStage(work);
    const names = await stage.run('LAYOUT_NAMES.join()');
    if (names !== Object.keys(SLOTS).join()) fail('film.js 和 film.mjs 里的版式对不上');
    const long = await stage.run(`setup(${JSON.stringify(plan)})`);
    if (long.length) fail('这些字太长，画面放不下，请改短：\n  ' + long.join('\n  '));

    if (o.stills) {
      mkdirSync(target, {recursive: true});
      for (const [i, s] of plan.scenes.entries()) {
        const t = Math.floor((s.from + s.to) / 2 * FPS) / FPS, x = extract(plan, t, t + 1 / FPS, work);
        await stage.run(`render(${t},${JSON.stringify(x.chunk)})`);
        writeFileSync(join(target, String(i + 1).padStart(2, '0') + '-' + s.layout + '-' + t.toFixed(1) + '秒.jpg'), await stage.shot());
        x.clear();
      }
      console.log('每一幕出了一张，共 ' + plan.scenes.length + ' 张：' + target);
      return;
    }

    const first = Math.round(from * FPS), last = Math.round(to * FPS), sound = plan.voice?.audio;
    ff = spawn('ffmpeg', ['-v', 'error', '-nostdin', '-n', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', 'pipe:0',
      ...(sound ? ['-ss', String(first / FPS), '-i', plan.voice.file, '-map', '0:v:0', '-map', '1:a:0', '-c:a', 'aac', '-b:a', '192k'] : ['-an']),
      '-t', String((last - first) / FPS), '-map_metadata', '-1', '-vf', 'scale=in_color_matrix=bt601:in_range=pc:out_color_matrix=bt709:out_range=tv,format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv',
      '-c:v', encoder, ...(encoder === 'libx264' ? ['-preset', 'veryfast', '-crf', '17'] : ['-b:v', '14M']),
      '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-movflags', '+faststart', target], {stdio: ['pipe', 'ignore', 'inherit']});
    const ended = new Promise(r => { ff.once('close', r); ff.once('error', () => r(-1)); });
    ff.stdin.on('error', () => {});
    for (let a = first; a < last; a += BATCH * FPS) {
      const b = Math.min(last, a + BATCH * FPS), x = extract(plan, a / FPS, b / FPS, work);
      for (let n = a; n < b; n++) {
        await stage.run(`render(${n / FPS},${JSON.stringify(x.chunk)})`);
        if (ff.exitCode !== null || ff.stdin.destroyed) fail('视频编码中断了，请检查 FFmpeg 和硬盘空间');
        if (!ff.stdin.write(await stage.shot())) await Promise.race([once(ff.stdin, 'drain'), ended]);
      }
      x.clear();
      console.log('画好 ' + (b - first) + ' / ' + (last - first) + ' 帧');
    }
    ff.stdin.end();
    if (await ended !== 0) fail('视频没有编码完');
    console.log('完成 ' + target + '　' + ((last - first) / FPS).toFixed(1) + ' 秒　1920×1080　' + (sound ? '带口播声音' : '无声'));
  } finally {
    if (ff && ff.exitCode === null) ff.kill();
    await stage?.close();
    rmSync(work, {recursive: true, force: true, maxRetries: 5, retryDelay: 200});
  }
}
main().catch(e => { console.error('没有完成。' + e.message); process.exitCode = 1; });
