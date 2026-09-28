import type { ContentScriptContext } from 'wxt/utils/content-script-context';

export const MIN_PLAYBACK_SPEED = 0.25;
export const MAX_PLAYBACK_SPEED = 5;
export const PLAYBACK_SPEED_STEP = 0.25;
export const DEFAULT_PLAYBACK_SPEED = 1;

const SPEED_TOLERANCE = 0.05;
const MUSIC_BADGE_SELECTOR =
    'badge-shape[aria-label="Official Artist Channel"], [aria-label="Official Artist Channel"]';

export function normalizePlaybackSpeed(value: unknown): number {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
        return DEFAULT_PLAYBACK_SPEED;
    }

    return Math.max(MIN_PLAYBACK_SPEED, Math.min(MAX_PLAYBACK_SPEED, Math.round(value * 100) / 100));
}

export function formatPlaybackSpeed(value: number): string {
    const normalized = normalizePlaybackSpeed(value);
    return `${Number.isInteger(normalized) ? normalized.toFixed(0) : normalized.toString()}x`;
}

/** The player's video, ignoring hover previews and channel trailers elsewhere on the page. */
export function getMainVideo(): HTMLVideoElement | null {
    return (
        document.querySelector<HTMLVideoElement>('#movie_player video') ??
        document.querySelector<HTMLVideoElement>('video.html5-main-video')
    );
}

/**
 * Keeps the main video at the chosen speed. Music videos play at 1x unless the speed was changed
 * while one was open.
 */
export class PlaybackManager {
    private speed = DEFAULT_PLAYBACK_SPEED;
    private musicOverride = false;
    private videoKey = '';
    private isMusicCache = false;

    constructor(ctx: ContentScriptContext) {
        // YouTube resets the rate for every new video and ad; media events do not bubble.
        ctx.addEventListener(document, 'ratechange', this.onMediaEvent, { capture: true });
        ctx.addEventListener(document, 'loadedmetadata', this.onMediaEvent, { capture: true });
    }

    getSpeed(): number {
        return this.speed;
    }

    setInitialSpeed(speed: number): void {
        this.speed = normalizePlaybackSpeed(speed);
        this.enforce();
    }

    setSpeed(speed: number): void {
        this.speed = normalizePlaybackSpeed(speed);
        this.musicOverride = this.isMusicVideo();
        this.enforce();
    }

    enforce(): void {
        const video = getMainVideo();
        if (!video) return;

        const target = this.isMusicVideo() && !this.musicOverride ? DEFAULT_PLAYBACK_SPEED : this.speed;
        if (Math.abs(video.playbackRate - target) > SPEED_TOLERANCE) {
            video.playbackRate = target;
        }
    }

    private readonly onMediaEvent = (event: Event): void => {
        if (event.target === getMainVideo()) {
            this.enforce();
        }
    };

    // Only a positive result is cached: the channel badge renders after playback has already started.
    private isMusicVideo(): boolean {
        const key = getVideoKey();
        if (key !== this.videoKey) {
            this.videoKey = key;
            this.isMusicCache = false;
            this.musicOverride = false;
        }
        if (this.isMusicCache) return true;

        const channelName = document.querySelector('#owner-name a')?.textContent?.trim();
        this.isMusicCache =
            document.querySelector(MUSIC_BADGE_SELECTOR) !== null || !!channelName?.endsWith(' - Topic');
        return this.isMusicCache;
    }
}

function getVideoKey(): string {
    const url = new URL(location.href);
    if (url.pathname.startsWith('/shorts/')) {
        return url.pathname;
    }
    return url.searchParams.get('v') ?? url.href;
}
