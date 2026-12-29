import {parseArgs} from 'node:util';
export function options(render = false) {
  const keys = ['duration','at','layout'];
  if (render) keys.push('out','voice','screen','encoder');
  const {values: v} = parseArgs({options: Object.fromEntries(keys.map(k => [k,{type:'string'}]))});
  const duration = Number(v.duration ?? 6), at = Number(v.at ?? 2);
  const layout = v.layout ?? 'corner';
  if (!['corner','split'].includes(layout)) throw Error('layout 只能选 corner 或 split');
  if (!(at >= 0 && at + 1 < duration && duration <= 3600))
    throw Error('切换开始时间不能为负数，从切换开始到片尾须超过 1 秒，片段最长 3600 秒');
  return {...v, duration, at, layout};
}
