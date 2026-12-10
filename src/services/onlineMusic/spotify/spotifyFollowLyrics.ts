import type { LyricData, LyricProviderSource, OnlineLyricsState } from '../../../types';
import { parseLyricsByFormat } from '../../../utils/lyrics/parserCore';
import { autoMatchBestLyric } from '../../../utils/lyrics/autoMatchBestLyric';
import { hasRenderableLyrics } from '../../../utils/lyrics/validity';
import { lookupLrclibLyrics } from '../../lyrics/lrclib';
import { editDeviceLyrics, loadDeviceLyrics } from '../../lyrics/deviceMediaLyricsState';
import { resolveOnlineLyrics } from '../../../utils/onlineLyricsState';
import { makeSpotifyFollowSong, type FollowLyricTrack } from './spotifyFollowSong';

// Imported files win. A public timed match can display while Folia searches its configured sources.
export async function loadSpotifyFollowLyrics(
    track: FollowLyricTrack,
    preferredSource: LyricProviderSource | null,
    signal: AbortSignal,
    onLyrics: (lyrics: LyricData) => void,
    onState?: (state: OnlineLyricsState | null) => void,
): Promise<void> {
    const state = await loadDeviceLyrics(makeSpotifyFollowSong(track));
    if (signal.aborted) return;
    onState?.(state);
    if (state?.lyricsSource === 'imported' || state?.hasOnlineOverride) {
        const lyrics = resolveOnlineLyrics(state, null);
        if (hasRenderableLyrics(lyrics)) onLyrics(lyrics);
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
        if (!matchedLyrics || (preferPublic && !matchedLyrics.isWordByWord)) {
            onState?.(state);
            onLyrics(lyrics);
        }
    });
    const sourceLookup = autoMatchBestLyric(track.title, track.artist, track.durationMs, {
        album: track.album,
        preferredSource,
        excludedSources: ['spotify'],
        signal,
    }).then(match => {
        if (signal.aborted || !match || match.isPureMusic) return;
        matchedLyrics = match.lyrics;
        if (match.lyrics.isWordByWord || !preferPublic || !publicLyrics) {
            onState?.({ ...state, lyricsSource: 'online', matchedLyricsSource: match.source, matchedLyricsProviderPlatform: match.matchedLyricsProviderPlatform });
            onLyrics(match.lyrics);
        }
    }).catch((error: unknown) => {
        if (!signal.aborted) console.warn('[MediaSession] 自动匹配歌词失败', error);
    });
    await Promise.all([publicLookup, sourceLookup]);
}

export async function saveSpotifyFollowLyrics(track: FollowLyricTrack, content: string): Promise<boolean> {
    const lyrics = parseLyricsByFormat('lrc', content);
    if (!hasRenderableLyrics(lyrics)) return false;
    await editDeviceLyrics(makeSpotifyFollowSong(track), current => ({ ...current, lyricsSource: 'imported', importedLyrics: lyrics }));
    return true;
}
