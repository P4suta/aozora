import { expect, test } from 'bun:test';
import { chromium } from '@playwright/test';

test('shows the full conversion command on small touch screens', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({
      viewport: { width: 320, height: 800 },
      hasTouch: true,
      locale: 'en-US',
    });
    const port = Bun.env.PLAYGROUND_PORT ?? '5173';
    await page.goto(`http://127.0.0.1:${port}/aozora/playground/`);
    await page.locator('.cm-editor').waitFor();
    await page.keyboard.press('Control+Shift+P');
    const command = page.getByText(
      'Convert selected Markdown headings and emphasis',
    );
    await command.scrollIntoViewIfNeeded();
    await page.evaluate(() => document.fonts.ready);
    const visible = await command.evaluate(
      (label) => label.scrollWidth <= label.clientWidth,
    );
    expect(visible).toBe(true);
  } finally {
    await browser.close();
  }
});
