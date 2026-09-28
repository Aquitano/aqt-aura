import {
    DEFAULT_PLAYBACK_SPEED,
    formatPlaybackSpeed,
    MAX_PLAYBACK_SPEED,
    MIN_PLAYBACK_SPEED,
    normalizePlaybackSpeed,
    PLAYBACK_SPEED_STEP,
} from '@/utils/playback';
import { playbackSpeedItem, youtubeTogglesItem } from '@/utils/storage';
import { YOUTUBE_CATEGORIES, YOUTUBE_ELEMENTS } from '@/utils/youtube';
import { useState } from 'react';
import { useStorageItem } from '../hooks/useStorageItem';
import { CollapsibleSection } from './CollapsibleSection';
import { ScreenHeader } from './ScreenHeader';

interface YouTubeScreenProps {
    readonly onBack: () => void;
}

const GROUPS = YOUTUBE_CATEGORIES.map((category) => ({
    title: category,
    items: YOUTUBE_ELEMENTS.filter((element) => element.category === category),
})).filter((group) => group.items.length > 0);

export function YouTubeScreen({ onBack }: YouTubeScreenProps) {
    const [toggles, setToggles] = useStorageItem(youtubeTogglesItem);
    const [storedSpeed, setSpeed] = useStorageItem(playbackSpeedItem);
    const [openSections, setOpenSections] = useState<Record<string, boolean>>({});
    const speed = normalizePlaybackSpeed(storedSpeed);

    const handleToggle = (id: string, enabled: boolean) => {
        setToggles((current) => {
            const next = { ...current };
            if (enabled) {
                next[id] = true;
            } else {
                delete next[id];
            }
            return next;
        });
    };

    const toggleSection = (title: string) => {
        setOpenSections((prev) => ({ ...prev, [title]: !prev[title] }));
    };

    return (
        <div className="screen-content fade-in">
            <ScreenHeader title="YouTube Settings" onBack={onBack} />

            <div className="speed-control-section">
                <h3>Default Playback Speed</h3>
                <div className="speed-control-row">
                    <input
                        type="range"
                        min={String(MIN_PLAYBACK_SPEED)}
                        max={String(MAX_PLAYBACK_SPEED)}
                        step={String(PLAYBACK_SPEED_STEP)}
                        value={speed}
                        onChange={(e) => setSpeed(normalizePlaybackSpeed(Number.parseFloat(e.target.value)))}
                        className="speed-slider"
                        aria-label="Default playback speed"
                    />
                    <div className="speed-value">
                        <span>{formatPlaybackSpeed(speed)}</span>
                        <button
                            className="reset-speed-btn"
                            onClick={() => setSpeed(DEFAULT_PLAYBACK_SPEED)}
                            title={`Reset to ${formatPlaybackSpeed(DEFAULT_PLAYBACK_SPEED)}`}
                            type="button"
                        >
                            ↺
                        </button>
                    </div>
                </div>
            </div>

            <div className="settings-list">
                {GROUPS.map((group) => (
                    <CollapsibleSection
                        key={group.title}
                        title={group.title}
                        items={group.items}
                        toggles={toggles}
                        isOpen={!!openSections[group.title]}
                        onToggleOpen={() => toggleSection(group.title)}
                        onToggleItem={handleToggle}
                    />
                ))}
            </div>
        </div>
    );
}
