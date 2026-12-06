import { CapacitorHttp } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { useState } from 'react';
import { Download } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { UnifiedSong } from '../../../types';
import { savePathWithSystemPicker } from '../../../platform/nativeFileSave';
import { isCapacitorAndroid } from '../../../platform/runtime';
import { omni } from '../../../services/onlineMusic/omni';
import { triggerBlobDownload } from '../../../services/lyricExport/lyricExportFiles';
import { setStatusMessage } from '../../../stores/useStatusMessageStore';
import { sanitizeDownloadFileName } from '../../../utils/downloadFileName';
import { Button } from '../../ui';

// 站点确认提供文件时，用 Folia 已有的系统文件选择器保存。
const AUDIO_MIME: Record<string, string> = {
    mp3: 'audio/mpeg', flac: 'audio/flac', m4a: 'audio/mp4', aac: 'audio/aac',
    wav: 'audio/wav', ogg: 'audio/ogg', opus: 'audio/ogg', webm: 'audio/webm',
};

const saveAndroidAudio = async (url: string, fileName: string, mimeType: string) => {
    const request = { url, disableRedirects: true, connectTimeout: 8000, readTimeout: 30000 };
    const probe = await CapacitorHttp.request({ ...request, method: 'HEAD' });
    const headers = Object.fromEntries(Object.entries(probe.headers).map(([name, value]) => [name.toLowerCase(), value]));
    if (probe.status !== 200 || !headers['content-type']?.startsWith('audio/') || headers['content-range']) {
        throw new Error('MusicSquare did not return a complete audio file');
    }
    const expectedSize = Number(headers['content-length'] || 0);
    const path = `music-square-${crypto.randomUUID()}`;
    try {
        // eslint-disable-next-line @typescript-eslint/no-deprecated -- 已装的 Filesystem 插件能直接把文件写到缓存。
        await Filesystem.downloadFile({ ...request, directory: Directory.Cache, path });
        const downloaded = await Filesystem.stat({ directory: Directory.Cache, path });
        if (downloaded.size <= 0 || (expectedSize > 0 && downloaded.size !== expectedSize)) {
            throw new Error('Incomplete MusicSquare download');
        }
        const outcome = await savePathWithSystemPicker({ fileName, mimeType, sourcePath: path });
        if (outcome === 'unavailable') throw new Error('System save picker is unavailable');
    } finally {
        await Filesystem.deleteFile({ directory: Directory.Cache, path }).catch(() => undefined);
    }
};

export const MusicSquareDownloadButton = ({ track }: { track: UnifiedSong }) => {
    const { t } = useTranslation();
    const [busy, setBusy] = useState(false);
    const url = omni.getSongDownloadUrl(track);
    if (!url) return null;

    const save = async () => {
        setBusy(true);
        try {
            const ext = track.sourceRef.kind === 'online' ? track.sourceRef.providerData?.ext : null;
            const suffix = typeof ext === 'string' && Object.hasOwn(AUDIO_MIME, ext) ? ext : 'mp3';
            const fileName = `${sanitizeDownloadFileName(track.name.slice(0, 72))}.${suffix}`;
            if (isCapacitorAndroid()) {
                await saveAndroidAudio(url, fileName, AUDIO_MIME[suffix]);
            } else {
                const response = await fetch(url, { credentials: 'omit', redirect: 'error' });
                if (response.status !== 200 || !response.headers.get('Content-Type')?.startsWith('audio/') || response.headers.has('Content-Range')) {
                    throw new Error('MusicSquare did not return a complete audio file');
                }
                triggerBlobDownload(await response.blob(), fileName);
            }
        } catch {
            setStatusMessage({ type: 'error', text: t('musicSquare.downloadFailed') });
        } finally {
            setBusy(false);
        }
    };

    return (
        <Button className="search-row-action" icon={Download} tip={t('musicSquare.download')} disabled={busy}
            onClick={() => { void save(); }} />
    );
};
