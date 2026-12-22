import { describe, expect, it } from 'vitest';
import { overlayMatches } from '@/utils/overlay-registration';

const limit = (domain: string) => ({ id: domain, domain, minutes: 10 });

describe('overlayMatches', () => {
    it('covers each limited domain and its subdomains once', () => {
        expect(overlayMatches([limit('youtube.com'), limit('reddit.com'), limit('www.reddit.com')])).toEqual([
            '*://*.reddit.com/*',
            '*://*.youtube.com/*',
        ]);
    });

    it('skips stored values that are not domains, because one bad pattern rejects the registration', () => {
        expect(overlayMatches([limit('not a domain'), limit('')])).toEqual([]);
    });
});
