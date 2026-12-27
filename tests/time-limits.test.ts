import { describe, expect, it } from 'vitest';
import {
    changeLimit,
    currentLimits,
    findLimits,
    getDomainFromUrl,
    isOverLimit,
    localDateKey,
    matchesDomain,
    parseDomainInput,
    recordUsage,
    usedMinutes,
    type UsageLedger,
} from '@/utils/time-limits';

const NOON = new Date(2026, 8, 28, 12, 0, 0).getTime();
const TODAY = '2026-09-28';

describe('matchesDomain', () => {
    it('matches the domain itself and its subdomains', () => {
        expect(matchesDomain('reddit.com', 'reddit.com')).toBe(true);
        expect(matchesDomain('old.reddit.com', 'reddit.com')).toBe(true);
        expect(matchesDomain('www.Reddit.com', 'reddit.com')).toBe(true);
    });

    it('does not match other domains that share a suffix', () => {
        expect(matchesDomain('notreddit.com', 'reddit.com')).toBe(false);
    });

    it('recognizes saved site paths from older builds and fully qualified hostnames', () => {
        expect(matchesDomain('www.instagram.com', 'instagram.com/')).toBe(true);
        expect(matchesDomain('instagram.com.', 'instagram.com')).toBe(true);
        expect(matchesDomain('instagram.com.evil.example', 'instagram.com/')).toBe(false);
    });
});

describe('getDomainFromUrl', () => {
    it('returns the normalized hostname of web URLs', () => {
        expect(getDomainFromUrl('https://www.youtube.com/watch?v=1')).toBe('youtube.com');
    });

    it('ignores non-web and invalid URLs', () => {
        expect(getDomainFromUrl('chrome://extensions')).toBeNull();
        expect(getDomainFromUrl('not a url')).toBeNull();
    });
});

describe('parseDomainInput', () => {
    it('accepts bare domains and full URLs', () => {
        expect(parseDomainInput(' reddit.com ')).toBe('reddit.com');
        expect(parseDomainInput('https://www.Reddit.com/r/programming')).toBe('reddit.com');
        expect(parseDomainInput('news.ycombinator.com/item?id=1')).toBe('news.ycombinator.com');
    });

    it('rejects input that is not a domain', () => {
        expect(parseDomainInput('')).toBeNull();
        expect(parseDomainInput('localhost')).toBeNull();
        expect(parseDomainInput('not a domain')).toBeNull();
    });
});

describe('localDateKey', () => {
    it('formats the local calendar day', () => {
        expect(localDateKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
    });
});

describe('recordUsage', () => {
    const empty: UsageLedger = { date: TODAY, minutes: {} };

    it('credits the time since the cursor to the cursor domain', () => {
        const ledger = recordUsage(empty, { at: NOON - 30_000, domains: ['youtube.com'] }, NOON);
        expect(ledger).toEqual({ date: TODAY, minutes: { 'youtube.com': 0.5 } });
    });

    it('adds to existing usage without mutating the input', () => {
        const before: UsageLedger = { date: TODAY, minutes: { 'youtube.com': 10 } };
        const after = recordUsage(before, { at: NOON - 60_000, domains: ['youtube.com'] }, NOON);
        expect(after.minutes['youtube.com']).toBe(11);
        expect(before.minutes['youtube.com']).toBe(10);
    });

    it('does not credit gaps that indicate sleep or a closed browser', () => {
        const ledger = recordUsage(empty, { at: NOON - 8 * 60 * 60_000, domains: ['youtube.com'] }, NOON);
        expect(ledger.minutes).toEqual({});
    });

    it('starts a fresh ledger on a new day', () => {
        const yesterday: UsageLedger = { date: '2026-09-27', minutes: { 'youtube.com': 90 } };
        expect(recordUsage(yesterday, null, NOON)).toEqual({ date: TODAY, minutes: {} });
    });

    it('only credits the seconds since local midnight when a visit spans two days', () => {
        const now = new Date(2026, 8, 28, 0, 0, 6).getTime();
        const ledger = recordUsage(empty, { at: now - 30_000, domains: ['instagram.com'] }, now);
        expect(ledger.minutes['instagram.com']).toBe(0.1);
    });
});

describe('changeLimit', () => {
    const HOUR = 60 * 60_000;
    const limits = changeLimit([], 'reddit.com', 30, NOON);

    it('tightens a limit at once', () => {
        expect(changeLimit(limits, 'reddit.com', 10, NOON + HOUR)).toMatchObject([{ minutes: 10 }]);
    });

    it('edits an older limit under its original usage key instead of adding a duplicate', () => {
        const saved = [{ id: 'ig', domain: 'instagram.com/', minutes: 30 }];
        expect(changeLimit(saved, 'instagram.com', 10, NOON)).toEqual([{ ...saved[0], minutes: 10 }]);
    });

    it('raises or removes a limit only from the next day', () => {
        const raised = changeLimit(limits, 'reddit.com', 90, NOON + HOUR);
        expect(currentLimits(raised, TODAY)).toMatchObject([{ minutes: 30 }]);
        expect(currentLimits(raised, '2026-09-29')).toMatchObject([{ minutes: 90 }]);

        const removed = changeLimit(limits, 'reddit.com', null, NOON + HOUR);
        expect(currentLimits(removed, TODAY)).toMatchObject([{ minutes: 30 }]);
        expect(currentLimits(removed, '2026-09-29')).toEqual([]);
    });

    it('drops a waiting change when the current value is chosen again', () => {
        const removed = changeLimit(limits, 'reddit.com', null, NOON + HOUR);
        const kept = changeLimit(removed, 'reddit.com', 30, NOON + HOUR);
        expect(currentLimits(kept, '2026-09-29')).toMatchObject([{ minutes: 30 }]);
    });

    it('allows correcting a limit that was just added', () => {
        expect(changeLimit(limits, 'reddit.com', null, NOON + 60_000)).toEqual([]);
    });
});

describe('usage checks', () => {
    const limit = { id: '1', domain: 'youtube.com', minutes: 30 };

    it('treats a ledger from another day as unused', () => {
        const stale: UsageLedger = { date: '2026-09-27', minutes: { 'youtube.com': 90 } };
        expect(usedMinutes(stale, 'youtube.com', TODAY)).toBe(0);
        expect(isOverLimit(stale, limit, TODAY)).toBe(false);
    });

    it('is over the limit once the budget is used up', () => {
        expect(isOverLimit({ date: TODAY, minutes: { 'youtube.com': 30 } }, limit, TODAY)).toBe(true);
        expect(isOverLimit({ date: TODAY, minutes: { 'youtube.com': 29.5 } }, limit, TODAY)).toBe(false);
    });

    it('finds every limit that covers a subdomain', () => {
        const music = { id: '2', domain: 'music.youtube.com', minutes: 5 };
        expect(findLimits([limit, music], 'music.youtube.com')).toEqual([limit, music]);
        expect(findLimits([limit, music], 'm.youtube.com')).toEqual([limit]);
        expect(findLimits([limit, music], 'vimeo.com')).toEqual([]);
    });
});
