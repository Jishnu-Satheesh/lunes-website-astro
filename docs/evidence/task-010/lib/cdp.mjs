// Minimal CDP helper using Node's built-in WebSocket (Node 22+).
// Task 009A evidence copy; no project dependency added.
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';

const CHROME = process.env.CHROME || '/usr/bin/google-chrome';
const PORT = Number(process.env.CDP_PORT || 9333);
const PROFILE = process.env.CHROME_PROFILE || '/tmp/opencode/chrome-profile-009a';
const HEADLESS = process.env.CHROME_HEADLESS !== '0';

let chromeProc = null;

export async function launchChrome(extraArgs = [], options = {}) {
  if (chromeProc) return;
  const headless = options.headless ?? HEADLESS;
  const args = [
    ...(headless ? ['--headless=new'] : []),
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${options.profile || PROFILE}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows',
    '--hide-scrollbars',
    '--force-color-profile=srgb',
    '--window-size=1440,900',
    ...extraArgs,
    'about:blank',
  ];
  chromeProc = spawn(CHROME, args, {
    stdio: 'ignore',
    env: { ...process.env, ...(options.env || {}) },
  });
  for (let i = 0; i < 120; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/version`);
      if (res.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('Chrome did not start');
}

export async function closeChrome() {
  if (!chromeProc) return;
  chromeProc.kill('SIGKILL');
  chromeProc = null;
}

export async function newPage(url = 'about:blank') {
  const res = await fetch(`http://127.0.0.1:${PORT}/json/new?${encodeURIComponent(url)}`, {
    method: 'PUT',
  });
  const info = await res.json();
  const ws = new WebSocket(info.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', reject, { once: true });
  });
  let nextId = 1;
  const pending = new Map();
  const listeners = new Map();
  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(JSON.stringify(msg.error)));
      else resolve(msg.result);
    } else if (msg.method) {
      for (const fn of listeners.get(msg.method) || []) fn(msg.params);
    }
  });
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = nextId++;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });
  const on = (method, fn) => {
    if (!listeners.has(method)) listeners.set(method, new Set());
    listeners.get(method).add(fn);
    return () => listeners.get(method)?.delete(fn);
  };
  const page = {
    id: info.id,
    ws,
    send,
    on,
    async close() {
      try {
        ws.close();
      } catch {}
      try {
        await fetch(`http://127.0.0.1:${PORT}/json/close/${info.id}`);
      } catch {}
    },
    async evaluate(expression, { awaitPromise = true, returnByValue = true } = {}) {
      const result = await send('Runtime.evaluate', {
        expression,
        awaitPromise,
        returnByValue,
        userGesture: true,
      });
      if (result.exceptionDetails) {
        throw new Error(
          `evaluate failed: ${result.exceptionDetails.text} ${JSON.stringify(result.exceptionDetails.exception?.description || '')}`,
        );
      }
      return result.result?.value;
    },
    async enableDomains() {
      await send('Page.enable');
      await send('Runtime.enable');
      await send('Log.enable');
      await send('Network.enable');
    },
    async setViewport(width, height, { dpr = 1, mobile = false, coarse = false } = {}) {
      await send('Emulation.setDeviceMetricsOverride', {
        width,
        height,
        deviceScaleFactor: dpr,
        mobile,
        screenWidth: width,
        screenHeight: height,
      });
      if (coarse !== null) {
        try {
          await send('Emulation.setTouchEmulationEnabled', {
            enabled: coarse,
            maxTouchPoints: coarse ? 5 : 1,
          });
          await send('Emulation.setEmitTouchEventsForMouse', { enabled: coarse });
        } catch {}
      }
    },
    async navigate(url, waitMs = 400) {
      const loaded = new Promise((resolve) => {
        const off = on('Page.loadEventFired', () => {
          off();
          resolve();
        });
      });
      await send('Page.navigate', { url });
      await loaded;
      if (waitMs) await new Promise((r) => setTimeout(r, waitMs));
    },
    async screenshot(path, { fullPage = false } = {}) {
      let clip;
      if (fullPage) {
        const metrics = await send('Page.getLayoutMetrics');
        const size = metrics.cssContentSize;
        clip = { x: 0, y: 0, width: size.width, height: size.height, scale: 1 };
      }
      const { data } = await send('Page.captureScreenshot', {
        format: 'png',
        ...(clip ? { clip, captureBeyondViewport: true } : {}),
      });
      mkdirSync('/tmp/opencode/shots', { recursive: true });
      writeFileSync(path, Buffer.from(data, 'base64'));
    },
    async wait(ms) {
      await new Promise((r) => setTimeout(r, ms));
    },
  };
  return page;
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
