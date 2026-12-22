import type { ContentScriptContext } from 'wxt/utils/content-script-context';
import type { WxtStorageItem } from 'wxt/utils/storage';

/** Watches a storage item for as long as the content script runs. */
export function watchItem<T>(
    ctx: ContentScriptContext,
    item: WxtStorageItem<T, Record<string, unknown>>,
    onChange: (value: T) => void,
): void {
    const unwatch = item.watch(onChange);
    ctx.onInvalidated(() => {
        // Reloading the extension already took the listener and the storage API away from this script.
        if (browser.runtime?.id) unwatch();
    });
}
