import { supportsSpotifyFollow } from '../../services/onlineMusic/spotify/spotifyFollowNative';
import { option, type SettingsGroupDef } from '../modal/settings/kit/options';

// Search and the integration page share the same definitions for Android Spotify playback.
export const SPOTIFY_PLAYBACK: SettingsGroupDef = { id: 'spotifyPlayback', titleKey: 'spotifyFollow.title', available: supportsSpotifyFollow };

export const SPOTIFY_OPTIONS = {
    spotifyAndroidMode: option(SPOTIFY_PLAYBACK, 'spotifyAndroidMode', 'spotifyFollow.mode'),
    spotifyFollowAutoLyrics: option(SPOTIFY_PLAYBACK, 'spotifyFollowAutoLyrics', 'spotifyFollow.autoLyrics', {
        noteKey: 'spotifyFollow.autoLyricsDesc',
    }),
    spotifyFollowLyricSource: option(SPOTIFY_PLAYBACK, 'spotifyFollowLyricSource', 'settings.lyricMatchPriority', {
        noteKey: 'settings.lyricMatchPriorityDesc',
    }),
};
