import {
    DEFAULT_GOODLIB_SETTINGS,
    mergeSettings,
    SOURCE_KEYS,
    SOURCE_META,
    type GoodlibSettings,
    type SourceKey,
} from '@/utils/goodreads';
import { goodlibSettingsItem } from '@/utils/storage';
import { useStorageItem } from '../hooks/useStorageItem';
import { ScreenHeader } from './ScreenHeader';

interface GoodreadsScreenProps {
    readonly onBack: () => void;
}

const SOURCE_DISPLAY: Readonly<Record<SourceKey, { label: string; color: string; textColor: string }>> = {
    zlib: { label: 'Z-Library', color: '#3273dc', textColor: '#fff' },
    anna: { label: "Anna's Archive", color: '#00d1b2', textColor: '#fff' },
    gutenberg: { label: 'Project Gutenberg', color: '#ffdd57', textColor: '#333' },
};

type SourceToggleKey = `${SourceKey}Enabled`;

function sanitizeDomain(value: string): string {
    return value
        .trim()
        .toLowerCase()
        .replace(/^https?:\/\//, '')
        .replace(/\/+$/, '');
}

export function GoodreadsScreen({ onBack }: GoodreadsScreenProps) {
    const [stored, setStored, loaded] = useStorageItem(goodlibSettingsItem);
    const settings = mergeSettings(stored);

    const update = (patch: Partial<GoodlibSettings>) => {
        setStored((current) => ({ ...DEFAULT_GOODLIB_SETTINGS, ...current, ...patch }));
    };

    if (!loaded) {
        return (
            <div className="screen-content">
                <ScreenHeader title="Book Search" onBack={onBack} />
                <div className="loading">Loading...</div>
            </div>
        );
    }

    return (
        <div className="screen-content fade-in">
            <ScreenHeader title="Book Search" onBack={onBack} />

            <p className="goodreads-description">
                Quick search badges on Goodreads, Hardcover, and StoryGraph book pages.
            </p>

            <div className="category-section">
                <div className="category-header open">
                    <h3>Sources</h3>
                </div>
                <div className="toggles-grid">
                    {SOURCE_KEYS.map((key) => {
                        const display = SOURCE_DISPLAY[key];
                        const settingKey: SourceToggleKey = `${key}Enabled`;
                        return (
                            <label key={key} className="toggle-item">
                                <div className="source-info">
                                    <span
                                        className="source-icon"
                                        style={{ background: display.color, color: display.textColor }}
                                    >
                                        {SOURCE_META[key].glyph}
                                    </span>
                                    <span className="toggle-label">{display.label}</span>
                                </div>
                                <span className="switch">
                                    <input
                                        type="checkbox"
                                        checked={settings[settingKey]}
                                        onChange={() => update({ [settingKey]: !settings[settingKey] })}
                                    />
                                    <span className="slider" />
                                </span>
                            </label>
                        );
                    })}
                </div>
            </div>

            <div className="category-section">
                <div className="category-header open">
                    <h3>Custom Domains</h3>
                </div>
                <div className="domain-settings">
                    <div className="domain-input-group">
                        <label htmlFor="zlib-domain">Z-Library Domain</label>
                        <input
                            id="zlib-domain"
                            type="text"
                            value={stored.zlibDomain ?? ''}
                            onChange={(e) => update({ zlibDomain: sanitizeDomain(e.target.value) })}
                            placeholder={DEFAULT_GOODLIB_SETTINGS.zlibDomain}
                            className="domain-input"
                            autoComplete="off"
                            spellCheck={false}
                        />
                    </div>
                    <div className="domain-input-group">
                        <label htmlFor="anna-domain">Anna&apos;s Archive Domain</label>
                        <input
                            id="anna-domain"
                            type="text"
                            value={stored.annaDomain ?? ''}
                            onChange={(e) => update({ annaDomain: sanitizeDomain(e.target.value) })}
                            placeholder={DEFAULT_GOODLIB_SETTINGS.annaDomain}
                            className="domain-input"
                            autoComplete="off"
                            spellCheck={false}
                        />
                    </div>
                </div>
            </div>
        </div>
    );
}
