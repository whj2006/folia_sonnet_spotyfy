import { getFromCache, saveToCache } from '../../db';
import type { LyricData } from '../../../types';
import { parseLyricsByFormat } from '../../../utils/lyrics/parserCore';
import { hasRenderableLyrics } from '../../../utils/lyrics/validity';
import { getSpotifyFollowTrackKey, type SpotifyFollowTrack } from './spotifyFollowNative';

// Local, per-track lyric files for the device's media-session follower.
const cacheKey = (track: SpotifyFollowTrack) => `spotify-follow-lyrics:${getSpotifyFollowTrackKey(track)}`;

export const readSpotifyFollowLyrics = (track: SpotifyFollowTrack): Promise<LyricData | null> =>
    getFromCache<LyricData>(cacheKey(track));

export async function saveSpotifyFollowLyrics(track: SpotifyFollowTrack, content: string): Promise<boolean> {
    const lyrics = parseLyricsByFormat('lrc', content);
    if (!hasRenderableLyrics(lyrics)) return false;
    await saveToCache(cacheKey(track), lyrics, { required: true });
    return true;
}
