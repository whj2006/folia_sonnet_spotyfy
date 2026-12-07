import type { SongResult, UnifiedSong } from '../../../types';
import { OnlineProviderError, type OmniPage } from '../../../types/onlineMusic';
import { MUSIC_SQUARE_ID } from '../musicsquare/musicSquareContract';
import { normalizeSong, number, publicAudioUrl, record, rows, songTitle, text, verifyGuestTracks, type GuestMusicSource, type Raw } from '../musicsquare/musicSquareGuestTrack';
import { requestPublicMusicSquareJson } from '../musicsquare/musicSquareTransport';

// 独立于酷狗登录态的公开曲库和取流接口。
const KUGOU_MEDIA_ID = /^kugou-([a-f\d]{32})$/i;

const kugouResultSong = (row: Raw): UnifiedSong | null => {
    const id = `kugou-${text(row.hash).toLowerCase()}`;
    if (!KUGOU_MEDIA_ID.test(id) || row.pay_type !== 0 || row.privilege !== 0) return null;
    return normalizeSong(id, songTitle(row.songname), [text(row.singername)].filter(Boolean), text(row.album_name), number(row.duration), 'kugou');
};

const getKugouPlayback = async (id: string) => {
    const match = KUGOU_MEDIA_ID.exec(id);
    if (!match) return null;
    const response = record(await requestPublicMusicSquareJson(`https://m.kugou.com/app/i/getSongInfo.php?cmd=playInfo&hash=${match[1]}`));
    const url = publicAudioUrl(response.url, host => host.endsWith('.kugou.com'));
    const seconds = number(response.timeLength);
    if (!url || response.status !== 1 || response.privilege !== 0 || !Number.isFinite(seconds) || seconds <= 0 || number(response.fileSize) <= 0) return null;
    const artwork = publicAudioUrl(text(response.imgUrl).replace('{size}', '400'), host => host.endsWith('.kugou.com')) ?? undefined;
    return { url, seconds, title: text(response.fileName), artwork };
};

const fullKugouAudio = async (song: SongResult, id: string): Promise<string | null> => {
    const track = await getKugouPlayback(id);
    if (!track || (song.durationMs > 0 && Math.abs(song.durationMs / 1000 - track.seconds) > 2)) return null;
    return track.url;
};

const searchKugou = async (query: string, limit: number, offset: number): Promise<OmniPage<UnifiedSong>> => {
    const page = Math.floor(offset / limit) + 1;
    const options = new URLSearchParams({ format: 'json', keyword: query, page: String(page), pagesize: String(limit), showtype: '1' });
    const response = record(await requestPublicMusicSquareJson(`https://mobiles.kugou.com/api/v3/search/song?${options}`));
    const data = record(response.data);
    if (!Array.isArray(data.info)) throw new OnlineProviderError('invalid-response', 'Kugou search response is invalid', MUSIC_SQUARE_ID);
    const candidates = rows(data.info).flatMap(row => kugouResultSong(row) ?? []);
    const items = await verifyGuestTracks(candidates, async song => Boolean(await fullKugouAudio(song, String(song.id))));
    return { items, hasMore: number(data.total) > offset + limit, nextOffset: offset + limit };
};

export const kugouGuestSource: GuestMusicSource = {
    id: 'kugou',
    matches: mediaId => KUGOU_MEDIA_ID.test(mediaId),
    search: searchKugou,
    async detail(id) {
        const track = await getKugouPlayback(id);
        if (!track) return null;
        const [artist, ...title] = track.title.split(' - ');
        return normalizeSong(id, title.join(' - '), [artist].filter(Boolean), '', track.seconds, 'kugou', { artwork: track.artwork });
    },
    audio: fullKugouAudio,
    nativeId(song, id) {
        const seconds = Number.isFinite(song.durationMs) ? Math.round(Math.max(0, song.durationMs) / 1000) : 0;
        return `${id}-${seconds}`;
    },
};
