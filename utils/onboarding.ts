import type { AutoplayMode } from './autoplay';
import type { YoutubeToggleId, YoutubeToggles } from './youtube';

export const onboardingCompleteItem = storage.defineItem<boolean>('local:onboarding_complete', {
    fallback: false,
});

const EXISTING_SETTINGS_KEYS = [
    'local:youtube_toggles',
    'local:goodlib_settings',
    'local:blinkist_autosave_enabled',
    'local:blinkist_books_index',
    'local:youtube_playback_speed',
    'local:youtube_autoplay_mode',
    'local:time_limits',
] as const;

/** Existing installations with any saved Aura choice should open their settings as usual. */
export async function hasExistingAuraSettings(): Promise<boolean> {
    const values = await storage.getItems([...EXISTING_SETTINGS_KEYS]);
    return values.some(({ value }) => value !== null);
}

export interface OnboardingPreset {
    readonly id: 'calm' | 'focus' | 'essential';
    readonly name: string;
    readonly description: string;
    readonly detail: string;
    readonly youtube: readonly YoutubeToggleId[];
    readonly autoplay: AutoplayMode;
    readonly speed: number;
}

/** A small set of opinionated starting points. Users can change every switch later. */
export const ONBOARDING_PRESETS: readonly OnboardingPreset[] = [
    {
        id: 'calm',
        name: 'A calmer feed',
        description: 'Keep the good parts of YouTube and make the feed quieter.',
        detail: 'Removes Shorts, noisy home sections, and suggested videos.',
        youtube: [
            'hide-shorts-everywhere',
            'home-shorts',
            'home-news',
            'home-playables',
            'home-primetime-movies',
            'video-suggested-shorts',
            'video-suggested-videos',
            'search-shorts',
            'subscriptions-shorts',
        ],
        autoplay: 'playlist',
        speed: 1,
    },
    {
        id: 'focus',
        name: 'Deep focus',
        description: 'Open YouTube for one thing and leave with it done.',
        detail: 'Adds a clean feed, stops autoplay, and skips sponsor segments.',
        youtube: [
            'hide-shorts-everywhere',
            'home-shorts',
            'home-news',
            'home-playables',
            'home-primetime-movies',
            'video-suggested-shorts',
            'video-suggested-videos',
            'video-related-infinite-scroll',
            'video-end-screen',
            'search-shorts',
            'subscriptions-shorts',
            'skip-sponsor',
            'skip-selfpromo',
            'skip-interaction',
            'skip-intro',
            'skip-outro',
        ],
        autoplay: 'off',
        speed: 1,
    },
    {
        id: 'essential',
        name: 'Only the essentials',
        description: 'Strip the page back to the video and the controls you need.',
        detail: 'Hides Shorts, ads, comments, and extra video metadata.',
        youtube: [
            'hide-shorts-everywhere',
            'home-shorts',
            'video-suggested-shorts',
            'search-shorts',
            'subscriptions-shorts',
            'ads',
            'video-comments',
            'video-comments-avatars',
            'video-views',
            'video-subscribers',
            'video-description',
            'video-related-infinite-scroll',
        ],
        autoplay: 'off',
        speed: 1,
    },
] as const;

/** Presets only manage these switches, so changing presets never erases unrelated custom choices. */
export const ONBOARDING_MANAGED_TOGGLES: readonly YoutubeToggleId[] = [
    ...new Set(ONBOARDING_PRESETS.flatMap((preset) => preset.youtube)),
    'disable-autoplay',
] as YoutubeToggleId[];

export function applyOnboardingPreset(current: YoutubeToggles, preset: OnboardingPreset): YoutubeToggles {
    const next = { ...current };
    for (const id of ONBOARDING_MANAGED_TOGGLES) delete next[id];
    for (const id of preset.youtube) next[id] = true;
    if (preset.autoplay === 'off') next['disable-autoplay'] = true;
    return next;
}
