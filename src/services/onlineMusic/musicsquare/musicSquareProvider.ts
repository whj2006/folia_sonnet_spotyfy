import i18n from 'i18next';
import type { UnifiedSong } from '../../../types';
import { OnlineProviderError, type OnlineMusicProvider } from '../../../types/onlineMusic';
import { getLegacyMusicSquareServer, useMusicSquareSettingsStore } from '../../../stores/useMusicSquareSettingsStore';
import { proxyNativeRemoteAudioUrl } from '../../nativeRemoteAudio';
import { isMusicSquareTrackId, musicSquareMediaUrl, musicSquareRequest } from './musicSquareTransport';
import { getDirectMusicSquareAudio, getDirectMusicSquareSong, searchDirectMusicSquare } from './musicSquareDirect';
import { MUSIC_SQUARE_ID, STREET_VOICE_MEDIA_ID } from './musicSquareContract';
import { getStreetVoiceHlsUrl } from './musicSquareStreetVoiceTransport';
import { guestNativeSongId, guestSongAudio, isGuestSongId } from './musicSquareGuestTransport';

// 多源搜索的曲目按正常在线歌曲进入 Folia 队列、播放器与歌词流程。
const NAME_KEY = 'musicSquare.title';

const normalize = (raw: unknown, server: string): UnifiedSong => {
    const row = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    const text = (value: unknown) => typeof value === 'string' ? value : '';
    const id = text(row.id);
    if (!isMusicSquareTrackId(id) || !text(row.title)) throw new OnlineProviderError('invalid-response', 'Invalid MusicSquare track', MUSIC_SQUARE_ID);
    return {
        id,
        name: text(row.title),
        artists: text(row.artist) ? [{ id: `${id}:artist`, name: text(row.artist) }] : [],
        album: { id: `${id}:album`, name: text(row.album), coverUrl: '' },
        durationMs: typeof row.durationMs === 'number' && Number.isFinite(row.durationMs) ? Math.max(0, row.durationMs) : 0,
        sourceRef: {
            kind: 'online', providerId: MUSIC_SQUARE_ID, mediaId: id,
            providerData: {
                server, label: text(row.source), ext: text(row.ext), playable: row.playable !== false,
                downloadable: row.downloadable === true, preview: row.preview === true,
            },
        },
    };
};

export const musicSquareProvider: OnlineMusicProvider = {
    id: 'musicsquare',
    get displayName() { return i18n.isInitialized ? i18n.t(NAME_KEY) : 'Multi-source search'; },
    shortNameKey: NAME_KEY,
    mark: { letter: '搜', color: '#596c8e' },
    capabilities: {
        search: true, playback: true, lyrics: false, auth: false, userLibrary: false,
        playlists: false, albums: false, artists: false, recommendations: false, mutations: false, wordByWordLyrics: false,
    },
    normalizeSong: raw => normalize(raw, getLegacyMusicSquareServer()),
    search: {
        async searchSongs(query, limit, offset) {
            const { sourceIds } = useMusicSquareSettingsStore.getState();
            const text = query.trim();
            if (!text || !sourceIds.length) return { items: [], hasMore: false, nextOffset: offset };
            return searchDirectMusicSquare(text, limit, offset, sourceIds);
        },
    },
    playback: {
        audioResolvedByWeb: true,
        getNativeQueueAudioUrl: song => getDirectMusicSquareAudio(song) ?? musicSquareMediaUrl(song, 'audio'),
        getNativeQueueSongId(song) {
            const ref = song.sourceRef;
            if (ref?.kind !== 'online' || ref.providerId !== MUSIC_SQUARE_ID) return null;
            return STREET_VOICE_MEDIA_ID.test(ref.mediaId) ? ref.mediaId : guestNativeSongId(song, ref.mediaId);
        },
        getDownloadUrl: song => musicSquareMediaUrl(song, 'download'),
        getAvailability(song) {
            return song.sourceRef?.kind === 'online' && song.sourceRef.providerData?.playable === false
                ? { state: 'unknown', reason: 'restricted' } : { state: 'unknown' };
        },
        async getSongDetail(id) {
            if (!isMusicSquareTrackId(String(id))) return getDirectMusicSquareSong(String(id));
            const server = getLegacyMusicSquareServer();
            if (!server) return null;
            return normalize(await musicSquareRequest(server, `track/${id}`), server);
        },
        async getAudioSource(song) {
            const ref = song.sourceRef;
            if (ref?.kind === 'online' && ref.providerId === MUSIC_SQUARE_ID && isGuestSongId(ref.mediaId)) {
                const url = await guestSongAudio(song, ref.mediaId);
                return url ? { url, quality: 'standard', fetchedAt: Date.now(), preview: false } : null;
            }
            if (ref?.kind === 'online' && ref.providerId === MUSIC_SQUARE_ID && STREET_VOICE_MEDIA_ID.test(ref.mediaId)) {
                const url = await getStreetVoiceHlsUrl(ref.mediaId);
                return url ? { url, quality: 'standard', fetchedAt: Date.now(), preview: false } : null;
            }
            let direct = getDirectMusicSquareAudio(song);
            if (!direct && song.sourceRef?.kind === 'online' && /^itunes-\d{1,20}$/.test(song.sourceRef.mediaId)) {
                const restored = await getDirectMusicSquareSong(song.sourceRef.mediaId);
                direct = restored ? getDirectMusicSquareAudio(restored) : null;
            }
            const url = direct ?? musicSquareMediaUrl(song, 'audio');
            if (!url) return null;
            const preview = song.sourceRef?.kind === 'online' && (song.sourceRef.providerData?.preview === true
                || /^itunes-\d{1,20}$/.test(song.sourceRef.mediaId));
            return { url: direct ?? await proxyNativeRemoteAudioUrl(url, { allowAnyHost: true }), quality: 'standard', fetchedAt: Date.now(), preview };
        },
    },
};
