import { blinkistAutosaveItem, getBlinkistBooksIndex } from '@/utils/blinkist';
import { getEnabledSources, goodlibSettingsItem, mergeSettings } from '@/utils/goodreads';
import { formatPlaybackSpeed, playbackSpeedItem } from '@/utils/playback';
import { currentLimits, timeLimitsItem } from '@/utils/time-limits';
import { youtubeTogglesItem } from '@/utils/youtube';
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { ENTRIES, searchEntries, type Entry, type EntryTarget, type FeatureScreen } from '../entries';
import { useEscape } from '../hooks/useEscape';
import { useStorageItem } from '../hooks/useStorageItem';
import { Icon } from './Icon';

interface SettingsListProps {
    readonly query: string;
    readonly onQueryChange: (query: string) => void;
    readonly activeId: string | null;
    readonly onActiveChange: (id: string | null) => void;
    readonly onOpen: (screen: FeatureScreen) => void;
}

const GROUPS = [...new Set(ENTRIES.map((entry) => entry.group))];

const KEY_STEPS: Readonly<Record<string, number>> = { ArrowDown: 1, ArrowUp: -1, PageDown: 10, PageUp: -10 };

function count(amount: number, noun: string): string {
    return `${amount} ${noun}${amount === 1 ? '' : 's'}`;
}

function scrollToRow(id: string) {
    document.getElementById(id)?.scrollIntoView({ block: 'nearest' });
}

