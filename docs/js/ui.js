// כלים משותפים לאתר ולמסך הניהול.

// יוצר אלמנט. כל הטקסטים נכנסים כטקסט ולא כ-HTML.
export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k in el && typeof v === 'boolean') el[k] = v;
    else el.setAttribute(k, v);
  }
  el.append(...kids.flat().filter(x => x !== null && x !== undefined && x !== false));
  return el;
}

const SIGN = { ILS: '₪', USD: '$', EUR: '€', GBP: '£' };
export const num = n => Number(n).toLocaleString('en-US');
export const priceText = (n, currency = 'ILS') =>
  (SIGN[currency] || currency + ' ') + Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const price = (n, currency) => h('bdi', {}, priceText(n, currency));
export const dateText = iso => {
  const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number);
  return `${d}.${m}.${y}`;
};

// השם בעברית, ואם אין עדיין: השם המקורי מקוצר
export const displayName = p => {
  if (p.name) return p.name;
  if (p.title.length <= 70) return p.title;
  return p.title.slice(0, 70).replace(/\s+\S*$/, '') + '…';
};

export const photo = (url, alt, cls) => h('img', {
  src: url, alt, class: cls, loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer',
  onerror: e => e.target.replaceWith(h('div', { class: 'no-pic ' + (cls || '') }, 'התמונה לא זמינה'))
});
