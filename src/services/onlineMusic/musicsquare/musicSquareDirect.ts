import type { SongResult, UnifiedSong } from '../../../types';
import { OnlineProviderError, type OmniPage } from '../../../types/onlineMusic';
import { AVAILABLE_MUSIC_SQUARE_SOURCES, MUSIC_SQUARE_ID, STREET_VOICE_MEDIA_ID } from './musicSquareContract';
import { getStreetVoiceSong } from './musicSquareStreetVoiceTransport';
import { guestSongDetail, isGuestSongId, searchGuestSongs } from './musicSquareGuestTransport';
import { requestPublicMusicSquareJson } from './musicSquareTransport';

// 保留旧收藏与队列的详情和播放，新的搜索只查公开的完整曲目来源。
const AUDIUS_TRACKS = 'https://api.audius.co/v1/tracks';
const ITUNES = 'https://itunes.apple.com';
const idPatterns = { audius: /^audius-([a-z\d]{1,32})$/i, itunes: /^itunes-(\d{1,20})$/ };
const record = (value: unknown): Record<string, unknown> => (
    value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {}
);
const text = (value: unknown): string => typeof value === 'string' ? value.trim() : '';

const request = async (url: string): Promise<Record<string, unknown>> => record(await requestPublicMusicSquareJson(url));

const audioPreview = (value: unknown): string => {
    try {
        const url = new URL(text(value));
        return url.protocol === 'https:' && !url.username && !url.password && !url.port
            && /\.(itunes\.apple\.com|mzstatic\.com)$/.test(url.hostname) ? url.href : '';
    } catch {
        return '';
    }
};

const song = (source: 'audius' | 'itunes', row: Record<string, unknown>): UnifiedSong | null => {
    const isAudius = source === 'audius';
    const rawId = isAudius ? text(row.id) : String(row.trackId ?? '');
    const id = `${source}-${rawId}`;
    const name = text(isAudius ? row.title : row.trackName);
    if (!idPatterns[source].test(id) || !name) return null;
    const user = record(row.user);
    const artist = isAudius ? text(user.name) || text(user.handle) : text(row.artistName);
    const artwork = record(row.artwork);
    const coverUrl = isAudius
        ? text(artwork['480x480']) || text(artwork['150x150'])
        : text(row.artworkUrl100);
    const previewUrl = isAudius ? '' : audioPreview(row.previewUrl);
    const playable = isAudius
        ? row.is_streamable === true && record(row.access).stream === true && row.is_available !== false
            && row.is_stream_gated !== true && row.is_unlisted !== true && row.is_delete !== true
        : Boolean(previewUrl);
    if (!playable) return null;
    const durationMs = isAudius && typeof row.duration === 'number' && Number.isFinite(row.duration)
        ? Math.max(0, row.duration * 1000) : 0;
    return {
        id,
        name,
        artists: artist ? [{ id: `${id}:artist`, name: artist }] : [],
        album: { id: `${id}:album`, name: isAudius ? '' : text(row.collectionName), coverUrl: /^https:\/\//.test(coverUrl) ? coverUrl : '' },
        durationMs,
        sourceRef: {
            kind: 'online', providerId: MUSIC_SQUARE_ID, mediaId: id,
            providerData: { sourceId: source, label: isAudius ? 'Audius' : 'iTunes', preview: !isAudius, previewUrl },
        },
    };
};

const audiusUrl = (path: string, query: Record<string, string> = {}) => (
    `${AUDIUS_TRACKS}/${path}?${new URLSearchParams({ app_name: 'Folia', ...query })}`
);

export const searchDirectMusicSquare = async (
    query: string, limit: number, offset: number, ids: readonly string[],
): Promise<OmniPage<UnifiedSong>> => {
    const selected = AVAILABLE_MUSIC_SQUARE_SOURCES.filter(source => ids.includes(source.id));
    if (!selected.length) return { items: [], hasMore: false, nextOffset: offset };
    // 各音源按页号分页，使用相同的分页大小。
    const pageSize = Math.min(20, Math.max(1, limit));
    const results = await Promise.allSettled(selected.map(({ id }) => searchGuestSongs(id, query, pageSize, offset)));
    const pages = results.flatMap(result => result.status === 'fulfilled' ? [result.value] : []);
    if (!pages.length) throw new OnlineProviderError('network', 'Music sources could not be reached', MUSIC_SQUARE_ID);
    return { items: pages.flatMap(page => page.items), hasMore: pages.some(page => page.hasMore), nextOffset: offset + pageSize };
};

export const getDirectMusicSquareSong = async (id: string): Promise<UnifiedSong | null> => {
    if (isGuestSongId(id)) return guestSongDetail(id);
    if (STREET_VOICE_MEDIA_ID.test(id)) return getStreetVoiceSong(id);
    const audius = idPatterns.audius.exec(id);
    if (audius) return song('audius', record((await request(audiusUrl(audius[1]))).data));
    const itunes = idPatterns.itunes.exec(id);
    if (!itunes) return null;
    let lookupError: Error | undefined;
    for (const country of ['US', 'TW']) {
        try {
            const response = await request(`${ITUNES}/lookup?id=${itunes[1]}&country=${country}`);
            if (!Array.isArray(response.results)) throw new OnlineProviderError('invalid-response', 'iTunes lookup response is invalid', MUSIC_SQUARE_ID);
            const rows: unknown[] = response.results;
            const match = rows.find(row => String(record(row).trackId) === itunes[1]);
            const track = song('itunes', record(match));
            if (track) return track;
        } catch (error) {
            lookupError = error instanceof Error ? error : new OnlineProviderError('network', 'iTunes lookup failed', MUSIC_SQUARE_ID);
        }
    }
    if (lookupError) throw lookupError;
    return null;
};

export const getDirectMusicSquareAudio = (track: SongResult): string | null => {
    const source = track.sourceRef;
    if (source?.kind !== 'online' || source.providerId !== MUSIC_SQUARE_ID) return null;
    const audius = idPatterns.audius.exec(source.mediaId);
    if (audius) return audiusUrl(`${audius[1]}/stream`);
    return idPatterns.itunes.test(source.mediaId) ? audioPreview(source.providerData?.previewUrl) || null : null;
};
