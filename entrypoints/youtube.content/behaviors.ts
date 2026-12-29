import type { ContentScriptContext } from 'wxt/utils/content-script-context';
import { autoplayListKind, shouldStopAutoplay, type AutoplayMode } from '@/utils/autoplay';
import { getMainVideo, getRenderedVideoId } from '@/utils/playback';
import type { YoutubeToggles } from '@/utils/youtube';

const SHORTS_PATH = /^\/shorts\/([\w-]+)/;

/** Returns the watch URL for a Shorts URL, or null for anything else. */
export function shortsToWatchUrl(url: URL): string | null {
    const match = SHORTS_PATH.exec(url.pathname);
    return match ? `/watch?v=${match[1]}` : null;
}

export function redirectShorts(toggles: YoutubeToggles): void {
    if (!toggles['redirect-shorts']) return;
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
    const watchPage = document.getElementsByTagName('ytd-watch-flexy').item(0);
    if (!watchPage?.hasAttribute('fixed-panel-expanded')) return;
    for (const [id, targetId] of DOCKED_PANELS) {
        if (!toggles[id]) continue;
        watchPage
            .querySelector<HTMLElement>(
                `[target-id="${targetId}"][visibility="ENGAGEMENT_PANEL_VISIBILITY_EXPANDED"] #visibility-button button`,
            )
            ?.click();
    }
}

/** Switches YouTube's autoplay off, which also removes the "Up next" countdown after a video. */
function turnOffAutoplay(): void {
    // Home, search and channel pages carry an empty player whose button ignores clicks and stays on.
    if (!getMainVideo()?.readyState) return;
    document.querySelector<HTMLElement>('#movie_player .ytp-autonav-toggle-button[aria-checked="true"]')?.click();
}

export interface AutoplayPolicy {
    readonly mode: AutoplayMode;
    readonly mixLimit: number;
}

/** Applies autoplay rules without interfering with a user's manual next-video clicks. */
export class AutoplayController {
    private listId: string | null = null;
    private videoId: string | null = null;
    private mixCount = 0;
    private lastMode: AutoplayMode | null = null;

    constructor(
        ctx: ContentScriptContext,
        private readonly getToggles: () => YoutubeToggles,
        private readonly getPolicy: () => AutoplayPolicy,
    ) {
        ctx.addEventListener(document, 'ended', this.onEnded, { capture: true });
    }

    maintain(): void {
        const policy = this.getEffectivePolicy();
        this.syncState(policy);
        if (policy.mode === 'native') return;

        const kind = autoplayListKind(location.href);
        if (shouldStopAutoplay(policy.mode, kind, this.mixCount, policy.mixLimit)) {
            turnOffAutoplay();
        }
    }

    private readonly onEnded = (event: Event): void => {
        if (event.target !== getMainVideo()) return;
        this.maintain();
    };

    private getEffectivePolicy(): AutoplayPolicy {
        const policy = this.getPolicy();
        return this.getToggles()['disable-autoplay'] ? { ...policy, mode: 'off' } : policy;
    }

    private syncState(policy: AutoplayPolicy): void {
        if (policy.mode !== this.lastMode) {
            this.lastMode = policy.mode;
            this.listId = null;
            this.videoId = null;
            this.mixCount = 0;
        }

        if (autoplayListKind(location.href) !== 'mix') {
            this.listId = null;
            this.videoId = null;
            this.mixCount = 0;
            return;
        }

        const url = new URL(location.href);
        const listId = url.searchParams.get('list');
        const videoId = getRenderedVideoId() ?? url.searchParams.get('v');
        if (listId !== this.listId) {
            this.listId = listId;
            this.videoId = videoId;
            this.mixCount = 1;
        } else if (videoId && videoId !== this.videoId) {
            this.videoId = videoId;
            this.mixCount++;
        }
    }
}

const UNWANTED_PLAYERS = [
    ['pause-channel-trailer', '#c4-player'],
    // Hidden previews would otherwise keep downloading and decoding video.
    ['video-previews', '#video-preview'],
] as const;

/** Pauses players the user turned off as soon as YouTube starts them. */
export function pauseUnwantedPlayers(ctx: ContentScriptContext, getToggles: () => YoutubeToggles): void {
    ctx.addEventListener(
        document,
        'play',
        (event) => {
            const target = event.target;
            if (!(target instanceof HTMLMediaElement)) return;
            const toggles = getToggles();
            if (UNWANTED_PLAYERS.some(([id, selector]) => toggles[id] && target.closest(selector))) {
                target.pause();
            }
        },
        // Media events do not bubble, so only a capturing listener on the document sees them.
        { capture: true },
    );
}
