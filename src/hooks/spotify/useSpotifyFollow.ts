import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { LyricData } from '../../types';
import { getSpotifyFollowTrackKey, readSpotifyFollowPlayback, type SpotifyFollowTrack } from '../../services/onlineMusic/spotify/spotifyFollowNative';
import { loadSpotifyFollowLyrics } from '../../services/onlineMusic/spotify/spotifyFollowLyrics';
import { useSpotifyFollowSettingsStore } from '../../stores/useSpotifyFollowSettingsStore';
import { useLyricSettingsStore } from '../../stores/useLyricSettingsStore';
import { getExternalSong, yieldExternalPlayback } from '../../services/onlineMusic/externalPlayback';
import { resetSpotifyConnectPlayback } from '../../services/onlineMusic/spotify/spotifyConnectPlayback';
import { LYRIC_SOURCE_FOLLOW_PLAYBACK } from '../../utils/lyrics/sourcePriority';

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
    const lyricRevision = useSpotifyFollowSettingsStore(state => state.lyricRevision);
    const preferredSource = useLyricSettingsStore(state => {
        if (!state.autoUseBestLyric) return null;
        return state.preferredAlternativeLyricSource === LYRIC_SOURCE_FOLLOW_PLAYBACK ? 'spotify' : state.preferredAlternativeLyricSource;
    });
    const track = enabled ? snapshot?.track ?? null : null;
    const trackKey = track ? getSpotifyFollowTrackKey(track) : null;
    const { mediaId = '', title = '', artist = '', album = '', durationMs = 0 } = track ?? {};
    const lyricTrack = useMemo(() => ({ mediaId, title, artist, album, durationMs }), [mediaId, title, artist, album, durationMs]);
    const loadKey = trackKey && JSON.stringify([trackKey, album, durationMs, lyricRevision, preferredSource]);
    const [lyrics, setLyrics] = useState<{ key: string; data: LyricData | null; complete: boolean } | null>(null);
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
        void loadSpotifyFollowLyrics(lyricTrack, preferredSource, signal, data => {
            if (!signal.aborted) setLyrics({ key: loadKey, data, complete: false });
        }).catch((error: unknown) => {
            if (!signal.aborted) console.warn('[MediaSession] 读取歌词失败', error);
        }).finally(() => {
            if (!signal.aborted) setLyrics(previous => ({
                key: loadKey,
                data: previous?.key === loadKey ? previous.data : null,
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

    const stageTrack = useMemo(() => title ? { title, name: title, artist, coverUrl: '' } : null, [title, artist]);
    const currentLyrics = lyrics?.key === loadKey ? lyrics : null;
    return {
        trackKey,
        stageTrack,
        hasAccess: snapshot?.access === true,
        lyrics: currentLyrics?.data ?? null,
        lyricsLoading: loadKey !== null && !currentLyrics?.complete && !currentLyrics?.data,
        durationSec,
        playing: track?.playing === true,
        getCurrentTimeSec,
    };
}
