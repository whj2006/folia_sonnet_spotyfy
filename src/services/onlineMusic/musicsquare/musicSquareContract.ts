import { isAndroidAppShell } from '../../../platform/runtime';

// 多源搜索的标识与内置搜索音源。
export const MUSIC_SQUARE_ID = 'musicsquare';
export const STREET_VOICE = { id: 'streetvoice', label: 'StreetVoice 街聲', preview: false } as const;
export const STREET_VOICE_MEDIA_ID = /^streetvoice-(\d{1,15})$/;

export const DIRECT_MUSIC_SQUARE_SOURCES = [
    STREET_VOICE,
    { id: 'itunes', label: 'iTunes', preview: true },
    { id: 'audius', label: 'Audius', preview: false },
] as const;

const android = isAndroidAppShell();
export const AVAILABLE_MUSIC_SQUARE_SOURCES = DIRECT_MUSIC_SQUARE_SOURCES.filter(source => android || source.id !== STREET_VOICE.id);
export const DEFAULT_MUSIC_SQUARE_SOURCE_IDS = AVAILABLE_MUSIC_SQUARE_SOURCES
    .filter(source => !android || !source.preview).map(source => source.id);
