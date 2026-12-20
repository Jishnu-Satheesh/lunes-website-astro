// Task 009A protected-integrity, scope, reference-privacy and Ember Trace verification.
import { readFileSync, existsSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { join, relative } from 'node:path';

const ROOT = '/home/matrix/Documents/lunes-website';
const OUT = join(ROOT, 'docs/evidence/task-009a');
const out = { generatedAt: new Date().toISOString(), checks: {}, details: {} };
const check = (name, pass, detail) => {
  out.checks[name] = { pass: !!pass, detail };
  console.log((pass ? 'PASS ' : 'FAIL ') + name + (pass ? '' : ' ' + JSON.stringify(detail).slice(0, 1600)));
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
    else result.push(p);
  }
  return result;
};

// Git metadata
const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim();
const statusRaw = execFileSync('git', ['status', '--short'], { cwd: ROOT, encoding: 'utf8' }).trimEnd();
const status = statusRaw ? statusRaw.split('\n') : [];
out.details.head = head;
out.details.gitStatus = status;
const expectedHead = readFileSync(join(OUT, 'baseline-commit.txt'), 'utf8').trim();
check('head_matches_approved_baseline', head === expectedHead, { head, expectedHead });
const expectedStatus = new Set([
  ' M src/lib/motion/how-it-works.ts',
  '?? src/lib/motion/how-it-works-clock.ts',
  '?? docs/evidence/task-009a/',
  '?? docs/task-009a/',
]);
const unexpectedStatus = status.filter((s) => !expectedStatus.has(s));
check('git_scope_only_expected_paths', unexpectedStatus.length === 0 && status.includes(' M src/lib/motion/how-it-works.ts') && status.includes('?? src/lib/motion/how-it-works-clock.ts'), { status, unexpectedStatus });

// Protected baseline hashes (all tracked files at baseline; only how-it-works.ts may change).
const protectedMap = parseManifest('protected-baseline.sha256');
const allowedChanged = new Set(['src/lib/motion/how-it-works.ts']);
const changed = [];
const missing = [];
for (const [rel, expected] of protectedMap) {
  const full = join(ROOT, rel);
  if (!existsSync(full)) { missing.push(rel); continue; }
  const actual = sha256(full);
  if (actual !== expected) changed.push({ path: rel, expected, actual });
}
out.details.protectedBaseline = { total: protectedMap.size, changed, missing };
const unexpectedChanged = changed.filter((c) => !allowedChanged.has(c.path));
check('protected_baseline_only_expected_change', unexpectedChanged.length === 0 && missing.length === 0 && changed.length === 1 && changed[0].path === 'src/lib/motion/how-it-works.ts', { total: protectedMap.size, changedPaths: changed.map((c) => c.path), unexpectedChanged, missing });

// Explicit baseline-source and public asset checks.
const sourceMap = parseManifest('baseline-source.sha256');
const sourceResults = {};
for (const [rel, expected] of sourceMap) {
  const full = join(ROOT, rel);
  const actual = existsSync(full) ? sha256(full) : null;
  sourceResults[rel] = { expected, actual, match: actual === expected };
}
const allowedSource = new Set(['src/lib/motion/how-it-works.ts']);
const unexpectedSourceChanged = [...sourceMap.keys()].filter((rel) => !allowedSource.has(rel) && !sourceResults[rel].match);
check('baseline_source_dependencies_and_section_unchanged',
  unexpectedSourceChanged.length === 0 &&
    sourceResults['package.json'].match && sourceResults['pnpm-lock.yaml'].match &&
    sourceResults['src/components/sections/HowItWorks.astro'].match &&
    sourceResults['src/lib/mascot/how-it-works-adapter.ts'].match &&
    sourceResults['src/lib/mascot/mascot-journey-controller.ts'].match &&
    sourceResults['src/pages/index.astro'].match &&
    !sourceResults['src/lib/motion/how-it-works.ts'].match,
  { sourceResults, unexpectedSourceChanged });

