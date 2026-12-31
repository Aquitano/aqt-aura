import { useEffect, useRef, useState, type RefObject } from 'react';
import { autoplayModeItem } from '@/utils/autoplay';
import {
    applyOnboardingPreset,
    getAppliedOnboardingPreset,
    getOnboardingPresetStatus,
    onboardingCompleteItem,
    onboardingVersionItem,
    ONBOARDING_PRESETS,
    ONBOARDING_VERSION,
    type OnboardingPreset,
} from '@/utils/onboarding';
import { youtubeTogglesItem } from '@/utils/youtube';
import { ScreenHeader } from './ScreenHeader';
import { Icon } from './Icon';
import { useStorageItem } from '../hooks/useStorageItem';
import { useEscape } from '../hooks/useEscape';

interface OnboardingScreenProps {
    readonly onBack?: () => void;
}

type OnboardingStep = 'welcome' | 'choose' | 'complete';
interface PreviewVariant {
    readonly showShorts: boolean;
    readonly showSideCard: boolean;
    readonly showSponsors: boolean;
    readonly showAutoplay: boolean;
    readonly showDescription: boolean;
    readonly showComments: boolean;
}

function presetById(id: OnboardingPreset['id'] | null) {
    return id ? ONBOARDING_PRESETS.find((preset) => preset.id === id) : undefined;
}

function AuraPreview({
    presetId,
    className,
    animateCleanup = false,
}: {
    readonly presetId?: OnboardingPreset['id'];
    readonly className?: string;
    readonly animateCleanup?: boolean;
}) {
    const preset = presetId ? presetById(presetId) : undefined;
    const hides = (toggle: OnboardingPreset['youtube'][number]) => Boolean(preset?.youtube.includes(toggle));
    const variant: PreviewVariant = {
        showShorts: !hides('hide-shorts-everywhere'),
        showSideCard: !hides('video-suggested-videos'),
        showSponsors: !hides('skip-sponsor'),
        showAutoplay: !preset || preset.autoplay !== 'off',
        showDescription: !hides('video-description'),
        showComments: !hides('video-comments'),
    };

    return (
        <div
            className={`onboarding-preview${className ? ` ${className}` : ''}${animateCleanup ? ' is-animated' : ''}`}
            aria-hidden="true"
        >
            <div className="preview-window-body">
                <div className="preview-browser-bar">
                    <span className="preview-youtube-mark" />
                    <span className="preview-search-line" />
                    <span className="preview-avatar" />
                </div>
                <div className="preview-video">
                    <span className="preview-play" />
                    <span className="preview-video-line" />
                    <span className="preview-video-line short" />
                    <span className={`preview-sponsor-mark${variant.showSponsors ? '' : ' is-hidden'}`} />
                    <span className={`preview-autoplay-mark${variant.showAutoplay ? '' : ' is-hidden'}`} />
                </div>
                <div className="preview-sidebar">
                    <div className={`preview-shorts-rail${variant.showShorts ? '' : ' is-hidden'}`}>
                        <span className="preview-shorts-heading">
                            <span className="preview-shorts-icon" />
                            Shorts
                        </span>
                        <span className="preview-shorts-card" />
                        <span className="preview-shorts-card small" />
                    </div>
                    <span className={`preview-sidebar-card${variant.showSideCard ? '' : ' is-hidden'}`} />
                    <span className={`preview-sidebar-card short${variant.showSideCard ? '' : ' is-hidden'}`} />
                </div>
                <div className="preview-meta">
                    <span className="preview-meta-line title" />
                    <span className={`preview-meta-line${variant.showDescription ? '' : ' is-hidden'}`} />
                    <span className={`preview-meta-line comments${variant.showComments ? '' : ' is-hidden'}`} />
                </div>
                <div className={`preview-cut-label${variant.showShorts ? '' : ' is-visible'}`}>
                    <span className="preview-cut-line" />
                    <span>Shorts hidden</span>
                </div>
            </div>
        </div>
    );
}

interface StepFooterProps {
    readonly primaryLabel: string;
    readonly onPrimary?: () => void;
    readonly primaryType?: 'button' | 'submit';
    readonly disabled?: boolean;
    readonly secondaryLabel?: string;
    readonly onSecondary?: () => void;
    readonly note?: string;
    readonly primaryRef?: RefObject<HTMLButtonElement | null>;
    readonly primaryAriaDescribedBy?: string;
}

