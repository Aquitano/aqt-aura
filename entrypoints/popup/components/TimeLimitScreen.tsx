import { parseDomainInput, timeLimitsItem, usageItem, usedMinutes } from '@/utils/time-limits';
import { useState } from 'react';
import { useStorageItem } from '../hooks/useStorageItem';
import { Icon } from './Icon';
import { ScreenHeader } from './ScreenHeader';

interface TimeLimitScreenProps {
    readonly onBack: () => void;
}

export function TimeLimitScreen({ onBack }: TimeLimitScreenProps) {
    const [limits, setLimits, limitsLoaded] = useStorageItem(timeLimitsItem);
    const [usage] = useStorageItem(usageItem);
    const [newDomain, setNewDomain] = useState('');
    const [newLimit, setNewLimit] = useState('');
    const [error, setError] = useState('');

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

        setLimits((current) => [
            ...current.filter((limit) => limit.domain !== domain),
            { id: crypto.randomUUID(), domain, minutes },
        ]);
        setNewDomain('');
        setNewLimit('');
        setError('');
        e.currentTarget.querySelector('input')?.focus();
    };

    const handleDelete = (id: string) => {
        setLimits((current) => current.filter((limit) => limit.id !== id));
    };

    return (
        <main className="screen">
            <ScreenHeader title="Time limits" onBack={onBack} />
            <div className="screen-body padded">
                <p className="description">
                    Daily limits per site, subdomains included. A site is covered once its minutes are used up.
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
                    <button type="submit" className="button primary">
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
                            return (
                                <li key={limit.id} className="limit">
                                    <div className="limit-info">
                                        <div className="limit-text">
                                            <span className="limit-domain">{limit.domain}</span>
                                            <span className="row-note">
                                                {Math.floor(used)} / {limit.minutes} min
                                            </span>
                                        </div>
                                        <div className="progress" data-over={used >= limit.minutes}>
                                            <div style={{ width: `${Math.min(100, (used / limit.minutes) * 100)}%` }} />
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        className="icon-button danger"
                                        onClick={() => handleDelete(limit.id)}
                                        aria-label={`Remove limit for ${limit.domain}`}
                                    >
                                        <Icon name="remove" />
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                ) : (
                    limitsLoaded && <p className="empty">No limits set.</p>
                )}
            </div>
        </main>
    );
}
