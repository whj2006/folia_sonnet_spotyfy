import { create } from 'zustand';
import { getStoredString, setStoredString } from './storagePrimitives';

// 音源开关独立于登录状态。没有保存过的音源默认启用。
const STORAGE_KEY = 'folia_online_source_modes';

export type OnlineSourceMode = 'enabled' | 'matching' | 'disabled';
type SourceModes = Record<string, Exclude<OnlineSourceMode, 'enabled'>>;

const readModes = (): SourceModes => {
    try {
        const saved: unknown = JSON.parse(getStoredString(STORAGE_KEY, '{}'));
        if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return {};
        return Object.fromEntries(Object.entries(saved)
            .filter((entry): entry is [string, SourceModes[string]] => entry[1] === 'matching' || entry[1] === 'disabled'));
    } catch {
        return {};
    }
};

export const useOnlineSourceSettingsStore = create<{
    modes: SourceModes;
    setMode: (id: string, mode: OnlineSourceMode) => void;
}>(set => ({
    modes: readModes(),
    setMode: (id, mode) => set(state => {
        if ((Object.hasOwn(state.modes, id) ? state.modes[id] : 'enabled') === mode) return state;
        const modes = mode === 'enabled' ? { ...state.modes } : { ...state.modes, [id]: mode };
        if (mode === 'enabled') delete modes[id];
        setStoredString(STORAGE_KEY, JSON.stringify(modes));
        return { modes };
    }),
}));

export const getOnlineSourceMode = (id: string): OnlineSourceMode => {
    const { modes } = useOnlineSourceSettingsStore.getState();
    return Object.hasOwn(modes, id) ? modes[id] : 'enabled';
};
