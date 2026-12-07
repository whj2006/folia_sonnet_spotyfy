import { afterEach, describe, expect, it, vi } from 'vitest';
import { getDirectMusicSquareAudio, getDirectMusicSquareSong, searchDirectMusicSquare } from '@/services/onlineMusic/musicsquare/musicSquareDirect';
import { musicSquareProvider } from '@/services/onlineMusic/musicsquare/musicSquareProvider';
import { omni } from '@/services/onlineMusic/omni';
import { getLegacyMusicSquareServer, useMusicSquareSettingsStore } from '@/stores/useMusicSquareSettingsStore';
import { buildQueueMirrorEntry } from '@/utils/queueMirrorEntry';
import { proxyBilibiliStream } from '@/services/bilibili/transport';
import type * as BilibiliTransport from '@/services/bilibili/transport';

vi.mock('@/services/bilibili/transport', async importOriginal => ({
    ...await importOriginal<typeof BilibiliTransport>(),
    proxyBilibiliStream: vi.fn(),
}));

const initialSelection = useMusicSquareSettingsStore.getState().sourceIds;
const migu = {
    contentId: '600913000002601091', copyrightId: '63372200381', name: '起风了',
    singers: [{ name: '买辣椒也用券' }], length: '00:05:26', copyright: '1', vipType: '', chargeAuditions: '0',
    rateFormats: [{ formatType: 'PQ', fileType: 'mp3', size: '5215087' }],
};
const miguUrl = 'https://freetyst.nf.migu.cn/full-song.mp3';
const kugouUrl = 'https://sharefs.kugou.com/full-live-song.mp3';
const hash = '67599afacaf826ddede6709b2436d749';
const kugou = { hash, singername: '苏打绿', songname: '我好想你 (Live)', duration: '325', pay_type: 0, privilege: 0 };

afterEach(() => {
    useMusicSquareSettingsStore.getState().setSourceIds(initialSelection);
    vi.unstubAllGlobals();
});

