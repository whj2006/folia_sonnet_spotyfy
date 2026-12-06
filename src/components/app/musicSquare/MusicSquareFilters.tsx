import { useTranslation } from 'react-i18next';
import {
    AVAILABLE_MUSIC_SQUARE_SOURCES,
    MUSIC_SQUARE_ID,
} from '../../../services/onlineMusic/musicsquare/musicSquareContract';
import { useMusicSquareSettingsStore } from '../../../stores/useMusicSquareSettingsStore';
import { useSearchNavigationStore } from '../../../stores/useSearchNavigationStore';
import { Button, Checkbox } from '../../ui';

// 多源搜索的音源筛选复用 Folia 的搜索词和结果。
export const MusicSquareFilters = () => {
    const { t } = useTranslation();
    const selected = useMusicSquareSettingsStore(state => state.sourceIds);

    const setSelected = (ids: readonly string[]) => {
        if (ids.length === selected.length && ids.every(id => selected.includes(id))) return;
        useMusicSquareSettingsStore.getState().setSourceIds(ids);
        useSearchNavigationStore.getState().invalidateSearchSource(MUSIC_SQUARE_ID);
    };

    return (
        <details className="min-w-0 text-sm" open>
            <summary className="cursor-pointer py-1">{t('musicSquare.sources', { selected: selected.length, total: AVAILABLE_MUSIC_SQUARE_SOURCES.length })}</summary>
            <div className="flex gap-2 py-1">
                <Button variant="quiet" onClick={() => setSelected(AVAILABLE_MUSIC_SQUARE_SOURCES.map(source => source.id))}>{t('search.sourceAll')}</Button>
                <Button variant="quiet" onClick={() => setSelected([])}>{t('musicSquare.clear')}</Button>
            </div>
            <div className="grid max-h-36 grid-cols-2 gap-2 overflow-auto overscroll-contain py-1 sm:grid-cols-3">
                {AVAILABLE_MUSIC_SQUARE_SOURCES.map(source => (
                    <label key={source.id} className="flex min-w-0 items-center gap-2 py-1">
                        <Checkbox checked={selected.includes(source.id)} onChange={event => setSelected(event.target.checked ? [...selected, source.id] : selected.filter(id => id !== source.id))} />
                        <span className="min-w-0 break-words">{source.preview ? `${source.label} · ${t('musicSquare.preview')}` : source.label}</span>
                    </label>
                ))}
            </div>
        </details>
    );
};
