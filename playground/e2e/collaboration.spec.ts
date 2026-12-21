import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

async function start(host: Page) {
  await host.keyboard.press('ControlOrMeta+Shift+P');
  const opened = host.waitForEvent('popup');
  await host
    .getByRole('button', { name: 'Co-edit in a new window' })
    .press('Enter');
  const guest = await opened;
  await expect(guest.getByRole('status')).toHaveText(
    'Only the host window saves edits.',
  );
  return guest;
}

test('synchronizes two windows without exposing the stored workspace', async ({
  page,
  context,
}) => {
  await context.addInitScript(() => {
    if (location.hash !== '#coedit-en') return;
    for (const name of ['localStorage', 'indexedDB']) {
      Object.defineProperty(window, name, {
        get: () => {
          document.documentElement?.setAttribute('data-storage-read', 'true');
          throw new Error('Unexpected guest storage access');
        },
      });
    }
  });
  await page.goto('./');
  const host = page.locator('.cm-content');
  await host.click();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.insertText('青空');
  const guest = await start(page);
  expect(new URL(guest.url()).hash).toBe('#coedit-en');
  const editor = guest.locator('.cm-content');
  await expect(editor).toHaveText('青空');
  await editor.click();
  await guest.keyboard.press('End');
  await guest.keyboard.insertText('文庫');
  await expect(host).toHaveText('青空文庫');
  await host.click();
  await page.keyboard.press('Home');
  await page.keyboard.insertText('朝');
  await expect(editor).toHaveText('朝青空文庫');
  await expect(guest.locator('[data-storage-read]')).toHaveCount(0);
  const axe = await new AxeBuilder({ page: guest })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(axe.violations).toEqual([]);
  await guest.getByRole('button', { name: 'End collaboration' }).click();
  await expect(
    page.getByRole('button', { name: 'End collaboration' }),
  ).toHaveCount(0);
  await page.reload();
  await expect(host).toHaveText('朝青空文庫');
});

test('disconnects before switching between documents with identical text', async ({
  page,
}) => {
  await page.goto('./');
  const editor = page.locator('.cm-content');
  await editor.click();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.insertText('同文');
  await page.getByRole('button', { name: 'Sample' }).click();
  await page.getByRole('option', { name: 'New document' }).click();
  await expect(editor.locator('.cm-placeholder')).toBeVisible();
  await editor.click();
  await page.keyboard.insertText('同文');
  const guest = await start(page);
  await expect(guest.locator('.cm-content')).toHaveText('同文');
  await page.getByRole('tab', { name: 'Document 1' }).click();
  await expect(guest.getByRole('status')).toHaveText('Collaboration ended.');
  await expect(guest.locator('.cm-editor')).toHaveCount(0);
  await expect(guest.locator('pre')).toHaveText('同文');
  await editor.click();
  await page.keyboard.press('End');
  await page.keyboard.insertText('甲');
  await expect(editor).toHaveText('同文甲');
  await expect(guest.locator('pre')).toHaveText('同文');
  await page.getByRole('tab', { name: 'Document 2' }).click();
  await expect(editor).toHaveText('同文');
});

test('keeps editing when the browser blocks the guest', async ({ page }) => {
  await page.addInitScript(() => {
    window.open = () => null;
  });
  await page.goto('./');
  const editor = page.locator('.cm-content');
  await editor.click();
  await page.keyboard.press('ControlOrMeta+Shift+P');
  await page.getByRole('button', { name: 'Co-edit in a new window' }).click();
  await expect(page.getByText('Could not start collaboration.')).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'End collaboration' }),
  ).toHaveCount(0);
  await editor.click();
  await page.keyboard.insertText('青空');
  await expect(editor).toContainText('青空');
});
