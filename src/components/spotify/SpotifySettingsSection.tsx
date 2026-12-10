import React from 'react';
import { supportsSpotifyFollow } from '../../services/onlineMusic/spotify/spotifyFollowNative';
import { useSpotifyFollowSettingsStore } from '../../stores/useSpotifyFollowSettingsStore';
import { closeSettings } from '../../stores/useSettingsModalStore';
import { Group, Row } from '../modal/settings/kit';
import { O, SPOTIFY_PLAYBACK } from '../modal/settings/pages/integration/options';
import { SpotifyAndroidModePicker, SpotifyFollowActions } from './SpotifyAndroidMode';

// The Android-only section of Connection and Integration settings.
export const SpotifySettingsSection: React.FC = () => {
    const followsDevice = useSpotifyFollowSettingsStore(state => state.mode === 'follow');
    if (!supportsSpotifyFollow()) return null;

    return (
        <Group def={SPOTIFY_PLAYBACK}>
            <Row option={O.spotifyAndroidMode}><SpotifyAndroidModePicker /></Row>
            {followsDevice && <Row below={<SpotifyFollowActions onOpen={closeSettings} />} />}
        </Group>
    );
};
