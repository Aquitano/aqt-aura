import { useEffect, useRef, useState, type FormEvent, type RefObject } from 'react';
import { autoplayModeItem, type AutoplayMode } from '@/utils/autoplay';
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
import {
    MAX_PLAYBACK_SPEED,
    MIN_PLAYBACK_SPEED,
    normalizePlaybackSpeed,
    PLAYBACK_SPEED_STEP,
    playbackSpeedItem,
} from '@/utils/playback';
import { youtubeTogglesItem, type YoutubeToggles } from '@/utils/youtube';
import { useEscape } from '../hooks/useEscape';
import { useStorageItem } from '../hooks/useStorageItem';
import { playDone, playStep } from '../sounds';
import { Icon } from './Icon';
import { ScreenHeader } from './ScreenHeader';
import { YoutubeScene } from './YoutubeScene';

/** Long enough for the page to arrive and be recognized before parts of it are cut away. */
const FIRST_CUT_DELAY = 1100;

const STEPS = ['welcome', 'preset', 'speed'] as const;
type Step = (typeof STEPS)[number];

/** `current` keeps the switches the user already had. */
type Choice = OnboardingPreset['id'] | 'current';

/** The headline. Its "YouTube" becomes the logo of the page that follows. */
function Hero({ logoRef }: { readonly logoRef: RefObject<SVGTextElement | null> }) {
    const wordRef = useRef<HTMLSpanElement>(null);

    useEffect(() => {
        const word = wordRef.current;
        const logo = logoRef.current;
        if (!word || !logo) return;
        const from = word.getBoundingClientRect();
        const to = logo.getBoundingClientRect();
        word.style.setProperty('--x', `${to.left + to.width / 2 - from.left - from.width / 2}px`);
        word.style.setProperty('--y', `${to.top + to.height / 2 - from.top - from.height / 2}px`);
        // Not the width of the box, which is rounded up for SVG text.
        word.style.setProperty('--scale', `${logo.getComputedTextLength() / from.width}`);
    }, [logoRef]);

    return (
        <h1 className="setup-hero">
            <span>Make</span>{' '}
            <span className="setup-hero-word" ref={wordRef}>
                YouTube
            </span>{' '}
            <span>quieter.</span>
        </h1>
    );
}

interface PresetListProps {
    readonly choice: Choice;
    readonly offerCurrent: boolean;
    readonly onChange: (choice: Choice) => void;
    readonly focusRef: RefObject<HTMLInputElement | null>;
}

function PresetList({ choice, offerCurrent, onChange, focusRef }: PresetListProps) {
    const options: readonly { id: Choice; name: string; description: string }[] = offerCurrent
        ? [...ONBOARDING_PRESETS, { id: 'current', name: 'Current', description: 'Change nothing' }]
        : ONBOARDING_PRESETS;

    return (
        <fieldset className="presets">
            <legend className="sr-only">How much Aura hides</legend>
            {options.map(({ id, name, description }) => (
                <label key={id} className="preset">
                    <input
                        type="radio"
                        name="preset"
                        className="sr-only"
                        value={id}
                        checked={id === choice}
                        onChange={() => onChange(id)}
                        ref={id === choice ? focusRef : undefined}
                    />
                    <span className="preset-name">{name}</span>
                    <span className="preset-description">{description}</span>
                </label>
            ))}
        </fieldset>
    );
}

const SPEED_TICKS = Array.from(
    { length: (MAX_PLAYBACK_SPEED - MIN_PLAYBACK_SPEED) / PLAYBACK_SPEED_STEP + 1 },
    (_, index) => MIN_PLAYBACK_SPEED + index * PLAYBACK_SPEED_STEP,
);

interface SpeedDialProps {
    readonly speed: number;
    readonly onChange: (speed: number) => void;
    readonly focusRef: RefObject<HTMLInputElement | null>;
}

