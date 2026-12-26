import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('/tmp/pw-core/node_modules/playwright-core');

const PORT = 4186;
const BASE_URL = 'http://127.0.0.1:' + PORT;
const PROOF = path.resolve('qa-proof/polish-proof.json');

const server = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], {
  stdio: ['ignore', 'pipe', 'pipe'],
});

async function waitForServer(url, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('Preview server did not start');
}

async function inspect(page, label) {
  return page.evaluate((lbl) => {
    const text = document.body ? document.body.innerText : '';
    const overflowX = Math.max(0, document.documentElement.scrollWidth - window.innerWidth);
    const interactive = Array.from(document.querySelectorAll('button, a[href], input, select, textarea, [role="button"]'))
      .filter((el) => {
        const style = window.getComputedStyle(el);
        const rect = el.getBoundingClientRect();
        return style.visibility !== 'hidden' && style.display !== 'none' && rect.width > 0 && rect.height > 0;
      });
    const smallTargets = interactive
      .map((el) => {
        let rect = el.getBoundingClientRect();
        const style = window.getComputedStyle(el);
        if (el instanceof HTMLInputElement && el.type === 'color' && Number(style.opacity) === 0 && el.closest('label')) {
          rect = el.closest('label').getBoundingClientRect();
        }
        return {
          tag: el.tagName.toLowerCase(),
          text: (el.textContent || el.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 48),
          w: Math.round(rect.width * 10) / 10,
          h: Math.round(rect.height * 10) / 10,
        };
      })
      .filter((t) => t.h < 44 || t.w < 44);
    const piGlyphs = (text.match(/\u03c0/g) || []).length;
    const dollarPrices = (text.match(/\$\s?\d/g) || []).length;
    const dollarSigns = (text.match(/\$/g) || []).length;
    const signIn = Array.from(document.querySelectorAll('button, a')).filter((el) => (el.textContent || '').trim() === 'Sign in with Pi').length;
    const risky = [];
    for (const phrase of ['loot box', 'loot-box', 'gambling', 'jackpot', 'wager', 'yield', 'resale', 'stored value', 'escrow']) {
      if (text.toLowerCase().includes(phrase)) risky.push(phrase);
    }
    return {
      label: lbl,
      overflowX,
      interactiveCount: interactive.length,
      smallTargets,
      piGlyphs,
      dollarPrices,
      dollarSigns,
      signInWithPiCount: signIn,
      riskyPhrases: risky,
      sample: text.replace(/\s+/g, ' ').slice(0, 280),
    };
  }, label);
}

const report = { viewports: {} };
let failed = false;

try {
  await waitForServer(BASE_URL);
  const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  for (const vp of [
    { name: '390x844', width: 390, height: 844 },
    { name: '375x812', width: 375, height: 812 },
  ]) {
    const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
    const page = await context.newPage();
    const consoleErrors = [];
    const pageErrors = [];
    page.on('console', (msg) => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });
    page.on('pageerror', (err) => pageErrors.push(String(err)));
    page.on('response', (res) => { if (res.status() >= 400) consoleErrors.push('HTTP ' + res.status() + ' ' + res.url()); });

    const layouts = [];
    await page.goto(BASE_URL + '/', { waitUntil: 'networkidle' });
    layouts.push(await inspect(page, 'home'));

    await page.click('a:has-text("Try today")');
    await page.waitForURL('**/daily');
    await page.click('button:has-text("Start Today")');
    for (let i = 0; i < 5; i++) {
      await page.click('button:has-text("mix now")');
      await page.click('button:has-text("Lock Shade (' + (i + 1) + '/5)")');
      if (i < 4) await page.click('button:has-text("Next Color (' + (i + 2) + '/5)")');
      else await page.click('button:has-text("Reveal Daily Score Card")');
    }
    layouts.push(await inspect(page, 'daily-summary'));

    await page.click('nav a:has-text("Studio")');
    await page.waitForURL('**/studio');
    await page.waitForSelector('text=Offline Palette Vault');
    layouts.push(await inspect(page, 'studio'));

    await page.click('nav a:has-text("Drops")');
    await page.waitForURL('**/drops');
    await page.waitForSelector('text=Pi-Stamped Studio Edition');
    layouts.push(await inspect(page, 'drops'));
    await page.locator('button:has-text("5.00 Pi")').first().click();
    await page.waitForSelector('[role="dialog"]');
    await page.waitForSelector('[role="dialog"] >> text=Powered by PegPay');
    layouts.push(await inspect(page, 'drops-tip-modal'));
    const modalText = await page.locator('[role="dialog"]').innerText();
    await page.click('[role="dialog"] button[aria-label="Close checkout"]');

    await page.click('nav a:has-text("Passes")');
    await page.waitForURL('**/passes');
    await page.waitForSelector('h1:has-text("Pi Passes")');
    await page.waitForSelector('text=17.61 Pi');
    layouts.push(await inspect(page, 'passes'));
    await page.locator('button:has-text("Unlock with")').first().click();
    await page.waitForSelector('[role="dialog"]');
    await page.waitForSelector('[role="dialog"] >> text=Powered by PegPay');
    layouts.push(await inspect(page, 'passes-checkout-modal'));
    await page.click('[role="dialog"] button[aria-label="Close checkout"]');

    await page.click('nav a:has-text("Support")');
    await page.waitForURL('**/support');
    await page.waitForSelector('text=Support & Feedback Hub');
    layouts.push(await inspect(page, 'support'));

    const home = layouts.find((l) => l.label === 'home');
    const issues = [];
    if (home.signInWithPiCount !== 1) issues.push('home Sign in with Pi count ' + home.signInWithPiCount);
    for (const l of layouts) {
      if (l.piGlyphs) issues.push(l.label + ' pi glyphs ' + l.piGlyphs);
      if (l.dollarSigns) issues.push(l.label + ' dollar signs ' + l.dollarSigns);
      if (l.overflowX) issues.push(l.label + ' overflow ' + l.overflowX);
      if (l.smallTargets.length) issues.push(l.label + ' small targets ' + JSON.stringify(l.smallTargets));
      if (l.riskyPhrases.length) issues.push(l.label + ' risky ' + l.riskyPhrases.join(','));
    }
    if (consoleErrors.length) issues.push('console ' + consoleErrors.join(' | '));
    if (pageErrors.length) issues.push('page ' + pageErrors.join(' | '));
    if (issues.length) failed = true;

    report.viewports[vp.name] = {
      consoleErrors,
      pageErrors,
      modalHasPiWord: /\bPi\b/.test(modalText),
      modalHasGlyph: modalText.includes('\u03c0'),
      issues,
      layouts,
    };
    await context.close();
  }
  await browser.close();
} catch (err) {
  failed = true;
  report.error = String(err && err.stack || err);
} finally {
  server.kill('SIGTERM');
  fs.writeFileSync(PROOF, JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  process.exit(failed ? 1 : 0);
}
