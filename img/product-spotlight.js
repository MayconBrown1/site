import { collection, documentId, getDocs, getDocsFromServer, getFirestore, limit, orderBy, query, startAfter, where } from 'https://www.gstatic.com/firebasejs/11.9.1/firebase-firestore.js';
import { formatPrice, getCatalogFirebaseApps, listPublicCatalogs } from '/software/assets/firebase.js?v=tools-1';

import { initializeApp, getApps } from 'https://www.gstatic.com/firebasejs/11.9.1/firebase-app.js';
import { detailPath } from '/img/catalog-detail-url.js?v=1';

const PERIOD = 7000;
const PAUSE = 120000;
const PAUSE_KEY = 'mb-spotlight-pause-v1';
const STATE_KEY = 'mb-spotlight-rotation-v4';
const COURSE_RETRY = 30000;
const BATCH = 8;
const catalogs = listPublicCatalogs();
const groups = catalogs.map(({basePath, categories}, i) =>
  Object.keys(categories).map(category => ({basePath, i, category})));
groups.push([{ static: 'service' }, { static: 'tools' }]);
const courseKind = groups.length;
groups.push([{ static: 'courses' }]);
const kinds = groups.map((_, i) => i);
const defaultState = () => ({
  streams: kinds.map(() => ({group: 0, cursor: '', queue: []})),
  bag: [], last: -1, current: null, next: 0
});
const load = (storage, key) => {
  try { return JSON.parse(window[storage].getItem(key)); } catch { return null; }
};
const save = (storage, key, value) => {
  try { window[storage].setItem(key, JSON.stringify(value)); } catch { /* storage unavailable */ }
};
const saved = load('sessionStorage', STATE_KEY);
let state = saved && saved.streams?.length === kinds.length && Array.isArray(saved.bag)
  ? saved : defaultState();
let pausedUntil = +load('localStorage', PAUSE_KEY) || 0;
let clock, loading = false, apps, nextCourseFetch = 0;
const sync = () => save('sessionStorage', STATE_KEY, {
  ...state,
  streams: state.streams.map((stream, kind) => kind === courseKind ? {...stream, queue: []} : {...stream,queue:stream.queue.filter(p=>!p.isTool)}),
  current: (state.current?.isCourse || state.current?.isTool) ? null : state.current
});
const originURL = (raw, base = location.origin) => {
  if (typeof raw !== 'string' || !raw.trim()) return '';
  try {
    const url = new URL(raw, base);
    return !url.username && !url.password && (url.origin === location.origin || (url.protocol === 'https:' && url.host === 'pay.cakto.com.br')) ? url.href : '';
  } catch { return ''; }
};
function imageURL(raw) {
  if (typeof raw !== 'string' || !raw.trim()) return '';
  try {
    const url = new URL(raw.trim(), location.origin);
    // Old catalog entries may still use http:// for an image on this storefront.
    if (url.protocol === 'http:' && location.protocol === 'https:' &&
        url.hostname === location.hostname && !url.port) url.protocol = 'https:';
    if (url.username || url.password) return '';
    return url.protocol === 'https:' || url.origin === location.origin ? url.href : '';
  } catch { return ''; }
}
const fallbackImage = '/img/icone.png';
const priceText = value => {
  const raw = String(value ?? '').trim();
  if (!/^(?:R\$\s*)?\d[\d.,]*$/i.test(raw)) return '';
  const digits = raw.replace(/^R\$\s*/i, '');
  const n = Number(digits.includes(',') ? digits.replaceAll('.', '').replace(',', '.') : digits);
  if (!Number.isFinite(n) || n < 0) return '';
  return new Intl.NumberFormat('pt-BR', {style: 'currency', currency: 'BRL'}).format(n);
};
const card = document.createElement('aside');
card.id = 'mb-product-spotlight';
card.hidden = true;
card.setAttribute('aria-label','Produto em destaque');
const shadow = card.attachShadow({mode:'open'});
const style = document.createElement('style');
style.textContent = `
:host{position:fixed;display:block;z-index:28;left:max(12px,env(safe-area-inset-left));bottom:calc(var(--mb-spotlight-offset,12px) + env(safe-area-inset-bottom));width:min(298px,calc(100% - 24px));box-sizing:border-box;color:#152920;font:500 13px/1.3 system-ui,sans-serif;color-scheme:light}
:host([hidden]){display:none}
.box{display:flex;align-items:center;min-width:0;border:1px solid #b9cfc1;border-radius:14px;background:#fcfdf9;box-shadow:0 4px 18px #162b1e26}
a{flex:1;min-width:0;display:flex;align-items:center;gap:9px;padding:8px;border-radius:13px;color:inherit;text-decoration:none}
a:hover strong{text-decoration:underline}
a:focus-visible,button:focus-visible{outline:2px solid #167144;outline-offset:1px}
img{flex:0 0 42px;width:42px;height:42px;object-fit:contain;border-radius:8px;background:#eef3ed}
.copy{min-width:0;display:grid;gap:1px}
.label{font-size:11px;color:#3f614d} strong{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px;font-weight:750}
.price{font-weight:700;color:#12663e}
button{align-self:stretch;flex:0 0 44px;min-height:44px;padding:0;border:0;border-radius:0 13px 13px 0;background:transparent;color:#3f614d;font:400 23px/1 system-ui;cursor:pointer}
button:hover{background:#ebf3ed}
@media(max-height:340px){:host{display:none}}
`;
const box = document.createElement('div');
box.className = 'box';
const link = document.createElement('a');
const picture = document.createElement('img');
picture.alt = '';
picture.decoding = 'async';
picture.referrerPolicy = 'no-referrer';
picture.addEventListener('error', () => {
  if (picture.getAttribute('src') === fallbackImage) picture.hidden = true;
  else picture.src = fallbackImage;
});
const copy = document.createElement('span');
copy.className = 'copy';
const label = document.createElement('span');
label.className = 'label';
const name = document.createElement('strong');
const price = document.createElement('span');
price.className = 'price';
copy.append(label, name, price);
link.append(picture, copy);
const close = document.createElement('button');
close.type = 'button';
close.setAttribute('aria-label', 'Ocultar destaques por dois minutos');
close.title = 'Ocultar por dois minutos';
close.textContent = '×';
box.append(link, close);
shadow.append(style, box);

