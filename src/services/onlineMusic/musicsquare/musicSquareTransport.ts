import { CapacitorHttp } from '@capacitor/core';
import { isCapacitorAndroid } from '../../../platform/runtime';
import type { SongResult } from '../../../types';
import { OnlineProviderError } from '../../../types/onlineMusic';
import { getLegacyMusicSquareServer, normalizeMusicSquareServer } from '../../../stores/useMusicSquareSettingsStore';

import { MUSIC_SQUARE_ID } from './musicSquareContract';

// 直连音源使用 Android 原生 HTTP，网页兼容可跨域访问的公开 API。
export const requestPublicMusicSquareJson = async (
    url: string, method: 'GET' | 'POST' = 'GET', headers?: Record<string, string>,
): Promise<unknown> => {
    if (isCapacitorAndroid()) {
        const response = await CapacitorHttp.request({ url, method, headers, responseType: 'json', connectTimeout: 8000, readTimeout: 12000 });
        if (response.status < 200 || response.status >= 300) throw new OnlineProviderError('network', 'Music source request failed', MUSIC_SQUARE_ID);
        return response.data as unknown;
    }
    const response = await fetch(url, { method, headers, credentials: 'omit', signal: AbortSignal.timeout(12000) });
    if (!response.ok) throw new OnlineProviderError('network', 'Music source request failed', MUSIC_SQUARE_ID);
    return response.json() as Promise<unknown>;
};

// 只检查公开播放接口的跳转或媒体长度，避免搜索时读取音频文件。
export const requestPublicMusicSquareHeaders = async (url: string, method: 'GET' | 'HEAD') => {
    const headers = method === 'GET' ? { Range: 'bytes=0-31' } : undefined;
    if (isCapacitorAndroid()) {
        const response = await CapacitorHttp.request({ url, method, headers, disableRedirects: true, connectTimeout: 4500, readTimeout: 4500 });
        return { status: response.status, headers: new Headers(response.headers) };
    }
    return fetch(url, { method, headers, redirect: 'manual', credentials: 'omit', signal: AbortSignal.timeout(4500) });
};

// 保留旧服务曲目的详情和播放路径。曲目 ID 不承载网址。
export const isMusicSquareTrackId = (id: string) => /^[a-f0-9]{32}$/.test(id);

export const musicSquareRequest = async (server: string, path: string): Promise<unknown> => {
    const base = normalizeMusicSquareServer(server);
    if (!base) throw new Error('MusicSquare service address is missing');
    const url = `${base}/api/v1/${path}`;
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
    if (ref?.kind !== 'online' || ref.providerId !== MUSIC_SQUARE_ID || !isMusicSquareTrackId(ref.mediaId)) return null;
    const server = getLegacyMusicSquareServer();
    if (!server) return null;
    const savedServer = ref.providerData?.server;
    if (typeof savedServer === 'string' && savedServer !== server) return null;
    if (ref.providerData?.playable === false) return null;
    const id = ref.mediaId;
    if (resource === 'download' && ref.providerData?.downloadable !== true) return null;
    return `${server}/api/v1/${resource}/${id}`;
};
