import type { LyricData, OnlineLyricsState, SongResult } from '../../types';
import { getPlaybackSongKey } from '../../utils/appPlaybackGuards';
import { hasRenderableLyrics } from '../../utils/lyrics/validity';
import { migrateOnlineLyricsState } from '../../utils/onlineLyricsState';
import { getFromCache, getFromCacheWithMigration, saveToCache } from '../db';

// Device lyric edits refresh the listener, without starting playback or replacing its queue.
const listeners = new Set<() => void>();
const tails = new Map<string, Promise<unknown>>();
const revisions = new Map<SongResult['id'], number>();

// User imports and manual selections are separate from the disposable lyric search cache.
const stateKey = (song: SongResult) => `device-media-lyrics-state:${getPlaybackSongKey(song)}`;

export async function loadDeviceLyrics(song: SongResult): Promise<OnlineLyricsState | null> {
    const state = await getFromCacheWithMigration(stateKey(song), migrateOnlineLyricsState);
    if (state) return state;
    const legacyKey = song.sourceRef?.kind === 'stage' ? song.sourceRef.legacyLyricCacheKey : undefined;
    const imported = legacyKey ? await getFromCache<LyricData>(legacyKey) : null;
    return hasRenderableLyrics(imported) ? { lyricsSource: 'imported', importedLyrics: imported } : null;
}

export const getDeviceLyricRevision = (id: SongResult['id'] | undefined) => id === undefined ? 0 : revisions.get(id) ?? 0;
export const subscribeDeviceLyricEdits = (listener: () => void) => {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
};

export async function editDeviceLyrics(
    song: SongResult,
    edit: (current: OnlineLyricsState) => OnlineLyricsState,
): Promise<void> {
    const key = stateKey(song);
    const previous = tails.get(key) ?? Promise.resolve();
    const operation = previous.catch(() => undefined).then(async () => {
        const current = await loadDeviceLyrics(song) ?? song.onlineLyricsState ?? { lyricsSource: 'online' };
        await saveToCache(key, migrateOnlineLyricsState(edit(current)).value, { required: true });
        revisions.set(song.id, getDeviceLyricRevision(song.id) + 1);
        listeners.forEach(listener => listener());
    });
    tails.set(key, operation);
    try {
        await operation;
    } finally {
        if (tails.get(key) === operation) tails.delete(key);
    }
}
