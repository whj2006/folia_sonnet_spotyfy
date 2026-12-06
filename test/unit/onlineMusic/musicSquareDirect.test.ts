import { afterEach, describe, expect, it, vi } from 'vitest';
import { getDirectMusicSquareAudio, getDirectMusicSquareSong, searchDirectMusicSquare } from '@/services/onlineMusic/musicsquare/musicSquareDirect';
import { musicSquareProvider } from '@/services/onlineMusic/musicsquare/musicSquareProvider';
import { getLegacyMusicSquareServer, useMusicSquareSettingsStore } from '@/stores/useMusicSquareSettingsStore';
import { buildQueueMirrorEntry } from '@/utils/queueMirrorEntry';

const initialSelection = useMusicSquareSettingsStore.getState().sourceIds;

afterEach(() => {
    useMusicSquareSettingsStore.getState().setSourceIds(initialSelection);
    vi.unstubAllGlobals();
});

describe('multi-source search', () => {
    const streetVoiceRow = {
        id: 194512, name: '夜空中最亮的星', length: 252, public: true, enable: true,
        user: { username: 'escape_plan', profile: { nickname: '逃跑计划' } },
    };

    it('searches StreetVoice public songs without resolving their audio until playback', async () => {
        const hls = 'https://akhls.streetvoice.com/music/demo.mp3.m3u8';
        const fetch = vi.fn(async (url: string) => {
            if (url.includes('/search/')) return Response.json({
                next: 'https://streetvoice.com/api/v5/search/?offset=20',
                results: [streetVoiceRow, { ...streetVoiceRow, id: 123, public: false }],
            });
            if (url.endsWith('/hls/file/')) return Response.json({ file: hls });
            return Response.json(streetVoiceRow);
        });
        vi.stubGlobal('fetch', fetch);
        useMusicSquareSettingsStore.getState().setSourceIds(['streetvoice']);

        const page = await musicSquareProvider.search!.searchSongs('夜空', 20, 0);
        expect(fetch).toHaveBeenCalledTimes(1);
        expect(page).toMatchObject({ hasMore: true, nextOffset: 20, items: [{
            id: 'streetvoice-194512', name: '夜空中最亮的星', durationMs: 252_000,
            artists: [{ name: '逃跑计划' }], sourceRef: { providerData: { sourceId: 'streetvoice', preview: false } },
        }] });

        const song = page.items[0];
        expect(buildQueueMirrorEntry(song)).toMatchObject({ providerId: 'musicsquare', serverSongId: 'streetvoice-194512' });
        expect(musicSquareProvider.playback!.getDownloadUrl?.(song)).toBeNull();
        expect(await musicSquareProvider.playback!.getSongDetail(song.id)).toEqual(song);
        expect(await musicSquareProvider.playback!.getAudioSource(song, 'standard')).toMatchObject({ url: hls, preview: false });
        expect(fetch).toHaveBeenLastCalledWith('https://streetvoice.com/api/v5/song/194512/hls/file/', expect.objectContaining({ method: 'POST', credentials: 'omit' }));
    });

    it('rejects a StreetVoice manifest from a different host', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => Response.json({ file: 'https://akhls.streetvoice.com.example.com/music/sound.m3u8' })));
        const source = await musicSquareProvider.playback!.getAudioSource({
            id: 'streetvoice-194512', name: 'StreetVoice', artists: [], durationMs: 252_000,
            album: { id: '', name: '', coverUrl: '' },
            sourceRef: { kind: 'online', providerId: 'musicsquare', mediaId: 'streetvoice-194512' },
        }, 'standard');
        expect(source).toBeNull();
    });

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
