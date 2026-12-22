import { parseDomainInput, type TimeLimit } from './time-limits';

const OVERLAY_SCRIPT_ID = 'time-limit-overlay';
const OVERLAY_FILE = '/content-scripts/overlay.js';

/** Match patterns for the limited domains; `*.` also covers the bare domain. */
export function overlayMatches(limits: readonly TimeLimit[]): string[] {
    const domains = limits.flatMap(({ domain }) => parseDomainInput(domain) ?? []);
    return [...new Set(domains)].sort().map((domain) => `*://*.${domain}/*`);
}

/** Injects the overlay only on sites with a limit, so other tabs carry none of its cost. */
export async function syncOverlayRegistration(limits: readonly TimeLimit[]): Promise<void> {
    const matches = overlayMatches(limits);
    const [registered] = await browser.scripting.getRegisteredContentScripts({ ids: [OVERLAY_SCRIPT_ID] });
    const current = registered?.matches ?? [];
    if (current.length === matches.length && matches.every((match) => current.includes(match))) return;

    if (registered) await browser.scripting.unregisterContentScripts({ ids: [OVERLAY_SCRIPT_ID] });
    if (matches.length === 0) return;
    await browser.scripting.registerContentScripts([{ id: OVERLAY_SCRIPT_ID, js: [OVERLAY_FILE], matches }]);

    // Registration only affects future page loads. Open tabs of newly limited sites need the script now;
    // tabs that already run it watch storage themselves.
    const added = matches.filter((match) => !current.includes(match));
    if (added.length === 0) return;
    const tabs = await browser.tabs.query({ url: added });
    await Promise.allSettled(
        tabs.map(({ id }) =>
            id === undefined
                ? undefined
                : browser.scripting.executeScript({ target: { tabId: id }, files: [OVERLAY_FILE] }),
        ),
    );
}
