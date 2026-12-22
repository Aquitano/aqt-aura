import { SKIP_TOGGLES, type Segment } from './sponsor-block';

const TIMELINE_ID = 'aqt-segment-timeline';
const STYLE_ID = 'aqt-segment-timeline-style';

// Sits above YouTube's own markers (z-index 40) and below the scrubber (43), and follows the bar's height:
// YouTube draws it at two thirds until it is hovered.
const STYLES = `
#${TIMELINE_ID} {
    position: absolute;
    inset: 0;
    z-index: 41;
    pointer-events: none;
    transform: scaleY(0.667);
    transition: transform 0.1s cubic-bezier(0, 0, 0.2, 1);
}
.ytp-progress-bar-container:hover #${TIMELINE_ID} {
    transform: none;
}
.ad-showing #${TIMELINE_ID} {
    display: none;
}
#${TIMELINE_ID} > div {
    position: absolute;
    height: 100%;
    min-width: 2px;
    opacity: 0.7;
}
`;

/** Marks the segments on the player's progress bar. Cheap to call repeatedly. */
export function renderTimeline(segments: readonly Segment[], duration: number): void {
    const existing = document.getElementById(TIMELINE_ID);
    if (segments.length === 0) {
        existing?.remove();
        return;
    }

    const bar = document.querySelector('#movie_player .ytp-progress-bar');
    if (!bar) return;

    const content = JSON.stringify([segments, duration]);
    if (existing?.parentElement === bar && existing.dataset.content === content) return;

    if (!document.getElementById(STYLE_ID)) {
        const style = document.createElement('style');
        style.id = STYLE_ID;
        style.textContent = STYLES;
        document.head.append(style);
    }

    const timeline = document.createElement('div');
    timeline.id = TIMELINE_ID;
    timeline.dataset.content = content;
    timeline.append(
        ...segments.map(({ toggle, start, end }) => {
            const marker = document.createElement('div');
            marker.style.left = `${(start / duration) * 100}%`;
            marker.style.width = `${((Math.min(end, duration) - start) / duration) * 100}%`;
            marker.style.background = SKIP_TOGGLES[toggle].color;
            return marker;
        }),
    );
    existing?.remove();
    bar.append(timeline);
}

export function removeTimeline(): void {
    document.getElementById(TIMELINE_ID)?.remove();
    document.getElementById(STYLE_ID)?.remove();
}
