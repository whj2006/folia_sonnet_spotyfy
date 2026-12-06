import { useMemo, useSyncExternalStore } from 'react';
import { useOnlineProviderAccountStore } from '../stores/useOnlineProviderAccountStore';
import type { LyricProviderSource } from '../types';
import { LYRIC_SOURCES } from '../utils/lyrics/lyricSources';
import { isLyricMatchSourceOffered } from '../utils/lyrics/lyricMatchSources';
import { omni } from '../services/onlineMusic/omni';

// 可用的歌词匹配来源随账号和音源开关立即更新。
const subscribe = (listener: () => void) => omni.subscribeProviders(listener);
const version = () => omni.getProviderRegistryVersion();

export const useLyricMatchSources = (): LyricProviderSource[] => {
    useSyncExternalStore(subscribe, version);
    useOnlineProviderAccountStore(state => LYRIC_SOURCES.filter(source => source.needsAccount && state.accounts[source.id]?.user)
        .map(source => source.id).join(','));
    const offered = LYRIC_SOURCES.filter(source => isLyricMatchSourceOffered(source.id)).map(source => source.id).join(',');
    return useMemo(() => offered ? offered.split(',') as LyricProviderSource[] : [], [offered]);
};
