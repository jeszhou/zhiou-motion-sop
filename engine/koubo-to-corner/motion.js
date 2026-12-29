// 口播缩到角上，录屏进场。只计算几何和时间。
(function (root) {
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k;
  const eio = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;   // 缓入缓出(三次)
  const eout = k => 1 - Math.pow(1 - k, 3);                                     // 缓出(三次)
  const lerpBox = (a, b, k) => ({ x: mix(a.x, b.x, k), y: mix(a.y, b.y, k), w: mix(a.w, b.w, k), h: mix(a.h, b.h, k) });
  const rise = (age, d, dy) => { const k = age < 0 ? 0 : eout(clamp(age / d)); return { o: k, dy: mix(dy, 0, k) }; };

  // 画面布局:head = 口播画面,screen = 录屏,title = 开场标题区,label = 分步后的侧栏标题区
  const LAYOUTS = {
    landscape: { W: 1920, H: 1080,
      headOpen: { x: 150, y: 190, w: 900, h: 506 }, headCorner: { x: 110, y: 590, w: 300, h: 225 },
      screen: { x: 450, y: 110, w: 1420, h: 790 },
      title: { x: 1150, y: 250, w: 640, h: 400 }, label: { x: 110, y: 70, w: 300, h: 460 } },
    portrait: { W: 1080, H: 1920,
      headOpen: { x: 90, y: 330, w: 900, h: 900 }, headCorner: { x: 720, y: 1330, w: 270, h: 270 },
      screen: { x: 60, y: 430, w: 960, h: 850 },
      title: { x: 90, y: 1290, w: 900, h: 400 }, label: { x: 90, y: 150, w: 900, h: 240 } },
  };

  const DEFAULTS = {
    orientation: 'landscape', // landscape 横 16:9 / portrait 竖 9:16
    duration: 6,              // 整段时长(秒)
    switchAt: 2.0,            // 口播开始缩成小窗、录屏开始入场的时刻
    moveDur: 1.0,             // 口播从大画面移到角上的时长
    enter: 'fade-rise',       // 录屏入场:fade-rise 淡入上浮 / wipe 从左往右擦出 / push 从右边推进来
    enterDur: 0.8,            // 录屏入场时长
    titleAt: 0.35,            // 开场标题第一行出现时刻
    titleStagger: 0.2,        // 标题每行间隔
    titleLines: 4,            // 开场标题行数
    labelLines: 3,            // 侧栏标题行数
  };

  function state(t, params) {
    const p = Object.assign({}, DEFAULTS, params || {});
    const L = Object.assign({}, LAYOUTS[p.orientation], p.layout || {});
    const km = eio(clamp((t - p.switchAt) / p.moveDur));
    const head = Object.assign(lerpBox(L.headOpen, L.headCorner, km), { o: eout(clamp((t - .15) / .7)), k: km });

    const ke = eio(clamp((t - p.switchAt) / p.enterDur));
    const screen = Object.assign({}, L.screen, { visible: t >= p.switchAt, k: ke, o: 1, dx: 0, dy: 0, clipRight: 0 });
    if (p.enter === 'fade-rise') { screen.o = ke; screen.dy = mix(20, 0, ke); }
    if (p.enter === 'wipe') { screen.clipRight = 1 - ke; }
    if (p.enter === 'push') { screen.dx = mix(L.W - L.screen.x, 0, ke); }
    // 外框进度:比录屏入场早一点开始,风格要画"先有框再有内容"时用;不画框的风格忽略它
    const outline = { head: eio(clamp((t - .1) / .8)), screen: eio(clamp((t - p.switchAt + .1) / .7)) };

    const out = 1 - eio(clamp((t - (p.switchAt - .25)) / .5));   // 开场标题在切换前 0.25 秒开始退场
    const titleLines = [...Array(p.titleLines).keys()].map(i => { const r = rise(t - (p.titleAt + i * p.titleStagger), .8, 26); return { o: r.o * out, dy: r.dy }; });
    const labelLines = [...Array(p.labelLines).keys()].map(i => rise(t - (p.switchAt + .2 + i * .12), .8, 18));

    return { W: L.W, H: L.H, phase: t < p.switchAt + .5 ? 'open' : 'step', head, screen, outline,
      title: Object.assign({}, L.title, { lines: titleLines }), label: Object.assign({}, L.label, { lines: labelLines }) };
  }

  root.MotionPresets = root.MotionPresets || {};
  root.MotionPresets['koubo-to-corner'] = { version: '1.0.0', defaults: DEFAULTS, layouts: LAYOUTS, state };
})(typeof window !== 'undefined' ? window : globalThis);
