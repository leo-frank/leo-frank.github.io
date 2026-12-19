(() => {
  // Verified GitHub snapshot for first paint and offline visits, 2026-12-20.
  const snapshot = {
    'leo-frank/LocusGS': 29,
    'leo-frank/IRIS': 6,
    'leo-frank/Muskie': 23,
    'leo-frank/diff-gaussian-rasterization-depth': 191,
    'TY424/AbsGS': 258
  };
  const interval = 5 * 60 * 1000;
  const repos = new Map();
  const links = document.querySelectorAll('.publication .resources a[href^="https://github.com/"], .repo-link');
  for (const link of links) {
    const repo = new URL(link.href).pathname.slice(1).replace(/\/$/, '');
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) continue;
    if (!repos.has(repo)) repos.set(repo, {visible: new Set(), next: 0});
    const stars = document.createElement('span');
    stars.className = 'stars';
    stars.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#star"/></svg><span></span>';
    stars.dataset.repo = repo;
    stars.hidden = true;
    link.append(stars);
  }

  function valid(n) { return Number.isSafeInteger(n) && n >= 0; }
  function show(repo, count, time) {
    const when = time ? new Date(time).toLocaleString('en') : 'Dec 20, 2026 (snapshot)';
    const label = repo + ' · ' + count.toLocaleString('en') + ' GitHub stars · ' + when;
    for (const el of document.querySelectorAll('.stars[data-repo="' + repo + '"]')) {
      el.hidden = !valid(count);
      el.title = label;
      el.querySelector('span').textContent = count.toLocaleString('en');
      if (el.parentNode.classList.contains('repo-link')) el.parentNode.setAttribute('aria-label', label);
      else el.setAttribute('aria-label', label);
    }
  }
  function read(repo) {
    try {
      const entry = JSON.parse(localStorage.getItem('stars:' + repo));
      if (valid(entry?.count) && entry.time > 0 && entry.time <= Date.now()) return entry;
    } catch {}
  }
  async function refresh(repo, state) {
    if (document.hidden || !state.visible.size || Date.now() < state.next) return;
    const cached = read(repo);
    if (cached && Date.now() - cached.time < interval) {
      show(repo, cached.count, cached.time);
      state.next = cached.time + interval;
      return;
    }
    state.next = Date.now() + interval;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    try {
      const response = await fetch('https://api.github.com/repos/' + repo, {
        signal: controller.signal, credentials: 'omit', referrerPolicy: 'no-referrer'
      });
      if (!response.ok) {
        if (response.headers.get('x-ratelimit-remaining') === '0') {
          state.next = Math.max(state.next, Number(response.headers.get('x-ratelimit-reset')) * 1000 || 0);
        }
        return;
      }
      const count = (await response.json()).stargazers_count;
      if (!valid(count)) return;
      const time = Date.now();
      show(repo, count, time);
      localStorage.setItem('stars:' + repo, JSON.stringify({count, time}));
    } catch {
      // Leave the last known count and its timestamp intact.
    } finally {
      clearTimeout(timeout);
    }
  }
  const observer = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      const repo = target.querySelector('.stars').dataset.repo;
      const state = repos.get(repo);
      if (isIntersecting) state.visible.add(target);
      else state.visible.delete(target);
      refresh(repo, state);
    }
  }, {rootMargin: '200px'});
  for (const repo of repos.keys()) {
    const cached = read(repo);
    const count = cached?.count ?? snapshot[repo];
    if (valid(count)) show(repo, count, cached?.time);
    for (const el of document.querySelectorAll('.stars[data-repo="' + repo + '"]')) observer.observe(el.parentNode);
  }
  const update = () => repos.forEach((state, repo) => refresh(repo, state));
  setInterval(update, 30000);
  document.addEventListener('visibilitychange', update);
})();
