/* Three small things to play with. Each one waits until somebody touches it. */
{
const still = matchMedia('(prefers-reduced-motion:reduce)').matches;

/* 1. Wireframe to finished: a normal range input moves the line. */
const slide = document.getElementById('slide'), at = document.getElementById('slideAt');
const place = () => slide.style.setProperty('--at', at.value + '%');
at.addEventListener('input', place); place();

/* 2. Paintable marble: the pointer paints the colour twin, then it turns back to stone. */
self.paintable = box => {
  for (const fig of box.querySelectorAll('figure[data-color]')) {
    const colour = new Image(), S = 700, T = 175;
    const top = document.createElement('canvas'), trail = document.createElement('canvas');
    top.width = top.height = S; trail.width = trail.height = T;
    top.setAttribute('aria-hidden', 'true'); fig.append(top);
    const c = top.getContext('2d'), t = trail.getContext('2d');
    let life = 0, running = false, last = null, before = 0;

    const dab = (x, y) => {
      const r = T * .17, g = t.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(.5, 'rgba(0,0,0,.3)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      t.fillStyle = g; t.fillRect(x - r, y - r, r * 2, r * 2);
    };
    const stroke = (x, y) => {
      const from = last || [x, y], n = Math.max(1, Math.ceil(Math.hypot(x - from[0], y - from[1]) / 6));
      for (let i = 1; i <= n; i++) dab(from[0] + (x - from[0]) * i / n, from[1] + (y - from[1]) * i / n);
      last = [x, y]; life = 5;
      if (!running) { running = true; before = performance.now(); requestAnimationFrame(tick); }
    };
    const tick = now => {
      const dt = Math.min(.05, (now - before) / 1000); before = now; life -= dt;
      t.globalCompositeOperation = 'destination-out'; t.fillStyle = `rgba(0,0,0,${dt * (life > 3.8 ? .12 : 1.5)})`; t.fillRect(0, 0, T, T);
      t.globalCompositeOperation = 'source-over';
      if (life <= 0) t.clearRect(0, 0, T, T);
      c.globalCompositeOperation = 'copy'; c.drawImage(trail, 0, 0, S, S);
      c.globalCompositeOperation = 'source-in'; c.drawImage(colour, 0, 0, S, S);
      if (life > 0) requestAnimationFrame(tick); else running = false;
    };
    const move = e => { const b = fig.getBoundingClientRect(); stroke((e.clientX - b.left) / b.width * T, (e.clientY - b.top) / b.height * T); };
    colour.onload = () => {
      fig.addEventListener('pointermove', move);
      fig.addEventListener('pointerdown', move);
      fig.addEventListener('pointerleave', () => { last = null; });
      if (still) return;
      // one soft stroke the first time it comes into view, to show that it can be painted
      const seen = new IntersectionObserver(([e]) => {
        if (!e.isIntersecting) return;
        seen.disconnect(); let i = 0;
        const go = () => { const k = i++ / 44; stroke(T * (.15 + .7 * k), T * (.62 - .22 * Math.sin(k * Math.PI))); if (k < 1) requestAnimationFrame(go); else last = null; };
        setTimeout(go, 350 * [...box.children].indexOf(fig.parentNode) + 300);
      }, { threshold: .7 });
      seen.observe(fig);
    };
    colour.src = fig.dataset.color;
  }
};

/* 3. Living letters: weight follows the pointer. */
const alive = document.getElementById('alive');
for (const line of alive.children) {
  line.setAttribute('aria-hidden', 'true');
  line.innerHTML = [...line.textContent].map(ch => ch === ' ' ? ' ' : `<b>${ch}</b>`).join('');
}
const letters = [...alive.querySelectorAll('b')].map(el => ({ el, now: 600, goal: 600 }));
let busy = false;
const settle = () => {
  let moving = false;
  for (const l of letters) {
    l.now += (l.goal - l.now) * .14;
    if (Math.abs(l.goal - l.now) > 1) moving = true; else l.now = l.goal;
    l.el.style.setProperty('--w', Math.round(l.now));
  }
  if (moving) requestAnimationFrame(settle); else busy = false;
};
const wake = () => { if (!busy) { busy = true; requestAnimationFrame(settle); } };
const feel = e => {
  const size = parseFloat(getComputedStyle(alive).fontSize) * 1.9;
  for (const l of letters) {
    const b = l.el.getBoundingClientRect(), d = Math.hypot(e.clientX - b.left - b.width / 2, e.clientY - b.top - b.height / 2);
    l.goal = 400 + 400 * Math.exp(-((d / size) ** 2) * 1.6);
  }
  wake();
};
if (!still) {
  alive.addEventListener('pointermove', feel);
  alive.addEventListener('pointerdown', feel);
  alive.addEventListener('pointerleave', () => { for (const l of letters) l.goal = 600; wake(); });
}
}
