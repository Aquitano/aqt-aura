import type { ContentScriptContext } from 'wxt/utils/content-script-context';
import type { YoutubeToggles } from './youtube';

const SHORTS_PATH = /^\/shorts\/([\w-]+)/;

/** Returns the watch URL for a Shorts URL, or null for anything else. */
export function shortsToWatchUrl(url: URL): string | null {
    const match = SHORTS_PATH.exec(url.pathname);
    return match ? `/watch?v=${match[1]}` : null;
}

export function redirectShorts(): void {
    const target = shortsToWatchUrl(new URL(location.href));
    if (target) {
        location.replace(target);
    }
}

const DOCKED_PANELS = [
    ['video-comments', 'engagement-panel-comments-section'],
    ['video-description', 'engagement-panel-structured-description'],
] as const;

/**
 * Closes docked watch-page panels whose content is hidden. Hiding them with CSS alone leaves an empty
 * column; YouTube only gives the space back to the player when the panel is closed.
 */
export function closeHiddenPanels(toggles: YoutubeToggles): void {
    for (const [id, targetId] of DOCKED_PANELS) {
        if (!toggles[id]) continue;
        document
            .querySelector<HTMLElement>(
                `ytd-watch-flexy[fixed-panel-expanded] [target-id="${targetId}"][visibility="ENGAGEMENT_PANEL_VISIBILITY_EXPANDED"] #visibility-button button`,
            )
            ?.click();
    }
}

/** Pauses the autoplaying trailer on channel pages while `isEnabled` returns true. */
export function pauseChannelTrailers(ctx: ContentScriptContext, isEnabled: () => boolean): void {
    ctx.addEventListener(
        document,
        'play',
        (event) => {
            const target = event.target;
            if (isEnabled() && target instanceof HTMLMediaElement && target.closest('#c4-player')) {
                target.pause();
            }
        },
        // Media events do not bubble, so only a capturing listener on the document sees them.
        { capture: true },
    );
}
