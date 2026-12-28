/* Fills the pages from site-data.json (edited in cms.html). */
{
const $ = id => document.getElementById(id);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const list = v => Array.isArray(v) ? v.filter(Boolean) : [];
const slug = p => String(p.id || p.title).toLowerCase().replace(/[^a-z0-9]+/g, '-');
const cover = p => p.coverImage || p.image || list(p.images)[0] || '';
let projects = [];

function videoUrl(url) {
  const u = String(url).trim();
  let m = u.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,})/);
  if (m) return `https://www.youtube.com/embed/${m[1]}`;
  m = u.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (m) return `https://player.vimeo.com/video/${m[1]}`;
  m = u.match(/(?:wistia\.com\/medias|wistia\.net\/embed\/iframe)\/(\w+)/);
  return m ? `https://fast.wistia.net/embed/iframe/${m[1]}` : '';
}

const piece = p => `<a class="piece" href="#${slug(p)}">
  <div class="pic"><img src="${esc(cover(p))}" alt="" loading="lazy"${/^(left|right)$/.test(p.coverFocus) ? ` style="object-position:${p.coverFocus}"` : ''}></div>
  <h3>${esc(p.title)}</h3><p>${esc(p.shortDescription)}</p></a>`;

const job = j => `<div class="job"><b>${esc(j.company)}</b><p>${esc(j.description)}</p><time>${esc(j.period)}</time></div>`;

