import type { ContentScriptContext } from 'wxt/utils/content-script-context';
import { YOUTUBE_ELEMENTS, type PageType, type YoutubeElement, type YoutubeToggles } from '@/utils/youtube';

const STYLE_ID = 'aqt-youtube-tweaks';
const XPATH_HIDDEN_ATTR = 'data-aqt-hidden';
const XPATH_PASS_DELAY_MS = 250;

export function buildStylesheet(elements: readonly YoutubeElement[]): string {
    const rules: string[] = [];

    for (const element of elements) {
        const scope = pageScope(element.pageTypes);
        if (element.css) {
            rules.push(
                `${scope}:is(${element.css}) { ${element.property ?? 'display'}: ${element.value ?? 'none'} !important; }`,
            );
        }
        for (const extra of element.extraRules ?? []) {
            rules.push(`${scope}:is(${extra.css}) { ${extra.property}: ${extra.value} !important; }`);
        }
    }

    return rules.join('\n');
}

function selectByXPath(xpath: string): HTMLElement[] {
    const snapshot = document.evaluate(xpath, document, null, XPathResult.UNORDERED_NODE_SNAPSHOT_TYPE, null);
    const nodes: HTMLElement[] = [];
    for (let i = 0; i < snapshot.snapshotLength; i++) {
        const node = snapshot.snapshotItem(i);
        if (node instanceof HTMLElement) nodes.push(node);
    }
    return nodes;
}

function pageScope(pageTypes: readonly PageType[]): string {
    if (pageTypes.length === 0) return '';
    const pages = pageTypes.map((pageType) => `[data-aqt-page="${pageType}"]`).join(', ');
    return `:root:is(${pages}) `;
}

/**
 * Applies the enabled YouTube tweaks. CSS rules cover almost everything; the few XPath-only rules are
 * re-evaluated on DOM changes while one applies to the page.
 */
export class ElementHider {
    private readonly style = document.createElement('style');
    private enabled: readonly YoutubeElement[] = [];
    private xpaths: readonly string[] = [];
    private observer: MutationObserver | null = null;
    private pageType: PageType | null = null;
    private passTimer: number | undefined;

    constructor(ctx: ContentScriptContext) {
        this.style.id = STYLE_ID;
        ctx.onInvalidated(() => this.destroy());
    }

    apply(toggles: YoutubeToggles): void {
        // These two panels share a single heading in YouTube's grouped sidebar.
        const hideMore = toggles['explore-panel'] && toggles['more-from-youtube-panel'];
        this.enabled = YOUTUBE_ELEMENTS.filter(({ id }) => toggles[id] || (id === 'more-menu' && hideMore));
        this.render();
    }

    setPageType(pageType: PageType | null): void {
        this.pageType = pageType;
        document.documentElement.dataset.aqtPage = pageType ?? 'other';
        this.render();
    }

    private render(): void {
        const active = this.enabled.filter(
            ({ pageTypes }) => pageTypes.length === 0 || (this.pageType !== null && pageTypes.includes(this.pageType)),
        );

        // Rules for other pages are left out, not just scoped: the browser re-checks a :has() rule on DOM
        // changes even where its scope can never match.
        const css = buildStylesheet(active);
        if (this.style.textContent !== css) this.style.textContent = css;
        this.ensureStyleMounted();

        this.xpaths = active.flatMap(({ xpath }) => xpath ?? []);
        this.syncXpathRules();
    }

    private ensureStyleMounted(): void {
        if (!this.style.isConnected) {
            document.documentElement.append(this.style);
        }
    }

    private syncXpathRules(): void {
        if (this.xpaths.length === 0) {
            this.observer?.disconnect();
            this.observer = null;
            restoreXpathMatches();
            return;
        }

        if (!this.observer) {
            this.observer = new MutationObserver(() => this.scheduleXpathPass());
            this.observer.observe(document.documentElement, { childList: true, subtree: true });
        }
        this.runXpathPass();
    }

    // Throttled rather than debounced: YouTube mutates the DOM continuously during playback, which would
    // starve a debounce and leave the elements visible. A plain timer, because ctx.setTimeout registers a
    // listener per call that is only released when the page goes away.
    private scheduleXpathPass(): void {
        if (this.passTimer !== undefined) return;
        this.passTimer = window.setTimeout(() => {
            this.passTimer = undefined;
            this.runXpathPass();
        }, XPATH_PASS_DELAY_MS);
    }

    private runXpathPass(): void {
        const matches = new Set(this.xpaths.flatMap(selectByXPath));

        // YouTube reuses menu items and feed cards for other content, so a hidden node can stop matching.
        restoreXpathMatches((node) => !matches.has(node));
        for (const node of matches) {
            if (node.hasAttribute(XPATH_HIDDEN_ATTR)) continue;
            node.setAttribute(XPATH_HIDDEN_ATTR, '');
            node.style.setProperty('display', 'none', 'important');
        }
    }

    private destroy(): void {
        clearTimeout(this.passTimer);
        this.observer?.disconnect();
        this.observer = null;
        restoreXpathMatches();
        this.style.remove();
        delete document.documentElement.dataset.aqtPage;
    }
}

// Hidden nodes are marked in the DOM instead of tracked in a collection, so nodes YouTube discards
// (its lists recycle elements while scrolling) are not kept alive.
function restoreXpathMatches(shouldRestore: (node: HTMLElement) => boolean = () => true): void {
    for (const node of document.querySelectorAll<HTMLElement>(`[${XPATH_HIDDEN_ATTR}]`)) {
        if (!shouldRestore(node)) continue;
        node.removeAttribute(XPATH_HIDDEN_ATTR);
        node.style.removeProperty('display');
    }
}
