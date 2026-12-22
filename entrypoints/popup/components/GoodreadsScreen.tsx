import {
    DEFAULT_GOODLIB_SETTINGS,
    goodlibSettingsItem,
    mergeSettings,
    SOURCE_KEYS,
    type GoodlibSettings,
} from '@/utils/goodreads';
import { SOURCE_LABELS } from '../entries';
import { useStorageItem } from '../hooks/useStorageItem';
import { ScreenHeader } from './ScreenHeader';

interface GoodreadsScreenProps {
    readonly onBack: () => void;
}

const DOMAIN_FIELDS = [
    { key: 'zlibDomain', label: `${SOURCE_LABELS.zlib} domain` },
    { key: 'annaDomain', label: `${SOURCE_LABELS.anna} domain` },
] as const;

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

    return (
        <main className="screen">
            <ScreenHeader title="Book search" onBack={onBack} />
            {loaded && (
                <div className="screen-body padded">
                    <p className="description">Search links on Goodreads, Hardcover, and StoryGraph book pages.</p>

                    <h2 className="section-title">Sources</h2>
                    <div className="bleed">
                        {SOURCE_KEYS.map((source, index) => (
                            <label key={source} className="row">
                                <span className="row-label">{SOURCE_LABELS[source]}</span>
                                <input
                                    type="checkbox"
                                    role="switch"
                                    className="switch"
                                    checked={settings[`${source}Enabled`]}
                                    onChange={(e) => update({ [`${source}Enabled`]: e.target.checked })}
                                    autoFocus={index === 0}
                                />
                            </label>
                        ))}
                    </div>

                    <h2 className="section-title">Custom domains</h2>
                    {DOMAIN_FIELDS.map(({ key, label }) => (
                        <label key={key} className="field">
                            <span>{label}</span>
                            <input
                                type="text"
                                className="input"
                                value={stored[key] ?? ''}
                                onChange={(e) => update({ [key]: sanitizeDomain(e.target.value) })}
                                placeholder={DEFAULT_GOODLIB_SETTINGS[key]}
                                autoComplete="off"
                                spellCheck={false}
                            />
                        </label>
                    ))}
                </div>
            )}
        </main>
    );
}
