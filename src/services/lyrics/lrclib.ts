import type { SongResult } from '../../types';
import type { ProviderLyricsResult } from '../../types/onlineMusic';
import { parseLyricsByFormat } from '../../utils/lyrics/parserCore';

// Looks up public timed lyrics by track metadata, without sending cookies or account credentials.

export const lookupLrclibLyrics = async (
    song: Pick<SongResult, 'name' | 'artists' | 'album' | 'durationMs'>,
    signal?: AbortSignal,
): Promise<ProviderLyricsResult> => {
    const empty = { lyrics: null, isPureMusic: false };
    const artist = song.artists[0]?.name.trim();
    const title = song.name.trim();
    if (!artist || !title || signal?.aborted) return empty;
    const query = new URLSearchParams({ track_name: title, artist_name: artist });
    if (song.album.name) query.set('album_name', song.album.name);
    const duration = Math.round(song.durationMs / 1000);
    if (duration > 0) query.set('duration', String(duration));

    // Keep cancellation active until the response body has been consumed.
    const request = new AbortController();
    const abort = () => request.abort();
    const timeout = setTimeout(abort, 8_000);
    signal?.addEventListener('abort', abort, { once: true });
    try {
        // The public endpoint allows WebView origins. Fetch can abort a superseded track request.
        const response = await fetch(`https://lrclib.net/api/get?${query.toString()}`, {
            headers: { Accept: 'application/json' }, credentials: 'omit', signal: request.signal,
        });
        if (!response.ok) return empty;
        const result = await response.json() as { syncedLyrics?: string | null; duration?: number } | null;
        request.signal.throwIfAborted();
        if (duration > 0 && result?.duration && Math.abs(result.duration - duration) > 3) return empty;
        const mainText = result?.syncedLyrics;
        const lyrics = typeof mainText === 'string' ? parseLyricsByFormat('lrc', mainText) : null;
        return lyrics?.lines.length ? { lyrics, mainText: mainText ?? undefined, isPureMusic: false } : empty;
    } catch (error) {
        if (!signal?.aborted) console.warn('[LRCLIB] Timed lyric lookup failed', error);
        return empty;
    } finally {
        clearTimeout(timeout);
        signal?.removeEventListener('abort', abort);
    }
};
