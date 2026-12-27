import { describe, expect, it } from 'vitest';
import { ENTRIES, searchEntries } from '@/entrypoints/popup/entries';

const labels = (query: string) => searchEntries(query).map((entry) => entry.label);

describe('searchEntries', () => {
    it('ranks every entry first for its own label, because Enter acts on the first row', () => {
        for (const entry of ENTRIES) {
            expect(searchEntries(entry.label)[0]?.id).toBe(entry.id);
        }
        expect(labels('speed')[0]).toBe('Playback speed');
        expect(labels('ads')).toEqual(['Hide Ads']);
        expect(labels('goodreads')[0]).toBe('Book search');
        expect(labels('recommended')[0]).toBe('Hide Recommendations (Related Videos Sidebar)');
    });

    it('tolerates typos', () => {
        expect(labels('thubmnail')).toContain('Blur Thumbnails');
        expect(labels('comemnts')[0]).toBe('Hide Comments');
        expect(labels('tiem limits')[0]).toBe('Time limits');
        expect(labels('shrots home')).toEqual(['Hide Shorts Section']);
    });

    it('prefers word starts to accidental matches inside other words', () => {
        expect(labels('block')).toEqual(['Time limits']);
        expect(labels('live')).toEqual(['Hide Live Videos (Livestreams)', 'Hide Live Chat Replay']);
        expect(labels('comm')[0]).toBe('Hide Comments');
        expect(labels('history')).toEqual([]);
    });

    it('accepts familiar abbreviations and spacing without losing the category', () => {
        expect(labels('YT  shorts-home')).toEqual(['Hide Shorts Section']);
        expect(labels('timeLimit')).toEqual(['Time limits']);
        expect(labels('youtube sponsor block')).toContain('Skip Sponsors (SponsorBlock)');
        expect(labels('hide side bar')[0]).toBe('Hide Sidebar (Drawer)');
        expect(labels('you tube ads')).toEqual(['Hide Ads']);
        expect(labels('time limit ads')).toEqual([]);
        expect(labels('zlib')[0]).toBe('Z-Library');
        expect(labels('metadata')[0]).toContain('Hide Meta Data');
    });

    it('finds the More switch by its name or either remaining sidebar link', () => {
        for (const query of ['more', 'menu', 'charts', 'memberships']) {
            expect(searchEntries(query)[0]?.id).toBe('youtube:more-menu');
        }
    });

    it('finds a configured limit by site, until a scheduled removal takes effect', () => {
        const limit = { id: 'ig', domain: 'instagram.com', minutes: 5 };
        expect(searchEntries('insta', [limit])[0]?.label).toBe('Time limits');
        expect(searchEntries('www.Instagram.com', [limit])[0]?.label).toBe('Time limits');
        expect(searchEntries('insta', [{ ...limit, next: { from: '2000-01-01', minutes: null } }])).toEqual([]);
    });

    it('opens the matching limit for an address instead of toggling a setting from its words', () => {
        const limits = [{ id: 'yt', domain: 'youtube.com', minutes: 5 }];
        expect(searchEntries('youtube.com', limits)[0]?.label).toBe('Time limits');
        expect(searchEntries('https://m.youtube.com/watch?v=123', limits)[0]?.label).toBe('Time limits');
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
