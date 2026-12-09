import { expect, test } from './fixtures';

// Verify the actual Help surface and the browser plugin used for its outgoing links.
test('Android Help shows the fork updater and project without upstream community or desktop shortcuts', async ({ mount, page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript(() => {
        const openedUrls: string[] = [];
        Object.assign(window, {
            openedUrls,
            CapacitorCustomPlatform: { name: 'android' },
            Capacitor: {
                PluginHeaders: [{ name: 'Browser', methods: [{ name: 'open', rtype: 'promise' }] }],
                nativePromise: (_plugin: string, method: string, options: { url: string }) => {
                    if (method === 'open') openedUrls.push(options.url);
                    return Promise.resolve({});
                },
            },
        });
    });
    const help = await mount('settingsHelpActions');
    await expect(help.locator('[data-folia-update-panel]')).toBeVisible();
    await expect(help.getByTestId('help-page-ponder')).toBeVisible();
    await expect(help.getByText('Keyboard shortcuts', { exact: true })).toHaveCount(0);
    await expect(help.getByText(/QQ group|Join the community|Baidu Drive|Quark Drive/)).toHaveCount(0);

    await help.getByRole('button', { name: 'Open release page' }).click();
    await help.getByRole('button', { name: 'whj2006/folia_sonnet_spotyfy' }).click();
    expect(await page.evaluate(() => (window as unknown as { openedUrls: string[] }).openedUrls)).toEqual([
        'https://github.com/whj2006/folia_sonnet_spotyfy/releases',
        'https://github.com/whj2006/folia_sonnet_spotyfy',
    ]);
});
