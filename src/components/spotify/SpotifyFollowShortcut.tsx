import React from 'react';
import { Captions } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { supportsSpotifyFollow } from '../../services/onlineMusic/spotify/spotifyFollowNative';
import { useAppViewStore } from '../../stores/useAppViewStore';
import { usePlaybackStore } from '../../stores/usePlaybackStore';
import { useSpotifyFollowSettingsStore } from '../../stores/useSpotifyFollowSettingsStore';
import { Button } from '../ui';
import { canOpenSpotifyFollowLyrics } from './spotifyFollowAvailability';

// Open the device lyric stage in one tap from either home or the poster wall.
export const SpotifyFollowShortcut: React.FC = () => {
    const { t } = useTranslation();
    const onPlayer = useAppViewStore(state => state.view === 'player');
    const onStage = usePlaybackStore(state => state.activePlaybackContext === 'stage');
    const canOpen = useSpotifyFollowSettingsStore(canOpenSpotifyFollowLyrics);
    const requestOpen = useSpotifyFollowSettingsStore(state => state.requestOpen);
    if ((onPlayer && onStage) || !canOpen || !supportsSpotifyFollow()) return null;

    return (
        <Button
            data-testid="spotify-follow-shortcut"
            onClick={requestOpen}
            className="fixed bottom-[calc(6rem+var(--folia-safe-area-bottom))] left-[calc(0.75rem+var(--folia-safe-area-left))] z-40 inline-flex min-h-11 items-center gap-2 rounded-full border border-white/15 bg-black/75 px-3.5 text-sm font-medium text-white backdrop-blur-md"
        >
            <Captions size={18} aria-hidden />
            {t('spotifyFollow.quickLyrics')}
        </Button>
    );
};

export const useDeviceLyricStageCard = () => {
    const { t } = useTranslation();
    const permitted = useSpotifyFollowSettingsStore(state => state.snapshot?.access === true);
    return { title: t('spotifyFollow.title'), detail: t(permitted ? 'spotifyFollow.waiting' : 'spotifyFollow.accessHint') };
};
