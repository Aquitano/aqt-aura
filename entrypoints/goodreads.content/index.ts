import {
    buildSearchQuery,
    buildSourceUrl,
    CHIP_ATTR,
    CHIP_CLASS,
    CHIPS_WRAP_ATTR,
    DEFAULT_GOODLIB_SETTINGS,
    findFirstMatch,
    findFirstMatchText,
    getCurrentSite,
    getCurrentSiteConfig,
    getEnabledSources,
    goodlibSettingsItem,
    isLightThemeSite,
    isSupportedBookPage,
    mergeSettings,
    normalizeText,
    SOURCE_META,
    type GoodlibSettings,
    type SourceKey,
} from '@/utils/goodreads';
import { watchItem } from '@/utils/watch-item';
import './style.css';

export default defineContentScript({
    matches: [
        'https://www.goodreads.com/book/*',
        'https://hardcover.app/*',
        'https://app.thestorygraph.com/*',
        'https://www.thestorygraph.com/*',
    ],
    runAt: 'document_idle',

    async main(ctx) {
        let settings: GoodlibSettings = DEFAULT_GOODLIB_SETTINGS;
        let pendingUpdate: number | null = null;
        let cachedTitleElement: WeakRef<HTMLElement> | null = null;
        let chipsTitle: string | null = null;

        function getTitleElement(): HTMLElement | null {
            const cached = cachedTitleElement?.deref();
            if (cached?.isConnected) return cached;

            const config = getCurrentSiteConfig();
            if (!config) return null;

            const site = getCurrentSite();

            // Hardcover: verify title by checking for author link nearby
            if (site === 'hardcover') {
                for (const selector of config.titleSelectors) {
                    const nodes = document.querySelectorAll(selector);
                    for (const node of nodes) {
                        if (!(node instanceof HTMLElement)) continue;
                        if (!node.textContent?.trim()) continue;

                        const authorLink = node.parentElement?.querySelector('a[href^="/authors/"]');
                        if (authorLink) {
                            cachedTitleElement = new WeakRef(node);
                            return node;
                        }
                    }
                }
                return null;
            }

            const el = findFirstMatch(config.titleSelectors);
            if (el) {
                cachedTitleElement = new WeakRef(el);
            }
            return el;
        }

        function getCleanBookTitle(titleEl: HTMLElement): string {
            return normalizeText(titleEl.textContent ?? '');
        }

        function getPrimaryAuthor(): string {
            const config = getCurrentSiteConfig();
            if (!config) return '';

            const site = getCurrentSite();

            if (site === 'hardcover') {
                const titleEl = getTitleElement();
                const parentBlock = titleEl?.parentElement;
                if (parentBlock) {
                    const authorLink = parentBlock.querySelector('a[href^="/authors/"]');
                    if (authorLink instanceof HTMLElement) {
                        return normalizeText(authorLink.textContent ?? '');
                    }
                }
                return '';
            }

            return findFirstMatchText(config.authorSelectors);
        }

        function createChip(source: SourceKey, url: string): HTMLAnchorElement {
            const meta = SOURCE_META[source];

            const chip = document.createElement('a');
            chip.setAttribute(CHIP_ATTR, source);
            chip.className = `${CHIP_CLASS} ${CHIP_CLASS}--${source}`;
            chip.href = url;
            chip.target = '_blank';
            chip.rel = 'noopener noreferrer';

            if (isLightThemeSite()) {
                chip.dataset.site = 'light';
            }

            const icon = document.createElement('span');
            icon.className = 'goodlib-chip-icon';

            const glyph = document.createElement('span');
            glyph.className =
                meta.glyph.length > 1 ? 'goodlib-chip-glyph goodlib-chip-glyph--wide' : 'goodlib-chip-glyph';
            glyph.textContent = meta.glyph;

            const label = document.createElement('span');
            label.className = 'goodlib-chip-label';
            label.textContent = meta.label;

            icon.appendChild(glyph);
            chip.append(icon, label);
            return chip;
        }

        function removeAllChips(): void {
            const wrapper = document.querySelector(`[${CHIPS_WRAP_ATTR}]`);
            if (wrapper) {
                wrapper.remove();
            }
            document.querySelectorAll(`[${CHIP_ATTR}]`).forEach((el) => el.remove());
            chipsTitle = null;
        }

        function injectChips(): void {
            const enabledSources = getEnabledSources(settings);
            if (enabledSources.length === 0) {
                removeAllChips();
                return;
            }

            const titleEl = getTitleElement();
            const bookTitle = titleEl && getCleanBookTitle(titleEl);
            if (!bookTitle) return;

            const searchQuery = buildSearchQuery(bookTitle, getPrimaryAuthor());
            const chips = enabledSources.map((source) =>
                createChip(source, buildSourceUrl(source, searchQuery, settings)),
            );
            chipsTitle = bookTitle;

            let wrapper = document.querySelector(`[${CHIPS_WRAP_ATTR}]`);
            const wrapperExists = !!wrapper;
            if (!wrapper) {
                wrapper = document.createElement('div');
                wrapper.setAttribute(CHIPS_WRAP_ATTR, 'true');
                wrapper.className = 'goodlib-chip-wrap';
            }

            const current = [...wrapper.querySelectorAll<HTMLAnchorElement>(`[${CHIP_ATTR}]`)].map((chip) => chip.href);
            if (current.length === chips.length && chips.every((chip, i) => chip.href === current[i])) return;
            wrapper.replaceChildren(...chips);

            if (!wrapperExists) {
                titleEl.after(wrapper);
            }
        }

        function refresh(): void {
            if (isSupportedBookPage()) {
                injectChips();
            } else {
                removeAllChips();
            }
        }

        function scheduleUpdate(): void {
            if (pendingUpdate !== null) {
                cancelIdleCallback(pendingUpdate);
            }

            // Not ctx.requestIdleCallback: it registers a listener per call that lives as long as the page.
            pendingUpdate = requestIdleCallback(
                () => {
                    pendingUpdate = null;
                    refresh();
                },
                { timeout: 200 },
            );
        }

        // Sites re-render the title block on their own. Re-inject only when that removed the chips or
        // changed the title in place, as SPAs do when navigating between books.
        const observer = new MutationObserver((mutations) => {
            const titleEl = getTitleElement();
            const chipsCurrent = titleEl !== null && getCleanBookTitle(titleEl) === chipsTitle;
            if (chipsCurrent && !mutations.some(removesChips)) return;

            scheduleUpdate();
        });

        settings = mergeSettings(await goodlibSettingsItem.getValue());
        refresh();
        observer.observe(document.body, { childList: true, subtree: true });

        watchItem(ctx, goodlibSettingsItem, (value) => {
            settings = mergeSettings(value);
            refresh();
        });

        // Hardcover and StoryGraph navigate client-side, which never reloads this script.
        ctx.addEventListener(window, 'wxt:locationchange', () => {
            cachedTitleElement = null;
            removeAllChips();
            scheduleUpdate();
        });

        ctx.onInvalidated(() => {
            if (pendingUpdate !== null) cancelIdleCallback(pendingUpdate);
            observer.disconnect();
            removeAllChips();
        });
    },
});

function removesChips(mutation: MutationRecord): boolean {
    for (const node of mutation.removedNodes) {
        if (
            node instanceof HTMLElement &&
            (node.hasAttribute(CHIPS_WRAP_ATTR) || node.querySelector(`[${CHIPS_WRAP_ATTR}]`))
        ) {
            return true;
        }
    }
    return false;
}