async function getService() {
  const response = await fetch('/formatacao.html', {signal: AbortSignal.timeout(5000)});
  if (!response.ok) return [];
  const page = new DOMParser().parseFromString(await response.text(), 'text/html');
  const amount = page.querySelector('.price-card .text-4xl')?.textContent;
  const value = priceText(amount);
  if (!value) return [];
  return [{ name: 'Formatação remota', price: value, href: '/formatacao.html',
    image: '/img/ferramenta-formatacao.svg' }];
}

async function getTools() {
  const {loadTools} = await import('/ferramentas/catalog-data.js?v=visibilidade-1');
  return (await loadTools()).map(p=>({name:p.name,price:p.price,image:p.image,href:p.href,isTool:true}));
}

async function getCourses() {
  const appName = 'mb-spotlight-courses';
  const app = getApps().find(a => a.name === appName)
    ?? initializeApp({projectId: 'mayconbrown-bda8c'}, appName);
  const courses = collection(getFirestore(app), 'cursos');
  let timeout;
  const result = await Promise.race([
    getDocsFromServer(query(courses, where('publicado', '==', true))),
    new Promise((_, reject) => { timeout = setTimeout(reject, 5500); })
  ]).finally(() => clearTimeout(timeout));
  return result.docs.flatMap(doc => {
    const data = doc.data();
    const name = typeof data.nome === 'string' ? data.nome.trim() : '';
    const href = detailPath('curso',doc.id);
    if (!name || !href || data.publicado !== true) return [];
    const price = typeof data.preco === 'string' ? data.preco.trim() : '';
    return [{name, href, price: priceText(price) || price,
      image: imageURL(data.imagem) || '/img/curso-destaque.svg', isCourse: true}];
  });
}

function advanceGroup(stream, kind) {
  stream.group = (stream.group + 1) % groups[kind].length;
  stream.cursor = '';
}
async function fill(kind) {
  const stream = state.streams[kind];
  const group = groups[kind][stream.group];
  if (group.static) {
    advanceGroup(stream, kind);
    if (group.static === 'courses') {
      stream.queue = shuffle(await getCourses().catch(() => []));
      if (!stream.queue.length) nextCourseFetch = Date.now() + COURSE_RETRY;
    } else {
      stream.queue = await (group.static === 'tools' ? getTools() : getService()).catch(() => []);
    }
    return;
  }
  try {
    apps ??= getCatalogFirebaseApps();
    const catalog = collection(getFirestore(apps[group.i]), group.category);
    const clauses = [orderBy(documentId()), limit(BATCH)];
    if (stream.cursor) clauses.splice(1, 0, startAfter(stream.cursor));
    let timeout;
    const snap = await Promise.race([
      getDocs(query(catalog, ...clauses)),
      new Promise((_, reject) => { timeout = setTimeout(reject, 7000); })
    ]).finally(() => clearTimeout(timeout));
    if (snap.size < BATCH) advanceGroup(stream, kind);
    else stream.cursor = snap.docs.at(-1).id;
    stream.queue = snap.docs.flatMap(doc => {
      const p = doc.data();
      const name = typeof p.nome === 'string' ? p.nome.trim() : '';
      if (!name || p.ativo === false || p.publicado === false || p.visivel === false) return [];
      const params = new URLSearchParams({categoria: group.category, id: doc.id});
      return [{name, price: priceText(p.valor) || formatPrice(null),
        image: imageURL(p.imagem), href: `${group.basePath}/produto/?${params}`}];
    });
  } catch { advanceGroup(stream, kind); }
}

