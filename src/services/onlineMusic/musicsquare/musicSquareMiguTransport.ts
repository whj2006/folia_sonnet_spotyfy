import type { UnifiedSong } from '../../../types';
import { OnlineProviderError, type OmniPage } from '../../../types/onlineMusic';
import { MUSIC_SQUARE_ID } from './musicSquareContract';
import { normalizeSong, number, publicAudioUrl, record, rows, songTitle, text, verifyGuestTracks, type GuestMusicSource, type Raw } from './musicSquareGuestTrack';
import { requestPublicMusicSquareHeaders, requestPublicMusicSquareJson } from './musicSquareTransport';

// 只接入咪咕游客接口返回且完整文件长度吻合的曲目。
const MIGU_MEDIA_ID = /^migu-(\d{1,24})-([A-Z\d]{1,24})$/i;

const miguSong = (row: Raw): UnifiedSong | null => {
    if (row.vipType !== '' || row.chargeAuditions !== '0' || row.copyright !== '1') return null;
    const id = `migu-${text(row.contentId)}-${text(row.copyrightId)}`;
    const format = rows(row.rateFormats).find(item => item.formatType === 'PQ' && item.fileType === 'mp3');
    const bytes = number(format?.size);
    if (!MIGU_MEDIA_ID.test(id) || !Number.isSafeInteger(bytes) || bytes <= 0) return null;
    const singers = rows(row.singers).map(item => text(item.name)).filter(Boolean);
    const albums = rows(row.albums);
    const length = text(row.length);
    const seconds = /^(?:\d+:)?\d+:\d{2}$/.test(length)
        ? length.split(':').reduce((total, part) => total * 60 + Number(part), 0)
        : number(row.duration ?? row.length);
    const image = rows(row.imgItems ?? row.albumImgs).at(-1)?.img;
    const artwork = publicAudioUrl(image, host => host === 'd.musicapp.migu.cn') ?? undefined;
    return normalizeSong(id, songTitle(row.name ?? row.songName), singers.length ? singers : [text(row.singer)].filter(Boolean),
        text(row.album) || text(albums[0]?.name), seconds, 'migu', { bytes, artwork });
};

const lookupMigu = async (id: string): Promise<UnifiedSong | null> => {
    const match = MIGU_MEDIA_ID.exec(id);
    if (!match) return null;
    const response = record(await requestPublicMusicSquareJson(`https://app.c.nf.migu.cn/MIGUM2.0/v1.0/content/resourceinfo.do?resourceType=2&resourceId=${match[1]}`));
    if (response.code !== '000000') return null;
    return rows(response.resource).flatMap(row => miguSong(row) ?? []).find(song => song.id === id) ?? null;
};

const getMiguAudio = async (id: string, bytes: number): Promise<string | null> => {
    const match = MIGU_MEDIA_ID.exec(id);
    if (!match || !Number.isSafeInteger(bytes) || bytes <= 0) return null;
    const query = new URLSearchParams({ channel: 'mx', contentId: match[1], copyrightId: match[2], toneFlag: 'PQ', resourceType: '2', netType: '01', scene: '' });
    const redirect = await requestPublicMusicSquareHeaders(`https://app.pd.nf.migu.cn/MIGUM3.0/v1.0/content/sub/listenSong.do?${query}`, 'GET');
    if (redirect.status !== 302) return null;
    const url = publicAudioUrl(redirect.headers.get('location'), host => host === 'freetyst.nf.migu.cn');
    if (!url) return null;
    const head = await requestPublicMusicSquareHeaders(url, 'HEAD');
    return head.status === 200 && /^audio\/mpeg\b/i.test(head.headers.get('content-type') ?? '')
        && number(head.headers.get('content-length')) === bytes ? url : null;
};

const miguFileBytes = (song: UnifiedSong | null): number => {
    const ref = song?.sourceRef;
    return ref?.kind === 'online' ? number(ref.providerData?.bytes) : 0;
};

const searchMigu = async (query: string, limit: number, offset: number): Promise<OmniPage<UnifiedSong>> => {
    const page = Math.floor(offset / limit) + 1;
    const options = new URLSearchParams({ text: query, pageNo: String(page), pageSize: String(limit), isCopyright: '1', searchSwitch: '{"song":1}' });
    const response = record(await requestPublicMusicSquareJson(`https://c.musicapp.migu.cn/v1.0/content/search_all.do?${options}`));
    const data = record(response.songResultData);
    if (response.code !== '000000' || !Array.isArray(data.result)) throw new OnlineProviderError('invalid-response', 'Migu search response is invalid', MUSIC_SQUARE_ID);
    const candidates = rows(data.result).slice(0, limit).flatMap(row => miguSong(row) ?? []);
    const items = await verifyGuestTracks(candidates, async song => Boolean(await getMiguAudio(String(song.id), miguFileBytes(song))));
    return { items, hasMore: number(data.totalCount) > offset + limit, nextOffset: offset + limit };
};

export const miguGuestSource: GuestMusicSource = {
    id: 'migu',
    matches: mediaId => MIGU_MEDIA_ID.test(mediaId),
    search: searchMigu,
    detail: lookupMigu,
    async audio(_song, id) {
        const detail = await lookupMigu(id);
        return getMiguAudio(id, miguFileBytes(detail));
    },
    nativeId: (_song, id) => id,
};