const publicMap = parseManifest('baseline-public.sha256');
const publicResults = [...publicMap.entries()].map(([rel, expected]) => {
  const full = join(ROOT, rel);
  const actual = existsSync(full) ? sha256(full) : null;
  return { path: rel, expected, actual, match: actual === expected };
});
check('public_assets_unchanged', publicResults.every((r) => r.match) && publicResults.length === 14, { count: publicResults.length, changed: publicResults.filter((r) => !r.match) });

// Reference preserved and private.
const referenceExpected = readFileSync(join(OUT, 'reference.sha256'), 'utf8').trim().split(/\s+/)[0];
const referenceRel = 'references/lunes-how-it-works-concept-03.html';
const referenceActual = existsSync(join(ROOT, referenceRel)) ? sha256(join(ROOT, referenceRel)) : null;
out.details.reference = { path: referenceRel, expected: referenceExpected, actual: referenceActual, match: referenceActual === referenceExpected };
check('approved_reference_unchanged', referenceActual === referenceExpected, out.details.reference);

// Reference leaks in public/ or dist/: filename checks and distinctive text markers.
const leaks = [];
const referenceMarkers = [
  'lunes-how-it-works-concept-03',
  'Lunes — How It Works Concept 03',
  'Private creative study · blank product surfaces',
  'Previous section · Product Lens context',
  'Your marketing, in focus.',
  'Start with your brand.',
];
const checkRoots = ['public', 'dist'].map((d) => join(ROOT, d)).filter((d) => existsSync(d));
let scannedFiles = 0;
for (const root of checkRoots) {
  for (const file of listFiles(root)) {
    const rel = relative(ROOT, file);
    if (/how-it-works-concept-03|lunes-how-it-works-concept/i.test(rel)) leaks.push({ path: rel, reason: 'reference filename in shipped tree' });
    if (!/\.(html|js|css|json|svg|txt|xml|map)$/i.test(file)) continue;
    const text = readFileSync(file, 'utf8');
    scannedFiles += 1;
    for (const marker of referenceMarkers) {
      if (text.includes(marker)) {
        // "Start with your brand." is legitimate production copy, not reference leakage.
        if (marker === 'Start with your brand.') continue;
        leaks.push({ path: rel, marker });
      }
    }
  }
}
// "Start with your brand." is required production copy; verify reference-only markers are absent and reference file not shipped.
out.details.referenceLeakScan = { scannedFiles, markersChecked: referenceMarkers.filter((m) => m !== 'Start with your brand.'), leaks };
check('no_reference_leak_in_public_or_dist', leaks.length === 0 && existsSync(join(ROOT, 'dist/index.html')), out.details.referenceLeakScan);

