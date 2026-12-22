import { describe, expect, it } from 'vitest';
import { findSegment, parseSegments, type Segment } from '@/utils/sponsor-block';

const segment = (overrides: Partial<Segment> = {}): Segment => ({
    toggle: 'skip-sponsor',
    start: 10,
    end: 20,
    videoDuration: 100,
    ...overrides,
});

describe('parseSegments', () => {
    it('keeps the valid segments of the requested video only', () => {
        const response = [
            { videoID: 'other', segments: [{ category: 'sponsor', segment: [1, 2], videoDuration: 50 }] },
            {
                videoID: 'mine',
                segments: [
                    { category: 'sponsor', segment: [10, 20], videoDuration: 100 },
                    { category: 'filler', segment: [30, 40], videoDuration: 100 },
                    { category: 'intro', segment: [5, 5], videoDuration: 100 },
                ],
            },
        ];
        expect(parseSegments(response, 'mine')).toEqual([segment()]);
        expect(parseSegments({ error: 'down' }, 'mine')).toEqual([]);
    });
});

describe('findSegment', () => {
    const toggles = { 'skip-sponsor': true };

    it('finds an enabled segment from its start up to its end', () => {
        const segments = [segment()];
        expect(findSegment(segments, toggles, 10, 100)).toBe(segments[0]);
        expect(findSegment(segments, toggles, 20, 100)).toBeUndefined();
        expect(findSegment(segments, {}, 10, 100)).toBeUndefined();
        expect(findSegment([segment({ start: 90, end: 101 })], toggles, 100, 100)).toBeUndefined();
    });

    it('ignores segments made for a different cut of the video', () => {
        expect(findSegment([segment({ videoDuration: 130 })], toggles, 15, 100)).toBeUndefined();
        expect(findSegment([segment({ videoDuration: 0, end: 130 })], toggles, 15, 100)).toBeUndefined();
    });
});
