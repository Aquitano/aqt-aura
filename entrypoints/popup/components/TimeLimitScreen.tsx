import {
    changeLimit,
    currentLimits,
    parseDomainInput,
    timeLimitsItem,
    usageItem,
    usedMinutes,
    type TimeLimit,
} from '@/utils/time-limits';
import { useEffect, useState } from 'react';
import { useStorageItem } from '../hooks/useStorageItem';
import { Icon } from './Icon';
import { ScreenHeader } from './ScreenHeader';

interface TimeLimitScreenProps {
    readonly onBack: () => void;
}

function pendingChange({ next }: TimeLimit): string | null {
    if (!next) return null;
    return next.minutes === null ? 'Removed tomorrow' : `${next.minutes} min from tomorrow`;
}

export function TimeLimitScreen({ onBack }: TimeLimitScreenProps) {
    const [storedLimits, setLimits, limitsLoaded] = useStorageItem(timeLimitsItem);
    const [usage] = useStorageItem(usageItem);
    const [newDomain, setNewDomain] = useState('');
    const [newLimit, setNewLimit] = useState('');
    const [error, setError] = useState('');
    const [coversPrivateWindows, setCoversPrivateWindows] = useState(true);
    const limits = currentLimits(storedLimits);

    useEffect(() => {
        void browser.extension.isAllowedIncognitoAccess().then(setCoversPrivateWindows);
    }, []);

    const change = (domain: string, minutes: number | null) => {
        setLimits((current) => changeLimit(current, domain, minutes));
    };

    const handleAdd = (e: React.SubmitEvent<HTMLFormElement>) => {
        e.preventDefault();

        const domain = parseDomainInput(newDomain);
        if (!domain) {
            setError('Enter a domain like reddit.com');
            return;
        }

        const minutes = Number.parseInt(newLimit, 10);
        if (!Number.isInteger(minutes) || minutes <= 0) {
            setError('Enter a limit of at least 1 minute');
            return;
        }

        change(domain, minutes);
        setNewDomain('');
        setNewLimit('');
        setError('');
        e.currentTarget.querySelector('input')?.focus();
    };

    return (
        <main className="screen">
            <ScreenHeader title="Time limits" onBack={onBack} />
            <div className="screen-body padded">
                <p className="description">
                    Daily limits per site, subdomains included. Time counts while a site has the focus or plays sound.
                    Raising or removing a limit takes effect tomorrow.
                </p>

                <form onSubmit={handleAdd} className="limit-form" noValidate>
                    <input
                        type="text"
                        className="input"
                        placeholder="reddit.com"
                        aria-label="Domain"
                        value={newDomain}
                        onChange={(e) => setNewDomain(e.target.value)}
                        autoFocus
                        autoComplete="off"
                        spellCheck={false}
                    />
                    <input
                        type="number"
                        className="input"
                        min="1"
                        placeholder="Minutes"
                        aria-label="Minutes per day"
                        value={newLimit}
                        onChange={(e) => setNewLimit(e.target.value)}
                    />
                    <button type="submit" className="button primary" disabled={!limitsLoaded}>
                        Add
                    </button>
                </form>
                {error && (
                    <p className="form-error" role="alert">
                        {error}
                    </p>
                )}

                {limits.length > 0 ? (
                    <ul className="plain-list">
                        {limits.map((limit) => {
                            const used = usedMinutes(usage, limit.domain);
                            const pending = pendingChange(limit);
                            return (
                                <li key={limit.id} className="limit">
                                    <div className="limit-info">
                                        <div className="limit-text">
                                            <span className="limit-domain">{limit.domain}</span>
                                            <span className="row-note">
                                                {pending ?? `${Math.floor(used)} / ${limit.minutes} min`}
                                            </span>
                                        </div>
                                        <div className="progress" data-over={used >= limit.minutes}>
                                            <div style={{ width: `${Math.min(100, (used / limit.minutes) * 100)}%` }} />
                                        </div>
                                    </div>
                                    {pending ? (
                                        <button
                                            type="button"
                                            className="button"
                                            onClick={() => change(limit.domain, limit.minutes)}
                                            aria-label={`Keep ${limit.minutes} minutes for ${limit.domain}`}
                                        >
                                            Keep
                                        </button>
                                    ) : (
                                        <button
                                            type="button"
                                            className="icon-button danger"
                                            onClick={() => change(limit.domain, null)}
                                            aria-label={`Remove limit for ${limit.domain}`}
                                        >
                                            <Icon name="remove" />
                                        </button>
                                    )}
                                </li>
                            );
                        })}
                    </ul>
                ) : (
                    limitsLoaded && <p className="empty">No limits set.</p>
                )}
                {!coversPrivateWindows && limits.length > 0 && (
                    <p className="description">
                        Private windows are not covered. Allow AQT Aura in private windows in the browser&apos;s
                        extension settings to include them.
                    </p>
                )}
            </div>
        </main>
    );
}
