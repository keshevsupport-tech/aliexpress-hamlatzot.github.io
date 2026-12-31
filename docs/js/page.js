// שם האתר והכותרת, והודעה למי שפותח את הקובץ ישירות מהמחשב.
for (const el of document.querySelectorAll('[data-site-name]')) el.textContent = SITE.name;
for (const el of document.querySelectorAll('[data-site-title]')) el.textContent = SITE.title;
document.title = document.title + ' | ' + SITE.name;

if (location.protocol === 'file:') {
  const box = document.getElementById('notice');
  const count = document.getElementById('count');
  if (count) count.textContent = 'המוצרים יופיעו אחרי ההעלאה';
  if (box) {
    box.hidden = false;
    box.textContent = 'הדפדפן לא טוען את המוצרים כשפותחים את הקובץ ישירות מהמחשב. אחרי שמעלים את האתר הם יופיעו כאן.';
  }
}
