import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { LyricData, OnlineLyricsState } from '../../types';
import { getSpotifyFollowTrackKey, readSpotifyFollowPlayback, sendSpotifyFollowPlaybackAction, type SpotifyFollowTrack } from '../../services/onlineMusic/spotify/spotifyFollowNative';
import type { DeviceMediaAction } from '../../types/onlineMusic';
import { loadSpotifyFollowLyrics } from '../../services/onlineMusic/spotify/spotifyFollowLyrics';
import { useSpotifyFollowSettingsStore } from '../../stores/useSpotifyFollowSettingsStore';
import { useLyricSettingsStore } from '../../stores/useLyricSettingsStore';
import { getExternalSong, yieldExternalPlayback } from '../../services/onlineMusic/externalPlayback';
import { resetSpotifyConnectPlayback } from '../../services/onlineMusic/spotify/spotifyConnectPlayback';
import { LYRIC_SOURCE_FOLLOW_PLAYBACK } from '../../utils/lyrics/sourcePriority';
import { getDeviceLyricRevision, subscribeDeviceLyricEdits } from '../../services/lyrics/deviceMediaLyricsState';
import { makeSpotifyFollowSong } from '../../services/onlineMusic/spotify/spotifyFollowSong';

// Read the Android session when Folia is visible. The stage extrapolates between samples.
const SAMPLE_DELAY_MS = 750;

export function detachSpotifyConnectForFollow(): void {
    const source = getExternalSong()?.sourceRef;
    if (source?.kind === 'online' && source.providerId === 'spotify') {
        resetSpotifyConnectPlayback();
        yieldExternalPlayback('following the device media session', { keepSounding: true });
    }
}

