// Decorative snowfall. Keep the storefront controls above the snow.
(() => {
  'use strict';
  if (document.getElementById('afSnow')) return;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  canvas.id = 'afSnow';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none!important;z-index:34;user-select:none';
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const print = matchMedia('print');
  const { sin, exp, random, min, max } = Math;
  let w, h, floor, nextCheck, span, peak, flakes, frame, last, time = 0;
  const banks = [new Float32Array(65), new Float32Array(65)];

  // Cache a soft ice-blue fringe and a bright, slightly irregular core.
  const sprites = [0.26, 0.39, 0.48, 0.22].map(core => {
    const tile = document.createElement('canvas');
    tile.width = tile.height = 32;
    const c = tile.getContext('2d');
    const glow = c.createRadialGradient(16, 16, 0, 16, 16, 16);
    glow.addColorStop(0, '#fff');
    glow.addColorStop(core, '#fffffff5');
    glow.addColorStop(0.65, '#d6efff77');
    glow.addColorStop(1, '#729ac000');
    c.fillStyle = glow;
    c.fillRect(0, 0, 32, 32);
    c.fillStyle = '#ffffffab';
    c.beginPath();
    c.arc(13, 14, core * 10, 0, Math.PI * 2);
    c.fill();
    return tile;
  });

  function resize() {
    w = max(1, canvas.clientWidth);
    h = max(1, canvas.clientHeight);
    nextCheck = 0;
    const scale = min(devicePixelRatio, 1.5, Math.sqrt(3200000 / (w*h)));
    canvas.width = Math.ceil(w * scale);
    canvas.height = Math.ceil(h * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    span = min(265, w * 0.29);
    peak = min(w < 650 ? 22 : 44, h * 0.055);
    flakes = Array.from({length: min(185, Math.ceil(w*h/7800)+18)}, () => {
      const z = random() ** 1.5;
      return {x:random()*w, y:random()*h, z, phase:random()*6.28,
        speed: 24 + 59*z + random()*15, size: 3 + 9*z,
        sprite:sprites[Math.floor(z*3.2)]};
    });
  }

  function depth(side, u) {
    if (u >= 1) return 0;
    const i = u * 64, k = Math.floor(i), b = banks[side];
    const deposit = b[k] + (b[k+1]-b[k])*(i-k);
    const slope = (1-u)**1.36 * (0.91 + 0.14*sin(16*u+side*4) + 0.045*sin(37*u+side));
    return peak * slope * (0.38 + 0.62*(1-exp(-time/33-deposit)));
  }

  function drawBank(side) {
    ctx.save();
    if (side) { ctx.translate(w,0); ctx.scale(-1,1); }
    ctx.translate(0,floor);
    const shade = ctx.createLinearGradient(0,-peak,0,0);
    shade.addColorStop(0,'#fff');
    shade.addColorStop(0.63,'#e5f5ff');
    shade.addColorStop(1,'#a9cee7e6');
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.moveTo(-2,2);
    for (let x=0; x<=span; x++) {
      const grain = (0.48*sin(x*1.6)+0.4*sin(x*0.52+side))*(1-x/span);
      ctx.lineTo(x,-depth(side,x/span)+grain);
    }
    ctx.lineTo(span,2);
    ctx.shadowColor = '#35638755';
    ctx.shadowBlur = 4;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#fffffff2';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  function tick(now) {
    frame = requestAnimationFrame(tick);
    if (now-last < 31) return;
    const dt = min(0.08,(now-last)/1000);
    last = now;
    time += dt;
    ctx.clearRect(0,0,w,h);
    // The mobile dock is mounted independently when switching views.
    if (now >= nextCheck) {
      nextCheck = now + 400;
      const dock = document.querySelector('body > nav.afm-customer-dock');
      const box = dock?.getBoundingClientRect();
      floor = box?.height && box.top > h * 0.6 && box.top < h
        ? Math.round(box.top + 1) : h;
    }
    const wind = 7 + 16*sin(time*0.43) + 6*sin(time*1.13);
    for (const f of flakes) {
      const sway = sin(time*(1.1+f.z)+f.phase);
      f.x += dt*(wind*(0.6+f.z)+13*sway);
      if (f.x < 0) f.x += w;
      if (f.x >= w) f.x -= w;
      f.y += dt*(f.speed + 5*sway);
      const side = f.x < w/2 ? 0 : 1;
      const u = (side ? w-f.x : f.x)/span;
      if (f.y >= floor-depth(side,u)) {
        if (u < 1) {
          const k = Math.round(u*64);
          for (let j=max(0,k-8); j<=min(64,k+8); j++)
            banks[side][j] += (0.07+0.12*f.z)*exp(-((j-k)**2)/24);
        }
        f.y = -10;
        f.x = random()*w;
        continue;
      }
      ctx.globalAlpha = (0.45+0.5*f.z)*(1-0.52*min(1,u))*(0.94+0.06*sway);
      const d = f.size;
      ctx.drawImage(f.sprite,f.x-d/2,f.y-d/2,d,d);
    }
    ctx.globalAlpha = 1;
    drawBank(0);
    drawBank(1);
  }

  function sync() {
    cancelAnimationFrame(frame);
    window.removeEventListener('resize',resize);
    if (motion.matches || print.matches || document.hidden) {
      canvas.remove();
      return;
    }
    document.body.append(canvas);
    resize();
    window.addEventListener('resize',resize);
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }
  motion.addEventListener('change',sync);
  print.addEventListener('change',sync);
  document.addEventListener('visibilitychange',sync);
  sync();
})();
