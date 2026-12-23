// The faults that are easy to bring back and hard to see: run against the built site.
import { expect, test } from '@playwright/test';

const services = ['integration-frameworks', 'apex-architecture', 'async-at-scale', 'lwc-libraries'];

/** Fail on script errors and on anything the content security policy blocks. */
function watchErrors(page) {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error' && !message.text().includes('404')) errors.push(message.text());
  });
  return errors;
}

for (const path of ['/', '/no-such-page/']) {
  test(`${path} loads cleanly and the header fits every width`, async ({ page }) => {
    const errors = watchErrors(page);
    const elsewhere = [];
    page.on('request', (request) => {
      if (!/^(http:\/\/127\.0\.0\.1|data:|blob:)/.test(request.url())) elsewhere.push(request.url());
    });
    await page.goto(path);
    await expect(page.locator('h1')).toHaveCount(1);
    for (const width of [320, 360, 390, 560, 640, 708, 768, 960, 1024, 1440, 1920]) {
      await page.setViewportSize({ width, height: 800 });
      const spill = await page.evaluate(() => {
        const items = [...document.querySelectorAll('.nav__mark, .nav li a, .nav__theme')].map((el) => el.getBoundingClientRect());
        const overlap = items.slice(1).some((box, i) => box.left < items[i].right - 0.5);
        const right = Math.max(...items.map((box) => box.right));
        return { page: document.documentElement.scrollWidth - innerWidth, header: Math.ceil(right - innerWidth), overlap };
      });
      expect(spill.page, `page overflow at ${width}px`).toBeLessThanOrEqual(0);
      expect(spill.header, `header overflow at ${width}px`).toBeLessThanOrEqual(0);
      expect(spill.overlap, `header items overlap at ${width}px`).toBe(false);
    }
    expect(errors).toEqual([]);
    expect(elsewhere, 'requests to other sites').toEqual([]);
  });
}

for (const [device, viewport] of Object.entries({ phone: { width: 390, height: 844 }, desktop: { width: 1440, height: 900 } })) {
  test(`old service addresses land with the heading in view on a ${device}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    for (const slug of services) {
      await page.goto(`/services/${slug}/`);
      await expect(page).toHaveURL(new RegExp(`#svc-${slug}$`));
      const heading = page.locator(`#svc-${slug} h3`).first();
      await expect(heading).toBeInViewport();
      await expect
        .poll(async () => {
          const rail = await page.locator('.rail').boundingBox();
          const box = await heading.boundingBox();
          return box.y - (rail.y + rail.height);
        })
        .toBeGreaterThanOrEqual(0);
    }
  });
}

test('the first sheet fits a laptop window', async ({ page }) => {
  for (const [width, height] of [[1440, 900], [1536, 864]]) {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    const bottom = await page.locator('.index').evaluate((el) => el.getBoundingClientRect().bottom);
    expect(bottom, `${width}x${height}`).toBeLessThanOrEqual(height);
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  await expect(page.locator('.sheet--hero .avail')).toBeInViewport({ ratio: 1 });
});

test('Enter on a service card works while the page is still scrolling to it', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const pause of [0, 150, 300]) {
    await page.goto('/');
    await page.waitForTimeout(700);
    await page.locator('.index a').nth(1).focus();
    await page.keyboard.press('Tab');
    await page.waitForTimeout(pause);
    await page.keyboard.press('Enter');
    await expect(page.locator('#svc-async-at-scale h3').first()).toBeInViewport();
  }
});

test('a reload keeps the service named in the address', async ({ page }) => {
  await page.goto('/#svc-lwc-libraries');
  await expect(page.locator('.rail__tab[aria-current="true"]')).toContainText('LWC');
  await page.reload();
  await expect(page.locator('.rail__tab[aria-current="true"]')).toContainText('LWC');
  await expect(page).toHaveURL(/#svc-lwc-libraries$/);
});

test('section links change the address, move the keyboard and work with Back', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.locator('.nav a[href="#contact"]').focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#contact$/);
  await expect(page.locator('#contact h2')).toBeInViewport();
  await page.keyboard.press('Tab');
  await expect(page.locator('#contact .btn').first()).toBeFocused();
  // Let the scroll finish, as a reader would before going back.
  await page.waitForTimeout(1500);
  await page.goBack();
  await expect(page.locator('h1')).toBeInViewport();
});

test('the services control keeps the focus and the address in step', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/#services');
  const next = page.locator('#next');
  for (let i = 0; i < 4; i++) {
    await next.focus();
    await page.keyboard.press('Enter');
    await page.waitForTimeout(700);
  }
  await expect(next).toBeFocused();
  await expect(next).toHaveAttribute('aria-disabled', 'true');
  await expect(page).toHaveURL(/#svc-lwc-libraries$/);
  await expect(page.locator('.rail__tab[aria-current="true"]')).toContainText('LWC');
});

test('the drawing appears, pulls apart and comes to rest', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(page.locator('html')).toHaveClass(/\bgl\b/);
  const button = page.locator('.stage--hero .hold');
  await button.click();
  await expect(button).toContainText('Put back');
  await button.click();
  await expect(button).toContainText('Pull apart');
  await page.mouse.move(5, 400);
  await page.waitForTimeout(9000);
  const stage = page.locator('.stage--hero');
  const rested = await stage.screenshot();
  await page.waitForTimeout(700);
  expect((await stage.screenshot()).equals(rested)).toBe(true);
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('every service is readable, the diagram shows and no dead control is left', async ({ page }) => {
    await page.goto('/');
    for (const slug of services) await expect(page.locator(`#svc-${slug} h3`).first()).toBeVisible();
    await expect(page.locator('.stage--hero svg')).toBeVisible();
    for (const control of ['.hold', '.rail', '.orb', '.nav__theme', '[data-copy]']) {
      for (const el of await page.locator(control).all()) await expect(el).toBeHidden();
    }
  });
});
