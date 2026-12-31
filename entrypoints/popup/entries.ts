import { blinkistAutosaveItem, getBlinkistBooksIndex } from '@/utils/blinkist';
import { autoplayMixLimitItem, autoplayModeItem, formatAutoplayMode } from '@/utils/autoplay';
import { getEnabledSources, goodlibSettingsItem, mergeSettings, SOURCE_KEYS, SOURCE_META } from '@/utils/goodreads';
import { getOnboardingPresetStatus } from '@/utils/onboarding';
import { formatPlaybackSpeed, playbackSpeedItem } from '@/utils/playback';
import {
    currentLimits,
    findLimits,
    normalizeDomain,
    parseDomainInput,
    timeLimitsItem,
    type TimeLimit,
} from '@/utils/time-limits';
import { YOUTUBE_CATEGORIES, YOUTUBE_ELEMENTS, youtubeTogglesItem } from '@/utils/youtube';
import Fuse from 'fuse.js';
import { useEffect, useState, type ComponentType } from 'react';
import { BlinkistScreen } from './components/BlinkistScreen';
import { AutoplayScreen } from './components/AutoplayScreen';
import { GoodreadsScreen } from './components/GoodreadsScreen';
import { SpeedScreen } from './components/SpeedScreen';
import { TimeLimitScreen } from './components/TimeLimitScreen';
import { OnboardingScreen } from './components/OnboardingScreen';
import { useStorageItem } from './hooks/useStorageItem';

/** The stored values the entries show and change, each as `[value, update, loaded]`. */
export function useSettings() {
    const stored = {
        youtube: useStorageItem(youtubeTogglesItem),
        goodlib: useStorageItem(goodlibSettingsItem),
        autosave: useStorageItem(blinkistAutosaveItem),
        speed: useStorageItem(playbackSpeedItem),
        autoplayMode: useStorageItem(autoplayModeItem),
        autoplayMixLimit: useStorageItem(autoplayMixLimitItem),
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
    readonly isOn?: (settings: Settings) => boolean;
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

const TIME_LIMITS: ScreenEntry = {
    id: 'screen:timelimits',
    label: 'Time limits',
    group: 'Features',
    keywords: 'daily minutes budget block site domain usage',
    Screen: TimeLimitScreen,
    isOn: ({ limits: [stored] }) => currentLimits(stored).length > 0,
    status: ({ limits: [stored] }) => {
        const sites = currentLimits(stored).length;
        return sites > 0 ? count(sites, 'site') : 'None set';
    },
};

const SETUP_GUIDE: ScreenEntry = {
    id: 'screen:presets',
    label: 'Presets',
    group: 'Features',
    keywords: 'welcome preset presets onboarding setup guide no shorts calm focus minimal',
    Screen: OnboardingScreen,
    status: ({ youtube: [toggles], autoplayMode: [mode] }) => getOnboardingPresetStatus(toggles, mode),
};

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
        id: 'screen:autoplay',
        label: 'Autoplay rules',
        group: 'Features',
        keywords: 'autoplay up next playlist queue mix suggested videos stop',
        Screen: AutoplayScreen,
        status: ({ autoplayMode: [mode], autoplayMixLimit: [mixLimit], youtube: [toggles] }) =>
            formatAutoplayMode(toggles['disable-autoplay'] ? 'off' : mode, mixLimit),
    },
    TIME_LIMITS,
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

export const ENTRIES: readonly Entry[] = [...FEATURES, SETUP_GUIDE, ...YOUTUBE, ...BOOK_SOURCES, BLINKIST_AUTOSAVE];

function words(text: string): string[] {
    return text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
}

const index = ENTRIES.map((entry) => {
    const title = entry.label.replace(/ \(.*/, '');
    const compact = words(title.replace(/^Hide /, '')).join('');
    return {
        entry,
        label: words(entry.label),
        titleLength: title.length,
        other: words(`${entry.group} ${entry.keywords} ${compact}`),
    };
});
const vocabulary = [...new Set(index.flatMap(({ label, other }) => [...label, ...other]))];
const fuzzy = new Fuse(vocabulary, { threshold: 1 / 3, ignoreLocation: true });

// Only correct a typo when no word starts with the input. "ads" should never find "downloads".
function matchingWords(term: string): Set<string> {
    const prefixes = vocabulary.filter((word) => word.startsWith(term));
    if (prefixes.length || term.length < 4) return new Set(prefixes);
    const typos = fuzzy.search(term).map(({ item }) => item);
    return new Set(typos.filter((word) => word[0] === term[0] || word.length === term.length));
}

function rankedEntries(terms: string[]): Entry[] {
    const matches = terms.map(matchingWords);
    const phrase = terms.join(' ');
    return index
        .flatMap(({ entry, label, titleLength, other }) => {
            if (label.join(' ') === phrase) return [{ entry, score: Infinity, titleLength }];
            let score = 0;
            for (const candidates of matches) {
                // Earlier label words rank higher. Categories and keywords can narrow the results.
                const position = label.findIndex((word) => candidates.has(word));
                if (position >= 0) score += 1 / (position + 1);
                else if (!other.some((word) => candidates.has(word))) return [];
            }
            return [{ entry, score, titleLength }];
        })
        .sort((a, b) => b.score - a.score || (a.score ? a.titleLength - b.titleLength : 0))
        .map(({ entry }) => entry);
}

/** Join split words such as "side bar" without dropping the other search terms. */
function queryTerms(query: string): string[] {
    const terms: string[] = [];
    for (const word of words(query)) {
        const previous = terms.at(-1);
        if (previous && index.some(({ label }) => label.includes(previous + word))) {
            terms[terms.length - 1] = previous + word;
        } else {
            terms.push(word === 'yt' ? 'youtube' : word);
        }
    }
    return terms;
}

export function searchEntries(query: string, limits: readonly TimeLimit[] = []): Entry[] {
    const active = currentLimits(limits);
    const host = query.includes('.') && parseDomainInput(query);
    if (host && findLimits(active, host).length) return [TIME_LIMITS];

    const terms = queryTerms(query);
    if (!terms.length) return [];
    const results = rankedEntries(terms);
    const site = normalizeDomain(query);
    if (site && !results.includes(TIME_LIMITS) && active.some(({ domain }) => domain.startsWith(site))) {
        results.push(TIME_LIMITS);
    }
    return results;
}
