import { useEffect, useState, useMemo } from 'react';
import {
    getBlinkistBooksIndex,
    getBlinkistBookContent,
    getAllBlinkistBookContents,
    deleteBlinkistBook,
    type BlinkistBookMeta,
    type BlinkistBookContent,
} from '@/utils/blinkist';
import { BlinkistReader } from './BlinkistReader';
import { Icon } from './Icon';
import { ScreenHeader } from './ScreenHeader';

interface BlinkistScreenProps {
    readonly onBack: () => void;
}

function formatDate(timestamp: number): string {
    return new Date(timestamp).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

export function BlinkistScreen({ onBack }: BlinkistScreenProps) {
    const [books, setBooks] = useState<BlinkistBookMeta[]>([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [loading, setLoading] = useState(true);
    const [exporting, setExporting] = useState(false);
    const [bookContent, setBookContent] = useState<BlinkistBookContent | null>(null);

    useEffect(() => {
        void getBlinkistBooksIndex().then((index) => {
            setBooks(index);
            setLoading(false);
        });
    }, []);

    const openBook = async (slug: string) => {
        const content = await getBlinkistBookContent(slug);
        if (!content) return;
        // Libraries saved by older versions may hold chapters out of order.
        setBookContent({ ...content, chapters: [...content.chapters].sort((a, b) => a.index - b.index) });
    };

    const handleDelete = async (slug: string) => {
        if (confirm('Are you sure you want to delete this book summary?')) {
            await deleteBlinkistBook(slug);
            setBooks(await getBlinkistBooksIndex());
        }
    };

    const handleExport = async () => {
        if (exporting) return;
        setExporting(true);
        try {
            const allBooks = await getAllBlinkistBookContents();
            const payload = {
                exportedAt: Date.now(),
                version: 1,
                bookCount: allBooks.length,
                books: allBooks,
            };

            const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const date = new Date().toISOString().slice(0, 10);

            const link = document.createElement('a');
            link.href = url;
            link.download = `blinkist-library-${date}.json`;
            document.body.appendChild(link);
            link.click();
            link.remove();

            // Revoke after the click so the browser has time to start the download.
            setTimeout(() => URL.revokeObjectURL(url), 1000);
        } finally {
            setExporting(false);
        }
    };

    const filteredBooks = useMemo(() => {
        const query = searchQuery.trim().toLowerCase();
        if (!query) return books;
        return books.filter((b) => b.title.toLowerCase().includes(query) || b.author.toLowerCase().includes(query));
    }, [books, searchQuery]);

    if (bookContent) {
        return <BlinkistReader book={bookContent} onBack={() => setBookContent(null)} />;
    }

    return (
        <main className="screen">
            <ScreenHeader
                title="Blinkist library"
                onBack={onBack}
                onEscape={searchQuery ? () => setSearchQuery('') : undefined}
            >
                <button
                    type="button"
                    className="button"
                    onClick={() => void handleExport()}
                    disabled={exporting || books.length === 0}
                    title="Export all summaries to a JSON file"
                >
                    {exporting ? 'Exporting…' : 'Export JSON'}
                </button>
            </ScreenHeader>

            {!loading && (
                <div className="screen-body padded">
                    {books.length > 0 && (
                        <input
                            type="search"
                            className="input"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search by title or author"
                            aria-label="Search the library"
                            autoFocus
                            autoComplete="off"
                            spellCheck={false}
                        />
                    )}

                    {filteredBooks.length > 0 ? (
                        <ul className="plain-list bleed">
                            {filteredBooks.map((book) => (
                                <li key={book.slug} className="book">
                                    <button
                                        type="button"
                                        className="book-open"
                                        onClick={() => void openBook(book.slug)}
                                    >
                                        <span className="book-cover">
                                            <span aria-hidden="true">{book.title.charAt(0).toUpperCase()}</span>
                                            {book.coverUrl && (
                                                <img
                                                    src={book.coverUrl}
                                                    alt=""
                                                    onError={(e) => {
                                                        e.currentTarget.style.display = 'none';
                                                    }}
                                                />
                                            )}
                                        </span>
                                        <span className="book-info">
                                            <span className="book-title" title={book.title}>
                                                {book.title}
                                            </span>
                                            {book.author && <span className="book-note">by {book.author}</span>}
                                            <span className="book-note">
                                                {book.scrapedChaptersCount}/{book.chaptersCount} blinks,{' '}
                                                {formatDate(book.scrapedAt)}
                                            </span>
                                        </span>
                                    </button>
                                    <button
                                        type="button"
                                        className="icon-button danger"
                                        onClick={() => void handleDelete(book.slug)}
                                        title="Delete summary"
                                        aria-label={`Delete summary for ${book.title}`}
                                    >
                                        <Icon name="trash" />
                                    </button>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p className="empty">
                            {searchQuery ? (
                                'No summaries match your search.'
                            ) : (
                                <>
                                    Your library is empty. Open a summary on{' '}
                                    <a href="https://www.blinkist.com" target="_blank" rel="noopener noreferrer">
                                        Blinkist
                                    </a>{' '}
                                    and use the scraper overlay to add it.
                                </>
                            )}
                        </p>
                    )}
                </div>
            )}
        </main>
    );
}
