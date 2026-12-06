import { create } from 'zustand';
import { getStoredString, setStoredString } from './storagePrimitives';

// 音乐广场的服务地址及本次选中的音源。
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

export const useMusicSquareSettingsStore = create<{
    server: string;
    sourceIds: string[] | null;
    setConnection: (server: string, sourceIds: string[]) => void;
    setSourceIds: (sourceIds: string[]) => void;
}>(set => ({
    server: normalizeMusicSquareServer(getStoredString(SERVER_KEY, typeof defaultServer === 'string' ? defaultServer : '')),
    sourceIds: null,
    setConnection: (server, sourceIds) => {
        const normalized = normalizeMusicSquareServer(server);
        set({ server: normalized, sourceIds });
        setStoredString(SERVER_KEY, normalized);
    },
    setSourceIds: sourceIds => set({ sourceIds }),
}));
