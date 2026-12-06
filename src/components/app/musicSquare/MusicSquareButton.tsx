import { Disc3 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { getRuntimeEnvironment } from '../../../platform/runtime';
import { setStatusMessage } from '../../../stores/useStatusMessageStore';
import { openExternalUrl } from '../../../utils/openExternalUrl';
import Button from '../../ui/Button';

// 音乐广场保留官方网页自己的跨平台搜索、播放和下载界面。
const MUSIC_SQUARE_URL = 'https://charlespikachu.github.io/musicsquare/';

type MusicSquareButtonProps = {
    className: string;
    platformRow?: 'column' | 'row';
};

export const MusicSquareButton = ({ className, platformRow }: MusicSquareButtonProps) => {
    const { t } = useTranslation();
    const label = t('musicSquare.title');
    const openLabel = t('musicSquare.openWeb');
    const tall = platformRow === 'column';
    const open = async () => {
        try {
            if (await openExternalUrl(MUSIC_SQUARE_URL)) return;
        } catch (error) {
            console.warn('[MusicSquare] Could not open the website', error);
        }
        setStatusMessage({ type: 'error', text: t('musicSquare.openFailed') });
    };
    const contents = (
        <>
            {platformRow && (
                <span aria-hidden className={`inline-grid shrink-0 place-items-center rounded-full bg-[var(--st-fill2)] ${tall ? 'size-[30px]' : 'size-[22px]'}`}>
                    <Disc3 size={tall ? 16 : 14} />
                </span>
            )}
            {tall ? (
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="truncate text-[13px] font-medium leading-[18px]">{label}</span>
                    <span className="truncate text-[11.5px] leading-4 text-[color:var(--st-t3)]">{openLabel}</span>
                </span>
            ) : label}
        </>
    );

    if (getRuntimeEnvironment() === 'web') {
        return (
            <a className={className} href={MUSIC_SQUARE_URL} target="_blank" rel="noopener noreferrer" aria-label={label} title={openLabel}>
                {contents}
            </a>
        );
    }

    return (
        <Button className={className} onClick={() => { void open(); }} aria-label={label} title={openLabel}>
            {contents}
        </Button>
    );
};
