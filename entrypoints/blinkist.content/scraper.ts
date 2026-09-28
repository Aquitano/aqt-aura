import type { BlinkistChapter } from '@/utils/blinkist';

export interface BookInfo {
    title: string;
    author: string;
}

export interface ChapterProgress {
    current: number;
    total: number;
}

const CHAPTER_HEADING_SELECTOR = 'h4[class*="font-cera-pro"], h4';
const PARAGRAPH_SELECTOR = '[data-test-id="transcription-component"], p';

export function getBookSlug(): string | null {
    const path = window.location.pathname;
    const readerMatch = path.match(/\/nc\/reader\/([^/]+)/);
    if (readerMatch) {
        return readerMatch[1];
    }
    const bookMatch = path.match(/\/books\/([^/]+)/);
    if (bookMatch) {
        return bookMatch[1];
    }
    return null;
}

export function parseDocumentTitle(docTitle: string): BookInfo {
    const withoutPrefix = docTitle.replace(/^(?:Book Summary:|Summary of|Blink of|Blinkist Summary:)\s*/i, '');
    // Cuts the "| Blinkist" / "- Blinkist" site suffix.
    const cleaned = withoutPrefix.split(/[-|]/)[0].trim() || withoutPrefix;

    const byMatch = cleaned.match(/(.*?)\s+by\s+(.*)/i);
    if (!byMatch) {
        return { title: cleaned.trim() || 'Unknown Book', author: '' };
    }
    return { title: byMatch[1].trim() || 'Unknown Book', author: byMatch[2].trim() };
}

export function isGenericTitle(title: string): boolean {
    const lower = title.toLowerCase();
    return (
        lower === 'blinkist' ||
        lower === 'blinkist reader' ||
        lower.includes('blinkist:') ||
        lower.includes('big ideas in small') ||
        lower.includes('serving you book insights') ||
        lower.includes('book summaries') ||
        lower === 'unknown book' ||
        lower === ''
    );
}

export function getBookCoverUrl(): string {
    const ogImage = document.querySelector('meta[property="og:image"]')?.getAttribute('content');
    if (ogImage) {
        return ogImage;
    }
    const img =
        document.querySelector('img[src*="cover"]') ??
        document.querySelector('img[alt*="cover" i], img[class*="cover" i]');
    return img?.getAttribute('src') || '';
}

export function getBookDescription(): string {
    return (
        document.querySelector('meta[property="og:description"]')?.getAttribute('content') ||
        document.querySelector('meta[name="description"]')?.getAttribute('content') ||
        ''
    );
}

function isSidebarOrNav(el: HTMLElement): boolean {
    let curr: HTMLElement | null = el;
    while (curr && curr !== document.body) {
        const className = curr.className ? String(curr.className).toLowerCase() : '';
        const id = curr.id ? String(curr.id).toLowerCase() : '';
        const tagName = curr.tagName.toLowerCase();

        if (
            tagName === 'aside' ||
            tagName === 'nav' ||
            className.includes('sidebar') ||
            className.includes('drawer') ||
            className.includes('menu') ||
            className.includes('navigation') ||
            className.includes('settings') ||
            className.includes('modal') ||
            id.includes('sidebar') ||
            id.includes('drawer') ||
            id.includes('menu') ||
            id.includes('navigation') ||
            curr.getAttribute('role') === 'navigation' ||
            curr.getAttribute('role') === 'dialog'
        ) {
            return true;
        }
        curr = curr.parentElement;
    }
    return false;
}

function getSharedContainer(elements: HTMLElement[]): HTMLElement | null {
    if (elements.length === 0) return null;
    if (elements.length === 1) return elements[0].parentElement;

    const containsAll = (ancestor: HTMLElement) => elements.every((el) => ancestor.contains(el));

    let ancestor = elements[0].parentElement;
    while (ancestor && ancestor !== document.body) {
        if (containsAll(ancestor)) {
            return ancestor;
        }
        ancestor = ancestor.parentElement;
    }
    return ancestor || document.body;
}

export function getContentContainer(): HTMLElement {
    const transcriptionComponents = Array.from(
        document.querySelectorAll<HTMLElement>('[data-test-id="transcription-component"]'),
    );

    if (transcriptionComponents.length > 0) {
        const shared = getSharedContainer(transcriptionComponents);
        if (shared) return shared;
    }

    const selectors = [
        '.reader__container__content',
        '.reader__container',
        'article',
        'main',
        '[class*="reader__container"]',
        '[class*="reader-container"]',
    ];
    for (const sel of selectors) {
        const el = document.querySelector<HTMLElement>(sel);
        if (el) return el;
    }
    return document.body;
}

function getChapterDividerSelector(container: HTMLElement): string {
    if (container.querySelector(CHAPTER_HEADING_SELECTOR)) {
        return CHAPTER_HEADING_SELECTOR;
    }
    if (container.querySelector('h3')) {
        return 'h3';
    }
    if (container.querySelector('h1')) {
        return 'h1';
    }
    return 'h2';
}

/** Drops elements nested inside another element of the same list, so their text is not read twice. */
function outermost<T extends Element>(elements: T[]): T[] {
    return elements.filter(
        (el, index) => !elements.some((other, otherIdx) => otherIdx !== index && other.contains(el)),
    );
}

/** Short reader chrome such as "3 of 9" counters and audio controls. */
function isReaderChrome(text: string): boolean {
    return text.length < 15 && (/^\d+\s*(of||\/)\s*\d+$/i.test(text) || /audio/i.test(text));
}

