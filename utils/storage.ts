import type { YoutubeElement } from './youtube';
import { localDateKey, type TimeLimit, type TrackingCursor, type UsageLedger } from './time-limits';

export const timeLimitsItem = storage.defineItem<TimeLimit[]>('local:time_limits', { fallback: [] });

export const usageItem = storage.defineItem<UsageLedger>('local:usage_today', {
    fallback: { date: '', minutes: {} },
});

// Session storage survives service worker restarts but not a browser restart, which is the lifetime we want.
export const trackingCursorItem = storage.defineItem<TrackingCursor | null>('session:tracking_cursor', {
    fallback: null,
});

// Earlier builds wrote these raw browser.storage keys. The time-limit keys carried a literal "local:"
// prefix, so WXT addresses them as "local:local:...".
const LEGACY_TIME_LIMITS = 'local:local:time_limits';
const LEGACY_DAILY_USAGE = 'local:local:daily_usage';
const LEGACY_RESET_DATE = 'local:local:last_reset_date';

export async function migrateLegacyStorage(): Promise<void> {
    const [limits, usage, resetDate] = await Promise.all([
        storage.getItem<unknown>(LEGACY_TIME_LIMITS),
        storage.getItem<unknown>(LEGACY_DAILY_USAGE),
        storage.getItem<unknown>(LEGACY_RESET_DATE),
    ]);

    if (limits === null && usage === null && resetDate === null) return;

    if (Array.isArray(limits)) {
        await timeLimitsItem.setValue(limits as TimeLimit[]);
    }
    // The old reset date was a locale-formatted string, so it can only be matched against today's.
    if (isNumberRecord(usage) && resetDate === new Date().toLocaleDateString()) {
        await usageItem.setValue({ date: localDateKey(), minutes: usage });
    }

    await storage.removeItems([LEGACY_TIME_LIMITS, LEGACY_DAILY_USAGE, LEGACY_RESET_DATE]);
}

function isNumberRecord(value: unknown): value is Record<string, number> {
    return (
        typeof value === 'object' &&
        value !== null &&
        !Array.isArray(value) &&
        Object.values(value).every((v) => typeof v === 'number' && Number.isFinite(v))
    );
}

interface StoredElementShape {
    id: string;
    checked?: unknown;
}

function isValidStoredElement(value: unknown): value is StoredElementShape {
    return (
        typeof value === 'object' &&
        value !== null &&
        'id' in value &&
        typeof (value as Record<string, unknown>).id === 'string'
    );
}

function parseStoredElements(stored: unknown): Map<string, StoredElementShape> {
    const byId = new Map<string, StoredElementShape>();

    if (!Array.isArray(stored)) {
        return byId;
    }

    for (const item of stored) {
        if (isValidStoredElement(item)) {
            byId.set(item.id, item);
        }
    }

    return byId;
}

export function mergeWithDefaults(defaults: readonly YoutubeElement[], stored: unknown): YoutubeElement[] {
    const storedElements = parseStoredElements(stored);

    return defaults.map((defaultElement) => {
        const storedElement = storedElements.get(defaultElement.id);

        if (storedElement) {
            return {
                ...defaultElement,
                checked: Boolean(storedElement.checked),
            };
        }

        return { ...defaultElement };
    });
}
