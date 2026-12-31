import type { AutoplayMode } from './autoplay';
import type { YoutubeToggleId, YoutubeToggles } from './youtube';

export const onboardingCompleteItem = storage.defineItem<boolean>('local:onboarding_complete', {
    fallback: false,
});

/** Bump this when the first-run experience changes enough to deserve a fresh introduction. */
export const ONBOARDING_VERSION = 3;

export const onboardingVersionItem = storage.defineItem<number>('local:onboarding_version', {
    fallback: 0,
});

export function shouldShowOnboarding(completed: boolean, version: number): boolean {
    return !completed || version < ONBOARDING_VERSION;
}

export interface OnboardingPreset {
    readonly id: 'shorts' | 'calm' | 'focus' | 'essential';
    readonly name: string;
    readonly description: string;
    readonly youtube: readonly YoutubeToggleId[];
    readonly autoplay: AutoplayMode;
}

/** A small set of opinionated starting points. Users can change every switch later. */
export const ONBOARDING_PRESETS: readonly OnboardingPreset[] = [
    {
        id: 'shorts',
        name: 'No Shorts',
        description: 'Hides Shorts from feeds, search and the sidebar',
        youtube: ['hide-shorts-everywhere', 'shorts-sidebar', 'search-shorts', 'subscriptions-shorts'],
        autoplay: 'native',
    },
    {
        id: 'calm',
        name: 'Calm',
        description: 'Hide Shorts, news and related videos. Playlists still autoplay',
        youtube: [
            'hide-shorts-everywhere',
            'shorts-sidebar',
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
    },
    {
        id: 'focus',
        name: 'Focus',
        description: 'Calm, plus no autoplay. Skips sponsors, intros and outros',
        youtube: [
            'hide-shorts-everywhere',
            'shorts-sidebar',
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
    },
    {
        id: 'essential',
        name: 'Minimal',
        description: 'Focus, plus hides ads, comments and video details',
        youtube: [
            'hide-shorts-everywhere',
            'shorts-sidebar',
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
            'ads',
            'video-comments',
            'video-comments-avatars',
            'video-views',
            'video-subscribers',
            'video-description',
        ],
        autoplay: 'off',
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

export function getAppliedOnboardingPreset(
    toggles: YoutubeToggles,
    autoplay: AutoplayMode,
): OnboardingPreset | undefined {
    return ONBOARDING_PRESETS.find((preset) => {
        if (preset.autoplay !== autoplay) return false;
        return ONBOARDING_MANAGED_TOGGLES.every((id) => {
            const expected = id === 'disable-autoplay' ? preset.autoplay === 'off' : preset.youtube.includes(id);
            return Boolean(toggles[id]) === expected;
        });
    });
}

export function getOnboardingPresetStatus(toggles: YoutubeToggles, autoplay: AutoplayMode): string {
    const applied = getAppliedOnboardingPreset(toggles, autoplay);
    if (applied) return applied.name;
    const hasManagedSettings = autoplay !== 'native' || ONBOARDING_MANAGED_TOGGLES.some((id) => Boolean(toggles[id]));
    return hasManagedSettings ? 'Custom' : 'None';
}
