import { describe, expect, it } from 'vitest';
import { parseSegments, segmentAt, usableSegments, type Segment } from '@/entrypoints/youtube.content/sponsor-block';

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

describe('usableSegments', () => {
    const toggles = { 'skip-sponsor': true };

    it('keeps enabled segments that fit the video', () => {
        expect(usableSegments([segment(), segment({ toggle: 'skip-intro' })], toggles, 100)).toEqual([segment()]);
    });

    it('ignores segments made for a different cut of the video, and livestreams', () => {
        expect(usableSegments([segment({ videoDuration: 130 })], toggles, 100)).toEqual([]);
        expect(usableSegments([segment({ videoDuration: 0, end: 130 })], toggles, 100)).toEqual([]);
        expect(usableSegments([segment({ videoDuration: 0 })], toggles, Infinity)).toEqual([]);
    });
});

describe('segmentAt', () => {
    it('covers a segment from its start up to its end or the end of the video', () => {
        const segments = [segment(), segment({ start: 90, end: 101 })];
        expect(segmentAt(segments, 10, 100)).toBe(segments[0]);
        expect(segmentAt(segments, 20, 100)).toBeUndefined();
        expect(segmentAt(segments, 100, 100)).toBeUndefined();
    });
});
