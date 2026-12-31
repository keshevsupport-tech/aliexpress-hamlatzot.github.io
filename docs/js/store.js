import { h, num, price, priceText, dateText, displayName, photo } from './ui.js';

const $ = id => document.getElementById(id);
const FIRST = 15, STEP = 30;
const SORTS = {
  sales: (a, b) => b.sales180 - a.sales180,
  cheap: (a, b) => a.price - b.price,
  off: (a, b) => b.discount - a.discount,
  fb: (a, b) => (b.positive ?? 0) - (a.positive ?? 0)
};
const EMPTY = { q: '', cat: '', video: '', coupon: '', max: '', sort: '', p: '' };

let products = [], state = { ...EMPTY }, limit = FIRST, listScroll = 0;

// קופון שעוד לא התחיל או שפג תוקפו לא מוצג
const at = s => new Date(s.replace(' ', 'T'));
const coupon = p => {
  const c = p.coupon, now = new Date();
  return c && c.value && (!c.start || at(c.start) <= now) && (!c.end || at(c.end) > now) ? c : null;
};

/* ---------- כתובת הדף: לכל מוצר ולכל חיפוש יש קישור משלו ---------- */
const readUrl = () => {
  const u = new URLSearchParams(location.search);
  return Object.fromEntries(Object.keys(EMPTY).map(k => [k, u.get(k) || '']));
};
const urlFor = s => {
  const u = new URLSearchParams(Object.entries(s).filter(([, v]) => v));
  return u.size ? '?' + u : './';
};
function go(change, { replace = false } = {}) {
  if (!state.p) listScroll = scrollY;
  const wasProduct = !!state.p;
  state = { ...state, ...change };
  if (!('p' in change)) limit = FIRST;
  history[replace ? 'replaceState' : 'pushState'](null, '', urlFor(state));
  render();
  if (state.p) scrollTo(0, 0);
  else if (wasProduct) scrollTo(0, listScroll);
}

/* ---------- סינון ---------- */
const matches = (p, s) => {
  const words = s.q.toLowerCase().split(/\s+/).filter(Boolean);
  return words.every(w => p.search.includes(w)) && (!s.video || p.video) && (!s.coupon || coupon(p)) && (!s.max || p.price <= Number(s.max));
};

