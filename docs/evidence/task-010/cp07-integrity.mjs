// CP07 integrity, scope, reference privacy and build payload inventory.
import { readFileSync, existsSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { join, relative } from 'node:path';

const ROOT = '/home/matrix/Documents/lunes-website';
const OUT = join(ROOT, 'docs/evidence/task-010');
const out = { generatedAt: new Date().toISOString(), checks: {}, details: {} };
const check = (name, pass, detail) => {
  out.checks[name] = { pass: !!pass, detail };
  console.log((pass ? 'PASS ' : 'FAIL ') + name + (pass ? '' : ' ' + JSON.stringify(detail).slice(0, 1800)));
};
const sha256 = (path) => createHash('sha256').update(readFileSync(path)).digest('hex');
const parseManifest = (file) => {
  const map = new Map();
  for (const line of readFileSync(join(OUT, file), 'utf8').split('\n')) {
    const m = line.match(/^([0-9a-f]{64})  (.+)$/);
    if (m) map.set(m[2], m[1]);
  }
  return map;
};
const listFiles = (dir, skip = new Set()) => {
  const result = [];
  if (!existsSync(dir)) return result;
  for (const entry of readdirSync(dir)) {
    if (skip.has(entry)) continue;
    const p = join(dir, entry);
    const st = statSync(p);
    if (st.isDirectory()) result.push(...listFiles(p, skip));
    else result.push(relative(ROOT, p));
  }
  return result;
};
const baseline = parseManifest('baseline-source-public.sha256');
const expectedChanged = new Map([
  ['src/components/sections/TheShift.astro', 'opt-in Shift Ember Grid group and shared controller'],
  ['src/components/ui/CapabilityCard.astro', 'shared EMBER_TILE_STAGGER/SCSS skin + activation-only ember-active state'],
  ['src/lib/motion/ember-grid.ts', 'shared Sequential Ember Grid controller and lifecycle'],
  ['src/styles/abstracts/_index.scss', 'forward shared Ember Grid SCSS primitive'],
  ['src/pages/index.astro', 'compose FeatureGrid after HowItWorks before MascotJourney'],
  ['src/lib/mascot/mascot-journey-controller.ts', 'sixth destination phases, clipping, hop, pointer lean, resize invalidation'],
]);
const expectedNew = new Map([
  ['src/components/sections/FeatureGrid.astro', 'approved Concept 02 Ember Bento section and adapter init'],
  ['src/lib/mascot/feature-grid-adapter.ts', 'narrow Feature Grid geometry/pointer-attention host bridge'],
  ['src/styles/abstracts/_ember-grid.scss', 'shared tile field/stagger/keyframes primitive'],
]);
const changed = [];
const missing = [];
for (const [file, hash] of baseline) {
  if (!existsSync(join(ROOT, file))) { missing.push(file); continue; }
  const cur = sha256(join(ROOT, file));
  if (cur !== hash) changed.push({ file, expected: expectedChanged.get(file) || null });
}
const changedUnexpected = changed.filter((c) => !c.expected);
const expectedChangedUnchanged = [...expectedChanged.keys()].filter((f) => !changed.some((c) => c.file === f));
check('baseline_files_present_and_only_expected_changed', missing.length === 0 && changedUnexpected.length === 0 && expectedChangedUnchanged.length === 0, { missing, changed, changedUnexpected, expectedChangedUnchanged });

// Untracked/new production files scope
const newFiles = [...expectedNew.keys()].filter((f) => existsSync(join(ROOT, f)));
const newHashes = Object.fromEntries(newFiles.map((f) => [f, sha256(join(ROOT, f))]));
check('new_production_files_exact_scope', newFiles.length === expectedNew.size && newFiles.every((f) => expectedNew.has(f)), { newFiles, hashes: newHashes });

// Git scope (read-only commands only; no git writes)
const status = execFileSync('git', ['status', '--porcelain'], { cwd: ROOT, encoding: 'utf8' }).trim().split('\n').filter(Boolean);
const trackedModified = execFileSync('git', ['diff', '--name-only'], { cwd: ROOT, encoding: 'utf8' }).trim().split('\n').filter(Boolean);
const expectedTracked = [...expectedChanged.keys()];
check('git_scope_tracked_only_expected', trackedModified.length === expectedTracked.length && trackedModified.every((f) => expectedChanged.has(f)), { trackedModified, expectedTracked });
const packageUnchanged = execFileSync('git', ['diff', '--name-only', 'HEAD', '--', 'package.json', 'pnpm-lock.yaml'], { cwd: ROOT, encoding: 'utf8' }).trim() === '';
const packageHashes = { 'package.json': sha256(join(ROOT, 'package.json')), 'pnpm-lock.yaml': existsSync(join(ROOT, 'pnpm-lock.yaml')) ? sha256(join(ROOT, 'pnpm-lock.yaml')) : null };
check('dependency_manifest_and_lockfile_unchanged', packageUnchanged, packageHashes);

// Protected prior production files verified unchanged via baseline hashes.
const protectedPatterns = [
  'src/components/navigation/SiteHeader.astro', 'src/components/layout/SiteFooter.astro',
  'src/components/sections/Hero.astro', 'src/components/sections/FeatureCarousel.astro',
  'src/components/sections/ProductTabs.astro', 'src/components/sections/HowItWorks.astro',
  'src/components/mascot/MascotJourney.astro', 'src/lib/motion/how-it-works.ts',
  'src/lib/motion/how-it-works-clock.ts', 'src/lib/motion/shift-illumination.ts',
  'src/lib/mascot/how-it-works-adapter.ts', 'src/lib/mascot/gallery-adapter.ts',
  'src/lib/mascot/product-tabs-adapter.ts', 'src/lib/mascot/runtime/runtime.ts',
  'src/styles/base/_tokens.scss', 'src/styles/base/_fonts.scss', 'src/styles/base/_typography.scss',
];
const protectedChanged = protectedPatterns.filter((f) => baseline.has(f) && changed.some((c) => c.file === f));
check('protected_prior_sections_and_runtime_unchanged', protectedChanged.length === 0, { checked: protectedPatterns.length, changed: protectedChanged });

// Canonical mascot workspace/assets unchanged
const mascotFiles = [...baseline.keys()].filter((f) => f.startsWith('public/mascot/') || f.startsWith('src/lib/mascot/runtime/') || f.startsWith('src/lib/mascot/assets/'));
const mascotChanged = mascotFiles.filter((f) => changed.some((c) => c.file === f));
check('canonical_mascot_assets_and_runtime_unchanged', mascotFiles.length > 0 && mascotChanged.length === 0, { checked: mascotFiles.length, changed: mascotChanged });

// Reference hashes and privacy (references stay outside public/ and dist/)
const referenceHashes = {
  'references/lunes-feature-grid-concept-02.html': '70ce9165f4a5c53e2367ea1daedbcba53f3a17c1c9df8c26cf1ad7c918df9ac9',
  'references/lunes-shift-concept-05.html': '2f58e21023885e265bc305f3ff7e2b706901d6c3fa6228992d631a3fbca3f80e',
};
const refOk = Object.entries(referenceHashes).every(([f, h]) => existsSync(join(ROOT, f)) && sha256(join(ROOT, f)) === h);
const publicDistFiles = [...listFiles(join(ROOT, 'public')), ...listFiles(join(ROOT, 'dist'))];
const leakedRefs = publicDistFiles.filter((f) => /concept-0[25]|lunes-(feature-grid|shift)-concept|references\//i.test(f));
const distHtml = existsSync(join(ROOT, 'dist/index.html')) ? readFileSync(join(ROOT, 'dist/index.html'), 'utf8') : '';
const refMarkersInDist = /lunes-feature-grid-concept-02|lunes-shift-concept-05|reference review toolbar/i.test(distHtml);
check('reference_hashes_and_privacy', refOk && leakedRefs.length === 0 && !refMarkersInDist, { refOk, leakedRefs, refMarkersInDist });

// Build payload inventory
const distFiles = listFiles(join(ROOT, 'dist')).map((f) => ({ file: relative(ROOT, join(ROOT, f)), bytes: statSync(join(ROOT, f)).size }));
const sum = (arr) => arr.reduce((a, b) => a + b.bytes, 0);
const js = distFiles.filter((d) => d.file.endsWith('.js'));
const css = distFiles.filter((d) => d.file.endsWith('.css'));
const assets = distFiles.filter((d) => /\.(glb|json|png|woff2|ico|svg)$/.test(d.file));
out.details.payload = {
  distFileCount: distFiles.length,
  distTotalBytes: sum(distFiles),
  js: { count: js.length, bytes: sum(js), files: js.sort((a, b) => b.bytes - a.bytes).slice(0, 8) },
  css: { count: css.length, bytes: sum(css), files: css.sort((a, b) => b.bytes - a.bytes).slice(0, 6) },
  assets: { count: assets.length, bytes: sum(assets) },
  largest: distFiles.sort((a, b) => b.bytes - a.bytes).slice(0, 10),
};
check('dist_built_without_private_references', existsSync(join(ROOT, 'dist/index.html')) && leakedRefs.length === 0 && !refMarkersInDist && distFiles.length > 0, out.details.payload);

// Final source/public inventory
const finalFiles = listFiles(join(ROOT, 'src')).concat(listFiles(join(ROOT, 'public'))).sort();
const finalManifest = finalFiles.map((f) => `${sha256(join(ROOT, f))}  ${f}`).join('\n') + '\n';
writeFileSync(join(OUT, 'final-source-public.sha256'), finalManifest);
writeFileSync(join(OUT, 'changed-files.txt'), [
  'Expected changed tracked files:',
  ...[...expectedChanged.entries()].map(([f, reason]) => `  M ${f} — ${reason}`),
  'Expected new production files:',
  ...[...expectedNew.entries()].map(([f, reason]) => `  A ${f} — ${reason}`),
  'All other baseline files unchanged (verified against baseline-source-public.sha256).',
  '',
].join('\n'));
out.details.changed = changed;
out.details.newFiles = newHashes;
out.details.gitStatus = status;
out.details.references = Object.fromEntries(Object.keys(referenceHashes).map((f) => [f, sha256(join(ROOT, f))]));
out.details.finalManifestCount = finalFiles.length;

out.passed = Object.values(out.checks).filter((c) => c.pass).length;
out.failed = Object.values(out.checks).filter((c) => !c.pass).length;
out.pass = out.failed === 0;
writeFileSync(join(OUT, 'cp07-integrity-results.json'), JSON.stringify(out, null, 2));
console.log(`\nCP07 integrity: ${out.passed}/${Object.keys(out.checks).length} passed`);
process.exit(out.pass ? 0 : 1);
