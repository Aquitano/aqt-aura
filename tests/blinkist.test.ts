import { beforeEach, describe, expect, it } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { isGenericTitle, parseDocumentTitle } from '@/entrypoints/blinkist.content/scraper';
import {
    deleteBlinkistBook,
    findMissingChapters,
    getAllBlinkistBookContents,
    getBlinkistBookContent,
    getBlinkistBooksIndex,
    saveBlinkistBookContent,
    upsertChapter,
    type BlinkistBookContent,
    type BlinkistChapter,
} from '@/utils/blinkist';

function chapter(index: number, paragraphs: string[] = [`Blink ${index + 1} text`]): BlinkistChapter {
    return { index, title: `Blink ${index + 1}`, paragraphs };
}

function book(slug: string, scrapedAt: number, chapters: BlinkistChapter[] = []): BlinkistBookContent {
    return { slug, title: slug, author: 'Author', coverUrl: '', description: '', chapters, scrapedAt };
}

describe('parseDocumentTitle', () => {
    it('splits title and author and drops the site suffix', () => {
        expect(parseDocumentTitle('Atomic Habits by James Clear | Blinkist')).toEqual({
            title: 'Atomic Habits',
            author: 'James Clear',
        });
    });

    it('keeps hyphens and "by" that belong to the title', () => {
        expect(parseDocumentTitle('The 4-Hour Workweek by Timothy Ferriss | Blinkist')).toEqual({
            title: 'The 4-Hour Workweek',
            author: 'Timothy Ferriss',
        });
        expect(parseDocumentTitle('Bird by Bird by Anne Lamott | Blinkist')).toEqual({
            title: 'Bird by Bird',
            author: 'Anne Lamott',
        });
    });

    it('strips summary prefixes', () => {
        expect(parseDocumentTitle('Book Summary: Deep Work by Cal Newport - Blinkist')).toEqual({
            title: 'Deep Work',
            author: 'Cal Newport',
        });
    });

    it('leaves the author empty when the title names none', () => {
        expect(parseDocumentTitle('Sapiens | Blinkist')).toEqual({ title: 'Sapiens', author: '' });
    });

    it('falls back to a placeholder for an empty title', () => {
        expect(parseDocumentTitle('')).toEqual({ title: 'Unknown Book', author: '' });
    });

    it('returns generic page titles as-is so callers can keep waiting', () => {
        const { title } = parseDocumentTitle('Blinkist: Big ideas in small packages');
        expect(isGenericTitle(title)).toBe(true);
    });
});

describe('isGenericTitle', () => {
    it('flags Blinkist placeholder titles', () => {
        expect(isGenericTitle('Blinkist')).toBe(true);
        expect(isGenericTitle('Blinkist Reader')).toBe(true);
        expect(isGenericTitle('Unknown Book')).toBe(true);
        expect(isGenericTitle('')).toBe(true);
    });

    it('accepts real book titles', () => {
        expect(isGenericTitle('Atomic Habits')).toBe(false);
    });
});

describe('upsertChapter', () => {
    it('replaces the chapter with the same index', () => {
        const updated = chapter(1, ['New text']);
        expect(upsertChapter([chapter(0), chapter(1)], updated)).toEqual([chapter(0), updated]);
    });

    it('inserts a new chapter in index order', () => {
        expect(upsertChapter([chapter(0), chapter(2)], chapter(1))).toEqual([chapter(0), chapter(1), chapter(2)]);
    });

    it('does not mutate the input', () => {
        const chapters = [chapter(0)];
        upsertChapter(chapters, chapter(1));
        expect(chapters).toEqual([chapter(0)]);
    });
});

describe('findMissingChapters', () => {
    it('reports indices that are absent or have no paragraphs', () => {
        expect(findMissingChapters([chapter(0), chapter(1, []), chapter(3)], 5)).toEqual([1, 2, 4]);
    });

    it('ignores chapters outside the expected range', () => {
        expect(findMissingChapters([chapter(0), chapter(1), chapter(7)], 2)).toEqual([]);
    });
});

describe('Blinkist library storage', () => {
    beforeEach(() => {
        fakeBrowser.reset();
    });

    it('saves content under the existing raw keys and indexes it newest first', async () => {
        const older = book('deep-work', 1000, [chapter(0), chapter(1, [])]);
        const newer = book('atomic-habits', 2000);

        expect(await saveBlinkistBookContent(older.slug, older)).toBe(true);
        expect(await saveBlinkistBookContent(newer.slug, newer)).toBe(true);

        const raw = await fakeBrowser.storage.local.get(null);
        expect(raw['blinkist_book_content:deep-work']).toEqual(older);
        expect(await getBlinkistBookContent('deep-work')).toEqual(older);
        expect(await getBlinkistBooksIndex()).toEqual([
            {
                slug: 'atomic-habits',
                title: 'atomic-habits',
                author: 'Author',
                coverUrl: '',
                chaptersCount: 0,
                scrapedChaptersCount: 0,
                scrapedAt: 2000,
            },
            {
                slug: 'deep-work',
                title: 'deep-work',
                author: 'Author',
                coverUrl: '',
                chaptersCount: 2,
                scrapedChaptersCount: 1,
                scrapedAt: 1000,
            },
        ]);
        expect(await getAllBlinkistBookContents()).toEqual([newer, older]);
    });

    it('replaces the index entry when a book is saved again', async () => {
        await saveBlinkistBookContent('deep-work', book('deep-work', 1000));
        await saveBlinkistBookContent('deep-work', book('deep-work', 3000, [chapter(0)]));

        const index = await getBlinkistBooksIndex();
        expect(index).toHaveLength(1);
        expect(index[0]).toMatchObject({ scrapedAt: 3000, chaptersCount: 1, scrapedChaptersCount: 1 });
    });

    it('removes both the content and the index entry on delete', async () => {
        await saveBlinkistBookContent('deep-work', book('deep-work', 1000));
        await saveBlinkistBookContent('atomic-habits', book('atomic-habits', 2000));

        await deleteBlinkistBook('deep-work');

        expect(await getBlinkistBookContent('deep-work')).toBeNull();
        expect((await getBlinkistBooksIndex()).map((meta) => meta.slug)).toEqual(['atomic-habits']);
    });

    it('reads libraries written by earlier versions', async () => {
        const legacy = book('sapiens', 500, [chapter(0)]);
        await fakeBrowser.storage.local.set({
            blinkist_books_index: [
                {
                    slug: 'sapiens',
                    title: 'sapiens',
                    author: 'Author',
                    coverUrl: '',
                    chaptersCount: 1,
                    scrapedChaptersCount: 1,
                    scrapedAt: 500,
                },
            ],
            'blinkist_book_content:sapiens': legacy,
        });

        expect(await getAllBlinkistBookContents()).toEqual([legacy]);
    });
});
