import { useState } from 'react';
import './App.css';
import { BlinkistScreen } from './components/BlinkistScreen';
import { GoodreadsScreen } from './components/GoodreadsScreen';
import { SettingsList } from './components/SettingsList';
import { SpeedScreen } from './components/SpeedScreen';
import { TimeLimitScreen } from './components/TimeLimitScreen';
import type { FeatureScreen } from './entries';

export default function App() {
    const [screen, setScreen] = useState<FeatureScreen | null>(null);
    // Kept here so that going back returns to the same results and row.
    const [query, setQuery] = useState('');
    const [activeId, setActiveId] = useState<string | null>(null);
    const goBack = () => setScreen(null);

    switch (screen) {
        case 'speed':
            return <SpeedScreen onBack={goBack} />;
        case 'timelimits':
            return <TimeLimitScreen onBack={goBack} />;
        case 'goodreads':
            return <GoodreadsScreen onBack={goBack} />;
        case 'blinkist':
            return <BlinkistScreen onBack={goBack} />;
        case null:
            return (
                <SettingsList
                    query={query}
                    onQueryChange={setQuery}
                    activeId={activeId}
                    onActiveChange={setActiveId}
                    onOpen={setScreen}
                />
            );
    }
}
