import { useTranslation } from 'react-i18next';
import { useShallow } from 'zustand/react/shallow';
import { useTypographySettingsStore } from '../../../stores/useTypographySettingsStore';
import type { SubtitleContentMode } from '../../../types';
import { percent } from '../../visualizer/panelRows';
import SubtitleOverlayRowsSetting from '../../visualizer/window/SubtitleOverlayRowsSetting';
import { Reveal, Row, Select, Slider, Toggle, option, type SettingsGroupDef } from './kit';

// The Lyrics settings page and the playback shortcut use the same subtitle controls and preferences.
export const LYRIC_SUBTITLE_GROUP: SettingsGroupDef = { id: 'lyricSubtitles', titleKey: 'options.previewSubtitleSettings' };

const O = {
    hideOverlay: option(LYRIC_SUBTITLE_GROUP, 'lyricSubtitleHideOverlay', 'options.hidePlayerTranslationSubtitle', {
        noteKey: 'options.hidePlayerTranslationSubtitleDesc',
    }),
    overlayLayout: option(LYRIC_SUBTITLE_GROUP, 'lyricSubtitleOverlayRows', 'options.subtitleOverlayRows', {
        noteKey: 'options.subtitleOverlayRowsDesc',
    }),
    firstLine: option(LYRIC_SUBTITLE_GROUP, 'lyricSubtitleFirstLine', 'options.subtitleOverlayRow1'),
    secondLine: option(LYRIC_SUBTITLE_GROUP, 'lyricSubtitleSecondLine', 'options.subtitleOverlayRow2'),
    thirdLine: option(LYRIC_SUBTITLE_GROUP, 'lyricSubtitleThirdLine', 'options.subtitleOverlayRow3'),
    upcomingFallback: option(LYRIC_SUBTITLE_GROUP, 'lyricSubtitleUpcomingFallback', 'options.subtitleOverlayUpcomingFallback', {
        noteKey: 'options.subtitleOverlayUpcomingFallbackDesc',
    }),
    opacity: option(LYRIC_SUBTITLE_GROUP, 'lyricSubtitleOpacity', 'options.subtitleOverlayOpacity'),
    background: option(LYRIC_SUBTITLE_GROUP, 'lyricSubtitleBackground', 'options.subtitleOverlayBackground', {
        noteKey: 'options.subtitleOverlayBackgroundDesc',
    }),
    upcomingBlur: option(LYRIC_SUBTITLE_GROUP, 'lyricSubtitleUpcomingBlur', 'options.subtitleUpcomingLyricsBlur'),
    size: option(LYRIC_SUBTITLE_GROUP, 'lyricSubtitleScale', 'options.subtitleFontScale'),
    content: option(LYRIC_SUBTITLE_GROUP, 'lyricSubtitleContent', 'options.subtitleContentMode', {
        noteKey: 'options.subtitleContentModeDesc',
    }),
};

export const LYRIC_SUBTITLE_OPTIONS = Object.values(O);

export default function LyricSubtitleSettingsRows({ keepOverlayOptionsVisible = false }: { keepOverlayOptionsVisible?: boolean }) {
    const { t } = useTranslation();
    const subtitles = useTypographySettingsStore(useShallow(state => ({
        isOverlayHidden: state.hidePlayerTranslationSubtitle,
        layout: state.subtitleOverlayLayout,
        opacity: state.subtitleOverlayOpacity,
        hasBackground: state.subtitleOverlayBackground,
        contentMode: state.subtitleContentMode,
        fontScale: state.subtitleFontScale,
        blursUpcoming: state.subtitleUpcomingLyricsBlur,
        setOverlayHidden: state.handleToggleHidePlayerTranslationSubtitle,
        setLayout: state.handleSetSubtitleOverlayLayout,
        setOpacity: state.handleSetSubtitleOverlayOpacity,
        setBackground: state.handleToggleSubtitleOverlayBackground,
        setContentMode: state.handleSetSubtitleContentMode,
        setFontScale: state.handleSetSubtitleFontScale,
        setBlursUpcoming: state.handleToggleSubtitleUpcomingLyricsBlur,
    })));

    return (
        <>
            <Row option={O.hideOverlay}>
                <Toggle checked={subtitles.isOverlayHidden} onChange={subtitles.setOverlayHidden} />
            </Row>
            <Reveal when={keepOverlayOptionsVisible || !subtitles.isOverlayHidden}>
                <SubtitleOverlayRowsSetting
                    t={t}
                    layout={subtitles.layout}
                    onChange={subtitles.setLayout}
                    rowOptions={{ count: O.overlayLayout, lines: [O.firstLine, O.secondLine, O.thirdLine], upcomingFallback: O.upcomingFallback }}
                />
                <Row option={O.opacity}>
                    <Slider stacked value={subtitles.opacity} min={0.2} max={1} step={0.05} format={percent} onChange={subtitles.setOpacity} />
                </Row>
                <Row option={O.background}>
                    <Toggle checked={subtitles.hasBackground} onChange={subtitles.setBackground} />
                </Row>
                <Row option={O.upcomingBlur}>
                    <Toggle checked={subtitles.blursUpcoming} onChange={subtitles.setBlursUpcoming} />
                </Row>
            </Reveal>
            <Row option={O.size}>
                <Slider stacked value={subtitles.fontScale} min={0.85} max={1.4} step={0.05} format={percent} onChange={subtitles.setFontScale} />
            </Row>
            <Row option={O.content}>
                <Select<SubtitleContentMode>
                    value={subtitles.contentMode}
                    options={[
                        { label: t('options.subtitleContentTranslation'), value: 'translation' },
                        { label: t('options.subtitleContentRomanization'), value: 'romanization' },
                        { label: t('options.subtitleContentBoth'), value: 'both' },
                        { label: t('options.subtitleContentNone'), value: 'none' },
                    ]}
                    onChange={subtitles.setContentMode}
                />
            </Row>
        </>
    );
}
