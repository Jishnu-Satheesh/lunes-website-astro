import { writeFileSync } from 'node:fs';
import { launchChrome, closeChrome, newPage, sleep } from '../task-010/lib/cdp.mjs';

const base = 'http://127.0.0.1:4173/pricing/';
const read = `(() => {
  const mascot = document.querySelector('.plan-mascot');
  const button = document.querySelector('.plan-mascot-interact');
  const card = document.querySelector('.plan.featured');
  const preceding = card?.previousElementSibling;
  const mascotBox = mascot?.getBoundingClientRect();
  const precedingBox = preceding?.getBoundingClientRect();
  return {
    entry: mascot?.dataset.entry,
    entryHops: Number(mascot?.dataset.pricingEntryHops || 0),
    clickHops: Number(mascot?.dataset.pricingClickHops || 0),
    live: mascot?.dataset.live,
    canvases: document.querySelectorAll('.lunes-runtime__canvas').length,
    buttonVisible: !!button && !button.hidden,
    buttonDisabled: button?.disabled,
    focused: document.activeElement === button,
    staticImageVisible: !!mascot && getComputedStyle(mascot.querySelector('img')).visibility !== 'hidden',
    clearance: mascotBox && precedingBox ? mascotBox.top - precedingBox.bottom : null,
    overflow: document.documentElement.scrollWidth - innerWidth,
  };
})()`;

await launchChrome(['--ignore-gpu-blocklist', '--use-gl=angle', '--enable-gpu']);
const out = {};
try {
  const page = await newPage();
  await page.enableDomains();
  await page.setViewport(390, 844, { dpr: 1, coarse: false });
  await page.navigate(base, 300);
  await page.evaluate(`scrollTo(0, document.querySelector('.plan-mascot').getBoundingClientRect().top + scrollY - innerHeight * .4)`);
  await sleep(2200);
  out.mobileInitial = await page.evaluate(read);
  await page.evaluate(`document.querySelector('.plan-mascot-interact').focus()`);
  await page.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
  await page.send('Input.dispatchKeyEvent', { type: 'char', text: '\r', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
  await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
  await sleep(200);
  out.keyboardEnter = await page.evaluate(read);
  await page.evaluate(`scrollTo(0, document.documentElement.scrollHeight)`);
  await sleep(700);
  out.mobileFooter = await page.evaluate(read);
  await page.evaluate(`scrollTo(0, document.querySelector('.plan-mascot').getBoundingClientRect().top + scrollY - innerHeight * .4)`);
  await sleep(1600);
  out.mobileReturn = await page.evaluate(read);
  await page.close();

  for (const [name, setup] of [
    ['reduced', async p => p.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })],
    ['paused', async p => p.send('Page.addScriptToEvaluateOnNewDocument', { source: `localStorage.setItem('lunes-motion-paused','true')` })],
    ['off', async p => p.send('Page.addScriptToEvaluateOnNewDocument', { source: `document.documentElement.dataset.motion='off'` })],
    ['noScript', async p => p.send('Emulation.setScriptExecutionDisabled', { value: true })],
  ]) {
    const p = await newPage();
    await p.enableDomains();
    await p.setViewport(390, 844, { dpr: 1, coarse: false });
    await setup(p);
    await p.navigate(base, 400);
    await p.evaluate(`scrollTo(0, document.querySelector('.plan-mascot').getBoundingClientRect().top + scrollY - innerHeight * .4)`);
    await sleep(400);
    out[name] = await p.evaluate(read);
    await p.close();
  }
} finally {
  await closeChrome();
}
writeFileSync('docs/evidence/task-011/followup-edge.json', JSON.stringify(out, null, 2));
console.log(out);
