import { expect, test } from '@playwright/test';

test('footballer loads and a kickoff pass activates its retargeted clip', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await page.evaluate(() => document.querySelector('[data-home-action="start"]').click());
  await page.evaluate(() => document.getElementById('selectStart').click());
  await expect.poll(async () => page.evaluate(() => window.__strikeProfile().availableActions.includes('pass'))).toBe(true);
  await page.keyboard.press('e');
  await expect.poll(async () => page.evaluate(() => window.__strikeProfile().selectedAction)).toBe('pass');
  expect(errors).toEqual([]);
});
