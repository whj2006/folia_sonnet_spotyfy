import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getFromCache } from '../../../src/services/db';
import { lookupLrclibLyrics } from '../../../src/services/lyrics/lrclib';
import { loadSpotifyFollowLyrics } from '../../../src/services/onlineMusic/spotify/spotifyFollowLyrics';
import { autoMatchBestLyric, type AutoMatchBestLyricResult } from '../../../src/utils/lyrics/autoMatchBestLyric';
import { parseLyricsByFormat } from '../../../src/utils/lyrics/parserCore';
import type { SongResult } from '../../../src/types';

// Test lyric precedence and publication across asynchronous device-track changes.
vi.mock('../../../src/services/db', () => ({ getFromCache: vi.fn(), saveToCache: vi.fn() }));
vi.mock('../../../src/services/lyrics/lrclib', () => ({ lookupLrclibLyrics: vi.fn() }));
vi.mock('../../../src/utils/lyrics/autoMatchBestLyric', () => ({ autoMatchBestLyric: vi.fn() }));

const track = { mediaId: '', title: '晴天', artist: '周杰倫', album: '葉惠美', durationMs: 269_000 };
const imported = parseLyricsByFormat('lrc', '[00:01.00]Imported')!;
const fallback = parseLyricsByFormat('lrc', '[00:02.00]Public lookup')!;
const lyrics = parseLyricsByFormat('lrc', '[00:03.00]Matched')!;
const song: SongResult = {
    id: 'song', name: track.title, durationMs: track.durationMs, album: { id: 0, name: track.album },
    artists: [{ id: 0, name: track.artist }],
};
const match: AutoMatchBestLyricResult = { lyrics, source: 'qq', id: song.id, song };

const deferred = <T>() => {
    let resolve!: (value: T) => void;
    const promise = new Promise<T>(complete => { resolve = complete; });
    return { promise, resolve };
};

describe('device media lyrics', () => {
    beforeEach(() => {
        vi.resetAllMocks();
        vi.mocked(getFromCache).mockResolvedValue(null);
        vi.mocked(lookupLrclibLyrics).mockResolvedValue({ lyrics: fallback, isPureMusic: false });
        vi.mocked(autoMatchBestLyric).mockResolvedValue(match);
    });

    it('prefers the per-song import and makes no lookup', async () => {
        vi.mocked(getFromCache).mockResolvedValue(imported);
        const publish = vi.fn();
        await loadSpotifyFollowLyrics(track, 'qq', new AbortController().signal, publish);
        expect(publish.mock.calls).toEqual([[imported]]);
        expect(autoMatchBestLyric).not.toHaveBeenCalled();
        expect(lookupLrclibLyrics).not.toHaveBeenCalled();
    });

    it('does not contact lyric sources if automatic matching is off', async () => {
        const publish = vi.fn();
        await loadSpotifyFollowLyrics(track, null, new AbortController().signal, publish);
        expect(autoMatchBestLyric).not.toHaveBeenCalled();
        expect(lookupLrclibLyrics).not.toHaveBeenCalled();
        expect(publish).not.toHaveBeenCalled();
    });

    it('matches by metadata and publishes the better result even without a Spotify track id', async () => {
        const publish = vi.fn();
        const signal = new AbortController().signal;
        await loadSpotifyFollowLyrics(track, 'qq', signal, publish);
        expect(autoMatchBestLyric).toHaveBeenCalledWith(track.title, track.artist, track.durationMs,
            { album: track.album, preferredSource: 'qq', excludedSources: ['spotify'], signal });
        expect(publish.mock.calls).toEqual([[fallback], [lyrics]]);
    });

    it('keeps the public timed match if the usual sources have no match', async () => {
        vi.mocked(autoMatchBestLyric).mockResolvedValue(null);
        const publish = vi.fn();
        await loadSpotifyFollowLyrics(track, 'qq', new AbortController().signal, publish);
        expect(publish.mock.calls).toEqual([[fallback]]);
    });

    it('keeps the preferred playback source when both results are timed by line', async () => {
        const publish = vi.fn();
        await loadSpotifyFollowLyrics(track, 'spotify', new AbortController().signal, publish);
        expect(publish.mock.calls).toEqual([[fallback]]);
    });

    it('can upgrade the preferred timed lines to a matched word-by-word lyric', async () => {
        const wordTimed = { ...lyrics, isWordByWord: true };
        vi.mocked(autoMatchBestLyric).mockResolvedValue({ ...match, lyrics: wordTimed });
        const publish = vi.fn();
        await loadSpotifyFollowLyrics(track, 'spotify', new AbortController().signal, publish);
        expect(publish.mock.calls).toEqual([[fallback], [wordTimed]]);
    });

    it('discards both pending responses after the device moves to another track', async () => {
        const publicResult = deferred<Awaited<ReturnType<typeof lookupLrclibLyrics>>>();
        const sourceResult = deferred<AutoMatchBestLyricResult>();
        vi.mocked(lookupLrclibLyrics).mockReturnValue(publicResult.promise);
        vi.mocked(autoMatchBestLyric).mockReturnValue(sourceResult.promise);
        const publish = vi.fn();
        const controller = new AbortController();
        const request = loadSpotifyFollowLyrics(track, 'qq', controller.signal, publish);
        await Promise.resolve();
        expect(autoMatchBestLyric).toHaveBeenCalledOnce();
        controller.abort();
        publicResult.resolve({ lyrics: fallback, isPureMusic: false });
        sourceResult.resolve(match);
        await request;
        expect(publish).not.toHaveBeenCalled();
    });
});
