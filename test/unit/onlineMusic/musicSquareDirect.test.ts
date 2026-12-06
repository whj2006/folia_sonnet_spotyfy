import { afterEach, describe, expect, it, vi } from 'vitest';
import { getDirectMusicSquareAudio, getDirectMusicSquareSong, searchDirectMusicSquare } from '@/services/onlineMusic/musicsquare/musicSquareDirect';
import { musicSquareProvider } from '@/services/onlineMusic/musicsquare/musicSquareProvider';
import { getLegacyMusicSquareServer, useMusicSquareSettingsStore } from '@/stores/useMusicSquareSettingsStore';

const initialSelection = useMusicSquareSettingsStore.getState().sourceIds;

afterEach(() => {
    useMusicSquareSettingsStore.getState().setSourceIds(initialSelection);
    vi.unstubAllGlobals();
});

describe('multi-source search', () => {
    it('keeps the original source and only lists openly playable Audius tracks', async () => {
        const publicTrack = { id: 'example', title: 'Full track', is_streamable: true, access: { stream: true } };
        vi.stubGlobal('fetch', vi.fn(async () => Response.json({
            data: [publicTrack, { ...publicTrack, id: 'hidden', is_stream_gated: true }],
        })));
        const page = await searchDirectMusicSquare('full', 2, 0, ['audius']);
        expect(page).toMatchObject({ hasMore: true, nextOffset: 2, items: [
            { id: 'audius-example', sourceRef: { providerId: 'musicsquare', providerData: { label: 'Audius', preview: false } } },
        ] });
        expect(getDirectMusicSquareAudio(page.items[0])).toBe('https://api.audius.co/v1/tracks/example/stream?app_name=Folia');
    });

    it('searches only the built-in sources when upgrading from a saved server', async () => {
        vi.stubGlobal('window', { localStorage: { getItem: () => 'http://old-server.example:8791' } });
        expect(getLegacyMusicSquareServer()).toBe('http://old-server.example:8791');
        const fetch = vi.fn(async (url: string) => {
            if (url.startsWith('https://api.audius.co/')) return Response.json({ data: [] });
            if (url.startsWith('https://itunes.apple.com/')) return Response.json({ results: [] });
            throw new Error('Unexpected non-catalogue request');
        });
        vi.stubGlobal('fetch', fetch);

        await musicSquareProvider.search!.searchSongs('first search', 20, 0);
        expect(fetch.mock.calls.map(([url]) => new URL(url).hostname)).toEqual(['itunes.apple.com', 'api.audius.co']);

        fetch.mockClear();
        useMusicSquareSettingsStore.getState().setSourceIds(['audius']);
        await musicSquareProvider.search!.searchSongs('filtered search', 20, 0);
        expect(fetch.mock.calls.map(([url]) => new URL(url).hostname)).toEqual(['api.audius.co']);
    });

    it('resolves a saved legacy track only through the original configured server', async () => {
        const originalServer = 'http://old-server.example:8791';
        const address = vi.fn(() => originalServer);
        vi.stubGlobal('window', { localStorage: { getItem: address } });
        const id = 'a'.repeat(32);
        const fetch = vi.fn(async () => Response.json({
            id, title: 'Saved track', source: 'Old source', downloadable: true,
        }));
        vi.stubGlobal('fetch', fetch);

        const track = await musicSquareProvider.playback!.getSongDetail(id);
        expect(track).not.toBeNull();
        expect(fetch).toHaveBeenCalledWith(`${originalServer}/api/v1/track/${id}`, expect.any(Object));
        expect(musicSquareProvider.playback!.getNativeQueueAudioUrl?.(track!)).toBe(`${originalServer}/api/v1/audio/${id}`);
        expect(musicSquareProvider.playback!.getDownloadUrl?.(track!)).toBe(`${originalServer}/api/v1/download/${id}`);

        address.mockReturnValue('http://other-server.example:8791');
        expect(musicSquareProvider.playback!.getNativeQueueAudioUrl?.(track!)).toBeNull();
        expect(musicSquareProvider.playback!.getDownloadUrl?.(track!)).toBeNull();
    });

    it('keeps official iTunes previews when the other source fails', async () => {
        const fetch = vi.fn(async (url: string) => url.startsWith('https://api.audius.co')
            ? new Response(null, { status: 503 })
            : Response.json({ results: [
                { trackId: 1, trackName: 'Sample', previewUrl: 'https://audio-ssl.itunes.apple.com/example.m4a' },
                { trackId: 2, trackName: 'Invalid', previewUrl: 'https://example.com/audio' },
            ] }));
        vi.stubGlobal('fetch', fetch);
        const page = await searchDirectMusicSquare('sample', 20, 0, ['audius', 'itunes']);
        expect(page.items).toMatchObject([
            { id: 'itunes-1', durationMs: 0, sourceRef: { providerData: { label: 'iTunes', preview: true } } },
        ]);
        expect(getDirectMusicSquareAudio(page.items[0])).toBe('https://audio-ssl.itunes.apple.com/example.m4a');
    });

    it.each([200, 429])('finds Chinese previews in Taiwan when US lookup returns %s', async (usStatus) => {
        const previewUrl = 'https://audio-ssl.itunes.apple.com/regional.m4a';
        const row = { trackId: 123, trackName: '晴天', artistName: '周杰倫', previewUrl };
        const fetch = vi.fn(async (url: string) => new URL(url).searchParams.get('country') === 'TW'
            ? Response.json({ results: [row] })
            : Response.json({ results: [] }, { status: usStatus }));
        vi.stubGlobal('fetch', fetch);

        const page = await searchDirectMusicSquare('晴天', 20, 0, ['itunes']);
        expect(page.items).toMatchObject([{ id: 'itunes-123', name: '晴天', artists: [{ name: '周杰倫' }] }]);
        expect(getDirectMusicSquareAudio(page.items[0])).toBe(previewUrl);

        const restored = await getDirectMusicSquareSong('itunes-123');
        expect(restored).not.toBeNull();
        expect(getDirectMusicSquareAudio(restored!)).toBe(previewUrl);
        expect(fetch.mock.calls.map(([url]) => new URL(url).searchParams.get('country'))).toEqual(['TW', 'US', 'TW']);
    });
});
