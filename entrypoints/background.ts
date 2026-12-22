import { migrateLegacyStorage } from '@/utils/legacy-storage';
import { syncOverlayRegistration } from '@/utils/overlay-registration';
import {
    findLimit,
    getDomainFromUrl,
    recordUsage,
    timeLimitsItem,
    TRACKING_PERIOD_MINUTES,
    usageItem,
    type TrackingCursor,
    type UsageLedger,
} from '@/utils/time-limits';

const TRACKING_ALARM = 'track-usage';

// Session storage survives service worker restarts but not a browser restart, which is the lifetime we want.
// Only the background may touch it: content scripts are denied access to the session area.
const trackingCursorItem = storage.defineItem<TrackingCursor | null>('session:tracking_cursor', { fallback: null });

// Usage is recorded here and enforced by the overlay content script, which watches the same storage items.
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
    browser.tabs.onUpdated.addListener((_tabId, changeInfo, tab) => {
        if (tab.active && (changeInfo.url || changeInfo.status === 'complete')) scheduleTick();
    });
    browser.windows.onFocusChanged.addListener(scheduleTick);
    browser.alarms.onAlarm.addListener((alarm) => {
        if (alarm.name === TRACKING_ALARM) scheduleTick();
    });
    timeLimitsItem.watch(scheduleTick);
    // Wakes the worker after a browser start, when the focused tab may already be on a limited site.
    browser.runtime.onStartup.addListener(scheduleTick);
    browser.runtime.onInstalled.addListener(() => void restartYoutubeTabs());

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
    const [limits, ledger, cursor, url] = await Promise.all([
        timeLimitsItem.getValue(),
        usageItem.getValue(),
        trackingCursorItem.getValue(),
        getFocusedTabUrl(),
    ]);

    const updated = recordUsage(ledger, cursor, now);
    if (!isSameLedger(updated, ledger)) {
        await usageItem.setValue(updated);
    }

    const hostname = url ? getDomainFromUrl(url) : null;
    const limit = hostname ? findLimit(limits, hostname) : undefined;
    await trackingCursorItem.setValue(limit ? { at: now, domain: limit.domain } : null);
    await setTrackingAlarm(limit !== undefined);
    await syncOverlayRegistration(limits);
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

async function getFocusedTabUrl(): Promise<string | undefined> {
    try {
        const focused = await browser.windows.getLastFocused();
        if (!focused.focused || focused.id === undefined) return undefined;

        const [tab] = await browser.tabs.query({ active: true, windowId: focused.id });
        return tab?.url;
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
