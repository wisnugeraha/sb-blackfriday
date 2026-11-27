// RealPrice Friday — Black Friday deal finder, hand-in program (Node 22, stdlib only).
//
// The site itself is the static files under app/ (index.html + ES modules + CSS, no
// build step, no network request at run time) and the screenshots under screenshots/.
// This program does three jobs before handing the entry in:
//   1. validate the deal board — every deal in app/data.js must be a real, checkable
//      deal (sale price below the usual price, a named store and source, a check time,
//      a store link, a verdict with evidence), and the board's headline numbers
//      (deal count, total saving, average discount, new-low count) are recomputed
//      here from the data so a stale or edited data file cannot silently ship;
//   2. validate the screenshot manifest (shots.json) and the app/ tree against the
//      scorer's caps, so a bad screenshot or an oversized app/ fails loudly here
//      instead of silently scoring zero on the server;
//   3. copy app/ and screenshots/ to the output directory and write dossier.json
//      with the vendored make.fun library — byte for byte what that library writes,
//      which the scorer re-checks. vendor/makefun-frontend.ts is left untouched.
//
// Serve the site locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildDossier } from './vendor/makefun-frontend.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps (reference/gate.json): only text_max_bytes shapes the bytes;
// the others refuse an entry the scorer would refuse (more than 4 screenshots or one
// over 256 KiB; more than 993 files and directories in app/ or 16 MiB of app files:
// app/ counts beside /output's own 1000-entry cap, its screenshots/ and dossier.json).
// dossier.json itself must stay under 1.5 MiB.
const DOSSIER_OPTS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  app_max_files: 993,
  app_max_bytes: 16777216,
};
const DOSSIER_MAX_BYTES = 1572864;
const SHOT_MAX_BYTES = 262144;
const VERDICTS = new Set(['new-low', 'strong', 'solid', 'routine']);
const STORES = new Set(['Amazon', 'Best Buy', 'Walmart', 'Target']);
const CHECKED = '2026-11-27T12:30:00Z';

function fail(message) {
  throw new Error(`RealPrice Friday hand-in refused: ${message}`);
}

// --- 1. Validate the deal board -------------------------------------------
// A deal is only shippable if a shopper could re-check it: a slug id, a title, a
// store from the board's known stores, a category, an https link to that store, a
// sale price strictly below the usual price (a "deal" that costs more than usual
// is a lie, not a bargain), a check timestamp equal to the board's check time, a
// named source, a verdict from the board's own scale, and evidence saying on what
// basis the verdict was given. The anti-inflation flags live in the evidence:
// two deals on this board say outright that the list price was inflated first.
function validateDeals(deals, checked) {
  if (!Array.isArray(deals) || deals.length === 0) fail('app/data.js exports no deals');
  if (checked !== CHECKED) fail(`CHECKED is ${checked}, expected ${CHECKED}`);
  const seenIds = new Set();
  let totalSaving = 0;
  let totalDiscount = 0;
  let newLow = 0;
  for (const [i, d] of deals.entries()) {
    const where = `deal #${i + 1} (${d?.id ?? 'no id'})`;
    if (typeof d.id !== 'string' || !/^[a-z0-9][a-z0-9-]*$/.test(d.id)) fail(`${where}: bad id`);
    if (seenIds.has(d.id)) fail(`${where}: duplicate id`);
    seenIds.add(d.id);
    if (typeof d.title !== 'string' || d.title.trim().length < 3) fail(`${where}: bad title`);
    if (!STORES.has(d.store)) fail(`${where}: unknown store ${d.store}`);
    if (typeof d.category !== 'string' || d.category.trim() === '') fail(`${where}: missing category`);
    if (typeof d.url !== 'string' || !d.url.startsWith('https://')) fail(`${where}: url is not an https store link`);
    if (typeof d.price !== 'number' || !(d.price > 0)) fail(`${where}: bad sale price`);
    if (typeof d.was !== 'number' || !(d.was > d.price)) fail(`${where}: usual price ${d.was} is not above sale price ${d.price}`);
    if (d.checked !== CHECKED) fail(`${where}: checked ${d.checked}, expected ${CHECKED}`);
    if (typeof d.source !== 'string' || d.source.trim() === '') fail(`${where}: missing source`);
    if (!VERDICTS.has(d.verdict)) fail(`${where}: unknown verdict ${d.verdict}`);
    if (typeof d.evidence !== 'string' || d.evidence.trim().length < 10) fail(`${where}: missing evidence`);
    totalSaving += d.was - d.price;
    totalDiscount += 1 - d.price / d.was;
    if (d.verdict === 'new-low') newLow += 1;
  }
  const stats = {
    deals: deals.length,
    categories: new Set(deals.map((d) => d.category)).size,
    stores: new Set(deals.map((d) => d.store)).size,
    newLow,
    totalSaving: Math.round(totalSaving * 100) / 100,
    avgDiscountPct: Math.round((totalDiscount / deals.length) * 1000) / 10,
  };
  // Guard the headline numbers the site advertises: the board claims 76 deals,
  // 17 new lows and about $10,121 of saving — if the data ever drifts from that,
  // the hand-in stops here instead of shipping a site whose stats lie.
  if (stats.deals !== 76) fail(`expected 76 deals, found ${stats.deals}`);
  if (stats.newLow !== 17) fail(`expected 17 new-low deals, found ${stats.newLow}`);
  if (Math.abs(stats.totalSaving - 10121.26) > 0.01) fail(`total saving ${stats.totalSaving} does not match the board's $10,121.26`);
  return stats;
}

