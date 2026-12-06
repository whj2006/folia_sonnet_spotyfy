import type { MusicSquareSource } from './musicSquareContract';
import { musicSquareRequest } from './musicSquareTransport';

// 音乐广场连接时，读取服务实际登记的音源。
export const getMusicSquareSources = async (server: string): Promise<MusicSquareSource[]> => {
    const value = await musicSquareRequest(server, 'sources');
    if (!Array.isArray(value)) throw new Error('Invalid MusicSquare catalogue');
    return value.flatMap((item: unknown) => {
        if (!item || typeof item !== 'object') return [];
        const { id, label, preferred } = item as Partial<MusicSquareSource>;
        return typeof id === 'string' && /^[A-Za-z][A-Za-z0-9]+MusicClient$/.test(id) && typeof label === 'string'
            ? [{ id, label, preferred: preferred === true }] : [];
    });
};
