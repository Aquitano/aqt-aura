import { useEffect, useState } from 'react';
import './App.css';
import { OnboardingScreen } from './components/OnboardingScreen';
import { SettingsList } from './components/SettingsList';
import type { ScreenEntry } from './entries';
import { hasExistingAuraSettings, onboardingCompleteItem } from '@/utils/onboarding';
import { useStorageItem } from './hooks/useStorageItem';

export default function App() {
    const [onboardingComplete, setOnboardingComplete, onboardingLoaded] = useStorageItem(onboardingCompleteItem);
    const [migrationChecked, setMigrationChecked] = useState(false);
    const [opened, setOpened] = useState<ScreenEntry | null>(null);
    // Kept here so that going back returns to the same results and row.
    const [query, setQuery] = useState('');
    const [activeId, setActiveId] = useState<string | null>(null);
    const [onlyOn, setOnlyOn] = useState<ReadonlySet<string> | null>(null);

    useEffect(() => {
        if (!onboardingLoaded) return;
        let active = true;
        void hasExistingAuraSettings()
            .then((hasSettings) => {
                if (!active) return;
                if (hasSettings && !onboardingComplete) setOnboardingComplete(true);
                setMigrationChecked(true);
            })
            .catch((error: unknown) => {
                console.error('[AQT] Failed to check existing settings:', error);
                if (active) setMigrationChecked(true);
            });
        return () => {
            active = false;
        };
    }, [onboardingComplete, onboardingLoaded, setOnboardingComplete]);

    if (!onboardingLoaded || !migrationChecked) return <main className="screen" aria-label="Loading AQT Aura" />;
    if (!onboardingComplete) return <OnboardingScreen />;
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
