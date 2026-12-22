import type { ReactNode } from 'react';
import { useEscape } from '../hooks/useEscape';
import { Icon } from './Icon';

interface ScreenHeaderProps {
    readonly title: string;
    readonly onBack: () => void;
    /** What Escape does while the screen has something of its own to dismiss first. */
    readonly onEscape?: () => void;
    readonly children?: ReactNode;
}

export function ScreenHeader({ title, onBack, onEscape, children }: ScreenHeaderProps) {
    useEscape(onEscape ?? onBack);

    return (
        <header className="top-bar">
            <button className="icon-button" onClick={onBack} type="button" aria-label="Back">
                <Icon name="back" />
            </button>
            <h1 className="screen-title">{title}</h1>
            {children}
        </header>
    );
}
