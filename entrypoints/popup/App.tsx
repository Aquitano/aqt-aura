import { useCallback, useState } from 'react';
import './App.css';
import { OnboardingScreen } from './components/OnboardingScreen';
import { SettingsList } from './components/SettingsList';
import type { ScreenEntry } from './entries';
import { onboardingCompleteItem, onboardingVersionItem, shouldShowOnboarding } from '@/utils/onboarding';
import { useStorageItem } from './hooks/useStorageItem';

export default function App() {
    const [onboardingComplete, , onboardingLoaded] = useStorageItem(onboardingCompleteItem);
    const [onboardingVersion, , onboardingVersionLoaded] = useStorageItem(onboardingVersionItem);
    const [onboardingSession, setOnboardingSession] = useState<boolean | null>(null);
    const [opened, setOpened] = useState<ScreenEntry | null>(null);
    // Kept here so that going back returns to the same results and row.
    const [query, setQuery] = useState('');
    const [activeId, setActiveId] = useState<string | null>(null);
    const [onlyOn, setOnlyOn] = useState<ReadonlySet<string> | null>(null);

    const onboardingReady = onboardingLoaded && onboardingVersionLoaded;
    const storedOnboarding = onboardingReady ? shouldShowOnboarding(onboardingComplete, onboardingVersion) : null;
    const showOnboarding = onboardingSession ?? storedOnboarding;
    const keepOnboardingOpen = useCallback(() => setOnboardingSession(true), []);
    const finishOnboarding = useCallback(() => setOnboardingSession(false), []);

    if (!onboardingReady || showOnboarding === null) {
        return <main className="screen" aria-label="Loading AQT Aura" />;
    }
    if (showOnboarding) {
        return <OnboardingScreen onSessionStart={keepOnboardingOpen} onFinish={finishOnboarding} />;
    }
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
