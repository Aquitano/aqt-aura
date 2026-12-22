/**
 * Pauses and mutes all <video>/<audio> on the page and keeps them suppressed
 * for as long as it is running. Pages that re-create or re-start media (YouTube,
 * SPAs) would otherwise keep playing audio behind a cosmetic overlay.
 */
export class MediaSuppressor {
    private observer: MutationObserver | null = null;
    private readonly mutedByUs = new Set<HTMLMediaElement>();
    private running = false;

    start(): void {
        if (this.running) return;
        this.running = true;

        this.suppressAll();

        // Capture-phase so we pause before the media actually starts producing sound.
        document.addEventListener('play', this.onPlay, true);

        this.observer = new MutationObserver(() => this.suppressAll());
        this.observer.observe(document.documentElement, { childList: true, subtree: true });
    }

    stop(): void {
        if (!this.running) return;
        this.running = false;

        document.removeEventListener('play', this.onPlay, true);
        this.observer?.disconnect();
        this.observer = null;

        for (const el of this.mutedByUs) {
            el.muted = false;
        }
        this.mutedByUs.clear();
    }

    private readonly onPlay = (event: Event): void => {
        const target = event.target;
        if (target instanceof HTMLMediaElement) {
            this.suppress(target);
        }
    };

    private suppressAll(): void {
        for (const el of document.querySelectorAll<HTMLMediaElement>('video, audio')) {
            this.suppress(el);
        }
    }

    private suppress(el: HTMLMediaElement): void {
        if (!el.paused) {
            el.pause();
        }
        if (!el.muted) {
            el.muted = true;
            this.mutedByUs.add(el);
        }
    }
}
