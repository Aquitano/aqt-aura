import { useEffect, useEffectEvent } from 'react';

/** Runs the handler on Escape. With null the key keeps its default, which closes the popup. */
export function useEscape(handler: (() => void) | null) {
    const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
        if (event.key !== 'Escape' || event.isComposing || !handler) return;
        event.preventDefault();
        handler();
    });

    useEffect(() => {
        const listener = (event: KeyboardEvent) => onKeyDown(event);
        document.addEventListener('keydown', listener);
        return () => document.removeEventListener('keydown', listener);
    }, []);
}
