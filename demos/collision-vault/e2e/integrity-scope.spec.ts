import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('the introduction scopes digest trust and prepared collisions', async ({ page }) => {
  await page.route('**/pairs/**', route => route.abort());
  await page.goto('.');
  const boundary = page.getByRole('complementary', { name: 'Why it matters' });
  await expect(boundary).toContainText('expected digest obtained from a trusted source');
  await expect(boundary).toContainText('two different files share a digest');
  await expect(boundary).toContainText('independently fixed file is the separate second-preimage problem');
  await expect(page.getByRole('heading', { name: /Could not verify pair/ })).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).include('.cl-hero')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(violations).toEqual([]);
});
