// 多源搜索的标识与内置搜索音源。
export const MUSIC_SQUARE_ID = 'musicsquare';
export const STREET_VOICE = { id: 'streetvoice', label: 'StreetVoice 街聲', preview: false } as const;
export const STREET_VOICE_MEDIA_ID = /^streetvoice-(\d{1,15})$/;

export const AVAILABLE_MUSIC_SQUARE_SOURCES = [
    { id: 'migu', labelKey: 'musicSquare.sourceLabels.migu', label: '咪咕音乐' },
    { id: 'kugou', labelKey: 'musicSquare.sourceLabels.kugou', label: '酷狗音乐' },
    { id: 'bilibili-mv', labelKey: 'musicSquare.sourceLabels.bilibili', label: 'B 站 MV' },
] as const;

export const DEFAULT_MUSIC_SQUARE_SOURCE_IDS = AVAILABLE_MUSIC_SQUARE_SOURCES.map(source => source.id);
