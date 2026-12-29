import {
    autoplayMixLimitItem,
    autoplayModeItem,
    DEFAULT_MIX_LIMIT,
    formatAutoplayMode,
    MAX_MIX_LIMIT,
    MIN_MIX_LIMIT,
    normalizeAutoplayMode,
    normalizeMixLimit,
    type AutoplayMode,
} from '@/utils/autoplay';
import { youtubeTogglesItem } from '@/utils/youtube';
import { useStorageItem } from '../hooks/useStorageItem';
import { ScreenHeader } from './ScreenHeader';

interface AutoplayScreenProps {
    readonly onBack: () => void;
}

const MODES: readonly { readonly value: AutoplayMode; readonly label: string; readonly description: string }[] = [
    { value: 'native', label: 'YouTube decides', description: 'Keep YouTube’s normal autoplay behavior.' },
    { value: 'off', label: 'Stop everything', description: 'Stop after every video, including playlists and queues.' },
    {
        value: 'playlist',
        label: 'Playlists and queues only',
        description: 'Stop suggested videos and standalone Mixes.',
    },
    {
        value: 'mix',
        label: 'Playlists and limited Mixes',
        description: 'Allow playlists and queues, cap each Mix, and stop suggested videos.',
    },
];

export function AutoplayScreen({ onBack }: AutoplayScreenProps) {
    const [storedMode, setMode, modeLoaded] = useStorageItem(autoplayModeItem);
    const [storedMixLimit, setMixLimit, mixLimitLoaded] = useStorageItem(autoplayMixLimitItem);
    const [toggles, setToggles, togglesLoaded] = useStorageItem(youtubeTogglesItem);
    const legacyStop = toggles['disable-autoplay'] === true;
    const mode = legacyStop ? 'off' : normalizeAutoplayMode(storedMode);
    const mixLimit = normalizeMixLimit(storedMixLimit);
    const loaded = modeLoaded && mixLimitLoaded && togglesLoaded;

    const changeMode = (next: AutoplayMode) => {
        setMode(next);
        setToggles((current) => {
            if (next === 'off') return { ...current, 'disable-autoplay': true };
            const nextToggles = { ...current };
            delete nextToggles['disable-autoplay'];
            return nextToggles;
        });
    };

    return (
        <main className="screen">
            <ScreenHeader title="Autoplay rules" onBack={onBack} />
            {loaded && (
                <div className="screen-body padded">
                    <p className="description">
                        Decide whether YouTube may continue playlists, queues, Mixes, or suggested videos. The older
                        “Stop Autoplay and Up Next” switch is kept in sync with “Stop everything”.
                    </p>

                    <label className="field">
                        <span>When a video ends</span>
                        <select
                            className="input"
                            value={mode}
                            onChange={(event) => changeMode(normalizeAutoplayMode(event.target.value))}
                            aria-label="Autoplay rule"
                            autoFocus
                        >
                            {MODES.map(({ value, label }) => (
                                <option key={value} value={value}>
                                    {label}
                                </option>
                            ))}
                        </select>
                    </label>
                    <p className="row-note">{MODES.find(({ value }) => value === mode)?.description}</p>

                    {mode === 'mix' && (
                        <label className="field">
                            <span>Maximum Mix videos</span>
                            <input
                                type="number"
                                className="input"
                                min={MIN_MIX_LIMIT}
                                max={MAX_MIX_LIMIT}
                                value={mixLimit}
                                onChange={(event) => setMixLimit(normalizeMixLimit(event.target.valueAsNumber))}
                                aria-label="Maximum Mix videos"
                            />
                            <span className="row-note">{formatAutoplayMode(mode, mixLimit)}</span>
                        </label>
                    )}

                    {mode === 'native' && (
                        <p className="row-note">Default setting: {formatAutoplayMode(mode, DEFAULT_MIX_LIMIT)}.</p>
                    )}
                </div>
            )}
        </main>
    );
}
