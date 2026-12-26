/* Живые волны: линии фигур рисуются на canvas и колышутся сами.
   Скорость и сила волны настраиваются в WAVE. Без JS остаются обычные SVG-картинки. */
(() => {
  'use strict';
  const WAVE = { speed: 1, power: 1, flee: 1 }; // flee: как сильно линии убегают от курсора
  const TAU = Math.PI * 2;
  const ROOM = 1.45; // запас холста вокруг фигуры, чтобы убегающие линии не обрезались

  const shapes = {
    // Спираль первого экрана: линия ходит по кругу и сходится к точке
    spiral(ctx, w, h, t) {
      const N = 46, K = 96, c = w / 2, k = w / 1000;
      ctx.beginPath();
      for (let i = 0; i <= N * K; i++) {
        const u = i / (N * K), a = (TAU * i) / K, s = u * u * (3 - 2 * u);
        const wave = 1 + WAVE.power * (1 - 0.55 * s) *
          (0.075 * Math.sin(2 * a - t * 0.9 + u * 7) + 0.045 * Math.sin(3 * a + t * 0.65 - u * 11));
        const R = (418 - 300 * s) * wave;
        const e = 0.6 + 0.4 * s + 0.05 * Math.sin(t * 0.4 + u * 5);
        const ph = -0.6 + 3.58 * u + 0.22 * Math.sin(t * 0.23 + u * 3);
        const x = R * Math.cos(a), y = R * e * Math.sin(a);
        ctx.lineTo(c + k * (x * Math.cos(ph) - y * Math.sin(ph)), c + k * (x * Math.sin(ph) + y * Math.cos(ph)));
      }
      ctx.stroke();
    },
    // Петли
    loops(ctx, w, h, t) {
      const c = w / 2, k = w / 1000;
      ctx.beginPath();
      for (let j = 0; j < 16; j++) {
        const a = (460 - j * 21) * (1 + 0.09 * WAVE.power * Math.sin(t * 0.9 - j * 0.42));
        const ph = j * 0.196 + t * 0.06 + 0.16 * Math.sin(t * 0.5 - j * 0.3);
        for (let i = 0; i <= 90; i++) {
          const q = (TAU * i) / 90, d = 1 + Math.sin(q) ** 2;
          const x = (a * Math.cos(q)) / d, y = (a * Math.sin(q) * Math.cos(q)) / d;
          const px = c + k * (x * Math.cos(ph) - y * Math.sin(ph)), py = c + k * (x * Math.sin(ph) + y * Math.cos(ph));
          i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
        }
      }
      ctx.stroke();
    },
    // Кольца, как круги на воде
    rings(ctx, w, h, t) {
      const c = w / 2, k = w / 1000;
      ctx.beginPath();
      for (let j = 0; j < 30; j++) {
        const r = 455 - j * 13.5;
        const cx = j * 6 * Math.cos(j * 0.16 + t * 0.12), cy = j * 6 * Math.sin(j * 0.16 + t * 0.12);
        for (let i = 0; i <= 90; i++) {
          const a = (TAU * i) / 90;
          const q = r * (1 + 0.05 * WAVE.power * Math.sin(4 * a - t * 0.8 + j * 0.3));
          const px = c + k * (cx + q * Math.cos(a)), py = c + k * (cy + q * Math.sin(a));
          i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
        }
      }
      ctx.stroke();
    },
    // Линии вокруг портрета
    halo(ctx, w, h, t) {
      const c = w / 2, k = w / 1000;
      ctx.beginPath();
      for (let j = 0; j < 15; j++) {
        const s = j / 14, r = 376 + 84 * s;
        for (let i = 0; i <= 120; i++) {
          const a = (TAU * i) / 120;
          const q = r + 30 * s * WAVE.power * Math.sin(3 * a - t * 0.6 + j * 0.16)
            + 8 * s * WAVE.power * Math.sin(5 * a + t * 0.45 - j * 0.2);
          const px = c + k * q * Math.cos(a), py = c + k * q * Math.sin(a);
          i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
        }
      }
      ctx.stroke();
    },
    // Полоса волн во всю ширину
    sea(ctx, w, h, t) {
      const n = 24, amp = h * 0.17 * WAVE.power, z = Math.min(1, 0.55 + w / 2600);
      ctx.beginPath();
      for (let j = 0; j < n; j++) {
        const y0 = h * (0.27 + (0.46 * j) / (n - 1));
        for (let x = 0; x <= w + 6; x += 6) {
          const y = y0
            + amp * 0.62 * Math.sin((x * 0.0052) / z - t * 0.75 + j * 0.13)
            + amp * 0.5 * Math.sin((x * 0.0091) / z - t * 0.5 - j * 0.17)
            + amp * 0.24 * Math.sin((x * 0.0033) / z + t * 0.35 + j * 0.24);
          x ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
      }
      ctx.stroke();
    },
  };

  const items = [];
  let running = false, raf = 0, last = 0, clock = 0;

  /* ---------- Линии убегают от курсора ---------- */
  const mouse = { x: 0, y: 0, on: false };
  const aim = (e) => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.on = true; };
  const leave = () => { mouse.on = false; };
  window.addEventListener('pointermove', aim, { passive: true });
  window.addEventListener('pointerdown', aim, { passive: true });
  window.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') leave(); }, { passive: true });
  window.addEventListener('pointercancel', leave, { passive: true });
  document.documentElement.addEventListener('pointerleave', leave);

  // Перо с тем же набором команд, что у canvas: точки рядом с курсором отодвигаются,
  // а соседние точки соединяются плавной кривой, чтобы линия не ломалась углами
  const makePen = (it) => {
    let px = 0, py = 0, open = false;
    const flush = () => { if (open) it.ctx.lineTo(px, py); open = false; };
    const point = (x, y, first) => {
      if (it.push > 0.004) {
        const dx = x - it.mx, dy = y - it.my, dd = dx * dx + dy * dy, R = it.reach;
        const f = (R * 0.72 * it.push * Math.exp(-dd / (R * R))) / Math.sqrt(dd + R * R * 0.02);
        x += dx * f;
        y += dy * f;
        if (it.keep) { // линии вокруг портрета не заходят под фото
          const vx = x - it.w / 2, vy = y - it.h / 2, r = Math.hypot(vx, vy) || 1;
          if (r < it.keep) { x += vx * (it.keep / r - 1); y += vy * (it.keep / r - 1); }
        }
        if (it.sea) y = y < 14 ? 14 * Math.exp((y - 14) / 14) : y > it.h - 14 ? it.h - 14 * Math.exp((it.h - 14 - y) / 14) : y;
      }
      if (first) { flush(); it.ctx.moveTo(x, y); }
      else it.ctx.quadraticCurveTo(px, py, (px + x) / 2, (py + y) / 2);
      px = x; py = y; open = true;
    };
    let fresh = true;
    return {
      beginPath() { it.ctx.beginPath(); open = false; fresh = true; },
      moveTo(x, y) { fresh = false; point(x, y, true); },
      lineTo(x, y) { point(x, y, fresh); fresh = false; },
      stroke() { flush(); it.ctx.stroke(); },
    };
  };

  // Где курсор относительно фигуры (с учётом её поворота) и насколько он близко
  const chase = (it, dt) => {
    const box = it.el.getBoundingClientRect();
    let x = mouse.x - (box.left + box.width / 2), y = mouse.y - (box.top + box.height / 2);
    if (it.turner) {
      const m = new DOMMatrix(getComputedStyle(it.turner).transform), a = -Math.atan2(m.b, m.a);
      [x, y] = [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
    }
    x += it.w / 2;
    y += it.h / 2;
    const R = it.reach, near = mouse.on && x > -R && x < it.w + R && y > -R && y < it.h + R;
    if (near) {
      if (it.push < 0.02) { it.mx = x; it.my = y; } // курсор только пришёл: начинаем от него
      const k = 1 - Math.exp(-dt * 9);
      it.mx += (x - it.mx) * k;
      it.my += (y - it.my) * k;
    }
    it.push += ((near ? WAVE.flee : 0) - it.push) * (1 - Math.exp(-dt * (near ? 7 : 2.2)));
  };

  const draw = (it) => {
    const { ctx, el, w, h, dpr } = it;
    if (!w || !h) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, el.width, el.height);
    ctx.setTransform(dpr, 0, 0, dpr, (el.width - w * dpr) / 2, (el.height - h * dpr) / 2);
    ctx.lineWidth = el.dataset.wave !== 'sea' && w < 300 ? 0.6 : 1; // на маленьких фигурах линии тоньше
    ctx.strokeStyle = it.color;
    shapes[el.dataset.wave](it.pen, w, h, clock);
  };

  const measure = (it) => {
    it.dpr = Math.min(window.devicePixelRatio || 1, 2);
    it.w = it.el.clientWidth;
    it.h = it.el.clientHeight;
    it.sea = it.el.dataset.wave === 'sea';
    it.reach = it.sea ? Math.max(60, it.h * 0.36) : Math.max(36, it.w * 0.16);
    it.keep = it.el.dataset.wave === 'halo' ? it.w * 0.374 : 0;
    const room = it.sea ? 1 : ROOM; // холст больше фигуры, место в вёрстке прежнее
    it.el.style.transform = room > 1 ? `scale(${room})` : '';
    it.el.width = Math.round(it.w * room * it.dpr);
    it.el.height = Math.round(it.h * room * it.dpr);
    it.color = getComputedStyle(it.el).color;
    draw(it);
  };

  const tick = (now) => {
    const dt = Math.min((now - last) / 1000, 0.05);
    clock += dt * WAVE.speed;
    last = now;
    const inModal = document.documentElement.classList.contains('is-modal');
    items.forEach((it) => {
      if (!it.visible || it.modal !== inModal) return; // под открытым окном волны не рисуем
      chase(it, dt);
      draw(it);
    });
    raf = requestAnimationFrame(tick);
  };

  const seen = new IntersectionObserver((list) => list.forEach((e) => {
    const it = items.find((i) => i.el === e.target);
    if (it) it.visible = e.isIntersecting; // за пределами экрана не рисуем
  }), { rootMargin: '80px' });
  const sized = new ResizeObserver((list) => list.forEach((e) => {
    const it = items.find((i) => i.el === e.target);
    if (it) measure(it);
  }));

  document.querySelectorAll('canvas[data-wave]').forEach((el) => {
    const it = { el, ctx: el.getContext('2d'), visible: false, push: 0, mx: 0, my: 0, turner: el.closest('.intro__spiral'), modal: !!el.closest('dialog') };
    it.pen = makePen(it);
    items.push(it);
    measure(it);
    seen.observe(el);
    sized.observe(el);
  });
  document.documentElement.classList.add('has-waves');

  window.Waves = {
    start() { if (!running) { running = true; last = performance.now(); raf = requestAnimationFrame(tick); } },
    stop() { running = false; cancelAnimationFrame(raf); },
  };
})();