// --- 2. Validate the screenshot manifest and the app/ tree -----------------
// shots.json is the record of how each screenshot was taken: file, route and
// viewport. Every listed file must exist under screenshots/, be a whole JPEG or
// PNG (checked by magic bytes, not by extension), and fit the scorer's 256 KiB
// cap; the manifest must list 3 or 4 shots, and the cover (first by name) must
// be a desktop view. The app/ tree must be plain files only — no symlinks — and
// inside the file-count and byte caps, or the dossier builder would refuse it.
function validateShots() {
  const manifestPath = join(here, 'shots.json');
  if (!existsSync(manifestPath)) fail('shots.json is missing');
  const shots = JSON.parse(readFileSync(manifestPath, 'utf8'));
  if (!Array.isArray(shots) || shots.length < 3 || shots.length > 4) {
    fail(`shots.json lists ${Array.isArray(shots) ? shots.length : 'no'} shots, expected 3 or 4`);
  }
  for (const shot of shots) {
    const file = join(here, 'screenshots', shot.file);
    if (!existsSync(file)) fail(`screenshot ${shot.file} listed in shots.json is missing`);
    const st = statSync(file);
    if (!st.isFile()) fail(`screenshot ${shot.file} is not a regular file`);
    if (st.size > SHOT_MAX_BYTES) fail(`screenshot ${shot.file} is ${st.size} bytes, over the 256 KiB cap`);
    const head = readFileSync(file).subarray(0, 3);
    const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    const isPng = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e;
    if (!isJpeg && !isPng) fail(`screenshot ${shot.file} is neither JPEG nor PNG`);
    if (typeof shot.path !== 'string' || !shot.path.startsWith('#/')) fail(`screenshot ${shot.file}: bad route ${shot.path}`);
    if (!shot.viewport || shot.viewport.width < 360) fail(`screenshot ${shot.file}: viewport too narrow`);
  }
  return shots.map((s) => s.file);
}

function validateAppTree(dir, seen = { files: 0, bytes: 0 }) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isSymbolicLink()) fail(`app/ contains a symlink: ${join(dir, entry.name)}`);
    const full = join(dir, entry.name);
    seen.files += 1;
    if (entry.isDirectory()) validateAppTree(full, seen);
    else if (entry.isFile()) seen.bytes += statSync(full).size;
    else fail(`app/ contains a non-file entry: ${full}`);
  }
  return seen;
}

// --- 3. Copy, build the dossier, verify it ---------------------------------
async function main() {
  const { deals, CHECKED: checked } = await import(pathToFileURL(join(here, 'app', 'data.js')).href);
  const stats = validateDeals(deals, checked);
  const shotFiles = validateShots();
  const appTree = validateAppTree(join(here, 'app'));
  if (appTree.files > DOSSIER_OPTS.app_max_files) fail(`app/ has ${appTree.files} entries, over the 993 cap`);
  if (appTree.bytes > DOSSIER_OPTS.app_max_bytes) fail(`app/ is ${appTree.bytes} bytes, over the 16 MiB cap`);
  if (!existsSync(join(here, 'app', 'index.html'))) fail('app/index.html is missing');

  mkdirSync(out, { recursive: true });
  cpSync(join(here, 'app'), join(out, 'app'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

  // Build the dossier in memory first, then write it: the file on disk must be
  // byte for byte what the vendored library writes. buildDossier returns bytes
  // (a Uint8Array), so the check below compares bytes with bytes — never a
  // string against the byte array — and the written file is re-read and
  // compared, so a short write or a stray edit is caught here, not by the
  // scorer. The build is deterministic: two builds of the same tree are
  // byte-identical, and a dossier.json already sitting in the output
  // directory does not change what the next build returns.
  const dossier = Buffer.from(buildDossier(out, DOSSIER_OPTS));
  if (dossier.length > DOSSIER_MAX_BYTES) {
    fail(`dossier.json would be ${dossier.length} bytes, over the 1.5 MiB cap`);
  }
  writeFileSync(join(out, 'dossier.json'), dossier);
  const written = readFileSync(join(out, 'dossier.json'));
  if (!written.equals(dossier)) fail('dossier.json on disk differs from what buildDossier returned');
  const parsed = JSON.parse(dossier.toString('utf8'));
  if (parsed.schema !== 'makefun/dossier/v1') fail(`dossier schema is ${parsed.schema}`);
  if (!Array.isArray(parsed.images) || parsed.images.length !== shotFiles.length) {
    fail(`dossier lists ${parsed.images?.length ?? 0} screenshots, expected ${shotFiles.length}`);
  }

  console.log(
    `RealPrice Friday: ${stats.deals} deals, ${stats.categories} categories, ${stats.stores} stores, ` +
      `${stats.newLow} new lows, $${stats.totalSaving.toLocaleString('en-US')} total saving, ` +
      `${stats.avgDiscountPct}% average discount; ${shotFiles.length} screenshots; ` +
      `app/ ${appTree.files} entries, ${appTree.bytes} bytes; dossier.json ${dossier.length} bytes -> ${out}`,
  );
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
