// حجم الخط بيد المريض، ويُحفظ في جواله. لا علاقة له بالمنطق ولا بالجرعات.
{
  const KEY = 'mawzoon_sz', STEPS = [1, 1.15, 1.3];
  let i = 0; try { i = Math.max(0, Math.min(2, +localStorage.getItem(KEY) | 0)); } catch (e) {}
  const put = () => { document.documentElement.style.setProperty('--sz', STEPS[i]); try { localStorage.setItem(KEY, String(i)); } catch (e) {} };
  const bar = document.createElement('div'); bar.className = 'szb';
  bar.innerHTML = '<button type="button" aria-label="خط أصغر">أ−</button><span>حجم الخط</span><button type="button" aria-label="خط أكبر">أ+</button>';
  const [less, more] = bar.querySelectorAll('button');
  less.onclick = () => { i = Math.max(0, i - 1); put(); }; more.onclick = () => { i = Math.min(2, i + 1); put(); };
  // it lives on the body, not inside the page, because the page redraws itself after every tap
  const add = () => document.body.appendChild(bar);
  put(); if (document.readyState === 'loading') addEventListener('DOMContentLoaded', add); else add();
}
