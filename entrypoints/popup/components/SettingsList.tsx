import { useEffect, useMemo, useRef, type KeyboardEvent } from 'react';
import { count, ENTRIES, searchEntries, useSettings, type Entry, type ScreenEntry } from '../entries';
import { useEscape } from '../hooks/useEscape';
import { Icon } from './Icon';

interface SettingsListProps {
    readonly query: string;
    readonly onQueryChange: (query: string) => void;
    readonly activeId: string | null;
    readonly onActiveChange: (id: string | null) => void;
    /** Keep rows visible after switching them off so the user can switch them back. */
    readonly onlyOn: ReadonlySet<string> | null;
    readonly onFilterChange: (ids: ReadonlySet<string> | null) => void;
    readonly onOpen: (entry: ScreenEntry) => void;
}

const GROUPS = [...new Set(ENTRIES.map((entry) => entry.group))];

const KEY_STEPS: Readonly<Record<string, number>> = { ArrowDown: 1, ArrowUp: -1, PageDown: 10, PageUp: -10 };

function scrollToRow(id: string) {
    document.getElementById(id)?.scrollIntoView({ block: 'nearest' });
}

export function SettingsList({
    query,
    onQueryChange,
    activeId,
    onActiveChange,
    onlyOn,
    onFilterChange,
    onOpen,
}: SettingsListProps) {
    const settings = useSettings();
    const input = useRef<HTMLInputElement>(null);
    const list = useRef<HTMLDivElement>(null);

    const { loaded } = settings;
    const hasQuery = query.trim() !== '';
    const [limits] = settings.limits;
    const matches = useMemo(() => (hasQuery ? searchEntries(query, limits) : ENTRIES), [hasQuery, query, limits]);
    const visible = loaded ? matches.filter((entry) => !onlyOn || onlyOn.has(entry.id)) : [];
    const activeIndex = Math.max(
        0,
        visible.findIndex((entry) => entry.id === activeId),
    );
    const active = visible.at(activeIndex);

    useEffect(() => {
        const selected = list.current?.querySelector('[aria-selected="true"]');
        if (loaded && selected) scrollToRow(selected.id);
    }, [loaded]);

    const isOn = (entry: Entry) => entry.isOn?.(settings) ?? false;
    const onEntries = ENTRIES.filter(isOn);

    const activate = (entry: Entry) => {
        if ('Screen' in entry) onOpen(entry);
        else entry.toggle(settings);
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
        onFilterChange(enabled ? new Set(onEntries.map((entry) => entry.id)) : null);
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

    const renderRow = (entry: Entry) => {
        const isToggle = 'toggle' in entry;
        return (
            <div
                key={entry.id}
                id={entry.id}
                role="option"
                className="row"
                aria-selected={entry === active}
                aria-checked={isToggle ? isOn(entry) : undefined}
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
                        <span className="row-note">{entry.status(settings)}</span>
                        <Icon name="open" />
                    </>
                )}
            </div>
        );
    };

    const renderGroup = (group: string) => {
        const entries = visible.filter((entry) => entry.group === group);
        if (entries.length === 0) return null;
        const onCount = entries.filter(isOn).length;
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
