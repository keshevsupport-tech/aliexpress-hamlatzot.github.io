import { h, num, price, photo } from './ui.js';
import { readExport, mergeProducts, applyEdits, toFile, todayInIsrael, OTHER } from './import-core.js';

const $ = id => document.getElementById(id);
const FILE = 'docs/data/products.json';

let site = [];              // המוצרים שכבר באתר
let incoming = [];          // המוצרים מהקבצים שנטענו עכשיו
let edits = {};             // שינויים שנעשו בטבלה, לפי מספר מוצר
const commission = new Map();
let categories = {}, merged = { products: [], added: 0, updated: 0 };

const build = base => {
  const m = mergeProducts(base, incoming);
  return { ...m, products: applyEdits(m.products, edits).products };
};
const dirty = () => incoming.length > 0 || Object.keys(edits).length > 0;
const edit = (id, change) => { edits[id] = { ...edits[id], ...change }; merged = build(site); summary(); };

/* ---------- תצוגה ---------- */
function summary() {
  const list = merged.products, fromFile = new Set(incoming.map(p => p.id));
  const scope = fromFile.size ? list.filter(p => fromFile.has(p.id)) : list;
  const noName = list.filter(p => !p.name && !p.hidden).length;
  const stats = fromFile.size
    ? [['חדשים', merged.added], ['מתעדכנים', merged.updated], ['עם סרטון', scope.filter(p => p.video).length], ['עם קופון', scope.filter(p => p.coupon).length]]
    : [['באתר', list.filter(p => !p.hidden).length], ['מוסתרים', list.filter(p => p.hidden).length], ['עם סרטון', list.filter(p => p.video).length], ['בלי שם בעברית', noName]];
  $('stats').replaceChildren(...stats.map(([t, n]) => h('div', {}, h('dt', {}, t), h('dd', {}, num(n)))));

  const notes = [];
  if (noName) notes.push([h('b', {}, 'חסרים שמות: '), noName === 1 ? 'למוצר אחד אין שם בעברית. בינתיים יוצג השם המקורי מהקובץ.' : `ל־${num(noName)} מוצרים אין שם בעברית. בינתיים יוצג השם המקורי מהקובץ.`]);
  const same = new Map();
  scope.forEach(p => same.set(p.price, (same.get(p.price) || 0) + 1));
  const [top, times] = [...same].sort((a, b) => b[1] - a[1])[0] || [];
  if (times >= 5) notes.push([h('b', {}, 'כדאי לבדוק: '), `${num(times)} מוצרים מופיעים בדיוק באותו מחיר, `, price(top), '. ייתכן שזה מחיר לקונים חדשים או לדגם הזול ביותר.']);
  $('checks').replaceChildren(...notes.map(n => h('li', {}, n)));
  $('save').disabled = !dirty();
}

function rows() {
  const fromFile = new Set(incoming.map(p => p.id));
  const show = { all: () => true, file: p => fromFile.has(p.id), noname: p => !p.name, hidden: p => p.hidden }[$('view').value];
  const list = merged.products.filter(show);
  const names = [...new Set([...Object.keys(categories), OTHER, ...merged.products.map(p => p.category)])];
  $('count').textContent = list.length === 1 ? 'מוצר אחד' : num(list.length) + ' מוצרים';
  $('rows').replaceChildren(...list.map(p => {
    const label = p.name || p.title;
    const name = h('input', { type: 'text', value: p.name, placeholder: p.title, title: p.title, dir: 'auto', 'aria-label': 'שם באתר: ' + label, onchange: e => edit(p.id, { name: e.target.value }) });
    const cat = h('select', { 'aria-label': 'קטגוריה: ' + label, onchange: e => edit(p.id, { category: e.target.value }) }, names.map(n => h('option', { value: n, selected: n === p.category }, n)));
    const on = h('input', { type: 'checkbox', checked: !p.hidden, 'aria-label': 'להציג באתר: ' + label, onchange: e => edit(p.id, { hidden: !e.target.checked }) });
    return h('tr', {},
      h('td', {}, photo(p.images[0], '', 'square')), h('th', { scope: 'row' }, name), h('td', {}, cat),
      h('td', {}, price(p.price, p.currency)), h('td', {}, commission.has(p.id) ? price(commission.get(p.id), p.currency) : 'לא ידוע'),
      h('td', {}, p.video ? 'יש' : 'אין'), h('td', {}, on));
  }));
}
const refresh = () => { merged = build(site); summary(); rows(); };

