// 横版逻辑坐标 1920 × 1080。基础分屏只做匀速插值，角窗使用独立示例。
(function (root) {
  const width = 960, height = 540, fps = 24;
  function scene(t, layout = 'corner', at = 2) {
    if (layout === 'corner') {
      const state = root.MotionPresets['koubo-to-corner'].state(t, {switchAt: at});
      const {head, screen, title, label} = state;
      screen.y += screen.dy;
      if (!screen.visible) screen.o = 0;
      return {head, screen, title, label};
    }
    if (layout !== 'split') throw Error('layout 只能选 corner 或 split');
    const u = Math.max(0, Math.min(1, t - at));
    const move = (a, b) => a + (b - a) * u;
    return {
      head: {x: move(192, 48), y: move(108, 288), w: move(1536, 896), h: move(864, 504), o: 1},
      screen: {x: 976, y: 288, w: 896, h: 504, o: u}
    };
  }

  // 在一个 RGBA 缓冲区画灰块。图片按 16:9 居中完整显示。
  function paint(s, pixels, voice, capture) {
    pixels.fill(255);
    function box(x, y, w, h, c, a = 1, r = 0, image) {
      if (a <= 0) return;
      const left = Math.round(x/2), top = Math.round(y/2);
      const W = Math.round(w/2), H = Math.round(h/2);
      const rad = Math.min(W, H, r)/2;
      for (let j=0; j<H; j++) {
        if (top+j < 0 || top+j >= height) continue;
        const dy = Math.max(0, rad - Math.min(j + .5, H - j - .5));
        const trim = Math.round(rad - Math.sqrt(rad*rad - dy*dy));
        for (let i=Math.max(trim, -left); i<Math.min(W-trim,width-left); i++) {
          const p = 4*((top+j)*width+left+i);
          const src = image && 3*(Math.floor(j*height/H)*width+Math.floor(i*width/W));
          for (let k=0; k<3; k++) {
            const color = image ? image[src+k] : c;
            pixels[p+k] = Math.round(pixels[p+k]*(1-a) + color*a);
          }
        }
      }
    }
    function panel(b, image, portrait) {
      const {x,y,w,h,o} = b;
      if (o <= 0) return;
      box(x,y,w,h,portrait ? 214 : 232,o,32);
      if (image) {
        const fw = Math.min(w,h*16/9), fh = fw*9/16;
        box(x+(w-fw)/2,y+(h-fh)/2,fw,fh,0,o,28,image);
      } else if (portrait) {
        const size = h*.32;
        box(x+(w-size)/2,y+h*.18,size,size,115,o,size);
        box(x+w/2-h*.32,y+h*.55,h*.64,h*.39,115,o,h*.38);
      } else {
        box(x+w*.04,y+h*.06,w*.92,h*.07,175,o,16);
        box(x+w*.04,y+h*.18,w*.18,h*.75,196,o,16);
        box(x+w*.26,y+h*.18,w*.70,h*.75,251,o,16);
        for (let i=0; i<3; i++) {
          box(x+w*(.31+i*.20),y+h*.26,w*.16,h*.46,147+28*i,o,14);
          box(x+w*(.31+i*.20),y+h*.76,w*.10,h*.04,133,o,6);
        }
      }
    }
    panel(s.screen, capture, false);
    panel(s.head, voice, true);
    for (const b of [s.title, s.label]) {
      if (!b) continue;
      b.lines.forEach(({o,dy},i) => box(b.x,b.y+i*90+dy,
        b.w*[.94,.65,.80,.49][i],i ? 32 : 60,i ? 166 : 67,o,12));
    }
    return pixels;
  }
  root.Stage = {scene, paint, width, height, fps};
})(globalThis);
