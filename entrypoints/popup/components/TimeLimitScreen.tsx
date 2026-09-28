import { timeLimitsItem, usageItem } from '@/utils/storage';
import { parseDomainInput, usedMinutes } from '@/utils/time-limits';
import { useState } from 'react';
import { useStorageItem } from '../hooks/useStorageItem';
import { ScreenHeader } from './ScreenHeader';

interface TimeLimitScreenProps {
    readonly onBack: () => void;
}

export function TimeLimitScreen({ onBack }: TimeLimitScreenProps) {
    const [limits, setLimits] = useStorageItem(timeLimitsItem);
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
    };

    const handleDelete = (id: string) => {
        setLimits((current) => current.filter((limit) => limit.id !== id));
    };

    return (
        <div className="screen-content fade-in">
            <ScreenHeader title="Time Limits" onBack={onBack} />

            <p className="section-description">
                Set daily caps for distracting sites and track how much of the budget is already gone.
            </p>

            <div className="time-limit-shell">
                <form onSubmit={handleAdd} className="add-limit-form" noValidate>
                    <input
                        type="text"
                        placeholder="Domain (e.g. reddit.com)"
                        value={newDomain}
                        onChange={(e) => setNewDomain(e.target.value)}
                        className="input-field"
                        autoComplete="off"
                        spellCheck={false}
                    />
                    <div className="limit-form-row">
                        <input
                            type="number"
                            min="1"
                            placeholder="Limit (mins)"
                            value={newLimit}
                            onChange={(e) => setNewLimit(e.target.value)}
                            className="input-field input-field-compact"
                        />
                        <button type="submit" className="action-button primary">
                            Add Limit
                        </button>
                    </div>
                    {error && (
                        <p className="form-error" role="alert">
                            {error}
                        </p>
                    )}
                </form>

                <div className="limits-list">
                    {limits.map((limit) => {
                        const used = usedMinutes(usage, limit.domain);
                        const pct = Math.min(100, (used / limit.minutes) * 100);

                        return (
                            <div key={limit.id} className="limit-item">
                                <div className="limit-info">
                                    <div className="limit-domain">{limit.domain}</div>
                                    <div className="limit-progress-bar">
                                        <div
                                            className="limit-progress-fill"
                                            style={{
                                                width: `${pct}%`,
                                                backgroundColor: pct >= 100 ? '#ff4444' : '#4CAF50',
                                            }}
                                        />
                                    </div>
                                    <div className="limit-stats">
                                        {Math.floor(used)} / {limit.minutes} mins
                                    </div>
                                </div>
                                <button
                                    onClick={() => handleDelete(limit.id)}
                                    className="delete-button"
                                    type="button"
                                    aria-label={`Remove limit for ${limit.domain}`}
                                >
                                    ×
                                </button>
                            </div>
                        );
                    })}
                    {limits.length === 0 && <div className="empty-state">No limits set.</div>}
                </div>
            </div>
        </div>
    );
}
