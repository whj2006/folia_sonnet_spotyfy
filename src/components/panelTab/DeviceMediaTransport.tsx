import React from 'react';
import { Pause, Play, SkipBack, SkipForward } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { DeviceMediaActions } from '../../types/onlineMusic';
import { PanelButton } from './shell/PanelButton';

// The external player's own capabilities decide which controls are available.
export const DeviceMediaTransport: React.FC<{
    actions: DeviceMediaActions;
    playing: boolean;
    onPrevious: () => void;
    onToggle: () => void;
    onNext: () => void;
}> = ({ actions, playing, onPrevious, onToggle, onNext }) => {
    const { t } = useTranslation();
    return (
        <div className="mb-2 flex flex-wrap gap-2" data-testid="device-media-transport">
            <PanelButton grow icon={SkipBack} disabled={!actions.previous} onClick={onPrevious}>{t('ui.previousTrack')}</PanelButton>
            <PanelButton grow icon={playing ? Pause : Play} disabled={!actions.toggle} onClick={onToggle}>{t(playing ? 'ui.pause' : 'ui.play')}</PanelButton>
            <PanelButton grow icon={SkipForward} disabled={!actions.next} onClick={onNext}>{t('ui.nextTrack')}</PanelButton>
        </div>
    );
};
