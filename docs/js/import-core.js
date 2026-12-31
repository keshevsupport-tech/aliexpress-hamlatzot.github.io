// קריאת קובץ ייצוא של AliExpress ומיזוג לרשימת המוצרים.
// אותו קוד משמש גם את מסך הניהול בדפדפן וגם את העדכון האוטומטי ב-GitHub.

const REQUIRED = ['ProductId', 'Image Url', 'Product Desc', 'Discount Price', 'Promotion Url'];
export const OTHER = 'שונות';

export const clean = v => String(v ?? '').replace(/[\u200b-\u200f\u202a-\u202e\ufeff]/g, '').replace(/\s+/g, ' ').trim();

export function money(v) {
  if (typeof v === 'number') return v;
  const m = clean(v).replace(/,/g, '').match(/\d+(\.\d+)?/);
  return m ? Number(m[0]) : null;
}

function httpsUrl(v, hostEnds) {
  try {
    const u = new URL(clean(v));
    if (u.protocol !== 'https:') return null;
    if (hostEnds && !hostEnds.some(h => u.hostname === h || u.hostname.endsWith('.' + h))) return null;
    return u.href;
  } catch { return null; }
}

export function guessCategory(title, categories) {
  const t = title.toLowerCase();
  for (const [name, words] of Object.entries(categories)) {
    if (words.some(w => new RegExp('(^|[^a-z0-9])' + w.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(s|es)?([^a-z0-9]|$)').test(t))) return name;
  }
  return OTHER;
}

function toProduct(row, categories, today) {
  const get = k => clean(row[k]);
  const id = get('ProductId');
  const title = get('Product Desc');
  const price = money(row['Discount Price']);
  const link = httpsUrl(row['Promotion Url'], ['aliexpress.com', 'aliexpress.us']);
  const image = httpsUrl(row['Image Url']);
  if (!/^\d+$/.test(id)) throw new Error('מספר מוצר לא תקין');
  if (!title) throw new Error('חסר שם מוצר');
  if (price === null) throw new Error('חסר מחיר');
  if (!link) throw new Error('קישור השותפים חסר או לא תקין');
  if (!image) throw new Error('חסרה תמונה');

  const original = money(row['Origin Price']);
  const code = get('Code Name');
  return {
    id,
    name: '',
    title,
    category: guessCategory(title, categories),
    price,
    originalPrice: original,
    discount: money(row['Discount']) ?? (original > price ? Math.round((1 - price / original) * 100) : 0),
    currency: get('Currency') || 'ILS',
    sales180: money(row['Sales180Day']) ?? 0,
    positive: money(row['Positive Feedback']),
    images: [image],
    video: httpsUrl(row['Video Url']),
    link,
    coupon: code ? {
      code,
      value: money(row['Code Value']),
      minSpend: money(row['Code Minimum Spend']),
      start: get('Code Start Time') || null,
      end: get('Code End Time') || null
    } : null,
    hidden: false,
    updated: today
  };
}

// XLSX = מודול SheetJS, data = תוכן הקובץ כ-Uint8Array
export function readExport(XLSX, data, categories, today) {
  const book = XLSX.read(data, { type: 'array' });
  const items = [], errors = [];
  let missing = REQUIRED;
  for (const sheet of book.SheetNames) {
    const rows = XLSX.utils.sheet_to_json(book.Sheets[sheet], { header: 1, defval: '', raw: true });
    const head = (rows[0] || []).map(clean);
    const gap = REQUIRED.filter(k => !head.includes(k));
    if (gap.length) { if (gap.length < missing.length) missing = gap; continue; }
    missing = [];
    rows.slice(1).forEach((cells, i) => {
      if (cells.every(c => clean(c) === '')) return;
      const row = Object.fromEntries(head.map((k, n) => [k, cells[n]]));
      try {
        items.push({ product: toProduct(row, categories, today), commission: money(row['Estimated direct linking commission']) });
      } catch (e) { errors.push(`שורה ${i + 2}: ${e.message}`); }
    });
  }
  if (missing.length) throw new Error('זה לא נראה כמו קובץ ייצוא של AliExpress. חסרות העמודות: ' + missing.join(', '));
  return { items, errors };
}

// מוצר קיים מתעדכן ושומר על השם, הקטגוריה, ההסתרה והתמונות הנוספות שלו. מוצר חדש נכנס לראש הרשימה.
export function mergeProducts(existing, incoming) {
  const byId = new Map(existing.map(p => [p.id, p]));
  const fresh = new Map();
  let updated = 0;
  for (const p of incoming) {
    const old = byId.get(p.id);
    if (old) {
      byId.set(p.id, { ...p, name: old.name, category: old.category, hidden: old.hidden, images: [p.images[0], ...old.images.slice(1).filter(u => u !== p.images[0])] });
      updated++;
    } else fresh.set(p.id, p);
  }
  return { products: [...fresh.values(), ...existing.map(p => byId.get(p.id))], added: fresh.size, updated };
}

// edits: { "מספר מוצר": { name, category, hidden, images } } - רק השדות שמשתנים
export function applyEdits(products, edits) {
  const unknown = Object.keys(edits).filter(id => !products.some(p => p.id === id));
  const list = products.map(p => {
    const e = edits[p.id];
    if (!e) return p;
    const out = { ...p };
    if (typeof e.name === 'string') out.name = clean(e.name);
    if (typeof e.category === 'string' && clean(e.category)) out.category = clean(e.category);
    if (typeof e.hidden === 'boolean') out.hidden = e.hidden;
    if (Array.isArray(e.images)) out.images = [p.images[0], ...e.images.map(u => httpsUrl(u)).filter(u => u && u !== p.images[0])];
    return out;
  });
  return { products: list, unknown };
}

export const toFile = (products, today) => JSON.stringify({ updated: today, products }, null, 1) + '\n';
export const todayInIsrael = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem' }).format(new Date());
