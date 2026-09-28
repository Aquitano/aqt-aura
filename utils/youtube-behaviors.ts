import type { ContentScriptContext } from 'wxt/utils/content-script-context';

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
