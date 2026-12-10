import type { SongResult } from '../../../types';
import type { DeviceMediaActions } from '../../../types/onlineMusic';
import { getSpotifyFollowTrackKey, type SpotifyFollowTrack } from './spotifyFollowNative';

// Stage tracks have a stable identity so lyric selections and offsets survive replay and restart.
export type FollowLyricTrack = Pick<SpotifyFollowTrack, 'mediaId' | 'title' | 'artist' | 'album' | 'durationMs'>;

export function makeSpotifyFollowSong(track: FollowLyricTrack, actions?: DeviceMediaActions): SongResult & { isStage: true } {
    const trackKey = getSpotifyFollowTrackKey(track);
    const id = `device-media:${trackKey}`;
    return {
        id,
        name: track.title,
        artists: [{ id: 0, name: track.artist }],
        album: { id: 0, name: track.album },
        durationMs: track.durationMs,
        sourceType: 'cloud',
        isStage: true,
        sourceRef: {
            kind: 'stage',
            mediaId: id,
            deviceMedia: actions ?? { toggle: false, previous: false, next: false },
            legacyLyricCacheKey: `spotify-follow-lyrics:${trackKey}`,
        },
    };
}
