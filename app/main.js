// RealPrice Friday: a working deal finder. Hash routes:
//   #/            the board, with search + filters
//   #/deal/<id>   one deal, with its verdict and evidence
// window.__shotReady is false while a page renders and true once it is on screen, so a
// screenshot script knows when to capture.

import { CATEGORIES, STORES, deals } from './data.js';
import { card, deal, list, missing, percentOff, saved, statsLine } from './views.js';

const app = document.getElementById('app');
const VERDICT_RANK = { 'new-low': 0, strong: 1, solid: 2, routine: 3 };

function currentFilters() {
  const q = document.getElementById('q');
  const cat = document.getElementById('f-cat');
  const store = document.getElementById('f-store');
  const disc = document.getElementById('f-disc');
  const verdict = document.getElementById('f-verdict');
  const sort = document.getElementById('f-sort');
  if (!q) return null;
  return {
    q: q.value.trim().toLowerCase(),
    cat: cat.value,
    store: store.value,
    disc: Number(disc.value),
    verdict: verdict.value,
    sort: sort.value,
  };
}

function applyFilters(f) {
  let shown = deals.filter((d) => {
    if (f.q && !`${d.title} ${d.store} ${d.category}`.toLowerCase().includes(f.q)) return false;
    if (f.cat && d.category !== f.cat) return false;
    if (f.store && d.store !== f.store) return false;
    if (percentOff(d) < f.disc) return false;
    if (f.verdict === 'new-low' && d.verdict !== 'new-low') return false;
    if (f.verdict === 'strong' && VERDICT_RANK[d.verdict] > 1) return false;
    if (f.verdict === 'solid' && VERDICT_RANK[d.verdict] > 2) return false;
    return true;
  });
  if (f.sort === 'pct') shown.sort((a, b) => percentOff(b) - percentOff(a) || saved(b) - saved(a));
  if (f.sort === 'save') shown.sort((a, b) => saved(b) - saved(a));
  if (f.sort === 'low') shown.sort((a, b) => a.price - b.price);
  if (f.sort === 'high') shown.sort((a, b) => b.price - a.price);
  return shown;
}

function renderList() {
  app.innerHTML = list(deals, applyFilters({ q: '', cat: '', store: '', disc: 0, verdict: '', sort: 'pct' }), deals.length);
  const stats = document.getElementById('stats');
  if (stats) stats.innerHTML = statsLine(deals);
  const cat = document.getElementById('f-cat');
  const store = document.getElementById('f-store');
  for (const c of CATEGORIES) {
    const o = document.createElement('option');
    o.value = c;
    o.textContent = c;
    cat.appendChild(o);
  }
  for (const s of STORES) {
    const o = document.createElement('option');
    o.value = s;
    o.textContent = s;
    store.appendChild(o);
  }
  const refresh = () => {
    const f = currentFilters();
    if (!f) return;
    const shown = applyFilters(f);
    const grid = app.querySelector('.grid');
    const count = document.getElementById('count');
    grid.innerHTML = shown.length === 0
      ? '<li class="empty">No deal matches those filters. Try widening the discount or clearing the search.</li>'
      : shown.map((d) => `<li>${card(d)}</li>`).join('');
    if (count) count.textContent = `Showing ${shown.length} of ${deals.length} deals`;
  };
  for (const id of ['q', 'f-cat', 'f-store', 'f-disc', 'f-verdict', 'f-sort']) {
    const el = document.getElementById(id);
    el.addEventListener('input', refresh);
    el.addEventListener('change', refresh);
  }
}

function render() {
  window.__shotReady = false;
  const match = location.hash.match(/^#\/deal\/([^/?]+)/);
  if (match) {
    const found = deals.find((d) => d.id === decodeURIComponent(match[1]));
    document.title = `${found ? found.title : 'Not found'} | RealPrice Friday`;
    app.innerHTML = found ? deal(found) : missing();
  } else {
    document.title = 'RealPrice Friday — Black Friday Deal Finder';
    renderList();
  }
  window.scrollTo(0, 0);
  window.__shotReady = true;
}

window.addEventListener('hashchange', render);
render();
