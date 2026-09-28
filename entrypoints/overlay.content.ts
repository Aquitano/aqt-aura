import { MediaSuppressor } from '@/utils/media-suppressor';

export default defineContentScript({
    matches: ['*://*/*'],
    cssInjectionMode: 'ui',

    async main(ctx) {
        let ui: Awaited<ReturnType<typeof createShadowRootUi>> | null = null;
        const suppressor = new MediaSuppressor();

        const mountOverlay = async () => {
            if (ui) return;

            ui = await createShadowRootUi(ctx, {
                name: 'aqt-overlay',
                position: 'modal',
                zIndex: 2147483647,
                onMount: (container) => {
                    container.append(buildOverlay());
                },
            });
            ui.mount();

            // The <div> alone enforces nothing: on YouTube etc. audio keeps playing
            // behind it and the element is trivially removed via devtools. Silence the
            // page and keep re-silencing it for as long as the limit is exceeded.
            suppressor.start();
        };

        const removeOverlay = () => {
            suppressor.stop();
            if (ui) {
                ui.remove();
                ui = null;
            }
        };

        browser.runtime.onMessage.addListener((message) => {
            if (message?.type === 'SHOW_BLOCK_OVERLAY') {
                void mountOverlay();
            } else if (message?.type === 'HIDE_BLOCK_OVERLAY') {
                removeOverlay();
            }
        });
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
