import { MediaSuppressor } from '@/utils/media-suppressor';
import { findLimit, isOverLimit, normalizeDomain, timeLimitsItem, usageItem } from '@/utils/time-limits';

export default defineContentScript({
    matches: ['*://*/*'],
    // Registered by the background for limited sites only; see utils/overlay-registration.ts.
    registration: 'runtime',

    async main(ctx) {
        const hostname = normalizeDomain(location.hostname);
        const suppressor = new MediaSuppressor();
        let ui: ShadowRootContentScriptUi<void> | null = null;
        let blocked = false;

        const setBlocked = async (next: boolean) => {
            if (next === blocked) return;
            blocked = next;

            if (!blocked) {
                suppressor.stop();
                ui?.remove();
                ui = null;
                return;
            }

            const created = await createShadowRootUi(ctx, {
                name: 'aqt-overlay',
                position: 'modal',
                zIndex: 2147483647,
                onMount: (container) => {
                    container.append(buildOverlay());
                },
            });
            // The limit may have been lifted, or re-applied, while the UI was being created.
            if (!blocked || ui) return;

            // A player in fullscreen would cover the overlay.
            if (document.fullscreenElement) void document.exitFullscreen();
            ui = created;
            ui.mount();

            // The <div> alone enforces nothing: on YouTube etc. audio keeps playing
            // behind it and the element is trivially removed via devtools. Silence the
            // page and keep re-silencing it for as long as the limit is exceeded.
            suppressor.start();
        };

        // Watchers are attached before the first read so a write that lands during startup is not missed;
        // every change re-reads both items and results of superseded reads are dropped.
        let latestRead = 0;
        const update = async () => {
            const read = ++latestRead;
            const [limits, usage] = await Promise.all([timeLimitsItem.getValue(), usageItem.getValue()]);
            if (read !== latestRead) return;

            const limit = findLimit(limits, hostname);
            await setBlocked(limit !== undefined && isOverLimit(usage, limit));
        };

        const unwatchLimits = timeLimitsItem.watch(() => void update());
        const unwatchUsage = usageItem.watch(() => void update());

        ctx.onInvalidated(() => {
            unwatchLimits();
            unwatchUsage();
            suppressor.stop();
        });

        await update();
    },
});

function buildOverlay(): HTMLElement {
    const backdrop = document.createElement('div');
    Object.assign(backdrop.style, {
        position: 'fixed',
        top: '0',
        left: '0',
        width: '100vw',
        height: '100vh',
        backgroundColor: 'rgba(0, 0, 0, 0.95)',
        zIndex: '2147483647',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        color: 'white',
        fontFamily: 'Inter, system-ui, sans-serif',
        pointerEvents: 'all',
    });

    const card = document.createElement('div');
    Object.assign(card.style, {
        backgroundColor: '#1a1a1a',
        padding: '2rem',
        borderRadius: '16px',
        textAlign: 'center',
        border: '1px solid #333',
        maxWidth: '400px',
        boxShadow: '0 4px 24px rgba(0,0,0,0.5)',
    });

    const heading = document.createElement('h1');
    heading.textContent = 'Time Limit Exceeded';
    Object.assign(heading.style, { margin: '0 0 1rem 0', fontSize: '24px', fontWeight: '600' });

    const message = document.createElement('p');
    message.textContent = "You've reached your daily limit for this website. Time to get back to what matters.";
    Object.assign(message.style, { margin: '0 0 2rem 0', color: '#888', lineHeight: '1.5' });

    const back = document.createElement('button');
    back.type = 'button';
    back.textContent = 'Go Back / Close';
    Object.assign(back.style, {
        backgroundColor: '#fff',
        color: '#000',
        border: 'none',
        padding: '10px 20px',
        borderRadius: '8px',
        fontWeight: '600',
        cursor: 'pointer',
        fontSize: '14px',
        transition: 'opacity 0.2s',
    });
    back.addEventListener('click', () => {
        globalThis.history.back();
        setTimeout(() => globalThis.close(), 100);
    });

    card.append(heading, message, back);
    backdrop.append(card);
    return backdrop;
}
