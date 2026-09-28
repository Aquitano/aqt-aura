import { DEFAULT_GOODLIB_SETTINGS, type GoodlibSettings } from './goodreads';
import { DEFAULT_PLAYBACK_SPEED } from './playback';
import { localDateKey, type TimeLimit, type TrackingCursor, type UsageLedger } from './time-limits';

/** Enabled YouTube tweaks by element id; absent means off. */
export type YoutubeToggles = Record<string, boolean>;

export const youtubeTogglesItem = storage.defineItem<YoutubeToggles>('local:youtube_toggles', { fallback: {} });

export const playbackSpeedItem = storage.defineItem<number>('local:youtube_playback_speed', {
    fallback: DEFAULT_PLAYBACK_SPEED,
});

export const timeLimitsItem = storage.defineItem<TimeLimit[]>('local:time_limits', { fallback: [] });

export const usageItem = storage.defineItem<UsageLedger>('local:usage_today', {
    fallback: { date: '', minutes: {} },
});

// Session storage survives service worker restarts but not a browser restart, which is the lifetime we want.
export const trackingCursorItem = storage.defineItem<TrackingCursor | null>('session:tracking_cursor', {
    fallback: null,
});

export const goodlibSettingsItem = storage.defineItem<GoodlibSettings>('local:goodlib_settings', {
    fallback: DEFAULT_GOODLIB_SETTINGS,
});

export const blinkistAutosaveItem = storage.defineItem<boolean>('local:blinkist_autosave_enabled', {
    fallback: false,
});

// Earlier builds wrote these raw browser.storage keys. The time-limit keys carried a literal "local:"
// prefix, so WXT addresses them as "local:local:...".
const LEGACY_YOUTUBE_ELEMENTS = 'local:youtube_elements';
const LEGACY_TIME_LIMITS = 'local:local:time_limits';
const LEGACY_DAILY_USAGE = 'local:local:daily_usage';
const LEGACY_RESET_DATE = 'local:local:last_reset_date';

export async function migrateLegacyStorage(): Promise<void> {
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

export function togglesFromLegacyElements(elements: readonly unknown[]): YoutubeToggles {
    const toggles: YoutubeToggles = {};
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
