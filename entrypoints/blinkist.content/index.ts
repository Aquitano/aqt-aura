import type { ContentScriptContext } from 'wxt/utils/content-script-context';
import {
    findMissingChapters,
    getBlinkistBookContent,
    saveBlinkistBookContent,
    upsertChapter,
    type BlinkistBookContent,
} from '@/utils/blinkist';
import { blinkistAutosaveItem } from '@/utils/storage';
import {
    extractChaptersFromPage,
    getBookCoverUrl,
    getBookDescription,
    getBookSlug,
    getChapterProgress,
    isGenericTitle,
    isSinglePageLayout,
    navigateNext,
    parseDocumentTitle,
    type BookInfo,
    type ChapterProgress,
} from './scraper';
import './style.css';

const LIBRARY_CHECK_DELAY_MS = 1500;
const AUTOSAVE_DELAY_MS = 10_000;

export default defineContentScript({
    matches: [
        '*://*.blinkist.com/*/nc/reader/*',
        '*://*.blinkist.com/nc/reader/*',
        '*://*.blinkist.com/*/reader/books/*',
        '*://*.blinkist.com/reader/books/*',
        '*://*.blinkist.com/*/reader/*',
        '*://*.blinkist.com/reader/*',
        '*://*.blinkist.com/*/books/*',
        '*://*.blinkist.com/books/*',
    ],
    runAt: 'document_idle',

    async main(ctx) {
        const slug = await waitForValidSlug(ctx);
        if (!slug) return;

        if (window.location.pathname.includes('/reader/')) {
            setupReaderScraper(ctx, slug);
        } else {
            setupBookPageScraper(ctx, slug);
        }
    },
});

// ctx timers are cleared on invalidation, so a pending sleep never resolves and whatever awaits it stops there.
function sleep(ctx: ContentScriptContext, ms: number): Promise<void> {
    return new Promise((resolve) => ctx.setTimeout(resolve, ms));
}

async function waitForValidSlug(ctx: ContentScriptContext, timeoutMs = 10_000): Promise<string | null> {
    const deadline = Date.now() + timeoutMs;
    let slug = readValidSlug();
    while (!slug && Date.now() < deadline) {
        await sleep(ctx, 200);
        slug = readValidSlug();
    }
    return slug;
}

// While the reader boots, the URL can briefly carry a generic "blinkist" slug instead of the book's.
function readValidSlug(): string | null {
    const slug = getBookSlug();
    return slug && !slug.toLowerCase().includes('blinkist') ? slug : null;
}

async function waitForBookInfo(ctx: ContentScriptContext, timeoutMs: number): Promise<BookInfo> {
    const deadline = Date.now() + timeoutMs;
    let info = parseDocumentTitle(document.title);
    while (isGenericTitle(info.title) && Date.now() < deadline) {
        await sleep(ctx, 500);
        info = parseDocumentTitle(document.title);
    }
    return info;
}

async function loadOrCreateBook(slug: string, { title, author }: BookInfo): Promise<BlinkistBookContent> {
    const coverUrl = getBookCoverUrl();
    const description = getBookDescription();
    const existing = await getBlinkistBookContent(slug);
    if (!existing) {
        return { slug, title, author, coverUrl, description, chapters: [], scrapedAt: Date.now() };
    }
    return {
        ...existing,
        title: existing.title || title,
        author: existing.author || author,
        coverUrl: existing.coverUrl || coverUrl,
        description: existing.description || description,
    };
}

function describeCompletion(missing: number[], total: number): string {
    if (missing.length === 0) return 'Success! Full summary stored.';
    const blinkNumbers = missing.map((index) => index + 1);
    return (
        `Stored ${total - missing.length} of ${total} blinks. Missing: ${blinkNumbers.join(', ')}. ` +
        `Go back to blink ${blinkNumbers[0]} and run again.`
    );
}