/* ---------- רשימת המוצרים ---------- */
const open = p => e => {
  if (e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
  e.preventDefault();
  go({ p: p.id });
};
const productUrl = p => urlFor({ ...EMPTY, p: p.id });

function card(p) {
  const c = coupon(p), name = displayName(p);
  return h('article', { class: 'card' },
    h('a', { class: 'pic', href: productUrl(p), onclick: open(p), 'aria-label': 'לפרטים על ' + name },
      photo(p.images[0], '', 'square'),
      p.video && playIcon()),
    h('div', { class: 'tag' }, price(p.price, p.currency)),
    p.discount > 0 && h('p', { class: 'was' }, h('s', {}, price(p.originalPrice, p.currency)), ' ', h('b', {}, p.discount + '% הנחה')),
    h('h3', { dir: 'auto' }, name),
    h('p', { class: 'facts' }, p.positive ? [p.positive.toFixed(1) + '% דירוגים חיוביים', h('br')] : null, num(p.sales180) + ' נמכרו בחצי שנה'),
    c && h('p', { class: 'has-coupon' }, 'קופון: עוד ', price(c.value, p.currency), ' הנחה'),
    h('a', { class: 'buy', href: p.link, target: '_blank', rel: 'sponsored noopener' }, 'לקנייה בעלי אקספרס'));
}

function playIcon() {
  const s = h('span', { class: 'play' });
  s.innerHTML = '<svg viewBox="0 0 16 16" role="img" aria-label="יש סרטון"><path d="M4 2L14 8L4 14Z"/></svg>';
  return s;
}

function renderList() {
  const base = products.filter(p => matches(p, state));
  const list = base.filter(p => !state.cat || p.category === state.cat);
  if (SORTS[state.sort]) list.sort(SORTS[state.sort]);

  const chip = (label, value, n) => h('button', { type: 'button', 'aria-pressed': String(state.cat === value), onclick: () => go({ cat: value }) }, label + ' ', h('span', {}, String(n)));
  $('cats').replaceChildren(chip('הכול', '', base.length), ...categories.map(c => chip(c, c, base.filter(p => p.category === c).length)));

  $('count').textContent = list.length === 1 ? 'מוצר אחד' : num(list.length) + ' מוצרים';
  $('grid').replaceChildren(...list.slice(0, limit).map(card));
  const left = list.length - limit;
  $('more').hidden = left <= 0;
  $('more').textContent = left === 1 ? 'הצגת מוצר נוסף' : `הצגת עוד ${Math.min(left, STEP)} מוצרים`;

  $('notice').hidden = list.length > 0;
  if (!list.length) $('notice').replaceChildren(
    h('p', {}, 'אין מוצר שמתאים לחיפוש הזה.'),
    h('button', { type: 'button', class: 'solid', onclick: () => go({ ...EMPTY }) }, 'הצגת כל המוצרים'));

  if (document.activeElement !== $('q')) $('q').value = state.q;
  $('search-btn').textContent = state.q ? 'ניקוי' : 'חיפוש';
  $('f-video').checked = !!state.video;
  $('f-coupon').checked = !!state.coupon;
  $('f-max').value = state.max;
  $('f-sort').value = state.sort;
}

/* ---------- עמוד מוצר ---------- */
function gallery(p, name) {
  const stage = h('div', { class: 'stage' });
  const views = p.images.map((url, i) => ({ label: p.images.length > 1 ? 'תמונה ' + (i + 1) : 'תמונה', make: () => photo(url, name, 'square') }));
  if (p.video) views.push({ label: 'סרטון', make: () => {
    const v = h('video', { src: p.video, controls: true, autoplay: true, playsinline: '', class: 'square', 'aria-label': 'סרטון של ' + name });
    v.addEventListener('error', () => v.replaceWith(h('div', { class: 'no-pic square' },
      h('p', {}, 'הסרטון לא נטען כאן.'), h('a', { href: p.link, target: '_blank', rel: 'sponsored noopener' }, 'לצפייה בעמוד המוצר בעלי אקספרס'))));
    return v;
  } });
  const buttons = views.map((v, i) => h('button', { type: 'button', onclick: () => show(i) }, v.label));
  const show = i => {
    stage.replaceChildren(views[i].make());
    buttons.forEach((b, n) => b.setAttribute('aria-pressed', String(n === i)));
  };
  show(0);
  return h('div', { class: 'gallery' }, stage, views.length > 1 && h('div', { class: 'views', role: 'group', 'aria-label': 'תמונות וסרטון' }, buttons));
}

function couponBox(p, c) {
  const btn = h('button', { type: 'button', onclick: async () => {
    try { await navigator.clipboard.writeText(c.code); btn.textContent = 'הקוד הועתק'; }
    catch { btn.textContent = 'הקוד: ' + c.code; }
  } }, 'העתקת ' + c.code);
  return h('div', { class: 'coupon' },
    h('div', {}, h('b', {}, 'עוד ', price(c.value, p.currency), ' הנחה עם הקופון'),
      h('span', {}, c.minSpend ? ['בקנייה מ־', price(c.minSpend, p.currency), ' ומעלה'] : 'ללא מינימום קנייה', c.end && ', עד ' + dateText(c.end))),
    btn);
}

function renderProduct() {
  const box = $('product'), p = products.find(x => x.id === state.p);
  const back = h('a', { class: 'back', href: './', onclick: e => { e.preventDefault(); go({ p: '' }); } });
  back.innerHTML = '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M6 3L12 9L6 15"/></svg>';
  back.append('חזרה לכל המוצרים');
  if (!p) {
    document.title = 'המוצר לא נמצא | ' + SITE.name;
    box.replaceChildren(back, h('div', { class: 'notice' }, h('p', {}, 'המוצר הזה כבר לא מופיע באתר.')));
    return;
  }
  const name = displayName(p), c = coupon(p);
  document.title = name + ' | ' + SITE.name;
  const share = 'https://wa.me/?text=' + encodeURIComponent(`${name} ב־${priceText(p.price, p.currency)} ${p.link}`);
  const fact = (label, value) => h('div', {}, h('dt', {}, label), h('dd', {}, h('bdi', {}, value)));
  const similar = products.filter(x => x.category === p.category && x.id !== p.id).slice(0, 5);

  box.replaceChildren(back,
    h('div', { class: 'detail' },
      gallery(p, name),
      h('div', { class: 'info' },
        h('h1', { dir: 'auto', tabindex: '-1' }, name),
        h('div', { class: 'price-row' },
          h('div', { class: 'tag big' }, price(p.price, p.currency)),
          p.discount > 0 && h('p', { class: 'was' }, h('s', {}, price(p.originalPrice, p.currency)), h('br'), h('b', {}, p.discount + '% הנחה'))),
        h('p', { class: 'small' }, `המחיר נכון ל־${dateText(p.updated)} ועשוי להשתנות לפי הדגם שבוחרים.`),
        c && couponBox(p, c),
        h('div', { class: 'actions' },
          h('a', { class: 'buy', href: p.link, target: '_blank', rel: 'sponsored noopener' }, 'לקנייה בעלי אקספרס'),
          h('a', { class: 'share', href: share, target: '_blank', rel: 'noopener' }, 'שיתוף בוואטסאפ')),
        h('dl', {},
          p.positive && fact('דירוגים חיוביים', p.positive.toFixed(1) + '%'),
          fact('נמכרו בחצי שנה', num(p.sales180)),
          SITE.freeShipping && fact('משלוח לישראל', 'חינם')),
        p.name && [h('p', { class: 'small orig' }, 'השם המקורי בעלי אקספרס'), h('p', { dir: 'ltr', class: 'title-en' }, p.title)])),
    similar.length ? h('h2', {}, 'עוד מאותה קטגוריה') : '',
    h('div', { class: 'grid' }, similar.map(x => h('a', { class: 'mini', href: productUrl(x), onclick: open(x) },
      photo(x.images[0], '', 'square'), h('span', { class: 'tag' }, price(x.price, x.currency)), h('span', { dir: 'auto', class: 'mini-name' }, displayName(x))))));
  box.querySelector('h1').focus({ preventScroll: true });
}

function render() {
  $('catalog').hidden = !!state.p;
  $('product').hidden = !state.p;
  if (state.p) renderProduct();
  else { $('product').replaceChildren(); document.title = pageTitle; renderList(); }
}

/* ---------- הפעלה ---------- */
const pageTitle = document.title;
let categories = [];

try {
  const res = await fetch('data/products.json', { cache: 'no-cache' });
  if (!res.ok) throw new Error(res.status);
  products = (await res.json()).products.filter(p => !p.hidden);
  products.forEach(p => { p.search = [p.name, p.title, p.category].join(' ').toLowerCase(); });

  const size = new Map();
  products.forEach(p => size.set(p.category, (size.get(p.category) || 0) + 1));
  categories = [...size.keys()].sort((a, b) => size.get(b) - size.get(a));

  $('intro').textContent = `${products.length === 1 ? 'מוצר אחד' : num(products.length) + ' מוצרים'}${SITE.freeShipping ? ' עם משלוח חינם לישראל' : ''}. ` + $('intro').textContent;
  $('sticker-text').textContent = SITE.freeShipping ? 'משלוח חינם לישראל' : SITE.name;
  $('parcel-pics').replaceChildren(...products.slice(0, 3).map(p => photo(p.images[0], '')));
  const anyCoupon = products.some(coupon);
  $('nav-coupon').hidden = $('coupon-filter').hidden = !anyCoupon;

  state = readUrl();
  render();

  let typing;
  $('q').addEventListener('input', e => { clearTimeout(typing); typing = setTimeout(() => go({ q: e.target.value.trim() }, { replace: true }), 120); });
  const searchNow = value => { clearTimeout(typing); $('q').value = value; go({ q: value.trim() }, { replace: true }); };
  $('search').addEventListener('submit', e => { e.preventDefault(); searchNow($('q').value); });
  $('search-btn').addEventListener('click', () => { searchNow(state.q ? '' : $('q').value); $('q').focus(); });
  $('f-video').addEventListener('change', e => go({ video: e.target.checked ? '1' : '' }));
  $('f-coupon').addEventListener('change', e => go({ coupon: e.target.checked ? '1' : '' }));
  $('f-max').addEventListener('change', e => go({ max: e.target.value }));
  $('f-sort').addEventListener('change', e => go({ sort: e.target.value }));
  $('more').addEventListener('click', () => {
    const from = $('grid').children.length;
    limit += STEP;
    renderList();
    $('grid').children[from]?.querySelector('a').focus({ preventScroll: true });
  });
  for (const a of document.querySelectorAll('[data-nav]')) a.addEventListener('click', e => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    const u = new URLSearchParams(a.search);
    go({ ...EMPTY, ...Object.fromEntries(u) });
    scrollTo(0, 0);
  });
  addEventListener('popstate', () => { const was = state.p; state = readUrl(); render(); scrollTo(0, was && !state.p ? listScroll : 0); });
} catch (e) {
  console.error(e);
  $('count').textContent = 'רשימת המוצרים לא נטענה';
  $('notice').hidden = false;
  $('notice').textContent = 'כדאי לרענן את הדף. אם זה חוזר, צריך לבדוק שהקובץ data/products.json קיים ותקין.';
}
