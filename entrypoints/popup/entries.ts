import { SOURCE_KEYS, type SourceKey } from '@/utils/goodreads';
import { YOUTUBE_CATEGORIES, YOUTUBE_ELEMENTS } from '@/utils/youtube';
import Fuse from 'fuse.js';

export type FeatureScreen = 'speed' | 'timelimits' | 'goodreads' | 'blinkist';

export type EntryTarget =
    | { readonly kind: 'screen'; readonly screen: FeatureScreen }
    | { readonly kind: 'youtube'; readonly elementId: string }
    | { readonly kind: 'bookSource'; readonly source: SourceKey }
    | { readonly kind: 'blinkistAutosave' };

/** One row of the settings list: opens a feature screen or flips a setting. */
export interface Entry {
    readonly id: string;
    readonly label: string;
    readonly group: string;
    /** Extra words the row can be found by. */
    readonly keywords: string;
    readonly target: EntryTarget;
}

export const SOURCE_LABELS: Readonly<Record<SourceKey, string>> = {
    zlib: 'Z-Library',
    anna: "Anna's Archive",
    gutenberg: 'Project Gutenberg',
};

const FEATURES: readonly Entry[] = [
    {
        id: 'screen:speed',
        label: 'Playback speed',
        group: 'Features',
        keywords: 'playback speed YouTube default rate faster slower',
        target: { kind: 'screen', screen: 'speed' },
    },
    {
        id: 'screen:timelimits',
        label: 'Time limits',
        group: 'Features',
        keywords: 'time limits daily minutes budget block site domain usage',
        target: { kind: 'screen', screen: 'timelimits' },
    },
    {
        id: 'screen:goodreads',
        label: 'Book search',
        group: 'Features',
        keywords: 'book search Goodreads Hardcover StoryGraph sources custom domains',
        target: { kind: 'screen', screen: 'goodreads' },
    },
    {
        id: 'screen:blinkist',
        label: 'Blinkist library',
        group: 'Features',
        keywords: 'Blinkist library books summaries read export delete',
        target: { kind: 'screen', screen: 'blinkist' },
    },
];

const YOUTUBE: readonly Entry[] = YOUTUBE_CATEGORIES.flatMap((category) =>
    YOUTUBE_ELEMENTS.filter((element) => element.category === category).map((element) => ({
        id: `youtube:${element.id}`,
        label: element.label,
        group: `YouTube · ${category}`,
        keywords: `hide ${element.id}`,
        target: { kind: 'youtube', elementId: element.id },
    })),
);

const BOOK_SOURCES: readonly Entry[] = SOURCE_KEYS.map((source) => ({
    id: `bookSource:${source}`,
    label: SOURCE_LABELS[source],
    group: 'Book search',
    keywords: 'Goodreads Hardcover StoryGraph source',
    target: { kind: 'bookSource', source },
}));

const BLINKIST_AUTOSAVE: Entry = {
    id: 'blinkist:autosave',
    label: 'Auto-save summaries',
    group: 'Blinkist',
    keywords: 'autosave library books',
    target: { kind: 'blinkistAutosave' },
};

export const ENTRIES: readonly Entry[] = [...FEATURES, ...YOUTUBE, ...BOOK_SOURCES, BLINKIST_AUTOSAVE];

const fuse = new Fuse(ENTRIES, {
    keys: [
        { name: 'label', weight: 3 },
        { name: 'group', weight: 1 },
        { name: 'keywords', weight: 1 },
    ],
    useTokenSearch: true,
    tokenMatch: 'all',
    threshold: 0.35,
    ignoreLocation: true,
});

/** Entries matching every word of the query, best match first. */
export function searchEntries(query: string): Entry[] {
    return fuse.search(query).map((result) => result.item);
}
