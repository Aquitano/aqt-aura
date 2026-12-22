import type { ContentScriptContext } from 'wxt/utils/content-script-context';
import { getMainVideo, getRenderedVideoId, getWatchVideoId } from './playback';
import { fetchSegments, findSegment, isSkippingEnabled, SKIP_TOGGLES, type Segment } from './sponsor-block';
import type { YoutubeToggles } from './youtube';

const NOTICE_ID = 'aqt-skip-notice';
const STYLE_ID = 'aqt-skip-notice-style';
const NOTICE_DURATION_MS = 5000;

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

/** Jumps over the segments the user turned on and offers to undo each jump. */
export class SegmentSkipper {
    private videoId: string | null = null;
    private segments: readonly Segment[] = [];
    private notice: HTMLElement | null = null;
    private noticeTimer: number | undefined;

    constructor(
        ctx: ContentScriptContext,
        private readonly getToggles: () => YoutubeToggles,
    ) {
        // Media events do not bubble, so only a capturing listener on the document sees them.
        ctx.addEventListener(document, 'timeupdate', this.onTimeUpdate, { capture: true });
        ctx.onInvalidated(() => {
            this.hideNotice();
            document.getElementById(STYLE_ID)?.remove();
        });
    }

    /** Loads the segments of the current video once; cheap to call repeatedly. */
    async update(): Promise<void> {
        const videoId = getWatchVideoId();
        if (videoId === this.videoId || (videoId && !isSkippingEnabled(this.getToggles()))) return;

        this.videoId = videoId;
        this.segments = [];
        this.hideNotice();
        if (!videoId) return;

        const segments = await fetchSegments(videoId);
        if (videoId === this.videoId) this.segments = segments;
    }

    private readonly onTimeUpdate = (event: Event): void => {
        const video = event.target;
        if (this.segments.length === 0 || !(video instanceof HTMLVideoElement) || video !== getMainVideo()) return;
        // Ads and the previous video play in the same element.
        if (this.videoId !== getWatchVideoId() || this.videoId !== getRenderedVideoId()) return;
        if (video.closest('.ad-showing')) return;

        const segment = findSegment(this.segments, this.getToggles(), video.currentTime, video.duration);
        if (!segment) return;

        video.currentTime = Math.min(segment.end, video.duration);
        this.showNotice(video, segment);
    };

    private showNotice(video: HTMLVideoElement, segment: Segment): void {
        this.hideNotice();
        const player = video.closest('#movie_player');
        if (!player) return;

        if (!document.getElementById(STYLE_ID)) {
            const style = document.createElement('style');
            style.id = STYLE_ID;
            style.textContent = STYLES;
            document.head.append(style);
        }

        const text = document.createElement('span');
        text.setAttribute('role', 'status');

        const undo = document.createElement('button');
        undo.type = 'button';
        undo.textContent = 'Undo';
        undo.addEventListener('click', (event) => {
            event.stopPropagation();
            this.segments = this.segments.filter((other) => other !== segment);
            video.currentTime = segment.start;
            this.hideNotice();
        });

        this.notice = document.createElement('div');
        this.notice.id = NOTICE_ID;
        this.notice.append(text, undo);
        player.append(this.notice);
        // Set after mounting: screen readers only announce changes inside an existing status element.
        text.textContent = `Skipped ${SKIP_TOGGLES[segment.toggle].noun}`;
        this.noticeTimer = window.setTimeout(() => this.hideNotice(), NOTICE_DURATION_MS);
    }

    private hideNotice(): void {
        clearTimeout(this.noticeTimer);
        this.notice?.remove();
        this.notice = null;
    }
}
