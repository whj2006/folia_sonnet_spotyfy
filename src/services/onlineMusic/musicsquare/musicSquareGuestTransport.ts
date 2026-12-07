import type { SongResult } from '../../../types';
import { bilibiliGuestSource } from '../../bilibili/bilibiliGuestTransport';
import { kugouGuestSource } from '../kugou/kugouGuestTransport';
import type { GuestMusicSource, GuestSource } from './musicSquareGuestTrack';
import { miguGuestSource } from './musicSquareMiguTransport';

// 多源搜索只注册可公开播放整首音频的访客适配器。
const sources = { migu: miguGuestSource, kugou: kugouGuestSource, 'bilibili-mv': bilibiliGuestSource } satisfies Record<GuestSource, GuestMusicSource>;
const adapters = Object.values(sources);
const byMediaId = (id: string) => adapters.find(source => source.matches(id));

export const isGuestSongId = (id: string): boolean => Boolean(byMediaId(id));
export const guestSongDetail = (id: string) => byMediaId(id)?.detail(id) ?? Promise.resolve(null);
export const guestSongAudio = (song: SongResult, id: string) => byMediaId(id)?.audio(song, id) ?? Promise.resolve(null);
export const guestNativeSongId = (song: SongResult, id: string) => byMediaId(id)?.nativeId(song, id) ?? null;
export const searchGuestSongs = (id: GuestSource, query: string, limit: number, offset: number) => (
    sources[id].search(query, limit, offset)
);
