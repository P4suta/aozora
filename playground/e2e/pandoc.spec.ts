import { readFile } from 'node:fs/promises';
import { expect, type Page, test } from '@playwright/test';

async function command(page: Page, name: string) {
  await page.locator('#playground-commands-trigger').click();
  await page.getByRole('button', { name, exact: true }).click();
}

async function selectModule(page: Page) {
  await page.goto('./');
  await expect(
    page.locator('.playground-preview-host .aozora-notation'),
  ).not.toBeEmpty();
  const chooser = page.waitForEvent('filechooser');
  await command(page, 'Load Pandoc 3.15 (pandoc.wasm)');
  return chooser;
}

test('keeps writers unavailable for an invalid Pandoc file', async ({
  page,
}) => {
  const chooser = await selectModule(page);
  await chooser.setFiles({
    name: 'pandoc.wasm',
    mimeType: 'application/wasm',
    buffer: Buffer.from('invalid'),
  });
  await expect(
    page.getByText('Choose pandoc.wasm from the official Pandoc 3.15 release.'),
  ).toBeVisible();
  await page.locator('#playground-commands-trigger').click();
  await expect(
    page.getByRole('button', { name: /Load Pandoc 3.15/ }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: /Save with Pandoc/ }),
  ).toHaveCount(0);
});

test('saves text and a Word document offline and releases Pandoc', async ({
  page,
  context,
}) => {
  const modulePath = process.env.AOZORA_PANDOC_WASM;
  test.skip(
    !modulePath,
    'Select an official local module with AOZORA_PANDOC_WASM.',
  );
  const chooser = await selectModule(page);
  const started = page.waitForEvent('worker');
  await chooser.setFiles(modulePath!);
  await started;
  await expect(
    page.getByText('Choose a Pandoc writer in the command palette.'),
  ).toBeVisible();
  await context.setOffline(true);
  const requests: string[] = [];
  page.on('request', (request) => {
    if (request.url().startsWith('http')) requests.push(request.url());
  });
  await page.locator('.cm-content').click();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.insertText('日本語の例文');
  for (const [format, extension] of [
    ['plain', 'txt'],
    ['docx', 'docx'],
  ]) {
    const download = page.waitForEvent('download');
    await command(page, `Save with Pandoc (${format})`);
    const file = await download;
    expect(file.suggestedFilename()).toBe(`aozora.${extension}`);
    const bytes = await readFile(await file.path());
    if (format === 'plain')
      expect(bytes.toString().trim()).toBe('日本語の例文');
    else expect([...bytes.subarray(0, 4)]).toEqual([80, 75, 3, 4]);
  }
  await command(page, 'Unload Pandoc');
  await page.locator('#playground-commands-trigger').click();
  await expect(
    page.getByRole('button', { name: /Load Pandoc 3.15/ }),
  ).toBeVisible();
  expect(requests).toEqual([]);
});
