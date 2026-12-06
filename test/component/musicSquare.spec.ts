import { expect, test } from './fixtures';

// 音乐广场沿用原生搜索页，并把勾选的多个音源交给 musicdl 服务。
test.use({ viewport: { width: 390, height: 844 } });

test('opens the in-app search source and searches across the selected sources', async ({ page }) => {
    await page.route('https://music-square.test/api/v1/sources', route => route.fulfill({ json: [
        { id: 'WikimediaCommonsMusicClient', label: '维基共享资源', preferred: true },
        { id: 'JamendoMusicClient', label: 'Jamendo', preferred: false },
    ] }));
    await page.route('https://music-square.test/api/v1/search?**', route => route.fulfill({ json: {
        total: 1,
        tracks: [{ id: '0123456789abcdef0123456789abcdef', title: '测试曲目', source: 'Jamendo', artist: '测试歌手', ext: 'ogg', downloadable: true }],
    } }));
    await page.goto('/dev-probe.html?probe=searchScrollBar');

    const sources = page.getByRole('navigation', { name: '搜索来源' });
    const square = sources.getByRole('button', { name: '音乐广场' });
    await square.click();
    await expect(square).toHaveAttribute('aria-current', 'true');
    await page.getByLabel('服务地址', { exact: true }).fill('https://music-square.test');
    await page.getByRole('button', { name: '连接', exact: true }).click();
    await page.getByText('已选 1 / 2 个音源', { exact: true }).click();
    await page.getByRole('checkbox', { name: 'Jamendo' }).check();
    await page.getByRole('textbox').fill('Beethoven');

    const [request] = await Promise.all([
        page.waitForRequest('https://music-square.test/api/v1/search?**'),
        page.getByRole('button', { name: '搜索音乐广场' }).click(),
    ]);
    expect(new URL(request.url()).searchParams.getAll('source')).toEqual(['WikimediaCommonsMusicClient', 'JamendoMusicClient']);
    await expect(page.getByRole('button', { name: '测试曲目', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: '下载音频' })).toBeAttached();
    await page.getByRole('checkbox', { name: '维基共享资源' }).uncheck();
    await expect(page.getByRole('button', { name: '测试曲目', exact: true })).toHaveCount(0);
    await expect(page.getByRole('textbox')).toHaveValue('Beethoven');
    expect(page.context().pages()).toHaveLength(1);
});
