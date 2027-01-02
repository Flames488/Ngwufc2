import { chromium } from '@playwright/test';

const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
for (const [name, viewport, isMobile, procedural] of [
  ['desktop-procedural', { width: 1280, height: 800 }, false, true],
  ['desktop', { width: 1280, height: 800 }, false, false],
  ['mobile-landscape', { width: 844, height: 390 }, true, false],
]) {
  const context = await browser.newContext({ viewport, isMobile, hasTouch: isMobile });
  const page = await context.newPage();
  if (procedural) await page.route('**/assets/players/footballer.glb', route => route.abort());
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'warning' || message.type() === 'error') errors.push(message.text()); });
  await page.goto('http://127.0.0.1:5173/');
  await page.evaluate(() => document.querySelector('[data-home-action="start"]').click());
  await page.evaluate(() => document.getElementById('selectStart').click());
  await page.waitForTimeout(2500);
  const frameMs = await page.evaluate(() => new Promise(resolve => {
    const samples = [];
    let previous;
    function sample(now) {
      if (previous !== undefined) samples.push(now - previous);
      previous = now;
      if (samples.length < 120) requestAnimationFrame(sample);
      else resolve(samples.reduce((a, b) => a + b, 0) / samples.length);
    }
    requestAnimationFrame(sample);
  }));
  await page.screenshot({ path: `test-results/phase1-${name}.png` });
  console.log(name, { title: await page.title(), frameMs, profile: await page.evaluate(() => window.__strikeProfile()), errors });
  if (!procedural && !isMobile) {
    await page.keyboard.press('e');
    await page.waitForTimeout(100);
    await page.screenshot({ path: 'test-results/phase1-pass.png' });
    console.log('pass-action', await page.evaluate(() => window.__strikeProfile().selectedAction), errors);
  }
  await context.close();
}
await browser.close();
