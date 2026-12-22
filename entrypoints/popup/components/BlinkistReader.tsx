import type { BlinkistBookContent, BlinkistChapter } from '@/utils/blinkist';
import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icon';
import { ScreenHeader } from './ScreenHeader';

interface BlinkistReaderProps {
    readonly book: BlinkistBookContent;
    readonly onBack: () => void;
}

const MIN_FONT_SIZE = 12;
const MAX_FONT_SIZE = 24;

function Chapter({ chapter, number }: { readonly chapter: BlinkistChapter; readonly number: number }) {
    return (
        <article>
            <h2>
                {number}. {chapter.title}
            </h2>
            {chapter.paragraphs.map((paragraph, index) => (
                <p key={index}>{paragraph}</p>
            ))}
        </article>
    );
}

export function BlinkistReader({ book, onBack }: BlinkistReaderProps) {
    const [chapterIndex, setChapterIndex] = useState(0);
    const [continuous, setContinuous] = useState(false);
    const [serif, setSerif] = useState(false);
    const [fontSize, setFontSize] = useState(16);
    const page = useRef<HTMLDivElement>(null);
    const { chapters } = book;
    const openedChapter = continuous ? undefined : chapters[chapterIndex];

    // Lets the arrow keys and Space scroll the text right away.
    const focusPage = () => page.current?.focus();
    useEffect(focusPage, []);

    const openChapter = (index: number) => {
        setChapterIndex(index);
        page.current?.scrollTo(0, 0);
    };

    return (
        <main className="screen">
            <ScreenHeader title={book.title} onBack={onBack}>
                <button type="button" className="button" aria-pressed={serif} onClick={() => setSerif(!serif)}>
                    Serif
                </button>
                <button
                    type="button"
                    className="button"
                    aria-label="Smaller text"
                    onClick={() => setFontSize(fontSize - 2)}
                    disabled={fontSize <= MIN_FONT_SIZE}
                >
                    A-
                </button>
                <button
                    type="button"
                    className="button"
                    aria-label="Larger text"
                    onClick={() => setFontSize(fontSize + 2)}
                    disabled={fontSize >= MAX_FONT_SIZE}
                >
                    A+
                </button>
                <button
                    type="button"
                    className="button"
                    aria-pressed={continuous}
                    title="Show all blinks on one page"
                    onClick={() => {
                        setContinuous(!continuous);
                        focusPage();
                    }}
                >
                    All
                </button>
            </ScreenHeader>

            <div
                ref={page}
                tabIndex={0}
                role="region"
                aria-label="Summary"
                className={`screen-body padded reader ${serif ? 'serif' : ''}`}
                style={{ fontSize }}
            >
                {book.author && <p className="reader-author">by {book.author}</p>}
                {chapters.length === 0 && (
                    <p className="empty">
                        No blinks extracted yet. Open the book in the web reader to scrape chapters.
                    </p>
                )}
                {openedChapter ? (
                    <Chapter chapter={openedChapter} number={chapterIndex + 1} />
                ) : (
                    chapters.map((chapter, index) => (
                        <Chapter key={chapter.index} chapter={chapter} number={index + 1} />
                    ))
                )}
            </div>

            {openedChapter && (
                <footer className="reader-nav">
                    <button
                        type="button"
                        className="icon-button"
                        aria-label="Previous blink"
                        disabled={chapterIndex === 0}
                        onClick={() => {
                            openChapter(chapterIndex - 1);
                            focusPage();
                        }}
                    >
                        <Icon name="back" />
                    </button>
                    <select
                        className="input"
                        aria-label="Blink"
                        value={chapterIndex}
                        onChange={(e) => openChapter(Number(e.target.value))}
                    >
                        {chapters.map((chapter, index) => (
                            <option key={chapter.index} value={index}>
                                {index + 1} of {chapters.length}: {chapter.title}
                            </option>
                        ))}
                    </select>
                    <button
                        type="button"
                        className="icon-button"
                        aria-label="Next blink"
                        disabled={chapterIndex === chapters.length - 1}
                        onClick={() => {
                            openChapter(chapterIndex + 1);
                            focusPage();
                        }}
                    >
                        <Icon name="open" />
                    </button>
                </footer>
            )}
        </main>
    );
}
