import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getFromCache, getFromCacheWithMigration, saveToCache } from '../../../src/services/db';
import { lookupLrclibLyrics } from '../../../src/services/lyrics/lrclib';
import { loadSpotifyFollowLyrics } from '../../../src/services/onlineMusic/spotify/spotifyFollowLyrics';
import { autoMatchBestLyric, type AutoMatchBestLyricResult } from '../../../src/utils/lyrics/autoMatchBestLyric';
import { parseLyricsByFormat } from '../../../src/utils/lyrics/parserCore';
import type { SongResult } from '../../../src/types';
import { editDeviceLyrics, getDeviceLyricRevision, subscribeDeviceLyricEdits } from '../../../src/services/lyrics/deviceMediaLyricsState';
import { matchesCategory } from '../../../src/services/repositories/cacheUsage';
import { makeSpotifyFollowSong } from '../../../src/services/onlineMusic/spotify/spotifyFollowSong';

// Test lyric precedence and publication across asynchronous device-track changes.
vi.mock('../../../src/services/db', () => ({ getFromCache: vi.fn(), getFromCacheWithMigration: vi.fn(), saveToCache: vi.fn() }));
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
        vi.mocked(getFromCacheWithMigration).mockResolvedValue(null);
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

    it('preserves the prior version’s import when editing before the first lyric read', async () => {
        vi.mocked(getFromCache).mockResolvedValue(imported);
        await editDeviceLyrics(makeSpotifyFollowSong(track), current => ({ ...current, lyricsSource: 'online', hasOnlineOverride: true, onlineOverrideLyrics: lyrics }));
        expect(saveToCache).toHaveBeenCalledWith(expect.any(String),
            expect.objectContaining({ lyricsSource: 'online', importedLyrics: imported, onlineOverrideLyrics: lyrics }),
            { required: true });
    });

    it('does not contact lyric sources if automatic matching is off', async () => {
        const publish = vi.fn();
        await loadSpotifyFollowLyrics(track, null, new AbortController().signal, publish);
        expect(autoMatchBestLyric).not.toHaveBeenCalled();
        expect(lookupLrclibLyrics).not.toHaveBeenCalled();
        expect(publish).not.toHaveBeenCalled();
    });

    it('can select a saved manual result even when auto matching is disabled', async () => {
        vi.mocked(getFromCacheWithMigration).mockResolvedValue({
            lyricsSource: 'online', importedLyrics: imported, hasOnlineOverride: true, onlineOverrideLyrics: lyrics,
        });
        const publish = vi.fn();
        await loadSpotifyFollowLyrics(track, null, new AbortController().signal, publish);
        expect(publish.mock.calls).toEqual([[lyrics]]);
        expect(autoMatchBestLyric).not.toHaveBeenCalled();
    });

    it('does not restore the old local import after clearing a track in the new panel', async () => {
        vi.mocked(getFromCache).mockResolvedValue(imported);
        vi.mocked(getFromCacheWithMigration).mockResolvedValue({ lyricsSource: 'online' });
        const publish = vi.fn();
        await loadSpotifyFollowLyrics(track, 'qq', new AbortController().signal, publish);
        expect(publish.mock.calls).toEqual([[fallback], [lyrics]]);
    });

    it('serializes competing source changes against the last committed lyrics', async () => {
        const updated = vi.fn();
        const unsubscribe = subscribeDeviceLyricEdits(updated);
        let cached: unknown = null;
        vi.mocked(getFromCacheWithMigration).mockImplementation(async () => cached as never);
        vi.mocked(saveToCache).mockImplementation(async (_key, value) => { cached = value; });
        const followed = makeSpotifyFollowSong(track);
        const other = makeSpotifyFollowSong({ ...track, title: '下首歌' });
        const before = getDeviceLyricRevision(other.id);
        try {
            await Promise.all([
                editDeviceLyrics(followed, state => ({ ...state, lyricsSource: 'imported', importedLyrics: imported })),
                editDeviceLyrics(followed, state => ({ ...state, lyricsSource: 'online', hasOnlineOverride: true, onlineOverrideLyrics: lyrics })),
            ]);
            expect(cached).toMatchObject({ lyricsSource: 'online', importedLyrics: imported, onlineOverrideLyrics: lyrics });
            expect(updated).toHaveBeenCalledTimes(2);
            expect(getDeviceLyricRevision(other.id)).toBe(before);
            expect(vi.mocked(saveToCache).mock.calls.every(([key]) => !matchesCategory(key, 'lyrics'))).toBe(true);
        } finally {
            unsubscribe();
        }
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
        await vi.waitFor(() => expect(autoMatchBestLyric).toHaveBeenCalledOnce());
        controller.abort();
        publicResult.resolve({ lyrics: fallback, isPureMusic: false });
        sourceResult.resolve(match);
        await request;
        expect(publish).not.toHaveBeenCalled();
    });
});
