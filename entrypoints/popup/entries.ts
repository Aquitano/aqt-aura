import { blinkistAutosaveItem, getBlinkistBooksIndex } from '@/utils/blinkist';
import { getEnabledSources, goodlibSettingsItem, mergeSettings, SOURCE_KEYS, SOURCE_META } from '@/utils/goodreads';
import { formatPlaybackSpeed, playbackSpeedItem } from '@/utils/playback';
import { currentLimits, timeLimitsItem } from '@/utils/time-limits';
import { YOUTUBE_CATEGORIES, YOUTUBE_ELEMENTS, youtubeTogglesItem } from '@/utils/youtube';
import Fuse from 'fuse.js';
import { useEffect, useState, type ComponentType } from 'react';
import { BlinkistScreen } from './components/BlinkistScreen';
import { GoodreadsScreen } from './components/GoodreadsScreen';
import { SpeedScreen } from './components/SpeedScreen';
import { TimeLimitScreen } from './components/TimeLimitScreen';
import { useStorageItem } from './hooks/useStorageItem';

/** The stored values the entries show and change, each as `[value, update, loaded]`. */
export function useSettings() {
    const stored = {
        youtube: useStorageItem(youtubeTogglesItem),
        goodlib: useStorageItem(goodlibSettingsItem),
        autosave: useStorageItem(blinkistAutosaveItem),
        speed: useStorageItem(playbackSpeedItem),
        limits: useStorageItem(timeLimitsItem),
    };
    const [bookCount, setBookCount] = useState<number | null>(null);

    useEffect(() => {
        void getBlinkistBooksIndex().then((books) => setBookCount(books.length));
    }, []);

    // Toggling before the stored value has arrived would overwrite it.
    const loaded = Object.values(stored).every(([, , itemLoaded]) => itemLoaded);
    return { ...stored, bookCount, loaded };
}

type Settings = ReturnType<typeof useSettings>;

interface BaseEntry {
    readonly id: string;
    readonly label: string;
    readonly group: string;
    /** Extra words the row can be found by. */
    readonly keywords: string;
}

export interface ScreenEntry extends BaseEntry {
    readonly Screen: ComponentType<{ readonly onBack: () => void }>;
    /** Short summary at the end of the row. */
    readonly status: (settings: Settings) => string;
}

export interface ToggleEntry extends BaseEntry {
    readonly isOn: (settings: Settings) => boolean;
    readonly toggle: (settings: Settings) => void;
}

/** One row of the settings list: opens a feature screen or flips a setting. */
export type Entry = ScreenEntry | ToggleEntry;

export function count(amount: number, noun: string): string {
    return `${amount} ${noun}${amount === 1 ? '' : 's'}`;
}

const FEATURES: readonly ScreenEntry[] = [
    {
        id: 'screen:speed',
        label: 'Playback speed',
        group: 'Features',
        keywords: 'playback speed YouTube default rate faster slower',
        Screen: SpeedScreen,
        status: ({ speed: [speed] }) => formatPlaybackSpeed(speed),
    },
    {
        id: 'screen:timelimits',
        label: 'Time limits',
        group: 'Features',
        keywords: 'time limits daily minutes budget block site domain usage',
        Screen: TimeLimitScreen,
        status: ({ limits: [stored] }) => {
            const sites = currentLimits(stored).length;
            return sites > 0 ? count(sites, 'site') : 'None set';
        },
    },
    {
        id: 'screen:goodreads',
        label: 'Book search',
        group: 'Features',
        keywords: 'book search Goodreads Hardcover StoryGraph sources custom domains',
        Screen: GoodreadsScreen,
        status: ({ goodlib: [stored] }) => count(getEnabledSources(mergeSettings(stored)).length, 'source'),
    },
    {
        id: 'screen:blinkist',
        label: 'Blinkist library',
        group: 'Features',
        keywords: 'Blinkist library books summaries read export delete',
        Screen: BlinkistScreen,
        status: ({ bookCount }) => (bookCount === null ? '' : count(bookCount, 'book')),
    },
];

const YOUTUBE: readonly ToggleEntry[] = YOUTUBE_CATEGORIES.flatMap((category) =>
    YOUTUBE_ELEMENTS.filter((element) => element.category === category).map(({ id, label }) => ({
        id: `youtube:${id}`,
        label,
        group: `YouTube · ${category}`,
        keywords: id,
        isOn: ({ youtube: [toggles] }) => toggles[id] === true,
        toggle: ({ youtube: [, update] }) =>
            update(({ [id]: wasOn, ...rest }) => (wasOn ? rest : { ...rest, [id]: true })),
    })),
);

const BOOK_SOURCES: readonly ToggleEntry[] = SOURCE_KEYS.map((source) => {
    const key = `${source}Enabled` as const;
    return {
        id: `bookSource:${source}`,
        label: SOURCE_META[source].name,
        group: 'Book search',
        keywords: '',
        isOn: ({ goodlib: [stored] }) => mergeSettings(stored)[key],
        toggle: ({ goodlib: [, update] }) => update((stored) => ({ ...stored, [key]: !mergeSettings(stored)[key] })),
    };
});

const BLINKIST_AUTOSAVE: ToggleEntry = {
    id: 'blinkist:autosave',
    label: 'Auto-save summaries',
    group: 'Blinkist',
    keywords: 'autosave library books',
    isOn: ({ autosave: [enabled] }) => enabled,
    toggle: ({ autosave: [, update] }) => update((enabled) => !enabled),
};

export const ENTRIES: readonly Entry[] = [...FEATURES, ...YOUTUBE, ...BOOK_SOURCES, BLINKIST_AUTOSAVE];

const fuse = new Fuse(ENTRIES, {
    keys: [
        { name: 'label', weight: 10 },
        { name: 'group', weight: 1 },
        { name: 'keywords', weight: 1 },
    ],
    useTokenSearch: true,
    tokenMatch: 'all',
    threshold: 0.3,
    ignoreLocation: true,
});

/** Entries matching every word of the query, best match first. */
export function searchEntries(query: string): Entry[] {
    return fuse.search(query).map((result) => result.item);
}
