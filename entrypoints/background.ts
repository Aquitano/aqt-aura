import { migrateLegacyStorage } from '@/utils/legacy-storage';
import {
    currentLimits,
    findLimit,
    getDomainFromUrl,
    isOverLimit,
    recordUsage,
    timeLimitsItem,
    TRACKING_PERIOD_MINUTES,
    usageItem,
    type TimeLimit,
    type TrackingCursor,
    type UsageLedger,
} from '@/utils/time-limits';

const TRACKING_ALARM = 'track-usage';

// Session storage survives service worker restarts but not a browser restart, which is the lifetime we want.
// Only the background may touch it: content scripts are denied access to the session area.
const trackingCursorItem = storage.defineItem<TrackingCursor | null>('session:tracking_cursor', { fallback: null });

// No tracking state is kept in memory: an MV3 service worker can be stopped between any two events.
export default defineBackground(() => {
    let pending: Promise<void> = migrateLegacyStorage().catch((error) => {
        console.error('[AQT] Storage migration failed:', error);
    });

    // A tick still waiting in the queue reads the latest state when it runs, so bursts collapse into it.
    let tickQueued = false;
    const scheduleTick = () => {
        if (tickQueued) return;
        tickQueued = true;
        pending = pending
            .then(() => {
                tickQueued = false;
                return tick();
            })
            .catch((error) => {
                console.error('[AQT] Time tracking failed:', error);
            });
    };

    browser.tabs.onActivated.addListener(scheduleTick);
    browser.tabs.onUpdated.addListener((_tabId, { url, status, audible }) => {
        if (url || status || audible !== undefined) scheduleTick();
    });
    browser.windows.onFocusChanged.addListener(scheduleTick);
    browser.alarms.onAlarm.addListener((alarm) => {
        if (alarm.name === TRACKING_ALARM) scheduleTick();
    });
    timeLimitsItem.watch(scheduleTick);
    // Wakes the worker after a browser start, when the focused tab may already be on a limited site.
    browser.runtime.onStartup.addListener(scheduleTick);
    browser.runtime.onInstalled.addListener(() => {
        void restartYoutubeTabs();
        // Earlier versions registered a script here that no longer exists.
        void browser.scripting.unregisterContentScripts();
    });

    scheduleTick();
});

// Installing, updating or reloading the extension stops the script in open tabs, and the browser only
// injects the new one on the next page load. Until then every tweak would be missing.
async function restartYoutubeTabs(): Promise<void> {
    const tabs = await browser.tabs.query({ url: ['*://www.youtube.com/*', '*://m.youtube.com/*'], discarded: false });
    await Promise.allSettled(
        tabs.map(({ id }) =>
            id === undefined
                ? undefined
                : browser.scripting.executeScript({ target: { tabId: id }, files: ['/content-scripts/youtube.js'] }),
        ),
    );
}

async function tick(): Promise<void> {
    const now = Date.now();
    const [storedLimits, ledger, cursor] = await Promise.all([
        timeLimitsItem.getValue(),
        usageItem.getValue(),
        trackingCursorItem.getValue(),
    ]);
    const limits = currentLimits(storedLimits);

    const updated = recordUsage(ledger, cursor, now);
    if (!isSameLedger(updated, ledger)) {
        await usageItem.setValue(updated);
    }

    const domains = limits.length > 0 ? await getDomainsInUse(limits) : [];
    await trackingCursorItem.setValue(domains.length > 0 ? { at: now, domains } : null);
    await setTrackingAlarm(domains.length > 0);
    await blockTabs(limits, updated);
}

/** A site is in use while its tab has the focus or plays sound, in any window. */
async function getDomainsInUse(limits: readonly TimeLimit[]): Promise<string[]> {
    const [focusedTab, audibleTabs] = await Promise.all([getFocusedTab(), browser.tabs.query({ audible: true })]);
    const tabs = focusedTab ? [focusedTab, ...audibleTabs] : audibleTabs;
    return [...new Set(tabs.flatMap((tab) => findTabLimit(limits, tab)?.domain ?? []))];
}

// Replacing the page, unlike covering it, leaves nothing on the site that could be removed again.
async function blockTabs(limits: readonly TimeLimit[], ledger: UsageLedger): Promise<void> {
    if (!limits.some((limit) => isOverLimit(ledger, limit))) return;

    // A discarded tab loads its page again when it is opened, which leads back here.
    const tabs = await browser.tabs.query({ discarded: false });
    await Promise.allSettled(
        tabs.map((tab) => {
            const limit = findTabLimit(limits, tab);
            if (!limit || !isOverLimit(ledger, limit) || !tab.url || tab.id === undefined) return undefined;
            // Private tabs cannot show extension pages.
            if (tab.incognito) return browser.tabs.remove(tab.id);
            const url = `${browser.runtime.getURL('/blocked.html')}?${new URLSearchParams({ url: tab.url })}`;
            return browser.tabs.update(tab.id, { url });
        }),
    );
}

function findTabLimit(limits: readonly TimeLimit[], tab: Browser.tabs.Tab): TimeLimit | undefined {
    const domain = tab.url ? getDomainFromUrl(tab.url) : null;
    return domain ? findLimit(limits, domain) : undefined;
}

// The alarm fires as often as an idle worker is stopped, so a permanent one would keep it running all day.
async function setTrackingAlarm(enabled: boolean): Promise<void> {
    const alarm = await browser.alarms.get(TRACKING_ALARM);
    if (enabled && !alarm) {
        await browser.alarms.create(TRACKING_ALARM, { periodInMinutes: TRACKING_PERIOD_MINUTES });
    } else if (!enabled && alarm) {
        await browser.alarms.clear(TRACKING_ALARM);
    }
}

async function getFocusedTab(): Promise<Browser.tabs.Tab | undefined> {
    try {
        const focused = await browser.windows.getLastFocused();
        if (!focused.focused || focused.id === undefined) return undefined;

        const [tab] = await browser.tabs.query({ active: true, windowId: focused.id });
        return tab;
    } catch {
        // Rejects when no window is open (macOS keeps the browser running); that is "no focused tab",
        // and the cursor must still be cleared so the gap is not credited to the last site.
        return undefined;
    }
}

function isSameLedger(a: UsageLedger, b: UsageLedger): boolean {
    if (a.date !== b.date) return false;
    const keys = Object.keys(a.minutes);
    return keys.length === Object.keys(b.minutes).length && keys.every((key) => a.minutes[key] === b.minutes[key]);
}