/* ---------- קריאת קבצים ---------- */
async function load(files) {
  if (!files.length) return;
  $('drop-title').textContent = 'קורא את הקובץ…';
  try {
    const XLSX = await import('./vendor/xlsx.mjs');
    const today = todayInIsrael(), skipped = [];
    let next = incoming;
    const paid = [];
    for (const f of files) {
      let result;
      try { result = readExport(XLSX, new Uint8Array(await f.arrayBuffer()), categories, today); }
      catch (e) { throw new Error(`${f.name}: ${e.message}`); }
      const ids = new Set(result.items.map(i => i.product.id));
      next = [...next.filter(p => !ids.has(p.id)), ...result.items.map(i => i.product)];
      result.items.forEach(i => { if (i.commission !== null) paid.push([i.product.id, i.commission]); });
      skipped.push(...result.errors);
    }
    incoming = next;
    paid.forEach(([id, c]) => commission.set(id, c));
    $('drop-title').textContent = `נקראו ${num(incoming.length)} מוצרים`;
    $('drop-text').textContent = skipped.length ? `דולגו ${skipped.length} שורות. ${skipped.slice(0, 3).join('. ')}` : 'השינויים עוד לא באתר. בודקים את הטבלה ולוחצים על עדכון.';
    $('pick').textContent = 'הוספת קובץ';
    $('view').value = 'file';
    refresh();
  } catch (e) {
    $('drop-title').textContent = 'הקובץ לא נקרא';
    $('drop-text').textContent = e.message;
  }
}
$('pick').addEventListener('click', () => $('file').click());
$('file').addEventListener('change', async e => { await load([...e.target.files]); e.target.value = ''; });
addEventListener('dragover', e => { e.preventDefault(); $('drop').classList.add('over'); });
addEventListener('dragleave', e => { if (!e.relatedTarget) $('drop').classList.remove('over'); });
addEventListener('drop', e => { e.preventDefault(); $('drop').classList.remove('over'); load([...e.dataTransfer.files]); });
$('view').addEventListener('change', rows);
addEventListener('beforeunload', e => { if (dirty()) e.preventDefault(); });

/* ---------- שמירה ---------- */
$('download').addEventListener('click', () => {
  const url = URL.createObjectURL(new Blob([toFile(merged.products, todayInIsrael())], { type: 'application/json' }));
  h('a', { href: url, download: 'products.json' }).click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
});

const remember = { get: () => { try { return localStorage.getItem('repo') || ''; } catch { return ''; } }, set: v => { try { localStorage.setItem('repo', v); } catch {} } };
function guessRepo() {
  const user = location.hostname.match(/^([^.]+)\.github\.io$/)?.[1];
  return user ? `${user}/${location.pathname.split('/')[1]?.replace(/admin\.html$/, '') || user + '.github.io'}` : '';
}
$('save').addEventListener('click', () => {
  $('save-form').hidden = false;
  $('repo').value ||= remember.get() || guessRepo();
  $($('repo').value ? 'token' : 'repo').focus();
});
$('cancel').addEventListener('click', () => { $('save-form').hidden = true; $('token').value = ''; $('save').focus(); });

const toBase64 = text => { let s = ''; for (const b of new TextEncoder().encode(text)) s += String.fromCharCode(b); return btoa(s); };
const ERRORS = {
  401: 'GitHub לא קיבל את הטוקן. כדאי לבדוק שהוא הועתק במלואו ושלא פג תוקפו.',
  403: 'לטוקן אין הרשאת כתיבה למאגר. צריך Contents: Read and write.',
  404: 'המאגר או הקובץ docs/data/products.json לא נמצאו. כדאי לבדוק את שם המאגר ושהטוקן כולל אותו.',
  409: 'רשימת המוצרים השתנתה בזמן השמירה. לוחצים שוב על שמירה.'
};

$('save-form').addEventListener('submit', async e => {
  e.preventDefault();
  const status = (text, bad) => { $('status').textContent = text; $('status').className = bad ? 'bad' : ''; };
  const repo = $('repo').value.trim().replace(/^https:\/\/github\.com\//, '').replace(/(\.git)?\/?$/, '');
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) return status('שם המאגר צריך להיות בצורה user/repository.', true);
  const call = async (path, accept, options = {}) => {
    const res = await fetch(`https://api.github.com/repos/${repo}${path}`, { cache: 'no-store', ...options,
      headers: { Authorization: 'Bearer ' + $('token').value.trim(), Accept: accept } });
    if (!res.ok) throw Object.assign(new Error('github'), { status: res.status });
    return res;
  };
  $('commit').disabled = true;
  status('שומר…');
  try {
    // ממזגים עם הגרסה העדכנית שבמאגר, כדי לא לדרוס עדכון שנעשה בינתיים
    const info = await (await call('/contents/' + FILE, 'application/vnd.github.object+json')).json();
    const latest = JSON.parse(await (await call('/contents/' + FILE, 'application/vnd.github.raw+json')).text()).products;
    const result = build(latest);
    await call('/contents/' + FILE, 'application/vnd.github+json', { method: 'PUT',
      body: JSON.stringify({ message: 'Update products from admin page', content: toBase64(toFile(result.products, todayInIsrael())), sha: info.sha }) });
    remember.set(repo);
    site = result.products;
    incoming = [];
    edits = {};
    $('token').value = '';
    $('view').value = 'all';
    $('drop-title').textContent = 'גוררים לכאן קובץ מוצרים';
    $('drop-text').textContent = 'הקובץ שהורד מ־Export selected באלי אקספרס, בסיומת xls.';
    refresh();
    status('נשמר. האתר מתעדכן בדרך כלל תוך דקה או שתיים.');
  } catch (err) {
    status(ERRORS[err.status] || (err.status ? `GitHub החזיר שגיאה ${err.status}. שום דבר לא נשמר.` : 'אין חיבור ל־GitHub. שום דבר לא נשמר.'), true);
  } finally { $('commit').disabled = false; }
});

/* ---------- הפעלה ---------- */
try {
  const [a, b] = await Promise.all([fetch('data/products.json', { cache: 'no-cache' }), fetch('data/categories.json', { cache: 'no-cache' })]);
  if (!a.ok || !b.ok) throw new Error('missing data');
  site = (await a.json()).products;
  categories = await b.json();
  refresh();
} catch (e) {
  console.error(e);
  $('count').textContent = 'רשימת המוצרים לא נטענה';
  $('pick').disabled = true;
}
