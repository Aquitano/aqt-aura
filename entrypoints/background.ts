import { migrateLegacyStorage } from '@/utils/legacy-storage';
import {
    currentLimits,
    findLimits,
    getDomainFromUrl,
    isOverLimit,
    recordUsage,
    timeLimitsItem,
    TRACKING_PERIOD_MINUTES,
    usageItem,
    usedMinutes,
    type TimeLimit,
    type TrackingCursor,
    type UsageLedger,
} from '@/utils/time-limits';

const TRACKING_ALARM = 'track-usage';
const DEADLINE_ALARM = 'limit-reached';

// Session storage survives service worker restarts but not a browser restart, which is the lifetime we want.
// Only the background may touch it: content scripts are denied access to the session area.
const trackingCursorItem = storage.defineItem<TrackingCursor | null>('session:tracking_cursor', { fallback: null });

// Storage and alarms survive MV3 worker restarts. The short timer only improves precision.
export default defineBackground(() => {
    let pending: Promise<void> = migrateLegacyStorage().catch((error) => {
        console.error('[AQT] Storage migration failed:', error);
    });

    // A tick still waiting in the queue reads the latest state when it runs, so bursts collapse into it.
    let tickQueued = false;
    let tickAgain = false;
    let deadlineTimer: ReturnType<typeof setTimeout> | undefined;
    const scheduleTick = () => {
        if (tickQueued) {
            // Keep at most one fresh pass behind the current one. The old implementation cleared
            // tickQueued before awaiting tick(), so tab update bursts built an unbounded promise queue.
            tickAgain = true;
            return;
        }
        tickQueued = true;
        pending = pending
            .then(async () => {
                const deadline = await tick();
                clearTimeout(deadlineTimer);
                if (deadline !== undefined) deadlineTimer = setTimeout(scheduleTick, deadline - Date.now());
            })
            .catch((error: unknown) => {
                // Closing the last window also removes tabs after Chrome stops accepting API calls.
                if (error instanceof Error && error.message === 'The browser is shutting down.') return;
                console.error('[AQT] Time tracking failed:', error);
            })
            .finally(() => {
                tickQueued = false;
                if (tickAgain) {
                    tickAgain = false;
                    scheduleTick();
                }
            });
    };

    browser.tabs.onActivated.addListener(scheduleTick);
    // Closing a background tab that was playing sound does not activate another tab.
    browser.tabs.onRemoved.addListener(scheduleTick);
    browser.tabs.onUpdated.addListener((_tabId, { url, audible }) => {
        if (url || audible !== undefined) scheduleTick();
    });
    browser.windows.onFocusChanged.addListener(scheduleTick);
    browser.alarms.onAlarm.addListener((alarm) => {
        if (alarm.name === TRACKING_ALARM || alarm.name === DEADLINE_ALARM) scheduleTick();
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

async function tick(): Promise<number | undefined> {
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

    const active = limits.length > 0 ? await getLimitsInUse(limits) : [];
    const domains = [...new Set(active.map(({ domain }) => domain))];
    const remaining = Math.min(
        ...active.map(({ domain, minutes }) => minutes - usedMinutes(updated, domain)).filter((left) => left > 0),
    );
    const deadline = Number.isFinite(remaining) ? now + Math.round(remaining * 60_000) : undefined;
    await trackingCursorItem.setValue(domains.length > 0 ? { at: now, domains } : null);
    await setTrackingAlarms(domains.length > 0, deadline);
    await blockTabs(limits, updated);

    // Packaged Chrome extensions can have short alarms delayed to 30 seconds.
    if (remaining <= TRACKING_PERIOD_MINUTES) return deadline;
}

/** A site is in use while its tab has the focus or plays sound, in any window. */
async function getLimitsInUse(limits: readonly TimeLimit[]): Promise<TimeLimit[]> {
    const [focusedTab, audibleTabs] = await Promise.all([getFocusedTab(), browser.tabs.query({ audible: true })]);
    const tabs = focusedTab ? [focusedTab, ...audibleTabs] : audibleTabs;
    return tabs.flatMap((tab) => findTabLimits(limits, tab));
}

// Replacing the page, unlike covering it, leaves nothing on the site that could be removed again.
async function blockTabs(limits: readonly TimeLimit[], ledger: UsageLedger): Promise<void> {
    const used = limits.filter((limit) => isOverLimit(ledger, limit));
    if (used.length === 0) return;

    // A discarded tab loads its page again when it is opened, which leads back here.
    const tabs = await browser.tabs.query({ discarded: false });
    await Promise.allSettled(
        tabs.map((tab) => {
            if (!tab.url || tab.id === undefined || findTabLimits(used, tab).length === 0) return undefined;
            // Private tabs cannot show extension pages.
            if (tab.incognito) return browser.tabs.remove(tab.id);
            const url = `${browser.runtime.getURL('/blocked.html')}?${new URLSearchParams({ url: tab.url })}`;
            return browser.tabs.update(tab.id, { url });
        }),
    );
}

function findTabLimits(limits: readonly TimeLimit[], tab: Browser.tabs.Tab): TimeLimit[] {
    const domain = tab.url ? getDomainFromUrl(tab.url) : null;
    return domain ? findLimits(limits, domain) : [];
}

// The alarm fires as often as an idle worker is stopped, so a permanent one would keep it running all day.
async function setTrackingAlarms(enabled: boolean, deadline: number | undefined): Promise<void> {
    const alarms = await browser.alarms.getAll();
    const alarm = alarms.find(({ name }) => name === TRACKING_ALARM);
    if (enabled && !alarm) {
        await browser.alarms.create(TRACKING_ALARM, { periodInMinutes: TRACKING_PERIOD_MINUTES });
    } else if (!enabled && alarm) {
        await browser.alarms.clear(TRACKING_ALARM);
    }

    // Set the absolute deadline early so it can wake a stopped worker between periodic checks.
    const expiry = alarms.find(({ name }) => name === DEADLINE_ALARM);
    if (deadline === undefined) {
        if (expiry) await browser.alarms.clear(DEADLINE_ALARM);
    } else if (expiry?.scheduledTime !== deadline) {
        await browser.alarms.create(DEADLINE_ALARM, { when: deadline });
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
