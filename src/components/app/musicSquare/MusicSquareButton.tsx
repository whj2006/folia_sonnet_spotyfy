import { Disc3 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useSearchNavigationStore } from '../../../stores/useSearchNavigationStore';
import { MUSIC_SQUARE_ID } from '../../../services/onlineMusic/musicsquare/musicSquareContract';
import { closeLoginWindow } from '../../login/loginWindowStore';
import Button from '../../ui/Button';

// 从平台选择器进入 Folia 自己的音乐广场搜索页。
export const openMusicSquare = () => {
    const search = useSearchNavigationStore.getState();
    search.restoreSearch({ query: search.searchQuery, sourceTab: MUSIC_SQUARE_ID, kind: 'song', returnView: search.searchReturnView });
    closeLoginWindow();
};

type MusicSquareButtonProps = {
    className: string;
    platformRow?: 'column' | 'row';
};

export const MusicSquareButton = ({ className, platformRow }: MusicSquareButtonProps) => {
    const { t } = useTranslation();
    const label = t('musicSquare.title');
    const openLabel = t('musicSquare.open');
    const tall = platformRow === 'column';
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

    return (
        <Button className={className} onClick={openMusicSquare} aria-label={label} title={openLabel}>
            {contents}
        </Button>
    );
};
