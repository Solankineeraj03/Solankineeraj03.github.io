import { test, expect } from '@playwright/test';

test('home has working content and downloadable resume', async ({ page, request }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Making AI systems/ })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Published work.' })).toBeVisible();
  const sitemap = await request.get('/sitemap.xml');
  expect(sitemap.ok()).toBeTruthy();
  const sitemapText = await sitemap.text();
  expect(sitemapText).toContain('/projects/inferscope/');
  expect(sitemapText).toContain('/projects/ai-chip-design/');
  expect(sitemapText).toContain('/projects/socialagent/');
  expect(sitemapText).toContain('/projects/pa-load-pull/');
  expect(sitemapText).toContain('/projects/em-matching-network/');
  const social = await request.get('/social-card.png');
  expect(social.ok()).toBeTruthy();
  const resume = await request.get('/resume/Neeraj_Solanki_Resume.pdf');
  expect(resume.ok()).toBeTruthy();
  expect(resume.headers()['content-type']).toContain('pdf');
  for (const slug of ['inferscope', 'chai', 'flare', 'cartograph', 'pc-diagnostics', 'chat-app']) {
    const response = await request.get(`/projects/${slug}/`);
    expect(response.ok()).toBeTruthy();
  }
  for (const [slug, title, figures] of [
    ['ai-chip-design', 'AI Accelerator Design', 3],
    ['pa-load-pull', 'PA Load-Pull Dataset & Surrogate', 1],
    ['em-matching-network', 'EM-Aware Matching Network Design Assistant', 1],
  ] as const) {
    await page.goto(`/projects/${slug}/`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
    const benchmarks = page.getByRole('region', { name: 'Benchmark results' });
    await expect(benchmarks.getByRole('img')).toHaveCount(figures);
    const evidenceAssets = await benchmarks.locator('img, a[download]').evaluateAll((elements) =>
      elements.map((element) => element.getAttribute('src') ?? element.getAttribute('href')!),
    );
    for (const asset of evidenceAssets) {
      const response = await request.get(asset);
      expect(response.ok(), asset).toBeTruthy();
    }
  }
  await page.goto('/projects/socialagent/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('SocialAgent');
  await expect(page.getByRole('link', { name: 'Watch the demo' })).toHaveAttribute('href', '#walkthrough');
  const video = page.locator('#walkthrough video');
  const source = await video.locator('source').getAttribute('src');
  const recording = await request.head(source!);
  expect(recording.ok()).toBeTruthy();
  expect(recording.headers()['content-type']).toContain('video/mp4');
  for (const asset of [
    await video.getAttribute('poster'),
    await video.locator('track').getAttribute('src'),
    await page.getByRole('link', { name: 'Read the transcript' }).getAttribute('href'),
  ]) {
    expect((await request.get(asset!)).ok(), asset!).toBeTruthy();
  }
});

test('project areas link to their projects and chart controls work', async ({ page }) => {
  await page.goto('/');
  await page
    .getByRole('navigation', { name: 'Project areas' })
    .getByRole('link', { name: /Inference & Serving/ })
    .click();
  await expect(page).toHaveURL(/\/work\/inference\/$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Inference & Serving');
  await expect(page.locator('.project-card')).toHaveCount(4);
  await expect(
    page.locator('.project-card').getByRole('heading', { name: 'InferScope' }),
  ).toBeVisible();
  await expect(
    page.locator('.project-card').getByRole('heading', { name: 'AI Accelerator Design' }),
  ).toBeVisible();
  await page.goto('/work/');
  await expect(page.locator('.project-card')).toHaveCount(15);
  await page.goto('/projects/inferscope/');
  await page.getByRole('button', { name: 'System throughput' }).click();
  await expect(page.locator('#chart-label')).toHaveText('System output tokens per second');
  await expect(page.locator('#chart-values')).toContainText('181.7');
});

test('command palette opens with keyboard and navigates', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Control+k');
  await expect(page.getByRole('dialog', { name: 'Navigate portfolio' })).toBeVisible();
  await page.getByRole('searchbox', { name: 'Search navigation commands' }).fill('chai');
  await expect(page.locator('#command-results a:visible')).toHaveCount(1);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/projects\/chai/);
  await page.keyboard.press('Control+k');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Navigate portfolio' })).toBeHidden();
});

test('theme, mobile navigation, and viewport layout work', async ({ page, isMobile }) => {
  await page.goto('/');
  const html = page.locator('html');
  const before = await html.getAttribute('data-theme');
  await page.getByRole('button', { name: 'Toggle color theme' }).click();
  const after = await html.getAttribute('data-theme');
  expect(after).not.toBe(before);
  await page.reload();
  await expect(html).toHaveAttribute('data-theme', after!);
  if (isMobile) {
    await page.getByRole('button', { name: 'Open navigation' }).click();
    await expect(page.getByRole('navigation', { name: 'Mobile' })).toBeVisible();
    await page
      .getByRole('navigation', { name: 'Mobile' })
      .getByRole('link', { name: 'Work' })
      .click();
    await expect(page).toHaveURL(/#work$/);
  }
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 1,
  );
  expect(overflow).toBe(false);
});

test('reduced motion does not hide content or controls', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Open command palette' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'InferScope' })).toBeVisible();
});

test('case studies and area pages fit narrow viewports', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of [
    '/projects/inferscope/',
    '/projects/ai-chip-design/',
    '/projects/socialagent/',
    '/projects/pa-load-pull/',
    '/projects/em-matching-network/',
    '/projects/cartograph/',
    '/work/',
    '/work/edge-ai/',
  ]) {
    await page.goto(path);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    expect(overflow, `${path} should fit the viewport`).toBe(false);
  }
});
