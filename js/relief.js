(() => {
  const canvas = document.getElementById('relief');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Each row samples one depth of a folded surface. Cache the projected
  // geometry so moving the viewpoint only needs a translation per row.
  const bell = x => Math.exp(-x * x);
  function surface(width, height) {
    const rows = [];
    for (let j = 1; j < 68; j++) {
      const z = j / 34 - 1;
      const perspective = 1 / (1 - .15 * z);
      const radius = perspective * .64;
      const line = new Path2D();
      const dots = new Path2D();
      for (let i = 0; i <= 240; i++) {
        const x = i / 100 - 1.2;
        const y = .12 * Math.sin(4.7 * x + 1.9 * z + .9)
          + .12 * Math.sin(6 * x - 2.9 * z)
          + .51 * bell((x - .56 + .37 * z) / .26) * bell((z + .2) / .55)
          - .13 * bell((x + .1 - .15 * z) / .26);
        const u = width * (.5 + perspective * .50 * x);
        const v = height * (.51 + perspective * (.30 * z - .71 * y));
        line.lineTo(u, v);
        dots.rect(u - radius, v - radius, 2 * radius, 2 * radius);
      }
      rows.push({ line, dots, depth: z * perspective, alpha: Math.pow(1 - z * z, .7) });
    }
    return rows;
  }

  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let x = 0, y = 0, targetX = 0, targetY = 0;
  let frame, rows;
  function draw() {
    frame = 0;
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    const scale = Math.min(2, window.devicePixelRatio);
    if (!rows || canvas.width !== Math.round(width * scale) || canvas.height !== Math.round(height * scale)) {
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      rows = surface(width, height);
    }
    ctx.resetTransform();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = ctx.strokeStyle = getComputedStyle(canvas).color;
    ctx.lineWidth = .6;
    x += (targetX - x) * .12;
    y += (targetY - y) * .12;
    for (const { line, dots, depth, alpha } of rows) {
      ctx.setTransform(scale, 0, 0, scale, x * depth * canvas.width, y * depth * canvas.height);
      ctx.globalAlpha = alpha * .12;
      ctx.stroke(line);
      ctx.globalAlpha = alpha * .52;
      ctx.fill(dots);
    }
    if (Math.abs(targetX - x) + Math.abs(targetY - y) > .0004) refresh();
  }
  function refresh() {
    if (!frame) frame = requestAnimationFrame(draw);
  }
  const intro = canvas.parentElement;
  function rest() {
    targetX = targetY = 0;
    if (motion.matches) x = y = 0;
    refresh();
  }
  intro.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || motion.matches) return;
    const box = intro.getBoundingClientRect();
    targetX = ((event.clientX - box.left) / box.width - .5) * .08;
    targetY = ((event.clientY - box.top) / box.height - .5) * .15;
    refresh();
  });
  intro.addEventListener('pointerleave', rest);
  motion.addEventListener('change', rest);
  new ResizeObserver(refresh).observe(canvas);
  new MutationObserver(refresh).observe(document.documentElement, { attributeFilter: ['data-theme'] });
  refresh();
})();
