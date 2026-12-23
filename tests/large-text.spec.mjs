// The browser's own font-size setting at "Very large" (24px instead of 16px).
import { expect, test } from '@playwright/test';

test.use({
  launchOptions: {
    args: ['--blink-settings=defaultFontSize=24'],
    ...(process.env.CHROMIUM_PATH && { executablePath: process.env.CHROMIUM_PATH }),
  },
});

test('the header and the page stay on the screen', async ({ page }) => {
  await page.goto('/');
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize)).toBe('24px');
  for (const width of [320, 390, 560, 768, 1000, 1280, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    const spill = await page.evaluate(() =>
      Math.max(0, document.querySelector('.nav__theme').getBoundingClientRect().right - innerWidth, document.documentElement.scrollWidth - innerWidth),
    );
    expect(spill, `overflow at ${width}px`).toBe(0);
  }
});
