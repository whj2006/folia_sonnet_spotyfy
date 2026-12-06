import { afterEach, describe, expect, it, vi } from 'vitest';
import { getDirectMusicSquareAudio, searchDirectMusicSquare } from '@/services/onlineMusic/musicsquare/musicSquareDirect';

afterEach(() => vi.unstubAllGlobals());

describe('music sanctuary direct sources', () => {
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
});
