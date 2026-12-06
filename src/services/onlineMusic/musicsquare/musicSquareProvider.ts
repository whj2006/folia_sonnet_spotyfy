import type { UnifiedSong } from '../../../types';
import { OnlineProviderError, type OnlineMusicProvider } from '../../../types/onlineMusic';
import { useMusicSquareSettingsStore } from '../../../stores/useMusicSquareSettingsStore';
import { proxyNativeRemoteAudioUrl } from '../../nativeRemoteAudio';
import { isMusicSquareTrackId, musicSquareMediaUrl, musicSquareRequest, musicSquareServer } from './musicSquareTransport';
import { DIRECT_MUSIC_SQUARE_SOURCES, getDirectMusicSquareAudio, getDirectMusicSquareSong, searchDirectMusicSquare } from './musicSquareDirect';
import { MUSIC_SQUARE_ID } from './musicSquareContract';

// 音乐广场的曲目按正常在线歌曲进入 Folia 队列、播放器与歌词流程。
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
    displayName: '音乐圣地',
    shortNameKey: 'musicSquare.title',
    mark: { letter: '圣', color: '#596c8e' },
    capabilities: {
        search: true, playback: true, lyrics: false, auth: false, userLibrary: false,
        playlists: false, albums: false, artists: false, recommendations: false, mutations: false, wordByWordLyrics: false,
    },
    normalizeSong: raw => normalize(raw, musicSquareServer()),
    search: {
        async searchSongs(query, limit, offset) {
            const { server, sourceIds } = useMusicSquareSettingsStore.getState();
            const selected = sourceIds ?? (server ? [] : DIRECT_MUSIC_SQUARE_SOURCES.filter(source => source.preferred).map(source => source.id));
            if (!selected.length || !query.trim()) return { items: [], hasMore: false, nextOffset: offset };
            if (!server) return searchDirectMusicSquare(query.trim(), limit, offset, selected);
            const params = new URLSearchParams({ q: query.trim(), limit: String(limit), offset: String(offset) });
            selected.forEach(id => params.append('source', id));
            const data = await musicSquareRequest(server, 'search', params) as { tracks?: unknown; total?: unknown } | null;
            if (!Array.isArray(data?.tracks)) throw new OnlineProviderError('invalid-response', 'Invalid MusicSquare page', MUSIC_SQUARE_ID);
            const items = data.tracks.map((row: unknown) => normalize(row, server));
            const nextOffset = offset + items.length;
            const total = typeof data.total === 'number' ? data.total : nextOffset;
            return { items, total, hasMore: nextOffset < total && items.length > 0, nextOffset };
        },
    },
    playback: {
        audioResolvedByWeb: true,
        getNativeQueueAudioUrl: song => getDirectMusicSquareAudio(song) ?? musicSquareMediaUrl(song, 'audio'),
        getDownloadUrl: song => musicSquareMediaUrl(song, 'download'),
        getAvailability(song) {
            return song.sourceRef?.kind === 'online' && song.sourceRef.providerData?.playable === false
                ? { state: 'unknown', reason: 'restricted' } : { state: 'unknown' };
        },
        async getSongDetail(id) {
            const server = musicSquareServer();
            if (!isMusicSquareTrackId(String(id))) return getDirectMusicSquareSong(String(id));
            if (!server) return null;
            return normalize(await musicSquareRequest(server, `track/${id}`), server);
        },
        async getAudioSource(song) {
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
