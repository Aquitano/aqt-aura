import { useCallback, useEffect, useRef, useState } from 'react';
import type { WxtStorageItem } from 'wxt/utils/storage';

type Updater<T> = T | ((current: T) => T);

/** Mirrors a storage item in React state, following changes made by other extension contexts. */
export function useStorageItem<T>(item: WxtStorageItem<T, Record<string, unknown>>) {
    const [value, setValue] = useState<T>(item.fallback);
    const [loaded, setLoaded] = useState(false);
    const latest = useRef(value);

    useEffect(() => {
        let active = true;
        void item.getValue().then((stored) => {
            if (!active) return;
            latest.current = stored;
            setValue(stored);
            setLoaded(true);
        });
        const unwatch = item.watch((next) => {
            latest.current = next;
            setValue(next);
        });
        return () => {
            active = false;
            unwatch();
        };
    }, [item]);

    const update = useCallback(
        (next: Updater<T>) => {
            const resolved = typeof next === 'function' ? (next as (current: T) => T)(latest.current) : next;
            latest.current = resolved;
            setValue(resolved);
            item.setValue(resolved).catch((error: unknown) => {
                console.error(`[AQT] Failed to save ${item.key}:`, error);
            });
        },
        [item],
    );

    return [value, update, loaded] as const;
}
