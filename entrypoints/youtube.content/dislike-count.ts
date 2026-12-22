import type { ContentScriptContext } from 'wxt/utils/content-script-context';
import { getWatchVideoId } from '@/utils/playback';
import type { YoutubeToggles } from '@/utils/youtube';

export interface Votes {
    readonly likes: number;
    readonly dislikes: number;
}

const API_URL = 'https://returnyoutubedislikeapi.com/votes';
const COUNT_ID = 'aqt-dislike-count';
const BAR_ID = 'aqt-like-ratio';

/** Shows the estimated votes from Return YouTube Dislike: a count in the dislike button, a ratio bar below it. */
export class DislikeCount {
    private videoId: string | null = null;
    private votes: Votes | null = null;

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
            this.votes = null;
            unmount();
            const votes = videoId ? await fetchVotes(videoId) : null;
            if (videoId !== this.videoId) return;
            this.votes = votes;
        }
        this.mount();
    }

    private mount(): void {
        if (!this.votes || !this.getToggles()['show-dislikes']) return;
        // The attribute keeps the votes out of the previous video's buttons while navigating.
        const buttons = document.querySelector<HTMLElement>(
            `ytd-watch-metadata[video-id="${this.videoId}"] segmented-like-dislike-button-view-model`,
        );
        const dislikeButton = buttons?.querySelector<HTMLElement>('dislike-button-view-model button');
        if (!buttons || !dislikeButton) return;
        if (dislikeButton.querySelector(`#${COUNT_ID}`) && buttons.querySelector(`#${BAR_ID}`)) return;

        unmount();
        // YouTube sizes this button for its icon alone.
        dislikeButton.style.width = 'auto';
        dislikeButton.append(buildCount(this.votes));
        buttons.append(buildRatioBar(this.votes));
    }
}

export function parseVotes(response: unknown): Votes | null {
    if (typeof response !== 'object' || response === null) return null;
    if (!('likes' in response) || !('dislikes' in response)) return null;
    const { likes, dislikes } = response;
    if (typeof likes !== 'number' || typeof dislikes !== 'number' || likes < 0 || dislikes < 0) return null;
    return { likes, dislikes };
}

async function fetchVotes(videoId: string): Promise<Votes | null> {
    try {
        const response = await fetch(`${API_URL}?${new URLSearchParams({ videoId })}`, {
            credentials: 'omit',
            referrerPolicy: 'no-referrer',
        });
        return response.ok ? parseVotes(await response.json()) : null;
    } catch {
        return null;
    }
}

function buildCount({ dislikes }: Votes): HTMLElement {
    const count = document.createElement('span');
    count.id = COUNT_ID;
    count.textContent = formatCompact(dislikes);
    count.title = 'Estimate by Return YouTube Dislike';
    count.style.marginInlineStart = '6px';
    return count;
}

function buildRatioBar({ likes, dislikes }: Votes): HTMLElement {
    const total = likes + dislikes;
    const share = total === 0 ? 0 : (likes / total) * 100;
    const bar = document.createElement('div');
    bar.id = BAR_ID;
    bar.title = `${share.toFixed(1)}% likes (estimate by Return YouTube Dislike)`;
    Object.assign(bar.style, {
        position: 'absolute',
        insetInline: '8px',
        bottom: '-5px',
        height: '2px',
        borderRadius: '2px',
        color: 'var(--yt-sys-color-baseline--text-primary, var(--yt-spec-text-primary, currentColor))',
        background: `linear-gradient(to right, currentColor ${share}%, color-mix(in srgb, currentColor 35%, transparent) ${share}%)`,
    });
    return bar;
}

function formatCompact(value: number): string {
    return new Intl.NumberFormat(document.documentElement.lang || undefined, { notation: 'compact' }).format(value);
}

function unmount(): void {
    const count = document.getElementById(COUNT_ID);
    count?.closest('button')?.style.removeProperty('width');
    count?.remove();
    document.getElementById(BAR_ID)?.remove();
}
