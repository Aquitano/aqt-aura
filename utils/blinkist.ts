export interface BlinkistChapter {
    index: number; // 0-based
    title: string;
    paragraphs: string[];
}

export interface BlinkistBookMeta {
    slug: string;
    title: string;
    author: string;
    coverUrl: string;
    chaptersCount: number;
    scrapedChaptersCount: number;
    scrapedAt: number;
}

export interface BlinkistBookContent {
    slug: string;
    title: string;
    author: string;
    coverUrl: string;
    description: string;
    chapters: BlinkistChapter[];
    scrapedAt: number;
}

export const blinkistAutosaveItem = storage.defineItem<boolean>('local:blinkist_autosave_enabled', {
    fallback: false,
});

const INDEX_KEY = 'local:blinkist_books_index';

function bookKey(slug: string): `local:${string}` {
    return `local:blinkist_book_content:${slug}`;
}

export async function getBlinkistBooksIndex(): Promise<BlinkistBookMeta[]> {
    try {
        const index = await storage.getItem<unknown>(INDEX_KEY);
        return Array.isArray(index) ? (index as BlinkistBookMeta[]) : [];
    } catch (e) {
        console.error('[AQT Aura] Failed to get Blinkist index:', e);
        return [];
    }
}

export async function getAllBlinkistBookContents(): Promise<BlinkistBookContent[]> {
    const index = await getBlinkistBooksIndex();
    if (index.length === 0) return [];

    try {
        const items = await storage.getItems(index.map((book) => bookKey(book.slug)));
        return items
            .map((item) => item.value as BlinkistBookContent | null)
            .filter((content): content is BlinkistBookContent => content !== null);
    } catch (e) {
        console.error('[AQT Aura] Failed to load all Blinkist books:', e);
        return [];
    }
}

export async function getBlinkistBookContent(slug: string): Promise<BlinkistBookContent | null> {
    try {
        return await storage.getItem<BlinkistBookContent>(bookKey(slug));
    } catch (e) {
        console.error(`[AQT Aura] Failed to get Blinkist book content for ${slug}:`, e);
        return null;
    }
}

export async function saveBlinkistBookContent(slug: string, content: BlinkistBookContent): Promise<boolean> {
    try {
        const meta: BlinkistBookMeta = {
            slug: content.slug,
            title: content.title,
            author: content.author,
            coverUrl: content.coverUrl,
            chaptersCount: content.chapters.length,
            scrapedChaptersCount: content.chapters.filter((c) => c.paragraphs.length > 0).length,
            scrapedAt: content.scrapedAt,
        };
        const index = [meta, ...(await getBlinkistBooksIndex()).filter((book) => book.slug !== slug)];
        index.sort((a, b) => b.scrapedAt - a.scrapedAt);

        // One write for both keys, so a quota failure cannot leave the index out of sync with the content.
        await storage.setItems([
            { key: bookKey(slug), value: content },
            { key: INDEX_KEY, value: index },
        ]);
        return true;
    } catch (e) {
        // A quota failure here must not be swallowed: the caller reports success to the
        // user based on this return value.
        console.error(`[AQT Aura] Failed to save Blinkist book content for ${slug}:`, e);
        return false;
    }
}

export async function deleteBlinkistBook(slug: string): Promise<void> {
    try {
        await storage.removeItem(bookKey(slug));
        const index = await getBlinkistBooksIndex();
        await storage.setItem(
            INDEX_KEY,
            index.filter((book) => book.slug !== slug),
        );
    } catch (e) {
        console.error(`[AQT Aura] Failed to delete Blinkist book for ${slug}:`, e);
    }
}

/** Replaces the chapter with the same index, or inserts it, keeping chapters sorted by index. */
export function upsertChapter(chapters: readonly BlinkistChapter[], chapter: BlinkistChapter): BlinkistChapter[] {
    return [...chapters.filter((c) => c.index !== chapter.index), chapter].sort((a, b) => a.index - b.index);
}

/** 0-based indices in `0..total-1` that were never stored or were stored without any paragraphs. */
export function findMissingChapters(chapters: readonly BlinkistChapter[], total: number): number[] {
    const filled = new Set(chapters.filter((c) => c.paragraphs.length > 0).map((c) => c.index));
    return Array.from({ length: total }, (_, index) => index).filter((index) => !filled.has(index));
}
