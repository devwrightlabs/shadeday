import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('/tmp/pw-core/node_modules/playwright-core');

const PORT = 4185;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const PROOF_DIR = path.resolve('qa-proof');
fs.mkdirSync(PROOF_DIR, { recursive: true });

const server = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], {
  stdio: ['ignore', 'pipe', 'pipe'],
});

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('Preview server did not start in time');
}

async function checkLayout(page, label) {
  return page.evaluate((lbl) => {
    const overflowX = Math.max(0, document.documentElement.scrollWidth - window.innerWidth);
    const interactive = Array.from(document.querySelectorAll('button, a[href], input[type="submit"]'))
      .filter((el) => {
        const style = window.getComputedStyle(el);
        const rect = el.getBoundingClientRect();
        return style.visibility !== 'hidden' && style.display !== 'none' && rect.width > 0 && rect.height > 0;
      });
    const smallTargets = interactive
      .map((el) => {
        const rect = el.getBoundingClientRect();
        return {
          text: (el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 32),
          w: Math.round(rect.width),
          h: Math.round(rect.height),
        };
      })
      .filter((t) => t.h < 44 || t.w < 44);
    return { label: lbl, overflowX, interactiveCount: interactive.length, smallTargets };
  }, label);
}

try {
  await waitForServer(BASE_URL);
  const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  const viewports = [
    { name: '390x844', width: 390, height: 844 },
    { name: '375x812', width: 375, height: 812 },
  ];

  const report = {};

  for (const vp of viewports) {
    const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
    const page = await context.newPage();
    const consoleErrors = [];
    const pageErrors = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(String(err)));
    page.on('response', (res) => { if (res.status() >= 400) consoleErrors.push('HTTP ' + res.status() + ' ' + res.url()); });

    // 1. Homepage (/)
    await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
    const homeCheck = await checkLayout(page, 'home');
    const signInBtnCount = await page.locator('button:has-text("Sign in with Pi")').count();
    const forbiddenInputs = await page.locator('input[type="email"], input[type="password"]').count();
    if (vp.name === '390x844') {
      await page.screenshot({ path: path.join(PROOF_DIR, '390x844-home.png'), fullPage: true });
    }

    // 2. Daily 5-Color Challenge full interactive flow
    await page.click('a:has-text("Try today")');
    await page.waitForURL('**/daily');
    await page.click('button:has-text("Start Today")');
    for (let i = 0; i < 5; i++) {
      await page.click('button:has-text("mix now")');
      await page.click(`button:has-text("Lock Shade (${i + 1}/5)")`);
      if (i < 4) {
        await page.click(`button:has-text("Next Color (${i + 2}/5)")`);
      } else {
        await page.click('button:has-text("Reveal Daily Score Card")');
      }
    }
    const summaryHeading = await page.locator('h1').textContent();
    const dailyCheck = await checkLayout(page, 'daily-summary');
    if (vp.name === '390x844') {
      await page.screenshot({ path: path.join(PROOF_DIR, '390x844-daily-summary.png'), fullPage: true });
    }

    // 3. Studio: test offline local save & real-world mockup
    await page.click('nav a:has-text("Studio")');
    await page.waitForURL('**/studio');
    await page.waitForSelector('text=Your local vault is empty');
    const emptyVaultVisible = await page.locator('text=Your local vault is empty').isVisible();
    await page.click('button:has-text("Save to Offline Local Vault")');
    const savedCountText = await page.locator('text=1 saved').isVisible();
    const studioCheck = await checkLayout(page, 'studio');
    if (vp.name === '390x844') {
      await page.screenshot({ path: path.join(PROOF_DIR, '390x844-studio.png'), fullPage: true });
    }

    // 4. Drops: claim Pi-Stamped Drop & test Creator Tip PegPay modal
    await page.click('nav a:has-text("Drops")');
    await page.waitForURL('**/drops');
    await page.click('button:has-text("Claim Free Drop")');
    const claimedVisible = await page.locator('button:has-text("Claimed in Vault")').isVisible();
    await page.locator('button:has-text("5.00 Pi")').first().click();
    const modalPegPayVisible = await page.locator('[role="dialog"] >> text=Powered by PegPay').isVisible();
    await page.click('[role="dialog"] button:has-text("Confirm 5.00 Pi")');
    const dropsCheck = await checkLayout(page, 'drops');

    // 5. Passes: verify Pi-only pricing & PegPay attribution
    await page.click('nav a:has-text("Passes")');
    await page.waitForURL('**/passes');
    await page.waitForSelector('text=17.61 Pi');
    const passesText = await page.locator('main').textContent();
    const hasDollarSign = (passesText || '').includes('$');
    const hasPegPayAttr = (passesText || '').includes('Powered by PegPay');
    const passesCheck = await checkLayout(page, 'passes');
    if (vp.name === '390x844') {
      await page.screenshot({ path: path.join(PROOF_DIR, '390x844-passes.png'), fullPage: true });
    }

    // 6. Support: submit feedback
    await page.click('nav a:has-text("Support")');
    await page.waitForURL('**/support');
    await page.fill('textarea', 'Love the 3-second color memory challenge and offline palette vault!');
    await page.click('button:has-text("Submit Feedback")');
    const supportSaved = await page.locator('text=Feedback saved!').isVisible();
    const supportCheck = await checkLayout(page, 'support');

    report[vp.name] = {
      consoleErrors,
      pageErrors,
      signInBtnCount,
      forbiddenInputs,
      summaryHeading: (summaryHeading || '').trim(),
      emptyVaultVisible,
      savedCountText,
      claimedVisible,
      modalPegPayVisible,
      hasDollarSign,
      hasPegPayAttr,
      supportSaved,
      layouts: [homeCheck, dailyCheck, studioCheck, dropsCheck, passesCheck, supportCheck],
    };

    await context.close();
  }

  await browser.close();
  fs.writeFileSync(path.join(PROOF_DIR, 'verify-proof.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
} finally {
  server.kill('SIGTERM');
  process.exit(0);
}
