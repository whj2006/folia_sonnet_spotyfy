import { afterEach, describe, expect, it } from 'vitest';
import { omni } from '@/services/onlineMusic/omni';
import { getOnlineMusicProviderForMatching } from '@/services/onlineMusic/providerRegistry';
import { isLyricMatchSourceOffered, getLyricSourceAccess } from '@/utils/lyrics/lyricMatchSources';
import { isSongUnavailable } from '@/services/onlineMusic/songAvailability';
import { buildQueueMirrorEntry } from '@/utils/queueMirrorEntry';
import type { SongResult } from '@/types';

const qqSong: SongResult = {
    id: 'song', name: 'Song', durationMs: 180_000, artists: [], album: { id: '', name: '' },
    sourceRef: { kind: 'online', providerId: 'qq', mediaId: 'song' },
};

afterEach(() => {
    omni.setSourceMode('qq', 'enabled');
});

describe('online source modes', () => {
    it('keeps matching active and hides searching, signing in, and new playback', async () => {
        expect(omni.setSourceMode('qq', 'matching')).toBe(true);
        expect(omni.getProviderSummaries().some(source => source.providerId === 'qq')).toBe(false);
        expect(omni.getProviderCapabilities('qq').auth).toBe(false);
        expect(omni.getProviderSearchKinds('qq')).toEqual([]);
        expect(await omni.searchProviderSongs('qq', 'song', { limit: 10, offset: 0 })).toMatchObject({ items: [] });
        expect(isLyricMatchSourceOffered('qq')).toBe(true);
        expect(isSongUnavailable(qqSong)).toBe(true);
        expect(buildQueueMirrorEntry(qqSong)).toMatchObject({ providerId: 'qq', sourceDisabled: true });
        expect(omni.getSourceSettings().find(source => source.id === 'qq')?.mode).toBe('matching');
    });

    it('skips disabled matching and restores its routes when enabled again', async () => {
        expect(omni.setSourceMode('qq', 'disabled')).toBe(true);
        expect(getOnlineMusicProviderForMatching('qq')).toBeNull();
        expect(isLyricMatchSourceOffered('qq')).toBe(false);
        expect(await getLyricSourceAccess('qq').search('Song', 5, { title: 'Song', artist: '', durationMs: 0 })).toEqual([]);
        expect(await getLyricSourceAccess('qq').fetch(qqSong, { chorusRanges: [] })).toBeNull();
        expect(omni.setSourceMode('qq', 'enabled')).toBe(true);
        expect(omni.getProviderSearchKinds('qq')).toContain('song');
        expect(buildQueueMirrorEntry(qqSong).sourceDisabled).toBeUndefined();
    });

    it('does not offer matching-only to services with account-only lyrics', () => {
        expect(omni.setSourceMode('spotify', 'matching')).toBe(false);
    });

    it('does not register the retired source and keeps saved songs marked unavailable', async () => {
        const savedSong: SongResult = {
            ...qqSong, sourceRef: { kind: 'online', providerId: 'musicsquare', mediaId: 'saved-track' },
        };
        expect(omni.getSourceSettings().some(source => source.id === 'musicsquare')).toBe(false);
        expect(omni.setSourceMode('musicsquare', 'enabled')).toBe(false);
        expect(await omni.searchProviderSongs('musicsquare', 'song', { limit: 10, offset: 0 })).toMatchObject({ items: [] });
        expect(isSongUnavailable(savedSong)).toBe(true);
        expect(buildQueueMirrorEntry(savedSong)).toMatchObject({ providerId: 'musicsquare', sourceDisabled: true });
    });
});
