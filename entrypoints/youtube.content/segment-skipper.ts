import type { ContentScriptContext } from 'wxt/utils/content-script-context';
import { ensureStyle } from './ensure-style';
import { getMainVideo, getRenderedVideoId, getWatchVideoId } from '@/utils/playback';
import { removeTimeline, renderTimeline } from './segment-timeline';
import {
    fetchSegments,
    isSkippingEnabled,
    segmentAt,
    SKIP_TOGGLES,
    usableSegments,
    type Segment,
} from './sponsor-block';
import type { YoutubeToggles } from '@/utils/youtube';

const NOTICE_ID = 'aqt-skip-notice';
const STYLE_ID = 'aqt-skip-notice-style';
const NOTICE_DURATION_MS = 5000;
const TIMEUPDATE_PERIOD_S = 0.3;
// A timer that fires a moment early would find the segment not started yet.
const START_MARGIN_MS = 20;

const STYLES = `
#${NOTICE_ID} {
    position: absolute;
    right: 24px;
    bottom: 80px;
    z-index: 7000;
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 8px 8px 8px 16px;
    border-radius: 18px;
    background: rgba(20, 20, 20, 0.9);
    color: #fff;
    font-size: 13px;
}
#${NOTICE_ID} button {
    padding: 6px 12px;
    border: none;
    border-radius: 12px;
    background: rgba(255, 255, 255, 0.15);
    color: inherit;
    font: inherit;
    font-weight: 500;
    cursor: pointer;
}
#${NOTICE_ID} button:hover,
#${NOTICE_ID} button:focus-visible {
    background: rgba(255, 255, 255, 0.3);
}
`;

/** Marks the segments the user turned on, jumps over them and offers to undo each jump. */
export class SegmentSkipper {
    private videoId: string | null = null;
    private segments: readonly Segment[] = [];
    private readonly undone = new Set<Segment>();
    private notice: HTMLElement | null = null;
    private noticeTimer: number | undefined;
    private startTimer: number | undefined;

    constructor(
        ctx: ContentScriptContext,
        private readonly getToggles: () => YoutubeToggles,
    ) {
        // Media events do not bubble, so only a capturing listener on the document sees them.
        ctx.addEventListener(document, 'timeupdate', this.onTimeUpdate, { capture: true });
        ctx.onInvalidated(() => {
            clearTimeout(this.startTimer);
            this.hideNotice();
            document.getElementById(STYLE_ID)?.remove();
            removeTimeline();
        });
    }

    /** Loads the segments of the current video once and keeps the timeline current; cheap to call repeatedly. */
    async update(): Promise<void> {
        const videoId = getWatchVideoId();
        const isNewVideo = videoId !== this.videoId;
        if (isNewVideo && (!videoId || isSkippingEnabled(this.getToggles()))) {
            this.videoId = videoId;
            this.segments = [];
            this.undone.clear();
            this.hideNotice();
            const segments = videoId ? await fetchSegments(videoId) : [];
            if (videoId !== this.videoId) return;
            this.segments = segments;
        }
        this.renderTimeline();
    }

    private renderTimeline(): void {
        const video = getMainVideo();
        // During an ad the element reports the ad's length; the timeline is hidden then anyway.
        if (video?.closest('.ad-showing')) return;
        renderTimeline(video && this.isOnScreen() ? this.usableSegments(video) : [], video?.duration ?? 0);
    }

    private usableSegments(video: HTMLVideoElement): Segment[] {
        return usableSegments(this.segments, this.getToggles(), video.duration);
    }

    // The previous video keeps playing in the same element for a moment after the URL changes.
    private isOnScreen(): boolean {
        return this.videoId !== null && this.videoId === getWatchVideoId() && this.videoId === getRenderedVideoId();
    }

    private readonly onTimeUpdate = (event: Event): void => {
        const video = getMainVideo();
        if (this.segments.length === 0 || !video || event.target !== video) return;

        clearTimeout(this.startTimer);
        if (this.skipFrom(video)) return;

        // timeupdate only fires about four times a second, which would let the start of a segment play.
        const untilNext = Math.min(
            ...this.pendingSegments(video)
                .map(({ start }) => start - video.currentTime)
                .filter((gap) => gap > 0),
        );
        const delay = untilNext / video.playbackRate;
        if (!video.paused && delay < TIMEUPDATE_PERIOD_S) {
            this.startTimer = window.setTimeout(() => this.skipFrom(video), delay * 1000 + START_MARGIN_MS);
        }
    };

    private pendingSegments(video: HTMLVideoElement): Segment[] {
        if (!this.isOnScreen() || video.closest('.ad-showing')) return [];
        return this.usableSegments(video).filter((segment) => !this.undone.has(segment));
    }

    /** Skips the segment being played together with any that overlap or follow it directly. */
    private skipFrom(video: HTMLVideoElement): boolean {
        const pending = this.pendingSegments(video);
        const skipped: Segment[] = [];
        let time = video.currentTime;
        for (
            let next = segmentAt(pending, time, video.duration);
            next;
            next = segmentAt(pending, time, video.duration)
        ) {
            skipped.push(next);
            time = Math.min(next.end, video.duration);
        }
        if (skipped.length === 0) return false;

        video.currentTime = time;
        this.showNotice(video, skipped);
        return true;
    }

    private showNotice(video: HTMLVideoElement, skipped: readonly Segment[]): void {
        this.hideNotice();
        const player = video.closest('#movie_player');
        if (!player) return;
        ensureStyle(STYLE_ID, STYLES);

        const text = document.createElement('span');
        text.setAttribute('role', 'status');

        const undo = document.createElement('button');
        undo.type = 'button';
        undo.textContent = 'Undo';
        undo.addEventListener('click', (event) => {
            event.stopPropagation();
            for (const segment of skipped) this.undone.add(segment);
            video.currentTime = Math.min(...skipped.map(({ start }) => start));
            this.hideNotice();
        });

        this.notice = document.createElement('div');
        this.notice.id = NOTICE_ID;
        this.notice.append(text, undo);
        player.append(this.notice);
        // Set after mounting: screen readers only announce changes inside an existing status element.
        const nouns = new Set(skipped.map(({ toggle }) => SKIP_TOGGLES[toggle].noun));
        text.textContent = `Skipped ${[...nouns].join(', ')}`;
        this.noticeTimer = window.setTimeout(() => this.hideNotice(), NOTICE_DURATION_MS);
    }

    private hideNotice(): void {
        clearTimeout(this.noticeTimer);
        this.notice?.remove();
        this.notice = null;
    }
}