export function useSpotifyFollow(enabled: boolean) {
    const snapshot = useSpotifyFollowSettingsStore(state => state.snapshot);
    const preferredSource = useLyricSettingsStore(state => {
        if (!state.autoUseBestLyric) return null;
        return state.preferredAlternativeLyricSource === LYRIC_SOURCE_FOLLOW_PLAYBACK ? 'spotify' : state.preferredAlternativeLyricSource;
    });
    const track = enabled ? snapshot?.track ?? null : null;
    const trackKey = track ? getSpotifyFollowTrackKey(track) : null;
    const { mediaId = '', title = '', artist = '', album = '', durationMs = 0 } = track ?? {};
    const lyricTrack = useMemo(() => ({ mediaId, title, artist, album, durationMs }), [mediaId, title, artist, album, durationMs]);
    const actions = track?.actions;
    const baseSong = useMemo(() => trackKey ? makeSpotifyFollowSong(lyricTrack, actions) : null, [trackKey, lyricTrack, actions]);
    const songId = baseSong?.id;
    const getLyricRevision = useCallback(() => getDeviceLyricRevision(songId), [songId]);
    const lyricRevision = useSyncExternalStore(subscribeDeviceLyricEdits, getLyricRevision);
    const loadKey = trackKey && JSON.stringify([trackKey, album, durationMs, lyricRevision, preferredSource]);
    const [lyrics, setLyrics] = useState<{ key: string; data: LyricData | null; state: OnlineLyricsState | null; complete: boolean } | null>(null);
    const clock = useRef<{ track: SpotifyFollowTrack; sampledAt: number } | null>(null);

    useEffect(() => {
        if (!enabled) return;
        let disposed = false;
        let sampling = false;
        let timer: ReturnType<typeof setTimeout>;
        const isVisible = () => document.visibilityState === 'visible';
        const isDisposed = () => disposed;
        const sample = async () => {
            if (isDisposed() || sampling || !isVisible()) return;
            sampling = true;
            try {
                const next = await readSpotifyFollowPlayback();
                if (isDisposed()) return;
                clock.current = next.track ? { track: next.track, sampledAt: performance.now() } : null;
                const store = useSpotifyFollowSettingsStore.getState();
                const previousTrack = store.snapshot?.track;
                const currentKey = next.track ? getSpotifyFollowTrackKey(next.track) : null;
                const previousKey = previousTrack ? getSpotifyFollowTrackKey(previousTrack) : null;
                if (store.snapshot?.access !== next.access || currentKey !== previousKey
                    || next.track?.playing !== previousTrack?.playing
                    || next.track?.album !== previousTrack?.album
                    || next.track?.actions?.toggle !== previousTrack?.actions?.toggle
                    || next.track?.actions?.next !== previousTrack?.actions?.next
                    || next.track?.actions?.previous !== previousTrack?.actions?.previous
                    || next.track?.durationMs !== previousTrack?.durationMs) {
                    useSpotifyFollowSettingsStore.setState({ snapshot: next });
                }
            } catch (error) {
                if (isDisposed()) return;
                clock.current = null;
                useSpotifyFollowSettingsStore.setState({ snapshot: null });
                console.warn('[MediaSession] 读取播放状态失败', error);
            } finally {
                sampling = false;
                if (!isDisposed() && isVisible()) {
                    timer = setTimeout(() => void sample(), SAMPLE_DELAY_MS);
                }
            }
        };
        const onVisibilityChange = () => {
            clearTimeout(timer);
            void sample();
        };
        document.addEventListener('visibilitychange', onVisibilityChange);
        void sample();
        return () => {
            disposed = true;
            clearTimeout(timer);
            document.removeEventListener('visibilitychange', onVisibilityChange);
            clock.current = null;
        };
    }, [enabled]);

    useEffect(() => {
        if (!loadKey) return;
        const controller = new AbortController();
        const { signal } = controller;
        let state: OnlineLyricsState | null = null;
        void loadSpotifyFollowLyrics(lyricTrack, preferredSource, signal, data => {
            if (!signal.aborted) setLyrics({ key: loadKey, data, state, complete: false });
        }, next => {
            state = next;
            if (!signal.aborted) setLyrics(previous => ({
                key: loadKey,
                data: previous?.key === loadKey ? previous.data : null,
                state: next,
                complete: false,
            }));
        }).catch((error: unknown) => {
            if (!signal.aborted) console.warn('[MediaSession] 读取歌词失败', error);
        }).finally(() => {
            if (!signal.aborted) setLyrics(previous => ({
                key: loadKey,
                data: previous?.key === loadKey ? previous.data : null,
                state,
                complete: true,
            }));
        });
        return () => controller.abort();
    }, [loadKey, lyricTrack, preferredSource]);

    const durationSec = durationMs / 1000;
    const getCurrentTimeSec = useCallback(() => {
        const sample = clock.current;
        if (!sample) return 0;
        const { durationMs, positionMs, positionKnown, playing, speed } = sample.track;
        const position = positionMs + (playing && positionKnown ? Math.max(0, performance.now() - sample.sampledAt) * speed : 0);
        return (durationMs > 0 ? Math.min(durationMs, position) : position) / 1000;
    }, []);

    const currentLyrics = lyrics?.key === loadKey ? lyrics : null;
    const lyricState = currentLyrics?.state;
    const stageSong = useMemo(() => baseSong ? {
        ...baseSong, onlineLyricsState: lyricState ?? undefined,
    } : null, [baseSong, lyricState]);
    const control = useCallback(async (action: DeviceMediaAction) => {
        const live = useSpotifyFollowSettingsStore.getState();
        if (live.mode !== 'follow' || !live.snapshot?.access || !live.snapshot.track?.actions?.[action]) return;
        try {
            await sendSpotifyFollowPlaybackAction(action);
        } catch (error) {
            console.warn('[MediaSession] 发送播放控制失败', error);
        }
    }, []);
    return {
        stageSong,
        control,
        hasAccess: snapshot?.access === true,
        lyrics: currentLyrics?.data ?? null,
        lyricsLoading: loadKey !== null && !currentLyrics?.complete && !currentLyrics?.data,
        durationSec,
        playing: track?.playing === true,
        getCurrentTimeSec,
    };
}
