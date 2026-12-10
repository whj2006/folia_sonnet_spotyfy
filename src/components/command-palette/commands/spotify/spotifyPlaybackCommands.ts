import { createSettingsAnchorCommand, defineCommand } from '../../commandFactories';
import { supportsSpotifyFollow } from '../../../../services/onlineMusic/spotify/spotifyFollowNative';
import { useLyricSettingsStore } from '../../../../stores/useLyricSettingsStore';
import { useSpotifyFollowSettingsStore } from '../../../../stores/useSpotifyFollowSettingsStore';
import { canOpenSpotifyFollowLyrics } from '../../../spotify/spotifyFollowAvailability';

// Android commands for opening the lyric stage and switching its playback and lyric settings.
export const spotifyPlaybackSettingsCommands = [
    createSettingsAnchorCommand('settings-android-playback-mode', 'Spotify playback mode', 'Choose Premium Connect or follow the phone', ['Spotify', 'Connect', '跟随本机'], 'spotifyAndroidMode', { platform: ['capacitor-android'], isAvailable: supportsSpotifyFollow }),
    defineCommand({
        id: 'settings-spotify-follow-auto-lyrics', group: 'settings', platform: ['capacitor-android'],
        title: 'Spotify automatic lyric matching', description: 'Toggle automatic lyric matching for Spotify',
        keywords: ['spotify', 'match lyrics', '自动匹配歌词', '跟随本机'],
        isAvailable: supportsSpotifyFollow,
        execute: () => {
            if (!supportsSpotifyFollow()) return false;
            const lyrics = useLyricSettingsStore.getState();
            lyrics.handleToggleAutoUseBestLyric(!lyrics.autoUseBestLyric);
            return true;
        },
    }),
];

export const spotifyFollowNavigationCommand = defineCommand({
    id: 'navigate-spotify-follow-lyrics', group: 'navigation', platform: ['capacitor-android'],
    title: 'Open Spotify lyrics', description: 'Open lyrics for Spotify playing on this phone',
    keywords: ['spotify', 'device lyrics', '本机歌词', '打开歌词页'],
    isAvailable: () => supportsSpotifyFollow() && canOpenSpotifyFollowLyrics(useSpotifyFollowSettingsStore.getState()),
    execute: () => {
        const follow = useSpotifyFollowSettingsStore.getState();
        if (!supportsSpotifyFollow() || !canOpenSpotifyFollowLyrics(follow)) return false;
        follow.requestOpen();
        return true;
    },
});
