import {
    DEFAULT_PLAYBACK_SPEED,
    formatPlaybackSpeed,
    MAX_PLAYBACK_SPEED,
    MIN_PLAYBACK_SPEED,
    normalizePlaybackSpeed,
    PLAYBACK_SPEED_STEP,
    playbackSpeedItem,
} from '@/utils/playback';
import { useStorageItem } from '../hooks/useStorageItem';
import { ScreenHeader } from './ScreenHeader';

interface SpeedScreenProps {
    readonly onBack: () => void;
}

export function SpeedScreen({ onBack }: SpeedScreenProps) {
    const [storedSpeed, setSpeed, loaded] = useStorageItem(playbackSpeedItem);
    const speed = normalizePlaybackSpeed(storedSpeed);

    return (
        <main className="screen">
            <ScreenHeader title="Playback speed" onBack={onBack} />
            {loaded && (
                <div className="screen-body padded">
                    <p className="description">
                        Default speed for YouTube videos. Music videos and livestreams stay at 1x.
                    </p>
                    <div className="speed">
                        <output className="speed-value">{formatPlaybackSpeed(speed)}</output>
                        <button
                            type="button"
                            className="button"
                            onClick={() => setSpeed(DEFAULT_PLAYBACK_SPEED)}
                            disabled={speed === DEFAULT_PLAYBACK_SPEED}
                        >
                            Reset to {formatPlaybackSpeed(DEFAULT_PLAYBACK_SPEED)}
                        </button>
                    </div>
                    <input
                        type="range"
                        className="speed-slider"
                        min={MIN_PLAYBACK_SPEED}
                        max={MAX_PLAYBACK_SPEED}
                        step={PLAYBACK_SPEED_STEP}
                        value={speed}
                        onChange={(e) => setSpeed(normalizePlaybackSpeed(e.target.valueAsNumber))}
                        aria-label="Default playback speed"
                        aria-valuetext={formatPlaybackSpeed(speed)}
                        autoFocus
                    />
                    <div className="speed-range" aria-hidden="true">
                        <span>{formatPlaybackSpeed(MIN_PLAYBACK_SPEED)}</span>
                        <span>{formatPlaybackSpeed(MAX_PLAYBACK_SPEED)}</span>
                    </div>
                </div>
            )}
        </main>
    );
}
