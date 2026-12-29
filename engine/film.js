// 排片表舞台。setup 收下整理好的排片表，render(t) 画出第 t 秒。画面只由 t 决定。
(function () {
  // 四种基础摆法，坐标按 1920 × 1080。想加新摆法，在这里添一项。
  // head 是口播窗 [x, y, 宽, 高, 圆角]，slots 是素材位。没有 head 就是口播画面先让开。
  const LAYOUTS = {
    全屏: () => ({head: [0, 0, 1920, 1080, 0], slots: []}),
    角窗: () => ({head: [80, 560, 422, 360, 20], slots: [[542, 190, 1298, 730]]}),
    左右: n => n === 1
      ? {head: [80, 190, 860, 645, 20], slots: [[980, 190, 860, 645]]}
      : {slots: [[80, 190, 860, 645], [980, 190, 860, 645]]},
    三图: () => ({slots: [[80, 190, 560, 645], [680, 190, 560, 645], [1280, 190, 560, 645]]}),
  };
  const MOVE = .6;                                   // 换摆法用几秒
  const clamp = x => Math.min(1, Math.max(0, x));
  const smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };   // 普通的先慢后快再慢
  const $ = id => document.getElementById(id);
  const make = (cls, parent, text) => {
    const e = document.createElement('div');
    e.className = cls; if (text !== undefined) e.textContent = text;
    parent.append(e); return e;
  };
  const place = (e, [x, y, w, h, r]) => {
    Object.assign(e.style, {left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px'});
    if (r !== undefined) e.style.borderRadius = r + 'px';
  };
  const PERSON = '<svg viewBox="0 0 200 200"><circle cx="100" cy="62" r="40" fill="#8b9099"/><path d="M18 200c0-54 34-84 82-84s82 30 82 84z" fill="#8b9099"/></svg>';
  let plan, scenes;

  // 没有素材时画一个灰色示意图，写上它该换成什么。
  function placeholder(box, name, w, h) {
    const window_ = name.includes('录屏');
    const bar = (x, y, bw, bh, c) => {
      const b = make('', box); place(b, [x * w, y * h, bw * w, bh * h, 8]); b.style.background = c;
    };
    if (window_) {
      bar(0, 0, 1, .09, '#d5d8de'); bar(.03, .15, .2, .79, '#e6e8ec');
      for (let i = 0; i < 4; i++) bar(.05, .2 + i * .1, .14, .035, '#c3c7cf');
      bar(.27, .15, .7, .79, '#f1f2f5');
      for (let i = 0; i < 3; i++) bar(.3, .66 + i * .08, [.6, .5, .36][i], .035, '#c9cdd5');
    } else { bar(0, 0, 1, 1, '#e6e8ec'); }
    const t = make('', box, name);
    place(t, window_ ? [.27 * w, .15 * h, .7 * w, .5 * h] : [0, 0, w, h]);
    Object.assign(t.style, {display: 'grid', placeItems: 'center', fontSize: '40px', color: '#7d838e', fontWeight: 600});
  }

  window.setup = async function (p) {
    plan = p;
    for (const [k, v] of Object.entries(p.look)) document.documentElement.style.setProperty('--' + k, v);
    if (p.voice) { const im = new Image(); im.style.objectPosition = p.voiceX + ' 50%'; $('head').append(im); }
    else $('head').innerHTML = PERSON;
    scenes = p.scenes.map(s => {
      const lay = LAYOUTS[s.layout](s.items.length);
      const el = make('scene' + (s.layout === '全屏' ? ' full' : ''), document.body);
      if (s.title) {
        const t = make('title', el); if (s.layout !== '全屏') t.append(document.createElement('i'));
        t.append(s.title);
      }
      s.points.forEach((x, i) => { make('point', el, x).style.top = 196 + i * 112 + 'px'; });
      const imgs = s.items.map((it, i) => {
        const [x, y, w, h] = lay.slots[i], box = make('box', el);
        place(box, [x, y, w, h]);
        if (it.note) place(make('note', el, it.note), [x, 850, w, 64]);
        if (it.hold) { placeholder(box, it.hold, w, h); return null; }
        const im = new Image(); box.append(im); return im;
      });
      return {...s, lay, el, imgs};
    });
    await document.fonts.ready;
    // 文字放不下就报出来，不悄悄截断。
    const long = [];
    scenes.forEach((s, i) => s.el.querySelectorAll('.title,.point,.note').forEach(e => {
      if (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1) long.push('第 ' + (i + 1) + ' 幕「' + e.textContent + '」');
    }));
    for (const c of p.captions) { $('cap').textContent = c.text; if ($('cap').offsetHeight > 140) long.push('字幕「' + c.text + '」'); }
    return long;
  };

  async function show(im, src) {
    if (im.dataset.src === src) return;
    im.dataset.src = src; im.src = src; await im.decode();
  }
  const frame = (dir, n) => dir + '/' + String(n).padStart(6, '0') + '.jpg';

  // chunk 告诉舞台这一批抽好的帧放在哪，从第几秒开始。
  window.render = async function (t, chunk) {
    let k = scenes.findLastIndex(s => t >= s.from - 1e-6);
    const now = scenes[k], old = scenes[k - 1], age = t - now.from, jobs = [];
    const go = old ? smooth(age / MOVE) : 1;

    scenes.forEach((s, i) => {
      const o = i === k ? (old ? smooth((age - .2) / .4) : 1) : i === k - 1 ? 1 - smooth(age / .25) : 0;
      s.el.style.opacity = o;
      s.el.style.display = o > 0 ? 'block' : 'none';
      s.el.style.transform = i === k ? 'translateY(' + 16 * (1 - o) + 'px)' : 'none';
      if (o > 0) s.imgs.forEach((im, j) => {
        if (!im) return;
        const it = s.items[j], c = chunk?.items[i + '-' + j];
        if (it.still) jobs.push(show(im, it.still));
        else if (c) jobs.push(show(im, frame(c.dir, Math.min(c.count, Math.max(1, Math.round((t - c.start) * plan.fps) + 1)))));
      });
    });

    const a = old?.lay.head, b = now.lay.head, head = $('head');
    const box = a && b ? a.map((v, i) => v + (b[i] - v) * go) : b || a;
    const seen = b ? (a || !old ? 1 : go) : a ? 1 - go : 0;
    head.style.opacity = seen; head.style.display = seen > 0 ? 'block' : 'none';
    if (seen > 0) {
      place(head, box);
      if (plan.voice) jobs.push(show(head.firstChild, frame(chunk.voice.dir, Math.min(chunk.voice.count, Math.round((t - chunk.voice.start) * plan.fps) + 1))));
    }
    const cap = plan.captions.find(c => t >= c.a && t < c.b);
    $('cap').style.display = cap ? 'block' : 'none';
    if (cap) $('cap').textContent = cap.text;
    await Promise.all(jobs);
    await new Promise(r => requestAnimationFrame(r));
  };
  window.LAYOUT_NAMES = Object.keys(LAYOUTS);
})();
