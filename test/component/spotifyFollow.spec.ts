import { expect, test } from './fixtures';

// The same saved choice is written in the account screen and edited in settings.
test('switches the Android mode from both entry points and imports timed lyrics for the active track', async ({ mount, page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript(() => {
        const media = {
            access: true,
            track: { mediaId: '', title: '测试曲目', artist: '测试歌手', album: '', durationMs: 0, positionMs: 800, positionKnown: true, playing: true, speed: 1 },
        };
        Object.assign(window, {
            mockFollowTrack: (mediaId: string, title: string) => {
                media.track = { ...media.track, mediaId, title, positionMs: 0, playing: false };
            },
            mockFollowDuration: (durationMs: number) => { media.track = { ...media.track, durationMs }; },
            CapacitorCustomPlatform: { name: 'android' },
            Capacitor: {
                PluginHeaders: [
                    { name: 'FoliaSpotify', methods: [] },
                    { name: 'FoliaSpotifyFollow', methods: [{ name: 'readPlayback', rtype: 'promise' }] },
                ],
                nativePromise: (_plugin: string, method: string) => Promise.resolve(method === 'readPlayback' ? structuredClone(media) : {}),
            },
        });
    });

    await mount('loginWindow', { state: 'browser-ready', lang: 'en', motion: 'off' });
    await page.getByText('Follow device', { exact: true }).click();
    await expect(page.getByTestId('spotify-follow-actions')).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem('spotify_android_mode'))).toBe('follow');

    await page.evaluate(() => window.mount({ story: 'spotifyFollowSettings' }));
    await expect(page.getByTestId('spotify-android-mode').locator('[data-seg-value="follow"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('follow-track-state')).toHaveAttribute('data-playing', 'true');
    const chooser = page.waitForEvent('filechooser');
    await page.getByText('Import LRC', { exact: true }).click();
    await (await chooser).setFiles({
        name: 'test.lrc',
        mimeType: 'text/plain',
        buffer: Buffer.from('\uFEFF[00:01.00]这是导入的歌词', 'utf16le'),
    });
    await expect(page.getByTestId('follow-track-state')).toHaveText('这是导入的歌词');
    await page.evaluate(() => (window as unknown as { mockFollowDuration: (ms: number) => void }).mockFollowDuration(98000));
    await expect(page.getByTestId('follow-track-state')).toHaveAttribute('data-duration', '98');
    await expect(page.getByTestId('follow-track-state')).toHaveText('这是导入的歌词');
    await page.evaluate(() => (window as unknown as { mockFollowTrack: (id: string, title: string) => void }).mockFollowTrack('next', 'Next track'));
    await expect(page.getByTestId('follow-track-state')).toHaveAttribute('data-playing', 'false');
    await expect(page.getByTestId('follow-track-state')).toHaveText('');

    await page.getByText('Connect', { exact: true }).click();
    expect(await page.evaluate(() => localStorage.getItem('spotify_android_mode'))).toBe('connect');
    await expect(page.getByTestId('spotify-follow-actions')).toHaveCount(0);
});
