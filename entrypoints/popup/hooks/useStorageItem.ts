import { useCallback, useEffect, useRef, useState } from 'react';
import type { WxtStorageItem } from 'wxt/utils/storage';

type Updater<T> = T | ((current: T) => T);

/** Mirrors a storage item in React state, following changes made by other extension contexts. */
export function useStorageItem<T>(item: WxtStorageItem<T, Record<string, unknown>>) {
    const [value, setValue] = useState<T>(item.fallback);
    const [loaded, setLoaded] = useState(false);
    const latest = useRef(value);
    const pendingWrites = useRef(0);

    const receive = useCallback((next: T) => {
        latest.current = next;
        setValue(next);
    }, []);

    useEffect(() => {
        let active = true;
        void item.getValue().then((stored) => {
            if (!active) return;
            receive(stored);
            setLoaded(true);
        });
        // onChanged also echoes this popup's own writes, and a late echo would roll back input typed
        // since. Ignore changes while writes are in flight and re-read once they have all settled.
        const unwatch = item.watch((next) => {
            if (pendingWrites.current === 0) receive(next);
        });
        return () => {
            active = false;
            unwatch();
        };
    }, [item, receive]);

    const update = useCallback(
        (next: Updater<T>) => {
            const resolved = typeof next === 'function' ? (next as (current: T) => T)(latest.current) : next;
            receive(resolved);
            pendingWrites.current++;
            item.setValue(resolved)
                .catch((error: unknown) => {
                    console.error(`[AQT] Failed to save ${item.key}:`, error);
                })
                .finally(() => {
                    pendingWrites.current--;
                    if (pendingWrites.current > 0) return;
                    void item.getValue().then((stored) => {
                        if (pendingWrites.current === 0) receive(stored);
                    });
                });
        },
        [item, receive],
    );

    return [value, update, loaded] as const;
}
