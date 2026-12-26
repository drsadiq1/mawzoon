// نسخة الصفحة: إن رُفع تحديث والمريض ما زال فاتحًا نسخة قديمة في جواله، يظهر شريط صغير يعرض عليه التحديث.
// لا يحدّث من نفسه، ولا يقاطع ما يفعله المريض الآن، ولا يمنعه من العمل بلا إنترنت. ولا علاقة له بالمنطق ولا بالجرعات.
{
  const EN = document.documentElement.lang === 'en';
  let shown = false, last = 0;
  const show = v => {
    if (shown) return; shown = true;
    const b = document.createElement('div'); b.className = 'upb'; b.setAttribute('role', 'status');
    b.innerHTML = `<span>${EN ? 'A newer version of this page is out.' : 'طلعت نسخة أحدث من الصفحة.'}</span><button type="button">${EN ? 'Update' : 'حدّث الصفحة'}</button>`;
    b.querySelector('button').onclick = () => { const u = new URL(location.href); u.searchParams.set('v', v); location.replace(u.toString()); };
    document.body.appendChild(b);
  };
  const check = async () => {
    const t = Date.now(); if (t - last < 36e5) return; last = t;
    try {
      const r = await fetch('version.json?t=' + t, { cache: 'no-store' }); if (!r.ok) return;
      const j = await r.json(); if (j && j.v && j.v !== APPV) show(j.v);
    } catch (e) { /* بلا إنترنت: الصفحة تكمل شغلها عادي */ }
  };
  addEventListener('load', check); document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
}
