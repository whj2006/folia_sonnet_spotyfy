import { Capacitor, registerPlugin } from '@capacitor/core';
import { isCapacitorAndroid } from '../../../platform/runtime';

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
};

export type SpotifyFollowSnapshot = { access: boolean; track: SpotifyFollowTrack | null };

const plugin = registerPlugin<{
    readPlayback(): Promise<SpotifyFollowSnapshot>;
    openAccessSettings(): Promise<void>;
}>('FoliaSpotifyFollow');

export const supportsSpotifyFollow = (): boolean => isCapacitorAndroid() && Capacitor.isPluginAvailable('FoliaSpotifyFollow');
export const readSpotifyFollowPlayback = (): Promise<SpotifyFollowSnapshot> => plugin.readPlayback();
export const openSpotifyFollowAccess = (): Promise<void> => plugin.openAccessSettings();

export const getSpotifyFollowTrackKey = (track: Pick<SpotifyFollowTrack, 'mediaId' | 'title' | 'artist' | 'album'>): string => JSON.stringify(
    track.mediaId ? [track.mediaId, track.title, track.artist] : [track.title, track.artist, track.album],
);