describe('multi-source search', () => {
    it('selects all full-song sources by default and ignores retired sources and legacy addresses', async () => {
        expect(initialSelection).toEqual(['migu', 'kugou', 'bilibili-mv']);
        vi.stubGlobal('window', { localStorage: { getItem: () => 'http://old-server.example:8791' } });
        expect(getLegacyMusicSquareServer()).toBe('http://old-server.example:8791');
        const fetch = vi.fn(async (url: string) => {
            if (url.startsWith('https://c.musicapp.migu.cn/')) return Response.json({ code: '000000', songResultData: { result: [] } });
            if (url.startsWith('https://mobiles.kugou.com/')) return Response.json({ data: { info: [] } });
            if (url.startsWith('https://api.bilibili.com/')) return Response.json({ code: 0, data: { result: [] } });
            throw new Error('Unexpected non-catalogue request');
        });
        vi.stubGlobal('fetch', fetch);

        await musicSquareProvider.search!.searchSongs('first search', 20, 0);
        expect(fetch.mock.calls.map(([url]) => new URL(url).hostname)).toEqual(['c.musicapp.migu.cn', 'mobiles.kugou.com', 'api.bilibili.com']);
        fetch.mockClear();
        await searchDirectMusicSquare('filtered search', 20, 0, ['kugou', 'itunes', 'audius', 'streetvoice']);
        expect(fetch.mock.calls.map(([url]) => new URL(url).hostname)).toEqual(['mobiles.kugou.com']);
    });

    it('keeps only complete public Migu audio and preserves the track ID for native playback', async () => {
        const fetch = vi.fn(async (url: string, init?: RequestInit) => {
            if (url.includes('search_all.do')) return Response.json({ code: '000000', songResultData: { result: [
                migu, { ...migu, contentId: '789', chargeAuditions: '1' }, { ...migu, contentId: '890', name: '起风了 (翻唱)' },
            ] } });
            if (url.includes('resourceinfo.do')) return Response.json({ code: '000000', resource: [migu] });
            if (url.includes('listenSong.do')) return new Response(null, { status: 302, headers: { Location: miguUrl } });
            if (url === miguUrl && init?.method === 'HEAD') return new Response(null, { headers: { 'Content-Type': 'audio/mpeg', 'Content-Length': '5215087' } });
            throw new Error('Unexpected request');
        });
        vi.stubGlobal('fetch', fetch);
        const page = await searchDirectMusicSquare('起风了', 30, 0, ['migu']);
        const id = 'migu-600913000002601091-63372200381';
        expect(page).toMatchObject({ nextOffset: 20, items: [{ id, name: '起风了', durationMs: 326_000, artists: [{ name: '买辣椒也用券' }] }] });
        const song = page.items[0];
        expect(buildQueueMirrorEntry(song)).toMatchObject({ providerId: 'musicsquare', serverSongId: id });
        expect(omni.needsWebResolvedAudio(song)).toBe(false);
        expect(await musicSquareProvider.playback!.getAudioSource(song, 'standard')).toMatchObject({ url: miguUrl, preview: false });
        expect(fetch.mock.calls.filter(([url]) => url.includes('listenSong.do'))).toHaveLength(2);
    });

    it('excludes Migu responses with a shorter file or an untrusted redirect', async () => {
        vi.stubGlobal('fetch', vi.fn(async (url: string) => {
            if (url.includes('search_all.do')) return Response.json({ code: '000000', songResultData: { result: [migu, { ...migu, contentId: '789' }] } });
            if (url.includes('listenSong.do')) return new Response(null, { status: 302, headers: { Location: url.includes('789') ? 'https://other.example/song.mp3' : miguUrl } });
            return new Response(null, { headers: { 'Content-Type': 'audio/mpeg', 'Content-Length': '300000' } });
        }));
        expect((await searchDirectMusicSquare('起风了', 20, 0, ['migu'])).items).toEqual([]);
    });

    it('can continue past a page whose original recordings are unavailable to guests', async () => {
        vi.stubGlobal('fetch', vi.fn(async (url: string) => {
            const page = new URL(url).searchParams.get('page');
            if (page) return Response.json({ data: { total: 40, info: [page === '1' ? { ...kugou, privilege: 10 } : kugou] } });
            return Response.json({ url: kugouUrl, status: 1, privilege: 0, timeLength: 325, fileSize: 5208833 });
        }));
        const first = await searchDirectMusicSquare('我好想你 苏打绿', 30, 0, ['kugou']);
        expect(first).toMatchObject({ items: [], hasMore: true, nextOffset: 20 });
        const next = await searchDirectMusicSquare('我好想你 苏打绿', 30, first.nextOffset, ['kugou']);
        expect(next.items).toMatchObject([{ id: `kugou-${hash}` }]);
    });

    it('keeps the original artist’s live version and refuses a shorter Kugou stream', async () => {
        let seconds = 325;
        vi.stubGlobal('fetch', vi.fn(async (url: string) => url.includes('/search/song')
            ? Response.json({ data: { info: [kugou, { ...kugou, songname: '我好想你 (片段)' }, { ...kugou, pay_type: 3 }] } })
            : Response.json({ url: kugouUrl, status: 1, privilege: 0, timeLength: seconds, fileSize: 5208833 })));
        const page = await searchDirectMusicSquare('我好想你 苏打绿', 20, 0, ['kugou']);
        expect(page.items).toMatchObject([{ id: `kugou-${hash}`, name: '我好想你 (Live)', artists: [{ name: '苏打绿' }] }]);
        const song = page.items[0];
        expect(buildQueueMirrorEntry(song)).toMatchObject({ serverSongId: `kugou-${hash}-325` });
        expect(await musicSquareProvider.playback!.getAudioSource(song, 'standard')).toMatchObject({ url: kugouUrl, preview: false });
        seconds = 30;
        expect(await musicSquareProvider.playback!.getAudioSource(song, 'standard')).toBeNull();
        expect((await searchDirectMusicSquare('我好想你 苏打绿', 20, 0, ['kugou'])).items).toEqual([]);
    });

    it('uses the full music video audio track and gives its identity to the background queue', async () => {
        const bvid = 'BV1Ph41147d7';
        const video = { bvid, typeid: '193', title: '晴天-周杰伦 官方版MV', duration: '5:17', author: '回忆音乐台', is_pay: 0, is_charge_video: 0 };
        const audio = 'https://upos-hz-mirrorakam.akamaized.net/song.m4s';
        const proxied = 'http://127.0.0.1:8137/stream/abc';
        let duration = 316371;
        const parts = [{ cid: 42, duration: 317, part: video.title }];
        vi.mocked(proxyBilibiliStream).mockResolvedValue(proxied);
        const fetch = vi.fn(async (url: string) => {
            if (url.includes('/search/')) return Response.json({ code: 0, data: { result: [{ result_type: 'video', data: [video, { ...video, title: '晴天 周杰伦 翻唱' }] }] } });
            if (url.includes('/player/pagelist')) return Response.json({ code: 0, data: parts });
            return Response.json({ code: 0, data: { timelength: duration, dash: { audio: [{ mimeType: 'audio/mp4', id: 30280, baseUrl: audio }] } } });
        });
        vi.stubGlobal('fetch', fetch);
        const page = await searchDirectMusicSquare('晴天 周杰伦', 20, 0, ['bilibili-mv']);
        expect(fetch).toHaveBeenCalledWith(expect.stringContaining('/search/all/v2'), expect.objectContaining({
            headers: expect.objectContaining({ Referer: 'https://search.bilibili.com/', Origin: 'https://search.bilibili.com' }),
            credentials: 'omit',
        }));
        expect(fetch).toHaveBeenCalledWith(expect.stringContaining('/player/playurl'), expect.objectContaining({
            headers: expect.objectContaining({ Referer: `https://www.bilibili.com/video/${bvid}/` }),
        }));
        expect(page.items).toMatchObject([{ id: `bili-mv-${bvid}`, durationMs: 317_000, name: video.title }]);
        const song = page.items[0];
        expect(buildQueueMirrorEntry(song)).toMatchObject({ serverSongId: `bili-mv-${bvid}` });
        expect(await musicSquareProvider.playback!.getAudioSource(song, 'standard')).toMatchObject({ url: proxied, preview: false });
        expect(proxyBilibiliStream).toHaveBeenLastCalledWith([audio], expect.objectContaining({ Range: 'bytes=0-1073741823' }));
        duration = 30000;
        expect(await musicSquareProvider.playback!.getAudioSource(song, 'standard')).toBeNull();
        expect((await searchDirectMusicSquare('晴天 周杰伦', 20, 0, ['bilibili-mv'])).items).toEqual([]);
        duration = 316371;
        parts.push({ cid: 43, duration: 317, part: '另一个视频' });
        expect((await searchDirectMusicSquare('晴天 周杰伦', 20, 0, ['bilibili-mv'])).items).toEqual([]);
    });

    it('keeps the playback path for previously saved StreetVoice tracks', async () => {
        const hls = 'https://akhls.streetvoice.com/music/demo.mp3.m3u8';
        vi.stubGlobal('fetch', vi.fn(async (url: string) => url.endsWith('/hls/file/')
            ? Response.json({ file: hls })
            : Response.json({ id: 194512, name: '夜空中最亮的星', length: 252, public: true, enable: true, user: { username: 'escape_plan' } })));
        const song = await getDirectMusicSquareSong('streetvoice-194512');
        expect(song).not.toBeNull();
        expect(await musicSquareProvider.playback!.getAudioSource(song!, 'standard')).toMatchObject({ url: hls, preview: false });
    });

    it('resolves a saved legacy track only through the original configured server', async () => {
        const originalServer = 'http://old-server.example:8791';
        const address = vi.fn(() => originalServer);
        vi.stubGlobal('window', { localStorage: { getItem: address } });
        const id = 'a'.repeat(32);
        vi.stubGlobal('fetch', vi.fn(async () => Response.json({ id, title: 'Saved track', source: 'Old source', downloadable: true })));
        const track = await musicSquareProvider.playback!.getSongDetail(id);
        expect(track).not.toBeNull();
        expect(musicSquareProvider.playback!.getNativeQueueAudioUrl?.(track!)).toBe(`${originalServer}/api/v1/audio/${id}`);
        expect(musicSquareProvider.playback!.getDownloadUrl?.(track!)).toBe(`${originalServer}/api/v1/download/${id}`);
        address.mockReturnValue('http://other-server.example:8791');
        expect(musicSquareProvider.playback!.getNativeQueueAudioUrl?.(track!)).toBeNull();
    });

    it.each([200, 429])('restores a saved Taiwanese iTunes preview when US lookup returns %s', async (usStatus) => {
        const previewUrl = 'https://audio-ssl.itunes.apple.com/regional.m4a';
        const row = { trackId: 123, trackName: '晴天', artistName: '周杰倫', previewUrl };
        const fetch = vi.fn(async (url: string) => new URL(url).searchParams.get('country') === 'TW'
            ? Response.json({ results: [row] })
            : Response.json({ results: [] }, { status: usStatus }));
        vi.stubGlobal('fetch', fetch);
        const restored = await getDirectMusicSquareSong('itunes-123');
        expect(restored).not.toBeNull();
        expect(getDirectMusicSquareAudio(restored!)).toBe(previewUrl);
        expect(fetch.mock.calls.map(([url]) => new URL(url).searchParams.get('country'))).toEqual(['US', 'TW']);
    });
});
