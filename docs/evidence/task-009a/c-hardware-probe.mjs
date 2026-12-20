// Hardware WebGL renderer probe for Task 009A (production Chrome environment).
import { launchChrome, newPage, closeChrome, sleep } from './lib/cdp.mjs';
import { writeFileSync } from 'node:fs';

const OUT = '/home/matrix/Documents/lunes-website/docs/evidence/task-009a';
const PORT = Number(process.env.CDP_PORT || 9333);
const HW_ARGS = ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--enable-gpu'];
const result = { generatedAt: new Date().toISOString(), chromeArgs: HW_ARGS, headless: process.env.CHROME_HEADLESS !== '0' };

let page;
try {
  await launchChrome(HW_ARGS);
  const versionRes = await fetch(`http://127.0.0.1:${PORT}/json/version`);
  result.browser = await versionRes.json();
  // Browser-level SystemInfo if available.
  try {
    const ws = new WebSocket(result.browser.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      ws.addEventListener('open', resolve, { once: true });
      ws.addEventListener('error', reject, { once: true });
    });
    const sys = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('SystemInfo timeout')), 5000);
      ws.addEventListener('message', (ev) => {
        const m = JSON.parse(ev.data);
        if (m.id === 1) {
          clearTimeout(timer);
          if (m.error) reject(new Error(JSON.stringify(m.error)));
          else resolve(m.result);
        }
      });
      ws.send(JSON.stringify({ id: 1, method: 'SystemInfo.getInfo' }));
    });
    ws.close();
    const gpu = sys.gpu || {};
    result.systemInfo = {
      devices: gpu.devices || [],
      auxAttributes: gpu.auxAttributes ? {
        glRenderer: gpu.auxAttributes.glRenderer,
        glVendor: gpu.auxAttributes.glVendor,
        glVersion: gpu.auxAttributes.glVersion,
        glImplementationParts: gpu.auxAttributes.glImplementationParts,
        angleBackend: gpu.auxAttributes.angleBackend,
        angleRenderer: gpu.auxAttributes.angleRenderer,
        displayType: gpu.auxAttributes.displayType,
        gpuProcessCrashCount: gpu.auxAttributes.gpuProcessCrashCount,
        oomShown: gpu.auxAttributes.oomShown,
        softwareRendering: gpu.auxAttributes.softwareRendering,
        passthroughCmdDecoder: gpu.auxAttributes.passthroughCmdDecoder,
      } : null,
    };
  } catch (e) {
    result.systemInfoError = String(e);
  }
  page = await newPage();
  await page.enableDomains();
  await page.setViewport(1440, 900, { dpr: 1, coarse: false });
  await page.navigate('data:text/html,<html><body><canvas id="c"></canvas></body></html>', 100);
  result.webgl = await page.evaluate(`(() => {
    const c = document.getElementById('c');
    const gl2 = c.getContext('webgl2');
    const gl1 = document.createElement('canvas').getContext('webgl');
    const dbg2 = gl2 && gl2.getExtension('WEBGL_debug_renderer_info');
    const dbg1 = gl1 && gl1.getExtension('WEBGL_debug_renderer_info');
    const read = (gl, dbg) => gl ? {
      vendor: dbg ? gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR),
      renderer: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
      version: gl.getParameter(gl.VERSION),
      glsl: gl.getParameter(gl.SHADING_LANGUAGE_VERSION),
      maxTextureSize: gl.getParameter(gl.MAX_TEXTURE_SIZE),
    } : null;
    return {
      webgl2: read(gl2, dbg2),
      webgl1: read(gl1, dbg1),
      userAgent: navigator.userAgent,
      platform: navigator.platform,
      hardwareConcurrency: navigator.hardwareConcurrency,
      deviceMemory: navigator.deviceMemory ?? null,
      viewport: [innerWidth, innerHeight],
      devicePixelRatio,
    };
  })()`);
  result.renderer = result.webgl.webgl2?.renderer || null;
  result.vendor = result.webgl.webgl2?.vendor || null;
  result.hardwareAccelerated = !!(result.webgl.webgl2 && !/SwiftShader|llvmpipe|Software/i.test(result.renderer || ''));
  result.pass = result.hardwareAccelerated && /Intel/i.test(result.renderer || '');
} catch (e) {
  result.fatal = String((e && e.stack) || e);
  result.pass = false;
} finally {
  if (page) { try { await page.close(); } catch {} }
  await closeChrome();
  writeFileSync(`${OUT}/hardware-probe.json`, JSON.stringify(result, null, 2));
  const txt = [
    `Generated: ${result.generatedAt}`,
    `Chrome args: ${HW_ARGS.join(' ')}`,
    `Browser: ${result.browser?.Browser || 'unknown'}`,
    `WebGL2 vendor: ${result.vendor}`,
    `WebGL2 renderer: ${result.renderer}`,
    `GL version: ${result.webgl?.webgl2?.version}`,
    `GLSL: ${result.webgl?.webgl2?.glsl}`,
    `GPU aux glRenderer: ${result.systemInfo?.auxAttributes?.glRenderer}`,
    `GPU aux glVendor: ${result.systemInfo?.auxAttributes?.glVendor}`,
    `GPU aux glVersion: ${result.systemInfo?.auxAttributes?.glVersion}`,
    `GPU devices: ${JSON.stringify(result.systemInfo?.devices || [])}`,
    `Hardware accelerated WebGL: ${result.hardwareAccelerated}`,
    `PASS: ${result.pass}`,
  ].join('\n') + '\n';
  writeFileSync(`${OUT}/hardware-probe.txt`, txt);
  console.log(txt);
}
