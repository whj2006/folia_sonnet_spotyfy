import { Capacitor, registerPlugin } from '@capacitor/core';
import { isCapacitorAndroid } from '../../../platform/runtime';
import type { DeviceMediaAction, DeviceMediaActions } from '../../../types/onlineMusic';

// The Android media-session reader uses no Spotify account or Web API.
export type SpotifyFollowTrack = {
    mediaId: string;
    title: string;
    artist: string;
    album: string;
    durationMs: number;
    positionMs: number;
    positionKnown: boolean;
    playing: boolean;
    speed: number;
    actions?: DeviceMediaActions;
};

export type SpotifyFollowSnapshot = { access: boolean; track: SpotifyFollowTrack | null };

const plugin = registerPlugin<{
    readPlayback(): Promise<SpotifyFollowSnapshot>;
    openAccessSettings(): Promise<void>;
    sendPlaybackAction(options: { action: DeviceMediaAction }): Promise<{ sent: boolean }>;
}>('FoliaSpotifyFollow');

export const supportsSpotifyFollow = (): boolean => isCapacitorAndroid() && Capacitor.isPluginAvailable('FoliaSpotifyFollow');
export const readSpotifyFollowPlayback = (): Promise<SpotifyFollowSnapshot> => plugin.readPlayback();
export const openSpotifyFollowAccess = (): Promise<void> => plugin.openAccessSettings();
export const sendSpotifyFollowPlaybackAction = (action: DeviceMediaAction): Promise<{ sent: boolean }> => plugin.sendPlaybackAction({ action });

export const getSpotifyFollowTrackKey = (track: Pick<SpotifyFollowTrack, 'mediaId' | 'title' | 'artist' | 'album'>): string => JSON.stringify(
    track.mediaId ? [track.mediaId, track.title, track.artist] : [track.title, track.artist, track.album],
);
