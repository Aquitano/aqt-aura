import { useState } from 'react';
import './App.css';
import { SettingsList } from './components/SettingsList';
import type { ScreenEntry } from './entries';

export default function App() {
    const [opened, setOpened] = useState<ScreenEntry | null>(null);
    // Kept here so that going back returns to the same results and row.
    const [query, setQuery] = useState('');
    const [activeId, setActiveId] = useState<string | null>(null);
    const [onlyOn, setOnlyOn] = useState<ReadonlySet<string> | null>(null);

    if (opened) return <opened.Screen onBack={() => setOpened(null)} />;

    return (
        <SettingsList
            query={query}
            onQueryChange={setQuery}
            activeId={activeId}
            onActiveChange={setActiveId}
            onlyOn={onlyOn}
            onFilterChange={setOnlyOn}
            onOpen={setOpened}
        />
    );
}