function StepFooter({
    primaryLabel,
    onPrimary,
    primaryType = 'button',
    disabled = false,
    secondaryLabel,
    onSecondary,
    note,
    primaryRef,
    primaryAriaDescribedBy,
}: StepFooterProps) {
    return (
        <footer className="onboarding-footer">
            {note && <p className="onboarding-footer-note">{note}</p>}
            <div className="onboarding-footer-main">
                {secondaryLabel && onSecondary && (
                    <button className="onboarding-footer-secondary" type="button" onClick={onSecondary}>
                        {secondaryLabel}
                    </button>
                )}
                <button
                    ref={primaryRef}
                    className="button primary onboarding-cta"
                    type={primaryType}
                    disabled={disabled}
                    onClick={onPrimary}
                    aria-describedby={primaryAriaDescribedBy}
                >
                    <span>{primaryLabel}</span>
                    {!disabled && (
                        <kbd className="onboarding-cta-hint" aria-hidden="true">
                            ↵
                        </kbd>
                    )}
                </button>
            </div>
        </footer>
    );
}

export function OnboardingScreen({ onBack }: OnboardingScreenProps) {
    const compact = Boolean(onBack);
    const [step, setStep] = useState<OnboardingStep>(compact ? 'choose' : 'welcome');
    const [selectedId, setSelectedId] = useState<OnboardingPreset['id'] | null>(null);
    const [toggles, setToggles, togglesLoaded] = useStorageItem(youtubeTogglesItem);
    const [autoplay, setAutoplay, autoplayLoaded] = useStorageItem(autoplayModeItem);
    const [, setComplete] = useStorageItem(onboardingCompleteItem);
    const [, setOnboardingVersion] = useStorageItem(onboardingVersionItem);
    const settingsLoaded = togglesLoaded && autoplayLoaded;
    const activePreset = settingsLoaded ? getAppliedOnboardingPreset(toggles, autoplay) : undefined;
    const existingPresetStatus = settingsLoaded ? getOnboardingPresetStatus(toggles, autoplay) : undefined;
    const effectiveSelectedId =
        selectedId ??
        (compact
            ? (activePreset?.id ?? null)
            : existingPresetStatus === 'Custom'
              ? null
              : (activePreset?.id ?? 'calm'));
    const selected = presetById(effectiveSelectedId);
    const titleId = compact ? 'presets-title' : 'onboarding-title';
    const welcomeButtonRef = useRef<HTMLButtonElement>(null);
    const doneButtonRef = useRef<HTMLButtonElement>(null);
    const presetInputRefs = useRef<Record<OnboardingPreset['id'], HTMLInputElement | null>>({
        calm: null,
        focus: null,
        essential: null,
    });

    useEscape(!compact && step === 'choose' ? () => setStep('welcome') : null);

    useEffect(() => {
        if (step === 'welcome') welcomeButtonRef.current?.focus({ focusVisible: false });
        if (step === 'choose') {
            const id = effectiveSelectedId ?? ONBOARDING_PRESETS[0]?.id;
            if (id) presetInputRefs.current[id]?.focus({ focusVisible: effectiveSelectedId === null });
        }
        if (step === 'complete') doneButtonRef.current?.focus({ focusVisible: false });
    }, [effectiveSelectedId, step]);

    const markComplete = () => {
        setComplete(true);
        setOnboardingVersion(ONBOARDING_VERSION);
    };

    const finish = () => {
        markComplete();
        onBack?.();
    };

    const applyPreset = () => {
        if (!settingsLoaded || !selected) return;
        setToggles((current) => applyOnboardingPreset(current, selected));
        setAutoplay(selected.autoplay);
        markComplete();
        if (compact) {
            onBack?.();
            return;
        }
        setStep('complete');
    };

    const flow = (
        <div className={`onboarding-flow${compact ? ' is-compact' : ''}`}>
            <div className="onboarding-flow-top">{!compact && <span className="onboarding-brand">AQT Aura</span>}</div>

            <div className="onboarding-stage">
                {step === 'welcome' && (
                    <section className="onboarding-slide" aria-labelledby={titleId}>
                        <div className="onboarding-slide-content onboarding-welcome-content">
                            <AuraPreview presetId="calm" animateCleanup className="onboarding-welcome-preview" />
                            <div className="onboarding-copy onboarding-copy-centered">
                                <h1 id={titleId}>Make YouTube quieter.</h1>
                                <p>Start with Shorts hidden everywhere.</p>
                            </div>
                        </div>
                        <StepFooter
                            primaryLabel="Get started"
                            onPrimary={() => setStep('choose')}
                            secondaryLabel="Skip setup"
                            onSecondary={finish}
                            primaryRef={welcomeButtonRef}
                        />
                    </section>
                )}

                {step === 'choose' && (
                    <form
                        className="onboarding-slide"
                        aria-labelledby={titleId}
                        onSubmit={(event) => {
                            event.preventDefault();
                            applyPreset();
                        }}
                    >
                        <div className="onboarding-slide-content onboarding-choice-content">
                            <div className="onboarding-copy">
                                {compact ? (
                                    <p className="onboarding-settings-intro" id={titleId}>
                                        Choose a starting point.
                                    </p>
                                ) : (
                                    <h1 id={titleId}>Choose your starting point.</h1>
                                )}
                                {!compact && <p>You can change this anytime.</p>}
                            </div>
                            {!compact && selected && <AuraPreview presetId={selected.id} />}
                            <fieldset className="preset-options">
                                <legend className="sr-only">Choose how much Aura should hide</legend>
                                {ONBOARDING_PRESETS.map((preset) => {
                                    return (
                                        <label
                                            className={`preset-option${effectiveSelectedId === preset.id ? ' is-selected' : ''}`}
                                            key={preset.id}
                                        >
                                            <input
                                                className="preset-option-input"
                                                type="radio"
                                                name="onboarding-preset"
                                                value={preset.id}
                                                checked={effectiveSelectedId === preset.id}
                                                onChange={() => setSelectedId(preset.id)}
                                                ref={(element) => {
                                                    presetInputRefs.current[preset.id] = element;
                                                }}
                                            />
                                            <span className="preset-option-mark" />
                                            <span className="preset-option-copy">
                                                <strong>{preset.name}</strong>
                                                <span>{preset.description}</span>
                                                {preset.youtube.includes('hide-shorts-everywhere') && (
                                                    <span className="preset-option-feature">
                                                        <span className="preset-option-feature-dot" />
                                                        Hides Shorts everywhere
                                                    </span>
                                                )}
                                            </span>
                                        </label>
                                    );
                                })}
                            </fieldset>
                        </div>
                        <StepFooter
                            primaryLabel={selected ? `Use ${selected.name}` : 'Choose a preset'}
                            primaryType="submit"
                            disabled={!settingsLoaded || !selected}
                            secondaryLabel={compact ? undefined : 'Back'}
                            onSecondary={compact ? undefined : () => setStep('welcome')}
                            note={
                                settingsLoaded && existingPresetStatus && existingPresetStatus !== 'None'
                                    ? 'Replaces autoplay and every switch these presets manage.'
                                    : undefined
                            }
                        />
                    </form>
                )}

                {step === 'complete' && selected && (
                    <section className="onboarding-slide" aria-labelledby={titleId}>
                        <div className="onboarding-slide-content onboarding-complete-content">
                            <div className="onboarding-success" aria-hidden="true">
                                <span className="onboarding-success-ring" />
                                <span className="onboarding-success-check">
                                    <Icon name="check" />
                                </span>
                            </div>
                            <div className="onboarding-copy onboarding-copy-centered">
                                <h1 id={titleId}>{selected.name} is on.</h1>
                                <p id="onboarding-complete-description">Change it anytime under Presets.</p>
                            </div>
                        </div>
                        <StepFooter
                            primaryLabel="Done"
                            onPrimary={finish}
                            primaryRef={doneButtonRef}
                            primaryAriaDescribedBy="onboarding-complete-description"
                        />
                    </section>
                )}
            </div>
        </div>
    );

    if (compact) {
        return (
            <main className="screen">
                <ScreenHeader title="Presets" onBack={onBack!} />
                <div className="screen-body onboarding-settings-body">{flow}</div>
            </main>
        );
    }

    return (
        <main className="onboarding" aria-labelledby={titleId}>
            {flow}
        </main>
    );
}
