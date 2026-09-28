import { useState } from 'react';
import './App.css';
import { BlinkistScreen } from './components/BlinkistScreen';
import { GoodreadsScreen } from './components/GoodreadsScreen';
import { HomeScreen, type FeatureScreen } from './components/HomeScreen';
import { TimeLimitScreen } from './components/TimeLimitScreen';
import { YouTubeScreen } from './components/YouTubeScreen';

type Screen = 'home' | FeatureScreen;

export default function App() {
    const [screen, setScreen] = useState<Screen>('home');
    const goHome = () => setScreen('home');

    return (
        <div className="container">
            <header className="main-header">
                <div className="header-brand">
                    <div className="logo-placeholder">AQT</div>
                    <h1>AQT Aura</h1>
                </div>
            </header>

            <main>
                {screen === 'home' && <HomeScreen onNavigate={setScreen} />}
                {screen === 'youtube' && <YouTubeScreen onBack={goHome} />}
                {screen === 'timelimits' && <TimeLimitScreen onBack={goHome} />}
                {screen === 'goodreads' && <GoodreadsScreen onBack={goHome} />}
                {screen === 'blinkist' && <BlinkistScreen onBack={goHome} />}
            </main>
        </div>
    );
}