function createPanel(ctx: ContentScriptContext) {
    const root = document.createElement('div');
    root.id = 'aqt-aura-blinkist-panel';
    root.className = 'aqt-panel expanded';
    root.innerHTML = `
        <div class="aqt-panel-header">
            <span class="aqt-panel-title">AQT Aura Scraper</span>
            <button class="aqt-toggle-btn" type="button">▼</button>
        </div>
        <div class="aqt-panel-body">
            <div class="aqt-status-text">Ready to extract summary.</div>
            <div class="aqt-progress-container" style="display: none;">
                <div class="aqt-progress-bar">
                    <div class="aqt-progress-fill" style="width: 0%;"></div>
                </div>
                <div class="aqt-progress-label">0%</div>
            </div>
            <div class="aqt-button-group">
                <button class="aqt-action-btn aqt-scrape-btn" type="button">Auto-Scrape Book</button>
                <button class="aqt-action-btn aqt-single-btn" type="button">Save Current Page</button>
            </div>
            <label class="aqt-checkbox-label">
                <input type="checkbox" class="aqt-autosave-checkbox">
                Auto-save on load (10s delay)
            </label>
        </div>
    `;
    document.body.appendChild(root);
    ctx.onInvalidated(() => root.remove());

    const toggleBtn = root.querySelector('.aqt-toggle-btn') as HTMLButtonElement;
    const statusText = root.querySelector('.aqt-status-text') as HTMLDivElement;
    const progressContainer = root.querySelector('.aqt-progress-container') as HTMLDivElement;
    const progressFill = root.querySelector('.aqt-progress-fill') as HTMLDivElement;
    const progressLabel = root.querySelector('.aqt-progress-label') as HTMLDivElement;

    ctx.addEventListener(toggleBtn, 'click', () => {
        const collapsed = root.classList.toggle('collapsed');
        root.classList.toggle('expanded', !collapsed);
        toggleBtn.textContent = collapsed ? '▲' : '▼';
    });

    return {
        scrapeBtn: root.querySelector('.aqt-scrape-btn') as HTMLButtonElement,
        singleBtn: root.querySelector('.aqt-single-btn') as HTMLButtonElement,
        autosaveCheckbox: root.querySelector('.aqt-autosave-checkbox') as HTMLInputElement,
        setStatus: (msg: string) => {
            statusText.textContent = msg;
        },
        updateProgress: (current: number, total: number) => {
            progressContainer.style.display = 'block';
            const percent = Math.round((current / total) * 100);
            progressFill.style.width = `${percent}%`;
            progressLabel.textContent = `${current} of ${total} (${percent}%)`;
        },
    };
}

