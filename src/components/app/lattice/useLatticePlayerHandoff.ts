import { useCallback, useEffect, useState } from 'react';
import { useImmersiveLyricsBars } from '../../../hooks/useImmersiveLyricsBars';
import { isCapacitorAndroid } from '../../../platform/runtime';
import { useAppViewStore, type AppView } from '../../../stores/useAppViewStore';
import { hasBlockingWindow, isNativeBackKey } from '../../../utils/keyboardTargets';

// Keep the outgoing Android surface on screen until the incoming one can draw.
const PLAYER_READY_LIMIT_MS = 3000;

export function useLatticePlayerHandoff(view: AppView, mountsPlayer: boolean, hasWallLeft: boolean, navigateBackFromLattice: () => void) {
    const enabled = isCapacitorAndroid();
    const [navigation, setNavigation] = useState({ view, from: view, wallPresented: false });
    const [wallReady, setWallReady] = useState(false);
    const [playerReady, setPlayerReady] = useState(false);
    const [homeEntryTimedOut, setHomeEntryTimedOut] = useState(false);
    const [presentedView, setPresentedView] = useState(view);
    let nextNavigation = navigation;
    if (enabled && view !== navigation.view) {
        nextNavigation = { view, from: navigation.view, wallPresented: false };
    } else if (enabled && view === 'lattice' && navigation.from === 'player' && wallReady && !navigation.wallPresented) {
        // Switching wall layouts can remount the wall without starting a new page transition.
        nextNavigation = { ...navigation, wallPresented: true };
    }
    if (nextNavigation !== navigation) setNavigation(nextNavigation);

    const enteringWall = enabled && view === 'lattice' && nextNavigation.from === 'player';
    const leavingWall = enabled && view === 'player' && nextNavigation.from === 'lattice'
        && presentedView === 'lattice' && !hasWallLeft;
    const waitingForWall = enteringWall && !wallReady && !nextNavigation.wallPresented;
    const playerFromHome = enabled && view === 'player' && nextNavigation.from === 'home';
    const waitingForPlayerFromWall = leavingWall && !playerReady;
    const keepsHome = playerFromHome && !playerReady && !homeEntryTimedOut;
    const waitingForPlayer = waitingForPlayerFromWall || keepsHome;
    if (!mountsPlayer && !waitingForWall && playerReady) setPlayerReady(false);
    if (!playerFromHome && homeEntryTimedOut) setHomeEntryTimedOut(false);
    const markPlayerReady = useCallback(() => setPlayerReady(true), []);

    useEffect(() => {
        if (!waitingForPlayerFromWall) return;
        const limit = window.setTimeout(() => setPlayerReady(true), PLAYER_READY_LIMIT_MS);
        return () => window.clearTimeout(limit);
    }, [waitingForPlayerFromWall]);

    // If even the lyrics frame is slow, hand off to a painted loading surface rather than an empty player.
    useEffect(() => {
        if (!keepsHome) return;
        const limit = window.setTimeout(() => setHomeEntryTimedOut(true), PLAYER_READY_LIMIT_MS);
        return () => window.clearTimeout(limit);
    }, [keepsHome]);

    useEffect(() => {
        if (!waitingForWall) return;
        const onBack = (event: KeyboardEvent) => {
            if (event.defaultPrevented || !isNativeBackKey(event) || hasBlockingWindow()
                || useAppViewStore.getState().view !== 'lattice') return;
            // The hidden wall cannot receive the native Back event until it has drawn.
            event.preventDefault();
            navigateBackFromLattice();
        };
        window.addEventListener('keydown', onBack);
        return () => window.removeEventListener('keydown', onBack);
    }, [navigateBackFromLattice, waitingForWall]);

    // Android 专有：系统栏默认显示，只有可视化歌词页面才隐藏。等墙交接完成再调整系统栏。
    if (enabled && !waitingForWall && !waitingForPlayer && !leavingWall && view !== presentedView) setPresentedView(view);
    useImmersiveLyricsBars(presentedView);

    return {
        enteringWall,
        waitingForWall,
        waitingForPlayer,
        keepsHome,
        playerFromHome,
        showsPlayerLoading: playerFromHome && homeEntryTimedOut && !playerReady,
        waitingForPlayerFromWall,
        onWallReadyChange: enabled ? setWallReady : undefined,
        onPlayerReady: enabled ? markPlayerReady : undefined,
    };
}
