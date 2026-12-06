// 多源搜索的标识与内置搜索音源。
export const MUSIC_SQUARE_ID = 'musicsquare';

export const DIRECT_MUSIC_SQUARE_SOURCES = [
    { id: 'itunes', label: 'iTunes' },
    { id: 'audius', label: 'Audius' },
] as const;

export const DEFAULT_MUSIC_SQUARE_SOURCE_IDS = DIRECT_MUSIC_SQUARE_SOURCES.map(source => source.id);
