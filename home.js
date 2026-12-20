(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const preview = document.documentElement.dataset.preview === 'true';
  const publicApi = preview ? '/public-data/' : 'https://kdpwingmanv2backend-production.up.railway.app/api/';
  async function readPublic(path) {
    const response = await fetch(publicApi + path, {credentials:'omit', signal:AbortSignal.timeout(20000)});
    if (!response.ok) throw new Error('Brak danych');
    return response.json();
  }
  const film = byId('intro-film');
  const play = byId('film-play');
  play.hidden = false;
  play.onclick = async () => {
    play.hidden = true;
    try { await film.play(); } catch { film.controls = true; }
  };
  film.addEventListener('ended', () => { play.hidden = false; });
  function element(tag, text) {
    const node = document.createElement(tag);
    node.textContent = text; return node;
  }
  // Historical editions and corrections from the community dashboard override database rows.
  const manualEditions = [
    {month:'2026-04', users:16, price:20.49},
    {month:'2026-03', users:19, price:17.26},
    {month:'2026-01', users:26, price:16.04},
    {month:'2025-12', users:24, price:15.44},
    {month:'2025-11', users:26, price:11.21},
    {month:'2025-10', users:29, price:10.80},
    {month:'2025-09', users:22, price:12.66},
    {month:'2025-08', users:23, price:13.17},
    {month:'2025-07', users:26, price:11.59},
    {month:'2025-06', users:28, price:11.98},
    {month:'2025-05', users:27, price:11.58},
    {month:'2025-04', users:21, price:14.72},
    {month:'2025-03', users:14, price:22.48},
    {month:'2025-02', users:15, price:21.51},
    {month:'2025-01', users:20, price:17.23}
  ];
  const monthName = new Intl.DateTimeFormat('pl-PL', {month:'long',year:'numeric',timeZone:'UTC'});
  const currency = new Intl.NumberFormat('pl-PL', {style:'currency',currency:'PLN'});
  function monthLabel(month) { return monthName.format(new Date(month + '-01T12:00:00Z')); }
  function editionLine(row) {
    const price = row.total == null ? '' : ' · średni koszt miejsca z opłatą ' + currency.format(row.total);
    return monthLabel(row.month) + ' · uczestnicy: ' + row.users + price;
  }
  function addHistory(parent, title, rows) {
    if (!rows.length) return;
    const list = document.createElement('ul');
    list.append(...rows.map(row => element('li',editionLine(row))));
    parent.append(element('h3',title),list);
  }
  async function loadArchive() {
    const settled = await readPublic('member-tools/public/settled-editions');
    if (!Array.isArray(settled)) throw new Error('Brak historii');
    const content = byId('archive-content');
    content.replaceChildren();
    const confirmed = new Set(settled.map(row => row.month));
    addHistory(content,'Rozliczone edycje',settled);
    const summary = byId('past-summary');
    summary.textContent = settled.length ? editionLine(settled[0]) : 'Brak zapisanych rozliczeń.';
    // Older public attendance records do not contain settlement receipts.
    // Show participation only, excluding open/future editions and duplicates.
    let historical = [];
    try { historical = await readPublic('stats/history'); } catch { /* curated records are still available */ }
    const warsawDay = new Intl.DateTimeFormat('sv-SE',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:'Europe/Warsaw'}).format(new Date());
    const monthOfAccess = warsawDay.slice(0,7);
    const records = new Map();
    for (const row of [...historical,...manualEditions]) {
      if (/^\d{4}-(0[1-9]|1[0-2])$/.test(row.month) && (row.month < monthOfAccess || (row.month === monthOfAccess && Number(warsawDay.slice(8)) >= 5)) && !confirmed.has(row.month) && Number(row.users)>0) {
        records.set(row.month,{month:row.month,users:Number(row.users)});
      }
    }
    const older = [...records.values()].sort((a,b)=>b.month.localeCompare(a.month));
    addHistory(content,'Historia uczestnictwa',older);
    if (!settled.length && older.length) {
      byId('past-title').textContent = 'Z historii Wingmana';
      summary.textContent = editionLine(older[0]);
    }
  }
  loadArchive().catch(() => {
    byId('past-summary').textContent = 'Nie udało się wczytać historii. ';
    const retry = element('button','Spróbuj ponownie');
    retry.type = 'button';
    retry.onclick = () => location.reload();
    byId('past-summary').append(retry);
  });
  function openLinkedSection() {
    const target = document.getElementById(location.hash.slice(1));
    const disclosure = target?.closest('details');
    if (disclosure) disclosure.open = true;
  }
  window.addEventListener('hashchange',openLinkedSection);
  document.querySelectorAll('.mast a[href^="#"]').forEach(link => link.addEventListener('click',() => {
    const section = document.getElementById(link.hash.slice(1));
    if (section?.tagName === 'DETAILS') section.open = true;
  }));
  openLinkedSection();
  let posts = [], shown = 3;
  function newsItem(post) {
    const card = element('article',''); card.className = 'entry';
    if (/^https:\/\/|^data:image\/(png|jpeg|webp|gif);base64,/i.test(post.image_url || '')) {
      const image = document.createElement('img'); image.alt=''; image.loading='lazy'; image.src=post.image_url; card.append(image);
    }
    const date = new Date(post.created_at);
    if (Number.isFinite(date.getTime())) {
      const time = element('time',date.toLocaleDateString('pl-PL',{day:'numeric',month:'long',year:'numeric'})); time.dateTime = date.toISOString(); card.append(time);
    }
    const body = String(post.content || '');
    const text = element('p',body.length > 220 ? body.slice(0,220)+'…' : body);
    card.append(element('h3',post.title),text);
    if (body.length > 220) {
      const more = element('button','Czytaj dalej'); more.type='button';
      more.onclick=()=>{const open=more.getAttribute('aria-expanded')==='true';text.textContent=open?body.slice(0,220)+'…':body;more.textContent=open?'Czytaj dalej':'Zwiń';more.setAttribute('aria-expanded',String(!open));};
      more.setAttribute('aria-expanded','false');card.append(more);
    }
    if (!preview && Number.isSafeInteger(post.id)) {
      const like=element('button','Polub · ');const count=element('span',String(post.likes||0));count.id='like-count-'+post.id;
      like.id='like-btn-'+post.id;like.append(count);like.onclick=()=>window.likePulsPost(post.id);card.append(like);
      if (window.WingmanPuls.allowed()) {
        const remove=element('button','Usuń wpis');remove.onclick=()=>window.deletePulsPost(post.id);card.append(remove);
      }
    }
    return card;
  }
  function renderNews() {
    const feed=byId('news-feed');feed.replaceChildren(...posts.slice(0,shown).map(newsItem));
    if(!posts.length) feed.append(element('p','Nowe wiadomości od organizatora pojawią się tutaj.'));
    byId('more-news').hidden=shown>=posts.length;
  }
  window.addEventListener('wingman-puls-permissions', () => { if (posts.length) renderNews(); });
  window.loadPulsPosts = async () => {
    try { posts=await readPublic('puls/posts');if(!Array.isArray(posts)) throw new Error();renderNews(); }
    catch { const retry=element('button','Spróbuj ponownie');retry.onclick=window.loadPulsPosts;byId('news-feed').replaceChildren(element('p','Nie udało się pobrać aktualności.'),retry); }
  };
  byId('more-news').onclick = () => {shown+=3;renderNews();};
  window.loadPulsPosts();
})();

