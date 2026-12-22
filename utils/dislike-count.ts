import type { ContentScriptContext } from 'wxt/utils/content-script-context';
import { getWatchVideoId } from './playback';
import type { YoutubeToggles } from './youtube';

const API_URL = 'https://returnyoutubedislikeapi.com/votes';
const COUNT_ID = 'aqt-dislike-count';

/** Shows the estimated dislike count from Return YouTube Dislike in the dislike button. */
export class DislikeCount {
    private videoId: string | null = null;
    private dislikes: number | null = null;

    constructor(
        ctx: ContentScriptContext,
        private readonly getToggles: () => YoutubeToggles,
    ) {
        ctx.onInvalidated(unmount);
    }

    /** Fetches once per video; cheap to call repeatedly, because YouTube re-creates the button. */
    async update(): Promise<void> {
        if (!this.getToggles()['show-dislikes']) {
            unmount();
            return;
        }

        const videoId = getWatchVideoId();
        if (videoId !== this.videoId) {
            this.videoId = videoId;
            this.dislikes = null;
            unmount();
            const dislikes = videoId ? await fetchDislikes(videoId) : null;
            if (videoId !== this.videoId) return;
            this.dislikes = dislikes;
        }
        this.mount();
    }

    private mount(): void {
        // The attribute keeps the count out of the previous video's button while navigating.
        const button = document.querySelector<HTMLElement>(
            `ytd-watch-metadata[video-id="${this.videoId}"] dislike-button-view-model button`,
        );
        if (this.dislikes === null || !button || !this.getToggles()['show-dislikes']) return;
        if (button.querySelector(`#${COUNT_ID}`)) return;

        unmount();
        const count = document.createElement('span');
        count.id = COUNT_ID;
        count.textContent = new Intl.NumberFormat(document.documentElement.lang || undefined, {
            notation: 'compact',
        }).format(this.dislikes);
        count.title = 'Estimate by Return YouTube Dislike';
        count.style.marginInlineStart = '6px';
        // YouTube sizes this button for its icon alone.
        button.style.width = 'auto';
        button.append(count);
    }
}

export function parseDislikes(response: unknown): number | null {
    if (typeof response !== 'object' || response === null || !('dislikes' in response)) return null;
    const { dislikes } = response;
    return typeof dislikes === 'number' && dislikes >= 0 ? dislikes : null;
}

async function fetchDislikes(videoId: string): Promise<number | null> {
    try {
        const response = await fetch(`${API_URL}?${new URLSearchParams({ videoId })}`, {
            credentials: 'omit',
            referrerPolicy: 'no-referrer',
        });
        return response.ok ? parseDislikes(await response.json()) : null;
    } catch {
        return null;
    }
}

function unmount(): void {
    const count = document.getElementById(COUNT_ID);
    count?.closest('button')?.style.removeProperty('width');
    count?.remove();
}
