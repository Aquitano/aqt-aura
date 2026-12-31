import { describe, expect, it } from 'vitest';
import {
    applyOnboardingPreset,
    getAppliedOnboardingPreset,
    getOnboardingPresetStatus,
    ONBOARDING_PRESETS,
    ONBOARDING_VERSION,
    shouldShowOnboarding,
} from '@/utils/onboarding';

describe('onboarding presets', () => {
    it('recognizes an applied preset from the stored switches', () => {
        const preset = ONBOARDING_PRESETS.find(({ id }) => id === 'focus');
        expect(preset).toBeDefined();
        const toggles = applyOnboardingPreset({}, preset!);

        expect(getAppliedOnboardingPreset(toggles, preset!.autoplay)?.id).toBe('focus');
    });

    it('offers a Shorts-only starting point without changing autoplay', () => {
        const preset = ONBOARDING_PRESETS.find(({ id }) => id === 'shorts');
        expect(preset?.autoplay).toBe('native');
        expect(preset?.youtube).toContain('hide-shorts-everywhere');
        expect(preset?.youtube).toContain('shorts-sidebar');
    });

    it('returns custom when a managed switch no longer matches', () => {
        const preset = ONBOARDING_PRESETS.find(({ id }) => id === 'calm');
        expect(preset).toBeDefined();
        const toggles = { ...applyOnboardingPreset({}, preset!), ads: true };

        expect(getAppliedOnboardingPreset(toggles, preset!.autoplay)).toBeUndefined();
        expect(getOnboardingPresetStatus(toggles, preset!.autoplay)).toBe('Custom');
    });

    it('shows none before any preset-related setting is enabled', () => {
        expect(getOnboardingPresetStatus({}, 'native')).toBe('None');
    });

    it('replays the current onboarding for an older completion', () => {
        expect(shouldShowOnboarding(true, ONBOARDING_VERSION - 1)).toBe(true);
        expect(shouldShowOnboarding(true, ONBOARDING_VERSION)).toBe(false);
        expect(shouldShowOnboarding(false, ONBOARDING_VERSION)).toBe(true);
    });
});
