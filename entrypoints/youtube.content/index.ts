import { DislikeCount } from './dislike-count';
import { autoplayMixLimitItem, autoplayModeItem, normalizeAutoplayMode, normalizeMixLimit } from '@/utils/autoplay';
import { PlaybackManager, playbackSpeedItem } from '@/utils/playback';
import { SegmentSkipper } from './segment-skipper';
import { SpeedControl } from './speed-control';
import { AutoplayController, closeHiddenPanels, pauseUnwantedPlayers, redirectShorts } from './behaviors';
import { getPageType, youtubeTogglesItem, type YoutubeToggles } from '@/utils/youtube';
import { ElementHider } from './element-hider';
import { watchItem } from '@/utils/watch-item';

const MAINTENANCE_INTERVAL_MS = 1000;

export default defineContentScript({
    matches: ['*://www.youtube.com/*', '*://m.youtube.com/*'],
    // Early injection lets the hide rules land before YouTube paints the elements they target.
    runAt: 'document_start',

    async main(ctx) {
        const hider = new ElementHider(ctx);
        const playback = new PlaybackManager(ctx);
        const speedControl = new SpeedControl(ctx, playback);

        const [initialToggles, initialSpeed] = await Promise.all([
            youtubeTogglesItem.getValue(),
            playbackSpeedItem.getValue(),
        ]);
        let toggles: YoutubeToggles = initialToggles;
        let autoplayPolicy = {
            mode: normalizeAutoplayMode(await autoplayModeItem.getValue()),
            mixLimit: normalizeMixLimit(await autoplayMixLimitItem.getValue()),
        };
        const autoplay = new AutoplayController(
            ctx,
            () => toggles,
            () => autoplayPolicy,
        );
        const skipper = new SegmentSkipper(ctx, () => toggles);
        const dislikeCount = new DislikeCount(ctx, () => toggles);

        const maintain = () => {
            playback.enforce();
            speedControl.ensureMounted();
            closeHiddenPanels(toggles);
            autoplay.maintain();
            void skipper.update();
            void dislikeCount.update();
        };

        const onNavigate = () => {
            redirectShorts(toggles);
            hider.setPageType(getPageType(new URL(location.href)));
            maintain();
        };

        hider.apply(toggles);
        playback.setInitialSpeed(initialSpeed);
        onNavigate();

        pauseUnwantedPlayers(ctx, () => toggles);

        watchItem(ctx, youtubeTogglesItem, (value) => {
            toggles = value;
            hider.apply(toggles);
            onNavigate();
        });
        watchItem(ctx, playbackSpeedItem, (value) => playback.setSpeed(value));
        watchItem(ctx, autoplayModeItem, (value) => {
            autoplayPolicy = { ...autoplayPolicy, mode: normalizeAutoplayMode(value) };
        });
        watchItem(ctx, autoplayMixLimitItem, (value) => {
            autoplayPolicy = { ...autoplayPolicy, mixLimit: normalizeMixLimit(value) };
        });

        document.addEventListener('yt-navigate-finish', onNavigate, { signal: ctx.signal });
        // Fallback for navigations that do not emit yt-navigate-finish, e.g. on m.youtube.com.
        ctx.addEventListener(window, 'wxt:locationchange', onNavigate);
        ctx.setInterval(maintain, MAINTENANCE_INTERVAL_MS);
    },
});
