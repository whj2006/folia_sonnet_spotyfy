import type { UnifiedSong } from '../../../types';
import { OnlineProviderError, type OmniPage } from '../../../types/onlineMusic';
import { MUSIC_SQUARE_ID, STREET_VOICE, STREET_VOICE_MEDIA_ID } from './musicSquareContract';
import { requestPublicMusicSquareJson } from './musicSquareTransport';

// 使用街声公开歌曲目录，点播时再取该曲目完整的 HLS 音频。
const API = 'https://streetvoice.com/api/v5';

const record = (value: unknown): Record<string, unknown> => (
    value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {}
);
const text = (value: unknown): string => typeof value === 'string' ? value.trim() : '';

const normalizeStreetVoiceSong = (raw: unknown): UnifiedSong | null => {
    const row = record(raw);
    if (row.public !== true || row.enable !== true || row.draft === true || row.is_blocked === true) return null;
    const trackId = typeof row.id === 'number' && Number.isSafeInteger(row.id) ? String(row.id) : text(row.id);
    const id = `${STREET_VOICE.id}-${trackId}`;
    const name = text(row.name);
    if (!STREET_VOICE_MEDIA_ID.test(id) || !name) return null;
    const user = record(row.user);
    const artist = text(record(user.profile).nickname) || text(user.username);
    const album = record(row.album);
    const image = text(row.image);
    return {
        id,
        name,
        artists: artist ? [{ id: `${id}:artist`, name: artist }] : [],
        album: { id: `${id}:album`, name: text(album.name), coverUrl: /^https:\/\//.test(image) ? image : '' },
        durationMs: typeof row.length === 'number' && Number.isFinite(row.length) ? Math.max(0, row.length * 1000) : 0,
        sourceRef: {
            kind: 'online', providerId: MUSIC_SQUARE_ID, mediaId: id,
            providerData: { sourceId: STREET_VOICE.id, label: STREET_VOICE.label, preview: false },
        },
    };
};

export const searchStreetVoiceSongs = async (query: string, limit: number, offset: number): Promise<OmniPage<UnifiedSong>> => {
    const options = new URLSearchParams({ q: query, type: 'song', limit: String(limit), offset: String(offset) });
    const response = record(await requestPublicMusicSquareJson(`${API}/search/?${options}`));
    if (!Array.isArray(response.results)) throw new OnlineProviderError('invalid-response', 'StreetVoice search response is invalid', MUSIC_SQUARE_ID);
    return {
        items: response.results.flatMap(row => normalizeStreetVoiceSong(row) ?? []),
        hasMore: Boolean(text(response.next)),
        nextOffset: offset + limit,
    };
};

export const getStreetVoiceSong = async (mediaId: string): Promise<UnifiedSong | null> => {
    const match = STREET_VOICE_MEDIA_ID.exec(mediaId);
    if (!match) return null;
    const track = normalizeStreetVoiceSong(await requestPublicMusicSquareJson(`${API}/song/${match[1]}/`));
    return track?.id === mediaId ? track : null;
};

export const getStreetVoiceHlsUrl = async (mediaId: string): Promise<string | null> => {
    const match = STREET_VOICE_MEDIA_ID.exec(mediaId);
    if (!match) return null;
    const response = record(await requestPublicMusicSquareJson(`${API}/song/${match[1]}/hls/file/`, 'POST'));
    try {
        const url = new URL(text(response.file));
        return url.origin === 'https://akhls.streetvoice.com' && !url.username && !url.password
            && url.pathname.startsWith('/music/') && url.pathname.endsWith('.m3u8') ? url.href : null;
    } catch {
        return null;
    }
};
