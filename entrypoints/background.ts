import { migrateLegacyStorage, timeLimitsItem, trackingCursorItem, usageItem } from '@/utils/storage';
import {
    findLimit,
    getDomainFromUrl,
    recordUsage,
    TRACKING_PERIOD_MINUTES,
    type UsageLedger,
} from '@/utils/time-limits';

const TRACKING_ALARM = 'track-usage';

// Usage is recorded here and enforced by the overlay content script, which watches the same storage items.
// Nothing is kept in memory: an MV3 service worker can be stopped between any two events.
export default defineBackground(() => {
    let pending: Promise<void> = migrateLegacyStorage().catch((error) => {
        console.error('[AQT] Storage migration failed:', error);
    });

    const scheduleTick = () => {
        pending = pending.then(tick).catch((error) => {
            console.error('[AQT] Time tracking failed:', error);
        });
    };

    browser.tabs.onActivated.addListener(scheduleTick);
    browser.tabs.onUpdated.addListener((_tabId, changeInfo) => {
        if (changeInfo.url || changeInfo.status === 'complete') scheduleTick();
    });
    browser.windows.onFocusChanged.addListener(scheduleTick);
    browser.alarms.onAlarm.addListener((alarm) => {
        if (alarm.name === TRACKING_ALARM) scheduleTick();
    });
    timeLimitsItem.watch(scheduleTick);

    void browser.alarms.get(TRACKING_ALARM).then((alarm) => {
        if (!alarm) browser.alarms.create(TRACKING_ALARM, { periodInMinutes: TRACKING_PERIOD_MINUTES });
    });
    scheduleTick();
});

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
}

async function getFocusedTabUrl(): Promise<string | undefined> {
    const focused = await browser.windows.getLastFocused();
    if (!focused.focused || focused.id === undefined) return undefined;

    const [tab] = await browser.tabs.query({ active: true, windowId: focused.id });
    return tab?.url;
}

function isSameLedger(a: UsageLedger, b: UsageLedger): boolean {
    if (a.date !== b.date) return false;
    const keys = Object.keys(a.minutes);
    return keys.length === Object.keys(b.minutes).length && keys.every((key) => a.minutes[key] === b.minutes[key]);
}
