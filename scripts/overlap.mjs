import '../engine/koubo-to-corner/motion.js';
import '../engine/split-stage.js';
import {options} from '../engine/options.mjs';
const {scene,fps} = globalThis.Stage;
const {duration,layout,at} = options();
const hits = new Map();
function flag(id,frame) {
  const previous = hits.get(id) || [];
  const last = previous.at(-1);
  if (last && last[1]===frame-1) last[1]=frame;
  else previous.push([frame,frame]);
  hits.set(id,previous);
}
for (let i=0; i<Math.round(duration*fps); i++) {
  const s = scene(i/fps,layout,at);
  const boxes = {head:s.head,screen:s.screen};
  for (const name of ['title','label']) {
    const b = s[name];
    b?.lines.forEach(({o,dy},k) => {
      boxes[name+k]={x:b.x,y:b.y+90*k+dy,w:b.w*[.94,.65,.80,.49][k],h:k?32:60,o};
    });
  }
  const active = Object.entries(boxes).filter(([,v])=>v.o>.01);
  for (const [index,[key,a]] of active.entries()) {
    if (a.x<0 || a.y<0 || a.x+a.w>1920 || a.y+a.h>1080) flag('出界 '+key,i);
    for (const [name,b] of active.slice(index+1)) {
      if (a.x < b.x+b.w && b.x < a.x+a.w && a.y < b.y+b.h && b.y < a.y+a.h)
        flag('相交 '+key+' / '+name,i);
    }
  }
}
for (const [id,ranges] of hits)
  console.log(id, ranges.map(([a,b]) => (a/fps).toFixed(3)+'–'+((b+1)/fps).toFixed(3)+'s').join(' '));
console.log('检测到',hits.size,'类。仅查本舞台的外接矩形，转场时短暂交叠由人判断。');
