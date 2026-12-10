import React, { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSpotifyFollowSettingsStore } from '../../stores/useSpotifyFollowSettingsStore';
import { openSpotifyFollowAccess } from '../../services/onlineMusic/spotify/spotifyFollowNative';
import { saveSpotifyFollowLyrics } from '../../services/onlineMusic/spotify/spotifyFollowLyrics';
import { Segmented } from '../modal/settings/kit';
import { Button, FilePicker, type FilePickerHandle } from '../ui';
import { readLyricFile } from '../../utils/lyrics/lyricFileDecoding';

// The account page and integration settings edit the same Android playback preference.
export const SpotifyAndroidModePicker: React.FC = () => {
    const { t } = useTranslation();
    const mode = useSpotifyFollowSettingsStore(state => state.mode);
    const setMode = useSpotifyFollowSettingsStore(state => state.setMode);

    return (
        <div className="w-full min-w-0" data-testid="spotify-android-mode">
            <Segmented value={mode} onChange={setMode} fill options={[
                { value: 'connect', label: t('spotifyFollow.connect') },
                { value: 'follow', label: t('spotifyFollow.follow') },
            ]} />
        </div>
    );
};

export const SpotifyFollowActions: React.FC<{ onOpen: () => void }> = ({ onOpen }) => {
    const { t } = useTranslation();
    const access = useSpotifyFollowSettingsStore(state => state.snapshot?.access ?? null);
    const title = useSpotifyFollowSettingsStore(state => state.snapshot?.track?.title ?? null);
    const picker = useRef<FilePickerHandle>(null);
    const fileFor = useRef(useSpotifyFollowSettingsStore.getState().snapshot?.track ?? null);
    const [notice, setNotice] = useState('');
    const [saving, setSaving] = useState(false);

    const openPermission = () => {
        setNotice('');
        void openSpotifyFollowAccess().catch((error: unknown) => {
            console.warn('[MediaSession] 打开系统授权失败', error);
            setNotice(t('spotifyFollow.accessError'));
        });
    };

    const importFile = async (file: File) => {
        const track = fileFor.current;
        if (!track) return;
        setSaving(true);
        try {
            if (!await saveSpotifyFollowLyrics(track, await readLyricFile(file))) {
                setNotice(t('spotifyFollow.importError'));
                return;
            }
            useSpotifyFollowSettingsStore.getState().refreshLyrics();
            setNotice(t('spotifyFollow.imported', { title: track.title }));
        } catch (error) {
            console.warn('[MediaSession] 导入歌词失败', error);
            setNotice(t('spotifyFollow.importError'));
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="flex w-full min-w-0 flex-col gap-3 text-sm" data-testid="spotify-follow-actions">
            <p>{t(access ? (title ? 'spotifyFollow.nowPlaying' : 'spotifyFollow.waiting') : 'spotifyFollow.accessHint', { title })}</p>
            <div className="flex flex-wrap gap-2">
                {access ? (
                    <>
                        <Button onClick={() => {
                            useSpotifyFollowSettingsStore.getState().requestOpen();
                            onOpen();
                        }}>{t('spotifyFollow.openLyrics')}</Button>
                        <Button disabled={!title || saving} onClick={() => {
                            fileFor.current = useSpotifyFollowSettingsStore.getState().snapshot?.track ?? null;
                            if (fileFor.current) picker.current?.open();
                        }}>{t('spotifyFollow.import')}</Button>
                    </>
                ) : <Button onClick={openPermission}>{t('spotifyFollow.openAccess')}</Button>}
            </div>
            {notice && <p role="status">{notice}</p>}
            <FilePicker ref={picker} accept=".lrc" onFile={file => void importFile(file)} />
        </div>
    );
};
