import './style.css';

export default defineContentScript({
    matches: ['*://*.amazon.com/*', '*://*.amazon.de/*', '*://*.primevideo.com/*'],
    runAt: 'document_idle',

    // The feature is the injected stylesheet; there is nothing to run.
    main() {},
});