export function SettingsList({ query, onQueryChange, activeId, onActiveChange, onOpen }: SettingsListProps) {
    const [youtube, setYoutube, youtubeLoaded] = useStorageItem(youtubeTogglesItem);
    const [goodlib, setGoodlib, goodlibLoaded] = useStorageItem(goodlibSettingsItem);
    const [autosave, setAutosave, autosaveLoaded] = useStorageItem(blinkistAutosaveItem);
    const [speed, , speedLoaded] = useStorageItem(playbackSpeedItem);
    const [limits, , limitsLoaded] = useStorageItem(timeLimitsItem);
    const [bookCount, setBookCount] = useState<number | null>(null);
    // The rows that were on when the filter was opened: a row switched off stays, so it can be switched back.
    const [onlyOn, setOnlyOn] = useState<ReadonlySet<string> | null>(null);
    const input = useRef<HTMLInputElement>(null);
    const list = useRef<HTMLDivElement>(null);

    // Toggling before the stored value has arrived would overwrite it.
    const loaded = youtubeLoaded && goodlibLoaded && autosaveLoaded && speedLoaded && limitsLoaded;
    const bookSources = mergeSettings(goodlib);
    const hasQuery = query.trim() !== '';
    const matches = useMemo(() => (hasQuery ? searchEntries(query) : ENTRIES), [hasQuery, query]);
    const visible = loaded ? matches.filter((entry) => !onlyOn || onlyOn.has(entry.id)) : [];
    const activeIndex = Math.max(
        0,
        visible.findIndex((entry) => entry.id === activeId),
    );
    const active = visible.at(activeIndex);

    useEffect(() => {
        void getBlinkistBooksIndex().then((books) => setBookCount(books.length));
    }, []);

    useEffect(() => {
        const selected = list.current?.querySelector('[aria-selected="true"]');
        if (loaded && selected) scrollToRow(selected.id);
    }, [loaded]);

    const isOn = (target: EntryTarget): boolean => {
        switch (target.kind) {
            case 'youtube':
                return youtube[target.elementId] === true;
            case 'bookSource':
                return bookSources[`${target.source}Enabled`];
            case 'blinkistAutosave':
                return autosave;
            case 'screen':
                return false;
        }
    };

    const activate = ({ target }: Entry) => {
        switch (target.kind) {
            case 'youtube':
                setYoutube(({ [target.elementId]: wasOn, ...rest }) =>
                    wasOn ? rest : { ...rest, [target.elementId]: true },
                );
                return;
            case 'bookSource':
                setGoodlib((current) => {
                    const key = `${target.source}Enabled` as const;
                    return { ...current, [key]: !mergeSettings(current)[key] };
                });
                return;
            case 'blinkistAutosave':
                setAutosave((current) => !current);
                return;
            case 'screen':
                onOpen(target.screen);
        }
    };

    const screenStatus = (screen: FeatureScreen): string => {
        switch (screen) {
            case 'speed':
                return formatPlaybackSpeed(speed);
            case 'timelimits': {
                const sites = currentLimits(limits).length;
                return sites > 0 ? count(sites, 'site') : 'None set';
            }
            case 'goodreads':
                return count(getEnabledSources(bookSources).length, 'source');
            case 'blinkist':
                return bookCount === null ? '' : count(bookCount, 'book');
        }
    };

    const showFromTop = () => {
        onActiveChange(null);
        list.current?.scrollTo(0, 0);
        input.current?.focus();
    };

    const search = (next: string) => {
        onQueryChange(next);
        showFromTop();
    };

    const filterOn = (enabled: boolean) => {
        setOnlyOn(enabled ? new Set(onEntries.map((entry) => entry.id)) : null);
        showFromTop();
    };

    const handleEscape = () => {
        if (query) search('');
        else filterOn(false);
    };
    useEscape(query || onlyOn ? handleEscape : null);

    const handleKeyDown = (event: KeyboardEvent) => {
        if (event.nativeEvent.isComposing || !active) return;

        const step = KEY_STEPS[event.key];
        if (step) {
            event.preventDefault();
            const next = visible.at(Math.max(0, Math.min(visible.length - 1, activeIndex + step))) ?? active;
            onActiveChange(next.id);
            scrollToRow(next.id);
        } else if (event.key === 'Enter') {
            event.preventDefault();
            if (event.repeat) return;
            onActiveChange(active.id);
            activate(active);
        }
    };

    const onEntries = ENTRIES.filter((entry) => isOn(entry.target));

    const renderRow = (entry: Entry) => {
        const { target } = entry;
        const isToggle = target.kind !== 'screen';
        return (
            <div
                key={entry.id}
                id={entry.id}
                role="option"
                className="row"
                aria-selected={entry === active}
                aria-checked={isToggle ? isOn(target) : undefined}
                onClick={() => {
                    onActiveChange(entry.id);
                    activate(entry);
                }}
            >
                <span className="row-label">{entry.label}</span>
                {isToggle ? (
                    <>
                        {hasQuery && <span className="row-note">{entry.group}</span>}
                        <span className="switch" aria-hidden="true" />
                    </>
                ) : (
                    <>
                        <span className="row-note">{screenStatus(target.screen)}</span>
                        <Icon name="open" />
                    </>
                )}
            </div>
        );
    };

    const renderGroup = (group: string) => {
        const entries = visible.filter((entry) => entry.group === group);
        if (entries.length === 0) return null;
        const onCount = entries.filter((entry) => isOn(entry.target)).length;
        return (
            <div key={group} role="group" aria-label={group} className="group">
                <div className="group-heading" aria-hidden="true">
                    <span>{group}</span>
                    {onCount > 0 && <span className="group-count">{onCount} on</span>}
                </div>
                {entries.map(renderRow)}
            </div>
        );
    };

    const emptyMessage = hasQuery
        ? `${onlyOn ? 'Nothing that is on' : 'Nothing'} matches "${query.trim()}".`
        : 'Nothing is on.';

    return (
        <main className="screen">
            <h1 className="sr-only">AQT Aura settings</h1>
            <div className="top-bar">
                <Icon name="search" />
                <input
                    ref={input}
                    type="search"
                    className="search"
                    value={query}
                    onChange={(e) => search(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Search settings"
                    autoFocus
                    autoComplete="off"
                    spellCheck={false}
                    role="combobox"
                    aria-label="Search settings"
                    aria-autocomplete="list"
                    aria-expanded={visible.length > 0}
                    aria-controls="settings"
                    aria-activedescendant={active?.id}
                />
                <button
                    type="button"
                    className="button"
                    aria-pressed={onlyOn !== null}
                    aria-label={`Show only what is on (${onEntries.length})`}
                    title="Show only what is on"
                    onClick={() => filterOn(!onlyOn)}
                >
                    On <span className="button-count">{loaded && onEntries.length}</span>
                </button>
            </div>

            <div
                ref={list}
                id="settings"
                role="listbox"
                aria-label="Settings"
                className="screen-body"
                tabIndex={-1}
                // Keeps the caret in the search field, so typing goes on after a click on a row.
                onMouseDown={(e) => e.preventDefault()}
            >
                {hasQuery ? visible.map(renderRow) : GROUPS.map(renderGroup)}
            </div>
            <p role="status" className={visible.length > 0 ? 'sr-only' : 'empty overlay'}>
                {loaded && (visible.length > 0 ? count(visible.length, 'setting') : emptyMessage)}
            </p>
        </main>
    );
}
