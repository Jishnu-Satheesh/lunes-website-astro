import { launchChrome, closeChrome, newPage } from './lib/cdp.mjs';
const URL = process.env.URL || 'http://127.0.0.1:4321/';
await launchChrome();
const page = await newPage();
await page.enableDomains();
await page.setViewport(1440, 900, { dpr: 1 });
await page.navigate(URL, 900);
// Motion off, light, scroll to The Shift cards.
await page.evaluate(`(() => {
  document.documentElement.dataset.motion = 'off';
  const seq = document.querySelector('[data-shift-sequence]');
  const top = seq.getBoundingClientRect().top + window.scrollY - 140;
  window.scrollTo(0, top);
})()`);
await page.wait(600);
await page.screenshot('docs/evidence/task-010/baseline-shift-light-motion-off.png');
// Dark theme
await page.evaluate(`(() => {
  document.documentElement.dataset.theme = 'dark';
  window.scrollTo(0, window.scrollY);
})()`);
await page.wait(500);
await page.screenshot('docs/evidence/task-010/baseline-shift-dark-motion-off.png');
// Full page baseline light
await page.evaluate(`(() => {
  document.documentElement.dataset.theme = 'light';
  document.documentElement.dataset.motion = 'off';
  window.scrollTo(0, 0);
})()`);
await page.wait(400);
await page.screenshot('docs/evidence/task-010/baseline-full-light-motion-off.png', { fullPage: true });
const info = await page.evaluate(`(() => ({
  height: document.documentElement.scrollHeight,
  width: document.documentElement.scrollWidth,
  sections: [...document.querySelectorAll('main > section')].map(s => s.className || s.id),
  shiftCards: document.querySelectorAll('[data-shift-card]').length,
}))()`);
console.log(JSON.stringify(info, null, 2));
await page.close();
await closeChrome();
