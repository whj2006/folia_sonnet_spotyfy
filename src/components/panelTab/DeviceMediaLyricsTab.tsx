import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { editDeviceLyrics } from '../../services/lyrics/deviceMediaLyricsState';
import { setIsPanelOpen } from '../../stores/useAppViewStore';
import { openSettings } from '../../stores/useSettingsModalStore';
import { setStatusMessage } from '../../stores/useStatusMessageStore';
import type { OnlineLyricsState, SongResult } from '../../types';
import { resolveExplicitFileTimedLyricFormat } from '../../utils/lyrics/formatDetection';
import { LyricParserFactory } from '../../utils/lyrics/LyricParserFactory';
import { hasRenderableLyrics } from '../../utils/lyrics/validity';
import OnlineSongLyricMatch from '../modal/lyric-match/OnlineSongLyricMatch';
import OnlineLyricsTab from './OnlineLyricsTab';

// Reuses the online lyrics tab and match window for a track owned by the Android media session.
type Props = {
    song: SongResult;
    lyricTimelineOffsetMs: number;
    onLyricTimelineOffsetChange: (offsetMs: number) => void;
    isDaylight: boolean;
};

export const DeviceMediaLyricsTab: React.FC<Props> = ({ song, ...controls }) => {
    const { t } = useTranslation();
    const [matchSong, setMatchSong] = useState<SongResult | null>(null);

    const save = async (edit: (state: OnlineLyricsState) => OnlineLyricsState, message: string) => {
        try {
            await editDeviceLyrics(song, edit);
            setStatusMessage({ type: 'success', text: message });
        } catch (error) {
            console.warn('[MediaSession] 保存歌词失败', error);
            setStatusMessage({ type: 'error', text: t('status.clearFailed') });
        }
    };

    const importLyrics = async (content: string, fileName: string) => {
        try {
            const lyrics = fileName.toLowerCase().endsWith('.txt')
                ? await LyricParserFactory.parse({ type: 'embedded', textContent: content })
                : await LyricParserFactory.parse({ type: 'local', lrcContent: content, formatHint: resolveExplicitFileTimedLyricFormat(fileName) });
            if (!hasRenderableLyrics(lyrics)) {
                setStatusMessage({ type: 'error', text: t('localMusic.noLyricsAvailable') });
                return;
            }
            await save(current => ({ ...current, lyricsSource: 'imported', importedLyrics: lyrics, importedLyricsName: fileName }), t('status.lyricsSourceSwitched'));
        } catch (error) {
            console.warn('[MediaSession] 解析歌词文件失败', error);
            setStatusMessage({ type: 'error', text: t('localMusic.noLyricsAvailable') });
        }
    };

    return (
        <>
            <OnlineLyricsTab
                {...controls}
                song={song}
                onlineLyricsState={song.onlineLyricsState ?? null}
                onImportLyrics={(content, fileName) => void importLyrics(content, fileName)}
                onChangeLyricsSource={lyricsSource => void save(current => ({ ...current, lyricsSource }), t('status.lyricsSourceSwitched'))}
                onMatchOnlineLyrics={() => setMatchSong(song)}
                onClearOnlineLyricsState={() => void save(() => ({ lyricsSource: 'online' }), t('status.clearedManualLyrics'))}
                onOpenGlobalLyricOffset={() => {
                    setIsPanelOpen(false);
                    openSettings('options', 'globalLyricOffset');
                }}
            />
            {matchSong && createPortal(
                <OnlineSongLyricMatch song={matchSong} isDaylight={controls.isDaylight} onMatch={() => setMatchSong(null)} onClose={() => setMatchSong(null)} />,
                document.body,
            )}
        </>
    );
};
