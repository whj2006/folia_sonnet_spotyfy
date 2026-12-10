import React from 'react';
import { SpotifySettingsSection } from '../../src/components/spotify/SpotifySettingsSection';
import { settingsTokens } from '../../src/components/modal/settings/kit/kitTheme';
import { kitMotionTokens } from '../../src/components/modal/settings/kit/motion';
import { DEFAULT_THEME } from '../../src/services/baseThemes';
import { useSpotifyFollow } from '../../src/hooks/spotify/useSpotifyFollow';
import { useSpotifyFollowSettingsStore } from '../../src/stores/useSpotifyFollowSettingsStore';
import type { ProbeDefinition } from './definition';

// Renders the published integration section with the actual follower and a mock bridge in tests.
function AndroidIntegrationProbe() {
    const following = useSpotifyFollowSettingsStore(state => state.mode === 'follow');
    const { lyrics, playing, durationSec } = useSpotifyFollow(following);
    return (
        <div className="st-window mx-auto max-w-xl rounded-2xl bg-[var(--st-win)] p-4 text-[color:var(--st-t1)]"
            style={{ ...settingsTokens(false, DEFAULT_THEME), ...kitMotionTokens(false) }}>
            <SpotifySettingsSection />
            <output data-testid="follow-track-state" data-playing={playing} data-duration={durationSec}>{lyrics?.lines[0]?.fullText}</output>
        </div>
    );
}

const probe: ProbeDefinition = {
    id: 'spotifyFollowSettings',
    title: 'Android media following',
    description: 'Spotify Connect and phone media-session settings',
    Component: AndroidIntegrationProbe,
};

export default probe;
