// קורא את כל הקבצים בתיקייה imports, מעדכן את docs/data/products.json ומוחק את מה שנקלט.
// אם יש שגיאה בקובץ כלשהו, שום דבר לא משתנה.
import { readdirSync, readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as XLSX from '../docs/js/vendor/xlsx.mjs';
import { readExport, mergeProducts, applyEdits, toFile, todayInIsrael } from '../docs/js/import-core.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const inbox = join(root, 'imports');
const target = join(root, 'docs/data/products.json');
const json = path => JSON.parse(readFileSync(path, 'utf8').replace(/^\ufeff/, ''));

const files = readdirSync(inbox).sort();
const sheets = files.filter(f => /\.(xls|xlsx|csv)$/i.test(f));
const hasNames = files.includes('names.json');
if (!sheets.length && !hasNames) {
  console.log('אין קבצים חדשים בתיקייה imports.');
  process.exit(0);
}

const today = todayInIsrael();
const categories = json(join(root, 'docs/data/categories.json'));
let products = json(target).products;

try {
  for (const file of sheets) {
    let result;
    try {
      result = readExport(XLSX, new Uint8Array(readFileSync(join(inbox, file))), categories, today);
    } catch (e) { throw new Error(`${file}: ${e.message}`); }
    const merged = mergeProducts(products, result.items.map(i => i.product));
    products = merged.products;
    console.log(`${file}: ${merged.added} חדשים, ${merged.updated} עודכנו, ${result.errors.length} דולגו`);
    result.errors.forEach(e => console.log('  ' + e));
  }
  if (hasNames) {
    let edits;
    try { edits = json(join(inbox, 'names.json')); } catch { throw new Error('names.json: הקובץ אינו JSON תקין'); }
    const done = applyEdits(products, edits);
    products = done.products;
    console.log(`names.json: ${Object.keys(edits).length - done.unknown.length} מוצרים עודכנו`);
    if (done.unknown.length) console.log('  מספרי מוצר שלא נמצאו: ' + done.unknown.join(', '));
  }
} catch (e) {
  console.error('העדכון נעצר ושום מוצר לא השתנה. ' + e.message);
  process.exit(1);
}

writeFileSync(target, toFile(products, today));
for (const f of [...sheets, ...(hasNames ? ['names.json'] : [])]) unlinkSync(join(inbox, f));
console.log(`באתר יש עכשיו ${products.filter(p => !p.hidden).length} מוצרים, מהם ${products.filter(p => !p.name && !p.hidden).length} בלי שם בעברית.`);
