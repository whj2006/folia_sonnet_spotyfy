import { create } from 'zustand';
import { getStoredString, setStoredString } from './storagePrimitives';
import type { SpotifyFollowSnapshot } from '../services/onlineMusic/spotify/spotifyFollowNative';

// Shared by the two selectors and the stage that displays the device's active track.
export type SpotifyAndroidMode = 'connect' | 'follow';
const MODE_KEY = 'spotify_android_mode';

type SpotifyFollowSettings = {
    mode: SpotifyAndroidMode;
    setMode: (mode: SpotifyAndroidMode) => void;
    snapshot: SpotifyFollowSnapshot | null;
    openRequest: number;
    requestOpen: () => void;
    lyricRevision: number;
    refreshLyrics: () => void;
};

export const useSpotifyFollowSettingsStore = create<SpotifyFollowSettings>((set, get) => ({
    mode: getStoredString(MODE_KEY, 'connect') === 'follow' ? 'follow' : 'connect',
    setMode: mode => {
        if (get().mode === mode) return;
        setStoredString(MODE_KEY, mode);
        set({ mode, snapshot: null });
    },
    snapshot: null,
    openRequest: 0,
    requestOpen: () => set(state => ({ openRequest: state.openRequest + 1 })),
    lyricRevision: 0,
    refreshLyrics: () => set(state => ({ lyricRevision: state.lyricRevision + 1 })),
}));
