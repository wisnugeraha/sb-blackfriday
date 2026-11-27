// HTML for each page, built from the deal data. Every value is escaped before it goes into the page.
import { VERDICTS } from './data.js';

const escape = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const usd = (n) => `$${Number(n).toLocaleString('en-US', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`;
export const percentOff = (d) => Math.round((1 - d.price / d.was) * 100);
export const saved = (d) => d.was - d.price;
const day = (iso) => new Date(iso).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' }) + ' UTC';

export function verdictPill(d) {
  const v = VERDICTS[d.verdict];
  return `<span class="verdict verdict-${escape(d.verdict)}" title="${escape(v.blurb)}">${escape(v.label)}</span>`;
}

export function card(d) {
  return `<article class="card">
  <div class="card-top"><span class="off">-${percentOff(d)}%</span>${verdictPill(d)}</div>
  <h3><a href="#/deal/${encodeURIComponent(d.id)}">${escape(d.title)}</a></h3>
  <p class="meta"><span class="store">${escape(d.store)}</span> · <span class="cat">${escape(d.category)}</span></p>
  <p class="price"><strong>${usd(d.price)}</strong> <s>${usd(d.was)}</s> <span class="save">save ${usd(saved(d))}</span></p>
  <p class="evidence">${escape(d.evidence)}</p>
  <p class="checked">Checked ${day(d.checked)}</p>
  <p class="cta"><a class="btn" href="${escape(d.url)}" target="_blank" rel="noopener">View at ${escape(d.store)} ↗</a>
  <a class="btn ghost" href="#/deal/${encodeURIComponent(d.id)}">Why this verdict?</a></p>
</article>`;
}

export function list(deals, shown, total) {
  const cards = shown.length === 0
    ? '<li class="empty">No deal matches those filters. Try widening the discount or clearing the search.</li>'
    : shown.map((d) => `<li>${card(d)}</li>`).join('');
  return `<section class="hero">
  <p class="kicker">BLACK FRIDAY · NOV 27 — CYBER MONDAY · NOV 30, 2026</p>
  <h1>Real deals. Real prices.<br>No inflated “was” prices.</h1>
  <p class="lede">Every deal below was found and checked by our agent on Black Friday itself, in a deals
  source that names the store and the price. Each one carries a verdict — <strong>new low</strong>,
  <strong>strong</strong>, <strong>solid</strong> or <strong>routine</strong> — with the evidence behind it,
  so you can tell a real cut from a fake one.</p>
  <p class="stats" id="stats"></p>
</section>
<section class="controls" aria-label="Search and filter deals">
  <label>Search <input id="q" type="search" placeholder="Try “AirPods”, “OLED”, “LEGO”…"></label>
  <label>Category <select id="f-cat"><option value="">All categories</option></select></label>
  <label>Store <select id="f-store"><option value="">All stores</option></select></label>
  <label>Discount <select id="f-disc">
    <option value="0">Any discount</option>
    <option value="20">20% off or more</option>
    <option value="30">30% off or more</option>
    <option value="40">40% off or more</option>
    <option value="50">50% off or more</option>
  </select></label>
  <label>Verdict <select id="f-verdict">
    <option value="">Any verdict</option>
    <option value="new-low">New low only</option>
    <option value="strong">Strong or better</option>
    <option value="solid">Solid or better</option>
    <option value="routine">Routine sales too</option>
  </select></label>
  <label>Sort <select id="f-sort">
    <option value="pct">Biggest % off</option>
    <option value="save">Biggest $ saved</option>
    <option value="low">Lowest price</option>
    <option value="high">Highest price</option>
  </select></label>
</section>
<p class="count" id="count">Showing ${shown.length} of ${total} deals</p>
<ul class="grid">${cards}</ul>
<section class="method">
  <h2>How a deal earns its verdict</h2>
  <div class="method-grid">
    <div><span class="verdict verdict-new-low">NEW LOW</span><p>Lowest price ever tracked for that product — the deal source or a price tracker says so, and the cut is deep (usually 40%+).</p></div>
    <div><span class="verdict verdict-strong">STRONG DEAL</span><p>A genuinely big cut on the real selling price — 30%+ off, or hundreds of dollars saved on a big-ticket item.</p></div>
    <div><span class="verdict verdict-solid">SOLID DEAL</span><p>A real saving, roughly in line with past sale prices. Worth buying if you already wanted it.</p></div>
    <div><span class="verdict verdict-routine">ROUTINE SALE</span><p>A small cut, or a “was” price that was inflated first. We flag it instead of hiding it — check the evidence line on the card.</p></div>
  </div>
  <h2>How we checked</h2>
  <p>On 27 November 2026 the agent read the prices in published Black Friday coverage that names each
  store — Mashable’s Black Friday 2026 guide (updated 26 Nov), CNN Underscored (26 Nov), 9to5Mac,
  9to5Google, TradingView / Benzinga (27 Nov), Dealizard, NerdSnack and Inksight — and recorded the
  sale price, the usual price, the store and the check time for every deal. Where a tracker showed the
  “was” price was inflated, the verdict says so (see the Shark robot vacuum). Prices move by the hour
  on Black Friday: always confirm the price in your cart before you pay. Store links go to a search
  for the exact product at that store.</p>
</section>`;
}

export function deal(d) {
  const v = VERDICTS[d.verdict];
  return `<p class="back"><a href="#/">&larr; All deals</a></p>
<article class="detail">
  <div class="card-top"><span class="off big">-${percentOff(d)}%</span>${verdictPill(d)}</div>
  <h1>${escape(d.title)}</h1>
  <p class="meta big"><span class="store">${escape(d.store)}</span> · <span class="cat">${escape(d.category)}</span></p>
  <p class="price big"><strong>${usd(d.price)}</strong> <s>${usd(d.was)}</s> <span class="save">you save ${usd(saved(d))}</span></p>
  <h2>The verdict: ${escape(v.label)}</h2>
  <p>${escape(v.blurb)}</p>
  <p><strong>Evidence:</strong> ${escape(d.evidence)}</p>
  <dl>
    <dt>Store</dt><dd>${escape(d.store)}</dd>
    <dt>Category</dt><dd>${escape(d.category)}</dd>
    <dt>Sale price</dt><dd>${usd(d.price)}</dd>
    <dt>Usual price</dt><dd>${usd(d.was)}</dd>
    <dt>Discount</dt><dd>${percentOff(d)}% off — ${usd(saved(d))} saved</dd>
    <dt>Price checked</dt><dd>${day(d.checked)}</dd>
    <dt>Read in</dt><dd>${escape(d.source)}</dd>
  </dl>
  <p class="cta"><a class="btn big" href="${escape(d.url)}" target="_blank" rel="noopener">View it at ${escape(d.store)} ↗</a></p>
  <p class="fine">Prices change fast on Black Friday. The link opens a search for this exact product at
  ${escape(d.store)} — check the price in your cart before you pay.</p>
</article>`;
}

export function missing() {
  return `<h1>Not found</h1><p>There is no deal at this address. <a href="#/">See all deals</a>.</p>`;
}

export function statsLine(deals) {
  const n = deals.length;
  const avg = Math.round(deals.reduce((a, d) => a + percentOff(d), 0) / n);
  const total = deals.reduce((a, d) => a + saved(d), 0);
  const lows = deals.filter((d) => d.verdict === 'new-low').length;
  return `<strong>${n} deals checked</strong> · average <strong>${avg}% off</strong> · <strong>${usd(Math.round(total))} total savings</strong> · <strong>${lows} new lows</strong> · prices checked Nov 27, 2026`;
}
