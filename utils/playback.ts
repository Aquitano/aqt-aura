import type { ContentScriptContext } from 'wxt/utils/content-script-context';

export const MIN_PLAYBACK_SPEED = 0.25;
export const MAX_PLAYBACK_SPEED = 5;
export const PLAYBACK_SPEED_STEP = 0.25;
export const DEFAULT_PLAYBACK_SPEED = 1;

export const playbackSpeedItem = storage.defineItem<number>('local:youtube_playback_speed', {
    fallback: DEFAULT_PLAYBACK_SPEED,
});

const SPEED_TOLERANCE = 0.05;
const ARTIST_BADGE_SELECTOR = 'ytd-channel-name [aria-label="Official Artist Channel"]';
const CHANNEL_NAME_SELECTOR = 'ytd-channel-name a';
const GENRE_SELECTOR = 'meta[itemprop="genre"]';
const VIDEO_ID_SELECTOR = 'meta[itemprop="videoId"]';

export function isMusicGenre(value: string | null | undefined): boolean {
    return value?.trim().toLowerCase() === 'music';
}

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
 * Keeps the main video at the chosen speed. Music and livestreams play at 1x unless the speed was changed
 * while one was open.
 */
export class PlaybackManager {
    private speed = DEFAULT_PLAYBACK_SPEED;
    private normalSpeedOverride = false;
    private isPressing = false;
    /** Set by a press on the player: YouTube plays at 2x while the mouse or Space is held. */
    private isHoldSpeed = false;
    private videoId: string | null = null;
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
        this.normalSpeedOverride = this.needsNormalSpeed();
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
        return this.needsNormalSpeed() && !this.normalSpeedOverride ? DEFAULT_PLAYBACK_SPEED : this.speed;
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

    private needsNormalSpeed(): boolean {
        // Above 1x a livestream catches up with the live edge and then stalls every few seconds.
        return this.isMusicVideo() || document.querySelector('#movie_player .ytp-time-display.ytp-live') !== null;
    }

    private isMusicVideo(): boolean {
        if (location.pathname.startsWith('/shorts/')) return false;

        // Follows the shown video instead of the URL, which changes too early between two songs and does
        // not name the video at all in the miniplayer.
        const videoId = getRenderedVideoId();
        if (videoId !== this.videoId) {
            this.videoId = videoId;
            this.isMusicCache = false;
            this.normalSpeedOverride = false;
        }
        if (this.isMusicCache) return true;

        // Only positive results are cached. The channel badge can render after playback has already started,
        // so a later maintenance pass can still recognize it.
        // Scoped to the video's own metadata: related videos in the sidebar carry the same badge, and searching
        // the whole document every second gets expensive once comments have loaded.
        const metadataVideoId = document.head?.querySelector<HTMLMetaElement>(VIDEO_ID_SELECTOR)?.content;
        const metadataIsCurrent = !videoId || !metadataVideoId || metadataVideoId === videoId;
        const metadata = metadataIsCurrent ? document.getElementsByTagName('ytd-watch-metadata').item(0) : null;
        const channelName = metadata?.querySelector(CHANNEL_NAME_SELECTOR)?.textContent?.trim();
        const genre = document.head?.querySelector<HTMLMetaElement>(GENRE_SELECTOR)?.content;
        this.isMusicCache =
            !!metadata?.querySelector(ARTIST_BADGE_SELECTOR) ||
            !!channelName?.endsWith(' - Topic') ||
            isMusicGenre(genre);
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
    // Not querySelector: the browser caches this lookup until the DOM changes, and it runs every second.
    return document.getElementsByTagName('ytd-watch-flexy').item(0)?.getAttribute('video-id') ?? null;
}

function isSameSpeed(a: number, b: number): boolean {
    return Math.abs(a - b) <= SPEED_TOLERANCE;
}
