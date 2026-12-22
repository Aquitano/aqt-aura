import { describe, expect, it } from 'vitest';
import { ENTRIES, searchEntries } from '@/entrypoints/popup/entries';

const labels = (query: string) => searchEntries(query).map((entry) => entry.label);

describe('searchEntries', () => {
    it('ranks every entry first for its own label, because Enter acts on the first row', () => {
        for (const entry of ENTRIES) {
            expect(searchEntries(entry.label)[0]?.id).toBe(entry.id);
        }
        expect(labels('speed')[0]).toBe('Playback speed');
        expect(labels('ads')[0]).toBe('Hide Ads');
        expect(labels('goodreads')[0]).toBe('Book search');
        expect(labels('recommended')[0]).toBe('Hide Recommendations (Related Videos Sidebar)');
    });

    it('tolerates typos', () => {
        expect(labels('thubmnail')).toContain('Blur Thumbnails');
        expect(labels('comemnts')[0]).toBe('Hide Comments');
        expect(labels('tiem limits')[0]).toBe('Time limits');
    });

    it('needs every word to match, across label, category and keywords', () => {
        const results = searchEntries('shorts home');
        expect(results.length).toBeGreaterThan(0);
        expect(results.every((entry) => entry.group === 'YouTube · Home')).toBe(true);
        expect(labels('hide comments')[0]).toBe('Hide Comments');
    });

    it('returns nothing for a query unlike any setting', () => {
        expect(searchEntries('xyzzy')).toEqual([]);
    });
});