function setupReaderScraper(ctx: ContentScriptContext, slug: string) {
    const { scrapeBtn, singleBtn, autosaveCheckbox, setStatus, updateProgress } = createPanel(ctx);
    // Each auto-scrape gets its own id so a loop from a stopped run cannot resume when a new one starts.
    let activeRun = 0;
    let runCount = 0;

    ctx.onInvalidated(() => {
        activeRun = 0;
    });

    const savePage = async (): Promise<boolean> => {
        try {
            const progress = getChapterProgress();
            const isSinglePage = isSinglePageLayout(progress);
            const chapters = extractChaptersFromPage();
            const [firstChapter] = chapters;

            if (!firstChapter) {
                setStatus('No content found on current page.');
                return false;
            }

            const book = await loadOrCreateBook(slug, await waitForBookInfo(ctx, 10_000));
            if (isSinglePage) {
                book.chapters = chapters;
            } else if (progress && chapters.length === 1) {
                book.chapters = upsertChapter(book.chapters, { ...firstChapter, index: progress.current - 1 });
            } else {
                for (const chapter of chapters) {
                    book.chapters = upsertChapter(book.chapters, chapter);
                }
            }
            book.scrapedAt = Date.now();

            const saved = await saveBlinkistBookContent(slug, book);
            if (!saved) {
                setStatus('Save failed (storage quota?). Nothing was stored.');
                return false;
            }

            if (isSinglePage) {
                setStatus(`Saved ${chapters.length} chapters.`);
                updateProgress(book.chapters.length, book.chapters.length);
            } else {
                setStatus(`Saved: "${firstChapter.title}"`);
                updateProgress(book.chapters.length, progress?.total ?? book.chapters.length);
            }
            return true;
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            setStatus(`Error saving: ${msg}`);
            return false;
        }
    };

    const waitForNextBlink = async (run: number, previous: ChapterProgress, previousTitle: string) => {
        for (let i = 0; i < 25; i++) {
            await sleep(ctx, 150);
            if (activeRun !== run) return false;

            const progress = getChapterProgress();
            if (!progress) continue;
            if (progress.current !== previous.current) return true;

            const [chapter] = extractChaptersFromPage();
            if (chapter && chapter.title !== previousTitle) return true;
        }
        return false;
    };

    const scrapeAllBlinks = async (run: number) => {
        const book = await loadOrCreateBook(slug, await waitForBookInfo(ctx, 10_000));
        let consecutiveErrors = 0;
        let consecutiveStalls = 0;

        while (activeRun === run) {
            const progress = getChapterProgress();
            const [pageChapter] = extractChaptersFromPage();

            if (!progress || !pageChapter) {
                consecutiveErrors++;
                if (consecutiveErrors > 10) {
                    throw new Error('Reader content not loading. Are you logged in?');
                }
                setStatus(`Waiting for content... (${consecutiveErrors}/10)`);
                await sleep(ctx, 400);
                continue;
            }
            consecutiveErrors = 0;

            const chapter = { ...pageChapter, index: progress.current - 1 };
            book.chapters = upsertChapter(book.chapters, chapter);
            book.scrapedAt = Date.now();

            const saved = await saveBlinkistBookContent(slug, book);
            if (!saved) {
                setStatus('Save failed (storage quota?). Stopping.');
                return;
            }

            const missing = findMissingChapters(book.chapters, progress.total);
            updateProgress(progress.total - missing.length, progress.total);

            if (missing.length === 0 || progress.current === progress.total) {
                setStatus(describeCompletion(missing, progress.total));
                return;
            }
            setStatus(`Scraped blink ${progress.current} of ${progress.total}`);

            navigateNext();
            if (await waitForNextBlink(run, progress, chapter.title)) {
                consecutiveStalls = 0;
            } else if (activeRun === run) {
                // The reader ignored navigateNext. Content is still present, so consecutiveErrors never
                // trips and the same blink would be re-saved forever without this limit.
                consecutiveStalls++;
                if (consecutiveStalls >= 3) {
                    setStatus(`Stopped: reader did not advance past blink ${progress.current}.`);
                    return;
                }
                navigateNext();
            }
        }
    };

    const resetScrapeButton = () => {
        scrapeBtn.textContent = 'Auto-Scrape Book';
        scrapeBtn.style.backgroundColor = '';
        singleBtn.disabled = false;
    };

    const runAutoScrape = async () => {
        if (activeRun) {
            activeRun = 0;
            resetScrapeButton();
            setStatus('Scraping stopped.');
            return;
        }

        const run = ++runCount;
        activeRun = run;
        scrapeBtn.textContent = 'Stop Scraping';
        scrapeBtn.style.backgroundColor = '#d93838';
        singleBtn.disabled = true;

        try {
            if (isSinglePageLayout(getChapterProgress())) {
                setStatus('Extracting continuous/single-page layout...');
                await sleep(ctx, 500);
                if (await savePage()) {
                    setStatus('Success! Full summary stored.');
                }
            } else {
                await scrapeAllBlinks(run);
            }
        } catch (err) {
            console.error('[AQT Scraper] Error:', err);
            const msg = err instanceof Error ? err.message : String(err);
            setStatus(`Failed: ${msg}`);
        } finally {
            if (activeRun === run) {
                activeRun = 0;
                resetScrapeButton();
            }
        }
    };

    ctx.addEventListener(singleBtn, 'click', () => {
        void savePage();
    });
    ctx.addEventListener(scrapeBtn, 'click', () => {
        void runAutoScrape();
    });

    ctx.setTimeout(async () => {
        try {
            const autosaveEnabled = await blinkistAutosaveItem.getValue();
            autosaveCheckbox.checked = autosaveEnabled;
            ctx.addEventListener(autosaveCheckbox, 'change', () => {
                void blinkistAutosaveItem.setValue(autosaveCheckbox.checked);
            });

            const savedBlinks = (await getBlinkistBookContent(slug))?.chapters.length ?? 0;
            if (savedBlinks > 0) {
                setStatus(`Saved summary loaded (${savedBlinks} blinks).`);
                return;
            }
            if (!autosaveEnabled) {
                setStatus('Ready to save summary.');
                return;
            }

            setStatus('Auto-save active. Waiting 10s for reader metadata to settle...');
            ctx.setTimeout(() => {
                setStatus('Auto-saving summary...');
                void savePage();
            }, AUTOSAVE_DELAY_MS - LIBRARY_CHECK_DELAY_MS);
        } catch (e) {
            console.error('[AQT Scraper] Error checking library status:', e);
            setStatus('Ready to save summary.');
        }
    }, LIBRARY_CHECK_DELAY_MS);
}

function setupBookPageScraper(ctx: ContentScriptContext, slug: string) {
    ctx.setTimeout(async () => {
        try {
            if (!(await blinkistAutosaveItem.getValue())) return;

            const info = await waitForBookInfo(ctx, 5000);
            if (isGenericTitle(info.title)) return;

            const saved = await saveBlinkistBookContent(slug, await loadOrCreateBook(slug, info));
            if (saved) {
                console.log(`[AQT Scraper] Pre-saved book metadata for ${info.title}`);
            }
        } catch (e) {
            console.error('[AQT Scraper] Failed to save metadata:', e);
        }
    }, 2000);
}
