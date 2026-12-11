import React from 'react';
import { ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { Theme } from '../../../types';
import LyricSubtitleSettingsRows from '../../modal/settings/LyricSubtitleSettingsRows';
import { GROUP_CARD_CLASS } from '../../modal/settings/kit/Group';
import { settingsTokens } from '../../modal/settings/kit/kitTheme';
import { kitMotionTokens, useKitReducedMotion } from '../../modal/settings/kit/motion';

// src/components/command-palette/surfaces/SubtitleSettingsSurfaceView.tsx
// The subtitle command's panel: the bottom subtitle on or off, how many rows it has and what each row
// shows, its opacity, backdrop, size and whether upcoming lines are blurred, and the 副字幕 the
// self-laid-out lyric styles (and the harmony line) show. A link under the card opens the lyric style
// window's subtitle tab for everything else.
//
// The rows and the 副字幕 choice are the lyric style window's own controls, in its order, so the palette
// and that window edit the same settings the same way. Values come straight from the typography store.

type SubtitleSettingsSurfaceViewProps = {
    isDaylight: boolean;
    theme: Theme;
    onOpenMoreSettings: () => void;
};

export default function SubtitleSettingsSurfaceView({ isDaylight, theme, onOpenMoreSettings }: SubtitleSettingsSurfaceViewProps) {
    const { t } = useTranslation();
    const reducedMotion = useKitReducedMotion();
    return (
        <div
            // A settings window of its own inside the palette: the kit's colours, motion and focus ring
            // all hang off `st-window` and these variables, which the palette does not set.
            className="st-window flex h-full justify-center overflow-y-auto px-4 py-6 text-[color:var(--st-t1)]"
            style={{ ...settingsTokens(isDaylight, theme), ...kitMotionTokens(reducedMotion) }}
            data-testid="subtitle-settings-surface"
        >
            <div className="w-full max-w-lg self-start">
                <div className={GROUP_CARD_CLASS}>
                    <LyricSubtitleSettingsRows />
                </div>
                <div className="mt-2 flex justify-end">
                    <button
                        type="button"
                        onClick={onOpenMoreSettings}
                        className="st-t-fast inline-flex items-center gap-0.5 rounded-md px-1.5 py-1 text-xs text-[color:var(--st-t3)] transition-colors hover:text-[color:var(--st-t1)]"
                    >
                        {t('commandPalette.subtitleSettingsMore')}
                        <ChevronRight size={14} />
                    </button>
                </div>
            </div>
        </div>
    );
}
