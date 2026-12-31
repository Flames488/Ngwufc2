import { expect, test } from '@playwright/test';

async function startMatch(page) {
  await page.evaluate(() => document.getElementById('startMatch').click());
  await expect(page.locator('body')).toHaveClass(/match-active/);
}

test('mobile HUD fits the pitch and places tactics above the action cluster', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Touch HUD viewport checks run in the mobile browser project.');
  await page.setViewportSize({ width: 736, height: 414 });
  await page.goto('/');
  await expect(page.locator('#game canvas[data-engine]')).toBeVisible();
  await expect(page.locator('#mobileActions')).toBeVisible();

  const score = await page.locator('#scoreboard').boundingBox();
  const tactics = await page.locator('#tacticButton').boundingBox();
  const pass = await page.locator('#mobileActions [data-key="e"]').boundingBox();
  expect(score.x).toBeLessThan(24);
  expect(tactics.x).toBeGreaterThan(736 * .55);
  expect(pass.x + pass.width).toBeLessThanOrEqual(736);

  await page.locator('#settings').dispatchEvent('click');
  await expect(page.getByLabel('GRAPHICS QUALITY')).toBeVisible();
  const quality = page.getByLabel('GRAPHICS QUALITY');
  await quality.selectOption('low');
  await expect(quality).toHaveValue('low');
  const audio = page.locator('#crowdAudioToggle');
  await audio.dispatchEvent('click');
  await expect(page.getByRole('button', { name: 'OFF', exact: true })).toHaveAttribute('aria-pressed', 'false');
  await page.locator('#settingsBack').dispatchEvent('click');
});

test('portrait phone HUD keeps the joystick and actions visible without horizontal overflow', async ({ page, isMobile }) => {
  test.skip(!isMobile || test.info().project.name !== 'mobile-portrait-chromium', 'Portrait layout only.');
  await page.goto('/');
  await expect(page.locator('#game canvas[data-engine]')).toBeVisible();
  await startMatch(page);
  const layout = await page.evaluate(() => {
    const box = selector => {
      const rect = document.querySelector(selector).getBoundingClientRect();
      return { x: rect.x, y: rect.y, right: rect.right, bottom: rect.bottom };
    };
    return {
      viewport: { width: innerWidth, height: innerHeight, scrollWidth: document.documentElement.scrollWidth },
      scoreboard: box('#scoreboard'),
      tactics: box('#tacticButton'),
      stick: box('#mobile'),
      action: box('#mobileActions .shoot'),
    };
  });
  expect(layout.viewport.scrollWidth).toBeLessThanOrEqual(layout.viewport.width);
  expect(layout.scoreboard.y).toBeLessThan(20);
  expect(layout.tactics.x).toBeGreaterThan(layout.scoreboard.x);
  expect(layout.stick.bottom).toBeLessThanOrEqual(layout.viewport.height);
  expect(layout.action.right).toBeLessThanOrEqual(layout.viewport.width);
});

test('desktop keyboard actions, pause, and camera controls respond', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Desktop keyboard controls run in the desktop browser project.');
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.goto('/');
  await expect(page.locator('#game canvas[data-engine]')).toBeVisible();
  await startMatch(page);
  await expect(page.locator('#event')).toContainText('KICK-OFF · PRESS PASS');
  await page.keyboard.press('e');
  await expect(page.locator('#event')).toHaveText('PASS');
  await page.locator('#cameraButton').dispatchEvent('click');
  await expect(page.getByRole('button', { name: /Action/ })).toHaveText('CAM 2');
  await page.locator('#pauseButton').dispatchEvent('click');
  await expect(page.getByRole('heading', { name: 'PAUSED' })).toBeVisible();
  await page.locator('#resumeMatch').dispatchEvent('click');
  await expect(page.locator('#overlay')).toBeHidden();
  expect(pageErrors).toEqual([]);
});

test('mobile pass, charged shooting, tackle, and movement respond without runtime errors', async ({ page, isMobile }) => {
  test.skip(!isMobile || test.info().project.name !== 'mobile-chromium', 'Landscape mobile touch input only.');
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.setViewportSize({ width: 736, height: 414 });
  await page.goto('/');
  await expect(page.locator('#game canvas[data-engine]')).toBeVisible();
  await startMatch(page);

  await page.evaluate(() => {
    window.__matchEvents = [];
    const event = document.querySelector('#event');
    new MutationObserver(records => {
      for (const record of records) {
        if (record.oldValue) window.__matchEvents.push(record.oldValue.trim());
        for (const node of record.addedNodes) window.__matchEvents.push(node.textContent.trim());
      }
      window.__matchEvents.push(event.textContent.trim());
    }).observe(event, {
      childList: true,
      characterData: true,
      characterDataOldValue: true,
      subtree: true,
    });
  });

  async function dispatchPointer(selector, type, x = 0, y = 0) {
    return page.evaluate(({ selector, type, x, y }) => {
      document.querySelector(selector).dispatchEvent(new PointerEvent(type, {
        pointerId: 1,
        pointerType: 'mouse',
        isPrimary: true,
        clientX: x,
        clientY: y,
        bubbles: true,
        cancelable: true,
      }));
      return document.querySelector('#event').textContent.trim();
    }, { selector, type, x, y });
  }

  expect(await dispatchPointer('#mobileActions [data-key="e"]', 'pointerdown')).toBe('PASS');
  await dispatchPointer('#mobileActions [data-key="e"]', 'pointerup');

  await page.keyboard.down('Space');
  await page.waitForTimeout(350);
  const charge = await page.locator('#fill').evaluate(element => parseFloat(element.style.width));
  expect(charge).toBeGreaterThan(0);
  await page.keyboard.up('Space');
  await expect(page.locator('#event')).toContainText(/SHOT|GET CLOSER/);

  expect(await dispatchPointer('#mobileActions [data-key="c"]', 'pointerdown')).toMatch(/SLIDING TACKLE|FOUL/);
  await dispatchPointer('#mobileActions [data-key="c"]', 'pointerup');

  const stick = page.locator('#stickBase');
  const stickBox = await stick.boundingBox();
  await dispatchPointer(
    '#stickBase',
    'pointerdown',
    stickBox.x + stickBox.width / 2,
    stickBox.y + stickBox.height / 2,
  );
  await dispatchPointer(
    '#stickBase',
    'pointermove',
    stickBox.x + stickBox.width / 2,
    stickBox.y + stickBox.height * .2,
  );
  await expect(page.locator('#stickKnob')).not.toHaveCSS('top', '50%');
  await dispatchPointer('#stickBase', 'pointerup');
  expect(pageErrors).toEqual([]);
});
