(() => {
  const lab = document.getElementById('playground');
  const canvas = lab.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const views = lab.querySelector('.views');
  const status = lab.querySelector('.lab-status');
  const channels = lab.querySelector('.channels');
  const size = lab.querySelector('input');
  const tokenClear = lab.querySelector('.token-clear');
  const tokenHelp = lab.querySelector('.token-help');
  let selected = -1;
  const [back, next] = lab.querySelectorAll('.scene-picker button');
  const [out, zoomIn, reset] = lab.querySelectorAll('.camera-tools button');
  const scenes = [
    {name: 'Glass façade', source: 'facade.js', photos: 'facade.webp', pivot: .85},
    {name: 'City square', source: 'plaza.js', photos: 'plaza.png', pivot: 1.25},
    {name: 'Winter garden', source: 'greenhouse.js', photos: 'greenhouse.webp', pivot: .67}
  ];
  const base = 'images/home/playground/';
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  let scene, cloud, view = 1, channel = 0;
  let yaw = 0, pitch = 0, zoom = 1, frame = 0, pixels;
  const bins = new Int32Array(1024);

  // The local files contain quantized positions, then RGB in token order.
  // Classic scripts allow the same lazy loader to work on file:// and Pages.
  function load(item) {
    if (item.pending) return item.pending;
    item.pending = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.onload = () => {
        script.remove();
        resolve(script.scene);
      };
      script.onerror = () => {
        script.remove();
        item.pending = null;
        reject(new Error('Scene unavailable'));
      };
      script.src = base + item.source;
      document.head.append(script);
    });
    return item.pending;
  }

  function decode(data) {
    const bytes = Uint8Array.from(atob(data.data), c => c.charCodeAt(0));
    const packed = new DataView(bytes.buffer);
    const n = data.num_tokens * data.num_gaussians_per_token;
    const xyz = new Float32Array(3 * n);
    const colors = new Uint8Array(3 * n);
    for (let i = 0; i < 3 * n; i++) {
      xyz[i] = data.min[i % 3] + packed.getUint16(2 * i, true) * data.step[i % 3];
      const token = Math.floor(i / (3 * data.num_gaussians_per_token));
      colors[i] = 155 + 97 * Math.cos(token * 2.39996 + (i % 3) * 2.0944);
    }
    return {data, n, xyz, rgb: bytes.subarray(6 * n), colors,
      x: new Int32Array(n), y: new Int32Array(n), links: new Int32Array(n)};
  }

  // Blue to amber, indexed by inverse camera-space distance.
  const depth = new Uint8Array(3 * bins.length);
  const stops = [[54,39,112], [42,114,202], [34,199,186], [250,221,100], [249,104,61]];
  for (let k = 0; k < bins.length; k++) {
    const t = k / bins.length * (stops.length - 1);
    const i = Math.floor(t);
    for (let c = 0; c < 3; c++) depth[k * 3 + c] = stops[i][c] + (stops[i + 1][c] - stops[i][c]) * (t - i);
  }

  function draw() {
    frame = 0;
    if (!cloud || !pixels) return;
    const {width: w, height: h, data: rgba} = pixels;
    const {data, n, xyz, rgb, colors, x, y, links} = cloud;
    const camera = data.c2w_input[view];
    const focal = Math.min(h * .72, w * .62) * zoom;
    const [fx, fy] = data.intrinsics_input[view];
    const cx = Math.cos(yaw), sx = Math.sin(yaw), cy = Math.cos(pitch), sy = Math.sin(pitch);
    const pivot = scene.pivot;
    // Pull back on side and rear views so the orbit stays outside the cloud.
    const distance = pivot * (1 + .65 * (1 - cx * cy));
    const radius = Math.max(.5, size.valueAsNumber * .0012 * Math.min(h, w));
    bins.fill(-1);
    x.fill(-1);
    rgba.fill(0);
    // Invert the selected camera pose, then orbit around its optical axis target.
    // Depth buckets avoid sorting all 65k points on each pointer movement.
    for (let i = 0; i < n; i++) {
      const a = xyz[3*i] - camera[0][3], b = xyz[3*i+1] - camera[1][3], c = xyz[3*i+2] - camera[2][3];
      const u = a*camera[0][0] + b*camera[1][0] + c*camera[2][0];
      const v = a*camera[0][1] + b*camera[1][1] + c*camera[2][1];
      const z = a*camera[0][2] + b*camera[1][2] + c*camera[2][2] - pivot;
      const rotated = z*cx + u*sx;
      const d = rotated*cy + v*sy + distance;
      if (d < .04) continue;
      const px = Math.round(w/2 + (u*cx - z*sx) * focal * fx / (256*d));
      const py = Math.round(h/2 + (v*cy - rotated*sy) * focal * fy / (256*d));
      if (px < 0 || py < 0 || px >= w || py >= h) continue;
      x[i] = px;
      y[i] = py;
      const bucket = Math.floor(bins.length * pivot / (pivot + d));
      links[i] = bins[bucket];
      bins[bucket] = i;
    }
    const palette = [rgb, depth, colors][channel];
    const r = Math.ceil(radius);
    const offsets = [], opacity = [];
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const coverage = clamp(radius + .5 - Math.hypot(dx, dy), 0, 1);
        if (coverage > 0) {
          offsets.push(4 * (dy*w + dx));
          opacity.push(Math.round(coverage * 255));
        }
      }
    }
    for (let k = 0; k < bins.length; k++) {
      for (let i = bins[k]; i !== -1; i = links[i]) {
        const col = (channel === 1 ? k : i) * 3;
        if (x[i] < r || x[i] >= w-r || y[i] < r || y[i] >= h-r) continue;
        const p = 4 * (y[i]*w + x[i]);
        for (let j = 0; j < offsets.length; j++) {
          const at = p + offsets[j];
          if (rgba[at+3] > opacity[j]) continue;
          rgba[at] = palette[col];
          rgba[at+1] = palette[col+1];
          rgba[at+2] = palette[col+2];
          rgba[at+3] = opacity[j];
        }
      }
    }
    ctx.putImageData(pixels, 0, 0);
    if (selected !== -1) highlight(radius, cloud);
  }

  // The points of one token often occupy only a few screen pixels.
  // Show their projection at the original scale and fitted to a detail inset.
  function highlight(radius, {data, x, y}) {
    const {width: w, height: h} = canvas;
    const count = data.num_gaussians_per_token;
    const points = [];
    for (let i = selected * count; i < (selected + 1) * count; i++) {
      if (x[i] >= 0) points.push([x[i], y[i]]);
    }
    const style = getComputedStyle(lab);
    const paper = style.getPropertyValue('--paper');
    const accent = style.getPropertyValue('--accent');
    ctx.fillStyle = paper;
    ctx.globalAlpha = .8;
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 1;
    if (!points.length) return;
    function dots(r, scale, dx, dy) {
      ctx.fillStyle = accent;
      ctx.beginPath();
      for (const [u,v] of points) {
        ctx.moveTo(u*scale + dx + r, v*scale + dy);
        ctx.arc(u*scale + dx, v*scale + dy, r, 0, 2*Math.PI);
      }
      ctx.fill();
    }
    dots(Math.max(1.65, radius * .65), 1, 0, 0);
    const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
    const left = Math.min(...xs), top = Math.min(...ys);
    const width = Math.max(...xs) - left, height = Math.max(...ys) - top;
    const unit = w / canvas.clientWidth;
    const side = Math.min(h * .29, w * .25);
    const zoom = side * .87 / Math.max(1, Math.hypot(width, height));
    if (zoom < 1.4) return;
    const cx = w - side / 2 - unit * 12;
    const cy = h - side / 2 - unit * 12;
    ctx.fillStyle = paper;
    ctx.strokeStyle = style.getPropertyValue('--quiet');
    ctx.lineWidth = unit * .75;
    ctx.beginPath();
    ctx.arc(cx, cy, side / 2, 0, 2*Math.PI);
    ctx.fill();
    ctx.stroke();
    ctx.save();
    ctx.clip();
    dots(1.65 * unit, zoom, cx - (left + width/2)*zoom, cy - (top + height/2)*zoom);
    ctx.restore();
  }
  function render() {
    if (!frame && cloud) frame = requestAnimationFrame(draw);
  }
  function resize() {
    const scale = Math.min(2, Math.max(1.5, devicePixelRatio), 1500 / canvas.clientWidth);
    canvas.width = Math.max(1, Math.round(canvas.clientWidth * scale));
    canvas.height = Math.max(1, Math.round(canvas.clientHeight * scale));
    pixels = ctx.createImageData(canvas.width, canvas.height);
    render();
  }
  function select(group, index) {
    Array.from(group.children).forEach((button, i) => button.setAttribute('aria-pressed', index === i));
  }
  function focusToken(id) {
    selected = id;
    tokenClear.hidden = selected < 0;
    tokenHelp.hidden = channel !== 2 || selected >= 0;
    if (selected >= 0) {
      const label = 'Token ' + id + ' · ' + cloud.data.num_gaussians_per_token + ' points';
      tokenClear.querySelector('span').textContent = label;
      tokenClear.setAttribute('aria-label', label + '. Clear selection');
    }
    render();
  }
  function pick(px, py) {
    if (!cloud || channel !== 2) return;
    if (frame) { cancelAnimationFrame(frame); draw(); }
    let best = (canvas.width / canvas.clientWidth * 12) ** 2;
    let id = -1;
    // Visit the nearest depth bucket first to resolve coincident projections.
    for (let k = bins.length-1; k >= 0; k--) {
      for (let i = bins[k]; i !== -1; i = cloud.links[i]) {
        const dist = (cloud.x[i]-px)**2 + (cloud.y[i]-py)**2;
        if (dist < best) {
          id = Math.floor(i / cloud.data.num_gaussians_per_token);
          best = dist;
        }
      }
    }
    focusToken(id === selected ? -1 : id);
  }
  tokenClear.onclick = () => focusToken(-1);
  new MutationObserver(render).observe(document.documentElement, {attributes: true, attributeFilter: ['data-theme']});
  function setView(index) {
    view = index;
    yaw = pitch = 0;
    zoom = 1;
    select(views, view);
    render();
  }
  async function setScene(item) {
    scene = item;
    cloud = null;
    focusToken(-1);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    lab.querySelector('.scene-picker span').textContent = item.name;
    views.style.setProperty('--views', 'url("' + new URL(base + item.photos, document.baseURI).href + '")');
    status.textContent = 'Loading point cloud…';
    status.hidden = false;
    setView(1);
    try {
      const data = await load(item);
      if (scene !== item) return;
      cloud = decode(data);
      status.hidden = true;
      render();
    } catch {
      if (scene === item) status.textContent = 'Scene unavailable. Try another view with the scene arrows.';
    }
  }
  function rotate(dx, dy) {
    yaw += dx;
    pitch = clamp(pitch + dy, -1.45, 1.45);
    select(views, -1);
    render();
  }
  function magnify(factor) {
    zoom = clamp(zoom * factor, .45, 3.2);
    render();
  }
  back.onclick = () => setScene(scenes[(scenes.indexOf(scene) + scenes.length - 1) % scenes.length]);
  next.onclick = () => setScene(scenes[(scenes.indexOf(scene) + 1) % scenes.length]);
  reset.onclick = () => setView(view);
  out.onclick = () => magnify(1/1.2);
  zoomIn.onclick = () => magnify(1.2);
  size.oninput = render;
  Array.from(views.children).forEach((button, i) => button.onclick = () => setView(i));
  Array.from(channels.children).forEach((button, i) => button.onclick = () => {
    channel = i;
    select(channels, i);
    lab.querySelector('.depth-key').hidden = i !== 1;
    lab.querySelector('#orbit-help').hidden = i === 2;
    canvas.setAttribute('aria-describedby', i === 2 ? 'token-help' : 'orbit-help');
    focusToken(-1);
  });
  let drag, start;
  canvas.onpointerdown = event => {
    if (!event.isPrimary || event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    start = drag = event;
  };
  canvas.onpointermove = event => {
    if (drag?.pointerId !== event.pointerId) return;
    if (start && Math.hypot(start.clientX - event.clientX, start.clientY - event.clientY) < 4) return;
    start = null;
    const scale = 2.5 / canvas.clientHeight;
    rotate((drag.clientX - event.clientX) * scale, (drag.clientY - event.clientY) * scale);
    drag = event;
  };
  canvas.onpointerup = event => {
    if (start?.pointerId !== event.pointerId) return;
    const rect = canvas.getBoundingClientRect();
    pick((event.clientX - rect.left) * canvas.width / rect.width,
         (event.clientY - rect.top) * canvas.height / rect.height);
  };
  canvas.onlostpointercapture = () => { start = drag = null; };
  canvas.onkeydown = event => {
    const keys = {
      Enter: () => pick(canvas.width / 2, canvas.height / 2),
      Escape: () => focusToken(-1),
      ArrowLeft: () => rotate(.08, 0), ArrowRight: () => rotate(-.08, 0),
      ArrowUp: () => rotate(0, .08), ArrowDown: () => rotate(0, -.08),
      '+': () => magnify(1.2), '-': () => magnify(1/1.2), Home: () => setView(view)
    };
    if (!Object.hasOwn(keys, event.key)) return;
    event.preventDefault();
    keys[event.key]();
  };

  const observer = new IntersectionObserver(entries => {
    if (entries.some(entry => entry.isIntersecting)) {
      observer.disconnect();
      new ResizeObserver(resize).observe(canvas);
      setScene(scenes[0]);
    }
  }, {rootMargin: '320px'});
  observer.observe(lab);
})();