function SpeedDial({ speed, onChange, focusRef }: SpeedDialProps) {
    return (
        <>
            <output className="dial-value">
                {speed}
                <span>x</span>
            </output>
            <div className="dial">
                <input
                    type="range"
                    min={MIN_PLAYBACK_SPEED}
                    max={MAX_PLAYBACK_SPEED}
                    step={PLAYBACK_SPEED_STEP}
                    value={speed}
                    onChange={(event) => onChange(normalizePlaybackSpeed(event.target.valueAsNumber))}
                    aria-label="Default playback speed"
                    aria-valuetext={`${speed}x`}
                    ref={focusRef}
                />
                {SPEED_TICKS.map((tick) => {
                    const distance = Math.round(Math.abs(tick - speed) / PLAYBACK_SPEED_STEP);
                    return (
                        <span key={tick} className="dial-tick" data-distance={Math.min(distance, 3)} aria-hidden="true">
                            {Number.isInteger(tick) && <span>{tick}</span>}
                        </span>
                    );
                })}
            </div>
            <p className="dial-note">Music and livestreams stay at 1x.</p>
        </>
    );
}

interface OnboardingScreenProps {
    readonly onBack?: () => void;
    readonly onFinish?: () => void;
    readonly onSessionStart?: () => void;
}

export function OnboardingScreen(props: OnboardingScreenProps) {
    const [toggles, setToggles, togglesLoaded] = useStorageItem(youtubeTogglesItem);
    const [autoplay, setAutoplay, autoplayLoaded] = useStorageItem(autoplayModeItem);
    const [speed, setSpeed, speedLoaded] = useStorageItem(playbackSpeedItem);

    if (!togglesLoaded || !autoplayLoaded || !speedLoaded)
        return <main className="screen" aria-label="Loading AQT Aura" />;
    return (
        <Setup
            {...props}
            toggles={toggles}
            autoplay={autoplay}
            speed={normalizePlaybackSpeed(speed)}
            onSpeedChange={setSpeed}
            onApply={(nextToggles, nextAutoplay) => {
                setToggles(nextToggles);
                setAutoplay(nextAutoplay);
            }}
        />
    );
}

interface SetupProps extends OnboardingScreenProps {
    readonly toggles: YoutubeToggles;
    readonly autoplay: AutoplayMode;
    readonly speed: number;
    readonly onSpeedChange: (speed: number) => void;
    readonly onApply: (toggles: YoutubeToggles, autoplay: AutoplayMode) => void;
}

