import type { ContentScriptContext } from 'wxt/utils/content-script-context';

export const MIN_PLAYBACK_SPEED = 0.25;
export const MAX_PLAYBACK_SPEED = 5;
export const PLAYBACK_SPEED_STEP = 0.25;
export const DEFAULT_PLAYBACK_SPEED = 1;

export const playbackSpeedItem = storage.defineItem<number>('local:youtube_playback_speed', {
    fallback: DEFAULT_PLAYBACK_SPEED,
});

const SPEED_TOLERANCE = 0.05;
// Scoped to the video's own metadata: related videos in the sidebar carry the same badge.
const ARTIST_BADGE_SELECTOR = 'ytd-watch-metadata ytd-channel-name [aria-label="Official Artist Channel"]';
const CHANNEL_NAME_SELECTOR = 'ytd-watch-metadata ytd-channel-name a';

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
    // Shorts pages also contain the watch page's player, without a video in it.
    const player = location.pathname.startsWith('/shorts/') ? '#shorts-player' : '#movie_player';
    return document.querySelector<HTMLVideoElement>(`${player} video`);
}

/**
 * Keeps the main video at the chosen speed. Music videos play at 1x unless the speed was changed
 * while one was open.
 */
export class PlaybackManager {
    private speed = DEFAULT_PLAYBACK_SPEED;
    private musicOverride = false;
    private isPressing = false;
    /** Set by a press on the player: YouTube plays at 2x while the mouse or Space is held. */
    private isHoldSpeed = false;
    private videoKey = '';
    private isMusicCache = false;

    constructor(ctx: ContentScriptContext) {
        // YouTube resets the rate for every new video and ad; media events do not bubble.
        ctx.addEventListener(document, 'ratechange', this.onMediaEvent, { capture: true });
        ctx.addEventListener(document, 'loadedmetadata', this.onMediaEvent, { capture: true });
        for (const type of ['pointerdown', 'pointerup', 'pointercancel', 'keydown', 'keyup'] as const) {
            ctx.addEventListener(window, type, this.onPress, { capture: true });
        }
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
        if (!video || (this.isPressing && this.isHoldSpeed)) return;
        this.isHoldSpeed = false;

        const target = this.targetSpeed();
        if (!isSameSpeed(video.playbackRate, target)) {
            video.playbackRate = target;
        }
    }

    private targetSpeed(): number {
        return this.isMusicVideo() && !this.musicOverride ? DEFAULT_PLAYBACK_SPEED : this.speed;
    }

    private readonly onPress = (event: PointerEvent | KeyboardEvent): void => {
        if (event instanceof KeyboardEvent && event.key !== ' ') return;
        const isStart = event.type === 'pointerdown' || event.type === 'keydown';
        const target = event.target instanceof Element ? event.target : null;
        // Dragging the slider in the speed menu is a press too, but one that picks a speed to keep.
        if (isStart) this.isHoldSpeed = !target?.closest('.ytp-settings-menu, .ytp-chrome-bottom, ytd-popup-container');
        this.isPressing = isStart && this.isHoldSpeed;
    };

    private readonly onMediaEvent = (event: Event): void => {
        const video = getMainVideo();
        if (!video || event.target !== video) return;

        // YouTube resets the rate while a video or ad loads. Once it can play, a change comes from the user
        // picking a speed in the player's menu.
        const isUserChange =
            event.type === 'ratechange' &&
            video.readyState > HTMLMediaElement.HAVE_NOTHING &&
            !video.closest('.ad-showing') &&
            !isSameSpeed(video.playbackRate, this.targetSpeed());
        if (isUserChange && !this.isHoldSpeed) {
            this.setSpeed(video.playbackRate);
        } else {
            // Includes the release: YouTube then returns to its own idea of the speed, not to ours.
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

        // After a navigation the owner block still shows the previous video until the new metadata
        // arrives; caching a verdict from it would pin the new video to the wrong speed.
        const renderedVideo = getRenderedVideoId();
        if (renderedVideo && renderedVideo !== key) return false;

        const channelName = document.querySelector(CHANNEL_NAME_SELECTOR)?.textContent?.trim();
        this.isMusicCache =
            document.querySelector(ARTIST_BADGE_SELECTOR) !== null || !!channelName?.endsWith(' - Topic');
        return this.isMusicCache;
    }
}

/** Id of the video the current watch page is for, or null on any other page. */
export function getWatchVideoId(): string | null {
    const url = new URL(location.href);
    return url.pathname === '/watch' ? url.searchParams.get('v') : null;
}

/** Id of the video the watch page shows; lags behind the URL while navigating. */
export function getRenderedVideoId(): string | null {
    return document.querySelector('ytd-watch-flexy')?.getAttribute('video-id') ?? null;
}

function isSameSpeed(a: number, b: number): boolean {
    return Math.abs(a - b) <= SPEED_TOLERANCE;
}

function getVideoKey(): string {
    const url = new URL(location.href);
    if (url.pathname.startsWith('/shorts/')) {
        return url.pathname;
    }
    return url.searchParams.get('v') ?? url.href;
}