(() => {
  const study = document.querySelector('.research');
  if (!study) return;
  const tablist = study.querySelector('.research-tabs');
  const tabs = [...tablist.querySelectorAll('[role=tab]')];
  const panels = [...study.querySelectorAll('.research-step')];
  const pager = study.querySelector('.research-pager');
  const back = pager.querySelector('[data-back]');
  const forward = pager.querySelector('[data-forward]');
  let active = 0;

  function selectStep(index, focusTab = false) {
    active = index;
    tabs.forEach((tab, n) => {
      const current = n === index;
      tab.tabIndex = current ? 0 : -1;
      tab.setAttribute('aria-selected', String(current));
      panels[n].hidden = !current;
    });
    back.disabled = index === 0;
    forward.textContent = index === tabs.length - 1 ? 'Od początku ↺' : 'Dalej →';
    if (focusTab) tabs[index].focus();
  }

  tabs.forEach((tab, n) => {
    panels[n].setAttribute('role', 'tabpanel');
    panels[n].setAttribute('aria-labelledby', tab.id);
    panels[n].tabIndex = 0;
    tab.addEventListener('click', () => selectStep(n));
    tab.addEventListener('keydown', event => {
      const count = tabs.length;
      const target = {ArrowLeft:(n + count - 1) % count, ArrowRight:(n + 1) % count, Home:0, End:count - 1}[event.key];
      if (target === undefined) return;
      event.preventDefault();
      selectStep(target, true);
    });
  });
  back.addEventListener('click', () => selectStep(Math.max(0, active - 1), true));
  forward.addEventListener('click', () => selectStep((active + 1) % tabs.length, true));
  selectStep(0);
  tablist.hidden = false;
  pager.hidden = false;
  study.classList.add('research-ready');

  const dialog = study.querySelector('dialog');
  if (typeof dialog.showModal !== 'function') return;
  const close = dialog.querySelector('[data-close]');
  const zoom = dialog.querySelector('[data-zoom]');
  const viewport = dialog.querySelector('.research-scroll');
  const photo = viewport.querySelector('img');
  const gallery = viewport.querySelector('.research-shelf-detail');
  function setZoom(enabled) {
    viewport.classList.toggle('is-actual', enabled);
    zoom.setAttribute('aria-pressed', String(enabled));
    zoom.textContent = enabled ? 'Dopasuj' : 'Widok 1:1';
  }
  panels.forEach(panel => {
    const frame = panel.querySelector('.research-frame');
    const source = frame.querySelector('img');
    const row = frame.querySelector('.research-book-row');
    if (row) frame.querySelector('.shelf-expand').hidden = false;
    frame.querySelectorAll('.research-expand, .research-crop').forEach(link => link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      dialog.querySelector('strong').textContent = frame.querySelector('.research-caption').textContent;
      gallery.hidden = !row;
      photo.hidden = Boolean(row);
      if (row) {
        gallery.replaceChildren(row.cloneNode(true));
      } else {
        photo.src = source.currentSrc || source.src;
        photo.alt = source.alt;
      }
      setZoom(false);
      dialog.showModal();
      viewport.scrollTo(0, 0);
      close.focus();
    }));
  });
  zoom.addEventListener('click', () => setZoom(zoom.getAttribute('aria-pressed') === 'false'));
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
})();
