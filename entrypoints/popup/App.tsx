import { useEffect, useState } from 'react';
import './App.css';
import { OnboardingScreen } from './components/OnboardingScreen';
import { SettingsList } from './components/SettingsList';
import type { ScreenEntry } from './entries';
import {
    hasExistingAuraSettings,
    onboardingCompleteItem,
    onboardingVersionItem,
    shouldShowOnboarding,
} from '@/utils/onboarding';
import { useStorageItem } from './hooks/useStorageItem';

export default function App() {
    const [onboardingComplete, setOnboardingComplete, onboardingLoaded] = useStorageItem(onboardingCompleteItem);
    const [onboardingVersion, , onboardingVersionLoaded] = useStorageItem(onboardingVersionItem);
    const [opened, setOpened] = useState<ScreenEntry | null>(null);
    // Kept here so that going back returns to the same results and row.
    const [query, setQuery] = useState('');
    const [activeId, setActiveId] = useState<string | null>(null);
    const [onlyOn, setOnlyOn] = useState<ReadonlySet<string> | null>(null);

    const onboardingNeedsRefresh = shouldShowOnboarding(onboardingComplete, onboardingVersion);

    useEffect(() => {
        // Existing installs from before onboarding have settings but no completion flag.
        // Keep this compatibility check in the background so it can never delay the first paint.
        if (!onboardingLoaded || !onboardingVersionLoaded || onboardingComplete) return;
        let active = true;
        void hasExistingAuraSettings()
            .then((hasSettings) => {
                if (!active) return;
                if (hasSettings && !onboardingComplete) setOnboardingComplete(true);
            })
            .catch((error: unknown) => {
                console.error('[AQT] Failed to check existing settings:', error);
            });
        return () => {
            active = false;
        };
    }, [onboardingComplete, onboardingLoaded, onboardingVersionLoaded, setOnboardingComplete]);

    if (!onboardingLoaded || !onboardingVersionLoaded) return <main className="screen" aria-label="Loading AQT Aura" />;
    if (onboardingNeedsRefresh) return <OnboardingScreen />;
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