/** The first run, or with `onBack` just the presets as a screen of the settings. */
function Setup({ onBack, onFinish, onSessionStart, toggles, autoplay, speed, onSpeedChange, onApply }: SetupProps) {
    // What the user came with, so that going back and picking "Current" restores it.
    const [original] = useState({ toggles, autoplay });
    const [initialChoice] = useState<Choice>(() => {
        // Presets did not always hide ads. The first run brings a setup from back then up to date.
        const applied = getAppliedOnboardingPreset(onBack ? toggles : { ...toggles, ads: true }, autoplay);
        if (applied) return applied.id;
        return onBack || getOnboardingPresetStatus(toggles, autoplay) === 'Custom' ? 'current' : 'shorts';
    });
    const [choice, setChoice] = useState(initialChoice);
    const [step, setStep] = useState<Step>(onBack ? 'preset' : 'welcome');
    const [pageIntact, setPageIntact] = useState(!onBack);
    const [, setComplete] = useStorageItem(onboardingCompleteItem);
    const [, setVersion] = useStorageItem(onboardingVersionItem);
    const buttonRef = useRef<HTMLButtonElement>(null);
    const presetRef = useRef<HTMLInputElement>(null);
    const speedRef = useRef<HTMLInputElement>(null);
    const logoRef = useRef<SVGTextElement>(null);

    const preset = ONBOARDING_PRESETS.find(({ id }) => id === choice);
    const next = preset
        ? { toggles: applyOnboardingPreset(original.toggles, preset), autoplay: preset.autoplay }
        : original;
    const shown = pageIntact ? { toggles: {}, autoplay: 'native' as const } : next;

    useEffect(() => onSessionStart?.(), [onSessionStart]);

    useEffect(() => {
        if (step !== 'preset') return;
        const timer = setTimeout(() => setPageIntact(false), FIRST_CUT_DELAY);
        return () => clearTimeout(timer);
    }, [step]);

    useEffect(() => {
        const target = { welcome: buttonRef, preset: presetRef, speed: speedRef }[step];
        target.current?.focus({ focusVisible: false });
    }, [step]);

    const goBack = () => setStep(step === 'speed' ? 'preset' : 'welcome');
    useEscape(onBack || step === 'welcome' ? null : goBack);

    const markComplete = () => {
        setComplete(true);
        setVersion(ONBOARDING_VERSION);
    };

    const skip = () => {
        markComplete();
        onFinish?.();
    };

    const submit = (event: FormEvent) => {
        event.preventDefault();
        if (step === 'welcome') {
            playStep();
            setStep('preset');
        } else if (step === 'preset') {
            setPageIntact(false);
            onApply(next.toggles, next.autoplay);
            // Saved here already, because a click outside closes the popup at any time.
            markComplete();
            if (onBack) {
                onBack();
                return;
            }
            playStep();
            setStep('speed');
        } else {
            playDone();
            onFinish?.();
        }
    };

    const compactLabel = choice === initialChoice ? 'Done' : `Use ${preset?.name ?? 'Current'}`;
    const label = onBack ? compactLabel : { welcome: 'Get started', preset: 'Continue', speed: 'Done' }[step];

    return (
        <main className="screen" aria-label={onBack ? 'Presets' : 'Set up AQT Aura'}>
            {onBack && <ScreenHeader title="Presets" onBack={onBack} />}
            <form
                className="setup"
                data-step={step}
                data-compact={Boolean(onBack)}
                onSubmit={submit}
                // Holding Enter must not run through all the steps.
                onKeyDown={(event) => {
                    if (event.key === 'Enter' && event.repeat) event.preventDefault();
                }}
            >
                <YoutubeScene {...shown} speed={speed} closeUp={step === 'speed'} logoRef={logoRef} />
                {!onBack && <Hero logoRef={logoRef} />}

                <div className="setup-sheet">
                    <div className="setup-panel" data-active={step !== 'speed'}>
                        {!onBack && <h1>How much should Aura hide?</h1>}
                        <PresetList
                            choice={choice}
                            offerCurrent={initialChoice === 'current'}
                            onChange={(id) => {
                                setPageIntact(false);
                                setChoice(id);
                            }}
                            focusRef={presetRef}
                        />
                    </div>
                    {!onBack && (
                        <div className="setup-panel" data-active={step === 'speed'}>
                            <h1>How fast do you watch?</h1>
                            <SpeedDial speed={speed} onChange={onSpeedChange} focusRef={speedRef} />
                        </div>
                    )}
                </div>

                <footer className="setup-footer">
                    {!onBack && (
                        <>
                            <button type="button" className="icon-button setup-back" onClick={goBack} aria-label="Back">
                                <Icon name="back" />
                            </button>
                            <span
                                className="setup-progress"
                                role="img"
                                aria-label={`Step ${STEPS.indexOf(step) + 1} of ${STEPS.length}`}
                            >
                                {STEPS.map((name) => (
                                    <span key={name} data-current={name === step} />
                                ))}
                            </span>
                        </>
                    )}
                    {step === 'welcome' && (
                        <button type="button" className="setup-skip" onClick={skip}>
                            Skip
                        </button>
                    )}
                    <button type="submit" className="setup-next" ref={buttonRef}>
                        {label}
                        <Icon name="enter" />
                    </button>
                </footer>
            </form>
        </main>
    );
}
