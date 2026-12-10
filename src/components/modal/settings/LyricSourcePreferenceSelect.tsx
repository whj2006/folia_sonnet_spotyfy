import React from 'react';
import { useLyricMatchSources } from '../../../hooks/useLyricMatchSources';
import { useLyricSettingsStore } from '../../../stores/useLyricSettingsStore';
import { getLyricSourcePreferenceLabel } from '../../../utils/lyrics/lyricSourceLabels';
import { DEFAULT_PREFERRED_LYRIC_SOURCE, LYRIC_SOURCE_FOLLOW_PLAYBACK, type LyricSourcePreference } from '../../../utils/lyrics/sourcePriority';
import { Select } from './kit';

// Both settings pages expose the same source preference and currently usable choices.
export const LyricSourcePreferenceSelect: React.FC = () => {
    const preference = useLyricSettingsStore(state => state.preferredAlternativeLyricSource);
    const setPreference = useLyricSettingsStore(state => state.handleSetPreferredAlternativeLyricSource);
    const sources = useLyricMatchSources();
    const choices: LyricSourcePreference[] = [LYRIC_SOURCE_FOLLOW_PLAYBACK, ...sources];

    return <Select
        value={choices.includes(preference) ? preference : DEFAULT_PREFERRED_LYRIC_SOURCE}
        options={choices.map(source => ({ value: source, label: getLyricSourcePreferenceLabel(source) }))}
        onChange={setPreference}
    />;
};
