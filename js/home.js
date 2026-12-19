(() => {
  const root = document.documentElement;
  const $ = selector => document.querySelector(selector);
  const $$ = selector => Array.from(document.querySelectorAll(selector));
  const papers = $$('.publication');
  const theme = $('.theme');
  const search = $('.toggle-search');
  const bar = $('#searchbar');
  const query = $('#query');
  const firstAuthor = $('#first-author');
  const copy = $('.copy');
  const dialog = $('dialog');
  const comparison = $('.comparison');
  const split = $('.comparison input');
  const original = $('.original');
  let year = '';

  // Use the articles themselves as the index, including when a new year is added.
  const index = papers.map(paper =>
    ['.venue', 'h3', '.authors'].map(selector => paper.querySelector(selector).textContent).join(' ').toLowerCase()
  );
  const years = new Set(papers.map(paper => paper.dataset.year));
  for (const value of [...years].sort().reverse()) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.filter = value;
    button.textContent = value;
    button.setAttribute('aria-pressed', 'false');
    $('.filters').append(button);
  }

  function filter() {
    const words = query.value.trim().toLowerCase().split(/\s+/);
    let count = 0;
    papers.forEach((paper, i) => {
      paper.hidden = (firstAuthor.checked && !paper.hasAttribute('data-first-author')) ||
        (year && year !== paper.dataset.year) ||
        !words.every(word => index[i].includes(word));
      if (!paper.hidden) count++;
    });
    $$('[data-filter]').forEach(button => button.setAttribute('aria-pressed', button.dataset.filter === year));
    $('.empty').hidden = count > 0;
    $('#searchbar span').textContent = count + ' / ' + papers.length;
    activeSection();
  }
  firstAuthor.addEventListener('change', filter);
  $('.filters').addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    year = button.dataset.filter;
    filter();
  });
  function toggleSearch(open) {
    bar.hidden = !open;
    search.setAttribute('aria-expanded', open);
    search.querySelector('use').setAttribute('href', open ? '#close' : '#search');
    search.setAttribute('aria-label', open ? 'Close search' : 'Search publications');
    if (open) query.focus();
    else {
      query.value = '';
      search.focus();
    }
    filter();
  }
  search.addEventListener('click', () => toggleSearch(bar.hidden));
  query.addEventListener('input', filter);
  query.addEventListener('keydown', event => {
    if (event.key === 'Escape') toggleSearch(false);
  });
  $('.empty button').addEventListener('click', () => {
    resetFilters();
    if (bar.hidden) firstAuthor.focus();
    else query.focus();
  });

  const header = $('.masthead');
  const sections = $$('nav a').map(link => ({link, section: $(link.hash)}));
  function activeSection() {
    header.classList.toggle("scrolled", window.scrollY > 12);
    const atEnd = window.scrollY > 0 && window.scrollY + window.innerHeight >= root.scrollHeight - 1;
    const threshold = header.offsetHeight + 80;
    let current = sections[0].link;
    for (const {link, section} of sections) {
      if (atEnd || section.getBoundingClientRect().top <= threshold) current = link;
    }
    if (!current.hasAttribute('aria-current')) {
      $('nav [aria-current]')?.removeAttribute('aria-current');
      current.setAttribute('aria-current', 'location');
    }
  }
  window.addEventListener('scroll', activeSection, {passive: true});
  window.addEventListener('resize', activeSection);
  // Reveal the destination even after a year filter or a search has hidden it.
  function resetFilters() {
    firstAuthor.checked = false;
    year = query.value = '';
    filter();
  }
  $('nav a[href="#publications"]').addEventListener('click', () => {
    if (!$('.empty').hidden) resetFilters();
  });
  $('.works').addEventListener('click', event => {
    if (event.target.closest('a[href^="#"]')) resetFilters();
  });

  // Use the same paper metadata and figure viewer in both parts of the page.
  function feature(paper, figure) {
    const project = $('#project').content.firstElementChild.cloneNode(true);
    const heading = project.querySelector('h3 a');
    const [name, ...subtitle] = paper.querySelector('h3').textContent.split(': ');
    heading.href = '#' + paper.id;
    heading.prepend(name);
    project.querySelector('.summary span').textContent = paper.querySelector('.venue').textContent;
    project.querySelector('p').textContent = subtitle.join(': ').replace(/(\w)-(\w)/g, '$1‑$2');
    const preview = figure.cloneNode(true);
    for (const image of preview.querySelectorAll('img')) image.loading = 'eager';
    const code = paper.querySelector('.resources a[href^="https://github.com/"]');
    if (code) {
      const repo = code.cloneNode(false);
      repo.className = 'repo-link';
      repo.setAttribute('aria-label', name + ' on GitHub');
      project.querySelector('.summary h3').after(repo);
    }
    project.prepend(preview);
    $('.projects').append(project);
    return preview;
  }

  // Keep the original figures accessible alongside the interactive comparisons.
  function showFigure(image) {
    for (const [panel, control] of [[comparison, '.compare'], [original, '.diagram']]) {
      panel.hidden = panel !== image;
      $(control).setAttribute('aria-pressed', panel === image);
    }
  }
  split.addEventListener('input', () => comparison.style.setProperty('--split', split.value + '%'));
  $('.compare').addEventListener('click', () => showFigure(comparison));
  $('.diagram').addEventListener('click', () => showFigure(original));
  $('.dialog-head button').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom) dialog.close();
  });
  for (const paper of papers) {
    const link = paper.querySelector('.figure');
    function openFigure(event) {
      if (!dialog.showModal || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const title = paper.querySelector('h3').textContent;
      $('#figure-venue').textContent = paper.querySelector('.venue').textContent;
      $('.paper-meta').replaceChildren(
        paper.querySelector('.authors').cloneNode(true),
        paper.querySelector('.resources').cloneNode(true)
      );
      $('#figure-title').textContent = original.alt = title;
      original.src = link.href;
      const pair = link.classList.contains('pair');
      if (pair) {
        const layer = link.dataset.comparison || 'depth';
        const input = layer === 'feature map' ? 'Input image' : 'Rendering';
        const [rgb, overlay] = link.querySelectorAll('img');
        $('.compare').textContent = input + ' & ' + layer;
        split.setAttribute('aria-label', 'Compare ' + input.toLowerCase() + ' and ' + layer);
        $('.comparison .rgb').alt = input;
        $('.comparison .depth').alt = layer === 'depth' ? 'Depth map' : layer;
        $('.comparison .rgb').src = rgb.src;
        $('.comparison .depth').src = overlay.src;
        comparison.classList.toggle('square', link.classList.contains('square'));
        split.value = 50;
        comparison.style.removeProperty('--split');
      }
      $('.diagram').textContent = link.href === link.querySelector('img').src ? 'Rendering' : 'Paper figure';
      $('.dialog-foot').hidden = !pair;
      showFigure(pair ? comparison : original);
      dialog.showModal();
      dialog.scrollTop = 0;
    }
    link.addEventListener('click', openFigure);
    if (paper.hasAttribute('data-featured')) feature(paper, link).addEventListener('click', openFigure);
  }
  $('.works').hidden = !$('.project');

  let timer;
  copy.addEventListener('click', async () => {
    const status = copy.querySelector('span');
    const email = $('.email a');
    try {
      await navigator.clipboard.writeText(email.textContent.trim());
      status.textContent = 'Copied';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(email);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      status.textContent = 'Selected for copying';
    }
    clearTimeout(timer);
    timer = setTimeout(() => { status.textContent = ''; }, 1800);
  });

  function themeLabel() {
    const dark = root.dataset.theme === 'dark';
    $('meta[name="theme-color"]').content = dark ? '#18191a' : '#f6f3eb';
    theme.querySelector('use').setAttribute('href', dark ? '#sun' : '#moon');
    theme.querySelector('span').textContent = dark ? 'Light mode' : 'Dark mode';
    theme.title = dark ? 'Switch to light mode' : 'Switch to dark mode';
    theme.setAttribute('aria-label', theme.title);
  }
  theme.addEventListener('click', () => {
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('theme', root.dataset.theme); } catch {}
    themeLabel();
  });

  root.classList.add('enhanced');
  themeLabel();
  filter();
})();
