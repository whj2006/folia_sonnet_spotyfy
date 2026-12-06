import { useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { omni } from '../../../../services/onlineMusic/omni';
import type { OnlineSourceMode } from '../../../../stores/useOnlineSourceSettingsStore';
import { Group, Row, Select, option, type SettingsGroupDef } from '../kit';

// 每个已登记的音源用同一个开关，设置页保留停用的行以便重新启用。
const SOURCES: SettingsGroupDef = { id: 'sourceModes', titleKey: 'options.settingsPageSources' };
const USAGE = option(SOURCES, 'sourceModeHelp', 'sourceSettings.usage', { noteKey: 'sourceSettings.help' });
export const OPTIONS = [USAGE];

const subscribe = (listener: () => void) => omni.subscribeProviders(listener);
const version = () => omni.getProviderRegistryVersion();

export default function SourcesPage() {
    const { t } = useTranslation();
    useSyncExternalStore(subscribe, version);
    const modes: { value: OnlineSourceMode; label: string }[] = [
        { value: 'enabled', label: t('sourceSettings.enabled') },
        { value: 'matching', label: t('sourceSettings.matching') },
        { value: 'disabled', label: t('sourceSettings.disabled') },
    ];

    return (
        <Group def={SOURCES}>
            <Row option={USAGE} />
            {omni.getSourceSettings().map(({ id, name, nameKey, mode, capabilities, matchingAvailable }) => {
                const features = [
                    capabilities.search && t('sourceSettings.search'),
                    (capabilities.playback || capabilities.externalPlayback) && t('sourceSettings.playback'),
                    (capabilities.lyrics || matchingAvailable) && t('sourceSettings.lyrics'),
                    capabilities.auth && t('sourceSettings.login'),
                    capabilities.userLibrary && t('sourceSettings.library'),
                ].filter(Boolean);
                return (
                    <Row key={id} label={nameKey ? t(nameKey, { defaultValue: name }) : name} hint={features.join(' · ')}>
                        <Select value={mode} options={modes.filter(item => item.value !== 'matching' || matchingAvailable)}
                            onChange={value => { omni.setSourceMode(id, value); }} />
                    </Row>
                );
            })}
        </Group>
    );
}
