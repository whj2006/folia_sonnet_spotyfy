import type { Locator, Page } from '@playwright/test';
import { expect, test } from './fixtures';

// 音乐广场从两个来源入口打开同一网页，并保留 Folia 当前选择。
const MUSIC_SQUARE_URL = 'https://charlespikachu.github.io/musicsquare/';

test.use({ viewport: { width: 390, height: 844 } });

const expectMusicSquareTab = async (page: Page, link: Locator) => {
    const context = page.context();
    await context.route(MUSIC_SQUARE_URL, route => route.fulfill({ contentType: 'text/html', body: '<title>MusicSquare</title>' }));
    const [opened] = await Promise.all([context.waitForEvent('page'), link.press('Enter')]);
    await opened.waitForURL(MUSIC_SQUARE_URL);
    await expect(opened).toHaveTitle('MusicSquare');
    await opened.close();
};

test('opens MusicSquare from the platform picker and leaves the selected platform in place', async ({ page }) => {
    await page.goto('/dev-probe.html?probe=loginWindow&lang=zh&motion=off&state=code');

    const picker = page.getByRole('dialog');
    const current = picker.getByRole('option', { selected: true });
    const currentId = await current.getAttribute('id');
    await expectMusicSquareTab(page, picker.getByRole('link', { name: '音乐广场' }));
    await expect(current).toHaveAttribute('id', currentId ?? '');
});

test('opens MusicSquare without changing the local search source', async ({ page }) => {
    await page.goto('/dev-probe.html?probe=searchScrollBar');

    const sources = page.getByRole('navigation', { name: '搜索来源' });
    const local = sources.getByRole('button', { name: '本地', exact: true });
    await expect(local).toHaveAttribute('aria-current', 'true');
    await expectMusicSquareTab(page, sources.getByRole('link', { name: '音乐广场' }));
    await expect(local).toHaveAttribute('aria-current', 'true');
});
