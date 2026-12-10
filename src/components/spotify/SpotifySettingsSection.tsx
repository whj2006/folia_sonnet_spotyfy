import React from 'react';
import { supportsSpotifyFollow } from '../../services/onlineMusic/spotify/spotifyFollowNative';
import { useSpotifyFollowSettingsStore } from '../../stores/useSpotifyFollowSettingsStore';
import { useLyricSettingsStore } from '../../stores/useLyricSettingsStore';
import { closeSettings } from '../../stores/useSettingsModalStore';
import { Group, Row, Toggle } from '../modal/settings/kit';
import { LyricSourcePreferenceSelect } from '../modal/settings/LyricSourcePreferenceSelect';
import { SPOTIFY_OPTIONS as O, SPOTIFY_PLAYBACK } from './spotifySettingsOptions';
import { SpotifyAndroidModePicker, SpotifyFollowActions } from './SpotifyAndroidMode';

// The Android-only section of Connection and Integration settings.
export const SpotifySettingsSection: React.FC = () => {
    const followsDevice = useSpotifyFollowSettingsStore(state => state.mode === 'follow');
    const autoLyrics = useLyricSettingsStore(state => state.autoUseBestLyric);
    const setAutoLyrics = useLyricSettingsStore(state => state.handleToggleAutoUseBestLyric);
    if (!supportsSpotifyFollow()) return null;

    return (
        <Group def={SPOTIFY_PLAYBACK}>
            <Row option={O.spotifyAndroidMode}><SpotifyAndroidModePicker /></Row>
            <Row option={O.spotifyFollowAutoLyrics}>
                <Toggle checked={autoLyrics} onChange={setAutoLyrics} />
            </Row>
            <Row option={O.spotifyFollowLyricSource} disabled={!autoLyrics}>
                <LyricSourcePreferenceSelect />
            </Row>
            {followsDevice && <Row below={<SpotifyFollowActions onOpen={closeSettings} />} />}
        </Group>
    );
};
