import type { SongResult, UnifiedSong } from '../../../types';
import type { OmniPage } from '../../../types/onlineMusic';
import { AVAILABLE_MUSIC_SQUARE_SOURCES, MUSIC_SQUARE_ID } from './musicSquareContract';

// 多源搜索的适配器使用相同的曲目结构和公开音频地址约束。
export type GuestSource = typeof AVAILABLE_MUSIC_SQUARE_SOURCES[number]['id'];
export type Raw = Record<string, unknown>;
export const record = (value: unknown): Raw => value && typeof value === 'object' && !Array.isArray(value) ? value as Raw : {};
export const rows = (value: unknown): Raw[] => Array.isArray(value) ? value.map(record) : [];
export const text = (value: unknown): string => typeof value === 'string' ? value.trim() : '';
export const number = (value: unknown): number => typeof value === 'number' ? value : Number(text(value));
export const songTitle = (value: unknown) => text(value).replace(/<\/?em\b[^>]*>/gi, '');
export const alternateRecording = /翻唱|仿唱|片段|伴奏|纯音乐|純音樂|网友改编|網友改編|吉他教学|吉他教學|弹唱教程|彈唱教程|动态鼓谱|動態鼓譜|音乐解析|音樂解析|串烧|串燒|混剪|\b(?:cover|remix|instrumental|DJ|reaction)\b/i;

export const publicAudioUrl = (value: unknown, hostIsAllowed: (host: string) => boolean): string | null => {
    try {
        const url = new URL(text(value));
        return url.protocol === 'https:' && !url.username && !url.password && !url.port && hostIsAllowed(url.hostname) ? url.href : null;
    } catch { return null; }
};

export const normalizeSong = (id: string, name: string, singers: string[], album: string, seconds: number, source: GuestSource, details: { bytes?: number; artwork?: string } = {}): UnifiedSong | null => {
    if (!name || !singers.length || alternateRecording.test(name)) return null;
    return {
        id, name,
        artists: singers.map((artist, index) => ({ id: `${id}:artist:${index}`, name: artist })),
        album: { id: `${id}:album`, name: album, coverUrl: details.artwork ?? '' },
        durationMs: Number.isFinite(seconds) ? Math.max(0, seconds * 1000) : 0,
        sourceRef: {
            kind: 'online', providerId: MUSIC_SQUARE_ID, mediaId: id,
            providerData: { sourceId: source, label: AVAILABLE_MUSIC_SQUARE_SOURCES.find(item => item.id === source)?.label, preview: false, bytes: details.bytes },
        },
    };
};

export interface GuestMusicSource {
    id: GuestSource;
    matches(mediaId: string): boolean;
    search(query: string, limit: number, offset: number): Promise<OmniPage<UnifiedSong>>;
    detail(mediaId: string): Promise<UnifiedSong | null>;
    audio(song: SongResult, mediaId: string): Promise<string | null>;
    nativeId(song: SongResult, mediaId: string): string;
}

/** Limit simultaneous playback checks while keeping the platform’s search ranking. */
export const verifyGuestTracks = async (candidates: UnifiedSong[], canPlay: (song: UnifiedSong) => Promise<boolean>): Promise<UnifiedSong[]> => {
    const items: UnifiedSong[] = [];
    for (let start = 0; start < candidates.length; start += 4) {
        const checks = await Promise.allSettled(candidates.slice(start, start + 4).map(async song => await canPlay(song) ? song : null));
        for (const check of checks) if (check.status === 'fulfilled' && check.value) items.push(check.value);
    }
    return items;
};
