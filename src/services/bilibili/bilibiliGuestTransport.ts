import type { UnifiedSong } from '../../types';
import { OnlineProviderError, type OmniPage } from '../../types/onlineMusic';
import { MUSIC_SQUARE_ID } from '../onlineMusic/musicsquare/musicSquareContract';
import { alternateRecording, number, publicAudioUrl, record, rows, songTitle, text, type GuestMusicSource, type Raw } from '../onlineMusic/musicsquare/musicSquareGuestTrack';
import { requestPublicMusicSquareJson } from '../onlineMusic/musicsquare/musicSquareTransport';
import { proxyBilibiliStream } from './transport';

// 使用 B 站游客接口寻找音乐区公开投稿，只取独立的音频轨。
const API = 'https://api.bilibili.com/x';
const MEDIA_ID = /^bili-mv-(BV[a-zA-Z0-9]{10})$/;
const VIDEO_HEADERS = {
    Referer: 'https://www.bilibili.com/', Origin: 'https://www.bilibili.com', Range: 'bytes=0-1073741823',
    'User-Agent': 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36',
};
const musicCategory = (tid: unknown) => [130, 193].includes(number(tid));

const videoSong = (bvid: string, title: string, seconds: number, cover: string, uploader: string): UnifiedSong | null => {
    const id = `bili-mv-${bvid}`;
    if (!MEDIA_ID.test(id) || !title || alternateRecording.test(title) || !(seconds >= 60)) return null;
    const artwork = publicAudioUrl(cover.startsWith('//') ? `https:${cover}` : cover, host => host.endsWith('.hdslb.com')) ?? '';
    return {
        id, name: title, durationMs: seconds * 1000, artists: [],
        album: { id: `${id}:video`, name: uploader, coverUrl: artwork },
        sourceRef: { kind: 'online', providerId: MUSIC_SQUARE_ID, mediaId: id, providerData: { sourceId: 'bilibili-mv', label: 'B 站 MV', preview: false, uploader } },
    };
};

const getVideo = async (id: string) => {
    const match = MEDIA_ID.exec(id);
    if (!match) return null;
    const payload = record(await requestPublicMusicSquareJson(`${API}/web-interface/view?bvid=${match[1]}`));
    const data = record(payload.data);
    const rights = record(data.rights);
    const cid = number(data.cid);
    if (payload.code !== 0 || data.bvid !== match[1] || !musicCategory(data.tid) || data.videos !== 1
        || rights.pay === 1 || rights.ugc_pay === 1 || rights.no_background === 1 || !Number.isSafeInteger(cid) || cid <= 0) return null;
    const song = videoSong(match[1], songTitle(data.title), number(data.duration), text(data.pic), text(record(data.owner).name));
    return song ? { song, bvid: match[1], cid } : null;
};

const searchPage = async (query: string, page: number) => {
    const options = new URLSearchParams({ keyword: `${query} MV`, page: String(page) });
    const payload = record(await requestPublicMusicSquareJson(`${API}/web-interface/search/all/v2?${options}`));
    const data = record(payload.data);
    if (payload.code !== 0 || !Array.isArray(data.result)) throw new OnlineProviderError('invalid-response', 'Bilibili search response is invalid', MUSIC_SQUARE_ID);
    return {
        videos: rows(rows(data.result).find(group => group.result_type === 'video')?.data),
        total: number(record(record(data.pageinfo).video).numResults),
    };
};

const search = async (query: string, limit: number, offset: number): Promise<OmniPage<UnifiedSong>> => {
    const page = Math.floor(offset / 20) + 1;
    const start = offset % 20;
    const first = await searchPage(query, page);
    const rest = start + limit > 20 && first.total > page * 20 ? (await searchPage(query, page + 1)).videos : [];
    const queryTerms = query.toLowerCase().split(/\s+/).filter(Boolean);
    const matchesSong = (row: Raw) => {
        if (!musicCategory(row.typeid) || row.is_pay === 1 || row.is_charge_video === 1) return [];
        const title = songTitle(row.title);
        const searchable = `${title} ${text(row.tag)} ${text(row.description)}`.toLowerCase();
        if (!queryTerms.every(term => searchable.includes(term))) return [];
        const duration = text(row.duration).split(':').reduce((seconds, value) => seconds * 60 + number(value), 0);
        return videoSong(text(row.bvid), title, duration, text(row.pic), text(row.author)) ?? [];
    };
    return { items: [...first.videos, ...rest].slice(start, start + limit).flatMap(matchesSong), hasMore: first.total > offset + limit, nextOffset: offset + limit };
};

const candidateAudio = (payload: Raw): string[] => {
    const tracks = rows(record(payload.dash).audio).sort((a, b) => number(b.id) - number(a.id));
    // 同一个音轨的备用 CDN 可以切换；不同音质的分段位置不同。
    const track = tracks.find(item => text(item.mimeType) === 'audio/mp4');
    if (!track) return [];
    const backups: unknown[] = Array.isArray(track.backupUrl) ? track.backupUrl : [];
    const urls = [track.baseUrl, ...backups].map(value => publicAudioUrl(value, host => (
        host === 'upos-hz-mirrorakam.akamaized.net' || /\.bilivideo\.(com|cn|net)$/.test(host)
    ))).filter((value): value is string => value !== null);
    return [...new Set(urls)];
};

export const bilibiliGuestSource: GuestMusicSource = {
    id: 'bilibili-mv',
    matches: id => MEDIA_ID.test(id),
    search,
    async detail(id) { return (await getVideo(id))?.song ?? null; },
    async audio(_song, id) {
        const video = await getVideo(id);
        if (!video) return null;
        const response = record(await requestPublicMusicSquareJson(`${API}/player/playurl?fnval=16&bvid=${video.bvid}&cid=${video.cid}`));
        const data = record(response.data);
        const duration = number(data.timelength);
        if (response.code !== 0 || data.is_preview === true || number(data.is_preview) > 0
            || !Number.isFinite(duration) || Math.abs(duration - video.song.durationMs) > 3000) return null;
        return proxyBilibiliStream(candidateAudio(data), VIDEO_HEADERS);
    },
    nativeId: (_song, id) => id,
};
