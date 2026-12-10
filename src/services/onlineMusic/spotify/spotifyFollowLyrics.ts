import { getFromCache, saveToCache } from '../../db';
import type { LyricData, LyricProviderSource } from '../../../types';
import { parseLyricsByFormat } from '../../../utils/lyrics/parserCore';
import { autoMatchBestLyric } from '../../../utils/lyrics/autoMatchBestLyric';
import { hasRenderableLyrics } from '../../../utils/lyrics/validity';
import { getSpotifyFollowTrackKey, type SpotifyFollowTrack } from './spotifyFollowNative';
import { lookupLrclibLyrics } from '../../lyrics/lrclib';

// Local, per-track lyric files for the device's media-session follower.
type FollowLyricTrack = Pick<SpotifyFollowTrack, 'mediaId' | 'title' | 'artist' | 'album' | 'durationMs'>;
const cacheKey = (track: FollowLyricTrack) => `spotify-follow-lyrics:${getSpotifyFollowTrackKey(track)}`;

// Imported files win. A public timed match can display while Folia searches its configured sources.
export async function loadSpotifyFollowLyrics(
    track: FollowLyricTrack,
    preferredSource: LyricProviderSource | null,
    signal: AbortSignal,
    onLyrics: (lyrics: LyricData) => void,
): Promise<void> {
    const imported = await getFromCache<LyricData>(cacheKey(track));
    if (signal.aborted) return;
    if (hasRenderableLyrics(imported)) {
        onLyrics(imported);
        return;
    }
    if (!preferredSource || !track.artist.trim()) return;

    const preferPublic = preferredSource === 'spotify';
    let publicLyrics: LyricData | null = null;
    let matchedLyrics: LyricData | null = null;
    const publicLookup = lookupLrclibLyrics({
        name: track.title,
        artists: [{ id: 0, name: track.artist }],
        album: { id: 0, name: track.album },
        durationMs: track.durationMs,
    }, signal).then(({ lyrics }) => {
        if (signal.aborted || !hasRenderableLyrics(lyrics)) return;
        publicLyrics = lyrics;
        if (!matchedLyrics || (preferPublic && !matchedLyrics.isWordByWord)) onLyrics(lyrics);
    });
    const sourceLookup = autoMatchBestLyric(track.title, track.artist, track.durationMs, {
        album: track.album,
        preferredSource,
        excludedSources: ['spotify'],
        signal,
    }).then(match => {
        if (signal.aborted || !match || match.isPureMusic) return;
        matchedLyrics = match.lyrics;
        if (match.lyrics.isWordByWord || !preferPublic || !publicLyrics) onLyrics(match.lyrics);
    }).catch((error: unknown) => {
        if (!signal.aborted) console.warn('[MediaSession] 自动匹配歌词失败', error);
    });
    await Promise.all([publicLookup, sourceLookup]);
}

export async function saveSpotifyFollowLyrics(track: SpotifyFollowTrack, content: string): Promise<boolean> {
    const lyrics = parseLyricsByFormat('lrc', content);
    if (!hasRenderableLyrics(lyrics)) return false;
    await saveToCache(cacheKey(track), lyrics, { required: true });
    return true;
}
