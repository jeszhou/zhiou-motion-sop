const $ = id => document.getElementById(id);
const fields = ['title','label','items','at'];
const images = new Map();
let picture=null, animation=null, busy=false;
function read() {
  const items=$('items').value.split(/[,，]/).map(x=>x.trim());
  const title=$('title').value.trim(), label=$('label').value.trim(), at=Number($('at').value);
  if (!title || !label || items.length!==3 || items.some(x=>!x || x.length>8) || !(at>=1 && at<=4)){
    throw Error('请填两个标题、三项内容（每项 1 到 8 字）和 1 到 4 秒之间的切换时间。');
  }
  return {title,label,items,at};
}
function render(id,t,topic,photo) {
  const canvas=$(id), ctx=canvas.getContext('2d');
  if (!images.has(id)) images.set(id,ctx.createImageData(960,540));
  const image=images.get(id);
  const s=Stage.scene(t,'corner',topic.at);
  Stage.paint({...s,title:null,label:null,screen:{...s.screen,o:0}},image.data);
  ctx.putImageData(image,0,0);
  function text(label,x,y,max,size,alignment='left') {
    ctx.fillStyle='#292929';
    ctx.font='bold '+size+'px system-ui,sans-serif';
    ctx.textAlign=alignment;
    ctx.fillText(label,x,y,max);
  }
  ctx.save();
  ctx.globalAlpha=s.title.lines[0].o;
  text(topic.title,562,217+s.title.lines[0].dy/2,345,45);
  ctx.globalAlpha=s.label.lines[0].o;
  text(topic.title,47,108,150,24);
  ctx.restore();
  const b=s.screen;
  if (b.o>0) {
    ctx.save();
    ctx.globalAlpha=b.o;
    ctx.translate(b.x/2,b.y/2);
    ctx.fillStyle='#eee';
    ctx.fillRect(6,7,b.w/2-12,b.h/2-14);
    text(topic.label,34,70,634,36);
    const free = b.x - s.head.x - s.head.w;
    ctx.globalAlpha *= Math.max(0, Math.min(1,free/40));
    if (photo) {
      const scale=Math.min(642/photo.width,270/photo.height);
      const w=photo.width*scale,h=photo.height*scale;
      ctx.drawImage(photo,355-w/2,232-h/2,w,h);
    } else {
      topic.items.forEach((item,i)=>{
        const x=34+218*i;
        ctx.fillStyle='#fff';ctx.fillRect(x,112,199,220);
        text('0'+(i+1),x+22,161,158,20);
        text(item,x+99,247,178,32,'center');
      });
    }
    ctx.restore();
    const h=s.head;
    ctx.putImageData(image,0,0,Math.round(h.x/2),Math.round(h.y/2),Math.round(h.w/2),Math.round(h.h/2));
  }
}
function seek(t) {
  $('seek').value=t;
  $('clock').textContent=t.toFixed(2)+' / 6s';
  render('stage',t,read(),picture);
}
function pause(){
  cancelAnimationFrame(animation);
  animation=null;
  $('play').textContent='播放';
}
function refresh(t){
  if (busy) return;
  pause();
  try {seek(t);$('result').textContent='';}
  catch (e) {$('result').textContent=e.message;}
}
function resetPicture(){
  picture?.close();picture=null;
  $('pic').value='';
}
function use(topic) {
  if (busy) return;
  resetPicture();
  for (const k of fields) $(k).value=Array.isArray(topic[k])?topic[k].join('，'):topic[k];
  refresh(1);
}
function play(onEnd){
  const from = !onEnd && $('play').textContent==='继续' ? Number($('seek').value) : 0;
  pause();
  const start=performance.now()-from*1000;
  function tick(now) {
    const t=Math.min(6,Math.max(0,(now-start)/1000));
    seek(t);
    if (t<6) animation=requestAnimationFrame(tick);
    else {pause();onEnd?.();}
  }
  $('play').textContent='暂停';
  animation=requestAnimationFrame(tick);
}
function save(blob,name) {
  const link=document.createElement('a');
  link.href=URL.createObjectURL(blob);
  link.download=name;
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}
function lock(value) {
  busy=value;
  for (const id of ['editor','play','seek','export','shot','load0','load1']) $(id).disabled=value;
}
$('load0').onclick=()=>use(topics[0]);
$('load1').onclick=()=>use(topics[1]);
for (const k of fields) $(k).oninput=()=>refresh(k==='title'?1:k==='at'?Number($('at').value)+.5:5);
$('clear').onclick=()=>{resetPicture();refresh(5);};
$('pic').onchange=async()=>{
  const file=$('pic').files[0];
  if (!file) return;
  pause();lock(true);
  try {
    if (!['image/png','image/jpeg'].includes(file.type)) throw Error();
    const img=await createImageBitmap(file);
    picture?.close();picture=img;lock(false);refresh(5);
  } catch {lock(false);$('result').textContent='请使用可打开的本地 PNG 或 JPEG 图片。';}
};
$('seek').oninput=()=>refresh(Number($('seek').value));
$('play').onclick=()=>{
  try {read();if(animation!==null) {pause();$('play').textContent='继续';}else play();}
  catch(e){$('result').textContent=e.message;}
};
$('shot').onclick=()=>{
  try {read();$('stage').toBlob(blob=>save(blob,'practice.png'));}
  catch(e){$('result').textContent=e.message;}
};
$('export').onclick=()=>{
  let stream;
  const chunks=[];
  const done=()=>{stream?.getTracks().forEach(t=>t.stop());lock(false);};
  try {
    read();pause();
    const type=['video/mp4;codecs=avc1.42E01F','video/webm','video/mp4'].find(m=>window.MediaRecorder?.isTypeSupported(m));
    if (!type || !$('stage').captureStream) throw Error('浏览器不能录制画布。仍可保存当前帧。');
    lock(true);
    seek(0);
    stream=$('stage').captureStream(24);
    const recorder=new MediaRecorder(stream,{mimeType:type});
    recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
    recorder.onerror=()=>{pause();done();$('result').textContent='录制中断，请换浏览器重试。';};
    recorder.onstop=()=>{
      done();
      if (!chunks.length) {$('result').textContent='没有录到画面。';return;}
      const name='practice.'+type.split('/')[1].split(';')[0];
      save(new Blob(chunks,{type}),name);
      $('result').textContent='请检查浏览器下载的 '+name;
    };
    $('result').textContent='正在录制 '+type+'，请保留前台窗口。';
    recorder.start();
    play(()=>recorder.stop());
  } catch(e) {done();$('result').textContent=e.message;}
};
render('before',5,topics[0]);render('after',5,topics[1]);use(topics[0]);