export function extractChaptersFromPage(): BlinkistChapter[] {
    const container = getContentContainer();
    const chapters = extractChaptersByStartTime(container);
    return chapters.length > 0 ? chapters : extractChaptersByHeadings(container);
}

function extractChaptersByStartTime(container: HTMLElement): BlinkistChapter[] {
    const startTimeElements = Array.from(
        container.querySelectorAll<HTMLElement>('[data-test-id="chapter-start-time"]'),
    );
    const chapters: BlinkistChapter[] = [];

    for (const startTimeEl of startTimeElements) {
        let wrapper: HTMLElement | null = startTimeEl.parentElement;
        while (wrapper && wrapper !== container && wrapper !== document.body) {
            if (wrapper.querySelector(PARAGRAPH_SELECTOR)) {
                break;
            }
            wrapper = wrapper.parentElement;
        }
        if (!wrapper) wrapper = startTimeEl.parentElement || container;

        if (isSidebarOrNav(wrapper)) {
            continue;
        }

        // Blinks usually carry an h4 counter ("Chapter 1 of 5") and/or an h2 takeaway title.
        const h4Text = joinHeadingText(wrapper, 'h4');
        const h2Text = joinHeadingText(wrapper, 'h2');

        let titleText: string;
        if (h4Text && h2Text) {
            titleText = h4Text.toLowerCase() === h2Text.toLowerCase() ? h4Text : `${h4Text}: ${h2Text}`;
        } else {
            titleText = h4Text || h2Text || `Chapter ${chapters.length + 1}`;
        }

        const paragraphs: string[] = [];
        for (const el of outermost(Array.from(wrapper.querySelectorAll<HTMLElement>(PARAGRAPH_SELECTOR)))) {
            if (isSidebarOrNav(el)) continue;

            const text = el.textContent?.trim();
            if (!text || isReaderChrome(text)) continue;
            if (text === h4Text || text === h2Text || text === titleText) continue;
            if (!paragraphs.includes(text)) {
                paragraphs.push(text);
            }
        }

        chapters.push({ index: chapters.length, title: titleText, paragraphs });
    }

    return chapters;
}

function joinHeadingText(wrapper: HTMLElement, tagName: 'h2' | 'h4'): string {
    return Array.from(wrapper.querySelectorAll(tagName))
        .filter((el) => !isSidebarOrNav(el))
        .map((el) => el.textContent?.trim())
        .filter(Boolean)
        .join(' ');
}

function extractChaptersByHeadings(container: HTMLElement): BlinkistChapter[] {
    const dividerSelector = getChapterDividerSelector(container);
    const elements = outermost(
        Array.from(container.querySelectorAll<HTMLElement>(`${dividerSelector}, h2, ${PARAGRAPH_SELECTOR}`)),
    ).filter((el) => !isSidebarOrNav(el));

    const chapters: BlinkistChapter[] = [];
    let currentChapter: BlinkistChapter | null = null;

    for (const el of elements) {
        if (el.matches(dividerSelector)) {
            currentChapter = {
                index: chapters.length,
                title: el.textContent?.trim() || `Chapter ${chapters.length + 1}`,
                paragraphs: [],
            };
            chapters.push(currentChapter);
            continue;
        }

        const text = el.textContent?.trim();
        if (!text || isReaderChrome(text)) continue;

        if (!currentChapter) {
            currentChapter = { index: chapters.length, title: 'Introduction', paragraphs: [] };
            chapters.push(currentChapter);
        }
        if (!currentChapter.paragraphs.includes(text)) {
            currentChapter.paragraphs.push(text);
        }
    }

    return chapters;
}

export function getChapterProgress(): ChapterProgress | null {
    const progressSelectors = [
        '[class*="progress"]',
        '[class*="Progress"]',
        '[class*="counter"]',
        '[class*="Counter"]',
        '[class*="pagination"]',
        '[class*="Pagination"]',
        '[data-test-id*="progress"]',
        '[data-test-id*="counter"]',
        '[data-test-id*="pagination"]',
    ];
    for (const sel of progressSelectors) {
        const progress = toProgress(document.querySelector(sel)?.textContent?.match(/(\d+)\s*(?:of|\/)\s*(\d+)/i));
        if (progress) return progress;
    }

    const textNodes = document.createNodeIterator(document.body, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = textNodes.nextNode())) {
        const progress = toProgress(node.textContent?.trim().match(/^(\d+)\s*(?:of|\/)\s*(\d+)$/i));
        if (progress) return progress;
    }

    return null;
}

function toProgress(match: RegExpMatchArray | null | undefined): ChapterProgress | null {
    if (!match) return null;
    const current = parseInt(match[1], 10);
    const total = parseInt(match[2], 10);
    // Blink counts stay small; larger totals come from other "n of m" text on the page.
    return current > 0 && total > 0 && current <= total && total < 40 ? { current, total } : null;
}

export function isSinglePageLayout(progress: ChapterProgress | null): boolean {
    if (!progress || progress.total <= 1) return true;
    // Several chapter headings at once means the reader renders every blink on one page.
    return getContentContainer().querySelectorAll(CHAPTER_HEADING_SELECTOR).length > 1;
}

export function navigateNext(): void {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', keyCode: 39, bubbles: true }));

    const nextButtons = Array.from(document.querySelectorAll<HTMLElement>('button, a, div[role="button"]'));
    const nextBtn = nextButtons.find((el) => {
        const text = el.textContent?.toLowerCase() || '';
        const label = el.getAttribute('aria-label')?.toLowerCase() || '';
        return text.includes('next') || label.includes('next') || text === '→' || text === '>';
    });

    nextBtn?.click();
}
