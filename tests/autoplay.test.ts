import { describe, expect, it } from 'vitest';
import { autoplayListKind, shouldStopAutoplay } from '@/utils/autoplay';

describe('autoplayListKind', () => {
    it('recognizes playlists and queues', () => {
        expect(autoplayListKind('https://www.youtube.com/watch?v=abc&list=PL123')).toBe('playlist');
        expect(autoplayListKind('https://www.youtube.com/watch?v=abc&list=LL123')).toBe('playlist');
    });

    it('recognizes YouTube Mix lists', () => {
        expect(autoplayListKind('https://www.youtube.com/watch?v=abc&list=RDabc')).toBe('mix');
    });

    it('recognizes standalone videos', () => {
        expect(autoplayListKind('https://www.youtube.com/watch?v=abc')).toBe('none');
    });
});

describe('shouldStopAutoplay', () => {
    it('stops every video in off mode', () => {
        expect(shouldStopAutoplay('off', 'playlist', 1, 10)).toBe(true);
    });

    it('allows playlists and stops standalone suggestions', () => {
        expect(shouldStopAutoplay('playlist', 'playlist', 1, 10)).toBe(false);
        expect(shouldStopAutoplay('playlist', 'none', 1, 10)).toBe(true);
        expect(shouldStopAutoplay('playlist', 'mix', 1, 10)).toBe(true);
    });

    it('allows playlists and stops a Mix at its configured limit', () => {
        expect(shouldStopAutoplay('mix', 'mix', 3, 10)).toBe(false);
        expect(shouldStopAutoplay('mix', 'mix', 10, 10)).toBe(true);
        expect(shouldStopAutoplay('mix', 'playlist', 1, 10)).toBe(false);
        expect(shouldStopAutoplay('mix', 'none', 1, 10)).toBe(true);
    });

    it('leaves native autoplay untouched', () => {
        expect(shouldStopAutoplay('native', 'none', 1, 10)).toBe(false);
    });
});