function fillHome(d) {
  const b = d.bio || {};
  const set = (id, text) => { if (text) $(id).textContent = text; };
  const words = (id, text) => {
    if (!text) return;
    const [first, ...rest] = text.trim().split(/\s+/);
    $(id).innerHTML = `<span>${esc(first)}</span> <span>${esc(rest.join(' '))}</span>`;
  };
  words('wordsStart', b.headlineStart);
  words('wordsEnd', b.headlineEnd);
  set('heroText', b.heroDescription);
  set('aboutTitle', b.aboutTitle);
  set('aboutOne', b.aboutParagraph1);
  set('aboutTwo', b.aboutParagraph2);

  const c = d.contact || {}, digits = String(c.phone || '').replace(/\D/g, '');
  const link = (id, on, href, text) => { const a = $(id); a.hidden = !on; if (on) a.href = href; if (on && text) a.textContent = text; };
  if (d.contact) {
    link('cMail', c.email, 'mailto:' + c.email, c.email);
    link('cPhone', digits, 'tel:+' + digits, c.phone);
    link('cWhatsapp', digits && c.whatsapp !== false, 'https://wa.me/' + digits);
    link('cTelegram', digits && c.telegram !== false, 'https://t.me/+' + digits);
    link('cViber', digits && c.viber !== false, 'viber://chat?number=%2B' + digits);
    link('cLinkedin', /^https:\/\//.test(c.linkedin || ''), c.linkedin);
  }

  const chosen = projects.filter(p => p.featured);
  $('workList').innerHTML = (chosen.length ? chosen : projects).slice(0, 4).map(piece).join('');

  $('serviceList').innerHTML = list(d.services).map(s => `<div>
    ${s.image ? `<figure${s.colorImage ? ` data-color="${esc(s.colorImage)}"` : ''}><img src="${esc(s.image)}" alt="" loading="lazy"${s.colorImage ? '' : ' class="photo"'}></figure>` : ''}
    <h3>${esc(s.title)}</h3><p>${esc(s.description)}</p>
    <ul>${list(s.items || s.bullets).map(i => `<li>${esc(i)}</li>`).join('')}</ul></div>`).join('');

  self.paintable?.($('serviceList'));

  const jobs = list(d.experience);
  $('jobs').innerHTML = jobs.slice(0, 4).map(job).join('') + (jobs.length > 4
    ? `<details><summary class="btn">Show full experience</summary>${jobs.slice(4).map(job).join('')}</details>` : '');
}

function fillArchive(d) {
  const decks = list(d.presentations);
  const kinds = ['All', ...new Set(projects.map(p => p.category).filter(Boolean))];
  if (decks.length) kinds.push('Presentations');
  const show = kind => {
    for (const b of $('filters').children) b.setAttribute('aria-pressed', b.textContent === kind);
    const box = $('archive');
    const isDecks = kind === 'Presentations';
    box.className = isDecks ? 'decks' : 'grid';
    box.innerHTML = isDecks
      ? decks.map(p => `<a class="piece" href="${esc(p.pdfUrl)}" target="_blank" rel="noopener">
          <div class="pic"><img src="${esc(cover(p))}" alt="" loading="lazy"></div>
          <h3>${esc(p.title)}</h3><p>${esc(p.category)}, PDF</p></a>`).join('')
      : projects.filter(p => kind === 'All' || p.category === kind).map(piece).join('');
  };
  $('filters').innerHTML = kinds.map(k => `<button type="button">${esc(k)}</button>`).join('');
  $('filters').addEventListener('click', e => { if (e.target.tagName === 'BUTTON') show(e.target.textContent); });
  show(new URLSearchParams(location.search).get('tab') === 'presentations' ? 'Presentations' : 'All');
}

/* One project, opened from its own link, e.g. gtsdesign.cc/#vai */
const box = $('project');
let opened = false, silent = false;
function route() {
  const i = projects.findIndex(p => '#' + slug(p) === location.hash);
  if (i < 0) { if (box.open) { silent = true; box.close(); } return; }
  const p = projects[i], next = projects[(i + 1) % projects.length];
  const films = list(p.videoUrls).map(videoUrl).filter(Boolean);
  const first = cover(p), shots = list(p.images).filter(s => s !== first);
  const filmHtml = films.length ? `<div class="films${films.length === 1 ? ' one' : ''}">${films.map((f, n) =>
    `<iframe src="${esc(f)}" title="${esc(p.title)} video ${n + 1}" loading="lazy" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>`).join('')}</div>` : '';
  const onlyFilms = films.length && !shots.length;
  const home = $('contact') ? '' : 'index.html';
  box.setAttribute('aria-label', p.title);
  box.innerHTML = `<div class="bar wrap"><span class="soft">${esc(p.category)}</span><button type="button" class="btn quiet" data-close>Close</button></div>
    <article class="wrap case">
      <header><h2>${esc(p.title)}</h2><p>${esc(p.details || p.shortDescription)}</p></header>
      ${onlyFilms ? '' : `<img src="${esc(first)}" alt="${esc(p.title)}, main picture">`}
      ${filmHtml}
      ${shots.length ? `<div class="shots${p.layout === 'wide' ? ' wide' : ''}">${shots.map((s, n) => `<img src="${esc(s)}" alt="${esc(p.title)}, picture ${n + 2}">`).join('')}</div>` : ''}
      <div class="next"><a href="#${slug(next)}">Next: ${esc(next.title)}</a><a class="btn" href="${home}#contact">Start a project</a></div>
    </article>`;
  if (!box.open) box.showModal();
  box.scrollTop = 0;
  document.documentElement.style.overflow = 'hidden';
}
box.addEventListener('click', e => {
  if (e.target.closest('[data-close]')) box.close();
});
box.addEventListener('close', () => {
  box.innerHTML = '';
  document.documentElement.style.overflow = '';
  if (!silent) {
    if (opened) history.back();
    else history.replaceState(null, '', location.pathname + location.search);
  }
  silent = false; opened = false;
});
document.addEventListener('click', e => {
  const a = e.target.closest('a.piece');
  if (a && a.getAttribute('href')[0] === '#') opened = true;
  if (e.target.closest('.next a')) opened = false;
});
addEventListener('hashchange', () => {
  route();
  if (location.hash === '#contact') $('contact')?.scrollIntoView();
});

// inside the CMS preview, show the changes that are not published yet
let draft = null;
try { if (parent !== self && parent.cmsPreview) draft = parent.cmsPreview(); } catch (_) {}
(draft ? Promise.resolve(draft) : fetch('site-data.json', { cache: 'no-cache' }).then(r => r.json())).then(d => {
  projects = list(d.projects).filter(p => !p.hidden);
  if ($('workList')) fillHome(d); else fillArchive(d);
  if (location.hash) { route(); if (!box.open) document.getElementById(location.hash.slice(1))?.scrollIntoView(); }
}).catch(err => console.error('Could not load site-data.json', err));
}
