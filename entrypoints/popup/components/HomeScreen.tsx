import type { CSSProperties, ReactNode } from 'react';

export type FeatureScreen = 'youtube' | 'timelimits' | 'goodreads' | 'blinkist';

interface HomeScreenProps {
    readonly onNavigate: (screen: FeatureScreen) => void;
}

interface Feature {
    readonly screen: FeatureScreen;
    readonly title: string;
    readonly description: string;
    readonly iconClass: string;
    readonly iconStyle?: CSSProperties;
    readonly icon: ReactNode;
}

const FEATURES: readonly Feature[] = [
    {
        screen: 'youtube',
        title: 'YouTube',
        description: 'Customize focus & appearance',
        iconClass: 'yt-icon',
        icon: (
            <svg viewBox="0 0 24 24" fill="currentColor" width="24" height="24">
                <path d="M8 5v14l11-7z" />
            </svg>
        ),
    },
    {
        screen: 'timelimits',
        title: 'Time Limits',
        description: 'Set daily usage limits',
        iconClass: 'generic-icon',
        icon: (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="24" height="24">
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
            </svg>
        ),
    },
    {
        screen: 'goodreads',
        title: 'Book Search',
        description: 'Quick links on Goodreads & more',
        iconClass: 'generic-icon',
        iconStyle: { background: 'rgba(0, 209, 178, 0.1)', color: '#00d1b2' },
        icon: (
            <svg viewBox="0 0 24 24" fill="currentColor" width="24" height="24">
                <path d="M6 4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2H6zm5 2h2v7h-2V6zm0 8h2v2h-2v-2z" />
            </svg>
        ),
    },
    {
        screen: 'blinkist',
        title: 'Blinkist Library',
        description: 'Read saved book summaries offline',
        iconClass: 'generic-icon',
        iconStyle: { background: 'rgba(168, 85, 247, 0.12)', color: '#c084fc' },
        icon: (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="24" height="24">
                <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" fill="currentColor" />
            </svg>
        ),
    },
];

export function HomeScreen({ onNavigate }: HomeScreenProps) {
    return (
        <div className="screen-content">
            {FEATURES.map((feature) => (
                <button
                    key={feature.screen}
                    className="nav-card"
                    onClick={() => onNavigate(feature.screen)}
                    type="button"
                >
                    <div className={`nav-card-icon ${feature.iconClass}`} style={feature.iconStyle}>
                        {feature.icon}
                    </div>
                    <div className="nav-card-info">
                        <h3>{feature.title}</h3>
                        <p>{feature.description}</p>
                    </div>
                    <div className="nav-arrow">→</div>
                </button>
            ))}
        </div>
    );
}