// Ember Trace prohibition and implementation scan.
const implFiles = [
  'src/components/sections/HowItWorks.astro',
  'src/lib/motion/how-it-works.ts',
  'src/lib/motion/how-it-works-clock.ts',
];
const emberTerms = ['Ember Trace', 'ember-trace', 'emberTrace', '@keyframes', 'svgTrace', 'stroke-dasharray', 'stroke-dashoffset', 'offset-path'];
const emberScan = {};
for (const rel of implFiles) {
  const text = readFileSync(join(ROOT, rel), 'utf8');
  const hits = {};
  for (const term of emberTerms) {
    const count = text.split(term).length - 1;
    if (count) hits[term] = count;
  }
  emberScan[rel] = {
    hits,
    progressVarCount: text.split('--how-progress').length - 1,
    svgElementCount: (text.match(/<svg\b|createElementNS\(\s*['"]http:\/\/www\.w3\.org\/2000\/svg/g) || []).length,
  };
}
const emberAbsent = Object.values(emberScan).every((r) => Object.keys(r.hits).length === 0);
const howAstro = emberScan['src/components/sections/HowItWorks.astro'];
const howTs = emberScan['src/lib/motion/how-it-works.ts'];
const clockTs = emberScan['src/lib/motion/how-it-works-clock.ts'];
out.details.emberScan = emberScan;
check('ember_trace_absent_in_implementation',
  emberAbsent && howAstro.svgElementCount === 0 && howTs.svgElementCount === 0 &&
    howTs.progressVarCount >= 1 && howAstro.progressVarCount >= 1 && clockTs.progressVarCount === 0,
  emberScan);

// No production diagnostic controls / globals or forbidden window hooks added in changed implementation.
const diagPatterns = [/window\.__/g, /globalThis\.__/g, /debugHowItWorks/g, /__how/g, /data-how-debug/g, /searchParams.*how/i];
const diagnostics = {};
for (const rel of ['src/lib/motion/how-it-works.ts', 'src/lib/motion/how-it-works-clock.ts']) {
  const text = readFileSync(join(ROOT, rel), 'utf8');
  diagnostics[rel] = diagPatterns.flatMap((re) => {
    const m = text.match(re);
    return m ? [{ pattern: String(re), count: m.length }] : [];
  });
}
out.details.diagnosticsScan = diagnostics;
check('no_production_diagnostic_controls', Object.values(diagnostics).every((hits) => hits.length === 0), diagnostics);

// Dist file inventory and privacy check (no docs/references in dist).
const distFiles = listFiles(join(ROOT, 'dist')).map((f) => {
  const rel = relative(join(ROOT, 'dist'), f);
  return { path: rel, bytes: statSync(f).size };
});
const unexpectedDist = distFiles.filter((f) => /references|docs|concept-0|task-00/i.test(f.path));
out.details.dist = { count: distFiles.length, files: distFiles, unexpectedDist };
check('dist_contains_only_production_outputs', unexpectedDist.length === 0 && distFiles.some((f) => f.path === 'index.html'), { count: distFiles.length, unexpectedDist });

// Git diff stat summary for report.
let diffStat = '';
try { diffStat = execFileSync('git', ['diff', '--stat'], { cwd: ROOT, encoding: 'utf8' }).trim(); } catch {}
out.details.diffStat = diffStat;
out.details.newClockModule = { path: 'src/lib/motion/how-it-works-clock.ts', bytes: statSync(join(ROOT, 'src/lib/motion/how-it-works-clock.ts')).size, sha256: sha256(join(ROOT, 'src/lib/motion/how-it-works-clock.ts')) };
out.details.changedHowItWorks = { path: 'src/lib/motion/how-it-works.ts', bytes: statSync(join(ROOT, 'src/lib/motion/how-it-works.ts')).size, sha256: sha256(join(ROOT, 'src/lib/motion/how-it-works.ts')), baselineSha256: sourceMap.get('src/lib/motion/how-it-works.ts') };

writeFileSync(join(OUT, 'final-verification.json'), JSON.stringify(out, null, 2));
const lines = [
  `Generated: ${out.generatedAt}`,
  `HEAD: ${head}`,
  `git status:`,
  ...status.map((s) => `  ${s}`),
  '',
  'Checks:',
  ...Object.entries(out.checks).map(([k, v]) => `${v.pass ? 'PASS' : 'FAIL'} ${k}`),
  '',
  `Protected baseline files: ${protectedMap.size}; changed expected: ${changed.map((c) => c.path).join(', ') || 'none'}`,
  `Public assets checked: ${publicResults.length}; reference SHA-256: ${referenceActual}`,
  `Reference leak scan: ${scannedFiles} shipped text files, ${leaks.length} leaks`,
  `Dist files: ${distFiles.length}`,
  `Diff stat: ${diffStat || 'n/a'}`,
];
writeFileSync(join(OUT, 'final-verification.txt'), lines.join('\n') + '\n');
const failed = Object.entries(out.checks).filter(([, v]) => !v.pass).map(([k]) => k);
console.log('SUMMARY', Object.keys(out.checks).length, 'checks, failed:', failed);
