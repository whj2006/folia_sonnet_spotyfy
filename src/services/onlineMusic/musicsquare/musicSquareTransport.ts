import { CapacitorHttp } from '@capacitor/core';
import { isCapacitorAndroid } from '../../../platform/runtime';
import type { SongResult } from '../../../types';
import { normalizeMusicSquareServer, useMusicSquareSettingsStore } from '../../../stores/useMusicSquareSettingsStore';

import { MUSIC_SQUARE_ID } from './musicSquareContract';

// 音乐广场只向配置好的服务发送固定接口请求，曲目 ID 不承载网址。
export const musicSquareServer = () => useMusicSquareSettingsStore.getState().server;
export const isMusicSquareTrackId = (id: string) => /^[a-f0-9]{32}$/.test(id);

export const musicSquareRequest = async (server: string, path: string, query?: URLSearchParams): Promise<unknown> => {
    const base = normalizeMusicSquareServer(server);
    if (!base) throw new Error('MusicSquare service address is missing');
    const url = `${base}/api/v1/${path}${query ? `?${query}` : ''}`;
    if (isCapacitorAndroid()) {
        const response = await CapacitorHttp.get({ url, responseType: 'json', disableRedirects: true, connectTimeout: 8000, readTimeout: 125000 });
        if (response.status < 200 || response.status >= 300) throw new Error(`MusicSquare HTTP ${response.status}`);
        return response.data as unknown;
    }
    const response = await fetch(url, { credentials: 'omit', redirect: 'error' });
    if (!response.ok) throw new Error(`MusicSquare HTTP ${response.status}`);
    return response.json() as Promise<unknown>;
};

export const musicSquareMediaUrl = (song: SongResult, resource: 'audio' | 'download'): string | null => {
    const ref = song.sourceRef;
    const server = musicSquareServer();
    if (!server || ref?.kind !== 'online' || ref.providerId !== MUSIC_SQUARE_ID) return null;
    const savedServer = ref.providerData?.server;
    if (typeof savedServer === 'string' && savedServer !== server) return null;
    if (ref.providerData?.playable === false) return null;
    const id = ref.mediaId;
    if (!isMusicSquareTrackId(id) || (resource === 'download' && ref.providerData?.downloadable !== true)) return null;
    return `${server}/api/v1/${resource}/${id}`;
};
