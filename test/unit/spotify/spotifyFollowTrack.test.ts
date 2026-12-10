import { describe, expect, it } from 'vitest';
import { getSpotifyFollowTrackKey, type SpotifyFollowTrack } from '../../../src/services/onlineMusic/spotify/spotifyFollowNative';
import { makeSpotifyFollowSong } from '../../../src/services/onlineMusic/spotify/spotifyFollowSong';

// Lyric files belong to a track identity, not to successive Android clock samples.
const track: SpotifyFollowTrack = {
    mediaId: '',
    title: 'Track',
    artist: 'Artist',
    album: 'Album',
    durationMs: 0,
    positionMs: 0,
    positionKnown: false,
    speed: 1,
    playing: false,
};

describe('device media identity', () => {
    it('preserves imported lyrics when a later sample supplies the duration', () => {
        const laterSample = { ...track, durationMs: 190_000, positionKnown: true, positionMs: 20_000 };
        expect(getSpotifyFollowTrackKey(laterSample))
            .toBe(getSpotifyFollowTrackKey(track));
        expect(makeSpotifyFollowSong(laterSample).id).toBe(makeSpotifyFollowSong(track).id);
    });

    it('keeps lyrics distinct when Spotify reuses a session media ID across tracks', () => {
        expect(getSpotifyFollowTrackKey({ ...track, mediaId: 'session' }))
            .not.toBe(getSpotifyFollowTrackKey({ ...track, mediaId: 'session', title: 'Next track' }));
    });
});
