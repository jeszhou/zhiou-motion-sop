import './koubo-to-corner/motion.js';
import './split-stage.js';
import {options} from './options.mjs';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {statSync, existsSync} from 'node:fs';
import {resolve, extname} from 'node:path';

const {width, height, fps, scene, paint} = globalThis.Stage;
const children = [];
function ff(args, stdio) {
  const proc = spawn('ffmpeg',['-nostdin','-v','error','-n', ...args],{stdio});
  proc.done = new Promise(resolve => {
    proc.on('error', () => resolve(1));
    proc.on('close', code => resolve(code));
  });
  children.push(proc);
  return proc;
}

function local(file) {
  if (file === undefined) return [];
  if (!file || /^[a-z]+:\/\//i.test(file)) throw Error('素材限本地文件');
  const path = resolve(file);
  if (!['.mp4','.mov'].includes(extname(path).toLowerCase()) || !statSync(path).isFile())
    throw Error('素材必须是本地 MP4 或 MOV 文件');
  return ['-protocol_whitelist','file,pipe','-f','mov','-i', path];
}

async function* readFrames(input, duration) {
  const filter = 'fps='+fps+',scale='+width+':'+height+':force_original_aspect_ratio=decrease,pad='+
    width+':'+height+':(ow-iw)/2:(oh-ih)/2,format=rgb24';
  const reader = ff([...input,'-t',String(duration),'-map','0:v:0','-vf',filter,'-f','rawvideo','pipe:1'],
    ['ignore','pipe','inherit']);
  const frame = Buffer.alloc(width*height*3);
  let pos=0;
  for await (const chunk of reader.stdout) {
    let start=0;
    while (start<chunk.length) {
      const n = Math.min(frame.length-pos,chunk.length-start);
      chunk.copy(frame,pos,start,start+n);
      start+=n;
      pos+=n;
      if (pos===frame.length) {
        yield frame;
        pos=0;
      }
    }
  }
  if (await reader.done !== 0 || pos) throw Error('读视频帧失败');
}

async function render(){
  const {out, layout, duration, at, voice, screen, encoder = 'libx264'} = options(true);
  if (!out || extname(out).toLowerCase()!=='.mp4' || existsSync(out))
    throw Error('请用 --out 指定一个不存在的 .mp4 文件');
  if (!['h264_videotoolbox','libx264'].includes(encoder)) throw Error('未知编码器');
  const a=local(voice), b=local(screen);
  const left=voice && readFrames(a,duration);
  const right=screen && readFrames(b,duration);
  const sound = voice ? [...a,'-map','0:v:0','-map','1:a:0?','-c:a','aac'] : ['-an'];
  const quality = encoder==='libx264' ? ['-crf','18','-preset','veryfast'] : ['-b:v','4M'];
  const writer=ff(['-f','rawvideo','-pix_fmt','rgba','-s',width+'x'+height,'-r',String(fps),'-i','pipe:0',
    ...sound,'-map_metadata','-1','-map_metadata:s','-1','-map_chapters','-1','-t',String(duration),
    '-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-color_range','tv',
    '-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
    '-c:v',encoder,...quality,
    '-bsf:v','h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1:video_full_range_flag=0',
    '-movflags','+faststart',resolve(out)],['pipe','ignore','inherit']);
  writer.stdin.on('error',()=>{});
  const count=Math.round(duration*fps);
  for (let i=0; i<count; i++) {
    const [one,two] = await Promise.all([left?.next(),right?.next()]);
    if (one?.done || two?.done) throw Error('素材太短。请缩短 --duration，另取输出名重试');
    const pixels = paint(scene(i/fps,layout,at),Buffer.alloc(width*height*4),one?.value,two?.value);
    if (writer.stdin.destroyed) throw Error('编码器退出，请检查 FFmpeg');
    if (!writer.stdin.write(pixels)) await once(writer.stdin,'drain');
  }
  writer.stdin.end();
  if (await writer.done !== 0) throw Error('未完成编码');
  console.log(out, width+'×'+height, count+' 帧', encoder);
}
try { await render(); }
catch (e) { console.error(e.message); process.exitCode=1; }
finally { for (const c of children) if (c.exitCode===null) c.kill(); }
