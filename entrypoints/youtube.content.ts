import { DislikeCount } from '@/utils/dislike-count';
import { PlaybackManager, playbackSpeedItem } from '@/utils/playback';
import { SegmentSkipper } from '@/utils/segment-skipper';
import { SpeedControl } from '@/utils/speed-control';
import { closeHiddenPanels, pauseUnwantedPlayers, redirectShorts, turnOffAutoplay } from '@/utils/youtube-behaviors';
import { getPageType, youtubeTogglesItem, type YoutubeToggles } from '@/utils/youtube';
import { ElementHider } from '@/utils/youtube-hider';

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
        const skipper = new SegmentSkipper(ctx, () => toggles);
        const dislikeCount = new DislikeCount(ctx, () => toggles);

        const onNavigate = () => {
            if (toggles['redirect-shorts']) redirectShorts();
            hider.setPageType(getPageType(new URL(location.href)));
            playback.enforce();
            speedControl.ensureMounted();
            closeHiddenPanels(toggles);
            turnOffAutoplay(toggles);
            void skipper.update();
            void dislikeCount.update();
        };

        hider.apply(toggles);
        playback.setInitialSpeed(initialSpeed);
        onNavigate();

        pauseUnwantedPlayers(ctx, () => toggles);

        const unwatchToggles = youtubeTogglesItem.watch((value) => {
            toggles = value;
            hider.apply(toggles);
            if (toggles['redirect-shorts']) redirectShorts();
            closeHiddenPanels(toggles);
            turnOffAutoplay(toggles);
            void skipper.update();
            void dislikeCount.update();
        });
        const unwatchSpeed = playbackSpeedItem.watch((value) => playback.setSpeed(value));
        ctx.onInvalidated(() => {
            unwatchToggles();
            unwatchSpeed();
        });

        document.addEventListener('yt-navigate-finish', onNavigate, { signal: ctx.signal });
        // Fallback for navigations that do not emit yt-navigate-finish, e.g. on m.youtube.com.
        ctx.addEventListener(window, 'wxt:locationchange', onNavigate);
        ctx.setInterval(() => {
            playback.enforce();
            speedControl.ensureMounted();
            closeHiddenPanels(toggles);
            turnOffAutoplay(toggles);
            void skipper.update();
            void dislikeCount.update();
        }, MAINTENANCE_INTERVAL_MS);
    },
});
