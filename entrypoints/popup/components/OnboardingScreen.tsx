import { useState } from 'react';
import { autoplayModeItem } from '@/utils/autoplay';
import {
    applyOnboardingPreset,
    onboardingCompleteItem,
    ONBOARDING_PRESETS,
    type OnboardingPreset,
} from '@/utils/onboarding';
import { playbackSpeedItem } from '@/utils/playback';
import { youtubeTogglesItem } from '@/utils/youtube';
import { useStorageItem } from '../hooks/useStorageItem';

interface OnboardingScreenProps {
    readonly onBack?: () => void;
}

type Step = 'welcome' | 'preset' | 'done';

export function OnboardingScreen({ onBack }: OnboardingScreenProps) {
    const [step, setStep] = useState<Step>('welcome');
    const [selectedId, setSelectedId] = useState<OnboardingPreset['id']>('calm');
    const [, setToggles, togglesLoaded] = useStorageItem(youtubeTogglesItem);
    const [, setSpeed, speedLoaded] = useStorageItem(playbackSpeedItem);
    const [, setAutoplay, autoplayLoaded] = useStorageItem(autoplayModeItem);
    const [, setComplete] = useStorageItem(onboardingCompleteItem);
    const selected = ONBOARDING_PRESETS.find((preset) => preset.id === selectedId) ?? ONBOARDING_PRESETS[0]!;
    const settingsLoaded = togglesLoaded && speedLoaded && autoplayLoaded;

    const finish = () => {
        setComplete(true);
        onBack?.();
    };

    const applyPreset = () => {
        if (!settingsLoaded) return;
        setToggles((current) => applyOnboardingPreset(current, selected));
        setSpeed(selected.speed);
        setAutoplay(selected.autoplay);
        setStep('done');
    };

    return (
        <main className="onboarding">
            <div className="onboarding-topline">
                <span className="onboarding-brand">AQT Aura</span>
                <span
                    className="onboarding-progress"
                    role="img"
                    aria-label={`Setup step ${step === 'welcome' ? 1 : step === 'preset' ? 2 : 3} of 3`}
                >
                    <i className={step === 'welcome' ? 'is-current' : 'is-done'} />
                    <i className={step === 'preset' ? 'is-current' : step === 'done' ? 'is-done' : ''} />
                    <i className={step === 'done' ? 'is-current' : ''} />
                </span>
                {step !== 'done' ? (
                    <button className="onboarding-skip" type="button" onClick={finish}>
                        Skip setup
                    </button>
                ) : (
                    <span className="onboarding-step-label">Ready</span>
                )}
            </div>

            <div className="onboarding-content">
                {step === 'welcome' && (
                    <section className="onboarding-panel" aria-labelledby="onboarding-welcome-title">
                        <div className="aura-mark" aria-hidden="true">
                            <span />
                        </div>
                        <p className="onboarding-kicker">A quieter corner of the internet</p>
                        <h1 id="onboarding-welcome-title">Make YouTube feel like yours.</h1>
                        <p className="onboarding-lead">
                            AQT Aura clears the clutter that pulls you away from what you came to watch. Start with a
                            setup that matches your attention, then fine-tune every detail.
                        </p>
                        <button
                            className="button primary onboarding-cta"
                            type="button"
                            onClick={() => setStep('preset')}
                        >
                            Choose my setup
                        </button>
                        <p className="onboarding-footnote">You can change anything later.</p>
                    </section>
                )}

                {step === 'preset' && (
                    <section
                        className="onboarding-panel onboarding-preset-panel"
                        aria-labelledby="onboarding-preset-title"
                    >
                        <div className="onboarding-heading">
                            <p className="onboarding-kicker">Start with a feeling</p>
                            <h1 id="onboarding-preset-title">How should YouTube feel?</h1>
                            <p className="onboarding-lead">
                                Pick a starting point. You can edit each choice after this.
                            </p>
                        </div>
                        <div className="preset-list" role="radiogroup" aria-label="YouTube setup presets">
                            {ONBOARDING_PRESETS.map((preset) => (
                                <button
                                    key={preset.id}
                                    type="button"
                                    className={`preset-card ${selected.id === preset.id ? 'is-selected' : ''}`}
                                    role="radio"
                                    aria-checked={selected.id === preset.id}
                                    onClick={() => setSelectedId(preset.id)}
                                >
                                    <span className="preset-radio" aria-hidden="true" />
                                    <span className="preset-copy">
                                        <strong>{preset.name}</strong>
                                        <span>{preset.description}</span>
                                        <small>{preset.detail}</small>
                                    </span>
                                </button>
                            ))}
                        </div>
                        <button
                            className="button primary onboarding-cta"
                            type="button"
                            onClick={applyPreset}
                            disabled={!settingsLoaded}
                        >
                            {settingsLoaded ? 'Use this setup' : 'Loading your settings…'}
                        </button>
                        <p className="onboarding-footnote">
                            This updates the preset’s switches. Everything else stays untouched.
                        </p>
                    </section>
                )}

                {step === 'done' && (
                    <section className="onboarding-panel onboarding-done" aria-labelledby="onboarding-done-title">
                        <div className="done-mark" aria-hidden="true">
                            ✓
                        </div>
                        <p className="onboarding-kicker">A good place to begin</p>
                        <h1 id="onboarding-done-title">Your feed has room again.</h1>
                        <p className="onboarding-lead">
                            We set up <strong>{selected.name.toLowerCase()}</strong>. Open your settings anytime to turn
                            individual choices on or off.
                        </p>
                        <button className="button primary onboarding-cta" type="button" onClick={finish}>
                            Open my settings
                        </button>
                        <p className="onboarding-footnote">Your setup is saved on this browser.</p>
                    </section>
                )}
            </div>
        </main>
    );
}
