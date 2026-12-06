import { create } from 'zustand';
import { DEFAULT_MUSIC_SQUARE_SOURCE_IDS } from '../services/onlineMusic/musicsquare/musicSquareContract';
import { getStoredString } from './storagePrimitives';

// 搜索筛选使用内置音源。旧地址仅用于读取以前保存的曲目。
const SERVER_KEY = 'folia_music_square_server';
const defaultServer: unknown = import.meta.env.VITE_MUSIC_SQUARE_SERVER_URL;

export const normalizeMusicSquareServer = (input: string): string => {
    try {
        const url = new URL(input.trim());
        if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) return '';
        return url.href.replace(/\/+$/, '');
    } catch {
        return '';
    }
};

export const getLegacyMusicSquareServer = (): string => (
    normalizeMusicSquareServer(getStoredString(SERVER_KEY, typeof defaultServer === 'string' ? defaultServer : ''))
);

export const useMusicSquareSettingsStore = create<{
    sourceIds: readonly string[];
    setSourceIds: (sourceIds: readonly string[]) => void;
}>(set => ({
    sourceIds: DEFAULT_MUSIC_SQUARE_SOURCE_IDS,
    setSourceIds: sourceIds => set({ sourceIds }),
}));
