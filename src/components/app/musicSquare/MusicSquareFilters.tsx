import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DIRECT_MUSIC_SQUARE_SOURCES } from '../../../services/onlineMusic/musicsquare/musicSquareDirect';
import { getMusicSquareSources } from '../../../services/onlineMusic/musicsquare/musicSquareConnection';
import { MUSIC_SQUARE_ID, type MusicSquareSource } from '../../../services/onlineMusic/musicsquare/musicSquareContract';
import { normalizeMusicSquareServer, useMusicSquareSettingsStore } from '../../../stores/useMusicSquareSettingsStore';
import { useSearchNavigationStore } from '../../../stores/useSearchNavigationStore';
import { Button, Checkbox, TextField } from '../../ui';

// 音乐广场页签内选音源，搜索词和结果复用 Folia 的搜索页。
const DIRECT_DEFAULTS = DIRECT_MUSIC_SQUARE_SOURCES.filter(source => source.preferred).map(source => source.id);
const NO_SOURCES: string[] = [];

export const MusicSquareFilters = () => {
    const { t } = useTranslation();
    const server = useMusicSquareSettingsStore(state => state.server);
    const selected = useMusicSquareSettingsStore(state => state.sourceIds ?? (state.server ? NO_SOURCES : DIRECT_DEFAULTS));
    const [sources, setSources] = useState<readonly MusicSquareSource[]>(DIRECT_MUSIC_SQUARE_SOURCES);
    const [editing, setEditing] = useState(false);
    const [draft, setDraft] = useState(server);
    const [loading, setLoading] = useState(Boolean(server));
    const [error, setError] = useState(false);
    const request = useRef(0);

    const connect = async (value: string) => {
        const requestId = ++request.current;
        const next = normalizeMusicSquareServer(value);
        if (!next) {
            setError(true);
            return;
        }
        setError(false);
        setLoading(true);
        try {
            const catalogue = await getMusicSquareSources(next);
            if (requestId !== request.current) return;
            if (!catalogue.length) throw new Error('Empty MusicSquare catalogue');
            const state = useMusicSquareSettingsStore.getState();
            const last = next === state.server ? state.sourceIds?.filter(id => catalogue.some(source => source.id === id)) : undefined;
            const preferred = catalogue.filter(source => source.preferred).map(source => source.id);
            const selection = last ?? (preferred.length ? preferred : [catalogue[0].id]);
            if (next !== state.server || selection.join() !== state.sourceIds?.join()) {
                useSearchNavigationStore.getState().invalidateSearchSource(MUSIC_SQUARE_ID);
            }
            state.setConnection(next, selection);
            setSources(catalogue);
            setEditing(false);
        } catch {
            if (requestId === request.current) {
                setError(true);
                setEditing(true);
            }
        } finally {
            if (requestId === request.current) setLoading(false);
        }
    };

    useEffect(() => {
        if (server) void connect(server);
        return () => { request.current += 1; };
        // 只在打开音源页签时恢复连接，编辑地址由表单确认。
        // eslint-disable-next-line react-hooks/exhaustive-deps -- 编辑地址由表单确认，打开音源页签时恢复一次。
    }, []);

    const setSelected = (ids: string[]) => {
        if (ids.join() === selected.join()) return;
        useMusicSquareSettingsStore.getState().setSourceIds(ids);
        useSearchNavigationStore.getState().invalidateSearchSource(MUSIC_SQUARE_ID);
    };
    const useDirectSources = () => {
        request.current += 1;
        useMusicSquareSettingsStore.getState().setConnection('', DIRECT_DEFAULTS);
        useSearchNavigationStore.getState().invalidateSearchSource(MUSIC_SQUARE_ID);
        setSources(DIRECT_MUSIC_SQUARE_SOURCES);
        setLoading(false);
        setEditing(false);
        setError(false);
    };

    if (editing) {
        return (
            <form className="space-y-2" onSubmit={event => { event.preventDefault(); void connect(draft); }}>
                <label className="block text-sm" htmlFor="music-square-server">{t('musicSquare.server')}</label>
                <div className="flex min-w-0 flex-wrap gap-2">
                    <TextField id="music-square-server" type="url" inputMode="url" placeholder="https://music.example.com"
                        value={draft} onChange={event => setDraft(event.target.value)} className="h-9 min-w-[140px] flex-1 rounded-md border border-current/20 bg-transparent px-2 text-sm" />
                    <Button type="submit" variant="quiet" disabled={loading}>{t('musicSquare.connect')}</Button>
                    <Button type="button" variant="quiet" onClick={useDirectSources}>{t('musicSquare.useDirect')}</Button>
                </div>
                <p className="text-xs opacity-70" role={error ? 'alert' : undefined}>{t(error ? 'musicSquare.connectionFailed' : 'musicSquare.serverHelp')}</p>
            </form>
        );
    }

    if (loading) return <p role="status" className="text-sm opacity-70">{t('home.loadingLibrary')}</p>;

    return (
        <div className="flex flex-wrap items-start justify-between gap-2 text-sm">
            <details className="min-w-0 flex-1" open>
                <summary className="cursor-pointer py-1">{t('musicSquare.sources', { selected: selected.length, total: sources.length })}</summary>
                <div className="flex gap-2 py-1">
                    <Button variant="quiet" onClick={() => setSelected(sources.map(source => source.id))}>{t('search.sourceAll')}</Button>
                    <Button variant="quiet" onClick={() => setSelected([])}>{t('musicSquare.clear')}</Button>
                </div>
                <div className="grid max-h-36 grid-cols-2 gap-2 overflow-auto overscroll-contain py-1 sm:grid-cols-3">
                    {sources.map(source => (
                        <label key={source.id} className="flex min-w-0 items-center gap-2 py-1">
                            <Checkbox checked={selected.includes(source.id)} onChange={event => setSelected(event.target.checked ? [...selected, source.id] : selected.filter(id => id !== source.id))} />
                            <span className="min-w-0 break-words">{source.label}</span>
                        </label>
                    ))}
                </div>
            </details>
            <Button variant="quiet" onClick={() => { setDraft(server); setEditing(true); }}>{t('musicSquare.server')}</Button>
        </div>
    );
};
