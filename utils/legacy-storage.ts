import { localDateKey, timeLimitsItem, usageItem, type TimeLimit } from './time-limits';
import { youtubeTogglesItem } from './youtube';

// Earlier builds wrote these raw browser.storage keys. The time-limit keys carried a literal "local:"
// prefix, so WXT addresses them as "local:local:...".
const LEGACY_YOUTUBE_ELEMENTS = 'local:youtube_elements';
const LEGACY_TIME_LIMITS = 'local:local:time_limits';
const LEGACY_DAILY_USAGE = 'local:local:daily_usage';
const LEGACY_RESET_DATE = 'local:local:last_reset_date';

export async function migrateLegacyStorage(): Promise<void> {
    await migrateLegacyKeys();
    await migrateRelatedTabsToggle();
}

// Two toggles hid the same related-video tabs; only video-tabs remains.
async function migrateRelatedTabsToggle(): Promise<void> {
    const stored: Record<string, boolean | undefined> = await youtubeTogglesItem.getValue();
    const { 'video-related-categories': enabled, ...toggles } = stored;
    if (enabled === undefined) return;
    await youtubeTogglesItem.setValue(enabled ? { ...toggles, 'video-tabs': true } : toggles);
}

async function migrateLegacyKeys(): Promise<void> {
    const [elements, limits, usage, resetDate] = await Promise.all([
        storage.getItem<unknown>(LEGACY_YOUTUBE_ELEMENTS),
        storage.getItem<unknown>(LEGACY_TIME_LIMITS),
        storage.getItem<unknown>(LEGACY_DAILY_USAGE),
        storage.getItem<unknown>(LEGACY_RESET_DATE),
    ]);

    if (elements === null && limits === null && usage === null && resetDate === null) return;

    if (Array.isArray(elements)) {
        await youtubeTogglesItem.setValue(togglesFromLegacyElements(elements));
    }
    if (Array.isArray(limits)) {
        await timeLimitsItem.setValue(limits as TimeLimit[]);
    }
    // The old reset date was a locale-formatted string, so it can only be matched against today's.
    if (isNumberRecord(usage) && resetDate === new Date().toLocaleDateString()) {
        await usageItem.setValue({ date: localDateKey(), minutes: usage });
    }

    await storage.removeItems([LEGACY_YOUTUBE_ELEMENTS, LEGACY_TIME_LIMITS, LEGACY_DAILY_USAGE, LEGACY_RESET_DATE]);
}

export function togglesFromLegacyElements(elements: readonly unknown[]): Record<string, boolean> {
    const toggles: Record<string, boolean> = {};
    for (const element of elements) {
        if (typeof element !== 'object' || element === null) continue;
        const { id, checked } = element as { id?: unknown; checked?: unknown };
        if (typeof id === 'string' && checked === true) {
            toggles[id] = true;
        }
    }
    return toggles;
}

function isNumberRecord(value: unknown): value is Record<string, number> {
    return (
        typeof value === 'object' &&
        value !== null &&
        !Array.isArray(value) &&
        Object.values(value).every((v) => typeof v === 'number' && Number.isFinite(v))
    );
}
