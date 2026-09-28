import type { ContentScriptContext } from 'wxt/utils/content-script-context';
import type { YoutubeToggles } from './storage';
import { YOUTUBE_ELEMENTS, type PageType, type YoutubeElement } from './youtube';

const STYLE_ID = 'aqt-youtube-tweaks';
const XPATH_PASS_DELAY_MS = 250;

interface XpathRule {
    readonly xpath: string;
    readonly pageTypes: readonly PageType[];
}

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
 * Applies the enabled YouTube tweaks. CSS rules cover almost everything and cost nothing after
 * injection; the few XPath-only rules are re-evaluated on DOM changes while they are enabled.
 */
export class ElementHider {
    private readonly style = document.createElement('style');
    private xpathRules: XpathRule[] = [];
    private readonly hiddenByXpath = new Set<HTMLElement>();
    private observer: MutationObserver | null = null;
    private pageType: PageType | null = null;
    private passScheduled = false;

    constructor(private readonly ctx: ContentScriptContext) {
        this.style.id = STYLE_ID;
        ctx.onInvalidated(() => this.destroy());
    }

    apply(toggles: YoutubeToggles): void {
        const enabled = YOUTUBE_ELEMENTS.filter((element) => toggles[element.id]);

        this.style.textContent = buildStylesheet(enabled);
        this.ensureStyleMounted();

        this.restoreXpathMatches();
        this.xpathRules = enabled.flatMap(({ xpath, pageTypes }) => (xpath ? [{ xpath, pageTypes }] : []));
        this.syncObserver();
        this.runXpathPass();
    }

    setPageType(pageType: PageType | null): void {
        this.pageType = pageType;
        document.documentElement.dataset.aqtPage = pageType ?? 'other';
        this.ensureStyleMounted();
        this.runXpathPass();
    }

    private ensureStyleMounted(): void {
        if (!this.style.isConnected) {
            document.documentElement.append(this.style);
        }
    }

    private syncObserver(): void {
        if (this.xpathRules.length === 0) {
            this.observer?.disconnect();
            this.observer = null;
            return;
        }

        if (!this.observer) {
            this.observer = new MutationObserver(() => this.scheduleXpathPass());
            this.observer.observe(document.documentElement, { childList: true, subtree: true });
        }
    }

    // Throttled rather than debounced: YouTube mutates the DOM continuously during playback, which would
    // starve a debounce and leave the elements visible.
    private scheduleXpathPass(): void {
        if (this.passScheduled) return;
        this.passScheduled = true;
        this.ctx.setTimeout(() => {
            this.passScheduled = false;
            this.runXpathPass();
        }, XPATH_PASS_DELAY_MS);
    }

    private runXpathPass(): void {
        for (const { xpath, pageTypes } of this.xpathRules) {
            if (pageTypes.length > 0 && (!this.pageType || !pageTypes.includes(this.pageType))) continue;

            for (const node of selectByXPath(xpath)) {
                if (this.hiddenByXpath.has(node)) continue;
                node.style.setProperty('display', 'none', 'important');
                this.hiddenByXpath.add(node);
            }
        }
    }

    private restoreXpathMatches(): void {
        for (const node of this.hiddenByXpath) {
            node.style.removeProperty('display');
        }
        this.hiddenByXpath.clear();
    }

    private destroy(): void {
        this.observer?.disconnect();
        this.observer = null;
        this.restoreXpathMatches();
        this.style.remove();
        delete document.documentElement.dataset.aqtPage;
    }
}