const pending = new Map();
function warm() {
  for (const kind of kinds) {
    const stream = state.streams[kind];
    if (stream.queue.length || pending.has(kind) ||
        (kind === courseKind && Date.now() < nextCourseFetch)) continue;
    pending.set(kind, fill(kind).finally(() => { pending.delete(kind); sync(); }));
  }
}
function shuffle(items) {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
function takeNext() {
  const here = new URL(location.href);
  for (const stream of state.streams) {
    stream.queue = stream.queue.filter(product => {
      const url = originURL(product.href);
      if (!url) return false;
      const there = new URL(url);
      return here.pathname !== there.pathname || here.search !== there.search;
    });
  }
  const ready = kinds.filter(kind => state.streams[kind].queue.length);
  if (!ready.length) return;
  if (!state.bag.length) state.bag = shuffle(kinds);
  const eligible = ready.filter(kind => kind !== state.last);
  // Don't fall back to another product of the same type while the others load.
  if (!eligible.length) return;
  const kind = state.bag.find(entry => eligible.includes(entry)) ?? shuffle(eligible)[0];
  state.bag = state.bag.filter(entry => entry !== kind);
  state.last = kind;
  return state.streams[kind].queue.shift();
}

function place() {
  let offset = 12;
  const rect = card.getBoundingClientRect();
  for (const item of document.querySelectorAll('a[href],button,[role="button"],[role="banner"]')) {
    if (item === card || card.contains(item)) continue;
    const r = item.getBoundingClientRect();
    if (!r.width || !r.height || r.top < innerHeight - 145 || r.bottom > innerHeight + 3 ||
        r.right <= rect.left || r.left >= rect.right || r.top >= innerHeight) continue;
    let ancestor = item;
    while (ancestor && ancestor !== document.body) {
      if (getComputedStyle(ancestor).position === 'fixed') {
        offset = Math.max(offset, Math.ceil(innerHeight - r.top + 8));
        break;
      }
      ancestor = ancestor.parentElement;
    }
  }
  card.style.setProperty('--mb-spotlight-offset', `${offset}px`);
}
function render(product) {
  const href = originURL(product.href);
  if (!href || typeof product.name !== 'string') return;
  const here = new URL(location.href);
  const there = new URL(href);
  if (here.pathname === there.pathname && here.search === there.search) {
    card.hidden = true;
    return;
  }
  link.href = href;
  const headline = product.isCourse ? 'Curso em destaque' : 'Produto em destaque';
  label.textContent = headline;
  card.setAttribute('aria-label', headline);
  name.textContent = product.name;
  name.title = product.name;
  price.textContent = product.price;
  picture.hidden = false;
  picture.src = imageURL(product.image) || fallbackImage;
  if (!card.isConnected) document.body.append(card);
  card.hidden = false;
  place();
}
function schedule(ms) {
  clearTimeout(clock);
  clock = setTimeout(tick, Math.max(0, ms));
}
async function tick() {
  clearTimeout(clock);
  if (document.hidden) return;
  const pause = pausedUntil - Date.now();
  if (pause > 0) { card.hidden = true; schedule(pause); return; }
  if (document.querySelector('dialog[open],[aria-modal="true"]:not([hidden])')) {
    card.hidden = true;
    schedule(1500);
    return;
  }
  if (loading) return;
  warm();
  const remaining = state.next - Date.now();
  if (remaining > 0) {
    if (card.hidden && state.current) render(state.current);
    schedule(remaining);
    return;
  }
  if (!card.hidden && (card.matches(':hover') || shadow.activeElement)) {
    schedule(1000);
    return;
  }
  loading = true;
  try {
    const product = takeNext();
    state.next = Date.now() + (product ? PERIOD : 2000);
    state.current = product ?? null;
    if (!product) card.hidden = true;
    sync();
    if (product && !document.hidden && pausedUntil <= Date.now()) { render(product); warm(); }
  } finally {
    loading = false;
    schedule(pausedUntil > Date.now() ? pausedUntil - Date.now() : state.next - Date.now());
  }
}
close.addEventListener('click', () => {
  pausedUntil = Date.now() + PAUSE;
  save('localStorage', PAUSE_KEY, pausedUntil);
  card.hidden = true;
  schedule(PAUSE);
});
window.addEventListener('storage', event => {
  if (event.key === PAUSE_KEY) {
    pausedUntil = +load('localStorage', PAUSE_KEY) || 0;
    tick();
  }
});
window.addEventListener('pageshow', event => {
  if (event.persisted) {
    pausedUntil = +load('localStorage', PAUSE_KEY) || 0;
    tick();
  }
});
document.addEventListener('visibilitychange', tick);
window.addEventListener('resize', () => { if (!card.hidden) place(); }, {passive:true});
schedule(Math.max(1200, pausedUntil - Date.now()));
