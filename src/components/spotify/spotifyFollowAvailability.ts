import type { useSpotifyFollowSettingsStore } from '../../stores/useSpotifyFollowSettingsStore';

// Settings, the shortcut, and palette commands use the same device-mode checks.
type FollowState = ReturnType<typeof useSpotifyFollowSettingsStore.getState>;

export const canOpenSpotifyFollowLyrics = (state: Pick<FollowState, 'mode' | 'snapshot'>): boolean =>
    state.mode === 'follow' && state.snapshot?.access === true;
