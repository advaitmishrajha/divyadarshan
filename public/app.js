const $ = id => document.getElementById(id);
const el = (t, p = {}, ...c) => { const e = Object.assign(document.createElement(t), p); e.append(...c); return e; };
const link = (href, text) => el('a', { href, target: '_blank', rel: 'noopener' }, text);
const when = r => r.date ? new Date(r.date + '-15').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }) : '';
const CHECKED = '7 December 2026'; // when the feeds in shrines.json were last confirmed live
const SOURCE = { temple: 'Temple’s own channel', named: 'Channel in the temple’s name, not confirmed as official', broadcaster: 'Broadcaster or government channel', public: 'Public video by a visitor or fan' };
// Every shrine has exactly one type: what the visitor will see.
const TYPES = [
  ['live', 'Live feed', 'live'], ['programme', 'Live temple programme', 'live'],
  ['recorded', 'Recorded by the temple'], ['public', 'Recorded, from public sources'],
  ['photo', 'Photo'], ['painting', 'Painting'], ['link', 'On another site'],
  ['off', 'Not broadcasting now'], ['none', 'Not available yet'],
];
const ended = new Set(); // feeds YouTube's player has told us are not live
let shrines = [], player = null, turn = 0;
function type(s) {
  if (s.feed && !ended.has(s.id)) return s.kind === 'events' ? 'programme' : 'live';
  if (s.recorded) return s.recorded.source === 'temple' ? 'recorded' : 'public';
  if (s.photo) return s.photo.type || 'photo';
  return s.channel || s.video ? 'off' : s.kind;
}
const api = new Promise(ok => { window.onYouTubeIframeAPIReady = ok; document.head.append(el('script', { src: 'https://www.youtube.com/iframe_api' })); });
function video(stage, s, src, isFeed) {
  const f = el('iframe', { src: `https://www.youtube-nocookie.com/embed/${src}&autoplay=1&mute=1&rel=0&enablejsapi=1&origin=${encodeURIComponent(location.origin)}`, title: `${isFeed ? 'Live' : 'Recorded'} video from ${s.name}`, allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen', referrerPolicy: 'strict-origin-when-cross-origin' });
  stage.append(f);
  const mine = turn;
  const fail = () => {
    if (mine !== turn) return;
    if (isFeed) { ended.add(s.id); list(); return view(); }
    stage.replaceChildren(el('div', { className: 'msg' }, el('strong', {}, 'This video will not play here'), link('https://www.youtube.com/watch?v=' + s.recorded.video, 'Open on YouTube')));
  };
  api.then(() => {
    if (mine !== turn) return;
    player = new YT.Player(f, { events: {
      onError: fail,
      onStateChange: e => { if (isFeed && e.data === 1 && e.target.getVideoData?.().isLive === false) fail(); },
    } });
  });
}
const filtered = () => shrines.filter(s => (!$('g').value || s.group === $('g').value) && (!$('s').value || s.state === $('s').value));
// Searchable drop-down. Opens showing every shrine; typing narrows it.
function combo() {
  const q = $('q'), box = $('opts');
  let at = -1;
  const rows = () => [...box.querySelectorAll('[role=option]')];
  const current = () => shrines.find(s => s.id === location.hash.slice(1))?.name || '';
  const mark = i => {
    rows().forEach((r, n) => r.setAttribute('aria-selected', n === i));
    at = i;
    const r = rows()[i];
    r ? q.setAttribute('aria-activedescendant', r.id) : q.removeAttribute('aria-activedescendant');
    if (r) box.scrollTop = Math.min(r.offsetTop, Math.max(box.scrollTop, r.offsetTop + r.offsetHeight - box.clientHeight));
  };
  const close = () => { box.hidden = true; q.setAttribute('aria-expanded', 'false'); mark(-1); q.value = current(); };
  const pick = id => { location.hash = id; close(); q.blur(); };
  const open = text => {
    const words = text.toLowerCase().split(/\s+/).filter(Boolean);
    const hit = filtered().filter(s => { const h = [s.name, s.deity, s.place, s.state, s.group].join(' ').toLowerCase(); return words.every(w => h.includes(w)); });
    box.replaceChildren(...hit.map(s => {
      const li = el('li', { id: 'opt-' + s.id }, el('b', {}, s.name), el('small', {}, `${s.deity}, ${s.place}. ${TYPES.find(x => x[0] === type(s))[1]}`));
      li.setAttribute('role', 'option');
      li.onmousedown = e => e.preventDefault(); // keep focus in the box
      li.onclick = () => pick(s.id);
      return li;
    }));
    if (!hit.length) box.append(el('li', { className: 'empty' }, 'No shrine matches'));
    box.hidden = false; box.scrollTop = 0; box.scrollIntoView({ block: 'nearest' }); q.setAttribute('aria-expanded', 'true');
    mark(text && hit.length ? 0 : hit.findIndex(s => s.id === location.hash.slice(1)));
  };
  const start = () => { q.value = ''; open(''); }; // empty, so typing starts a fresh search
  q.onfocus = start;
  q.onclick = () => { if (box.hidden) start(); };
  q.oninput = () => open(q.value.trim());
  q.onblur = close;
  q.onkeydown = e => {
    const n = rows().length;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (box.hidden) return start();
      if (n) mark(e.key === 'ArrowDown' ? (at + 1) % n : (at <= 0 ? n : at) - 1);
    } else if (e.key === 'Enter') { e.preventDefault(); if (!box.hidden && rows()[at]) pick(rows()[at].id.slice(4)); }
    else if (e.key === 'Escape' && !box.hidden) { e.preventDefault(); close(); q.select(); }
  };
  addEventListener('hashchange', () => { if (box.hidden) q.value = current(); });
  q.value = current();
}
function list() {
  const hit = filtered();
  $('list').replaceChildren();
  if (!hit.length) $('list').append(el('p', {}, 'No shrine matches. Choose all deities or all states.'));
  for (const [key, label, cls] of TYPES) {
    const items = hit.filter(s => type(s) === key);
    if (!items.length) continue;
    $('list').append(el('h3', { className: cls || '' }, label, el('span', {}, items.length)), el('ul', {}, ...items.map(s => {
      const a = el('a', { href: '#' + s.id }, el('b', {}, s.name), el('small', {}, `${s.deity}, ${s.place}`));
      if (s.id === location.hash.slice(1)) a.setAttribute('aria-current', 'true');
      return el('li', {}, a);
    })));
  }
  const n = k => shrines.filter(s => k.includes(type(s))).length;
  $('count').textContent = `${shrines.length} shrines: ${n(['live', 'programme'])} live feeds, ${n(['recorded', 'public'])} recorded`;
}
function view() {
  const s = shrines.find(x => x.id === location.hash.slice(1));
  if (!s) { history.replaceState(null, '', '#siddhivinayak'); list(); return view(); }
  turn++; player = null;
  document.title = `${s.name} | DivyaDarshan`;
  const t = type(s), stage = el('div', { className: 'stage' }), parts = [stage];
  const msg = (h, ...x) => stage.append(el('div', { className: 'msg' }, el('strong', {}, h), ...x));
  const channel = link(s.channel ? `https://www.youtube.com/channel/${s.channel}` : `https://www.youtube.com/watch?v=${s.video}`, 'Open the temple’s channel');
  let about = '';
  if (t === 'live' || t === 'programme') {
    video(stage, s, s.feed.video + '?', true);
    about = `Confirmed live on ${CHECKED}. ` + (s.unconfirmed ? SOURCE.named + '.' : SOURCE.temple + '.') + (t === 'programme' ? ' It shows rituals and programmes, and may not show the garbha griha.' : ' The curtain may be closed at times.') + (s.rotates ? ' The camera moves between the temple’s deities.' : '');
  } else if (t === 'recorded' || t === 'public') {
    const r = s.recorded;
    video(stage, s, `${r.video}?start=${r.start}`, false);
    about = `Not live.${when(r) ? ` Published ${when(r)}.` : ''} ${SOURCE[r.source]}: ${r.by}.${r.note ? ' ' + r.note : ''}`;
  } else if (t === 'photo' || t === 'painting') {
    stage.append(el('img', { src: s.photo.src, alt: s.photo.caption }));
    parts.push(el('p', { className: 'credit' }, `${s.photo.caption}. `.replace('..', '.'), `${t === 'photo' ? 'Photo' : 'Image'}: ${s.photo.credit}, ${s.photo.licence}. `, link(s.photo.page, 'Source')));
    about = t === 'painting' ? 'This is a painting, not a photo of the murti.' : 'This is a photo, not a live view.';
  } else if (t === 'off') msg('Not broadcasting now', 'Temples often broadcast only at aarti times. ', channel);
  else if (t === 'link') s.site.includes('youtube.com') ? msg('Recorded darshan is on YouTube', 'It cannot play on other sites. ', link(s.site, 'Open on YouTube')) : msg('Darshan is on the temple’s site', link(s.site, 'Open the official site'), s.siteChecked ? '' : el('p', {}, 'We could not check this page automatically.'));
  else msg('Not available yet', s.reason);
  const [, label, cls] = TYPES.find(x => x[0] === t);
  parts.push(el('p', { className: 'badge ' + (cls || '') }, label), el('h1', {}, s.name), el('p', { className: 'where' }, `${s.deity}. ${s.place}, ${s.state}`));
  if (about) parts.push(el('p', { className: 'about' }, about));
  if (s.site && t !== 'link') parts.push(el('p', { className: 'about' }, link(s.site, 'Official temple site')));
  $('view').replaceChildren(...parts);
}
(async () => {
  try { shrines = await (await fetch('shrines.json')).json(); }
  catch { $('count').textContent = 'The shrine list did not load. Reload the page.'; return; }
  shrines.sort((a, b) => a.name.localeCompare(b.name));
  const fill = (id, k) => [...new Set(shrines.map(s => s[k]))].sort().forEach(v => $(id).append(el('option', { value: v }, v)));
  fill('g', 'group'); fill('s', 'state');
  for (const id of ['g', 's']) $(id).addEventListener('input', list);
  addEventListener('hashchange', () => { list(); view(); $('view').focus({ preventScroll: true }); if (innerWidth <= 900) $('view').scrollIntoView(); });
  list(); view(); combo();
})();
