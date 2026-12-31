import { useState } from 'react';
import { autoplayModeItem } from '@/utils/autoplay';
import {
    applyOnboardingPreset,
    onboardingCompleteItem,
    ONBOARDING_PRESETS,
    type OnboardingPreset,
} from '@/utils/onboarding';
import { youtubeTogglesItem } from '@/utils/youtube';
import { ScreenHeader } from './ScreenHeader';
import { useStorageItem } from '../hooks/useStorageItem';

interface OnboardingScreenProps {
    readonly onBack?: () => void;
}

export function OnboardingScreen({ onBack }: OnboardingScreenProps) {
    const [selectedId, setSelectedId] = useState<OnboardingPreset['id'] | null>(onBack ? null : 'calm');
    const [, setToggles, togglesLoaded] = useStorageItem(youtubeTogglesItem);
    const [, setAutoplay, autoplayLoaded] = useStorageItem(autoplayModeItem);
    const [, setComplete] = useStorageItem(onboardingCompleteItem);
    const selected = selectedId ? ONBOARDING_PRESETS.find((preset) => preset.id === selectedId) : undefined;
    const settingsLoaded = togglesLoaded && autoplayLoaded;

    const finish = () => {
        setComplete(true);
        onBack?.();
    };

    const applyPreset = () => {
        if (!settingsLoaded || !selected) return;
        setToggles((current) => applyOnboardingPreset(current, selected));
        setAutoplay(selected.autoplay);
        finish();
    };

    const presetForm = (
        <form
            className={`onboarding-panel${onBack ? ' onboarding-panel-compact' : ''}`}
            onSubmit={(event) => {
                event.preventDefault();
                applyPreset();
            }}
        >
            {!onBack && <h1 id="onboarding-title">Clean up YouTube</h1>}
            <p className="onboarding-lead">Pick a starting point.</p>
            <fieldset className="preset-list">
                <legend className="sr-only">Choose a preset</legend>
                {ONBOARDING_PRESETS.map((preset) => (
                    <label key={preset.id} className={`preset-card ${selectedId === preset.id ? 'is-selected' : ''}`}>
                        <input
                            className="preset-input"
                            type="radio"
                            name="onboarding-preset"
                            value={preset.id}
                            checked={selectedId === preset.id}
                            onChange={() => setSelectedId(preset.id)}
                            autoFocus={!onBack && preset.id === 'calm'}
                        />
                        <span className="preset-copy">
                            <strong>{preset.name}</strong>
                            <span>{preset.description}</span>
                        </span>
                    </label>
                ))}
            </fieldset>
            <button className="button primary onboarding-cta" type="submit" disabled={!settingsLoaded || !selected}>
                Apply preset
            </button>
            {onBack ? (
                <p className="onboarding-footnote">
                    Replaces your autoplay rule and any switches these presets control.
                </p>
            ) : (
                <p className="onboarding-footnote">
                    You can change everything later.{' '}
                    <button className="onboarding-skip-inline" type="button" onClick={finish}>
                        Skip setup
                    </button>
                </p>
            )}
        </form>
    );

    if (onBack) {
        return (
            <main className="screen">
                <ScreenHeader title="Presets" onBack={onBack} />
                <div className="screen-body">{presetForm}</div>
            </main>
        );
    }

    return (
        <main className="onboarding" aria-labelledby="onboarding-title">
            <div className="onboarding-content">{presetForm}</div>
        </main>
    );
}
